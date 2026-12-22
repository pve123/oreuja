import { useMemo } from 'react'
import { seededRandom } from '../../lib/random'
import { Matte } from './parts'
import { GRANITE_COLORS } from './shared-shapes'

/** 무너진 성벽 터: 길 양옆에 높이가 들쭉날쭉한 돌무더기 */
export function Ruins({ seed }: { seed: number }) {
  const blocks = useMemo(() => {
    const rand = seededRandom(Math.round(seed) + 3)
    const out: { pos: [number, number, number]; size: [number, number, number]; rot: number; color: string }[] = []
    for (const side of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const h = 0.4 + rand() * 0.7
        out.push({
          pos: [side * (1.7 + i * 0.75), h / 2 - 0.1, (rand() - 0.5) * 0.2],
          size: [0.72, h, 1 + rand() * 0.3],
          rot: (rand() - 0.5) * 0.15,
          color: GRANITE_COLORS[Math.floor(rand() * GRANITE_COLORS.length)],
        })
        // 무너져 굴러 떨어진 돌
        if (rand() < 0.6) {
          const s = 0.25 + rand() * 0.2
          out.push({ pos: [side * (1.8 + rand() * 2), s / 2 - 0.05, 0.9 + rand() * 0.6], size: [s, s, s], rot: rand() * 3, color: GRANITE_COLORS[0] })
        }
      }
    return out
  }, [seed])

  return (
    <group>
      {blocks.map((b, i) => (
        <mesh key={i} position={b.pos} rotation={[0, b.rot, 0]} castShadow receiveShadow>
          <boxGeometry args={b.size} />
          <Matte color={b.color} flatShading />
        </mesh>
      ))}
    </group>
  )
}
