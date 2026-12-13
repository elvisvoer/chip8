import { compileProgram, romToHash } from "../../run.ts";
import { defineShortcut, withoutAlt } from "../../shortcut-definitions.ts";
import manifest from "./manifest.json";
import type { IdePlugin, PluginContext } from "../types.ts";

const shortcuts = {
  "run-tab": defineShortcut(
    "runInNewTab",
    "Run in a new tab",
    "Shift+Enter",
    withoutAlt((event) => event.key === "Enter" && event.shiftKey),
  ),
};

export const runInNewTabPlugin = {
  manifest,
  shortcuts,
  create(context: PluginContext) {
    return {
      commands: [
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
      ],
    };
  },
} satisfies IdePlugin;
