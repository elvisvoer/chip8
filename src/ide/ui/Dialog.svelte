<script lang="ts">
  import type { Snippet } from "svelte";

  let {
    element = $bindable(),
    className,
    labelledBy,
    children,
  }: {
    element?: HTMLDialogElement;
    className: string;
    labelledBy: string;
    children: Snippet;
  } = $props();
</script>

<dialog class={className} aria-labelledby={labelledBy} bind:this={element}>
  {@render children()}
</dialog>

<style>
  dialog {
    width: min(420px, calc(100vw - 48px));
    padding: 20px;
    color: var(--theme-text);
    background: var(--theme-panel-background);
    border: 1px solid var(--theme-border);
    border-radius: 6px;
  }

  dialog::backdrop {
    background: var(--theme-dialog-backdrop);
  }

  dialog :global(h2) {
    margin: 0 0 18px;
    color: var(--theme-accent-bright);
    font-size: 1.1rem;
  }

  dialog:global(.about-dialog) {
    width: min(320px, calc(100vw - 48px));
  }

  dialog:global(.shortcuts-dialog) :global(dl) {
    margin: 0;
  }

  dialog:global(.shortcuts-dialog) :global(dl div) {
    display: flex;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 4px 16px;
    padding: 4px 0;
  }

  dialog:global(.shortcuts-dialog) :global(dd) {
    margin: 0;
    color: var(--theme-text-muted);
  }

  dialog:global(.shortcuts-dialog) :global(kbd) {
    font: inherit;
  }

  dialog:global(.open-dialog) :global(label) {
    display: block;
    margin-bottom: 6px;
    color: var(--theme-status);
    font-size: 0.9rem;
  }

  dialog:global(.open-dialog) :global(select) {
    box-sizing: border-box;
    width: 100%;
    padding: 8px;
    color: inherit;
    background: var(--theme-background);
    border: 1px solid var(--theme-control-border);
    border-radius: 4px;
  }

  dialog :global(.dialog-actions) {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 20px;
  }
</style>
