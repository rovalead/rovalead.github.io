import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import './styles/globals.css';
import { applyTheme, getInitialTheme } from './lib/theme';

// Ensure theme is synchronized on startup
applyTheme(getInitialTheme());

// بعد از انتشار نسخه جدید، تب باز دنبال فایل‌های قدیمی می‌گردد: یک بار خودکار تازه شود
window.addEventListener('vite:preloadError', () => {
  const last = Number(sessionStorage.getItem('rowalead_chunk_reload') || 0);
  if (Date.now() - last > 30_000) {
    sessionStorage.setItem('rowalead_chunk_reload', String(Date.now()));
    window.location.reload();
  }
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
