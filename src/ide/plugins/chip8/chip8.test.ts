import { describe, expect, it, vi } from "vitest";
import {
  createPlugins,
  defaultFileExtension,
  pluginShortcuts,
  standaloneView,
} from "../index.ts";
import { chip8Plugin } from "./chip8.svelte.ts";
import { createTestContext } from "../test-context.ts";
import { compileSource } from "../tinyc8-compiler/compile.ts";

vi.mock("../tinyc8-compiler/compiler-client.ts", () => ({
  compile: async (source: string) => compileSource(source),
}));

describe("CHIP-8 plugin", () => {
  it("provides the editor extension and standalone ROM route", () => {
    expect(defaultFileExtension).toBe(".tc8");
    expect(standaloneView("#rom=00e0")).toBe(chip8Plugin.standalone);
    expect(standaloneView("#rom=invalid")).toBe(chip8Plugin.standalone);
    expect(standaloneView("#other")).toBeUndefined();
  });

  it("runs files and restores panel visibility", async () => {
    let source = "V0 = 0x01;";
    const context = createTestContext(
      () => source,
      (panel) => panel === "emulator",
    );
    const plugin = createPlugins(context).find((candidate) =>
      candidate.panels?.some((panel) => panel.panel.id === "emulator"),
    )!;
    const panel = plugin.panels?.find(
      (candidate) => candidate.panel.id === "emulator",
    );
    if (!panel) {
      throw new Error("Emulator panel was not registered");
    }
    const run = plugin.runFile!;
    const view = plugin.commands.find(
      (command) => command.id === "view-emulator",
    )!;

    expect(panel.visible).toBe(true);
    expect(panel.content).toBeNull();
    expect(view.menu).toBe("view");
    expect(view.shortcut).toBe(pluginShortcuts["view-emulator"]);

    await run();
    const firstRom = panel.content;
    expect(firstRom).toEqual(Uint8Array.of(0x60, 0x01));
    expect(context.showPanel).toHaveBeenLastCalledWith("emulator");
    expect(context.clearError).toHaveBeenCalledOnce();

    view.execute();
    expect(panel.visible).toBe(false);
    expect(panel.content).toBe(firstRom);
    view.execute();
    expect(panel.visible).toBe(true);
    expect(panel.content).toBe(firstRom);

    source = "V0 =";
    await run();
    expect(context.showError).toHaveBeenCalledOnce();
    expect(panel.content).toBe(firstRom);
    expect(context.clearError).toHaveBeenCalledOnce();

    source = "V0 = 0x01;";
    await run();
    expect(panel.content).toEqual(firstRom);
    expect(panel.content).not.toBe(firstRom);
    panel.close();
    expect(panel.visible).toBe(false);
    expect(panel.content).not.toBeNull();
  });
});
