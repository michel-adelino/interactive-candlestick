import { getPattern } from '../data/patterns'
import { averageTrueRange, snap } from './math'
import type { Candle, Ohlc, Pattern, Side } from '../types'

export function normalizeOhlc(candle: Ohlc, tick: number): Ohlc {
  const open = snap(candle.open, tick)
  const close = snap(candle.close, tick)
  let high = snap(candle.high, tick)
  let low = snap(candle.low, tick)
  const top = Math.max(open, close)
  const bottom = Math.min(open, close)
  if (high < top) high = top
  if (low > bottom) low = bottom
  if (high === low) high = snap(high + tick, tick)
  return { open, high, low, close }
}

export function projectNext(candles: Candle[], tick: number): Ohlc {
  const last = candles[candles.length - 1]
  const previous = candles[candles.length - 2] ?? last
  const atr = Math.max(averageTrueRange(candles), last.close * 0.0004)
  const direction = Math.sign(last.close - previous.close) || -1
  const open = last.close + direction * atr * 0.06
  const close = open + direction * atr * 0.62
  return normalizeOhlc(
    {
      open,
      close,
      high: Math.max(open, close) + atr * 0.22,
      low: Math.min(open, close) - atr * 0.26,
    },
    tick,
  )
}

export function forecastFromPattern(pattern: Pattern, candles: Candle[], tick: number): Ohlc {
  const last = candles[candles.length - 1]
  const previous = candles[candles.length - 2] ?? last
  const atr = Math.max(averageTrueRange(candles), last.close * 0.0004)
  const mode = pattern.shape.mode
  const top = Math.max(last.open, last.close)
  const bottom = Math.min(last.open, last.close)
  const midpoint = (top + bottom) / 2

  if (mode === 'engulf-bull') {
    const open = bottom - atr * 0.1
    const close = top + atr * 0.32
    return normalizeOhlc({ open, close, high: close + atr * 0.05, low: open - atr * 0.06 }, tick)
  }
  if (mode === 'engulf-bear') {
    const open = top + atr * 0.1
    const close = bottom - atr * 0.32
    return normalizeOhlc({ open, close, high: open + atr * 0.06, low: close - atr * 0.05 }, tick)
  }
  if (mode === 'pierce') {
    const open = last.low - atr * 0.12
    const close = midpoint + Math.abs(top - bottom) * 0.15
    return normalizeOhlc(
      { open, close, high: Math.max(open, close) + atr * 0.05, low: open - atr * 0.04 },
      tick,
    )
  }
  if (mode === 'cloud') {
    const open = last.high + atr * 0.12
    const close = midpoint - Math.abs(top - bottom) * 0.12
    return normalizeOhlc(
      { open, close, high: open + atr * 0.05, low: Math.min(open, close) - atr * 0.05 },
      tick,
    )
  }
  if (mode === 'morning') {
    const firstMid =
      (Math.max(previous.open, previous.close) + Math.min(previous.open, previous.close)) / 2
    const open = last.close + atr * 0.06
    const close = Math.max(firstMid + atr * 0.15, open + atr * 0.85)
    return normalizeOhlc({ open, close, high: close + atr * 0.08, low: open - atr * 0.06 }, tick)
  }
  if (mode === 'evening') {
    const firstMid =
      (Math.max(previous.open, previous.close) + Math.min(previous.open, previous.close)) / 2
    const open = last.close - atr * 0.06
    const close = Math.min(firstMid - atr * 0.15, open - atr * 0.85)
    return normalizeOhlc({ open, close, high: open + atr * 0.06, low: close - atr * 0.08 }, tick)
  }

  const open = last.close + pattern.shape.gapAtr * atr
  const close = open + pattern.shape.bodyAtr * atr
  return normalizeOhlc(
    {
      open,
      close,
      high: Math.max(open, close) + pattern.shape.upperWickAtr * atr,
      low: Math.min(open, close) - pattern.shape.lowerWickAtr * atr,
    },
    tick,
  )
}

