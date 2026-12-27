import type { CaseType, EvidenceNode, Point, WeatherType } from './types/game'
import { START, walkable, ZONES, type ZoneId } from './engine/mapData'
import { findPath, hasLineOfSight } from './engine/pathfinding'
import { generateCase } from './simulation/mysteryGenerator'
import { npcById } from './simulation/npcBible'
import { initVillage, stepVillage } from './simulation/village'
import { memoryEvidence, dialogueLine } from './simulation/dialogueGrammar'
import { presentEvidence } from './simulation/contradictionEngine'

export type Destination = { kind: 'npc' | 'clue'; id: string } | { kind: 'tile'; point: Point }
export type Event = { kind: 'npc' | 'clue'; id: string } | { kind: 'blocked' }
export type Topic = 'alibi' | 'clue' | 'secret' | 'gossip'
export type Speed = 0 | 1 | 2 | 4
export type Game = ReturnType<typeof newGame>
export const zoneName = (id: string | null) =>
  id ? (ZONES[id as ZoneId]?.name ?? '마을 길') : '마을 길'
export const clock = (minute: number) =>
  [Math.floor(minute / 60) % 24, Math.floor(minute) % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
export const tile = ({ x, y }: Point) => ({ x: Math.round(x), y: Math.round(y) })
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

export function newGame(caseType: CaseType = 'RELIC_THEFT', seed = 1001) {
  const mystery = generateCase(caseType, seed)
  return {
    mystery,
    residents: initVillage(mystery, 540),
    player: { ...START },
    clock: 540,
    elapsed: 0,
    speed: 1 as Speed,
    collected: [] as string[],
    heard: [] as string[],
    witnessed: [] as string[],
    interviewed: [] as string[],
    refutations: [] as { statement: string; evidence: string }[],
    positions: {} as Record<string, Point>,
    path: [] as Point[],
    destination: null as Destination | null,
    tracked: null as Point | null,
    routeCheck: 0,
  }
}

export function dayWeather(game: Game): WeatherType {
  const weather: WeatherType[] = ['CLEAR', 'AUTUMN_LEAVES', 'RAIN', 'FOG']
  return weather[(Math.floor(game.clock / 360) + game.mystery.seed + 2) % 4]
}

export function composure(game: Game, id: string) {
  return Math.max(
    0,
    100 - 45 * game.mystery.statements.filter((s) => s.speakerNpcId === id && s.refuted).length,
  )
}
export function evidence(game: Game): EvidenceNode[] {
  const clues = game.mystery.clues.filter((c) => game.collected.includes(c.id))
  const witnesses = game.mystery.witnesses
    .map(memoryEvidence)
    .filter((e): e is EvidenceNode => !!e && game.witnessed.includes(e.id))
  return [...clues, ...witnesses]
}
export function question(game: Game, id: string, topic: Topic) {
  const resident = game.residents.find((n) => n.id === id)!
  if (!game.interviewed.includes(id)) game.interviewed.push(id)
  const line = dialogueLine(id, topic, game.mystery, composure(game, id), resident.memories)
  const statement = game.mystery.statements.find((s) => s.speakerNpcId === id && s.topic === topic)
  if (statement && !game.heard.includes(statement.id)) game.heard.push(statement.id)
  const additions: EvidenceNode[] = []
  if (topic === 'gossip') {
    for (const memory of resident.memories) {
      const node = memoryEvidence(memory)
      if (node && !game.witnessed.includes(node.id)) {
        game.witnessed.push(node.id)
        additions.push(node)
      }
    }
  }
  return { line, statement, additions }
}
export function present(game: Game, statementId: string, evidenceId: string) {
  const s = game.mystery.statements.find((s) => s.id === statementId)
  const e = evidence(game).find((e) => e.id === evidenceId)
  if (!s || !e || !game.heard.includes(statementId) || s.refuted) return false
  const result = presentEvidence(s, e, composure(game, s.speakerNpcId), game.refutations.length)
  if (!result.success) return false
  s.refuted = result.statement.refuted
  game.refutations.push({ statement: statementId, evidence: evidenceId })
  return true
}
export function objective(game: Game) {
  if (game.refutations.length === 2) return '두 진술의 모순을 밝혔습니다. 범인을 지목하세요.'
  if (!game.collected.length) return '푸른빛이 나는 곳을 조사하세요.'
  if (!game.heard.length) return '주민에게 사건 당시 행적과 물건을 물어보세요.'
  if (game.collected.length < 4) return '남은 단서를 찾고 엇갈리는 진술을 비교하세요.'
  return '증거 보드에서 진술을 고르고 반박할 증거를 제시하세요.'
}
export function destinationPoint(game: Game, dest: Destination) {
  if (dest.kind === 'tile') return dest.point
  if (dest.kind === 'npc') return game.residents.find((n) => n.id === dest.id)
  return game.mystery.clues.find((c) => c.id === dest.id)
}
export function canReach(game: Game, p: Point) {
  return distance(game.player, p) < 1.65 && hasLineOfSight(tile(game.player), tile(p))
}
export function nameOf(game: Game, dest: Destination) {
  if (dest.kind === 'npc') return npcById(dest.id).name
  if (dest.kind === 'clue')
    return zoneName(game.mystery.clues.find((c) => c.id === dest.id)?.locationId ?? null)
  return '지도에서 선택한 곳'
}
export function stop(game: Game) {
  game.destination = null
  game.tracked = null
  game.path = []
}
export function follow(game: Game, dest: Destination) {
  stop(game)
  const point = destinationPoint(game, dest)
  if (!point) return
  game.destination = dest
  game.tracked = tile(point)
  game.path = findPath(tile(game.player), game.tracked, game.residents.map(tile))
  if (game.path.length && distance(game.player, game.path[0]) > 1.002)
    game.path.unshift(tile(game.player))
  if (game.speed === 0) game.speed = 1
  game.routeCheck = game.elapsed + 0.4
}
export function interact(game: Game, kind: 'npc' | 'clue', id: string): Event | undefined {
  const dest = { kind, id }
  const point = destinationPoint(game, dest)
  if (!point || !canReach(game, point)) return
  stop(game)
  if (kind === 'clue') {
    if (game.collected.includes(id)) return
    game.collected.push(id)
  }
  return dest
}

export function step(game: Game, dt: number, direction?: Point): Event | undefined {
  if (!game.speed) return
  const delta = game.speed * dt
  game.elapsed += dt
  game.clock += delta
  stepVillage(game.residents, game.mystery, game.clock % 1440, delta, game.clock)
  const p = game.player
  const travel = 4.6 * dt
  if (direction) {
    stop(game)
    const dx = direction.x * travel,
      dy = direction.y * travel
    if (walkable(Math.round(p.x + dx), Math.round(p.y))) p.x += dx
    if (walkable(Math.round(p.x), Math.round(p.y + dy))) p.y += dy
    p.x = Math.max(0, Math.min(31, p.x))
    p.y = Math.max(0, Math.min(31, p.y))
    return
  }
  const dest = game.destination
  if (!dest) return
  if (dest.kind !== 'tile') {
    const event = interact(game, dest.kind, dest.id)
    if (event) return event
    if (dest.kind === 'npc' && game.routeCheck <= game.elapsed) {
      const now = destinationPoint(game, dest)
      if (now && game.tracked && distance(game.tracked, now) > 0.7) follow(game, dest)
    }
  }
  const next = game.path[0]
  if (!next) {
    stop(game)
    if (dest.kind !== 'tile') return { kind: 'blocked' }
    return
  }
  const remaining = distance(p, next)
  if (remaining <= travel) {
    p.x = next.x
    p.y = next.y
    game.path.shift()
  } else {
    p.x += ((next.x - p.x) * travel) / remaining
    p.y += ((next.y - p.y) * travel) / remaining
  }
}
