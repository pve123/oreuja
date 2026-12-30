import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { daylight } from '../lib/daylight'
import { FOG_DENSITY, cloudLayer } from './fog'

/** 구름바다 한 변(m). 끝은 지평선 안개로 녹아든다 */
const SIZE = 14000

const vertexShader = `
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`
const fragmentShader = `
uniform vec3 uColor;
uniform float uTime;
uniform float uAmount;
varying vec3 vWorld;
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
  vec2 at = vWorld.xz + vec2(uTime * 4.0, uTime * 1.5);
  float billow = noise(at / 420.0) * 0.5 + noise(at / 170.0 + 7.0) * 0.3 + noise(at / 70.0 + 3.0) * 0.2;
  float far = length(vWorld.xz - cameraPosition.xz);
  // 봉긋한 곳은 희게, 골은 푸르스름하게
  vec3 color = uColor * mix(vec3(0.72, 0.78, 0.88), vec3(1.14, 1.12, 1.1), smoothstep(0.3, 0.68, billow));
  float alpha = smoothstep(0.2, 0.5, billow) * 0.85 * smoothstep(60.0, 500.0, far) * (1.0 - smoothstep(2500.0, 6500.0, far));
  gl_FragColor = vec4(color, alpha * uAmount);
}`

/** 안개 낀 날 구름 위로 올라섰을 때 발아래 펼쳐지는 구름바다. 안개층(fog.ts)의 윗면에 결을 그린다 */
export function CloudSea() {
  const mesh = useRef<THREE.Mesh>(null!)
  const geometry = useMemo(() => new THREE.PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2), [])
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: false,
        uniforms: { uColor: { value: daylight.fogColor }, uTime: { value: 0 }, uAmount: { value: 0 } },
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

  useFrame(({ camera }, dt) => {
    const u = (mesh.current.material as THREE.ShaderMaterial).uniforms
    // 비구름은 짙기가 옅고 정상보다 높아 여기 걸리지 않는다
    const above = THREE.MathUtils.smoothstep(camera.position.y - cloudLayer.x, 10, 60)
    u.uAmount.value = above * Math.min(1, cloudLayer.z / FOG_DENSITY)
    mesh.current.visible = u.uAmount.value > 0.01
    u.uTime.value += Math.min(dt, 0.1)
    mesh.current.position.set(camera.position.x, cloudLayer.x, camera.position.z)
  })

  return <mesh ref={mesh} geometry={geometry} material={material} frustumCulled={false} />
}
