<script lang="ts">
  let {
    content,
    label,
    emptyLabel,
  }: { content: unknown; label: string; emptyLabel: string } = $props();
  let output = $derived.by(() => {
    if (typeof content !== "string") {
      throw new Error("JavaScript console content must be a string.");
    }
    return content;
  });
</script>

{#if output}
  <pre
    class="console-output"
    aria-label={label}
    aria-live="polite">{output}</pre>
{:else}
  <p class="panel-empty">{emptyLabel}</p>
{/if}

<style>
  .console-output {
    margin: 0;
    padding: 12px;
    color: var(--theme-syntax-text);
    font-family: monospace;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .panel-empty {
    margin: 0;
    padding: 12px;
    color: var(--theme-text-muted);
  }
</style>
