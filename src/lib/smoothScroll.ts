// Shared helpers for the site's custom (non-native) scrolling: the helix view
// and the 3D tours both turn wheel / touch / key input into a target value and
// ease a displayed value toward it every animation frame.

// Frame-rate independent exponential smoothing. `lambda` is how quickly the
// value closes the gap (per second): the same feel at 30, 60 or 120 fps.
// A per-frame lerp factor k at 60fps equals lambda = -ln(1 - k) * 60.
export function damp(current: number, target: number, lambda: number, dt: number) {
  return current + (target - current) * (1 - Math.exp(-lambda * Math.min(dt, 0.1)))
}

// Wheel deltas come in pixels (Chrome, Safari), lines (Firefox: ~3 per notch)
// or pages. Normalise to pixels and cap single events, so one notch of a
// clicky mouse wheel and a fast trackpad flick both move a sensible amount.
export function wheelPixels(e: WheelEvent, cap = 140) {
  let dy = e.deltaY
  if (e.deltaMode === 1) dy *= 16
  else if (e.deltaMode === 2) dy *= window.innerHeight
  return Math.max(-cap, Math.min(cap, dy))
}

// Settles a scroll gesture on a whole step once input goes quiet. A gesture
// that moved more than `threshold` of a step advances at least one step in
// its direction, so a single wheel notch is never "eaten" by snapping back;
// a tiny accidental nudge returns to where it started.
export function createSnapper({ delay = 160, threshold = 0.05 }: { delay?: number; threshold?: number } = {}) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let gestureStart: number | null = null
  return {
    // Call on every input event. `read` returns the live target in steps;
    // `write` receives the whole step to settle on.
    input(read: () => number, write: (steps: number) => void) {
      if (gestureStart === null) gestureStart = Math.round(read())
      clearTimeout(timer)
      timer = setTimeout(() => {
        const start = gestureStart ?? Math.round(read())
        gestureStart = null
        const moved = read() - start
        write(Math.abs(moved) < threshold ? start : start + Math.sign(moved) * Math.max(1, Math.round(Math.abs(moved))))
      }, delay)
    },
    cancel() { clearTimeout(timer); gestureStart = null },
  }
}
