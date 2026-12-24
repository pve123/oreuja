import { create } from 'zustand'
import { readStored, writeStored } from '../storage'

/**
 * 소리 장치와 음원 파일. 자연 소리와 발소리는 준비해 둔 파일(public/sounds, scripts/prepare-sounds.mjs)을 틀고, 종과 음악은 Web Audio 로 만든다.
 * 브라우저는 사용자가 한 번 누르기 전에는 소리를 막으므로, 첫 키·클릭에서 장치를 연다(unlockAudio).
 */

const MUTED_KEY = 'hiking-metaverse:muted'
/** 모든 소리를 모으는 곳의 음량. 겹쳐서 커진 소리는 뒤의 컴프레서가 누른다 */
const MIX_VOLUME = 1.4
/** 산울림(잔향)이 섞이는 크기와 길이(초), 사라지는 빠르기 */
const ECHO_VOLUME = 0.35
const ECHO_SECONDS = 2.4
const ECHO_DECAY = 2.2
/** 첫 화면이 걷혔는지 다시 보는 간격(ms) */
const SPLASH_CHECK_MS = 500
/** 배경 소리 파일의 반복 구간 앞뒤에 덧댄 길이(초). scripts/prepare-sounds.mjs 의 PAD 와 맞춘다 */
const LOOP_PAD = 0.1

const LOOPS = ['birds', 'wind', 'water', 'crickets'] as const
const STEPS = ['leaf1', 'leaf2', 'leaf3', 'leaf4', 'gravel', 'stone'] as const
export type LoopName = (typeof LOOPS)[number]
export type StepName = (typeof STEPS)[number]

export type Engine = {
  ctx: AudioContext
  /** 모든 소리를 여기로 보낸다 */
  out: AudioNode
  /** 산울림을 얹을 소리는 여기로도 보낸다 */
  echo: AudioNode
  /** 옷깃 스치는 소리와 셔터에 쓰는 흰 소음 */
  noise: AudioBuffer
  /** 소리 끄기에 쓰는 마지막 음량 */
  master: GainNode
}

let engine: Engine | null = null
/** 소리 장치. 사용자가 아직 화면을 누르지 않았으면 null */
export const getEngine = () => engine

/** 받은 발소리 */
export const stepBuffers = new Map<StepName, AudioBuffer>()
/** 돌고 있는 배경 소리의 음량 노드 */
export const loopGains = new Map<LoopName, GainNode>()

/** 소리 끄기 (브라우저에 기억) */
export const useSound = create<{ muted: boolean; setMuted: (muted: boolean) => void }>((set) => ({
  muted: readStored(MUTED_KEY) === '1',
  setMuted: (muted) => {
    writeStored(MUTED_KEY, muted ? '1' : '0')
    set({ muted })
    engine?.master.gain.setTargetAtTime(muted ? 0 : 1, engine.ctx.currentTime, 0.05)
    void loadSounds()
  },
}))

function createEngine(): Engine | null {
  // 오래된 사파리는 webkit 이름으로만 있다
  const AudioContextClass = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AudioContextClass) return null
  const ctx = new AudioContextClass()
  const master = ctx.createGain()
  master.gain.value = useSound.getState().muted ? 0 : 1
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -8
  limiter.ratio.value = 8
  const out = ctx.createGain()
  out.gain.value = MIX_VOLUME
  out.connect(limiter).connect(master).connect(ctx.destination)

  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  noise.getChannelData(0).forEach((_, i, d) => (d[i] = Math.random() * 2 - 1))

  // 산울림: 서서히 사라지는 소음을 울림 모양으로 쓴다
  const shape = ctx.createBuffer(2, ctx.sampleRate * ECHO_SECONDS, ctx.sampleRate)
  for (const side of [0, 1]) shape.getChannelData(side).forEach((_, i, d) => (d[i] = (Math.random() * 2 - 1) * Math.exp((-i / ctx.sampleRate) * ECHO_DECAY)))
  const echo = ctx.createConvolver()
  echo.buffer = shape
  const echoGain = ctx.createGain()
  echoGain.gain.value = ECHO_VOLUME
  echo.connect(echoGain).connect(out)
  return { ctx, out, echo, noise, master }
}

/** 첫 사용자 입력에서 부른다. 소리 장치를 열고 음원을 받는다 */
export function unlockAudio() {
  if (engine) {
    if (engine.ctx.state !== 'running' && !document.hidden) void engine.ctx.resume()
    return
  }
  engine = createEngine()
  if (!engine) return
  // 다른 앱이나 탭을 보는 동안에는 소리를 멈춘다
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void engine?.ctx.suspend()
    else void engine?.ctx.resume()
  })
  void loadSounds()
}

async function fetchSound(ctx: AudioContext, file: string) {
  const res = await fetch(`/sounds/${file}`)
  if (!res.ok) throw new Error(`${file} ${res.status}`)
  return ctx.decodeAudioData(await res.arrayBuffer())
}

let loading = false
/** 음원을 한 번만 받는다. 첫 화면을 늦추지 않게 산이 뜬 뒤에 받고, 소리를 꺼 두었으면 켤 때 받는다. 못 받은 소리는 조용히 뺀다 */
async function loadSounds() {
  if (!engine || loading || useSound.getState().muted) return
  loading = true
  const { ctx, out } = engine
  while (document.getElementById('splash')) await new Promise((done) => setTimeout(done, SPLASH_CHECK_MS))

  await Promise.allSettled(STEPS.map(async (name) => stepBuffers.set(name, await fetchSound(ctx, `${name}.wav`))))
  await Promise.allSettled(
    LOOPS.map(async (name) => {
      const src = ctx.createBufferSource()
      src.buffer = await fetchSound(ctx, `${name}.m4a`)
      src.loop = true
      src.loopStart = LOOP_PAD
      src.loopEnd = src.buffer.duration - LOOP_PAD
      const gain = ctx.createGain()
      gain.gain.value = 0
      src.connect(gain).connect(out)
      src.start(0, LOOP_PAD)
      loopGains.set(name, gain)
    }),
  )
}
