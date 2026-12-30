import * as THREE from 'three'

type TerrainMeta = {
  width: number
  height: number
  minX: number
  maxX: number
  minZ: number
  maxZ: number
  minHeight: number
  maxHeight: number
  /** 로컬 좌표 (0, 0) 의 위경도 */
  origin: { lat: number; lon: number }
  /** 둘레 시가지 건물 파일(buildings.bin)이 있는지. 도심에 있는 산만 있다 */
  buildings?: boolean
  /** 건물 파일이 지형 범위 밖까지 덮으면 그 범위(m). 먼 서울의 어림한 건물은 여기에 세우지 않는다 (scripts/city-buildings.mjs) */
  city?: { minX: number; maxX: number; minZ: number; maxZ: number }
  /** 지형 범위 밖으로 먼 서울(seoul-far.bin)을 그리는지 */
  far?: boolean
  /** 먼 서울에 북한산 능선(bukhansan-far.bin)을 정밀하게 그리는지. far 와 함께 쓴다 */
  ridge?: boolean
  /**
   * terrain.bin 의 높이 저장 방식. uint16 은 minHeight~maxHeight 를 0~65535 로 나눠 담아 float32 의 절반 크기다
   * (높이 차 800m 산에서 한 칸 약 1.2cm). 없으면 float32
   */
  encoding?: 'float32' | 'uint16'
}

/** terrain.bin 을 높이(m) 배열로 푼다 */
function decodeHeights(meta: TerrainMeta, buf: ArrayBuffer): Float32Array {
  if (meta.encoding !== 'uint16') return new Float32Array(buf)
  const q = new Uint16Array(buf)
  const out = new Float32Array(q.length)
  const scale = (meta.maxHeight - meta.minHeight) / 65535
  for (let i = 0; i < q.length; i++) out[i] = meta.minHeight + q[i] * scale
  return out
}

/** buildings.bin 의 정수 1 이 몇 m 인지의 역수 (1 = 0.25m). scripts/buildings.mjs 의 UNIT 과 같아야 한다 */
export const BUILDING_UNIT = 4

/** 받아서 푼 지형. buildings 는 정수 배열 그대로 두고 src/scene/Buildings.tsx 가 푼다 */
export type Terrain = Omit<TerrainMeta, 'buildings' | 'far' | 'ridge'> & { heights: Float32Array; buildings?: Int16Array; far?: Uint16Array; ridge?: Uint16Array }

export type TrailData = {
  id: string
  mountain: string
  /** 산이 속한 국립공원 (입구 현판에 작게 쓴다). 없으면 산 이름만 쓴다 */
  park?: string
  name: string
  /** 난이도: 쉬움·보통·어려움 */
  level: string
  start: string
  summit: string
  summitElevation: number
  length: number
  elevationGain: number
  checkpoints: Checkpoint[]
  points: [number, number, number][]
}

/** 가는 길의 이정표. distance 는 출발점에서 등산로를 따라 잰 거리(m) */
export type Checkpoint = { name: string; note: string; distance: number }

/** 출발점부터 정상까지 이정표로 나눈 한 구간 */
export type Section = {
  /** 구간이 끝나는 이정표 이름 */
  to: string
  /** 구간이 끝나는 곳의 출발점부터 거리(m) */
  end: number
  length: number
  minutes: number
}

/** 등산로 위의 거리(m)로 위치·방향을 구하는 도우미 */
export class Trail {
  readonly data: TrailData
  readonly points: THREE.Vector3[]
  /** 각 점까지의 누적 거리(m) */
  readonly cumulative: number[]
  readonly length: number

  constructor(data: TrailData) {
    this.data = data
    this.points = data.points.map(([x, y, z]) => new THREE.Vector3(x, y, z))
    this.cumulative = [0]
    for (let i = 1; i < this.points.length; i++) {
      this.cumulative.push(this.cumulative[i - 1] + this.points[i].distanceTo(this.points[i - 1]))
    }
    this.length = this.cumulative[this.cumulative.length - 1]
  }

