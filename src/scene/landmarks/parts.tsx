import * as THREE from 'three'

/** 색만 다른 표준 재질 */
export function Matte({ color, ...rest }: { color: string } & Partial<THREE.MeshStandardMaterialParameters>) {
  return <meshStandardMaterial color={color} roughness={0.9} {...rest} />
}

/** 숨 고르는 나무 벤치 */
export function Bench({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.4, 0.08, 0.42]} />
        <Matte color="#9a6b43" />
      </mesh>
      {[-0.55, 0.55].map((x) => (
        <mesh key={x} position={[x, 0.22, 0]} castShadow>
          <boxGeometry args={[0.1, 0.44, 0.36]} />
          <Matte color="#6b4a2f" />
        </mesh>
      ))}
    </group>
  )
}
