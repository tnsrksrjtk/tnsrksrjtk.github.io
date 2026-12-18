# 동구 아케이드 — 무료 미니게임 사이트

설치·로그인·서버 없이 HTML/CSS/JS만으로 동작하는 **MAME 오락실 감성의 정적 미니게임 사이트**입니다.
GitHub Pages, Netlify, Cloudflare Pages 등 정적 호스팅에 `web-games/` 폴더를 그대로 올리면 바로 운영할 수 있습니다.
공개 주소: https://tnsrksrjtk.github.io/

## 게임 20종 — 장르별 4개 분류

홈 화면은 아래 4개 장르 섹션으로 나뉘어 있고, 상단 필터 탭(**전체 / ⚔️ 액션·러너 / 🏎️ 슈팅·레이싱·아케이드 / 🧩 퍼즐·두뇌 / 🎱 보드·당구**)으로 한 장르만 골라 볼 수 있습니다.

### ⚔️ 액션 · 러너 (4종)

| # | 게임 | 경로 | 파일 | 조작 | 기록(localStorage) |
| --- | --- | --- | --- | --- | --- |
| 1 | ⚔️ 동구 닌자 액션 | `#/action` | `js/games/action.js` | ◀▶/AD 달리기, ↑/Z 점프·2단 점프, ↓ 슬라이딩, X 베기 — 스테이지 + 보스전 | 최고 점수 |
| 2 | 👑 왕좌 러너 | `#/crowd` | `js/games/crowd.js` | ◀▶/AD 이동·화면 드래그 — 파란 문(+·×)으로 병력 증원, 빨간 문(−·÷)·함정 회피, 나무통 파괴, 자동 화살, 보스 돌파 → 다음 스테이지 | 최대 병력 수 |
| 3 | 🌀 동구 블레이드 서바이벌 | `#/blade` | `js/games/blade.js` | WASD/방향키·화면 드래그(조이스틱) 이동 — 몸 주위를 도는 회전 칼날로 몬스터 처치, 경험치·아이템으로 칼날 강화(최대 12개), 웨이브 후 보스전 | 최다 칼날 개수 |
| 4 | 🔫 총과 폭탄 미로탈출 | `#/maze` | `js/games/maze.js` | D패드/방향키·WASD 이동, 발사(Space/J), 폭탄(B/K) — 열쇠 획득 → 출구 탈출, 보스전 | 최고 점수 |

### 🏎️ 슈팅 · 레이싱 · 아케이드 (6종)

| # | 게임 | 경로 | 파일 | 조작 | 기록(localStorage) |
| --- | --- | --- | --- | --- | --- |
| 5 | ✈️ 동구 스카이 윙 | `#/shooter` | `js/games/shooter.js` | 드래그/방향키·WASD 이동, Space 필살기 (스테이지 + 보스전) | 최고 점수 |
| 6 | 🏎️ 동구 스피드 | `#/racing` | `js/games/racing.js` | ←→/AD 조향, ↑ 가속, ↓ 브레이크, Space 부스트, 화면 드래그 — 스테이지별 낮/석양/밤 네온 | 최고 점수 |
| 7 | 🛷 강아지 썰매 | `#/sled` | `js/games/sled.js` | ◀▶/AD 이동, ↑/W/Space 점프, D패드 버튼 — 스테이지별 속도·눈보라 상승 | 최고 점수 |
| 8 | 🧱 동구 브릭 브레이커 | `#/brick` | `js/games/brick.js` | ◀▶/AD·마우스·화면 드래그 패들 이동, Space/버튼 발사·레이저 — 멀티볼·패들 확장·레이저 아이템, 보스 스테이지 | 최고 점수 |
| 9 | 🎣 동구 월척 낚시 | `#/fishing` | `js/games/fishing.js` | Space/버튼/탭 던지기 → 입질 게이지 구간에서 당기기 — 희귀도 4단계(일반·희귀·영웅·전설), 물고기 도감(로컬) | 최고 점수 + 도감 |
| 10 | 👾 동구 갤럭시 디펜더 | `#/defender` | `js/games/defender.js` | ←→/AD·드래그·◀▶ 이동, Space/버튼 필살기, 자동 연사 — 웨이브 진행, 더블 샷·실드·필살기 파워업, 보너스 스테이지 | 최고 점수 |

### 🧩 퍼즐 · 두뇌 (6종)

