import { useMemo } from 'react'
import type { Trail } from '../lib/data'
import { IS_TOUCH } from '../lib/device'
import { useGame } from '../lib/store'
import { useWakeLock } from '../lib/wakeLock'
import { ArrivalTitle } from './ArrivalTitle'
import { CoursePanel } from './CoursePanel'
import { EmoteDial } from './EmoteDial'
import { JoinToast } from './JoinToast'
import { MiniMap } from './MiniMap'
import { JumpButton, RunButton, WalkButton } from './MoveButtons'
import { PeopleButton } from './PeopleSheet'
import { ProgressPanel } from './ProgressPanel'
import { ReplacedModal } from './ReplacedModal'
import { RoamNotice } from './RoamNotice'
import { AvatarPanel, HelpPanel } from './SidePanels'
import { SummitPanel } from './SummitPanel'
import { TogetherPanel } from './TogetherPanel'
import { TouchControls, TouchGuide } from './TouchControls'
import { useCourseFold } from './useFold'
import { useKeyboard } from './useKeyboard'

export function Hud({ trail, trails }: { trail: Trail; trails: Trail[] }) {
  useKeyboard()
  // 베이스캠프에 다녀와도 작은 창에서 고른 접기 상태가 남도록 걷기 화면 밖(여기)에 둔다
  const [courseFolded, toggleCourse] = useCourseFold()
  const distance = useGame((s) => s.distance)
  const mode = useGame((s) => s.mode)
  const controlMode = useGame((s) => s.controlMode)
  const finished = useGame((s) => s.finishedAt !== null)
  const sections = useMemo(() => trail.sections(), [trail])
  // 폰에서 걷는 동안은 화면이 꺼지지 않게 한다
  useWakeLock(IS_TOUCH && mode === 'hiking')

  if (mode !== 'hiking') return null

  // 지금 걷는 구간. 다 지나왔으면 -1
  const current = sections.findIndex((s) => distance < s.end)
  const next = sections[current === -1 ? sections.length - 1 : current]

  return (
    <>
      {/* 위쪽 패널들: 왼쪽은 코스, 오른쪽은 캐릭터와 도움말. 좁은 화면에서는 위아래로 쌓인다 */}
      <div className="hud-top">
        <CoursePanel trail={trail} sections={sections} current={current} folded={courseFolded} onToggleFold={toggleCourse} />
        <div className="side-stack">
          <AvatarPanel />
          <HelpPanel />
        </div>
        {finished ? <SummitPanel trail={trail} distance={distance} /> : <ProgressPanel trail={trail} distance={distance} next={next} />}
      </div>

      <ArrivalTitle trail={trail} />
      <RoamNotice />
      <JoinToast trail={trail} />
      <MiniMap trail={trail} trails={trails} />
      <TogetherPanel trail={trail} />
      <PeopleButton trail={trail} />
      <ReplacedModal />
      {/* 터치 화면: 왼쪽 아래 조이스틱으로 걷고 오른쪽 아래 버튼으로 뛴다. 마우스 기기에서는 CSS 가 숨긴다 */}
      {/* 쉬운 조작은 조이스틱 대신 큰 「걷기」 버튼 하나로 등산로를 따라 걷는다. 완등한 뒤에는 따라갈 길이 끝나서 조이스틱으로 바꾼다 */}
      {controlMode === 'free' || finished ? (
        <TouchControls />
      ) : (
        <>
          <WalkButton />
          <RunButton />
        </>
      )}
      <TouchGuide />
      <EmoteDial />
      <JumpButton />
    </>
  )
}
