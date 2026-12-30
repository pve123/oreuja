import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Sky } from '@react-three/drei'
import * as THREE from 'three'
import type { Sky as SkyImpl } from 'three-stdlib'
import { MOON, MOON_COLOR, SUN, applyClouds, applySky, daylight, kstNow, parseDebugTime, settle, useSky } from '../lib/daylight'
import type { Trail } from '../lib/data'
import { seasonOf, useSeason } from '../lib/season'
import { useWeather, weatherOf } from '../lib/weather'
import { occlusionUniforms } from '../lib/occlusion'
import { IS_TOUCH } from '../lib/device'
import { seededRandom } from '../lib/random'
import { FOG_DENSITY, cloudLayer, cloudSky } from './fog'
import { seasonMix } from './seasons'

const STAR_COUNT = 1500
/** 별을 흩뿌리는 구 반지름(m). 하늘 상자(5000) 안쪽이어야 보인다 */
const STAR_RADIUS = 4000
/** 해·달 조명을 캐릭터에서 이만큼 떨어진 곳에 둔다(m). 그림자 카메라 far(800) 안이어야 한다 */
const LIGHT_DISTANCE = 300

/** 계절이 바뀌는 시간 상수(초) */
const SEASON_TAU = 0.5
/** 눈밭에 되비친 빛. 나무 밑과 절벽 아래가 푸르스름하게 밝아진다 */
const SNOW_BOUNCE = 0.55
/** 달밤의 눈밭은 하늘빛을 이만큼 덜 받는다. 그대로 두면 땅이 온통 파랗게 빛난다 */
const SNOW_NIGHT_DIM = 0.15

/** 안개 윗면: 출발점에서 정상까지 이만큼 오른 높이. 그 위로 오르면 구름바다가 보인다 */
const FOG_TOP = 0.62
/** 비구름의 짙기(1m 마다) */
const RAIN_DENSITY = 1 / 1100
/** 비구름은 가장 높은 정상보다 한참 위까지 덮는다(m) */
const RAIN_TOP = 2600
/** 안개 윗면이 풀어지는 폭(m) */
const FOG_EDGE = 35

/** 조명을 target 에서 direction 쪽 LIGHT_DISTANCE 에 두고 target 을 비추게 한다 */
function aimAt(light: THREE.DirectionalLight, target: THREE.Vector3, direction: THREE.Vector3) {
  light.position.copy(target).addScaledVector(direction, LIGHT_DISTANCE)
  light.target.position.copy(target)
  light.target.updateMatrixWorld()
}

/**
 * 실제 한국 시각 또는 베이스캠프에서 고른 시간대에 맞춘 하늘과 빛 (src/lib/daylight.ts). 하늘 상자와 별은 카메라를 따라다녀 높은 곳에서도 보인다.
 * 태양 조명은 그림자가 캐릭터 둘레에서 선명하도록 캐릭터(World 가 매 프레임 넣는 uOccTarget)를 따라 옮긴다.
 */
