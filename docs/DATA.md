# 오르자 데이터 안내

산과 코스, 지형, 건물, 캐릭터 모델을 만드는 방법과 출처다.

## 지형과 등산로 데이터

```bash
npm run data                 # 모든 산
npm run data -- dobongsan    # 그 산만
```

원본 다운로드는 `scripts/raw/` 에 캐시하고 git 에는 올리지 않는다. 산과 코스는 `scripts/mountains.mjs` 에 적는다. 산을 더하면 `src/lib/stamp-art.ts` 에 그 산의 도장 그림도 그린다. 그림이 없으면 봉우리 두 개짜리 기본 도장이 나온다. 이번 주의 산은 산 목록 차례로 정하므로 산을 더하면 그 주의 산이 바뀔 수 있다. 이미 받은 한정 도장은 그대로 남는다. 산이나 코스를 더하면 README 의 「오를 수 있는 산」 표와 산·코스 수도 고친다. 빠뜨리면 코스 점검이 실패한다.

길을 찾고 다듬는 코드는 `scripts/trails.mjs`, 좌표 계산과 높이 타일은 `scripts/geo.mjs`, OpenStreetMap 자료를 받는 코드는 `scripts/osm.mjs` 에 있다.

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
- 북악산 남서자락 코스는 2026년 10월 17일에 열린 길이라 가장 짧은 길로는 나오지 않는다. 돌고래쉼터에서 만세동방을 거쳐 1·21 사태 소나무까지 `via` 로 잇는다. 이 길의 458계단은 OSM 에 `access=unknown` 으로 올라 있지만 개방 기사에 나온 구간과 자리가 같아 쓴다. 청와대 뒤쪽 길은 지금 열려 있는지 확인하지 못해 코스를 내지 않는다. 말바위와 촛대바위 이정표는 `maxOffset` 을 60m 로 늘렸다.
- 북한산성 계곡길 일부는 OSM 에 차도(`residential`)로 올라 있어서 작은 차도도 함께 받는다.

## 정밀 지형 (선택)

국토지리정보원 1:5,000 수치지형도의 등고선과 표고점으로 7.5m 간격 지형을 만든다. 산 목록에 도엽을 적지 않은 산은 AWS Terrain Tiles(30m 원본)만 쓴다.

1. 국토정보플랫폼(map.ngii.go.kr) 자료실의 지도자료, 수치지도 탭에서 1:5,000 수치지형도를 DXF 로 신청해 받는다.
2. 받은 DXF 를 `scripts/raw/ngii/` 에 복사한다. 파일 이름에 도엽 번호만 들어 있으면 된다.
3. `npm run data` 를 실행한다.

`scripts/raw/` 는 git 에 올라가지 않아서 DXF 는 이 컴퓨터에만 있다. 산 목록에 적힌 도엽의 DXF 가 하나라도 없으면 스크립트가 멈춘다. 없는 채로 만들면 커밋해 둔 정밀 지형이 30m 지형으로 덮이기 때문이다. 30m 지형으로 만들어도 되면 `npm run data -- <산 id> --without-dxf` 로 실행한다.

산마다 쓰는 도엽 번호는 `scripts/mountains.mjs` 의 `sheets` 에 있다. 수락산과 도봉산의 지형 범위 밖 건물에 쓰는 도엽은 `scripts/city-buildings.mjs` 의 `CITIES` 에 있다.

스크립트(`scripts/contour-dem.mjs`)는 GDAL 없이 동작한다. DXF 에서 주곡선(`F0017111`), 계곡선(`F0017114`), 표고점(`F0027217`) 레이어를 읽고 좌표계 EPSG:5186 을 위경도로 바꾼다. 등고선이 지나는 칸에 높이를 찍고 나머지는 라플라스 보간으로 채운다. 도엽 밖은 30m 원본을 높이 기준 차이(지금 1.0m)만큼 올려 쓴다.

