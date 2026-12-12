import { describe, expect, it } from "vitest";
import {
  exampleProgramAction,
  exampleProgramShortcut,
  shortcutAction,
  shortcuts,
} from "./shortcuts.ts";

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
    [{ key: "S", code: "KeyS", shiftKey: true }, undefined],
    [{ key: "e", code: "KeyE" }, "examples"],
    [{ key: "E", code: "KeyE", shiftKey: true }, "examples"],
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
    ["comment", "Ctrl/Cmd+/", "Control+/ Meta+/"],
    ["run-tab", "Ctrl/Cmd+Shift+Enter", "Control+Shift+Enter Meta+Shift+Enter"],
    [
      "view-asm",
      "Ctrl/Cmd+Alt+Shift+A",
      "Control+Alt+Shift+A Meta+Alt+Shift+A",
    ],
    ["keyboard-shortcuts", "Ctrl/Cmd+Shift+,", "Control+Shift+, Meta+Shift+,"],
  ] as const)(
    "formats %s for the menu and accessibility",
    (name, keys, aria) => {
      expect(shortcuts[name]).toMatchObject({ keys, aria });
    },
  );

  describe("example shortcuts", () => {
    const base = {
      ctrlKey: true,
      metaKey: false,
      altKey: true,
      shiftKey: false,
      key: "",
      code: "",
    };

    it("maps numbered example shortcuts and ignores indexes outside the list", () => {
      expect(
        exampleProgramAction({ ...base, key: "1", code: "Digit1" }, 11),
      ).toBe(0);
      expect(
        exampleProgramAction({ ...base, key: "0", code: "Digit0" }, 11),
      ).toBe(9);
      expect(
        exampleProgramAction({ ...base, key: "-", code: "Minus" }, 11),
      ).toBe(10);
      expect(
        exampleProgramAction({ ...base, key: "2", code: "Digit2" }, 1),
      ).toBeUndefined();
    });

    it("formats numbered example shortcuts", () => {
      expect(exampleProgramShortcut(0)).toEqual({
        keys: "Ctrl/Cmd+Alt+1",
        aria: "Control+Alt+1 Meta+Alt+1",
      });
      expect(exampleProgramShortcut(9).keys).toBe("Ctrl/Cmd+Alt+0");
      expect(exampleProgramShortcut(10).aria).toBe("Control+Alt+- Meta+Alt+-");
    });
  });
});
