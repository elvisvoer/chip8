<script lang="ts">
  import Button from "./ui/Button.svelte";
  import Dialog from "./ui/Dialog.svelte";
  import { language, translate } from "./preferences/language.ts";

  let { element = $bindable() }: { element: HTMLDialogElement } = $props();
</script>

{#snippet footer()}
  <Button variant="inverted" type="button" onclick={() => element.close()}>
    {translate($language, "close")}
  </Button>
{/snippet}

<Dialog
  className="about-dialog"
  size="compact"
  labelledBy="about-dialog-title"
  title="TinyC8 IDE"
  {footer}
  bind:element
/>
