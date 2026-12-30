import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { daylight } from '../lib/daylight'
import { IS_TOUCH } from '../lib/device'
import { seededRandom } from '../lib/random'
import { seasonMix } from './seasons'

/** 빗줄기 수. 폰은 GPU 를 아끼려고 줄인다 */
const DROPS = IS_TOUCH ? 700 : 1500
/** 카메라 둘레에 비가 내리는 상자 크기(m). 나간 빗줄기는 반대쪽에서 다시 들어온다 */
const BOX = new THREE.Vector3(26, 18, 26)

const vertexShader = `
uniform float uTime;
uniform vec3 uBox;
attribute vec3 aSeed;
varying float vAlpha;
void main() {
  // aSeed: x 빠르기, y 줄기 길이, z 는 0 이 머리 1 이 꼬리
  vec3 speed = vec3(1.2, -13.0 - aSeed.x * 5.0, 0.6);
  vec3 p = mod(position * uBox + speed * uTime - cameraPosition, uBox) - uBox * 0.5;
  float far = length(p) / (uBox.x * 0.5);
  p -= speed * aSeed.z * (0.02 + aSeed.y * 0.025);
  vec4 view = viewMatrix * vec4(p + cameraPosition, 1.0);
  gl_Position = projectionMatrix * view;
  vAlpha = smoothstep(1.0, 0.5, far) * smoothstep(0.6, 2.0, -view.z) * (1.0 - aSeed.z * 0.8);
}`
const fragmentShader = `
uniform vec3 uColor;
uniform float uAmount;
varying float vAlpha;
void main() {
  gl_FragColor = vec4(uColor, vAlpha * uAmount * 0.5);
}`

/** 카메라 둘레에 내리는 비. 자리는 모두 GPU 가 셈해서 CPU 는 시간만 넘긴다 */
export function Rain() {
  const lines = useRef<THREE.LineSegments>(null!)
  const geometry = useMemo(() => {
    const rand = seededRandom(53)
    const position: number[] = []
    const seed: number[] = []
    for (let i = 0; i < DROPS; i++) {
      const at = [rand(), rand(), rand()]
      const [speed, length] = [rand(), rand()]
      position.push(...at, ...at)
      seed.push(speed, length, 0, speed, length, 1)
    }
    return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3)).setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 3))
  }, [])
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: false,
        uniforms: { uTime: { value: 0 }, uBox: { value: BOX }, uColor: { value: new THREE.Color() }, uAmount: { value: 0 } },
      }),
    [],
  )
  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
    },
    [geometry, material],
  )

  useFrame((_, dt) => {
    const u = (lines.current.material as THREE.ShaderMaterial).uniforms
    lines.current.visible = seasonMix.w > 0.01
    u.uTime.value += Math.min(dt, 0.1)
    u.uAmount.value = seasonMix.w
    u.uColor.value.copy(daylight.skyColor).multiplyScalar(1.15)
  })

  return <lineSegments ref={lines} geometry={geometry} material={material} frustumCulled={false} />
}
