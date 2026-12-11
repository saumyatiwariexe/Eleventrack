import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";

const THEME_KEY = "eleventrack.theme";
const savedTheme = localStorage.getItem(THEME_KEY);
const systemDark = window.matchMedia?.("(prefers-color-scheme: dark)");
const resolvedTheme =
  savedTheme === "dark" || savedTheme === "light"
    ? savedTheme
    : systemDark?.matches
      ? "dark"
      : "light";
document.documentElement.dataset.theme = resolvedTheme;

systemDark?.addEventListener?.("change", (ev) => {
  const currentSaved = localStorage.getItem(THEME_KEY);
  if (currentSaved !== "dark" && currentSaved !== "light") {
    document.documentElement.dataset.theme = ev.matches ? "dark" : "light";
  }
});

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
