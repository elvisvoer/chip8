<script lang="ts">
  import type { Snippet } from "svelte";
  import Button from "./Button.svelte";

  let {
    label,
    id,
    open,
    onToggle,
    children,
  }: {
    label: string;
    id: string;
    open: boolean;
    onToggle: () => void;
    children: Snippet;
  } = $props();
</script>

<div class="menu-group">
  <Button
    variant="menu-trigger"
    type="button"
    aria-haspopup="menu"
    aria-expanded={open}
    aria-controls={id}
    onclick={onToggle}
  >
    {label}
  </Button>
  {#if open}
    <div class="menu-dropdown" {id} role="menu">
      {@render children()}
    </div>
  {/if}
</div>
