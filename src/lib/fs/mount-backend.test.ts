import { describe, expect, it } from "vitest";
import { createFileSystem, InMemoryFsBackend, MountBackend } from "./index";

function setup() {
  const backend = new MountBackend();
  const mounted = new InMemoryFsBackend();
  mounted.mkdir("/nested");
  mounted.writeFile("/nested/file.txt", new TextEncoder().encode("mounted"));
  backend.mount("/mnt/data", mounted);
  return { backend, mounted, fs: createFileSystem(backend) };
}

describe("mount backend", () => {
  it("routes paths to the mounted backend and lists the mount point", () => {
    const { fs, mounted } = setup();
    fs.writeFileSync("/root.txt", "root");
    fs.writeFileSync("/mnt/data/new.txt", "new");

    expect(fs.readdirSync("/").sort()).toEqual(["mnt", "root.txt"]);
    expect(fs.readdirSync("/mnt/data").sort()).toEqual(["nested", "new.txt"]);
    expect(fs.readFileSync("/mnt/data/nested/file.txt", "utf8")).toBe(
      "mounted",
    );
    expect(mounted.exists("/new.txt")).toBe(true);
    expect(fs.realpathSync("/mnt/data/nested")).toBe("/mnt/data/nested");
    expect(fs.readdirSync("/mnt", { recursive: true }).sort()).toEqual([
      "data",
      "data/nested",
      "data/nested/file.txt",
      "data/new.txt",
    ]);
  });

  it("maps descriptors and reports errors with outer paths", () => {
    const { fs } = setup();
    fs.writeFileSync("/root.txt", "root");
    const rootFd = fs.openSync("/root.txt", "r");
    const mountedFd = fs.openSync("/mnt/data/nested/file.txt", "r");

    expect(fs.readFileSync(mountedFd, "utf8")).toBe("mounted");
    expect(fs.readFileSync(rootFd, "utf8")).toBe("root");
    fs.closeSync(rootFd);
    fs.closeSync(mountedFd);
    expect(() => fs.readFileSync("/mnt/data/missing.txt")).toThrow(
      expect.objectContaining({
        code: "ENOENT",
        path: "/mnt/data/missing.txt",
      }),
    );
  });

  it("copies across mounts but refuses cross-mount renames and busy removals", () => {
    const { fs, backend } = setup();
    fs.copyFileSync("/mnt/data/nested/file.txt", "/copy.txt");
    expect(fs.readFileSync("/copy.txt", "utf8")).toBe("mounted");
    expect(() => fs.renameSync("/copy.txt", "/mnt/data/copy.txt")).toThrow(
      expect.objectContaining({ code: "EXDEV" }),
    );
    expect(() => fs.rmSync("/mnt", { recursive: true })).toThrow(
      expect.objectContaining({ code: "EBUSY" }),
    );
    expect(() =>
      backend.mount("/mnt/data/inner", new InMemoryFsBackend()),
    ).toThrow(expect.objectContaining({ code: "EBUSY" }));

    backend.unmount("/mnt/data");
    expect(fs.readdirSync("/mnt/data")).toEqual([]);
  });
});
