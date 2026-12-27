import { SIZE, index, inside, opaque, point, walkable, type Point } from './mapData'

const directions = [point(0, -1), point(1, 0), point(0, 1), point(-1, 0)]
const tile = (p: Point) => point(Math.round(p.x), Math.round(p.y))
const manhattan = (x: number, y: number, p: Point) => Math.abs(p.x - x) + Math.abs(p.y - y)

/** Return steps after the starting tile. Occupancy adds cost, never a hard barrier. */
export function findPath(from: Point, to: Point, occupied: ReadonlyArray<Point> = []): Point[] {
  const start = tile(from),
    goal = tile(to)
  if (!inside(start.x, start.y) || !inside(goal.x, goal.y)) return []
  const size = SIZE * SIZE,
    origin = index(start.x, start.y)
  const cost = new Float32Array(size).fill(Infinity)
  const estimate = new Float32Array(size).fill(Infinity)
  const parent = new Int16Array(size).fill(-1)
  const busy = new Set(occupied.map((p) => index(Math.round(p.x), Math.round(p.y))))
  const open = new Set([origin])
  let best = origin,
    distance = manhattan(start.x, start.y, goal)
  cost[origin] = 0
  estimate[origin] = distance
  const minimum = walkable(goal.x, goal.y) ? 0 : 1
  while (open.size) {
    let current = -1,
      low = Infinity
    for (const i of open) {
      if (estimate[i] < low || (estimate[i] === low && cost[i] > cost[current])) {
        current = i
        low = estimate[i]
      }
    }
    open.delete(current)
    const x = current % SIZE,
      y = Math.floor(current / SIZE)
    const h = manhattan(x, y, goal)
    if (h < distance || (h === distance && cost[current] < cost[best])) {
      best = current
      distance = h
    }
    if (h <= minimum) break
    for (const d of directions) {
      const nx = x + d.x,
        ny = y + d.y
      if (!walkable(nx, ny)) continue
      const next = index(nx, ny),
        candidate = cost[current] + 1 + (busy.has(next) ? 3 : 0)
      if (candidate >= cost[next]) continue
      cost[next] = candidate
      estimate[next] = candidate + manhattan(nx, ny, goal)
      parent[next] = current
      open.add(next)
    }
  }
  const result: Point[] = []
  for (let i = best; i >= 0 && i !== origin; i = parent[i])
    result.push(point(i % SIZE, Math.floor(i / SIZE)))
  return result.reverse()
}

/** Integer Bresenham ray. Two solid corners cannot be seen through diagonally. */
export function hasLineOfSight(from: Point, to: Point) {
  let { x, y } = tile(from)
  const end = tile(to)
  if (!inside(x, y) || !inside(end.x, end.y)) return false
  const dx = Math.abs(end.x - x),
    dy = -Math.abs(end.y - y)
  const sx = x < end.x ? 1 : -1,
    sy = y < end.y ? 1 : -1
  let err = dx + dy
  while (x !== end.x || y !== end.y) {
    const e = err * 2,
      ox = x,
      oy = y
    if (e >= dy) {
      err += dy
      x += sx
    }
    if (e <= dx) {
      err += dx
      y += sy
    }
    if (opaque(x, y) || (x !== ox && y !== oy && opaque(ox, y) && opaque(x, oy))) return false
  }
  return true
}
