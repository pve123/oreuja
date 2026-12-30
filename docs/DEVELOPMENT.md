# 오르자 개발 안내

오르자를 고치는 사람이 보는 문서다. 서비스 소개와 오르는 방법은 [README](../README.md)에 있다. 직접 띄우는 방법은 [배포 안내](DEPLOY.md)에, 산과 지형을 더하는 방법은 [데이터 안내](DATA.md)에 적었다.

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
| `Esc` | 베이스캠프 다시 열기. 정상에서는 완등 창이나 사진 창 닫기 |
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
| 화면 시험 | `npm run build && npm run test:e2e` | 헤드리스 크롬으로 걷기, 소리, 코스 바꾸기, 도장판, 폰 쉬운 조작, 감정 표현, 정상 기념사진과 둘러보기를 눌러 본다 |

화면 시험은 설치된 크롬을 쓰고 위치는 `CHROME_PATH` 로 바꾼다. GitHub 시험 컴퓨터는 3D 를 CPU(SwiftShader)로 그려서 시험 하나에 1~2분 걸린다. 그래서 여섯 대가 `E2E_SHARD=1/6` 부터 `6/6` 까지 시험을 나눠 동시에 돌린다. 맥에서 같은 조건으로 보려면 `E2E_GL=swiftshader` 를 붙인다. `E2E_ONLY=걷기` 처럼 주면 이름에 그 글이 든 시험만 돈다. 실패하면 `tests/screenshots` 에 화면을 남긴다.

코스 점검은 OSM 원본 없이 도는 규칙만 쓴다. 이름과 다른 길로 가는 코스는 잡지 못하니 코스를 새로 만들 때는 OSM 원본으로 정식 등산로 비율을 따로 본다.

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
| `src/scene/` | 3D 장면. `World.tsx` 가 매 프레임 할 일을 차례로 부른다. 지형, 숲, 등산로, 캐릭터가 여기 있다 |
| `src/scene/seasons.ts` | 꽃과 단풍, 쌓인 눈. 모든 `MeshStandardMaterial` 의 셰이더에 한 번 넣는다. 계절을 타면 안 되는 재질은 `defines` 에 `NO_SEASON` 을 준다 |
| `src/scene/fog.ts` | 안개와 구름층. three 의 안개 셰이더에 높이가 있는 구름을 더한다. 날씨는 `src/lib/weather.ts` 가 날짜로 정한다 |
| `src/scene/player/` | 내 캐릭터. 조작 읽기(`steering.ts`), 이동(`movement.ts`), 발걸음(`footsteps.ts`), 몸과 충돌(`body.ts`) |
| `src/scene/camera/` | 카메라. 따라가기(`rig.ts`), 손가락과 휠(`gestures.ts`), 기념사진(`photo-shot.ts`) |
| `src/scene/landmarks/` | 이정표 모형. 절, 성문, 이름난 바위, 폭포가 한 파일씩이고 `Landmarks.tsx` 가 골라 세운다 |
| `src/ui/` | 화면 패널. 베이스캠프(`Lobby.tsx`), 걷는 동안의 화면(`Hud.tsx`), 정상 도착 창(`SummitModal.tsx`), 같이하기, 미니맵, 터치 조작 |
| `src/styles/` | 화면 모양. `index.css` 가 정한 순서로 읽는다 |
| `src/lib/` | 계산과 데이터. 산과 코스 불러오기, 같이하기 연결(`net.ts`), 해 위치, 위성사진, 소리(`sound/`), 기념사진 |
| `server/` | 같이하기 서버 |
| `src/lib/stats.ts` | 방문 통계. 운영 주소에서만 화면 이름으로 센다. 세는 것을 바꾸면 `public/privacy.html` 도 고친다 |
| `scripts/` | 지형, 등산로, 모델 데이터를 만드는 스크립트. 산과 코스 목록은 `mountains.mjs` 다 |
| `tests/` | 코스 점검, 서버 시험, 화면 시험 |
| `public/data/<산 id>/` | 산마다 만든 지형과 코스 |

