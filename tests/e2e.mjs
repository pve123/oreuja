// 화면 시험: 빌드한 앱(vite preview)과 개발 서버(vite)를 띄우고 헤드리스 크롬으로 실제로 눌러 본다.
// 실행: npm run build && npm run test:e2e   (CHROME_PATH 로 크롬 위치를 바꿀 수 있다. 실패한 시험은 tests/screenshots 에 화면을 남긴다)
// GitHub 의 시험 컴퓨터에는 그래픽 카드가 없어 3D 를 CPU(SwiftShader)로 그려서 몇 배 느리다. 기다리는 시간을 넉넉히 둔다
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import puppeteer from 'puppeteer-core'

const ROOT = path.resolve(import.meta.dirname, '..')
const SHOTS = path.join(ROOT, 'tests/screenshots')
const PREVIEW = 'http://127.0.0.1:4173'
const DEV = 'http://127.0.0.1:5173'
const CI = !!process.env.CI
const CHROME =
  process.env.CHROME_PATH ??
  (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/usr/bin/google-chrome')
// 맥은 실제 그래픽 카드(Metal), 리눅스 시험 컴퓨터는 SwiftShader
// E2E_GL=swiftshader 를 주면 맥에서도 시험 컴퓨터처럼 CPU 로 그린다 (걸리는 시간을 미리 볼 때)
const SOFTWARE = process.env.E2E_GL === 'swiftshader' || process.platform !== 'darwin'
const GL = SOFTWARE ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=metal']
const LOAD_MS = CI || SOFTWARE ? 240000 : 90000
/** CPU 로 그리면 초당 몇 장만 그려져 걷는 데도 오래 걸린다. 걷고 기다리는 시간을 이만큼 늘린다 */
const SLOW = SOFTWARE ? 3 : 1
const readJson = (file) => JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data', file), 'utf8'))
const mountains = readJson('mountains.json')
/** 코스 id → 코스 데이터 */
const courses = Object.fromEntries(mountains.flatMap((m) => readJson(`${m.id}/courses.json`).map((c) => [c.id, c])))

const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const PHONE = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
const DESKTOP = { width: 1280, height: 800 }

function serve(args, url) {
  const child = spawn('npx', ['vite', ...args, '--strictPort', '--host', '127.0.0.1'], {
    cwd: ROOT,
    stdio: 'ignore',
    // 통계 시험이 운영 주소 이름으로 연다
    env: { ...process.env, __VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS: 'www.oreuja.com' },
  })
  return {
    child,
    ready: (async () => {
      for (let i = 0; i < 120; i++) {
        try {
          if ((await fetch(url)).ok) return
        } catch {
          // 아직 뜨는 중
        }
        await wait(500)
      }
      throw new Error(`${url} 이 뜨지 않았다`)
    })(),
  }
}

let browser
async function launch(extraArgs = []) {
  return puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--headless=new', '--ignore-gpu-blocklist', '--no-sandbox', '--host-resolver-rules=MAP www.oreuja.com 127.0.0.1', ...GL, ...extraArgs],
  })
}

/** 새 창을 열고 첫 화면이 걷힐 때까지 기다린다. store 는 미리 넣어 둘 브라우저 저장 값 */
async function open(b, url, viewport, store = {}) {
  const ctx = await b.createBrowserContext()
  const page = await ctx.newPage()
  await page.setViewport(viewport)
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.evaluateOnNewDocument((s) => {
    localStorage.setItem('hiking-metaverse:sky', 'day')
    localStorage.setItem('hiking-metaverse:touch-guide', '1')
    for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v)
  }, store)
  await page.goto(url, { waitUntil: 'load' })
  await page.waitForFunction(() => !document.getElementById('splash'), { timeout: LOAD_MS })
  await wait(1500 * SLOW)
  return { ctx, page, errors }
}

/** 화면의 「정상까지 1.23km」·「정상까지 450m」를 미터로 읽는다 */
const remaining = (page) =>
  page.$eval('.progress-row', (e) => {
    const [, value, unit] = e.textContent.match(/정상까지 ([\d.]+)(k?m)/)
    return unit === 'km' ? value * 1000 : Number(value)
  })
function assert(ok, msg) {
  if (!ok) throw new Error(msg)
}

const tests = []
const test = (name, fn) => tests.push({ name, fn })

