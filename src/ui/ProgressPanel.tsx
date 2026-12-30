import { useGame } from '../lib/store'
import { useChallengePace } from './ChallengePace'
import { estimateMinutes, formatDistance, formatMinutes, type Section, type Trail } from '../lib/data'

/** 걷는 동안 보는 패널: 해발 고도와 다음 이정표만 크게, 진행 막대와 남은 거리·시간은 작게 */
export function ProgressPanel({ trail, distance, next }: { trail: Trail; distance: number; next: Section }) {
  const elevation = Math.round(trail.positionAt(distance).y)
  const left = trail.statsBetween(distance, trail.length)
  const leftMinutes = estimateMinutes(left.length, left.gain)
  // 친구 도전 링크로 온 코스를 걷고 있으면 친구 기록과 겨룬다
  const challenge = useGame((s) => (s.challenge?.courseId === trail.data.id ? s.challenge : null))
  const pace = useChallengePace(challenge, distance / trail.length)
  return (
    <div className="panel progress">
      <div className="progress-main">
        <div>
          <span className="progress-label">해발</span>
          <span className="progress-alt">
            {elevation}
            <small>m</small>
          </span>
        </div>
        <div className="progress-next">
          <span className="progress-label">다음</span>
          <span className="progress-next-name">{next.to}</span>
          <span className="progress-next-dist">{formatDistance(Math.max(0, next.end - distance))}</span>
        </div>
      </div>
      {pace && <p className={pace.ahead ? 'pace' : 'pace behind'}>{pace.text}</p>}
      <div className="bar">
        <div className="bar-fill" style={{ width: `${(distance / trail.length) * 100}%` }} />
        {trail.data.checkpoints.map((cp) => (
          <i
            key={cp.name}
            className={distance >= cp.distance ? 'tick passed' : 'tick'}
            style={{ left: `${(cp.distance / trail.length) * 100}%` }}
            title={cp.name}
          />
        ))}
        {pace && <i className="tick friend" style={{ left: `${pace.friendAt * 100}%` }} />}
      </div>
      <div className="progress-row">
        <span>정상까지 {formatDistance(left.length)}</span>
        <span>실제로는 약 {formatMinutes(leftMinutes)}</span>
      </div>
    </div>
  )
}