수치지형도를 신청할 때 사용 목적은 「교육, 학습, 연구」로 했다. 레포를 공개하거나 서비스로 운영하려면 국토지리정보원 이용 조건을 다시 확인한다.

## 둘레 시가지 건물

산 목록에 `buildings: true` 를 주면 `scripts/buildings.mjs` 가 `public/data/<산 id>/buildings.bin` 을 만들고, 앱은 `terrain.json` 의 `buildings` 를 보고 이 파일을 받는다. 지금은 인왕산과 불암산, 관악산, 아차산, 사패산, 북악산이 쓴다. 북한산과 청계산은 지형 범위가 거의 산뿐이라 켜도 정상에서 건물이 보이지 않아 껐다. 수락산과 도봉산은 아래의 `npm run data:city` 로 지형 범위 밖까지 건물을 세운다.

- 윤곽은 정밀 지형에 쓰는 수치지형도 DXF 의 건물 레이어(`B0014…`)에서 읽는다. 30㎡ 미만은 빼고 굴곡은 1.2m 안에서 줄인다.
- 수치지형도에는 층수가 없다. OpenStreetMap 에 층수(`building:levels`)나 높이가 적힌 건물은 그 값을 쓰고, 나머지는 레이어와 바닥 넓이로 어림한 층수를 건물마다 ±20% 흔든다. 레이어의 뜻은 도엽의 넓이 분포로 짐작한 것이다.
- 화면(`src/scene/Buildings.tsx`)에서는 색만 칠한 상자로 세운다. 해 질 무렵부터 창에 불이 켜지는데, 창은 도형이 아니라 셰이더가 벽에 그린다. 켜진 창의 비율은 `LIT_WINDOWS` 에서 바꾼다. 지붕에는 위성사진 색을 섞고, 등산로 9m 안의 건물은 세우지 않는다. 그림자는 드리우지 않는다. 걸어서 닿을 만큼 가까운 건물은 `src/scene/Colliders.tsx` 가 충돌체를 만들어 캐릭터와 카메라를 막는다.
- 산 목록에 `palace` 를 주면 담장 안의 건물을 기와지붕 전각으로 바꾼다. 지금은 인왕산과 북악산이 경복궁에 쓴다. 담장과 큰 전각의 자리는 OpenStreetMap 에서 읽었고 높이는 어림한 값이다. 바닥이 1,700㎡ 보다 넓은 건물은 박물관 같은 현대 건물로 보고 3층 상자로 세운다. 전각 모양은 `src/scene/hanok.ts` 에서 만든다.
- 인왕산에서는 지형 범위 밖에 있는 남산과 남산서울타워를 `src/scene/NamsanTower.tsx` 가 따로 세운다. 타워는 4.6km 떨어져 있어 폰에서도 알아보도록 실제보다 1.5배 키웠고(`TOWER_SCALE`) 남산의 능선은 어림한 모양이다. 정상 기념사진은 경복궁과 타워가 함께 들어오는 쪽을 본다(`src/lib/summit.ts` 의 `VIEW_TARGETS`).

### 지형 범위 밖의 건물

수락산과 도봉산은 시가지가 지형 범위 밖에 있어서 `npm run data:city`(`scripts/city-buildings.mjs`)로 건물만 따로 만든다. 지형과 코스 파일은 그대로 두고 `buildings.bin` 을 쓴 뒤 `terrain.json` 에 `buildings` 와 건물을 세운 범위 `city` 를 더한다.

