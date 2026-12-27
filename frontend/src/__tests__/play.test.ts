import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { PRESETS } from '../simulation/mysteryGenerator'
import { NPCS } from '../simulation/npcBible'
import { newGame, present, evidence, question, follow, step, dayWeather, type Game } from '../play'
import { pack, restore, saveSlot, loadSlot, complete } from '../storage'
import { walkable } from '../engine/mapData'

beforeEach(() => {
  const values = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    setItem: (key: string, value: string) => values.set(key, value),
    getItem: (key: string) => values.get(key) ?? null,
  })
})
afterEach(() => vi.unstubAllGlobals())

it('사건 4종과 세 가지 배속에서 이동하는 주민 8명을 찾아가 저장·복원한다', () => {
  for (const preset of PRESETS) {
    for (const speed of [1, 2, 4] as const) {
      const game = newGame(preset.caseType, preset.seed)
      game.speed = speed
      for (const resident of game.residents) {
        follow(game, { kind: 'npc', id: resident.id })
        let arrived
        for (let frame = 0; frame < 60 * 35 && !arrived; frame++) arrived = step(game, 1 / 60)
        expect(arrived).toEqual({ kind: 'npc', id: resident.id })
        const restored = restore(JSON.parse(JSON.stringify(pack(game))))
        expect(restored.residents).toEqual(game.residents)
      }
    }
  }
})

it.each([1001, 2002, 3003, 4004])(
  '단서 네 곳을 답사하고 반박 두 건으로 자백을 이끌어낸다 · %i',
  (seed) => {
    const preset = PRESETS.find((p) => p.seed === seed)!
    const game = newGame(preset.caseType, seed)
    for (const clue of game.mystery.clues) {
      follow(game, { kind: 'clue', id: clue.id })
      let arrived = false
      for (let frame = 0; frame < 60 * 40; frame++) {
        const event = step(game, 1 / 60)
        expect(walkable(Math.round(game.player.x), Math.round(game.player.y))).toBe(true)
        if (event?.kind === 'clue') {
          arrived = true
          break
        }
      }
      expect(arrived).toBe(true)
    }
    expect(game.collected).toHaveLength(4)
    for (const person of NPCS) {
      question(game, person.id, 'alibi')
      question(game, person.id, 'clue')
    }
    expect(game.heard).toHaveLength(16)
    const lies = game.mystery.statements.filter((s) => s.isLie)
    for (const lie of lies) {
      const proof = evidence(game).find(
        (e) => e.factKey === lie.factKey && e.factValue !== lie.claimedValue,
      )!
      expect(present(game, lie.id, proof.id)).toBeTruthy()
      expect(present(game, lie.id, proof.id)).toBe(false)
    }
    expect(game.refutations).toHaveLength(2)
    const restored = restore(pack(game))
    expect(restored.refutations).toEqual(game.refutations)
    expect(restored.mystery.statements.filter((s) => s.refuted)).toHaveLength(2)
    expect(restored.residents).toEqual(game.residents)
  },
)
it('수집 전 단서, 빈 증거, 이미 반박한 증거는 중복 집계하지 않는다', () => {
  const game = newGame()
  const lie = game.mystery.statements.find((s) => s.isLie)!
  const clue = game.mystery.clues.find((c) => c.factKey === lie.factKey)!
  expect(present(game, lie.id, clue.id)).toBe(false)
  expect(game.refutations).toHaveLength(0)
})
it('저장 API가 중단되어도 로컬 슬롯에서 이어서 진행할 수 있다', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')))
  const game = newGame()
  game.clock = 1441
  const slot = await saveSlot(1, game)
  expect(slot).toBe('browser')
  const read = await loadSlot(1)
  expect(read.clock).toBe(1441)
  expect(read.mystery.seed).toBe(1001)
  await expect(saveSlot(4, game)).rejects.toThrow()
  await expect(loadSlot(0)).rejects.toThrow()
  const score = await complete(game, game.mystery.culpritId)
  expect(score.provider).toBe('browser')
  expect(Number.isFinite(score.score)).toBe(true)
})
it('불완전하거나 맵을 벗어난 저장 데이터와 조작된 반박을 거부한다', () => {
  const game = newGame()
  expect(() => restore({})).toThrow()
  const corrupt = pack(game)
  corrupt.state_json.player.x = -1
  expect(() => restore(corrupt)).toThrow()
  const fake = pack(game)
  fake.state_json.refutations.push({ statement: 'unknown', evidence: 'ghost' })
  expect(() => restore(fake)).toThrow()
})
it('빠르게 진행해도 마을 시각과 실제 경과 시간은 독립적이다', () => {
  const game: Game = newGame()
  const start = game.clock
  game.speed = 4
  for (let i = 0; i < 60; i++) step(game, 1 / 60)
  expect(game.clock - start).toBeCloseTo(4)
  expect(game.elapsed).toBeCloseTo(1)
  game.speed = 0
  step(game, 1 / 60)
  expect(game.elapsed).toBeCloseTo(1)
  expect(dayWeather(game)).toBeTruthy()
})
