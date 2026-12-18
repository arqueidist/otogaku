import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// Clean up one-shot cache-busting query param after a forced refresh
try {
  const url = new URL(window.location.href);
  if (url.searchParams.has('_refresh')) {
    url.searchParams.delete('_refresh');
    window.history.replaceState({}, '', url.toString());
  }
} catch {
  // Ignore URL manipulation failures
}

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => undefined);
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
