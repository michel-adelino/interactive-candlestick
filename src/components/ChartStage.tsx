import { useEffect, useImperativeHandle, useRef, useState, type ReactNode, type RefObject } from 'react'
import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  LineStyle,
  createChart,
  createSeriesMarkers,
} from 'lightweight-charts'
import type {
  AutoscaleInfo,
  CandlestickData,
  Coordinate,
  IChartApi,
  ISeriesApi,
  Logical,
  MouseEventParams,
  SeriesMarker,
  Time,
  UTCTimestamp,
} from 'lightweight-charts'
import { emaSeries } from '../lib/math'
import { formatPrice } from '../lib/format'
import type { Candle, Ohlc, PatternKind, Timeframe } from '../types'
import { ForecastCandle, type ForecastBox } from './ForecastCandle'

function fitForecast(original: () => AutoscaleInfo | null, forecast: { high: number; low: number } | null, dragging: boolean): AutoscaleInfo | null {
  const result = original()
  if (!result?.priceRange || !forecast || dragging) return result
  result.priceRange.minValue = Math.min(result.priceRange.minValue, forecast.low)
  result.priceRange.maxValue = Math.max(result.priceRange.maxValue, forecast.high)
  return result
}

function sameBox(current: ForecastBox | null, next: ForecastBox): boolean {
  if (!current) return false
  return (
    Math.abs(current.x - next.x) < 0.4 &&
    Math.abs(current.width - next.width) < 0.4 &&
    Math.abs(current.highY - next.highY) < 0.4 &&
    Math.abs(current.lowY - next.lowY) < 0.4 &&
    Math.abs(current.openY - next.openY) < 0.4 &&
    Math.abs(current.closeY - next.closeY) < 0.4 &&
    Math.abs(current.plotWidth - next.plotWidth) < 0.4
  )
}

const BULL = '#1ee07a'
const BEAR = '#ff4d4d'

function frameRange(chart: IChartApi, host: HTMLDivElement, count: number, timeframe: Timeframe) {
  const overlay = host.parentElement?.parentElement?.querySelector('.chart-overlay-ui')
  const hostBox = host.getBoundingClientRect()
  const plotWidth = Math.max(240, hostBox.width - chart.priceScale('right').width())
  const overlayWidth =
    overlay && getComputedStyle(overlay).position === 'absolute' ? overlay.getBoundingClientRect().width : 0
  const reserved = overlayWidth > 40 ? overlayWidth + 56 : 24
  const dataBars = 36
  const openFraction = Math.max(0.42, 1 - reserved / plotWidth)
  const rightOffset = Math.max(10, Math.ceil((dataBars + 1) / openFraction) - dataBars)
  chart.timeScale().applyOptions({
    rightOffset,
    barSpacing: 12,
    timeVisible: timeframe !== '1D',
    secondsVisible: false,
  })
  const last = count - 1
  chart.timeScale().setVisibleLogicalRange({
    from: Math.max(0, last - dataBars),
    to: last + rightOffset,
  })
}

export type ChartHandle = {
  clientToPrice: (clientX: number, clientY: number) => number | null
  containsPoint: (clientX: number, clientY: number) => boolean
}

type Props = {
  candles: Candle[]
  timeframe: Timeframe
  digits: number
  forecast: Ohlc | null
  interactive: boolean
  showVolume: boolean
  showEma: boolean
  context: PatternKind | null
  dropActive: boolean
  tick: number
  handleRef: RefObject<ChartHandle | null>
  onForecast: (candle: Ohlc) => void
  onDragActive: (active: boolean) => void
  onHover: (candle: Candle | null) => void
  children?: ReactNode
}

