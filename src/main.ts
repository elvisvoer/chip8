import "./style.css";
import { mount } from "svelte";
import App from "./ide/App.svelte";

mount(App, { target: document.getElementById("app")! });
