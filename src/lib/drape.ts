import * as THREE from 'three'
import { gridAt, meshHeight, type Terrain } from './data'

/** 자르는 선에 이만큼(격자 칸) 가까운 꼭짓점은 선 위에 있는 것으로 본다 */
const ON_LINE = 1e-5

/**
 * 땅에 붙인 띠를 땅 모양대로 나눈다. 지형은 7.5m 칸을 대각선으로 나눈 삼각형이라, 띠의 삼각형이 그 경계를 가로지르면
 * 봉긋한 땅이 띠를 뚫고 올라온다. 경계선마다 띠를 잘라 새 꼭짓점을 땅에 맞추면 띠가 어디서나 땅에서 lift 만큼 떠 있다.
 * 법선과 색, uv 는 자른 자리의 값을 이어서 써서 모양과 빛은 그대로다.
 */
export function drape(geo: THREE.BufferGeometry, terrain: Terrain, lift: number) {
  const names = Object.keys(geo.attributes)
  const data = names.map((n) => Array.from(geo.attributes[n].array as Float32Array))
  const sizes = names.map((n) => geo.attributes[n].itemSize)
  const position = data[names.indexOf('position')]
  const grid = (i: number) => gridAt(terrain, position[i * 3], position[i * 3 + 2])

  /** 꼭짓점 a 와 b 사이 t 자리에 새 꼭짓점을 더하고 번호를 돌려준다 */
  const between = (a: number, b: number, t: number) => {
    const id = position.length / 3
    data.forEach((values, k) => {
      for (let c = 0; c < sizes[k]; c++) {
        const from = values[a * sizes[k] + c]
        values.push(from + (values[b * sizes[k] + c] - from) * t)
      }
    })
    position[id * 3 + 1] = meshHeight(terrain, position[id * 3], position[id * 3 + 2]) + lift
    return id
  }

  // 지형 삼각형의 경계는 세 방향이다: 세로줄, 가로줄, 대각선. 저마다 이 값이 정수인 선이다
  const families = [(i: number) => grid(i).fx, (i: number) => grid(i).fz, (i: number) => grid(i).fx + grid(i).fz]
  const index: number[] = []
  const source = geo.index!
  for (let t = 0; t < source.count; t += 3) {
    let pieces = [[source.getX(t), source.getX(t + 1), source.getX(t + 2)]]
    for (const family of families) pieces = pieces.flatMap((piece) => splitAtIntegers(piece, family, between))
    for (const p of pieces) for (let k = 2; k < p.length; k++) index.push(p[0], p[k - 1], p[k])
  }

  const out = new THREE.BufferGeometry()
  names.forEach((n, k) => out.setAttribute(n, new THREE.Float32BufferAttribute(data[k], sizes[k])))
  out.setIndex(index)
  return out
}

/** 볼록한 조각을 value 가 정수인 선마다 자른다 */
function splitAtIntegers(piece: number[], value: (i: number) => number, between: (a: number, b: number, t: number) => number) {
  const values = piece.map(value)
  const last = Math.max(...values)
  const done: number[][] = []
  let rest = piece
  for (let line = Math.ceil(Math.min(...values) + ON_LINE); line < last - ON_LINE; line++) {
    const below: number[] = []
    const above: number[] = []
    rest.forEach((a, k) => {
      const b = rest[(k + 1) % rest.length]
      const [da, db] = [value(a) - line, value(b) - line]
      if (da < ON_LINE) below.push(a)
      if (da > -ON_LINE) above.push(a)
      if ((da < -ON_LINE && db > ON_LINE) || (da > ON_LINE && db < -ON_LINE)) {
        const cut = between(a, b, da / (da - db))
        below.push(cut)
        above.push(cut)
      }
    })
    if (below.length > 2) done.push(below)
    rest = above
  }
  if (rest.length > 2) done.push(rest)
  return done
}
