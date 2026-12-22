// 데이터 스크립트들이 같이 쓰는 파일 위치, 좌표 계산, 높이 타일, 수치지형도 읽기
import fs from 'node:fs/promises'
import path from 'node:path'
import { PNG } from 'pngjs'
import { parseDxf } from './contour-dem.mjs'

const ROOT = path.resolve(import.meta.dirname, '..')
/** 앱이 받는 데이터 */
export const DATA = path.join(ROOT, 'public/data')
/** 받아 둔 원본 (git 제외) */
export const RAW = path.join(ROOT, 'scripts/raw')
/** 국토지리정보원 1:5,000 수치지형도 DXF 를 두는 곳 */
const NGII = path.join(RAW, 'ngii')
/** 지형 타일과 Overpass 에 보내는 User-Agent */
export const USER_AGENT = 'oreuja-data'

/** 산 밖으로 멀리 보이는 서울(seoul-far.bin)의 범위와 칸 수. src/scene/FarSkyline.tsx 의 FAR 와 같아야 한다 */
export const FAR = { south: 37.36, north: 37.76, west: 126.76, east: 127.24, width: 267, height: 278 }
/** seoul-far.bin 과 bukhansan-far.bin 의 높이 단위. 정수 1 이 0.1m 다 */
export const FAR_UNIT = 10

// ── 좌표 ───────────────────────────────────────────
const EARTH_RADIUS = 6378137
const toRad = (deg) => (deg * Math.PI) / 180

/** 위경도를 장면 좌표(m)로 바꾸는 함수를 만든다. three.js 처럼 x 는 동쪽, z 는 남쪽이다 (북쪽이 -z) */
export function localProjection(origin) {
  const cosLat = Math.cos(toRad(origin.lat))
  return (lat, lon) => ({
    x: toRad(lon - origin.lon) * EARTH_RADIUS * cosLat,
    z: -toRad(lat - origin.lat) * EARTH_RADIUS,
  })
}

/** localProjection 의 반대: 장면 좌표(m)를 위경도로 바꾸는 함수를 만든다 */
export function inverseProjection(origin) {
  const cosLat = Math.cos(toRad(origin.lat))
  return (x, z) => ({
    lat: origin.lat - (z / EARTH_RADIUS) * (180 / Math.PI),
    lon: origin.lon + (x / (EARTH_RADIUS * cosLat)) * (180 / Math.PI),
  })
}

/** 두 위경도 사이 거리(m) */
export function haversine(a, b) {
  const h =
    Math.sin(toRad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(toRad(b.lon - a.lon) / 2) ** 2
  return 2 * EARTH_RADIUS * Math.asin(Math.sqrt(h))
}

/** 격자를 쌍선형 보간한다. fx 와 fy 는 칸 단위 위치 */
function interpolate(grid, width, height, fx, fy) {
  const i = Math.max(0, Math.min(width - 2, Math.floor(fx)))
  const j = Math.max(0, Math.min(height - 2, Math.floor(fy)))
  const [u, v, k] = [fx - i, fy - j, j * width + i]
  return (grid[k] * (1 - u) + grid[k + 1] * u) * (1 - v) + (grid[k + width] * (1 - u) + grid[k + width + 1] * u) * v
}

/** 장면 범위(ext)를 덮는 높이 격자에서 (x, z) 의 높이를 읽는 함수를 만든다 */
export function gridSampler(heights, width, height, ext) {
  return (x, z) =>
    interpolate(heights, width, height, ((x - ext.minX) / (ext.maxX - ext.minX)) * (width - 1), ((z - ext.minZ) / (ext.maxZ - ext.minZ)) * (height - 1))
}

/** 먼 서울 격자(seoul-far.bin)에서 위경도의 높이(m)를 읽는 함수를 만든다 */
export function farSampler(heights) {
  return (lat, lon) => {
    const fx = ((lon - FAR.west) / (FAR.east - FAR.west)) * (FAR.width - 1)
    const fy = ((FAR.north - lat) / (FAR.north - FAR.south)) * (FAR.height - 1)
    return interpolate(heights, FAR.width, FAR.height, fx, fy) / FAR_UNIT
  }
}

export async function readUint16(file) {
  const raw = await fs.readFile(file)
  return new Uint16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2)
}

// ── 높이 타일 (AWS Terrain Tiles) ───────────────────
const TILE = 256

/** 확대 단계 zoom 의 웹 메르카토르 픽셀 좌표 (타일 한 장은 256px) */
export function mercator(zoom) {
  const world = 2 ** zoom * TILE
  return {
    toX: (lon) => ((lon + 180) / 360) * world,
    toY: (lat) => ((1 - Math.log(Math.tan(toRad(lat)) + 1 / Math.cos(toRad(lat))) / Math.PI) / 2) * world,
    toLon: (x) => (x / world) * 360 - 180,
    toLat: (y) => (180 / Math.PI) * Math.atan(Math.sinh(Math.PI - (2 * Math.PI * y) / world)),
  }
}

/** 타일 한 장. 받아 둔 파일(cachePrefix 로 시작)이 있으면 그것을 쓴다 */
async function loadTile(zoom, tx, ty, cachePrefix) {
  const file = path.join(RAW, `${cachePrefix}${zoom}-${tx}-${ty}.png`)
  let png
  try {
    png = await fs.readFile(file)
  } catch {
    const url = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${zoom}/${tx}/${ty}.png`
    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(30_000) })
    if (!res.ok) throw new Error(`타일 다운로드 실패 ${url}: ${res.status}`)
    png = Buffer.from(await res.arrayBuffer())
    await fs.mkdir(path.dirname(file), { recursive: true })
    await fs.writeFile(file, png)
  }
  return PNG.sync.read(png)
}

/** 픽셀 범위를 덮는 타일을 받아, 픽셀 하나의 높이(m)를 읽는 함수를 돌려준다 */
export async function loadHeights(zoom, { x0, x1, y0, y1 }, cachePrefix) {
  const tiles = new Map()
  const jobs = []
  for (let tx = Math.floor(x0 / TILE); tx <= Math.floor(x1 / TILE); tx++) {
    for (let ty = Math.floor(y0 / TILE); ty <= Math.floor(y1 / TILE); ty++) {
      jobs.push(loadTile(zoom, tx, ty, cachePrefix).then((png) => tiles.set(`${tx}/${ty}`, png)))
    }
  }
  await Promise.all(jobs)
  return (x, y) => {
    const { data } = tiles.get(`${Math.floor(x / TILE)}/${Math.floor(y / TILE)}`)
    const k = ((y % TILE) * TILE + (x % TILE)) * 4
    // Terrarium 인코딩: (R*256 + G + B/256) - 32768
    return data[k] * 256 + data[k + 1] + data[k + 2] / 256 - 32768
  }
}

// ── 수치지형도 ─────────────────────────────────────
/** 도엽 번호가 이름에 든 DXF 를 읽는다. 파일이 없는 도엽 번호는 missing 으로 알려 준다 */
export async function loadSheets(ids) {
  const all = (await fs.readdir(NGII).catch(() => [])).filter((f) => f.toLowerCase().endsWith('.dxf'))
  const files = all.filter((f) => ids.some((id) => f.includes(id)))
  const missing = ids.filter((id) => !files.some((f) => f.includes(id)))
  const sheets = []
  for (const f of files) sheets.push(parseDxf(await fs.readFile(path.join(NGII, f), 'latin1')))
  return { sheets, missing }
}
