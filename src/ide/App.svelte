<script lang="ts">
  import { tick } from "svelte";
  import { toggleComment } from "./utils/comments.ts";
  import { mountHome } from "./files/file-storage.ts";
  import { createFileSession } from "./files/file-session.svelte.ts";
  import {
    createPlugins,
    defaultFileExtension,
    initializePlugins,
  } from "./plugins/index.ts";
  import {
    language,
    translate,
    type TranslationKey,
  } from "./preferences/language.ts";
  import {
    isPanelName,
    loadWorkspaceState,
    type PanelName,
  } from "./layout/workspace-state.ts";
  import MenuBar from "./menu/MenuBar.svelte";
  import AboutDialog from "./AboutDialog.svelte";
  import FilePickerDialog from "./files/FilePickerDialog.svelte";
  import ShortcutsDialog from "./ShortcutsDialog.svelte";
  import Workspace from "./layout/Workspace.svelte";

  let compileError = $state("");
  const workspaceState = loadWorkspaceState();
  let errorsVisible = $state(workspaceState.visible.errors);
  let editor = $state<HTMLTextAreaElement>(undefined!);
  let aboutDialog = $state<HTMLDialogElement>(undefined!);
  let shortcutsDialog = $state<HTMLDialogElement>(undefined!);
  let openFileDialog = $state<HTMLDialogElement>(undefined!);
  let filePicker: { focusOpenFileEntry: () => void };
  let menuBar: { closeMenus: () => void };
  let workspaceView: {
    cancelDrag: () => boolean;
    showPanel: (panel: PanelName) => void;
  };
  let pluginsReady: Promise<void> | undefined;
  let pluginFailureStatus: string | undefined;
  const files = createFileSession({
    defaultFileExtension,
    language: () => $language,
    editor: () => editor,
    dialog: () => openFileDialog,
    focusFileEntry: () => filePicker.focusOpenFileEntry(),
    pluginsReady: () => ensurePluginsReady(),
  });

  function ensurePluginsReady() {
    pluginsReady ??= initializePlugins()
      .then(() => {
        if (
          pluginFailureStatus &&
          files.isError &&
          files.status === pluginFailureStatus
        ) {
          files.editorActivity();
        }
        pluginFailureStatus = undefined;
      })
      .catch((error: unknown) => {
        pluginsReady = undefined;
        files.reportFileError(error);
        pluginFailureStatus = files.status;
      });
    return pluginsReady;
  }

  function registeredPanel(panel: string): PanelName {
    if (!isPanelName(panel)) {
      throw new Error(`Unknown plugin panel: ${panel}`);
    }
    return panel;
  }

  const plugins = createPlugins({
    source: () => files.source,
    closeMenus: () => menuBar.closeMenus(),
    showPanel: (panel) => workspaceView.showPanel(registeredPanel(panel)),
    clearCompileError: () => clearCompileError(),
    showCompileError: (error) => showCompileError(error),
    showErrorMessage: (key) => showErrorMessage(key),
    initialVisibility: (panel) =>
      workspaceState.visible[registeredPanel(panel)],
  });
  void ensurePluginsReady();
  void mountHome().catch(files.reportFileError);
  const pluginCommands = plugins
    .flatMap((plugin) => plugin.commands)
    .map((command) =>
      command.id === "run"
        ? {
            ...command,
            execute() {
              const filename = files.filePath.toLowerCase();
              const runner = plugins.find((plugin) =>
                plugin.fileExtensions.some((extension) =>
                  filename.endsWith(extension),
                ),
              );
              if (runner?.runFile) {
                runner.runFile();
              } else {
                command.execute();
              }
            },
          }
        : command,
    )
    .sort((a, b) => (a.shortcut.order ?? 0) - (b.shortcut.order ?? 0));
  const panelPlugins = plugins.flatMap((plugin) => plugin.panels ?? []);

  function handleEscape() {
    const dialog = [openFileDialog, shortcutsDialog, aboutDialog].find(
      (element) => element.open,
    );
    if (dialog) {
      if (dialog === openFileDialog) {
        if (!files.busy) {
          files.cancelOpenFile();
        }
      } else {
        dialog.close();
      }
      return true;
    }
    return workspaceView.cancelDrag();
  }

  function toggleErrors() {
    errorsVisible = !errorsVisible;
  }

  function showAboutDialog() {
    if (!aboutDialog.open) {
      aboutDialog.showModal();
    }
  }

  function showShortcutsDialog() {
    if (!shortcutsDialog.open) {
      shortcutsDialog.showModal();
    }
  }

  async function applyToggleComment() {
    if (files.busy) {
      return;
    }
    const commentResult = toggleComment(
      files.source,
      editor.selectionStart,
      editor.selectionEnd,
    );
    files.source = commentResult.text;
    files.editorActivity();
    await tick();
    editor.setSelectionRange(
      commentResult.selectionStart,
      commentResult.selectionEnd,
    );
    editor.focus();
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
</script>

<svelte:window onbeforeunload={files.handleBeforeUnload} />

<div class="page">
  <MenuBar
    bind:this={menuBar}
    {errorsVisible}
    {pluginCommands}
    shortcutsBlocked={() => openFileDialog.open}
    onEscape={handleEscape}
    onNewFile={files.newFile}
    onOpenFile={files.showOpenFileDialog}
    onSaveFile={files.saveCurrentFile}
    onSaveAs={files.showSaveAsDialog}
    fileBusy={files.busy}
    onComment={applyToggleComment}
    onToggleErrors={toggleErrors}
    onShowShortcuts={showShortcutsDialog}
    onShowAbout={showAboutDialog}
    onLanguageChange={files.languageChanged}
  />
  <Workspace
    bind:this={workspaceView}
    bind:source={files.source}
    bind:editor
    bind:errorsVisible
    plugins={panelPlugins}
    status={files.status}
    isError={files.isError}
    currentFile={files.currentFile}
    filePath={files.filePath}
    fileBusy={files.busy}
    {compileError}
    initialState={workspaceState}
    onEditorActivity={files.editorActivity}
  />
</div>

<FilePickerDialog
  bind:this={filePicker}
  bind:openFileDialog
  bind:selectedFile={files.selectedFile}
  bind:saveName={files.saveName}
  fileEntries={files.fileEntries}
  currentDirectory={files.currentDirectory}
  fileBusy={files.busy}
  pickerMode={files.pickerMode}
  pickerError={files.pickerError}
  onOpenFile={files.openSelectedFile}
  onSaveAs={files.saveAsFile}
  onCancelOpenFile={files.cancelOpenFile}
  onNavigateDirectory={files.navigateDirectory}
  onNavigateUp={files.navigateUp}
  onCreateFolder={files.newFolder}
/>
<AboutDialog bind:element={aboutDialog} />
<ShortcutsDialog bind:element={shortcutsDialog} />
