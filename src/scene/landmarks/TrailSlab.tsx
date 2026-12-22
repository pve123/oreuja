import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { verticalTextTexture } from '../../lib/canvas-texture'
import { meshHeight, type Terrain, type Trail } from '../../lib/data'
import { seededRandom } from '../../lib/random'
import { blobGeometry, HOLLOW_COLOR, ROCK_COLORS } from './blob-shape'
import { Rope } from './Rope'

/** 지형 위로 띄우는 높이(m). 볼록한 비탈에서도 지형에 묻히지 않을 만큼 */
const SLAB_LIFT = 0.2
/** 판을 등산로 방향으로 나누는 간격(m) */
const SLAB_STEP = 0.6

/**
 * 등산로를 따라 지형 위에 덮는 판. at 앞뒤 along 미터를 덮는다.
 * width(s) 는 at 에서 s 만큼 떨어진 자리의 반폭이고, offset 만큼 오른쪽으로 비킨다
 */
function drapeAlong(terrain: Terrain, trail: Trail, at: number, along: number, width: (s: number) => number, offset = 0, lift = SLAB_LIFT) {
  const rows = Math.round((along * 2) / SLAB_STEP)
  const cols = 8
  const positions: number[] = []
  for (let r = 0; r <= rows; r++) {
    const s = -along + (r * along * 2) / rows
    const d = THREE.MathUtils.clamp(at + s, 0, trail.length)
    const p = trail.positionAt(d)
    const h = trail.headingAt(d)
    const right = new THREE.Vector3(-Math.cos(h), 0, Math.sin(h))
    const w = width(s)
    for (let c = 0; c <= cols; c++) {
      const t = offset + (c / cols - 0.5) * 2 * w
      const x = p.x + right.x * t
      const z = p.z + right.z * t
      positions.push(x, meshHeight(terrain, x, z) + lift, z)
    }
  }
  const index: number[] = []
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c
      const b = a + cols + 1
      index.push(a, a + 1, b, a + 1, b + 1, b)
    }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setIndex(index)
  geo.computeVertexNormals()
  return geo
}

/** 등산로 at 둘레에서 왼쪽(-1)·오른쪽(1) 가운데 땅이 더 낮은 쪽 */
function lowerSide(terrain: Terrain, trail: Trail, at: number) {
  const drop = (side: number) => {
    let sum = 0
    for (let s = -10; s <= 10; s += 5) sum += beside(terrain, trail, at + s, side * 6).pos.y
    return sum
  }
  return drop(1) < drop(-1) ? 1 : -1
}

/** 등산로 위 at 에서 오른쪽으로 offset 만큼(음수면 왼쪽) 비킨 땅 위 자리와 그곳 진행 방향 */
function beside(terrain: Terrain, trail: Trail, at: number, offset: number) {
  const p = trail.positionAt(at)
  const heading = trail.headingAt(at)
  const x = p.x - Math.cos(heading) * offset
  const z = p.z + Math.sin(heading) * offset
  return { pos: new THREE.Vector3(x, meshHeight(terrain, x, z), z), heading }
}

type SlabMode = 'yard' | 'ropes' | 'ridge'

/** 맨바위 모양마다: 이정표 앞뒤로 덮는 거리(m), 기본 반폭(m), 바위 색 */
const SLAB_STYLE: Record<SlabMode, { along: number; halfWidth: number; color: string }> = {
  yard: { along: 14, halfWidth: 5, color: '#b4ada0' },
  ropes: { along: 18, halfWidth: 2.6, color: '#bab3a6' },
  ridge: { along: 20, halfWidth: 2.2, color: '#aaa397' },
}

/**
 * 등산로를 따라 지형 위에 까는 맨바위.
 * - yard(마당바위): 너른 화강암 판을 덮고, 길옆에 이름 표지판과 낮은 바위를 둔다
 * - ropes(기차바위): 좁고 밝은 바위 비탈을 덮고, 길 오른쪽에 바위 틈, 양쪽에 쇠기둥과 밧줄을 놓는다
 * - ridge(능선): 좁은 바위 능선을 덮고, 낭떠러지 쪽(더 낮은 쪽)에 쇠줄 난간을 놓는다
 */
