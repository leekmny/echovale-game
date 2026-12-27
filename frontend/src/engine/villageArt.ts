import {
  ZONES,
  buildings,
  isWater,
  isPier,
  isWall,
  zoneAt,
  type ZoneId,
  furniture,
} from './mapData'
import { Surface, ink, oak, bark, honey, shadow, atlas, hash, prop, tree } from './pixelArt'

const isLane = (x: number, y: number) =>
  (x >= 14 && x <= 17 && y >= 9 && y <= 27) ||
  (y >= 13 && y <= 15 && x >= 2 && x <= 29) ||
  ((y === 9 || y === 10) && x >= 5 && x <= 26) ||
  ((x === 10 || x === 21) && y >= 9 && y <= 18) ||
  ((y === 17 || y === 18) && x >= 5 && x <= 26) ||
  (y === 24 && x >= 4 && x <= 24) ||
  (x === 8 && y >= 18 && y <= 24) ||
  (x === 23 && y >= 16 && y <= 26) ||
  (x === 11 && y === 19) ||
  (x === 20 && y === 19)
const near = (a: number, b: number) => Math.abs(a - 15.5) + Math.abs(b - 15.5)
function tile(x: number, y: number) {
  const id = zoneAt({ x, y })
  const kind = isWater(x, y)
    ? 'water'
    : isPier(x, y)
      ? 'deck'
      : id && buildings.includes(id)
        ? isWall(x, y)
          ? 'wall'
          : 'wood'
        : id === 'PLAZA' && near(x, y) <= 6
          ? 'stone'
          : isLane(x, y)
            ? 'lane'
            : y >= 26 && x >= 9 && x <= 22
              ? 'sand'
              : 'grass'
  const v = Math.floor(hash(x, y) * 12)
  return atlas(kind + v, (s) => {
    const r = s.rect.bind(s)
    if (kind === 'grass') {
      r(0, 0, 16, 16, ['#486b49', '#446645', '#426447', '#4a6b4f'][v % 4])
      for (let i = 0; i < 24; i++) {
        const x = Math.floor(hash(i, v) * 15),
          y = Math.floor(hash(i, v, 97) * 16)
        const tone = ['#3A5A40', '#577843', '#709250', '#52754a'][i % 4]
        r(x, y, 2, 1, tone)
        if (i % 4 === 2) r(x + 1, y - 1, 1, 1, tone)
      }
      if (v % 4 === 0)
        for (let i = 0; i < 4; i++) {
          const x = 2 + i * 3,
            y = 7 + Math.round(hash(v, i) * 5)
          r(x, y, 1, 2, '#365137')
          r(x, y, 1, 1, i % 2 ? '#edd492' : '#f0edcb')
        }
    } else if (kind === 'stone' || kind === 'wall') {
      r(0, 0, 16, 16, kind === 'wall' ? ink : '#475569')
      for (let j = 0; j < 4; j++)
        for (let i = -1; i < 3; i++) {
          const px = i * 8 + 4 * (j % 2),
            py = j * 4
          const tone =
            kind === 'wall'
              ? '#62596a'
              : ['#737887', '#717b89', '#64748B', '#7d8390'][(i + j + v + 4) % 4]
          r(px, py, 7, 3, tone)
          r(px + 1, py, 5, 1, kind === 'wall' ? '#958278' : '#89929e')
          if ((i + j + v) % 3 === 0)
            r(px + 4, py + 2, 2, 1, kind === 'wall' ? '#4f4554' : '#5e687e')
        }
    } else if (kind === 'wood' || kind === 'deck') {
      r(0, 0, 16, 16, bark)
      for (let j = 0; j < 4; j++) {
        const y = j * 4
        r(0, y, 16, 3, kind === 'wood' ? oak : '#916042')
        r(0, y, 16, 1, '#b47645')
        r((j * 5 + v) % 16, y + 1, 3, 1, '#71492f')
        r((j * 9 + v) % 16, y, 1, 3, bark)
        if (kind === 'deck') {
          r(0, y + 1, 1, 1, ink)
          r(15, y + 1, 1, 1, ink)
        }
      }
    } else {
      const water = kind === 'water'
      r(0, 0, 16, 16, water ? '#1D4ED8' : kind === 'sand' ? '#b89263' : '#a78459')
      for (let i = 0; i < 16; i++) {
        const px = hash(i, v, 3) * 16,
          py = hash(i, v, 9) * 16
        if (water) r(px, py, 5, 1, i % 6 ? '#2563EB' : '#60A5FA')
        else r(px, py, (i % 3) + 1, 1, ['#bd986a', '#876948', '#a68355', '#ccac78'][i % 4])
      }
    }
  })
}

