import type { Prop } from './mapData'

/** All drawing in this file is on a half-resolution grid. Each cell becomes 2×2 world pixels. */
export function hash(x: number, y: number, salt = 0) {
  let z = Math.imul(x + 8191, 1376312589) ^ Math.imul(y + 1301, 1597334677) ^ Math.imul(salt, 2017)
  z = Math.imul(z ^ (z >>> 15), 2246822519)
  return ((z ^ (z >>> 13)) >>> 0) / 4294967296
}
export const ink = '#201e2e',
  shadow = '#14122055',
  oak = '#7C4A2D',
  bark = '#5C341E',
  honey = '#D89348'

export class Surface {
  image = document.createElement('canvas')
  c = this.image.getContext('2d')!
  constructor(w = 16, h = 16) {
    this.image.width = w
    this.image.height = h
    this.c.imageSmoothingEnabled = false
  }
  rect(x: number, y: number, w: number, h: number, color: string) {
    this.c.fillStyle = color
    this.c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
  }
  box(x: number, y: number, w: number, h: number, color: string, edge = ink) {
    this.rect(x, y, w, h, edge)
    this.rect(x + 1, y + 1, w - 2, h - 2, color)
  }
  oval(x: number, y: number, rx: number, ry: number, color: string) {
    for (let i = -ry; i <= ry; i++) {
      const width = Math.round(rx * Math.sqrt(1 - (i / (ry + 0.3)) ** 2))
      this.rect(x - width, y + i, width * 2 + 1, 1, color)
    }
  }
  paint(sprite: HTMLCanvasElement, x: number, y: number, scale = 1) {
    this.c.drawImage(sprite, x, y, sprite.width * scale, sprite.height * scale)
  }
}

const cache = new Map<string, HTMLCanvasElement>()
export function atlas(key: string, draw: (s: Surface) => void) {
  let canvas = cache.get(key)
  if (!canvas) {
    const art = new Surface()
    draw(art)
    canvas = art.image
    cache.set(key, canvas)
  }
  return canvas
}

