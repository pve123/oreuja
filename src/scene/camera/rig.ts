import * as THREE from 'three'
import type { RapierContext } from '@react-three/rapier'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { meshHeight, type Terrain, type Trail } from '../../lib/data'
import { IS_TOUCH } from '../../lib/device'
import { easing, shortestTurn } from '../../lib/motion'
import { cameraBlockers } from '../../lib/obstacles'
import { input, type Mode } from '../../lib/store'
import type { Body, Character } from '../player/body'
import type { Steering } from '../player/steering'

/** 카메라 높이가 캐릭터 높이를 따라가는 빠르기. 계단에서 카메라가 덜컹거리지 않게 몸보다 느리게 */
const CAMERA_Y_RATE = 6
/**
 * 걷는 동안 카메라가 바라보는 점의 높이(발에서 m). 머리 조금 위라 캐릭터가 화면 아래쪽에 서고 그 위로 앞길과 먼 풍경이 들어온다
 */
const CAMERA_TARGET_HEIGHT = 2.2
/** 베이스캠프에서 바라보는 점의 높이(발에서 m). 캐릭터 어깨쯤이라 캐릭터가 화면 가운데에 온다 */
const LOBBY_TARGET_HEIGHT = 1.5
/** 점프 중 카메라가 바라보는 높이를 발밑 땅보다 이만큼 아래로는 내리지 않는다(m). 오르막에서 기준점이 땅속에 들어가 땅 밑이 보이지 않게 */
const CAMERA_GROUND_FLOOR = 0.2
/** 카메라 자체도 그 자리 땅보다 이만큼은 위에 둔다(m) */
const CAMERA_GROUND_CLEARANCE = 0.4
/** 첫 화면 카메라 거리(m). 캐릭터 온몸과 앞길이 함께 보이게 가장 가까운 거리보다 조금 떨어져 시작한다 */
const CAMERA_START_DISTANCE = 7
/*
 * 스프링 암 (Unreal SpringArm 과 같은 방식): 캐릭터에서 카메라 쪽으로 레이를 쏴 지형·건물에 막히면 그 앞으로 당긴다.
 * 막히면 바로 당기고, 풀리면 천천히 원래 거리로 돌아간다.
 */
/** 막힌 곳보다 이만큼(m) 앞에 카메라를 둔다. 카메라 앞면이 벽을 뚫고 보이지 않게 */
const CAMERA_PROBE_MARGIN = 0.3
/** 아무리 막혀도 이 거리(m)보다는 당기지 않는다. 더 가까우면 화면이 캐릭터로 가득 찬다 */
const CAMERA_MIN_ARM = 1.2
/** 막힘이 풀린 뒤 원래 거리로 돌아가는 빠르기 */
const CAMERA_RELEASE_RATE = 3
/**
 * 걷는 동안 카메라가 캐릭터를 내려다보는 각도. 낮게 잡아야 오르막에서도 화면이 발밑 땅으로 차지 않고 하늘과 능선이 보인다.
 * 마우스·손가락으로 둘러보는 동안에는 고른 각도를 두고, 다시 걸으면 이 각도로 돌아온다
 */
const CAMERA_PITCH = THREE.MathUtils.degToRad(13)
/*
 * 베이스캠프 카메라: 캐릭터 앞쪽 비스듬히(정면에서 LOBBY_ANGLE 만큼 돈 곳) LOBBY_ARM 거리에서 낮게 비추고 천천히 흔든다.
 * 왼쪽(좁은 화면은 아래쪽)에 베이스캠프 창이 있어 화면을 옮겨(view offset) 캐릭터가 남은 자리 가운데에 오게 한다.
 */
