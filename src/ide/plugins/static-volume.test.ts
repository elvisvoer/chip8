import { afterEach, expect, it, vi } from "vitest";
import { fs } from "../../lib/fs/index.ts";
import { mountStaticVolume } from "./static-volume.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

it.each([{}, { "static-fs": false }])(
  "does not load or mount a volume without permission",
  async (permissions) => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    const manifest = {
      name: "disabled",
      version: "1.0.0",
      description: "Test",
      permissions,
    };
    await mountStaticVolume(manifest, {
      "./disabled/disabled-volume.json": { "/example.tc8": "example.tc8" },
    });
    expect(fetcher).not.toHaveBeenCalled();
    expect(fs.existsSync("/disabled")).toBe(false);
  },
);

it("rejects missing and malformed files, then mounts a different plugin's volume", async () => {
  const manifest = {
    name: "other",
    version: "1.0.0",
    description: "Test",
    permissions: { "static-fs": true },
  };
  const file = "./other/other-volume.json";
  await expect(mountStaticVolume(manifest, {})).rejects.toThrow(
    "Missing static volume file",
  );
  await expect(mountStaticVolume(manifest, { [file]: [] })).rejects.toThrow(
    "Invalid static volume file",
  );
  await expect(
    mountStaticVolume(manifest, { [file]: { "/example.tc8": 42 } }),
  ).rejects.toThrow("Invalid static asset URL");

  const fetcher = vi.fn(async (url: string) => new Response(`// ${url}`));
  vi.stubGlobal("fetch", fetcher);
  await mountStaticVolume(manifest, {
    [file]: { "/example.tc8": "example.tc8" },
  });
  expect(fetcher).toHaveBeenCalledWith(
    `${import.meta.env.BASE_URL}example.tc8`,
  );
  expect(fs.readFileSync("/other/example.tc8", "utf8")).toBe(
    `// ${import.meta.env.BASE_URL}example.tc8`,
  );
  expect(() => fs.writeFileSync("/other/example.tc8", "changed")).toThrow(
    expect.objectContaining({ code: "EROFS", path: "/other/example.tc8" }),
  );
});
