import { useMemo } from 'react'
import * as THREE from 'three'

/** 두 기둥 꼭대기를 잇는 밧줄 */
export function Rope({ a, b, color = '#e8e4da' }: { a: THREE.Vector3; b: THREE.Vector3; color?: string }) {
  const { mid, len, quat } = useMemo(() => {
    const dir = b.clone().sub(a)
    return {
      mid: a.clone().add(b).multiplyScalar(0.5),
      len: dir.length(),
      quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()),
    }
  }, [a, b])
  return (
    <mesh position={mid} quaternion={quat}>
      <cylinderGeometry args={[0.025, 0.025, len, 5]} />
      <meshStandardMaterial color={color} roughness={0.9} />
    </mesh>
  )
}