| # | 게임 | 경로 | 파일 | 조작 | 기록(localStorage) |
| --- | --- | --- | --- | --- | --- |
| 11 | 🏰 타워 디펜스 (2.5D 입체) | `#/tower` | `js/games/tower.js` | 타워 선택 후 칸 터치/클릭 설치, 타워 눌러 업그레이드·판매, 1x/2x 배속, PC 단축키(1·2·3, Space, F, U, Esc) | 최고 웨이브 |
| 12 | 🧩 가로세로 낱말퍼즐 | `#/word` | `js/games/word.js` | 칸 선택 후 글자 타일 클릭(초성 맞히기 탭), 뜻 보기·글자 열기·섞기·난이도, 매번 새 판 | 최고 레벨 |
| 13 | 🔍 틀린그림찾기 | `#/spot` | `js/games/spot.js` | 좌우(모바일 상하) 디오라마 두 장면에서 미묘하게 다른 곳 6곳 클릭/터치, 드래그 시점 회전, 힌트 | 최고 점수 |
| 14 | 💣 지뢰찾기 | `#/mines` | `js/games/minesweeper.js` | 칸 터치/클릭, 깃발 모드·우클릭, 키보드 화살표+Enter+F | 최고 클리어 시간 |
| 15 | 👸 공주를 구하세요! | `#/rescue` | `js/games/rescue.js` | 아래 매치-3 보석을 끌거나 탭해서 3개 이상 맞추기, 금테 마개를 터뜨려 돌무더기·용암·뱀·드래곤 등 위기 빼내기 — 6단계 물리 구출 퍼즐 | 최고 단계 |
| 16 | 🍉 동구 후르츠 머지 | `#/merge` | `js/games/merge.js` | 마우스·화면 드래그·◀▶ 조준, 클릭/Space/떨어뜨리기 낙하 — 체리→딸기→포도→귤→사과→배→복숭아→파인애플→멜론→수박, 콤보 점수 | 최고 점수 |

### 🎱 보드 · 당구 (4종)

| # | 게임 | 경로 | 파일 | 조작 | 기록(localStorage) |
| --- | --- | --- | --- | --- | --- |
| 17 | 🀄 장기 | `#/janggi` | `js/games/janggi.js` | 기물 클릭/터치 선택 → 이동 칸 클릭, AI 난이도 초급·중급·고급, 차림(마상마상·상마상마·좌우대칭), ↩ 되돌리기·🔄 새 판 — 정통 한국 장기(포 넘기, 궁성 대각선, 장군·외통수, 기물 점수+후수 덤 1.5) | 승패 전적 |
| 18 | ⚫ 오목 | `#/omok` | `js/games/omok.js` | 15×15 바둑판 클릭/터치 착수(PC 호버 미리보기), AI 난이도 초급·중급·고급, 흑 선공/백 후공, ↩ 한 수 무르기 — 일반룰(5목 이상 승리, 장목 허용, 금수 없음) | 승패 전적 |
| 19 | 🎱 3구 당구 (3쿠션) | `#/billiards3` | `js/games/billiards3.js` | 당구대 드래그로 조준(예상 진행선), 파워 게이지·당점(밀어치기·끌어치기·좌우 회전)·발사 버튼, PC ←→↑↓+Space — 쿠션 3회 이상 후 두 적구를 맞히면 +1점, 목표 10점, 혼자 도전/AI 대전, 이닝·연속·하이런 | 최고 하이런 |
| 20 | 🔴 4구 당구 | `#/billiards4` | `js/games/billiards4.js` | 3구와 같은 조준·파워·당점 UI — 빨간 공 2개 모두 맞히면 +10점, 쿠션 보너스 최대 +6, 상대 공(노란 공) 접촉 시 파울 -10점·턴 넘김, 목표 100점, 혼자 도전/AI 대전 | 최단 클리어 이닝 |

- 장르 분류는 `js/app.js`의 `GENRES` 배열에서 관리 (게임 id 순서대로 홈 섹션·필터 탭이 자동 생성)
- 소리·진동 없음
- 모든 기록은 서버가 아닌 브라우저 `localStorage`에 `dg_arcade_v1:` 접두사로 저장
- 홈 카드 썸네일: 게임별 다이나믹 SVG 일러스트 + CSS 애니메이션 (`js/app.js`의 `ART`)
- 게임은 `js/three.min.js`(r147 로컬) + `js/kit3d.js`(공용 헬퍼) 사용 — 외부 CDN 없음 (신작 장기·오목·당구 4종은 Canvas 2D)
- 게임 화면: MAME 오락실 캐비닛 프레임(마퀴·모니터 베젤·조이스틱/버튼 데크) + `⛶ 큰 화면` 전체화면 토글

## 구성

