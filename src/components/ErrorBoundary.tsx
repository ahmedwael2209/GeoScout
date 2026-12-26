import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Something went wrong.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('GeoScout ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
          <div className="max-w-md rounded-xl border border-slate-200 bg-white p-6 text-center">
            <h1 className="text-lg font-bold text-slate-900">GeoScout encountered an error</h1>
            <p className="mt-2 text-sm text-slate-600">
              Please reload the page. If this happened while saving quiz progress, make sure you are
              signed in with a verified Google account.
            </p>
            <p className="mt-3 rounded-lg bg-slate-50 p-2 font-mono text-[11px] break-all text-slate-500">
              {this.state.message.slice(0, 220)}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
            >
              Reload GeoScout
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