export function buildForecast(patternId: string | null, candles: Candle[], tick: number): Ohlc {
  if (!patternId) return projectNext(candles, tick)
  return forecastFromPattern(getPattern(patternId), candles, tick)
}

export function shiftBy(candle: Ohlc, delta: number, tick: number): Ohlc {
  return normalizeOhlc(
    {
      open: candle.open + delta,
      close: candle.close + delta,
      high: candle.high + delta,
      low: candle.low + delta,
    },
    tick,
  )
}

export function moveMidTo(candle: Ohlc, price: number, tick: number): Ohlc {
  const mid = (candle.open + candle.close) / 2
  return shiftBy(candle, price - mid, tick)
}

export function withBody(
  candle: Ohlc,
  atr: number,
  bodyAtr: number,
  direction: 'bull' | 'bear',
  tick: number,
): Ohlc {
  const upper = Math.max(0, candle.high - Math.max(candle.open, candle.close))
  const lower = Math.max(0, Math.min(candle.open, candle.close) - candle.low)
  const mid = (candle.open + candle.close) / 2
  const half = (Math.max(0, bodyAtr) * atr) / 2
  const open = direction === 'bull' ? mid - half : mid + half
  const close = direction === 'bull' ? mid + half : mid - half
  return normalizeOhlc(
    {
      open,
      close,
      high: Math.max(open, close) + upper,
      low: Math.min(open, close) - lower,
    },
    tick,
  )
}

export function withWick(
  candle: Ohlc,
  atr: number,
  edge: 'upper' | 'lower',
  wickAtr: number,
  tick: number,
): Ohlc {
  const wick = Math.max(0, wickAtr) * atr
  if (edge === 'upper') {
    return normalizeOhlc(
      { ...candle, high: Math.max(candle.open, candle.close) + wick },
      tick,
    )
  }
  return normalizeOhlc(
    { ...candle, low: Math.min(candle.open, candle.close) - wick },
    tick,
  )
}

export function resizeEdge(candle: Ohlc, edge: 'top' | 'bottom', price: number, tick: number): Ohlc {
  const upper = Math.max(0, candle.high - Math.max(candle.open, candle.close))
  const lower = Math.max(0, Math.min(candle.open, candle.close) - candle.low)
  const bullish = candle.close >= candle.open
  let open = candle.open
  let close = candle.close
  if (edge === 'top') {
    if (bullish) close = price
    else open = price
  } else if (bullish) open = price
  else close = price
  const top = Math.max(open, close)
  const bottom = Math.min(open, close)
  return normalizeOhlc({ open, close, high: top + upper, low: bottom - lower }, tick)
}

export function resizeWick(candle: Ohlc, edge: 'high' | 'low', price: number, tick: number): Ohlc {
  if (edge === 'high') {
    return normalizeOhlc(
      { ...candle, high: Math.max(price, candle.open, candle.close) },
      tick,
    )
  }
  return normalizeOhlc({ ...candle, low: Math.min(price, candle.open, candle.close) }, tick)
}

export function applySide(candle: Ohlc, side: Side, atr: number, tick: number): Ohlc {
  if (side === 'flat') return withBody(candle, atr, 0.05, 'bull', tick)
  const body = Math.max(0.55, Math.abs(candle.close - candle.open) / Math.max(atr, tick))
  return withBody(candle, atr, Math.min(body, 1.6), side === 'up' ? 'bull' : 'bear', tick)
}

export function bodyAtr(candle: Ohlc, atr: number): number {
  return Math.abs(candle.close - candle.open) / Math.max(atr, 1e-8)
}

export function wickAtr(candle: Ohlc, atr: number, edge: 'upper' | 'lower'): number {
  const unit = Math.max(atr, 1e-8)
  if (edge === 'upper') return (candle.high - Math.max(candle.open, candle.close)) / unit
  return (Math.min(candle.open, candle.close) - candle.low) / unit
}

export function candleDirection(candle: Ohlc, atr: number): 'bull' | 'bear' | 'flat' {
  if (Math.abs(candle.close - candle.open) < Math.max(atr * 0.08, 0)) return 'flat'
  return candle.close >= candle.open ? 'bull' : 'bear'
}
