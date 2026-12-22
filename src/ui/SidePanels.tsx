import { type ReactNode } from 'react'
import { AVATARS, useAvatarThumbs } from '../lib/avatars'
import { useGame } from '../lib/store'
import { AvatarChips } from './AvatarChips'
import { FoldIcon } from './FoldIcon'
import { OPEN_BY_DEFAULT, useFolded } from './useFold'

/** 오른쪽 위 패널. 머리줄 전체를 눌러 접고 편다 */
function SidePanel({
  name,
  title,
  sub,
  className,
  open,
  children,
}: {
  name: string
  title: string
  sub: ReactNode
  className?: string
  /** 처음에 펼쳐 둘지 (기억이 없을 때) */
  open?: boolean
  children: ReactNode
}) {
  const [folded, toggle] = useFolded(name, !open)
  return (
    <section className={`panel side-panel ${className ?? ''}`}>
      <button className="side-head" aria-expanded={!folded} onClick={toggle}>
        <span className="side-title">{title}</span>
        <span className="side-sub">{sub}</span>
        <FoldIcon />
      </button>
      {!folded && <div className="side-body">{children}</div>}
    </section>
  )
}

/** 캐릭터 고르기. 모습 그림을 누르면 바로 바뀐다 (그림을 만들기 전에는 이름) */
export function AvatarPanel() {
  const avatar = useGame((s) => s.avatar)
  const thumbs = useAvatarThumbs((s) => s.thumbs)
  const current = AVATARS.find((a) => a.kind === avatar)

  return (
    <SidePanel
      name="avatar"
      open={OPEN_BY_DEFAULT}
      title="캐릭터"
      sub={
        <>
          {thumbs[avatar] && <img src={thumbs[avatar]} alt="" className="avatar-mini" />}
          {current?.name}
        </>
      }
    >
      <AvatarChips />
    </SidePanel>
  )
}

/** 키보드 조작 도움말 [누를 키들, 설명, 덧붙임] */
const HELP: [string[], string, string?][] = [
  [['↑'], '앞으로 걷기', '보고 있는 쪽으로 걸어요'],
  [['←', '→'], '몸 돌리기', '↑ 와 같이 누르면 걸으면서 돌아요'],
  [['↓'], '뒤로 물러나기'],
  [['Shift'], '빨리 걷기', '걷는 키와 같이 눌러요'],
  [['Space'], '점프'],
  [['드래그'], '둘러보기', '마우스로 끌면 내 캐릭터 정면도 봐요. 다시 걸으면 등 뒤로 돌아와요'],
  [['휠'], '확대·축소', '마우스 휠을 굴려요'],
  [['1', '~', '7'], '인사하기', '👋 안녕하세요부터 🔥 파이팅까지 일곱 가지가 머리 위에 떠요'],
  [['길 밖'], '자유롭게 걷기', '등산로에서 20m까지 걸어 나갈 수 있어요. 나무와 바위는 돌아서 가요'],
]

/** 오른쪽 위 도움말 패널: 키보드 조작을 한눈에 */
export function HelpPanel() {
  return (
    <SidePanel name="help" title="도움말" sub="키보드 조작" className="help-panel">
      <dl className="help-list">
        {HELP.map(([keys, label, note]) => (
          <div key={label} className="help-row">
            <dt>
              <span className="help-keys">
                {keys.map((k) => (
                  <kbd key={k}>{k}</kbd>
                ))}
              </span>
            </dt>
            <dd>
              {label}
              {note && <small>{note}</small>}
            </dd>
          </div>
        ))}
      </dl>
    </SidePanel>
  )
}
