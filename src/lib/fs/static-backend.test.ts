import { describe, expect, it, vi } from "vitest";
import { createStaticFileSystem, StaticFsBackend } from "./index";

describe("static filesystem backend", () => {
  it("loads URL-backed files into an immutable filesystem", async () => {
    const fetcher = vi.fn(async (url: string) => {
      if (url === "/assets/readme.txt") {
        return new Response("static text");
      }
      return new Response(new Uint8Array([0, 1, 255]));
    });
    const fs = await createStaticFileSystem(
      {
        "/docs/readme.txt": "/assets/readme.txt",
        "/media/data.bin": "/assets/data.bin",
      },
      fetcher,
    );

    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fs.readdirSync("/")).toEqual(["docs", "media"]);
    expect(fs.readFileSync("/docs/readme.txt", "utf8")).toBe("static text");
    expect(fs.readFileSync("/media/data.bin")).toEqual(
      new Uint8Array([0, 1, 255]),
    );
    expect(fs.statSync("/docs/readme.txt").mode & 0o777).toBe(0o444);
    expect(fs.statSync("/docs").mode & 0o777).toBe(0o555);
  });

  it("supports descriptor reads and rejects write operations", async () => {
    const fs = await createStaticFileSystem(
      { "/hello.txt": "/assets/hello.txt" },
      async () => new Response("hello"),
    );
    const fd = fs.openSync("/hello.txt", "r");

    expect(fs.readFileSync(fd, "utf8")).toBe("hello");
    expect(() => fs.writeSync(fd, new Uint8Array([33]), 0, 1)).toThrow(
      expect.objectContaining({ code: "EROFS" }),
    );
    fs.closeSync(fd);
    expect(() => fs.writeFileSync("/hello.txt", "updated")).toThrow(
      expect.objectContaining({ code: "EROFS" }),
    );
    expect(() => fs.mkdirSync("/new")).toThrow(
      expect.objectContaining({ code: "EROFS" }),
    );
    await expect(
      fs.promises.writeFile("/hello.txt", "updated"),
    ).rejects.toMatchObject({ code: "EROFS" });
    expect(fs.readFileSync("/hello.txt", "utf8")).toBe("hello");
  });

  it("rejects malformed manifests and unavailable static assets", async () => {
    const fetcher = vi.fn(
      async () => new Response("not found", { status: 404 }),
    );

    await expect(
      StaticFsBackend.create({ "relative.txt": "/assets/file.txt" }, fetcher),
    ).rejects.toThrow("must be absolute");
    await expect(
      StaticFsBackend.create(
        { "/file": "/assets/file", "/file/child": "/assets/child" },
        fetcher,
      ),
    ).rejects.toThrow("cannot contain another file");
    expect(fetcher).not.toHaveBeenCalled();

    await expect(
      createStaticFileSystem({ "/file.txt": "/assets/missing.txt" }, fetcher),
    ).rejects.toThrow("Could not fetch static asset");
  });
});
