<script lang="ts">
  import { programs } from "./utils/programs.ts";
  import { exampleProgramShortcut, shortcuts } from "./utils/shortcuts.ts";
  import { language, translate, type Language } from "./utils/language.ts";
  import type { Theme } from "./utils/theme.ts";
  import Button from "./ui/Button.svelte";
  import Menu from "./ui/Menu.svelte";

  let {
    open,
    onToggle,
    onHover,
    onOpenProgram,
    currentTheme,
    currentLanguage,
    onSelectTheme,
    onSelectLanguage,
    desktopPointer,
    shortcutLabel,
  }: {
    open: boolean;
    onToggle: () => void;
    onHover: (event: PointerEvent) => void;
    onOpenProgram: (filename: string) => void;
    currentTheme: Theme;
    currentLanguage: Language;
    onSelectTheme: (theme: Theme) => void;
    onSelectLanguage: (language: Language) => void;
    desktopPointer: () => boolean;
    shortcutLabel: (key: string) => string;
  } = $props();

  let examplesOpen = $state(false);
  let preferencesOpen = $state(false);
  let themeOpen = $state(false);
  let languageOpen = $state(false);
  const themes: Theme[] = ["system", "dark", "light"];
  const languages: Language[] = ["en", "ro"];

  export function reset() {
    examplesOpen = false;
    preferencesOpen = false;
    themeOpen = false;
    languageOpen = false;
  }

  export function showExamples() {
    examplesOpen = true;
    preferencesOpen = false;
    themeOpen = false;
    languageOpen = false;
  }

  export function showPreferences() {
    examplesOpen = false;
    preferencesOpen = true;
    themeOpen = false;
  }

  export function showTheme() {
    showPreferences();
    themeOpen = true;
    languageOpen = false;
  }

  export function showLanguage() {
    showPreferences();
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
</script>

<Menu
  label={translate($language, "file")}
  id="file-menu"
  {open}
  {onToggle}
  {onHover}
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
                  option === "system"
                    ? shortcuts["theme-system"]
                    : option === "dark"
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
                    {shortcutLabel(`theme-${option}`)}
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
