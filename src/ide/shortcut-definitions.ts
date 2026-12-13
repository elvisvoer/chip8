import type { TranslationKey } from "./preferences/language.ts";

type ShortcutEvent = Pick<
  KeyboardEvent,
  "key" | "code" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey"
> &
  Partial<Pick<KeyboardEvent, "getModifierState">>;

export type ShortcutDefinition = {
  label: string;
  labelKey: TranslationKey;
  keys: string;
  aria: string;
  matches: (event: ShortcutEvent) => boolean;
  priority: number;
  order?: number;
};

export function formatShortcut(keys: string) {
  return {
    keys: `Ctrl/Cmd+${keys}`,
    aria: `Control+${keys} Meta+${keys}`,
  };
}

export function defineShortcut(
  labelKey: TranslationKey,
  label: string,
  keys: string,
  matches: ShortcutDefinition["matches"],
  priority = 0,
): ShortcutDefinition {
  return { labelKey, label, ...formatShortcut(keys), matches, priority };
}

export function altShift(labelKey: TranslationKey, label: string, key: string) {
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

export function withoutAlt(match: (event: ShortcutEvent) => boolean) {
  return (event: ShortcutEvent) => !event.altKey && match(event);
}

export function functionKey(
  labelKey: TranslationKey,
  label: string,
  key: string,
) {
  return defineShortcut(
    labelKey,
    label,
    `Shift+${key}`,
    withoutAlt((event) => event.shiftKey && event.key === key),
    1,
  );
}