test('컴퓨터: 베이스캠프에 산이 모두 뜨고 방향키로 걷는다', async () => {
  const { ctx, page, errors } = await open(browser, PREVIEW + '/', DESKTOP, { 'hiking-metaverse:control': 'free' })
  try {
    const tabs = await page.$$eval('.lobby .mountain-tab', (b) => b.length)
    assert(tabs === mountains.length, `산 탭이 ${tabs}개 (산은 ${mountains.length}개)`)
    const first = await page.$eval('.course-card.selected', (e) => e.textContent)
    assert(first.includes('영봉 코스') && first.includes('첫 산행 추천'), `처음 골라진 코스: ${first}`)
    await page.click('.lobby-start')
    await wait(2000 * SLOW)
    const before = await remaining(page)
    // 화면의 남은 거리는 10m 단위라, 정해진 시간 대신 숫자가 줄어들 때까지 걷는다 (CPU 로 그리면 초당 한두 장이라 오래 걸린다)
    await page.keyboard.down('ArrowUp')
    const moved = await page
      .waitForFunction((b) => !document.querySelector('.progress-row')?.textContent.includes(b), { timeout: 30000 * SLOW }, `정상까지 ${(before / 1000).toFixed(2)}km`)
      .then(() => true)
      .catch(() => false)
    await page.keyboard.up('ArrowUp')
    const after = await remaining(page)
    assert(moved && after < before, `걷지 않았다 (${before}m → ${after}m)`)
    assert(!errors.length, errors.join(' | '))
  } finally {
    await snapOnFail(page, 'desktop-walk')
    await ctx.close()
  }
})

test('출발하면 소리 파일을 받고 배경음악을 켜고 끈다', async () => {
  const { ctx, page, errors } = await open(browser, PREVIEW + '/', DESKTOP)
  try {
    const files = new Set()
    page.on('response', (r) => r.url().includes('/sounds/') && r.ok() && files.add(r.url()))
    await page.click('.lobby-start')
    const want = fs.readdirSync(path.join(ROOT, 'public/sounds')).length
    for (let i = 0; i < 40 && files.size < want; i++) await wait(500)
    assert(files.size === want, `소리 파일을 ${files.size}개만 받았다 (모두 ${want}개)`)
    // 단추를 누른 뒤의 눌림 상태로 켜짐과 꺼짐을 본다
    const music = '.sound-controls button:last-child'
    const pressed = () => page.$eval(music, (b) => b.getAttribute('aria-pressed'))
    assert((await pressed()) === 'false', '배경음악이 처음부터 켜져 있다')
    await page.click(music)
    assert((await pressed()) === 'true', '배경음악이 켜지지 않았다')
    await page.click(music)
    assert((await pressed()) === 'false', '배경음악이 꺼지지 않았다')
    assert(!errors.length, errors.join(' | '))
  } finally {
    await snapOnFail(page, 'sounds')
    await ctx.close()
  }
})

test('코스를 바꾸면 새 코스 출발점에서 시작한다', async () => {
  const { ctx, page, errors } = await open(browser, PREVIEW + '/', DESKTOP, { 'hiking-metaverse:control': 'free', 'hiking-metaverse:course': 'bukhansan-baegundae' })
  try {
    await page.click('.lobby-start')
    await wait(1500 * SLOW)
    await page.keyboard.down('ArrowUp')
    await wait(2000 * SLOW)
    await page.keyboard.up('ArrowUp')
    await page.keyboard.press('Escape')
    await wait(800 * SLOW)
    await page.evaluate(() => [...document.querySelectorAll('.course-card')].find((c) => c.textContent.includes('북한산성')).click())
    await wait(300 * SLOW)
    const start = await page.$('.lobby-start')
    if (start) await start.click()
    await wait(2500 * SLOW)
    const left = await remaining(page)
    const total = courses['bukhansan-sanseong'].length
    assert(Math.abs(left - total) <= 20, `정상까지 ${left}m 가 코스 길이 ${total}m 와 다르다 (출발점이 아닌 곳에서 시작)`)
    assert(!errors.length, errors.join(' | '))
  } finally {
    await snapOnFail(page, 'course-switch')
    await ctx.close()
  }
})

