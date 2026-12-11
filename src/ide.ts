const programs = [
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
    } else if (/^V[0-9A-F]$/i.test(token) || ["I", "DT", "ST", "KEY"].includes(token)) {
      className = "syntax-register";
    } else if (opcodes.has(token)) {
      className = "syntax-opcode";
    } else if (
      /^\s*$/.test(source.slice(source.lastIndexOf("\n", offset - 1) + 1, offset)) &&
      /^\s*:/.test(source.slice(offset + token.length))
    ) {
      className = "syntax-label";
    } else if (/^\s*\(/.test(source.slice(offset + token.length))) {
      className = "syntax-function";
    } else if (/^(?:<<=|>>=|\+=|-=|~=|&=|\|=|\^=|\+\+|--|==|!=|&&|\|\||[=+\-*/%<>!&|^~])$/.test(token)) {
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
      if (lineStarts[index] <= offset) return index;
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
  const edits = new Map<number, { indent: number; removed: number; delta: number }>();

  for (let index = firstLine; index <= lastLine; index += 1) {
    const line = lines[index];
    if (!line.trim()) continue;

    const indent = line.match(/^\s*/)?.[0].length ?? 0;
    if (uncomment) {
      const marker = line.slice(indent).match(/^\/\/ ?/)?.[0];
      if (marker) {
        lines[index] = line.slice(0, indent) + line.slice(indent + marker.length);
        edits.set(index, { indent, removed: marker.length, delta: -marker.length });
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

export function initializeIde() {
  const editor = document.querySelector<HTMLTextAreaElement>("#code-editor");
  const highlightedCode = document.querySelector<HTMLElement>("#highlighted-code");
  const currentFile = document.querySelector<HTMLElement>("#current-file");
  const status = document.querySelector<HTMLElement>("#editor-status");
  const openDialog = document.querySelector<HTMLDialogElement>(".open-dialog");
  const aboutDialog = document.querySelector<HTMLDialogElement>(".about-dialog");
  const programPicker = document.querySelector<HTMLSelectElement>("#program-picker");
  const openForm = document.querySelector<HTMLFormElement>("#open-program-form");

  if (
    !editor ||
    !highlightedCode ||
    !currentFile ||
    !status ||
    !openDialog ||
    !aboutDialog ||
    !programPicker ||
    !openForm
  ) {
    throw new Error("IDE interface is missing a required element");
  }

  for (const program of programs) {
    programPicker.add(new Option(program, program));
  }

  const updateHighlight = () => {
    highlightedCode.innerHTML = highlightTinyC8(editor.value);
    highlightedCode.style.transform = `translate(${-editor.scrollLeft}px, ${-editor.scrollTop}px)`;
  };

  const setStatus = (message: string, isError = false) => {
    status.textContent = message;
    status.dataset.error = String(isError);
  };

  const showOpenDialog = () => {
    if (!openDialog.open) openDialog.showModal();
    programPicker.focus();
  };

  const closeMenus = () => {
    document.querySelectorAll<HTMLButtonElement>(".menu-trigger[aria-expanded='true']").forEach((button) => {
      button.setAttribute("aria-expanded", "false");
      const menuId = button.getAttribute("aria-controls");
      if (menuId) {
        const menu = document.getElementById(menuId);
        if (menu) menu.hidden = true;
      }
    });
  };

  editor.addEventListener("input", updateHighlight);
  editor.addEventListener("scroll", updateHighlight);
  editor.addEventListener("click", () => setStatus(currentFile.textContent ?? "Ready"));
  editor.addEventListener("keyup", () => setStatus(currentFile.textContent ?? "Ready"));
  updateHighlight();

  document.querySelectorAll<HTMLButtonElement>(".menu-trigger[aria-controls]").forEach((button) => {
    button.addEventListener("click", () => {
      const menuId = button.getAttribute("aria-controls");
      const menu = menuId ? document.getElementById(menuId) : null;
      if (!menu) return;

      const shouldOpen = button.getAttribute("aria-expanded") !== "true";
      closeMenus();
      button.setAttribute("aria-expanded", String(shouldOpen));
      menu.hidden = !shouldOpen;
    });
  });

  document.addEventListener("click", (event) => {
    if (!(event.target instanceof Element) || !event.target.closest(".menu-group")) {
      closeMenus();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeMenus();
  });

  document.querySelector<HTMLButtonElement>("[data-action='open']")?.addEventListener("click", () => {
    closeMenus();
    showOpenDialog();
  });

  document.querySelector<HTMLButtonElement>("[data-action='cancel-open']")?.addEventListener("click", () => {
    openDialog.close();
  });

  document.querySelector<HTMLButtonElement>("[data-action='about']")?.addEventListener("click", () => {
    closeMenus();
    aboutDialog.showModal();
  });

  document.querySelector<HTMLButtonElement>("[data-action='close-about']")?.addEventListener("click", () => {
    aboutDialog.close();
  });

  document.querySelector<HTMLButtonElement>("[data-action='toggle-comment']")?.addEventListener("click", () => {
    closeMenus();
    const result = toggleComment(editor.value, editor.selectionStart, editor.selectionEnd);
    editor.value = result.text;
    editor.setSelectionRange(result.selectionStart, result.selectionEnd);
    editor.focus();
    updateHighlight();
    setStatus(currentFile.textContent ?? "Ready");
  });

  openForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const filename = programPicker.value;

    try {
      const response = await fetch(
        `${import.meta.env.BASE_URL}${encodeURIComponent(filename)}`,
      );
      if (!response.ok) {
        throw new Error(`Could not open ${filename} (HTTP ${response.status})`);
      }

      editor.value = await response.text();
      currentFile.textContent = filename;
      updateHighlight();
      openDialog.close();
      editor.focus();
      setStatus(`Opened ${filename}`);
    } catch (error) {
      console.error(error);
      setStatus(error instanceof Error ? error.message : String(error), true);
    }
  });

  const handleShortcut = (event: KeyboardEvent): boolean => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return false;

    if (event.key.toLowerCase() === "o") {
      event.preventDefault();
      closeMenus();
      showOpenDialog();
      return true;
    };

    if (event.key === "/" || event.code === "Slash") {
      event.preventDefault();
      const result = toggleComment(editor.value, editor.selectionStart, editor.selectionEnd);
      editor.value = result.text;
      editor.setSelectionRange(result.selectionStart, result.selectionEnd);
      editor.focus();
      updateHighlight();
      setStatus(currentFile.textContent ?? "Ready");
      return true;
    }

    return false;
  }

  document.addEventListener("keydown", handleShortcut);
}
