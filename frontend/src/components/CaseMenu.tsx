import { useEffect, useState } from 'react'
import { PRESETS } from '../simulation/mysteryGenerator'
import { slots, loadSlot, saveSlot, type Slot } from '../storage'
import { newGame, type Game } from '../play'
import Modal from './Modal'

export default function CaseMenu({
  game,
  close,
  start,
}: {
  game: Game
  close: () => void
  start: (game: Game) => void
}) {
  const [cases, set] = useState<(Slot | undefined)[]>()
  const [index, choose] = useState(PRESETS.findIndex((p) => p.caseType === game.mystery.caseType))
  const [seed, edit] = useState(String(game.mystery.seed))
  const [message, say] = useState('')
  const [busy, lock] = useState(false)
  const [confirm, ask] = useState('')
  useEffect(() => {
    slots().then(set)
  }, [])
  async function action(id: string, fn: () => void | Promise<void>, protect = false) {
    if (protect && confirm !== id) {
      ask(id)
      say('이 작업은 되돌릴 수 없습니다. 같은 버튼을 한 번 더 누르면 진행됩니다.')
      return
    }
    lock(true)
    ask('')
    say('')
    try {
      await fn()
    } catch (e) {
      say(e instanceof Error ? e.message : '처리할 수 없습니다.')
    } finally {
      lock(false)
    }
  }
  return (
    <Modal title="수사 기록" close={close}>
      <h2>저장 및 이어하기</h2>
      {!cases && <p>기록을 읽는 중…</p>}
      {cases?.map((slot, i) => (
        <div className="slot" key={i}>
          <span>
            {i + 1}.{' '}
            {slot
              ? (PRESETS.find((p) => p.caseType === slot.case_type)?.title ?? '저장 기록') +
                ' · ' +
                slot.seed
              : '빈칸'}
          </span>
          <button
            disabled={busy}
            onClick={() =>
              action(
                'save' + i,
                async () => {
                  const target = await saveSlot(i + 1, game)
                  set(await slots())
                  say(target === 'server' ? '서버에 저장했습니다.' : '브라우저에 저장했습니다.')
                },
                !!slot,
              )
            }
          >
            저장
          </button>
          <button
            disabled={busy || !slot}
            onClick={() => action('load' + i, async () => start(await loadSlot(i + 1)), true)}
          >
            불러오기
          </button>
        </div>
      ))}
      <h2>새 사건</h2>
      <div className="presets">
        {PRESETS.map((p, i) => (
          <button
            aria-pressed={index === i}
            key={p.seed}
            onClick={() => {
              choose(i)
              edit(String(p.seed))
              ask('')
              say('')
            }}
          >
            {p.title} <small>#{p.seed}</small>
          </button>
        ))}
      </div>
      <form
        className="end"
        onSubmit={(e) => {
          e.preventDefault()
          void action('new', () => start(newGame(PRESETS[index].caseType, +seed)), true)
        }}
      >
        <label>
          시드
          <input
            type="number"
            min={0}
            max={2147483647}
            value={seed}
            required
            onChange={(e) => {
              edit(e.target.value)
              ask('')
            }}
          />
        </label>
        <button className="primary" disabled={busy}>
          새 사건 시작
        </button>
      </form>
      {message && (
        <p className="result" role="status">
          {message}
        </p>
      )}
    </Modal>
  )
}