test('도장판에 완등한 코스가 찍히고, 산을 누르면 그 산을 고른다', async () => {
  // 같은 코스를 두 번 오른 기록은 도장 하나로 센다
  const climbs = ['bukhansan-yeongbong', 'bukhansan-yeongbong', 'inwangsan-sajik'].map((trailId) => ({ trailId, finishedAt: '2026-01-01T00:00:00.000Z', durationSec: 60 }))
  const { ctx, page, errors } = await open(browser, PREVIEW + '/', DESKTOP, { 'hiking-metaverse:climbs': JSON.stringify(climbs) })
  try {
    const total = mountains.reduce((n, m) => n + m.courses, 0)
    const label = await page.$eval('.stamp-open', (e) => e.textContent)
    assert(label.includes(`2/${total}`), `도장 수가 다르다: ${label}`)
    await page.click('.stamp-open')
    const inked = await page.$$eval('.stamp.inked .stamp-name', (e) => e.map((x) => x.textContent))
    assert(inked.join() === '북한산,인왕산', `도장이 찍힌 산: ${inked.join()}`)
    // 자랑용 사진은 스토리 크기로 만들어지고, Esc 는 사진만 닫는다
    // 느린 컴퓨터에서는 창이 아래에서 올라오는 동안 버튼이 아직 화면 밖에 있다. 다 올라온 뒤에 누른다
    await page.waitForFunction(() => document.querySelector('.stamp-book').getAnimations().length === 0, { timeout: 10000 * SLOW })
    await page.click('.stamp-brag')
    await page.waitForFunction(() => document.querySelector('.stamp-card img')?.naturalWidth > 0, { timeout: 10000 * SLOW })
    const size = await page.$eval('.stamp-card img', (i) => [i.naturalWidth, i.naturalHeight].join('x'))
    assert(size === '1080x1920', `도장판 사진 크기: ${size}`)
    await page.keyboard.press('Escape')
    await page.waitForSelector('.stamp-grid')
    // 도장판의 Esc 는 도장판만 닫고 베이스캠프는 그대로 둔다
    await page.keyboard.press('Escape')
    assert(!(await page.$('.stamp-book')) && (await page.$('.lobby')), 'Esc 가 도장판만 닫지 않았다')
    await page.click('.stamp-open')
    await page.evaluate(() => [...document.querySelectorAll('.stamp')].find((e) => e.textContent.includes('인왕산')).click())
    const picked = await page.$eval('.mountain-tab.selected', (e) => e.textContent)
    assert(!(await page.$('.stamp-book')) && picked.includes('인왕산'), `고른 산: ${picked}`)
    assert(!errors.length, errors.join(' | '))
  } finally {
    await snapOnFail(page, 'stamp-book')
    await ctx.close()
  }
})

test('이번 주의 산을 완등하면 한정 도장을 받는다', async () => {
  // 앱(src/lib/weekly.ts)과 따로 센다: 한국 시간 월요일마다 산 목록 차례대로
  const week = Math.floor((Date.now() + 9 * 3600000 - 4 * 86400000) / (7 * 86400000))
  const weekly = mountains[week % mountains.length]
  const course = Object.values(courses).find((c) => c.mountain === weekly.name)
  const { ctx, page, errors } = await open(browser, `${DEV}/?mountain=${weekly.id}&course=${course.id}&d=${course.length}`, DESKTOP)
  try {
    await page.waitForSelector('.summit-stamp .stamp-star', { timeout: LOAD_MS })
    const record = await page.evaluate(() => JSON.parse(localStorage.getItem('hiking-metaverse:climbs'))[0])
    assert(record.weekly === week, `기록에 적힌 주 ${record.weekly}, 이번 주 ${week}`)
    await page.keyboard.press('Escape')
    await page.waitForSelector('.summit-panel')
    await page.keyboard.press('Escape')
    const banner = await page.waitForSelector('.weekly.done').then((e) => e.evaluate((x) => x.textContent))
    assert(banner.includes(weekly.name), `이번 주의 산: ${banner}`)
    assert(!errors.length, errors.join(' | '))
  } finally {
    await snapOnFail(page, 'weekly')
    await ctx.close()
  }
})

