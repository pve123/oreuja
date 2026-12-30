// 산과 코스 목록. 산이나 코스를 더할 때는 이 파일만 고치고 npm run data -- <산 id> 를 돌린다
//
// 산 목록. 산마다 지형 한 장과 그 위의 코스들을 만든다
//  - bbox: 지형으로 만들 영역 (남, 서, 북, 동). 모든 코스가 들어가게 잡는다
//  - park: 산이 속한 국립공원. 출발점 입구 현판에 산 이름과 같이 쓴다
//  - elevation: 산의 가장 높은 봉우리 해발(m). 베이스캠프 산 탭에 적는다
//  - buildings: true 면 둘레 시가지의 건물도 만든다 (scripts/buildings.mjs). sheets 의 DXF 가 있어야 한다
//  - far: true 면 지형 범위 밖으로 먼 서울을 그린다. ridge: true 를 더하면 북한산 능선을 정밀하게 얹는다 (scripts/far-terrain.mjs)
//  - sheets: 정밀 지형에 쓸 1:5,000 수치지형도 도엽 번호. 파일 이름에 이 번호가 든 DXF 를 scripts/raw/ngii/ 에서 찾는다
// 코스 좌표는 OpenStreetMap 의 같은 이름 지점에서 가져왔다
// summit 은 봉우리 노드(osmId)나 좌표(lat, lon) 중 하나로 준다. elevation 이 없으면 지형 높이를 쓴다
// via 는 가장 짧은 길이 대표 코스가 아닐 때 반드시 거쳐 갈 지점들이다
// checkpoints 는 가는 길에 지나는 이정표. 등산로에서 MAX_CHECKPOINT_OFFSET(이정표에 maxOffset 이 있으면 그 값)보다 멀면 빼고 경고한다
const BUKHANSAN_COURSES = [
  // 산을 고른 적 없는 사람에게는 북한산의 첫 코스가 골라진다. 짧고 쉬운 영봉을 맨 앞에 둔다
  {
    id: 'bukhansan-yeongbong',
    mountain: '북한산',
    name: '영봉 코스',
    level: '쉬움',
    start: { name: '백운대탐방지원센터', lat: 37.65815, lon: 126.99129 },
    summit: { name: '영봉', osmId: 5515194647, elevation: 597.1 },
    checkpoints: [
      { name: '하루재', lat: 37.66227, lon: 126.98696, note: '백운대와 영봉으로 길이 갈리는 고개' },
    ],
  },
  {
    id: 'bukhansan-baegundae',
    mountain: '북한산',
    name: '백운대 코스',
    level: '보통',
    start: { name: '백운대탐방지원센터', lat: 37.65815, lon: 126.99129 },
    summit: { name: '백운대', osmId: 5515194671, elevation: 835.6 },
    checkpoints: [
      { name: '하루재', lat: 37.66227, lon: 126.98696, note: '코스의 첫 고개' },
      { name: '인수암', lat: 37.66106, lon: 126.98483, note: '작은 암자. 근처에 화장실과 산악구조대가 있다' },
      { name: '깔딱고개', lat: 37.65992, lon: 126.98475, note: '이름처럼 숨이 깔딱 넘어가는 오르막' },
      { name: '백운산장', lat: 37.65848, lon: 126.98115, note: '정상 전 마지막 쉼터. 바로 옆에 샘터가 있다' },
      { name: '백운봉암문(위문)', lat: 37.65765, lon: 126.97955, note: '북한산성의 암문. 여기서부터 정상까지 바위 구간이다' },
    ],
  },
  {
    id: 'bukhansan-sanseong',
    mountain: '북한산',
    name: '북한산성 코스',
    level: '어려움',
    start: { name: '북한산성탐방지원센터', lat: 37.65508, lon: 126.94956 },
    summit: { name: '백운대', osmId: 5515194671, elevation: 835.6 },
    checkpoints: [
      { name: '수문터', lat: 37.65527, lon: 126.95438, note: '북한산성 계곡 물길에 있던 수문 자리' },
      { name: '보리사', lat: 37.65304, lon: 126.96263, note: '계곡 옆 작은 절. 여기서부터 본격적인 산길이다' },
      { name: '개연폭포', lat: 37.65386, lon: 126.96516, note: '옥류동 계곡을 따라 오르다 만나는 폭포' },
      { name: '대동사', lat: 37.65584, lon: 126.9702, note: '위문으로 오르기 전 마지막 절. 근처에 샘터가 있다' },
      { name: '백운봉암문(위문)', lat: 37.65765, lon: 126.97955, note: '우이동에서 오는 백운대 코스와 여기서 만난다. 정상까지 바위 구간이다' },
    ],
  },
  // 우이동 쪽 들머리에서 진달래능선(OSM 「진달래길」)을 따라 대동문까지 오른다. 가장 짧은 길은 계곡으로 가서
  // 능선과는 마지막 15m 만 겹친다. 그래서 능선 위 두 지점을 거쳐 가게 한다
  {
    id: 'bukhansan-jindallae',
    mountain: '북한산',
    name: '진달래능선 코스',
    level: '보통',
    start: { name: '진달래능선 입구', lat: 37.65893, lon: 127.00427 },
    summit: { name: '대동문', lat: 37.64031, lon: 126.98607 },
    via: [
      { lat: 37.65336, lon: 127.00001 },
      { lat: 37.64297, lon: 126.98977 },
    ],
    checkpoints: [
      { name: '소귀천계곡 갈림길', lat: 37.65018, lon: 126.99688, note: '능선에서 소귀천계곡 쪽으로 길이 갈라지는 곳' },
      { name: '샘터', lat: 37.64109, lon: 126.98654, note: '대동문 바로 아래 샘터. 정상까지 얼마 남지 않았다' },
    ],
  },
]

