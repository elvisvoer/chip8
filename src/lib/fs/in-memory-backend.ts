import path from "../path";
import {
  FsError,
  type BackendDirent,
  type BackendFsStats,
  type BackendStats,
  type EntryKind,
  type FsBackend,
} from "./backend-contract";

interface BaseEntry {
  kind: EntryKind;
  ino: number;
  mode: number;
  nlink: number;
  uid: number;
  gid: number;
  atimeMs: number;
  mtimeMs: number;
  ctimeMs: number;
  birthtimeMs: number;
}

interface DirectoryEntry extends BaseEntry {
  kind: "directory";
}

interface FileEntry extends BaseEntry {
  kind: "file";
  data: Uint8Array;
}

interface SymlinkEntry extends BaseEntry {
  kind: "symlink";
  target: string;
}

type Entry = DirectoryEntry | FileEntry | SymlinkEntry;

export interface InMemoryFsSnapshot {
  entries: Map<string, Entry>;
  nextInode: number;
  nextTempName: number;
}

interface Descriptor {
  entry: FileEntry;
  flags: string;
  path: string;
  position: number;
}

type Watcher = {
  path: string;
  recursive: boolean;
  listener: (eventType: string, filename: string) => void;
};

const now = () => Date.now();
const validFlags = new Set([
  "r",
  "r+",
  "rs",
  "sr",
  "rs+",
  "sr+",
  "w",
  "wx",
  "w+",
  "wx+",
  "a",
  "ax",
  "a+",
  "ax+",
  "as",
  "as+",
]);

export class InMemoryFsBackend implements FsBackend {
  private readonly entries = new Map<string, Entry>();
  private readonly descriptors = new Map<number, Descriptor>();
  private readonly watchers = new Set<Watcher>();
  private nextInode = 1;
  private nextDescriptor = 3;
  private nextTempName = 0;

  constructor() {
    this.entries.set(
      "/",
      this.createEntry("directory", 0o777) as DirectoryEntry,
    );
  }

  snapshot(): InMemoryFsSnapshot {
    return structuredClone({
      entries: this.entries,
      nextInode: this.nextInode,
      nextTempName: this.nextTempName,
    });
  }

  restore(snapshot: InMemoryFsSnapshot): void {
    this.entries.clear();
    for (const [pathname, entry] of structuredClone(snapshot.entries)) {
      this.entries.set(pathname, entry);
    }
    this.nextInode = snapshot.nextInode;
    this.nextTempName = snapshot.nextTempName;
  }

  access(pathname: string, mode = 0): void {
    const entry = this.getEntry(pathname);
    if (
      ((mode & 4) !== 0 && (entry.mode & 0o444) === 0) ||
      ((mode & 2) !== 0 && (entry.mode & 0o222) === 0) ||
      ((mode & 1) !== 0 && (entry.mode & 0o111) === 0)
    ) {
      throw this.error("EACCES", pathname, "access");
    }
  }

  appendFile(pathname: string, data: Uint8Array, mode = 0o666): void {
    const absolute = this.canonical(pathname);
    let entry = this.entries.get(this.resolvePath(absolute, true));

    if (!entry) {
      this.createFile(absolute, data, mode);
      return;
    }

    if (entry.kind !== "file") {
      throw this.error("EISDIR", absolute, "open");
    }

    entry.data = this.concat(entry.data, data);
    this.touch(entry);
    this.emit("change", absolute);
  }

  chmod(pathname: string, mode: number): void {
    const entry = this.getEntry(pathname);
    entry.mode = mode & 0o7777;
    this.touch(entry);
    this.emit("change", this.resolvePath(this.canonical(pathname), true));
  }

  chown(pathname: string, uid: number, gid: number): void {
    const entry = this.getEntry(pathname);
    entry.uid = uid;
    entry.gid = gid;
    this.touch(entry);
    this.emit("change", this.resolvePath(this.canonical(pathname), true));
  }

