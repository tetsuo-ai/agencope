import type { ReactNode } from "react";
import { Component } from "react";

interface ErrorBoundaryProps {
  label: string;
  children: ReactNode;
  variant?: "panel" | "inline";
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
      if (this.props.variant === "inline") {
        return (
          <span className="inline-error" role="alert">
            {this.props.label} failed: {this.state.message}
          </span>
        );
      }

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
