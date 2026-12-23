import * as THREE from 'three'
import { BUILDING_UNIT, type Terrain, type Trail } from './data'

/** 등산로에서 이만큼(m) 안에 꼭짓점이 드는 건물은 세우지 않는다. 들머리 골목에서 카메라가 벽 속으로 들어가지 않게 */
const TRAIL_CLEARANCE = 9

/** 건물 한 채. outline 은 바닥 윤곽(x, z)이고 kind 는 scripts/buildings.mjs 의 KIND 번호다 */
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

/** 이 코스에 세우는 건물. 화면(scene/Buildings)과 충돌체(scene/Colliders)가 같은 목록을 써야 보이지 않는 벽이 생기지 않는다 */
export function standingBuildings(terrain: Terrain, trail: Trail): Building[] {
  if (!terrain.buildings) return []
  // 등산로 점을 칸에 나눠 담아, 길에 바짝 붙은 건물을 빨리 가려낸다
  const near = new Set<string>()
  const cell = (v: number) => Math.floor(v / TRAIL_CLEARANCE)
  for (const [x, , z] of trail.data.points) {
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) near.add(`${cell(x) + dx},${cell(z) + dz}`)
  }
  return decode(terrain.buildings).filter((b) => !b.outline.some((p) => near.has(`${cell(p.x)},${cell(p.y)}`)))
}

/** 지붕을 이루는 삼각형의 꼭짓점 번호 (오목한 ㄱ·ㄷ 자 건물도 된다) */
export const roofTriangles = (b: Building) => THREE.ShapeUtils.triangulateShape(b.outline, [])

/** 건물 한 채의 벽과 지붕으로 만든 충돌체 trimesh */
export function buildingMesh(b: Building) {
  const n = b.outline.length
  const vertices = new Float32Array([...b.outline.flatMap((p) => [p.x, b.base, p.y]), ...b.outline.flatMap((p) => [p.x, b.top, p.y])])
  const indices: number[] = []
  for (let k = 0; k < n; k++) {
    const next = (k + 1) % n
    indices.push(k, n + next, next, k, n + k, n + next)
  }
  for (const [i, j, k] of roofTriangles(b)) indices.push(n + i, n + k, n + j)
  return { vertices, indices: new Uint32Array(indices) }
}
