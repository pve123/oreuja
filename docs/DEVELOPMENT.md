# 오르자 개발 안내

오르자를 고치거나 직접 띄우는 사람이 보는 문서다. 서비스 소개와 오르는 방법은 [README](../README.md)에 있다.

## 실행

```bash
npm install
npm run dev      # http://localhost:5173
```

개발 모드에서는 주소에 값을 붙여 원하는 지점부터 본다.

| 주소에 붙이는 값 | 동작 |
|---|---|
| `?course=bukhansan-sanseong` | 베이스캠프를 건너뛰고 그 코스로 간다. 다른 산이면 `?mountain=dobongsan` 도 붙인다 |
| `?d=1700` | 출발점에서 1700m 떨어진 곳에서 시작한다 |
| `?d=99999&photo` | 코스 길이보다 큰 값을 주면 정상에서 시작해 기념사진까지 찍는다 |
| `?time=05:40`, `?time=12-21T17:30` | 그 시각의 하늘로 고정한다 |

## 조작

조작 방식은 베이스캠프에서 고르고 브라우저에 기억한다. 폰은 쉬운 조작이, 컴퓨터는 자유 조작이 기본이다.

| 입력 | 동작 |
|---|---|
| `↑`, `↓` | 앞으로 걷기와 뒤로 물러나기. 등산로에서 12m를 넘으면 느려지고 20m에서 막힌다 |
| `←`, `→` | 몸 돌리기 |
| `Shift`, `Space` | 빨리 걷기와 점프 |
| 마우스 끌기, 휠 | 둘러보기와 확대·축소(4~15m) |
| `Esc` | 베이스캠프 다시 열기 |
| `1`~`7` | 감정 표현. 같은 코스 사람들 화면에 3초 동안 뜬다 |
| 「걷기」 버튼 | 쉬운 조작. 등산로 5m 앞을 보며 저절로 걷고 다시 누르면 멈춘다 |
| 왼쪽 아래 조이스틱 | 자유 조작의 터치 화면. 엄지를 댄 자리에 생기고 끝까지 밀면 뛴다 |
| 오른쪽 빈 곳 끌기, 두 손가락 벌리기 | 터치 화면의 둘러보기와 확대·축소 |

## 시험

PR 과 main 에 올라가면 GitHub Actions(`.github/workflows/ci.yml`)가 시험을 돌린다.

| 시험 | 명령 | 하는 일 |
|---|---|---|
| 린트와 빌드 | `npm run lint`, `npm run build` | 코드 검사와 타입 검사 |
| 코스 점검 | `npm run test:courses` | 코스 파일의 출발 방향, 되짚어 오는 길, 큰 내리막, 이정표 순서, 도착점 높이를 본다. README 코스 표가 데이터와 같은지도 본다 |
| 서버 시험 | `npm run test:server` | 빈 포트에 같이하기 서버를 띄워 접속 제한을 시험한다 |
| 화면 시험 | `npm run build && npm run test:e2e` | 헤드리스 크롬으로 걷기, 코스 바꾸기, 폰 쉬운 조작, 감정 표현, 정상 기념사진을 눌러 본다 |

화면 시험은 설치된 크롬을 쓰고 위치는 `CHROME_PATH` 로 바꾼다. GitHub 시험 컴퓨터는 3D 를 CPU(SwiftShader)로 그려서 시험 하나에 1~2분 걸린다. 그래서 여섯 대가 `E2E_SHARD=1/6` 부터 `6/6` 까지 시험을 나눠 동시에 돌린다. 맥에서 같은 조건으로 보려면 `E2E_GL=swiftshader` 를 붙인다. `E2E_ONLY=걷기` 처럼 주면 이름에 그 글이 든 시험만 돈다. 실패하면 `tests/screenshots` 에 화면을 남긴다.

코스 점검은 OSM 원본 없이 도는 규칙만 쓴다. 이름과 다른 길로 가는 코스는 잡지 못하니 코스를 새로 만들 때는 OSM 원본으로 정식 등산로 비율을 따로 본다.

## 같이하기 서버

```bash
npm run server   # 같이하기 서버 (ws://localhost:5200)
npm run dev      # 다른 터미널에서. 개발 서버가 /ws 를 같이하기 서버로 넘겨준다
```

