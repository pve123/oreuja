import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { canvasTexture } from '../../lib/canvas-texture'
import { FORTRESS } from '../../lib/landmarks'
import { Matte } from './parts'
import { ashlarTexture, hipRoofGeometry } from './shared-shapes'

const { half: FORT_HALF, spring: FORT_SPRING, wall: FORT_WALL, top: FORT_TOP, depth: FORT_DEPTH } = FORTRESS

/** 산성 대문 성벽 단면: 홍예 문구멍이 뚫린 긴 벽. 바닥은 비탈에 묻히게 2m 내린다 */
function fortressShape() {
  const s = new THREE.Shape()
  s.moveTo(-FORT_WALL, -2)
  s.lineTo(-FORT_HALF, -2)
  s.lineTo(-FORT_HALF, FORT_SPRING)
  s.absarc(0, FORT_SPRING, FORT_HALF, Math.PI, 0, true)
  s.lineTo(FORT_HALF, -2)
  s.lineTo(FORT_WALL, -2)
  s.lineTo(FORT_WALL, FORT_TOP)
  s.lineTo(-FORT_WALL, FORT_TOP)
  s.closePath()
  return new THREE.ExtrudeGeometry(s, { depth: FORT_DEPTH, bevelEnabled: false, curveSegments: 16 }).translate(0, 0, -FORT_DEPTH / 2)
}

/**
 * 산성 대문 (북한산성 대동문, 한양도성 숙정문). 마름돌 성벽에 홍예 문이 뚫리고, 성벽 위에는 흰 여장이 늘어서며,
 * 문 위에는 붉은 기둥과 단청 띠, 우진각 기와지붕을 얹은 문루가 선다. 문루 앞에 title 을 쓴 현판을 단다
 */
export function FortressGate({ title }: { title: string }) {
  const wall = useMemo(() => fortressShape(), [])
  const ashlar = useMemo(() => ashlarTexture(), [])
  useEffect(() => () => ashlar.dispose(), [ashlar])
  const hip = useMemo(() => hipRoofGeometry(), [])
  const board = useMemo(
    () =>
      canvasTexture(192, 64, (g) => {
        g.fillStyle = '#1f1d1b'
        g.fillRect(0, 0, 192, 64)
        g.fillStyle = '#f1e6c8'
        g.font = 'bold 40px serif'
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText(title, 96, 34)
      }),
    [title],
  )
  useEffect(() => () => board.dispose(), [board])
  const red = '#a8322c'
  const tile = '#3f444a'
  return (
    <group>
      <mesh geometry={wall} castShadow receiveShadow>
        <Matte color="#ffffff" map={ashlar} />
      </mesh>
      {/* 여장: 앞뒤 가장자리에 흰 담을 늘어세우고 사이를 조금씩 띄운다. 문루 자리는 비운다 */}
      {[-1, 1].flatMap((side) =>
        Array.from({ length: 10 }, (_, i) => -FORT_WALL + 0.9 + i * 1.9)
          .filter((x) => Math.abs(x) > 3.3)
          .map((x) => (
            <mesh key={`${side}:${x}`} position={[x, FORT_TOP + 0.45, side * (FORT_DEPTH / 2 - 0.25)]} castShadow>
              <boxGeometry args={[1.6, 0.9, 0.45]} />
              <Matte color="#e8e6df" />
            </mesh>
          )),
      )}
      {/* 문루 */}
      <group position={[0, FORT_TOP, 0]}>
        <mesh position={[0, 0.1, 0]} receiveShadow>
          <boxGeometry args={[6, 0.2, 3.4]} />
          <Matte color="#9d968a" />
        </mesh>
        {[-2.4, -0.8, 0.8, 2.4].flatMap((x) =>
          [-1.15, 1.15].map((z) => (
            <mesh key={`${x}:${z}`} position={[x, 1.25, z]} castShadow>
              <cylinderGeometry args={[0.14, 0.15, 2.1, 10]} />
              <Matte color={red} roughness={0.7} />
            </mesh>
          )),
        )}
        <mesh position={[0, 2.45, 0]}>
          <boxGeometry args={[5.4, 0.4, 2.7]} />
          <Matte color="#2f8f6a" />
        </mesh>
        <mesh position={[0, 2.45, 1.37]}>
          <planeGeometry args={[1.5, 0.5]} />
          <Matte color="#ffffff" map={board} />
        </mesh>
        <mesh position={[0, 2.75, 0]} castShadow>
          <boxGeometry args={[7, 0.18, 4.2]} />
          <Matte color={tile} flatShading />
        </mesh>
        <mesh geometry={hip} position={[0, 3.45, 0]} scale={[4.6, 1.3, 2.9]} castShadow>
          <Matte color={tile} flatShading />
        </mesh>
      </group>
    </group>
  )
}
