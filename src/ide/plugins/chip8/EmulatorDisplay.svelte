<script lang="ts">
  import { onMount } from "svelte";
  import { startEmulatorSession } from "./emulator-session.ts";
  import { language, translate } from "../../preferences/language.ts";

  let { rom }: { rom: Uint8Array } = $props();
  let canvas: HTMLCanvasElement;
  let runtimeError = $state("");

  onMount(() =>
    startEmulatorSession(canvas, rom, (error) => {
      console.error(error);
      runtimeError = error instanceof Error ? error.message : String(error);
    }),
  );
</script>

<div class="emulator-display">
  <canvas
    bind:this={canvas}
    tabindex="0"
    aria-label={translate($language, "chip8Display")}
  ></canvas>
  {#if runtimeError}
    <div class="runtime-error" role="alert">
      {translate($language, "emulatorError")}
      {runtimeError}
    </div>
  {/if}
  <p>{translate($language, "clickDisplay")}</p>
  <pre class="key-mapping">___________________
| CHIP-8 |   PC   |
‾‾‾‾‾‾‾‾‾|‾‾‾‾‾‾‾‾‾
 1 2 3 C | 1 2 3 4
 4 5 6 D | q w e r
 7 8 9 E | a s d f
 A 0 B F | z x c v</pre>
</div>

<style>
  .emulator-display {
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 100%;
    max-height: 100%;
  }

  .emulator-display canvas {
    display: block;
    flex: 0 1 auto;
    min-height: 64px;
    max-width: 100%;
    max-height: 100%;
    width: auto;
    height: auto;
    background: var(--theme-display-background);
    image-rendering: pixelated;
    object-fit: contain;
  }

  .emulator-display p {
    margin: 8px 12px;
    color: var(--theme-text-muted);
    font-size: 0.78rem;
    text-align: center;
  }

  .key-mapping {
    margin: 0 12px 12px;
    color: var(--theme-key-mapping);
    font-family: monospace;
    font-size: 1rem;
    text-align: center;
  }
</style>
