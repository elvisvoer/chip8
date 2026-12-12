<script lang="ts">
  import EmulatorDisplay from "./EmulatorDisplay.svelte";
  import { romFromHash } from "./utils/run.ts";

  let { rom: providedRom }: { rom?: Uint8Array } = $props();
  let romLoadResult = $derived.by(() => {
    if (providedRom) {
      return { rom: providedRom, error: "" };
    }
    try {
      return { rom: romFromHash(window.location.hash), error: "" };
    } catch (cause) {
      console.error(cause);
      return {
        rom: undefined,
        error: cause instanceof Error ? cause.message : String(cause),
      };
    }
  });
</script>

<svelte:element
  this={providedRom ? "div" : "main"}
  class="emulator-view"
  class:embedded={!!providedRom}
>
  {#if romLoadResult.rom}
    <EmulatorDisplay rom={romLoadResult.rom} />
  {:else}
    <p class="runtime-error" role="alert">{romLoadResult.error}</p>
  {/if}
</svelte:element>

<style>
  .emulator-view {
    display: flex;
    flex: 1;
    height: 100%;
    min-height: 0;
    min-width: 0;
    overflow: auto;
    background: var(--theme-background);
  }

  .emulator-view.embedded {
    background: var(--theme-panel-background);
  }

  .emulator-view :global(.emulator-display) {
    max-width: 1024px;
    margin: auto;
  }

  .emulator-view :global(canvas:focus) {
    outline: none;
  }
</style>
