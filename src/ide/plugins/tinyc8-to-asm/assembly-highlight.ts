import type { SyntaxToken } from "../types.ts";
import { highlightMatches } from "../highlighting.ts";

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

export function highlightAssembly(source: string): SyntaxToken[] {
  return highlightMatches(source, tokenPattern, (text) => {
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
    return kind;
  });
}
