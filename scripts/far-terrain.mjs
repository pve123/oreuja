// 산 지형 범위 밖으로 멀리 보이는 서울의 성긴 지형(public/data/seoul-far.bin)을 만든다: npm run data:far
// 높이는 AWS Terrain Tiles(약 60m 간격)를 160m 간격으로 옮긴 것이다. 화면에서는 src/scene/FarSkyline.tsx 가 쓴다
import fs from 'node:fs/promises'
import path from 'node:path'
import { PNG } from 'pngjs'

const ROOT = path.resolve(import.meta.dirname, '..')
const RAW = path.join(ROOT, 'scripts/raw/far')
const ZOOM = 11
/** 범위와 칸 수. src/scene/FarSkyline.tsx 의 FAR 와 같아야 한다 */
const FAR = { south: 37.36, north: 37.76, west: 126.76, east: 127.24, width: 267, height: 278 }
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

const out = new Uint16Array(FAR.width * FAR.height)
for (let j = 0; j < FAR.height; j++) {
  const lat = FAR.north + ((FAR.south - FAR.north) * j) / (FAR.height - 1)
  for (let i = 0; i < FAR.width; i++) {
    const lon = FAR.west + ((FAR.east - FAR.west) * i) / (FAR.width - 1)
    out[j * FAR.width + i] = Math.round(Math.max(0, heightAt(lat, lon)) * UNIT)
  }
}
await fs.writeFile(path.join(ROOT, 'public/data/seoul-far.bin'), Buffer.from(out.buffer))
console.log(`먼 지형 ${FAR.width}x${FAR.height}칸, ${(out.byteLength / 1024).toFixed(0)}KB`)