/** 정면에서 돈 각도(rad, 약 30°). 얼굴과 옆모습이 함께 보인다 */
const LOBBY_ANGLE = 0.55
/** 카메라가 좌우로 천천히 흔들리는 폭(rad) */
const LOBBY_SWAY = 0.12
/** 캐릭터와 카메라 거리(m) */
const LOBBY_ARM = 6
/** 내려다보는 각도. 낮게 비춰 캐릭터가 크게 보인다 */
const LOBBY_PITCH = THREE.MathUtils.degToRad(9)
/** 화면을 옮기는 비율. 넓은 화면은 오른쪽과 조금 위로(아래 캐릭터 줄·출발 버튼을 피해), 좁은 화면은 위쪽으로 */
const LOBBY_SHIFT_X = 0.2
const LOBBY_SHIFT_UP = 0.16
const LOBBY_SHIFT_UP_NARROW = 0.3
/** 이보다 좁은 화면(px)은 패널이 위아래로 쌓인다 (CSS 의 좁은 화면 기준 760px 에 맞춘다) */
const NARROW_WIDTH = 760
/** 좁은 컴퓨터 창에서 걷는 동안 화면을 내리는 비율. 위에 쌓인 코스·진행 패널 밑으로 캐릭터가 보이게 한다 */
const NARROW_HIKE_SHIFT_DOWN = 0.12
/** 카메라가 캐릭터 등 뒤로 돌아가는 빠르기 (클수록 빨리) */
const FOLLOW_RATE = 5
/** 저절로 걷는 동안 손가락·마우스로 둘러본 뒤 이 시간(ms)이 지나면 카메라가 다시 등 뒤로 돌아온다 */
const AUTO_RECENTER_MS = 2500

/** 카메라 상태 */
export type CameraRig = {
  /** 휠이나 두 손가락으로 고른 카메라 거리(m) */
  arm: number
  /** 스프링 암이 실제로 보여 주는 거리(m) */
  shownArm: number
  /** 지난 프레임에 바라본 점. 이번 프레임에 캐릭터가 움직인 만큼 카메라도 함께 옮긴다 */
  lastTarget: THREE.Vector3
  /** 발밑으로 삼는 높이. 계단에서 덜컹거리지 않게 몸보다 느리게 따라간다. NaN 이면 다음 프레임에 몸 높이로 맞춘다 */
  footY: number
  /** 바라보는 점의 높이(발에서 m). 베이스캠프와 걷기 사이를 부드럽게 오간다 */
  targetHeight: number
  /** 손가락이나 마우스로 카메라를 돌려 둘러보는 중. 다시 걷거나 몸을 돌리면 등 뒤로 돌아간다 */
  freeLook: boolean
  /** 지금 화면을 누르고 있는지와 마지막으로 손을 뗀 때(ms) */
  dragging: boolean
  dragEndedAt: number
  /** 화면을 옮긴 정도(0~1). lobbyShift 는 베이스캠프 창을, hikeShift 는 좁은 창에서 걷는 동안 위 패널을 피한다 */
  lobbyShift: number
  hikeShift: number
}
export const newCameraRig = (): CameraRig => ({
  arm: CAMERA_START_DISTANCE,
  shownArm: CAMERA_START_DISTANCE,
  lastTarget: new THREE.Vector3(),
  footY: NaN,
  targetHeight: LOBBY_TARGET_HEIGHT,
  freeLook: false,
  dragging: false,
  dragEndedAt: 0,
  lobbyShift: 0,
  hikeShift: 0,
})

/** 처음 카메라 위치: 캐릭터 등 뒤에서 어깨 너머로 조금 내려다본다 */
export function startCamera(rig: CameraRig, camera: THREE.Camera, controls: OrbitControlsImpl, trail: Trail, distance: number) {
  const start = trail.positionAt(distance)
  const heading = trail.headingAt(distance)
  const back = Math.cos(CAMERA_PITCH) * CAMERA_START_DISTANCE
  const up = Math.sin(CAMERA_PITCH) * CAMERA_START_DISTANCE
  rig.arm = rig.shownArm = CAMERA_START_DISTANCE
  rig.lastTarget.copy(start).setY(start.y + rig.targetHeight)
  camera.position.set(start.x - Math.sin(heading) * back, rig.lastTarget.y + up, start.z - Math.cos(heading) * back)
  controls.target.copy(rig.lastTarget)
  controls.update()
}

type FollowScene = {
  camera: THREE.Camera
  controls: OrbitControlsImpl
  size: { width: number; height: number }
  terrain: Terrain
  physics: Pick<RapierContext, 'world' | 'rapier'>
  character: Character
  body: Body
  /** 화면에 그린 발바닥 위치 */
  feet: THREE.Vector3
  steering: Steering
  mode: Mode
}

