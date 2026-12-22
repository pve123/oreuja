import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { canvasTexture } from '../../lib/canvas-texture'

/** 태극기: 흰 바탕 가운데 빨강·파랑 태극, 네 귀에 검은 괘 */
function taegeukTexture() {
  return canvasTexture(192, 128, (g) => {
    g.fillStyle = '#ffffff'
    g.fillRect(0, 0, 192, 128)
    g.save()
    g.translate(96, 64)
    g.rotate(Math.atan2(2, 3))
    g.fillStyle = '#cd2e3a'
    g.beginPath()
    g.arc(0, 0, 32, Math.PI, 0)
    g.fill()
    g.fillStyle = '#0047a0'
    g.beginPath()
    g.arc(0, 0, 32, 0, Math.PI)
    g.fill()
    g.beginPath()
    g.arc(-16, 0, 16, 0, Math.PI * 2)
    g.fillStyle = '#cd2e3a'
    g.fill()
    g.beginPath()
    g.arc(16, 0, 16, 0, Math.PI * 2)
    g.fillStyle = '#0047a0'
    g.fill()
    g.restore()
    g.fillStyle = '#111111'
    for (const [x, y, r] of [[34, 26, -0.6], [158, 26, 0.6], [34, 102, 0.6], [158, 102, -0.6]] as const) {
      g.save()
      g.translate(x, y)
      g.rotate(r)
      for (let k = -1; k <= 1; k++) g.fillRect(-14, k * 8 - 2.5, 28, 5)
      g.restore()
    }
  })
}

/** 태극기를 단 게양대. 깃대 꼭대기에 금색 꼭지 */
export function Flagpole({ height }: { height: number }) {
  const tex = useMemo(() => taegeukTexture(), [])
  useEffect(() => () => tex.dispose(), [tex])
  return (
    <group>
      <mesh position={[0, height / 2, 0]} castShadow>
        <cylinderGeometry args={[0.045, 0.06, height, 8]} />
        <meshStandardMaterial color="#d9dadc" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[0, height + 0.08, 0]}>
        <sphereGeometry args={[0.1, 10, 8]} />
        <meshStandardMaterial color="#d4a72c" metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh position={[0.68, height - 0.5, 0]} castShadow>
        <planeGeometry args={[1.3, 0.87]} />
        <meshStandardMaterial map={tex} side={THREE.DoubleSide} roughness={0.8} />
      </mesh>
    </group>
  )
}
