import { describe, expect, test } from "vitest";
import { createFileSystem, Dirent, fs as defaultFs, type Stats } from "./index";

describe("in-memory fs module", () => {
  test("exposes the Node fs operation surface", () => {
    const methods = [
      "access",
      "accessSync",
      "appendFile",
      "appendFileSync",
      "chmod",
      "chmodSync",
      "chown",
      "chownSync",
      "close",
      "closeSync",
      "copyFile",
      "copyFileSync",
      "cp",
      "cpSync",
      "createReadStream",
      "createWriteStream",
      "exists",
      "existsSync",
      "fchmod",
      "fchmodSync",
      "fchown",
      "fchownSync",
      "fdatasync",
      "fdatasyncSync",
      "fstat",
      "fstatSync",
      "fsync",
      "fsyncSync",
      "ftruncate",
      "ftruncateSync",
      "futimes",
      "futimesSync",
      "glob",
      "globSync",
      "lchmod",
      "lchmodSync",
      "lchown",
      "lchownSync",
      "link",
      "linkSync",
      "lstat",
      "lstatSync",
      "lutimes",
      "lutimesSync",
      "mkdir",
      "mkdirSync",
      "mkdtemp",
      "mkdtempDisposableSync",
      "mkdtempSync",
      "open",
      "openAsBlob",
      "openAsBlobSync",
      "openSync",
      "opendir",
      "opendirSync",
      "read",
      "readFile",
      "readFileSync",
      "readSync",
      "readdir",
      "readdirSync",
      "readlink",
      "readlinkSync",
      "readv",
      "readvSync",
      "realpath",
      "realpathSync",
      "rename",
      "renameSync",
      "rm",
      "rmSync",
      "rmdir",
      "rmdirSync",
      "stat",
      "statSync",
      "statfs",
      "statfsSync",
      "symlink",
      "symlinkSync",
      "truncate",
      "truncateSync",
      "unlink",
      "unlinkSync",
      "unwatchFile",
      "utimes",
      "utimesSync",
      "watch",
      "watchFile",
      "write",
      "writeFile",
      "writeFileSync",
      "writeSync",
      "writev",
      "writevSync",
    ];

    for (const method of methods) {
      expect(method in defaultFs).toBe(true);
    }
    expect("promises" in defaultFs).toBe(true);
    expect("glob" in defaultFs.promises).toBe(true);
    expect("mkdtempDisposable" in defaultFs.promises).toBe(true);
  });

  test("starts with only the root directory and resolves relative paths from /", () => {
    const fs = createFileSystem();

    expect(fs.readdirSync("/")).toEqual([]);
    fs.writeFileSync("note.txt", "hello");
    expect(fs.readFileSync("/note.txt", "utf8")).toBe("hello");
    expect(fs.statSync("/").isDirectory()).toBe(true);
  });

  test("supports directories, dirents, and recursive removal", () => {
    const fs = createFileSystem();

    expect(fs.mkdirSync("/workspace/src", { recursive: true })).toBe(
      "/workspace",
    );
    fs.writeFileSync("/workspace/src/main.ts", "export {};");
    const entries = fs.readdirSync("/workspace/src", { withFileTypes: true });

    expect(entries).toHaveLength(1);
    const [entry] = entries;
    expect(entry).toBeInstanceOf(Dirent);
    if (!(entry instanceof Dirent)) {
      throw new Error("Expected a directory entry.");
    }
    expect(entry.isFile()).toBe(true);
    fs.rmSync("/workspace", { recursive: true });
    expect(fs.readdirSync("/")).toEqual([]);
  });

  test("supports descriptor reads and writes at explicit positions", () => {
    const fs = createFileSystem();
    fs.writeFileSync("/data.bin", "abc");
    const fd = fs.openSync("/data.bin", "r+");
    const buffer = new Uint8Array(2);

    expect(fs.readSync(fd, buffer, 0, 2, 1)).toBe(2);
    expect(new TextDecoder().decode(buffer)).toBe("bc");
    expect(fs.writeSync(fd, "Z", 1, "utf8")).toBe(1);
    expect(fs.readFileSync("/data.bin", "utf8")).toBe("aZc");
    fs.closeSync(fd);
    expect(() => fs.fstatSync(fd)).toThrow();
  });

  test("honors append, exclusive-create, and overwrite flags", () => {
    const fs = createFileSystem();
    fs.writeFileSync("/flags.txt", "first");
    fs.appendFileSync("/flags.txt", "+");
    expect(fs.readFileSync("/flags.txt", "utf8")).toBe("first+");
    expect(() =>
      fs.writeFileSync("/flags.txt", "duplicate", { flag: "wx" }),
    ).toThrow();

    fs.writeFileSync("/flags.txt", "replaced", { flag: "w" });
    expect(fs.readFileSync("/flags.txt", "utf8")).toBe("replaced");
  });

  test("follows symlinks for stat while lstat reports the link", () => {
    const fs = createFileSystem();
    fs.writeFileSync("/target", "value");
    fs.symlinkSync("target", "/link");

    expect(fs.statSync("/link").isFile()).toBe(true);
    expect(fs.lstatSync("/link").isSymbolicLink()).toBe(true);
    expect(fs.realpathSync("/link")).toBe("/target");
    expect(fs.readlinkSync("/link")).toBe("target");
  });

  test("supports links, copies, globbing, and disposable temporary directories", async () => {
    const fs = createFileSystem();
    fs.mkdirSync("/workspace", { recursive: true });
    fs.symlinkSync("/workspace", "/work");
    fs.writeFileSync("/work/one.ts", "one");
    fs.mkdirSync("/workspace/nested");
    fs.writeFileSync("/workspace/nested/two.ts", "two");

    expect(fs.readFileSync("/workspace/one.ts", "utf8")).toBe("one");
    expect(fs.globSync("workspace/**/*.ts")).toEqual([
      "workspace/one.ts",
      "workspace/nested/two.ts",
    ]);

    fs.linkSync("/workspace/one.ts", "/workspace/hard-link.ts");
    expect(fs.statSync("/workspace/hard-link.ts").ino).toBe(
      fs.statSync("/workspace/one.ts").ino,
    );
    fs.cpSync("/workspace/one.ts", "/workspace/copied.ts");
    fs.writeFileSync("/workspace/copied.ts", "old");
    fs.cpSync("/workspace/one.ts", "/workspace/copied.ts");
    expect(fs.readFileSync("/workspace/copied.ts", "utf8")).toBe("one");

    const disposable = fs.mkdtempDisposableSync("/tmp-");
    expect(fs.existsSync(disposable.path)).toBe(true);
    disposable.remove();
    expect(fs.existsSync(disposable.path)).toBe(false);
    expect((await fs.openAsBlob("/workspace/one.ts")).size).toBe(3);
  });

  test("supports promises and callback APIs", async () => {
    const fs = createFileSystem();
    await fs.promises.mkdir("/async");
    await fs.promises.writeFile("/async/file.txt", "promise");
    expect(await fs.promises.readFile("/async/file.txt", "utf8")).toBe(
      "promise",
    );

    const callbackResult = new Promise<string>((resolve, reject) => {
      fs.readFile("/async/file.txt", "utf8", (error, value) => {
        if (error) {
          reject(error);
        } else if (typeof value === "string") {
          resolve(value);
        } else {
          reject(new TypeError("Expected decoded file contents."));
        }
      });
    });
    expect(await callbackResult).toBe("promise");

    const handle = await fs.promises.open("/async/file.txt", "r");
    const stats: Stats = await handle.stat();
    expect(stats.size).toBe(7);
    await handle.close();

    const missingFileError = await new Promise<Error>((resolve, reject) => {
      fs.readFile("/missing", (error) => {
        if (error) {
          resolve(error);
        } else {
          reject(new Error("Reading a missing file should fail."));
        }
      });
    });
    expect(missingFileError.message).toContain("ENOENT");
  });

  test("notifies watchers and supports stream reads and writes", async () => {
    const fs = createFileSystem();
    const watched = new Promise<string>((resolve) => {
      const watcher = fs.watch("/", (_event, filename) => {
        watcher.close();
        resolve(filename ?? "");
      });
      fs.writeFileSync("/watched.txt", "data");
    });

    expect(await watched).toBe("watched.txt");

    const streamData = new Promise<string>((resolve, reject) => {
      let contents = "";
      const stream = fs.createReadStream("/watched.txt");
      stream.on("data", (chunk: Uint8Array) => {
        contents += new TextDecoder().decode(chunk);
      });
      stream.on("end", () => resolve(contents));
      stream.on("error", reject);
    });
    expect(await streamData).toBe("data");

    const writeStream = fs.createWriteStream("/stream.txt");
    writeStream.end("streamed");
    expect(fs.readFileSync("/stream.txt", "utf8")).toBe("streamed");
  });
});
