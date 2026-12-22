import * as THREE from 'three'
import { meshHeight, type Terrain, type TrailData } from '../../lib/data'
import { emoteBubble } from '../../lib/net'
import { composePhoto } from '../../lib/photo'
import { PHOTO_CAMERA_BACK, PHOTO_CAMERA_RISE, PHOTO_LOOK_AHEAD, PHOTO_LOOK_DROP } from '../../lib/summit'

/** 기념사진 말풍선 꼬리 끝을 둘 높이(발에서 m). 만세 동작으로 든 스틱 끝보다 조금 위 */
const PHOTO_BUBBLE_HEIGHT = 2.6

/** from 에서 to 까지 땅에 가리지 않고 보이는지 (선분 위 몇 점의 지형 높이를 잰다) */
function clearView(terrain: Terrain, from: THREE.Vector3, to: THREE.Vector3) {
  const p = new THREE.Vector3()
  for (let k = 1; k < 12; k++) {
    p.lerpVectors(from, to, k / 12)
    if (meshHeight(terrain, p.x, p.z) > p.y - 0.6) return false // 땅과 시선 사이 0.6m 여유
  }
  return true
}

/** 사진 카메라를 놓는다. 카메라는 오르막 쪽에 서서 캐릭터 너머 트인 풍경(vista)을 배경으로 담는다 */
export function placePhotoCamera(camera: THREE.Camera, terrain: Terrain, feet: THREE.Vector3, vista: THREE.Vector3) {
  // 정상부 바위 둔덕이 아바타 발끝을 가리면 몸 전체가 보일 때까지 카메라를 0.5m 씩 (최대 10m) 올린다
  const toes = new THREE.Vector3(feet.x, feet.y + 0.2, feet.z)
  const shot = feet.clone().addScaledVector(vista, -PHOTO_CAMERA_BACK).setY(feet.y + PHOTO_CAMERA_RISE)
  for (let tries = 0; tries < 20 && !clearView(terrain, shot, toes); tries++) shot.y += 0.5
  camera.position.copy(shot)
  // 캐릭터 너머 풍경 쪽을 내려다보아, 캐릭터는 사진 아래쪽에 서고 위로 풍경과 하늘이 넓게 들어오게 한다
  camera.lookAt(feet.x + vista.x * PHOTO_LOOK_AHEAD, feet.y - PHOTO_LOOK_DROP, feet.z + vista.z * PHOTO_LOOK_AHEAD)
}

/** 방금 그린 프레임으로 사진을 만든다. 캐릭터 머리 위에 「⛰️🚩 정상이다」 말풍선을 그려 넣는다 */
export function shootPhoto(canvas: HTMLCanvasElement, camera: THREE.Camera, trail: TrailData, feet: THREE.Vector3) {
  camera.updateMatrixWorld()
  // 머리 위치를 화면 좌표(0~1)로 바꾼다
  const head = new THREE.Vector3(feet.x, feet.y + PHOTO_BUBBLE_HEIGHT, feet.z).project(camera)
  return composePhoto(canvas, trail, { text: emoteBubble('summit'), x: (head.x + 1) / 2, y: (1 - head.y) / 2 })
}
