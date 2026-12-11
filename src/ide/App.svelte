<script lang="ts">
  import { tick } from "svelte";
  import { highlightTinyC8, programs, toggleComment } from "./tinyc8.ts";
  import { compileProgram, romToHash } from "./run.ts";
  import { shortcutAction, shortcuts } from "./shortcuts.ts";
  import Standalone from "./Standalone.svelte";
  import Button from "./ui/Button.svelte";
  import Dialog from "./ui/Dialog.svelte";
  import Menu from "./ui/Menu.svelte";

  type MenuName = "file" | "edit" | "run" | "help";

  let source = $state("");
  let currentFile = $state("");
  let status = $state("Ready");
  let isError = $state(false);
  let activeMenu = $state<MenuName | null>(null);
  let selectedProgram = $state(programs[0]);
  let scrollTop = $state(0);
  let scrollLeft = $state(0);
  let highlighted = $derived(highlightTinyC8(source));
  let runningRom = $state<Uint8Array | null>(null);
  let compileError = $state("");

  let editor: HTMLTextAreaElement;
  let programPicker: HTMLSelectElement;
  let openForm: HTMLFormElement;
  let openDialog = $state<HTMLDialogElement>(undefined!);
  let aboutDialog = $state<HTMLDialogElement>(undefined!);
  let shortcutsDialog = $state<HTMLDialogElement>(undefined!);

  function toggleMenu(menu: MenuName) {
    activeMenu = activeMenu === menu ? null : menu;
  }

  function closeMenus() {
    activeMenu = null;
  }

  function handleDocumentClick(event: MouseEvent) {
    if (!(event.target instanceof Element) || !event.target.closest(".menu-group")) {
      closeMenus();
    }
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === "Tab" && openDialog.open && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const submit = openForm.querySelector<HTMLButtonElement>('button[type="submit"]');
      if (submit && event.shiftKey && event.target === programPicker) {
        event.preventDefault();
        submit.focus();
      } else if (submit && !event.shiftKey && event.target === submit) {
        event.preventDefault();
        programPicker.focus();
      }
    }

    if (event.key === "Escape") {
      closeMenus();
      const target = event.target;
      if (target instanceof Node) {
        const dialog = [openDialog, shortcutsDialog].find(
          (element) => element.open && element.contains(target),
        );
        if (dialog) {
          event.preventDefault();
          dialog.close();
        }
      }
      return;
    }

    const action = shortcutAction(event);
    if (!action) return;
    event.preventDefault();

    switch (action) {
      case "open": showOpenDialog(); break;
      case "comment": closeMenus(); void applyToggleComment(); break;
      case "run": runProgram(false); break;
      case "run-tab": runProgram(true); break;
      case "keyboard-shortcuts": showShortcutsDialog(); break;
      case "about": showAboutDialog(); break;
    }
  }

  function showOpenDialog() {
    closeMenus();
    if (!openDialog.open) openDialog.showModal();
    programPicker.focus();
  }

  function showAboutDialog() {
    closeMenus();
    if (!aboutDialog.open) aboutDialog.showModal();
  }

  function showShortcutsDialog() {
    closeMenus();
    if (!shortcutsDialog.open) shortcutsDialog.showModal();
  }

  async function applyToggleComment() {
    const result = toggleComment(source, editor.selectionStart, editor.selectionEnd);
    source = result.text;
    isError = false;
    status = "Ready";
    await tick();
    editor.setSelectionRange(result.selectionStart, result.selectionEnd);
    editor.focus();
  }

  async function openProgram(event: SubmitEvent) {
    event.preventDefault();
    const filename = selectedProgram;

    try {
      const response = await fetch(
        `${import.meta.env.BASE_URL}${encodeURIComponent(filename)}`,
      );
      if (!response.ok) {
        throw new Error(`Could not open ${filename} (HTTP ${response.status})`);
      }

      source = await response.text();
      currentFile = filename;
      isError = false;
      status = "Opened";
      openDialog.close();
      await tick();
      editor.focus();
    } catch (error) {
      console.error(error);
      status = error instanceof Error ? error.message : String(error);
      isError = true;
    }
  }

  function editorActivity() {
    status = "Ready";
    isError = false;
  }

  function runProgram(newTab: boolean) {
    closeMenus();
    let rom: Uint8Array;
    try {
      rom = compileProgram(source);
    } catch (error) {
      console.error(error);
      compileError = error instanceof Error ? error.message : String(error);
      return;
    }

    compileError = "";
    if (newTab) {
      const url = new URL(import.meta.env.BASE_URL, window.location.origin);
      url.hash = romToHash(rom);
      const tab = window.open(url.href, "_blank");
      if (!tab) {
        compileError = "Could not open a new tab. Check your browser's pop-up settings.";
      } else {
        tab.opener = null;
      }
    } else {
      runningRom = rom;
    }
  }
</script>

<svelte:document onclick={handleDocumentClick} onkeydown={handleKeydown} />

