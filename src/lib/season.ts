import { create } from 'zustand'
import { kstNow } from './daylight'
import { readStored, writeStored } from './storage'

/**
 * 산의 계절. 기본은 한국 날짜를 따라 12월부터 2월까지 눈이 덮이고, 베이스캠프에서 고를 수도 있다.
 * 눈이 쌓이는 모양은 src/scene/snow.ts, 내리는 눈은 src/scene/Snowfall.tsx 가 그린다
 */
type SeasonPreset = 'now' | 'snow' | 'green'
export const SEASON_PRESETS: { kind: SeasonPreset; label: string }[] = [
  { kind: 'now', label: '지금 계절' },
  { kind: 'snow', label: '눈 덮인 산' },
  { kind: 'green', label: '푸른 산' },
]
const SEASON_KEY = 'hiking-metaverse:season'
/** 눈이 덮이는 달 */
const SNOW_MONTHS = [12, 1, 2]

function loadSeason(): SeasonPreset {
  const v = readStored(SEASON_KEY)
  return SEASON_PRESETS.some((p) => p.kind === v) ? (v as SeasonPreset) : 'now'
}

/** 고른 계절 (브라우저에 기억) */
export const useSeason = create<{ preset: SeasonPreset; setPreset: (preset: SeasonPreset) => void }>((set) => ({
  preset: loadSeason(),
  setPreset: (preset) => {
    writeStored(SEASON_KEY, preset)
    set({ preset })
  },
}))

/** 이 계절 설정이면 눈이 덮이는지. now 는 한국 시각(kstNow) */
export const snowsIn = (preset: SeasonPreset, now: Date = kstNow()) => (preset === 'now' ? SNOW_MONTHS.includes(now.getUTCMonth() + 1) : preset === 'snow')

/** 지금 산에 눈이 덮였는지 (소리처럼 화면 밖에서 묻는 곳) */
export const isSnowy = () => snowsIn(useSeason.getState().preset)
