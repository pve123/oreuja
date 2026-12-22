// 산마다 지형과 코스별 등산로 데이터를 받아 public/data/<산 id>/ 에 정적 파일로 만든다.
// 산과 코스는 scripts/mountains.mjs 에 적는다.
// 실행: npm run data                              (모든 산)
//       npm run data -- dobongsan                 (고른 산만. 산 목록 mountains.json 은 늘 새로 쓴다)
//       npm run data -- dobongsan --without-dxf   (수치지형도 DXF 가 없어도 30m 지형으로 만든다)
//  - 지형: AWS Terrain Tiles (Terrarium PNG, 키 불필요). scripts/raw/ngii/ 에 수치지형도 DXF 가 있으면 등고선으로 정밀 지형을 만든다
//  - 등산로: OpenStreetMap (scripts/osm.mjs, scripts/trails.mjs)
import fs from 'node:fs/promises'
import path from 'node:path'
import { buildBuildings } from './buildings.mjs'
import { buildContourDem } from './contour-dem.mjs'
import { DATA, RAW, gridSampler, loadHeights, loadSheets, localProjection, mercator } from './geo.mjs'
import { MOUNTAINS } from './mountains.mjs'
import { loadLevels, loadPaths } from './osm.mjs'
import { buildGraph, buildTrail } from './trails.mjs'

/** 정밀 지형 격자 간격(m) */
const CONTOUR_SPACING = 7.5
/** Terrain Tiles 확대 단계. 13 이면 한 픽셀이 약 15m 다 */
const ZOOM = 13
/** 수치지형도 DXF 가 없는 도엽을 30m 지형으로 채워도 되는지 (명령에 --without-dxf) */
const WITHOUT_DXF = process.argv.includes('--without-dxf')

/** 범위를 덮는 30m 원본 높이 격자. ext 는 그 격자의 장면 범위(m) */
async function loadBaseGrid(bbox, toLocal) {
  const { toX, toY, toLon, toLat } = mercator(ZOOM)
  const [x0, x1] = [Math.floor(toX(bbox.west)), Math.ceil(toX(bbox.east))]
  const [y0, y1] = [Math.floor(toY(bbox.north)), Math.ceil(toY(bbox.south))]
  const pixelHeight = await loadHeights(ZOOM, { x0, x1, y0, y1 }, 'terrarium-')
  const [width, height] = [x1 - x0 + 1, y1 - y0 + 1]
  const heights = new Float32Array(width * height)
  for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) heights[j * width + i] = pixelHeight(x0 + i, y0 + j)
  const nw = toLocal(toLat(y0), toLon(x0))
  const se = toLocal(toLat(y1), toLon(x1))
  return { width, height, heights, ext: { minX: nw.x, maxX: se.x, minZ: nw.z, maxZ: se.z } }
}

/** 산의 수치지형도 도엽을 읽는다. 빠진 채 만들면 그 자리가 30m 지형으로 바뀌어, 커밋해 둔 정밀 지형을 덮어 버린다. 일부러 그럴 때만 --without-dxf 를 준다 */
async function loadMountainSheets(ids) {
  const { sheets, missing } = await loadSheets(ids)
  if (missing.length && !WITHOUT_DXF) {
    throw new Error(
      `수치지형도 도엽 ${missing.join(', ')} 의 DXF 가 scripts/raw/ngii/ 에 없다. ` +
        '받아서 넣거나, 30m 지형으로 만들어도 되면 --without-dxf 를 붙인다 (docs/DATA.md 「정밀 지형」)',
    )
  }
  if (missing.length) console.warn(`  ! 도엽 ${missing.join(', ')} 이 없어 그 자리는 30m 지형을 쓴다`)
  return sheets
}

/** 등고선으로 정밀 지형을 만든다. 도엽이 없는 자리는 30m 지형으로 채운다 */
function buildFineGrid(sheets, base, toLocal) {
  const baseSample = gridSampler(base.heights, base.width, base.height, base.ext)
  const dem = buildContourDem({ sheets, toLocal, extent: base.ext, spacing: CONTOUR_SPACING, baseSample })
  console.log(
    `정밀 지형: 도엽 ${sheets.length}개, 등고선 ${dem.contourCount}개, 표고점 ${dem.spotCount}개, ` +
      `${CONTOUR_SPACING}m 격자 ${dem.width}x${dem.height}, 기준 차이 보정 ${dem.offset.toFixed(1)}m, ` +
      `보간 ${dem.iterations}회(마지막 변화 ${dem.change.toFixed(3)}m)`,
  )
  return dem
}

