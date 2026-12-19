/* 동구 아케이드 — 게임 15: 동구 월척 낚시 (와이드 바다 · 5단계 선박 · 아이템 상점 · 물고기 도감 22종) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;

  var W = 960, H = 600;
  var WATER_Y = 205;
  var BEST_KEY = 'best_fishing';
  var DEX_KEY = 'fish_dex';
  var SHOP_KEY = 'fishing_shop';
  var MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  var SANS = '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
  var TAU = Math.PI * 2;

  var RARITY = {
    common: { label: '일반', color: '#34c76a', ink: '#0b8a4c', weight: 58, zone: 0.30,  speed: 0.95 },
    rare:   { label: '희귀', color: '#35a8ef', ink: '#0b6fb8', weight: 27, zone: 0.24,  speed: 1.22 },
    epic:   { label: '영웅', color: '#9a6bff', ink: '#6a34c9', weight: 11, zone: 0.19,  speed: 1.50 },
    legend: { label: '전설', color: '#ffc83d', ink: '#b5600a', weight: 4,  zone: 0.145, speed: 1.80 }
  };

  /* depth: 1 얕은 바다 · 2 중간 수심 · 3 깊은 바다 · 4 심해 */
  var FISH = [
    { id: 'minnow',    name: '피라미',       emoji: '🐟', rarity: 'common', pts: 40,   min: 8,   max: 16,  depth: 1 },
    { id: 'carp',      name: '붕어',         emoji: '🐠', rarity: 'common', pts: 60,   min: 12,  max: 30,  depth: 1 },
    { id: 'catfish',   name: '메기',         emoji: '🐟', rarity: 'common', pts: 85,   min: 25,  max: 55,  depth: 1 },
    { id: 'mackerel',  name: '고등어',       emoji: '🐟', rarity: 'common', pts: 90,   min: 20,  max: 40,  depth: 1 },
    { id: 'bass',      name: '배스',         emoji: '🐠', rarity: 'rare',   pts: 160,  min: 25,  max: 50,  depth: 1 },
    { id: 'trout',     name: '송어',         emoji: '🐟', rarity: 'rare',   pts: 200,  min: 28,  max: 62,  depth: 1 },
    { id: 'mandarin',  name: '쏘가리',       emoji: '🐡', rarity: 'rare',   pts: 240,  min: 22,  max: 48,  depth: 1 },
    { id: 'seabream',  name: '참돔',         emoji: '🐠', rarity: 'rare',   pts: 300,  min: 30,  max: 55,  depth: 2 },
    { id: 'spanish',   name: '삼치',         emoji: '🐟', rarity: 'rare',   pts: 340,  min: 40,  max: 85,  depth: 2 },
    { id: 'eel',       name: '민물장어',     emoji: '🐍', rarity: 'epic',   pts: 420,  min: 50,  max: 95,  depth: 1 },
    { id: 'salmon',    name: '연어',         emoji: '🐟', rarity: 'epic',   pts: 480,  min: 55,  max: 100, depth: 2 },
    { id: 'sturgeon',  name: '철갑상어',     emoji: '🐋', rarity: 'epic',   pts: 600,  min: 80,  max: 150, depth: 2 },
    { id: 'ray',       name: '가오리',       emoji: '🐠', rarity: 'epic',   pts: 720,  min: 60,  max: 140, depth: 2 },
    { id: 'octopus',   name: '대왕 문어',    emoji: '🐙', rarity: 'epic',   pts: 820,  min: 70,  max: 160, depth: 3 },
    { id: 'tuna',      name: '참치',         emoji: '🐟', rarity: 'epic',   pts: 950,  min: 110, max: 220, depth: 2 },
    { id: 'blueshark', name: '청상아리',     emoji: '🦈', rarity: 'epic',   pts: 1100, min: 130, max: 260, depth: 2, shark: true },
    { id: 'giantcarp', name: '월척 잉어',    emoji: '🐠', rarity: 'legend', pts: 1000, min: 70,  max: 115, depth: 1 },
    { id: 'goldcarp',  name: '황금 잉어',    emoji: '✨', rarity: 'legend', pts: 1400, min: 60,  max: 95,  depth: 1 },
    { id: 'catking',   name: '메기 대왕',    emoji: '🐋', rarity: 'legend', pts: 1800, min: 120, max: 210, depth: 1 },
    { id: 'greatwhite', name: '백상아리',    emoji: '🦈', rarity: 'legend', pts: 2400, min: 200, max: 450, depth: 3, shark: true },
    { id: 'giantsquid', name: '대왕 오징어', emoji: '🦑', rarity: 'legend', pts: 2800, min: 180, max: 380, depth: 4 },
    { id: 'abyss',     name: '전설의 심해어', emoji: '🐉', rarity: 'legend', pts: 4200, min: 300, max: 600, depth: 4 }
  ];

  /* 5단계 선박: depth(닿는 수심) · zoneMul(입질 구간) · gaugeSpeed(낮을수록 느림) · bonus(점수 배율) */
  var BOATS = [
    { id: 'ferry',   name: '나루배', icon: '🛶', cost: 0,   depth: 1, zoneMul: 1.00, gaugeSpeed: 1.00, bonus: 1.00,
      desc: '기본 나무 배 · 얕은 바다', heroX: 108, deckY: 192, rodTip: { x: 198, y: 150 } },
    { id: 'motor',   name: '통통배', icon: '🚤', cost: 25,  depth: 2, zoneMul: 1.08, gaugeSpeed: 0.95, bonus: 1.12,
      desc: '빠른 모터보트 · 중간 수심 개방 (상어 · 참치)', heroX: 108, deckY: 187, rodTip: { x: 206, y: 142 } },
    { id: 'liner',   name: '여객선', icon: '⛴️', cost: 70,  depth: 2, zoneMul: 1.18, gaugeSpeed: 0.90, bonus: 1.28,
      desc: '2층 여객선 · 입질 구간이 넓어짐', heroX: 118, deckY: 164, rodTip: { x: 224, y: 118 } },
    { id: 'warship', name: '전투함', icon: '🚢', cost: 150, depth: 3, zoneMul: 1.28, gaugeSpeed: 0.84, bonus: 1.50,
      desc: '현대 전투함 · 깊은 바다 개방 (백상아리 · 대왕 문어)', heroX: 112, deckY: 170, rodTip: { x: 218, y: 126 } },
    { id: 'sub',     name: '잠수함', icon: '🌊', cost: 320, depth: 4, zoneMul: 1.40, gaugeSpeed: 0.78, bonus: 1.80,
      desc: '수면 아래 잠수 · 심해 탐험 (대왕 오징어 · 전설의 심해어)', heroX: 148, deckY: 165, rodTip: { x: 246, y: 128 } }
  ];

  var ITEMS = [
    { id: 'rod',    name: '강화 낚싯대', icon: '🎣', maxLv: 3, costs: [10, 18, 28], desc: '입질 구간이 단계마다 +8% 넓어져요' },
    { id: 'reel',   name: '전동 릴',     icon: '⚙️', maxLv: 3, costs: [14, 24, 36], desc: '게이지 속도가 단계마다 -7% 느려져요' },
    { id: 'bait',   name: '황금 미끼',   icon: '✨', maxLv: 1, costs: [22],           desc: '희귀 이상 어종 확률이 1.8배 올라가요' },
    { id: 'sonar',  name: '어군 탐지기', icon: '📡', maxLv: 1, costs: [18],           desc: '입질 대기 -45% · 다음 어종을 미리 알려줘요' },
    { id: 'magnet', name: '자석 미끼',   icon: '🧲', maxLv: 1, costs: [30],           desc: '20% 확률로 물고기 한 마리를 더 끌어올려요' },
    { id: 'net',    name: '대형 어망',   icon: '🕸️', maxLv: 0, costs: [20],           desc: '충전 3회 · 버튼 / N 키로 타이밍 없이 즉시 포획' }
  ];
  var ITEM_MAP = {};
  for (var ii = 0; ii < ITEMS.length; ii++) ITEM_MAP[ITEMS[0 + ii].id] = ITEMS[ii];

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function rr(ctx, x, y, w, h, r) {
    var q = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + q, y);
    ctx.arcTo(x + w, y, x + w, y + h, q);
    ctx.arcTo(x + w, y + h, x, y + h, q);
    ctx.arcTo(x, y + h, x, y, q);
    ctx.arcTo(x, y, x + w, y, q);
    ctx.closePath();
  }

  /* ── 저장(상점 지갑 · 보유 선박 · 아이템) ───────── */
  function defaultSave() {
    return { coins: 0, boat: 0, owned: ['ferry'], items: { rod: 0, reel: 0, bait: 0, sonar: 0, magnet: 0, net: 0 }, netCharges: 0 };
  }
  function loadSave() {
    var raw = Arcade.storage.get(SHOP_KEY, null);
    var s = defaultSave();
    if (!raw || typeof raw !== 'object') return s;
    if (typeof raw.coins === 'number' && raw.coins >= 0) s.coins = Math.floor(raw.coins);
    if (typeof raw.boat === 'number' && raw.boat >= 0 && raw.boat < BOATS.length) s.boat = raw.boat;
    if (raw.owned && raw.owned.length) {
      for (var i = 0; i < BOATS.length; i++) {
        if (raw.owned.indexOf(BOATS[i].id) !== -1 && s.owned.indexOf(BOATS[i].id) === -1) s.owned.push(BOATS[i].id);
      }
    }
    if (raw.items && typeof raw.items === 'object') {
      for (var k = 0; k < ITEMS.length; k++) {
        var it = ITEMS[k];
        var lv = Math.floor(Number(raw.items[it.id]) || 0);
        if (it.maxLv > 0) s.items[it.id] = clamp(lv, 0, it.maxLv);
      }
    }
    if (typeof raw.netCharges === 'number' && raw.netCharges > 0) s.netCharges = Math.min(99, Math.floor(raw.netCharges));
    if (s.owned.indexOf(BOATS[s.boat].id) === -1) s.boat = 0;
    return s;
  }

  Arcade.register({
    id: 'fishing',
    title: '동구 월척 낚시',
    emoji: '🎣',
    theme: 'fishing',
    tags: ['타이밍', '낚시', '상점'],
    desc: '넓어진 바다에서 물고기를 잡아 코인을 모으고, 나루배 → 통통배 → 여객선 → 전투함 → 잠수함으로 갈아타며 상어와 전설의 심해어에 도전하세요!',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    guide:
      '<h2>게임 방법</h2>' +
      '<ul>' +
        '<li><strong>던지기</strong>(<span class="kbd">Space</span>·버튼·화면 탭)로 찌를 넓은 바다에 던지고, <strong>입질!</strong>이 오면 움직이는 표시가 초록 구간 안에 있을 때 <strong>당기기</strong>로 누르세요!</li>' +
        '<li>구간 한가운데면 <strong>PERFECT</strong> 1.5배. 물고기는 <strong>점수</strong>와 <strong>🪙 코인</strong>을 주고, 물고기 도감(22종)에 기록돼요.</li>' +
        '<li><strong>🏪 상점</strong>에서 코인으로 <strong>선박 5단계</strong>(나루배 → 통통배 → 여객선 → 전투함 → 잠수함)와 <strong>낚시 아이템</strong>(강화 낚싯대 · 전동 릴 · 황금 미끼 · 어군 탐지기 · 자석 미끼 · 대형 어망)을 사세요.</li>' +
        '<li>배가 좋아지면 <strong>더 깊은 수심</strong>에 닿아 청상아리·참치·백상아리·대왕 오징어·전설의 심해어가 나타나고, 입질 구간·점수 배율도 올라가요. 잠수함은 수면 아래로 잠수해 심해를 탐험해요!</li>' +
        '<li><strong>🕸️ 대형 어망</strong>은 충전을 쓰면 타이밍 없이 즉시 물고기를 잡아요. <strong>📖 도감</strong>에서 잡은 최대 크기와 횟수를 볼 수 있어요.</li>' +
        '<li>PC: <span class="kbd">Space</span>/<span class="kbd">Enter</span> 던지기·당기기 · <span class="kbd">N</span> 어망 · 화면 클릭. 모바일: 큰 버튼 또는 화면 탭.</li>' +
      '</ul>' +
      '<p>점수와 도감은 서버가 아닌 내 브라우저에만 저장돼요(상점 지갑·보유 배·아이템 포함).</p>',

    mount: function (root) {
      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🎣 동구 월척 낚시</h1>' +
              '<p class="sub">넓은 바다 · 5단계 선박 · 상어와 심해어를 노려라!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">점수</span><span class="val" id="fs-score">0</span></div>' +
              '<div class="pill"><span class="lbl">코인</span><span class="val" id="fs-coins">0</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="fs-best">-</span></div>' +
              '<div class="pill"><span class="lbl">도감</span><span class="val" id="fs-dexcount">0/22</span></div>' +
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
                '<p class="fs-dex-sub">물고기를 잡아 모은 코인으로 배를 업그레이드하고 낚시 아이템을 사세요.</p>' +
                '<h4 class="fs-shop-h">🚢 선박 (5단계) <small id="fs-shop-boatnow"></small></h4>' +
                '<div class="fs-shop-boats" id="fs-shop-boats"></div>' +
                '<h4 class="fs-shop-h">🎒 낚시 아이템</h4>' +
                '<div class="fs-shop-items" id="fs-shop-items"></div>' +
              '</div>' +
            '</div>' +
            '<div class="fs-controls">' +
              '<button class="btn primary fs-action" type="button" id="fs-action">🎣 던지기</button>' +
              '<button class="btn fs-net-btn" type="button" id="fs-net">🕸️ 어망 (0)</button>' +
              '<button class="btn fs-shop-btn" type="button" id="fs-shop-open">🏪 상점</button>' +
              '<button class="btn fs-dex-btn" type="button" id="fs-dex-open">📖 도감</button>' +
            '</div>' +
            '<p class="fs-hint">PC: <span class="kbd">Space</span> 던지기·당기기 · <span class="kbd">N</span> 어망 · 화면 클릭 · 모바일: 큰 버튼 또는 화면 탭</p>' +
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
      var netBtn = $('fs-net');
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
      function boatDef() { return BOATS[save.boat] || BOATS[0]; }
      function itemLv(id) { return save.items[id] || 0; }

      var state = 'idle'; // idle | casting | waiting | bite | result | fail
      var stateT = 0;
      var time = 0;
      var score = 0;
      var streak = 0;
      var fish = null;
      var result = null;
      var failMsg = '';
      var waitT = 0;
      var bobber = { x: 198, y: 150, fromX: 190, fromY: 150, tx: 600, ty: 300 };
      var gauge = { t: 0, pos: 0, center: 0.5, width: 0.3, speed: 1 };
      var ripples = [];
      var rippleT = 0;
      var shadow = { x: 0, y: 0, active: false, dir: 1, s: 1, shark: false, color: '#0c3d6e' };
      var diveK = save.boat === 4 ? 1 : 0;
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
      (function seedAmbient() {
        var palette = ['#1d6fb8', '#2aa8c9', '#5a7fd6', '#e08a3a', '#b05ad6', '#4fbf8a', '#8a97a8'];
        for (var i = 0; i < 14; i++) {
          var shark = i === 3 || i === 11;
          ambient.push({
            x: rand(0, W), y: rand(240, 570),
            v: (Math.random() < 0.5 ? 1 : -1) * rand(14, 44) * (shark ? 0.7 : 1),
            len: shark ? rand(64, 96) : rand(22, 56),
            color: shark ? '#566b86' : palette[i % palette.length],
            alpha: rand(0.16, 0.3), shark: shark, bob: rand(0, TAU)
          });
        }
        for (var b = 0; b < 16; b++) bubbles.push({ x: rand(0, W), y: rand(WATER_Y, H), r: rand(1.5, 4), v: rand(12, 30), ph: rand(0, TAU) });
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
        netBtn.textContent = '🕸️ 어망 (' + save.netCharges + ')';
        netBtn.classList.toggle('poor', save.netCharges <= 0);
        netBtn.disabled = save.netCharges <= 0;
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
        if (state === 'idle') {
          actionBtn.textContent = '🎣 던지기';
          actionBtn.classList.add('primary');
          actionBtn.classList.remove('accent');
        } else if (state === 'bite') {
          actionBtn.textContent = '⬆ 지금 당기기!';
          actionBtn.classList.add('primary');
          actionBtn.classList.remove('accent');
        } else if (state === 'casting' || state === 'waiting') {
          actionBtn.textContent = '⬆ 당기기';
          actionBtn.classList.remove('primary');
          actionBtn.classList.add('accent');
        } else {
          actionBtn.textContent = '🎣 다시 던지기';
          actionBtn.classList.remove('primary');
          actionBtn.classList.add('accent');
        }
      }

      /* ── 어종 뽑기 (배 수심 · 황금 미끼 반영) ─────── */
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
        var r = RARITY[f.rarity];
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
        shadow.active = false;
        updateActionBtn();
      }

      function startCast() {
        var tip = boatDef().rodTip;
        state = 'casting';
        stateT = 0;
        bobber.fromX = tip.x;
        bobber.fromY = tip.y;
        bobber.tx = rand(310, 905);
        var maxY = [0, 322, 415, 495, 560][boatDef().depth] || 322;
        bobber.ty = rand(236, maxY);
        bobber.x = tip.x;
        bobber.y = tip.y;
        shadow.active = false;
        updateActionBtn();
      }

      function startWaiting() {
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

      function startBite() {
        var b = boatDef();
        var rar = RARITY[fish.rarity];
        state = 'bite';
        stateT = 0;
        gauge.t = 0.12 + Math.random() * 0.4;
        gauge.width = Math.min(0.62, rar.zone * b.zoneMul * (1 + 0.08 * itemLv('rod')));
        gauge.speed = rar.speed * b.gaugeSpeed * (1 - 0.07 * itemLv('reel'));
        gauge.center = rand(gauge.width / 2 + 0.07, 1 - gauge.width / 2 - 0.07);
        gauge.pos = 0;
        addRipple(bobber.tx, bobber.ty, 46);
        addRipple(bobber.tx, bobber.ty, 30);
        hideBanner();
        updateActionBtn();
      }

      function failCatch(msg) {
        state = 'fail';
        stateT = 0;
        failMsg = msg;
        streak = 0;
        updateHud();
        shadow.active = false;
        showBanner('도망갔다!', 'boss', 1.0);
        updateActionBtn();
      }

      function recordCatch(f, size, ratio, perfect, viaNet) {
        var rar = RARITY[f.rarity];
        var b = boatDef();
        var streakNow = streak + 1;
        var mult = (0.8 + 0.4 * ratio) * (perfect ? 1.5 : 1) * (1 + 0.1 * Math.min(streakNow - 1, 10)) * b.bonus;
        if (viaNet) mult *= 0.9;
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
        return { fish: f, size: size, ratio: ratio, pts: pts, coins: coinsGain, perfect: perfect, newDex: newDex, rarity: rar, viaNet: !!viaNet };
      }

      function rollSize(f) {
        var ratio = Math.pow(Math.random(), 0.65);
        var size = Math.round(f.min + (f.max - f.min) * ratio);
        return { size: size, ratio: ratio };
      }

      function catchFish(perfect) {
        var rs = rollSize(fish);
        result = recordCatch(fish, rs.size, rs.ratio, perfect, false);
        // 자석 미끼: 20% 확률로 한 마리 더
        if (itemLv('magnet') > 0 && Math.random() < 0.2) {
          var extra = pickFish();
          if (extra.id === fish.id) extra = pickFish();
          var es = rollSize(extra);
          var er = recordCatch(extra, es.size, es.ratio, false, false);
          result.extra = er;
        }
        state = 'result';
        stateT = 0;
        hideBanner();
        addRipple(bobber.tx, bobber.ty, 52);
        addRipple(bobber.tx, bobber.ty, 34);
        shadow.active = false;
        updateHud();
        updateActionBtn();
      }

      function resolveBite() {
        var half = gauge.width / 2;
        var d = Math.abs(gauge.pos - gauge.center);
        if (d <= half) catchFish(d <= half * 0.35);
        else failCatch('아깝다! 타이밍이 조금 어긋났어요');
      }

      function useNet() {
        if (save.netCharges <= 0) { showBanner('어망 충전이 없어요 · 상점에서 구매!', '', 1.1); return; }
        if (state === 'result' || state === 'fail') return;
        save.netCharges -= 1;
        persistSave();
        var f = pickFish();
        var rs = rollSize(f);
        streak = Math.max(0, streak - 1); // 어망은 콤보 계산 전에 1 줄여 강제 캐치가 과하게 커지지 않게
        result = recordCatch(f, rs.size, rs.ratio, false, true);
        if (itemLv('magnet') > 0 && Math.random() < 0.2) {
          var extra = pickFish();
          if (extra.id === f.id) extra = pickFish();
          var es = rollSize(extra);
          result.extra = recordCatch(extra, es.size, es.ratio, false, false);
        }
        state = 'result';
        stateT = 0;
        shadow.active = false;
        var tip = boatDef().rodTip;
        bobber.tx = rand(310, 880);
        bobber.ty = rand(240, [0, 322, 415, 495, 560][boatDef().depth] || 322);
        bobber.x = bobber.tx;
        bobber.y = bobber.ty;
        addRipple(bobber.tx, bobber.ty, 56);
        addRipple(bobber.tx, bobber.ty, 36);
        hideBanner();
        updateHud();
        updateActionBtn();
      }

      function doAction() {
        if (!dexEl.hidden || !shopEl.hidden) return;
        if (state === 'idle') { startCast(); return; }
        if (state === 'casting' || state === 'waiting') { failCatch('너무 성급했어요! 물고기가 도망갔어요'); return; }
        if (state === 'bite') { resolveBite(); return; }
        if (state === 'result' && stateT > 0.6) { toIdle(); return; }
        if (state === 'fail' && stateT > 0.5) { toIdle(); return; }
      }

      /* ── 상점 ─────────────────────────────────────── */
      function buyBoat(index) {
        var b = BOATS[index];
        if (save.owned.indexOf(b.id) !== -1) {
          if (save.boat !== index) {
            save.boat = index;
            boatPop = 1;
            persistSave();
            showBanner(b.icon + ' ' + b.name + ' 탑승!', '', 1.0);
            resetIdleBobber();
          }
          renderShop();
          updateHud();
          return;
        }
        if (save.coins < b.cost) { showBanner('코인이 부족해요 (' + b.cost + '🪙 필요)', '', 1.0); return; }
        save.coins -= b.cost;
        save.owned.push(b.id);
        save.boat = index;
        boatPop = 1;
        persistSave();
        showBanner(b.icon + ' ' + b.name + ' 구매 완료!', '', 1.1);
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
        if (id === 'net') {
          if (save.coins < it.costs[0]) { showBanner('코인이 부족해요 (' + it.costs[0] + '🪙 필요)', '', 1.0); return; }
          save.coins -= it.costs[0];
          save.netCharges = Math.min(99, save.netCharges + 3);
          persistSave();
          showBanner('🕸️ 대형 어망 충전 +3', '', 1.0);
          renderShop();
          updateHud();
          return;
        }
        var lv = save.items[id] || 0;
        if (lv >= it.maxLv) return;
        var cost = it.costs[lv];
        if (save.coins < cost) { showBanner('코인이 부족해요 (' + cost + '🪙 필요)', '', 1.0); return; }
        save.coins -= cost;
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
          else if (save.coins >= b.cost) { label = b.cost + ' 🪙 구매'; cls = 'buy'; }
          else { label = b.cost + ' 🪙'; cls = 'locked'; }
          h += '<div class="fs-shop-card' + (riding ? ' riding' : '') + (owned ? ' owned' : '') + '">' +
            '<span class="fs-shop-ico" aria-hidden="true">' + b.icon + '</span>' +
            '<div class="fs-shop-info"><b>' + (i + 1) + '단계 · ' + b.name + '</b>' +
            '<small>' + b.desc + '</small>' +
            '<small class="fs-shop-stat">수심 ' + b.depth + ' · 구간 ×' + b.zoneMul.toFixed(2) + ' · 점수 ×' + b.bonus.toFixed(2) + '</small></div>' +
            '<button class="btn fs-shop-buy ' + cls + '" type="button" data-boat="' + i + '"' + (owned && riding ? ' disabled' : '') + '>' + label + '</button>' +
            '</div>';
        }
        shopBoatsEl.innerHTML = h;

        var ih = '';
        for (var k = 0; k < ITEMS.length; k++) {
          var it = ITEMS[k];
          var itxt, icls, idis = '';
          if (it.id === 'net') {
            itxt = it.costs[0] + ' 🪙 · 충전 +3';
            icls = save.coins >= it.costs[0] ? 'buy' : 'locked';
            ih += '<div class="fs-shop-card owned">' +
              '<span class="fs-shop-ico" aria-hidden="true">' + it.icon + '</span>' +
              '<div class="fs-shop-info"><b>' + it.name + ' <em>보유 충전 ' + save.netCharges + '회</em></b>' +
              '<small>' + it.desc + '</small></div>' +
              '<button class="btn fs-shop-buy ' + icls + '" type="button" data-item="net">' + itxt + '</button>' +
              '</div>';
            continue;
          }
          var lv = save.items[it.id] || 0;
          var maxed = lv >= it.maxLv;
          if (maxed) { itxt = '최대 레벨 ✓'; icls = 'own'; idis = ' disabled'; }
          else {
            var c = it.costs[lv];
            itxt = c + ' 🪙 구매';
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

        var wantDive = save.boat === 4 ? 1 : 0;
        diveK += (wantDive - diveK) * Math.min(1, dt * 2.4);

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
        for (i = ripples.length - 1; i >= 0; i--) {
          ripples[i].t += dt;
          if (ripples[i].t > ripples[i].life) ripples.splice(i, 1);
        }

        stateT += dt;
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
          shadow.x += (bobber.tx - shadow.x) * Math.min(1, dt * 5);
          shadow.y += (bobber.ty + 20 - shadow.y) * Math.min(1, dt * 5);
          gauge.t += dt * gauge.speed;
          var p = gauge.t % 2;
          gauge.pos = p < 1 ? p : 2 - p;
          if (stateT > 6.5) failCatch('시간이 너무 오래 걸렸어요! 물고기가 도망갔어요');
        } else if (state === 'result') {
          bobber.x = bobber.tx;
          bobber.y = bobber.ty + Math.sin(time * 3.2) * 2;
          if (stateT > 3.0) toIdle();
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

      /* ── 선박 그리기 ───────────────────────────────── */
      function drawBoat(time) {
        var lv = save.boat;
        var bob = Math.sin(time * 1.7) * 2.2;
        var x = 0, y = WATER_Y + bob;
        var pop = 1 + boatPop * 0.12;

        if (lv === 0) {
          // 나루배: 작은 나무 돛단배 느낌의 나룻배
          ctx.save(); ctx.translate(150, y); ctx.scale(pop, pop); ctx.translate(-150, -y);
          ctx.fillStyle = 'rgba(8,30,70,.28)';
          ctx.beginPath(); ctx.ellipse(150, y + 36, 100, 14, 0, 0, TAU); ctx.fill();
          // 선체
          ctx.fillStyle = '#8a5a2b';
          ctx.beginPath();
          ctx.moveTo(58, y - 8);
          ctx.quadraticCurveTo(62, y + 30, 104, y + 30);
          ctx.lineTo(204, y + 30);
          ctx.quadraticCurveTo(238, y + 28, 250, y - 8);
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = '#3a2410'; ctx.lineWidth = 3; ctx.stroke();
          // 나무 결
          ctx.strokeStyle = '#6b4420'; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.moveTo(78, y + 8); ctx.lineTo(232, y + 8); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(92, y + 19); ctx.lineTo(216, y + 19); ctx.stroke();
          // 뱃전 상단
          ctx.fillStyle = '#c98a3a';
          rr(ctx, 58, y - 14, 192, 10, 5); ctx.fill();
          ctx.strokeStyle = '#3a2410'; ctx.lineWidth = 2.5; ctx.stroke();
          // 돛대 + 작은 돛
          ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(172, y - 12); ctx.lineTo(172, y - 92); ctx.stroke();
          ctx.fillStyle = '#fff3d6';
          ctx.beginPath(); ctx.moveTo(176, y - 86); ctx.quadraticCurveTo(224, y - 62, 176, y - 30); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = '#1c2258'; ctx.lineWidth = 2.5; ctx.stroke();
          ctx.lineCap = 'butt';
          // 노
          ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(96, y - 8); ctx.lineTo(150, y + 26); ctx.stroke();
          ctx.restore();
        } else if (lv === 1) {
          // 통통배: 모터보트
          ctx.save(); ctx.translate(170, y); ctx.scale(pop, pop); ctx.translate(-170, -y);
          ctx.fillStyle = 'rgba(8,30,70,.28)';
          ctx.beginPath(); ctx.ellipse(170, y + 34, 118, 15, 0, 0, TAU); ctx.fill();
          // 선체
          ctx.fillStyle = '#1f7ae0';
          ctx.beginPath();
          ctx.moveTo(50, y - 14);
          ctx.lineTo(70, y + 26);
          ctx.lineTo(246, y + 26);
          ctx.quadraticCurveTo(292, y + 22, 306, y - 16);
          ctx.lineTo(250, y - 16);
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = '#0c2258'; ctx.lineWidth = 3; ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.moveTo(56, y - 4); ctx.lineTo(72, y + 10); ctx.lineTo(284, y + 10); ctx.lineTo(298, y - 6); ctx.closePath(); ctx.fill();
          // 조종실
          ctx.fillStyle = '#f4f9ff';
          rr(ctx, 128, y - 58, 82, 46, 10); ctx.fill();
          ctx.strokeStyle = '#0c2258'; ctx.lineWidth = 3; ctx.stroke();
          ctx.fillStyle = '#9ed8ff';
          rr(ctx, 138, y - 50, 28, 22, 5); ctx.fill(); ctx.stroke();
          rr(ctx, 172, y - 50, 28, 22, 5); ctx.fill(); ctx.stroke();
          // 지붕
          ctx.fillStyle = '#ff5c5c';
          rr(ctx, 122, y - 66, 94, 12, 6); ctx.fill(); ctx.strokeStyle = '#0c2258'; ctx.lineWidth = 2.5; ctx.stroke();
          // 아웃보드 모터
          ctx.fillStyle = '#2c3550';
          rr(ctx, 44, y - 12, 20, 34, 6); ctx.fill(); ctx.strokeStyle = '#0c2258'; ctx.lineWidth = 2.5; ctx.stroke();
          // 물보라
          ctx.fillStyle = 'rgba(255,255,255,.75)';
          for (var w = 0; w < 4; w++) {
            ctx.beginPath();
            ctx.ellipse(24 - w * 12, y + 20 + Math.sin(time * 7 + w) * 2, 10 - w * 1.5, 5, 0, 0, TAU);
            ctx.fill();
          }
          ctx.restore();
        } else if (lv === 2) {
          // 여객선: 2층 흰 여객선
          ctx.save(); ctx.translate(170, y); ctx.scale(pop, pop); ctx.translate(-170, -y);
          ctx.fillStyle = 'rgba(8,30,70,.3)';
          ctx.beginPath(); ctx.ellipse(170, y + 38, 138, 16, 0, 0, TAU); ctx.fill();
          // 선체
          ctx.fillStyle = '#f5f8ff';
          ctx.beginPath();
          ctx.moveTo(32, y - 16);
          ctx.lineTo(46, y + 30);
          ctx.quadraticCurveTo(50, y + 36, 80, y + 36);
          ctx.lineTo(248, y + 36);
          ctx.quadraticCurveTo(300, y + 32, 316, y - 18);
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = '#0c2258'; ctx.lineWidth = 3; ctx.stroke();
          ctx.fillStyle = '#1f7ae0';
          ctx.beginPath(); ctx.moveTo(36, y + 2); ctx.lineTo(314, y + 2); ctx.lineTo(316, y - 18); ctx.lineTo(32, y - 16); ctx.closePath(); ctx.fill();
          // 1층 객실
          ctx.fillStyle = '#ffffff';
          rr(ctx, 84, y - 54, 180, 40, 8); ctx.fill();
          ctx.strokeStyle = '#0c2258'; ctx.lineWidth = 3; ctx.stroke();
          ctx.fillStyle = '#7fd0ff';
          for (var w1 = 0; w1 < 7; w1++) { rr(ctx, 96 + w1 * 23, y - 46, 15, 16, 3); ctx.fill(); ctx.strokeStyle = '#0c2258'; ctx.lineWidth = 1.8; ctx.stroke(); }
          // 2층 객실
          ctx.fillStyle = '#ffffff';
          rr(ctx, 112, y - 88, 128, 36, 8); ctx.fill();
          ctx.strokeStyle = '#0c2258'; ctx.lineWidth = 3; ctx.stroke();
          ctx.fillStyle = '#7fd0ff';
          for (var w2 = 0; w2 < 5; w2++) { rr(ctx, 124 + w2 * 22, y - 80, 15, 15, 3); ctx.fill(); ctx.strokeStyle = '#0c2258'; ctx.lineWidth = 1.8; ctx.stroke(); }
          // 굴뚝
          ctx.fillStyle = '#e04848';
          rr(ctx, 168, y - 116, 26, 30, 5); ctx.fill(); ctx.strokeStyle = '#0c2258'; ctx.lineWidth = 3; ctx.stroke();
          ctx.fillStyle = '#ffe27a';
          rr(ctx, 168, y - 112, 26, 8, 2); ctx.fill();
          // 연기
          ctx.fillStyle = 'rgba(255,255,255,.6)';
          for (var sm = 0; sm < 3; sm++) {
            var ss = (time * 0.6 + sm * 0.33) % 1;
            ctx.beginPath(); ctx.arc(181 + ss * 26, y - 122 - ss * 34, 7 + ss * 10, 0, TAU); ctx.fill();
          }
          // 구명튜브
          ctx.fillStyle = '#ff6b6b';
          ctx.beginPath(); ctx.arc(74, y - 6, 7, 0, TAU); ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.arc(74, y - 6, 3, 0, TAU); ctx.fill();
          ctx.restore();
        } else if (lv === 3) {
          // 전투함: 현대 군함
          ctx.save(); ctx.translate(180, y); ctx.scale(pop, pop); ctx.translate(-180, -y);
          ctx.fillStyle = 'rgba(8,30,70,.32)';
          ctx.beginPath(); ctx.ellipse(180, y + 40, 160, 17, 0, 0, TAU); ctx.fill();
          // 선체 (회색)
          ctx.fillStyle = '#6b7686';
          ctx.beginPath();
          ctx.moveTo(20, y - 18);
          ctx.lineTo(38, y + 34);
          ctx.lineTo(286, y + 34);
          ctx.lineTo(340, y - 20);
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = '#141c30'; ctx.lineWidth = 3; ctx.stroke();
          // 갑판
          ctx.fillStyle = '#8d99ab';
          ctx.beginPath(); ctx.moveTo(20, y - 18); ctx.lineTo(340, y - 20); ctx.lineTo(326, y - 8); ctx.lineTo(36, y - 6); ctx.closePath(); ctx.fill();
          // 함교
          ctx.fillStyle = '#7b8798';
          rr(ctx, 122, y - 62, 96, 46, 6); ctx.fill();
          ctx.strokeStyle = '#141c30'; ctx.lineWidth = 3; ctx.stroke();
          ctx.fillStyle = '#aab6c8';
          rr(ctx, 140, y - 90, 58, 32, 6); ctx.fill(); ctx.stroke();
          // 창문
          ctx.fillStyle = '#7df3ff';
          for (var bw = 0; bw < 4; bw++) { rr(ctx, 130 + bw * 21, y - 54, 13, 9, 2); ctx.fill(); }
          // 레이더 마스트
          ctx.strokeStyle = '#141c30'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(169, y - 90); ctx.lineTo(169, y - 136); ctx.stroke();
          ctx.strokeStyle = '#c8d4e4'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(150, y - 122); ctx.lineTo(188, y - 122); ctx.stroke();
          // 회전 레이더
          var ra = time * 2.4;
          ctx.fillStyle = '#dfe9f5';
          ctx.beginPath(); ctx.ellipse(169 + Math.cos(ra) * 8, y - 134, 12, 4, ra, 0, TAU); ctx.fill();
          ctx.strokeStyle = '#141c30'; ctx.lineWidth = 1.6; ctx.stroke();
          // 주포탑 (앞쪽)
          ctx.fillStyle = '#95a2b5';
          rr(ctx, 236, y - 42, 44, 30, 8); ctx.fill(); ctx.strokeStyle = '#141c30'; ctx.lineWidth = 3; ctx.stroke();
          ctx.strokeStyle = '#141c30'; ctx.lineWidth = 7; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(274, y - 30); ctx.lineTo(320, y - 46); ctx.stroke();
          ctx.lineCap = 'butt';
          // 뒷 포탑
          ctx.fillStyle = '#95a2b5';
          rr(ctx, 66, y - 40, 34, 24, 7); ctx.fill(); ctx.strokeStyle = '#141c30'; ctx.lineWidth = 2.5; ctx.stroke();
          ctx.strokeStyle = '#141c30'; ctx.lineWidth = 6; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(74, y - 30); ctx.lineTo(40, y - 44); ctx.stroke();
          ctx.lineCap = 'butt';
          // 함번 · 함선 표식
          ctx.fillStyle = '#ffffff';
          ctx.font = '900 13px ' + MONO;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('DG-517', 84, y + 12);
          // 깃발
          ctx.fillStyle = '#ff5c5c';
          ctx.beginPath(); ctx.moveTo(169, y - 136); ctx.lineTo(194, y - 128); ctx.lineTo(169, y - 120); ctx.closePath(); ctx.fill();
          ctx.restore();
        } else {
          // 잠수함: 수면 위 돛 + 수면 아래 선체
          ctx.save(); ctx.translate(170, y); ctx.scale(pop, pop); ctx.translate(-170, -y);
          // 수면 위 돛(세일)과 잠망경
          ctx.fillStyle = '#2f3d55';
          rr(ctx, 138, y - 42, 46, 44, 10); ctx.fill();
          ctx.strokeStyle = '#0c1428'; ctx.lineWidth = 3; ctx.stroke();
          ctx.fillStyle = '#3d4f6e';
          rr(ctx, 146, y - 34, 30, 12, 4); ctx.fill();
          // 잠망경
          ctx.strokeStyle = '#0c1428'; ctx.lineWidth = 5; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(166, y - 42); ctx.lineTo(166, y - 72); ctx.lineTo(182, y - 72); ctx.stroke();
          ctx.lineCap = 'butt';
          // 안테나
          ctx.strokeStyle = '#c8d4e4'; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.moveTo(152, y - 42); ctx.lineTo(152, y - 78); ctx.stroke();
          // 물 위 깃발
          ctx.fillStyle = '#ffe27a';
          ctx.beginPath(); ctx.moveTo(152, y - 78); ctx.lineTo(170, y - 72); ctx.lineTo(152, y - 66); ctx.closePath(); ctx.fill();
          // 수면 아래 선체 (물속)
          var hullY = y + 26;
          var hg = ctx.createLinearGradient(0, hullY - 26, 0, hullY + 30);
          hg.addColorStop(0, '#3f5878'); hg.addColorStop(1, '#1c2e4a');
          ctx.fillStyle = hg;
          ctx.beginPath();
          ctx.moveTo(28, hullY);
          ctx.quadraticCurveTo(40, hullY - 26, 96, hullY - 26);
          ctx.lineTo(262, hullY - 26);
          ctx.quadraticCurveTo(306, hullY - 24, 322, hullY);
          ctx.quadraticCurveTo(304, hullY + 28, 244, hullY + 28);
          ctx.lineTo(96, hullY + 28);
          ctx.quadraticCurveTo(44, hullY + 28, 28, hullY);
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = '#0c1428'; ctx.lineWidth = 3; ctx.stroke();
          // 잠망경 돛과 선체 연결
          ctx.fillStyle = '#2f3d55';
          rr(ctx, 122, y - 6, 84, 34, 10); ctx.fill();
          ctx.strokeStyle = '#0c1428'; ctx.lineWidth = 3; ctx.stroke();
          // 원형 창문 (발광)
          var glow = 0.6 + Math.sin(time * 3) * 0.25;
          ctx.fillStyle = 'rgba(125,243,255,' + glow.toFixed(2) + ')';
          for (var pw = 0; pw < 4; pw++) {
            ctx.beginPath(); ctx.arc(98 + pw * 44, hullY + 2, 8, 0, TAU); ctx.fill();
            ctx.strokeStyle = '#0c1428'; ctx.lineWidth = 2.2; ctx.stroke();
          }
          // 프로펠러
          ctx.strokeStyle = '#0c1428'; ctx.lineWidth = 5; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(30, hullY); ctx.lineTo(14, hullY - 12); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(30, hullY); ctx.lineTo(14, hullY + 12); ctx.stroke();
          ctx.lineCap = 'butt';
          // 추진 거품
          ctx.fillStyle = 'rgba(255,255,255,.55)';
          for (var wb = 0; wb < 4; wb++) {
            var wp = (time * 1.3 + wb * 0.25) % 1;
            ctx.beginPath(); ctx.arc(8 - wp * 12, hullY + Math.sin(wb * 2 + time * 4) * 8, 3 + wp * 4, 0, TAU); ctx.fill();
          }
          // 선체 번호
          ctx.fillStyle = 'rgba(255,255,255,.8)';
          ctx.font = '900 12px ' + MONO;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('SS-DG1', 214, hullY + 14);
          ctx.restore();
        }
      }

      function drawFisherman(boatY) {
        var lv = save.boat;
        var b = boatDef();
        var hx = b.heroX;
        var feetY = (lv === 4) ? b.deckY : (WATER_Y + boatY);
        var s = 0.52;
        ctx.save();
        ctx.translate(hx, feetY);
        ctx.scale(s, s);
        // 다리
        ctx.fillStyle = '#2b3a80';
        ctx.fillRect(-11, -34, 9, 34);
        ctx.fillRect(3, -34, 9, 34);
        ctx.fillStyle = '#1c2258';
        ctx.fillRect(-14, -6, 13, 8);
        ctx.fillRect(2, -6, 13, 8);
        // 몸통 (노란 셔츠 + 파란 멜빵)
        ctx.fillStyle = '#ffd43b';
        rr(ctx, -20, -78, 40, 46, 11); ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = '#0c1240'; ctx.stroke();
        ctx.fillStyle = '#3f6fe0';
        rr(ctx, -20, -59, 40, 27, 8); ctx.fill();
        ctx.fillRect(-12, -76, 7, 20);
        ctx.fillRect(6, -76, 7, 20);
        // 머리
        ctx.fillStyle = '#f7cfa6';
        ctx.beginPath(); ctx.arc(0, -94, 17, 0, TAU); ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = '#0c1240'; ctx.stroke();
        // 눈 · 입
        ctx.fillStyle = '#1c2258';
        ctx.beginPath(); ctx.arc(-6, -95, 2.3, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(6, -95, 2.3, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#8a3a2a'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(0, -89, 5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
        // 밀짚모자
        ctx.fillStyle = '#e9b85c';
        ctx.beginPath(); ctx.ellipse(0, -106, 30, 8, 0, 0, TAU); ctx.fill();
        ctx.lineWidth = 2.5; ctx.strokeStyle = '#0c1240'; ctx.stroke();
        ctx.beginPath(); ctx.ellipse(0, -114, 16, 11, 0, Math.PI, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ff5c7a';
        ctx.fillRect(-16, -110, 32, 5);
        ctx.restore();
      }

      function drawRodAndLine(tip) {
        var lv = save.boat;
        var b = boatDef();
        // 낚싯대: 손 위치 → 로드 팁
        var handX = (lv === 4) ? b.heroX + 16 : b.heroX + 14;
        var handY = (lv === 4) ? b.deckY - 46 : WATER_Y - 12;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#7a4a1e';
        ctx.lineWidth = lv >= 3 ? 5.5 : 4.5;
        ctx.beginPath(); ctx.moveTo(handX, handY); ctx.lineTo(tip.x, tip.y); ctx.stroke();
        ctx.strokeStyle = '#ffd88a';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(handX, handY - 2); ctx.lineTo(tip.x, tip.y - 2); ctx.stroke();
        if (itemLv('rod') > 0) {
          // 강화 낚싯대: 금빛 링 장식
          for (var r = 1; r <= itemLv('rod'); r++) {
            var k = r / (itemLv('rod') + 1);
            ctx.fillStyle = '#ffe27a';
            ctx.beginPath(); ctx.arc(lerp(handX, tip.x, k), lerp(handY, tip.y, k), 3.4, 0, TAU); ctx.fill();
            ctx.strokeStyle = '#7a4a1e'; ctx.lineWidth = 1.4; ctx.stroke();
          }
        }
        // 팔
        ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 9;
        ctx.beginPath(); ctx.moveTo(b.heroX + 10, b.deckY - 46); ctx.lineTo(handX, handY); ctx.stroke();
        ctx.strokeStyle = '#0c1240'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(b.heroX + 10, b.deckY - 51); ctx.lineTo(handX, handY - 5); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(b.heroX + 10, b.deckY - 41); ctx.lineTo(handX, handY + 5); ctx.stroke();
        ctx.fillStyle = '#f7cfa6';
        ctx.beginPath(); ctx.arc(handX, handY, 5.4, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#0c1240'; ctx.lineWidth = 2; ctx.stroke();
        // 낚싯줄
        ctx.strokeStyle = 'rgba(255,255,255,.85)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(tip.x, tip.y);
        var midX = (tip.x + bobber.x) / 2;
        var midY = (tip.y + bobber.y) / 2 + 26;
        ctx.quadraticCurveTo(midX, midY, bobber.x, bobber.y - 8);
        ctx.stroke();
        ctx.restore();
      }

      function drawScene() {
        var i;
        // 하늘
        var sky = ctx.createLinearGradient(0, 0, 0, WATER_Y);
        sky.addColorStop(0, '#4fb0ff');
        sky.addColorStop(0.65, '#a8e0ff');
        sky.addColorStop(1, '#e6f8ff');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, WATER_Y + 2);
        // 해
        ctx.fillStyle = '#fff3a8';
        ctx.beginPath(); ctx.arc(820, 62, 42, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fffad6';
        ctx.beginPath(); ctx.arc(820, 62, 29, 0, TAU); ctx.fill();
        // 구름
        for (i = 0; i < clouds.length; i++) drawCloud(clouds[i]);
        // 새
        ctx.strokeStyle = 'rgba(40,70,120,.65)';
        ctx.lineWidth = 2;
        for (i = 0; i < birds.length; i++) {
          var bd = birds[i];
          var fl = Math.sin(time * 6 + bd.ph) * 4;
          ctx.beginPath();
          ctx.moveTo(bd.x - 8, bd.y + fl);
          ctx.quadraticCurveTo(bd.x - 3, bd.y - 3, bd.x, bd.y);
          ctx.quadraticCurveTo(bd.x + 3, bd.y - 3, bd.x + 8, bd.y + fl);
          ctx.stroke();
        }
        // 먼 산 · 섬
        ctx.fillStyle = '#7fc78e';
        ctx.beginPath();
        ctx.moveTo(0, WATER_Y);
        ctx.lineTo(0, 168);
        ctx.quadraticCurveTo(90, 118, 190, 164);
        ctx.quadraticCurveTo(300, 128, 420, 170);
        ctx.quadraticCurveTo(540, 140, 660, 174);
        ctx.quadraticCurveTo(750, 150, 830, 172);
        ctx.quadraticCurveTo(910, 156, 960, 170);
        ctx.lineTo(960, WATER_Y);
        ctx.closePath(); ctx.fill();
        // 등대
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(886, 132, 16, 40);
        ctx.fillStyle = '#ff5c5c';
        ctx.fillRect(886, 132, 16, 10);
        ctx.fillRect(886, 150, 16, 8);
        ctx.fillStyle = '#ffe27a';
        ctx.beginPath(); ctx.arc(894, 126, 8, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#1c2258'; ctx.lineWidth = 2.5; ctx.stroke();
        // 두 번째 산
        ctx.fillStyle = '#63b177';
        ctx.beginPath();
        ctx.moveTo(0, WATER_Y);
        ctx.lineTo(0, 186);
        ctx.quadraticCurveTo(140, 158, 260, 190);
        ctx.quadraticCurveTo(420, 164, 560, 192);
        ctx.quadraticCurveTo(720, 170, 860, 194);
        ctx.quadraticCurveTo(920, 186, 960, 190);
        ctx.lineTo(960, WATER_Y);
        ctx.closePath(); ctx.fill();

        // 바다 (잠수함이면 심해로 어두워짐)
        var water = ctx.createLinearGradient(0, WATER_Y, 0, H);
        water.addColorStop(0, '#46b2f0');
        water.addColorStop(0.5, '#2478c6');
        water.addColorStop(1, '#123f85');
        ctx.fillStyle = water;
        ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
        if (diveK > 0.01) {
          var deep = ctx.createLinearGradient(0, WATER_Y, 0, H);
          deep.addColorStop(0, 'rgba(8,40,110,' + (0.16 * diveK).toFixed(3) + ')');
          deep.addColorStop(0.45, 'rgba(5,24,82,' + (0.42 * diveK).toFixed(3) + ')');
          deep.addColorStop(1, 'rgba(2,8,40,' + (0.72 * diveK).toFixed(3) + ')');
          ctx.fillStyle = deep;
          ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
          // 심해 발광 플랑크톤
          for (var pl = 0; pl < 22; pl++) {
            var plx = ((pl * 137 + 40) % W + Math.sin(time * 0.7 + pl) * 20 + W) % W;
            var ply = 245 + ((pl * 89) % 320) + Math.cos(time * 0.9 + pl * 1.7) * 10;
            var pla = diveK * (0.3 + 0.35 * Math.abs(Math.sin(time * 2 + pl * 1.3)));
            ctx.fillStyle = 'rgba(130,245,255,' + pla.toFixed(3) + ')';
            ctx.beginPath(); ctx.arc(plx, ply, 1.8 + (pl % 3) * 0.7, 0, TAU); ctx.fill();
          }
          // 해파리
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
        // 수심 구간 경계 힌트(옅은 띠)
        ctx.fillStyle = 'rgba(255,255,255,.05)';
        ctx.fillRect(0, 320, W, 2);
        ctx.fillRect(0, 410, W, 2);
        ctx.fillRect(0, 490, W, 2);
        ctx.fillStyle = 'rgba(255,255,255,.04)';
        ctx.fillRect(0, 412, W, H - 412);

        // 물속 빛줄기
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (i = 0; i < 4; i++) {
          var rx = 300 + i * 190 + Math.sin(time * 0.5 + i) * 24;
          var rg = ctx.createLinearGradient(rx, WATER_Y, rx - 80, 430);
          rg.addColorStop(0, 'rgba(180,230,255,.16)');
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

        // 해저 바닥
        ctx.fillStyle = '#c9b27a';
        ctx.beginPath();
        ctx.moveTo(0, H);
        ctx.lineTo(0, 566);
        ctx.quadraticCurveTo(160, 550, 320, 572);
        ctx.quadraticCurveTo(520, 556, 700, 576);
        ctx.quadraticCurveTo(840, 562, 960, 574);
        ctx.lineTo(960, H);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(90,70,30,.22)';
        ctx.beginPath();
        ctx.moveTo(0, H); ctx.lineTo(0, 586);
        ctx.quadraticCurveTo(240, 574, 480, 590);
        ctx.quadraticCurveTo(720, 580, 960, 590);
        ctx.lineTo(960, H); ctx.closePath(); ctx.fill();
        // 해초 · 산호
        var weeds = [80, 250, 430, 610, 760, 900];
        for (i = 0; i < weeds.length; i++) {
          var wx = weeds[i];
          ctx.strokeStyle = i % 2 ? '#25a06a' : '#2fbf82';
          ctx.lineWidth = 5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(wx, 574);
          ctx.quadraticCurveTo(wx + Math.sin(time * 1.4 + i) * 14, 544, wx + Math.sin(time * 1.4 + i) * 6, 520 - (i % 3) * 8);
          ctx.stroke();
        }
        ctx.lineCap = 'butt';

        // 배경 물고기 떼
        for (i = 0; i < ambient.length; i++) {
          var am = ambient[i];
          var gy = am.y + Math.sin(time * 1.1 + am.bob) * 6;
          var facing = am.v >= 0 ? 1 : -1;
          drawFishShape(ctx, am.x, gy, am.len, am.color, am.shark, facing, am.alpha);
          // 물고기 눈에 반짝임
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

        // 입질 중 물고기 그림자
        if (shadow.active) {
          var sy = shadow.y + Math.sin(time * 2) * 3;
          drawFishShape(ctx, shadow.x, sy, 78 * shadow.s, shadow.color, shadow.shark, shadow.dir >= 0 ? -1 : 1, 0.5);
        }

        // 수면 반짝임
        ctx.fillStyle = 'rgba(255,255,255,.55)';
        ctx.fillRect(0, WATER_Y, W, 3);
        ctx.strokeStyle = 'rgba(190,232,255,.35)';
        ctx.lineWidth = 2;
        for (i = 0; i < 6; i++) {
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

        // 배 · 낚시꾼 · 낚싯대
        drawBoat(time);
        var tip = boatDef().rodTip;
        drawFisherman(0);
        drawRodAndLine(tip);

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
          ctx.fillStyle = 'rgba(255,255,255,.9)';
          ctx.font = '900 14px ' + SANS;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          var wtxt = (itemLv('sonar') > 0 && fish)
            ? '📡 어군 탐지: ' + RARITY[fish.rarity].label + ' · ' + fish.name + ' 접근 중…'
            : '… 입질을 기다리는 중';
          var ww = ctx.measureText(wtxt).width + 30;
          rr(ctx, W / 2 - ww / 2, H - 42, ww, 28, 14);
          ctx.fillStyle = 'rgba(12,18,64,.72)';
          ctx.fill();
          ctx.fillStyle = '#ffe27a';
          ctx.fillText(wtxt, W / 2, H - 28);
        }
      }

      function drawGauge() {
        var pw = 440, ph = 108;
        var px = (W - pw) / 2, py = 28;
        ctx.save();
        rr(ctx, px, py, pw, ph, 16);
        ctx.fillStyle = 'rgba(12,18,64,.92)';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#ffe27a';
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffe27a';
        ctx.font = '900 17px ' + SANS;
        ctx.fillText('입질! 지금 당기세요!', W / 2, py + 23);

        var barX = px + 26, barY = py + 44, barW = pw - 52, barH = 28;
        rr(ctx, barX, barY, barW, barH, 14);
        ctx.fillStyle = '#0a1030';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#7df3ff';
        ctx.stroke();

        // 목표 구간
        var z0 = gauge.center - gauge.width / 2;
        var z1 = gauge.center + gauge.width / 2;
        var zx = barX + z0 * barW, zw = (z1 - z0) * barW;
        var zg = ctx.createLinearGradient(zx, 0, zx + zw, 0);
        zg.addColorStop(0, '#4be08a');
        zg.addColorStop(0.5, '#ffe27a');
        zg.addColorStop(1, '#4be08a');
        rr(ctx, zx, barY + 2, zw, barH - 4, 10);
        ctx.fillStyle = zg;
        ctx.fill();
        // 완벽 구간
        var pw2 = gauge.width * 0.35;
        var px0 = barX + (gauge.center - pw2 / 2) * barW;
        ctx.fillStyle = 'rgba(255,255,255,.85)';
        ctx.fillRect(px0, barY + 5, pw2 * barW, barH - 10);

        // 이동 표시
        var mx = barX + clamp(gauge.pos, 0, 1) * barW;
        ctx.fillStyle = '#ff4d6d';
        ctx.fillRect(mx - 3, barY - 6, 6, barH + 12);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(mx - 1.5, barY - 4, 3, barH + 8);
        ctx.beginPath(); ctx.arc(mx, barY - 7, 6, 0, TAU);
        ctx.fillStyle = '#ff4d6d'; ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();

        ctx.fillStyle = '#d5defa';
        ctx.font = '800 12px ' + SANS;
        ctx.fillText('표시가 구간 안에 있을 때 Space · 당기기 버튼!', W / 2, py + ph - 14);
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

        // 희귀도 리본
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

        // 이모지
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
          ctx.fillText('★ PERFECT! 1.5배 보너스 ★', px + pw / 2, py + (compact ? ph - 16 : ph - 28));
        }
      }

      function drawResult() {
        var r = result;
        var extra = r.extra || null;
        if (extra) {
          // 두 마리(자석 미끼 등): 좌우 카드
          var pw = 300, ph = 250, py = 150;
          var gap = 14;
          var totalW = pw * 2 + gap;
          drawResultCard(r, (W - totalW) / 2, py, pw, ph, true);
          drawResultCard(extra, (W - totalW) / 2 + pw + gap, py, pw, ph, true);
          // 카드 아래 배지
          ctx.save();
          ctx.fillStyle = 'rgba(12,18,64,.9)';
          rr(ctx, W / 2 - 78, py + ph + 10, 156, 28, 14); ctx.fill();
          ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 2; ctx.stroke();
          ctx.fillStyle = '#ffe27a';
          ctx.font = '900 12.5px ' + SANS;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('🧲 / 🕸️ 한 마리 더!', W / 2, py + ph + 24);
          ctx.restore();
        } else {
          var px = (W - 420) / 2, pw2 = 420, py2 = 150, ph2 = 310;
          drawResultCard(r, px, py2, pw2, ph2, false);
          if (r.viaNet) {
            ctx.save();
            ctx.fillStyle = 'rgba(12,18,64,.9)';
            rr(ctx, W / 2 - 70, py2 + 232, 140, 26, 13); ctx.fill();
            ctx.fillStyle = '#7df3ff';
            ctx.font = '900 12px ' + SANS;
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText('🕸️ 어망으로 포획!', W / 2, py2 + 246);
            ctx.restore();
          }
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
        if (state === 'bite') drawGauge();
        if (state === 'result' && result) drawResult();
        drawIdleGuide();
      }

      /* ── 도감 ─────────────────────────────────────── */
      function renderDex() {
        var caught = caughtCount();
        dexSubEl.textContent = '수집 ' + caught + ' / ' + FISH.length + '종 · 잡은 물고기는 최대 크기와 횟수가 기록돼요. (수심 2↑ 중간 수심 · 3↑ 깊은 바다 · 4 심해)';
        var html = '';
        for (var i = 0; i < FISH.length; i++) {
          var f = FISH[i];
          var rar = RARITY[f.rarity];
          var e = dex[f.id];
          if (e) {
            html += '<div class="fs-dex-card found" style="border-left-color:' + rar.color + '">' +
              '<span class="fs-dex-emoji" aria-hidden="true">' + f.emoji + '</span>' +
              '<div class="fs-dex-info"><b>' + f.name + '</b>' +
              '<small><span style="color:' + rar.ink + ';font-weight:900">' + rar.label + '</span> · 수심 ' + f.depth + ' · 최대 ' + e.m + 'cm · ' + e.c + '회</small></div>' +
              '</div>';
          } else {
            html += '<div class="fs-dex-card unknown">' +
              '<span class="fs-dex-emoji" aria-hidden="true">❓</span>' +
              '<div class="fs-dex-info"><b>???</b>' +
              '<small><span style="color:' + rar.ink + ';font-weight:900">' + rar.label + '</span> · 수심 ' + f.depth + ' · 아직 못 잡았어요</small></div>' +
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

      actionBtn.addEventListener('click', function () { doAction(); actionBtn.blur(); }, { signal: ac.signal });
      netBtn.addEventListener('click', function () { useNet(); netBtn.blur(); }, { signal: ac.signal });

      canvas.addEventListener('pointerdown', function (e) {
        if (state === 'result' || state === 'fail') return;
        e.preventDefault();
        doAction();
      }, { signal: ac.signal });

      window.addEventListener('keydown', function (e) {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          if (!e.repeat) doAction();
        } else if (e.key === 'n' || e.key === 'N') {
          e.preventDefault();
          if (!e.repeat) useNet();
        } else if (e.key === 'Escape') {
          if (!shopEl.hidden) closeShop();
          if (!dexEl.hidden) dexEl.hidden = true;
        }
      }, { signal: ac.signal });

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
          if (rafId) window.cancelAnimationFrame(rafId);
          try { ac.abort(); } catch (e) {}
        }
      };
    }
  });
})();
