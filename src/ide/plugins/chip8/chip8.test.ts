import { describe, expect, it, vi } from "vitest";
import {
  createPlugins,
  defaultFileExtension,
  pluginShortcuts,
  standaloneView,
} from "../index.ts";
import { chip8Plugin } from "./chip8.svelte.ts";

describe("CHIP-8 plugin", () => {
  it("provides the editor extension and standalone ROM route", () => {
    expect(defaultFileExtension).toBe(".tc8");
    expect(standaloneView("#rom=00e0")).toBe(chip8Plugin.standalone);
    expect(standaloneView("#rom=invalid")).toBe(chip8Plugin.standalone);
    expect(standaloneView("#other")).toBeUndefined();
  });

  it("registers Run and View commands and restores panel visibility", () => {
    let source = "V0 = 0x01;";
    const context = {
      source: () => source,
      closeMenus: vi.fn(),
      clearCompileError: vi.fn(),
      showCompileError: vi.fn(),
      showErrorMessage: vi.fn(),
      showPanel: vi.fn(),
      initialVisibility: (panel: string) => panel === "emulator",
    };
    const plugin = createPlugins(context).find((candidate) =>
      candidate.panels?.some((panel) => panel.panel.id === "emulator"),
    )!;
    const panel = plugin.panels?.find(
      (candidate) => candidate.panel.id === "emulator",
    );
    if (!panel) {
      throw new Error("Emulator panel was not registered");
    }
    const run = plugin.commands.find((command) => command.id === "run")!;
    const view = plugin.commands.find(
      (command) => command.id === "view-emulator",
    )!;

    expect(panel.visible).toBe(true);
    expect(panel.content).toBeNull();
    expect(run.menu).toBe("run");
    expect(run.shortcut).toBe(pluginShortcuts.run);
    expect(view.menu).toBe("view");
    expect(view.shortcut).toBe(pluginShortcuts["view-emulator"]);

    run.execute();
    const firstRom = panel.content;
    expect(firstRom).toEqual(Uint8Array.of(0x60, 0x01));
    expect(context.showPanel).toHaveBeenLastCalledWith("emulator");
    expect(context.clearCompileError).toHaveBeenCalledOnce();

    view.execute();
    expect(panel.visible).toBe(false);
    expect(panel.content).toBe(firstRom);
    view.execute();
    expect(panel.visible).toBe(true);
    expect(panel.content).toBe(firstRom);

    source = "V0 =";
    run.execute();
    expect(context.showCompileError).toHaveBeenCalledOnce();
    expect(panel.content).toBe(firstRom);
    expect(context.clearCompileError).toHaveBeenCalledOnce();

    source = "V0 = 0x01;";
    run.execute();
    expect(panel.content).toEqual(firstRom);
    expect(panel.content).not.toBe(firstRom);
    panel.close();
    expect(panel.visible).toBe(false);
    expect(panel.content).not.toBeNull();
  });
});
