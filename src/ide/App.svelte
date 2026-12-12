<script lang="ts">
  import { tick } from "svelte";
  import { programs } from "./utils/programs.ts";
  import { toggleComment } from "./utils/comments.ts";
  import { compileProgram } from "./utils/run.ts";
  import { createPlugins, hasPluginPanel } from "./plugins/index.ts";
  import { exampleProgramAction, shortcutAction } from "./utils/shortcuts.ts";
  import { theme, type Theme } from "./utils/theme.ts";
  import {
    language,
    translate,
    type Language,
    type TranslationKey,
  } from "./utils/language.ts";
  import {
    isPanelName,
    loadWorkspaceState,
    type PanelName,
  } from "./utils/workspace-state.ts";
  import MenuBar from "./MenuBar.svelte";
  import IdeDialogs from "./IdeDialogs.svelte";
  import Workspace from "./Workspace.svelte";

  let source = $state("");
  let currentFile = $state("");
  let status = $state(translate($language, "ready"));
  let isError = $state(false);
  let runningRom = $state<Uint8Array | null>(null);
  let compileError = $state("");
  const workspaceState = loadWorkspaceState();
  let emulatorVisible = $state(workspaceState.visible.emulator);
  let errorsVisible = $state(workspaceState.visible.errors);
  let editor = $state<HTMLTextAreaElement>(undefined!);
  let aboutDialog = $state<HTMLDialogElement>(undefined!);
  let shortcutsDialog = $state<HTMLDialogElement>(undefined!);
  let menuBar: {
    closeMenus: () => void;
    showExamplesMenu: () => void;
    showPreferencesMenu: () => void;
    showThemeMenu: () => void;
    showLanguageMenu: () => void;
  };
  let workspaceView: {
    cancelDrag: () => boolean;
    showPanel: (panel: PanelName) => void;
  };
  function registeredPanel(panel: string): PanelName {
    if (!isPanelName(panel)) {
      throw new Error(`Unknown plugin panel: ${panel}`);
    }
    return panel;
  }
  const plugins = createPlugins({
    source: () => source,
    closeMenus: () => closeMenus(),
    showPanel: (panel) => workspaceView.showPanel(registeredPanel(panel)),
    clearCompileError: () => clearCompileError(),
    showCompileError: (error) => showCompileError(error),
    showErrorMessage: (key) => showErrorMessage(key),
    initialVisibility: (panel) =>
      workspaceState.visible[registeredPanel(panel)],
  });
  const pluginCommands = plugins.flatMap((plugin) => plugin.commands);
  const panelPlugins = plugins.filter(hasPluginPanel);

  function closeMenus() {
    menuBar.closeMenus();
  }

  function showExamplesMenu() {
    menuBar.showExamplesMenu();
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      const dialog = [shortcutsDialog, aboutDialog].find(
        (element) => element.open,
      );
      if (dialog) {
        event.preventDefault();
        dialog.close();
        return;
      }
      if (workspaceView.cancelDrag()) {
        event.preventDefault();
        return;
      }
      closeMenus();
      return;
    }

    const exampleIndex = exampleProgramAction(event, programs.length);
    if (exampleIndex !== undefined) {
      event.preventDefault();
      void openProgram(programs[exampleIndex]);
      return;
    }

    const shortcutName = shortcutAction(event);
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
      case "examples":
        showExamplesMenu();
        break;
      case "preferences":
        menuBar.showPreferencesMenu();
        break;
      case "theme":
        menuBar.showThemeMenu();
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
        menuBar.showLanguageMenu();
        break;
      case "language-en":
        selectLanguage("en");
        break;
      case "language-ro":
        selectLanguage("ro");
        break;
      case "comment":
        closeMenus();
        void applyToggleComment();
        break;
      case "run":
        runProgram();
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

  function selectTheme(value: Theme) {
    closeMenus();
    theme.set(value);
  }

  function selectLanguage(value: Language) {
    closeMenus();
    language.set(value);
    status = translate(value, "ready");
  }

  function toggleEmulator() {
    closeMenus();
    emulatorVisible = !emulatorVisible;
  }

  function toggleErrors() {
    closeMenus();
    errorsVisible = !errorsVisible;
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
    const commentResult = toggleComment(
      source,
      editor.selectionStart,
      editor.selectionEnd,
    );
    source = commentResult.text;
    isError = false;
    status = translate($language, "ready");
    await tick();
    editor.setSelectionRange(
      commentResult.selectionStart,
      commentResult.selectionEnd,
    );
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
      status = translate($language, "opened");
      await tick();
      editor.focus();
    } catch (error) {
      console.error(error);
      status = error instanceof Error ? error.message : String(error);
      isError = true;
    }
  }

  function editorActivity() {
    status = translate($language, "ready");
    isError = false;
  }

  function showCompileError(error: unknown) {
    console.error(error);
    compileError = error instanceof Error ? error.message : String(error);
    errorsVisible = true;
    workspaceView.showPanel("errors");
  }

  function clearCompileError() {
    if (compileError) {
      compileError = "";
      errorsVisible = false;
    }
  }

  function showErrorMessage(key: TranslationKey) {
    compileError = translate($language, key);
    errorsVisible = true;
    workspaceView.showPanel("errors");
  }

  function runProgram() {
    closeMenus();
    let rom: Uint8Array;
    try {
      rom = compileProgram(source);
    } catch (error) {
      showCompileError(error);
      return;
    }

    clearCompileError();
    runningRom = rom;
    emulatorVisible = true;
    workspaceView.showPanel("emulator");
  }
</script>

<svelte:document onkeydown={handleKeydown} />

<div class="page">
  <MenuBar
    bind:this={menuBar}
    {emulatorVisible}
    {errorsVisible}
    {pluginCommands}
    currentTheme={$theme}
    currentLanguage={$language}
    onOpenProgram={openProgram}
    onComment={applyToggleComment}
    onRun={runProgram}
    onToggleEmulator={toggleEmulator}
    onToggleErrors={toggleErrors}
    onShowShortcuts={showShortcutsDialog}
    onShowAbout={showAboutDialog}
    onSelectTheme={selectTheme}
    onSelectLanguage={selectLanguage}
  />
  <Workspace
    bind:this={workspaceView}
    bind:source
    bind:editor
    bind:emulatorVisible
    bind:errorsVisible
    plugins={panelPlugins}
    {status}
    {isError}
    {currentFile}
    {runningRom}
    {compileError}
    initialState={workspaceState}
    onEditorActivity={editorActivity}
  />
</div>

<IdeDialogs bind:aboutDialog bind:shortcutsDialog />
