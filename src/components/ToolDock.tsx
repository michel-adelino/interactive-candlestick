import { CandleControls } from './CandleControls'
import { CallJournal } from './CallJournal'
import { ProbabilityCards } from './ProbabilityCards'
import type { DeskCall, Ohlc, Probabilities, Side } from '../types'

type Props = {
  probabilities: Probabilities
  showProbabilities: boolean
  candle: Ohlc | null
  atr: number
  tick: number
  note: string
  interactive: boolean
  canResolve: boolean
  journalOpen: boolean
  calls: DeskCall[]
  onToggleProbabilities: () => void
  onToggleJournal: () => void
  onNote: (note: string) => void
  onCandle: (candle: Ohlc) => void
  onApplySide: (side: Side) => void
  onSideDrag: (side: Side, x: number, y: number, phase: 'start' | 'move' | 'drop') => void
  onCommit: () => void
  onResolve: () => void
  onRecall: (call: DeskCall) => void
  onRemove: (id: string) => void
  onReset: () => void
}

export function ToolDock(props: Props) {
  return (
    <section className="dock" aria-label="Next candle tool">
      <header className="dock-head">
        <div className="dock-title">
          <span className="tool-mark" aria-hidden="true">
            <Wrench />
          </span>
          <div>
            <h2>Next Candle Tool</h2>
            <p>
              {props.interactive
                ? 'Drag a candle to the chart to preview the next bar.'
                : 'Viewing the desk. Switch to Analyst to place the next candle.'}
            </p>
          </div>
        </div>
        <label className="switch-field">
          <span>Show Probabilities</span>
          <button
            type="button"
            role="switch"
            aria-checked={props.showProbabilities}
            className={props.showProbabilities ? 'switch is-on' : 'switch'}
            onClick={props.onToggleProbabilities}
          >
            <i />
          </button>
        </label>
      </header>
      {props.showProbabilities && (
        <ProbabilityCards
          probabilities={props.probabilities}
          interactive={props.interactive}
          onApply={props.onApplySide}
          onDrag={props.onSideDrag}
        />
      )}
      {props.candle && (
        <CandleControls
          candle={props.candle}
          atr={props.atr}
          tick={props.tick}
          disabled={!props.interactive}
          onChange={props.onCandle}
        />
      )}
      <div className="dock-actions">
        <input
          className="note"
          placeholder="Call note"
          value={props.note}
          disabled={!props.interactive}
          onChange={(event) => props.onNote(event.target.value)}
        />
        <button type="button" className="btn primary" disabled={!props.interactive || !props.candle} onClick={props.onCommit}>
          Save call
        </button>
        <button type="button" className="btn" disabled={!props.interactive || !props.canResolve} onClick={props.onResolve}>
          Resolve
        </button>
        <button type="button" className="btn ghost-btn" onClick={props.onToggleJournal}>
          Journal
          <em>{props.calls.length}</em>
        </button>
      </div>
      {props.journalOpen && (
        <CallJournal calls={props.calls} onRecall={props.onRecall} onRemove={props.onRemove} onReset={props.onReset} />
      )}
    </section>
  )
}

function Wrench() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path
        d="M9.2 2.4a3.2 3.2 0 0 0-4 3.9L2.2 9.3a1.4 1.4 0 0 0 0 2l2.5 2.5a1.4 1.4 0 0 0 2 0l3-3a3.2 3.2 0 0 0 3.9-4.1l-2.2 2.2-1.6-1.6 2.2-2.2-.8-.7Z"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  )
}