// 도봉산 정상 자운봉(740m)은 암벽 장비가 있어야 올라서, 등산객이 오르는 바로 옆 신선대(726m)를 정상으로 삼는다
const DOBONGSAN_COURSES = [
  {
    id: 'dobongsan-sinseondae',
    mountain: '도봉산',
    name: '신선대 코스',
    level: '보통',
    start: { name: '도봉산탐방지원센터', lat: 37.68611, lon: 127.03613 },
    summit: { name: '신선대', osmId: 11377228354, elevation: 726 },
    via: [{ lat: 37.6941, lon: 127.01713 }], // 마당바위
    checkpoints: [
      { name: '광륜사', lat: 37.68777, lon: 127.03551, note: '도봉산 들머리에 있는 절' },
      { name: '도봉산대피소', lat: 37.6937, lon: 127.0225, note: '계곡길이 끝나고 본격적인 오르막이 시작되는 쉼터' },
      { name: '마당바위', lat: 37.6941, lon: 127.01713, note: '마당처럼 넓은 바위. 선인봉과 만장봉이 올려다보인다' },
    ],
  },
  {
    id: 'dobongsan-mangwolsa',
    mountain: '도봉산',
    name: '망월사 코스',
    level: '어려움',
    start: { name: '원도봉탐방지원센터', lat: 37.7062, lon: 127.03461 },
    summit: { name: '신선대', osmId: 11377228354, elevation: 726 },
    via: [
      { lat: 37.70488, lon: 127.02218 }, // 망월사 갈림길. 절 마당은 막다른 길이라 들어갔다 되돌아 나오면 「걷기」가 멈춘다
      // 망월사에서 곧장 올라온 길이 포대능선과 만나는 곳. 다락능선과 만나는 남쪽 끝을 거치게 하면 망월사에서 다시 내려가 다락능선으로 돌아 오른다
      { lat: 37.70767, lon: 127.0193 },
    ],
    checkpoints: [
      { name: '망월사', lat: 37.70459, lon: 127.02147, note: '원도봉계곡 위 바위 아래 자리한 절. 샘터가 있다', maxOffset: 70 },
      { name: '포대능선', lat: 37.70767, lon: 127.0193, note: '망월사에서 올라와 자운봉으로 이어지는 바위 능선에 올라서는 곳' },
    ],
  },
  {
    id: 'dobongsan-uiam',
    mountain: '도봉산',
    name: '우이암 코스',
    level: '쉬움',
    // 무수골 매표소에서 정식 등산로(OSM 「무수골 매표소-원통사」)로 자현암과 원통사를 지나 오른다. 우이탐방지원센터는
    // 우이령길 입구라 우이암 등산로와 바로 이어지지 않아, 거기서 출발하면 마을 관리 도로로 450m 를 내려갔다 돌아 오른다
    start: { name: '무수골 매표소', lat: 37.67545, lon: 127.02436 },
    summit: { name: '우이암', lat: 37.68372, lon: 127.00908 },
    checkpoints: [
      { name: '자현암', lat: 37.6767, lon: 127.02172, note: '무수골 계곡 길가의 작은 암자' },
      { name: '원통사', lat: 37.68311, lon: 127.01084, note: '우이암 바로 아래 절. 원통사약수가 있다' },
    ],
  },
]

// 관악산 정상(연주대 옆 632m 봉우리)
const GWANAKSAN_COURSES = [
  // 사당 쪽 능선: 관음사에서 국기봉 둘과 하마바위, 마당바위, 관악문을 지나 연주대에 오른다. 사람이 가장 많이 다니는 길이다.
  // 사당역에서 관음사까지는 1km 가까이 도시 길이라 관음사에서 출발한다
  {
    id: 'gwanaksan-sadang',
    mountain: '관악산',
    name: '사당 코스',
    level: '보통',
    start: { name: '관음사', lat: 37.46732, lon: 126.9771 },
    summit: { name: '연주대', osmId: 442878166, elevation: 632 },
    // 관악문에서 연주대로 오르는 마지막 바위 구간(계단과 난간이 있다)이 OSM 에 암벽으로 올라 있다.
    // 빼면 연주암 쪽으로 85m 를 내려갔다 돌아 올라서, 이 코스는 짧은 암벽 구간을 허용한다
    allowAlpine: true,
    // 가장 짧은 길은 1.5km 쯤에서 동쪽 파이프능선으로 빠지고 마당바위 뒤에서도 능선을 벗어나서, 능선 위 세 곳을 거쳐 가게 한다
    via: [
      { lat: 37.45859, lon: 126.9679 }, // 하마바위
      { lat: 37.45672, lon: 126.96618 }, // 마당바위
      { lat: 37.44646, lon: 126.96763 }, // 관악문
    ],
    checkpoints: [
      { name: '관음사 국기봉', lat: 37.46458, lon: 126.97425, note: '사당 능선에 올라서면 처음 만나는 태극기 봉우리' },
      { name: '선유천 국기봉', lat: 37.46283, lon: 126.97071, note: '두 번째 국기봉. 능선 너머로 서울 시내가 보인다' },
      { name: '하마바위', lat: 37.45859, lon: 126.9679, note: '두꺼비(하마)를 닮은 너럭바위' },
      { name: '마당바위', lat: 37.45672, lon: 126.96618, note: '마당처럼 넓은 바위. 쉬어 가는 사람이 많다' },
      { name: '관악문', lat: 37.44646, lon: 126.96763, note: '바위 사이로 난 문 같은 길. 정상이 코앞이다' },
    ],
  },
  // 과천 쪽: 과천향교에서 자하능선(OSM 정식 등산로)을 타고 연주암을 거쳐 연주대에 오른다
  {
    id: 'gwanaksan-gwacheon',
    mountain: '관악산',
    name: '과천 코스',
    level: '보통',
    start: { name: '과천향교', lat: 37.43387, lon: 126.98739 },
    summit: { name: '연주대', osmId: 442878166, elevation: 632 },
    checkpoints: [
      { name: '해누리전망대', lat: 37.43335, lon: 126.98308, note: '과천향교에서 오르다 처음 만나는 전망대' },
      { name: '철탑삼거리', lat: 37.43736, lon: 126.97199, note: '길이 세 갈래로 나뉘는 곳. 연주암까지 950m쯤 남았다' },
      { name: '두꺼비바위', lat: 37.43987, lon: 126.96861, note: '두꺼비라는 이름이 붙은 바위. 연주암이 멀지 않다' },
      { name: '연주암', lat: 37.4417, lon: 126.96533, note: '연주대 바로 아래 절. 정상까지 마지막 오르막이 남았다' },
    ],
  },
]

