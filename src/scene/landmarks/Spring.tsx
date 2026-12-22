import * as THREE from 'three'
import { Matte } from './parts'
import { GRANITE_COLORS } from './shared-shapes'

/** 샘터: 돌을 둘러 쌓은 물받이에 물이 고이고, 뒤 돌벽의 대롱에서 물이 떨어진다. 옆 기둥에 붉은 바가지를 건다 */
export function Spring() {
  return (
    <group>
      {/* 뒤 돌벽과 물 대롱, 떨어지는 물줄기 */}
      <mesh position={[0, 0.45, -0.95]} castShadow receiveShadow>
        <boxGeometry args={[1.8, 1.2, 0.5]} />
        <Matte color="#9f988c" flatShading />
      </mesh>
      <mesh position={[0, 0.7, -0.55]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.04, 0.04, 0.35, 8]} />
        <Matte color="#8a8f94" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.42, -0.38]}>
        <cylinderGeometry args={[0.025, 0.035, 0.55, 6]} />
        <meshStandardMaterial color="#cfe9f7" transparent opacity={0.75} roughness={0.1} />
      </mesh>
      {/* 돌로 두른 물받이와 고인 물 */}
      {Array.from({ length: 9 }, (_, i) => {
        const a = (i / 9) * Math.PI * 2
        return (
          <mesh key={i} position={[Math.cos(a) * 0.62, 0.1, Math.sin(a) * 0.5]} rotation={[0, a, 0]} scale={[0.26, 0.2, 0.22]} castShadow>
            <dodecahedronGeometry args={[1, 0]} />
            <Matte color={GRANITE_COLORS[i % GRANITE_COLORS.length]} flatShading />
          </mesh>
        )
      })}
      <mesh position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1, 0.8, 1]}>
        <circleGeometry args={[0.52, 20]} />
        <meshStandardMaterial color="#6fa9bf" roughness={0.1} metalness={0.2} />
      </mesh>
      {/* 바가지 건 기둥 */}
      <mesh position={[1.1, 0.6, -0.5]} castShadow>
        <boxGeometry args={[0.08, 1.2, 0.08]} />
        <Matte color="#6b4a2f" />
      </mesh>
      <group position={[1.1, 1.02, -0.38]} rotation={[0.5, 0, 0]}>
        <mesh>
          <sphereGeometry args={[0.13, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
          <Matte color="#d6453d" side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0.02, -0.18]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 0.24, 6]} />
          <Matte color="#d6453d" />
        </mesh>
      </group>
    </group>
  )
}