export function Daylight({ trail }: { trail: Trail }) {
  const group = useRef<THREE.Group>(null!)
  const sunLight = useRef<THREE.DirectionalLight>(null!)
  const moonLight = useRef<THREE.DirectionalLight>(null!)
  const sky = useRef<SkyImpl>(null!)
  const hemi = useRef<THREE.HemisphereLight>(null!)
  const stars = useRef<THREE.PointsMaterial>(null!)
  const scene = useThree((s) => s.scene)
  const started = useRef(false)
  // 개발 중 ?time= 으로 고정한 시각 (없으면 실제 시각). 「지금」을 골랐을 때만 쓴다
  const debugTime = useMemo(() => (import.meta.env.DEV ? parseDebugTime(new URLSearchParams(location.search).get('time')) : null), [])

  // 별: 하늘 위쪽 반구에 흩뿌린 점. 지평선 가까이는 성기게
  const starGeometry = useMemo(() => {
    const pos = new Float32Array(STAR_COUNT * 3)
    // 늘 같은 별자리가 나오게 씨앗을 고정한 난수
    const rand = seededRandom(7)
    for (let i = 0; i < STAR_COUNT; i++) {
      const azimuth = rand() * Math.PI * 2
      const elevation = Math.asin(0.05 + rand() * 0.95)
      pos[i * 3] = Math.cos(elevation) * Math.cos(azimuth) * STAR_RADIUS
      pos[i * 3 + 1] = Math.sin(elevation) * STAR_RADIUS
      pos[i * 3 + 2] = Math.cos(elevation) * Math.sin(azimuth) * STAR_RADIUS
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    return g
  }, [])

  useFrame(({ camera }, dt) => {
    group.current.position.copy(camera.position)
    const now = debugTime ?? kstNow()
    applySky(useSky.getState().preset, now)
    const season = seasonOf(useSeason.getState().preset, now)
    const weather = weatherOf(useWeather.getState().preset, now)
    const ease = started.current ? 1 - Math.exp(-dt / SEASON_TAU) : 1
    const [low, high] = [trail.points[0].y, trail.points[trail.points.length - 1].y]
    const fogTop = low + (high - low) * FOG_TOP
    // 안개 위로 나오면 햇빛과 별이 돌아온다
    const inFog = weather === 'fog' ? 1 - THREE.MathUtils.smoothstep(camera.position.y, fogTop - FOG_EDGE, fogTop + FOG_EDGE) : 0
    applyClouds(Number(weather === 'rain'), inFog)
    settle(started.current ? dt : Infinity)
    const top = weather === 'rain' ? RAIN_TOP : fogTop
    if (weather !== 'clear') cloudLayer.x += (top - cloudLayer.x) * (cloudLayer.z < 1e-5 ? 1 : ease)
    cloudLayer.y = FOG_EDGE
    cloudLayer.z += ((weather === 'rain' ? RAIN_DENSITY : weather === 'fog' ? FOG_DENSITY : 0) - cloudLayer.z) * ease
    if (cloudLayer.z < 1e-6) cloudLayer.z = 0
    // 첫 장면은 이미 그 계절로 시작하고, 계절을 바꾸면 서서히 눈이 쌓이거나 잎이 물든다
    seasonMix.x += (Number(season === 'snow') - seasonMix.x) * ease
    seasonMix.y += (Number(season === 'autumn') - seasonMix.y) * ease
    seasonMix.z += (Number(season === 'spring') - seasonMix.z) * ease
    // 겨울에는 비 대신 함박눈이 온다 (Falling)
    seasonMix.w += (Number(weather === 'rain' && season !== 'snow') - seasonMix.w) * ease
    started.current = true

    cloudSky(sky.current.material, daylight.fogColor)
    const u = sky.current.material.uniforms
    u.sunPosition.value.copy(daylight.skySun)
    u.rayleigh.value = daylight.rayleigh
    u.turbidity.value = daylight.turbidity
    u.mieCoefficient.value = daylight.mie
    stars.current.opacity = daylight.stars

    hemi.current.color.copy(daylight.skyColor)
    hemi.current.groundColor.copy(daylight.groundColor).lerp(daylight.skyColor, SNOW_BOUNCE * seasonMix.x * (1 - daylight.stars))
    const moonlit = 1 - SNOW_NIGHT_DIM * seasonMix.x * daylight.stars
    hemi.current.intensity = daylight.hemiIntensity * moonlit

    const avatar = occlusionUniforms.uOccTarget.value
    sunLight.current.color.copy(daylight.sunColor)
    sunLight.current.intensity = daylight.sunIntensity
    aimAt(sunLight.current, avatar, SUN)
    moonLight.current.intensity = daylight.moonIntensity * moonlit
    aimAt(moonLight.current, avatar, MOON)
    if (scene.fog) scene.fog.color.copy(daylight.fogColor)
  })

  return (
    <>
      <group ref={group}>
        <Sky ref={sky} distance={5000} sunPosition={daylight.skySun.toArray()} turbidity={daylight.turbidity} rayleigh={daylight.rayleigh} />
        <points geometry={starGeometry}>
          <pointsMaterial ref={stars} color="#ffffff" size={2.2} sizeAttenuation={false} transparent opacity={daylight.stars} fog={false} depthWrite={false} />
        </points>
      </group>
      <hemisphereLight ref={hemi} args={[daylight.skyColor, daylight.groundColor, daylight.hemiIntensity]} />
      <directionalLight
        ref={sunLight}
        intensity={daylight.sunIntensity}
        castShadow
        // 폰·태블릿은 그림자 지도를 절반 크기로 (GPU 를 아낀다)
        shadow-mapSize={IS_TOUCH ? [1024, 1024] : [2048, 2048]}
        shadow-camera-left={-60}
        shadow-camera-right={60}
        shadow-camera-top={60}
        shadow-camera-bottom={-60}
        shadow-camera-far={800}
        shadow-bias={-0.0005}
      />
      {/* 달빛: 그림자 없이 은은하게. 밤에도 길이 보이게 한다 */}
      <directionalLight ref={moonLight} color={MOON_COLOR} intensity={daylight.moonIntensity} />
    </>
  )
}
