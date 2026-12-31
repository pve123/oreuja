import { useEffect, useMemo, useRef, useState } from 'react'
import { estimateMinutes, formatDuration, formatMinutes, type Trail, type TrailData } from '../lib/data'
import { useGame, type ClimbRecord, type ControlMode } from '../lib/store'
import { FIRST_COURSE, loadCourses, mountainOf, switchMountain, type Mountain } from '../lib/mountains'
import { othersClimbing, othersClimbingOnMountain, useNet } from '../lib/net'
import { AVATARS, useAvatarThumbs } from '../lib/avatars'
import { AvatarChips } from './AvatarChips'
import { StampBookButton } from './StampBook'
import { ChallengeBanner } from './ChallengeBanner'
import { WeatherBanner } from './WeatherStamps'
import { WeeklyBanner } from './WeeklyBanner'
import { stampsOf } from '../lib/stamps'
import { playHudEnter } from '../lib/splash'
import { SEASON_NAMES, SEASON_PRESETS, seasonOf, useSeason } from '../lib/season'
import { WEATHER_KINDS, useWeather, weatherName, weatherOf } from '../lib/weather'
import { SKY_PRESETS, currentPhase, useSky, type Phase } from '../lib/daylight'

type LobbyProps = { trail: Trail; trails: Trail[]; mountains: Mountain[]; mountain: Mountain }
/** 코스 카드에 보여 줄 코스들. 다른 산은 받는 동안 'loading', 못 받으면 'failed' */
type CourseList = TrailData[] | 'loading' | 'failed'

/** 「지금」 하늘이 어떤 시간대인지 다시 보는 간격(ms). 베이스캠프를 오래 열어 두면 시간대가 바뀔 수 있다 */
const PHASE_CHECK_MS = 30000

/**
 * 베이스캠프: 출발 전에 산·코스·캐릭터·조작·하늘을 고르는 창.
 * 게임 로비처럼 출발점 3D 장면(내 캐릭터) 위에 띄운다. 다시 온 사람은 지난번 고른 것이 그대로라 「출발」만 누르면 된다.
 * 걷는 중에도 Esc(또는 코스 패널 버튼)로 다시 연다.
 */
export function Lobby(props: LobbyProps) {
  const mode = useGame((s) => s.mode)
  const open = mode === 'lobby'

  // Esc 로 열고 닫는다. 정상 도착 창이나 사진 창이 떠 있으면 그 창을 닫고 둘러본다
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.repeat || e.target instanceof HTMLInputElement) return
      const g = useGame.getState()
      if (g.mode === 'hiking') g.openLobby()
      else if (g.mode === 'lobby') g.resume()
      else if (g.mode === 'summit' || g.mode === 'photoResult') g.lookAround()
    }
    window.addEventListener('keydown', down)
    return () => window.removeEventListener('keydown', down)
  }, [])

  // 베이스캠프를 닫고 걷기 시작하면 걷기 화면 패널들이 차례로 들어온다
  const wasOpen = useRef(open)
  useEffect(() => {
    if (wasOpen.current && !open) playHudEnter()
    wasOpen.current = open
  }, [open])

  if (!open) return null
  return <LobbyPanel {...props} />
}

