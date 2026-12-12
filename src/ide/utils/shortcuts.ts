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
  priority?: number;
};

function altShift(code: string) {
  return (event: ShortcutEvent) =>
    event.altKey &&
    event.shiftKey &&
    !event.getModifierState?.("AltGraph") &&
    event.code === code;
}

function withoutAlt(match: (event: ShortcutEvent) => boolean) {
  return (event: ShortcutEvent) => !event.altKey && match(event);
}

export const shortcuts = {
  examples: {
    label: "Examples",
    labelKey: "examples",
    keys: "Ctrl/Cmd+E",
    aria: "Control+E Meta+E",
    matches: withoutAlt((event) => event.key.toLowerCase() === "e"),
  },
  preferences: {
    label: "Preferences",
    labelKey: "preferences",
    keys: "Ctrl/Cmd+Alt+Shift+P",
    aria: "Control+Alt+Shift+P Meta+Alt+Shift+P",
    matches: altShift("KeyP"),
  },
  theme: {
    label: "Theme",
    labelKey: "theme",
    keys: "Ctrl/Cmd+Alt+Shift+T",
    aria: "Control+Alt+Shift+T Meta+Alt+Shift+T",
    matches: altShift("KeyT"),
  },
  language: {
    label: "Language",
    labelKey: "language",
    keys: "Ctrl/Cmd+Alt+Shift+G",
    aria: "Control+Alt+Shift+G Meta+Alt+Shift+G",
    matches: altShift("KeyG"),
  },
  "language-en": {
    label: "English",
    labelKey: "english",
    keys: "Ctrl/Cmd+Alt+Shift+E",
    aria: "Control+Alt+Shift+E Meta+Alt+Shift+E",
    matches: altShift("KeyE"),
  },
  "language-ro": {
    label: "Romanian",
    labelKey: "romanian",
    keys: "Ctrl/Cmd+Alt+Shift+R",
    aria: "Control+Alt+Shift+R Meta+Alt+Shift+R",
    matches: altShift("KeyR"),
  },
  "theme-dark": {
    label: "Dark",
    labelKey: "dark",
    keys: "Ctrl/Cmd+Alt+Shift+D",
    aria: "Control+Alt+Shift+D Meta+Alt+Shift+D",
    matches: altShift("KeyD"),
  },
  "theme-system": {
    label: "System",
    labelKey: "system",
    keys: "Ctrl/Cmd+Alt+Shift+S",
    aria: "Control+Alt+Shift+S Meta+Alt+Shift+S",
    matches: altShift("KeyS"),
  },
  "theme-light": {
    label: "Light",
    labelKey: "light",
    keys: "Ctrl/Cmd+Alt+Shift+L",
    aria: "Control+Alt+Shift+L Meta+Alt+Shift+L",
    matches: altShift("KeyL"),
  },
  comment: {
    label: "Toggle Comment",
    labelKey: "comment",
    keys: "Ctrl/Cmd+/",
    aria: "Control+/ Meta+/",
    matches: withoutAlt((event) => event.key === "/" || event.code === "Slash"),
  },
  run: {
    label: "Run",
    labelKey: "run",
    keys: "Ctrl/Cmd+Enter",
    aria: "Control+Enter Meta+Enter",
    matches: withoutAlt((event) => event.key === "Enter" && !event.shiftKey),
  },
  "run-tab": {
    label: "Run in a new tab",
    labelKey: "runInNewTab",
    keys: "Ctrl/Cmd+Shift+Enter",
    aria: "Control+Shift+Enter Meta+Shift+Enter",
    matches: withoutAlt((event) => event.key === "Enter" && event.shiftKey),
  },
  "compile-asm": {
    label: "Compile to Chip8 asm",
    labelKey: "compileAsm",
    keys: "Ctrl/Cmd+Shift+F9",
    aria: "Control+Shift+F9 Meta+Shift+F9",
    matches: withoutAlt((event) => event.shiftKey && event.key === "F9"),
    priority: 1,
  },
  "view-emulator": {
    label: "Emulator",
    labelKey: "emulator",
    keys: "Ctrl/Cmd+Shift+F7",
    aria: "Control+Shift+F7 Meta+Shift+F7",
    matches: withoutAlt((event) => event.shiftKey && event.key === "F7"),
    priority: 1,
  },
  "view-errors": {
    label: "Errors",
    labelKey: "errors",
    keys: "Ctrl/Cmd+Shift+F8",
    aria: "Control+Shift+F8 Meta+Shift+F8",
    matches: withoutAlt((event) => event.shiftKey && event.key === "F8"),
    priority: 1,
  },
  "view-asm": {
    label: "Assembly",
    labelKey: "assembly",
    keys: "Ctrl/Cmd+Alt+Shift+A",
    aria: "Control+Alt+Shift+A Meta+Alt+Shift+A",
    matches: altShift("KeyA"),
  },
  "keyboard-shortcuts": {
    label: "Keyboard Shortcuts",
    labelKey: "keyboardShortcuts",
    keys: "Ctrl/Cmd+Shift+,",
    aria: "Control+Shift+, Meta+Shift+,",
    matches: withoutAlt(
      (event) =>
        event.shiftKey && (event.key === "<" || event.code === "Comma"),
    ),
  },
  about: {
    label: "About",
    labelKey: "about",
    keys: "Ctrl/Cmd+Shift+.",
    aria: "Control+Shift+. Meta+Shift+.",
    matches: withoutAlt(
      (event) =>
        event.shiftKey && (event.key === ">" || event.code === "Period"),
    ),
  },
} as const satisfies Record<string, ShortcutDefinition>;

export type ShortcutName = keyof typeof shortcuts;

// Function keys take precedence over physical-code matches on remapped keyboards.
const matchingShortcuts = (
  Object.entries(shortcuts) as [ShortcutName, ShortcutDefinition][]
).sort(([, a], [, b]) => (b.priority ?? 0) - (a.priority ?? 0));

export function shortcutAction(event: ShortcutEvent): ShortcutName | undefined {
  if (!(event.ctrlKey || event.metaKey)) {
    return undefined;
  }

  return matchingShortcuts.find(([, shortcut]) => shortcut.matches(event))?.[0];
}

export function exampleProgramShortcut(index: number) {
  const key = index < 9 ? String(index + 1) : index === 9 ? "0" : "-";
  return {
    keys: `Ctrl/Cmd+Alt+${key}`,
    aria: `Control+Alt+${key} Meta+Alt+${key}`,
  };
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
