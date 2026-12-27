import { buildings, lamps, WORLD, ZONES, type Point } from './mapData'

export function roofAlpha(current: number, inside: boolean, elapsedMs: number) {
  const step = (0.88 * Math.max(0, elapsedMs)) / 220
  return inside ? Math.max(0.12, current - step) : Math.min(1, current + step)
}

export const indoorOpacity = (roof: number) => Math.max(0, Math.min(1, (1 - roof) / 0.88))

export function darkness(minute: number) {
  const t = ((minute % 1440) + 1440) % 1440
  if (t < 300 || t >= 1200) return 0.72
  if (t < 420) return (0.72 * (420 - t)) / 120
  if (t < 1050) return 0
  return (0.35 * (t - 1050)) / 150
}

type Light = [number, number, number]
const fixed: Light[] = [
  ...lamps.map((p): Light => [p.x * 32 + 16, p.y * 32 - 7, 96]),
  ...buildings.flatMap((id) => {
    const [x, y, r, b] = ZONES[id].bounds
    return [
      [x * 32 + 32, b * 32 - 7, 64],
      [r * 32, b * 32 - 7, 64],
      [(x + r + 1) * 16, (y + b + 1) * 16, 64],
    ] as Light[]
  }),
  [15.5 * 32, 14.9 * 32, 54],
  [13.5 * 32, 27.5 * 32, 64],
  [19.5 * 32, 27.5 * 32, 64],
]
function halo(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  const gradient = c.createRadialGradient(x, y, 0, x, y, r)
  gradient.addColorStop(0, color)
  gradient.addColorStop(1, 'rgba(0,0,0,0)')
  c.fillStyle = gradient
  c.fillRect(x - r, y - r, r * 2, r * 2)
}

export class Lighting {
  private readonly mask = document.createElement('canvas')
  private readonly c = this.mask.getContext('2d')!
  constructor() {
    this.mask.width = this.mask.height = WORLD / 2
    this.c.scale(0.5, 0.5)
  }
  draw(canvas: CanvasRenderingContext2D, minute: number, p: Point, time: number) {
    const opacity = darkness(minute)
    const lights: Light[] = [...fixed, [p.x, p.y, 88], [848, 396, 72], [272, 396, 55]]
    if (opacity > 0) {
      const m = this.c
      m.clearRect(0, 0, WORLD, WORLD)
      m.fillStyle =
        minute < 420 && minute >= 300
          ? '#312E81'
          : minute >= 1050 && minute < 1200
            ? '#EA580C'
            : '#0B1026'
      m.fillRect(0, 0, WORLD, WORLD)
      m.globalCompositeOperation = 'destination-out'
      for (const [x, y, r] of lights) halo(m, x, y, r, '#fff')
      m.globalCompositeOperation = 'source-over'
      canvas.save()
      canvas.globalAlpha = opacity
      canvas.drawImage(this.mask, 0, 0, WORLD, WORLD)
      canvas.globalCompositeOperation = 'lighter'
      canvas.globalAlpha = (0.18 * opacity) / 0.72
      for (const [x, y, r] of lights) halo(canvas, x, y, r, '#FDE68A')
      canvas.restore()
    }
    canvas.save()
    canvas.globalCompositeOperation = 'lighter'
    canvas.globalAlpha = 0.35 + 0.045 * Math.sin(time * 7) + 0.025 * Math.cos(time * 17)
    halo(canvas, 848, 395, 64, '#ff8220')
    halo(canvas, 272, 395, 50, '#ef6811')
    canvas.restore()
  }
}
