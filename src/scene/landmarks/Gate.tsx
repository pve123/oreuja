import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { Matte } from './parts'
import { ashlarTexture, GRANITE_COLORS, type RockPlacement } from './shared-shapes'

/** 성문 문구멍 반폭과 높이(m). 북한산성 위문처럼 위가 평평한 네모 문 */
const GATE_HALF = 1.3
const GATE_TOP = 3
/** 성문 벽 반폭, 높이, 두께(m) */
const GATE_WALL_HALF = 3.5
const GATE_WALL_TOP = 4.6
const GATE_WALL_DEPTH = 2.6

/** 성문 단면: 네모 문구멍이 뚫린 벽 (가운데가 등산로). 바닥은 비탈에 묻히게 2m 내린다 */
function gateShape() {
  const s = new THREE.Shape()
  s.moveTo(-GATE_WALL_HALF, -2)
  s.lineTo(-GATE_HALF, -2)
  s.lineTo(-GATE_HALF, GATE_TOP)
  s.lineTo(GATE_HALF, GATE_TOP)
  s.lineTo(GATE_HALF, -2)
  s.lineTo(GATE_WALL_HALF, -2)
  s.lineTo(GATE_WALL_HALF, GATE_WALL_TOP)
  s.lineTo(-GATE_WALL_HALF, GATE_WALL_TOP)
  s.closePath()
  return new THREE.ExtrudeGeometry(s, { depth: GATE_WALL_DEPTH, bevelEnabled: false }).translate(0, 0, -GATE_WALL_DEPTH / 2)
}

/** 성문 양옆 바위. src/lib/landmarks.ts 의 gate 충돌 원과 맞춘다 */
const GATE_ROCKS: RockPlacement[] = [
  { pos: [-4.7, 1.2, 0.2], scale: [1.6, 3.4, 1.9] },
  { pos: [-3.9, 0.1, 2], scale: [1, 1.4, 1] },
  { pos: [4.8, 1.5, -0.1], scale: [1.8, 3.8, 2.1] },
  { pos: [4, 0.4, 2], scale: [1.1, 1.8, 1.1] },
]

/**
 * 돌 성문 (북한산성 백운봉암문). 마름돌 벽에 위가 평평한 네모 문이 뚫려 있고, 문 둘레에 큰 문설주와 상인방 돌을 댄다.
 * 문 안쪽에는 한 단 좁은 문틀이 한 번 더 있다. 벽 양옆은 큰 자연 바위에 기대어 있고, 문 앞에 안내판이 선다
 */
export function Gate() {
  const wall = useMemo(() => gateShape(), [])
  const ashlar = useMemo(() => ashlarTexture(), [])
  useEffect(() => () => ashlar.dispose(), [ashlar])
  return (
    <group>
      <mesh geometry={wall} castShadow receiveShadow>
        <Matte color="#ffffff" map={ashlar} />
      </mesh>
      {/* 앞뒤 면의 문설주와 상인방 */}
      {[-1.33, 1.33].map((z) => (
        <group key={z}>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * (GATE_HALF + 0.25), GATE_TOP / 2 - 0.5, z]} castShadow>
              <boxGeometry args={[0.5, GATE_TOP + 1, 0.08]} />
              <Matte color="#c2bbae" flatShading />
            </mesh>
          ))}
          <mesh position={[0, GATE_TOP + 0.32, z]} castShadow>
            <boxGeometry args={[GATE_HALF * 2 + 1.1, 0.64, 0.1]} />
            <Matte color="#bab3a6" flatShading />
          </mesh>
        </group>
      ))}
      {/* 문 안쪽의 좁은 문틀 */}
      <mesh position={[0, GATE_TOP - 0.15, 0]}>
        <boxGeometry args={[GATE_HALF * 2, 0.3, 0.8]} />
        <Matte color="#9f988c" flatShading />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (GATE_HALF - 0.08), GATE_TOP / 2 - 1, 0]}>
          <boxGeometry args={[0.16, GATE_TOP + 2, 0.8]} />
          <Matte color="#9f988c" flatShading />
        </mesh>
      ))}
      {/* 벽 위로 들쭉날쭉 남은 맨 윗줄 돌 */}
      {[-3.1, -2.2, -1.2, -0.3, 0.7, 1.6, 2.6].map((x, i) => (
        <mesh key={x} position={[x, GATE_WALL_TOP + (0.18 + (i % 3) * 0.06) / 2, 0]} castShadow>
          <boxGeometry args={[0.86, 0.18 + (i % 3) * 0.06, 2.5]} />
          <Matte color={GRANITE_COLORS[i % GRANITE_COLORS.length]} flatShading />
        </mesh>
      ))}
      {/* 벽이 기댄 자연 바위. 비탈 아래로 깊이 묻어 떠 보이지 않게 한다 */}
      {GATE_ROCKS.map((r, i) => (
        <mesh key={i} position={r.pos} scale={r.scale} rotation={[0.2 * i, 0.9 * i, 0.1]} castShadow receiveShadow>
          <dodecahedronGeometry args={[1, 0]} />
          <Matte color={GRANITE_COLORS[(i + 2) % GRANITE_COLORS.length]} flatShading />
        </mesh>
      ))}
      {/* 문 앞 안내판. 북한산 위문은 등산로가 벽을 따라 왼쪽에서 와서 꺾여 들어오므로 오른쪽에 세운다 */}
      <mesh position={[2.1, 0.9, -1.9]} rotation={[0, -0.35, 0]} castShadow>
        <boxGeometry args={[0.55, 1.9, 0.08]} />
        <Matte color="#4a4a48" />
      </mesh>
    </group>
  )
}
