import { bodyAtr, candleDirection, wickAtr, withBody, withWick } from '../lib/forecast'
import type { Ohlc } from '../types'

type Props = {
  candle: Ohlc
  atr: number
  tick: number
  disabled: boolean
  onChange: (candle: Ohlc) => void
}

export function CandleControls({ candle, atr, tick, disabled, onChange }: Props) {
  const direction = candleDirection(candle, atr)
  const body = bodyAtr(candle, atr)
  const upper = wickAtr(candle, atr, 'upper')
  const lower = wickAtr(candle, atr, 'lower')

  const setBody = (value: number) => {
    const nextDirection = direction === 'bear' ? 'bear' : 'bull'
    onChange(withBody(candle, atr, value, nextDirection, tick))
  }

  const flip = (next: 'bull' | 'bear') => {
    const size = Math.max(body, 0.35)
    onChange(withBody(candle, atr, size, next, tick))
  }

  return (
    <div className="shape-controls">
      <Slider
        label="Body"
        value={body}
        max={2.4}
        disabled={disabled}
        onChange={setBody}
      />
      <Slider
        label="Upper wick"
        value={upper}
        max={2.2}
        disabled={disabled}
        onChange={(value) => onChange(withWick(candle, atr, 'upper', value, tick))}
      />
      <Slider
        label="Lower wick"
        value={lower}
        max={2.2}
        disabled={disabled}
        onChange={(value) => onChange(withWick(candle, atr, 'lower', value, tick))}
      />
      <div className="direction" role="group" aria-label="Candle direction">
        <button type="button" className={direction === 'bull' ? 'is-bull' : ''} disabled={disabled} onClick={() => flip('bull')}>
          Bullish
        </button>
        <button type="button" className={direction === 'bear' ? 'is-bear' : ''} disabled={disabled} onClick={() => flip('bear')}>
          Bearish
        </button>
      </div>
    </div>
  )
}

function Slider({
  label,
  value,
  max,
  disabled,
  onChange,
}: {
  label: string
  value: number
  max: number
  disabled: boolean
  onChange: (value: number) => void
}) {
  return (
    <label className="slider">
      <span>
        {label}
        <b>{value.toFixed(2)}</b>
      </span>
      <input
        type="range"
        min={0}
        max={max}
        step={0.02}
        value={Math.min(max, value)}
        disabled={disabled}
        aria-label={label}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  )
}
