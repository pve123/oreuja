import { formatDistance, summitTitle, type Trail } from '../lib/data'
import { IS_TOUCH } from '../lib/device'
import { useGame } from '../lib/store'

/** 완등한 뒤 정상을 둘러보는 동안 진행 패널 자리에 두는 패널. 언제든 기념사진을 찍거나 완등 기록을 다시 연다 */
export function SummitPanel({ trail, distance }: { trail: Trail; distance: number }) {
  const takePhoto = useGame((s) => s.takePhoto)
  const openSummit = useGame((s) => s.openSummit)
  const away = Math.round(trail.length - distance)
  return (
    <div className="panel progress summit-panel">
      <div className="progress-main">
        <div>
          <span className="progress-label">해발</span>
          <span className="progress-alt">
            {Math.round(trail.positionAt(distance).y)}
            <small>m</small>
          </span>
        </div>
        <div className="progress-next">
          <span className="progress-label">완등</span>
          <span className="progress-next-name">{summitTitle(trail.data)}</span>
          {away > 0 && <span className="progress-next-dist">정상에서 {formatDistance(away)}</span>}
        </div>
      </div>
      <p className="summit-hint">{IS_TOUCH ? '왼쪽 아래를 밀면 자유롭게 걸어요' : '방향키로 자유롭게 걸어요'}</p>
      <div className="actions">
        <button className="btn primary" onClick={() => takePhoto(trail.length)}>
          기념사진 찍기
        </button>
        <button className="btn" onClick={openSummit}>
          완등 기록
        </button>
      </div>
    </div>
  )
}
