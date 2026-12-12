import "./style.css";
import "./ide/utils/theme.ts";
import "./ide/utils/language.ts";
import { mount } from "svelte";
import App from "./ide/App.svelte";
import Standalone from "./ide/Standalone.svelte";

const target = document.getElementById("app")!;
if (window.location.hash.startsWith("#rom=")) {
  mount(Standalone, { target });
} else {
  mount(App, { target });
}
