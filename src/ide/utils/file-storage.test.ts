import { afterEach, expect, it, vi } from "vitest";
import { saveFile } from "./file-storage.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

it("aborts an unfinished write and preserves the original error", async () => {
  const error = new Error("Write failed");
  const writable = {
    write: vi.fn().mockRejectedValue(error),
    close: vi.fn(),
    abort: vi.fn().mockResolvedValue(undefined),
  };
  const file: FileSystemFileHandle = {
    kind: "file",
    name: "test.tc8",
    getFile: vi.fn(),
    isSameEntry: vi.fn(),
    createWritable: vi.fn().mockResolvedValue(writable),
  };
  vi.stubGlobal("navigator", {
    storage: { getDirectory: vi.fn() },
    locks: {
      request: (_name: string, operation: () => Promise<void>) => operation(),
    },
  });

  await expect(saveFile(file, "contents")).rejects.toBe(error);
  expect(writable.abort).toHaveBeenCalledOnce();
  expect(writable.close).not.toHaveBeenCalled();
});
