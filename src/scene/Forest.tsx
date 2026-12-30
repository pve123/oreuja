import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { sampleHeight, type Terrain, type Trail } from '../lib/data'
import { seededRandom } from '../lib/random'
import { jitterVertices } from '../lib/geometry'
import { classifyGround, samplePhoto } from '../lib/photo-map'
import { makeNearTrail, scatterPoint, usePhotoLayers } from '../lib/placement'
import { ringDepthMaterial, withOcclusionFade } from '../lib/occlusion'
import { makeLandmarkClear } from '../lib/landmarks'
import { setObstacles } from '../lib/obstacles'
import { CANOPY_CENTER, DETAIL_VARIANTS, DetailTrees } from './DetailTrees'
import { seasonRule } from './seasons'
import { IS_TOUCH } from '../lib/device'
import { PHOTO_CAMERA_BACK, distanceToSegmentXZ, makeBlocksView, summitVista } from '../lib/summit'

const TREE_COUNT = 30000
const NEAR_TRAIL_SHARE = 0.45 // 절반 가까이는 등산로 250m 안에 심어 걸으며 보이게 한다
const NEAR_TRAIL_RANGE = 250
/** 이보다 가파른 곳(절벽)에는 심지 않는다. SLOPE_PROBE(m) 옆 두 점의 높이 차로 잰다 */
const MAX_SLOPE = 1.3
const SLOPE_PROBE = 6
const TRAIL_CLEARANCE = 4 // 등산로 양옆 4m 는 비움
const START_CLEARANCE = 30 // 출발점 둘레 30m 는 공터로 비워 첫 화면을 가리지 않게 함
/** 정상에서 기념사진 카메라까지 선 둘레 이 거리(m)에는 나무를 심지 않는다. 사진 한가운데를 나무가 가리지 않게 (바위는 Rocks 가 6m 를 비운다) */
const PHOTO_VIEW_CLEARANCE = 8
const TREE_LINE = 760 // 사진이 없을 때: 이보다 높으면 바위 지대라 나무 없음
const PINE_SHARE = 0.3 // 소나무 비율. 나머지는 참나무 같은 둥근 활엽수
/** 줄기 아래 반지름(m). 도형 줄기와 같고, 부딪힘 판정에는 나무 크기를 곱해 쓴다 */
const TRUNK_RADIUS = 0.32
/** 위성사진의 숲 색은 그늘이 섞여 어두워서 나무 색으로 쓸 때 이만큼 밝힌다 */
const PHOTO_BRIGHTEN = 1.7

/** 나무 한 그루. variant 는 가까이서 쓸 정밀 모델 번호 */
export type Tree = { matrix: THREE.Matrix4; color: THREE.Color; pine: boolean; variant: number }

/** 꼭짓점을 조금씩 흔들어 울퉁불퉁한 둥근 수관을 만든다 */
function broadleafCanopy() {
  const geo = jitterVertices(new THREE.IcosahedronGeometry(1, 1), seededRandom(11), 0.8, 0.35).scale(2.6, 2.1, 2.6).translate(0, 5.2, 0)
  geo.computeVertexNormals()
  return geo
}

/** 원뿔 세 층을 겹친 소나무 수관 */
function pineCanopy() {
  const layers = [
    new THREE.ConeGeometry(2.2, 3.2, 7).translate(0, 4.2, 0),
    new THREE.ConeGeometry(1.7, 2.8, 7).translate(0, 5.9, 0),
    new THREE.ConeGeometry(1.1, 2.4, 7).translate(0, 7.4, 0),
  ]
  return mergeGeometries(layers)!
}

/** 숲을 나누는 구역 한 변(m). 구역마다 따로 그려 카메라 뒤쪽 나무는 GPU 로 보내지 않는다 */
const BLOCK_SIZE = 400

type Shapes = { broadleaf: THREE.BufferGeometry; pine: THREE.BufferGeometry; trunk: THREE.BufferGeometry }
type Materials = { canopy: THREE.Material; pine: THREE.Material; trunk: THREE.Material; depth: THREE.Material }