function LobbyPanel({ trail, trails, mountains, mountain }: LobbyProps) {
  // 탭에서 보고 있는 산. 지금 지형이 열린 산(mountain)과 다를 수 있다
  const [shownMountain, setShownMountain] = useState(mountain)
  const [courseId, setCourseId] = useState(trail.data.id)
  const [otherCourses, setOtherCourses] = useState<{ mountainId: string; courses: CourseList }>()
  const distance = useGame((s) => s.distance)
  const records = useGame((s) => s.records)
  const onOpenMountain = shownMountain.id === mountain.id

  // 다른 산 탭을 누르면 그 산의 코스 목록만 받아 카드로 보여 준다 (지형은 출발할 때 받는다)
  useEffect(() => {
    if (onOpenMountain) return
    let alive = true
    loadCourses(shownMountain.id)
      .then((courses) => {
        if (!alive) return
        setOtherCourses({ mountainId: shownMountain.id, courses })
        setCourseId((id) => (courses.some((c) => c.id === id) ? id : courses[0]?.id ?? id))
      })
      .catch(() => alive && setOtherCourses({ mountainId: shownMountain.id, courses: 'failed' }))
    return () => {
      alive = false
    }
  }, [onOpenMountain, shownMountain.id])

  const courses: CourseList = onOpenMountain
    ? trails.map((t) => t.data)
    : otherCourses?.mountainId === shownMountain.id
      ? otherCourses.courses
      : 'loading'
  const picked = Array.isArray(courses) ? courses.find((c) => c.id === courseId) : undefined
  // 오르다 만 코스. 그 코스를 고르면 이어서 오를 수 있다
  const unfinishedId = onOpenMountain && distance > 0 ? trail.data.id : null
  const midway = courseId === unfinishedId
  const finished = useGame((s) => s.finishedAt !== null)

  // 친구 도전 링크로 왔으면 이길 때까지 이번 주의 산 자리에 도전을 띄운다
  const challenge = useGame((s) => (s.challenge?.name && !s.challenge.won ? s.challenge : null))
  const challengeMountain = challenge && mountains.find((m) => m.id === mountainOf(challenge.courseId))

  const shownDone = stampsOf(records, [shownMountain])[0].done

  const pickMountain = (m: Mountain) => {
    setShownMountain(m)
    if (m.id === mountain.id) setCourseId(trail.data.id)
  }

  const start = (fromScratch = false) => {
    if (!picked) return
    const g = useGame.getState()
    if (!onOpenMountain) switchMountain(shownMountain, picked.id)
    else if (picked.id !== trail.data.id) g.setCourse(picked.id)
    else if (fromScratch) g.restart()
    else g.resume()
  }

  // Enter 로 출발 (닉네임을 고치는 중에는 끈다)
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.repeat || e.target instanceof HTMLInputElement) return
      // 「처음부터」 같은 일반 버튼에 포커스가 있으면 그 버튼이 눌리게 둔다. 코스 카드·산 탭·캐릭터처럼 고르는 버튼이면 출발한다
      if (e.target instanceof HTMLButtonElement) {
        const role = e.target.getAttribute('role')
        if (role !== 'radio' && role !== 'tab') return
      }
      e.preventDefault()
      start()
    }
    window.addEventListener('keydown', down)
    return () => window.removeEventListener('keydown', down)
  })

  return (
    <div className="lobby" role="dialog" aria-label="베이스캠프">
      <section className="panel lobby-panel">
        <header className="lobby-head">
          <div>
            <div className="eyebrow">베이스캠프</div>
            <h2>어디로 오를까요?</h2>
          </div>
          <StampBookButton mountains={mountains} onPick={pickMountain} />
        </header>

        {challenge && challengeMountain ? (
          <ChallengeBanner
            challenge={challenge}
            mountain={challengeMountain.name}
            onPick={() => {
              pickMountain(challengeMountain)
              setCourseId(challenge.courseId)
            }}
          />
        ) : (
          <>
            <WeeklyBanner mountains={mountains} onPick={pickMountain} />
            <WeatherBanner />
          </>
        )}
        {mountains.length > 1 && (
          <div className="mountain-tabs" role="tablist" aria-label="산">
            {mountains.map((m) => (
              <MountainTab key={m.id} mountain={m} selected={m.id === shownMountain.id} onPick={() => pickMountain(m)} />
            ))}
          </div>
        )}
        <p className="mountain-summary">
          {shownMountain.name} {shownMountain.elevation}m · {shownDone > 0 ? `${shownDone}/${shownMountain.courses} 완등` : `코스 ${shownMountain.courses}개`}
        </p>

        <div className="lobby-courses" role="radiogroup" aria-label="코스">
          {courses === 'loading' && <p className="lobby-note">코스를 불러오는 중…</p>}
          {courses === 'failed' && <p className="lobby-note">코스를 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요</p>}
          {Array.isArray(courses) &&
            courses.map((c) => (
              <CourseCard
                key={c.id}
                course={c}
                selected={c.id === courseId}
                unfinished={c.id === unfinishedId && !finished}
                recommended={records.length === 0 && c.id === FIRST_COURSE}
                climbs={records.filter((r) => r.trailId === c.id).length}
                best={bestOf(records, c.id)}
                onPick={() => setCourseId(c.id)}
              />
            ))}
        </div>
      </section>

      {/* 캐릭터·조작·하늘은 출발 버튼 위에 버튼 세 개로 접어 둔다 */}
      <div className="lobby-actions">
        <LobbyOptions />
        <div className="lobby-buttons">
          {midway && (
            <button className="btn lobby-restart" onClick={() => start(true)}>
              처음부터
            </button>
          )}
          <button className="btn primary lobby-start" disabled={!picked} onClick={() => start()}>
            {midway ? (finished ? '이어서 둘러보기' : '이어서 오르기') : onOpenMountain ? '출발' : `${shownMountain.name}으로 출발`}
            <span className="lobby-key" aria-hidden>
              Enter
            </span>
          </button>
        </div>
      </div>
    </div>
  )
}

