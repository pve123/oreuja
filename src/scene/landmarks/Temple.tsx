import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Matte } from './parts'
import { hipRoofGeometry } from './shared-shapes'

/** 암자 처마 밑 연등 색 */
const LANTERN_COLORS = ['#ff5d73', '#ffd166', '#06d6a0', '#ff9f1c', '#c77dff', '#4cc9f0']

/** 작은 암자: 돌 기단, 붉은 기둥, 단청 띠, 기와 지붕, 처마 밑 연등 */
export function Temple() {
  const roof = useMemo(() => hipRoofGeometry(), [])
  const lantern = useRef<THREE.Group>(null!)
  useFrame(({ clock }) => {
    // 연등이 바람에 조금씩 흔들린다
    lantern.current.children.forEach((c, i) => {
      c.rotation.z = Math.sin(clock.elapsedTime * 1.6 + i) * 0.12
    })
  })

  return (
    <group>
      {/* 비탈에 묻히는 기단 */}
      <mesh position={[0, -0.8, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.8, 2, 3.8]} />
        <Matte color="#a59e92" />
      </mesh>
      <mesh position={[0, 0.25, 1.95]} receiveShadow>
        <boxGeometry args={[1.6, 0.12, 0.5]} />
        <Matte color="#958e83" />
      </mesh>
      {/* 기둥 */}
      {[-1.8, -0.6, 0.6, 1.8].flatMap((x) =>
        [-1.3, 1.3].map((z) => (
          <mesh key={`${x},${z}`} position={[x, 1.3, z]} castShadow>
            <cylinderGeometry args={[0.13, 0.15, 2.2, 10]} />
            <Matte color="#a33a2a" />
          </mesh>
        )),
      )}
      {/* 벽 (뒤·옆) 과 문살 */}
      <mesh position={[0, 1.3, -1.2]}>
        <boxGeometry args={[3.6, 2.2, 0.1]} />
        <Matte color="#efe3c8" />
      </mesh>
      <mesh position={[0, 1.2, 1.25]}>
        <boxGeometry args={[2.2, 1.9, 0.06]} />
        <Matte color="#c8a46b" />
      </mesh>
      {/* 단청 띠 */}
      <mesh position={[0, 2.5, 0]} castShadow>
        <boxGeometry args={[4.2, 0.28, 3]} />
        <Matte color="#2f7d6d" />
      </mesh>
      {/* 기와 지붕 */}
      <mesh geometry={roof} position={[0, 3.3, 0]} scale={[3.8, 1.5, 3]} castShadow>
        <Matte color="#3d4756" flatShading />
      </mesh>
      {/* 처마 밑 연등 */}
      <group ref={lantern}>
        {LANTERN_COLORS.map((c, i) => (
          <group key={c} position={[-1.75 + i * 0.7, 2.3, 1.75]}>
            <mesh position={[0, -0.25, 0]}>
              <sphereGeometry args={[0.16, 12, 10]} />
              <Matte color={c} emissive={c} emissiveIntensity={0.35} />
            </mesh>
            <mesh position={[0, -0.05, 0]}>
              <cylinderGeometry args={[0.005, 0.005, 0.2]} />
              <Matte color="#333" />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}
