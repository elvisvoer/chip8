import { compileSource } from "../../utils/run.ts";
import { altShift, functionKey } from "../../utils/shortcut-definitions.ts";
import AssemblyPanel from "./AssemblyPanel.svelte";
import type { IdePlugin, PluginContext } from "../types.ts";

const assemblyPanel = {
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
  panel: assemblyPanel,
  shortcuts,
  create(context: PluginContext) {
    let isPanelVisible = $state<boolean>(
      assemblyPanel.persistVisibility &&
        context.initialVisibility(assemblyPanel.id),
    );
    let assemblyOutput = $state("");

    return {
      panel: assemblyPanel,
      get visible() {
        return isPanelVisible;
      },
      get content() {
        return assemblyOutput;
      },
      close() {
        isPanelVisible = false;
      },
      commands: [
        {
          id: "compile-asm",
          menu: "run" as const,
          shortcut: shortcuts["compile-asm"],
          execute() {
            context.closeMenus();
            let compiledAssembly: string;
            try {
              compiledAssembly = compileSource(context.source()).asm;
            } catch (error) {
              context.showCompileError(error);
              return;
            }
            context.clearCompileError();
            assemblyOutput = compiledAssembly;
            isPanelVisible = true;
            context.showPanel(assemblyPanel.id);
          },
        },
        {
          id: "view-asm",
          menu: "view" as const,
          shortcut: shortcuts["view-asm"],
          checked: () => isPanelVisible,
          execute() {
            context.closeMenus();
            isPanelVisible = !isPanelVisible;
            if (isPanelVisible) {
              context.showPanel(assemblyPanel.id);
            }
          },
        },
      ],
    };
  },
} satisfies IdePlugin;
