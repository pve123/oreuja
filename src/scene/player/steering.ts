import * as THREE from 'three'
import type { Trail } from '../../lib/data'
import { shortestTurn } from '../../lib/motion'
import { input, useGame } from '../../lib/store'
import type { Body } from './body'

/** ←/→ 로 몸을 돌리는 빠르기(rad/s). 1초에 약 100도. 폰 조이스틱도 이 값을 쓴다 */
export const TURN_SPEED = 1.75
/**
 * 터치 조이스틱: 좌우로 기울이면 몸을 돌리고 위아래로 기울이면 앞뒤로 걷는다. 카메라는 늘 등 뒤에서 가는 쪽을 본다.
 * 각 축은 STICK_DEAD 보다 작게 기울이면 무시하고, 위로 STICK_RUN 보다 크게 밀면 뛴다
 */
const STICK_DEAD = 0.14
const STICK_RUN = 0.82
/**
 * 조이스틱 좌우 반응 곡선의 지수. 1 이면 기울기에 정비례하고 2 면 제곱이라, 조금 기울이면 아주 천천히 돌고 끝으로 갈수록 빨라진다.
 * 끝까지 밀면 방향키와 같은 TURN_SPEED 로 돈다. 콘솔 게임 스틱의 응답 곡선과 같은 방식
 */
const STICK_TURN_CURVE = 1.2
/** 조이스틱을 조금만 기울였을 때 걷는 빠르기 비율. 여기서부터 STICK_RUN 까지 기울일수록 빨라진다 */
const STICK_WALK_MIN = 0.4
/** 쉬운 조작의 저절로 걷기: 등산로에서 이만큼(m) 앞 지점을 향해 몸을 돌리며 걷는다. 길에서 비켜나 있어도 이 지점을 보고 걸어 가운데로 돌아온다 */
const AUTO_LOOKAHEAD = 5
/** 저절로 걸을 때 몸을 돌리는 가장 빠른 빠르기(rad/s). 굽은 길에서 부드럽게 돈다 */
const AUTO_TURN_SPEED = 2.4
/** 가야 할 쪽과 이 각도보다 많이 어긋나 있으면 거의 멈춘 채로 먼저 돈다 (뒤돌아 출발할 때 크게 원을 그리지 않게) */
const AUTO_TURN_FIRST = THREE.MathUtils.degToRad(70)
/** 먼저 도는 동안 걷는 빠르기 비율. 0 이면 제자리에서 돌아 걸음 동작이 어색하다 */
const AUTO_TURN_FIRST_PACE = 0.15

/** 방향키, 조이스틱, 「걷기」 버튼을 읽어 정한 이번 프레임의 움직임 */
export type Steering = {
  /** 앞(+)뒤(-)로 걷는 세기 (-1~1) */
  move: number
  /** 몸을 돌리는 세기 (-1~1). 왼쪽이 + */
  turn: number
  /** 저절로 걷기가 이번 프레임에 바로 돌릴 각도(rad) */
  autoTurn: number
  running: boolean
  /** 무엇으로 움직이는지. 카메라가 등 뒤로 돌아갈 때를 정한다 */
  by: 'keys' | 'stick' | 'auto'
}

const clamp01 = (v: number) => THREE.MathUtils.clamp(v, 0, 1)

/** 지금 조작을 읽는다. 방향키가 가장 먼저고, 그다음이 저절로 걷기, 조이스틱 차례다 */
export function readSteering(body: Body, trail: Trail, distance: number, dt: number): Steering {
  const { mode, autoWalk, setAutoWalk } = useGame.getState()
  if (mode !== 'hiking') return { move: 0, turn: 0, autoTurn: 0, running: input.run, by: 'keys' }

  const move = (input.forward ? 1 : 0) - (input.backward ? 1 : 0)
  const turn = (input.left ? 1 : 0) - (input.right ? 1 : 0) // yaw 가 커지면 왼쪽으로 돈다
  if (move !== 0 || turn !== 0) {
    // 방향키를 누르면 저절로 걷기를 멈추고 직접 조작으로 넘어간다
    if (autoWalk) setAutoWalk(false)
    return { move, turn, autoTurn: 0, running: input.run, by: 'keys' }
  }
  if (autoWalk) return followTrail(body, trail, distance, dt)
  return readStick()
}

/** 쉬운 조작의 저절로 걷기: 등산로 몇 미터 앞을 향해 몸을 돌리며 걷는다 */
function followTrail(body: Body, trail: Trail, distance: number, dt: number): Steering {
  const ahead = trail.positionAt(Math.min(distance + AUTO_LOOKAHEAD, trail.length))
  const diff = shortestTurn(body.yaw, Math.atan2(ahead.x - body.x, ahead.z - body.z))
  return {
    move: Math.abs(diff) > AUTO_TURN_FIRST ? AUTO_TURN_FIRST_PACE : 1,
    turn: 0,
    autoTurn: THREE.MathUtils.clamp(diff, -AUTO_TURN_SPEED * dt, AUTO_TURN_SPEED * dt),
    running: input.run || useGame.getState().autoRun,
    by: 'auto',
  }
}

/** 터치 조이스틱: 좌우는 몸 돌리기, 위아래는 앞뒤로 걷기 */
function readStick(): Steering {
  const { x, y } = input.stick
  const steering: Steering = { move: 0, turn: 0, autoTurn: 0, running: input.run, by: 'keys' }
  if (Math.hypot(x, y) <= STICK_DEAD) return steering
  steering.by = 'stick'
  const tilt = clamp01((Math.abs(x) - STICK_DEAD) / (1 - STICK_DEAD))
  if (tilt > 0) steering.turn = -Math.sign(x) * tilt ** STICK_TURN_CURVE // 오른쪽으로 밀면 yaw 가 작아진다
  if (y > STICK_DEAD) {
    // 조금 기울이면 천천히, 많이 기울일수록 빨리 걷고 끝까지 밀면 뛴다
    steering.move = THREE.MathUtils.lerp(STICK_WALK_MIN, 1, clamp01((y - STICK_DEAD) / (STICK_RUN - STICK_DEAD)))
    steering.running ||= y > STICK_RUN
  } else if (y < -STICK_DEAD * 2) steering.move = -1 // 아래로 당기면 뒷걸음
  return steering
}
