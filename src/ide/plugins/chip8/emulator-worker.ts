/// <reference lib="webworker" />

import Emulator from "../../../chip8/emulator.ts";

declare const self: DedicatedWorkerGlobalScope;

export type EmulatorRequest =
  | { type: "load"; rom: Uint8Array }
  | { type: "frame"; timestamp: number }
  | { type: "keydown"; key: number }
  | { type: "keyup"; key: number };

export type EmulatorResponse =
  | { type: "frame"; pixels: Uint8Array; width: number; height: number }
  | { type: "error"; message: string };

let emulator: Emulator | undefined;
let lastFrameTime: number | undefined;
let accumulatedMilliseconds = 0;
const timerIntervalMilliseconds = 1000 / 60;

self.addEventListener("message", (event: MessageEvent<EmulatorRequest>) => {
  try {
    const request = event.data;
    if (request.type === "load") {
      emulator = new Emulator();
      emulator.load(request.rom);
      lastFrameTime = undefined;
      accumulatedMilliseconds = 0;
      return;
    }
    if (!emulator) {
      throw new Error("Emulator is not loaded.");
    }
    if (request.type === "keydown") {
      emulator.setKeyDown(request.key);
    } else if (request.type === "keyup") {
      emulator.setKeyUp(request.key);
    } else {
      if (lastFrameTime !== undefined) {
        accumulatedMilliseconds += Math.min(
          request.timestamp - lastFrameTime,
          100,
        );
      }
      lastFrameTime = request.timestamp;
      while (accumulatedMilliseconds >= timerIntervalMilliseconds) {
        for (let instruction = 0; instruction < 10; instruction += 1) {
          emulator.tick();
        }
        emulator.updateTimers();
        accumulatedMilliseconds -= timerIntervalMilliseconds;
      }
      self.postMessage({
        type: "frame",
        pixels: emulator.frameBuffer,
        width: emulator.framebufferWidth,
        height: emulator.framebufferHeight,
      } satisfies EmulatorResponse);
    }
  } catch (error) {
    emulator = undefined;
    self.postMessage({
      type: "error",
      message: error instanceof Error ? error.message : String(error),
    } satisfies EmulatorResponse);
  }
});
