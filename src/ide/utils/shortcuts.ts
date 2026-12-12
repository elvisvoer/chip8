type ShortcutEvent = Pick<
  KeyboardEvent,
  "key" | "code" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey"
> &
  Partial<Pick<KeyboardEvent, "getModifierState">>;

export const shortcuts = {
  examples: { label: "Examples", keys: "Ctrl/Cmd+E", aria: "Control+E Meta+E" },
  preferences: {
    label: "Preferences",
    keys: "Ctrl/Cmd+Alt+Shift+P",
    aria: "Control+Alt+Shift+P Meta+Alt+Shift+P",
  },
  theme: {
    label: "Theme",
    keys: "Ctrl/Cmd+Alt+Shift+T",
    aria: "Control+Alt+Shift+T Meta+Alt+Shift+T",
  },
  language: {
    label: "Language",
    keys: "Ctrl/Cmd+Alt+Shift+G",
    aria: "Control+Alt+Shift+G Meta+Alt+Shift+G",
  },
  "language-en": {
    label: "English",
    keys: "Ctrl/Cmd+Alt+Shift+E",
    aria: "Control+Alt+Shift+E Meta+Alt+Shift+E",
  },
  "language-ro": {
    label: "Romanian",
    keys: "Ctrl/Cmd+Alt+Shift+R",
    aria: "Control+Alt+Shift+R Meta+Alt+Shift+R",
  },
  "theme-dark": {
    label: "Dark",
    keys: "Ctrl/Cmd+Alt+Shift+D",
    aria: "Control+Alt+Shift+D Meta+Alt+Shift+D",
  },
  "theme-system": {
    label: "System",
    keys: "Ctrl/Cmd+Alt+Shift+S",
    aria: "Control+Alt+Shift+S Meta+Alt+Shift+S",
  },
  "theme-light": {
    label: "Light",
    keys: "Ctrl/Cmd+Alt+Shift+L",
    aria: "Control+Alt+Shift+L Meta+Alt+Shift+L",
  },
  comment: {
    label: "Toggle Comment",
    keys: "Ctrl/Cmd+/",
    aria: "Control+/ Meta+/",
  },
  run: {
    label: "Run",
    keys: "Ctrl/Cmd+Enter",
    aria: "Control+Enter Meta+Enter",
  },
  "run-tab": {
    label: "Run in a new tab",
    keys: "Ctrl/Cmd+Shift+Enter",
    aria: "Control+Shift+Enter Meta+Shift+Enter",
  },
  "compile-asm": {
    label: "Compile to Chip8 asm",
    keys: "Ctrl/Cmd+Shift+F9",
    aria: "Control+Shift+F9 Meta+Shift+F9",
  },
  "view-emulator": {
    label: "Emulator",
    keys: "Ctrl/Cmd+Shift+F7",
    aria: "Control+Shift+F7 Meta+Shift+F7",
  },
  "view-errors": {
    label: "Errors",
    keys: "Ctrl/Cmd+Shift+F8",
    aria: "Control+Shift+F8 Meta+Shift+F8",
  },
  "view-asm": {
    label: "Assembly",
    keys: "Ctrl/Cmd+Alt+Shift+A",
    aria: "Control+Alt+Shift+A Meta+Alt+Shift+A",
  },
  "keyboard-shortcuts": {
    label: "Keyboard Shortcuts",
    keys: "Ctrl/Cmd+Shift+,",
    aria: "Control+Shift+, Meta+Shift+,",
  },
  about: {
    label: "About",
    keys: "Ctrl/Cmd+Shift+.",
    aria: "Control+Shift+. Meta+Shift+.",
  },
} as const;

export function shortcutAction(
  event: ShortcutEvent,
): keyof typeof shortcuts | undefined {
  if (!(event.ctrlKey || event.metaKey)) {
    return undefined;
  }

  if (event.altKey) {
    if (event.shiftKey && !event.getModifierState?.("AltGraph")) {
      switch (event.code) {
        case "KeyP":
          return "preferences";
        case "KeyT":
          return "theme";
        case "KeyD":
          return "theme-dark";
        case "KeyS":
          return "theme-system";
        case "KeyL":
          return "theme-light";
        case "KeyG":
          return "language";
        case "KeyE":
          return "language-en";
        case "KeyR":
          return "language-ro";
        case "KeyA":
          return "view-asm";
      }
    }
    return undefined;
  }

  if (event.shiftKey && event.key === "F7") {
    return "view-emulator";
  }
  if (event.shiftKey && event.key === "F8") {
    return "view-errors";
  }
  if (event.shiftKey && event.key === "F9") {
    return "compile-asm";
  }
  if (event.key.toLowerCase() === "e") {
    return "examples";
  }
  if (event.key === "/" || event.code === "Slash") {
    return "comment";
  }
  if (event.key === "Enter") {
    return event.shiftKey ? "run-tab" : "run";
  }
  if (event.shiftKey && (event.key === "<" || event.code === "Comma")) {
    return "keyboard-shortcuts";
  }
  if (event.shiftKey && (event.key === ">" || event.code === "Period")) {
    return "about";
  }
  return undefined;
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
