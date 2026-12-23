import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useProgress } from '@react-three/drei'
import * as THREE from 'three'
import type { Trail } from '../lib/data'

/** 화면 밖 물체까지 그려 두는 프레임 수. 그림자와 후처리 버퍼까지 한 번씩 지나가게 한다 */
const WARM_FRAMES = 2

/**
 * 모델을 다 받으면 화면 밖에 있는 물체까지 한 번 그려 둔다. 처음 보이는 물체는 셰이더를 만들고 텍스처를 올리느라 잠깐 멈추는데,
 * 걷다가 몸을 돌릴 때 멈추지 않게 출발 전에 미리 치른다
 */
export function WarmUp({ trail }: { trail: Trail }) {
  const scene = useThree((s) => s.scene)
  const loading = useProgress((s) => s.active)
  const framesLeft = useRef(0)
  const unculled = useRef<THREE.Object3D[]>([])

  useEffect(() => {
    if (!loading) framesLeft.current = WARM_FRAMES
  }, [loading, trail])

  useFrame(() => {
    for (const o of unculled.current) o.frustumCulled = true
    unculled.current = []
    if (framesLeft.current === 0) return
    framesLeft.current--
    scene.traverse((o) => {
      if (!o.frustumCulled) return
      o.frustumCulled = false
      unculled.current.push(o)
    })
  })

  return null
}
