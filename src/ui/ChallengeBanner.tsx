import { formatDuration } from '../lib/data'
import type { Challenge } from '../lib/challenge'

/** 베이스캠프의 친구 도전 한 줄. 도전 링크로 왔으면 이번 주의 산 자리에 뜨고, 누르면 그 코스를 골라 준다 */
export function ChallengeBanner({ challenge, mountain, onPick }: { challenge: Challenge; mountain: string; onPick: () => void }) {
  return (
    <button className="weekly challenge" onClick={onPick}>
      <span aria-hidden>🏁</span>
      <b>
        친구의 도전 · {mountain} {challenge.name}
      </b>
      <span className="weekly-note">{formatDuration(challenge.sec)}</span>
    </button>
  )
}
