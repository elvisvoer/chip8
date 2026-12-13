<script lang="ts">
  import {
    shortcutAction,
    shortcutAvailable,
    shortcuts,
    type ShortcutName,
  } from "../shortcuts.ts";
  import { theme, type Theme } from "../preferences/theme.ts";
  import type { Language } from "../preferences/language.ts";
  import { language, translate } from "../preferences/language.ts";
  import MenuItem from "./MenuItem.svelte";
  import Menu from "./Menu.svelte";
  import FileMenu from "./FileMenu.svelte";
  import type { PluginCommand } from "../plugins/types.ts";

  type MenuName = "file" | "edit" | "run" | "view" | "help";

  let {
    errorsVisible,
    pluginCommands,
    showRun,
    canRun,
    onRun,
    shortcutsBlocked,
    onEscape,
    onNewFile,
    onOpenFile,
    onSaveFile,
    onSaveAs,
    fileBusy,
    onComment,
    onToggleErrors,
    onShowShortcuts,
    onShowAbout,
    onLanguageChange,
  }: {
    errorsVisible: boolean;
    pluginCommands: PluginCommand[];
    showRun: boolean;
    canRun: boolean;
    onRun: () => void;
    shortcutsBlocked: () => boolean;
    onEscape: () => boolean;
    onNewFile: () => void;
    onOpenFile: () => void;
    onSaveFile: () => void;
    onSaveAs: () => void;
    fileBusy: boolean;
    onComment: () => void;
    onToggleErrors: () => void;
    onShowShortcuts: () => void;
    onShowAbout: () => void;
    onLanguageChange: (language: Language) => void;
  } = $props();

  let activeMenu = $state<MenuName | null>(null);
  let activePluginCommands = $derived(
    new Set(pluginCommands.map((command) => command.id)),
  );
  let fileMenu: {
    reset: () => void;
    showPreferences: () => void;
    showTheme: () => void;
    showLanguage: () => void;
  };

  function openMenu(menu: MenuName) {
    activeMenu = menu;
    fileMenu.reset();
  }

  function toggleMenu(menu: MenuName) {
    if (activeMenu === menu) {
      closeMenus();
    } else {
      openMenu(menu);
    }
  }

  function hoverMenu(menu: MenuName, event: PointerEvent) {
    if (
      activeMenu !== null &&
      activeMenu !== menu &&
      event.pointerType !== "touch" &&
      desktopPointer()
    ) {
      openMenu(menu);
    }
  }

  export function closeMenus() {
    activeMenu = null;
    fileMenu.reset();
  }

  function handleDocumentClick(event: MouseEvent) {
    if (
      !(event.target instanceof Element) ||
      !event.target.closest(".menu-group")
    ) {
      closeMenus();
    }
  }

  function showPreferencesMenu() {
    activeMenu = "file";
    fileMenu.showPreferences();
  }

  function showThemeMenu() {
    activeMenu = "file";
    fileMenu.showTheme();
  }

  function showLanguageMenu() {
    activeMenu = "file";
    fileMenu.showLanguage();
  }

  function desktopPointer() {
    return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  }

  function shortcutLabel(key: ShortcutName): string {
    return translate($language, shortcuts[key].labelKey);
  }

  function runFileAction(action: () => void) {
    if (fileBusy) {
      return;
    }
    closeMenus();
    action();
  }

  function selectTheme(value: Theme) {
    closeMenus();
    theme.set(value);
  }

  function selectLanguage(value: Language) {
    closeMenus();
    language.set(value);
    onLanguageChange(value);
  }

  function toggleErrors() {
    closeMenus();
    onToggleErrors();
  }

  function showShortcuts() {
    closeMenus();
    onShowShortcuts();
  }

  function showAbout() {
    closeMenus();
    onShowAbout();
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      if (onEscape()) {
        event.preventDefault();
      } else {
        closeMenus();
      }
      return;
    }

    if (shortcutsBlocked()) {
      return;
    }

    const shortcutName = shortcutAction(event, (name) =>
      shortcutAvailable(name, activePluginCommands, showRun),
    );
    if (!shortcutName) {
      return;
    }
    event.preventDefault();

    const pluginCommand = pluginCommands.find(
      (command) => command.id === shortcutName,
    );
    if (pluginCommand) {
      pluginCommand.execute();
      return;
    }

    switch (shortcutName) {
      case "new-file":
        runFileAction(onNewFile);
        break;
      case "open-file":
        runFileAction(onOpenFile);
        break;
      case "save-file":
        runFileAction(onSaveFile);
        break;
      case "save-as":
        runFileAction(onSaveAs);
        break;
      case "preferences":
        showPreferencesMenu();
        break;
      case "theme":
        showThemeMenu();
        break;
      case "theme-dark":
        selectTheme("dark");
        break;
      case "theme-system":
        selectTheme("system");
        break;
      case "theme-light":
        selectTheme("light");
        break;
      case "language":
        showLanguageMenu();
        break;
      case "language-en":
        selectLanguage("en");
        break;
      case "language-ro":
        selectLanguage("ro");
        break;
      case "comment":
        closeMenus();
        void onComment();
        break;
      case "run":
        if (canRun) {
          onRun();
        }
        break;
      case "view-errors":
        toggleErrors();
        break;
      case "keyboard-shortcuts":
        showShortcuts();
        break;
      case "about":
        showAbout();
        break;
    }
  }
