/* 동구 아케이드 — 게임 15: 동구 월척 낚시
   2026-12-19 2차 개편: 어망 제거 · 묵직해진 상점 가격 · 물고기를 직접 끌어오는 릴링 손맛 ·
   스테이지별 장소(강/호수 → 연안/부두 → 먼 바다 → 심해/빙하) · 대왕 고래(혹등고래·범고래) 전설 어종 추가
   2026-12-19 3차 개편: 0단계 갯바위(물 위 돌)에서 시작 → 나무 뗏목 → 소형배 → 중형배 → 여객선 → 군함
   순서로 커지는 6단계 성장 · 옛 5단계 저장은 단계 순서 그대로 이어받기
   2026-12-19 4차: 게임에 나갔다가 다시 들어오거나 새로고침할 때마다 매번 0단계 갯바위 · 코인 0원 ·
   기본 장비(모두 0레벨)에서 새로 시작 · 최고 점수와 도감 기록만 유지 */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };

  var W = 960, H = 600;
  var WATER_Y = 205;
  var BEST_KEY = 'best_fishing';
  var DEX_KEY = 'fish_dex';
  var SHOP_KEY = 'fishing_shop';
  var SAVE_KEY = 'save_fishing';
  var MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  var SANS = '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
  var TAU = Math.PI * 2;

  var RARITY = {
    common: { label: '일반', color: '#34c76a', ink: '#0b8a4c', weight: 58, speed: 0.95 },
    rare:   { label: '희귀', color: '#35a8ef', ink: '#0b6fb8', weight: 27, speed: 1.22 },
    epic:   { label: '영웅', color: '#9a6bff', ink: '#6a34c9', weight: 11, speed: 1.50 },
    legend: { label: '전설', color: '#ffc83d', ink: '#b5600a', weight: 4,  speed: 1.80 }
  };
  var RARITY_RANK = { common: 0, rare: 1, epic: 2, legend: 3 };

  /* ── 스테이지 (배의 도달 수심에 따라 장소가 바뀐다) ─────────────
     1 강/호수 → 2 연안/부두 → 3 먼 바다 → 4 심해/빙하 */
  var STAGES = [
    { id: 'river', num: 1, name: '강 · 호수',   strMul: 1.00, speedMul: 1.00 },
    { id: 'coast', num: 2, name: '연안 · 부두', strMul: 1.08, speedMul: 1.08 },
    { id: 'sea',   num: 3, name: '먼 바다',     strMul: 1.18, speedMul: 1.18 },
    { id: 'deep',  num: 4, name: '심해 · 빙하', strMul: 1.30, speedMul: 1.30 }
  ];

  /* str: 물고기가 버티는 힘(릴링 저항) · depth: 등장 스테이지 */
  var FISH = [
    { id: 'minnow',    name: '피라미',       emoji: '🐟', rarity: 'common', pts: 40,   min: 8,   max: 16,  depth: 1, str: 0.50 },
    { id: 'carp',      name: '붕어',         emoji: '🐠', rarity: 'common', pts: 60,   min: 12,  max: 30,  depth: 1, str: 0.58 },
    { id: 'catfish',   name: '메기',         emoji: '🐟', rarity: 'common', pts: 85,   min: 25,  max: 55,  depth: 1, str: 0.66 },
    { id: 'mackerel',  name: '고등어',       emoji: '🐟', rarity: 'common', pts: 90,   min: 20,  max: 40,  depth: 1, str: 0.62 },
    { id: 'bass',      name: '배스',         emoji: '🐠', rarity: 'rare',   pts: 160,  min: 25,  max: 50,  depth: 1, str: 0.86 },
    { id: 'trout',     name: '송어',         emoji: '🐟', rarity: 'rare',   pts: 200,  min: 28,  max: 62,  depth: 1, str: 0.90 },
    { id: 'mandarin',  name: '쏘가리',       emoji: '🐡', rarity: 'rare',   pts: 240,  min: 22,  max: 48,  depth: 1, str: 0.94 },
    { id: 'seabream',  name: '참돔',         emoji: '🐠', rarity: 'rare',   pts: 300,  min: 30,  max: 55,  depth: 2, str: 0.98 },
    { id: 'spanish',   name: '삼치',         emoji: '🐟', rarity: 'rare',   pts: 340,  min: 40,  max: 85,  depth: 2, str: 1.02 },
    { id: 'eel',       name: '민물장어',     emoji: '🐍', rarity: 'epic',   pts: 420,  min: 50,  max: 95,  depth: 1, str: 1.18 },
    { id: 'salmon',    name: '연어',         emoji: '🐟', rarity: 'epic',   pts: 480,  min: 55,  max: 100, depth: 2, str: 1.22 },
    { id: 'sturgeon',  name: '철갑상어',     emoji: '🐋', rarity: 'epic',   pts: 600,  min: 80,  max: 150, depth: 2, str: 1.32 },
    { id: 'ray',       name: '가오리',       emoji: '🐠', rarity: 'epic',   pts: 720,  min: 60,  max: 140, depth: 2, str: 1.36 },
    { id: 'octopus',   name: '대왕 문어',    emoji: '🐙', rarity: 'epic',   pts: 820,  min: 70,  max: 160, depth: 3, str: 1.42 },
    { id: 'tuna',      name: '참치',         emoji: '🐟', rarity: 'epic',   pts: 950,  min: 110, max: 220, depth: 2, str: 1.50 },
    { id: 'blueshark', name: '청상아리',     emoji: '🦈', rarity: 'epic',   pts: 1100, min: 130, max: 260, depth: 2, str: 1.62, shark: true },
    { id: 'giantcarp', name: '월척 잉어',    emoji: '🐠', rarity: 'legend', pts: 1000, min: 70,  max: 115, depth: 1, str: 1.62 },
    { id: 'goldcarp',  name: '황금 잉어',    emoji: '✨', rarity: 'legend', pts: 1400, min: 60,  max: 95,  depth: 1, str: 1.68 },
    { id: 'catking',   name: '메기 대왕',    emoji: '🐋', rarity: 'legend', pts: 1800, min: 120, max: 210, depth: 1, str: 1.86 },
    { id: 'greatwhite', name: '백상아리',    emoji: '🦈', rarity: 'legend', pts: 2400, min: 200, max: 450, depth: 3, str: 2.08, shark: true },
    { id: 'giantsquid', name: '대왕 오징어', emoji: '🦑', rarity: 'legend', pts: 2800, min: 180, max: 380, depth: 4, str: 2.02 },
    { id: 'abyss',     name: '전설의 심해어', emoji: '🐉', rarity: 'legend', pts: 4200, min: 300, max: 600, depth: 4, str: 2.20 },
    { id: 'orca',      name: '범고래',       emoji: '🐋', rarity: 'legend', pts: 5000, min: 480, max: 800, depth: 4, str: 2.50, whale: true },
    { id: 'humpback',  name: '혹등고래',     emoji: '🐳', rarity: 'legend', pts: 5600, min: 1100, max: 1700, depth: 4, str: 2.62, whale: true }
  ];

  /* 6단계 성장 — 0 갯바위(맨몸 시작) → 1 뗏목 → 2 소형배 → 3 중형배 → 4 여객선 → 5 군함
     cost를 묵직하게 올려 하나씩 모아 업그레이드하는 재미를 강화.
     deckOff: 낚시꾼 발이 닿는 높이(WATER_Y 기준, 음수=수면 위) · castMin: 찌를 던질 수 있는 최소 x */
  var BOATS = [
    { id: 'rock',       name: '갯바위',   icon: '🪨', cost: 0,    depth: 1, gearMul: 1.00, bonus: 1.00,
      desc: '바다에 솟은 돌섬에서 낚시 시작 · 1스테이지 강·호수', heroX: 100, deckOff: -40, rodTip: { x: 192, y: 98 },  castMin: 300 },
    { id: 'raft',       name: '나무 뗏목', icon: '🪵', cost: 90,   depth: 1, gearMul: 1.08, bonus: 1.12,
      desc: '통나무를 밧줄로 엮은 뗏목 · 장비 ×1.08 · 점수 ×1.12', heroX: 96,  deckOff: -24, rodTip: { x: 196, y: 118 }, castMin: 310 },
    { id: 'dinghy',     name: '소형배',   icon: '⛵', cost: 250,  depth: 2, gearMul: 1.20, bonus: 1.28,
      desc: '작은 1인승 어선 · 2스테이지 연안·부두 개방', heroX: 84,  deckOff: -30, rodTip: { x: 186, y: 100 }, castMin: 360 },
    { id: 'cabin',      name: '중형배',   icon: '🚤', cost: 620,  depth: 3, gearMul: 1.34, bonus: 1.48,
      desc: '선실과 갑판이 있는 중형 어선 · 3스테이지 먼 바다 개방', heroX: 72,  deckOff: -34, rodTip: { x: 172, y: 92 },  castMin: 400 },
    { id: 'cruiseship', name: '여객선',   icon: '🚢', cost: 1300, depth: 3, gearMul: 1.47, bonus: 1.68,
      desc: '2층 선실과 창문이 있는 큰 여객선 · 장비 ×1.47 · 점수 ×1.68', heroX: 58,  deckOff: -36, rodTip: { x: 168, y: 88 },  castMin: 436 },
    { id: 'battleship', name: '군함',     icon: '⚓', cost: 2800, depth: 4, gearMul: 1.62, bonus: 1.95,
      desc: '포탑·레이더·장갑 전투함 · 4스테이지 심해·빙하 개방 (대왕 오징어 · 고래)', heroX: 44,  deckOff: -42, rodTip: { x: 156, y: 84 },  castMin: 470 }
  ];

  var ITEMS = [
    { id: 'rod',    name: '강화 낚싯대', icon: '🎣', maxLv: 3, costs: [45, 130, 300],  desc: '릴링 파워 +0.30 · 장력 한계 +12% (단계마다)' },
    { id: 'reel',   name: '전동 릴',     icon: '⚙️', maxLv: 3, costs: [55, 150, 340],  desc: '릴 감기 속도 +26% · 장력 회복 +18% (단계마다)' },
    { id: 'bait',   name: '황금 미끼',   icon: '✨', maxLv: 1, costs: [160],           desc: '희귀 이상 어종 확률이 1.8배 올라가요' },
    { id: 'sonar',  name: '어군 탐지기', icon: '📡', maxLv: 1, costs: [90],            desc: '입질 대기 -45% · 다음 어종을 미리 알려줘요' },
    { id: 'magnet', name: '자석 미끼',   icon: '🧲', maxLv: 1, costs: [220],           desc: '20% 확률로 물고기 한 마리를 더 끌어올려요' }
  ];
  var ITEM_MAP = {};
  for (var ii = 0; ii < ITEMS.length; ii++) ITEM_MAP[ITEMS[ii].id] = ITEMS[ii];

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function rr(ctx, x, y, w, h, r) {
    var q = Math.min(r, w / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + q, y);
    ctx.arcTo(x + w, y, x + w, y + h, q);
    ctx.arcTo(x + w, y + h, x, y + h, q);
    ctx.arcTo(x, y + h, x, y, q);
    ctx.arcTo(x, y, x + w, y, q);
    ctx.closePath();
  }

  /* ── 저장(상점 지갑 · 보유 선박 · 아이템) ─────────
     매 진입/새로고침마다 0단계 갯바위 · 코인 0원 · 기본 장비(모두 0레벨)에서 새로 시작한다.
     진행 상황(배·코인·아이템)은 저장하지 않고, 최고 점수(best_fishing)와 도감(fish_dex) 기록만 남긴다. */
  var SAVE_VER = 2;
  function defaultSave() {
    return { v: SAVE_VER, coins: 0, boat: 0, owned: ['rock'], items: { rod: 0, reel: 0, bait: 0, sonar: 0, magnet: 0 } };
  }
  function loadSave() {
    var s = defaultSave();
    // 옛 버전이 남긴 브라우저 저장(boat·coins·items)은 불러오지 않고 기본값으로 덮어써 초기화한다.
    Arcade.storage.set(SHOP_KEY, s);
    return s;
  }

  Arcade.register({
    id: 'fishing',
    title: '동구 월척 낚시',
    emoji: '🎣',
    theme: 'fishing',
    tags: ['타이밍', '낚시', '상점'],
    desc: '갯바위에서 시작해 뗏목 → 소형배 → 중형배 → 여객선 → 군함으로 성장! 물고기를 직접 끌어올리는 릴링 손맛과 대왕 고래 전설 어종에 도전하세요!',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    controls: 'Space·버튼·화면: 던지기 → 입질에 챔질 → 누르고 있으면 릴 감기 · 버티면 손을 놓아 장력 회복',

    mount: function (root) {
      root.innerHTML =
        '<style>' +
          /* 2026-12-21: 릴링 상태를 화면 아래 큰 글씨 패널로 보여 준다(모바일 가독성) — 캔버스 속 작은 글씨 대신 */
          '.fs-fight{width:100%;max-width:960px;box-sizing:border-box;display:flex;flex-direction:column;gap:6px;background:rgba(9,15,45,.88);border:2px solid rgba(255,226,122,.6);border-radius:12px;padding:9px 11px;color:#fff}' +
          '.fs-fight[hidden]{display:none}' +
          '.fs-fight-head{display:flex;align-items:center;justify-content:space-between;gap:6px 10px;flex-wrap:wrap}' +
          '.fs-fight-title{font-size:14.5px;font-weight:900;color:#fff;letter-spacing:-.01em}' +
          '.fs-fight-status{font-size:15px;font-weight:900;color:#86efac}' +
          '.fs-fight-status.pull{color:#ff9db0}' +
          /* 2026-12-24 fi2: 끌어올리기·줄 장력 게이지를 물 화면 위쪽 가운데 슬림 반투명 HUD로 이동 */
          '.fs-stage-wrap{container-type:inline-size}' +
          '.fs-gauge-hud{position:absolute;top:1.6%;left:50%;transform:translateX(-50%);width:min(34%,330px);box-sizing:border-box;z-index:8;display:flex;flex-direction:column;gap:clamp(2px,1.1cqw,6px);padding:clamp(3px,1.1cqw,8px) clamp(5px,1.4cqw,11px);background:rgba(9,15,45,.62);border:1.5px solid rgba(255,226,122,.6);border-radius:12px;color:#fff;pointer-events:none;box-shadow:0 4px 12px rgba(6,10,36,.32);backdrop-filter:blur(2px);-webkit-backdrop-filter:blur(2px)}' +
          '.fs-gauge-hud[hidden]{display:none}' +
          /* 2026-12-27 fs3: "감는 중 / 줄 놓으세요" 릴링 알림 — 물판 오른쪽 위 모서리 컴팩트 배지(작게) */
          '.fs-fight-cue{position:absolute;top:1.6%;right:1.6%;z-index:9;pointer-events:none;box-sizing:border-box;max-width:46%;display:block;padding:clamp(2px,.75cqw,5px) clamp(6px,1.5cqw,12px);border-radius:999px;background:rgba(8,44,28,.8);border:1.5px solid #86efac;color:#dcffe9;font-weight:900;font-size:clamp(9px,3.0cqw,13px);line-height:1.15;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;box-shadow:0 3px 10px rgba(6,10,36,.26);backdrop-filter:blur(2px);-webkit-backdrop-filter:blur(2px)}' +
          '.fs-fight-cue[hidden]{display:none}' +
          '.fs-fight-cue.pull{background:rgba(120,10,34,.88);border-color:#ff9db0;color:#ffe1e7;animation:fsCuePulse .5s ease-in-out infinite alternate}' +
          '@keyframes fsCuePulse{from{box-shadow:0 0 0 0 rgba(255,157,176,0)}to{box-shadow:0 0 0 4px rgba(255,157,176,.35)}}' +
          '.fs-fight-row,.fs-gauge-row{display:flex;align-items:center;gap:clamp(4px,1.2cqw,8px);font-weight:800;color:#cfe0ff}' +
          '.fs-gauge-row{font-size:clamp(9px,3.05cqw,12.5px);line-height:1.05}' +
          '.fs-fight-row{font-size:12.5px}' +
          '.fs-fight-row .fs-flbl{flex:none;width:64px}' +
          '.fs-gauge-row .fs-flbl{flex:none;white-space:nowrap}' +
          '.fs-fight-bar{flex:1 1 auto;height:clamp(6px,1.8cqw,13px);border-radius:99px;background:#0a1030;border:1.5px solid #7df3ff;overflow:hidden}' +
          '.fs-gauge-row .fs-fight-bar{min-width:0}' +
          '.fs-fight-bar.tension{border-color:#ffb4c0}' +
          '.fs-fight-bar i{display:block;height:100%;width:0%;border-radius:99px;background:linear-gradient(90deg,#35a8ef,#4be08a)}' +
          '.fs-fight-bar.tension i{background:linear-gradient(90deg,#4be08a,#ffe27a 55%,#ff7a5c 85%,#ff3b5c)}' +
          '.fs-fight-row b{flex:none;width:44px;text-align:right;font-family:var(--mono);font-size:12.5px;color:#fff}' +
          '.fs-gauge-row b{flex:none;min-width:2.8em;text-align:right;font-family:var(--mono);font-size:1em;color:#fff}' +
          '.fs-fight-tip{margin:0;font-size:11.5px;font-weight:800;color:#ffe9a8;line-height:1.45;word-break:keep-all}' +
          '@media (min-width:860px){body.in-game .fs-root > .fs-fight{grid-column:2;grid-row:2;max-width:none;width:100%}}' +
          '.fs-dex-pic{width:62px;height:38px;flex:0 0 auto;display:block}' +
        '</style>' +
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🎣 동구 월척 낚시</h1>' +
              '<p class="sub">🪨 갯바위에서 시작 → 뗏목 → 소형배 → 중형배 → 여객선 → ⚓ 군함! 릴링으로 물고기를 직접 끌어올려라!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">점수</span><span class="val" id="fs-score">0</span></div>' +
              '<div class="pill"><span class="lbl">코인</span><span class="val" id="fs-coins">0</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="fs-best">-</span></div>' +
              '<div class="pill"><span class="lbl">도감</span><span class="val" id="fs-dexcount">0/24</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="fs-root">' +
            '<div class="fs-stage-wrap">' +
              '<canvas class="fs-canvas" id="fs-canvas" width="960" height="600" role="img" aria-label="동구 월척 낚시 게임 화면"></canvas>' +
              '<div class="fs-gauge-hud" id="fs-gauge-hud" hidden>' +
                '<div class="fs-gauge-row"><span class="fs-flbl">끌어올리기</span><div class="fs-fight-bar"><i id="fs-distfill"></i></div><b id="fs-distpct">0%</b></div>' +
                '<div class="fs-gauge-row"><span class="fs-flbl">줄 장력</span><div class="fs-fight-bar tension"><i id="fs-tensionfill"></i></div><b id="fs-tensionpct">0%</b></div>' +
              '</div>' +
              '<div class="fs-fight-cue" id="fs-fight-cue" hidden>▶ 지금 감으세요!</div>' +
              '<div class="ac-banner" id="fs-banner" aria-live="polite"></div>' +
              '<div class="fs-dex" id="fs-dex" hidden>' +
                '<div class="fs-dex-head"><h3>📖 물고기 도감</h3><button class="btn fs-dex-close" type="button" id="fs-dex-close">닫기 ✕</button></div>' +
                '<p class="fs-dex-sub" id="fs-dex-sub"></p>' +
                '<div class="fs-dex-grid" id="fs-dex-grid"></div>' +
              '</div>' +
              '<div class="fs-dex fs-shop" id="fs-shop" hidden>' +
                '<div class="fs-dex-head"><h3>🏪 바다 상점</h3><span class="fs-shop-coins">보유 코인 <b id="fs-shop-coins">0</b> 🪙</span><button class="btn fs-dex-close" type="button" id="fs-shop-close">닫기 ✕</button></div>' +
                '<p class="fs-dex-sub">물고기를 잡아 모은 코인으로 갯바위 → 뗏목 → 소형배 → 중형배 → 여객선 → 군함으로 키우고 낚시 아이템도 사세요. 비싼 배·도구일수록 강한 물고기를 버텨 끌어올릴 수 있어요.</p>' +
                '<h4 class="fs-shop-h">🪨 탈것 · 배 (0~5단계, 6종) <small id="fs-shop-boatnow"></small></h4>' +
                '<div class="fs-shop-boats" id="fs-shop-boats"></div>' +
                '<h4 class="fs-shop-h">🎒 낚시 아이템</h4>' +
                '<div class="fs-shop-items" id="fs-shop-items"></div>' +
              '</div>' +
            '</div>' +
            '<div class="fs-fight" id="fs-fight" hidden>' +
              '<div class="fs-fight-head"><b class="fs-fight-title" id="fs-fight-title">🎣 물고기가 걸렸다!</b><span class="fs-fight-status" id="fs-fight-status">▶ 지금 감으세요!</span></div>' +
              '<p class="fs-fight-tip" id="fs-fight-tip">누르고 있으면 감기 · 🐟 버티는 중(빨강)엔 손을 놓아 장력 회복!</p>' +
            '</div>' +
            '<div class="fs-controls">' +
              '<button class="btn primary fs-action" type="button" id="fs-action">🎣 던지기</button>' +
              '<button class="btn fs-shop-btn" type="button" id="fs-shop-open">🏪 상점</button>' +
              '<button class="btn fs-dex-btn" type="button" id="fs-dex-open">📖 도감</button>' +
            '</div>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var canvas = $('fs-canvas');
      var ctx = canvas.getContext('2d');
      var scoreEl = $('fs-score');
      var coinsEl = $('fs-coins');
      var bestEl = $('fs-best');
      var dexCountEl = $('fs-dexcount');
      var bannerEl = $('fs-banner');
      var actionBtn = $('fs-action');
      var shopOpenBtn = $('fs-shop-open');
      var dexOpenBtn = $('fs-dex-open');
      var dexEl = $('fs-dex');
      var dexCloseBtn = $('fs-dex-close');
      var dexSubEl = $('fs-dex-sub');
      var dexGridEl = $('fs-dex-grid');
      var shopEl = $('fs-shop');
      var shopCloseBtn = $('fs-shop-close');
      var shopCoinsEl = $('fs-shop-coins');
      var shopBoatNowEl = $('fs-shop-boatnow');
      var shopBoatsEl = $('fs-shop-boats');
      var shopItemsEl = $('fs-shop-items');
      var fightEl = $('fs-fight');
      var gaugeHudEl = $('fs-gauge-hud');
      var fightCueEl = $('fs-fight-cue');
      var fightTitleEl = $('fs-fight-title');
      var fightStatusEl = $('fs-fight-status');
      var distFillEl = $('fs-distfill');
      var distPctEl = $('fs-distpct');
      var tenFillEl = $('fs-tensionfill');
      var tenPctEl = $('fs-tensionpct');
      var fightTipEl = $('fs-fight-tip');
      var lastFight = { show: false, status: '', cue: '', dist: -1, ten: -1, title: '', tip: '' };

      var dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var storedBest = Arcade.storage.get(BEST_KEY, null);
      var best = (storedBest === null || storedBest === undefined) ? null : Number(storedBest);
      var dex = Arcade.storage.get(DEX_KEY, null);
      if (!dex || typeof dex !== 'object') dex = {};
      var save = loadSave();

      function boatDef() { return BOATS[save.boat] || BOATS[0]; }
      function itemLv(id) { return save.items[id] || 0; }
      function stageIdx() { return clamp(boatDef().depth - 1, 0, STAGES.length - 1); }
      function stageDef() { return STAGES[stageIdx()]; }
      function gearPower() { return (1 + 0.30 * itemLv('rod') + 0.24 * itemLv('reel')) * boatDef().gearMul; }
      function lineCap() { return 1 + 0.12 * itemLv('rod'); }

      var state = 'idle'; // idle | casting | waiting | bite | fight | result | fail
      var stateT = 0;
      var time = 0;
      var score = 0;
      var streak = 0;
      var fish = null;
      var fight = null;
      var result = null;
      var failMsg = '';
      var waitT = 0;
      var reelHeld = false;
      var reelTick = 0;
      var bobber = { x: 198, y: 150, fromX: 190, fromY: 150, tx: 600, ty: 300 };
      var ripples = [];
      var rippleT = 0;
      var splashes = [];     /* 2026-12-25: 릴링 중 물보라·물방울 입자 */
      var splashT = 0;
      var shadow = { x: 0, y: 0, active: false, dir: 1, s: 1, shark: false, color: '#0c3d6e', id: 'carp' };
      var diveK = 0;   // 옛 잠수함 연출 제거 — 항상 0
      var boatPop = 0;
      var clouds = [
        { x: 120, y: 56, s: 1.0, v: 10 },
        { x: 460, y: 92, s: 0.75, v: 6 },
        { x: 760, y: 44, s: 0.9, v: 8 }
      ];
      var birds = [
        { x: 560, y: 84, v: 22, ph: 0.4 },
        { x: 630, y: 108, v: 18, ph: 2.2 }
      ];
      var ambient = [];
      var bubbles = [];
      var snow = [];
      (function seedAmbient() {
        /* 2026-12-27 fs2: 배경 물고기 떼도 어종별 실제 모양으로 — 강·바다 어종이 섞여 헤엄친다 */
        var ambIds = ['minnow', 'carp', 'mackerel', 'bass', 'trout', 'mandarin', 'seabream', 'spanish', 'salmon', 'carp', 'mackerel', 'trout'];
        for (var i = 0; i < 15; i++) {
          var shark = i === 4 || i === 12;
          ambient.push({
            x: rand(0, W), y: rand(250, 560),
            v: (Math.random() < 0.5 ? 1 : -1) * rand(14, 44) * (shark ? 0.7 : 1),
            len: shark ? rand(72, 104) : rand(30, 62),
            id: shark ? 'blueshark' : ambIds[i % ambIds.length],
            color: shark ? '#566b86' : '#1d6fb8',
            alpha: rand(0.42, 0.66), shark: shark, bob: rand(0, TAU)
          });
        }
        for (var b = 0; b < 16; b++) bubbles.push({ x: rand(0, W), y: rand(WATER_Y, H), r: rand(1.5, 4), v: rand(12, 30), ph: rand(0, TAU) });
        for (var s = 0; s < 40; s++) snow.push({ x: rand(0, W), y: rand(0, H), r: rand(1.4, 3.4), v: rand(18, 46), ph: rand(0, TAU) });
      })();

      var bannerT = 0;
      var ac = new AbortController();
      var rafId = 0, lastTs = 0, destroyed = false;

      function caughtCount() {
        var n = 0;
        for (var i = 0; i < FISH.length; i++) if (dex[FISH[i].id]) n++;
        return n;
      }

      function updateHud() {
        scoreEl.textContent = Arcade.fmtNumber(score);
        coinsEl.textContent = Arcade.fmtNumber(save.coins);
        bestEl.textContent = (best === null || best === undefined) ? '-' : Arcade.fmtNumber(best);
        dexCountEl.textContent = caughtCount() + '/' + FISH.length;
      }

      /* 릴링 중 상태 · 게이지를 캔버스 아래 큰 글씨 패널에 반영 (값이 바뀔 때만 DOM 갱신) */
      function updateFightDom() {
        var show = (state === 'fight' && !!fight && !!fish);
        if (!show) {
          if (lastFight.show) { fightEl.hidden = true; gaugeHudEl.hidden = true; fightCueEl.hidden = true; lastFight.show = false; }
          return;
        }
        if (!lastFight.show) {
          fightEl.hidden = false; gaugeHudEl.hidden = false; fightCueEl.hidden = false; lastFight.show = true;
          lastFight.status = ''; lastFight.cue = ''; lastFight.title = ''; lastFight.dist = -1; lastFight.ten = -1; lastFight.tip = '';
        }
        var f = fight;
        var pulling = f.phase === 'pull';
        var rar = RARITY[fish.rarity];
        var title = '🎣 ' + rar.label + '급 물고기가 걸렸다!';
        if (title !== lastFight.title) { fightTitleEl.textContent = title; lastFight.title = title; }
        var status = pulling ? '🐟 버티는 중! 손을 놓으세요!' : (reelHeld ? '⚙️ 감는 중…' : '▶ 지금 감으세요!');
        if (status !== lastFight.status) {
          fightStatusEl.textContent = status;
          fightStatusEl.className = 'fs-fight-status' + (pulling ? ' pull' : '');
          lastFight.status = status;
        }
        /* 2026-12-27 fs3: 컴팩트 알림 배지(물판 오른쪽 위) — 감는 중 / 줄 놓으세요 / 지금 감으세요 */
        var cue = pulling ? '🐟 줄 놓으세요!' : (reelHeld ? '⚙️ 감는 중…' : '▶ 지금 감으세요!');
        if (cue !== lastFight.cue) {
          fightCueEl.textContent = cue;
          fightCueEl.className = 'fs-fight-cue' + (pulling ? ' pull' : '');
          lastFight.cue = cue;
        }
        var dPct = Math.round(clamp(1 - f.dist, 0, 1) * 100);
        if (dPct !== lastFight.dist) { distFillEl.style.width = dPct + '%'; distPctEl.textContent = dPct + '%'; lastFight.dist = dPct; }
        var tPct = Math.round(clamp(f.tension / f.cap, 0, 1) * 100);
        if (tPct !== lastFight.ten) {
          tenFillEl.style.width = tPct + '%';
          tenPctEl.textContent = tPct + '%';
          tenPctEl.style.color = tPct > 80 ? '#ff8fb0' : '#fff';
          lastFight.ten = tPct;
        }
        var weak = f.gear / f.power < 0.62;
        var tip = weak ? '⚠ 장비가 버거워요 — 낚싯대·릴을 업그레이드하면 더 쉽게 끌어올려요!' : '누르고 있으면 감기 · 🐟 버티는 중(빨강)엔 손을 놓아 장력 회복!';
        if (tip !== lastFight.tip) { fightTipEl.textContent = tip; fightTipEl.style.color = weak ? '#ffb4c0' : '#ffe9a8'; lastFight.tip = tip; }
      }

      function showBanner(text, cls, dur) {
        bannerEl.textContent = text;
        bannerEl.className = 'ac-banner show' + (cls ? ' ' + cls : '');
        bannerT = dur || 1.0;
      }
      function hideBanner() {
        bannerT = 0;
        bannerEl.classList.remove('show');
      }

      function updateActionBtn() {
        actionBtn.classList.remove('primary', 'accent');
        actionBtn.disabled = false;
        if (state === 'idle') {
          actionBtn.textContent = '🎣 던지기';
          actionBtn.classList.add('primary');
        } else if (state === 'bite') {
          actionBtn.textContent = '❗ 챔질! (누르고 있으면 감기)';
          actionBtn.classList.add('primary');
        } else if (state === 'fight') {
          actionBtn.textContent = '⚙️ 누르고 있으면 릴 감기';
          actionBtn.classList.add('primary');
        } else if (state === 'casting' || state === 'waiting') {
          // 2026-12-21: 기다리는 동안에는 버튼을 눌러도 실패하지 않게 비활성 표시만 한다
          actionBtn.textContent = '⏳ 입질 기다리는 중…';
          actionBtn.disabled = true;
        } else if (state === 'result') {
          actionBtn.textContent = '🎣 다시 던지기';
          actionBtn.classList.add('accent');
        } else {
          actionBtn.textContent = '🎣 다시 던지기';
          actionBtn.classList.add('accent');
        }
      }

      /* ── 어종 뽑기 (스테이지 수심 · 황금 미끼 반영) ─────── */
      function pickFish() {
        var b = boatDef();
        var baitOn = itemLv('bait') > 0;
        var weights = {};
        var total = 0, key;
        for (key in RARITY) {
          var w = RARITY[key].weight;
          if (baitOn) {
            if (key === 'common') w *= 0.65;
            else w *= 1.8;
          }
          if (key === 'epic') w *= 1 + (b.depth - 1) * 0.12;
          if (key === 'legend') w *= 1 + (b.depth - 1) * 0.2;
          weights[key] = w;
          total += w;
        }
        var r = Math.random() * total;
        var rarity = 'common';
        for (key in RARITY) {
          r -= weights[key];
          if (r <= 0) { rarity = key; break; }
        }
        var pool = FISH.filter(function (f) { return f.rarity === rarity && f.depth <= b.depth; });
        if (!pool.length) pool = FISH.filter(function (f) { return f.rarity === rarity; });
        if (!pool.length) pool = FISH.filter(function (f) { return f.depth <= b.depth; });
        if (!pool.length) pool = FISH;
        return pool[Math.floor(Math.random() * pool.length)];
      }

      function fishShadowScale(f) {
        return clamp(((f.min + f.max) / 2) / 46, 0.5, 2.6);
      }
      function fishColor(f) {
        if (f.whale) return f.id === 'orca' ? '#1b2a44' : '#2c5282';
        if (f.shark) return '#3a4d66';
        if (f.rarity === 'legend') return '#c98a12';
        if (f.rarity === 'epic') return '#5a3fa8';
        if (f.rarity === 'rare') return '#1d6fb8';
        return '#0c3d6e';
      }

      function addRipple(x, y, maxR) {
        ripples.push({ x: x, y: y, t: 0, life: 0.9, max: maxR || 34 });
      }

      /* 2026-12-25: 릴링 물보라 입자 — 찌·물고기 주변에서 튀는 물방울 */
      function spawnSplash(x, y, n, pw) {
        for (var si = 0; si < n; si++) {
          var sa = rand(-Math.PI * 0.86, -Math.PI * 0.14);
          var ss = rand(46, 132) * (pw || 1);
          splashes.push({
            x: x + rand(-7, 7), y: y + rand(-2, 2),
            vx: Math.cos(sa) * ss, vy: Math.sin(sa) * ss,
            t: 0, life: rand(0.32, 0.62), r: rand(1.6, 3.4) * (0.72 + 0.28 * (pw || 1))
          });
        }
        if (splashes.length > 110) splashes.splice(0, splashes.length - 110);
      }

      /* 끌어올리기 완료(100%) 때 찌가 도착하는 '낚싯대 앞' 물 위 지점 */
      function reelHome() {
        var tip = boatDef().rodTip;
        return { x: clamp(tip.x + 96, 220, 300), y: WATER_Y + 46 };
      }

      /* 2026-12-25: 릴링 진행도(0→1)에 따른 찌·물고기 시각 위치.
         · 찌: 처음 던진 자리(tx,ty)에서 낚싯대 앞(home)으로 진행도만큼 딸려온다 (버티면 저항만큼 살짝 밀림)
         · 물고기: 찌에서 away 만큼 떨어진(멀리) 곳에서 시작해 가까워질수록 찌 앞으로 모이고 크기도 커진다 */
      function fightVisuals() {
        var f = fight;
        if (!f || !fish) return null;
        var prog = clamp(1 - f.dist, 0, 1);
        var progE = prog * prog * (3 - 2 * prog);
        var home = reelHome();
        var pulling = f.phase === 'pull';
        var resist = pulling ? (0.07 + 0.07 * (f.kick || 0)) : 0;   /* 버티는 동안 잠깐 밀려남 */
        var pullK = clamp(progE - resist, 0, 1);
        var bx = lerp(bobber.tx, home.x, pullK);
        var by = lerp(bobber.ty, home.y, pullK) + 3;
        var away = Math.pow(1 - prog, 0.9);
        var wobX = Math.sin(time * (pulling ? 15 : 6)) * (pulling ? 20 : 8) * (0.55 + 0.6 * away);
        var wobY = Math.cos(time * (pulling ? 13 : 5)) * (pulling ? 9 : 3.5);
        var fx = bx + 30 + away * 230 * (pulling ? 1.06 : 0.96) + wobX + (pulling ? (f.kick || 0) * 20 : 0);
        var fy = by + 22 + away * 128 * (pulling ? 0.8 : 0.62) + wobY + Math.sin(time * 3.1 + prog * 8) * 3;
        var scl = fishShadowScale(fish);
        var baseLen = fish.whale ? 215 : (55 + clamp((scl - 0.5) / 2.1, 0, 1) * 160);
        var grow = 0.74 + 0.46 * progE;      /* 멀 때 0.74배 → 가까울 때 1.20배 */
        return {
          prog: prog, progE: progE, pulling: pulling, bx: bx, by: by,
          fx: fx, fy: fy, flen: baseLen * grow, grow: grow, away: away
        };
      }

      function toIdle() {
        state = 'idle';
        stateT = 0;
        fish = null;
        fight = null;
        reelHeld = false;
        shadow.active = false;
        updateActionBtn();
      }

      function startCast() {
        SND.play('cast');
        var tip = boatDef().rodTip;
        state = 'casting';
        stateT = 0;
        reelHeld = false;
        bobber.fromX = tip.x;
        bobber.fromY = tip.y;
        bobber.tx = rand(Math.max(310, boatDef().castMin || 310), 905);
        var maxY = [0, 322, 415, 495, 560][boatDef().depth] || 322;
        bobber.ty = rand(236, maxY);
        bobber.x = tip.x;
        bobber.y = tip.y;
        bobber.rx = null; bobber.ry = null;
        splashes.length = 0; splashT = 0;
        shadow.active = false;
        updateActionBtn();
      }

      function startWaiting() {
        SND.play('splash');   // 찌 첨벙
        state = 'waiting';
        stateT = 0;
        fish = pickFish();
        waitT = rand(1.0, 2.9) * (itemLv('sonar') > 0 ? 0.55 : 1);
        addRipple(bobber.tx, bobber.ty, 30);
        shadow.active = true;
        shadow.dir = Math.random() < 0.5 ? 1 : -1;
        shadow.x = bobber.tx + shadow.dir * rand(150, 230);
        shadow.y = bobber.ty + rand(16, 44);
        shadow.baseS = fishShadowScale(fish);
        shadow.d0 = Math.max(1, Math.abs(shadow.x - (bobber.tx + shadow.dir * 52)));
        shadow.s = shadow.baseS * 0.72;
        shadow.shark = !!fish.shark;
        shadow.color = fishColor(fish);
        shadow.id = fish.id;      // 2026-12-27 fs2: 수중 실루엣도 어종별 실제 모양으로
        updateActionBtn();
      }

      /* ── 입질: 물고기가 바늘에 걸리고 릴링(끌어오기) 시작 ── */
      function startBite() {
        SND.play('bite');   // 입질 알림!
        var st = stageDef();
        var rar = RARITY[fish.rarity];
        state = 'bite';
        stateT = 0;
        var ratio = Math.pow(Math.random(), 0.65);
        var size = Math.round(fish.min + (fish.max - fish.min) * ratio);
        var power = fish.str * st.strMul * (0.86 + 0.28 * ratio);
        fight = {
          ratio: ratio, size: size,
          power: power,
          gear: gearPower(),
          cap: lineCap(),
          dist: 1.0, tension: 0.12, maxTension: 0.12,
          phase: 'calm',
          phaseT: rand(1.0, 1.5) / (0.9 + 0.1 * rar.speed),
          hooked: false, kick: 0
        };
        addRipple(bobber.tx, bobber.ty, 46);
        addRipple(bobber.tx, bobber.ty, 30);
        shadow.active = false;
        hideBanner();
        updateActionBtn();
      }

      function hookFish(early) {
        if (state !== 'bite' || !fight) return;
        SND.play('hook');   // 챔질!
        state = 'fight';
        stateT = 0;
        fight.hooked = true;
        if (early) {
          fight.tension = Math.max(0, fight.tension - 0.14);
          fight.phaseT += 0.25;
        }
        addRipple(bobber.tx, bobber.ty, 52);
        updateActionBtn();
      }

      function failCatch(msg) {
        SND.play(msg.indexOf('줄이 끊어') >= 0 ? 'snap' : 'wrong');
        state = 'fail';
        stateT = 0;
        failMsg = msg;
        streak = 0;
        reelHeld = false;
        fight = null;
        updateHud();
        shadow.active = false;
        showBanner('도망갔다!', 'boss', 1.0);
        updateActionBtn();
      }

      function recordCatch(f, size, ratio, perfect) {
        var rar = RARITY[f.rarity];
        var b = boatDef();
        var streakNow = streak + 1;
        var mult = (0.8 + 0.4 * ratio) * (perfect ? 1.5 : 1) * (1 + 0.1 * Math.min(streakNow - 1, 10)) * b.bonus;
        var pts = Math.round(f.pts * mult);
        var coinsGain = Math.max(1, Math.round(pts / 12));
        streak = streakNow;
        score += pts;
        save.coins += coinsGain;
        var entry = dex[f.id] || { c: 0, m: 0 };
        var newDex = !dex[f.id];
        entry.c += 1;
        if (size > entry.m) entry.m = size;
        dex[f.id] = entry;
        Arcade.storage.set(DEX_KEY, dex);
        if (best === null || best === undefined || score > best) {
          best = score;
          Arcade.storage.set(BEST_KEY, best);
        }
        return { fish: f, size: size, ratio: ratio, pts: pts, coins: coinsGain, perfect: perfect, newDex: newDex, rarity: rar, whale: !!f.whale };
      }

      function catchFish(perfect) {
        var f = fight;
        if (!f || !fish) return;
        SND.play(perfect ? 'fanfare' : (fish.whale || fish.shark ? 'win' : 'clear'));   // 월척 팡파레
        reelHeld = false;
        result = recordCatch(fish, f.size, f.ratio, perfect);
        // 자석 미끼: 20% 확률로 한 마리 더
        if (itemLv('magnet') > 0 && Math.random() < 0.2) {
          var extra = pickFish();
          if (extra.id === fish.id) extra = pickFish();
          var rs = Math.pow(Math.random(), 0.65);
          var esize = Math.round(extra.min + (extra.max - extra.min) * rs);
          result.extra = recordCatch(extra, esize, rs, false);
        }
        fight = null;
        state = 'result';
        stateT = 0;
        hideBanner();
        var cpx = (bobber.rx != null) ? bobber.rx : bobber.tx, cpy = (bobber.ry != null) ? bobber.ry : bobber.ty;
        addRipple(cpx, cpy, 56);
        addRipple(cpx, cpy, 36);
        spawnSplash(cpx, cpy, 9, 1.35);
        shadow.active = false;
        updateHud();
        updateActionBtn();
      }

      /* ── 입력 동작 ─────────────────────────────────── */
      function doAction() {
        if (!dexEl.hidden || !shopEl.hidden) return;
        if (state === 'idle') { startCast(); return; }
        if (state === 'casting' || state === 'waiting') return;   // 2026-12-21: 성급한 입력으로 물고기를 놓치지 않는다
        if (state === 'bite') { hookFish(stateT < 0.55); return; }
        if (state === 'fight') return;
        if (state === 'result' && stateT > 0.6) { toIdle(); startCast(); return; }   // 2026-12-21: '다시 던지기' 한 번에 바로 캐스팅
        if (state === 'fail' && stateT > 0.5) { toIdle(); startCast(); return; }
      }
      function pressDown() {
        if (!dexEl.hidden || !shopEl.hidden) return;
        if (state === 'fight') { reelHeld = true; reelPointerId = null; return; }
        if (state === 'bite') { hookFish(stateT < 0.55); reelHeld = true; reelPointerId = null; return; }
        doAction();
      }
      function pressUp() { reelHeld = false; }

      /* ── 진행 저장 · 이어하기 ─────────────────────────
         한 판의 소지금(코인)·배·장비·점수를 별도 키(SAVE_KEY)에 저장해 두고,
         다음 진입 때 '이어하기'로 그 자리에서 계속한다. (최고 점수·도감은 기존처럼 계속 누적) */
      function clearSave() { Arcade.storage.remove(SAVE_KEY); }
      function savedSnapshot() {
        var sv = Arcade.storage.get(SAVE_KEY, null);
        return (sv && typeof sv === 'object' && sv.coins !== undefined) ? sv : null;
      }
      function getSaveState() {
        return {
          v: 1, savedAt: Date.now(), score: score, streak: streak, coins: save.coins, boat: save.boat,
          owned: (save.owned || []).slice(),
          items: { rod: save.items.rod || 0, reel: save.items.reel || 0, bait: save.items.bait || 0, sonar: save.items.sonar || 0, magnet: save.items.magnet || 0 }
        };
      }
      function saveSummary(sv) {
        if (!sv) return '';
        var b = BOATS[sv.boat] || BOATS[0];
        var out = b.icon + ' ' + b.name + ' · ' + Arcade.fmtNumber(Number(sv.score) || 0) + '점';
        if (sv.coins) out += ' · 코인 ' + Arcade.fmtNumber(Number(sv.coins) || 0);
        var gear = 0;
        if (sv.items) for (var kk in sv.items) if (sv.items[kk] > 0) gear += sv.items[kk];
        if (gear > 0) out += ' · 장비 ' + gear + 'Lv';
        return out;
      }
      function loadSaveState(sv) {
        if (!sv || typeof sv !== 'object') return false;
        var s = defaultSave();
        s.coins = Math.max(0, Number(sv.coins) || 0);
        s.boat = clamp(Number(sv.boat) | 0, 0, BOATS.length - 1);
        for (var i = 0; i < ITEMS.length; i++) {
          var it = ITEMS[i];
          s.items[it.id] = clamp(Number(sv.items && sv.items[it.id]) || 0, 0, it.maxLv);
        }
        s.owned = [];
        var own = Array.isArray(sv.owned) ? sv.owned : [];
        for (var j = 0; j < BOATS.length; j++) {
          if (own.indexOf(BOATS[j].id) !== -1) s.owned.push(BOATS[j].id);
        }
        if (s.owned.indexOf('rock') === -1) s.owned.unshift('rock');
        if (s.owned.indexOf(BOATS[s.boat].id) === -1) s.owned.push(BOATS[s.boat].id);
        save = s;
        Arcade.storage.set(SHOP_KEY, s);
        score = Math.max(0, Number(sv.score) || 0);
        streak = Math.max(0, Number(sv.streak) || 0);
        result = null;
        failMsg = '';
        reelHeld = false;
        toIdle();
        resetIdleBobber();
        updateHud();
        updateActionBtn();
        renderShop();
        showBanner('💾 저장한 낚시를 이어서 계속합니다', '', 1.4);
        return true;
      }
      function hasActiveProgress() {
        if (score > 0 || save.coins > 0 || save.boat > 0) return true;
        for (var i = 0; i < ITEMS.length; i++) if ((save.items[ITEMS[i].id] || 0) > 0) return true;
        return state !== 'idle';
      }

      /* ── 상점 ─────────────────────────────────────── */
      function buyBoat(index) {
        var b = BOATS[index];
        if (save.owned.indexOf(b.id) !== -1) {
          if (save.boat !== index) {
            save.boat = index;
            boatPop = 1;
            showBanner(b.icon + ' ' + b.name + ' 탑승! · ' + STAGES[b.depth - 1].name, '', 1.2);
            resetIdleBobber();
          }
          renderShop();
          updateHud();
          return;
        }
        if (save.coins < b.cost) { showBanner('코인이 부족해요 (' + b.cost + '🪙 필요)', '', 1.0); return; }
        save.coins -= b.cost;
        SND.play('upgrade');
        save.owned.push(b.id);
        save.boat = index;
        boatPop = 1;
        showBanner(b.icon + ' ' + b.name + ' 구매 완료! · ' + STAGES[b.depth - 1].name, '', 1.3);
        resetIdleBobber();
        renderShop();
        updateHud();
      }

      function resetIdleBobber() {
        var tip = boatDef().rodTip;
        if (state === 'idle') { bobber.x = tip.x + 4; bobber.y = Math.max(tip.y + 54, WATER_Y + 2); }
      }

      function buyItem(id) {
        var it = ITEM_MAP[id];
        if (!it) return;
        var lv = save.items[id] || 0;
        if (lv >= it.maxLv) return;
        var cost = it.costs[lv];
        if (save.coins < cost) { showBanner('코인이 부족해요 (' + cost + '🪙 필요)', '', 1.0); return; }
        save.coins -= cost;
        SND.play('pickup');
        save.items[id] = lv + 1;
        showBanner(it.icon + ' ' + it.name + (it.maxLv > 1 ? ' Lv.' + (lv + 1) : '') + ' 구매!', '', 1.0);
        renderShop();
        updateHud();
      }

      function renderShop() {
        shopCoinsEl.textContent = Arcade.fmtNumber(save.coins);
        shopBoatNowEl.textContent = '현재: ' + boatDef().icon + ' ' + boatDef().name;
        var h = '';
        for (var i = 0; i < BOATS.length; i++) {
          var b = BOATS[i];
          var owned = save.owned.indexOf(b.id) !== -1;
          var riding = save.boat === i;
          var label, cls;
          if (riding) { label = '탑승 중'; cls = 'riding'; }
          else if (owned) { label = '탑승하기'; cls = 'own'; }
          else if (save.coins >= b.cost) { label = Arcade.fmtNumber(b.cost) + ' 🪙 구매'; cls = 'buy'; }
          else { label = Arcade.fmtNumber(b.cost) + ' 🪙'; cls = 'locked'; }
          h += '<div class="fs-shop-card' + (riding ? ' riding' : '') + (owned ? ' owned' : '') + '">' +
            '<span class="fs-shop-ico" aria-hidden="true">' + b.icon + '</span>' +
            '<div class="fs-shop-info"><b>' + i + '단계 · ' + b.name + '</b>' +
            '<small>' + b.desc + '</small>' +
            '<small class="fs-shop-stat">STAGE ' + b.depth + ' ' + STAGES[b.depth - 1].name + ' · 장비 ×' + b.gearMul.toFixed(2) + ' · 점수 ×' + b.bonus.toFixed(2) + '</small></div>' +
            '<button class="btn fs-shop-buy ' + cls + '" type="button" data-boat="' + i + '"' + (owned && riding ? ' disabled' : '') + '>' + label + '</button>' +
            '</div>';
        }
        shopBoatsEl.innerHTML = h;

        var ih = '';
        for (var k = 0; k < ITEMS.length; k++) {
          var it = ITEMS[k];
          var itxt, icls, idis = '';
          var lv = save.items[it.id] || 0;
          var maxed = lv >= it.maxLv;
          if (maxed) { itxt = '최대 레벨 ✓'; icls = 'own'; idis = ' disabled'; }
          else {
            var c = it.costs[lv];
            itxt = Arcade.fmtNumber(c) + ' 🪙 구매';
            icls = save.coins >= c ? 'buy' : 'locked';
          }
          ih += '<div class="fs-shop-card' + (lv > 0 ? ' owned' : '') + '">' +
            '<span class="fs-shop-ico" aria-hidden="true">' + it.icon + '</span>' +
            '<div class="fs-shop-info"><b>' + it.name + (it.maxLv > 1 ? ' <em>Lv.' + lv + ' / ' + it.maxLv + '</em>' : (lv > 0 ? ' <em>보유 ✓</em>' : '')) + '</b>' +
            '<small>' + it.desc + '</small></div>' +
            '<button class="btn fs-shop-buy ' + icls + '" type="button" data-item="' + it.id + '"' + idis + '>' + itxt + '</button>' +
            '</div>';
        }
        shopItemsEl.innerHTML = ih;
      }

      shopBoatsEl.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-boat]');
        if (!btn) return;
        buyBoat(Number(btn.getAttribute('data-boat')));
        btn.blur();
      }, { signal: ac.signal });
      shopItemsEl.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-item]');
        if (!btn) return;
        buyItem(btn.getAttribute('data-item'));
        btn.blur();
      }, { signal: ac.signal });

      /* ── 업데이트 ─────────────────────────────────── */
      function update(dt) {
        var i;
        time += dt;
        if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) bannerEl.classList.remove('show'); }
        if (boatPop > 0) boatPop = Math.max(0, boatPop - dt * 2);

        // (옛 잠수함 연출 제거: diveK는 항상 0을 유지)

        for (i = 0; i < clouds.length; i++) {
          clouds[i].x += clouds[i].v * dt;
          if (clouds[i].x > W + 110) clouds[i].x = -110;
        }
        for (i = 0; i < birds.length; i++) {
          birds[i].x += birds[i].v * dt;
          if (birds[i].x > W + 40) birds[i].x = -40;
        }
        for (i = 0; i < ambient.length; i++) {
          var am = ambient[i];
          am.x += am.v * dt;
          if (am.v > 0 && am.x > W + 80) am.x = -80;
          if (am.v < 0 && am.x < -80) am.x = W + 80;
        }
        for (i = 0; i < bubbles.length; i++) {
          var bb = bubbles[i];
          bb.y -= bb.v * dt;
          bb.x += Math.sin(time * 1.4 + bb.ph) * 6 * dt;
          if (bb.y < WATER_Y + 10) { bb.y = H - 6; bb.x = rand(40, W - 40); }
        }
        for (i = 0; i < snow.length; i++) {
          var sn = snow[i];
          sn.y += sn.v * dt;
          sn.x += Math.sin(time * 1.1 + sn.ph) * 14 * dt;
          if (sn.y > H) { sn.y = -4; sn.x = rand(0, W); }
        }
        for (i = ripples.length - 1; i >= 0; i--) {
          ripples[i].t += dt;
          if (ripples[i].t > ripples[i].life) ripples.splice(i, 1);
        }
        for (i = splashes.length - 1; i >= 0; i--) {
          var spl = splashes[i];
          spl.t += dt; spl.vy += 520 * dt; spl.x += spl.vx * dt; spl.y += spl.vy * dt;
          if (spl.t >= spl.life) splashes.splice(i, 1);
        }

        stateT += dt;
        if (reelTick > 0) reelTick -= dt;
        var tip = boatDef().rodTip;

        if (state === 'casting') {
          var k = Math.min(1, stateT / 0.62);
          bobber.x = lerp(bobber.fromX, bobber.tx, k);
          bobber.y = lerp(bobber.fromY, bobber.ty, k) - Math.sin(k * Math.PI) * 140;
          if (k >= 1) startWaiting();
        } else if (state === 'waiting') {
          bobber.x = bobber.tx;
          bobber.y = bobber.ty + Math.sin(time * 3.2) * 2;
          rippleT -= dt;
          if (rippleT <= 0) { rippleT = 0.7; addRipple(bobber.tx, bobber.ty, 26); }
          var txx = bobber.tx + shadow.dir * 52 + Math.sin(time * 2.1) * 14;
          var tyy = bobber.ty + 26;
          shadow.x += (txx - shadow.x) * Math.min(1, dt * 1.5);
          shadow.y += (tyy - shadow.y) * Math.min(1, dt * 1.5);
          /* 2026-12-25: 찌(내 쪽)로 다가올수록 실루엣이 점점 커진다 */
          var sProg = clamp(1 - Math.abs(txx - shadow.x) / (shadow.d0 || 1), 0, 1);
          shadow.s = (shadow.baseS || shadow.s) * (0.72 + 0.44 * sProg);
          waitT -= dt;
          if (waitT <= 0) startBite();
        } else if (state === 'bite') {
          bobber.x = bobber.tx;
          bobber.y = bobber.ty + 8 + Math.sin(time * 26) * 2.5;
          rippleT -= dt;
          if (rippleT <= 0) { rippleT = 0.22; addRipple(bobber.tx, bobber.ty, 44); }
          // 0.95초 안에 누르면 챔질 보너스, 놓쳐도 자동으로 걸린다
          if (stateT > 0.95) hookFish(false);
        } else if (state === 'fight' && fight) {
          var f = fight;
          var b = boatDef();
          var pul = f.gear / Math.max(0.3, f.power);
          f.phaseT -= dt;
          if (f.phaseT <= 0) {
            if (f.phase === 'calm') {
              f.phase = 'pull';
              f.phaseT = rand(0.72, 1.12) * (0.92 + RARITY_RANK[fish.rarity] * 0.06) / Math.sqrt(Math.max(0.5, pul));
              f.kick = 1;
              addRipple(bobber.tx, bobber.ty, 48);
              addRipple(bobber.tx, bobber.ty, 30);
            } else {
              f.phase = 'calm';
              f.phaseT = rand(1.1, 1.8);
              f.power *= 0.94;   // 버틸수록 지쳐 약해진다
            }
          }
          var pulling = f.phase === 'pull';
          var vis = fightVisuals();
          bobber.x = vis.bx + (pulling ? Math.sin(time * 22) * 5 : 0) + (reelHeld ? Math.sin(time * 9) * 1.5 : 0);
          bobber.y = vis.by + Math.sin(time * (pulling ? 20 : 6)) * (pulling ? 3.5 : 2);
          bobber.rx = vis.bx; bobber.ry = vis.by;
          rippleT -= dt;
          if (rippleT <= 0) { rippleT = pulling ? 0.2 : 0.42; addRipple(vis.bx + (pulling ? rand(-14, 14) : 0), vis.by, pulling ? 48 : 28); }
          /* 감거나 버티는 동안 찌 주변 물보라 (버틸 때 더 거세게) */
          splashT -= dt;
          if (splashT <= 0 && (reelHeld || pulling)) {
            splashT = reelHeld ? (pulling ? 0.055 : 0.085) : 0.17;
            spawnSplash(vis.bx + rand(-12, 12), vis.by + rand(-2, 4), (reelHeld || pulling) ? 3 : 2, pulling ? 1.25 : 0.8);
          }
          if (reelHeld) {
            if (reelTick <= 0) { reelTick = 0.085; SND.play('reel'); }
            var tensionGain = (pulling ? 1.02 : 0.40) * (0.42 + 0.58 / Math.max(0.35, pul));
            f.tension += tensionGain * dt;
            var gain = pulling ? 0.05 : 0.30;
            f.dist -= dt * gain * clamp(pul, 0.16, 1.6) * (1 + 0.05 * itemLv('reel'));
            if (pulling && f.dist < 0.10) f.dist = 0.10;   // 버티는 동안에는 끝까지 못 끌어올림
          } else {
            f.tension -= dt * (0.40 + 0.09 * itemLv('reel')) * (pulling ? 0.62 : 1.15);
            f.dist += dt * 0.05 * clamp(f.power / f.gear, 0.35, 1.8) * (pulling ? 1.7 : 0.55);
          }
          if (f.kick > 0) f.kick = Math.max(0, f.kick - dt * 4);
          f.tension = clamp(f.tension, 0, f.cap + 0.25);
          if (f.tension > f.maxTension) f.maxTension = f.tension;
          if (f.dist > 1.04) f.dist = 1.04;
          if (f.dist < 0) f.dist = 0;
          if (f.tension >= f.cap) {
            failCatch('줄이 끊어졌어요! 더 좋은 낚싯대·릴이 필요해요');
          } else if (f.dist <= 0.015) {
            catchFish(f.maxTension < f.cap * 0.72);
          }
        } else if (state === 'result') {
          bobber.x = (bobber.rx != null) ? bobber.rx : bobber.tx;
          bobber.y = ((bobber.ry != null) ? bobber.ry : bobber.ty) + Math.sin(time * 3.2) * 2;
          if (stateT > 3.2) toIdle();
        } else if (state === 'fail') {
          bobber.x = bobber.tx;
          bobber.y = bobber.ty + Math.sin(time * 3.2) * 2;
          if (stateT > 1.25) toIdle();
        } else {
          bobber.x = tip.x + 4;
          bobber.y = Math.max(tip.y + 54, WATER_Y + 2) + Math.sin(time * 3) * 3;
        }
      }

      /* ── 그리기 도우미 ─────────────────────────────── */
      function drawCloud(c) {
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.scale(c.s, c.s);
        ctx.fillStyle = 'rgba(255,255,255,.92)';
        ctx.beginPath();
        ctx.arc(0, 0, 24, 0, TAU);
        ctx.arc(24, 6, 18, 0, TAU);
        ctx.arc(-24, 8, 16, 0, TAU);
        ctx.arc(6, -12, 18, 0, TAU);
        ctx.fill();
        ctx.restore();
      }

      /* ── 어종별 실제 모양 물고기 렌더러 (2026-12-27 fs2) ─────────────────
         FISH 24종 각각 고유의 몸통·지느러미·무늬·눈을 100단위(코끝 +46, 꼬리 -56) 캔버스로 그린다.
         drawSpeciesFish(g, id, x, y, len, facing, alpha, phase) — phase로 꼬리 흔들기 */
      var drawSpeciesFish = (function () {
  'use strict';
  var TAU = Math.PI * 2;
  var FIT = {
    ray: 0.82, octopus: 0.80, mandarin: 0.92, seabream: 0.93, carp: 0.94, goldcarp: 0.94,
    giantcarp: 0.94, abyss: 0.9, catking: 0.92, giantsquid: 0.88, humpback: 0.97, orca: 0.97,
    greatwhite: 0.96, blueshark: 0.97, bass: 0.96, catfish: 0.96
  };

  function lgrad(g, y0, y1, stops) {
    var gr = g.createLinearGradient(0, y0, 0, y1);
    for (var i = 0; i < stops.length; i++) gr.addColorStop(stops[i][0], stops[i][1]);
    return gr;
  }
  /* Catmull-Rom → 부드러운 곡선 */
  function smooth(g, pts, move) {
    if (move !== false) g.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length - 1; i++) {
      var p0 = pts[i - 1], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      g.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6,
        p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
    }
  }
  function bodyPath(g, top, bot) {
    g.beginPath();
    smooth(g, top);
    smooth(g, bot.slice().reverse(), false);
    g.closePath();
  }
  function fillBody(g, top, bot, fill, edge, ew) {
    bodyPath(g, top, bot);
    g.fillStyle = fill; g.fill();
    if (edge !== false) { g.lineWidth = ew || 0.7; g.strokeStyle = edge || 'rgba(8,20,32,.42)'; g.stroke(); }
  }
  function clipBody(g, top, bot, fn) {
    g.save(); bodyPath(g, top, bot); g.clip(); fn(); g.restore();
  }
  /* 직선/곡선 다각형 지느러미 */
  function fin(g, pts, fill, edge) {
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath();
    g.fillStyle = fill; g.fill();
    if (edge !== false) { g.lineWidth = 0.6; g.strokeStyle = edge || 'rgba(8,20,32,.3)'; g.stroke(); }
  }
  function finSmooth(g, pts, fill, edge) {
    g.beginPath(); smooth(g, pts); g.closePath();
    g.fillStyle = fill; g.fill();
    if (edge !== false) { g.lineWidth = 0.6; g.strokeStyle = edge || 'rgba(8,20,32,.3)'; g.stroke(); }
  }
  function rays(g, x0, y0, x1, y1, n, col, lw) {
    g.save(); g.strokeStyle = col; g.lineWidth = lw || 0.5;
    for (var i = 0; i < n; i++) {
      var k = (i + 1) / (n + 1);
      g.beginPath(); g.moveTo(x0, y0 + (y1 - y0) * k); g.lineTo(x0 - 1.5, y1 + (y1 - y0) * 0.9 + (y0 - y1) * k); g.stroke();
    }
    g.restore();
  }
  function dot(g, x, y, r, col) { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  function eye(g, x, y, r, iris) {
    dot(g, x, y, r, '#f7f7f2');
    dot(g, x, y, r * 0.8, iris || '#ffd76a');
    dot(g, x + r * 0.08, y, r * 0.46, '#0a0f1c');
    dot(g, x - r * 0.28, y - r * 0.3, r * 0.22, 'rgba(255,255,255,.92)');
  }
  /* 꼬리 흔들기: 꼬리뿌리(x) 중심 회전 래퍼 */
  function withTail(g, sw, pivotX, amp, fn) {
    g.save(); g.translate(pivotX, 0); g.rotate(sw * amp); g.translate(-pivotX, 0); fn(); g.restore();
  }
  /* 부드러운 촉수/리본(가변 두께) — Catmull-Rom 샘플 반환 */
  function crSample(pts, n) {
    var out = [], m = pts.length;
    for (var k = 0; k < n; k++) {
      var t = k / (n - 1) * (m - 1);
      var i = Math.min(m - 2, Math.floor(t));
      var u = t - i, u2 = u * u, u3 = u2 * u;
      var p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(m - 1, i + 2)];
      var x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * u + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * u2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * u3);
      var y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * u + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * u2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * u3);
      out.push([x, y]);
    }
    return out;
  }
  function ribbon(g, pts, w0, w1, fill, n) {
    var s = crSample(pts, n || 22), L = [], R = [], i;
    for (i = 0; i < s.length; i++) {
      var a = s[Math.max(0, i - 1)], b = s[Math.min(s.length - 1, i + 1)];
      var dx = b[0] - a[0], dy = b[1] - a[1], dl = Math.sqrt(dx * dx + dy * dy) || 1;
      var w = (w0 + (w1 - w0) * (i / (s.length - 1))) * 0.5;
      L.push([s[i][0] - dy / dl * w, s[i][1] + dx / dl * w]);
      R.push([s[i][0] + dy / dl * w, s[i][1] - dx / dl * w]);
    }
    g.beginPath(); g.moveTo(L[0][0], L[0][1]);
    for (i = 1; i < L.length; i++) g.lineTo(L[i][0], L[i][1]);
    for (i = R.length - 1; i >= 0; i--) g.lineTo(R[i][0], R[i][1]);
    g.closePath(); g.fillStyle = fill; g.fill();
    return s;
  }
  /* 비늘 아치 무늬 (몸통 클립 안에서 호출) */
  function scaleRows(g, x0, x1, y0, y1, step, col, lw) {
    g.save(); g.strokeStyle = col; g.lineWidth = lw || 0.6;
    var row = 0;
    for (var y = y0; y <= y1; y += step * 0.78, row++) {
      for (var x = x0 + (row % 2) * step * 0.5; x <= x1; x += step) {
        g.beginPath(); g.arc(x, y, step * 0.62, Math.PI * 0.5, Math.PI * 1.5); g.stroke();
      }
    }
    g.restore();
  }

  var ART = {};

  /* 1. 피라미 — 가늘고 은빛, 옆줄 따라 짙은 청록 세로띠 */
  ART.minnow = function (g, sw) {
    var top = [[46, 0], [41, -5], [28, -9], [8, -11], [-12, -9], [-30, -4]];
    var bot = [[46, 0], [41, 4], [28, 8], [8, 10], [-12, 8.5], [-30, 4]];
    withTail(g, sw, -30, 0.34, function () {
      fin(g, [[-28, -4], [-36, -5.5], [-56, -14], [-47, -1], [-56, 12], [-36, 4.5], [-28, 4]], '#8c9a6a');
      g.save(); g.strokeStyle = 'rgba(30,40,20,.4)'; g.lineWidth = 0.5;
      for (var i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-32, -3 + i * 1.5); g.lineTo(-52, -10 + i * 4.6); g.stroke(); }
      g.restore();
    });
    fin(g, [[4, -10], [-1, -21], [-10, -21], [-13, -9]], '#7c8a5c');
    fin(g, [[-14, 9], [-19, 17], [-26, 15], [-24, 8]], '#7c8a5c');
    fillBody(g, top, bot, lgrad(g, -11, 10, [[0, '#485a30'], [0.36, '#8f9f80'], [0.52, '#d7e0dc'], [1, '#f6f8f4']]));
    clipBody(g, top, bot, function () {
      g.fillStyle = '#243340'; g.beginPath();
      g.moveTo(34, -1.2); g.quadraticCurveTo(0, -4, -32, -2.4); g.lineTo(-32, 1.6); g.quadraticCurveTo(0, 0.6, 32, 1.6); g.closePath(); g.fill();
      g.fillStyle = 'rgba(70,140,190,.6)'; g.beginPath();
      g.moveTo(32, -1); g.quadraticCurveTo(0, -3.6, -32, -2); g.lineTo(-32, -0.8); g.quadraticCurveTo(0, -2.2, 32, -0.1); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(-30, 3, 60, 2);
    });
    bodyPath(g, top, bot); g.lineWidth = 0.6; g.strokeStyle = 'rgba(8,20,32,.4)'; g.stroke();
    g.strokeStyle = 'rgba(20,30,20,.55)'; g.lineWidth = 0.7;
    g.beginPath(); g.moveTo(29, -7); g.quadraticCurveTo(25, 0, 29, 7); g.stroke();
    fin(g, [[25, 5], [15, 12], [9, 10], [22, 3]], 'rgba(180,195,170,.85)');
    eye(g, 36, -3, 3.3, '#e2c24a');
    g.strokeStyle = 'rgba(20,25,15,.8)'; g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(46, 0.6); g.lineTo(41, 1.8); g.stroke();
  };

  /* 2. 붕어 — 둥글넓적한 몸, 황금빛 큰 비늘, 긴 rounded 등지느러미 */
  ART.carp = function (g, sw) {
    var top = [[46, 0], [41, -10], [30, -19], [12, -24], [-8, -22], [-24, -13], [-30, -5]];
    var bot = [[46, 0], [42, 9], [32, 18], [14, 23], [-6, 21], [-22, 14], [-30, 5]];
    withTail(g, sw, -30, 0.26, function () {
      fin(g, [[-28, -5], [-38, -8], [-56, -15], [-47, -1], [-55, 13], [-38, 7], [-28, 5]], '#c09043');
      g.save(); g.strokeStyle = 'rgba(90,55,10,.4)'; g.lineWidth = 0.5;
      for (var i = 0; i < 6; i++) { g.beginPath(); g.moveTo(-31, -4 + i * 1.6); g.lineTo(-52, -12 + i * 4.8); g.stroke(); }
      g.restore();
    });
    finSmooth(g, [[12, -20], [8, -31], [-6, -34], [-18, -28], [-19, -15]], '#c99a4c');
    fin(g, [[-19, 17], [-25, 24], [-31, 19], [-26, 14]], '#c99a4c');
    fin(g, [[-2, 20], [-8, 27], [-18, 22], [-8, 18]], '#bd8f45');
    fillBody(g, top, bot, lgrad(g, -24, 23, [[0, '#6b5a30'], [0.34, '#a98f47'], [0.62, '#dcc485'], [1, '#f8eed3']]));
    clipBody(g, top, bot, function () {
      scaleRows(g, 34, -30, -22, 22, 6.2, 'rgba(70,45,10,.3)', 0.6);
      g.strokeStyle = 'rgba(60,40,10,.3)'; g.lineWidth = 0.7;
      g.beginPath(); g.moveTo(33, -1); g.quadraticCurveTo(0, 2, -30, -1); g.stroke();
      g.fillStyle = 'rgba(255,250,225,.28)'; g.beginPath(); g.ellipse(6, 12, 26, 7, 0.05, 0, TAU); g.fill();
    });
    bodyPath(g, top, bot); g.lineWidth = 0.7; g.strokeStyle = 'rgba(40,28,8,.45)'; g.stroke();
    g.strokeStyle = 'rgba(50,35,10,.5)'; g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(31, -11); g.quadraticCurveTo(25, 0, 31, 11); g.stroke();
    fin(g, [[24, 12], [12, 21], [4, 19], [16, 9]], 'rgba(200,150,70,.9)');
    eye(g, 37, -4, 4.0, '#e7bd45');
    g.strokeStyle = 'rgba(40,25,10,.85)'; g.lineWidth = 0.9;
    g.beginPath(); g.moveTo(46, 1); g.quadraticCurveTo(43, 3, 40, 3.2); g.stroke();
  };

  /* 3. 메기 — 넓적한 머리, 긴 수염, 꼬리까지 이어진 뒷지느러미 */
  ART.catfish = function (g, sw) {
    var top = [[45, -2], [41, -9], [30, -13], [12, -13], [-8, -11], [-30, -6]];
    var bot = [[45, 2], [41, 5], [30, 10], [12, 14], [-8, 13], [-30, 6]];
    withTail(g, sw, -30, 0.24, function () {
      finSmooth(g, [[-28, -6], [-40, -10], [-51, -7], [-56, 0], [-51, 8], [-40, 11], [-28, 6]], '#5b5940');
    });
    fin(g, [[-2, 13], [-10, 21], [-22, 22], [-31, 14], [-30, 6], [-16, 12]], '#4c4a34');
    fin(g, [[12, -13], [8, -21], [2, -20], [0, -12]], '#4c4a34');
    fin(g, [[-19, -10], [-23, -15], [-28, -9]], '#4c4a34');
    fillBody(g, top, bot, lgrad(g, -13, 14, [[0, '#33301f'], [0.45, '#514b36'], [0.8, '#8c8464'], [1, '#a9a07f']]));
    clipBody(g, top, bot, function () {
      g.fillStyle = 'rgba(28,24,14,.45)';
      var bl = [[28, -6, 5, 3], [14, -5, 6, 3.4], [-2, -3, 6, 3.6], [-18, -3, 5, 3], [22, 6, 4, 2.6], [4, 8, 5, 2.6], [-14, 7, 4, 2.2]];
      for (var i = 0; i < bl.length; i++) { g.beginPath(); g.ellipse(bl[i][0], bl[i][1], bl[i][2], bl[i][3], 0.2, 0, TAU); g.fill(); }
      g.fillStyle = 'rgba(240,236,210,.16)'; g.beginPath(); g.ellipse(10, 9, 22, 4, 0, 0, TAU); g.fill();
    });
    bodyPath(g, top, bot); g.lineWidth = 0.7; g.strokeStyle = 'rgba(10,10,5,.45)'; g.stroke();
    /* 수염 4가닥 */
    ribbon(g, [[44, 3], [53, 9], [42, 18], [20, 22]], 1.7, 0.5, '#2e2a1a');
    ribbon(g, [[44, 1], [56, 3], [60, 13]], 1.5, 0.4, '#2e2a1a');
    ribbon(g, [[44, 4], [52, 12], [47, 19]], 1.3, 0.4, '#2e2a1a');
    ribbon(g, [[45, -2], [54, -6], [58, -1]], 1.2, 0.4, '#2e2a1a');
    g.strokeStyle = 'rgba(10,8,4,.8)'; g.lineWidth = 0.9;
    g.beginPath(); g.moveTo(45, -1); g.quadraticCurveTo(36, 4, 27, 4); g.stroke();
    eye(g, 36, -5, 2.5, '#c9a23c');
  };

  /* 4. 고등어 — 청록 등에 검은 물결 줄무늬, 은빛 배, 노란 작은 지느러미(핀렛) */
  ART.mackerel = function (g, sw) {
    var top = [[46, 0], [41, -8], [27, -14], [6, -16], [-14, -13], [-30, -5]];
    var bot = [[46, 0], [41, 6], [27, 11], [6, 13], [-14, 11], [-30, 5]];
    withTail(g, sw, -30, 0.3, function () {
      fin(g, [[-28, -4], [-36, -6], [-58, -16], [-45, 0], [-58, 15], [-36, 5], [-28, 4]], '#3a7288');
    });
    fin(g, [[16, -13], [12, -25], [6, -25], [2, -14]], '#2f6b84');
    fin(g, [[-6, -13], [-8, -21], [-14, -20], [-14, -12]], '#2f6b84');
    fin(g, [[-8, 12], [-11, 19], [-16, 18], [-15, 11]], '#2f6b84');
    for (var fi = 0; fi < 5; fi++) {
      var fx = -19 - fi * 2.4;
      fin(g, [[fx, -10 - fi * 0.2], [fx - 1.2, -15 - fi * 0.3], [fx - 2.2, -9 - fi * 0.2]], '#ffdf6b');
      fin(g, [[fx, 9 - fi * 0.1], [fx - 1.2, 13 - fi * 0.2], [fx - 2.2, 8 - fi * 0.1]], '#ffdf6b');
    }
    fillBody(g, top, bot, lgrad(g, -16, 13, [[0, '#17506d'], [0.34, '#2a7a93'], [0.56, '#c7d7df'], [1, '#f5f9fb']]));
    clipBody(g, top, bot, function () {
      g.strokeStyle = '#0d3144'; g.lineWidth = 1.7; g.lineCap = 'round';
      for (var i = 0; i < 14; i++) {
        var x = 30 - i * 4.3;
        g.beginPath(); g.moveTo(x + 1.5, -15.5); g.quadraticCurveTo(x - 1.2, -7, x, -0.5); g.stroke();
      }
      g.lineCap = 'butt';
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 0.6;
      g.beginPath(); g.moveTo(30, 2); g.quadraticCurveTo(0, 5, -30, 2); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(-28, 5, 56, 6);
    });
    bodyPath(g, top, bot); g.lineWidth = 0.7; g.strokeStyle = 'rgba(8,25,40,.45)'; g.stroke();
    g.strokeStyle = 'rgba(10,35,50,.55)'; g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(30, -9); g.quadraticCurveTo(25, 0, 30, 9); g.stroke();
    fin(g, [[23, 7], [12, 11], [6, 8], [18, 4]], 'rgba(60,130,150,.9)');
    eye(g, 37, -3.5, 3.8, '#dfe9ec');
    g.strokeStyle = 'rgba(8,25,40,.85)'; g.lineWidth = 0.9;
    g.beginPath(); g.moveTo(46, 0.5); g.lineTo(41, 1.6); g.stroke();
  };

  /* 5. 배스(큰입배스) — 큰 입, 올리브 몸, 옆구리 검은 톱니 띠, 이중 등지느러미 */
  ART.bass = function (g, sw) {
    var top = [[46, 3], [42, -5], [30, -13], [10, -17], [-12, -14], [-30, -6]];
    var bot = [[46, 3], [43, 10], [30, 15], [10, 17], [-12, 15], [-30, 6]];
    withTail(g, sw, -30, 0.26, function () {
      fin(g, [[-28, -4], [-36, -7], [-55, -13], [-48, -1], [-55, 12], [-36, 6], [-28, 4]], '#5d7a3b');
    });
    /* 스파이니 등지느러미(5가시) + 부드러운 뒷등 */
    fin(g, [[20, -12], [17, -25], [14, -17], [11, -27], [8, -18], [5, -28], [2, -17], [0, -25], [-3, -14]], '#4c6a2e');
    finSmooth(g, [[-2, -14], [-5, -24], [-12, -23], [-20, -14]], '#5d7a3b');
    fin(g, [[-13, 15], [-17, 23], [-26, 22], [-27, 14]], '#5d7a3b');
    fillBody(g, top, bot, lgrad(g, -17, 17, [[0, '#38531f'], [0.36, '#64823c'], [0.68, '#b5c288'], [1, '#eef0d6']]));
    clipBody(g, top, bot, function () {
      g.fillStyle = 'rgba(26,40,16,.82)';
      g.beginPath();
      g.moveTo(39, -1.5);
      for (var i = 0; i < 16; i++) {
        var x0 = 39 - i * 4.4, x1 = x0 - 4.4;
        g.lineTo(x0 - 2.2, -4.6 + (i % 2 ? 1.2 : 0));
        g.lineTo(x1, -2.6 + (i % 3 ? 0.6 : 1.6));
      }
      g.lineTo(-31, 2.2);
      g.lineTo(-31, 0.4);
      for (i = 15; i >= 0; i--) { var xx0 = 39 - i * 4.4; g.lineTo(xx0 - 2.2, 1.2 + (i % 2 ? -1 : 0.6)); g.lineTo(xx0, 0.2); }
      g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.ellipse(6, 11, 26, 5, 0, 0, TAU); g.fill();
    });
    bodyPath(g, top, bot); g.lineWidth = 0.7; g.strokeStyle = 'rgba(15,25,8,.5)'; g.stroke();
    /* 큰 입 */
    g.fillStyle = '#4a1e1a'; g.beginPath(); g.moveTo(46, 3); g.lineTo(36, 0.2); g.lineTo(29, 3.6); g.lineTo(34, 7.4); g.lineTo(43, 6.4); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(15,20,8,.8)'; g.lineWidth = 0.9;
    g.beginPath(); g.moveTo(46, 3); g.lineTo(36, 0.2); g.lineTo(28, 4); g.stroke();
    g.beginPath(); g.moveTo(30, -12); g.quadraticCurveTo(24, 0, 30, 10); g.stroke();
    fin(g, [[22, 8], [12, 15], [6, 12], [18, 5]], 'rgba(110,140,80,.9)');
    eye(g, 37, -4, 3.7, '#e2b94a');
  };

  /* 6. 송어 — 날렵한 송어과, 핑크빛 옆줄, 검은 점 + 붉은 점, 지방지느러미 */
  ART.trout = function (g, sw) {
    var top = [[46, 0], [41, -6], [27, -11], [6, -13], [-14, -11], [-30, -4]];
    var bot = [[46, 0], [41, 5], [27, 9], [6, 11], [-14, 10], [-30, 4]];
    withTail(g, sw, -30, 0.3, function () {
      fin(g, [[-28, -3.5], [-36, -6], [-54, -12], [-48, -0.5], [-54, 11], [-36, 5.5], [-28, 3.5]], '#6f7a4c');
      g.fillStyle = 'rgba(26,32,20,.55)';
      for (var i = 0; i < 6; i++) dot(g, -34 - i * 3.4, -6 + i * 1.8 + (i % 2) * 2, 0.8, 'rgba(26,32,20,.55)');
    });
    fin(g, [[10, -11], [6, -22], [-2, -22], [-4, -10]], '#66713f');
    finSmooth(g, [[-16, -10], [-20, -15], [-25, -9]], '#66713f');
    fin(g, [[-14, 10], [-18, 17], [-24, 16], [-24, 9]], '#66713f');
    fillBody(g, top, bot, lgrad(g, -13, 11, [[0, '#56622f'], [0.36, '#7f8e55'], [0.62, '#cfc59c'], [1, '#f5efdc']]));
    clipBody(g, top, bot, function () {
      g.fillStyle = 'rgba(228,118,130,.72)';
      g.beginPath(); g.moveTo(34, -2); g.quadraticCurveTo(0, -3, -32, -2); g.lineTo(-32, 3.2); g.quadraticCurveTo(0, 4, 34, 1.6); g.closePath(); g.fill();
      var dk = [[34, -7], [28, -9], [22, -6], [16, -10], [10, -7], [4, -11], [-2, -8], [-8, -10], [-14, -7], [-20, -9], [-26, -5], [26, -3.5], [14, -3], [2, -4], [-10, -3], [-22, -3]];
      for (var i = 0; i < dk.length; i++) dot(g, dk[i][0], dk[i][1], 0.85, 'rgba(26,32,18,.75)');
      var rd = [[30, -1], [21, 0.4], [12, -1.6], [3, 0.6], [-6, -1], [-16, 0.2], [-24, -1.4]];
      for (i = 0; i < rd.length; i++) dot(g, rd[i][0], rd[i][1], 1.05, 'rgba(212,68,58,.88)');
      g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(-24, 5, 46, 4);
    });
    bodyPath(g, top, bot); g.lineWidth = 0.65; g.strokeStyle = 'rgba(15,22,10,.45)'; g.stroke();
    g.strokeStyle = 'rgba(20,28,12,.55)'; g.lineWidth = 0.7;
    g.beginPath(); g.moveTo(29, -8); g.quadraticCurveTo(25, 0, 29, 8); g.stroke();
    fin(g, [[24, 5], [14, 11], [8, 9], [20, 3]], 'rgba(150,160,110,.9)');
    eye(g, 37, -3, 3.1, '#e3c052');
    g.strokeStyle = 'rgba(20,25,12,.85)'; g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(46, 0.5); g.lineTo(40, 1.8); g.stroke();
  };

  /* 7. 쏘가리 — 노란 몸에 검은 호랑이 얼룩, 가시등지느러미, 큰 입 */
  ART.mandarin = function (g, sw) {
    var top = [[45, 2], [41, -6], [30, -15], [10, -20], [-12, -17], [-30, -7]];
    var bot = [[45, 2], [42, 11], [32, 17], [10, 20], [-12, 17], [-30, 7]];
    withTail(g, sw, -30, 0.24, function () {
      finSmooth(g, [[-27, -5], [-42, -10], [-53, -1], [-53, 3], [-42, 11], [-27, 5]], '#c99a2e');
      g.fillStyle = 'rgba(40,28,10,.6)'; g.beginPath(); g.ellipse(-40, 0, 7, 6, 0, 0, TAU); g.fill();
    });
    /* 가시등지느러미: 뾰족한 가시 6개 */
    for (var sp = 0; sp < 6; sp++) {
      var sx = 19 - sp * 4.3;
      fin(g, [[sx + 2, -13], [sx - 1.5, -29 - (sp % 2) * 2], [sx - 3, -12]], '#b98a24');
    }
    finSmooth(g, [[-5, -14], [-10, -25], [-18, -23], [-22, -11]], '#c99a2e');
    fin(g, [[-12, 16], [-18, 24], [-26, 22], [-27, 13]], '#c99a2e');
    fillBody(g, top, bot, lgrad(g, -20, 20, [[0, '#a8761c'], [0.42, '#d9a330'], [0.8, '#f0cf78'], [1, '#f8e7b0']]));
    clipBody(g, top, bot, function () {
      g.fillStyle = 'rgba(38,28,12,.86)';
      var bl = [[30, -7, 6, 4, 0.4], [17, -10, 7.5, 4.4, -0.2], [3, -3, 6.5, 8, 0.3], [-12, -8, 6.5, 5, 0.2], [26, 7, 5, 3.2, 0.2], [8, 9, 6, 3.6, -0.1], [-10, 9, 5.5, 3.4, 0.3], [20, -1, 4.4, 2.8, 0.5]];
      for (var i = 0; i < bl.length; i++) { g.beginPath(); g.ellipse(bl[i][0], bl[i][1], bl[i][2], bl[i][3], bl[i][4], 0, TAU); g.fill(); }
      g.fillStyle = 'rgba(255,240,180,.28)'; g.beginPath(); g.ellipse(2, 13, 22, 4, 0, 0, TAU); g.fill();
    });
    bodyPath(g, top, bot); g.lineWidth = 0.7; g.strokeStyle = 'rgba(40,28,8,.55)'; g.stroke();
    /* 큰 입(위로 향한) */
    g.fillStyle = '#4a220e'; g.beginPath(); g.moveTo(45, 2); g.lineTo(34, -0.2); g.lineTo(28, 3); g.lineTo(42, 7); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(40,25,8,.9)'; g.lineWidth = 0.9;
    g.beginPath(); g.moveTo(45, 2); g.lineTo(34, -0.2); g.lineTo(27, 3.4); g.stroke();
    g.beginPath(); g.moveTo(30, -14); g.quadraticCurveTo(25, 0, 31, 12); g.stroke();
    fin(g, [[22, 9], [12, 18], [4, 16], [16, 6]], 'rgba(200,150,50,.92)');
    eye(g, 35, -6, 4.5, '#f2c84a');
  };

  /* 8. 참돔 — 붉은 도미, 깊은 타원형 몸, 검은 점 + 청록 반짝이 */
  ART.seabream = function (g, sw) {
    var top = [[46, -1], [42, -11], [31, -20], [12, -24], [-10, -21], [-26, -11], [-30, -5]];
    var bot = [[46, -1], [43, 9], [33, 17], [13, 21], [-8, 19], [-24, 13], [-30, 5]];
    withTail(g, sw, -30, 0.26, function () {
      fin(g, [[-28, -4], [-36, -7], [-55, -15], [-47, -1], [-55, 13], [-36, 6], [-28, 4]], '#d95c72');
    });
    for (var sp = 0; sp < 5; sp++) {
      var sx = 16 - sp * 3.6;
      fin(g, [[sx + 1.6, -18], [sx - 1, -30], [sx - 2.6, -17]], '#c44f66');
    }
    finSmooth(g, [[-2, -20], [-8, -31], [-18, -26], [-22, -12]], '#d95c72');
    fin(g, [[-11, 17], [-15, 26], [-24, 24], [-25, 15]], '#d95c72');
    fin(g, [[-4, 19], [-9, 26], [-18, 22], [-9, 17]], '#d95c72');
    fillBody(g, top, bot, lgrad(g, -24, 21, [[0, '#c23a55'], [0.36, '#e5677f'], [0.64, '#f4a9b2'], [0.86, '#fbe1e1'], [1, '#fff5f4']]));
    clipBody(g, top, bot, function () {
      g.fillStyle = '#1c2c40'; g.beginPath(); g.ellipse(28, -3, 2.4, 4.4, 0.25, 0, TAU); g.fill();
      g.fillStyle = 'rgba(120,225,255,.85)';
      var ds = [[22, 2], [16, 4.5], [10, 3], [4, 6], [-2, 4], [-8, 7], [-14, 5], [-20, 6.5], [18, 9], [8, 10.5], [-4, 11], [-16, 10.5]];
      for (var i = 0; i < ds.length; i++) dot(g, ds[i][0], ds[i][1], 0.95, 'rgba(135,230,255,.85)');
      g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.ellipse(4, 12, 24, 5, 0, 0, TAU); g.fill();
    });
    bodyPath(g, top, bot); g.lineWidth = 0.7; g.strokeStyle = 'rgba(70,12,25,.5)'; g.stroke();
    g.strokeStyle = 'rgba(90,20,35,.55)'; g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(32, -11); g.quadraticCurveTo(26, 0, 32, 11); g.stroke();
    fin(g, [[24, 9], [12, 17], [0, 18], [14, 8]], 'rgba(225,105,125,.92)');
    eye(g, 36, -5, 4.1, '#f3d06a');
    g.strokeStyle = 'rgba(70,15,25,.85)'; g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(46, -0.5); g.lineTo(41, 1.4); g.stroke();
  };

  /* 9. 삼치 — 아주 길고 날렵한 은빛 몸, 세로 줄무늬, 날카로운 이빨, 노란 핀렛 */
  ART.spanish = function (g, sw) {
    var top = [[47, 0], [41, -4], [27, -8], [7, -10], [-14, -8], [-30, -4]];
    var bot = [[47, 0], [42, 3], [27, 7], [7, 9], [-14, 8], [-30, 4]];
    withTail(g, sw, -30, 0.32, function () {
      fin(g, [[-28, -3], [-36, -5], [-57, -15], [-44, 0], [-57, 15], [-36, 5], [-28, 3]], '#4f7fa6');
    });
    fin(g, [[16, -8], [14, -18], [8, -18], [4, -9]], '#37688f');
    fin(g, [[-4, -8], [-6, -15], [-12, -14], [-13, -8]], '#37688f');
    fin(g, [[-6, 8], [-9, 14], [-15, 13], [-14, 8]], '#37688f');
    for (var fi = 0; fi < 6; fi++) {
      var fx = -18 - fi * 2.2;
      fin(g, [[fx, -7.6 + fi * 0.3], [fx - 1, -12.4 + fi * 0.3], [fx - 2, -7 + fi * 0.3]], '#ffdf6b');
      fin(g, [[fx, 7 - fi * 0.15], [fx - 1, 11.2 - fi * 0.15], [fx - 2, 6.4 - fi * 0.15]], '#ffdf6b');
    }
    fillBody(g, top, bot, lgrad(g, -10, 9, [[0, '#103a66'], [0.32, '#2a6a9e'], [0.52, '#b9cfdb'], [0.72, '#eef4f7'], [1, '#ffffff']]));
    clipBody(g, top, bot, function () {
      g.strokeStyle = 'rgba(12,45,80,.78)'; g.lineWidth = 0.9;
      for (var i = 0; i < 28; i++) {
        var x = 36 - i * 2.5;
        g.beginPath(); g.moveTo(x, -10); g.lineTo(x - 0.4, 1.4); g.stroke();
      }
      g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(-30, 3, 66, 5);
    });
    bodyPath(g, top, bot); g.lineWidth = 0.6; g.strokeStyle = 'rgba(8,25,45,.5)'; g.stroke();
    /* 이빨 */
    for (var t = 0; t < 6; t++) {
      var tx = 43 - t * 2.4;
      fin(g, [[tx, 0.6], [tx - 0.9, 3], [tx - 1.8, 0.9]], '#ffffff', false);
    }
    g.strokeStyle = 'rgba(8,25,45,.85)'; g.lineWidth = 0.9;
    g.beginPath(); g.moveTo(47, 0.4); g.lineTo(30, 1.6); g.stroke();
    g.beginPath(); g.moveTo(30, -7); g.quadraticCurveTo(27, 0, 30, 6); g.stroke();
    fin(g, [[24, 4], [16, 8], [10, 6], [20, 2]], 'rgba(70,125,160,.92)');
    eye(g, 39, -2.5, 3.2, '#e4edf0');
  };

  /* 10. 민물장어 — 뱀처럼 긴 몸, 꼬리까지 이어진 지느러미 */
  ART.eel = function (g, sw) {
    var N = 18, tops = [], bots = [], i, t, xs = [], yc = [], hh = [];
    for (i = 0; i < N; i++) {
      t = i / (N - 1);
      var x = 46 - t * 100;
      var amp = 1.2 + 5.2 * Math.sin(Math.PI * Math.min(1, t * 1.05));
      var y = Math.sin(t * 5.4 - sw * 1.1) * amp;
      var h = 6.0 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.9)), 0.8) + 0.6;
      if (t < 0.12) h = 3.4 * (t / 0.12) + h * 0.5;
      xs.push(x); yc.push(y); hh.push(h);
      tops.push([x, y - h]); bots.push([x, y + h]);
    }
    /* 꼬리까지 이어진 등·뒷지느러미 */
    var ft = [], fb = [];
    for (i = 6; i < N; i++) { ft.push([xs[i], yc[i] - hh[i] - 2.6]); fb.push([xs[i], yc[i] + hh[i] + 2.6]); }
    g.beginPath(); smooth(g, ft); smooth(g, fb.slice().reverse(), false); g.closePath();
    g.fillStyle = '#3a3a22'; g.fill();
    bodyPath(g, tops, bots);
    g.fillStyle = lgrad(g, -10, 10, [[0, '#30301c'], [0.42, '#4a4828'], [0.68, '#9a8c55'], [1, '#cfc08a']]);
    g.fill();
    clipBody(g, tops, bots, function () {
      g.fillStyle = 'rgba(240,225,170,.3)';
      g.beginPath(); g.moveTo(40, 2); for (i = 0; i < N; i++) g.lineTo(xs[i], yc[i] + hh[i] * 0.4); g.lineTo(xs[0], 1); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(30,28,14,.35)'; g.lineWidth = 0.55;
      for (i = 0; i < 14; i++) {
        var k = 0.12 + i * 0.06;
        g.beginPath(); g.moveTo(46 - k * 100, Math.sin(k * 5.4 - sw * 1.1) * (1.2 + 5.2 * Math.sin(Math.PI * k * 1.05)) - 5);
        g.lineTo(46 - (k + 0.02) * 100, Math.sin((k + 0.02) * 5.4 - sw * 1.1) * (1.2 + 5.2 * Math.sin(Math.PI * k * 1.05)) + 5); g.stroke();
      }
    });
    bodyPath(g, tops, bots); g.lineWidth = 0.6; g.strokeStyle = 'rgba(12,12,5,.55)'; g.stroke();
    /* 가슴지느러미 */
    g.save(); g.translate(33, yc[2] + 1); g.rotate(0.4);
    g.fillStyle = '#57522f'; g.beginPath(); g.ellipse(0, 0, 4.4, 2.6, 0, 0, TAU); g.fill(); g.restore();
    eye(g, 40, yc[1] - 1, 2.1, '#d8be58');
    g.strokeStyle = 'rgba(12,12,5,.8)'; g.lineWidth = 0.9;
    g.beginPath(); g.moveTo(46, yc[0] + 0.5); g.lineTo(41, yc[1] + 1); g.stroke();
  };

  /* 11. 연어 — 푸른빛 은회색 송어과, 핑크 옆띠, 검은 점, 지방지느러미, 살짝 갈고리 턱 */
  ART.salmon = function (g, sw) {
    var top = [[46, 0], [41, -7], [27, -13], [6, -15], [-14, -12], [-30, -5]];
    var bot = [[46, 0], [42, 6], [28, 11], [6, 13], [-14, 11], [-30, 5]];
    withTail(g, sw, -30, 0.3, function () {
      fin(g, [[-28, -4], [-36, -6], [-55, -14], [-48, -1], [-55, 12], [-36, 6], [-28, 4]], '#4a7590');
      for (var i = 0; i < 7; i++) dot(g, -35 - i * 2.8, -7 + i * 1.4 + (i % 2) * 2.5, 0.9, 'rgba(18,28,38,.7)');
    });
    fin(g, [[10, -12], [6, -24], [-2, -24], [-4, -11]], '#3f6c86');
    finSmooth(g, [[-16, -10], [-20, -15], [-25, -9]], '#3f6c86');
    fin(g, [[-14, 11], [-18, 18], [-24, 17], [-24, 10]], '#3f6c86');
    fillBody(g, top, bot, lgrad(g, -15, 13, [[0, '#2c5774'], [0.34, '#4f82a0'], [0.58, '#c3ccd0'], [0.8, '#eef2ef'], [1, '#ffffff']]));
    clipBody(g, top, bot, function () {
      g.fillStyle = 'rgba(235,140,155,.68)';
      g.beginPath(); g.moveTo(34, -1.4); g.quadraticCurveTo(0, -2.6, -32, -1.6); g.lineTo(-32, 3.6); g.quadraticCurveTo(0, 4.4, 34, 2.2); g.closePath(); g.fill();
      var dk = [[36, -6], [30, -8], [24, -5], [18, -9], [12, -6], [6, -10], [0, -7], [-6, -9], [-12, -6], [-18, -8], [-24, -4], [28, -2.6], [16, -2.4], [4, -3.2], [-8, -2.6], [-20, -2.4], [22, 3], [8, 4], [-8, 3.4], [-22, 2.8]];
      for (var i = 0; i < dk.length; i++) dot(g, dk[i][0], dk[i][1], 0.85, 'rgba(18,28,38,.72)');
      g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(-26, 6, 52, 4);
    });
    bodyPath(g, top, bot); g.lineWidth = 0.65; g.strokeStyle = 'rgba(10,25,38,.5)'; g.stroke();
    /* 갈고리 턱 */
    g.fillStyle = '#2c5774'; g.beginPath(); g.moveTo(45, 2.6); g.quadraticCurveTo(44, 5.4, 41, 4.4); g.lineTo(42, 2.4); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(10,25,38,.6)'; g.lineWidth = 0.7;
    g.beginPath(); g.moveTo(29, -10); g.quadraticCurveTo(25, 0, 29, 10); g.stroke();
    fin(g, [[24, 6], [12, 12], [6, 10], [20, 4]], 'rgba(90,130,150,.9)');
    eye(g, 37, -3, 3.2, '#e7cf6a');
    g.strokeStyle = 'rgba(10,25,38,.85)'; g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(46, 0.6); g.lineTo(40, 2); g.stroke();
  };

  /* 12. 철갑상어 — 뾰족한 주둥이, 5줄 골판(비늘), 상어식 꼬리, 4가닥 수염 */
  ART.sturgeon = function (g, sw) {
    var top = [[47, -3], [40, -7], [26, -10], [6, -11], [-14, -9], [-30, -4]];
    var bot = [[47, -1], [40, 1], [26, 6], [6, 9], [-14, 8], [-30, 4]];
    withTail(g, sw, -30, 0.24, function () {
      fin(g, [[-28, -4], [-42, -8], [-61, -21], [-51, -7], [-45, 3], [-50, 10], [-41, 7], [-28, 4]], '#5b6a6a');
    });
    fin(g, [[-14, -8], [-18, -17], [-24, -16], [-24, -7]], '#5b6a6a');
    fin(g, [[-16, 8], [-20, 14], [-26, 13], [-26, 7]], '#5b6a6a');
    fillBody(g, top, bot, lgrad(g, -11, 9, [[0, '#3f4d4d'], [0.45, '#6d7d7b'], [0.8, '#b8c2bb'], [1, '#dfe5dd']]));
    clipBody(g, top, bot, function () {
      g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(-26, 3, 50, 5);
    });
    bodyPath(g, top, bot); g.lineWidth = 0.7; g.strokeStyle = 'rgba(14,22,22,.55)'; g.stroke();
    /* 골판(비늘) — 등 1줄, 옆 2줄, 배 1줄 */
    g.fillStyle = '#eae4c8'; g.strokeStyle = 'rgba(50,62,62,.75)'; g.lineWidth = 0.45;
    var sx, i;
    for (i = 0; i < 5; i++) { sx = 20 - i * 9.5; g.beginPath(); g.moveTo(sx + 2.6, -9.4 + i * 0.5); g.lineTo(sx, -12.6 + i * 0.5); g.lineTo(sx - 2.6, -9.4 + i * 0.5); g.lineTo(sx, -7.4 + i * 0.5); g.closePath(); g.fill(); g.stroke(); }
    for (i = 0; i < 9; i++) { sx = 30 - i * 6.4; g.beginPath(); g.moveTo(sx + 2, -1.4); g.lineTo(sx, -3.2); g.lineTo(sx - 2, -1.4); g.lineTo(sx, 0.4); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(sx + 2, 3.6); g.lineTo(sx, 1.8); g.lineTo(sx - 2, 3.6); g.lineTo(sx, 5.4); g.closePath(); g.fill(); g.stroke(); }
    for (i = 0; i < 7; i++) { sx = 26 - i * 7; g.beginPath(); g.ellipse(sx, 7.8 - i * 0.4, 1.5, 0.8, 0, 0, TAU); g.fill(); g.stroke(); }
    /* 4가닥 수염 */
    g.strokeStyle = '#3a4444'; g.lineWidth = 0.7;
    g.beginPath(); g.moveTo(43, 1.2); g.quadraticCurveTo(41, 4.4, 39, 5); g.stroke();
    g.beginPath(); g.moveTo(41, 1.6); g.quadraticCurveTo(39, 4.6, 37, 5.2); g.stroke();
    g.beginPath(); g.moveTo(43, 0.8); g.quadraticCurveTo(45, 3.4, 44, 4.6); g.stroke();
    g.beginPath(); g.moveTo(41, 0.8); g.quadraticCurveTo(42, 3.2, 41, 4.4); g.stroke();
    fin(g, [[22, 7], [12, 13], [6, 11], [18, 5]], 'rgba(110,128,126,.92)');
    eye(g, 39, -4, 1.9, '#cfd8d2');
    g.strokeStyle = 'rgba(14,22,22,.8)'; g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(46.5, -1.4); g.lineTo(42, -0.4); g.stroke();
  };

  /* 13. 가오리 — 마름모 날개판, 채찍 꼬리 */
  ART.ray = function (g, sw) {
    var disc = [[34, 0], [22, -14], [2, -26], [-12, -20], [-24, -3], [-24, 0], [-24, 3], [-12, 20], [2, 26], [22, 14]];
    /* 꼬리 */
    g.save(); g.translate(-24, 0); g.rotate(sw * 0.16); g.translate(24, 0);
    ribbon(g, [[-23, 0], [-36, 1], [-48, 3], [-58, -1]], 3.4, 0.7, '#5d5748');
    fin(g, [[-27, -0.8], [-30, -4.6], [-33, -0.8]], '#4a4438');
    g.restore();
    g.beginPath(); smooth(g, disc); g.closePath();
    g.fillStyle = lgrad(g, -26, 26, [[0, '#5c5544'], [0.5, '#8e8570'], [1, '#c8bfa6']]);
    g.fill();
    g.save(); g.clip();
    g.fillStyle = 'rgba(236,228,204,.72)';
    var sp = [[20, -6, 1.5], [20, 6, 1.5], [13, -11, 1.9], [13, 11, 1.9], [4, -14, 2.1], [4, 14, 2.1], [-5, -11, 1.8], [-5, 11, 1.8], [14, -2, 1.2], [-10, -4, 1.3], [-10, 4, 1.3], [24, -1.5, 1], [24, 1.5, 1]];
    for (var i = 0; i < sp.length; i++) { g.beginPath(); g.ellipse(sp[i][0], sp[i][1], sp[i][2] * 1.3, sp[i][2], 0, 0, TAU); g.fill(); }
    g.fillStyle = 'rgba(40,36,26,.35)';
    for (i = 0; i < sp.length; i++) { g.beginPath(); g.ellipse(sp[i][0] + 2.4, sp[i][1] - 1.6, 1.2, 0.8, 0, 0, TAU); g.fill(); }
    g.fillStyle = 'rgba(255,250,235,.25)'; g.beginPath(); g.ellipse(0, 0, 16, 5, 0, 0, TAU); g.fill();
    g.restore();
    g.lineWidth = 0.7; g.strokeStyle = 'rgba(18,16,10,.55)';
    g.beginPath(); smooth(g, disc); g.closePath(); g.stroke();
    /* 눈 2개(위쪽) */
    dot(g, 22, -4.4, 2.3, '#d9d2bc'); dot(g, 22, -4.4, 1.3, '#15130d');
    dot(g, 22, 4.4, 2.3, '#d9d2bc'); dot(g, 22, 4.4, 1.3, '#15130d');
    g.strokeStyle = 'rgba(18,16,10,.6)'; g.lineWidth = 0.6;
    g.beginPath(); g.moveTo(29, -2); g.quadraticCurveTo(31, 0, 29, 2); g.stroke();
  };

  /* 14. 대왕 문어 — 둥근 머리주머니 + 8개 빨판 촉수 */
  ART.octopus = function (g, sw) {
    var arms = [
      [[14, 12], [0, 26], [-16, 32], [-32, 26]],
      [[12, 10], [-4, 18], [-18, 16], [-28, 8]],
      [[20, 12], [18, 28], [4, 38], [-10, 40]],
      [[26, 10], [36, 22], [46, 28], [56, 26]],
      [[28, 4], [42, 10], [54, 12], [62, 6]],
      [[10, 14], [-2, 28], [-20, 38], [-34, 34]],
      [[24, 12], [30, 26], [42, 36], [54, 36]],
      [[30, 0], [44, 2], [56, 0], [64, -4]]
    ];
    for (var i = 0; i < arms.length; i++) {
      var s = ribbon(g, arms[i], 7.2, 1.1, i % 2 ? '#8a4030' : '#a84e3a', 24);
      for (var k = 4; k < s.length - 2; k += 3) dot(g, s[k][0], s[k][1], 1.15, 'rgba(244,205,180,.9)');
    }
    /* 머리주머니(외투막) */
    g.save(); g.translate(20, -12); g.rotate(-0.32);
    g.beginPath(); g.ellipse(0, 0, 17, 13.5, 0, 0, TAU);
    g.fillStyle = lgrad(g, -14, 14, [[0, '#8f3e2e'], [0.45, '#b5563f'], [0.8, '#d0805f'], [1, '#e3a485']]);
    g.fill(); g.lineWidth = 0.7; g.strokeStyle = 'rgba(50,16,10,.55)'; g.stroke();
    g.fillStyle = 'rgba(70,24,14,.45)';
    g.beginPath(); g.ellipse(5, -4, 4, 2.4, 0.3, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(-4, 3, 5, 2.6, -0.2, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(-8, -5, 2.5, 1.6, 0.4, 0, TAU); g.fill();
    g.restore();
    /* 머리 연결부 */
    g.beginPath(); g.ellipse(21, 1, 10, 8, 0, 0, TAU); g.fillStyle = '#b5563f'; g.fill();
    g.lineWidth = 0.6; g.strokeStyle = 'rgba(50,16,10,.5)'; g.stroke();
    /* 눈 — 가로 슬릿 동공 */
    dot(g, 29, -3, 4.4, '#f6e4b4'); dot(g, 29, -3, 3.2, '#f0c04a');
    g.fillStyle = '#0c0a08'; g.beginPath(); g.ellipse(29.6, -3, 2.6, 1.1, 0, 0, TAU); g.fill();
    dot(g, 28, -4.6, 0.9, 'rgba(255,255,255,.9)');
  };

  /* 15. 참치 — 유선형 몸, 짙은 남색 등 + 은빛 배, 노란 핀렛 줄, 초승달 꼬리 */
  ART.tuna = function (g, sw) {
    var top = [[46, 0], [41, -9], [28, -15], [8, -17], [-12, -14], [-30, -5]];
    var bot = [[46, 0], [42, 7], [28, 12], [8, 14], [-12, 12], [-30, 5]];
    withTail(g, sw, -30, 0.3, function () {
      fin(g, [[-28, -4], [-36, -7], [-58, -17], [-45, 0], [-58, 15], [-36, 6], [-28, 4]], '#1c4670');
    });
    fin(g, [[14, -15], [10, -28], [2, -27], [-2, -15]], '#163a61');
    fin(g, [[-8, -14], [-10, -22], [-16, -21], [-16, -13]], '#1c4670');
    fin(g, [[-8, 12], [-10, 19], [-16, 18], [-16, 11]], '#1c4670');
    for (var fi = 0; fi < 7; fi++) {
      var fx = -19 - fi * 1.7;
      fin(g, [[fx, -12 + fi * 0.9], [fx - 0.8, -17.4 + fi * 1.0], [fx - 1.8, -11.4 + fi * 0.9]], '#ffd23d');
      fin(g, [[fx, 10.6 - fi * 0.7], [fx - 0.8, 15.4 - fi * 0.8], [fx - 1.8, 10 - fi * 0.6]], '#ffd23d');
    }
    fillBody(g, top, bot, lgrad(g, -17, 14, [[0, '#0f2b4c'], [0.34, '#1d4e7c'], [0.6, '#7ea3bd'], [0.78, '#dfe8ee'], [1, '#ffffff']]));
    clipBody(g, top, bot, function () {
      g.strokeStyle = 'rgba(200,220,232,.55)'; g.lineWidth = 0.55;
      for (var r = 0; r < 3; r++) for (var i = 0; i < 20; i++) {
        var x = 30 - i * 3, y = 5 + r * 2.6;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 0.8, y + 1.3); g.stroke();
      }
      g.fillStyle = 'rgba(255,214,90,.28)'; g.fillRect(-30, -1, 62, 2.2);
    });
    bodyPath(g, top, bot); g.lineWidth = 0.7; g.strokeStyle = 'rgba(6,18,32,.55)'; g.stroke();
    g.strokeStyle = 'rgba(8,24,42,.6)'; g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(30, -12); g.quadraticCurveTo(26, 0, 30, 11); g.stroke();
    fin(g, [[24, 7], [12, 14], [4, 13], [18, 5]], 'rgba(30,80,125,.92)');
    eye(g, 37, -4, 3.4, '#dfe9ee');
    g.strokeStyle = 'rgba(8,22,38,.85)'; g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(46, 0.6); g.lineTo(41, 1.7); g.stroke();
  };

  /* 16. 청상아리 — 날렵한 청회색 상어, 뾰족한 주둥이, 초승달 꼬리 */
  ART.blueshark = function (g, sw) {
    var top = [[48, -1], [43, -8], [29, -15], [6, -18], [-14, -15], [-30, -5]];
    var bot = [[48, 0], [43, 4], [28, 8], [6, 11], [-14, 10], [-30, 4]];
    withTail(g, sw, -30, 0.22, function () {
      fin(g, [[-28, -4], [-38, -8], [-60, -24], [-45, 0], [-52, 12], [-38, 6], [-28, 4]], '#2a5089');
    });
    fin(g, [[4, -17], [-1, -34], [-8, -32], [-10, -16]], '#26497e');
    fin(g, [[-22, -13], [-26, -19], [-29, -12]], '#2a5089');
    fin(g, [[-16, 10], [-20, 15], [-25, 13], [-23, 9]], '#2a5089');
    fillBody(g, top, bot, lgrad(g, -18, 11, [[0, '#1b3760'], [0.34, '#2f5b97'], [0.55, '#8fb0d2'], [0.68, '#eef3f8'], [1, '#ffffff']]));
    clipBody(g, top, bot, function () {
      g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(4, 9, 26, 3.6, 0, 0, TAU); g.fill();
    });
    bodyPath(g, top, bot); g.lineWidth = 0.65; g.strokeStyle = 'rgba(8,20,40,.55)'; g.stroke();
    /* 아가미 주름 5줄 */
    g.strokeStyle = 'rgba(8,20,40,.6)'; g.lineWidth = 0.7;
    for (var gl = 0; gl < 5; gl++) { g.beginPath(); g.moveTo(23 - gl * 1.8, -3 + gl * 0.4); g.lineTo(21.6 - gl * 1.8, 6 + gl * 0.3); g.stroke(); }
    /* 눈 */
    dot(g, 40, -4, 2.5, '#e9eef2'); dot(g, 40, -4, 1.5, '#0a0f18');
    /* 입 + 이빨 */
    g.strokeStyle = 'rgba(8,20,40,.85)'; g.lineWidth = 0.9;
    g.beginPath(); g.moveTo(47.6, 0.6); g.quadraticCurveTo(38, 4.6, 29, 4.4); g.stroke();
    for (var t = 0; t < 6; t++) { var tx = 42 - t * 2.2; fin(g, [[tx, 2.2 + t * 0.3], [tx - 0.9, 4.8 + t * 0.2], [tx - 1.8, 2.6 + t * 0.3]], '#ffffff', false); }
    fin(g, [[18, 8], [4, 17], [-6, 22], [2, 10]], '#2f5b97');
  };

  /* 17·18. 잉어(월척 잉어 / 황금 잉어) — 긴 몸, 큰 비늘, 수염 2쌍, 붉은 지느러미 */
  function carpBig(g, sw, pal) {
    var top = [[46, 0], [40, -10], [26, -17], [4, -20], [-16, -16], [-30, -6]];
    var bot = [[46, 0], [41, 9], [28, 16], [6, 19], [-14, 16], [-30, 6]];
    var finCol = pal.fin, finDark = pal.finDark;
    withTail(g, sw, -30, 0.26, function () {
      fin(g, [[-28, -5], [-36, -8], [-56, -16], [-47, -1], [-56, 14], [-36, 7], [-28, 5]], finCol);
      g.save(); g.strokeStyle = finDark; g.lineWidth = 0.55;
      for (var i = 0; i < 7; i++) { g.beginPath(); g.moveTo(-31, -4.6 + i * 1.6); g.lineTo(-52, -13 + i * 4.6); g.stroke(); }
      g.restore();
    });
    finSmooth(g, [[16, -17], [12, -29], [-2, -32], [-14, -26], [-18, -14]], finCol);
    g.save(); g.strokeStyle = finDark; g.lineWidth = 0.55;
    for (var r = 0; r < 6; r++) { g.beginPath(); g.moveTo(12 - r * 5.4, -18); g.lineTo(8 - r * 5.2, -29); g.stroke(); }
    g.restore();
    fin(g, [[-18, 16], [-24, 24], [-30, 17], [-25, 13]], finCol);
    fin(g, [[-2, 18], [-8, 26], [-18, 21], [-8, 16]], finCol);
    fillBody(g, top, bot, lgrad(g, -20, 19, pal.body));
    clipBody(g, top, bot, function () {
      if (pal.patches) {
        g.fillStyle = pal.patches[0]; g.beginPath(); g.ellipse(18, -11, 9, 5.5, 0.3, 0, TAU); g.fill();
        g.beginPath(); g.ellipse(-8, 8, 7.5, 5, -0.2, 0, TAU); g.fill();
        g.fillStyle = pal.patches[1]; g.beginPath(); g.ellipse(-18, -6, 6.5, 4.6, 0.2, 0, TAU); g.fill();
        g.beginPath(); g.ellipse(2, 2, 5, 3.6, 0.1, 0, TAU); g.fill();
      }
      /* 큰 비늘 아치 */
      scaleRows(g, 34, -30, -18, 18, 7.2, pal.scale, 0.75);
      /* 옆줄 */
      g.strokeStyle = pal.line; g.lineWidth = 0.8;
      for (var i = 0; i < 10; i++) {
        var x = 30 - i * 6.2;
        g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x - 3, 1.3, x - 6.2, 0); g.stroke();
      }
      g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.ellipse(4, 13, 26, 4.6, 0, 0, TAU); g.fill();
    });
    bodyPath(g, top, bot); g.lineWidth = 0.7; g.strokeStyle = 'rgba(45,28,8,.5)'; g.stroke();
    /* 수염 2쌍 */
    g.strokeStyle = pal.barbel; g.lineWidth = 1.1;
    g.beginPath(); g.moveTo(44.5, 2.6); g.quadraticCurveTo(51, 5, 55, 9); g.stroke();
    g.beginPath(); g.moveTo(44.5, 2); g.quadraticCurveTo(49, 9, 50, 13.5); g.stroke();
    g.strokeStyle = 'rgba(45,28,8,.6)'; g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(31, -11); g.quadraticCurveTo(26, 0, 31, 11); g.stroke();
    fin(g, [[20, 10], [10, 19], [2, 17], [14, 8]], pal.pect);
    eye(g, 37, -4, 3.6, pal.iris);
    g.strokeStyle = 'rgba(40,25,8,.85)'; g.lineWidth = 0.9;
    g.beginPath(); g.moveTo(46, 1); g.quadraticCurveTo(43, 3.2, 40, 3.2); g.stroke();
  }
  ART.giantcarp = function (g, sw) {
    carpBig(g, sw, {
      fin: '#c9572a', finDark: 'rgba(120,40,10,.55)',
      body: [[0, '#5a4720'], [0.32, '#94722c'], [0.58, '#cfa748'], [0.82, '#f0dfa8'], [1, '#fcf6dc']],
      scale: 'rgba(70,42,8,.38)', line: 'rgba(60,36,8,.5)', barbel: '#4a3212', pect: 'rgba(205,95,45,.92)', iris: '#e6bd45'
    });
  };
  ART.goldcarp = function (g, sw) {
    /* 금빛 후광 */
    var rg = g.createRadialGradient(6, 2, 4, 6, 2, 46);
    rg.addColorStop(0, 'rgba(255,222,110,.5)'); rg.addColorStop(1, 'rgba(255,222,110,0)');
    g.fillStyle = rg; g.beginPath(); g.arc(6, 2, 46, 0, TAU); g.fill();
    carpBig(g, sw, {
      fin: '#ffb347', finDark: 'rgba(200,110,10,.55)',
      body: [[0, '#e8951a'], [0.34, '#ffc933'], [0.64, '#ffe27a'], [0.86, '#fff3b6'], [1, '#fffbe6']],
      scale: 'rgba(170,100,0,.38)', line: 'rgba(160,95,0,.5)', barbel: '#a36b1a', pect: 'rgba(255,185,85,.95)', iris: '#f6d25a',
      patches: ['rgba(255,251,232,.92)', 'rgba(255,150,40,.85)']
    });
  };

  /* 19. 메기 대왕 — 거대한 머리와 입, 긴 수염, 짙은 얼룩 */
  ART.catking = function (g, sw) {
    var top = [[47, -3], [42, -12], [30, -16], [10, -15], [-10, -13], [-30, -7]];
    var bot = [[47, 3], [43, 8], [30, 14], [10, 18], [-10, 16], [-30, 7]];
    withTail(g, sw, -30, 0.22, function () {
      finSmooth(g, [[-28, -7], [-42, -12], [-54, -4], [-54, 3], [-42, 12], [-28, 7]], '#3b4433');
    });
    fin(g, [[-4, 17], [-12, 25], [-26, 24], [-34, 16], [-30, 7], [-14, 15]], '#343c2c');
    fin(g, [[14, -15], [10, -25], [2, -24], [0, -14]], '#343c2c');
    fin(g, [[-18, -12], [-23, -17], [-27, -10]], '#343c2c');
    fillBody(g, top, bot, lgrad(g, -16, 18, [[0, '#262c1e'], [0.42, '#3d4632'], [0.72, '#687358'], [1, '#9aa486']]));
    clipBody(g, top, bot, function () {
      g.fillStyle = 'rgba(18,22,12,.5)';
      var bl = [[30, -8, 6, 3.6], [16, -7, 7, 4], [0, -4, 7, 4.4], [-16, -4, 6, 3.6], [24, 7, 5, 3], [6, 10, 6, 3], [-12, 9, 5, 2.6]];
      for (var i = 0; i < bl.length; i++) { g.beginPath(); g.ellipse(bl[i][0], bl[i][1], bl[i][2], bl[i][3], 0.2, 0, TAU); g.fill(); }
      g.fillStyle = 'rgba(235,235,205,.16)'; g.beginPath(); g.ellipse(10, 12, 24, 4.4, 0, 0, TAU); g.fill();
    });
    bodyPath(g, top, bot); g.lineWidth = 0.7; g.strokeStyle = 'rgba(8,10,5,.55)'; g.stroke();
    /* 거대한 수염 */
    ribbon(g, [[45, 4], [58, 10], [44, 24], [12, 30]], 2.2, 0.6, '#1c1e12');
    ribbon(g, [[45, 2], [63, 0], [68, 14]], 1.9, 0.5, '#1c1e12');
    ribbon(g, [[45, 5], [55, 17], [48, 26]], 1.6, 0.4, '#1c1e12');
    ribbon(g, [[46, -2.6], [56, -8], [61, -2]], 1.5, 0.4, '#1c1e12');
    /* 큰 입 */
    g.fillStyle = '#301612'; g.beginPath(); g.moveTo(47, 0); g.quadraticCurveTo(36, 6.4, 24, 5.4); g.lineTo(26, 2.4); g.quadraticCurveTo(36, 2.4, 46, -1.6); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(8,10,5,.85)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(47, 0); g.quadraticCurveTo(36, 6.4, 24, 5.4); g.stroke();
    eye(g, 37, -6, 3.0, '#c9b04a');
  };

  /* 20. 백상아리 — 육중한 몸, 뾰족한 회색 등 / 흰 배, 큰 삼각 등지느러미, 톱니 이빨 */
  ART.greatwhite = function (g, sw) {
    var top = [[48, -2], [43, -10], [30, -19], [6, -23], [-16, -18], [-30, -6]];
    var bot = [[48, 1], [43, 7], [28, 13], [6, 17], [-16, 14], [-30, 6]];
    withTail(g, sw, -30, 0.2, function () {
      fin(g, [[-28, -5], [-36, -9], [-60, -27], [-44, 0], [-50, 14], [-36, 7], [-28, 6]], '#4a5c6b');
    });
    fin(g, [[8, -22], [2, -41], [-8, -39], [-12, -20]], '#43545f');
    fin(g, [[-22, -15], [-26, -22], [-30, -15]], '#4a5c6b');
    fin(g, [[-14, 14], [-18, 20], [-24, 18], [-20, 12]], '#4a5c6b');
    fin(g, [[-22, 13], [-26, 18], [-30, 12]], '#4a5c6b');
    fillBody(g, top, bot, lgrad(g, -23, 17, [[0, '#38485a'], [0.36, '#5a6e80'], [0.5, '#8999a8'], [0.56, '#e9eff4'], [0.66, '#f8fbfd'], [1, '#ffffff']]));
    clipBody(g, top, bot, function () {
      g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.ellipse(6, 14, 26, 4, 0, 0, TAU); g.fill();
    });
    bodyPath(g, top, bot); g.lineWidth = 0.7; g.strokeStyle = 'rgba(8,16,26,.55)'; g.stroke();
    /* 아가미 주름 */
    g.strokeStyle = 'rgba(8,16,26,.6)'; g.lineWidth = 0.75;
    for (var gl = 0; gl < 5; gl++) { g.beginPath(); g.moveTo(24 - gl * 1.9, -5 + gl * 0.6); g.lineTo(22.6 - gl * 1.9, 8 + gl * 0.2); g.stroke(); }
    /* 입 + 이빨 */
    g.strokeStyle = 'rgba(8,16,26,.85)'; g.lineWidth = 1.1;
    g.beginPath(); g.moveTo(47.4, 2.4); g.quadraticCurveTo(38, 9, 27, 10); g.stroke();
    for (var t = 0; t < 7; t++) { var tx = 43 - t * 2.3; fin(g, [[tx, 4.2 + t * 0.55], [tx - 1, 7.6 + t * 0.45], [tx - 2, 4.6 + t * 0.55]], '#ffffff', false); }
    fin(g, [[20, 11], [6, 22], [-8, 30], [0, 14]], '#4a5c6b');
    dot(g, 40, -4, 2.2, '#e9eef2'); dot(g, 40, -4, 1.3, '#080c12');
  };

  /* 21. 대왕 오징어 — 긴 외투막 + 삼각 날개, 큰 눈, 8짧은 팔 + 2긴 촉수 */
  ART.giantsquid = function (g, sw) {
    /* 날개(뒤쪽 삼각) */
    finSmooth(g, [[-22, -10], [-34, -21], [-47, -15], [-48, 0], [-47, 14], [-34, 20], [-22, 10]], '#d68693');
    /* 외투막 */
    var mtop = [[22, -10], [8, -12], [-8, -11], [-24, -8], [-38, -4], [-46, 0]];
    var mbot = [[22, 10], [8, 12], [-8, 11], [-24, 8], [-38, 4], [-46, 0]];
    fillBody(g, mtop, mbot, lgrad(g, -12, 12, [[0, '#7e3248'], [0.4, '#b55d70'], [0.72, '#dc8e9c'], [1, '#f3cfd4']]));
    clipBody(g, mtop, mbot, function () {
      g.fillStyle = 'rgba(110,40,60,.4)';
      var sp = [[12, -4, 2.6, 1.6], [2, 4, 2.8, 1.6], [-8, -5, 2.4, 1.4], [-18, 3, 2.6, 1.4], [-28, -2, 2, 1.2]];
      for (var i = 0; i < sp.length; i++) { g.beginPath(); g.ellipse(sp[i][0], sp[i][1], sp[i][2], sp[i][3], 0.2, 0, TAU); g.fill(); }
    });
    bodyPath(g, mtop, mbot); g.lineWidth = 0.7; g.strokeStyle = 'rgba(60,18,30,.55)'; g.stroke();
    /* 머리 */
    g.beginPath(); g.ellipse(23, 0, 8, 9.4, 0, 0, TAU); g.fillStyle = '#c26c7e'; g.fill();
    g.lineWidth = 0.6; g.strokeStyle = 'rgba(60,18,30,.5)'; g.stroke();
    /* 팔 8 + 긴 촉수 2 */
    var arms = [
      [[28, 4], [38, 11], [49, 14], [56, 9]],
      [[28, 6], [37, 17], [46, 22], [54, 24]],
      [[29, 2], [41, 4], [52, 3], [59, -2]],
      [[28, -3], [40, -5], [51, -4], [57, 2]],
      [[26, 7], [30, 19], [39, 27], [47, 28]],
      [[26, -6], [30, -17], [39, -23], [47, -22]],
      [[28, 8], [34, 20], [30, 28], [24, 32]]
    ];
    for (var i = 0; i < arms.length; i++) {
      var s = ribbon(g, arms[i], 4.2, 0.9, i % 2 ? '#b55d70' : '#d17f8f', 18);
      for (var k = 3; k < s.length - 1; k += 3) dot(g, s[k][0], s[k][1], 0.75, 'rgba(250,222,210,.85)');
    }
    /* 긴 촉수 */
    var t1 = ribbon(g, [[29, 5], [46, 15], [62, 24], [74, 21]], 3.0, 0.7, '#c26c7e', 22);
    dot(g, 72, 21.4, 2.2, '#e6a4ae'); dot(g, 68, 23, 1.8, '#e6a4ae');
    var t2 = ribbon(g, [[29, -3], [47, -9], [64, -15], [76, -10]], 3.0, 0.7, '#c26c7e', 22);
    dot(g, 74, -10.6, 2.2, '#e6a4ae'); dot(g, 70, -13, 1.8, '#e6a4ae');
    /* 큰 눈 */
    dot(g, 25, -0.5, 5.0, '#f4eedc'); dot(g, 25, -0.5, 3.4, '#d8c060');
    dot(g, 25.6, -0.5, 2.3, '#0c0a0a'); dot(g, 24.2, -2, 1.0, 'rgba(255,255,255,.9)');
  };

  /* 22. 전설의 심해어 — 아귀형 심해 몬스터, 거대한 이빨턱, 빛나는 미끼 */
  ART.abyss = function (g, sw) {
    var top = [[44, -6], [38, -16], [22, -23], [0, -24], [-20, -18], [-32, -8]];
    var bot = [[44, -6], [40, 8], [30, 18], [10, 24], [-12, 20], [-28, 10], [-32, 2]];
    withTail(g, sw, -30, 0.24, function () {
      finSmooth(g, [[-28, -6], [-40, -13], [-52, -3], [-52, 3], [-40, 13], [-28, 7]], '#123144');
    });
    /* 등 가시줄 */
    for (var i = 0; i < 5; i++) {
      var sx = 10 - i * 5.6;
      fin(g, [[sx + 2, -19 + i * 0.6], [sx - 4, -33 + i * 1.2], [sx - 2.4, -17 + i * 0.6]], '#10364a');
    }
    finSmooth(g, [[18, 10], [8, 19], [0, 17], [10, 8]], '#14455a');
    fillBody(g, top, bot, lgrad(g, -24, 24, [[0, '#0b1f2e'], [0.35, '#11374b'], [0.62, '#18506a'], [0.85, '#0d2839'], [1, '#081826']]));
    clipBody(g, top, bot, function () {
      /* 발광 점 */
      var gs = [[26, -2, 1.6], [16, 2, 1.8], [4, 0, 1.8], [-8, 4, 1.7], [-20, 2, 1.5], [10, 10, 1.5], [-4, 12, 1.5], [-18, 10, 1.4], [22, -10, 1.3], [2, -12, 1.3], [-14, -8, 1.2]];
      for (var i = 0; i < gs.length; i++) {
        dot(g, gs[i][0], gs[i][1], gs[i][2] * 2.4, 'rgba(90,235,255,.22)');
        dot(g, gs[i][0], gs[i][1], gs[i][2], '#9ff6ff');
      }
      g.fillStyle = 'rgba(120,230,255,.14)'; g.beginPath(); g.ellipse(0, 4, 30, 9, 0, 0, TAU); g.fill();
    });
    bodyPath(g, top, bot); g.lineWidth = 0.8; g.strokeStyle = 'rgba(2,10,18,.7)'; g.stroke();
    /* 벌린 큰 입 */
    g.fillStyle = '#2a0a18'; g.beginPath(); g.moveTo(44, -5); g.lineTo(18, 3); g.lineTo(16, 12); g.lineTo(40, 10); g.closePath(); g.fill();
    /* 위·아래 송곳니 */
    for (var t = 0; t < 5; t++) {
      var tx = 40 - t * 4.6;
      fin(g, [[tx, 0 + t * 0.8], [tx - 2.2, 6 + t * 0.3], [tx - 4, 1 + t * 0.7]], '#e9f6ff', false);
    }
    for (t = 0; t < 4; t++) {
      var bx = 36 - t * 5.2;
      fin(g, [[bx, 10 - t * 0.2], [bx - 2.2, 4.6 - t * 0.2], [bx - 4.4, 10.4 - t * 0.2]], '#d9eefc', false);
    }
    g.strokeStyle = 'rgba(2,10,18,.85)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(44, -5); g.lineTo(18, 3); g.stroke();
    /* 눈 */
    dot(g, 34, -9, 4.4, '#f6e9a8'); dot(g, 34.6, -9, 2.0, '#0a0a10'); dot(g, 33, -10.6, 1.2, 'rgba(255,255,255,.9)');
    /* 미끼(발광 루어) */
    g.strokeStyle = '#2d7a8c'; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(33, -20); g.quadraticCurveTo(48, -36, 60, -30); g.stroke();
    var rg = g.createRadialGradient(60, -30, 1, 60, -30, 16);
    rg.addColorStop(0, 'rgba(190,255,240,.95)'); rg.addColorStop(0.35, 'rgba(110,240,220,.5)'); rg.addColorStop(1, 'rgba(110,240,220,0)');
    g.fillStyle = rg; g.beginPath(); g.arc(60, -30, 16, 0, TAU); g.fill();
    dot(g, 60, -30, 3.6, '#eafff8'); dot(g, 60, -30, 2.2, '#7ff6ff');
  };

  /* 23. 범고래 — 검은 몸, 흰 배·흰 눈점, 등지느러미, 흰 안장무늬 */
  ART.orca = function (g, sw) {
    var top = [[46, -2], [42, -12], [30, -18], [6, -20], [-16, -16], [-30, -5]];
    var bot = [[46, 2], [42, 10], [28, 16], [6, 18], [-16, 15], [-30, 5]];
    withTail(g, sw, -30, 0.2, function () {
      finSmooth(g, [[-28, -4], [-40, -12], [-56, -16], [-50, -2], [-50, 3], [-56, 14], [-40, 12], [-28, 4]], '#12161f');
    });
    fin(g, [[1, -19], [-4, -38], [-13, -36], [-13, -17]], '#12161f');
    fillBody(g, top, bot, lgrad(g, -20, 18, [[0, '#1c2638'], [0.42, '#141a25'], [1, '#0b0f16']]), 'rgba(0,0,0,.5)');
    clipBody(g, top, bot, function () {
      /* 흰 배 */
      g.fillStyle = '#f2f6fa';
      g.beginPath(); g.moveTo(45, 5); g.quadraticCurveTo(34, 15, 14, 17); g.quadraticCurveTo(-6, 17, -22, 10); g.lineTo(-26, 7); g.quadraticCurveTo(-4, 12, 14, 12); g.quadraticCurveTo(32, 11, 43, 3); g.closePath(); g.fill();
      /* 흰 눈점 */
      g.fillStyle = '#f2f6fa'; g.beginPath(); g.ellipse(31, -8, 6.2, 2.7, -0.28, 0, TAU); g.fill();
      /* 회색 안장무늬 */
      g.fillStyle = 'rgba(96,110,130,.8)'; g.beginPath(); g.ellipse(-15, -12.4, 6.5, 2.4, 0.1, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,255,.1)'; g.beginPath(); g.ellipse(8, -15, 26, 3.4, 0, 0, TAU); g.fill();
    });
    bodyPath(g, top, bot); g.lineWidth = 0.7; g.strokeStyle = 'rgba(0,0,0,.6)'; g.stroke();
    /* 가슴 지느러미 */
    finSmooth(g, [[20, 10], [12, 20], [0, 24], [-4, 18], [8, 10]], '#12161f');
    dot(g, 37, -3, 2.2, '#f2f6fa'); dot(g, 37.3, -3, 1.3, '#0a0c10');
    g.strokeStyle = 'rgba(240,246,250,.5)'; g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(46, 1); g.quadraticCurveTo(38, 5.4, 31, 5); g.stroke();
  };

  /* 24. 혹등고래 — 긴 가슴지느러미, 배 주름, 넓은 꼬리, 머리 혹 */
  ART.humpback = function (g, sw) {
    var top = [[46, -4], [42, -16], [28, -24], [4, -26], [-18, -20], [-30, -6]];
    var bot = [[46, 4], [44, 14], [30, 22], [6, 25], [-16, 20], [-30, 7]];
    withTail(g, sw, -30, 0.18, function () {
      finSmooth(g, [[-28, -5], [-40, -14], [-56, -18], [-48, -2], [-48, 2], [-56, 16], [-40, 12], [-28, 5]], '#2c4560');
    });
    fin(g, [[-12, -19], [-16, -27], [-22, -24], [-24, -18]], '#2a425c');
    fillBody(g, top, bot, lgrad(g, -26, 25, [[0, '#22364c'], [0.34, '#34506c'], [0.56, '#5d7b98'], [0.76, '#bfcedd'], [0.9, '#e8eff5'], [1, '#f6f9fb']]));
    clipBody(g, top, bot, function () {
      /* 배 주름(목주름) */
      g.strokeStyle = 'rgba(40,70,100,.4)'; g.lineWidth = 0.8;
      for (var i = 0; i < 6; i++) {
        g.beginPath(); g.moveTo(43 - i * 0.4, 9 + i * 2.4); g.quadraticCurveTo(24, 17 + i * 1.5, 0, 21 + i * 0.8); g.stroke();
      }
      /* 머리 혹(결절) */
      var kn = [[41, -13, 1.6], [37, -18, 1.5], [33, -21.4, 1.4], [28, -23.4, 1.3], [43, -8, 1.4], [23, -24.6, 1.2]];
      for (i = 0; i < kn.length; i++) { dot(g, kn[i][0], kn[i][1], kn[i][2], '#3e5a78'); dot(g, kn[i][0] - 0.4, kn[i][1] - 0.4, kn[i][2] * 0.5, 'rgba(180,205,228,.55)'); }
      g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.ellipse(8, -19, 28, 4, 0, 0, TAU); g.fill();
    });
    bodyPath(g, top, bot); g.lineWidth = 0.7; g.strokeStyle = 'rgba(8,20,36,.55)'; g.stroke();
    /* 긴 가슴지느러미(흰색) */
    g.beginPath();
    g.moveTo(20, 11); g.quadraticCurveTo(10, 22, -8, 30); g.quadraticCurveTo(-24, 35, -27, 30);
    g.quadraticCurveTo(-20, 30, -8, 25); g.quadraticCurveTo(6, 19, 14, 9); g.closePath();
    g.fillStyle = '#eef3f8'; g.fill(); g.lineWidth = 0.7; g.strokeStyle = 'rgba(40,60,86,.55)'; g.stroke();
    /* 지느러미 앞가장자리 혹 */
    dot(g, 16, 15, 1.2, '#eef3f8'); dot(g, 11, 20, 1.2, '#eef3f8'); dot(g, 5, 24, 1.1, '#eef3f8');
    dot(g, 38, -6, 1.6, '#0d1520'); dot(g, 37.4, -6.4, 0.6, 'rgba(255,255,255,.85)');
    g.strokeStyle = 'rgba(8,20,36,.7)'; g.lineWidth = 0.9;
    g.beginPath(); g.moveTo(46, 0); g.quadraticCurveTo(36, 4.4, 29, 2.4); g.stroke();
  };

  function drawFallback(g, sw) {
    g.beginPath(); g.ellipse(0, 0, 40, 14, 0, 0, TAU); g.fillStyle = '#3a6a8e'; g.fill();
    withTail(g, sw, -34, 0.3, function () {
      fin(g, [[-32, -4], [-36, -14], [-56, -10], [-50, 0], [-56, 10], [-36, 12], [-32, 4]], '#3a6a8e');
    });
    dot(g, 28, -3, 3.2, '#fff');
  }


  function drawSpeciesFish(g, id, x, y, len, facing, alpha, phase) {
    var fn = ART[id] || drawFallback;
    var s = len * (FIT[id] || 1) / 100;
    g.save();
    g.translate(x, y);
    g.scale(facing * s, s);
    if (alpha !== undefined && alpha !== null) g.globalAlpha *= alpha;
    var sw = Math.sin(phase || 0);
    g.lineJoin = 'round'; g.lineCap = 'round';
    fn(g, sw);
    g.restore();
  }
  return drawSpeciesFish;
})();


      /* ── 탈것 · 선박 그리기 (0 갯바위 → 5 군함, 단계마다 확실히 커진다) ── */
      function drawWakeFoam(x0, x1, y, t, alpha) {
        // 배 뒤쪽에 남는 흰 물보라
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,' + (alpha || 0.72) + ')';
        for (var i = 0; i < 6; i++) {
          var k = (t * 0.85 + i * 0.18) % 1;
          var wx = lerp(x0, x1, k);
          var r = 10 - k * 4.5;
          if (r <= 0.5) continue;
          ctx.beginPath();
          ctx.ellipse(wx, y + Math.sin(t * 6 + i * 1.7) * 2.6, r * 1.25, r * 0.46, 0, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }
      function drawWaterlineFoam(x0, x1, y, t, count) {
        // 수면에 닿은 배 밑동 둘레의 잔물결
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,.85)';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        var n = count || 6;
        for (var i = 0; i < n; i++) {
          var fx = lerp(x0, x1, n > 1 ? i / (n - 1) : 0) + Math.sin(t * 2.1 + i * 1.3) * 5;
          var fy = y + Math.sin(t * 2.5 + i * 0.9) * 1.6;
          ctx.beginPath();
          ctx.moveTo(fx - 14, fy + 3);
          ctx.quadraticCurveTo(fx, fy - 4, fx + 14, fy + 3);
          ctx.stroke();
        }
        ctx.lineCap = 'butt';
        ctx.restore();
      }

      function drawBoat(time) {
        var lv = save.boat;
        var bob = Math.sin(time * 1.7) * 2.2;
        var y = WATER_Y + bob;
        var pop = 1 + boatPop * 0.12;

        if (lv === 0) {
          /* ── 0단계: 갯바위 — 바다에 솟은 돌섬 위에서 낚시 시작 ── */
          ctx.save(); ctx.translate(120, y); ctx.scale(pop, pop); ctx.translate(-120, -y);
          // 물속에 잠긴 바위 밑동
          var uw0 = ctx.createLinearGradient(0, y, 0, y + 100);
          uw0.addColorStop(0, '#4e6480'); uw0.addColorStop(1, '#17304e');
          ctx.fillStyle = uw0;
          ctx.beginPath();
          ctx.moveTo(8, y + 2);
          ctx.quadraticCurveTo(22, y + 56, 62, y + 88);
          ctx.quadraticCurveTo(126, y + 106, 190, y + 86);
          ctx.quadraticCurveTo(232, y + 58, 244, y + 2);
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = 'rgba(10,26,48,.6)'; ctx.lineWidth = 2.5; ctx.stroke();
          ctx.strokeStyle = 'rgba(12,30,56,.45)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(70, y + 30); ctx.quadraticCurveTo(110, y + 48, 172, y + 36); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(88, y + 60); ctx.quadraticCurveTo(126, y + 78, 178, y + 62); ctx.stroke();
          // 옆에 솟은 작은 돌 두 개
          ctx.fillStyle = '#6c7888'; ctx.strokeStyle = '#2a3446'; ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(230, y + 4); ctx.quadraticCurveTo(238, y - 14, 254, y - 17);
          ctx.quadraticCurveTo(270, y - 12, 275, y + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(-4, y + 4); ctx.quadraticCurveTo(2, y - 11, 17, y - 13);
          ctx.quadraticCurveTo(30, y - 8, 35, y + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
          // 바위 본체 (물 위로 솟은 큰 돌)
          var rock0 = function () {
            ctx.beginPath();
            ctx.moveTo(14, y + 4);
            ctx.quadraticCurveTo(20, y - 22, 46, y - 32);
            ctx.quadraticCurveTo(56, y - 44, 72, y - 42);
            ctx.lineTo(150, y - 44);
            ctx.quadraticCurveTo(170, y - 38, 186, y - 26);
            ctx.quadraticCurveTo(224, y - 16, 241, y + 4);
            ctx.closePath();
          };
          rock0(); ctx.fillStyle = '#8491a0'; ctx.fill();
          ctx.strokeStyle = '#2a3446'; ctx.lineWidth = 3; ctx.stroke();
          // 햇빛 받는 윗면
          ctx.fillStyle = '#aebac9';
          ctx.beginPath();
          ctx.moveTo(50, y - 39);
          ctx.quadraticCurveTo(60, y - 46, 74, y - 43);
          ctx.lineTo(148, y - 45);
          ctx.quadraticCurveTo(164, y - 40, 176, y - 31);
          ctx.quadraticCurveTo(120, y - 23, 50, y - 39);
          ctx.closePath(); ctx.fill();
          // 오른쪽 그늘면
          ctx.fillStyle = 'rgba(36,50,74,.30)';
          ctx.beginPath();
          ctx.moveTo(150, y - 42);
          ctx.quadraticCurveTo(190, y - 34, 238, y + 2);
          ctx.lineTo(166, y + 2);
          ctx.quadraticCurveTo(176, y - 22, 150, y - 42);
          ctx.closePath(); ctx.fill();
          // 돌 결 · 금 간 틈
          ctx.strokeStyle = 'rgba(30,42,62,.55)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(92, y - 36); ctx.lineTo(84, y - 8); ctx.lineTo(96, y + 2); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(128, y - 38); ctx.lineTo(134, y - 16); ctx.lineTo(122, y - 2); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(44, y - 20); ctx.lineTo(60, y - 10); ctx.stroke();
          ctx.lineCap = 'butt';
          // 이끼
          ctx.fillStyle = '#5aa866';
          ctx.beginPath(); ctx.ellipse(62, y - 35, 13, 5, -0.15, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.ellipse(166, y - 27, 16, 6, 0.2, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.ellipse(212, y - 8, 14, 5, 0.1, 0, TAU); ctx.fill();
          ctx.fillStyle = '#7ecb83';
          ctx.beginPath(); ctx.ellipse(60, y - 37, 8, 3, -0.15, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.ellipse(164, y - 29, 9, 3.4, 0.2, 0, TAU); ctx.fill();
          // 바위 옆 풀 몇 가닥 (바람에 흔들)
          ctx.strokeStyle = '#3f8f4c'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
          for (var rg0 = 0; rg0 < 3; rg0++) {
            var gx0 = 186 + rg0 * 9;
            ctx.beginPath(); ctx.moveTo(gx0, y - 20);
            ctx.quadraticCurveTo(gx0 + Math.sin(time * 2 + rg0) * 5, y - 34, gx0 + Math.sin(time * 2 + rg0) * 8 + 3, y - 46 - rg0 * 3);
            ctx.stroke();
          }
          ctx.lineCap = 'butt';
          // 낚시 양동이
          ctx.fillStyle = '#4d7fb8'; ctx.strokeStyle = '#1c2c4e'; ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.moveTo(132, y - 58); ctx.lineTo(136, y - 42); ctx.lineTo(156, y - 42); ctx.lineTo(160, y - 58); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#8fb6e0';
          ctx.beginPath(); ctx.ellipse(146, y - 58, 14, 4.5, 0, 0, TAU); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = '#c8d4e4'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(146, y - 58, 11, Math.PI, TAU); ctx.stroke();
          // 물에 부딪히는 거품
          drawWaterlineFoam(30, 232, y + 2, time, 5);
          ctx.restore();
        } else if (lv === 1) {
          /* ── 1단계: 나무 뗏목 — 통나무 여러 개를 밧줄로 엮은 작은 배 ── */
          ctx.save(); ctx.translate(140, y); ctx.scale(pop, pop); ctx.translate(-140, -y);
          // 그림자
          ctx.fillStyle = 'rgba(8,30,70,.28)';
          ctx.beginPath(); ctx.ellipse(140, y + 20, 132, 15, 0, 0, TAU); ctx.fill();
          // 물속에 잠긴 통나무 아래쪽
          ctx.fillStyle = 'rgba(30,22,12,.5)';
          rr(ctx, 36, y + 10, 216, 12, 6); ctx.fill();

          // 통나무 3줄
          var logs1 = [
            { x0: 30, x1: 244, cy: y - 20, th: 16, c: '#bd7f42', c2: '#8f5a29' },
            { x0: 22, x1: 252, cy: y - 6,  th: 17, c: '#aa6d36', c2: '#7d4d22' },
            { x0: 34, x1: 258, cy: y + 8,  th: 17, c: '#965d2f', c2: '#6b411e' }
          ];
          for (var l1 = 0; l1 < logs1.length; l1++) {
            var lg1 = logs1[l1];
            var ly1 = lg1.cy + Math.sin(time * 1.9 + l1 * 0.9) * 1.0;
            var lgr1 = ctx.createLinearGradient(0, ly1 - lg1.th / 2, 0, ly1 + lg1.th / 2);
            lgr1.addColorStop(0, lg1.c); lgr1.addColorStop(0.55, lg1.c); lgr1.addColorStop(1, lg1.c2);
            ctx.fillStyle = lgr1;
            rr(ctx, lg1.x0, ly1 - lg1.th / 2, lg1.x1 - lg1.x0, lg1.th, lg1.th / 2); ctx.fill();
            ctx.strokeStyle = '#3a2410'; ctx.lineWidth = 2.4; ctx.stroke();
            // 나뭇결
            ctx.strokeStyle = 'rgba(70,40,14,.55)'; ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.moveTo(lg1.x0 + 18, ly1 - 2); ctx.quadraticCurveTo((lg1.x0 + lg1.x1) / 2, ly1 - 4, lg1.x1 - 16, ly1 - 1); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(lg1.x0 + 32, ly1 + 3); ctx.lineTo(lg1.x1 - 28, ly1 + 3); ctx.stroke();
            // 왼쪽 자른 단면(나이테)
            ctx.fillStyle = '#e6ba7c'; ctx.strokeStyle = '#3a2410'; ctx.lineWidth = 2.4;
            ctx.beginPath(); ctx.ellipse(lg1.x0 + 3, ly1, 5.5, lg1.th / 2 - 1, 0, 0, TAU); ctx.fill(); ctx.stroke();
            ctx.strokeStyle = '#b98545'; ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.ellipse(lg1.x0 + 3, ly1, 2.6, lg1.th / 4, 0, 0, TAU); ctx.stroke();
          }
          // 통나무를 가로질러 감은 밧줄 두 곳
          for (var rp1 = 0; rp1 < 2; rp1++) {
            var rx1 = 88 + rp1 * 96;
            ctx.fillStyle = '#edd596'; ctx.strokeStyle = '#7a5a20'; ctx.lineWidth = 2.2;
            rr(ctx, rx1 - 9, y - 30, 18, 48, 5); ctx.fill(); ctx.stroke();
            ctx.strokeStyle = 'rgba(122,90,32,.75)'; ctx.lineWidth = 1.6;
            for (var rl1 = 0; rl1 < 5; rl1++) {
              ctx.beginPath(); ctx.moveTo(rx1 - 8, y - 23 + rl1 * 10); ctx.lineTo(rx1 + 8, y - 28 + rl1 * 10); ctx.stroke();
            }
          }
          // 작은 돛대와 주황 깃발 (낚싯대 끝과 떨어진 오른쪽)
          ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(230, y - 24); ctx.lineTo(230, y - 82); ctx.stroke();
          ctx.lineCap = 'butt';
          ctx.fillStyle = '#ff8a3a'; ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(232, y - 80);
          ctx.quadraticCurveTo(254 + Math.sin(time * 5) * 4, y - 72, 262 + Math.sin(time * 5 + 0.6) * 5, y - 62);
          ctx.quadraticCurveTo(248, y - 58, 232, y - 54);
          ctx.closePath(); ctx.fill(); ctx.stroke();
          // 뗏목 위 나무 상자
          ctx.fillStyle = '#c98a3a'; ctx.strokeStyle = '#3a2410'; ctx.lineWidth = 2.4;
          rr(ctx, 38, y - 52, 34, 24, 4); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = '#7a4f1c'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(38, y - 40); ctx.lineTo(72, y - 40); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(55, y - 52); ctx.lineTo(55, y - 28); ctx.stroke();
          // 뒤 물보라 · 수면 거품
          drawWakeFoam(18, -26, y + 16, time, 0.7);
          drawWaterlineFoam(40, 246, y + 22, time, 5);
          ctx.restore();
        } else if (lv === 2) {
          /* ── 2단계: 소형배 — 작은 1인승 통통배(어선) ── */
          ctx.save(); ctx.translate(170, y); ctx.scale(pop, pop); ctx.translate(-170, -y);
          // 그림자
          ctx.fillStyle = 'rgba(8,30,70,.30)';
          ctx.beginPath(); ctx.ellipse(172, y + 26, 158, 16, 0, 0, TAU); ctx.fill();
          drawWakeFoam(24, -30, y + 15, time, 0.72);
          // 선체
          var hull2 = function () {
            ctx.beginPath();
            ctx.moveTo(26, y - 30);
            ctx.quadraticCurveTo(28, y - 2, 46, y + 18);
            ctx.quadraticCurveTo(56, y + 32, 96, y + 32);
            ctx.lineTo(256, y + 32);
            ctx.quadraticCurveTo(318, y + 26, 336, y - 36);
            ctx.quadraticCurveTo(300, y - 24, 262, y - 28);
            ctx.quadraticCurveTo(150, y - 34, 26, y - 30);
            ctx.closePath();
          };
          hull2(); ctx.fillStyle = '#f5f9ff'; ctx.fill();
          ctx.save(); hull2(); ctx.clip();
          var hg2 = ctx.createLinearGradient(0, y + 4, 0, y + 34);
          hg2.addColorStop(0, '#2f86e8'); hg2.addColorStop(1, '#1248a8');
          ctx.fillStyle = hg2; ctx.fillRect(0, y + 8, 380, 40);
          ctx.fillStyle = '#ff5c5c'; ctx.fillRect(0, y - 2, 380, 8);
          ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(26, y - 30, 310, 7);
          ctx.restore();
          hull2(); ctx.strokeStyle = '#0c2258'; ctx.lineWidth = 3; ctx.stroke();
          // 나무 갑판 테두리
          ctx.fillStyle = '#c98a3a'; ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 2.2;
          rr(ctx, 24, y - 34, 240, 8, 4); ctx.fill(); ctx.stroke();
          // 선실(작은 조타실)
          ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#0c2258'; ctx.lineWidth = 3;
          rr(ctx, 164, y - 76, 76, 48, 8); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#8fd4ff';
          rr(ctx, 174, y - 68, 26, 22, 4); ctx.fill(); ctx.strokeStyle = '#0c2258'; ctx.lineWidth = 2.2; ctx.stroke();
          rr(ctx, 204, y - 68, 26, 22, 4); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(179, y - 64); ctx.lineTo(191, y - 52); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(209, y - 64); ctx.lineTo(221, y - 52); ctx.stroke();
          // 빨간 지붕
          ctx.fillStyle = '#ff5c5c'; ctx.strokeStyle = '#0c2258'; ctx.lineWidth = 2.6;
          rr(ctx, 154, y - 86, 96, 13, 6); ctx.fill(); ctx.stroke();
          // 지붕 위 경광등 · 안테나
          ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.arc(228, y - 91, 5, 0, TAU); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = '#0c2258'; ctx.lineWidth = 3; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(174, y - 86); ctx.lineTo(174, y - 106); ctx.stroke();
          ctx.lineCap = 'butt';
          ctx.fillStyle = '#ff5c5c'; ctx.beginPath(); ctx.arc(174, y - 107, 3.2, 0, TAU); ctx.fill();
          // 구명튜브
          ctx.strokeStyle = '#ff7a2f'; ctx.lineWidth = 6;
          ctx.beginPath(); ctx.arc(210, y - 40, 9, 0, TAU); ctx.stroke();
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.arc(210, y - 40, 9, 0.4, 1.4); ctx.stroke();
          ctx.beginPath(); ctx.arc(210, y - 40, 9, Math.PI + 0.4, Math.PI + 1.4); ctx.stroke();
          // 선미 엔진(모터)
          ctx.fillStyle = '#39445c'; ctx.strokeStyle = '#0c1428'; ctx.lineWidth = 2.6;
          rr(ctx, 8, y - 30, 22, 34, 6); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#2a3348';
          rr(ctx, 13, y + 4, 12, 22, 4); ctx.fill(); ctx.stroke();
          // 앞갑판 밧줄 뭉치
          ctx.strokeStyle = '#e8d18c'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(266, y - 30, 8, 0, TAU); ctx.stroke();
          ctx.beginPath(); ctx.arc(266, y - 30, 4, 0, TAU); ctx.stroke();
          drawWaterlineFoam(34, 300, y + 33, time, 6);
          ctx.restore();
        } else if (lv === 3) {
          /* ── 3단계: 중형배 — 선실과 갑판이 있는 튼튼한 중형 어선 ── */
          ctx.save(); ctx.translate(190, y); ctx.scale(pop, pop); ctx.translate(-190, -y);
          // 그림자
          ctx.fillStyle = 'rgba(8,30,70,.32)';
          ctx.beginPath(); ctx.ellipse(190, y + 30, 190, 18, 0, 0, TAU); ctx.fill();
          drawWakeFoam(14, -40, y + 18, time, 0.72);
          // 선체
          var hull3 = function () {
            ctx.beginPath();
            ctx.moveTo(8, y - 36);
            ctx.quadraticCurveTo(10, y - 4, 30, y + 20);
            ctx.quadraticCurveTo(42, y + 38, 92, y + 40);
            ctx.lineTo(290, y + 40);
            ctx.quadraticCurveTo(352, y + 34, 372, y - 44);
            ctx.quadraticCurveTo(332, y - 30, 288, y - 34);
            ctx.quadraticCurveTo(150, y - 40, 8, y - 36);
            ctx.closePath();
          };
          hull3(); ctx.fillStyle = '#f7faff'; ctx.fill();
          ctx.save(); hull3(); ctx.clip();
          var hg3 = ctx.createLinearGradient(0, y + 8, 0, y + 42);
          hg3.addColorStop(0, '#1d4e9e'); hg3.addColorStop(1, '#0f2f70');
          ctx.fillStyle = hg3; ctx.fillRect(0, y + 14, 420, 34);
          ctx.fillStyle = '#ffd43b'; ctx.fillRect(0, y + 4, 420, 6);
          ctx.fillStyle = '#c8402f'; ctx.fillRect(0, y + 32, 420, 12);
          ctx.fillStyle = '#b98142'; ctx.fillRect(0, y - 42, 420, 12);
          ctx.strokeStyle = 'rgba(90,55,20,.6)'; ctx.lineWidth = 1.6;
          for (var p3 = 0; p3 < 10; p3++) { ctx.beginPath(); ctx.moveTo(20 + p3 * 30, y - 37); ctx.lineTo(20 + p3 * 30, y - 29); ctx.stroke(); }
          ctx.restore();
          hull3(); ctx.strokeStyle = '#0c1f4a'; ctx.lineWidth = 3.2; ctx.stroke();
          // 선실(조타실)
          ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#0c1f4a'; ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(198, y - 30); ctx.lineTo(198, y - 98);
          ctx.quadraticCurveTo(200, y - 108, 212, y - 108);
          ctx.lineTo(280, y - 108);
          ctx.quadraticCurveTo(292, y - 108, 296, y - 96);
          ctx.lineTo(308, y - 40);
          ctx.lineTo(308, y - 30);
          ctx.closePath(); ctx.fill(); ctx.stroke();
          // 앞창문
          ctx.fillStyle = '#7fd0ff';
          ctx.beginPath(); ctx.moveTo(212, y - 96); ctx.lineTo(274, y - 96); ctx.lineTo(282, y - 62); ctx.lineTo(210, y - 62); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = '#0c1f4a'; ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.moveTo(243, y - 96); ctx.lineTo(246, y - 62); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.moveTo(220, y - 92); ctx.lineTo(238, y - 66); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(252, y - 92); ctx.lineTo(270, y - 66); ctx.stroke();
          // 옆문
          ctx.fillStyle = '#d7e8ff'; ctx.strokeStyle = '#0c1f4a'; ctx.lineWidth = 2.4;
          rr(ctx, 288, y - 62, 16, 30, 3); ctx.fill(); ctx.stroke();
          // 선실 지붕
          ctx.fillStyle = '#1c3d80'; ctx.strokeStyle = '#0c1f4a'; ctx.lineWidth = 3;
          rr(ctx, 184, y - 118, 136, 13, 6); ctx.fill(); ctx.stroke();
          // 지붕 위 레이더 아치 · 회전 레이더 · 안테나
          ctx.strokeStyle = '#0c1f4a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(218, y - 118); ctx.lineTo(228, y - 136); ctx.lineTo(264, y - 136); ctx.lineTo(274, y - 118); ctx.stroke();
          var ra3 = time * 2.2;
          ctx.beginPath(); ctx.moveTo(246, y - 136); ctx.lineTo(246, y - 148); ctx.stroke();
          ctx.fillStyle = '#dfe9f5';
          ctx.beginPath(); ctx.ellipse(246 + Math.cos(ra3) * 7, y - 150, 14, 4.5, ra3 * 0.35, 0, TAU); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = '#c8d4e4'; ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.moveTo(202, y - 118); ctx.lineTo(196, y - 152); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(304, y - 118); ctx.lineTo(308, y - 146); ctx.stroke();
          ctx.fillStyle = '#ff5c5c'; ctx.beginPath(); ctx.arc(196, y - 153, 3.4, 0, TAU); ctx.fill();
          ctx.lineCap = 'butt';
          // 지붕 작업등
          ctx.fillStyle = '#ffe27a'; ctx.strokeStyle = '#0c1f4a'; ctx.lineWidth = 2.2;
          rr(ctx, 284, y - 130, 14, 10, 3); ctx.fill(); ctx.stroke();
          // 구명튜브 2개
          for (var lr3 = 0; lr3 < 2; lr3++) {
            var lrx3 = 216 + lr3 * 48;
            ctx.strokeStyle = '#ff7a2f'; ctx.lineWidth = 6.5;
            ctx.beginPath(); ctx.arc(lrx3, y - 46, 10, 0, TAU); ctx.stroke();
            ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6;
            ctx.beginPath(); ctx.arc(lrx3, y - 46, 10, 0.4, 1.4); ctx.stroke();
            ctx.beginPath(); ctx.arc(lrx3, y - 46, 10, Math.PI + 0.4, Math.PI + 1.4); ctx.stroke();
          }
          // 뒷갑판 난간
          ctx.strokeStyle = '#0c1f4a'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(14, y - 36); ctx.lineTo(14, y - 64); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(40, y - 36); ctx.lineTo(40, y - 64); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(14, y - 62); ctx.lineTo(40, y - 62); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(14, y - 50); ctx.lineTo(40, y - 50); ctx.stroke();
          // 아이스박스 · 양동이
          ctx.fillStyle = '#2d9cdb'; ctx.strokeStyle = '#0c1f4a'; ctx.lineWidth = 2.4;
          rr(ctx, 118, y - 54, 42, 25, 4); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#e8f4ff'; rr(ctx, 118, y - 54, 42, 8, 3); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#8fb6e0'; rr(ctx, 166, y - 46, 16, 14, 3); ctx.fill(); ctx.stroke();
          // 뱃머리 난간 · 닻
          ctx.strokeStyle = '#0c1f4a'; ctx.lineWidth = 2.6;
          for (var br3 = 0; br3 < 3; br3++) { ctx.beginPath(); ctx.moveTo(316 + br3 * 18, y - 36); ctx.lineTo(316 + br3 * 18, y - 52); ctx.stroke(); }
          ctx.beginPath(); ctx.moveTo(316, y - 50); ctx.lineTo(352, y - 50); ctx.stroke();
          ctx.strokeStyle = '#c8d4e4'; ctx.lineWidth = 3.4;
          ctx.beginPath(); ctx.moveTo(330, y - 10); ctx.lineTo(330, y - 26); ctx.stroke();
          ctx.beginPath(); ctx.arc(330, y - 10, 8, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
          drawWaterlineFoam(24, 330, y + 41, time, 7);
          ctx.restore();
        } else if (lv === 4) {
          /* ── 4단계: 여객선 — 2층 선실과 창문이 있는 큰 여객선 ── */
          ctx.save(); ctx.translate(210, y); ctx.scale(pop, pop); ctx.translate(-210, -y);
          // 그림자
          ctx.fillStyle = 'rgba(8,30,70,.34)';
          ctx.beginPath(); ctx.ellipse(210, y + 44, 214, 20, 0, 0, TAU); ctx.fill();
          drawWakeFoam(16, -46, y + 24, time, 0.74);
          // 선체
          var hull4 = function () {
            ctx.beginPath();
            ctx.moveTo(4, y - 36);
            ctx.quadraticCurveTo(6, y + 6, 24, y + 30);
            ctx.quadraticCurveTo(34, y + 46, 92, y + 46);
            ctx.lineTo(300, y + 46);
            ctx.quadraticCurveTo(378, y + 40, 408, y - 48);
            ctx.quadraticCurveTo(360, y - 32, 310, y - 36);
            ctx.quadraticCurveTo(160, y - 42, 4, y - 36);
            ctx.closePath();
          };
          hull4(); ctx.fillStyle = '#f8fbff'; ctx.fill();
          ctx.save(); hull4(); ctx.clip();
          var hg4 = ctx.createLinearGradient(0, y + 8, 0, y + 48);
          hg4.addColorStop(0, '#2b7fe0'); hg4.addColorStop(1, '#14479c');
          ctx.fillStyle = hg4; ctx.fillRect(0, y + 12, 440, 44);
          ctx.fillStyle = '#ffd43b'; ctx.fillRect(0, y + 6, 440, 5);
          ctx.fillStyle = '#c8402f'; ctx.fillRect(0, y + 38, 440, 12);
          // 현창(둥근 창) 줄
          ctx.fillStyle = '#7fd0ff'; ctx.strokeStyle = '#0c2258'; ctx.lineWidth = 2;
          for (var ph4 = 0; ph4 < 10; ph4++) {
            var phx4 = 24 + ph4 * 38;
            ctx.beginPath(); ctx.arc(phx4, y - 14, 5.2, 0, TAU); ctx.fill(); ctx.stroke();
          }
          ctx.restore();
          hull4(); ctx.strokeStyle = '#0c2258'; ctx.lineWidth = 3.2; ctx.stroke();
          // 선체 이름
          ctx.fillStyle = '#ffffff'; ctx.font = '900 15px ' + MONO;
          ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          ctx.fillText('DG FERRY', 26, y + 28);
          // 선미 깃발
          ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(18, y - 36); ctx.lineTo(18, y - 94); ctx.stroke();
          ctx.lineCap = 'butt';
          ctx.fillStyle = '#ff8a3a'; ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(20, y - 92); ctx.quadraticCurveTo(38 + Math.sin(time * 5) * 3, y - 86, 44 + Math.sin(time * 5 + 0.5) * 4, y - 78); ctx.quadraticCurveTo(32, y - 74, 20, y - 70); ctx.closePath(); ctx.fill(); ctx.stroke();
          // 1층 선실 (메인 객실)
          ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#0c2258'; ctx.lineWidth = 3;
          rr(ctx, 144, y - 84, 246, 48, 8); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#7fd0ff';
          for (var w4 = 0; w4 < 8; w4++) {
            rr(ctx, 156 + w4 * 29, y - 74, 22, 24, 4); ctx.fill();
            ctx.strokeStyle = '#0c2258'; ctx.lineWidth = 2; ctx.stroke();
          }
          // 1층 지붕 (산책 갑판)
          ctx.fillStyle = '#dbe8f8'; ctx.strokeStyle = '#0c2258'; ctx.lineWidth = 2.8;
          rr(ctx, 136, y - 94, 262, 11, 5); ctx.fill(); ctx.stroke();
          // 2층 선실
          ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#0c2258'; ctx.lineWidth = 3;
          rr(ctx, 212, y - 124, 150, 40, 8); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#7fd0ff';
          for (var w4u = 0; w4u < 6; w4u++) {
            rr(ctx, 224 + w4u * 22, y - 116, 15, 18, 3); ctx.fill();
            ctx.strokeStyle = '#0c2258'; ctx.lineWidth = 1.8; ctx.stroke();
          }
          // 2층 지붕
          ctx.fillStyle = '#dbe8f8'; ctx.strokeStyle = '#0c2258'; ctx.lineWidth = 2.8;
          rr(ctx, 204, y - 132, 166, 10, 5); ctx.fill(); ctx.stroke();
          // 조타실 (맨 위 앞쪽)
          ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#0c2258'; ctx.lineWidth = 2.8;
          ctx.beginPath(); ctx.moveTo(320, y - 132); ctx.lineTo(322, y - 150); ctx.lineTo(356, y - 150); ctx.lineTo(362, y - 132); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#7fd0ff';
          ctx.beginPath(); ctx.moveTo(326, y - 146); ctx.lineTo(354, y - 146); ctx.lineTo(358, y - 135); ctx.lineTo(325, y - 135); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#0c2258'; ctx.lineWidth = 1.8; ctx.stroke();
          // 돛대 · 레이더 · 깃발
          ctx.strokeStyle = '#0c2258'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(338, y - 150); ctx.lineTo(338, y - 176); ctx.stroke();
          ctx.lineCap = 'butt';
          var ra4 = time * 2.4;
          ctx.fillStyle = '#dfe9f5';
          ctx.beginPath(); ctx.ellipse(338 + Math.cos(ra4) * 7, y - 172, 13, 4.2, ra4 * 0.3, 0, TAU); ctx.fill();
          ctx.strokeStyle = '#0c2258'; ctx.lineWidth = 1.8; ctx.stroke();
          ctx.fillStyle = '#ff5c5c';
          ctx.beginPath(); ctx.moveTo(340, y - 176); ctx.lineTo(366, y - 170); ctx.lineTo(340, y - 163); ctx.closePath(); ctx.fill();
          // 굴뚝 (빨강 + 흰 띠) 과 연기
          ctx.fillStyle = '#e04848'; ctx.strokeStyle = '#0c2258'; ctx.lineWidth = 2.8;
          rr(ctx, 248, y - 170, 34, 38, 4); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#ffffff'; ctx.fillRect(249, y - 156, 32, 11);
          ctx.fillStyle = '#1c2258'; rr(ctx, 244, y - 174, 42, 8, 3); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = '#0c2258'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(249, y - 156); ctx.lineTo(281, y - 156); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(249, y - 145); ctx.lineTo(281, y - 145); ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,.62)';
          for (var sm4 = 0; sm4 < 3; sm4++) {
            var ss4 = (time * 0.6 + sm4 * 0.33) % 1;
            ctx.beginPath(); ctx.arc(265 + ss4 * 26, y - 180 - ss4 * 26, 6 + ss4 * 9, 0, TAU); ctx.fill();
          }
          // 구명보트 2척 (1층 지붕 위)
          ctx.fillStyle = '#ff9a3a'; ctx.strokeStyle = '#0c2258'; ctx.lineWidth = 2.2;
          rr(ctx, 158, y - 106, 38, 12, 6); ctx.fill(); ctx.stroke();
          rr(ctx, 364, y - 106, 34, 12, 6); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(177, y - 100, 3, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.arc(381, y - 100, 3, 0, TAU); ctx.fill();
          // 뱃머리 닻 · 물보라
          ctx.strokeStyle = '#c8d4e4'; ctx.lineWidth = 3.4;
          ctx.beginPath(); ctx.moveTo(392, y - 20); ctx.lineTo(392, y - 40); ctx.stroke();
          ctx.beginPath(); ctx.arc(392, y - 20, 9, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,.75)';
          for (var bw4 = 0; bw4 < 4; bw4++) {
            ctx.beginPath(); ctx.ellipse(398 - bw4 * 5, y + 2 + bw4 * 4 + Math.sin(time * 6 + bw4) * 2, 10 - bw4, 4 - bw4 * 0.4, 0, 0, TAU); ctx.fill();
          }
          drawWaterlineFoam(28, 380, y + 45, time, 8);
          ctx.restore();
        } else {
          /* ── 5단계: 군함 — 포탑·레이더·장갑이 달린 웅장한 전투 군함 ── */
          ctx.save(); ctx.translate(210, y); ctx.scale(pop, pop); ctx.translate(-210, -y);
          // 그림자
          ctx.fillStyle = 'rgba(8,30,70,.36)';
          ctx.beginPath(); ctx.ellipse(214, y + 40, 226, 21, 0, 0, TAU); ctx.fill();
          drawWakeFoam(14, -52, y + 24, time, 0.76);
          // 선체
          var hull5 = function () {
            ctx.beginPath();
            ctx.moveTo(2, y - 40);
            ctx.quadraticCurveTo(4, y - 2, 26, y + 24);
            ctx.quadraticCurveTo(40, y + 46, 100, y + 46);
            ctx.lineTo(320, y + 46);
            ctx.quadraticCurveTo(404, y + 40, 440, y - 54);
            ctx.quadraticCurveTo(392, y - 36, 336, y - 42);
            ctx.quadraticCurveTo(180, y - 48, 2, y - 40);
            ctx.closePath();
          };
          hull5(); ctx.fillStyle = '#6b7888'; ctx.fill();
          ctx.save(); hull5(); ctx.clip();
          var hg5 = ctx.createLinearGradient(0, y - 8, 0, y + 48);
          hg5.addColorStop(0, '#4c5a6e'); hg5.addColorStop(1, '#26324a');
          ctx.fillStyle = hg5; ctx.fillRect(0, y + 2, 470, 50);
          ctx.fillStyle = '#9aa7b8'; ctx.fillRect(0, y - 44, 470, 14);
          ctx.fillStyle = '#b33a2e'; ctx.fillRect(0, y + 34, 470, 16);
          // 장갑판 이음선
          ctx.strokeStyle = 'rgba(20,30,48,.45)'; ctx.lineWidth = 2;
          for (var ap5 = 0; ap5 < 11; ap5++) { ctx.beginPath(); ctx.moveTo(36 + ap5 * 42, y + 2); ctx.lineTo(30 + ap5 * 42, y + 46); ctx.stroke(); }
          ctx.restore();
          hull5(); ctx.strokeStyle = '#141c30'; ctx.lineWidth = 3.4; ctx.stroke();
          // 장갑 볼트
          ctx.fillStyle = 'rgba(230,240,255,.6)';
          for (var rv5 = 0; rv5 < 12; rv5++) { ctx.beginPath(); ctx.arc(34 + rv5 * 33, y + 4, 1.9, 0, TAU); ctx.fill(); }
          // 함번
          ctx.fillStyle = '#ffffff'; ctx.font = '900 16px ' + MONO;
          ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          ctx.fillText('DG-517', 128, y + 22);
          // 갑판 철판
          ctx.fillStyle = '#3f4a5e';
          ctx.beginPath(); ctx.moveTo(4, y - 46); ctx.lineTo(336, y - 46); ctx.lineTo(438, y - 58); ctx.lineTo(440, y - 52); ctx.lineTo(336, y - 40); ctx.lineTo(4, y - 40); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = '#141c30'; ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.moveTo(4, y - 46); ctx.lineTo(336, y - 46); ctx.lineTo(438, y - 58); ctx.stroke();

          // 뒤쪽 연돌(굴뚝) — 지휘탑 뒤에 그린다
          ctx.fillStyle = '#566173'; ctx.strokeStyle = '#141c30'; ctx.lineWidth = 2.8;
          rr(ctx, 300, y - 136, 34, 30, 5); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#2c3444'; rr(ctx, 296, y - 140, 42, 8, 3); ctx.fill(); ctx.stroke();
          ctx.fillStyle = 'rgba(60,70,86,.55)';
          for (var sm5 = 0; sm5 < 3; sm5++) {
            var ss5 = (time * 0.55 + sm5 * 0.34) % 1;
            ctx.beginPath(); ctx.arc(318 + ss5 * 26, y - 146 - ss5 * 22, 5 + ss5 * 8, 0, TAU); ctx.fill();
          }

          // 1층 함교 블록
          ctx.fillStyle = '#7d8a9c'; ctx.strokeStyle = '#141c30'; ctx.lineWidth = 3;
          rr(ctx, 178, y - 82, 164, 42, 4); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = 'rgba(20,30,48,.5)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(178, y - 68); ctx.lineTo(342, y - 68); ctx.stroke();
          // 발광 창문
          ctx.fillStyle = '#7df3ff'; ctx.strokeStyle = '#141c30'; ctx.lineWidth = 1.8;
          for (var bw5 = 0; bw5 < 4; bw5++) { rr(ctx, 190 + bw5 * 20, y - 62, 13, 9, 2); ctx.fill(); ctx.stroke(); }
          // 문
          ctx.fillStyle = '#4f5c70'; rr(ctx, 314, y - 64, 16, 24, 2); ctx.fill(); ctx.stroke();

          // 2층 함교
          ctx.fillStyle = '#93a0b2'; ctx.strokeStyle = '#141c30'; ctx.lineWidth = 3;
          rr(ctx, 212, y - 114, 108, 32, 4); ctx.fill(); ctx.stroke();
          // 함교 창 (노란 발광)
          ctx.fillStyle = '#7df3ff';
          for (var bw5u = 0; bw5u < 4; bw5u++) { rr(ctx, 224 + bw5u * 22, y - 104, 15, 12, 2); ctx.fill(); ctx.strokeStyle = '#141c30'; ctx.lineWidth = 1.8; ctx.stroke(); }

          // 3층 지휘·레이더 탑
          ctx.fillStyle = '#a2afc0'; ctx.strokeStyle = '#141c30'; ctx.lineWidth = 3;
          rr(ctx, 248, y - 138, 50, 24, 4); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#7df3ff'; rr(ctx, 258, y - 130, 30, 8, 2); ctx.fill(); ctx.stroke();

          // 돛대 · 회전 레이더 · 붉은 깃발
          var ra5 = time * 2.6;
          ctx.strokeStyle = '#141c30'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(272, y - 138); ctx.lineTo(272, y - 174); ctx.stroke();
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(256, y - 158); ctx.lineTo(288, y - 158); ctx.stroke();
          ctx.lineCap = 'butt';
          ctx.fillStyle = '#dfe9f5'; ctx.strokeStyle = '#141c30'; ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.ellipse(272 + Math.cos(ra5) * 8, y - 174, 16, 5, ra5 * 0.3, 0, TAU); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#ff5c5c';
          ctx.beginPath(); ctx.moveTo(274, y - 172); ctx.lineTo(300, y - 165); ctx.lineTo(274, y - 157); ctx.closePath(); ctx.fill();
          // 레이더 접시(작은 것)
          var ra5b = ra5 + 1.6;
          ctx.fillStyle = '#dfe9f5';
          ctx.beginPath(); ctx.ellipse(256 + Math.cos(ra5b) * 4, y - 160, 8, 3, ra5b * 0.4, 0, TAU); ctx.fill(); ctx.stroke();

          // 연장형 미사일 발사대 (함교 앞, 4연장)
          ctx.save();
          ctx.translate(346, y - 50); ctx.rotate(-0.34);
          ctx.fillStyle = '#4a566a'; ctx.strokeStyle = '#141c30'; ctx.lineWidth = 2.6;
          rr(ctx, -14, -22, 28, 22, 4); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#2c3444';
          for (var mt5 = 0; mt5 < 3; mt5++) { rr(ctx, -11 + mt5 * 8, -26, 6, 8, 2); ctx.fill(); ctx.stroke(); }
          ctx.fillStyle = '#ff5c5c';
          for (var mt5b = 0; mt5b < 3; mt5b++) { ctx.beginPath(); ctx.arc(-8 + mt5b * 8, -26, 2.2, 0, TAU); ctx.fill(); }
          ctx.restore();

          // 앞 주포탑 (2연장 장갑 포탑)
          ctx.fillStyle = '#8b98aa'; ctx.strokeStyle = '#141c30'; ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(356, y - 44); ctx.lineTo(366, y - 68); ctx.quadraticCurveTo(394, y - 76, 420, y - 70); ctx.lineTo(426, y - 44); ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#a9b6c7'; rr(ctx, 372, y - 78, 36, 8, 3); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = '#1b2538'; ctx.lineWidth = 6; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(410, y - 62); ctx.lineTo(446, y - 72); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(412, y - 54); ctx.lineTo(446, y - 62); ctx.stroke();
          ctx.lineCap = 'butt';
          ctx.fillStyle = '#c8d4e4'; ctx.strokeStyle = '#141c30'; ctx.lineWidth = 1.6;
          rr(ctx, 442, y - 76, 6, 8, 2); ctx.fill(); ctx.stroke();
          rr(ctx, 442, y - 66, 6, 8, 2); ctx.fill(); ctx.stroke();

          // 뒤 주포탑 (함미 쪽, 포신은 앞쪽을 향함)
          ctx.fillStyle = '#8b98aa'; ctx.strokeStyle = '#141c30'; ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(72, y - 44); ctx.lineTo(78, y - 66); ctx.quadraticCurveTo(102, y - 74, 126, y - 68); ctx.lineTo(132, y - 44); ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#a9b6c7'; rr(ctx, 84, y - 76, 32, 8, 3); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = '#1b2538'; ctx.lineWidth = 6; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(120, y - 60); ctx.lineTo(152, y - 68); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(122, y - 52); ctx.lineTo(152, y - 58); ctx.stroke();
          ctx.lineCap = 'butt';

          // 근접 방어 포 (함교 옆 작은 포탑)
          ctx.fillStyle = '#a9b6c7'; ctx.strokeStyle = '#141c30'; ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.arc(164, y - 52, 8, Math.PI, TAU); ctx.fill(); ctx.stroke();
          ctx.fillRect(160, y - 52, 8, 10); ctx.strokeRect(160, y - 52, 8, 10);
          ctx.strokeStyle = '#1b2538'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(167, y - 54); ctx.lineTo(180, y - 58); ctx.stroke();

          // 함교 레이더 돔 · 구명 뗏목 · 닻
          ctx.fillStyle = '#e8f0fa'; ctx.strokeStyle = '#141c30'; ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.arc(206, y - 50, 7, Math.PI, TAU); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#e8f0fa';
          rr(ctx, 136, y - 52, 24, 9, 4); ctx.fill(); ctx.stroke();
          rr(ctx, 148, y - 62, 24, 9, 4); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = '#c8d4e4'; ctx.lineWidth = 3.2;
          ctx.beginPath(); ctx.moveTo(420, y - 24); ctx.lineTo(420, y - 44); ctx.stroke();
          ctx.beginPath(); ctx.arc(420, y - 24, 8, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();

          // 뱃머리 물보라
          ctx.fillStyle = 'rgba(255,255,255,.78)';
          for (var bw5f = 0; bw5f < 4; bw5f++) {
            ctx.beginPath(); ctx.ellipse(430 - bw5f * 6, y - 2 + bw5f * 5 + Math.sin(time * 6 + bw5f) * 2, 11 - bw5f, 4.4 - bw5f * 0.4, 0, 0, TAU); ctx.fill();
          }
          drawWaterlineFoam(28, 384, y + 45, time, 8);
          ctx.restore();
        }
      }

      function drawFisherman(bob) {
        var b = boatDef();
        var hx = b.heroX;
        var feetY = WATER_Y + (bob || 0) + b.deckOff;
        var s = 0.52;
        ctx.save();
        ctx.translate(hx, feetY);
        ctx.scale(s, s);
        ctx.fillStyle = '#2b3a80';
        ctx.fillRect(-11, -34, 9, 34);
        ctx.fillRect(3, -34, 9, 34);
        ctx.fillStyle = '#1c2258';
        ctx.fillRect(-14, -6, 13, 8);
        ctx.fillRect(2, -6, 13, 8);
        ctx.fillStyle = '#ffd43b';
        rr(ctx, -20, -78, 40, 46, 11); ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = '#0c1240'; ctx.stroke();
        ctx.fillStyle = '#3f6fe0';
        rr(ctx, -20, -59, 40, 27, 8); ctx.fill();
        ctx.fillRect(-12, -76, 7, 20);
        ctx.fillRect(6, -76, 7, 20);
        ctx.fillStyle = '#f7cfa6';
        ctx.beginPath(); ctx.arc(0, -94, 17, 0, TAU); ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = '#0c1240'; ctx.stroke();
        ctx.fillStyle = '#1c2258';
        ctx.beginPath(); ctx.arc(-6, -95, 2.3, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(6, -95, 2.3, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#8a3a2a'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(0, -89, 5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
        ctx.fillStyle = '#e9b85c';
        ctx.beginPath(); ctx.ellipse(0, -106, 30, 8, 0, 0, TAU); ctx.fill();
        ctx.lineWidth = 2.5; ctx.strokeStyle = '#0c1240'; ctx.stroke();
        ctx.beginPath(); ctx.ellipse(0, -114, 16, 11, 0, Math.PI, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ff5c7a';
        ctx.fillRect(-16, -110, 32, 5);
        ctx.restore();
      }

      function drawRodAndLine(tip, bob) {
        var lv = save.boat;
        var b = boatDef();
        var feetY = WATER_Y + (bob || 0) + b.deckOff;
        var handX = b.heroX + 16;
        var handY = feetY - 30;
        ctx.save();
        ctx.lineCap = 'round';
        // 노란 소매(팔)
        ctx.strokeStyle = '#0c1240'; ctx.lineWidth = 11;
        ctx.beginPath(); ctx.moveTo(b.heroX + 3, feetY - 34); ctx.lineTo(handX, handY); ctx.stroke();
        ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 6.5;
        ctx.beginPath(); ctx.moveTo(b.heroX + 3, feetY - 34); ctx.lineTo(handX, handY); ctx.stroke();
        // 낚싯대
        ctx.strokeStyle = '#7a4a1e';
        ctx.lineWidth = lv >= 3 ? 5.5 : 4.5;
        ctx.beginPath(); ctx.moveTo(handX, handY); ctx.lineTo(tip.x, tip.y); ctx.stroke();
        ctx.strokeStyle = '#ffd88a';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(handX, handY - 2); ctx.lineTo(tip.x, tip.y - 2); ctx.stroke();
        if (itemLv('rod') > 0) {
          for (var r = 1; r <= itemLv('rod'); r++) {
            var k = r / (itemLv('rod') + 1);
            ctx.fillStyle = '#ffe27a';
            ctx.beginPath(); ctx.arc(lerp(handX, tip.x, k), lerp(handY, tip.y, k), 3.4, 0, TAU); ctx.fill();
            ctx.strokeStyle = '#7a4a1e'; ctx.lineWidth = 1.4; ctx.stroke();
          }
        }
        ctx.fillStyle = '#f7cfa6';
        ctx.beginPath(); ctx.arc(handX, handY, 5.4, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#0c1240'; ctx.lineWidth = 2; ctx.stroke();
        // 낚싯줄
        ctx.strokeStyle = 'rgba(255,255,255,.85)';
        ctx.lineWidth = (state === 'fight') ? 2.4 : 1.6;
        ctx.beginPath();
        ctx.moveTo(tip.x, tip.y);
        var midX = (tip.x + bobber.x) / 2;
        var midY = (tip.y + bobber.y) / 2 + ((state === 'fight' && fight && fight.phase === 'pull') ? 6 : 26);
        ctx.quadraticCurveTo(midX, midY, bobber.x, bobber.y - 8);
        ctx.stroke();
        ctx.restore();
      }

      /* ── 스테이지별 배경 ─────────────────────────────── */
      function drawSky(c1, c2, c3) {
        var sky = ctx.createLinearGradient(0, 0, 0, WATER_Y + 2);
        sky.addColorStop(0, c1); sky.addColorStop(0.62, c2); sky.addColorStop(1, c3);
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, WATER_Y + 2);
      }
      function drawSun(x, y, r, halo, core) {
        ctx.fillStyle = halo;
        ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
        ctx.fillStyle = core;
        ctx.beginPath(); ctx.arc(x, y, r * 0.68, 0, TAU); ctx.fill();
      }
      function drawBirdsRow() {
        ctx.strokeStyle = 'rgba(40,70,120,.65)';
        ctx.lineWidth = 2;
        for (var i = 0; i < birds.length; i++) {
          var bd = birds[i];
          var fl = Math.sin(time * 6 + bd.ph) * 4;
          ctx.beginPath();
          ctx.moveTo(bd.x - 8, bd.y + fl);
          ctx.quadraticCurveTo(bd.x - 3, bd.y - 3, bd.x, bd.y);
          ctx.quadraticCurveTo(bd.x + 3, bd.y - 3, bd.x + 8, bd.y + fl);
          ctx.stroke();
        }
      }
      function drawWaveLines(color) {
        ctx.strokeStyle = color || 'rgba(190,232,255,.35)';
        ctx.lineWidth = 2;
        for (var i = 0; i < 6; i++) {
          var wy = WATER_Y + 22 + i * 32;
          var off = Math.sin(time * 1.3 + i * 0.9) * 18;
          ctx.beginPath();
          ctx.moveTo(-20 + off, wy);
          ctx.quadraticCurveTo(120 + off, wy - 5, 240 + off, wy);
          ctx.quadraticCurveTo(360 + off, wy + 5, 480 + off, wy);
          ctx.moveTo(500 - off, wy + 8);
          ctx.quadraticCurveTo(640 - off, wy + 3, 780 - off, wy + 8);
          ctx.quadraticCurveTo(860 - off, wy + 2, 980 - off, wy + 8);
          ctx.stroke();
        }
      }
      function drawUnderwaterWeeds(floorY, colors, tall) {
        var weeds = [80, 250, 430, 610, 760, 900];
        for (var i = 0; i < weeds.length; i++) {
          var wx = weeds[i];
          ctx.strokeStyle = colors[i % colors.length];
          ctx.lineWidth = 5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(wx, floorY);
          ctx.quadraticCurveTo(wx + Math.sin(time * 1.4 + i) * 14, floorY - 30, wx + Math.sin(time * 1.4 + i) * 6, floorY - (tall ? 62 : 48) - (i % 3) * 8);
          ctx.stroke();
        }
        ctx.lineCap = 'butt';
      }
      function drawPine(x, baseY, h, c1, c2) {
        ctx.fillStyle = '#6b4a2f';
        ctx.fillRect(x - 4, baseY - h * 0.25, 8, h * 0.25);
        for (var i = 0; i < 3; i++) {
          var cy = baseY - h * 0.22 - i * h * 0.22;
          var w = (h * 0.34) * (1 - i * 0.2);
          ctx.fillStyle = i % 2 ? c1 : c2;
          ctx.beginPath();
          ctx.moveTo(x, cy - h * 0.3);
          ctx.quadraticCurveTo(x + w * 0.5, cy - h * 0.08, x + w, cy);
          ctx.quadraticCurveTo(x + w * 0.3, cy + 6, x, cy + 4);
          ctx.quadraticCurveTo(x - w * 0.3, cy + 6, x - w, cy);
          ctx.quadraticCurveTo(x - w * 0.5, cy - h * 0.08, x, cy - h * 0.3);
          ctx.closePath(); ctx.fill();
        }
      }
      function drawReeds(x0, dir) {
        for (var i = 0; i < 7; i++) {
          var x = x0 + dir * i * 20;
          var sw = Math.sin(time * 1.6 + i) * 10;
          ctx.strokeStyle = i % 2 ? '#3f8f4c' : '#57a95f';
          ctx.lineWidth = 3.4; ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x, WATER_Y + 10);
          ctx.quadraticCurveTo(x + sw * 0.4, WATER_Y - 40 - i * 4, x + sw, WATER_Y - 78 - (i % 3) * 12);
          ctx.stroke();
          if (i % 2 === 0) {
            ctx.fillStyle = '#8a5a2b';
            ctx.beginPath(); ctx.ellipse(x + sw, WATER_Y - 84 - (i % 3) * 12, 4.4, 12, 0.15, 0, TAU); ctx.fill();
          }
        }
        ctx.lineCap = 'butt';
      }

      /* STAGE 1 — 강 · 호수 */
      function drawRiverBg() {
        drawSky('#79cdfd', '#c0ebff', '#edfcff');
        drawSun(812, 60, 44, '#fff3a8', '#fffbe0');
        for (var i = 0; i < clouds.length; i++) drawCloud(clouds[i]);
        drawBirdsRow();
        // 먼 산
        ctx.fillStyle = '#8fd39b';
        ctx.beginPath();
        ctx.moveTo(0, WATER_Y);
        ctx.lineTo(0, 160);
        ctx.quadraticCurveTo(90, 110, 200, 158);
        ctx.quadraticCurveTo(320, 120, 440, 164);
        ctx.quadraticCurveTo(560, 134, 680, 168);
        ctx.quadraticCurveTo(790, 144, 870, 168);
        ctx.quadraticCurveTo(920, 158, 960, 164);
        ctx.lineTo(960, WATER_Y);
        ctx.closePath(); ctx.fill();
        // 앞 숲
        ctx.fillStyle = '#5cb573';
        ctx.beginPath();
        ctx.moveTo(0, WATER_Y);
        ctx.lineTo(0, 184);
        ctx.quadraticCurveTo(120, 150, 250, 186);
        ctx.quadraticCurveTo(400, 160, 540, 190);
        ctx.quadraticCurveTo(700, 168, 840, 192);
        ctx.quadraticCurveTo(910, 180, 960, 186);
        ctx.lineTo(960, WATER_Y);
        ctx.closePath(); ctx.fill();
        // 소나무 숲
        for (var p = 0; p < 8; p++) drawPine(60 + p * 38, WATER_Y - 4, 62 + (p % 3) * 12, '#2f8a52', '#3fa564');
        // 나무 부두 (오른쪽)
        ctx.fillStyle = '#9a6a35';
        rr(ctx, 742, WATER_Y - 16, 218, 14, 6); ctx.fill();
        ctx.strokeStyle = '#4a2f12'; ctx.lineWidth = 2.5; ctx.stroke();
        for (var pl = 0; pl < 5; pl++) { ctx.beginPath(); ctx.moveTo(760 + pl * 44, WATER_Y - 16); ctx.lineTo(760 + pl * 44, WATER_Y + 2); ctx.stroke(); }
        ctx.fillStyle = '#6d4720';
        for (var pp = 0; pp < 3; pp++) { rr(ctx, 764 + pp * 82, WATER_Y + 4, 9, 46, 3); ctx.fill(); }
        // 갈대
        drawReeds(22, 1);
        // 물
        var water = ctx.createLinearGradient(0, WATER_Y, 0, H);
        water.addColorStop(0, '#6fd5c6');
        water.addColorStop(0.5, '#2f9aa8');
        water.addColorStop(1, '#175f7e');
        ctx.fillStyle = water;
        ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
        // 수련잎
        for (var ly = 0; ly < 5; ly++) {
          var lx = 330 + ly * 120 + Math.sin(time * 0.8 + ly) * 6;
          var lyy = WATER_Y + 16 + (ly % 3) * 14;
          ctx.fillStyle = 'rgba(60,160,90,.78)';
          ctx.beginPath(); ctx.ellipse(lx, lyy, 20, 7, 0, 0.3, TAU - 0.3); ctx.lineTo(lx, lyy); ctx.closePath(); ctx.fill();
          if (ly % 2 === 0) { ctx.fillStyle = '#ffd1e8'; ctx.beginPath(); ctx.arc(lx + 4, lyy - 4, 4.4, 0, TAU); ctx.fill(); }
        }
        // 모래 바닥 + 해초
        ctx.fillStyle = '#cdbf8e';
        ctx.beginPath();
        ctx.moveTo(0, H); ctx.lineTo(0, 562);
        ctx.quadraticCurveTo(160, 546, 320, 568);
        ctx.quadraticCurveTo(520, 552, 700, 572);
        ctx.quadraticCurveTo(840, 558, 960, 570);
        ctx.lineTo(960, H); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(110,90,40,.2)';
        ctx.beginPath();
        ctx.moveTo(0, H); ctx.lineTo(0, 584);
        ctx.quadraticCurveTo(240, 570, 480, 588);
        ctx.quadraticCurveTo(720, 576, 960, 588);
        ctx.lineTo(960, H); ctx.closePath(); ctx.fill();
        drawUnderwaterWeeds(572, ['#25a06a', '#2fbf82'], false);
        // 돌멩이
        for (var rk = 0; rk < 6; rk++) {
          ctx.fillStyle = rk % 2 ? '#a8b0b8' : '#8a949c';
          ctx.beginPath(); ctx.ellipse(140 + rk * 140, 580 + (rk % 2) * 8, 18, 9, 0, 0, TAU); ctx.fill();
        }
        drawWaveLines('rgba(215,250,245,.4)');
      }

      /* STAGE 2 — 연안 · 부두 */
      function drawCoastBg() {
        drawSky('#4fb0ff', '#a8e0ff', '#e6f8ff');
        drawSun(820, 62, 42, '#fff3a8', '#fffad6');
        for (var i = 0; i < clouds.length; i++) drawCloud(clouds[i]);
        drawBirdsRow();
        // 먼 섬
        ctx.fillStyle = '#7fc78e';
        ctx.beginPath();
        ctx.moveTo(0, WATER_Y); ctx.lineTo(0, 176);
        ctx.quadraticCurveTo(120, 140, 250, 174);
        ctx.quadraticCurveTo(380, 148, 520, 178);
        ctx.quadraticCurveTo(640, 160, 760, 180);
        ctx.lineTo(760, WATER_Y); ctx.closePath(); ctx.fill();
        // 방파제 + 등대 (오른쪽)
        ctx.fillStyle = '#8d99ab';
        rr(ctx, 800, 176, 160, 30, 6); ctx.fill();
        ctx.strokeStyle = '#2a3550'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(886, 128, 16, 48);
        ctx.fillStyle = '#ff5c5c';
        ctx.fillRect(886, 128, 16, 10);
        ctx.fillRect(886, 148, 16, 8);
        ctx.fillStyle = '#ffe27a';
        ctx.beginPath(); ctx.arc(894, 122, 8, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#1c2258'; ctx.lineWidth = 2.5; ctx.stroke();
        // 항구 크레인 실루엣
        ctx.strokeStyle = '#33507a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(700, 200); ctx.lineTo(700, 150); ctx.lineTo(752, 132); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(700, 162); ctx.lineTo(726, 150); ctx.stroke();
        ctx.lineCap = 'butt';
        // 부표
        var by = WATER_Y + 10 + Math.sin(time * 2.2) * 3;
        ctx.fillStyle = '#e8365d';
        ctx.beginPath(); ctx.arc(620, by, 8, Math.PI, TAU); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(620, by, 8, 0, Math.PI); ctx.fill();
        ctx.strokeStyle = '#1c2258'; ctx.lineWidth = 2; ctx.stroke();
        // 물
        var water = ctx.createLinearGradient(0, WATER_Y, 0, H);
        water.addColorStop(0, '#46b2f0');
        water.addColorStop(0.5, '#2478c6');
        water.addColorStop(1, '#123f85');
        ctx.fillStyle = water;
        ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
        // 해저 바닥 + 자갈 · 산호
        ctx.fillStyle = '#c4ae7c';
        ctx.beginPath();
        ctx.moveTo(0, H); ctx.lineTo(0, 566);
        ctx.quadraticCurveTo(160, 550, 320, 572);
        ctx.quadraticCurveTo(520, 556, 700, 576);
        ctx.quadraticCurveTo(840, 562, 960, 574);
        ctx.lineTo(960, H); ctx.closePath(); ctx.fill();
        drawUnderwaterWeeds(572, ['#25a06a', '#2fbf82'], false);
        // 산호
        var coral = [180, 480, 820];
        for (var cI = 0; cI < coral.length; cI++) {
          ctx.strokeStyle = cI % 2 ? '#ff7fae' : '#ff9f5c';
          ctx.lineWidth = 6; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(coral[cI], 574); ctx.lineTo(coral[cI], 544); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(coral[cI], 556); ctx.lineTo(coral[cI] - 14, 538); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(coral[cI], 560); ctx.lineTo(coral[cI] + 14, 544); ctx.stroke();
        }
        ctx.lineCap = 'butt';
        drawWaveLines();
      }

      /* STAGE 3 — 먼 바다 */
      function drawSeaBg() {
        drawSky('#2f8fe0', '#7fc9f7', '#d4f1ff');
        drawSun(800, 70, 52, '#fff0a0', '#fffce0');
        for (var i = 0; i < clouds.length; i++) drawCloud(clouds[i]);
        drawBirdsRow();
        // 먼 섬 실루엣
        ctx.fillStyle = '#5b8fb8';
        ctx.beginPath();
        ctx.moveTo(40, WATER_Y); ctx.lineTo(90, 176); ctx.lineTo(150, 190); ctx.lineTo(210, WATER_Y); ctx.closePath(); ctx.fill();
        // 먼 화물선
        ctx.fillStyle = '#2c4a6e';
        rr(ctx, 640, 176, 120, 20, 6); ctx.fill();
        rr(ctx, 680, 158, 34, 20, 4); ctx.fill();
        ctx.fillRect(720, 152, 8, 26);
        ctx.fillStyle = 'rgba(255,255,255,.5)';
        for (var sm = 0; sm < 3; sm++) { var ss = (time * 0.4 + sm * 0.33) % 1; ctx.beginPath(); ctx.arc(724 + ss * 20, 150 - ss * 26, 5 + ss * 8, 0, TAU); ctx.fill(); }
        // 물 (더 깊은 파랑)
        var water = ctx.createLinearGradient(0, WATER_Y, 0, H);
        water.addColorStop(0, '#2f8fe0');
        water.addColorStop(0.45, '#1558a8');
        water.addColorStop(1, '#0a2e6e');
        ctx.fillStyle = water;
        ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
        // 큰 파도 띠
        ctx.strokeStyle = 'rgba(225,245,255,.35)'; ctx.lineWidth = 3;
        for (var wv = 0; wv < 4; wv++) {
          var wyy = WATER_Y + 10 + wv * 16;
          var o = Math.sin(time * 1.5 + wv) * 30;
          ctx.beginPath();
          ctx.moveTo(-40 + o, wyy);
          ctx.quadraticCurveTo(80 + o, wyy - 8, 200 + o, wyy);
          ctx.quadraticCurveTo(320 + o, wyy + 8, 450 + o, wyy);
          ctx.stroke();
        }
        // 해저 바위 · 산호
        ctx.fillStyle = '#3a4a6a';
        ctx.beginPath();
        ctx.moveTo(0, H); ctx.lineTo(0, 560);
        ctx.quadraticCurveTo(140, 536, 300, 566);
        ctx.quadraticCurveTo(480, 548, 660, 572);
        ctx.quadraticCurveTo(820, 552, 960, 566);
        ctx.lineTo(960, H); ctx.closePath(); ctx.fill();
        drawUnderwaterWeeds(570, ['#1f8f8a', '#2aa8a0'], true);
        ctx.fillStyle = '#566b8a';
        for (var rc = 0; rc < 4; rc++) { ctx.beginPath(); ctx.ellipse(200 + rc * 190, 572 + (rc % 2) * 8, 30, 16, 0, 0, TAU); ctx.fill(); }
        drawWaveLines('rgba(200,240,255,.32)');
      }

      /* STAGE 4 — 심해 · 빙하 */
      function drawIceberg(x, baseY, w, h) {
        var g = ctx.createLinearGradient(0, baseY - h, 0, baseY);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, '#d8f1ff'); g.addColorStop(1, '#8ec9ea');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x - w / 2, baseY);
        ctx.quadraticCurveTo(x - w * 0.34, baseY - h * 0.62, x - w * 0.1, baseY - h);
        ctx.quadraticCurveTo(x + w * 0.04, baseY - h * 0.84, x + w * 0.16, baseY - h * 0.98);
        ctx.quadraticCurveTo(x + w * 0.36, baseY - h * 0.58, x + w / 2, baseY);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(80,140,190,.55)'; ctx.lineWidth = 2.5; ctx.stroke();
        // 빙벽 음영
        ctx.fillStyle = 'rgba(120,190,235,.35)';
        ctx.beginPath();
        ctx.moveTo(x + w * 0.04, baseY - h * 0.82);
        ctx.quadraticCurveTo(x + w * 0.24, baseY - h * 0.5, x + w * 0.32, baseY);
        ctx.lineTo(x + w * 0.12, baseY);
        ctx.quadraticCurveTo(x + w * 0.1, baseY - h * 0.5, x + w * 0.04, baseY - h * 0.82);
        ctx.closePath(); ctx.fill();
      }
      function drawDeepBg() {
        drawSky('#9fc6e6', '#cfe6f7', '#eef8ff');
        drawSun(800, 66, 42, '#eef8ff', '#ffffff');
        for (var i = 0; i < clouds.length; i++) drawCloud(clouds[i]);
        // 빙산 · 빙하 절벽
        drawIceberg(150, WATER_Y + 4, 230, 132);
        drawIceberg(455, WATER_Y + 4, 130, 74);
        drawIceberg(690, WATER_Y + 4, 190, 112);
        // 오른쪽 빙하 절벽
        ctx.fillStyle = '#e8f6ff';
        ctx.beginPath();
        ctx.moveTo(860, WATER_Y + 4);
        ctx.lineTo(876, 120);
        ctx.quadraticCurveTo(910, 100, 932, 126);
        ctx.lineTo(960, 118);
        ctx.lineTo(960, WATER_Y + 4);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(80,140,190,.55)'; ctx.lineWidth = 2.5; ctx.stroke();
        // 눈송이
        for (var s = 0; s < snow.length; s++) {
          var sn = snow[s];
          ctx.fillStyle = 'rgba(255,255,255,.8)';
          ctx.beginPath(); ctx.arc(sn.x, sn.y, sn.r, 0, TAU); ctx.fill();
        }
        // 물 (차가운 심해색)
        var water = ctx.createLinearGradient(0, WATER_Y, 0, H);
        water.addColorStop(0, '#1f7fae');
        water.addColorStop(0.48, '#0c3a68');
        water.addColorStop(1, '#04142f');
        ctx.fillStyle = water;
        ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
        // 떠다니는 유빙
        for (var fl = 0; fl < 6; fl++) {
          var fx = ((fl * 171 + time * (6 + fl)) % (W + 120)) - 60;
          var fy = WATER_Y + 8 + (fl % 3) * 10;
          ctx.fillStyle = 'rgba(235,250,255,.85)';
          ctx.beginPath(); ctx.ellipse(fx, fy, 26 - (fl % 3) * 5, 6, 0, 0, TAU); ctx.fill();
        }
        if (diveK > 0.01) {
          var deep = ctx.createLinearGradient(0, WATER_Y, 0, H);
          deep.addColorStop(0, 'rgba(8,40,110,' + (0.16 * diveK).toFixed(3) + ')');
          deep.addColorStop(0.45, 'rgba(5,24,82,' + (0.42 * diveK).toFixed(3) + ')');
          deep.addColorStop(1, 'rgba(2,8,40,' + (0.72 * diveK).toFixed(3) + ')');
          ctx.fillStyle = deep;
          ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
          for (var pl = 0; pl < 22; pl++) {
            var plx = ((pl * 137 + 40) % W + Math.sin(time * 0.7 + pl) * 20 + W) % W;
            var ply = 245 + ((pl * 89) % 320) + Math.cos(time * 0.9 + pl * 1.7) * 10;
            var pla = diveK * (0.3 + 0.35 * Math.abs(Math.sin(time * 2 + pl * 1.3)));
            ctx.fillStyle = 'rgba(130,245,255,' + pla.toFixed(3) + ')';
            ctx.beginPath(); ctx.arc(plx, ply, 1.8 + (pl % 3) * 0.7, 0, TAU); ctx.fill();
          }
          for (var jf = 0; jf < 2; jf++) {
            var jx = 640 + jf * 190 + Math.sin(time * 0.6 + jf * 2) * 26;
            var jy = 320 + jf * 80 + Math.cos(time * 0.8 + jf) * 12;
            ctx.save();
            ctx.globalAlpha = diveK * 0.5;
            ctx.fillStyle = '#9fdcff';
            ctx.beginPath(); ctx.arc(jx, jy, 13, Math.PI, TAU); ctx.fill();
            ctx.strokeStyle = 'rgba(190,240,255,.8)'; ctx.lineWidth = 2;
            for (var tn = 0; tn < 4; tn++) {
              ctx.beginPath();
              ctx.moveTo(jx - 9 + tn * 6, jy);
              ctx.quadraticCurveTo(jx - 9 + tn * 6 + Math.sin(time * 3 + tn + jf) * 6, jy + 14, jx - 9 + tn * 6 + Math.sin(time * 3 + tn + 1 + jf) * 4, jy + 28);
              ctx.stroke();
            }
            ctx.restore();
          }
        }
        // 얼음 바닥
        ctx.fillStyle = '#24405f';
        ctx.beginPath();
        ctx.moveTo(0, H); ctx.lineTo(0, 562);
        ctx.quadraticCurveTo(160, 546, 320, 568);
        ctx.quadraticCurveTo(520, 552, 700, 572);
        ctx.quadraticCurveTo(840, 558, 960, 570);
        ctx.lineTo(960, H); ctx.closePath(); ctx.fill();
        // 얼음 수정 크리스털
        for (var ic = 0; ic < 5; ic++) {
          var ix = 140 + ic * 180;
          ctx.fillStyle = 'rgba(150,230,255,' + (0.45 + 0.2 * Math.sin(time * 2 + ic)).toFixed(2) + ')';
          ctx.beginPath();
          ctx.moveTo(ix - 10, 570); ctx.lineTo(ix, 536 - (ic % 2) * 10); ctx.lineTo(ix + 10, 570);
          ctx.closePath(); ctx.fill();
        }
        drawWaveLines('rgba(200,235,255,.3)');
      }

      function drawScene() {
        var i;
        var si = stageIdx();
        if (si === 0) drawRiverBg();
        else if (si === 1) drawCoastBg();
        else if (si === 2) drawSeaBg();
        else drawDeepBg();

        // 수심 구간 경계 힌트(옅은 띠)
        if (si < 3) {
          ctx.fillStyle = 'rgba(255,255,255,.05)';
          ctx.fillRect(0, 320, W, 2);
          ctx.fillRect(0, 410, W, 2);
          ctx.fillRect(0, 490, W, 2);
        }

        // 물속 빛줄기
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (i = 0; i < 4; i++) {
          var rx = 300 + i * 190 + Math.sin(time * 0.5 + i) * 24;
          var rg = ctx.createLinearGradient(rx, WATER_Y, rx - 80, 430);
          rg.addColorStop(0, si === 3 ? 'rgba(160,220,255,.12)' : 'rgba(180,230,255,.16)');
          rg.addColorStop(1, 'rgba(180,230,255,0)');
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.moveTo(rx - 26, WATER_Y);
          ctx.lineTo(rx + 26, WATER_Y);
          ctx.lineTo(rx - 50, 440);
          ctx.lineTo(rx - 190, 440);
          ctx.closePath(); ctx.fill();
        }
        ctx.restore();

        // 배경 물고기 떼
        for (i = 0; i < ambient.length; i++) {
          var am = ambient[i];
          var gy = am.y + Math.sin(time * 1.1 + am.bob) * 6;
          var facing = am.v >= 0 ? 1 : -1;
          drawSpeciesFish(ctx, am.id || 'minnow', am.x, gy, am.len, facing, si === 3 ? am.alpha * 0.72 : am.alpha, time * 1.6 + am.bob);
        }
        // 심해 · 빙하 스테이지: 먼 곳의 거대 고래 그림자
        if (si === 3) {
          var wx = ((time * 16) % (W + 400)) - 200;
          drawSpeciesFish(ctx, 'humpback', wx, 300 + Math.sin(time * 0.6) * 14, 150, 1, 0.36, time * 2.2);
          ctx.fillStyle = 'rgba(180,230,255,.18)';
          ctx.beginPath(); ctx.moveTo(wx - 34, 268); ctx.lineTo(wx - 24, 244); ctx.lineTo(wx - 14, 268); ctx.closePath(); ctx.fill();
        }

        // 기포
        ctx.save();
        for (i = 0; i < bubbles.length; i++) {
          var bb = bubbles[i];
          var ba = (0.18 + diveK * 0.3) * (bb.y < 420 ? 1 : 0.5);
          ctx.strokeStyle = 'rgba(220,245,255,' + ba.toFixed(2) + ')';
          ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(bb.x, bb.y, bb.r, 0, TAU); ctx.stroke();
        }
        ctx.restore();

        // 입질 대기 중 물고기 그림자 (2026-12-21: 크게 · 진하게 + 노란 추적 링으로 잘 보이게)
        if (shadow.active && fish) {
          var sy = shadow.y + Math.sin(time * 2) * 3;
          var sl = 96 * shadow.s;
          if (fish.whale) sl = 170;
          ctx.save();
          ctx.strokeStyle = 'rgba(255,232,120,' + (0.65 + 0.3 * Math.sin(time * 5)).toFixed(2) + ')';
          ctx.lineWidth = Math.max(2.2, sl * 0.035);
          ctx.setLineDash([10, 8]);
          ctx.beginPath();
          ctx.ellipse(shadow.x, sy, sl * 0.66, sl * (shadow.shark ? 0.36 : 0.42), 0, 0, TAU);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
          drawSpeciesFish(ctx, shadow.id || 'carp', shadow.x, sy, sl, shadow.dir >= 0 ? -1 : 1, 0.95, time * 5.5);
        }

        // 수면 반짝임
        ctx.fillStyle = 'rgba(255,255,255,.55)';
        ctx.fillRect(0, WATER_Y, W, 3);

        // 물결 링
        for (i = 0; i < ripples.length; i++) {
          var rp = ripples[i];
          var k = rp.t / rp.life;
          ctx.strokeStyle = 'rgba(255,255,255,' + (0.7 * (1 - k)).toFixed(2) + ')';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.ellipse(rp.x, rp.y, 8 + k * rp.max, 3 + k * rp.max * 0.34, 0, 0, TAU);
          ctx.stroke();
        }
        // 릴링 물보라 (찌 주변에서 튀는 물방울)
        for (i = 0; i < splashes.length; i++) {
          var spl2 = splashes[i];
          var sk2 = spl2.t / spl2.life;
          ctx.fillStyle = 'rgba(234,248,255,' + (0.92 * (1 - sk2)).toFixed(2) + ')';
          ctx.beginPath();
          ctx.arc(spl2.x, spl2.y, spl2.r * (1 - sk2 * 0.35), 0, TAU);
          ctx.fill();
        }

        // 배 · 낚시꾼 · 낚싯대 (낚시꾼도 배와 같이 살짝 출렁인다)
        drawBoat(time);
        var tip = boatDef().rodTip;
        var deckBob = Math.sin(time * 1.7) * 2.2;
        drawFisherman(deckBob);
        drawRodAndLine(tip, deckBob);

        // 찌
        var bx = bobber.x, by = bobber.y;
        if (state !== 'idle' && state !== 'casting') {
          ctx.fillStyle = 'rgba(255,255,255,.35)';
          ctx.beginPath(); ctx.ellipse(bx, by + 12, 16, 5, 0, 0, TAU); ctx.fill();
        }
        // 2026-12-21: 찌를 크게 + 밝은 테두리로 물 위에서 잘 보이게
        ctx.strokeStyle = '#0c1240'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(bx, by - 20); ctx.lineTo(bx, by - 9); ctx.stroke();
        ctx.fillStyle = '#ff3b5c';
        ctx.beginPath(); ctx.arc(bx, by - 2, 11, Math.PI, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(bx, by - 2, 11, 0, Math.PI); ctx.fill();
        ctx.beginPath(); ctx.arc(bx, by - 2, 11, 0, TAU);
        ctx.lineWidth = 2.6; ctx.strokeStyle = '#0c1240'; ctx.stroke();
        ctx.fillStyle = '#ffe27a';
        ctx.beginPath(); ctx.arc(bx, by - 22, 4.2, 0, TAU); ctx.fill();
        ctx.lineWidth = 1.4; ctx.strokeStyle = '#0c1240'; ctx.stroke();

        // 걸린 물고기(입질 · 릴링) 그리기
        if ((state === 'bite' || state === 'fight') && fish && fight) {
          var f = fight;
          var pul = f.phase === 'pull';
          var visD = (state === 'fight') ? fightVisuals() : null;
          var scl = fishShadowScale(fish);
          var flen = 55 + clamp((scl - 0.5) / 2.1, 0, 1) * 160;
          if (fish.whale) flen = 215;
          var fx, fy;
          if (state === 'bite') {
            fx = bobber.tx + 46 + Math.sin(time * 9) * 26;
            fy = bobber.ty + 40 + Math.cos(time * 7) * 10;
          } else {
            /* 2026-12-25: 진행도에 따라 찌(낚싯대 앞) 쪽으로 딸려오고 가까울수록 커진다 */
            fx = visD.fx; fy = visD.fy; flen = visD.flen;
            // 물고기가 지나온 자리 물살 자국 (끌려오는 방향 반대쪽에 잔물결)
            ctx.save();
            ctx.strokeStyle = 'rgba(255,255,255,' + (0.22 + 0.26 * visD.progE).toFixed(2) + ')';
            ctx.lineWidth = 1.8;
            for (var wk = 1; wk <= 2; wk++) {
              var wkx = fx + (24 + wk * 22) * (pul ? 1.12 : 0.94);
              var wky = fy + wk * 5 + Math.sin(time * 8 + wk * 1.7) * 3;
              ctx.beginPath();
              ctx.ellipse(wkx, wky, 9 + wk * 6, 3.4 + wk * 1.6, 0, 0, TAU);
              ctx.stroke();
            }
            ctx.restore();
            // 찌에서 물고기 입까지 줄 (버티면 팽팽, 느슨하면 처짐)
            ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = pul ? 2.4 : 1.8;
            ctx.beginPath();
            ctx.moveTo(bobber.x, bobber.y + 4);
            ctx.quadraticCurveTo((bobber.x + fx) / 2, (bobber.y + fy) / 2 + (pul ? 5 : 10 + f.dist * 26), fx - 10, fy - 4);
            ctx.stroke();
          }
          drawSpeciesFish(ctx, fish.id, fx, fy, flen, -1, state === 'fight' ? (0.7 + 0.26 * visD.progE) : 0.8, time * (pul ? 17 : 8));
          if (fish.whale) {
            // 고래 물보라
            ctx.fillStyle = 'rgba(235,250,255,.8)';
            for (var wp2 = 0; wp2 < 4; wp2++) {
              var wpx = fx + 30 + wp2 * 16 + Math.sin(time * 10 + wp2) * 6;
              ctx.beginPath(); ctx.arc(wpx, fy - 16 - Math.abs(Math.sin(time * 6 + wp2)) * 10, 3 + wp2 * 0.7, 0, TAU); ctx.fill();
            }
          }
        }

        // 입질 표시 (2026-12-21: 크게 — 모바일에서도 한눈에)
        if (state === 'bite') {
          ctx.fillStyle = '#ff3b5c';
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 4;
          ctx.font = '900 52px ' + SANS;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.strokeText('❗', bx, by - 54 + Math.sin(time * 20) * 3);
          ctx.fillText('❗', bx, by - 54 + Math.sin(time * 20) * 3);
        } else if (state === 'waiting') {
          var wtxt = (itemLv('sonar') > 0 && fish)
            ? '📡 어군 탐지: ' + RARITY[fish.rarity].label + ' · ' + fish.name + ' 접근 중…'
            : '… 입질을 기다리는 중';
          ctx.save();
          ctx.font = '900 24px ' + SANS;
          var ww = ctx.measureText(wtxt).width + 44;
          rr(ctx, W / 2 - ww / 2, H - 62, ww, 44, 22);
          ctx.fillStyle = 'rgba(12,18,64,.84)';
          ctx.fill();
          ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,226,122,.7)'; ctx.stroke();
          ctx.fillStyle = '#ffe27a';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(wtxt, W / 2, H - 39);
          ctx.restore();
        }

        // 스테이지 표시 (좌측 상단 — 2026-12-21: 크게)
        ctx.save();
        rr(ctx, 16, 14, 300, 44, 22);
        ctx.fillStyle = 'rgba(12,18,64,.82)'; ctx.fill();
        ctx.strokeStyle = 'rgba(255,226,122,.9)'; ctx.lineWidth = 2.2; ctx.stroke();
        ctx.fillStyle = '#ffe27a';
        ctx.font = '900 21px ' + SANS;
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText('STAGE ' + stageDef().num + ' · ' + stageDef().name, 32, 37);
        ctx.restore();
      }

      /* 2026-12-27 fs3: 옛 캔버스 큰 상태 배지(drawFightCue) 제거 → 컴팩트 DOM 배지(#fs-fight-cue, 물판 오른쪽 위)로 이동 */

      function drawResultCard(r, px, py, pw, ph, compact) {
        var rar = r.rarity;
        rr(ctx, px, py, pw, ph, compact ? 18 : 24);
        ctx.fillStyle = 'rgba(255,253,245,.98)';
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#1c2258';
        ctx.stroke();

        // 등급 배지
        var rw = compact ? 136 : 168, rh = compact ? 34 : 40;
        rr(ctx, px + pw / 2 - rw / 2, py - rh / 2, rw, rh, rh / 2);
        ctx.fillStyle = rar.color;
        ctx.fill();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#1c2258';
        ctx.stroke();
        ctx.fillStyle = (r.fish.rarity === 'epic') ? '#ffffff' : '#10174d';
        ctx.font = '900 ' + (compact ? 18 : 22) + 'px ' + SANS;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(rar.label, px + pw / 2, py + 1);

        /* 2026-12-27 fs2: 이모지 대신 어종별 실제 모양 그림 (물빛 타원 위에) */
        var fishCx = px + pw / 2, fishCy = py + (compact ? 90 : 104);
        ctx.save();
        ctx.fillStyle = 'rgba(96,170,220,.20)';
        ctx.beginPath(); ctx.ellipse(fishCx, fishCy, compact ? 158 : 208, compact ? 54 : 68, 0, 0, TAU); ctx.fill();
        ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(60,130,190,.32)'; ctx.stroke();
        ctx.restore();
        drawSpeciesFish(ctx, r.fish.id, fishCx, fishCy, r.whale ? (compact ? 190 : 214) : (compact ? 232 : 286), 1, 1, 0.7);
        if (r.newDex) {
          ctx.save();
          ctx.translate(px + pw / 2 + (compact ? 86 : 120), py + (compact ? 34 : 44));
          ctx.rotate(-0.18);
          ctx.fillStyle = '#ff3fd8';
          rr(ctx, compact ? -30 : -38, compact ? -14 : -16, compact ? 60 : 76, compact ? 28 : 32, 9);
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.font = '900 ' + (compact ? 15 : 19) + 'px ' + MONO;
          ctx.fillText('NEW!', 0, 1);
          ctx.restore();
        }
        if (r.whale) {
          ctx.fillStyle = '#2563eb';
          ctx.font = '900 ' + (compact ? 17 : 19) + 'px ' + SANS;
          if (compact) {
            ctx.fillText('🐋 대왕 고래 포획!', px + pw / 2, py + 142);
          } else {
            /* 2026-12-27 fs2: 큰 카드에선 고래 그림과 겹치지 않게 왼쪽 위 모서리에 */
            ctx.save();
            ctx.textAlign = 'left';
            ctx.fillText('🐋 대왕 고래 포획!', px + 22, py + 42);
            ctx.restore();
          }
        }

        ctx.fillStyle = '#1c2258';
        ctx.font = (compact ? '900 32px ' : '900 44px ') + SANS;
        ctx.fillText(r.fish.name, px + pw / 2, py + (compact ? 172 : 196));
        ctx.fillStyle = '#3a4478';
        ctx.font = '800 ' + (compact ? 20 : 25) + 'px ' + SANS;
        ctx.fillText(r.size + ' cm · 최대 ' + r.fish.max + ' cm', px + pw / 2, py + (compact ? 208 : 238));

        ctx.fillStyle = r.perfect ? '#c2570c' : '#1c2258';
        ctx.font = '900 ' + (compact ? 36 : 48) + 'px ' + MONO;
        ctx.fillText('+' + Arcade.fmtNumber(r.pts) + '점', px + pw / 2, py + (compact ? 260 : 302));
        ctx.fillStyle = '#a36b00';
        ctx.font = '900 ' + (compact ? 20 : 25) + 'px ' + SANS;
        ctx.fillText('🪙 +' + r.coins + ' 코인', px + pw / 2, py + (compact ? 298 : 346));
        if (r.perfect) {
          ctx.fillStyle = '#d96a00';
          ctx.font = '900 ' + (compact ? 19 : 23) + 'px ' + SANS;
          ctx.fillText('★ 완벽한 릴링! 1.5배 보너스 ★', px + pw / 2, py + ph - (compact ? 22 : 26));
        }
      }

      function drawResult() {
        var r = result;
        var extra = r.extra || null;
        if (extra) {
          var pw = 404, ph = 372, py = 104;
          var gap = 20;
          var totalW = pw * 2 + gap;
          drawResultCard(r, (W - totalW) / 2, py, pw, ph, true);
          drawResultCard(extra, (W - totalW) / 2 + pw + gap, py, pw, ph, true);
          ctx.save();
          ctx.fillStyle = 'rgba(12,18,64,.92)';
          rr(ctx, W / 2 - 112, 56, 224, 36, 18); ctx.fill();
          ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 2.5; ctx.stroke();
          ctx.fillStyle = '#ffe27a';
          ctx.font = '900 21px ' + SANS;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('🧲 한 마리 더!', W / 2, 75);
          ctx.restore();
        } else {
          var px = (W - 580) / 2, pw2 = 580, py2 = 104, ph2 = 400;
          drawResultCard(r, px, py2, pw2, ph2, false);
        }
        ctx.save();
        var htxt = stateT > 0.6 ? '던지기 버튼 · Space로 계속' : '도감에 기록하는 중…';
        ctx.font = '900 23px ' + SANS;
        var htw = ctx.measureText(htxt).width;
        rr(ctx, W / 2 - htw / 2 - 24, 514, htw + 48, 46, 23);
        ctx.fillStyle = 'rgba(12,18,64,.86)'; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,226,122,.6)'; ctx.stroke();
        ctx.fillStyle = '#ffe9a8';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(htxt, W / 2, 538);
        ctx.restore();
      }

      function drawIdleGuide() {
        ctx.save();
        var txt = state === 'idle' ? '🎣 던지기 버튼을 눌러 낚싯대를 던지세요!' : failMsg;
        if (state === 'idle' || state === 'fail') {
          ctx.font = '900 25px ' + SANS;
          var tw = ctx.measureText(txt).width;
          var bw = tw + 52;
          rr(ctx, W / 2 - bw / 2, H - 74, bw, 50, 25);
          ctx.fillStyle = state === 'fail' ? 'rgba(92,10,28,.9)' : 'rgba(12,18,64,.88)';
          ctx.fill();
          ctx.lineWidth = 2.6;
          ctx.strokeStyle = state === 'fail' ? '#ff8fa3' : '#ffe27a';
          ctx.stroke();
          ctx.fillStyle = state === 'fail' ? '#ffd7de' : '#ffe27a';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(txt, W / 2, H - 48);
        }
        ctx.restore();
      }

      function render() {
        drawScene();
        if (state === 'result' && result) drawResult();
        drawIdleGuide();
        updateFightDom();
      }

      /* ── 도감 ─────────────────────────────────────── */
      function renderDex() {
        var caught = caughtCount();
        dexSubEl.textContent = '수집 ' + caught + ' / ' + FISH.length + '종 · 잡은 물고기는 최대 크기와 횟수가 기록돼요. (STAGE 1 강·호수 · 2 연안·부두 · 3 먼 바다 · 4 심해·빙하)';
        var html = '';
        for (var i = 0; i < FISH.length; i++) {
          var f = FISH[i];
          var rar = RARITY[f.rarity];
          var e = dex[f.id];
          var stageTxt = 'ST' + f.depth + ' ' + STAGES[f.depth - 1].name;
          if (e) {
            html += '<div class="fs-dex-card found" style="border-left-color:' + rar.color + '">' +
              '<canvas class="fs-dex-pic" width="124" height="76" data-fish="' + f.id + '" aria-hidden="true"></canvas>' +
              '<div class="fs-dex-info"><b>' + f.name + '</b>' +
              '<small><span style="color:' + rar.ink + ';font-weight:900">' + rar.label + '</span> · ' + stageTxt + ' · 최대 ' + e.m + 'cm · ' + e.c + '회</small></div>' +
              '</div>';
          } else {
            html += '<div class="fs-dex-card unknown">' +
              '<span class="fs-dex-emoji" aria-hidden="true">❓</span>' +
              '<div class="fs-dex-info"><b>???</b>' +
              '<small><span style="color:' + rar.ink + ';font-weight:900">' + rar.label + '</span> · ' + stageTxt + ' · 아직 못 잡았어요</small></div>' +
              '</div>';
          }
        }
        dexGridEl.innerHTML = html;
        /* 2026-12-27 fs2: 도감 카드도 어종별 실제 모양 그림으로 */
        var pics = dexGridEl.querySelectorAll('canvas.fs-dex-pic');
        for (var p = 0; p < pics.length; p++) {
          var cv = pics[p], pc = cv.getContext('2d');
          pc.setTransform(2, 0, 0, 2, 0, 0);
          pc.clearRect(0, 0, 62, 38);
          drawSpeciesFish(pc, cv.getAttribute('data-fish'), 31, 20, 58, 1, 1, 0.6);
        }
      }

      function openShop() {
        renderShop();
        shopEl.hidden = false;
        dexEl.hidden = true;
      }
      function closeShop() { shopEl.hidden = true; }

      shopOpenBtn.addEventListener('click', function () { openShop(); shopOpenBtn.blur(); }, { signal: ac.signal });
      shopCloseBtn.addEventListener('click', function () { closeShop(); shopCloseBtn.blur(); }, { signal: ac.signal });
      dexOpenBtn.addEventListener('click', function () {
        renderDex();
        dexEl.hidden = false;
        shopEl.hidden = true;
        dexOpenBtn.blur();
      }, { signal: ac.signal });
      dexCloseBtn.addEventListener('click', function () {
        dexEl.hidden = true;
        dexCloseBtn.blur();
      }, { signal: ac.signal });

      /* ── 입력: 누르고 있으면 릴 감기 ─────────────────── */
      // 2026-12-21: 릴을 잡은 포인터만 놓였을 때 손을 떼도록 — 다른 포인터의 up/leave에 장력이 풀리지 않게
      var reelPointerId = null;
      actionBtn.addEventListener('pointerdown', function (e) {
        if (!dexEl.hidden || !shopEl.hidden) return;
        if (state === 'fight') { e.preventDefault(); reelHeld = true; reelPointerId = e.pointerId; }
        else if (state === 'bite') { e.preventDefault(); hookFish(stateT < 0.55); reelHeld = true; reelPointerId = e.pointerId; }
      }, { signal: ac.signal });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (t) {
        actionBtn.addEventListener(t, function (e) {
          if (reelPointerId !== null && e.pointerId === reelPointerId) { reelHeld = false; reelPointerId = null; }
        }, { signal: ac.signal });
      });
      actionBtn.addEventListener('click', function () {
        if (state === 'fight' || state === 'bite') { actionBtn.blur(); return; }
        doAction();
        actionBtn.blur();
      }, { signal: ac.signal });

      canvas.addEventListener('pointerdown', function (e) {
        if (!dexEl.hidden || !shopEl.hidden) return;
        if (state === 'result' || state === 'fail') { if (stateT > 0.6) doAction(); return; }   // 2026-12-21: 결과 화면에서는 화면을 눌러도 한 번에 다시 던지기
        if (state === 'casting' || state === 'waiting') return;   // 2026-12-21: 기다리는 중 화면 탭은 무시(실패 없음)
        e.preventDefault();
        if (state === 'fight') { reelHeld = true; reelPointerId = e.pointerId; }
        else if (state === 'bite') { hookFish(stateT < 0.55); reelHeld = true; reelPointerId = e.pointerId; }
        else doAction();
      }, { signal: ac.signal });
      window.addEventListener('pointerup', function (e) {
        if (reelPointerId !== null && e.pointerId === reelPointerId) { reelHeld = false; reelPointerId = null; }
      }, { signal: ac.signal });
      window.addEventListener('pointercancel', function (e) {
        if (reelPointerId !== null && e.pointerId === reelPointerId) { reelHeld = false; reelPointerId = null; }
      }, { signal: ac.signal });

      window.addEventListener('keydown', function (e) {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          if (e.repeat) { if (state === 'fight') reelHeld = true; return; }
          pressDown();
        } else if (e.key === 'Escape') {
          if (!shopEl.hidden) closeShop();
          if (!dexEl.hidden) dexEl.hidden = true;
        }
      }, { signal: ac.signal });
      window.addEventListener('keyup', function (e) {
        if (e.key === ' ' || e.key === 'Enter') pressUp();
      }, { signal: ac.signal });
      window.addEventListener('blur', function () { reelHeld = false; }, { signal: ac.signal });

      // Esc: 상점/도감이 열려 있을 때는 닫기(게임 일시정지 대신), 닫혀 있으면 공통 일시정지
      if (Arcade.setEscGuard) Arcade.setEscGuard(function () { return !shopEl.hidden || !dexEl.hidden; });

      /* ── 루프 ─────────────────────────────────────── */
      function frame(ts) {
        if (destroyed) return;
        if (!lastTs) lastTs = ts;
        var dt = Math.min(0.04, (ts - lastTs) / 1000);
        lastTs = ts;
        update(dt);
        render();
        rafId = window.requestAnimationFrame(frame);
      }

      updateHud();
      updateActionBtn();
      resetIdleBobber();
      window.__FS__ = {
        state: function () {
          return {
            state: state, score: score, streak: streak, coins: save.coins, boat: save.boat, boatName: boatDef().name,
            owned: (save.owned || []).slice(), items: { rod: save.items.rod || 0, reel: save.items.reel || 0, bait: save.items.bait || 0, sonar: save.items.sonar || 0, magnet: save.items.magnet || 0 },
            fish: fish ? fish.id : null, fight: !!fight, action: actionBtn.textContent, shopOpen: !shopEl.hidden, dexOpen: !dexEl.hidden
          };
        },
        setScore: function (n) { score = Math.max(0, Number(n) || 0); updateHud(); },
        setCoins: function (n) { save.coins = Math.max(0, Number(n) || 0); updateHud(); },
        setBoat: function (i) { var idx = clamp(Number(i) | 0, 0, BOATS.length - 1); if (save.owned.indexOf(BOATS[idx].id) === -1) save.owned.push(BOATS[idx].id); save.boat = idx; resetIdleBobber(); updateHud(); },
        giveItem: function (id) { if (save.items[id] !== undefined && ITEM_MAP[id]) { save.items[id] = Math.min(ITEM_MAP[id].maxLv, (save.items[id] || 0) + 1); updateHud(); } },
        cast: function () { doAction(); },
        toIdle: function () { toIdle(); },
        /* 2026-12-25: 릴링 시각 위치 검증용(읽기 전용) — 진행도에 따른 찌·물고기 좌표/크기 */
        fightView: function () {
          var v = (state === 'fight') ? fightVisuals() : null;
          return {
            state: state,
            dist: fight ? fight.dist : null, tension: fight ? fight.tension : null, cap: fight ? fight.cap : null,
            pulling: fight ? fight.phase === 'pull' : false, reelHeld: reelHeld,
            bobber: { x: bobber.x, y: bobber.y, tx: bobber.tx, ty: bobber.ty, rx: bobber.rx, ry: bobber.ry },
            shadow: { x: shadow.x, y: shadow.y, s: shadow.s, active: shadow.active },
            splashes: splashes.length,
            vis: v ? { prog: v.prog, bx: v.bx, by: v.by, fx: v.fx, fy: v.fy, flen: v.flen, grow: v.grow, away: v.away } : null
          };
        },
        debugSetDist: function (d) { if (fight) fight.dist = clamp(Number(d), 0.02, 1); },
        debugSetPhase: function (ph) { if (fight && (ph === 'pull' || ph === 'calm')) fight.phase = ph; }
      };
      rafId = window.requestAnimationFrame(frame);

      return {
        destroy: function () {
          destroyed = true;
          if (Arcade.setEscGuard) Arcade.setEscGuard(null);
          if (rafId) window.cancelAnimationFrame(rafId);
          try { ac.abort(); } catch (e) {}
          if (window.__FS__) { try { delete window.__FS__; } catch (e2) { window.__FS__ = undefined; } }
        },
        save: {
          key: SAVE_KEY,
          hasProgress: hasActiveProgress,
          getState: getSaveState,
          summary: saveSummary,
          load: function (sv) { return loadSaveState(sv); },
          clear: clearSave,
          saved: savedSnapshot,
          wantsEntryPrompt: function () { return !!savedSnapshot(); }
        }
      };
    }
  });
})();
