import { describe, expect, it, vi } from "vitest";
import { createPlugins, pluginShortcuts } from "../index.ts";

describe("assembly plugin", () => {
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
    const plugin = createPlugins(context).find(
      (candidate) => candidate.panel?.id === "asm",
    )!;
    if (!plugin.panel) {
      throw new Error("Assembly panel was not registered");
    }
    const compile = plugin.commands.find(
      (command) => command.id === "compile-asm",
    )!;
    const view = plugin.commands.find((command) => command.id === "view-asm")!;

    expect(compile.menu).toBe("run");
    expect(compile.shortcut).toBe(pluginShortcuts["compile-asm"]);
    expect(view.menu).toBe("view");
    expect(plugin.visible).toBe(false);
    compile.execute();
    expect(plugin.visible).toBe(true);
    expect(plugin.content).toContain("V0 := 0x01");
    expect(context.showPanel).toHaveBeenLastCalledWith("asm");
    expect(context.clearCompileError).toHaveBeenCalledOnce();

    const previousOutput = plugin.content;
    plugin.close();
    expect(plugin.visible).toBe(false);
    view.execute();
    expect(plugin.visible).toBe(true);
    expect(plugin.content).toBe(previousOutput);

    source = "V0 =";
    compile.execute();
    expect(context.showCompileError).toHaveBeenCalledOnce();
    expect(context.clearCompileError).toHaveBeenCalledOnce();
    expect(plugin.content).toBe(previousOutput);
    expect(plugin.visible).toBe(true);
  });
});
