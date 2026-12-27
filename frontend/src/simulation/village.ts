import { places, walkable, zoneAt, ZONES } from '../engine/mapData'
import { findPath, hasLineOfSight } from '../engine/pathfinding'
import type { EpisodicMemory, MysteryCase, NpcActionType, Point, ZoneId } from '../types/game'
import { affinity, NPCS, npcById, scheduledZone } from './npcBible'
import { canHear, canSee, decayMemory, distance, passGossip, recall } from './memoryGossip'
import { chooseAction, utilities } from './utilityAi'

export interface Resident extends Point {
  id: string
  facing: Point
  memories: EpisodicMemory[]
  action: NpcActionType
  route: Point[]
  nextDecision: number
  lastDecision: number
  lastChat: number
  fatigue: number
  rng: number
}

function random(n: Resident) {
  n.rng = (Math.imul(n.rng, 1664525) + 1013904223) >>> 0
  return n.rng / 4294967296
}

const tile = (p: Point) => ({ x: Math.round(p.x), y: Math.round(p.y) })
const zoneTiles = new Map<ZoneId, Point[]>()
for (const zone of places) {
  const { center, bounds: [left, top, right, bottom] } = ZONES[zone]
  const tiles: Point[] = []
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      if (walkable(x, y) && distance(center, { x, y }) <= 3 &&
          (center.x === x && center.y === y || findPath(center, { x, y }).length)) tiles.push({x, y})
    }
  }
  zoneTiles.set(zone, tiles.sort((a,b) => distance(center,a) - distance(center,b)))
}

export function initVillage(mystery: MysteryCase, minute: number): Resident[] {
  const residents: Resident[] = []
  for (const [i, npc] of NPCS.entries()) {
    const zone = scheduledZone(npc.id, minute)
    const start = zoneTiles.get(zone)!.find(p => residents.every(n => distance(n,p) > 0)) ?? ZONES[zone].center
    const memories = mystery.witnesses.filter(w => w.observerId === npc.id).map(w => ({ ...w }))
    residents.push({
      id: npc.id, ...start, facing: { x:0, y:1 }, action:'FOLLOW_SCHEDULE', memories,
      route: [], nextDecision: minute + i * 0.1, lastDecision: minute,
      lastChat: minute - 15, fatigue: 10 + i, rng: (mystery.seed + i * 97) >>> 0,
    })
  }
  return residents
}

function remember(n: Resident, memory: EpisodicMemory) {
  const prior = n.memories.find(m => m.id === memory.id)
  if (prior && prior.strength >= 0.15 && prior.hopCount <= memory.hopCount) return
  n.memories = n.memories.filter(m => m.id !== memory.id)
  n.memories.push(memory)
  n.memories.sort((a,b) => b.salience * b.strength - a.salience * a.strength)
  n.memories.length = Math.min(16, n.memories.length)
}

function perceive(n: Resident, others: Resident[], minute: number) {
  for (const other of others) {
    const zone = zoneAt(other)
    if (!zone) continue
    const visual = canSee(n, n.facing, other)
    if (!visual && (!other.route.length || !canHear(n, other))) continue
    remember(n, {
      id: 'visit-' + other.id + '-' + Math.floor(minute / 15),
      subjectNpcId: other.id, timestampMin: Math.floor(minute), locationId: zone,
      factKey: 'village:visit', factValue: zone, salience: visual ? 0.34 : 0.19, strength: 1,
      source: visual ? 'DIRECT_SIGHT' : 'DIRECT_SOUND', hopCount: 0, distortionFlags: [],
    })
    break
  }
}

