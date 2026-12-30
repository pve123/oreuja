import * as THREE from 'three'

/**
 * 눈이 쌓인 산. 땅, 나무, 바위, 지붕마다 재질을 따로 만들지 않고, 모두가 쓰는 MeshStandardMaterial 의 셰이더에 눈을 한 번 넣는다.
 * 하늘을 보는 면일수록 하얗게 덮고, 얼룩무늬로 군데군데 바닥을 드러낸다. 풀과 활엽수의 초록은 겨울 갈색으로 바랜다.
 * 셰이더를 만들기 전에 고쳐야 하므로 World 가 맨 먼저 불러온다.
 *
 * 재질의 defines 로 다르게 할 수 있다: NO_SNOW 는 쌓이지 않음(캐릭터), EVERGREEN 은 초록을 지킴(소나무), SNOW_THIN 은 얇게(등산로)
 */

/** 눈이 덮인 정도 0~1. 모든 재질이 함께 쓴다 (Daylight 가 매 프레임 넣는다) */
export const snowCover = new THREE.Vector2(0, 0)
// three 는 재질마다 기본 uniform 을 복제한다. 복제해도 같은 값을 가리키게 해서 한 번에 바꾼다
snowCover.clone = () => snowCover

const PARS = `#include <common>
#ifndef NO_SNOW
uniform vec2 uSnow;
float snowHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float snowNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(snowHash(i), snowHash(i + vec2(1.0, 0.0)), f.x), mix(snowHash(i + vec2(0.0, 1.0)), snowHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
#endif`

const COVER = `#include <emissivemap_fragment>
#ifndef NO_SNOW
if (uSnow.x > 0.001) {
  #ifndef EVERGREEN
  {
    // 빨강과 파랑보다 초록이 센 색만 마른 풀과 낙엽 색으로 옮긴다
    vec3 c = diffuseColor.rgb;
    float green = smoothstep(0.0, 0.25, (c.g - max(c.r, c.b)) / max(c.g, 1e-3)) * uSnow.x;
    diffuseColor.rgb = mix(c, dot(c, vec3(0.3, 0.6, 0.1)) * vec3(1.35, 0.98, 0.68), green);
    totalEmissiveRadiance = mix(totalEmissiveRadiance, dot(totalEmissiveRadiance, vec3(0.3, 0.6, 0.1)) * vec3(1.35, 0.98, 0.68), green);
  }
  #endif
  float snowUp = dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
  vec2 snowAt = (transpose(mat3(viewMatrix)) * -vViewPosition + cameraPosition).xz;
  float drift = snowNoise(snowAt * 0.13);
  float grain = snowNoise(snowAt * 1.3);
  float patches = drift * 0.6 + grain * 0.4;
  float snow = smoothstep(0.42, 0.78, snowUp + (patches - 0.42) * 1.2);
  #ifdef SNOW_THIN
  // 사람이 다닌 길: 밟혀서 군데군데만 남는다
  snow *= smoothstep(0.4, 0.75, patches) * 0.75;
  #endif
  snow *= uSnow.x;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.84, 0.9) * (0.78 + 0.2 * drift + 0.16 * grain), snow);
  totalEmissiveRadiance *= 1.0 - snow;
  roughnessFactor = mix(roughnessFactor, 0.9, snow);
  metalnessFactor *= 1.0 - snow;
}
#endif`

const { physical } = THREE.ShaderLib
physical.uniforms.uSnow = { value: snowCover }
physical.fragmentShader = physical.fragmentShader.replace('#include <common>', PARS).replace('#include <emissivemap_fragment>', COVER)

export type SnowRule = 'NO_SNOW' | 'EVERGREEN' | 'SNOW_THIN'
/** 재질의 defines 에 눈 규칙을 더한 값. STANDARD 는 MeshStandardMaterial 이 늘 갖는 값이다 */
export const snowRule = (rule: SnowRule) => ({ STANDARD: '', [rule]: '' })

/** 물체 안의 모든 재질에 눈이 쌓이지 않게 한다 (캐릭터) */
export function keepSnowOff(root: THREE.Object3D) {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m instanceof THREE.MeshStandardMaterial) m.defines = { ...m.defines, NO_SNOW: '' }
  })
}