  close(fd: number): void {
    if (!this.descriptors.delete(fd)) {
      throw this.error("EBADF", undefined, "close");
    }
  }

  copyFile(source: string, destination: string, mode = 0): void {
    const sourcePath = this.resolvePath(this.canonical(source), true);
    const sourceEntry = this.entries.get(sourcePath);
    if (!sourceEntry) {
      throw this.error("ENOENT", source, "copyfile");
    }
    if (sourceEntry.kind !== "file") {
      throw this.error("EINVAL", source, "copyfile");
    }

    const destinationPath = this.resolvePath(this.canonical(destination), true);
    const destinationEntry = this.entries.get(destinationPath);
    if ((mode & 1) !== 0 && destinationEntry) {
      throw this.error("EEXIST", destination, "copyfile");
    }
    if (destinationEntry === sourceEntry) {
      throw this.error("EINVAL", destination, "copyfile");
    }
    this.assertParentDirectory(destinationPath);
    if (destinationEntry?.kind === "directory") {
      throw this.error("EISDIR", destination, "copyfile");
    }
    if (destinationEntry?.kind === "file") {
      destinationEntry.data = sourceEntry.data.slice();
      this.touch(destinationEntry);
      this.emit("change", destinationPath);
      return;
    }

    this.createFile(
      destinationPath,
      sourceEntry.data.slice(),
      sourceEntry.mode,
    );
  }

  exists(pathname: string): boolean {
    try {
      return Boolean(
        this.entries.get(this.resolvePath(this.canonical(pathname), true)),
      );
    } catch {
      return false;
    }
  }

  fchmod(fd: number, mode: number): void {
    const descriptor = this.getDescriptor(fd);
    const entry = descriptor.entry;
    entry.mode = mode & 0o7777;
    this.touch(entry);
    this.emit("change", descriptor.path);
  }

  fchown(fd: number, uid: number, gid: number): void {
    const descriptor = this.getDescriptor(fd);
    const entry = descriptor.entry;
    entry.uid = uid;
    entry.gid = gid;
    this.touch(entry);
    this.emit("change", descriptor.path);
  }

  fdatasync(fd: number): void {
    this.getDescriptor(fd);
  }

  fstat(fd: number): BackendStats {
    return this.toStats(this.getDescriptor(fd).entry);
  }

  fsync(fd: number): void {
    this.getDescriptor(fd);
  }

  ftruncate(fd: number, length = 0): void {
    const descriptor = this.getDescriptor(fd);
    const entry = descriptor.entry;
    this.resize(entry, length);
    this.emit("change", descriptor.path);
  }

  futimes(fd: number, atime: number | Date, mtime: number | Date): void {
    const descriptor = this.getDescriptor(fd);
    const entry = descriptor.entry;
    entry.atimeMs = this.toMilliseconds(atime);
    entry.mtimeMs = this.toMilliseconds(mtime);
    this.touch(entry);
    this.emit("change", descriptor.path);
  }

  link(existingPath: string, newPath: string): void {
    const sourcePath = this.resolvePath(this.canonical(existingPath), true);
    const source = this.entries.get(sourcePath);
    if (!source) {
      throw this.error("ENOENT", existingPath, "link");
    }
    if (source.kind !== "file") {
      throw this.error("EPERM", existingPath, "link");
    }

    const destination = this.resolvePath(this.canonical(newPath), false);
    this.assertMissing(destination);
    this.assertParentDirectory(destination);
    source.nlink += 1;
    this.entries.set(destination, source);
    this.emit("rename", destination);
  }

  lchmod(pathname: string, mode: number): void {
    const entry = this.getEntry(pathname, false);
    entry.mode = mode & 0o7777;
    this.touch(entry);
    this.emit("change", this.resolvePath(this.canonical(pathname), false));
  }

  lchown(pathname: string, uid: number, gid: number): void {
    const entry = this.getEntry(pathname, false);
    entry.uid = uid;
    entry.gid = gid;
    this.touch(entry);
    this.emit("change", this.resolvePath(this.canonical(pathname), false));
  }

