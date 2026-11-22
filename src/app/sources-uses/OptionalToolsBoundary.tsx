import { Component, type ReactNode } from "react";

/** A rejected optional chunk must not remove the book editor or basic solver. */
export class OptionalToolsBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) return (
      <div role="alert" className="space-y-2 border border-term-border p-3 text-xs">
        <p>Evidence tools unavailable. Your funding book editor and basic solver remain available.</p>
        <button type="button" className="border border-term-border px-2 py-1" onClick={() => window.location.reload()}>Reload evidence tools</button>
      </div>
    );
    return this.props.children;
  }
}
