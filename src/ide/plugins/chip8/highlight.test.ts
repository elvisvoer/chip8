import { describe, expect, it } from "vitest";
import { highlightTinyC8 } from "./highlight.ts";

describe("highlightTinyC8", () => {
  it("classifies TinyC8 tokens while preserving the original text", () => {
    const source = "if (V0 == 0x01) { draw(V0, V1, 0x1); } // <note>";
    const highlighted = highlightTinyC8(source);

    expect(highlighted).toContainEqual({ text: "if", kind: "keyword" });
    expect(highlighted).toContainEqual({ text: "V0", kind: "register" });
    expect(highlighted).toContainEqual({ text: "0x01", kind: "number" });
    expect(highlighted).toContainEqual({ text: "draw", kind: "builtin" });
    expect(highlighted.map((token) => token.text).join("")).toBe(source);
  });
});