  lstat(pathname: string): BackendStats {
    return this.toStats(this.getEntry(pathname, false));
  }

  lutimes(pathname: string, atime: number | Date, mtime: number | Date): void {
    const entry = this.getEntry(pathname, false);
    entry.atimeMs = this.toMilliseconds(atime);
    entry.mtimeMs = this.toMilliseconds(mtime);
    this.touch(entry);
    this.emit("change", this.resolvePath(this.canonical(pathname), false));
  }

  mkdir(pathname: string, recursive = false, mode = 0o777): string | undefined {
    const absolute = this.resolvePath(this.canonical(pathname), false);
    if (absolute === "/") {
      if (recursive) {
        return undefined;
      }
      throw this.error("EEXIST", absolute, "mkdir");
    }

    const existing = this.entries.get(this.resolvePath(absolute, true));
    if (existing) {
      if (recursive && existing.kind === "directory") {
        return undefined;
      }
      throw this.error("EEXIST", absolute, "mkdir");
    }

    const missing: string[] = [];
    let current = absolute;
    while (!this.entries.has(this.resolvePath(current, true))) {
      missing.unshift(current);
      current = path.dirname(current);
      if (current === ".") {
        current = "/";
      }
    }

    const parent = this.entries.get(this.resolvePath(current, true));
    if (!parent || parent.kind !== "directory") {
      throw this.error("ENOTDIR", current, "mkdir");
    }
    if (!recursive && missing.length > 1) {
      throw this.error("ENOENT", absolute, "mkdir");
    }

    for (const item of missing) {
      this.entries.set(
        item,
        this.createEntry("directory", mode) as DirectoryEntry,
      );
      this.emit("rename", item);
    }
    return recursive ? missing[0] : undefined;
  }

  mkdtemp(prefix: string): string {
    for (let attempt = 0; attempt < 1000; attempt += 1) {
      this.nextTempName += 1;
      const suffix = `${Date.now().toString(36)}${this.nextTempName.toString(36)}`;
      const candidate = `${prefix}${suffix}`;
      if (!this.exists(candidate)) {
        this.mkdir(candidate);
        return candidate;
      }
    }
    throw this.error("EEXIST", prefix, "mkdtemp");
  }

  open(pathname: string, flags: string, mode = 0o666): number {
    const absolute = this.canonical(pathname);
    const existingPath = this.resolvePath(absolute, true);
    let entry = this.entries.get(existingPath);
    if (!validFlags.has(flags)) {
      throw this.error("EINVAL", absolute, "open");
    }
    const exclusive = flags.includes("x");
    const append = flags.startsWith("a");
    const truncate = flags.startsWith("w");
    const create = append || truncate;

    if (entry && exclusive && create) {
      throw this.error("EEXIST", absolute, "open");
    }
    if (!entry && !create) {
      throw this.error("ENOENT", absolute, "open");
    }
    if (!entry) {
      entry = this.createFile(existingPath, new Uint8Array(), mode);
    } else if (entry.kind !== "file") {
      throw this.error(
        entry.kind === "directory" ? "EISDIR" : "EINVAL",
        absolute,
        "open",
      );
    } else if (truncate) {
      entry.data = new Uint8Array();
      this.touch(entry);
    }

    const fd = this.nextDescriptor++;
    this.descriptors.set(fd, {
      entry: entry as FileEntry,
      flags,
      path: existingPath,
      position: append ? (entry as FileEntry).data.length : 0,
    });
    return fd;
  }

  read(
    fd: number,
    buffer: Uint8Array,
    offset: number,
    length: number,
    position?: number | null,
  ): number {
    const descriptor = this.getDescriptor(fd);
    if (!descriptor.flags.startsWith("r") && !descriptor.flags.includes("+")) {
      throw this.error("EBADF", undefined, "read");
    }
    if (position != null && (!Number.isInteger(position) || position < 0)) {
      throw this.error("EINVAL", undefined, "read");
    }
    this.assertRange(buffer, offset, length);
    const start = position == null ? descriptor.position : position;
    const count = Math.max(
      0,
      Math.min(length, descriptor.entry.data.length - start),
    );
    buffer.set(descriptor.entry.data.subarray(start, start + count), offset);
    if (position == null) {
      descriptor.position += count;
    }
    descriptor.entry.atimeMs = now();
    return count;
  }

