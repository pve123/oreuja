// 산 지형 범위 밖까지 실제 시가지 건물을 세운다: npm run data:city
// 지형과 코스는 다시 만들지 않는다. 이미 만든 terrain.bin 을 읽어 buildings.bin 을 쓰고 terrain.json 에 buildings 와 city 만 더한다
import fs from 'node:fs/promises'
import path from 'node:path'
import { buildBuildings, KIND } from './buildings.mjs'
import { DATA, farSampler, gridSampler, inverseProjection, loadSheets, localProjection, readUint16 } from './geo.mjs'
import { loadSavedLevels } from './osm.mjs'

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

/** 산 하나의 둘레 시가지 건물을 쓴다 */
async function buildCity({ id, bbox, sheets: sheetIds }, farHeight, levels) {
  const { sheets, missing } = await loadSheets(sheetIds)
  if (missing.length) throw new Error(`수치지형도 도엽 ${missing.join(', ')} 의 DXF 가 scripts/raw/ngii/ 에 없다`)
  const metaFile = path.join(DATA, id, 'terrain.json')
  const meta = JSON.parse(await fs.readFile(metaFile, 'utf8'))
  const toLocal = localProjection(meta.origin)
  const toLatLon = inverseProjection(meta.origin)
  const onTerrain = (x, z) => x > meta.minX && x < meta.maxX && z > meta.minZ && z < meta.maxZ
  const fineHeight = gridSampler(await readUint16(path.join(DATA, id, 'terrain.bin')), meta.width, meta.height, meta)
  // 땅 높이는 산 지형 안이면 정밀 지형에서, 밖이면 화면에 그리는 먼 땅에서 읽는다
  const sampleHeight = (x, z) => {
    if (onTerrain(x, z)) return meta.minHeight + (fineHeight(x, z) / 65535) * (meta.maxHeight - meta.minHeight)
    const { lat, lon } = toLatLon(x, z)
    return farHeight(lat, lon)
  }
  const [nw, se] = [toLocal(bbox.north, bbox.west), toLocal(bbox.south, bbox.east)]
  const city = { minX: Math.round(nw.x), maxX: Math.round(se.x), minZ: Math.round(nw.z), maxZ: Math.round(se.z) }
  const built = buildBuildings({
    sheets,
    toLocal,
    extent: city,
    sampleHeight,
    levels: levels.map(({ lat, lon, floors }) => ({ ...toLocal(lat, lon), floors })),
    keep: ({ x, z, kind, area }) =>
      onTerrain(x, z) || kind === KIND.apartment || kind === KIND.tower || (kind !== KIND.shed && area >= FAR_MIN_AREA),
  })
  await fs.writeFile(path.join(DATA, id, 'buildings.bin'), Buffer.from(built.data.buffer))
  await fs.writeFile(metaFile, JSON.stringify({ ...meta, buildings: true, city }, null, 2))
  console.log(`${id} 건물 ${built.count}채 (층수를 아는 것 ${built.withLevels}채), 삼각형 ${built.triangles}개, ${(built.data.byteLength / 1024).toFixed(0)}KB`)
}

// 층수는 npm run data 가 산마다 받아 둔 OpenStreetMap 자료를 모아 쓴다. 자료에 없는 건물은 어림한 층수로 세운다
const levels = await loadSavedLevels()
if (!levels.length) console.warn('  ! 받아 둔 층수 자료(scripts/raw/osm-levels-*.json)가 없어 모든 층수를 어림한다')
const farHeight = farSampler(await readUint16(path.join(DATA, 'seoul-far.bin')))
for (const city of CITIES) await buildCity(city, farHeight, levels)