export function ChartStage({
  candles,
  timeframe,
  digits,
  forecast,
  interactive,
  showVolume,
  showEma,
  context,
  dropActive,
  tick,
  handleRef,
  onForecast,
  onDragActive,
  onHover,
  children,
}: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<IChartApi | null>(null)
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null)
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null)
  const emaSeriesRef = useRef<ISeriesApi<'Line'> | null>(null)
  const markersRef = useRef<ReturnType<typeof createSeriesMarkers<Time>> | null>(null)
  const candlesRef = useRef(candles)
  const forecastRef = useRef(forecast)
  const draggingRef = useRef(false)
  const measureRef = useRef<() => void>(() => {})
  const onHoverRef = useRef(onHover)
  const signatureRef = useRef('')
  const nudgeRef = useRef(0)
  const reserveRef = useRef(-1)
  const [box, setBox] = useState<ForecastBox | null>(null)
  const [scaleWidth, setScaleWidth] = useState(72)

  candlesRef.current = candles
  forecastRef.current = forecast
  onHoverRef.current = onHover

  const priceForY = (y: number) => {
    const series = candleSeriesRef.current
    const bars = candlesRef.current
    if (!series || bars.length === 0) return null
    const last = bars[bars.length - 1]
    const direct = series.coordinateToPrice(y as Coordinate)
    if (direct != null && y >= 0 && hostRef.current && y <= hostRef.current.clientHeight) {
      return Number(direct)
    }
    const yHigh = series.priceToCoordinate(last.high)
    const yLow = series.priceToCoordinate(last.low === last.high ? last.low - last.close * 0.001 : last.low)
    if (yHigh == null || yLow == null || Number(yHigh) === Number(yLow)) {
      return direct == null ? null : Number(direct)
    }
    const lowPrice = last.low === last.high ? last.low - last.close * 0.001 : last.low
    const progress = (y - Number(yHigh)) / (Number(yLow) - Number(yHigh))
    return last.high + progress * (lowPrice - last.high)
  }

  const yForPrice = (price: number) => {
    const series = candleSeriesRef.current
    const bars = candlesRef.current
    if (!series || bars.length === 0) return null
    const direct = series.priceToCoordinate(price)
    if (direct != null) return Number(direct)
    const last = bars[bars.length - 1]
    const yHigh = series.priceToCoordinate(last.high)
    const yLow = series.priceToCoordinate(last.low)
    if (yHigh == null || yLow == null || last.high === last.low) return null
    const progress = (price - last.high) / (last.low - last.high)
    return Number(yHigh) + progress * (Number(yLow) - Number(yHigh))
  }

  useImperativeHandle(handleRef, () => ({
    clientToPrice: (_clientX: number, clientY: number) => {
      const host = hostRef.current
      if (!host) return null
      return priceForY(clientY - host.getBoundingClientRect().top)
    },
    containsPoint: (clientX: number, clientY: number) => {
      const host = hostRef.current
      const chart = chartRef.current
      if (!host || !chart) return false
      const rect = host.getBoundingClientRect()
      const x = clientX - rect.left
      const y = clientY - rect.top
      return (
        x >= 0 &&
        y >= 0 &&
        x <= rect.width - chart.priceScale('right').width() &&
        y <= rect.height - chart.timeScale().height()
      )
    },
  }))

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const chart = createChart(host, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: '#0b0d12' },
        textColor: '#8b919c',
        fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
        fontSize: 11,
      },
      grid: {
        vertLines: { color: 'rgba(255,255,255,0.06)' },
        horzLines: { color: 'rgba(255,255,255,0.06)' },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: 'rgba(255,255,255,0.2)', labelBackgroundColor: '#2a2f3a' },
        horzLine: { color: 'rgba(255,255,255,0.2)', labelBackgroundColor: '#2a2f3a' },
      },
      rightPriceScale: {
        borderColor: 'rgba(255,255,255,0.08)',
        scaleMargins: { top: 0.08, bottom: 0.22 },
      },
      timeScale: {
        borderColor: 'rgba(255,255,255,0.08)',
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 8,
        barSpacing: 10,
      },
      handleScroll: true,
      handleScale: true,
    })
    const series = chart.addSeries(CandlestickSeries, {
      upColor: BULL,
      downColor: BEAR,
      borderUpColor: BULL,
      borderDownColor: BEAR,
      wickUpColor: BULL,
      wickDownColor: BEAR,
      priceLineVisible: true,
      priceLineStyle: LineStyle.Dashed,
      priceLineWidth: 1,
      priceLineColor: 'rgba(255,255,255,0.35)',
    })
    const volume = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: 'volume',
      priceLineVisible: false,
      lastValueVisible: false,
    })
    chart.priceScale('volume').applyOptions({
      scaleMargins: { top: 0.76, bottom: 0 },
      visible: false,
    })
    const ema = chart.addSeries(LineSeries, {
      color: '#8aa2c0',
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
    })
    series.applyOptions({
      autoscaleInfoProvider: (original: () => AutoscaleInfo | null) =>
        fitForecast(original, forecastRef.current, draggingRef.current),
    })
    const markers = createSeriesMarkers(series, [])
    chartRef.current = chart
    candleSeriesRef.current = series
    volumeSeriesRef.current = volume
    emaSeriesRef.current = ema
    markersRef.current = markers

    const onRange = () => measureRef.current()
    const onCross = (param: MouseEventParams<Time>) => {
      if (!param.time || !param.point) {
        onHoverRef.current(null)
        return
      }
      const match = candlesRef.current.find((candle) => candle.time === Number(param.time))
      onHoverRef.current(match ?? null)
    }
    chart.timeScale().subscribeVisibleLogicalRangeChange(onRange)
    chart.timeScale().subscribeSizeChange(onRange)
    chart.subscribeCrosshairMove(onCross)

    return () => {
      chart.timeScale().unsubscribeVisibleLogicalRangeChange(onRange)
      chart.timeScale().unsubscribeSizeChange(onRange)
      chart.unsubscribeCrosshairMove(onCross)
      chart.remove()
      chartRef.current = null
      candleSeriesRef.current = null
      volumeSeriesRef.current = null
      emaSeriesRef.current = null
      markersRef.current = null
      signatureRef.current = ''
    }
  }, [])

  useEffect(() => {
    const chart = chartRef.current
    const series = candleSeriesRef.current
    const volume = volumeSeriesRef.current
    const ema = emaSeriesRef.current
    if (!chart || !series || !volume || !ema || candles.length === 0) return

    const signature = `${timeframe}|${candles[0].time}`
    const candleData: CandlestickData[] = candles.map((candle) => ({
      time: candle.time as UTCTimestamp,
      open: candle.open,
      high: candle.high,
      low: candle.low,
      close: candle.close,
    }))
    const volumeData = showVolume
      ? candles.map((candle) => ({
          time: candle.time as UTCTimestamp,
          value: candle.volume,
          color: 'rgba(154, 160, 171, 0.38)',
        }))
      : []
    const emaData = showEma
      ? emaSeries(candles).map((point) => ({ time: point.time as UTCTimestamp, value: point.value }))
      : []

    if (signatureRef.current !== signature) {
      series.setData(candleData)
      signatureRef.current = signature
      chart.applyOptions({
        localization: { priceFormatter: (price: number) => formatPrice(price, digits) },
      })
      nudgeRef.current = 0
      const host = hostRef.current
      if (host) frameRange(chart, host, candles.length, timeframe)
    } else {
      series.update(candleData[candleData.length - 1])
    }
    volume.setData(volumeData)
    ema.setData(emaData)

    const last = candles[candles.length - 1]
    series.applyOptions({
      priceLineColor: last.close >= last.open ? BULL : BEAR,
    })
    requestAnimationFrame(() => measureRef.current())
  }, [candles, digits, showEma, showVolume, timeframe])

  useEffect(() => {
    const markers = markersRef.current
    if (!markers) return
    if (!context || context === 'single' || candles.length < 2) {
      markers.setMarkers([])
      return
    }
    const count = context === 'triple' ? 2 : 1
    const items: SeriesMarker<Time>[] = []
    for (let index = 0; index < count; index += 1) {
      const candle = candles[candles.length - 1 - index]
      items.push({
        time: candle.time as UTCTimestamp,
        position: 'aboveBar',
        color: 'rgba(232, 234, 239, 0.8)',
        shape: 'circle',
        size: 0.5,
      })
    }
    markers.setMarkers(items)
  }, [candles, context])

  measureRef.current = () => {
    const chart = chartRef.current
    const host = hostRef.current
    const bars = candlesRef.current
    const next = forecastRef.current
    if (!chart || !host || bars.length < 2 || !next) {
      setBox(null)
      return
    }
    const lastIndex = bars.length - 1
    const x = chart.timeScale().logicalToCoordinate((lastIndex + 1) as Logical)
    const xLast = chart.timeScale().logicalToCoordinate(lastIndex as Logical)
    const xPrev = chart.timeScale().logicalToCoordinate((lastIndex - 1) as Logical)
    const highY = yForPrice(next.high)
    const lowY = yForPrice(next.low)
    const openY = yForPrice(next.open)
    const closeY = yForPrice(next.close)
    if (x == null || xLast == null || xPrev == null || highY == null || lowY == null || openY == null || closeY == null) {
      setBox(null)
      return
    }
    const overlayNow = host.parentElement?.parentElement?.querySelector('.chart-overlay-ui')
    const reserved =
      overlayNow && getComputedStyle(overlayNow).position === 'absolute'
        ? overlayNow.getBoundingClientRect().width
        : 0
    if (Math.abs(reserved - reserveRef.current) > 48) {
      reserveRef.current = reserved
      nudgeRef.current = 0
      frameRange(chart, host, bars.length, timeframe)
      requestAnimationFrame(() => measureRef.current())
      return
    }
    const slot = Math.abs(Number(xLast) - Number(xPrev)) || 12
    const priceWidth = chart.priceScale('right').width()
    const overlay = host.parentElement?.parentElement?.querySelector('.chart-overlay-ui')
    if (overlay && getComputedStyle(overlay).position === 'absolute' && nudgeRef.current < 2) {
      const limit = overlay.getBoundingClientRect().left - host.getBoundingClientRect().left - 28
      if (Number(x) > limit && limit > 80) {
        const range = chart.timeScale().getVisibleLogicalRange()
        if (range) {
          nudgeRef.current += 1
          chart.timeScale().setVisibleLogicalRange({
            from: range.from,
            to: range.to + (Number(x) - limit) / Math.max(slot, 8) + 0.6,
          })
        }
      }
    }
    const nextBox: ForecastBox = {
      x: Number(x),
      width: Math.max(8, Math.min(16, slot * 0.62)),
      highY,
      lowY,
      openY,
      closeY,
      plotWidth: host.clientWidth - priceWidth,
    }
    setScaleWidth((current) => (current === priceWidth ? current : priceWidth))
    setBox((current) => (sameBox(current, nextBox) ? current : nextBox))
  }

  useEffect(() => {
    const frame = requestAnimationFrame(() => measureRef.current())
    return () => cancelAnimationFrame(frame)
  }, [candles, forecast])

  useEffect(() => {
    if (draggingRef.current) return
    candleSeriesRef.current?.applyOptions({
      autoscaleInfoProvider: (original: () => AutoscaleInfo | null) =>
        fitForecast(original, forecastRef.current, draggingRef.current),
    })
  }, [forecast])

  return (
    <div className={`chart-body ${dropActive ? 'is-drop' : ''}`} style={{ ['--scale-width' as string]: `${scaleWidth + 14}px` }}>
      <div className="chart-overlay-ui">{children}</div>
      <div className={`plot ${dropActive ? 'is-drop' : ''}`}>
        <div className="chart-host" ref={hostRef} />
        {box && forecast && (
          <ForecastCandle
            box={box}
            candle={forecast}
            tick={tick}
            interactive={interactive}
            priceAt={(clientY) => {
              const host = hostRef.current
              if (!host) return null
              return priceForY(clientY - host.getBoundingClientRect().top)
            }}
            onChange={onForecast}
            onDragActive={(active) => {
              draggingRef.current = active
              onDragActive(active)
              if (!active) {
                candleSeriesRef.current?.applyOptions({
                  autoscaleInfoProvider: (original: () => AutoscaleInfo | null) =>
                    fitForecast(original, forecastRef.current, false),
                })
              }
            }}
          />
        )}
      </div>
    </div>
  )
}
