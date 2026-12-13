import { validatePluginManifest } from "./manifest.ts";
import { mountStaticVolume } from "./static-volume.ts";
import type { ShortcutDefinition } from "../shortcut-definitions.ts";
import type { TranslationKey } from "../preferences/language.ts";
import type { IdePlugin, PluginContext } from "./types.ts";

export function createPluginRegistry(
  plugins: readonly IdePlugin[],
  volumeFiles: Readonly<Record<string, unknown>>,
) {
  const pluginPanels = plugins.flatMap((plugin) => plugin.panels ?? []);
  const registeredShortcuts: Record<string, ShortcutDefinition> = {};
  const registeredPanelIds = new Set<string>(["errors"]);
  const registeredPluginNames = new Set<string>();
  let editorFileExtension: string | undefined;
  const filePlugins = new Map<string, IdePlugin[]>();

  for (const plugin of plugins) {
    validatePluginManifest(plugin.manifest);
    if (registeredPluginNames.has(plugin.manifest.name)) {
      throw new Error(`Duplicate plugin name: ${plugin.manifest.name}`);
    }
    registeredPluginNames.add(plugin.manifest.name);
    for (const extension of plugin.fileExtensions ?? []) {
      if (!/^\.[a-z0-9]+$/.test(extension)) {
        throw new Error(`Invalid plugin file extension: ${extension}`);
      }
      const matches = filePlugins.get(extension) ?? [];
      if (matches.includes(plugin)) {
        throw new Error(`Duplicate plugin file extension: ${extension}`);
      }
      if (
        matches.some(
          (other) =>
            (other.highlight && plugin.highlight) ||
            (other.editorLabels && plugin.editorLabels),
        )
      ) {
        throw new Error(`Conflicting editor providers for ${extension}`);
      }
      matches.push(plugin);
      filePlugins.set(extension, matches);
    }
    if (plugin.defaultFileExtension !== undefined) {
      if (editorFileExtension !== undefined) {
        throw new Error("Multiple plugins provide a default file extension");
      }
      if (!/^\.[^/\\\0]+$/.test(plugin.defaultFileExtension)) {
        throw new Error(
          `Invalid default file extension: ${plugin.defaultFileExtension}`,
        );
      }
      editorFileExtension = plugin.defaultFileExtension;
    }
    for (const panel of plugin.panels ?? []) {
      if (registeredPanelIds.has(panel.id)) {
        throw new Error(`Duplicate plugin panel: ${panel.id}`);
      }
      registeredPanelIds.add(panel.id);
    }
    for (const [commandId, shortcut] of Object.entries(plugin.shortcuts)) {
      if (Object.hasOwn(registeredShortcuts, commandId)) {
        throw new Error(`Duplicate plugin command: ${commandId}`);
      }
      registeredShortcuts[commandId] = shortcut;
    }
  }

  if (
    editorFileExtension !== undefined &&
    !filePlugins
      .get(editorFileExtension)
      ?.some((plugin) => plugin.defaultFileExtension === editorFileExtension)
  ) {
    throw new Error("Default file extension must be registered by its plugin");
  }

  const pluginShortcuts = Object.fromEntries(
    Object.entries(registeredShortcuts).sort(
      ([, a], [, b]) => (a.order ?? 0) - (b.order ?? 0),
    ),
  );
  const initializations = new Map<IdePlugin, Promise<void>>();

  function pluginsForFile(path: string): readonly IdePlugin[] {
    if (!path) {
      return filePlugins.get(editorFileExtension ?? "") ?? [];
    }
    const name = path.slice(path.lastIndexOf("/") + 1).toLowerCase();
    const dot = name.lastIndexOf(".");
    return dot < 0 ? [] : (filePlugins.get(name.slice(dot)) ?? []);
  }

  function initializePlugin(plugin: IdePlugin): Promise<void> {
    let ready = initializations.get(plugin);
    if (!ready) {
      ready = Promise.resolve()
        .then(async () => {
          await mountStaticVolume(plugin.manifest, volumeFiles);
          await plugin.initialize?.();
        })
        .catch((error: unknown) => {
          initializations.delete(plugin);
          throw error;
        });
      initializations.set(plugin, ready);
    }
    return ready;
  }

  return {
    pluginPanels,
    pluginShortcuts,
    defaultFileExtension: editorFileExtension ?? "",
    pluginsForFile,
    highlightSource(source: string, path = "") {
      const highlight = pluginsForFile(path).find(
        (plugin) => plugin.highlight,
      )?.highlight;
      return highlight ? highlight(source) : [{ text: source }];
    },
    editorLabels(path: string): {
      editor: TranslationKey;
      source: TranslationKey;
    } {
      return (
        pluginsForFile(path).find((plugin) => plugin.editorLabels)
          ?.editorLabels ?? {
          editor: "plainTextEditor",
          source: "plainTextSourceEditor",
        }
      );
    },
    standaloneView(hash: string) {
      const matches = plugins.flatMap((plugin) =>
        plugin.standalone?.matches(hash) ? [plugin.standalone] : [],
      );
      if (matches.length > 1) {
        throw new Error("Multiple plugin standalone views match the URL");
      }
      return matches[0];
    },
    async initializePlugins(): Promise<void> {
      const results = await Promise.allSettled(plugins.map(initializePlugin));
      const errors = results.flatMap((result) =>
        result.status === "rejected" ? [result.reason] : [],
      );
      if (errors.length === 1) {
        throw errors[0];
      }
      if (errors.length > 1) {
        throw new AggregateError(
          errors,
          `Plugin initialization failed: ${errors.map(String).join("; ")}`,
        );
      }
    },
    createPlugins(context: PluginContext) {
      const instances = plugins.map((plugin) => {
        const instance = plugin.create(context);
        const definitions = plugin.panels ?? [];
        const panels = instance.panels ?? [];
        if (
          panels.length !== definitions.length ||
          panels.some(
            (panel, index) => panel.panel.id !== definitions[index].id,
          )
        ) {
          throw new Error("Plugin returned different panels than registered");
        }

        const registeredCommandIds = new Set<string>();
        const commands = instance.commands.map((command) => {
          if (
            registeredCommandIds.has(command.id) ||
            !Object.hasOwn(plugin.shortcuts, command.id)
          ) {
            throw new Error(`Invalid plugin command: ${command.id}`);
          }
          registeredCommandIds.add(command.id);
          return { ...command, shortcut: plugin.shortcuts[command.id] };
        });
        for (const commandId of Object.keys(plugin.shortcuts)) {
          if (!registeredCommandIds.has(commandId)) {
            throw new Error(`Missing plugin command: ${commandId}`);
          }
        }
        return { ...instance, commands, definition: plugin };
      });
      for (const [extension, definitions] of filePlugins) {
        if (
          instances.filter(
            (instance) =>
              instance.runFile && definitions.includes(instance.definition),
          ).length > 1
        ) {
          throw new Error(`Multiple Run handlers for ${extension}`);
        }
      }
      return instances;
    },
  };
}
