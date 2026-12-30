import { getEngine } from './engine'

/** 빗소리 한 바퀴 길이(초). 이보다 짧으면 되풀이가 귀에 띈다 */
const SECONDS = 6
/** 잎과 바위에 떨어지는 굵은 방울 수(1초에) */
const DROPS_PER_SECOND = 90
const FADE_TAU = 1.2

let gain: GainNode | null = null

/** 비 내리는 소리를 만든다: 잔잔한 소음 위에 방울이 톡톡 떨어진다. 녹음 파일은 쓰지 않는다 */
function createRain() {
  const engine = getEngine()
  if (!engine) return null
  const { ctx, out } = engine
  const length = ctx.sampleRate * SECONDS
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate)
  for (const side of [0, 1]) {
    const data = buffer.getChannelData(side)
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * 0.22
    for (let k = 0; k < DROPS_PER_SECOND * SECONDS; k++) {
      const at = Math.floor(Math.random() * length)
      const loud = 0.15 + Math.random() ** 3 * 0.7
      const pitch = (900 + Math.random() * 2600) * ((Math.PI * 2) / ctx.sampleRate)
      const seconds = 0.004 + Math.random() * 0.01
      // 끝에 걸친 방울은 앞으로 이어 되풀이 이음매가 들리지 않게 한다
      for (let i = 0; i < ctx.sampleRate * seconds * 4; i++) data[(at + i) % length] += Math.sin(i * pitch) * loud * Math.exp(-i / (ctx.sampleRate * seconds))
    }
  }
  const src = ctx.createBufferSource()
  src.buffer = buffer
  src.loop = true
  const low = ctx.createBiquadFilter()
  low.type = 'lowpass'
  low.frequency.value = 5200
  const high = ctx.createBiquadFilter()
  high.type = 'highpass'
  high.frequency.value = 350
  const volume = ctx.createGain()
  volume.gain.value = 0
  src.connect(low).connect(high).connect(volume).connect(out)
  src.start()
  return volume
}

/** 빗소리 크기 0~1. 비가 처음 올 때 만든다 */
export function setRainSound(level: number) {
  const engine = getEngine()
  if (!engine) return
  if (!gain && level > 0) gain = createRain()
  gain?.gain.setTargetAtTime(level, engine.ctx.currentTime, FADE_TAU)
}
