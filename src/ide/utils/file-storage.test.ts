import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fs } from "../../lib/fs/index.ts";
import {
  createDirectory,
  listFiles,
  mountExamples,
  mountHome,
  openFile,
  saveNewFile,
  saveFile,
} from "./file-storage.ts";

beforeEach(async () => {
  await mountHome();
  for (const name of await fs.promises.readdir("/home")) {
    if (typeof name !== "string") {
      throw new TypeError("Expected a filename");
    }
    await fs.promises.rm(`/home/${name}`, { recursive: true, force: true });
  }
  fs.rmSync("/workspace", { recursive: true, force: true });
});

describe("editor file storage", () => {
  it("creates and opens files through the persistent filesystem", async () => {
    const path = await saveNewFile("program.tc8", "LD V0, 1", () => false);

    expect(path).toBe("/home/program.tc8");
    if (!path) {
      throw new Error("Expected a file to be created.");
    }
    await expect(openFile("program.tc8")).resolves.toEqual({
      path,
      contents: "LD V0, 1",
    });
  });

  it("only replaces existing files after confirmation", async () => {
    await saveNewFile("program.tc8", "keep me", () => false);

    await expect(
      saveNewFile("program.tc8", "replaced", () => false),
    ).resolves.toBeNull();
    await expect(openFile("program.tc8")).resolves.toMatchObject({
      contents: "keep me",
    });

    await expect(saveNewFile("program.tc8", "", () => true)).resolves.toBe(
      "/home/program.tc8",
    );
    await expect(openFile("program.tc8")).resolves.toMatchObject({
      contents: "",
    });
  });

  it("lists folders before files in name order", async () => {
    await saveNewFile("zeta.tc8", "", () => false);
    await saveNewFile("alpha.tc8", "", () => false);
    await createDirectory("subdirectory");

    await expect(listFiles()).resolves.toEqual([
      {
        name: "subdirectory",
        path: "/home/subdirectory",
        kind: "directory",
      },
      { name: "alpha.tc8", path: "/home/alpha.tc8", kind: "file" },
      { name: "zeta.tc8", path: "/home/zeta.tc8", kind: "file" },
    ]);
  });

  it("browses the filesystem root and opens files outside the storage folder", async () => {
    fs.mkdirSync("/workspace");
    fs.writeFileSync("/workspace/program.tc8", "before");
    const directory = await createDirectory("nested");

    expect(await listFiles("/")).toEqual([
      {
        name: "home",
        path: "/home",
        kind: "directory",
      },
      {
        name: "workspace",
        path: "/workspace",
        kind: "directory",
      },
    ]);
    expect(await listFiles(directory)).toEqual([]);
    await expect(openFile("/workspace/program.tc8")).resolves.toMatchObject({
      path: "/workspace/program.tc8",
      contents: "before",
    });
    await saveFile("/workspace/program.tc8", "after");
    expect(fs.readFileSync("/workspace/program.tc8", "utf8")).toBe("after");
  });

  it("rejects path separators in names used to create files and folders", async () => {
    await expect(
      saveNewFile("../outside.tc8", "", () => true),
    ).rejects.toThrow();
    await expect(createDirectory("..", "/")).rejects.toThrow();
    expect(await fs.promises.readdir("/home")).toEqual([]);
  });

  it("mounts the bundled examples as a read-only folder", async () => {
    const fetcher = vi.fn(async (url: string) => new Response(`// ${url}`));
    await mountExamples(fetcher, "/base/");
    await mountExamples(fetcher, "/base/");

    expect(fetcher).toHaveBeenCalledWith("/base/pong.tc8");
    expect(await listFiles("/")).toContainEqual({
      name: "examples",
      path: "/examples",
      kind: "directory",
    });
    expect(await listFiles("/examples")).toContainEqual({
      name: "pong.tc8",
      path: "/examples/pong.tc8",
      kind: "file",
    });
    await expect(openFile("/examples/pong.tc8")).resolves.toEqual({
      path: "/examples/pong.tc8",
      contents: "// /base/pong.tc8",
    });
    await expect(saveFile("/examples/pong.tc8", "changed")).rejects.toThrow(
      expect.objectContaining({ code: "EROFS", path: "/examples/pong.tc8" }),
    );
    expect(fetcher.mock.calls.length).toBe(fs.readdirSync("/examples").length);
  });
});
