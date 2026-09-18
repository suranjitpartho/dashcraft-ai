import { Component, type ErrorInfo, type ReactNode } from "react";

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
    console.error("[ErrorBoundary]", error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex h-screen items-center justify-center bg-background p-6">
          <div className="max-w-lg rounded-lg border border-destructive/30 bg-card p-4 text-card-foreground">
            <h1 className="mb-2 text-sm font-semibold text-destructive">
              Something crashed
            </h1>
            <p className="mb-3 text-xs text-muted-foreground">
              Reload the page. If it keeps happening, share the message below.
            </p>
            <pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded-md border border-border bg-muted p-3 font-mono text-xs text-foreground">
              {this.state.error.message}
            </pre>
            {this.state.error.stack && (
              <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded-md border border-border bg-muted p-3 font-mono text-[10px] text-muted-foreground">
                {this.state.error.stack}
              </pre>
            )}
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}