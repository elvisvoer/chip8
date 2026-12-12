type ShortcutEvent = Pick<
  KeyboardEvent,
  "key" | "code" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey"
>;

export const shortcuts = {
  examples: { label: "Examples", keys: "Ctrl/Cmd+E", aria: "Control+E Meta+E" },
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
  "view-emulator": {
    label: "Emulator",
    keys: "Ctrl/Cmd+Shift+F7",
    aria: "Control+Shift+F7 Meta+Shift+F7",
  },
  "view-errors": {
    label: "Run errors",
    keys: "Ctrl/Cmd+Shift+F8",
    aria: "Control+Shift+F8 Meta+Shift+F8",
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
  if (!(event.ctrlKey || event.metaKey) || event.altKey) {
    return undefined;
  }

  if (event.shiftKey && event.key === "F7") {
    return "view-emulator";
  }
  if (event.shiftKey && event.key === "F8") {
    return "view-errors";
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
