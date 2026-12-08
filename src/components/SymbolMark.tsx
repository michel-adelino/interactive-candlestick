import { getSymbol } from '../data/symbols'
import type { SymbolId } from '../types'

export function SymbolMark({ id, size = 28 }: { id: SymbolId; size?: number }) {
  const symbol = getSymbol(id)
  return (
    <svg className="symbol-mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill={symbol.accent} fillOpacity="0.16" />
      <Mark id={id} color={symbol.accent} />
    </svg>
  )
}

function Mark({ id, color }: { id: SymbolId; color: string }) {
  switch (id) {
    case 'ES':
      return (
        <g fill={color}>
          <rect x="8" y="14" width="5" height="10" rx="1" />
          <rect x="15" y="8" width="5" height="16" rx="1" />
          <rect x="22" y="11" width="3" height="13" rx="1" opacity="0.7" />
        </g>
      )
    case 'NQ':
      return <polyline points="7,22 13,16 18,18 25,9" fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" />
    case 'BTC':
      return <path d="M16 7 23 16 16 25 9 16Z" fill="none" stroke={color} strokeWidth="1.8" />
    case 'ETH':
      return <path d="M16 6 23 16 16 20 9 16ZM16 21.5 23 17.2 16 26 9 17.2Z" fill={color} />
    case 'SOL':
      return (
        <g fill={color}>
          <circle cx="12" cy="16" r="3" />
          <circle cx="20" cy="12" r="2.2" />
          <circle cx="20" cy="20" r="2.2" opacity="0.7" />
        </g>
      )
    case 'AAPL':
      return <path d="M16 8c2 0 4 3 4 7s-2 9-4 9-4-5-4-9 2-7 4-7Z" fill={color} />
    case 'NVDA':
      return <path d="M8 22 16 8l8 14h-4.2L16 14.5 12.2 22Z" fill={color} />
    case 'EURUSD':
      return (
        <g fill="none" stroke={color} strokeWidth="1.7">
          <circle cx="13" cy="16" r="5" />
          <circle cx="19" cy="16" r="5" />
        </g>
      )
    case 'XAU':
      return <circle cx="16" cy="16" r="6" fill="none" stroke={color} strokeWidth="1.8" />
    case 'SPX':
      return <path d="M8 20h16M10 20V12M16 20V8M22 20v-5" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
    default:
      return null
  }
}
