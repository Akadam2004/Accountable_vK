import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/fonts";
import "./styles/tokens.css";
import "./styles/base.css";
import { App } from "./app/App";
import { followDevice } from "./lib/colourMode";

// public/theme.js set the mode before the page drew. On System, it now follows the device.
followDevice();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
