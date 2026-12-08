import { useEffect, useState } from 'react'
import { loadCalls, saveCalls } from '../lib/storage'
import type { CallOutcome, DeskCall, SymbolId, Timeframe } from '../types'

export function useCalls() {
  const [calls, setCalls] = useState<DeskCall[]>(() => loadCalls())

  useEffect(() => {
    saveCalls(calls)
  }, [calls])

  const add = (call: DeskCall) => {
    setCalls((current) => [call, ...current])
  }

  const resolve = (id: string, outcome: CallOutcome, printedClose: number) => {
    setCalls((current) =>
      current.map((call) =>
        call.id === id ? { ...call, status: 'resolved', outcome, printedClose } : call,
      ),
    )
  }

  const remove = (id: string) => {
    setCalls((current) => current.filter((call) => call.id !== id))
  }

  const clear = () => setCalls([])

  const latestOpen = (symbol: SymbolId, timeframe: Timeframe) =>
    calls.find((call) => call.status === 'open' && call.symbol === symbol && call.timeframe === timeframe)

  return { calls, add, resolve, remove, clear, latestOpen }
}
