import React from 'react';
import { AlertTriangle } from 'lucide-react';

interface Props {
  children: React.ReactNode;
  label?: string;
}

interface State {
  error: Error | null;
}

export default class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    try {
      console.error('[VANTAGE] render failure', error.message, info.componentStack);
    } catch {
      /* ignore logger failure */
    }
  }

  private reset = () => this.setState({ error: null });

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="v-card v-error-boundary" role="alert">
        <AlertTriangle size={20} />
        <div>
          <h2>{this.props.label || 'This surface could not render'}</h2>
          <p className="v-muted">
            No data was changed. Retry the view, or open Module Explorer to inspect the underlying evidence.
          </p>
          <details>
            <summary>Technical detail</summary>
            <pre>{this.state.error.message}</pre>
          </details>
          <button type="button" className="btn btn-primary" onClick={this.reset}>Retry view</button>
        </div>
      </div>
    );
  }
}
