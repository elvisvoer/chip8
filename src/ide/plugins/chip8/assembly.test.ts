import { describe, expect, it, vi } from "vitest";
import { createPlugins, pluginShortcuts } from "../index.ts";

describe("CHIP-8 assembly", () => {
  it("registers commands that compile, show, hide and preserve the panel", () => {
    let source = "V0 = 0x01;";
    const context = {
      source: () => source,
      closeMenus: vi.fn(),
      showPanel: vi.fn(),
      clearCompileError: vi.fn(),
      showCompileError: vi.fn(),
      showErrorMessage: vi.fn(),
      initialVisibility: () => true,
    };
    const plugin = createPlugins(context).find((candidate) =>
      candidate.panels?.some((panel) => panel.panel.id === "asm"),
    )!;
    const panel = plugin.panels?.find(
      (candidate) => candidate.panel.id === "asm",
    );
    const emulator = plugin.panels?.find(
      (candidate) => candidate.panel.id === "emulator",
    );
    if (!panel || !emulator) {
      throw new Error("Assembly panel was not registered");
    }
    const compile = plugin.commands.find(
      (command) => command.id === "compile-asm",
    )!;
    const view = plugin.commands.find((command) => command.id === "view-asm")!;

    expect(compile.menu).toBe("run");
    expect(compile.shortcut).toBe(pluginShortcuts["compile-asm"]);
    expect(view.menu).toBe("view");
    expect(panel.visible).toBe(false);
    expect(emulator.visible).toBe(true);
    compile.execute();
    expect(panel.visible).toBe(true);
    expect(panel.content).toContain("V0 := 0x01");
    expect(emulator.content).toBeNull();
    expect(context.showPanel).toHaveBeenLastCalledWith("asm");
    expect(context.clearCompileError).toHaveBeenCalledOnce();

    const previousOutput = panel.content;
    panel.close();
    expect(panel.visible).toBe(false);
    expect(emulator.visible).toBe(true);
    view.execute();
    expect(panel.visible).toBe(true);
    expect(panel.content).toBe(previousOutput);

    source = "V0 =";
    compile.execute();
    expect(context.showCompileError).toHaveBeenCalledOnce();
    expect(context.clearCompileError).toHaveBeenCalledOnce();
    expect(panel.content).toBe(previousOutput);
    expect(panel.visible).toBe(true);

    source = "V0 = 0x02;";
    plugin.commands.find((command) => command.id === "run")!.execute();
    expect(emulator.content).toEqual(Uint8Array.of(0x60, 0x02));
    expect(panel.content).toBe(previousOutput);
    emulator.close();
    expect(emulator.visible).toBe(false);
    expect(panel.visible).toBe(true);
  });
});
