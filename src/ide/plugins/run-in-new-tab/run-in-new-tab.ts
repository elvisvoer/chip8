import { compileProgram, romToHash } from "../../utils/run.ts";
import {
  defineShortcut,
  withoutAlt,
} from "../../utils/shortcut-definitions.ts";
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
            const url = new URL(
              import.meta.env.BASE_URL,
              window.location.origin,
            );
            url.hash = romToHash(rom);
            const tab = window.open(url.href, "_blank");
            if (!tab) {
              context.showErrorMessage("popupBlocked");
            } else {
              tab.opener = null;
            }
          },
        },
      ],
    };
  },
} satisfies IdePlugin;
