import { useEffect, useId, useRef, useState } from 'react'
import { quote } from '../data/generateSeries'
import { SYMBOLS } from '../data/symbols'
import { formatDelta, formatPercent, formatPrice } from '../lib/format'
import { TIMEFRAMES, type SymbolId, type Timeframe } from '../types'
import { SymbolMark } from './SymbolMark'

type Props = {
  symbol: SymbolId
  timeframe: Timeframe
  price: number
  delta: number
  digits: number
  onSymbol: (symbol: SymbolId) => void
  onTimeframe: (timeframe: Timeframe) => void
}

export function MarketBar({ symbol, timeframe, price, delta, digits, onSymbol, onTimeframe }: Props) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const listId = useId()
  const meta = SYMBOLS.find((item) => item.id === symbol) ?? SYMBOLS[0]
  const filtered = SYMBOLS.filter((item) => {
    const haystack = `${item.label} ${item.name} ${item.venue}`.toLowerCase()
    return haystack.includes(query.trim().toLowerCase())
  })

  useEffect(() => {
    if (!open) return
    const close = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('pointerdown', close)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', close)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="market-bar" ref={rootRef}>
      <button
        type="button"
        className="market-trigger"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((value) => !value)}
      >
        <span>{meta.label}</span>
        <span className="tf">{timeframe}</span>
        <Chevron />
      </button>
      {open && (
        <div className="market-menu" id={listId} role="listbox" aria-label="Markets">
          <input
            className="menu-search"
            value={query}
            placeholder="Search markets"
            onChange={(event) => setQuery(event.target.value)}
            autoFocus
          />
          <div className="tf-row" role="group" aria-label="Timeframe">
            {TIMEFRAMES.map((item) => (
              <button
                key={item}
                type="button"
                className={item === timeframe ? 'is-on' : ''}
                onClick={() => onTimeframe(item)}
              >
                {item}
              </button>
            ))}
          </div>
          <ul>
            {filtered.map((item) => {
              const live = item.id === symbol
              const snapshot = live
                ? { price, delta, pct: price - delta ? delta / (price - delta) : 0 }
                : quote(item.id, timeframe)
              const positive = snapshot.delta >= 0
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={live}
                    className={live ? 'is-selected' : ''}
                    onClick={() => {
                      onSymbol(item.id)
                      setOpen(false)
                    }}
                  >
                    <SymbolMark id={item.id} />
                    <span className="market-copy">
                      <strong>{item.label}</strong>
                      <small>
                        {item.name}
                        <em>{item.venue}</em>
                      </small>
                    </span>
                    <span className={`market-quote ${positive ? 'up' : 'down'}`}>
                      {formatPrice(snapshot.price, item.digits)}
                      <small>
                        {formatDelta(snapshot.delta, item.digits)} {formatPercent(snapshot.pct)}
                      </small>
                    </span>
                  </button>
                </li>
              )
            })}
            {filtered.length === 0 && <li className="menu-empty">No markets match.</li>}
          </ul>
        </div>
      )}
      <p className="sr-only">
        Last price {formatPrice(price, digits)} {formatDelta(delta, digits)}
      </p>
    </div>
  )
}

function Chevron() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <path d="M3 5.2 7 9l4-3.8" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  )
}
