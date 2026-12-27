import type { WeatherType } from '../types/game'
import { Lighting, indoorOpacity, roofAlpha } from './lighting'
import {
  buildings,
  furniture,
  isPier,
  isWater,
  TILE,
  WORLD,
  ZONES,
  zoneAt,
  type Point,
  type ZoneId,
} from './mapData'
import { Surface, hash, ink, person, prop, tree } from './pixelArt'
import { ground, building } from './villageArt'
import { weather } from './weather'

type Actor = Point & { prev?: Point }
type Resident = Actor & { id: string; name: string }
export interface Frame {
  player: Actor
  npcs: Resident[]
  clues: Point[]
  minute: number
  weather: WeatherType
  target?: Point | null
  path?: Point[]
}
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))
const pos = (n: number) => (n + 0.5) * TILE
export function hudShift(playerY: number, height: number) {
  return (
    clamp(playerY, Math.min(260, height * 0.36), height - Math.min(220, height * 0.33)) - playerY
  )
}

// Non-playable scenery behind the HUD. The logical map and movement stay clamped to 32×32.
function margins() {
  const s = new Surface(512, 416)
  s.rect(0, 0, 512, 208, '#223733')
  for (let y = 0; y < 10; y++)
    for (let x = 0; x < 20; x++) {
      s.paint(tree('pine', (x + y) % 3), x * 27 - (y % 2) * 12, y * 21 - 12, 2)
    }
  s.rect(0, 208, 512, 208, '#1D4ED8')
  for (let i = 0; i < 1500; i++)
    s.rect(hash(i, 1) * 512, 208 + hash(i, 2) * 208, 2 + (i % 7), 1, i % 8 ? '#2563EB' : '#60a5fa')
  return s.image
}
function interpolate(actor: Actor, alpha: number) {
  const prev = actor.prev ?? actor
  if (Math.hypot(prev.x - actor.x, prev.y - actor.y) > 1.5) return actor
  return { x: prev.x + (actor.x - prev.x) * alpha, y: prev.y + (actor.y - prev.y) * alpha }
}
function baseMap() {
  const m = new Surface(160, 160)
  m.rect(0, 0, 160, 160, '#41583e')
  m.rect(72, 41, 15, 96, '#ad9661')
  m.rect(12, 69, 138, 8, '#ad9661')
  m.rect(60, 60, 40, 40, '#888174')
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      if (isWater(x, y)) m.rect(x * 5, y * 5, 5, 5, '#385e7a')
      else if (isPier(x, y)) m.rect(x * 5, y * 5, 5, 5, '#c49160')
    }
  for (const [x, y, k] of furniture) {
    if (k === 'birch' || k === 'pine' || k === 'oak') m.oval(x * 5 + 2, y * 5 + 2, 3, 3, '#203c35')
  }
  for (const id of buildings) {
    const {
      bounds: [x, y, r, b],
      door,
    } = ZONES[id]
    m.box(
      x * 5,
      y * 5,
      (r - x + 1) * 5,
      (b - y + 1) * 5,
      id.startsWith('COTTAGE') ? '#785549' : '#63535a',
      '#372931',
    )
    m.rect(x * 5 + 1, y * 5 + 1, (r - x + 1) * 5 - 2, 2, '#bb9167')
    m.rect(door.x * 5 + 1, door.y * 5 + 1, 3, 3, '#ffd980')
  }
  return m.image
}

const names: Partial<Record<ZoneId, string>> = {
  INN: '은빛 등불 여관',
  FORGE: '아이언루트 대장간',
  TOWN_HALL: '에코베일 시청',
  APOTHECARY: '브라이어 약초상',
  LIBRARY: '기록보관 도서관',
}

export class PixelRenderer {
  private c: CanvasRenderingContext2D
  private terrain = ground()
  private outside = margins()
  private roofs = buildings.map((id) => ({ id, image: building(id), alpha: 1 }))
  private lights = new Lighting()
  private minimap = baseMap()
  private viewport = { x: 0, y: 0, w: 0, h: 0, offset: 0 }
  private last = 0
  private faces = new Map<string, number>()
  private signs: Array<{ x: number; y: number; width: number; door: Point }> = []
  private slow = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

  constructor(
    private canvas: HTMLCanvasElement,
    private mini?: HTMLCanvasElement | null,
  ) {
    this.c = canvas.getContext('2d', { alpha: false })!
  }

