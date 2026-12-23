import * as THREE from 'three'
import { BUILDING_UNIT, sampleHeight, type Terrain, type Trail } from './data'
import { EARTH_RADIUS } from './satellite'

/** 기념사진 카메라는 정상에서 풍경 반대쪽으로 이만큼 물러난다(m) */
export const PHOTO_CAMERA_BACK = 9
/** 기념사진 카메라를 발밑에서 이만큼 올린다(m). 높이 올려 내려다봐야 발아래 시가지와 먼 능선이 넓게 담긴다 */
export const PHOTO_CAMERA_RISE = 6
/** 기념사진 카메라가 바라보는 곳: 캐릭터에서 풍경 쪽으로 이만큼 나아가고(m) */
export const PHOTO_LOOK_AHEAD = 14
/** 발밑보다 이만큼 낮은 곳(m). 캐릭터가 사진 아래쪽에 서고 위로 풍경과 하늘이 들어온다 */
export const PHOTO_LOOK_DROP = 1.5

/**
 * 시야를 재는 거리(m). 가까운 바위부터 먼 능선까지 잰다.
 * 가까운 곳(5m)부터 재야 관악산 연주대처럼 정상 바로 옆에 솟은 바위가 사진을 가리는 방향을 피한다
 */
const VISTA_RANGES = [5, 10, 15, 20, 30, 45, 60, 90, 120]
/** 가장 트인 방향을 찾을 때 둘레를 나누는 수 (15° 씩) */
const VISTA_DIRECTIONS = 24
/** 눈높이(m). 정상에 선 사람 눈 위치에서 각도를 잰다 */
const VISTA_EYE = 1.6

/** 시가지 쪽을 고를 때 세는 건물의 거리 범위(m). 너무 가까우면 발밑에 가리고 너무 멀면 안개에 묻힌다 */
const CITY_NEAR = 150
const CITY_FAR = 3500
/** 시가지 쪽이라도 가까운 지형이 이 각도(라디안)보다 높이 가리면 고르지 않는다 */
const CITY_BLOCKED = THREE.MathUtils.degToRad(-4)
/** 옆 방향(±15°)의 건물도 화면에 들어오므로 이 비율로 함께 센다 */
const CITY_NEIGHBOR_WEIGHT = 0.6

/**
 * 정상마다 기념사진 배경에 꼭 넣을 대표 풍경 (정상 이름 → 바라볼 봉우리 위경도).
 * 실제 인증 사진처럼 영봉·백운대에서는 인수봉을, 도봉산 신선대에서는 멀리 북한산 백운대를 등지고 찍는다.
 * 그쪽이 가까운 지형에 막히면(VIEW_BLOCKED 보다 높이 가리면) 가장 트인 방향을 쓴다
 */
const VIEW_TARGETS: Record<string, { lat: number; lon: number }> = {
  영봉: { lat: 37.6602237, lon: 126.9801803 }, // 인수봉
  백운대: { lat: 37.6602237, lon: 126.9801803 }, // 인수봉
  신선대: { lat: 37.6586301, lon: 126.9780032 }, // 북한산 백운대
  인왕산: { lat: 37.564972, lon: 126.980641 }, // 왼쪽에 경복궁, 오른쪽에 남산서울타워가 함께 드는 명동 쪽
  북악산: { lat: 37.5645, lon: 126.9795 }, // 경복궁과 세종로 너머 남산서울타워
  연주대: { lat: 37.505249, lon: 127.048328 }, // 폰 세로 사진에도 롯데월드타워가 드는 강남 쪽
  매봉: { lat: 37.5125, lon: 127.087 }, // 롯데월드타워가 가운데에서 조금 오른쪽에 드는 잠실 쪽
  이수봉: { lat: 37.5125, lon: 127.087 },
  옥녀봉: { lat: 37.5125, lon: 127.087 },
  '4보루': { lat: 37.5125, lon: 127.1026 }, // 아차산에서 한강 너머 롯데월드타워
  용마산: { lat: 37.5125, lon: 127.1026 },
  사패산: { lat: 37.6987, lon: 127.0155 }, // 도봉산 자운봉과 암봉 능선
  불암산: { lat: 37.6525, lon: 126.982 }, // 노원 시가지 너머 북한산 능선
  주봉: { lat: 37.6525, lon: 126.982 }, // 수락산에서도 북한산 능선
  우이암: { lat: 37.6637, lon: 127.0952 }, // 도봉과 노원 시가지 너머 불암산
}
/** 정상이 숲에 덮여 풍경을 가리는 산에서 사진 앞쪽 나무를 비울 거리(m). 정상 이름으로 찾는다 */
const OPEN_VIEW: Record<string, number> = { 북악산: 60 }
/** 그때 풍경 쪽 가운데에서 양옆으로 비우는 각도의 코사인 (약 32°) */
const OPEN_VIEW_COS = Math.cos(THREE.MathUtils.degToRad(32))

/** (x, z) 의 나무가 정상 기념사진의 풍경을 가리는지 판정하는 함수 */
export function makeBlocksView(terrain: Terrain, trail: Trail) {
  const range = OPEN_VIEW[trail.data.summit] ?? 0
  const top = trail.positionAt(trail.length)
  const vista = summitVista(terrain, trail)
  return (x: number, z: number) => {
    const [dx, dz] = [x - top.x, z - top.z]
    const away = Math.hypot(dx, dz)
    return away < range && dx * vista.x + dz * vista.z > away * OPEN_VIEW_COS
  }
}