  /** distance 가 든 구간 번호 i (points[i]~points[i+1]) 와 그 안에서의 비율 t (0~1) */
  private segmentAt(distance: number) {
    const d = THREE.MathUtils.clamp(distance, 0, this.length)
    let lo = 0
    let hi = this.cumulative.length - 1
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1
      if (this.cumulative[mid] <= d) lo = mid
      else hi = mid
    }
    const span = this.cumulative[hi] - this.cumulative[lo] || 1
    return { i: lo, t: (d - this.cumulative[lo]) / span }
  }

  /** 출발점에서 distance(m) 만큼 간 곳의 위치. 길 밖 값은 양 끝에 붙인다 */
  positionAt(distance: number, target = new THREE.Vector3()) {
    const { i, t } = this.segmentAt(distance)
    return target.lerpVectors(this.points[i], this.points[i + 1] ?? this.points[i], t)
  }

  /** from~to 구간의 길이와 누적 오르막(m) */
  statsBetween(from: number, to: number) {
    const a = THREE.MathUtils.clamp(from, 0, this.length)
    const b = THREE.MathUtils.clamp(to, a, this.length)
    let gain = 0
    let prev = this.positionAt(a).y
    for (let i = 0; i < this.points.length; i++) {
      const d = this.cumulative[i]
      if (d <= a) continue
      if (d >= b) break
      if (this.points[i].y > prev) gain += this.points[i].y - prev
      prev = this.points[i].y
    }
    const last = this.positionAt(b).y
    if (last > prev) gain += last - prev
    return { length: b - a, gain }
  }

  /** 출발 → 이정표들 → 정상 순서의 구간 목록 */
  sections(): Section[] {
    const stops = [
      { name: this.data.start, distance: 0 },
      ...this.data.checkpoints,
      { name: this.data.summit, distance: this.length },
    ]
    return stops.slice(1).map((stop, i) => {
      const prev = stops[i]
      const { length, gain } = this.statsBetween(prev.distance, stop.distance)
      return { to: stop.name, end: stop.distance, length, minutes: estimateMinutes(length, gain) }
    })
  }

  /**
   * (x, z) 에서 가장 가까운 등산로 위 지점의 거리(m).
   * near 앞뒤 range 안의 구간만 본다. 구불구불한 길에서 멀리 떨어진 다른 굽이로 진행이 건너뛰지 않게 하려는 것이다.
   */
  nearestDistance(x: number, z: number, near: number, range = 80) {
    const lo = this.segmentAt(near - range).i
    const hi = this.segmentAt(near + range).i
    let best = near
    let bestSq = Infinity
    for (let i = lo; i <= hi && i + 1 < this.points.length; i++) {
      const a = this.points[i]
      const b = this.points[i + 1]
      const dx = b.x - a.x
      const dz = b.z - a.z
      const len2 = dx * dx + dz * dz || 1
      const t = THREE.MathUtils.clamp(((x - a.x) * dx + (z - a.z) * dz) / len2, 0, 1)
      const px = a.x + dx * t - x
      const pz = a.z + dz * t - z
      const d2 = px * px + pz * pz
      if (d2 < bestSq) {
        bestSq = d2
        best = this.cumulative[i] + t * (this.cumulative[i + 1] - this.cumulative[i])
      }
    }
    return best
  }

  /** 진행 방향 (수평). 앞뒤 몇 m 를 보고 계산해 흔들림을 줄인다 */
  headingAt(distance: number) {
    const a = this.positionAt(distance - 4)
    const b = this.positionAt(distance + 4)
    return Math.atan2(b.x - a.x, b.z - a.z)
  }
}

/** (x, z) 를 격자 칸 단위로 바꾼 자리. 정수면 격자선 위다 */
export const gridAt = (t: Terrain, x: number, z: number) => ({
  fx: ((x - t.minX) / (t.maxX - t.minX)) * (t.width - 1),
  fz: ((z - t.minZ) / (t.maxZ - t.minZ)) * (t.height - 1),
})

/** (x, z) 가 든 격자 칸 (i, j) 와 칸 안 위치 (u, v), 격자 높이를 읽는 h */
function gridCell(t: Terrain, x: number, z: number) {
  const { fx, fz } = gridAt(t, x, z)
  const i = THREE.MathUtils.clamp(Math.floor(fx), 0, t.width - 2)
  const j = THREE.MathUtils.clamp(Math.floor(fz), 0, t.height - 2)
  const h = (a: number, b: number) => t.heights[b * t.width + a]
  return { i, j, u: fx - i, v: fz - j, h }
}

/** 지형 높이(m) 쌍선형 보간 */
export function sampleHeight(t: Terrain, x: number, z: number) {
  const { i, j, u, v, h } = gridCell(t, x, z)
  return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v
}

/**
 * 화면에 그려진 지형 메시의 높이(m). PlaneGeometry 와 같은 삼각형 분할을 따라 계산해서
 * 흙길·계단처럼 지면에 딱 붙어야 하는 것이 땅속에 묻히지 않게 한다.
 */
export function meshHeight(t: Terrain, x: number, z: number) {
  const { i, j, u, v, h } = gridCell(t, x, z)
  // 칸마다 (i,j+1)-(i+1,j) 대각선으로 나눈 두 삼각형
  if (u + v <= 1) return h(i, j) + u * (h(i + 1, j) - h(i, j)) + v * (h(i, j + 1) - h(i, j))
  return h(i + 1, j + 1) + (1 - u) * (h(i, j + 1) - h(i + 1, j + 1)) + (1 - v) * (h(i + 1, j) - h(i + 1, j + 1))
}

/** 발 둘레 반지름(m). 비탈에서 오르막 쪽 발이 땅에 묻히지 않게 이 둘레까지 높이를 잰다 */
const FOOT_RADIUS = 0.3

