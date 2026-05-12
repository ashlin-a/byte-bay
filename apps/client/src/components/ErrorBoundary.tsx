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
        <div className="bg-wabi-bg flex h-full w-full items-center justify-center font-sans">
          <div className="bg-wabi-surface border-wabi-border max-w-md rounded-2xl border px-10 py-9 text-center shadow-[0_4px_32px_rgba(42,37,32,0.08)]">
            <p className="text-wabi-text mb-3 font-serif text-2xl">
              Something went wrong
            </p>
            <p className="text-wabi-muted mb-6 text-[13px]">
              {this.state.error.message}
            </p>
            <button
              className="bg-wabi-text text-wabi-bg cursor-pointer rounded-lg border-none px-5 py-2 text-[13px] transition-opacity hover:opacity-90"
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
