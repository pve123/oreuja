import * as THREE from 'three'

/**
 * 장면 안개를 덜 받게 하는 재질 속성. 장면 안개는 6km 에서 끝까지 짙어져, 그보다 먼 산과 탑이 안개색 한 가지로 칠해진다.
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
