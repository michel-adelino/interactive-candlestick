import { PATTERNS } from '../data/patterns'
import { getSymbol } from '../data/symbols'
import { formatPrice, formatStamp } from '../lib/format'
import { dominant } from '../lib/probability'
import type { DeskCall } from '../types'

type Props = {
  calls: DeskCall[]
  onRecall: (call: DeskCall) => void
  onRemove: (id: string) => void
  onReset: () => void
}

export function CallJournal({ calls, onRecall, onRemove, onReset }: Props) {
  return (
    <div className="journal">
      {calls.length === 0 && <p className="journal-empty">No calls yet. Shape the next candle and save it.</p>}
      <ul>
        {calls.map((call) => {
          const symbol = getSymbol(call.symbol)
          const side = dominant(call.probabilities)
          const pattern = PATTERNS.find((item) => item.id === call.patternId)?.name ?? 'Model'
          return (
            <li key={call.id}>
              <button type="button" className="journal-main" onClick={() => onRecall(call)}>
                <span className={`side-pip ${side}`} />
                <span>
                  <strong>
                    {symbol.label}
                    <em>{call.timeframe}</em>
                  </strong>
                  <small>
                    {pattern} · {side.toUpperCase()} {call.probabilities[side].toFixed(1)}% · {formatStamp(call.createdAt)}
                  </small>
                </span>
                <b className={call.status === 'open' ? 'open' : call.outcome}>
                  {call.status === 'open' ? 'Open' : call.outcome === 'hit' ? 'Hit' : call.outcome === 'miss' ? 'Miss' : 'Flat'}
                </b>
                {call.printedClose != null && (
                  <small className="printed">{formatPrice(call.printedClose, symbol.digits)}</small>
                )}
              </button>
              {call.note && <p className="journal-note">{call.note}</p>}
              <button type="button" className="text-btn" onClick={() => onRemove(call.id)}>
                Remove
              </button>
            </li>
          )
        })}
      </ul>
      <button type="button" className="text-btn reset" onClick={onReset}>
        Reset demo
      </button>
    </div>
  )
}
