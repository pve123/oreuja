import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { daylight } from '../lib/daylight'
import type { Terrain } from '../lib/data'
import { toScene } from '../lib/summit'
import { fogAs } from './fog'
import { SeoulTower } from './NamsanTower'
import { SEOUL_TOWER } from './seoul-tower'

/** public/data/seoul-far.bin 의 범위와 칸 수. 값은 해발 0.1m 단위다 (scripts/far-terrain.mjs 의 FAR 와 같아야 한다) */
const FAR = { south: 37.36, north: 37.76, west: 126.76, east: 127.24, width: 267, height: 278 }
/** public/data/bukhansan-far.bin 의 범위와 칸 수. 단위는 FAR 와 같다 (scripts/far-terrain.mjs 의 RIDGE 와 같아야 한다) */
const RIDGE = { south: 37.634, north: 37.678, west: 126.943, east: 127.006, width: 186, height: 165 }
/** 북한산 능선 밑에 깔리는 성긴 땅은 능선 위로 비어져 나오지 않게 이만큼(m) 내린다 */
const RIDGE_SINK = 200
/** 가까운 지형과 겹치는 곳은 이만큼(m) 안쪽까지만 그리고 아래로 내린다 */
const OVERLAP = 200
const SINK = 60
/** 한강 물길 (위도, 경도). 서쪽에서 동쪽으로 */
const RIVER = [[37.585, 126.82], [37.567, 126.865], [37.552, 126.893], [37.538, 126.918], [37.527, 126.94], [37.515, 126.957], [37.508, 126.978], [37.513, 126.995], [37.527, 127.012], [37.536, 127.028], [37.534, 127.045], [37.524, 127.062], [37.523, 127.085], [37.533, 127.103], [37.548, 127.117], [37.565, 127.14], [37.575, 127.18]]
const RIVER_HALF = 430
/** 높은 건물이 모인 곳 (위도, 경도, 반지름 m, 최고 높이 m) */
const CENTERS = [[37.567, 126.982, 1500, 150], [37.5, 127.032, 1800, 160], [37.523, 126.926, 1000, 190], [37.512, 127.09, 1500, 120], [37.508, 127.06, 1100, 170], [37.53, 126.968, 900, 150], [37.546, 126.95, 1100, 110]]
/** 먼 건물 수 */
const BUILDINGS = 11000

/** 먼 풍경의 안개. 거리에 따라 천천히 짙어진다. 랜드마크는 알아보기 쉽게 덜 받는다 */
const farFog = (base: number) => fogAs(`min(fogFactor, ${base.toFixed(2)} + 0.3 * smoothstep(4000.0, 25000.0, vFogDepth))`)
const LAND_FOG = farFog(0.22)
const LANDMARK_FOG = farFog(0)