// 수락산 정상 주봉(638m). 노원 쪽 수락산역, 의정부 쪽 장암, 당고개 쪽 학림사에서 오르는 세 길
const SURAKSAN_COURSES = [
  // 수락산역 쪽: 수락산광장에서 북쪽 능선으로 올라 매월정과 깔딱고개, 철모바위를 지나 주봉에 오른다
  {
    id: 'suraksan-surak',
    mountain: '수락산',
    name: '수락산역 코스',
    level: '보통',
    start: { name: '수락산광장', lat: 37.68918, lon: 127.05726 },
    summit: { name: '주봉', osmId: 3803846068, elevation: 638 },
    checkpoints: [
      { name: '매월정', lat: 37.69551, lon: 127.07405, note: '능선 아래 쉼터 정자. 노원 시내가 내려다보인다' },
      { name: '깔딱고개', lat: 37.69583, lon: 127.07635, note: '이름처럼 숨이 깔딱 넘어가는 오르막' },
      { name: '철모바위', lat: 37.69749, lon: 127.08139, note: '군인 철모를 엎어 놓은 듯한 바위. 정상이 코앞이다' },
    ],
  },
  // 벽운동 쪽: 염불사를 지나 벽운계곡을 거슬러 물개바위와 깔딱고개로 오른다
  {
    id: 'suraksan-byeogun',
    mountain: '수락산',
    name: '벽운계곡 코스',
    level: '보통',
    start: { name: '벽운동', lat: 37.68333, lon: 127.06167 },
    summit: { name: '주봉', osmId: 3803846068, elevation: 638 },
    via: [{ lat: 37.68845, lon: 127.07278 }],
    checkpoints: [
      { name: '염불사', lat: 37.68443, lon: 127.06597, note: '벽운계곡 어귀의 절' },
      { name: '정자 쉼터', lat: 37.68733, lon: 127.071, note: '계곡 길 옆의 정자' },
      { name: '물개바위', lat: 37.68845, lon: 127.07278, note: '물개라는 이름이 붙은 계곡 길의 바위' },
      { name: '깔딱고개', lat: 37.69583, lon: 127.07635, note: '수락산역에서 올라온 길과 만나는 고개. 여기부터 능선을 따라 오른다' },
      { name: '철모바위', lat: 37.69749, lon: 127.08139, note: '군인 철모를 엎어 놓은 듯한 바위. 정상이 코앞이다' },
    ],
  },
  // 의정부 장암 쪽: 석림사 입구에서 석림사를 지나 계곡을 거슬러 기차바위를 거쳐 주봉에 오른다
  {
    id: 'suraksan-jangam',
    mountain: '수락산',
    name: '장암 코스',
    level: '어려움',
    start: { name: '석림사 입구', lat: 37.69995, lon: 127.06353 },
    summit: { name: '주봉', osmId: 3803846068, elevation: 638 },
    // 가장 짧은 길은 석림사 뒤 계곡으로 정상에 곧장 올라 기차바위를 지나지 않아서 기차바위를 거쳐 가게 한다
    via: [{ lat: 37.70311, lon: 127.08271 }],
    checkpoints: [
      { name: '석림사', lat: 37.70127, lon: 127.06654, note: '노강서원 위 계곡가의 절', maxOffset: 70 },
      { name: '수락폭포', lat: 37.70074, lon: 127.07249, note: '등산로에서 조금 들어간 골짜기의 폭포', maxOffset: 70 },
      { name: '기차바위', lat: 37.70311, lon: 127.08271, note: '기차처럼 길게 누운 바위. 밧줄을 잡고 오른다' },
    ],
  },
  // 당고개 쪽: 학림사에서 용굴암과 도솔봉을 지나 치마바위, 코끼리바위를 거쳐 주봉에 오른다
  {
    id: 'suraksan-dosol',
    mountain: '수락산',
    name: '도솔봉 코스',
    level: '보통',
    start: { name: '학림사', lat: 37.68213, lon: 127.07737 },
    summit: { name: '주봉', osmId: 3803846068, elevation: 638 },
    checkpoints: [
      { name: '용굴암', lat: 37.68822, lon: 127.08175, note: '바위굴 옆에 자리한 작은 암자', maxOffset: 70 },
      { name: '도솔봉', lat: 37.69059, lon: 127.08471, note: '수락산 남쪽 봉우리. 등산로는 봉우리 바로 아래를 지난다', maxOffset: 70 },
      { name: '치마바위', lat: 37.69373, lon: 127.08439, note: '치마를 펼친 듯 넓게 누운 바위' },
      { name: '코끼리바위', lat: 37.69509, lon: 127.08287, note: '코끼리 머리를 닮은 바위' },
    ],
  },
]

