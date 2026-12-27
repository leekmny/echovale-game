import { useState } from 'react'
import { NPCS, npcById } from '../simulation/npcBible'
import { composure, evidence, present, zoneName, type Game } from '../play'
import type { EvidenceEdge, Point } from '../types/game'
import Modal from './Modal'

interface Pin extends Point {
  id: string
  type: 'suspect' | 'evidence' | 'statement'
  title: string
  summary: string
}
const WIDTH = 850,
  HEIGHT = 770,
  W = 182,
  H = 77

export default function EvidenceBoardModal({
  game,
  initial,
  close,
  success,
}: {
  game: Game
  initial?: string
  close: () => void
  success: () => void
}) {
  const statements = game.mystery.statements.filter((s) => game.heard.includes(s.id))
  const items = evidence(game)
  const [sid, choose] = useState(initial ?? statements[0]?.id ?? '')
  const [eid, pick] = useState(items[0]?.id ?? '')
  const [person, inspect] = useState('')
  const [feedback, tell] = useState('')
  const [positions, move] = useState(game.positions)
  const [drag, hold] = useState<{ id: string; dx: number; dy: number }>()
  const selected = statements.find((s) => s.id === sid),
    item = items.find((e) => e.id === eid)
  const nodes: Pin[] = [],
    edges: EvidenceEdge[] = []
  function profile(id: string) {
    const npc = npcById(id)
    return [
      items.some((e) => e.kind === 'CLUE' && e.factKey?.startsWith('scene:sole:')) ? npc.sole : zoneName(npc.work),
      items.some((e) => e.kind === 'CLUE' && e.factKey?.startsWith('scene:material:'))
        ? npc.material
        : '진술 ' + statements.filter((s) => s.speakerNpcId === id).length + '/2',
    ].join(' · ')
  }
  NPCS.forEach((npc, i) => {
    const y = 18 + i * 93
    nodes.push({
      id: npc.id,
      type: 'suspect',
      title: npc.name + ' · ' + npc.job,
      summary: profile(npc.id),
      x: 15,
      y,
    })
    for (const s of statements.filter((s) => s.speakerNpcId === npc.id)) {
      nodes.push({
        id: s.id,
        type: 'statement',
        title:
          (s.refuted ? '반박 완료' : '진술') +
          ' · ' +
          npc.name +
          '의 ' +
          (s.topic === 'clue' ? '소지품' : '행적'),
        summary: s.text,
        x: s.topic === 'clue' ? 441 : 228,
        y,
      })
      edges.push({ id: 'said:' + s.id, fromNodeId: npc.id, toNodeId: s.id, relation: 'OWNED_BY' })
    }
  })
  items.forEach((e, i) =>
    nodes.push({
      id: e.id,
      title: e.title,
      summary: e.summary,
      type: 'evidence',
      x: 653,
      y: 18 + i * 103,
    }),
  )
  for (const pair of game.refutations)
    edges.push({
      id: 'proof:' + pair.statement,
      fromNodeId: pair.statement,
      toNodeId: pair.evidence,
      relation: 'CONTRADICTS',
    })
  function pos(id: string) {
    const node = nodes.find((n) => n.id === id)!
    return positions[id] ?? node
  }
  function reset() {
    game.positions = {}
    move({})
  }
  function submit() {
    if (!selected || !item) return
    if (!present(game, sid, eid)) {
      tell('이 증거로는 진술을 반박할 수 없습니다. 같은 사실을 다루는지 확인하세요.')
      return
    }
    const id = selected.speakerNpcId
    const npc = npcById(id)
    tell(
      composure(game, id) <= 10
        ? npc.name + '의 고백 · ' + npc.secret + ' ' + game.mystery.motive
        : '모순을 찾았습니다. ' + npc.name + '의 평정심이 ' + composure(game, id) + '까지 떨어졌습니다.',
    )
    success()
  }
  return (
    <Modal wide title="증거 보드" close={close}>
      <div className="board">
        <div className="scroll">
          <div className="cork" style={{ width: WIDTH, height: HEIGHT }}>
            <svg viewBox={'0 0 ' + WIDTH + ' ' + HEIGHT} aria-hidden="true">
              {edges.map((edge) => {
                const a = pos(edge.fromNodeId),
                  b = pos(edge.toNodeId)
                return (
                  <line
                    key={edge.id}
                    className={edge.relation}
                    x1={a.x + W / 2}
                    y1={a.y + 3}
                    x2={b.x + W / 2}
                    y2={b.y + 3}
                  />
                )
              })}
            </svg>
            {nodes.map((n) => {
              const p = pos(n.id)
              return (
                <button
                  key={n.id}
                  style={{ left: p.x, top: p.y, width: W, height: H }}
                  className={'pin ' + n.type}
                  aria-pressed={sid === n.id || eid === n.id || person === n.id}
                  title={n.summary}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId)
                    hold({ id: n.id, dx: e.clientX - p.x, dy: e.clientY - p.y })
                  }}
                  onPointerMove={(e) => {
                    if (drag?.id !== n.id || !e.currentTarget.hasPointerCapture(e.pointerId)) return
                    const point = {
                      x: Math.max(0, Math.min(WIDTH - W, e.clientX - drag.dx)),
                      y: Math.max(0, Math.min(HEIGHT - H, e.clientY - drag.dy)),
                    }
                    game.positions = { ...game.positions, [n.id]: point }
                    move(game.positions)
                  }}
                  onLostPointerCapture={() => hold(undefined)}
                  onClick={() => {
                    tell('')
                    if (n.type === 'suspect') {
                      inspect(n.id)
                      return
                    }
                    inspect('')
                    if (n.type === 'statement') choose(n.id)
                    else pick(n.id)
                  }}
                >
                  <strong>{n.title}</strong>
                  <span>{n.summary}</span>
                </button>
              )
            })}
          </div>
        </div>
        <div className="compare">
          <div className="spread">
            <b>모순 {game.refutations.length}/2</b>
            <button onClick={reset}>배치 복원</button>
          </div>
          <p>메모를 옮기거나 눌러 보세요. 같은 사실에 대해 말이 다르면 증거를 제시하세요.</p>
          {person && (
            <p className="clue">
              {npcById(person).name} · {profile(person)}
            </p>
          )}
          <label>
            진술
            <select
              disabled={!statements.length}
              value={sid}
              onChange={(e) => {
                choose(e.target.value)
                tell('')
              }}
            >
              {!statements.length && <option value="">주민과 먼저 대화하세요</option>}
              {statements.map((s) => (
                <option value={s.id} key={s.id}>
                  {npcById(s.speakerNpcId).name} · {s.topic === 'alibi' ? '행적' : '소지품'}{' '}
                  {s.refuted ? '(반박 완료)' : ''}
                </option>
              ))}
            </select>
          </label>
          {selected && <p>{selected.text}</p>}
          <label>
            증거
            <select
              disabled={!items.length}
              value={eid}
              onChange={(e) => {
                pick(e.target.value)
                tell('')
              }}
            >
              {!items.length && <option value="">단서나 목격담을 모으세요</option>}
              {items.map((e) => (
                <option value={e.id} key={e.id}>
                  {e.title}
                </option>
              ))}
            </select>
          </label>
          {item && <p className="clue">{item.summary}</p>}
          <button className="primary" onClick={submit} disabled={!item || !selected || selected.refuted}>
            증거 제시
          </button>
          {feedback && (
            <p className="result" role="status">
              {feedback}
            </p>
          )}
        </div>
      </div>
    </Modal>
  )
}
