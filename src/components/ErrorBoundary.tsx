import { AlertTriangle, RefreshCw } from "lucide-react";
import { Component, type ErrorInfo, type ReactNode } from "react";
import { captureClientException } from "../lib/observability";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    captureClientException(error, { componentStack: info.componentStack });
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-500/12 text-red-600 dark:text-red-400">
          <AlertTriangle className="h-7 w-7" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-lg font-extrabold tracking-tight">Algo inesperado aconteceu</h1>
        <p className="mt-1.5 text-sm text-muted">
          O erro foi registado. Recarregue a página para continuar normalmente.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="pressable pressable-lift mt-5 inline-flex items-center gap-2 rounded-xl bg-[var(--brand)] px-5 py-2.5 text-sm font-extrabold text-white shadow-sm hover:brightness-110"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Recarregar AcessoGym
        </button>
      </div>
    );
  }
}
