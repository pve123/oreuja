import { parseSeconds } from './challenge'
import { formatDuration, type TrailData } from './data'
import { IS_TOUCH } from './device'
import { countShare } from './stats'

/**
 * 친구 부르기: 지금 코스로 바로 들어오는 링크(예: https://www.oreuja.com/?c=bukhansan-baegundae)를 공유하고,
 * 그 링크로 들어온 사람은 베이스캠프에서 그 산과 코스가 골라진 채로 시작한다 (src/App.tsx).
 * 코스 id 앞부분으로 산을 안다 (src/lib/mountains.ts 의 mountainOf).
 */

/** 링크에 코스를 싣는 주소 이름. 짧게 둔다 */
const PARAM = 'c'
/** 도전 링크에 완등 시간(초)을 싣는 이름 (src/lib/challenge.ts) */
const TIME_PARAM = 't'
const COURSE_ID = /^[a-z0-9]+-[a-z0-9-]+$/

/** 이 코스로 들어오는 링크. sec 를 주면 그 기록에 도전하는 링크 */
export function inviteUrl(courseId: string, sec?: number) {
  const url = new URL('/', location.origin)
  url.searchParams.set(PARAM, courseId)
  if (sec) url.searchParams.set(TIME_PARAM, String(sec))
  return url.toString()
}

/**
 * 주소에 실려 온 초대 코스와 친구 기록(없으면 null)을 꺼내고 주소에서 지운다. 새로 고치거나 산을 바꿔 다시 불러도 또 적용되지 않게 한다.
 * 형식이 맞지 않으면 null
 */
export function takeInvited(): { course: string; sec: number | null } | null {
  const url = new URL(location.href)
  const course = url.searchParams.get(PARAM)
  if (course === null) return null
  const sec = parseSeconds(url.searchParams.get(TIME_PARAM))
  url.searchParams.delete(PARAM)
  url.searchParams.delete(TIME_PARAM)
  history.replaceState(history.state, '', url.pathname + url.search + url.hash)
  return COURSE_ID.test(course) ? { course, sec } : null
}

export type ShareResult = 'shared' | 'copied' | 'failed'

/** 친구 부르기: 지금 코스에서 같이 오르자고 부른다 */
export function shareInvite(course: TrailData) {
  countShare('invite')
  return shareLink(`${course.mountain} ${course.name} 같이 오르자! ⛰️`, inviteUrl(course.id))
}

/** 도전장 보내기: 내 완등 시간을 실은 링크를 보낸다 */
export function shareChallenge(course: TrailData, sec: number) {
  countShare('challenge')
  return shareLink(`${course.mountain} ${course.name} ${formatDuration(sec)}에 올랐어! 이길 수 있어? 🏁`, inviteUrl(course.id, sec))
}

/**
 * 친구에게 링크를 보낸다. 폰·태블릿은 공유창(카카오톡 등)을 열고, 컴퓨터나 공유창이 없는 브라우저는 링크를 복사한다.
 * 컴퓨터 크롬·사파리에도 공유창이 있지만 메신저로 이어지지 않아 복사가 더 쓸모 있다. 공유창을 닫은 것은 실패로 치지 않는다
 */
async function shareLink(text: string, url: string): Promise<ShareResult> {
  if (IS_TOUCH && navigator.share) {
    try {
      await navigator.share({ title: '오르자', text, url })
      return 'shared'
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'shared'
    }
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`)
    return 'copied'
  } catch {
    return 'failed'
  }
}
