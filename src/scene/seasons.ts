import * as THREE from 'three'

/**
 * 산의 계절. 땅, 나무, 바위, 지붕마다 재질을 따로 만들지 않고, 모두가 쓰는 MeshStandardMaterial 의 셰이더에 계절을 한 번 넣는다.
 * 봄: 활엽수 몇 그루에 꽃이 피고 나머지는 연둣빛. 가을: 활엽수가 그루마다 다른 색으로 물들고 땅은 마른 풀빛.
 * 겨울: 하늘을 보는 면일수록 하얗게 덮고, 얼룩무늬로 군데군데 바닥을 드러낸다. 풀과 활엽수의 초록은 갈색으로 바랜다.
 * 셰이더를 만들기 전에 고쳐야 하므로 World 가 맨 먼저 불러온다.
 *
 * 재질의 defines 로 다르게 할 수 있다: NO_SEASON 은 계절을 타지 않음(캐릭터), FOLIAGE 는 물드는 잎(활엽수),
 * EVERGREEN 은 초록을 지킴(소나무), GROUND 는 땅, SNOW_THIN 은 눈이 얇게(등산로)
 */

/** 계절이 든 정도 0~1. x 겨울(눈), y 가을, z 봄, w 는 비에 젖은 정도. 모든 재질이 함께 쓴다 (Daylight 가 매 프레임 넣는다) */
export const seasonMix = new THREE.Vector4(0, 0, 0, 0)
// three 는 재질마다 기본 uniform 을 복제한다. 복제해도 같은 값을 가리키게 해서 한 번에 바꾼다
seasonMix.clone = () => seasonMix

const PARS = `#include <common>
#ifndef NO_SEASON
uniform vec4 uSeason;
#ifdef FOLIAGE
varying float vTree;
#endif
float snowHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
// 땅에 떨어진 꽃잎과 낙엽: size(m) 칸마다 하나씩, share 만큼만 놓는다. 돌려주는 값은 (덮은 정도, 색을 고를 난수)
vec2 fallen(vec2 p, float size, float share) {
  vec2 cell = floor(p / size);
  float pick = snowHash(cell);
  vec2 q = fract(p / size) - 0.3 - 0.4 * vec2(snowHash(cell + 17.0), snowHash(cell + 41.0));
  float turn = pick * 40.0;
  q = vec2(q.x * cos(turn) - q.y * sin(turn), (q.x * sin(turn) + q.y * cos(turn)) * 1.8);
  return vec2(step(length(q), 0.24) * step(snowHash(cell + 73.0), share), fract(pick * 7.0));
}
float snowNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(snowHash(i), snowHash(i + vec2(1.0, 0.0)), f.x), mix(snowHash(i + vec2(0.0, 1.0)), snowHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
#endif`

