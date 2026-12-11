import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { ensureLocaleLoaded, i18n, normalizeLanguage } from '@openreel/i18n';

function syncDocumentTitle(): void {
  if (typeof document !== 'undefined') {
    document.title = i18n.t('OpenReel Image - Professional Graphic Design Editor');
  }
}

async function renderApplication(): Promise<void> {
  try {
    await ensureLocaleLoaded(normalizeLanguage(i18n.language));
  } catch {
    await i18n.changeLanguage('en');
  }

  syncDocumentTitle();
  i18n.on('languageChanged', syncDocumentTitle);

  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}

void renderApplication();
