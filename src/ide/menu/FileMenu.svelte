<script lang="ts">
  import { shortcuts, type ShortcutName } from "../shortcuts.ts";
  import {
    language,
    translate,
    type Language,
  } from "../preferences/language.ts";
  import type { Theme } from "../preferences/theme.ts";
  import MenuItem from "./MenuItem.svelte";
  import Menu from "./Menu.svelte";
  import PreferencesMenu from "./PreferencesMenu.svelte";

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
  <PreferencesMenu
    bind:preferencesOpen
    bind:themeOpen
    bind:languageOpen
    {currentTheme}
    {currentLanguage}
    {onSelectTheme}
    {onSelectLanguage}
    {desktopPointer}
    {shortcutLabel}
  />
</Menu>
