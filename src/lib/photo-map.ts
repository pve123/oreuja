import { create } from 'zustand'
import { VWORLD_KEY, type LocalRect } from './satellite'

/** 위성사진 한 장의 픽셀. 숲·바위를 어디에 둘지와 무슨 색으로 칠할지 정하는 데 쓴다 */
export type PhotoLayer = { rect: LocalRect; width: number; height: number; data: Uint8ClampedArray }

/** 'none' 인증키 없음, 'loading' 받는 중, 'ready' 받음, 'failed' 실패 */
type PhotoStatus = 'none' | 'loading' | 'ready' | 'failed'

/**
 * 숲·바위 배치가 위성사진을 기다리는 한도(ms). 브이월드가 느리거나 멈추면 이만큼만 기다리고 그때까지 받은 사진으로 심는다.
 * 한도가 없으면 요청이 모두 실패할 때까지 나무 없는 산이 보인다
 */
const PHOTO_WAIT_MS = 5000

type State = {
  /** 지형 전체를 덮는 흐린 사진 */
  base: PhotoLayer | null
  /** 등산로 둘레만 덮는 선명한 사진 */
  detail: PhotoLayer | null
  baseStatus: PhotoStatus
  detailStatus: PhotoStatus
  /**
   * 숲·바위 배치에 쓸 사진. null 이면 아직 기다리는 중이다.
   * 한 번 정하면 코스를 바꿀 때까지 그대로 둬서, 늦게 온 사진 때문에 심어 둔 나무 자리가 바뀌지 않는다
   */
  placement: PhotoLayer[] | null
  setLayer: (key: 'base' | 'detail', status: PhotoStatus, layer?: PhotoLayer) => void
}

let waitTimer: ReturnType<typeof setTimeout> | undefined

export const usePhotos = create<State>((set, get) => ({
  base: null,
  detail: null,
  // 인증키가 있으면 처음부터 받는 중으로 둬서, 숲·바위가 사진 없이 한 번 놓였다가 다시 놓이며 튀지 않게 한다
  baseStatus: VWORLD_KEY ? 'loading' : 'none',
  detailStatus: VWORLD_KEY ? 'loading' : 'none',
  placement: VWORLD_KEY ? null : [],
  setLayer: (key, status, layer) => {
    set(key === 'base' ? { baseStatus: status, base: layer ?? null } : { detailStatus: status, detail: layer ?? null })
    const settle = () => {
      clearTimeout(waitTimer)
      const { placement, detail, base } = get()
      // 선명한 사진을 먼저 넣는다 (samplePhoto 가 앞에서부터 찾는다)
      if (!placement) set({ placement: [detail, base].filter((l): l is PhotoLayer => l !== null) })
    }
    if (status === 'loading') {
      set({ placement: null })
      clearTimeout(waitTimer)
      waitTimer = setTimeout(settle, PHOTO_WAIT_MS)
    } else if (get().baseStatus !== 'loading' && get().detailStatus !== 'loading') settle()
  },
}))

/** 캔버스에 그린 위성사진에서 픽셀을 꺼낸다 */
export function layerFromCanvas(canvas: HTMLCanvasElement, rect: LocalRect): PhotoLayer {
  const ctx = canvas.getContext('2d')!
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)
  return { rect, width: canvas.width, height: canvas.height, data }
}

/** (x, z) 자리의 사진 색 (0~255). 앞쪽 사진이 덮는 곳이면 그쪽을 쓰므로 선명한 사진을 먼저 넣는다. 어느 사진에도 없으면 null */
export function samplePhoto(layers: (PhotoLayer | null)[], x: number, z: number): [number, number, number] | null {
  for (const layer of layers) {
    if (!layer) continue
    const { rect, width, height, data } = layer
    if (x < rect.minX || x > rect.maxX || z < rect.minZ || z > rect.maxZ) continue
    const px = Math.round(((x - rect.minX) / (rect.maxX - rect.minX)) * (width - 1))
    const py = Math.round(((z - rect.minZ) / (rect.maxZ - rect.minZ)) * (height - 1))
    // 둘레 3×3 픽셀 평균. 픽셀 하나만 보면 나무 사이 그늘이나 반짝이는 점에 휘둘린다
    let r = 0
    let g = 0
    let b = 0
    let n = 0
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const qx = Math.min(width - 1, Math.max(0, px + dx))
        const qy = Math.min(height - 1, Math.max(0, py + dy))
        const k = (qy * width + qx) * 4
        r += data[k]
        g += data[k + 1]
        b += data[k + 2]
        n++
      }
    return [r / n, g / n, b / n]
  }
  return null
}

type Ground = 'forest' | 'rock' | 'other'

/**
 * 사진 색으로 땅의 종류를 가른다.
 * - 숲: 초록이 빨강·파랑보다 뚜렷하게 강하다 (초과 녹색 지수 2G-R-B)
 * - 바위: 채도가 낮고 밝다 (서울 둘레 산의 화강암은 밝은 회색~누런 회색)
 * - 그 밖: 길, 주차장, 건물, 그림자 등
 */
export function classifyGround([r, g, b]: [number, number, number]): Ground {
  const excessGreen = 2 * g - r - b
  const spread = Math.max(r, g, b) - Math.min(r, g, b)
  const light = (r + g + b) / 3
  if (excessGreen > 14 && light < 150) return 'forest'
  if (spread < 32 && light > 105) return 'rock'
  return 'other'
}