파일마다 하는 일은 각 파일의 주석에 적었다.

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

`GET /health` 는 `{ ok, version, players }` 를 돌려준다. `version` 은 지금 도는 커밋 번호 앞 7자리이고 내 컴퓨터에서는 `dev` 다.

| 서버 환경변수 | 뜻 |
|---|---|
| `PORT` | 듣는 포트. 기본 5200 |
| `ALLOWED_ORIGINS` | 접속을 받을 페이지 주소. 쉼표로 여럿 적고 기본은 `https://www.oreuja.com,https://oreuja.com` 이다 |
| `TRUST_PROXY` | `1` 이면 `X-Forwarded-For` 첫 주소를 접속한 사람 IP 로 본다. 호스팅 프록시 뒤에서는 반드시 켠다. 안 켜면 모두가 프록시 IP 하나로 보여 전체가 여섯 명으로 막힌다. 프록시 없이 켜면 누구나 머리글을 꾸며 IP 제한을 피한다 |

친구 부르기 링크는 `https://www.oreuja.com/?c=<코스 id>` 다. 읽자마자 주소에서 `?c=` 를 지운다(`src/lib/invite.ts`). 도전장 링크는 여기에 완등 시간(초)을 `&t=75` 처럼 더한다. 기록은 링크에만 있고 서버에 남지 않는다(`src/lib/challenge.ts`). 달리기로도 낼 수 없는 기록은 버린다.

## 위성사진 (선택)

```bash
cp .env.example .env.local   # VITE_VWORLD_KEY=... 를 채운다
```

브이월드 인증키를 넣으면 지형에 항공사진을 입힌다. 인증키가 없거나 받은 타일의 20% 넘게 실패하면 고도와 경사로 칠한 색을 쓴다. Vite 는 서버를 켤 때 `.env.local` 을 읽으니 바꾼 뒤에는 `npm run dev` 를 다시 실행한다.

인증키는 [브이월드](https://www.vworld.kr)의 「인증키 발급」에서 받는다. 활용 API 는 WMTS/TMS API 와 배경지도 API 를 고르고 서비스 URL 에 쓸 주소를 넣는다. 빌드 결과에 들어가는 공개 키지만 등록한 주소에서만 통한다. 운영 주소와 개발 주소(`http://localhost:5173`)를 한 키에 넣지 못하면 키를 둘 받아 `.env.local` 과 Vercel 에 따로 넣는다. PR 미리보기 주소는 등록하지 않아서 위성사진 없이 나온다.

타일은 화면을 열 때마다 받아 이어 붙이고 저장하지 않는다. 나무와 바위는 사진을 5초까지만 기다렸다가 심는다(`src/lib/photo-map.ts` 의 `PHOTO_WAIT_MS`). 그 뒤에 온 사진은 땅에만 입힌다. 위성사진을 쓰면 화면 오른쪽 아래에 브이월드 출처를 표시한다.

## 스마트폰

「홈 화면에 추가」로 설치하면 주소창 없이 열린다. 설정은 `public/manifest.webmanifest` 와 `index.html` 의 apple 메타에 있고 아이콘 원본은 `public/favicon.svg` 다. 화면은 노치와 홈바까지 쓰고 고정 패널은 `env(safe-area-inset-*)` 만큼 비킨다.

터치 조작은 `src/ui/TouchControls.tsx` 와 `src/scene/player/steering.ts` 에 있다. 걷는 동안에는 Screen Wake Lock API 로 화면이 꺼지지 않게 한다(`src/lib/wakeLock.ts`).

터치 기기는 그림자 지도를 절반으로 줄이고 앰비언트 오클루전과 멀티샘플링을 끈다. 화소 배율은 폰 1.5배, 컴퓨터 2배에서 시작한다. 25ms 넘게 걸린 장이 1.5초 동안 4%를 넘으면 한 단계(0.25) 내린다(`src/scene/AdaptiveQuality.tsx`). 초당 평균이 55장이어도 몇 장씩 늦으면 버벅여 보여서 평균 대신 늦은 장의 비율을 본다.
