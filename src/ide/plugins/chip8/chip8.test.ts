import { describe, expect, it, vi } from "vitest";
import { createPlugins, pluginShortcuts } from "../index.ts";

describe("CHIP-8 plugin", () => {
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
