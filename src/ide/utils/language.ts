import { createPreference } from "./preference.ts";

export type Language = "en" | "ro";

const translations = {
  en: {
    mainMenu: "Main menu",
    file: "File",
    newFile: "New file",
    openFile: "Open file",
    open: "Open",
    cancel: "Cancel",
    goUp: "Up",
    newFolder: "New folder",
    folderNamePrompt: "Enter a folder name:",
    invalidFolderName: "Enter a valid folder name without path separators.",
    folderCreated: "Folder created",
    currentFolder: "Current folder:",
    selectedFile: "File name:",
    folderContents: "Folder contents",
    emptyFolder: "This folder is empty.",
    folderEntry: "Folder",
    fileEntry: "File",
    saveFile: "Save",
    saveAs: "Save as",
    filenamePrompt: "Enter a filename:",
    invalidFilename: "Enter a valid filename without path separators.",
    replaceFile: 'Replace the existing file "{name}"?',
    discardChanges: "Discard unsaved changes?",
    fileCreated: "File created",
    fileSaved: "File saved",
    noFileToSave: "Create a file before saving.",
    fileOperationFailed: "File operation failed",
    edit: "Edit",
    run: "Run",
    runInNewTab: "Run in a new tab",
    compileAsm: "Compile to Chip8 asm",
    closeAsm: "Close assembly",
    assembly: "Assembly",
    noAssembly: "No assembly generated.",
    view: "View",
    help: "Help",
    preferences: "Preferences",
    theme: "Theme",
    system: "System",
    dark: "Dark",
    light: "Light",
    language: "Language",
    english: "English",
    romanian: "Romanian",
    comment: "Toggle Comment",
    emulator: "Emulator",
    errors: "Errors",
    keyboardShortcuts: "Keyboard Shortcuts",
    about: "About",
    close: "Close",
    closeMenusOrDialog: "Close menus or this dialog",
    tinyc8Editor: "TinyC8 editor",
    sourceEditor: "TinyC8 source editor",
    noFileOpen: "No file open",
    ready: "Ready",
    opened: "Opened",
    noProgramRunning: "No program running.",
    noRunErrors: "No run errors.",
    closeEmulator: "Close emulator",
    closeErrors: "Close errors",
    chip8Display: "CHIP-8 display",
    clickDisplay: "Click the display to play.",
    emulatorError: "Emulator error:",
    movePanel: "Move",
    panel: "panel",
    dragToMove:
      "Drag to move; use arrows to move, Shift+arrow to dock, or Alt+arrow to resize",
    resizeDock: "Resize docked panel",
    popupBlocked:
      "Could not open a new tab. Check your browser's pop-up settings.",
  },
  ro: {
    mainMenu: "Meniu principal",
    file: "Fișier",
    newFile: "Fișier nou",
    openFile: "Deschide fișier",
    open: "Deschide",
    cancel: "Anulează",
    goUp: "Sus",
    newFolder: "Dosar nou",
    folderNamePrompt: "Introdu un nume pentru dosar:",
    invalidFolderName:
      "Introdu un nume valid pentru dosar, fără separatori de cale.",
    folderCreated: "Dosar creat",
    currentFolder: "Dosar curent:",
    selectedFile: "Nume fișier:",
    folderContents: "Conținutul dosarului",
    emptyFolder: "Acest dosar este gol.",
    folderEntry: "Dosar",
    fileEntry: "Fișier",
    saveFile: "Salvează",
    saveAs: "Salvează ca",
    filenamePrompt: "Introdu un nume de fișier:",
    invalidFilename:
      "Introdu un nume de fișier valid, fără separatori de cale.",
    replaceFile: "Înlocuiești fișierul existent „{name}”?",
    discardChanges: "Renunți la modificările nesalvate?",
    fileCreated: "Fișier creat",
    fileSaved: "Fișier salvat",
    noFileToSave: "Creează un fișier înainte de a salva.",
    fileOperationFailed: "Operația cu fișierul a eșuat",
    edit: "Editare",
    run: "Rulează",
    runInNewTab: "Rulează într-o filă nouă",
    compileAsm: "Compilează în asm Chip8",
    closeAsm: "Închide codul de asamblare",
    assembly: "Cod de asamblare",
    noAssembly: "Nu a fost generat cod de asamblare.",
    view: "Vizualizare",
    help: "Ajutor",
    preferences: "Preferințe",
    theme: "Temă",
    system: "Sistem",
    dark: "Întunecat",
    light: "Luminos",
    language: "Limba",
    english: "Engleză",
    romanian: "Română",
    comment: "Comută comentariul",
    emulator: "Emulator",
    errors: "Erori",
    keyboardShortcuts: "Comenzi rapide",
    about: "Despre",
    close: "Închide",
    closeMenusOrDialog: "Închide meniurile sau această fereastră",
    tinyc8Editor: "Editor TinyC8",
    sourceEditor: "Editor sursă TinyC8",
    noFileOpen: "Niciun fișier deschis",
    ready: "Pregătit",
    opened: "Deschis",
    noProgramRunning: "Niciun program în execuție.",
    noRunErrors: "Nicio eroare de execuție.",
    closeEmulator: "Închide emulatorul",
    closeErrors: "Închide erorile",
    chip8Display: "Afișaj CHIP-8",
    clickDisplay: "Apasă pe afișaj pentru a juca.",
    emulatorError: "Eroare de emulator:",
    movePanel: "Mută",
    panel: "panoul",
    dragToMove:
      "Trage pentru mutare; folosește săgețile pentru mutare, Shift+săgeată pentru andocare sau Alt+săgeată pentru redimensionare",
    resizeDock: "Redimensionează panoul andocat",
    popupBlocked:
      "Nu s-a putut deschide o filă nouă. Verifică setările pentru ferestrele pop-up.",
  },
} as const;

export type TranslationKey = keyof (typeof translations)["en"];

export function translate(language: Language, key: TranslationKey): string {
  return translations[language][key];
}

function parseLanguage(value: string | null): Language {
  if (value === "en" || value === "ro") {
    return value;
  }
  if (value !== null) {
    console.warn("Ignoring invalid saved language preference.");
  }
  return "en";
}

export const language = createPreference("language", parseLanguage);
language.subscribe((value) => {
  document.documentElement.lang = value;
  document.documentElement.dataset.language = value;
});
