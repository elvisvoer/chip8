import { describe, expect, it, vi } from "vitest";
import { createPlugins, pluginShortcuts } from "../index.ts";

describe("emulator plugin", () => {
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
    const plugin = createPlugins(context).find(
      (candidate) => candidate.panel?.id === "emulator",
    )!;
    if (!plugin.panel) {
      throw new Error("Emulator panel was not registered");
    }
    const run = plugin.commands.find((command) => command.id === "run")!;
    const view = plugin.commands.find(
      (command) => command.id === "view-emulator",
    )!;

    expect(plugin.visible).toBe(true);
    expect(plugin.content).toBeNull();
    expect(run.menu).toBe("run");
    expect(run.shortcut).toBe(pluginShortcuts.run);
    expect(view.menu).toBe("view");
    expect(view.shortcut).toBe(pluginShortcuts["view-emulator"]);

    run.execute();
    const firstRom = plugin.content;
    expect(firstRom).toEqual(Uint8Array.of(0x60, 0x01));
    expect(context.showPanel).toHaveBeenLastCalledWith("emulator");
    expect(context.clearCompileError).toHaveBeenCalledOnce();

    view.execute();
    expect(plugin.visible).toBe(false);
    expect(plugin.content).toBe(firstRom);
    view.execute();
    expect(plugin.visible).toBe(true);
    expect(plugin.content).toBe(firstRom);

    source = "V0 =";
    run.execute();
    expect(context.showCompileError).toHaveBeenCalledOnce();
    expect(plugin.content).toBe(firstRom);
    expect(context.clearCompileError).toHaveBeenCalledOnce();

    source = "V0 = 0x01;";
    run.execute();
    expect(plugin.content).toEqual(firstRom);
    expect(plugin.content).not.toBe(firstRom);
    plugin.close();
    expect(plugin.visible).toBe(false);
    expect(plugin.content).not.toBeNull();
  });
});
