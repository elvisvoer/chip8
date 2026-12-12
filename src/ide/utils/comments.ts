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
  const originalLineOffsets: number[] = [];

  for (let index = 0, offset = 0; index < lines.length; index += 1) {
    originalLineOffsets.push(offset);
    offset += lines[index].length + 1;
  }

  const lineIndexAtOffset = (offset: number) => {
    for (let index = originalLineOffsets.length - 1; index >= 0; index -= 1) {
      if (originalLineOffsets[index] <= offset) {
        return index;
      }
    }
    return 0;
  };

  const firstSelectedLine = lineIndexAtOffset(selectionStart);
  let lastSelectedLine = lineIndexAtOffset(selectionEnd);
  if (
    selectionStart !== selectionEnd &&
    lastSelectedLine > firstSelectedLine &&
    originalLineOffsets[lastSelectedLine] === selectionEnd
  ) {
    lastSelectedLine -= 1;
  }

  const selectedLines = lines.slice(firstSelectedLine, lastSelectedLine + 1);
  const shouldUncomment =
    selectedLines.some((line) => line.trim().length > 0) &&
    selectedLines
      .filter((line) => line.trim().length > 0)
      .every((line) => /^\s*\/\//.test(line));
  const lineEdits = new Map<
    number,
    { indent: number; removed: number; delta: number }
  >();

  for (let index = firstSelectedLine; index <= lastSelectedLine; index += 1) {
    const line = lines[index];
    if (!line.trim()) {
      continue;
    }

    const indent = line.match(/^\s*/)?.[0].length ?? 0;
    if (shouldUncomment) {
      const marker = line.slice(indent).match(/^\/\/ ?/)?.[0];
      if (marker) {
        lines[index] =
          line.slice(0, indent) + line.slice(indent + marker.length);
        lineEdits.set(index, {
          indent,
          removed: marker.length,
          delta: -marker.length,
        });
      }
    } else if (!/^\s*\/\//.test(line)) {
      lines[index] = `${line.slice(0, indent)}// ${line.slice(indent)}`;
      lineEdits.set(index, { indent, removed: 0, delta: 3 });
    }
  }

  const updatedLineOffsets: number[] = [];
  for (let index = 0, offset = 0; index < lines.length; index += 1) {
    updatedLineOffsets.push(offset);
    offset += lines[index].length + 1;
  }

  const mapSelectionOffset = (offset: number) => {
    const lineIndex = lineIndexAtOffset(offset);
    const edit = lineEdits.get(lineIndex);
    let column = offset - originalLineOffsets[lineIndex];

    if (edit) {
      if (edit.delta > 0 && column >= edit.indent) {
        column += edit.delta;
      } else if (edit.delta < 0 && column > edit.indent) {
        column -= Math.min(edit.removed, column - edit.indent);
      }
    }

    return updatedLineOffsets[lineIndex] + column;
  };

  return {
    text: lines.join("\n"),
    selectionStart: mapSelectionOffset(selectionStart),
    selectionEnd: mapSelectionOffset(selectionEnd),
  };
}
