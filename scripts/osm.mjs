// OpenStreetMap 자료를 Overpass API 로 받는다. 한 번 받은 것은 scripts/raw/ 에 두고 다시 쓴다
import fs from 'node:fs/promises'
import path from 'node:path'
import { RAW, USER_AGENT } from './geo.mjs'

const MAX_ATTEMPTS = 5
const LEVELS_PREFIX = 'osm-levels-'

/** 받아 둔 파일이 있으면 읽고, 없으면 물어봐서 받아 둔다. Overpass 는 붐비면 502·504 를 자주 내서 몇 번 다시 시도한다 */
async function queryOverpass(fileName, query) {
  const file = path.join(RAW, fileName)
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'))
  } catch {
    // 받아 둔 것이 없다
  }
  for (let attempt = 1; ; attempt++) {
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'User-Agent': USER_AGENT, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'data=' + encodeURIComponent(query),
    })
    const text = await res.text()
    if (text.startsWith('{')) {
      await fs.writeFile(file, text)
      return JSON.parse(text)
    }
    if (attempt >= MAX_ATTEMPTS) throw new Error('Overpass 응답 오류 (잠시 뒤 다시 실행): ' + text.slice(0, 120))
    console.warn(`  Overpass 응답 오류, ${attempt * 10}초 뒤 다시 시도`)
    await new Promise((r) => setTimeout(r, attempt * 10_000))
  }
}

/** 등산로와 봉우리. 받는 길 종류를 바꾸면 파일 이름의 v3 도 올려 새로 받게 한다 */
export function loadPaths({ south, west, north, east }) {
  const box = `${south},${west},${north},${east}`
  // 북한산성 계곡길처럼 차도(대서문길 residential 등)로 표시된 탐방로도 있어 작은 길은 함께 받는다
  const query = `[out:json][timeout:120];(way["highway"~"^(path|footway|track|steps|pedestrian|service|unclassified|residential|living_street)$"](${box});node["natural"="peak"](${box}););out body;>;out skel qt;`
  return queryOverpass(`osm-v3-${south}-${west}-${north}-${east}.json`, query)
}

/** 건물의 층수. 「5;7」처럼 여러 값이면 첫 값을 쓰고, 층수가 없으면 높이(m)를 3.2m 층으로 나눈다 */
function floorsOf({ tags }) {
  const levels = parseFloat(tags?.['building:levels'])
  return levels > 0 ? levels : parseFloat(tags?.height) / 3.2
}

const toLevels = ({ elements }) =>
  elements.filter((e) => e.center && floorsOf(e) > 0).map((e) => ({ key: `${e.type}${e.id}`, lat: e.center.lat, lon: e.center.lon, floors: floorsOf(e) }))

/** 층수나 높이가 적힌 건물 [{ key, lat, lon, floors }] */
export async function loadLevels({ south, west, north, east }) {
  const box = `${south},${west},${north},${east}`
  const query = `[out:json][timeout:90];(way["building"]["building:levels"](${box});way["building"]["height"](${box});relation["building"]["building:levels"](${box}););out center tags;`
  return toLevels(await queryOverpass(`${LEVELS_PREFIX}${south}-${west}-${north}-${east}.json`, query))
}

/** 지금까지 산마다 받아 둔 층수를 모두 모은다. 겹쳐 받은 건물은 한 번만 넣는다 */
export async function loadSavedLevels() {
  const files = (await fs.readdir(RAW)).filter((f) => f.startsWith(LEVELS_PREFIX) && f.endsWith('.json'))
  const known = new Map()
  for (const f of files) for (const b of toLevels(JSON.parse(await fs.readFile(path.join(RAW, f), 'utf8')))) known.set(b.key, b)
  return [...known.values()]
}