/**
 * 캐릭터가 (x, z) 에 섰을 때 발바닥 높이(m). 화면에 그린 지형 면(meshHeight)을 따른다.
 * 격자 보간(sampleHeight)은 그린 면과 최대 2m 가까이 달라서, 그걸 쓰면 굴곡진 비탈에서 몸이 땅에 묻힌다.
 * 가운데와 발 둘레 네 점 가운데 가장 높은 곳에 서서, 가파른 비탈에서도 오르막 쪽 발이 묻히지 않는다.
 */
export function standHeight(t: Terrain, x: number, z: number) {
  let y = meshHeight(t, x, z)
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) y = Math.max(y, meshHeight(t, x + dx * FOOT_RADIUS, z + dz * FOOT_RADIUS))
  return y
}

/** 파일을 받는다. 서버가 오류로 답하면 던진다 */
async function fetchOk(url: string) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${url} 을 받지 못했다 (${res.status})`)
  return res
}

/** JSON 파일을 받아 읽는다 */
export async function fetchJson<T>(url: string) {
  return (await (await fetchOk(url)).json()) as T
}

/** 받은 만큼 onProgress(0~1)로 알려 주며 파일을 받는다. 크기를 모르면 다 받았을 때만 알린다 */
async function fetchWithProgress(url: string, onProgress?: (p: number) => void): Promise<ArrayBuffer> {
  const res = await fetchOk(url)
  const total = Number(res.headers.get('content-length')) || 0
  if (!res.body || !total || !onProgress) {
    const buf = await res.arrayBuffer()
    onProgress?.(1)
    return buf
  }
  const reader = res.body.getReader()
  const chunks: Uint8Array[] = []
  let got = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    got += value.length
    // 압축돼서 오면 풀린 크기가 content-length 보다 클 수 있어 1 을 넘지 않게 한다
    onProgress(Math.min(0.99, got / total))
  }
  const out = new Uint8Array(got)
  let at = 0
  for (const c of chunks) {
    out.set(c, at)
    at += c.length
  }
  onProgress(1)
  return out.buffer
}

/** 산 하나의 지형과 그 위의 코스 목록을 불러온다. onProgress 로 가장 큰 지형 파일을 받은 정도(0~1)를 알린다 */
export async function loadData(
  mountainId: string,
  onProgress?: (p: number) => void,
): Promise<{ terrain: Terrain; trails: Trail[] }> {
  const metaLoading = fetchJson<TerrainMeta>(`/data/${mountainId}/terrain.json`)
  // 건물 파일은 있는 산만 받는다. 받지 못해도 건물 없이 오를 수 있게 한다
  const buildingsLoading = metaLoading.then((m) =>
    m.buildings
      ? fetchOk(`/data/${mountainId}/buildings.bin`)
          .then(async (res) => new Int16Array(await res.arrayBuffer()))
          .catch(() => undefined)
      : undefined,
  )
  // 먼 서울 지형도 마찬가지다. 여러 산이 같은 파일을 쓴다 (scripts/far-terrain.mjs 가 만든다)
  const fetchFar = (file: string) =>
    fetchOk(`/data/${file}`)
      .then(async (res) => new Uint16Array(await res.arrayBuffer()))
      .catch(() => undefined)
  const farLoading = metaLoading.then((m) => (m.far ? fetchFar('seoul-far.bin') : undefined))
  const ridgeLoading = metaLoading.then((m) => (m.ridge ? fetchFar('bukhansan-far.bin') : undefined))
  const [meta, buf, courses, buildings, far, ridge] = await Promise.all([
    metaLoading,
    fetchWithProgress(`/data/${mountainId}/terrain.bin`, onProgress),
    fetchJson<TrailData[]>(`/data/${mountainId}/courses.json`),
    buildingsLoading,
    farLoading,
    ridgeLoading,
  ])
  return { terrain: { ...meta, heights: decodeHeights(meta, buf), buildings, far, ridge }, trails: courses.map((c) => new Trail(c)) }
}

/** 「북한산 백운대」처럼 산과 정상 이름. 불암산·인왕산처럼 둘이 같으면 한 번만 쓴다 */
export const summitTitle = (t: Pick<TrailData, 'mountain' | 'summit'>) => (t.mountain === t.summit ? t.summit : `${t.mountain} ${t.summit}`)

/** 실제 등산 예상 시간(분): 평지 시속 4km + 오르막 600m 당 1시간 (Naismith 규칙) */
export function estimateMinutes(lengthM: number, gainM: number) {
  return Math.round((lengthM / 4000) * 60 + (gainM / 600) * 60)
}

/** 앱에서 걸린 시간(초)을 「12분 05초」처럼 */
export function formatDuration(sec: number) {
  const m = Math.floor(sec / 60)
  return `${m}분 ${String(sec % 60).padStart(2, '0')}초`
}

/** 거리(m)를 1km 넘으면 「1.23km」, 아니면 「850m」로 */
export function formatDistance(m: number) {
  return m >= 1000 ? `${(m / 1000).toFixed(2)}km` : `${Math.round(m)}m`
}

/** 분을 「1시간 20분」·「40분」으로 */
export function formatMinutes(min: number) {
  const h = Math.floor(min / 60)
  return h ? `${h}시간 ${min % 60}분` : `${min}분`
}