/** 둘레 시가지의 건물을 buildings.bin 에 쓴다 */
async function writeBuildings(mountain, out, options) {
  const levels = (await loadLevels(mountain.bbox)).map(({ lat, lon, floors }) => ({ ...options.toLocal(lat, lon), floors }))
  const built = buildBuildings({ ...options, levels, palace: mountain.palace })
  await fs.writeFile(path.join(out, 'buildings.bin'), Buffer.from(built.data.buffer))
  console.log(
    `건물 ${built.count}채 (층수를 아는 것 ${built.withLevels}채), 삼각형 ${built.triangles}개, ${(built.data.byteLength / 1024).toFixed(0)}KB`,
  )
}

/** 지형(과 건물)을 만들어 쓰고, 등산로 점의 높이를 읽는 함수를 돌려준다 */
async function buildTerrain(mountain, out, origin, toLocal) {
  const base = await loadBaseGrid(mountain.bbox, toLocal)
  const { ext } = base
  const sheets = await loadMountainSheets(mountain.sheets)
  const { width, height, heights } = sheets.length ? buildFineGrid(sheets, base, toLocal) : base
  const sampleHeight = gridSampler(heights, width, height, ext)
  let [min, max] = [Infinity, -Infinity]
  for (const h of heights) [min, max] = [Math.min(min, h), Math.max(max, h)]

  // 높이는 min~max 를 0~65535 로 나눈 uint16 으로 담는다. float32 의 절반 크기이고 한 칸은 1~2cm 다 (src/lib/data.ts decodeHeights)
  const quantized = Uint16Array.from(heights, (h) => Math.round(((h - min) / (max - min)) * 65535))
  await fs.writeFile(path.join(out, 'terrain.bin'), Buffer.from(quantized.buffer))
  const meta = { width, height, ...ext, minHeight: min, maxHeight: max, origin, encoding: 'uint16' }
  if (mountain.buildings && sheets.length) {
    await writeBuildings(mountain, out, { sheets, toLocal, extent: ext, sampleHeight })
    meta.buildings = true
  } else if (mountain.buildings) console.warn('  ! 수치지형도 DXF 가 없어 건물을 만들지 못했다')
  if (mountain.far) meta.far = true
  if (mountain.ridge) meta.ridge = true
  await fs.writeFile(path.join(out, 'terrain.json'), JSON.stringify(meta, null, 2))
  console.log(
    `지형 ${width}x${height}, 높이 ${min.toFixed(0)}~${max.toFixed(0)}m, 크기 ${(ext.maxX - ext.minX).toFixed(0)}x${(ext.maxZ - ext.minZ).toFixed(0)}m`,
  )
  return sampleHeight
}

/** 산 하나의 지형, 건물, 코스를 public/data/<산 id>/ 에 쓴다 */
async function buildMountain(mountain) {
  const { id, name, bbox, courses, park } = mountain
  console.log(`\n=== ${name} (${id}) ===`)
  const out = path.join(DATA, id)
  await fs.mkdir(out, { recursive: true })
  const origin = { lat: (bbox.south + bbox.north) / 2, lon: (bbox.west + bbox.east) / 2 }
  const toLocal = localProjection(origin)
  const sampleHeight = await buildTerrain(mountain, out, origin, toLocal)

  const osm = await loadPaths(bbox)
  const graph = buildGraph(osm)
  // 암벽 구간을 허용한 코스가 있을 때만 그 그래프를 따로 만든다
  const alpineGraph = courses.some((c) => c.allowAlpine) ? buildGraph(osm, { allowAlpine: true }) : null
  const trails = courses.map((c) => ({ ...buildTrail(c, c.allowAlpine ? alpineGraph : graph, toLocal, sampleHeight), park }))
  await fs.writeFile(path.join(out, 'courses.json'), JSON.stringify(trails))
  console.log(`코스 ${trails.length}개를 ${id}/courses.json 에 썼다`)
}

const picked = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const unknown = picked.filter((id) => !MOUNTAINS.some((m) => m.id === id))
if (unknown.length) throw new Error(`모르는 산: ${unknown.join(', ')} (있는 산: ${MOUNTAINS.map((m) => m.id).join(', ')})`)

await fs.mkdir(RAW, { recursive: true })
for (const mountain of MOUNTAINS) if (!picked.length || picked.includes(mountain.id)) await buildMountain(mountain)

// 산 목록. 앱이 처음에 받아 베이스캠프의 산 고르기에 쓴다
const list = MOUNTAINS.map((m) => ({ id: m.id, name: m.name, elevation: m.elevation, courses: m.courses.length }))
await fs.writeFile(path.join(DATA, 'mountains.json'), JSON.stringify(list, null, 2))
console.log(`\n산 ${list.length}개를 mountains.json 에 썼다`)
