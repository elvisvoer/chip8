import { afterEach, describe, expect, it, vi } from "vitest";
import { createPlugins, pluginShortcuts } from "../index.ts";
import { createTestContext } from "../test-context.ts";
import { compileSource } from "../tinyc8-compiler/compile.ts";

vi.mock("../tinyc8-compiler/compiler-client.ts", () => ({
  compile: async (source: string) => compileSource(source),
}));

describe("CHIP-8 run in a new tab", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("registers the command and opens a compiled ROM in a new tab", async () => {
    const tab = {
      opener: {},
      location: { href: "" },
      closed: false,
      close: vi.fn(),
    };
    const open = vi.fn(() => tab);
    vi.stubGlobal("window", {
      location: { origin: "https://example.test" },
      open,
    });
    const context = createTestContext(() => "V0 = 0x01;");
    const plugin = createPlugins(context).find((candidate) =>
      candidate.commands.some((command) => command.id === "run-tab"),
    )!;
    const command = plugin.commands.find(
      (candidate) => candidate.id === "run-tab",
    )!;
    const emulator = plugin.panels?.find(
      (panel) => panel.panel.id === "emulator",
    );
    if (!emulator) {
      throw new Error("Emulator panel was not registered");
    }
    expect(command.menu).toBe("run");
    expect(command.shortcut).toBe(pluginShortcuts["run-tab"]);
    const compilation = command.execute();
    expect(open).toHaveBeenCalledWith("", "_blank");
    await compilation;
    const url = new URL(import.meta.env.BASE_URL, "https://example.test");
    url.hash = "#rom=6001";
    expect(tab.location.href).toBe(url.href);
    expect(tab.opener).toBeNull();
    expect(emulator.visible).toBe(false);
    expect(emulator.content).toBeNull();
    expect(context.clearError).toHaveBeenCalledOnce();
    expect(context.showError).not.toHaveBeenCalled();
  });

  it("reports blocked popups and closes the reserved tab on compilation errors", async () => {
    let source = "clear();";
    const tab = { opener: {}, close: vi.fn() };
    const open = vi.fn().mockReturnValueOnce(null).mockReturnValueOnce(tab);
    vi.stubGlobal("window", {
      location: { origin: "https://example.test" },
      open,
    });
    const context = createTestContext(() => source);
    const command = createPlugins(context)
      .flatMap((plugin) => plugin.commands)
      .find((candidate) => candidate.id === "run-tab")!;

    await command.execute();
    expect(context.showErrorMessage).toHaveBeenCalledWith("popupBlocked");
    expect(context.clearError).toHaveBeenCalledOnce();
    source = "V0 =";
    await command.execute();
    expect(context.showError).toHaveBeenCalledOnce();
    expect(open).toHaveBeenCalledTimes(2);
    expect(tab.close).toHaveBeenCalledOnce();
    expect(context.clearError).toHaveBeenCalledOnce();
  });
});
