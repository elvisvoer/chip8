import { assemblyPlugin } from "./assembly/assembly.svelte.ts";
import { runInNewTabPlugin } from "./run-in-new-tab/run-in-new-tab.ts";
import type { ShortcutDefinition } from "../utils/shortcut-definitions.ts";
import type {
  IdePlugin,
  PanelPluginInstance,
  PluginContext,
  PluginInstance,
} from "./types.ts";

export const plugins: readonly IdePlugin[] = [
  runInNewTabPlugin,
  assemblyPlugin,
];
export type PluginPanelName = string;
export const pluginPanels = plugins.flatMap((plugin) =>
  plugin.panel ? [plugin.panel] : [],
);
const registeredShortcuts: Record<string, ShortcutDefinition> = {};
const panelIds = new Set<string>(["emulator", "errors"]);
for (const plugin of plugins) {
  if (plugin.panel) {
    if (panelIds.has(plugin.panel.id)) {
      throw new Error(`Duplicate plugin panel: ${plugin.panel.id}`);
    }
    panelIds.add(plugin.panel.id);
  }
  for (const [id, shortcut] of Object.entries(plugin.shortcuts)) {
    if (Object.hasOwn(registeredShortcuts, id)) {
      throw new Error(`Duplicate plugin command: ${id}`);
    }
    registeredShortcuts[id] = shortcut;
  }
}
export const pluginShortcuts = registeredShortcuts;

export function createPlugins(context: PluginContext) {
  return plugins.map((plugin) => {
    const instance = plugin.create(context);
    if (instance.panel?.id !== plugin.panel?.id) {
      throw new Error(
        `Plugin returned a different panel: ${instance.panel?.id ?? "(none)"}`,
      );
    }

    const commands = new Set<string>();
    for (const command of instance.commands) {
      if (
        commands.has(command.id) ||
        !Object.hasOwn(plugin.shortcuts, command.id) ||
        plugin.shortcuts[command.id] !== command.shortcut
      ) {
        throw new Error(`Invalid plugin command: ${command.id}`);
      }
      commands.add(command.id);
    }
    for (const id of Object.keys(plugin.shortcuts)) {
      if (!commands.has(id)) {
        throw new Error(`Missing plugin command: ${id}`);
      }
    }
    return instance;
  });
}

export function hasPluginPanel(
  plugin: PluginInstance,
): plugin is PanelPluginInstance {
  return plugin.panel !== undefined;
}
