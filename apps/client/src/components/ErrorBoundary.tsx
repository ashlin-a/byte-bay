import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="w-full h-full bg-wabi-bg font-sans flex items-center justify-center">
          <div className="bg-wabi-surface border border-wabi-border rounded-2xl px-10 py-9 max-w-md text-center shadow-[0_4px_32px_rgba(42,37,32,0.08)]">
            <p className="font-serif text-2xl text-wabi-text mb-3">
              Something went wrong
            </p>
            <p className="text-[13px] text-wabi-muted mb-6">
              {this.state.error.message}
            </p>
            <button
              className="px-5 py-2 bg-wabi-text text-wabi-bg border-none rounded-lg text-[13px] cursor-pointer hover:opacity-90 transition-opacity"
              onClick={() => window.location.reload()}
            >
              Reload page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
