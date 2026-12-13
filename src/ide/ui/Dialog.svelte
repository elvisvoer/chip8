<script lang="ts">
  import type { Snippet } from "svelte";

  let {
    element = $bindable(),
    className,
    size = "default",
    labelledBy,
    title,
    children,
    footer,
  }: {
    element?: HTMLDialogElement;
    className: string;
    size?: "default" | "compact";
    labelledBy: string;
    title: string;
    children?: Snippet;
    footer?: Snippet;
  } = $props();
</script>

<dialog
  class={className}
  data-size={size}
  aria-labelledby={labelledBy}
  bind:this={element}
>
  <header class="dialog-header">
    <h2 id={labelledBy}>{title}</h2>
  </header>
  {#if children}
    <div class="dialog-body">
      {@render children()}
    </div>
  {/if}
  {#if footer}
    <footer class="dialog-footer">
      {@render footer()}
    </footer>
  {/if}
</dialog>

<style>
  dialog {
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    width: min(640px, calc(100vw - 48px));
    max-height: min(80vh, calc(100vh - 48px));
    max-height: min(80dvh, calc(100dvh - 48px));
    overflow: hidden;
    padding: 20px;
    color: var(--theme-text);
    background: var(--theme-panel-background);
    border: 1px solid var(--theme-border);
    border-radius: 6px;
  }

  dialog:not([open]) {
    display: none;
  }

  dialog::backdrop {
    background: var(--theme-dialog-backdrop);
  }

  .dialog-header h2 {
    margin: 0;
    color: var(--theme-accent-bright);
    font-size: 1.1rem;
  }

  .dialog-header {
    flex: none;
  }

  .dialog-body {
    flex: 1 1 auto;
    min-height: 0;
    margin-top: 18px;
    padding-inline-end: 16px;
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  .dialog-footer {
    display: flex;
    flex: none;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 20px;
  }

  dialog[data-size="compact"] {
    width: min(320px, calc(100vw - 48px));
  }
</style>
