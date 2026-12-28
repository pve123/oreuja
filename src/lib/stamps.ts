import type { TrailData } from './data'
import { loadCourses, mountainOf, type Mountain } from './mountains'
import type { ClimbRecord } from './store'
import { hasWeekly, weeklyMountain } from './weekly'

/** 완등 도장판. 코스를 처음 완등할 때마다 도장이 하나 늘고, 모은 수로 칭호가 오른다. 브라우저에 남은 완등 기록으로 그때그때 센다 */

export type Stamp = {
  mountain: Mountain
  /** 한 번이라도 완등한 코스 수 */
  done: number
}

/** 칭호와 그 칭호를 받는 도장 수. 마지막 칭호는 모든 코스를 완등해야 받는다 */
const RANKS: [name: string, stamps: number][] = [
  ['새내기 등산객', 0],
  ['동네 산꾼', 1],
  ['주말 산꾼', 5],
  ['능선 산꾼', 12],
  ['산 박사', 22],
  ['산신령', Infinity],
]

/** 완등한 코스 id (같은 코스를 여러 번 올라도 하나) */
export const climbedCourses = (records: ClimbRecord[]) => new Set(records.map((r) => r.trailId))

/** 산마다 모은 도장 */
export function stampsOf(records: ClimbRecord[], mountains: Mountain[]): Stamp[] {
  const climbed = [...climbedCourses(records)]
  // 코스가 없어지거나 이름이 바뀐 옛 기록이 있어도 코스 수를 넘지 않게 한다
  return mountains.map((mountain) => ({ mountain, done: Math.min(climbed.filter((id) => mountainOf(id) === mountain.id).length, mountain.courses) }))
}

/** 아직 못 오른 산, 한 코스라도 오른 산, 모든 코스를 오른 산 */
export const stampState = ({ mountain, done }: Stamp) => (done === 0 ? 'empty' : done >= mountain.courses ? 'gold' : 'inked')

/** 도장 수와 전체 코스 수, 지금 칭호, 다음 칭호와 거기까지 남은 도장 수(다 모았으면 null) */
export function progressOf(stamps: Stamp[]) {
  const count = stamps.reduce((sum, s) => sum + s.done, 0)
  const total = stamps.reduce((sum, s) => sum + s.mountain.courses, 0)
  const ranks = RANKS.map(([name, need]) => ({ name, need: Math.min(need, total) }))
  const next = ranks.find((r) => r.need > count)
  // 다음 칭호 바로 앞이 지금 칭호다
  const rank = next ? ranks[ranks.indexOf(next) - 1] : ranks[ranks.length - 1]
  return { count, total, rank: rank.name, next: next ? { name: next.name, left: next.need - count } : null }
}

export type NextCourse = { mountain: Mountain; course: TrailData; /** 이번 주의 산이라 권하는지 */ weekly: boolean }

/**
 * 완등한 뒤 권할 코스. 이번 주의 산에서 한정 도장을 아직 안 받았으면 그 산을 먼저 권한다. 받았으면 아직 도장이 없는 산 가운데 지금 산과 높이가 가장 비슷한 산을 먼저 고르고,
 * 산마다 도장이 하나씩 있으면 지금 산, 다른 산 차례로 남은 코스를 찾는다. 그 산에서는 가장 짧은 코스를 권한다. 다 올랐으면 null
 */
export async function pickNextCourse(records: ClimbRecord[], mountains: Mountain[], here: Mountain): Promise<NextCourse | null> {
  const climbed = climbedCourses(records)
  const shortest = (list: TrailData[]) => list.reduce((a, b) => (b.length < a.length ? b : a))
  const now = Date.now()
  if (!hasWeekly(records, now)) {
    const mountain = weeklyMountain(mountains, now)
    const courses = await loadCourses(mountain.id)
    const left = courses.filter((c) => !climbed.has(c.id))
    return { mountain, course: shortest(left.length ? left : courses), weekly: true }
  }
  const order = (s: Stamp) => (s.done === 0 ? 0 : s.mountain.id === here.id ? 1 : 2)
  const gap = (s: Stamp) => Math.abs(s.mountain.elevation - here.elevation)
  const open = stampsOf(records, mountains)
    .filter((s) => s.done < s.mountain.courses)
    .sort((a, b) => order(a) - order(b) || gap(a) - gap(b))
  for (const { mountain } of open) {
    const left = (await loadCourses(mountain.id)).filter((c) => !climbed.has(c.id))
    if (left.length) return { mountain, course: shortest(left), weekly: false }
  }
  return null
}
