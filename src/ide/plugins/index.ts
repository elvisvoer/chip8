import { chip8Plugin } from "./chip8/chip8.svelte.ts";
import { createPluginRegistry } from "./registry.ts";
import type { IdePlugin } from "./types.ts";

export const plugins: readonly IdePlugin[] = [chip8Plugin];
export type PluginPanelName = string;

const volumeFiles = import.meta.glob("./*/*-volume.json", {
  eager: true,
  import: "default",
});

export const {
  pluginPanels,
  pluginShortcuts,
  defaultFileExtension,
  highlightSource,
  standaloneView,
  initializePlugins,
  createPlugins,
} = createPluginRegistry(plugins, volumeFiles);
