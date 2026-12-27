export type Point = { x: number; y: number }
export const SIZE = 32
export const TILE = 32
export const WORLD = SIZE * TILE
export const START: Point = { x: 15, y: 17 }
export const point = (x: number, y: number): Point => ({ x, y })
export const index = (x: number, y: number) => y * SIZE + x
export const inside = (x: number, y: number) => x >= 0 && x < SIZE && y >= 0 && y < SIZE
function zone(
  name: string,
  bounds: [number, number, number, number],
  x: number,
  y: number,
  cx: number,
  cy: number,
) {
  return { name, bounds, door: point(x, y), center: point(cx, cy) }
}
export const ZONES = {
  PLAZA: zone('중앙 광장', [12, 12, 19, 19], 15, 19, 16, 16),
  TOWN_HALL: zone('에코베일 시청', [12, 3, 19, 9], 15, 9, 15, 6),
  INN: zone('은빛 등불 여관', [3, 11, 9, 17], 9, 14, 7, 14),
  FORGE: zone('아이언루트 대장간', [22, 11, 28, 16], 22, 14, 24, 14),
  LIBRARY: zone('기록보관 도서관', [21, 3, 28, 8], 24, 8, 24, 6),
  APOTHECARY: zone('브라이어 약초상', [3, 3, 9, 8], 6, 8, 6, 6),
  WOODS: zone('속삭임 숲', [0, 0, 2, 24], 2, 14, 1, 17),
  PIER: zone('안개 부두', [10, 26, 22, 31], 15, 25, 15, 27),
  COTTAGE_1: zone('마라의 집', [3, 19, 7, 23], 5, 19, 5, 21),
  COTTAGE_2: zone('도린의 집', [24, 18, 28, 22], 26, 18, 26, 20),
  COTTAGE_3: zone('엘라의 집', [3, 25, 7, 29], 5, 25, 5, 27),
  COTTAGE_4: zone('세드릭의 집', [24, 24, 28, 28], 24, 26, 26, 26),
  COTTAGE_5: zone('노아의 집', [9, 20, 12, 23], 11, 20, 11, 21),
  COTTAGE_6: zone('하린의 집', [19, 20, 22, 23], 20, 20, 20, 21),
}
export type ZoneId = keyof typeof ZONES
export const places = Object.keys(ZONES) as ZoneId[]
export const buildings = places.filter((id) => !['PLAZA', 'WOODS', 'PIER'].includes(id))
export function zoneAt(p: Point): ZoneId | null {
  const x = Math.round(p.x),
    y = Math.round(p.y)
  if (!inside(x, y)) return null
  if (x >= 29 && y <= 24) return 'WOODS'
  for (const id of places) {
    const [a, b, c, d] = ZONES[id].bounds
    if (x >= a && y >= b && x <= c && y <= d) return id
  }
  return null
}

export const lamps = [point(12, 12), point(19, 12), point(12, 19), point(19, 19)]
export type Prop =
  | 'well'
  | 'board'
  | 'lamp'
  | 'safe'
  | 'relic'
  | 'desk'
  | 'counter'
  | 'fire'
  | 'bed'
  | 'crate'
  | 'anvil'
  | 'tools'
  | 'books'
  | 'bottles'
  | 'herbs'
  | 'rock'
  | 'boat'
  | 'birch'
  | 'pine'
  | 'oak'
  | 'pot'
  | 'barrel'
  | 'rod'
  | 'log'
  | 'ledger'