/** 나무를 구역별로 묶는다 */
function groupByBlock(trees: Tree[]) {
  const blocks = new Map<string, Tree[]>()
  for (const tree of trees) {
    const e = tree.matrix.elements // 12, 14 번이 위치 x, z
    const key = `${Math.floor(e[12] / BLOCK_SIZE)},${Math.floor(e[14] / BLOCK_SIZE)}`
    const block = blocks.get(key)
    if (block) block.push(tree)
    else blocks.set(key, [tree])
  }
  return [...blocks]
}

/** 같은 도형 나무들을 한 번에 그린다. depth 를 주면 그림자도 드리운다 */
function TreeInstances({ trees, geometry, material, depth, tinted }: { trees: Tree[]; geometry: THREE.BufferGeometry; material: THREE.Material; depth?: THREE.Material; tinted?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null!)
  useLayoutEffect(() => {
    const mesh = ref.current
    trees.forEach((t, i) => {
      mesh.setMatrixAt(i, t.matrix)
      if (tinted) mesh.setColorAt(i, t.color)
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    // 화면 밖 판정 범위를 이 구역 나무 위치로 잰다
    mesh.computeBoundingSphere()
  }, [trees, tinted])
  return <instancedMesh ref={ref} args={[geometry, material, trees.length]} castShadow={depth !== undefined} customDepthMaterial={depth} />
}

/** 숲 한 구역: 활엽수 수관, 소나무 수관, 줄기 */
function ForestBlock({ trees, shapes, materials }: { trees: Tree[]; shapes: Shapes; materials: Materials }) {
  const broadleaf = useMemo(() => trees.filter((t) => !t.pine), [trees])
  const pines = useMemo(() => trees.filter((t) => t.pine), [trees])
  // 그림자는 캐릭터 둘레 60m 에만 생기고 그 안은 정밀 나무가 그림자를 만든다. 폰에서는 도형 나무를 그림자용으로 한 번 더 그리지 않는다
  const depth = IS_TOUCH ? undefined : materials.depth
  return (
    <>
      {broadleaf.length > 0 && <TreeInstances trees={broadleaf} geometry={shapes.broadleaf} material={materials.canopy} depth={depth} tinted />}
      {pines.length > 0 && <TreeInstances trees={pines} geometry={shapes.pine} material={materials.pine} depth={depth} tinted />}
      <TreeInstances trees={trees} geometry={shapes.trunk} material={materials.trunk} />
    </>
  )
}

/** 지형 위에 나무를 심는다. 위성사진이 있으면 사진에서 숲인 곳에만, 사진 색으로 심는다 */
export function Forest({ terrain, trail }: { terrain: Terrain; trail: Trail }) {
  const { settled, layers } = usePhotoLayers()

  const trees = useMemo<Tree[]>(() => {
    if (!settled) return []
    const rand = seededRandom(42)
    const nearTrail = makeNearTrail(trail)
    const nearLandmark = makeLandmarkClear(terrain, trail)
    const start = trail.points[0]
    const top = trail.points[trail.points.length - 1]
    const photoCamera = top.clone().addScaledVector(summitVista(terrain, trail), -(PHOTO_CAMERA_BACK + 3))
    const blocksView = makeBlocksView(terrain, trail)
    const usePhoto = layers.length > 0
    const out: Tree[] = []
    const q = new THREE.Quaternion()
    const up = new THREE.Vector3(0, 1, 0)

    for (let tries = 0; out.length < TREE_COUNT && tries < TREE_COUNT * 8; tries++) {
      const { x, z } = scatterPoint(rand, trail, terrain, NEAR_TRAIL_SHARE, NEAR_TRAIL_RANGE)
      if (x < terrain.minX || x > terrain.maxX || z < terrain.minZ || z > terrain.maxZ) continue
      const y = sampleHeight(terrain, x, z)
      const slope = Math.hypot(sampleHeight(terrain, x + SLOPE_PROBE, z) - y, sampleHeight(terrain, x, z + SLOPE_PROBE) - y) / SLOPE_PROBE
      if (slope > MAX_SLOPE) continue
      if (nearTrail(x, z, TRAIL_CLEARANCE)) continue
      if (nearLandmark(x, z)) continue
      if ((x - start.x) ** 2 + (z - start.z) ** 2 < START_CLEARANCE ** 2) continue

      const color = new THREE.Color()
      if (usePhoto) {
        const rgb = samplePhoto(layers, x, z)
        if (!rgb || classifyGround(rgb) !== 'forest') continue
        color.setRGB((rgb[0] / 255) * PHOTO_BRIGHTEN, (rgb[1] / 255) * PHOTO_BRIGHTEN, (rgb[2] / 255) * PHOTO_BRIGHTEN, THREE.SRGBColorSpace)
      } else {
        if (y > TREE_LINE + rand() * 40) continue
        color.setHSL(0.28 + rand() * 0.06, 0.45, 0.2 + rand() * 0.1)
      }
      const pine = rand() < PINE_SHARE
      // 같은 사진 색이라도 그루마다 살짝 다르게
      color.offsetHSL((rand() - 0.5) * 0.03, (rand() - 0.5) * 0.1, (rand() - 0.5) * 0.06)
      const s = 0.7 + rand() * 0.7
      q.setFromAxisAngle(up, rand() * Math.PI * 2)
      const scale = new THREE.Vector3(s * (0.85 + rand() * 0.3), s * (0.85 + rand() * 0.4), s * (0.85 + rand() * 0.3))
      const variant = Math.floor(rand() * DETAIL_VARIANTS)
      // 기념사진 시야는 나무를 다 만든 뒤에 거른다. 앞에서 건너뛰면 난수 순서가 밀려 다른 산 숲의 나무 자리가 모두 바뀐다
      if (distanceToSegmentXZ(x, z, top, photoCamera) < PHOTO_VIEW_CLEARANCE || blocksView(x, z)) continue
      // 밑동을 30cm 묻어 비탈에서 뿌리가 뜨지 않게 한다
      out.push({ matrix: new THREE.Matrix4().compose(new THREE.Vector3(x, y - 0.3, z), q, scale), color, pine, variant })
    }
    return out
  }, [terrain, trail, settled, layers])

  // 줄기는 지나갈 수 없다. 수관은 머리 위라 막지 않는다
  useEffect(() => {
    const scale = new THREE.Vector3()
    setObstacles(
      'trees',
      trees.map((t) => {
        scale.setFromMatrixColumn(t.matrix, 0)
        const e = t.matrix.elements
        return { x: e[12], z: e[14], r: TRUNK_RADIUS * scale.length(), height: Infinity }
      }),
    )
    return () => setObstacles('trees', [])
  }, [trees])

  const shapes = useMemo(
    () => ({
      broadleaf: broadleafCanopy(),
      pine: pineCanopy(),
      trunk: new THREE.CylinderGeometry(0.22, TRUNK_RADIUS, 3.4, 5).translate(0, 1.7, 0),
    }),
    [],
  )

  // 카메라와 아바타 사이에 들어온 나무는 점무늬로 비쳐 보여 아바타를 가리지 않게 한다 (lib/occlusion)
  // 아바타 가까이는 정밀 모델(DetailTrees)이 그리므로 도형 나무는 그 안에서 그림자까지 숨긴다
  const materials = useMemo(
    () => ({
      canopy: withOcclusionFade(Object.assign(new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), { defines: seasonRule('FOLIAGE') }), CANOPY_CENTER, { ring: 'far' }),
      pine: withOcclusionFade(Object.assign(new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), { defines: seasonRule('EVERGREEN') }), CANOPY_CENTER, { ring: 'far' }),
      trunk: withOcclusionFade(new THREE.MeshStandardMaterial({ color: '#4f3a2a', roughness: 1 }), CANOPY_CENTER, { ring: 'far' }),
      depth: ringDepthMaterial(CANOPY_CENTER, 'far'),
    }),
    [],
  )

  const blocks = useMemo(() => groupByBlock(trees), [trees])

  return (
    <group>
      {blocks.map(([key, blockTrees]) => (
        <ForestBlock key={key} trees={blockTrees} shapes={shapes} materials={materials} />
      ))}
      {/* 정밀 모델은 받는 동안 도형 나무가 그대로 보인다 */}
      <Suspense fallback={null}>
        <DetailTrees trees={trees} />
      </Suspense>
    </group>
  )
}
