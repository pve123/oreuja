import { getEngine } from './engine'

/** 배음 하나: [기준음의 몇 배, 크기, 울리는 길이(초)] */
type Partial = [ratio: number, level: number, seconds: number]
const BELL: Partial[] = [
  [1, 1, 2.6],
  [2.01, 0.35, 1.5],
  [3.02, 0.12, 0.8],
]
/** 처마 끝 풍경: 배음이 어긋나 쇳소리가 난다 */
const WIND_BELL: Partial[] = [
  [1, 1, 3.2],
  [2.76, 0.5, 1.6],
  [5.4, 0.2, 0.7],
]

function strike(frequency: number, at: number, volume: number, partials: Partial[], to?: AudioNode) {
  const engine = getEngine()
  if (!engine) return
  const { ctx, out, echo } = engine
  for (const [ratio, level, seconds] of partials) {
    const osc = ctx.createOscillator()
    osc.frequency.value = frequency * ratio
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.linearRampToValueAtTime(volume * level, at + 0.004)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds)
    osc.connect(gain)
    if (to) gain.connect(to)
    else {
      gain.connect(out)
      gain.connect(echo)
    }
    osc.start(at)
    osc.stop(at + seconds)
  }
}

/** 맑은 종소리 한 번. to 를 주면 그쪽으로만 보낸다 */
export const bell = (frequency: number, at: number, volume: number, to?: AudioNode) => strike(frequency, at, volume, BELL, to)

/** 절 처마의 풍경 소리 한 번 */
export const windBell = (at: number, volume: number) => strike(1650 * (0.98 + Math.random() * 0.04), at, volume, WIND_BELL)

/** 천천히 부풀었다 사라지는 부드러운 음. 살짝 어긋난 두 음을 겹쳐 포근하게 만든다 */
export function pad(frequency: number, at: number, seconds: number, volume: number, to?: AudioNode) {
  const engine = getEngine()
  if (!engine) return
  const { ctx, out, echo } = engine
  for (const detune of [-4, 4]) {
    const osc = ctx.createOscillator()
    osc.type = 'triangle'
    osc.frequency.value = frequency
    osc.detune.value = detune
    const filter = ctx.createBiquadFilter()
    filter.frequency.value = 1100
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.linearRampToValueAtTime(volume, at + seconds * 0.35)
    gain.gain.linearRampToValueAtTime(0.0001, at + seconds)
    osc.connect(filter).connect(gain)
    if (to) gain.connect(to)
    else {
      gain.connect(out)
      gain.connect(echo)
    }
    osc.start(at)
    osc.stop(at + seconds)
  }
}
