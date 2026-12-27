import { ZONES, walkable, zoneAt } from '../engine/mapData'
import type { CaseType, Clue, MysteryCase, Npc, Point, StatementRecord, WitnessMemory, ZoneId } from '../types/game'
import { STORIES } from './caseFacts'
import { clockText, placeLine, traceLine } from './dialogueGrammar'
import { canSee, canHear, distance } from './memoryGossip'
import { NPCS, ledgerKey, materials, scheduledZone, soleTypes } from './npcBible'
import { accessible, hasMotive, SolvabilityValidator } from './solvabilityValidator'

export const PRESETS = (Object.keys(STORIES) as CaseType[]).map((caseType, index) => ({
  caseType, seed: (index + 1) * 1001, title: STORIES[caseType].title,
}))

function generator(seed: number) {
  let state = seed ^ 0x3d447c28
  return () => {
    state = Math.imul(1664525, state) + 1013904223 | 0
    let mixed = Math.imul(state ^ state >>> 16, 0x45d9f3b)
    mixed = Math.imul(mixed ^ mixed >>> 16, 0x45d9f3b)
    return ((mixed ^ mixed >>> 16) >>> 0) / 4294967296
  }
}

type Random = () => number
function shuffle<T>(items: T[], random: Random) {
  const bag = items.slice()
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[bag[i], bag[j]] = [bag[j], bag[i]]
  }
  return bag
}

function nearbyTiles(zone: ZoneId, center: Point) {
  const tiles: Point[] = []
  for (let y = center.y - 5; y <= center.y + 5; y++) {
    for (let x = center.x - 5; x <= center.x + 5; x++) {
      if ((x !== center.x || y !== center.y) && walkable(x, y) && zoneAt({ x, y }) === zone)
        tiles.push({ x, y })
    }
  }
  return tiles.sort((a, b) => distance(a, center) - distance(b, center))
}

function pairAlibis(culprit: Npc, minute: number, scene: ZoneId, random: Random) {
  const unpaired = new Map<ZoneId, Npc>()
  const pairs: MysteryCase['alibis'] = []
  for (const n of shuffle(NPCS, random)) {
    if (n === culprit) continue
    const zone = scheduledZone(n.id, minute)
    if (zone === scene) continue
    const other = unpaired.get(zone)
    if (other) {
      pairs.push({ first: other.id, second: n.id, locationId: zone })
      unpaired.delete(zone)
      if (pairs.length === 2) break
    } else unpaired.set(zone, n)
  }
  return pairs
}

function buildClues(kind: CaseType, culprit: Npc, moment: number, random: Random) {
  const story = STORIES[kind]
  const group = (key: 'sole' | 'material') =>
    NPCS.filter(n => n[key] === culprit[key]).map(n => n.name).join(', ')
  const details = [
    ['젖은 발자국', ledgerKey(culprit, 'sole'), culprit.sole,
      '진흙 위에 ' + culprit.sole + ' 밑창 자국이 선명하다. 같은 무늬의 신발을 신는 주민은 ' + group('sole') + '.'],
    ['찢긴 소맷자락', ledgerKey(culprit, 'material'), culprit.material,
      '현장에서 수거한 천에 ‘' + culprit.material + '’ 흔적이 남았다. 작업복에 같은 흔적이 있는 주민은 ' + group('material') + '.'],
    ['종지기의 메모', 'scene:time', clockText(moment),
      '어제 ' + clockText(moment) + '에 종이 잘못 울렸다. 주민들이 기억하는 시각과 맞춰 보자.'],
    [story.sign, 'scene:place', story.location,
      '증거 봉투에 ‘' + ZONES[story.location].name + ' 현장 수거’라고 적혀 있다. 그곳에 없던 주민의 진술을 대조하자.'],
  ]
  const clues: Clue[] = []
  for (const [i, [title, factKey, factValue, summary]] of details.entries()) {
    const locationId = i === 0 ? story.location : story.stations[i - 1]
    const point = i === 0 ? story.scene :
      shuffle(nearbyTiles(locationId, ZONES[locationId].center).slice(0, 6), random).find(p => accessible(p))
    if (!point) return []
    clues.push({ id: 'clue-' + i, kind: 'CLUE', locationId, title, factKey, factValue, summary, ...point })
  }
  return clues
}

