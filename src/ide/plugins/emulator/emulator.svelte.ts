import { compileProgram } from "../../utils/run.ts";
import {
  defineShortcut,
  functionKey,
  withoutAlt,
} from "../../utils/shortcut-definitions.ts";
import EmulatorPanel from "./EmulatorPanel.svelte";
import type { IdePlugin, PluginContext } from "../types.ts";

const emulatorPanel = {
  id: "emulator",
  labelKey: "emulator",
  closeLabelKey: "closeEmulator",
  emptyLabelKey: "noProgramRunning",
  defaultLocation: "right",
  defaultRect: { x: 0, y: 0, width: 480, height: 360 },
  persistVisibility: true,
  order: -1,
  component: EmulatorPanel,
} as const;

const shortcuts = {
  run: defineShortcut(
    "run",
    "Run",
    "Enter",
    withoutAlt((event) => event.key === "Enter" && !event.shiftKey),
  ),
  "view-emulator": functionKey("emulator", "Emulator", "F7"),
};

export const emulatorPlugin = {
  panel: emulatorPanel,
  shortcuts,
  create(context: PluginContext) {
    let isPanelVisible = $state(context.initialVisibility(emulatorPanel.id));
    let runningRom = $state.raw<Uint8Array | null>(null);

    return {
      panel: emulatorPanel,
      get visible() {
        return isPanelVisible;
      },
      get content() {
        return runningRom;
      },
      close() {
        isPanelVisible = false;
      },
      commands: [
        {
          id: "run",
          menu: "run" as const,
          shortcut: shortcuts.run,
          execute() {
            context.closeMenus();
            let rom: Uint8Array;
            try {
              rom = compileProgram(context.source());
            } catch (error) {
              context.showCompileError(error);
              return;
            }
            context.clearCompileError();
            runningRom = rom;
            isPanelVisible = true;
            context.showPanel(emulatorPanel.id);
          },
        },
        {
          id: "view-emulator",
          menu: "view" as const,
          shortcut: shortcuts["view-emulator"],
          beforeCore: true,
          checked: () => isPanelVisible,
          execute() {
            context.closeMenus();
            isPanelVisible = !isPanelVisible;
          },
        },
      ],
    };
  },
} satisfies IdePlugin;
