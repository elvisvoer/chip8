<script lang="ts">
  import { tick } from "svelte";
  import { highlightTinyC8, programs, toggleComment } from "./tinyc8.ts";

  type MenuName = "file" | "edit" | "help";

  let source = $state("");
  let currentFile = $state("");
  let status = $state("Ready");
  let isError = $state(false);
  let activeMenu = $state<MenuName | null>(null);
  let selectedProgram = $state(programs[0]);
  let scrollTop = $state(0);
  let scrollLeft = $state(0);
  let highlighted = $derived(highlightTinyC8(source));

  let editor: HTMLTextAreaElement;
  let programPicker: HTMLSelectElement;
  let openDialog: HTMLDialogElement;
  let aboutDialog: HTMLDialogElement;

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
    if (event.key === "Escape") {
      closeMenus();
      return;
    }

    if (!(event.ctrlKey || event.metaKey) || event.altKey) return;

    if (event.key.toLowerCase() === "o") {
      event.preventDefault();
      closeMenus();
      if (!openDialog.open) openDialog.showModal();
      programPicker.focus();
    } else if (event.key === "/" || event.code === "Slash") {
      event.preventDefault();
      void applyToggleComment();
    }
  }

  function showOpenDialog() {
    closeMenus();
    if (!openDialog.open) openDialog.showModal();
    programPicker.focus();
  }

  async function applyToggleComment() {
    const result = toggleComment(source, editor.selectionStart, editor.selectionEnd);
    source = result.text;
    isError = false;
    status = currentFile || "Ready";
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
      status = `Opened ${filename}`;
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
    status = currentFile || "Ready";
    isError = false;
  }
</script>

<svelte:document onclick={handleDocumentClick} onkeydown={handleKeydown} />

<div class="page">
  <header class="menu-bar" aria-label="Main menu">
    <div class="menu-group">
      <button
        class="menu-trigger"
        type="button"
        aria-haspopup="menu"
        aria-expanded={activeMenu === "file"}
        aria-controls="file-menu"
        onclick={() => toggleMenu("file")}
      >
        File
      </button>
      {#if activeMenu === "file"}
        <div class="menu-dropdown" id="file-menu" role="menu">
          <button type="button" role="menuitem" onclick={showOpenDialog}>Open...</button>
        </div>
      {/if}
    </div>
    <div class="menu-group">
      <button
        class="menu-trigger"
        type="button"
        aria-haspopup="menu"
        aria-expanded={activeMenu === "edit"}
        aria-controls="edit-menu"
        onclick={() => toggleMenu("edit")}
      >
        Edit
      </button>
      {#if activeMenu === "edit"}
        <div class="menu-dropdown" id="edit-menu" role="menu">
          <button type="button" role="menuitem" onclick={() => void applyToggleComment()}>
            Toggle Comment
          </button>
        </div>
      {/if}
    </div>
    <button class="menu-trigger" type="button" disabled>Run</button>
    <div class="menu-group">
      <button
        class="menu-trigger"
        type="button"
        aria-haspopup="menu"
        aria-expanded={activeMenu === "help"}
        aria-controls="help-menu"
        onclick={() => toggleMenu("help")}
      >
        Help
      </button>
      {#if activeMenu === "help"}
        <div class="menu-dropdown" id="help-menu" role="menu">
          <div class="menu-section" role="group" aria-label="About">
            <button type="button" role="menuitem" onclick={() => {
              closeMenus();
              aboutDialog.showModal();
            }}>
              About
            </button>
          </div>
        </div>
      {/if}
    </div>
  </header>

  <main class="workspace">
    <section class="editor-panel" aria-label="TinyC8 editor">
      <div class="panel-heading">
        <span>Editor</span>
        <span id="current-file">{currentFile || "No file open"}</span>
      </div>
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
        {status}
      </div>
    </section>
  </main>
</div>

<dialog class="open-dialog" aria-labelledby="open-dialog-title" bind:this={openDialog}>
  <form onsubmit={openProgram}>
    <h2 id="open-dialog-title">Open TinyC8 program</h2>
    <label for="program-picker">Program</label>
    <select bind:this={programPicker} bind:value={selectedProgram} id="program-picker" name="program">
      {#each programs as program}
        <option value={program}>{program}</option>
      {/each}
    </select>
    <div class="dialog-actions">
      <button type="button" onclick={() => openDialog.close()}>Cancel</button>
      <button type="submit">Open</button>
    </div>
  </form>
</dialog>

<dialog class="about-dialog" aria-labelledby="about-dialog-title" bind:this={aboutDialog}>
  <div>
    <h2 id="about-dialog-title">TinyC8 IDE</h2>
    <div class="dialog-actions">
      <button type="button" onclick={() => aboutDialog.close()}>Close</button>
    </div>
  </div>
</dialog>
