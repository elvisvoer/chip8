import { describe, expect, it } from "vitest";
import { exampleProgramAction, shortcutAction } from "./utils/shortcuts.ts";
import { highlightTinyC8, toggleComment } from "./utils/tinyc8.ts";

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
    [{ key: "P", code: "KeyP", altKey: true, shiftKey: true }, "preferences"],
    [{ key: "T", code: "KeyT", altKey: true, shiftKey: true }, "theme"],
    [{ key: "D", code: "KeyD", altKey: true, shiftKey: true }, "theme-dark"],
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
    [
      { key: "F8", code: "F8", shiftKey: true, ctrlKey: false, metaKey: true },
      "view-errors",
    ],
    [{ key: "F7", code: "F7" }, undefined],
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

describe("toggleComment", () => {
  it("comments selected lines while preserving indentation and blank lines", () => {
    const source = "  V0 = 0x01;\n\n  draw(V0, V1, 0x1);";
    const result = toggleComment(source, 2, source.length);

    expect(result.text).toBe("  // V0 = 0x01;\n\n  // draw(V0, V1, 0x1);");
  });

  it("uncomments a fully commented selection and maps the selection", () => {
    const source = "  // V0 = 0x01;\n  // V1 = 0x02;";
    const start = source.indexOf("V0");
    const result = toggleComment(source, start, source.length);

    expect(result.text).toBe("  V0 = 0x01;\n  V1 = 0x02;");
    expect(result.selectionStart).toBe(2);
    expect(result.selectionEnd).toBe(result.text.length);
  });

  it("keeps existing comments when toggling a mixed selection", () => {
    const source = "// V0 = 0x01;\nV1 = 0x02;";

    expect(toggleComment(source, 0, source.length).text).toBe(
      "// V0 = 0x01;\n// V1 = 0x02;",
    );
  });
});

describe("highlightTinyC8", () => {
  it("highlights TinyC8 tokens and safely escapes source text", () => {
    const highlighted = highlightTinyC8(
      "if (V0 == 0x01) { draw(V0, V1, 0x1); } // <note>",
    );

    expect(highlighted).toContain('<span class="syntax-keyword">if</span>');
    expect(highlighted).toContain('<span class="syntax-register">V0</span>');
    expect(highlighted).toContain('<span class="syntax-number">0x01</span>');
    expect(highlighted).toContain('<span class="syntax-builtin">draw</span>');
    expect(highlighted).toContain("&lt;note&gt;");
  });
});
