import { Component, type ReactNode } from 'react'

// Catches a crash inside a visual effect (for example a WebGL failure) and shows the
// fallback instead, so the page never goes blank.
interface Props {
  fallback: ReactNode
  children: ReactNode
}

interface State {
  failed: boolean
}

export class EffectBoundary extends Component<Props, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
