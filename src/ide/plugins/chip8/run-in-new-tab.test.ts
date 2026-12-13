import { afterEach, describe, expect, it, vi } from "vitest";
import { createPlugins, pluginShortcuts } from "../index.ts";
import { createTestContext } from "./test-context.ts";

describe("CHIP-8 run in a new tab", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("registers the command and opens a compiled ROM in a new tab", () => {
    const tab = { opener: {} };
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
    command.execute();
    const url = new URL(import.meta.env.BASE_URL, "https://example.test");
    url.hash = "#rom=6001";
    expect(open).toHaveBeenCalledWith(url.href, "_blank");
    expect(tab.opener).toBeNull();
    expect(emulator.visible).toBe(false);
    expect(emulator.content).toBeNull();
    expect(context.clearCompileError).toHaveBeenCalledOnce();
    expect(context.showCompileError).not.toHaveBeenCalled();
  });

  it("reports blocked popups and compilation errors", () => {
    let source = "clear();";
    const open = vi.fn(() => null);
    vi.stubGlobal("window", {
      location: { origin: "https://example.test" },
      open,
    });
    const context = createTestContext(() => source);
    const command = createPlugins(context)
      .flatMap((plugin) => plugin.commands)
      .find((candidate) => candidate.id === "run-tab")!;

    command.execute();
    expect(context.showErrorMessage).toHaveBeenCalledWith("popupBlocked");
    expect(context.clearCompileError).toHaveBeenCalledOnce();
    source = "V0 =";
    command.execute();
    expect(context.showCompileError).toHaveBeenCalledOnce();
    expect(open).toHaveBeenCalledOnce();
    expect(context.clearCompileError).toHaveBeenCalledOnce();
  });
});
