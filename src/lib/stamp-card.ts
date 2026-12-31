import { KOREAN_FONT } from './canvas-texture'
import { drawStamp } from './stamp-art'
import { progressOf, stampState, type Stamp } from './stamps'

/** 인스타그램 스토리에 꽉 차는 크기 */
const W = 1080
const H = 1920

/** 자랑용 도장판 사진(PNG 데이터 URL): 칭호, 모은 수, 한정 도장 수(weekly), 날씨 도장 종류 수(weather), 산마다의 도장, 주소 */
export async function composeStampCard(stamps: Stamp[], weekly: number, weather: number): Promise<string> {
  const { count, total, rank } = progressOf(stamps)
  // 글꼴을 다 받기 전에 그리면 기본 글꼴로 남는다. 못 받으면 기본 글꼴로 그린다
  await Promise.all([800, 600].map((w) => document.fonts.load(`${w} 40px ${KOREAN_FONT}`, `나의 완등 도장판${rank}`))).catch(() => {})
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const text = (value: string, y: number, weight: number, size: number, color: string, x = W / 2) => {
    ctx.font = `${weight} ${size}px ${KOREAN_FONT}`
    ctx.fillStyle = color
    ctx.fillText(value, x, y)
  }
  ctx.textAlign = 'center'

  // 새벽하늘과 겹친 능선
  const sky = ctx.createLinearGradient(0, 0, 0, H)
  sky.addColorStop(0, '#141d3a')
  sky.addColorStop(0.65, '#3b4678')
  sky.addColorStop(1, '#f0a07c')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, W, H)
  for (const [color, d] of [
    ['rgba(40,48,88,0.55)', 'M0 1640L210 1500L380 1590L640 1440L860 1570L1080 1480V1920H0Z'],
    ['#19223f', 'M0 1770L260 1660L470 1740L760 1630L1080 1760V1920H0Z'],
  ]) {
    ctx.fillStyle = color
    ctx.fill(new Path2D(d))
  }

  text('나의 완등 도장판', 230, 600, 44, 'rgba(253,246,236,0.8)')
  text(rank, 350, 800, 104, '#ffd58a')
  text(`${total}코스 중 ${count}코스 완등`, 430, 600, 42, '#fdf6ec')
  const extras = [weekly && `★ 한정 도장 ${weekly}개`, weather && `날씨 도장 ${weather}종`].filter(Boolean).join('   ')
  if (extras) text(extras, 488, 800, 34, '#ffc94d')

  // 산이 늘면 한 줄에 네 개씩 놓아 칸 안에 맞춘다. 마지막 줄은 가운데로 모은다
  const cols = stamps.length > 12 ? 4 : 3
  const rows = Math.ceil(stamps.length / cols)
  const cellW = (W - 120) / cols
  const cellH = Math.min(290, 1160 / rows)
  const size = Math.min(cellW * 0.76, cellH - 66)
  stamps.forEach((s, i) => {
    const row = Math.floor(i / cols)
    const inRow = Math.min(cols, stamps.length - row * cols)
    const x = W / 2 + ((i % cols) - (inRow - 1) / 2) * cellW
    const y = 520 + row * cellH + size / 2
    drawStamp(ctx, s.mountain, stampState(s), x, y, size)
    text(s.mountain.name, y + size / 2 + 42, 800, 32, s.done ? '#fdf6ec' : 'rgba(253,246,236,0.5)', x)
  })

  text('오르자', 1810, 800, 52, '#ffd58a')
  text('oreuja.com', 1862, 600, 34, '#fdf6ec')
  return canvas.toDataURL('image/png')
}
