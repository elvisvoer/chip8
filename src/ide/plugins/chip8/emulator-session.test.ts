import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startEmulatorSession } from "./emulator-session.ts";
import type { EmulatorResponse } from "./emulator-worker.ts";

const mocks = vi.hoisted(() => ({
  resize: vi.fn(),
  write: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("../../../chip8/display.ts", () => ({
  CanvasDisplay: class {
    resize = mocks.resize;
    write = mocks.write;
    refresh = mocks.refresh;
  },
}));

class FakeWorker {
  static instances: FakeWorker[] = [];
  onmessage?: (event: MessageEvent<EmulatorResponse>) => void;
  onerror?: (event: ErrorEvent) => void;
  onmessageerror?: () => void;
  postMessage = vi.fn();
  terminate = vi.fn();

  constructor() {
    FakeWorker.instances.push(this);
  }

  respond(data: EmulatorResponse) {
    this.onmessage?.(new MessageEvent("message", { data }));
  }
}

function keyboardEvent(type: string, key: string, ctrlKey = false) {
  return Object.assign(new Event(type, { cancelable: true }), {
    key,
    ctrlKey,
    metaKey: false,
    altKey: false,
  });
}

describe("emulator session", () => {
  const frames: FrameRequestCallback[] = [];
  const cancelFrame = vi.fn();
  let canvas: HTMLCanvasElement;
  let windowTarget: EventTarget;

  beforeEach(() => {
    frames.length = 0;
    FakeWorker.instances = [];
    canvas = Object.assign(new EventTarget(), {
      focus: vi.fn(),
    }) as unknown as HTMLCanvasElement;
    windowTarget = new EventTarget();
    vi.stubGlobal("window", windowTarget);
    vi.stubGlobal("Worker", FakeWorker);
    vi.stubGlobal(
      "requestAnimationFrame",
      vi.fn((callback: FrameRequestCallback) => frames.push(callback)),
    );
    vi.stubGlobal("cancelAnimationFrame", cancelFrame);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  it("forwards keys, releases them on blur, and terminates the worker on cleanup", () => {
    const rom = Uint8Array.of(0x12, 0x00);
    const stop = startEmulatorSession(canvas, rom, vi.fn());
    const worker = FakeWorker.instances[0];
    expect(worker.postMessage).toHaveBeenCalledWith({ type: "load", rom });
    expect(canvas.focus).toHaveBeenCalledOnce();

    const key = keyboardEvent("keydown", "Q");
    canvas.dispatchEvent(key);
    expect(key.defaultPrevented).toBe(true);
    canvas.dispatchEvent(keyboardEvent("keydown", "w", true));
    windowTarget.dispatchEvent(new Event("blur"));
    canvas.dispatchEvent(keyboardEvent("keydown", "w"));
    canvas.dispatchEvent(new Event("blur"));
    canvas.dispatchEvent(keyboardEvent("keydown", "x"));
    windowTarget.dispatchEvent(keyboardEvent("keyup", "x"));
    canvas.dispatchEvent(keyboardEvent("keydown", "v"));
    stop();
    expect(worker.postMessage.mock.calls.slice(1)).toEqual([
      [{ type: "keydown", key: 0x4 }],
      [{ type: "keyup", key: 0x4 }],
      [{ type: "keydown", key: 0x5 }],
      [{ type: "keyup", key: 0x5 }],
      [{ type: "keydown", key: 0x0 }],
      [{ type: "keyup", key: 0x0 }],
      [{ type: "keydown", key: 0xf }],
    ]);
    expect(cancelFrame).toHaveBeenCalledWith(1);
    expect(worker.terminate).toHaveBeenCalledOnce();

    canvas.dispatchEvent(keyboardEvent("keydown", "q"));
    windowTarget.dispatchEvent(keyboardEvent("keyup", "q"));
    expect(worker.postMessage).toHaveBeenCalledTimes(8);
  });

  it("requests one worker frame at a time and renders the response", () => {
    const stop = startEmulatorSession(canvas, Uint8Array.of(0x12, 0), vi.fn());
    const worker = FakeWorker.instances[0];
    frames[0](34);
    expect(worker.postMessage).toHaveBeenLastCalledWith({
      type: "frame",
      timestamp: 34,
    });
    expect(frames).toHaveLength(1);
    const pixels = Uint8Array.of(1, 0);
    worker.respond({ type: "frame", pixels, width: 2, height: 1 });
    expect(mocks.write).toHaveBeenCalledWith(pixels, 2, 1);
    expect(mocks.refresh).toHaveBeenCalledOnce();
    expect(frames).toHaveLength(2);
    stop();
    worker.respond({ type: "frame", pixels, width: 2, height: 1 });
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it("reports worker errors, releases keys, and stops scheduling frames", () => {
    const onError = vi.fn();
    const stop = startEmulatorSession(canvas, Uint8Array.of(0xff), onError);
    const worker = FakeWorker.instances[0];
    canvas.dispatchEvent(keyboardEvent("keydown", "q"));
    worker.respond({ type: "error", message: "invalid instruction" });
    expect(onError).toHaveBeenCalledWith(new Error("invalid instruction"));
    expect(worker.terminate).toHaveBeenCalledOnce();
    expect(frames).toHaveLength(1);
    stop();
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it("reports worker startup failures", () => {
    const error = new Error("worker unavailable");
    vi.stubGlobal(
      "Worker",
      class {
        constructor() {
          throw error;
        }
      },
    );
    const onError = vi.fn();
    const stop = startEmulatorSession(canvas, Uint8Array.of(0xff), onError);
    expect(onError).toHaveBeenCalledWith(error);
    expect(frames).toHaveLength(0);
    stop();
  });

  it("reports messaging failures and removes input listeners", () => {
    const onError = vi.fn();
    startEmulatorSession(canvas, Uint8Array.of(0xff), onError);
    const worker = FakeWorker.instances[0];
    worker.postMessage.mockImplementationOnce(() => {
      throw new Error("could not send key");
    });
    canvas.dispatchEvent(keyboardEvent("keydown", "q"));
    expect(onError).toHaveBeenCalledWith(new Error("could not send key"));
    expect(worker.terminate).toHaveBeenCalledOnce();
    canvas.dispatchEvent(keyboardEvent("keydown", "q"));
    expect(worker.postMessage).toHaveBeenCalledTimes(2);
  });
});
