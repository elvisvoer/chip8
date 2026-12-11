<script lang="ts">
  import EmulatorDisplay from "./EmulatorDisplay.svelte";
  import { romFromHash } from "./run.ts";

  let rom: Uint8Array | undefined;
  let error = "";
  try {
    rom = romFromHash(window.location.hash);
  } catch (cause) {
    console.error(cause);
    error = cause instanceof Error ? cause.message : String(cause);
  }
</script>

<main class="standalone-display">
  {#if rom}
    <EmulatorDisplay {rom} showInstructions={false} />
  {:else}
    <p class="runtime-error" role="alert">{error}</p>
  {/if}
</main>
