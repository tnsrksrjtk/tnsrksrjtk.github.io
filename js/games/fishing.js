/* 동구 아케이드 — 게임 15: 동구 월척 낚시
   2026-12-19 2차 개편: 어망 제거 · 묵직해진 상점 가격 · 물고기를 직접 끌어오는 릴링 손맛 ·
   스테이지별 장소(강/호수 → 연안/부두 → 먼 바다 → 심해/빙하) · 대왕 고래(혹등고래·범고래) 전설 어종 추가
   2026-12-19 3차 개편: 0단계 갯바위(물 위 돌)에서 시작 → 나무 뗏목 → 소형배 → 중형배 → 여객선 → 군함
   순서로 커지는 6단계 성장 · 옛 5단계 저장은 단계 순서 그대로 이어받기 */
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

  /* ── 저장(상점 지갑 · 보유 선박 · 아이템) ───────── */
  var SAVE_VER = 2;
  var LEGACY_BOAT_IDS = ['ferry', 'motor', 'liner', 'warship', 'sub'];   // 옛 5단계(나루배·통통배·여객선·전투함·잠수함)
  function defaultSave() {
    return { v: SAVE_VER, coins: 0, boat: 0, owned: ['rock'], items: { rod: 0, reel: 0, bait: 0, sonar: 0, magnet: 0 } };
  }
  function loadSave() {
    var raw = Arcade.storage.get(SHOP_KEY, null);
    var s = defaultSave();
    if (!raw || typeof raw !== 'object') return s;
    if (typeof raw.coins === 'number' && raw.coins >= 0) s.coins = Math.floor(raw.coins);
    if (raw.items && typeof raw.items === 'object') {
      for (var k = 0; k < ITEMS.length; k++) {
        var it = ITEMS[k];
        var lv = Math.floor(Number(raw.items[it.id]) || 0);
        s.items[it.id] = clamp(lv, 0, it.maxLv);
      }
    }
    var owned = (raw.owned && raw.owned.length) ? raw.owned : [];
    if (raw.v === SAVE_VER) {
      for (var i = 0; i < BOATS.length; i++) {
        if (owned.indexOf(BOATS[i].id) !== -1 && s.owned.indexOf(BOATS[i].id) === -1) s.owned.push(BOATS[i].id);
      }
      if (typeof raw.boat === 'number' && raw.boat >= 0 && raw.boat < BOATS.length) s.boat = Math.floor(raw.boat);
    } else {
      // 옛 5단계 저장을 새 6단계로 이어받는다: 산 단계를 그대로 옮긴다
      // (나루배→갯바위, 통통배→나무 뗏목, 여객선→소형배, 전투함→중형배, 잠수함→여객선)
      for (var j = 0; j < LEGACY_BOAT_IDS.length && j < BOATS.length; j++) {
        if (owned.indexOf(LEGACY_BOAT_IDS[j]) !== -1 && s.owned.indexOf(BOATS[j].id) === -1) s.owned.push(BOATS[j].id);
      }
      if (typeof raw.boat === 'number' && raw.boat >= 0) {
        s.boat = clamp(Math.floor(raw.boat), 0, BOATS.length - 1);
        if (s.owned.indexOf(BOATS[s.boat].id) === -1) s.owned.push(BOATS[s.boat].id);
      }
    }
    if (s.owned.indexOf(BOATS[s.boat].id) === -1) {
      var top = 0;
      for (var m = 0; m < BOATS.length; m++) if (s.owned.indexOf(BOATS[m].id) !== -1) top = m;
      s.boat = top;
      if (s.owned.indexOf(BOATS[s.boat].id) === -1) s.owned.push(BOATS[s.boat].id);
    }
    s.v = SAVE_VER;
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
    controls: 'Space·버튼: 던지기 → 입질에 챔질 → 누르고 있으면 릴 감기 · 놓으면 장력 회복 · 화면 탭 가능',

    mount: function (root) {
      root.innerHTML =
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
            '<div class="fs-controls">' +
              '<button class="btn primary fs-action" type="button" id="fs-action">🎣 던지기</button>' +
              '<button class="btn fs-shop-btn" type="button" id="fs-shop-open">🏪 상점</button>' +
              '<button class="btn fs-dex-btn" type="button" id="fs-dex-open">📖 도감</button>' +
            '</div>' +
            '<p class="fs-hint">PC: <span class="kbd">Space</span> 던지기 → 입질에 챔질 → <b>누르고 있으면 릴 감기</b> · 놓으면 장력 회복 · 화면 클릭/탭 가능</p>' +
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

      var dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var storedBest = Arcade.storage.get(BEST_KEY, null);
      var best = (storedBest === null || storedBest === undefined) ? null : Number(storedBest);
      var dex = Arcade.storage.get(DEX_KEY, null);
      if (!dex || typeof dex !== 'object') dex = {};
      var save = loadSave();

      function persistSave() { Arcade.storage.set(SHOP_KEY, save); }
      persistSave();   // 옛 5단계 저장이면 새 6단계 형식으로 바로 옮겨 둔다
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
      var shadow = { x: 0, y: 0, active: false, dir: 1, s: 1, shark: false, color: '#0c3d6e' };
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
        var palette = ['#1d6fb8', '#2aa8c9', '#5a7fd6', '#e08a3a', '#b05ad6', '#4fbf8a', '#8a97a8'];
        for (var i = 0; i < 14; i++) {
          var shark = i === 3 || i === 11;
          ambient.push({
            x: rand(0, W), y: rand(250, 560),
            v: (Math.random() < 0.5 ? 1 : -1) * rand(14, 44) * (shark ? 0.7 : 1),
            len: shark ? rand(64, 96) : rand(22, 56),
            color: shark ? '#566b86' : palette[i % palette.length],
            alpha: rand(0.16, 0.3), shark: shark, bob: rand(0, TAU)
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
        if (state === 'idle') {
          actionBtn.textContent = '🎣 던지기';
          actionBtn.classList.add('primary');
        } else if (state === 'bite') {
          actionBtn.textContent = '❗ 챙기기! (누르고 있으면 감기)';
          actionBtn.classList.add('primary');
        } else if (state === 'fight') {
          actionBtn.textContent = '⚙️ 누르고 있으면 릴 감기';
          actionBtn.classList.add('primary');
        } else if (state === 'casting' || state === 'waiting') {
          actionBtn.textContent = '⬆ 당기기';
          actionBtn.classList.add('accent');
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
        shadow.s = fishShadowScale(fish);
        shadow.shark = !!fish.shark;
        shadow.color = fishColor(fish);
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
        persistSave();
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
        addRipple(bobber.tx, bobber.ty, 52);
        addRipple(bobber.tx, bobber.ty, 34);
        shadow.active = false;
        updateHud();
        updateActionBtn();
      }

      /* ── 입력 동작 ─────────────────────────────────── */
      function doAction() {
        if (!dexEl.hidden || !shopEl.hidden) return;
        if (state === 'idle') { startCast(); return; }
        if (state === 'casting' || state === 'waiting') { failCatch('너무 성급했어요! 물고기가 도망갔어요'); return; }
        if (state === 'bite') { hookFish(stateT < 0.55); return; }
        if (state === 'fight') return;
        if (state === 'result' && stateT > 0.6) { toIdle(); return; }
        if (state === 'fail' && stateT > 0.5) { toIdle(); return; }
      }
      function pressDown() {
        if (!dexEl.hidden || !shopEl.hidden) return;
        if (state === 'fight') { reelHeld = true; return; }
        if (state === 'bite') { hookFish(stateT < 0.55); reelHeld = true; return; }
        doAction();
      }
      function pressUp() { reelHeld = false; }

      /* ── 상점 ─────────────────────────────────────── */
      function buyBoat(index) {
        var b = BOATS[index];
        if (save.owned.indexOf(b.id) !== -1) {
          if (save.boat !== index) {
            save.boat = index;
            boatPop = 1;
            persistSave();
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
        persistSave();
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
        persistSave();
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
          bobber.x = bobber.tx + (pulling ? Math.sin(time * 22) * 5 : 0);
          bobber.y = bobber.ty + 4 + Math.sin(time * (pulling ? 20 : 6)) * (pulling ? 3.5 : 2);
          rippleT -= dt;
          if (rippleT <= 0) { rippleT = pulling ? 0.2 : 0.42; addRipple(bobber.tx + (pulling ? rand(-14, 14) : 0), bobber.ty, pulling ? 48 : 28); }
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
          bobber.x = bobber.tx;
          bobber.y = bobber.ty + Math.sin(time * 3.2) * 2;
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

      function drawFishShape(g, x, y, len, color, shark, facing, alpha) {
        g.save();
        g.translate(x, y);
        if (facing < 0) g.scale(-1, 1);
        g.globalAlpha = alpha;
        g.fillStyle = color;
        // 몸통
        g.beginPath();
        g.ellipse(0, 0, len * 0.5, len * (shark ? 0.2 : 0.23), 0, 0, TAU);
        g.fill();
        // 꼬리
        g.beginPath();
        g.moveTo(-len * 0.42, 0);
        g.lineTo(-len * 0.76, -len * (shark ? 0.26 : 0.22));
        g.lineTo(-len * 0.64, 0);
        g.lineTo(-len * 0.76, len * (shark ? 0.22 : 0.2));
        g.closePath();
        g.fill();
        // 등지느러미
        if (shark) {
          g.beginPath();
          g.moveTo(-len * 0.04, -len * 0.16);
          g.lineTo(len * 0.04, -len * 0.46);
          g.lineTo(len * 0.22, -len * 0.16);
          g.closePath();
          g.fill();
          // 가슴지느러미
          g.beginPath();
          g.moveTo(len * 0.08, len * 0.14);
          g.lineTo(-len * 0.1, len * 0.34);
          g.lineTo(len * 0.02, len * 0.12);
          g.closePath();
          g.fill();
        } else {
          g.beginPath();
          g.moveTo(-len * 0.12, -len * 0.18);
          g.lineTo(len * 0.04, -len * 0.36);
          g.lineTo(len * 0.2, -len * 0.14);
          g.closePath();
          g.fill();
        }
        // 배 밝은 색
        g.fillStyle = 'rgba(255,255,255,.28)';
        g.beginPath();
        g.ellipse(len * 0.04, len * 0.06, len * 0.33, len * 0.1, 0, 0, TAU);
        g.fill();
        // 눈
        g.fillStyle = 'rgba(255,255,255,.8)';
        g.beginPath();
        g.arc(len * 0.3, -len * 0.04, Math.max(1.2, len * 0.045), 0, TAU);
        g.fill();
        g.restore();
      }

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
          drawFishShape(ctx, am.x, gy, am.len, si === 3 ? '#4f7aa8' : am.color, am.shark, facing, am.alpha);
        }
        // 심해 · 빙하 스테이지: 먼 곳의 거대 고래 그림자
        if (si === 3) {
          var wx = ((time * 16) % (W + 400)) - 200;
          drawFishShape(ctx, wx, 300 + Math.sin(time * 0.6) * 14, 150, '#123a5e', true, 1, 0.34);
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

        // 입질 대기 중 물고기 그림자
        if (shadow.active && fish) {
          var sy = shadow.y + Math.sin(time * 2) * 3;
          var sl = 78 * shadow.s;
          if (fish.whale) sl = 150;
          drawFishShape(ctx, shadow.x, sy, sl, shadow.color, shadow.shark, shadow.dir >= 0 ? -1 : 1, 0.5);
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
          ctx.beginPath(); ctx.ellipse(bx, by + 10, 12, 4, 0, 0, TAU); ctx.fill();
        }
        ctx.strokeStyle = '#0c1240'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(bx, by - 14); ctx.lineTo(bx, by - 6); ctx.stroke();
        ctx.fillStyle = '#ff4d5d';
        ctx.beginPath(); ctx.arc(bx, by - 2, 8, Math.PI, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(bx, by - 2, 8, 0, Math.PI); ctx.fill();
        ctx.beginPath(); ctx.arc(bx, by - 2, 8, 0, TAU);
        ctx.lineWidth = 2; ctx.strokeStyle = '#0c1240'; ctx.stroke();
        ctx.fillStyle = '#ffe27a';
        ctx.beginPath(); ctx.arc(bx, by - 16, 3.2, 0, TAU); ctx.fill();
        ctx.stroke();

        // 걸린 물고기(입질 · 릴링) 그리기
        if ((state === 'bite' || state === 'fight') && fish && fight) {
          var f = fight;
          var pul = f.phase === 'pull';
          var scl = fishShadowScale(fish);
          var flen = 55 + clamp((scl - 0.5) / 2.1, 0, 1) * 160;
          if (fish.whale) flen = 215;
          var fx, fy;
          if (state === 'bite') {
            fx = bobber.tx + 46 + Math.sin(time * 9) * 26;
            fy = bobber.ty + 40 + Math.cos(time * 7) * 10;
          } else {
            fx = bobber.tx + 34 + f.dist * 210 * (pul ? 1 : 0.82) + Math.sin(time * (pul ? 15 : 6)) * (pul ? 18 : 7);
            fy = bobber.ty + 24 + f.dist * 132 * (pul ? 0.75 : 0.6) + Math.cos(time * (pul ? 13 : 5)) * 8;
            // 찌에서 물고기 입까지 줄
            ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(bobber.tx, bobber.ty + 4);
            ctx.quadraticCurveTo((bobber.tx + fx) / 2, (bobber.ty + fy) / 2 + (f.dist * 34 + 14), fx - 10, fy - 4);
            ctx.stroke();
          }
          drawFishShape(ctx, fx, fy, flen, fishColor(fish), !!(fish.shark || fish.whale), -1, 0.74);
          if (fish.whale) {
            // 고래 물보라
            ctx.fillStyle = 'rgba(235,250,255,.8)';
            for (var wp2 = 0; wp2 < 4; wp2++) {
              var wpx = fx + 30 + wp2 * 16 + Math.sin(time * 10 + wp2) * 6;
              ctx.beginPath(); ctx.arc(wpx, fy - 16 - Math.abs(Math.sin(time * 6 + wp2)) * 10, 3 + wp2 * 0.7, 0, TAU); ctx.fill();
            }
          }
        }

        // 입질 표시
        if (state === 'bite') {
          ctx.fillStyle = '#ff4d6d';
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 3;
          ctx.font = '900 30px ' + SANS;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.strokeText('❗', bx, by - 38 + Math.sin(time * 20) * 2);
          ctx.fillText('❗', bx, by - 38 + Math.sin(time * 20) * 2);
        } else if (state === 'waiting') {
          var wtxt = (itemLv('sonar') > 0 && fish)
            ? '📡 어군 탐지: ' + RARITY[fish.rarity].label + ' · ' + fish.name + ' 접근 중…'
            : '… 입질을 기다리는 중';
          ctx.save();
          ctx.font = '900 14px ' + SANS;
          var ww = ctx.measureText(wtxt).width + 30;
          rr(ctx, W / 2 - ww / 2, H - 42, ww, 28, 14);
          ctx.fillStyle = 'rgba(12,18,64,.72)';
          ctx.fill();
          ctx.fillStyle = '#ffe27a';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(wtxt, W / 2, H - 28);
          ctx.restore();
        }

        // 스테이지 표시 (좌측 상단)
        ctx.save();
        rr(ctx, 16, 14, 188, 30, 15);
        ctx.fillStyle = 'rgba(12,18,64,.72)'; ctx.fill();
        ctx.strokeStyle = 'rgba(255,226,122,.8)'; ctx.lineWidth = 1.8; ctx.stroke();
        ctx.fillStyle = '#ffe27a';
        ctx.font = '900 13px ' + SANS;
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText('STAGE ' + stageDef().num + ' · ' + stageDef().name, 28, 30);
        ctx.restore();
      }

      /* ── 릴링 HUD (입질 · 끌어올리기 · 장력) ─────────── */
      function drawFightHud() {
        if (state !== 'bite' && state !== 'fight') return;
        if (!fish || !fight) return;
        var f = fight;
        // 큰 배(여객선·군함)의 윗부분을 가리지 않도록 패널을 오른쪽으로 비켜 둔다
        var pw = 480, ph = (state === 'fight') ? 148 : 92;
        var px = W - pw - 20, py = 20, cx = px + pw / 2;
        ctx.save();
        rr(ctx, px, py, pw, ph, 16);
        ctx.fillStyle = 'rgba(12,18,64,.92)';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#ffe27a';
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (state === 'bite') {
          ctx.fillStyle = '#ffe27a';
          ctx.font = '900 18px ' + SANS;
          ctx.fillText('❗ 입질! 지금 누르면 챔질 성공 (놓쳐도 자동으로 걸려요)', cx, py + 30);
          ctx.fillStyle = '#d5defa';
          ctx.font = '800 12.5px ' + SANS;
          ctx.fillText('그다음 누르고 있으면 릴을 감고, 물고기가 버티면 손을 놓으세요!', cx, py + 58);
          ctx.restore();
          return;
        }

        var pulling = f.phase === 'pull';
        var rar = RARITY[fish.rarity];
        ctx.fillStyle = rar.color;
        ctx.beginPath(); ctx.arc(px + 30, py + 24, 7, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffe27a';
        ctx.font = '900 17px ' + SANS;
        ctx.textAlign = 'left';
        ctx.fillText('🎣 ' + rar.label + '급 물고기가 걸렸다!', px + 44, py + 26);
        ctx.textAlign = 'right';
        ctx.fillStyle = pulling ? '#ff8fa3' : '#86efac';
        ctx.font = '900 14px ' + SANS;
        ctx.fillText(pulling ? '🐟 버티는 중! 손을 놓으세요' : (reelHeld ? '⚙️ 감는 중…' : '▶ 지금 감으세요!'), px + pw - 18, py + 26);

        // 끌어올리기(거리) 바
        var barX = px + 24, barW = pw - 48;
        var barY = py + 40, barH = 20;
        rr(ctx, barX, barY, barW, barH, 11);
        ctx.fillStyle = '#0a1030'; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = '#7df3ff'; ctx.stroke();
        var prog = clamp(1 - f.dist, 0, 1);
        if (prog > 0.001) {
          var pg = ctx.createLinearGradient(barX, 0, barX + barW, 0);
          pg.addColorStop(0, '#35a8ef'); pg.addColorStop(1, '#4be08a');
          rr(ctx, barX + 2, barY + 2, Math.max(8, (barW - 4) * prog), barH - 4, 9);
          ctx.fillStyle = pg; ctx.fill();
        }
        // 물고기 아이콘 (끌어올린 위치)
        ctx.font = '800 15px ' + SANS; ctx.textAlign = 'center';
        ctx.fillText('🐟', barX + 8 + (barW - 16) * prog, barY + barH / 2);
        ctx.fillStyle = '#d5defa'; ctx.font = '800 11.5px ' + SANS; ctx.textAlign = 'left';
        ctx.fillText('끌어올리기 ' + Math.round(prog * 100) + '%', barX, barY + barH + 13);

        // 장력 바
        var ty = py + 84, th = 20;
        rr(ctx, barX, ty, barW, th, 11);
        ctx.fillStyle = '#0a1030'; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = '#ffb4c0'; ctx.stroke();
        var tk = clamp(f.tension / f.cap, 0, 1);
        if (tk > 0.001) {
          var tg = ctx.createLinearGradient(barX, 0, barX + barW, 0);
          tg.addColorStop(0, '#4be08a'); tg.addColorStop(0.55, '#ffe27a'); tg.addColorStop(0.85, '#ff7a5c'); tg.addColorStop(1, '#ff3b5c');
          rr(ctx, barX + 2, ty + 2, Math.max(8, (barW - 4) * tk), th - 4, 9);
          ctx.fillStyle = tg; ctx.fill();
        }
        // 위험선 (장력 한계 80% 표시)
        var dl = barX + barW * 0.8;
        ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(dl, ty - 3); ctx.lineTo(dl, ty + th + 3); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = tk > 0.8 ? '#ff8fa3' : '#d5defa';
        ctx.font = '800 11.5px ' + SANS; ctx.textAlign = 'left';
        ctx.fillText('줄 장력 ' + Math.round(tk * 100) + '%  (100%에서 줄이 끊어져요)', barX, ty + th + 13);
        // 조작 안내
        ctx.fillStyle = '#ffe27a'; ctx.font = '900 13px ' + SANS; ctx.textAlign = 'center';
        ctx.fillText('누르고 있으면 감기 · 물고기가 버티면 놓기 (Space · 버튼 · 화면 꾹) · 장비 ' + f.gear.toFixed(2), cx, py + ph - 13);
        // 장비가 약하면 경고 (장력 수치 줄 오른쪽에 따로 — 안내문과 겹치지 않게)
        if (f.gear / f.power < 0.62) {
          ctx.fillStyle = 'rgba(255,120,140,.98)';
          ctx.font = '900 12px ' + SANS; ctx.textAlign = 'right';
          ctx.fillText('⚠ 장비가 버거워요 — 낚싯대·릴 업그레이드!', px + pw - 20, ty + th + 13);
        }
        ctx.restore();
      }

      function drawResultCard(r, px, py, pw, ph, compact) {
        var rar = r.rarity;
        rr(ctx, px, py, pw, ph, 18);
        ctx.fillStyle = 'rgba(255,253,245,.97)';
        ctx.fill();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#1c2258';
        ctx.stroke();

        var rw = compact ? 92 : 112;
        rr(ctx, px + pw / 2 - rw / 2, py - 14, rw, 28, 14);
        ctx.fillStyle = rar.color;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#1c2258';
        ctx.stroke();
        ctx.fillStyle = (r.fish.rarity === 'epic') ? '#ffffff' : '#10174d';
        ctx.font = '900 13px ' + SANS;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(rar.label, px + pw / 2, py + 1);

        var emojiSize = compact ? 48 : 72;
        ctx.font = '700 ' + emojiSize + 'px ' + SANS;
        ctx.fillText(r.fish.emoji, px + pw / 2, py + (compact ? 54 : 74));
        if (r.newDex) {
          ctx.save();
          ctx.translate(px + pw / 2 + (compact ? 54 : 78), py + (compact ? 30 : 46));
          ctx.rotate(-0.18);
          ctx.fillStyle = '#ff3fd8';
          rr(ctx, -28, -11, 56, 22, 7);
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.font = '900 12px ' + MONO;
          ctx.fillText('NEW!', 0, 1);
          ctx.restore();
        }

        ctx.fillStyle = '#1c2258';
        ctx.font = (compact ? '900 20px ' : '900 27px ') + SANS;
        ctx.fillText(r.fish.name, px + pw / 2, py + (compact ? 92 : 126));
        ctx.fillStyle = '#4a5488';
        ctx.font = '800 ' + (compact ? 12.5 : 15) + 'px ' + SANS;
        ctx.fillText(r.size + ' cm · 최대 ' + r.fish.max + ' cm', px + pw / 2, py + (compact ? 114 : 152));

        ctx.fillStyle = r.perfect ? '#c2570c' : '#1c2258';
        ctx.font = '900 ' + (compact ? 20 : 28) + 'px ' + MONO;
        ctx.fillText('+' + Arcade.fmtNumber(r.pts) + '점', px + pw / 2, py + (compact ? 142 : 190));
        ctx.fillStyle = '#b8860b';
        ctx.font = '900 ' + (compact ? 13 : 15) + 'px ' + SANS;
        ctx.fillText('🪙 +' + r.coins + ' 코인', px + pw / 2, py + (compact ? 164 : 218));
        if (r.perfect) {
          ctx.fillStyle = '#e07800';
          ctx.font = '900 14px ' + SANS;
          ctx.fillText('★ 완벽한 릴링! 1.5배 보너스 ★', px + pw / 2, py + (compact ? ph - 16 : ph - 28));
        }
        if (r.whale) {
          ctx.fillStyle = '#2563eb';
          ctx.font = '900 13px ' + SANS;
          ctx.fillText('🐋 대왕 고래 포획!', px + pw / 2, py + (compact ? 12 : 22));
        }
      }

      function drawResult() {
        var r = result;
        var extra = r.extra || null;
        if (extra) {
          var pw = 300, ph = 250, py = 150;
          var gap = 14;
          var totalW = pw * 2 + gap;
          drawResultCard(r, (W - totalW) / 2, py, pw, ph, true);
          drawResultCard(extra, (W - totalW) / 2 + pw + gap, py, pw, ph, true);
          ctx.save();
          ctx.fillStyle = 'rgba(12,18,64,.9)';
          rr(ctx, W / 2 - 78, py + ph + 10, 156, 28, 14); ctx.fill();
          ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 2; ctx.stroke();
          ctx.fillStyle = '#ffe27a';
          ctx.font = '900 12.5px ' + SANS;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('🧲 한 마리 더!', W / 2, py + ph + 24);
          ctx.restore();
        } else {
          var px = (W - 420) / 2, pw2 = 420, py2 = 150, ph2 = 310;
          drawResultCard(r, px, py2, pw2, ph2, false);
        }
        ctx.save();
        var htxt = stateT > 0.6 ? 'Space · 던지기 버튼으로 계속' : '도감에 기록하는 중…';
        ctx.font = '800 12.5px ' + SANS;
        var htw = ctx.measureText(htxt).width;
        rr(ctx, W / 2 - htw / 2 - 14, 500, htw + 28, 26, 13);
        ctx.fillStyle = 'rgba(12,18,64,.72)'; ctx.fill();
        ctx.fillStyle = '#ffe9a8';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(htxt, W / 2, 513);
        ctx.restore();
      }

      function drawIdleGuide() {
        ctx.save();
        var txt = state === 'idle' ? '🎣 Space · 던지기 버튼으로 낚싯대를 던지세요!' : failMsg;
        if (state === 'idle' || state === 'fail') {
          ctx.font = '900 15px ' + SANS;
          var tw = ctx.measureText(txt).width;
          var bw = tw + 40;
          rr(ctx, W / 2 - bw / 2, H - 54, bw, 34, 17);
          ctx.fillStyle = 'rgba(12,18,64,.82)';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = state === 'fail' ? '#ff8fa3' : '#ffe27a';
          ctx.stroke();
          ctx.fillStyle = state === 'fail' ? '#ffd7de' : '#ffe27a';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(txt, W / 2, H - 37);
        }
        ctx.restore();
      }

      function render() {
        drawScene();
        if (state === 'bite' || state === 'fight') drawFightHud();
        if (state === 'result' && result) drawResult();
        drawIdleGuide();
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
              '<span class="fs-dex-emoji" aria-hidden="true">' + f.emoji + '</span>' +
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
      actionBtn.addEventListener('pointerdown', function (e) {
        if (!dexEl.hidden || !shopEl.hidden) return;
        if (state === 'fight') { e.preventDefault(); reelHeld = true; }
        else if (state === 'bite') { e.preventDefault(); hookFish(stateT < 0.55); reelHeld = true; }
      }, { signal: ac.signal });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (t) {
        actionBtn.addEventListener(t, function () { reelHeld = false; }, { signal: ac.signal });
      });
      actionBtn.addEventListener('click', function () {
        if (state === 'fight' || state === 'bite') { actionBtn.blur(); return; }
        doAction();
        actionBtn.blur();
      }, { signal: ac.signal });

      canvas.addEventListener('pointerdown', function (e) {
        if (!dexEl.hidden || !shopEl.hidden) return;
        if (state === 'result' || state === 'fail') return;
        e.preventDefault();
        if (state === 'fight') { reelHeld = true; }
        else if (state === 'bite') { hookFish(stateT < 0.55); reelHeld = true; }
        else doAction();
      }, { signal: ac.signal });
      window.addEventListener('pointerup', function () { reelHeld = false; }, { signal: ac.signal });
      window.addEventListener('pointercancel', function () { reelHeld = false; }, { signal: ac.signal });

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
      rafId = window.requestAnimationFrame(frame);

      return {
        destroy: function () {
          destroyed = true;
          if (Arcade.setEscGuard) Arcade.setEscGuard(null);
          if (rafId) window.cancelAnimationFrame(rafId);
          try { ac.abort(); } catch (e) {}
        }
      };
    }
  });
})();
