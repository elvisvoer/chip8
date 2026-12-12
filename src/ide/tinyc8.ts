export const programs = [
  "br8kout.tc8",
  "chip8-picture.tc8",
  "chipcross.tc8",
  "dt-test.tc8",
  "elvis.tc8",
  "game-of-life.tc8",
  "ibm-logo.tc8",
  "pong.tc8",
  "snake.tc8",
  "sqrt-test.tc8",
  "zero-pong.tc8",
];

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

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function highlightTinyC8(source: string): string {
  return source.replace(tokenPattern, (token, offset: number) => {
    let className: string | undefined;

    if (token.startsWith("//") || token.startsWith("/*")) {
      className = "syntax-comment";
    } else if (token.startsWith('"')) {
      className = "syntax-string";
    } else if (/^(?:0[xX][\da-fA-F]+|0[bB][01]+|\d)/.test(token)) {
      className = "syntax-number";
    } else if (keywords.has(token)) {
      className = "syntax-keyword";
    } else if (builtins.has(token)) {
      className = "syntax-builtin";
    } else if (
      /^V[0-9A-F]$/i.test(token) ||
      ["I", "DT", "ST", "KEY"].includes(token)
    ) {
      className = "syntax-register";
    } else if (opcodes.has(token)) {
      className = "syntax-opcode";
    } else if (
      /^\s*$/.test(
        source.slice(source.lastIndexOf("\n", offset - 1) + 1, offset),
      ) &&
      /^\s*:/.test(source.slice(offset + token.length))
    ) {
      className = "syntax-label";
    } else if (/^\s*\(/.test(source.slice(offset + token.length))) {
      className = "syntax-function";
    } else if (
      /^(?:<<=|>>=|\+=|-=|~=|&=|\|=|\^=|\+\+|--|==|!=|&&|\|\||[=+\-*/%<>!&|^~])$/.test(
        token,
      )
    ) {
      className = "syntax-operator";
    } else if (/^[\[\]{}(),;:]$/.test(token)) {
      className = "syntax-punctuation";
    }

    const escaped = escapeHtml(token);
    return className ? `<span class="${className}">${escaped}</span>` : escaped;
  });
}

interface CommentResult {
  text: string;
  selectionStart: number;
  selectionEnd: number;
}

export function toggleComment(
  source: string,
  selectionStart: number,
  selectionEnd: number,
): CommentResult {
  const lines = source.split("\n");
  const lineStarts: number[] = [];

  for (let index = 0, offset = 0; index < lines.length; index += 1) {
    lineStarts.push(offset);
    offset += lines[index].length + 1;
  }

  const lineAt = (offset: number) => {
    for (let index = lineStarts.length - 1; index >= 0; index -= 1) {
      if (lineStarts[index] <= offset) {
        return index;
      }
    }
    return 0;
  };

  const firstLine = lineAt(selectionStart);
  let lastLine = lineAt(selectionEnd);
  if (
    selectionStart !== selectionEnd &&
    lastLine > firstLine &&
    lineStarts[lastLine] === selectionEnd
  ) {
    lastLine -= 1;
  }

  const selectedLines = lines.slice(firstLine, lastLine + 1);
  const uncomment =
    selectedLines.some((line) => line.trim().length > 0) &&
    selectedLines
      .filter((line) => line.trim().length > 0)
      .every((line) => /^\s*\/\//.test(line));
  const edits = new Map<
    number,
    { indent: number; removed: number; delta: number }
  >();

  for (let index = firstLine; index <= lastLine; index += 1) {
    const line = lines[index];
    if (!line.trim()) {
      continue;
    }

    const indent = line.match(/^\s*/)?.[0].length ?? 0;
    if (uncomment) {
      const marker = line.slice(indent).match(/^\/\/ ?/)?.[0];
      if (marker) {
        lines[index] =
          line.slice(0, indent) + line.slice(indent + marker.length);
        edits.set(index, {
          indent,
          removed: marker.length,
          delta: -marker.length,
        });
      }
    } else if (!/^\s*\/\//.test(line)) {
      lines[index] = `${line.slice(0, indent)}// ${line.slice(indent)}`;
      edits.set(index, { indent, removed: 0, delta: 3 });
    }
  }

  const updatedLineStarts: number[] = [];
  for (let index = 0, offset = 0; index < lines.length; index += 1) {
    updatedLineStarts.push(offset);
    offset += lines[index].length + 1;
  }

  const mapOffset = (offset: number) => {
    const lineIndex = lineAt(offset);
    const edit = edits.get(lineIndex);
    let column = offset - lineStarts[lineIndex];

    if (edit) {
      if (edit.delta > 0 && column >= edit.indent) {
        column += edit.delta;
      } else if (edit.delta < 0 && column > edit.indent) {
        column -= Math.min(edit.removed, column - edit.indent);
      }
    }

    return updatedLineStarts[lineIndex] + column;
  };

  return {
    text: lines.join("\n"),
    selectionStart: mapOffset(selectionStart),
    selectionEnd: mapOffset(selectionEnd),
  };
}
