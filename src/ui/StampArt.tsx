import { useId } from 'react'
import { GROUND_PATH, RING, stampArt } from '../lib/stamp-art'

/** 도장 하나. art 는 그림 이름(산 id 나 weather-*), caption 은 아래에 적는 높이나 날씨다. gold 면 금테 */
export function StampArt({ art: name, caption, gold, label }: { art: string; caption: string; gold?: boolean; label?: string }) {
  const id = useId()
  const art = stampArt(name)
  return (
    <svg className="stamp-art" viewBox="0 0 100 100" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <defs>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="0.74">
          <stop offset="0" stopColor={art.sky[0]} />
          <stop offset="1" stopColor={art.sky[1]} />
        </linearGradient>
        <clipPath id={`${id}c`}>
          <circle cx="50" cy="50" r="46" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id}c)`}>
        <rect width="100" height="100" fill={`url(#${id}s)`} />
        {art.shapes.map(([color, d], i) => (
          <path key={i} fill={color} d={d} />
        ))}
        <path fill={art.ground} d={GROUND_PATH} />
      </g>
      <circle cx="50" cy="50" r="46" fill="none" stroke={gold ? RING.gold : RING.inked} strokeWidth="4" />
      <text x="50" y="87" textAnchor="middle" fontSize="11" fontWeight="800" fill="#fff">
        {caption}
      </text>
    </svg>
  )
}
