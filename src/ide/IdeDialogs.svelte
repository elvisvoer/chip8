<script lang="ts">
  import { programs } from "./utils/programs.ts";
  import { exampleProgramShortcut, shortcuts } from "./utils/shortcuts.ts";
  import Button from "./ui/Button.svelte";
  import Dialog from "./ui/Dialog.svelte";
  import ListBox from "./ui/ListBox.svelte";
  import { language, translate } from "./utils/language.ts";

  let {
    aboutDialog = $bindable(),
    shortcutsDialog = $bindable(),
    openFileDialog = $bindable(),
    selectedFile = $bindable(),
    fileNames,
    fileBusy,
    onOpenFile,
    onCancelOpenFile,
  }: {
    aboutDialog: HTMLDialogElement;
    shortcutsDialog: HTMLDialogElement;
    openFileDialog: HTMLDialogElement;
    selectedFile: string;
    fileNames: string[];
    fileBusy: boolean;
    onOpenFile: () => void;
    onCancelOpenFile: () => void;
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
  {#if fileNames.length}
    <Button
      variant="inverted"
      type="button"
      disabled={fileBusy}
      onclick={onOpenFile}
    >
      {translate($language, "open")}
    </Button>
  {/if}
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
  {#if fileNames.length}
    <label for="saved-files">{translate($language, "savedFiles")}</label>
    <select
      id="saved-files"
      size={Math.min(8, Math.max(2, fileNames.length))}
      bind:value={selectedFile}
      disabled={fileBusy}
      onkeydown={(event) => {
        if (event.key === "Enter" && !fileBusy) {
          event.preventDefault();
          onOpenFile();
        }
      }}
    >
      {#each fileNames as filename (filename)}
        <option value={filename}>{filename}</option>
      {/each}
    </select>
  {:else}
    <p>{translate($language, "noSavedFiles")}</p>
  {/if}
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
  label {
    display: block;
    margin-bottom: 8px;
  }

  select {
    box-sizing: border-box;
    width: 100%;
    color: var(--theme-text);
    background: var(--theme-panel-background);
    border: 1px solid var(--theme-control-border);
  }
</style>