export function ground() {
  const map = new Surface(512, 512)
  const r = map.rect.bind(map)
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) map.paint(tile(x, y), x * 16, y * 16)
  // Break the tile boundary with tufts, little paving stones and grass shadows.
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      const id = zoneAt({ x, y })
      if (id && buildings.includes(id)) continue
      if (isLane(x, y) && id !== 'PLAZA') {
        for (let i = 0; i < 4; i++) {
          const edge = [
            [0, -1],
            [0, 1],
            [1, 0],
            [-1, 0],
          ][i]
          if (isLane(x + edge[0], y + edge[1])) continue
          for (let j = 0; j < 14; j++) {
            const vx = edge[0] ? 8 + edge[0] * 8 : j,
              vy = edge[1] ? 8 + edge[1] * 8 : j
            const h = hash(x * 16 + j, y, i)
            r(
              x * 16 + vx + h * 4 - 3,
              y * 16 + vy + h * 4 - 3,
              2,
              2,
              h < 0.42 ? '#5c7b47' : '#b3955c',
            )
          }
        }
      }
      if (y === 27 && x >= 9 && x <= 22 && x !== 15 && x !== 16) {
        r(x * 16, 444, 16, 4, '#725138')
        r(x * 16, 443, 16, 1, '#daba75')
      }
    }
  // Faded brass inlay around the old market well.
  for (let i = 0; i < 720; i++) {
    const rad = (Math.PI * i) / 360
    for (const radius of [34, 37, 51]) {
      const x = 248 + Math.cos(rad) * radius,
        y = 250 + Math.sin(rad) * radius * 0.87
      r(x, y, 1, 1, radius === 34 ? '#a79772' : radius === 37 ? '#b6a37a' : '#8d8b88')
    }
  }
  for (let i = 0; i < 8; i++) {
    const x = 248 + Math.round(Math.cos((i * Math.PI) / 4) * 36),
      y = 250 + Math.round(Math.sin((i * Math.PI) / 4) * 31)
    for (let j = -3; j <= 3; j++) r(x - 3 + Math.abs(j), y + j, 7 - 2 * Math.abs(j), 1, '#c8ae79')
    r(x - 1, y - 1, 3, 3, '#6c5a4b')
  }
  for (const id of buildings) {
    const {
      bounds: [a, b, d, e],
      door,
    } = ZONES[id]
    const left = a * 16,
      top = b * 16,
      w = (d - a + 1) * 16,
      h = (e - b + 1) * 16
    r(left + 16, top + 16, w - 32, 4, shadow)
    r(left + 16, top + 16, 4, h - 32, shadow)
    r(left + 2, top + h, w, 4, shadow)
    r(left + w, top + 3, 4, h, shadow)
    if (!id.startsWith('COTTAGE')) {
      const mid = (ZONES[id].center.x + 0.5) * 16 - 16,
        ly = (ZONES[id].center.y + 0.5) * 16 - 13
      map.box(mid, ly, 32, 30, '#8a3848', '#673343')
      map.box(mid + 2, ly + 2, 28, 26, '#8a3848', '#c7864d')
      for (let i = 0; i < 4; i++) r(mid + 6 + i * 6, ly + 12, 3, 4, '#d7a352')
    }
    const dx = door.x * 16,
      dy = door.y * 16
    r(dx, dy + 4, 16, 8, '#c5914d')
    for (let j = 0; j < 3; j++) r(dx, dy + 5 + j * 3, 16, 1, bark)
  }
  for (const [x, y, k] of [...furniture].sort((a, b) => a[1] - b[1])) {
    if (k === 'boat') continue
    const taller = k === 'pine' || k === 'birch' || k === 'oak'
    const large = taller || k === 'lamp' || k === 'well'
    map.oval(x * 16 + 9, y * 16 + 13, large ? 13 : 8, large ? 4 : 2, shadow)
    if (taller) {
      const variation = k === 'oak' ? 1 : Math.floor(hash(x, y) * 3)
      map.paint(tree(k, variation), x * 16 - 8, y * 16 - 17, 2)
    } else {
      map.paint(prop(k), x * 16 - (large ? 8 : 0), y * 16 - (large ? 17 : 1), large ? 2 : 1)
    }
  }
  return map.image
}

const roofs: Record<string, string[]> = {
  TOWN_HALL: ['#242637', '#334155', '#4e6178', '#74879a'],
  INN: ['#532934', '#83383b', '#b3503b', '#d87143'],
  FORGE: ['#292633', '#40394a', '#5d5365', '#83737d'],
  LIBRARY: ['#1E293B', '#344063', '#485886', '#6d79a1'],
  APOTHECARY: ['#1c3733', '#28534a', '#387669', '#70a67a'],
  COTTAGE_1: ['#532934', '#83383b', '#a94b3b', '#cb6746'],
  COTTAGE_2: ['#3f3134', '#6c3c36', '#875347', '#b0764b'],
  COTTAGE_3: ['#163d3a', '#245447', '#497466', '#679079'],
  COTTAGE_4: ['#223447', '#2a4c68', '#41658a', '#6f8fa4'],
  COTTAGE_5: ['#34283c', '#563750', '#754c66', '#a46975'],
  COTTAGE_6: ['#512d31', '#7d4437', '#a9603b', '#c8854a'],
}