- 두 산의 데이터를 `npm run data` 로 다시 만들면 이 값이 지워지므로 `npm run data:city` 도 다시 실행한다. `npm run data:far` 를 실행한 뒤에도 마찬가지다.
- 범위와 도엽은 스크립트의 `CITIES` 에 적는다.
- 지형 범위 밖에서는 아파트와 고층 건물을 모두 세우고, 바닥이 200㎡ 보다 좁은 주택과 상가는 뺀다. 정상에서 구분되지 않는데 파일만 두 배 넘게 커진다.
- 지형 범위 밖의 건물은 먼 서울 땅(`seoul-far.bin`) 위에 세운다. `city` 안에는 먼 서울의 어림한 건물을 세우지 않는다.
- 층수는 `npm run data` 가 받아 둔 `scripts/raw/osm-levels-*.json` 에서 읽는다. 이 자료에 없는 건물은 층수를 어림한다.

## 먼 서울 풍경

산 목록에 `far: true` 를 주면 지형 범위 밖으로 서울이 펼쳐진다(`src/scene/FarSkyline.tsx`). 관악산과 청계산, 불암산, 수락산, 도봉산, 아차산, 사패산, 북악산이 쓴다.

- 땅은 AWS Terrain Tiles 를 160m 간격으로 옮긴 `public/data/seoul-far.bin` 이고 `npm run data:far` 로 만든다. 여러 산이 같은 파일을 쓴다.
- `ridge: true` 를 함께 주면 북한산 능선을 정밀하게 얹는다. 160m 간격으로는 백운대와 인수봉이 깎여서, 북한산 정밀 지형을 30m 간격으로 줄인 `public/data/bukhansan-far.bin` 을 쓴다. 북한산 지형을 다시 만들면 `npm run data:far` 도 다시 실행한다. 불암산과 수락산, 도봉산, 사패산, 북악산이 쓴다.
- 한강은 대략 그린 물길이고 건물 11,000채는 낮고 평평한 땅에 흩뿌린 것이라 실제 자리와 높이가 아니다.
- 롯데월드타워와 63빌딩, 남산서울타워는 실제 자리에 세우고 알아보기 쉽게 1.5배에서 2배로 키웠다. 배율은 `LANDMARK_SCALE` 과 `SEOUL_TOWER_SCALE` 에서 바꾼다.
- 장면 안개는 6km 에서 끝까지 짙어지고 `ridge` 가 있는 산에서는 12km 까지 늦춘다. 더 먼 것을 그리는 재질에는 `src/scene/fog.ts` 의 `fogAs` 로 안개를 줄인다.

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

## 소리

새와 물, 풀벌레, 발소리는 CC0 녹음을 다듬어 쓴다. 바람은 스크립트가 만든다. 야외 바람 녹음에는 지나가는 사람 목소리가 섞이기 쉽다. 종과 풍경, 소쩍새, 점프, 배경음악은 파일 없이 `src/lib/sound/` 에서 만든다. 녹음을 다시 준비하려면 아래 표의 파일을 한 폴더에 모아 압축을 풀고 스크립트를 돌린다.

```bash
node scripts/prepare-sounds.mjs "<받은 파일을 모은 폴더>"
```

| 소리 | 받는 곳 (OpenGameArt) | 파일 |
|---|---|---|
| 새 | https://opengameart.org/content/ambient-bird-sounds | `birds-isaiah658.ogg` |
| 물 | https://opengameart.org/content/park-ambiences | `park_ambience_river.wav` |
| 풀벌레 | https://opengameart.org/content/crickets-ambient-noise-loopable | `crickets_1.mp3` |
| 낙엽 | https://opengameart.org/content/20-rustles-dry-leaves | `qubodup-rustle.7z` |
| 자갈과 돌 | https://opengameart.org/content/different-steps-on-wood-stone-leaves-gravel-and-mud | `[kdd]DifferentSteps_0.zip` |

물소리는 이름에 폭포나 계곡, 약수, 샘이 든 이정표 가까이에서, 풍경 소리는 절 가까이에서 난다.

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
| 자연 소리와 발소리 | OpenGameArt 의 녹음 다섯 묶음 | CC0 1.0. 출처 표시 의무는 없다. 받는 곳은 [소리](#소리)에 적었다. `public/sounds/` |
