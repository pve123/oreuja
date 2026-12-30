import { create } from 'zustand'
import { kstNow } from './daylight'
import { readStored, writeStored } from './storage'
import type { Season } from './season'

/**
 * 산의 날씨. 기본은 한국 날짜로 정해서 같은 날에는 누구나 같은 날씨를 보고, 자정마다 바뀐다. 실제 서울 날씨는 아니다.
 * 대부분 맑고 가끔 비가 오거나 안개가 낀다. 겨울에는 비 대신 함박눈이 온다. 베이스캠프에서 고를 수도 있다.
 * 안개와 구름은 src/scene/fog.ts, 빗줄기는 src/scene/Rain.tsx, 빗소리는 src/lib/sound/rain.ts 가 맡는다
 */
export type Weather = 'clear' | 'rain' | 'fog'
type WeatherPreset = 'now' | Weather
export const WEATHER_KINDS: WeatherPreset[] = ['now', 'clear', 'rain', 'fog']
const WEATHER_KEY = 'hiking-metaverse:weather'
const DAY = 86400000
/** 비 오는 날과 안개 끼는 날의 비율 */
const RAIN_SHARE = 0.15
const FOG_SHARE = 0.15

/** 화면에 쓰는 이름 */
export function weatherName(kind: WeatherPreset, season: Season) {
  if (kind === 'now') return '오늘 날씨'
  if (kind === 'fog') return '안개'
  if (season === 'snow') return kind === 'rain' ? '함박눈' : '가랑눈'
  return kind === 'rain' ? '비' : '맑음'
}

function loadWeather(): WeatherPreset {
  const v = readStored(WEATHER_KEY) as WeatherPreset
  return WEATHER_KINDS.includes(v) ? v : 'now'
}

/** 고른 날씨 (브라우저에 기억) */
export const useWeather = create<{ preset: WeatherPreset; setPreset: (preset: WeatherPreset) => void }>((set) => ({
  preset: loadWeather(),
  setPreset: (preset) => {
    writeStored(WEATHER_KEY, preset)
    set({ preset })
  },
}))

/** 날짜마다 정해진 0~1 값 */
function dayChance(now: Date) {
  let h = Math.imul(Math.floor(now.getTime() / DAY) ^ 0x5bd1e995, 0x9e3779b1)
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
  return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32
}

/** 이 설정에서 보일 날씨. now 는 한국 시각(kstNow) */
export function weatherOf(preset: WeatherPreset, now: Date = kstNow()): Weather {
  if (preset !== 'now') return preset
  const chance = dayChance(now)
  return chance < RAIN_SHARE ? 'rain' : chance < RAIN_SHARE + FOG_SHARE ? 'fog' : 'clear'
}

/** 지금 산의 날씨 (소리처럼 화면 밖에서 묻는 곳) */
export const currentWeather = () => weatherOf(useWeather.getState().preset)
