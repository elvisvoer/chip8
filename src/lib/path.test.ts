import { describe, expect, test } from "vitest";
import path from "./path";

describe("POSIX path API", () => {
  test("exposes POSIX separators and a self-referencing posix namespace", () => {
    expect(path.sep).toBe("/");
    expect(path.delimiter).toBe(":");
    expect(path.posix).toBe(path);
  });

  test.each([
    ["", "."],
    ["/", "/"],
    ["///", "/"],
    [".", "."],
    ["..", ".."],
    ["...", "..."],
    ["a/../b/", "b/"],
    ["/../../a", "/a"],
    ["a//b", "a/b"],
  ])("normalizes %s", (value, expected) => {
    expect(path.normalize(value)).toBe(expected);
  });

  test.each([
    ["/a", "/a", ""],
    ["/a/b", "/a/c", "../c"],
    ["/", "/a", "a"],
    ["/a", "/", ".."],
  ])("calculates a relative path from %s to %s", (from, to, expected) => {
    expect(path.relative(from, to)).toBe(expected);
  });

  test("provides POSIX path helpers", () => {
    expect(path.isAbsolute("/a")).toBe(true);
    expect(path.isAbsolute("a")).toBe(false);
    expect(path.join("a", "", "../b/")).toBe("b/");
    expect(path.toNamespacedPath("a/../b")).toBe("a/../b");
    expect(path.dirname("/folder/file.txt")).toBe("/folder");
    expect(path.basename("/folder/file.txt", ".txt")).toBe("file");
    expect(path.extname("/folder/file.tar.gz")).toBe(".gz");
    expect(path.parse("/folder/file.tar.gz")).toEqual({
      root: "/",
      dir: "/folder",
      base: "file.tar.gz",
      ext: ".gz",
      name: "file.tar",
    });
  });

  test("handles dotfiles and trailing separators", () => {
    expect(path.extname(".hidden")).toBe("");
    expect(path.extname("...")).toBe(".");
    expect(path.basename("folder/file/")).toBe("file");
    expect(path.normalize("a/../b/")).toBe("b/");
    expect(path.dirname("//file")).toBe("//");
    expect(path.parse("///")).toEqual({
      root: "/",
      dir: "/",
      base: "",
      ext: "",
      name: "",
    });
  });

  test("formats path objects", () => {
    const values: Array<[Parameters<typeof path.format>[0], string]> = [
      [{ dir: "/home/user", base: "file.txt" }, "/home/user/file.txt"],
      [{ root: "/", name: "file", ext: "txt" }, "/file.txt"],
      [{ dir: "a/", base: "b" }, "a//b"],
      [{ name: "file", ext: ".txt" }, "file.txt"],
    ];

    for (const [value, expected] of values) {
      expect(path.format(value)).toBe(expected);
    }
  });

  test("resolves paths against the runtime working directory", () => {
    expect(path.resolve("/a", "../b")).toBe("/b");
    expect(path.resolve("/a", "b")).toBe("/a/b");
  });
});
