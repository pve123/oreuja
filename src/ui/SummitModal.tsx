import { useState } from 'react'
import { estimateMinutes, formatDuration, formatMinutes, summitTitle, type Trail } from '../lib/data'
import { useGame } from '../lib/store'
import { PhotoModal } from './PhotoModal'
import { SummitBadge } from './SummitBadge'
import { useShareFile } from './useShareFile'

/** 초를 「1분 5초」나 「40초」처럼 읽기 쉽게 */
function formatSeconds(sec: number) {
  return sec >= 60 ? `${Math.floor(sec / 60)}분 ${sec % 60}초` : `${sec}초`
}

/** 정상 도착 창: 배지, 걸린 시간과 최고 기록, 완등 횟수, 기념사진·둘러보기·다시 오르기 버튼 */
function SummitResult({ trail }: { trail: Trail }) {
  const startedAt = useGame((s) => s.startedAt)
  const finishedAt = useGame((s) => s.finishedAt)
  const records = useGame((s) => s.records)
  const takePhoto = useGame((s) => s.takePhoto)
  const lookAround = useGame((s) => s.lookAround)
  const restart = useGame((s) => s.restart)

  const mine = records.filter((r) => r.trailId === trail.data.id)
  const duration = startedAt && finishedAt ? Math.round((finishedAt - startedAt) / 1000) : 0
  // 방금 저장한 기록(맨 끝)을 뺀 지난 기록 가운데 가장 빠른 것과 비교한다. 첫 완등이면 비교하지 않는다
  const before = mine.slice(0, -1).map((r) => r.durationSec)
  const prevBest = before.length ? Math.min(...before) : null
  const best = Math.min(duration, prevBest ?? duration)
  const faster = prevBest !== null && duration < prevBest ? prevBest - duration : 0

  return (
    <div className="overlay">
      <div className="panel modal summit-modal">
        <div className="modal-brand">오르자</div>
        <div className="badge-wrap">
          <SummitBadge trail={trail} />
        </div>
        <h2>정상 도착!</h2>
        <p className="modal-sub">
          {summitTitle(trail.data)} {trail.data.summitElevation}m 를 완등했어요.
        </p>
        <dl className="stats summit-stats">
          <div>
            <dt>걸린 시간</dt>
            <dd>{formatDuration(duration)}</dd>
          </div>
          <div>
            <dt>최고 기록</dt>
            <dd>{formatDuration(best)}</dd>
          </div>
          <div>
            <dt>실제라면</dt>
            <dd>약 {formatMinutes(estimateMinutes(trail.data.length, trail.data.elevationGain))}</dd>
          </div>
          <div>
            <dt>완등 횟수</dt>
            <dd>{mine.length}회</dd>
          </div>
        </dl>
        {faster > 0 && (
          <p className="summit-best" role="status">
            🎉 새 최고 기록이에요! {formatSeconds(faster)} 빨라졌어요
          </p>
        )}
        <div className="actions">
          <button className="btn primary" onClick={() => takePhoto(trail.length)}>
            기념사진 찍기
          </button>
          <button className="btn" onClick={lookAround}>
            정상 둘러보기
          </button>
        </div>
        {/* 잘못 누르면 출발점으로 돌아가므로 작게 떼어 둔다 */}
        <button className="summit-restart" onClick={restart}>
          출발점부터 다시 오르기
        </button>
      </div>
    </div>
  )
}

/** 정상에서 뜨는 창들: 완등 기록 창, 사진 찍는 순간의 번쩍임, 찍은 기념사진 창 */
export function SummitModal({ trail }: { trail: Trail }) {
  const mode = useGame((s) => s.mode)
  const photo = useGame((s) => s.photo)
  // 사진 파일 이름에 넣을 날짜
  const [now] = useState(() => new Date())
  const photoName = `${trail.data.id}-${now.toISOString().slice(0, 10)}.png`
  const shareFile = useShareFile(mode === 'photoResult' ? photo : null, photoName)

  if (mode === 'photo') return <div className="flash" />
  if (mode === 'photoResult' && photo) return <PhotoModal trail={trail} photo={photo} photoName={photoName} shareFile={shareFile} />
  if (mode === 'summit') return <SummitResult trail={trail} />
  return null
}
