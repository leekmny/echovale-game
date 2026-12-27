export const FIXED_DT = 1 / 60
type Update = (dt: number) => void

export function advance(accumulator: number, frameTime: number, update: Update) {
  let remaining = accumulator + Math.max(0, Math.min(frameTime, 0.25))
  while (remaining + 1e-12 >= FIXED_DT) {
    update(FIXED_DT)
    remaining -= FIXED_DT
  }
  return Math.max(0, remaining)
}

export function startLoop(update: Update, render: (alpha: number) => void) {
  let last = performance.now(),
    remainder = 0,
    frame = 0,
    running = true
  const tick = (now: number) => {
    if (!running) return
    remainder = advance(remainder, (now - last) / 1000, update)
    last = now
    render(remainder / FIXED_DT)
    if (running) frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
  return () => {
    running = false
    cancelAnimationFrame(frame)
  }
}
