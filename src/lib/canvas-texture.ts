import * as THREE from 'three'

/** 캔버스에 한글을 쓸 때의 글꼴. 앞에서부터 기기에 있는 것을 쓴다 */
export const KOREAN_FONT = '"Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif'

/** 캔버스에 그린 그림을 텍스처로 만든다. 비스듬히 보아도 흐려지지 않게 anisotropy 를 올린다 */
export function canvasTexture(width: number, height: number, draw: (g: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d')!)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

/** 세로 글씨 판의 모양. firstY 는 첫 글자 가운데 높이(px), lineGap 은 글자 사이 간격(px) */
type VerticalText = { height: number; background: string; ink: string; fontPx: number; firstY: number; lineGap: number; maxChars: number }

/** 폭 64px 판에 글자를 위에서 아래로 한 자씩 쓴 텍스처 (정상석, 마당바위 표지판, 정상 표지목) */
export function verticalTextTexture(text: string, { height, background, ink, fontPx, firstY, lineGap, maxChars }: VerticalText) {
  return canvasTexture(64, height, (g) => {
    g.fillStyle = background
    g.fillRect(0, 0, 64, height)
    g.fillStyle = ink
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = `bold ${fontPx}px sans-serif`
    ;[...text].slice(0, maxChars).forEach((ch, i) => g.fillText(ch, 32, firstY + i * lineGap))
  })
}
