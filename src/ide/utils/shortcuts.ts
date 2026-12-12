import { pluginShortcuts } from "../plugins/index.ts";
import {
  altShift,
  defineShortcut,
  formatShortcut,
  functionKey,
  withoutAlt,
  type ShortcutDefinition,
} from "./shortcut-definitions.ts";

const coreShortcuts = {
  examples: defineShortcut(
    "examples",
    "Examples",
    "E",
    withoutAlt((event) => event.key.toLowerCase() === "e"),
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
  "run-tab": defineShortcut(
    "runInNewTab",
    "Run in a new tab",
    "Shift+Enter",
    withoutAlt((event) => event.key === "Enter" && event.shiftKey),
  ),
  "view-emulator": functionKey("emulator", "Emulator", "F7"),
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

// Function keys take precedence over physical-code matches on remapped keyboards.
const matchingShortcuts = (
  Object.entries(shortcuts) as [ShortcutName, ShortcutDefinition][]
).sort(([, a], [, b]) => b.priority - a.priority);

export function shortcutAction(
  event: Parameters<ShortcutDefinition["matches"]>[0],
): ShortcutName | undefined {
  if (!(event.ctrlKey || event.metaKey)) {
    return undefined;
  }

  return matchingShortcuts.find(([, shortcut]) => shortcut.matches(event))?.[0];
}

export function exampleProgramShortcut(index: number) {
  const key = index < 9 ? String(index + 1) : index === 9 ? "0" : "-";
  return formatShortcut(`Alt+${key}`);
}

export function exampleProgramAction(
  event: Parameters<ShortcutDefinition["matches"]>[0],
  programCount: number,
): number | undefined {
  if (!(event.ctrlKey || event.metaKey) || !event.altKey || event.shiftKey) {
    return undefined;
  }

  let index: number;
  if (/^[1-9]$/.test(event.key)) {
    index = Number(event.key) - 1;
  } else if (event.key === "0") {
    index = 9;
  } else if (event.key === "-") {
    index = 10;
  } else {
    return undefined;
  }

  return index < programCount ? index : undefined;
}
