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
