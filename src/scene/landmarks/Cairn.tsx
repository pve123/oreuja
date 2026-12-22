import { useMemo } from 'react'
import { seededRandom } from '../../lib/random'
import { Matte } from './parts'
import { GRANITE_COLORS } from './shared-shapes'

/** 납작한 돌을 크기 순으로 쌓은 돌탑. 둘레에 작은 돌을 흩어 둔다 */
export function Cairn({ seed }: { seed: number }) {
  const stones = useMemo(() => {
    const rand = seededRandom(Math.round(seed))
    const out: { pos: [number, number, number]; scale: [number, number, number]; rot: number; color: string }[] = []
    let y = 0
    for (let i = 0; i < 7; i++) {
      const w = 0.75 - i * 0.085
      const h = 0.18 + rand() * 0.06
      out.push({
        pos: [(rand() - 0.5) * 0.08, y + h * 0.8, (rand() - 0.5) * 0.08],
        scale: [w, h, w * (0.8 + rand() * 0.3)],
        rot: rand() * Math.PI,
        color: GRANITE_COLORS[i % GRANITE_COLORS.length],
      })
      y += h * 1.5
    }
    // 둘레에 작은 돌
    for (let i = 0; i < 6; i++) {
      const a = rand() * Math.PI * 2
      const r = 0.9 + rand() * 0.5
      const s = 0.12 + rand() * 0.12
      out.push({ pos: [Math.cos(a) * r, s * 0.5, Math.sin(a) * r], scale: [s, s * 0.6, s], rot: rand() * Math.PI, color: GRANITE_COLORS[i % GRANITE_COLORS.length] })
    }
    return out
  }, [seed])

  return (
    <group>
      {stones.map((s, i) => (
        <mesh key={i} position={s.pos} scale={s.scale} rotation={[0, s.rot, 0]} castShadow receiveShadow>
          <dodecahedronGeometry args={[1, 0]} />
          <Matte color={s.color} flatShading />
        </mesh>
      ))}
    </group>
  )
}
