import { pluginShortcuts } from "./plugins/index.ts";
import {
  altShift,
  defineShortcut,
  functionKey,
  withoutAlt,
  type ShortcutDefinition,
} from "./shortcut-definitions.ts";

const coreShortcuts = {
  "new-file": altShift("newFile", "New file", "N"),
  "open-file": altShift("openFile", "Open file", "O"),
  "save-file": defineShortcut(
    "saveFile",
    "Save",
    "S",
    withoutAlt((event) => !event.shiftKey && event.key.toLowerCase() === "s"),
  ),
  "save-as": defineShortcut(
    "saveAs",
    "Save as",
    "Shift+S",
    withoutAlt((event) => event.shiftKey && event.key.toLowerCase() === "s"),
  ),
  preferences: altShift("preferences", "Preferences", "P"),
  theme: altShift("theme", "Theme", "T"),
  language: altShift("language", "Language", "G"),
  "language-en": altShift("english", "English", "E"),
  "language-ro": altShift("romanian", "Romanian", "R"),
  "theme-dark": altShift("dark", "Dark", "D"),
  "theme-system": altShift("system", "System", "S"),
  "theme-light": altShift("light", "Light", "L"),
  comment: defineShortcut(
    "comment",
    "Toggle Comment",
    "/",
    withoutAlt((event) => event.key === "/" || event.code === "Slash"),
  ),
  run: defineShortcut(
    "run",
    "Run",
    "Enter",
    withoutAlt((event) => event.key === "Enter" && !event.shiftKey),
  ),
  "view-errors": functionKey("errors", "Errors", "F8"),
  "keyboard-shortcuts": defineShortcut(
    "keyboardShortcuts",
    "Keyboard Shortcuts",
    "Shift+,",
    withoutAlt(
      (event) =>
        event.shiftKey && (event.key === "<" || event.code === "Comma"),
    ),
  ),
  about: defineShortcut(
    "about",
    "About",
    "Shift+.",
    withoutAlt(
      (event) =>
        event.shiftKey && (event.key === ">" || event.code === "Period"),
    ),
  ),
} as const satisfies Record<string, ShortcutDefinition>;

for (const id of Object.keys(pluginShortcuts)) {
  if (Object.hasOwn(coreShortcuts, id)) {
    throw new Error(`Plugin command conflicts with a core shortcut: ${id}`);
  }
}

export const shortcuts: typeof coreShortcuts &
  Record<string, ShortcutDefinition> = {
  ...coreShortcuts,
  ...pluginShortcuts,
};

export type ShortcutName = keyof typeof shortcuts;

export function shortcutAvailable(
  name: ShortcutName,
  activePluginCommands: ReadonlySet<string>,
  showRun = true,
): boolean {
  return (
    (name !== "run" || showRun) &&
    (!Object.hasOwn(pluginShortcuts, name) || activePluginCommands.has(name))
  );
}

// Function keys take precedence over physical-code matches on remapped keyboards.
const matchingShortcuts = (
  Object.entries(shortcuts) as [ShortcutName, ShortcutDefinition][]
).sort(([, a], [, b]) => b.priority - a.priority);

export function shortcutAction(
  event: Parameters<ShortcutDefinition["matches"]>[0],
  available: (name: ShortcutName) => boolean = () => true,
): ShortcutName | undefined {
  if (!(event.ctrlKey || event.metaKey)) {
    return undefined;
  }

  return matchingShortcuts.find(
    ([name, shortcut]) => available(name) && shortcut.matches(event),
  )?.[0];
}
