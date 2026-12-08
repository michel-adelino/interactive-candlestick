import { getSymbol } from './symbols'
import { snap } from '../lib/math'
import type { Candle, SymbolId, Timeframe } from '../types'

export const STEP: Record<Timeframe, number> = {
  '1m': 60,
  '5m': 300,
  '15m': 900,
  '1H': 3600,
  '4H': 14400,
  '1D': 86400,
}

function hashString(value: string): number {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let next = Math.imul(state ^ (state >>> 15), 1 | state)
    next = (next + Math.imul(next ^ (next >>> 7), 61 | next)) ^ next
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296
  }
}

export function barVolatility(symbol: SymbolId, timeframe: Timeframe): number {
  const meta = getSymbol(symbol)
  return meta.vol * Math.sqrt(STEP[timeframe] / 3600)
}

function regime(progress: number): number {
  if (progress < 0.32) return 0.16
  if (progress < 0.48) return -0.04
  if (progress < 0.72) return 0.22
  return -0.38
}

/**
 * Deterministic OHLCV tape. A live WebSocket adapter can replace this
 * function later; the chart only consumes Candle[].
 */
export function generateSeries(symbol: SymbolId, timeframe: Timeframe, count = 220): Candle[] {
  const meta = getSymbol(symbol)
  const step = STEP[timeframe]
  const end = Math.floor(Date.now() / 1000 / step) * step
  const rand = mulberry32(hashString(`${symbol}|${timeframe}|${count}`))
  const vol = barVolatility(symbol, timeframe)
  const candles: Candle[] = []
  let previousClose = meta.base

  for (let index = 0; index < count; index += 1) {
    const progress = index / Math.max(1, count - 1)
    const shock = (rand() - 0.5) * 2
    const revert = (meta.base - previousClose) / meta.base
    const change = (shock * 0.82 + regime(progress) + revert * 1.4) * vol * previousClose
    const open = previousClose
    let close = Math.max(meta.tick * 4, open + change)
    const upper = rand() * vol * open * (0.35 + rand())
    const lower = rand() * vol * open * (0.35 + rand())
    let high = Math.max(open, close) + upper
    let low = Math.max(meta.tick, Math.min(open, close) - lower)
    if (low > Math.min(open, close)) low = Math.min(open, close)
    high = snap(high, meta.tick)
    low = snap(low, meta.tick)
    close = snap(close, meta.tick)
    const openSnapped = snap(open, meta.tick)
    high = Math.max(high, openSnapped, close)
    low = Math.min(low, openSnapped, close)
    const activity = 0.55 + Math.abs(close - openSnapped) / Math.max(openSnapped * vol, meta.tick) * 0.35
    const volume = Math.round(meta.volume * activity * (0.65 + rand() * 0.7) * (progress > 0.75 ? 1.25 : 1))
    candles.push({
      time: end - (count - 1 - index) * step,
      open: openSnapped,
      high,
      low,
      close,
      volume,
    })
    previousClose = close
  }

  return candles
}

export function quote(symbol: SymbolId, timeframe: Timeframe): { price: number; delta: number; pct: number } {
  const bars = generateSeries(symbol, timeframe, 160)
  const last = bars[bars.length - 1]
  const previous = bars[bars.length - 2]
  const delta = last.close - previous.close
  return { price: last.close, delta, pct: delta / previous.close }
}

export function nudgeLast(candles: Candle[], symbol: SymbolId, salt: number): Candle[] {
  if (candles.length === 0) return candles
  const meta = getSymbol(symbol)
  const last = candles[candles.length - 1]
  const rand = mulberry32(hashString(`${symbol}|${last.time}|${salt}`))
  const vol = barVolatility(symbol, '1m')
  const close = snap(Math.max(meta.tick, last.close + (rand() - 0.48) * vol * last.open * 8), meta.tick)
  const next = candles.slice()
  next[next.length - 1] = {
    ...last,
    close,
    high: Math.max(last.high, last.open, close),
    low: Math.min(last.low, last.open, close),
    volume: last.volume + Math.round(last.volume * 0.03 * rand()),
  }
  return next
}

export function rollForward(candles: Candle[], symbol: SymbolId, timeframe: Timeframe): Candle[] {
  if (candles.length === 0) return candles
  const meta = getSymbol(symbol)
  const last = candles[candles.length - 1]
  const rand = mulberry32(hashString(`${symbol}|${timeframe}|${last.time}|roll`))
  const vol = barVolatility(symbol, timeframe)
  const open = last.close
  const close = snap(Math.max(meta.tick, open + (rand() - 0.46) * vol * open * 2.1), meta.tick)
  const high = snap(Math.max(open, close) + rand() * vol * open * 0.8, meta.tick)
  const low = snap(Math.max(meta.tick, Math.min(open, close) - rand() * vol * open * 0.8), meta.tick)
  return [
    ...candles,
    {
      time: last.time + STEP[timeframe],
      open: snap(open, meta.tick),
      high: Math.max(high, open, close),
      low: Math.min(low, open, close),
      close,
      volume: Math.round(last.volume * (0.75 + rand() * 0.7)),
    },
  ]
}
