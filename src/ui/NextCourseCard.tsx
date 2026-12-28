import { useEffect, useState } from 'react'
import { estimateMinutes, formatDistance, formatMinutes } from '../lib/data'
import { switchMountain, type Mountain } from '../lib/mountains'
import { pickNextCourse, type NextCourse } from '../lib/stamps'
import { useGame } from '../lib/store'

/** 완등 창에서 다음에 오를 코스를 하나 권한다. 누르면 바로 그 코스로 출발한다. 코스 목록을 못 받으면 조용히 뺀다 */
export function NextCourseCard({ mountains, here }: { mountains: Mountain[]; here: Mountain }) {
  const records = useGame((s) => s.records)
  const [next, setNext] = useState<NextCourse | null>(null)

  useEffect(() => {
    let alive = true
    pickNextCourse(records, mountains, here)
      .then((n) => alive && setNext(n))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [records, mountains, here])

  if (!next) return null
  const { mountain, course, weekly } = next
  const go = () => (mountain.id === here.id ? useGame.getState().setCourse(course.id) : switchMountain(mountain, course.id))
  return (
    <button className="next-course" onClick={go}>
      <span className="next-course-text">
        <b>{weekly ? `★ 이번 주의 산 ${mountain.name} 어때요?` : mountain.id === here.id ? `${mountain.name}의 다른 코스는 어때요?` : `다음은 ${mountain.name} 어때요?`}</b>
        <span>
          {course.name} · {formatDistance(course.length)} · 실제로는 약 {formatMinutes(estimateMinutes(course.length, course.elevationGain))}
        </span>
      </span>
      <span className="next-course-go">출발</span>
    </button>
  )
}
