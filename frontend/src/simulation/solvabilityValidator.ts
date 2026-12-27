import { START, walkable, ZONES, zoneAt } from '../engine/mapData'
import { findPath } from '../engine/pathfinding'
import type { MysteryCase, Npc, Point } from '../types/game'
import { STORIES } from './caseFacts'
import { contradicts } from './contradictionEngine'
import { canSee, canHear } from './memoryGossip'
import { affinity, ledgerKey, NPCS, scheduledZone } from './npcBible'

export function hasMotive(npc: Npc, kind: MysteryCase['caseType']) {
  return Boolean(STORIES[kind].motives[npc.id]) &&
    (npc.personality.greed >= 60 || NPCS.some(n => affinity(npc.id, n.id) <= -15))
}

export function accessible(tile: Point, from: Point = START, maxSteps = Infinity) {
  if (!Number.isInteger(tile.x) || !Number.isInteger(tile.y) || !walkable(tile.x, tile.y)) return false
  if (tile.x === from.x && tile.y === from.y) return true
  const route = findPath(from, tile)
  const end = route.at(-1)
  return route.length <= maxSteps && end?.x === tile.x && end.y === tile.y
}

function alibiSet(m: MysteryCase) {
  const proven = new Set<string>()
  for (const pair of m.alibis) {
    if (pair.first === pair.second || pair.locationId === m.locationId) continue
    const present = [pair.first, pair.second].every(id =>
      NPCS.some(n => n.id === id) &&
      scheduledZone(id, m.startMin) === pair.locationId &&
      scheduledZone(id, m.endMin) === pair.locationId &&
      m.statements.some(s => s.speakerNpcId === id && s.topic === 'alibi' && s.alibiLocationId === pair.locationId))
    if (present) {
      proven.add(pair.first)
      proven.add(pair.second)
    }
  }
  return proven
}

function physicalMatches(npc: Npc, m: MysteryCase) {
  const matched = new Set<string>()
  for (const c of m.clues) {
    if (c.factKey === ledgerKey(npc, 'sole') && c.factValue === npc.sole) matched.add(c.factKey)
    if (c.factKey === ledgerKey(npc, 'material') && c.factValue === npc.material) matched.add(c.factKey)
  }
  return matched.size >= 2
}

function observable(m: MysteryCase) {
  return m.witnesses.length === 3 && new Set(m.witnesses.map(w => w.observerId)).size === 3 &&
    m.witnesses.every(w =>
      NPCS.some(n => n.id === w.observerId) && w.observerId !== m.culpritId &&
      w.timestampMin >= m.startMin && w.timestampMin <= m.endMin && w.locationId === m.locationId &&
      accessible(w.observerTile) && !w.distortionFlags.length && w.strength >= 0.15 &&
      (w.source === 'DIRECT_SIGHT' ? canSee(w.observerTile, w.facing, m.scene) :
        w.source === 'DIRECT_SOUND' && canHear(w.observerTile, m.scene)))
}

export class SolvabilityValidator {
  static validate(m: MysteryCase) {
    const errors: string[] = []
    const story = STORIES[m.caseType]
    const motivated = NPCS.filter(n => hasMotive(n, m.caseType))
    if (!motivated.some(n => n.id === m.culpritId) || story.motives[m.culpritId] !== m.motive)
      errors.push('사건과 동기가 맞지 않습니다.')

    const alibis = alibiSet(m)
    const available = NPCS.filter(n => !alibis.has(n.id) &&
      accessible(m.scene, ZONES[scheduledZone(n.id, m.startMin)].center, m.endMin - m.startMin))
    if (!available.some(n => n.id === m.culpritId) || alibis.size < 4 ||
        m.locationId !== story.location || zoneAt(m.scene) !== m.locationId ||
        m.startMin < 0 || m.endMin >= 1440 || m.endMin <= m.startMin ||
        !observable(m) || m.witnesses.some(w => alibis.has(w.observerId)))
      errors.push('기회 또는 알리바이에 모순이 있습니다.')

    const physical = NPCS.filter(n => physicalMatches(n, m))
    if (!physical.some(n => n.id === m.culpritId) || physical.length > 3 ||
        m.clues.length !== 4 || new Set(m.clues.map(c => c.x + ',' + c.y)).size !== 4 ||
        m.clues.some(c => !accessible(c) || zoneAt(c) !== c.locationId))
      errors.push('물증의 위치 또는 후보가 맞지 않습니다.')

    const evidence = [...m.clues, ...m.witnesses.filter(w => !w.distortionFlags.length)]
    const refutable = m.statements.filter(s => evidence.some(e => contradicts(s, e)))
    const targets = new Set(refutable.map(s => s.speakerNpcId))
    const lies = m.statements.filter(s => s.isLie)
    if (m.statements.length !== 16 || NPCS.some(n =>
      m.statements.filter(s => s.speakerNpcId === n.id).length !== 2) ||
        lies.length !== 2 || new Set(lies.map(s => s.factKey)).size !== 2 ||
        lies.some(s => s.speakerNpcId !== m.culpritId || !refutable.includes(s)) ||
        refutable.some(s => !s.isLie))
      errors.push('반박 가능한 두 진술이 필요합니다.')

    // Compute the intersection before consulting the case answer.
    const candidates = physical.filter(n => (motivated.includes(n) || available.includes(n)) &&
      !alibis.has(n.id) && targets.has(n.id)).map(n => n.id)
    if (candidates.length !== 1 || candidates[0] !== m.culpritId) errors.push('범인을 한 명으로 좁힐 수 없습니다.')
    return { valid: !errors.length, errors, candidates, physical: physical.map(n => n.id), alibis: [...alibis] }
  }
}
