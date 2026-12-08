import { useEffect, useRef, useState } from 'react'
import { ChartStage, type ChartHandle } from './components/ChartStage'
import { DirectionGlyph, FlatGlyph, PatternGlyph } from './components/PatternGlyph'
import { MarketBar } from './components/MarketBar'
import { PredictionPanel } from './components/PredictionPanel'
import { ToolDock } from './components/ToolDock'
import { getPattern } from './data/patterns'
import { getSymbol } from './data/symbols'
import { useCalls } from './hooks/useCalls'
import { useSession } from './hooks/useSession'
import { useTape } from './hooks/useTape'
import { applySide, forecastFromPattern, moveMidTo, projectNext } from './lib/forecast'
import { formatDelta, formatPercent, formatPrice, formatVolume } from './lib/format'
import { averageTrueRange } from './lib/math'
import { grade, scoreForecast } from './lib/probability'
import { DEFAULT_SESSION, clearDesk, draftKey, loadDrafts, saveDrafts } from './lib/storage'
import type { Candle, DeskCall, DraftRecord, Ohlc, Side } from './types'

type DraftState = DraftRecord & { key: string }
type PaletteDrag =
  | { source: 'pattern'; patternId: string; x: number; y: number }
  | { source: 'side'; side: Side; x: number; y: number }

