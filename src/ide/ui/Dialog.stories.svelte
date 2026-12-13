<script module lang="ts">
  import { defineMeta } from "@storybook/svelte";
  import Dialog from "./Dialog.svelte";
  import Button from "./Button.svelte";

  const { Story } = defineMeta({
    title: "IDE UI/Dialog",
    component: Dialog,
  });
</script>

<script lang="ts">
  let dialog: HTMLDialogElement;
</script>

<Story name="Scrollable" asChild>
  <Button type="button" variant="inverted" onclick={() => dialog.showModal()}>
    Open dialog
  </Button>
  <Dialog
    className="shortcuts-dialog"
    labelledBy="storybook-dialog-title"
    title="Keyboard Shortcuts"
    bind:element={dialog}
  >
    {#snippet footer()}
      <Button type="button" variant="inverted" onclick={() => dialog.close()}>
        Close
      </Button>
    {/snippet}
    {#each Array.from({ length: 30 }, (_, index) => index + 1) as index}
      <p>Shortcut {index}</p>
    {/each}
  </Dialog>
</Story>

<Story name="Compact" asChild>
  <Button type="button" variant="inverted" onclick={() => dialog.showModal()}>
    Open compact dialog
  </Button>
  <Dialog
    className="compact-story-dialog"
    size="compact"
    labelledBy="storybook-compact-dialog-title"
    title="Compact dialog"
    bind:element={dialog}
  >
    {#snippet footer()}
      <Button type="button" variant="inverted" onclick={() => dialog.close()}>
        Close
      </Button>
    {/snippet}
  </Dialog>
</Story>