/** 걷기와 베이스캠프의 카메라: 캐릭터를 따라가고, 등 뒤로 돌아가고, 막히면 당긴다 */
export function followCamera(rig: CameraRig, scene: FollowScene, dt: number) {
  const { camera, controls, size, terrain, body, feet, steering, mode } = scene
  const lobby = mode === 'lobby'
  const target = followTarget(rig, terrain, body, feet, lobby, dt)
  // 안전망: 카메라 값이 한 번이라도 깨지면(NaN) 다음 프레임에도 계속 깨진 채로 남아 화면이 비므로, 캐릭터 등 뒤로 다시 놓는다
  const sum = (v: THREE.Vector3) => v.x + v.y + v.z
  if (!Number.isFinite(sum(camera.position) + sum(rig.lastTarget))) {
    rig.lastTarget.copy(target)
    camera.position.set(target.x - Math.sin(body.yaw) * CAMERA_START_DISTANCE, target.y + 2.5, target.z - Math.cos(body.yaw) * CAMERA_START_DISTANCE)
  }
  camera.position.add(target.clone().sub(rig.lastTarget))

  // 스프링 암이 당겨 둔 거리를 풀어, 사용자가 고른 거리(arm) 기준으로 각도를 다룬다
  const arm = lobby ? LOBBY_ARM : rig.arm
  const dir = camera.position.clone().sub(target)
  if (dir.lengthSq() < 1e-6) dir.set(0, 0.4, -1)
  dir.normalize()
  camera.position.copy(target).addScaledVector(dir, arm)

  if (shouldRecenter(rig, steering, lobby)) rig.freeLook = false
  if (!rig.freeLook) swingBehind(camera, target, body.yaw, arm, lobby, dt)
  shiftView(rig, camera as THREE.PerspectiveCamera, size, lobby, dt)

  controls.target.copy(target)
  rig.lastTarget.copy(target)
  controls.update()
  pullInFrontOfWalls(rig, scene, target, arm, dt)
}

/** 카메라가 바라볼 점. 높이는 몸보다 느리게 따라가, 계단을 오르거나 점프할 때 화면이 덜컹거리지 않게 한다 (점프는 더 느리게) */
function followTarget(rig: CameraRig, terrain: Terrain, body: Body, feet: THREE.Vector3, lobby: boolean, dt: number) {
  // 처음이나 다시 오르기, 코스 바꾸기로 자리를 옮겼거나 3m 넘게 어긋나면 바로 맞춘다. 공중 높이 계산보다 먼저 해야 NaN 이 카메라에 섞이지 않는다
  if (Number.isNaN(rig.footY) || Math.abs(rig.footY - feet.y) > 3) rig.footY = feet.y
  const wantedY = body.airTime > 0 ? Math.min(feet.y, rig.footY + 0.02) : feet.y
  rig.footY += (wantedY - rig.footY) * easing(CAMERA_Y_RATE, dt)
  // 오르막으로 뛰면 앞쪽 땅이 느리게 따라오는 높이보다 높아진다. 발밑 땅보다 내려가지 않게 받친다
  rig.footY = Math.max(rig.footY, Math.min(feet.y, meshHeight(terrain, feet.x, feet.z)) - CAMERA_GROUND_FLOOR)
  // 베이스캠프와 걷기는 바라보는 높이가 달라, 오가며 화면이 튀지 않게 천천히 바꾼다
  const wantedHeight = lobby ? LOBBY_TARGET_HEIGHT : CAMERA_TARGET_HEIGHT
  rig.targetHeight += (wantedHeight - rig.targetHeight) * easing(FOLLOW_RATE, dt)
  return new THREE.Vector3(feet.x, rig.footY + rig.targetHeight, feet.z)
}

/** 둘러보기를 끝내고 등 뒤로 돌아갈 때인지: 다시 걷거나 몸을 돌릴 때, 베이스캠프, 저절로 걷는 중 손을 떼고 잠깐 지났을 때 */
function shouldRecenter(rig: CameraRig, { by }: Steering, lobby: boolean) {
  if (input.forward || input.backward || input.left || input.right || by === 'stick' || lobby) return true
  return by === 'auto' && performance.now() - rig.dragEndedAt > AUTO_RECENTER_MS && !rig.dragging
}

