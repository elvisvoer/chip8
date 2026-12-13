import "./style.css";
import "./ide/preferences/theme.ts";
import "./ide/preferences/language.ts";
import { mount } from "svelte";
import App from "./ide/App.svelte";
import EmulatorView from "./ide/plugins/chip8/EmulatorView.svelte";

const target = document.getElementById("app")!;
if (window.location.hash.startsWith("#rom=")) {
  mount(EmulatorView, { target });
} else {
  mount(App, { target });
}
