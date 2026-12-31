import { KOREAN_FONT } from './canvas-texture'

/**
 * 산마다 다른 도장 그림. 100×100 칸에 그 산의 상징을 색 조각(SVG path)으로 겹쳐 그린다.
 * 화면(src/ui/StampArt.tsx)과 공유용 사진(src/lib/stamp-card.ts)이 같은 그림을 쓴다
 */
type Art = {
  /** 하늘 위쪽과 아래쪽 색 */
  sky: [string, string]
  /** 높이를 적는 맨 아래 땅 색 */
  ground: string
  /** 뒤에서 앞 차례로 겹치는 [색, path] */
  shapes: [string, string][]
}

/** 타원 path */
const oval = (x: number, y: number, rx: number, ry = rx) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z`
/** 네모 여러 개 path */
const boxes = (w: number, h: number, at: [number, number][]) => at.map(([x, y]) => `M${x} ${y}h${w}v${h}h${-w}Z`).join('')

const ART: Record<string, Art> = {
  // 백운대: 흰 화강암 봉우리와 태극기 자리의 깃발
  bukhansan: {
    sky: ['#2f4a86', '#f7b48c'],
    ground: '#2b3a5c',
    shapes: [
      ['#6d7bab', 'M0 60L18 47L34 57L62 42L82 54L100 46V100H0Z'],
      ['#f4ecdf', 'M14 78C24 54 35 31 49 30C63 30 74 53 87 78Z'],
      ['#cdbfb0', 'M49 30C63 30 74 53 87 78H60C61 60 58 44 49 30Z'],
      ['#fff', 'M48.2 14h1.8v17h-1.8Z'],
      ['#ff5b4d', 'M50 14L63 18.5L50 23Z'],
    ],
  },
  // 신선대: 바위를 쌓아 올린 듯한 봉우리들
  dobongsan: {
    sky: ['#1f7f86', '#ffe0a0'],
    ground: '#1d4a50',
    shapes: [
      ['#8fb3a4', `${oval(28, 70, 14, 12)}${oval(27, 55, 9, 8)}${oval(74, 70, 14, 13)}${oval(75, 54, 9, 8)}${oval(74, 43, 6, 5)}`],
      ['#f1e4cf', `${oval(50, 68, 18, 12)}${oval(49, 51, 14, 10)}${oval(51, 36, 10, 8)}${oval(49, 25, 6, 5)}`],
      ['#c7b394', 'M36 59Q50 65 64 58Q50 61 36 59ZM38 44Q50 48 61 42Q50 45 38 44ZM43 30Q50 33 57 29Q50 31 43 30Z'],
    ],
  },
  // 연주대: 벼랑 끝에 앉은 암자
  gwanaksan: {
    sky: ['#d9503f', '#ffd38c'],
    ground: '#47293a',
    shapes: [
      ['#fff1c9', oval(27, 32, 8)],
      ['#c06a5c', 'M0 66L24 56L44 64L100 54V100H0Z'],
      ['#6b4152', 'M32 80L37 58L42 47H70L76 62L82 80Z'],
      ['#8f5c69', 'M42 47H52L48 80H32L37 58Z'],
      ['#b83a2c', 'M45 36H68V47H45Z'],
      ['#ffe2b0', boxes(4, 7, [[48.5, 39], [54.5, 39], [60.5, 39]])],
      ['#27433f', 'M38 38Q46 34 49 26H64Q67 34 75 38Z'],
    ],
  },
  // 수락폭포: 물이 떨어지는 산
  suraksan: {
    sky: ['#2467b3', '#c9f0f7'],
    ground: '#1f4d74',
    shapes: [
      ['#2f7d5b', 'M8 42L17 22L26 42ZM22 36L30 18L38 36ZM64 36L72 16L80 36ZM76 40L85 22L94 40Z'],
      ['#4b6783', 'M0 80V42L22 32L42 34L45 80ZM100 80V40L78 30L58 34L55 80Z'],
      ['#6a88a3', 'M0 80V56L20 48L34 80ZM100 80V54L82 46L68 80Z'],
      ['#f6fdff', 'M42 34H58L56 76H44Z'],
      ['#a5dcf0', boxes(1.8, 38, [[46.5, 36], [51.5, 36]])],
      ['#e4f8fd', oval(50, 75, 17, 4.5)],
    ],
  },
  // 매봉: 능선 위를 나는 매
  cheonggyesan: {
    sky: ['#4fae96', '#fbf0b4'],
    ground: '#1f4a3c',
    shapes: [
      ['#8cc49a', 'M0 62C18 48 32 52 46 60C62 46 82 46 100 58V100H0Z'],
      ['#3f8a63', 'M0 74C22 58 38 62 54 70C70 58 86 60 100 70V100H0Z'],
      // 날개를 펴고 옆으로 미끄러지듯 나는 매: 뒤 날개, 몸통과 꼬리, 앞 날개, 부리와 눈
      ['#7a5238', 'M50 36L70 13Q74 24 62 39Z'],
      ['#5a3826', 'M16 46L20 38L38 37Q56 28 70 31Q77 32 79 37Q72 41 64 43Q48 49 34 43Z'],
      ['#3f2619', 'M58 37Q42 34 24 14Q22 30 34 41Q46 47 58 37Z'],
      ['#ffc94d', 'M77 33.5L84 37.5L77.5 38.5Z'],
      ['#fff', oval(73, 34.5, 1.3)],
    ],
  },
  // 거북바위
  buramsan: {
    sky: ['#7a5bb0', '#ffc4ab'],
    ground: '#4a3560',
    shapes: [
      ['#a98bc4', 'M0 62L30 40L52 56L74 44L100 60V100H0Z'],
      ['#a58f7a', `${oval(80, 57, 9, 7)}M64 58H82V70H64Z${oval(32, 74, 7, 5)}${oval(64, 74, 7, 5)}`],
      ['#d8c3a5', 'M20 74C20 50 34 40 48 40C64 40 75 53 75 74Z'],
      ['#a58f7a', 'M46.5 41h2v33h-2ZM22 60h52v2H22ZM33 46l2-1L38 74h-2ZM60 45l2 1L60 74h-2Z'],
      ['#2f2436', oval(83.5, 55.5, 1.5)],
    ],
  },
  // 한양도성: 달밤 능선을 따라 오르는 성곽
  inwangsan: {
    sky: ['#1b2c63', '#f0926e'],
    ground: '#20352f',
    shapes: [
      ['#ffeab5', oval(29, 28, 8)],
      ['#3c5f52', 'M0 72C22 66 38 40 64 32C80 29 92 40 100 48V100H0Z'],
      ['#f3e4c8', 'M3 72L24 60L44 44L68 31L69 41L47 55L28 72L16 84Z'],
      ['#f3e4c8', boxes(4.5, 6, [[7, 65.5], [14.5, 61], [22, 56.5], [29, 51], [36, 45.5], [43, 40.5], [50.5, 36], [58, 31.5], [64.5, 28]])],
      ['#c9b592', 'M12 78L27 66L46 50L68.5 37L69 41L47 55L28 72L16 84Z'],
    ],
  },
  // 보루: 해돋이를 맞는 고구려 돌 요새
  achasan: {
    sky: ['#ee5f45', '#ffe08a'],
    ground: '#5b2f2a',
    shapes: [
      ['#fff4c7', oval(50, 42, 21)],
      ['#d97f58', 'M0 66L22 58L50 62L80 56L100 62V100H0Z'],
      ['#a8866c', 'M30 52H70L74 64H26Z'],
      ['#8a6a55', 'M19 64H81L87 80H13Z'],
      ['#c9a688', boxes(8, 3, [[33, 55], [44, 55], [55, 55], [30, 60], [41, 60], [52, 60], [63, 60], [24, 67], [36, 67], [48, 67], [60, 67], [72, 67]])],
    ],
  },
  // 넓은 마당바위 위의 소나무
  sapaesan: {
    sky: ['#3594dc', '#e6f6ff'],
    ground: '#28506b',
    shapes: [
      ['#8fbfd8', 'M0 62L24 50L46 60L74 48L100 58V100H0Z'],
      ['#efe6d8', 'M7 80C9 64 20 57 34 56H78C89 58 93 68 94 80Z'],
      ['#cfc2b0', 'M7 80C9 70 24 68 40 69C60 70 80 66 92 70L94 80Z'],
      ['#6b4430', 'M55 57C52 47 62 42 57 30H61.5C67 42 58 48 61 57Z'],
      ['#2a6b4b', `${oval(59, 27, 17, 7)}${oval(44, 37, 11, 5)}${oval(73, 39, 11, 5)}`],
      ['#4a9468', `${oval(56, 24.5, 11, 3.5)}${oval(43, 35.5, 7, 2.4)}${oval(72, 37.5, 7, 2.4)}`],
    ],
  },
  // 숙정문: 한양도성 북쪽 문
  bugaksan: {
    sky: ['#27356f', '#e79aa6'],
    ground: '#2a2745',
    shapes: [
      ['#5f649b', 'M0 62L26 40L50 22L76 42L100 58V100H0Z'],
      ['#cdbda3', 'M0 62H100V80H0Z'],
      ['#efe2ca', 'M21 53H79V80H21Z'],
      ['#2a2433', 'M41 80V68A9 9 0 0 1 59 68V80Z'],
      ['#b04033', 'M31 43H69V53H31Z'],
      ['#ffe2b0', boxes(5, 6, [[35, 45], [43.5, 45], [52, 45], [60.5, 45]])],
      ['#25504c', 'M19 45Q31 40 36 31H64Q69 40 81 45Z'],
    ],
  },
}

/** 날씨 도장 (src/lib/weather-stamps.ts) */
const WEATHER_ART: Record<string, Art> = {
  // 눈 덮인 봉우리와 굵은 눈송이
  'weather-snow': {
    sky: ['#4a5f92', '#dfe9f7'],
    ground: '#31436b',
    shapes: [
      ['#a9bbd8', 'M0 64L22 46L40 58L66 38L100 62V100H0Z'],
      ['#fff', 'M8 80L42 40L56 56L68 48L94 80Z'],
      ['#c9d8ec', 'M42 40L56 56L50 80H36L44 60Z'],
      ['#fff', [[24, 22, 3.6], [44, 16, 2.8], [66, 24, 4], [80, 36, 3], [16, 40, 2.8], [54, 30, 2.4], [32, 33, 2.4]].map(([x, y, r]) => oval(x, y, r)).join('')],
    ],
  },
  // 비구름 아래 젖은 능선
  'weather-rain': {
    sky: ['#3d4c63', '#9fb6c4'],
    ground: '#24404a',
    shapes: [
      ['#5f8a80', 'M0 66L26 54L48 64L76 50L100 62V100H0Z'],
      ['#bfe3f2', [[30, 46], [44, 50], [58, 46], [72, 50], [37, 60], [51, 62], [65, 60]].map(([x, y]) => `M${x} ${y}l2.4 0.8l-3 9l-2.4 -0.8Z`).join('')],
      ['#eef3f7', `${oval(36, 32, 13, 11)}${oval(52, 26, 15, 13)}${oval(68, 33, 12, 10)}M30 32H74V42H30Z`],
    ],
  },
  // 구름 위로 솟은 봉우리와 해
  'weather-fog': {
    sky: ['#e88a6a', '#ffe9c4'],
    ground: '#7f92b5',
    shapes: [
      ['#fff6d8', oval(70, 30, 10)],
      ['#5d6b93', 'M20 76L42 34L52 48L60 42L82 76Z'],
      ['#4a5780', 'M42 34L52 48L50 76H34L44 54Z'],
      ['#fff', `${oval(16, 64, 18, 7)}${oval(48, 68, 22, 7)}${oval(84, 63, 19, 7)}M0 66H100V80H0Z`],
      ['#dbe4f3', `${oval(30, 74, 20, 4)}${oval(74, 74, 22, 4)}`],
    ],
  },
}

/** 아직 그림이 없는 새 산: 봉우리 두 개 */
const PLAIN: Art = {
  sky: ['#1c2c47', '#d08f86'],
  ground: '#1c2c47',
  shapes: [
    ['#ffb36b', oval(72, 32, 8)],
    ['#4c5677', 'M6 80L36 34L52 58L66 40L96 80Z'],
    ['#fdf6ec', 'M36 34L43 45L29 45Z'],
  ],
}

/** 산 id 나 weather-* 에 맞는 그림 */
export const stampArt = (name: string) => ART[name] ?? WEATHER_ART[name] ?? PLAIN
/** 높이를 적는 땅 */
export const GROUND_PATH = 'M0 74H100V100H0Z'
/** 테두리 색: 한 코스라도 올랐으면 상아색, 그 산을 다 올랐으면 금색 */
export const RING = { inked: '#fdf6ec', gold: '#ffc94d' }

/** 캔버스에 도장을 그린다. x, y 는 가운데, size 는 지름. 아직 못 오른 산은 점선 동그라미만 */
export function drawStamp(ctx: CanvasRenderingContext2D, mountain: { id: string; elevation: number }, state: 'empty' | 'inked' | 'gold', x: number, y: number, size: number) {
  const art = stampArt(mountain.id)
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size / 100, size / 100)
  if (state === 'empty') {
    ctx.setLineDash([5, 5])
    ctx.strokeStyle = 'rgba(253,246,236,0.35)'
    ctx.lineWidth = 2
    ctx.stroke(new Path2D(oval(0, 0, 46)))
    ctx.restore()
    return
  }
  ctx.rotate(-0.1)
  ctx.translate(-50, -50)
  ctx.save()
  ctx.clip(new Path2D(oval(50, 50, 46)))
  const sky = ctx.createLinearGradient(0, 0, 0, 74)
  sky.addColorStop(0, art.sky[0])
  sky.addColorStop(1, art.sky[1])
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 100, 100)
  for (const [color, d] of [...art.shapes, [art.ground, GROUND_PATH]]) {
    ctx.fillStyle = color
    ctx.fill(new Path2D(d))
  }
  ctx.restore()
  ctx.strokeStyle = RING[state]
  ctx.lineWidth = 4
  ctx.stroke(new Path2D(oval(50, 50, 46)))
  ctx.fillStyle = '#fff'
  ctx.textAlign = 'center'
  ctx.font = `800 11px ${KOREAN_FONT}`
  ctx.fillText(`${mountain.elevation}m`, 50, 87)
  ctx.restore()
}
