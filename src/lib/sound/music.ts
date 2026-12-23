import { create } from 'zustand'
import { readStored, writeStored } from '../storage'
import { getEngine, useSound } from './engine'
import { bell, pad } from './tones'

/** 잔잔한 배경음악. 네 화음이 천천히 겹쳐 흐르고 그 위로 종소리가 드문드문 울린다. 그때그때 만들어 똑같이 되풀이되지 않는다 */

const MUSIC_KEY = 'hiking-metaverse:music'
/** 화음이 바뀌는 간격과 한 화음이 울리는 길이(초). 길이가 더 길어 앞뒤 화음이 겹친다 */
const CHORD_EVERY = 7.5
const CHORD_SECONDS = 11
const CHORDS = [
  [130.8, 196, 329.6, 493.9],
  [110, 220, 329.6, 392],
  [87.3, 174.6, 261.6, 440],
  [98, 196, 293.7, 440],
]
/** 종소리에 쓰는 오음계(Hz). 어느 화음과 겹쳐도 부딪히지 않는다 */
const NOTES = [523.3, 587.3, 659.3, 784, 880, 1046.5]

let gain: GainNode | null = null
let timer: number | undefined
let chord = 0
let note = 2

/** 다음 화음 하나 길이만큼을 미리 걸어 둔다 */
function playNext(to: GainNode, ctx: AudioContext) {
  // 다른 앱을 보는 동안 소리 장치가 멈췄으면 쌓지 않고 기다린다
  if (ctx.state === 'running') {
    const start = ctx.currentTime + 0.1
    for (const f of CHORDS[chord++ % CHORDS.length]) pad(f, start, CHORD_SECONDS, 0.022, to)
    for (let t = 1 + Math.random(); t < CHORD_EVERY; t += 1.4 + Math.random() * 1.6) {
      note = Math.min(NOTES.length - 1, Math.max(0, note + Math.round(Math.random() * 4 - 2)))
      bell(NOTES[note], start + t, 0.035, to)
    }
  }
  timer = window.setTimeout(() => playNext(to, ctx), CHORD_EVERY * 1000)
}

/** 음악 켜기 상태에 맞춰 틀거나 멈춘다. 소리 장치가 아직 없으면 첫 입력 뒤에 다시 부른다 */
export function syncMusic() {
  const engine = getEngine()
  if (!engine) return
  const { ctx, out, echo } = engine
  const on = useMusic.getState().on
  if (on && !gain) {
    gain = ctx.createGain()
    gain.connect(out)
    gain.connect(echo)
    playNext(gain, ctx)
  } else if (!on && gain) {
    window.clearTimeout(timer)
    const old = gain
    gain = null
    old.gain.setTargetAtTime(0, ctx.currentTime, 0.4)
    window.setTimeout(() => old.disconnect(), 3000)
  }
}

/** 배경음악 켜기 (브라우저에 기억). 처음에는 꺼져 있다 */
export const useMusic = create<{ on: boolean; toggle: () => void }>((set, get) => ({
  on: readStored(MUSIC_KEY) === '1',
  toggle: () => {
    const on = !get().on
    writeStored(MUSIC_KEY, on ? '1' : '0')
    set({ on })
    // 소리를 꺼 둔 채 음악을 켜면 아무것도 들리지 않으니 소리도 켠다
    if (on && useSound.getState().muted) useSound.getState().setMuted(false)
    syncMusic()
  },
}))
