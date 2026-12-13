<script lang="ts">
  import { highlightAssembly } from "./assembly-highlight.ts";

  let {
    content,
    label,
    emptyLabel,
  }: { content: unknown; label: string; emptyLabel: string } = $props();
  let assemblySource = $derived.by(() => {
    if (typeof content !== "string") {
      throw new Error("Assembly panel content must be a string.");
    }
    return content;
  });
  let highlighted = $derived(highlightAssembly(assemblySource));
</script>

{#if assemblySource}
  <pre
    class="assembly-output"
    aria-label={label}>{#each highlighted as token}<span
        class={token.kind ? `syntax-${token.kind}` : undefined}
        >{token.text}</span
      >{/each}</pre>
{:else}
  <p class="panel-empty">{emptyLabel}</p>
{/if}

<style>
  .assembly-output {
    margin: 0;
    padding: 12px;
    color: var(--theme-syntax-text);
    font-family: monospace;
    white-space: pre;
  }

  .assembly-output :global(.syntax-opcode),
  .assembly-output :global(.syntax-register) {
    color: var(--theme-syntax-register);
  }

  .assembly-output :global(.syntax-keyword) {
    color: var(--theme-syntax-keyword);
  }

  .assembly-output :global(.syntax-number) {
    color: var(--theme-syntax-number);
  }

  .assembly-output :global(.syntax-operator) {
    color: var(--theme-syntax-operator);
  }

  .panel-empty {
    margin: 0;
    padding: 12px;
    color: var(--theme-text-muted);
  }
</style>
