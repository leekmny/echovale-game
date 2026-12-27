import { expect, it } from 'vitest'
import { SIZE, START, index, walkable } from '../engine/mapData'
import { findPath } from '../engine/pathfinding'

it('모든 보행 타일에서 광장 출발 A* 이동 거리가 너비 우선 탐색과 일치한다', () => {
  const distance = new Int32Array(SIZE * SIZE).fill(-1)
  const queue = [START]
  distance[index(START.x, START.y)] = 0
  for (let i = 0; i < queue.length; i++) {
    const { x, y } = queue[i]
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y + 1], [x, y - 1]]) {
      if (walkable(nx, ny) && distance[index(nx, ny)] === -1) {
        distance[index(nx, ny)] = distance[index(x, y)] + 1
        queue.push({ x: nx, y: ny })
      }
    }
  }
  const mismatches = []
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      if (!walkable(x, y)) continue
      const path = findPath(START, { x, y })
      const target = path.at(-1) ?? START
      if (target.x !== x || target.y !== y || path.length !== distance[index(x, y)]) {
        mismatches.push({ x, y, expected: distance[index(x, y)], actual: path.length })
      }
    }
  }
  expect(mismatches).toEqual([])
})
