<script lang="ts">
  import { tick } from "svelte";
  import { highlightTinyC8, programs, toggleComment } from "./tinyc8.ts";
  import { compileProgram, romToHash } from "./run.ts";
  import {
    exampleProgramAction,
    exampleProgramShortcut,
    shortcutAction,
    shortcuts,
  } from "./shortcuts.ts";
  import Standalone from "./Standalone.svelte";
  import Button from "./ui/Button.svelte";
  import Dialog from "./ui/Dialog.svelte";
  import ListBox from "./ui/ListBox.svelte";
  import Menu from "./ui/Menu.svelte";
  import Panel from "./ui/Panel.svelte";
  import ResizeHandle from "./ui/ResizeHandle.svelte";

  type MenuName = "file" | "edit" | "run" | "view" | "help";

  let source = $state("");
  let currentFile = $state("");
  let status = $state("Ready");
  let isError = $state(false);
  let activeMenu = $state<MenuName | null>(null);
  let scrollTop = $state(0);
  let scrollLeft = $state(0);
  let highlighted = $derived(highlightTinyC8(source));
  let runningRom = $state<Uint8Array | null>(null);
  let compileError = $state("");
  let emulatorVisible = $state(false);
  let errorsVisible = $state(false);
  let examplesOpen = $state(false);
  let emulatorWidth = $state(50);
  let errorHeight = $state(25);
  let workspace = $state<HTMLElement>();
  let workArea = $state<HTMLElement>();

  let editor: HTMLTextAreaElement;
  let aboutDialog = $state<HTMLDialogElement>(undefined!);
  let shortcutsDialog = $state<HTMLDialogElement>(undefined!);

  function toggleMenu(menu: MenuName) {
    if (activeMenu === menu) {
      activeMenu = null;
      examplesOpen = false;
    } else {
      activeMenu = menu;
      examplesOpen = false;
    }
  }

  function closeMenus() {
    activeMenu = null;
    examplesOpen = false;
  }

  function handleDocumentClick(event: MouseEvent) {
    if (
      !(event.target instanceof Element) ||
      !event.target.closest(".menu-group")
    ) {
      closeMenus();
    }
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      closeMenus();
      const target = event.target;
      if (target instanceof Node) {
        const dialog = [shortcutsDialog, aboutDialog].find(
          (element) => element.open && element.contains(target),
        );
        if (dialog) {
          event.preventDefault();
          dialog.close();
        }
      }
      return;
    }

    const exampleIndex = exampleProgramAction(event, programs.length);
    if (exampleIndex !== undefined) {
      event.preventDefault();
      void openProgram(programs[exampleIndex]);
      return;
    }

    const action = shortcutAction(event);
    if (!action) {
      return;
    }
    event.preventDefault();

    switch (action) {
      case "examples":
        showExamplesMenu();
        break;
      case "comment":
        closeMenus();
        void applyToggleComment();
        break;
      case "run":
        runProgram(false);
        break;
      case "run-tab":
        runProgram(true);
        break;
      case "view-emulator":
        toggleEmulator();
        break;
      case "view-errors":
        toggleErrors();
        break;
      case "keyboard-shortcuts":
        showShortcutsDialog();
        break;
      case "about":
        showAboutDialog();
        break;
    }
  }

  function showExamplesMenu() {
    activeMenu = "file";
    examplesOpen = true;
  }

  function toggleEmulator() {
    closeMenus();
    emulatorVisible = !emulatorVisible;
  }

  function toggleErrors() {
    closeMenus();
    errorsVisible = !errorsVisible;
  }

  function toggleSubmenuForTouch() {
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      examplesOpen = true;
    } else {
      examplesOpen = !examplesOpen;
    }
  }

  function openSubmenuOnDesktop() {
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      examplesOpen = true;
    }
  }

  function closeSubmenuOnDesktop() {
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      examplesOpen = false;
    }
  }

  function showAboutDialog() {
    closeMenus();
    if (!aboutDialog.open) {
      aboutDialog.showModal();
    }
  }

  function showShortcutsDialog() {
    closeMenus();
    if (!shortcutsDialog.open) {
      shortcutsDialog.showModal();
    }
  }

  async function applyToggleComment() {
    const result = toggleComment(
      source,
      editor.selectionStart,
      editor.selectionEnd,
    );
    source = result.text;
    isError = false;
    status = "Ready";
    await tick();
    editor.setSelectionRange(result.selectionStart, result.selectionEnd);
    editor.focus();
  }

  async function openProgram(filename: string) {
    closeMenus();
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
      errorsVisible = true;
      return;
    }

    if (compileError) {
      compileError = "";
      errorsVisible = false;
    }
    if (newTab) {
      const url = new URL(import.meta.env.BASE_URL, window.location.origin);
      url.hash = romToHash(rom);
      const tab = window.open(url.href, "_blank");
      if (!tab) {
        compileError =
          "Could not open a new tab. Check your browser's pop-up settings.";
        errorsVisible = true;
      } else {
        tab.opener = null;
      }
    } else {
      runningRom = rom;
      emulatorVisible = true;
    }
  }
