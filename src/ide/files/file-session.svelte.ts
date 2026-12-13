import { tick } from "svelte";
import { translate, type Language } from "../preferences/language.ts";
import {
  createDirectory,
  fileStorageRoot,
  isValidEntryName,
  listFiles,
  openFile,
  saveFile,
  saveNewFile,
  type FileEntry,
} from "./file-storage.ts";

type FileSessionOptions = {
  defaultFileExtension: string;
  language: () => Language;
  editor: () => HTMLTextAreaElement;
  dialog: () => HTMLDialogElement;
  focusFileEntry: () => void;
  pluginsReady: () => Promise<void>;
};

export function createFileSession(options: FileSessionOptions) {
  let source = $state("");
  let currentFile = $state("");
  let filePath = $state<string>();
  let isUntitled = $state(false);
  let suggestedName = "";
  let untitledCounter = 0;
  let savedSource = $state("");
  let busy = $state(false);
  let hasUnsavedChanges = $derived(source !== savedSource);
  let status = $state(translate(options.language(), "ready"));
  let isError = $state(false);
  let fileEntries = $state<FileEntry[]>([]);
  let currentDirectory = $state(fileStorageRoot);
  let selectedFile = $state("");
  let pickerMode = $state<"open" | "save">("open");
  let saveName = $state("");
  let pickerError = $state("");
  let openDirectory = fileStorageRoot;

  function fileDisplayName(path: string) {
    const storagePrefix = `${fileStorageRoot}/`;
    return path.startsWith(storagePrefix)
      ? path.slice(storagePrefix.length)
      : path;
  }

  function confirmDiscardChanges() {
    return (
      !hasUnsavedChanges ||
      window.confirm(translate(options.language(), "discardChanges"))
    );
  }

  function confirmReplacement(filename: string) {
    return window.confirm(
      translate(options.language(), "replaceFile").replace("{name}", filename),
    );
  }

  function reportFileError(error: unknown) {
    console.error(error);
    status = `${translate(options.language(), "fileOperationFailed")}: ${
      error instanceof Error ? error.message : String(error)
    }`;
    isError = true;
  }

  function editorActivity() {
    status = translate(options.language(), "ready");
    isError = false;
  }

  function languageChanged(value: Language) {
    status = translate(value, "ready");
  }

  async function newFile() {
    if (busy || !confirmDiscardChanges()) {
      return;
    }
    busy = true;
    try {
      await tick();
      filePath = undefined;
      isUntitled = true;
      source = "";
      savedSource = "";
      currentFile = `untitled (${++untitledCounter})`;
      suggestedName = `${currentFile}${options.defaultFileExtension}`;
      isError = false;
      status = translate(options.language(), "fileCreated");
      await tick();
      options.editor().focus();
    } finally {
      busy = false;
    }
  }

  async function saveCurrentFile() {
    if (busy) {
      return;
    }
    if (!filePath && !isUntitled) {
      status = translate(options.language(), "noFileToSave");
      isError = true;
      return;
    }
    busy = true;
    try {
      const contents = source;
      await tick();
      if (filePath) {
        await saveFile(filePath, contents);
      } else {
        const input = window.prompt(
          translate(options.language(), "filenamePrompt"),
          suggestedName,
        );
        if (input === null) {
          return;
        }
        const filename = input.trim();
        if (!isValidEntryName(filename)) {
          status = translate(options.language(), "invalidFilename");
          isError = true;
          return;
        }
        const newPath = await saveNewFile(filename, contents, () =>
          confirmReplacement(filename),
        );
        if (!newPath) {
          return;
        }
        filePath = newPath;
        isUntitled = false;
        currentFile = fileDisplayName(newPath);
      }
      savedSource = contents;
      status = translate(options.language(), "fileSaved");
      isError = false;
    } catch (error) {
      reportFileError(error);
    } finally {
      busy = false;
      await tick();
      options.editor().focus();
    }
  }

  async function showFileDialog(mode: "open" | "save") {
    if (busy || options.dialog().open) {
      return;
    }
    if (mode === "save" && !filePath && !isUntitled) {
      status = translate(options.language(), "noFileToSave");
      isError = true;
      return;
    }
    busy = true;
    let shown = false;
    try {
      await options.pluginsReady();
      pickerMode = mode;
      currentDirectory = mode === "save" ? fileStorageRoot : openDirectory;
      if (mode === "save") {
        saveName = filePath
          ? filePath.slice(filePath.lastIndexOf("/") + 1)
          : suggestedName;
      }
      pickerError = "";
      fileEntries = await listFiles(currentDirectory);
      selectedFile = "";
      await tick();
      options.dialog().showModal();
      shown = true;
    } catch (error) {
      reportFileError(error);
    } finally {
      busy = false;
    }
    if (shown) {
      await tick();
      options.focusFileEntry();
    }
  }

  async function saveAsFile() {
    if (busy) {
      return;
    }
    const filename = saveName.trim();
    if (!isValidEntryName(filename)) {
      pickerError = translate(options.language(), "invalidFilename");
      return;
    }
    busy = true;
    pickerError = "";
    let saved = false;
    try {
      const contents = source;
      const newPath = await saveNewFile(
        filename,
        contents,
        () => confirmReplacement(filename),
        currentDirectory,
      );
      if (!newPath) {
        return;
      }
      filePath = newPath;
      isUntitled = false;
      currentFile = fileDisplayName(newPath);
      savedSource = contents;
      status = translate(options.language(), "fileSaved");
      isError = false;
      options.dialog().close();
      saved = true;
    } catch (error) {
      reportFileError(error);
      pickerError = status;
    } finally {
      busy = false;
      if (saved) {
        await tick();
        options.editor().focus();
      }
    }
  }

  async function navigateDirectory(directory: string) {
    if (busy) {
      return;
    }
    busy = true;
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
      busy = false;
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
    if (busy) {
      return;
    }
    const input = window.prompt(
      translate(options.language(), "folderNamePrompt"),
    );
    if (input === null) {
      return;
    }
    const name = input.trim();
    if (!isValidEntryName(name)) {
      status = translate(options.language(), "invalidFolderName");
      isError = true;
      return;
    }
    busy = true;
    try {
      await tick();
      await createDirectory(name, currentDirectory);
      fileEntries = await listFiles(currentDirectory);
      selectedFile = "";
      status = translate(options.language(), "folderCreated");
      isError = false;
    } catch (error) {
      reportFileError(error);
    } finally {
      busy = false;
    }
  }

  function cancelOpenFile() {
    options.dialog().close();
    options.editor().focus();
  }

  async function openSelectedFile() {
    if (busy || !selectedFile || !confirmDiscardChanges()) {
      return;
    }
    busy = true;
    try {
      await tick();
      const file = await openFile(selectedFile);
      filePath = file.path;
      isUntitled = false;
      source = file.contents;
      savedSource = file.contents;
      currentFile = fileDisplayName(file.path);
      isError = false;
      status = translate(options.language(), "opened");
      options.dialog().close();
    } catch (error) {
      options.dialog().close();
      reportFileError(error);
    } finally {
      busy = false;
    }
    await tick();
    options.editor().focus();
  }

  function handleBeforeUnload(event: BeforeUnloadEvent) {
    if ((filePath || isUntitled) && hasUnsavedChanges) {
      event.preventDefault();
      event.returnValue = "";
    }
  }

  return {
    get source() {
      return source;
    },
    set source(value: string) {
      source = value;
    },
    get currentFile() {
      return currentFile && hasUnsavedChanges
        ? `${currentFile} *`
        : currentFile;
    },
    get filePath() {
      return filePath ?? "";
    },
    get status() {
      return status;
    },
    get isError() {
      return isError;
    },
    get busy() {
      return busy;
    },
    get fileEntries() {
      return fileEntries;
    },
    get currentDirectory() {
      return currentDirectory;
    },
    get selectedFile() {
      return selectedFile;
    },
    set selectedFile(value: string) {
      selectedFile = value;
    },
    get pickerMode() {
      return pickerMode;
    },
    get saveName() {
      return saveName;
    },
    set saveName(value: string) {
      saveName = value;
    },
    get pickerError() {
      return pickerError;
    },
    reportFileError,
    editorActivity,
    languageChanged,
    newFile,
    saveCurrentFile,
    showOpenFileDialog: () => showFileDialog("open"),
    showSaveAsDialog: () => showFileDialog("save"),
    saveAsFile,
    navigateDirectory,
    navigateUp,
    newFolder,
    cancelOpenFile,
    openSelectedFile,
    handleBeforeUnload,
  };
}
