import { chip8Plugin } from "./chip8/chip8.svelte.ts";
import { validatePluginManifest } from "./manifest.ts";
import { mountStaticVolume } from "./static-volume.ts";
import type { ShortcutDefinition } from "../shortcut-definitions.ts";
import type { IdePlugin, PluginContext } from "./types.ts";

export const plugins: readonly IdePlugin[] = [chip8Plugin];
export type PluginPanelName = string;
export const pluginPanels = plugins.flatMap(
  (pluginDefinition) => pluginDefinition.panels ?? [],
);
const registeredShortcuts: Record<string, ShortcutDefinition> = {};
const registeredPanelIds = new Set<string>(["errors"]);
const registeredPluginNames = new Set<string>();
let editorFileExtension: string | undefined;
for (const pluginDefinition of plugins) {
  validatePluginManifest(pluginDefinition.manifest);
  if (registeredPluginNames.has(pluginDefinition.manifest.name)) {
    throw new Error(`Duplicate plugin name: ${pluginDefinition.manifest.name}`);
  }
  registeredPluginNames.add(pluginDefinition.manifest.name);
  if (pluginDefinition.defaultFileExtension !== undefined) {
    if (editorFileExtension !== undefined) {
      throw new Error("Multiple plugins provide a default file extension");
    }
    if (!/^\.[^/\\\0]+$/.test(pluginDefinition.defaultFileExtension)) {
      throw new Error(
        `Invalid default file extension: ${pluginDefinition.defaultFileExtension}`,
      );
    }
    editorFileExtension = pluginDefinition.defaultFileExtension;
  }
  for (const panel of pluginDefinition.panels ?? []) {
    if (registeredPanelIds.has(panel.id)) {
      throw new Error(`Duplicate plugin panel: ${panel.id}`);
    }
    registeredPanelIds.add(panel.id);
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
export const defaultFileExtension = editorFileExtension ?? "";
export const pluginShortcuts = Object.fromEntries(
  Object.entries(registeredShortcuts).sort(
    ([, a], [, b]) => (a.order ?? 0) - (b.order ?? 0),
  ),
);

export function standaloneView(hash: string) {
  const matches = plugins.flatMap((plugin) =>
    plugin.standalone?.matches(hash) ? [plugin.standalone] : [],
  );
  if (matches.length > 1) {
    throw new Error("Multiple plugin standalone views match the URL");
  }
  return matches[0];
}

const volumeFiles = import.meta.glob("./*/*-volume.json", {
  eager: true,
  import: "default",
});

export async function initializePlugins(): Promise<void> {
  await Promise.all(
    plugins.map(async (plugin) => {
      await mountStaticVolume(plugin.manifest, volumeFiles);
      await plugin.initialize?.();
    }),
  );
}

export function createPlugins(context: PluginContext) {
  return plugins.map((pluginDefinition) => {
    const pluginInstance = pluginDefinition.create(context);
    const definitions = pluginDefinition.panels ?? [];
    const panels = pluginInstance.panels ?? [];
    if (
      panels.length !== definitions.length ||
      panels.some(
        (instance, index) => instance.panel.id !== definitions[index].id,
      )
    ) {
      throw new Error("Plugin returned different panels than registered");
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
