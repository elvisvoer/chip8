import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EmulatorRequest } from "./emulator-worker.ts";

const mocks = vi.hoisted(() => ({
  load: vi.fn(),
  tick: vi.fn(),
  updateTimers: vi.fn(),
  setKeyDown: vi.fn(),
  setKeyUp: vi.fn(),
}));

vi.mock("../../../chip8/emulator.ts", () => ({
  default: class {
    load = mocks.load;
    tick = mocks.tick;
    updateTimers = mocks.updateTimers;
    setKeyDown = mocks.setKeyDown;
    setKeyUp = mocks.setKeyUp;
    frameBuffer = Uint8Array.of(1, 0);
    framebufferWidth = 2;
    framebufferHeight = 1;
  },
}));

describe("emulator worker", () => {
  let scope: EventTarget & { postMessage: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    vi.resetModules();
    scope = Object.assign(new EventTarget(), { postMessage: vi.fn() });
    vi.stubGlobal("self", scope);
    await import("./emulator-worker.ts");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  function send(request: EmulatorRequest) {
    scope.dispatchEvent(new MessageEvent("message", { data: request }));
  }

  it("runs timed instructions, caps long frame gaps, and handles keys", () => {
    const rom = Uint8Array.of(0x12, 0);
    send({ type: "load", rom });
    send({ type: "keydown", key: 4 });
    send({ type: "frame", timestamp: 0 });
    send({ type: "frame", timestamp: 34 });
    send({ type: "keyup", key: 4 });
    send({ type: "frame", timestamp: 1034 });
    expect(mocks.load).toHaveBeenCalledWith(rom);
    expect(mocks.setKeyDown).toHaveBeenCalledWith(4);
    expect(mocks.setKeyUp).toHaveBeenCalledWith(4);
    expect(mocks.tick).toHaveBeenCalledTimes(80);
    expect(mocks.updateTimers).toHaveBeenCalledTimes(8);
    expect(scope.postMessage).toHaveBeenLastCalledWith({
      type: "frame",
      pixels: Uint8Array.of(1, 0),
      width: 2,
      height: 1,
    });
  });

  it("reports execution errors", () => {
    send({ type: "load", rom: Uint8Array.of(0xff) });
    send({ type: "frame", timestamp: 0 });
    mocks.tick.mockImplementationOnce(() => {
      throw new Error("invalid instruction");
    });
    send({ type: "frame", timestamp: 34 });
    expect(scope.postMessage).toHaveBeenLastCalledWith({
      type: "error",
      message: "invalid instruction",
    });
  });
});
