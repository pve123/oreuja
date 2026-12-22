import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { canvasTexture } from '../../lib/canvas-texture'

/** 단청 띠: 초록 바탕에 붉은 꽃무늬와 흰·파랑 줄 */
function dancheongTexture() {
  const tex = canvasTexture(256, 32, (g) => {
    g.fillStyle = '#2f8f6a'
    g.fillRect(0, 0, 256, 32)
    g.fillStyle = '#e9eef0'
    g.fillRect(0, 3, 256, 2)
    g.fillRect(0, 27, 256, 2)
    g.fillStyle = '#3a6fb0'
    g.fillRect(0, 7, 256, 2)
    g.fillRect(0, 23, 256, 2)
    for (let x = 16; x < 256; x += 32) {
      g.fillStyle = '#d6453d'
      g.beginPath()
      g.arc(x, 16, 6, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#f2c14e'
      g.beginPath()
      g.arc(x, 16, 2.5, 0, Math.PI * 2)
      g.fill()
    }
  })
  tex.wrapS = THREE.RepeatWrapping
  tex.repeat.set(3, 1)
  return tex
}

/** 정자 기둥이 선 육각형의 반지름(m) */
const PAVILION_R = 1.85
/** 육각형 꼭짓점 각도 (CylinderGeometry 6각과 같은 자리) */
const HEX = Array.from({ length: 6 }, (_, i) => (i / 6) * Math.PI * 2)

/** 육각 정자 (수락산 매월정). 돌 기단 위에 붉은 기둥 여섯, 낮은 난간, 단청 띠, 귀가 들린 기와지붕과 꼭지 */
export function Pavilion() {
  const band = useMemo(() => dancheongTexture(), [])
  useEffect(() => () => band.dispose(), [band])
  const red = '#b5332e'
  const tile = '#41474e'
  return (
    <group>
      <mesh position={[0, -0.25, 0]} receiveShadow>
        <cylinderGeometry args={[2.3, 2.5, 1, 6]} />
        <meshStandardMaterial color="#b9b2a6" roughness={0.9} flatShading />
      </mesh>
      {HEX.map((a) => {
        const [x, z] = [Math.sin(a) * PAVILION_R, Math.cos(a) * PAVILION_R]
        const next = a + Math.PI / 3
        const [nx, nz] = [Math.sin(next) * PAVILION_R, Math.cos(next) * PAVILION_R]
        const len = Math.hypot(nx - x, nz - z)
        const railCenter: [number, number, number] = [(x + nx) / 2, 0.85, (z + nz) / 2]
        const yaw = Math.atan2(nx - x, nz - z) + Math.PI / 2
        // 가운데 각도가 0(+z, 등산로 쪽)인 칸이 정면이다
        const middle = a + Math.PI / 6
        const isFront = Math.abs(Math.sin(middle)) <= 0.01 && Math.cos(middle) >= 0
        return (
          <group key={a}>
            <mesh position={[x, 0.32, z]}>
              <cylinderGeometry args={[0.2, 0.22, 0.14, 8]} />
              <meshStandardMaterial color="#e8e6e0" />
            </mesh>
            <mesh position={[x, 1.55, z]} castShadow>
              <cylinderGeometry args={[0.12, 0.13, 2.3, 10]} />
              <meshStandardMaterial color={red} roughness={0.7} />
            </mesh>
            {/* 정면 한 칸은 드나들게 난간을 비운다 */}
            {!isFront && (
              <mesh position={railCenter} rotation={[0, yaw, 0]}>
                <boxGeometry args={[len - 0.2, 0.08, 0.08]} />
                <meshStandardMaterial color="#2f8f6a" />
              </mesh>
            )}
          </group>
        )
      })}
      {/* 단청 띠 */}
      <mesh position={[0, 2.85, 0]}>
        <cylinderGeometry args={[1.98, 1.98, 0.4, 6, 1, true]} />
        <meshStandardMaterial map={band} side={THREE.DoubleSide} roughness={0.8} />
      </mesh>
      {/* 기와지붕: 넓고 낮은 처마 위에 가파른 지붕, 꼭대기 꼭지. 처마 귀마다 들린 끝 */}
      <mesh position={[0, 3.3, 0]} castShadow>
        <cylinderGeometry args={[2.05, 3.05, 0.5, 6]} />
        <meshStandardMaterial color={tile} roughness={0.8} flatShading />
      </mesh>
      <mesh position={[0, 4.2, 0]} castShadow>
        <coneGeometry args={[2.1, 1.3, 6]} />
        <meshStandardMaterial color={tile} roughness={0.8} flatShading />
      </mesh>
      <mesh position={[0, 4.95, 0]}>
        <sphereGeometry args={[0.16, 10, 8]} />
        <meshStandardMaterial color="#6b6f73" />
      </mesh>
      {HEX.map((a) => (
        <mesh key={a} position={[Math.sin(a) * 3.1, 3.2, Math.cos(a) * 3.1]} rotation={[Math.cos(a) * 0.6, 0, -Math.sin(a) * 0.6]}>
          <coneGeometry args={[0.12, 0.5, 5]} />
          <meshStandardMaterial color={tile} flatShading />
        </mesh>
      ))}
    </group>
  )
}