/** 그 코스의 가장 빠른 완등 시간(초). 오른 적이 없으면 null */
function bestOf(records: ClimbRecord[], courseId: string) {
  const times = records.filter((r) => r.trailId === courseId).map((r) => r.durationSec)
  return times.length ? Math.min(...times) : null
}

/** 산 탭: 이름만 적는다. 지금 그 산을 오르는 사람이 있으면 초록 숫자. 높이와 코스 수는 고른 산만 탭 아래 한 줄로 보여 준다 */
function MountainTab({ mountain, selected, onPick }: { mountain: Mountain; selected: boolean; onPick: () => void }) {
  const climbing = useNet((s) => (s.status === 'online' ? othersClimbingOnMountain(s.counts, mountain.id) : 0))
  return (
    <button
      role="tab"
      aria-selected={selected}
      className={selected ? 'mountain-tab selected' : 'mountain-tab'}
      onClick={onPick}
      // 폰에서 옆으로 미는 줄일 때, 고른 산이 가려져 있으면 보이는 자리로 옮긴다
      ref={(el) => {
        if (selected) el?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      }}
    >
      <span className="mountain-tab-name">
        {mountain.name}
        {climbing > 0 && (
          <span className="mountain-tab-live" aria-label={`${climbing}명 오르는 중`}>
            ● {climbing}
          </span>
        )}
      </span>
    </button>
  )
}

/**
 * 코스 카드: 이름·난이도, 출발→도착, 거리·오르막·실제 예상 시간, 고도 그래프, 완등 횟수와 지금 오르는 사람 수.
 * 고른 카드만 다 보여 주고, 나머지는 이름·난이도·거리·시간 한 줄로 줄인다 (src/styles/lobby.css 의 .course-card:not(.selected))
 */
function CourseCard({
  course,
  selected,
  unfinished,
  recommended,
  climbs,
  best,
  onPick,
}: {
  course: TrailData
  selected: boolean
  /** 오르다 만 코스인지 */
  unfinished: boolean
  /** 아직 완등이 없는 사람에게 첫 코스로 권하는지. 카드의 「약 45분」은 실제 산행 시간이라 앱에서 걸리는 시간을 함께 적는다 (쉬운 조작으로 2분 31초) */
  recommended: boolean
  climbs: number
  /** 가장 빠른 완등 시간(초). 오른 적이 없으면 null */
  best: number | null
  onPick: () => void
}) {
  const climbing = useNet((s) => (s.status === 'online' ? othersClimbing(s.counts, course.id) : 0))
  const minutes = estimateMinutes(course.length, course.elevationGain)
  return (
    <button role="radio" aria-checked={selected} className={selected ? 'course-card selected' : 'course-card'} onClick={onPick}>
      <span className="course-card-top">
        <span className="course-card-name">{course.name}</span>
        <span className={`level level-${course.level}`}>{course.level}</span>
        {(unfinished || recommended) && <span className="course-card-tag">{unfinished ? '오르던 코스' : '첫 산행 추천 · 3분이면 정상'}</span>}
      </span>
      <span className="course-card-route">
        {course.start} → {course.summit}
      </span>
      <Profile points={course.points} />
      <span className="course-card-stats">
        <span>{(course.length / 1000).toFixed(1)}km</span>
        <span className="course-card-wide">↗ {course.elevationGain}m</span>
        <span>약 {formatMinutes(minutes)}</span>
        {climbs > 0 && (
          <span className="course-card-done">
            ✓ <span className="course-card-wide">완등 </span>
            {climbs}회{best !== null && <span className="course-card-wide"> · 최고 {formatDuration(best)}</span>}
          </span>
        )}
        {climbing > 0 && (
          <span className="course-card-live">
            ● {climbing}명<span className="course-card-wide"> 오르는 중</span>
          </span>
        )}
      </span>
    </button>
  )
}

