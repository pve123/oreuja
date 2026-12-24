// 산속 소리에 쓸 CC0 녹음을 public/sounds/ 에 준비한다. 받는 곳은 docs/DATA.md 의 「소리」에 있다.
//
//   node scripts/prepare-sounds.mjs "<받은 파일을 모은 폴더>"
//
// 바람은 녹음하지 않고 만든다. 야외 바람 녹음에는 지나가는 사람 목소리가 섞이기 쉽다.
// 배경 소리는 끝을 처음에 겹쳐 이음매 없이 돌게 만들어 m4a 로, 발소리는 앞의 빈 곳을 잘라 wav 로 넣는다.
// 해독과 거르기는 크롬의 Web Audio 로, m4a 변환은 macOS 의 afconvert 로 한다. CHROME_PATH 로 크롬 위치를 바꿀 수 있다.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import puppeteer from 'puppeteer-core'

const dir = process.argv[2]
if (!dir) {
  console.error('사용법: node scripts/prepare-sounds.mjs "<받은 파일을 모은 폴더>"')
  process.exit(1)
}
const OUT = path.resolve('public/sounds')
const RATE = 44100
/** 배경 소리: 원본의 from 초부터 length 초를 쓴다. low~high(Hz) 밖의 소리는 거른다 (녹음기 웅웅거림과 치찰음) */
const LOOPS = {
  birds: { file: 'birds-isaiah658.ogg', from: 0, length: 26, channels: 2, low: 900, high: 14000 },
  wind: { made: true, length: 30, channels: 1, low: 140, high: 3500 },
  water: { file: 'park_ambience_river.wav', from: 10, length: 18, channels: 1, low: 150, high: 14000 },
  crickets: { file: 'crickets_1.mp3', from: 0, length: 9.5, channels: 1, low: 1000, high: 14000 },
}
/** 발소리: 낙엽 넷과 자갈, 돌. length 초까지만 쓴다 */
const STEPS = {
  leaf1: { file: 'rustle10.flac', length: 0.4 },
  leaf2: { file: 'rustle17.flac', length: 0.4 },
  leaf3: { file: 'rustle20.flac', length: 0.4 },
  leaf4: { file: 'rustle09.flac', length: 0.4 },
  gravel: { file: 'gravel.ogg', length: 0.35 },
  stone: { file: 'stone01.ogg', length: 0.28 },
}

const all = fs.readdirSync(dir, { recursive: true }).map(String)
/** 압축을 푼 하위 폴더까지 뒤져 파일을 찾는다 */
function find(name) {
  const hit = all.find((f) => path.basename(f) === name)
  if (!hit) throw new Error(`${name} 이 ${dir} 에 없다`)
  return path.join(dir, hit)
}
const sources = Object.fromEntries(Object.entries({ ...LOOPS, ...STEPS }).flatMap(([id, s]) => (s.file ? [[id, find(s.file)]] : [])))

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
})
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'oreuja-sounds-'))
try {
  const page = await browser.newPage()
  await page.setRequestInterception(true)
  page.on('request', (r) => {
    const file = sources[new URL(r.url()).pathname.slice(1)]
    r.respond(file ? { body: fs.readFileSync(file) } : { contentType: 'text/html', body: '' })
  })
  await page.goto('http://sounds.test/')

  fs.mkdirSync(OUT, { recursive: true })
  for (const [id, spec] of Object.entries({ ...LOOPS, ...STEPS })) {
    const loop = id in LOOPS
    const { pcm, channels } = await page.evaluate(render, id, spec, loop, RATE)
    const wav = toWav(Buffer.from(pcm, 'base64'), channels)
    const out = path.join(OUT, `${id}.${loop ? 'm4a' : 'wav'}`)
    if (loop) {
      const raw = path.join(temp, `${id}.wav`)
      fs.writeFileSync(raw, wav)
      execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', channels === 2 ? '96000' : '64000', raw, out])
    } else fs.writeFileSync(out, wav)
    console.log(path.basename(out), `${(fs.statSync(out).size / 1024).toFixed(0)}KB`)
  }
} finally {
  await browser.close()
  fs.rmSync(temp, { recursive: true })
}

