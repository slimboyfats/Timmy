/**
 * Shown instead of a blank screen when something breaks, with the details a
 * grown-up needs to report it. Nothing is sent anywhere.
 */
import { Component, type ReactNode } from 'react';

export function CrashScreen({ error }: { error: string }) {
  return (
    <div className="crash">
      <div className="crash-face">:(</div>
      <div className="crash-title">OJ! NÅGOT GICK FEL</div>
      <pre className="crash-details">{`${error}\n\n${navigator.userAgent}`}</pre>
      <button className="crash-retry" onClick={() => location.reload()}>
        ↻
      </button>
    </div>
  );
}

export class ErrorBoundary extends Component<{ children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null };
  static getDerivedStateFromError(e: unknown) {
    return { error: describe(e) };
  }
  render() {
    return this.state.error ? <CrashScreen error={this.state.error} /> : this.props.children;
  }
}

export function describe(e: unknown): string {
  if (e instanceof Error) return `${e.name}: ${e.message}\n${(e.stack ?? '').split('\n').slice(0, 4).join('\n')}`;
  return String(e);
}
