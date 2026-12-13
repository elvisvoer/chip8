import type { BackendDirent, BackendStats } from "./backend-contract";

export class Stats {
  readonly dev: number;
  readonly ino: number;
  readonly mode: number;
  readonly nlink: number;
  readonly uid: number;
  readonly gid: number;
  readonly rdev = 0;
  readonly size: number;
  readonly blksize = 4096;
  readonly blocks: number;
  readonly atimeMs: number;
  readonly mtimeMs: number;
  readonly ctimeMs: number;
  readonly birthtimeMs: number;
  readonly atime: Date;
  readonly mtime: Date;
  readonly ctime: Date;
  readonly birthtime: Date;

  constructor(
    private readonly kind: BackendStats["kind"],
    values: BackendStats,
  ) {
    this.dev = values.dev;
    this.ino = values.ino;
    this.mode =
      values.mode |
      (kind === "file" ? 0o100000 : kind === "directory" ? 0o040000 : 0o120000);
    this.nlink = values.nlink;
    this.uid = values.uid;
    this.gid = values.gid;
    this.size = values.size;
    this.blocks = Math.ceil(values.size / 512);
    this.atimeMs = values.atimeMs;
    this.mtimeMs = values.mtimeMs;
    this.ctimeMs = values.ctimeMs;
    this.birthtimeMs = values.birthtimeMs;
    this.atime = new Date(values.atimeMs);
    this.mtime = new Date(values.mtimeMs);
    this.ctime = new Date(values.ctimeMs);
    this.birthtime = new Date(values.birthtimeMs);
  }

  isBlockDevice(): boolean {
    return false;
  }

  isCharacterDevice(): boolean {
    return false;
  }

  isDirectory(): boolean {
    return this.kind === "directory";
  }

  isFIFO(): boolean {
    return false;
  }

  isFile(): boolean {
    return this.kind === "file";
  }

  isSocket(): boolean {
    return false;
  }

  isSymbolicLink(): boolean {
    return this.kind === "symlink";
  }
}

export class Dirent {
  constructor(
    readonly name: string,
    readonly parentPath: string,
    private readonly kind: BackendDirent["kind"],
    readonly ino: number,
  ) {}

  get path(): string {
    return this.parentPath;
  }

  isBlockDevice(): boolean {
    return false;
  }

  isCharacterDevice(): boolean {
    return false;
  }

  isDirectory(): boolean {
    return this.kind === "directory";
  }

  isFIFO(): boolean {
    return false;
  }

  isFile(): boolean {
    return this.kind === "file";
  }

  isSocket(): boolean {
    return false;
  }

  isSymbolicLink(): boolean {
    return this.kind === "symlink";
  }
}
