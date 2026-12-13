import { writable } from "svelte/store";

export function createPreference<T extends string>(
  name: string,
  parse: (value: string | null) => T,
) {
  const storageKey = `tinyc8-${name}`;

  function load(): T {
    try {
      return parse(localStorage.getItem(storageKey));
    } catch (error) {
      console.error(`Could not load the ${name} preference.`, error);
      return parse(null);
    }
  }

  const selected = writable<T>(load());

  window.addEventListener("storage", (event) => {
    if (
      event.storageArea === localStorage &&
      (event.key === storageKey || event.key === null)
    ) {
      selected.set(parse(event.newValue));
    }
  });

  return {
    subscribe: selected.subscribe,
    set(value: T) {
      selected.set(value);
      try {
        localStorage.setItem(storageKey, value);
      } catch (error) {
        console.error(`Could not save the ${name} preference.`, error);
      }
    },
  };
}
