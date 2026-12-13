import { describe, expect, it, vi } from "vitest";
import { createPlugins, highlightLanguage, pluginShortcuts } from "../index.ts";
import { createTestContext } from "../test-context.ts";
import { compileSource } from "../tinyc8-compiler/compile.ts";
import { createPluginRegistry } from "../registry.ts";
import { tinyc8ToAsmPlugin } from "./tinyc8-to-asm.svelte.ts";

vi.mock("../tinyc8-compiler/compiler-client.ts", () => ({
  compile: async (source: string) => compileSource(source),
}));

describe("TinyC8 to assembly plugin", () => {
  it("registers CHIP-8 assembly highlighting by language ID", () => {
    expect(highlightLanguage("CLEAR", "chip8-asm")).toContainEqual({
      text: "CLEAR",
      kind: "opcode",
    });
  });

  it("compiles assembly independently for TinyC8 files", async () => {
    const registry = createPluginRegistry([tinyc8ToAsmPlugin], {});
    expect(registry.pluginsForFile("/test.tc8")).toEqual([tinyc8ToAsmPlugin]);
    expect(registry.pluginsForFile("/test.js")).toEqual([]);
    const context = createTestContext(() => "V0 = 0x01;");
    const [instance] = registry.createPlugins(context);
    expect(instance.panels?.[0].panel.id).toBe("asm");
    await instance.commands
      .find((command) => command.id === "compile-asm")!
      .execute();
    expect(instance.panels?.[0].content).toContain("V0 := 0x01");
    expect(context.showPanel).toHaveBeenCalledWith("asm");
  });

  it("registers commands that compile, show, hide and preserve the panel", async () => {
    let source = "V0 = 0x01;";
    const context = createTestContext(
      () => source,
      () => true,
    );
    const instances = createPlugins(context);
    const plugin = instances.find((candidate) =>
      candidate.panels?.some((panel) => panel.panel.id === "asm"),
    )!;
    const panel = plugin.panels?.find(
      (candidate) => candidate.panel.id === "asm",
    );
    const emulatorPlugin = instances.find((candidate) =>
      candidate.panels?.some(
        (candidatePanel) => candidatePanel.panel.id === "emulator",
      ),
    )!;
    const emulator = emulatorPlugin.panels?.find(
      (candidate) => candidate.panel.id === "emulator",
    );
    if (!panel || !emulator) {
      throw new Error("Assembly panel was not registered");
    }
    expect(plugin).not.toBe(emulatorPlugin);
    const compile = plugin.commands.find(
      (command) => command.id === "compile-asm",
    )!;
    const view = plugin.commands.find((command) => command.id === "view-asm")!;

    expect(compile.menu).toBe("run");
    expect(compile.shortcut).toBe(pluginShortcuts["compile-asm"]);
    expect(view.menu).toBe("view");
    expect(panel.visible).toBe(false);
    expect(emulator.visible).toBe(true);
    await compile.execute();
    expect(panel.visible).toBe(true);
    expect(panel.content).toContain("V0 := 0x01");
    expect(emulator.content).toBeNull();
    expect(context.showPanel).toHaveBeenLastCalledWith("asm");
    expect(context.clearError).toHaveBeenCalledOnce();

    const previousOutput = panel.content;
    panel.close();
    expect(panel.visible).toBe(false);
    expect(emulator.visible).toBe(true);
    view.execute();
    expect(panel.visible).toBe(true);
    expect(panel.content).toBe(previousOutput);

    source = "V0 =";
    await compile.execute();
    expect(context.showError).toHaveBeenCalledOnce();
    expect(context.clearError).toHaveBeenCalledOnce();
    expect(panel.content).toBe(previousOutput);
    expect(panel.visible).toBe(true);

    source = "V0 = 0x02;";
    await emulatorPlugin.runFile!();
    expect(emulator.content).toEqual(Uint8Array.of(0x60, 0x02));
    expect(panel.content).toBe(previousOutput);
    emulator.close();
    expect(emulator.visible).toBe(false);
    expect(panel.visible).toBe(true);
  });
});
