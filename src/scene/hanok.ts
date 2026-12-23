import * as THREE from 'three'
import type { Building } from '../lib/buildings'

const WALL = new THREE.Color('#9c5140')
const ROOF = new THREE.Color('#47525a')
const STONE = new THREE.Color('#cfc8ba')
/** 밤에 조명을 받는 정도. 벽을 아래에서 비추므로 지붕은 조금만 밝다 */
const WALL_GLOW = 2.2
const ROOF_GLOW = 0.12
const STONE_GLOW = 0.8
/** 처마가 벽 밖으로 나온 길이(m) */
const EAVES = 2
/** 전체 높이에서 벽이 차지하는 비율. 나머지는 지붕이다 */
const WALL_RATIO = 0.5
/** 이보다 큰 겹지붕 전각(근정전)은 돌로 쌓은 넓은 단 위에 세운다 (용마루까지 m) */
const TERRACE_FROM = 21

type AddFace = (corners: THREE.Vector3[], normal: THREE.Vector3, color: THREE.Color, glow: number) => void

/** 윤곽을 감싸는 네모. 가장 긴 변에 나란히 놓는다 */
function boundingRect(outline: THREE.Vector2[]) {
  let along = new THREE.Vector2(1, 0)
  let longest = 0
  outline.forEach((p, i) => {
    const edge = outline[(i + 1) % outline.length].clone().sub(p)
    if (edge.length() > longest) {
      longest = edge.length()
      along = edge.normalize()
    }
  })
  const across = new THREE.Vector2(-along.y, along.x)
  const us = outline.map((p) => p.dot(along))
  const vs = outline.map((p) => p.dot(across))
  const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)]
  const rect = { along, across, u: (u0 + u1) / 2, v: (v0 + v1) / 2, halfU: (u1 - u0) / 2, halfV: (v1 - v0) / 2 }
  // 용마루는 긴 쪽으로 놓인다
  if (rect.halfU >= rect.halfV) return rect
  return { along: across, across: along, u: rect.v, v: rect.u, halfU: rect.halfV, halfV: rect.halfU }
}

/** 궁궐 전각 한 채: 붉은 벽에 처마가 넓은 기와지붕. double 이면 지붕을 두 겹으로 올린다 */
export function addHanok(b: Building, double: boolean, addFace: AddFace) {
  const rect = boundingRect(b.outline)
  const at = (u: number, v: number, y: number) =>
    new THREE.Vector3(
      rect.along.x * (rect.u + u) + rect.across.x * (rect.v + v),
      y,
      rect.along.y * (rect.u + u) + rect.across.y * (rect.v + v),
    )
  const center = at(0, 0, b.base)
  /** 면 하나. 바깥(위쪽이나 가운데에서 먼 쪽)을 보게 꼭짓점 순서를 맞춘다 */
  const face = (corners: THREE.Vector3[], color: THREE.Color, glow: number) => {
    const normal = corners[1].clone().sub(corners[0]).cross(corners[2].clone().sub(corners[0])).normalize()
    const outward = Math.abs(normal.y) > 0.05 ? normal.y : normal.dot(corners[0].clone().sub(center))
    if (outward < 0) {
      corners.reverse()
      normal.negate()
    }
    addFace(corners, normal, color, glow)
  }
  /** 높이 y 에서 가운데로부터 u, v 만큼 떨어진 네 모서리 */
  const ring = (u: number, v: number, y: number) => [at(-u, -v, y), at(u, -v, y), at(u, v, y), at(-u, v, y)]
  /** 아래 네모와 위 네모를 옆면으로 잇는다 */
  const band = (low: THREE.Vector3[], high: THREE.Vector3[], color: THREE.Color, glow: number) => {
    for (let k = 0; k < 4; k++) {
      const next = (k + 1) % 4
      face([low[k].clone(), low[next].clone(), high[next].clone(), high[k].clone()], color, glow)
    }
  }
  const box = (u: number, v: number, y0: number, y1: number, color: THREE.Color, glow: number) => {
    band(ring(u, v, y0), ring(u, v, y1), color, glow)
    face(ring(u, v, y1), color, glow)
  }
  /** 처마에서 용마루로 갈수록 가팔라지는 지붕 */
  const roof = (u: number, v: number, y0: number, y1: number) => {
    const [eaveU, eaveV] = [u + EAVES, v + EAVES]
    const ridge = Math.max(0.5, eaveU - eaveV * 0.75)
    const middle = ring(eaveU - (eaveU - ridge) * 0.5, eaveV * 0.5, y0 + (y1 - y0) * 0.36)
    band(ring(eaveU, eaveV, y0), middle, ROOF, ROOF_GLOW)
    band(middle, ring(ridge, 0.3, y1), ROOF, ROOF_GLOW)
  }

  let { halfU, halfV } = rect
  let base = b.base
  const height = b.top - b.base
  if (double && height > TERRACE_FROM) {
    box(halfU + 10, halfV + 10, base, base + 2, STONE, STONE_GLOW)
    box(halfU + 5, halfV + 5, base + 2, base + 4, STONE, STONE_GLOW)
    base += 4
  }
  if (double) {
    const total = b.top - base
    box(halfU, halfV, base, base + total * 0.3, WALL, WALL_GLOW)
    roof(halfU, halfV, base + total * 0.3, base + total * 0.62)
    halfU *= 0.8
    halfV *= 0.72
    box(halfU, halfV, base + total * 0.3, base + total * 0.62, WALL, WALL_GLOW)
    roof(halfU, halfV, base + total * 0.6, b.top)
  } else {
    box(halfU, halfV, base, base + height * WALL_RATIO, WALL, WALL_GLOW)
    roof(halfU, halfV, base + height * WALL_RATIO, b.top)
  }
}
