<script lang="ts">
  import EmulatorDisplay from "./EmulatorDisplay.svelte";
  import { romFromHash } from "./utils/run.ts";

  let { rom: providedRom }: { rom?: Uint8Array } = $props();
  let result = $derived.by(() => {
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

<svelte:element this={providedRom ? "div" : "main"} class="standalone-display">
  {#if result.rom}
    <EmulatorDisplay rom={result.rom} />
  {:else}
    <p class="runtime-error" role="alert">{result.error}</p>
  {/if}
</svelte:element>
