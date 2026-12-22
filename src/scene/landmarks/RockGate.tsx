import type { Blob } from './blob-shape'
import { Blobs } from './Blobs'

/** 돌문바위(청계산): 넓적한 바위 둘이 서로 기대어 세모난 문을 이룬다. 바닥 폭은 관악문과 같아 충돌 원을 함께 쓴다 */
const LEANING_GATE: Blob[] = [
  { pos: [-2.15, 1.5, 0], scale: [0.95, 3.7, 1.9], rot: [0, 0, -0.5], color: '#b1a899' },
  { pos: [2.25, 1.35, 0.1], scale: [1.05, 3.6, 1.8], rot: [0, 0, 0.56], color: '#a59c8e' },
  { pos: [0.15, 4.35, -0.1], scale: [1.5, 0.75, 1.5], rot: [0, 0, 0.12], color: '#bbb2a4' },
  { pos: [-3.5, 0.3, 0.9], scale: [1, 0.8, 1.1] },
  { pos: [3.6, 0.2, -0.8], scale: [0.95, 0.7, 1] },
]

/**
 * 바위 문 (관악산 관악문). 큰 바위 기둥 둘 위에 커다란 바위가 얹혀 그 사이로 등산로가 지나간다.
 * 왼쪽 기둥 위에는 납작한 바위가 한 장 더 얹힌다. 충돌 원은 src/lib/landmarks.ts 의 rockgate 와 맞춘다
 */
export function RockGate({ name, seed }: { name: string; seed: number }) {
  if (name.includes('돌문')) return <Blobs seed={Math.round(seed) + 80} blobs={LEANING_GATE} />
  return (
    <Blobs
      seed={Math.round(seed) + 80}
      blobs={[
        { pos: [-2.5, 1.5, 0], scale: [1.4, 2.7, 1.7], color: '#b9ad9b' },
        { pos: [2.5, 1.3, 0.1], scale: [1.35, 2.5, 1.6], color: '#b3a796' },
        { pos: [0.2, 4.6, -0.1], scale: [3.6, 1.7, 2.1], flatBottom: -0.45, color: '#c0b29e' },
        { pos: [-2.4, 4.1, 0.6], scale: [1.6, 0.45, 1.2], color: '#bdb1a0' },
        { pos: [-3.6, 0.2, 1.2], scale: [1, 0.6, 0.9] },
        { pos: [3.5, 0.1, -1], scale: [0.9, 0.5, 0.8] },
      ]}
    />
  )
}
