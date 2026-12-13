import "@fontsource/geist-sans";
import "@fontsource/geist-mono";
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles/globals.css";
import "./lib/i18n";

async function bootstrap() {
  try {
    const { detectSystemLanguage } = await import("@/lib/backend");
    const { default: i18n } = await import("@/lib/i18n");
    const lang = await detectSystemLanguage();
    i18n.changeLanguage(lang);
  } catch {
  }

  ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}

bootstrap();
