import { SYMBOLS } from '../data/symbols'
import { TIMEFRAMES, type DeskCall, type DraftRecord, type Session, type SymbolId, type Timeframe } from '../types'

const SESSION_KEY = 'meridian.session'
const CALLS_KEY = 'meridian.calls'
const DRAFTS_KEY = 'meridian.drafts.v2'

export const DEFAULT_SESSION: Session = {
  symbol: 'ES',
  timeframe: '1m',
  role: 'analyst',
  showEma: false,
  showVolume: true,
  showProbabilities: true,
  live: false,
}

function isSymbol(value: unknown): value is SymbolId {
  return typeof value === 'string' && SYMBOLS.some((symbol) => symbol.id === value)
}

function isTimeframe(value: unknown): value is Timeframe {
  return typeof value === 'string' && (TIMEFRAMES as readonly string[]).includes(value)
}

function readJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function loadSession(): Session {
  const parsed = readJson(SESSION_KEY)
  if (!parsed || typeof parsed !== 'object') return DEFAULT_SESSION
  const record = parsed as Partial<Session>
  return {
    symbol: isSymbol(record.symbol) ? record.symbol : DEFAULT_SESSION.symbol,
    timeframe: isTimeframe(record.timeframe) ? record.timeframe : DEFAULT_SESSION.timeframe,
    role: record.role === 'viewer' || record.role === 'analyst' ? record.role : DEFAULT_SESSION.role,
    showEma: typeof record.showEma === 'boolean' ? record.showEma : DEFAULT_SESSION.showEma,
    showVolume: typeof record.showVolume === 'boolean' ? record.showVolume : DEFAULT_SESSION.showVolume,
    showProbabilities:
      typeof record.showProbabilities === 'boolean'
        ? record.showProbabilities
        : DEFAULT_SESSION.showProbabilities,
    live: typeof record.live === 'boolean' ? record.live : DEFAULT_SESSION.live,
  }
}

export function saveSession(session: Session): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session))
}

function isOhlc(value: unknown): value is DraftRecord['candle'] {
  if (!value || typeof value !== 'object') return false
  const candle = value as DraftRecord['candle']
  return [candle.open, candle.high, candle.low, candle.close].every((part) => typeof part === 'number')
}

function isCall(value: unknown): value is DeskCall {
  if (!value || typeof value !== 'object') return false
  const call = value as DeskCall
  return (
    typeof call.id === 'string' &&
    isSymbol(call.symbol) &&
    isTimeframe(call.timeframe) &&
    isOhlc(call.candle) &&
    !!call.probabilities &&
    typeof call.anchorClose === 'number' &&
    (call.status === 'open' || call.status === 'resolved')
  )
}

export function loadCalls(): DeskCall[] {
  const parsed = readJson(CALLS_KEY)
  if (!Array.isArray(parsed)) return []
  return parsed.filter(isCall)
}

export function saveCalls(calls: DeskCall[]): void {
  localStorage.setItem(CALLS_KEY, JSON.stringify(calls))
}

export function draftKey(symbol: SymbolId, timeframe: Timeframe): string {
  return `${symbol}|${timeframe}`
}

export function loadDrafts(): Record<string, DraftRecord> {
  const parsed = readJson(DRAFTS_KEY)
  if (!parsed || typeof parsed !== 'object') return {}
  const drafts: Record<string, DraftRecord> = {}
  for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
    if (!value || typeof value !== 'object') continue
    const draft = value as DraftRecord
    if (!isOhlc(draft.candle) || typeof draft.note !== 'string') continue
    drafts[key] = {
      patternId: typeof draft.patternId === 'string' ? draft.patternId : null,
      candle: draft.candle,
      note: draft.note,
    }
  }
  return drafts
}

export function saveDrafts(drafts: Record<string, DraftRecord>): void {
  localStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts))
}

export function clearDesk(): void {
  localStorage.removeItem(SESSION_KEY)
  localStorage.removeItem(CALLS_KEY)
  localStorage.removeItem(DRAFTS_KEY)
}
