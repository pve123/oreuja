import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { BUILDING_UNIT, type Terrain, type Trail } from '../lib/data'
import { addHanok } from './hanok'
import { daylight } from '../lib/daylight'
import { samplePhoto, usePhotos } from '../lib/photo-map'

/** 건물을 이 크기(m)의 칸으로 나눠 메시를 따로 만든다. 화면 밖 칸은 그리지 않게 된다 */
const TILE = 1000
/** 등산로에서 이만큼(m) 안에 꼭짓점이 드는 건물은 세우지 않는다. 들머리 골목에서 카메라가 벽 속으로 들어가지 않게 */
const TRAIL_CLEARANCE = 9
/** 벽 아래쪽을 이만큼 어둡게 칠해 건물이 땅에 붙어 보이게 한다 */
const WALL_FOOT_SHADE = 0.72
/** 지붕에 위성사진 색을 섞는 정도 (0~1). 위에서 내려다본 동네 색이 실제와 비슷해진다 */
const ROOF_PHOTO_MIX = 0.65

/** 건물 종류별 벽 색. 순서는 scripts/buildings.mjs 의 KIND 번호다 (단독주택, 연립, 아파트, 일반 건물, 고층, 부속 건물) */
const PALETTE = ['#d9cdbd', '#cfc6ba', '#e6e3dc', '#c7c9cc', '#aab6c4', '#b9b2a6'].map((c) => new THREE.Color(c))

/** 건물 종류별로 밤에 불이 켜진 창의 비율. 순서는 PALETTE 와 같다. 부속 건물은 불을 켜지 않는다 */
const LIT_WINDOWS = [0.24, 0.31, 0.48, 0.27, 0.5, 0]
/** 창 한 칸의 너비와 층 높이(m) */
const WINDOW_WIDTH = 3
const FLOOR_HEIGHT = 3.2

/** 창에 불이 켜진 정도 0~1. 모든 건물이 함께 쓰고, 매 프레임 하늘(daylight)에 맞춘다 */
const cityLights = { value: 0 }

/**
 * 벽에 창 불빛을 그리는 재질. 창마다 메시를 만들지 않고 벽 좌표(aWindow: 가로 창 번호, 층, 켜진 비율)로 셰이더가 칠한다.
 * 창이 화면 한 점보다 작아지는 먼 건물은 여러 칸을 묶어 한 점으로 켜, 움직일 때 자글거리지 않게 한다
 */
