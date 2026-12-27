import type { WeatherType } from '../types/game'
import { WORLD } from './mapData'

const mod = (n: number, m: number) => ((n % m) + m) % m
const particles = Array.from({ length: 500 }, (_, i) => ({
  x: mod(Math.sin(i * 2.168) * 10500, WORLD),
  y: mod(Math.cos(i * 5.47) * 3179, WORLD),
  drift: Math.sin(i) * 0.4 + 1.05,
}))

export function weather(c: CanvasRenderingContext2D, mode: WeatherType, t: number) {
  c.save()
  if (mode === 'RAIN') {
    c.fillStyle = 'rgba(19,35,68,.2)'
    c.fillRect(0, 0, WORLD, WORLD)
    c.strokeStyle = 'rgba(182,225,255,.54)'
    c.lineWidth = 1
    c.beginPath()
    for (const drop of particles) {
      const x = mod(drop.x - t * 70 * drop.drift, WORLD)
      const y = mod(drop.y + t * 360 * drop.drift, WORLD)
      c.moveTo(x, y)
      c.lineTo(x - 2 * drop.drift, y + 10 * drop.drift)
    }
    c.stroke()
    for (const drop of particles.slice(0, 100)) {
      const f = mod(drop.drift + t * 1.6, 1)
      c.globalAlpha = (1 - f) * 0.65
      c.beginPath()
      c.ellipse(drop.x, drop.y, 2 + 5 * f, 1 + 2 * f, 0, 0, Math.PI * 2)
      c.stroke()
    }
  } else if (mode === 'FOG') {
    c.fillStyle = 'rgba(197,206,214,.11)'
    c.fillRect(0, 0, WORLD, WORLD)
    for (const p of particles.slice(0, 28)) {
      const x = mod(p.x + t * 12 * p.drift, WORLD + 500) - 250,
        y = p.y
      const g = c.createRadialGradient(x, y, 0, x, y, 230)
      g.addColorStop(0, 'rgba(225,234,241,.25)')
      g.addColorStop(1, 'rgba(225,234,241,0)')
      c.fillStyle = g
      c.fillRect(x - 230, y - 230, 460, 460)
    }
  } else {
    const leaves = mode === 'AUTUMN_LEAVES'
    for (const [i, p] of particles.slice(0, leaves ? 135 : 55).entries()) {
      const phase = t * p.drift + p.x,
        x = mod(p.x + t * (leaves ? 18 : 1) + Math.cos(phase) * 7, WORLD)
      const y = mod(p.y + t * (leaves ? 25 : -3) * p.drift + Math.sin(phase) * 6, WORLD)
      c.fillStyle = leaves ? ['#ffae51', '#e6663b', '#cf7030', '#e6c948'][i % 4] : '#ffe8a2'
      c.globalAlpha = leaves ? 0.85 : 0.25 + 0.25 * Math.sin(phase)
      c.fillRect(Math.floor(x), Math.floor(y), leaves ? 5 : 2, leaves ? 2 : 2)
      if (leaves) c.fillRect(Math.floor(x + Math.cos(phase) * 3), Math.floor(y) + 2, 3, 2)
    }
  }
  c.restore()
}