function buildWitnesses(
  observers: Npc[], culprit: Npc, moment: number, scene: Point, zone: ZoneId, clues: Clue[],
) {
  const tiles = nearbyTiles(zone, scene).filter(p => canHear(p, scene) && accessible(p))
  const result: WitnessMemory[] = []
  for (const [i, npc] of observers.entries()) {
    const tile = tiles.find(p => !result.some(w => w.observerTile === p) &&
      (i === 2 || canSee(p, { x: scene.x - p.x, y: scene.y - p.y }, scene)))
    if (!tile) return []
    result.push({
      id: 'witness-' + npc.id, observerId: npc.id, observerTile: tile,
      facing: { x: scene.x - tile.x, y: scene.y - tile.y },
      subjectNpcId: culprit.id, locationId: zone, timestampMin: moment,
      factKey: clues[i].factKey, factValue: clues[i].factValue, strength: 1, salience: 0.95,
      source: i === 2 ? 'DIRECT_SOUND' : 'DIRECT_SIGHT', distortionFlags: [], hopCount: 0,
    })
  }
  return result
}

function buildStatements(culprit: Npc, alibis: MysteryCase['alibis'], moment: number, zone: ZoneId, random: Random) {
  const statements: StatementRecord[] = []
  for (const npc of NPCS) {
    const id = npc.id
    const pair = alibis.find(p => [p.first, p.second].includes(id))
    const partner = pair && (pair.first === id ? pair.second : pair.first)
    const isLie = npc === culprit
    const where = isLie ? (npc.home === zone ? 'INN' : npc.home) : pair?.locationId ?? zone
    const claim = isLie ? soleTypes.find(s => s !== culprit.sole)! : npc.sole
    const text = placeLine(npc, moment, where, partner) + ' ' + traceLine(npc, 'sole', claim)
    statements.push({ id: 'alibi-' + id, topic: 'alibi', speakerNpcId: id, isLie, refuted: false,
      factKey: ledgerKey(npc, 'sole'), claimedValue: claim, alibiLocationId: where, text })

    const value = isLie ? shuffle(materials.filter(v => v !== culprit.material), random)[0] : npc.material
    statements.push({ id: 'clue-' + id, topic: 'clue', speakerNpcId: id, isLie, refuted: false,
      factKey: ledgerKey(npc, 'material'), claimedValue: value, text: traceLine(npc, 'material', value) })
  }
  return statements
}

function draft(caseType: CaseType, seed: number): MysteryCase | undefined {
  const story = STORIES[caseType]
  const random = generator(seed)
  const culprit = shuffle(NPCS.filter(n => hasMotive(n, caseType)), random)[0]
  const scene = { ...story.scene }
  for (const hour of shuffle([12, 19, 20], random)) {
    const startMin = hour * 60 + 1 + Math.floor(random() * 9)
    const endMin = startMin + 48
    const moment = endMin - 3
    const alibis = pairAlibis(culprit, startMin, story.location, random)
    if (alibis.length < 2) continue
    const observers = shuffle(NPCS.filter(n => n !== culprit &&
      !alibis.some(p => p.first === n.id || p.second === n.id)), random)
    const clues = buildClues(caseType, culprit, moment, random)
    if (clues.length !== 4) return
    const witnesses = buildWitnesses(observers, culprit, moment, scene, story.location, clues)
    return {
      caseType, seed, title: story.title, summary: story.summary, culpritId: culprit.id,
      motive: story.motives[culprit.id], locationId: story.location, scene, startMin, endMin,
      clues, witnesses, alibis, statements: buildStatements(culprit, alibis, moment, story.location, random),
    }
  }
}

export function generateCase(caseType: CaseType, seed: number): MysteryCase {
  if (!Object.hasOwn(STORIES, caseType) || !Number.isInteger(seed) || seed < 0 || seed > 2147483647)
    throw new RangeError('사건 종류와 시드 범위를 확인하세요.')
  for (let offset = 0; offset < 50; offset++) {
    const mystery = draft(caseType, (seed + offset) & 0x7fffffff)
    if (mystery && SolvabilityValidator.validate(mystery).valid) return mystery
  }
  throw new Error('검증 가능한 사건을 만들 수 없습니다.')
}
