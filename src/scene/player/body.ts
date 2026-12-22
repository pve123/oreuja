import * as THREE from 'three'
import type { RapierCollider, RapierContext } from '@react-three/rapier'
import { BODY_RADIUS } from '../../lib/obstacles'

/**
 * 길 밖 자유롭게 걷기의 경계 (오픈월드 게임의 부드러운 경계처럼).
 * ROAM_SOFT 부터 바깥쪽 걸음이 점점 느려지고 화면 가장자리가 어두워지며, ROAM_LIMIT 에서는 더 나가지 못하고 경계를 따라 미끄러진다.
 */
export const ROAM_SOFT = 12
export const ROAM_LIMIT = 20

/*
 * 캐릭터 컨트롤러 (Unity CharacterController·Unreal CharacterMovement 와 같은 방식).
 * 몸은 캡슐이고, 부딪히면 미끄러지며, 낮은 턱은 자동으로 오르고, 내리막에서는 땅에 붙는다.
 */
/** 캡슐 가운데 원기둥 반높이(m). 키 = 2 × (반높이 + 반지름) = 1.8m */
const BODY_HALF_HEIGHT = 0.55
/** 발바닥에서 캡슐 가운데까지 높이(m) */
export const BODY_CENTER = BODY_HALF_HEIGHT + BODY_RADIUS
/** 충돌체와 띄워 두는 틈(m). 너무 작으면 걸리고 크면 떠 보인다 */
const SKIN = 0.02
/** 이 높이까지의 턱은 걸어서 오른다(m). Unreal 기본 45cm 와 비슷하게 */
const AUTOSTEP_HEIGHT = 0.45
/** 내리막에서 이 거리 안이면 땅에 붙여 통통 튀지 않게(m) */
const SNAP_TO_GROUND = 0.6
/**
 * 이보다 가파른 비탈은 오르지 못하고 미끄러진다. Unity·Unreal 기본은 45° 안팎이지만 북한산 등산로가 가팔라서 넉넉히 둔다.
 * 북한산 코스 4개를 Rapier 로 끝까지 걸어 본 시험에서 55° 는 계단 옆·급경사에서 막히는 곳이 남았고 60° 는 0곳이었다
 */
const MAX_SLOPE = THREE.MathUtils.degToRad(60)

/** 내 몸의 지금 상태 */
export type Body = {
  /** 발바닥 위치(m) */
  x: number
  y: number
  z: number
  /** 몸이 보는 방향(rad, 0 = +z 쪽) */
  yaw: number
  /** 지금 도는 빠르기(rad/s) */
  turnRate: number
  /** 위쪽 속도(m/s) */
  vy: number
  /** 땅에 붙어 있는지 */
  grounded: boolean
  /** 땅에서 떨어진 채 지난 시간(s) */
  airTime: number
  /**
   * 마지막으로 store 에 넣은 등산로 거리와 옆으로 비킨 거리.
   * store 값이 이와 다르면(처음, 코스 바꾸기, 다시 오르기) 그 자리로 옮긴다
   */
  synced: { distance: number; offset: number }
  /**
   * 몸을 놓은 코스 id. 코스를 바꾸면 store 값이 먼저 바뀌고 새 코스는 React 가 다시 그린 뒤에 들어온다.
   * 그사이 프레임에 synced 가 예전 코스 기준으로 맞춰질 수 있어서, 코스가 바뀌면 거리와 상관없이 다시 놓는다
   */
  placedOn: string
}

export const newBody = (): Body => ({
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  turnRate: 0,
  vy: 0,
  grounded: true,
  airTime: 0,
  synced: { distance: NaN, offset: NaN },
  placedOn: '',
})

type Rapier = Pick<RapierContext, 'world' | 'rapier'>

/** 내 몸 캡슐 충돌체와 그것을 움직이는 캐릭터 컨트롤러 */
export type Character = { collider: RapierCollider; controller: ReturnType<RapierContext['world']['createCharacterController']> }

/** 캡슐과 컨트롤러를 만든다. 몸에 리지드바디를 달지 않고 충돌체를 직접 옮긴다 (시뮬레이션할 일이 없다) */
export function createCharacter({ world, rapier }: Rapier): Character {
  const collider = world.createCollider(rapier.ColliderDesc.capsule(BODY_HALF_HEIGHT, BODY_RADIUS))
  const controller = world.createCharacterController(SKIN)
  controller.setUp({ x: 0, y: 1, z: 0 })
  controller.setSlideEnabled(true)
  controller.enableAutostep(AUTOSTEP_HEIGHT, 0.15, false)
  controller.enableSnapToGround(SNAP_TO_GROUND)
  controller.setMaxSlopeClimbAngle(MAX_SLOPE)
  controller.setMinSlopeSlideAngle(MAX_SLOPE)
  return { collider, controller }
}
