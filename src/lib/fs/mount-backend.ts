import path from "../path";
import {
  FsError,
  type BackendDirent,
  type BackendFsStats,
  type BackendStats,
  type FsBackend,
} from "./backend-contract";
import { InMemoryFsBackend } from "./in-memory-backend";
import { IndexedDbFsBackend } from "./indexeddb-backend";

interface ResolvedPath {
  backend: FsBackend;
  mountPoint: string;
  path: string;
}

interface MountedDescriptor {
  backend: FsBackend;
  fd: number;
}

const COPYFILE_EXCL = 1;

function canonical(pathname: string): string {
  return path.resolve("/", pathname);
}

function isWithin(pathname: string, directory: string): boolean {
  return (
    directory === "/" ||
    pathname === directory ||
    pathname.startsWith(`${directory}/`)
  );
}

function toOuterPath(mountPoint: string, innerPath: string): string {
  return mountPoint === "/" ? innerPath : path.join(mountPoint, innerPath);
}

/**
 * Routes paths to the backend mounted at the longest matching mount point.
 * Paths outside every mount point are handled by the root backend.
 */
export class MountBackend implements FsBackend {
  private readonly mounts = new Map<string, FsBackend>();
  private readonly descriptors = new Map<number, MountedDescriptor>();
  private nextDescriptor = 3;

  constructor(readonly root: FsBackend = new InMemoryFsBackend()) {}

  mount(mountPoint: string, backend: FsBackend): void {
    const target = canonical(mountPoint);
    if (target === "/") {
      throw this.error("EBUSY", target, "mount");
    }
    for (const existing of this.mounts.keys()) {
      if (isWithin(target, existing) || isWithin(existing, target)) {
        throw this.error("EBUSY", target, "mount");
      }
    }
    const parent = this.resolve(target);
    if (parent.backend.exists(parent.path)) {
      if (parent.backend.stat(parent.path).kind !== "directory") {
        throw this.error("ENOTDIR", target, "mount");
      }
    } else {
      this.call(parent, () => parent.backend.mkdir(parent.path, true));
    }
    this.mounts.set(target, backend);
  }

  unmount(mountPoint: string): void {
    const target = canonical(mountPoint);
    const backend = this.mounts.get(target);
    if (!backend) {
      throw this.error("EINVAL", target, "umount");
    }
    for (const descriptor of this.descriptors.values()) {
      if (descriptor.backend === backend) {
        throw this.error("EBUSY", target, "umount");
      }
    }
    this.mounts.delete(target);
  }

  mountPoints(): string[] {
    return [...this.mounts.keys()].sort();
  }

  runAsync<T>(
    paths: string[],
    write: boolean,
    operation: (backend: MountBackend) => T,
  ): Promise<T> {
    const resolved = paths.map((pathname) => this.resolve(pathname));
    const indexed = resolved.find(
      (item) => item.backend instanceof IndexedDbFsBackend,
    );
    if (!indexed) {
      return Promise.resolve().then(() => operation(this));
    }
    if (resolved.some((item) => item.backend !== indexed.backend)) {
      return Promise.reject(this.error("EXDEV", paths[0], "operation"));
    }
    const backend = indexed.backend;
    if (!(backend instanceof IndexedDbFsBackend)) {
      throw new Error("Expected IndexedDB backend");
    }
    return backend.run(write, (transactionBackend) => {
      const transactionMount = new MountBackend(this.root);
      for (const [point, mounted] of this.mounts) {
        transactionMount.mounts.set(
          point,
          mounted === backend ? transactionBackend : mounted,
        );
      }
      return operation(transactionMount);
    });
  }

  access(pathname: string, mode?: number): void {
    this.route(pathname, (backend, inner) => backend.access(inner, mode));
  }

  appendFile(pathname: string, data: Uint8Array, mode?: number): void {
    this.route(pathname, (backend, inner) =>
      backend.appendFile(inner, data, mode),
    );
  }

  chmod(pathname: string, mode: number): void {
    this.route(pathname, (backend, inner) => backend.chmod(inner, mode));
  }

  chown(pathname: string, uid: number, gid: number): void {
    this.route(pathname, (backend, inner) => backend.chown(inner, uid, gid));
  }

  close(fd: number): void {
    const descriptor = this.getDescriptor(fd);
    descriptor.backend.close(descriptor.fd);
    this.descriptors.delete(fd);
  }

  copyFile(source: string, destination: string, mode = 0): void {
    const from = this.resolve(source);
    const to = this.resolve(destination);
    if (from.backend === to.backend) {
      this.call(from, () => from.backend.copyFile(from.path, to.path, mode));
      return;
    }
    const contents = this.call(from, () => from.backend.readFile(from.path));
    this.call(to, () => {
      if (mode & COPYFILE_EXCL && to.backend.exists(to.path)) {
        throw this.error("EEXIST", to.path, "copyfile");
      }
      to.backend.writeFile(to.path, contents);
    });
  }

