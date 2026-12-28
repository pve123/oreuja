import type { Mountain } from './mountains'
import type { ClimbRecord } from './store'

/**
 * 이번 주의 산. 한국 시간 월요일 0시마다 산 목록 차례대로 저절로 바뀌고, 누구에게나 같다.
 * 그 주에 출발해 완등하면 기록에 몇 번째 주였는지(weekly) 적어 한정 도장으로 센다.
 * 산이 늘면 차례가 바뀌므로 받은 도장은 다시 계산하지 않고 기록에 적힌 것만 본다
 */

const DAY = 86400000
/** 1970-01-05(월) 0시 한국 시간 */
const FIRST_MONDAY = 4 * DAY - 9 * 3600000

/** 몇 번째 주인지 */
export const weekOf = (at: number) => Math.floor((at - FIRST_MONDAY) / (7 * DAY))
/** 이번 주가 며칠 남았는지. 일요일이면 1 */
export const daysLeft = (at: number) => 7 - Math.floor((((at - FIRST_MONDAY) / DAY) % 7))

export const weeklyMountain = (mountains: Mountain[], at: number) => mountains[weekOf(at) % mountains.length]
/** 이 주의 한정 도장을 받았는지 */
export const hasWeekly = (records: ClimbRecord[], at: number) => records.some((r) => r.weekly === weekOf(at))

/** 한정 도장 수. 한 주에 여러 번 올라도 하나다. mountainId 를 주면 그 산에서 받은 것만 센다 */
export const weeklyCount = (records: ClimbRecord[], mountainId?: string) =>
  new Set(records.filter((r) => r.weekly !== undefined && (!mountainId || r.trailId.startsWith(`${mountainId}-`))).map((r) => r.weekly)).size