같은 PC에서는 브라우저 창을 여러 개 열어 확인한다. 같은 와이파이의 다른 기기로 보려면 `npm run dev -- --host` 로 켠다. 개발 중에 운영 서버로 붙으려면 `.env.local` 의 `VITE_MULTIPLAYER_URL` 에 운영 `wss://` 주소를 넣는다.

서버(`server/index.mjs`)는 닉네임, 아바타, 코스, 위치, 보는 방향, 점프 높이, 지금 하는 일, 감정 표현만 주고받고 아무것도 저장하지 않는다. 로그인이 없어서 닉네임은 누구나 아무렇게나 정할 수 있다. 서버에 붙으면 늘 같이 오르고, 배포본은 `VITE_MULTIPLAYER_URL` 이 비어 있으면 붙어 보지 않는다. 연결이 끊기면 5초 뒤 다시 붙는다.

밖에 올릴 때를 위해 다음을 막는다.

| 막는 것 | 기준 |
|---|---|
| 메시지 | 512바이트, 초당 30개. 받은 값은 범위를 잘라 쓴다 |
| 접속 수 | 전체 50명, 같은 IP 여섯. localhost 는 뺀다 |
| 접속 출처 | Origin 이 `ALLOWED_ORIGINS`, Vercel 미리보기 주소, localhost 일 때만 받는다 |
| 같은 브라우저 | `?cid=…` 로 알아보고 마지막 창 하나만 남긴다. 이전 창은 닫힘 코드 4001 로 끊는다 |
| 끊긴 연결 | 15초마다 ping 을 보내 답이 없으면 끊는다 |

`GET /health` 는 `{ ok, players }` 를 돌려준다.

| 서버 환경변수 | 뜻 |
|---|---|
| `PORT` | 듣는 포트. 기본 5200 |
| `ALLOWED_ORIGINS` | 접속을 받을 페이지 주소. 쉼표로 여럿 적고 기본은 `https://www.oreuja.com,https://oreuja.com` 이다 |
| `TRUST_PROXY` | `1` 이면 `X-Forwarded-For` 첫 주소를 접속한 사람 IP 로 본다. 호스팅 프록시 뒤에서는 반드시 켠다. 안 켜면 모두가 프록시 IP 하나로 보여 전체가 여섯 명으로 막힌다. 프록시 없이 켜면 누구나 머리글을 꾸며 IP 제한을 피한다 |

친구 부르기 링크는 `https://www.oreuja.com/?c=<코스 id>` 다. 읽자마자 주소에서 `?c=` 를 지운다(`src/lib/invite.ts`).

## 같이하기 서버 올리기 (Railway)

운영 서버는 Railway 의 `wss://oreuja-production.up.railway.app` 이다. Railway 가 GitHub `pve123/oreuja` 저장소를 받아 `server/index.mjs` 만 띄운다. 2026년 12월 15일부터 Free 플랜으로 돈다.

설정은 `railway.json` 에 있다. 시작 명령은 `npm run server`, 상태 확인 주소는 `/health` 다. `server/` 와 `package.json`, `package-lock.json`, `railway.json` 이 바뀔 때만 다시 배포해서 화면만 고친 PR 로는 같이하던 사람들 연결이 끊기지 않는다.

대시보드 Variables 에는 두 값을 넣는다.

| 변수 | 값 | 이유 |
|---|---|---|
| `TRUST_PROXY` | `1` | Railway 프록시 뒤에서 IP 제한이 제대로 돌게 한다 |
| `RAILPACK_NO_SPA` | `1` | 없으면 Railway 가 저장소를 Vite 정적 사이트로 알아보고 `dist` 를 띄운다. 그러면 시작 명령이 무시되고 `/health` 에 웹사이트 HTML 이 나온다 |

공개 주소는 Settings 의 Networking 에서 「Generate Domain」으로 만든다. 주소를 바꾸면 Vercel 의 `VITE_MULTIPLAYER_URL` 도 바꾸고 다시 배포한다.

제대로 떴는지는 `https://oreuja-production.up.railway.app/health` 로 본다. GitHub Actions(`.github/workflows/health.yml`)가 3시간마다 사이트와 이 주소를 확인하고 실패하면 GitHub 가 메일로 알린다.

| 응답 | 뜻 |
|---|---|
| `{"ok":true,"players":…}` | 정상 |
| 웹사이트 HTML | `RAILPACK_NO_SPA` 가 빠졌다 |
| 404 `Application not found` | 서비스가 멈췄다. 체험 기간이 끝났거나 무료 사용량을 다 썼을 때 이렇게 된다 |

