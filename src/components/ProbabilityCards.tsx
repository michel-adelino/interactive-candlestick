import { formatProbability } from '../lib/format'
import { trackPress } from '../lib/pressDrag'
import { dominant } from '../lib/probability'
import type { Probabilities, Side } from '../types'
import { DirectionGlyph, FlatGlyph } from './PatternGlyph'

type Props = {
  probabilities: Probabilities
  interactive: boolean
  onApply: (side: Side) => void
  onDrag: (side: Side, x: number, y: number, phase: 'start' | 'move' | 'drop') => void
}

export function ProbabilityCards({ probabilities, interactive, onApply, onDrag }: Props) {
  const lead = dominant(probabilities)
  return (
    <div className="prob-grid">
      <Card side="up" value={probabilities.up} lead={lead === 'up'} interactive={interactive} onApply={onApply} onDrag={onDrag} />
      <Card side="down" value={probabilities.down} lead={lead === 'down'} interactive={interactive} onApply={onApply} onDrag={onDrag} />
      <Card side="flat" value={probabilities.flat} lead={lead === 'flat'} interactive={interactive} onApply={onApply} onDrag={onDrag} />
    </div>
  )
}

function Card({
  side,
  value,
  lead,
  interactive,
  onApply,
  onDrag,
}: {
  side: Side
  value: number
  lead: boolean
  interactive: boolean
  onApply: (side: Side) => void
  onDrag: (side: Side, x: number, y: number, phase: 'start' | 'move' | 'drop') => void
}) {
  return (
    <button
      type="button"
      className={`prob-card ${side} ${lead ? 'is-lead' : ''}`}
      data-testid={`prob-${side}`}
      disabled={!interactive}
      onPointerDown={(event) => {
        if (!interactive) return
        trackPress(event.clientX, event.clientY, {
          onClick: () => onApply(side),
          onDragStart: (x, y) => onDrag(side, x, y, 'start'),
          onDrag: (x, y) => onDrag(side, x, y, 'move'),
          onDrop: (x, y) => onDrag(side, x, y, 'drop'),
        })
      }}
    >
      <Grip />
      {side === 'flat' ? <FlatGlyph size={28} /> : <DirectionGlyph direction={side} size={28} />}
      <span className="prob-name">{side.toUpperCase()}</span>
      <strong>{formatProbability(value)}</strong>
    </button>
  )
}

function Grip() {
  return (
    <svg className="grip" width="10" height="16" viewBox="0 0 10 16" aria-hidden="true">
      {[0, 1, 2].map((row) =>
        [0, 1].map((column) => <circle key={`${row}-${column}`} cx={2 + column * 6} cy={3 + row * 5} r="1.15" fill="currentColor" />),
      )}
    </svg>
  )
}
