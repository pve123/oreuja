import { useState } from 'react'
import { estimateMinutes, formatDuration, formatMinutes, summitTitle, type Trail } from '../lib/data'
import { shareChallenge } from '../lib/invite'
import type { Mountain } from '../lib/mountains'
import { climbedCourses, progressOf, stampsOf } from '../lib/stamps'
import { useGame, type ClimbRecord } from '../lib/store'
import { WEATHER_STAMPS, weatherStampCount, weatherStampKinds } from '../lib/weather-stamps'
import { weeklyCount } from '../lib/weekly'
import { LinkButton } from './LinkButton'
import { NextCourseCard } from './NextCourseCard'
import { PhotoModal } from './PhotoModal'
import { StampArt } from './StampArt'

/** 정상에 닿은 지 이 시간(ms) 안에 뜬 창만 도장을 찍는 연출을 한다. 둘러보다 다시 연 창은 찍힌 채로 보여 준다 */
const FRESH_MS = 3000

/** 초를 「1분 5초」나 「40초」처럼 읽기 쉽게 */
function formatSeconds(sec: number) {
  return sec >= 60 ? `${Math.floor(sec / 60)}분 ${sec % 60}초` : `${sec}초`
}

/** 친구 기록과 견준 결과. behind 는 친구보다 늦은 초 (0 은 비김, 음수는 이김) */
function challengeNews(behind: number) {
  if (behind === 0) return '🏁 친구와 똑같은 기록이에요!'
  return behind < 0 ? `🏁 친구보다 ${formatSeconds(-behind)} 빨랐어요!` : `🏁 친구가 ${formatSeconds(behind)} 빨라요`
}

type SummitProps = { trail: Trail; mountains: Mountain[]; mountain: Mountain }

/** 이 코스를 처음 완등했으면 새로 받은 도장을 알리는 말. 칭호가 올랐으면 칭호를 알린다. 전에 오른 코스면 null */
function stampNews(records: ClimbRecord[], mountains: Mountain[], mountain: Mountain) {
  const before = records.slice(0, -1)
  if (climbedCourses(before).size === climbedCourses(records).size) return null
  const now = progressOf(stampsOf(records, mountains))
  if (now.rank !== progressOf(stampsOf(before, mountains)).rank) return `「${now.rank}」 칭호를 받았어요! 도장 ${now.count}/${now.total}`
  if (stampsOf(records, [mountain])[0].done === mountain.courses) return `${mountain.name}의 모든 코스를 올라 금빛 도장을 받았어요!`
  return `${mountain.name} 도장을 받았어요!${now.next ? ` 「${now.next.name}」까지 ${now.next.left}코스` : ''}`
}

/** 정상 도착 창: 찍히는 도장과 걸린 시간을 크게, 나머지 기록은 한 줄로 작게. 새 도장 소식, 다음 코스, 기념사진·둘러보기·다시 오르기 버튼 */
function SummitResult({ trail, mountains, mountain }: SummitProps) {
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

  const friendSec = useGame((s) => (s.challenge?.courseId === trail.data.id ? s.challenge.sec : null))
  const behind = friendSec === null ? null : duration - friendSec

  // 못 이겼으면 「다시 도전하기」가 다시 오르기를 대신한다
  const retry = behind !== null && behind >= 0

  const news = stampNews(records, mountains, mountain)
  const gold = stampsOf(records, [mountain])[0].done === mountain.courses
  // 이번 주의 산으로 올랐는지, 이 주에 처음 받은 한정 도장인지
  const last = records[records.length - 1]
  const weekly = last?.weekly !== undefined
  const newWeekly = weekly && weeklyCount(records) > weeklyCount(records.slice(0, -1))
  // 그날 날씨 그대로 올라 받은 도장. 처음 받는 날씨면 알려 준다
  const weather = WEATHER_STAMPS.find((w) => w.kind === last?.weather)
  const newWeather = weather && weatherStampCount(records, weather.kind) === 1
  const [fresh] = useState(() => finishedAt !== null && Date.now() - finishedAt < FRESH_MS)

  return (
    <div className="overlay">
      <div className="panel modal summit-modal">
        <div className={fresh ? 'summit-stamp fresh' : 'summit-stamp'}>
          <StampArt art={mountain.id} caption={`${Math.round(trail.data.summitElevation)}m`} gold={gold} label={`${mountain.name} 완등 도장`} />
          {weekly && <span className="stamp-star">★ 이번 주</span>}
          {weather && <span className="stamp-star stamp-weather">{weather.name}</span>}
        </div>
        <div className="summit-body">
          <h2>{summitTitle(trail.data)} 완등!</h2>
          <p className="summit-time">{formatDuration(duration)}</p>
          <p className="modal-sub">
            {mine.length > 1 && `${mine.length}번째 완등 · 최고 ${formatDuration(best)} · `}실제로는 약 {formatMinutes(estimateMinutes(trail.data.length, trail.data.elevationGain))}
          </p>
          {behind !== null && (
            <p className="summit-best" role="status">
              {challengeNews(behind)}
              {/* 돌계단에서는 걸음이 느려지는데 떠 있는 동안은 느려지지 않는다 (src/scene/player/movement.ts) */}
              {retry && <small>돌계단에서 점프하면 더 빨라요</small>}
            </p>
          )}
          {faster > 0 && (
            <p className="summit-best" role="status">
              🎉 새 최고 기록이에요! {formatSeconds(faster)} 빨라졌어요
            </p>
          )}
          {newWeekly && (
            <p className="summit-best" role="status">
              ★ 이번 주의 산 한정 도장을 받았어요!
            </p>
          )}
          {newWeather && (
            <p className="summit-best" role="status">
              {weather.name} 날씨 도장을 받았어요! 날씨 도장 {weatherStampKinds(records)}/{WEATHER_STAMPS.length}
            </p>
          )}
          {news && (
            <p className="summit-best" role="status">
              {news}
            </p>
          )}
          <div className="actions">
            <button className="btn primary" onClick={() => takePhoto(trail.length)}>
              기념사진 찍기
            </button>
            <button className="btn" onClick={lookAround}>
              정상 둘러보기
            </button>
            {/* 친구를 못 이겼으면 다시 도전, 아니면 내 최고 기록으로 도전장을 보낸다 */}
            {retry ? (
              <button className="btn summit-challenge" onClick={restart}>
                🏁 다시 도전하기
              </button>
            ) : (
              <LinkButton label="🏁 친구에게 도전장 보내기" className="btn summit-challenge" send={() => shareChallenge(trail.data, Math.max(1, best))} />
            )}
          </div>
        <NextCourseCard mountains={mountains} here={mountain} />
        {/* 잘못 누르면 출발점으로 돌아가므로 작게 떼어 둔다 */}
        {!retry && (
          <button className="summit-restart" onClick={restart}>
            출발점부터 다시 오르기
          </button>
        )}
        </div>
      </div>
    </div>
  )
}

/** 정상에서 뜨는 창들: 완등 기록 창, 사진 찍는 순간의 번쩍임, 찍은 기념사진 창 */
export function SummitModal(props: SummitProps) {
  const { trail } = props
  const mode = useGame((s) => s.mode)
  const photo = useGame((s) => s.photo)
  // 사진 파일 이름에 넣을 날짜
  const [now] = useState(() => new Date())
  const photoName = `${trail.data.id}-${now.toISOString().slice(0, 10)}.png`

  if (mode === 'photo') return <div className="flash" />
  if (mode === 'photoResult' && photo) return <PhotoModal trail={trail} photo={photo} photoName={photoName} />
  if (mode === 'summit') return <SummitResult {...props} />
  return null
}
