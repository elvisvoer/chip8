import { altShift } from "../../shortcut-definitions.ts";
import type { IdePlugin, PluginContext } from "../types.ts";
import ConsolePanel from "./ConsolePanel.svelte";
import { highlightJavaScript } from "./highlight.ts";
import manifest from "./manifest.json";

const panel = {
  id: "js-console",
  labelKey: "jsConsole",
  closeLabelKey: "closeJsConsole",
  emptyLabelKey: "noJsOutput",
  defaultLocation: "bottom",
  defaultRect: { x: 0, y: 0, width: 480, height: 240 },
  persistVisibility: false,
  component: ConsolePanel,
} as const;

const shortcuts = {
  "view-js-console": { ...altShift("jsConsole", "JS Console", "J"), order: 2 },
};

export const javascriptPlugin = {
  manifest,
  fileExtensions: [".js"],
  languages: [
    {
      id: "javascript",
      fileExtensions: [".js"],
      highlight: highlightJavaScript,
    },
  ],
  editorLabels: {
    editor: "javascriptEditor",
    source: "javascriptSourceEditor",
  },
  panels: [panel],
  shortcuts,
  create(context: PluginContext) {
    let visible = $state(false);
    let output = $state("");
    let worker: Worker | undefined;

    function append(text: string) {
      output = output ? `${output}\n${text}` : text;
    }

    return {
      panels: [
        {
          panel,
          get visible() {
            return visible;
          },
          get content() {
            return output;
          },
          close() {
            visible = false;
          },
        },
      ],
      commands: [
        {
          id: "view-js-console",
          menu: "view" as const,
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
      runFile() {
        context.closeMenus();
        context.clearError();
        worker?.terminate();
        output = "";
        visible = true;
        context.showPanel(panel.id);
        try {
          worker = new Worker(new URL("./worker.ts", import.meta.url), {
            type: "module",
          });
          worker.onmessage = (event: MessageEvent<unknown>) => {
            if (typeof event.data === "string") {
              append(event.data);
            } else {
              console.error(
                "Invalid message from JavaScript worker.",
                event.data,
              );
            }
          };
          worker.onerror = (event) => {
            append(event.message);
            event.preventDefault();
          };
          worker.onmessageerror = () => {
            append(context.translate("jsMessageError"));
          };
          worker.postMessage(context.source());
        } catch (error) {
          worker?.terminate();
          worker = undefined;
          append(error instanceof Error ? error.message : String(error));
        }
      },
    };
  },
} satisfies IdePlugin;