/** 먼 땅과 건물, 밤에 켜지는 불빛 점을 만든다 */
function buildFar(terrain: Terrain, data: Uint16Array) {
  const { width: W, height: H } = FAR
  const a = toScene(terrain, FAR.north, FAR.west)
  const b = toScene(terrain, FAR.south, FAR.east)
  const [dx, dz] = [(b.x - a.x) / (W - 1), (b.z - a.z) / (H - 1)]
  const river = RIVER.map(([lat, lon]) => toScene(terrain, lat, lon))
  const riverDistance = (x: number, z: number) => {
    let best = Infinity
    for (let i = 1; i < river.length; i++) {
      const [p, q] = [river[i - 1], river[i]]
      const [ux, uz] = [q.x - p.x, q.z - p.z]
      const t = THREE.MathUtils.clamp(((x - p.x) * ux + (z - p.z) * uz) / (ux * ux + uz * uz), 0, 1)
      best = Math.min(best, Math.hypot(x - p.x - ux * t, z - p.z - uz * t))
    }
    return best
  }
  // 북한산을 따로 그리면 그 자리의 성긴 땅을 내린다. 가장자리는 틈이 없게 겹쳐 둔다
  const [ra, rb] = [toScene(terrain, RIDGE.north, RIDGE.west), toScene(terrain, RIDGE.south, RIDGE.east)]
  const underRidge = (x: number, z: number) =>
    !!terrain.ridge && x > ra.x + OVERLAP && x < rb.x - OVERLAP && z > ra.z + OVERLAP && z < rb.z - OVERLAP
  const inside = (x: number, z: number, m: number) => x > terrain.minX + m && x < terrain.maxX - m && z > terrain.minZ + m && z < terrain.maxZ - m
  const at = (i: number, j: number) => data[THREE.MathUtils.clamp(j, 0, H - 1) * W + THREE.MathUtils.clamp(i, 0, W - 1)] / 10

  const positions = new Float32Array(W * H * 3)
  const colors = new Float32Array(W * H * 3)
  const index: number[] = []
  const [city, wood, water, c] = [new THREE.Color('#8b8c84'), new THREE.Color('#3c5733'), new THREE.Color('#4f86b5'), new THREE.Color()]
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const [x, z, k] = [a.x + i * dx, a.z + j * dz, (j * W + i) * 3]
    const h = at(i, j)
    const slope = Math.max(Math.abs(at(i + 1, j) - at(i - 1, j)), Math.abs(at(i, j + 1) - at(i, j - 1)))
    const wet = riverDistance(x, z) < RIVER_HALF
    positions.set([x, wet ? 4 : h - (inside(x, z, 0) ? SINK : underRidge(x, z) ? RIDGE_SINK : 0), z], k)
    c.copy(city).lerp(wood, THREE.MathUtils.smoothstep(h + slope * 1.5, 70, 130))
    if (wet) c.copy(water)
    colors.set([c.r, c.g, c.b], k)
    if (i < W - 1 && j < H - 1 && !(inside(x, z, OVERLAP) && inside(x + dx, z + dz, OVERLAP))) {
      const v = j * W + i
      index.push(v, v + W, v + 1, v + 1, v + W, v + W + 1)
    }
  }
  const land = new THREE.BufferGeometry()
  land.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  land.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  land.setIndex(index)
  land.computeVertexNormals()

  // 건물: 낮고 평평한 땅에 흩뿌린다. 자리와 높이는 실제가 아니다
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const { city: real } = terrain
  const centers = CENTERS.map(([lat, lon, r, top]) => ({ ...toScene(terrain, lat, lon), r, top }))
  const matrices: THREE.Matrix4[] = []
  const tints: THREE.Color[] = []
  const lights: number[] = []
  const lightColors: number[] = []
  const [q, up] = [new THREE.Quaternion(), new THREE.Vector3(0, 1, 0)]
  for (let tries = 0; matrices.length < BUILDINGS && tries < BUILDINGS * 12; tries++) {
    const angle = rnd() * Math.PI * 2
    const r = 2500 + 13500 * Math.sqrt(rnd())
    const [x, z] = [Math.sin(angle) * r, Math.cos(angle) * r]
    const [i, j] = [Math.round((x - a.x) / dx), Math.round((z - a.z) / dz)]
    if (i < 1 || j < 1 || i >= W - 1 || j >= H - 1 || inside(x, z, -40)) continue
    // 실제 건물이 선 곳에는 어림한 건물을 섞지 않는다
    if (real && x > real.minX && x < real.maxX && z > real.minZ && z < real.maxZ) continue
    const h = at(i, j)
    if (h > 75 || Math.abs(at(i + 1, j) - at(i - 1, j)) + Math.abs(at(i, j + 1) - at(i, j - 1)) > 28) continue
    if (riverDistance(x, z) < RIVER_HALF + 170) continue
    let tall = rnd() < 0.3 ? 45 + rnd() * 40 : 10 + rnd() * 22
    for (const n of centers) if (Math.hypot(x - n.x, z - n.z) < n.r && rnd() < 0.4) tall = n.top * (0.4 + rnd() * 0.6)
    const [w, d] = [26 + rnd() * 50, 18 + rnd() * 28]
    q.setFromAxisAngle(up, rnd() * Math.PI)
    matrices.push(new THREE.Matrix4().compose(new THREE.Vector3(x, h + tall / 2 - 4, z), q, new THREE.Vector3(w, tall + 8, d)))
    tints.push(new THREE.Color('#c9c5bb').multiplyScalar(0.7 + rnd() * 0.4))
    for (let n = 0; n < (tall > 45 ? 3 : 1); n++) {
      lights.push(x + (rnd() - 0.5) * w, h + tall * (0.3 + rnd() * 0.8) + 3, z + (rnd() - 0.5) * d)
      const s = 0.35 + 0.9 * rnd() ** 3
      if (rnd() > 0.88) lightColors.push(0.6 * s, 0.78 * s, s)
      else lightColors.push(s, (0.5 + rnd() * 0.25) * s, 0.24 * s)
    }
  }
  const glow = new THREE.BufferGeometry()
  glow.setAttribute('position', new THREE.Float32BufferAttribute(lights, 3))
  glow.setAttribute('color', new THREE.Float32BufferAttribute(lightColors, 3))
  const material = Object.assign(new THREE.MeshStandardMaterial({ roughness: 0.95 }), LAND_FOG)
  const boxes = new THREE.InstancedMesh(new THREE.BoxGeometry(), material, matrices.length)
  matrices.forEach((m, i) => {
    boxes.setMatrixAt(i, m)
    boxes.setColorAt(i, tints[i])
  })
  boxes.frustumCulled = false
  return { land, glow, boxes }
}

