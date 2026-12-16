import { Dirent, fs } from "./index.ts";
import path from "../path.ts";

export interface FileEntry {
  name: string;
  path: string;
  kind: "file" | "directory";
}

export async function listDirectory(directory: string): Promise<FileEntry[]> {
  const entries = await fs.promises.readdir(directory, {
    withFileTypes: true,
  });
  return entries
    .filter(
      (entry): entry is Dirent =>
        entry instanceof Dirent && (entry.isFile() || entry.isDirectory()),
    )
    .map((entry): FileEntry => ({
      name: entry.name,
      path: path.join(directory, entry.name),
      kind: entry.isDirectory() ? "directory" : "file",
    }))
    .sort((left, right) => {
      if (left.kind !== right.kind) {
        return left.kind === "directory" ? -1 : 1;
      }
      return left.name.localeCompare(right.name);
    });
}
