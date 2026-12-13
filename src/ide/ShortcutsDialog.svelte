<script lang="ts">
  import Button from "./ui/Button.svelte";
  import DefinitionList from "./ui/DefinitionList.svelte";
  import Dialog from "./ui/Dialog.svelte";
  import { language, translate } from "./preferences/language.ts";
  import { shortcutAvailable, shortcuts } from "./shortcuts.ts";
  import type { PluginCommand } from "./plugins/types.ts";

  let {
    element = $bindable(),
    pluginCommands,
    showRun,
  }: {
    element: HTMLDialogElement;
    pluginCommands: PluginCommand[];
    showRun: boolean;
  } = $props();
  let activePluginCommands = $derived(
    new Set(pluginCommands.map((command) => command.id)),
  );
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
    {#each Object.entries(shortcuts) as [name, shortcut]}
      {#if shortcutAvailable(name, activePluginCommands, showRun)}
        <div>
          <dt>{translate($language, shortcut.labelKey)}</dt>
          <dd><kbd>{shortcut.keys}</kbd></dd>
        </div>
      {/if}
    {/each}
    <div>
      <dt>{translate($language, "closeMenusOrDialog")}</dt>
      <dd><kbd>Esc</kbd></dd>
    </div>
  </DefinitionList>
</Dialog>
