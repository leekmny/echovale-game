import { it, expect } from 'vitest'
import { newGame, follow, step, present, evidence, question, type Game } from '../play'
import { PRESETS } from '../simulation/mysteryGenerator'

// No teleporting and no access to the identity of the culprit during the search.
function walkTo(game: Game, kind: 'npc' | 'clue', id: string) {
  follow(game, { kind, id })
  for (let frame = 0; frame < 60 * 90; frame++) {
    const event = step(game, 1 / 60)
    if (event) {
      expect(event).toEqual({ kind, id })
      return
    }
  }
  throw new Error(game.mystery.seed + ' · 도달 실패 ' + id)
}

it.each(PRESETS)('$caseType · 25개 시드에서 이동, 수집, 심문, 반박, 자백까지 검증', ({ caseType, seed }) => {
  for (let i = 0; i < 25; i++) {
    const game = newGame(caseType, seed + i)
    game.speed = ([1, 2, 4] as const)[i % 3]
    for (const clue of game.mystery.clues) walkTo(game, 'clue', clue.id)
    for (const resident of game.residents) {
      walkTo(game, 'npc', resident.id)
      question(game, resident.id, 'alibi')
      question(game, resident.id, 'clue')
    }
    const exposed = new Set<string>()
    for (const statement of game.mystery.statements) {
      for (const item of evidence(game)) {
        if (present(game, statement.id, item.id)) exposed.add(statement.speakerNpcId)
      }
    }
    expect(game.refutations).toHaveLength(2)
    expect([...exposed]).toEqual([game.mystery.culpritId])
    const suspect = [...exposed][0]
    walkTo(game, 'npc', suspect)
    expect(question(game, suspect, 'secret').line).toContain(game.mystery.motive)
  }
}, 15_000)
