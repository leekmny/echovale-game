import { describe, expect, it } from 'vitest'
import { START, walkable, zoneAt } from '../engine/mapData'
import { findPath } from '../engine/pathfinding'
import { generateCase, PRESETS } from '../simulation/mysteryGenerator'
import { SolvabilityValidator } from '../simulation/solvabilityValidator'
import { presentEvidence } from '../simulation/contradictionEngine'
import { initVillage, validateVillage, stepVillage } from '../simulation/village'

describe.each(PRESETS)('$caseType', ({caseType, seed}) => {
  it('프리셋 결정성 및 사건 구성', () => {
    const mystery = generateCase(caseType, seed)
    expect(mystery).toEqual(generateCase(caseType, seed))
    expect(mystery.seed).toBe(seed)
    expect(mystery.clues).toHaveLength(4)
    expect(mystery.statements).toHaveLength(16)
    expect(mystery.witnesses).toHaveLength(3)
    expect(mystery.statements.filter(s => s.isLie)).toHaveLength(2)
    expect(mystery.startMin).toBeLessThan(mystery.endMin)
  })

  it.each(Array.from({length: 25}, (_, i) => seed + i))('시드 %i 경로를 따라 단서를 수집하고 범인 확정', current => {
    const mystery = generateCase(caseType, current)
    const result = SolvabilityValidator.validate(mystery)
    expect(result.valid).toBe(true)
    expect(result.candidates).toEqual([mystery.culpritId])
    let cursor = START
    for (const clue of mystery.clues) {
      const route = findPath(cursor, clue)
      expect(route.at(-1) ?? cursor).toEqual({ x: clue.x, y: clue.y })
      expect(zoneAt(clue)).toBe(clue.locationId)
      cursor = clue
    }
    const exposed = new Map<string, number>()
    // Solve with only board-visible statements and physical evidence, never isLie.
    for (const s of mystery.statements) {
      if (mystery.clues.some(c => presentEvidence(s, c, 100, 0).success)) {
        exposed.set(s.speakerNpcId, (exposed.get(s.speakerNpcId) ?? 0) + 1)
      }
    }
    expect([...exposed]).toEqual([[mystery.culpritId, 2]])
    const residents = initVillage(mystery, 540)
    expect(residents.every(npc => findPath(START, npc).length || (npc.x === START.x && npc.y === START.y))).toBe(true)
  })
})

it('유일해를 꾸밀 수 없도록 잘못된 범인, 고립된 증거, 중복 알리바이, 거짓 증언을 거부', () => {
  const base = generateCase('RELIC_THEFT', 1001)
  const corrupted = [
    { ...base, culpritId: base.alibis[0].first },
    { ...base, clues: base.clues.map((c, i) => i ? c : { ...c, x: 15, y: 15 }) },
    { ...base, alibis: [base.alibis[0], base.alibis[0]] },
    { ...base, statements: base.statements.map(s => ({ ...s, isLie: false })) },
    { ...base, motive: '' },
  ]
  for (const bad of corrupted) expect(SolvabilityValidator.validate(bad).valid).toBe(false)
})

it('최솟값과 최댓값은 허용하고 잘못된 시드는 거부', () => {
  for (const seed of [0, 2147483647]) expect(generateCase('FORGED_DEED', seed).seed).toBe(seed)
  for (const seed of [-1, NaN, 2.5, 2147483648]) expect(() => generateCase('FORGED_DEED', seed)).toThrow()
})

it('일과 전환, 충돌, 기억 감쇠, 저장 및 불러오기', () => {
  const mystery = generateCase('SABOTAGED_BOAT', 4004)
  const village = initVillage(mystery, 359)
  const before = village.map(n => [n.x, n.y])
  const strength = village.flatMap(n => n.memories)[0].strength
  for (let i = 0; i < 60 * 70; i++) {
    const minute = 359 + i / 60
    stepVillage(village, mystery, minute, 1/60, minute)
    if (!village.every(n => walkable(n.x, n.y))) throw new Error('벽 관통')
  }
  expect(village.map(n => [n.x, n.y])).not.toEqual(before)
  const witness = village.flatMap(n => n.memories).find(m => m.source !== 'GOSSIP' && m.id.startsWith('witness'))
  expect(witness!.strength).toBeLessThan(strength)
  expect(validateVillage(JSON.parse(JSON.stringify(village)))).toBe(true)
  expect(validateVillage(village.map(n => ({ ...n, x: 600 })))).toBe(false)
  expect(validateVillage(village.map(n => ({ ...n, memories: [null] })))).toBe(false)
})
