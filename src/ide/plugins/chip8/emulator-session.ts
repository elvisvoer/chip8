import Emulator from "../../../chip8/emulator.ts";
import { CanvasDisplay } from "../../../chip8/display.ts";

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

export function startEmulatorSession(
  canvas: HTMLCanvasElement,
  rom: Uint8Array,
  onError: (error: unknown) => void,
): () => void {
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
      onError(error);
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
    onError(error);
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
}
