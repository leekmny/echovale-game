import type { EvidenceNode, StatementRecord } from '../types/game'

export function contradicts(s: StatementRecord, e: Pick<EvidenceNode, 'factKey' | 'factValue'>) {
  return Boolean(e.factKey && e.factKey === s.factKey &&
    typeof e.factValue === 'string' && e.factValue !== s.claimedValue)
}

export function presentEvidence(
  statement: StatementRecord, evidence: EvidenceNode, composure: number, contradictionsFound: number,
) {
  const success = !statement.refuted && contradicts(statement, evidence)
  const next = success ? Math.max(0, composure - 45) : composure
  return {
    success, composure: next,
    contradictionsFound: contradictionsFound + Number(success),
    confessionUnlocked: next <= 10,
    statement: success ? { ...statement, refuted: true } : statement,
  }
}

export function calculateScore(solved: boolean, clues: number, contradictions: number, elapsedSec: number) {
  if (!solved) return 0
  return Math.max(0, 600 + 50 * Math.min(clues, 4) + 110 * Math.min(contradictions, 2) - Math.floor(elapsedSec / 4))
}
