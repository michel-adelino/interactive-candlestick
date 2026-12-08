import type { PointerEvent as ReactPointerEvent } from 'react'
import { resizeEdge, resizeWick, shiftBy } from '../lib/forecast'
import type { Ohlc } from '../types'

export type ForecastBox = {
  x: number
  width: number
  highY: number
  lowY: number
  openY: number
  closeY: number
  plotWidth: number
}

type DragMode = 'body' | 'high' | 'low' | 'bodyTop' | 'bodyBottom'

type Props = {
  box: ForecastBox
  candle: Ohlc
  tick: number
  interactive: boolean
  priceAt: (clientY: number) => number | null
  onChange: (candle: Ohlc) => void
  onDragActive: (active: boolean) => void
}

export function ForecastCandle({
  box,
  candle,
  tick,
  interactive,
  priceAt,
  onChange,
  onDragActive,
}: Props) {
  const bullish = candle.close >= candle.open
  const top = Math.min(box.highY, box.lowY)
  const height = Math.max(12, Math.abs(box.lowY - box.highY))
  const bodyTop = Math.min(box.openY, box.closeY) - top
  const bodyHeight = Math.max(2, Math.abs(box.closeY - box.openY))
  const dashPad = 6
  const tipOnLeft = box.x > box.plotWidth * 0.4

  const start = (mode: DragMode, event: ReactPointerEvent) => {
    if (!interactive) return
    event.stopPropagation()
    event.preventDefault()
    const origin = candle
    const startY = event.clientY
    onDragActive(true)
    const move = (pointer: PointerEvent) => {
      const price = priceAt(pointer.clientY)
      const startPrice = priceAt(startY)
      if (price == null || startPrice == null) return
      if (mode === 'body') {
        onChange(shiftBy(origin, price - startPrice, tick))
        return
      }
      if (mode === 'high' || mode === 'low') {
        onChange(resizeWick(origin, mode, price, tick))
        return
      }
      onChange(resizeEdge(origin, mode === 'bodyTop' ? 'top' : 'bottom', price, tick))
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      onDragActive(false)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  return (
    <div
      className={`ghost ${bullish ? 'is-bull' : 'is-bear'} ${interactive ? 'is-live' : ''}`}
      data-testid="forecast-candle"
      style={{
        left: box.x - Math.max(box.width, 10) / 2,
        top,
        height,
        width: Math.max(box.width, 10),
      }}
    >
      <span className="ghost-wick" />
      {interactive && (
        <button
          type="button"
          className="handle wick-high"
          aria-label="Drag upper wick"
          onPointerDown={(event) => start('high', event)}
        />
      )}
      <div
        className="ghost-dash"
        style={{ top: bodyTop - dashPad, height: Math.max(18, bodyHeight + dashPad * 2) }}
      >
        {interactive && (
          <>
            <button type="button" className="handle corner nw" aria-label="Resize candle top" onPointerDown={(event) => start('bodyTop', event)} />
            <button type="button" className="handle corner ne" aria-label="Resize candle top" onPointerDown={(event) => start('bodyTop', event)} />
            <button type="button" className="handle corner sw" aria-label="Resize candle bottom" onPointerDown={(event) => start('bodyBottom', event)} />
            <button type="button" className="handle corner se" aria-label="Resize candle bottom" onPointerDown={(event) => start('bodyBottom', event)} />
          </>
        )}
      </div>
      <div
        className="ghost-body"
        style={{ top: bodyTop, height: bodyHeight }}
        onPointerDown={(event) => start('body', event)}
        role={interactive ? 'slider' : undefined}
        aria-label="Drag to place next candle"
        aria-valuenow={candle.close}
      />
      {interactive && (
        <button
          type="button"
          className="handle wick-low"
          aria-label="Drag lower wick"
          onPointerDown={(event) => start('low', event)}
        />
      )}
      {interactive && <div className={`ghost-tip ${tipOnLeft ? 'is-left' : ''}`}>Drag to place next candle</div>}
    </div>
  )
}
