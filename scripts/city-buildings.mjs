// 산 지형 범위 밖까지 실제 시가지 건물을 세운다: npm run data:city
// 지형과 코스는 다시 만들지 않는다. 이미 만든 terrain.bin 을 읽어 buildings.bin 을 쓰고 terrain.json 에 buildings 와 city 만 더한다
import fs from 'node:fs/promises'
import path from 'node:path'
import { buildBuildings, KIND } from './buildings.mjs'
import { parseDxf } from './contour-dem.mjs'

const DATA = path.resolve(import.meta.dirname, '../public/data')
const RAW = path.resolve(import.meta.dirname, 'raw')
/** 먼 땅의 범위와 칸 수. scripts/far-terrain.mjs 의 FAR 와 같아야 한다 */
const FAR = { south: 37.36, north: 37.76, west: 126.76, east: 127.24, width: 267, height: 278 }
/** 지형 범위 밖에서는 바닥이 이보다 좁은(㎡) 주택과 상가를 뺀다. 정상에서 구분되지 않는데 파일만 두 배 넘게 커진다 */
const FAR_MIN_AREA = 200

/** 산마다 건물을 세울 범위와 그 범위를 덮는 도엽 */
const CITIES = [
  {
    id: 'suraksan',
    bbox: { south: 37.65, west: 127.025, north: 37.716, east: 127.1 },
    sheets: ['37705012', '37705013', '37705014', '37705022', '37705023', '37705024', '37705032', '37705033', '37705034'],
  },
  {
    id: 'dobongsan',
    bbox: { south: 37.65, west: 126.995, north: 37.716, east: 127.065 },
    sheets: [
      '37608020', '37608030', '37608040', '37705011', '37705012', '37705013',
      '37705021', '37705022', '37705023', '37705031', '37705032', '37705033',
    ],
  },
]

const METERS_PER_DEGREE = (6378137 * Math.PI) / 180

/** 격자를 쌍선형 보간한다. fx, fy 는 칸 단위 위치 */
function interpolate(grid, width, height, fx, fy) {
  const i = Math.max(0, Math.min(width - 2, Math.floor(fx)))
  const j = Math.max(0, Math.min(height - 2, Math.floor(fy)))
  const [u, v, k] = [fx - i, fy - j, j * width + i]
  return (grid[k] * (1 - u) + grid[k + 1] * u) * (1 - v) + (grid[k + width] * (1 - u) + grid[k + width + 1] * u) * v
}

async function readUint16(file) {
  const raw = await fs.readFile(file)
  return new Uint16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2)
}

const far = await readUint16(path.join(DATA, 'seoul-far.bin'))
const dxfFiles = (await fs.readdir(path.join(RAW, 'ngii')).catch(() => [])).filter((f) => f.toLowerCase().endsWith('.dxf'))
const missing = [...new Set(CITIES.flatMap((c) => c.sheets))].filter((id) => !dxfFiles.some((f) => f.includes(id)))
if (missing.length) throw new Error(`수치지형도 도엽 ${missing.join(', ')} 의 DXF 가 scripts/raw/ngii/ 에 없다`)
const parsed = new Map()
async function loadSheet(id) {
  if (!parsed.has(id)) parsed.set(id, parseDxf(await fs.readFile(path.join(RAW, 'ngii', dxfFiles.find((f) => f.includes(id))), 'latin1')))
  return parsed.get(id)
}

// 층수는 npm run data 가 산마다 받아 둔 OpenStreetMap 자료를 모아 쓴다. 자료에 없는 건물은 어림한 층수로 세운다
const levelFiles = (await fs.readdir(RAW)).filter((f) => f.startsWith('osm-levels-') && f.endsWith('.json'))
if (!levelFiles.length) console.warn('  ! 받아 둔 층수 자료(scripts/raw/osm-levels-*.json)가 없어 모든 층수를 어림한다')
const known = new Map()
for (const f of levelFiles) {
  for (const e of JSON.parse(await fs.readFile(path.join(RAW, f), 'utf8')).elements) {
    const at = e.center ?? e
    const levels = parseFloat(e.tags?.['building:levels'])
    const floors = levels > 0 ? levels : parseFloat(e.tags?.height) / 3.2
    if (floors > 0 && at.lat) known.set(`${e.type}${e.id}`, { lat: at.lat, lon: at.lon, floors })
  }
}

for (const { id, bbox, sheets } of CITIES) {
  const metaFile = path.join(DATA, id, 'terrain.json')
  const meta = JSON.parse(await fs.readFile(metaFile, 'utf8'))
  const fine = await readUint16(path.join(DATA, id, 'terrain.bin'))
  const { origin } = meta
  const lonScale = METERS_PER_DEGREE * Math.cos((origin.lat * Math.PI) / 180)
  const toLocal = (lat, lon) => ({ x: (lon - origin.lon) * lonScale, z: -(lat - origin.lat) * METERS_PER_DEGREE })
  const onTerrain = (x, z) => x > meta.minX && x < meta.maxX && z > meta.minZ && z < meta.maxZ
  // 땅 높이는 산 지형 안이면 정밀 지형에서, 밖이면 화면에 그리는 먼 땅에서 읽는다
  const sampleHeight = (x, z) => {
    if (onTerrain(x, z)) {
      const fx = ((x - meta.minX) / (meta.maxX - meta.minX)) * (meta.width - 1)
      const fz = ((z - meta.minZ) / (meta.maxZ - meta.minZ)) * (meta.height - 1)
      return meta.minHeight + (interpolate(fine, meta.width, meta.height, fx, fz) / 65535) * (meta.maxHeight - meta.minHeight)
    }
    const fx = ((x / lonScale + origin.lon - FAR.west) / (FAR.east - FAR.west)) * (FAR.width - 1)
    const fz = ((FAR.north - origin.lat + z / METERS_PER_DEGREE) / (FAR.north - FAR.south)) * (FAR.height - 1)
    return interpolate(far, FAR.width, FAR.height, fx, fz) / 10
  }
  const [nw, se] = [toLocal(bbox.north, bbox.west), toLocal(bbox.south, bbox.east)]
  const city = { minX: Math.round(nw.x), maxX: Math.round(se.x), minZ: Math.round(nw.z), maxZ: Math.round(se.z) }
  const built = buildBuildings({
    sheets: await Promise.all(sheets.map(loadSheet)),
    toLocal,
    extent: city,
    sampleHeight,
    levels: [...known.values()].map((p) => ({ ...toLocal(p.lat, p.lon), floors: p.floors })),
    keep: ({ x, z, kind, area }) =>
      onTerrain(x, z) || kind === KIND.apartment || kind === KIND.tower || (kind !== KIND.shed && area >= FAR_MIN_AREA),
  })
  await fs.writeFile(path.join(DATA, id, 'buildings.bin'), Buffer.from(built.data.buffer))
  await fs.writeFile(metaFile, JSON.stringify({ ...meta, buildings: true, city }, null, 2))
  console.log(`${id} 건물 ${built.count}채 (층수를 아는 것 ${built.withLevels}채), 삼각형 ${built.triangles}개, ${(built.data.byteLength / 1024).toFixed(0)}KB`)
}
