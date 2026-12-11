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
