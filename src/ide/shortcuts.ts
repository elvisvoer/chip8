type ShortcutEvent = Pick<KeyboardEvent, "key" | "code" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey">;

export const shortcuts = {
  open: { label: "Open...", keys: "Ctrl/Cmd+O", aria: "Control+O Meta+O" },
  comment: { label: "Toggle Comment", keys: "Ctrl/Cmd+/", aria: "Control+/ Meta+/" },
  run: { label: "Run", keys: "Ctrl/Cmd+Enter", aria: "Control+Enter Meta+Enter" },
  "run-tab": { label: "Run in a new tab", keys: "Ctrl/Cmd+Shift+Enter", aria: "Control+Shift+Enter Meta+Shift+Enter" },
  "keyboard-shortcuts": { label: "Keyboard Shortcuts", keys: "Ctrl/Cmd+Shift+,", aria: "Control+Shift+, Meta+Shift+," },
  about: { label: "About", keys: "Ctrl/Cmd+Shift+.", aria: "Control+Shift+. Meta+Shift+." },
} as const;

export function shortcutAction(event: ShortcutEvent): keyof typeof shortcuts | undefined {
  if (!(event.ctrlKey || event.metaKey) || event.altKey) return undefined;

  if (event.key.toLowerCase() === "o") return "open";
  if (event.key === "/" || event.code === "Slash") return "comment";
  if (event.key === "Enter") return event.shiftKey ? "run-tab" : "run";
  if (event.shiftKey && (event.key === "<" || event.code === "Comma")) return "keyboard-shortcuts";
  if (event.shiftKey && (event.key === ">" || event.code === "Period")) return "about";
  return undefined;
}
