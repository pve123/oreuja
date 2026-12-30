import { input, useGame } from '../lib/store'

/**
 * 쉬운 조작의 「걷기」 버튼. 한 번 누르면 등산로를 따라 저절로 걷고, 다시 누르면 멈춘다 (src/scene/World.tsx).
 * 어르신·아이도 누를 수 있게 크게 두고 지금 상태를 글자로 보여 준다
 */
export function WalkButton() {
  const autoWalk = useGame((s) => s.autoWalk)
  const setAutoWalk = useGame((s) => s.setAutoWalk)
  return (
    <button className={autoWalk ? 'walk-button on' : 'walk-button'} aria-pressed={autoWalk} onClick={() => setAutoWalk(!autoWalk)}>
      <svg className="walk-icon" viewBox="0 0 24 24" aria-hidden>
        {autoWalk ? <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" /> : <path d="M8 4.5v15l12-7.5z" fill="currentColor" />}
      </svg>
      <span>{autoWalk ? '멈추기' : '걷기'}</span>
    </button>
  )
}

/** 쉬운 조작의 「달리기」 버튼. 멈춰 있을 때 눌러도 바로 달리고, 다시 누르면 걷는다 */
export function RunButton() {
  const autoRun = useGame((s) => s.autoRun)
  const setAutoRun = useGame((s) => s.setAutoRun)
  return (
    <button className={autoRun ? 'run-button on' : 'run-button'} aria-pressed={autoRun} onClick={() => setAutoRun(!autoRun)}>
      달리기
    </button>
  )
}

/** 터치 화면용 점프 버튼. 길게 눌러도 브라우저 메뉴가 뜨지 않게 막는다 */
export function JumpButton() {
  return (
    <button
      className="hold-button jump"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        input.jump = true
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      점프
    </button>
  )
}
