import './seasons'
import './fog'
import { Suspense, useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { Physics, useRapier } from '@react-three/rapier'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { standHeight, type Terrain as TerrainData, type Trail } from '../lib/data'
import { daylight } from '../lib/daylight'
import { IS_TOUCH } from '../lib/device'
import { localPlayer, sendEmote } from '../lib/net'
import { occlusionUniforms } from '../lib/occlusion'
import { landmarks } from '../lib/landmarks'
import { setAmbience } from '../lib/sound/ambience'
import { rockyFrom, stoneSteps, trailGround } from '../lib/steps'
import { mountainOf, type Mountain } from '../lib/mountains'
import { weeklyMountain, weekOf } from '../lib/weekly'
import { earnedWeatherStamp } from '../lib/weather-stamps'
import { useGame } from '../lib/store'
import { summitVista } from '../lib/summit'
import { Avatar } from './Avatar'
import { Buildings } from './Buildings'
import { touchLookSpeed, useTouchLookAcceleration, useZoomGestures } from './camera/gestures'
import { placePhotoCamera, shootPhoto } from './camera/photo-shot'
import { followCamera, newCameraRig, startCamera } from './camera/rig'
import { Colliders } from './Colliders'
import { Daylight } from './Daylight'
import { applyDevUrlOptions } from './dev-url'
import { FarSkyline } from './FarSkyline'
import { Forest } from './Forest'
import type { HikerHandle } from './Hiker'
import { Landmarks } from './landmarks/Landmarks'
import { NamsanTower } from './NamsanTower'
import { Peers } from './Peers'
import { photoLight, preparePhotoLight } from './photo-light'
import { BODY_CENTER, ROAM_LIMIT, ROAM_SOFT, createCharacter, newBody, type Character } from './player/body'
import { newFootsteps, updateFootsteps } from './player/footsteps'
import { jumpIfAsked, locateOnTrail, moveBody, placeOnTrail, standStill, turnBody, wantedStep } from './player/movement'
import { TURN_SPEED, readSteering } from './player/steering'
import { PostEffects } from './PostEffects'
import { Rocks } from './Rocks'
import { Falling } from './Falling'
import { Rain } from './Rain'
import { CloudSea } from './CloudSea'
import { SummitFlag } from './SummitFlag'
import { SummitRock } from './SummitRock'
import { Terrain } from './Terrain'
import { TrailDetails } from './TrailDetails'
import { WarmUp } from './WarmUp'

/** 북한산 능선이 보이는 산에서 안개가 끝까지 짙어지는 거리(m). 보통(6km)대로면 산 지형 끝자락이 더 먼 북한산보다 하얗게 뜬다 */
const RIDGE_FOG_END = 12000
/** 아바타 가슴 높이(발에서 m). 가림 판정과 기념사진 시선의 기준이다 */
const CHEST_HEIGHT = 1.2
/** 한밤 기념사진에서 캐릭터를 비추는 빛의 세기. 낮에는 켜지 않고 해 질 무렵부터 건물 불빛과 함께 세진다 */
const PHOTO_LIGHT = 0.45
/** 이 시간보다 오래 땅에서 떨어져 있으면 공중 동작으로 바꾼다(s). 턱을 내려설 때마다 다리를 접지 않게 */
const AIRBORNE_AFTER = 0.12
/** 터치 둘러보기 관성. 손가락을 떼면 잠깐 미끄러지다 멈춘다 (drei 와 World 가 프레임마다 한 번씩 update 하므로 두 번 적용된다) */
const TOUCH_LOOK_DAMPING = 0.08
/** 정상에서 이만큼(m) 앞이면 닿은 것으로 본다. 끝점에 딱 맞춰 서기는 어렵다 */
const SUMMIT_REACH = 0.5
/** 사진 카메라가 자리 잡은 뒤 이 번째 프레임을 찍는다 */
const PHOTO_FRAME = 3
/** 캐릭터와 카메라가 자리 잡고 이만큼 그린 뒤 첫 화면을 걷어 낸다 */
const READY_FRAMES = 5

type Props = { terrain: TerrainData; trail: Trail; mountains: Mountain[] }

/** 물리 세계(Rapier). 시뮬레이션할 물체는 없고 캐릭터 컨트롤러와 카메라 레이가 충돌체를 묻는 데만 쓴다 */
export function World(props: Props) {
  return (
    <Suspense fallback={null}>
      <Physics gravity={[0, 0, 0]} timeStep="vary">
        <Colliders terrain={props.terrain} trail={props.trail} />
        <WorldScene {...props} />
      </Physics>
    </Suspense>
  )
}

/** 앞으로 걸어서 이정표를 처음 지나면 도착을 알리고, 정상에 닿으면 기록을 남긴다. 완등한 뒤 둘러보는 동안에는 아무것도 하지 않는다 */
function celebrateArrivals(trail: Trail, distance: number, mountains: Mountain[]) {
  const game = useGame.getState()
  if (game.finishedAt !== null) return
  const { id, checkpoints } = trail.data
  let reached = game.reachedCheckpoint
  while (reached + 1 < checkpoints.length && distance >= checkpoints[reached + 1].distance) reached++
  if (reached > game.reachedCheckpoint) game.reachCheckpoint(reached)

  if (distance < trail.length - SUMMIT_REACH) return
  const startedAt = game.startedAt ?? Date.now()
  const weather = earnedWeatherStamp()
  game.reachSummit({
    trailId: id,
    finishedAt: new Date().toISOString(),
    durationSec: Math.round((Date.now() - startedAt) / 1000),
    // 일요일 밤에 출발해 자정을 넘겨도 받을 수 있게 출발한 때로 본다
    ...(weeklyMountain(mountains, startedAt).id === mountainOf(id) && { weekly: weekOf(startedAt) }),
    ...(weather && { weather }),
  })
  // 머리 위에 「⛰️🚩 정상이다」를 저절로 띄운다 (같이 오르는 사람들 화면에도)
  sendEmote('summit')
}

/** 등산로에서 멀어진 정도(0~1). 0.05 단위로 끊어, 조금 움직일 때마다 화면(React)을 다시 그리지 않게 한다 */
const roamLevel = (away: number) => Math.round(THREE.MathUtils.smoothstep(Math.min(away, ROAM_LIMIT), ROAM_SOFT, ROAM_LIMIT) * 20) / 20

/** 3D 장면과 매 프레임 하는 일: 조작 읽기, 이동, 발걸음, 캐릭터 그림, 카메라 */
function WorldScene({ terrain, trail, mountains }: Props) {
  const camera = useThree((s) => s.camera)
  const gl = useThree((s) => s.gl)
  const size = useThree((s) => s.size)
  const scene = useThree((s) => s.scene)
  const physics = useRapier()
  const { world, rapier } = physics
  const avatar = useGame((s) => s.avatar)

  const hiker = useRef<HikerHandle>(null!)
  const controls = useRef<OrbitControlsImpl>(null!)
  const character = useRef<Character | null>(null)
  const body = useRef(newBody())
  const footsteps = useRef(newFootsteps())
  const rig = useRef(newCameraRig())
  /** 산속 소리를 마지막으로 맞춘 시각(ms) */
  const ambienceAt = useRef(0)
  /** 지금까지 그린 프레임 수와 사진 모드에서 그린 프레임 수 */
  const frames = useRef({ drawn: 0, photo: 0 })

  const steps = useMemo(() => stoneSteps(terrain, trail), [terrain, trail])
  const trailHeight = useMemo(() => trailGround(terrain, trail), [terrain, trail])
  const rockFrom = useMemo(() => rockyFrom(trail), [trail])
  // 정상에서 가장 낮게 트인 방향 (기념사진 배경으로 쓸 풍경 쪽)
  const vista = useMemo(() => summitVista(terrain, trail), [terrain, trail])

  // 개발 중에는 콘솔과 화면 시험 스크립트에서 장면을 들여다볼 수 있게 꺼내 둔다 (그릴 물체 수 세기 등)
  useEffect(() => {
    if (import.meta.env.DEV) Object.assign(window, { __scene: scene, __gl: gl })
  }, [scene, gl])

  useEffect(() => {
    const made = createCharacter({ world, rapier })
    character.current = made
    // 다음 프레임에 지금 store 위치로 다시 놓는다
    body.current.synced.distance = NaN
    return () => {
      character.current = null
      world.removeCharacterController(made.controller)
      world.removeCollider(made.collider, false)
    }
  }, [world, rapier])

  useTouchLookAcceleration(gl, controls)
  useZoomGestures(gl, rig)

  useEffect(() => {
    applyDevUrlOptions(trail.length)
    startCamera(rig.current, camera, controls.current, trail, useGame.getState().distance)
  }, [camera, trail])

  useFrame((_, rawDt) => {
    if (!character.current) return
    const dt = Math.min(rawDt, 0.1)
    const game = useGame.getState()
    const hiking = game.mode === 'hiking'
    const ground = { terrain, trail, steps }
    const b = body.current
    if (game.distance !== b.synced.distance || game.offset !== b.synced.offset || b.placedOn !== trail.data.id) {
      placeOnTrail(b, ground, game.distance, game.offset)
      rig.current.footY = NaN
    }

    // 1) 이동: 조작을 읽어 몸을 돌리고 걷는다
    jumpIfAsked(b, hiking)
    const steering = readSteering(b, trail, game.distance, dt)
    turnBody(b, steering, hiking, dt)
    let walked = 0
    if (hiking) {
      const onStairs = footsteps.current.stair >= 0
      walked = moveBody(b, character.current, wantedStep(b, steering, trail, game.distance, onStairs, dt), dt)
    } else standStill(b, ground, game.distance, game.offset)
    const { distance, heading, offset, away } = locateOnTrail(b, ground, game.distance)
    character.current.collider.setTranslation({ x: b.x, y: b.y + BODY_CENTER, z: b.z })

    if (hiking) {
      if (offset !== game.offset) game.setOffset(offset)
      const roam = roamLevel(away)
      if (roam !== game.roam) game.setRoam(roam)
      // 실제로 움직인 만큼 걸음 동작을 돌린다 (벽에 막히면 제자리걸음을 하지 않게). 제자리에서 돌 때도 발을 조금 뗀다
      if (steering.move !== 0 && walked > 1e-4) hiker.current.stride(walked * Math.sign(steering.move))
      else if (steering.turn !== 0) hiker.current.stride(TURN_SPEED * dt * 0.3)
      if (distance !== game.distance) game.setDistance(distance)
      celebrateArrivals(trail, distance, mountains)
    }
    b.synced = { distance, offset }

    // 2) 발걸음: 계단을 딛는 높이와 발소리
    const moved = Math.abs(distance - game.distance) + Math.abs(offset - game.offset)
    const walk = { trail, steps, trailHeight, rockFrom, distance, offset, moved, grounded: b.grounded, running: steering.running }
    updateFootsteps(footsteps.current, walk, dt)

    // 3) 캐릭터 그림
    const feet = new THREE.Vector3(b.x, b.y + footsteps.current.lift, b.z)
    const airborne = b.airTime > AIRBORNE_AFTER
    hiker.current.group.position.copy(feet)
    hiker.current.group.rotation.y = b.yaw
    hiker.current.setCheering(!hiking && game.mode !== 'lobby')
    hiker.current.setAirborne(airborne)
    // 카메라와 아바타 사이에 낀 나무·바위를 비울 기준점
    occlusionUniforms.uOccTarget.value.copy(feet).setY(feet.y + CHEST_HEIGHT)

    // 같이하기 서버로 보낼 내 상태. jump 는 땅에서 떠 있는 높이라 다른 사람 화면에서 점프로 보인다
    const jump = airborne ? Math.max(0, b.y - standHeight(terrain, b.x, b.z)) : 0
    Object.assign(localPlayer, { course: trail.data.id, avatar: game.avatar, distance, offset, jump, mode: game.mode })
    if (hiking) localPlayer.facing = b.yaw - heading

    // 산속 소리: 1초에 한 번, 높이와 밤낮, 가까운 물과 절에 맞춘다
    if (performance.now() - ambienceAt.current > 1000) {
      ambienceAt.current = performance.now()
      const height = (feet.y - terrain.minHeight) / (terrain.maxHeight - terrain.minHeight)
      setAmbience({ height, night: daylight.stars, x: b.x, z: b.z, marks: landmarks(terrain, trail) })
    }

    // 4) 카메라
    if (game.mode === 'photo') {
      hiker.current.group.rotation.y = Math.atan2(-vista.x, -vista.z) // 카메라를 바라본다
      preparePhotoLight(hiker.current.group)
      photoLight.value = PHOTO_LIGHT * daylight.cityLights
      placePhotoCamera(camera, terrain, feet, vista)
      if (++frames.current.photo === PHOTO_FRAME) game.setPhoto(shootPhoto(gl.domElement, camera, trail.data, feet))
    } else {
      frames.current.photo = 0
      photoLight.value = 0
      const view = { camera, controls: controls.current, size, terrain, physics, character: character.current, body: b, feet, steering, mode: game.mode }
      followCamera(rig.current, view, dt)
      if (frames.current.drawn < READY_FRAMES && ++frames.current.drawn === READY_FRAMES) useGame.setState({ sceneReady: true })
    }
    occlusionUniforms.uOccCamera.value.copy(camera.position)
  })

  return (
    <>
      <Daylight trail={trail} />
      <Falling />
      <Rain />
      <CloudSea />
      <fog attach="fog" args={['#c9d6e3', 800, terrain.ridge ? RIDGE_FOG_END : 6000]} />
      <Terrain terrain={terrain} trail={trail} />
      <Forest terrain={terrain} trail={trail} />
      <Rocks terrain={terrain} trail={trail} />
      <Buildings terrain={terrain} trail={trail} />
      {trail.data.mountain === '인왕산' && <NamsanTower terrain={terrain} />}
      <FarSkyline terrain={terrain} />
      <TrailDetails terrain={terrain} trail={trail} />
      <SummitFlag terrain={terrain} trail={trail} />
      <SummitRock terrain={terrain} trail={trail} />
      <Landmarks terrain={terrain} trail={trail} />
      <Avatar ref={hiker} kind={avatar} />
      <Peers terrain={terrain} trail={trail} />
      <WarmUp trail={trail} />
      <PostEffects />
      <OrbitControls
        ref={controls}
        makeDefault
        enablePan={false}
        // 거리는 휠 처리와 스프링 암이 맡는다
        enableZoom={false}
        minDistance={0.5}
        maxDistance={100}
        // 바로 위에서 내려다보면 지도처럼 보이므로 너무 눕히지도 세우지도 않는다
        minPolarAngle={Math.PI * 0.2}
        maxPolarAngle={Math.PI * 0.49}
        // 마우스로 끌면 캐릭터 둘레를 돌아 정면도 볼 수 있다. 걷기 시작하면 다시 등 뒤로 따라간다
        // 터치는 손가락 1px 에 도는 각도를 화면 높이와 상관없이 맞추고 관성을 조금 준다
        rotateSpeed={IS_TOUCH ? touchLookSpeed(size.height) : 0.6}
        enableDamping={IS_TOUCH}
        dampingFactor={TOUCH_LOOK_DAMPING}
        onStart={() => {
          rig.current.freeLook = true
          rig.current.dragging = true
        }}
        onEnd={() => {
          rig.current.dragging = false
          rig.current.dragEndedAt = performance.now()
        }}
      />
    </>
  )
}
