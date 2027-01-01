import React, { Component, ReactNode } from 'react'
import i18next from 'i18next'
import { isReloading } from '@/lib/app-update'

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
  error?: Error
  errorInfo?: React.ErrorInfo
  copied: boolean
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props)
    this.state = { hasError: false, copied: false }
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo)
    this.setState({ errorInfo })
  }

  copyErrorToClipboard = async () => {
    const { error, errorInfo } = this.state
    if (!error) return

    const errorText = `Error: ${error.message}\n\nStack Trace:\n${error.stack || 'No stack trace available'}\n\nComponent Stack:${errorInfo?.componentStack || 'No component stack available'}`

    try {
      await navigator.clipboard.writeText(errorText)
      this.setState({ copied: true })
      setTimeout(() => this.setState({ copied: false }), 2000)
    } catch (err) {
      console.error('Failed to copy error:', err)
    }
  }

  render() {
    if (this.state.hasError) {
      if (isReloading()) return null
      const { error, copied } = this.state
      const t = i18next.t

      return (
        <div className="mx-auto flex min-h-screen w-full max-w-2xl flex-col justify-center p-6">
          <h1 className="q-title">{t('Oops, something went wrong.')}</h1>
          <p className="qr mt-5">
            {t('Reloading usually fixes it. If it keeps happening,', {
              defaultValue: 'Reloading usually fixes it. If it keeps happening,'
            })}{' '}
            <a
              href="https://github.com/karnagebitcoin/halo/issues/new"
              target="_blank"
              rel="noopener noreferrer"
              className="q-word"
            >
              {t('tell us on GitHub', { defaultValue: 'tell us on GitHub' })}
            </a>
            .
          </p>
          <div className="q-row mt-8">
            <button type="button" className="q-act" onClick={() => window.location.reload()}>
              {t('Reload Page')}
            </button>
            {error?.message && (
              <button type="button" className="q-w" onClick={this.copyErrorToClipboard}>
                {copied ? t('Copied!') : t('Copy Error Details')}
              </button>
            )}
          </div>
          {error?.message && (
            <pre className="mt-10 max-h-64 overflow-auto whitespace-pre-wrap break-words text-[13px] leading-relaxed text-muted-foreground">
              {error.message}
              {error.stack && `\n\n${error.stack}`}
            </pre>
          )}
        </div>
      )
    }
    return this.props.children
  }
}