  exists(pathname: string): boolean {
    const resolved = this.resolve(pathname);
    return resolved.backend.exists(resolved.path);
  }

  fchmod(fd: number, mode: number): void {
    this.withDescriptor(fd, (backend, inner) => backend.fchmod(inner, mode));
  }

  fchown(fd: number, uid: number, gid: number): void {
    this.withDescriptor(fd, (backend, inner) =>
      backend.fchown(inner, uid, gid),
    );
  }

  fdatasync(fd: number): void {
    this.withDescriptor(fd, (backend, inner) => backend.fdatasync(inner));
  }

  fstat(fd: number): BackendStats {
    return this.withDescriptor(fd, (backend, inner) => backend.fstat(inner));
  }

  fsync(fd: number): void {
    this.withDescriptor(fd, (backend, inner) => backend.fsync(inner));
  }

  ftruncate(fd: number, length?: number): void {
    this.withDescriptor(fd, (backend, inner) =>
      backend.ftruncate(inner, length),
    );
  }

  futimes(fd: number, atime: number | Date, mtime: number | Date): void {
    this.withDescriptor(fd, (backend, inner) =>
      backend.futimes(inner, atime, mtime),
    );
  }

  link(existingPath: string, newPath: string): void {
    const from = this.resolve(existingPath);
    const to = this.resolve(newPath);
    if (from.backend !== to.backend) {
      throw this.error("EXDEV", canonical(newPath), "link");
    }
    this.call(from, () => from.backend.link(from.path, to.path));
  }

  lchmod(pathname: string, mode: number): void {
    this.route(pathname, (backend, inner) => backend.lchmod(inner, mode));
  }

  lchown(pathname: string, uid: number, gid: number): void {
    this.route(pathname, (backend, inner) => backend.lchown(inner, uid, gid));
  }

  lstat(pathname: string): BackendStats {
    return this.route(pathname, (backend, inner) => backend.lstat(inner));
  }

  lutimes(pathname: string, atime: number | Date, mtime: number | Date): void {
    this.route(pathname, (backend, inner) =>
      backend.lutimes(inner, atime, mtime),
    );
  }

  mkdir(pathname: string, recursive?: boolean, mode?: number) {
    const resolved = this.resolve(pathname);
    const created = this.call(resolved, () =>
      resolved.backend.mkdir(resolved.path, recursive, mode),
    );
    return created === undefined
      ? undefined
      : toOuterPath(resolved.mountPoint, created);
  }

  mkdtemp(prefix: string): string {
    const resolved = this.resolve(prefix);
    const suffix = prefix.endsWith("/") ? "/" : "";
    return toOuterPath(
      resolved.mountPoint,
      this.call(resolved, () =>
        resolved.backend.mkdtemp(`${resolved.path}${suffix}`),
      ),
    );
  }

  open(pathname: string, flags: string, mode?: number): number {
    const resolved = this.resolve(pathname);
    const fd = this.call(resolved, () =>
      resolved.backend.open(resolved.path, flags, mode),
    );
    const descriptor = this.nextDescriptor++;
    this.descriptors.set(descriptor, { backend: resolved.backend, fd });
    return descriptor;
  }

  read(
    fd: number,
    buffer: Uint8Array,
    offset: number,
    length: number,
    position?: number | null,
  ): number {
    return this.withDescriptor(fd, (backend, inner) =>
      backend.read(inner, buffer, offset, length, position),
    );
  }

  readFile(pathname: string): Uint8Array {
    return this.route(pathname, (backend, inner) => backend.readFile(inner));
  }

  readlink(pathname: string): string {
    return this.route(pathname, (backend, inner) => backend.readlink(inner));
  }

  readdir(pathname: string, recursive = false): BackendDirent[] {
    const directory = canonical(pathname);
    const resolved = this.resolve(directory);
    const entries = this.call(resolved, () =>
      resolved.backend.readdir(resolved.path, recursive),
    ).map((entry) => this.toOuterDirent(resolved.mountPoint, entry));
    if (!recursive) {
      return entries;
    }

    for (const [mountPoint, backend] of this.mounts) {
      if (mountPoint === directory || !isWithin(mountPoint, directory)) {
        continue;
      }
      if (this.resolve(path.dirname(mountPoint)).backend !== resolved.backend) {
        continue;
      }
      const prefix = path.relative(directory, mountPoint);
      for (const entry of backend.readdir("/", true)) {
        const outer = this.toOuterDirent(mountPoint, entry);
        entries.push({ ...outer, name: `${prefix}/${entry.name}` });
      }
    }
    return entries;
  }

  realpath(pathname: string): string {
    const resolved = this.resolve(pathname);
    return toOuterPath(
      resolved.mountPoint,
      this.call(resolved, () => resolved.backend.realpath(resolved.path)),
    );
  }