function createBuildingMaterial() {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCityLights = cityLights
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aWindow;\nvarying vec3 vWindow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWindow = aWindow;')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vWindow;
uniform float uCityLights;
float windowHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
vec2 windowPx = max(fwidth(vWindow.xy), vec2(1e-5));
if (vWindow.z > 0.0 && uCityLights > 0.001) {
  vec2 group = exp2(max(ceil(log2(windowPx * 1.2)), 0.0));
  vec2 cell = floor(vWindow.xy / group);
  vec2 inCell = fract(vWindow.xy);
  float pane = step(0.22, inCell.x) * step(inCell.x, 0.78) * step(0.28, inCell.y) * step(inCell.y, 0.78);
  // 멀어질수록 창 모양 대신 창이 차지하는 넓이만큼의 밝기를 쓴다
  pane = mix(pane, 0.4, smoothstep(0.15, 0.5, max(windowPx.x, windowPx.y)));
  float lit = step(windowHash(cell), vWindow.z * uCityLights);
  float tone = windowHash(cell + 71.0);
  // 전구색에서 주백색까지. 열에 하나쯤은 차가운 형광등이다
  vec3 lamp = mix(vec3(1.0, 0.42, 0.1), vec3(1.0, 0.68, 0.32), tone);
  if (tone > 0.9) lamp = vec3(0.6, 0.78, 1.0);
  // 대부분 은은하고 몇몇만 밝아야 야경이 고르게 하얘지지 않고 반짝인다
  float strength = 0.5 + 3.0 * pow(windowHash(cell + 137.0), 4.0);
  totalEmissiveRadiance += lamp * pane * lit * strength;
}
// 비율이 음수면 창이 아니라 아래에서 비추는 조명을 받는 벽과 지붕이다 (궁궐 전각)
if (vWindow.z < 0.0) totalEmissiveRadiance += mix(diffuseColor.rgb, vec3(0.45), 0.55) * vec3(1.0, 0.62, 0.26) * uCityLights * -vWindow.z;`,
      )
  }
  return material
}

/** 좌표로 정하는 0~1 값. 같은 건물은 늘 같은 색이 나오게 한다 */
const hash01 = (x: number, z: number) => {
  const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453
  return s - Math.floor(s)
}

/** 궁궐 전각과 겹지붕 전각의 종류 번호 (scripts/buildings.mjs 의 KIND) */
const HANOK = 6
const HANOK_DOUBLE = 7

export type Building = { kind: number; base: number; top: number; outline: THREE.Vector2[] }

/** buildings.bin 을 건물 목록으로 푼다. 한 채는 [꼭짓점 수, 종류, 바닥 높이, 건물 높이, x0, z0, …] 이다 */
function decode(data: Int16Array) {
  const list: Building[] = []
  for (let i = 0; i < data.length; ) {
    const n = data[i]
    const base = data[i + 2] / BUILDING_UNIT
    const outline: THREE.Vector2[] = []
    for (let k = 0; k < n; k++) outline.push(new THREE.Vector2(data[i + 4 + k * 2] / BUILDING_UNIT, data[i + 5 + k * 2] / BUILDING_UNIT))
    list.push({ kind: data[i + 1], base, top: base + data[i + 3] / BUILDING_UNIT, outline })
    i += 4 + n * 2
  }
  return list
}

/** 건물 여러 채를 벽과 지붕으로 이뤄진 메시 하나로 합친다. 색은 꼭짓점마다 칠한다 */
function mergeBuildings(buildings: Building[], roofColor: (b: Building) => THREE.Color | null) {
  const positions: number[] = []
  const normals: number[] = []
  const colors: number[] = []
  const windows: number[] = []
  const indices: number[] = []
  const wall = new THREE.Color()
  const roof = new THREE.Color()
  const push = (x: number, y: number, z: number, nx: number, ny: number, nz: number, c: THREE.Color, shade: number, column = 0, floor = 0, lit = 0) => {
    positions.push(x, y, z)
    normals.push(nx, ny, nz)
    colors.push(c.r * shade, c.g * shade, c.b * shade)
    windows.push(column, floor, lit)
  }
  for (const b of buildings) {
    if (b.kind >= HANOK) {
      addHanok(b, b.kind === HANOK_DOUBLE, (corners, normal, color, glow) => {
        const at = positions.length / 3
        for (const p of corners) push(p.x, p.y, p.z, normal.x, normal.y, normal.z, color, 1, 0, 0, -glow)
        for (let k = 2; k < corners.length; k++) indices.push(at, at + k - 1, at + k)
      })
      continue
    }
    const [first] = b.outline
    // 같은 종류라도 조금씩 밝기를 달리해 동네가 한 덩어리로 보이지 않게 한다
    wall.copy(PALETTE[b.kind] ?? PALETTE[3]).multiplyScalar(0.88 + hash01(first.x, first.y) * 0.2)
    const photo = roofColor(b)
    roof.copy(wall).multiplyScalar(0.82)
    if (photo) roof.lerp(photo, ROOF_PHOTO_MIX)

    // 건물마다 불 켜진 창의 비율을 달리해, 환한 건물과 캄캄한 건물이 섞이게 한다
    const lit = (LIT_WINDOWS[b.kind] ?? 0) * (0.3 + hash01(first.y, first.x) * 1.4)

    // 벽: 변마다 네모 하나. 꼭짓점 순서가 한 방향이라 법선은 늘 바깥을 본다
    for (let k = 0; k < b.outline.length; k++) {
      const p = b.outline[k]
      const q = b.outline[(k + 1) % b.outline.length]
      const len = Math.hypot(q.x - p.x, q.y - p.y) || 1
      const nx = -(q.y - p.y) / len
      const nz = (q.x - p.x) / len
      const at = positions.length / 3
      // 창이 벽 끝에서 잘리지 않게 벽 길이에 맞춰 칸 수를 정한다. 벽마다 다른 번호에서 시작해 불 켜진 자리가 겹치지 않는다
      const from = Math.floor(hash01(p.x, p.y) * 2000)
      const to = from + Math.max(1, Math.round(len / WINDOW_WIDTH))
      const floors = Math.max(1, Math.round((b.top - b.base) / FLOOR_HEIGHT))
      push(p.x, b.base, p.y, nx, 0, nz, wall, WALL_FOOT_SHADE, from, 0, lit)
      push(q.x, b.base, q.y, nx, 0, nz, wall, WALL_FOOT_SHADE, to, 0, lit)
      push(q.x, b.top, q.y, nx, 0, nz, wall, 1, to, floors, lit)
      push(p.x, b.top, p.y, nx, 0, nz, wall, 1, from, floors, lit)
      indices.push(at, at + 2, at + 1, at, at + 3, at + 2)
    }

    // 지붕: 윤곽을 삼각형으로 나눈다 (오목한 ㄱ·ㄷ 자 건물도 된다)
    const at = positions.length / 3
    for (const p of b.outline) push(p.x, b.top, p.y, 0, 1, 0, roof, 1)
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(b.outline, [])) indices.push(at + i, at + k, at + j)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setAttribute('aWindow', new THREE.Float32BufferAttribute(windows, 3))
  geometry.setIndex(indices)
  geometry.computeBoundingSphere()
  return geometry
}

/**
 * 산 둘레 시가지의 건물 (인왕산처럼 도심에 있는 산만 데이터가 있다).
 * 멀리서 보는 풍경이라 색만 칠한 상자로 세우고 해가 지면 창에 불을 켠다. 그림자는 드리우지 않는다. 부딪히지도 않는다
 */
export function Buildings({ terrain, trail }: { terrain: Terrain; trail: Trail }) {
  const photo = usePhotos((s) => s.base)

  const geometries = useMemo(() => {
    if (!terrain.buildings) return []
    // 등산로 점을 칸에 나눠 담아, 길에 바짝 붙은 건물을 빨리 가려낸다
    const near = new Set<string>()
    const cell = (v: number) => Math.floor(v / TRAIL_CLEARANCE)
    for (const [x, , z] of trail.data.points) {
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) near.add(`${cell(x) + dx},${cell(z) + dz}`)
    }
    const tiles = new Map<string, Building[]>()
    for (const b of decode(terrain.buildings)) {
      if (b.outline.some((p) => near.has(`${cell(p.x)},${cell(p.y)}`))) continue
      const key = `${Math.floor(b.outline[0].x / TILE)},${Math.floor(b.outline[0].y / TILE)}`
      if (!tiles.has(key)) tiles.set(key, [])
      tiles.get(key)!.push(b)
    }
    const sampled = new THREE.Color()
    const roofColor = (b: Building) => {
      if (!photo) return null
      // 윤곽 꼭짓점들의 가운데에서 사진 색을 읽는다
      let [x, z] = [0, 0]
      for (const p of b.outline) {
        x += p.x
        z += p.y
      }
      const rgb = samplePhoto([photo], x / b.outline.length, z / b.outline.length)
      return rgb ? sampled.setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, THREE.SRGBColorSpace) : null
    }
    return [...tiles.values()].map((list) => mergeBuildings(list, roofColor))
  }, [terrain.buildings, trail, photo])

  useEffect(() => () => geometries.forEach((g) => g.dispose()), [geometries])

  const material = useMemo(() => createBuildingMaterial(), [])
  useEffect(() => () => material.dispose(), [material])
  useFrame(() => {
    cityLights.value = daylight.cityLights
  })

  return (
    <>
      {geometries.map((geometry, i) => (
        <mesh key={i} geometry={geometry} material={material} receiveShadow />
      ))}
    </>
  )
}
