type ShortcutEvent = Pick<KeyboardEvent, "key" | "code" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey">;

export function shortcutAction(event: ShortcutEvent): "open" | "comment" | "run" | "run-tab" | "about" | undefined {
  if (!(event.ctrlKey || event.metaKey) || event.altKey) return undefined;

  if (event.key.toLowerCase() === "o") return "open";
  if (event.key === "/" || event.code === "Slash") return "comment";
  if (event.key === "Enter") return event.shiftKey ? "run-tab" : "run";
  if (event.shiftKey && (event.key === ">" || event.code === "Period")) return "about";
  return undefined;
}
