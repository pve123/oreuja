import { useEffect, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { IS_TOUCH } from '../lib/device'
import { useGame } from '../lib/store'

/**
 * 화소 배율 범위. 폰은 화소가 촘촘해서(3배까지) 그대로 그리면 GPU 가 벅차 1.5배까지만 그린다.
 * 저사양 폰은 0.75배까지 내려 끊김을 줄인다
 */
const MIN_DPR = IS_TOUCH ? 0.75 : 1
/** 컴퓨터에서 이보다 내리면 글씨와 나뭇잎이 눈에 띄게 흐려진다. 많이 벅찬 기기만 MIN_DPR 까지 내린다 */
const SHARP_DPR = IS_TOUCH ? MIN_DPR : 1.25
const MAX_DPR = Math.min(window.devicePixelRatio || 1, IS_TOUCH ? 1.5 : 2)
/** 배율을 한 번에 바꾸는 크기. 바꿀 때마다 화면 버퍼를 새로 만드느라 잠깐 끊기므로 잘게 자주 바꾸지 않는다 */
const DPR_STEP = 0.25
/** 이보다 오래 걸린 장은 늦은 장으로 센다(초). 60Hz 화면에서 한 장은 0.017초이고, 때를 놓치면 0.033초가 된다 */
const LATE_FRAME = 0.025
/** 이보다 오래 걸린 장은 탭을 떠났거나 불러오느라 멈춘 것이라 세지 않는다(초) */
const PAUSE = 1
/** 이만큼(초) 모아서 한 번 판단한다 */
const WINDOW = 1.5
/** 늦은 장이 이 비율을 넘으면 버벅여 보인다. 초당 평균은 55장이어도 서너 장이 늦으면 눈에 띄어서 평균 대신 비율로 본다 */
const LATE_SHARE = 0.04
/** 늦은 장이 이 비율을 넘으면 많이 벅찬 것이라 두 단계를 한 번에 내린다 */
const VERY_LATE_SHARE = 0.5
/** 배율을 바꾼 뒤 이만큼(초)은 세지 않는다. 버퍼를 새로 만드느라 끊긴 것을 기기가 벅찬 것으로 잘못 보지 않게 */
const SETTLE = 0.5
/** 베이스캠프에서 한 번도 늦지 않고 이만큼(초) 지나면 한 단계 올려 본다. 벅차면 다시 버벅이므로 걷는 중에는 올리지 않고 한 번만 해 본다 */
const RAISE_AFTER = 12

/** 기기 속도에 맞춰 화질(화소 배율)을 고른다. 가장 높은 배율에서 시작해 버벅이면 내린다 */
export function AdaptiveQuality() {
  const setDpr = useThree((s) => s.setDpr)
  const [dpr, chooseDpr] = useState(MAX_DPR)
  const tally = useRef({ time: 0, frames: 0, late: 0, smoothTime: 0, raised: false })
  /** 지난 장이 화면에 나간 시각(ms) */
  const shownAt = useRef(0)

  useEffect(() => {
    setDpr(dpr)
    Object.assign(tally.current, { time: -SETTLE, frames: 0, late: 0, smoothTime: 0 })
  }, [setDpr, dpr])

  useFrame(() => {
    const t = tally.current
    // useFrame 의 dt 는 코드가 실행된 시각으로 재서 늦은 장이 앞뒤로 뭉개진다. 화면에 나가는 시각으로 잰다
    const now = Number(document.timeline.currentTime)
    const dt = (now - shownAt.current) / 1000
    shownAt.current = now
    if (dt > PAUSE || !useGame.getState().sceneReady) return
    t.time += dt
    if (t.time < 0) return
    t.frames++
    if (dt > LATE_FRAME) t.late++
    if (t.time < WINDOW) return

    const lateShare = t.late / t.frames
    t.smoothTime = t.late === 0 ? t.smoothTime + t.time : 0
    if (lateShare > LATE_SHARE) {
      const lower = lateShare > VERY_LATE_SHARE ? Math.max(MIN_DPR, dpr - DPR_STEP * 2) : Math.max(SHARP_DPR, dpr - DPR_STEP)
      chooseDpr(Math.min(dpr, lower))
    } else if (t.smoothTime > RAISE_AFTER && !t.raised && dpr < MAX_DPR && useGame.getState().mode === 'lobby') {
      t.raised = true
      chooseDpr(Math.min(MAX_DPR, dpr + DPR_STEP))
    }
    t.time = t.frames = t.late = 0
  })

  return null
}
