import { useEffect, type RefObject } from 'react'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { IS_TOUCH } from '../../lib/device'

/**
 * 터치로 둘러볼 때 손가락 1px 에 도는 각도(°). OrbitControls 는 화면 높이 기준이라 폰을 가로로 눕히면 두 배 빨라지므로
 * 높이와 상관없이 같게 맞춘다. 세로 폰 화면 너비만큼 끌면 약 60° 돈다
 */
const TOUCH_LOOK_DEG_PER_PX = 0.18
/**
 * 터치 둘러보기 가속: 손가락이 이 빠르기(px/ms)로 움직이면 기본 배율(TOUCH_LOOK_DEG_PER_PX)로 돌고, 느리면 덜 빠르면 더 돈다.
 * 회전량이 손가락 빠르기의 제곱을 따르므로 천천히 끌면 세밀하게 맞추고 휙 쓸면 크게 돈다. 배율은 MIN~MAX 안에 둔다
 */
const TOUCH_LOOK_REF_SPEED = 0.6
const TOUCH_LOOK_MIN_GAIN = 0.7
const TOUCH_LOOK_MAX_GAIN = 1.8
/** 카메라와 캐릭터 가슴 사이 가장 가까운 거리(m) */
const CAMERA_MIN_DISTANCE = 4
/**
 * 휠로 멀어질 수 있는 거리(m). 3인칭 게임은 보통 캐릭터 키의 몇 배 안쪽에서만 멀어지게 한다.
 * 더 멀면 캐릭터가 점이 되어 지도를 보는 느낌이 된다
 */
const CAMERA_MAX_DISTANCE = 15
/** 휠 한 칸에 바뀌는 거리 비율 */
const ZOOM_STEP = 1.12

/** OrbitControls 의 회전 배율. 원래 화면 높이만큼 끌면 360° 돌아서, 1px 에 TOUCH_LOOK_DEG_PER_PX 가 되게 맞춘다 */
export const touchLookSpeed = (screenHeight: number) => (TOUCH_LOOK_DEG_PER_PX * screenHeight) / 360

/**
 * 터치 둘러보기 가속: 손가락을 빨리 쓸면 더 많이, 천천히 끌면 더 적게 돈다.
 * OrbitControls 는 손가락 움직임을 document 에서 받으므로, window capture 단계에서 먼저 빠르기를 재 회전 배율을 바꾼다
 */
export function useTouchLookAcceleration(gl: THREE.WebGLRenderer, controls: RefObject<OrbitControlsImpl>) {
  useEffect(() => {
    if (!IS_TOUCH) return
    const el = gl.domElement
    const fingers = new Map<number, { x: number; y: number; t: number }>()
    const look = { speed: TOUCH_LOOK_REF_SPEED }
    const base = () => touchLookSpeed(el.clientHeight)
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'touch' || e.target !== el) return
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, t: e.timeStamp })
      look.speed = TOUCH_LOOK_REF_SPEED
      controls.current.rotateSpeed = base()
    }
    const onMove = (e: PointerEvent) => {
      const f = fingers.get(e.pointerId)
      if (!f) return
      const dt = Math.max(e.timeStamp - f.t, 1)
      const v = Math.hypot(e.clientX - f.x, e.clientY - f.y) / dt
      // 이벤트마다 튀는 값을 고르게 한다
      look.speed += (v - look.speed) * 0.5
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, t: e.timeStamp })
      const gain = THREE.MathUtils.clamp(look.speed / TOUCH_LOOK_REF_SPEED, TOUCH_LOOK_MIN_GAIN, TOUCH_LOOK_MAX_GAIN)
      controls.current.rotateSpeed = base() * gain
    }
    const onUp = (e: PointerEvent) => {
      fingers.delete(e.pointerId)
    }
    window.addEventListener('pointerdown', onDown, true)
    window.addEventListener('pointermove', onMove, true)
    window.addEventListener('pointerup', onUp, true)
    window.addEventListener('pointercancel', onUp, true)
    return () => {
      window.removeEventListener('pointerdown', onDown, true)
      window.removeEventListener('pointermove', onMove, true)
      window.removeEventListener('pointerup', onUp, true)
      window.removeEventListener('pointercancel', onUp, true)
    }
  }, [gl, controls])
}

/**
 * 휠과 두 손가락 벌리기로 고르는 카메라 거리(arm). OrbitControls 의 확대는 꺼 두고 직접 맡는다.
 * 스프링 암이 당긴 거리를 OrbitControls 가 사용자가 고른 거리로 착각하지 않게 하려는 것이다
 */
export function useZoomGestures(gl: THREE.WebGLRenderer, zoom: RefObject<{ arm: number }>) {
  useEffect(() => {
    const el = gl.domElement
    const onWheel = (e: WheelEvent) => {
      const z = zoom.current
      z.arm = THREE.MathUtils.clamp(z.arm * (e.deltaY > 0 ? ZOOM_STEP : 1 / ZOOM_STEP), CAMERA_MIN_DISTANCE, CAMERA_MAX_DISTANCE)
    }
    el.addEventListener('wheel', onWheel, { passive: true })
    // 터치: 두 손가락 사이가 벌어진 비율만큼 가까워지고, 오므린 비율만큼 멀어진다
    const touches = new Map<number, { x: number; y: number }>()
    const pinch = { span: 0 }
    const span = () => {
      const [a, b] = [...touches.values()]
      return Math.hypot(a.x - b.x, a.y - b.y)
    }
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
      pinch.span = touches.size === 2 ? span() : 0
    }
    const onMove = (e: PointerEvent) => {
      if (!touches.has(e.pointerId)) return
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (touches.size !== 2 || pinch.span <= 0) return
      const now = span()
      const z = zoom.current
      z.arm = THREE.MathUtils.clamp((z.arm * pinch.span) / now, CAMERA_MIN_DISTANCE, CAMERA_MAX_DISTANCE)
      pinch.span = now
    }
    const onUp = (e: PointerEvent) => {
      touches.delete(e.pointerId)
      pinch.span = 0
    }
    el.addEventListener('pointerdown', onDown)
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerup', onUp)
    el.addEventListener('pointercancel', onUp)
    return () => {
      el.removeEventListener('wheel', onWheel)
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp)
      el.removeEventListener('pointercancel', onUp)
    }
  }, [gl, zoom])
}
