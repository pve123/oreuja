// 코스 하나의 등산로를 만든다: OpenStreetMap 길에서 가장 짧은 경로를 찾고, 군더더기를 빼고, 높이와 이정표를 얹는다
import { haversine } from './geo.mjs'

/** 이정표나 거쳐 갈 지점이 길에서 이보다(m) 멀면 알린다 */
const MAX_CHECKPOINT_OFFSET = 40
/** 등산로 점 사이 간격(m) */
const POINT_SPACING = 2

/** 장면 좌표 두 점 사이 거리(m) */
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

/** 코스에 allowAlpine 을 주면 암벽 구간도 길로 쓰되 이만큼 비싸게 매겨, 돌아가는 길보다 훨씬 짧을 때만 지나게 한다 */
const ALPINE_PENALTY = 3

/** 등산로 그래프 (노드와 이웃 목록). 출입금지·비법정·암벽 구간은 뺀다 */
export function buildGraph(osm, { allowAlpine = false } = {}) {
  const nodes = new Map()
  const adj = new Map()
  for (const e of osm.elements) if (e.type === 'node') nodes.set(e.id, e)
  const link = (a, b, w) => {
    if (!adj.has(a)) adj.set(a, [])
    adj.get(a).push([b, w])
  }
  for (const e of osm.elements) {
    if (e.type !== 'way') continue
    const t = e.tags ?? {}
    // 출입금지·비법정 탐방로는 제외
    if (t.access === 'no' || t.foot === 'no' || t.access === 'private' || /비법정/.test(t.name ?? '')) continue
    // 암벽·릿지 구간은 빼고, 허용한 코스에서만 비싸게 매겨 쓴다
    const alpine = t.sac_scale && /alpine/.test(t.sac_scale)
    if (alpine && !allowAlpine) continue
    // 정식 등산로(sac_scale 표시)를 우선: 표시 없는 길은 비용 1.5배
    const penalty = alpine ? ALPINE_PENALTY : t.sac_scale ? 1 : 1.5
    for (let k = 1; k < e.nodes.length; k++) {
      const a = nodes.get(e.nodes[k - 1]), b = nodes.get(e.nodes[k])
      if (!a || !b) continue
      const w = haversine(a, b) * penalty
      link(a.id, b.id, w)
      link(b.id, a.id, w)
    }
  }
  return { nodes, adj }
}

/** 좌표에서 가장 가까운 등산로 노드. among 을 주면 그 노드들 가운데서만 고른다 */
function nearestNode({ nodes, adj }, coord, among = adj.keys()) {
  let id = null, best = Infinity
  for (const k of among) {
    const d = haversine(nodes.get(k), coord)
    if (d < best) { best = d; id = k }
  }
  return id
}

/**
 * 출발 좌표에서 목적지까지 가장 짧은 등산로 (다익스트라).
 * 목적지 봉우리 노드가 길과 이어져 있지 않으면 가장 가까운 길 노드까지 간 뒤 봉우리를 덧붙인다.
 */
