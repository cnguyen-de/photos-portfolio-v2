const MIN_DISTANCE = 50

/** Listeners that turn a swipe to the left into a step forwards, and one to the right backwards. */
export function useSwipe(step: (delta: 1 | -1) => unknown) {
  let from: { x: number; y: number } | null = null

  return {
    onTouchstartPassive(event: TouchEvent) {
      const [first] = event.touches
      from = event.touches.length === 1 && first ? { x: first.clientX, y: first.clientY } : null
    },
    onTouchendPassive(event: TouchEvent) {
      const end = event.changedTouches[0]
      if (!from || !end) return
      const dx = end.clientX - from.x
      const dy = end.clientY - from.y
      from = null
      if (Math.abs(dx) > MIN_DISTANCE && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1)
    },
  }
}
