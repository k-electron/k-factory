import "@fontsource/jetbrains-mono/400.css";
import "./index.css";
import "./prototype/schemes.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { SchemeSwitcher } from "./prototype/SchemeSwitcher";
import { applyScheme, readScheme } from "./prototype/schemes";

const shown = readScheme();
applyScheme(shown.scheme, shown.mode);

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
      <SchemeSwitcher />
    </StrictMode>,
  );
}
