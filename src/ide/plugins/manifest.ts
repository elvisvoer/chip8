import type { PluginManifest } from "./types.ts";

const semver =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;

export function validatePluginManifest(
  manifest: unknown,
): asserts manifest is PluginManifest {
  if (!manifest || typeof manifest !== "object") {
    throw new TypeError("Plugin manifest must be an object.");
  }
  if (
    !("name" in manifest) ||
    typeof manifest.name !== "string" ||
    !manifest.name.trim()
  ) {
    throw new TypeError("Plugin manifest must have a non-empty name.");
  }
  if (
    !("description" in manifest) ||
    typeof manifest.description !== "string" ||
    !manifest.description.trim()
  ) {
    throw new TypeError("Plugin manifest must have a non-empty description.");
  }
  if (
    !("version" in manifest) ||
    typeof manifest.version !== "string" ||
    manifest.version.trim() !== manifest.version ||
    !semver.test(manifest.version)
  ) {
    throw new TypeError("Plugin manifest version must be a semantic version.");
  }
}
