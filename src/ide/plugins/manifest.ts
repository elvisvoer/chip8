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
  if (
    !("permissions" in manifest) ||
    !manifest.permissions ||
    typeof manifest.permissions !== "object" ||
    Array.isArray(manifest.permissions)
  ) {
    throw new TypeError("Plugin manifest permissions must be an object.");
  }
  for (const [permission, enabled] of Object.entries(manifest.permissions)) {
    if (permission !== "static-fs" || typeof enabled !== "boolean") {
      throw new TypeError(`Invalid plugin permission: ${permission}`);
    }
  }
  if (
    "static-fs" in manifest.permissions &&
    manifest.permissions["static-fs"] === true &&
    (manifest.name.trim() !== manifest.name ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(manifest.name) ||
      manifest.name === "home")
  ) {
    throw new TypeError(
      "A plugin with static-fs must have a valid, non-reserved volume name.",
    );
  }
}
