<script lang="ts">
  import { tick } from "svelte";
  import { toggleComment } from "./utils/comments.ts";
  import {
    createDirectory,
    fileStorageRoot,
    isValidEntryName,
    listFiles,
    mountExamples,
    mountHome,
    openFile,
    saveNewFile,
    saveFile,
    type FileEntry,
  } from "./utils/file-storage.ts";
  import { createPlugins, hasPluginPanel } from "./plugins/index.ts";
  import { shortcutAction } from "./utils/shortcuts.ts";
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
  import AboutDialog from "./AboutDialog.svelte";
  import FilePickerDialog from "./FilePickerDialog.svelte";
  import ShortcutsDialog from "./ShortcutsDialog.svelte";
  import Workspace from "./Workspace.svelte";

  let source = $state("");
  let currentFile = $state("");
  let filePath = $state<string>();
  let isUntitled = $state(false);
  let suggestedName = "";
  let untitledCounter = 0;
  let savedSource = $state("");
  let fileBusy = $state(false);
  let hasUnsavedChanges = $derived(source !== savedSource);
  let status = $state(translate($language, "ready"));
  let isError = $state(false);
  let compileError = $state("");
  const workspaceState = loadWorkspaceState();
  let errorsVisible = $state(workspaceState.visible.errors);
  let editor = $state<HTMLTextAreaElement>(undefined!);
  let aboutDialog = $state<HTMLDialogElement>(undefined!);
  let shortcutsDialog = $state<HTMLDialogElement>(undefined!);
  let openFileDialog = $state<HTMLDialogElement>(undefined!);
  let filePicker: { focusOpenFileEntry: () => void };
  let fileEntries = $state<FileEntry[]>([]);
  let currentDirectory = $state(fileStorageRoot);
  let selectedFile = $state("");
  let pickerMode = $state<"open" | "save">("open");
  let saveName = $state("");
  let pickerError = $state("");
  let openDirectory = fileStorageRoot;
  let menuBar: {
    closeMenus: () => void;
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
  function fileDisplayName(path: string) {
    const storagePrefix = `${fileStorageRoot}/`;
    return path.startsWith(storagePrefix)
      ? path.slice(storagePrefix.length)
      : path;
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
  const examplesReady = mountExamples().catch(reportFileError);
  void mountHome().catch(reportFileError);
  const pluginCommands = plugins.flatMap((plugin) => plugin.commands);
  const panelPlugins = plugins.filter(hasPluginPanel);

  function closeMenus() {
    menuBar.closeMenus();
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      const dialog = [openFileDialog, shortcutsDialog, aboutDialog].find(
        (element) => element.open,
      );
      if (dialog) {
        event.preventDefault();
        if (dialog === openFileDialog && fileBusy) {
          return;
        }
        if (dialog === openFileDialog) {
          cancelOpenFile();
        } else {
          dialog.close();
        }
        return;
      }
      if (workspaceView.cancelDrag()) {
        event.preventDefault();
        return;
      }
      closeMenus();
      return;
    }

    if (openFileDialog.open) {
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
      case "new-file":
        void newFile();
        break;
      case "open-file":
        void showOpenFileDialog();
        break;
      case "save-file":
        void saveCurrentFile();
        break;
      case "save-as":
        void showSaveAsDialog();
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
    if (fileBusy) {
      return;
    }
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

  function confirmDiscardChanges() {
    return (
      !hasUnsavedChanges ||
      window.confirm(translate($language, "discardChanges"))
    );
  }

  function reportFileError(error: unknown) {
    console.error(error);
    status = `${translate($language, "fileOperationFailed")}: ${
      error instanceof Error ? error.message : String(error)
    }`;
    isError = true;
  }

  async function newFile() {
    if (fileBusy) {
      return;
    }
    closeMenus();
    if (!confirmDiscardChanges()) {
      return;
    }
    fileBusy = true;
    try {
      await tick();
      filePath = undefined;
      isUntitled = true;
      source = "";
      savedSource = "";
      currentFile = `untitled (${++untitledCounter})`;
      suggestedName = `${currentFile}.tc8`;
      isError = false;
      status = translate($language, "fileCreated");
      await tick();
      editor.focus();
    } finally {
      fileBusy = false;
    }
  }

  async function saveCurrentFile() {
    if (fileBusy) {
      return;
    }
    closeMenus();
    if (!filePath && !isUntitled) {
      status = translate($language, "noFileToSave");
      isError = true;
      return;
    }
    fileBusy = true;
    try {
      const contents = source;
      await tick();
      if (filePath) {
        await saveFile(filePath, contents);
      } else {
        const input = window.prompt(
          translate($language, "filenamePrompt"),
          suggestedName,
        );
        if (input === null) {
          return;
        }
        const filename = input.trim();
        if (!isValidEntryName(filename)) {
          status = translate($language, "invalidFilename");
          isError = true;
          return;
        }
        const newPath = await saveNewFile(filename, contents, () =>
          window.confirm(
            translate($language, "replaceFile").replace("{name}", filename),
          ),
        );
        if (!newPath) {
          return;
        }
        filePath = newPath;
        isUntitled = false;
        currentFile = fileDisplayName(newPath);
      }
      savedSource = contents;
      status = translate($language, "fileSaved");
      isError = false;
    } catch (error) {
      reportFileError(error);
    } finally {
      fileBusy = false;
      await tick();
      editor.focus();
    }
  }

  async function showOpenFileDialog() {
    if (fileBusy || openFileDialog.open) {
      return;
    }
    closeMenus();
    fileBusy = true;
    let shown = false;
    try {
      await examplesReady;
      pickerMode = "open";
      currentDirectory = openDirectory;
      pickerError = "";
      fileEntries = await listFiles(currentDirectory);
      selectedFile = "";
      await tick();
      openFileDialog.showModal();
      shown = true;
    } catch (error) {
      reportFileError(error);
    } finally {
      fileBusy = false;
    }
    if (shown) {
      await tick();
      filePicker.focusOpenFileEntry();
    }
  }

  async function showSaveAsDialog() {
    if (fileBusy || openFileDialog.open) {
      return;
    }
    closeMenus();
    if (!filePath && !isUntitled) {
      status = translate($language, "noFileToSave");
      isError = true;
      return;
    }
    fileBusy = true;
    let shown = false;
    try {
      await examplesReady;
      pickerMode = "save";
      currentDirectory = fileStorageRoot;
      saveName = filePath
        ? filePath.slice(filePath.lastIndexOf("/") + 1)
        : suggestedName;
      pickerError = "";
      selectedFile = "";
      fileEntries = await listFiles(currentDirectory);
      await tick();
      openFileDialog.showModal();
      shown = true;
    } catch (error) {
      reportFileError(error);
    } finally {
      fileBusy = false;
    }
    if (shown) {
      await tick();
      filePicker.focusOpenFileEntry();
    }
  }

  async function saveAsFile() {
    if (fileBusy) {
      return;
    }
    const filename = saveName.trim();
    if (!isValidEntryName(filename)) {
      pickerError = translate($language, "invalidFilename");
      return;
    }
    fileBusy = true;
    pickerError = "";
    let saved = false;
    try {
      const contents = source;
      const newPath = await saveNewFile(
        filename,
        contents,
        () =>
          window.confirm(
            translate($language, "replaceFile").replace("{name}", filename),
          ),
        currentDirectory,
      );
      if (!newPath) {
        return;
      }
      filePath = newPath;
      isUntitled = false;
      currentFile = fileDisplayName(newPath);
      savedSource = contents;
      status = translate($language, "fileSaved");
      isError = false;
      openFileDialog.close();
      saved = true;
    } catch (error) {
      reportFileError(error);
      pickerError = status;
    } finally {
      fileBusy = false;
      if (saved) {
        await tick();
        editor.focus();
      }
    }
  }

  async function navigateDirectory(directory: string) {
    if (fileBusy) {
      return;
    }
    fileBusy = true;
    try {
      const entries = await listFiles(directory);
      currentDirectory = directory;
      if (pickerMode === "open") {
        openDirectory = directory;
      }
      fileEntries = entries;
      selectedFile = "";
    } catch (error) {
      reportFileError(error);
    } finally {
      fileBusy = false;
    }
  }

  function navigateUp() {
    const parent =
      currentDirectory.slice(0, currentDirectory.lastIndexOf("/")) || "/";
    if (currentDirectory !== parent) {
      void navigateDirectory(parent);
    }
  }

  async function newFolder() {
    if (fileBusy) {
      return;
    }
    const input = window.prompt(translate($language, "folderNamePrompt"));
    if (input === null) {
      return;
    }
    const name = input.trim();
    if (!isValidEntryName(name)) {
      status = translate($language, "invalidFolderName");
      isError = true;
      return;
    }

    fileBusy = true;
    try {
      await tick();
      await createDirectory(name, currentDirectory);
      fileEntries = await listFiles(currentDirectory);
      selectedFile = "";
      status = translate($language, "folderCreated");
      isError = false;
    } catch (error) {
      reportFileError(error);
    } finally {
      fileBusy = false;
    }
  }

  function cancelOpenFile() {
    openFileDialog.close();
    editor.focus();
  }

  async function openSelectedFile() {
    if (fileBusy || !selectedFile || !confirmDiscardChanges()) {
      return;
    }
    fileBusy = true;
    try {
      await tick();
      const file = await openFile(selectedFile);
      filePath = file.path;
      isUntitled = false;
      source = file.contents;
      savedSource = file.contents;
      currentFile = fileDisplayName(file.path);
      isError = false;
      status = translate($language, "opened");
      openFileDialog.close();
    } catch (error) {
      openFileDialog.close();
      reportFileError(error);
    } finally {
      fileBusy = false;
    }
    await tick();
    editor.focus();
  }

  function handleBeforeUnload(event: BeforeUnloadEvent) {
    if ((filePath || isUntitled) && hasUnsavedChanges) {
      event.preventDefault();
      event.returnValue = "";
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
</script>

<svelte:document onkeydown={handleKeydown} />
<svelte:window onbeforeunload={handleBeforeUnload} />

<div class="page">
  <MenuBar
    bind:this={menuBar}
    {errorsVisible}
    {pluginCommands}
    currentTheme={$theme}
    currentLanguage={$language}
    onNewFile={newFile}
    onOpenFile={showOpenFileDialog}
    onSaveFile={saveCurrentFile}
    onSaveAs={showSaveAsDialog}
    {fileBusy}
    onComment={applyToggleComment}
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
    bind:errorsVisible
    plugins={panelPlugins}
    {status}
    {isError}
    currentFile={currentFile && hasUnsavedChanges
      ? `${currentFile} *`
      : currentFile}
    {fileBusy}
    {compileError}
    initialState={workspaceState}
    onEditorActivity={editorActivity}
  />
</div>

<FilePickerDialog
  bind:this={filePicker}
  bind:openFileDialog
  bind:selectedFile
  bind:saveName
  {fileEntries}
  {currentDirectory}
  {fileBusy}
  {pickerMode}
  {pickerError}
  onOpenFile={openSelectedFile}
  onSaveAs={saveAsFile}
  onCancelOpenFile={cancelOpenFile}
  onNavigateDirectory={navigateDirectory}
  onNavigateUp={navigateUp}
  onCreateFolder={newFolder}
/>
<AboutDialog bind:element={aboutDialog} />
<ShortcutsDialog bind:element={shortcutsDialog} />
