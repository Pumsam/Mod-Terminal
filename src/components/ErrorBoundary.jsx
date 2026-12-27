import React from 'react';

function report(payload) {
  try {
    const api = window.terminal;
    if (api && typeof api.reportError === 'function') api.reportError(payload);
  } catch (_) { /* reporting must never throw */ }
}

// Catches render/lifecycle crashes and shows a readable recovery screen instead
// of React unmounting the whole tree into a silent black window.
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    report({
      message: String((error && error.message) || error || 'Unknown render error').slice(0, 500),
      stack: String((error && error.stack) || '').slice(0, 4000),
      componentStack: String((info && info.componentStack) || '').slice(0, 4000),
    });
  }

  render() {
    if (!this.state.error) return this.props.children;
    const message = String((this.state.error && this.state.error.message) || this.state.error || '');
    return (
      <div className="crash-screen" role="alert">
        <div className="crash-card">
          <span className="crash-kicker">MOD TERMINAL</span>
          <h1>Что-то пошло не так</h1>
          <p>Интерфейс столкнулся с ошибкой, но приложение не зависло. Нажми перезапуск — данные и моды останутся на месте.</p>
          <p className="crash-en">Something went wrong in the interface. Reload the window — your mods and settings are safe.</p>
          <div className="crash-actions">
            <button type="button" className="accent-btn" onClick={() => window.location.reload()}>Перезапустить интерфейс</button>
            <button type="button" className="btn-ghost" onClick={() => { this.setState({ error: null }); }}>Продолжить</button>
          </div>
          {message && <code className="crash-detail">{message}</code>}
        </div>
      </div>
    );
  }
}

export { report as reportRendererError };
