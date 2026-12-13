import type { SyntaxToken } from "./types.ts";

export function highlightMatches(
  source: string,
  pattern: RegExp,
  classify: (text: string, offset: number) => SyntaxToken["kind"],
): SyntaxToken[] {
  const tokens: SyntaxToken[] = [];
  let previousMatchEnd = 0;
  for (const match of source.matchAll(pattern)) {
    const text = match[0];
    if (match.index > previousMatchEnd) {
      tokens.push({ text: source.slice(previousMatchEnd, match.index) });
    }
    tokens.push({ text, kind: classify(text, match.index) });
    previousMatchEnd = match.index + text.length;
  }
  if (previousMatchEnd < source.length) {
    tokens.push({ text: source.slice(previousMatchEnd) });
  }
  return tokens;
}
