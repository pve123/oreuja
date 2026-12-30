import * as THREE from 'three'
import { meshHeight, standHeight, type Terrain, type Trail } from '../../lib/data'
import { easing } from '../../lib/motion'
import { playJump, playLand } from '../../lib/sound/effects'
import { groundAt, type stoneSteps } from '../../lib/steps'
import { input } from '../../lib/store'
import { BODY_CENTER, ROAM_LIMIT, ROAM_SOFT, type Body, type Character } from './body'
import { TURN_SPEED, type Steering } from './steering'

/** 걷는 빠르기(m/s). 게임 속도라 실제의 약 5배다 */
const WALK_SPEED = 6
/** 쉬운 조작의 저절로 걷기 빠르기(m/s). 버튼만 누르고 기다리면 6m/s 는 답답해서 1.5배로 걷는다 */
const EASY_WALK_SPEED = 9
/** 뛰는 빠르기(m/s) */
const RUN_SPEED = 15
/** ↓ 로 뒤로 물러나는 빠르기(m/s). 뒷걸음은 앞으로 걷기의 절반 */
const BACK_SPEED = 3
/** 뛰면서 뒤로 물러나는 빠르기(m/s) */
const BACK_RUN_SPEED = 6
/** 경계에 닿을 때 바깥쪽 걸음 빠르기가 이만큼으로 줄어든다 */
const ROAM_EDGE_SPEED = 0.25
/** 오르막 계단에서는 이만큼 느리게 걷는다 */
const STAIR_UP_SPEED = 0.8
/**
 * 몸을 돌리는 빠르기가 목표 빠르기를 따라가는 정도. 누르자마자 최고 빠르기로 돌거나 떼자마자 딱 멈추면 뻣뻣해 보여,
 * 0.1초쯤 걸려 붙고 멈추게 한다
 */
const TURN_EASE = 12
/** 뛰어오르는 빠르기(m/s). 약 1m 높이까지 뛴다 */
const JUMP_SPEED = 5.5
/** 중력(m/s²). 실제(9.8)보다 세게 해서 경쾌하게 */
const GRAVITY = 15
/** 땅에 서 있을 때도 아래로 살짝 눌러 비탈에서 뜨지 않게 (m/s) */
const GROUND_STICK = 2
/** 이보다 오래(초) 떠 있다가 땅에 닿으면 착지 소리를 낸다. 낮은 턱과 계단을 내려올 때는 내지 않는다 */
const LAND_SOUND_AFTER = 0.35
/** 발이 땅보다 이만큼 아래로 내려가면 바닥을 뚫은 것으로 보고 땅 위로 올린다(m) */
const FALL_RESCUE = 0.5
/** 몸을 새 자리에 놓을 때 땅보다 띄우는 높이(m). 땅에 살짝 묻힌 채 시작하지 않게 */
const PLACE_LIFT = 0.05

/** 걷는 땅: 지형, 등산로, 돌계단 */
export type Ground = { terrain: Terrain; trail: Trail; steps: ReturnType<typeof stoneSteps> }

/** 등산로의 그 지점 땅(또는 디딤판) 위에 몸을 놓는다 (처음, 코스 바꾸기, 다시 오르기) */
export function placeOnTrail(b: Body, { terrain, trail, steps }: Ground, distance: number, offset: number) {
  b.placedOn = trail.data.id
  const h = trail.headingAt(distance)
  const p = trail.positionAt(distance)
  b.x = p.x - Math.cos(h) * offset
  b.z = p.z + Math.sin(h) * offset
  b.y = groundAt(terrain, trail, steps, distance, offset, b.x, b.z).y + PLACE_LIFT
  b.yaw = h
  b.vy = 0
}

/** 점프를 눌렀고 땅에 서 있으면 뛰어오른다. 걷는 중이 아니면 누른 것만 지운다 */
export function jumpIfAsked(b: Body, hiking: boolean) {
  if (!input.jump) return
  input.jump = false
  if (!b.grounded || !hiking) return
  b.vy = JUMP_SPEED
  playJump()
}

/** 몸 돌리기: 목표 빠르기를 부드럽게 따라가며 돈다. 걷는 중이 아니면 바로 멈춘다 */
export function turnBody(b: Body, { turn, autoTurn }: Steering, hiking: boolean, dt: number) {
  const target = turn * TURN_SPEED
  b.turnRate = hiking ? b.turnRate + (target - b.turnRate) * easing(TURN_EASE, dt) : 0
  if (Math.abs(b.turnRate) < 1e-3 && target === 0) b.turnRate = 0
  b.yaw += autoTurn + b.turnRate * dt
}