  screenToTile(x: number, y: number) {
    const rect = this.canvas.getBoundingClientRect(),
      v = this.viewport
    const wx = v.x + ((x - rect.left) / rect.width) * v.w,
      wy = v.y - v.offset + ((y - rect.top) / rect.height) * v.h
    const sign = this.signs.find((s) => Math.abs(s.x - wx) < s.width / 2 && Math.abs(s.y - wy) < 8)
    return sign
      ? { ...sign.door }
      : { x: clamp(Math.floor(wx / 32), 0, 31), y: clamp(Math.floor(wy / 32), 0, 31) }
  }

  miniToTile(x: number, y: number) {
    const rect = this.mini?.getBoundingClientRect()
    if (!rect) return this.screenToTile(x, y)
    return {
      x: clamp(Math.floor(((x - rect.left) / rect.width) * 32), 0, 31),
      y: clamp(Math.floor(((y - rect.top) / rect.height) * 32), 0, 31),
    }
  }

  private camera(player: Point, elapsed: number) {
    const { canvas, c, viewport: v } = this
    const width = Math.max(1, canvas.clientWidth),
      height = Math.max(1, canvas.clientHeight)
    const density = Math.min(2, window.devicePixelRatio || 1)
    const cw = Math.round(width * density),
      ch = Math.round(height * density)
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw
      canvas.height = ch
    }
    c.imageSmoothingEnabled = false
    const scale = Math.max(
      width / WORLD,
      height / WORLD,
      Math.min(width / (width < 640 ? 390 : 670), height / 502),
    )
    const fresh = v.w === 0
    v.w = width / scale
    v.h = height / scale
    const speed = fresh || this.slow ? 1 : 1 - Math.exp(-elapsed * 0.012)
    const tx = clamp(player.x - v.w * 0.5, 0, WORLD - v.w)
    const ty = clamp(player.y - v.h * 0.59, 0, WORLD - v.h)
    v.x = clamp(v.x + (tx - v.x) * speed, 0, WORLD - v.w)
    v.y = clamp(v.y + (ty - v.y) * speed, 0, WORLD - v.h)
    const zoom = scale * density
    v.offset = hudShift((player.y - v.y) * scale, height) / scale
    c.setTransform(zoom, 0, 0, zoom, -Math.round(v.x * zoom), -Math.round((v.y - v.offset) * zoom))
    if (v.offset !== 0) {
      const top = v.offset > 0
      const y = top ? -416 : WORLD
      c.drawImage(this.outside, 0, top ? 0 : 208, 512, 208, 0, y, WORLD, 416)
      const fade = c.createLinearGradient(0, top ? 0 : WORLD, 0, top ? -300 : WORLD + 300)
      fade.addColorStop(0, '#14121d44')
      fade.addColorStop(1, '#14121dfc')
      c.fillStyle = fade
      c.fillRect(0, y, WORLD, 416)
    }
  }

  private map(frame: Frame, p: Point) {
    const m = this.mini?.getContext('2d')
    if (!m) return
    const v = this.viewport
    m.drawImage(this.minimap, 0, 0)
    m.lineWidth = 1
    m.strokeStyle = '#fff2ca99'
    const top = Math.max(0, v.y - v.offset),
      bottom = Math.min(WORLD, v.y - v.offset + v.h)
    m.strokeRect(v.x / 6.4 + 0.5, top / 6.4 + 0.5, v.w / 6.4 - 1, (bottom - top) / 6.4 - 1)
    for (const a of frame.npcs) {
      m.fillStyle = '#271d36'
      m.fillRect(Math.round(a.x * 5), Math.round(a.y * 5), 5, 5)
      m.fillStyle = '#ffd7b0'
      m.fillRect(Math.round(a.x * 5) + 1, Math.round(a.y * 5) + 1, 3, 3)
    }
    for (const a of frame.clues) {
      m.save()
      m.translate(a.x * 5 + 2.5, a.y * 5 + 2.5)
      m.rotate(Math.PI * 0.25)
      m.fillStyle = '#043e56'
      m.fillRect(-4, -4, 8, 8)
      m.fillStyle = '#5ce6ff'
      m.fillRect(-2.5, -2.5, 5, 5)
      m.restore()
    }
    m.beginPath()
    m.arc(p.x / 6.4, p.y / 6.4, 4, 0, Math.PI * 2)
    m.fillStyle = '#fff28b'
    m.fill()
    m.strokeStyle = '#522f19'
    m.lineWidth = 1.5
    m.stroke()
  }

  private animateTerrain(t: number) {
    const c = this.c,
      phase = (2 * Math.PI * t) / 0.6
    for (let x = 9; x <= 22; x++)
      for (let y = 28; y < 32; y++) {
        if (!isWater(x, y)) continue
        c.fillStyle = '#60A5FA'
        c.globalAlpha = 0.6 + 0.32 * Math.sin(phase + hash(x, y) * 10)
        c.fillRect(
          x * 32 + 6 + Math.round(4 * Math.sin(phase * 0.5 + x + y)),
          y * 32 + Math.floor(hash(x, y) * 24),
          12,
          2,
        )
      }
    c.globalAlpha = 1
    c.fillStyle = '#d8fbff'
    for (const x of [13, 19]) {
      const y = 29 * 32 - 12 + 2 * Math.round(Math.sin(t * 2 + x))
      c.drawImage(prop('boat'), x * 32 - 12, y, 56, 56)
    }
    for (const x of [26, 8]) {
      c.fillStyle = '#ffcd52'
      const height = 3 + Math.round(Math.sin(t * 11 + x) * 2)
      c.fillRect(x * 32 + 16, 12 * 32 + 18 - height, 4, height)
    }
  }

  private label(
    x: number,
    y: number,
    text: string,
    color: string,
    large = false,
    people = 0,
    clues = 0,
  ) {
    const c = this.c
    c.save()
    c.font = (large ? '700 10px ' : '700 9px ') + 'Pretendard, "Malgun Gothic", sans-serif'
    const textWidth = Math.ceil(c.measureText(text).width)
    const extra = (Number(people > 0) + Number(clues > 0)) * 17
    const width = textWidth + 11 + extra
    c.fillStyle = '#171824e0'
    c.fillRect(x - width / 2, y - 7, width, 14)
    c.fillStyle = large ? '#a37c44' : '#63505c'
    c.fillRect(x - width / 2, y + 6, width, 1)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = color
    c.fillText(text, x - extra / 2, y + 0.5)
    let u = Math.round(x + width / 2 - extra - 1)
    if (people) {
      c.fillStyle = '#f7dfba'
      c.fillRect(u + 1, y - 4, 4, 4)
      c.fillRect(u, y + 1, 6, 3)
      c.fillText(String(people), u + 10, y + 0.5)
      u += 17
    }
    if (clues) {
      c.fillStyle = '#66e6ff'
      for (let j = -3; j <= 3; j++) c.fillRect(u + Math.abs(j), y + j, 7 - 2 * Math.abs(j), 1)
      c.fillText(String(clues), u + 11, y + 0.5)
    }
    c.restore()
    return width
  }

  private actor(id: string, p: Point, actor: Actor, time: number, name?: string) {
    const c = this.c,
      x = Math.round(pos(p.x)),
      y = Math.round(pos(p.y))
    const dx = actor.x - (actor.prev?.x ?? actor.x),
      dy = actor.y - (actor.prev?.y ?? actor.y)
    const moving = Math.hypot(dx, dy) > 0.0001
    if (moving) this.faces.set(id, Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : dy < 0 ? 3 : 0)
    const step = moving ? [1, 0, 2, 0][Math.floor(time * 10) % 4] : 0
    c.beginPath()
    c.ellipse(x, y + 11, 11, 4, 0, 0, Math.PI * 2)
    c.fillStyle = '#15112085'
    c.fill()
    const active = id === 'player'
    if (active) {
      c.lineWidth = 1.2
      c.strokeStyle = '#ffdf7d'
      c.stroke()
      const k = this.slow ? 0 : Math.round(Math.sin(time * 3) * 1.5)
      for (let i = 0; i < 4; i++) {
        c.fillStyle = ink
        c.fillRect(x - 6 + i, y - 30 + 2 * i + k, 12 - i * 2, 3)
        c.fillStyle = '#ffe088'
        c.fillRect(x - 5 + i, y - 30 + 2 * i + k, 10 - i * 2, 2)
      }
    }
    const sprite = person(
      id,
      this.faces.get(id) ?? 0,
      step,
      (time + hash(id.length, 1) * 5) % 5 < 0.12,
    )
    c.drawImage(sprite, x - 16, y - 19 - (step ? 2 : 0), 32, 32)
    if (name) this.label(x, y - 29, name, '#fff3d7')
  }

  private clue(p: Point, t: number) {
    const c = this.c,
      x = pos(p.x),
      y = pos(p.y) + (this.slow ? 0 : Math.round(Math.sin(t * 3 + p.x) * 2))
    const light = c.createRadialGradient(x, y, 0, x, y, 23)
    light.addColorStop(0, '#66e9ffb0')
    light.addColorStop(1, '#31bcff00')
    c.fillStyle = light
    c.fillRect(x - 23, y - 23, 46, 46)
    for (let i = -6; i <= 6; i++) {
      const size = 6 - Math.abs(i)
      c.fillStyle = '#13394a'
      c.fillRect(x - size - 2, y + i * 1.5, 4 + 2 * size, 2)
      c.fillStyle = i > 0 ? '#38BDF8' : '#8af3ff'
      c.fillRect(x - size - 1, y + i * 1.5, 2 + 2 * size, 2)
    }
    c.fillStyle = '#edfeff'
    c.fillRect(x - 1, y - 5, 2, 8)
    c.fillRect(x - 3, y - 2, 6, 2)
    c.fillRect(x + 9, y - 8, 2, 6)
    c.fillRect(x + 7, y - 6, 6, 2)
  }

  draw(frame: Frame, alpha = 1) {
    const now = performance.now(),
      elapsed = Math.min(250, Math.max(1, now - this.last))
    this.last = now
    const time = now * 0.001
    const player = interpolate(frame.player, alpha),
      p = { x: pos(player.x), y: pos(player.y) }
    const c = this.c
    this.camera(p, elapsed)
    c.drawImage(this.terrain, 0, 0, WORLD, WORLD)
    this.animateTerrain(time)
    const zone = zoneAt(player)
    for (const roof of this.roofs) {
      const {
        bounds: [x, y],
      } = ZONES[roof.id]
      roof.alpha = roofAlpha(roof.alpha, zone === roof.id, this.slow ? 220 : elapsed)
      c.globalAlpha = roof.alpha
      c.drawImage(roof.image, x * 32 - 8, y * 32 - 28, roof.image.width * 2, roof.image.height * 2)
      if (!this.slow && ['FORGE', 'INN', 'TOWN_HALL'].includes(roof.id)) {
        const chimney = x * 32 - 8 + 2 * (roof.id === 'FORGE' ? 24 : roof.image.width - 24)
        for (let i = 0; i < 5; i++) {
          const f = (i / 5 + time * 0.37 + x * 0.12) % 1,
            w = 4 + Math.floor(f * 6) * 2
          c.globalAlpha = (1 - f) * 0.3 * roof.alpha
          c.fillStyle = '#eedcc3'
          c.fillRect(
            chimney + Math.floor(f * 27 + Math.sin(i + time) * 3) - w * 0.5,
            y * 32 - 25 - Math.floor(f * 51),
            w,
            w * 0.75,
          )
        }
      }
    }
    c.globalAlpha = 1
    this.lights.draw(c, frame.minute, p, time)
    weather(c, frame.weather, this.slow ? 0 : time)
    this.signs = []
    for (const roof of this.roofs) {
      const {
        bounds: [a, , r, b],
        door,
      } = ZONES[roof.id]
      const people = frame.npcs.filter((n) => zoneAt(n) === roof.id).length
      const clues = frame.clues.filter((q) => zoneAt(q) === roof.id).length
      const label = names[roof.id] ?? (people || clues ? ZONES[roof.id].name : '')
      if (label && roof.alpha > 0.5) {
        const x = (a + r + 1) * 16,
          y = b * 32 + 36
        const top = (y - this.viewport.y + this.viewport.offset) / this.viewport.h
        const left = (x - this.viewport.x) / this.viewport.w
        if (
          top > 0.03 &&
          top < 0.97 &&
          left > 0.045 &&
          left < 0.955 &&
          !(top < 0.27 && (left < 0.2 || left > 0.83))
        ) {
          const width = this.label(x, y, label, '#ffdf99', true, people, clues)
          this.signs.push({ x, y, width, door })
        }
      }
      if (roof.alpha > 0.5 && door.y !== b) {
        c.fillStyle = '#ffd970'
        c.fillRect(pos(door.x) - 5, pos(door.y) + 2, 10, 2)
      }
    }
    for (const q of frame.path ?? []) {
      c.fillStyle = '#292032'
      c.fillRect(pos(q.x) - 3, pos(q.y) - 3, 6, 6)
      c.fillStyle = '#ffe07d'
      c.fillRect(pos(q.x) - 2, pos(q.y) - 2, 4, 4)
    }
    if (frame.target) {
      c.lineWidth = 1.6
      c.strokeStyle = '#fff2ac'
      c.strokeRect(pos(frame.target.x) - 13, pos(frame.target.y) - 13, 26, 26)
    }
    const visibility = (q: Point) => {
      const place = zoneAt(q)
      const roof = this.roofs.find((r) => r.id === place)
      return roof ? indoorOpacity(roof.alpha) : 1
    }
    for (const npc of frame.npcs) {
      const loc = interpolate(npc, alpha)
      c.globalAlpha = visibility(loc)
      if (c.globalAlpha > 0) this.actor(npc.id, loc, npc, time, npc.name)
    }
    for (const clue of frame.clues) {
      c.globalAlpha = visibility(clue)
      if (c.globalAlpha > 0) this.clue(clue, time)
    }
    c.globalAlpha = 1
    this.actor('player', player, frame.player, time)
    this.map(frame, p)
  }
}
