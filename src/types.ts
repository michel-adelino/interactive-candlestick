export const TIMEFRAMES = ['1m', '5m', '15m', '1H', '4H', '1D'] as const

export type Timeframe = (typeof TIMEFRAMES)[number]

export type Role = 'viewer' | 'analyst'

export type Side = 'up' | 'down' | 'flat'

export type CallOutcome = 'hit' | 'miss' | 'flat'

export type Ohlc = {
  open: number
  high: number
  low: number
  close: number
}

export type Candle = Ohlc & {
  time: number
  volume: number
}

export type Probabilities = {
  up: number
  down: number
  flat: number
}

export type PatternKind = 'single' | 'pair' | 'triple'

export type PatternMode =
  | 'engulf-bull'
  | 'engulf-bear'
  | 'pierce'
  | 'cloud'
  | 'morning'
  | 'evening'

export type SchematicBar = {
  x: number
  w: number
  high: number
  low: number
  open: number
  close: number
  tone: 'bull' | 'bear'
}

export type Pattern = {
  id: string
  name: string
  bias: 'bullish' | 'bearish' | 'neutral'
  kind: PatternKind
  summary: string
  priors: Probabilities
  shape: {
    bodyAtr: number
    upperWickAtr: number
    lowerWickAtr: number
    gapAtr: number
    mode?: PatternMode
  }
  schematic: SchematicBar[]
}

export type SymbolId =
  | 'ES'
  | 'NQ'
  | 'BTC'
  | 'ETH'
  | 'SOL'
  | 'AAPL'
  | 'NVDA'
  | 'EURUSD'
  | 'XAU'
  | 'SPX'

export type SymbolMeta = {
  id: SymbolId
  label: string
  name: string
  venue: string
  digits: number
  tick: number
  base: number
  vol: number
  accent: string
  volume: number
}

export type Session = {
  symbol: SymbolId
  timeframe: Timeframe
  role: Role
  showEma: boolean
  showVolume: boolean
  showProbabilities: boolean
  live: boolean
}

export type DeskCall = {
  id: string
  symbol: SymbolId
  timeframe: Timeframe
  patternId: string | null
  candle: Ohlc
  probabilities: Probabilities
  note: string
  createdAt: number
  anchorTime: number
  anchorClose: number
  status: 'open' | 'resolved'
  outcome?: CallOutcome
  printedClose?: number
}

export type DraftRecord = {
  patternId: string | null
  candle: Ohlc
  note: string
}
