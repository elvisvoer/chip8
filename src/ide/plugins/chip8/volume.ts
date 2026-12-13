import { mount, StaticFsBackend } from "../../../lib/fs/index.ts";
import examples from "./examples.json";

let volumeMount: Promise<void> | undefined;

export function mountChip8Volume(): Promise<void> {
  volumeMount ??= (async () => {
    const manifest = Object.fromEntries(
      Object.entries(examples).map(([file, url]) => [
        file,
        `${import.meta.env.BASE_URL}${url}`,
      ]),
    );
    mount("/chip8", await StaticFsBackend.create(manifest));
  })().catch((error: unknown) => {
    volumeMount = undefined;
    throw error;
  });
  return volumeMount;
}
