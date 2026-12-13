import { FsError, type BackendStats, type FsBackend } from "./backend-contract";
import { InMemoryFsBackend } from "./in-memory-backend";
import { IndexedDbFsBackend } from "./indexeddb-backend";
import { MountBackend } from "./mount-backend";
import { Dirent, Stats } from "./metadata";
import pathModule from "../path";

export { Dirent, Stats } from "./metadata";

export type Encoding =
  | "utf8"
  | "utf-8"
  | "ascii"
  | "latin1"
  | "binary"
  | "hex"
  | "base64"
  | "ucs2"
  | "ucs-2"
  | "utf16le"
  | "utf-16le";
export type FileData = string | Uint8Array | ArrayBuffer | ArrayBufferView;
export type Callback<T = void> = {
  bivarianceHack(error: Error | null, value?: T): void;
}["bivarianceHack"];

export interface ReadOptions {
  encoding?: Encoding | "buffer" | null;
  flag?: string;
  signal?: AbortSignal;
}

export interface GlobOptions {
  cwd?: string;
  exclude?: ((path: string) => boolean) | string[];
  withFileTypes?: boolean;
}

export interface DisposableDirectory {
  readonly path: string;
  remove(): void;
  [Symbol.dispose](): void;
}

export interface WriteOptions {
  encoding?: Encoding;
  flag?: string;
  mode?: number;
  flush?: boolean;
  signal?: AbortSignal;
}

export interface MkdirOptions {
  recursive?: boolean;
  mode?: number;
}

export interface RmOptions {
  force?: boolean;
  maxRetries?: number;
  recursive?: boolean;
  retryDelay?: number;
}

export interface ReaddirOptions {
  encoding?: Encoding | "buffer";
  withFileTypes?: boolean;
  recursive?: boolean;
}

export interface OpenDirOptions {
  encoding?: Encoding;
  bufferSize?: number;
}

export interface StreamOptions extends ReadOptions {
  autoClose?: boolean;
  end?: number;
  flags?: string;
  highWaterMark?: number;
  mode?: number;
  start?: number;
}

export interface WatchOptions {
  encoding?: Encoding | "buffer";
  persistent?: boolean;
  recursive?: boolean;
  signal?: AbortSignal;
}

export interface WatchFileOptions {
  bigint?: boolean;
  interval?: number;
  persistent?: boolean;
}

export interface StatFs {
  type: number;
  bsize: number;
  blocks: number;
  bfree: number;
  bavail: number;
  files: number;
  ffree: number;
}

export interface CpOptions {
  dereference?: boolean;
  errorOnExist?: boolean;
  filter?: (source: string, destination: string) => boolean | Promise<boolean>;
  force?: boolean;
  mode?: number;
  preserveTimestamps?: boolean;
  recursive?: boolean;
  verbatimSymlinks?: boolean;
}

export class FsEventEmitter {
  private readonly listeners = new Map<
    string,
    Set<(...args: never[]) => void>
  >();

  on(event: string, listener: (...args: never[]) => void): this {
    const listeners = this.listeners.get(event) ?? new Set();
    listeners.add(listener);
    this.listeners.set(event, listeners);
    return this;
  }

  once(event: string, listener: (...args: never[]) => void): this {
    const onceListener = (...args: never[]) => {
      this.off(event, onceListener);
      listener(...args);
    };
    return this.on(event, onceListener);
  }

  off(event: string, listener: (...args: never[]) => void): this {
    this.listeners.get(event)?.delete(listener);
    return this;
  }

  emit(event: string, ...args: unknown[]): boolean {
    const listeners = this.listeners.get(event);
    if (!listeners) {
      return false;
    }
    for (const listener of [...listeners]) {
      listener(...(args as never[]));
    }
    return true;
  }
}

export class FSWatcher extends FsEventEmitter {
  private closed = false;

  constructor(private readonly stopWatching: () => void) {
    super();
  }

  close(): void {
    if (!this.closed) {
      this.closed = true;
      this.stopWatching();
      this.emit("close");
    }
  }

  ref(): this {
    return this;
  }

  unref(): this {
    return this;
  }
}

export class ReadStream extends FsEventEmitter {
  bytesRead = 0;
  closed = false;
  destroyed = false;
  fd: number | null = null;
  readonly path: string;
  private outputEncoding?: Encoding;

  constructor(
    private readonly fs: FileSystem,
    path: string,
    private readonly options: StreamOptions = {},
  ) {
    super();
    this.path = path;
    this.outputEncoding = encodingFrom(options);
    queueMicrotask(() => this.start());
  }

  pause(): this {
    return this;
  }

  resume(): this {
    return this;
  }

  setEncoding(encoding: Encoding): this {
    this.outputEncoding = encoding;
    return this;
  }

  destroy(error?: Error): this {
    if (!this.destroyed) {
      this.destroyed = true;
      if (error) {
        emitStreamError(this, error);
      }
      this.close();
    }
    return this;
  }

  pipe<
    T extends {
      write(chunk: Uint8Array | string): unknown;
      end?: () => unknown;
    },
  >(destination: T): T {
    this.on("data", (chunk: Uint8Array | string) => {
      destination.write(chunk);
    });
    this.on("end", () => {
      destination.end?.();
    });
    return destination;
  }

  close(callback?: Callback): void {
    if (this.fd !== null) {
      this.fs.closeSync(this.fd);
      this.fd = null;
    }
    if (!this.closed) {
      this.closed = true;
      this.emit("close");
    }
    callback?.(null);
  }

  private start(): void {
    if (this.destroyed) {
      return;
    }
    try {
      this.fd = this.fs.openSync(
        this.path,
        this.options.flags ?? "r",
        this.options.mode,
      );
      this.emit("open", this.fd);
      const bufferSize = this.options.highWaterMark ?? 64 * 1024;
      const start = this.options.start ?? 0;
      const end = this.options.end;
      let position = this.options.start ?? null;
      let remaining =
        end === undefined
          ? Number.POSITIVE_INFINITY
          : Math.max(0, end - start + 1);
      while (!this.destroyed && remaining > 0) {
        const buffer = new Uint8Array(
          Math.min(
            bufferSize,
            Number.isFinite(remaining) ? remaining : bufferSize,
          ),
        );
        const bytesRead = this.fs.readSync(
          this.fd,
          buffer,
          0,
          buffer.length,
          position,
        );
        if (bytesRead === 0) {
          break;
        }
        this.bytesRead += bytesRead;
        if (position !== null) {
          position += bytesRead;
        }
        remaining -= bytesRead;
        const chunk = buffer.subarray(0, bytesRead);
        this.emit(
          "data",
          this.outputEncoding ? decodeData(chunk, this.outputEncoding) : chunk,
        );
        if (bytesRead < buffer.length) {
          break;
        }
      }
      if (!this.destroyed) {
        this.emit("end");
      }
    } catch (error) {
      const failure = asError(error);
      emitStreamError(this, failure);
    } finally {
      if (this.options.autoClose !== false) {
        this.close();
      }
    }
  }
}

export class WriteStream extends FsEventEmitter {
  bytesWritten = 0;
  closed = false;
  destroyed = false;
  readonly path: string;
  readonly fd: number;
  private readonly start: number;

  constructor(
    private readonly fs: FileSystem,
    path: string,
    options: StreamOptions = {},
  ) {
    super();
    this.path = path;
    this.start = options.start ?? 0;
    this.fd = fs.openSync(path, options.flags ?? "w", options.mode ?? 0o666);
    queueMicrotask(() => this.emit("open", this.fd));
  }

  write(
    data: FileData,
    encodingOrCallback?: Encoding | Callback<boolean>,
    callback?: Callback<boolean>,
  ): boolean {
    const encoding =
      typeof encodingOrCallback === "string" ? encodingOrCallback : undefined;
    const done =
      typeof encodingOrCallback === "function" ? encodingOrCallback : callback;
    try {
      const bytes = encodeData(data, encoding);
      const written = this.fs.writeSync(
        this.fd,
        bytes,
        0,
        bytes.length,
        this.start + this.bytesWritten,
      );
      this.bytesWritten += written;
      done?.(null, true);
      return true;
    } catch (error) {
      const failure = asError(error);
      done?.(failure);
      emitStreamError(this, failure);
      return false;
    }
  }

  end(
    data?: FileData,
    encodingOrCallback?: Encoding | Callback<void>,
    callback?: Callback<void>,
  ): void {
    const done =
      typeof encodingOrCallback === "function" ? encodingOrCallback : callback;
    if (data !== undefined) {
      this.write(
        data,
        typeof encodingOrCallback === "string" ? encodingOrCallback : undefined,
      );
    }
    if (!this.closed) {
      this.fs.closeSync(this.fd);
      this.closed = true;
      this.emit("finish");
      this.emit("close");
    }
    done?.(null);
  }

  close(callback?: Callback): void {
    if (!this.closed) {
      this.fs.closeSync(this.fd);
      this.closed = true;
      this.emit("close");
    }
    callback?.(null);
  }