  readFile(pathname: string): Uint8Array {
    const entry = this.getEntry(pathname);
    if (entry.kind !== "file") {
      throw this.error(
        entry.kind === "directory" ? "EISDIR" : "EINVAL",
        pathname,
        "read",
      );
    }
    entry.atimeMs = now();
    return entry.data.slice();
  }

  readlink(pathname: string): string {
    const entry = this.getEntry(pathname, false);
    if (entry.kind !== "symlink") {
      throw this.error("EINVAL", pathname, "readlink");
    }
    return entry.target;
  }

  readdir(pathname: string, recursive = false): BackendDirent[] {
    const absolute = this.resolvePath(this.canonical(pathname), true);
    const directory = this.entries.get(absolute);
    if (!directory) {
      throw this.error("ENOENT", pathname, "scandir");
    }
    if (directory.kind !== "directory") {
      throw this.error("ENOTDIR", pathname, "scandir");
    }

    const result: BackendDirent[] = [];
    const prefix = absolute === "/" ? "/" : `${absolute}/`;
    for (const [entryPath, entry] of this.entries) {
      if (entryPath === absolute || !entryPath.startsWith(prefix)) {
        continue;
      }
      const relativePath = entryPath.slice(prefix.length);
      if (!recursive && relativePath.includes("/")) {
        continue;
      }
      const parentPath = path.dirname(entryPath);
      result.push({
        name: recursive ? relativePath : path.basename(entryPath),
        kind: entry.kind,
        ino: entry.ino,
        parentPath,
      });
    }
    return result;
  }

  realpath(pathname: string): string {
    const absolute = this.resolvePath(this.canonical(pathname), true);
    if (!this.entries.has(absolute)) {
      throw this.error("ENOENT", pathname, "realpath");
    }
    return absolute;
  }

  rename(oldPath: string, newPath: string): void {
    const source = this.resolvePath(this.canonical(oldPath), false);
    const destination = this.resolvePath(this.canonical(newPath), false);
    if (source === "/" || destination === "/") {
      throw this.error("EBUSY", source === "/" ? oldPath : newPath, "rename");
    }
    if (source === destination) {
      return;
    }
    const sourceResolved = this.resolvePath(source, false);
    const sourceEntry = this.entries.get(sourceResolved);
    if (!sourceEntry) {
      throw this.error("ENOENT", oldPath, "rename");
    }
    if (
      sourceEntry.kind === "directory" &&
      destination.startsWith(`${source}/`)
    ) {
      throw this.error("EINVAL", newPath, "rename");
    }
    this.assertParentDirectory(destination);
    const target = this.entries.get(this.resolvePath(destination, false));
    if (target === sourceEntry) {
      return;
    }
    if (
      target &&
      sourceEntry.kind === "directory" &&
      target.kind !== "directory"
    ) {
      throw this.error("ENOTDIR", newPath, "rename");
    }
    if (
      target &&
      sourceEntry.kind !== "directory" &&
      target.kind === "directory"
    ) {
      throw this.error("EISDIR", newPath, "rename");
    }
    if (target?.kind === "directory" && this.hasChildren(destination)) {
      throw this.error("ENOTEMPTY", newPath, "rename");
    }
    if (target) {
      this.removeEntry(destination);
    }

    const moving = [...this.entries.entries()].filter(
      ([entryPath]) =>
        entryPath === source || entryPath.startsWith(`${source}/`),
    );
    for (const [entryPath] of moving) {
      this.entries.delete(entryPath);
    }
    for (const [entryPath, entry] of moving) {
      this.entries.set(
        `${destination}${entryPath.slice(source.length)}`,
        entry,
      );
    }
    for (const descriptor of this.descriptors.values()) {
      if (
        descriptor.path === source ||
        descriptor.path.startsWith(`${source}/`)
      ) {
        descriptor.path = `${destination}${descriptor.path.slice(source.length)}`;
      }
    }
    this.emit("rename", source);
    this.emit("rename", destination);
  }

