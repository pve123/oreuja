// 수치지형도(DXF)의 건물 윤곽으로 산 둘레 시가지의 상자 건물 데이터를 만든다.
// 도심 한가운데 있는 산(인왕산 등)은 둘레가 모두 건물이라, 건물이 없으면 풍경이 텅 비어 보인다.
//  - 윤곽: 국토지리정보원 1:5,000 수치지형도의 건물 레이어 (scripts/contour-dem.mjs 의 parseDxf 가 읽는다)
//  - 높이: 수치지형도에는 층수가 없다. OpenStreetMap 에 층수가 적힌 건물(주로 고층)은 그 값을 쓰고,
//          나머지는 건물 종류와 바닥 넓이로 어림한다
import { tm5186ToLatLon } from './contour-dem.mjs'

/** 이보다 좁은 건물(㎡)은 뺀다. 창고·초소 같은 것이라 멀리서 보이지 않고 수만 늘린다 */
const MIN_AREA = 30
/** 한 층 높이(m) */
const FLOOR = 3.2
/** 윤곽을 줄일 때 이만큼(m)까지 벗어나도 된다. 멀리서 보는 풍경이라 작은 굴곡은 필요 없다 */
const SIMPLIFY = 1.2
/** 좌표와 높이를 정수로 담을 때 곱하는 값. 1 이 0.25m 다 (src/lib/data.ts 의 BUILDING_UNIT 과 같아야 한다) */
const UNIT = 4

/** 건물 종류. 번호가 그대로 파일에 들어가고 화면에서 색을 고르는 데 쓴다 (src/scene/Buildings.tsx 의 PALETTE 순서).
 * hanok 과 hanokDouble 은 색 대신 기와지붕 전각 모양을 고른다 (src/scene/hanok.ts) */
export const KIND = { house: 0, villa: 1, apartment: 2, general: 3, tower: 4, shed: 5, hanok: 6, hanokDouble: 7 }
/** 궁궐 담장 안이라도 이보다 넓으면(㎡) 전각이 아니라 박물관 같은 현대 건물로 본다 */
const HANOK_MAX_AREA = 1700
/** 그런 현대 건물의 층수. 궁궐 둘레라 낮게 지었다 */
const PALACE_MODERN_FLOORS = 3

/**
 * 수치지형도 레이어별 어림 층수. 레이어 뜻은 도엽의 넓이 분포로 짐작했다.
 * B0014112 는 넓이 중앙값 64㎡ 로 단독주택, B0014113 은 157㎡ 로 연립주택, B0014115 는 551㎡ 에 꼭짓점이 많아 아파트,
 * B0014116·B0014118 은 대부분 30㎡ 미만인 부속 건물이다
 */
function guess(layer, area) {
  if (layer === 'B0014115') return { kind: KIND.apartment, floors: 15 }
  if (layer === 'B0014113') return { kind: KIND.villa, floors: 4 }
  if (layer === 'B0014112') return { kind: KIND.house, floors: 2 }
  if (layer === 'B0014111') {
    if (area > 1500) return { kind: KIND.general, floors: 8 }
    if (area > 300) return { kind: KIND.general, floors: 5 }
    return { kind: KIND.general, floors: 3 }
  }
  return { kind: KIND.shed, floors: 1 }
}

/** 좌표로 정하는 0~1 값. 같은 건물은 늘 같은 높이가 나오게 한다 */
const hash01 = (x, z) => {
  const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453
  return s - Math.floor(s)
}

/** 닫힌 다각형의 넓이. 반시계 방향이면 양수 (x 동쪽, z 남쪽이라 화면에서 보면 시계 방향) */
function signedArea(pts) {
  let a = 0
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]
    const q = pts[(i + 1) % pts.length]
    a += p.x * q.z - q.x * p.z
  }
  return a / 2
}

function pointInPolygon(x, z, pts) {
  let inside = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i]
    const b = pts[j]
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside
  }
  return inside
}

/** 닫힌 윤곽에서 거의 일직선 위에 있는 점을 뺀다 (Douglas–Peucker). 가장 먼 두 점을 고정하고 양쪽을 따로 줄인다 */
function simplify(pts, tolerance) {
  if (pts.length <= 4) return pts
  let far = 0
  let farDist = -1
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i].x - pts[0].x, pts[i].z - pts[0].z)
    if (d > farDist) [far, farDist] = [i, d]
  }
  const reduce = (chain) => {
    if (chain.length <= 2) return chain
    const [a, b] = [chain[0], chain[chain.length - 1]]
    const len = Math.hypot(b.x - a.x, b.z - a.z) || 1
    let worst = 0
    let worstDist = -1
    for (let i = 1; i < chain.length - 1; i++) {
      const d = Math.abs((b.x - a.x) * (a.z - chain[i].z) - (a.x - chain[i].x) * (b.z - a.z)) / len
      if (d > worstDist) [worst, worstDist] = [i, d]
    }
    if (worstDist <= tolerance) return [a, b]
    return [...reduce(chain.slice(0, worst + 1)).slice(0, -1), ...reduce(chain.slice(worst))]
  }
  const first = reduce(pts.slice(0, far + 1))
  const second = reduce([...pts.slice(far), pts[0]])
  const out = [...first.slice(0, -1), ...second.slice(0, -1)]
  return out.length >= 3 ? out : pts
}

