import { useEffect, useState } from 'react'
import { estimateMinutes, formatDistance, formatMinutes, type Trail } from '../lib/data'
import { LANDMARK_ICON, landmarkKind } from '../lib/landmarks'
import { useGame } from '../lib/store'

/** 도착 연출이 떠 있는 시간(ms). CSS 의 arrival 애니메이션 길이와 같게 */
const ARRIVAL_MS = 4800

/**
 * 이정표에 처음 닿으면 오픈월드 게임의 지역 진입 연출처럼 화면 위쪽 가운데에 이름을 크게 띄웠다가 걷어 낸다.
 * 상자 없이 글씨만 띄워 풍경을 가리지 않는다
 */
export function ArrivalTitle({ trail }: { trail: Trail }) {
  const arrival = useGame((s) => s.arrival)
  // 시간이 지나 숨긴 알림의 at. 새 도착(at 이 다름)은 바로 보인다
  const [hiddenAt, setHiddenAt] = useState<number | null>(null)

  useEffect(() => {
    if (!arrival) return
    const t = setTimeout(() => setHiddenAt(arrival.at), ARRIVAL_MS)
    return () => clearTimeout(t)
  }, [arrival])

  if (!arrival || hiddenAt === arrival.at) return null
  const cp = trail.data.checkpoints[arrival.index]
  const left = trail.statsBetween(cp.distance, trail.length)
  const total = trail.data.checkpoints.length
  return (
    <div className="arrival" key={arrival.at} role="status" aria-label={`${cp.name} 도착`}>
      <div className="arrival-eyebrow">
        이정표 {arrival.index + 1} / {total} · 해발 {Math.round(trail.positionAt(cp.distance).y)}m
      </div>
      <div className="arrival-title">
        <span className="arrival-icon" aria-hidden>
          {LANDMARK_ICON[landmarkKind(cp.name)]}
        </span>
        {cp.name}
      </div>
      {cp.note && <div className="arrival-note">{cp.note}</div>}
      <div className="arrival-meta">
        정상까지 {formatDistance(left.length)} · 실제로는 약 {formatMinutes(estimateMinutes(left.length, left.gain))}
      </div>
    </div>
  )
}
