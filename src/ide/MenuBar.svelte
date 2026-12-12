<script lang="ts">
  import { programs } from "./utils/tinyc8.ts";
  import { exampleProgramShortcut, shortcuts } from "./utils/shortcuts.ts";
  import type { Theme } from "./utils/theme.ts";
  import type { Language } from "./utils/language.ts";
  import { language, translate } from "./utils/language.ts";
  import Button from "./ui/Button.svelte";
  import Menu from "./ui/Menu.svelte";

  type MenuName = "file" | "edit" | "run" | "view" | "help";

  let {
    emulatorVisible,
    errorsVisible,
    currentTheme,
    currentLanguage,
    onOpenProgram,
    onComment,
    onRun,
    onToggleEmulator,
    onToggleErrors,
    onShowShortcuts,
    onShowAbout,
    onSelectTheme,
    onSelectLanguage,
  }: {
    emulatorVisible: boolean;
    errorsVisible: boolean;
    currentTheme: Theme;
    currentLanguage: Language;
    onOpenProgram: (filename: string) => void;
    onComment: () => void;
    onRun: (newTab: boolean) => void;
    onToggleEmulator: () => void;
    onToggleErrors: () => void;
    onShowShortcuts: () => void;
    onShowAbout: () => void;
    onSelectTheme: (theme: Theme) => void;
    onSelectLanguage: (language: Language) => void;
  } = $props();

  let activeMenu = $state<MenuName | null>(null);
  let examplesOpen = $state(false);
  let preferencesOpen = $state(false);
  let themeOpen = $state(false);
  let languageOpen = $state(false);
  const themes: Theme[] = ["dark", "light"];
  const languages: Language[] = ["en", "ro"];

  function openMenu(menu: MenuName) {
    activeMenu = menu;
    examplesOpen = false;
    preferencesOpen = false;
    themeOpen = false;
    languageOpen = false;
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
    examplesOpen = false;
    preferencesOpen = false;
    themeOpen = false;
    languageOpen = false;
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
    preferencesOpen = false;
    themeOpen = false;
    languageOpen = false;
  }

  export function showPreferencesMenu() {
    activeMenu = "file";
    examplesOpen = false;
    preferencesOpen = true;
    themeOpen = false;
  }

  export function showThemeMenu() {
    showPreferencesMenu();
    themeOpen = true;
    languageOpen = false;
  }

  export function showLanguageMenu() {
    showPreferencesMenu();
    languageOpen = true;
    themeOpen = false;
  }

  function setFileSubmenu(submenu: "examples" | "preferences", open: boolean) {
    if (submenu === "examples") {
      examplesOpen = open;
      if (open) {
        preferencesOpen = false;
        themeOpen = false;
      }
    } else {
      preferencesOpen = open;
      if (open) {
        examplesOpen = false;
      } else {
        themeOpen = false;
        languageOpen = false;
      }
    }
  }

  function desktopPointer() {
    return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  }

  function toggleFileSubmenu(submenu: "examples" | "preferences") {
    const open = submenu === "examples" ? examplesOpen : preferencesOpen;
    setFileSubmenu(submenu, desktopPointer() || !open);
  }

  function setFileSubmenuOnDesktop(
    submenu: "examples" | "preferences",
    open: boolean,
  ) {
    if (desktopPointer()) {
      setFileSubmenu(submenu, open);
    }
  }

  function toggleThemeSubmenu() {
    themeOpen = desktopPointer() || !themeOpen;
    if (themeOpen) {
      languageOpen = false;
    }
  }

  function setThemeSubmenuOnDesktop(open: boolean) {
    if (desktopPointer()) {
      themeOpen = open;
      if (open) {
        languageOpen = false;
      }
    }
  }

  function toggleLanguageSubmenu() {
    languageOpen = desktopPointer() || !languageOpen;
    if (languageOpen) {
      themeOpen = false;
    }
  }

  function setLanguageSubmenuOnDesktop(open: boolean) {
    if (desktopPointer()) {
      languageOpen = open;
      if (open) {
        themeOpen = false;
      }
    }
  }

  function shortcutLabel(key: string): string {
    const labels: Record<string, Parameters<typeof translate>[1]> = {
      examples: "examples",
      preferences: "preferences",
      theme: "theme",
      "theme-dark": "dark",
      "theme-light": "light",
      language: "language",
      "language-en": "english",
      "language-ro": "romanian",
      comment: "comment",
      run: "run",
      "run-tab": "runInNewTab",
      "view-emulator": "emulator",
      "view-errors": "errors",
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
  <Menu
    label={translate($language, "file")}
    id="file-menu"
    open={activeMenu === "file"}
    onToggle={() => toggleMenu("file")}
    onHover={(event) => hoverMenu("file", event)}
  >
    <div
      class="submenu-menu-group"
      role="presentation"
      onpointerenter={() => setFileSubmenuOnDesktop("examples", true)}
      onpointerleave={() => setFileSubmenuOnDesktop("examples", false)}
    >
      <Button
        variant="menu-item"
        type="button"
        role="menuitem"
        aria-haspopup="menu"
        aria-expanded={examplesOpen}
        aria-controls="examples-menu"
        aria-keyshortcuts={shortcuts.examples.aria}
        onclick={() => toggleFileSubmenu("examples")}
      >
        <span>{shortcutLabel("examples")}</span><kbd>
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
    <div
      class="submenu-menu-group"
      role="presentation"
      onpointerenter={() => setFileSubmenuOnDesktop("preferences", true)}
      onpointerleave={() => setFileSubmenuOnDesktop("preferences", false)}
    >
      <Button
        variant="menu-item"
        type="button"
        role="menuitem"
        aria-haspopup="menu"
        aria-expanded={preferencesOpen}
        aria-controls="preferences-menu"
        aria-keyshortcuts={shortcuts.preferences.aria}
        onclick={() => toggleFileSubmenu("preferences")}
      >
        <span>{shortcutLabel("preferences")}</span><kbd>
          {shortcuts.preferences.keys}
        </kbd>
      </Button>
      {#if preferencesOpen}
        <div class="submenu-dropdown" id="preferences-menu" role="menu">
          <div
            class="submenu-menu-group"
            role="presentation"
            onpointerenter={() => setThemeSubmenuOnDesktop(true)}
            onpointerleave={() => setThemeSubmenuOnDesktop(false)}
          >
            <Button
              variant="menu-item"
              type="button"
              role="menuitem"
              aria-haspopup="menu"
              aria-expanded={themeOpen}
              aria-controls="theme-menu"
              aria-keyshortcuts={shortcuts.theme.aria}
              onclick={toggleThemeSubmenu}
            >
              <span>{shortcutLabel("theme")}</span><kbd>
                {shortcuts.theme.keys}
              </kbd>
            </Button>
            {#if themeOpen}
              <div class="submenu-dropdown" id="theme-menu" role="menu">
                {#each themes as option}
                  {@const shortcut =
                    option === "dark"
                      ? shortcuts["theme-dark"]
                      : shortcuts["theme-light"]}
                  <Button
                    variant="menu-item"
                    type="button"
                    role="menuitemradio"
                    aria-label={shortcut.label}
                    aria-checked={currentTheme === option}
                    aria-keyshortcuts={shortcut.aria}
                    onclick={() => onSelectTheme(option)}
                  >
                    <span>
                      {shortcutLabel(
                        option === "dark" ? "theme-dark" : "theme-light",
                      )}
                    </span><kbd>{shortcut.keys}</kbd>
                  </Button>
                {/each}
              </div>
            {/if}
          </div>
          <div
            class="submenu-menu-group"
            role="presentation"
            onpointerenter={() => setLanguageSubmenuOnDesktop(true)}
            onpointerleave={() => setLanguageSubmenuOnDesktop(false)}
          >
            <Button
              variant="menu-item"
              type="button"
              role="menuitem"
              aria-haspopup="menu"
              aria-expanded={languageOpen}
              aria-controls="language-menu"
              aria-keyshortcuts={shortcuts.language.aria}
              onclick={toggleLanguageSubmenu}
            >
              <span>{shortcutLabel("language")}</span><kbd>
                {shortcuts.language.keys}
              </kbd>
            </Button>
            {#if languageOpen}
              <div class="submenu-dropdown" id="language-menu" role="menu">
                {#each languages as option}
                  {@const shortcut =
                    option === "en"
                      ? shortcuts["language-en"]
                      : shortcuts["language-ro"]}
                  <Button
                    variant="menu-item"
                    type="button"
                    role="menuitemradio"
                    aria-label={shortcut.label}
                    aria-checked={currentLanguage === option}
                    aria-keyshortcuts={shortcut.aria}
                    onclick={() => onSelectLanguage(option)}
                  >
                    <span>
                      {shortcutLabel(
                        option === "en" ? "language-en" : "language-ro",
                      )}
                    </span><kbd>{shortcut.keys}</kbd>
                  </Button>
                {/each}
              </div>
            {/if}
          </div>
        </div>
      {/if}
    </div>
  </Menu>
  <Menu
    label={translate($language, "edit")}
    id="edit-menu"
    open={activeMenu === "edit"}
    onToggle={() => toggleMenu("edit")}
    onHover={(event) => hoverMenu("edit", event)}
  >
    <Button
      variant="menu-item"
      type="button"
      role="menuitem"
      aria-keyshortcuts={shortcuts.comment.aria}
      onclick={() => void onComment()}
    >
      <span>{shortcutLabel("comment")}</span><kbd>
        {shortcuts.comment.keys}
      </kbd>
    </Button>
  </Menu>
  <Menu
    label={translate($language, "run")}
    id="run-menu"
    open={activeMenu === "run"}
    onToggle={() => toggleMenu("run")}
    onHover={(event) => hoverMenu("run", event)}
  >
    <Button
      variant="menu-item"
      type="button"
      role="menuitem"
      aria-keyshortcuts={shortcuts.run.aria}
      onclick={() => onRun(false)}
    >
      <span>{shortcutLabel("run")}</span><kbd>{shortcuts.run.keys}</kbd>
    </Button>
    <Button
      variant="menu-item"
      type="button"
      role="menuitem"
      aria-keyshortcuts={shortcuts["run-tab"].aria}
      onclick={() => onRun(true)}
    >
      <span>{shortcutLabel("run-tab")}</span><kbd>
        {shortcuts["run-tab"].keys}
      </kbd>
    </Button>
  </Menu>
  <Menu
    label={translate($language, "view")}
    id="view-menu"
    open={activeMenu === "view"}
    onToggle={() => toggleMenu("view")}
    onHover={(event) => hoverMenu("view", event)}
  >
    <Button
      variant="menu-item"
      type="button"
      role="menuitemcheckbox"
      aria-checked={emulatorVisible}
      aria-keyshortcuts={shortcuts["view-emulator"].aria}
      onclick={onToggleEmulator}
    >
      <span>{shortcutLabel("view-emulator")}</span><kbd>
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
      <span>{shortcutLabel("view-errors")}</span><kbd>
        {shortcuts["view-errors"].keys}
      </kbd>
    </Button>
  </Menu>
  <Menu
    label={translate($language, "help")}
    id="help-menu"
    open={activeMenu === "help"}
    onToggle={() => toggleMenu("help")}
    onHover={(event) => hoverMenu("help", event)}
  >
    <Button
      variant="menu-item"
      type="button"
      role="menuitem"
      aria-keyshortcuts={shortcuts["keyboard-shortcuts"].aria}
      onclick={onShowShortcuts}
    >
      <span>{shortcutLabel("keyboard-shortcuts")}</span><kbd>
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
      <span>{shortcutLabel("about")}</span><kbd>{shortcuts.about.keys}</kbd>
    </Button>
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
