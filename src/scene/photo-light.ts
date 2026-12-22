import * as THREE from 'three'

/** 사진 조명의 세기. 기념사진을 찍는 동안에만 올리고 끝나면 0 으로 돌린다 */
export const photoLight = { value: 0 }

/** 카메라 쪽에서 비추는 따뜻한 빛을 재질에 더한다 */
function addPhotoLight(shader: THREE.WebGLProgramParametersWithUniforms) {
  shader.uniforms.uPhotoLight = photoLight
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float uPhotoLight;')
    .replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.9, 0.76) * uPhotoLight * max(dot(normal, normalize(vViewPosition)), 0.0);`,
    )
}

/**
 * 밤 기념사진에서 캐릭터가 어둠에 묻히지 않게, 캐릭터 재질에만 플래시 같은 빛을 켤 수 있게 한다.
 * 장면에 조명을 새로 켜면 모든 재질의 셰이더를 다시 만들어 촬영할 때 멈칫하고 발밑 바위까지 하얘져서 이렇게 한다.
 * 이미 해 둔 재질은 건너뛰므로 매 프레임 불러도 된다
 */
export function preparePhotoLight(character: THREE.Object3D) {
  character.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!(m instanceof THREE.MeshStandardMaterial) || m.onBeforeCompile === addPhotoLight) continue
      m.onBeforeCompile = addPhotoLight
      m.needsUpdate = true
    }
  })
}
