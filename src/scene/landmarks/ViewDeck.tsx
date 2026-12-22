import { Bench, Matte } from './parts'

/** 전망대 난간 기둥 자리 [x, z]. 등산로 쪽(+z)은 드나들게 비운다 */
const DECK_POSTS: [number, number][] = [
  [-2.4, 1.6],
  [-2.4, 0],
  [-2.4, -1.6],
  [-0.8, -1.6],
  [0.8, -1.6],
  [2.4, -1.6],
  [2.4, 0],
  [2.4, 1.6],
]

/** 전망대: 비탈 위로 내민 나무 데크. 세 면에 난간을 두르고 망원경과 긴 의자를 놓는다 */
export function ViewDeck() {
  const [wood, dark, metal] = ['#a87a4d', '#6b4a2f', '#4b5a66']
  return (
    <group>
      <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
        <boxGeometry args={[5, 0.14, 3.4]} />
        <Matte color={wood} />
      </mesh>
      {/* 널빤지 사이 틈 */}
      {[-1.2, -0.6, 0, 0.6, 1.2].map((z) => (
        <mesh key={z} position={[0, 0.272, z]}>
          <boxGeometry args={[5, 0.006, 0.04]} />
          <Matte color={dark} />
        </mesh>
      ))}
      {/* 비탈에서도 뜨지 않게 다리를 땅속까지 내린다 */}
      {[-2.2, 0, 2.2].map((x) =>
        [-1.4, 1.4].map((z) => (
          <mesh key={`${x},${z}`} position={[x, -1.4, z]} castShadow>
            <boxGeometry args={[0.2, 3.1, 0.2]} />
            <Matte color={dark} />
          </mesh>
        )),
      )}
      <mesh position={[0, 0.02, 1.85]} receiveShadow>
        <boxGeometry args={[2, 0.12, 0.4]} />
        <Matte color={wood} />
      </mesh>
      {DECK_POSTS.map(([x, z]) => (
        <mesh key={`${x},${z}`} position={[x, 0.8, z]} castShadow>
          <boxGeometry args={[0.12, 1.1, 0.12]} />
          <Matte color={dark} />
        </mesh>
      ))}
      {[0.75, 1.3].map((y) => (
        <group key={y}>
          <mesh position={[0, y, -1.6]} castShadow>
            <boxGeometry args={[4.9, 0.09, 0.09]} />
            <Matte color={wood} />
          </mesh>
          {[-2.4, 2.4].map((x) => (
            <mesh key={x} position={[x, y, 0]} castShadow>
              <boxGeometry args={[0.09, 0.09, 3.2]} />
              <Matte color={wood} />
            </mesh>
          ))}
        </group>
      ))}
      {/* 난간 너머를 보는 망원경 */}
      <group position={[1.2, 0.27, -1]}>
        <mesh position={[0, 0.55, 0]} castShadow>
          <cylinderGeometry args={[0.06, 0.1, 1.1, 8]} />
          <Matte color={metal} />
        </mesh>
        <mesh position={[0, 1.22, -0.05]} rotation={[Math.PI / 2 - 0.12, 0, 0]} castShadow>
          <cylinderGeometry args={[0.15, 0.12, 0.65, 10]} />
          <Matte color={metal} />
        </mesh>
      </group>
      <Bench position={[-1.1, 0.27, -0.5]} />
    </group>
  )
}
