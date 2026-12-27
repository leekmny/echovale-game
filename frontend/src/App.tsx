import { useEffect, useReducer, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { AudioSynth } from './engine/audioSynth'
import { zoneAt } from './engine/mapData'
import { npcById } from './simulation/npcBible'
import { PRESETS } from './simulation/mysteryGenerator'
import {
  clock,
  distance,
  follow,
  newGame,
  tile,
  zoneName,
  type Event,
  type Game,
  type Speed,
} from './play'
import GameCanvas from './components/GameCanvas'
import HudOverlay, { type Action } from './components/HudOverlay'
import Modal from './components/Modal'
import DialogueModal from './components/DialogueModal'
import EvidenceBoardModal from './components/EvidenceBoardModal'
import AccusationModal from './components/AccusationModal'
import CaseSummaryModal from './components/CaseSummaryModal'
import CaseMenu from './components/CaseMenu'

type Overlay = { kind: Action | 'talk' | 'found' | 'summary'; id?: string } | null
const bindings: Record<string, Action> = {
  e: 'npc',
  f: 'clue',
  tab: 'board',
  g: 'accuse',
  m: 'sound',
  escape: 'menu',
}

export default function App() {
  const [game, setGame] = useState(() => newGame())
  const [, refresh] = useReducer((n) => n + 1, 0)
  const [overlay, open] = useState<Overlay>(null)
  const [notice, tell] = useState('')
  const [audio] = useState(() => new AudioSynth())
  const [enabled, sound] = useState(false)
  const m = game.mystery
  function close() {
    open(null)
  }
  function start(g: Game) {
    setGame(g)
    close()
    tell('')
  }
  function next() {
    const p = PRESETS[(PRESETS.findIndex((p) => p.caseType === m.caseType) + 1) % PRESETS.length]
    start(newGame(p.caseType, p.seed))
  }
  function speed(s: Speed) {
    game.speed = s
    refresh()
  }
  function act(kind: Action) {
    if (kind === 'sound') {
      try {
        audio.setEnabled(!enabled)
        sound(!enabled)
      } catch {
        tell('이 브라우저에서는 소리를 켤 수 없습니다.')
      }
      return
    }
    open({ kind })
  }
  function arrive(event: Event) {
    if (event.kind === 'blocked') {
      tell('길이 막혀 있습니다. 가까운 지점을 눌러 보세요.')
      return
    }
    if (event.kind === 'npc') open({ kind: 'talk', id: event.id })
    else {
      audio.play('clue')
      open({ kind: 'found', id: event.id })
    }
  }
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => tell(''), 3000)
    return () => clearTimeout(timer)
  }, [notice])
  useEffect(() => () => audio.dispose(), [audio])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || overlay || e.repeat) return
      const press = e.key.toLowerCase()
      if (press in bindings) {
        e.preventDefault()
        act(bindings[press])
        return
      }
      if (press === ' ') {
        e.preventDefault()
        speed(game.speed ? 0 : 1)
      }
      if (['1', '2', '3'].includes(press)) speed(([1, 2, 4] as const)[Number(press) - 1])
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const scene = overlay?.kind
  const clue = scene === 'found' ? m.clues.find((c) => c.id === overlay?.id) : undefined
  return (
    <main>
      <GameCanvas
        game={game}
        suspended={!!overlay}
        synth={enabled ? audio : null}
        update={refresh}
        arrive={arrive}
      />
      <HudOverlay
        game={game}
        speed={speed}
        active={enabled}
        act={act}
        update={refresh}
        notice={notice}
      />
      {scene === 'case' && (
        <Modal title={m.title} close={close}>
          <p>{m.summary}</p>
          <p>
            수사 시작 전날 {clock(m.startMin)} ~ {clock(m.endMin)} · {zoneName(m.locationId)}
          </p>
          <p>
            파란 빛을 따라 물증을 찾고, 주민에게 행적과 소지품을 물어보세요. 증거 보드에서 진술 두 개를
            반박하면 숨겨진 사연을 들을 수 있습니다.
          </p>
          <p>방향키나 지도를 눌러 이동하세요. 대화와 조사 목록에서 대상을 고르면 자동으로 찾아갑니다.</p>
          <div className="end">
            <button onClick={() => act('menu')}>수사 기록</button>
            <button className="primary" onClick={close}>
              계속 조사
            </button>
          </div>
        </Modal>
      )}
      {scene === 'clue' && (
        <Modal title="조사할 곳" close={close}>
          <p>{m.summary}</p>
          {game.collected.length === m.clues.length ? (
            <p>현장 단서를 모두 모았습니다.</p>
          ) : (
            <p>장소를 고르면 현장으로 이동해 단서를 조사합니다.</p>
          )}
          {m.clues
            .filter((c) => !game.collected.includes(c.id))
            .sort((a, b) => distance(a, game.player) - distance(b, game.player))
            .map((c) => (
              <button
                className="route"
                key={c.id}
                onClick={() => {
                  follow(game, { kind: 'clue', id: c.id })
                  close()
                }}
              >
                <strong>{zoneName(c.locationId)}</strong>
                <small>
                  ({c.x}, {c.y})
                </small>
                <ChevronRight />
              </button>
            ))}
          {game.collected.length === m.clues.length && (
            <button onClick={() => act('board')}>증거 보드</button>
          )}
        </Modal>
      )}
      {scene === 'npc' && (
        <Modal title="대화할 주민" close={close}>
          <p>대상을 고르면 현재 위치를 따라가 대화를 시작합니다.</p>
          {game.residents.map((r) => {
            const npc = npcById(r.id)
            const count = m.statements.filter(
              (s) => s.speakerNpcId === npc.id && game.heard.includes(s.id),
            ).length
            return (
              <button
                className="route"
                key={npc.id}
                onClick={() => {
                  follow(game, { kind: 'npc', id: npc.id })
                  close()
                }}
              >
                <strong>
                  {npc.name} <small>{npc.job}</small>
                </strong>
                <span>{zoneName(zoneAt(tile(r)))}</span>
                <small>{count}/2</small>
                <ChevronRight />
              </button>
            )
          })}
        </Modal>
      )}
      {clue && (
        <Modal title="단서 발견" close={close}>
          <h2 className="clue">{clue.title}</h2>
          <p>{clue.summary}</p>
          <small>
            {zoneName(clue.locationId)} · 현장 단서 {game.collected.length}/4
          </small>
          <div className="end">
            <button onClick={() => act('board')}>증거 보드</button>
            <button className="primary" onClick={close}>
              계속 조사
            </button>
          </div>
        </Modal>
      )}
      {scene === 'talk' && (
        <DialogueModal
          game={game}
          id={overlay!.id!}
          close={close}
          board={(id) => open({ kind: 'board', id })}
        />
      )}
      {scene === 'board' && (
        <EvidenceBoardModal
          game={game}
          close={close}
          initial={overlay?.id}
          success={() => {
            audio.play('contradiction')
            refresh()
          }}
        />
      )}
      {scene === 'accuse' && (
        <AccusationModal
          close={close}
          count={game.refutations.length}
          confirm={(id) => open({ kind: 'summary', id })}
        />
      )}
      {scene === 'summary' && (
        <CaseSummaryModal
          game={game}
          accused={overlay!.id!}
          again={() => start(newGame(m.caseType, m.seed))}
          next={next}
        />
      )}
      {scene === 'menu' && <CaseMenu game={game} start={start} close={close} />}
    </main>
  )
}
