import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

export default function Modal({
  title,
  close,
  children,
  wide = false,
}: {
  title: string
  close?: () => void
  children: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={wide ? 'wide' : ''}
      onCancel={(e) => {
        e.preventDefault()
        close?.()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close?.()
      }}
    >
      <section>
        <header>
          <h1>{title}</h1>
          {close && (
            <button aria-label="닫기" onClick={close}>
              <X />
            </button>
          )}
        </header>
        {children}
      </section>
    </dialog>
  )
}