// 청계산. 가장 높은 망경대(618m)는 군부대가 있어 오르지 못해서, 등산객이 정상으로 삼는 매봉(582m)과 이수봉(558m), 옥녀봉(370m)을 도착점으로 둔다
const CHEONGGYESAN_COURSES = [
  // 원터골 쪽: 사람이 가장 많이 다니는 길. 원터골 입구에서 길마재와 돌문바위, 매바위를 지나 매봉에 오른다
  {
    id: 'cheonggyesan-wonteogol',
    mountain: '청계산',
    name: '원터골 코스',
    level: '보통',
    start: { name: '원터골 입구', lat: 37.44377, lon: 127.05532 },
    summit: { name: '매봉', osmId: 442863958, elevation: 582 },
    checkpoints: [
      { name: '길마재', lat: 37.43362, lon: 127.04874, note: '원터골과 청계골이 만나는 고개. 정자에서 쉬어 간다' },
      { name: '돌문바위', lat: 37.42905, lon: 127.04581, note: '바위 사이로 난 문. 세 바퀴 돌면 청계산 정기를 받는다고 한다' },
      { name: '매바위', lat: 37.4287, lon: 127.04468, note: '매봉 바로 아래 전망 바위. 서울 시내가 한눈에 들어온다' },
    ],
  },
  // 옛골 쪽: 옛골에서 정토사를 지나 능선을 타고 이수봉에 오른다. 계단이 적고 완만하다
  {
    id: 'cheonggyesan-yetgol',
    mountain: '청계산',
    name: '옛골 코스',
    level: '보통',
    start: { name: '옛골', lat: 37.4284, lon: 127.07137 },
    summit: { name: '이수봉', osmId: 442863915, elevation: 558 },
    checkpoints: [
      { name: '정토사', lat: 37.42572, lon: 127.06741, note: '옛골 마을 끝의 절. 여기부터 산길이다' },
      { name: '천수샘약수터', lat: 37.41951, lon: 127.05871, note: '이수봉 오르는 길의 약수터' },
    ],
  },
  // 옥녀봉: 원터골 입구에서 약수터 두 곳을 지나 옥녀봉에 오르는 짧은 길
  {
    id: 'cheonggyesan-oknyeobong',
    mountain: '청계산',
    name: '옥녀봉 코스',
    level: '쉬움',
    start: { name: '원터골 입구', lat: 37.44377, lon: 127.05532 },
    summit: { name: '옥녀봉', osmId: 442863981, elevation: 370 },
    checkpoints: [
      { name: '어둔골약수터', lat: 37.44204, lon: 127.0521, note: '원터골 들머리의 약수터' },
      { name: '원터골약수터', lat: 37.4392, lon: 127.04382, note: '옥녀봉과 매봉으로 길이 갈리는 약수터' },
    ],
  },
]

