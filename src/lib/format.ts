export function formatPrice(value: number, digits: number): string {
  return value.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}

export function formatDelta(delta: number, digits: number): string {
  const absolute = Math.abs(delta).toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
  if (delta > 0) return `+${absolute}`
  if (delta < 0) return `-${absolute}`
  return absolute
}

export function formatPercent(fraction: number): string {
  const percent = fraction * 100
  const text = `${percent > 0 ? '+' : ''}${percent.toFixed(2)}%`
  return `(${text})`
}

export function formatProbability(value: number): string {
  return `${value.toFixed(1)}%`
}

export function formatVolume(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`
  return value.toFixed(0)
}

export function formatClock(date: Date): string {
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

export function formatStamp(time: number): string {
  return new Date(time).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