function shortestPath(graph, startCoord, goalCoord) {
  const { nodes, adj } = graph
  const goal = goalCoord.id !== undefined && adj.has(goalCoord.id) ? goalCoord.id : nearestNode(graph, goalCoord)
  // 주차장 길처럼 등산로와 끊긴 조각에서 출발하지 않게, 목적지와 이어진 노드 가운데서 출발점을 고른다
  const linked = new Set([goal])
  const queue = [goal]
  while (queue.length) for (const [nb] of adj.get(queue.pop()) ?? []) if (!linked.has(nb)) { linked.add(nb); queue.push(nb) }
  const startId = nearestNode(graph, startCoord, linked)
  const startGap = haversine(nodes.get(startId), startCoord)
  // 80m 넘게 떨어졌으면 출발점이 엉뚱한 길에 붙었을 수 있어 알린다
  if (startGap > 80) console.warn(`  ! 출발점이 이어진 길에서 ${startGap.toFixed(0)}m 떨어져 있다`)

  // 산 하나의 길 노드는 많지 않아서 우선순위 큐 없이 매번 열린 노드를 모두 훑어 가장 가까운 것을 고른다
  const dist = new Map([[startId, 0]])
  const prev = new Map()
  const open = new Set([startId])
  while (open.size) {
    let cur = null, cd = Infinity
    for (const id of open) if (dist.get(id) < cd) { cd = dist.get(id); cur = id }
    open.delete(cur)
    if (cur === goal) break
    for (const [nb, w] of adj.get(cur) ?? []) {
      const nd = cd + w
      if (nd < (dist.get(nb) ?? Infinity)) { dist.set(nb, nd); prev.set(nb, cur); open.add(nb) }
    }
  }
  if (!dist.has(goal)) throw new Error('출발점에서 정상까지 이어진 길을 찾지 못했습니다')
  const route = []
  for (let id = goal; id !== undefined; id = prev.get(id)) route.unshift(nodes.get(id))
  if (goal !== goalCoord.id && haversine(nodes.get(goal), goalCoord) > 1) route.push(goalCoord)
  return route
}

/**
 * 군더더기 잘라 내기: 지나온 자리에서 SPUR_GAP 안으로 되돌아오는데 그사이 경로가 SPUR_MIN~SPUR_MAX 이면 갔다가 되짚어 온 구간으로 보고 뺀다.
 * 같은 자리를 지나는 OSM 길이 겹쳐 있으면 가장 짧은 길이 한쪽으로 조금 갔다가 다른 길로 갈아타 돌아오는 일이 있다.
 * 망월사 코스는 중간에 이렇게 70m 를 왕복하는 구간이 있었다.
 * SPUR_MIN 은 갈지자 길의 꺾이는 끝처럼 짧게 가까워지는 곳을 자르지 않으려는 하한이다.
 *
 * 출발점은 따로 더 넓게(START_SPUR_GAP) 본다. 출발점 옆으로 나란히 지나는 길이 있으면 되돌아오는 길이 출발점을 정확히 지나지 않는다.
 * 진달래능선 코스는 출발점에서 산 반대쪽으로 13m 내려갔다가 3m 옆 길로 돌아와서 캐릭터가 산을 등지고 섰다.
 * 출발 방향이 거꾸로 서면 바로 눈에 띄므로 출발점만 기준을 넓히고, 경로가 출발점 가까이 돌아온 가장 먼 지점부터 시작한다
 */
const SPUR_GAP = 3
const SPUR_MIN = 12
const SPUR_MAX = 150
const START_SPUR_GAP = 5
/** 길이 도착점에서 이 거리(m) 안을 지나면 거기서 끝낸다 */
const GOAL_SNAP = 5

/** 점 p 에서 선분 a-b 위 가장 가까운 점 */
function nearestOnSegment(p, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z
  const len2 = dx * dx + dz * dz
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / len2))
  return { x: a.x + dx * t, z: a.z + dz * t }
}

/**
 * 경로 한 구간(출발점이나 거쳐 갈 지점에서 다음 지점까지)의 군더더기를 뺀다. 거쳐 갈 지점에 들렀다 되돌아 나오는 길은 일부러 가는 길이라
 * 구간을 나눠 부른다. fromStart 면 코스 출발점이라 출발점 규칙도 쓴다
 */
