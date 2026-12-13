<script lang="ts">
  import type { Snippet } from "svelte";

  let { children }: { children: Snippet } = $props();
</script>

<dl>
  {@render children()}
</dl>

<style>
  dl {
    margin: 0;
  }

  dl :global(div) {
    display: flex;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 4px 16px;
    padding: 4px 0;
  }

  dl :global(dd) {
    margin: 0;
    color: var(--theme-text-muted);
  }

  dl :global(kbd) {
    font: inherit;
  }
</style>