// 불암산 정상(508m). 상계 쪽 불암산공원, 남양주 쪽 불암사, 공릉 쪽 백세문에서 오르는 세 길
const BURAMSAN_COURSES = [
  // 상계 쪽: 불암산공원에서 불암정과 쥐바위를 지나 정상에 오른다. 사람이 가장 많이 다니는 길이다
  {
    id: 'buramsan-park',
    mountain: '불암산',
    name: '불암산공원 코스',
    level: '보통',
    start: { name: '불암산공원', lat: 37.66278, lon: 127.07987 },
    summit: { name: '불암산', lat: 37.66365, lon: 127.09524, elevation: 508 },
    checkpoints: [
      { name: '불암정', lat: 37.66346, lon: 127.08825, note: '능선 아래 쉼터 정자. 노원 시내가 내려다보인다' },
      { name: '쥐바위', lat: 37.66387, lon: 127.09494, note: '정상 바로 아래 쥐를 닮은 바위' },
    ],
  },
  // 남양주 쪽: 불암사에서 석천암을 지나 정상에 오르는 짧고 가파른 길
  {
    id: 'buramsan-buramsa',
    mountain: '불암산',
    name: '불암사 코스',
    level: '보통',
    start: { name: '불암사 입구', lat: 37.65574, lon: 127.1026 },
    summit: { name: '불암산', lat: 37.66365, lon: 127.09524, elevation: 508 },
    // 가장 짧은 길은 절을 지나지 않고 능선으로 곧장 올라서 불암사와 석천암을 거쳐 가게 한다
    via: [
      { lat: 37.65845, lon: 127.09867 }, // 불암사
      { lat: 37.66179, lon: 127.09605 }, // 석천암
    ],
    checkpoints: [
      { name: '불암사', lat: 37.65845, lon: 127.09867, note: '신라 때 세웠다는 절. 여기부터 산길이다', maxOffset: 70 },
      { name: '석천암', lat: 37.66179, lon: 127.09605, note: '바위 아래 자리한 암자. 마애불이 있다', maxOffset: 70 },
    ],
  },
  // 공릉 쪽: 백세문에서 긴 능선을 타고 노원고개와 깔딱고개를 지나 정상에 오른다
  {
    id: 'buramsan-baeksemun',
    mountain: '불암산',
    name: '백세문 코스',
    level: '어려움',
    start: { name: '백세문', lat: 37.62819, lon: 127.08595 },
    summit: { name: '불암산', lat: 37.66365, lon: 127.09524, elevation: 508 },
    checkpoints: [
      { name: '정자 쉼터', lat: 37.63548, lon: 127.09028, note: '벤치가 둘러 놓인 능선 쉼터' },
      { name: '전망 쉼터', lat: 37.64044, lon: 127.09097, note: '벤치에 앉아 쉬는 능선 쉼터. 노원고개까지 1.1km쯤 남았다' },
      { name: '노원고개', lat: 37.64753, lon: 127.09371, note: '공릉 능선과 불암산 본줄기가 만나는 고개' },
      { name: '전망대', lat: 37.65257, lon: 127.09394, note: '노원고개를 지나 등산로 옆에 있는 전망 자리' },
      { name: '깔딱고개', lat: 37.66121, lon: 127.09277, note: '능선에 올라서는 마지막 오르막' },
      { name: '거북바위', lat: 37.66271, lon: 127.09394, note: '거북 등을 닮은 바위. 정상이 코앞이다' },
    ],
  },
]

/**
 * 경복궁. 담장 안의 건물은 사무실 상자가 아니라 기와지붕 전각으로 세운다 (scripts/buildings.mjs).
 * 자리는 OpenStreetMap 의 담장과 건물에서 읽었고, halls 는 특히 큰 전각의 용마루까지 높이(m)와 겹지붕인지다
 */
const GYEONGBOKGUNG = {
  boundary: [
    [37.575903, 126.974232],
    [37.575948, 126.978880],
    [37.576460, 126.979345],
    [37.578068, 126.979413],
    [37.579991, 126.979469],
    [37.581033, 126.980014],
    [37.582174, 126.980048],
    [37.582425, 126.978359],
    [37.583359, 126.978143],
    [37.583629, 126.973949],
    [37.578778, 126.973949],
  ],
  halls: [
    { name: '근정전', at: [37.578544, 126.976987], height: 22, double: true },
    { name: '경회루', at: [37.579748, 126.975967], height: 20, double: false },
    { name: '광화문', at: [37.575930, 126.976817], height: 19, double: true },
    { name: '근정문', at: [37.577727, 126.976942], height: 14, double: true },
    { name: '흥례문', at: [37.576954, 126.976908], height: 14, double: true },
  ],
}

const INWANGSAN_SUMMIT = { name: '인왕산', osmId: 6505641385, elevation: 338 }
const INWANGSAN_COURSES = [
  // 사직단에서 한양도성 성곽을 따라 범바위를 지나 정상에 오른다. 사람이 가장 많이 다니는 길이다
  {
    id: 'inwangsan-sajik',
    mountain: '인왕산',
    name: '사직단 코스',
    level: '쉬움',
    start: { name: '사직단', lat: 37.57514, lon: 126.96798 },
    summit: INWANGSAN_SUMMIT,
    checkpoints: [{ name: '범바위', lat: 37.58123, lon: 126.95814, note: '호랑이가 웅크린 모습이라는 바위. 서울 도심이 한눈에 들어온다' }],
  },
  // 무악재역에서 서쪽 비탈의 가파른 계단으로 능선에 올라선다. 가장 짧다
  {
    id: 'inwangsan-muakjae',
    mountain: '인왕산',
    name: '무악재 코스',
    level: '보통',
    start: { name: '무악재역', lat: 37.58232, lon: 126.95035 },
    summit: INWANGSAN_SUMMIT,
    checkpoints: [{ name: '인왕약수', lat: 37.58265, lon: 126.95657, note: '서쪽 비탈 중턱의 약수터. 여기부터 긴 계단이다', maxOffset: 70 }],
  },
  // 창의문 옆 윤동주 시인의 언덕에서 성곽을 따라 북쪽 능선으로 오른다
  {
    id: 'inwangsan-changuimun',
    mountain: '인왕산',
    name: '창의문 코스',
    level: '보통',
    start: { name: '윤동주 시인의 언덕', lat: 37.59075, lon: 126.96504 },
    summit: INWANGSAN_SUMMIT,
    checkpoints: [{ name: '숲속쉼터', lat: 37.58646, lon: 126.9621, note: '옛 군 초소를 고친 숲속 책 쉼터. 여기부터 성곽을 따라 가파르게 오른다', maxOffset: 70 }],
  },
]

