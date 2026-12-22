import type { Trail } from '../lib/data'

/** 완등 인증 배지: 새벽 하늘 동그라미 안에 봉우리와 정상 이름·높이 */
export function SummitBadge({ trail }: { trail: Trail }) {
  return (
    <svg className="badge" viewBox="0 0 120 120" role="img" aria-label="완등 인증 배지">
      <defs>
        <linearGradient id="badge-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1c2c47" />
          <stop offset="0.6" stopColor="#3b4a6b" />
          <stop offset="1" stopColor="#a7798a" />
        </linearGradient>
      </defs>
      <circle cx="60" cy="60" r="56" fill="url(#badge-sky)" stroke="#ffd58a" strokeWidth="5" />
      <circle cx="60" cy="60" r="49" fill="none" stroke="rgba(255,213,138,0.35)" strokeWidth="1" />
      <circle cx="84" cy="44" r="7" fill="#ffb36b" />
      <path d="M22 84 L48 44 L60 60 L72 38 L98 84 Z" fill="#4c5677" />
      <path d="M72 38 L80 51 L66 51 Z" fill="#fdf6ec" />
      <path d="M48 44 L54 53 L42 53 Z" fill="#fdf6ec" />
      <text x="60" y="100" textAnchor="middle" fontSize="11" fontWeight="800" fill="#ffd58a">
        {trail.data.summit} {Math.round(trail.data.summitElevation)}m
      </text>
      <text x="60" y="28" textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff" letterSpacing="2">
        완등 인증
      </text>
    </svg>
  )
}
