import type { TrailData } from './data'
import { readStored, removeStored, writeStored } from './storage'

/**
 * 친구 기록에 도전: 완등 시간을 실은 링크(예: https://www.oreuja.com/?c=bugaksan-changuimun&t=75)로 온 사람이 그 기록과 겨룬다.
 * 기록은 링크에만 있어 서버가 필요 없다. 대신 숫자를 고칠 수 있어서 친구끼리 하는 놀이로만 쓴다.
 */
export type Challenge = {
  courseId: string
  /** 친구의 완등 시간(초) */
  sec: number
  /** 코스 이름. 그 산의 데이터를 받은 뒤 채운다 */
  name?: string
  /** 이미 이겼는지. 이기면 베이스캠프에서 권하지 않는다 */
  won?: boolean
}

/** 다른 산이면 페이지를 새로 부르므로 탭을 닫을 때까지 적어 둔다 */
const KEY = 'hiking-metaverse:challenge'

export function loadChallenge(): Challenge | null {
  try {
    const c = JSON.parse(readStored(KEY, 'session') ?? 'null')
    return c && typeof c.courseId === 'string' && c.sec > 0 ? c : null
  } catch {
    return null // 값이 깨졌으면 없는 것으로 본다
  }
}

export function saveChallenge(c: Challenge | null) {
  if (c) writeStored(KEY, JSON.stringify(c), 'session')
  else removeStored(KEY, 'session')
}

/** 링크에 실린 시간. 하루를 넘거나 숫자가 아니면 null */
export function parseSeconds(value: string | null) {
  const sec = value && /^\d{1,5}$/.test(value) ? Number(value) : 0
  return sec > 0 && sec < 86400 ? sec : null
}

/** 이보다 빨리(m/s) 오른 기록은 숫자를 고친 것으로 본다. 달리기(15m/s)에 굽은 길을 가로지르는 몫을 더했다 */
const TOO_FAST = 21

/** 받은 데이터로 도전을 확인한다. 이 산의 코스면 이름을 채우고, 없는 코스거나 말이 안 되는 기록이면 버린다 */
export function checkChallenge(c: Challenge, mountainId: string, courses: TrailData[]): Challenge | null {
  if (!c.courseId.startsWith(`${mountainId}-`)) return c
  const course = courses.find((x) => x.id === c.courseId)
  return course && c.sec >= course.length / TOO_FAST ? { ...c, name: course.name } : null
}

/** 친구가 처음부터 끝까지 같은 빠르기로 올랐다고 보고, 지금 내가 몇 초 앞서는지(+) 뒤처졌는지(-) 센다. progress 는 0~1 */
export const leadOver = (c: Challenge, progress: number, elapsedSec: number) => Math.round(c.sec * progress - elapsedSec)