test('그날 날씨 그대로 완등해야 날씨 도장을 받는다', async () => {
  // 함박눈 오는 날(2026-12-30, 한국 시간 낮)로 시계를 맞춘다. 하나는 오늘 날씨, 하나는 안개를 골라 오른다
  const start = Date.UTC(2026, 11, 30, 3)
  const course = courses['bukhansan-yeongbong']
  const climb = async (weather) => {
    const ctx = await browser.createBrowserContext()
    const page = await ctx.newPage()
    await page.setViewport(DESKTOP)
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.evaluateOnNewDocument(
      (at, w) => {
        const shift = at - Date.now()
        const now = Date.now.bind(Date)
        Date.now = () => now() + shift
        localStorage.setItem('hiking-metaverse:sky', 'day')
        localStorage.setItem('hiking-metaverse:weather', w)
      },
      start,
      weather,
    )
    await page.goto(`${DEV}/?mountain=bukhansan&course=${course.id}&d=${course.length}`)
    return { ctx, page, errors }
  }
  await Promise.all(
    [
      ['now', 'snow'],
      ['fog', undefined],
    ].map(async ([weather, expected]) => {
      const { ctx, page, errors } = await climb(weather)
      try {
        await page.waitForSelector('.summit-stamp', { timeout: LOAD_MS })
        const record = await page.evaluate(() => JSON.parse(localStorage.getItem('hiking-metaverse:climbs'))[0])
        assert(record.weather === expected, `${weather} 로 오른 기록의 날씨: ${record.weather}`)
        assert(!!(await page.$('.stamp-weather')) === !!expected, `${weather} 로 올랐을 때 날씨 이름표가 다르다`)
        // 베이스캠프 알림은 아직 못 받은 쪽에만 뜨고, 도장판에는 받은 것만 색이 든다
        await page.keyboard.press('Escape')
        await page.waitForSelector('.summit-panel')
        await page.keyboard.press('Escape')
        await page.waitForSelector('.stamp-open')
        assert(!(await page.$('.weather-today')) === !!expected, `${weather} 로 오른 뒤 오늘 날씨 알림이 다르다`)
        // 베이스캠프 창이 들어오는 동안에는 자리가 움직여 마우스가 빗나간다
        await page.$eval('.stamp-open', (e) => e.click())
        await page.waitForSelector('.weather-stamps')
        const inked = await page.$$eval('.weather-stamps .stamp.inked', (e) => e.length)
        assert(inked === (expected ? 1 : 0), `도장판에 찍힌 날씨 도장 ${inked}개`)
        assert(!errors.length, errors.join(' | '))
      } finally {
        await snapOnFail(page, `weather-stamp-${weather}`)
        await ctx.close()
      }
    }),
  )
})

test('도전장 링크로 온 친구가 기록과 겨루고, 이기면 도전장을 보낸다', async () => {
  // 다른 산의 도전 링크: 그 산으로 다시 불러와도 도전이 남고 주소에서는 지워진다
  const { ctx, page, errors } = await open(browser, `${PREVIEW}/?c=bugaksan-changuimun&t=600`, PHONE)
  try {
    const banner = await page.waitForSelector('.weekly.challenge', { timeout: LOAD_MS }).then((e) => e.evaluate((x) => x.textContent))
    assert(banner.includes('북악산 창의문 코스') && banner.includes('10분 00초'), `도전 알림: ${banner}`)
    assert(!page.url().includes('?'), `주소에 도전이 남았다: ${page.url()}`)
    await page.waitForFunction(() => !document.getElementById('splash'), { timeout: LOAD_MS })
    await wait(1500 * SLOW)
    await page.tap('.lobby-start')
    await page.waitForFunction(() => document.querySelector('.pace')?.textContent.includes('친구 기록 10분 00초'), { timeout: 10000 * SLOW })
    await wait(1000 * SLOW)
    await page.tap('.run-button')
    await page.waitForFunction(() => /앞서요/.test(document.querySelector('.pace')?.textContent), { timeout: 30000 * SLOW })
    // 달리기로도 낼 수 없는 기록은 버린다
    await page.goto(`${PREVIEW}/?c=bugaksan-changuimun&t=5`)
    await page.waitForSelector('.weekly', { timeout: LOAD_MS })
    assert(!(await page.$('.weekly.challenge')), '말이 안 되는 기록으로 도전이 떴다')
    // 정상에 닿으면 친구 기록과 견주고, 내 최고 기록이 담긴 링크를 복사한다
    await page.setViewport(DESKTOP)
    await page.evaluateOnNewDocument(() => {
      localStorage.setItem('hiking-metaverse:climbs', JSON.stringify([{ trailId: 'bugaksan-changuimun', finishedAt: '2026-01-01T00:00:00.000Z', durationSec: 80 }]))
      Object.defineProperty(navigator, 'share', { value: undefined })
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => void (window.copied = t) } })
    })
    await page.goto(`${DEV}/?mountain=bugaksan&course=bugaksan-changuimun&d=9999&c=bugaksan-changuimun&t=75`)
    await page.waitForFunction(() => document.querySelector('.summit-modal')?.textContent.includes('빨랐어요'), { timeout: LOAD_MS })
    await page.evaluate(() => document.querySelector('.summit-challenge').click())
    const copied = await page.waitForFunction(() => window.copied).then((h) => h.jsonValue())
    assert(/\?c=bugaksan-changuimun&t=\d+$/.test(copied), `도전장: ${copied}`)
    assert(!errors.length, errors.join(' | '))
  } finally {
    await snapOnFail(page, 'challenge')
    await ctx.close()
  }
})