/** 크롬 안에서 돈다. 소리 하나를 다듬어 16비트 PCM(base64)으로 돌려준다 */
async function render(id, spec, loop, rate) {
  /** 겹쳐 잇는 길이(초)와, 반복 구간 앞뒤에 더 붙이는 길이(초). src/lib/sound/engine.ts 의 LOOP_PAD 와 맞춘다 */
  const FADE = 1.5
  const PAD = 0.1
  /**
   * 바람 소리. 낮게 부는 바람과 잎이 스치는 높은 소리를 따로 세졌다 약해지게 섞는다.
   * 주기가 서로 다른 느린 물결을 겹쳐 돌풍이 규칙적으로 들리지 않게 한다
   */
  const makeWind = (seconds) => {
    const buffer = new AudioBuffer({ length: Math.ceil(seconds * rate), numberOfChannels: 1, sampleRate: rate })
    const d = buffer.getChannelData(0)
    const wave = (t, period, phase) => 0.5 + 0.5 * Math.sin((t / period) * 2 * Math.PI + phase)
    let deep = 0
    let mid = 0
    let hiss = 0
    for (let i = 0; i < d.length; i++) {
      const t = i / rate
      const white = Math.random() * 2 - 1
      deep += (white - deep) * 0.035 // 약 250Hz 아래
      mid += (white - mid) * 0.13 // 약 1kHz 아래
      hiss += (white - hiss) * 0.4
      const gust = 0.35 + 0.4 * wave(t, 11.3, 0) + 0.25 * wave(t, 4.7, 1.3)
      const leaves = wave(t, 7.9, 2.1) * wave(t, 13.7, 0.6)
      d[i] = deep * 2.2 * gust + (mid - deep) * 0.7 * gust * gust + (hiss - mid) * 0.22 * leaves
    }
    return buffer
  }
  const decoded = spec.made ? makeWind(spec.length + FADE) : await new OfflineAudioContext(2, rate, rate).decodeAudioData(await (await fetch(`/${id}`)).arrayBuffer())
  const channels = spec.channels ?? 1
  const rms = (d) => Math.sqrt(d.reduce((s, v) => s + v * v, 0) / d.length)
  const peak = (d) => d.reduce((m, v) => Math.max(m, Math.abs(v)), 0)

  let from = Math.round((spec.from ?? 0) * rate)
  if (!loop) {
    // 디디는 순간 바로 나도록 앞의 조용한 곳을 자른다
    const d = decoded.getChannelData(0)
    const loud = peak(d) * 0.12
    from = Math.max(0, d.findIndex((v) => Math.abs(v) >= loud) - 200)
  }
  const length = Math.round(spec.length * rate)
  const fade = Math.round(FADE * rate)
  const need = loop ? length + fade : length
  if (loop && from + need > decoded.length) throw new Error(`${id} 원본이 짧다`)

  const ctx = new OfflineAudioContext(channels, need, rate)
  const src = ctx.createBufferSource()
  src.buffer = decoded
  let node = src
  if (loop) {
    for (const [type, frequency] of [['highpass', spec.low], ['lowpass', spec.high]]) {
      const filter = ctx.createBiquadFilter()
      filter.type = type
      filter.frequency.value = frequency
      node = node.connect(filter)
    }
  }
  node.connect(ctx.destination)
  src.start(0, from / rate)
  const cut = await ctx.startRendering()

  const tracks = Array.from({ length: channels }, (_, c) => {
    const s = cut.getChannelData(c)
    if (!loop) return s.map((v, i) => v * Math.min(1, (length - i) / (0.06 * rate)))
    // 처음 FADE 초에 끝 다음에 이어지는 소리를 겹친다. 그러면 끝에서 처음으로 넘어갈 때 끊기지 않는다
    const one = Float32Array.from({ length }, (_, i) => {
      if (i >= fade) return s[i]
      const t = ((i / fade) * Math.PI) / 2
      return s[i] * Math.sin(t) + s[length + i] * Math.cos(t)
    })
    // AAC 는 앞뒤에 빈 소리가 조금 붙을 수 있어, 반복 구간 양옆에 이어지는 소리를 덧대 둔다
    const pad = Math.round(PAD * rate)
    return Float32Array.from({ length: length + pad * 2 }, (_, i) => one[(i - pad + length) % length])
  })
  const loudest = Math.max(...tracks.map(peak))
  const gain = loop ? Math.min(0.08 / rms(tracks[0]), 0.95 / loudest) : 0.8 / loudest

  const pcm = new Int16Array(tracks[0].length * channels)
  tracks.forEach((t, c) => t.forEach((v, i) => (pcm[i * channels + c] = v * gain * 32767)))
  const bytes = new Uint8Array(pcm.buffer)
  let text = ''
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768))
  return { pcm: btoa(text), channels }
}

/** 16비트 PCM 에 WAV 머리말을 붙인다 */
function toWav(pcm, channels) {
  const head = Buffer.alloc(44)
  head.write('RIFF', 0)
  head.writeUInt32LE(36 + pcm.length, 4)
  head.write('WAVEfmt ', 8)
  head.writeUInt32LE(16, 16)
  head.writeUInt16LE(1, 20)
  head.writeUInt16LE(channels, 22)
  head.writeUInt32LE(RATE, 24)
  head.writeUInt32LE(RATE * channels * 2, 28)
  head.writeUInt16LE(channels * 2, 32)
  head.writeUInt16LE(16, 34)
  head.write('data', 36)
  head.writeUInt32LE(pcm.length, 40)
  return Buffer.concat([head, pcm])
}
