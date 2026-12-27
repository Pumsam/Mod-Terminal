import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import ErrorBoundary, { reportRendererError } from './components/ErrorBoundary';
import './styles.css';
import './comfort.css';
import './motion.css';
import './performance.css';

// Global crash telemetry is local-only (written to userData/renderer-errors.log)
// and helps diagnose the rare black-window reports without any network calls.
window.addEventListener('error', (event) => {
  reportRendererError({
    message: String((event && event.message) || 'window error').slice(0, 500),
    stack: String((event && event.error && event.error.stack) || '').slice(0, 4000),
    source: String((event && event.filename) || '').slice(0, 300),
  });
});
window.addEventListener('unhandledrejection', (event) => {
  const reason = event && event.reason;
  reportRendererError({
    message: String((reason && reason.message) || reason || 'unhandled rejection').slice(0, 500),
    stack: String((reason && reason.stack) || '').slice(0, 4000),
  });
});

createRoot(document.getElementById('root')).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
