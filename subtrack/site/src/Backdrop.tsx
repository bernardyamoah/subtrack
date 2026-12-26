import { Component, type ReactNode } from 'react'

/** Holds a decorative background. If it throws, the page carries on without it. */
export class Backdrop extends Component<{ className: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return <div className={`backdrop ${this.props.className}`} aria-hidden="true">{!this.state.failed && this.props.children}</div>
  }
}