  destroy(error?: Error): this {
    if (!this.destroyed) {
      this.destroyed = true;
      if (error) {
        emitStreamError(this, error);
      }
      if (!this.closed) {
        this.fs.closeSync(this.fd);
        this.closed = true;
        this.emit("close");
      }
    }
    return this;
  }
}

export class Dir {
  private closed = false;
  private index = 0;

  constructor(
    readonly path: string,
    private readonly entries: Dirent[],
  ) {}

  readSync(): Dirent | null {
    this.assertOpen();
    return this.entries[this.index++] ?? null;
  }

  read(): Promise<Dirent | null>;
  read(callback: Callback<Dirent | null>): void;
  read(callback?: Callback<Dirent | null>): Promise<Dirent | null> | void {
    if (!callback) {
      return Promise.resolve().then(() => this.readSync());
    }
    queueMicrotask(() => {
      let entry: Dirent | null;
      try {
        entry = this.readSync();
      } catch (error) {
        callback(asError(error));
        return;
      }
      callback(null, entry);
    });
  }

  closeSync(): void {
    this.assertOpen();
    this.closed = true;
  }

  close(): Promise<void>;
  close(callback: Callback): void;
  close(callback?: Callback): Promise<void> | void {
    if (!callback) {
      return Promise.resolve().then(() => this.closeSync());
    }
    queueMicrotask(() => {
      try {
        this.closeSync();
      } catch (error) {
        callback(asError(error));
        return;
      }
      callback(null);
    });
  }

  async *[Symbol.asyncIterator](): AsyncIterableIterator<Dirent> {
    try {
      let entry = await this.read();
      while (entry) {
        yield entry;
        entry = await this.read();
      }
    } finally {
      if (!this.closed) {
        await this.close();
      }
    }
  }

  async [Symbol.asyncDispose](): Promise<void> {
    if (!this.closed) {
      await this.close();
    }
  }

  private assertOpen(): void {
    if (this.closed) {
      throw new FsError("ERR_DIR_CLOSED", "Directory handle was closed");
    }
  }
}

export class FileHandle {
  constructor(
    readonly fd: number,
    private readonly fs: FileSystem,
    readonly path?: string,
  ) {}

  appendFile(data: FileData, options?: WriteOptions | Encoding): Promise<void> {
    return this.fs.promises.appendFile(this.fd, data, options);
  }

  chmod(mode: number): Promise<void> {
    return this.fs.promises.fchmod(this.fd, mode);
  }

  chown(uid: number, gid: number): Promise<void> {
    return this.fs.promises.fchown(this.fd, uid, gid);
  }

  close(): Promise<void> {
    return this.fs.promises.close(this.fd);
  }

  createReadStream(options: StreamOptions = {}): ReadStream {
    if (!this.path) {
      throw new FsError(
        "EINVAL",
        "A path is required for a file handle stream",
      );
    }
    return this.fs.createReadStream(this.path, options);
  }

  createWriteStream(options: StreamOptions = {}): WriteStream {
    if (!this.path) {
      throw new FsError(
        "EINVAL",
        "A path is required for a file handle stream",
      );
    }
    return this.fs.createWriteStream(this.path, options);
  }

  datasync(): Promise<void> {
    return this.fs.promises.fdatasync(this.fd);
  }

  read(
    buffer: Uint8Array,
    offset?: number,
    length?: number,
    position?: number | null,
  ): Promise<{ bytesRead: number; buffer: Uint8Array }> {
    return this.fs.promises.read(this.fd, buffer, offset, length, position);
  }

  readv(
    buffers: Uint8Array[],
    position?: number | null,
  ): Promise<{ bytesRead: number; buffers: Uint8Array[] }> {
    return this.fs.promises.readv(this.fd, buffers, position);
  }

  readFile(options?: ReadOptions | Encoding): Promise<Uint8Array | string> {
    return this.fs.promises.readFile(this.fd, options);
  }

  stat(): Promise<Stats> {
    return this.fs.promises.fstat(this.fd);
  }

  sync(): Promise<void> {
    return this.fs.promises.fsync(this.fd);
  }

  truncate(length?: number): Promise<void> {
    return this.fs.promises.ftruncate(this.fd, length);
  }

  utimes(atime: number | Date, mtime: number | Date): Promise<void> {
    return this.fs.promises.futimes(this.fd, atime, mtime);
  }

  write(
    data: FileData,
    offset?: number,
    length?: number,
    position?: number | null,
  ): Promise<{ bytesWritten: number; buffer: Uint8Array }> {
    return this.fs.promises.write(this.fd, data, offset, length, position);
  }

  writev(
    buffers: Uint8Array[],
    position?: number | null,
  ): Promise<{ bytesWritten: number; buffers: Uint8Array[] }> {
    return this.fs.promises.writev(this.fd, buffers, position);
  }

  writeFile(data: FileData, options?: WriteOptions | Encoding): Promise<void> {
    return this.fs.promises.writeFile(this.fd, data, options);
  }

  async *readLines(
    options: { encoding?: Encoding; start?: number } = {},
  ): AsyncIterableIterator<string> {
    const data = this.fs.readFileSync(this.fd, options.encoding ?? "utf8");
    const contents = typeof data === "string" ? data : decodeData(data, "utf8");
    for (const line of contents.split(/\r?\n/)) {
      yield line;
    }
  }

  async [Symbol.asyncDispose](): Promise<void> {
    await this.close();
  }
}

export interface FsPromises {
  readonly constants: FileSystem["constants"];
  access(path: string, mode?: number): Promise<void>;
  appendFile(
    pathOrFd: string | number,
    data: FileData,
    options?: WriteOptions | Encoding,
  ): Promise<void>;
  chmod(path: string, mode: number): Promise<void>;
  chown(path: string, uid: number, gid: number): Promise<void>;
  close(fd: number): Promise<void>;
  copyFile(source: string, destination: string, mode?: number): Promise<void>;
  cp(source: string, destination: string, options?: CpOptions): Promise<void>;
  fchmod(fd: number, mode: number): Promise<void>;
  fchown(fd: number, uid: number, gid: number): Promise<void>;
  fdatasync(fd: number): Promise<void>;
  fstat(fd: number): Promise<Stats>;
  fsync(fd: number): Promise<void>;
  ftruncate(fd: number, length?: number): Promise<void>;
  futimes(
    fd: number,
    atime: number | Date,
    mtime: number | Date,
  ): Promise<void>;
  lchmod(path: string, mode: number): Promise<void>;
  lchown(path: string, uid: number, gid: number): Promise<void>;
  link(existingPath: string, newPath: string): Promise<void>;
  lstat(path: string): Promise<Stats>;
  lutimes(
    path: string,
    atime: number | Date,
    mtime: number | Date,
  ): Promise<void>;
  mkdir(
    path: string,
    options?: number | MkdirOptions,
  ): Promise<string | undefined>;
  mkdtemp(prefix: string): Promise<string>;
  mkdtempDisposable(prefix: string): Promise<DisposableDirectory>;
  open(path: string, flags?: string, mode?: number): Promise<FileHandle>;
  opendir(path: string, options?: OpenDirOptions): Promise<Dir>;
  readFile(
    pathOrFd: string | number,
    options?: ReadOptions | Encoding,
  ): Promise<Uint8Array | string>;
  read(
    fd: number,
    buffer: Uint8Array,
    offset?: number,
    length?: number,
    position?: number | null,
  ): Promise<{ bytesRead: number; buffer: Uint8Array }>;
  readv(
    fd: number,
    buffers: Uint8Array[],
    position?: number | null,
  ): Promise<{ bytesRead: number; buffers: Uint8Array[] }>;
  readlink(
    path: string,
    options?: Encoding | "buffer" | { encoding?: Encoding | "buffer" },
  ): Promise<string | Uint8Array>;
  readdir(
    path: string,
    options?: ReaddirOptions | Encoding,
  ): Promise<string[] | Dirent[]>;
  realpath(
    path: string,
    options?: Encoding | "buffer" | { encoding?: Encoding | "buffer" },
  ): Promise<string | Uint8Array>;
  rename(oldPath: string, newPath: string): Promise<void>;
  rm(path: string, options?: RmOptions): Promise<void>;
  rmdir(
    path: string,
    options?: { recursive?: boolean; maxRetries?: number; retryDelay?: number },
  ): Promise<void>;
  stat(path: string): Promise<Stats>;
  statfs(path: string): Promise<StatFs>;
  symlink(target: string, path: string, type?: string): Promise<void>;
  truncate(path: string, length?: number): Promise<void>;
  unlink(path: string): Promise<void>;
  utimes(
    path: string,
    atime: number | Date,
    mtime: number | Date,
  ): Promise<void>;
  watch(
    path: string,
    options?: WatchOptions,
  ): AsyncIterableIterator<{ eventType: string; filename: string | null }>;
  glob(
    pattern: string | string[],
    options?: GlobOptions,
  ): AsyncIterableIterator<string | Dirent>;
  writeFile(
    pathOrFd: string | number,
    data: FileData,
    options?: WriteOptions | Encoding,
  ): Promise<void>;
  write(
    fd: number,
    data: FileData,
    offset?: number,
    length?: number,
    position?: number | null,
  ): Promise<{ bytesWritten: number; buffer: Uint8Array }>;
  writev(
    fd: number,
    buffers: Uint8Array[],
    position?: number | null,
  ): Promise<{ bytesWritten: number; buffers: Uint8Array[] }>;
}

