import { Component, type ErrorInfo, type ReactNode } from 'react';
import { claimReload, isChunkError } from '../lib/staleChunk';

/** Last-resort screen: an uncaught render error must never leave a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode; onError?: (e: Error, info: ErrorInfo) => void }, { failed: boolean; stale: boolean }> {
  state = { failed: false, stale: false };

  static getDerivedStateFromError(error: unknown) { return { failed: true, stale: isChunkError(error) }; }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Hook for a reporting service (e.g. Sentry) - kept dependency-free on purpose.
    this.props.onError?.(error, info);
    console.error('Unhandled UI error', error);
    if (isChunkError(error) && claimReload()) window.location.reload();
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main role="alert" className="grid min-h-dvh place-items-center bg-bg p-6 text-center text-ink">
        <div className="max-w-sm space-y-4">
          <h1 className="text-title2 font-semibold">{this.state.stale ? 'This page did not load' : 'Something went wrong'}</h1>
          <p className="text-body text-ink-muted">{this.state.stale ? 'The app may have been updated, or the connection dropped. Check your connection, then reload.' : 'The app hit an unexpected problem. Your data is safe. Reloading usually fixes it.'}</p>
          <button type="button" onClick={() => window.location.reload()} className="hit44 inline-flex h-11 items-center rounded-button bg-accent px-6 font-semibold text-white">
            Reload
          </button>
        </div>
      </main>
    );
  }
}