const BUGAKSAN_SUMMIT = { name: '북악산', osmId: 2668271331, elevation: 342 }
// 청와대 뒤쪽(춘추관, 백악정)에서 오르는 길은 OSM 에 폐쇄로 표시된 구간이 섞여 있고 지금 열려 있는지 확인하지 못해 코스를 내지 않는다
const BUGAKSAN_COURSES = [
  // 창의문에서 한양도성 성벽을 따라 계단으로 곧장 오른다. 가장 짧고 가파르다
  {
    id: 'bugaksan-changuimun',
    mountain: '북악산',
    name: '창의문 코스',
    level: '보통',
    start: { name: '창의문', lat: 37.59257, lon: 126.96674 },
    summit: BUGAKSAN_SUMMIT,
    checkpoints: [
      { name: '돌고래쉼터', lat: 37.5936, lon: 126.97043, note: '창의문에서 계단을 오르면 처음 만나는 쉼터. 여기서 남서자락 길이 갈라진다' },
      { name: '백악쉼터', lat: 37.59365, lon: 126.97283, note: '정상 바로 아래 쉼터. 마지막 계단이 남았다' },
    ],
  },
  // 돌고래쉼터에서 산 남서쪽 비탈을 돌아 만세동방으로 간다. 2026년 10월 17일에 열린 길이다
  {
    id: 'bugaksan-namseo',
    mountain: '북악산',
    name: '남서자락 코스',
    level: '보통',
    start: { name: '창의문', lat: 37.59257, lon: 126.96674 },
    summit: BUGAKSAN_SUMMIT,
    via: [
      { lat: 37.59092, lon: 126.97207 },
      { lat: 37.59254, lon: 126.97535 },
      { lat: 37.59305, lon: 126.97513 },
      { lat: 37.59383, lon: 126.97455 },
    ],
    checkpoints: [
      { name: '돌고래쉼터', lat: 37.5936, lon: 126.97043, note: '여기서 성벽을 벗어나 2026년에 열린 남서자락 길로 들어선다' },
      { name: '만세동방 약수', lat: 37.5923, lon: 126.97543, note: '바위에 만세동방 글귀가 새겨진 약수터. 물은 마실 수 없다' },
      { name: '1·21 사태 소나무', lat: 37.59383, lon: 126.97409, note: '1968년 총격전의 탄흔이 남은 소나무. 정상이 코앞이다' },
    ],
  },
  // 삼청공원 골짜기로 올라 청운대쉼터에서 성벽을 만난다
  {
    id: 'bugaksan-samcheong',
    mountain: '북악산',
    name: '삼청공원 코스',
    level: '보통',
    start: { name: '삼청공원', lat: 37.5893, lon: 126.9845 },
    summit: BUGAKSAN_SUMMIT,
    checkpoints: [
      { name: '청운대쉼터', lat: 37.59564, lon: 126.97534, note: '골짜기를 벗어나 한양도성을 만나는 쉼터' },
      { name: '청운대', lat: 37.59486, lon: 126.97535, note: '해발 293m. 남쪽으로 경복궁과 세종로가, 북쪽으로 북한산이 보인다' },
      { name: '1·21 사태 소나무', lat: 37.59383, lon: 126.97409, note: '1968년 총격전의 탄흔이 남은 소나무. 정상이 코앞이다' },
    ],
  },
  // 와룡공원에서 한양도성을 따라 숙정문을 지나 오른다
  {
    id: 'bugaksan-sukjeongmun',
    mountain: '북악산',
    name: '숙정문 코스',
    level: '보통',
    start: { name: '와룡공원', lat: 37.5914, lon: 126.9914 },
    summit: BUGAKSAN_SUMMIT,
    // 첫 지점은 말바위 옆 바깥 계단을 내려간 곳. 가장 짧은 길은 말바위 옆 계단에서 좁게 되꺾여 「걷기」가 앞뒤를 가리지 못한다
    via: [{ lat: 37.59464, lon: 126.98522 }],
    checkpoints: [
      { name: '말바위', lat: 37.59342, lon: 126.98598, note: '삼청공원 위 능선의 바위. 옆 전망대에서 시내가 내려다보인다', maxOffset: 60 },
      { name: '숙정문', lat: 37.5956, lon: 126.9811, note: '한양도성 사대문의 북문' },
      { name: '촛대바위', lat: 37.59683, lon: 126.97822, note: '숙정문을 지나 길 옆 능선에 선 바위', maxOffset: 60 },
      { name: '청운대쉼터', lat: 37.59564, lon: 126.97534, note: '삼청공원에서 올라온 길과 만나는 쉼터' },
      { name: '청운대', lat: 37.59486, lon: 126.97535, note: '해발 293m. 남쪽으로 경복궁과 세종로가, 북쪽으로 북한산이 보인다' },
      { name: '1·21 사태 소나무', lat: 37.59383, lon: 126.97409, note: '1968년 총격전의 탄흔이 남은 소나무. 정상이 코앞이다' },
    ],
  },
]

