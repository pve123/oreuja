import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Mountain } from '../lib/mountains'
import { progressOf, stampsOf, type Stamp } from '../lib/stamps'
import { useGame } from '../lib/store'

/** 베이스캠프의 도장판 버튼. 모은 도장 수를 보여 주고, 누르면 도장판이 열린다. 산을 누르면 그 산을 골라 준다 */
export function StampBookButton({ mountains, onPick }: { mountains: Mountain[]; onPick: (m: Mountain) => void }) {
  const [open, setOpen] = useState(false)
  const records = useGame((s) => s.records)
  const stamps = useMemo(() => stampsOf(records, mountains), [records, mountains])
  const { count, total } = progressOf(stamps)
  return (
    <>
      <button className="stamp-open" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        도장판{' '}
        <b>
          {count}/{total}
        </b>
      </button>
      {/* 베이스캠프 창 안에 두면 그 창 크기에 갇혀서 화면 맨 위에 따로 띄운다 */}
      {open &&
        createPortal(
          <StampBook
            stamps={stamps}
            onClose={() => setOpen(false)}
            onPick={(m) => {
              setOpen(false)
              onPick(m)
            }}
          />,
          document.body,
        )}
    </>
  )
}

function StampBook({ stamps, onClose, onPick }: { stamps: Stamp[]; onClose: () => void; onPick: (m: Mountain) => void }) {
  const { count, total, rank, next } = progressOf(stamps)

  // Esc 와 Enter 가 뒤에 있는 베이스캠프(닫기, 출발)까지 가지 않게 먼저 받는다
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' && e.key !== 'Enter') return
      e.stopPropagation()
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', down, true)
    return () => window.removeEventListener('keydown', down, true)
  }, [onClose])

  return (
    <div className="sheet-backdrop stamp-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="panel sheet stamp-book" role="dialog" aria-modal="true" aria-labelledby="stamp-title">
        <div className="sheet-head">
          <h2 id="stamp-title">완등 도장판</h2>
          <button className="sheet-close" aria-label="닫기" autoFocus onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="stamp-rank">
          <b>{rank}</b>
          <span>
            {count}/{total} 코스
          </span>
        </div>
        <div className="bar">
          <div className="bar-fill" style={{ width: `${(count / total) * 100}%` }} />
        </div>
        <p className="stamp-next">{next ? `${next.left}코스 더 오르면 「${next.name}」 칭호를 받아요` : '모든 코스를 완등했어요!'}</p>
        <div className="stamp-grid">
          {stamps.map((s) => (
            <StampTile key={s.mountain.id} stamp={s} onPick={() => onPick(s.mountain)} />
          ))}
        </div>
      </div>
    </div>
  )
}

/** 산 하나의 도장. 한 코스라도 오르면 찍히고, 모든 코스를 오르면 금빛이 된다. 아래 점은 코스 수다 */
function StampTile({ stamp: { mountain, done }, onPick }: { stamp: Stamp; onPick: () => void }) {
  const state = done === 0 ? 'empty' : done === mountain.courses ? 'gold' : 'inked'
  return (
    <button className={`stamp ${state}`} aria-label={`${mountain.name}, 코스 ${mountain.courses}개 중 ${done}개 완등`} onClick={onPick}>
      <svg viewBox="0 0 80 80" aria-hidden>
        <circle cx="40" cy="40" r="36" />
        <path d="M14 54 L32 27 L41 40 L49 24 L66 54 Z" />
        {done > 0 && (
          <text x="40" y="67" textAnchor="middle">
            {mountain.elevation}m
          </text>
        )}
      </svg>
      <span className="stamp-name">{mountain.name}</span>
      <span className="stamp-dots" aria-hidden>
        {Array.from({ length: mountain.courses }, (_, i) => (
          <i key={i} className={i < done ? 'on' : ''} />
        ))}
      </span>
    </button>
  )
}
