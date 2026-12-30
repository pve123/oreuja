import { useEffect, useState } from 'react'
import { leadOver, type Challenge } from '../lib/challenge'
import { formatDuration } from '../lib/data'
import { useGame } from '../lib/store'

/** 멈춰 서 있어도 친구는 계속 가므로 이 간격(ms)으로 다시 센다 */
const TICK_MS = 500

/** 걷는 동안 친구 기록보다 앞서는지 보여 주는 한 줄과 진행 막대 위의 친구 자리 */
export function useChallengePace(challenge: Challenge | null, progress: number) {
  const startedAt = useGame((s) => s.startedAt)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!challenge) return
    const t = setInterval(() => setNow(Date.now()), TICK_MS)
    return () => clearInterval(t)
  }, [challenge])

  if (!challenge) return null
  if (startedAt === null) return { friendAt: 0, ahead: true, text: `🏁 친구 기록 ${formatDuration(challenge.sec)}` }
  const elapsed = Math.max(0, now - startedAt) / 1000
  const lead = leadOver(challenge, progress, elapsed)
  return {
    friendAt: Math.min(1, elapsed / challenge.sec),
    ahead: lead >= 0,
    text: lead === 0 ? '🏁 친구와 나란히 가요' : lead > 0 ? `🏁 친구보다 ${lead}초 앞서요` : `🏁 친구보다 ${-lead}초 늦어요`,
  }
}
