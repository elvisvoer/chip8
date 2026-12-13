<script lang="ts">
  import { shortcuts, type ShortcutName } from "./utils/shortcuts.ts";
  import { language, translate, type Language } from "./utils/language.ts";
  import type { Theme } from "./utils/theme.ts";
  import MenuItem from "./ui/MenuItem.svelte";
  import Menu from "./ui/Menu.svelte";

  let {
    open,
    onToggle,
    onHover,
    onNewFile,
    onOpenFile,
    onSaveFile,
    onSaveAs,
    fileBusy,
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
    onNewFile: () => void;
    onOpenFile: () => void;
    onSaveFile: () => void;
    onSaveAs: () => void;
    fileBusy: boolean;
    currentTheme: Theme;
    currentLanguage: Language;
    onSelectTheme: (theme: Theme) => void;
    onSelectLanguage: (language: Language) => void;
    desktopPointer: () => boolean;
    shortcutLabel: (key: ShortcutName) => string;
  } = $props();

  let preferencesOpen = $state(false);
  let themeOpen = $state(false);
  let languageOpen = $state(false);
  const themes: Theme[] = ["system", "dark", "light"];
  const languages: Language[] = ["en", "ro"];

  export function reset() {
    preferencesOpen = false;
    themeOpen = false;
    languageOpen = false;
  }

  export function showPreferences() {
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

<Menu
  label={translate($language, "file")}
  id="file-menu"
  {open}
  {onToggle}
  {onHover}
>
  <MenuItem
    disabled={fileBusy}
    aria-keyshortcuts={shortcuts["new-file"].aria}
    onclick={onNewFile}
  >
    <span>{shortcutLabel("new-file")}</span><kbd>
      {shortcuts["new-file"].keys}
    </kbd>
  </MenuItem>
  <MenuItem
    disabled={fileBusy}
    aria-keyshortcuts={shortcuts["open-file"].aria}
    onclick={onOpenFile}
  >
    <span>{shortcutLabel("open-file")}</span><kbd>
      {shortcuts["open-file"].keys}
    </kbd>
  </MenuItem>
  <MenuItem
    disabled={fileBusy}
    aria-keyshortcuts={shortcuts["save-file"].aria}
    onclick={onSaveFile}
  >
    <span>{shortcutLabel("save-file")}</span><kbd>
      {shortcuts["save-file"].keys}
    </kbd>
  </MenuItem>
  <MenuItem
    disabled={fileBusy}
    aria-keyshortcuts={shortcuts["save-as"].aria}
    onclick={onSaveAs}
  >
    <span>{shortcutLabel("save-as")}</span><kbd>
      {shortcuts["save-as"].keys}
    </kbd>
  </MenuItem>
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
</Menu>
