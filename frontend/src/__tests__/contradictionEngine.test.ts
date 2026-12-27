import { expect, it } from 'vitest'
import { generateCase } from '../simulation/mysteryGenerator'
import { calculateScore, presentEvidence } from '../simulation/contradictionEngine'

it('서로 다른 모순 두 개로 자백을 열고 동일 증거의 중복 사용을 막는다', () => {
  const mystery = generateCase('RELIC_THEFT', 1001)
  const [s1, s2] = mystery.statements.filter(s => s.isLie)
  const c1 = mystery.clues.find(c => c.factKey === s1.factKey)!
  const c2 = mystery.clues.find(c => c.factKey === s2.factKey)!
  expect(presentEvidence(s1, c2, 100, 0).success).toBe(false)
  expect(presentEvidence(s1, { ...c1, factValue: s1.claimedValue }, 100, 0).success).toBe(false)
  const a = presentEvidence(s1, c1, 100, 0)
  expect(a).toMatchObject({ success: true, composure: 55, contradictionsFound: 1, confessionUnlocked: false })
  expect(a.statement.refuted).toBe(true)
  expect(s1.refuted).toBe(false)
  expect(presentEvidence(a.statement, c1, 55, 1).success).toBe(false)
  expect(presentEvidence(s2, c2, 55, 1)).toMatchObject({ composure: 10, contradictionsFound: 2, confessionUnlocked: true })
})

it('정답과 오답, 시간 및 단서 점수 한계', () => {
  expect(calculateScore(true, 4, 2, 320)).toBe(940)
  expect(calculateScore(false, 4, 2, 320)).toBe(0)
  expect(calculateScore(true, 5, 3, 0)).toBe(1020)
  expect(calculateScore(true, 0, 0, 5000)).toBe(0)
})
