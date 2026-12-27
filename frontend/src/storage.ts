import { walkable } from './engine/mapData'
import { NPCS } from './simulation/npcBible'
import { PRESETS } from './simulation/mysteryGenerator'
import { calculateScore } from './simulation/contradictionEngine'
import { validateVillage } from './simulation/village'
import { memoryEvidence } from './simulation/dialogueGrammar'
import { newGame, present, tile, type Game } from './play'
import type { CaseType, Point } from './types/game'

const PREFIX = 'echovale.v1.'
const LIMIT = 512 * 1024
const message = '저장 데이터가 손상됐거나 호환되지 않습니다.'
export function pack(game: Game) {
  const {
    mystery,
    player,
    clock,
    speed,
    elapsed,
    residents,
    collected,
    heard,
    interviewed,
    witnessed,
    positions,
    refutations,
  } = game
  return {
    seed: mystery.seed,
    case_type: mystery.caseType,
    in_game_day: Math.floor(clock / 1440) + 1,
    in_game_minute: Math.floor(clock % 1440),
    state_json: structuredClone({
      version: 1,
      savedAt: Date.now(),
      player,
      clock,
      speed,
      elapsed,
      residents,
      collected,
      heard,
      interviewed,
      witnessed,
      positions,
      refutations,
    }),
  }
}
type Save = ReturnType<typeof pack>
function requireValid(ok: unknown): asserts ok {
  if (!ok) throw new Error(message)
}
function subset(items: string[], allowed: string[]) {
  return (
    Array.isArray(items) &&
    items.length === new Set(items).size &&
    items.every((item) => allowed.includes(item))
  )
}
function point(p: Point, bound: number) {
  return (
    p &&
    Number.isFinite(p.x) &&
    Number.isFinite(p.y) &&
    p.x >= 0 &&
    p.y >= 0 &&
    p.x <= bound &&
    p.y <= bound
  )
}
function serialized(record: unknown) {
  const content = JSON.stringify(record)
  if (new TextEncoder().encode(content).length > LIMIT)
    throw new Error('저장 용량 512 KB를 초과했습니다.')
  return content
}
export function restore(input: unknown) {
  requireValid(input && typeof input === 'object')
  serialized(input)
  const { seed, case_type, in_game_day, in_game_minute, state_json: s } = input as Save
  requireValid(
    s?.version === 1 &&
      Number.isInteger(seed) &&
      seed >= 0 &&
      seed <= 2147483647 &&
      PRESETS.some((p) => p.caseType === case_type),
  )
  requireValid(
    Number.isFinite(s.clock) &&
      s.clock >= 0 &&
      s.clock < 1440 * 999999 &&
      Math.floor(s.clock / 1440) + 1 === in_game_day &&
      Math.floor(s.clock % 1440) === in_game_minute,
  )
  requireValid(
    Number.isFinite(s.elapsed) &&
      s.elapsed >= 0 &&
      s.elapsed <= 2147483647 &&
      [0, 1, 2, 4].includes(s.speed),
  )
  requireValid(
    point(s.player, 31) && walkable(tile(s.player).x, tile(s.player).y) && validateVillage(s.residents),
  )
  const game = newGame(case_type, seed)
  const m = game.mystery
  requireValid(
    subset(
      s.collected,
      m.clues.map((c) => c.id),
    ) &&
      subset(
        s.heard,
        m.statements.map((st) => st.id),
      ),
  )
  requireValid(
    subset(
      s.interviewed,
      NPCS.map((n) => n.id),
    ) && subset(s.witnessed, m.witnesses.map((w) => memoryEvidence(w)?.id ?? '').filter(Boolean)),
  )
  requireValid(
    s.positions &&
      Object.keys(s.positions).length <= 64 &&
      Object.entries(s.positions).every(
        ([id, p]) =>
          /^[a-z0-9_:.-]{1,120}$/i.test(id) &&
          !['__proto__', 'prototype', 'constructor'].includes(id) &&
          point(p, 5000),
      ),
  )
  Object.assign(game, {
    player: { x: s.player.x, y: s.player.y },
    residents: s.residents,
    clock: s.clock,
    speed: s.speed,
    elapsed: s.elapsed,
    collected: s.collected,
    heard: s.heard,
    interviewed: s.interviewed,
    witnessed: s.witnessed,
    positions: s.positions,
  })
  requireValid(Array.isArray(s.refutations) && s.refutations.length <= m.statements.length)
  for (const pair of s.refutations) requireValid(pair && present(game, pair.statement, pair.evidence))
  return game
}
async function api<T>(path: string, method = 'GET', body?: string): Promise<T> {
  const res = await fetch('/api/' + path, {
    method,
    body,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    signal: AbortSignal.timeout(3000),
  })
  if (!res.ok) throw new Error('서버에서 요청을 처리하지 못했습니다.')
  return res.json()
}
function key(slot: number) {
  if (!Number.isInteger(slot) || slot < 1 || slot > 3) throw new Error('저장 칸은 1~3만 가능합니다.')
  return PREFIX + slot
}
function read(slot: number): Save | undefined {
  const raw = localStorage.getItem(key(slot))
  return raw ? JSON.parse(raw) : undefined
}

