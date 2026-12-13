<script lang="ts">
  import { tick } from "svelte";
  import { shortcuts } from "./utils/shortcuts.ts";
  import Button from "./ui/Button.svelte";
  import Dialog from "./ui/Dialog.svelte";
  import DefinitionList from "./ui/DefinitionList.svelte";
  import { language, translate } from "./utils/language.ts";
  import type { FileEntry } from "./utils/file-storage.ts";

  let {
    aboutDialog = $bindable(),
    shortcutsDialog = $bindable(),
    openFileDialog = $bindable(),
    selectedFile = $bindable(),
    saveName = $bindable(),
    fileEntries,
    currentDirectory,
    fileBusy,
    pickerMode,
    pickerError,
    onOpenFile,
    onSaveAs,
    onCancelOpenFile,
    onNavigateDirectory,
    onNavigateUp,
    onCreateFolder,
  }: {
    aboutDialog: HTMLDialogElement;
    shortcutsDialog: HTMLDialogElement;
    openFileDialog: HTMLDialogElement;
    selectedFile: string;
    saveName: string;
    fileEntries: FileEntry[];
    currentDirectory: string;
    fileBusy: boolean;
    pickerMode: "open" | "save";
    pickerError: string;
    onOpenFile: () => void;
    onSaveAs: () => void;
    onCancelOpenFile: () => void;
    onNavigateDirectory: (path: string) => Promise<void>;
    onNavigateUp: () => void;
    onCreateFolder: () => void;
  } = $props();

  export function focusOpenFileEntry() {
    (
      (pickerMode === "save"
        ? openFileDialog.querySelector<HTMLElement>("[data-save-name]")
        : null) ??
      openFileDialog.querySelector<HTMLElement>("[data-file-entry]") ??
      openFileDialog.querySelector<HTMLElement>("[data-new-folder]")
    )?.focus();
  }

  async function enterDirectory(path: string) {
    await onNavigateDirectory(path);
    await tick();
    focusOpenFileEntry();
  }

  function moveFileFocus(event: KeyboardEvent) {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      return;
    }
    const list = (event.currentTarget as HTMLElement).parentElement;
    const entries = Array.from(
      list?.querySelectorAll<HTMLButtonElement>(
        "[data-file-entry]:not(:disabled)",
      ) ?? [],
    );
    const index = entries.indexOf(event.currentTarget as HTMLButtonElement);
    if (index < 0) {
      return;
    }
    event.preventDefault();
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? entries.length - 1
          : Math.max(
              0,
              Math.min(
                entries.length - 1,
                index + (event.key === "ArrowDown" ? 1 : -1),
              ),
            );
    entries[next].focus();
    selectEntry(fileEntries[next]);
  }

  function selectEntry(entry: FileEntry) {
    selectedFile = entry.kind === "file" ? entry.path : "";
    if (pickerMode === "save" && entry.kind === "file") {
      saveName = entry.name;
    }
  }

  function submitFile() {
    if (pickerMode === "save") {
      onSaveAs();
    } else {
      onOpenFile();
    }
  }
</script>

