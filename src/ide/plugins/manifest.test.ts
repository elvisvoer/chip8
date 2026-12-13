import { describe, expect, it } from "vitest";
import { plugins } from "./index.ts";
import { validatePluginManifest } from "./manifest.ts";
import chip8Manifest from "./chip8/manifest.json";
import runInNewTabManifest from "./run-in-new-tab/manifest.json";

describe("plugin manifests", () => {
  it("registers the manifest from each plugin", () => {
    expect(plugins.map((plugin) => plugin.manifest)).toEqual([
      chip8Manifest,
      runInNewTabManifest,
    ]);
  });

  it.each(["1.2.3", "0.0.0", "1.2.3-alpha.1", "1.2.3-01a+build.007"])(
    "accepts semantic version %s",
    (version) => {
      expect(() =>
        validatePluginManifest({ name: "Test", description: "Test", version }),
      ).not.toThrow();
    },
  );

  it.each(["1.2", "v1.2.3", "01.2.3", "1.2.3-01", "1.2.3+", "1.2.3\n"])(
    "rejects invalid version %j",
    (version) => {
      expect(() =>
        validatePluginManifest({ name: "Test", description: "Test", version }),
      ).toThrow("semantic version");
    },
  );

  it.each([
    null,
    {},
    { name: " ", description: "Test", version: "1.0.0" },
    { name: "Test", description: "", version: "1.0.0" },
    { name: "Test", description: "Test", version: 1 },
  ])("rejects incomplete or malformed manifests", (manifest) => {
    expect(() => validatePluginManifest(manifest)).toThrow();
  });
});
