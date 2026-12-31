import { useState } from 'react'
import { WEATHER_STAMPS, nextWeatherDay, weatherStampCount, weatherStampOn } from '../lib/weather-stamps'
import { useGame } from '../lib/store'
import { useSeason } from '../lib/season'
import { useWeather } from '../lib/weather'
import { StampArt } from './StampArt'

/** 도장판 아래 날씨 도장 세 가지. 받은 횟수와 다음에 받을 수 있는 날을 보여 준다 */
export function WeatherStamps() {
  const records = useGame((s) => s.records)
  return (
    <section className="weather-stamps" aria-labelledby="weather-stamps-title">
      <h3 id="weather-stamps-title">
        날씨 도장 <small>그날 날씨 그대로 완등하면 받아요</small>
      </h3>
      <ul>
        {WEATHER_STAMPS.map(({ kind, name }) => {
          const count = weatherStampCount(records, kind)
          const next = nextWeatherDay(kind)
          return (
            <li key={kind} className={count ? 'stamp inked' : 'stamp empty'}>
              <StampArt art={`weather-${kind}`} caption={name} label={`${name} 도장 ${count}개`} />
              {count > 1 && <span className="stamp-star">×{count}</span>}
              {next && <span className={next.today ? 'weather-next today' : 'weather-next'}>{next.today ? '오늘 받아요' : `다음 ${next.label}`}</span>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** 날씨 도장을 받을 수 있는 날 베이스캠프에 뜨는 한 줄. 다른 날씨를 골라 두었으면 오늘 날씨로 되돌려 준다. 받은 도장이면 뜨지 않는다 */
export function WeatherBanner() {
  const records = useGame((s) => s.records)
  const [today] = useState(() => weatherStampOn())
  const setWeather = useWeather((s) => s.setPreset)
  const setSeason = useSeason((s) => s.setPreset)
  const stamp = WEATHER_STAMPS.find((w) => w.kind === today)
  if (!stamp || weatherStampCount(records, stamp.kind) > 0) return null
  return (
    <button
      className="weekly weather-today"
      onClick={() => {
        setWeather('now')
        setSeason('now')
      }}
    >
      <b>{stamp.today}</b>
      <span className="weekly-note">날씨 도장 받는 날</span>
    </button>
  )
}