test('날짜에 맞는 계절로 시작하고, 고른 계절을 기억한다', async () => {
  const { ctx, page, errors } = await open(browser, PREVIEW + '/', DESKTOP)
  try {
    const sky = () => page.$$eval('.lobby-option', (e) => e.at(-1).textContent)
    const month = new Date(Date.now() + 9 * 3600000).getUTCMonth() + 1
    const today = ['겨울', '봄', '여름', '가을'][Math.floor((month % 12) / 3)]
    assert((await sky()).endsWith(today), `${month}월의 하늘 버튼: ${await sky()}`)
    const pick = async (label) => {
      await page.evaluate((t) => [...document.querySelectorAll('.season-segmented:not(.weather-segmented) button')].find((b) => b.textContent === t).click(), label)
      await page.waitForFunction((t) => document.querySelector('.season-segmented .selected').textContent === t, {}, label)
    }
    await page.evaluate(() => [...document.querySelectorAll('.lobby-option')].at(-1).click())
    await page.waitForSelector('.season-segmented')
    for (const season of ['봄', '여름', '겨울', '가을']) {
      await pick(season)
      assert((await sky()).endsWith(season), `${season}을 고른 뒤: ${await sky()}`)
      // 계절이 바뀌는 동안 셰이더 오류가 나는지 본다
      await new Promise((r) => setTimeout(r, 400))
    }
    await page.reload()
    await page.waitForSelector('.lobby-option', { timeout: LOAD_MS })
    assert((await sky()).endsWith('가을'), `다시 연 뒤: ${await sky()}`)
    assert(!errors.length, errors.join(' | '))
  } finally {
    await snapOnFail(page, 'season')
    await ctx.close()
  }
})

test('날씨를 고르면 버튼에 보이고, 겨울에는 비가 함박눈이 된다', async () => {
  const { ctx, page, errors } = await open(browser, PREVIEW + '/', DESKTOP)
  try {
    const sky = () => page.$$eval('.lobby-option', (e) => e.at(-1).textContent)
    const pick = (label) => page.evaluate((t) => [...document.querySelectorAll('.season-segmented button')].find((b) => b.textContent === t).click(), label)
    await page.evaluate(() => [...document.querySelectorAll('.lobby-option')].at(-1).click())
    await page.waitForSelector('.weather-segmented')
    await pick('여름')
    for (const weather of ['안개', '비']) {
      await pick(weather)
      await new Promise((r) => setTimeout(r, 500))
      assert((await sky()).startsWith(`하늘 · ${weather}`), `${weather}를 고른 뒤: ${await sky()}`)
    }
    await pick('겨울')
    await new Promise((r) => setTimeout(r, 500))
    assert((await sky()).startsWith('하늘 · 함박눈'), `겨울을 고른 뒤: ${await sky()}`)
    await page.reload()
    await page.waitForSelector('.lobby-option', { timeout: LOAD_MS })
    assert((await sky()).startsWith('하늘 · 함박눈'), `다시 연 뒤: ${await sky()}`)
    assert(!errors.length, errors.join(' | '))
  } finally {
    await snapOnFail(page, 'weather')
    await ctx.close()
  }
})

