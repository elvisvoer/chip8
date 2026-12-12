import { describe, expect, it } from "vitest";
import { highlightTinyC8 } from "./utils/highlight.ts";
import { toggleComment } from "./utils/comments.ts";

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
