import { lastEma } from './math'
import { clamp } from './math'
import type { CallOutcome, Candle, DeskCall, Ohlc, Pattern, Probabilities, Side } from '../types'

const MODEL_PRIOR: Probabilities = { up: 0.33, down: 0.4, flat: 0.27 }

function roundTenths(weights: [number, number, number]): Probabilities {
  const sum = weights[0] + weights[1] + weights[2] || 1
  const raw = weights.map((weight) => (weight / sum) * 100)
  let up = Math.round(raw[0] * 10) / 10
  let down = Math.round(raw[1] * 10) / 10
  let flat = Math.round((100 - up - down) * 10) / 10
  if (flat < 0) {
    const cut = -flat
    if (up >= down) up = Math.round((up - cut) * 10) / 10
    else down = Math.round((down - cut) * 10) / 10
    flat = 0
  }
  const drift = Math.round((100 - (up + down + flat)) * 10) / 10
  flat = Math.round((flat + drift) * 10) / 10
  return { up, down, flat }
}

export function scoreForecast(
  forecast: Ohlc,
  candles: Candle[],
  pattern: Pattern | null,
): Probabilities {
  const last = candles[candles.length - 1]
  const trueRange = averageRange(candles)
  const priors = pattern?.priors ?? MODEL_PRIOR
  const move = (forecast.close - last.close) / trueRange
  const body = (forecast.close - forecast.open) / trueRange
  const bodySize = Math.min(Math.abs(body), 1.6)
  const range = Math.max(forecast.high - forecast.low, trueRange * 0.05)
  const upper = (forecast.high - Math.max(forecast.open, forecast.close)) / range
  const lower = (Math.min(forecast.open, forecast.close) - forecast.low) / range
  const ema = lastEma(candles)

  let up = priors.up
  let down = priors.down
  let flat = priors.flat

  up += clamp(move, -1.4, 1.4) * 0.18
  down += clamp(-move, -1.4, 1.4) * 0.18
  if (body >= 0) up += bodySize * 0.16
  else down += bodySize * 0.16
  flat += (0.42 - bodySize) * 0.34

  if (lower > upper && lower > 0.42) {
    up += 0.1
    down -= 0.04
  }
  if (upper > lower && upper > 0.42) {
    down += 0.1
    up -= 0.04
  }
  if (ema != null) {
    const distance = (forecast.close - ema) / trueRange
    up += clamp(distance, -1, 1) * 0.05
    down += clamp(-distance, -1, 1) * 0.05
  }

  up = Math.max(0.04, up)
  down = Math.max(0.04, down)
  flat = Math.max(0.04, flat)
  return roundTenths([up, down, flat])
}

function averageRange(candles: Candle[]): number {
  const slice = candles.slice(-14)
  if (slice.length === 0) return 1
  const total = slice.reduce((sum, candle) => sum + Math.max(candle.high - candle.low, candle.close * 0.0002), 0)
  return total / slice.length
}

export function dominant(probabilities: Probabilities): Side {
  if (probabilities.flat >= probabilities.up && probabilities.flat >= probabilities.down) return 'flat'
  return probabilities.down > probabilities.up ? 'down' : 'up'
}

export function grade(call: DeskCall, printed: Candle, atrValue: number): CallOutcome {
  const band = Math.max(atrValue * 0.18, printed.close * 0.00005)
  const move = printed.close - call.anchorClose
  const actual: Side = Math.abs(move) < band ? 'flat' : move > 0 ? 'up' : 'down'
  const predicted = dominant(call.probabilities)
  if (predicted === actual) return actual === 'flat' ? 'flat' : 'hit'
  if (actual === 'flat') return 'flat'
  return 'miss'
}
