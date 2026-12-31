import { kstNow } from './daylight'
import { currentSeason, seasonOf } from './season'
import type { ClimbRecord } from './store'
import { currentWeather, weatherOf } from './weather'

/**
 * 날씨 도장. 함박눈이나 비가 오는 날, 구름바다가 뜨는 안개 낀 날에 완등하면 받는다.
 * 그날의 날씨 그대로 올랐을 때만 준다. 베이스캠프에서 날씨나 계절을 다르게 골라 두면 받지 못한다.
 * 날씨는 날짜로 정해져 있어서 다음에 언제 받을 수 있는지도 미리 알려 준다
 */
export type WeatherStamp = 'snow' | 'rain' | 'fog'
export const WEATHER_STAMPS: { kind: WeatherStamp; name: string; /** 베이스캠프에서 그날을 알리는 말 */ today: string }[] = [
  { kind: 'snow', name: '함박눈', today: '오늘은 함박눈이 와요' },
  { kind: 'rain', name: '비', today: '오늘은 비가 와요' },
  { kind: 'fog', name: '구름바다', today: '오늘은 정상에 구름바다가 떠요' },
]

const DAY = 86400000
/** 다음 날을 찾아볼 범위(일). 비는 겨울이 지나야 온다 */
const LOOK_AHEAD = 400

/** 그날 받을 수 있는 날씨 도장. 맑은 날은 null. now 는 한국 시각(kstNow) */
export function weatherStampOn(now: Date = kstNow()): WeatherStamp | null {
  const weather = weatherOf('now', now)
  if (weather === 'clear') return null
  if (weather === 'fog') return 'fog'
  return seasonOf('now', now) === 'snow' ? 'snow' : 'rain'
}

/** 지금 정상에 닿으면 받을 날씨 도장. 고른 날씨나 계절이 오늘과 다르면 null */
export const earnedWeatherStamp = () => (currentWeather() === weatherOf('now') && currentSeason() === seasonOf('now') ? weatherStampOn() : null)

/** 이 도장을 받을 수 있는 가장 가까운 날. today 는 오늘인지 */
export function nextWeatherDay(kind: WeatherStamp, now: Date = kstNow()) {
  for (let i = 0; i < LOOK_AHEAD; i++) {
    const day = new Date(now.getTime() + i * DAY)
    if (weatherStampOn(day) === kind) return { today: i === 0, label: `${day.getUTCMonth() + 1}월 ${day.getUTCDate()}일` }
  }
  return null
}

/** 날씨마다 완등한 횟수 */
export const weatherStampCount = (records: ClimbRecord[], kind: WeatherStamp) => records.filter((r) => r.weather === kind).length
/** 받은 날씨 도장의 종류 수 */
export const weatherStampKinds = (records: ClimbRecord[]) => WEATHER_STAMPS.filter((w) => weatherStampCount(records, w.kind) > 0).length
