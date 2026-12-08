import type { Candle } from '../types'

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function snap(price: number, tick: number): number {
  if (tick <= 0) return price
  const snapped = Math.round(price / tick) * tick
  const decimals = Math.max(0, Math.ceil(-Math.log10(tick)))
  return Number(snapped.toFixed(Math.min(8, decimals)))
}

export function averageTrueRange(candles: Candle[], period = 14): number {
  if (candles.length === 0) return 1
  if (candles.length === 1) {
    return Math.max(candles[0].high - candles[0].low, candles[0].close * 0.001)
  }
  const start = Math.max(1, candles.length - period)
  let sum = 0
  let count = 0
  for (let index = start; index < candles.length; index += 1) {
    const current = candles[index]
    const previous = candles[index - 1]
    const range = Math.max(
      current.high - current.low,
      Math.abs(current.high - previous.close),
      Math.abs(current.low - previous.close),
    )
    sum += range
    count += 1
  }
  return count > 0 ? sum / count : candles[candles.length - 1].close * 0.001
}

export function emaSeries(candles: Candle[], period = 20): { time: number; value: number }[] {
  if (candles.length === 0) return []
  const weight = 2 / (period + 1)
  let previous = candles[0].close
  return candles.map((candle, index) => {
    const value = index === 0 ? candle.close : candle.close * weight + previous * (1 - weight)
    previous = value
    return { time: candle.time, value }
  })
}

export function lastEma(candles: Candle[], period = 20): number | null {
  const series = emaSeries(candles, period)
  return series.length ? series[series.length - 1].value : null
}