const uniforms: Record<string, string[]> = {
  player: ['#af6932', '#f9be51', '#92442b', '#fdf2a3', '#ff744e'],
  npc_mara: ['#73303e', '#c6684a', '#a82c49', '#fa8290', '#f9dcac'],
  npc_dorin: ['#62332c', '#9c4a2b', '#553737', '#ab6250', '#cae3cf'],
  npc_ella: ['#402752', '#8a5789', '#225544', '#83cf6b', '#fbd992'],
  npc_cedric: ['#d7c799', '#fff7cf', '#184057', '#43aac0', '#fad27f'],
  npc_noah: ['#75442a', '#cf8445', '#43417c', '#9783d3', '#ffdc83'],
  npc_harin: ['#322838', '#6a4551', '#534258', '#c06eae', '#e2e4ec'],
  npc_victor: ['#9690a0', '#ece1c5', '#682944', '#b84863', '#ebcc65'],
  npc_soren: ['#21263a', '#54556e', '#21364e', '#5982bd', '#e6cb88'],
}
export function person(id: string, face: number, step: number, blink: boolean) {
  return atlas([id, face, step, +blink].join('/'), (s) => {
    const [hair, light, coat, trim, accent] = uniforms[id] ?? uniforms.player
    const skin = '#ffcb99'
    const r = s.rect.bind(s)
    for (const [x, up] of [
      [5, step === 1],
      [8, step === 2],
    ] as const) {
      s.box(x, 12, 3, up ? 3 : 4, '#71433b')
      r(x + 1, 13, 1, 1, '#dda86d')
    }
    s.box(4, 8, 8, 6, coat)
    r(5, 9, 4, 4, trim)
    r(7, 9, 1, 4, accent)
    r(5, 11, 6, 1, bark)
    r(8, 11, 1, 1, '#ffd975')
    for (const x of [3, 10]) {
      const y = (x === 3 ? step === 2 : step === 1) ? 8 : 9
      s.box(x, y, 3, 4, coat)
      r(x + 1, y + 2, 1, 1, skin)
    }
    s.oval(7, 5, 5, 4, ink)
    s.oval(7, 5, 4, 3, hair)
    r(4, 3, 7, 2, hair)
    if (face !== 3) {
      const f = face === 1 ? -1 : face === 2 ? 1 : 0
      r(4 + f, 5, 7, 3, skin)
      r(5 + f, 8, 5, 1, '#d78764')
      for (const x of [5, 9]) {
        r(x + f, 6, 1, blink ? 0 : 2, ink)
        r(x + f, 7, 1, 1, ink)
      }
      r(4 + f, 7, 1, 1, '#e0896a')
      r(10 + f, 7, 1, 1, '#e0896a')
      if (id === 'npc_noah' || id === 'npc_harin') {
        s.box(4 + f, 5, 3, 3, '#35465e', bark)
        s.box(8 + f, 5, 3, 3, '#35465e', bark)
        r(7 + f, 6, 1, 1, bark)
      }
      if (['npc_dorin', 'npc_victor', 'npc_cedric'].includes(id)) {
        r(5 + f, 8, 5, 1, hair)
        r(6 + f, 9, 3, 1, light)
        r(7 + f, 8, 1, 1, bark)
      }
    }
    r(4, 3, 3, 1, light)
    if (id === 'player' || id === 'npc_cedric') {
      s.box(3, 0, 9, 5, hair)
      r(4, 1, 7, 2, light)
      r(5, 1, 3, 1, accent)
      r(4, 3, 7, 1, coat)
      r(1, 4, 13, 2, ink)
      r(2, 4, 11, 1, hair)
      r(10, 2, 1, 2, accent)
      r(11, 1, 1, 2, accent)
      if (id === 'player') {
        r(5, 9, 6, 1, accent)
        r(10, 10, 2, 1, accent)
        s.box(11, 10, 4, 5, '#ff9c21')
        r(12, 11, 2, 2, '#fff698')
      }
    } else if (id === 'npc_soren') {
      s.box(3, 1, 9, 4, '#798fa1')
      r(4, 2, 4, 1, '#cadae7')
      r(7, 0, 3, 2, '#ee5861')
      r(2, 4, 11, 1, ink)
    } else {
      if (['npc_mara', 'npc_ella', 'npc_harin'].includes(id)) {
        s.oval(11, 3, 2, 2, hair)
        r(11, 2, 2, 1, accent)
        r(3, 5, 1, 4, hair)
        r(11, 5, 1, 4, hair)
      }
      if (id === 'npc_ella') {
        r(4, 2, 7, 1, trim)
        r(3, 3, 2, 2, accent)
      }
      if (id === 'npc_dorin') {
        r(3, 3, 9, 1, '#d44939')
        r(3, 4, 2, 1, '#ed9d4d')
      }
      if (id === 'npc_victor') {
        s.box(4, 0, 7, 4, coat)
        r(3, 3, 9, 1, accent)
      }
    }
  })
}

export function tree(kind: 'pine' | 'birch' | 'oak', variant: number) {
  return atlas(kind + variant, (s) => {
    const pine = kind === 'pine',
      birch = kind === 'birch'
    const colors = pine
      ? ['#142c30', '#1f4640', '#30634b', '#4d8654', '#8ebd61']
      : birch
        ? ['#313b30', '#586635', '#879342', '#a9bc4c', '#d7d963']
        : variant === 1
          ? ['#542d32', '#853c29', '#b95627', '#dd832b', '#fdbf51']
          : ['#1d3330', '#2a5338', '#4e7938', '#82a442', '#c9c851']
    s.box(6, 9, 4, 7, birch ? '#d8d9b9' : oak)
    s.rect(7, 12, 1, 3, birch ? '#fffad4' : honey)
    s.rect(8, 13, 1, 1, birch ? ink : bark)
    if (pine) {
      for (let tier = 2; tier >= 0; tier--) {
        for (let y = 0; y < 6; y++) {
          const width = Math.floor(y * 0.75) + tier
          s.rect(7 - width, tier * 3 + y, width * 2 + 2, 1, colors[y === 5 ? 0 : y === 4 ? 1 : 2])
          if (y < 4) s.rect(7 - width, tier * 3 + y, width + 1, 1, colors[3])
        }
      }
    } else {
      s.oval(7, 8, 7, 5, colors[0])
      s.oval(7, 6, 7, 5, colors[1])
      for (const [x, y, r] of [
        [5, 8, 4],
        [11, 7, 4],
        [8, 4, 4],
        [4, 5, 3],
      ]) {
        s.oval(x, y, r, r, colors[2])
        s.oval(x - 1, y - 1, r - 1, r - 2, colors[3])
      }
    }
    for (let i = 0; i < 23; i++) {
      const x = Math.floor(hash(i, 3, variant) * 10) + 3,
        y = Math.floor(hash(i, 5, variant) * 9) + 2
      if (pine && Math.abs(x - 7) > y * 0.5) continue
      s.rect(x, y, (i % 2) + 1, 1, colors[x + y < 12 ? 4 : (i % 3) + 1])
    }
  })
}