export class FileSystem {
  readonly constants = {
    F_OK: 0,
    R_OK: 4,
    W_OK: 2,
    X_OK: 1,
    COPYFILE_EXCL: 1,
    COPYFILE_FICLONE: 2,
    COPYFILE_FICLONE_FORCE: 4,
    O_RDONLY: 0,
    O_WRONLY: 1,
    O_RDWR: 2,
    O_CREAT: 64,
    O_EXCL: 128,
    O_TRUNC: 512,
    O_APPEND: 1024,
    O_DIRECTORY: 65536,
    O_NOFOLLOW: 131072,
    O_SYNC: 1052672,
    O_DSYNC: 4096,
    S_IFMT: 61440,
    S_IFREG: 32768,
    S_IFDIR: 16384,
    S_IFLNK: 40960,
  } as const;
  readonly promises: FsPromises;
  private readonly fileWatchers = new Map<
    string,
    Set<(current: Stats, previous: Stats) => void>
  >();
  private readonly fileWatcherStops = new Map<string, () => void>();
  private readonly fileWatcherStats = new Map<string, Stats>();

  constructor(readonly backend: FsBackend = new InMemoryFsBackend()) {
    this.promises = this.createPromises();
  }

  accessSync(path: string, mode: number = this.constants.F_OK): void {
    this.backend.access(path, mode);
  }

  access(path: string, callback: Callback): void;
  access(path: string, mode: number, callback: Callback): void;
  access(
    path: string,
    modeOrCallback: number | Callback,
    callback?: Callback,
  ): void {
    const mode =
      typeof modeOrCallback === "number" ? modeOrCallback : this.constants.F_OK;
    const done =
      typeof modeOrCallback === "function" ? modeOrCallback : callback;
    this.callback(done, () => this.accessSync(path, mode));
  }

  appendFileSync(
    pathOrFd: string | number,
    data: FileData,
    options?: WriteOptions | Encoding,
  ): void {
    const bytes = encodeData(data, encodingFrom(options));
    if (typeof pathOrFd === "number") {
      this.writeSync(pathOrFd, bytes, 0, bytes.length, null);
      return;
    }
    const flags = typeof options === "object" ? (options.flag ?? "a") : "a";
    if (flags.startsWith("a")) {
      const fd = this.backend.open(pathOrFd, flags, modeFrom(options));
      try {
        this.writeSync(fd, bytes, 0, bytes.length, null);
      } finally {
        this.backend.close(fd);
      }
    } else {
      this.backend.writeFile(pathOrFd, bytes, flags, modeFrom(options));
    }
  }

  appendFile(
    pathOrFd: string | number,
    data: FileData,
    options: WriteOptions | Encoding | Callback = {},
    callback?: Callback,
  ): void {
    const done = typeof options === "function" ? options : callback;
    const settings = typeof options === "function" ? undefined : options;
    this.callback(done, () =>
      this.appendFileSync(pathOrFd, data, this.withSignal(settings)),
    );
  }

  chmodSync(path: string, mode: number): void {
    this.backend.chmod(path, mode);
  }

  chmod(path: string, mode: number, callback: Callback): void {
    this.callback(callback, () => this.chmodSync(path, mode));
  }

  chownSync(path: string, uid: number, gid: number): void {
    this.backend.chown(path, uid, gid);
  }

  chown(path: string, uid: number, gid: number, callback: Callback): void {
    this.callback(callback, () => this.chownSync(path, uid, gid));
  }

  closeSync(fd: number): void {
    this.backend.close(fd);
  }

  close(fd: number, callback: Callback): void {
    this.callback(callback, () => this.closeSync(fd));
  }

  copyFileSync(source: string, destination: string, mode: number = 0): void {
    this.backend.copyFile(source, destination, mode);
  }

  copyFile(source: string, destination: string, callback: Callback): void;
  copyFile(
    source: string,
    destination: string,
    mode: number,
    callback: Callback,
  ): void;
  copyFile(
    source: string,
    destination: string,
    modeOrCallback: number | Callback,
    callback?: Callback,
  ): void {
    const mode = typeof modeOrCallback === "number" ? modeOrCallback : 0;
    this.callback(
      typeof modeOrCallback === "function" ? modeOrCallback : callback,
      () => this.copyFileSync(source, destination, mode),
    );
  }

  cpSync(source: string, destination: string, options: CpOptions = {}): void {
    const filterResult = options.filter?.(source, destination);
    if (filterResult instanceof Promise) {
      throw new FsError(
        "ERR_INVALID_ARG_TYPE",
        "Synchronous copy filters must return a boolean",
        source,
        "cp",
      );
    }
    if (filterResult === false) {
      return;
    }
    const sourceStat = options.dereference
      ? this.statSync(source)
      : this.lstatSync(source);
    if (sourceStat.isDirectory()) {
      if (!options.recursive) {
        throw new FsError(
          "ERR_FS_EISDIR",
          "Recursive copy requires the recursive option",
          source,
          "cp",
        );
      }
      if (!this.backend.exists(destination)) {
        this.mkdirSync(destination, { recursive: true });
      }
      for (const entry of this.readdirSync(source, {
        withFileTypes: true,
      }) as Dirent[]) {
        const from = `${source.replace(/\/$/, "")}/${entry.name}`;
        const to = `${destination.replace(/\/$/, "")}/${entry.name}`;
        this.cpSync(from, to, options);
      }
      if (options.preserveTimestamps) {
        this.utimesSync(destination, sourceStat.atime, sourceStat.mtime);
      }
      return;
    }
    if (options.force === false && this.backend.exists(destination)) {
      if (options.errorOnExist) {
        throw new FsError("EEXIST", "File already exists", destination, "cp");
      }
      return;
    }
    if (sourceStat.isSymbolicLink() && !options.dereference) {
      if (this.backend.exists(destination)) {
        if (this.lstatSync(destination).isDirectory()) {
          throw new FsError(
            "EISDIR",
            "Cannot replace a directory",
            destination,
            "cp",
          );
        }
        this.unlinkSync(destination);
      }
      this.backend.symlink(this.backend.readlink(source), destination);
      return;
    }
    this.copyFileSync(source, destination, options.mode);
    if (options.preserveTimestamps) {
      this.utimesSync(destination, sourceStat.atime, sourceStat.mtime);
    }
  }

  cp(source: string, destination: string, callback: Callback): void;
  cp(
    source: string,
    destination: string,
    options: CpOptions,
    callback: Callback,
  ): void;
  cp(
    source: string,
    destination: string,
    optionsOrCallback: CpOptions | Callback,
    callback?: Callback,
  ): void {
    const options =
      typeof optionsOrCallback === "function" ? {} : optionsOrCallback;
    const done =
      typeof optionsOrCallback === "function" ? optionsOrCallback : callback;
    if (!done) {
      throw new TypeError("Callback must be a function.");
    }
    void this.cpAsync(source, destination, options).then(
      () => done(null),
      (error: unknown) => done(asError(error)),
    );
  }

  existsSync(path: string): boolean {
    return this.backend.exists(path);
  }

  exists(path: string, callback: (exists: boolean) => void): void {
    queueMicrotask(() => callback(this.existsSync(path)));
  }

  createReadStream(path: string, options: StreamOptions = {}): ReadStream {
    return new ReadStream(this, path, options);
  }

  createWriteStream(path: string, options: StreamOptions = {}): WriteStream {
    return new WriteStream(this, path, options);
  }

  openAsBlob(path: string, options: { type?: string } = {}): Promise<Blob> {
    return Promise.resolve().then(() => this.openAsBlobSync(path, options));
  }

  openAsBlobSync(path: string, options: { type?: string } = {}): Blob {
    return new Blob([new Uint8Array(this.backend.readFile(path))], {
      type: options.type,
    });
  }

