import { describe, expect, it } from "vitest";
import { exampleProgramAction, shortcutAction } from "./shortcuts.ts";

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
  });
});
