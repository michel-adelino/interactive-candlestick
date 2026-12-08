import type { Pattern, SchematicBar } from '../types'

function Bar({ bar }: { bar: SchematicBar }) {
  const top = Math.min(bar.open, bar.close)
  const bottom = Math.max(bar.open, bar.close)
  const color = bar.tone === 'bull' ? '#1ee07a' : '#ff4d4d'
  const height = Math.max(1.6, bottom - top)
  return (
    <g>
      <line x1={bar.x} x2={bar.x} y1={bar.high} y2={bar.low} stroke={color} strokeWidth="1.5" />
      <rect x={bar.x - bar.w / 2} y={top} width={bar.w} height={height} fill={color} rx="0.4" />
    </g>
  )
}

export function PatternGlyph({ pattern, size = 22 }: { pattern: Pattern; size?: number }) {
  if (pattern.id === 'doji') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 3.5v17M5 12h14" stroke="#e8eaef" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    )
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      {pattern.schematic.map((bar) => (
        <Bar key={`${bar.x}-${bar.tone}`} bar={bar} />
      ))}
    </svg>
  )
}

export function DirectionGlyph({ direction, size = 22 }: { direction: 'up' | 'down'; size?: number }) {
  const color = direction === 'up' ? '#1ee07a' : '#ff4d4d'
  const body = direction === 'up' ? { y: 7, h: 10 } : { y: 7, h: 10 }
  const wickTop = direction === 'up' ? 3 : 4
  const wickBottom = direction === 'up' ? 20 : 21
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <line x1="12" x2="12" y1={wickTop} y2={wickBottom} stroke={color} strokeWidth="1.6" />
      <rect x="8.2" y={body.y} width="7.6" height={body.h} rx="0.6" fill={color} />
    </svg>
  )
}

export function FlatGlyph({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 4v16M4 12h16" stroke="#d5d8e0" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}
