export class FileStorageUnavailableError extends Error {
  constructor() {
    super("Browser file storage is unavailable.");
  }
}

const directoryName = "tinyc8";

function withFileStorage<T>(operation: () => Promise<T>): Promise<T> {
  if (!navigator.storage?.getDirectory || !navigator.locks) {
    throw new FileStorageUnavailableError();
  }
  return navigator.locks.request("tinyc8-file-storage", operation);
}

async function writeContents(file: FileSystemFileHandle, contents: string) {
  const writable = await file.createWritable();
  try {
    await writable.write(contents);
    await writable.close();
  } catch (error) {
    try {
      await writable.abort();
    } catch (abortError) {
      console.error("Could not abort the file write.", abortError);
    }
    throw error;
  }
}

export function createFile(
  name: string,
  confirmReplacement: () => boolean,
): Promise<FileSystemFileHandle | null> {
  return withFileStorage(async () => {
    const root = await navigator.storage.getDirectory();
    const directory = await root.getDirectoryHandle(directoryName, {
      create: true,
    });
    let existing: FileSystemFileHandle;
    try {
      existing = await directory.getFileHandle(name);
    } catch (error) {
      if (!(error instanceof DOMException) || error.name !== "NotFoundError") {
        throw error;
      }
      return directory.getFileHandle(name, { create: true });
    }

    if (!confirmReplacement()) {
      return null;
    }
    await writeContents(existing, "");
    return existing;
  });
}

export function listFiles(): Promise<string[]> {
  return withFileStorage(async () => {
    const root = await navigator.storage.getDirectory();
    let directory: FileSystemDirectoryHandle;
    try {
      directory = await root.getDirectoryHandle(directoryName);
    } catch (error) {
      if (error instanceof DOMException && error.name === "NotFoundError") {
        return [];
      }
      throw error;
    }

    const names: string[] = [];
    for await (const entry of directory.values()) {
      if (entry.kind === "file") {
        names.push(entry.name);
      }
    }
    return names.sort();
  });
}

export function openFile(name: string) {
  return withFileStorage(async () => {
    const root = await navigator.storage.getDirectory();
    const directory = await root.getDirectoryHandle(directoryName);
    const handle = await directory.getFileHandle(name);
    const contents = await (await handle.getFile()).text();
    return { handle, contents };
  });
}

export function saveFile(file: FileSystemFileHandle, contents: string) {
  return withFileStorage(() => writeContents(file, contents));
}
