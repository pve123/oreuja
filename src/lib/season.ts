import { create } from 'zustand'
import { kstNow } from './daylight'
import { readStored, writeStored } from './storage'

/**
 * 산의 계절. 기본은 한국 날짜를 따라가고, 베이스캠프에서 고를 수도 있다.
 * 꽃과 단풍, 쌓인 눈은 src/scene/seasons.ts, 흩날리는 꽃잎과 낙엽, 눈송이는 src/scene/Falling.tsx 가 그린다
 */
export type Season = 'spring' | 'green' | 'autumn' | 'snow'
type SeasonPreset = 'now' | Season
export const SEASON_NAMES: Record<Season, string> = { spring: '봄', green: '여름', autumn: '가을', snow: '겨울' }
export const SEASON_PRESETS: { kind: SeasonPreset; label: string }[] = [
  { kind: 'now', label: '지금 계절' },
  ...(Object.keys(SEASON_NAMES) as Season[]).map((kind) => ({ kind, label: SEASON_NAMES[kind] })),
]
const SEASON_KEY = 'hiking-metaverse:season'
/** 1월부터 12월까지의 계절 */
const MONTHS: Season[] = ['snow', 'snow', 'spring', 'spring', 'spring', 'green', 'green', 'green', 'autumn', 'autumn', 'autumn', 'snow']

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

/** 이 설정에서 보일 계절. now 는 한국 시각(kstNow) */
export const seasonOf = (preset: SeasonPreset, now: Date = kstNow()): Season => (preset === 'now' ? MONTHS[now.getUTCMonth()] : preset)

/** 지금 산의 계절 (소리처럼 화면 밖에서 묻는 곳) */
export const currentSeason = () => seasonOf(useSeason.getState().preset)