/** 캐릭터 등 뒤로 부드럽게 돌아간다. 베이스캠프에서는 캐릭터 앞쪽 비스듬히 돌아가 낮게 비춘다 */
function swingBehind(camera: THREE.Camera, target: THREE.Vector3, yaw: number, arm: number, lobby: boolean, dt: number) {
  const off = camera.position.clone().sub(target)
  const horizontal = Math.hypot(off.x, off.z)
  const wanted = lobby ? yaw + LOBBY_ANGLE + Math.sin(performance.now() / 5000) * LOBBY_SWAY : yaw + Math.PI
  const k = easing(FOLLOW_RATE, dt)
  const now = Math.atan2(off.x, off.z)
  const azimuth = now + shortestTurn(now, wanted) * k
  const wantedY = target.y + Math.sin(lobby ? LOBBY_PITCH : CAMERA_PITCH) * arm
  const y = camera.position.y + (wantedY - camera.position.y) * k
  camera.position.set(target.x + Math.sin(azimuth) * horizontal, y, target.z + Math.cos(azimuth) * horizontal)
}

/**
 * 베이스캠프 창에 가리지 않게 화면을 옮긴다. 열고 닫을 때 부드럽게 미끄러진다.
 * 좁은 컴퓨터 창에서 걷는 동안에는 위에 쌓인 패널에 캐릭터가 가리지 않게 화면을 조금 내린다 (폰은 아래에 조작 단추가 있어 그대로 둔다)
 */
function shiftView(rig: CameraRig, camera: THREE.PerspectiveCamera, { width, height }: FollowScene['size'], lobby: boolean, dt: number) {
  const narrow = width < NARROW_WIDTH
  const k = easing(4, dt) // 1초쯤이면 다 옮겨진다
  rig.lobbyShift += ((lobby ? 1 : 0) - rig.lobbyShift) * k
  rig.hikeShift += ((!lobby && narrow && !IS_TOUCH ? 1 : 0) - rig.hikeShift) * k
  if (rig.lobbyShift > 0.002 || rig.hikeShift > 0.002) {
    const up = height * (narrow ? LOBBY_SHIFT_UP_NARROW : LOBBY_SHIFT_UP) * rig.lobbyShift - height * NARROW_HIKE_SHIFT_DOWN * rig.hikeShift
    camera.setViewOffset(width, height, narrow ? 0 : -width * LOBBY_SHIFT_X * rig.lobbyShift, up, width, height)
  } else if (camera.view?.enabled) camera.clearViewOffset()
}

/** 스프링 암: 캐릭터에서 카메라 쪽으로 레이를 쏴 지형·계단·건물에 막히면 그 앞으로 당긴다 */
function pullInFrontOfWalls(rig: CameraRig, { camera, terrain, physics, character }: FollowScene, target: THREE.Vector3, arm: number, dt: number) {
  const dir = camera.position.clone().sub(target).normalize()
  const isBlocker = (c: { handle: number }) => cameraBlockers.has(c.handle)
  const hit = physics.world.castRay(new physics.rapier.Ray(target, dir), arm, true, undefined, undefined, character.collider, undefined, isBlocker)
  const reach = hit ? Math.max(CAMERA_MIN_ARM, hit.timeOfImpact - CAMERA_PROBE_MARGIN) : arm
  rig.shownArm = reach < rig.shownArm ? reach : rig.shownArm + (reach - rig.shownArm) * easing(CAMERA_RELEASE_RATE, dt)
  camera.position.copy(target).addScaledVector(dir, rig.shownArm)
  // 마지막 안전망: 레이가 놓친 비탈(점프 중 낮은 기준점 등)에서도 카메라가 땅속에 들어가지 않게 올린다
  const floor = meshHeight(terrain, camera.position.x, camera.position.z) + CAMERA_GROUND_CLEARANCE
  if (camera.position.y < floor) camera.position.setY(floor)
}
