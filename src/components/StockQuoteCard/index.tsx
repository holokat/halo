import { cn } from '@/lib/utils'
import stockQuoteService from '@/services/stock-quote.service'
import { TStockQuote } from '@/types'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

type TStockQuoteState =
  | { status: 'idle' | 'loading' }
  | { status: 'success'; quote: TStockQuote }
  | { status: 'error'; error: string }

export default function StockQuoteCard({
  symbol,
  enabled = true,
  variant = 'feed',
  className
}: {
  symbol: string
  enabled?: boolean
  variant?: 'feed' | 'hover'
  className?: string
}) {
  const { t } = useTranslation()
  const normalizedSymbol = useMemo(() => symbol.replace(/^\$/, '').trim().toUpperCase(), [symbol])
  const [state, setState] = useState<TStockQuoteState>(() => {
    const cachedQuote = stockQuoteService.peekQuote(normalizedSymbol)
    return cachedQuote ? { status: 'success', quote: cachedQuote } : { status: 'idle' }
  })
  const requestIdRef = useRef(0)

  useEffect(() => {
    requestIdRef.current += 1
    const cachedQuote = stockQuoteService.peekQuote(normalizedSymbol)
    setState(cachedQuote ? { status: 'success', quote: cachedQuote } : { status: 'idle' })
  }, [normalizedSymbol])

  useEffect(() => {
    if (!enabled) {
      return
    }

    const requestId = ++requestIdRef.current
    setState((current) =>
      current.status === 'success' && current.quote.symbol === normalizedSymbol
        ? current
        : { status: 'loading' }
    )

    stockQuoteService
      .getQuote(normalizedSymbol)
      .then((quote) => {
        if (requestIdRef.current === requestId) {
          setState({ status: 'success', quote })
        }
      })
      .catch((error) => {
        if (requestIdRef.current === requestId) {
          setState({
            status: 'error',
            error:
              error instanceof Error && error.message.trim()
                ? error.message
                : 'Stock data unavailable'
          })
        }
      })
  }, [enabled, normalizedSymbol])

  const quote = state.status === 'success' ? state.quote : null
  const isPositive = (quote?.change ?? 0) > 0
  const isNegative = (quote?.change ?? 0) < 0
  const facts: [string, string][] = [
    [t('Open', { defaultValue: 'Open' }), formatDecimal(quote?.open ?? null)],
    [
      t('Previous close', { defaultValue: 'Previous close' }),
      formatDecimal(quote?.previousClose ?? null)
    ],
    [t('High', { defaultValue: 'High' }), formatDecimal(quote?.high ?? null)],
    [t('Low', { defaultValue: 'Low' }), formatDecimal(quote?.low ?? null)],
    [t('Volume', { defaultValue: 'Volume' }), formatInteger(quote?.volume ?? null)]
  ]

  return (
    <div className={cn(variant === 'feed' ? 'q-col pb-6' : 'p-5', className)}>
      <div className="flex flex-wrap items-baseline gap-x-4">
        <span className="q-title-sm">${normalizedSymbol}</span>
        {quote && <span className="q-title-sm">{formatDecimal(quote.price)}</span>}
        {quote && (
          <span
            className={cn(
              isPositive && 'text-emerald-600 dark:text-emerald-400',
              isNegative && 'text-red-600 dark:text-red-400'
            )}
          >
            {formatSignedDecimal(quote.change)}
            {quote.changePercent !== null ? ` (${formatSignedPercent(quote.changePercent)})` : ''}
          </span>
        )}
      </div>
      {state.status === 'error' ? (
        <p className="mt-2 text-muted-foreground">{state.error}</p>
      ) : !quote ? (
        <p className="mt-2 text-muted-foreground" role="status">
          {t('Loading...')}
        </p>
      ) : (
        <dl className="q-facts mt-3">
          {facts.map(([label, value]) => (
            <Fragment key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </Fragment>
          ))}
          {quote.latestTradingDay && (
            <>
              <dt>{t('Latest trading day', { defaultValue: 'Latest trading day' })}</dt>
              <dd>{formatTradingDay(quote.latestTradingDay)}</dd>
            </>
          )}
        </dl>
      )}
    </div>
  )
}

function formatDecimal(value: number | null) {
  if (value === null || !Number.isFinite(value)) {
    return '—'
  }

  return new Intl.NumberFormat(undefined, {
    minimumFractionDigits: value && Math.abs(value) < 1 ? 4 : 2,
    maximumFractionDigits: value && Math.abs(value) < 1 ? 4 : 2
  }).format(value)
}

function formatInteger(value: number | null) {
  if (value === null || !Number.isFinite(value)) {
    return '—'
  }

  return new Intl.NumberFormat(undefined, {
    maximumFractionDigits: 0
  }).format(value)
}

function formatSignedDecimal(value: number | null) {
  if (value === null || !Number.isFinite(value)) {
    return '—'
  }

  return `${value > 0 ? '+' : value < 0 ? '-' : ''}${formatDecimal(Math.abs(value))}`
}

function formatSignedPercent(value: number | null) {
  if (value === null || !Number.isFinite(value)) {
    return '—'
  }

  return `${value > 0 ? '+' : value < 0 ? '-' : ''}${new Intl.NumberFormat(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(Math.abs(value))}%`
}

function formatTradingDay(value: string) {
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) {
    return value
  }

  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(parsed)
}
