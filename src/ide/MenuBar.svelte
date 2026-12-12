<script lang="ts">
  import { programs } from "./tinyc8.ts";
  import { exampleProgramShortcut, shortcuts } from "./shortcuts.ts";
  import Button from "./ui/Button.svelte";
  import Menu from "./ui/Menu.svelte";

  type MenuName = "file" | "edit" | "run" | "view" | "help";

  let {
    emulatorVisible,
    errorsVisible,
    onOpenProgram,
    onComment,
    onRun,
    onToggleEmulator,
    onToggleErrors,
    onShowShortcuts,
    onShowAbout,
  }: {
    emulatorVisible: boolean;
    errorsVisible: boolean;
    onOpenProgram: (filename: string) => void;
    onComment: () => void;
    onRun: (newTab: boolean) => void;
    onToggleEmulator: () => void;
    onToggleErrors: () => void;
    onShowShortcuts: () => void;
    onShowAbout: () => void;
  } = $props();

  let activeMenu = $state<MenuName | null>(null);
  let examplesOpen = $state(false);

  function toggleMenu(menu: MenuName) {
    if (activeMenu === menu) {
      activeMenu = null;
      examplesOpen = false;
    } else {
      activeMenu = menu;
      examplesOpen = false;
    }
  }

  export function closeMenus() {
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

  export function showExamplesMenu() {
    activeMenu = "file";
    examplesOpen = true;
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
</script>

<svelte:document onclick={handleDocumentClick} />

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
              onclick={() => void onOpenProgram(program)}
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
      onclick={() => void onComment()}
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
      onclick={() => onRun(false)}
    >
      <span>{shortcuts.run.label}</span><kbd>{shortcuts.run.keys}</kbd>
    </Button>
    <Button
      variant="menu-item"
      type="button"
      role="menuitem"
      aria-keyshortcuts={shortcuts["run-tab"].aria}
      onclick={() => onRun(true)}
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
      onclick={onToggleEmulator}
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
      onclick={onToggleErrors}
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
      onclick={onShowShortcuts}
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
      onclick={onShowAbout}
    >
      <span>{shortcuts.about.label}</span><kbd>{shortcuts.about.keys}</kbd>
    </Button>
  </Menu>
</header>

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
</style>