// 아차산과 용마산은 능선 하나로 이어져 있어 산 하나로 묶는다
// 가장 높은 3보루(296m)는 유적이라 OSM 에 출입 금지로 올라 있다. 등산로가 지나는 북쪽 봉우리 4보루를 아차산의 도착점으로 둔다
const ACHASAN_SUMMIT = { name: '4보루', osmId: 4551691778, elevation: 284 }
const ACHASAN_FORT3 = { name: '아차산 3보루', lat: 37.56684, lon: 127.10274, note: '아차산에서 가장 높은 곳(296m)에 있는 고구려 유적. 들어가지 않고 옆길로 지나간다' }
const YONGMASAN_SUMMIT = { name: '용마산', osmId: 2493496155, elevation: 348 }
const GOGURYEOJEONG = { lat: 37.55826, lon: 127.1022 }
// via 는 정자나 고개 자체가 아니라 그 앞 갈림길이다. 막다른 샛길 끝을 거치면 같은 길로 되돌아 나와 「걷기」가 그 끝에서 멈춘다
const GOGURYEOJEONG_FORK = { lat: 37.55828, lon: 127.10237 }
const ACHASAN_COURSES = [
  // 생태공원에서 고구려정을 지나 한강을 내려다보는 능선으로 오른다. 사람이 가장 많이 다니는 길이다
  {
    id: 'achasan-ecopark',
    mountain: '아차산',
    name: '생태공원 코스',
    level: '쉬움',
    start: { name: '아차산 생태공원', lat: 37.55206, lon: 127.10045 },
    summit: ACHASAN_SUMMIT,
    via: [GOGURYEOJEONG_FORK],
    checkpoints: [
      { name: '고구려정', ...GOGURYEOJEONG, note: '너른 바위 위에 선 정자. 롯데월드타워와 한강이 보인다' },
      { name: '해맞이 전망대', lat: 37.55996, lon: 127.10163, note: '새해 첫 해를 보러 오는 곳. 한강 너머 동쪽이 트였다', maxOffset: 60 },
      ACHASAN_FORT3,
    ],
  },
  // 용마폭포공원에서 용마산정을 거쳐 오른다. 가장 짧지만 계속 오르막이다
  {
    id: 'achasan-yongmapokpo',
    mountain: '아차산',
    name: '용마폭포공원 코스',
    level: '보통',
    start: { name: '용마폭포공원', lat: 37.57305, lon: 127.08916 },
    summit: YONGMASAN_SUMMIT,
    via: [{ lat: 37.56897, lon: 127.09371 }],
    checkpoints: [{ name: '용마산정', lat: 37.56886, lon: 127.09374, note: '능선 위 정자. 여기부터 정상까지 능선을 따라 오른다' }],
  },
  // 사가정역에서 북쪽 골짜기로 올라 깔딱고개 옆에서 능선에 올라선다
  {
    id: 'achasan-sagajeong',
    mountain: '아차산',
    name: '사가정역 코스',
    level: '보통',
    start: { name: '사가정역', lat: 37.58072, lon: 127.08839 },
    summit: YONGMASAN_SUMMIT,
    via: [{ lat: 37.5762, lon: 127.10142 }],
    checkpoints: [
      { name: '사가정', lat: 37.57926, lon: 127.0969, note: '조선 문인 서거정의 호를 딴 공원의 정자. 여기부터 산길이다' },
      { name: '깔딱고개 갈림길', lat: 37.5762, lon: 127.10142, note: '북쪽 깔딱고개로 갈라지는 길. 여기부터 정상까지 능선을 따라 걷는다' },
    ],
  },
  // 아차산에 먼저 오른 뒤 능선을 따라 용마산까지 걷는다
  {
    id: 'achasan-traverse',
    mountain: '아차산',
    name: '용마산 종주 코스',
    level: '보통',
    start: { name: '아차산 생태공원', lat: 37.55206, lon: 127.10045 },
    summit: YONGMASAN_SUMMIT,
    via: [GOGURYEOJEONG_FORK, { lat: 37.57112, lon: 127.1043 }],
    checkpoints: [
      { name: '고구려정', ...GOGURYEOJEONG, note: '너른 바위 위에 선 정자. 롯데월드타워와 한강이 보인다' },
      { name: '해맞이 전망대', lat: 37.55996, lon: 127.10163, note: '새해 첫 해를 보러 오는 곳. 한강 너머 동쪽이 트였다', maxOffset: 60 },
      ACHASAN_FORT3,
      { name: '아차산 4보루', lat: 37.57112, lon: 127.1043, note: '한강과 구리 쪽이 트인 고구려 보루. 여기서 능선을 따라 용마산으로 건너간다' },
    ],
  },
]

const SAPAESAN_SUMMIT = { name: '사패산', osmId: 5515194667, elevation: 551 }
const SKULL_ROCK = { name: '해골바위', lat: 37.71988, lon: 127.01528, note: '사패산 정상으로 이어지는 능선의 바위. 정상까지 700m쯤 남았다' }
const SAPAESAN_COURSES = [
  // 회룡역 쪽 탐방지원센터에서 석굴암 옆을 지나 능선에 올라선다
  {
    id: 'sapaesan-hoeryong',
    mountain: '사패산',
    name: '회룡 코스',
    level: '보통',
    start: { name: '회룡탐방지원센터', lat: 37.72323, lon: 127.0361 },
    summit: SAPAESAN_SUMMIT,
    checkpoints: [
      { name: '회룡샘', lat: 37.72134, lon: 127.03083, note: '회룡골 어귀의 샘. 여기부터 산길로 접어든다' },
      { name: '석굴암', lat: 37.72096, lon: 127.02549, note: '회룡골 위쪽의 암자', maxOffset: 70 },
      { name: '성불사 갈림길', lat: 37.7238, lon: 127.02194, note: '범골에서 올라온 길과 만나는 곳. 정상까지 능선을 따라 걷는다', maxOffset: 60 },
      SKULL_ROCK,
    ],
  },
  // 범골 호암사에서 바위가 많은 능선을 따라 오른다. 가장 짧다
  {
    id: 'sapaesan-hoamsa',
    mountain: '사패산',
    name: '호암사 코스',
    level: '보통',
    start: { name: '호암사 입구', lat: 37.72682, lon: 127.02857 },
    summit: SAPAESAN_SUMMIT,
    checkpoints: [
      { name: '호암사', lat: 37.72688, lon: 127.02558, note: '범골 위쪽의 절. 여기부터 능선으로 오른다' },
      { name: '마당바위', lat: 37.72538, lon: 127.02364, note: '호암사에서 올라온 능선의 바위' },
      { name: '성불사 갈림길', lat: 37.7238, lon: 127.02194, note: '회룡골에서 올라온 길과 만나는 곳. 정상까지 능선을 따라 걷는다' },
      SKULL_ROCK,
    ],
  },
  // 서쪽 송추에서 원각사를 지나 오른다
  {
    id: 'sapaesan-wongaksa',
    mountain: '사패산',
    name: '원각사 코스',
    level: '보통',
    start: { name: '원각사 입구', lat: 37.72053, lon: 126.987 },
    summit: SAPAESAN_SUMMIT,
    checkpoints: [{ name: '원각사', lat: 37.72005, lon: 127.00381, note: '사패산 서쪽 골짜기의 절. 여기부터 정상까지 가파르다' }],
  },
]

