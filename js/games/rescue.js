/* 동구 아케이드 — 게임 12: '공주를 구하세요!' (2026-12-26 pr9 4종 재미·2026-12-26 pr10 고디테일 로얄풍 비주얼 리뉴얼·2026-12-27 pr11 한 스테이지 = 위협 하나·2026-12-27 pr12 가시 벽 단계는 기둥 없는 열린 방·2026-12-27 pr13 전 단계 기둥 제거 + 우측 설명 패널 줄바꿈 보강·2026-12-28 pr14 공주 방 틀 1px 정렬 + 중복 설명 박스 정리·2026-12-28 pr15 가시 벽 반대쪽에서 다가오게 + 몹·벽 속도 상향)
   [pr15] '벽에 화살이 반대쪽에서 점점 와야하는거 아닌가? 공주 옆에서 오니까 오는 것처럼 안 보이는데' + '몹도 벽 화살도 오는 속도가 느리다 → 빠르게'
          · 가시 벽이 공주(326)의 오른쪽 옆에서 44px만 움직이던 것을, 방 왼쪽 끝(14, 공주 반대쪽)에서 시작해
            오른쪽 공주 쪽으로 260px 다가오게 뒤집었다(위협 0% 판 14..26·가시 끝 63.5 → 100% 판 274..286·가시 끝 323.5).
            판 높이·두께·레일/바닥 정렬(68..267, 두께 12)은 pr14 그대로 두고, 가시 원뿔만 오른쪽을 향하게 좌우 반전(SPR.coneR).
          · 위협 접근 속도에 THREAT_BOOST(×1.35) — 거대 뱀(1·4·7)·미니 보스(3·6·9·10)·강철 가시 벽(2·5·8)이 모두 약 35% 더 빠르게 다가온다.
   [pr14] '공주 있는 곳 디자인이 서로 어긋난다' → 기둥 없는 열린 한 방의 프레임을 DIO.room 치수 하나로 다시 맞물렸다.
          · 천장: 왼쪽 수로 굴의 둥근 곡선(바깥 r 29.2)에서 시작해 공주 방 오른쪽 끝(424)까지 이어지는 한 덩어리 금장 들보(y 41..60).
            그 아랫선(60)에 은색 안내 레일(60..68)이 방 왼쪽 끝(21.2)부터 강철 기둥(410)까지 한 줄로 붙는다.
          · 오른쪽 강철 기둥(410..424): 위 금장 캡을 레일과 같은 높이(60..68)로 맞추고, 몸통은 바닥 턱 윗선(267)에 딱 닿게
            줄였다. 레일 끝 롤러(지름 8.8)도 레일 높이에 맞춰 기둥 옆면에 붙인다. 가시 피스톤도 68..267 로 정확히 맞춘다.
          · 수로 S자 금장 리머: 오른쪽 끝을 공주 방 자갈 바닥 높이(136)에 수평으로 붙여 붕 뜨지 않게 하고,
            자갈 윗면(pileTopShown) 아래로 클립해 그려 자갈이 빠져나가 윗면이 내려가도 허공에 뜨지 않는다.
          · 벽돌 배경: 왼쪽 수로 굴과 공주 방 뒷벽을 같은 격자(24×11, y 60 시작)로 이어 칠하고 왼쪽만 어둡게 감는다.
          · 오른쪽 설명 박스: 프레임워크가 채우는 #game-guide 카드를 비워 숨기고 규칙 상자(.rs-hint) 하나만 짧게 남긴다.
   [pr13] '아직 벽 있는데?' → 1~10 전 단계(뱀·가시 벽·보스)에서 공주 방 왼쪽 나무·금장 기둥과 수문 아치를 모두 없애,
          pr12 의 열린 한 방 경로(open=true)를 전 스테이지에 그대로 적용한다. S자 자갈 수로가 한 방으로 이어지고,
          뱀은 터널에서 열린 방 안으로 그대로 기어 들어오고 보스는 수로 굴에 그대로 도사린다.
          우측 설명 패널(.rs-hint · #game-guide)은 overflow-wrap:break-word + min-width:0 + max-width:100% 로 어느 폭에서도 잘리지 않는다.
   [pr12] '공주 가운데 나무벽이 의미가 있나?' — 가시 벽(foe 'wall', 2·5·8단계)에서는 공주 방 왼쪽의 나무·금장 기둥과 수문 아치를 아예 그리지 않는다.
          S자 자갈 수로가 그대로 열린 넓은 공주 방으로 이어져 강철 가시 피스톤 벽을 정면으로 맞닥뜨린 한 방이 되고,
          자갈도 기둥이 있던 자리까지 빈틈·이음선 없이 이어서 채워진다. 뱀(1·4·7)·보스(3·6·9·10) 단계는 기존 기둥·수문 그대로.
   [pr11] '벽이든 슬라임이든 뱀이든 한 개만 오게' — 스테이지마다 위협을 딱 하나만 그린다.
          foe: 'snake' = 터널에서 수문·공주 방 쪽으로 기어 내려오는 거대 뱀 하나(위협 게이지 = 기어 내려온 길이),
               'wall'  = 오른쪽에서 밀려오는 강철 가시 피스톤 벽 하나(뱀·돌연체 없음),
               'boss'  = 수로 굴에 도사리는 미니 보스 하나(3·6·9·10단계, 뱀·가시 벽 없음).
          나머지 위협은 스테이지 캔버스에서 아예 그리지 않는다. 게임 규칙·밸런스(위협 속도·콤보 역전·보스 공격)는 pr10 그대로.
   [pr10] 고디테일 3D 음영 비주얼 전면 리뉴얼 — 황금 벽돌 성벽, 비늘 갑옷 뱀(용)이 감긴 S자 자갈 수로,
          컷아웃 공주 방 + 위협(%)만큼 밀려오는 강철 가시 피스톤 벽, 광택 세라믹 타일(왕관·루비·사파이어·클로버·자수정 별),
          자갈 스프라이트 8종, 금장 액자·아치 탈출문·횃불 화로. 모든 그림은 오프스크린 캔버스에 1회 캐시해 60fps 유지.
          (pr9 게임플레이 — 방해 블록·특수 블록·콤보 역전·미니 보스전·재배치·5초 힌트 — 는 100% 보존)
   [pr9] ① 방해 블록 — 🧊 얼음(1~2겹: 매치 줄 안·바로 옆 또는 특수 폭발에 한 겹씩 깨짐, 다 깨지면 블록도 사라짐),
            🔒 자물쇠(스왑 불가, 자기 색 3매치·특수 폭발에 해제 — 보석은 유지), 🪨 돌(매치·스왑 불가, 로켓·폭탄·무지개 폭발에만 부서짐).
            스테이지 1은 얼음 2칸 온보딩, 2~10단계로 갈수록 조합·밀도 상승.
         ② 특수 블록 — 4매치 직선 → 로켓(가로 매치는 그 줄, 세로 매치는 그 열 전체 관통), L/T 교차 → 포탄 폭탄(3×3, pr8 유지),
            5매치 직선 → 무지개 구슬(클릭 시 가장 많은 색 / 이웃 보석과 스왑 시 그 색 전부 제거). 셋 다 클릭·탭 즉시 발동, 연쇄 폭발.
         ③ 위협 가속 + 콤보 역전 — 상단 위협 게이지는 게이지가 찰수록 빨라지고(최대 +55%), 화면 테두리 위험 펄스 + 경보음.
            콤보 ×3부터 위협 게이지를 크게 되밀어 내고(COMBO ×3! 피버 연출·화면 진동·금빛 테두리) 제한 시간 스테이지는 시간을 돌려받는다.
         ④ 미니 보스전 — 3단계 얼음 슬라임(주기적 얼음), 6단계 철갑 고블린(자물쇠·돌), 9단계 어둠 기사(혼합), 10단계 드래곤 마왕(종합전).
            상단에 이름·HP바·공격 쿨타임·위협 게이지. 블록 제거·방해물 파괴·특수 폭발로 HP 감소 → 격파! → 자갈이 다 빠지면 클리어.
   [pr8] ① 폭탄 블록: 도화선 불꽃 + 맥동하는 금색/주황 발광 링 + 자기 색 띠의 진짜 폭탄 아이콘(일반 블록과 한눈에 구분).
   [pr8] ① 폭탄 블록: 도화선 불꽃 + 맥동하는 금색/주황 발광 링 + 자기 색 띠의 진짜 폭탄 아이콘(일반 블록과 한눈에 구분).
            폭탄을 클릭·탭하면 주변 3×3이 즉시 폭발(연쇄 폭탄 포함, 턴 1회 소모, 자갈 유입·돌무더기·공주 하강 동일).
            같은 색 3매치에 끼워 맞춰도 기존처럼 3×3 폭발.
         ② 5초 동안 조작이 없으면 지금 가능한 유효 스왑 2칸(폭탄이 있으면 폭탄 1칸)이 은은하게 반짝이는 힌트.
         ③ 재배치 판정: '일반 유효 3매치 0개 + 폭탄 0개'일 때만 자동 재배치(폭탄이 있으면 탭 폭발이 가능하므로 유지).
         ④ 우측 설명·HUD 잘림 방어 CSS(overflow-wrap·min-width:0·minmax 열) — 모든 뷰포트 0px.
   [pr7] 재배치(doShuffle): 희소·고립 보드면 남은 블록을 보드 가운데·아래 밀집 영역으로 빈 칸 없이 모아
   색을 다시 배치해 '직선 3매치 0 + 인접 스왑 유효 수 1개 이상'을 보장 (블록 3개는 구조상 불가능 → 정리 단계).
   자갈 돌무더기 위의 공주 × 매치-3 구출 퍼즐.
   · 상단 통로: 다리 바로 밑부터 퍼즐판 윗줄까지 자갈 돌무더기가 가득 차 있고, 공주는 그 돌무더기
     윗면 위에 서 있다(처음에는 높은 자리 — 자갈에 막혀 아래로 빠져나가지 못한다).
   · 하단 퍼즐판: 인접한 두 블록을 맞바꿔 가로·세로 3개 이상 직선 매치(4개 이상·L/T는 폭탄).
     맞춰진 블록은 사라지고 **새 블록은 채워지지 않는다** — 대신 돌무더기 윗면에서 자갈이
     빈자리로 쪼르르 흘러내려 3×3으로 앉는다.
   · 자갈이 빠져나간 만큼 **돌무더기 윗면이 통째로 고르게 한 계단씩 내려오고**, 공주는 그 윗면을
     따라 조금씩 함께 내려와 그 자리에 머무른다(한 번에 쭉 빠져나가지 않는다).
     빠져나간 만큼 다리 끝 판자가 접혀 열리고 탈출 문(EXIT %)도 함께 열린다.
   · 자갈이 모두 빠져나가면 공주가 맨 아래 열린 문(출구)으로 탈출 → 스테이지 클리어.
   · 위협(슬라임·바위·파도·유령·용…)은 블록·턴과 상관없이 **오직 흐른 시간에 따라서만**
     조금씩 조금씩 공주 쪽으로 다가온다(Esc 일시정지 중에는 시간·위협 모두 멈춤).
   · 이동 횟수 소진·제한 시간 초과, 또는 위협이 공주에게 닿으면 실패.
   · 오리지널 아트·UI: 다른 상용 게임의 이름·캐릭터·UI·음성을 사용하지 않는다. */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };

  /* ── 논리 좌표 430×690 (기존 세로 비율 0.623 유지 → 공용 레이아웃 CSS 호환) ── */
  var W = 430, H = 690;
  var BY = 274;                         // 상단 통로와 퍼즐판의 경계 y (퍼즐판 7~9행이 들어가도록 통로를 살짝 컴팩트하게)
  var CX0 = 14, CX1 = 416, CY0 = 8;     // 상단 통로 외벽
  var BEST_KEY = 'best_rescue';
  var TAU = Math.PI * 2;
  var PHYS_DT = 1 / 120;
  var SURGE_TIME = 2.1;                 // 마지막 기회·시간 초과 → 위협이 덮치기까지의 유예(자갈이 흘러내리는 동안은 멈춤)
  var PLAT = { y: 132, x1: 412 };                        // 다리 끝 높이·깃발 위치(공주는 돌무더기 윗면에 선다)
  var PIT_TOP = 136;                    // 다리 바로 밑 — 자갈 돌무더기 윗면의 시작 높이
  var PILE_BOTTOM = BY - 8;             // 돌무더기 윗면이 내려올 수 있는 맨 아래(퍼즐판 액자 윗면)
  var PRINCESS_X = 326;                 // 공주는 공주 방(오른쪽) 자갈 바닥 위에 서서 더미와 함께 내려온다
  var BRIDGE_FLAP_LEN = 96;             // 다리 끝 판자 4장이 조금씩 접혀 열리는 구간 길이
  var PEB_PER_CELL = 9;                 // 블록이 사라진 칸 하나로 흘러내리는 자갈 수(3×3)
  var PILE_SETTLE = 7.2;                // 돌무더기 윗면이 한 계단 내려앉는 속도(초당 수렴률)
  var STEP_T = 0.55;                    // 한 계단 내려올 때 공주가 휘청이며 내려오는 연출 시간(초)

  /* 매치-3 애니메이션 시간(초) */
  var ANIM_SWAP = 0.15;                 // 인접 두 블록 자리 교환
  var ANIM_POP = 0.2;                   // 맞춰진 블록 팡!
  var ANIM_FALL = 0.2;                  // 위 블록 낙하 (보충 없음 — 빈자리로 자갈이 흘러내린다)
  var ANIM_SHUF = 0.34;                 // 자동 셔플
  var HINT_IDLE = 5.0;                  // pr8: 5초 동안 조작이 없으면 유효 수 힌트를 은은하게 반짝인다
  var HINT_CYCLE = 2.6;                 // pr8: 힌트 후보가 여러 개면 이 간격으로 번갈아 보여 준다
  /* pr9: 방해 블록·특수 블록·위협 가속·콤보 역전·미니 보스전 */
  var DMG_BLOCK = 1, DMG_ICE = 1, DMG_LOCK = 1, DMG_STONE = 3, DMG_SPECIAL = 3, DMG_RAINBOW = 8;
  var THREAT_ACCEL = 0.55;              // 위협 가속: 게이지가 찰수록 최대 +55% 빨라진다
  var THREAT_BOOST = 1.35;              // pr15: 사용자 "몹도 벽 화살도 오는 속도가 느리다" → 위협(뱀·보스·가시 벽 공통) 접근 속도 +35%
  var COMBO_WINDOW = 3.0;               // 콤보 유지 시간(초) — 이 안에 다음 매치·특수 폭발(연쇄 포함)이 이어지면 콤보 +1
  var COMBO_REV = 0.07;                 // x3 콤보부터 위협 게이지를 되밀어 내는 양(×(combo-2), 최대 COMBO_REV_MAX)
  var COMBO_REV_MAX = 0.28;
  var THREAT_PULSE = 0.58;              // 이 이상이면 화면 가장자리 위협 펄스 + 경보음

  /* 탈출 연출 타임라인(초) — 문이 먼저 활짝 열린 뒤 공주가 천천히 미끄러져 들어간다 */
  var WIN_DOOR_T = 0.65;                // 0 → 문짝이 활짝 열림
  var WIN_HOP_START = 0.9;              // 활짝 열린 문·황금빛을 보여 준 뒤(0.65~0.9) 출발
  var WIN_HOP_END = 1.25;               // 발판 → 통로 입구로 폴짝 (0.35초)
  var WIN_SLIDE_END = 3.25;             // 빈 칸 통로를 타고 천천히 미끄럼 (2.0초)
  var WIN_ENTER_END = 3.75;             // 열린 문 안으로 쏙 (0.5초)
  var WIN_CLEAR_T = 3.85;               // 클리어 오버레이

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function easeOut(t) { t = clamp(t, 0, 1); return 1 - (1 - t) * (1 - t); }
  function easeInOut(t) { t = clamp(t, 0, 1); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  var FONT = '"Pretendard","Apple SD Gothic Neo","Malgun Gothic",system-ui,-apple-system,sans-serif';
  function font(ctx, size, weight) { ctx.font = (weight || 800) + ' ' + size + 'px ' + FONT; }

  /* 시드 고정 난수 (스테이지 퍼즐판 재현용) */
  function seededRng(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ── 블록 색 팔레트 (노랑·빨강·파랑·초록·보라) ─────────────── */
  var BLOCK_COLORS = [
    { base: '#ffc63a', hi: '#fff2a8', dark: '#d9870c', stroke: '#8a5400', shard: '#ffd95c', icon: 'crown' },
    { base: '#ff4f60', hi: '#ffc4ca', dark: '#c01c31', stroke: '#7c0f1f', shard: '#ff7582', icon: 'ruby' },
    { base: '#3f9bf0', hi: '#c2e6ff', dark: '#1b5fc0', stroke: '#0f3d7a', shard: '#79c0ff', icon: 'drop' },
    { base: '#3fc264', hi: '#c2f6c4', dark: '#18863a', stroke: '#0b5a24', shard: '#7fe397', icon: 'clover' },
    { base: '#9a6cf2', hi: '#dcc8ff', dark: '#5f33bd', stroke: '#3a1b80', shard: '#b995ff', icon: 'star' }
  ];

  /* ── 10개 스테이지 ─────────────────────────────────────────
     다리(추적자 통로)는 모두 발판 앞 [326,132]에서 끝나고, 그 아래 PIT_TOP~BY가 자갈 구덩이다.
     chaser: slime | boulder | wave | ghosts | dragon | bees | snowball | sandstorm | gearcart | combo
     timeToReach: 아무것도 안 해도 흐른 시간만으로 위협이 공주에게 닿기까지의 시간(초) — 순수 시간 압박
       (블록·턴과 무관. 사람이 보통 4~5초에 한 수 두고 클리어할 만큼 여유를 두되, 느긋하면 위협이 가까워지게)
     timeLimit: 모래시계 스테이지(5)는 남은 시간 자체가 제한 시간 */
  /* ── 10개 스테이지 ─────────────────────────────────────────
     다리(추적자 통로)는 모두 발판 앞 [326,132]에서 끝나고, 그 아래 PIT_TOP~BY가 자갈 구덩이다.
     chaser: slime | boulder | wave | ghosts | dragon | bees | snowball | sandstorm | gearcart | combo
     timeToReach: 아무것도 안 해도 흐른 시간만으로 위협이 공주에게 닿기까지의 시간(초) — 순수 시간 압박
       (pr9: 진행도에 따라 위협이 가속된다 · 콤보 역전으로 게이지를 되밀어 낼 수 있다)
     timeLimit: 모래시계 스테이지(5)는 남은 시간 자체가 제한 시간
     obst(pr9 방해 블록): ice(1겹 얼음) / ice2(2겹 얼음) / lock(자물쇠) / stone(돌) — 1단계 온보딩은 얼음 2칸만
     boss(pr9 미니 보스전): 3·6·9·10단계 — name·hp·atkEvery(초)·pattern(ice|lockstone|mixed|dragon)·kind(초상화) */
  /* pr11: 스테이지마다 위협은 딱 하나만 온다 — foe: 'snake'(뱀) | 'wall'(강철 가시 벽) | 'boss'(미니 보스).
     뱀 = 터널에서 수문·공주 방 쪽으로 기어 내려오는 거대 뱀 하나, 벽 = 공주 반대쪽(방 왼쪽 끝)에서 오른쪽 공주 쪽으로 다가오는 강철 가시 벽 하나,
     보스 = 수로 굴에 도사리는 미니 보스 하나(3·6·9·10단계). 나머지 위협은 그리지 않는다.
     (chaser 는 호환용으로 foe 와 같은 값을 둔다 · gulp = 게이지 100% 경보 문구 · caught = 실패 문구) */
  var STAGES = [
    { name: '뱀의 수로', hint: '거대 뱀을 피해 탈출하라!', foe: 'snake', chaser: 'snake', chaserName: '거대 뱀',
      gulp: '으악! 거대 뱀이 다 왔다!', caught: '거대 뱀에게 공주가 잡혔어요!',
      track: [[56, 130], [326, 132]],
      cols: 7, rows: 7, cell: 43, colors: 5, moves: 11, timeToReach: 72, seed: 1101,
      obst: { ice: 2, ice2: 0, lock: 0, stone: 0 } },
    { name: '가시 벽의 방', hint: '강철 가시 벽을 피해 탈출하라!', foe: 'wall', chaser: 'wall', chaserName: '강철 가시 벽',
      gulp: '으악! 강철 가시 벽이 다 밀려왔다!', caught: '강철 가시 벽에 공주가 깔렸어요!',
      track: [[56, 129], [140, 131], [230, 128], [326, 132]],
      cols: 8, rows: 8, cell: 38, colors: 5, moves: 12, timeToReach: 82, seed: 1202,
      obst: { ice: 3, ice2: 1, lock: 2, stone: 0 } },
    { name: '얼음 슬라임의 방', hint: '얼음 슬라임 보스를 물리쳐라!', foe: 'boss', chaser: 'boss', chaserName: '얼음 슬라임',
      gulp: '으악! 얼음 슬라임이 다 왔다!', caught: '얼음 슬라임에게 공주가 잡혔어요!',
      track: [[56, 131], [130, 128], [210, 132], [290, 129], [326, 132]],
      cols: 8, rows: 8, cell: 38, colors: 5, moves: 13, timeToReach: 88, seed: 1303,
      obst: { ice: 1, ice2: 4, lock: 1, stone: 0 },
      boss: { name: '얼음 슬라임', kind: 'ice', hp: 44, atkEvery: 10, pattern: 'ice' } },
    { name: '뱀의 회랑', hint: '거대 뱀을 피해 탈출하라!', foe: 'snake', chaser: 'snake', chaserName: '거대 뱀',
      gulp: '으악! 거대 뱀이 다 왔다!', caught: '거대 뱀에게 공주가 잡혔어요!',
      track: [[56, 129], [150, 131], [250, 129], [326, 132]],
      cols: 8, rows: 8, cell: 38, colors: 5, moves: 12, timeToReach: 84, seed: 1404,
      obst: { ice: 4, ice2: 1, lock: 3, stone: 2 } },
    { name: '모래시계의 방', hint: '가시 벽을 피해 제한 시간 안에 탈출하라!', foe: 'wall', chaser: 'wall', chaserName: '강철 가시 벽',
      gulp: '으악! 강철 가시 벽이 다 밀려왔다!', caught: '강철 가시 벽에 공주가 깔렸어요!',
      track: [[56, 130], [140, 128], [230, 132], [310, 129], [326, 132]],
      cols: 8, rows: 8, cell: 38, colors: 5, moves: 0, timeLimit: 88, seed: 1505,   // pr15: 위협 속도 +35%에 맞춰 모래시계 제한 시간 74→88(실제 43.6→51.8초 vs pr14 58.8초)로 클리어 여유 유지
      obst: { ice: 3, ice2: 1, lock: 2, stone: 2 } },
    { name: '철갑 고블린의 방', hint: '철갑 고블린 보스를 물리쳐라!', foe: 'boss', chaser: 'boss', chaserName: '철갑 고블린',
      gulp: '으악! 철갑 고블린이 다 왔다!', caught: '철갑 고블린에게 공주가 잡혔어요!',
      track: [[56, 129], [140, 131], [230, 128], [300, 131], [326, 132]],
      cols: 8, rows: 8, cell: 38, colors: 5, moves: 14, timeToReach: 86, seed: 1606,
      obst: { ice: 2, ice2: 1, lock: 4, stone: 3 },
      boss: { name: '철갑 고블린', kind: 'goblin', hp: 48, atkEvery: 9.5, pattern: 'lockstone' } },
    { name: '뱀의 성탑', hint: '거대 뱀을 피해 탈출하라!', foe: 'snake', chaser: 'snake', chaserName: '거대 뱀',
      gulp: '으악! 거대 뱀이 다 왔다!', caught: '거대 뱀에게 공주가 잡혔어요!',
      track: [[56, 131], [140, 128], [240, 132], [326, 132]],
      cols: 9, rows: 8, cell: 38, colors: 5, moves: 14, timeToReach: 88, seed: 1707,
      obst: { ice: 4, ice2: 2, lock: 4, stone: 3 } },
    { name: '가시 벽의 성탑', hint: '강철 가시 벽을 피해 탈출하라!', foe: 'wall', chaser: 'wall', chaserName: '강철 가시 벽',
      gulp: '으악! 강철 가시 벽이 다 밀려왔다!', caught: '강철 가시 벽에 공주가 깔렸어요!',
      track: [[56, 129], [150, 131], [260, 128], [326, 132]],
      cols: 9, rows: 9, cell: 34, colors: 5, moves: 18, timeToReach: 106, seed: 1808,
      obst: { ice: 4, ice2: 2, lock: 5, stone: 4 } },
    { name: '어둠 기사의 방', hint: '어둠 기사 보스를 물리쳐라!', foe: 'boss', chaser: 'boss', chaserName: '어둠 기사',
      gulp: '으악! 어둠 기사가 다 왔다!', caught: '어둠 기사에게 공주가 잡혔어요!',
      track: [[56, 131], [130, 128], [220, 132], [300, 129], [326, 132]],
      cols: 9, rows: 8, cell: 38, colors: 5, moves: 15, timeToReach: 84, seed: 1909,
      obst: { ice: 3, ice2: 1, lock: 5, stone: 4 },
      boss: { name: '어둠 기사', kind: 'knight', hp: 52, atkEvery: 9, pattern: 'mixed' } },
    { name: '마왕의 방', hint: '드래곤 마왕을 물리쳐라!', foe: 'boss', chaser: 'boss', chaserName: '드래곤 마왕',
      gulp: '으악! 드래곤 마왕이 다 왔다!', caught: '드래곤 마왕에게 공주가 잡혔어요!',
      track: [[56, 129], [140, 131], [230, 128], [320, 130], [326, 132]],
      cols: 9, rows: 9, cell: 34, colors: 5, moves: 19, timeToReach: 110, seed: 2010,
      obst: { ice: 3, ice2: 2, lock: 5, stone: 5 },
      boss: { name: '드래곤 마왕', kind: 'dragon', hp: 60, atkEvery: 8.5, pattern: 'dragon' } }
  ];

  /* ── 모듈 자체 스타일 (밝고 따뜻한 카툰 톤) ───────────────── */
  var CSS = [
    '.rs-root{position:relative;width:100%;max-width:100%;min-width:0;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;gap:8px}',
    '.rs-root>*{min-width:0;max-width:100%;box-sizing:border-box}',
    '.rs-stage-wrap{position:relative;width:100%;max-width:430px;margin:0 auto;border-radius:18px;overflow:hidden;',
    'background:#ffe9c9;border:2px solid #9c6a39;box-shadow:0 0 0 1px rgba(255,214,140,.35),0 16px 34px rgba(0,0,0,.5)}',
    '.rs-canvas{display:block;width:100%;height:auto;border-radius:16px;touch-action:none;',
    '-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;cursor:pointer}',
    '.rs-banner{position:absolute;left:50%;top:27%;transform:translate(-50%,-50%) scale(.9);opacity:0;z-index:8;',
    'pointer-events:none;white-space:nowrap;font-weight:900;font-size:18px;letter-spacing:-.02em;color:#5a3210;',
    'padding:7px 16px;border-radius:999px;background:rgba(255,249,232,.96);border:2px solid #e0a04a;',
    'box-shadow:0 4px 0 #b8792f,0 8px 18px rgba(90,50,10,.25);transition:opacity .22s ease,transform .22s ease}',
    '.rs-banner.show{opacity:1;transform:translate(-50%,-50%) scale(1)}',
    '.rs-banner.clear{top:15%;color:#17633a;border-color:#4fc47a;box-shadow:0 4px 0 #2f9456}',
    '.rs-banner.bad{color:#a11f33;border-color:#ff8a9a;box-shadow:0 4px 0 #c93a50}',
    '.rs-stage-wrap .result-overlay{border-radius:16px}',
    '.rs-stage-wrap .result-overlay h3{font-size:clamp(20px,5.4vw,26px)}',
    '.rs-stage-wrap .result-overlay .big{font-size:clamp(22px,6vw,30px);margin-bottom:10px}',
    '.rs-stage-wrap .result-overlay p{margin:0 0 10px;font-size:13px}',
    '.rs-hint{margin:0;font-size:12.5px;line-height:1.65;color:#ffe6c2;text-align:center;max-width:100%;min-width:0;box-sizing:border-box;overflow-wrap:break-word;word-break:keep-all;white-space:normal;padding:0 2px}',
    '.rs-hint b{color:#ffd95c}',
    /* pr14: 오른쪽 설명 박스 중복 제거 — 이 게임(.rs-root)이 떠 있을 때 비워 둔 #game-guide 카드는 2단·모바일·큰 화면(전체화면) 어디서도 표시하지 않는다 */
    'body.in-game #game-view:has(.rs-root) #game-guide.rs-guide-off,body.in-game #game-view:has(.rs-root) #game-guide:empty{display:none !important}',
    /* pr14: 단일 규칙 상자(.rs-hint)가 우측 열·화면 밖으로 절대 넘치지 않게 */
    'body.in-game #game-view:has(.rs-root) .rs-hint{max-width:100%;min-width:0;box-sizing:border-box;overflow-wrap:break-word;word-break:keep-all}',
    /* pr8 패널 잘림 방어: 우측 힌트·게임방법 상자는 열 폭 안에서만 줄바꿈되고 절대 밖으로 넘치지 않는다 */
    '@media (min-width:860px){',
    'body.in-game #game-view .rs-root{grid-template-columns:minmax(0,1fr) minmax(0,var(--aside-w,248px)) !important;min-width:0;max-width:100%;overflow-x:clip}',
    'body.in-game #game-view .rs-root > .rs-hint{grid-column:2;width:100%;max-width:100%;min-width:0;justify-self:stretch;box-sizing:border-box;white-space:normal;overflow-wrap:break-word;word-break:keep-all}',
    'body.in-game #game-view .rs-root > #game-guide{grid-column:2;width:100%;max-width:100%;min-width:0;box-sizing:border-box;white-space:normal;overflow-wrap:break-word;word-break:keep-all}',
    '}',
    /* 상단 HUD(한 줄 바): 글자가 커지거나 창이 좁아도 줄바꿈으로만 줄고 절대 잘리지 않게.
       rescue 화면(.rs-root 가 있는 .game-shell)에만 적용되어 다른 게임 HUD 는 건드리지 않는다. */
    'body.in-game .game-shell:has(.rs-root) > .hud.game-hudbar{flex-wrap:wrap !important;max-width:100%;min-width:0}',
    'body.in-game .game-shell:has(.rs-root) > .hud.game-hudbar .pill{min-width:0;max-width:100%;flex:0 1 auto}',
    'body.in-game .game-shell:has(.rs-root) > .hud.game-hudbar .pill .lbl,body.in-game .game-shell:has(.rs-root) > .hud.game-hudbar .pill .val{white-space:nowrap}',
    '@media (max-width:520px){',
    '.rs-banner{font-size:14px;padding:5px 12px}',
    '.rs-hint{font-size:11.5px}',
    '.rs-stage-wrap .result-overlay p{font-size:12px}',
    '.rs-stage-wrap .result-overlay .btn{padding:8px 12px;font-size:13px}',
    '}',
    '@media (prefers-reduced-motion:reduce){.rs-banner{transition:none}}'
  ].join('');

  function ensureStyle() {
    if (typeof document === 'undefined' || document.getElementById('rs-style')) return;
    var s = document.createElement('style');
    s.id = 'rs-style';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  /* ── 곡선 헬퍼 ─────────────────────────────────────────── */
  function qbez(p0, p1, p2, n) {
    var out = [];
    for (var i = 0; i <= n; i++) {
      var t = i / n, u = 1 - t;
      out.push([u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]);
    }
    return out;
  }

  /* ── 스테이지 기하(외벽·다리 통로·자갈 구덩이) ─────────────
     다리 바로 밑(PIT_TOP)부터 퍼즐판 윗줄(BY)까지가 자갈이 꽉 차는 구덩이다. */
  function buildGeom(st) {
    var cell = st.cell, cols = st.cols, rows = st.rows;
    var BW = cols * cell, BX = Math.round((W - BW) / 2);
    var BH = rows * cell, BB = BY + BH;
    var walls = [], circles = [], plugs = [];

    function seg(x1, y1, x2, y2, r, deck) {
      var w = { x1: x1, y1: y1, x2: x2, y2: y2, r: r || 4 };
      if (deck) w.deck = 1;
      walls.push(w);
      return w;
    }
    function poly(pts, r, deck) { for (var i = 0; i < pts.length - 1; i++) seg(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], r || 4, deck); }

    /* 구덩이 외벽 · 바닥 턱 · 퍼즐판 옆벽 */
    seg(CX0, CY0, CX0, BY, 5);
    seg(CX1, CY0, CX1, BY, 5);
    seg(CX0, CY0, CX1, CY0, 5);
    seg(CX0, BY, BX, BY, 5);
    seg(BX + BW, BY, CX1, BY, 5);
    seg(BX, BY, BX, BB, 4);
    seg(BX + BW, BY, BX + BW, BB, 4);
    /* 좌우 아래 모서리 곡선 (구덩이 바닥이 퍼즐판 폭으로 오므라든다) */
    poly(qbez([CX0, 238], [CX0, 264], [BX, BY], 6), 5);
    poly(qbez([CX1, 238], [CX1, 264], [BX + BW, BY], 6), 5);

    /* pr10: 위협 추적자는 왼쪽 자갈 수로를 따라 흘러내려와 공주 방 수문 앞으로 다가온다 */
    var track = CHASER_PATH;

    return {
      cell: cell, cols: cols, rows: rows, BW: BW, BX: BX, BH: BH, BB: BB,
      walls: walls, circles: circles, plugs: plugs, track: track
    };
  }

  /* ── 직선 매치 판정: 가로 3개 이상 또는 세로 3개 이상 "직선"만 인정 ──
     (대각선·ㄱ자·덩어리 연결은 매치가 아니다) */
  function scanLines(g, cols, rows) {
    var marks = {}, runs = [], r, c, k;
    for (r = 0; r < rows; r++) {
      c = 0;
      while (c < cols) {
        var co = g[r][c];
        if (!co || co.c == null) { c++; continue; }
        var c2 = c + 1;
        while (c2 < cols && g[r][c2] && g[r][c2].c === co.c) c2++;
        if (c2 - c >= 3) {
          var cells = [];
          for (k = c; k < c2; k++) { cells.push([r, k]); marks[r * cols + k] = 1; }
          runs.push({ dir: 'h', cells: cells, c: co.c, len: c2 - c });
        }
        c = c2;
      }
    }
    for (c = 0; c < cols; c++) {
      r = 0;
      while (r < rows) {
        var v = g[r][c];
        if (!v || v.c == null) { r++; continue; }
        var r2 = r + 1;
        while (r2 < rows && g[r2][c] && g[r2][c].c === v.c) r2++;
        if (r2 - r >= 3) {
          var vc = [];
          for (k = r; k < r2; k++) { vc.push([k, c]); marks[k * cols + c] = 1; }
          runs.push({ dir: 'v', cells: vc, c: v.c, len: r2 - r });
        }
        r = r2;
      }
    }
    var keys = [];
    for (var key in marks) keys.push(Number(key));
    return { marks: marks, runs: runs, keys: keys };
  }

  /* pr9: 칸 판별 —
     · isColorCell: 색을 가진 칸(일반·얼음·자물쇠·폭탄·로켓). 돌·자갈·무지개(c null)는 아니다
     · isSwappable: 스왑 가능한 칸(자물쇠는 스왑 불가, 무지개는 따로 처리)
     · isTapSpecial: 클릭하면 바로 발동하는 특수 블록(폭탄·로켓·무지개) */
  function isColorCell(co) { return !!co && co.c != null && co.t !== 'peb'; }
  function isSwappable(co) { return !!co && co.c != null && co.t !== 'peb' && !co.lock; }
  function isTapSpecial(co) { return !!co && (co.t === 'bomb' || co.t === 'rocket' || co.t === 'rainbow'); }

  /* 인접 두 블록을 맞바꿔 직선 3+ 매치가 생기는 "유효 수" 목록 (+ 무지개 구슬은 이웃 아무 보석과 교환 가능) */
  function findValidMoves(g, cols, rows) {
    var out = [], r, c;
    function tryPair(r1, c1, r2, c2) {
      var t = g[r1][c1]; g[r1][c1] = g[r2][c2]; g[r2][c2] = t;
      var ok = scanLines(g, cols, rows).keys.length > 0;
      t = g[r1][c1]; g[r1][c1] = g[r2][c2]; g[r2][c2] = t;
      if (ok) out.push([r1, c1, r2, c2]);
    }
    for (r = 0; r < rows; r++) {
      for (c = 0; c < cols; c++) {
        var a = g[r][c];
        if (!a) continue;
        if (a.t === 'rainbow') {
          if (c + 1 < cols && isSwappable(g[r][c + 1])) out.push([r, c, r, c + 1]);
          if (r + 1 < rows && isSwappable(g[r + 1][c])) out.push([r, c, r + 1, c]);
          continue;
        }
        if (!isSwappable(a)) continue;                 // 자물쇠·돌·자갈은 스왑 불가
        if (c + 1 < cols && isSwappable(g[r][c + 1])) tryPair(r, c, r, c + 1);
        if (r + 1 < rows && isSwappable(g[r + 1][c])) tryPair(r, c, r + 1, c);
      }
    }
    return out;
  }
  function hasValidMove(g, cols, rows) { return findValidMoves(g, cols, rows).length > 0; }

  /* pr9: 폭탄·로켓·무지개 구슬(탭하면 바로 터지는 특수 블록)도 '할 수 있는 수'다 */
  function findBombCells(g, cols, rows) {
    var out = [], r, c;
    for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) {
      var co = g[r][c];
      if (co && (co.t === 'bomb' || co.t === 'rocket' || co.t === 'rainbow')) out.push([r, c]);
    }
    return out;
  }
  function anyBomb(g, cols, rows) { return findBombCells(g, cols, rows).length > 0; }
  /* 일반 3매치 스왑 1개 이상 또는 특수 블록 1개 이상 → 아직 할 수 있는 수가 있다 */
  function hasAnyMove(g, cols, rows) { return hasValidMove(g, cols, rows) || anyBomb(g, cols, rows); }
  /* ── 퍼즐판 생성: 시작부터 가로·세로 3개 이상 붙은 블록 0건 + 유효 수 1개 이상 보장 ── */
  function makeBoard(cols, rows, colors, seed) {
    var rng = seededRng(seed);
    var g, r, c, attempt, tries, col;
    function build() {
      var out = [];
      for (r = 0; r < rows; r++) {
        out.push([]);
        for (c = 0; c < cols; c++) {
          tries = 0;
          do {
            col = (rng() * colors) | 0;
            tries++;
          } while (tries < 60 && (
            (c >= 2 && out[r][c - 1].c === col && out[r][c - 2].c === col) ||
            (r >= 2 && out[r - 1][c].c === col && out[r - 2][c].c === col)));
          if (tries >= 60) col = (col + 1 + ((rng() * (colors - 1)) | 0)) % colors;
          out[r].push({ t: 'block', c: col, born: 0 });
        }
      }
      return out;
    }
    for (attempt = 0; attempt < 80; attempt++) {
      g = build();
      if (scanLines(g, cols, rows).keys.length === 0 && hasValidMove(g, cols, rows)) return g;
    }
    /* 극히 드문 실패 대비: 프리매치가 있으면 규칙적으로 색을 흔들어 제거 */
    g = build();
    for (var fix = 0; fix < 200 && (scanLines(g, cols, rows).keys.length > 0 || !hasValidMove(g, cols, rows)); fix++) {
      var rr = (rng() * rows) | 0, cc = (rng() * cols) | 0;
      g[rr][cc].c = (g[rr][cc].c + 1 + ((rng() * (colors - 1)) | 0)) % colors;
    }
    return g;
  }

  /* ── pr9: 스테이지별 방해 블록 배치(시드 고정) ──
     얼음(1겹·2겹)·자물쇠·돌을 보드 가운데 영역에 고르게 깐다.
     배치 뒤에도 '직선 0 + 할 수 있는 수 1개 이상'이어야 한다(아니면 자리를 다시 뽑는다). */
  function placeObstacles(grid, st, seed) {
    var o = st.obst;
    if (!o) return true;
    var cols = st.cols, rows = st.rows, r, c;
    var base = [];
    for (r = 0; r < rows; r++) { base.push([]); for (c = 0; c < cols; c++) base[r].push(grid[r][c]); }
    function attempt(a) {
      for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) {
        var b = base[r][c];
        if (b) { b.ice = 0; b.lock = false; }
        grid[r][c] = b;
      }
      var rng = seededRng((seed * 7 + a * 131 + 977) >>> 0);
      var pool = [];
      for (r = 1; r < rows - 1; r++) for (c = 0; c < cols; c++) pool.push([r, c]);
      for (var i = pool.length - 1; i > 0; i--) { var j = (rng() * (i + 1)) | 0; var tt = pool[i]; pool[i] = pool[j]; pool[j] = tt; }
      var stoneLeft = o.stone || 0, lockLeft = o.lock || 0, ice2Left = o.ice2 || 0, iceLeft = o.ice || 0;
      var need = stoneLeft + lockLeft + ice2Left + iceLeft, placed = 0, k = 0;
      while (k < pool.length && placed < need) {
        var rc = pool[k++], rr = rc[0], cc = rc[1], co = grid[rr][cc];
        if (!co || co.t !== 'block' || co.ice || co.lock) continue;
        if (stoneLeft > 0) { grid[rr][cc] = { t: 'stone', c: null, born: 0 }; stoneLeft--; }
        else if (lockLeft > 0) { co.lock = true; lockLeft--; }
        else if (ice2Left > 0) { co.ice = 2; ice2Left--; }
        else if (iceLeft > 0) { co.ice = 1; iceLeft--; }
        else break;
        placed++;
      }
      return placed > 0 && hasAnyMove(grid, cols, rows) && scanLines(grid, cols, rows).keys.length === 0;
    }
    for (var a = 0; a < 40; a++) if (attempt(a)) return true;
    attempt(0);
    return false;
  }

  /* ── 자갈 돌무더기: 다리 바로 밑(PIT_TOP)부터 퍼즐판 윗줄(BY)까지 가득 찬 돌무더기 ──
     입자 하나하나의 물리 대신, 윗면이 통째로 고르게 내려오는 "돌무더기" 한 덩어리로 다룬다.
     퍼즐판 한 칸(cell)에 3×3(9개)가 들어가도록 자갈 지름 = cell/3 (r = cell/6) 육각 격자. ── */
  function makePile(st, geom) {
    var r = geom.cell / 6, d = r * 2;
    var xL = CX0 + 6 + r + 0.5, xR = CX1 - 6 - r - 0.5;
    var span = xR - xL;
    var n = Math.floor(span / d) + 1;            // 한 줄에 들어가는 최대 개수
    var sx = n > 1 ? span / (n - 1) : 0;
    var rowH = d * 0.8660254;
    /* 세로 줄 수: 꼭대기(PIT_TOP + r)부터 바닥(BY - r)까지 꽉 차도록(살짝 압축해서 빈틈 없이) */
    var rows = Math.max(2, Math.ceil((BY - PIT_TOP - 2 * r) / rowH) + 1);
    var sy = (BY - PIT_TOP - 2 * r) / (rows - 1);
    var count = 0;
    for (var k = 0; k < rows; k++) count += (k % 2 === 0) ? n : (n - 1);
    return { r: r, n: n, sx: sx, sy: sy, rows: rows, xL: xL, xR: xR, count: count };
  }
  function pileHash(a, b) {
    var h = (a * 374761393 + b * 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0);
  }

  /* ── 흘러내리는 자갈(블록이 사라진 칸으로 날아가 3×3으로 앉는다) ──
     돌무더기 윗면에서 출발해 목표 칸 자리로 포물선을 그리며 떨어진다. ── */
  function stepPour(state, dt) {
    var arr = state.pour;
    for (var i = arr.length - 1; i >= 0; i--) {
      var p = arr[i];
      p.px = p.x; p.py = p.y;
      if (p.delay > 0) { p.delay -= dt; continue; }
      p.vy = Math.min(700, p.vy + 1550 * dt);
      p.vx += (p.tx - p.x) * 260 * dt;
      p.vx *= 0.86;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.ang += (p.vy * dt) / p.r * 0.8;
      if (p.y >= p.ty) {
        /* 목표 칸 자리에 쏙 — 그 칸의 자갈이 다 모이면 칸이 반짝하며 채워진다 */
        p.x = p.tx; p.y = p.ty;
        arr.splice(i, 1);
        if (p.cell) {
          p.cell.landed++;
          if (p.cell.landed >= p.cell.n) { p.cell.ready = true; p.cell.born = 0; }
        }
        if (state.pourPending > 0) state.pourPending--;
        state.pourGlowT = 0.5;
        state.fx.push({ type: 'dot', x: p.tx, y: p.ty, vx: rand(-40, 40), vy: rand(-60, -10), life: 0, max: 0.25, col: '#fff0cf', size: 2.2, grav: 200 });
        if (state.sfxCd <= 0) { SND.play('drop'); state.sfxCd = 0.05; }
      }
    }
  }


  /* ══════════════════════════════════════════════════════════
     그리기 (ctx는 mount 안에서 전달되는 모듈 변수)
     ══════════════════════════════════════════════════════════ */
  var ctx = null;

  var PEBBLE_TONES = [
    ['#ece5d8', '#bcb4a5', '#8d8578'],
    ['#dfd8cb', '#aaa295', '#7b7366'],
    ['#d4ccbf', '#a1998b', '#716a5e'],
    ['#efe8dc', '#c4bcae', '#958c7f'],
    ['#cdc5b7', '#999183', '#6c6459']
  ];

  /* ══════════════════════════════════════════════════════════
     pr10 — 고디테일 로얄풍 렌더러 (2026-12-26)
     화면 구성 (위→아래):
       · 황금 벽돌 성벽 배경
       · 왼쪽 터널 굴: 비늘 갑옷 뱀(원작 용)이 감긴 S자 자갈 수로 → 자갈이 콸콸 흘러내려
         공주 방 왼쪽 수문으로 이어지고, 퍼즐판 바로 위 자갈 저수지로 쏟아진다
       · 오른쪽 컷아웃 공주 방: 오른쪽 벽에서 강철 가시 피스톤 벽이 위협(%)만큼 밀려온다
       · 광택 나는 우윳빛 세라믹 매치-3 타일 (보석 아이콘: 왕관·루비·사파이어·클로버·자수정 별)
       · 바닥 배수 수로와 금빛 탈출문
     정적 배경(벽돌·터널·방 내부)과 금장 테두리는 오프스크린 캔버스에 한 번만 그려 캐시한다.
     ══════════════════════════════════════════════════════════ */

  var LS = (typeof window !== 'undefined' && window.devicePixelRatio) ? Math.min(2.5, Math.max(1, window.devicePixelRatio)) : 2;   // 정적 레이어 해상도 배율 = 캔버스 dpr (1:1 블릿으로 빠르게)
  var DIO = {
    cav:  { x0: 10, y0: 44, x1: 254, y1: 274, r: 26 },          // 왼쪽 터널 굴 (용 + 자갈 수로)
    ch:   { x0: 244, y0: 44, x1: 424, y1: 274, lintel: 16 },    // 공주 방 외곽 (상인방 y 44..60)
    chIn: { x0: 262, y0: 60, x1: 410, y1: 274 },                // 공주 방 안쪽
    sl:   { x0: 248, y0: 148, x1: 268, y1: 254, r: 9 },         // 왼쪽 기둥의 수문 아치 (자갈 통로)
    openX: 254,                                                 // pr12: 가시 벽 단계(기둥 없음) — 공주 방이 왼쪽 수로 굴 경계까지 열린다
    /* pr14: 기둥 없는 열린 한 방의 통일 치수 — 천장 금장 들보·은색 레일·강철 기둥·바닥 턱이 1px 단위로 맞물린다 */
    room: { x0: 13.2, x1: 410, x2: 424, yBeam: 41, yCeil: 60, yRail: 68, yFloor: 267,
            beamArc: 29.2, beamCx: 36, beamCy: 70.2, inR: 8 },
    /* 수로 위쪽 S자 윤곽 (오른쪽 → 왼쪽 → 아래). 이 선 아래가 자갈이 차는 수로다.
       pr14: 오른쪽 끝을 공주 방 자갈 바닥 높이(PIT_TOP=136)에 수평으로 붙여 수로가 허공에 붕 뜨지 않게 맞췄다 */
    edge: [[252, 136], [226, 134], [200, 150], [178, 163], [154, 168], [120, 146], [88, 136], [54, 150], [28, 184], [14, 230], [10, 274]]
  };
  /* 추적자가 따라 흘러내려 오는 자갈 수로 길 — 수문 앞에서 끝난다 */
  var CHASER_PATH = [[128, 172], [92, 186], [68, 210], [68, 234], [94, 250], [140, 252], [190, 248], [230, 238], [250, 208]];
  /* pr15: 가시 벽은 공주(326)의 반대쪽 = 방 왼쪽 끝에서 시작해 오른쪽 공주 쪽으로 다가온다.
     위협 0%: 판 14..26 · 가시 끝 63.5 → 위협 100%: 판 274..286 · 가시 끝 323.5 (공주 몸통 303..349) */
  var WALL_X0 = 14;                            // 위협 0%일 때 가시 벽 판의 왼쪽 x (방 왼쪽 끝 금장 관 안쪽)
  var WALL_TRAVEL = 260;                       // 위협 100%까지 오른쪽으로 다가오는 거리(px)
  var WALL_W = 12;                             // 가시 벽 판 두께 (pr14 그대로)
  var SPR = {};                                // 오프스크린 캐시

  function colShade(hex, f) {
    var n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    r = Math.max(0, Math.min(255, Math.round(r * f)));
    g = Math.max(0, Math.min(255, Math.round(g * f)));
    b = Math.max(0, Math.min(255, Math.round(b * f)));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }
  function colMix(a, b, t) {
    var na = parseInt(a.slice(1), 16), nb = parseInt(b.slice(1), 16);
    var r = Math.round(((na >> 16) & 255) * (1 - t) + ((nb >> 16) & 255) * t);
    var g = Math.round(((na >> 8) & 255) * (1 - t) + ((nb >> 8) & 255) * t);
    var bl = Math.round((na & 255) * (1 - t) + (nb & 255) * t);
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  }
  function rgba(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function makeCanvas(w, h) {
    var cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(w)); cv.height = Math.max(1, Math.round(h));
    return cv;
  }
  /* 폴리라인 → 부드러운 2차 베지어 경로 (각 꼭짓점을 제어점으로) */
  function smoothPath(c, pts, ox, oy) {
    ox = ox || 0; oy = oy || 0;
    c.moveTo(pts[0][0] + ox, pts[0][1] + oy);
    for (var i = 1; i < pts.length - 1; i++) {
      var mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
      c.quadraticCurveTo(pts[i][0] + ox, pts[i][1] + oy, mx + ox, my + oy);
    }
    var l = pts[pts.length - 1];
    c.lineTo(l[0] + ox, l[1] + oy);
  }
  function sampleSmooth(pts, segN) {
    segN = segN || 6;
    var out = [pts[0].slice()], cur = pts[0];
    for (var i = 1; i < pts.length - 1; i++) {
      var cxp = pts[i][0], cyp = pts[i][1];
      var mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
      for (var k = 1; k <= segN; k++) {
        var t = k / segN, u = 1 - t;
        out.push([u * u * cur[0] + 2 * u * t * cxp + t * t * mx, u * u * cur[1] + 2 * u * t * cyp + t * t * my]);
      }
      cur = [mx, my];
    }
    out.push(pts[pts.length - 1].slice());
    return out;
  }
  var _EDGE_LUT = null;
  function edgeYAt(x) {
    if (!_EDGE_LUT) _EDGE_LUT = sampleSmooth(DIO.edge, 8);
    var p = _EDGE_LUT;
    if (x >= p[0][0]) return p[0][1];
    for (var i = 0; i < p.length - 1; i++) {
      if (p[i][0] >= x && p[i + 1][0] <= x) {
        var dx = p[i + 1][0] - p[i][0];
        var t = dx === 0 ? 0 : (x - p[i][0]) / dx;
        return p[i][1] + (p[i + 1][1] - p[i][1]) * t;
      }
    }
    return p[p.length - 1][1];
  }
  /* 자갈이 찰 수 있는 영역(수로 S자 + 공주 방 바닥 + 수문) — 클리핑용 패스 (모든 하위 경로 같은 도는 방향)
     pr12: open=true(가시 벽 단계)면 기둥·수문이 없으니 수로 끝(e[0][0])에서 공주 방 끝(q.x1)까지 기둥 자리째 한 덩어리로 잇는다 */
  function pebRegionPath(open) {
    var e = DIO.edge;
    ctx.beginPath();
    ctx.moveTo(e[0][0], e[0][1]);
    for (var i = 1; i < e.length - 1; i++) {
      var mx = (e[i][0] + e[i + 1][0]) / 2, my = (e[i][1] + e[i + 1][1]) / 2;
      ctx.quadraticCurveTo(e[i][0], e[i][1], mx, my);
    }
    var last = e[e.length - 1];
    ctx.lineTo(last[0], last[1]);
    ctx.lineTo(e[0][0], BY);
    ctx.closePath();
    var q = DIO.chIn;
    var rx0 = open ? e[0][0] : q.x0;
    ctx.moveTo(rx0, q.y0); ctx.lineTo(rx0, q.y1); ctx.lineTo(q.x1, q.y1); ctx.lineTo(q.x1, q.y0); ctx.closePath();
    if (!open) {
      var s = DIO.sl;
      ctx.moveTo(s.x0, s.y0); ctx.lineTo(s.x0, s.y1); ctx.lineTo(s.x1, s.y1); ctx.lineTo(s.x1, s.y0); ctx.closePath();
    }
  }
  function inPebRegion(x, y, open) {
    if (y >= BY) return false;
    if (x >= 10 && x <= 252 && y >= edgeYAt(x) - 1.5) return true;
    var q = DIO.chIn;
    if (x >= (open ? 252 : q.x0) && x <= q.x1 && y >= q.y0) return true;
    if (!open) {
      var s = DIO.sl;
      if (x >= s.x0 && x <= s.x1 && y >= s.y0 && y <= s.y1) return true;
    }
    return false;
  }
  /* 위쪽 두 모서리만 둥근 사각형 경로 (수문 아치 등) */
  function roundTop(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x, y + h);
    c.lineTo(x, y + r);
    c.arcTo(x, y, x + r, y, r);
    c.lineTo(x + w - r, y);
    c.arcTo(x + w, y, x + w, y + r, r);
    c.lineTo(x + w, y + h);
    c.closePath();
  }
  /* 다각형 별 */
  function starPath(c, cx, cy, R, r, n, rot) {
    n = n || 5; rot = rot == null ? -Math.PI / 2 : rot;
    c.beginPath();
    for (var i = 0; i < n * 2; i++) {
      var a = rot + i * Math.PI / n, rad = i % 2 ? r : R;
      var x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad;
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.closePath();
  }

  /* ══════════════════════════════════════════════════════════
     배경 레이어 — 황금 벽돌 성벽 + 왼쪽 터널 굴 + 공주 방 내부 (정적, 1회 렌더)
     ══════════════════════════════════════════════════════════ */
  var BRICK_PAL = ['#c67a2a', '#bd6f22', '#cf8935', '#b4671f', '#d1903f', '#aa5f1c', '#c37a30'];
  var BRICK_MORTAR = '#57310f';

  function paintBricks(c, x0, y0, x1, y1, bw, bh, gap, pal, mortar, round, rng) {
    c.save();
    c.beginPath(); c.rect(x0, y0, x1 - x0, y1 - y0); c.clip();
    c.fillStyle = mortar; c.fillRect(x0, y0, x1 - x0, y1 - y0);
    var row = 0;
    for (var y = y0 - 1; y < y1; y += bh) {
      var off = (row & 1) ? bw * 0.5 : 0;
      for (var x = x0 - bw + off; x < x1; x += bw) {
        var base = pal[(rng() * pal.length) | 0];
        var w = bw - gap, h = bh - gap, bx = x + gap * 0.5, by = y + gap * 0.5;
        var g = c.createLinearGradient(0, by, 0, by + h);
        g.addColorStop(0, colShade(base, 1.17));
        g.addColorStop(0.42, base);
        g.addColorStop(1, colShade(base, 0.80));
        rr(c, bx, by, w, h, round);
        c.fillStyle = g; c.fill();
        c.save(); rr(c, bx, by, w, h, round); c.clip();
        /* 윗면·왼쪽 베벨 하이라이트 */
        c.strokeStyle = 'rgba(255,238,196,0.32)'; c.lineWidth = 1.3;
        c.beginPath(); c.moveTo(bx + round, by + 0.9); c.lineTo(bx + w - round, by + 0.9); c.stroke();
        c.strokeStyle = 'rgba(255,232,180,0.15)';
        c.beginPath(); c.moveTo(bx + 0.9, by + round); c.lineTo(bx + 0.9, by + h - round); c.stroke();
        /* 아랫면·오른쪽 베벨 그늘 */
        c.strokeStyle = 'rgba(42,18,2,0.42)'; c.lineWidth = 1.8;
        c.beginPath(); c.moveTo(bx + round, by + h - 0.9); c.lineTo(bx + w - round, by + h - 0.9); c.stroke();
        c.strokeStyle = 'rgba(42,18,2,0.28)'; c.lineWidth = 1.4;
        c.beginPath(); c.moveTo(bx + w - 0.9, by + round); c.lineTo(bx + w - 0.9, by + h - round); c.stroke();
        /* 얼룩·반짝 */
        if (rng() < 0.34) {
          c.fillStyle = 'rgba(52,24,4,0.11)';
          c.beginPath(); c.ellipse(bx + w * (0.2 + rng() * 0.6), by + h * (0.3 + rng() * 0.4), w * 0.16, h * 0.2, rng() * 3, 0, TAU); c.fill();
        }
        if (rng() < 0.14) {
          c.fillStyle = 'rgba(255,235,190,0.11)';
          c.beginPath(); c.ellipse(bx + w * 0.3, by + h * 0.34, w * 0.22, h * 0.18, -0.3, 0, TAU); c.fill();
        }
        c.restore();
      }
      row++;
    }
    c.restore();
  }

  /* 터널 굴 내부 — 어두운 갈색 벽돌 + 위/왼쪽 AO */
  function paintTunnel(c) {
    var p = DIO.cav;
    c.save();
    c.beginPath();
    c.moveTo(p.x0, p.y1); c.lineTo(p.x0, p.y0 + p.r);
    c.quadraticCurveTo(p.x0, p.y0, p.x0 + p.r, p.y0);
    c.lineTo(p.x1, p.y0); c.lineTo(p.x1, p.y1);
    c.closePath(); c.clip();
    var g = c.createLinearGradient(0, p.y0, 0, p.y1);
    g.addColorStop(0, '#160c05'); g.addColorStop(0.5, '#2a170c'); g.addColorStop(1, '#3c240f');
    c.fillStyle = g; c.fillRect(p.x0, p.y0, p.x1 - p.x0, p.y1 - p.y0);
    paintBricks(c, p.x0, p.y0, p.x1, p.y1, 26, 11, 1.6, ['#2a170c', '#24130a', '#311c0f', '#1f1109'], '#120904', 2, seededRng(77));
    var ao = c.createLinearGradient(0, p.y0, 0, p.y0 + 44);
    ao.addColorStop(0, 'rgba(0,0,0,0.72)'); ao.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = ao; c.fillRect(p.x0, p.y0, p.x1 - p.x0, 44);
    var aoL = c.createLinearGradient(p.x0, 0, p.x0 + 28, 0);
    aoL.addColorStop(0, 'rgba(0,0,0,0.62)'); aoL.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = aoL; c.fillRect(p.x0, p.y0, 28, p.y1 - p.y0);
    /* 아랫쪽 은은한 따뜻한 반사광 (자갈에서 튀는 빛) */
    var wg = c.createLinearGradient(0, p.y1 - 70, 0, p.y1);
    wg.addColorStop(0, 'rgba(255,180,90,0)'); wg.addColorStop(1, 'rgba(255,180,90,0.13)');
    c.fillStyle = wg; c.fillRect(p.x0, p.y1 - 70, p.x1 - p.x0, 70);
    c.restore();
  }

  /* 벽걸이 횃불 (정적 그림) */
  function paintSconce(c, x, y) {
    /* 벽 브래킷 */
    c.fillStyle = '#2c2a30';
    rr(c, x - 3, y + 4, 6, 12, 2); c.fill();
    c.beginPath(); c.moveTo(x - 8, y + 14); c.lineTo(x + 8, y + 14); c.lineTo(x + 4, y + 20); c.lineTo(x - 4, y + 20); c.closePath();
    c.fillStyle = '#3a3740'; c.fill();
    c.strokeStyle = '#15141a'; c.lineWidth = 1.2; c.stroke();
    /* 불빛 */
    var gl = c.createRadialGradient(x, y, 1, x, y, 46);
    gl.addColorStop(0, 'rgba(255,206,110,0.62)'); gl.addColorStop(0.45, 'rgba(255,160,60,0.24)'); gl.addColorStop(1, 'rgba(255,140,40,0)');
    c.fillStyle = gl; c.beginPath(); c.arc(x, y, 46, 0, TAU); c.fill();
    /* 불꽃 */
    var fg = c.createRadialGradient(x, y - 2, 0.5, x, y - 2, 9);
    fg.addColorStop(0, '#fffbe0'); fg.addColorStop(0.4, '#ffd24a'); fg.addColorStop(0.8, '#ff8a1e'); fg.addColorStop(1, 'rgba(255,90,10,0)');
    c.fillStyle = fg;
    c.beginPath(); c.moveTo(x - 5.5, y + 4); c.quadraticCurveTo(x - 6.5, y - 5, x, y - 11); c.quadraticCurveTo(x + 6.5, y - 5, x + 5.5, y + 4); c.closePath(); c.fill();
    c.fillStyle = '#fff6c4';
    c.beginPath(); c.ellipse(x, y, 2.2, 3.6, 0, 0, TAU); c.fill();
  }

  /* 공주 방 내부 — 어두운 갈색 벽돌 벽 + 아치 벽감 + 횃불 2개
     pr12: open=true(가시 벽 단계)면 기둥이 없으므로 방 안쪽을 수로 굴 오른쪽 경계(DIO.openX=254)까지 넓게 칠한다 */
  function paintChamberIn(c, open) {
    var q = DIO.chIn;
    var rx0 = open ? DIO.openX : q.x0;
    c.save();
    c.beginPath(); c.rect(rx0, q.y0, q.x1 - rx0, q.y1 - q.y0); c.clip();
    var g = c.createLinearGradient(0, q.y0, 0, q.y1);
    g.addColorStop(0, '#33200f'); g.addColorStop(0.4, '#4d3220'); g.addColorStop(1, '#5b3c22');
    c.fillStyle = g; c.fillRect(rx0, q.y0, q.x1 - rx0, q.y1 - q.y0);
    paintBricks(c, rx0, q.y0, q.x1, q.y1, 24, 11, 1.8, ['#5b3b25', '#523421', '#62402a', '#4a2e1c', '#57381f'], '#2a1810', 2.2, seededRng(913));
    /* 아치형 벽감 */
    var ax = (q.x0 + q.x1) / 2, aw = 88, atop = 152;
    c.beginPath();
    c.moveTo(ax - aw / 2, q.y1); c.lineTo(ax - aw / 2, atop + aw / 2);
    c.arc(ax, atop + aw / 2, aw / 2, Math.PI, 0);
    c.lineTo(ax + aw / 2, q.y1); c.closePath();
    var ag = c.createLinearGradient(0, atop, 0, q.y1);
    ag.addColorStop(0, 'rgba(16,8,4,0.88)'); ag.addColorStop(1, 'rgba(30,16,8,0.62)');
    c.fillStyle = ag; c.fill();
    c.lineWidth = 3; c.strokeStyle = 'rgba(214,170,90,0.42)'; c.stroke();
    c.lineWidth = 1.2; c.strokeStyle = 'rgba(255,230,160,0.30)';
    c.beginPath(); c.arc(ax, atop + aw / 2, aw / 2 - 2.2, Math.PI, 0); c.stroke();
    /* 벽의 쇠사슬 장식 (왼쪽 위) */
    c.strokeStyle = 'rgba(24,20,22,0.8)'; c.lineWidth = 2.6; c.setLineDash([5, 3.6]);
    c.beginPath(); c.moveTo(q.x0 + 8, q.y0 + 14); c.quadraticCurveTo(q.x0 + 22, q.y0 + 34, q.x0 + 12, q.y0 + 58); c.stroke();
    c.setLineDash([]);
    /* 횃불 2개 */
    paintSconce(c, q.x0 + 20, q.y0 + 30);
    paintSconce(c, q.x1 - 18, q.y0 + 30);
    /* 방 안쪽 그늘 (열린 방은 수로 쪽과 맞닿는 안쪽 모서리에 옅은 그늘만) */
    var ao = c.createLinearGradient(0, q.y0, 0, q.y0 + 36);
    ao.addColorStop(0, 'rgba(0,0,0,0.70)'); ao.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = ao; c.fillRect(rx0, q.y0, q.x1 - rx0, 36);
    var aoL = c.createLinearGradient(rx0, 0, rx0 + 22, 0);
    aoL.addColorStop(0, open ? 'rgba(0,0,0,0.34)' : 'rgba(0,0,0,0.55)'); aoL.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = aoL; c.fillRect(rx0, q.y0, open ? 22 : 26, q.y1 - q.y0);
    var aoR = c.createLinearGradient(q.x1, 0, q.x1 - 24, 0);
    aoR.addColorStop(0, 'rgba(0,0,0,0.45)'); aoR.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = aoR; c.fillRect(q.x1 - 24, q.y0, 24, q.y1 - q.y0);
    c.restore();
  }

  /* pr14: 기둥 없는 열린 한 방 내부 — 왼쪽 수로 굴과 공주 방 뒷벽을 하나의 벽돌 격자(24×11, y 60 시작)로 이어 칠해
     한 방처럼 보이게 마감한다. 왼쪽은 터널처럼 어둡게(빛 감쇠), 오른쪽은 따뜻한 공주 방 톤 그대로. */
  function paintOpenRoom(c) {
    var R = DIO.room, q = DIO.chIn;
    c.save();
    roomInnerPath(c); c.clip();
    var y0 = R.yCeil, y1 = q.y1;
    /* 하나의 연속 격자 — 줄 높이 11·벽돌 폭 24·시작 y(60)가 좌우 같아 이음매 없이 이어진다 */
    paintBricks(c, R.x0 - 24, y0, R.x1, y1, 24, 11, 1.8, ['#5b3b25', '#523421', '#62402a', '#4a2e1c', '#57381f'], '#2a1810', 2.2, seededRng(913));
    /* 왼쪽 수로 굴 쪽은 같은 벽돌을 어둡게 가려 터널 깊이감을 준다 (오른쪽은 밝은 공주 방 톤) */
    var dk = c.createLinearGradient(R.x0, 0, 262, 0);
    dk.addColorStop(0, 'rgba(14,7,2,0.72)'); dk.addColorStop(0.52, 'rgba(14,7,2,0.58)'); dk.addColorStop(0.86, 'rgba(14,7,2,0.20)'); dk.addColorStop(1, 'rgba(14,7,2,0)');
    c.fillStyle = dk; c.fillRect(R.x0, y0, 262 - R.x0, y1 - y0);
    /* 아치형 벽감 (공주 뒤) */
    var ax = (q.x0 + q.x1) / 2, aw = 88, atop = 152;
    c.beginPath();
    c.moveTo(ax - aw / 2, y1); c.lineTo(ax - aw / 2, atop + aw / 2);
    c.arc(ax, atop + aw / 2, aw / 2, Math.PI, 0);
    c.lineTo(ax + aw / 2, y1); c.closePath();
    var ag = c.createLinearGradient(0, atop, 0, y1);
    ag.addColorStop(0, 'rgba(16,8,4,0.88)'); ag.addColorStop(1, 'rgba(30,16,8,0.62)');
    c.fillStyle = ag; c.fill();
    c.lineWidth = 3; c.strokeStyle = 'rgba(214,170,90,0.42)'; c.stroke();
    c.lineWidth = 1.2; c.strokeStyle = 'rgba(255,230,160,0.30)';
    c.beginPath(); c.arc(ax, atop + aw / 2, aw / 2 - 2.2, Math.PI, 0); c.stroke();
    /* 횃불 2개 (공주 방 좌우) */
    paintSconce(c, q.x0 + 20, q.y0 + 30);
    paintSconce(c, q.x1 - 18, q.y0 + 30);
    /* 방 안쪽 그늘 — 천장 들보 아래 · 왼쪽 벽·오른쪽 강철 기둥 곁 */
    var ao = c.createLinearGradient(0, y0, 0, y0 + 40);
    ao.addColorStop(0, 'rgba(0,0,0,0.72)'); ao.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = ao; c.fillRect(R.x0, y0, R.x1 - R.x0, 40);
    var aoL = c.createLinearGradient(R.x0, 0, R.x0 + 24, 0);
    aoL.addColorStop(0, 'rgba(0,0,0,0.58)'); aoL.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = aoL; c.fillRect(R.x0, y0, 24, y1 - y0);
    var aoR = c.createLinearGradient(R.x1, 0, R.x1 - 24, 0);
    aoR.addColorStop(0, 'rgba(0,0,0,0.45)'); aoR.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = aoR; c.fillRect(R.x1 - 24, y0, 24, y1 - y0);
    c.restore();
  }

  function buildBgLayer(open) {
    var cv = makeCanvas(W * LS, H * LS), c = cv.getContext('2d');
    c.setTransform(LS, 0, 0, LS, 0, 0);
    paintBricks(c, 0, 0, W, H, 46, 20, 2.2, BRICK_PAL, BRICK_MORTAR, 2.6, seededRng(20261226));
    if (open) paintOpenRoom(c); else { paintTunnel(c); paintChamberIn(c, open); }
    /* 전체 조명 — 위쪽의 따뜻한 빛 + 가장자리 비네트 */
    var lg = c.createRadialGradient(W * 0.5, 40, 30, W * 0.5, 320, 540);
    lg.addColorStop(0, 'rgba(255,236,190,0.16)');
    lg.addColorStop(0.45, 'rgba(255,190,110,0.04)');
    lg.addColorStop(1, 'rgba(36,12,0,0.36)');
    c.fillStyle = lg; c.fillRect(0, 0, W, H);
    /* 벽돌 위 햇살 줄기 (아주 옅게) */
    c.save(); c.globalAlpha = 0.07; c.fillStyle = '#fff2cc';
    c.beginPath(); c.moveTo(50, 0); c.lineTo(140, 0); c.lineTo(330, 690); c.lineTo(250, 690); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(250, 0); c.lineTo(300, 0); c.lineTo(420, 690); c.lineTo(380, 690); c.closePath(); c.fill();
    c.restore();
    return cv;
  }

  function drawBackground(T, open) {
    var k = open ? 'bgOpen' : 'bg';
    if (!SPR[k]) SPR[k] = buildBgLayer(open);
    ctx.drawImage(SPR[k], 0, 0, W, H);
  }

  /* ══════════════════════════════════════════════════════════
     금장 테두리 레이어 — 수로 S자 리머 · 터널 입구 테두리 · 공주 방 프레임(상인방·기둥·수문·레일)
     자갈·타일 위에 한 번에 덮어 깊이감(자갈이 테두리 안에 파묻힌 듯한 AO)을 준다.
     ══════════════════════════════════════════════════════════ */
  function goldStroke(c, w, g0, g1, g2) {
    var gg = c.createLinearGradient(0, 40, 0, 280);
    gg.addColorStop(0, g0); gg.addColorStop(0.45, g1); gg.addColorStop(1, g2);
    c.strokeStyle = gg; c.lineWidth = w; c.stroke();
  }

  /* ══════════════════════════════════════════════════════════
     pr14: 기둥 없는 열린 한 방(open) 전용 프레임 레이어 — 모든 치수를 DIO.room 하나로 맞물린다
       · 천장: 왼쪽 수로 굴 곡선(바깥 r 29.2) → 공주 방 오른쪽 끝(424)까지 한 덩어리 금장 들보 (y 41..60)
       · 그 아랫선(60)에 은색 안내 레일(60..68)이 방 왼쪽 끝(21.2) → 강철 기둥(410)까지 한 줄
       · 오른쪽 강철 기둥(410..424): 위 금장 캡(60..68)은 레일과 같은 높이, 아래는 바닥 턱 윗선(267)에 딱 붙는다
       · 레일 끝 롤러(지름 8.8)는 레일 높이(60..68) 안에 딱 들어와 기둥 옆면(410)에 붙는다
     수로 S자 금장 리머는 buildTubeLayer() 로 따로 캐시해 자갈 윗면 아래에만(붕 뜨지 않게) 그린다.
     ══════════════════════════════════════════════════════════ */
  function roomCeilPath(c) {
    var R = DIO.room;
    c.beginPath();
    c.moveTo(6.8, 70);
    c.arc(R.beamCx, R.beamCy, R.beamArc, Math.PI, 1.5 * Math.PI);      // 왼쪽 벽 바깥 → 천장 윗선 (36, 41)
    c.lineTo(419, R.yBeam);
    c.arcTo(424, R.yBeam, 424, R.yBeam + 5, 5);                         // 오른쪽 위 모서리 (상인방과 같은 r 5)
    c.lineTo(424, R.yCeil);
    c.lineTo(R.x0 + R.inR, R.yCeil);                                    // 들보 아랫선 — 은색 레일 윗선과 같은 높이(60)
    c.arc(R.x0 + R.inR, R.yRail, R.inR, 1.5 * Math.PI, Math.PI, true);  // 안쪽 모서리 둥근 곡선
    c.lineTo(R.x0, 70);
    c.closePath();
  }
  function roomInnerPath(c) {
    var R = DIO.room;
    c.beginPath();
    c.moveTo(R.x0, 274); c.lineTo(R.x0, R.yRail);
    c.arc(R.x0 + R.inR, R.yRail, R.inR, Math.PI, 1.5 * Math.PI);
    c.lineTo(R.x1, R.yCeil); c.lineTo(R.x1, 274); c.closePath();
  }

  function buildRimLayer(open) {
    var cv = makeCanvas(W * LS, H * LS), c = cv.getContext('2d');
    c.setTransform(LS, 0, 0, LS, 0, 0);
    c.lineCap = 'round'; c.lineJoin = 'round';
    var R = DIO.room, q = DIO.chIn, kx = (q.x0 + q.x1) / 2;

    /* ── 1) 왼쪽 수로 굴 벽 테두리(세로 금장 관) — 위 끝은 천장 들보 왼쪽 모서리로 곧장 이어진다 ── */
    function leftEdge() { c.beginPath(); c.moveTo(10, 274); c.lineTo(10, 64); }
    c.save(); c.shadowColor = 'rgba(18,6,0,0.65)'; c.shadowBlur = 6; c.shadowOffsetY = 2;
    leftEdge(); c.strokeStyle = '#8a5a17'; c.lineWidth = 8; c.stroke(); c.restore();
    leftEdge(); goldStroke(c, 6.4, '#ffe9a6', '#e2a93a', '#9a6414'); c.stroke();
    c.save(); c.translate(-1.4, 0); leftEdge(); c.strokeStyle = 'rgba(255,246,204,0.82)'; c.lineWidth = 1.7; c.stroke(); c.restore();
    c.save(); c.translate(1.6, 1.2); leftEdge(); c.strokeStyle = 'rgba(78,42,6,0.6)'; c.lineWidth = 1.5; c.stroke(); c.restore();

    /* ── 2) 천장 금장 들보 — 한 덩어리로 왼쪽 굴 곡선 → 공주 방 오른쪽 끝(424) ── */
    c.save(); c.shadowColor = 'rgba(18,6,0,0.6)'; c.shadowBlur = 7; c.shadowOffsetY = 2.5;
    roomCeilPath(c); c.fillStyle = '#7a4c10'; c.fill(); c.restore();
    roomCeilPath(c);
    var bgd = c.createLinearGradient(0, R.yBeam, 0, R.yCeil);
    bgd.addColorStop(0, '#fff0b0'); bgd.addColorStop(0.2, '#eab54c'); bgd.addColorStop(0.58, '#b97a22'); bgd.addColorStop(1, '#74470e');
    c.fillStyle = bgd; c.fill();
    c.lineWidth = 2; c.strokeStyle = '#573206'; c.stroke();
    c.strokeStyle = 'rgba(255,250,222,0.85)'; c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(R.beamCx + 12, R.yBeam + 1.8); c.lineTo(419, R.yBeam + 1.8); c.stroke();
    c.strokeStyle = 'rgba(70,38,4,0.5)'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(R.x0 + R.inR + 6, R.yCeil - 2.2); c.lineTo(419, R.yCeil - 2.2); c.stroke();
    /* 들보 장식 홈 — 들보 전체 길이에 같은 간격으로 */
    for (var lx = 62; lx < 408; lx += 24) {
      if (Math.abs(lx - kx) < 20) continue;
      rr(c, lx - 6, R.yBeam + 8.2, 12, 5.4, 2.2);
      c.fillStyle = 'rgba(88,48,6,0.42)'; c.fill();
      c.fillStyle = 'rgba(255,240,190,0.32)'; c.fillRect(lx - 4.5, R.yBeam + 12.8, 9, 1.1);
    }
    /* 쐐기돌(키스톤) + 루비 — 공주 방 한가운데(kx) */
    c.beginPath(); c.moveTo(kx - 13, R.yBeam + 0.5); c.lineTo(kx + 13, R.yBeam + 0.5); c.lineTo(kx + 8, R.yCeil - 1); c.lineTo(kx - 8, R.yCeil - 1); c.closePath();
    var kg = c.createLinearGradient(0, R.yBeam, 0, R.yCeil);
    kg.addColorStop(0, '#fff6c8'); kg.addColorStop(0.5, '#e9b44a'); kg.addColorStop(1, '#b0731a');
    c.fillStyle = kg; c.fill(); c.strokeStyle = '#5e3708'; c.lineWidth = 1.8; c.stroke();
    var rg = c.createRadialGradient(kx - 1.2, R.yBeam + 7, 0.5, kx, R.yBeam + 8.2, 4.6);
    rg.addColorStop(0, '#ffc2c8'); rg.addColorStop(0.5, '#e8233f'); rg.addColorStop(1, '#8e0d20');
    c.beginPath(); c.arc(kx, R.yBeam + 8.2, 4.2, 0, TAU); c.fillStyle = rg; c.fill();
    c.lineWidth = 1.2; c.strokeStyle = '#560a14'; c.stroke();
    c.beginPath(); c.arc(kx - 1.4, R.yBeam + 6.6, 1.2, 0, TAU); c.fillStyle = 'rgba(255,255,255,0.85)'; c.fill();

    /* ── 3) 천장 은색 안내 레일 (y 60..68) — 들보 아랫선에 바짝 붙어 방 왼쪽 끝(21.2) → 강철 기둥(410) ── */
    (function () {
      var yt = R.yCeil, yb = R.yRail, xa = R.x0 + R.inR, xb = R.x1, r = 3.2;
      c.beginPath();
      c.moveTo(xb, yt); c.lineTo(xa + r, yt);
      c.arcTo(xa, yt, xa, yt + r, r);
      c.lineTo(xa, yb - r);
      c.arcTo(xa, yb, xa + r, yb, r);
      c.lineTo(xb, yb); c.closePath();
      var rgd = c.createLinearGradient(0, yt, 0, yb);
      rgd.addColorStop(0, '#f2f6fb'); rgd.addColorStop(0.35, '#aab7c8'); rgd.addColorStop(0.7, '#5e6b7d'); rgd.addColorStop(1, '#2a3340');
      c.fillStyle = rgd; c.fill();
      c.lineWidth = 1.4; c.strokeStyle = '#161c25'; c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.55)'; c.fillRect(xa + 6, yt + 1.6, xb - xa - 8, 1.2);
    })();

    /* ── 4) 오른쪽 강철 기둥(가시 피스톤 하우징) 410..424 — 위 캡(60..68)은 레일과 같은 높이, 아래는 바닥 턱(267)에 딱 ── */
    (function () {
      var hx0 = R.x1, hw = R.x2 - R.x1, yt = R.yCeil, yb = R.yFloor;
      var hg = c.createLinearGradient(hx0, 0, R.x2, 0);
      hg.addColorStop(0, '#2b333e'); hg.addColorStop(0.3, '#9aa7b8'); hg.addColorStop(0.55, '#5b6778'); hg.addColorStop(0.8, '#3a4452'); hg.addColorStop(1, '#1d232c');
      rr(c, hx0, yt, hw, yb - yt, 2.5); c.fillStyle = hg; c.fill();
      c.lineWidth = 1.8; c.strokeStyle = '#151a21'; c.stroke();
      /* 리벳 — 위 캡(68)·바닥 턱(267)에 걸리지 않게 그 안쪽에만 (80..248) */
      for (var hy = 80; hy <= 250; hy += 24) {
        c.beginPath(); c.arc(hx0 + hw / 2, hy, 2.4, 0, TAU);
        c.fillStyle = '#dbe4ef'; c.fill(); c.lineWidth = 1; c.strokeStyle = '#1a2029'; c.stroke();
      }
      /* 위 금장 캡 — 천장 레일과 정확히 같은 높이(60..68)로 나란히 이어진다 */
      var cg = c.createLinearGradient(0, R.yCeil, 0, R.yRail);
      cg.addColorStop(0, '#fff0b0'); cg.addColorStop(0.45, '#e7b34a'); cg.addColorStop(1, '#a8731f');
      rr(c, hx0, R.yCeil, hw, R.yRail - R.yCeil, 2.2); c.fillStyle = cg; c.fill();
      c.lineWidth = 1.3; c.strokeStyle = '#5e3708'; c.stroke();
      c.strokeStyle = 'rgba(255,250,222,0.8)'; c.lineWidth = 1.1;
      c.beginPath(); c.moveTo(hx0 + 2.5, R.yCeil + 1.6); c.lineTo(R.x2 - 2.5, R.yCeil + 1.6); c.stroke();
    })();

    /* ── 5) 레일 끝 롤러 — 레일 높이(60..68)에 꼭 맞는 지름 8.8, 기둥 왼쪽 면(410)에 붙는다 ── */
    (function () {
      var rx = R.x1 - 4.4, ry = (R.yCeil + R.yRail) / 2;
      var rgr = c.createRadialGradient(rx - 1.5, ry - 1.6, 0.5, rx, ry, 4.6);
      rgr.addColorStop(0, '#ffffff'); rgr.addColorStop(0.5, '#9aa7b8'); rgr.addColorStop(1, '#3a4452');
      c.beginPath(); c.arc(rx, ry, 4.4, 0, TAU); c.fillStyle = rgr; c.fill();
      c.lineWidth = 1.3; c.strokeStyle = '#161c25'; c.stroke();
    })();

    /* ── 6) 방 안쪽 그늘 (들보·레일 바로 아래 + 왼쪽 벽 모서리) ── */
    c.save();
    roomInnerPath(c); c.clip();
    var t1 = c.createLinearGradient(0, R.yCeil, 0, R.yCeil + 40);
    t1.addColorStop(0, 'rgba(0,0,0,0.55)'); t1.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = t1; c.fillRect(R.x0, R.yCeil, R.x1 - R.x0, 40);
    var t2 = c.createLinearGradient(R.x0, 0, R.x0 + 22, 0);
    t2.addColorStop(0, 'rgba(0,0,0,0.40)'); t2.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = t2; c.fillRect(R.x0, R.yCeil, 22, 274 - R.yCeil);
    c.restore();

    /* ── 7) 화면 가장자리 비네트 (전체를 감싸는 어두운 테) ── */
    var vg = c.createLinearGradient(0, 0, 0, H);
    vg.addColorStop(0, 'rgba(20,8,0,0.20)'); vg.addColorStop(0.25, 'rgba(20,8,0,0)'); vg.addColorStop(0.85, 'rgba(20,8,0,0)'); vg.addColorStop(1, 'rgba(20,8,0,0.28)');
    c.fillStyle = vg; c.fillRect(0, 0, W, H);
    rr(c, 4, 4, W - 8, H - 8, 14); c.lineWidth = 2.4; c.strokeStyle = 'rgba(255,224,150,0.28)'; c.stroke();
    return cv;
  }

  /* pr14: 수로 S자 금장 리머(관 + 장식 못 + 자갈 쪽 AO)만 따로 캐시 — drawRims 에서 자갈 윗면 아래로 클립해 그린다 */
  function buildTubeLayer() {
    var cv = makeCanvas(W * LS, H * LS), c = cv.getContext('2d');
    c.setTransform(LS, 0, 0, LS, 0, 0);
    c.lineCap = 'round'; c.lineJoin = 'round';
    var e = DIO.edge;
    /* 벽돌 쪽 그림자 */
    c.save(); c.shadowColor = 'rgba(16,6,0,0.62)'; c.shadowBlur = 5; c.shadowOffsetY = 2.5;
    c.beginPath(); smoothPath(c, e); c.strokeStyle = '#8a5a17'; c.lineWidth = 9.4; c.stroke(); c.restore();
    /* 금장 본체 */
    c.beginPath(); smoothPath(c, e); goldStroke(c, 7.8, '#fff0b4', '#f0bb4c', '#a26a15'); c.stroke();
    /* 윗면 하이라이트 · 아랫면 베벨 */
    c.save(); c.translate(0, -1.7); c.beginPath(); smoothPath(c, e); c.strokeStyle = 'rgba(255,248,212,0.92)'; c.lineWidth = 2; c.stroke(); c.restore();
    c.save(); c.translate(0, 2.7); c.beginPath(); smoothPath(c, e); c.strokeStyle = 'rgba(84,46,6,0.74)'; c.lineWidth = 1.8; c.stroke(); c.restore();
    /* 리머 장식 못 (작은 금 못 머리) */
    var sm = sampleSmooth(e, 8), acc = 0;
    for (var i = 1; i < sm.length; i++) {
      var dx = sm[i][0] - sm[i - 1][0], dy = sm[i][1] - sm[i - 1][1];
      acc += Math.sqrt(dx * dx + dy * dy);
      if (acc > 21) {
        acc = 0;
        c.beginPath(); c.arc(sm[i][0], sm[i][1] - 0.6, 1.8, 0, TAU);
        c.fillStyle = '#fff3c0'; c.fill();
        c.lineWidth = 0.9; c.strokeStyle = 'rgba(110,66,10,0.85)'; c.stroke();
      }
    }
    /* 수로 안쪽(자갈 쪽) AO — 수로 영역 밖으로 번지지 않게 클리핑 */
    c.save();
    c.beginPath();
    c.moveTo(e[0][0], e[0][1]);
    for (var ei = 1; ei < e.length - 1; ei++) {
      var emx = (e[ei][0] + e[ei + 1][0]) / 2, emy = (e[ei][1] + e[ei + 1][1]) / 2;
      c.quadraticCurveTo(e[ei][0], e[ei][1], emx, emy);
    }
    var el = e[e.length - 1];
    c.lineTo(el[0], el[1]); c.lineTo(e[0][0], BY); c.closePath();
    c.clip();
    for (var k = 0; k < 4; k++) {
      c.beginPath(); smoothPath(c, e, 0, 3 + k * 2.6);
      c.strokeStyle = 'rgba(0,0,0,' + (0.30 - k * 0.065).toFixed(3) + ')';
      c.lineWidth = 20 - k * 4; c.stroke();
    }
    c.restore();
    return cv;
  }

  function drawRims(state, T) {
    var open = true;                                                 // pr13: 전 단계(뱀·가시 벽·보스) 기둥 없는 열린 한 방 레이어
    var k = open ? 'rimOpen' : 'rim';
    if (!SPR[k]) SPR[k] = buildRimLayer(open);
    ctx.drawImage(SPR[k], 0, 0, W, H);
    /* pr14: 수로 S자 리머는 자갈 윗면(pileTopShown)보다 위로 붕 뜨는 부분을 잘라내고 그린다 —
       자갈이 빠져나가 윗면이 내려가면 금장 수로 끝도 자갈 속으로 자연스럽게 잠긴다 */
    if (!SPR.tube) SPR.tube = buildTubeLayer();
    var top = (state && state.pileTopShown != null) ? state.pileTopShown : PIT_TOP;
    var clipY = top - 4;
    if (clipY < BY) {
      ctx.save();
      ctx.beginPath(); ctx.rect(0, clipY, W, H - clipY); ctx.clip();
      ctx.drawImage(SPR.tube, 0, 0, W, H);
      ctx.restore();
    }
  }

  /* ══════════════════════════════════════════════════════════
     스프라이트 캐시 — 자갈 8종 · 세라믹 타일 5종+빈 타일 · 보석 아이콘 5종
     · 뱀 비늘 갑옷판 3종 + 머리 · 강철 가시 원뿔
     ══════════════════════════════════════════════════════════ */

  /* ── 자갈 8종 (따뜻한 회색·차가운 회색·슬레이트·진주빛) ── */
  var PEB_TONES8 = [
    ['#f2ece0', '#c8c0b0', '#928a7c'],
    ['#e4e7ee', '#aab2bf', '#707a88'],
    ['#cdd2dc', '#8e97a6', '#5a6373'],
    ['#e8dfcd', '#b6ac98', '#7f7562'],
    ['#f0f3f8', '#bcc3cf', '#828b99'],
    ['#b3b9c5', '#7a8391', '#4a5262'],
    ['#ded2bb', '#ab9d84', '#756852'],
    ['#f8f5ef', '#d2ccbf', '#9a9284']
  ];
  function pebSprites() {
    if (SPR.pebbles) return SPR.pebbles;
    var arr = [], S = 68, R = 22, c0 = 34;
    for (var t = 0; t < 8; t++) {
      var cv = makeCanvas(S, S), c = cv.getContext('2d');
      var tn = PEB_TONES8[t];
      var rng = seededRng(4000 + t * 37);
      /* 바닥 접촉 그림자 (오른쪽 아래) */
      var sh = c.createRadialGradient(c0 + R * 0.22, c0 + R * 0.30, R * 0.2, c0 + R * 0.22, c0 + R * 0.30, R * 1.16);
      sh.addColorStop(0, 'rgba(22,14,8,0.58)'); sh.addColorStop(0.68, 'rgba(22,14,8,0.30)'); sh.addColorStop(1, 'rgba(22,14,8,0)');
      c.fillStyle = sh; c.beginPath(); c.ellipse(c0 + R * 0.20, c0 + R * 0.28, R * 1.22, R * 1.08, 0, 0, TAU); c.fill();
      /* 살짝 울퉁불퉁한 둥근 조약돌 모양 */
      var n = 9, jit = [];
      for (var i = 0; i < n; i++) jit.push(0.90 + rng() * 0.17);
      c.beginPath();
      for (var i = 0; i < n; i++) {
        var a = i / n * TAU, rad = R * jit[i];
        var x = c0 + Math.cos(a) * rad, y = c0 + Math.sin(a) * rad * 0.94;
        if (i === 0) c.moveTo(x, y);
        else {
          var pa = (i - 0.5) / n * TAU, pr = R * (0.5 * (jit[i - 1] + jit[i])) * 1.05;
          c.quadraticCurveTo(c0 + Math.cos(pa) * pr, c0 + Math.sin(pa) * pr * 0.94, x, y);
        }
      }
      c.closePath();
      var g = c.createRadialGradient(c0 - R * 0.36, c0 - R * 0.42, R * 0.08, c0 + R * 0.1, c0 + R * 0.15, R * 1.30);
      g.addColorStop(0, tn[0]); g.addColorStop(0.40, tn[1]); g.addColorStop(0.84, tn[2]); g.addColorStop(1, colShade(tn[2], 0.70));
      c.fillStyle = g; c.fill();
      /* 안쪽 음영(틈새) + 옅은 반사광 */
      c.save(); c.clip();
      var ig = c.createRadialGradient(c0 - R * 0.30, c0 - R * 0.36, R * 0.1, c0, c0, R * 1.06);
      ig.addColorStop(0, 'rgba(255,255,255,0.30)'); ig.addColorStop(0.55, 'rgba(255,255,255,0)');
      ig.addColorStop(0.80, 'rgba(20,14,8,0.20)'); ig.addColorStop(1, 'rgba(12,8,4,0.60)');
      c.fillStyle = ig; c.fillRect(0, 0, S, S);
      for (var k = 0; k < 3; k++) {
        c.fillStyle = 'rgba(58,50,42,' + (0.10 + rng() * 0.13).toFixed(2) + ')';
        c.beginPath(); c.arc(c0 + (rng() - 0.5) * R * 1.2, c0 + (rng() - 0.5) * R * 1.2, R * (0.07 + rng() * 0.12), 0, TAU); c.fill();
      }
      c.restore();
      /* 테두리(틈새 그늘) */
      c.lineWidth = Math.max(1.4, R * 0.10); c.strokeStyle = 'rgba(44,36,30,0.62)'; c.stroke();
      /* 윗면 반짝 */
      c.fillStyle = 'rgba(255,255,255,0.84)';
      c.beginPath(); c.ellipse(c0 - R * 0.32, c0 - R * 0.40, R * 0.30, R * 0.16, -0.6, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.32)';
      c.beginPath(); c.arc(c0 + R * 0.30, c0 - R * 0.16, R * 0.085, 0, TAU); c.fill();
      arr.push(cv);
    }
    SPR.pebbles = arr; SPR.pebS = S; SPR.pebR = R;
    return arr;
  }
  function drawOnePebble(px, py, r, tone, ang) {
    var arr = pebSprites();
    var spr = arr[(((tone | 0) % 8) + 8) % 8];
    var size = SPR.pebS * r / SPR.pebR;
    ctx.drawImage(spr, px - size / 2, py - size / 2, size, size);
  }

  /* ── 세라믹 타일 바탕 (128×128) ── */
  function paintTileBase(c, col) {
    var x = 8, y = 8, w = 112, h = 112, r = 26;
    /* 떨어지는 그림자 */
    c.save(); c.shadowColor = 'rgba(0,0,0,0.62)'; c.shadowBlur = 9; c.shadowOffsetY = 6;
    rr(c, x, y, w, h, r); c.fillStyle = '#bcb39d'; c.fill(); c.restore();
    /* 바깥 베벨 링 */
    var og = c.createLinearGradient(0, y, 0, y + h);
    og.addColorStop(0, '#ffffff'); og.addColorStop(0.42, '#f4efe2'); og.addColorStop(0.8, '#d9d1bd'); og.addColorStop(1, '#b6ad96');
    rr(c, x, y, w, h, r); c.fillStyle = og; c.fill();
    c.lineWidth = 2.4; c.strokeStyle = '#8d826b'; c.stroke();
    /* 안쪽 면 */
    var fx = x + 7, fy = y + 6, fw = w - 14, fh = h - 13;
    var fg = c.createLinearGradient(0, fy, 0, fy + fh);
    fg.addColorStop(0, '#ffffff'); fg.addColorStop(0.45, '#fcf9f0'); fg.addColorStop(1, '#eae3d0');
    rr(c, fx, fy, fw, fh, r - 7); c.fillStyle = fg; c.fill();
    /* 안쪽 테두리 하이라이트·그늘 */
    c.lineWidth = 2.2; c.strokeStyle = 'rgba(255,255,255,0.96)';
    c.beginPath(); c.moveTo(fx + 15, fy + 1.6); c.lineTo(fx + fw - 23, fy + 1.6); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(fx + 1.6, fy + 14); c.lineTo(fx + 1.6, fy + fh - 22); c.stroke();
    c.strokeStyle = 'rgba(118,106,82,0.42)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(fx + 16, fy + fh - 1.6); c.lineTo(fx + fw - 16, fy + fh - 1.6); c.stroke();
    c.strokeStyle = 'rgba(118,106,82,0.30)'; c.lineWidth = 1.8;
    c.beginPath(); c.moveTo(fx + fw - 1.6, fy + 16); c.lineTo(fx + fw - 1.6, fy + fh - 16); c.stroke();
    /* 아이콘 뒤 색 번짐 */
    if (col) {
      var rg = c.createRadialGradient(64, 66, 4, 64, 66, 46);
      rg.addColorStop(0, rgba(col.hi, 0.60)); rg.addColorStop(0.55, rgba(col.base, 0.24)); rg.addColorStop(1, rgba(col.base, 0));
      c.fillStyle = rg; c.beginPath(); c.arc(64, 66, 46, 0, TAU); c.fill();
    }
    /* 윗면 유리 광택 */
    c.save(); rr(c, fx, fy, fw, fh, r - 7); c.clip();
    var gg = c.createLinearGradient(0, fy, 0, fy + 34);
    gg.addColorStop(0, 'rgba(255,255,255,0.94)'); gg.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gg; c.beginPath(); c.ellipse(60, fy + 6, 44, 22, 0, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 2;
    c.beginPath(); c.ellipse(60, fy + 12, 40, 16, 0, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
    c.restore();
    /* 아랫면 반사광 */
    c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 1.8;
    c.beginPath(); c.moveTo(fx + 22, fy + fh - 5.5); c.lineTo(fx + fw - 22, fy + fh - 5.5); c.stroke();
  }

  /* ── 보석 아이콘 5종 (128×128 좌표계, 중심 64,66) ── */
  function paintIconCrown(c) {
    var gg = c.createLinearGradient(0, 22, 0, 104);
    gg.addColorStop(0, '#fff6ba'); gg.addColorStop(0.35, '#ffd24a'); gg.addColorStop(0.75, '#e39a16'); gg.addColorStop(1, '#b06f08');
    c.save();
    c.shadowColor = 'rgba(90,50,0,0.5)'; c.shadowBlur = 6; c.shadowOffsetY = 3;
    c.beginPath();
    c.moveTo(24, 94); c.lineTo(18, 46); c.lineTo(40, 64); c.lineTo(52, 50); c.lineTo(64, 26); c.lineTo(76, 50); c.lineTo(88, 64); c.lineTo(110, 46); c.lineTo(104, 94); c.closePath();
    c.fillStyle = gg; c.fill();
    c.restore();
    c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = '#7a4a05'; c.stroke();
    var bg = c.createLinearGradient(0, 78, 0, 98);
    bg.addColorStop(0, '#fff0a0'); bg.addColorStop(0.5, '#f5b83a'); bg.addColorStop(1, '#c07d12');
    rr(c, 24, 78, 80, 20, 6); c.fillStyle = bg; c.fill();
    c.lineWidth = 3; c.strokeStyle = '#7a4a05'; c.stroke();
    var balls = [[18, 44, 6.4], [64, 24, 7.4], [110, 44, 6.4]];
    for (var i = 0; i < balls.length; i++) {
      var b = balls[i];
      var rg = c.createRadialGradient(b[0] - 2, b[1] - 2.5, 0.6, b[0], b[1], b[2] + 1);
      rg.addColorStop(0, '#fffbe0'); rg.addColorStop(0.5, '#ffd651'); rg.addColorStop(1, '#c98a14');
      c.beginPath(); c.arc(b[0], b[1], b[2], 0, TAU); c.fillStyle = rg; c.fill();
      c.lineWidth = 2.4; c.strokeStyle = '#7a4a05'; c.stroke();
    }
    function jewel(x, col1, col2, col3) {
      var rg = c.createRadialGradient(x - 1.4, 84, 0.5, x, 88, 7);
      rg.addColorStop(0, col1); rg.addColorStop(0.5, col2); rg.addColorStop(1, col3);
      c.beginPath(); c.arc(x, 88, 5.6, 0, TAU); c.fillStyle = rg; c.fill();
      c.lineWidth = 2; c.strokeStyle = 'rgba(60,24,0,0.85)'; c.stroke();
      c.beginPath(); c.arc(x - 1.6, 86.2, 1.5, 0, TAU); c.fillStyle = 'rgba(255,255,255,0.9)'; c.fill();
    }
    jewel(42, '#ffd0d6', '#ff4d6a', '#9c0f2a');
    jewel(64, '#bfe8ff', '#3196ef', '#0c3f8c');
    jewel(86, '#c9f9cc', '#3cc263', '#0b6127');
    c.strokeStyle = 'rgba(255,255,255,0.78)'; c.lineWidth = 3.4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(30, 56); c.lineTo(46, 70); c.stroke();
    c.beginPath(); c.moveTo(60, 40); c.lineTo(66, 56); c.stroke();
  }
  function paintIconRuby(c) {
    function body() {
      c.beginPath();
      c.moveTo(38, 30); c.lineTo(90, 30); c.lineTo(106, 52); c.lineTo(64, 106); c.lineTo(22, 52); c.closePath();
    }
    var g = c.createLinearGradient(24, 30, 104, 104);
    g.addColorStop(0, '#ffd6d8'); g.addColorStop(0.35, '#ff5a68'); g.addColorStop(0.75, '#d31e35'); g.addColorStop(1, '#820b1e');
    c.save(); c.shadowColor = 'rgba(80,0,10,.45)'; c.shadowBlur = 5; c.shadowOffsetY = 3;
    body(); c.fillStyle = g; c.fill(); c.restore();
    c.save(); body(); c.clip();
    c.beginPath(); c.moveTo(38, 30); c.lineTo(90, 30); c.lineTo(82, 52); c.lineTo(46, 52); c.closePath(); c.fillStyle = 'rgba(255,228,228,0.55)'; c.fill();
    c.beginPath(); c.moveTo(22, 52); c.lineTo(46, 52); c.lineTo(64, 106); c.closePath(); c.fillStyle = 'rgba(255,255,255,0.20)'; c.fill();
    c.beginPath(); c.moveTo(106, 52); c.lineTo(82, 52); c.lineTo(64, 106); c.closePath(); c.fillStyle = 'rgba(70,0,12,0.32)'; c.fill();
    c.beginPath(); c.moveTo(46, 52); c.lineTo(82, 52); c.lineTo(64, 106); c.closePath(); c.fillStyle = 'rgba(255,90,100,0.35)'; c.fill();
    c.strokeStyle = 'rgba(255,235,235,0.78)'; c.lineWidth = 2.2; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(38, 30); c.lineTo(46, 52); c.lineTo(22, 52); c.stroke();
    c.beginPath(); c.moveTo(90, 30); c.lineTo(82, 52); c.lineTo(106, 52); c.stroke();
    c.beginPath(); c.moveTo(46, 52); c.lineTo(64, 106); c.lineTo(82, 52); c.stroke();
    c.beginPath(); c.moveTo(38, 30); c.lineTo(90, 30); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.92)';
    starPath(c, 52, 40, 11, 3.6, 4, 0); c.fill();
    c.restore();
    body(); c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = '#6e0a19'; c.stroke();
  }
  function paintIconDrop(c) {
    function body() {
      c.beginPath();
      c.moveTo(64, 16);
      c.bezierCurveTo(84, 44, 98, 62, 96, 80);
      c.bezierCurveTo(94, 98, 80, 108, 64, 108);
      c.bezierCurveTo(48, 108, 34, 98, 32, 80);
      c.bezierCurveTo(30, 62, 44, 44, 64, 16);
      c.closePath();
    }
    var g = c.createLinearGradient(34, 20, 96, 106);
    g.addColorStop(0, '#d6f0ff'); g.addColorStop(0.32, '#57b5ff'); g.addColorStop(0.72, '#2276dd'); g.addColorStop(1, '#0c3c8e');
    c.save(); c.shadowColor = 'rgba(0,30,90,.45)'; c.shadowBlur = 5; c.shadowOffsetY = 3; body(); c.fillStyle = g; c.fill(); c.restore();
    c.save(); body(); c.clip();
    var sg = c.createRadialGradient(76, 96, 4, 76, 96, 46); sg.addColorStop(0, 'rgba(4,26,80,0.55)'); sg.addColorStop(1, 'rgba(4,26,80,0)');
    c.fillStyle = sg; c.fillRect(20, 60, 88, 56);
    c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 5; c.lineCap = 'round';
    c.beginPath(); c.arc(56, 76, 25, Math.PI * 1.05, Math.PI * 1.62); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.9)'; c.beginPath(); c.ellipse(50, 52, 5.5, 10, -0.5, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); c.arc(80, 88, 3.4, 0, TAU); c.fill();
    c.restore();
    body(); c.lineWidth = 4; c.strokeStyle = '#0a3577'; c.lineJoin = 'round'; c.stroke();
  }
  function paintIconClover(c) {
    var cx = 64, cy = 64;
    function leaf(ang) {
      c.save(); c.translate(cx, cy); c.rotate(ang);
      c.beginPath();
      c.moveTo(0, 0);
      c.bezierCurveTo(-27, -18, -25, -48, 0, -45);
      c.bezierCurveTo(25, -48, 27, -18, 0, 0);
      c.closePath();
      var g = c.createLinearGradient(-14, -46, 14, 0);
      g.addColorStop(0, '#c9ffd0'); g.addColorStop(0.4, '#46c96a'); g.addColorStop(0.8, '#1a8f3e'); g.addColorStop(1, '#0a6128');
      c.fillStyle = g; c.fill();
      c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = '#085626'; c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.62)'; c.lineWidth = 2.6; c.lineCap = 'round';
      c.beginPath(); c.moveTo(0, -6); c.quadraticCurveTo(-3, -24, 0, -35); c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.55)';
      c.beginPath(); c.ellipse(-10, -31, 5, 9, -0.5, 0, TAU); c.fill();
      c.restore();
    }
    c.save(); c.lineCap = 'round';
    c.strokeStyle = '#0a6128'; c.lineWidth = 11; c.beginPath(); c.moveTo(cx, cy + 6); c.quadraticCurveTo(cx + 4, cy + 30, cx + 14, cy + 42); c.stroke();
    c.strokeStyle = '#2fae55'; c.lineWidth = 6.5; c.beginPath(); c.moveTo(cx, cy + 6); c.quadraticCurveTo(cx + 4, cy + 30, cx + 14, cy + 42); c.stroke();
    c.restore();
    c.save(); c.shadowColor = 'rgba(0,50,10,.4)'; c.shadowBlur = 5; c.shadowOffsetY = 3;
    leaf(-0.78); leaf(0.78); leaf(2.36); leaf(-2.36);
    c.restore();
    c.beginPath(); c.arc(cx, cy, 5.4, 0, TAU); c.fillStyle = 'rgba(255,255,255,0.85)'; c.fill();
  }
  function paintIconStar(c) {
    function body() { starPath(c, 64, 66, 50, 24, 5, -Math.PI / 2); }
    var g = c.createLinearGradient(28, 20, 100, 110);
    g.addColorStop(0, '#efe2ff'); g.addColorStop(0.35, '#a678f5'); g.addColorStop(0.75, '#6a35cf'); g.addColorStop(1, '#3a1780');
    c.save(); c.shadowColor = 'rgba(30,0,70,.45)'; c.shadowBlur = 5; c.shadowOffsetY = 3; body(); c.fillStyle = g; c.fill(); c.restore();
    c.save(); body(); c.clip();
    var pts = [];
    for (var i = 0; i < 5; i++) {
      var a = -Math.PI / 2 + i * TAU / 5;
      pts.push([64 + Math.cos(a) * 50, 66 + Math.sin(a) * 50]);
      pts.push([64 + Math.cos(a + Math.PI / 5) * 24, 66 + Math.sin(a + Math.PI / 5) * 24]);
    }
    for (var j = 0; j < 10; j++) {
      var p1 = pts[j], p2 = pts[(j + 1) % 10];
      c.beginPath(); c.moveTo(64, 66); c.lineTo(p1[0], p1[1]); c.lineTo(p2[0], p2[1]); c.closePath();
      c.fillStyle = j % 2 ? 'rgba(255,255,255,0.28)' : 'rgba(40,0,90,0.26)'; c.fill();
    }
    c.strokeStyle = 'rgba(255,240,255,0.55)'; c.lineWidth = 1.6;
    for (var j2 = 0; j2 < 10; j2++) { c.beginPath(); c.moveTo(64, 66); c.lineTo(pts[j2][0], pts[j2][1]); c.stroke(); }
    c.fillStyle = 'rgba(255,255,255,0.9)'; starPath(c, 52, 46, 9, 3, 4, 0); c.fill();
    c.restore();
    body(); c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = '#33136e'; c.stroke();
  }
  function paintIcon(c, kind) {
    if (kind === 'crown') paintIconCrown(c);
    else if (kind === 'ruby') paintIconRuby(c);
    else if (kind === 'drop') paintIconDrop(c);
    else if (kind === 'clover') paintIconClover(c);
    else paintIconStar(c);
  }

  /* 세라믹 타일 스프라이트 — ci 0..4: 색 타일(아이콘 포함), -1: 빈 타일 */
  function tileSprite(ci) {
    var key = 'tile' + ci;
    if (SPR[key]) return SPR[key];
    var cv = makeCanvas(128, 128), c = cv.getContext('2d');
    var col = ci >= 0 ? BLOCK_COLORS[ci % 5] : null;
    paintTileBase(c, col);
    if (ci >= 0) {
      c.save(); c.translate(64, 66); c.scale(0.68, 0.68); c.translate(-64, -66);
      paintIcon(c, col.icon);
      c.restore();
    }
    SPR[key] = cv;
    return cv;
  }
  /* 타일 그리기 — x,y,size 는 논리 좌표(칸 크기) */
  function drawTileSprite(ci, x, y, size, sc) {
    var m = size * 0.072;
    var spr = tileSprite(ci);
    if (sc && sc !== 1) {
      var cx = x + size / 2, cy = y + size / 2;
      ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc); ctx.translate(-cx, -cy);
      ctx.drawImage(spr, x - m, y - m, size + m * 2, size + m * 2);
      ctx.restore();
    } else {
      ctx.drawImage(spr, x - m, y - m, size + m * 2, size + m * 2);
    }
  }

  /* ── 뱀 비늘 갑옷판 3종 (64×48) ── */
  function scaleStamp(v) {
    var key = 'sc' + v;
    if (SPR[key]) return SPR[key];
    var cv = makeCanvas(64, 48), c = cv.getContext('2d');
    c.beginPath();
    c.moveTo(32, 2);
    c.bezierCurveTo(52, 2, 62, 14, 61, 26);
    c.bezierCurveTo(60, 38, 46, 44, 32, 47);
    c.bezierCurveTo(18, 44, 4, 38, 3, 26);
    c.bezierCurveTo(2, 14, 12, 2, 32, 2);
    c.closePath();
    var top = v === 1 ? '#e6f09a' : (v === 2 ? '#c0d45f' : '#d6e47e');
    var mid = v === 1 ? '#b3cd50' : (v === 2 ? '#94ae38' : '#a8c448');
    var bot = v === 1 ? '#6f8a24' : (v === 2 ? '#5a731c' : '#637d1f');
    var g = c.createLinearGradient(32, 2, 32, 47);
    g.addColorStop(0, top); g.addColorStop(0.45, mid); g.addColorStop(1, bot);
    c.fillStyle = g; c.fill();
    c.lineWidth = 3; c.strokeStyle = 'rgba(32,46,8,0.92)'; c.stroke();
    c.save(); c.clip();
    /* 가운데 능선 하이라이트 */
    c.strokeStyle = 'rgba(255,255,208,0.78)'; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(32, 6); c.quadraticCurveTo(36, 22, 32, 37); c.stroke();
    c.strokeStyle = 'rgba(255,255,224,0.36)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(13, 12); c.quadraticCurveTo(9, 22, 13, 32); c.stroke();
    c.beginPath(); c.moveTo(51, 12); c.quadraticCurveTo(55, 22, 51, 32); c.stroke();
    /* 아래쪽 그늘 */
    var sg = c.createLinearGradient(0, 22, 0, 48);
    sg.addColorStop(0, 'rgba(18,28,4,0)'); sg.addColorStop(1, 'rgba(18,28,4,0.58)');
    c.fillStyle = sg; c.fillRect(0, 22, 64, 26);
    c.fillStyle = 'rgba(38,54,10,0.38)';
    c.beginPath(); c.arc(22, 17, 2.2, 0, TAU); c.fill();
    c.beginPath(); c.arc(44, 23, 2, 0, TAU); c.fill();
    c.restore();
    SPR[key] = cv;
    return cv;
  }

  /* ── 뱀 머리 스프라이트 (정면 +x 를 향함, 논리 64×45, 3배 해상도) ── */
  function dragonHeadSprite() {
    if (SPR.dhead) return SPR.dhead;
    var S3 = 3, cv = makeCanvas(64 * S3, 45 * S3), c = cv.getContext('2d');
    c.setTransform(S3, 0, 0, S3, 32 * S3, 22.5 * S3);
    c.lineJoin = 'round'; c.lineCap = 'round';
    /* 뒤쪽 뿔 2개 */
    function horn(pts, w0, w1) {
      c.beginPath();
      c.moveTo(pts[0][0], pts[0][1]);
      c.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]);
      c.quadraticCurveTo(pts[3][0], pts[3][1], pts[4][0], pts[4][1]);
      c.closePath();
      var hg = c.createLinearGradient(pts[0][0], pts[0][1], pts[2][0], pts[2][1]);
      hg.addColorStop(0, '#f6ecbf'); hg.addColorStop(0.5, '#d9c283'); hg.addColorStop(1, '#9c7c3f');
      c.fillStyle = hg; c.fill();
      c.lineWidth = 2; c.strokeStyle = '#57401a'; c.stroke();
    }
    horn([[-8, -13], [-16, -24], [-30, -30], [-24, -20], [-16, -8]], 0, 0);
    horn([[-15, -6], [-24, -15], [-36, -16], [-28, -9], [-20, -1]], 0, 0);
    /* 아가미 가시 3개 */
    for (var k = 0; k < 3; k++) {
      var sy = -2 + k * 6;
      c.beginPath(); c.moveTo(-22, sy); c.lineTo(-33 + k * 1.5, sy + 3); c.lineTo(-21, sy + 5); c.closePath();
      c.fillStyle = '#8fa834'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = '#2c3a0b'; c.stroke();
    }
    /* 아래턱 */
    c.beginPath();
    c.moveTo(-2, 10);
    c.quadraticCurveTo(12, 12, 27, 10);
    c.quadraticCurveTo(31, 13, 26, 18);
    c.quadraticCurveTo(14, 22, 0, 20);
    c.quadraticCurveTo(-8, 17, -10, 12);
    c.closePath();
    var jg = c.createLinearGradient(0, 10, 0, 21);
    jg.addColorStop(0, '#8aa635'); jg.addColorStop(1, '#4d6618');
    c.fillStyle = jg; c.fill(); c.lineWidth = 2.2; c.strokeStyle = '#2a3a0a'; c.stroke();
    /* 입속 (어두운 붉은색) */
    c.beginPath(); c.moveTo(2, 9); c.quadraticCurveTo(14, 11, 27, 9); c.quadraticCurveTo(20, 14, 4, 13); c.closePath();
    c.fillStyle = '#4a1512'; c.fill();
    /* 아래턱 이빨 */
    c.fillStyle = '#fffbe8';
    c.beginPath(); c.moveTo(16, 12); c.lineTo(18, 8.5); c.lineTo(20, 12); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(8, 12); c.lineTo(10, 9); c.lineTo(12, 12); c.closePath(); c.fill();
    /* 윗머리 + 주둥이 실루엣 */
    c.beginPath();
    c.moveTo(-24, -6);
    c.bezierCurveTo(-22, -20, -8, -25, 5, -21);
    c.bezierCurveTo(13, -18, 20, -15, 26, -11);
    c.bezierCurveTo(34, -7, 37, -1, 35, 5);
    c.bezierCurveTo(33, 9, 26, 10.5, 18, 10.5);
    c.lineTo(2, 10);
    c.bezierCurveTo(-8, 15, -19, 13, -24, 6);
    c.closePath();
    var hg2 = c.createLinearGradient(-14, -24, 14, 16);
    hg2.addColorStop(0, '#e2ee90'); hg2.addColorStop(0.4, '#aecb4c'); hg2.addColorStop(0.8, '#6d8a23'); hg2.addColorStop(1, '#4a6116');
    c.fillStyle = hg2; c.fill();
    c.lineWidth = 2.4; c.strokeStyle = '#26360a'; c.stroke();
    /* 윗턱 이빨 2개 */
    c.fillStyle = '#fffbe8';
    c.beginPath(); c.moveTo(22, 10.5); c.lineTo(22, 15.5); c.lineTo(18.5, 10.5); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(13, 10.5); c.lineTo(13, 15); c.lineTo(9.6, 10.5); c.closePath(); c.fill();
    /* 머리 윗면 비늘 판 */
    c.strokeStyle = 'rgba(46,62,12,0.55)'; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(-14, -14); c.quadraticCurveTo(-6, -19, 2, -16); c.stroke();
    c.beginPath(); c.moveTo(-4, -13); c.quadraticCurveTo(6, -17, 14, -12); c.stroke();
    c.beginPath(); c.moveTo(8, -9); c.quadraticCurveTo(16, -12, 23, -7); c.stroke();
    /* 콧등 하이라이트 */
    c.strokeStyle = 'rgba(255,255,210,0.6)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(10, -15); c.quadraticCurveTo(20, -11, 30, -4); c.stroke();
    /* 콧구멍 */
    c.fillStyle = '#233008';
    c.beginPath(); c.ellipse(30, 1.4, 1.9, 1.2, -0.4, 0, TAU); c.fill();
    /* 눈두덩 그늘 + 눈 */
    c.beginPath(); c.ellipse(9, -8.4, 6.2, 4.8, -0.22, 0, TAU); c.fillStyle = '#1c2807'; c.fill();
    var eg = c.createRadialGradient(7.6, -10, 0.4, 9, -8.4, 4.2);
    eg.addColorStop(0, '#fff6a8'); eg.addColorStop(0.45, '#ffb422'); eg.addColorStop(1, '#a35200');
    c.beginPath(); c.ellipse(9.2, -8.4, 3.5, 3.4, -0.22, 0, TAU); c.fillStyle = eg; c.fill();
    c.fillStyle = '#2a1200';
    c.beginPath(); c.ellipse(9.4, -8.4, 1.0, 2.8, 0, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.95)';
    c.beginPath(); c.arc(8.0, -9.8, 1.0, 0, TAU); c.fill();
    /* 눈썹 능선 */
    c.strokeStyle = '#5e7a1c'; c.lineWidth = 2.8;
    c.beginPath(); c.moveTo(0.5, -14.6); c.quadraticCurveTo(8, -16.4, 17.5, -11.6); c.stroke();
    /* 볼 비늘 반짝 */
    c.fillStyle = 'rgba(255,255,200,0.5)';
    c.beginPath(); c.ellipse(-4, -6, 5, 2.2, -0.4, 0, TAU); c.fill();
    SPR.dhead = cv;
    SPR.dheadLX = 8.8; SPR.dheadLY = -8.4;   // 눈 위치(머리 중심 기준 논리 좌표)
    return cv;
  }

  /* ── 강철 가시 원뿔 스프라이트 (2.5배, 논리 48×30, 왼쪽을 향함) ── */
  function buildConeSprite() {
    if (SPR.cone) return;
    var sc = 2.5, cv = makeCanvas(48 * sc, 30 * sc), c = cv.getContext('2d');
    c.setTransform(sc, 0, 0, sc, 0, 0);
    /* 베이스 칼라 */
    var cg = c.createLinearGradient(0, 0, 0, 30);
    cg.addColorStop(0, '#f4f8fc'); cg.addColorStop(0.3, '#aebbcb'); cg.addColorStop(0.65, '#5c6879'); cg.addColorStop(1, '#2b3340');
    rr(c, 37, 0.5, 10, 29, 2.5); c.fillStyle = cg; c.fill();
    c.lineWidth = 1.4; c.strokeStyle = '#141a22'; c.stroke();
    /* 원뿔 몸통 */
    c.beginPath();
    c.moveTo(37, 2.5);
    c.quadraticCurveTo(20, 7.5, 1.5, 14.6);
    c.quadraticCurveTo(20, 22.5, 37, 27.5);
    c.closePath();
    var g = c.createLinearGradient(0, 2, 0, 28);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.16, '#e6edf5'); g.addColorStop(0.38, '#aebccd'); g.addColorStop(0.58, '#73839a'); g.addColorStop(0.8, '#414d60'); g.addColorStop(1, '#1f2632');
    c.fillStyle = g; c.fill();
    c.lineWidth = 1.6; c.strokeStyle = '#131920'; c.stroke();
    c.save(); c.clip();
    /* 위쪽 하이라이트 띠 */
    c.beginPath(); c.moveTo(35, 7); c.quadraticCurveTo(20, 10.2, 7, 14); c.quadraticCurveTo(20, 12.6, 35, 11.2); c.closePath();
    c.fillStyle = 'rgba(255,255,255,0.85)'; c.fill();
    /* 아래쪽 반사광 */
    c.beginPath(); c.moveTo(35, 24); c.quadraticCurveTo(22, 21.5, 12, 16.6); c.quadraticCurveTo(24, 22.6, 35, 26.2); c.closePath();
    c.fillStyle = 'rgba(160,200,255,0.28)'; c.fill();
    c.restore();
    /* 금장 칼라 링 */
    var rg = c.createLinearGradient(0, 0, 0, 30);
    rg.addColorStop(0, '#fff0b0'); rg.addColorStop(0.4, '#e3ac42'); rg.addColorStop(1, '#8a5a10');
    rr(c, 34.5, 1.6, 4, 26.8, 1.6); c.fillStyle = rg; c.fill();
    c.lineWidth = 1; c.strokeStyle = 'rgba(70,40,5,.8)'; c.stroke();
    SPR.cone = cv;
    /* pr15: 공주 쪽(오른쪽)을 향하는 원뿔 — 왼쪽을 향하는 스프라이트를 좌우 반전해 캐시 */
    var rv = makeCanvas(48 * sc, 30 * sc), rc = rv.getContext('2d');
    rc.translate(48 * sc, 0); rc.scale(-1, 1); rc.drawImage(cv, 0, 0);
    SPR.coneR = rv;
  }

  /* ══════════════════════════════════════════════════════════
     동적 장면 — 자갈 더미 · 비늘 뱀(용) · 가시 피스톤 벽
     ══════════════════════════════════════════════════════════ */

  /* 수로 S자 + 공주 방 바닥 + 수문에만 자갈을 그린다 (윗면 pileTopShown 이 내려올수록 줄어든다) */
  function drawPile(state, T) {
    var g = state.geom, pl = state.pile;
    if (!pl) return;
    var top = state.pileTopShown;
    if (top >= BY - 1) return;
    var r = pl.r, sx = pl.sx, sy = pl.sy, n = pl.n;
    var open = true;                                  // pr13: 전 단계 — 기둥 자리까지 자갈을 빈틈없이 이어서 채운다
    ctx.save();
    pebRegionPath(open);
    ctx.clip();
    /* 자갈 틈새 밑판 */
    ctx.fillStyle = '#170d06';
    ctx.fillRect(8, top - 1, 414, BY - top + 2);
    /* 아래쪽 그늘(깊이감) */
    var dg = ctx.createLinearGradient(0, top, 0, BY);
    dg.addColorStop(0, 'rgba(40,24,8,0)'); dg.addColorStop(1, 'rgba(26,15,5,0.38)');
    ctx.fillStyle = dg; ctx.fillRect(8, top, 414, BY - top);
    for (var k = 0; k < pl.rows + 2; k++) {
      var cy = top + r + k * sy;
      if (cy - r > BY + 2) break;
      var even = (k % 2) === 0;
      var cnt = even ? n : n - 1;
      var x0 = even ? pl.xL : pl.xL + sx / 2;
      for (var i = 0; i < cnt; i++) {
        var hsh = pileHash(k + 1, i + 3);
        var jx = (((hsh % 100) / 100) - 0.5) * 1.6;
        var jy = ((((hsh >>> 8) % 100) / 100) - 0.5) * 1.4;
        var x = x0 + i * sx + jx;
        var yy = cy + jy;
        if (k === 0) yy += Math.sin(x * 0.05 + T * 1.4) * 1.05;   // 윗면만 아주 조금 물결
        if (!inPebRegion(x, yy, open)) continue;
        var sc = 0.90 + (((hsh >>> 24) % 100) / 100) * 0.20;
        drawOnePebble(x, yy, r * sc, (hsh >>> 16) % 8, 0);
      }
    }
    /* 윗면 햇빛 반짝 — 내려오는 윗면 선이 또렷하게 */
    var hg = ctx.createLinearGradient(0, top, 0, top + r * 2.6);
    hg.addColorStop(0, 'rgba(255,250,232,0.36)');
    hg.addColorStop(1, 'rgba(255,250,232,0)');
    ctx.fillStyle = hg;
    ctx.fillRect(8, top, 414, r * 2.6);
    ctx.restore();
  }

  /* 블록이 사라진 빈 칸으로 흘러내리는 중인 자갈 */
  function drawPourPebbles(state) {
    var arr = state.pour;
    if (!arr) return;
    for (var i = 0; i < arr.length; i++) {
      var p = arr[i];
      drawOnePebble(p.x, p.y, p.r, p.tone, p.ang);
    }
  }

  /* 블록이 사라진 칸에 자갈이 3×3으로 쏙 들어앉은 모습 */
  function drawPebCell(x, y, size, co, T) {
    rr(ctx, x + 2, y + 2, size - 4, size - 4, size * 0.2);
    var bg = ctx.createLinearGradient(0, y, 0, y + size);
    bg.addColorStop(0, '#241509'); bg.addColorStop(1, '#38220f');
    ctx.fillStyle = bg; ctx.fill();
    ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(10,5,2,.55)'; ctx.stroke();
    if (!co.ready) return;
    var bump = co.born < 0.2 ? 1 + (0.2 - co.born) * 0.9 : 1;
    var r = (size / 6) * clamp(bump, 1, 1.2);
    for (var i = 0; i < co.n; i++) {
      var col = i % 3, row = (i / 3) | 0;
      var px = x + size * ((1 + 2 * col) / 6);
      var py = y + size * ((1 + 2 * row) / 6);
      drawOnePebble(px, py, r, co.tones[i] || 0, i * 1.7 + (co.ts || 0));
    }
  }

  /* 구멍 막이(미사용 — 옛 구조 호환용) */
  function drawPlugs(state) {
    var pl = state.geom.plugs || [];
    for (var i = 0; i < pl.length; i++) {
      var p = pl[i];
      var x = p.x1, w = p.x2 - p.x1;
      rr(ctx, x + 1, p.y1 - 5, w - 2, 10, 5);
      ctx.fillStyle = '#8f5a2a'; ctx.fill();
      rr(ctx, x + 3, p.y1 - 3.5, w - 6, 5, 2.5);
      ctx.fillStyle = '#ecc48f'; ctx.fill();
    }
  }

  /* ── 비늘 뱀(공주를 노리는 수로의 주인) ───────────────────── */
  var DRAGON_SPINE = [[-8, 112], [24, 92], [60, 76], [100, 68], [140, 70], [176, 80], [204, 90], [214, 98]];
  /* pr11: 뱀의 이동 길 — 터널 천장을 타고 S자 수로 오른쪽 끝에서 수문으로 내려가 공주 방 안까지 기어 들어온다.
     위협 게이지(0~100%)만큼 이 길의 앞(꼬리)부터 몸이 드러나고, 머리는 드러난 끝에서 진행 방향 10px 앞에 놓인다. */
  var DRAGON_PATH = DRAGON_SPINE.concat([[224, 108], [234, 120], [243, 134], [250, 150], [255, 168], [258, 188], [259, 206], [268, 204], [279, 197], [290, 188]]);
  var DRAGON_HEAD = { x: 222, y: 104, rot: 0.55 };
  var DRAGON_GROW0 = 0.13;                      // 위협 0%일 때 왼쪽 벽에서 살짝 보이는 꼬리 길이 비율
  function resampleSpine(spine, ds) {
    var out = [], n = spine.length, target = 0, i = 0, total = spine[n - 1].s;
    while (target <= total) {
      while (i < n - 2 && spine[i + 1].s < target) i++;
      var a = spine[i], b = spine[i + 1];
      var t = b.s > a.s ? (target - a.s) / (b.s - a.s) : 0;
      var da = b.ang - a.ang;
      while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, ang: a.ang + da * t, s: target });
      target += ds;
    }
    return out;
  }
  function dragonSamples() {
    if (SPR.dstamps) return SPR.dstamps;
    var pts = sampleSmooth(DRAGON_PATH, 8), out = [], acc = 0;
    for (var i = 0; i < pts.length; i++) {
      if (i > 0) acc += Math.sqrt(Math.pow(pts[i][0] - pts[i - 1][0], 2) + Math.pow(pts[i][1] - pts[i - 1][1], 2));
      out.push({ x: pts[i][0], y: pts[i][1], s: acc });
    }
    for (var j = 0; j < out.length; j++) {
      var a = out[Math.max(0, j - 1)], b = out[Math.min(out.length - 1, j + 1)];
      out[j].ang = Math.atan2(b.y - a.y, b.x - a.x);
    }
    SPR.dspineLen = acc;
    SPR.dstamps = resampleSpine(out, 7.4);
    return SPR.dstamps;
  }
  function dragonRadius(s) {
    /* 길이가 길어진 pr11 경로에서도 굵기 프로필은 pr10과 같은 실제 거리(px) 기준을 쓴다 */
    var r = 11.5 + 10.5 * Math.min(1, s / 81);
    if (s > 171) r -= 3 * Math.min(1, (s - 171) / 67);
    return r;
  }
  /* ── pr11: 뱀 단계의 유일한 위협 — 거대 뱀이 터널에서 수문·공주 방 쪽으로 기어 들어온다 ── */
  function drawDragon(state, T) {
    var st = dragonSamples(), L = SPR.dspineLen;
    var head = dragonHeadSprite();
    var n = st.length, i;
    /* 위협 게이지가 오를수록 몸이 길게 드러난다 (꼬리 → 머리 순으로 기어 들어옴) */
    var p = clamp(state.chaserShown == null ? 0 : state.chaserShown, 0, 1);
    if (state.status === 'clear') p = 0;
    else if (state.status === 'win') p *= Math.max(0, 1 - state.winT * 1.2);
    var grow = DRAGON_GROW0 + (1 - DRAGON_GROW0) * p;
    var lunge = state.status === 'caught' ? easeOut(clamp(state.caughtT / 0.3, 0, 1)) : 0;
    var vis = clamp(grow * L, 0, L);
    var trem = (p > 0.7 && state.status === 'playing') ? clamp((p - 0.7) / 0.3, 0, 1) : 0;
    var tjx = trem ? Math.sin(T * 43) * 1.4 * trem : 0;

    ctx.save();
    if (lunge > 0) ctx.translate(lunge * 18, 0);
    ctx.translate(tjx, 0);

    function slither(s) { return Math.sin(T * 2.3 - s * 0.05) * 2.2 * Math.min(1, s / 36 + 0.15); }
    function breathe(s) { return 1 + 0.035 * Math.sin(T * 2.0 - s * 0.02); }

    /* 터널 벽에 드리우는 그림자 (드러난 몸통 구간만) */
    ctx.save();
    ctx.lineCap = 'round';
    ctx.beginPath();
    var drew = false;
    for (i = 0; i < n; i++) {
      var q = st[i];
      if (q.s > vis) break;
      var nx = -Math.sin(q.ang), ny = Math.cos(q.ang);
      var x = q.x + nx * slither(q.s), y = q.y + ny * slither(q.s);
      if (!drew) { ctx.moveTo(x, y); drew = true; } else ctx.lineTo(x, y);
    }
    if (drew) {
      ctx.strokeStyle = 'rgba(0,0,0,0.30)'; ctx.lineWidth = 40;
      ctx.save(); ctx.translate(0, 14); ctx.stroke(); ctx.restore();
      ctx.lineWidth = 58; ctx.strokeStyle = 'rgba(0,0,0,0.16)'; ctx.stroke();
    }
    ctx.restore();

    /* 밑칠 (어두운 올리브 몸통) */
    for (i = 0; i < n; i++) {
      var q2 = st[i];
      if (q2.s > vis) break;
      var r2 = dragonRadius(q2.s) * breathe(q2.s);
      var nx2 = -Math.sin(q2.ang), ny2 = Math.cos(q2.ang);
      var sl2 = slither(q2.s);
      ctx.beginPath();
      ctx.arc(q2.x + nx2 * sl2, q2.y + ny2 * sl2, r2 * 0.98, 0, TAU);
      ctx.fillStyle = '#33430e'; ctx.fill();
    }
    /* 비늘 갑옷판 — 꼬리→머리 순서로 두 줄 엇갈려 겹친다 */
    for (i = 0; i < n; i++) {
      var q3 = st[i];
      if (q3.s > vis) break;
      var r3 = dragonRadius(q3.s) * breathe(q3.s);
      var nx3 = -Math.sin(q3.ang), ny3 = Math.cos(q3.ang);
      var sl3 = slither(q3.s);
      var lane = (i % 2 ? 1 : -1) * r3 * 0.26;
      var cx = q3.x + nx3 * (sl3 + lane), cy = q3.y + ny3 * (sl3 + lane);
      var w = r3 * 2.30, h = r3 * 1.86;
      var spr = scaleStamp((i * 7 + ((i / 3) | 0)) % 3);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(q3.ang + Math.PI / 2 + (i % 2 ? 0.05 : -0.05));
      ctx.drawImage(spr, -w / 2, -h / 2, w, h);
      ctx.restore();
    }

    /* 머리 — 드러난 몸통 끝에서 진행 방향으로 10px 앞 (pr10 머리 위치와 같은 방식) */
    var lastI = 0;
    for (i = 0; i < n; i++) { if (st[i].s <= vis) lastI = i; else break; }
    var hs = Math.min(L, vis + 10);
    var ha = st[lastI], hb = st[Math.min(n - 1, lastI + 1)];
    var hk = (hb.s > ha.s) ? clamp((hs - ha.s) / (hb.s - ha.s), 0, 1) : 0;
    var hx = lerp(ha.x, hb.x, hk), hy = lerp(ha.y, hb.y, hk);
    var bobY = Math.sin(T * 1.8) * 1.6;
    var rot = ha.ang - 0.125 + Math.sin(T * 1.3) * 0.035;
    ctx.save();
    ctx.translate(hx, hy + bobY);
    ctx.rotate(rot);
    ctx.drawImage(head, -32, -22.5, 64, 45);
    ctx.restore();
    /* 눈 반짝 (호박빛 맥동) */
    var lx = SPR.dheadLX, ly = SPR.dheadLY;
    var ex = hx + Math.cos(rot) * lx - Math.sin(rot) * ly;
    var ey = hy + bobY + Math.sin(rot) * lx + Math.cos(rot) * ly;
    var gl = 0.55 + 0.45 * Math.sin(T * 3.2);
    var eg = ctx.createRadialGradient(ex, ey, 0.4, ex, ey, 10);
    eg.addColorStop(0, 'rgba(255,238,150,' + (0.85 * gl).toFixed(2) + ')');
    eg.addColorStop(0.45, 'rgba(255,170,40,' + (0.42 * gl).toFixed(2) + ')');
    eg.addColorStop(1, 'rgba(255,150,20,0)');
    ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(ex, ey, 10, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,220,' + (0.55 + 0.45 * gl).toFixed(2) + ')';
    ctx.beginPath(); ctx.arc(ex, ey, 1.1, 0, TAU); ctx.fill();
    /* 콧김 한 모금 */
    var nlx = 31, nly = 1.4;
    var nx4 = hx + Math.cos(rot) * nlx - Math.sin(rot) * nly;
    var ny4 = hy + bobY + Math.sin(rot) * nlx + Math.cos(rot) * nly;
    for (var p2 = 0; p2 < 2; p2++) {
      var ph = ((T * 0.55 + p2 * 0.5) % 1);
      ctx.fillStyle = 'rgba(230,240,200,' + (0.24 * (1 - ph)).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(nx4 + ph * 12, ny4 - ph * 7 + Math.sin(T * 4 + p2) * 1.2, 2 + ph * 4.5, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  /* ── pr11: 보스 단계의 유일한 위협 — 수로 굴에 도사리는 미니 보스 ──
     위협 게이지가 오를수록 몸집이 커지고 붉게 달아오르며, 잡히는 순간 공주 방 쪽으로 덮친다. */
  function drawStageBoss(state, T) {
    var b = state.boss;
    if (!b) return;
    var p = clamp(state.chaserShown == null ? 0 : state.chaserShown, 0, 1);
    if (state.status === 'clear') p = 0;
    else if (state.status === 'win') p *= Math.max(0, 1 - state.winT * 1.2);
    var lunge = state.status === 'caught' ? easeOut(clamp(state.caughtT / 0.3, 0, 1)) : 0;
    var cx = 122 + lunge * 30, cy = 99 + Math.sin(T * 1.6) * 2.4;
    var r = 41 * (1 + 0.12 * p + 0.10 * lunge);
    var pulse = 0.5 + 0.5 * Math.sin(T * (2.4 + p * 4.2));
    /* 위협 오라 — 게이지가 오를수록 붉게 번진다 */
    if (!b.ko) {
      var aura = ctx.createRadialGradient(cx, cy, r * 0.35, cx, cy, r * (1.6 + 0.35 * p));
      aura.addColorStop(0, 'rgba(255,72,54,' + (0.10 + 0.34 * p + 0.12 * pulse * p).toFixed(3) + ')');
      aura.addColorStop(1, 'rgba(255,72,54,0)');
      ctx.fillStyle = aura;
      ctx.beginPath(); ctx.arc(cx, cy, r * 2.1, 0, TAU); ctx.fill();
      /* 이글거리는 위협 링 */
      ctx.save();
      ctx.strokeStyle = 'rgba(255,128,92,' + (0.22 + 0.5 * p * (0.55 + 0.45 * pulse)).toFixed(3) + ')';
      ctx.lineWidth = 2.4 + 2.2 * p;
      ctx.setLineDash([7, 6]);
      ctx.lineDashOffset = -T * 22;
      ctx.beginPath(); ctx.arc(cx, cy, r + 8 + p * 5, 0, TAU); ctx.stroke();
      ctx.restore();
    } else {
      /* 격파 후엔 잿빛 잔불만 남는다 */
      var dead = ctx.createRadialGradient(cx, cy, r * 0.3, cx, cy, r * 1.6);
      dead.addColorStop(0, 'rgba(150,160,180,0.22)'); dead.addColorStop(1, 'rgba(150,160,180,0)');
      ctx.fillStyle = dead; ctx.beginPath(); ctx.arc(cx, cy, r * 1.8, 0, TAU); ctx.fill();
    }
    drawBossPortrait(cx, cy, r, b.kind, T, b.ko, b.anim);
  }

  /* ── 강철 가시 피스톤 벽 (pr15: 공주 반대쪽 = 방 왼쪽 끝에서 시작해 위협 % 만큼 오른쪽 공주 쪽으로 다가온다) ──── */
  function drawSpikes(state, T) {
    buildConeSprite();
    var p = clamp(state.chaserShown == null ? 0 : state.chaserShown, 0, 1);
    if (state.status === 'clear') p = 0;
    else if (state.status === 'win') p *= Math.max(0, 1 - state.winT * 1.2);
    var lunge = state.status === 'caught' ? easeOut(clamp(state.caughtT / 0.3, 0, 1)) * 14 : 0;
    var trem = (state.status === 'playing' && p > 0.55) ? clamp((p - 0.55) / 0.45, 0, 1) : 0;
    var jx = trem ? Math.sin(T * 47) * trem * 2.0 : 0;
    var px = WALL_X0 + WALL_TRAVEL * p + lunge + jx;              // pr15: 판 왼쪽 x — 14(0%) → 274(100%), 가시 끝 63.5 → 323.5 (공주 326)
    var top = DIO.room.yRail, bot = DIO.room.yFloor;              // pr14: 천장 레일 아랫선(68) ~ 바닥 턱 윗선(267)에 1px 단위로 맞춤
    var ph = bot - top;
    var face = px + WALL_W;                                       // 판 오른쪽 면 — 가시가 뻗는 쪽(공주 쪽)

    /* 판 뒤(왼쪽) 그림자 — 판이 벽에서 떠 보이지 않게 뒤쪽에 옅은 그늘을 깐다 */
    if (px > DIO.room.x0 + 1) {
      var shd = ctx.createLinearGradient(px - 14, 0, px, 0);
      shd.addColorStop(0, 'rgba(8,4,0,0)');
      shd.addColorStop(1, 'rgba(8,4,0,0.40)');
      ctx.fillStyle = shd;
      ctx.fillRect(px - 14, top, 14, ph);
    }

    /* 압박 경고 (붉은 열기) — 판 앞쪽(오른쪽) 공간에 붉은 빛이 번진다 */
    if (p > 0.45) {
      var pk = (p - 0.45) / 0.55;
      var pul = 0.5 + 0.5 * Math.sin(T * (5 + pk * 7));
      var wg = ctx.createLinearGradient(face, 0, face + 52, 0);
      wg.addColorStop(0, 'rgba(255,70,40,' + (0.20 + 0.22 * pul * pk).toFixed(3) + ')');
      wg.addColorStop(1, 'rgba(255,60,40,0)');
      ctx.fillStyle = wg;
      ctx.fillRect(face, top, 52, ph);
    }

    /* 피스톤 판 (세로 강철 바) */
    var pg = ctx.createLinearGradient(px, 0, px + WALL_W, 0);
    pg.addColorStop(0, '#f6f9fd'); pg.addColorStop(0.18, '#cfd8e4'); pg.addColorStop(0.45, '#8794a6');
    pg.addColorStop(0.7, '#5c6879'); pg.addColorStop(0.88, '#a7b4c5'); pg.addColorStop(1, '#39424f');
    rr(ctx, px, top, WALL_W, ph, 2.5); ctx.fillStyle = pg; ctx.fill();
    ctx.lineWidth = 1.6; ctx.strokeStyle = '#12171f'; ctx.stroke();
    /* 위험 줄무늬 (판 위·아래 끝) */
    ctx.save();
    rr(ctx, px, top, WALL_W, ph, 2.5); ctx.clip();
    for (var hy = 0; hy < 2; hy++) {
      var yy = hy ? bot - 12 : top;
      ctx.fillStyle = '#f2c035'; ctx.fillRect(px, yy, WALL_W, 12);
      ctx.fillStyle = '#2a2a2e';
      for (var sx = -12; sx < 14; sx += 8) {
        ctx.beginPath(); ctx.moveTo(px + sx, yy + 12); ctx.lineTo(px + sx + 4, yy + 12); ctx.lineTo(px + sx + 12, yy); ctx.lineTo(px + sx + 8, yy); ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
    /* 리벳 */
    for (var ry = top + 18; ry < bot - 14; ry += 20) {
      ctx.beginPath(); ctx.arc(px + WALL_W / 2, ry, 1.9, 0, TAU);
      ctx.fillStyle = '#eef3fa'; ctx.fill();
      ctx.lineWidth = 0.8; ctx.strokeStyle = '#1a2029'; ctx.stroke();
    }
    /* 가시 원뿔 4개 — 판 오른쪽 면(face)에서 공주 쪽(오른쪽)으로 뻗는다 */
    var ys = [top + 26, top + 26 + (ph - 52) / 3, top + 26 + (ph - 52) * 2 / 3, bot - 26];
    for (var i = 0; i < ys.length; i++) {
      ctx.drawImage(SPR.coneR, px + 3, ys[i] - 15, 48, 30);
    }
  }

  /* ══════════════════════════════════════════════════════════
     퍼즐판 — 칸 홈(우물) · 금장 액자 · 광택 세라믹 타일
     ══════════════════════════════════════════════════════════ */
  function stageLayers(state) {
    var g = state.geom, key = g.cols + 'x' + g.rows + 'x' + g.cell;
    var k = 'stg_' + key;
    if (SPR[k]) return SPR[k];
    var BX = g.BX, BW = g.BW, BH = g.BH, BB = g.BB, cell = g.cell, cols = g.cols, rows = g.rows;

    /* 1) 퍼즐판 우물 — 칸마다 어둡게 파인 홈 */
    var well = makeCanvas(BW * LS, BH * LS), c = well.getContext('2d');
    c.setTransform(LS, 0, 0, LS, 0, 0);
    c.fillStyle = '#140c06'; c.fillRect(0, 0, BW, BH);
    for (var r = 0; r < rows; r++) for (var cc = 0; cc < cols; cc++) {
      var x = cc * cell, y = r * cell;
      rr(c, x + 2.5, y + 2.5, cell - 5, cell - 5, cell * 0.22);
      var sg = c.createLinearGradient(0, y, 0, y + cell);
      sg.addColorStop(0, '#0e0803'); sg.addColorStop(0.5, '#1c1109'); sg.addColorStop(1, '#2b1b0e');
      c.fillStyle = sg; c.fill();
      c.lineWidth = 2; c.strokeStyle = 'rgba(0,0,0,0.65)';
      rr(c, x + 3.6, y + 3.6, cell - 7.2, cell - 7.2, cell * 0.2); c.stroke();
      c.lineWidth = 1.2; c.strokeStyle = 'rgba(255,214,160,0.13)';
      c.beginPath(); c.moveTo(x + 8, y + cell - 4.4); c.lineTo(x + cell - 8, y + cell - 4.4); c.stroke();
    }

    /* 2) 금장 액자 + 좌우 선반(수로 바닥 턱) */
    var FX0 = 4, FY0 = BY - 10, FW = 422, FH = BH + 22;
    var frame = makeCanvas(FW * LS, FH * LS), f = frame.getContext('2d');
    f.setTransform(LS, 0, 0, LS, -FX0 * LS, -FY0 * LS);
    f.lineJoin = 'round';
    function ledge(x0, x1) {
      if (x1 - x0 < 4) return;
      var lg = f.createLinearGradient(0, BY - 7, 0, BY + 2);
      lg.addColorStop(0, '#ffe7a0'); lg.addColorStop(0.45, '#d99f38'); lg.addColorStop(1, '#8a5a12');
      rr(f, x0, BY - 7, x1 - x0, 9, 3); f.fillStyle = lg; f.fill();
      f.lineWidth = 1.4; f.strokeStyle = '#573206'; f.stroke();
      f.strokeStyle = 'rgba(255,248,214,0.75)'; f.lineWidth = 1.2;
      f.beginPath(); f.moveTo(x0 + 3, BY - 5.6); f.lineTo(x1 - 3, BY - 5.6); f.stroke();
    }
    ledge(8, BX - 9);
    ledge(BX + BW + 9, 424);
    var ox0 = BX - 9, oy0 = BY - 7, ox1 = BX + BW + 9, oy1 = BB + 10;
    var fr = f.createLinearGradient(0, oy0, 0, oy1);
    fr.addColorStop(0, '#fff1b8'); fr.addColorStop(0.22, '#e9b34b'); fr.addColorStop(0.72, '#b3731e'); fr.addColorStop(1, '#7a4d10');
    f.beginPath(); f.rect(ox0, oy0, ox1 - ox0, oy1 - oy0); f.rect(BX, BY, BW, BH);
    f.fillStyle = fr; f.fill('evenodd');
    f.beginPath(); f.rect(ox0, oy0, ox1 - ox0, oy1 - oy0); f.lineWidth = 2; f.strokeStyle = '#4e2d05'; f.stroke();
    /* 윗면 하이라이트 띠 */
    f.strokeStyle = 'rgba(255,250,224,0.8)'; f.lineWidth = 1.4;
    f.beginPath(); f.moveTo(ox0 + 8, oy0 + 1.8); f.lineTo(ox1 - 8, oy0 + 1.8); f.stroke();
    f.strokeStyle = 'rgba(255,240,190,0.45)'; f.lineWidth = 1.2;
    f.beginPath(); f.moveTo(ox0 + 1.8, oy0 + 8); f.lineTo(ox0 + 1.8, oy1 - 8); f.stroke();
    f.strokeStyle = 'rgba(70,38,4,0.6)'; f.lineWidth = 1.6;
    f.beginPath(); f.moveTo(ox0 + 8, oy1 - 1.8); f.lineTo(ox1 - 8, oy1 - 1.8); f.stroke();
    /* 안쪽 입술 그늘 + 밝은 립 */
    f.beginPath(); f.rect(BX, BY, BW, BH); f.lineWidth = 2.6; f.strokeStyle = 'rgba(34,16,2,0.88)'; f.stroke();
    f.beginPath(); f.rect(BX - 3.4, BY - 3.4, BW + 6.8, BH + 6.8); f.lineWidth = 1.3; f.strokeStyle = 'rgba(255,242,196,0.55)'; f.stroke();
    /* 모서리 장식 못 + 가운데 다이아몬드 */
    var studs = [[ox0 + 5, oy0 + 4.5], [ox1 - 5, oy0 + 4.5], [ox0 + 5, oy1 - 4.5], [ox1 - 5, oy1 - 4.5]];
    for (var si = 0; si < studs.length; si++) {
      var st2 = studs[si];
      var rg = f.createRadialGradient(st2[0] - 1, st2[1] - 1.2, 0.4, st2[0], st2[1], 4.4);
      rg.addColorStop(0, '#fffbe0'); rg.addColorStop(0.5, '#f0b94a'); rg.addColorStop(1, '#8a5710');
      f.beginPath(); f.arc(st2[0], st2[1], 3.6, 0, TAU); f.fillStyle = rg; f.fill();
      f.lineWidth = 1.2; f.strokeStyle = '#4e2d05'; f.stroke();
    }
    var dm = (ox0 + ox1) / 2;
    for (var di = 0; di < 2; di++) {
      var dy = di ? oy1 - 4.5 : oy0 + 4.5;
      diamond(f, dm, dy, 4.2, rgba('#7a4a0a', 0.55));
      diamond(f, dm, dy - 0.7, 3.2, 'rgba(255,244,200,0.6)');
    }
    /* 옆면 가운데 못 */
    for (var sy = 0; sy < 3; sy++) {
      var yy2 = oy0 + (oy1 - oy0) * (0.25 + sy * 0.25);
      for (var sd = 0; sd < 2; sd++) {
        var sx2 = sd ? ox1 - 4.5 : ox0 + 4.5;
        f.beginPath(); f.arc(sx2, yy2, 2.2, 0, TAU); f.fillStyle = '#ffe9a6'; f.fill();
        f.lineWidth = 1; f.strokeStyle = '#6a3f08'; f.stroke();
      }
    }

    SPR[k] = { well: well, frame: frame, fx0: FX0, fy0: FY0, fw: FW, fh: FH };
    return SPR[k];
  }
  function diamond(c, cx, cy, r, col) {
    c.beginPath(); c.moveTo(cx, cy - r); c.lineTo(cx + r, cy); c.lineTo(cx, cy + r); c.lineTo(cx - r, cy); c.closePath();
    c.fillStyle = col; c.fill();
  }

  function drawBoard(state, T) {
    var g = state.geom, BX = g.BX, BW = g.BW, cell = g.cell, cols = g.cols, rows = g.rows, BB = g.BB;
    var SL = stageLayers(state);
    ctx.drawImage(SL.well, BX, BY, BW, g.BH);

    /* 애니메이션 상태 (교환·팡·낙하·셔플) */
    var an = state.anim;
    var swA = null, swB = null, swK = 0, popSet = null, popK = 0, fallDy = null, fallK = 0, shufA = 0;
    if (an) {
      if (an.kind === 'swap') {
        swA = an.a; swB = an.b;
        swK = easeInOut(clamp(an.t / an.dur, 0, 1));
      } else if (an.kind === 'pop') {
        popSet = an.keys; popK = clamp(an.t / an.dur, 0, 1);
      } else if (an.kind === 'fall') {
        fallDy = an.dy; fallK = easeOut(clamp(an.t / an.dur, 0, 1));
      } else if (an.kind === 'shuffle') {
        shufA = Math.sin(clamp(an.t / an.dur, 0, 1) * Math.PI);
      }
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(BX - 2, BY - 2, BW + 4, g.BH + 4);
    ctx.clip();
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        var x = BX + c * cell, y = BY + r * cell;
        var co = state.grid[r][c];
        var key = r * cols + c;
        var ox = 0, oy = 0, sc = 1, al = 1;
        if (swA) {
          if (r === swA[0] && c === swA[1]) { ox = (swB[1] - swA[1]) * cell * swK; oy = (swB[0] - swA[0]) * cell * swK; }
          else if (r === swB[0] && c === swB[1]) { ox = (swA[1] - swB[1]) * cell * swK; oy = (swA[0] - swB[0]) * cell * swK; }
        }
        if (popSet && popSet.indexOf(key) >= 0) {
          sc = (1 + 0.22 * popK) * Math.max(0.15, 1 - popK * popK);
          al = clamp(1.25 - popK, 0, 1);
        }
        if (fallDy) {
          var fdy = fallDy[key] || 0;
          if (fdy) oy = -fdy * cell * (1 - fallK);
        }
        if (shufA > 0) { sc *= 1 - 0.14 * shufA; al *= 1 - 0.4 * shufA; }

        /* 선택된 칸 강조 테두리 */
        if (state.sel && state.sel[0] === r && state.sel[1] === c && state.status === 'playing') {
          var pul = 0.55 + 0.45 * Math.sin(T * 8);
          ctx.save();
          ctx.lineWidth = 4;
          ctx.strokeStyle = 'rgba(255,240,150,' + (0.55 + 0.35 * pul) + ')';
          rr(ctx, x + 1.5, y + 1.5, cell - 3, cell - 3, cell * 0.26);
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,246,190,' + (0.16 + 0.14 * pul) + ')';
          rr(ctx, x + 2, y + 2, cell - 4, cell - 4, cell * 0.24);
          ctx.fill();
          ctx.restore();
        }

        if (!co) continue;
        ctx.save();
        ctx.globalAlpha = al;
        ctx.translate(ox + x + cell / 2, oy + y + cell / 2);
        ctx.scale(sc, sc);
        ctx.translate(-(x + cell / 2), -(y + cell / 2));
        if (co.t === 'peb') drawPebCell(x, y, cell, co, T);
        else if (co.t === 'bomb') { drawTileSprite(-1, x, y, cell); drawBombCell(x, y, cell, T, co); }
        else if (co.t === 'rocket') { drawTileSprite(-1, x, y, cell); drawRocketCell(x, y, cell, T, co); }
        else if (co.t === 'rainbow') { drawTileSprite(-1, x, y, cell); drawRainbowCell(x, y, cell, T, co); }
        else if (co.t === 'stone') drawStoneCell(x, y, cell, T, co);
        else {
          drawTileSprite(co.c == null ? -1 : (co.c % 5), x, y, cell);
          if (co.ice > 0) drawIceOverlay(x, y, cell, co, T);
          if (co.lock) drawLockOverlay(x, y, cell, co, T);
        }
        ctx.restore();
      }
    }
    /* 5초 무입력 힌트 — 유효 스왑 2칸(또는 특수 1칸)을 은은하게 반짝 */
    if (state.hint && state.status === 'playing' && !an) {
      var hGlow = 0.5 + 0.5 * Math.sin(T * 4.6);
      for (var hi = 0; hi < state.hint.cells.length; hi++) {
        var hr0 = state.hint.cells[hi][0], hc0 = state.hint.cells[hi][1];
        var hx0 = BX + hc0 * cell, hy0 = BY + hr0 * cell;
        ctx.save();
        ctx.shadowColor = 'rgba(255,214,70,1)';
        ctx.shadowBlur = 8 + 10 * hGlow;
        ctx.lineWidth = Math.max(3, cell * 0.085);
        ctx.strokeStyle = 'rgba(255,240,150,' + (0.52 + 0.44 * hGlow).toFixed(2) + ')';
        rr(ctx, hx0 + 2.5, hy0 + 2.5, cell - 5, cell - 5, cell * 0.24);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,246,180,' + (0.10 + 0.20 * hGlow).toFixed(2) + ')';
        ctx.fill();
        ctx.restore();
        var spk = 0.55 + 0.45 * Math.sin(T * 8 + hi * 1.7);
        ctx.save();
        ctx.globalAlpha = 0.45 + 0.5 * spk;
        drawStar(hx0 + cell - 8, hy0 + 9, cell * 0.14 * (0.75 + 0.45 * spk), cell * 0.05, '#fff6c4');
        ctx.restore();
      }
    }
    ctx.restore();
    /* 금장 액자 (타일 위에 마지막으로 — 안쪽 입술 그늘이 타일 가장자리를 감싼다) */
    ctx.drawImage(SL.frame, SL.fx0, SL.fy0, SL.fw, SL.fh);
  }

  /* ══════════════════════════════════════════════════════════
     바닥 — 배수 수로 · 횃불 화로 · 금빛 아치 탈출문 (EXIT)
     ══════════════════════════════════════════════════════════ */
  function drawBrazier(x, y, T, sc) {
    sc = sc || 1;
    ctx.save();
    ctx.translate(x, y); ctx.scale(sc, sc);
    /* 불빛 */
    var fl = 0.75 + 0.25 * Math.sin(T * 9 + x * 0.3) + 0.08 * Math.sin(T * 23 + x);
    var gl = ctx.createRadialGradient(0, -30, 2, 0, -30, 46);
    gl.addColorStop(0, 'rgba(255,206,110,' + (0.55 * fl).toFixed(3) + ')');
    gl.addColorStop(0.45, 'rgba(255,150,50,' + (0.22 * fl).toFixed(3) + ')');
    gl.addColorStop(1, 'rgba(255,130,30,0)');
    ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, -30, 46, 0, TAU); ctx.fill();
    /* 받침 기둥 */
    var pg = ctx.createLinearGradient(-5, 0, 5, 0);
    pg.addColorStop(0, '#6a727e'); pg.addColorStop(0.45, '#b9c3d0'); pg.addColorStop(1, '#3c444f');
    rr(ctx, -4.2, -16, 8.4, 16, 2); ctx.fillStyle = pg; ctx.fill();
    ctx.lineWidth = 1.2; ctx.strokeStyle = '#1a1f26'; ctx.stroke();
    /* 화로 그릇 */
    ctx.beginPath(); ctx.moveTo(-12, -22); ctx.lineTo(12, -22); ctx.lineTo(8, -12); ctx.lineTo(-8, -12); ctx.closePath();
    var bg = ctx.createLinearGradient(0, -22, 0, -12);
    bg.addColorStop(0, '#d7e0ec'); bg.addColorStop(0.5, '#7c8798'); bg.addColorStop(1, '#333b46');
    ctx.fillStyle = bg; ctx.fill();
    ctx.lineWidth = 1.4; ctx.strokeStyle = '#171c23'; ctx.stroke();
    /* 숯 */
    ctx.fillStyle = '#ff8c2a'; ctx.beginPath(); ctx.ellipse(0, -22.5, 9, 2.6, 0, 0, TAU); ctx.fill();
    /* 불꽃 */
    var f1 = 1 + 0.24 * Math.sin(T * 13 + x) + 0.1 * Math.sin(T * 31 + x * 2);
    var fg = ctx.createRadialGradient(0, -28, 1, 0, -30, 14 * f1);
    fg.addColorStop(0, '#fffde8'); fg.addColorStop(0.35, '#ffe066'); fg.addColorStop(0.72, '#ff9a24'); fg.addColorStop(1, 'rgba(255,90,10,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-7, -22);
    ctx.quadraticCurveTo(-9 * f1, -34, 0, -30 - 14 * f1);
    ctx.quadraticCurveTo(9 * f1, -34, 7, -22);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff7cc';
    ctx.beginPath(); ctx.ellipse(0, -27, 2.6, 5.2 * f1, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawLeaf(ix, iy, iw, ih, side, open) {
    /* side: -1 왼쪽 문짝, +1 오른쪽 문짝. open: 0 닫힘 → 1 활짝 */
    var half = iw / 2;
    var ang = clamp(open, 0, 1) * 1.40;
    var face = Math.max(0.14, Math.cos(ang));
    var wLeaf = half * face;
    var x = side < 0 ? ix : ix + iw - wLeaf;
    var lg = ctx.createLinearGradient(0, iy, 0, iy + ih);
    lg.addColorStop(0, '#ffe2a4');
    lg.addColorStop(0.5, '#cf8a3a');
    lg.addColorStop(1, '#8f5520');
    ctx.fillStyle = lg;
    ctx.fillRect(x, iy, wLeaf, ih);
    if (open < 0.72) {
      ctx.save();
      ctx.globalAlpha = clamp((0.72 - open) / 0.3, 0, 1);
      ctx.strokeStyle = 'rgba(105,56,18,.5)'; ctx.lineWidth = 1.5;
      var planks = 3;
      for (var i = 1; i < planks; i++) {
        var px = x + (wLeaf * i) / planks;
        ctx.beginPath(); ctx.moveTo(px, iy); ctx.lineTo(px, iy + ih); ctx.stroke();
      }
      ctx.strokeStyle = '#6f3f16'; ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, iy + 1, wLeaf - 2, ih - 2);
      /* 황동 띠 */
      ctx.fillStyle = 'rgba(255,214,110,.85)';
      ctx.fillRect(x + 2, iy + ih * 0.22, wLeaf - 4, 3);
      ctx.fillRect(x + 2, iy + ih * 0.74, wLeaf - 4, 3);
      /* 금장 손잡이 */
      if (wLeaf > 16) {
        var hx = side < 0 ? x + wLeaf - 7 : x + 7;
        ctx.fillStyle = '#ffd866'; ctx.strokeStyle = '#8a5510'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(hx, iy + ih * 0.56, 3.6, 0, TAU); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }
    if (open > 0.04) {
      var edgeW = Math.max(1.5, wLeaf * 0.42 + Math.sin(ang) * 2.2);
      var ex = side < 0 ? x + wLeaf - edgeW : x;
      var eg = ctx.createLinearGradient(0, iy, 0, iy + ih);
      eg.addColorStop(0, '#fff2c4');
      eg.addColorStop(0.5, '#eeb55f');
      eg.addColorStop(1, '#a86a28');
      ctx.fillStyle = eg;
      ctx.fillRect(ex, iy, edgeW, ih);
      ctx.strokeStyle = 'rgba(96,54,18,.75)'; ctx.lineWidth = 1.4;
      ctx.strokeRect(x + 0.5, iy + 0.5, wLeaf - 1, ih - 1);
    }
  }

  function drawDoor(state, T) {
    var g = state.geom;
    var w = 96;
    var doorH = clamp(H - 12 - (g.BB + 14) - 10, 62, 96);
    var doorX = W / 2 - w / 2, doorBot = H - 12, doorTop = doorBot - doorH;
    var cx = W / 2;
    g.doorCy = doorTop + doorH * 0.56;
    var open = state.status === 'clear' ? 1 : clamp(state.doorOpen || 0, 0, 1);
    var gx = clamp(open / 0.75, 0, 1);

    /* 활짝 열렸을 때: 양옆 벽으로 젖혀 붙은 문짝 */
    if (gx > 0.02) {
      var pw = 6 + gx * 3;
      for (var si = 0; si < 2; si++) {
        var sd = si ? 1 : -1;
        var px = sd < 0 ? doorX - pw : doorX + w;
        ctx.save();
        ctx.globalAlpha = gx;
        var pg = ctx.createLinearGradient(0, doorTop + 8, 0, doorBot);
        pg.addColorStop(0, '#ffe2a4'); pg.addColorStop(0.5, '#cf8a3a'); pg.addColorStop(1, '#8f5520');
        rr(ctx, px, doorTop + 10, pw, doorH - 14, 2.5);
        ctx.fillStyle = pg; ctx.fill();
        ctx.lineWidth = 1.8; ctx.strokeStyle = '#6f3f16'; ctx.stroke();
        ctx.fillStyle = '#ffd866'; ctx.strokeStyle = '#8a5510'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(sd < 0 ? px + pw - 3.4 : px + 3.4, doorTop + doorH * 0.56, 2.6, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    }

    /* 금빛 아치 문틀 */
    ctx.beginPath();
    ctx.moveTo(doorX, doorBot);
    ctx.lineTo(doorX, doorTop + w / 2);
    ctx.arc(cx, doorTop + w / 2, w / 2, Math.PI, 0);
    ctx.lineTo(doorX + w, doorBot);
    ctx.closePath();
    var fg = ctx.createLinearGradient(0, doorTop, 0, doorBot);
    fg.addColorStop(0, '#ffe98c'); fg.addColorStop(0.5, '#f0ac3c'); fg.addColorStop(1, '#bd7418');
    ctx.fillStyle = fg; ctx.fill();
    ctx.lineWidth = 3.5; ctx.strokeStyle = '#7c4a0c'; ctx.stroke();
    /* 문틀 하이라이트 */
    ctx.strokeStyle = 'rgba(255,250,220,0.75)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(cx, doorTop + w / 2, w / 2 - 2.2, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();

    /* 문 안쪽 */
    var ix = doorX + 7, iy = doorTop + 7, iw = w - 14, ih = doorH - 9;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ix, doorBot - 2);
    ctx.lineTo(ix, iy + iw / 2);
    ctx.arc(cx, iy + iw / 2, iw / 2, Math.PI, 0);
    ctx.lineTo(ix + iw, doorBot - 2);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = '#241204';
    ctx.fillRect(ix, iy, iw, ih + 4);
    if (open > 0.01) {
      var lg = ctx.createRadialGradient(cx, iy + ih * 0.55, 3, cx, iy + ih * 0.62, ih * 1.05);
      lg.addColorStop(0, '#fffdf0');
      lg.addColorStop(0.38, '#fff2a0');
      lg.addColorStop(0.75, '#ffcf4e');
      lg.addColorStop(1, '#e3921c');
      ctx.globalAlpha = open;
      ctx.fillStyle = lg;
      ctx.fillRect(ix, iy, iw, ih + 4);
      ctx.fillStyle = 'rgba(255,252,222,.62)';
      for (var i = 0; i < 6; i++) {
        var ang = -Math.PI / 2 + (i - 2.5) * 0.34 + Math.sin(T * 2.6 + i * 1.3) * 0.06;
        ctx.beginPath();
        ctx.moveTo(cx, iy + ih * 0.86);
        ctx.lineTo(cx + Math.cos(ang - 0.05) * 170, iy + ih * 0.86 + Math.sin(ang - 0.05) * 170);
        ctx.lineTo(cx + Math.cos(ang + 0.05) * 170, iy + ih * 0.86 + Math.sin(ang + 0.05) * 170);
        ctx.closePath(); ctx.fill();
      }
      for (var s = 0; s < 4; s++) {
        var sx = cx + Math.sin(T * 1.7 + s * 2.1) * iw * 0.28;
        var sy = iy + ih * (0.32 + 0.14 * s) + Math.cos(T * 2.3 + s) * 4;
        ctx.globalAlpha = open * (0.45 + 0.4 * Math.sin(T * 4 + s * 1.9));
        drawStar(sx, sy, 4.2, 1.8, '#fffef2');
      }
      ctx.globalAlpha = 1;
    }
    /* 문짝 */
    drawLeaf(ix, iy, iw, ih + 4, -1, open);
    drawLeaf(ix, iy, iw, ih + 4, 1, open);
    /* 닫힌 문 가운데 금빛 왕관 문장 */
    if (open < 0.45) {
      ctx.globalAlpha = clamp((0.45 - open) / 0.3, 0, 1);
      drawStar(cx, iy + ih * 0.36, 11, 4.6, '#ffd866');
      ctx.strokeStyle = '#8a5510'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(cx, iy + ih * 0.36, 13, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    /* 문 안쪽 테두리 */
    ctx.beginPath();
    ctx.moveTo(ix, doorBot - 2);
    ctx.lineTo(ix, iy + iw / 2);
    ctx.arc(cx, iy + iw / 2, iw / 2, Math.PI, 0);
    ctx.lineTo(ix + iw, doorBot - 2);
    ctx.strokeStyle = open > 0.5 ? '#fff6c4' : '#6f3f16';
    ctx.lineWidth = open > 0.5 ? 2.6 : 2;
    ctx.stroke();

    /* 활짝 열린 문 주변 반짝임 */
    if (gx > 0.05) {
      for (var k = 0; k < 4; k++) {
        var tw = 0.5 + 0.5 * Math.sin(T * 5 + k * 1.7);
        var sx2 = k % 2 ? doorX + w + 6 : doorX - 6;
        var sy2 = doorTop + 16 + k * (doorH - 34) / 3;
        ctx.save();
        ctx.globalAlpha = gx * (0.35 + 0.55 * tw);
        drawStar(sx2, sy2, 5.5 + tw * 2, 2.2, '#fff8cc');
        ctx.restore();
      }
    }

    /* EXIT 표지판 — 플레이 중에는 문 열림 진행률(%) */
    var showPct = state.status === 'playing';
    var pct = Math.round(clamp(state.drained / state.goal, 0, 1) * 100);
    var sw = showPct ? 82 : 60;
    rr(ctx, cx - sw / 2, doorTop - 6, sw, 21, 8);
    ctx.save();
    if (open > 0.1 || showPct) { ctx.shadowColor = 'rgba(255,236,130,' + (0.9 * Math.max(open, showPct ? 0.35 : 0)).toFixed(3) + ')'; ctx.shadowBlur = 14 * Math.max(open, showPct ? 0.4 : 0); }
    ctx.fillStyle = open > 0.5 ? '#3fc869' : (showPct ? '#237a3f' : '#1f8a4c'); ctx.fill();
    ctx.restore();
    ctx.lineWidth = 2; ctx.strokeStyle = '#d9b24a'; ctx.stroke();
    if (showPct) {
      var bw = sw - 10;
      rr(ctx, cx - bw / 2, doorTop + 9.4, bw, 3.2, 1.6);
      ctx.fillStyle = 'rgba(12,50,28,.55)'; ctx.fill();
      if (pct > 0) { rr(ctx, cx - bw / 2, doorTop + 9.4, Math.max(3.2, bw * pct / 100), 3.2, 1.6); ctx.fillStyle = '#ffe27a'; ctx.fill(); }
    }
    ctx.fillStyle = '#f8ffe9'; font(ctx, showPct ? 11 : 12.5, 900);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(showPct ? ('EXIT ' + pct + '%') : 'EXIT', cx, doorTop + 1.8);
    return { x: doorX, top: doorTop, w: w, h: doorH };
  }

  function drawBottom(state, T) {
    var g = state.geom, BB = g.BB, BX = g.BX, BW = g.BW;
    var DW = 96;
    var doorH = clamp(H - 12 - (BB + 14) - 10, 62, 96);
    var doorTop = H - 12 - doorH;
    var doorX = W / 2 - DW / 2;
    g.doorCy = doorTop + doorH * 0.56;

    /* 바닥 석재 턱 */
    var flg = ctx.createLinearGradient(0, H - 18, 0, H - 2);
    flg.addColorStop(0, '#4a5260'); flg.addColorStop(0.35, '#2f3641'); flg.addColorStop(1, '#1b2028');
    rr(ctx, 8, H - 20, W - 16, 14, 5); ctx.fillStyle = flg; ctx.fill();
    ctx.lineWidth = 1.6; ctx.strokeStyle = '#10141a'; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,240,200,0.22)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(14, H - 18.6); ctx.lineTo(W - 14, H - 18.6); ctx.stroke();

    /* 퍼즐판 아래 배출구(어두운 입) */
    rr(ctx, BX - 4, BB + 1, BW + 8, 13, 6.5);
    ctx.fillStyle = '#1c1006'; ctx.fill();
    ctx.lineWidth = 2.4; ctx.strokeStyle = '#c89232'; ctx.stroke();

    /* 배출구 → 탈출문 배수 수로 */
    if (doorTop > BB + 16) {
      ctx.beginPath();
      ctx.moveTo(BX - 4, BB + 14);
      ctx.lineTo(BX + BW + 4, BB + 14);
      ctx.lineTo(doorX + DW - 14, doorTop + 3);
      ctx.lineTo(doorX + 14, doorTop + 3);
      ctx.closePath();
      var gut = ctx.createLinearGradient(0, BB + 14, 0, doorTop);
      gut.addColorStop(0, '#3a2a18'); gut.addColorStop(1, '#241708');
      ctx.fillStyle = gut; ctx.fill();
      ctx.lineWidth = 2.6; ctx.strokeStyle = '#b9822c'; ctx.stroke();
      /* 흘러내리는 자갈 알갱이 */
      var lanes = 5, t0 = (T * 0.55) % 1;
      for (var l = 0; l < lanes; l++) {
        for (var seg = 0; seg < 2; seg++) {
          var u = (l / (lanes - 1)) * 2 - 1;
          var k = (t0 + l * 0.19 + seg * 0.5) % 1;
          var yy = lerp(BB + 20, doorTop - 3, k);
          var xx = W / 2 + u * lerp((BW / 2) * 0.92, 26, k);
          var tone = (l * 3 + seg) % 8;
          ctx.globalAlpha = 0.9 * Math.sin(Math.min(1, k * 1.15) * Math.PI);
          drawOnePebble(xx, yy, 3.6, tone, 0);
        }
      }
      ctx.globalAlpha = 1;
    }

    /* 열린 문에서 퍼지는 황금빛 */
    var dopen = state.status === 'clear' ? 1 : clamp(state.doorOpen || 0, 0, 1);
    if (dopen > 0.02) {
      var dg = dopen * dopen;
      ctx.save();
      var bg = ctx.createRadialGradient(W / 2, doorTop + doorH * 0.5, 8, W / 2, doorTop + doorH * 0.5, 128);
      bg.addColorStop(0, 'rgba(255,248,200,' + (0.9 * dg).toFixed(3) + ')');
      bg.addColorStop(0.5, 'rgba(255,226,130,' + (0.45 * dg).toFixed(3) + ')');
      bg.addColorStop(1, 'rgba(255,226,130,0)');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.arc(W / 2, doorTop + doorH * 0.5, 128, 0, TAU); ctx.fill();
      ctx.restore();
    }

    drawDoor(state, T);
    /* 문 양옆 횃불 화로 */
    drawBrazier(doorX - 36, H - 20, T, 1);
    drawBrazier(doorX + DW + 36, H - 20, T, 1);
  }

  /* ══════════════════════════════════════════════════════════
     공주 (상세 오리지널) · 추적자 · 상단 HUD(로얄 명판) · 파티클
     ══════════════════════════════════════════════════════════ */
  function drawPrincess(cx, feetY, scale, mood, T) {
    ctx.save();
    ctx.translate(cx, feetY);
    ctx.scale(scale, scale);
    /* 바닥 그림자 */
    ctx.fillStyle = 'rgba(16,8,3,0.40)';
    ctx.beginPath(); ctx.ellipse(0, 1.6, 16.5, 4.8, 0, 0, TAU); ctx.fill();

    var bob = mood === 'scared' ? Math.sin(T * 22) * 1.2 : (mood === 'happy' ? -Math.abs(Math.sin(T * 7)) * 3.2 : Math.sin(T * 2.6) * 0.9);
    ctx.translate(0, bob);

    /* ── 뒷머리 ── */
    var hairG = ctx.createLinearGradient(0, -64, 0, -30);
    hairG.addColorStop(0, '#a0673c'); hairG.addColorStop(0.5, '#7d4c2c'); hairG.addColorStop(1, '#5b3419');
    ctx.fillStyle = hairG;
    ctx.beginPath(); ctx.ellipse(0, -49, 15.6, 15.4, 0, 0, TAU); ctx.fill();
    /* 양옆 곱슬머리 */
    ctx.beginPath(); ctx.arc(-13.2, -41.5, 4.8, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(13.2, -41.5, 4.8, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(50,26,8,0.55)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(-13.2, -41.5, 4.6, 0.2, Math.PI * 1.1); ctx.stroke();
    ctx.beginPath(); ctx.arc(13.2, -41.5, 4.6, Math.PI * 1.9, Math.PI * 2.8); ctx.stroke();

    /* ── 드레스 (종 모양 스커트 + 주름) ── */
    ctx.beginPath();
    ctx.moveTo(-8, -27);
    ctx.bezierCurveTo(-13, -20, -20, -11, -21.5, -3.5);
    ctx.quadraticCurveTo(-15.5, 1.2, -10.5, -2.6);
    ctx.quadraticCurveTo(-5, 1.2, 0, -2.6);
    ctx.quadraticCurveTo(5, 1.2, 10.5, -2.6);
    ctx.quadraticCurveTo(15.5, 1.2, 21.5, -3.5);
    ctx.bezierCurveTo(20, -11, 13, -20, 8, -27);
    ctx.closePath();
    var dg = ctx.createLinearGradient(0, -27, 0, 0);
    dg.addColorStop(0, '#ffe6f0'); dg.addColorStop(0.4, '#ffa5c9'); dg.addColorStop(1, '#ee5f99');
    ctx.fillStyle = dg; ctx.fill();
    ctx.lineWidth = 1.9; ctx.strokeStyle = '#b03a6b'; ctx.lineJoin = 'round'; ctx.stroke();
    /* 스커트 주름 */
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-8, -27);
    ctx.bezierCurveTo(-13, -20, -20, -11, -21.5, -3.5);
    ctx.quadraticCurveTo(-15.5, 1.2, -10.5, -2.6);
    ctx.quadraticCurveTo(-5, 1.2, 0, -2.6);
    ctx.quadraticCurveTo(5, 1.2, 10.5, -2.6);
    ctx.quadraticCurveTo(15.5, 1.2, 21.5, -3.5);
    ctx.bezierCurveTo(20, -11, 13, -20, 8, -27);
    ctx.closePath();
    ctx.clip();
    ctx.strokeStyle = 'rgba(176,58,107,0.38)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-4, -25); ctx.quadraticCurveTo(-9, -14, -13, -2.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4, -25); ctx.quadraticCurveTo(9, -14, 13, -2.5); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.50)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(0, -25); ctx.quadraticCurveTo(0, -14, -1.5, -3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-7, -22); ctx.quadraticCurveTo(-12, -14, -17, -5); ctx.stroke();
    ctx.restore();
    /* 밑단 금장 띠 */
    ctx.strokeStyle = '#ffe39a'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-19.5, -4.6); ctx.quadraticCurveTo(-15, -0.6, -10.5, -4.4);
    ctx.quadraticCurveTo(-5, -0.6, 0, -4.4); ctx.quadraticCurveTo(5, -0.6, 10.5, -4.4);
    ctx.quadraticCurveTo(15, -0.6, 19.5, -4.8);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(150,90,20,0.6)'; ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-19.5, -3.4); ctx.quadraticCurveTo(-15, 0.6, -10.5, -3.2);
    ctx.quadraticCurveTo(-5, 0.6, 0, -3.2); ctx.quadraticCurveTo(5, 0.6, 10.5, -3.2);
    ctx.quadraticCurveTo(15, 0.6, 19.5, -3.6);
    ctx.stroke();

    /* ── 상체 (보디스) ── */
    ctx.beginPath();
    ctx.moveTo(-8.4, -38); ctx.lineTo(8.4, -38);
    ctx.quadraticCurveTo(10, -31, 8, -26.5); ctx.lineTo(-8, -26.5);
    ctx.quadraticCurveTo(-10, -31, -8.4, -38); ctx.closePath();
    var bg2 = ctx.createLinearGradient(0, -38, 0, -26);
    bg2.addColorStop(0, '#ff8ab6'); bg2.addColorStop(1, '#d9467f');
    ctx.fillStyle = bg2; ctx.fill();
    ctx.lineWidth = 1.7; ctx.strokeStyle = '#a8305e'; ctx.stroke();
    /* 금장 V 네크라인 */
    ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 2.1; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(-6, -38); ctx.lineTo(0, -31.5); ctx.lineTo(6, -38); ctx.stroke();
    /* 허리 띠 + 보석 */
    var sashG = ctx.createLinearGradient(0, -29.5, 0, -25);
    sashG.addColorStop(0, '#fff0a8'); sashG.addColorStop(1, '#d99a2c');
    rr(ctx, -9.2, -29.6, 18.4, 4.2, 2); ctx.fillStyle = sashG; ctx.fill();
    ctx.lineWidth = 1.1; ctx.strokeStyle = '#8a5a12'; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -27.5, 2, 0, TAU);
    var jg = ctx.createRadialGradient(-0.6, -28.2, 0.3, 0, -27.5, 2.2);
    jg.addColorStop(0, '#d6f3ff'); jg.addColorStop(1, '#2a86d6');
    ctx.fillStyle = jg; ctx.fill(); ctx.lineWidth = 0.9; ctx.strokeStyle = '#0d3c74'; ctx.stroke();

    /* ── 퍼프 소매 ── */
    function sleeve(sx) {
      var sg = ctx.createRadialGradient(sx - 1.6, -34.6, 0.6, sx, -33, 7);
      sg.addColorStop(0, '#ffd9e8'); sg.addColorStop(0.6, '#ff8ab8'); sg.addColorStop(1, '#cf3f77');
      ctx.beginPath(); ctx.arc(sx, -33, 6, 0, TAU); ctx.fillStyle = sg; ctx.fill();
      ctx.lineWidth = 1.6; ctx.strokeStyle = '#a8305e'; ctx.stroke();
      ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(sx, -32.6, 4.2, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    }
    sleeve(-11.4); sleeve(11.4);

    /* ── 팔 (표정에 따라) ── */
    function arm(sx, sy, hx, hy) {
      ctx.strokeStyle = '#ffd9bc'; ctx.lineWidth = 3.8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo((sx + hx) / 2, (sy + hy) / 2 - 1.5, hx, hy); ctx.stroke();
      ctx.strokeStyle = 'rgba(190,120,80,0.45)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo((sx + hx) / 2, (sy + hy) / 2 - 1.5, hx, hy); ctx.stroke();
      var hgd = ctx.createRadialGradient(hx - 1, hy - 1.2, 0.4, hx, hy, 4.4);
      hgd.addColorStop(0, '#fff0e0'); hgd.addColorStop(1, '#ffcfa8');
      ctx.beginPath(); ctx.arc(hx, hy, 3.6, 0, TAU); ctx.fillStyle = hgd; ctx.fill();
      ctx.lineWidth = 1.3; ctx.strokeStyle = '#c98c5e'; ctx.stroke();
    }
    if (mood === 'scared') {
      arm(-11.4, -32, -15.5, -45.5);
      arm(11.4, -32, 15.5, -45.5);
    } else if (mood === 'happy') {
      arm(-11.4, -32, -18, -51);
      arm(11.4, -32, 18, -51);
    } else if (mood === 'dizzy') {
      arm(-11.4, -32, -16.5, -27);
      arm(11.4, -32, 16.5, -27);
    } else {
      arm(-11.4, -32, -14.8, -23.5);
      arm(11.4, -32, 14.8, -23.5);
    }

    /* ── 목 · 얼굴 ── */
    ctx.fillStyle = '#f6c69e';
    rr(ctx, -2.6, -40.5, 5.2, 4, 2); ctx.fill();
    var hg = ctx.createRadialGradient(-4.5, -51.5, 2, 0, -47, 15.5);
    hg.addColorStop(0, '#fff5e8'); hg.addColorStop(1, '#ffd1ac');
    ctx.beginPath(); ctx.arc(0, -47, 12.7, 0, TAU); ctx.fillStyle = hg; ctx.fill();
    ctx.lineWidth = 1.6; ctx.strokeStyle = '#d0956a'; ctx.stroke();
    /* 앞머리 */
    var bangG = ctx.createLinearGradient(0, -61, 0, -46);
    bangG.addColorStop(0, '#9c6338'); bangG.addColorStop(1, '#6d4122');
    ctx.beginPath();
    ctx.arc(0, -47.6, 13.2, Math.PI * 1.03, Math.PI * 1.97);
    ctx.quadraticCurveTo(9.5, -50.5, 4.6, -52.4);
    ctx.quadraticCurveTo(1.5, -48.8, -2.6, -52.2);
    ctx.quadraticCurveTo(-7.8, -48.8, -13.1, -46.4);
    ctx.closePath();
    ctx.fillStyle = bangG; ctx.fill();
    ctx.lineWidth = 1.2; ctx.strokeStyle = '#4e2c15'; ctx.stroke();
    /* 머리카락 윤기 */
    ctx.strokeStyle = 'rgba(255,225,180,0.55)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, -48, 10.6, Math.PI * 1.16, Math.PI * 1.42); ctx.stroke();
    ctx.beginPath(); ctx.arc(-13.2, -42, 3, 0.3, 1.6); ctx.stroke();
    ctx.beginPath(); ctx.arc(13.2, -42, 3, Math.PI * 1.55, Math.PI * 2.85); ctx.stroke();
    /* 쪽머리 */
    var bunG = ctx.createRadialGradient(-2, -66, 1, 0, -63.5, 7);
    bunG.addColorStop(0, '#a56b3e'); bunG.addColorStop(1, '#60381c');
    ctx.beginPath(); ctx.arc(0, -63.5, 5.8, 0, TAU); ctx.fillStyle = bunG; ctx.fill();
    ctx.lineWidth = 1.3; ctx.strokeStyle = '#4e2c15'; ctx.stroke();
    /* 분홍 리본 */
    ctx.fillStyle = '#ff8fb8';
    ctx.beginPath(); ctx.ellipse(0, -58.6, 5.4, 1.9, 0, 0, TAU); ctx.fill();

    /* ── 왕관 ── */
    var cg = ctx.createLinearGradient(0, -67, 0, -55);
    cg.addColorStop(0, '#fff4b0'); cg.addColorStop(0.45, '#ffd24a'); cg.addColorStop(1, '#cf8a14');
    ctx.beginPath();
    ctx.moveTo(-8.6, -55.6); ctx.lineTo(-8.6, -63.4); ctx.lineTo(-4.3, -59); ctx.lineTo(0, -66.6); ctx.lineTo(4.3, -59); ctx.lineTo(8.6, -63.4); ctx.lineTo(8.6, -55.6);
    ctx.closePath();
    ctx.fillStyle = cg; ctx.fill();
    ctx.lineWidth = 1.5; ctx.lineJoin = 'round'; ctx.strokeStyle = '#8a5610'; ctx.stroke();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath(); ctx.arc(-8.6, -63.8, 1.7, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -67, 1.9, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(8.6, -63.8, 1.7, 0, TAU); ctx.fill(); ctx.stroke();
    var gj = ctx.createRadialGradient(-0.5, -58.4, 0.3, 0, -58, 2.2);
    gj.addColorStop(0, '#ffd0d8'); gj.addColorStop(1, '#e02746');
    ctx.beginPath(); ctx.arc(0, -58, 1.8, 0, TAU); ctx.fillStyle = gj; ctx.fill();
    ctx.lineWidth = 0.8; ctx.strokeStyle = '#6e0c1a'; ctx.stroke();
    /* 왕관 반짝 */
    var sp = 0.5 + 0.5 * Math.sin(T * 4.2);
    ctx.save(); ctx.globalAlpha = 0.45 + 0.55 * sp;
    starPath(ctx, 11.5, -64.5, 3.4 + sp * 1.6, 1.1, 4, 0); ctx.fillStyle = '#fffbe0'; ctx.fill();
    ctx.restore();

    /* ── 표정 ── */
    var gaze = (Math.sin(T * 0.9) * 0.5 + 0.5 - 0.5) * 2.2;   // 좌우로 가끔 눈동자 이동(가시·자갈 번갈아)
    function eye(ex, isRight) {
      if (mood === 'happy') {
        ctx.strokeStyle = '#4a2c1c'; ctx.lineWidth = 1.9; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(ex, -45.6, 2.9, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      } else if (mood === 'dizzy') {
        ctx.strokeStyle = '#4a2c1c'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(ex - 2.6, -48.4); ctx.lineTo(ex + 2.6, -44.6); ctx.moveTo(ex + 2.6, -48.4); ctx.lineTo(ex - 2.6, -44.6); ctx.stroke();
      } else {
        var wide = mood === 'scared';
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.ellipse(ex, -46.3, wide ? 3.9 : 3.5, wide ? 4.9 : 4.3, 0, 0, TAU); ctx.fill();
        ctx.lineWidth = 1.1; ctx.strokeStyle = 'rgba(120,70,40,.55)'; ctx.stroke();
        var gx = ex + gaze * (isRight ? 1 : 1);
        var ir = wide ? 2.1 : 2.5;
        var ig = ctx.createRadialGradient(gx - 0.8, -47.4, 0.4, gx, -46.2, ir + 0.6);
        ig.addColorStop(0, '#9be0c8'); ig.addColorStop(0.55, '#2f8f78'); ig.addColorStop(1, '#134a3c');
        ctx.beginPath(); ctx.arc(gx, -46.2, ir, 0, TAU); ctx.fillStyle = ig; ctx.fill();
        ctx.fillStyle = '#1a1410';
        ctx.beginPath(); ctx.arc(gx, -46.2, wide ? 1.05 : 1.25, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.beginPath(); ctx.arc(gx - 0.9, -47.6, 1.0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(gx + 1.0, -45.2, 0.55, 0, TAU); ctx.fill();
      }
    }
    eye(-5.1, false); eye(5.1, true);
    /* 눈썹 */
    ctx.strokeStyle = '#6d4122'; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
    if (mood === 'scared') {
      ctx.beginPath(); ctx.moveTo(-8.8, -51.8); ctx.lineTo(-2.8, -53.4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(8.8, -51.8); ctx.lineTo(2.8, -53.4); ctx.stroke();
    } else if (mood === 'happy') {
      ctx.beginPath(); ctx.moveTo(-8, -51.6); ctx.quadraticCurveTo(-5, -53.4, -2.4, -51.8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(8, -51.6); ctx.quadraticCurveTo(5, -53.4, 2.4, -51.8); ctx.stroke();
    } else if (mood !== 'dizzy') {
      ctx.beginPath(); ctx.moveTo(-7.6, -51.4); ctx.quadraticCurveTo(-5, -52.8, -2.6, -51.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(7.6, -51.4); ctx.quadraticCurveTo(5, -52.8, 2.6, -51.5); ctx.stroke();
    }
    /* 볼터치 */
    ctx.fillStyle = 'rgba(255,120,150,0.42)';
    ctx.beginPath(); ctx.ellipse(-8.2, -42.4, 2.8, 1.9, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(8.2, -42.4, 2.8, 1.9, 0, 0, TAU); ctx.fill();
    /* 입 */
    if (mood === 'scared') {
      ctx.fillStyle = '#8a2a3a';
      ctx.beginPath(); ctx.ellipse(0, -40.2, 2.1, 2.8, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffb0b8';
      ctx.beginPath(); ctx.ellipse(0, -39.6, 1.2, 1.4, 0, 0, TAU); ctx.fill();
    } else if (mood === 'happy') {
      ctx.beginPath(); ctx.moveTo(-3.6, -41.2); ctx.quadraticCurveTo(0, -36.6, 3.6, -41.2); ctx.closePath();
      ctx.fillStyle = '#a83a52'; ctx.fill();
      ctx.strokeStyle = '#6e2436'; ctx.lineWidth = 0.9; ctx.stroke();
    } else if (mood === 'dizzy') {
      ctx.strokeStyle = '#6e2436'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-2.6, -40); ctx.quadraticCurveTo(-1.2, -41.4, 0, -40); ctx.quadraticCurveTo(1.2, -38.6, 2.6, -40); ctx.stroke();
    } else {
      ctx.strokeStyle = '#7a3a2c'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, -41.4, 2.8, 0.18 * Math.PI, 0.82 * Math.PI); ctx.stroke();
    }
    /* 식은땀 (겁먹은 표정) */
    if (mood === 'scared') {
      var dy = Math.sin(T * 6) * 0.8;
      var dg2 = ctx.createLinearGradient(0, -57, 0, -51);
      dg2.addColorStop(0, '#eaf8ff'); dg2.addColorStop(1, '#7cc6ee');
      ctx.fillStyle = dg2;
      ctx.beginPath();
      ctx.moveTo(13.4, -55.6 + dy);
      ctx.quadraticCurveTo(16.4, -51.4 + dy, 13.4, -50.4 + dy);
      ctx.quadraticCurveTo(10.6, -51.4 + dy, 13.4, -55.6 + dy);
      ctx.closePath(); ctx.fill();
      ctx.lineWidth = 0.9; ctx.strokeStyle = '#4e9ed0'; ctx.stroke();
    }
    ctx.restore();
  }

  /* ── 공주 상태(대기/탈출/잡힘) ───────────────────────────── */
  function drawPrincessState(state, T) {
    var px = state.princessX, py = state.princessY;
    var pscale = 1.08;
    if (state.status === 'win' || state.status === 'clear') {
      var w = state.status === 'clear' ? WIN_CLEAR_T : state.winT;
      var g = state.geom;
      var chuteX = g.BX + state.chuteCol * g.cell + g.cell / 2;
      var slideTop = BY - 24;
      if (w < WIN_HOP_START) {
        var dk = clamp(w / WIN_DOOR_T, 0, 1);
        var hop0 = Math.abs(Math.sin(w * Math.PI * 3.1)) * 9 * dk;
        drawPrincess(px, py - hop0, pscale, 'happy', T);
      } else if (w < WIN_HOP_END) {
        var k = easeInOut((w - WIN_HOP_START) / (WIN_HOP_END - WIN_HOP_START));
        var x = lerp(px, chuteX, k);
        var y = lerp(py, slideTop, k) - Math.sin(k * Math.PI) * 18;
        drawPrincess(x, y, pscale * (1 - k * 0.15), 'happy', T);
      } else if (w < WIN_SLIDE_END) {
        var k2 = clamp((w - WIN_HOP_END) / (WIN_SLIDE_END - WIN_HOP_END), 0, 1);
        var e2 = easeInOut(k2);
        var y2 = lerp(slideTop, g.BB - 6, e2);
        ctx.save();
        for (var si = 0; si < 2; si++) {
          var side = si ? 1 : -1;
          ctx.globalAlpha = 0.55 + 0.3 * Math.sin(T * 12 + si * 2);
          drawStar(chuteX + side * (g.cell * 0.34 + Math.sin(T * 14 + si) * 3), y2 - 34 - si * 12, 5, 2.2, '#fff3b0');
          ctx.globalAlpha = 0.35;
          drawStar(chuteX + side * (g.cell * 0.28), y2 - 70 - si * 26, 3.6, 1.6, '#fff8d8');
        }
        ctx.globalAlpha = 1;
        ctx.translate(chuteX, y2);
        ctx.rotate(Math.sin(k2 * Math.PI * 5.5) * 0.07);
        ctx.translate(-chuteX, -y2);
        drawPrincess(chuteX, y2, pscale * 0.85, 'happy', T);
        ctx.restore();
      } else if (w < WIN_ENTER_END) {
        var k3 = clamp((w - WIN_SLIDE_END) / (WIN_ENTER_END - WIN_SLIDE_END), 0, 1);
        var e3 = easeInOut(k3);
        var x3 = lerp(chuteX, W / 2, e3);
        var y3 = lerp(g.BB - 6, g.doorCy + 10, e3);
        drawPrincess(x3, y3, pscale * lerp(0.85, 0.14, e3 * e3), 'happy', T);
      } else {
        ctx.save();
        ctx.globalAlpha = 0.85;
        drawStar(W / 2 + Math.sin(T * 9) * 4, g.doorCy + 4 - Math.abs(Math.sin(T * 4)) * 5, 6.5, 2.8, '#fffbe0');
        ctx.restore();
      }
    } else if (state.status === 'caught') {
      var ct = clamp(state.caughtT / 0.3, 0, 1);
      drawPrincess(px, py + ct * 2, pscale, 'scared', T);
    } else if (state.status === 'fail') {
      drawPrincess(px, py, pscale, 'dizzy', T);
    } else {
      var mood = (state.timeLimit ? state.timeLeft <= 10 : state.movesLeft <= 2) ? 'scared' : 'idle';
      if (state.chaserShown >= 0.72) mood = 'scared';
      var stk = state.stepT > 0 ? clamp(state.stepT / STEP_T, 0, 1) : 0;
      if (stk > 0) {
        var wob = Math.sin(stk * Math.PI * 2.6) * 0.075 * stk;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(wob);
        ctx.translate(-px, -py);
        drawPrincess(px, py - Math.abs(Math.sin(stk * Math.PI * 2.6)) * 2.4 * stk, pscale, mood, T);
        ctx.restore();
      } else {
        drawPrincess(px, py, pscale, mood, T);
      }
    }
  }

  /* ── 추적자 (수로를 따라 흘러내려온다) ───────────────────── */
  function drawChaser(state, T) {
    var st = state.st;
    var pt = pointOnTrack(state.geom.track, clamp(state.chaserShown, 0, 1));
    var near = state.chaserShown;
    var danger = state.status === 'playing' && (near >= 0.62 || (state.timeLimit ? state.timeLeft <= 10 : state.movesLeft <= 2));
    var hop = Math.sin(clamp(state.chaserHop, 0, 1) * Math.PI) * 9;
    var lunge = state.status === 'caught' ? easeOut(clamp(state.caughtT / 0.28, 0, 1)) : 0;
    var trem = (near > 0.7 && state.status === 'playing') ? clamp((near - 0.7) / 0.3, 0, 1) : 0;
    var tjx = trem ? Math.sin(T * 43) * 1.7 * trem : 0, tjy = trem ? Math.cos(T * 37) * 1.2 * trem : 0;
    ctx.save();
    ctx.translate(pt[0] + tjx, pt[1] - 3 + tjy);
    /* 발밑 그림자 */
    ctx.fillStyle = 'rgba(8,4,0,.36)';
    ctx.beginPath(); ctx.ellipse(0, 2, 28, 6, 0, 0, TAU); ctx.fill();
    /* 위험 경고 고리 */
    if (danger) {
      var pl = 0.5 + 0.5 * Math.sin(T * 10);
      ctx.save();
      ctx.shadowColor = 'rgba(255,60,80,.9)'; ctx.shadowBlur = 10 + 8 * pl;
      ctx.strokeStyle = 'rgba(255,64,86,' + (0.35 + pl * 0.5 + 0.2 * near) + ')';
      ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.ellipse(0, -27, 40 + pl * 4, 36 + pl * 4, 0, 0, TAU); ctx.stroke();
      ctx.restore();
    }
    ctx.translate(lunge * 14, -hop);
    var sc = 0.74 * (1 + lunge * 0.1);
    ctx.scale(sc, sc);
    var type = st.chaser;
    if (type === 'bees' || type === 'ghosts') ctx.scale(1.04, 1.04);
    var spin = state.chaserShown * 15 + state.chaserHop * 1.2 + T * 0.25;
    paintChaser(type, T, spin);
    ctx.restore();
  }

  /* ── 상단 HUD — 로얄 금장 명판 ───────────────────────────── */
  function hudPlaque(x, y, w, h, hot) {
    ctx.save();
    if (hot) { ctx.shadowColor = '#ffe27a'; ctx.shadowBlur = 16 * hot; }
    rr(ctx, x, y, w, h, Math.min(15, h / 2));
    var pg = ctx.createLinearGradient(0, y, 0, y + h);
    pg.addColorStop(0, hot > 0.3 ? '#5a3a12' : '#3d1b30'); pg.addColorStop(1, hot > 0.3 ? '#2a1706' : '#1c0c1a');
    ctx.fillStyle = pg; ctx.fill();
    var bgold = ctx.createLinearGradient(0, y, 0, y + h);
    bgold.addColorStop(0, '#fff0b0'); bgold.addColorStop(0.5, '#d99a2c'); bgold.addColorStop(1, '#8a5710');
    ctx.lineWidth = 2.2; ctx.strokeStyle = hot > 0 ? '#ffe27a' : bgold; ctx.stroke();
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,244,200,0.30)';
    rr(ctx, x + 2.4, y + 2.4, w - 4.8, h - 4.8, Math.min(12.5, h / 2 - 2)); ctx.stroke();
    ctx.restore();
  }
  function drawTopHud(state, T) {
    var th = state.timeLimit ? clamp(1 - state.timeLeft / state.timeLimit, 0, 1) : clamp(state.threat, 0, 1);
    var boss = state.boss;
    var fever = state.fever > 0 ? clamp(state.fever, 0, 1) : 0;
    if (!boss) {
      var pw = 302, px = (W - pw) / 2, py = 12, ph = 29;
      hudPlaque(px, py, pw, ph, fever);
      font(ctx, 11.5, 900); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffe27a'; ctx.fillText('위협', px + 12, py + ph / 2 + 0.5);
      var bx = px + 44, bw = pw - 44 - 52, by = py + 7.5, bh = 14;
      rr(ctx, bx, by, bw, bh, 7); ctx.fillStyle = 'rgba(10,5,16,.9)'; ctx.fill();
      var fw = clamp(th, 0, 1) * (bw - 4);
      if (fw > 1) {
        var gg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
        gg.addColorStop(0, '#57d97a'); gg.addColorStop(0.55, '#ffd23f'); gg.addColorStop(1, '#ff4f5e');
        ctx.save(); ctx.beginPath(); ctx.rect(bx + 2, by + 2, fw, bh - 4); ctx.clip();
        rr(ctx, bx + 2, by + 2, bw - 4, bh - 4, 5); ctx.fillStyle = gg; ctx.fill();
        /* 유리 광택 */
        ctx.fillStyle = 'rgba(255,255,255,0.30)'; ctx.fillRect(bx + 2, by + 2.6, bw - 4, 3.6);
        ctx.restore();
        ctx.fillStyle = th > 0.75 ? '#fff0c0' : '#ffffff';
        ctx.beginPath(); ctx.arc(bx + 2 + fw, by + bh / 2, 3.6, 0, TAU); ctx.fill();
      }
      rr(ctx, bx, by, bw, bh, 7); ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(255,236,180,.5)'; ctx.stroke();
      ctx.textAlign = 'right'; font(ctx, 11, 900);
      ctx.fillStyle = th > 0.75 ? '#ff9a9a' : (th > THREAT_PULSE ? '#ffd27a' : '#d9f5e2');
      ctx.fillText(Math.round(th * 100) + '%', px + pw - 10, py + ph / 2 + 0.5);
      return;
    }
    /* ── 보스전: 상단 보스 명판 ── */
    var w2 = 406, x2 = (W - w2) / 2, y2 = 8, h2 = 38;
    ctx.save();
    if (boss.anim > 0) { ctx.shadowColor = '#ff6a4a'; ctx.shadowBlur = 14 * boss.anim; }
    hudPlaque(x2, y2, w2, h2, boss.anim > 0 ? 0 : fever);
    ctx.restore();
    if (boss.anim > 0) {
      rr(ctx, x2, y2, w2, h2, 15); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,138,106,' + (0.5 + 0.5 * boss.anim).toFixed(2) + ')'; ctx.stroke();
    }
    drawBossPortrait(x2 + 21, y2 + h2 / 2, 14, boss.kind, T, boss.ko, boss.anim);
    font(ctx, 12, 900); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = boss.ko ? '#a8f5be' : '#ffe8a8';
    ctx.fillText(boss.ko ? (boss.name + ' 격파!') : boss.name, x2 + 42, y2 + 11.5);
    ctx.textAlign = 'right'; font(ctx, 9.5, 800);
    ctx.fillStyle = boss.ko ? '#a8f5be' : '#ffc9a8';
    ctx.fillText(boss.ko ? 'KO' : ('다음 공격 ' + Math.max(0, boss.atkCd).toFixed(1) + '초'), x2 + w2 - 10, y2 + 11.5);
    var hx1 = x2 + 42, hw = w2 - 42 - 64, hy = y2 + 18.5, hh = 10;
    var pct = clamp(boss.hp / boss.maxHp, 0, 1);
    rr(ctx, hx1, hy, hw, hh, 5); ctx.fillStyle = 'rgba(12,4,18,.92)'; ctx.fill();
    if (pct > 0) {
      var hg = ctx.createLinearGradient(hx1, 0, hx1 + hw, 0);
      hg.addColorStop(0, '#ff4f5e'); hg.addColorStop(0.55, '#ff9d3c'); hg.addColorStop(1, '#ffe23a');
      rr(ctx, hx1 + 1.5, hy + 1.5, Math.max(3, (hw - 3) * pct), hh - 3, 3.5); ctx.fillStyle = hg; ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.28)'; rr(ctx, hx1 + 2.5, hy + 2.2, Math.max(2, (hw - 5) * pct), 2.6, 1.3); ctx.fill();
    }
    if (boss.hitFlash > 0) { rr(ctx, hx1, hy, hw, hh, 5); ctx.fillStyle = 'rgba(255,255,255,' + (0.65 * boss.hitFlash).toFixed(2) + ')'; ctx.fill(); }
    rr(ctx, hx1, hy, hw, hh, 5); ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(255,240,200,.45)'; ctx.stroke();
    ctx.textAlign = 'right'; font(ctx, 10, 900);
    ctx.fillStyle = boss.ko ? '#a8f5be' : '#fff1d6';
    ctx.fillText(Math.max(0, Math.ceil(boss.hp)) + '/' + boss.maxHp, x2 + w2 - 10, hy + hh / 2 + 0.5);
    var tx = x2 + 42, tw = w2 - 42 - 58, ty = y2 + 31.5, thh = 4.5;
    rr(ctx, tx, ty, tw, thh, 2.5); ctx.fillStyle = 'rgba(10,4,18,.86)'; ctx.fill();
    if (th > 0.01) { rr(ctx, tx, ty, Math.max(2, tw * th), thh, 2.5); ctx.fillStyle = th > 0.75 ? '#ff4f5e' : (th > THREAT_PULSE ? '#ffb23f' : '#ffd23f'); ctx.fill(); }
    rr(ctx, tx, ty, tw, thh, 2.5); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.stroke();
    ctx.textAlign = 'right'; font(ctx, 8.5, 800);
    ctx.fillStyle = th > THREAT_PULSE ? '#ffb0a0' : '#f0d8ff';
    ctx.fillText('위협 ' + Math.round(th * 100) + '%', x2 + w2 - 10, ty + 2.8);
  }

  /* ── 파티클·효과 ─────────────────────────────────────────── */
  function drawFx(state) {
    var list = state.fx;
    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      var k = clamp(f.life / f.max, 0, 1);
      if (f.type === 'shard') {
        ctx.save();
        ctx.translate(f.x, f.y); ctx.rotate(f.rot);
        ctx.globalAlpha = clamp(1.15 - k, 0, 1);
        rr(ctx, -f.size / 2, -f.size / 2, f.size, f.size, f.size * 0.28);
        ctx.fillStyle = f.col; ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        rr(ctx, -f.size / 2 + 1, -f.size / 2 + 1, f.size * 0.45, f.size * 0.3, f.size * 0.15); ctx.fill();
        ctx.restore();
      } else if (f.type === 'dot') {
        ctx.globalAlpha = clamp(1.15 - k, 0, 1);
        ctx.fillStyle = f.col;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.size * (1 - k * 0.4), 0, TAU); ctx.fill();
        ctx.globalAlpha = 1;
      } else if (f.type === 'ring') {
        ctx.globalAlpha = (1 - k) * 0.85;
        ctx.strokeStyle = f.col; ctx.lineWidth = 3.5 * (1 - k) + 1;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.size * (0.35 + easeOut(k) * 1.15), 0, TAU); ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (f.type === 'text') {
        ctx.globalAlpha = clamp(1 - k * k * k, 0, 1);
        font(ctx, f.size, 900);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(40,18,4,.92)';
        ctx.strokeText(f.text, f.x, f.y);
        ctx.fillStyle = f.col;
        ctx.fillText(f.text, f.x, f.y);
        ctx.globalAlpha = 1;
      } else if (f.type === 'star') {
        ctx.globalAlpha = clamp(1 - k, 0, 1);
        drawStar(f.x, f.y, f.size * (1 - k * 0.4), f.size * 0.44, f.col);
        ctx.globalAlpha = 1;
      } else if (f.type === 'beam') {
        ctx.save();
        ctx.globalAlpha = (1 - k) * 0.95;
        ctx.lineCap = 'round';
        ctx.shadowColor = '#ffe9a0'; ctx.shadowBlur = 14;
        ctx.strokeStyle = f.col; ctx.lineWidth = f.w * (0.45 + 0.55 * (1 - k));
        ctx.beginPath(); ctx.moveTo(f.x1, f.y1); ctx.lineTo(f.x2, f.y2); ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#fffdf0'; ctx.lineWidth = f.w * 0.26 * (1 - k * 0.5);
        ctx.beginPath(); ctx.moveTo(f.x1, f.y1); ctx.lineTo(f.x2, f.y2); ctx.stroke();
        ctx.restore();
      } else if (f.type === 'exit') {
        var t = easeInOut(k);
        var ex = lerp(f.x, f.tx, t), ey = lerp(f.y, f.ty, t) - Math.sin(t * Math.PI) * 20;
        ctx.globalAlpha = clamp(1 - k * 0.35, 0, 1);
        drawOnePebble(ex, ey, f.r * (1 - t * 0.5), f.col % 8, 0);
        ctx.globalAlpha = 1;
      } else if (f.type === 'confetti') {
        ctx.save();
        ctx.translate(f.x, f.y); ctx.rotate(f.rot);
        ctx.globalAlpha = clamp(1.2 - k, 0, 1);
        ctx.fillStyle = f.col;
        ctx.fillRect(-f.size / 2, -f.size / 3, f.size, f.size * 0.62);
        ctx.restore();
      }
    }
  }

  function drawBossPortrait(cx, cy, r, kind, T, ko, anim) {
    ctx.save();
    ctx.translate(cx + (anim > 0 ? Math.sin(anim * 26) * 2.4 * anim : 0), cy);
    var bgc = kind === 'ice' ? ['#d6f6ff', '#59c2ef'] : kind === 'goblin' ? ['#d8f5c8', '#4fa64a'] : kind === 'knight' ? ['#c9b8e8', '#4a2f78'] : ['#ffd0b8', '#d8452f'];
    var bg = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    bg.addColorStop(0, bgc[0]); bg.addColorStop(1, bgc[1]);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fillStyle = bg; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#2c1a3a'; ctx.stroke();
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, r - 0.5, 0, TAU); ctx.clip();
    var bob = Math.sin(T * 3.4) * 0.6;
    ctx.translate(0, bob);
    if (kind === 'ice') {
      /* 얼음 슬라임: 하늘색 몸 + 고드름 왕관 + 눈 */
      ctx.fillStyle = '#8fe3ff';
      ctx.beginPath(); ctx.ellipse(0, r * 0.28, r * 0.82, r * 0.62, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e8fbff';
      ctx.beginPath(); ctx.moveTo(-r * 0.42, -r * 0.30); ctx.lineTo(-r * 0.26, -r * 0.92); ctx.lineTo(-r * 0.08, -r * 0.34); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, -r * 0.34); ctx.lineTo(r * 0.10, -r * 1.02); ctx.lineTo(r * 0.24, -r * 0.32); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(r * 0.26, -r * 0.28); ctx.lineTo(r * 0.52, -r * 0.82); ctx.lineTo(r * 0.54, -r * 0.18); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#123';
      ctx.beginPath(); ctx.arc(-r * 0.26, r * 0.22, r * 0.15, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.26, r * 0.22, r * 0.15, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(-r * 0.22, r * 0.16, r * 0.05, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.30, r * 0.16, r * 0.05, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#123'; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, r * 0.46, r * 0.14, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    } else if (kind === 'goblin') {
      /* 철갑 고블린: 초록 얼굴 + 뾰족 귀 + 쇠 투구 */
      ctx.fillStyle = '#6fc25a';
      ctx.beginPath(); ctx.moveTo(-r * 0.55, -r * 0.05); ctx.lineTo(-r * 1.05, -r * 0.42); ctx.lineTo(-r * 0.52, r * 0.28); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(r * 0.55, -r * 0.05); ctx.lineTo(r * 1.05, -r * 0.42); ctx.lineTo(r * 0.52, r * 0.28); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, r * 0.16, r * 0.68, r * 0.62, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#8e99ab';
      ctx.beginPath(); ctx.arc(0, -r * 0.10, r * 0.74, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c7d1e0';
      rr(ctx, -r * 0.72, -r * 0.22, r * 1.44, r * 0.20, r * 0.1); ctx.fill();
      ctx.fillStyle = '#eef3fa';
      ctx.beginPath(); ctx.ellipse(-r * 0.3, -r * 0.42, r * 0.16, r * 0.08, -0.5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffe23a';
      ctx.beginPath(); ctx.ellipse(-r * 0.26, r * 0.16, r * 0.17, r * 0.12, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(r * 0.26, r * 0.16, r * 0.17, r * 0.12, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#2a1a05';
      ctx.beginPath(); ctx.arc(-r * 0.24, r * 0.16, r * 0.07, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.28, r * 0.16, r * 0.07, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.moveTo(-r * 0.12, r * 0.46); ctx.lineTo(-r * 0.04, r * 0.60); ctx.lineTo(r * 0.02, r * 0.46); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(r * 0.10, r * 0.46); ctx.lineTo(r * 0.18, r * 0.60); ctx.lineTo(r * 0.24, r * 0.46); ctx.closePath(); ctx.fill();
    } else if (kind === 'knight') {
      /* 어둠 기사: 보라빛 검은 투구 + 붉은 눈 + 깃털 */
      ctx.fillStyle = '#3b265f';
      ctx.beginPath(); ctx.ellipse(0, r * 0.10, r * 0.76, r * 0.84, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#5b3d8f';
      ctx.beginPath(); ctx.moveTo(-r * 0.18, -r * 0.75); ctx.quadraticCurveTo(-r * 0.65, -r * 1.25, -r * 0.2, -r * 1.2); ctx.quadraticCurveTo(-r * 0.02, -r * 1.0, -r * 0.18, -r * 0.75); ctx.fill();
      ctx.fillStyle = '#140c24';
      rr(ctx, -r * 0.62, -r * 0.08, r * 1.24, r * 0.34, r * 0.1); ctx.fill();
      ctx.fillStyle = '#ff4a5e';
      ctx.beginPath(); ctx.moveTo(-r * 0.44, r * 0.06); ctx.lineTo(-r * 0.16, r * 0.02); ctx.lineTo(-r * 0.20, r * 0.16); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(r * 0.44, r * 0.06); ctx.lineTo(r * 0.16, r * 0.02); ctx.lineTo(r * 0.20, r * 0.16); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#8e6cc9'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(0, -r * 0.72); ctx.lineTo(0, -r * 0.08); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * 0.5, r * 0.42); ctx.lineTo(r * 0.5, r * 0.42); ctx.stroke();
    } else {
      /* 드래곤 마왕: 빨간 머리 + 뿔 + 노란 눈 */
      ctx.fillStyle = '#e04b32';
      ctx.beginPath(); ctx.ellipse(0, r * 0.12, r * 0.74, r * 0.70, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffe6b0';
      ctx.beginPath(); ctx.moveTo(-r * 0.44, -r * 0.40); ctx.lineTo(-r * 0.72, -r * 1.05); ctx.lineTo(-r * 0.16, -r * 0.62); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(r * 0.44, -r * 0.40); ctx.lineTo(r * 0.72, -r * 1.05); ctx.lineTo(r * 0.16, -r * 0.62); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ff9a63';
      ctx.beginPath(); ctx.ellipse(0, r * 0.42, r * 0.44, r * 0.30, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#7a2412';
      ctx.beginPath(); ctx.arc(-r * 0.14, r * 0.40, r * 0.06, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.14, r * 0.40, r * 0.06, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffe23a';
      ctx.beginPath(); ctx.ellipse(-r * 0.28, r * 0.02, r * 0.17, r * 0.11, 0.2, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(r * 0.28, r * 0.02, r * 0.17, r * 0.11, -0.2, 0, TAU); ctx.fill();
      ctx.fillStyle = '#2a0a05';
      ctx.beginPath(); ctx.arc(-r * 0.26, r * 0.02, r * 0.06, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.30, r * 0.02, r * 0.06, 0, TAU); ctx.fill();
    }
    if (ko) {
      ctx.fillStyle = 'rgba(30,34,40,.55)'; ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-r * 0.38, -r * 0.05); ctx.lineTo(-r * 0.12, r * 0.21); ctx.moveTo(-r * 0.12, -r * 0.05); ctx.lineTo(-r * 0.38, r * 0.21); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r * 0.12, -r * 0.05); ctx.lineTo(r * 0.38, r * 0.21); ctx.moveTo(r * 0.38, -r * 0.05); ctx.lineTo(r * 0.12, r * 0.21); ctx.stroke();
    }
    ctx.restore();
    if (ko) {
      ctx.globalAlpha = 0.9;
      drawStar(r * 0.66, -r * 0.66, r * 0.36, r * 0.15, '#ffe27a');
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function drawBombCell(x, y, size, T, cellObj) {
    var cx = x + size / 2, cy = y + size / 2;
    var grow = clamp(0.55 + (cellObj.born || 0) * 3.2, 0.55, 1);
    var pulse = 1 + 0.04 * Math.sin(T * 6.2);
    var col = BLOCK_COLORS[(cellObj.c == null ? 0 : cellObj.c) % BLOCK_COLORS.length];
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(grow * pulse, grow * pulse);
    var R = size * 0.305;                       // 몸통 반지름 (칸 안에서 또렷하게 크게 — 발광 링은 살짝 겹쳐도 좋다)
    var cyB = R * 0.16;                         // 몸통 중심을 살짝 아래로 (위쪽은 도화선 자리)
    var glow = 0.5 + 0.5 * Math.sin(T * 5.4);
    /* 맥동하는 금색·주황 발광 링 */
    var ringR = R * (1.44 + 0.13 * glow);
    ctx.save();
    ctx.globalAlpha = 0.55 + 0.40 * glow;
    ctx.lineWidth = Math.max(2.2, size * 0.085);
    ctx.strokeStyle = glow > 0.5 ? '#ffc23a' : '#ff9d26';
    ctx.shadowColor = '#ff9a1e'; ctx.shadowBlur = size * 0.24;
    ctx.beginPath(); ctx.arc(0, cyB, ringR, 0, TAU); ctx.stroke();
    ctx.restore();
    /* 주황빛 후광 */
    var halo = ctx.createRadialGradient(0, cyB, R * 0.5, 0, cyB, ringR * 1.2);
    halo.addColorStop(0, 'rgba(255,170,40,' + (0.30 + 0.22 * glow).toFixed(2) + ')');
    halo.addColorStop(0.62, 'rgba(255,120,26,0.14)');
    halo.addColorStop(1, 'rgba(255,120,26,0)');
    ctx.beginPath(); ctx.arc(0, cyB, ringR * 1.2, 0, TAU); ctx.fillStyle = halo; ctx.fill();
    /* 꼭지(캡) */
    ctx.fillStyle = '#5b6178';
    rr(ctx, -R * 0.26, cyB - R * 1.12, R * 0.52, R * 0.36, R * 0.10); ctx.fill();
    ctx.fillStyle = '#9aa3bd';
    rr(ctx, -R * 0.26, cyB - R * 1.12, R * 0.52, R * 0.15, R * 0.08); ctx.fill();
    /* 도화선(굽은 줄) */
    var fx0 = R * 0.16, fy0 = cyB - R * 1.10, fx1 = R * 0.64, fy1 = cyB - R * 1.28, fx2 = R * 0.58, fy2 = cyB - R * 1.46;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#2f231c'; ctx.lineWidth = Math.max(2.2, size * 0.07);
    ctx.beginPath(); ctx.moveTo(fx0, fy0); ctx.quadraticCurveTo(fx1, fy1, fx2, fy2); ctx.stroke();
    ctx.strokeStyle = '#c99a63'; ctx.lineWidth = Math.max(1, size * 0.028);
    ctx.beginPath(); ctx.moveTo(fx0, fy0); ctx.quadraticCurveTo(fx1, fy1, fx2, fy2); ctx.stroke();
    /* 일렁이는 불꽃 */
    var fl = 1 + 0.26 * Math.sin(T * 17) + 0.10 * Math.sin(T * 29 + 1.3);
    var fr = R * 0.27 * fl;
    var fg = ctx.createRadialGradient(fx2, fy2, 0.5, fx2, fy2 - fr * 0.25, fr * 1.5);
    fg.addColorStop(0, '#fffbe0');
    fg.addColorStop(0.35, '#ffd23f');
    fg.addColorStop(0.75, '#ff8a1e');
    fg.addColorStop(1, 'rgba(255,90,10,0)');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.ellipse(fx2, fy2 - fr * 0.25, fr * 0.82, fr * 1.25, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff6c0';
    ctx.beginPath(); ctx.ellipse(fx2, fy2 - fr * 0.15, fr * 0.34, fr * 0.6, 0, 0, TAU); ctx.fill();
    /* 불꽃 튀는 작은 점 */
    ctx.fillStyle = '#ffb43c';
    for (var si = 0; si < 3; si++) {
      var sa = T * 5.2 + si * 2.1, sr = fr * (1.05 + 0.35 * Math.sin(T * 7 + si * 1.9));
      ctx.globalAlpha = 0.55 + 0.35 * Math.sin(T * 9 + si);
      ctx.beginPath(); ctx.arc(fx2 + Math.cos(sa) * sr, fy2 - fr * 0.5 + Math.sin(sa) * sr * 0.7, Math.max(0.9, size * 0.022), 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    /* 포탄 몸통 (짙은 흑자주빛 공) */
    var bg = ctx.createRadialGradient(-R * 0.32, cyB - R * 0.36, R * 0.08, 0, cyB, R * 1.12);
    bg.addColorStop(0, '#767b95');
    bg.addColorStop(0.42, '#343850');
    bg.addColorStop(1, '#0e0f1a');
    ctx.beginPath(); ctx.arc(0, cyB, R, 0, TAU); ctx.fillStyle = bg; ctx.fill();
    ctx.lineWidth = Math.max(2, size * 0.055); ctx.strokeStyle = '#0b0c15'; ctx.stroke();
    /* 어떤 색 3매치에 끼워도 터지는지 알 수 있게 자기 색 띠 */
    ctx.save();
    ctx.beginPath(); ctx.arc(0, cyB, R * 0.98, 0, TAU); ctx.clip();
    ctx.fillStyle = col.base; ctx.fillRect(-R, cyB + R * 0.30, R * 2, R * 0.34);
    ctx.fillStyle = 'rgba(255,255,255,.38)'; ctx.fillRect(-R, cyB + R * 0.30, R * 2, R * 0.09);
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(-R, cyB + R * 0.56, R * 2, R * 0.08);
    ctx.restore();
    /* 유리 광택 */
    ctx.fillStyle = 'rgba(255,255,255,.62)';
    ctx.beginPath(); ctx.ellipse(-R * 0.36, cyB - R * 0.36, R * 0.26, R * 0.15, -0.55, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.28)';
    ctx.beginPath(); ctx.arc(R * 0.34, cyB - R * 0.10, R * 0.09, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawIceOverlay(x, y, size, co, T) {
    var pad = Math.max(2.5, size * 0.06), s = size - pad * 2, r = size * 0.24;
    var two = co.ice >= 2;
    var tw = 0.5 + 0.5 * Math.sin(T * 3.4 + x * 0.05 + y * 0.07);
    ctx.save();
    /* 반투명 얼음 면 (보석이 비쳐 보인다) */
    rr(ctx, x + pad, y + pad, s, s, r);
    var lg = ctx.createLinearGradient(x, y, x + size, y + size);
    lg.addColorStop(0, 'rgba(224,248,255,0.46)');
    lg.addColorStop(0.5, 'rgba(140,222,255,0.18)');
    lg.addColorStop(1, 'rgba(205,242,255,0.44)');
    ctx.fillStyle = lg; ctx.fill();
    /* 푸른 테두리 (발광) */
    ctx.lineWidth = Math.max(3, size * 0.085);
    ctx.strokeStyle = two ? '#54c0ff' : '#8fdcff';
    ctx.shadowColor = 'rgba(110,214,255,.95)'; ctx.shadowBlur = size * 0.16;
    rr(ctx, x + pad + 1.5, y + pad + 1.5, s - 3, s - 3, Math.max(2, r - 1));
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.lineWidth = Math.max(1.4, size * 0.035);
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.62 + 0.32 * tw).toFixed(2) + ')';
    rr(ctx, x + pad + 3.5, y + pad + 3.5, s - 7, s - 7, Math.max(2, r - 2.5));
    ctx.stroke();
    if (two) {
      /* 2겹: 안쪽 한 겹 더 */
      ctx.lineWidth = Math.max(1.6, size * 0.045);
      ctx.strokeStyle = 'rgba(70,184,255,.88)';
      rr(ctx, x + pad + 6.5, y + pad + 6.5, s - 13, s - 13, Math.max(2, r - 5));
      ctx.stroke();
    }
    /* 대각선 광택 줄 */
    ctx.save();
    rr(ctx, x + pad, y + pad, s, s, r); ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,.58)'; ctx.lineWidth = Math.max(2, size * 0.055); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x + size * 0.22, y + size * 0.46); ctx.lineTo(x + size * 0.46, y + size * 0.22); ctx.stroke();
    ctx.lineWidth = Math.max(1.4, size * 0.035);
    ctx.beginPath(); ctx.moveTo(x + size * 0.30, y + size * 0.62); ctx.lineTo(x + size * 0.62, y + size * 0.30); ctx.stroke();
    ctx.restore();
    /* 반짝이 별 */
    var sp = 0.45 + 0.55 * Math.sin(T * 5 + x * 0.09 + y * 0.03);
    ctx.globalAlpha = 0.60 + 0.40 * sp;
    drawStar(x + size * 0.70, y + size * 0.27, size * 0.13 * (0.7 + 0.5 * sp), size * 0.048, '#ffffff');
    ctx.globalAlpha = 1;
    /* 2겹 표시: 왼쪽 아래 얼음 결정 2개 */
    if (two) {
      for (var i = 0; i < 2; i++) {
        var px = x + size * (0.20 + i * 0.17), py = y + size * 0.80;
        ctx.beginPath();
        ctx.moveTo(px, py - size * 0.085); ctx.lineTo(px + size * 0.06, py); ctx.lineTo(px, py + size * 0.085); ctx.lineTo(px - size * 0.06, py);
        ctx.closePath();
        ctx.fillStyle = '#e6f8ff'; ctx.fill();
        ctx.lineWidth = 1.2; ctx.strokeStyle = '#3fa9e8'; ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawLockOverlay(x, y, size, co, T) {
    var cx = x + size / 2, cy = y + size / 2;
    ctx.save();
    /* 사슬 한 줄 */
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(48,40,34,.88)'; ctx.lineWidth = Math.max(2.4, size * 0.075);
    ctx.beginPath(); ctx.moveTo(x + size * 0.10, cy); ctx.lineTo(x + size * 0.90, cy); ctx.stroke();
    ctx.strokeStyle = 'rgba(206,214,226,.92)'; ctx.lineWidth = Math.max(1, size * 0.03);
    ctx.setLineDash([size * 0.10, size * 0.09]);
    ctx.beginPath(); ctx.moveTo(x + size * 0.10, cy); ctx.lineTo(x + size * 0.90, cy); ctx.stroke();
    ctx.setLineDash([]);
    /* 자물쇠 몸통 */
    var lw = size * 0.44, lh = size * 0.33, lx = cx - lw / 2, ly = cy + size * 0.03;
    var sway = Math.sin(T * 3 + x) * 0.035;
    ctx.translate(cx, ly); ctx.rotate(sway); ctx.translate(-cx, -ly);
    /* 고리 */
    ctx.strokeStyle = '#7a4a10'; ctx.lineWidth = Math.max(4, size * 0.105);
    ctx.beginPath(); ctx.arc(cx, ly + size * 0.02, lw * 0.30, Math.PI, 0); ctx.stroke();
    ctx.strokeStyle = '#ffd35c'; ctx.lineWidth = Math.max(2, size * 0.055);
    ctx.beginPath(); ctx.arc(cx, ly + size * 0.02, lw * 0.30, Math.PI, 0); ctx.stroke();
    /* 몸통 */
    var g = ctx.createLinearGradient(0, ly, 0, ly + lh);
    g.addColorStop(0, '#ffe78a'); g.addColorStop(0.5, '#ffc23a'); g.addColorStop(1, '#d88a12');
    rr(ctx, lx, ly, lw, lh, size * 0.09);
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = Math.max(1.8, size * 0.055); ctx.strokeStyle = '#6f4208'; ctx.stroke();
    /* 열쇠 구멍 */
    ctx.fillStyle = '#5a3408';
    ctx.beginPath(); ctx.arc(cx, ly + lh * 0.40, Math.max(1.6, size * 0.045), 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx - size * 0.032, ly + lh * 0.48); ctx.lineTo(cx + size * 0.032, ly + lh * 0.48); ctx.lineTo(cx + size * 0.018, ly + lh * 0.82); ctx.lineTo(cx - size * 0.018, ly + lh * 0.82); ctx.closePath(); ctx.fill();
    /* 광택 */
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    rr(ctx, lx + lw * 0.12, ly + lh * 0.12, lw * 0.30, lh * 0.16, lh * 0.08); ctx.fill();
    ctx.restore();
  }

  function drawStoneCell(x, y, size, T, co) {
    var cx = x + size / 2, cy = y + size / 2;
    var grow = clamp(0.6 + (co.born || 0) * 2.4, 0.6, 1);
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(grow, grow);
    var R = size * 0.40;
    /* 그림자 */
    ctx.fillStyle = 'rgba(40,30,20,.25)';
    ctx.beginPath(); ctx.ellipse(0, R * 0.84, R * 0.86, R * 0.22, 0, 0, TAU); ctx.fill();
    /* 바위 몸통 */
    var g = ctx.createLinearGradient(-R, -R, R * 0.6, R);
    g.addColorStop(0, '#e6ebf2'); g.addColorStop(0.45, '#a9b3c1'); g.addColorStop(1, '#5f6879');
    ctx.beginPath();
    var pts = [[-0.92, 0.22], [-0.78, -0.52], [-0.26, -0.92], [0.42, -0.84], [0.90, -0.30], [0.86, 0.46], [0.34, 0.86], [-0.44, 0.80]];
    for (var i = 0; i < pts.length; i++) {
      var px = pts[i][0] * R, py = pts[i][1] * R;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = Math.max(2.2, size * 0.07); ctx.strokeStyle = '#3f4655'; ctx.lineJoin = 'round'; ctx.stroke();
    /* 윗면 하이라이트 */
    ctx.beginPath(); ctx.ellipse(-R * 0.28, -R * 0.46, R * 0.42, R * 0.20, -0.5, 0, TAU);
    ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fill();
    /* 균열 */
    ctx.strokeStyle = 'rgba(52,60,76,.78)'; ctx.lineWidth = Math.max(1.4, size * 0.04); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(R * 0.10, -R * 0.58); ctx.lineTo(R * 0.02, -R * 0.12); ctx.lineTo(R * 0.30, R * 0.18); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-R * 0.46, R * 0.20); ctx.lineTo(-R * 0.14, R * 0.42); ctx.stroke();
    /* 작은 반짝 */
    ctx.fillStyle = 'rgba(255,255,255,.6)';
    ctx.beginPath(); ctx.arc(-R * 0.42, -R * 0.12, size * 0.035, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawRocketCell(x, y, size, T, co) {
    var cx = x + size / 2, cy = y + size / 2;
    var grow = clamp(0.55 + (co.born || 0) * 3.2, 0.55, 1);
    var pulse = 1 + 0.045 * Math.sin(T * 6.4);
    var col = BLOCK_COLORS[(co.c == null ? 0 : co.c) % BLOCK_COLORS.length];
    var hor = co.dir !== 'v';
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(grow * pulse, grow * pulse);
    var glow = 0.5 + 0.5 * Math.sin(T * 5.8);
    /* 발광 링 */
    ctx.save();
    ctx.globalAlpha = 0.58 + 0.36 * glow;
    ctx.lineWidth = Math.max(2.2, size * 0.08);
    ctx.strokeStyle = '#fff0a8';
    ctx.shadowColor = '#ffd24a'; ctx.shadowBlur = size * 0.22;
    ctx.beginPath(); ctx.arc(0, 0, size * 0.41, 0, TAU); ctx.stroke();
    ctx.restore();
    /* 후광 */
    var halo = ctx.createRadialGradient(0, 0, size * 0.1, 0, 0, size * 0.5);
    halo.addColorStop(0, 'rgba(255,240,170,' + (0.28 + 0.20 * glow).toFixed(2) + ')');
    halo.addColorStop(1, 'rgba(255,220,120,0)');
    ctx.beginPath(); ctx.arc(0, 0, size * 0.5, 0, TAU); ctx.fillStyle = halo; ctx.fill();
    /* 로켓 몸 (hor=오른쪽, ver=위쪽) */
    ctx.save();
    if (!hor) ctx.rotate(-Math.PI / 2);
    var L = size * 0.33, Wd = size * 0.12;
    /* 꼬리 불꽃 */
    var fl = 1 + 0.25 * Math.sin(T * 19) + 0.1 * Math.sin(T * 31);
    var fg = ctx.createLinearGradient(-L - size * 0.16, 0, -L + size * 0.02, 0);
    fg.addColorStop(0, 'rgba(255,90,20,0)');
    fg.addColorStop(0.45, '#ff8a1e');
    fg.addColorStop(1, '#ffe45a');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-L + 2, -Wd * 0.72);
    ctx.lineTo(-L - size * 0.15 * fl, 0);
    ctx.lineTo(-L + 2, Wd * 0.72);
    ctx.closePath(); ctx.fill();
    /* 꼬리 날개 */
    ctx.fillStyle = col.dark;
    ctx.strokeStyle = col.stroke; ctx.lineWidth = 1.5; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(-L * 0.62, -Wd); ctx.lineTo(-L * 1.02, -Wd * 1.55); ctx.lineTo(-L * 0.36, -Wd * 0.92); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-L * 0.62, Wd); ctx.lineTo(-L * 1.02, Wd * 1.55); ctx.lineTo(-L * 0.36, Wd * 0.92); ctx.closePath(); ctx.fill(); ctx.stroke();
    /* 몸통 */
    var bg = ctx.createLinearGradient(0, -Wd, 0, Wd);
    bg.addColorStop(0, col.hi); bg.addColorStop(0.45, col.base); bg.addColorStop(1, col.dark);
    rr(ctx, -L * 0.95, -Wd, L * 1.62, Wd * 2, Wd * 0.95);
    ctx.fillStyle = bg; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = col.stroke; ctx.stroke();
    /* 흰 콘 */
    ctx.beginPath();
    ctx.moveTo(L * 0.50, -Wd * 0.98);
    ctx.quadraticCurveTo(L * 1.18, -Wd * 0.5, L * 1.22, 0);
    ctx.quadraticCurveTo(L * 1.18, Wd * 0.5, L * 0.50, Wd * 0.98);
    ctx.closePath();
    ctx.fillStyle = '#fff7e2'; ctx.fill();
    ctx.lineWidth = 1.8; ctx.strokeStyle = col.stroke; ctx.stroke();
    /* 창문 */
    ctx.beginPath(); ctx.arc(L * 0.10, 0, Wd * 0.50, 0, TAU);
    ctx.fillStyle = '#9fe6ff'; ctx.fill();
    ctx.lineWidth = 1.6; ctx.strokeStyle = '#2b5f86'; ctx.stroke();
    ctx.beginPath(); ctx.arc(L * 0.04, -Wd * 0.18, Wd * 0.16, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fill();
    ctx.restore();
    /* 진행 방향 화살표 (가로 → 오른쪽 / 세로 → 위) */
    ctx.save();
    var ax = hor ? 1 : 0, ay = hor ? 0 : -1;
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.5 + 0.4 * glow).toFixed(2) + ')';
    ctx.lineWidth = Math.max(1.6, size * 0.05); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (var k = 0; k < 2; k++) {
      var off = size * (0.43 + k * 0.10);
      var bx = ax * off, by = ay * off;
      var pxp = hor ? 0 : 1, pyp = hor ? 1 : 0;
      var sh = size * 0.085;
      ctx.beginPath();
      ctx.moveTo(bx - ax * sh + pxp * sh, by - ay * sh + pyp * sh);
      ctx.lineTo(bx, by);
      ctx.lineTo(bx - ax * sh - pxp * sh, by - ay * sh - pyp * sh);
      ctx.stroke();
    }
    ctx.restore();
    /* 짧은 궤적 점선 (보석 색) */
    ctx.fillStyle = col.base;
    for (var s2 = 0; s2 < 3; s2++) {
      var u2 = (T * 2 + s2 * 0.33) % 1;
      var o2 = size * (0.40 + 0.08 * u2);
      ctx.globalAlpha = 0.55 * (1 - u2);
      ctx.beginPath(); ctx.arc(-ax * o2, -ay * o2, size * 0.035, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawRainbowCell(x, y, size, T, co) {
    var cx = x + size / 2, cy = y + size / 2;
    var grow = clamp(0.5 + (co.born || 0) * 3.0, 0.5, 1);
    var pulse = 1 + 0.05 * Math.sin(T * 5.2);
    var RB = ['#ff5f72', '#ffb23f', '#ffe14d', '#45d96a', '#48a7f5', '#9a6cf2'];
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(grow * pulse, grow * pulse);
    var R = size * 0.335;
    var glow = 0.5 + 0.5 * Math.sin(T * 4.8);
    /* 발광 링 */
    ctx.save();
    ctx.globalAlpha = 0.55 + 0.4 * glow;
    ctx.lineWidth = Math.max(2.2, size * 0.075);
    ctx.strokeStyle = '#ffffff';
    ctx.shadowColor = '#9fe8ff'; ctx.shadowBlur = size * 0.28;
    ctx.beginPath(); ctx.arc(0, 0, R * 1.30, 0, TAU); ctx.stroke();
    ctx.restore();
    /* 회전하는 무지개 6조각 */
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.clip();
    var rot = T * 1.5;
    for (var i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, R * 1.02, rot + i * TAU / 6, rot + (i + 1) * TAU / 6 + 0.01);
      ctx.closePath();
      ctx.fillStyle = RB[i]; ctx.fill();
    }
    var rg = ctx.createRadialGradient(-R * 0.25, -R * 0.3, R * 0.05, 0, 0, R);
    rg.addColorStop(0, 'rgba(255,255,255,.95)');
    rg.addColorStop(0.32, 'rgba(255,255,255,.45)');
    rg.addColorStop(0.75, 'rgba(255,255,255,0)');
    rg.addColorStop(1, 'rgba(20,10,40,.35)');
    ctx.fillStyle = rg; ctx.fillRect(-R, -R, R * 2, R * 2);
    ctx.restore();
    /* 구슬 테두리 + 유리 광택 */
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU);
    ctx.lineWidth = Math.max(2, size * 0.06); ctx.strokeStyle = '#ffffff'; ctx.stroke();
    ctx.lineWidth = Math.max(1, size * 0.025); ctx.strokeStyle = 'rgba(40,20,70,.45)';
    ctx.beginPath(); ctx.arc(0, 0, R + 1.2, 0, TAU); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.8)';
    ctx.beginPath(); ctx.ellipse(-R * 0.34, -R * 0.38, R * 0.26, R * 0.14, -0.6, 0, TAU); ctx.fill();
    /* 도는 반짝이 별 3개 */
    for (var s = 0; s < 3; s++) {
      var a = T * 2.2 + s * TAU / 3;
      var sx = Math.cos(a) * R * 1.42, sy = Math.sin(a) * R * 1.42;
      var sp = 0.5 + 0.5 * Math.sin(T * 6 + s * 2);
      ctx.globalAlpha = 0.5 + 0.5 * sp;
      drawStar(sx, sy, R * (0.22 + 0.12 * sp), R * 0.08, '#fffbe6');
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawStar(cx, cy, R, r, col) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5;
      var rad = i % 2 ? r : R;
      var x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = col; ctx.fill();
  }

  function paintSlime(T, s) {
    var wob = Math.sin(T * 4.2);
    var sq = 1 + wob * 0.055;
    ctx.save();
    ctx.scale(s / sq, s * sq);
    var g = ctx.createRadialGradient(-10, -46, 6, 0, -32, 52);
    g.addColorStop(0, '#dcc5ff');
    g.addColorStop(0.45, '#9c70f5');
    g.addColorStop(1, '#5c33c2');
    ctx.beginPath();
    ctx.moveTo(-40, -2);
    ctx.bezierCurveTo(-47, -30, -34, -62, 0, -62);
    ctx.bezierCurveTo(34, -62, 47, -30, 40, -2);
    ctx.quadraticCurveTo(30, 7, 20, -2);
    ctx.quadraticCurveTo(10, 7, 0, -2);
    ctx.quadraticCurveTo(-10, 7, -20, -2);
    ctx.quadraticCurveTo(-30, 7, -40, -2);
    ctx.closePath();
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#43268f'; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    ctx.beginPath(); ctx.ellipse(-14, -48, 13, 7, -0.5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(-29, -33, 3.4, 0, TAU); ctx.fill();
    /* 눈 — 공주 쪽(오른쪽)을 봄 */
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(6, -34, 10, 11, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(27, -33, 9, 10, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2b1a55';
    ctx.beginPath(); ctx.arc(10.5, -33, 4.8, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(30.5, -32, 4.4, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(12.3, -35.2, 1.8, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(32, -34.2, 1.6, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#2b1a55'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(18, -22.5, 6, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    /* 젤리 방울 */
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.beginPath(); ctx.arc(-25, -18, 4 + wob * 1.2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(34, -48, 3, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function paintBoulder(T, s, spin) {
    ctx.save();
    ctx.scale(s, s);
    var hop = Math.abs(Math.sin(T * 5.2)) * 4;
    ctx.translate(0, -hop);
    var cy = -35;
    ctx.save();
    ctx.translate(0, cy);
    ctx.rotate(spin);
    var g = ctx.createRadialGradient(-12, -14, 6, 0, 0, 42);
    g.addColorStop(0, '#e9e3d7');
    g.addColorStop(0.55, '#b6ad9e');
    g.addColorStop(1, '#7a7162');
    ctx.beginPath();
    for (var i = 0; i <= 12; i++) {
      var a = (i / 12) * TAU;
      var rad = 35 + Math.sin(i * 2.3 + 1) * 2.4;
      var x = Math.cos(a) * rad, y = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#554d3d'; ctx.stroke();
    /* 금 간 틈 */
    ctx.strokeStyle = 'rgba(70,62,50,.55)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-11, -22); ctx.lineTo(-3, -8); ctx.lineTo(-13, 5); ctx.lineTo(-5, 17); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(15, -19); ctx.lineTo(8, -5); ctx.lineTo(19, 8); ctx.stroke();
    /* 밝은 면 */
    ctx.fillStyle = 'rgba(255,255,255,.22)';
    ctx.beginPath(); ctx.ellipse(-13, -20, 12, 7, -0.5, 0, TAU); ctx.fill();
    /* 이끼 */
    ctx.fillStyle = '#7fc25c';
    ctx.beginPath(); ctx.ellipse(-10, -31, 14, 6.5, -0.25, 0, TAU); ctx.fill();
    ctx.fillStyle = '#5ea845';
    ctx.beginPath(); ctx.arc(-2, -33, 2.2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(-16, -28, 1.8, 0, TAU); ctx.fill();
    ctx.restore();
    /* 표정 (회전하지 않음) */
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(3, -40, 7.5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(20, -38, 6.8, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2b241a';
    ctx.beginPath(); ctx.arc(5.5, -39.5, 3.4, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(22, -37.5, 3.1, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#3d3527'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-5, -48); ctx.lineTo(7, -44.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(27, -46); ctx.lineTo(17, -43); ctx.stroke();
    ctx.beginPath(); ctx.arc(12, -27, 5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.restore();
  }

  function paintWave(T, s) {
    ctx.save();
    ctx.scale(s, s);
    var w = Math.sin(T * 3.4) * 3;
    var g = ctx.createLinearGradient(0, -62, 0, 4);
    g.addColorStop(0, '#c2efff');
    g.addColorStop(0.45, '#54b6f6');
    g.addColorStop(1, '#1d6bcc');
    ctx.beginPath();
    ctx.moveTo(-44, 2);
    ctx.bezierCurveTo(-54, -28, -44, -54, -20, -57);
    ctx.bezierCurveTo(-6, -58, 0, -49, 2, -40);
    ctx.bezierCurveTo(9, -53, 23, -59, 35, -50);
    ctx.bezierCurveTo(47, -41, 47, -18, 42, 2);
    ctx.closePath();
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#154f9c'; ctx.stroke();
    /* 하얀 거품 */
    ctx.fillStyle = '#ffffff';
    var foam = [[-20, -58, 11], [-6, -50, 9], [10, -59, 11], [27, -57, 10], [39, -46, 8], [2, -40, 6.5], [-34, -44, 6]];
    for (var i = 0; i < foam.length; i++) {
      ctx.beginPath(); ctx.arc(foam[i][0], foam[i][1] + (i % 2 ? w : -w) * 0.4, foam[i][2], 0, TAU); ctx.fill();
    }
    /* 물방울 */
    ctx.fillStyle = '#bfeaff';
    ctx.beginPath(); ctx.arc(-36, -60 + w, 3.4, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(48, -34 - w, 3, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(20, -68, 2.6, 0, TAU); ctx.fill();
    /* 눈 */
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(4, -26, 9, 10, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(24, -25, 8, 9, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#0e3d7a';
    ctx.beginPath(); ctx.arc(7.5, -25, 4.2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(27, -24, 3.8, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(9, -27, 1.5, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#0e3d7a'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(15, -15, 5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.restore();
  }

  function drawOneGhost(gx, gy, r, T, ph, tilt) {
    ctx.save();
    ctx.translate(gx, gy + Math.sin(T * 3 + ph) * 4);
    ctx.rotate(tilt + Math.sin(T * 4 + ph) * 0.07);
    var g = ctx.createLinearGradient(0, -r * 2.1, 0, r * 0.5);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.6, '#eee9ff');
    g.addColorStop(1, '#c5bbf5');
    ctx.beginPath();
    ctx.arc(0, -r * 0.25, r, Math.PI, 0);
    ctx.lineTo(r, r * 0.32);
    ctx.quadraticCurveTo(r * 0.66, r * 0.06, r * 0.33, r * 0.32);
    ctx.quadraticCurveTo(0, r * 0.06, -r * 0.33, r * 0.32);
    ctx.quadraticCurveTo(-r * 0.66, r * 0.06, -r, r * 0.32);
    ctx.closePath();
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 2.4; ctx.strokeStyle = '#9c8fe0'; ctx.stroke();
    /* 눈 · 입 */
    ctx.fillStyle = '#3a2f6b';
    ctx.beginPath(); ctx.ellipse(-r * 0.34, -r * 0.52, r * 0.17, r * 0.22, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(r * 0.34, -r * 0.52, r * 0.17, r * 0.22, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-r * 0.29, -r * 0.58, r * 0.06, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(r * 0.39, -r * 0.58, r * 0.06, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, -r * 0.16, r * 0.2, r * 0.26, 0, 0, TAU); ctx.fillStyle = '#3a2f6b'; ctx.fill();
    ctx.fillStyle = 'rgba(255,140,170,.45)';
    ctx.beginPath(); ctx.arc(-r * 0.56, -r * 0.28, r * 0.15, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(r * 0.56, -r * 0.28, r * 0.15, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function paintGhosts(T, s) {
    ctx.save();
    ctx.scale(s, s);
    drawOneGhost(-26, -2, 21, T, 0, 0.14);
    drawOneGhost(8, -14, 17, T, 1.5, -0.1);
    drawOneGhost(31, -1, 13.5, T, 3, 0.2);
    ctx.restore();
  }

  function paintDragon(T, s) {
    ctx.save();
    ctx.scale(s, s);
    var bob = Math.sin(T * 3.6) * 2.2;
    /* 꼬리 */
    ctx.strokeStyle = '#e5672e'; ctx.lineWidth = 11; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-24, -10 + bob); ctx.quadraticCurveTo(-42, -12 + bob, -46, -24 + bob); ctx.stroke();
    /* 꼬리 불꽃 */
    var fl = 1 + 0.2 * Math.sin(T * 12);
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.ellipse(-48, -28 + bob, 5 * fl, 8 * fl, 0.4, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffe27a';
    ctx.beginPath(); ctx.ellipse(-47, -27 + bob, 2.4 * fl, 4 * fl, 0.4, 0, TAU); ctx.fill();
    /* 날개 */
    ctx.fillStyle = '#ffd166'; ctx.strokeStyle = '#c98a1e'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -42 + bob);
    ctx.quadraticCurveTo(-40, -66 + bob, -36, -34 + bob);
    ctx.quadraticCurveTo(-28, -26 + bob, -8, -30 + bob);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    /* 몸통 */
    var g = ctx.createRadialGradient(-8, -36 + bob, 6, 0, -26 + bob, 44);
    g.addColorStop(0, '#ffc38f');
    g.addColorStop(0.5, '#ff8e4c');
    g.addColorStop(1, '#dc5c26');
    ctx.beginPath(); ctx.ellipse(0, -27 + bob, 30, 28, 0, 0, TAU);
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#8f3a12'; ctx.stroke();
    /* 배 */
    ctx.fillStyle = '#ffe7c2';
    ctx.beginPath(); ctx.ellipse(2, -17 + bob, 19, 17, 0, 0, TAU); ctx.fill();
    /* 뿔 */
    ctx.fillStyle = '#fff0d0'; ctx.strokeStyle = '#b88a4a'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-8, -52 + bob); ctx.lineTo(-11, -64 + bob); ctx.lineTo(-2, -55 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(8, -53 + bob); ctx.lineTo(12, -64 + bob); ctx.lineTo(16, -52 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
    /* 주둥이 */
    ctx.beginPath(); ctx.ellipse(21, -22 + bob, 16, 12.5, 0, 0, TAU);
    ctx.fillStyle = '#ff9d55'; ctx.fill();
    ctx.lineWidth = 2.6; ctx.strokeStyle = '#8f3a12'; ctx.stroke();
    ctx.fillStyle = '#8f3a12';
    ctx.beginPath(); ctx.arc(24, -25 + bob, 1.8, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(31, -24 + bob, 1.8, 0, TAU); ctx.fill();
    /* 눈 */
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(3, -38 + bob, 8, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(17, -37 + bob, 6.8, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2b1a12';
    ctx.beginPath(); ctx.arc(5.5, -37.5 + bob, 3.6, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(19, -36.5 + bob, 3.2, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#5c260c'; ctx.lineWidth = 2.8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-6, -47 + bob); ctx.lineTo(6, -43 + bob); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(25, -45 + bob); ctx.lineTo(16, -42 + bob); ctx.stroke();
    /* 콧김 불씨 */
    var p = (T * 2.2) % 1;
    if (p < 0.6) {
      ctx.globalAlpha = 1 - p / 0.6;
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath(); ctx.arc(40 + p * 14, -22 + bob - p * 6, 4 - p * 2, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function drawOneBee(bx, by, r, T, ph) {
    ctx.save();
    ctx.translate(bx, by + Math.sin(T * 7 + ph) * 3);
    var flap = 0.35 + 0.65 * Math.abs(Math.sin(T * 28 + ph));
    /* 날개 */
    ctx.fillStyle = 'rgba(255,255,255,.8)';
    ctx.beginPath(); ctx.ellipse(-r * 0.15, -r * 1.15, r * 0.5, r * 0.34 * flap, -0.5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(r * 0.25, -r * 1.15, r * 0.44, r * 0.3 * flap, 0.5, 0, TAU); ctx.fill();
    /* 몸통 */
    var g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, 1, 0, 0, r * 1.15);
    g.addColorStop(0, '#fff1a6');
    g.addColorStop(0.5, '#ffd23f');
    g.addColorStop(1, '#e09a12');
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU);
    ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = '#4a3410';
    ctx.fillRect(-r * 0.42, -r, r * 0.3, r * 2);
    ctx.fillRect(r * 0.12, -r, r * 0.28, r * 2);
    ctx.restore();
    ctx.lineWidth = 1.8; ctx.strokeStyle = '#6d4a08';
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
    /* 침 */
    ctx.fillStyle = '#6d4a08';
    ctx.beginPath(); ctx.moveTo(-r * 0.92, -r * 0.1); ctx.lineTo(-r * 1.4, 0); ctx.lineTo(-r * 0.92, r * 0.28); ctx.closePath(); ctx.fill();
    /* 눈 */
    ctx.fillStyle = '#2b1f08';
    ctx.beginPath(); ctx.arc(r * 0.42, -r * 0.18, r * 0.2, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(r * 0.48, -r * 0.26, r * 0.07, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function paintBees(T, s) {
    ctx.save();
    ctx.scale(s, s);
    drawOneBee(-24, -4, 13, T, 0);
    drawOneBee(0, -16, 15, T, 1.4);
    drawOneBee(18, -1, 12, T, 2.6);
    drawOneBee(33, -12, 11, T, 3.8);
    ctx.restore();
  }

  function paintSnowball(T, s, spin) {
    ctx.save();
    ctx.scale(s, s);
    var cy = -36;
    var g = ctx.createRadialGradient(-13, -50, 4, 0, cy, 42);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.55, '#d9f0ff');
    g.addColorStop(1, '#98c9f2');
    ctx.beginPath(); ctx.arc(0, cy, 36, 0, TAU);
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#6ba3d6'; ctx.stroke();
    /* 굴러가는 눈 결정 무늬 */
    ctx.save();
    ctx.translate(0, cy); ctx.rotate(spin);
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    for (var i = 0; i < 6; i++) {
      var a = i * TAU / 6;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 11, Math.sin(a) * 11); ctx.lineTo(Math.cos(a) * 22, Math.sin(a) * 22); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(140,190,235,.35)';
    ctx.beginPath(); ctx.arc(-16, 14, 6, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(14, -14, 4.5, 0, TAU); ctx.fill();
    ctx.restore();
    /* 얼굴 */
    ctx.fillStyle = '#2c4c6e';
    ctx.beginPath(); ctx.ellipse(6, -42, 3.4, 4.6, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(19, -40, 3.1, 4.2, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(7, -43.6, 1.3, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(20, -41.6, 1.2, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,150,170,.5)';
    ctx.beginPath(); ctx.arc(-3, -35, 4, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(25, -33, 3.6, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#2c4c6e'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(12, -32, 4.5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    /* 눈가루 */
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.arc(-34, -6 + Math.sin(T * 5) * 2, 4, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(-42, -16 + Math.cos(T * 4) * 2, 2.6, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(38, -4 + Math.sin(T * 5 + 1) * 2, 3.4, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function paintSandstorm(T, s) {
    ctx.save();
    ctx.scale(s * 1.1, s * 1.1);
    var bands = [
      { y: -8, rx: 16, col: '#c9822c' },
      { y: -21, rx: 25, col: '#dd9a3f' },
      { y: -35, rx: 34, col: '#eab658' },
      { y: -50, rx: 42, col: '#f6d27e' }
    ];
    for (var i = 0; i < bands.length; i++) {
      ctx.beginPath();
      ctx.ellipse(Math.sin(T * 5 + i * 1.1) * 4, bands[i].y, bands[i].rx, 9.5, 0, 0, TAU);
      ctx.fillStyle = bands[i].col; ctx.fill();
      if (i === 0 || i === bands.length - 1) {
        ctx.lineWidth = 2.4; ctx.strokeStyle = '#96601c'; ctx.stroke();
      }
    }
    /* 소용돌이 선 */
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    for (var k = 0; k < 3; k++) {
      var yy = -14 - k * 14, rr0 = 12 + k * 8;
      ctx.beginPath();
      ctx.ellipse(Math.sin(T * 5 + k) * 4, yy, rr0, 4, 0, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
    /* 눈썹 잔뜩 찌푸린 눈 */
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(4, -46, 8.5, 8, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(22, -44, 7.5, 7, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#3d2a10';
    ctx.beginPath(); ctx.arc(7, -45, 3.9, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(24, -43, 3.5, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#3d2a10'; ctx.lineWidth = 2.8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-5, -54); ctx.lineTo(8, -50); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(31, -52); ctx.lineTo(20, -49); ctx.stroke();
    ctx.beginPath(); ctx.arc(13, -35, 5, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
    /* 날리는 모래 알갱이 */
    ctx.fillStyle = '#f2cc86';
    for (var d = 0; d < 5; d++) {
      var ph = (T * 1.4 + d * 0.2) % 1;
      ctx.globalAlpha = 0.85 * (1 - ph);
      ctx.beginPath();
      ctx.arc(-44 * Math.sin(d * 2.1 + T) - 30 * Math.cos(d * 1.3), -8 - ph * 48, 2.2, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawGear(cx2, cy2, r, rot) {
    ctx.save();
    ctx.translate(cx2, cy2);
    ctx.rotate(rot);
    ctx.fillStyle = '#98a1b0'; ctx.strokeStyle = '#4f5868'; ctx.lineWidth = 2.2;
    for (var i = 0; i < 8; i++) {
      var a = i * TAU / 8;
      ctx.save(); ctx.rotate(a);
      rr(ctx, -r * 0.26, -r * 1.22, r * 0.52, r * 0.42, 2.5);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU);
    ctx.fillStyle = '#b9c2d0'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.42, 0, TAU);
    ctx.fillStyle = '#ffd23f'; ctx.fill();
    ctx.strokeStyle = '#7a5a00'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.restore();
  }

  function paintGearcart(T, s, spin) {
    ctx.save();
    ctx.scale(s, s);
    var bump = Math.sin(T * 9) * 0.8;
    ctx.translate(0, bump - 6);
    /* 바퀴 2개 (톱니바퀴) */
    drawGear(-21, 8, 14, spin);
    drawGear(22, 8, 11, -spin * 1.2);
    /* 수레 몸통 */
    var g = ctx.createLinearGradient(0, -48, 0, 0);
    g.addColorStop(0, '#e6a862');
    g.addColorStop(0.5, '#c4813f');
    g.addColorStop(1, '#96571f');
    ctx.beginPath();
    ctx.moveTo(-36, -44); ctx.lineTo(36, -44);
    ctx.lineTo(29, -1); ctx.lineTo(-29, -1);
    ctx.closePath();
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#5f3712'; ctx.stroke();
    /* 철제 띠 */
    ctx.fillStyle = '#98a1b0';
    ctx.fillRect(-17, -43, 7, 41);
    ctx.fillRect(10, -43, 7, 41);
    ctx.strokeStyle = '#4f5868'; ctx.lineWidth = 1.5;
    ctx.strokeRect(-17, -43, 7, 41);
    ctx.strokeRect(10, -43, 7, 41);
    /* 금장 별 */
    drawStar(-5, -24, 9, 3.8, '#ffd23f');
    /* 리벳 */
    ctx.fillStyle = '#ffe9a6';
    ctx.beginPath(); ctx.arc(-30, -38, 2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(30, -38, 2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(-23, -6, 2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(23, -6, 2, 0, TAU); ctx.fill();
    /* 장난감 같은 눈 — 수레 앞쪽 */
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(8, -52, 7.5, 8.5, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(25, -50, 6.6, 7.4, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2b2318';
    ctx.beginPath(); ctx.arc(10.5, -51, 3.4, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(27, -49.4, 3, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#3d2c12'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-2, -60); ctx.lineTo(9, -56); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(34, -57); ctx.lineTo(24, -54); ctx.stroke();
    /* 굴러가는 먼지 */
    ctx.fillStyle = 'rgba(210,180,130,.7)';
    ctx.beginPath(); ctx.arc(-40, -2 + Math.sin(T * 8) * 2, 4.5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(-48, -8 + Math.cos(T * 7) * 2, 3, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function paintCombo(T, s) {
    ctx.save();
    ctx.scale(s, s);
    ctx.save();
    ctx.translate(0, 3);
    ctx.scale(1.04, 0.96);
    paintWave(T, 0.98);
    ctx.restore();
    ctx.save();
    ctx.translate(-4, -22 + Math.sin(T * 4.2) * 2);
    ctx.scale(0.78, 0.78);
    paintSlime(T, 1);
    ctx.restore();
    ctx.restore();
  }

  function paintChaser(type, T, spin) {
    if (type === 'slime') paintSlime(T, 1);
    else if (type === 'boulder') paintBoulder(T, 1, spin);
    else if (type === 'wave') paintWave(T, 1);
    else if (type === 'ghosts') paintGhosts(T, 1);
    else if (type === 'dragon') paintDragon(T, 1);
    else if (type === 'bees') paintBees(T, 1);
    else if (type === 'snowball') paintSnowball(T, 1, spin);
    else if (type === 'sandstorm') paintSandstorm(T, 1);
    else if (type === 'gearcart') paintGearcart(T, 1, spin);
    else paintCombo(T, 1);
  }

  function pointOnTrack(track, p) {
    p = clamp(p, 0, 1);
    var total = 0, i, segLens = [];
    for (i = 0; i < track.length - 1; i++) {
      var dx = track[i + 1][0] - track[i][0], dy = track[i + 1][1] - track[i][1];
      var L = Math.sqrt(dx * dx + dy * dy);
      segLens.push(L);
      total += L;
    }
    var target = total * p;
    for (i = 0; i < segLens.length; i++) {
      if (target <= segLens[i] || i === segLens.length - 1) {
        var t = segLens[i] > 0 ? clamp(target / segLens[i], 0, 1) : 0;
        return [lerp(track[i][0], track[i + 1][0], t), lerp(track[i][1], track[i + 1][1], t)];
      }
      target -= segLens[i];
    }
    return track[track.length - 1];
  }

  function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }

  /* ─────────────────────────────────────────────── */
  Arcade.register({
    id: 'rescue',
    title: '공주를 구하세요!',
    emoji: '👸',
    theme: 'puzzle',
    tags: ['퍼즐', '매치3', '구출'],
    desc: '황금 성벽의 S자 자갈 수로와 가시 방에 갇힌 공주를 구하는 매치-3 퍼즐! 인접한 두 블록을 맞바꿔 가로·세로 3개 이상 맞추면 블록은 다시 채워지지 않고, 사라진 자리로 돌무더기 윗면에서 자갈이 흘러내린다. 빠져나간 만큼 자갈 수로의 윗면이 통째로 고르게 내려오고 공주도 그 위에서 조금씩 함께 내려와 멈춘다. 스테이지마다 위협은 딱 하나 — 거대 뱀이 수문으로 기어 내려오거나, 강철 가시 벽이 밀려오거나, 미니 보스(얼음 슬라임·철갑 고블린·어둠 기사·드래곤 마왕)가 도사린다. 자갈이 모두 빠져나가면 공주가 맨 아래 출구로 탈출! 4매치 로켓, L/T 폭탄, 5매치 무지개 구슬, 얼음·자물쇠·돌 방해 블록, 3콤보 위협 역전까지! 10단계.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return v + '단계'; },
    controls: '',   // pr14: 오른쪽 설명 박스 중복 제거 — 프레임워크 한 줄 안내(#game-guide)는 비우고 규칙은 .rs-hint 한 상자로 통합

    mount: function (root) {
      ensureStyle();

      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>👸 공주를 구하세요!</h1>' +
              '<p class="sub">블록을 깨면 자갈 수로의 자갈이 흘러내려 공주 방 바닥이 내려와요! 자갈이 다 빠지면 출구로 탈출!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">스테이지</span><span class="val" id="rs-hud-stage">1 / ' + STAGES.length + '</span></div>' +
              '<div class="pill"><span class="lbl">남은 자갈</span><span class="val" id="rs-hud-pebbles">0개</span></div>' +
              '<div class="pill"><span class="lbl" id="rs-hud-moves-lbl">남은 횟수</span><span class="val" id="rs-hud-moves">0회</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="rs-root">' +
          '<div class="rs-stage-wrap">' +
            '<canvas class="rs-canvas" id="rs-canvas" role="img" aria-label="공주를 구하세요! 매치-3 블록 퍼즐 게임 화면"></canvas>' +
            '<div class="rs-banner" id="rs-banner" aria-live="polite"></div>' +
            '<div class="result-overlay" id="rs-overlay" role="dialog" aria-label="게임 결과">' +
              '<h3 id="rs-ovtitle">STAGE CLEAR!</h3>' +
              '<p id="rs-ovsub"></p>' +
              '<div class="new-record" id="rs-newrec" hidden>🏆 최고 기록!</div>' +
              '<div class="big" id="rs-ovbig"></div>' +
              '<div class="ov-actions">' +
                '<button class="btn primary" type="button" id="rs-primary">다음 스테이지 →</button>' +
                '<button class="btn" type="button" id="rs-secondary">다시 하기</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<p class="rs-hint" id="rs-hint"><b>3개 맞추기</b> 스왑 · <b>4개 → 🚀 로켓</b> · <b>L/T → 💣 폭탄</b> · <b>5개 → 🌈 무지개</b>(누르면 발동!) · 🧊·🔒은 매치로, 🪨은 특수 폭발로 · <b>3콤보</b>마다 위협 <b>역전</b> · 3·6·9·10단계 <b>보스전</b></p>' +
          '</div>' +
        '</div>';

      /* pr14: 오른쪽 설명 박스 중복 제거 — 프레임워크가 채우는 #game-guide(한 줄 조작 안내)를 비우고 이 게임의 규칙 상자(.rs-hint) 하나만 남긴다 */
      var guideOnce = document.getElementById('game-guide');
      if (guideOnce) { guideOnce.innerHTML = ''; guideOnce.className = 'game-guide one-line rs-guide-off'; }

      var $ = function (id) { return root.querySelector('#' + id); };
      var canvas = $('rs-canvas');
      ctx = canvas.getContext('2d');
      var overlay = $('rs-overlay');
      var ovTitle = $('rs-ovtitle');
      var ovSub = $('rs-ovsub');
      var ovBig = $('rs-ovbig');
      var ovNew = $('rs-newrec');
      var btnPrimary = $('rs-primary');
      var btnSecondary = $('rs-secondary');
      var bannerEl = $('rs-banner');
      var hudStageEl = $('rs-hud-stage');
      var hudPebblesEl = $('rs-hud-pebbles');
      var hudMovesLblEl = $('rs-hud-moves-lbl');
      var hudMovesEl = $('rs-hud-moves');

      var state = null;
      var T = 0, lastTs = 0, rafId = 0, destroyed = false, accum = 0;
      var bannerT = 0, bannerDur = 0;
      var storedBest = Number(Arcade.storage.get(BEST_KEY, 0)) || 0;
      var dpr = 1;
      var drag = null;

      var ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
      function listen(el, type, fn, opts) {
        if (!el) return;
        if (ac) el.addEventListener(type, fn, Object.assign({}, opts, { signal: ac.signal }));
        else el.addEventListener(type, fn, opts);
      }

      function updateHud() {
        if (!state) return;
        var st = state.st;
        hudStageEl.textContent = (state.stageIdx + 1) + ' / ' + STAGES.length;
        hudPebblesEl.textContent = Math.max(0, state.pitLeft) + '개';
        if (state.timeLimit) {
          hudMovesLblEl.textContent = '남은 시간';
          var secs = Math.max(0, Math.ceil(state.timeLeft));
          hudMovesEl.textContent = secs + '초';
          hudMovesEl.style.color = secs <= 10 ? '#dc2626' : '';
        } else {
          hudMovesLblEl.textContent = '남은 횟수';
          hudMovesEl.textContent = state.movesLeft + '회';
          hudMovesEl.style.color = state.movesLeft <= 2 ? '#dc2626' : '';
        }
        if (hudMovesEl.parentNode) {
          if ((state.timeLimit && state.timeLeft <= 10) || (!state.timeLimit && state.movesLeft <= 2)) hudMovesEl.parentNode.classList.add('hot');
          else hudMovesEl.parentNode.classList.remove('hot');
        }
      }

      function showBanner(text, sec, cls) {
        bannerEl.textContent = text;
        bannerEl.className = 'rs-banner show' + (cls ? ' ' + cls : '');
        bannerT = 0; bannerDur = sec || 2;
      }
      function hideBanner() { bannerEl.className = 'rs-banner'; bannerDur = 0; }

      function showOverlay(kind) {
        if (!state) return;
        var allClear = kind === 'clear' && state.stageIdx === STAGES.length - 1;
        overlay.classList.add('show');
        ovNew.hidden = !state.newRecord;
        if (kind === 'clear') {
          ovTitle.textContent = allClear ? 'ALL CLEAR!' : 'STAGE CLEAR!';
          ovSub.textContent = allClear
            ? '열 개의 수로를 모두 빠져나갔어요! 공주가 무사히 탈출했습니다 💖'
            : (state.stageIdx + 1) + '단계 · ' + (state.boss ? state.boss.name + ' 격파! · ' : '') + '자갈 ' + state.goal + '개가 모두 빠져나가 출구가 열렸어요!';
          ovBig.textContent = state.boss ? '보스 격파! 공주 탈출 성공! 👸' : '공주 탈출 성공! 👸';
          btnPrimary.textContent = allClear ? '1단계부터 다시' : '다음 스테이지 →';
          btnSecondary.textContent = '다시 하기';
          btnSecondary.hidden = false;
        } else {
          ovTitle.textContent = 'GAME OVER';
          ovSub.textContent = (state.st.caught || (state.st.chaserName + '에게 공주가 잡혔어요!')) + ' · 남은 자갈 ' + Math.max(0, state.goal - state.drained) + '개';
          ovBig.textContent = '도전 ' + (state.stageIdx + 1) + '단계';
          btnPrimary.textContent = '다시 도전';
          btnSecondary.textContent = '1단계부터';
          btnSecondary.hidden = state.stageIdx === 0;
        }
      }
      function hideOverlay() { overlay.classList.remove('show'); }

      /* ── 파티클 ───────────────────────────────── */
      function addShard(x, y, col, s) {
        s.fx.push({ type: 'shard', x: x, y: y, vx: rand(-150, 150), vy: rand(-270, -70), life: 0, max: rand(0.42, 0.78), col: col, size: rand(5, 9), rot: rand(0, TAU), vr: rand(-9, 9), grav: 950 });
      }
      function addSpark(x, y, col, s) {
        s.fx.push({ type: 'dot', x: x, y: y, vx: rand(-90, 90), vy: rand(-170, -30), life: 0, max: rand(0.28, 0.52), col: col, size: rand(2, 3.6), grav: 320 });
      }
      function addRing(x, y, col, size, s) {
        s.fx.push({ type: 'ring', x: x, y: y, life: 0, max: 0.4, col: col, size: size });
      }
      function addText(x, y, text, col, size, s, dur) {
        var half = (String(text).length * size * 0.62) / 2 + 6;
        x = clamp(x, Math.min(half, W / 2), Math.max(W - half, W / 2));
        s.fx.push({ type: 'text', x: x, y: clamp(y, 24, H - 24), life: 0, max: dur || 0.95, text: text, col: col, size: size, vy: -46 });
      }
      function addConfetti(s, n) {
        var cols = ['#ffd23f', '#ff7aa8', '#6fd0ff', '#8fe08a', '#c59bff', '#ffa25c'];
        for (var i = 0; i < n; i++) {
          s.fx.push({ type: 'confetti', x: rand(20, W - 20), y: rand(-60, 120), vx: rand(-40, 40), vy: rand(80, 230), life: 0, max: rand(1.3, 2.3), col: pick(cols), size: rand(6, 11), rot: rand(0, TAU), vr: rand(-6, 6), grav: 110 });
        }
      }
      function updateFx(s, dt) {
        var list = s.fx;
        for (var i = list.length - 1; i >= 0; i--) {
          var f = list[i];
          f.life += dt;
          if (f.life >= f.max) { list.splice(i, 1); continue; }
          if (f.type === 'shard' || f.type === 'dot' || f.type === 'confetti') {
            f.vy += (f.grav || 600) * dt;
            f.x += f.vx * dt; f.y += f.vy * dt;
            if (f.vr) f.rot += f.vr * dt;
          } else if (f.type === 'text' || f.type === 'star') {
            f.y += (f.vy || 0) * dt;
          }
        }
        if (list.length > 420) list.splice(0, list.length - 420);
      }

      /* ── 스테이지 시작 ─────────────────────────── */
      /* ── pr9: 미니 보스전 (3·6·9·10단계) ───────────────
         보스 HP는 블록 제거·얼음 균열·자물쇠 해제·돌 파괴·특수 폭발로 깎인다.
         보스는 일정 시간마다 고유 방해(얼음·자물쇠·돌)를 만들고, HP 0 → 격파! → 자갈이 다 빠지면 스테이지 클리어 */
      function bossAttack(s) {
        var b = s.boss;
        if (!b || b.ko || s.status !== 'playing') return false;
        var g = s.grid, cols = s.st.cols, rows = s.st.rows, gx = s.geom;
        b.attackCount++;
        b.anim = 1;
        b.atkCd = b.atkEvery;
        function countIf(fn) { var n = 0; for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) if (fn(g[r][c])) n++; return n; }
        function addIce(n) {
          var placed = 0, tries = 0, tot = countIf(function (co) { return co && co.t === 'block' && co.ice > 0; });
          while (placed < n && tries++ < 100) {
            var r = 1 + ((Math.random() * (rows - 2)) | 0), c = (Math.random() * cols) | 0, co = g[r][c];
            if (!co || co.t !== 'block' || co.lock || co.c == null) continue;
            if (co.ice >= 2) continue;
            if (co.ice === 0) { if (tot >= 12) continue; tot++; co.ice = 1; }
            else co.ice = 2;
            placed++;
            var cx = gx.BX + c * gx.cell + gx.cell / 2, cy = BY + r * gx.cell + gx.cell / 2;
            addRing(cx, cy, '#9fe8ff', gx.cell * 0.9, s);
            addSpark(cx, cy, '#dff8ff', s);
          }
          return placed;
        }
        function addLock(n) {
          var placed = 0, tries = 0, tot = countIf(function (co) { return co && co.lock; });
          while (placed < n && tries++ < 100) {
            var r = 1 + ((Math.random() * (rows - 2)) | 0), c = (Math.random() * cols) | 0, co = g[r][c];
            if (!co || co.t !== 'block' || co.lock || co.c == null || co.ice > 0) continue;
            if (tot >= 9) continue;
            co.lock = true; tot++; placed++;
            var cx = gx.BX + c * gx.cell + gx.cell / 2, cy = BY + r * gx.cell + gx.cell / 2;
            addRing(cx, cy, '#ffd35c', gx.cell * 0.9, s);
            addSpark(cx, cy, '#fff0b0', s);
          }
          return placed;
        }
        function addStone(n) {
          var placed = 0, tries = 0, tot = countIf(function (co) { return co && co.t === 'stone'; });
          while (placed < n && tries++ < 120) {
            var r = 1 + ((Math.random() * (rows - 2)) | 0), c = (Math.random() * cols) | 0, co = g[r][c];
            if (!co || co.t !== 'block' || co.lock || co.c == null || co.ice > 0) continue;
            if (tot >= 8) continue;
            g[r][c] = { t: 'stone', c: null, born: 0 }; tot++; placed++;
            var cx = gx.BX + c * gx.cell + gx.cell / 2, cy = BY + r * gx.cell + gx.cell / 2;
            addRing(cx, cy, '#dfe6f0', gx.cell * 0.95, s);
            for (var k = 0; k < 4; k++) addSpark(cx, cy, '#cfd7e3', s);
          }
          return placed;
        }
        var label = '', done = 0, pat = b.pattern, n = b.attackCount;
        if (pat === 'ice') {
          done = addIce(n % 2 ? 2 : 1); label = '얼음 공격!';
        } else if (pat === 'lockstone') {
          if (n % 2) { done = addLock(1); label = '자물쇠!'; } else { done = addStone(1); label = '돌 투하!'; }
        } else if (pat === 'mixed') {
          if (n % 3 === 0) { done = addIce(1) + addLock(1); label = '얼음 + 자물쇠!'; }
          else if (n % 3 === 1) { done = addStone(1); label = '돌 투하!'; }
          else { done = addLock(2); label = '이중 자물쇠!'; }
        } else {
          /* dragon: 종합전 — 얼음·자물쇠·돌을 돌아가며 + 위협 게이지를 살짝 밀어 올린다 */
          if (n % 3 === 0) { done = addIce(2); label = '냉기 브레스!'; }
          else if (n % 3 === 1) { done = addLock(2); label = '쇠사슬!'; }
          else { done = addStone(1) + addIce(1); label = '화염 + 돌!'; }
          if (!s.timeLimit && !s.surge) s.threat = Math.min(0.98, s.threat + 0.025);
        }
        if (done > 0) {
          addText(W / 2, BY + 24, label, '#ffb09a', 15, s);
          SND.play('alert');
          return true;
        }
        return false;
      }

      function damageBoss(s, dmg) {
        var b = s.boss;
        if (!b || b.ko || !(dmg > 0)) return;
        b.hp = Math.max(0, b.hp - dmg);
        b.hitFlash = 1;
        s.totalDamage += dmg;
        if (b.hp <= 0) {
          b.ko = true; b.koT = 0;
          s.shake = Math.min(1, s.shake + 0.6);
          showBanner(b.name + ' 격파!', 1.9, 'clear');
          SND.play('boom');
          addRing(W / 2, 28, '#ffe27a', 180, s);
          for (var i = 0; i < 24; i++) {
            s.fx.push({ type: 'shard', x: rand(30, 400), y: rand(14, 46), vx: rand(-190, 190), vy: rand(-230, 60), life: 0, max: rand(0.5, 0.95), col: pick(['#ffd23f', '#ff7a6a', '#fff2a0', '#ffb347']), size: rand(5, 10), rot: rand(0, TAU), vr: rand(-9, 9), grav: 520 });
          }
        }
      }

      /* ── 스테이지 시작 ─────────────────────────── */
      function startStage(idx) {
        idx = clamp(idx, 0, STAGES.length - 1);
        var st = STAGES[idx];
        var geom = buildGeom(st);
        var grid = makeBoard(st.cols, st.rows, st.colors, st.seed);
        placeObstacles(grid, st, st.seed);
        var pile = makePile(st, geom);
        var total = pile.count;
        var s = {
          stageIdx: idx, st: st, geom: geom, grid: grid, pile: pile, pour: [],
          status: 'playing', phase: 'idle', sel: null, anim: null, drag: null,
          chain: 0, shuffleCount: 0, badSwaps: 0, lastMove: null, popBombAt: null, popBombColor: 0,
          popHit: null, specialAt: null, lastHit: null,
          idleT: 0, hint: null, hintRefresh: 0,
          movesLeft: st.moves || 0, movesMax: st.moves || 0,
          timeLimit: st.timeLimit || 0, timeLeft: st.timeLimit || 0,
          elapsed: 0, timeToReach: st.timeLimit ? 0 : (st.timeToReach || ((st.moves || 0) * 5 + 25)),
          threat: 0, alarmT: 0,
          goal: total, drained: 0, poured: 0, pitLeft: total, pourPending: 0, pourGlowT: 0, exited: 0,
          pileTopShown: PIT_TOP, pileTargetY: PIT_TOP, stepT: 0,
          princessX: PRINCESS_X, princessY: PIT_TOP,
          chuteCol: Math.floor(st.cols / 2),
          chaserTarget: 0, chaserShown: 0, chaserHop: 0, chaserStepAcc: 0,
          surge: false, surgeT: 0, drainGlowT: 0,
          doorOpen: 0, winT: 0, caughtT: 0, confettiDone: false,
          shake: 0, fx: [], combo: 0, comboT: 0, comboBest: 0, reversals: 0, reversalTotal: 0, fever: 0, sfxCd: 0, hudT: 0,
          totalDamage: 0,
          boss: st.boss ? { name: st.boss.name, kind: st.boss.kind, hp: st.boss.hp, maxHp: st.boss.hp, ko: false, koT: 0, hitFlash: 0, anim: 0, attackCount: 0, atkCd: st.boss.atkEvery, atkEvery: st.boss.atkEvery, pattern: st.boss.pattern } : null,
          best: storedBest, newRecord: false
        };
        state = s;
        accum = 0;
        drag = null;
        hideOverlay();
        hideBanner();
        updateHud();
        showBanner((idx + 1) + '단계 · ' + st.hint, 2.4, '');
      }
      /* ── 매치-3: 직선 판정 · 교환 · 제거 · 낙하 · 보충 · 셔플 ── */

      function cellCx(r, c) { var g = state.geom; return g.BX + c * g.cell + g.cell / 2; }
      function cellCy(r) { var g = state.geom; return BY + r * g.cell + g.cell / 2; }

      function swapGrid(s, a, b) {
        var g = s.grid;
        var t = g[a[0]][a[1]];
        g[a[0]][a[1]] = g[b[0]][b[1]];
        g[b[0]][b[1]] = t;
      }

      /* pr9: 콤보 — 연속 매치·특수 폭발이 이어지면 콤보 +1, x3부터 '위협 역전'(게이지 되밀기 + 피버 연출) */
      function bumpCombo(s) {
        if (s.comboT > 0) s.combo++; else s.combo = 1;
        s.comboT = COMBO_WINDOW;
        if (s.combo > s.comboBest) s.comboBest = s.combo;
        if (s.combo >= 2) {
          addText(W / 2, BY + 20, '콤보 ×' + s.combo + '!', '#ffe27a', 17, s);
          SND.play('combo');
        }
        if (s.combo >= 3) {
          /* 위협 역전: (combo-2)배만큼 게이지를 뒤로 민다 — 제한 시간 스테이지는 시간을 돌려받는다 */
          var gain = Math.min(COMBO_REV_MAX, COMBO_REV * (s.combo - 2));
          if (s.timeLimit) {
            var addT = Math.min(Math.max(0, s.timeLimit - s.timeLeft), 2.0 * (s.combo - 2));
            s.timeLeft += addT;
            s.threat = clamp(1 - s.timeLeft / s.timeLimit, 0, 1);
            s.reversalTotal += addT / s.timeLimit;
          } else {
            var before = s.threat;
            s.threat = Math.max(0, s.threat - gain);
            s.reversalTotal += before - s.threat;
          }
          s.reversals++;
          s.fever = 1.7;
          s.shake = Math.min(1, s.shake + 0.30);
          addText(W / 2, BY + 48, 'COMBO ×' + s.combo + '!', s.combo >= 5 ? '#ff8a4a' : '#ffb23f', 25, s, 1.3);
          addText(W / 2, BY + 74, '위협 역전!', '#8fe8ff', 14, s, 1.3);
          addRing(W / 2, BY + 48, '#ffe27a', s.geom.BW * 0.42, s);
          SND.play('pickup');
        }
      }

      function consumeMove() {
        if (!state || state.status !== 'playing') return;
        if (state.timeLimit) return;
        state.movesLeft = Math.max(0, state.movesLeft - 1);
        if (state.movesLeft <= 0 && !state.surge) {
          state.surge = true; state.surgeT = 0;
          showBanner('마지막 기회!', 1.4, 'bad');
          SND.play('alert');
        }
        updateHud();
      }

      function trySwap(r1, c1, r2, c2) {
        if (!state || state.status !== 'playing' || state.phase !== 'idle') return false;
        state.idleT = 0; state.hint = null;
        var st = state.st;
        if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return false;
        if (r1 < 0 || r2 < 0 || c1 < 0 || c2 < 0 || r1 >= st.rows || r2 >= st.rows || c1 >= st.cols || c2 >= st.cols) return false;
        var a = state.grid[r1][c1], b = state.grid[r2][c2];
        if (!a || !b) return false;
        if (a.t === 'peb' || b.t === 'peb') return false;               // 자갈 칸은 못 옮긴다
        if (a.lock || b.lock) {                                         // 자물쇠: 스왑 불가
          var lr = a.lock ? r1 : r2, lc = a.lock ? c1 : c2;
          addText(cellCx(lr, lc), cellCy(lr) - st.cell * 0.5, '잠김!', '#ffe27a', 12, state);
          SND.play('swapbad');
          return false;
        }
        if (a.t === 'stone' || b.t === 'stone') {                       // 돌: 스왑 불가
          var sr = a.t === 'stone' ? r1 : r2, sc = a.t === 'stone' ? c1 : c2;
          addText(cellCx(sr, sc), cellCy(sr) - st.cell * 0.5, '돌!', '#e6ecf5', 12, state);
          SND.play('swapbad');
          return false;
        }
        var aRain = a.t === 'rainbow', bRain = b.t === 'rainbow';
        if (!aRain && a.c == null) return false;
        if (!bRain && b.c == null) return false;
        state.sel = null;
        state.phase = 'swapping';
        state.anim = { kind: 'swap', t: 0, dur: ANIM_SWAP, a: [r1, c1], b: [r2, c2], back: false };
        if (aRain) state.anim.rainbowFrom = [r1, c1];
        else if (bRain) state.anim.rainbowFrom = [r2, c2];
        SND.play('ui');
        return true;
      }
      function advanceAnim(s, dt) {
        var an = s.anim;
        if (!an) return;
        an.t += dt;
        if (an.t < an.dur) return;
        s.anim = null;
        if (an.kind === 'swap') onSwapDone(s, an);
        else if (an.kind === 'pop') onPopDone(s, an);
        else if (an.kind === 'fall') onFallDone(s, an);
        else if (an.kind === 'shuffle') onShuffleDone(s, an);
      }

      function onSwapDone(s, an) {
        var cols = s.st.cols, rows = s.st.rows;
        swapGrid(s, an.a, an.b);
        if (an.back) {
          /* 되돌아오기 완료: 되돌아가는 애니 동안 뒤집혀 있던 그리드를 한 번 더 바꿔 원래 배치로 */
          s.phase = 'idle';
          return;
        }
        /* pr9: 무지개 구슬 교환 — 줄 매치 없이도 이웃 보석의 색을 전부 지운다 */
        if (an.rainbowFrom) {
          var rf = an.rainbowFrom;
          var o = (rf[0] === an.a[0] && rf[1] === an.a[1]) ? an.b : an.a;    // 스왑 후 무지개가 놓인 칸
          var gem = s.grid[rf[0]][rf[1]];                                   // 무지개 자리로 옮겨진 보석
          var rc = s.grid[o[0]][o[1]];
          if (rc && rc.t === 'rainbow') {
            var hitR = newHit();
            hitR.clear[o[0] * cols + o[1]] = 1; hitR.damage += DMG_RAINBOW;
            if (gem && gem.t === 'rainbow') {
              /* 무지개 + 무지개: 보드 위 모든 색 보석을 지운다 */
              for (var rr0 = 0; rr0 < rows; rr0++) for (var cc0 = 0; cc0 < cols; cc0++) {
                var q0 = s.grid[rr0][cc0];
                if (q0 && q0.t !== 'peb' && q0.t !== 'rainbow') hitCell(s, hitR, rr0, cc0, 'blast', null);
              }
              addText(W / 2, BY + 22, '무지개 폭발!!', '#fff3b0', 22, s);
            } else if (gem && gem.c != null) {
              hitR.rainbowColor = gem.c;
              for (var r3 = 0; r3 < rows; r3++) for (var c3 = 0; c3 < cols; c3++) {
                var q3 = s.grid[r3][c3];
                if (q3 && q3.c === gem.c && q3.t !== 'peb') hitCell(s, hitR, r3, c3, 'blast', null);
              }
              if (BLOCK_COLORS[gem.c]) addText(W / 2, BY + 22, '무지개!', '#fff3b0', 19, s);
            }
            runDetonations(s, hitR);
            s.lastMove = { type: 'rainbow', valid: true, from: an.a.slice(), to: an.b.slice(), removed: 0, cascades: 0, bomb: true };
            consumeMove();
            bumpCombo(s);
            s.chain = 0;
            beginPop(s, hitR, null, 'rainbow');
            return;
          }
        }
        var m = scanLines(s.grid, cols, rows);
        if (!m.keys.length) {
          /* 3개 이상 직선이 안 되면 부드럽게 제자리로 되돌린다 (이동 횟수 차감 없음) */
          s.badSwaps++;
          s.phase = 'swapping';
          s.anim = { kind: 'swap', t: 0, dur: ANIM_SWAP * 0.95, a: an.a, b: an.b, back: true };
          s.shake = Math.min(1, s.shake + 0.16);
          SND.play('swapbad');
          addText(cellCx(0, an.b[1]), cellCy(an.b[0]) - s.geom.cell * 0.5, '3개 이상!', '#fff0c0', 13, s);
          s.lastMove = { type: 'swap', valid: false, from: an.a.slice(), to: an.b.slice(), removed: 0, cascades: 0, bomb: false };
          return;
        }
        s.lastMove = { type: 'swap', valid: true, from: an.a.slice(), to: an.b.slice(), removed: 0, cascades: 0, bomb: false };
        consumeMove();
        s.chain = 0;
        resolveBoard(s, an.b);
      }

      /* ── pr9: 타격 집합(hit) — 매치·특수 폭발이 무엇을 깨는지 한 번에 계산한다 ──
         hit.clear  : 사라질 칸(일반·특수·얼음이 다 깨진 칸)
         hit.ice    : 얼음이 한 겹 깨지고 블록은 남는 칸
         hit.unlock : 자물쇠가 풀리고 보석은 남는 칸
         hit.stone  : 돌이 부서지는 칸(특수 폭발만)
         hit.damage : 보스에게 줄 피해 누적 / hit.sigs : 폭발 연출 목록 / hit.q : 연쇄 폭발 대기 특수 */
      function newHit() { return { clear: {}, ice: {}, unlock: {}, stone: {}, damage: 0, detonated: {}, q: [], sigs: [], rainbowColor: -1 }; }

      function enqueueSpecial(s, hit, r, c) {
        var key = r * s.st.cols + c;
        if (hit.detonated[key]) return;
        hit.detonated[key] = 1;
        hit.q.push([r, c]);
      }

      function clearCell(s, hit, r, c) {
        var cols = s.st.cols, key = r * cols + c;
        var co = s.grid[r][c];
        if (!co || co.t === 'peb' || co.t === 'stone' || co.lock || co.ice > 0) return;
        if (hit.clear[key]) return;
        hit.clear[key] = 1; hit.damage += DMG_BLOCK;
        if (co.t === 'bomb' || co.t === 'rocket') enqueueSpecial(s, hit, r, c);
      }

      /* cause: 'match'(매치 줄 안) | 'adj'(매치 줄 옆) | 'blast'(특수 폭발) — causeColor: 그 매치의 색 */
      function hitCell(s, hit, r, c, cause, causeColor) {
        var g = s.grid, cols = s.st.cols, rows = s.st.rows;
        if (r < 0 || r >= rows || c < 0 || c >= cols) return;
        var key = r * cols + c;
        var co = g[r][c];
        if (!co || co.t === 'peb') return;
        if (co.t === 'stone') {
          if (cause !== 'blast') return;                       // 돌: 특수 폭발로만 부서진다
          if (!hit.stone[key]) { hit.stone[key] = 1; hit.damage += DMG_STONE; }
          return;
        }
        if (co.lock) {
          if (cause === 'blast' || causeColor === co.c) {      // 자물쇠: 폭발, 또는 자기 색 3매치로 해제(보석 유지)
            if (!hit.unlock[key]) { hit.unlock[key] = 1; hit.damage += DMG_LOCK; }
          }
          return;
        }
        if (co.ice > 0) {
          if (hit.clear[key] || hit.ice[key]) return;          // 한 단계에 얼음은 한 겹만
          hit.damage += DMG_ICE;
          if (co.ice <= 1) {                                   // 마지막 겹 → 얼음 깨짐 + 블록도 사라짐
            hit.clear[key] = 1; hit.damage += DMG_BLOCK;
          } else hit.ice[key] = 1;
          return;
        }
        if (cause === 'adj') return;                           // 인접 타격은 얼음·자물쇠에만 영향 (일반 블록·특수는 건드리지 않는다)
        clearCell(s, hit, r, c);
      }

      /* 연쇄 폭발: hit.q 에 담긴 특수(폭탄 3×3 / 로켓 줄·열 전체 관통)를 차례로 터뜨린다 */
      function runDetonations(s, hit) {
        var g = s.grid, cols = s.st.cols, rows = s.st.rows, guard = 0;
        while (hit.q.length && guard++ < 240) {
          var p = hit.q.shift(), kr = p[0], kc = p[1];
          var co = g[kr][kc];
          if (!co) continue;
          hit.damage += DMG_SPECIAL;
          if (co.t === 'bomb') {
            hit.sigs.push({ kind: 'bomb', r: kr, c: kc });
            for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) {
              if (!dr && !dc) continue;
              hitCell(s, hit, kr + dr, kc + dc, 'blast', null);
            }
          } else if (co.t === 'rocket') {
            hit.sigs.push({ kind: 'rocket', r: kr, c: kc, dir: co.dir === 'v' ? 'v' : 'h' });
            if (co.dir === 'v') { for (var r = 0; r < rows; r++) { if (r !== kr) hitCell(s, hit, r, kc, 'blast', null); } }
            else { for (var c = 0; c < cols; c++) { if (c !== kc) hitCell(s, hit, kr, c, 'blast', null); } }
          }
        }
      }

      function applyHitFx(s, hit, cause) {
        var gx = s.geom, cols = s.st.cols;
        for (var i = 0; i < hit.sigs.length; i++) {
          var sg = hit.sigs[i];
          var cx = gx.BX + sg.c * gx.cell + gx.cell / 2, cy = BY + sg.r * gx.cell + gx.cell / 2;
          if (sg.kind === 'bomb') {
            addRing(cx, cy, '#ffb03a', gx.cell * 2.2, s);
            addRing(cx, cy, '#fff0a0', gx.cell * 1.1, s);
            addText(cx, clamp(cy - gx.cell * 0.5, BY + 14, H - 30), '펑!', '#ffd95c', 19, s);
            for (var k = 0; k < 8; k++) addSpark(cx + rand(-gx.cell * 0.28, gx.cell * 0.28), cy + rand(-gx.cell * 0.28, gx.cell * 0.28), k % 2 ? '#ffd23f' : '#ff9d3c', s);
            s.shake = Math.min(1, s.shake + 0.42);
            SND.play('boom');
          } else if (sg.kind === 'rocket') {
            if (sg.dir === 'v') {
              s.fx.push({ type: 'beam', x1: cx, y1: BY, x2: cx, y2: BY + gx.BH, life: 0, max: 0.42, col: '#ffe9a0', w: gx.cell * 0.62 });
              addText(clamp(cx, 44, W - 44), BY + 20, '슈웅!', '#fff0b0', 17, s);
            } else {
              s.fx.push({ type: 'beam', x1: gx.BX, y1: cy, x2: gx.BX + gx.BW, y2: cy, life: 0, max: 0.42, col: '#ffe9a0', w: gx.cell * 0.62 });
              addText(clamp(cx, 44, W - 44), clamp(cy - gx.cell * 0.5, BY + 16, H - 30), '슈웅!', '#fff0b0', 17, s);
            }
            for (var k2 = 0; k2 < 7; k2++) addSpark(cx + rand(-gx.cell * 0.3, gx.cell * 0.3), cy + rand(-gx.cell * 0.3, gx.cell * 0.3), '#fff3c0', s);
            s.shake = Math.min(1, s.shake + 0.32);
            SND.play('boost');
          }
        }
        if (cause === 'rainbow' || hit.rainbowColor >= 0) {
          if (hit.rainbowColor >= 0 && BLOCK_COLORS[hit.rainbowColor]) {
            var rcol = BLOCK_COLORS[hit.rainbowColor];
            addRing(W / 2, BY + s.geom.BH / 2, rcol.base, s.geom.BW * 0.55, s);
            s.shake = Math.min(1, s.shake + 0.36);
            for (var q = 0; q < 16; q++) addSpark(rand(gx.BX, gx.BX + gx.BW), rand(BY, BY + gx.BH), q % 2 ? rcol.shard : '#ffffff', s);
          }
          SND.play('combo');
        } else if (!hit.sigs.length) {
          SND.play(s.chain >= 2 ? 'combo' : 'match');
        }
        /* 얼음·자물쇠·돌 타격은 작은 반짝임으로 즉시 예고 */
        for (var k3 in hit.unlock) addSpark(gx.BX + (Number(k3) % cols) * gx.cell + gx.cell / 2, BY + Math.floor(Number(k3) / cols) * gx.cell + gx.cell / 2, '#ffe27a', s);
        for (var k4 in hit.stone) addRing(gx.BX + (Number(k4) % cols) * gx.cell + gx.cell / 2, BY + Math.floor(Number(k4) / cols) * gx.cell + gx.cell / 2, '#dfe6f0', gx.cell * 0.8, s);
      }

      function beginPop(s, hit, specialAt, cause) {
        var keys = [], k;
        for (k in hit.clear) keys.push(Number(k));
        for (k in hit.stone) keys.push(Number(k));
        s.popHit = hit;
        s.specialAt = specialAt;
        var lh = { cleared: 0, iceCracked: 0, unlocked: 0, stones: 0, damage: Math.round(hit.damage * 10) / 10, specials: hit.sigs.length, rainbowColor: hit.rainbowColor };
        for (k in hit.clear) lh.cleared++;
        for (k in hit.ice) lh.iceCracked++;
        for (k in hit.unlock) lh.unlocked++;
        for (k in hit.stone) lh.stones++;
        s.lastHit = lh;
        s.phase = 'popping';
        s.anim = { kind: 'pop', t: 0, dur: ANIM_POP * ((hit.sigs.length || cause === 'rainbow') ? 1.12 : 1), keys: keys, cause: cause };
        applyHitFx(s, hit, cause);
      }

      /* 보드에서 직선 매치를 찾아 제거 애니메이션 시작 (없으면 턴 종료)
         · 5개 직선 → 무지개 구슬 / L·T 교차 → 포탄 폭탄(3×3) / 4개 직선 → 로켓(그 줄·열 관통) */
      function resolveBoard(s, swapCell) {
        var cols = s.st.cols, rows = s.st.rows, g = s.grid;
        var m = scanLines(g, cols, rows);
        if (!m.keys.length) { endTurn(s); return; }
        s.chain++;
        bumpCombo(s);
        var i, k, key;
        var hm = {}, vm = {}, best5 = null, best4 = null, crossKey = -1;
        for (i = 0; i < m.runs.length; i++) {
          var rn = m.runs[i];
          if (rn.len >= 5 && (!best5 || rn.len > best5.len)) best5 = rn;
          if (rn.len === 4 && !best4) best4 = rn;
          for (k = 0; k < rn.cells.length; k++) {
            key = rn.cells[k][0] * cols + rn.cells[k][1];
            if (rn.dir === 'h') hm[key] = rn.c; else vm[key] = rn.c;
          }
        }
        for (var kk in hm) if (vm[kk] !== undefined && hm[kk] === vm[kk]) { crossKey = Number(kk); break; }
        /* 매치 타격: 줄 안 + 바로 옆 칸(얼음 균열 · 같은 색 자물쇠 해제) */
        var hit = newHit();
        for (i = 0; i < m.runs.length; i++) {
          var rn2 = m.runs[i];
          for (k = 0; k < rn2.cells.length; k++) {
            var rr = rn2.cells[k][0], cc = rn2.cells[k][1];
            hitCell(s, hit, rr, cc, 'match', rn2.c);
            hitCell(s, hit, rr - 1, cc, 'adj', rn2.c); hitCell(s, hit, rr + 1, cc, 'adj', rn2.c);
            hitCell(s, hit, rr, cc - 1, 'adj', rn2.c); hitCell(s, hit, rr, cc + 1, 'adj', rn2.c);
          }
        }
        runDetonations(s, hit);

        /* 새 특수 블록 결정: 5 → 무지개, L/T → 폭탄, 4 → 로켓 */
        var specialAt = null;
        if (best5 || crossKey >= 0 || best4) {
          var want = best5 ? { t: 'rainbow', c: null, dir: null } : (crossKey >= 0 ? { t: 'bomb', c: hm[crossKey], dir: null } : { t: 'rocket', c: best4.c, dir: best4.dir });
          function eligible(rc) {
            if (!rc) return false;
            var co0 = g[rc[0]][rc[1]];
            var k0 = rc[0] * cols + rc[1];
            return !!(co0 && co0.t === 'block' && !co0.lock && !(co0.ice > 0) && m.marks[k0]);
          }
          var pickPos = null;
          if (eligible(swapCell)) pickPos = swapCell;
          if (!pickPos && best5) { var mid5 = best5.cells[(best5.cells.length / 2) | 0]; if (eligible(mid5)) pickPos = mid5; }
          if (!pickPos && crossKey >= 0) { var cr = Math.floor(crossKey / cols), ccl = crossKey % cols; if (eligible([cr, ccl])) pickPos = [cr, ccl]; }
          if (!pickPos && best4) { var mid4 = best4.cells[(best4.cells.length / 2) | 0]; if (eligible(mid4)) pickPos = mid4; }
          for (i = 0; i < m.keys.length && !pickPos; i++) {
            var kx = m.keys[i], rcx = [Math.floor(kx / cols), kx % cols];
            if (eligible(rcx)) pickPos = rcx;
          }
          if (pickPos) {
            specialAt = { r: pickPos[0], col: pickPos[1], t: want.t, color: want.c, dir: want.dir };
            hit.clear[pickPos[0] * cols + pickPos[1]] = 1;     // 이 칸은 터진 뒤 특수 블록으로 다시 놓인다
          }
        }
        beginPop(s, hit, specialAt, 'match');
      }
      function pebSlot(r, c, k, gx) {
        var col = k % 3, row = (k / 3) | 0;
        return [gx.BX + c * gx.cell + (1 + 2 * col) * gx.cell / 6, BY + r * gx.cell + (1 + 2 * row) * gx.cell / 6];
      }
      /* 돌무더기 윗면이 한 계단 내려앉을 때: 먼지가 풀썩 + 공주가 휘청 내려오는 연출 시작 */
      function onPileStep(s, oldTop, newTop) {
        s.stepT = STEP_T;
        var i, n = 12;
        for (i = 0; i < n; i++) {
          var x = 30 + (i + 0.5) * (W - 60) / n + rand(-7, 7);
          s.fx.push({ type: 'dot', x: x, y: newTop + rand(0, 3), vx: rand(-22, 22), vy: rand(-46, -8), life: 0, max: rand(0.3, 0.55), col: i % 2 ? '#efe7d6' : '#d6cdb9', size: rand(2.2, 4.2), grav: 150 });
        }
        for (i = 0; i < 6; i++) {
          s.fx.push({ type: 'dot', x: PRINCESS_X + rand(-18, 18), y: newTop + rand(-1, 3), vx: rand(-34, 34), vy: rand(-52, -12), life: 0, max: rand(0.32, 0.5), col: '#fff6e2', size: rand(2.4, 4), grav: 170 });
        }
        if (s.sfxCd <= 0) { SND.play('swapbad'); s.sfxCd = 0.08; }
      }
      /* 블록이 사라진 빈 칸마다 다리 밑 돌무더기 윗면에서 자갈을 쪼르르 흘려보내 채운다 (새 블록 리필 없음) */
      /* 블록이 사라진 빈 칸마다 다리 밑 돌무더기 윗면에서 자갈을 쪼르르 흘려보내 채운다 (새 블록 리필 없음).
         pr9: 돌이 칼럼을 가로막아 생기는 '중간 빈 칸'도 자갈이 직접 날아가 채운다 */
      function fillFromPit(s) {
        var g = s.grid, gx = s.geom, cols = s.st.cols, rows = s.st.rows;
        var r0 = gx.cell / 6, any = false;
        var oldTarget = s.pileTargetY;
        for (var c = 0; c < cols; c++) {
          for (var rr = 0; rr < rows; rr++) {
            if (g[rr][c] != null) continue;
            if (s.pitLeft <= 0) break;
            var cx = gx.BX + c * gx.cell + gx.cell / 2;
            var n = Math.min(PEB_PER_CELL, s.pitLeft);
            var cc = { t: 'peb', c: null, n: 0, tones: [], landed: 0, ready: false, born: 0, ts: (c * 7 + rr * 3) % 5 };
            for (var k = 0; k < n; k++) {
              var sl = pebSlot(rr, c, k, gx);
              var tone = (Math.random() * 5) | 0;
              var sx = clamp(cx + rand(-gx.cell * 0.32, gx.cell * 0.32), CX0 + r0 + 6, CX1 - r0 - 6);
              var sy = Math.max(PIT_TOP + r0, s.pileTopShown + r0 + rand(0, 5));
              s.pour.push({
                x: sx, y: sy, px: sx, py: sy, vx: 0, vy: 26 + rand(0, 50), r: r0, tone: tone, ang: rand(0, TAU),
                tx: sl[0], ty: sl[1], delay: 0.03 + k * 0.028 + rand(0, 0.03), cell: cc
              });
              cc.tones.push(tone);
              s.pitLeft--; s.poured++; s.pourPending++;
            }
            cc.n = cc.tones.length;
            if (cc.n > 0) { g[rr][c] = cc; s.pourGlowT = 0.5; any = true; }
            else break;
          }
        }
        s.drained = s.poured;
        /* 빠져나간 자갈 비율만큼 돌무더기 윗면이 통째로 한 계단 내려온다 */
        s.pileTargetY = PIT_TOP + (PILE_BOTTOM - PIT_TOP) * clamp(s.drained / s.goal, 0, 1);
        if (any && s.pileTargetY > oldTarget + 0.5) onPileStep(s, oldTarget, s.pileTargetY);
        updateHud();
      }

      function popBlockAt(r, c) {
        if (!state) return;
        var co = state.grid[r][c];
        if (!co) return;
        var cx = state.geom.BX + c * state.geom.cell + state.geom.cell / 2;
        var cy = BY + r * state.geom.cell + state.geom.cell / 2;
        if (co.t === 'stone') { for (var ks = 0; ks < 6; ks++) addShard(cx, cy, ks % 2 ? '#b9c2cf' : '#7c8698', state); }
        else if (co.t === 'rainbow') { for (var kr = 0; kr < 6; kr++) addShard(cx, cy, pick(['#ff5f72', '#ffb23f', '#ffe14d', '#45d96a', '#48a7f5', '#9a6cf2']), state); }
        else if (co.t === 'block') { var shc = co.c != null && BLOCK_COLORS[co.c] ? BLOCK_COLORS[co.c].shard : '#ffd95c'; for (var k = 0; k < 4; k++) addShard(cx, cy, co.ice > 0 ? '#bdeeff' : shc, state); }
        else { for (var k2 = 0; k2 < 5; k2++) addShard(cx, cy, '#ffd23f', state); }
        state.grid[r][c] = null;
        SND.play('brick');
      }

      /* pr9: 돌은 제자리에 고정 — 돌 위쪽 블록만 그 위에 쌓인다 */
      function applyGravity(s) {
        var g = s.grid, cols = s.st.cols, rows = s.st.rows, dy = {}, cell = s.st.cell;
        for (var c = 0; c < cols; c++) {
          var write = rows - 1, r;
          for (r = rows - 1; r >= 0; r--) {
            var co = g[r][c];
            if (!co) continue;
            if (co.t === 'stone') { write = r - 1; continue; }
            if (write !== r) {
              g[write][c] = co; g[r][c] = null;
              dy[write * cols + c] = write - r;
              if (co.t === 'peb' && co.pebs && co.pebs.length) {
                for (var k = 0; k < co.pebs.length; k++) co.pebs[k].ty += (write - r) * cell;
              }
            }
            write--;
          }
          /* 새 블록 보충 없음: 빈 칸은 위쪽에 남고, 그 자리로 다리 밑 자갈이 흘러내린다 */
        }
        return dy;
      }

      function onPopDone(s, an) {
        var cols = s.st.cols, g = s.grid, gx = s.geom;
        var hit = s.popHit || newHit();
        var n = 0, i, key, r, c, co;
        for (i = 0; i < an.keys.length; i++) {
          key = an.keys[i]; r = Math.floor(key / cols); c = key % cols;
          co = g[r][c];
          if (!co || co.t === 'peb') continue;
          var cx = gx.BX + c * gx.cell + gx.cell / 2, cy = BY + r * gx.cell + gx.cell / 2;
          if (hit.stone[key] || co.t === 'stone') {
            /* 돌: 회색 파편 + 먼지 */
            for (var ks = 0; ks < 8; ks++) addShard(cx, cy, ks % 2 ? '#b9c2cf' : '#7c8698', s);
            addRing(cx, cy, '#dfe6f0', gx.cell * 1.0, s);
            SND.play('rock');
          } else if (co.t === 'bomb') {
            for (var k2 = 0; k2 < 6; k2++) addShard(cx, cy, '#ffd23f', s);
            addRing(cx, cy, '#ffe27a', gx.cell * 1.3, s);
          } else if (co.t === 'rocket') {
            var rcsh = co.c != null && BLOCK_COLORS[co.c] ? BLOCK_COLORS[co.c].shard : '#ffe27a';
            for (var k3 = 0; k3 < 6; k3++) addShard(cx, cy, rcsh, s);
            addRing(cx, cy, '#fff0a8', gx.cell * 1.1, s);
          } else {
            var scol = co.c != null && BLOCK_COLORS[co.c] ? BLOCK_COLORS[co.c].shard : '#ffd95c';
            for (var k4 = 0; k4 < 5; k4++) addShard(cx, cy, co.ice > 0 ? '#bdeeff' : scol, s);
            if (co.ice > 0) for (var ki = 0; ki < 4; ki++) addSpark(cx, cy, '#e8fbff', s);
          }
          addSpark(cx, cy, '#fffbe6', s);
          g[r][c] = null;
          n++;
        }
        /* 얼음 한 겹 깨짐 (블록은 남는다) */
        for (var kIce in hit.ice) {
          var kiN = Number(kIce), ir = Math.floor(kiN / cols), ic = kiN % cols;
          var ico = g[ir][ic];
          if (ico && ico.ice > 0) {
            ico.ice--;
            var icx = gx.BX + ic * gx.cell + gx.cell / 2, icy = BY + ir * gx.cell + gx.cell / 2;
            for (var q1 = 0; q1 < 5; q1++) addSpark(icx + rand(-gx.cell * 0.3, gx.cell * 0.3), icy + rand(-gx.cell * 0.3, gx.cell * 0.3), '#cdf3ff', s);
            addRing(icx, icy, '#aee6ff', gx.cell * 0.8, s);
            SND.play('brick');
          }
        }
        /* 자물쇠 해제 (보석은 그대로) */
        for (var kLock in hit.unlock) {
          var lkN = Number(kLock), lr = Math.floor(lkN / cols), lc = lkN % cols;
          var lco = g[lr][lc];
          if (lco && lco.lock) {
            lco.lock = false;
            var lcx = gx.BX + lc * gx.cell + gx.cell / 2, lcy = BY + lr * gx.cell + gx.cell / 2;
            addRing(lcx, lcy, '#ffe27a', gx.cell * 0.95, s);
            addText(lcx, lcy - gx.cell * 0.45, '열림!', '#ffe27a', 12, s);
            for (var q2 = 0; q2 < 5; q2++) addSpark(lcx, lcy, '#ffe9a0', s);
            SND.play('pickup');
          }
        }
        if (n) s.shake = Math.min(1, s.shake + 0.08 + Math.min(0.25, n * 0.018));
        var lh0 = s.lastHit || {};
        if (s.lastMove && s.lastMove.valid) {
          s.lastMove.removed += n;
          s.lastMove.unlocked = (s.lastMove.unlocked || 0) + (lh0.unlocked || 0);
          s.lastMove.iceCracked = (s.lastMove.iceCracked || 0) + (lh0.iceCracked || 0);
          s.lastMove.stones = (s.lastMove.stones || 0) + (lh0.stones || 0);
          s.lastMove.specials = (s.lastMove.specials || 0) + (lh0.specials || 0);
          s.lastMove.damage = (s.lastMove.damage || 0) + (hit.damage || 0);
          if (hit.rainbowColor >= 0) s.lastMove.rainbowColor = hit.rainbowColor;
          if (s.chain >= 2) s.lastMove.cascades = Math.max(s.lastMove.cascades, s.chain - 1);
        }
        /* 새 특수 블록 놓기 */
        if (s.specialAt) {
          var sp = s.specialAt, sr = sp.r, sc2 = sp.col;
          var cellObj = { t: sp.t, c: sp.t === 'rainbow' ? null : sp.color, born: 0 };
          if (sp.t === 'rocket') cellObj.dir = sp.dir || 'h';
          g[sr][sc2] = cellObj;
          var bx2 = gx.BX + sc2 * gx.cell + gx.cell / 2, by2 = BY + sr * gx.cell + gx.cell / 2;
          addRing(bx2, by2, sp.t === 'rainbow' ? '#ffd0f0' : '#ffe27a', gx.cell * 1.15, s);
          addText(bx2, by2 - gx.cell * 0.6, sp.t === 'rainbow' ? '무지개!' : (sp.t === 'rocket' ? '로켓!' : '폭탄!'), sp.t === 'rainbow' ? '#fff3b0' : '#ffe27a', 14, s);
          if (s.lastMove) s.lastMove.bomb = true;
          SND.play('pickup');
          s.specialAt = null;
        }
        /* 보스 피해 */
        damageBoss(s, hit.damage);
        s.popHit = null;
        var dy = applyGravity(s);
        fillFromPit(s);
        s.phase = 'falling';
        s.anim = { kind: 'fall', t: 0, dur: ANIM_FALL, dy: dy };
      }

      function onFallDone(s) {
        s.phase = 'idle';
        resolveBoard(s, null);
      }

      function endTurn(s) {
        s.phase = 'idle';
        if (s.pitLeft <= 0) {
          /* 보스전 안전장치: 자갈이 먼저 다 빠졌는데 보스가 살아 있으면 남은 체력을 마무리 타격 */
          if (s.boss && !s.boss.ko) damageBoss(s, s.boss.hp);
          return;                                 // 자갈이 다 빠져나갔다 → 프레임 루프에서 탈출 시작
        }
        /* pr8/pr9: 일반 3매치 0개 + 특수 블록 0개일 때만 자동 재배치(특수 블록은 탭으로 터뜨릴 수 있으니 유지). */
        if (!hasAnyMove(s.grid, s.st.cols, s.st.rows)) startShuffle(s);
      }
      function startShuffle(s) {
        s.phase = 'shuffling';
        s.shuffleCount++;
        showBanner('🔀 움직일 수 있는 블록이 없어요! 블록을 섞습니다…', 1.4, '');
        SND.play('alert');
        s.anim = { kind: 'shuffle', t: 0, dur: ANIM_SHUF };
      }

      /* 2026-12-25: 블록(폭탄 포함, 자갈 칸 제외) 판별 */
      /* 2026-12-26 pr9: 색이 있는 스왑 가능 블록만 재배치 대상(자물쇠·돌·자갈 제외) */
      function isShuffleBlock(co) { return !!co && co.c != null && co.t !== 'peb' && !co.lock; }

      /* 남은 블록이 흩어져(고립·분리) 있는지 — 4-연결 덩어리가 하나로 이어지지 않았거나 가장 큰 덩어리가 3개 미만이면
         자리만 바꿔 색을 섞어도 유효 수가 안 나오기 쉬우므로 중앙 밀집 재배치 대상이다 */
      function shuffleBlocksIsolated(g, cols, rows) {
        var seen = {}, cnt = 0, comps = 0, best = 0, r, c;
        for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) {
          if (!isShuffleBlock(g[r][c]) || seen[r * cols + c]) continue;
          comps++;
          var stack = [[r, c]], size = 0;
          seen[r * cols + c] = 1;
          while (stack.length) {
            var p = stack.pop(); size++; cnt++;
            var dirs = [[p[0] - 1, p[1]], [p[0] + 1, p[1]], [p[0], p[1] - 1], [p[0], p[1] + 1]];
            for (var k = 0; k < 4; k++) {
              var nr = dirs[k][0], nc = dirs[k][1];
              if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
              if (!isShuffleBlock(g[nr][nc]) || seen[nr * cols + nc]) continue;
              seen[nr * cols + nc] = 1;
              stack.push([nr, nc]);
            }
          }
          if (size > best) best = size;
        }
        return cnt >= 3 && (comps > 1 || best < 3);
      }

      /* 색 배치가 '직선 3매치 0 + 인접 스왑 유효 수 1개 이상'인지 */
      function shuffleColorsOk(g, cols, rows) {
        return scanLines(g, cols, rows).keys.length === 0 && hasValidMove(g, cols, rows);
      }

      /* 남은 블록을 보드 가운데·아래쪽 밀집 영역으로 모아(빈 칸 없이 붙여) 색을 재배치 */
      function gatherShuffleBlocks(s, blocks, colors) {
        var g = s.grid, cols = s.st.cols, rows = s.st.rows, r, c, i, attempt;
        var n = blocks.length;
        if (n < 3) return false;
        /* 1) 기존 블록을 모두 걷어낸다 (자갈 칸은 그대로) */
        for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) {
          if (isShuffleBlock(g[r][c])) g[r][c] = null;
        }
        /* 2) 칸마다 자갈 위에 바로 쌓을 수 있는 세로 빈 자리(아래→위)를 구한다 */
        var slots = [];
        var cap = [], colOrder = [];
        for (c = 0; c < cols; c++) {
          var firstOcc = rows;
          for (r = 0; r < rows; r++) { if (g[r][c] != null) { firstOcc = r; break; } }
          /* 자갈이 처음 나오는 칸(firstOcc) 바로 위가 빈 자리 중 맨 아래 — 자갈이 없으면 rows-1(바닥) */
          cap.push(firstOcc - 1);
          colOrder.push(c);
        }
        var mid = (cols - 1) / 2;
        colOrder.sort(function (a, b) { return Math.abs(a - mid) - Math.abs(b - mid) || a - b; });
        /* 3) 가운데 열부터 바닥 쪽에서 위로 차곡차곡 채운다 */
        var totalCap = 0;
        for (i = 0; i < cols; i++) totalCap += cap[i] + 1;
        if (totalCap < n) return false;
        var placed = 0, slotPos = [];
        for (i = 0; i < colOrder.length && placed < n; i++) {
          c = colOrder[i];
          for (r = cap[c]; r >= 0 && placed < n; r--) {
            slots.push([r, c]);
            placed++;
          }
        }
        if (slots.length < n) return false;
        /* 4) 모아 둔 블록 객체를 자리 순서대로 배치 */
        for (i = 0; i < n; i++) {
          var co = blocks[i];
          co.born = 0;
          g[slots[i][0]][slots[i][1]] = co;
        }
        /* 5) 색을 여러 번 섞어 '직선 0 + 유효 수 ≥1'을 만족하는 배치를 찾는다 */
        for (attempt = 0; attempt < 600; attempt++) {
          for (i = 0; i < n; i++) {
            var rb = g[slots[i][0]][slots[i][1]];
            if (rb) rb.c = (Math.random() * colors) | 0;
          }
          if (shuffleColorsOk(g, cols, rows)) return 'gather';
        }
        /* 6) 그래도 안 되면 세로 줄기 모양(가운데 열 바닥부터)에 주기 3 패턴 A,A,B,A,A,B… 로 확정 배치
              — 맨 아래 4칸 A,A,B,A 는 B↔A 스왑 한 번으로 A,A,A(3매치)가 되는 정석 유효 수 */
        var A = 0, B = 1 % Math.max(1, colors);
        for (i = 0; i < n; i++) {
          var cb = g[slots[i][0]][slots[i][1]];
          if (cb) cb.c = (i % 3 === 2) ? B : A;
        }
        if (shuffleColorsOk(g, cols, rows)) return 'gather';
        /* 색 순서를 살짝 비틀어 재시도 (가로 3매치가 우연히 겹치는 경우 대비) */
        for (attempt = 0; attempt < 12; attempt++) {
          A = attempt % colors; B = (A + 1 + ((attempt / colors) | 0)) % colors;
          for (i = 0; i < n; i++) {
            var cb2 = g[slots[i][0]][slots[i][1]];
            if (cb2) cb2.c = (i % 3 === 2) ? B : A;
          }
          if (shuffleColorsOk(g, cols, rows)) return 'gather';
        }
        return false;
      }

      function doShuffle(s) {
        var g = s.grid, cols = s.st.cols, rows = s.st.rows, colors = s.st.colors;
        var cellsArr = [], colorsArr = [], r, c, i, attempt;
        for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) {
          if (isShuffleBlock(g[r][c])) { cellsArr.push(g[r][c]); colorsArr.push(g[r][c].c); }
        }
        var n = cellsArr.length;
        if (n < 3) return false;
        var isolated = shuffleBlocksIsolated(g, cols, rows);
        /* 1) 기존 자리에서 색만 섞기 (흩어져 고립된 상태가 아니면 먼저 시도) */
        if (!isolated) {
          var tryColors = colorsArr.slice();
          for (attempt = 0; attempt < 200; attempt++) {
            for (i = tryColors.length - 1; i > 0; i--) {
              var j = (Math.random() * (i + 1)) | 0;
              var t = tryColors[i]; tryColors[i] = tryColors[j]; tryColors[j] = t;
            }
            for (i = 0; i < n; i++) cellsArr[i].c = tryColors[i];
            if (shuffleColorsOk(g, cols, rows)) return true;
          }
          for (attempt = 0; attempt < 120; attempt++) {
            for (i = 0; i < n; i++) cellsArr[i].c = (Math.random() * colors) | 0;
            if (shuffleColorsOk(g, cols, rows)) return true;
          }
        }
        if (n === 3) return false;   /* 3개는 구조상 '직선 0 + 유효 수'가 불가능(유효 수가 되려면 이미 직선) */
        /* 2) 흩어짐·실패 → 중앙·아래 밀집 영역으로 모아 빈 칸 없이 붙여 재배치 */
        return gatherShuffleBlocks(s, cellsArr, colors) ? 'gather' : false;
      }

      function onShuffleDone(s) {
        var ok = doShuffle(s);
        s.phase = 'idle';
        if (!ok) { startCleanup(s); return; }
        if (ok === 'gather') {
          showBanner('🔀 블록을 가운데로 모아 새로 배치했어요!', 1.6, 'clear');
          addRing(W / 2, BY + s.geom.BH * 0.72, '#ffe27a', s.geom.BW * 0.42, s);
          addText(W / 2, BY + 26, '가운데로 모았어요!', '#ffe27a', 17, s);
          SND.play('pickup');
        } else {
          showBanner('🔀 블록을 섞었어요!', 1.4, 'clear');
          addRing(W / 2, BY + s.geom.BH / 2, '#ffe27a', s.geom.BW * 0.5, s);
          addText(W / 2, BY + 26, '새로운 배치!', '#ffe27a', 17, s);
        }
      }

      /* 막판 안전장치: 남은 블록으로는 더 이상 매치를 만들 수 없을 때 하나씩 정리한다 */
      function startCleanup(s) {
        s.phase = 'cleanup';
        s.cleanupT = 0.05;
        showBanner('🧹 남은 블록을 정리합니다!', 1.6, 'clear');
        SND.play('alert');
      }

      /* 막판 안전장치(pr9): 남은 블록·얼음·자물쇠·돌을 하나씩 정리한다 — 불합리한 막힘 방지 */
      function cleanupStep(s) {
        var g = s.grid, cols = s.st.cols, rows = s.st.rows, gx = s.geom;
        var found = false;
        for (var r = rows - 1; r >= 0 && !found; r--) {
          for (var c = 0; c < cols; c++) {
            var co = g[r][c];
            if (!co || co.t === 'peb') continue;
            var cx = gx.BX + c * gx.cell + gx.cell / 2, cy = BY + r * gx.cell + gx.cell / 2;
            if (co.t === 'stone') {
              for (var ks = 0; ks < 6; ks++) addShard(cx, cy, ks % 2 ? '#b9c2cf' : '#7c8698', s);
              addRing(cx, cy, '#dfe6f0', gx.cell * 1.0, s);
              g[r][c] = null; damageBoss(s, DMG_STONE);
            } else if (co.lock) {
              co.lock = false;
              addRing(cx, cy, '#ffe27a', gx.cell * 0.95, s);
              addSpark(cx, cy, '#ffe9a0', s);
              SND.play('pickup');
            } else if (co.ice > 0) {
              co.ice--;
              for (var ki = 0; ki < 4; ki++) addSpark(cx, cy, '#cdf3ff', s);
              addRing(cx, cy, '#aee6ff', gx.cell * 0.8, s);
              if (co.ice <= 0) { g[r][c] = null; damageBoss(s, DMG_BLOCK); }
              SND.play('brick');
            } else {
              if (co.t === 'bomb' || co.t === 'rocket') { for (var k2 = 0; k2 < 6; k2++) addShard(cx, cy, '#ffd23f', s); addRing(cx, cy, '#ffe27a', gx.cell * 1.2, s); }
              else if (co.t === 'rainbow') { for (var k3 = 0; k3 < 6; k3++) addShard(cx, cy, pick(['#ff5f72', '#ffb23f', '#ffe14d', '#45d96a', '#48a7f5', '#9a6cf2']), s); }
              else { var csh = co.c != null && BLOCK_COLORS[co.c] ? BLOCK_COLORS[co.c].shard : '#ffd95c'; for (var k = 0; k < 4; k++) addShard(cx, cy, csh, s); }
              addSpark(cx, cy, '#fffbe6', s);
              g[r][c] = null; damageBoss(s, DMG_BLOCK);
              SND.play('brick');
            }
            found = true;
            break;
          }
        }
        applyGravity(s);
        fillFromPit(s);
        s.shake = Math.min(1, s.shake + 0.06);
        if (!found) s.phase = 'idle';
      }
      function clearChuteCell(s, r, c) {
        var co = s.grid[r][c];
        if (!co) return;
        var gx = s.geom, cx = gx.BX + c * gx.cell + gx.cell / 2, cy = BY + r * gx.cell + gx.cell / 2;
        if (co.t === 'peb') {
          for (var k = 0; k < co.n; k++) {
            var o = pebSlot(r, c, k, gx);
            s.fx.push({
              type: 'exit', x: o[0], y: o[1], tx: W / 2 + rand(-16, 16), ty: gx.doorCy || (H - 60),
              life: 0, max: 0.5 + rand(0, 0.28), col: co.tones[k] || 0, r: gx.cell / 6
            });
          }
          addSpark(cx, cy, '#fffbe6', s);
          SND.play('drop');
          s.grid[r][c] = null;
        } else {
          popBlockAt(r, c);
        }
      }

      /* ── pr9: 특수 블록 탭 즉시 발동 ─────────────────────────
         · 폭탄: 주변 3×3  · 로켓: 가로/세로 줄 전체 관통  · 무지개 구슬: 가장 많은 색 전부
         연쇄(폭탄·로켓이 다른 특수에 닿으면 그 특수도 터짐) 포함. 턴 1회 소모.
         자갈 칸은 그대로, 돌은 폭발에 닿으면 부서지고, 자물쇠는 해제(보석 유지), 얼음은 한 겹씩 깨진다. */
      function pickRainbowColor(s, skipR, skipC) {
        var g = s.grid, cols = s.st.cols, rows = s.st.rows, cnt = [0, 0, 0, 0, 0, 0], r, c;
        for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) {
          if (r === skipR && c === skipC) continue;
          var co = g[r][c];
          if (co && co.c != null && co.c >= 0 && co.c < cnt.length) cnt[co.c]++;
        }
        var best = -1, bn = 0;
        for (var i = 0; i < cnt.length; i++) if (cnt[i] > bn) { bn = cnt[i]; best = i; }
        return best;
      }

      function detonateSpecial(r, c) {
        if (!state || state.status !== 'playing' || state.phase !== 'idle') return false;
        var s = state, g = s.grid, gx = s.geom, cols = s.st.cols, rows = s.st.rows;
        var co = g[r] && g[r][c];
        if (!isTapSpecial(co)) return false;
        var hit = newHit();
        s.sel = null; s.idleT = 0; s.hint = null;
        s.specialAt = null; s.popBombAt = null; s.popBombColor = 0;
        var typ = co.t;
        if (typ === 'rainbow') {
          hit.clear[r * cols + c] = 1; hit.damage += DMG_RAINBOW;
          var col = pickRainbowColor(s, r, c);
          hit.rainbowColor = col;
          hit.detonated[r * cols + c] = 1;
          if (col >= 0) {
            for (var rr = 0; rr < rows; rr++) for (var cc = 0; cc < cols; cc++) {
              var q = g[rr][cc];
              if (q && q.c === col && q.t !== 'peb' && !(rr === r && cc === c)) hitCell(s, hit, rr, cc, 'blast', null);
            }
          }
          runDetonations(s, hit);
          s.lastMove = { type: 'rainbow', valid: true, from: [r, c], to: null, removed: 0, cascades: 0, bomb: true };
          consumeMove();
          bumpCombo(s);
          s.chain = 1;                                      // 이번 폭발이 1연쇄, 이어지는 낙하 매치는 2연쇄부터
          beginPop(s, hit, null, 'rainbow');
        } else {
          hit.clear[r * cols + c] = 1; hit.damage += DMG_BLOCK;
          enqueueSpecial(s, hit, r, c);
          runDetonations(s, hit);
          s.lastMove = { type: typ, valid: true, from: [r, c], to: null, removed: 0, cascades: 0, bomb: true };
          consumeMove();
          bumpCombo(s);
          s.chain = 1;
          beginPop(s, hit, null, typ);
        }
        return true;
      }

      /* 5초 무입력 힌트 대상 — 특수 블록이 있으면 그 1칸(폭탄·로켓·무지개), 없으면 유효 스왑 2칸 (HINT_CYCLE 마다 번갈아) */
      function computeHint(s) {
        var g = s.grid, cols = s.st.cols, rows = s.st.rows;
        var idx = Math.max(0, Math.floor((s.idleT - HINT_IDLE) / HINT_CYCLE));
        var bombs = findBombCells(g, cols, rows);
        if (bombs.length) {
          var bc = bombs[idx % bombs.length];
          var bco = g[bc[0]] && g[bc[0]][bc[1]];
          return { kind: bco ? bco.t : 'special', cells: [bc] };
        }
        var vm = findValidMoves(g, cols, rows);
        if (!vm.length) return null;
        var mv = vm[idx % vm.length];
        return { kind: 'swap', cells: [[mv[0], mv[1]], [mv[2], mv[3]]] };
      }

      /* ── 입력: 클릭(선택→교환 / 특수 블록은 즉시 발동) · 드래그/스와이프 ── */
      function handleTap(r, c) {
        if (!state || state.status !== 'playing' || state.phase !== 'idle') return false;
        state.idleT = 0; state.hint = null;
        var st = state.st;
        if (r < 0 || r >= st.rows || c < 0 || c >= st.cols) return false;
        var co = state.grid[r][c];
        if (!co || co.t === 'peb') return false;            // 자갈 칸은 선택 불가
        if (co.t === 'stone') { addText(cellCx(r, c), cellCy(r) - st.cell * 0.5, '돌!', '#e6ecf5', 12, state); SND.play('swapbad'); return false; }
        if (co.lock) { addText(cellCx(r, c), cellCy(r) - st.cell * 0.5, '잠김!', '#ffe27a', 12, state); SND.play('swapbad'); return false; }
        if (isTapSpecial(co)) return detonateSpecial(r, c);  // 폭탄·로켓·무지개는 클릭·탭 한 번으로 즉시 발동
        if (!state.sel) {
          state.sel = [r, c];
          SND.play('ui');
          return true;
        }
        var s0 = state.sel;
        if (s0[0] === r && s0[1] === c) {
          state.sel = null;
          SND.play('ui');
          return true;
        }
        if (Math.abs(s0[0] - r) + Math.abs(s0[1] - c) === 1) {
          return trySwap(s0[0], s0[1], r, c);
        }
        state.sel = [r, c];
        SND.play('ui');
        return true;
      }

      /* ── 승리 / 실패 전환 ──────────────────────── */
      /* 추적자 접근도: 블록·턴과 전혀 상관없이 오직 흐른 시간만으로 다가온다.
         (제한 시간 스테이지도 시간만의 함수 — Esc 일시정지 동안에는 elapsed가 멈춰 그대로 멈춘다) */
      /* pr9: 위협 속도 — 게이지가 찰수록(진행도가 높을수록) 조금씩 빨라진다(최대 +THREAT_ACCEL) */
      /* pr15: 몹(뱀·보스)·가시 벽이 모두 이 속도를 따르며, 기본 속도에 THREAT_BOOST(×1.35)를 곱해 더 빠르게 다가온다 */
      function threatRate(s) {
        var prog = s.timeLimit ? clamp(1 - s.timeLeft / s.timeLimit, 0, 1) : clamp(s.threat, 0, 1);
        return (1 + THREAT_ACCEL * prog) * THREAT_BOOST;
      }
      /* 추적자 접근도: 블록·턴과 상관없이 시간에 따라 다가오되, 3콤보 이상 '위협 역전'이 게이지를 되민다 */
      function chaserTargetOf(s) {
        if (s.surge) return 1;
        if (s.timeLimit) return clamp(1 - s.timeLeft / s.timeLimit, 0, 1);
        return clamp(s.threat, 0, 1);
      }

      function beginWin(s) {
        if (s.status !== 'playing') return;
        s.status = 'win';
        s.winT = 0; s.surge = false; s.drainGlowT = 0; s.pourGlowT = 0;
        s.anim = null; s.phase = 'idle'; s.sel = null; s.drag = null;
        s.doorOpen = 1;
        /* 자갈이 가장 많이 채워진 세로줄을 탈출 통로로 뚫는다 — 공주가 서 있는 오른쪽에 가까운 줄을 우선 */
        var bestCol = Math.floor(s.st.cols / 2), bestScore = -1e9;
        for (var c = 0; c < s.st.cols; c++) {
          var n = 0;
          for (var r = 0; r < s.st.rows; r++) { var co = s.grid[r][c]; if (co && co.t === 'peb') n++; }
          var cxw = s.geom.BX + c * s.geom.cell + s.geom.cell / 2;
          var sc = n - Math.abs(cxw - PRINCESS_X) * 0.15;
          if (sc > bestScore) { bestScore = sc; bestCol = c; }
        }
        s.chuteCol = bestCol;
        var clearedNo = s.stageIdx + 1;
        if (clearedNo > storedBest) {
          storedBest = clearedNo;
          Arcade.storage.set(BEST_KEY, storedBest);
          s.newRecord = true;
        }
        s.best = storedBest;
        SND.play('win');
        showBanner(s.boss ? '보스를 물리치고 출구가 활짝 열렸다! 공주 탈출!' : '자갈이 다 빠지고 출구가 활짝 열렸다! 공주 탈출!', 1.5, 'clear');
        updateHud();
      }

      function beginCaught(s) {
        if (s.status !== 'playing') return;
        s.status = 'caught'; s.caughtT = 0; s.surge = true;
        s.anim = null; s.phase = 'idle'; s.sel = null; s.drag = null;
        SND.play('lose');
        showBanner(s.st.caught || (s.st.chaserName + '에게 잡혔다!'), 1.4, 'bad');
      }

      function pointFromEvent(ev) {
        var rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return null;
        return { x: (ev.clientX - rect.left) / rect.width * W, y: (ev.clientY - rect.top) / rect.height * H };
      }
      function cellFromPoint(p) {
        if (!p || !state) return null;
        var g = state.geom;
        var c = Math.floor((p.x - g.BX) / g.cell);
        var r = Math.floor((p.y - BY) / g.cell);
        if (r < 0 || r >= state.st.rows || c < 0 || c >= state.st.cols) return null;
        return { r: r, c: c };
      }
      listen(canvas, 'pointerdown', function (ev) {
        if (!state || state.status !== 'playing') return;
        state.idleT = 0; state.hint = null;
        if (ev.cancelable) ev.preventDefault();
        var p = pointFromEvent(ev);
        var cell = cellFromPoint(p);
        if (!cell) return;
        drag = { r: cell.r, c: cell.c, x: p.x, y: p.y, moved: false };
      }, { passive: false });
      listen(canvas, 'pointermove', function (ev) {
        if (!drag || drag.moved || !state || state.status !== 'playing') return;
        if (ev.cancelable) ev.preventDefault();
        var p = pointFromEvent(ev);
        if (!p) return;
        var g = state.geom;
        var dx = p.x - drag.x, dy = p.y - drag.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < g.cell * 0.42) return;
        var nr = drag.r, nc = drag.c;
        if (Math.abs(dx) > Math.abs(dy)) nc += dx > 0 ? 1 : -1; else nr += dy > 0 ? 1 : -1;
        drag.moved = true;
        if (state.phase !== 'idle') return;
        if (nr < 0 || nr >= state.st.rows || nc < 0 || nc >= state.st.cols) return;
        state.sel = null;
        trySwap(drag.r, drag.c, nr, nc);
      }, { passive: false });
      listen(canvas, 'pointerup', function () {
        if (!drag) return;
        var d = drag; drag = null;
        if (!d.moved) handleTap(d.r, d.c);
      }, { passive: false });
      listen(canvas, 'pointercancel', function () { drag = null; }, { passive: false });

      btnPrimary.addEventListener('click', function () {
        if (!state) return;
        SND.play('ui');
        if (state.status === 'clear') {
          if (state.stageIdx >= STAGES.length - 1) startStage(0);
          else startStage(state.stageIdx + 1);
        } else if (state.status === 'fail') {
          startStage(state.stageIdx);
        }
      });
      btnSecondary.addEventListener('click', function () {
        if (!state) return;
        SND.play('ui');
        if (state.status === 'clear') startStage(state.stageIdx);
        else startStage(0);
      });

      /* ── 캔버스 크기 ───────────────────────────── */
      function resize() {
        dpr = Math.min(2.5, Math.max(1, window.devicePixelRatio || 1));
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.imageSmoothingQuality = 'high';
        draw();
      }
      listen(window, 'resize', resize, { passive: true });
      listen(window, 'orientationchange', resize, { passive: true });

      /* ── 그리기 ───────────────────────────────── */
      function draw() {
        if (!ctx) return;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
        ctx.save();
        if (state && state.shake > 0) {
          var sh = state.shake * 5;
          ctx.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
        }
        drawBackground(T, true);                                       // pr13: 전 단계 기둥 없는 열린 한 방 배경

        if (state) {
          drawPile(state, T);
          drawRims(state, T);
          /* pr11: 스테이지마다 위협은 딱 하나 — 뱀(snake) / 가시 벽(wall) / 보스(boss)만 그린다 */
          var foe = state.st.foe;
          if (foe === 'snake') drawDragon(state, T);
          else if (foe === 'boss') drawStageBoss(state, T);
          drawBoard(state, T);
          drawPourPebbles(state);
          drawBottom(state, T);
          drawPrincessState(state, T);
          if (foe === 'wall') drawSpikes(state, T);
          drawTopHud(state, T);
          drawFx(state);
          /* pr9: 위협 게이지가 높으면 화면 가장자리가 붉게 맥동(위험 펄스), 콤보 역전 피버는 금빛 테두리 */
          if (state.status === 'playing') {
            var th = state.timeLimit ? clamp(1 - state.timeLeft / state.timeLimit, 0, 1) : clamp(state.threat, 0, 1);
            if (th > THREAT_PULSE) {
              var pk = (th - THREAT_PULSE) / (1 - THREAT_PULSE);
              var pulse = 0.5 + 0.5 * Math.sin(T * (6 + pk * 8));
              var ra = pk * (0.10 + 0.16 * pulse);
              var rgx = ctx.createRadialGradient(W / 2, H / 2, 150, W / 2, H / 2, 430);
              rgx.addColorStop(0, 'rgba(255,40,60,0)');
              rgx.addColorStop(1, 'rgba(255,40,60,' + clamp(ra, 0, 0.42).toFixed(3) + ')');
              ctx.fillStyle = rgx; ctx.fillRect(0, 0, W, H);
              ctx.save();
              ctx.globalAlpha = 0.30 + 0.55 * pulse * pk;
              ctx.strokeStyle = '#ff4a5e'; ctx.lineWidth = 4 + 3 * pulse;
              ctx.shadowColor = '#ff4a5e'; ctx.shadowBlur = 16 * pulse * pk;
              rr(ctx, 6, 6, W - 12, H - 12, 14); ctx.stroke();
              ctx.restore();
            }
            if (state.fever > 0) {
              var fk = clamp(state.fever, 0, 1);
              var gg = ctx.createRadialGradient(W / 2, H / 2, 170, W / 2, H / 2, 430);
              gg.addColorStop(0, 'rgba(255,220,80,0)');
              gg.addColorStop(1, 'rgba(255,214,70,' + (0.30 * fk).toFixed(3) + ')');
              ctx.fillStyle = gg; ctx.fillRect(0, 0, W, H);
              ctx.save();
              ctx.globalAlpha = Math.min(1, fk * 1.2); ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 6;
              ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 20 * fk;
              rr(ctx, 6.5, 6.5, W - 13, H - 13, 14); ctx.stroke();
              ctx.restore();
              /* 네 모서리 반짝이 */
              for (var ci = 0; ci < 4; ci++) {
                var qx = ci % 2 ? W - 22 : 22, qy = ci < 2 ? 22 : H - 22;
                var qs = 0.6 + 0.4 * Math.sin(T * 10 + ci * 1.6);
                ctx.save(); ctx.globalAlpha = fk * (0.55 + 0.45 * qs);
                drawStar(qx, qy, 9 * qs + 3, 3.6, '#fff3b0');
                ctx.restore();
              }
            }
          }
        }
        ctx.restore();
      }

      /* ── 메인 루프 ─────────────────────────────── */
      function frame(ts) {
        if (destroyed) return;
        if (!lastTs) lastTs = ts;
        var dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000) || 0);
        lastTs = ts;
        T += dt;

        if (state) {
          var s = state, st = s.st, g = s.geom;
          /* 물리 스텝 (고정 1/120초) */
          accum += dt;
          var steps = 0;
          while (accum >= PHYS_DT && steps < 8) { stepPour(s, PHYS_DT); accum -= PHYS_DT; steps++; }
          if (accum > PHYS_DT) accum = 0;

          /* 돌무더기 윗면과 공주: 목표 높이까지 부드럽게 내려앉아 한 계단씩 그 자리에 머무른다 */
          s.pileTopShown += (s.pileTargetY - s.pileTopShown) * Math.min(1, dt * PILE_SETTLE);
          if (Math.abs(s.pileTargetY - s.pileTopShown) < 0.04) s.pileTopShown = s.pileTargetY;
          s.princessY += (s.pileTopShown - s.princessY) * Math.min(1, dt * 13);
          if (Math.abs(s.pileTopShown - s.princessY) < 0.04) s.princessY = s.pileTopShown;
          if (s.stepT > 0) s.stepT = Math.max(0, s.stepT - dt);

          if (s.sfxCd > 0) s.sfxCd -= dt;
          if (s.drainGlowT > 0) s.drainGlowT -= dt;
          if (s.pourGlowT > 0) s.pourGlowT -= dt;
          if (s.comboT > 0) { s.comboT -= dt; if (s.comboT <= 0) s.combo = 0; }
          if (s.fever > 0) s.fever = Math.max(0, s.fever - dt);
          s.shake = Math.max(0, s.shake - dt * 2.8);

          /* 특수 블록(폭탄·로켓·무지개)·돌 등장 애니메이션 */
          for (var r = 0; r < st.rows; r++) {
            for (var c = 0; c < st.cols; c++) {
              var cellObj = s.grid[r][c];
              if (cellObj && (cellObj.t === 'bomb' || cellObj.t === 'rocket' || cellObj.t === 'rainbow' || cellObj.t === 'stone')) cellObj.born = Math.min(0.5, (cellObj.born || 0) + dt);
              else if (cellObj && cellObj.t === 'block' && cellObj.born > 0) cellObj.born = Math.max(0, cellObj.born - dt);
              else if (cellObj && cellObj.t === 'peb' && cellObj.ready) cellObj.born = Math.min(0.22, (cellObj.born || 0) + dt);
            }
          }

          if (s.status === 'playing') {
            /* 다리 판자·탈출 문은 자갈이 빠져나간 만큼(진행도 비율) 조금씩 서서히 열린다 */
            var dtgt = clamp(s.poured / s.goal, 0, 1);
            s.doorOpen += (dtgt - s.doorOpen) * Math.min(1, dt * 7);
            if (Math.abs(dtgt - s.doorOpen) < 0.003) s.doorOpen = dtgt;
            s.elapsed += dt;
            if (s.phase === 'cleanup') {
              s.cleanupT -= dt;
              if (s.cleanupT <= 0) { s.cleanupT = 0.09; cleanupStep(s); }
            }
            /* 5초 무입력 힌트 — 입력이 있을 때마다 idleT 가 0으로 돌아간다 */
            if (s.phase === 'idle') {
              s.idleT += dt;
              if (s.idleT >= HINT_IDLE) {
                s.hintRefresh -= dt;
                if (!s.hint || s.hintRefresh <= 0) { s.hint = computeHint(s); s.hintRefresh = 0.3; }
              } else if (s.hint) { s.hint = null; }
            } else { s.idleT = 0; s.hint = null; }
            advanceAnim(s, dt);
            /* 다리 밑 자갈이 모두 빠져나갔고 흘러내리던 자갈도 다 앉았으면 탈출 시작.
               보스전은 보스 격파가 먼저 — 자갈이 먼저 다 빠진 경우엔 남은 보스를 마지막 일격으로 마무리한다(막힘 방지) */
            if (s.status === 'playing' && s.pitLeft <= 0 && s.pourPending <= 0 && s.phase === 'idle' && !s.anim) {
              if (s.boss && !s.boss.ko) damageBoss(s, s.boss.hp);
              if (!s.boss || s.boss.ko) beginWin(s);
            }
          }

          if (s.status === 'playing') {
            /* pr9: 위협 게이지 — 진행도가 높을수록 빨라진다(가속). 콤보 역전이 게이지를 되민다 */
            if (s.timeLimit) {
              if (!s.surge) {
                s.timeLeft = Math.max(0, s.timeLeft - dt * threatRate(s));
                s.threat = clamp(1 - s.timeLeft / s.timeLimit, 0, 1);
                if (s.timeLeft <= 0) {
                  s.surge = true; s.surgeT = 0;
                  showBanner('시간이 다 됐다!', 1.4, 'bad');
                  SND.play('alert');
                }
                s.hudT -= dt;
                if (s.hudT <= 0) { s.hudT = 0.15; updateHud(); }
              }
            } else if (!s.surge && s.timeToReach > 0) {
              s.threat = Math.min(1, s.threat + dt * threatRate(s) / s.timeToReach);
              if (s.threat >= 1) {
                s.surge = true; s.surgeT = 0;
                showBanner(st.gulp || ('으악! ' + st.chaserName + '가 다 왔다!'), 1.4, 'bad');
                SND.play('alert');
              }
            }
            if (!s.surge) {
              var thNow = s.timeLimit ? clamp(1 - s.timeLeft / s.timeLimit, 0, 1) : s.threat;
              /* 위험 경보음 — 게이지가 높을 때만 살짝 */
              if (thNow > THREAT_PULSE) {
                s.alarmT -= dt;
                if (s.alarmT <= 0) { SND.play('alert'); s.alarmT = Math.max(1.8, 4.6 - 3.2 * thNow); }
              } else s.alarmT = 0.6;
              /* 보스 공격 타이머 (애니메이션 중이면 잠깐 대기) */
              if (s.boss && !s.boss.ko) {
                s.boss.atkCd -= dt;
                if (s.boss.atkCd <= 0) {
                  if (s.phase === 'idle' && !s.anim) bossAttack(s);
                  else s.boss.atkCd = 0.08;
                }
              }
            }
            if (s.boss) {
              if (s.boss.anim > 0) s.boss.anim = Math.max(0, s.boss.anim - dt * 2.2);
              if (s.boss.hitFlash > 0) s.boss.hitFlash = Math.max(0, s.boss.hitFlash - dt * 4);
              if (s.boss.ko) {
                s.boss.koT += dt;
                if (s.boss.koT < 0.75 && Math.random() < dt * 24) {
                  s.fx.push({ type: 'shard', x: rand(26, 404), y: rand(14, 44), vx: rand(-160, 160), vy: rand(-180, 40), life: 0, max: rand(0.4, 0.8), col: pick(['#ffd23f', '#ff7a6a', '#fff2a0']), size: rand(5, 9), rot: rand(0, TAU), vr: rand(-8, 8), grav: 480 });
                }
              }
            }
            if (s.surge && s.drainGlowT <= 0 && s.pourGlowT <= 0 && s.pourPending <= 0) {
              s.surgeT += dt;
              if (s.surgeT >= SURGE_TIME) beginCaught(s);
            }
            if (s.status === 'playing') {
              var tgt = chaserTargetOf(s);
              /* 일정 거리(3.5%)마다 한 번씩 통통 — 역전으로 게이지가 줄면 뒤로 물러난다 */
              if (tgt > s.chaserTarget) {
                s.chaserStepAcc += (tgt - s.chaserTarget);
                if (s.chaserStepAcc >= 0.035) { s.chaserStepAcc = 0; s.chaserHop = 1; }
              }
              s.chaserTarget = tgt;
              if (s.chaserShown < s.chaserTarget) {
                s.chaserShown = Math.min(s.chaserTarget, s.chaserShown + (s.chaserTarget - s.chaserShown) * Math.min(1, dt * 9) + dt * 0.05);
              } else {
                s.chaserShown += (s.chaserTarget - s.chaserShown) * Math.min(1, dt * 9);
              }
              if (s.chaserHop > 0) s.chaserHop = Math.max(0, s.chaserHop - dt * 3.4);
            }
          } else if (s.status === 'win') {
            s.winT += dt;
            var wt = s.winT;
            s.doorOpen = 1;
            /* 문이 활짝 열린 뒤 퍼즐판 chute 열 블록을 위에서부터 치워 길을 낸다 */
            if (wt >= WIN_DOOR_T) {
              var passK = clamp((wt - WIN_DOOR_T) / (WIN_HOP_END - WIN_DOOR_T), 0, 1);
              var passRow = Math.floor(passK * st.rows);
              for (var rr = 0; rr <= passRow && rr < st.rows; rr++) {
                if (s.grid[rr][s.chuteCol]) clearChuteCell(s, rr, s.chuteCol);
              }
            }
            if (wt > 0.2 && !s.confettiDone) { s.confettiDone = true; addConfetti(s, 48); }
            /* 탈출이 시작되면 추적자는 그 자리에 멈춘다 (공주를 잡지 못한다) */
            if (wt >= WIN_CLEAR_T) {
              s.status = 'clear';
              s.doorOpen = 1;
              SND.play('fanfare');
              showOverlay('clear');
            }
          } else if (s.status === 'caught') {
            s.caughtT += dt;
            if (s.caughtT >= 0.9) {
              s.status = 'fail';
              SND.play('gameover');
              showOverlay('fail');
            }
          }

          updateFx(s, dt);
          if (bannerDur > 0) {
            bannerT += dt;
            if (bannerT > bannerDur) hideBanner();
          }
        }

        draw();
        rafId = window.requestAnimationFrame(frame);
      }

      /* ── 시작 ────────────────────────────────── */
      startStage(0);
      resize();
      rafId = window.requestAnimationFrame(function (ts) { lastTs = ts; frame(ts); });

      /* 테스트/디버그 훅 */
      var api = {
        state: function () {
          if (!state) return null;
          var g = state.geom, st = state.st;
          var board = [], iceCells = [], lockCells = [], stoneCells = [], specials = [];
          for (var r = 0; r < st.rows; r++) {
            var row = [];
            for (var c = 0; c < st.cols; c++) {
              var co = state.grid[r][c];
              if (co) {
                row.push({ t: co.t, c: co.c == null ? -1 : co.c, ice: co.ice || 0, lock: !!co.lock, dir: co.dir || null });
                if (co.ice > 0) iceCells.push([r, c, co.ice]);
                if (co.lock) lockCells.push([r, c]);
                if (co.t === 'stone') stoneCells.push([r, c]);
                if (co.t === 'bomb' || co.t === 'rocket' || co.t === 'rainbow') specials.push({ t: co.t, r: r, c: c, dir: co.dir || null });
              } else row.push(null);
            }
            board.push(row);
          }
          var lines = scanLines(state.grid, st.cols, st.rows);
          var vm = (state.status === 'playing') ? findValidMoves(state.grid, st.cols, st.rows) : [];
          var pebCells = 0, blockCells = 0;
          for (var r2 = 0; r2 < st.rows; r2++) for (var c2 = 0; c2 < st.cols; c2++) {
            var q2 = state.grid[r2][c2];
            if (q2 && q2.t === 'peb') pebCells++;
            else if (q2) blockCells++;
          }
          var pourNow = state.pour.length;
          var th = state.timeLimit ? clamp(1 - state.timeLeft / state.timeLimit, 0, 1) : clamp(state.threat, 0, 1);
          var bossOut = null;
          if (state.boss) {
            bossOut = { name: state.boss.name, kind: state.boss.kind, hp: state.boss.hp, maxHp: state.boss.maxHp, ko: state.boss.ko, koT: +state.boss.koT.toFixed(2),
              atkCd: +state.boss.atkCd.toFixed(2), atkEvery: state.boss.atkEvery, attackCount: state.boss.attackCount, pattern: state.boss.pattern, anim: +state.boss.anim.toFixed(2) };
          }
          return {
            stage: state.stageIdx, stageNo: state.stageIdx + 1, stageName: st.name, hint: st.hint,
            shape: st.shape, foe: st.foe, chaser: st.chaser, chaserName: st.chaserName, colors: st.colors,
            status: state.status, phase: state.phase, animKind: state.anim ? state.anim.kind : null, animKeyCount: state.anim && state.anim.keys ? state.anim.keys.length : 0,
            sel: state.sel ? state.sel.slice() : null,
            chain: state.chain, shuffleCount: state.shuffleCount, badSwaps: state.badSwaps,
            lastMove: state.lastMove, lineCells: lines.keys.length, lineRuns: lines.runs.length, validMoves: vm.length,
            hasAnyMove: vm.length > 0 || findBombCells(state.grid, st.cols, st.rows).length > 0,
            validMoveList: vm.slice(0, 60),
            movesLeft: state.movesLeft, movesMax: state.movesMax,
            timeLimit: state.timeLimit, timeLeft: +state.timeLeft.toFixed(2),
            goal: state.goal, drained: state.drained, poured: state.poured, pitLeft: state.pitLeft, pourPending: state.pourPending,
            pebblesAlive: state.pitLeft, pebblesPouring: pourNow, pebblesTotal: state.goal, pebCells: pebCells, blockCells: blockCells,
            minPitTop: +state.pileTopShown.toFixed(1), pileTop: +state.pileTopShown.toFixed(1), pileTarget: +state.pileTargetY.toFixed(1), pileBottom: PILE_BOTTOM,
            princessX: state.princessX, princessY: +state.princessY.toFixed(1), stepT: +state.stepT.toFixed(2),
            elapsed: +state.elapsed.toFixed(2), timeToReach: state.timeToReach, bridgeOpen: +state.doorOpen.toFixed(3),
            threat: +th.toFixed(4), threatRate: +threatRate(state).toFixed(3), threatPulse: THREAT_PULSE,
            combo: state.combo, comboT: +state.comboT.toFixed(2), comboBest: state.comboBest, reversals: state.reversals, reversalTotal: +state.reversalTotal.toFixed(4), fever: +state.fever.toFixed(2),
            boss: bossOut, totalDamage: +state.totalDamage.toFixed(1),
            lastHit: state.lastHit ? { cleared: state.lastHit.cleared, iceCracked: state.lastHit.iceCracked, unlocked: state.lastHit.unlocked, stones: state.lastHit.stones, damage: state.lastHit.damage, specials: state.lastHit.specials, rainbowColor: state.lastHit.rainbowColor } : null,
            iceCells: iceCells, lockCells: lockCells, stoneCells: stoneCells, specials: specials,
            bombs: findBombCells(state.grid, st.cols, st.rows),
            surge: state.surge, surgeT: +state.surgeT.toFixed(2),
            chaserShown: +state.chaserShown.toFixed(3), chaserTarget: +state.chaserTarget.toFixed(3),
            doorOpen: +state.doorOpen.toFixed(3), doorPct: Math.round(clamp(state.drained / state.goal, 0, 1) * 100),
            winT: +state.winT.toFixed(2), chuteCol: state.chuteCol,
            winPhase: state.status === 'win' ? (state.winT < WIN_DOOR_T ? 'door-opening' : state.winT < WIN_HOP_START ? 'door-open' : state.winT < WIN_HOP_END ? 'hop' : state.winT < WIN_SLIDE_END ? 'slide' : state.winT < WIN_ENTER_END ? 'enter' : 'inside') : state.status,
            best: storedBest, newRecord: !!state.newRecord,
            cols: st.cols, rows: st.rows, cell: g.cell, BX: g.BX, BY: BY, BB: g.BB, BW: g.BW,
            board: board,
            overlay: overlay.classList.contains('show'),
            ovTitle: ovTitle.textContent, ovSub: ovSub.textContent, ovBig: ovBig.textContent,
            primaryText: btnPrimary.textContent, secondaryText: btnSecondary.textContent,
            banner: bannerEl.textContent, bannerShown: bannerEl.classList.contains('show'),
            idleT: +state.idleT.toFixed(2),
            hint: state.hint ? { kind: state.hint.kind, cells: state.hint.cells.map(function (q) { return q.slice(); }) } : null
          };
        },
        tapCell: function (r, c) { return handleTap(r, c); },
        detonate: function (r, c) { return detonateSpecial(r, c); },
        swapCells: function (r1, c1, r2, c2) { return trySwap(r1, c1, r2, c2); },
        validMoves: function () { return state ? findValidMoves(state.grid, state.st.cols, state.st.rows) : []; },
        scanLines: function () { return state ? scanLines(state.grid, state.st.cols, state.st.rows) : null; },
        forceStage: function (i) { startStage(i); },
        setGrid: function (rowsArr) {
          if (!state) return;
          var st = state.st;
          for (var r = 0; r < st.rows; r++) for (var c = 0; c < st.cols; c++) {
            var v = rowsArr[r] && rowsArr[r][c];
            if (v == null) state.grid[r][c] = null;
            else if (typeof v === 'object') {
              var o = { t: v.t || 'block', c: v.c == null ? null : v.c, born: 0 };
              if (v.ice) o.ice = v.ice;
              if (v.lock) o.lock = true;
              if (v.dir) o.dir = v.dir;
              if (o.t === 'peb') { o.c = null; o.n = v.n != null ? v.n : 9; o.tones = v.tones || [0, 1, 2, 3, 4, 0, 1, 2, 3]; o.landed = 0; o.ready = true; o.ts = 0; }
              state.grid[r][c] = o;
            } else state.grid[r][c] = { t: 'block', c: v, born: 0 };
          }
          state.sel = null; state.anim = null; state.phase = 'idle'; state.chain = 0;
        },
        checkBoard: function () { if (state && state.status === 'playing' && state.phase === 'idle') endTurn(state); },
        setMoves: function (n) { if (state && !state.timeLimit) { state.movesLeft = Math.max(0, n | 0); updateHud(); } },
        skipTime: function (sec) {
          if (!state) return;
          if (state.timeLimit) { state.timeLeft = Math.max(0, state.timeLeft - sec); state.threat = clamp(1 - state.timeLeft / state.timeLimit, 0, 1); }
          else {
            var rem = sec, h = 0.05;
            while (rem > 0) { var dd = Math.min(h, rem); state.threat = Math.min(1, state.threat + dd * threatRate(state) / state.timeToReach); rem -= dd; }
            state.elapsed += sec;
          }
        },
        setThreat: function (v) {
          if (!state) return;
          v = clamp(v, 0, 1);
          if (state.timeLimit) state.timeLeft = state.timeLimit * (1 - v);
          else state.threat = v;
        },
        damageBoss: function (n) { if (state) damageBoss(state, n); return state && state.boss ? state.boss.hp : null; },
        forceBossAttack: function () { if (state) bossAttack(state); return state && state.boss ? { attackCount: state.boss.attackCount, atkCd: state.boss.atkCd } : null; },
        debugCombo: function (n) { if (!state) return null; for (var i = 0; i < (n || 1); i++) bumpCombo(state); return { combo: state.combo, threat: state.threat, reversals: state.reversals }; },
        cellCenter: function (r, c) {
          var g = state.geom;
          return { x: g.BX + c * g.cell + g.cell / 2, y: BY + r * g.cell + g.cell / 2 };
        }
      };
      window.__RS__ = api;

      // __RS_TEST_HOOK__
      return {
        destroy: function () {
          destroyed = true;
          if (rafId) window.cancelAnimationFrame(rafId);
          try { if (ac) ac.abort(); } catch (e) {}
          if (window.__RS__ === api) window.__RS__ = null;
        }
      };
    }
  });
})();
