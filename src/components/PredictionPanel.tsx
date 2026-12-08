import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { PATTERNS } from '../data/patterns'
import { formatProbability } from '../lib/format'
import { trackPress } from '../lib/pressDrag'
import { dominant } from '../lib/probability'
import type { Probabilities, Side } from '../types'
import { DirectionGlyph, FlatGlyph, PatternGlyph } from './PatternGlyph'

type DragPhase = 'start' | 'move' | 'drop'

type Props = {
  patternId: string | null
  probabilities: Probabilities
  showProbabilities: boolean
  interactive: boolean
  onSelect: (patternId: string) => void
  onPatternDrag: (patternId: string, x: number, y: number, phase: DragPhase) => void
}

export function PredictionPanel({
  patternId,
  probabilities,
  showProbabilities,
  interactive,
  onSelect,
  onPatternDrag,
}: Props) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState(0)
  const [menuBox, setMenuBox] = useState<{ top: number; left: number; width: number; maxHeight: number } | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const listId = useId()
  const pattern = PATTERNS.find((item) => item.id === patternId) ?? null
  const lead = dominant(probabilities)
  const filtered = PATTERNS.filter((item) => item.name.toLowerCase().includes(query.trim().toLowerCase()))
  const subtitle = pattern
    ? 'Choose a candle shape and drag it onto the chart.'
    : 'Based on current market data and model analysis.'

  useEffect(() => {
    if (!open) return
    const place = () => {
      const rect = triggerRef.current?.getBoundingClientRect()
      if (!rect) return
      const room = window.innerHeight - rect.bottom - 16
      setMenuBox({
        top: rect.bottom + 6,
        left: rect.left,
        width: rect.width,
        maxHeight: Math.max(160, Math.min(360, room)),
      })
    }
    const close = (event: PointerEvent) => {
      const target = event.target as Node
      if (rootRef.current?.contains(target) || menuRef.current?.contains(target)) return
      setOpen(false)
    }
    place()
    window.addEventListener('pointerdown', close)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('pointerdown', close)
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open])

  useEffect(() => {
    setCursor(0)
  }, [query, open])

  const choose = (id: string) => {
    onSelect(id)
    setOpen(false)
    setQuery('')
  }

  const toggleMenu = () => {
    if (!interactive) return
    setOpen((value) => !value)
  }

  return (
    <section className="predict" aria-label="Next candle prediction">
      <header className="predict-title">
        <BarsIcon />
        <h2>Next Candle Prediction</h2>
      </header>
      <p>{subtitle}</p>
      <div className="shape-select" ref={rootRef}>
        <span className="shape-label">Select a candle shape:</span>
        <button
          type="button"
          className="shape-trigger"
          aria-expanded={open}
          aria-controls={listId}
          ref={triggerRef}
          disabled={!interactive}
          onClick={toggleMenu}
          onKeyDown={(event) => {
            if (!open) return
            if (event.key === 'ArrowDown') {
              event.preventDefault()
              setCursor((value) => Math.min(filtered.length - 1, value + 1))
            } else if (event.key === 'ArrowUp') {
              event.preventDefault()
              setCursor((value) => Math.max(0, value - 1))
            } else if (event.key === 'Enter' && filtered[cursor]) {
              event.preventDefault()
              choose(filtered[cursor].id)
            } else if (event.key === 'Escape') {
              setOpen(false)
            }
          }}
        >
          {pattern ? <PatternGlyph pattern={pattern} size={18} /> : <FlatGlyph size={18} />}
          <span>{pattern ? pattern.name : 'Select a candle shape'}</span>
          <Chevron />
        </button>
        {open &&
          menuBox &&
          createPortal(
          <div
            className="shape-menu is-fixed"
            id={listId}
            role="listbox"
            ref={menuRef}
            style={{ top: menuBox.top, left: menuBox.left, width: menuBox.width, maxHeight: menuBox.maxHeight }}
          >
            <input
              className="menu-search"
              placeholder="Search patterns"
              value={query}
              autoFocus
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'ArrowDown') {
                  event.preventDefault()
                  setCursor((value) => Math.min(filtered.length - 1, value + 1))
                } else if (event.key === 'ArrowUp') {
                  event.preventDefault()
                  setCursor((value) => Math.max(0, value - 1))
                } else if (event.key === 'Enter' && filtered[cursor]) {
                  event.preventDefault()
                  choose(filtered[cursor].id)
                } else if (event.key === 'Escape') {
                  setOpen(false)
                }
              }}
            />
            <ul style={{ maxHeight: Math.max(80, menuBox.maxHeight - 52) }}>
              {filtered.map((item, index) => (
                <li key={item.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={item.id === patternId}
                    className={`${item.id === patternId ? 'is-selected' : ''} ${index === cursor ? 'is-cursor' : ''}`}
                    onPointerDown={(event) => {
                      if (!interactive) return
                      trackPress(event.clientX, event.clientY, {
                        onClick: () => choose(item.id),
                        onDragStart: (x, y) => {
                          setOpen(false)
                          onPatternDrag(item.id, x, y, 'start')
                        },
                        onDrag: (x, y) => onPatternDrag(item.id, x, y, 'move'),
                        onDrop: (x, y) => onPatternDrag(item.id, x, y, 'drop'),
                      })
                    }}
                  >
                    <PatternGlyph pattern={item} size={20} />
                    <span>{item.name}</span>
                  </button>
                </li>
              ))}
              {filtered.length === 0 && <li className="menu-empty">No patterns match.</li>}
            </ul>
          </div>,
          document.body,
        )}
      </div>
      {showProbabilities && (
        <>
          <ul className="predict-rows">
            <ProbabilityRow side="up" value={probabilities.up} lead={lead === 'up'} />
            <ProbabilityRow side="down" value={probabilities.down} lead={lead === 'down'} />
            <ProbabilityRow side="flat" value={probabilities.flat} lead={lead === 'flat'} />
          </ul>
          <div className="likely">
            <span>Most Likely:</span>
            <strong className={lead}>
              {lead.toUpperCase()} ({formatProbability(probabilities[lead])})
            </strong>
          </div>
        </>
      )}
      {pattern && <p className="pattern-read">{pattern.summary}</p>}
    </section>
  )
}

function ProbabilityRow({ side, value, lead }: { side: Side; value: number; lead: boolean }) {
  return (
    <li className={`predict-row ${side} ${lead ? 'is-lead' : ''}`}>
      {side === 'flat' ? <FlatGlyph /> : <DirectionGlyph direction={side} />}
      <span>{side.toUpperCase()}</span>
      <b>{formatProbability(value)}</b>
    </li>
  )
}

function BarsIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M2 13V8M6 13V3M10 13V6M14 13V4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

function Chevron() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <path d="M3 5.2 7 9l4-3.8" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  )
}
