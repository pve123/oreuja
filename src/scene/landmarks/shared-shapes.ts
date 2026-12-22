import * as THREE from 'three'
import { canvasTexture } from '../../lib/canvas-texture'
import { seededRandom } from '../../lib/random'

/** 돌탑·성벽 돌에 돌아가며 칠하는 화강암 색 */
export const GRANITE_COLORS = ['#b9b2a6', '#a8a197', '#c4bdb0', '#9d978d']

/** 유리문·창 재질 */
export const GLASS_MATERIAL = { color: '#a9c2cc', roughness: 0.15, metalness: 0.3 }

/** 바위 하나를 놓을 자리와 크기 */
export type RockPlacement = { pos: [number, number, number]; scale: [number, number, number] }

/** 사각뿔을 45° 돌려 만든 우진각 지붕 (위에서 크기를 늘려 쓴다) */
export function hipRoofGeometry() {
  return new THREE.ConeGeometry(1, 1, 4).rotateY(Math.PI / 4)
}

/** 단면이 삼각형인 기둥을 눕혀 만든 박공지붕 (꼭짓점 하나가 위로) */
export function gableRoofGeometry() {
  return new THREE.CylinderGeometry(1, 1, 1, 3, 1, false, Math.PI / 2).rotateZ(Math.PI / 2)
}

/** 화강암 마름돌을 줄 맞춰 쌓은 벽 무늬. 한 장이 2.4m 이고, 줄마다 돌 너비와 밝기가 조금씩 다르다 */
export function ashlarTexture() {
  const tex = canvasTexture(256, 256, (g) => {
    const rand = seededRandom(17)
    g.fillStyle = '#a69e8e'
    g.fillRect(0, 0, 256, 256)
    const rows = [66, 60, 68, 62]
    let y = 0
    for (const h of rows) {
      let x = 0
      while (x < 256) {
        // 남은 폭이 좁으면 마지막 돌에 합쳐 무늬 이음매에 가는 돌이 생기지 않게 한다
        let w = 70 + rand() * 60
        if (256 - x - w < 60) w = 256 - x
        const shade = 200 + Math.round(rand() * 30)
        g.fillStyle = `rgb(${shade + 8},${shade},${shade - 18})`
        g.fillRect(x + 1.5, y + 1.5, w - 3, h - 3)
        x += w
      }
      y += h
    }
  })
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(1 / 2.4, 1 / 2.4)
  return tex
}
