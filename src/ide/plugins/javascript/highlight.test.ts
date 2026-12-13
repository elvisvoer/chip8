import { describe, expect, it } from "vitest";
import { highlightJavaScript } from "./highlight.ts";

describe("highlightJavaScript", () => {
  it("highlights JavaScript tokens and preserves the source", () => {
    const source =
      'const answer = 0xff + 12.5e-2;\nconsole.log("hello", answer); // <note>';
    const tokens = highlightJavaScript(source);
    expect(tokens.map((token) => token.text).join("")).toBe(source);
    expect(tokens).toContainEqual({ text: "const", kind: "keyword" });
    expect(tokens).toContainEqual({ text: "console", kind: "builtin" });
    expect(tokens).toContainEqual({ text: "log", kind: "function" });
    expect(tokens).toContainEqual({ text: "0xff", kind: "number" });
    expect(tokens).toContainEqual({ text: "12.5e-2", kind: "number" });
    expect(tokens).toContainEqual({ text: '"hello"', kind: "string" });
    expect(tokens).toContainEqual({ text: "+", kind: "operator" });
    expect(tokens).toContainEqual({ text: "// <note>", kind: "comment" });
  });

  it("distinguishes template expressions, regular expressions, and division", () => {
    const source =
      "const msg = `hello ${Math.max(1, 2)}`; /a[0-9]+/gi.test(msg); 6 / 2";
    const tokens = highlightJavaScript(source);
    expect(tokens.map((token) => token.text).join("")).toBe(source);
    expect(tokens).toContainEqual({ text: "`hello ${", kind: "string" });
    expect(tokens).toContainEqual({ text: "Math", kind: "builtin" });
    expect(tokens).toContainEqual({ text: "max", kind: "function" });
    expect(tokens).toContainEqual({ text: "}`", kind: "string" });
    expect(tokens).toContainEqual({ text: "/a[0-9]+/gi", kind: "string" });
    expect(tokens).toContainEqual({ text: "/", kind: "operator" });
  });

  it("handles incomplete code and does not treat property names as keywords", () => {
    const source = "object?.default;\n'not closed\n/* unfinished <img src=x>";
    const tokens = highlightJavaScript(source);
    expect(tokens.map((token) => token.text).join("")).toBe(source);
    expect(tokens).toContainEqual({ text: "default", kind: undefined });
    expect(tokens).toContainEqual({ text: "'not closed", kind: "string" });
    expect(tokens).toContainEqual({
      text: "/* unfinished <img src=x>",
      kind: "comment",
    });
    expect(highlightJavaScript("")).toEqual([]);
  });
});
