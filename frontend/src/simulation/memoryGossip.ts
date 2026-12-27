import { places, ZONES } from '../engine/mapData'
import { hasLineOfSight } from '../engine/pathfinding'
import type { EpisodicMemory, Point, ZoneId } from '../types/game'
import { NPCS, affinity, npcById } from './npcBible'

export const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y)
const tile = (a: Point) => ({ x: Math.round(a.x), y: Math.round(a.y) })
export const canHear = (a: Point, b: Point) => distance(a, b) <= 4

export function canSee(a: Point, facing: Point, b: Point, sight = hasLineOfSight): boolean {
  const range = distance(a, b)
  if (range > 6) return false
  if (!range) return true
  const norm = Math.hypot(facing.x, facing.y)
  const dot = (b.x - a.x) * facing.x + (b.y - a.y) * facing.y
  return norm > 0 && dot >= Math.cos(55 * Math.PI / 180) * range * norm && sight(tile(a), tile(b))
}

export function decayMemory(m: EpisodicMemory, deltaMin: number): EpisodicMemory {
  const lambda = 0.0008 * (1.5 - m.salience)
  return { ...m, strength: m.strength * Math.exp(-lambda * Math.max(0, deltaMin)) }
}

export function recall(memories: EpisodicMemory[]) {
  return memories.reduce<EpisodicMemory | undefined>((best, m) => {
    if (m.strength < 0.15) return best
    return !best || m.salience * m.strength > best.salience * best.strength ? m : best
  }, undefined)
}

export function distortionProbability(honesty: number, hopCount: number) {
  return Math.min(0.85, (1 - honesty / 100) * 0.45 + 0.1 * hopCount)
}

function adjacent(zone: ZoneId) {
  const origin = ZONES[zone].door
  return places.filter(p => p !== zone).sort((a, b) =>
    distance(origin, ZONES[a].door) - distance(origin, ZONES[b].door))
}

export function passGossip(m: EpisodicMemory, speaker: string, random: () => number): EpisodicMemory {
  const next: EpisodicMemory = {
    ...m, source: 'GOSSIP', hopCount: m.hopCount + 1, distortionFlags: [...m.distortionFlags],
  }
  if (random() >= distortionProbability(npcById(speaker).personality.honesty, m.hopCount)) return next
  const hostile = affinity(speaker, m.subjectNpcId) < -20
  switch (Math.floor(random() * (hostile ? 3 : 2))) {
    case 0:
      next.timestampMin += random() < 0.5 ? -30 : 30
      next.distortionFlags.push('TIME_SHIFT')
      break
    case 1:
      next.locationId = adjacent(m.locationId as ZoneId)[Math.floor(random() * 2)]
      next.distortionFlags.push('LOCATION_DRIFT')
      break
    default: {
      const others = NPCS.filter(n => n.id !== speaker && n.id !== m.subjectNpcId)
      others.sort((a, b) => affinity(speaker, a.id) - affinity(speaker, b.id))
      next.subjectNpcId = others[0].id
      next.distortionFlags.push('BLAME_SHIFT')
    }
  }
  return next
}
