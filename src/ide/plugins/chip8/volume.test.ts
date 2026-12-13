import { afterEach, expect, it, vi } from "vitest";
import { fs } from "../../../lib/fs/index.ts";
import { initializePlugins } from "../index.ts";
import examples from "./chip8-volume.json";

afterEach(() => {
  vi.unstubAllGlobals();
});

it("initializes the read-only CHIP-8 volume, retries failures, and mounts only once", async () => {
  const fetcher = vi.fn(async (url: string) => new Response(`// ${url}`));
  vi.stubGlobal("fetch", fetcher);
  fetcher.mockRejectedValueOnce(new Error("Asset unavailable"));
  await expect(initializePlugins()).rejects.toThrow("Asset unavailable");
  expect(fs.existsSync("/chip8")).toBe(false);

  fetcher.mockClear();
  await Promise.all([initializePlugins(), initializePlugins()]);
  expect(fetcher).toHaveBeenCalledTimes(Object.keys(examples).length);
  expect(fetcher).toHaveBeenCalledWith(`${import.meta.env.BASE_URL}pong.tc8`);
  expect(fs.readdirSync("/")).toContain("chip8");
  expect(fs.existsSync("/examples")).toBe(false);
  expect(fs.readFileSync("/chip8/pong.tc8", "utf8")).toBe(
    `// ${import.meta.env.BASE_URL}pong.tc8`,
  );
  expect(() => fs.writeFileSync("/chip8/pong.tc8", "changed")).toThrow(
    expect.objectContaining({ code: "EROFS", path: "/chip8/pong.tc8" }),
  );
});
