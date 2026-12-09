import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";
import ErrorBoundary from "./components/ErrorBoundary";
import { StudioMotion } from "./components/StudioMotion";
import "./studio.css";
import "./premium.css";
import "./refinements.css";
import "./workspace.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <StudioMotion>
        <App />
      </StudioMotion>
    </ErrorBoundary>
  </React.StrictMode>,
);
