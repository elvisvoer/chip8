<script lang="ts">
  let {
    content,
    emptyLabel,
  }: { content: unknown; label: string; emptyLabel: string } = $props();

  let rom = $derived.by(() => {
    if (content !== null && !(content instanceof Uint8Array)) {
      throw new Error("Emulator panel content must be a ROM or null.");
    }
    return content;
  });
</script>

{#if rom}
  {#key rom}
    {#await import("../../EmulatorView.svelte") then { default: EmulatorView }}
      <EmulatorView {rom} />
    {:catch error}
      <p class="runtime-error" role="alert">
        {error instanceof Error ? error.message : String(error)}
      </p>
    {/await}
  {/key}
{:else}
  <p class="panel-empty">{emptyLabel}</p>
{/if}

<style>
  .panel-empty {
    margin: 0;
    padding: 12px;
    color: var(--theme-text-muted);
  }
</style>
