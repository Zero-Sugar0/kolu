"use client";

import { Component, type ReactNode } from "react";

// Catches a render error in one part of the chat, so a single broken page or
// block shows a small notice instead of taking the whole conversation down.
type Props = { children: ReactNode; label: string };
type State = { failed: boolean };

export class RenderBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error(`${this.props.label} could not be shown`, error);
  }

  render() {
    if (this.state.failed) {
      return (
        <p className="rounded-lg border border-border/60 px-3 py-2 text-muted-foreground text-sm">
          {this.props.label} could not be shown.
        </p>
      );
    }
    return this.props.children;
  }
}