function trimSpurs(input, courseName, fromStart) {
  let raw = input
  // 출발점 군더더기: 출발점에서 START_SPUR_GAP 안으로 돌아오는 가장 먼 선분을 찾아 그 위 가장 가까운 점에서 시작한다
  // 되돌아온 거리는 선분 위 가장 가까운 점까지 잰다 (선분 시작점까지만 재면 긴 선분 하나로 돌아오는 길을 놓친다)
  let along = 0
  let startCut = -1
  for (let k = 1; fromStart && k + 1 < raw.length; k++) {
    along += distance(raw[k], raw[k - 1])
    if (along > SPUR_MAX) break
    const q = nearestOnSegment(raw[0], raw[k], raw[k + 1])
    if (along + distance(q, raw[k]) < SPUR_MIN) continue
    if (distance(q, raw[0]) < START_SPUR_GAP) startCut = k
  }
  if (startCut > 0) {
    const q = nearestOnSegment(raw[0], raw[startCut], raw[startCut + 1])
    console.log(`  ${courseName}: 출발점에서 갔다가 ${distance(q, raw[0]).toFixed(1)}m 옆으로 되돌아오는 군더더기를 뺐다`)
    raw = [q, ...raw.slice(startCut + 1)]
  }
  const out = []
  for (let i = 0; i < raw.length; i++) {
    out.push(raw[i])
    along = 0
    let cut = -1
    for (let j = i + 1; j < raw.length; j++) {
      along += distance(raw[j], raw[j - 1])
      if (along > SPUR_MAX) break
      if (along >= SPUR_MIN && distance(raw[j], raw[i]) < SPUR_GAP) cut = j
    }
    if (cut > 0) {
      let len = 0
      for (let j = i + 1; j <= cut; j++) len += distance(raw[j], raw[j - 1])
      console.log(`  ${courseName}: ${i}번째 노드에서 ${len.toFixed(0)}m 갔다가 되돌아오는 군더더기를 뺐다`)
      i = cut // raw[cut] 은 raw[i] 와 같은 자리라 건너뛴다
    }
  }
  return out
}

/**
 * 도착점이 길 노드가 아니면 가장 가까운 노드까지 간 뒤 도착점을 덧붙이는데, 길이 도착점 옆을 지나 그 너머 노드까지 가면
 * 갔다가 되돌아오는 꼬리가 생긴다(관악산 사당 코스는 연주대 봉우리를 지나 6m 아래 노드까지 갔다 돌아왔다).
 * 길이 도착점 GOAL_SNAP 안을 지나면 그 자리에서 끝낸다
 */
function trimTail(route, goal, courseName) {
  let cut = { at: -1, point: null, gap: GOAL_SNAP }
  for (let k = 1; k < route.length - 1; k++) {
    const point = nearestOnSegment(goal, route[k - 1], route[k])
    const gap = distance(point, goal)
    if (gap < cut.gap) cut = { at: k, point, gap }
  }
  if (cut.at < 0) return route
  // 도착점 쪽으로 다가가다 끝나는 보통 경우는 그대로 둔다. 끊을 자리 뒤 꼬리가 도착점까지 거리의 두 배보다 3m 넘게 길 때만
  // 지나쳤다 되돌아오는 것으로 본다
  let tail = distance(route[cut.at], cut.point)
  for (let k = cut.at + 1; k < route.length; k++) tail += distance(route[k], route[k - 1])
  if (tail <= cut.gap * 2 + 3) return route
  console.log(`  ${courseName}: 길이 도착점 ${cut.gap.toFixed(1)}m 옆을 지나 그 자리에서 끝낸다 (뒤 ${route.length - cut.at}개 노드를 뺐다)`)
  return [...route.slice(0, cut.at), cut.point]
}

/** 출발점에서 거쳐 갈 지점(via)들을 지나 정상까지 가는 경로 (장면 좌표) */
function findRoute(course, graph, toLocal) {
  const { osmId, lat, lon, name } = course.summit
  const goal = osmId === undefined ? { lat, lon } : { id: osmId, ...graph.nodes.get(osmId) }
  if (goal.lat === undefined) throw new Error(`${name} 노드(${osmId})가 OSM 데이터에 없습니다`)
  // 거쳐 갈 지점은 가장 가까운 길 노드로 바꾼다
  const stops = (course.via ?? []).map((v) => {
    const id = nearestNode(graph, v)
    const gap = haversine(graph.nodes.get(id), v)
    if (gap > MAX_CHECKPOINT_OFFSET) console.warn(`  ! 거쳐 갈 지점이 길에서 ${gap.toFixed(0)}m 떨어져 있다`)
    return { id, ...graph.nodes.get(id) }
  })
  // 구간마다 군더더기를 뺀 뒤 잇는다
  const route = []
  let from = course.start
  for (const stop of [...stops, goal]) {
    const leg = shortestPath(graph, from, stop).map((n) => toLocal(n.lat, n.lon))
    const part = trimSpurs(leg, course.name, from === course.start)
    route.push(...(route.length ? part.slice(1) : part))
    from = stop
  }
  return trimTail(route, toLocal(goal.lat, goal.lon), course.name)
}

