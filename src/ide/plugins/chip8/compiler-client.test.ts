import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createCompiler } from "./compiler-client.ts";

class FakeWorker {
  static instances: FakeWorker[] = [];
  onmessage?: (event: MessageEvent<unknown>) => void;
  onerror?: (event: { message: string; preventDefault: () => void }) => void;
  onmessageerror?: () => void;
  postMessage = vi.fn();
  terminate = vi.fn();

  constructor() {
    FakeWorker.instances.push(this);
  }

  respond(data: unknown) {
    this.onmessage?.(new MessageEvent("message", { data }));
  }
}

describe("compiler worker client", () => {
  beforeEach(() => {
    FakeWorker.instances = [];
    vi.stubGlobal("Worker", FakeWorker);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shares a worker and matches each response to its source request", async () => {
    const compile = createCompiler();
    const first = compile("first");
    const second = compile("second");
    const worker = FakeWorker.instances[0];
    expect(FakeWorker.instances).toHaveLength(1);
    expect(worker.postMessage.mock.calls).toEqual([
      [{ id: 1, source: "first" }],
      [{ id: 2, source: "second" }],
    ]);
    worker.respond({ id: 2, error: "invalid source" });
    worker.respond({
      id: 1,
      result: { asm: "CLEAR", rom: Uint8Array.of(0, 0xe0) },
    });
    await expect(second).rejects.toThrow("invalid source");
    await expect(first).resolves.toEqual({
      asm: "CLEAR",
      rom: Uint8Array.of(0, 0xe0),
    });
  });

  it("rejects pending requests on worker failure and retries with a new worker", async () => {
    const compile = createCompiler();
    const first = compile("first");
    const second = compile("second");
    const worker = FakeWorker.instances[0];
    worker.onerror?.({ message: "worker failed", preventDefault: vi.fn() });
    await expect(first).rejects.toThrow("worker failed");
    await expect(second).rejects.toThrow("worker failed");
    expect(worker.terminate).toHaveBeenCalledOnce();
    const retry = compile("retry");
    const replacement = FakeWorker.instances[1];
    replacement.respond({
      id: 3,
      result: { asm: "CLEAR", rom: Uint8Array.of(0, 0xe0) },
    });
    await expect(retry).resolves.toMatchObject({ asm: "CLEAR" });
  });

  it("rejects malformed responses and ignores messages from failed workers", async () => {
    const compile = createCompiler();
    const first = compile("first");
    const worker = FakeWorker.instances[0];
    worker.respond({ id: 1, result: null });
    await expect(first).rejects.toThrow("unexpected compiler response");
    const retry = compile("retry");
    const replacement = FakeWorker.instances[1];
    worker.respond({ id: 1, error: "stale" });
    replacement.respond({
      id: 2,
      result: { asm: "CLEAR", rom: Uint8Array.of(0, 0xe0) },
    });
    await expect(retry).resolves.toMatchObject({ asm: "CLEAR" });
    expect(replacement.terminate).not.toHaveBeenCalled();
  });

  it("rejects all pending requests when posting to the worker fails", async () => {
    const compile = createCompiler();
    const first = compile("first");
    const worker = FakeWorker.instances[0];
    worker.postMessage.mockImplementationOnce(() => {
      throw new Error("could not send source");
    });
    const second = compile("second");
    await expect(first).rejects.toThrow("could not send source");
    await expect(second).rejects.toThrow("could not send source");
    expect(worker.terminate).toHaveBeenCalledOnce();
  });
});
