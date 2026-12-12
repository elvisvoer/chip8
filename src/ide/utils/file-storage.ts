import { Dirent, fs } from "../../lib/fs/index.ts";

const directoryPath = "/tinyc8";

function getFilePath(name: string): string {
  if (!name || name === "." || name === ".." || /[/\\\0]/.test(name)) {
    throw new Error("Enter a valid filename without path separators.");
  }
  return `${directoryPath}/${name}`;
}

function ensureDirectory() {
  fs.mkdirSync(directoryPath, { recursive: true });
}

export async function createFile(
  name: string,
  confirmReplacement: () => boolean,
): Promise<string | null> {
  const path = getFilePath(name);
  ensureDirectory();

  if (fs.existsSync(path)) {
    if (!confirmReplacement()) {
      return null;
    }
    await fs.promises.writeFile(path, "");
  } else {
    await fs.promises.writeFile(path, "", { flag: "wx" });
  }
  return path;
}

export async function listFiles(): Promise<string[]> {
  if (!fs.existsSync(directoryPath)) {
    return [];
  }

  const entries = fs.readdirSync(directoryPath, { withFileTypes: true });
  return entries
    .filter(
      (entry): entry is Dirent => entry instanceof Dirent && entry.isFile(),
    )
    .map((entry) => entry.name)
    .sort();
}

export async function openFile(name: string) {
  const path = getFilePath(name);
  const contents = await fs.promises.readFile(path, "utf8");
  if (typeof contents !== "string") {
    throw new TypeError("Expected text file contents.");
  }
  return { path, contents };
}

export function saveFile(path: string, contents: string): Promise<void> {
  const directoryPrefix = `${directoryPath}/`;
  if (!path.startsWith(directoryPrefix)) {
    throw new Error("File is outside the TinyC8 storage directory.");
  }
  getFilePath(path.slice(directoryPrefix.length));
  return fs.promises.writeFile(path, contents);
}
