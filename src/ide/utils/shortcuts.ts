import type { TranslationKey } from "./language.ts";

type ShortcutEvent = Pick<
  KeyboardEvent,
  "key" | "code" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey"
> &
  Partial<Pick<KeyboardEvent, "getModifierState">>;

type ShortcutDefinition = {
  label: string;
  labelKey: TranslationKey;
  keys: string;
  aria: string;
  matches: (event: ShortcutEvent) => boolean;
  priority: number;
};

function formatShortcut(keys: string) {
  return {
    keys: `Ctrl/Cmd+${keys}`,
    aria: `Control+${keys} Meta+${keys}`,
  };
}

function defineShortcut(
  labelKey: TranslationKey,
  label: string,
  keys: string,
  matches: ShortcutDefinition["matches"],
  priority = 0,
): ShortcutDefinition {
  return { labelKey, label, ...formatShortcut(keys), matches, priority };
}

function altShift(labelKey: TranslationKey, label: string, key: string) {
  return defineShortcut(
    labelKey,
    label,
    `Alt+Shift+${key}`,
    (event) =>
      event.altKey &&
      event.shiftKey &&
      !event.getModifierState?.("AltGraph") &&
      event.code === `Key${key}`,
  );
}

function withoutAlt(match: (event: ShortcutEvent) => boolean) {
  return (event: ShortcutEvent) => !event.altKey && match(event);
}

function functionKey(labelKey: TranslationKey, label: string, key: string) {
  return defineShortcut(
    labelKey,
    label,
    `Shift+${key}`,
    withoutAlt((event) => event.shiftKey && event.key === key),
    1,
  );
}

export const shortcuts = {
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
  "compile-asm": functionKey("compileAsm", "Compile to Chip8 asm", "F9"),
  "view-emulator": functionKey("emulator", "Emulator", "F7"),
  "view-errors": functionKey("errors", "Errors", "F8"),
  "view-asm": altShift("assembly", "Assembly", "A"),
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

export type ShortcutName = keyof typeof shortcuts;

// Function keys take precedence over physical-code matches on remapped keyboards.
const matchingShortcuts = (
  Object.entries(shortcuts) as [ShortcutName, ShortcutDefinition][]
).sort(([, a], [, b]) => b.priority - a.priority);

export function shortcutAction(event: ShortcutEvent): ShortcutName | undefined {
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
  event: ShortcutEvent,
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
