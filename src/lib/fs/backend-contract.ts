export type EntryKind = "file" | "directory" | "symlink";

export interface BackendStats {
  kind: EntryKind;
  dev: number;
  ino: number;
  mode: number;
  nlink: number;
  uid: number;
  gid: number;
  size: number;
  atimeMs: number;
  mtimeMs: number;
  ctimeMs: number;
  birthtimeMs: number;
}

export interface BackendDirent {
  name: string;
  kind: EntryKind;
  ino: number;
  parentPath: string;
}

export interface BackendFsStats {
  type: number;
  bsize: number;
  blocks: number;
  bfree: number;
  bavail: number;
  files: number;
  ffree: number;
}

export interface FsBackend {
  access(path: string, mode?: number): void;
  appendFile(path: string, data: Uint8Array, mode?: number): void;
  chmod(path: string, mode: number): void;
  chown(path: string, uid: number, gid: number): void;
  close(fd: number): void;
  copyFile(source: string, destination: string, mode?: number): void;
  exists(path: string): boolean;
  fchmod(fd: number, mode: number): void;
  fchown(fd: number, uid: number, gid: number): void;
  fdatasync(fd: number): void;
  fstat(fd: number): BackendStats;
  fsync(fd: number): void;
  ftruncate(fd: number, length?: number): void;
  futimes(fd: number, atime: number | Date, mtime: number | Date): void;
  link(existingPath: string, newPath: string): void;
  lchmod(path: string, mode: number): void;
  lchown(path: string, uid: number, gid: number): void;
  lstat(path: string): BackendStats;
  lutimes(path: string, atime: number | Date, mtime: number | Date): void;
  mkdir(path: string, recursive?: boolean, mode?: number): string | undefined;
  mkdtemp(prefix: string): string;
  open(path: string, flags: string, mode?: number): number;
  read(
    fd: number,
    buffer: Uint8Array,
    offset: number,
    length: number,
    position?: number | null,
  ): number;
  readFile(path: string): Uint8Array;
  readlink(path: string): string;
  readdir(path: string, recursive?: boolean): BackendDirent[];
  realpath(path: string): string;
  rename(oldPath: string, newPath: string): void;
  rm(path: string, recursive?: boolean, force?: boolean): void;
  rmdir(path: string, recursive?: boolean): void;
  stat(path: string): BackendStats;
  statfs(path: string): BackendFsStats;
  symlink(target: string, path: string): void;
  truncate(path: string, length?: number): void;
  unlink(path: string): void;
  utimes(path: string, atime: number | Date, mtime: number | Date): void;
  write(
    fd: number,
    data: Uint8Array,
    offset: number,
    length: number,
    position?: number | null,
  ): number;
  writeFile(
    path: string,
    data: Uint8Array,
    flags?: string,
    mode?: number,
  ): void;
  watch(
    path: string,
    listener: (eventType: string, filename: string) => void,
    recursive?: boolean,
  ): () => void;
}

export class FsError extends Error {
  readonly code: string;
  readonly errno: number;
  readonly path?: string;
  readonly syscall?: string;

  constructor(code: string, message: string, path?: string, syscall?: string) {
    super(message);
    this.name = "Error";
    this.code = code;
    this.errno = errnoByCode[code] ?? -1;
    this.path = path;
    this.syscall = syscall;
  }
}

const errnoByCode: Record<string, number> = {
  EACCES: -13,
  EBUSY: -16,
  EEXIST: -17,
  EINVAL: -22,
  EISDIR: -21,
  ENOENT: -2,
  ENOTDIR: -20,
  ENOTEMPTY: -39,
  ENOTSUP: -95,
  EPERM: -1,
  EROFS: -30,
  EXDEV: -18,
  ELOOP: -40,
  EMFILE: -24,
  EBADF: -9,
};
