export interface ParsedPath {
  root: string;
  dir: string;
  base: string;
  ext: string;
  name: string;
}

export interface FormatInputPathObject {
  root?: string;
  dir?: string;
  base?: string;
  ext?: string;
  name?: string;
}

export interface PathApi {
  readonly sep: "/";
  readonly delimiter: ":";
  readonly posix: PathApi;
  basename(path: string, suffix?: string): string;
  dirname(path: string): string;
  extname(path: string): string;
  format(pathObject: FormatInputPathObject): string;
  isAbsolute(path: string): boolean;
  join(...paths: string[]): string;
  normalize(path: string): string;
  parse(path: string): ParsedPath;
  relative(from: string, to: string): string;
  resolve(...paths: string[]): string;
  toNamespacedPath(path: string): string;
}

function assertString(value: string, name: string): void {
  if (typeof value !== "string") {
    throw new TypeError(`The "${name}" argument must be of type string.`);
  }
}

function normalizeString(path: string, allowAboveRoot: boolean): string {
  const segments: string[] = [];

  for (const segment of path.split("/")) {
    if (!segment || segment === ".") {
      continue;
    }

    if (segment === "..") {
      if (segments.length > 0 && segments[segments.length - 1] !== "..") {
        segments.pop();
      } else if (allowAboveRoot) {
        segments.push("..");
      }
    } else {
      segments.push(segment);
    }
  }

  return segments.join("/");
}

function isAbsolute(path: string): boolean {
  assertString(path, "path");
  return path.startsWith("/");
}

function normalize(path: string): string {
  assertString(path, "path");

  if (path.length === 0) {
    return ".";
  }

  const absolute = isAbsolute(path);
  const trailingSeparator = path.endsWith("/");
  const normalized = normalizeString(path, !absolute);

  if (normalized.length === 0) {
    return absolute ? "/" : trailingSeparator ? "./" : ".";
  }

  return `${absolute ? "/" : ""}${normalized}${trailingSeparator ? "/" : ""}`;
}

function currentWorkingDirectory(): string {
  const runtime = globalThis as typeof globalThis & {
    process?: { cwd?: () => string };
  };
  return runtime.process?.cwd?.() ?? "/";
}

function resolve(...paths: string[]): string {
  let resolvedPath = "";
  let resolvedAbsolute = false;

  for (
    let index = paths.length - 1;
    index >= -1 && !resolvedAbsolute;
    index -= 1
  ) {
    const path = index >= 0 ? paths[index] : currentWorkingDirectory();
    assertString(path, "path");

    if (!path) {
      continue;
    }

    resolvedPath = `${path}/${resolvedPath}`;
    resolvedAbsolute = path.startsWith("/");
  }

  const normalized = normalizeString(resolvedPath, !resolvedAbsolute);
  return `${resolvedAbsolute ? "/" : ""}${normalized}` || "/";
}

function join(...paths: string[]): string {
  const nonEmptyPaths: string[] = [];

  for (const path of paths) {
    assertString(path, "path");
    if (path) {
      nonEmptyPaths.push(path);
    }
  }

  return normalize(nonEmptyPaths.join("/"));
}

function relative(from: string, to: string): string {
  assertString(from, "from");
  assertString(to, "to");

  const fromPath = resolve(from);
  const toPath = resolve(to);
  if (fromPath === toPath) {
    return "";
  }

  const fromSegments = fromPath.slice(1).split("/").filter(Boolean);
  const toSegments = toPath.slice(1).split("/").filter(Boolean);
  let commonLength = 0;

  while (
    commonLength < fromSegments.length &&
    commonLength < toSegments.length &&
    fromSegments[commonLength] === toSegments[commonLength]
  ) {
    commonLength += 1;
  }

  return [
    ...Array(fromSegments.length - commonLength).fill(".."),
    ...toSegments.slice(commonLength),
  ].join("/");
}

function dirname(path: string): string {
  assertString(path, "path");

  if (path.length === 0) {
    return ".";
  }

  let end = path.length - 1;
  while (end > 0 && path.charAt(end) === "/") {
    end -= 1;
  }

  const separator = path.lastIndexOf("/", end);
  if (separator < 0) {
    return ".";
  }

  if (separator === 0) {
    return "/";
  }

  if (separator === 1 && path.charAt(0) === "/") {
    return "//";
  }

  return path.slice(0, separator);
}

function basename(path: string, suffix = ""): string {
  assertString(path, "path");
  assertString(suffix, "suffix");

  let end = path.length;
  while (end > 0 && path.charAt(end - 1) === "/") {
    end -= 1;
  }

  const separator = path.lastIndexOf("/", end - 1);
  let base = path.slice(separator + 1, end);

  if (suffix && base.endsWith(suffix)) {
    base = base.slice(0, -suffix.length);
  }

  return base;
}

function extname(path: string): string {
  const base = basename(path);
  if (!base || base === "." || base === "..") {
    return "";
  }

  const dot = base.lastIndexOf(".");
  return dot <= 0 ? "" : base.slice(dot);
}

function parse(path: string): ParsedPath {
  assertString(path, "path");

  const root = path.startsWith("/") ? "/" : "";
  const base = basename(path);
  const separator = path.lastIndexOf("/", path.length - base.length - 1);
  const dir = !base || separator <= 0 ? root : path.slice(0, separator);
  const ext = extname(base);

  return {
    root,
    dir,
    base,
    ext,
    name: base.slice(0, base.length - ext.length),
  };
}

function format(pathObject: FormatInputPathObject): string {
  if (typeof pathObject !== "object" || pathObject === null) {
    throw new TypeError('The "pathObject" argument must be of type object.');
  }

  const dir = pathObject.dir || pathObject.root || "";
  const base =
    pathObject.base ||
    `${pathObject.name || ""}${pathObject.ext ? (pathObject.ext.startsWith(".") ? "" : ".") + pathObject.ext : ""}`;
  const directory = dir && dir !== pathObject.root ? `${dir}/` : dir;

  return `${directory}${base}`;
}

function toNamespacedPath(path: string): string {
  assertString(path, "path");
  return path;
}

const pathApi: PathApi = {
  sep: "/",
  delimiter: ":",
  get posix() {
    return pathApi;
  },
  basename,
  dirname,
  extname,
  format,
  isAbsolute,
  join,
  normalize,
  parse,
  relative,
  resolve,
  toNamespacedPath,
};

export {
  basename,
  dirname,
  extname,
  format,
  isAbsolute,
  join,
  normalize,
  parse,
  relative,
  resolve,
  toNamespacedPath,
};

export default pathApi;