  rm(pathname: string, recursive = false, force = false): void {
    const absolute = this.canonical(pathname);
    if (absolute === "/") {
      throw this.error("EPERM", absolute, "rm");
    }
    const resolved = this.resolvePath(absolute, false);
    const entry = this.entries.get(resolved);
    if (!entry) {
      if (force) {
        return;
      }
      throw this.error("ENOENT", pathname, "rm");
    }
    if (
      entry.kind === "directory" &&
      this.hasChildren(resolved) &&
      !recursive
    ) {
      throw this.error("EISDIR", pathname, "rm");
    }
    if (entry.kind === "directory" && !recursive) {
      throw this.error("EISDIR", pathname, "rm");
    }

    const descendants = [...this.entries.keys()]
      .filter(
        (entryPath) =>
          entryPath === resolved || entryPath.startsWith(`${resolved}/`),
      )
      .sort((left, right) => right.length - left.length);
    for (const item of descendants) {
      this.removeEntry(item);
      this.emit("rename", item);
    }
  }

  rmdir(pathname: string, recursive = false): void {
    const absolute = this.canonical(pathname);
    if (absolute === "/") {
      throw this.error("EBUSY", absolute, "rmdir");
    }
    const entry = this.getEntry(absolute, false);
    if (entry.kind !== "directory") {
      throw this.error("ENOTDIR", pathname, "rmdir");
    }
    if (this.hasChildren(absolute) && !recursive) {
      throw this.error("ENOTEMPTY", pathname, "rmdir");
    }
    this.rm(absolute, recursive);
  }

  stat(pathname: string): BackendStats {
    return this.toStats(this.getEntry(pathname));
  }

  statfs(pathname: string): BackendFsStats {
    this.getEntry(pathname);
    return {
      type: 0,
      bsize: 4096,
      // The in-memory backend does not impose a virtual disk capacity.
      blocks: 0,
      bfree: 0,
      bavail: 0,
      files: this.entries.size,
      ffree: 0,
    };
  }

  symlink(target: string, pathname: string): void {
    const absolute = this.resolvePath(this.canonical(pathname), false);
    this.assertMissing(absolute);
    this.assertParentDirectory(absolute);
    const entry = this.createEntry("symlink", 0o777) as SymlinkEntry;
    entry.target = target;
    this.entries.set(absolute, entry);
    this.emit("rename", absolute);
  }

  truncate(pathname: string, length = 0): void {
    const absolute = this.resolvePath(this.canonical(pathname), true);
    const entry = this.getEntry(absolute);
    if (entry.kind !== "file") {
      throw this.error(
        entry.kind === "directory" ? "EISDIR" : "EINVAL",
        pathname,
        "truncate",
      );
    }
    this.resize(entry, length);
    this.emit("change", absolute);
  }

  unlink(pathname: string): void {
    const absolute = this.resolvePath(this.canonical(pathname), false);
    const entry = this.getEntry(absolute, false);
    if (entry.kind === "directory") {
      throw this.error("EISDIR", pathname, "unlink");
    }
    this.removeEntry(absolute);
    this.emit("rename", absolute);
  }

  utimes(pathname: string, atime: number | Date, mtime: number | Date): void {
    const absolute = this.resolvePath(this.canonical(pathname), true);
    const entry = this.getEntry(absolute);
    entry.atimeMs = this.toMilliseconds(atime);
    entry.mtimeMs = this.toMilliseconds(mtime);
    this.touch(entry);
    this.emit("change", absolute);
  }