/** 대표 풍경 쪽을 가까운 지형이 이 각도(라디안)보다 높이 가리면 쓰지 않는다. 사진에 비탈만 찍히지 않게 */
const VIEW_BLOCKED = THREE.MathUtils.degToRad(12)

/** 위경도를 이 산 지형의 장면 좌표(x 동쪽, z 남쪽)로 바꾼다 */
export function toScene(terrain: Terrain, lat: number, lon: number) {
  const { origin } = terrain
  const cosLat = Math.cos((origin.lat * Math.PI) / 180)
  return { x: (((lon - origin.lon) * Math.PI) / 180) * EARTH_RADIUS * cosLat, z: -(((lat - origin.lat) * Math.PI) / 180) * EARTH_RADIUS }
}

/** 정상에서 dir 쪽을 볼 때 지형이 눈높이를 가리는 가장 큰 각도(라디안). 낮을수록 트였다 */
function horizonAngle(terrain: Terrain, top: THREE.Vector3, dir: THREE.Vector3) {
  const eye = top.y + VISTA_EYE
  let horizon = -Infinity
  for (const r of VISTA_RANGES) horizon = Math.max(horizon, Math.atan2(sampleHeight(terrain, top.x + dir.x * r, top.z + dir.z * r) - eye, r))
  return horizon
}

/** k 번째 방향(15° 씩)의 수평 단위 벡터 */
const directionAt = (k: number) => {
  const a = (k / VISTA_DIRECTIONS) * Math.PI * 2
  return new THREE.Vector3(Math.sin(a), 0, Math.cos(a))
}

/**
 * 둘레 시가지(terrain.buildings)가 가장 많이 보이는 방향. 건물이 없는 산이거나 트인 쪽에 건물이 없으면 undefined.
 * 방향마다 건물을 높이의 제곱근으로 세어, 낮은 주택가보다 고층 건물이 선 쪽을 조금 더 친다
 */
function cityVista(terrain: Terrain, top: THREE.Vector3) {
  const records = terrain.buildings
  if (!records) return undefined
  const seen = new Float32Array(VISTA_DIRECTIONS)
  // 레코드: [꼭짓점 수, 종류, 바닥 높이, 건물 높이, x0, z0, …] (길이는 0.25m 단위)
  for (let i = 0; i < records.length; i += 4 + records[i] * 2) {
    const dx = records[i + 4] / BUILDING_UNIT - top.x
    const dz = records[i + 5] / BUILDING_UNIT - top.z
    const distance = Math.hypot(dx, dz)
    if (distance < CITY_NEAR || distance > CITY_FAR) continue
    const k = (Math.round((Math.atan2(dx, dz) / (Math.PI * 2)) * VISTA_DIRECTIONS) + VISTA_DIRECTIONS) % VISTA_DIRECTIONS
    seen[k] += Math.sqrt(records[i + 3] / BUILDING_UNIT)
  }
  let best: THREE.Vector3 | undefined
  let most = 0
  for (let k = 0; k < VISTA_DIRECTIONS; k++) {
    const dir = directionAt(k)
    if (horizonAngle(terrain, top, dir) > CITY_BLOCKED) continue
    const left = seen[(k + VISTA_DIRECTIONS - 1) % VISTA_DIRECTIONS]
    const right = seen[(k + 1) % VISTA_DIRECTIONS]
    const score = seen[k] + (left + right) * CITY_NEIGHBOR_WEIGHT
    if (score > most) {
      most = score
      best = dir
    }
  }
  return best
}

const vistaCache = new WeakMap<Trail, THREE.Vector3>()

/**
 * 기념사진 배경으로 쓸 방향(수평 단위 벡터). 정상에 대표 풍경(VIEW_TARGETS)이 있으면 그쪽,
 * 없으면 둘레 시가지가 가장 많이 보이는 쪽, 건물이 없는 산이면 가장 트인 쪽이다.
 * 카메라는 이 반대쪽에 서고, 깃발은 이쪽(아바타 뒤 배경)에 선다
 */
export function summitVista(terrain: Terrain, trail: Trail) {
  const cached = vistaCache.get(trail)
  if (cached) return cached.clone()
  const top = trail.positionAt(trail.length)
  let best = new THREE.Vector3(1, 0, 0)
  let lowest = Infinity
  for (let k = 0; k < VISTA_DIRECTIONS; k++) {
    const dir = directionAt(k)
    const horizon = horizonAngle(terrain, top, dir)
    if (horizon < lowest) {
      lowest = horizon
      best = dir
    }
  }
  best = cityVista(terrain, top) ?? best
  const target = VIEW_TARGETS[trail.data.summit]
  if (target) {
    const targetAt = toScene(terrain, target.lat, target.lon)
    const dir = new THREE.Vector3(targetAt.x - top.x, 0, targetAt.z - top.z)
    // 대표 풍경까지 너무 가까우면(정상 그 자체) 방향을 정할 수 없다
    if (dir.length() > 30) {
      dir.normalize()
      if (horizonAngle(terrain, top, dir) < VIEW_BLOCKED) best = dir
    }
  }
  vistaCache.set(trail, best)
  return best.clone()
}

/** 점 p 에서 선분 ab 까지의 수평 거리(m) */
export function distanceToSegmentXZ(px: number, pz: number, a: THREE.Vector3, b: THREE.Vector3) {
  const abx = b.x - a.x
  const abz = b.z - a.z
  const t = THREE.MathUtils.clamp(((px - a.x) * abx + (pz - a.z) * abz) / Math.max(abx * abx + abz * abz, 1e-6), 0, 1)
  return Math.hypot(px - (a.x + abx * t), pz - (a.z + abz * t))
}
