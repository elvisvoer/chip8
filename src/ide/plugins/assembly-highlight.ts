import type { SyntaxHighlightPlugin, SyntaxToken } from "./index.ts";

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
  "SKIP",
]);
const keywords = new Set(["IF", "TO"]);
const tokenPattern =
  /0[xX][\da-fA-F]+\b|[A-Za-z_][A-Za-z_0-9]*|<<=|>>=|:=|\|=|&=|\^=|\+=|-=|~=|==|!=/g;

export const assemblyHighlightPlugin: SyntaxHighlightPlugin = {
  kind: "syntax-highlight",
  panel: "asm",
  highlight(source) {
    const tokens: SyntaxToken[] = [];
    let end = 0;
    for (const match of source.matchAll(tokenPattern)) {
      const text = match[0];
      if (match.index > end) {
        tokens.push({ text: source.slice(end, match.index) });
      }

      let kind: SyntaxToken["kind"];
      if (/^0[xX]/.test(text)) {
        kind = "number";
      } else if (opcodes.has(text)) {
        kind = "opcode";
      } else if (keywords.has(text)) {
        kind = "keyword";
      } else if (
        /^V[0-9A-F]$/.test(text) ||
        ["I", "DT", "ST", "KEY"].includes(text)
      ) {
        kind = "register";
      } else if (/^(?:<<=|>>=|:=|\|=|&=|\^=|\+=|-=|~=|==|!=)$/.test(text)) {
        kind = "operator";
      }
      tokens.push({ text, kind });
      end = match.index + text.length;
    }
    if (end < source.length) {
      tokens.push({ text: source.slice(end) });
    }
    return tokens;
  },
};
