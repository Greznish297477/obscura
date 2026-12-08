import { mount } from "svelte";
import App from "./App.svelte";
import { getPlatform } from "./core/platform";

// Определяем платформу до первого рендера — CSS переменные встанут сразу
getPlatform();

const app = mount(App, { target: document.getElementById("app")! });

export default app;