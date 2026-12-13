import { describe, expect, it } from "vitest";
import { highlightTinyC8 } from "./highlight.ts";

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
