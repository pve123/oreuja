// 산 지형 범위 밖으로 멀리 보이는 서울의 성긴 지형(public/data/seoul-far.bin)을 만든다: npm run data:far
// 높이는 AWS Terrain Tiles(약 60m 간격)를 160m 간격으로 옮긴 것이다. 화면에서는 src/scene/FarSkyline.tsx 가 쓴다
// 북한산은 160m 간격이면 봉우리가 깎여서, 이미 만든 정밀 지형(public/data/bukhansan)을 30m 간격으로 줄여 bukhansan-far.bin 에 따로 담는다
import fs from 'node:fs/promises'
import path from 'node:path'
import { PNG } from 'pngjs'

const ROOT = path.resolve(import.meta.dirname, '..')
const RAW = path.join(ROOT, 'scripts/raw/far')
const ZOOM = 11
/** 범위와 칸 수. src/scene/FarSkyline.tsx 의 FAR 와 같아야 한다 */
const FAR = { south: 37.36, north: 37.76, west: 126.76, east: 127.24, width: 267, height: 278 }
/** 북한산 능선의 범위와 칸 수. src/scene/FarSkyline.tsx 의 RIDGE 와 같아야 한다 */
const RIDGE = { south: 37.634, north: 37.678, west: 126.943, east: 127.006, width: 186, height: 165 }
/** 높이를 정수로 담을 때 곱하는 값. 1 이 0.1m 다 */
const UNIT = 10

const SIZE = 2 ** ZOOM * 256
const lon2px = (lon) => ((lon + 180) / 360) * SIZE
const lat2px = (lat) => ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * SIZE

const tiles = new Map()
async function loadTile(tx, ty) {
  const file = path.join(RAW, `${ZOOM}-${tx}-${ty}.png`)
  let buf
  try {
    buf = await fs.readFile(file)
  } catch {
    const url = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${ZOOM}/${tx}/${ty}.png`
    const res = await fetch(url, { headers: { 'User-Agent': 'oreuja-data' }, signal: AbortSignal.timeout(30_000) })
    if (!res.ok) throw new Error(`타일 다운로드 실패 ${url}: ${res.status}`)
    buf = Buffer.from(await res.arrayBuffer())
    await fs.writeFile(file, buf)
  }
  tiles.set(`${tx}/${ty}`, PNG.sync.read(buf))
}

function pixelHeight(x, y) {
  const tile = tiles.get(`${Math.floor(x / 256)}/${Math.floor(y / 256)}`)
  const i = ((y % 256) * 256 + (x % 256)) * 4
  return tile.data[i] * 256 + tile.data[i + 1] + tile.data[i + 2] / 256 - 32768
}

function heightAt(lat, lon) {
  const [x, y] = [lon2px(lon) - 0.5, lat2px(lat) - 0.5]
  const [x0, y0] = [Math.floor(x), Math.floor(y)]
  const [u, v] = [x - x0, y - y0]
  const top = pixelHeight(x0, y0) * (1 - u) + pixelHeight(x0 + 1, y0) * u
  const bottom = pixelHeight(x0, y0 + 1) * (1 - u) + pixelHeight(x0 + 1, y0 + 1) * u
  return top * (1 - v) + bottom * v
}

await fs.mkdir(RAW, { recursive: true })
const jobs = []
for (let tx = Math.floor((lon2px(FAR.west) - 1) / 256); tx <= Math.floor((lon2px(FAR.east) + 1) / 256); tx++) {
  for (let ty = Math.floor((lat2px(FAR.north) - 1) / 256); ty <= Math.floor((lat2px(FAR.south) + 1) / 256); ty++) jobs.push(loadTile(tx, ty))
}
await Promise.all(jobs)

/** 범위를 칸으로 나눠 높이를 재고 public/data/<file> 에 쓴다 */
async function writeGrid(file, grid, sample) {
  const out = new Uint16Array(grid.width * grid.height)
  for (let j = 0; j < grid.height; j++) {
    const lat = grid.north + ((grid.south - grid.north) * j) / (grid.height - 1)
    for (let i = 0; i < grid.width; i++) {
      const lon = grid.west + ((grid.east - grid.west) * i) / (grid.width - 1)
      out[j * grid.width + i] = Math.round(Math.max(0, sample(lat, lon)) * UNIT)
    }
  }
  await fs.writeFile(path.join(ROOT, 'public/data', file), Buffer.from(out.buffer))
  console.log(`${file} ${grid.width}x${grid.height}칸, 가장 높은 곳 ${(Math.max(...out) / UNIT).toFixed(0)}m, ${(out.byteLength / 1024).toFixed(0)}KB`)
}
await writeGrid('seoul-far.bin', FAR, heightAt)

// 북한산 정밀 지형에서 가장 가까운 칸의 높이를 읽는다 (높이 저장 방식은 src/lib/data.ts 의 decodeHeights)
const meta = JSON.parse(await fs.readFile(path.join(ROOT, 'public/data/bukhansan/terrain.json'), 'utf8'))
const raw = await fs.readFile(path.join(ROOT, 'public/data/bukhansan/terrain.bin'))
const fine = new Uint16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2)
const METERS_PER_DEGREE = (6378137 * Math.PI) / 180
const cell = (value, min, max, count) => Math.min(count - 1, Math.max(0, Math.round(((value - min) / (max - min)) * (count - 1))))
await writeGrid('bukhansan-far.bin', RIDGE, (lat, lon) => {
  const x = (lon - meta.origin.lon) * METERS_PER_DEGREE * Math.cos((meta.origin.lat * Math.PI) / 180)
  const z = -(lat - meta.origin.lat) * METERS_PER_DEGREE
  const q = fine[cell(z, meta.minZ, meta.maxZ, meta.height) * meta.width + cell(x, meta.minX, meta.maxX, meta.width)]
  return meta.minHeight + (q / 65535) * (meta.maxHeight - meta.minHeight)
})
