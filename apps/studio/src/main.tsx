import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "./App";
import "./index.css";
import { ensureLocaleLoaded, i18n, normalizeLanguage } from "@openreel/i18n";

function syncDocumentTitle(): void {
  document.title = i18n.t("OpenReel Studio");
}

async function renderApplication(): Promise<void> {
  const root = document.getElementById("root");
  if (!root) throw new Error("Root element #root not found");

  try {
    await ensureLocaleLoaded(normalizeLanguage(i18n.language));
  } catch {
    await i18n.changeLanguage("en");
  }

  syncDocumentTitle();
  i18n.on("languageChanged", syncDocumentTitle);

  ReactDOM.createRoot(root).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}

void renderApplication();