export function prop(k: Prop) {
  return atlas(k, (s) => {
    const r = s.rect.bind(s),
      b = s.box.bind(s),
      o = s.oval.bind(s)
    if (k === 'lamp') {
      b(5, 13, 6, 3, '#556170')
      b(6, 4, 4, 10, '#465368')
      r(5, 7, 6, 1, ink)
      r(6, 8, 4, 1, honey)
      b(5, 2, 6, 5, '#ffa63b')
      r(6, 3, 3, 3, '#fff097')
      r(6, 3, 1, 2, '#ffffe0')
      r(4, 2, 8, 1, ink)
      r(6, 1, 4, 1, '#3c3b4d')
      r(7, 0, 2, 1, ink)
    } else if (k === 'well') {
      o(8, 12, 7, 3, ink)
      o(8, 11, 7, 3, '#737181')
      for (let i = 2; i < 15; i += 3) r(i, 12, 2, 2, '#aaa59a')
      o(8, 10, 7, 2, '#d1c19e')
      o(8, 10, 5, 1, '#1e5d71')
      r(4, 10, 3, 1, '#87cdce')
      r(9, 11, 2, 1, '#438db1')
      for (const x of [3, 12]) {
        r(x, 3, 2, 8, bark)
        r(x, 4, 1, 6, '#b06b40')
      }
      r(5, 6, 8, 1, '#553333')
      r(8, 4, 1, 5, '#f9c874')
      for (let i = 0; i < 5; i++) {
        r(5 - i, i, 6 + 2 * i, 1, '#772e2f')
        r(6 - i, i, 4 + 2 * i, 1, i % 2 ? '#d95d36' : '#e78945')
      }
      r(0, 4, 16, 1, '#50222a')
      r(0, 3, 9, 1, '#fea954')
      b(7, 8, 4, 3, '#c78a41')
    } else if (k === 'board') {
      r(3, 6, 2, 10, bark)
      r(12, 6, 2, 10, bark)
      b(1, 3, 15, 10, oak)
      r(0, 2, 16, 2, bark)
      r(2, 1, 12, 2, '#ac5031')
      r(3, 0, 10, 1, honey)
      for (const [x, y] of [
        [2, 5],
        [6, 6],
        [10, 5],
      ]) {
        r(x, y, 4, 5, '#f5d7a0')
        r(x + 1, y, 1, 1, '#bd4939')
        r(x + 1, y + 2, 2, 1, '#a78252')
      }
    } else if (k === 'rock') {
      o(7, 11, 7, 4, '#353d47')
      o(7, 9, 6, 4, '#69757a')
      o(6, 8, 4, 2, '#98a593')
      r(8, 7, 2, 3, '#353d47')
      r(6, 9, 3, 3, '#353d47')
    } else if (k === 'boat') {
      o(8, 10, 7, 4, '#323040')
      o(8, 9, 7, 3, oak)
      o(8, 8, 7, 2, '#f5c96a')
      r(4, 7, 8, 2, bark)
      r(7, 0, 1, 8, ink)
      r(8, 0, 3, 1, '#f55d55')
      for (let i = 0; i < 5; i++) r(8, i + 2, 1 + i, 1, '#fff0d4')
      r(5, 10, 7, 1, '#b8763e')
    } else if (k === 'pot' || k === 'herbs') {
      b(4, 8, 8, 7, '#b75839')
      r(3, 8, 10, 2, '#e59459')
      for (let i = 0; i < 4; i++) {
        r(2 + i * 3, 4 + (i % 2), 2, 4, '#627b36')
        r(1 + i * 3, 3 + (i % 2), 4, 3, i % 2 ? '#8eaf4d' : '#c6cd50')
      }
      r(4, 4, 2, 2, '#fff6be')
      r(6, 2, 2, 2, '#ffc468')
      r(10, 4, 2, 2, '#ed877c')
    } else if (k === 'bed') {
      b(2, 0, 12, 16, oak)
      r(3, 2, 10, 12, '#f2e0bd')
      r(4, 3, 8, 2, '#d4b99a')
      r(3, 5, 10, 8, '#a64c50')
      r(3, 5, 10, 1, '#ed9671')
      r(3, 11, 10, 1, '#793745')
    } else if (k === 'barrel' || k === 'log') {
      b(3, 4, 10, 11, oak)
      o(8, 4, 5, 2, ink)
      o(8, 4, 4, 1, '#cf8c43')
      r(4, 7, 8, 1, '#96928b')
      r(4, 12, 8, 1, '#96928b')
      r(5, 8, 1, 4, honey)
    } else if (k === 'fire') {
      b(1, 1, 14, 14, '#6f5960')
      b(3, 4, 10, 9, '#462332')
      r(2, 1, 12, 2, '#a39081')
      r(3, 12, 10, 2, '#ad4430')
      o(8, 10, 4, 2, '#f46027')
      r(6, 7, 3, 4, '#ff752e')
      r(9, 6, 2, 5, '#ffc63d')
      r(6, 10, 4, 2, '#ffea83')
    } else if (k === 'anvil') {
      b(3, 9, 10, 5, bark)
      r(6, 6, 5, 4, ink)
      r(1, 3, 14, 4, '#33333f')
      r(1, 3, 14, 1, '#babcc6')
      r(3, 4, 9, 2, '#6e767b')
    } else if (k === 'safe') {
      b(1, 1, 14, 14, '#5d5965')
      b(3, 3, 10, 10, '#3d4250')
      o(8, 8, 3, 3, honey)
      o(8, 8, 1, 1, '#ecdaac')
    } else if (k === 'books' || k === 'bottles' || k === 'tools' || k === 'rod') {
      b(0, 0, 16, 16, bark)
      for (const y of [2, 8]) {
        for (let x = 2; x < 14; x += 3) {
          const color = ['#ddb254', '#b15c49', '#418978', '#7296a6'][(x + y) % 4]
          r(x, y + 1, 2, 4, color)
          r(x, y + 2, 2, 1, '#e5c890')
          if (k === 'bottles') r(x, y, 1, 1, '#a2deab')
          if (k === 'tools' || k === 'rod') r(x - 1, y, 4, 2, '#c5b4a3')
        }
        r(1, y + 5, 14, 1, honey)
      }
    } else {
      b(1, 5, 14, 10, bark)
      b(0, 3, 16, 9, oak)
      r(1, 4, 14, 1, honey)
      r(1, 10, 14, 1, bark)
      if (k === 'desk' || k === 'ledger') {
        r(3, 5, 6, 5, '#ffedbf')
        r(4, 6, 3, 1, '#a78872')
        r(11, 5, 2, 3, '#343246')
      }
      if (k === 'relic') {
        o(7, 6, 4, 4, '#7c3e33')
        o(7, 6, 3, 3, '#ffd15d')
        o(7, 6, 1, 1, '#70e7db')
      }
      if (k === 'crate') {
        r(2, 5, 2, 5, honey)
        r(12, 5, 2, 5, honey)
        r(6, 6, 4, 3, '#e7bb63')
      }
    }
  })
}