{#snippet openFileFooter()}
  <Button
    variant="inverted"
    type="button"
    disabled={fileBusy}
    onclick={onCancelOpenFile}
  >
    {translate($language, "cancel")}
  </Button>
  <Button
    variant="inverted"
    type="button"
    disabled={fileBusy || (pickerMode === "open" && !selectedFile)}
    onclick={submitFile}
  >
    {translate($language, pickerMode === "save" ? "saveFile" : "open")}
  </Button>
{/snippet}

{#snippet aboutFooter()}
  <Button variant="inverted" type="button" onclick={() => aboutDialog.close()}>
    {translate($language, "close")}
  </Button>
{/snippet}

{#snippet shortcutsFooter()}
  <Button
    variant="inverted"
    type="button"
    onclick={() => shortcutsDialog.close()}
  >
    {translate($language, "close")}
  </Button>
{/snippet}

<Dialog
  className="open-file-dialog"
  labelledBy="open-file-dialog-title"
  title={translate($language, pickerMode === "save" ? "saveAs" : "openFile")}
  footer={openFileFooter}
  bind:element={openFileDialog}
>
  <div class="file-picker">
    <div class="file-picker-toolbar">
      <Button
        variant="inverted"
        type="button"
        disabled={fileBusy || currentDirectory === "/"}
        onclick={onNavigateUp}
      >
        {translate($language, "goUp")}
      </Button>
      <Button
        variant="inverted"
        type="button"
        data-new-folder
        disabled={fileBusy}
        onclick={onCreateFolder}
      >
        {translate($language, "newFolder")}
      </Button>
    </div>
    <div class="file-picker-location">
      <span>{translate($language, "currentFolder")}</span>
      <code>{currentDirectory}</code>
    </div>
    <div class="file-picker-browser">
      <div class="file-list-container">
        {#if fileEntries.length}
          <div
            class="file-list"
            role="listbox"
            aria-label={translate($language, "folderContents")}
            aria-busy={fileBusy}
          >
            {#each fileEntries as entry (entry.path)}
              <button
                type="button"
                role="option"
                class="file-entry"
                class:selected={selectedFile === entry.path}
                aria-selected={selectedFile === entry.path}
                data-file-entry
                disabled={fileBusy}
                onclick={() => {
                  if (entry.kind === "directory") {
                    void enterDirectory(entry.path);
                  } else {
                    selectEntry(entry);
                  }
                }}
                onkeydown={(event) => {
                  moveFileFocus(event);
                  if (
                    event.key === "Enter" &&
                    entry.kind === "file" &&
                    !fileBusy
                  ) {
                    event.preventDefault();
                    selectEntry(entry);
                    submitFile();
                  }
                }}
                ondblclick={() => {
                  if (entry.kind === "file" && !fileBusy) {
                    selectEntry(entry);
                    submitFile();
                  }
                }}
              >
                <svg
                  class="file-entry-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.5"
                  aria-hidden="true"
                >
                  {#if entry.kind === "directory"}
                    <path d="M3 6h7l2 2h9v11H3z" />
                  {:else}
                    <path d="M6 3h8l4 4v14H6z M14 3v5h4" />
                  {/if}
                </svg>
                <span class="file-entry-name">{entry.name}</span>
                <span class="file-entry-kind">
                  {translate(
                    $language,
                    entry.kind === "directory" ? "folderEntry" : "fileEntry",
                  )}
                </span>
              </button>
            {/each}
          </div>
        {:else}
          <p class="empty-folder">{translate($language, "emptyFolder")}</p>
        {/if}
      </div>
    </div>
    {#if pickerMode === "save"}
      <label class="selected-file">
        <span>{translate($language, "selectedFile")}</span>
        <input
          class="selected-file-name"
          data-save-name
          bind:value={saveName}
          disabled={fileBusy}
          onkeydown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              onSaveAs();
            }
          }}
        />
      </label>
      {#if pickerError}
        <p role="alert">{pickerError}</p>
      {/if}
    {:else}
      <div class="selected-file">
        <span>{translate($language, "selectedFile")}</span>
        <span class="selected-file-name">
          {fileEntries.find((entry) => entry.path === selectedFile)?.name ?? ""}
        </span>
      </div>
    {/if}
  </div>
</Dialog>

<Dialog
  className="about-dialog"
  size="compact"
  labelledBy="about-dialog-title"
  title="TinyC8 IDE"
  footer={aboutFooter}
  bind:element={aboutDialog}
/>

<Dialog
  className="shortcuts-dialog"
  labelledBy="shortcuts-dialog-title"
  title={translate($language, "keyboardShortcuts")}
  footer={shortcutsFooter}
  bind:element={shortcutsDialog}
>
  <DefinitionList>
    {#each Object.values(shortcuts) as shortcut}
      <div>
        <dt>{translate($language, shortcut.labelKey)}</dt>
        <dd><kbd>{shortcut.keys}</kbd></dd>
      </div>
    {/each}
    <div>
      <dt>{translate($language, "closeMenusOrDialog")}</dt>
      <dd><kbd>Esc</kbd></dd>
    </div>
  </DefinitionList>
</Dialog>

<style>
  .file-picker-toolbar {
    display: flex;
    gap: 8px;
    margin-bottom: 12px;
  }

  .file-picker-location {
    display: flex;
    gap: 8px;
    align-items: baseline;
    min-width: 0;
    padding: 7px 10px;
    margin-bottom: 12px;
    color: var(--theme-text-muted);
    border: 1px solid var(--theme-control-border);
    border-radius: 4px;
  }

  .file-picker-location code {
    overflow: hidden;
    color: var(--theme-text);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .file-picker-browser {
    min-height: 240px;
    border: 1px solid var(--theme-control-border);
    border-radius: 4px;
    overflow: hidden;
  }

  .file-list-container {
    min-width: 0;
    max-height: min(40vh, 360px);
    overflow-y: auto;
  }

  .file-list {
    display: flex;
    flex-direction: column;
  }

  .file-entry {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 8px 10px;
    color: var(--theme-text);
    background: var(--theme-panel-background);
    border: 0;
    text-align: start;
    cursor: pointer;
  }

  .file-entry:hover,
  .file-entry.selected {
    background: var(--theme-hover-background);
  }

  .file-entry:focus-visible {
    position: relative;
    outline: 2px solid var(--theme-accent);
    outline-offset: -2px;
  }

  .file-entry-name {
    flex: 1;
    overflow-wrap: anywhere;
  }

  .file-entry-icon {
    flex: none;
    width: 18px;
    height: 18px;
    color: var(--theme-accent);
  }

  .file-entry-kind {
    flex: none;
    color: var(--theme-text-muted);
  }

  .empty-folder {
    margin: 32px 8px;
    color: var(--theme-text-muted);
    text-align: center;
  }

  .selected-file {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 12px;
    color: var(--theme-text-muted);
  }

  .selected-file-name {
    flex: 1;
    min-width: 0;
    min-height: 1.5em;
    padding: 5px 8px;
    overflow: hidden;
    color: var(--theme-text);
    background: var(--theme-panel-background);
    border: 1px solid var(--theme-control-border);
    border-radius: 4px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
