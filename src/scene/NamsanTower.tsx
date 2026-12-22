import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { daylight } from '../lib/daylight'
import type { Terrain } from '../lib/data'
import { toScene } from '../lib/summit'

/** 남산서울타워 자리와 바닥 해발(m). 꼭대기 해발 479.7m 에서 탑 높이 236.7m 를 뺐다 (OpenStreetMap) */
const TOWER = { lat: 37.551176, lon: 126.988227, base: 243 }
/** 실제보다 키운 배율. 4.6km 떨어져 있어 실제 크기로는 폰에서 가는 선으로만 보인다 */
const TOWER_SCALE = 1.5
/** 남산 자락이 끝나는 반지름(m). 그 밖은 도시 뒤로 가라앉힌다 */
const HILL_RADIUS = 1300

/** 탑 몸통의 반지름과 높이(바닥에서 m) */
const SHAFT = [[13, 0], [13, 13], [5.5, 14], [4.4, 30], [3.8, 93]] as const
const POD = [[3.8, 92], [8, 96], [10.8, 100], [10.8, 111], [9.4, 112], [9.4, 121], [6, 126], [3, 130], [2.6, 137]] as const
/** 붉은색과 흰색을 번갈아 칠한 안테나 구간의 수 */
const ANTENNA_BANDS = 6
const ANTENNA = { from: 137, to: 236.7 }

/**
 * 안개를 덜 받게 한다. 장면의 안개를 그대로 받으면 4km 넘게 떨어진 남산이 안개색 한 가지로 칠해져,
 * 노을 때는 하늘보다 허옇게 뜨고 낮에는 탑이 하늘에 묻힌다
 */
const FOG_SHARE = 0.55
function thinFog(shader: THREE.WebGLProgramParametersWithUniforms) {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <fog_fragment>',
    THREE.ShaderChunk.fog_fragment.replace('fogColor, fogFactor', `fogColor, fogFactor * ${FOG_SHARE}`),
  )
}

const lathe = (profile: readonly (readonly [number, number])[]) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 20)

/** 동서로 길쭉한 남산 봉우리. 지형 범위 밖이라 멀리서 본 윤곽만 흉내 낸다 */
function hillGeometry() {
  const rings = 26
  const spokes = 64
  const positions: number[] = []
  const colors: number[] = []
  const index: number[] = []
  const color = new THREE.Color()
  for (let i = 0; i <= rings; i++) {
    for (let k = 0; k < spokes; k++) {
      const a = (k / spokes) * Math.PI * 2
      const r = (i / rings) * HILL_RADIUS
      const [x, z] = [Math.cos(a) * r, Math.sin(a) * r]
      const main = 215 * Math.exp(-((x / 520) ** 2) - (z / 360) ** 2)
      const west = 85 * Math.exp(-(((x + 560) / 260) ** 2) - ((z + 90) / 220) ** 2)
      const rough = (Math.sin(x * 0.021 + z * 0.013) + Math.sin(z * 0.034 - x * 0.017)) * 5 * Math.min(1, i / 5)
      const sink = 260 * THREE.MathUtils.smoothstep(r, 850, HILL_RADIUS)
      positions.push(x, 28 + main + west + rough - sink, z)
      color.set('#3f5a35').multiplyScalar(0.85 + 0.3 * Math.abs(Math.sin(x * 0.05) * Math.cos(z * 0.043)))
      colors.push(color.r, color.g, color.b)
      if (i < rings) {
        const next = (k + 1) % spokes
        const [p, q, s, t] = [i * spokes + k, i * spokes + next, (i + 1) * spokes + k, (i + 1) * spokes + next]
        index.push(p, q, s, q, t, s)
      }
    }
  }
  const hill = new THREE.BufferGeometry()
  hill.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  hill.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  hill.setIndex(index)
  hill.computeVertexNormals()
  return hill
}

/** 인왕산에서 남쪽 도심 너머로 보이는 남산과 서울타워. 밤에는 몸통에 푸른 조명이, 전망대에 불이 켜진다 */
export function NamsanTower({ terrain }: { terrain: Terrain }) {
  const shaft = useRef<THREE.MeshStandardMaterial>(null!)
  const pod = useRef<THREE.MeshStandardMaterial>(null!)
  const beacon = useRef<THREE.MeshStandardMaterial>(null!)
  const { x, z } = useMemo(() => toScene(terrain, TOWER.lat, TOWER.lon), [terrain])
  const geometry = useMemo(() => ({ hill: hillGeometry(), shaft: lathe(SHAFT), pod: lathe(POD) }), [])
  useEffect(() => () => Object.values(geometry).forEach((g) => g.dispose()), [geometry])
  const bands = Array.from({ length: ANTENNA_BANDS }, (_, i) => i)
  const bandHeight = (ANTENNA.to - ANTENNA.from) / ANTENNA_BANDS

  useFrame(() => {
    shaft.current.emissiveIntensity = daylight.cityLights * 1.6
    pod.current.emissiveIntensity = daylight.cityLights * 2.4
    beacon.current.emissiveIntensity = daylight.cityLights * 5
  })

  return (
    <group position={[x, 0, z]}>
      <mesh geometry={geometry.hill}>
        <meshStandardMaterial onBeforeCompile={thinFog} vertexColors roughness={1} />
      </mesh>
      <group position={[0, TOWER.base - 2, 0]} scale={TOWER_SCALE}>
        <mesh geometry={geometry.shaft}>
          <meshStandardMaterial onBeforeCompile={thinFog} ref={shaft} color="#e9e7e1" emissive="#2f8cff" side={THREE.DoubleSide} />
        </mesh>
        <mesh geometry={geometry.pod}>
          <meshStandardMaterial onBeforeCompile={thinFog} ref={pod} color="#d5d8da" emissive="#ffc27a" side={THREE.DoubleSide} />
        </mesh>
        {bands.map((i) => (
          <mesh key={i} position={[0, ANTENNA.from + bandHeight * (i + 0.5), 0]}>
            <cylinderGeometry args={[1.9 - (i + 1) * 0.22, 1.9 - i * 0.22, bandHeight, 8]} />
            <meshStandardMaterial onBeforeCompile={thinFog} color={i % 2 ? '#f2f2f2' : '#d0342c'} />
          </mesh>
        ))}
        <mesh position={[0, ANTENNA.to, 0]}>
          <sphereGeometry args={[2.2, 10, 8]} />
          <meshStandardMaterial onBeforeCompile={thinFog} ref={beacon} color="#d0342c" emissive="#ff2a1a" />
        </mesh>
      </group>
    </group>
  )
}
