<script lang="ts">
  import Button from "./ui/Button.svelte";
  import DefinitionList from "./ui/DefinitionList.svelte";
  import Dialog from "./ui/Dialog.svelte";
  import { language, translate } from "./preferences/language.ts";
  import { shortcuts } from "./shortcuts.ts";

  let { element = $bindable() }: { element: HTMLDialogElement } = $props();
</script>

{#snippet footer()}
  <Button variant="inverted" type="button" onclick={() => element.close()}>
    {translate($language, "close")}
  </Button>
{/snippet}

<Dialog
  className="shortcuts-dialog"
  labelledBy="shortcuts-dialog-title"
  title={translate($language, "keyboardShortcuts")}
  {footer}
  bind:element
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