</script>

<svelte:document onclick={handleDocumentClick} onkeydown={handleKeydown} />

{#snippet pluginViewItems(commands: PluginCommand[])}
  {#each commands as command}
    <MenuItem
      role={command.checked ? "menuitemcheckbox" : "menuitem"}
      aria-checked={command.checked?.()}
      aria-keyshortcuts={command.shortcut.aria}
      onclick={command.execute}
    >
      <span>{translate($language, command.shortcut.labelKey)}</span><kbd>
        {command.shortcut.keys}
      </kbd>
    </MenuItem>
  {/each}
{/snippet}

<header class="menu-bar" aria-label={translate($language, "mainMenu")}>
  <FileMenu
    bind:this={fileMenu}
    open={activeMenu === "file"}
    onToggle={() => toggleMenu("file")}
    onHover={(event) => hoverMenu("file", event)}
    onNewFile={() => runFileAction(onNewFile)}
    onOpenFile={() => runFileAction(onOpenFile)}
    onSaveFile={() => runFileAction(onSaveFile)}
    onSaveAs={() => runFileAction(onSaveAs)}
    {fileBusy}
    currentTheme={$theme}
    currentLanguage={$language}
    onSelectTheme={selectTheme}
    onSelectLanguage={selectLanguage}
    {desktopPointer}
    {shortcutLabel}
  />
  <Menu
    label={translate($language, "edit")}
    id="edit-menu"
    open={activeMenu === "edit"}
    onToggle={() => toggleMenu("edit")}
    onHover={(event) => hoverMenu("edit", event)}
  >
    <MenuItem
      aria-keyshortcuts={shortcuts.comment.aria}
      onclick={() => void onComment()}
    >
      <span>{shortcutLabel("comment")}</span><kbd>
        {shortcuts.comment.keys}
      </kbd>
    </MenuItem>
  </Menu>
  <Menu
    label={translate($language, "run")}
    id="run-menu"
    open={activeMenu === "run"}
    onToggle={() => toggleMenu("run")}
    onHover={(event) => hoverMenu("run", event)}
  >
    {#if showRun}
      <MenuItem
        aria-keyshortcuts={shortcuts.run.aria}
        disabled={!canRun}
        onclick={onRun}
      >
        <span>{shortcutLabel("run")}</span><kbd>{shortcuts.run.keys}</kbd>
      </MenuItem>
    {/if}
    {#each pluginCommands.filter((command) => command.menu === "run") as command}
      <MenuItem
        aria-keyshortcuts={command.shortcut.aria}
        onclick={command.execute}
      >
        <span>{translate($language, command.shortcut.labelKey)}</span><kbd>
          {command.shortcut.keys}
        </kbd>
      </MenuItem>
    {/each}
  </Menu>
  <Menu
    label={translate($language, "view")}
    id="view-menu"
    open={activeMenu === "view"}
    onToggle={() => toggleMenu("view")}
    onHover={(event) => hoverMenu("view", event)}
  >
    {@render pluginViewItems(
      pluginCommands.filter(
        (command) => command.menu === "view" && command.beforeCore,
      ),
    )}
    <MenuItem
      role="menuitemcheckbox"
      aria-checked={errorsVisible}
      aria-keyshortcuts={shortcuts["view-errors"].aria}
      onclick={toggleErrors}
    >
      <span>{shortcutLabel("view-errors")}</span><kbd>
        {shortcuts["view-errors"].keys}
      </kbd>
    </MenuItem>
    {@render pluginViewItems(
      pluginCommands.filter(
        (command) => command.menu === "view" && !command.beforeCore,
      ),
    )}
  </Menu>
  <Menu
    label={translate($language, "help")}
    id="help-menu"
    open={activeMenu === "help"}
    onToggle={() => toggleMenu("help")}
    onHover={(event) => hoverMenu("help", event)}
  >
    <MenuItem
      aria-keyshortcuts={shortcuts["keyboard-shortcuts"].aria}
      onclick={showShortcuts}
    >
      <span>{shortcutLabel("keyboard-shortcuts")}</span><kbd>
        {shortcuts["keyboard-shortcuts"].keys}
      </kbd>
    </MenuItem>
    <MenuItem aria-keyshortcuts={shortcuts.about.aria} onclick={showAbout}>
      <span>{shortcutLabel("about")}</span><kbd>{shortcuts.about.keys}</kbd>
    </MenuItem>
  </Menu>
</header>

<style>
  .menu-bar {
    z-index: 5;
    display: flex;
    align-items: stretch;
    gap: 2px;
    min-height: var(--ide-bar-height);
    padding: 0 10px;
    background: var(--theme-background);
    border-bottom: 1px solid var(--theme-border);
  }
</style>