  globSync(
    pattern: string | string[],
    options: GlobOptions = {},
  ): Array<string | Dirent> {
    const cwd = pathModule.resolve("/", options.cwd ?? "/");
    const patterns = Array.isArray(pattern) ? pattern : [pattern];
    const matches = new Map<string, Dirent>();
    const exclusions = Array.isArray(options.exclude) ? options.exclude : [];

    if (this.backend.stat(cwd).kind !== "directory") {
      throw new FsError(
        "ENOTDIR",
        "Glob working directory must be a directory",
        cwd,
        "glob",
      );
    }

    for (const item of patterns) {
      const absolutePattern = item.startsWith("/");
      const base = absolutePattern ? "/" : cwd;
      const segments = item.split("/").filter(Boolean);

      const visit = (directory: string, segmentIndex: number): void => {
        if (segmentIndex >= segments.length) {
          if (directory !== base && this.backend.exists(directory)) {
            const relativePath = absolutePattern
              ? directory
              : pathModule.relative(cwd, directory);
            if (
              !exclusions.includes(relativePath) &&
              !(
                typeof options.exclude === "function" &&
                options.exclude(relativePath)
              )
            ) {
              const details = this.backend.lstat(directory);
              matches.set(
                relativePath,
                new Dirent(
                  pathModule.basename(directory),
                  pathModule.dirname(directory),
                  details.kind,
                  details.ino,
                ),
              );
            }
          }
          return;
        }

        const segment = segments[segmentIndex];
        if (segment === "**") {
          visit(directory, segmentIndex + 1);
          for (const entry of this.backend.readdir(directory)) {
            if (entry.name.startsWith(".")) {
              continue;
            }
            const candidate = pathModule.resolve(directory, entry.name);
            if (segmentIndex === segments.length - 1) {
              visit(candidate, segments.length);
            }
            if (entry.kind === "directory") {
              visit(candidate, segmentIndex);
            }
          }
          return;
        }

        const hasMagic =
          segment.includes("*") ||
          segment.includes("?") ||
          segment.includes("[");
        const entries = hasMagic
          ? this.backend.readdir(directory)
          : [
              {
                name: segment,
                kind: this.backend.exists(
                  pathModule.resolve(directory, segment),
                )
                  ? this.backend.lstat(pathModule.resolve(directory, segment))
                      .kind
                  : ("file" as const),
                ino: -1,
                parentPath: directory,
              },
            ];
        for (const entry of entries) {
          if (
            (hasMagic && !segmentMatches(segment, entry.name)) ||
            (entry.name.startsWith(".") && !segment.startsWith("."))
          ) {
            continue;
          }
          const candidate = pathModule.resolve(directory, entry.name);
          if (!this.backend.exists(candidate)) {
            continue;
          }
          if (segmentIndex === segments.length - 1) {
            visit(candidate, segments.length);
          } else if (entry.kind === "directory") {
            visit(candidate, segmentIndex + 1);
          }
        }
      };

      visit(base, 0);
    }

    return [...matches.entries()].map(([match, entry]) =>
      options.withFileTypes ? entry : match,
    );
  }

  glob(
    pattern: string | string[],
    callback: Callback<Array<string | Dirent>>,
  ): void;
  glob(
    pattern: string | string[],
    options?: GlobOptions,
  ): AsyncIterableIterator<string | Dirent>;
  glob(
    pattern: string | string[],
    options: GlobOptions,
    callback: Callback<Array<string | Dirent>>,
  ): void;
  glob(
    pattern: string | string[],
    optionsOrCallback: GlobOptions | Callback<Array<string | Dirent>> = {},
    callback?: Callback<Array<string | Dirent>>,
  ): void | AsyncIterableIterator<string | Dirent> {
    const options =
      typeof optionsOrCallback === "function" ? {} : optionsOrCallback;
    const done =
      typeof optionsOrCallback === "function" ? optionsOrCallback : callback;
    if (done) {
      this.callback(done, () => this.globSync(pattern, options));
      return;
    }
    const matches = this.globSync(pattern, options);
    return (async function* () {
      yield* matches;
    })();
  }

  watch(
    path: string,
    listener?: (eventType: string, filename: string | null) => void,
  ): FSWatcher;
  watch(
    path: string,
    options: WatchOptions,
    listener?: (eventType: string, filename: string | null) => void,
  ): FSWatcher;
  watch(
    path: string,
    optionsOrListener:
      | WatchOptions
      | ((eventType: string, filename: string | null) => void) = {},
    listener?: (eventType: string, filename: string | null) => void,
  ): FSWatcher {
    const options =
      typeof optionsOrListener === "function" ? {} : optionsOrListener;
    const callback =
      typeof optionsOrListener === "function" ? optionsOrListener : listener;
    this.backend.stat(path);
    let watcher: FSWatcher;
    const stop = this.backend.watch(
      path,
      (eventType, filename) => {
        callback?.(eventType, filename);
        watcher.emit("change", eventType, filename);
      },
      options.recursive,
    );
    watcher = new FSWatcher(stop);
    if (options.signal) {
      if (options.signal.aborted) {
        watcher.close();
      } else {
        options.signal.addEventListener("abort", () => watcher.close(), {
          once: true,
        });
      }
    }
    return watcher;
  }

  watchFile(
    path: string,
    listener: (current: Stats, previous: Stats) => void,
  ): this;
  watchFile(
    path: string,
    options: WatchFileOptions,
    listener: (current: Stats, previous: Stats) => void,
  ): this;
  watchFile(
    path: string,
    optionsOrListener:
      WatchFileOptions | ((current: Stats, previous: Stats) => void),
    listener?: (current: Stats, previous: Stats) => void,
  ): this {
    const callback =
      typeof optionsOrListener === "function" ? optionsOrListener : listener;
    if (!callback) {
      throw new TypeError("Listener must be a function.");
    }
    let listeners = this.fileWatchers.get(path);
    if (!listeners) {
      listeners = new Set();
      this.fileWatchers.set(path, listeners);
      this.fileWatcherStats.set(
        path,
        this.backend.exists(path) ? this.statSync(path) : emptyStats(),
      );
      const stop = this.backend.watch(path, () => {
        const current = this.backend.exists(path)
          ? this.statSync(path)
          : emptyStats();
        const previous = this.fileWatcherStats.get(path);
        if (previous) {
          for (const watcher of this.fileWatchers.get(path) ?? []) {
            watcher(current, previous);
          }
        }
        this.fileWatcherStats.set(path, current);
      });
      this.fileWatcherStops.set(path, stop);
    }
    listeners.add(callback);
    return this;
  }

  unwatchFile(
    path: string,
    listener?: (current: Stats, previous: Stats) => void,
  ): this {
    const listeners = this.fileWatchers.get(path);
    if (!listeners) {
      return this;
    }
    if (listener) {
      listeners.delete(listener);
    } else {
      listeners.clear();
    }
    if (listeners.size === 0) {
      this.fileWatcherStops.get(path)?.();
      this.fileWatcherStops.delete(path);
      this.fileWatchers.delete(path);
      this.fileWatcherStats.delete(path);
    }
    return this;
  }

  fchmodSync(fd: number, mode: number): void {
    this.backend.fchmod(fd, mode);
  }

  fchmod(fd: number, mode: number, callback: Callback): void {
    this.callback(callback, () => this.fchmodSync(fd, mode));
  }

  fchownSync(fd: number, uid: number, gid: number): void {
    this.backend.fchown(fd, uid, gid);
  }

  fchown(fd: number, uid: number, gid: number, callback: Callback): void {
    this.callback(callback, () => this.fchownSync(fd, uid, gid));
  }

  fdatasyncSync(fd: number): void {
    this.backend.fdatasync(fd);
  }

  fdatasync(fd: number, callback: Callback): void {
    this.callback(callback, () => this.fdatasyncSync(fd));
  }

  fstatSync(fd: number): Stats {
    return this.stats(this.backend.fstat(fd));
  }

  fstat(fd: number, callback: Callback<Stats>): void {
    this.callback(callback, () => this.fstatSync(fd));
  }

  fsyncSync(fd: number): void {
    this.backend.fsync(fd);
  }

  fsync(fd: number, callback: Callback): void {
    this.callback(callback, () => this.fsyncSync(fd));
  }

  ftruncateSync(fd: number, length = 0): void {
    this.backend.ftruncate(fd, length);
  }

  ftruncate(fd: number, length: number, callback: Callback): void;
  ftruncate(fd: number, callback: Callback): void;
  ftruncate(
    fd: number,
    lengthOrCallback: number | Callback,
    callback?: Callback,
  ): void {
    const length = typeof lengthOrCallback === "number" ? lengthOrCallback : 0;
    this.callback(
      typeof lengthOrCallback === "function" ? lengthOrCallback : callback,
      () => this.ftruncateSync(fd, length),
    );
  }

  futimesSync(fd: number, atime: number | Date, mtime: number | Date): void {
    this.backend.futimes(fd, atime, mtime);
  }

  futimes(
    fd: number,
    atime: number | Date,
    mtime: number | Date,
    callback: Callback,
  ): void {
    this.callback(callback, () => this.futimesSync(fd, atime, mtime));
  }

  linkSync(existingPath: string, newPath: string): void {
    this.backend.link(existingPath, newPath);
  }

  link(existingPath: string, newPath: string, callback: Callback): void {
    this.callback(callback, () => this.linkSync(existingPath, newPath));
  }

  lchmodSync(path: string, mode: number): void {
    this.backend.lchmod(path, mode);
  }

  lchmod(path: string, mode: number, callback: Callback): void {
    this.callback(callback, () => this.lchmodSync(path, mode));
  }

  lchownSync(path: string, uid: number, gid: number): void {
    this.backend.lchown(path, uid, gid);
  }

  lchown(path: string, uid: number, gid: number, callback: Callback): void {
    this.callback(callback, () => this.lchownSync(path, uid, gid));
  }