test('운영 주소에서만 방문과 출발을 세고 개인 정보는 보내지 않는다', async () => {
  // 운영 주소 이름을 이 컴퓨터로 돌려 연다(launch). 통계 스크립트가 없어 셀 것이 window.vaq 에 그대로 쌓인다
  const counted = (page) => page.evaluate(() => (window.vaq ?? []).map(([kind, data]) => [kind, data.path].join(' ')))
  const live = await browser.createBrowserContext()
  const page = await live.newPage()
  try {
    await page.setViewport(DESKTOP)
    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => false })
      localStorage.setItem('hiking-metaverse:seen', '2026-01-01')
    })
    await page.goto(`${PREVIEW.replace('127.0.0.1', 'www.oreuja.com').replace('localhost', 'www.oreuja.com')}/?c=bukhansan-yeongbong`)
    await page.waitForFunction(() => !document.getElementById('splash'), { timeout: LOAD_MS })
    await wait(1500 * SLOW)
    await page.click('.lobby-start')
    await page.keyboard.down('ArrowUp')
    await page.waitForFunction(() => window.vaq.length >= 3, { timeout: 30000 * SLOW })
    await page.keyboard.up('ArrowUp')
    const sent = (await counted(page)).join(', ')
    assert(sent === 'pageview /visit/again, pageview /invited/bukhansan-yeongbong, pageview /start/bukhansan-yeongbong', `센 것: ${sent}`)
  } finally {
    await snapOnFail(page, 'stats')
    await live.close()
  }
  const { ctx, page: local } = await open(browser, PREVIEW + '/', DESKTOP)
  try {
    assert(!(await counted(local)).length, '운영 주소가 아닌데 셌다')
  } finally {
    await ctx.close()
  }
})

test('폰: 쉬운 조작 걷기 버튼으로 등산로를 따라 걷고 멈춘다', async () => {
  const { ctx, page, errors } = await open(browser, PREVIEW + '/', PHONE)
  try {
    await page.tap('.lobby-start')
    await wait(2000 * SLOW)
    assert(!(await page.$('.stick-zone')), '쉬운 조작인데 조이스틱이 보인다')
    const before = await remaining(page)
    const shown = await page.$eval('.progress-row', (e) => e.textContent)
    await page.tap('.walk-button')
    await wait(3000 * SLOW)
    const label = await page.$eval('.walk-button', (b) => b.textContent)
    assert(label.includes('멈추기'), `걷는 중 버튼 글이 「${label}」`)
    // 남은 거리는 10m 단위로만 바뀐다. 그래픽 카드 없는 CI 는 화면이 아주 느려 정해 둔 시간 안에 10m 를 못 갈 때가 있어,
    // 정한 시간만 기다리지 않고 표시가 바뀔 때까지 기다린다 (그래도 안 바뀌면 아래 검사가 실패한다)
    await page.waitForFunction((t) => document.querySelector('.progress-row')?.textContent !== t, { timeout: 30000 * SLOW }, shown).catch(() => {})
    await page.tap('.walk-button')
    const after = await remaining(page)
    assert(before - after > 5, `걷기 버튼으로 걷지 않았다 (${before}m → ${after}m)`)
    assert(!errors.length, errors.join(' | '))
  } finally {
    await snapOnFail(page, 'phone-easy-walk')
    await ctx.close()
  }
})

test('폰: 💬 버튼으로 감정 표현을 보낸다', async () => {
  const { ctx, page, errors } = await open(browser, PREVIEW + '/', PHONE)
  try {
    await page.tap('.lobby-start')
    await wait(1500 * SLOW)
    await page.tap('.emote-dial-toggle')
    await wait(400 * SLOW)
    const items = await page.$$('.emote-dial-item')
    assert(items.length === 7, `감정 표현이 ${items.length}개`)
    await items[4].tap()
    await wait(500 * SLOW)
    const bubble = await page.$eval('.emote-bubble', (b) => b.textContent).catch(() => '')
    assert(bubble.includes('정상이다'), `말풍선이 「${bubble}」`)
    assert(!(await page.$('.emote-dial-menu')), '고른 뒤에도 메뉴가 열려 있다')
    assert(!errors.length, errors.join(' | '))
  } finally {
    await snapOnFail(page, 'phone-emote')
    await ctx.close()
  }
})

test('삼성 인터넷처럼 hover 를 알리는 폰에서도 컴퓨터용 패널이 숨는다', async () => {
  // 크롬을 마우스 올리기 가능, 굵은 포인터인 기기로 띄운다
  const b = await launch(['--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=2,availablePointerTypes=2'])
  const { ctx, page, errors } = await open(b, PREVIEW + '/', { width: 412, height: 915, deviceScaleFactor: 2 })
  try {
    await page.click('.lobby-start')
    await wait(1500 * SLOW)
    const shown = (sel) => page.$eval(sel, (e) => getComputedStyle(e).display !== 'none').catch(() => false)
    assert(!(await shown('.together')), '같이하기 패널이 보인다')
    assert(await shown('.walk-button'), '걷기 버튼이 없다')
    assert(!errors.length, errors.join(' | '))
  } finally {
    await snapOnFail(page, 'samsung-like')
    await ctx.close()
    await b.close()
  }
})

