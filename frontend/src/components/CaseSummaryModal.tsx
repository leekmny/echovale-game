import { useEffect, useRef, useState } from 'react'
import { complete } from '../storage'
import { npcById } from '../simulation/npcBible'
import { clock, type Game } from '../play'
import Modal from './Modal'

export default function CaseSummaryModal({
  game,
  accused,
  again,
  next,
}: {
  game: Game
  accused: string
  again: () => void
  next: () => void
}) {
  const [result, set] = useState<Awaited<ReturnType<typeof complete>>>()
  const started = useRef(false)
  useEffect(() => {
    if (started.current) return
    started.current = true
    complete(game, accused).then(set)
  }, [accused, game])
  const m = game.mystery,
    solved = m.culpritId === accused
  return (
    <Modal title={solved ? '사건 해결' : '잘못된 고발'}>
      <h2 className={solved ? 'solved' : 'wrong'}>
        {m.title} · {result ? result.score + '점' : '정산 중…'}
      </h2>
      <p>
        지목한 주민은 {npcById(accused).name}입니다. 범인은 {npcById(m.culpritId).name}입니다.
      </p>
      <p>{m.motive}</p>
      <div className="paper">
        <p>
          현장 단서 {game.collected.length}/4 · 모순 {game.refutations.length}/2
        </p>
        <p>
          조사 시간 {Math.floor(game.elapsed / 60)}분 {Math.floor(game.elapsed % 60)}초 · 사건 시각{' '}
          {clock(m.startMin)}
        </p>
        {result && (
          <small>
            {result.provider === 'server'
              ? '서버에 기록했습니다.'
              : result.provider === 'browser'
                ? '브라우저에 기록했습니다.'
                : '저장 공간이 부족해 결과를 기록하지 못했습니다.'}
          </small>
        )}
      </div>
      <div className="end">
        <button onClick={again}>다시 도전</button>
        <button className="primary" onClick={next}>
          다음 사건
        </button>
      </div>
    </Modal>
  )
}
