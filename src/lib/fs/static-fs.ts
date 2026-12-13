import path from "../path";
import { FsError, type FsBackend } from "./backend";
import { InMemoryFsBackend } from "./in-memory-fs";

export type StaticFsManifest = Readonly<Record<string, string>>;
export type StaticFsFetcher = (url: string) => Promise<Response>;

interface StaticAsset {
  path: string;
  url: string;
}

interface LoadedAsset extends StaticAsset {
  contents: Uint8Array;
}

function parseManifest(manifest: StaticFsManifest): StaticAsset[] {
  if (!manifest || typeof manifest !== "object" || Array.isArray(manifest)) {
    throw new TypeError("Static filesystem manifest must be an object.");
  }

  const paths = new Set<string>();
  const assets = Object.entries(manifest).map(([virtualPath, url]) => {
    if (!path.isAbsolute(virtualPath)) {
      throw new TypeError(
        `Static filesystem path must be absolute: ${virtualPath}`,
      );
    }
    const normalizedPath = path.resolve("/", virtualPath);
    if (normalizedPath !== virtualPath || normalizedPath === "/") {
      throw new TypeError(`Invalid static filesystem path: ${virtualPath}`);
    }
    if (typeof url !== "string" || !url.trim()) {
      throw new TypeError(`Static asset URL is missing for: ${virtualPath}`);
    }
    if (paths.has(normalizedPath)) {
      throw new TypeError(
        `Duplicate static filesystem path: ${normalizedPath}`,
      );
    }
    paths.add(normalizedPath);
    return { path: normalizedPath, url };
  });

  for (const asset of assets) {
    let parent = path.dirname(asset.path);
    while (parent !== "/") {
      if (paths.has(parent)) {
        throw new TypeError(
          `Static filesystem file cannot contain another file: ${parent}`,
        );
      }
      parent = path.dirname(parent);
    }
  }

  return assets;
}

export class StaticFsBackend extends InMemoryFsBackend implements FsBackend {
  private constructor() {
    super();
  }

  static async create(
    manifest: StaticFsManifest,
    fetcher: StaticFsFetcher = fetch,
  ): Promise<StaticFsBackend> {
    const assets = parseManifest(manifest);
    const loadedAssets: LoadedAsset[] = await Promise.all(
      assets.map(async (asset) => {
        const response = await fetcher(asset.url);
        if (!response.ok) {
          throw new Error(
            `Could not fetch static asset "${asset.url}" (${response.status}).`,
          );
        }
        return {
          ...asset,
          contents: new Uint8Array(await response.arrayBuffer()),
        };
      }),
    );

    const backend = new StaticFsBackend();
    backend.loadAssets(loadedAssets);
    return backend;
  }

  private loadAssets(assets: LoadedAsset[]): void {
    assets.sort((left, right) => left.path.localeCompare(right.path));
    for (const asset of assets) {
      const parent = path.dirname(asset.path);
      if (!this.exists(parent)) {
        super.mkdir(parent, true, 0o555);
      }
      const descriptor = super.open(asset.path, "wx", 0o444);
      try {
        super.write(descriptor, asset.contents, 0, asset.contents.length, 0);
      } finally {
        super.close(descriptor);
      }
    }
    super.chmod("/", 0o555);
  }

  private readOnlyError(pathname?: string, syscall = "write"): never {
    const message = pathname
      ? `EROFS: read-only file system, ${syscall} '${pathname}'`
      : `EROFS: read-only file system, ${syscall}`;
    throw new FsError("EROFS", message, pathname, syscall);
  }

  override appendFile(
    pathname: string,
    _data: Uint8Array,
    _mode?: number,
  ): void {
    this.readOnlyError(pathname, "append");
  }

  override chmod(pathname: string, _mode: number): void {
    this.readOnlyError(pathname, "chmod");
  }

  override chown(pathname: string, _uid: number, _gid: number): void {
    this.readOnlyError(pathname, "chown");
  }

  override copyFile(
    _source: string,
    destination: string,
    _mode?: number,
  ): void {
    this.readOnlyError(destination, "copyfile");
  }

  override fchmod(_fd: number, _mode: number): void {
    this.readOnlyError(undefined, "fchmod");
  }

  override fchown(_fd: number, _uid: number, _gid: number): void {
    this.readOnlyError(undefined, "fchown");
  }

  override ftruncate(_fd: number, _length?: number): void {
    this.readOnlyError(undefined, "ftruncate");
  }

  override futimes(
    _fd: number,
    _atime: number | Date,
    _mtime: number | Date,
  ): void {
    this.readOnlyError(undefined, "futimes");
  }

  override link(_existingPath: string, newPath: string): void {
    this.readOnlyError(newPath, "link");
  }

  override lchmod(pathname: string, _mode: number): void {
    this.readOnlyError(pathname, "lchmod");
  }

  override lchown(pathname: string, _uid: number, _gid: number): void {
    this.readOnlyError(pathname, "lchown");
  }

  override lutimes(
    pathname: string,
    _atime: number | Date,
    _mtime: number | Date,
  ): void {
    this.readOnlyError(pathname, "lutimes");
  }

  override mkdir(
    pathname: string,
    _recursive?: boolean,
    _mode?: number,
  ): string | undefined {
    this.readOnlyError(pathname, "mkdir");
  }

  override mkdtemp(prefix: string): string {
    this.readOnlyError(prefix, "mkdtemp");
  }

  override open(pathname: string, flags: string, mode?: number): number {
    if (flags !== "r" && flags !== "rs" && flags !== "sr") {
      this.readOnlyError(pathname, "open");
    }
    return super.open(pathname, flags === "sr" ? "r" : flags, mode);
  }

  override rename(_oldPath: string, newPath: string): void {
    this.readOnlyError(newPath, "rename");
  }

  override rm(pathname: string, _recursive?: boolean, _force?: boolean): void {
    this.readOnlyError(pathname, "rm");
  }

  override rmdir(pathname: string, _recursive?: boolean): void {
    this.readOnlyError(pathname, "rmdir");
  }

  override symlink(_target: string, pathname: string): void {
    this.readOnlyError(pathname, "symlink");
  }

  override truncate(pathname: string, _length?: number): void {
    this.readOnlyError(pathname, "truncate");
  }

  override unlink(pathname: string): void {
    this.readOnlyError(pathname, "unlink");
  }

  override utimes(
    pathname: string,
    _atime: number | Date,
    _mtime: number | Date,
  ): void {
    this.readOnlyError(pathname, "utimes");
  }

  override write(
    _fd: number,
    _data: Uint8Array,
    _offset: number,
    _length: number,
    _position?: number | null,
  ): number {
    this.readOnlyError(undefined, "write");
  }

  override writeFile(
    pathname: string,
    _data: Uint8Array,
    _flags?: string,
    _mode?: number,
  ): void {
    this.readOnlyError(pathname, "write");
  }
}
