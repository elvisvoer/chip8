import { mount, StaticFsBackend } from "../../lib/fs/index.ts";
import type { PluginManifest } from "./types.ts";

const volumeMounts = new Map<string, Promise<void>>();

export function mountStaticVolume(
  manifest: PluginManifest,
  volumeFiles: Readonly<Record<string, unknown>>,
): Promise<void> {
  if (!manifest.permissions["static-fs"]) {
    return Promise.resolve();
  }

  let volumeMount = volumeMounts.get(manifest.name);
  if (!volumeMount) {
    volumeMount = (async () => {
      const file = `./${manifest.name}/${manifest.name}-volume.json`;
      if (!Object.hasOwn(volumeFiles, file)) {
        throw new Error(
          `Missing static volume file for plugin "${manifest.name}": ${file}`,
        );
      }
      const volume = volumeFiles[file];
      if (!volume || typeof volume !== "object" || Array.isArray(volume)) {
        throw new TypeError(`Invalid static volume file: ${file}`);
      }
      const assets = Object.fromEntries(
        Object.entries(volume).map(([path, url]) => {
          if (typeof url !== "string" || !url.trim()) {
            throw new TypeError(
              `Invalid static asset URL for "${path}" in ${file}`,
            );
          }
          return [path, `${import.meta.env.BASE_URL}${url}`];
        }),
      );
      mount(`/${manifest.name}`, await StaticFsBackend.create(assets));
    })().catch((error: unknown) => {
      volumeMounts.delete(manifest.name);
      throw error;
    });
    volumeMounts.set(manifest.name, volumeMount);
  }
  return volumeMount;
}
