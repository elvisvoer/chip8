import { describe, expect, it } from "vitest";
import { plugins } from "./index.ts";
import { validatePluginManifest } from "./manifest.ts";
import chip8Manifest from "./chip8/manifest.json";
import javascriptManifest from "./javascript/manifest.json";
import terminalManifest from "./terminal/manifest.json";
import tinyc8LanguageSupportManifest from "./tinyc8-language-support/manifest.json";
import tinyc8ToAsmManifest from "./tinyc8-to-asm/manifest.json";

describe("plugin manifests", () => {
  it("registers the manifest from each plugin", () => {
    expect(plugins.map((plugin) => plugin.manifest)).toEqual([
      chip8Manifest,
      tinyc8ToAsmManifest,
      tinyc8LanguageSupportManifest,
      javascriptManifest,
      terminalManifest,
    ]);
  });

  it.each(["1.2.3", "0.0.0", "1.2.3-alpha.1", "1.2.3-01a+build.007"])(
    "accepts semantic version %s",
    (version) => {
      expect(() =>
        validatePluginManifest({
          name: "Test",
          description: "Test",
          version,
          permissions: {},
        }),
      ).not.toThrow();
    },
  );

  it.each(["1.2", "v1.2.3", "01.2.3", "1.2.3-01", "1.2.3+", "1.2.3\n"])(
    "rejects invalid version %j",
    (version) => {
      expect(() =>
        validatePluginManifest({
          name: "Test",
          description: "Test",
          version,
          permissions: {},
        }),
      ).toThrow("semantic version");
    },
  );

  it.each([
    null,
    {},
    { name: " ", description: "Test", version: "1.0.0", permissions: {} },
    { name: "Test", description: "", version: "1.0.0", permissions: {} },
    { name: "Test", description: "Test", version: 1, permissions: {} },
    { name: "Test", description: "Test", version: "1.0.0" },
    { name: "Test", description: "Test", version: "1.0.0", permissions: [] },
    {
      name: "Test",
      description: "Test",
      version: "1.0.0",
      permissions: { "static-fs": "yes" },
    },
    {
      name: "Test",
      description: "Test",
      version: "1.0.0",
      permissions: { unknown: true },
    },
    {
      name: "test",
      description: "Test",
      version: "1.0.0",
      permissions: { "static fs": true },
    },
    {
      name: "../outside",
      description: "Test",
      version: "1.0.0",
      permissions: { "static-fs": true },
    },
    {
      name: "home",
      description: "Test",
      version: "1.0.0",
      permissions: { "static-fs": true },
    },
    {
      name: "test\n",
      description: "Test",
      version: "1.0.0",
      permissions: { "static-fs": true },
    },
  ])("rejects incomplete or malformed manifests", (manifest) => {
    expect(() => validatePluginManifest(manifest)).toThrow();
  });

  it("accepts a safe volume name with static-fs permission", () => {
    expect(() =>
      validatePluginManifest({
        name: "example-plugin",
        description: "Test",
        version: "1.0.0",
        permissions: { "static-fs": true },
      }),
    ).not.toThrow();
  });
});
