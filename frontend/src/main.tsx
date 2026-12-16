import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './style.css';
import { registerSW } from 'virtual:pwa-register'; // 1. ADD THIS IMPORT
import { I18nextProvider } from 'react-i18next';
import i18n, { i18nReady } from './i18n';

registerSW({ immediate: true });

async function startApp() {
  await i18nReady;
  ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
    <React.StrictMode>
      <I18nextProvider i18n={i18n}>
        <App />
      </I18nextProvider>
    </React.StrictMode>,
  );
}

void startApp();