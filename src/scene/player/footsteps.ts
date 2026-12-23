import type { Trail } from '../../lib/data'
import { easing } from '../../lib/motion'
import { playStep, type Surface } from '../../lib/sound/effects'
import { STAIR_HALF_WIDTH, STEP_SLOPE, slopeAt, stairAt, type stoneSteps, type trailGround } from '../../lib/steps'
import { STRIDE_RAD_PER_M } from '../Hiker'

/** 계단 모습(디딤판)과 물리 경사로의 높이 차를 몸 그림에 얹는 빠르기. 클수록 바로 붙는다 */
const STEP_VISUAL_RATE = 30
/** 등산로 가운데서 이만큼(m) 넘게 비키면 발소리를 흙길로 낸다 (돌계단·바위는 길 위에만 있다) */
const SURFACE_PATH_HALF_WIDTH = 1.5

/** 발걸음 상태 */
export type Footsteps = {
  /** 다음 발소리까지 쌓은 걸음 주기(rad). 반 바퀴(π)마다 한 발이다 */
  phase: number
  /** 마지막으로 디딘 계단 번호. -1 은 계단이 아닌 땅 */
  stair: number
  /** 몸 그림에 얹는 디딤판 높이 차(m) */
  lift: number
}
export const newFootsteps = (): Footsteps => ({ phase: 0, stair: -1, lift: 0 })

/** 발소리 바닥: 위문부터는 바위, 그 전 가파른 곳은 돌계단, 나머지는 흙길 */
function surfaceAt(trail: Trail, rockFrom: number, distance: number, offset: number): Surface {
  if (Math.abs(offset) > SURFACE_PATH_HALF_WIDTH) return 'dirt'
  if (distance >= rockFrom) return 'rock'
  return slopeAt(trail, distance) >= STEP_SLOPE ? 'step' : 'dirt'
}

type Walk = {
  trail: Trail
  steps: ReturnType<typeof stoneSteps>
  trailHeight: ReturnType<typeof trailGround>
  /** 바위 바닥이 시작되는 거리(m) */
  rockFrom: number
  distance: number
  offset: number
  /** 지난 프레임에서 걸은 거리(m) */
  moved: number
  grounded: boolean
  running: boolean
}

/** 계단 모습과 발소리. 물리는 매끈한 경사로를 걷고, 몸 그림만 칸마다 평평하게 딛는 높이로 얹는다 */
export function updateFootsteps(feet: Footsteps, walk: Walk, dt: number) {
  const { trail, steps, trailHeight, distance, offset, grounded, running } = walk
  const onStairs = grounded && Math.abs(offset) < STAIR_HALF_WIDTH
  const tread = onStairs ? stairAt(steps, distance, trailHeight) : null
  const ramp = tread ? stairAt(steps, distance, trailHeight, 'ramp') : null
  const wantedLift = tread && ramp ? tread.y - ramp.y : 0
  feet.lift += (wantedLift - feet.lift) * easing(STEP_VISUAL_RATE, dt)
  if (tread && tread.index >= 0) {
    if (tread.index !== feet.stair) playStep('step', running)
    feet.phase = 0
  } else if (grounded) {
    feet.phase += walk.moved * STRIDE_RAD_PER_M
    if (feet.phase >= Math.PI) {
      feet.phase %= Math.PI
      playStep(surfaceAt(trail, walk.rockFrom, distance, offset), running)
    }
  }
  feet.stair = tread ? tread.index : -1
}
