import {
  Dirent,
  StaticFsBackend,
  fs,
  mount,
  type StaticFsFetcher,
} from "../../lib/fs/index.ts";
import path from "../../lib/path.ts";
import examples from "./examples.json";

export const fileStorageRoot = "/tinyc8";
export const examplesRoot = "/examples";

let examplesMount: Promise<void> | undefined;

export function mountExamples(
  fetcher?: StaticFsFetcher,
  baseUrl: string = import.meta.env.BASE_URL,
): Promise<void> {
  examplesMount ??= (async () => {
    const manifest = Object.fromEntries(
      Object.entries(examples).map(([file, url]) => [file, `${baseUrl}${url}`]),
    );
    mount(examplesRoot, await StaticFsBackend.create(manifest, fetcher));
  })().catch((error: unknown) => {
    examplesMount = undefined;
    throw error;
  });
  return examplesMount;
}

export interface FileEntry {
  name: string;
  path: string;
  kind: "file" | "directory";
}

function getDirectoryPath(input: string): string {
  if (!path.isAbsolute(input)) {
    throw new Error("Directory path must be absolute.");
  }
  return path.resolve(input);
}

function validateName(name: string) {
  if (!name || name === "." || name === ".." || /[/\\\0]/.test(name)) {
    throw new Error("Enter a valid name without path separators.");
  }
}

function getChildPath(name: string, parentDirectory: string): string {
  validateName(name);
  return path.join(getDirectoryPath(parentDirectory), name);
}

function getFilePath(input: string): string {
  if (!input) {
    throw new Error("File path cannot be empty.");
  }
  const resolvedPath = path.resolve(
    path.isAbsolute(input) ? input : path.join(fileStorageRoot, input),
  );
  validateName(path.basename(resolvedPath));
  return resolvedPath;
}

function ensureDirectory() {
  fs.mkdirSync(fileStorageRoot, { recursive: true });
}

export async function saveNewFile(
  name: string,
  contents: string,
  confirmReplacement: () => boolean,
): Promise<string | null> {
  const filePath = getChildPath(name, fileStorageRoot);
  ensureDirectory();

  const exists = fs.existsSync(filePath);
  if (exists) {
    if (!confirmReplacement()) {
      return null;
    }
  }
  await fs.promises.writeFile(filePath, contents, {
    flag: exists ? "w" : "wx",
  });
  return filePath;
}

export async function createDirectory(
  name: string,
  parentDirectory = fileStorageRoot,
): Promise<string> {
  const newDirectory = getChildPath(name, parentDirectory);
  ensureDirectory();
  fs.mkdirSync(newDirectory);
  return newDirectory;
}

export async function listFiles(
  inputDirectory = fileStorageRoot,
): Promise<FileEntry[]> {
  const currentDirectory = getDirectoryPath(inputDirectory);
  ensureDirectory();
  const entries = fs.readdirSync(currentDirectory, { withFileTypes: true });
  return entries
    .filter(
      (entry): entry is Dirent =>
        entry instanceof Dirent && (entry.isFile() || entry.isDirectory()),
    )
    .map((entry): FileEntry => ({
      name: entry.name,
      path: path.join(currentDirectory, entry.name),
      kind: entry.isDirectory() ? "directory" : "file",
    }))
    .sort((left, right) => {
      if (left.kind !== right.kind) {
        return left.kind === "directory" ? -1 : 1;
      }
      return left.name.localeCompare(right.name);
    });
}

export async function openFile(input: string) {
  const filePath = getFilePath(input);
  const contents = await fs.promises.readFile(filePath, "utf8");
  if (typeof contents !== "string") {
    throw new TypeError("Expected text file contents.");
  }
  let readOnly = false;
  try {
    fs.accessSync(filePath, fs.constants.W_OK);
  } catch {
    readOnly = true;
  }
  return { path: filePath, contents, readOnly };
}

export function saveFile(inputPath: string, contents: string): Promise<void> {
  return fs.promises.writeFile(getFilePath(inputPath), contents);
}
