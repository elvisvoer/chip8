import type { Component } from "svelte";
import type { DockEdge, FloatingRect } from "../layout/dock-geometry.ts";
import type { TranslationKey } from "../preferences/language.ts";
import type { ShortcutDefinition } from "../shortcut-definitions.ts";

export type PluginPanel<Id extends string = string> = {
  id: Id;
  labelKey: TranslationKey;
  closeLabelKey: TranslationKey;
  emptyLabelKey: TranslationKey;
  defaultLocation: DockEdge | "floating";
  defaultRect: FloatingRect;
  persistVisibility: boolean;
  order?: number;
  component: Component<{ content: unknown; label: string; emptyLabel: string }>;
};

export type PluginContext = {
  source: () => string;
  closeMenus: () => void;
  showPanel: (panel: string) => void;
  clearError: () => void;
  showError: (error: unknown) => void;
  showErrorMessage: (key: TranslationKey) => void;
  translate: (key: TranslationKey) => string;
  initialVisibility: (panel: string) => boolean;
};

export type PluginCommandContribution = {
  id: string;
  menu: "run" | "view";
  execute: () => void;
  checked?: () => boolean;
  beforeCore?: boolean;
};

export type PluginCommand = PluginCommandContribution & {
  shortcut: ShortcutDefinition;
};

export type PanelPluginInstance<Id extends string = string> = {
  panel: PluginPanel<Id>;
  readonly visible: boolean;
  readonly content: unknown;
  close: () => void;
};

export type PluginInstance = {
  panels?: PanelPluginInstance[];
  commands: PluginCommandContribution[];
  runFile?: () => void;
};

export type PluginManifest = {
  name: string;
  version: string;
  description: string;
  permissions: {
    "static-fs"?: boolean;
  };
};

export type LanguageContribution = {
  id: string;
  fileExtensions?: readonly string[];
  highlight: (source: string) => SyntaxToken[];
};

export type IdePlugin = {
  manifest: PluginManifest;
  panels?: readonly PluginPanel[];
  shortcuts: Record<string, ShortcutDefinition>;
  defaultFileExtension?: string;
  fileExtensions?: readonly string[];
  editorLabels?: { editor: TranslationKey; source: TranslationKey };
  languages?: readonly LanguageContribution[];
  standalone?: {
    matches: (hash: string) => boolean;
    load: () => Promise<{ default: Component }>;
  };
  initialize?: () => Promise<void>;
  create: (context: PluginContext) => PluginInstance;
};

export type SyntaxToken = {
  text: string;
  kind?:
    | "opcode"
    | "keyword"
    | "register"
    | "number"
    | "operator"
    | "comment"
    | "string"
    | "builtin"
    | "label"
    | "function"
    | "punctuation";
};