export function TrailSlab({ terrain, trail, at, name, mode }: { terrain: Terrain; trail: Trail; at: number; name: string; mode: SlabMode }) {
  const built = useMemo(() => {
    const rand = seededRandom(Math.round(at))
    const { along, halfWidth } = SLAB_STYLE[mode]
    // 판을 앞뒤 8토막으로 나눠 토막마다 폭을 조금씩 달리한다
    const wobble = Array.from({ length: 8 }, () => rand())
    const width = (s: number) => {
      const k = Math.min(7, Math.max(0, Math.floor(((s + along) / (along * 2)) * 8)))
      const edge = 1 - Math.max(0, Math.abs(s) / along - 0.75) * 2 // 양 끝으로 좁아진다
      return halfWidth * (0.8 + wobble[k] * 0.35) * edge
    }
    const slab = drapeAlong(terrain, trail, at, along, width)
    const crack = mode === 'ropes' ? drapeAlong(terrain, trail, at, along - 2, () => 0.07, 0.8, SLAB_LIFT + 0.02) : null

    const posts: THREE.Vector3[] = []
    const lines: { a: THREE.Vector3; b: THREE.Vector3 }[] = []
    const ropeSides = mode === 'ropes' ? [-1.5, 1.5] : mode === 'ridge' ? [lowerSide(terrain, trail, at) * 1.4] : []
    for (const side of ropeSides) {
      let prev: THREE.Vector3 | null = null
      for (let s = -along + 2; s <= along - 2; s += 3) {
        const postTop = beside(terrain, trail, at + s, side).pos.add(new THREE.Vector3(0, SLAB_LIFT + 0.9, 0))
        posts.push(postTop.clone().add(new THREE.Vector3(0, -0.45, 0)))
        if (prev) lines.push({ a: prev, b: postTop })
        prev = postTop
      }
    }

    const isYard = mode === 'yard'
    const sign = isYard ? beside(terrain, trail, at, width(0) * 0.7 + 0.8) : null
    const stones = isYard
      ? [-8, -3, 5, 9].map((s, i) => {
          const b = beside(terrain, trail, at + s, (i % 2 ? -1 : 1) * (width(s) - 0.4))
          return { pos: b.pos, size: 0.5 + rand() * 0.5, rot: rand() * 3 }
        })
      : []
    return { slab, crack, posts, lines, sign, stones }
  }, [terrain, trail, at, mode])
  useEffect(
    () => () => {
      built.slab.dispose()
      built.crack?.dispose()
    },
    [built],
  )

  return (
    <group>
      <mesh geometry={built.slab} receiveShadow>
        <meshStandardMaterial color={SLAB_STYLE[mode].color} roughness={0.85} flatShading polygonOffset polygonOffsetFactor={-2} />
      </mesh>
      {built.crack && (
        <mesh geometry={built.crack}>
          <meshStandardMaterial color={HOLLOW_COLOR} roughness={1} polygonOffset polygonOffsetFactor={-4} />
        </mesh>
      )}
      {built.posts.map((p, i) => (
        <mesh key={i} position={p} castShadow>
          <cylinderGeometry args={[0.035, 0.035, 0.9, 6]} />
          <meshStandardMaterial color="#8a8f94" metalness={0.4} roughness={0.5} />
        </mesh>
      ))}
      {built.lines.map((l, i) => (
        <Rope key={i} a={l.a} b={l.b} />
      ))}
      {built.stones.map((s, i) => (
        <mesh key={i} geometry={blobGeometry(Math.round(at) + i)} position={s.pos} scale={[s.size * 1.4, s.size * 0.6, s.size]} rotation={[0, s.rot, 0]} castShadow receiveShadow>
          <meshStandardMaterial color={ROCK_COLORS[i % ROCK_COLORS.length]} roughness={0.95} />
        </mesh>
      ))}
      {built.sign && (
        <group position={built.sign.pos} rotation={[0, built.sign.heading + Math.PI / 2, 0]}>
          <SlabSign name={name} />
        </group>
      )}
    </group>
  )
}

/** 마당바위 길옆 이름 표지판: 기둥에 짙은 판, 흰 글씨 */
function SlabSign({ name }: { name: string }) {
  const tex = useMemo(
    () => verticalTextTexture(name, { height: 192, background: '#3b2f26', ink: '#f4efe6', fontPx: 38, firstY: 30, lineGap: 44, maxChars: 4 }),
    [name],
  )
  useEffect(() => () => tex.dispose(), [tex])
  return (
    <group>
      <mesh position={[0, 0.9, 0]} castShadow>
        <boxGeometry args={[0.14, 1.8, 0.14]} />
        <meshStandardMaterial color="#4a3a2c" />
      </mesh>
      <mesh position={[0, 1.15, 0.08]}>
        <planeGeometry args={[0.36, 1.08]} />
        <meshStandardMaterial map={tex} />
      </mesh>
    </group>
  )
}