  lstatSync(path: string): Stats {
    return this.stats(this.backend.lstat(path));
  }

  lstat(path: string, callback: Callback<Stats>): void {
    this.callback(callback, () => this.lstatSync(path));
  }

  lutimesSync(path: string, atime: number | Date, mtime: number | Date): void {
    this.backend.lutimes(path, atime, mtime);
  }

  lutimes(
    path: string,
    atime: number | Date,
    mtime: number | Date,
    callback: Callback,
  ): void {
    this.callback(callback, () => this.lutimesSync(path, atime, mtime));
  }

  mkdirSync(
    path: string,
    options: number | MkdirOptions = {},
  ): string | undefined {
    const settings = typeof options === "number" ? { mode: options } : options;
    return this.backend.mkdir(path, settings.recursive, settings.mode);
  }

  mkdir(path: string, callback: Callback<string | undefined>): void;
  mkdir(
    path: string,
    options: number | MkdirOptions,
    callback: Callback<string | undefined>,
  ): void;
  mkdir(
    path: string,
    optionsOrCallback: number | MkdirOptions | Callback<string | undefined>,
    callback?: Callback<string | undefined>,
  ): void {
    const options =
      typeof optionsOrCallback === "function" ? {} : optionsOrCallback;
    this.callback(
      typeof optionsOrCallback === "function" ? optionsOrCallback : callback,
      () => this.mkdirSync(path, options),
    );
  }

  mkdtempSync(prefix: string): string {
    return this.backend.mkdtemp(prefix);
  }

  mkdtempDisposableSync(prefix: string): DisposableDirectory {
    const directoryPath = this.mkdtempSync(prefix);
    let removed = false;
    const remove = () => {
      if (!removed) {
        this.rmSync(directoryPath, { recursive: true });
        removed = true;
      }
    };
    return {
      path: directoryPath,
      remove,
      [Symbol.dispose]: remove,
    };
  }

  mkdtemp(prefix: string, callback: Callback<string>): void;
  mkdtemp(
    prefix: string,
    options: Encoding | { encoding?: Encoding },
    callback: Callback<string>,
  ): void;
  mkdtemp(
    prefix: string,
    optionsOrCallback: Encoding | { encoding?: Encoding } | Callback<string>,
    callback?: Callback<string>,
  ): void {
    const done =
      typeof optionsOrCallback === "function" ? optionsOrCallback : callback;
    this.callback(done, () => this.mkdtempSync(prefix));
  }

  openSync(path: string, flags = "r", mode: number = 0o666): number {
    return this.backend.open(path, flags, mode);
  }

  open(path: string, callback: Callback<number>): void;
  open(path: string, flags: string, callback: Callback<number>): void;
  open(
    path: string,
    flags: string,
    mode: number,
    callback: Callback<number>,
  ): void;
  open(
    path: string,
    flagsOrCallback: string | Callback<number>,
    modeOrCallback?: number | Callback<number>,
    callback?: Callback<number>,
  ): void {
    const flags = typeof flagsOrCallback === "string" ? flagsOrCallback : "r";
    const mode = typeof modeOrCallback === "number" ? modeOrCallback : 0o666;
    const done =
      typeof flagsOrCallback === "function"
        ? flagsOrCallback
        : typeof modeOrCallback === "function"
          ? modeOrCallback
          : callback;
    this.callback(done, () => this.openSync(path, flags, mode));
  }

  opendirSync(path: string, _options: OpenDirOptions = {}): Dir {
    const entries = this.readdirSync(path, { withFileTypes: true }) as Dirent[];
    return new Dir(path, entries);
  }

  opendir(path: string, callback: Callback<Dir>): void;
  opendir(path: string, options: OpenDirOptions, callback: Callback<Dir>): void;
  opendir(
    path: string,
    optionsOrCallback: OpenDirOptions | Callback<Dir>,
    callback?: Callback<Dir>,
  ): void {
    const options =
      typeof optionsOrCallback === "function" ? {} : optionsOrCallback;
    this.callback(
      typeof optionsOrCallback === "function" ? optionsOrCallback : callback,
      () => this.opendirSync(path, options),
    );
  }

  readSync(
    fd: number,
    buffer: Uint8Array,
    offset = 0,
    length = buffer.length - offset,
    position?: number | null,
  ): number {
    return this.backend.read(fd, buffer, offset, length, position);
  }

  readvSync(
    fd: number,
    buffers: Uint8Array[],
    position?: number | null,
  ): number {
    let bytesRead = 0;
    for (const buffer of buffers) {
      const read = this.readSync(
        fd,
        buffer,
        0,
        buffer.length,
        position == null ? null : position + bytesRead,
      );
      bytesRead += read;
      if (read < buffer.length) {
        break;
      }
    }
    return bytesRead;
  }

  readv(
    fd: number,
    buffers: Uint8Array[],
    callback: Callback<{ bytesRead: number; buffers: Uint8Array[] }>,
  ): void;
  readv(
    fd: number,
    buffers: Uint8Array[],
    position: number | null,
    callback: Callback<{ bytesRead: number; buffers: Uint8Array[] }>,
  ): void;
  readv(
    fd: number,
    buffers: Uint8Array[],
    positionOrCallback:
      number | null | Callback<{ bytesRead: number; buffers: Uint8Array[] }>,
    callback?: Callback<{ bytesRead: number; buffers: Uint8Array[] }>,
  ): void {
    const position =
      typeof positionOrCallback === "function" ? null : positionOrCallback;
    const done =
      typeof positionOrCallback === "function" ? positionOrCallback : callback;
    this.callback(done, () => ({
      bytesRead: this.readvSync(fd, buffers, position),
      buffers,
    }));
  }

  readPromise(
    fd: number,
    buffer: Uint8Array,
    offset = 0,
    length = buffer.length - offset,
    position?: number | null,
  ): Promise<{ bytesRead: number; buffer: Uint8Array }> {
    return Promise.resolve().then(() => ({
      bytesRead: this.readSync(fd, buffer, offset, length, position),
      buffer,
    }));
  }

  read(
    fd: number,
    buffer: Uint8Array,
    callback: Callback<{ bytesRead: number; buffer: Uint8Array }>,
  ): void;
  read(
    fd: number,
    buffer: Uint8Array,
    offset: number,
    length: number,
    callback: Callback<{ bytesRead: number; buffer: Uint8Array }>,
  ): void;
  read(
    fd: number,
    buffer: Uint8Array,
    offset: number,
    length: number,
    position: number | null,
    callback: Callback<{ bytesRead: number; buffer: Uint8Array }>,
  ): void;
  read(
    fd: number,
    buffer: Uint8Array,
    offsetOrCallback:
      number | Callback<{ bytesRead: number; buffer: Uint8Array }>,
    lengthOrCallback?:
      number | Callback<{ bytesRead: number; buffer: Uint8Array }>,
    positionOrCallback?:
      number | null | Callback<{ bytesRead: number; buffer: Uint8Array }>,
    callback?: Callback<{ bytesRead: number; buffer: Uint8Array }>,
  ): void {
    const offset = typeof offsetOrCallback === "number" ? offsetOrCallback : 0;
    const length =
      typeof lengthOrCallback === "number"
        ? lengthOrCallback
        : buffer.length - offset;
    const position =
      typeof positionOrCallback === "number" || positionOrCallback === null
        ? positionOrCallback
        : undefined;
    const done =
      typeof offsetOrCallback === "function"
        ? offsetOrCallback
        : typeof lengthOrCallback === "function"
          ? lengthOrCallback
          : typeof positionOrCallback === "function"
            ? positionOrCallback
            : callback;
    this.callback(done, () => ({
      bytesRead: this.readSync(fd, buffer, offset, length, position),
      buffer,
    }));
  }

  readdirSync(
    path: string,
    options: ReaddirOptions | Encoding = {},
  ): string[] | Dirent[] {
    const settings = typeof options === "string" ? {} : options;
    const entries = this.backend.readdir(path, settings.recursive);
    if (settings.withFileTypes) {
      return entries.map(
        (entry) =>
          new Dirent(entry.name, entry.parentPath, entry.kind, entry.ino),
      );
    }
    return entries.map((entry) => entry.name);
  }

  readdir(path: string, callback: Callback<string[] | Dirent[]>): void;
  readdir(
    path: string,
    options: ReaddirOptions | Encoding,
    callback: Callback<string[] | Dirent[]>,
  ): void;
  readdir(
    path: string,
    optionsOrCallback:
      ReaddirOptions | Encoding | Callback<string[] | Dirent[]>,
    callback?: Callback<string[] | Dirent[]>,
  ): void {
    const options =
      typeof optionsOrCallback === "function" ? {} : optionsOrCallback;
    this.callback(
      typeof optionsOrCallback === "function" ? optionsOrCallback : callback,
      () => this.readdirSync(path, options),
    );
  }