  write(
    fd: number,
    data: Uint8Array,
    offset: number,
    length: number,
    position?: number | null,
  ): number {
    const descriptor = this.getDescriptor(fd);
    if (
      !descriptor.flags.startsWith("a") &&
      !descriptor.flags.startsWith("w") &&
      !descriptor.flags.includes("+")
    ) {
      throw this.error("EBADF", undefined, "write");
    }
    if (position != null && (!Number.isInteger(position) || position < 0)) {
      throw this.error("EINVAL", undefined, "write");
    }
    this.assertRange(data, offset, length);
    const append = descriptor.flags.startsWith("a");
    const start = append
      ? descriptor.entry.data.length
      : position == null
        ? descriptor.position
        : position;
    const chunk = data.subarray(offset, offset + length);
    const end = start + chunk.length;
    if (end > descriptor.entry.data.length) {
      const resized = new Uint8Array(end);
      resized.set(descriptor.entry.data);
      descriptor.entry.data = resized;
    }
    descriptor.entry.data.set(chunk, start);
    if (position == null) {
      descriptor.position = end;
    }
    this.touch(descriptor.entry);
    this.emit("change", descriptor.path);
    return chunk.length;
  }

  writeFile(
    pathname: string,
    data: Uint8Array,
    flags = "w",
    mode = 0o666,
  ): void {
    const fd = this.open(pathname, flags, mode);
    try {
      this.write(fd, data, 0, data.length, 0);
    } finally {
      this.close(fd);
    }
  }

  watch(
    pathname: string,
    listener: (eventType: string, filename: string) => void,
    recursive = false,
  ): () => void {
    const watcher = { path: this.canonical(pathname), listener, recursive };
    this.watchers.add(watcher);
    return () => this.watchers.delete(watcher);
  }

  private canonical(pathname: string): string {
    return path.resolve("/", pathname);
  }

  private createEntry(kind: EntryKind, mode: number): BaseEntry {
    const timestamp = now();
    return {
      kind,
      ino: this.nextInode++,
      mode,
      nlink: 1,
      uid: 0,
      gid: 0,
      atimeMs: timestamp,
      mtimeMs: timestamp,
      ctimeMs: timestamp,
      birthtimeMs: timestamp,
    };
  }

  private createFile(
    pathname: string,
    data: Uint8Array,
    mode: number,
  ): FileEntry {
    const absolute = this.resolvePath(this.canonical(pathname), false);
    this.assertMissing(absolute);
    this.assertParentDirectory(absolute);
    const entry = {
      ...this.createEntry("file", mode),
      kind: "file" as const,
      data: data.slice(),
    };
    this.entries.set(absolute, entry);
    this.emit("rename", absolute);
    return entry;
  }

  private getEntry(pathname: string, followFinal = true): Entry {
    const resolved = this.resolvePath(this.canonical(pathname), followFinal);
    const entry = this.entries.get(resolved);
    if (!entry) {
      throw this.error("ENOENT", pathname, "stat");
    }
    return entry;
  }

  private getDescriptor(fd: number): Descriptor {
    const descriptor = this.descriptors.get(fd);
    if (!descriptor) {
      throw this.error("EBADF", undefined, "fstat");
    }
    return descriptor;
  }

  private resolvePath(
    pathname: string,
    followFinal: boolean,
    depth = 0,
  ): string {
    if (depth > 40) {
      throw this.error("ELOOP", pathname, "stat");
    }
    const absolute = this.canonical(pathname);
    if (absolute === "/") {
      return absolute;
    }

    const components = absolute.slice(1).split("/");
    for (let index = 0; index < components.length; index += 1) {
      const candidate = `/${components.slice(0, index + 1).join("/")}`;
      const entry = this.entries.get(candidate);
      if (
        index < components.length - 1 &&
        (!entry || entry.kind !== "directory")
      ) {
        if (entry?.kind === "symlink") {
          const target = entry.target.startsWith("/")
            ? entry.target
            : path.resolve(path.dirname(candidate), entry.target);
          return this.resolvePath(
            path.resolve(target, ...components.slice(index + 1)),
            followFinal,
            depth + 1,
          );
        }
        if (entry) {
          throw this.error("ENOTDIR", candidate, "stat");
        }
        return absolute;
      }
      if (
        entry?.kind === "symlink" &&
        (index < components.length - 1 || followFinal)
      ) {
        const target = entry.target.startsWith("/")
          ? entry.target
          : path.resolve(path.dirname(candidate), entry.target);
        return this.resolvePath(
          path.resolve(target, ...components.slice(index + 1)),
          followFinal,
          depth + 1,
        );
      }
    }
    return absolute;
  }

