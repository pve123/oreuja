import * as THREE from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { seededRandom } from '../../lib/random'

/** 둥근 바위 하나의 자리·크기·색 */
export type Blob = {
  pos: [number, number, number]
  scale: [number, number, number]
  rot?: [number, number, number]
  color?: string
  /** 아래(-)·위(+)를 이 높이에서 평평하게 자른다 (단위 구 기준) */
  flatBottom?: number
  flatTop?: number
}

/** 색을 따로 주지 않은 바위에 돌아가며 칠하는 화강암 색 */
export const ROCK_COLORS = ['#b3ab9f', '#a9a195', '#bcb4a7', '#a0988c']

/** 바위 겉에 팬 짙은 구멍·틈 */
export const HOLLOW_COLOR = '#45403a'

const blobCache = new Map<string, THREE.BufferGeometry>()

/** 둥근 화강암 덩어리. 단위 구를 부드러운 물결로 울퉁불퉁하게 하고, 필요하면 위아래를 평평하게 자른다 */
export function blobGeometry(seed: number, flatBottom = -2, flatTop = 2) {
  const key = `${seed}:${flatBottom}:${flatTop}`
  const hit = blobCache.get(key)
  if (hit) return hit
  const base = new THREE.IcosahedronGeometry(1, 3)
  base.deleteAttribute('normal')
  base.deleteAttribute('uv')
  const geo = mergeVertices(base)
  const rand = seededRandom(seed)
  const [a, b, c, d] = [rand() * 6, rand() * 6, rand() * 6, rand() * 6]
  const pos = geo.attributes.position as THREE.BufferAttribute
  const v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const n = Math.sin(2.3 * v.x + a) * Math.sin(2.1 * v.y + b) * Math.sin(2.5 * v.z + c) * 0.1 + Math.sin(5.1 * v.x + 4.3 * v.z + d) * 0.035
    v.multiplyScalar(1 + n)
    v.y = THREE.MathUtils.clamp(v.y, flatBottom, flatTop)
    pos.setXYZ(i, v.x, v.y, v.z)
  }
  geo.computeVertexNormals()
  blobCache.set(key, geo)
  return geo
}
