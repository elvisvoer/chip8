import { describe, expect, it, vi } from "vitest";
import { altShift } from "../shortcut-definitions.ts";
import { createPluginRegistry } from "./registry.ts";
import type { IdePlugin, PluginContext, PluginPanel } from "./types.ts";

function plugin(name: string, overrides: Partial<IdePlugin> = {}): IdePlugin {
  return {
    manifest: { name, version: "1.0.0", description: name, permissions: {} },
    shortcuts: {},
    create: () => ({ commands: [] }),
    ...overrides,
  };
}

const context: PluginContext = {
  source: () => "",
  closeMenus: () => {},
  showPanel: () => {},
  clearError: () => {},
  showError: () => {},
  showErrorMessage: () => {},
  translate: (key) => key,
  initialVisibility: () => false,
};

const panel = {
  id: "test-panel",
  labelKey: "errors",
  closeLabelKey: "closeErrors",
  emptyLabelKey: "noRunErrors",
  defaultLocation: "bottom",
  defaultRect: { x: 0, y: 0, width: 480, height: 240 },
  persistVisibility: false,
  component: () => ({}),
} satisfies PluginPanel;

describe("plugin registry", () => {
  it("rejects duplicate names, panels, and commands", () => {
    expect(() =>
      createPluginRegistry([plugin("one"), plugin("one")], {}),
    ).toThrow("Duplicate plugin name");
    expect(() =>
      createPluginRegistry(
        [
          plugin("one", { panels: [panel] }),
          plugin("two", { panels: [panel] }),
        ],
        {},
      ),
    ).toThrow("Duplicate plugin panel");
    const shortcut = altShift("assembly", "Assembly", "A");
    expect(() =>
      createPluginRegistry(
        [
          plugin("one", { shortcuts: { action: shortcut } }),
          plugin("two", { shortcuts: { action: shortcut } }),
        ],
        {},
      ),
    ).toThrow("Duplicate plugin command");
  });

  it("rejects conflicting default extensions and standalone routes", () => {
    expect(() =>
      createPluginRegistry(
        [
          plugin("one", { defaultFileExtension: ".one" }),
          plugin("two", { defaultFileExtension: ".two" }),
        ],
        {},
      ),
    ).toThrow("Multiple plugins provide a default file extension");
    expect(() =>
      createPluginRegistry(
        [plugin("one", { defaultFileExtension: ".one" })],
        {},
      ),
    ).toThrow("Default file extension must be registered by its plugin");
    const standalone = {
      matches: (hash: string) => hash === "#test",
      load: async () => ({ default: () => ({}) }),
    };
    const registry = createPluginRegistry(
      [plugin("one", { standalone }), plugin("two", { standalone })],
      {},
    );
    expect(() => registry.standaloneView("#test")).toThrow(
      "Multiple plugin standalone views",
    );
    expect(registry.standaloneView("#other")).toBeUndefined();
  });

  it("rejects missing and invalid instance commands and panels", () => {
    const shortcut = altShift("assembly", "Assembly", "A");
    const missing = plugin("missing", { shortcuts: { action: shortcut } });
    expect(() =>
      createPluginRegistry([missing], {}).createPlugins(context),
    ).toThrow("Missing plugin command: action");
    const invalid = plugin("invalid", {
      create: () => ({
        commands: [{ id: "action", menu: "view", execute: () => {} }],
      }),
    });
    expect(() =>
      createPluginRegistry([invalid], {}).createPlugins(context),
    ).toThrow("Invalid plugin command: action");
    const command = {
      id: "action",
      menu: "view" as const,
      execute: () => {},
    };
    const duplicate = plugin("duplicate", {
      shortcuts: { action: shortcut },
      create: () => ({ commands: [command, command] }),
    });
    expect(() =>
      createPluginRegistry([duplicate], {}).createPlugins(context),
    ).toThrow("Invalid plugin command: action");
    const wrongPanel = plugin("panel", { panels: [panel] });
    expect(() =>
      createPluginRegistry([wrongPanel], {}).createPlugins(context),
    ).toThrow("different panels");
  });

  it("attaches registered shortcuts to commands by ID", () => {
    const shortcut = altShift("assembly", "Assembly", "A");
    const execute = vi.fn();
    const checked = vi.fn(() => true);
    const registry = createPluginRegistry(
      [
        plugin("one", {
          shortcuts: { action: shortcut },
          create: () => ({
            commands: [{ id: "action", menu: "view", execute, checked }],
          }),
        }),
      ],
      {},
    );
    const [instance] = registry.createPlugins(context);
    const [command] = instance.commands;
    expect(command.shortcut).toBe(shortcut);
    expect(command.checked?.()).toBe(true);
    command.execute();
    expect(execute).toHaveBeenCalledOnce();
  });

  it("uses plain text when no plugin provides an editor highlighter", () => {
    const registry = createPluginRegistry([], {});
    expect(registry.highlightSource("<source>")).toEqual([
      { text: "<source>" },
    ]);
  });

  it("matches registered extensions for default and named files", () => {
    const chip8 = plugin("chip8", {
      fileExtensions: [".tc8", ".c8"],
      defaultFileExtension: ".tc8",
      editorLabels: { editor: "tinyc8Editor", source: "sourceEditor" },
      languages: [
        {
          id: "tinyc8",
          fileExtensions: [".tc8", ".c8"],
          highlight: (text) => [{ text, kind: "keyword" }],
        },
      ],
    });
    const javascript = plugin("javascript", {
      fileExtensions: [".js"],
      languages: [
        {
          id: "javascript",
          fileExtensions: [".js"],
          highlight: (text) => [{ text, kind: "string" }],
        },
      ],
    });
    const assembly = plugin("assembly", { fileExtensions: [".tc8"] });
    const registry = createPluginRegistry([chip8, assembly, javascript], {});
    expect(registry.pluginsForFile("")).toEqual([chip8, assembly]);
    expect(registry.pluginsForFile("/home/test.TC8")).toEqual([
      chip8,
      assembly,
    ]);
    expect(registry.pluginsForFile("/home/test.C8")).toEqual([chip8]);
    expect(registry.pluginsForFile("/home/test.JS")).toEqual([javascript]);
    expect(registry.pluginsForFile("/home.js/test")).toEqual([]);
    expect(registry.pluginsForFile("/home/test.txt")).toEqual([]);
    expect(registry.highlightSource("source", "/home/TEST.JS")).toEqual([
      { text: "source", kind: "string" },
    ]);
    expect(registry.highlightSource("source", "/home/test.tc8")).toEqual([
      { text: "source", kind: "keyword" },
    ]);
    expect(registry.highlightSource("source")).toEqual([
      { text: "source", kind: "keyword" },
    ]);
    expect(registry.highlightSource("source", "/home/test.txt")).toEqual([
      { text: "source" },
    ]);
    expect(registry.editorLabels("/home/test.txt")).toEqual({
      editor: "plainTextEditor",
      source: "plainTextSourceEditor",
    });
    expect(() =>
      createPluginRegistry(
        [plugin("one", { fileExtensions: [".js", ".js"] })],
        {},
      ),
    ).toThrow("Duplicate plugin file extension");
  });

  it("rejects conflicting editor providers and Run handlers for an extension", () => {
    const labels = { editor: "tinyc8Editor", source: "sourceEditor" } as const;
    expect(() =>
      createPluginRegistry(
        [
          plugin("one", { fileExtensions: [".tc8"], editorLabels: labels }),
          plugin("two", { fileExtensions: [".tc8"], editorLabels: labels }),
        ],
        {},
      ),
    ).toThrow("Conflicting editor providers for .tc8");
    const runner = () => ({ commands: [], runFile: () => {} });
    const registry = createPluginRegistry(
      [
        plugin("one", { fileExtensions: [".tc8"], create: runner }),
        plugin("two", { fileExtensions: [".tc8"], create: runner }),
      ],
      {},
    );
    expect(() => registry.createPlugins(context)).toThrow(
      "Multiple Run handlers for .tc8",
    );
  });

  it("registers multiple languages independently of plugin file extensions", () => {
    const registry = createPluginRegistry(
      [
        plugin("languages", {
          languages: [
            {
              id: "example",
              fileExtensions: [".ex", ".example"],
              highlight: (text) => [{ text, kind: "keyword" }],
            },
            { id: "output", highlight: (text) => [{ text, kind: "number" }] },
          ],
        }),
      ],
      {},
    );
    expect(registry.pluginsForFile("/home/file.ex")).toEqual([]);
    expect(registry.highlightSource("source", "/home/file.EX")).toEqual([
      { text: "source", kind: "keyword" },
    ]);
    expect(registry.highlightSource("source", "/home/file.example")).toEqual([
      { text: "source", kind: "keyword" },
    ]);
    expect(registry.highlightLanguage("42", "output")).toEqual([
      { text: "42", kind: "number" },
    ]);
    expect(() => registry.highlightLanguage("source", "missing")).toThrow(
      "Unknown language: missing",
    );
  });

  it("rejects invalid or conflicting language registrations", () => {
    const highlight = (text: string) => [{ text }];
    expect(() =>
      createPluginRegistry(
        [plugin("one", { languages: [{ id: "Bad ID", highlight }] })],
        {},
      ),
    ).toThrow("Invalid language ID");
    expect(() =>
      createPluginRegistry(
        [
          plugin("one", { languages: [{ id: "same", highlight }] }),
          plugin("two", { languages: [{ id: "same", highlight }] }),
        ],
        {},
      ),
    ).toThrow("Duplicate language ID: same");
    expect(() =>
      createPluginRegistry(
        [
          plugin("one", {
            languages: [{ id: "one", fileExtensions: [".JS"], highlight }],
          }),
        ],
        {},
      ),
    ).toThrow("Invalid language file extension: .JS");
    expect(() =>
      createPluginRegistry(
        [
          plugin("one", {
            languages: [{ id: "one", fileExtensions: [".js"], highlight }],
          }),
          plugin("two", {
            languages: [{ id: "two", fileExtensions: [".js"], highlight }],
          }),
        ],
        {},
      ),
    ).toThrow("Duplicate language file extension: .js");
  });

  it("retries only failed plugin initialization and deduplicates concurrent calls", async () => {
    const successful = vi.fn(async () => {});
    const recovering = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error("Unavailable"))
      .mockResolvedValue(undefined);
    const registry = createPluginRegistry(
      [
        plugin("one", { initialize: successful }),
        plugin("two", { initialize: recovering }),
      ],
      {},
    );
    await expect(registry.initializePlugins()).rejects.toThrow("Unavailable");
    await Promise.all([
      registry.initializePlugins(),
      registry.initializePlugins(),
    ]);
    expect(successful).toHaveBeenCalledOnce();
    expect(recovering).toHaveBeenCalledTimes(2);
  });

  it("waits for other plugins when initialization fails", async () => {
    let finish!: () => void;
    const waiting = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const failing = vi.fn(async () => {
      throw new Error("Unavailable");
    });
    const registry = createPluginRegistry(
      [
        plugin("failed", { initialize: failing }),
        plugin("waiting", { initialize: () => waiting }),
      ],
      {},
    );
    let settled = false;
    const initialization = registry.initializePlugins().then(
      () => undefined,
      (error: unknown) => {
        settled = true;
        return error;
      },
    );
    await vi.waitFor(() => expect(failing).toHaveBeenCalledOnce());
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(settled).toBe(false);
    finish();
    expect(await initialization).toEqual(new Error("Unavailable"));
  });

  it("reports all initialization failures", async () => {
    const registry = createPluginRegistry(
      [
        plugin("one", {
          initialize: async () => {
            throw new Error("First");
          },
        }),
        plugin("two", {
          initialize: async () => {
            throw new Error("Second");
          },
        }),
      ],
      {},
    );
    await expect(registry.initializePlugins()).rejects.toThrow(
      "First; Error: Second",
    );
  });
});
