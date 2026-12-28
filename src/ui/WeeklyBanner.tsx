import { useState } from 'react'
import type { Mountain } from '../lib/mountains'
import { useGame } from '../lib/store'
import { daysLeft, hasWeekly, weeklyMountain } from '../lib/weekly'

/** 베이스캠프의 이번 주의 산 한 줄. 누르면 그 산을 골라 준다 */
export function WeeklyBanner({ mountains, onPick }: { mountains: Mountain[]; onPick: (m: Mountain) => void }) {
  const records = useGame((s) => s.records)
  const [now] = useState(() => Date.now())
  const mountain = weeklyMountain(mountains, now)
  const done = hasWeekly(records, now)
  const left = daysLeft(now)
  return (
    <button className={done ? 'weekly done' : 'weekly'} onClick={() => onPick(mountain)}>
      <span className="weekly-star" aria-hidden>
        ★
      </span>
      <b>이번 주의 산 {mountain.name}</b>
      <span className="weekly-note">{done ? '한정 도장 받음 ✓' : left === 1 ? '오늘까지 한정 도장' : `한정 도장 ${left}일 남음`}</span>
    </button>
  )
}