  readFileSync(
    pathOrFd: string | number,
    options?: ReadOptions | Encoding,
  ): Uint8Array | string {
    let data: Uint8Array;
    if (typeof pathOrFd === "number") {
      data = this.readDescriptor(pathOrFd);
    } else {
      const flags = typeof options === "object" ? (options.flag ?? "r") : "r";
      const fd = this.backend.open(pathOrFd, flags);
      try {
        data = this.readDescriptor(fd);
      } finally {
        this.backend.close(fd);
      }
    }
    const encoding = encodingFrom(options);
    return encoding ? decodeData(data, encoding) : data;
  }

  readFile(
    path: string | number,
    callback: Callback<Uint8Array | string>,
  ): void;
  readFile(
    path: string | number,
    options: ReadOptions | Encoding,
    callback: Callback<Uint8Array | string>,
  ): void;
  readFile(
    path: string | number,
    optionsOrCallback: ReadOptions | Encoding | Callback<Uint8Array | string>,
    callback?: Callback<Uint8Array | string>,
  ): void {
    const options =
      typeof optionsOrCallback === "function" ? undefined : optionsOrCallback;
    this.callback(
      typeof optionsOrCallback === "function" ? optionsOrCallback : callback,
      () => this.readFileSync(path, this.withSignal(options)),
    );
  }

  readlinkSync(
    path: string,
    options?: Encoding | "buffer" | { encoding?: Encoding | "buffer" },
  ): string | Uint8Array {
    const value = this.backend.readlink(path);
    return options === "buffer" ||
      (typeof options === "object" && options?.encoding === "buffer")
      ? encodeData(value)
      : value;
  }

  readlink(path: string, callback: Callback<string | Uint8Array>): void;
  readlink(
    path: string,
    options: Encoding | "buffer" | { encoding?: Encoding | "buffer" },
    callback: Callback<string | Uint8Array>,
  ): void;
  readlink(
    path: string,
    optionsOrCallback:
      | Encoding
      | "buffer"
      | { encoding?: Encoding | "buffer" }
      | Callback<string | Uint8Array>,
    callback?: Callback<string | Uint8Array>,
  ): void {
    const options =
      typeof optionsOrCallback === "function" ? undefined : optionsOrCallback;
    this.callback(
      typeof optionsOrCallback === "function" ? optionsOrCallback : callback,
      () => this.readlinkSync(path, options),
    );
  }

  realpathSync(
    path: string,
    options?: Encoding | "buffer" | { encoding?: Encoding | "buffer" },
  ): string | Uint8Array {
    const resolved = this.backend.realpath(path);
    return options === "buffer" ||
      (typeof options === "object" && options?.encoding === "buffer")
      ? encodeData(resolved)
      : resolved;
  }

  realpath(path: string, callback: Callback<string | Uint8Array>): void;
  realpath(
    path: string,
    options: Encoding | "buffer" | { encoding?: Encoding | "buffer" },
    callback: Callback<string | Uint8Array>,
  ): void;
  realpath(
    path: string,
    optionsOrCallback:
      | Encoding
      | "buffer"
      | { encoding?: Encoding | "buffer" }
      | Callback<string | Uint8Array>,
    callback?: Callback<string | Uint8Array>,
  ): void {
    const options =
      typeof optionsOrCallback === "function" ? undefined : optionsOrCallback;
    this.callback(
      typeof optionsOrCallback === "function" ? optionsOrCallback : callback,
      () => this.realpathSync(path, options),
    );
  }

  renameSync(oldPath: string, newPath: string): void {
    this.backend.rename(oldPath, newPath);
  }

  rename(oldPath: string, newPath: string, callback: Callback): void {
    this.callback(callback, () => this.renameSync(oldPath, newPath));
  }

  rmSync(path: string, options: RmOptions = {}): void {
    this.backend.rm(path, options.recursive, options.force);
  }

  rm(path: string, callback: Callback): void;
  rm(path: string, options: RmOptions, callback: Callback): void;
  rm(
    path: string,
    optionsOrCallback: RmOptions | Callback,
    callback?: Callback,
  ): void {
    const options =
      typeof optionsOrCallback === "function" ? {} : optionsOrCallback;
    this.callback(
      typeof optionsOrCallback === "function" ? optionsOrCallback : callback,
      () => this.rmSync(path, options),
    );
  }

  rmdirSync(path: string, options: { recursive?: boolean } = {}): void {
    this.backend.rmdir(path, options.recursive);
  }

  rmdir(path: string, callback: Callback): void;
  rmdir(
    path: string,
    options: { recursive?: boolean },
    callback: Callback,
  ): void;
  rmdir(
    path: string,
    optionsOrCallback: { recursive?: boolean } | Callback,
    callback?: Callback,
  ): void {
    const options =
      typeof optionsOrCallback === "function" ? {} : optionsOrCallback;
    this.callback(
      typeof optionsOrCallback === "function" ? optionsOrCallback : callback,
      () => this.rmdirSync(path, options),
    );
  }

  statSync(path: string): Stats {
    return this.stats(this.backend.stat(path));
  }

  stat(path: string, callback: Callback<Stats>): void {
    this.callback(callback, () => this.statSync(path));
  }

  statfsSync(path: string): StatFs {
    return this.backend.statfs(path);
  }

  statfs(path: string, callback: Callback<StatFs>): void {
    this.callback(callback, () => this.statfsSync(path));
  }

  symlinkSync(target: string, path: string, _type?: string): void {
    this.backend.symlink(target, path);
  }

  symlink(target: string, path: string, callback: Callback): void;
  symlink(target: string, path: string, type: string, callback: Callback): void;
  symlink(
    target: string,
    path: string,
    typeOrCallback: string | Callback,
    callback?: Callback,
  ): void {
    this.callback(
      typeof typeOrCallback === "function" ? typeOrCallback : callback,
      () =>
        this.symlinkSync(
          target,
          path,
          typeof typeOrCallback === "string" ? typeOrCallback : undefined,
        ),
    );
  }

  truncateSync(path: string, length = 0): void {
    this.backend.truncate(path, length);
  }

  truncate(path: string, callback: Callback): void;
  truncate(path: string, length: number, callback: Callback): void;
  truncate(
    path: string,
    lengthOrCallback: number | Callback,
    callback?: Callback,
  ): void {
    const length = typeof lengthOrCallback === "number" ? lengthOrCallback : 0;
    this.callback(
      typeof lengthOrCallback === "function" ? lengthOrCallback : callback,
      () => this.truncateSync(path, length),
    );
  }

  unlinkSync(path: string): void {
    this.backend.unlink(path);
  }

  unlink(path: string, callback: Callback): void {
    this.callback(callback, () => this.unlinkSync(path));
  }

  utimesSync(path: string, atime: number | Date, mtime: number | Date): void {
    this.backend.utimes(path, atime, mtime);
  }

  utimes(
    path: string,
    atime: number | Date,
    mtime: number | Date,
    callback: Callback,
  ): void {
    this.callback(callback, () => this.utimesSync(path, atime, mtime));
  }

  writeSync(
    fd: number,
    data: FileData,
    offsetOrPosition?: number | null,
    lengthOrEncoding?: number | Encoding,
    position?: number | null,
  ): number {
    const bytes = encodeData(
      data,
      typeof data === "string" && typeof lengthOrEncoding === "string"
        ? lengthOrEncoding
        : undefined,
    );
    if (typeof data === "string") {
      return this.backend.write(
        fd,
        bytes,
        0,
        bytes.length,
        offsetOrPosition ?? null,
      );
    }
    const offset = offsetOrPosition ?? 0;
    const length =
      typeof lengthOrEncoding === "number"
        ? lengthOrEncoding
        : bytes.length - offset;
    return this.backend.write(fd, bytes, offset, length, position);
  }

  writevSync(
    fd: number,
    buffers: Uint8Array[],
    position?: number | null,
  ): number {
    let bytesWritten = 0;
    for (const buffer of buffers) {
      bytesWritten += this.writeSync(
        fd,
        buffer,
        0,
        buffer.length,
        position == null ? null : position + bytesWritten,
      );
    }
    return bytesWritten;
  }

  writev(
    fd: number,
    buffers: Uint8Array[],
    callback: Callback<{ bytesWritten: number; buffers: Uint8Array[] }>,
  ): void;
  writev(
    fd: number,
    buffers: Uint8Array[],
    position: number | null,
    callback: Callback<{ bytesWritten: number; buffers: Uint8Array[] }>,
  ): void;
  writev(
    fd: number,
    buffers: Uint8Array[],
    positionOrCallback:
      number | null | Callback<{ bytesWritten: number; buffers: Uint8Array[] }>,
    callback?: Callback<{ bytesWritten: number; buffers: Uint8Array[] }>,
  ): void {
    const position =
      typeof positionOrCallback === "function" ? null : positionOrCallback;
    const done =
      typeof positionOrCallback === "function" ? positionOrCallback : callback;
    this.callback(done, () => ({
      bytesWritten: this.writevSync(fd, buffers, position),
      buffers,
    }));
  }

