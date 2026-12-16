import { highlightTinyC8 } from "./highlight.ts";
import manifest from "./manifest.json";
import type { IdePlugin } from "../types.ts";

export const tinyc8LanguageSupportPlugin = {
  manifest,
  languages: [
    { id: "tinyc8", fileExtensions: [".tc8"], highlight: highlightTinyC8 },
  ],
  shortcuts: {},
  create() {
    return { commands: [] };
  },
} satisfies IdePlugin;