const COVER = `#include <emissivemap_fragment>
#ifndef NO_SEASON
#ifdef FOLIAGE
if (uSeason.y + uSeason.z > 0.001) {
  // 잎의 밝고 어두운 무늬는 남기고 색만 바꾼다
  float leaf = clamp(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)) * 5.0, 0.35, 1.25);
  // 단풍: 노랑, 주황, 빨강, 갈색 가운데 그루마다 하나
  vec3 autumn = mix(vec3(0.62, 0.36, 0.05), vec3(0.6, 0.18, 0.03), smoothstep(0.25, 0.4, vTree));
  autumn = mix(autumn, vec3(0.46, 0.05, 0.025), smoothstep(0.55, 0.65, vTree));
  autumn = mix(autumn, vec3(0.27, 0.13, 0.05), smoothstep(0.8, 0.88, vTree));
  diffuseColor.rgb = mix(diffuseColor.rgb, autumn * leaf, uSeason.y);
  // 봄: 셋에 하나 넘게 산벚꽃, 나머지는 새잎
  vec3 spring = mix(vec3(0.2, 0.34, 0.06) * leaf, mix(vec3(0.85, 0.5, 0.6), vec3(0.9, 0.76, 0.79), fract(vTree * 9.0)) * (0.55 + 0.4 * leaf), step(vTree, 0.38));
  diffuseColor.rgb = mix(diffuseColor.rgb, spring, uSeason.z);
}
#endif
#if defined(GROUND) || defined(SNOW_THIN)
if (uSeason.y + uSeason.z > 0.001) {
  vec2 at = (transpose(mat3(viewMatrix)) * -vViewPosition + cameraPosition).xz;
  float litter = snowNoise(at * 0.4) * 0.5 + snowNoise(at * 3.0) * 0.5;
  vec3 c = diffuseColor.rgb;
  float green = smoothstep(0.0, 0.25, (c.g - max(c.r, c.b)) / max(c.g, 1e-3));
  // 가을에는 마른 풀과 낙엽, 봄에는 연둣빛
  vec3 tint = mix(vec3(1.0), mix(vec3(1.5, 1.0, 0.5), vec3(1.9, 0.85, 0.35), smoothstep(0.45, 0.7, litter)), green * uSeason.y);
  tint *= mix(vec3(1.0), vec3(1.25, 1.3, 0.8), green * uSeason.z);
  diffuseColor.rgb *= tint;
  totalEmissiveRadiance *= tint;
  // 가까운 땅에만 하나하나 그린다. 멀면 점이 자글거린다
  float near = 1.0 - smoothstep(12.0, 26.0, length(vViewPosition));
  if (near > 0.0) {
    vec2 leaf = fallen(at, 0.3, 0.15 + 0.5 * litter);
    vec2 petal = fallen(at, 0.16, 0.5 * smoothstep(0.35, 0.7, litter));
    vec3 leafColor = mix(vec3(0.5, 0.1, 0.03), vec3(0.6, 0.33, 0.06), leaf.y);
    float cover = near * max(leaf.x * uSeason.y, petal.x * uSeason.z);
    diffuseColor.rgb = mix(diffuseColor.rgb, uSeason.y > uSeason.z ? leafColor : vec3(0.85, 0.62, 0.68), cover);
    totalEmissiveRadiance *= 1.0 - cover;
  }
}
#endif
if (uSeason.x > 0.001) {
  #ifndef EVERGREEN
  {
    // 빨강과 파랑보다 초록이 센 색만 마른 풀과 낙엽 색으로 옮긴다
    vec3 c = diffuseColor.rgb;
    float green = smoothstep(0.0, 0.25, (c.g - max(c.r, c.b)) / max(c.g, 1e-3)) * uSeason.x;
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
  snow *= uSeason.x;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.84, 0.9) * (0.78 + 0.2 * drift + 0.16 * grain), snow);
  totalEmissiveRadiance *= 1.0 - snow;
  roughnessFactor = mix(roughnessFactor, 0.9, snow);
  metalnessFactor *= 1.0 - snow;
}
if (uSeason.w > 0.001) {
  // 젖은 땅과 바위: 색이 짙어지고 위를 보는 면이 번들거린다
  float wetUp = smoothstep(0.2, 0.9, dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz))) * uSeason.w;
  diffuseColor.rgb *= 1.0 - 0.1 * uSeason.w - 0.14 * wetUp;
  roughnessFactor = mix(roughnessFactor, 0.38, wetUp);
}
#endif`

// 그루마다 다른 0~1 값. 심은 자리로 정해서 멀리서 보는 도형 나무와 가까이서 보는 정밀 나무가 같은 색이 된다
const TREE_PARS = `#include <common>
#ifdef FOLIAGE
varying float vTree;
#endif`
const TREE = `#include <begin_vertex>
#ifdef FOLIAGE
vTree = 0.5;
#ifdef USE_INSTANCING
{
  vec3 q = fract(vec3(instanceMatrix[3].xzx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  vTree = fract((q.x + q.y) * q.z);
}
#endif
#endif`

const { physical } = THREE.ShaderLib
physical.uniforms.uSeason = { value: seasonMix }
physical.vertexShader = physical.vertexShader.replace('#include <common>', TREE_PARS).replace('#include <begin_vertex>', TREE)
physical.fragmentShader = physical.fragmentShader.replace('#include <common>', PARS).replace('#include <emissivemap_fragment>', COVER)

type SeasonRule = 'NO_SEASON' | 'FOLIAGE' | 'EVERGREEN' | 'GROUND' | 'SNOW_THIN'
/** 재질의 defines 에 계절 규칙을 더한 값. STANDARD 는 MeshStandardMaterial 이 늘 갖는 값이다 */
export const seasonRule = (rule: SeasonRule) => ({ STANDARD: '', [rule]: '' })

/** 물체 안의 모든 재질이 계절을 타지 않게 한다 (캐릭터) */
export function keepSeasonOff(root: THREE.Object3D) {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m instanceof THREE.MeshStandardMaterial) m.defines = { ...m.defines, NO_SEASON: '' }
  })
}
