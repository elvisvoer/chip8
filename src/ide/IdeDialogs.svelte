<script lang="ts">
  import { programs } from "./utils/programs.ts";
  import { exampleProgramShortcut, shortcuts } from "./utils/shortcuts.ts";
  import Button from "./ui/Button.svelte";
  import Dialog from "./ui/Dialog.svelte";
  import ListBox from "./ui/ListBox.svelte";
  import { language, translate } from "./utils/language.ts";
  import type { FileEntry } from "./utils/file-storage.ts";

  let {
    aboutDialog = $bindable(),
    shortcutsDialog = $bindable(),
    openFileDialog = $bindable(),
    selectedFile = $bindable(),
    fileEntries,
    currentDirectory,
    fileBusy,
    onOpenFile,
    onCancelOpenFile,
    onNavigateDirectory,
    onNavigateUp,
    onCreateFolder,
  }: {
    aboutDialog: HTMLDialogElement;
    shortcutsDialog: HTMLDialogElement;
    openFileDialog: HTMLDialogElement;
    selectedFile: string;
    fileEntries: FileEntry[];
    currentDirectory: string;
    fileBusy: boolean;
    onOpenFile: () => void;
    onCancelOpenFile: () => void;
    onNavigateDirectory: (path: string) => void;
    onNavigateUp: () => void;
    onCreateFolder: () => void;
  } = $props();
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
    disabled={fileBusy || !selectedFile}
    onclick={onOpenFile}
  >
    {translate($language, "open")}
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
  title={translate($language, "openFile")}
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
                onNavigateDirectory(entry.path);
              } else {
                selectedFile = entry.path;
              }
            }}
            onkeydown={(event) => {
              if (event.key === "Enter" && entry.kind === "file" && !fileBusy) {
                event.preventDefault();
                selectedFile = entry.path;
                onOpenFile();
              }
            }}
            ondblclick={() => {
              if (entry.kind === "file" && !fileBusy) {
                selectedFile = entry.path;
                onOpenFile();
              }
            }}
          >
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
</Dialog>

<Dialog
  className="about-dialog"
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
  <ListBox>
    {#each Object.values(shortcuts) as shortcut}
      <div>
        <dt>{translate($language, shortcut.labelKey)}</dt>
        <dd><kbd>{shortcut.keys}</kbd></dd>
      </div>
    {/each}
    {#each programs as program, index}
      {@const shortcut = exampleProgramShortcut(index)}
      <div>
        <dt>{program}</dt>
        <dd><kbd>{shortcut.keys}</kbd></dd>
      </div>
    {/each}
    <div>
      <dt>{translate($language, "closeMenusOrDialog")}</dt>
      <dd><kbd>Esc</kbd></dd>
    </div>
  </ListBox>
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
    margin-bottom: 8px;
    color: var(--theme-text-muted);
  }

  .file-picker-location code {
    overflow: hidden;
    color: var(--theme-text);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .file-list {
    display: flex;
    flex-direction: column;
    max-height: min(40vh, 360px);
    overflow-y: auto;
    border: 1px solid var(--theme-control-border);
  }

  .file-entry {
    display: flex;
    justify-content: space-between;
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
    overflow-wrap: anywhere;
  }

  .file-entry-kind {
    flex: none;
    color: var(--theme-text-muted);
  }

  .empty-folder {
    margin: 0;
    color: var(--theme-text-muted);
    text-align: center;
  }
</style>
