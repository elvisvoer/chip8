import { describe, expect, it } from "vitest";
import { shortcutAction, shortcutAvailable, shortcuts } from "./shortcuts.ts";

describe("menu shortcuts", () => {
  const base = {
    ctrlKey: true,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    key: "",
    code: "",
  };

  it.each([
    [{ key: "N", code: "KeyN", altKey: true, shiftKey: true }, "new-file"],
    [{ key: "O", code: "KeyO", altKey: true, shiftKey: true }, "open-file"],
    [
      {
        key: "O",
        code: "KeyO",
        altKey: true,
        shiftKey: true,
        ctrlKey: false,
        metaKey: true,
      },
      "open-file",
    ],
    [{ key: "s", code: "KeyS" }, "save-file"],
    [{ key: "s", code: "KeyS", ctrlKey: false, metaKey: true }, "save-file"],
    [{ key: "S", code: "KeyS", shiftKey: true }, "save-as"],
    [
      { key: "S", code: "KeyS", shiftKey: true, ctrlKey: false, metaKey: true },
      "save-as",
    ],
    [{ key: "P", code: "KeyP", altKey: true, shiftKey: true }, "preferences"],
    [{ key: "T", code: "KeyT", altKey: true, shiftKey: true }, "theme"],
    [{ key: "D", code: "KeyD", altKey: true, shiftKey: true }, "theme-dark"],
    [{ key: "S", code: "KeyS", altKey: true, shiftKey: true }, "theme-system"],
    [
      {
        key: "L",
        code: "KeyL",
        altKey: true,
        shiftKey: true,
        ctrlKey: false,
        metaKey: true,
      },
      "theme-light",
    ],
    [{ key: "G", code: "KeyG", altKey: true, shiftKey: true }, "language"],
    [{ key: "E", code: "KeyE", altKey: true, shiftKey: true }, "language-en"],
    [{ key: "R", code: "KeyR", altKey: true, shiftKey: true }, "language-ro"],
    [{ key: "A", code: "KeyA", altKey: true, shiftKey: true }, "view-asm"],
    [{ key: "B", code: "KeyB", altKey: true, shiftKey: true }, "view-terminal"],
    [
      {
        key: "B",
        code: "KeyB",
        altKey: true,
        shiftKey: true,
        ctrlKey: false,
        metaKey: true,
      },
      "view-terminal",
    ],
    [
      {
        key: "A",
        code: "KeyA",
        altKey: true,
        shiftKey: true,
        ctrlKey: false,
        metaKey: true,
      },
      "view-asm",
    ],
    [{ key: "A", code: "KeyA", altKey: true }, undefined],
    [
      {
        key: "A",
        code: "KeyA",
        altKey: true,
        shiftKey: true,
        getModifierState: () => true,
      },
      undefined,
    ],
    [{ key: "P", code: "KeyP", altKey: true }, undefined],
    [
      { key: "P", code: "KeyP", altKey: true, shiftKey: true, ctrlKey: false },
      undefined,
    ],
    [
      {
        key: "P",
        code: "KeyP",
        altKey: true,
        shiftKey: true,
        getModifierState: () => true,
      },
      undefined,
    ],
    [{ key: "/", code: "Slash" }, "comment"],
    [{ key: "Enter", code: "Enter" }, "run"],
    [{ key: "Enter", code: "Enter", shiftKey: true }, "run-tab"],
    [{ key: "F7", code: "F7", shiftKey: true }, "view-emulator"],
    [{ key: "F7", code: "Slash", shiftKey: true }, "view-emulator"],
    [
      { key: "F8", code: "F8", shiftKey: true, ctrlKey: false, metaKey: true },
      "view-errors",
    ],
    [{ key: "F7", code: "F7" }, undefined],
    [{ key: "F9", code: "F9", shiftKey: true }, "compile-asm"],
    [
      { key: "F9", code: "F9", shiftKey: true, ctrlKey: false, metaKey: true },
      "compile-asm",
    ],
    [{ key: "F9", code: "F9" }, undefined],
    [{ key: "F9", code: "F9", shiftKey: true, altKey: true }, undefined],
    [{ key: "F8", code: "F8", shiftKey: true, altKey: true }, undefined],
    [{ key: "<", code: "Comma", shiftKey: true }, "keyboard-shortcuts"],
    [{ key: ",", code: "Comma" }, undefined],
    [
      {
        key: "<",
        code: "Comma",
        shiftKey: true,
        ctrlKey: false,
        metaKey: true,
      },
      "keyboard-shortcuts",
    ],
    [{ key: ">", code: "Period", shiftKey: true }, "about"],
    [{ key: ".", code: "Period" }, undefined],
    [{ key: "Enter", code: "Enter", altKey: true }, undefined],
    [{ key: "Enter", code: "Enter", ctrlKey: false }, undefined],
    [{ key: "Enter", code: "Enter", ctrlKey: false, metaKey: true }, "run"],
  ] as const)("maps %o to %s", (event, expected) => {
    expect(shortcutAction({ ...base, ...event })).toBe(expected);
  });

  it("only matches active plugin shortcuts while retaining core shortcuts", () => {
    const active = new Set(["view-js-console"]);
    const available = (name: string) => shortcutAvailable(name, active);
    expect(
      shortcutAction(
        { ...base, key: "F9", code: "F9", shiftKey: true },
        available,
      ),
    ).toBeUndefined();
    expect(
      shortcutAction(
        { ...base, key: "A", code: "KeyA", altKey: true, shiftKey: true },
        available,
      ),
    ).toBeUndefined();
    expect(
      shortcutAction(
        { ...base, key: "F8", code: "F8", shiftKey: true },
        available,
      ),
    ).toBe("view-errors");
    expect(
      shortcutAction({ ...base, key: "Enter", code: "Enter" }, available),
    ).toBe("run");
    expect(
      shortcutAction({ ...base, key: "Enter", code: "Enter" }, (name) =>
        shortcutAvailable(name, active, false),
      ),
    ).toBeUndefined();
    expect(
      shortcutAction(
        { ...base, key: "J", code: "KeyJ", altKey: true, shiftKey: true },
        available,
      ),
    ).toBe("view-js-console");
  });

  it.each([
    [
      "new-file",
      "Ctrl/Cmd+Alt+Shift+N",
      "Control+Alt+Shift+N Meta+Alt+Shift+N",
    ],
    [
      "open-file",
      "Ctrl/Cmd+Alt+Shift+O",
      "Control+Alt+Shift+O Meta+Alt+Shift+O",
    ],
    ["save-file", "Ctrl/Cmd+S", "Control+S Meta+S"],
    ["save-as", "Ctrl/Cmd+Shift+S", "Control+Shift+S Meta+Shift+S"],
    ["comment", "Ctrl/Cmd+/", "Control+/ Meta+/"],
    ["run-tab", "Ctrl/Cmd+Shift+Enter", "Control+Shift+Enter Meta+Shift+Enter"],
    [
      "view-asm",
      "Ctrl/Cmd+Alt+Shift+A",
      "Control+Alt+Shift+A Meta+Alt+Shift+A",
    ],
    [
      "view-terminal",
      "Ctrl/Cmd+Alt+Shift+B",
      "Control+Alt+Shift+B Meta+Alt+Shift+B",
    ],
    ["keyboard-shortcuts", "Ctrl/Cmd+Shift+,", "Control+Shift+, Meta+Shift+,"],
  ] as const)(
    "formats %s for the menu and accessibility",
    (name, keys, aria) => {
      expect(shortcuts[name]).toMatchObject({ keys, aria });
    },
  );
});