function decide(n: Resident, village: Resident[], mystery: MysteryCase, minute: number, now: number) {
  const elapsed = Math.max(0, now - n.lastDecision)
  n.lastDecision = now
  n.nextDecision = now + 1
  n.memories = n.memories.map(m => decayMemory(m, elapsed)).filter(m => m.strength >= 0.15)
  n.fatigue = Math.max(0, Math.min(100, n.fatigue + elapsed * (n.action === 'REST' ? -2 : 0.16)))
  const others = village.filter(o => n !== o).sort((a,b) => distance(n,a) - distance(n,b))
  perceive(n, others, now)
  const neighbor = others.find(o => distance(n, o) <= 2 && hasLineOfSight(tile(n), tile(o)))
  const suspicion = recall(n.memories.filter(m => m.factKey.startsWith('scene:')))
  const target = others.find(o => o.id === suspicion?.subjectNpcId)
  const clue = mystery.clues.find(c => canSee(n, n.facing, c))
  const planned = scheduledZone(n.id, minute)
  const atZone = zoneAt(n) === planned
  const scores = utilities(npcById(n.id).personality, {
    isAtScheduledZone: atZone, nearbyNpcBonus: neighbor ? 1 : 0,
    recentChatCooldown: Math.max(0, 1 - (now - n.lastChat) / 15),
    nearbyAnomalyPresent: !!clue, isCulprit: n.id === mystery.culpritId,
    evidenceExposureRisk: clue ? 1 : 0, fatigue: n.fatigue,
    hasSuspicionMemory: !!target && distance(n, target) < 6,
    targetAffinity: target ? affinity(n.id, target.id) : 0,
  })
  n.action = chooseAction(scores)
  if (n.action === 'SOCIALIZE' && neighbor) {
    const memory = recall(n.memories)
    if (memory && memory.hopCount < 24) remember(neighbor, passGossip(memory, n.id, () => random(n)))
    n.lastChat = now
  }

  // Finish the current path before changing course, so a turn cannot cut a corner.
  if (n.route.length || n.action === 'REST' || n.action === 'SOCIALIZE') return
  let goal: Point
  if ((n.action === 'INVESTIGATE_CLUE' || n.action === 'HIDE_EVIDENCE') && clue) {
    // A culprit can try to stand guard, but a required item never leaves the board.
    goal = clue
  } else if (n.action === 'CONFRONT' && target) {
    goal = tile(target)
  } else if (atZone) {
    if (random(n) > 0.25) return
    const options = zoneTiles.get(planned)!
    goal = options[Math.floor(random(n) * options.length)]
  } else goal = ZONES[planned].center
  n.route = findPath(tile(n), goal, others.map(tile))
}

export function stepVillage(
  residents: Resident[], mystery: MysteryCase, minute: number, dtSec: number, absoluteMinute: number,
): void {
  for (const n of residents) {
    if (absoluteMinute >= n.nextDecision) decide(n, residents, mystery, minute, absoluteMinute)
    const next = n.route[0]
    if (!next || n.action === 'REST' || n.action === 'SOCIALIZE') continue
    const gap = distance(n, next)
    const amount = 1.65 * Math.min(0.25, Math.max(0, dtSec))
    if (gap > 0) n.facing = { x: (next.x - n.x) / gap, y: (next.y - n.y) / gap }
    if (gap <= amount) {
      n.x = next.x
      n.y = next.y
      n.route.shift()
    } else {
      n.x += n.facing.x * amount
      n.y += n.facing.y * amount
    }
  }
}

const range = (x: unknown, lo: number, hi: number) =>
  typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi
const known = (id: string) => NPCS.some(n => n.id === id)
const actions: NpcActionType[] = [
  'FOLLOW_SCHEDULE','SOCIALIZE','INVESTIGATE_CLUE','HIDE_EVIDENCE','REST','CONFRONT',
]

function validMemory(m: EpisodicMemory) {
  return !!m && typeof m.id === 'string' && m.id.length <= 96 && known(m.subjectNpcId) &&
    places.includes(m.locationId as ZoneId) && range(m.salience, 0, 1) && range(m.strength, 0, 1) &&
    Number.isInteger(m.hopCount) && range(m.hopCount, 0, 24) && range(m.timestampMin, -720, 2**31) &&
    ['DIRECT_SIGHT','DIRECT_SOUND','GOSSIP'].includes(m.source) &&
    typeof m.factKey === 'string' && /^(village:visit|scene:sole:[01]|scene:material:[012]|scene:time)$/.test(m.factKey) &&
    typeof m.factValue === 'string' && m.factValue.length <= 96 &&
    Array.isArray(m.distortionFlags) && m.distortionFlags.length <= m.hopCount &&
    m.distortionFlags.every(f => ['TIME_SHIFT','LOCATION_DRIFT','BLAME_SHIFT'].includes(f))
}

function validRoute(n: Resident) {
  if (!Array.isArray(n.route) || n.route.length > 1024) return false
  let p: Point = n
  for (const q of n.route) {
    if (!q || !Number.isInteger(q.x) || !Number.isInteger(q.y) || !walkable(q.x, q.y) ||
        (q.x !== p.x && q.y !== p.y) || distance(p, q) > 1.000001) return false
    p = q
  }
  return true
}

export function validateVillage(value: unknown): value is Resident[] {
  return Array.isArray(value) && value.length === NPCS.length && value.every((n: Resident, i) =>
    n && n.id === NPCS[i].id && range(n.x,0,31) && range(n.y,0,31) && walkable(n.x, n.y) &&
    n.facing && range(n.facing.x,-1,1) && range(n.facing.y,-1,1) && actions.includes(n.action) &&
    range(n.nextDecision,0,2**31) && range(n.lastDecision,0,2**31) && range(n.lastChat,-15,2**31) &&
    range(n.fatigue,0,100) && range(n.rng,0,0xffffffff) && Number.isInteger(n.rng) &&
    validRoute(n) && Array.isArray(n.memories) && n.memories.length <= 16 && n.memories.every(validMemory))
}
