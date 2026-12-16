import { altShift } from "../../shortcut-definitions.ts";
import type { IdePlugin, PluginContext } from "../types.ts";
import TerminalPanel from "./TerminalPanel.svelte";
import { TerminalSession } from "./terminal-session.svelte.ts";
import manifest from "./manifest.json";

const panel = {
  id: "terminal",
  labelKey: "terminal",
  closeLabelKey: "closeTerminal",
  emptyLabelKey: "terminal",
  defaultLocation: "bottom",
  defaultRect: { x: 0, y: 0, width: 600, height: 300 },
  persistVisibility: false,
  component: TerminalPanel,
} as const;

export const terminalPlugin = {
  manifest,
  panels: [panel],
  shortcuts: {
    "view-terminal": { ...altShift("terminal", "Terminal", "B"), order: 3 },
  },
  create(context: PluginContext) {
    let visible = $state(false);
    const session = new TerminalSession(context.translate);

    return {
      panels: [
        {
          panel,
          get visible() {
            return visible;
          },
          content: session,
          close() {
            visible = false;
          },
        },
      ],
      commands: [
        {
          id: "view-terminal",
          menu: "view" as const,
          checked: () => visible,
          execute() {
            context.closeMenus();
            visible = !visible;
            if (visible) {
              context.showPanel(panel.id);
              session.focusRequest += 1;
            }
          },
        },
      ],
    };
  },
} satisfies IdePlugin;
