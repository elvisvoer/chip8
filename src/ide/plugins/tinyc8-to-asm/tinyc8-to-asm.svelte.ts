import { compileForCommand } from "../tinyc8-compiler/compile-command.ts";
import { compile } from "../tinyc8-compiler/compiler-client.ts";
import { altShift, functionKey } from "../../shortcut-definitions.ts";
import AssemblyPanel from "./AssemblyPanel.svelte";
import { highlightAssembly } from "./assembly-highlight.ts";
import manifest from "./manifest.json";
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
  "compile-asm": {
    ...functionKey("compileAsm", "Compile to Chip8 asm", "F9"),
    order: 1,
  },
  "view-asm": { ...altShift("assembly", "Assembly", "A"), order: 1 },
};

export const tinyc8ToAsmPlugin = {
  manifest,
  fileExtensions: [".tc8"],
  languages: [{ id: "chip8-asm", highlight: highlightAssembly }],
  panels: [assemblyPanel],
  shortcuts,
  create(context: PluginContext) {
    let isPanelVisible = $state<boolean>(
      assemblyPanel.persistVisibility &&
        context.initialVisibility(assemblyPanel.id),
    );
    let assemblyOutput = $state("");

    return {
      panels: [
        {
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
        },
      ],
      commands: [
        {
          id: "compile-asm",
          menu: "run" as const,
          async execute() {
            const result = await compileForCommand(context, compile);
            if (!result) {
              return;
            }
            assemblyOutput = result.asm;
            isPanelVisible = true;
            context.showPanel(assemblyPanel.id);
          },
        },
        {
          id: "view-asm",
          menu: "view" as const,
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
