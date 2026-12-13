import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startEmulatorSession } from "./emulator-session.ts";

const mocks = vi.hoisted(() => ({
  load: vi.fn(),
  tick: vi.fn(),
  updateTimers: vi.fn(),
  setKeyDown: vi.fn(),
  setKeyUp: vi.fn(),
  resize: vi.fn(),
  write: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("../../../chip8/emulator.ts", () => ({
  default: class {
    load = mocks.load;
    tick = mocks.tick;
    updateTimers = mocks.updateTimers;
    setKeyDown = mocks.setKeyDown;
    setKeyUp = mocks.setKeyUp;
    frameBuffer = new Uint8Array(64 * 32);
    framebufferWidth = 64;
    framebufferHeight = 32;
  },
}));

vi.mock("../../../chip8/display.ts", () => ({
  CanvasDisplay: class {
    resize = mocks.resize;
    write = mocks.write;
    refresh = mocks.refresh;
  },
}));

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
    // The mocked display only needs a focusable event target.
    canvas = Object.assign(new EventTarget(), {
      focus: vi.fn(),
    }) as unknown as HTMLCanvasElement;
    windowTarget = new EventTarget();
    vi.stubGlobal("window", windowTarget);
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

  it("releases keys on blur and cleanup, and removes listeners", () => {
    const rom = Uint8Array.of(0x12, 0x00);
    const stop = startEmulatorSession(canvas, rom, vi.fn());
    expect(mocks.load).toHaveBeenCalledWith(rom);
    expect(canvas.focus).toHaveBeenCalledOnce();

    const key = keyboardEvent("keydown", "Q");
    canvas.dispatchEvent(key);
    expect(key.defaultPrevented).toBe(true);
    expect(mocks.setKeyDown).toHaveBeenCalledWith(0x4);
    canvas.dispatchEvent(keyboardEvent("keydown", "w", true));
    expect(mocks.setKeyDown).toHaveBeenCalledOnce();

    windowTarget.dispatchEvent(new Event("blur"));
    expect(mocks.setKeyUp).toHaveBeenCalledWith(0x4);
    canvas.dispatchEvent(keyboardEvent("keydown", "w"));
    canvas.dispatchEvent(new Event("blur"));
    canvas.dispatchEvent(keyboardEvent("keydown", "x"));
    windowTarget.dispatchEvent(keyboardEvent("keyup", "x"));
    canvas.dispatchEvent(keyboardEvent("keydown", "v"));
    stop();
    expect(mocks.setKeyUp.mock.calls).toEqual([[0x4], [0x5], [0x0], [0xf]]);
    expect(cancelFrame).toHaveBeenCalledWith(1);

    canvas.dispatchEvent(keyboardEvent("keydown", "q"));
    windowTarget.dispatchEvent(keyboardEvent("keyup", "q"));
    windowTarget.dispatchEvent(new Event("blur"));
    expect(mocks.setKeyDown).toHaveBeenCalledTimes(4);
    expect(mocks.setKeyUp).toHaveBeenCalledTimes(4);
  });

  it("runs timed instructions and caps long frame gaps", () => {
    const stop = startEmulatorSession(canvas, Uint8Array.of(0x12, 0), vi.fn());
    frames[0](0);
    frames[1](34);
    expect(mocks.tick).toHaveBeenCalledTimes(20);
    expect(mocks.updateTimers).toHaveBeenCalledTimes(2);
    frames[2](1034);
    expect(mocks.tick).toHaveBeenCalledTimes(80);
    expect(mocks.updateTimers).toHaveBeenCalledTimes(8);
    expect(mocks.refresh).toHaveBeenCalledTimes(3);
    stop();
    expect(cancelFrame).toHaveBeenCalledWith(4);
  });

  it("reports runtime errors, releases keys, and stops scheduling frames", () => {
    const error = new Error("invalid instruction");
    const onError = vi.fn();
    const stop = startEmulatorSession(
      canvas,
      Uint8Array.of(0xff, 0xff),
      onError,
    );
    canvas.dispatchEvent(keyboardEvent("keydown", "q"));
    frames[0](0);
    mocks.tick.mockImplementationOnce(() => {
      throw error;
    });
    frames[1](34);
    expect(onError).toHaveBeenCalledWith(error);
    expect(mocks.setKeyUp).toHaveBeenCalledWith(0x4);
    expect(frames).toHaveLength(2);
    stop();
  });

  it("reports load errors and still removes listeners on cleanup", () => {
    const error = new Error("invalid ROM");
    const onError = vi.fn();
    mocks.load.mockImplementationOnce(() => {
      throw error;
    });
    const stop = startEmulatorSession(canvas, Uint8Array.of(0xff), onError);
    expect(onError).toHaveBeenCalledWith(error);
    expect(frames).toHaveLength(0);
    stop();
    canvas.dispatchEvent(keyboardEvent("keydown", "q"));
    expect(mocks.setKeyDown).not.toHaveBeenCalled();
  });
});
