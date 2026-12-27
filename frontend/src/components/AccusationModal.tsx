import { useState } from 'react'
import { NPCS } from '../simulation/npcBible'
import Modal from './Modal'

export default function AccusationModal({
  close,
  confirm,
  count,
}: {
  close: () => void
  confirm: (id: string) => void
  count: number
}) {
  const [id, set] = useState('')
  return (
    <Modal title="범인 고발" close={close}>
      <p>
        고발을 확정하면 사건이 끝납니다.{' '}
        {count < 2 ? '아직 반박할 수 있는 진술이 남았습니다.' : '두 모순을 모두 찾아냈습니다.'}
      </p>
      <div className="suspects">
        {NPCS.map((n) => (
          <button key={n.id} aria-pressed={id === n.id} onClick={() => set(n.id)}>
            {n.name} <small>{n.job}</small>
          </button>
        ))}
      </div>
      <div className="end">
        <button onClick={close}>계속 조사</button>
        <button className="primary" disabled={!id} onClick={() => confirm(id)}>
          고발 확정
        </button>
      </div>
    </Modal>
  )
}