  rename(oldPath: string, newPath: string): void {
    this.assertNotBusy(oldPath, "rename", true);
    const from = this.resolve(oldPath);
    const to = this.resolve(newPath);
    if (from.backend !== to.backend) {
      throw this.error("EXDEV", canonical(newPath), "rename");
    }
    this.call(from, () => from.backend.rename(from.path, to.path));
  }

  rm(pathname: string, recursive?: boolean, force?: boolean): void {
    this.assertNotBusy(pathname, "rm", recursive);
    this.route(pathname, (backend, inner) =>
      backend.rm(inner, recursive, force),
    );
  }

  rmdir(pathname: string, recursive?: boolean): void {
    this.assertNotBusy(pathname, "rmdir", recursive);
    this.route(pathname, (backend, inner) => backend.rmdir(inner, recursive));
  }

  stat(pathname: string): BackendStats {
    return this.route(pathname, (backend, inner) => backend.stat(inner));
  }

  statfs(pathname: string): BackendFsStats {
    return this.route(pathname, (backend, inner) => backend.statfs(inner));
  }

  symlink(target: string, pathname: string): void {
    this.route(pathname, (backend, inner) => backend.symlink(target, inner));
  }

  truncate(pathname: string, length?: number): void {
    this.route(pathname, (backend, inner) => backend.truncate(inner, length));
  }

  unlink(pathname: string): void {
    this.route(pathname, (backend, inner) => backend.unlink(inner));
  }

  utimes(pathname: string, atime: number | Date, mtime: number | Date): void {
    this.route(pathname, (backend, inner) =>
      backend.utimes(inner, atime, mtime),
    );
  }

  write(
    fd: number,
    data: Uint8Array,
    offset: number,
    length: number,
    position?: number | null,
  ): number {
    return this.withDescriptor(fd, (backend, inner) =>
      backend.write(inner, data, offset, length, position),
    );
  }

  writeFile(
    pathname: string,
    data: Uint8Array,
    flags?: string,
    mode?: number,
  ): void {
    this.route(pathname, (backend, inner) =>
      backend.writeFile(inner, data, flags, mode),
    );
  }

  watch(
    pathname: string,
    listener: (eventType: string, filename: string) => void,
    recursive?: boolean,
  ): () => void {
    return this.route(pathname, (backend, inner) =>
      backend.watch(inner, listener, recursive),
    );
  }

  private resolve(pathname: string): ResolvedPath {
    const absolute = canonical(pathname);
    let mountPoint = "/";
    let backend = this.root;
    for (const [candidate, candidateBackend] of this.mounts) {
      if (
        isWithin(absolute, candidate) &&
        candidate.length > mountPoint.length
      ) {
        mountPoint = candidate;
        backend = candidateBackend;
      }
    }
    const inner =
      mountPoint === "/"
        ? absolute
        : `/${path.relative(mountPoint, absolute)}`.replace(/\/$/, "") || "/";
    return { backend, mountPoint, path: inner };
  }

  private route<T>(
    pathname: string,
    operation: (backend: FsBackend, inner: string) => T,
  ): T {
    const resolved = this.resolve(pathname);
    return this.call(resolved, () =>
      operation(resolved.backend, resolved.path),
    );
  }

  private call<T>(resolved: ResolvedPath, operation: () => T): T {
    try {
      return operation();
    } catch (error) {
      if (
        resolved.mountPoint === "/" ||
        !(error instanceof FsError) ||
        !error.path ||
        !path.isAbsolute(error.path)
      ) {
        throw error;
      }
      const outer = toOuterPath(resolved.mountPoint, error.path);
      throw new FsError(
        error.code,
        error.message.split(`'${error.path}'`).join(`'${outer}'`),
        outer,
        error.syscall,
      );
    }
  }

  private withDescriptor<T>(
    fd: number,
    operation: (backend: FsBackend, inner: number) => T,
  ): T {
    const descriptor = this.getDescriptor(fd);
    return operation(descriptor.backend, descriptor.fd);
  }

  private getDescriptor(fd: number): MountedDescriptor {
    const descriptor = this.descriptors.get(fd);
    if (!descriptor) {
      throw this.error("EBADF", undefined, "fstat");
    }
    return descriptor;
  }

  private assertNotBusy(
    pathname: string,
    syscall: string,
    recursive?: boolean,
  ): void {
    const target = canonical(pathname);
    for (const mountPoint of this.mounts.keys()) {
      if (
        mountPoint === target ||
        (recursive && isWithin(mountPoint, target))
      ) {
        throw this.error("EBUSY", target, syscall);
      }
    }
  }

  private toOuterDirent(
    mountPoint: string,
    entry: BackendDirent,
  ): BackendDirent {
    return {
      ...entry,
      parentPath: toOuterPath(mountPoint, entry.parentPath),
    };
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
}
