<script lang="ts">
  import { shortcuts } from "./utils/shortcuts.ts";
  import type { Theme } from "./utils/theme.ts";
  import type { Language } from "./utils/language.ts";
  import { language, translate } from "./utils/language.ts";
  import MenuItem from "./ui/MenuItem.svelte";
  import Menu from "./ui/Menu.svelte";
  import FileMenu from "./FileMenu.svelte";

  type MenuName = "file" | "edit" | "run" | "view" | "help";

  let {
    emulatorVisible,
    errorsVisible,
    asmVisible,
    currentTheme,
    currentLanguage,
    onOpenProgram,
    onComment,
    onRun,
    onCompileAsm,
    onToggleEmulator,
    onToggleErrors,
    onToggleAsm,
    onShowShortcuts,
    onShowAbout,
    onSelectTheme,
    onSelectLanguage,
  }: {
    emulatorVisible: boolean;
    errorsVisible: boolean;
    asmVisible: boolean;
    currentTheme: Theme;
    currentLanguage: Language;
    onOpenProgram: (filename: string) => void;
    onComment: () => void;
    onRun: (newTab: boolean) => void;
    onCompileAsm: () => void;
    onToggleEmulator: () => void;
    onToggleErrors: () => void;
    onToggleAsm: () => void;
    onShowShortcuts: () => void;
    onShowAbout: () => void;
    onSelectTheme: (theme: Theme) => void;
    onSelectLanguage: (language: Language) => void;
  } = $props();

  let activeMenu = $state<MenuName | null>(null);
  let fileMenu: {
    reset: () => void;
    showExamples: () => void;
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

  export function showExamplesMenu() {
    activeMenu = "file";
    fileMenu.showExamples();
  }

  export function showPreferencesMenu() {
    activeMenu = "file";
    fileMenu.showPreferences();
  }

  export function showThemeMenu() {
    activeMenu = "file";
    fileMenu.showTheme();
  }

  export function showLanguageMenu() {
    activeMenu = "file";
    fileMenu.showLanguage();
  }

  function desktopPointer() {
    return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  }

  function shortcutLabel(key: string): string {
    const labels: Record<string, Parameters<typeof translate>[1]> = {
      examples: "examples",
      preferences: "preferences",
      theme: "theme",
      "theme-system": "system",
      "theme-dark": "dark",
      "theme-light": "light",
      language: "language",
      "language-en": "english",
      "language-ro": "romanian",
      comment: "comment",
      run: "run",
      "run-tab": "runInNewTab",
      "compile-asm": "compileAsm",
      "view-emulator": "emulator",
      "view-errors": "errors",
      "view-asm": "assembly",
      "keyboard-shortcuts": "keyboardShortcuts",
      about: "about",
    };
    return labels[key]
      ? translate($language, labels[key])
      : shortcuts[key as keyof typeof shortcuts].label;
  }
</script>

<svelte:document onclick={handleDocumentClick} />

<header class="menu-bar" aria-label={translate($language, "mainMenu")}>
  <FileMenu
    bind:this={fileMenu}
    open={activeMenu === "file"}
    onToggle={() => toggleMenu("file")}
    onHover={(event) => hoverMenu("file", event)}
    {onOpenProgram}
    {currentTheme}
    {currentLanguage}
    {onSelectTheme}
    {onSelectLanguage}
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
    <MenuItem
      aria-keyshortcuts={shortcuts.run.aria}
      onclick={() => onRun(false)}
    >
      <span>{shortcutLabel("run")}</span><kbd>{shortcuts.run.keys}</kbd>
    </MenuItem>
    <MenuItem
      aria-keyshortcuts={shortcuts["run-tab"].aria}
      onclick={() => onRun(true)}
    >
      <span>{shortcutLabel("run-tab")}</span><kbd>
        {shortcuts["run-tab"].keys}
      </kbd>
    </MenuItem>
    <MenuItem
      aria-keyshortcuts={shortcuts["compile-asm"].aria}
      onclick={onCompileAsm}
    >
      <span>{shortcutLabel("compile-asm")}</span><kbd>
        {shortcuts["compile-asm"].keys}
      </kbd>
    </MenuItem>
  </Menu>
  <Menu
    label={translate($language, "view")}
    id="view-menu"
    open={activeMenu === "view"}
    onToggle={() => toggleMenu("view")}
    onHover={(event) => hoverMenu("view", event)}
  >
    <MenuItem
      role="menuitemcheckbox"
      aria-checked={emulatorVisible}
      aria-keyshortcuts={shortcuts["view-emulator"].aria}
      onclick={onToggleEmulator}
    >
      <span>{shortcutLabel("view-emulator")}</span><kbd>
        {shortcuts["view-emulator"].keys}
      </kbd>
    </MenuItem>
    <MenuItem
      role="menuitemcheckbox"
      aria-checked={errorsVisible}
      aria-keyshortcuts={shortcuts["view-errors"].aria}
      onclick={onToggleErrors}
    >
      <span>{shortcutLabel("view-errors")}</span><kbd>
        {shortcuts["view-errors"].keys}
      </kbd>
    </MenuItem>
    <MenuItem
      role="menuitemcheckbox"
      aria-checked={asmVisible}
      aria-keyshortcuts={shortcuts["view-asm"].aria}
      onclick={onToggleAsm}
    >
      <span>{shortcutLabel("view-asm")}</span><kbd>
        {shortcuts["view-asm"].keys}
      </kbd>
    </MenuItem>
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
      onclick={onShowShortcuts}
    >
      <span>{shortcutLabel("keyboard-shortcuts")}</span><kbd>
        {shortcuts["keyboard-shortcuts"].keys}
      </kbd>
    </MenuItem>
    <MenuItem aria-keyshortcuts={shortcuts.about.aria} onclick={onShowAbout}>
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
    min-height: 42px;
    padding: 0 10px;
    background: var(--theme-background);
    border-bottom: 1px solid var(--theme-border);
  }
</style>
