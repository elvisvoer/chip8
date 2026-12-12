<script lang="ts">
  import type { Snippet } from "svelte";
  import Button from "./Button.svelte";

  let {
    label,
    id,
    open,
    onToggle,
    onHover,
    children,
  }: {
    label: string;
    id: string;
    open: boolean;
    onToggle: () => void;
    onHover: (event: PointerEvent) => void;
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
    onpointerenter={onHover}
  >
    {label}
  </Button>
  {#if open}
    <div class="menu-dropdown" {id} role="menu">
      {@render children()}
    </div>
  {/if}
</div>

<style>
  .menu-group {
    position: relative;
    display: flex;
  }

  .menu-dropdown,
  .menu-dropdown :global(.submenu-dropdown) {
    position: absolute;
    min-width: 190px;
    width: max-content;
    background: var(--theme-panel-background);
    border: 1px solid var(--theme-border);
  }

  .menu-dropdown {
    top: 100%;
    left: 0;
    box-shadow: 0 8px 20px var(--theme-shadow);
  }

  .menu-dropdown :global(.submenu-dropdown) {
    top: 0;
    left: calc(100% - 4px);
    box-shadow: 8px 8px 20px var(--theme-shadow);
  }

  .menu-dropdown :global(.submenu-menu-group) {
    position: relative;
  }

  @media (max-width: 900px) {
    .menu-dropdown :global(.submenu-dropdown) {
      position: static;
      min-width: 0;
      width: auto;
      margin-left: 12px;
      box-shadow: none;
    }
  }
</style>
