import type { Landmark } from '../landmarks'
import { getEngine, loopGains, type LoopName } from './engine'
import { currentSeason } from '../season'
import { currentWeather } from '../weather'
import { setRainSound } from './rain'
import { windBell } from './tones'

/** 빗소리 크기 */
const RAIN_VOLUME = 0.32
/** 배경 소리가 새 크기를 따라가는 시간 상수(초). 1초에 한 번 바뀌어도 계단처럼 들리지 않는다 */
const FADE_TAU = 0.8
/** 물소리가 들리는 거리(m)와 바로 옆에서의 크기 */
const WATER = {
  waterfall: { range: 70, level: 1 },
  valley: { range: 55, level: 0.7 },
  spring: { range: 18, level: 0.3 },
}
/** 절 풍경 소리가 들리는 거리(m) */
const TEMPLE_RANGE = 55
/** 풍경이 다시 울리기까지(초): 가장 짧을 때와 여기에 더해지는 무작위 시간 */
const TEMPLE_GAP = [3, 5]
/** 소쩍새가 다시 울기까지(초) */
const OWL_GAP = [5, 9]
/** 이만큼 어두워지면 소쩍새가 운다 (0 낮 ~ 1 밤) */
const OWL_NIGHT = 0.6
/** 소쩍새 울음 세 마디: [시작(초), 높이(Hz), 길이(초)] */
const OWL_CALL = [
  [0, 1050, 0.13],
  [0.24, 1180, 0.13],
  [0.5, 1000, 0.34],
]

let nextTempleAt = 0
let nextOwlAt = 0
const later = (now: number, [least, more]: number[]) => now + least + Math.random() * more

/** 가까울수록 1, range 밖이면 0 */
const closeness = (x: number, z: number, mark: Landmark, range: number) => Math.max(0, 1 - Math.hypot(mark.position.x - x, mark.position.z - z) / range)

function waterKind({ kind, name }: Landmark) {
  if (kind === 'waterfall' || kind === 'spring') return WATER[kind]
  return name.includes('계곡') ? WATER.valley : null
}

/**
 * 서 있는 곳에 맞춰 산속 소리를 바꾼다. 1초에 한 번쯤 부른다.
 * @param height 0(산 아래)~1(정상). 높을수록 바람이 세지고 새소리와 풀벌레는 줄어든다
 * @param night 0(낮)~1(밤). 밤에는 새 대신 풀벌레와 소쩍새가 운다
 */
export function setAmbience({ height, night, x, z, marks }: { height: number; night: number; x: number; z: number; marks: Landmark[] }) {
  const engine = getEngine()
  if (!engine || engine.ctx.state !== 'running') return
  const now = engine.ctx.currentTime
  const h = Math.min(1, Math.max(0, height))
  let water = 0
  let temple = 0
  for (const mark of marks) {
    const source = waterKind(mark)
    if (source) water = Math.max(water, source.level * closeness(x, z, mark, source.range))
    if (mark.kind === 'temple') temple = Math.max(temple, closeness(x, z, mark, TEMPLE_RANGE))
  }
  // 봄에는 새가, 가을밤에는 풀벌레가 더 운다. 겨울 산에는 풀벌레와 소쩍새(여름 철새)가 없고 새소리도 드물다
  const season = currentSeason()
  const snowy = season === 'snow'
  // 비가 오면 새와 풀벌레가 잠잠해진다. 함박눈은 소리 없이 내린다
  const raining = !snowy && currentWeather() === 'rain'
  const hush = raining ? 0.25 : 1
  setRainSound(raining ? RAIN_VOLUME : 0)
  const levels: Record<LoopName, number> = {
    birds: (snowy ? 0.25 : season === 'spring' ? 0.7 : 0.55) * hush * (1 - h * 0.8) * (1 - night),
    wind: 0.15 + 0.75 * h * h,
    water,
    crickets: snowy ? 0 : (season === 'autumn' ? 0.4 : 0.3) * hush * (1 - h * 0.6) * night,
  }
  for (const [name, gain] of loopGains) gain.gain.setTargetAtTime(levels[name], now, FADE_TAU)

  if (temple > 0 && now > nextTempleAt) {
    nextTempleAt = later(now, TEMPLE_GAP)
    windBell(now, 0.06 * temple)
    if (Math.random() < 0.5) windBell(now + 0.9 + Math.random() * 0.5, 0.04 * temple)
  }
  if (!snowy && !raining && night > OWL_NIGHT && now > nextOwlAt) {
    // 밤이 되자마자 울지 않게 첫 울음도 조금 기다린다
    if (nextOwlAt > 0) owl(now, 0.05 * (1 - h * 0.5))
    nextOwlAt = later(now, OWL_GAP)
  }
}

/** 소쩍새가 멀리서 한 번 운다 */
function owl(now: number, volume: number) {
  const engine = getEngine()
  if (!engine) return
  const { ctx, out, echo } = engine
  const side = ctx.createStereoPanner()
  side.pan.value = Math.random() * 1.4 - 0.7
  side.connect(out)
  side.connect(echo)
  for (const [start, frequency, seconds] of OWL_CALL) {
    const at = now + start
    const osc = ctx.createOscillator()
    osc.frequency.setValueAtTime(frequency, at)
    osc.frequency.linearRampToValueAtTime(frequency * 0.94, at + seconds)
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.linearRampToValueAtTime(volume, at + 0.03)
    gain.gain.linearRampToValueAtTime(0.0001, at + seconds)
    osc.connect(gain).connect(side)
    osc.start(at)
    osc.stop(at + seconds)
  }
}