/** 고도 그래프 그림판 크기. CSS 가 카드 너비에 맞춰 늘린다 */
const PROFILE_W = 300
const PROFILE_H = 34
/** 그래프에 찍는 점 수. 이 정도면 굴곡이 보이고 SVG 가 가볍다 */
const PROFILE_SAMPLES = 60

/** 고도 단면 그래프 (등산 앱 코스 카드처럼). 가로는 등산로 거리, 세로는 해발. points 는 [x, 해발, z] */
function Profile({ points }: { points: [number, number, number][] }) {
  const path = useMemo(() => {
    // 출발점부터 각 점까지 걸은 거리
    const walked = [0]
    for (let i = 1; i < points.length; i++)
      walked.push(walked[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][2] - points[i - 1][2]))
    const total = walked[walked.length - 1] || 1
    let lowest = Infinity
    let highest = -Infinity
    for (const p of points) {
      lowest = Math.min(lowest, p[1])
      highest = Math.max(highest, p[1])
    }
    const span = Math.max(highest - lowest, 1)
    const coords: string[] = []
    let k = 0
    for (let s = 0; s <= PROFILE_SAMPLES; s++) {
      const at = (total * s) / PROFILE_SAMPLES
      while (k < walked.length - 2 && walked[k + 1] < at) k++
      const height = (points[k][1] - lowest) / span
      // 아래 2px, 위 4px 여백을 남기고 그린다
      coords.push(`${((at / total) * PROFILE_W).toFixed(1)},${(PROFILE_H - 2 - height * (PROFILE_H - 6)).toFixed(1)}`)
    }
    return `M0,${PROFILE_H} L${coords.join(' L')} L${PROFILE_W},${PROFILE_H} Z`
  }, [points])
  return (
    <svg className="course-card-profile" viewBox={`0 0 ${PROFILE_W} ${PROFILE_H}`} preserveAspectRatio="none" aria-hidden>
      <path d={path} />
    </svg>
  )
}

type OptionKind = 'avatar' | 'control' | 'sky'

/**
 * 캐릭터·조작·하늘. 자주 바꾸지 않으니 지금 고른 값만 적은 버튼 세 개로 접어 두고, 누른 것만 그 위에 펼친다.
 * 같은 버튼을 다시 누르면 접힌다
 */
