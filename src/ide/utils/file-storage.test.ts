import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { fs } from "../../lib/fs/index.ts";
import { createFile, listFiles, openFile, saveFile } from "./file-storage.ts";

beforeEach(() => {
  fs.rmSync("/tinyc8", { recursive: true, force: true });
});

afterEach(() => {
  fs.rmSync("/tinyc8", { recursive: true, force: true });
});

describe("editor file storage", () => {
  it("creates and opens files through the in-memory filesystem", async () => {
    const path = await createFile("program.tc8", () => false);

    expect(path).toBe("/tinyc8/program.tc8");
    if (!path) {
      throw new Error("Expected a file to be created.");
    }
    await saveFile(path, "LD V0, 1");
    await expect(openFile("program.tc8")).resolves.toEqual({
      path,
      contents: "LD V0, 1",
    });
  });

  it("only replaces existing files after confirmation", async () => {
    await createFile("program.tc8", () => false);
    await saveFile("/tinyc8/program.tc8", "keep me");

    await expect(createFile("program.tc8", () => false)).resolves.toBeNull();
    await expect(openFile("program.tc8")).resolves.toMatchObject({
      contents: "keep me",
    });

    await expect(createFile("program.tc8", () => true)).resolves.toBe(
      "/tinyc8/program.tc8",
    );
    await expect(openFile("program.tc8")).resolves.toMatchObject({
      contents: "",
    });
  });

  it("lists stored files but not directories", async () => {
    await createFile("zeta.tc8", () => false);
    await createFile("alpha.tc8", () => false);
    fs.mkdirSync("/tinyc8/subdirectory");

    await expect(listFiles()).resolves.toEqual(["alpha.tc8", "zeta.tc8"]);
  });

  it("rejects filenames that could escape the storage directory", async () => {
    await expect(createFile("../outside.tc8", () => true)).rejects.toThrow();
    await expect(openFile("/outside.tc8")).rejects.toThrow();
    expect(fs.existsSync("/tinyc8")).toBe(false);
  });
});
