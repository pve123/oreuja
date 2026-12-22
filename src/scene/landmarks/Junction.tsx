import { Matte } from './parts'

/** 갈림길 이정표: 기둥 하나에 화살표 판 세 장이 높이와 방향을 달리해 붙는다 */
export function Junction() {
  return (
    <group>
      <mesh position={[0, 1.2, 0]} castShadow>
        <boxGeometry args={[0.14, 2.4, 0.14]} />
        <Matte color="#6b4a2f" />
      </mesh>
      {[
        [2.05, 0.2],
        [1.7, 2.3],
        [1.35, -2],
      ].map(([y, yaw]) => (
        <group key={yaw} position={[0, y, 0]} rotation={[0, yaw, 0]}>
          <mesh position={[0.6, 0, 0]} castShadow>
            <boxGeometry args={[1, 0.26, 0.05]} />
            <Matte color="#a0794f" />
          </mesh>
          {/* 화살촉 */}
          <mesh position={[1.18, 0, 0]} rotation={[Math.PI / 2, 0, -Math.PI / 2]}>
            <coneGeometry args={[0.17, 0.2, 3]} />
            <Matte color="#a0794f" flatShading />
          </mesh>
          <mesh position={[0.55, 0, 0.03]}>
            <boxGeometry args={[0.7, 0.05, 0.01]} />
            <Matte color="#f1e9da" />
          </mesh>
        </group>
      ))}
    </group>
  )
}
