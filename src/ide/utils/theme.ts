import { createPreference } from "./preference.ts";

export type Theme = "system" | "dark" | "light";

const systemDark = window.matchMedia("(prefers-color-scheme: dark)");
let selectedTheme: Theme;

function parseTheme(value: string | null): Theme {
  if (value === "system" || value === "dark" || value === "light") {
    return value;
  }
  if (value !== null) {
    console.warn("Ignoring invalid saved theme preference.");
  }
  return "system";
}

export const theme = createPreference("theme", parseTheme);
theme.subscribe((value) => {
  selectedTheme = value;
  document.documentElement.dataset.theme =
    value === "system" ? (systemDark.matches ? "dark" : "light") : value;
});

systemDark.addEventListener("change", () => {
  if (selectedTheme === "system") {
    document.documentElement.dataset.theme = systemDark.matches
      ? "dark"
      : "light";
  }
});