type Placement = [number, number, Prop]
export const furniture: Placement[] = [
  [15, 15, 'well'],
  [13, 13, 'board'],
  ...lamps.map(({ x, y }): Placement => [x, y, 'lamp']),
  [18, 4, 'safe'],
  [14, 5, 'relic'],
  [17, 6, 'desk'],
  [17, 7, 'ledger'],
  [13, 4, 'books'],
  [13, 7, 'pot'],
  [4, 12, 'bed'],
  [6, 12, 'bed'],
  [5, 12, 'pot'],
  [8, 12, 'fire'],
  [4, 14, 'barrel'],
  [4, 16, 'crate'],
  [6, 15, 'counter'],
  [7, 15, 'counter'],
  [8, 15, 'counter'],
  [8, 16, 'barrel'],
  [26, 12, 'fire'],
  [24, 12, 'tools'],
  [25, 12, 'tools'],
  [25, 14, 'anvil'],
  [27, 15, 'crate'],
  [22, 4, 'books'],
  [23, 4, 'books'],
  [25, 4, 'books'],
  [26, 4, 'books'],
  [27, 4, 'safe'],
  [22, 5, 'books'],
  [23, 5, 'books'],
  [25, 5, 'books'],
  [26, 5, 'books'],
  [26, 6, 'desk'],
  [4, 4, 'bottles'],
  [5, 4, 'bottles'],
  [6, 4, 'herbs'],
  [8, 4, 'herbs'],
  [8, 6, 'desk'],
  [4, 7, 'pot'],
  [4, 20, 'bed'],
  [6, 22, 'desk'],
  [25, 19, 'bed'],
  [27, 21, 'tools'],
  [4, 26, 'bed'],
  [6, 28, 'herbs'],
  [25, 25, 'rod'],
  [27, 27, 'bed'],
  [10, 22, 'bed'],
  [10, 21, 'ledger'],
  [21, 22, 'bed'],
  [21, 21, 'crate'],
  [1, 18, 'rock'],
  [13, 29, 'boat'],
  [19, 29, 'boat'],
  [11, 26, 'barrel'],
  [21, 26, 'crate'],
  [11, 13, 'pot'],
  [20, 12, 'oak'],
  [11, 18, 'oak'],
  [20, 18, 'pot'],
  [11, 9, 'pine'],
  [20, 9, 'pine'],
  [8, 21, 'birch'],
  [8, 25, 'pine'],
  [23, 24, 'birch'],
  [18, 25, 'oak'],
  [13, 25, 'birch'],
  [9, 10, 'barrel'],
  [22, 10, 'log'],
  [13, 10, 'pot'],
  [18, 10, 'pot'],
  [1, 4, 'pine'],
  [30, 4, 'birch'],
  [4, 9, 'pot'],
  [26, 9, 'pot'],
  [3, 10, 'oak'],
  [28, 10, 'birch'],
  [30, 15, 'rock'],
  [30, 25, 'log'],
]
for (let y = 0; y <= 25; y++) {
  for (const x of [0, 31]) furniture.push([x, y, y % 3 === 1 ? 'birch' : 'pine'])
  if ([2, 6, 10, 13, 16, 21, 23].includes(y))
    furniture.push([2, y, y % 2 ? 'pine' : 'birch'], [29, y, y % 3 ? 'oak' : 'pine'])
}
for (let x = 1; x < 31; x++) furniture.push([x, 0, x % 3 === 0 ? 'birch' : 'pine'])
const props = new Map(furniture.map(([x, y, k]) => [index(x, y), k]))
export const propAt = (x: number, y: number) => props.get(index(x, y))
export const isPier = (x: number, y: number) =>
  y >= 27 &&
  ((x >= 15 && x <= 16) || (y === 28 && x >= 12 && x <= 20) || (y === 29 && (x === 12 || x === 20)))
export const isWater = (x: number, y: number) => y >= 28 && x >= 9 && x <= 22 && !isPier(x, y)
export function isWall(x: number, y: number) {
  const id = zoneAt({ x, y })
  if (!id || !buildings.includes(id)) return false
  const {
    bounds: [a, b, c, d],
    door,
  } = ZONES[id]
  return (x === a || y === b || x === c || y === d) && !(x === door.x && y === door.y)
}

const passable = new Uint8Array(SIZE * SIZE)
for (let y = 0; y < SIZE; y++)
  for (let x = 0; x < SIZE; x++) {
    passable[index(x, y)] = +(!isWall(x, y) && !isWater(x, y) && !propAt(x, y))
  }
export function walkable(x: number, y: number) {
  x = Math.round(x)
  y = Math.round(y)
  return inside(x, y) && !!passable[index(x, y)]
}
export function opaque(x: number, y: number) {
  return (
    !inside(x, y) ||
    isWall(x, y) ||
    ['pine', 'birch', 'oak', 'books', 'safe', 'fire'].includes(propAt(x, y) ?? '')
  )
}
