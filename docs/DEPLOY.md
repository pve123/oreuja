# 오르자 배포 안내

화면은 Vercel 에, 같이하기 서버는 Railway 에 올린다. main 에 올라가면 Vercel 이 화면을 다시 배포하고, Railway 는 서버 파일이 바뀌었을 때만 다시 배포한다.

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
| `{"ok":true,"version":…,"players":…}` | 정상. `version` 은 지금 도는 커밋 번호 앞 7자리 |
| 웹사이트 HTML | `RAILPACK_NO_SPA` 가 빠졌다 |
| 404 `Application not found` | 서비스가 멈췄다. 체험 기간이 끝났거나 무료 사용량을 다 썼을 때 이렇게 된다 |

서버 파일이 바뀐 PR 을 병합했는데 `version` 이 그대로면 자동 배포가 멈춘 것이다. 서비스 Settings 의 Source 에 「Auto deploy unavailable」이 보이면 GitHub 의 `pve123` 계정에 Railway App 이 설치돼 있고 `oreuja` 저장소를 볼 수 있는지 확인한다. 급하면 대시보드에서 `Cmd+K` 를 눌러 「Deploy Latest Commit」으로 올린다. 배포 항목의 「Redeploy」는 그 항목의 옛 커밋을 다시 띄운다.

Free 플랜에서는 이렇게 동작한다.

- 매달 주어지는 무료 사용량 안에서 돌고 다 쓰면 다음 결제 주기까지 서버가 멈춘다. 그동안 사이트는 혼자 오르기로 동작한다.
- 5~10분 동안 내보내는 통신이 없으면 서버가 잠들고 다음 접속 때 깬다. 아무도 없다가 첫 사람이 들어오면 같이하기 연결이 몇 초 늦을 수 있다.
- 플랜은 Plans 페이지(https://railway.com/workspace/plans)에서 바꾼다. 바꾼 뒤에는 서비스를 다시 배포해야 뜬다.
