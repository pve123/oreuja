import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { daylight } from '../lib/daylight'
import { IS_TOUCH } from '../lib/device'
import { seededRandom } from '../lib/random'
import { snowCover } from './snow'

/** 눈송이 수. 폰은 GPU 를 아끼려고 줄인다 */
const FLAKES = IS_TOUCH ? 700 : 1600
/** 카메라 둘레에 눈이 내리는 상자 크기(m). 나간 눈송이는 반대쪽에서 다시 들어온다 */
const BOX = new THREE.Vector3(44, 26, 44)

const vertexShader = `
uniform float uTime;
uniform float uScale;
uniform vec3 uBox;
attribute vec3 aSeed;
varying float vAlpha;
void main() {
  // 송이마다 떨어지는 빠르기와 흔들리는 폭이 다르다
  vec3 drift = vec3(uTime * 0.5 + sin(uTime * (0.6 + aSeed.x) + aSeed.y * 40.0) * 0.6, -uTime * (1.1 + aSeed.y * 0.9), sin(uTime * (0.5 + aSeed.z) + aSeed.x * 40.0) * 0.6);
  vec3 p = mod(position * uBox + drift - cameraPosition, uBox) - uBox * 0.5;
  vec4 view = viewMatrix * vec4(p + cameraPosition, 1.0);
  gl_Position = projectionMatrix * view;
  float far = length(p) / (uBox.x * 0.5);
  // 눈앞에 붙은 송이는 화면을 가리지 않게 지운다
  vAlpha = smoothstep(1.0, 0.6, far) * smoothstep(0.8, 2.5, -view.z);
  gl_PointSize = clamp((0.05 + aSeed.z * 0.07) * uScale / max(-view.z, 0.1), 1.0, 14.0);
}`
const fragmentShader = `
uniform vec3 uColor;
uniform float uAmount;
varying float vAlpha;
void main() {
  float soft = smoothstep(0.5, 0.15, length(gl_PointCoord - 0.5));
  gl_FragColor = vec4(uColor, soft * vAlpha * uAmount * 0.85);
}`

/** 카메라 둘레에 내리는 눈. 자리는 모두 GPU 가 셈해서 CPU 는 시간만 넘긴다 */
export function Snowfall() {
  const points = useRef<THREE.Points>(null!)
  const geometry = useMemo(() => {
    const rand = seededRandom(31)
    const fill = () => new THREE.BufferAttribute(Float32Array.from({ length: FLAKES * 3 }, () => rand()), 3)
    return new THREE.BufferGeometry().setAttribute('position', fill()).setAttribute('aSeed', fill())
  }, [])
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: false,
        uniforms: { uTime: { value: 0 }, uScale: { value: 1 }, uBox: { value: BOX }, uColor: { value: new THREE.Color() }, uAmount: { value: 0 } },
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

  useFrame(({ camera, gl }, dt) => {
    const u = (points.current.material as THREE.ShaderMaterial).uniforms
    points.current.visible = snowCover.x > 0.01
    u.uTime.value += Math.min(dt, 0.1)
    u.uAmount.value = snowCover.x
    // 1m 가 1m 앞에서 몇 화소인지
    u.uScale.value = gl.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov / 2)))
    // 눈밭보다 밝아야 눈송이로 보인다. 밤에는 하늘빛을 따라 푸르스름해진다
    u.uColor.value.copy(daylight.skyColor).multiplyScalar(1.3)
  })

  return <points ref={points} geometry={geometry} material={material} frustumCulled={false} />
}
