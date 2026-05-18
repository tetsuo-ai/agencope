import type { ReactNode } from "react";
import { Component } from "react";

interface ErrorBoundaryProps {
  label: string;
  children: ReactNode;
}

interface ErrorBoundaryState {
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { message: "" };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { message: error.message };
  }

  render() {
    if (this.state.message) {
      return (
        <section className="panel danger" role="alert">
          <div className="panel-title">
            <h2>{this.props.label} failed</h2>
          </div>
          <p>{this.state.message}</p>
        </section>
      );
    }

    return this.props.children;
  }
}