Free 플랜에서는 이렇게 동작한다.

- 매달 주어지는 무료 사용량 안에서 돌고 다 쓰면 다음 결제 주기까지 서버가 멈춘다. 그동안 사이트는 혼자 오르기로 동작한다.
- 5~10분 동안 내보내는 통신이 없으면 서버가 잠들고 다음 접속 때 깬다. 아무도 없다가 첫 사람이 들어오면 같이하기 연결이 몇 초 늦을 수 있다.
- 플랜은 Plans 페이지(https://railway.com/workspace/plans)에서 바꾼다. 바꾼 뒤에는 서비스를 다시 배포해야 뜬다.

## 위성사진 (선택)

```bash
cp .env.example .env.local   # VITE_VWORLD_KEY=... 를 채운다
```

브이월드 인증키를 넣으면 지형에 항공사진을 입힌다. 인증키가 없거나 받은 타일의 20% 넘게 실패하면 고도와 경사로 칠한 색을 쓴다. Vite 는 서버를 켤 때 `.env.local` 을 읽으니 바꾼 뒤에는 `npm run dev` 를 다시 실행한다.

인증키는 [브이월드](https://www.vworld.kr)의 「인증키 발급」에서 받는다. 활용 API 는 WMTS/TMS API 와 배경지도 API 를 고르고 서비스 URL 에 쓸 주소를 넣는다. 빌드 결과에 들어가는 공개 키지만 등록한 주소에서만 통한다. 운영 주소와 개발 주소(`http://localhost:5173`)를 한 키에 넣지 못하면 키를 둘 받아 `.env.local` 과 Vercel 에 따로 넣는다. PR 미리보기 주소는 등록하지 않아서 위성사진 없이 나온다.

타일은 화면을 열 때마다 받아 이어 붙이고 저장하지 않는다. 나무와 바위는 사진을 5초까지만 기다렸다가 심는다(`src/lib/photo-map.ts` 의 `PHOTO_WAIT_MS`). 그 뒤에 온 사진은 땅에만 입힌다. 위성사진을 쓰면 화면 오른쪽 아래에 브이월드 출처를 표시한다.

## Vercel 에 올리기

Vercel 은 정적 파일만 올려서 같이하기 서버는 Railway 에 따로 둔다.

1. Vercel 대시보드에서 「Add New Project」를 누르고 `pve123/oreuja` 저장소를 고른다. 빌드 설정은 `vercel.json` 이 알려 주니 그대로 둔다.
2. Environment Variables 에 아래 값을 넣는다.
3. 「Deploy」를 누른다. 이후에는 main 에 올라갈 때마다 다시 배포하고 PR 브랜치는 미리보기 주소를 받는다.

| 변수 | 값 | 넣는 곳 |
|---|---|---|
| `VITE_VWORLD_KEY` | 운영 주소를 등록한 브이월드 인증키 | Production |
| `SITE_URL` | `https://www.oreuja.com` | Production |
| `VITE_MULTIPLAYER_URL` | `wss://oreuja-production.up.railway.app` | Production 과 Preview |

셋 다 브라우저 코드에 들어가는 공개 값이다. 환경변수는 빌드할 때 들어가므로 바꾼 뒤에는 꼭 다시 배포한다.

카카오톡이나 슬랙에 링크를 붙였을 때 보이는 그림은 `public/og-image.jpg`(1200x630)다. og:image 는 절대 주소여야 해서 빌드할 때 `vite.config.ts` 의 `socialMeta` 가 `SITE_URL` 로 넣는다. 미리보기가 뜨려면 Vercel 의 Deployment Protection 에서 Vercel Authentication 을 꺼야 한다. 켜져 있으면 모든 주소가 로그인 화면으로 넘어간다.

## 스마트폰

「홈 화면에 추가」로 설치하면 주소창 없이 열린다. 설정은 `public/manifest.webmanifest` 와 `index.html` 의 apple 메타에 있고 아이콘 원본은 `public/favicon.svg` 다. 화면은 노치와 홈바까지 쓰고 고정 패널은 `env(safe-area-inset-*)` 만큼 비킨다.

터치 조작은 `src/ui/TouchControls.tsx` 와 `src/scene/World.tsx` 에 있다. 걷는 동안에는 Screen Wake Lock API 로 화면이 꺼지지 않게 한다(`src/lib/wakeLock.ts`).

터치 기기는 그림자 지도를 절반으로 줄이고 앰비언트 오클루전과 멀티샘플링을 끈다. 화소 배율은 폰 1.5배, 컴퓨터 2배에서 시작해 초당 프레임이 40 아래로 떨어지면 0.25 씩 내리고 여유가 생기면 다시 올린다(`src/App.tsx`).

## 구성

| 영역 | 사용 기술 |
|---|---|
| 3D | Three.js, React Three Fiber, drei |
| 물리 | Rapier 캐릭터 컨트롤러 |
| 상태 | zustand (`src/lib/store.ts`) |
| 지형 | 국토지리정보원 1:5,000 수치지형도 등고선으로 만든 7.5m 격자. 도엽 밖은 AWS Terrain Tiles(약 30m) |
| 등산로 | OpenStreetMap 데이터로 만든 `courses.json` |
| 기록 | 지금은 `localStorage` 에 저장하고 다음 단계에서 Supabase 로 옮긴다 |

| 폴더 | 들어 있는 것 |
|---|---|
| `src/scene/` | 3D 장면. 이동과 카메라(`World.tsx`), 지형, 숲, 바위, 등산로, 랜드마크, 캐릭터, 같이 오르는 사람 |
| `src/ui/` | 화면 패널. 베이스캠프(`Lobby.tsx`), 코스 정보와 기념사진(`Hud.tsx`), 같이하기, 미니맵, 터치 조작 |
| `src/lib/` | 계산과 데이터. 산과 코스 불러오기, 같이하기 연결(`net.ts`), 해 위치, 위성사진, 소리, 기념사진 |
| `server/` | 같이하기 서버 |
| `scripts/` | 지형, 등산로, 모델 데이터를 만드는 스크립트 |
| `tests/` | 코스 점검, 서버 시험, 화면 시험 |
| `public/data/<산 id>/` | 산마다 만든 지형과 코스 |

파일마다 하는 일은 각 파일의 주석에 적었다.

## 지형과 등산로 데이터

```bash
npm run data                 # 모든 산
npm run data -- dobongsan    # 그 산만
```

원본 다운로드는 `scripts/raw/` 에 캐시하고 git 에는 올리지 않는다. 산과 코스는 `scripts/prepare-data.mjs` 의 `MOUNTAINS` 에 적는다. 산이나 코스를 더하면 README 의 「오를 수 있는 산」 표와 산·코스 수도 고친다. 빠뜨리면 코스 점검이 실패한다.

| 파일 | 내용 |
|---|---|
| `mountains.json` | 산 목록 |
| `<산 id>/terrain.bin` | 높이 값. `terrain.json` 의 `encoding` 이 `uint16` 이면 minHeight~maxHeight 를 0~65535 로 나눠 담는다 |
| `<산 id>/terrain.json` | 격자 크기와 로컬 좌표 범위 |
| `<산 id>/courses.json` | 코스별 등산로 점, 길이, 누적 오르막, 이정표 |

등산로를 찾을 때는 출입금지(`access=no`) 구간과 비법정탐방로, 암벽 구간을 빼고 정식 등산로를 먼저 고른다. 코스마다 아래 값으로 길을 조정한다.

| 값 | 쓰임 |
|---|---|
| `via` | 가장 짧은 길이 대표 코스가 아닐 때 반드시 거쳐 갈 지점을 적는다 |
| `allowAlpine` | 암벽 구간도 쓰되 비용을 3배로 매겨 돌아가는 길보다 훨씬 짧을 때만 지난다 |
| `maxOffset` | 이정표는 등산로에서 40m 안에 있을 때만 쓰는데 이 거리를 늘린다 |

산마다 따로 정한 것이 있다.

- 도봉산은 정상 자운봉(740m)이 암벽 장비가 있어야 올라서 바로 옆 신선대(726m)를 정상으로 삼는다.
- 관악산 사당 코스는 등산로가 시작되는 관음사에서 출발한다. 관악문에서 연주대로 오르는 바위 구간은 OSM 에 암벽으로 올라 있어서 이 코스만 `allowAlpine` 을 쓴다.
- 수락산은 탐방지원센터가 없어서 등산로 입구의 광장과 절을 출발점으로 삼는다. 석림사와 수락폭포, 용굴암, 도솔봉 이정표는 `maxOffset` 을 70m 로 늘렸다.
- 청계산은 가장 높은 망경대(618m)에 군부대가 있어 오르지 못한다. 등산객이 정상으로 삼는 매봉(582m)과 이수봉, 옥녀봉을 도착점으로 둔다.
- 불암산 불암사 코스는 가장 짧은 길이 절을 지나지 않아서 불암사와 석천암을 `via` 로 거친다. 백세문 코스는 능선 봉우리에서 깔딱고개로 62m 내려갔다 올라서 코스 점검의 큰 내리막 한도를 이 코스만 70m 로 둔다.
- 인왕산은 둘레가 모두 시가지라 지형 범위를 동쪽 경복궁까지 넓게 잡고 건물을 세운다(`buildings: true`). 무악재 코스의 인왕약수와 창의문 코스의 숲속쉼터 이정표는 `maxOffset` 을 70m 로 늘렸다.
- 아차산은 능선으로 이어진 용마산까지 함께 담는다. 가장 높은 3보루(296m)는 OSM 에 출입 금지로 올라 있어서 오르지 않고, 등산로가 지나는 4보루(284m)를 도착점으로 둔다. 해맞이 전망대 이정표는 `maxOffset` 을 60m 로 늘렸다.
- 사패산은 정상에서 남쪽으로 보이는 도봉산 자운봉까지 지형 범위에 담는다. 호암사 코스는 절 바로 앞에서 출발하면 첫 방향이 틀어져서 300m 아래에서 출발한다. 석굴암과 성불사 갈림길 이정표는 `maxOffset` 을 늘렸다.
- 북한산성 계곡길 일부는 OSM 에 차도(`residential`)로 올라 있어서 작은 차도도 함께 받는다.

## 둘레 시가지 건물

산 목록에 `buildings: true` 를 주면 `scripts/buildings.mjs` 가 `public/data/<산 id>/buildings.bin` 을 만들고, 앱은 `terrain.json` 의 `buildings` 를 보고 이 파일을 받는다. 지금은 인왕산과 불암산, 관악산, 아차산, 사패산이 쓴다. 북한산과 청계산은 지형 범위가 거의 산뿐이라 켜도 정상에서 건물이 보이지 않아 껐다. 수락산과 도봉산은 아래의 `npm run data:city` 로 지형 범위 밖까지 건물을 세운다.

- 윤곽은 정밀 지형에 쓰는 수치지형도 DXF 의 건물 레이어(`B0014…`)에서 읽는다. 30㎡ 미만은 빼고 굴곡은 1.2m 안에서 줄인다.
- 수치지형도에는 층수가 없다. OpenStreetMap 에 층수(`building:levels`)나 높이가 적힌 건물은 그 값을 쓰고, 나머지는 레이어와 바닥 넓이로 어림한 층수를 건물마다 ±20% 흔든다. 레이어의 뜻은 도엽의 넓이 분포로 짐작한 것이다.
- 화면(`src/scene/Buildings.tsx`)에서는 색만 칠한 상자로 세운다. 해 질 무렵부터 창에 불이 켜지는데, 창은 도형이 아니라 셰이더가 벽에 그린다. 켜진 창의 비율은 `LIT_WINDOWS` 에서 바꾼다. 지붕에는 위성사진 색을 섞고, 등산로 9m 안의 건물은 세우지 않는다. 그림자를 드리우지 않고 부딪히지도 않는다.
- 산 목록에 `palace` 를 주면 담장 안의 건물을 기와지붕 전각으로 바꾼다. 지금은 인왕산의 경복궁만 쓴다. 담장과 큰 전각의 자리는 OpenStreetMap 에서 읽었고 높이는 어림한 값이다. 바닥이 1,700㎡ 보다 넓은 건물은 박물관 같은 현대 건물로 보고 3층 상자로 세운다. 전각 모양은 `src/scene/hanok.ts` 에서 만든다.
- 인왕산에서는 지형 범위 밖에 있는 남산과 남산서울타워를 `src/scene/NamsanTower.tsx` 가 따로 세운다. 타워는 4.6km 떨어져 있어 폰에서도 알아보도록 실제보다 1.5배 키웠고(`TOWER_SCALE`) 남산의 능선은 어림한 모양이다. 정상 기념사진은 경복궁과 타워가 함께 들어오는 쪽을 본다(`src/lib/summit.ts` 의 `VIEW_TARGETS`).

### 지형 범위 밖의 건물

수락산과 도봉산은 시가지가 지형 범위 밖에 있어서 `npm run data:city`(`scripts/city-buildings.mjs`)로 건물만 따로 만든다. 지형과 코스 파일은 그대로 두고 `buildings.bin` 을 쓴 뒤 `terrain.json` 에 `buildings` 와 건물을 세운 범위 `city` 를 더한다.

- 두 산의 데이터를 `npm run data` 로 다시 만들면 이 값이 지워지므로 `npm run data:city` 도 다시 실행한다. `npm run data:far` 를 실행한 뒤에도 마찬가지다.
- 범위와 도엽은 스크립트의 `CITIES` 에 적는다.
- 지형 범위 밖에서는 아파트와 고층 건물을 모두 세우고, 바닥이 200㎡ 보다 좁은 주택과 상가는 뺀다. 정상에서 구분되지 않는데 파일만 두 배 넘게 커진다.
- 지형 범위 밖의 건물은 먼 서울 땅(`seoul-far.bin`) 위에 세운다. `city` 안에는 먼 서울의 어림한 건물을 세우지 않는다.
- 층수는 `npm run data` 가 받아 둔 `scripts/raw/osm-levels-*.json` 에서 읽는다. 이 자료에 없는 건물은 층수를 어림한다.

## 먼 서울 풍경

산 목록에 `far: true` 를 주면 지형 범위 밖으로 서울이 펼쳐진다(`src/scene/FarSkyline.tsx`). 관악산과 청계산, 불암산, 수락산, 도봉산, 아차산, 사패산이 쓴다.

- 땅은 AWS Terrain Tiles 를 160m 간격으로 옮긴 `public/data/seoul-far.bin` 이고 `npm run data:far` 로 만든다. 여러 산이 같은 파일을 쓴다.
- `ridge: true` 를 함께 주면 북한산 능선을 정밀하게 얹는다. 160m 간격으로는 백운대와 인수봉이 깎여서, 북한산 정밀 지형을 30m 간격으로 줄인 `public/data/bukhansan-far.bin` 을 쓴다. 북한산 지형을 다시 만들면 `npm run data:far` 도 다시 실행한다. 불암산과 수락산, 도봉산, 사패산이 쓴다.
- 한강은 대략 그린 물길이고 건물 11,000채는 낮고 평평한 땅에 흩뿌린 것이라 실제 자리와 높이가 아니다.
- 롯데월드타워와 63빌딩, 남산서울타워는 실제 자리에 세우고 알아보기 쉽게 1.5배에서 2배로 키웠다. 배율은 `LANDMARK_SCALE` 과 `SEOUL_TOWER_SCALE` 에서 바꾼다.
- 장면 안개는 6km 에서 끝까지 짙어지고 `ridge` 가 있는 산에서는 12km 까지 늦춘다. 더 먼 것을 그리는 재질에는 `src/scene/fog.ts` 의 `fogAs` 로 안개를 줄인다.

## 정밀 지형 (선택)

국토지리정보원 1:5,000 수치지형도의 등고선과 표고점으로 7.5m 간격 지형을 만든다. 산 목록에 도엽을 적지 않은 산은 AWS Terrain Tiles(30m 원본)만 쓴다.

1. 국토정보플랫폼(map.ngii.go.kr) 자료실의 지도자료, 수치지도 탭에서 1:5,000 수치지형도를 DXF 로 신청해 받는다.
2. 받은 DXF 를 `scripts/raw/ngii/` 에 복사한다. 파일 이름에 도엽 번호만 들어 있으면 된다.
3. `npm run data` 를 실행한다.

`scripts/raw/` 는 git 에 올라가지 않아서 DXF 는 이 컴퓨터에만 있다. 산 목록에 적힌 도엽의 DXF 가 하나라도 없으면 스크립트가 멈춘다. 없는 채로 만들면 커밋해 둔 정밀 지형이 30m 지형으로 덮이기 때문이다. 30m 지형으로 만들어도 되면 `npm run data -- <산 id> --without-dxf` 로 실행한다.

| 산 | 도엽 번호 |
|---|---|
| 북한산 | `37608039`, `37608040`, `37608049`, `37608050` |
| 도봉산 | `37705011`, `37705012`, `37705021`, `37705022`, `37705031`, `37705032`, `37608020`, `37608030`, `37608040` |
| 관악산 | `37612018`, `37612019`, `37612020`, `37612028`, `37612029`, `37612030` |
| 수락산 | `37705013`, `37705014`, `37705023`, `37705024` |
| 청계산 | `37709022`, `37709023`, `37709032`, `37709033` |
| 불암산 | `37705033`, `37705034`, `37705035`, `37705044` |
| 인왕산 | `37608068`, `37608069`, `37608070`, `37608079`, `37608080` |

스크립트(`scripts/contour-dem.mjs`)는 GDAL 없이 동작한다. DXF 에서 주곡선(`F0017111`), 계곡선(`F0017114`), 표고점(`F0027217`) 레이어를 읽고 좌표계 EPSG:5186 을 위경도로 바꾼다. 등고선이 지나는 칸에 높이를 찍고 나머지는 라플라스 보간으로 채운다. 도엽 밖은 30m 원본을 높이 기준 차이(지금 1.0m)만큼 올려 쓴다.

수치지형도를 신청할 때 사용 목적은 「교육, 학습, 연구」로 했다. 레포를 공개하거나 서비스로 운영하려면 국토지리정보원 이용 조건을 다시 확인한다.

## GLB 캐릭터

Kenney Mini Characters 3종과 KayKit Adventurers 3종을 쓴다. 캐릭터를 바꾸거나 더하려면 두 팩을 받아 압축을 풀고 스크립트에 폴더를 넘긴다.

```bash
node scripts/prepare-avatars.mjs ~/Downloads/kenney_mini-characters ~/Downloads/KayKit_Adventurers_2.0_FREE
```

받는 곳은 https://kenney.nl/assets/mini-characters 와 https://kaylousberg.itch.io/kaykit-adventurers 다.

캐릭터를 더할 때는 세 곳에 적는다. 스크립트 위쪽 `KENNEY` 와 `KAYKIT` 목록, `src/lib/avatars.ts` 의 `AVATARS` 와 `AVATAR_MODELS`, 같이하기 서버(`server/index.mjs`)의 `AVATARS` 다. 서버에 빠뜨리면 다른 사람에게 보이지 않는다.

### 모델 압축

캐릭터와 나무 GLB 는 meshopt 로 압축해 넣는다. 모델을 새로 넣거나 `prepare-avatars` 를 다시 돌렸으면 아래처럼 다시 압축한다.

```bash
npx @gltf-transform/cli meshopt public/models/trees/Pine_2.glb public/models/trees/Pine_2.glb
```

Kenney 캐릭터는 압축할 때 텍스처가 GLB 안에 들어가므로 압축한 뒤 `public/models/avatars/kenney/Textures/` 는 지운다. 압축하면 좌표를 정수로 담아서 모양을 월드 좌표로 굽는 곳은 `src/lib/geometry.ts` 의 `bakeGeometry` 를 쓴다.

## 데이터 출처

| 데이터 | 출처 | 비고 |
|---|---|---|
| 등산로 | © OpenStreetMap contributors | ODbL 라이선스라 화면 오른쪽 아래에 출처를 꼭 표시해야 한다 |
| 정밀 지형 | 국토지리정보원 1:5,000 수치지형도 | 등고선과 표고점으로 만든다 |
| 지형 | AWS Terrain Tiles | SRTM 같은 공개 DEM 을 바탕으로 한다 |
| 위성사진 | © 브이월드(국토교통부 공간정보 오픈플랫폼) 영상지도 | 인증키가 있을 때만 쓰고 화면에 출처를 표시한다 |
| 캐릭터 모델 | Kenney Mini Characters, KayKit Adventurers (Kay Lousberg) | CC0 1.0. `public/models/avatars/` |
| 나무 모델 | Quaternius Stylized Nature MegaKit (무료판) | CC0 1.0. 출처 표시 의무는 없지만 화면에 적는다. `public/models/trees/` |
| 바위, 판석, 자갈 모델 | Quaternius Stylized Nature MegaKit (무료판) | CC0 1.0. `node scripts/prepare-nature.mjs "<팩 폴더>"` 로 `public/models/nature/` 에 넣는다 |
