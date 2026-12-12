<script lang="ts">
  import type { Snippet } from "svelte";
  import Button from "./Button.svelte";

  let {
    variant,
    label,
    role,
    header,
    children,
    id,
    style,
    hidden = false,
  }: {
    variant: "editor" | "standard";
    label: string;
    role?: "alert";
    header?: { title: string; closeLabel: string; onClose: () => void };
    children: Snippet;
    id?: string;
    style?: string;
    hidden?: boolean;
  } = $props();
</script>

<section data-variant={variant} aria-label={label} {role} {id} {style} {hidden}>
  {#if header}
    <div class="panel-heading">
      <span>{header.title}</span>
      <Button
        variant="panel-close"
        type="button"
        aria-label={header.closeLabel}
        onclick={header.onClose}
      >
        ×
      </Button>
    </div>
  {/if}
  {@render children()}
</section>

<style>
  section {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    background: var(--theme-panel-background);
  }

  section[hidden] {
    display: none;
  }

  section[data-variant="standard"] {
    overflow: auto;
    border-left: 1px solid var(--theme-border);
    border-top: 1px solid var(--theme-border);
  }

  .panel-heading {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    padding: 8px 12px;
    color: var(--theme-accent-bright);
    background: var(--theme-panel-background);
    border-bottom: 1px solid var(--theme-border);
    font-size: 0.85rem;
  }

  .panel-heading span {
    user-select: none;
  }
</style>