```
web-games/
├── index.html            # 홈(장르별 분류 + 필터 탭) + MAME 게임 화면 (해시 라우팅: #/blade, #/action, #/crowd, #/maze, #/shooter, #/racing, #/sled, #/brick, #/fishing, #/defender, #/tower, #/word, #/spot, #/mines, #/rescue, #/merge, #/janggi, #/omok, #/billiards3, #/billiards4)
├── privacy.html          # 개인정보처리방침 (광고 심사용 기본 틀)
├── contact.html          # 문의하기 (광고 심사용 기본 틀)
├── css/style.css         # 공용 스타일 — 밝은 아케이드 테마 + MAME 프레임 + 게임별 스타일
└── js/
    ├── app.js            # 라우터, 홈 장르별 분류·필터 탭·카드 렌더링(다이나믹 SVG 아트), localStorage 기록 저장, 큰 화면 토글
    └── games/
        ├── tower.js      # 🏰 타워 디펜스 (2.5D 입체 블록·터렛·수호자 기사)
        ├── shooter.js    # ✈️ 동구 스카이 윙 (스테이지 + 보스전)
        ├── word.js       # 🧩 가로세로 낱말퍼즐 (교차 낱말·사자성어 18세트)
        ├── minesweeper.js# 💣 지뢰찾기
        ├── maze.js       # 🔫 총과 폭탄 미로탈출 (스테이지 + 보스전)
        ├── racing.js     # 🏎️ 레트로 자동차 경주 (입체풍 원근 도로)
        ├── spot.js       # 🔍 틀린그림찾기 (Three.js 듀얼 디오라마 5스테이지)
        ├── sled.js       # 🛷 강아지 썰매
        ├── crowd.js      # 👑 왕좌 러너 (탑 로드 스타일 군단 러너)
        ├── action.js     # ⚔️ 동구 닌자 액션
        ├── blade.js      # 🌀 동구 블레이드 서바이벌 (회전 칼날 서바이벌 + 보스전)
        ├── rescue.js     # 👸 공주를 구하세요! (매치-3 × 물리 구출 퍼즐 6단계)
        ├── brick.js      # 🧱 동구 브릭 브레이커 (레트로 벽돌깨기 · 아이템 · 보스 스테이지)
        ├── merge.js      # 🍉 동구 후르츠 머지 (과일 합치기 물리 퍼즐 10단계)
        ├── fishing.js    # 🎣 동구 월척 낚시 (타이밍 게이지 · 물고기 도감 12종)
        ├── defender.js   # 👾 동구 갤럭시 디펜더 (갤러그풍 슈팅 · 웨이브 · 보너스 스테이지)
        ├── janggi.js     # 🀄 장기 (한국 장기 정통 규칙 · AI 3단계 · 차림 선택)
        ├── omok.js       # ⚫ 오목 (15×15 일반룰 · AI 3단계 · 선후공 선택)
        ├── billiards3.js # 🎱 3구 당구 (3쿠션 물리 엔진 · 당점 · 혼자/AI 대전)
        └── billiards4.js # 🔴 4구 당구 (빨간 공 2개 +10점 · 쿠션 보너스 · 파울 -10점)
```

## 로컬에서 실행

```bash
cd web-games
python3 -m http.server 8080
# 브라우저에서 http://localhost:8080/ 접속
```

## 광고 넣는 곳

`index.html`의 아래 두 영역을 광고 코드로 교체하면 됩니다. (상·하단 여백 확보 완료)

- 상단: `<div class="ad-slot ad-slot-top" data-ad="top"> ... </div>`
- 하단: `<div class="ad-slot ad-slot-bottom" data-ad="bottom"> ... </div>`

예: Google AdSense 반응형 광고를 넣을 때

```html
<div class="ad-slot ad-slot-top" data-ad="top">
  <ins class="adsbygoogle" style="display:block" data-ad-client="ca-pub-XXXXXXXX" data-ad-slot="XXXXXXXX" data-ad-format="auto" data-full-width-responsive="true"></ins>
  <script>(adsbygoogle = window.adsbygoogle || []).push({});</script>
</div>
```

`<head>`에 애드센스 확인 스크립트(`<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-XXXX" crossorigin="anonymous"></script>`)도 함께 추가하세요.
광고를 넣은 뒤에는 `css/style.css`의 `.ad-slot` 테두리·배경·최소 높이(`.ad-slot-top`, `.ad-slot-bottom`)를 광고 크기에 맞게 조정해 주세요.

## 출시 전에 바꿔야 할 것

1. `contact.html`의 **"이메일 준비 중"** → 실제 운영 이메일로 변경
2. `privacy.html` / `contact.html`의 `note` 박스(운영자 정보) → 상호·대표자·연락처 등으로 보완 후 안내 문구 삭제
3. 도메인을 연결하고 GitHub Pages 등에 배포