/** 경로를 POINT_SPACING 간격으로 다시 나누고 높이를 얹는다. 점은 [x, 높이, z] */
function resample(route, sampleHeight) {
  const even = [route[0]]
  for (let k = 1; k < route.length; k++) {
    const [a, b] = [route[k - 1], route[k]]
    const n = Math.max(1, Math.round(distance(a, b) / POINT_SPACING))
    for (let s = 1; s <= n; s++) even.push({ x: a.x + ((b.x - a.x) * s) / n, z: a.z + ((b.z - a.z) * s) / n })
  }
  return even.map((p) => [+p.x.toFixed(2), +sampleHeight(p.x, p.z).toFixed(2), +p.z.toFixed(2)])
}

/** 점마다 출발점에서의 거리(cumulative)와 누적 오르막(gain) */
function measure(points) {
  let length = 0
  let gain = 0
  const cumulative = [0]
  for (let k = 1; k < points.length; k++) {
    const [x0, y0, z0] = points[k - 1]
    const [x1, y1, z1] = points[k]
    length += Math.hypot(x1 - x0, y1 - y0, z1 - z0)
    cumulative.push(length)
    if (y1 > y0) gain += y1 - y0
  }
  return { cumulative, length, gain }
}

/** 이정표를 등산로 위 가장 가까운 점에 붙이고 출발점에서의 거리를 적는다 */
function placeCheckpoints(course, points, cumulative, toLocal) {
  const placed = []
  for (const cp of course.checkpoints) {
    const at = toLocal(cp.lat, cp.lon)
    let best = 0
    let gap = Infinity
    points.forEach(([x, , z], k) => {
      const d = distance({ x, z }, at)
      if (d < gap) [gap, best] = [d, k]
    })
    // 절이나 봉우리처럼 등산로가 바로 아래를 비켜 지나는 곳은 이정표에 maxOffset 을 주어 더 멀리까지 받는다
    if (gap > (cp.maxOffset ?? MAX_CHECKPOINT_OFFSET)) {
      console.warn(`  ! ${cp.name} 은 등산로에서 ${gap.toFixed(0)}m 떨어져 있어 뺐다`)
      continue
    }
    placed.push({ name: cp.name, note: cp.note, distance: Math.round(cumulative[best]) })
    console.log(`  이정표 ${cp.name}: 출발 ${Math.round(cumulative[best])}m, 해발 ${points[best][1].toFixed(0)}m, 길에서 ${gap.toFixed(0)}m`)
  }
  return placed.sort((a, b) => a.distance - b.distance)
}

/** 코스 하나의 등산로 데이터. 앱의 TrailData(src/lib/data.ts)와 같은 모양이다 */
export function buildTrail(course, graph, toLocal, sampleHeight) {
  console.log(`[${course.name}]`)
  const route = findRoute(course, graph, toLocal)
  const points = resample(route, sampleHeight)
  const { cumulative, length, gain } = measure(points)
  const checkpoints = placeCheckpoints(course, points, cumulative, toLocal)
  const topHeight = points.at(-1)[1]
  console.log(`  ${route.length}개 노드 → ${points.length}개 점, 길이 ${(length / 1000).toFixed(2)}km, 누적 오르막 ${gain.toFixed(0)}m, 도착 해발 ${topHeight.toFixed(0)}m`)
  return {
    id: course.id,
    mountain: course.mountain,
    name: course.name,
    level: course.level,
    start: course.start.name,
    summit: course.summit.name,
    summitElevation: course.summit.elevation ?? Math.round(topHeight),
    length: Math.round(length),
    elevationGain: Math.round(gain),
    checkpoints,
    points,
  }
}
