<script lang="ts">
  import { tick } from "svelte";
  import Button from "../ui/Button.svelte";
  import Dialog from "../ui/Dialog.svelte";
  import FileList from "./FileList.svelte";
  import { language, translate } from "../preferences/language.ts";
  import type { FileEntry } from "./file-storage.ts";

  let {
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
    <FileList
      {fileEntries}
      {selectedFile}
      {fileBusy}
      onSelectEntry={selectEntry}
      onEnterDirectory={enterDirectory}
      onSubmitFile={submitFile}
    />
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
