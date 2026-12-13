<script lang="ts">
  import { language, translate } from "../preferences/language.ts";
  import type { FileEntry } from "./file-storage.ts";

  let {
    fileEntries,
    selectedFile,
    fileBusy,
    onSelectEntry,
    onEnterDirectory,
    onSubmitFile,
  }: {
    fileEntries: FileEntry[];
    selectedFile: string;
    fileBusy: boolean;
    onSelectEntry: (entry: FileEntry) => void;
    onEnterDirectory: (path: string) => void;
    onSubmitFile: () => void;
  } = $props();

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
    onSelectEntry(fileEntries[next]);
  }
</script>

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
                onEnterDirectory(entry.path);
              } else {
                onSelectEntry(entry);
              }
            }}
            onkeydown={(event) => {
              moveFileFocus(event);
              if (event.key === "Enter" && entry.kind === "file" && !fileBusy) {
                event.preventDefault();
                onSelectEntry(entry);
                onSubmitFile();
              }
            }}
            ondblclick={() => {
              if (entry.kind === "file" && !fileBusy) {
                onSelectEntry(entry);
                onSubmitFile();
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

<style>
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
</style>
