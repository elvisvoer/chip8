import "./style.css";
import "./ide/preferences/theme.ts";
import "./ide/preferences/language.ts";
import { mount } from "svelte";
import App from "./ide/App.svelte";
import { standaloneView } from "./ide/plugins/index.ts";

const target = document.getElementById("app")!;
const standalone = standaloneView(window.location.hash);
if (standalone) {
  void standalone
    .load()
    .then(({ default: component }) => mount(component, { target }))
    .catch((error: unknown) => {
      console.error("Could not load standalone view.", error);
      target.setAttribute("role", "alert");
      target.textContent =
        error instanceof Error ? error.message : String(error);
    });
} else {
  mount(App, { target });
}
