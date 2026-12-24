import { useEffect } from 'react'
import { useGame } from '../lib/store'
import { playChime, playShutter, playSummit } from '../lib/sound/effects'
import { unlockAudio, useSound } from '../lib/sound/engine'
import { syncMusic, useMusic } from '../lib/sound/music'

/** 첫 키·클릭·터치에서 소리를 연다. 브라우저는 그 전에는 소리를 막는다 */
function unlock() {
  unlockAudio()
  syncMusic()
}

/** 소리와 배경음악 버튼, 그리고 게임 사건 소리(이정표 도착, 정상, 기념사진) */
export function SoundControls() {
  const muted = useSound((s) => s.muted)
  const setMuted = useSound((s) => s.setMuted)
  const music = useMusic((s) => s.on)
  const toggleMusic = useMusic((s) => s.toggle)
  const musicOn = music && !muted
  const soundLabel = muted ? '소리 켜기' : '소리 끄기'
  const musicLabel = musicOn ? '배경음악 끄기' : '배경음악 켜기'

  useEffect(() => {
    window.addEventListener('keydown', unlock)
    window.addEventListener('pointerdown', unlock)
    // 아이폰은 손을 뗄 때에야 소리를 허락한다
    window.addEventListener('pointerup', unlock)
    return () => {
      window.removeEventListener('keydown', unlock)
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('pointerup', unlock)
    }
  }, [])

  // 게임 상태가 바뀌는 순간에 맞춰 소리를 낸다
  useEffect(
    () =>
      useGame.subscribe((s, prev) => {
        if (s.arrival && s.arrival.at !== prev.arrival?.at) playChime()
        if (s.finishedAt !== null && prev.finishedAt === null) playSummit()
        if (s.mode === 'photo' && prev.mode !== 'photo') playShutter()
      }),
    [],
  )

  return (
    <div className="sound-controls">
      <button aria-pressed={!muted} aria-label={soundLabel} title={soundLabel} onClick={() => setMuted(!muted)}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
          <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
          {muted ? (
            <path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          ) : (
            <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
          )}
        </svg>
      </button>
      {/* 소리를 꺼 둔 채 음악만 켜져 있으면, 누를 때 음악을 끄지 않고 소리를 켠다 */}
      <button aria-pressed={musicOn} aria-label={musicLabel} title={musicLabel} onClick={() => (music && muted ? setMuted(false) : toggleMusic())}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
          <path d="M9 17.5V6l10-2v11.5" stroke="currentColor" strokeWidth="2" fill="none" strokeLinejoin="round" />
          <circle cx="6.5" cy="17.5" r="2.5" fill="currentColor" />
          <circle cx="16.5" cy="15.5" r="2.5" fill="currentColor" />
          {!musicOn && <path d="M4 4l16 16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />}
        </svg>
      </button>
    </div>
  )
}