export async function saveSlot(slot: number, game: Game) {
  const k = key(slot),
    snapshot = pack(game),
    body = serialized(snapshot)
  let local = false
  try {
    localStorage.setItem(k, body)
    local = true
  } catch {
    /* Restricted browser storage. */
  }
  try {
    const res = await api<{ saved: boolean }>('saves/' + slot, 'PUT', body)
    if (res.saved) return 'server'
  } catch {
    /* Keep the local copy. */
  }
  if (!local) throw new Error('저장하지 못했습니다. 브라우저 저장 공간과 서버 연결을 확인하세요.')
  return 'browser'
}

export interface Slot {
  slot_id: number
  case_type: CaseType
  seed: number
  updated_at: string
}
export async function slots() {
  let records: Slot[] = []
  try {
    records = (await api<{ slots: Slot[] }>('saves')).slots
  } catch {
    /* Browser only. */
  }
  return [1, 2, 3].map((slot) => {
    const remote = records.find((s) => s.slot_id === slot)
    try {
      const local = read(slot)
      if (
        local?.state_json?.savedAt &&
        (!remote || local.state_json.savedAt > Date.parse(remote.updated_at.replace(' ', 'T') + 'Z'))
      )
        return {
          slot_id: slot,
          case_type: local.case_type,
          seed: local.seed,
          updated_at: new Date(local.state_json.savedAt).toISOString(),
        }
    } catch {
      /* Slot can still be replaced. */
    }
    return remote
  })
}
export async function loadSlot(slot: number) {
  key(slot)
  const saves: Save[] = []
  try {
    const local = read(slot)
    if (local) saves.push(local)
  } catch {
    /* Try server. */
  }
  try {
    saves.push(await api<Save>('saves/' + slot))
  } catch {
    /* Try browser. */
  }
  saves.sort((a, b) => (b?.state_json?.savedAt ?? 0) - (a?.state_json?.savedAt ?? 0))
  for (const save of saves) {
    try {
      return restore(save)
    } catch {
      /* Try previous copy. */
    }
  }
  throw new Error(saves.length ? message : '이 칸에는 불러올 기록이 없습니다.')
}
export async function complete(game: Game, accused: string) {
  const m = game.mystery,
    solved = m.culpritId === accused,
    elapsed = Math.floor(game.elapsed)
  const result = {
    seed: m.seed,
    case_type: m.caseType,
    culprit_id: m.culpritId,
    accused_id: accused,
    solved,
    contradictions_found: game.refutations.length,
    clues_collected: game.collected.length,
    elapsed_real_sec: elapsed,
  }
  const score = calculateScore(solved, result.clues_collected, result.contradictions_found, elapsed)
  try {
    const response = await api<{ score: number }>('cases/complete', 'POST', JSON.stringify(result))
    if (Number.isFinite(response.score)) return { score: response.score, provider: 'server' }
  } catch {
    /* Persist locally below. */
  }
  try {
    localStorage.setItem(PREFIX + 'recent', JSON.stringify({ ...result, score }))
    return { score, provider: 'browser' }
  } catch {
    return { score, provider: 'memory' }
  }
}