export const MOUNTAINS = [
  {
    id: 'bukhansan',
    name: '북한산',
    park: '북한산국립공원',
    elevation: 836,
    bbox: { south: 37.634, west: 126.943, north: 37.678, east: 127.006 },
    sheets: ['37608039', '37608040', '37608049', '37608050'],
    courses: BUKHANSAN_COURSES,
  },
  {
    id: 'dobongsan',
    name: '도봉산',
    park: '북한산국립공원',
    elevation: 740,
    bbox: { south: 37.668, west: 126.995, north: 37.716, east: 127.045 },
    sheets: ['37705011', '37705012', '37705021', '37705022', '37705031', '37705032', '37608020', '37608030', '37608040'],
    far: true,
    ridge: true,
    courses: DOBONGSAN_COURSES,
  },
  {
    id: 'gwanaksan',
    name: '관악산',
    elevation: 632,
    bbox: { south: 37.425, west: 126.945, north: 37.475, east: 127.0 },
    sheets: ['37612018', '37612019', '37612020', '37612028', '37612029', '37612030'],
    buildings: true,
    far: true,
    courses: GWANAKSAN_COURSES,
  },
  {
    id: 'suraksan',
    name: '수락산',
    elevation: 638,
    bbox: { south: 37.675, west: 127.05, north: 37.715, east: 127.1 },
    sheets: ['37705013', '37705014', '37705023', '37705024'],
    far: true,
    ridge: true,
    courses: SURAKSAN_COURSES,
  },
  {
    id: 'cheonggyesan',
    name: '청계산',
    elevation: 618,
    bbox: { south: 37.4, west: 127.02, north: 37.455, east: 127.08 },
    sheets: ['37709022', '37709023', '37709032', '37709033'],
    far: true,
    courses: CHEONGGYESAN_COURSES,
  },
  {
    id: 'buramsan',
    name: '불암산',
    elevation: 508,
    bbox: { south: 37.622, west: 127.06, north: 37.678, east: 127.115 },
    sheets: ['37705033', '37705034', '37705035', '37705044'],
    buildings: true,
    far: true,
    ridge: true,
    courses: BURAMSAN_COURSES,
  },
  {
    id: 'inwangsan',
    name: '인왕산',
    elevation: 338,
    // 산은 작지만 둘레 시가지가 풍경이라 동쪽 경복궁까지 넉넉히 잡는다
    bbox: { south: 37.566, west: 126.94, north: 37.6, east: 126.985 },
    sheets: ['37608068', '37608069', '37608070', '37608079', '37608080'],
    buildings: true,
    palace: GYEONGBOKGUNG,
    courses: INWANGSAN_COURSES,
  },
  {
    id: 'achasan',
    name: '아차산',
    elevation: 348,
    // 용마산까지 함께 담는다. 서쪽 면목동 시가지와 남쪽 한강 가까이까지 잡는다
    bbox: { south: 37.543, west: 127.08, north: 37.59, east: 127.116 },
    sheets: ['37705064', '37705065', '37705074', '37705075', '37705084', '37705085'],
    buildings: true,
    far: true,
    courses: ACHASAN_COURSES,
  },
  {
    id: 'sapaesan',
    name: '사패산',
    park: '북한산국립공원',
    elevation: 551,
    // 정상에서 남쪽으로 보이는 도봉산 자운봉까지 정밀 지형에 담는다
    bbox: { south: 37.692, west: 126.984, north: 37.742, east: 127.046 },
    sheets: ['37608010', '37608020', '37608030', '37705001', '37705002', '37705011', '37705012', '37705021', '37705022'],
    buildings: true,
    far: true,
    ridge: true,
    courses: SAPAESAN_COURSES,
  },
  {
    id: 'bugaksan',
    name: '북악산',
    elevation: 342,
    // 서쪽 인왕산 정상과 남쪽 경복궁, 동쪽 와룡공원까지 담는다
    bbox: { south: 37.572, west: 126.955, north: 37.612, east: 126.998 },
    sheets: ['37608059', '37608060', '37608069', '37608070', '37608079', '37608080'],
    buildings: true,
    palace: GYEONGBOKGUNG,
    far: true,
    ridge: true,
    courses: BUGAKSAN_COURSES,
  },
]
