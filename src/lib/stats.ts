import { inject, pageview } from '@vercel/analytics'
import { mountainOf } from './mountains'
import { readStored, removeStored, writeStored } from './storage'
import { beats, useGame } from './store'

/**
 * 방문 통계 (Vercel Web Analytics). 앱이 한 주소에서 돌아가므로 출발·완등 같은 일을 화면 이름으로 바꿔 센다.
 * 이름·닉네임·위치·기록은 보내지 않는다. 무엇을 세는지는 public/privacy.html 에 적어 두고, 여기를 바꾸면 거기도 같이 바꾼다
 *
 *   /visit/first, /visit/again   처음 온 날, 다른 날 다시 온 날 (하루에 한 번)
 *   /invited/<코스>               친구 부르기 링크로 옴
 *   /challenged/<코스>            친구 도전 링크로 옴
 *   /start/<코스>, /summit/<코스>  출발, 완등
 *   /weekly/<산>                  이번 주의 산으로 완등
 *   /beat/<코스>                  친구 기록을 이김
 *   /share/photo|stamps|invite|challenge   공유·저장 버튼을 누름
 */

/** 운영 주소에서만 센다. 개발·미리보기·자동 시험은 세지 않는다 */
const COUNTED = location.hostname === 'www.oreuja.com' && !navigator.webdriver
/** 마지막으로 센 날(예: 2026-12-28). 다시 온 사람인지 브라우저 안에서만 가린다 */
const SEEN_KEY = 'hiking-metaverse:seen'
/** 초대나 도전 링크로 온 코스(예: invited/bukhansan-yeongbong). 다른 산이면 페이지를 새로 부르므로 잠깐 적어 둔다 */
const INVITED_KEY = 'hiking-metaverse:invited'

function count(path: string) {
  if (COUNTED) pageview({ route: path, path })
}

export const rememberInvited = (courseId: string, challenged: boolean) => writeStored(INVITED_KEY, `${challenged ? 'challenged' : 'invited'}/${courseId}`, 'session')
export const countShare = (what: 'photo' | 'stamps' | 'invite' | 'challenge') => count(`/share/${what}`)

function countVisit() {
  const today = new Date().toLocaleDateString('sv') // 2026-12-28 꼴
  const seen = readStored(SEEN_KEY)
  if (seen !== today) {
    // 통계를 넣기 전부터 오르던 사람은 완등 기록으로 알아본다
    count(seen || useGame.getState().records.length ? '/visit/again' : '/visit/first')
    writeStored(SEEN_KEY, today)
  }
  const invited = readStored(INVITED_KEY, 'session')
  if (invited) {
    count(`/${invited}`)
    removeStored(INVITED_KEY, 'session')
  }
}

/** 통계를 시작한다. 산 데이터를 받은 뒤 한 번 부른다. 멈추는 함수를 돌려준다 */
export function startStats(courseOf: () => string) {
  if (COUNTED) inject({ mode: 'production', disableAutoTrack: true })
  countVisit()
  return useGame.subscribe((s, prev) => {
    if (s.startedAt !== null && prev.startedAt === null) count(`/start/${courseOf()}`)
    if (s.finishedAt !== null && prev.finishedAt === null) {
      const record = s.records[s.records.length - 1]
      count(`/summit/${record.trailId}`)
      if (beats(s.challenge, record)) count(`/beat/${record.trailId}`)
      if (record.weekly !== undefined) count(`/weekly/${mountainOf(record.trailId)}`)
    }
  })
}
