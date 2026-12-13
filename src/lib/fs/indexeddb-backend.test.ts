import { IDBFactory, IDBObjectStore } from "fake-indexeddb";
import { describe, expect, it, vi } from "vitest";
import { FileSystem } from "./file-system";
import { IndexedDbFsBackend } from "./indexeddb-backend";
import { MountBackend } from "./mount-backend";

describe("IndexedDB filesystem", () => {
  it("persists directories, files, links and metadata across instances", async () => {
    const factory = new IDBFactory();
    const first = await IndexedDbFsBackend.create("test", factory);
    const mount = new MountBackend();
    mount.mount("/home", first);
    const fs = new FileSystem(mount);
    await fs.promises.mkdir("/home/nested");
    await fs.promises.writeFile("/home/nested/a", "hello");
    await fs.promises.link("/home/nested/a", "/home/nested/b");
    await fs.promises.symlink("nested/a", "/home/link");
    await fs.promises.chmod("/home/nested/a", 0o600);
    await fs.promises.rename("/home/nested", "/home/moved");
    first.closeDatabase();

    const second = await IndexedDbFsBackend.create("test", factory);
    const reopened = new FileSystem(second);
    expect(await reopened.promises.readFile("/moved/b", "utf8")).toBe("hello");
    expect((await reopened.promises.stat("/moved/b")).mode & 0o777).toBe(0o600);
    await reopened.promises.writeFile("/moved/a", "updated");
    expect(await reopened.promises.readFile("/moved/b", "utf8")).toBe(
      "updated",
    );
    expect(await reopened.promises.readlink("/link")).toBe("nested/a");
    await reopened.promises.rm("/moved", { recursive: true });
    expect(await reopened.promises.readdir("/")).toEqual(["link"]);
    second.closeDatabase();
  });

  it("serializes concurrent writers and exposes changes to existing instances", async () => {
    const factory = new IDBFactory();
    const first = await IndexedDbFsBackend.create("test", factory);
    const second = await IndexedDbFsBackend.create("test", factory);
    const a = new FileSystem(first);
    const b = new FileSystem(second);
    await Promise.all([
      a.promises.writeFile("/a", "one"),
      b.promises.writeFile("/b", "two"),
    ]);
    expect((await a.promises.readdir("/")).sort()).toEqual(["a", "b"]);
    await b.promises.writeFile("/a", "changed");
    expect(await a.promises.readFile("/a", "utf8")).toBe("changed");
    const attempts = await Promise.allSettled([
      a.promises.writeFile("/exclusive", "a", { flag: "wx" }),
      b.promises.writeFile("/exclusive", "b", { flag: "wx" }),
    ]);
    expect(
      attempts.filter((attempt) => attempt.status === "fulfilled"),
    ).toHaveLength(1);
    expect(
      attempts.filter((attempt) => attempt.status === "rejected"),
    ).toHaveLength(1);
    first.closeDatabase();
    second.closeDatabase();
  });

  it("copies between mounts while rejecting cross-mount renames", async () => {
    const backend = await IndexedDbFsBackend.create("test", new IDBFactory());
    const mount = new MountBackend();
    mount.mount("/home", backend);
    const fs = new FileSystem(mount);
    fs.writeFileSync("/example", "example");
    await fs.promises.copyFile("/example", "/home/copy");
    expect(await fs.promises.readFile("/home/copy", "utf8")).toBe("example");
    await fs.promises.copyFile("/home/copy", "/other");
    expect(fs.readFileSync("/other", "utf8")).toBe("example");
    await expect(
      fs.promises.copyFile("/example", "/home/copy", 1),
    ).rejects.toMatchObject({ code: "EEXIST" });
    await expect(
      fs.promises.rename("/example", "/home/example"),
    ).rejects.toMatchObject({ code: "EXDEV" });
    backend.closeDatabase();
  });

  it("rejects failed operations without committing and rejects synchronous access", async () => {
    const factory = new IDBFactory();
    const backend = await IndexedDbFsBackend.create("test", factory);
    const fs = new FileSystem(backend);
    await fs.promises.writeFile("/a", "original");
    await expect(
      fs.promises.writeFile("/a", "other", { flag: "wx" }),
    ).rejects.toMatchObject({ code: "EEXIST" });
    expect(await fs.promises.readFile("/a", "utf8")).toBe("original");
    vi.spyOn(IDBObjectStore.prototype, "put").mockImplementationOnce(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    });
    await expect(fs.promises.writeFile("/a", "other")).rejects.toMatchObject({
      name: "QuotaExceededError",
    });
    expect(await fs.promises.readFile("/a", "utf8")).toBe("original");
    vi.restoreAllMocks();
    expect(() => fs.readFileSync("/a")).toThrow(
      expect.objectContaining({ code: "ENOTSUP" }),
    );
    backend.closeDatabase();
    await expect(fs.promises.writeFile("/a", "other")).rejects.toThrow();
  });
});
