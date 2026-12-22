import { Matte } from './parts'

/** 이름에 맞는 랜드마크가 없을 때의 나무 표지판 */
export function Signpost() {
  return (
    <group>
      <mesh position={[0, 1.1, 0]} castShadow>
        <boxGeometry args={[0.14, 2.2, 0.14]} />
        <Matte color="#6b4a2f" />
      </mesh>
      <mesh position={[0, 1.95, 0]} castShadow>
        <boxGeometry args={[1.3, 0.38, 0.06]} />
        <Matte color="#a0794f" />
      </mesh>
    </group>
  )
}
