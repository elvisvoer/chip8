import { describe, expect, it } from "vitest";
import { toggleComment } from "./comments.ts";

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