test('정상에 닿으면 기념사진이 만들어지고 창을 닫고 둘러본다', async () => {
  const total = courses['bukhansan-baegundae'].length
  const { ctx, page, errors } = await open(browser, `${DEV}/?course=bukhansan-baegundae&d=${total}&photo`, DESKTOP)
  try {
    await page.waitForFunction(() => document.querySelector('.photo-modal img'), { timeout: LOAD_MS })
    const size = await page.$eval('.photo-modal img', (i) => [i.naturalWidth, i.naturalHeight])
    assert(size[0] > 0 && size[1] > 0, '기념사진이 비어 있다')
    // 사진 창을 닫으면 다시 오르지 않고 정상을 걸어 다닌다. 완등 기록은 한 번만 남는다
    await page.evaluate(() => [...document.querySelectorAll('.photo-modal .btn')].find((b) => b.textContent.includes('둘러보기')).click())
    await page.waitForSelector('.summit-panel')
    await page.keyboard.down('ArrowDown')
    const walked = await page
      .waitForFunction(() => document.querySelector('.summit-panel .progress-next-dist'), { timeout: 30000 * SLOW })
      .then(() => true)
      .catch(() => false)
    await page.keyboard.up('ArrowDown')
    assert(walked, '사진 창을 닫은 뒤 걷지 못했다')
    const climbs = await page.evaluate(() => JSON.parse(localStorage.getItem('hiking-metaverse:climbs')).length)
    assert(climbs === 1, `완등 기록이 ${climbs}개 남았다`)
    await page.evaluate(() => [...document.querySelectorAll('.summit-panel .btn')].find((b) => b.textContent.includes('완등 기록')).click())
    await page.waitForSelector('.summit-modal .next-course', { timeout: 10000 * SLOW })
    assert(!errors.length, errors.join(' | '))
  } finally {
    await snapOnFail(page, 'summit-photo')
    await ctx.close()
  }
})

// E2E_ONLY=걷기 처럼 주면 이름에 그 글이 든 시험만 돈다
if (process.env.E2E_ONLY) tests.splice(0, tests.length, ...tests.filter((t) => t.name.includes(process.env.E2E_ONLY)))

// E2E_SHARD=2/6 이면 시험을 여섯 묶음으로 나눈 것 가운데 두 번째만 돈다 (CI 가 여러 대로 나눠 돌릴 때)
if (process.env.E2E_SHARD) {
  const [part, parts] = process.env.E2E_SHARD.split('/').map(Number)
  if (!(part >= 1 && part <= parts)) throw new Error(`E2E_SHARD 가 잘못됐다: ${process.env.E2E_SHARD}`)
  tests.splice(0, tests.length, ...tests.filter((_, i) => i % parts === part - 1))
}

const failed = new Set()
let current = ''
async function snapOnFail(page, name) {
  if (!failed.has(current)) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) }).catch(() => {})
}

const preview = serve(['preview', '--port', '4173'], PREVIEW)
const dev = serve(['--port', '5173'], DEV)
let fails = 0
try {
  await Promise.all([preview.ready, dev.ready])
  browser = await launch()
  for (const t of tests) {
    current = t.name
    const t0 = Date.now()
    try {
      // 실패하면 finally 의 화면 저장이 먼저 표시를 봐야 해서, 실패를 미리 표시해 두고 성공하면 지운다
      failed.add(t.name)
      await t.fn()
      failed.delete(t.name)
      console.log(`✓ ${t.name} (${((Date.now() - t0) / 1000).toFixed(0)}초)`)
    } catch (e) {
      fails++
      console.log(`✗ ${t.name} (${((Date.now() - t0) / 1000).toFixed(0)}초)\n    ${e.message}`)
    }
  }
} finally {
  await browser?.close()
  preview.child.kill()
  dev.child.kill()
}
console.log(fails ? `\n화면 시험 ${fails}개 실패` : '\n화면 시험 모두 통과')
process.exit(fails ? 1 : 0)
