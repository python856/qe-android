import type { ReactNode } from 'react'

export default function Sheet({
  open,
  title,
  sub,
  onClose,
  children,
}: {
  open: boolean
  title: string
  sub?: string
  onClose: () => void
  children: ReactNode
}) {
  return (
    <>
      <div className={`sheet-backdrop${open ? ' open' : ''}`} onClick={onClose} />
      <div className={`sheet${open ? ' open' : ''}`} role="dialog" aria-hidden={!open}>
        <div className="grabber" />
        <div className="sheet-head">
          <div className="grow">
            <h2>{title}</h2>
            {sub && <div className="sub">{sub}</div>}
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Закрыть">
            ✕
          </button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </>
  )
}