function LobbyOptions() {
  const [open, setOpen] = useState<OptionKind | null>(null)
  const avatar = useGame((s) => s.avatar)
  const thumb = useAvatarThumbs((s) => s.thumbs[avatar])
  const controlMode = useGame((s) => s.controlMode)
  const preset = useSky((s) => s.preset)
  const season = useSeason((s) => seasonOf(s.preset))
  const weather = useWeather((s) => weatherOf(s.preset))
  const options: [OptionKind, string, string | undefined][] = [
    ['avatar', '캐릭터', AVATARS.find((a) => a.kind === avatar)?.name],
    ['control', '조작', CONTROL_MODES.find(([m]) => m === controlMode)?.[1]],
    ['sky', weather === 'clear' ? '하늘' : `하늘 · ${weatherName(weather, season)}`, `${SKY_PRESETS.find((p) => p.kind === preset)?.label} · ${SEASON_NAMES[season]}`],
  ]
  return (
    <div className="lobby-options">
      {open === 'avatar' && <AvatarStrip />}
      {open === 'control' && <ControlSwitch />}
      {open === 'sky' && <SkySwitch />}
      <div className="lobby-option-row">
        {options.map(([kind, label, value]) => (
          <button key={kind} className="lobby-option" aria-expanded={open === kind} onClick={() => setOpen((o) => (o === kind ? null : kind))}>
            {kind === 'avatar' && thumb && <img src={thumb} alt="" className="avatar-mini" />}
            <span className="lobby-option-text">
              <span className="lobby-option-label">{label}</span>
              <b>{value}</b>
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}

/** 「지금」 타일에 보여 줄 미니 하늘. 실제 시간대마다 다른 그라데이션(src/styles/lobby.css 의 .sky-swatch) */
const PHASE_SWATCH: Record<Phase, string> = { 새벽: 'dawn', 아침: 'morning', 낮: 'day', 저녁: 'sunset', 밤: 'night' }

/** 하늘 고르기. 「지금」은 실제 한국 시각을 따라가고 나머지는 그 시간대로 고정한다. 타일마다 미니 하늘을 보여 주고, 고르면 뒤의 장면이 1초쯤에 걸쳐 바뀐다 */
function SkySwitch() {
  const preset = useSky((s) => s.preset)
  const setPreset = useSky((s) => s.setPreset)
  // 「지금」이 어떤 시간대인지 보여 준다
  const [phase, setPhase] = useState(currentPhase)
  useEffect(() => {
    const t = window.setInterval(() => setPhase(currentPhase()), PHASE_CHECK_MS)
    return () => window.clearInterval(t)
  }, [])
  return (
    <div className="panel lobby-sky">
      <div className="lobby-label">
        하늘 <b>{preset === 'now' ? `지금은 ${phase}` : SKY_PRESETS.find((p) => p.kind === preset)?.label}</b>
      </div>
      <div className="segmented sky-segmented" role="radiogroup" aria-label="하늘 고르기">
        {SKY_PRESETS.map((p) => (
          <button key={p.kind} role="radio" aria-checked={preset === p.kind} className={preset === p.kind ? 'selected' : ''} onClick={() => setPreset(p.kind)}>
            <span className={`sky-swatch ${p.kind === 'now' ? PHASE_SWATCH[phase] : p.kind}`} aria-hidden />
            <span className="segmented-title">{p.label}</span>
          </button>
        ))}
      </div>
      <SeasonSwitch />
      <WeatherSwitch />
    </div>
  )
}

/** 계절 고르기. 「지금 계절」은 한국 날짜를 따라가고, 고르면 뒤의 산에 꽃이 피거나 단풍이 들거나 눈이 쌓인다 */
function SeasonSwitch() {
  const preset = useSeason((s) => s.preset)
  const setPreset = useSeason((s) => s.setPreset)
  return (
    <div className="segmented season-segmented" role="radiogroup" aria-label="계절 고르기">
      {SEASON_PRESETS.map((p) => (
        <button key={p.kind} role="radio" aria-checked={preset === p.kind} className={preset === p.kind ? 'selected' : ''} onClick={() => setPreset(p.kind)}>
          <span className="segmented-title">{p.label}</span>
        </button>
      ))}
    </div>
  )
}

/** 날씨 고르기. 「오늘 날씨」는 날짜마다 정해져 누구나 같고, 겨울에는 비가 함박눈으로 바뀐다 */
function WeatherSwitch() {
  const preset = useWeather((s) => s.preset)
  const setPreset = useWeather((s) => s.setPreset)
  const season = useSeason((s) => seasonOf(s.preset))
  return (
    <div className="segmented season-segmented weather-segmented" role="radiogroup" aria-label="날씨 고르기">
      {WEATHER_KINDS.map((kind) => (
        <button key={kind} role="radio" aria-checked={preset === kind} className={preset === kind ? 'selected' : ''} onClick={() => setPreset(kind)}>
          <span className="segmented-title">{weatherName(kind, season)}</span>
        </button>
      ))}
    </div>
  )
}

/** 조작 방식 [값, 이름, 설명] */
const CONTROL_MODES: [ControlMode, string, string][] = [
  ['easy', '쉬운 조작', '버튼 하나로 길 따라 걸어요'],
  ['free', '자유 조작', '길 밖까지 마음대로 걸어요'],
]

/** 조작 방식 고르기. 쉬운 조작은 큰 「걷기」 버튼 하나로 등산로를 따라 저절로 걷는다 */
function ControlSwitch() {
  const controlMode = useGame((s) => s.controlMode)
  const setControlMode = useGame((s) => s.setControlMode)
  return (
    <div className="panel lobby-control">
      <div className="lobby-label">
        조작 <b>{CONTROL_MODES.find(([m]) => m === controlMode)?.[1]}</b>
      </div>
      <div className="segmented control-segmented" role="radiogroup" aria-label="조작 방식 고르기">
        {CONTROL_MODES.map(([mode, title, desc]) => (
          <button key={mode} role="radio" aria-checked={controlMode === mode} className={controlMode === mode ? 'selected' : ''} onClick={() => setControlMode(mode)}>
            <span className="segmented-title">{title}</span>
            <span className="segmented-sub">{desc}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

/** 캐릭터 고르기 줄. 고르면 뒤의 3D 캐릭터가 바로 바뀐다 */
function AvatarStrip() {
  const avatar = useGame((s) => s.avatar)
  const current = AVATARS.find((a) => a.kind === avatar)
  return (
    <div className="panel lobby-avatars">
      <div className="lobby-label">
        캐릭터 <b>{current?.name}</b>
      </div>
      <AvatarChips />
    </div>
  )
}