</script>

<svelte:document onclick={handleDocumentClick} onkeydown={handleKeydown} />

<div class="page">
  <header class="menu-bar" aria-label="Main menu">
    <Menu
      label="File"
      id="file-menu"
      open={activeMenu === "file"}
      onToggle={() => toggleMenu("file")}
    >
      <div
        class="submenu-menu-group"
        role="presentation"
        onpointerenter={openSubmenuOnDesktop}
        onpointerleave={closeSubmenuOnDesktop}
      >
        <Button
          variant="menu-item"
          type="button"
          role="menuitem"
          aria-haspopup="menu"
          aria-expanded={examplesOpen}
          aria-controls="examples-menu"
          aria-keyshortcuts={shortcuts.examples.aria}
          onclick={toggleSubmenuForTouch}
        >
          <span>{shortcuts.examples.label}</span><kbd>
            {shortcuts.examples.keys}
          </kbd>
        </Button>
        {#if examplesOpen}
          <div class="submenu-dropdown" id="examples-menu" role="menu">
            {#each programs as program, index}
              {@const shortcut = exampleProgramShortcut(index)}
              <Button
                variant="menu-item"
                type="button"
                role="menuitem"
                aria-keyshortcuts={shortcut.aria}
                onclick={() => void openProgram(program)}
              >
                <span>{program}</span><kbd>{shortcut.keys}</kbd>
              </Button>
            {/each}
          </div>
        {/if}
      </div>
    </Menu>
    <Menu
      label="Edit"
      id="edit-menu"
      open={activeMenu === "edit"}
      onToggle={() => toggleMenu("edit")}
    >
      <Button
        variant="menu-item"
        type="button"
        role="menuitem"
        aria-keyshortcuts={shortcuts.comment.aria}
        onclick={() => void applyToggleComment()}
      >
        <span>{shortcuts.comment.label}</span><kbd>
          {shortcuts.comment.keys}
        </kbd>
      </Button>
    </Menu>
    <Menu
      label="Run"
      id="run-menu"
      open={activeMenu === "run"}
      onToggle={() => toggleMenu("run")}
    >
      <Button
        variant="menu-item"
        type="button"
        role="menuitem"
        aria-keyshortcuts={shortcuts.run.aria}
        onclick={() => runProgram(false)}
      >
        <span>{shortcuts.run.label}</span><kbd>{shortcuts.run.keys}</kbd>
      </Button>
      <Button
        variant="menu-item"
        type="button"
        role="menuitem"
        aria-keyshortcuts={shortcuts["run-tab"].aria}
        onclick={() => runProgram(true)}
      >
        <span>{shortcuts["run-tab"].label}</span><kbd>
          {shortcuts["run-tab"].keys}
        </kbd>
      </Button>
    </Menu>
    <Menu
      label="View"
      id="view-menu"
      open={activeMenu === "view"}
      onToggle={() => toggleMenu("view")}
    >
      <Button
        variant="menu-item"
        type="button"
        role="menuitemcheckbox"
        aria-checked={emulatorVisible}
        aria-keyshortcuts={shortcuts["view-emulator"].aria}
        onclick={toggleEmulator}
      >
        <span>{shortcuts["view-emulator"].label}</span><kbd>
          {shortcuts["view-emulator"].keys}
        </kbd>
      </Button>
      <Button
        variant="menu-item"
        type="button"
        role="menuitemcheckbox"
        aria-checked={errorsVisible}
        aria-keyshortcuts={shortcuts["view-errors"].aria}
        onclick={toggleErrors}
      >
        <span>{shortcuts["view-errors"].label}</span><kbd>
          {shortcuts["view-errors"].keys}
        </kbd>
      </Button>
    </Menu>
    <Menu
      label="Help"
      id="help-menu"
      open={activeMenu === "help"}
      onToggle={() => toggleMenu("help")}
    >
      <Button
        variant="menu-item"
        type="button"
        role="menuitem"
        aria-keyshortcuts={shortcuts["keyboard-shortcuts"].aria}
        onclick={showShortcutsDialog}
      >
        <span>{shortcuts["keyboard-shortcuts"].label}</span><kbd>
          {shortcuts["keyboard-shortcuts"].keys}
        </kbd>
      </Button>
      <Button
        variant="menu-item"
        type="button"
        role="menuitem"
        aria-keyshortcuts={shortcuts.about.aria}
        onclick={showAboutDialog}
      >
        <span>{shortcuts.about.label}</span><kbd>{shortcuts.about.keys}</kbd>
      </Button>
    </Menu>
  </header>

  <main class="workspace" bind:this={workspace}>
    <div
      class="work-area"
      bind:this={workArea}
      style:flex={errorsVisible ? `${100 - errorHeight} 1 0%` : undefined}
      style:min-height={errorsVisible ? "min(100px, 50%)" : undefined}
    >
      <Panel
        variant="editor"
        label="TinyC8 editor"
        style={emulatorVisible
          ? `flex: ${100 - emulatorWidth} 1 0%; min-width: min(100px, 50%)`
          : undefined}
      >
        <div class="editor-container">
          <pre id="syntax-highlight" aria-hidden="true"><code
              id="highlighted-code"
              style={`transform: translate(${-scrollLeft}px, ${-scrollTop}px)`}
              >{@html highlighted}</code
            ></pre>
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
            onkeyup={editorActivity}></textarea>
        </div>
        <div
          class="status-bar"
          role="status"
          aria-live="polite"
          data-error={isError}
        >
          <span>{status}</span>
          <span id="current-file">{currentFile || "No file open"}</span>
        </div>
      </Panel>
      {#if emulatorVisible}
        <ResizeHandle
          orientation="vertical"
          label="Resize emulator"
          controls="emulator-panel"
          container={workArea}
          bind:value={emulatorWidth}
        />
      {/if}
      <Panel
        variant="standard"
        label="Emulator"
        id="emulator-panel"
        hidden={!emulatorVisible}
        style={`flex: ${emulatorWidth} 1 0%; min-width: min(100px, 50%)`}
        header={{
          title: "Emulator",
          closeLabel: "Close emulator",
          onClose: () => (emulatorVisible = false),
        }}
      >
        {#if runningRom}
          {#key runningRom}
            <Standalone rom={runningRom} />
          {/key}
        {:else}
          <p class="panel-empty">No program running.</p>
        {/if}
      </Panel>
    </div>
    {#if errorsVisible}
      <ResizeHandle
        orientation="horizontal"
        label="Resize errors"
        controls="errors-panel"
        container={workspace}
        bind:value={errorHeight}
      />
      <div class="bottom-panel" style:flex={`${errorHeight} 1 0%`}>
        <Panel
          variant="standard"
          label="Run errors"
          id="errors-panel"
          role={compileError ? "alert" : undefined}
          header={{
            title: "Run errors",
            closeLabel: "Close errors",
            onClose: () => (errorsVisible = false),
          }}
        >
          {#if compileError}
            <pre class="compile-error">{compileError}</pre>
          {:else}
            <p class="panel-empty">No run errors.</p>
          {/if}
        </Panel>
      </div>
    {/if}
  </main>
</div>

<Dialog
  className="about-dialog"
  labelledBy="about-dialog-title"
  bind:element={aboutDialog}
>
  <div>
    <h2 id="about-dialog-title">TinyC8 IDE</h2>
    <div class="dialog-actions">
      <Button
        variant="inverted"
        type="button"
        onclick={() => aboutDialog.close()}
      >
        Close
      </Button>
    </div>
  </div>
</Dialog>

<Dialog
  className="shortcuts-dialog"
  labelledBy="shortcuts-dialog-title"
  bind:element={shortcutsDialog}
>
  <h2 id="shortcuts-dialog-title">Keyboard Shortcuts</h2>
  <ListBox>
    {#each Object.values(shortcuts) as shortcut}
      <div>
        <dt>{shortcut.label}</dt>
        <dd><kbd>{shortcut.keys}</kbd></dd>
      </div>
    {/each}
    {#each programs as program, index}
      {@const shortcut = exampleProgramShortcut(index)}
      <div>
        <dt>{program}</dt>
        <dd><kbd>{shortcut.keys}</kbd></dd>
      </div>
    {/each}
    <div>
      <dt>Close menus or this dialog</dt>
      <dd><kbd>Esc</kbd></dd>
    </div>
  </ListBox>
  <div class="dialog-actions">
    <Button
      variant="inverted"
      type="button"
      onclick={() => shortcutsDialog.close()}
    >
      Close
    </Button>
  </div>
</Dialog>

<style>
  .menu-bar {
    z-index: 1;
    display: flex;
    align-items: stretch;
    gap: 2px;
    min-height: 42px;
    padding: 0 10px;
    background: var(--theme-background);
    border-bottom: 1px solid var(--theme-border);
  }

  .bottom-panel {
    display: flex;
    min-width: 0;
    min-height: min(100px, 50%);
  }

  .compile-error {
    margin: 0;
    padding: 12px;
    color: var(--theme-error);
    font-family: monospace;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .panel-empty {
    margin: 0;
    padding: 12px;
    color: var(--theme-text-muted);
  }
</style>
