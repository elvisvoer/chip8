import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fs, mount, StaticFsBackend, unmount } from "./fs/index.ts";
import { Terminal, type TerminalMessageKey } from "./terminal.ts";

function translate(key: TerminalMessageKey) {
  return key === "terminalUnknownCommand"
    ? "{command}: command not found"
    : key;
}

let session: Terminal;

beforeEach(async () => {
  await fs.promises.mkdir("/home/terminal-test/with spaces", {
    recursive: true,
  });
  await fs.promises.writeFile("/home/terminal-test/note.txt", "notes");
  session = new Terminal(translate);
});

afterEach(async () => {
  await fs.promises.rm("/home/terminal-test", { recursive: true });
});

describe("terminal commands", () => {
  it("lists available commands without accessing the filesystem", async () => {
    const prepareFilesystem = vi.fn();
    session = new Terminal(translate, prepareFilesystem);
    await session.submit("help");
    expect(session.entries.at(-1)).toEqual({
      kind: "output",
      text: "help\necho\nls\ncd",
    });
    expect(prepareFilesystem).not.toHaveBeenCalled();
    await session.submit("help echo");
    expect(session.entries.at(-1)).toEqual({
      kind: "error",
      text: "terminalHelpUsage",
    });
  });

  it("echoes quoted, escaped, empty, and literal arguments without executing them", async () => {
    await session.submit(`echo "hello world" 'and more' escaped\\ space`);
    await session.submit("echo");
    await session.submit('echo "<img src=x>" $HOME ; ls');

    expect(session.entries.filter((entry) => entry.kind === "output")).toEqual([
      { kind: "output", text: "hello world and more escaped space" },
      { kind: "output", text: "" },
      { kind: "output", text: "<img src=x> $HOME ; ls" },
    ]);
  });

  it("lists files and folders and navigates relative, absolute, and home paths", async () => {
    await session.submit("cd terminal-test");
    expect(session.currentDirectory).toBe("/home/terminal-test");
    await session.submit("ls");
    expect(session.entries.at(-1)?.text).toBe("with spaces/\nnote.txt");
    await session.submit('cd "with spaces"');
    expect(session.currentDirectory).toBe("/home/terminal-test/with spaces");
    await session.submit("ls ..");
    expect(session.entries.at(-1)?.text).toBe("with spaces/\nnote.txt");
    await session.submit("cd ../..");
    expect(session.currentDirectory).toBe("/home");
    await session.submit("cd /home/terminal-test/./with\\ spaces");
    expect(session.currentDirectory).toBe("/home/terminal-test/with spaces");
    await session.submit("cd ~/terminal-test");
    expect(session.currentDirectory).toBe("/home/terminal-test");
    await session.submit("cd");
    expect(session.currentDirectory).toBe("/home");
    await session.submit("cd /");
    await session.submit("cd ..");
    expect(session.currentDirectory).toBe("/");
  });

  it("browses a mounted read-only volume through the shared filesystem", async () => {
    mount(
      "/terminal-samples",
      await StaticFsBackend.create(
        { "/hello.tc8": "hello.tc8" },
        async () => new Response("clear();"),
      ),
    );
    try {
      await session.submit("ls /");
      expect(session.entries.at(-1)?.text).toContain("terminal-samples/");
      await session.submit("cd /terminal-samples");
      await session.submit("ls");
      expect(session.currentDirectory).toBe("/terminal-samples");
      expect(session.entries.at(-1)?.text).toBe("hello.tc8");
    } finally {
      unmount("/terminal-samples");
    }
  });

  it("reports filesystem errors without changing the working directory", async () => {
    await session.submit("cd /home/terminal-test");
    await session.submit("cd missing");
    expect(session.entries.at(-1)).toMatchObject({
      kind: "error",
      text: expect.stringContaining("ENOENT"),
    });
    await session.submit("cd note.txt");
    expect(session.entries.at(-1)).toMatchObject({
      kind: "error",
      text: expect.stringContaining("ENOTDIR"),
    });
    expect(session.currentDirectory).toBe("/home/terminal-test");
    await session.submit("ls missing");
    expect(session.entries.at(-1)?.kind).toBe("error");
    await session.submit("echo recovered");
    expect(session.entries.at(-1)?.text).toBe("recovered");
  });

  it("reports unsupported commands, malformed quotes, and extra path arguments", async () => {
    for (const [command, error] of [
      ["pwd", "pwd: command not found"],
      ['echo "unfinished', "terminalIncompleteCommand"],
      ["echo trailing\\", "terminalIncompleteCommand"],
      ["cd /home /", "terminalCdUsage"],
      ["ls /home /", "terminalLsUsage"],
    ]) {
      await session.submit(command);
      expect(session.entries.at(-1)).toEqual({ kind: "error", text: error });
      expect(session.currentDirectory).toBe("/home");
    }
    await session.submit("   ");
    expect(session.entries).toHaveLength(10);
  });

  it("prevents overlapping commands from racing the working directory", async () => {
    const pending = session.submit("cd /home/terminal-test");
    await expect(session.submit("ls")).rejects.toThrow("terminalBusy");
    await pending;
    await session.submit("ls");
    expect(session.entries.at(-1)?.text).toBe("with spaces/\nnote.txt");
  });

  it("notifies subscribers about pending and completed commands", async () => {
    const changes: { busy: boolean; directory: string; entries: number }[] = [];
    const unsubscribe = session.subscribe(() => {
      changes.push({
        busy: session.busy,
        directory: session.currentDirectory,
        entries: session.entries.length,
      });
    });
    await session.submit("cd /home/terminal-test");
    expect(changes).toEqual([
      { busy: true, directory: "/home", entries: 1 },
      { busy: false, directory: "/home/terminal-test", entries: 1 },
    ]);
    unsubscribe();
    await session.submit("echo done");
    expect(changes).toHaveLength(2);
  });

  it("reports filesystem initialization errors and retries on the next command", async () => {
    const prepareFilesystem = vi
      .fn()
      .mockRejectedValueOnce(new Error("storage unavailable"))
      .mockResolvedValue(undefined);
    session = new Terminal(translate, prepareFilesystem);
    await session.submit("cd /home/terminal-test");
    expect(session.entries.at(-1)).toEqual({
      kind: "error",
      text: "storage unavailable",
    });
    expect(session.currentDirectory).toBe("/home");
    expect(session.busy).toBe(false);
    await session.submit("cd /home/terminal-test");
    expect(session.currentDirectory).toBe("/home/terminal-test");
  });
});
