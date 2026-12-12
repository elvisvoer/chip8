import { writable } from "svelte/store";

export type Theme = "system" | "dark" | "light";

const storageKey = "tinyc8-theme";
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

function loadTheme(): Theme {
  try {
    return parseTheme(localStorage.getItem(storageKey));
  } catch (error) {
    console.error("Could not load the theme preference.", error);
    return "system";
  }
}

const selected = writable<Theme>(loadTheme());
selected.subscribe((value) => {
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

export const theme = {
  subscribe: selected.subscribe,
  set(value: Theme) {
    selected.set(value);
    try {
      localStorage.setItem(storageKey, value);
    } catch (error) {
      console.error("Could not save the theme preference.", error);
    }
  },
};

window.addEventListener("storage", (event) => {
  if (
    event.storageArea === localStorage &&
    (event.key === storageKey || event.key === null)
  ) {
    selected.set(parseTheme(event.newValue));
  }
});
