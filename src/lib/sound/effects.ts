import { getEngine, stepBuffers, type StepName } from './engine'
import { currentSeason, type Season } from '../season'
import { bell, pad } from './tones'

export type Surface = 'dirt' | 'rock' | 'step'

/** 발소리 사이의 가장 짧은 간격(초). 게임 걸음은 실제보다 빨라 다 내면 드르륵거린다 */
const STEP_GAP = 0.2
const STEP_GAP_RUNNING = 0.15
const LEAVES: StepName[] = ['leaf1', 'leaf2', 'leaf3', 'leaf4']

let lastStepAt = 0

/** low~low+spread 사이 무작위 값. 같은 녹음도 걸음마다 조금씩 다르게 들린다 */
const vary = (low: number, spread: number) => low + Math.random() * spread

/** 녹음 하나를 튼다. lowpass(Hz) 위의 날카로운 소리는 깎고 seconds 쯤에 사라지게 한다 */
function playBuffer(name: StepName, { volume, rate, lowpass, seconds, delay = 0 }: { volume: number; rate: number; lowpass: number; seconds: number; delay?: number }) {
  const engine = getEngine()
  const buffer = stepBuffers.get(name)
  if (!engine || !buffer) return
  const { ctx, out } = engine
  const at = ctx.currentTime + delay
  const src = ctx.createBufferSource()
  src.buffer = buffer
  src.playbackRate.value = rate
  const filter = ctx.createBiquadFilter()
  filter.frequency.value = lowpass
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(volume, at)
  gain.gain.setTargetAtTime(0, at + seconds * 0.5, seconds * 0.18)
  src.connect(filter).connect(gain).connect(out)
  src.start(at)
  src.stop(at + seconds * 1.6)
}

/** 땅이 낮게 울리는 「툭」 */
function thud(volume: number, frequency: number, delay = 0) {
  const engine = getEngine()
  if (!engine) return
  const { ctx, out } = engine
  const t = ctx.currentTime + delay
  const osc = ctx.createOscillator()
  osc.frequency.setValueAtTime(frequency, t)
  osc.frequency.exponentialRampToValueAtTime(frequency * 0.5, t + 0.12)
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.linearRampToValueAtTime(volume, t + 0.006)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14)
  osc.connect(gain).connect(out)
  osc.start(t)
  osc.stop(t + 0.16)
}

/** 낙엽과 흙을 밟는 소리 */
function dirtStep(loud: number) {
  playBuffer(LEAVES[Math.floor(Math.random() * LEAVES.length)], { volume: 0.1 * loud * vary(0.8, 0.4), rate: vary(0.75, 0.2), lowpass: 3800, seconds: 0.24 })
  playBuffer('gravel', { volume: 0.12 * loud, rate: vary(0.8, 0.25), lowpass: 2600, seconds: 0.2 })
  thud(0.1 * loud, 95)
}

/** 눈을 밟는 소리: 낮게 눌리며 뽀드득. 자갈 녹음을 느리게 틀고 높은 소리를 깎는다 */
function snowStep(loud: number) {
  playBuffer('gravel', { volume: 0.3 * loud * vary(0.85, 0.3), rate: vary(0.5, 0.12), lowpass: 1500, seconds: 0.3 })
  whoosh('bandpass', 700, 1100, 0.05 * loud, 0.05, 0.2)
  thud(0.07 * loud, 75)
}

/** 낙엽 쌓인 길: 흙길 소리 위에 마른 잎이 바스락거린다 */
function leafStep(loud: number) {
  dirtStep(loud)
  playBuffer(LEAVES[Math.floor(Math.random() * LEAVES.length)], { volume: 0.16 * loud * vary(0.8, 0.4), rate: vary(1.05, 0.25), lowpass: 6500, seconds: 0.32, delay: 0.03 })
}

/** 흙길을 밟는 소리를 계절에 맞게 낸다 */
const GROUND_STEP: Record<Season, (loud: number) => void> = { spring: dirtStep, green: dirtStep, autumn: leafStep, snow: snowStep }
const groundStep = (loud: number) => GROUND_STEP[currentSeason()](loud)

/** 발소리 한 번. 눈길은 뽀드득, 흙길은 사각사각, 바위와 돌계단은 낮고 단단하게 */
export function playStep(surface: Surface, running: boolean) {
  const engine = getEngine()
  if (!engine) return
  const t = engine.ctx.currentTime
  if (t - lastStepAt < (running ? STEP_GAP_RUNNING : STEP_GAP)) return
  lastStepAt = t
  const loud = running ? 1.25 : 1
  if (surface === 'dirt') return groundStep(loud)
  playBuffer('stone', { volume: 0.32 * loud * vary(0.85, 0.3), rate: vary(surface === 'rock' ? 0.95 : 0.85, 0.25), lowpass: 4200, seconds: 0.25 })
  playBuffer('gravel', { volume: 0.05 * loud, rate: vary(1, 0.3), lowpass: 3500, seconds: 0.12, delay: 0.01 })
}

/** 소음을 걸러 만든 짧은 소리. 높이는 from 에서 to(Hz)로 옮겨 간다 */
function whoosh(type: BiquadFilterType, from: number, to: number, volume: number, rise: number, seconds: number, delay = 0) {
  const engine = getEngine()
  if (!engine) return
  const { ctx, out, noise } = engine
  const t = ctx.currentTime + delay
  const src = ctx.createBufferSource()
  src.buffer = noise
  const filter = ctx.createBiquadFilter()
  filter.type = type
  filter.frequency.setValueAtTime(from, t)
  filter.frequency.linearRampToValueAtTime(to, t + seconds * 0.6)
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.linearRampToValueAtTime(volume, t + rise)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds)
  src.connect(filter).connect(gain).connect(out)
  src.start(t)
  src.stop(t + seconds)
}

/** 점프: 땅을 차고 옷깃이 스친다 */
export function playJump() {
  whoosh('bandpass', 500, 1500, 0.11, 0.06, 0.28)
  groundStep(0.7)
}

/** 착지: 툭 */
export function playLand() {
  thud(0.32, 80)
  groundStep(1.5)
}

/** 이정표 도착: 맑은 종 두 번 */
export function playChime() {
  const engine = getEngine()
  if (!engine) return
  const t = engine.ctx.currentTime
  bell(880, t, 0.09)
  bell(1318.5, t + 0.16, 0.09)
}

/** 도장이 종이에 닿는 때(초). 완등 창의 도장 연출(src/styles/modals.css 의 stamp-press)과 맞춘다 */
const STAMP_AT = 0.45

/** 정상 도착: 도장이 쿵 찍히고, 부풀어 오르는 화음 위로 종이 차례로 울린다 */
export function playSummit() {
  const engine = getEngine()
  if (!engine) return
  const t = engine.ctx.currentTime
  for (const f of [261.6, 392, 523.3, 659.3]) pad(f, t, 6, 0.028)
  thud(0.55, 90, STAMP_AT)
  playBuffer('stone', { volume: 0.3, rate: 0.7, lowpass: 2200, seconds: 0.2, delay: STAMP_AT })
  ;[523.3, 659.3, 784, 1046.5].forEach((f, i) => bell(f, t + STAMP_AT + 0.15 + i * 0.22, 0.07))
}

/** 찰칵 (기념사진) */
export function playShutter() {
  for (const delay of [0, 0.07]) whoosh('highpass', 3000, 3000, 0.12, 0.003, 0.05, delay)
}
