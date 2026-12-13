import { compileProgram, isRomHash, romToHash } from "./run.ts";
import {
  defineShortcut,
  functionKey,
  withoutAlt,
} from "../../shortcut-definitions.ts";
import EmulatorPanel from "./EmulatorPanel.svelte";
import {
  assemblyPanel,
  assemblyShortcuts,
  createAssembly,
} from "./assembly.svelte.ts";
import manifest from "./manifest.json";
import { highlightTinyC8 } from "./highlight.ts";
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
  "run-tab": defineShortcut(
    "runInNewTab",
    "Run in a new tab",
    "Shift+Enter",
    withoutAlt((event) => event.key === "Enter" && event.shiftKey),
  ),
};

export const chip8Plugin = {
  manifest,
  defaultFileExtension: ".tc8",
  highlight: highlightTinyC8,
  standalone: {
    matches: isRomHash,
    load: () => import("./EmulatorView.svelte"),
  },
  panels: [emulatorPanel, assemblyPanel],
  shortcuts: { ...shortcuts, ...assemblyShortcuts },
  create(context: PluginContext) {
    let isPanelVisible = $state(context.initialVisibility(emulatorPanel.id));
    let runningRom = $state.raw<Uint8Array | null>(null);
    const assembly = createAssembly(context);

    return {
      panels: [
        {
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
        },
        ...assembly.panels,
      ],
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
        {
          id: "run-tab",
          menu: "run" as const,
          shortcut: shortcuts["run-tab"],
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
            const emulatorUrl = new URL(
              import.meta.env.BASE_URL,
              window.location.origin,
            );
            emulatorUrl.hash = romToHash(rom);
            const emulatorTab = window.open(emulatorUrl.href, "_blank");
            if (!emulatorTab) {
              context.showErrorMessage("popupBlocked");
            } else {
              emulatorTab.opener = null;
            }
          },
        },
        ...assembly.commands,
      ],
    };
  },
} satisfies IdePlugin;