function windowPane(s: Surface, x: number, y: number, tall = false) {
  const r = s.rect.bind(s)
  s.box(x - 6, y - 2, 13, tall ? 17 : 14, bark)
  s.box(x - 5, y - 1, 11, tall ? 14 : 12, '#ea9344')
  r(x - 4, y, 8, 5, '#ffe491')
  r(x - 4, y, 2, 9, '#fff3b0')
  r(x, y, 1, tall ? 12 : 10, bark)
  r(x - 4, y + 4, 9, 1, bark)
  r(x - 7, y + (tall ? 13 : 10), 15, 2, '#d09454')
  r(x - 8, y - 3, 16, 2, '#673e2f')
}
function gable(s: Surface, x: number, y: number, colors: string[], clock: boolean) {
  const r = s.rect.bind(s)
  const n = clock ? 16 : 10
  s.box(x - n + 1, y, n * 2 - 1, 12, bark)
  for (let i = 0; i < n; i++) {
    r(x - i - 3, y - n + i, 2 * i + 7, 4, ink)
    r(x - i - 2, y - n + i, 2 * i + 5, 2, colors[3])
    r(x - i, y - n + i + 2, 2 * i + 1, 2, bark)
    r(x - i + 1, y - n + i + 3, Math.max(0, 2 * i - 1), 2, '#c58e55')
  }
  if (clock) {
    s.oval(x, y, 10, 10, ink)
    s.oval(x, y, 9, 9, honey)
    s.oval(x, y, 7, 7, '#ffe5a2')
    r(x, y - 5, 1, 6, bark)
    r(x - 4, y, 5, 1, bark)
    r(x - 1, y - 1, 3, 3, ink)
    for (let i = 0; i < 4; i++)
      r(x + Math.cos((i * Math.PI) / 2) * 6, y + Math.sin((i * Math.PI) / 2) * 6, 1, 1, bark)
  } else windowPane(s, x, y - 1)
}

