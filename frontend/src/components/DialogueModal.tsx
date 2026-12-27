import { useRef, useState } from 'react'
import { npcById } from '../simulation/npcBible'
import { enhanceDialogue } from '../simulation/dialogueGrammar'
import { question, composure, type Topic, type Game } from '../play'
import Modal from './Modal'

export default function DialogueModal({
  game,
  id,
  close,
  board,
}: {
  game: Game
  id: string
  close: () => void
  board: (s: string) => void
}) {
  const npc = npcById(id)
  const [answer, show] = useState<ReturnType<typeof question>>()
  const [topic, choose] = useState<Topic>()
  const request = useRef(0)
  function ask(t: Topic) {
    const response = question(game, id, t)
    show(response)
    choose(t)
    const current = ++request.current
    const facts = response.statement
      ? [response.statement.text]
      : response.additions.map((a) => a.summary)
    enhanceDialogue(id, response.line, facts)
      .then((line) => {
        if (current === request.current && line) show({ ...response, line })
      })
      .catch(() => {
        /* Keep the offline sentence. */
      })
  }
  return (
    <Modal title={npc.name + ' · ' + npc.job} close={close}>
      <div className="spread">
        <span>평정심 {composure(game, id)}/100</span>
        <meter min={0} max={100} value={composure(game, id)} />
      </div>
      <p className="speech">{answer?.line ?? '무엇을 물어볼까요?'}</p>
      <div className="topics">
        {(
          [
            ['alibi', '행적'],
            ['clue', '소지품'],
            ['gossip', '소문'],
            ['secret', '비밀'],
          ] as const
        ).map(([t, label]) => (
          <button key={t} aria-pressed={topic === t} onClick={() => ask(t)}>
            {label}
          </button>
        ))}
      </div>
      {answer?.statement && (
        <div className="paper">
          <p>증거 보드에 진술을 기록했습니다.</p>
          <button onClick={() => board(answer.statement!.id)}>진술과 증거 비교</button>
        </div>
      )}
      {answer?.additions.map((a) => (
        <p key={a.id} className="clue">
          {a.title} · {a.summary}
        </p>
      ))}
      <div className="end">
        <button onClick={close}>대화 마치기</button>
      </div>
    </Modal>
  )
}