  private assertMissing(pathname: string): void {
    if (this.entries.has(this.resolvePath(pathname, false))) {
      throw this.error("EEXIST", pathname, "open");
    }
  }

  private assertParentDirectory(pathname: string): void {
    const parentPath = path.dirname(pathname);
    const parent = this.entries.get(this.resolvePath(parentPath, true));
    if (!parent) {
      throw this.error("ENOENT", parentPath, "open");
    }
    if (parent.kind !== "directory") {
      throw this.error("ENOTDIR", parentPath, "open");
    }
  }

  private hasChildren(pathname: string): boolean {
    const prefix = pathname === "/" ? "/" : `${pathname}/`;
    return [...this.entries.keys()].some(
      (entryPath) => entryPath !== pathname && entryPath.startsWith(prefix),
    );
  }

  private removeEntry(pathname: string): void {
    const entry = this.entries.get(pathname);
    if (entry) {
      entry.nlink = Math.max(0, entry.nlink - 1);
    }
    this.entries.delete(pathname);
  }

  private resize(entry: FileEntry, length: number): void {
    if (!Number.isInteger(length) || length < 0) {
      throw this.error("EINVAL", undefined, "truncate");
    }
    const data = new Uint8Array(length);
    data.set(entry.data.subarray(0, length));
    entry.data = data;
    this.touch(entry);
  }

  private touch(entry: BaseEntry): void {
    const timestamp = now();
    entry.mtimeMs = timestamp;
    entry.ctimeMs = timestamp;
  }

  private toStats(entry: Entry): BackendStats {
    return {
      kind: entry.kind,
      dev: 0,
      ino: entry.ino,
      mode: entry.mode,
      nlink: entry.nlink,
      uid: entry.uid,
      gid: entry.gid,
      size:
        entry.kind === "file"
          ? entry.data.length
          : entry.kind === "symlink"
            ? entry.target.length
            : 0,
      atimeMs: entry.atimeMs,
      mtimeMs: entry.mtimeMs,
      ctimeMs: entry.ctimeMs,
      birthtimeMs: entry.birthtimeMs,
    };
  }

  private toMilliseconds(value: number | Date): number {
    return value instanceof Date ? value.getTime() : value * 1000;
  }

  private concat(left: Uint8Array, right: Uint8Array): Uint8Array {
    const result = new Uint8Array(left.length + right.length);
    result.set(left);
    result.set(right, left.length);
    return result;
  }

  private assertRange(
    buffer: Uint8Array,
    offset: number,
    length: number,
  ): void {
    if (
      !Number.isInteger(offset) ||
      !Number.isInteger(length) ||
      offset < 0 ||
      length < 0 ||
      offset + length > buffer.length
    ) {
      throw this.error("EINVAL", undefined, "read");
    }
  }

  private error(code: string, pathname?: string, syscall?: string): FsError {
    const target = pathname ? `, '${pathname}'` : "";
    return new FsError(
      code,
      `${code}: filesystem operation failed${target}`,
      pathname,
      syscall,
    );
  }

  private emit(eventType: string, pathname: string): void {
    for (const watcher of this.watchers) {
      if (
        pathname === watcher.path ||
        path.dirname(pathname) === watcher.path ||
        (watcher.recursive &&
          pathname.startsWith(watcher.path === "/" ? "/" : `${watcher.path}/`))
      ) {
        watcher.listener(eventType, path.basename(pathname));
      }
    }
  }
}
