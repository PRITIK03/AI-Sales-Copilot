import { Component, type ErrorInfo, type ReactNode } from "react";

export default class ErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(_error: Error, _info: ErrorInfo) {
    /* Deliberately omit user research from console logs. */
  }
  render() {
    if (this.state.failed)
      return (
        <main className="empty-state">
          <h1>The workspace needs a fresh start.</h1>
          <p>
            Your saved live research is still on the server. Reload this tab to
            reconnect.
          </p>
          <button
            className="button primary"
            onClick={() => window.location.reload()}
          >
            Reload workspace
          </button>
        </main>
      );
    return this.props.children;
  }
}
