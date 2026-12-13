import { FsError, type FsBackend } from "./backend-contract";
import {
  InMemoryFsBackend,
  type InMemoryFsSnapshot,
} from "./in-memory-backend";

const unsupported = (): never => {
  throw new FsError(
    "ENOTSUP",
    "Synchronous access to IndexedDB is not supported",
  );
};

class AsyncOnlyBackend implements FsBackend {
  access = unsupported;
  appendFile = unsupported;
  chmod = unsupported;
  chown = unsupported;
  close = unsupported;
  copyFile = unsupported;
  exists = unsupported;
  fchmod = unsupported;
  fchown = unsupported;
  fdatasync = unsupported;
  fstat = unsupported;
  fsync = unsupported;
  ftruncate = unsupported;
  futimes = unsupported;
  link = unsupported;
  lchmod = unsupported;
  lchown = unsupported;
  lstat = unsupported;
  lutimes = unsupported;
  mkdir = unsupported;
  mkdtemp = unsupported;
  open = unsupported;
  read = unsupported;
  readFile = unsupported;
  readlink = unsupported;
  readdir = unsupported;
  realpath = unsupported;
  rename = unsupported;
  rm = unsupported;
  rmdir = unsupported;
  stat = unsupported;
  statfs = unsupported;
  symlink = unsupported;
  truncate = unsupported;
  unlink = unsupported;
  utimes = unsupported;
  write = unsupported;
  writeFile = unsupported;
  watch = unsupported;
}

/**
 * An asynchronous filesystem persisted as one atomic IndexedDB record.
 * Synchronous methods and file descriptors are not supported.
 */
export class IndexedDbFsBackend extends AsyncOnlyBackend {
  private constructor(private readonly database: IDBDatabase) {
    super();
  }

  static create(
    name = "chip8-home",
    factory: IDBFactory = globalThis.indexedDB,
  ): Promise<IndexedDbFsBackend> {
    return new Promise((resolve, reject) => {
      if (!factory) {
        throw new Error("IndexedDB is unavailable");
      }
      const request = factory.open(name, 1);
      let blocked = false;
      request.onupgradeneeded = () => {
        request.result.createObjectStore("filesystem");
      };
      request.onerror = () => reject(request.error);
      request.onblocked = () => {
        blocked = true;
        reject(new Error("IndexedDB open was blocked"));
      };
      request.onsuccess = () => {
        if (blocked) {
          request.result.close();
          return;
        }
        request.result.onversionchange = () => request.result.close();
        resolve(new IndexedDbFsBackend(request.result));
      };
    });
  }

  closeDatabase(): void {
    this.database.close();
  }

  run<T>(write: boolean, operation: (backend: FsBackend) => T): Promise<T> {
    return new Promise((resolve, reject) => {
      const transaction = this.database.transaction(
        "filesystem",
        write ? "readwrite" : "readonly",
      );
      const store = transaction.objectStore("filesystem");
      const request = store.get("root");
      let result: T;
      let operationError: unknown;
      request.onsuccess = () => {
        try {
          const backend = new InMemoryFsBackend();
          if (request.result !== undefined) {
            backend.restore(request.result as InMemoryFsSnapshot);
          }
          result = operation(backend);
          if (write) {
            store.put(backend.snapshot(), "root");
          }
        } catch (error) {
          operationError = error;
          transaction.abort();
        }
      };
      transaction.oncomplete = () => resolve(result);
      transaction.onabort = () =>
        reject(
          operationError ??
            transaction.error ??
            new Error("IndexedDB transaction aborted"),
        );
    });
  }
}
