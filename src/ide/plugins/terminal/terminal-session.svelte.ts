import { FsError, fs } from "../../../lib/fs/index.ts";
import path from "../../../lib/path.ts";
import {
  fileStorageRoot,
  listFiles,
  mountHome,
} from "../../files/file-storage.ts";
import type { TranslationKey } from "../../preferences/language.ts";

type TerminalEntry = {
  kind: "command" | "output" | "error";
  text: string;
};

function parseCommand(
  source: string,
  translate: (key: TranslationKey) => string,
): string[] {
  const words: string[] = [];
  let word = "";
  let started = false;
  let quote = "";
  let escaped = false;

  for (const character of source) {
    if (escaped) {
      word += character;
      escaped = false;
    } else if (character === "\\" && quote !== "'") {
      escaped = true;
      started = true;
    } else if (quote) {
      if (character === quote) {
        quote = "";
      } else {
        word += character;
      }
    } else if (character === "'" || character === '"') {
      quote = character;
      started = true;
    } else if (/\s/.test(character)) {
      if (started) {
        words.push(word);
        word = "";
        started = false;
      }
    } else {
      word += character;
      started = true;
    }
  }

  if (quote || escaped) {
    throw new Error(translate("terminalIncompleteCommand"));
  }
  if (started) {
    words.push(word);
  }
  return words;
}

export class TerminalSession {
  currentDirectory = $state(fileStorageRoot);
  entries: TerminalEntry[] = $state([]);
  busy = $state(false);
  focusRequest = $state(0);

  constructor(private translate: (key: TranslationKey) => string) {}

  get commandLabel() {
    return this.translate("terminalCommand");
  }

  private resolvePath(input: string) {
    if (input === "~" || input.startsWith("~/")) {
      return path.resolve(fileStorageRoot, input.slice(2));
    }
    return path.resolve(this.currentDirectory, input);
  }

  private async execute(command: string, args: string[]): Promise<string> {
    switch (command) {
      case "echo":
        return args.join(" ");
      case "ls": {
        if (args.length > 1) {
          throw new Error(this.translate("terminalLsUsage"));
        }
        const entries = await listFiles(
          this.resolvePath(args[0] ?? this.currentDirectory),
        );
        return entries
          .map(
            (entry) => `${entry.name}${entry.kind === "directory" ? "/" : ""}`,
          )
          .join("\n");
      }
      case "cd": {
        if (args.length > 1) {
          throw new Error(this.translate("terminalCdUsage"));
        }
        const directory = this.resolvePath(args[0] ?? fileStorageRoot);
        await mountHome();
        if (!(await fs.promises.stat(directory)).isDirectory()) {
          throw new FsError(
            "ENOTDIR",
            `ENOTDIR: ${this.translate("terminalNotDirectory").replace("{path}", directory)}`,
            directory,
            "chdir",
          );
        }
        this.currentDirectory = directory;
        return "";
      }
      default:
        throw new Error(
          this.translate("terminalUnknownCommand").replace(
            "{command}",
            command,
          ),
        );
    }
  }

  async submit(source: string): Promise<void> {
    if (this.busy) {
      throw new Error(this.translate("terminalBusy"));
    }
    if (!source.trim()) {
      return;
    }
    this.busy = true;
    this.entries.push({
      kind: "command",
      text: `${this.currentDirectory} $ ${source}`,
    });
    try {
      const [command, ...args] = parseCommand(source, this.translate);
      const output = await this.execute(command, args);
      if (output || command === "echo") {
        this.entries.push({ kind: "output", text: output });
      }
    } catch (error) {
      this.entries.push({
        kind: "error",
        text: error instanceof Error ? error.message : String(error),
      });
    } finally {
      this.busy = false;
    }
  }
}
