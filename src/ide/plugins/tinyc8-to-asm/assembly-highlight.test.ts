import { describe, expect, it } from "vitest";
import { highlightAssembly } from "./assembly-highlight.ts";

describe("panel syntax highlighting", () => {
  it("highlights assembly instructions, registers, values, and operators", () => {
    const source =
      "0x200 JUMP IF VF != 0xff\n0x202 I := 0x20a\nSKIP IF KEY == V0";
    const tokens = highlightAssembly(source);

    expect(tokens.map((token) => token.text).join("")).toBe(source);
    expect(tokens).toContainEqual({ text: "JUMP", kind: "opcode" });
    expect(tokens).toContainEqual({ text: "IF", kind: "keyword" });
    expect(tokens).toContainEqual({ text: "VF", kind: "register" });
    expect(tokens).toContainEqual({ text: "KEY", kind: "register" });
    expect(tokens).toContainEqual({ text: "I", kind: "register" });
    expect(tokens).toContainEqual({ text: "0x200", kind: "number" });
    expect(tokens).toContainEqual({ text: ":=", kind: "operator" });
    expect(tokens).toContainEqual({ text: "!=", kind: "operator" });
  });

  it("preserves unrecognized text without interpreting it as HTML", () => {
    const source = '<img src="x"> & unknown\n';
    const tokens = highlightAssembly(source);
    expect(tokens.map((token) => token.text).join("")).toBe(source);
    expect(tokens).toContainEqual({ text: "unknown", kind: undefined });
    expect(highlightAssembly("")).toEqual([]);
  });
});