  writePromise(
    fd: number,
    data: FileData,
    offset = 0,
    length?: number,
    position?: number | null,
  ): Promise<{ bytesWritten: number; buffer: Uint8Array }> {
    const bytes = encodeData(data);
    return Promise.resolve().then(() => ({
      bytesWritten: this.writeSync(fd, bytes, offset, length, position),
      buffer: bytes,
    }));
  }

  writeFileSync(
    pathOrFd: string | number,
    data: FileData,
    options?: WriteOptions | Encoding,
  ): void {
    const bytes = encodeData(data, encodingFrom(options));
    if (typeof pathOrFd === "number") {
      this.writeSync(pathOrFd, bytes, 0, bytes.length, null);
      return;
    }
    this.backend.writeFile(
      pathOrFd,
      bytes,
      flagFrom(options),
      modeFrom(options),
    );
  }

  writeFile(path: string | number, data: FileData, callback: Callback): void;
  writeFile(
    path: string | number,
    data: FileData,
    options: WriteOptions | Encoding,
    callback: Callback,
  ): void;
  writeFile(
    path: string | number,
    data: FileData,
    optionsOrCallback: WriteOptions | Encoding | Callback,
    callback?: Callback,
  ): void {
    const options =
      typeof optionsOrCallback === "function" ? undefined : optionsOrCallback;
    this.callback(
      typeof optionsOrCallback === "function" ? optionsOrCallback : callback,
      () => this.writeFileSync(path, data, this.withSignal(options)),
    );
  }

  write(
    fd: number,
    data: FileData,
    offsetOrCallback?:
      number | null | Callback<{ bytesWritten: number; buffer: FileData }>,
    lengthOrEncoding?:
      number | Encoding | Callback<{ bytesWritten: number; buffer: FileData }>,
    positionOrCallback?:
      number | null | Callback<{ bytesWritten: number; buffer: FileData }>,
    callback?: Callback<{ bytesWritten: number; buffer: FileData }>,
  ): void {
    const stringData = typeof data === "string";
    const bytes = encodeData(
      data,
      stringData && typeof lengthOrEncoding === "string"
        ? lengthOrEncoding
        : undefined,
    );
    const stringPosition =
      stringData &&
      (typeof offsetOrCallback === "number" || offsetOrCallback === null);
    const offset =
      typeof offsetOrCallback === "number" && !stringPosition
        ? offsetOrCallback
        : 0;
    const length = stringPosition
      ? bytes.length
      : typeof lengthOrEncoding === "number"
        ? lengthOrEncoding
        : bytes.length - offset;
    const position = stringPosition
      ? (offsetOrCallback ?? null)
      : typeof positionOrCallback === "function"
        ? undefined
        : positionOrCallback;
    const done =
      typeof offsetOrCallback === "function"
        ? offsetOrCallback
        : typeof lengthOrEncoding === "function"
          ? lengthOrEncoding
          : typeof positionOrCallback === "function"
            ? positionOrCallback
            : callback;
    this.callback(done, () => ({
      bytesWritten: this.writeSync(fd, bytes, offset, length, position),
      buffer: data,
    }));
  }

  private stats(values: BackendStats): Stats {
    return new Stats(values.kind, values);
  }

  private withSignal<
    T extends ReadOptions | WriteOptions | Encoding | undefined,
  >(options: T): T {
    if (typeof options === "object" && options?.signal?.aborted) {
      const error = new Error("The operation was aborted");
      error.name = "AbortError";
      Object.assign(error, { code: "ABORT_ERR" });
      throw error;
    }
    return options;
  }

  private async cpAsync(
    source: string,
    destination: string,
    options: CpOptions = {},
  ): Promise<void> {
    if (options.filter && !(await options.filter(source, destination))) {
      return;
    }

    const sourceStat = options.dereference
      ? this.statSync(source)
      : this.lstatSync(source);
    if (sourceStat.isDirectory()) {
      if (!options.recursive) {
        throw new FsError(
          "ERR_FS_EISDIR",
          "Recursive copy requires the recursive option",
          source,
          "cp",
        );
      }
      if (!this.backend.exists(destination)) {
        this.mkdirSync(destination, { recursive: true });
      }
      const entries = this.readdirSync(source, {
        withFileTypes: true,
      }) as Dirent[];
      for (const entry of entries) {
        const from = `${source.replace(/\/$/, "")}/${entry.name}`;
        const to = `${destination.replace(/\/$/, "")}/${entry.name}`;
        await this.cpAsync(from, to, options);
      }
      if (options.preserveTimestamps) {
        this.utimesSync(destination, sourceStat.atime, sourceStat.mtime);
      }
      return;
    }
    if (options.force === false && this.backend.exists(destination)) {
      if (options.errorOnExist) {
        throw new FsError("EEXIST", "File already exists", destination, "cp");
      }
      return;
    }
    if (sourceStat.isSymbolicLink() && !options.dereference) {
      if (this.backend.exists(destination)) {
        if (this.lstatSync(destination).isDirectory()) {
          throw new FsError(
            "EISDIR",
            "Cannot replace a directory",
            destination,
            "cp",
          );
        }
        this.unlinkSync(destination);
      }
      this.backend.symlink(this.backend.readlink(source), destination);
      return;
    }
    this.copyFileSync(source, destination, options.mode);
    if (options.preserveTimestamps) {
      this.utimesSync(destination, sourceStat.atime, sourceStat.mtime);
    }
  }

  private async *watchEvents(
    path: string,
    options: WatchOptions = {},
  ): AsyncIterableIterator<{ eventType: string; filename: string | null }> {
    this.backend.stat(path);
    const queue: Array<{ eventType: string; filename: string | null }> = [];
    let wake: (() => void) | undefined;
    const stop = this.backend.watch(
      path,
      (eventType, filename) => {
        queue.push({ eventType, filename });
        wake?.();
      },
      options.recursive,
    );
    const signal = options.signal;
    const onAbort = () => wake?.();
    signal?.addEventListener("abort", onAbort);
    try {
      while (!signal?.aborted) {
        const event = queue.shift();
        if (event) {
          yield event;
          continue;
        }
        await new Promise<void>((resolve) => {
          wake = resolve;
        });
        wake = undefined;
      }
    } finally {
      signal?.removeEventListener("abort", onAbort);
      stop();
    }
  }

  private readDescriptor(fd: number): Uint8Array {
    const chunks: Uint8Array[] = [];
    const buffer = new Uint8Array(64 * 1024);
    let bytesRead: number;
    do {
      bytesRead = this.readSync(fd, buffer, 0, buffer.length, null);
      if (bytesRead > 0) {
        chunks.push(buffer.slice(0, bytesRead));
      }
    } while (bytesRead === buffer.length);
    const result = new Uint8Array(
      chunks.reduce((size, chunk) => size + chunk.length, 0),
    );
    let offset = 0;
    for (const chunk of chunks) {
      result.set(chunk, offset);
      offset += chunk.length;
    }
    return result;
  }

  private callback<T>(
    callback: Callback<T> | undefined,
    operation: () => T,
  ): void {
    if (!callback) {
      throw new TypeError("Callback must be a function.");
    }
    queueMicrotask(() => {
      let value: T;
      try {
        value = operation();
      } catch (error) {
        callback(asError(error));
        return;
      }
      callback(null, value);
    });
  }

