import { Matte } from './parts'
import { GLASS_MATERIAL } from './shared-shapes'

/** 책장에 꽂힌 책 색 */
const BOOK_COLORS = ['#c8553d', '#e0a458', '#4f7cac', '#7a9e7e', '#efe6d5', '#8d6a9f']

/** 숲속쉼터(인왕산): 나무 마루 위에 유리벽을 두른 책 쉼터. 넓은 평지붕을 나무 기둥이 받치고 안에 책장과 긴 의자가 있다 */
export function BookLounge() {
  const [wood, dark] = ['#b98a5a', '#5b4433']
  return (
    <group>
      {/* 비탈에서도 뜨지 않게 콘크리트 기초를 땅속까지 내린다 */}
      <mesh position={[0, -0.9, 0]} receiveShadow>
        <boxGeometry args={[6, 2, 3.8]} />
        <Matte color="#a7a59f" />
      </mesh>
      <mesh position={[0, 0.2, 0.3]} castShadow receiveShadow>
        <boxGeometry args={[6.6, 0.16, 4.8]} />
        <Matte color={wood} />
      </mesh>
      {[-2.8, -0.95, 0.95, 2.8].map((x) =>
        [-1.6, 1.6].map((z) => (
          <mesh key={`${x},${z}`} position={[x, 1.6, z]} castShadow>
            <boxGeometry args={[0.16, 2.7, 0.16]} />
            <Matte color={dark} />
          </mesh>
        )),
      )}
      {/* 유리벽: 앞은 가운데 칸을 문으로 비운다 */}
      {[-1.87, 1.87].map((x) => (
        <mesh key={x} position={[x, 1.6, 1.6]}>
          <boxGeometry args={[1.7, 2.6, 0.04]} />
          <meshStandardMaterial {...GLASS_MATERIAL} transparent opacity={0.35} />
        </mesh>
      ))}
      {[-2.8, 2.8].map((x) => (
        <mesh key={x} position={[x, 1.6, 0]}>
          <boxGeometry args={[0.04, 2.6, 3.05]} />
          <meshStandardMaterial {...GLASS_MATERIAL} transparent opacity={0.35} />
        </mesh>
      ))}
      {/* 뒷벽 책장 */}
      <mesh position={[0, 1.6, -1.6]} castShadow>
        <boxGeometry args={[5.6, 2.6, 0.12]} />
        <Matte color={wood} />
      </mesh>
      {[0.75, 1.4, 2.05].map((y, row) => (
        <group key={y}>
          <mesh position={[0, y - 0.04, -1.38]}>
            <boxGeometry args={[5.2, 0.06, 0.34]} />
            <Matte color={dark} />
          </mesh>
          {Array.from({ length: 13 }, (_, i) => (
            <mesh key={i} position={[-2.4 + i * 0.4, y + 0.2, -1.38]}>
              <boxGeometry args={[0.3, 0.34 + ((i * 7 + row * 3) % 4) * 0.03, 0.24]} />
              <Matte color={BOOK_COLORS[(i * 5 + row * 2) % BOOK_COLORS.length]} />
            </mesh>
          ))}
        </group>
      ))}
      <mesh position={[-1.4, 0.55, 0.3]} castShadow>
        <boxGeometry args={[1.9, 0.5, 0.6]} />
        <Matte color={dark} />
      </mesh>
      {/* 넓은 평지붕 */}
      <mesh position={[0, 3.05, 0.25]} castShadow>
        <boxGeometry args={[7, 0.22, 5]} />
        <Matte color="#4a4d4b" />
      </mesh>
      <mesh position={[0, 2.92, 0.25]}>
        <boxGeometry args={[6.8, 0.06, 4.8]} />
        <Matte color={wood} />
      </mesh>
    </group>
  )
}
