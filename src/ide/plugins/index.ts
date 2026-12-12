import { assemblyPlugin } from "./assembly/assembly.svelte.ts";
import { emulatorPlugin } from "./emulator/emulator.svelte.ts";
import { runInNewTabPlugin } from "./run-in-new-tab/run-in-new-tab.ts";
import type { ShortcutDefinition } from "../utils/shortcut-definitions.ts";
import type {
  IdePlugin,
  PanelPluginInstance,
  PluginContext,
  PluginInstance,
} from "./types.ts";

export const plugins: readonly IdePlugin[] = [
  emulatorPlugin,
  runInNewTabPlugin,
  assemblyPlugin,
];
export type PluginPanelName = string;
export const pluginPanels = plugins.flatMap((pluginDefinition) =>
  pluginDefinition.panel ? [pluginDefinition.panel] : [],
);
const registeredShortcuts: Record<string, ShortcutDefinition> = {};
const registeredPanelIds = new Set<string>(["errors"]);
for (const pluginDefinition of plugins) {
  if (pluginDefinition.panel) {
    if (registeredPanelIds.has(pluginDefinition.panel.id)) {
      throw new Error(`Duplicate plugin panel: ${pluginDefinition.panel.id}`);
    }
    registeredPanelIds.add(pluginDefinition.panel.id);
  }
  for (const [commandId, shortcut] of Object.entries(
    pluginDefinition.shortcuts,
  )) {
    if (Object.hasOwn(registeredShortcuts, commandId)) {
      throw new Error(`Duplicate plugin command: ${commandId}`);
    }
    registeredShortcuts[commandId] = shortcut;
  }
}
export const pluginShortcuts = registeredShortcuts;

export function createPlugins(context: PluginContext) {
  return plugins.map((pluginDefinition) => {
    const pluginInstance = pluginDefinition.create(context);
    if (pluginInstance.panel?.id !== pluginDefinition.panel?.id) {
      throw new Error(
        `Plugin returned a different panel: ${pluginInstance.panel?.id ?? "(none)"}`,
      );
    }

    const registeredCommandIds = new Set<string>();
    for (const command of pluginInstance.commands) {
      if (
        registeredCommandIds.has(command.id) ||
        !Object.hasOwn(pluginDefinition.shortcuts, command.id) ||
        pluginDefinition.shortcuts[command.id] !== command.shortcut
      ) {
        throw new Error(`Invalid plugin command: ${command.id}`);
      }
      registeredCommandIds.add(command.id);
    }
    for (const commandId of Object.keys(pluginDefinition.shortcuts)) {
      if (!registeredCommandIds.has(commandId)) {
        throw new Error(`Missing plugin command: ${commandId}`);
      }
    }
    return pluginInstance;
  });
}

export function hasPluginPanel(
  plugin: PluginInstance,
): plugin is PanelPluginInstance {
  return plugin.panel !== undefined;
}
