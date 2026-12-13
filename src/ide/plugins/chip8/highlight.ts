import type { SyntaxToken } from "../types.ts";

const keywords = new Set([
  "static",
  "const",
  "byte",
  "void",
  "noreturn",
  "do",
  "while",
  "for",
  "if",
  "else",
  "goto",
  "break",
  "continue",
  "SKIP",
]);

const builtins = new Set([
  "clear",
  "draw",
  "rand",
  "font",
  "bcd",
  "read",
  "save",
  "load",
  "saveFlags",
  "loadFlags",
  "hires",
  "noop",
  "skipKey",
]);

const opcodes = new Set([
  "NOOP",
  "CLEAR",
  "HIRES",
  "JUMP",
  "DRAW",
  "RAND",
  "FONT",
  "READ",
  "BCDC",
  "CALL",
  "RETURN",
  "SAVE",
  "LOAD",
  "POPF",
  "PUSHF",
  "INC",
]);

const tokenPattern =
  /\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\\n])*"|0[xX][\da-fA-F]+|0[bB][01]+|\b\d+(?:\.\d+)?\b|[A-Za-z_][A-Za-z_0-9]*|<<=|>>=|\+=|-=|~=|&=|\|=|\^=|\+\+|--|==|!=|&&|\|\||[=+\-*/%<>!&|^~]|[\[\]{}(),;:]/g;

export function highlightTinyC8(source: string): SyntaxToken[] {
  const tokens: SyntaxToken[] = [];
  let previousMatchEnd = 0;
  for (const match of source.matchAll(tokenPattern)) {
    const token = match[0];
    const offset = match.index;
    if (offset > previousMatchEnd) {
      tokens.push({ text: source.slice(previousMatchEnd, offset) });
    }
    let kind: SyntaxToken["kind"];

    if (token.startsWith("//") || token.startsWith("/*")) {
      kind = "comment";
    } else if (token.startsWith('"')) {
      kind = "string";
    } else if (/^(?:0[xX][\da-fA-F]+|0[bB][01]+|\d)/.test(token)) {
      kind = "number";
    } else if (keywords.has(token)) {
      kind = "keyword";
    } else if (builtins.has(token)) {
      kind = "builtin";
    } else if (
      /^V[0-9A-F]$/i.test(token) ||
      ["I", "DT", "ST", "KEY"].includes(token)
    ) {
      kind = "register";
    } else if (opcodes.has(token)) {
      kind = "opcode";
    } else if (
      /^\s*$/.test(
        source.slice(source.lastIndexOf("\n", offset - 1) + 1, offset),
      ) &&
      /^\s*:/.test(source.slice(offset + token.length))
    ) {
      kind = "label";
    } else if (/^\s*\(/.test(source.slice(offset + token.length))) {
      kind = "function";
    } else if (
      /^(?:<<=|>>=|\+=|-=|~=|&=|\|=|\^=|\+\+|--|==|!=|&&|\|\||[=+\-*/%<>!&|^~])$/.test(
        token,
      )
    ) {
      kind = "operator";
    } else if (/^[\[\]{}(),;:]$/.test(token)) {
      kind = "punctuation";
    }

    tokens.push({ text: token, kind });
    previousMatchEnd = offset + token.length;
  }
  if (previousMatchEnd < source.length) {
    tokens.push({ text: source.slice(previousMatchEnd) });
  }
  return tokens;
}
