// 산 지형 범위 밖으로 멀리 보이는 서울의 성긴 지형(public/data/seoul-far.bin)을 만든다: npm run data:far
// 높이는 AWS Terrain Tiles(약 60m 간격)를 160m 간격으로 옮긴 것이다. 화면에서는 src/scene/FarSkyline.tsx 가 쓴다
// 북한산은 160m 간격이면 봉우리가 깎여서, 이미 만든 정밀 지형(public/data/bukhansan)을 30m 간격으로 줄여 bukhansan-far.bin 에 따로 담는다
import fs from 'node:fs/promises'
import path from 'node:path'
import { DATA, FAR, FAR_UNIT, loadHeights, localProjection, mercator, readUint16 } from './geo.mjs'

const ZOOM = 11
/** 북한산 능선의 범위와 칸 수. src/scene/FarSkyline.tsx 의 RIDGE 와 같아야 한다 */
const RIDGE = { south: 37.634, north: 37.678, west: 126.943, east: 127.006, width: 186, height: 165 }

/** 범위를 칸으로 나눠 높이를 재고 public/data/<file> 에 쓴다 */
async function writeGrid(file, grid, heightAt) {
  const out = new Uint16Array(grid.width * grid.height)
  for (let j = 0; j < grid.height; j++) {
    const lat = grid.north + ((grid.south - grid.north) * j) / (grid.height - 1)
    for (let i = 0; i < grid.width; i++) {
      const lon = grid.west + ((grid.east - grid.west) * i) / (grid.width - 1)
      out[j * grid.width + i] = Math.round(Math.max(0, heightAt(lat, lon)) * FAR_UNIT)
    }
  }
  await fs.writeFile(path.join(DATA, file), Buffer.from(out.buffer))
  console.log(`${file} ${grid.width}x${grid.height}칸, 가장 높은 곳 ${(Math.max(...out) / FAR_UNIT).toFixed(0)}m, ${(out.byteLength / 1024).toFixed(0)}KB`)
}

/** 높이 타일의 픽셀 네 개를 쌍선형 보간해 위경도의 높이를 읽는 함수 */
async function seoulHeights() {
  const { toX, toY } = mercator(ZOOM)
  const range = { x0: toX(FAR.west) - 1, x1: toX(FAR.east) + 1, y0: toY(FAR.north) - 1, y1: toY(FAR.south) + 1 }
  const pixelHeight = await loadHeights(ZOOM, range, 'far/')
  return (lat, lon) => {
    const [x, y] = [toX(lon) - 0.5, toY(lat) - 0.5]
    const [x0, y0] = [Math.floor(x), Math.floor(y)]
    const [u, v] = [x - x0, y - y0]
    const top = pixelHeight(x0, y0) * (1 - u) + pixelHeight(x0 + 1, y0) * u
    const bottom = pixelHeight(x0, y0 + 1) * (1 - u) + pixelHeight(x0 + 1, y0 + 1) * u
    return top * (1 - v) + bottom * v
  }
}

/** 북한산 정밀 지형에서 가장 가까운 칸의 높이를 읽는 함수 */
async function bukhansanHeights() {
  const meta = JSON.parse(await fs.readFile(path.join(DATA, 'bukhansan/terrain.json'), 'utf8'))
  const fine = await readUint16(path.join(DATA, 'bukhansan/terrain.bin'))
  const toLocal = localProjection(meta.origin)
  const cell = (value, min, max, count) => Math.min(count - 1, Math.max(0, Math.round(((value - min) / (max - min)) * (count - 1))))
  return (lat, lon) => {
    const { x, z } = toLocal(lat, lon)
    const q = fine[cell(z, meta.minZ, meta.maxZ, meta.height) * meta.width + cell(x, meta.minX, meta.maxX, meta.width)]
    return meta.minHeight + (q / 65535) * (meta.maxHeight - meta.minHeight)
  }
}

await writeGrid('seoul-far.bin', FAR, await seoulHeights())
await writeGrid('bukhansan-far.bin', RIDGE, await bukhansanHeights())