export default function App() {
  const { session, patch } = useSession()
  const [suspended, setSuspended] = useState(false)
  const [hover, setHover] = useState<Candle | null>(null)
  const [journalOpen, setJournalOpen] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [palette, setPalette] = useState<PaletteDrag | null>(null)
  const [overChart, setOverChart] = useState(false)
  const [draft, setDraft] = useState<DraftState | null>(null)
  const [clock, setClock] = useState(() => new Date())
  const chartHandle = useRef<ChartHandle | null>(null)
  const recallRef = useRef<DeskCall | null>(null)
  const { candles, ready, printNext } = useTape(session.symbol, session.timeframe, session.live, suspended)
  const calls = useCalls()
  const candlesRef = useRef(candles)
  candlesRef.current = candles

  const symbol = getSymbol(session.symbol)
  const seriesKey = ready ? `${session.symbol}|${session.timeframe}|${candles[0]?.time ?? 0}` : 'pending'
  const analyst = session.role === 'analyst'
  const atr = averageTrueRange(candles)
  const pattern = draft?.patternId ? getPattern(draft.patternId) : null
  const probabilities = draft ? scoreForecast(draft.candle, candles, pattern) : { up: 33.3, down: 33.3, flat: 33.4 }
  const openCall = calls.latestOpen(session.symbol, session.timeframe)
  const displayCandle = analyst ? (draft?.candle ?? null) : (openCall?.candle ?? null)
  const displayPattern = analyst ? (draft?.patternId ?? null) : (openCall?.patternId ?? null)
  const displayProbabilities = !analyst && openCall ? openCall.probabilities : probabilities
  const active = hover ?? candles[candles.length - 1]
  const activeIndex = active ? candles.findIndex((candle) => candle.time === active.time) : -1
  const previous = activeIndex > 0 ? candles[activeIndex - 1] : active
  const delta = active && previous ? active.close - previous.close : 0
  const basis = previous?.close || 1

  useEffect(() => {
    const id = window.setInterval(() => setClock(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    if (!notice) return
    const id = window.setTimeout(() => setNotice(null), 2400)
    return () => window.clearTimeout(id)
  }, [notice])

  useEffect(() => {
    const bars = candlesRef.current
    if (!ready || bars.length === 0) return
    const key = draftKey(session.symbol, session.timeframe)
    const pending = recallRef.current
    if (pending && pending.symbol === session.symbol && pending.timeframe === session.timeframe) {
      setDraft({
        key,
        patternId: pending.patternId,
        candle: pending.candle,
        note: pending.note,
      })
      recallRef.current = null
      return
    }
    const saved = loadDrafts()[key]
    if (saved) {
      setDraft({ key, ...saved })
      return
    }
    setDraft({
      key,
      patternId: null,
      candle: projectNext(bars, symbol.tick),
      note: '',
    })
  }, [ready, seriesKey, session.symbol, session.timeframe, symbol.tick])

  useEffect(() => {
    if (!draft) return
    const handle = window.setTimeout(() => {
      const all = loadDrafts()
      all[draft.key] = {
        patternId: draft.patternId,
        candle: draft.candle,
        note: draft.note,
      }
      saveDrafts(all)
    }, 160)
    return () => window.clearTimeout(handle)
  }, [draft])

  const updateCandle = (candle: Ohlc) => {
    setDraft((current) => (current ? { ...current, candle } : current))
  }

  const selectPattern = (patternId: string) => {
    const candle = forecastFromPattern(getPattern(patternId), candlesRef.current, symbol.tick)
    setDraft((current) => (current ? { ...current, patternId, candle } : current))
  }

  const placeAt = (candle: Ohlc, patternId: string | null, x: number, y: number) => {
    const handle = chartHandle.current
    if (!handle?.containsPoint(x, y)) return
    const price = handle.clientToPrice(x, y)
    if (price == null) return
    const placed = moveMidTo(candle, price, symbol.tick)
    setDraft((current) =>
      current ? { ...current, patternId: patternId ?? current.patternId, candle: placed } : current,
    )
  }

  const trackPalette = (next: PaletteDrag | null, x?: number, y?: number) => {
    setPalette(next)
    if (next && x != null && y != null) setOverChart(chartHandle.current?.containsPoint(x, y) ?? false)
    else setOverChart(false)
  }

  const commit = () => {
    if (!draft || !analyst || candles.length === 0) return
    const last = candles[candles.length - 1]
    calls.add({
      id: crypto.randomUUID(),
      symbol: session.symbol,
      timeframe: session.timeframe,
      patternId: draft.patternId,
      candle: draft.candle,
      probabilities,
      note: draft.note.trim(),
      createdAt: Date.now(),
      anchorTime: last.time,
      anchorClose: last.close,
      status: 'open',
    })
    setDraft({ ...draft, note: '' })
    setJournalOpen(true)
    setNotice('Call saved')
  }

  const resolve = () => {
    if (!openCall) return
    const next = printNext()
    const printed = next[next.length - 1]
    const outcome = grade(openCall, printed, averageTrueRange(next))
    calls.resolve(openCall.id, outcome, printed.close)
    const tick = symbol.tick
    const candle = draft?.patternId
      ? forecastFromPattern(getPattern(draft.patternId), next, tick)
      : projectNext(next, tick)
    setDraft((current) => (current ? { ...current, candle } : current))
    setJournalOpen(true)
    setNotice(outcome === 'hit' ? 'Call hit' : outcome === 'miss' ? 'Call missed' : 'Market printed flat')
  }

  const recall = (call: DeskCall) => {
    if (call.symbol === session.symbol && call.timeframe === session.timeframe) {
      setDraft({
        key: draftKey(call.symbol, call.timeframe),
        patternId: call.patternId,
        candle: call.candle,
        note: call.note,
      })
    } else {
      recallRef.current = call
    }
    patch({ symbol: call.symbol, timeframe: call.timeframe, role: 'analyst' })
    setNotice('Call loaded onto the chart')
  }

  const reset = () => {
    clearDesk()
    calls.clear()
    recallRef.current = null
    patch({ ...DEFAULT_SESSION })
    if (session.symbol === DEFAULT_SESSION.symbol && session.timeframe === DEFAULT_SESSION.timeframe) {
      setDraft({
        key: draftKey(DEFAULT_SESSION.symbol, DEFAULT_SESSION.timeframe),
        patternId: null,
        candle: projectNext(candlesRef.current, getSymbol('ES').tick),
        note: '',
      })
    }
    setNotice('Demo reset')
  }

  return (
    <div className="desk">
      <header className="topbar">
        <div className="brand">
          <Mark />
          <div>
            <strong>Meridian</strong>
            <small>Prediction desk</small>
          </div>
        </div>
        <div className="top-tools">
          <button type="button" className={session.showEma ? 'chip is-on' : 'chip'} onClick={() => patch({ showEma: !session.showEma })}>
            EMA
          </button>
          <button
            type="button"
            className={session.showVolume ? 'chip is-on' : 'chip'}
            onClick={() => patch({ showVolume: !session.showVolume })}
          >
            VOL
          </button>
          <button type="button" className={session.live ? 'chip live is-on' : 'chip live'} onClick={() => patch({ live: !session.live })}>
            <i />
            {session.live ? 'Live' : 'Tape'}
          </button>
          <div className="role" role="group" aria-label="Preview as">
            <button type="button" className={session.role === 'viewer' ? 'is-on' : ''} onClick={() => patch({ role: 'viewer' })}>
              Viewer
            </button>
            <button type="button" className={session.role === 'analyst' ? 'is-on' : ''} onClick={() => patch({ role: 'analyst' })}>
              Analyst
            </button>
          </div>
          <time>{clock.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</time>
        </div>
      </header>

      <main className="workspace">
        <section className="chart-card">
          <div className="chart-head">
            <div>
              <MarketBar
                symbol={session.symbol}
                timeframe={session.timeframe}
                price={candles[candles.length - 1]?.close ?? symbol.base}
                delta={delta}
                digits={symbol.digits}
                onSymbol={(next) => {
                  setHover(null)
                  patch({ symbol: next })
                }}
                onTimeframe={(next) => {
                  setHover(null)
                  patch({ timeframe: next })
                }}
              />
              {active && (
                <p className="ohlc" data-testid="ohlc">
                  <span><i>O</i> {formatPrice(active.open, symbol.digits)}</span>
                  <span><i>H</i> {formatPrice(active.high, symbol.digits)}</span>
                  <span><i>L</i> {formatPrice(active.low, symbol.digits)}</span>
                  <span><i>C</i> {formatPrice(active.close, symbol.digits)}</span>
                  <b className={delta > 0 ? 'up' : delta < 0 ? 'down' : ''}>
                    {formatDelta(delta, symbol.digits)} {formatPercent(delta / basis)}
                  </b>
                  <em>Vol {formatVolume(active.volume)}</em>
                </p>
              )}
            </div>
          </div>
          <ChartStage
            candles={candles}
            timeframe={session.timeframe}
            digits={symbol.digits}
            tick={symbol.tick}
            forecast={displayCandle}
            interactive={analyst && !!draft}
            showVolume={session.showVolume}
            showEma={session.showEma}
            context={pattern?.kind ?? null}
            dropActive={overChart}
            handleRef={chartHandle}
            onForecast={updateCandle}
            onDragActive={setSuspended}
            onHover={setHover}
          >
            <PredictionPanel
              patternId={displayPattern}
              probabilities={displayProbabilities}
              showProbabilities={session.showProbabilities}
              interactive={analyst}
              onSelect={selectPattern}
              onPatternDrag={(patternId, x, y, phase) => {
                if (phase === 'drop') {
                  const candle = forecastFromPattern(getPattern(patternId), candlesRef.current, symbol.tick)
                  placeAt(candle, patternId, x, y)
                  trackPalette(null)
                  return
                }
                trackPalette({ source: 'pattern', patternId, x, y }, x, y)
              }}
            />
          </ChartStage>
        </section>

        <ToolDock
          probabilities={displayProbabilities}
          showProbabilities={session.showProbabilities}
          candle={analyst ? (draft?.candle ?? null) : displayCandle}
          atr={atr}
          tick={symbol.tick}
          note={draft?.note ?? ''}
          interactive={analyst}
          canResolve={!!openCall}
          journalOpen={journalOpen}
          calls={calls.calls}
          onToggleProbabilities={() => patch({ showProbabilities: !session.showProbabilities })}
          onToggleJournal={() => setJournalOpen((value) => !value)}
          onNote={(note) => setDraft((current) => (current ? { ...current, note } : current))}
          onCandle={updateCandle}
          onApplySide={(side) => {
            if (!draft) return
            updateCandle(applySide(draft.candle, side, atr, symbol.tick))
          }}
          onSideDrag={(side, x, y, phase) => {
            if (!draft) return
            if (phase === 'drop') {
              const shaped = applySide(draft.candle, side, atr, symbol.tick)
              const handle = chartHandle.current
              if (handle?.containsPoint(x, y)) {
                const price = handle.clientToPrice(x, y)
                if (price != null) updateCandle(moveMidTo(shaped, price, symbol.tick))
              }
              trackPalette(null)
              return
            }
            trackPalette({ source: 'side', side, x, y }, x, y)
          }}
          onCommit={commit}
          onResolve={resolve}
          onRecall={recall}
          onRemove={calls.remove}
          onReset={reset}
        />
      </main>
      {notice && <div className="toast" role="status">{notice}</div>}
      {palette && (
        <div className="drag-chip" style={{ left: palette.x + 14, top: palette.y + 14 }}>
          {palette.source === 'pattern' ? (
            <PatternGlyph pattern={getPattern(palette.patternId)} />
          ) : palette.side === 'flat' ? (
            <FlatGlyph />
          ) : (
            <DirectionGlyph direction={palette.side} />
          )}
          <span>{palette.source === 'pattern' ? getPattern(palette.patternId).name : palette.side.toUpperCase()}</span>
        </div>
      )}
    </div>
  )
}

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#1ee07a" fillOpacity="0.14" />
      <path d="M8 22V10l8 8 8-8v12" fill="none" stroke="#1ee07a" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  )
}
