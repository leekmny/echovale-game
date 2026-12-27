import type { NpcActionType, PersonalityVector } from '../types/game'

interface Context {
  isAtScheduledZone: boolean
  nearbyNpcBonus: number
  recentChatCooldown: number
  nearbyAnomalyPresent: boolean
  isCulprit: boolean
  evidenceExposureRisk: number
  fatigue: number
  hasSuspicionMemory: boolean
  targetAffinity: number
}

type Scores = Record<NpcActionType, number>
const unit = (x: number) => Math.max(0, Math.min(1, x))

export function utilities(p: PersonalityVector, c: Context): Scores {
  return {
    FOLLOW_SCHEDULE: 0.55 + 0.25 * Number(!c.isAtScheduledZone),
    SOCIALIZE: p.sociability / 100 * 0.7 * unit(c.nearbyNpcBonus) * (1 - unit(c.recentChatCooldown)),
    INVESTIGATE_CLUE: p.curiosity / 100 * 0.85 * Number(c.nearbyAnomalyPresent),
    HIDE_EVIDENCE: c.isCulprit ? p.caution / 100 * 0.9 * unit(c.evidenceExposureRisk) : 0,
    REST: unit((c.fatigue - 60) / 40) * 0.95,
    CONFRONT: c.hasSuspicionMemory && c.targetAffinity < -20 ? 0.75 : 0,
  }
}

export function chooseAction(scores: Scores): NpcActionType {
  return (Object.keys(scores) as NpcActionType[]).reduce((a, b) => scores[a] >= scores[b] ? a : b)
}
