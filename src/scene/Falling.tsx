import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { daylight } from '../lib/daylight'
import { IS_TOUCH } from '../lib/device'
import { seededRandom } from '../lib/random'
import { currentWeather } from '../lib/weather'
import { seasonMix } from './seasons'

/** 계절마다 흩날리는 것. count 는 컴퓨터에서의 수, fall 은 떨어지는 빠르기(m/s), sway 는 흔들리는 폭(m), size 는 크기(m), flat 은 납작한 정도 */
type Style = { count: number; fall: number; sway: number; size: number; flat: number; colors: [string, string] }
const SNOW: Style = { count: 1600, fall: 1.1, sway: 0.6, size: 0.05, flat: 0, colors: ['#ffffff', '#ffffff'] }
/** 함박눈: 굵고 많이 내린다 */
const HEAVY_SNOW: Style = { count: 4200, fall: 1.7, sway: 0.7, size: 0.065, flat: 0, colors: ['#ffffff', '#ffffff'] }
const PETALS: Style = { count: 800, fall: 0.55, sway: 1.3, size: 0.05, flat: 0.45, colors: ['#ffd3de', '#fff1f3'] }
const LEAVES: Style = { count: 380, fall: 0.8, sway: 1.6, size: 0.08, flat: 0.6, colors: ['#c4431c', '#e0a030'] }
/** 폰은 GPU 를 아끼려고 수를 줄인다 */
const TOUCH_SHARE = 0.45
/** 카메라 둘레에 흩날리는 상자 크기(m). 나간 것은 반대쪽에서 다시 들어온다 */
const BOX = new THREE.Vector3(44, 26, 44)

const vertexShader = `
uniform float uTime;
uniform float uScale;
uniform float uFall;
uniform float uSway;
uniform float uSize;
uniform float uFlat;
uniform vec3 uBox;
attribute vec3 aSeed;
varying float vAlpha;
varying float vTone;
varying vec2 vTurn;
varying float vThin;
void main() {
  // 하나하나 떨어지는 빠르기와 흔들리는 폭이 다르다
  vec3 drift = vec3(uTime * 0.5 + sin(uTime * (0.6 + aSeed.x) + aSeed.y * 40.0) * uSway, -uTime * uFall * (1.0 + aSeed.y * 0.8), sin(uTime * (0.5 + aSeed.z) + aSeed.x * 40.0) * uSway);
  vec3 p = mod(position * uBox + drift - cameraPosition, uBox) - uBox * 0.5;
  vec4 view = viewMatrix * vec4(p + cameraPosition, 1.0);
  gl_Position = projectionMatrix * view;
  float far = length(p) / (uBox.x * 0.5);
  // 눈앞에 붙은 것은 화면을 가리지 않게 지운다
  vAlpha = smoothstep(1.0, 0.6, far) * smoothstep(0.8, 2.5, -view.z);
  vTone = aSeed.x;
  // 꽃잎과 낙엽은 빙글빙글 돌며 얇아졌다 넓어진다
  float turn = uTime * (0.8 + aSeed.z * 1.6) + aSeed.y * 40.0;
  vTurn = vec2(cos(turn), sin(turn));
  vThin = 1.0 + uFlat * (1.5 + 1.5 * sin(turn * 1.7));
  gl_PointSize = clamp(uSize * (1.0 + aSeed.z * 1.4) * uScale / max(-view.z, 0.1), 1.0, mix(14.0, 30.0, step(0.01, uFlat)));
}`
const fragmentShader = `
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform vec3 uLight;
uniform float uAmount;
uniform float uFlat;
varying float vAlpha;
varying float vTone;
varying vec2 vTurn;
varying float vThin;
void main() {
  vec2 q = gl_PointCoord - 0.5;
  q = vec2(q.x * vTurn.x - q.y * vTurn.y, q.x * vTurn.y + q.y * vTurn.x);
  q.y *= vThin;
  float edge = uFlat > 0.0 ? 0.36 : 0.15;
  float shape = smoothstep(0.5, edge, length(q));
  gl_FragColor = vec4(mix(uColorA, uColorB, vTone) * uLight, shape * vAlpha * uAmount * 0.85);
}`

/** 카메라 둘레에 흩날리는 눈송이, 꽃잎, 낙엽. 자리는 모두 GPU 가 셈해서 CPU 는 시간만 넘긴다 */
export function Falling() {
  const points = useRef<THREE.Points>(null!)
  const shown = useRef<Style | null>(null)
  const geometry = useMemo(() => {
    const rand = seededRandom(31)
    const fill = () => new THREE.BufferAttribute(Float32Array.from({ length: HEAVY_SNOW.count * 3 }, () => rand()), 3)
    return new THREE.BufferGeometry().setAttribute('position', fill()).setAttribute('aSeed', fill())
  }, [])
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uScale: { value: 1 },
          uBox: { value: BOX },
          uFall: { value: 0 },
          uSway: { value: 0 },
          uSize: { value: 0 },
          uFlat: { value: 0 },
          uColorA: { value: new THREE.Color() },
          uColorB: { value: new THREE.Color() },
          uLight: { value: new THREE.Color() },
          uAmount: { value: 0 },
        },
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
    const { x: winter, y: autumn, z: spring, w: rain } = seasonMix
    const most = Math.max(winter, autumn, spring)
    // 절반을 넘긴 계절만 흩날린다. 계절이 바뀌는 동안 두 가지가 섞이거나 갑자기 바뀌어 보이지 않는다
    const amount = Math.max(0, most * 2 - 1) * (1 - rain)
    points.current.visible = amount > 0.01
    if (!points.current.visible) return
    const style = most === winter ? (currentWeather() === 'rain' ? HEAVY_SNOW : SNOW) : most === autumn ? LEAVES : PETALS
    if (shown.current !== style) {
      shown.current = style
      points.current.geometry.setDrawRange(0, Math.round(style.count * (IS_TOUCH ? TOUCH_SHARE : 1)))
      u.uFall.value = style.fall
      u.uSway.value = style.sway
      u.uSize.value = style.size
      u.uFlat.value = style.flat
      u.uColorA.value.set(style.colors[0])
      u.uColorB.value.set(style.colors[1])
    }
    u.uTime.value += Math.min(dt, 0.1)
    u.uAmount.value = amount
    // 1m 가 1m 앞에서 몇 화소인지
    u.uScale.value = gl.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov / 2)))
    // 눈밭보다 밝아야 눈송이로 보인다. 밤에는 하늘빛을 따라 푸르스름해진다
    u.uLight.value.copy(daylight.skyColor).multiplyScalar(1.3)
  })

  return <points ref={points} geometry={geometry} material={material} frustumCulled={false} />
}
