import { compileSource } from "../../utils/run.ts";
import { altShift, functionKey } from "../../utils/shortcut-definitions.ts";
import AssemblyPanel from "./AssemblyPanel.svelte";
import type { IdePlugin, PluginContext } from "../types.ts";

const panel = {
  id: "asm",
  labelKey: "assembly",
  closeLabelKey: "closeAsm",
  emptyLabelKey: "noAssembly",
  defaultLocation: "right",
  defaultRect: { x: 0, y: 0, width: 480, height: 360 },
  persistVisibility: false,
  component: AssemblyPanel,
} as const;

const shortcuts = {
  "compile-asm": functionKey("compileAsm", "Compile to Chip8 asm", "F9"),
  "view-asm": altShift("assembly", "Assembly", "A"),
};

export const assemblyPlugin = {
  panel,
  shortcuts,
  create(context: PluginContext) {
    let visible = $state<boolean>(
      panel.persistVisibility && context.initialVisibility(panel.id),
    );
    let content = $state("");

    return {
      panel,
      get visible() {
        return visible;
      },
      get content() {
        return content;
      },
      close() {
        visible = false;
      },
      commands: [
        {
          id: "compile-asm",
          menu: "run" as const,
          shortcut: shortcuts["compile-asm"],
          execute() {
            context.closeMenus();
            let output: string;
            try {
              output = compileSource(context.source()).asm;
            } catch (error) {
              context.showCompileError(error);
              return;
            }
            context.clearCompileError();
            content = output;
            visible = true;
            context.showPanel(panel.id);
          },
        },
        {
          id: "view-asm",
          menu: "view" as const,
          shortcut: shortcuts["view-asm"],
          checked: () => visible,
          execute() {
            context.closeMenus();
            visible = !visible;
            if (visible) {
              context.showPanel(panel.id);
            }
          },
        },
      ],
    };
  },
} satisfies IdePlugin;
