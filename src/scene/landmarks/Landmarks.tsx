import { useEffect, useMemo } from 'react'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import type { Terrain, Trail } from '../../lib/data'
import { LANDMARK_ICON, landmarks, type Landmark } from '../../lib/landmarks'
import { setObstacles } from '../../lib/obstacles'
import { useGame } from '../../lib/store'
import { BookLounge } from './BookLounge'
import { Boulder } from './Boulder'
import { Cairn } from './Cairn'
import { FortressGate } from './FortressGate'
import { Gate } from './Gate'
import { Hut } from './Hut'
import { Junction } from './Junction'
import { Bench } from './parts'
import { Pavilion } from './Pavilion'
import { Peak } from './Peak'
import { RockGate } from './RockGate'
import { Ruins } from './Ruins'
import { Signpost } from './Signpost'
import { Spring } from './Spring'
import { Temple } from './Temple'
import { Trailhead } from './Trailhead'
import { TrailSlab } from './TrailSlab'
import { ViewDeck } from './ViewDeck'
import { Waterfall } from './Waterfall'

/** 이 등산로 거리(m) 안의 랜드마크만 이름을 띄운다 */
const LABEL_RANGE = 300
/** 캐릭터에서 이 직선거리(m) 안의 랜드마크만 모형을 그린다. 폰에서 그리기 횟수를 줄인다 (충돌은 거리와 상관없이 둔다) */
export const DRAW_RANGE = 350

/** 등산로를 따라 지형 위에 까는 바위(마당바위·기차바위·능선)면 TrailSlab 모양, 아니면 null */
function trailSlabMode(kind: Landmark['kind']) {
  if (kind === 'slab') return 'yard'
  if (kind === 'ropes' || kind === 'ridge') return kind
  return null
}

/** 이정표마다 이름에 맞는 랜드마크(돌탑, 암자, 산장, 성문, 폭포…)를 세우고, 가까운 것만 이름을 띄운다 */
export function Landmarks({ terrain, trail }: { terrain: Terrain; trail: Trail }) {
  const list = useMemo(() => landmarks(terrain, trail), [terrain, trail])
  // 50m 단위로만 다시 그려서 걸을 때마다 렌더링하지 않게 한다
  const walked = useGame((s) => Math.floor(s.distance / 50)) * 50
  // 그릴지는 등산로 거리가 아니라 직선거리로 정한다. 갈지자 길에서 가까이 보이는 모형이 갑자기 나타나지 않게
  const here = useMemo(() => trail.positionAt(walked), [trail, walked])
  const isNear = (p: THREE.Vector3) => p.distanceTo(here) < DRAW_RANGE + 50

  useEffect(() => {
    setObstacles('landmarks', list.flatMap((l) => l.colliders))
    return () => setObstacles('landmarks', [])
  }, [list])

  return (
    <group>
      {/* 지형 위에 까는 바위는 등산로를 따라 세계 좌표로 그린다 */}
      {list.map((l) => {
        const mode = trailSlabMode(l.kind)
        if (!mode || !isNear(l.position)) return null
        return <TrailSlab key={`${l.name}-slab`} terrain={terrain} trail={trail} at={l.distance} name={l.name} mode={mode} />
      })}
      {list.map((l) => (
        <group key={l.name} position={l.position} rotation={[0, l.rotation, 0]}>
          {isNear(l.position) && <LandmarkBody landmark={l} trail={trail} />}
          {Math.abs(l.distance - walked) < LABEL_RANGE && (
            <Html position={[0, l.label, 0]} center distanceFactor={16} zIndexRange={[10, 0]}>
              <div className="landmark-label">
                <span className="landmark-icon" aria-hidden>
                  {LANDMARK_ICON[l.kind]}
                </span>
                {l.name}
              </div>
            </Html>
          )}
        </group>
      ))}
    </group>
  )
}

/** 랜드마크 종류에 맞는 모형. 기준 좌표 +z 가 정면이다 */
function LandmarkBody({ landmark, trail }: { landmark: Landmark; trail: Trail }) {
  switch (landmark.kind) {
    case 'cairn':
      return <Cairn seed={landmark.distance} />
    case 'pass':
      return (
        <>
          <group position={[-0.9, 0, 0]}>
            <Cairn seed={landmark.distance} />
          </group>
          <Bench position={[1.3, 0, 0.2]} />
        </>
      )
    case 'temple':
      return <Temple />
    case 'hut':
      return <Hut twoStory={landmark.name.includes('대피소')} />
    case 'gate':
      return <Gate />
    case 'fortress':
      return <FortressGate title="肅靖門" />
    case 'ruins':
      return <Ruins seed={landmark.distance} />
    case 'waterfall':
      return <Waterfall />
    case 'boulder':
      return <Boulder name={landmark.name} seed={landmark.distance} />
    case 'peak':
      return <Peak name={landmark.name} seed={landmark.distance} />
    case 'pavilion':
      return <Pavilion />
    case 'lounge':
      return <BookLounge />
    case 'deck':
      return <ViewDeck />
    case 'rockgate':
      return <RockGate name={landmark.name} seed={landmark.distance} />
    case 'slab':
    case 'ropes':
    case 'ridge':
      // Landmarks 에서 TrailSlab 으로 따로 그린다
      return null
    case 'junction':
      return <Junction />
    case 'spring':
      return <Spring />
    case 'trailhead':
      return <Trailhead mountain={trail.data.mountain} park={trail.data.park} />
    default:
      return <Signpost />
  }
}
