<script lang="ts">
  import { onMount } from "svelte";
  import Emulator from "../../../chip8/emulator.ts";
  import { CanvasDisplay } from "../../../chip8/display.ts";
  import { language, translate } from "../../preferences/language.ts";

  let { rom }: { rom: Uint8Array } = $props();
  let canvas: HTMLCanvasElement;
  let runtimeError = $state("");

  const keyboardToChip8Key: Record<string, number> = {
    "1": 0x1,
    "2": 0x2,
    "3": 0x3,
    "4": 0xc,
    q: 0x4,
    w: 0x5,
    e: 0x6,
    r: 0xd,
    a: 0x7,
    s: 0x8,
    d: 0x9,
    f: 0xe,
    z: 0xa,
    x: 0x0,
    c: 0xb,
    v: 0xf,
  };

  onMount(() => {
    const emulator = new Emulator();
    const display = new CanvasDisplay(canvas, false);
    const pressedChip8Keys = new Set<number>();
    let animationFrameId = 0;
    let isRunning = true;
    let lastFrameTime: number | undefined;
    let accumulatedMilliseconds = 0;
    const timerIntervalMilliseconds = 1000 / 60;

    const releaseKeys = () => {
      for (const key of pressedChip8Keys) {
        emulator.setKeyUp(key);
      }
      pressedChip8Keys.clear();
    };

    const keyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      const chip8Key = keyboardToChip8Key[event.key.toLowerCase()];
      if (chip8Key === undefined) {
        return;
      }
      event.preventDefault();
      emulator.setKeyDown(chip8Key);
      pressedChip8Keys.add(chip8Key);
    };

    const keyUp = (event: KeyboardEvent) => {
      const chip8Key = keyboardToChip8Key[event.key.toLowerCase()];
      if (chip8Key === undefined) {
        return;
      }
      emulator.setKeyUp(chip8Key);
      pressedChip8Keys.delete(chip8Key);
    };

    const renderFrame = (timestamp: number) => {
      try {
        if (lastFrameTime !== undefined) {
          accumulatedMilliseconds += Math.min(timestamp - lastFrameTime, 100);
        }
        lastFrameTime = timestamp;
        while (accumulatedMilliseconds >= timerIntervalMilliseconds) {
          for (let instruction = 0; instruction < 10; instruction += 1) {
            emulator.tick();
          }
          emulator.updateTimers();
          accumulatedMilliseconds -= timerIntervalMilliseconds;
        }
        display.write(
          emulator.frameBuffer,
          emulator.framebufferWidth,
          emulator.framebufferHeight,
        );
        display.refresh();
        if (isRunning) {
          animationFrameId = requestAnimationFrame(renderFrame);
        }
      } catch (error) {
        console.error(error);
        runtimeError = error instanceof Error ? error.message : String(error);
        isRunning = false;
        releaseKeys();
      }
    };

    canvas.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    window.addEventListener("blur", releaseKeys);
    canvas.addEventListener("blur", releaseKeys);

    try {
      emulator.load(rom);
      display.resize(1024, 512);
      canvas.focus();
      animationFrameId = requestAnimationFrame(renderFrame);
    } catch (error) {
      console.error(error);
      runtimeError = error instanceof Error ? error.message : String(error);
      isRunning = false;
    }

    return () => {
      isRunning = false;
      cancelAnimationFrame(animationFrameId);
      releaseKeys();
      canvas.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      window.removeEventListener("blur", releaseKeys);
      canvas.removeEventListener("blur", releaseKeys);
    };
  });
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
