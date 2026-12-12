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
  }: {
    aboutDialog: HTMLDialogElement;
    shortcutsDialog: HTMLDialogElement;
  } = $props();

  function shortcutLabel(key: string): string {
    const labels: Record<string, Parameters<typeof translate>[1]> = {
      examples: "examples",
      preferences: "preferences",
      theme: "theme",
      "theme-system": "system",
      "theme-dark": "dark",
      "theme-light": "light",
      language: "language",
      "language-en": "english",
      "language-ro": "romanian",
      comment: "comment",
      run: "run",
      "run-tab": "runInNewTab",
      "view-emulator": "emulator",
      "view-errors": "errors",
      "keyboard-shortcuts": "keyboardShortcuts",
      about: "about",
    };
    return labels[key] ? translate($language, labels[key]) : key;
  }
</script>

{#snippet aboutFooter()}
  <div class="dialog-actions">
    <Button
      variant="inverted"
      type="button"
      onclick={() => aboutDialog.close()}
    >
      {translate($language, "close")}
    </Button>
  </div>
{/snippet}

{#snippet shortcutsFooter()}
  <div class="dialog-actions">
    <Button
      variant="inverted"
      type="button"
      onclick={() => shortcutsDialog.close()}
    >
      {translate($language, "close")}
    </Button>
  </div>
{/snippet}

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
    {#each Object.entries(shortcuts) as [key, shortcut]}
      <div>
        <dt>{shortcutLabel(key)}</dt>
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
