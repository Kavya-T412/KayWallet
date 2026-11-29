if (typeof (globalThis as any).process === "undefined") {
  (globalThis as any).process = { env: {} };
}

import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "./App";
import "../../src/index.css";

const rootElement = document.getElementById("root");
if (rootElement) {
  ReactDOM.createRoot(rootElement).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}
