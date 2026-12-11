import { Component, type ErrorInfo, type ReactNode } from 'react'

type State = { error: Error | null }

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Uncaught UI error:', error, info)
  }

  render() {
    if (this.state.error) {
      return (
        <div
          role="alert"
          style={{
            minHeight: '100vh',
            display: 'grid',
            placeItems: 'center',
            padding: '24px',
            background: '#06070a',
            color: '#edf3f4',
            fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
          }}
        >
          <div
            style={{
              maxWidth: '520px',
              width: '100%',
              padding: '24px',
              borderRadius: '14px',
              border: '1px solid #333d4b',
              background: '#0c0e14',
            }}
          >
            <p style={{ margin: '0 0 8px', fontSize: '11px', letterSpacing: '0.12em', color: '#a5b2bf', fontFamily: "'JetBrains Mono', monospace" }}>
              APPLICATION ERROR
            </p>
            <h1 style={{ margin: '0 0 10px', fontSize: '20px' }}>Something went wrong.</h1>
            <p style={{ margin: '0 0 18px', fontSize: '13px', color: '#a5b2bf', wordBreak: 'break-word' }}>
              {this.state.error.message || 'An unexpected rendering error occurred.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                minHeight: '40px',
                padding: '0 16px',
                border: 0,
                borderRadius: '8px',
                background: '#10b981',
                color: '#06070a',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Reload page
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