  private createPromises(): FsPromises {
    const async = <T>(operation: () => T): Promise<T> =>
      Promise.resolve().then(operation);
    const onPaths = <T>(
      paths: string[],
      write: boolean,
      operation: (fs: FileSystem) => T,
    ): Promise<T> => {
      if (this.backend instanceof MountBackend) {
        return this.backend.runAsync(paths, write, (backend) =>
          operation(new FileSystem(backend)),
        );
      }
      if (this.backend instanceof IndexedDbFsBackend) {
        return this.backend.run(write, (backend) =>
          operation(new FileSystem(backend)),
        );
      }
      return async(() => operation(this));
    };
    return {
      constants: this.constants,
      access: (path, mode) =>
        onPaths([path], false, (fs) => fs.accessSync(path, mode)),
      appendFile: (pathOrFd, data, options) =>
        typeof pathOrFd === "string"
          ? onPaths([pathOrFd], true, (fs) =>
              fs.appendFileSync(pathOrFd, data, this.withSignal(options)),
            )
          : async(() =>
              this.appendFileSync(pathOrFd, data, this.withSignal(options)),
            ),
      chmod: (path, mode) =>
        onPaths([path], true, (fs) => fs.chmodSync(path, mode)),
      chown: (path, uid, gid) =>
        onPaths([path], true, (fs) => fs.chownSync(path, uid, gid)),
      close: (fd) => async(() => this.closeSync(fd)),
      copyFile: async (source, destination, mode = 0) => {
        try {
          await onPaths([source, destination], true, (fs) =>
            fs.copyFileSync(source, destination, mode),
          );
        } catch (error) {
          if (!(error instanceof FsError) || error.code !== "EXDEV") {
            throw error;
          }
          const contents = await this.promises.readFile(source);
          await this.promises.writeFile(destination, contents, {
            flag: mode & this.constants.COPYFILE_EXCL ? "wx" : "w",
          });
        }
      },
      cp: (source, destination, options) =>
        this.cpAsync(source, destination, options),
      fchmod: (fd, mode) => async(() => this.fchmodSync(fd, mode)),
      fchown: (fd, uid, gid) => async(() => this.fchownSync(fd, uid, gid)),
      fdatasync: (fd) => async(() => this.fdatasyncSync(fd)),
      fstat: (fd) => async(() => this.fstatSync(fd)),
      fsync: (fd) => async(() => this.fsyncSync(fd)),
      ftruncate: (fd, length) => async(() => this.ftruncateSync(fd, length)),
      futimes: (fd, atime, mtime) =>
        async(() => this.futimesSync(fd, atime, mtime)),
      lchmod: (path, mode) =>
        onPaths([path], true, (fs) => fs.lchmodSync(path, mode)),
      lchown: (path, uid, gid) =>
        onPaths([path], true, (fs) => fs.lchownSync(path, uid, gid)),
      link: (source, destination) =>
        onPaths([source, destination], true, (fs) =>
          fs.linkSync(source, destination),
        ),
      lstat: (path) => onPaths([path], false, (fs) => fs.lstatSync(path)),
      lutimes: (path, atime, mtime) =>
        onPaths([path], true, (fs) => fs.lutimesSync(path, atime, mtime)),
      mkdir: (path, options) =>
        onPaths([path], true, (fs) => fs.mkdirSync(path, options)),
      mkdtemp: (prefix) =>
        onPaths([prefix], true, (fs) => fs.mkdtempSync(prefix)),
      mkdtempDisposable: (prefix) =>
        async(() => this.mkdtempDisposableSync(prefix)),
      open: async (path, flags, mode) =>
        new FileHandle(this.openSync(path, flags, mode), this, path),
      opendir: (path, options) => async(() => this.opendirSync(path, options)),
      readFile: (path, options) =>
        typeof path === "string"
          ? onPaths(
              [path],
              typeof options === "object" && /^[wa]/.test(options.flag ?? "r"),
              (fs) => fs.readFileSync(path, this.withSignal(options)),
            )
          : async(() => this.readFileSync(path, this.withSignal(options))),
      read: (fd, buffer, offset, length, position) =>
        this.readPromise(fd, buffer, offset, length, position),
      readv: (fd, buffers, position) =>
        async(() => ({
          bytesRead: this.readvSync(fd, buffers, position),
          buffers,
        })),
      readlink: (path, options) =>
        onPaths([path], false, (fs) => fs.readlinkSync(path, options)),
      readdir: (path, options) =>
        onPaths([path], false, (fs) => fs.readdirSync(path, options)),
      realpath: (path, options) =>
        onPaths([path], false, (fs) => fs.realpathSync(path, options)),
      rename: (oldPath, newPath) =>
        onPaths([oldPath, newPath], true, (fs) =>
          fs.renameSync(oldPath, newPath),
        ),
      rm: (path, options) =>
        onPaths([path], true, (fs) => fs.rmSync(path, options)),
      rmdir: (path, options) =>
        onPaths([path], true, (fs) => fs.rmdirSync(path, options)),
      stat: (path) => onPaths([path], false, (fs) => fs.statSync(path)),
      statfs: (path) => onPaths([path], false, (fs) => fs.statfsSync(path)),
      symlink: (target, path, type) =>
        onPaths([path], true, (fs) => fs.symlinkSync(target, path, type)),
      truncate: (path, length) =>
        onPaths([path], true, (fs) => fs.truncateSync(path, length)),
      unlink: (path) => onPaths([path], true, (fs) => fs.unlinkSync(path)),
      utimes: (path, atime, mtime) =>
        onPaths([path], true, (fs) => fs.utimesSync(path, atime, mtime)),
      watch: (path, options) => this.watchEvents(path, options),
      glob: (pattern, options) => {
        const matches = this.globSync(pattern, options);
        return (async function* () {
          yield* matches;
        })();
      },
      writeFile: (path, data, options) =>
        typeof path === "string"
          ? onPaths([path], true, (fs) =>
              fs.writeFileSync(path, data, this.withSignal(options)),
            )
          : async(() =>
              this.writeFileSync(path, data, this.withSignal(options)),
            ),
      write: (fd, data, offset, length, position) =>
        this.writePromise(fd, data, offset, length, position),
      writev: (fd, buffers, position) =>
        async(() => ({
          bytesWritten: this.writevSync(fd, buffers, position),
          buffers,
        })),
    };
  }
}

export { ReadStream as FileReadStream, WriteStream as FileWriteStream };

function emitStreamError(stream: FsEventEmitter, error: Error): void {
  if (!stream.emit("error", error)) {
    queueMicrotask(() => {
      throw error;
    });
  }
}

function emptyStats(): Stats {
  return new Stats("file", {
    kind: "file",
    dev: 0,
    ino: 0,
    mode: 0,
    nlink: 0,
    uid: 0,
    gid: 0,
    size: 0,
    atimeMs: 0,
    mtimeMs: 0,
    ctimeMs: 0,
    birthtimeMs: 0,
  });
}

function asError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

function encodingFrom(
  options?:
    | ReadOptions
    | WriteOptions
    | Encoding
    | { encoding?: Encoding | "buffer" }
    | null,
): Encoding | undefined {
  if (typeof options === "string") {
    return options;
  }
  return options?.encoding && options.encoding !== "buffer"
    ? options.encoding
    : undefined;
}

function modeFrom(options?: WriteOptions | Encoding): number | undefined {
  return typeof options === "object" ? options.mode : undefined;
}

function flagFrom(options?: WriteOptions | Encoding): string {
  return typeof options === "object" ? (options.flag ?? "w") : "w";
}

function encodeData(data: FileData, encoding: Encoding = "utf8"): Uint8Array {
  if (typeof data === "string") {
    if (encoding === "hex") {
      const clean = data.replace(/\s+/g, "");
      if (clean.length % 2 !== 0 || !/^[\da-f]*$/i.test(clean)) {
        throw new TypeError("Invalid hex string.");
      }
      return Uint8Array.from({ length: clean.length / 2 }, (_, index) =>
        Number.parseInt(clean.slice(index * 2, index * 2 + 2), 16),
      );
    }
    if (encoding === "base64") {
      const binary = atob(data);
      return Uint8Array.from(binary, (character) => character.charCodeAt(0));
    }
    if (
      encoding === "ascii" ||
      encoding === "latin1" ||
      encoding === "binary"
    ) {
      const mask = encoding === "ascii" ? 0x7f : 0xff;
      return Uint8Array.from(
        { length: data.length },
        (_, index) => data.charCodeAt(index) & mask,
      );
    }
    if (
      encoding === "ucs2" ||
      encoding === "ucs-2" ||
      encoding === "utf16le" ||
      encoding === "utf-16le"
    ) {
      const result = new Uint8Array(data.length * 2);
      for (let index = 0; index < data.length; index += 1) {
        const code = data.charCodeAt(index);
        result[index * 2] = code & 0xff;
        result[index * 2 + 1] = code >> 8;
      }
      return result;
    }
    return new TextEncoder().encode(data);
  }
  if (data instanceof Uint8Array) {
    return data.slice();
  }
  if (data instanceof ArrayBuffer) {
    return new Uint8Array(data.slice(0));
  }
  return new Uint8Array(
    data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength),
  );
}

function decodeData(data: Uint8Array, encoding: Encoding): string {
  if (encoding === "hex") {
    return Array.from(data, (byte) => byte.toString(16).padStart(2, "0")).join(
      "",
    );
  }
  if (encoding === "base64") {
    let binary = "";
    for (const byte of data) {
      binary += String.fromCharCode(byte);
    }
    return btoa(binary);
  }
  if (encoding === "ascii" || encoding === "latin1" || encoding === "binary") {
    return Array.from(data, (byte) =>
      String.fromCharCode(encoding === "ascii" ? byte & 0x7f : byte),
    ).join("");
  }
  if (
    encoding === "ucs2" ||
    encoding === "ucs-2" ||
    encoding === "utf16le" ||
    encoding === "utf-16le"
  ) {
    const usableLength = data.length - (data.length % 2);
    let value = "";
    for (let index = 0; index < usableLength; index += 2) {
      value += String.fromCharCode(data[index] | (data[index + 1] << 8));
    }
    return value;
  }
  return new TextDecoder("utf-8").decode(data);
}

function segmentMatches(pattern: string, value: string): boolean {
  let expression = "^";
  for (let index = 0; index < pattern.length; index += 1) {
    const character = pattern[index];
    if (character === "*") {
      expression += ".*";
    } else if (character === "?") {
      expression += ".";
    } else if (character === "[") {
      const end = pattern.indexOf("]", index + 1);
      if (end < 0) {
        expression += "\\[";
      } else {
        expression += pattern.slice(index, end + 1);
        index = end;
      }
    } else {
      expression += character.replace(/[|\\{}()[\]^$+?.]/g, "\\$&");
    }
  }
  expression += "$";
  return new RegExp(expression).test(value);
}