export function building(id: ZoneId) {
  const {
    bounds: [x, y, r, b],
    door,
  } = ZONES[id]
  const w = (r - x + 1) * 16,
    h = (b - y + 1) * 16
  const art = new Surface(w + 8, h + 18)
  const colors = roofs[id]
  const p = art.rect.bind(art)
  const cottage = id.startsWith('COTTAGE'),
    base = h + 14,
    eave = base - (cottage ? 25 : 33)
  const mid = 4 + w / 2
  // Lower timber frame. The playable door can also face north or sideways.
  art.box(4, eave, w, base - eave, '#9b5c3f')
  for (let row = eave + 2; row < base - 4; row += 4) {
    p(5, row, w - 2, 3, row % 3 ? '#b8784c' : '#c0885d')
    p(5, row, w - 2, 1, '#ce9359')
  }
  p(4, base - 5, w, 4, '#504853')
  for (let u = 4; u < w; u += 8) p(u, base - 5, 7, 3, '#777077')
  for (const dx of [5, mid - 14, mid + 11, w - 1]) {
    p(dx, eave, 4, base - eave - 1, bark)
    p(dx, eave, 1, base - eave - 3, honey)
  }
  p(4, eave, w, 6, shadow)
  windowPane(art, 20, eave + 9, !cottage)
  windowPane(art, w - 12, eave + 9, !cottage)
  if (id !== 'FORGE') {
    for (const x of [20, w - 12]) {
      const top = eave + (cottage ? 18 : 21)
      art.box(x - 7, top, 15, 5, '#a35436')
      for (let i = 0; i < 5; i++) {
        const px = x - 6 + 3 * i,
          py = top - Math.floor(hash(px, h) * 3)
        p(px, py, 3, 4, '#365538')
        p(px, py, 2, 2, '#87ad52')
        p(px, py - 1, 2, 2, i % 2 ? '#fff0b9' : id === 'INN' ? '#f77763' : '#c48dce')
      }
    }
  } else {
    p(10, eave + 24, 20, 3, bark)
    for (let i = 0; i < 5; i++) p(11 + i * 4, eave + 19 + (i % 2), 3, 6, '#5e585b')
  }
  const entry = 4 + (door.x - x) * 16 + 8
  if (door.y === b) {
    art.box(entry - 10, base - 24, 20, 24, bark)
    art.box(entry - 8, base - 21, 16, 21, '#382631')
    p(entry - 6, base - 19, 12, 18, '#774028')
    for (let i = 0; i < 3; i++) p(entry - 5 + i * 4, base - 18, 2, 16, '#9f562e')
    art.box(entry - 5, base - 17, 10, 7, '#ffcd66')
    p(entry, base - 16, 1, 5, bark)
    p(entry + 3, base - 7, 2, 2, '#ffce5d')
    p(entry - 12, base - 1, 24, 2, '#d3a56a')
  } else {
    art.box(mid - 8, eave + 7, 16, 13, '#5f3830')
    if (id === 'FORGE') {
      p(mid - 5, eave + 10, 10, 3, '#bec8cf')
      p(mid - 2, eave + 13, 4, 3, '#98a3ad')
      p(mid - 4, eave + 16, 8, 1, '#b3b4b0')
    } else if (id === 'INN') {
      p(mid - 4, eave + 10, 6, 7, '#f09f39')
      p(mid - 4, eave + 9, 6, 2, '#fff0c3')
      p(mid + 2, eave + 11, 3, 4, '#ffd36a')
    } else p(mid - 4, eave + 11, 8, 4, '#f4c572')
  }
  // Layered roof, staggered slate rows, clear ridge, and clipped hip corners.
  p(0, eave - 1, w + 8, 5, ink)
  for (let j = 0; j < eave - 11; j++) {
    const y = 12 + j,
      pad = Math.max(0, Math.floor((eave - y) * 0.23))
    p(pad, y, w + 8 - pad * 2, 1, colors[0])
    p(pad + 2, y, w + 4 - pad * 2, 1, colors[1])
    const start = pad + 3,
      end = w + 5 - pad
    for (let i = -(Math.floor(j / 5) % 2) * 5; i < w + 8; i += 10) {
      const xx = Math.max(i, start),
        len = Math.min(i + 9, end) - xx
      if (len <= 0) continue
      p(xx, y, len, 1, j % 5 === 4 ? colors[1] : colors[2])
      if (j % 5 === 0) p(xx, y, len, 1, colors[3])
      if (j % 5 === 4) p(xx, y, len, 1, colors[0])
      if (j % 5 === 2 && hash(i, j, w) < 0.3) p(xx + 1, y, Math.min(len, 4), 1, colors[3])
    }
    p(pad + 1, y, 2, 1, colors[3])
  }
  p(1, eave, w + 6, 3, '#472734')
  p(1, eave, w + 6, 1, '#c68348')
  for (let i = 6; i < w + 3; i += 9) {
    p(i, eave + 2, 3, 3, bark)
    p(i, eave + 2, 2, 2, '#c17743')
  }
  for (const u of [5, w - 2]) {
    if (id === 'FORGE' || id === 'TOWN_HALL') continue
    for (let i = 0; i < 16; i++) {
      const x = u + (u < w / 2 ? 1 : -1) * Math.floor(hash(i, w) * 8)
      const y = eave - 3 + Math.floor(hash(i, h) * 13)
      p(x, y, 3, 4, '#344133')
      p(x, y, 3, 2, '#63833e')
      p(x, y, 1, 1, '#a9b953')
    }
  }
  const ridge = Math.floor((eave - 12) * 0.23)
  art.box(ridge + 1, 8, w + 6 - ridge * 2, 7, colors[3])
  p(ridge + 2, 13, w + 4 - ridge * 2, 1, colors[1])
  for (let u = ridge + 4; u < w - ridge; u += 8) p(u, 9, 1, 5, colors[0])
  for (const offset of cottage ? [mid] : [w * 0.28, w * 0.72]) {
    gable(art, Math.floor(offset), eave - 17, colors, false)
  }
  if (id === 'TOWN_HALL') gable(art, mid, 36, colors, true)
  const chimney = id === 'FORGE' ? 19 : w - 21
  art.box(chimney, 4, 10, 18, '#664040')
  for (let i = 0; i < 4; i++) p(chimney + 1, 7 + 3 * i, 8, 1, '#be8265')
  art.box(chimney - 2, 2, 14, 5, '#b07659')
  p(chimney, 3, 10, 2, '#382938')
  if (door.x === x || door.x === r) {
    const dx = door.x === x ? 1 : w - 4,
      dy = (door.y - y) * 16 + 15
    art.box(dx, dy, 11, 18, '#402734')
    p(dx + 2, dy + 2, 7, 14, '#bb733c')
    p(dx + 3, dy + 3, 5, 6, '#ffd779')
    p(dx + 4, dy + 13, 3, 1, '#ffbd56')
  }
  if (door.y === y) {
    p(entry - 7, 11, 14, 4, bark)
    p(entry - 5, 11, 10, 2, '#ffe07b')
  }
  return art.image
}