/** 북한산 능선. 높고 가파른 곳은 화강암 색으로 칠한다. 산 지형과 겹치는 칸은 그리지 않는다 */
function buildRidge(terrain: Terrain, data: Uint16Array) {
  const { width: W, height: H } = RIDGE
  const a = toScene(terrain, RIDGE.north, RIDGE.west)
  const b = toScene(terrain, RIDGE.south, RIDGE.east)
  const [dx, dz] = [(b.x - a.x) / (W - 1), (b.z - a.z) / (H - 1)]
  const at = (i: number, j: number) => data[THREE.MathUtils.clamp(j, 0, H - 1) * W + THREE.MathUtils.clamp(i, 0, W - 1)] / 10
  const inside = (x: number, z: number) => x > terrain.minX && x < terrain.maxX && z > terrain.minZ && z < terrain.maxZ
  const positions = new Float32Array(W * H * 3)
  const colors = new Float32Array(W * H * 3)
  const index: number[] = []
  const [wood, rock, c] = [new THREE.Color('#3c5733'), new THREE.Color('#b5aea2'), new THREE.Color()]
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const [x, z, v] = [a.x + i * dx, a.z + j * dz, j * W + i]
    const h = at(i, j)
    const slope = Math.hypot((at(i + 1, j) - at(i - 1, j)) / (2 * dx), (at(i, j + 1) - at(i, j - 1)) / (2 * dz))
    positions.set([x, h, z], v * 3)
    c.copy(wood).lerp(rock, THREE.MathUtils.smoothstep(slope, 0.75, 1.3) * THREE.MathUtils.smoothstep(h, 350, 550))
    colors.set([c.r, c.g, c.b], v * 3)
    if (i < W - 1 && j < H - 1 && !inside(x, z) && !inside(x + dx, z + dz)) index.push(v, v + W, v + 1, v + 1, v + W, v + W + 1)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

/** 랜드마크 자리와 바닥 해발(m). 자리와 건물 높이(555m, 252m)는 OpenStreetMap 에서 읽었다 */
const LOTTE_TOWER = { lat: 37.512549, lon: 127.102653, base: 20 }
const BUILDING_63 = { lat: 37.519824, lon: 126.940219, base: 12, size: [62, 252, 34] as const }
/** 실제보다 키운 배율. 8~14km 떨어져 있어 실제 크기로는 다른 건물과 구분하기 어렵다. 서울타워는 가늘어서 더 키운다 */
const LANDMARK_SCALE = 1.5
const SEOUL_TOWER_SCALE = 2
/** 위로 갈수록 좁아지는 롯데월드타워의 반지름과 높이(m) */
const LOTTE_PROFILE = [[37, -30], [36, 60], [33, 200], [27, 350], [19, 470], [11, 535], [7, 555], [0, 555]] as const

/**
 * 산 지형 범위 밖으로 보이는 서울: 실제 고도로 만든 땅과 한강, 어림한 시가지, 롯데월드타워와 63빌딩과 남산서울타워.
 * terrain.json 에 far 가 있는 산만 세우고, ridge 도 있으면 북한산 능선을 정밀하게 얹는다. 멀리서 보는 풍경이라 그림자도 충돌도 없다
 */
export function FarSkyline({ terrain }: { terrain: Terrain }) {
  const far = useMemo(() => terrain.far && buildFar(terrain, terrain.far), [terrain])
  const ridge = useMemo(() => terrain.far && terrain.ridge && buildRidge(terrain, terrain.ridge), [terrain])
  const lotteShape = useMemo(() => new THREE.LatheGeometry(LOTTE_PROFILE.map(([r, y]) => new THREE.Vector2(r, y)), 24), [])
  useEffect(
    () => () => {
      if (!far) return
      far.land.dispose()
      far.glow.dispose()
      far.boxes.geometry.dispose()
      ;(far.boxes.material as THREE.Material).dispose()
      far.boxes.dispose()
    },
    [far],
  )
  useEffect(() => () => lotteShape.dispose(), [lotteShape])
  useEffect(() => () => ridge?.dispose(), [ridge])
  const glow = useRef<THREE.PointsMaterial>(null)
  const lotte = useRef<THREE.MeshStandardMaterial>(null)
  const gold = useRef<THREE.MeshStandardMaterial>(null)
  useFrame(() => {
    if (!glow.current || !lotte.current || !gold.current) return
    glow.current.opacity = daylight.cityLights * (1 - daylight.overcast)
    lotte.current.emissiveIntensity = daylight.cityLights * 1.1
    gold.current.emissiveIntensity = daylight.cityLights * 0.9
  })
  if (!far) return null

  const place = (p: { lat: number; lon: number; base: number }, lift = 0): [number, number, number] => {
    const { x, z } = toScene(terrain, p.lat, p.lon)
    return [x, p.base + lift, z]
  }
  return (
    <>
      <mesh geometry={far.land}>
        <meshStandardMaterial {...LAND_FOG} vertexColors roughness={1} />
      </mesh>
      {ridge && (
        <mesh geometry={ridge}>
          <meshStandardMaterial {...LAND_FOG} vertexColors roughness={1} />
        </mesh>
      )}
      <primitive object={far.boxes} />
      <points geometry={far.glow}>
        <pointsMaterial ref={glow} vertexColors size={1.6} sizeAttenuation={false} transparent opacity={0} depthWrite={false} fog={false} />
      </points>
      <mesh geometry={lotteShape} position={place(LOTTE_TOWER)} scale={LANDMARK_SCALE}>
        <meshStandardMaterial ref={lotte} {...LANDMARK_FOG} color="#b9cbd8" emissive="#cfe4ff" roughness={0.35} />
      </mesh>
      <mesh position={place(BUILDING_63, (BUILDING_63.size[1] / 2) * LANDMARK_SCALE)} scale={LANDMARK_SCALE}>
        <boxGeometry args={[...BUILDING_63.size]} />
        <meshStandardMaterial ref={gold} {...LANDMARK_FOG} color="#c08a3e" emissive="#ffb04a" roughness={0.4} />
      </mesh>
      <group position={place(SEOUL_TOWER, -2)} scale={SEOUL_TOWER_SCALE}>
        <SeoulTower fog={LANDMARK_FOG} />
      </group>
    </>
  )
}
