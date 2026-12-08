type PressHandlers = {
  onClick: () => void
  onDragStart: (x: number, y: number) => void
  onDrag: (x: number, y: number) => void
  onDrop: (x: number, y: number) => void
}

export function trackPress(startX: number, startY: number, handlers: PressHandlers): void {
  let dragging = false
  const move = (event: PointerEvent) => {
    if (!dragging && Math.hypot(event.clientX - startX, event.clientY - startY) > 6) {
      dragging = true
      handlers.onDragStart(event.clientX, event.clientY)
    } else if (dragging) {
      handlers.onDrag(event.clientX, event.clientY)
    }
  }
  const up = (event: PointerEvent) => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    if (dragging) handlers.onDrop(event.clientX, event.clientY)
    else handlers.onClick()
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
}
