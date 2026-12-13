import { CanvasDisplay } from "../../../chip8/display.ts";
import type { EmulatorRequest, EmulatorResponse } from "./emulator-worker.ts";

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
  let worker: Worker | undefined;
  const pressedChip8Keys = new Set<number>();
  let animationFrameId = 0;
  let isRunning = true;

  const send = (request: EmulatorRequest) => {
    try {
      worker?.postMessage(request);
    } catch (error) {
      fail(error);
    }
  };
  const releaseKeys = () => {
    const keys = [...pressedChip8Keys];
    pressedChip8Keys.clear();
    for (const key of keys) {
      if (!isRunning) {
        return;
      }
      send({ type: "keyup", key });
    }
  };
  const keyDown = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    const key = keyboardToChip8Key[event.key.toLowerCase()];
    if (key === undefined) {
      return;
    }
    event.preventDefault();
    pressedChip8Keys.add(key);
    send({ type: "keydown", key });
  };
  const keyUp = (event: KeyboardEvent) => {
    const key = keyboardToChip8Key[event.key.toLowerCase()];
    if (key === undefined) {
      return;
    }
    pressedChip8Keys.delete(key);
    send({ type: "keyup", key });
  };
  const stop = () => {
    if (!isRunning) {
      return;
    }
    isRunning = false;
    cancelAnimationFrame(animationFrameId);
    pressedChip8Keys.clear();
    worker?.terminate();
    canvas.removeEventListener("keydown", keyDown);
    window.removeEventListener("keyup", keyUp);
    window.removeEventListener("blur", releaseKeys);
    canvas.removeEventListener("blur", releaseKeys);
  };
  const fail = (error: unknown) => {
    if (!isRunning) {
      return;
    }
    stop();
    onError(error);
  };
  const renderFrame = (timestamp: number) => {
    if (isRunning) {
      send({ type: "frame", timestamp });
    }
  };

  try {
    const display = new CanvasDisplay(canvas, false);
    worker = new Worker(new URL("./emulator-worker.ts", import.meta.url), {
      type: "module",
    });
    worker.onmessage = (event: MessageEvent<EmulatorResponse>) => {
      if (!isRunning) {
        return;
      }
      try {
        if (event.data.type === "error") {
          fail(new Error(event.data.message));
          return;
        }
        display.write(event.data.pixels, event.data.width, event.data.height);
        display.refresh();
        animationFrameId = requestAnimationFrame(renderFrame);
      } catch (error) {
        fail(error);
      }
    };
    worker.onerror = (event) => {
      event.preventDefault();
      fail(new Error(event.message || "Emulator worker failed."));
    };
    worker.onmessageerror = () => {
      fail(new Error("Could not read the emulator worker response."));
    };

    canvas.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    window.addEventListener("blur", releaseKeys);
    canvas.addEventListener("blur", releaseKeys);
    worker.postMessage({ type: "load", rom } satisfies EmulatorRequest);
    display.resize(1024, 512);
    canvas.focus();
    animationFrameId = requestAnimationFrame(renderFrame);
  } catch (error) {
    fail(error);
  }

  return stop;
}
