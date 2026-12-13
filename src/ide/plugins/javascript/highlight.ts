import jsTokens from "js-tokens";
import type { SyntaxToken } from "../types.ts";

const keywords = new Set([
  "async",
  "await",
  "break",
  "case",
  "catch",
  "class",
  "const",
  "continue",
  "debugger",
  "default",
  "delete",
  "do",
  "else",
  "export",
  "extends",
  "false",
  "finally",
  "for",
  "function",
  "if",
  "import",
  "in",
  "instanceof",
  "let",
  "new",
  "null",
  "of",
  "return",
  "static",
  "super",
  "switch",
  "this",
  "throw",
  "true",
  "try",
  "typeof",
  "var",
  "void",
  "while",
  "with",
  "yield",
]);

const builtins = new Set([
  "Array",
  "BigInt",
  "Boolean",
  "Date",
  "Error",
  "Infinity",
  "JSON",
  "Map",
  "Math",
  "NaN",
  "Number",
  "Object",
  "Promise",
  "RegExp",
  "Set",
  "String",
  "Symbol",
  "Uint8Array",
  "console",
  "globalThis",
  "undefined",
]);

const trivia = new Set([
  "WhiteSpace",
  "LineTerminatorSequence",
  "SingleLineComment",
  "MultiLineComment",
  "HashbangComment",
]);

export function highlightJavaScript(source: string): SyntaxToken[] {
  const rawTokens = Array.from(jsTokens(source));
  let previous = "";

  return rawTokens.map((token, index) => {
    let kind: SyntaxToken["kind"];
    switch (token.type) {
      case "SingleLineComment":
      case "MultiLineComment":
      case "HashbangComment":
        kind = "comment";
        break;
      case "StringLiteral":
      case "RegularExpressionLiteral":
      case "NoSubstitutionTemplate":
      case "TemplateHead":
      case "TemplateMiddle":
      case "TemplateTail":
        kind = "string";
        break;
      case "NumericLiteral":
        kind = "number";
        break;
      case "IdentifierName": {
        const property = previous === "." || previous === "?.";
        if (!property && keywords.has(token.value)) {
          kind = "keyword";
        } else if (!property && builtins.has(token.value)) {
          kind = "builtin";
        } else {
          let next = index + 1;
          while (next < rawTokens.length && trivia.has(rawTokens[next].type)) {
            next += 1;
          }
          if (rawTokens[next]?.value === "(") {
            kind = "function";
          }
        }
        break;
      }
      case "Punctuator":
        kind = /^[()[\]{}.,;:]$/.test(token.value) ? "punctuation" : "operator";
        break;
    }
    if (!trivia.has(token.type)) {
      previous = token.value;
    }
    return { text: token.value, kind };
  });
}
