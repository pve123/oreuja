import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { canvasTexture } from '../../lib/canvas-texture'
import { seededRandom } from '../../lib/random'
import { Bench, Matte } from './parts'
import { GLASS_MATERIAL, gableRoofGeometry } from './shared-shapes'

/** 막돌을 쌓은 벽 무늬 (백운산장). 크기가 제각각인 밝은 화강암 돌 사이에 회색 줄눈이 보인다. 산장 벽에서 한 장이 2.5m 너비다 */
function rubbleTexture() {
  return canvasTexture(256, 256, (g) => {
    const rand = seededRandom(29)
    g.fillStyle = '#8f897e'
    g.fillRect(0, 0, 256, 256)
    let y = 0
    while (y < 256) {
      const h = Math.min(26 + rand() * 22, 256 - y)
      let x = 0
      while (x < 256) {
        let w = 34 + rand() * 46
        if (256 - x - w < 24) w = 256 - x
        const shade = 196 + Math.round(rand() * 34)
        g.fillStyle = `rgb(${shade + 4},${shade},${shade - 12})`
        g.beginPath()
        g.roundRect(x + 2 + rand() * 2, y + 2 + rand() * 2, w - 5, h - 5, 6)
        g.fill()
        x += w
      }
      y += h
    }
  })
}

/** 대피소 2층 높이(m) */
const UPPER_FLOOR = 2.6

/**
 * 돌 산장 (북한산 백운산장). 막돌을 쌓은 벽에 처마가 넓은 낮은 박공지붕을 얹고,
 * 앞면에 나무 문틀을 댄 유리문 두 짝과 창을 낸다. 문 앞에 벤치를 둔다.
 * twoStory 면 대피소(도봉산대피소)처럼 막돌 1층 위에 흰 창이 줄지은 연두색 2층을 얹고 그 위에 지붕을 올린다
 */
export function Hut({ twoStory = false }: { twoStory?: boolean }) {
  const roof = useMemo(() => gableRoofGeometry(), [])
  const stone = useMemo(() => {
    const tex = rubbleTexture()
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(2, 1.1)
    return tex
  }, [])
  useEffect(() => () => stone.dispose(), [stone])

  return (
    <group>
      <mesh position={[0, -0.6, 0]} receiveShadow>
        <boxGeometry args={[5.6, 1.4, 4.6]} />
        <Matte color="#8e877c" />
      </mesh>
      <mesh position={[0, 1.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[5, 2.8, 4]} />
        <Matte color="#ffffff" map={stone} />
      </mesh>
      {twoStory && (
        <group position={[0, 2.8, 0]}>
          <mesh position={[0, UPPER_FLOOR / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[5, UPPER_FLOOR, 4]} />
            <Matte color="#cfe0c4" />
          </mesh>
          {/* 층 사이 콘크리트 띠와 2층 흰 창 */}
          <mesh position={[0, 0.05, 0]}>
            <boxGeometry args={[5.2, 0.2, 4.2]} />
            <Matte color="#a9a69e" />
          </mesh>
          {[-1.6, -0.55, 0.5, 1.55].map((x) => (
            <mesh key={x} position={[x, 1.2, 2.02]}>
              <boxGeometry args={[0.9, 0.8, 0.05]} />
              <Matte color="#9fb6c0" roughness={0.2} metalness={0.3} />
            </mesh>
          ))}
          <mesh position={[0, 1.2, 2.04]}>
            <boxGeometry args={[4.3, 0.06, 0.03]} />
            <Matte color="#f2f2f0" />
          </mesh>
        </group>
      )}
      {/* 낮은 지붕과 앞뒤로 길게 나온 처마 */}
      <group position={[0, twoStory ? UPPER_FLOOR : 0, 0]}>
        <mesh geometry={roof} position={[0, 3.12, 0]} scale={[5.9, 0.62, 3.3]} castShadow>
          <Matte color="#4a3428" flatShading />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[0, 2.84, s * 2.82]} rotation={[s * 0.2, 0, 0]}>
            <boxGeometry args={[5.9, 0.16, 0.08]} />
            <Matte color="#3b2a20" />
          </mesh>
        ))}
      </group>
      {/* 나무 문틀을 댄 유리문 두 짝과 창 */}
      {[-1.55, -0.55].map((x) => (
        <group key={x} position={[x, 1.05, 2.03]}>
          <mesh>
            <boxGeometry args={[0.9, 2.1, 0.06]} />
            <Matte color="#6b4a2f" />
          </mesh>
          <mesh position={[0, 0.05, 0.02]}>
            <boxGeometry args={[0.68, 1.8, 0.04]} />
            <Matte {...GLASS_MATERIAL} />
          </mesh>
        </group>
      ))}
      <group position={[1.4, 1.55, 2.03]}>
        <mesh>
          <boxGeometry args={[1.5, 1.1, 0.06]} />
          <Matte color="#6b4a2f" />
        </mesh>
        <mesh position={[0, 0, 0.02]}>
          <boxGeometry args={[1.3, 0.9, 0.04]} />
          <Matte {...GLASS_MATERIAL} />
        </mesh>
      </group>
      <Bench position={[1.2, 0, 2.9]} />
    </group>
  )
}