<div class="page">
  <header class="menu-bar" aria-label="Main menu">
    <Menu label="File" id="file-menu" open={activeMenu === "file"} onToggle={() => toggleMenu("file")}>
      <Button type="button" role="menuitem" aria-keyshortcuts={shortcuts.open.aria} onclick={showOpenDialog}>
        <span>{shortcuts.open.label}</span><kbd>{shortcuts.open.keys}</kbd>
      </Button>
    </Menu>
    <Menu label="Edit" id="edit-menu" open={activeMenu === "edit"} onToggle={() => toggleMenu("edit")}>
      <Button type="button" role="menuitem" aria-keyshortcuts={shortcuts.comment.aria} onclick={() => void applyToggleComment()}>
        <span>{shortcuts.comment.label}</span><kbd>{shortcuts.comment.keys}</kbd>
      </Button>
    </Menu>
    <Menu label="Run" id="run-menu" open={activeMenu === "run"} onToggle={() => toggleMenu("run")}>
      <Button type="button" role="menuitem" aria-keyshortcuts={shortcuts.run.aria} onclick={() => runProgram(false)}>
        <span>{shortcuts.run.label}</span><kbd>{shortcuts.run.keys}</kbd>
      </Button>
      <Button type="button" role="menuitem" aria-keyshortcuts={shortcuts["run-tab"].aria} onclick={() => runProgram(true)}>
        <span>{shortcuts["run-tab"].label}</span><kbd>{shortcuts["run-tab"].keys}</kbd>
      </Button>
    </Menu>
    <Menu label="Help" id="help-menu" open={activeMenu === "help"} onToggle={() => toggleMenu("help")}>
      <Button type="button" role="menuitem" aria-keyshortcuts={shortcuts["keyboard-shortcuts"].aria} onclick={showShortcutsDialog}>
        <span>{shortcuts["keyboard-shortcuts"].label}</span><kbd>{shortcuts["keyboard-shortcuts"].keys}</kbd>
      </Button>
      <Button type="button" role="menuitem" aria-keyshortcuts={shortcuts.about.aria} onclick={showAboutDialog}>
        <span>{shortcuts.about.label}</span><kbd>{shortcuts.about.keys}</kbd>
      </Button>
    </Menu>
  </header>

  <main class="workspace">
    <div class="work-area">
    <section class="editor-panel" aria-label="TinyC8 editor">
      <div class="editor-container">
        <pre id="syntax-highlight" aria-hidden="true"><code
            id="highlighted-code"
            style={`transform: translate(${-scrollLeft}px, ${-scrollTop}px)`}
          >{@html highlighted}</code></pre>
        <textarea
          id="code-editor"
          bind:this={editor}
          bind:value={source}
          aria-label="TinyC8 source editor"
          autocomplete="off"
          autocapitalize="off"
          autocorrect="off"
          spellcheck="false"
          wrap="off"
          onscroll={(event) => {
            scrollTop = event.currentTarget.scrollTop;
            scrollLeft = event.currentTarget.scrollLeft;
          }}
          onclick={editorActivity}
          onkeyup={editorActivity}
        ></textarea>
      </div>
      <div class="status-bar" role="status" aria-live="polite" data-error={isError}>
        <span>{status}</span>
        <span id="current-file">{currentFile || "No file open"}</span>
      </div>
    </section>
    {#if runningRom}
      <section class="emulator-panel" aria-label="Emulator">
        <div class="panel-heading">
          <span>Emulator</span>
          <Button class="panel-close" type="button" aria-label="Close emulator" onclick={() => runningRom = null}>×</Button>
        </div>
        {#key runningRom}
          <Standalone rom={runningRom} />
        {/key}
      </section>
    {/if}
    </div>
    {#if compileError}
      <section class="error-panel" aria-label="Run errors" role="alert">
        <div class="panel-heading">
          <span>Run errors</span>
          <Button class="panel-close" type="button" aria-label="Close errors" onclick={() => compileError = ""}>×</Button>
        </div>
        <pre>{compileError}</pre>
      </section>
    {/if}
  </main>
</div>

<Dialog className="open-dialog" labelledBy="open-dialog-title" bind:element={openDialog}>
  <form bind:this={openForm} onsubmit={openProgram}>
    <h2 id="open-dialog-title">Open TinyC8 program</h2>
    <label for="program-picker">Program</label>
    <select bind:this={programPicker} bind:value={selectedProgram} id="program-picker" name="program" onkeydown={(event) => {
      if (event.key === "Enter" && !event.ctrlKey && !event.metaKey && !event.altKey &&
          !event.shiftKey && !event.repeat && !event.isComposing) {
        event.preventDefault();
        openForm.requestSubmit();
      }
    }}>
      {#each programs as program}
        <option value={program}>{program}</option>
      {/each}
    </select>
    <div class="dialog-actions">
      <Button type="button" onclick={() => openDialog.close()}>Cancel</Button>
      <Button type="submit">Open</Button>
    </div>
  </form>
</Dialog>

<Dialog className="about-dialog" labelledBy="about-dialog-title" bind:element={aboutDialog}>
  <div>
    <h2 id="about-dialog-title">TinyC8 IDE</h2>
    <div class="dialog-actions">
      <Button type="button" onclick={() => aboutDialog.close()}>Close</Button>
    </div>
  </div>
</Dialog>

<Dialog className="shortcuts-dialog" labelledBy="shortcuts-dialog-title" bind:element={shortcutsDialog}>
  <h2 id="shortcuts-dialog-title">Keyboard Shortcuts</h2>
  <dl>
    {#each Object.values(shortcuts) as shortcut}
      <div><dt>{shortcut.label}</dt><dd><kbd>{shortcut.keys}</kbd></dd></div>
    {/each}
    <div><dt>Close menus or this dialog</dt><dd><kbd>Esc</kbd></dd></div>
  </dl>
  <div class="dialog-actions">
    <Button type="button" onclick={() => shortcutsDialog.close()}>Close</Button>
  </div>
</Dialog>
