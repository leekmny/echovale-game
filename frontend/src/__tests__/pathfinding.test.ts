import { describe, expect, it } from 'vitest'
import { START, ZONES, walkable, zoneAt } from '../engine/mapData'
import { findPath, hasLineOfSight } from '../engine/pathfinding'

describe('에코베일 보행 경로', () => {
  it('모든 구역과 문에 네 방향으로 도달한다', () => {
    expect(Object.keys(ZONES)).toHaveLength(14)
    for (const [id, zone] of Object.entries(ZONES)) {
      expect(zoneAt(zone.center)).toBe(id)
      for (const goal of [zone.center, zone.door]) {
        const path = findPath(START, goal)
        expect(path.at(-1) ?? START).toEqual(goal)
        let last = START
        for (const p of path) {
          expect(walkable(p.x, p.y)).toBe(true)
          expect(Math.abs(p.x - last.x) + Math.abs(p.y - last.y)).toBe(1)
          last = p
        }
      }
    }
  })
  it('빈 돌길에서는 맨해튼 최단 거리로 이동한다', () => {
    expect(findPath({ x: 14, y: 17 }, { x: 18, y: 17 })).toHaveLength(4)
  })
  it('우물과 다른 인물의 자리를 우회한다', () => {
    expect(findPath({ x: 14, y: 15 }, { x: 16, y: 15 })).toHaveLength(4)
    const path = findPath({ x: 14, y: 17 }, { x: 16, y: 17 }, [{ x: 15, y: 17 }])
    expect(path).toHaveLength(4)
    expect(path).not.toContainEqual({ x: 15, y: 17 })
  })
  it('문을 통과하고 벽 목적지에서 가까운 보행 타일에 멈춘다', () => {
    expect(findPath({ x: 15, y: 10 }, { x: 15, y: 8 })).toEqual([
      { x: 15, y: 9 },
      { x: 15, y: 8 },
    ])
    const final = findPath(START, { x: 14, y: 9 }).at(-1)!
    expect(Math.abs(final.x - 14) + Math.abs(final.y - 9)).toBe(1)
  })
  it('도달 불가능한 수면과 비정상 좌표를 안전하게 처리한다', () => {
    expect(walkable(11, 31)).toBe(false)
    expect(findPath(START, { x: NaN, y: -3 })).toEqual([])
    expect(findPath(START, START)).toEqual([])
  })
  it('벽이 시선을 차단하지만 열린 문은 가리지 않는다', () => {
    expect(hasLineOfSight({ x: 14, y: 8 }, { x: 14, y: 10 })).toBe(false)
    expect(hasLineOfSight({ x: 15, y: 8 }, { x: 15, y: 10 })).toBe(true)
    expect(hasLineOfSight({ x: 14, y: 17 }, { x: 18, y: 17 })).toBe(true)
  })
})