/**
 * @param sheets       parseDxf 결과 배열
 * @param toLocal      (lat, lon) → { x, z } 로컬 좌표(m)
 * @param extent       { minX, maxX, minZ, maxZ } 지형 범위(로컬 m). 밖의 건물은 뺀다
 * @param sampleHeight (x, z) → 땅 높이(m)
 * @param levels       층수를 아는 건물 [{ x, z, floors }] (로컬 좌표). 윤곽 안에 이 점이 들면 그 층수를 쓴다
 * @param palace       궁궐 { boundary: [[lat, lon], …], halls: [{ at: [lat, lon], height, double }] } (없으면 생략). 담장 안은 전각으로 세운다
 * @param keep         ({ x, z, kind, area }) → 세울지. 멀리 있는 작은 건물을 뺄 때 쓴다 (없으면 모두 세운다)
 * @returns { data: Int16Array, count, withLevels, triangles }
 *   data 는 건물마다 [꼭짓점 수, 종류, 바닥 높이, 건물 높이, x0, z0, x1, z1, …] 를 이어 붙인 것이고 길이는 모두 UNIT 을 곱한 정수다
 */
export function buildBuildings({ sheets, toLocal, extent, sampleHeight, levels, palace, keep }) {
  const walls = palace?.boundary.map(([lat, lon]) => toLocal(lat, lon))
  const halls = palace?.halls.map((h) => ({ ...h, ...toLocal(...h.at) })) ?? []
  // 층수 점을 50m 칸에 나눠 담아 윤곽마다 가까운 것만 본다
  const CELL = 50
  const cells = new Map()
  for (const p of levels) {
    const key = `${Math.floor(p.x / CELL)},${Math.floor(p.z / CELL)}`
    if (!cells.has(key)) cells.set(key, [])
    cells.get(key).push(p)
  }

  const out = []
  const seen = new Set()
  let count = 0
  let withLevels = 0
  let triangles = 0
  for (const sheet of sheets) {
    for (const b of sheet.buildings) {
      let pts = b.pts.map((p) => {
        const { lat, lon } = tm5186ToLatLon(p.x, p.y)
        return toLocal(lat, lon)
      })
      // 끝점이 첫 점과 같으면 뺀다
      const [first, last] = [pts[0], pts[pts.length - 1]]
      if (Math.hypot(first.x - last.x, first.z - last.z) < 0.05) pts = pts.slice(0, -1)
      if (pts.length < 3) continue
      const area = Math.abs(signedArea(pts))
      if (area < MIN_AREA) continue

      let [minX, maxX, minZ, maxZ] = [Infinity, -Infinity, Infinity, -Infinity]
      for (const p of pts) {
        minX = Math.min(minX, p.x)
        maxX = Math.max(maxX, p.x)
        minZ = Math.min(minZ, p.z)
        maxZ = Math.max(maxZ, p.z)
      }
      if (minX < extent.minX || maxX > extent.maxX || minZ < extent.minZ || maxZ > extent.maxZ) continue
      // 도엽이 맞닿는 곳에 같은 건물이 두 번 들어 있으면 하나만 쓴다
      const id = `${Math.round(minX)},${Math.round(minZ)},${Math.round(maxX)},${Math.round(maxZ)}`
      if (seen.has(id)) continue
      seen.add(id)

      let { kind, floors } = guess(b.layer, area)
      let known = null
      for (let cx = Math.floor(minX / CELL); cx <= Math.floor(maxX / CELL) && !known; cx++) {
        for (let cz = Math.floor(minZ / CELL); cz <= Math.floor(maxZ / CELL) && !known; cz++) {
          known = cells.get(`${cx},${cz}`)?.find((p) => pointInPolygon(p.x, p.z, pts)) ?? null
        }
      }
      /** 전각이면 용마루까지의 높이(m) */
      let hallHeight = 0
      const [midX, midZ] = [(minX + maxX) / 2, (minZ + maxZ) / 2]
      if (walls && pointInPolygon(midX, midZ, walls)) {
        if (area > HANOK_MAX_AREA) floors = PALACE_MODERN_FLOORS
        else {
          const hall = halls.find((h) => h.x > minX && h.x < maxX && h.z > minZ && h.z < maxZ)
          kind = hall?.double ? KIND.hanokDouble : KIND.hanok
          hallHeight = hall?.height ?? 5 + Math.min(4, Math.sqrt(area) * 0.15)
        }
      } else if (known) {
        floors = known.floors
        if (floors >= 10 && kind !== KIND.apartment) kind = KIND.tower
      } else {
        // 어림한 높이가 모두 같으면 지붕선이 자로 그은 듯해서 건물마다 ±20% 흔든다
        floors *= 0.8 + hash01(minX, minZ) * 0.4
      }

      if (keep && !keep({ x: midX, z: midZ, kind, area })) continue
      if (known) withLevels++
      pts = simplify(pts, SIMPLIFY)
      // 꼭짓점 순서를 한 방향으로 맞춰 벽이 늘 바깥을 보게 한다
      if (signedArea(pts) < 0) pts.reverse()

      // 비탈에 선 건물이 뜨지 않게 가장 낮은 땅에서 시작하고, 가장 높은 땅 위로 층수만큼 올린다
      let low = Infinity
      let high = -Infinity
      for (const p of pts) {
        const h = sampleHeight(p.x, p.z)
        low = Math.min(low, h)
        high = Math.max(high, h)
      }
      const base = low - 0.5
      const height = high - base + (hallHeight || floors * FLOOR)

      out.push(pts.length, kind, Math.round(base * UNIT), Math.round(height * UNIT))
      for (const p of pts) out.push(Math.round(p.x * UNIT), Math.round(p.z * UNIT))
      count++
      // 벽은 변마다 삼각형 2개, 지붕은 꼭짓점 수 - 2 개
      triangles += pts.length * 2 + pts.length - 2
    }
  }
  return { data: Int16Array.from(out), count, withLevels, triangles }
}
