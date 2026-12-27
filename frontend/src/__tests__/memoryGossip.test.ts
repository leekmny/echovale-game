import { describe, expect, it } from 'vitest'
import type { EpisodicMemory } from '../types/game'
import { NPCS, affinity, scheduledZone } from '../simulation/npcBible'
import { chooseAction, utilities } from '../simulation/utilityAi'
import {
  canHear, canSee, decayMemory, distortionProbability, passGossip, recall,
} from '../simulation/memoryGossip'

const memory: EpisodicMemory = {
  id: 'm1', timestampMin: 740, subjectNpcId: 'npc_victor', locationId: 'PLAZA',
  factKey: 'scene:sole', factValue: '반달', salience: 0.8, strength: 1,
  source: 'DIRECT_SIGHT', hopCount: 0, distortionFlags: [],
}

describe('성격, 일과, 행동', () => {
  it('모든 시간이 정의된 8명과 비대칭 호감도', () => {
    expect(new Set(NPCS.map(n => n.id)).size).toBe(8)
    for (const n of NPCS) {
      expect(affinity(n.id, n.id)).toBe(0)
      for (let minute = 0; minute < 1440; minute += 15) expect(scheduledZone(n.id, minute)).toBeTruthy()
    }
    expect(affinity('npc_mara', 'npc_dorin')).toBe(35)
    expect(affinity('npc_dorin', 'npc_mara')).toBe(30)
    expect(scheduledZone('npc_mara', 359)).toBe('COTTAGE_1')
    expect(scheduledZone('npc_mara', 360)).toBe('INN')
    expect(scheduledZone('npc_mara', 1440)).toBe('COTTAGE_1')
  })

  it('여섯 효용 곡선을 독립 계산하고 최대값 선택', () => {
    const context = { isAtScheduledZone: true, nearbyNpcBonus: 1, recentChatCooldown: 0,
      nearbyAnomalyPresent: true, isCulprit: true, evidenceExposureRisk: 1, fatigue: 80,
      hasSuspicionMemory: true, targetAffinity: -21 }
    const result = utilities(NPCS[0].personality, context)
    expect(result.FOLLOW_SCHEDULE).toBeCloseTo(0.55)
    expect(result.SOCIALIZE).toBeCloseTo(0.644)
    expect(result.INVESTIGATE_CLUE).toBeCloseTo(0.7225)
    expect(result.HIDE_EVIDENCE).toBeCloseTo(0.495)
    expect(result.REST).toBeCloseTo(0.475)
    expect(result.CONFRONT).toBeCloseTo(0.75)
    expect(chooseAction(result)).toBe('CONFRONT')
    expect(utilities(NPCS[0].personality, { ...context, isCulprit: false }).HIDE_EVIDENCE).toBe(0)
    expect(utilities(NPCS[0].personality, { ...context, targetAffinity: -20 }).CONFRONT).toBe(0)
  })
})

describe('지각과 기억', () => {
  it('시야 반각 55도, 반경 6과 청각 4, 차폐 적용', () => {
    const a = { x: 0, y: 0 }
    const east = { x: 1, y: 0 }
    const target = (angle: number, radius = 5) => ({
      x: radius * Math.cos(angle * Math.PI / 180), y: radius * Math.sin(angle * Math.PI / 180),
    })
    expect(canSee(a, east, target(54.9), () => true)).toBe(true)
    expect(canSee(a, east, target(55.1), () => true)).toBe(false)
    expect(canSee(a, east, target(0, 6), () => true)).toBe(true)
    expect(canSee(a, east, target(0, 6.1), () => true)).toBe(false)
    expect(canSee(a, east, target(0), () => false)).toBe(false)
    expect(canHear(a, target(0, 4))).toBe(true)
    expect(canHear(a, target(0, 4.1))).toBe(false)
  })

  it('망각 곡선과 회상 경계', () => {
    const later = decayMemory(memory, 1000)
    expect(later.strength).toBeCloseTo(0.5712090638)
    expect(decayMemory(later, 1000).strength).toBeLessThan(later.strength)
    expect(recall([{ ...memory, strength: 0.149 }])).toBeUndefined()
    expect(recall([{ ...memory, strength: 0.15 }])).toBeDefined()
    expect(recall([{ ...memory, id: 'less', salience: 0.01 }, memory])?.id).toBe('m1')
  })

  it('정직성과 소문 횟수로 왜곡 확률 결정', () => {
    expect(distortionProbability(100, 0)).toBe(0)
    expect(distortionProbability(0, 0)).toBe(0.45)
    expect(distortionProbability(0, 10)).toBe(0.85)
    const rumor = passGossip(memory, 'npc_noah', () => 0.99)
    expect(rumor.hopCount).toBe(1)
    expect(rumor.source).toBe('GOSSIP')
    expect(rumor.distortionFlags).toHaveLength(0)
    expect(memory.hopCount).toBe(0)
  })

  it('왜곡은 한 번에 한 속성만 바꾸고 제삼자 전가는 호감도에 의존', () => {
    const gossip = (n: number, speaker = 'npc_noah') => {
      const rolls = [0, n, 0.99]
      return passGossip(memory, speaker, () => rolls.shift() ?? 0)
    }
    expect(Math.abs(gossip(0).timestampMin - 740)).toBe(30)
    expect(gossip(0.4).locationId).not.toBe(memory.locationId)
    const blame = gossip(0.99)
    expect(blame.distortionFlags).toEqual(['BLAME_SHIFT'])
    expect(blame.subjectNpcId).not.toBe(memory.subjectNpcId)
    expect(blame.subjectNpcId).not.toBe('npc_noah')
    expect(gossip(0.99, 'npc_mara').subjectNpcId).toBe(memory.subjectNpcId)
  })
})
