import { KOREAN_FONT } from './canvas-texture'
import { summitTitle, type TrailData } from './data'

/** 사진 속 캐릭터 머리 위에 그릴 말풍선. x, y 는 화면 비율(0~1)로 준 말풍선 꼬리 끝 자리 */
type PhotoBubble = { text: string; x: number; y: number }

/**
 * 3D 캔버스를 그대로 복사하고 기념 문구 띠를 얹어 PNG 데이터 URL 로 돌려준다.
 * 머리 위 감정 표현 말풍선은 3D 캔버스 밖(HTML)이라 복사되지 않아 bubble 을 주면 직접 그린다
 */
export function composePhoto(source: HTMLCanvasElement, trail: TrailData, bubble?: PhotoBubble): string {
  const canvas = document.createElement('canvas')
  canvas.width = source.width
  canvas.height = source.height
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(source, 0, 0) // preserveDrawingBuffer 덕분에 마지막 프레임이 남아 있다

  const w = canvas.width
  const h = canvas.height
  // 글자 띠 높이. 화면 높이로만 정하면 폰 세로 사진에서 글자가 너비를 넘쳐 잘리므로 너비도 함께 본다 (가로 화면은 높이 기준 그대로)
  const bar = Math.round(Math.min(h, w * 0.75) * 0.16)
  // 글자가 잘 읽히게 아래쪽을 띠보다 조금 넓게 어둡게 깐다
  const shadeH = bar * 1.6
  const shade = ctx.createLinearGradient(0, h - shadeH, 0, h)
  shade.addColorStop(0, 'rgba(12,18,34,0)')
  shade.addColorStop(1, 'rgba(12,18,34,0.78)')
  ctx.fillStyle = shade
  ctx.fillRect(0, h - shadeH, w, shadeH)

  const pad = Math.round(w * 0.04)
  if (bubble) drawBubble(ctx, bubble, w, h)
  ctx.fillStyle = '#fff'
  ctx.font = `800 ${Math.round(bar * 0.38)}px ${KOREAN_FONT}`
  const title = `${summitTitle(trail)} ${trail.summitElevation}m`
  const titleY = h - bar * 0.55
  ctx.fillText(title, pad, titleY)
  const titleW = ctx.measureText(title).width
  ctx.font = `500 ${Math.round(bar * 0.2)}px ${KOREAN_FONT}`
  const date = new Date().toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })
  const subtitle = `${trail.name} 완등 · ${date}`
  const subtitleY = h - bar * 0.2
  ctx.fillText(subtitle, pad, subtitleY)
  const subtitleW = ctx.measureText(subtitle).width

  // 서비스 이름과 주소: 산 모양 표시와 「오르자 oreuja.com」. 사진만 받은 사람도 찾아올 수 있게 주소를 적는다. 둘째 줄 오른쪽에 두고, 좁은 폰 세로 사진처럼 자리가 모자라면
  // 큰 제목 줄 오른쪽으로, 거기도 모자라면 사진 오른쪽 위로 옮겨 글자끼리 겹치지 않게 한다
  const brand = '오르자  oreuja.com'
  const size = Math.round(bar * 0.2)
  ctx.font = `800 ${size}px ${KOREAN_FONT}`
  const textW = ctx.measureText(brand).width
  const brandW = textW + size * 1.5 // 산 표시와 사이 간격까지
  const gap = size * 1.2
  const right = w - pad
  const fitsAfter = (usedW: number) => pad + usedW + gap + brandW <= right
  const brandY = fitsAfter(subtitleW) ? subtitleY : fitsAfter(titleW) ? titleY : pad + size
  ctx.save()
  // 사진 위쪽은 밝은 하늘일 수 있어 그림자를 깔아 읽히게 한다
  ctx.shadowColor = 'rgba(0,0,0,0.45)'
  ctx.shadowBlur = size * 0.4
  ctx.fillStyle = '#fdf6ec'
  ctx.textAlign = 'right'
  ctx.fillText(brand, right, brandY)
  ctx.textAlign = 'left'
  // 산 표시: 봉우리 두 개짜리 금빛 삼각형
  const icon = size * 1.1
  const iconX = right - textW - icon - size * 0.4
  const iconY = brandY - size * 0.85
  ctx.fillStyle = '#ffd58a'
  ctx.beginPath()
  ctx.moveTo(iconX, iconY + icon)
  ctx.lineTo(iconX + icon * 0.38, iconY + icon * 0.3)
  ctx.lineTo(iconX + icon * 0.55, iconY + icon * 0.55)
  ctx.lineTo(iconX + icon * 0.72, iconY)
  ctx.lineTo(iconX + icon * 1.1, iconY + icon)
  ctx.closePath()
  ctx.fill()
  ctx.restore()

  return canvas.toDataURL('image/png')
}

/** 흰 둥근 말풍선과 아래쪽 꼬리. 화면 밖으로 나가지 않게 안쪽으로 밀어 넣는다 */
function drawBubble(ctx: CanvasRenderingContext2D, bubble: PhotoBubble, w: number, h: number) {
  const size = Math.round(Math.min(w, h) * 0.05)
  ctx.font = `800 ${size}px ${KOREAN_FONT}`
  const textW = ctx.measureText(bubble.text).width
  const padX = size * 0.6
  const boxW = textW + padX * 2
  const boxH = size * 1.7
  const tail = size * 0.5
  const tipX = bubble.x * w
  const tipY = Math.max(boxH + tail, bubble.y * h)
  const left = Math.min(Math.max(tipX - boxW / 2, size * 0.5), w - boxW - size * 0.5)
  const top = tipY - tail - boxH
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.25)'
  ctx.shadowBlur = size * 0.5
  ctx.shadowOffsetY = size * 0.12
  ctx.fillStyle = '#fff'
  ctx.beginPath()
  ctx.roundRect(left, top, boxW, boxH, boxH / 2)
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(tipX - tail * 0.7, top + boxH - 1)
  ctx.lineTo(tipX, tipY)
  ctx.lineTo(tipX + tail * 0.7, top + boxH - 1)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
  ctx.fillStyle = '#1c2c47'
  ctx.textBaseline = 'middle'
  ctx.fillText(bubble.text, left + padX, top + boxH / 2)
  ctx.textBaseline = 'alphabetic'
}
