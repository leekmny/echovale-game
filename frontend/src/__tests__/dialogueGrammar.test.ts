import { expect, it, vi } from 'vitest'
import { dialogueLine, enhanceDialogue, memoryEvidence } from '../simulation/dialogueGrammar'
import { NPCS } from '../simulation/npcBible'
import { generateCase } from '../simulation/mysteryGenerator'

it('모든 주민에게 같은 두 질문을 하고 명부의 이름과 물증을 대조해야 한다', () => {
  for (let seed = 1001; seed <= 1025; seed++) {
    const mystery = generateCase('RELIC_THEFT', seed)
    for (const n of NPCS) {
      const alibi = dialogueLine(n.id, 'alibi', mystery)
      const clothes = dialogueLine(n.id, 'clue', mystery)
      expect(alibi).toMatch(/반달무늬|세모무늬/)
      expect(clothes).toMatch(/황동 가루|검은 기름|푸른 잉크/)
      expect(clothes).not.toMatch(/기름’?(?:라|예요|였|가 |는 )|(?:가루|잉크)’?(?:이라|이에요|이었|이 |은 )/)
    }
  }
})

it('주민 8명의 말투와 네 질문을 한국어로 지원하고 자백 전 비밀을 감춘다', () => {
  const mystery = generateCase('POISONED_WELL', 2002)
  const lines = new Set<string>()
  for (const n of NPCS) {
    for (const topic of ['alibi','clue','secret','gossip'] as const) {
      const line = dialogueLine(n.id, topic, mystery)
      expect(line).toMatch(/[가-힣]/)
      expect(line).not.toMatch(/undefined|null|npc_/)
      if (topic === 'secret') lines.add(line)
    }
  }
  expect(lines.size).toBe(8)
  expect(dialogueLine(mystery.culpritId, 'secret', mystery, 10)).toContain(mystery.motive)
})

it('회상 가능한 원본 목격과 사실이 유지된 소문만 증거화', () => {
  const witness = generateCase('FORGED_DEED', 3003).witnesses[0]
  expect(memoryEvidence(witness)?.factKey).toBe(witness.factKey)
  expect(memoryEvidence({ ...witness, distortionFlags:['BLAME_SHIFT'] })).toBeNull()
  expect(memoryEvidence({ ...witness, strength:0.1 })).toBeNull()
})

it('프록시 오류와 사실이 빠진 답변을 오프라인 대사로 복구', async () => {
  const fallback = '저는 광장에 있었어요.'
  const fake = vi.fn().mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(Response.json({ provider:'ollama', text:'딴 얘기' }))
    .mockResolvedValueOnce(Response.json({ provider:'ollama', text:'광장에 있었어요. 정말이에요.' }))
  vi.stubGlobal('fetch', fake)
  try {
    expect(await enhanceDialogue('npc_mara', fallback, ['광장'])).toBe(fallback)
    expect(await enhanceDialogue('npc_mara', fallback, ['광장'])).toBe(fallback)
    expect(await enhanceDialogue('npc_mara', fallback, ['광장'])).toBe('광장에 있었어요. 정말이에요.')
  } finally {
    vi.unstubAllGlobals()
  }
})
