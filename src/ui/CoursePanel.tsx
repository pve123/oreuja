import { estimateMinutes, formatDistance, formatMinutes, type Section, type Trail } from '../lib/data'
import { useGame } from '../lib/store'
import { FoldIcon } from './FoldIcon'

/** 구간 목록에서 i 번째 구간의 모습: 지나온 구간, 지금 구간, 앞으로 갈 구간 */
function sectionClass(i: number, current: number) {
  if (current === -1 || i < current) return 'done'
  return i === current ? 'now' : ''
}

/** 왼쪽 위 코스 패널: 산·난이도, 코스 이름, 펼치면 거리·오르막·예상 시간과 구간 목록 */
export function CoursePanel({
  trail,
  sections,
  current,
  folded,
  onToggleFold,
}: {
  trail: Trail
  sections: Section[]
  current: number
  folded: boolean
  onToggleFold: () => void
}) {
  const realMinutes = estimateMinutes(trail.data.length, trail.data.elevationGain)
  return (
    <section className="panel course">
      <div className="course-head">
        <div className="eyebrow">
          {trail.data.mountain} · {trail.data.level}
        </div>
        <button className="link-button" title="베이스캠프 열기 (Esc)" onClick={() => useGame.getState().openLobby()}>
          산·코스 바꾸기
        </button>
        <FoldButton label="코스 정보" collapsed={folded} onToggle={onToggleFold} />
      </div>
      <h1>{trail.data.name}</h1>
      {!folded && (
        <>
          <div className="course-meta">
            {trail.data.start} → {trail.data.summit}
          </div>
          <dl className="stats">
            <div>
              <dt>거리</dt>
              <dd>{(trail.data.length / 1000).toFixed(2)}km</dd>
            </div>
            <div>
              <dt>오르막</dt>
              <dd>{trail.data.elevationGain}m</dd>
            </div>
            <div>
              <dt>실제 예상</dt>
              <dd>{formatMinutes(realMinutes)}</dd>
            </div>
          </dl>
          {/* 실제로 걸을 때 구간별 거리와 예상 시간 (코스 예습) */}
          <ol className="sections">
            {sections.map((sec, i) => (
              <li key={sec.to} className={sectionClass(i, current)}>
                <span>{sec.to}</span>
                <span className="sec-meta">
                  {formatDistance(sec.length)} · 약 {formatMinutes(sec.minutes)}
                </span>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  )
}

/** 접기·펼치기 단추 (코스 패널처럼 머리줄에 다른 단추가 있을 때) */
function FoldButton({ label, collapsed, onToggle }: { label: string; collapsed: boolean; onToggle: () => void }) {
  return (
    <button className="fold-button" aria-expanded={!collapsed} aria-label={`${label} ${collapsed ? '펼치기' : '접기'}`} onClick={onToggle}>
      <FoldIcon />
    </button>
  )
}
