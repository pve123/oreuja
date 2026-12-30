import * as THREE from 'three'

/**
 * 장면 안개. 멀수록 흐려지는 three 의 안개에, 높이가 있는 구름층을 하나 더한다.
 * 카메라에서 물체까지 가는 길이 구름층 안을 지나는 만큼만 흐려져서, 층 아래에서는 자욱하고 층 위로 오르면 봉우리와 구름바다가 보인다.
 * 비 오는 날은 층을 하늘 높이 올려 하늘까지 덮는다. 셰이더를 만들기 전에 고쳐야 하므로 World 가 맨 먼저 불러온다
 */

/** 구름층: x 윗면 높이(m), y 윗면이 풀어지는 폭(m), z 짙기(1m 마다). 짙기 0 이면 없다. 모든 재질이 함께 쓴다 (Daylight 가 매 프레임 넣는다) */
export const cloudLayer = new THREE.Vector3(0, 40, 0)
// three 는 재질마다 기본 uniform 을 복제한다. 복제해도 같은 값을 가리키게 해서 한 번에 바꾼다
cloudLayer.clone = () => cloudLayer

/** 안개 낀 날의 짙기(1m 마다). 안개 속에서는 90m 앞이 반쯤 흐리다 */
export const FOG_DENSITY = 1 / 130

const CLOUD_GLSL = `
uniform vec3 uCloudLayer;
// 윗면에서 t(m) 높이까지 쌓은 구름의 양 (윗면 위는 0, 아래로 갈수록 -)
float cloudSum(float t) {
  float s = uCloudLayer.y;
  float u = clamp(t, -s, s);
  return min(t + s, 0.0) - (s - u) * (s - u) / (4.0 * s);
}
// 높이 from 에서 to 까지 far(m) 를 가는 동안 구름에 가려지는 정도 0~1
float cloudCover(float from, float to, float far) {
  float a = from - uCloudLayer.x;
  float b = to - uCloudLayer.x;
  float inside = abs(b - a) < 0.5 ? clamp(0.5 - (a + b) * 0.25 / uCloudLayer.y, 0.0, 1.0) : (cloudSum(b) - cloudSum(a)) / (b - a);
  return 1.0 - exp(-uCloudLayer.z * far * inside);
}`

const chunks = THREE.ShaderChunk
const before = (name: 'fog_pars_vertex' | 'fog_vertex' | 'fog_pars_fragment' | 'fog_fragment', code: string) => {
  // 끝의 #endif 바로 앞에 끼운다
  const at = chunks[name].lastIndexOf('#endif')
  chunks[name] = `${chunks[name].slice(0, at)}${code}\n#endif\n`
}
before('fog_pars_vertex', 'varying float vFogHeight;')
before('fog_vertex', 'vFogHeight = cameraPosition.y + dot( viewMatrix[ 1 ].xyz, mvPosition.xyz );')
before('fog_pars_fragment', `varying float vFogHeight;${CLOUD_GLSL}`)
before('fog_fragment', 'if ( uCloudLayer.z > 0.0 ) gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, cloudCover( cameraPosition.y, vFogHeight, vFogDepth ) );')
for (const shader of Object.values(THREE.ShaderLib)) if ('fogColor' in shader.uniforms) shader.uniforms.uCloudLayer = { value: cloudLayer }

/** 하늘 상자에도 같은 구름을 씌운다. 땅과 하늘의 구름 빛이 이어진다 */
export function cloudSky(material: THREE.ShaderMaterial, color: THREE.Color) {
  if (material.uniforms.uCloudLayer) return
  material.uniforms.uCloudLayer = { value: cloudLayer }
  material.uniforms.uCloudColor = { value: color }
  const end = material.fragmentShader.lastIndexOf('}')
  material.fragmentShader = `uniform vec3 uCloudColor;${CLOUD_GLSL}
${material.fragmentShader.slice(0, end)}
  if (uCloudLayer.z > 0.0) {
    vec3 ray = normalize(vWorldPosition - cameraPosition) * 6000.0;
    gl_FragColor.rgb = mix(gl_FragColor.rgb, uCloudColor, cloudCover(cameraPosition.y, cameraPosition.y + ray.y, 6000.0));
  }
}`
  material.needsUpdate = true
}

/**
 * 장면 안개를 덜 받게 하는 재질 속성. 장면 안개는 6km 에서 끝까지 짙어져, 그보다 먼 산과 탑이 안개색 한 가지로 칠해진다. 구름층은 그대로 받는다.
 * @param amount 안개가 섞이는 정도(0~1)를 구하는 GLSL 식. fogFactor(장면 안개)와 vFogDepth(거리 m)를 쓸 수 있다
 */
export function fogAs(amount: string) {
  const chunk = THREE.ShaderChunk.fog_fragment.replace('fogColor, fogFactor', `fogColor, ${amount}`)
  return {
    onBeforeCompile: (shader: THREE.WebGLProgramParametersWithUniforms) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', chunk)
    },
    // 함수 글자가 같아 식이 다른 재질끼리 셰이더를 나눠 쓰지 않게 식을 열쇠로 준다
    customProgramCacheKey: () => `fog:${amount}`,
  }
}
export type FogProps = ReturnType<typeof fogAs>
