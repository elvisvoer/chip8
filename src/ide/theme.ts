import { writable } from "svelte/store";

export type Theme = "dark" | "light";

const storageKey = "tinyc8-theme";

function parseTheme(value: string | null): Theme {
  if (value === "dark" || value === "light") {
    return value;
  }
  if (value !== null) {
    console.warn("Ignoring invalid saved theme preference.");
  }
  return "dark";
}

function loadTheme(): Theme {
  try {
    return parseTheme(localStorage.getItem(storageKey));
  } catch (error) {
    console.error("Could not load the theme preference.", error);
    return "dark";
  }
}

const selected = writable<Theme>(loadTheme());
selected.subscribe((value) => {
  document.documentElement.dataset.theme = value;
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