/** 이번 프레임에 옆으로 가려는 걸음(m). 계단과 경계에서 느려지고, 경계 밖으로는 나가지 않는다 */
export function wantedStep(b: Body, { move, running, by }: Steering, trail: Trail, distance: number, onStairs: boolean, dt: number) {
  if (move === 0) return { x: 0, z: 0 }
  let speed = move > 0 ? (running ? RUN_SPEED : by === 'auto' ? EASY_WALK_SPEED : WALK_SPEED) : running ? BACK_RUN_SPEED : BACK_SPEED
  const forward = { x: Math.sin(b.yaw) * move, z: Math.cos(b.yaw) * move }
  const center = trail.positionAt(distance)
  // 오르막 계단은 조금 느리게
  if (onStairs) {
    const heading = trail.headingAt(distance)
    const rise = trail.positionAt(distance + 1).y - center.y
    const along = forward.x * Math.sin(heading) + forward.z * Math.cos(heading)
    if (rise * along > 0) speed *= STAIR_UP_SPEED
  }
  // 등산로에서 멀어지는 쪽 걸음은 경계에 가까울수록 느리게
  const off = { x: b.x - center.x, z: b.z - center.z }
  const away = Math.hypot(off.x, off.z)
  if (away > ROAM_SOFT && off.x * forward.x + off.z * forward.z > 0) {
    speed *= THREE.MathUtils.lerp(1, ROAM_EDGE_SPEED, THREE.MathUtils.smoothstep(away, ROAM_SOFT, ROAM_LIMIT))
  }
  const step = { x: forward.x * speed * dt, z: forward.z * speed * dt }
  // 경계 밖으로 나갈 걸음이면 바깥쪽 성분을 빼고 컨트롤러에 넘긴다. 위치를 나중에 억지로 되돌리면
  // 바깥이 내리막일 때 오르막 쪽 땅속으로 끌려 들어가 바닥 밑으로 빠진다
  const next = { x: off.x + step.x, z: off.z + step.z }
  const nextAway = Math.hypot(next.x, next.z)
  if (nextAway > ROAM_LIMIT) {
    const outward = (step.x * next.x + step.z * next.z) / nextAway
    if (outward > 0) {
      step.x -= (next.x / nextAway) * outward
      step.z -= (next.z / nextAway) * outward
    }
  }
  return step
}

/**
 * 몸을 옮긴다. 캐릭터 컨트롤러가 나무와 바위, 건물에 부딪히면 미끄러뜨리고, 낮은 턱은 오르고, 너무 가파른 비탈은 막는다.
 * 옆으로 실제 움직인 거리(m)를 돌려준다
 */
export function moveBody(b: Body, { collider, controller }: Character, step: { x: number; z: number }, dt: number) {
  // 중력: 땅에 서 있으면 살짝 눌러 붙이고, 떠 있으면 떨어진다
  b.vy = b.grounded && b.vy <= 0 ? -GROUND_STICK : b.vy - GRAVITY * dt
  collider.setTranslation({ x: b.x, y: b.y + BODY_CENTER, z: b.z })
  controller.computeColliderMovement(collider, { x: step.x, y: b.vy * dt, z: step.z })
  const travel = controller.computedMovement()
  b.x += travel.x
  b.y += travel.y
  b.z += travel.z
  b.grounded = controller.computedGrounded()
  if (b.grounded && b.vy < 0) b.vy = -GROUND_STICK
  // 머리를 부딪히면 위로 가던 힘을 없앤다
  if (b.vy > 0 && travel.y < b.vy * dt * 0.5) b.vy = 0
  if (b.grounded && b.airTime > LAND_SOUND_AFTER) playLand()
  b.airTime = b.grounded ? 0 : b.airTime + dt
  return Math.hypot(travel.x, travel.z)
}

/**
 * 베이스캠프, 정상, 사진에서는 물리를 돌리지 않고 제자리 땅 위에 선다. 비탈에서는 컨트롤러가 서 있는 캐릭터도 조금씩
 * 미끄러뜨리는데, 걷기 모드가 아니면 그 걸음이 store 에 기록되지 않아 다음 프레임에 제자리로 되돌려지며 떨리기 때문이다
 */
export function standStill(b: Body, { terrain, trail, steps }: Ground, distance: number, offset: number) {
  b.y = groundAt(terrain, trail, steps, distance, offset, b.x, b.z).y
  b.vy = 0
  b.grounded = true
  b.airTime = 0
}

/** 몸 위치를 등산로 기준 값으로 바꾼다: 진행 거리, 그 지점의 진행 방향, 옆으로 비킨 거리, 등산로에서 떨어진 거리 */
export function locateOnTrail(b: Body, { terrain, trail }: Ground, lastDistance: number) {
  const distance = trail.nearestDistance(b.x, b.z, lastDistance)
  const heading = trail.headingAt(distance)
  const p = trail.positionAt(distance)
  const away = Math.hypot(b.x - p.x, b.z - p.z)
  if (away > ROAM_LIMIT) {
    // 굽은 길에서 기준점이 바뀌며 조금 넘친 만큼만 경계 위로 되돌리고, 그 자리 땅보다 낮으면 올린다
    b.x = p.x + ((b.x - p.x) / away) * ROAM_LIMIT
    b.z = p.z + ((b.z - p.z) / away) * ROAM_LIMIT
    const ground = standHeight(terrain, b.x, b.z)
    // 걸어서는 경계를 이만큼 넘을 수 없다. 이렇게 멀면 다른 곳의 높이를 들고 온 것이라(코스를 바꾼 직후 등) 하늘에서 떨어지지 않게 땅에 바로 놓는다
    if (away > ROAM_LIMIT * 2) {
      b.y = ground + PLACE_LIFT
      b.vy = 0
    } else b.y = Math.max(b.y, ground)
  }
  // 안전망 (게임들의 '바닥 밑으로 떨어지면 되살리기'): 어떤 이유로든 땅보다 한참 아래면 그 자리 땅 위로 올린다
  if (b.y < meshHeight(terrain, b.x, b.z) - FALL_RESCUE) {
    b.y = standHeight(terrain, b.x, b.z) + PLACE_LIFT
    b.vy = 0
  }
  const offset = (b.x - p.x) * -Math.cos(heading) + (b.z - p.z) * Math.sin(heading)
  return { distance, heading, offset, away }
}
