<script lang="ts">
  import { shortcuts, type ShortcutName } from "../shortcuts.ts";
  import type { Language } from "../preferences/language.ts";
  import type { Theme } from "../preferences/theme.ts";
  import MenuItem from "./MenuItem.svelte";

  let {
    preferencesOpen = $bindable(),
    themeOpen = $bindable(),
    languageOpen = $bindable(),
    currentTheme,
    currentLanguage,
    onSelectTheme,
    onSelectLanguage,
    desktopPointer,
    shortcutLabel,
  }: {
    preferencesOpen: boolean;
    themeOpen: boolean;
    languageOpen: boolean;
    currentTheme: Theme;
    currentLanguage: Language;
    onSelectTheme: (theme: Theme) => void;
    onSelectLanguage: (language: Language) => void;
    desktopPointer: () => boolean;
    shortcutLabel: (key: ShortcutName) => string;
  } = $props();

  const themes: Theme[] = ["system", "dark", "light"];
  const languages: Language[] = ["en", "ro"];

  function setPreferencesSubmenu(open: boolean) {
    preferencesOpen = open;
    if (!open) {
      themeOpen = false;
      languageOpen = false;
    }
  }

  function togglePreferencesSubmenu() {
    setPreferencesSubmenu(desktopPointer() || !preferencesOpen);
  }

  function setPreferencesSubmenuOnDesktop(open: boolean) {
    if (desktopPointer()) {
      setPreferencesSubmenu(open);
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

<div
  class="submenu-menu-group"
  role="presentation"
  onpointerenter={() => setPreferencesSubmenuOnDesktop(true)}
  onpointerleave={() => setPreferencesSubmenuOnDesktop(false)}
>
  <MenuItem
    aria-haspopup="menu"
    aria-expanded={preferencesOpen}
    aria-controls="preferences-menu"
    aria-keyshortcuts={shortcuts.preferences.aria}
    onclick={togglePreferencesSubmenu}
  >
    <span>{shortcutLabel("preferences")}</span><kbd>
      {shortcuts.preferences.keys}
    </kbd>
  </MenuItem>
  {#if preferencesOpen}
    <div class="submenu-dropdown" id="preferences-menu" role="menu">
      <div
        class="submenu-menu-group"
        role="presentation"
        onpointerenter={() => setThemeSubmenuOnDesktop(true)}
        onpointerleave={() => setThemeSubmenuOnDesktop(false)}
      >
        <MenuItem
          aria-haspopup="menu"
          aria-expanded={themeOpen}
          aria-controls="theme-menu"
          aria-keyshortcuts={shortcuts.theme.aria}
          onclick={toggleThemeSubmenu}
        >
          <span>{shortcutLabel("theme")}</span><kbd>
            {shortcuts.theme.keys}
          </kbd>
        </MenuItem>
        {#if themeOpen}
          <div class="submenu-dropdown" id="theme-menu" role="menu">
            {#each themes as option}
              {@const shortcut = shortcuts[`theme-${option}`]}
              <MenuItem
                role="menuitemradio"
                aria-label={shortcut.label}
                aria-checked={currentTheme === option}
                aria-keyshortcuts={shortcut.aria}
                onclick={() => onSelectTheme(option)}
              >
                <span>
                  {shortcutLabel(`theme-${option}`)}
                </span><kbd>{shortcut.keys}</kbd>
              </MenuItem>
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
        <MenuItem
          aria-haspopup="menu"
          aria-expanded={languageOpen}
          aria-controls="language-menu"
          aria-keyshortcuts={shortcuts.language.aria}
          onclick={toggleLanguageSubmenu}
        >
          <span>{shortcutLabel("language")}</span><kbd>
            {shortcuts.language.keys}
          </kbd>
        </MenuItem>
        {#if languageOpen}
          <div class="submenu-dropdown" id="language-menu" role="menu">
            {#each languages as option}
              {@const shortcut = shortcuts[`language-${option}`]}
              <MenuItem
                role="menuitemradio"
                aria-label={shortcut.label}
                aria-checked={currentLanguage === option}
                aria-keyshortcuts={shortcut.aria}
                onclick={() => onSelectLanguage(option)}
              >
                <span>
                  {shortcutLabel(`language-${option}`)}
                </span><kbd>{shortcut.keys}</kbd>
              </MenuItem>
            {/each}
          </div>
        {/if}
      </div>
    </div>
  {/if}
</div>
