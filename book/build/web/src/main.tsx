import { MotionConfig } from "motion/react";
import { moderate } from "./lib/motion";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App";
import { AppProviders } from "./app/providers";
import "./styles/globals.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user" transition={moderate}>
      <AppProviders>
        <App />
      </AppProviders>
    </MotionConfig>
  </StrictMode>,
);
