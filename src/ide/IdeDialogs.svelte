<script lang="ts">
  import { programs } from "./utils/tinyc8.ts";
  import { exampleProgramShortcut, shortcuts } from "./utils/shortcuts.ts";
  import Button from "./ui/Button.svelte";
  import Dialog from "./ui/Dialog.svelte";
  import ListBox from "./ui/ListBox.svelte";

  let {
    aboutDialog = $bindable(),
    shortcutsDialog = $bindable(),
  }: {
    aboutDialog: HTMLDialogElement;
    shortcutsDialog: HTMLDialogElement;
  } = $props();
</script>

<Dialog
  className="about-dialog"
  labelledBy="about-dialog-title"
  bind:element={aboutDialog}
>
  <div>
    <h2 id="about-dialog-title">TinyC8 IDE</h2>
    <div class="dialog-actions">
      <Button
        variant="inverted"
        type="button"
        onclick={() => aboutDialog.close()}
      >
        Close
      </Button>
    </div>
  </div>
</Dialog>

<Dialog
  className="shortcuts-dialog"
  labelledBy="shortcuts-dialog-title"
  bind:element={shortcutsDialog}
>
  <h2 id="shortcuts-dialog-title">Keyboard Shortcuts</h2>
  <ListBox>
    {#each Object.values(shortcuts) as shortcut}
      <div>
        <dt>{shortcut.label}</dt>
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
      <dt>Close menus or this dialog</dt>
      <dd><kbd>Esc</kbd></dd>
    </div>
  </ListBox>
  <div class="dialog-actions">
    <Button
      variant="inverted"
      type="button"
      onclick={() => shortcutsDialog.close()}
    >
      Close
    </Button>
  </div>
</Dialog>
