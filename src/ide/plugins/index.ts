import { chip8Plugin } from "./chip8/chip8.svelte.ts";
import { javascriptPlugin } from "./javascript/javascript.svelte.ts";
import { terminalPlugin } from "./terminal/terminal.svelte.ts";
import { tinyc8LanguageSupportPlugin } from "./tinyc8-language-support/tinyc8-language-support.svelte.ts";
import { tinyc8ToAsmPlugin } from "./tinyc8-to-asm/tinyc8-to-asm.svelte.ts";
import { createPluginRegistry } from "./registry.ts";
import type { IdePlugin } from "./types.ts";

export const plugins: readonly IdePlugin[] = [
  chip8Plugin,
  tinyc8ToAsmPlugin,
  tinyc8LanguageSupportPlugin,
  javascriptPlugin,
  terminalPlugin,
];
export type PluginPanelName = string;

const volumeFiles = import.meta.glob("./*/*-volume.json", {
  eager: true,
  import: "default",
});

export const {
  pluginPanels,
  pluginShortcuts,
  defaultFileExtension,
  pluginsForFile,
  highlightLanguage,
  highlightSource,
  editorLabels,
  standaloneView,
  initializePlugins,
  createPlugins,
} = createPluginRegistry(plugins, volumeFiles);
