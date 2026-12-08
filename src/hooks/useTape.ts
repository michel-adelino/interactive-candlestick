import { useCallback, useEffect, useRef, useState } from 'react'
import { generateSeries, nudgeLast, rollForward } from '../data/generateSeries'
import type { Candle, SymbolId, Timeframe } from '../types'

const ROLL_EVERY: Record<Timeframe, number> = {
  '1m': 5,
  '5m': 6,
  '15m': 7,
  '1H': 8,
  '4H': 9,
  '1D': 10,
}

type Pack = {
  symbol: SymbolId
  timeframe: Timeframe
  candles: Candle[]
}

export function useTape(symbol: SymbolId, timeframe: Timeframe, live: boolean, suspended: boolean) {
  const [pack, setPack] = useState<Pack>(() => ({
    symbol,
    timeframe,
    candles: generateSeries(symbol, timeframe),
  }))
  const packRef = useRef(pack)
  const suspendedRef = useRef(suspended)
  packRef.current = pack
  suspendedRef.current = suspended

  useEffect(() => {
    const next = {
      symbol,
      timeframe,
      candles: generateSeries(symbol, timeframe),
    }
    packRef.current = next
    setPack(next)
  }, [symbol, timeframe])

  useEffect(() => {
    if (!live) return
    let ticks = 0
    const id = window.setInterval(() => {
      if (suspendedRef.current) return
      ticks += 1
      setPack((current) => {
        if (current.symbol !== symbol || current.timeframe !== timeframe) return current
        const candles =
          ticks % ROLL_EVERY[timeframe] === 0
            ? rollForward(current.candles, symbol, timeframe)
            : nudgeLast(current.candles, symbol, ticks)
        const next = { ...current, candles }
        packRef.current = next
        return next
      })
    }, 750)
    return () => window.clearInterval(id)
  }, [live, symbol, timeframe])

  const printNext = useCallback(() => {
    const candles = rollForward(packRef.current.candles, symbol, timeframe)
    const next = { symbol, timeframe, candles }
    packRef.current = next
    setPack(next)
    return candles
  }, [symbol, timeframe])

  const ready = pack.symbol === symbol && pack.timeframe === timeframe
  return { candles: pack.candles, ready, printNext }
}
