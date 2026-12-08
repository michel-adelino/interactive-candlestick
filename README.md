# Meridian Desk

A frontend-only trading desk for placing the next candle. Market data is simulated in the browser. Calls, the working forecast, and the last session are stored in `localStorage`.

## Run

```bash
npm install
npm run dev
```

Open the URL Vite prints. The desk starts on `/ES` 1-minute bars.

## What you can do

- Switch market and timeframe from the symbol menu. The tape is deterministic until you turn **Tape** on.
- Read open, high, low, close, and volume on the crosshair.
- Toggle the 20-period EMA and the volume histogram.
- As **Analyst**, search a candle shape, drag it onto the plot, then drag the body to reprice it. Corner handles change the body. Wick handles change the shadows. The sliders write the same candle.
- UP, DOWN, and FLAT update as the candle moves. The bottom cards can be dragged onto the plot to set direction.
- **Save call** keeps the forecast. **Resolve** prints the next bar and marks the call hit, miss, or flat.
- **Viewer** can read the chart and the latest open call, without editing it.
- **Reset demo** in the journal clears this browser’s saved desk.

## Desk model

Probabilities are a visible heuristic: pattern bias, where the forecast closes relative to the last bar, body size versus recent range, wick rejection, and distance from the EMA. They are not a vendor signal.

A live WebSocket feed can replace `generateSeries` later. The chart only reads candles.
