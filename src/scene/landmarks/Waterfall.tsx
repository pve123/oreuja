import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { canvasTexture } from '../../lib/canvas-texture'
import { seededRandom } from '../../lib/random'
import { Matte } from './parts'
import { GRANITE_COLORS, type RockPlacement } from './shared-shapes'

/** 흘러내리는 물결 무늬 (세로 줄무늬를 위아래로 흐린 그림) */
function waterTexture() {
  const tex = canvasTexture(64, 256, (g) => {
    g.fillStyle = '#d8f1ff'
    g.fillRect(0, 0, 64, 256)
    const rand = seededRandom(5)
    for (let i = 0; i < 40; i++) {
      g.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,0.9)' : 'rgba(120,190,230,0.6)'
      g.fillRect(rand() * 64, rand() * 256, 2 + rand() * 4, 20 + rand() * 60)
    }
  })
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  return tex
}

/** 물줄기 면: 위는 좁고 아래로 갈수록 넓게 퍼진다 */
function fallGeometry() {
  const geo = new THREE.PlaneGeometry(1, 1, 1, 8)
  const pos = geo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const t = 0.5 - pos.getY(i) // 위 0, 아래 1
    pos.setX(i, pos.getX(i) * (0.9 + t * 1.6))
  }
  return geo
}

/** 너럭바위 둘레를 감싸는 바위. src/lib/landmarks.ts 의 waterfall 충돌 원과 맞춘다 */
const FALL_ROCKS: (RockPlacement & { color: string })[] = [
  { pos: [-3.4, 0.9, -2], scale: [1.9, 1.5, 1.8], color: '#a69b8a' },
  { pos: [3.3, 1.1, -2.4], scale: [1.8, 1.7, 1.9], color: '#b9ae9d' },
  { pos: [-3, 3.1, -4.5], scale: [1.7, 1.6, 1.7], color: '#a1978a' },
  { pos: [3.1, 3.4, -4.8], scale: [1.6, 1.5, 1.6], color: '#ada291' },
  { pos: [0, 5, -6.4], scale: [3.6, 1.1, 2], color: '#9f9586' },
]

/**
 * 폭포 (북한산 개연폭포). 매끈하게 비스듬한 너른 화강암 너럭바위를 타고 물줄기가 미끄러져 내려 얕은 물웅덩이에 고인다.
 * 물이 흐르는 자리는 젖어서 짙고, 너럭바위 양옆과 위를 큰 바위가 감싸며, 웅덩이 둘레에는 납작한 바위가 깔린다
 */
export function Waterfall() {
  const tex = useMemo(() => waterTexture(), [])
  useEffect(() => () => tex.dispose(), [tex])
  const fall = useMemo(() => fallGeometry(), [])
  const water = useRef<THREE.Mesh>(null!)
  useFrame((_, dt) => {
    // 물결 무늬를 아래로 흘린다
    const map = (water.current.material as THREE.MeshStandardMaterial).map
    if (map) map.offset.y += dt * 1.2
  })
  // 너럭바위 윗면: 뒤쪽 위에서 웅덩이까지 비스듬히 내려온다. 물줄기는 그 바로 위를 흐른다
  const top = new THREE.Vector3(0, 4.7, -5.6)
  const bottom = new THREE.Vector3(0, 0.1, -0.8)
  const length = top.distanceTo(bottom)
  const slope = Math.atan2(top.y - bottom.y, bottom.z - top.z)

  return (
    <group>
      <group position={[(top.x + bottom.x) / 2, (top.y + bottom.y) / 2, (top.z + bottom.z) / 2]} rotation={[-(Math.PI / 2 - slope), 0, 0]}>
        {/* 너럭바위 (아래로 깊이 묻는다) */}
        <mesh position={[0, -0.4, -0.75]} castShadow receiveShadow>
          <boxGeometry args={[6.4, length + 1.4, 1.5]} />
          <Matte color="#b3a897" flatShading />
        </mesh>
        {/* 젖은 자리와 물줄기 */}
        <mesh position={[0, 0, 0.01]} scale={[1.7, length, 1]} geometry={fall}>
          <Matte color="#6f675c" />
        </mesh>
        <mesh ref={water} position={[0, 0, 0.04]} scale={[1.1, length, 1]} geometry={fall}>
          <meshStandardMaterial map={tex} transparent opacity={0.85} roughness={0.2} side={THREE.DoubleSide} />
        </mesh>
      </group>
      {FALL_ROCKS.map((r, i) => (
        <mesh key={i} position={r.pos} scale={r.scale} rotation={[0.3 * i, 0.7 * i, 0.15]} castShadow receiveShadow>
          <dodecahedronGeometry args={[1, 0]} />
          <Matte color={r.color} flatShading />
        </mesh>
      ))}
      {/* 얕은 물웅덩이와 물보라 */}
      <mesh position={[0, 0.06, 0.6]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.5, 1, 1]} receiveShadow>
        <circleGeometry args={[2, 28]} />
        <meshStandardMaterial color="#6fa9bf" roughness={0.1} metalness={0.2} transparent opacity={0.8} />
      </mesh>
      {[-0.5, 0.4, 0].map((x, i) => (
        <mesh key={i} position={[x, 0.2 + i * 0.08, -0.4 + i * 0.15]}>
          <sphereGeometry args={[0.3 + i * 0.08, 10, 8]} />
          <meshStandardMaterial color="#ffffff" transparent opacity={0.3} depthWrite={false} />
        </mesh>
      ))}
      {/* 웅덩이 둘레 납작한 바위 */}
      {Array.from({ length: 7 }, (_, i) => {
        const a = Math.PI * (0.05 + (i / 6) * 0.9) // 앞쪽 반원
        return (
          <mesh key={i} position={[Math.cos(a) * 3.3, 0.08, 0.6 + Math.sin(a) * 2.3]} rotation={[0, a, 0]} scale={[0.8, 0.22, 0.55]}>
            <dodecahedronGeometry args={[1, 0]} />
            <Matte color={GRANITE_COLORS[i % GRANITE_COLORS.length]} flatShading />
          </mesh>
        )
      })}
    </group>
  )
}
