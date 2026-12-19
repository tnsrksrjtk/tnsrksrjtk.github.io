/* 동구 아케이드 — 게임 21: ⚔️ 동구 에이지 오브 워 (5시대 기지 대전 · Canvas 2D) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;

  var W = 1000, H = 560, GY = 478;
  var BX = { p: 116, e: 884 };
  var HALF = 62;
  var SPAWN = { p: 194, e: 806 };
  var LIMIT = 14;
  var BEST_KEY = 'best_ageofwar';
  var WINS_KEY = 'aow_wins';

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  /* ── 5단계 시대 데이터 ─────────────────────────── */
  var ERAS = [
    {
      name: '원시 시대', short: '원시', icon: '🦴', tint: '#c98a3a',
      base: 1200, need: 180,
      baseName: '뼈 야영지',
      units: [
        { k: 'club', name: '몽둥이 전사', cost: 50, hp: 130, dmg: 13, range: 36, speed: 56, cd: 0.9, kind: 'melee', art: 'club', icon: '🪵', size: 1 },
        { k: 'sling', name: '돌팔매 투척병', cost: 80, hp: 80, dmg: 12, range: 185, speed: 46, cd: 1.35, kind: 'ranged', art: 'sling', icon: '🪨', pkind: 'stone', size: 1 },
        { k: 'mammoth', name: '매머드 기수', cost: 175, hp: 420, dmg: 34, range: 50, speed: 38, cd: 1.45, kind: 'melee', art: 'mammoth', icon: '🦣', splash: 30, size: 1.5 }
      ],
      turret: { name: '뼈 투석탑', dmg: 15, range: 250 },
      special: { key: 'meteor', name: '운석 낙하', icon: '☄️', cd: 26 }
    },
    {
      name: '중세 기사 시대', short: '중세', icon: '🏰', tint: '#c8324a',
      base: 1800, need: 430,
      baseName: '기사 성채',
      units: [
        { k: 'sword', name: '검방패 보병', cost: 70, hp: 210, dmg: 18, range: 38, speed: 58, cd: 0.85, kind: 'melee', art: 'sword', icon: '🛡️', size: 1 },
        { k: 'archer', name: '장궁수', cost: 100, hp: 110, dmg: 16, range: 235, speed: 50, cd: 1.45, kind: 'ranged', art: 'archer', icon: '🏹', pkind: 'arrow', size: 1 },
        { k: 'knight', name: '중장 기병', cost: 230, hp: 560, dmg: 40, range: 50, speed: 64, cd: 1.3, kind: 'melee', art: 'knight', icon: '🐎', splash: 18, size: 1.35 }
      ],
      turret: { name: '궁수 망루', dmg: 24, range: 262 },
      special: { key: 'arrows', name: '불화살 비', icon: '🔥', cd: 28 }
    },
    {
      name: '근대 화약 시대', short: '근대', icon: '💣', tint: '#d9a13b',
      base: 2500, need: 760,
      baseName: '화약 요새',
      units: [
        { k: 'musket', name: '머스킷 총병', cost: 110, hp: 250, dmg: 26, range: 215, speed: 52, cd: 1.5, kind: 'ranged', art: 'musket', icon: '💂', pkind: 'bullet', size: 1 },
        { k: 'grenadier', name: '척탄병', cost: 150, hp: 220, dmg: 30, range: 240, speed: 48, cd: 1.9, kind: 'ranged', art: 'grenadier', icon: '💣', pkind: 'grenade', splash: 42, size: 1 },
        { k: 'cannon', name: '야포 · 기갑', cost: 280, hp: 620, dmg: 62, range: 330, speed: 34, cd: 2.5, kind: 'ranged', art: 'cannon', icon: '💥', pkind: 'shell', splash: 60, size: 1.35 }
      ],
      turret: { name: '대포 포탑', dmg: 36, range: 278 },
      special: { key: 'barrage', name: '함포 일제 포격', icon: '💥', cd: 30 }
    },
    {
      name: '현대 밀리터리 시대', short: '현대', icon: '🪖', tint: '#4f7d3a',
      base: 3300, need: 1150,
      baseName: '밀리터리 기지',
      units: [
        { k: 'rifle', name: '돌격소총병', cost: 135, hp: 320, dmg: 22, range: 210, speed: 56, cd: 0.55, kind: 'ranged', art: 'rifle', icon: '🪖', pkind: 'bullet', size: 1 },
        { k: 'bazooka', name: '바주카 · 저격병', cost: 185, hp: 260, dmg: 70, range: 350, speed: 46, cd: 1.9, kind: 'ranged', art: 'bazooka', icon: '🚀', pkind: 'rocket', splash: 45, size: 1 },
        { k: 'tank', name: '전차', cost: 340, hp: 1150, dmg: 85, range: 310, speed: 38, cd: 2.1, kind: 'ranged', art: 'tank', icon: '🛞', pkind: 'shell', splash: 70, size: 1.5 }
      ],
      turret: { name: '기관포 포탑', dmg: 52, range: 294 },
      special: { key: 'bombing', name: '전투기 융단폭격', icon: '✈️', cd: 32 }
    },
    {
      name: '미래 사이버 시대', short: '미래', icon: '🌌', tint: '#22e3ff',
      base: 4200, need: 99999,
      baseName: '사이버 요새',
      units: [
        { k: 'laser', name: '레이저 병사', cost: 165, hp: 400, dmg: 30, range: 240, speed: 58, cd: 0.5, kind: 'ranged', art: 'laser', icon: '🔫', pkind: 'laser', size: 1 },
        { k: 'mech', name: '메카 슈트', cost: 230, hp: 680, dmg: 52, range: 265, speed: 50, cd: 1.1, kind: 'ranged', art: 'mech', icon: '🤖', pkind: 'plasma', splash: 30, size: 1.3 },
        { k: 'colossus', name: '플라즈마 거신', cost: 430, hp: 1800, dmg: 140, range: 340, speed: 36, cd: 2.2, kind: 'ranged', art: 'colossus', icon: '👾', pkind: 'plasma', splash: 90, size: 1.8 }
      ],
      turret: { name: '레이저 스파이어', dmg: 74, range: 312 },
      special: { key: 'orbital', name: '궤도 레이저 폭격', icon: '🛰️', cd: 34 }
    }
  ];

  var DIFFS = {
    easy: { label: '초급', gold: 0.78, spawn: 2.6, evoMul: 1.45, evoWait: 6.0, stat: 0.9, baseMul: 0.92, turMul: 2.4 },
    mid: { label: '중급', gold: 1.08, spawn: 1.75, evoMul: 1.0, evoWait: 2.2, stat: 1.06, baseMul: 1.0, turMul: 1.0 },
    hard: { label: '고급', gold: 1.45, spawn: 1.22, evoMul: 0.76, evoWait: 0.5, stat: 1.2, baseMul: 1.12, turMul: 0.5 }
  };

  var SLOT_COST = [150, 210, 270];
  var TURRET_MAX = 3;

  /* ── 화면 팔레트 ─────────────────────────────── */
  var SKY = [
    ['#8fd0ff', '#ffe6b8', '#ffd7a0'],
    ['#a9cffb', '#ffe0c6', '#f7c98f'],
    ['#c3d9ef', '#ffe3bd', '#e8c69a'],
    ['#b9cbe0', '#f2e2c9', '#d9c9a8'],
    ['#b7c4ff', '#d9c7ff', '#a9b6ff']
  ];
  var GROUND_C = [
    ['#9c7a4d', '#6b512f'],
    ['#8d9857', '#5f6a3a'],
    ['#948c66', '#625c3c'],
    ['#83857a', '#56584e'],
    ['#616692', '#3d4265']
  ];
  var RIDGE_C = [
    ['#8fb98a', '#6f9a70'],
    ['#8aa07a', '#6b8160'],
    ['#a5a389', '#82806a'],
    ['#9aa3ad', '#7a828c'],
    ['#8f96cf', '#6b72ad']
  ];

  /* ── 그리기 도우미 ───────────────────────────── */
  function rr(c, x, y, w, h, r, fill, stroke, lw) {
    c.beginPath();
    if (c.roundRect) c.roundRect(x, y, w, h, r);
    else {
      r = Math.min(r, w / 2, h / 2);
      c.moveTo(x + r, y);
      c.arcTo(x + w, y, x + w, y + h, r);
      c.arcTo(x + w, y + h, x, y + h, r);
      c.arcTo(x, y + h, x, y, r);
      c.arcTo(x, y, x + w, y, r);
      c.closePath();
    }
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 2; c.stroke(); }
  }
  function ell(c, x, y, rx, ry, fill) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    c.fillStyle = fill; c.fill();
  }
  function cir(c, x, y, r, fill, stroke, lw) {
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 2; c.stroke(); }
  }
  function line(c, x1, y1, x2, y2, color, lw) {
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2);
    c.strokeStyle = color; c.lineWidth = lw; c.lineCap = 'round'; c.stroke();
  }
  function poly(c, pts, fill, stroke, lw) {
    c.beginPath();
    c.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 2; c.lineJoin = 'round'; c.stroke(); }
  }

  /* ══════════════════════════════════════════════════
     게임 등록
     ══════════════════════════════════════════════════ */
  Arcade.register({
    id: 'ageofwar',
    title: '동구 에이지 오브 워',
    emoji: '⚔️',
    theme: 'ageofwar',
    tags: ['전략', '기지 대전'],
    desc: '원시 매머드 기수부터 미래 플라즈마 거신까지 — 5개 시대로 진화하며 유닛·포탑·필살기를 키워 적 기지를 파괴하라! 정통 횡스크롤 기지 대전 전략.',
    bestKey: BEST_KEY,
    formatBest: function (v) {
      if (v === null || v === undefined) return '-';
      return '최단 ' + Arcade.fmtTime(v);
    },
    guide:
      '<h2>게임 방법</h2>' +
      '<ul>' +
        '<li><strong>왼쪽이 내 기지, 오른쪽이 적 기지</strong>입니다. 유닛을 뽑아 보내 <strong>적 기지 체력을 0</strong>으로 만들면 승리! 내 기지가 먼저 무너지면 패배예요.</li>' +
        '<li><strong>골드</strong>는 시간이 지나면 저절로 차오르고, <strong>적 유닛을 처치</strong>하면 보너스 골드를 받습니다. 골드로 유닛 3종을 생산하세요.</li>' +
        '<li><strong>XP(경험치)</strong>도 적을 잡으면 쌓입니다. XP가 가득 차면 <strong>⬆️ 시대 진화(E)</strong> 버튼이 켜져요. 진화하면 기지가 커지고 <strong>유닛 3종·포탑·필살기가 전부 새 시대 무기</strong>로 바뀝니다.</li>' +
        '<li><strong>5개 시대</strong>: 원시(몽둥이·돌팔매·매머드) → 중세(검방패·장궁·중장기병) → 근대(머스킷·척탄병·야포) → 현대(소총·바주카·전차) → 미래(레이저·메카·플라즈마 거신).</li>' +
        '<li><strong>포탑(4)</strong>: 기지 위 3칸 슬롯에 시대별 방어 포탑을 설치합니다. 사거리 안의 적을 자동 사격하고, 한 번 더 누르면 업그레이드(최대 3레벨)·철거할 수 있어요.</li>' +
        '<li><strong>필살기(Space/Q)</strong>: 쿨타임이 차면 시대별 광역 공격 — 운석 낙하 → 불화살 비 → 함포 일제 포격 → 융단폭격 → 궤도 레이저!</li>' +
        '<li><strong>적 AI도 진화</strong>합니다. 시간이 지나면 병력을 뽑고 포탑을 세우며 시대를 올리니, 진화 타이밍을 놓치지 마세요. 난이도는 <strong>초급·중급·고급</strong>에서 고르세요.</li>' +
        '<li>PC 단축키: <span class="kbd">1</span><span class="kbd">2</span><span class="kbd">3</span> 유닛 생산 · <span class="kbd">4</span> 포탑 · <span class="kbd">Space</span>/<span class="kbd">Q</span> 필살기 · <span class="kbd">E</span> 시대 진화.</li>' +
      '</ul>' +
      '<p>최단 클리어 기록과 승리 횟수는 서버가 아닌 내 브라우저에만 저장됩니다.</p>',

    mount: function (root) {
      var unitRows = ERAS[0].units;
      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>⚔️ 동구 에이지 오브 워</h1>' +
              '<p class="sub">원시 → 미래 5개 시대. 유닛·포탑·필살기를 진화시켜 적 기지를 무너뜨려라!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">골드</span><span class="val" id="ao-gold">130</span></div>' +
              '<div class="pill"><span class="lbl">XP</span><span class="val" id="ao-xp">0</span></div>' +
              '<div class="pill"><span class="lbl">내 시대</span><span class="val" id="ao-era">원시</span></div>' +
              '<div class="pill"><span class="lbl">적 시대</span><span class="val" id="ao-eera">원시</span></div>' +
              '<div class="pill"><span class="lbl">최단 클리어</span><span class="val" id="ao-best">-</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="ao-root">' +
            '<div class="ao-stage-wrap" id="ao-wrap">' +
              '<canvas class="ao-canvas" id="ao-canvas" width="' + W + '" height="' + H + '" role="img" aria-label="동구 에이지 오브 워 전장"></canvas>' +
              '<div class="ao-banner" id="ao-banner" aria-live="polite"></div>' +
              '<div class="result-overlay" id="ao-overlay" role="dialog" aria-label="게임 결과">' +
                '<h3 id="ao-ovtitle">STAGE CLEAR</h3>' +
                '<p id="ao-ovsub"></p>' +
                '<div class="new-record" id="ao-newrec" hidden>🏆 새 기록!</div>' +
                '<div class="big" id="ao-ovbig">0:00</div>' +
                '<div class="ov-actions"><button class="btn primary" type="button" id="ao-retry">다시 도전</button></div>' +
              '</div>' +
            '</div>' +
            '<div class="ao-controls" id="ao-controls">' +
              '<div class="ao-hpbox">' +
                '<div class="ao-hprow"><span class="ao-hplbl">내 기지</span><span class="ao-hpbar"><i id="ao-myp" class="mine"></i></span><b id="ao-myhp">900</b></div>' +
                '<div class="ao-hprow"><span class="ao-hplbl foe">적 기지</span><span class="ao-hpbar"><i id="ao-enp" class="foe"></i></span><b id="ao-enhp">900</b></div>' +
              '</div>' +
              '<div class="ao-units" id="ao-units"></div>' +
              '<div class="ao-acts">' +
                '<button class="btn accent ao-special" type="button" id="ao-special">☄️ 운석 낙하</button>' +
                '<button class="btn primary ao-evolve" type="button" id="ao-evolve">⬆️ 시대 진화</button>' +
              '</div>' +
              '<div class="ao-turwrap">' +
                '<button class="btn ao-tbtn" type="button" id="ao-turret">🏹 포탑 설치</button>' +
                '<div class="ao-slots" id="ao-slots"></div>' +
              '</div>' +
              '<div class="ao-modes" id="ao-modes">' +
                '<span class="ao-lbl">난이도</span>' +
                '<button class="btn ao-opt is-active" type="button" data-diff="easy">초급</button>' +
                '<button class="btn ao-opt" type="button" data-diff="mid">중급</button>' +
                '<button class="btn ao-opt" type="button" data-diff="hard">고급</button>' +
              '</div>' +
              '<button class="btn ao-new" type="button" id="ao-new">🔄 새 게임</button>' +
            '</div>' +
            '<p class="ao-hint">' +
              '<span class="kbd">1</span><span class="kbd">2</span><span class="kbd">3</span> 유닛 · <span class="kbd">4</span> 포탑 · ' +
              '<span class="kbd">Space</span>/<span class="kbd">Q</span> 필살기 · <span class="kbd">E</span> 시대 진화 — ' +
              '골드로 병력을 뽑고, XP를 모아 진화하고, 적 기지를 부수세요!' +
            '</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var wrap = $('ao-wrap');
      var canvas = $('ao-canvas');
      var ctx = canvas.getContext('2d');
      var goldEl = $('ao-gold');
      var xpEl = $('ao-xp');
      var eraEl = $('ao-era');
      var eeraEl = $('ao-eera');
      var bestEl = $('ao-best');
      var mypEl = $('ao-myp');
      var myhpEl = $('ao-myhp');
      var enpEl = $('ao-enp');
      var enhpEl = $('ao-enhp');
      var unitsEl = $('ao-units');
      var slotsEl = $('ao-slots');
      var turretBtn = $('ao-turret');
      var specialBtn = $('ao-special');
      var evolveBtn = $('ao-evolve');
      var modesEl = $('ao-modes');
      var newBtn = $('ao-new');
      var bannerEl = $('ao-banner');
      var overlay = $('ao-overlay');
      var ovTitle = $('ao-ovtitle');
      var ovSub = $('ao-ovsub');
      var ovBig = $('ao-ovbig');
      var ovNewRec = $('ao-newrec');
      var retryBtn = $('ao-retry');

      var st = null;
      var units = [], projs = [], fx = [], floats = [], strikes = [];
      var my = { hp: 1200, max: 1200, flash: 0 };
      var en = { hp: 1200, max: 1200, flash: 0 };
      var tur = { p: [null, null, null], e: [null, null, null] };
      var diff = 'mid';
      var destroyed = false;
      var raf = 0, lastTs = 0, hudAcc = 0, bannerT = 0;
      var ac = new AbortController();

      var storedBest = Arcade.storage.get(BEST_KEY, null);
      var best = (storedBest === null || storedBest === undefined) ? null : Number(storedBest);
      if (best !== null && !isFinite(best)) best = null;
      var wins = Number(Arcade.storage.get(WINS_KEY, 0)) || 0;

      /* ── 상태 초기화 ─────────────────────────── */
      function newGame() {
        var d = DIFFS[diff];
        st = {
          gold: 130, xp: 0, era: 0, goldE: 120, aiXp: 0, eraE: 0,
          time: 0, spCd: 10, over: false, win: null,
          aiTimer: 4.2, aiTurT: 22, aiEvoT: 0, aiWaveT: 18, evoFlash: 0,
          killsP: 0, killsE: 0, dmgDealt: 0
        };
        units = []; projs = []; fx = []; floats = []; strikes = [];
        my.max = ERAS[0].base; my.hp = my.max; my.flash = 0;
        en.max = Math.round(ERAS[0].base * d.baseMul); en.hp = en.max; en.flash = 0;
        tur.p = [null, null, null]; tur.e = [null, null, null];
        overlay.classList.remove('show');
        bannerEl.classList.remove('show');
        buildUnitButtons();
        renderSlots();
        updateHud(true);
        flashBanner(ERAS[0].icon + ' ' + ERAS[0].name + ' — 전투 시작!', 2.2);
      }

      /* ── UI ─────────────────────────────────── */
      function buildUnitButtons() {
        var arr = ERAS[st.era].units;
        unitsEl.innerHTML = arr.map(function (u, i) {
          return '<button class="ao-unit" type="button" data-i="' + i + '" title="' + u.name + ' — 생산 비용 ' + u.cost + ' 골드">' +
            '<span class="ao-u-ico" aria-hidden="true">' + u.icon + '</span>' +
            '<span class="ao-u-main"><b>' + u.name + '</b><em>💰 ' + u.cost + '</em></span>' +
            '<span class="ao-u-key">' + (i + 1) + '</span>' +
            '</button>';
        }).join('');
      }

      function renderSlots() {
        slotsEl.innerHTML = tur.p.map(function (t, i) {
          if (!t) {
            return '<button class="ao-slot empty" type="button" data-slot="' + i + '" title="포탑 슬롯 ' + (i + 1) + ' — 설치 ' + SLOT_COST[i] + ' 골드">' +
              '<span class="ao-slot-ico">＋</span><span class="ao-slot-txt">' + SLOT_COST[i] + '</span></button>';
          }
          return '<button class="ao-slot lv" type="button" data-slot="' + i + '" title="포탑 ' + (i + 1) + ' — 누르면 업그레이드, 길게 누르면 철거">' +
            '<span class="ao-slot-ico">' + ERAS[st.era].icon + '</span>' +
            '<span class="ao-slot-txt">Lv.' + t.lv + '</span></button>';
        }).join('');
      }

      function updateHud(force) {
        if (!st) return;
        goldEl.textContent = Math.floor(st.gold);
        var need = ERAS[st.era].need;
        if (st.era >= 4) xpEl.textContent = 'MAX';
        else xpEl.textContent = Math.floor(st.xp) + ' / ' + need;
        eraEl.textContent = ERAS[st.era].short;
        eeraEl.textContent = ERAS[st.eraE].short;
        bestEl.textContent = best === null ? '-' : Arcade.fmtTime(best);
        mypEl.style.width = clamp(my.hp / my.max * 100, 0, 100).toFixed(1) + '%';
        enpEl.style.width = clamp(en.hp / en.max * 100, 0, 100).toFixed(1) + '%';
        myhpEl.textContent = Math.ceil(my.hp);
        enhpEl.textContent = Math.ceil(en.hp);
        // 유닛 버튼
        var arr = ERAS[st.era].units;
        Array.prototype.forEach.call(unitsEl.querySelectorAll('.ao-unit'), function (b) {
          var i = Number(b.getAttribute('data-i'));
          var u = arr[i];
          var poor = st.gold < u.cost || st.over;
          b.classList.toggle('poor', poor);
          b.setAttribute('aria-disabled', poor ? 'true' : 'false');
        });
        // 필살기
        var sp = ERAS[st.era].special;
        specialBtn.textContent = sp.icon + ' ' + sp.name + (st.spCd > 0.05 ? ' (' + Math.ceil(st.spCd) + '초)' : ' (Space)');
        specialBtn.classList.toggle('ao-cool', st.spCd > 0.05);
        specialBtn.classList.toggle('ao-ready', st.spCd <= 0.05);
        // 진화
        if (st.era >= 4) {
          evolveBtn.textContent = '🌌 최종 시대 도달';
          evolveBtn.classList.add('ao-max');
          evolveBtn.disabled = true;
        } else {
          evolveBtn.classList.remove('ao-max');
          var pct = clamp(st.xp / need * 100, 0, 100);
          evolveBtn.textContent = '⬆️ 시대 진화 (E) · XP ' + Math.floor(pct) + '%';
          evolveBtn.disabled = st.xp < need;
        }
        // 포탑
        var empty = tur.p.indexOf(null);
        turretBtn.textContent = empty >= 0
          ? '🏹 포탑 설치 (4) · 💰 ' + SLOT_COST[empty]
          : '🏹 포탑 업그레이드 (4)';
        turretBtn.classList.toggle('poor', empty >= 0 && st.gold < SLOT_COST[empty]);
        renderSlotState();
      }

      var slotStateCache = '';
      function renderSlotState() {
        var arr = tur.p;
        var sig = arr.map(function (t) { return t ? t.lv : 0; }).join(',') + '|' + st.gold;
        if (sig === slotStateCache) return;
        slotStateCache = sig;
        Array.prototype.forEach.call(slotsEl.querySelectorAll('.ao-slot'), function (b) {
          var i = Number(b.getAttribute('data-slot'));
          var t = arr[i];
          if (t) b.classList.toggle('poor-up', st.gold < turretUpCost(i));
          else b.classList.toggle('poor-up', st.gold < SLOT_COST[i]);
        });
      }

      function flashBanner(text, sec) {
        bannerEl.textContent = text;
        bannerEl.classList.add('show');
        bannerT = sec || 1.6;
      }

      function fmtNow(sec) { return Arcade.fmtTime(sec); }

      /* ── 골드 · XP ───────────────────────────── */
      function goldRate() { return 6.5 + st.era * 2.4; }

      function addXp(n) {
        if (st.era >= 4) return;
        st.xp = Math.min(ERAS[st.era].need, st.xp + n);
      }

      /* ── 유닛 ─────────────────────────────────── */
      function countSide(side) {
        var n = 0;
        for (var i = 0; i < units.length; i++) if (!units[i].dead && units[i].side === side) n++;
        return n;
      }

      function spawnUnit(side, def, era) {
        var mult = side === 'p' ? 1 : DIFFS[diff].stat;
        var u = {
          side: side, era: era, key: def.k, art: def.art, name: def.name,
          x: side === 'p' ? SPAWN.p : SPAWN.e, hp: def.hp * mult, maxHp: def.hp * mult,
          dmg: def.dmg * mult, range: def.range * (def.kind === 'melee' ? 0.82 : 0.95), speed: def.speed, cd: def.cd, kind: def.kind,
          size: def.size || 1, splash: def.splash || 0, pkind: def.pkind || null,
          cost: def.cost, cdT: 0.45, atk: 0, walk: Math.random() * 3, hitT: 0, t: 0, dead: false
        };
        units.push(u);
        return u;
      }

      function produce(i) {
        if (!st || st.over) return false;
        var def = ERAS[st.era].units[i];
        if (!def) return false;
        if (countSide('p') >= LIMIT) { flashBanner('😵 유닛이 가득 찼어요!', 1.2); return false; }
        if (st.gold < def.cost) { flashBanner('💰 골드가 부족해요', 1.0); return false; }
        st.gold -= def.cost;
        spawnUnit('p', def, st.era);
        fx.push({ kind: 'spawn', x: SPAWN.p, y: GY - 20, t: 0, life: 0.45, side: 'p', size: def.size || 1 });
        updateHud();
        return true;
      }

      function blockedAhead(u, dir) {
        for (var i = 0; i < units.length; i++) {
          var v = units[i];
          if (v === u || v.dead || v.side !== u.side) continue;
          var dx = (v.x - u.x) * dir;
          var gap = 10 * (u.size + v.size) / 2 + 5;
          if (dx > 0 && dx < gap) return true;
        }
        return false;
      }

      function findTarget(u, dir) {
        var foe = u.side === 'p' ? 'e' : 'p';
        var tgt = null, bd = 1e9;
        for (var i = 0; i < units.length; i++) {
          var v = units[i];
          if (v.dead || v.side !== foe) continue;
          var dx = (v.x - u.x) * dir;
          if (dx < -24) continue;
          var d = Math.abs(v.x - u.x);
          if (d < bd) { bd = d; tgt = v; }
        }
        return { u: tgt, d: bd };
      }

      function updateUnits(dt) {
        for (var i = units.length - 1; i >= 0; i--) {
          var u = units[i];
          if (u.dead) { units.splice(i, 1); continue; }
          u.t += dt;
          if (u.hitT > 0) u.hitT = Math.max(0, u.hitT - dt);
          if (u.cdT > 0) u.cdT = Math.max(0, u.cdT - dt);
          if (u.atk > 0) u.atk = Math.max(0, u.atk - dt * 4.6);

          var dir = u.side === 'p' ? 1 : -1;
          var front = u.side === 'p' ? BX.e - HALF : BX.p + HALF;
          var res = findTarget(u, dir);
          var reach = u.range + (u.size > 1 ? 5 : 0);
          var inRange = res.u && res.d <= reach;
          var baseDist = Math.abs(front - u.x);

          if (inRange) {
            if (u.cdT <= 0) { doAttack(u, res.u, false); u.cdT = u.cd; }
          } else if (!res.u && baseDist <= reach) {
            if (u.cdT <= 0) { doAttack(u, null, true); u.cdT = u.cd; }
          } else if (res.u && baseDist <= reach && res.d > reach) {
            // 기지 앞에 적이 보이면 기지보다 유닛 우선 (사거리 밖이면 전진)
            if (!blockedAhead(u, dir)) advance(u, dir, dt);
          } else {
            if (!blockedAhead(u, dir)) advance(u, dir, dt);
          }

          if (u.hp <= 0 && !u.dead) { u.dead = true; }
        }
      }

      function advance(u, dir, dt) {
        u.x += dir * u.speed * dt;
        u.walk += dt * 1.05;
        // 기지 앞을 넘어서지 않도록
        var front = u.side === 'p' ? BX.e - HALF - 2 : BX.p + HALF + 2;
        if (u.side === 'p') u.x = Math.min(u.x, front);
        else u.x = Math.max(u.x, front);
      }

      function doAttack(u, tgt, atBase) {
        var dir = u.side === 'p' ? 1 : -1;
        u.atk = 1;
        if (u.kind === 'melee') {
          if (tgt) {
            damageUnit(tgt, u.dmg, u.side);
            if (u.splash) areaDamage(tgt.x, GY - 18, u.splash, u.dmg * 0.45, u.side, tgt);
          } else if (atBase) {
            damageBase(u.side === 'p' ? 'e' : 'p', u.dmg * 1.0, u.side, u.x);
          }
          fx.push({ kind: 'slash', x: u.x + dir * 15 * u.size * US, y: unitMidY(u), t: 0, life: 0.2, dir: dir, size: Math.max(0.85, u.size), color: slashColor(u) });
        } else {
          var bx = atBase ? (u.side === 'p' ? BX.e - HALF : BX.p + HALF) : 0;
          spawnProj(u, tgt, atBase, bx);
        }
      }

      function spawnProj(u, tgt, atBase, bx) {
        var dir = u.side === 'p' ? 1 : -1;
        var fx0 = unitMuzX(u, dir);
        var fy0 = unitGunY(u);
        var tx, ty;
        if (atBase) { tx = bx; ty = GY - 30; }
        else { tx = tgt.x; ty = unitMidY(tgt); }
        var ang = Math.atan2(ty - fy0, tx - fx0);
        if (u.pkind !== 'stone' && u.pkind !== 'grenade' && u.pkind !== 'arrow') {
          fx.push({ kind: 'muzzle', x: fx0, y: fy0, t: 0, life: 0.11, dir: dir, pkind: u.pkind, size: u.size });
        }
        var sp = u.pkind === 'shell' ? 400 : u.pkind === 'rocket' ? 470 : u.pkind === 'laser' ? 1150 : 640;
        projs.push({
          x: fx0, y: fy0, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
          dmg: u.dmg, splash: u.splash, side: u.side, kind: u.pkind, t: 0, life: 2.6,
          arc: (u.pkind === 'shell' || u.pkind === 'grenade' || u.pkind === 'stone') ? 30 : 0,
          base: !!atBase, size: u.size
        });
      }

      function damageUnit(u, dmg, killerSide) {
        if (!u || u.dead) return;
        u.hp -= dmg;
        u.hitT = 0.16;
        fx.push({ kind: 'spark', x: u.x, y: unitMidY(u), t: 0, life: 0.22, color: killerSide === 'p' ? '#ffe27a' : '#ff9a9a' });
        if (u.hp <= 0) { u.dead = true; onKill(u, killerSide); }
      }

      function onKill(u, killerSide) {
        var reward = Math.round(u.cost * 0.45 + 8);
        var xp = Math.round(u.cost * 0.6);
        fx.push({ kind: 'dust', x: u.x, y: GY - 10, t: 0, life: 0.5, size: u.size });
        if (killerSide === 'p') {
          st.gold += reward;
          addXp(xp);
          st.killsP++;
          floats.push({ x: u.x, y: GY - (ART_H[u.art] || 56) * US * u.size - 10, text: '+' + reward + '💰', t: 0, life: 1.0, color: '#ffd84a' });
        } else {
          st.goldE += reward;
          if (st.eraE < 4) st.aiXp += xp;
          st.killsE++;
        }
      }

      function areaDamage(x, y, radius, dmg, side, skip) {
        for (var i = 0; i < units.length; i++) {
          var v = units[i];
          if (v.dead || v.side === side || v === skip) continue;
          var d = Math.abs(v.x - x);
          if (d <= radius + 12 * v.size) damageUnit(v, dmg, side);
        }
        var foe = side === 'p' ? 'e' : 'p';
        var bxc = BX[foe];
        if (Math.abs(x - bxc) <= HALF + radius) damageBase(foe, dmg * 0.8, side, x);
      }

      function damageBase(side, dmg, srcSide, atX) {
        var b = side === 'p' ? my : en;
        if (b.hp <= 0) return;
        b.hp = Math.max(0, b.hp - dmg);
        b.flash = 0.18;
        if (srcSide === 'p') st.dmgDealt += dmg;
        fx.push({ kind: 'basehit', x: atX || BX[side], y: GY - 96, t: 0, life: 0.3 });
        if (b.hp <= 0 && !st.over) endGame(side === 'e');
      }

      /* ── 시대 진화 ───────────────────────────── */
      function evolve() {
        if (!st || st.over || st.era >= 4) return false;
        var need = ERAS[st.era].need;
        if (st.xp < need) { flashBanner('⚡ XP가 아직 부족해요 (' + Math.floor(st.xp) + '/' + need + ')', 1.3); return false; }
        var prev = ERAS[st.era].base;
        st.era++;
        st.xp = 0;
        var nm = ERAS[st.era].base;
        my.max = nm;
        my.hp = Math.min(my.max, my.hp + (nm - prev) * 0.9 + 80);
        st.gold += 45 + st.era * 15;
        st.spCd = Math.min(st.spCd, 3);
        st.evoFlash = 1.1;
        buildUnitButtons();
        renderSlots();
        flashBanner(ERAS[st.era].icon + ' ' + ERAS[st.era].name + ' 진화! — 새 유닛 3종 해금', 2.4);
        fx.push({ kind: 'evolve', x: BX.p, y: GY - 70, t: 0, life: 1.0, side: 'p' });
        updateHud(true);
        return true;
      }

      function evolveEnemy() {
        if (st.eraE >= 4) return;
        var prev = ERAS[st.eraE].base;
        st.eraE++;
        st.aiXp = 0;
        st.aiEvoT = 0;
        var nm = Math.round(ERAS[st.eraE].base * DIFFS[diff].baseMul);
        en.max = nm;
        en.hp = Math.min(en.max, en.hp + (nm - prev) * 0.9 + 80);
        fx.push({ kind: 'evolve', x: BX.e, y: GY - 70, t: 0, life: 1.0, side: 'e' });
        flashBanner('⚠️ 적 기지가 ' + ERAS[st.eraE].name + '(으)로 진화했습니다!', 1.8);
      }

      /* ── 필살기 ─────────────────────────────── */
      function castSpecial() {
        if (!st || st.over) return false;
        if (st.spCd > 0.05) { flashBanner('⏳ 필살기 쿨타임 ' + Math.ceil(st.spCd) + '초', 1.0); return false; }
        var sp = ERAS[st.era].special;
        st.spCd = sp.cd;
        st.evoFlash = 0.5;
        var i, n, x0, x1;
        if (sp.key === 'meteor') {
          for (i = 0; i < 5; i++) pushStrike(rnd(BX.e - 200, BX.e - 10), i * 0.24, 'meteor', 120, 92, 0.55);
          flashBanner('☄️ 운석 낙하!', 1.4);
        } else if (sp.key === 'arrows') {
          for (i = 0; i < 7; i++) {
            n = 3 + Math.floor(Math.random() * 2);
            for (var j = 0; j < n; j++) {
              x0 = rnd(BX.e - 320, BX.e + 20);
              pushStrike(x0, 0.15 + i * 0.26 + j * 0.05, 'arrow', 34, 52, 0.32);
            }
          }
          flashBanner('🔥 불화살 비!', 1.4);
        } else if (sp.key === 'barrage') {
          for (i = 0; i < 6; i++) {
            x0 = BX.e - 60 - i * 46;
            pushStrike(x0, i * 0.22, 'shell', 170, 108, 0.5);
          }
          flashBanner('💥 함포 일제 포격!', 1.4);
        } else if (sp.key === 'bombing') {
          for (i = 0; i < 9; i++) {
            x0 = BX.e - 30 - i * 32 + rnd(-12, 12);
            pushStrike(x0, 0.3 + i * 0.18, 'bomb', 150, 100, 0.42);
          }
          flashBanner('✈️ 전투기 융단폭격!', 1.4);
        } else {
          for (i = 0; i < 3; i++) {
            x0 = BX.e - 210 + i * 95;
            pushStrike(x0, 0.25 + i * 0.3, 'orbital', 300, 96, 0.4);
          }
          flashBanner('🛰️ 궤도 레이저 폭격!', 1.4);
        }
        updateHud();
        return true;
      }

      function pushStrike(x, delay, kind, dmg, r, fall) {
        strikes.push({ x: clamp(x, 40, W - 40), t: delay, fall: fall || 0.4, kind: kind, dmg: dmg, r: r });
      }

      function updateStrikes(dt) {
        for (var i = strikes.length - 1; i >= 0; i--) {
          var s = strikes[i];
          s.t -= dt;
          if (s.t > 0) continue;
          // 착탄
          var foe = 'e';
          for (var j = 0; j < units.length; j++) {
            var v = units[j];
            if (v.dead || v.side !== foe) continue;
            if (Math.abs(v.x - s.x) <= s.r + 10 * v.size) damageUnit(v, s.dmg, 'p');
          }
          if (Math.abs(s.x - BX.e) <= HALF + s.r * 0.6) damageBase('e', s.dmg * 0.7, 'p', s.x);
          fx.push({ kind: s.kind === 'orbital' ? 'beam' : 'boom', x: s.x, y: GY - 10, t: 0, life: s.kind === 'orbital' ? 0.55 : 0.45, r: s.r });
          strikes.splice(i, 1);
        }
      }

      /* ── 포탑 ───────────────────────────────── */
      function turretUpCost(i) {
        var t = tur.p[i];
        return t ? 140 * t.lv + 60 : SLOT_COST[i];
      }

      function turretBuildOrUpgrade(i) {
        if (!st || st.over) return false;
        var t = tur.p[i];
        var cost = turretUpCost(i);
        if (t && t.lv >= TURRET_MAX) { flashBanner('🔧 포탑이 최고 레벨이에요', 1.0); return false; }
        if (st.gold < cost) { flashBanner('💰 골드가 부족해요 (필요 ' + cost + ')', 1.1); return false; }
        st.gold -= cost;
        if (t) t.lv++;
        else tur.p[i] = { lv: 1, cd: 0.4, ang: 0 };
        fx.push({ kind: 'spawn', x: BX.p + slotOffset(i), y: GY - 130, t: 0, life: 0.4, side: 'p' });
        renderSlots();
        updateHud(true);
        return true;
      }

      function turretSell(i) {
        var t = tur.p[i];
        if (!t || !st) return false;
        var back = Math.round(SLOT_COST[i] * 0.6 + (140 * t.lv * (t.lv + 1) / 2 - 140 * t.lv * 0.4) * 0.5);
        st.gold += Math.max(20, back);
        tur.p[i] = null;
        renderSlots();
        updateHud(true);
        flashBanner('🧹 포탑 철거 (+' + Math.max(20, back) + '💰)', 1.0);
        return true;
      }

      function slotOffset(i) { return -36 + i * 36; }

      function updateTurrets(dt) {
        for (var s = 0; s < 2; s++) {
          var side = s === 0 ? 'p' : 'e';
          var arr = tur[side];
          var eraI = side === 'p' ? st.era : st.eraE;
          var base = ERAS[eraI].turret;
          for (var i = 0; i < arr.length; i++) {
            var t = arr[i];
            if (!t) continue;
            t.cd = Math.max(0, t.cd - dt);
            if (t.cd > 0) continue;
            var tx = BX[side] + (side === 'p' ? slotOffset(i) : -slotOffset(i));
            var ty = GY - 150;
            var best = null, bd = 1e9;
            for (var j = 0; j < units.length; j++) {
              var v = units[j];
              if (v.dead || v.side === side) continue;
              var d = Math.abs(v.x - tx);
              if (d <= base.range && d < bd) { bd = d; best = v; }
            }
            if (!best) continue;
            var dmg = base.dmg * (1 + 0.6 * (t.lv - 1));
            var ang = Math.atan2(unitMidY(best) - ty, best.x - tx);
            t.ang = ang;
            fx.push({ kind: 'muzzle', x: tx + Math.cos(ang) * 16, y: ty + Math.sin(ang) * 16, t: 0, life: 0.1, dir: Math.cos(ang) >= 0 ? 1 : -1, pkind: eraI >= 4 ? 'laser' : 'bullet', size: 0.9 });
            projs.push({
              x: tx, y: ty, vx: Math.cos(ang) * 780, vy: Math.sin(ang) * 780,
              dmg: dmg, splash: 0, side: side, kind: 'turret', t: 0, life: 1.4, arc: 0, base: false, size: 0.7
            });
            t.cd = Math.max(0.42, 0.9 - t.lv * 0.12);
          }
        }
      }

      /* ── 투사체 ─────────────────────────────── */
      function updateProjs(dt) {
        for (var i = projs.length - 1; i >= 0; i--) {
          var p = projs[i];
          p.t += dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          var consumed = false;
          for (var j = 0; j < units.length; j++) {
            var v = units[j];
            if (v.dead || v.side === p.side) continue;
            var vy = unitMidY(v);
            if (Math.abs(v.x - p.x) < 6 + 5.5 * v.size && Math.abs(vy - p.y) < Math.max(12, 19 * v.size)) {
              impact(p, v);
              consumed = true;
              break;
            }
          }
          if (consumed) { projs.splice(i, 1); continue; }
          var foe = p.side === 'p' ? 'e' : 'p';
          var bxc = BX[foe];
          var reachedBase = p.side === 'p' ? (p.x >= bxc - HALF + 8) : (p.x <= bxc + HALF - 8);
          if (p.base && reachedBase && p.y < GY - 20) {
            impact(p, 'base');
            projs.splice(i, 1);
            continue;
          }
          if (p.y >= GY - 3) { impact(p, null); projs.splice(i, 1); continue; }
          if (p.t > p.life || p.x < -60 || p.x > W + 60) { projs.splice(i, 1); }
        }
      }

      function impact(p, hit) {
        var foe = p.side === 'p' ? 'e' : 'p';
        if (hit === 'base') {
          damageBase(foe, p.dmg * 1.0, p.side, p.x);
          fx.push({ kind: 'boom', x: p.x, y: GY - 50, t: 0, life: 0.4, r: 44 });
          return;
        }
        if (hit) damageUnit(hit, p.dmg, p.side);
        var y = hit ? unitMidY(hit) : p.y;
        if (p.splash) {
          areaDamage(p.x, y, p.splash, p.dmg * (hit ? 0.55 : 0.7), p.side, hit);
          fx.push({ kind: 'boom', x: p.x, y: y, t: 0, life: 0.4, r: p.splash * 0.9 });
        } else if (hit) {
          fx.push({ kind: 'spark', x: p.x, y: p.y, t: 0, life: 0.2, color: p.side === 'p' ? '#ffe9a8' : '#ffb3a8' });
        } else {
          fx.push({ kind: 'dust', x: p.x, y: GY - 6, t: 0, life: 0.3, size: 0.7 });
        }
      }

      /* ── AI ─────────────────────────────────── */
      function aiUpdate(dt) {
        var d = DIFFS[diff];
        st.goldE = Math.min(9999, st.goldE + (7.8 + st.eraE * 3.0) * d.gold * dt);

        // 적 AI도 시간이 지나면 서서히 성장한다(플레이어가 싸우지 않아도 진화)
        if (st.eraE < 4) st.aiXp += dt * (2.6 + st.eraE * 0.5) * (d.gold * 0.9 + 0.15);
        if (st.eraE < 4) {
          var need = ERAS[st.eraE].need * d.evoMul;
          if (st.aiXp >= need) {
            st.aiEvoT += dt;
            if (st.aiEvoT >= d.evoWait) evolveEnemy();
          }
        }

        st.aiTimer -= dt;
        if (st.aiTimer <= 0) {
          var list = ERAS[st.eraE].units.filter(function (u) { return u.cost <= st.goldE; });
          if (list.length && countSide('e') < LIMIT) {
            var wsum = 0;
            var ws = list.map(function (u) { return Math.pow(u.cost, 1.15); });
            ws.forEach(function (w) { wsum += w; });
            var pick = Math.random() * wsum, sel = list[0];
            for (var i = 0; i < list.length; i++) {
              pick -= ws[i];
              if (pick <= 0) { sel = list[i]; break; }
            }
            st.goldE -= sel.cost;
            spawnUnit('e', sel, st.eraE);
            fx.push({ kind: 'spawn', x: SPAWN.e, y: GY - 20, t: 0, life: 0.4, side: 'e', size: sel.size || 1 });
            st.aiTimer = d.spawn * rnd(0.82, 1.22);
          } else {
            st.aiTimer = 0.6;
          }
        }

        // 웨이브: 일정 시간마다 몰아서 병력을 내보내 전선을 밀어붙인다
        st.aiWaveT -= dt;
        if (st.aiWaveT <= 0) {
          var burst = diff === 'easy' ? 2 : diff === 'mid' ? 3 : 4;
          for (var bi = 0; bi < burst; bi++) {
            var bl = ERAS[st.eraE].units.filter(function (u) { return u.cost <= st.goldE; });
            if (!bl.length || countSide('e') >= LIMIT) break;
            bl.sort(function (a, c) { return a.cost - c.cost; });
            var pickU = bl[Math.min(bl.length - 1, Math.floor(Math.random() * 2))];
            st.goldE -= pickU.cost;
            spawnUnit('e', pickU, st.eraE);
            fx.push({ kind: 'spawn', x: SPAWN.e, y: GY - 20, t: 0, life: 0.4, side: 'e', size: pickU.size || 1 });
          }
          st.aiWaveT = (diff === 'easy' ? 52 : diff === 'mid' ? 36 : 27) * rnd(0.85, 1.2);
        }

        // 포탑 건설
        st.aiTurT -= dt;
        if (st.aiTurT <= 0) {
          st.aiTurT = d.turMul * rnd(11, 18);
          var empty = tur.e.indexOf(null);
          if (empty >= 0) {
            var cost = SLOT_COST[empty];
            if (st.goldE > cost * 1.9 && Math.random() < 0.72) {
              st.goldE -= cost;
              tur.e[empty] = { lv: 1, cd: 0.6, ang: 0 };
            }
          } else {
            for (var k = 0; k < tur.e.length; k++) {
              var tt = tur.e[k];
              if (tt && tt.lv < TURRET_MAX) {
                var uc = 140 * tt.lv + 60;
                if (st.goldE > uc * 2.2) { st.goldE -= uc; tt.lv++; break; }
              }
            }
          }
        }
      }

      /* ── 승패 ───────────────────────────────── */
      function endGame(win) {
        if (!st || st.over) return;
        st.over = true;
        st.win = win;
        var t = st.time;
        var newRec = false;
        if (win) {
          wins++;
          Arcade.storage.set(WINS_KEY, wins);
          if (best === null || t < best) {
            best = t;
            Arcade.storage.set(BEST_KEY, Math.round(t * 10) / 10);
            newRec = true;
          }
        }
        ovTitle.textContent = win ? '🏆 STAGE CLEAR' : '💀 GAME OVER';
        ovSub.textContent = win
          ? '적 기지를 파괴했습니다! (' + DIFFS[diff].label + ' · ' + ERAS[st.era].name + ')'
          : '내 기지가 무너졌습니다. (' + DIFFS[diff].label + ' · ' + ERAS[st.era].name + ')';
        ovBig.textContent = fmtNow(t);
        ovNewRec.hidden = !newRec;
        ovSub.textContent += ' · 처치 ' + st.killsP + ' / 격파당함 ' + st.killsE + ' · 승리 ' + wins + '회';
        overlay.classList.add('show');
        updateHud(true);
        if (win) flashBanner('🏆 STAGE CLEAR!', 3);
      }

      /* ══════════════ 그리기 ══════════════ */

      function drawBG() {
        var era = Math.max(st.era, st.eraE);
        var sky = SKY[era];
        var g = ctx.createLinearGradient(0, 0, 0, GY);
        g.addColorStop(0, sky[0]);
        g.addColorStop(0.55, sky[1]);
        g.addColorStop(1, sky[2]);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, GY + 2);

        // 해
        var sx = 500, sy = 132;
        var sunG = ctx.createRadialGradient(sx, sy, 8, sx, sy, 130);
        sunG.addColorStop(0, 'rgba(255,248,214,.95)');
        sunG.addColorStop(0.35, 'rgba(255,235,170,.45)');
        sunG.addColorStop(1, 'rgba(255,235,170,0)');
        ctx.fillStyle = sunG;
        ctx.beginPath(); ctx.arc(sx, sy, 130, 0, Math.PI * 2); ctx.fill();
        cir(ctx, sx, sy, 34, era >= 4 ? '#e8ecff' : '#fff6cf');

        // 구름
        ctx.fillStyle = 'rgba(255,255,255,.55)';
        for (var i = 0; i < 5; i++) {
          var cx = ((i * 233 + st.time * (6 + i * 2)) % (W + 260)) - 130;
          var cy = 60 + (i % 3) * 34;
          ell(ctx, cx, cy, 54, 16, 'rgba(255,255,255,.5)');
          ell(ctx, cx + 34, cy + 5, 38, 12, 'rgba(255,255,255,.38)');
        }

        // 능선
        drawRidge(0.52, 62, RIDGE_C[era][0], 1.7);
        drawRidge(0.66, 48, RIDGE_C[era][1], 3.1);

        // 시대별 실루엣
        if (era === 1 || era === 2) {
          drawFarCastles(era);
        } else if (era === 3) {
          drawSkyline(era);
        } else if (era === 4) {
          drawSkyline(era);
        } else {
          drawFarTrees();
        }

        // 땅
        var gc = GROUND_C[era];
        var gg = ctx.createLinearGradient(0, GY - 30, 0, H);
        gg.addColorStop(0, gc[0]);
        gg.addColorStop(1, gc[1]);
        ctx.fillStyle = gg;
        ctx.fillRect(0, GY - 6, W, H - GY + 6);
        ctx.fillStyle = 'rgba(255,255,255,.22)';
        ctx.fillRect(0, GY - 6, W, 3);
        // 땅 텍스처
        ctx.strokeStyle = 'rgba(0,0,0,.10)';
        ctx.lineWidth = 2;
        for (var k = 0; k < 40; k++) {
          var gx = (k * 97 + (k % 5) * 23) % W;
          var gy2 = GY + 8 + (k * 37) % 70;
          ctx.beginPath(); ctx.moveTo(gx, gy2); ctx.lineTo(gx + 16, gy2); ctx.stroke();
        }
      }

      function drawRidge(kY, amp, color, seed) {
        var baseY = GY * kY + 60;
        ctx.beginPath();
        ctx.moveTo(0, baseY + amp);
        for (var x = 0; x <= W; x += 20) {
          var y = baseY - Math.sin(x * 0.006 + seed) * amp - Math.sin(x * 0.017 + seed * 2) * amp * 0.34;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(W, GY);
        ctx.lineTo(0, GY);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.85;
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      function drawFarTrees() {
        ctx.fillStyle = 'rgba(60,90,50,.45)';
        for (var i = 0; i < 16; i++) {
          var x = (i * 71 + 13) % W;
          var h = 26 + (i % 4) * 8;
          poly(ctx, [[x, GY - 24], [x - 12, GY - 8], [x + 12, GY - 8]], 'rgba(70,100,55,.5)');
          ctx.fillRect(x - 2, GY - 10, 4, 10);
        }
      }

      function drawFarCastles(era) {
        ctx.fillStyle = era === 1 ? 'rgba(120,120,150,.45)' : 'rgba(140,130,120,.45)';
        for (var i = 0; i < 4; i++) {
          var x = 90 + i * 240;
          var h = 60 + (i % 2) * 26;
          ctx.fillRect(x, GY - 40 - h, 46, h + 40);
          for (var b = 0; b < 3; b++) ctx.fillRect(x + b * 16, GY - 40 - h - 12, 10, 12);
          poly(ctx, [[x - 6, GY - 40 - h], [x + 23, GY - 62 - h], [x + 52, GY - 40 - h]], era === 1 ? 'rgba(100,100,135,.55)' : 'rgba(125,115,105,.55)');
        }
      }

      function drawSkyline(era) {
        var dark = era >= 4 ? 'rgba(90,90,170,.42)' : 'rgba(120,130,150,.42)';
        for (var i = 0; i < 14; i++) {
          var x = i * 74 + 8;
          var h = 50 + ((i * 37) % 90);
          ctx.fillStyle = dark;
          ctx.fillRect(x, GY - 40 - h, 48, h + 40);
          if (era >= 4) {
            ctx.fillStyle = 'rgba(120,240,255,.55)';
            for (var wy = 0; wy < 4; wy++) {
              for (var wx = 0; wx < 2; wx++) {
                if ((i + wy + wx) % 3) continue;
                ctx.fillRect(x + 8 + wx * 18, GY - 34 - h + wy * 18, 7, 7);
              }
            }
          } else {
            ctx.fillStyle = 'rgba(240,240,255,.35)';
            for (var wy2 = 0; wy2 < 4; wy2++) {
              for (var wx2 = 0; wx2 < 2; wx2++) {
                if ((i + wy2 + wx2) % 4) continue;
                ctx.fillRect(x + 9 + wx2 * 18, GY - 34 - h + wy2 * 18, 6, 6);
              }
            }
          }
        }
      }

      /* ── 기지 ─────────────────────────────── */
      function drawBase(side, era, ratio) {
        var x = BX[side];
        var b = side === 'p' ? my : en;
        var sgn = side === 'p' ? 1 : -1;
        ctx.save();
        ctx.translate(x, GY);
        ctx.scale(sgn, 1);

        // 그림자
        ell(ctx, 0, 4, 96, 14, 'rgba(20,30,60,.22)');

        var roofY = -130;
        if (era === 0) {
          // 원시: 가죽 천막 + 뼈 울타리 + 매머드 해골
          ell(ctx, 0, -8, 82, 12, 'rgba(0,0,0,.12)');
          poly(ctx, [[-78, 0], [-26, -96], [26, -96], [78, 0]], '#a97642', '#6b4a24', 3);
          poly(ctx, [[-30, -96], [0, -128], [30, -96]], '#8a5a2b', '#6b4a24', 3);
          line(ctx, 0, -128, 0, -150, '#6b4a24', 4);
          poly(ctx, [[0, -150], [26, -144], [0, -138]], '#c8324a');
          // 무늬
          line(ctx, -60, -18, -34, -74, 'rgba(255,255,255,.35)', 3);
          line(ctx, 40, -18, 22, -68, 'rgba(255,255,255,.3)', 3);
          cir(ctx, 0, -46, 16, '#e8dcc0', '#8a6b45', 3);
          cir(ctx, -6, -50, 3, '#6b4a24'); cir(ctx, 7, -50, 3, '#6b4a24');
          poly(ctx, [[-16, -34], [-26, -20], [-14, -20]], '#e8dcc0', '#8a6b45', 2);
          poly(ctx, [[16, -34], [26, -20], [14, -20]], '#e8dcc0', '#8a6b45', 2);
          // 뼈 울타리
          for (var i = 0; i < 4; i++) {
            var bx2 = -88 + i * 12 * 1.4;
            ctx.strokeStyle = '#efe7d2'; ctx.lineWidth = 4;
            ctx.beginPath(); ctx.moveTo(bx2, 0); ctx.lineTo(bx2 + 4, -34); ctx.stroke();
            cir(ctx, bx2, -36, 4, '#efe7d2');
          }
          roofY = -122;
        } else if (era === 1) {
          // 중세: 돌 성채
          rr(ctx, -84, -86, 168, 86, 6, '#b7b2a6', '#6d6a61', 3);
          // 벽돌
          ctx.strokeStyle = 'rgba(90,88,80,.35)'; ctx.lineWidth = 1.5;
          for (var ry = -78; ry < 0; ry += 14) { ctx.beginPath(); ctx.moveTo(-84, ry); ctx.lineTo(84, ry); ctx.stroke(); }
          for (var rx = -70; rx < 84; rx += 28) { ctx.beginPath(); ctx.moveTo(rx, -86); ctx.lineTo(rx, 0); ctx.stroke(); }
          // 탑
          rr(ctx, -78, -142, 46, 60, 5, '#c7c2b4', '#6d6a61', 3);
          rr(ctx, 32, -142, 46, 60, 5, '#c7c2b4', '#6d6a61', 3);
          for (var c = 0; c < 3; c++) {
            ctx.fillStyle = '#c7c2b4';
            ctx.fillRect(-78 + c * 16, -154, 11, 14);
            ctx.fillRect(32 + c * 16, -154, 11, 14);
          }
          poly(ctx, [[-78, -142], [-58, -172], [-32, -142]], '#c8324a', '#8a1b2c', 2);
          poly(ctx, [[32, -142], [54, -172], [78, -142]], '#2b4fc8', '#1a2f7a', 2);
          // 문
          poly(ctx, [[-22, 0], [-22, -56], [0, -74], [22, -56], [22, 0]], '#5a3b20', '#3c2714', 3);
          line(ctx, 0, -72, 0, 0, '#3c2714', 2);
          cir(ctx, -8, -34, 3, '#ffd84a'); cir(ctx, 8, -34, 3, '#ffd84a');
          roofY = -176;
        } else if (era === 2) {
          // 근대: 벽돌 요새 + 대포
          rr(ctx, -86, -78, 172, 78, 4, '#b98063', '#6b3d12', 3);
          ctx.strokeStyle = 'rgba(90,50,20,.3)'; ctx.lineWidth = 1.5;
          for (var ry2 = -68; ry2 < 0; ry2 += 13) { ctx.beginPath(); ctx.moveTo(-86, ry2); ctx.lineTo(86, ry2); ctx.stroke(); }
          rr(ctx, -86, -96, 172, 20, 4, '#a06a4a', '#6b3d12', 3);
          for (var m = 0; m < 6; m++) ctx.fillRect(-82 + m * 28, -110, 18, 16);
          // 지붕
          poly(ctx, [[-60, -96], [0, -150], [60, -96]], '#7a4a2a', '#4a2a12', 3);
          line(ctx, 0, -148, 0, -170, '#4a2a12', 4);
          poly(ctx, [[0, -170], [22, -164], [0, -158]], '#e8365d');
          // 대포 구멍
          for (var kk = 0; kk < 3; kk++) {
            rr(ctx, -44 + kk * 34, -44, 18, 14, 3, '#3a2a20');
          }
          roofY = -150;
        } else if (era === 3) {
          // 현대: 콘크리트 벙커 + 레이더
          rr(ctx, -88, -72, 176, 72, 6, '#8d9587', '#4d5548', 3);
          rr(ctx, -66, -112, 132, 44, 6, '#a3ab9b', '#4d5548', 3);
          // 모래주머니
          for (var sb = 0; sb < 5; sb++) ell(ctx, -70 + sb * 36, -6, 20, 9, '#c2b283');
          // 창문 슬릿
          ctx.fillStyle = '#2c3a2a';
          for (var sw = 0; sw < 3; sw++) ctx.fillRect(-48 + sw * 40, -58, 24, 8);
          // 레이더
          line(ctx, 0, -112, 0, -140, '#4d5548', 4);
          ctx.save();
          ctx.translate(0, -140);
          ctx.rotate(Math.sin(st.time * 1.2) * 0.5);
          ell(ctx, 0, 0, 30, 9, '#dfe5da', '#4d5548', 2);
          ctx.restore();
          // 깃발
          line(ctx, 46, -112, 46, -168, '#4d5548', 4);
          poly(ctx, [[46, -168], [80, -160], [46, -150]], '#3f8c3a', '#26572a', 2);
          roofY = -150;
        } else {
          // 미래: 사이버 요새
          rr(ctx, -84, -84, 168, 84, 10, '#4a4f7a', '#262a4a', 3);
          rr(ctx, -60, -140, 120, 62, 10, '#5b6194', '#262a4a', 3);
          poly(ctx, [[-40, -140], [-16, -196], [16, -196], [40, -140]], '#6f76b4', '#262a4a', 3);
          // 네온
          var glow = 0.6 + Math.sin(st.time * 3) * 0.3;
          ctx.globalAlpha = glow;
          rr(ctx, -50, -128, 100, 10, 5, '#22e3ff');
          rr(ctx, -70, -70, 24, 10, 5, '#ff4fd8');
          rr(ctx, 46, -70, 24, 10, 5, '#ff4fd8');
          ctx.globalAlpha = 1;
          rr(ctx, -20, -36, 40, 36, 6, '#22e3ff');
          ctx.globalAlpha = 0.35;
          rr(ctx, -16, -32, 32, 28, 5, '#d8fbff');
          ctx.globalAlpha = 1;
          cir(ctx, 0, -168, 10, '#d8fbff', '#22e3ff', 3);
          roofY = -196;
        }

        // 기지 피격 섬광
        if (b.flash > 0) {
          ctx.globalAlpha = b.flash * 2.2;
          rr(ctx, -92, roofY + 30, 184, -roofY - 30, 10, '#fff');
          ctx.globalAlpha = 1;
        }
        ctx.restore();

        // 체력 바
        var bw = 150, bh = 12;
        var bx3 = x - bw / 2;
        var by = GY + 16;
        rr(ctx, bx3 - 2, by - 2, bw + 4, bh + 4, 7, 'rgba(10,20,50,.55)');
        rr(ctx, bx3, by, bw * clamp(ratio, 0, 1), bh, 5, ratio > 0.5 ? '#4ade80' : ratio > 0.25 ? '#fbbf24' : '#f87171');
        ctx.font = 'bold 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff';
        ctx.fillText(Math.ceil(b.hp) + ' / ' + Math.ceil(b.max), x, by + 9.5);
        ctx.textAlign = 'left';
        // 기지 이름
        ctx.font = 'bold 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,.92)';
        ctx.textAlign = 'center';
        ctx.fillText((side === 'p' ? '🏠 내 기지 · ' : '🏴 적 기지 · ') + ERAS[era].short, x, GY + 42);
        ctx.textAlign = 'left';

        // 포탑
        var slots = tur[side];
        for (var i = 0; i < slots.length; i++) {
          if (!slots[i]) continue;
          var tx = x + slotOffset(i);
          drawTurret(tx, GY, era, slots[i], side);
        }
      }

      function drawTurret(tx, gy, era, t, side) {
        var y = gy - 128;
        ctx.save();
        ctx.translate(tx, y);
        if (side === 'e') ctx.scale(-1, 1);
        // 받침대
        rr(ctx, -16, 22, 32, 26, 5, 'rgba(50,60,90,.85)', 'rgba(20,26,48,.9)', 2);
        var lv = t.lv;
        var col = ['#c9b48a', '#b9c2cf', '#c08a5a', '#8f9a86', '#6f7ac8'][era];
        var gcol = ['#8a6b45', '#6d7a8c', '#8a5a30', '#5d6858', '#22e3ff'][era];
        rr(ctx, -14, -6, 28, 30, 6, col, gcol, 2.5);
        // 무기
        ctx.save();
        ctx.rotate(clamp(t.ang, -0.9, 0.9) * (side === 'e' ? -1 : 1));
        if (era === 0) {
          line(ctx, 0, -10, 26, -22, '#8a5a2b', 7);
          cir(ctx, 26, -22, 5, '#e8dcc0');
        } else if (era === 1) {
          line(ctx, 0, -10, 24, -14, '#7a4a2a', 5);
          poly(ctx, [[10, -14], [26, -8], [10, -4]], '#c8324a');
          line(ctx, 0, -10, 22, -4, '#d9d2c0', 2);
        } else if (era === 2) {
          rr(ctx, -4, -20, 34, 12, 5, '#4a4a4a', '#26262a', 2);
          cir(ctx, 30, -14, 6, '#d9a13b');
        } else if (era === 3) {
          rr(ctx, -2, -18, 30, 10, 4, '#5a6050', '#2c3226', 2);
          line(ctx, 20, -18, 20, -28, '#2c3226', 3);
          cir(ctx, 26, -14, 5, '#ffd84a');
        } else {
          rr(ctx, -2, -18, 32, 8, 4, '#7f88d8', '#22e3ff', 2);
          cir(ctx, 30, -14, 6, '#d8fbff', '#22e3ff', 2);
        }
        ctx.restore();
        // 레벨 핍
        for (var i = 0; i < lv; i++) cir(ctx, -8 + i * 9, 40, 3, '#ffd84a', '#8a5a00', 1);
        ctx.restore();
      }

      /* ── 유닛 아트 공통 ───────────────────────── */
      // 병사 스케일: 기존 1.3 → 0.76 (약 65~75% 수준). 기지가 웅장해 보이고 다수의 병사가 부딪힐 수 있게.
      var US = 0.76;
      // 아트별 로컬 높이(체력바·피격 이펙트 기준)와 총구 위치(로컬 좌표)
      var ART_H = {
        club: 63, sling: 61, mammoth: 96,
        sword: 64, archer: 61, knight: 88,
        musket: 72, grenadier: 76, cannon: 64,
        rifle: 60, bazooka: 62, tank: 64,
        laser: 65, mech: 92, colossus: 104
      };
      var ART_GUN = { sling: 27, musket: 35, grenadier: 39, cannon: 29, rifle: 37.5, bazooka: 44, tank: 40, laser: 39, mech: 58, colossus: 62 };
      var ART_MUZ = { sling: 16, musket: 57, grenadier: 14, cannon: 48, rifle: 48, bazooka: 52, tank: 55, laser: 55, mech: 52, colossus: 70 };

      function unitMidY(u) { return GY - (ART_H[u.art] || 56) * 0.45 * US * u.size; }
      function unitGunY(u) { return GY - (ART_GUN[u.art] || 28) * US * u.size; }
      function unitMuzX(u, dir) { return u.x + dir * (ART_MUZ[u.art] || 16) * US * u.size; }

      function star(c, x, y, n, r1, r2, rot, fill) {
        c.beginPath();
        for (var i = 0; i < n * 2; i++) {
          var a = (rot || 0) + i * Math.PI / n;
          var r = (i % 2) ? r2 : r1;
          var px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
          if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
        }
        c.closePath();
        c.fillStyle = fill;
        c.fill();
      }

      function slashColor(u) {
        if (u.era === 0) return '#ffe0a8';
        if (u.era === 1) return '#fff3b0';
        if (u.era === 2) return '#ffd08a';
        if (u.era === 3) return '#f4f7ff';
        return (u.art === 'colossus' || u.art === 'mech') ? '#ff9aee' : '#8ff5ff';
      }

      /* ── 유닛 ─────────────────────────────── */
      function drawUnit(u) {
        var dir = u.side === 'p' ? 1 : -1;
        var s = u.size;
        var topH = (ART_H[u.art] || 56) * US * s;
        ctx.save();
        // 바닥 그림자 + 진영 표식 링(아군 파랑 / 적군 빨강)
        ell(ctx, u.x, GY + 2, 13.5 * s, 4.2 * s, 'rgba(20,30,60,.22)');
        ctx.beginPath();
        ctx.ellipse(u.x, GY + 2, 15 * s, 4.9 * s, 0, 0, Math.PI * 2);
        ctx.strokeStyle = u.side === 'p' ? 'rgba(70,170,255,.62)' : 'rgba(255,95,95,.62)';
        ctx.lineWidth = 1.7;
        ctx.stroke();
        ctx.translate(u.x, GY);
        ctx.scale(dir * s * US, s * US);
        var bob = Math.sin(u.walk * 7.5) * 1.1;
        ctx.translate(0, bob);
        var lunge = u.atk > 0 ? Math.sin(u.atk * Math.PI) * 4.5 : 0;
        ctx.translate(lunge, 0);
        var atk = u.atk, walk = u.walk, tt = u.t;

        if (u.hitT > 0) {
          ctx.shadowColor = '#ffffff';
          ctx.shadowBlur = 11;
        }

        switch (u.art) {
          case 'club': drawClub(atk, walk, tt); break;
          case 'sling': drawSling(atk, walk, tt); break;
          case 'mammoth': drawMammoth(atk, walk, tt); break;
          case 'sword': drawSword(atk, walk, tt); break;
          case 'archer': drawArcher(atk, walk, tt); break;
          case 'knight': drawKnight(atk, walk, tt); break;
          case 'musket': drawMusket(atk, walk, tt); break;
          case 'grenadier': drawGrenadier(atk, walk, tt); break;
          case 'cannon': drawCannonUnit(atk, walk, tt); break;
          case 'rifle': drawRifle(atk, walk, tt); break;
          case 'bazooka': drawBazooka(atk, walk, tt); break;
          case 'tank': drawTank(atk, walk, tt); break;
          case 'laser': drawLaser(atk, walk, tt); break;
          case 'mech': drawMech(atk, walk, tt); break;
          case 'colossus': drawColossus(atk, walk, tt); break;
          default: drawClub(atk, walk, tt);
        }
        ctx.shadowBlur = 0;
        ctx.restore();

        // 체력 바
        if (u.hp < u.maxHp - 0.5) {
          var w = 28 * s, h = 4;
          var x = u.x - w / 2, y = GY - topH - 9;
          ctx.fillStyle = 'rgba(10,20,50,.6)';
          ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
          var ratio = clamp(u.hp / u.maxHp, 0, 1);
          ctx.fillStyle = u.side === 'p' ? (ratio > 0.4 ? '#4ade80' : '#fbbf24') : (ratio > 0.4 ? '#f87171' : '#fca5a5');
          ctx.fillRect(x, y, w * ratio, h);
        }
      }

      /* 유닛 아트: 원점 = 발밑, +x 방향, y는 위로 갈수록 음수 */

      /* ── ERA 0 · 원시 시대 ─────────────────── */

      function drawClub(atk, walk, t) {
        var sw = Math.sin(walk * 7.5) * 3.2;
        var swing = atk > 0 ? Math.sin(atk * Math.PI) : 0;
        // 뒷다리 (짐승 가죽 장화)
        line(ctx, -3, -24, -3 + sw, -3, '#5c3c1e', 5.2);
        ell(ctx, -3 + sw * 0.9, -2.5, 5.4, 3, '#7a5228', '#3f2812', 1.4);
        line(ctx, -3, -18, -3 + sw * 0.5, -10, '#8a5c2c', 3);
        // 앞다리
        line(ctx, 3.5, -24, 3.5 - sw, -3, '#6b4a24', 5.2);
        ell(ctx, 3.5 - sw * 0.9, -2.5, 5.4, 3, '#8a5f30', '#3f2812', 1.4);
        line(ctx, 3.5, -18, 3.5 - sw * 0.5, -10, '#a06c38', 3);
        // 털 망토(등 뒤)
        var fl = Math.sin(t * 3.2 + walk * 2) * 1.6;
        poly(ctx, [[-8, -40], [-15 - fl, -30], [-13, -19], [-8, -22]], '#6d4a26', '#3f2812', 1.4);
        // 몸통
        poly(ctx, [[-10, -42], [8, -44], [11, -30], [6, -22], [-8, -22], [-11, -32]], '#c98a55', '#6b4522', 1.8);
        // 가죽 조끼 + 멜빵
        poly(ctx, [[-10, -41], [-2, -43], [-3, -25], [-8, -23], [-11, -32]], '#8a5a2c', '#4a2e14', 1.4);
        line(ctx, -3, -42, 8, -29, '#5c3a1a', 2.2);
        cir(ctx, 8, -30, 1.4, '#e8d9b0');
        // 털 어깨 갑옷
        ell(ctx, -6, -42, 6.5, 4.5, '#7a5228');
        poly(ctx, [[-12, -42], [-10, -46], [-8, -43], [-6, -47], [-4, -43], [-2, -45], [-1, -41]], '#9a6c38');
        // 허리 가죽띠 + 해골 장식
        rr(ctx, -10, -26, 20, 4, 1.6, '#5a3a1a', '#2f1c0a', 1.2);
        cir(ctx, 1, -24, 2.2, '#efe7d2', '#8a7a5a', 1);
        cir(ctx, 0.3, -24.4, 0.5, '#5a3a1a'); cir(ctx, 1.8, -24.4, 0.5, '#5a3a1a');
        // 목걸이(이빨)
        for (var i = 0; i < 3; i++) poly(ctx, [[-4 + i * 3, -41], [-3 + i * 3, -37.5], [-1.6 + i * 3, -40]], '#f2ead6');
        // 머리 + 수염
        cir(ctx, 3, -49, 6.6, '#d99a66', '#7a4a24', 1.6);
        poly(ctx, [[-1, -47], [2, -42.5], [7, -44], [8.5, -48], [4, -46.5]], '#4a2e14');
        // 전쟁 페인트
        line(ctx, 4, -51, 8, -50, '#c8324a', 1.6);
        line(ctx, 5, -48.6, 8, -48, '#c8324a', 1.4);
        // 눈
        cir(ctx, 6, -50.2, 1.25, '#fff'); cir(ctx, 6.6, -50.2, 0.75, '#1c120a');
        // 뿔 투구 (짐승 가죽 + 뼈)
        poly(ctx, [[-4, -52], [0, -58.5], [9, -57], [10.5, -52], [4, -53.5], [-2, -51]], '#6b4a24', '#3a2610', 1.5);
        poly(ctx, [[-4, -53], [-10, -60], [-13, -57], [-6, -51]], '#efe7d2', '#a89872', 1.3);
        poly(ctx, [[8, -57], [15, -63], [18, -59], [11, -53]], '#efe7d2', '#a89872', 1.3);
        poly(ctx, [[-0.5, -57.5], [3, -61.5], [6, -56.5]], '#b8a98a');
        // 팔 + 몽둥이
        ctx.save();
        ctx.translate(6, -36);
        ctx.rotate(-0.85 + swing * 2.25);
        poly(ctx, [[-1, -2], [10, -3], [11, 2], [0, 3]], '#c98a55', '#6b4522', 1.4);
        line(ctx, 2, 0.5, 8, 0, '#a06c38', 1.2);
        line(ctx, 8, 0, 26, -3, '#7a5228', 5.4);
        line(ctx, 8, 0, 26, -3, '#a06c38', 2.2);
        ell(ctx, 29, -3.4, 7.5, 6.5, '#8a5c2c', '#4a2e14', 1.6);
        // 가시(뼈/돌)
        poly(ctx, [[27, -10], [29, -15], [31, -9.5]], '#efe7d2', '#a89872', 1);
        poly(ctx, [[33, -8], [38, -10.5], [34.5, -5.5]], '#efe7d2', '#a89872', 1);
        poly(ctx, [[24, 1], [25, 6], [28, 2.5]], '#efe7d2', '#a89872', 1);
        cir(ctx, 29, -3.4, 1.6, '#5c3a1a');
        // 휘두름 잔상
        if (swing > 0.25) {
          ctx.globalAlpha = swing * 0.45;
          ctx.strokeStyle = '#ffe2a8'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(8, 0, 29, -1.05, 0.35); ctx.stroke();
          ctx.globalAlpha = 1;
        }
        ctx.restore();
      }

      function drawSling(atk, walk, t) {
        var sw = Math.sin(walk * 7.5) * 3.2;
        var th = atk > 0 ? Math.sin(atk * Math.PI) : 0;
        // 다리
        line(ctx, -2.5, -22, -2.5 + sw, -2.5, '#6b4a24', 4.6);
        ell(ctx, -2.5 + sw * 0.9, -2, 4.6, 2.5, '#7a5228', '#3f2812', 1.2);
        line(ctx, 2.5, -22, 2.5 - sw, -2.5, '#7a5228', 4.6);
        ell(ctx, 2.5 - sw * 0.9, -2, 4.6, 2.5, '#8a5f30', '#3f2812', 1.2);
        // 가죽 치마
        poly(ctx, [[-7, -24], [7, -24], [6, -16], [-6, -16]], '#8a5a2c', '#4a2e14', 1.3);
        // 몸통
        poly(ctx, [[-7.5, -40], [6.5, -41], [8, -30], [5, -23], [-6.5, -23], [-8.5, -30]], '#b87a4a', '#6b4522', 1.5);
        // 가죽 어깨띠 + 돌주머니(등 뒤)
        line(ctx, 6, -39, -6, -27, '#5c3a1a', 2.6);
        ell(ctx, -7.5, -32, 3.4, 5, '#7a5228', '#3f2812', 1.2);
        cir(ctx, -8.5, -36, 1.6, '#9aa2ad'); cir(ctx, -6.8, -34.2, 1.5, '#9aa2ad');
        // 목걸이(조개/뼈)
        cir(ctx, -2, -37.5, 1.1, '#efe7d2'); cir(ctx, 1.2, -37.8, 1.1, '#efe7d2'); cir(ctx, 4, -37, 1.1, '#efe7d2');
        // 머리 + 머리띠
        cir(ctx, 2, -46, 6, '#d99a66', '#7a4a24', 1.4);
        poly(ctx, [[-4.5, -49], [2, -52.5], [9, -48.5], [8, -46], [-4, -46.5]], '#4a3018', '#2f1c0c', 1.2);
        line(ctx, -4.5, -49.5, 1, -51.5, '#e8dcc0', 1.2);
        // 깃털 2장 (바람에 흔들림)
        var fw = Math.sin(t * 4 + walk) * 1.6;
        poly(ctx, [[-4, -50], [-10 - fw, -58], [-6 - fw * 0.4, -51]], '#c8324a', '#7a1d2c', 1);
        poly(ctx, [[-5, -49], [-12 - fw * 0.8, -52], [-6, -47.5]], '#e8dcc0', '#8a7a5a', 1);
        cir(ctx, 4.6, -46.5, 1.1, '#1c120a');
        line(ctx, 2.6, -44.5, 5.2, -44, '#c8324a', 1.2);
        // 팔 + 돌팔매
        ctx.save();
        ctx.translate(4, -36);
        if (atk > 0) ctx.rotate(-0.4 + (th - 0.35) * 2.4);
        else ctx.rotate(-0.25 + Math.sin(walk * 6) * 0.15);
        poly(ctx, [[-1, -2], [9, -2.5], [9, 2], [0, 2.5]], '#c98a55', '#6b4522', 1.2);
        var sx = 9, sy = 0;
        if (atk > 0) {
          ctx.strokeStyle = '#5c3d1c'; ctx.lineWidth = 1.3;
          ctx.beginPath(); ctx.arc(sx + 4, sy, 6, 0, Math.PI * 2); ctx.stroke();
          ctx.globalAlpha = 0.75;
          ctx.strokeStyle = '#ffd89a'; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(sx + 4, sy, 8.5, -1 + th * 5, 0.6 + th * 5); ctx.stroke();
          ctx.globalAlpha = 1;
          cir(ctx, sx + 4 + Math.cos(th * 9) * 5.5, sy + Math.sin(th * 9) * 5.5, 2.6, '#9aa2ad', '#4a505c', 1);
        } else {
          line(ctx, sx, sy, sx + 3, sy + 6, '#5c3d1c', 1.3);
          line(ctx, sx, sy, sx + 7, sy + 4, '#5c3d1c', 1.3);
          cir(ctx, sx + 5.5, sy + 5.4, 2.5, '#9aa2ad', '#4a505c', 1);
        }
        ctx.restore();
      }

      function drawMammoth(atk, walk, t) {
        var sw = Math.sin(walk * 6) * 3;
        var thrust = atk > 0 ? Math.sin(atk * Math.PI) : 0;
        // 꼬리
        var tw = Math.sin(t * 3) * 1.5;
        line(ctx, -28, -42, -36 - tw, -33, '#5c3d22', 3.2);
        ell(ctx, -37 - tw, -31.5, 3.2, 4.2, '#4a2f18');
        // 뒷다리
        rr(ctx, -24, -26, 12, 26, 5, '#6f4e2c', '#3c2712', 1.6);
        rr(ctx, -8, -26, 12, 26, 5, '#7a5833', '#3c2712', 1.6);
        // 앞다리
        ctx.save();
        ctx.translate(12, -26); ctx.rotate(sw * 0.05);
        rr(ctx, -6, 0, 12, 26, 5, '#7a5833', '#3c2712', 1.6);
        ctx.restore();
        rr(ctx, 26, -26, 12, 26, 5, '#6f4e2c', '#3c2712', 1.6);
        // 발톱
        for (var i = 0; i < 4; i++) cir(ctx, -21 + i * 17, -1.5, 1.8, '#e8dcc0');
        cir(ctx, 29, -1.5, 1.8, '#e8dcc0'); cir(ctx, 33, -1.5, 1.8, '#e8dcc0');
        // 몸통(긴 털)
        ell(ctx, 2, -42, 33, 21, '#6f4e2c');
        ell(ctx, 2, -46, 29, 15, '#8a6238');
        // 털 뭉치 (아래로 늘어짐)
        for (var k = 0; k < 7; k++) {
          var fx2 = -25 + k * 9;
          poly(ctx, [[fx2, -30], [fx2 + 4.5, -22 - (k % 2) * 2], [fx2 + 9, -30]], '#5c3d22');
        }
        poly(ctx, [[-30, -46], [-35, -38], [-30, -36]], '#5c3d22');
        // 털 하이라이트
        line(ctx, -18, -56, -8, -50, '#a67a48', 2);
        line(ctx, 4, -58, 16, -52, '#a67a48', 2);
        // 전쟁 페인트
        ctx.globalAlpha = 0.85;
        line(ctx, -8, -52, -2, -38, '#c8324a', 2.4);
        line(ctx, -1, -53, 5, -39, '#c8324a', 2);
        line(ctx, 8, -52, 13, -41, '#c8324a', 1.8);
        ctx.globalAlpha = 1;
        // 등 안장 천
        rr(ctx, -14, -62, 32, 10, 3, '#c8324a', '#7a1d2c', 1.5);
        line(ctx, -14, -57, 18, -57, '#ffd84a', 1.6);
        for (var d = 0; d < 3; d++) poly(ctx, [[-8 + d * 9, -59.5], [-4.5 + d * 9, -55], [-1 + d * 9, -59.5]], '#ffd84a');
        // 토템 깃발(등 뒤)
        line(ctx, -16, -60, -20, -88, '#5c3a1a', 2);
        poly(ctx, [[-20, -88], [-32, -84], [-20, -79]], '#e8dcc0', '#8a7a5a', 1.2);
        poly(ctx, [[-24, -84], [-27, -86], [-24.5, -86.5]], '#c8324a');
        // 머리 (공격 시 들이받기)
        ctx.save();
        ctx.translate(32, -46);
        ctx.rotate(thrust * 0.22);
        ell(ctx, -6, -8, 8, 11, '#5c3d22');
        ell(ctx, -5, -8, 5, 8, '#8a6238');
        ell(ctx, 10, -2, 15, 14, '#7a5833');
        ell(ctx, 12, -6, 13, 9, '#8f6640');
        cir(ctx, 15, -5, 1.9, '#fff'); cir(ctx, 15.8, -5, 1.1, '#1c120a');
        poly(ctx, [[11, -9], [19, -8], [18, -6.5]], '#4a2f18');
        // 긴 코
        ctx.save();
        ctx.translate(22, 2);
        ctx.rotate(-0.25 + thrust * 0.3 + Math.sin(t * 2) * 0.06);
        ctx.strokeStyle = '#7a5833'; ctx.lineWidth = 9; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(10, 6, 8, 16); ctx.stroke();
        ctx.strokeStyle = '#8f6640'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-1, -1); ctx.quadraticCurveTo(8, 5, 6.5, 15); ctx.stroke();
        ctx.strokeStyle = '#5c3d22'; ctx.lineWidth = 1.2;
        for (var wr = 0; wr < 3; wr++) { ctx.beginPath(); ctx.moveTo(1 + wr * 2.7, 4 + wr * 3); ctx.lineTo(5 + wr * 2.2, 3 + wr * 3); ctx.stroke(); }
        ctx.restore();
        // 거대한 상아 2개
        ctx.strokeStyle = '#3a2a18'; ctx.lineWidth = 6.5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(18, 6); ctx.quadraticCurveTo(34, 10, 40, -8); ctx.stroke();
        ctx.strokeStyle = '#efe7d2'; ctx.lineWidth = 4.6;
        ctx.beginPath(); ctx.moveTo(18, 6); ctx.quadraticCurveTo(34, 10, 40, -8); ctx.stroke();
        ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(20, 4.5); ctx.quadraticCurveTo(33, 8, 38.5, -6); ctx.stroke();
        ctx.strokeStyle = '#3a2a18'; ctx.lineWidth = 5.5;
        ctx.beginPath(); ctx.moveTo(14, 9); ctx.quadraticCurveTo(24, 16, 30, 5); ctx.stroke();
        ctx.strokeStyle = '#d9ceae'; ctx.lineWidth = 3.8;
        ctx.beginPath(); ctx.moveTo(14, 9); ctx.quadraticCurveTo(24, 16, 30, 5); ctx.stroke();
        // 머리 털
        poly(ctx, [[-2, -12], [2, -20], [8, -15], [12, -21], [16, -14], [22, -18], [24, -10], [12, -14]], '#5c3d22');
        ctx.restore();
        // 기수 (부족 추장)
        rr(ctx, -2, -76, 13, 17, 4, '#a06c38', '#5c3a1a', 1.5);
        line(ctx, -2, -71, 11, -68, '#efe7d2', 1.6);
        poly(ctx, [[-3, -76], [2, -82], [9, -78], [10, -74], [-2, -74]], '#6b4a24', '#3a2610', 1.2);
        cir(ctx, 5.5, -83, 5.4, '#d99a66', '#7a4a24', 1.4);
        poly(ctx, [[0.5, -87], [-5, -95], [-7, -91], [-1, -85]], '#efe7d2', '#a89872', 1.1);
        poly(ctx, [[10, -87], [16, -95], [18, -91], [12, -85]], '#efe7d2', '#a89872', 1.1);
        poly(ctx, [[2, -87.5], [5.5, -92.5], [9.5, -87]], '#c8324a', '#7a1d2c', 1.1);
        cir(ctx, 7.4, -83.6, 1, '#1c120a');
        // 창
        ctx.save();
        ctx.translate(10, -74);
        ctx.rotate(0.15 - thrust * 0.5);
        line(ctx, -14, 6, 30, -8, '#7a5228', 2.6);
        poly(ctx, [[30, -8], [40, -12], [33, -4]], '#efe7d2', '#a89872', 1.2);
        poly(ctx, [[24, -6.5], [28, -13], [29, -4]], '#c8324a');
        ctx.restore();
        // 기수 팔
        poly(ctx, [[9, -72], [15, -70], [14, -66], [9, -67]], '#c98a55', '#6b4522', 1.2);
      }

      /* ── ERA 1 · 중세 기사 시대 ─────────────── */

      function drawSword(atk, walk, t) {
        var sw = Math.sin(walk * 7.5) * 3.2;
        var swing = atk > 0 ? Math.sin(atk * Math.PI) : 0;
        // 망토 (바람에 펄럭)
        var fl = Math.sin(t * 3.4 + walk * 2) * 2;
        poly(ctx, [[-7, -41], [-16 - fl, -33], [-13 + fl * 0.4, -16], [-6, -22]], '#a3223a', '#5e1122', 1.5);
        poly(ctx, [[-7, -41], [-12 - fl * 0.5, -30], [-9, -20], [-5, -24]], '#c8324a');
        // 다리 (정강이 갑옷)
        line(ctx, -2.5, -24, -2.5 + sw, -5, '#e8ccb0', 4.2);
        line(ctx, 3, -24, 3 - sw, -5, '#f0d6ba', 4.2);
        rr(ctx, -5.3 + sw * 0.8, -12, 5.5, 8, 2, '#c3ccd9', '#5a6478', 1.3);
        rr(ctx, 0.3 - sw * 0.8, -12, 5.5, 8, 2, '#d3dbe6', '#5a6478', 1.3);
        ell(ctx, -2.5 + sw, -1.8, 4.6, 2.4, '#6b4a24', '#3a2610', 1.2);
        ell(ctx, 3 - sw, -1.8, 4.6, 2.4, '#7a552a', '#3a2610', 1.2);
        cir(ctx, 0.5, -13, 2.2, '#c3ccd9', '#5a6478', 1.2);
        // 청동 흉갑
        poly(ctx, [[-8, -42], [7, -43], [9, -30], [5, -22], [-7, -22], [-9, -31]], '#c79a4a', '#6b4d1c', 1.6);
        line(ctx, -5, -38, 5, -38, '#e8c47a', 1.6);
        line(ctx, 0, -41, 0, -24, '#8a6428', 1.4);
        poly(ctx, [[-7, -31], [0, -28], [6, -31], [5, -25], [0, -23], [-6, -25]], '#8a6428');
        // 허리 가죽 띠 + 페테루게스
        rr(ctx, -8, -26, 17, 3.6, 1.5, '#5c3a1a', '#2f1c0a', 1.1);
        for (var p = 0; p < 4; p++) {
          poly(ctx, [[-7 + p * 4.2, -22], [-4.2 + p * 4.2, -22], [-4.6 + p * 4.2, -14.5], [-6.6 + p * 4.2, -14.5]], '#8a5a2c', '#4a2e14', 1);
        }
        // 둥근 방패 (앞팔) — 크게
        ctx.save();
        ctx.translate(9 + swing * 2.5, -32);
        ctx.rotate(-0.12 + swing * 0.25);
        ell(ctx, 0, 0, 12.5, 13.5, '#8a1d2c');
        cir(ctx, 0, 0, 12, '#c8324a', '#ffd84a', 2.2);
        cir(ctx, 0, 0, 9.4, '#b02a40');
        poly(ctx, [[0, -8], [2.6, -1.5], [8, -1.5], [3.6, 2.4], [5.4, 8], [0, 4.4], [-5.4, 8], [-3.6, 2.4], [-8, -1.5], [-2.6, -1.5]], '#ffd84a', '#a37a12', 1);
        cir(ctx, 0, 0, 3.1, '#e8c47a', '#8a6428', 1.4);
        cir(ctx, -0.8, -0.8, 1, '#fff3c0');
        ctx.restore();
        // 머리 + 투구
        cir(ctx, 2.5, -47.5, 5.6, '#e8ccb0', '#7a5230', 1.4);
        cir(ctx, 4.6, -48, 1, '#1c120a');
        ctx.beginPath(); ctx.arc(2.5, -48.5, 6.8, Math.PI, Math.PI * 2); ctx.fillStyle = '#c3ccd9'; ctx.fill();
        ctx.strokeStyle = '#5a6478'; ctx.lineWidth = 1.4; ctx.stroke();
        rr(ctx, -4.5, -49.5, 14, 3, 1.4, '#aeb8c8', '#5a6478', 1.2);
        poly(ctx, [[2.5, -49.5], [6, -55], [9.5, -49.5]], '#9aa6b8', '#5a6478', 1.2);
        rr(ctx, -4.5, -48.5, 3, 7, 1.4, '#c3ccd9', '#5a6478', 1.1);
        // 붉은 부채꼴 깃털(트랜스버스 크레스트)
        var cw = Math.sin(t * 5 + walk * 2) * 1.2;
        poly(ctx, [[-5, -56], [1 + cw * 0.5, -64], [8 + cw, -63], [13 + cw * 0.6, -55], [10, -56], [4 + cw * 0.4, -59], [-1, -55]], '#c8324a', '#6e1424', 1.4);
        line(ctx, -2, -56.5, 4 + cw * 0.4, -60.5, '#ff7a8a', 1.4);
        line(ctx, 4, -56.5, 9 + cw * 0.6, -60, '#ff7a8a', 1.2);
        // 검 팔 + 검
        ctx.save();
        ctx.translate(6, -36);
        ctx.rotate(-1.15 + swing * 2.35);
        poly(ctx, [[-1, -2.4], [9, -2.8], [10, 2], [0, 2.4]], '#c79a4a', '#6b4d1c', 1.2);
        line(ctx, 8, 0, 13, 0, '#5c3a1a', 3);
        cir(ctx, 7.5, 0, 2.2, '#ffd84a', '#8a6428', 1);
        rr(ctx, 13, -5, 3, 10, 1.4, '#ffd84a', '#8a6428', 1.1);
        poly(ctx, [[15.5, -2.6], [39, -1.2], [42, 0], [39, 1.2], [15.5, 2.6]], '#eef3fa', '#7a869c', 1.3);
        line(ctx, 17, -0.7, 39, -0.5, '#ffffff', 1);
        line(ctx, 17, 1.2, 37, 1, '#aab4c4', 1);
        if (swing > 0.2) {
          ctx.globalAlpha = swing * 0.55;
          ctx.strokeStyle = '#fff3b0'; ctx.lineWidth = 4.2; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(8, 0, 36, -0.75, 0.45); ctx.stroke();
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.arc(8, 0, 36, -0.6, 0.3); ctx.stroke();
          ctx.globalAlpha = 1;
        }
        ctx.restore();
      }

      function drawArcher(atk, walk, t) {
        var sw = Math.sin(walk * 7.5) * 3.2;
        var pull = atk > 0 ? Math.sin(atk * Math.PI) : 0;
        // 망토
        var fl = Math.sin(t * 3 + walk * 2) * 2.2;
        poly(ctx, [[-6, -39], [-16 - fl, -32], [-19 - fl * 0.5, -18], [-10, -20], [-5, -24]], '#3f6a35', '#233d1e', 1.5);
        poly(ctx, [[-6, -39], [-12 - fl * 0.6, -30], [-10, -21], [-5, -26]], '#5d8a4a');
        // 다리
        line(ctx, -2.5, -22, -2.5 + sw, -3, '#5c4428', 4.2);
        ell(ctx, -2.5 + sw * 0.9, -2, 4.4, 2.4, '#6e5232', '#33220f', 1.1);
        line(ctx, 3, -22, 3 - sw, -3, '#6e5232', 4.2);
        ell(ctx, 3 - sw * 0.9, -2, 4.4, 2.4, '#7a5c3a', '#33220f', 1.1);
        // 몸통 (튜닉 + 가죽 흉갑)
        poly(ctx, [[-7.5, -39], [7, -40], [8.5, -29], [5, -21], [-6.5, -21], [-8.5, -29]], '#6d8f52', '#2f4a26', 1.5);
        poly(ctx, [[-7.5, -37], [7, -38], [8, -30], [-8, -29]], '#8a6a3c', '#4a3218', 1.2);
        line(ctx, -7, -34, 7, -35, '#c8b06a', 1.4);
        // 화살통 (등 뒤, 깃털)
        ctx.save();
        ctx.translate(-9, -34);
        ctx.rotate(0.35);
        rr(ctx, -2.5, -8, 5, 16, 2, '#7a5228', '#3f2812', 1.2);
        for (var q = 0; q < 3; q++) {
          line(ctx, -1.4 + q * 1.6, -8, -2.5 + q * 1.6, -15, '#c8b06a', 1.2);
          poly(ctx, [[-2.5 + q * 1.6, -15], [-4.4 + q * 1.6, -18], [-1.6 + q * 1.6, -16], [0.4 + q * 1.6, -18.5]], '#e8dcc0', '#8a7a5a', 0.8);
        }
        ctx.restore();
        // 머리 + 후드
        cir(ctx, 2.5, -45, 5.6, '#e0b48b', '#7a5230', 1.3);
        poly(ctx, [[-5.5, -45], [-3.5, -53], [4, -55], [10, -50], [9.5, -46], [7.5, -51.5], [1, -51], [-2.5, -46]], '#3f6a35', '#233d1e', 1.4);
        poly(ctx, [[3, -51], [11, -49.5], [8.5, -47], [3, -48.5]], '#2f5228');
        cir(ctx, 5.4, -46.8, 1.1, '#1c120a');
        // 후드 깃털
        var fw = Math.sin(t * 4) * 1.4;
        poly(ctx, [[-2, -52], [-7 - fw, -61], [-2.5, -54]], '#e8dcc0', '#8a7a5a', 1);
        // 장궁 (앞손)
        ctx.save();
        ctx.translate(10, -34);
        ctx.rotate(-0.06 + pull * 0.06);
        ctx.strokeStyle = '#5c3a1a'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0, 0, 21, -1.2, 1.2); ctx.stroke();
        ctx.strokeStyle = '#a06c38'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(0, 0, 21, -1.15, 1.15); ctx.stroke();
        cir(ctx, 21 * Math.cos(-1.2), 21 * Math.sin(-1.2), 1.8, '#ffd84a');
        cir(ctx, 21 * Math.cos(1.2), 21 * Math.sin(1.2), 1.8, '#ffd84a');
        var bx = 21 * Math.cos(1.2);
        var by = 21 * Math.sin(1.2);
        ctx.strokeStyle = '#efe7d2'; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.moveTo(bx, -by); ctx.lineTo(bx - pull * 13 - 2, 0); ctx.lineTo(bx, by); ctx.stroke();
        if (pull > 0.08) {
          ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.moveTo(bx - pull * 13, 0); ctx.lineTo(25, 0); ctx.stroke();
          poly(ctx, [[25, 0], [30, -2.4], [30, 2.4]], '#dfe6f2', '#7a869c', 0.8);
          poly(ctx, [[bx - pull * 13, 0], [bx - pull * 13 - 5, -2.4], [bx - pull * 13 - 4, 0], [bx - pull * 13 - 5, 2.4]], '#e8dcc0');
          ctx.globalAlpha = pull * 0.7;
          cir(ctx, 29, 0, 3.2, 'rgba(255,216,74,.6)');
          ctx.globalAlpha = 1;
        }
        // 앞팔
        poly(ctx, [[-1, -1.6], [8, -1.4], [8.6, 1.8], [-0.6, 2]], '#6d8f52', '#2f4a26', 1.2);
        // 뒷손 (시위 당김)
        poly(ctx, [[-6, 2.5], [bx - pull * 13, -0.6], [bx - pull * 13 + 0.6, 2.4], [-5, 5]], '#5d8048', '#2f4a26', 1.2);
        ctx.restore();
      }

      function drawKnight(atk, walk, t) {
        var sw = Math.sin(walk * 7.5) * 3.6;
        var thrust = atk > 0 ? Math.sin(atk * Math.PI) : 0;
        var fl = Math.sin(t * 3.2 + walk * 2) * 2;
        // 꼬리
        ctx.strokeStyle = '#3a2612'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-30, -40); ctx.quadraticCurveTo(-44, -36 + fl, -46, -22 + fl); ctx.stroke();
        ctx.strokeStyle = '#6b4a2d'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(-30, -40); ctx.quadraticCurveTo(-44, -36 + fl, -46, -22 + fl); ctx.stroke();
        // 말 다리 4개
        var legs2 = [[-20, 1], [-8, -1], [14, -1], [25, 1]];
        for (var l = 0; l < legs2.length; l++) {
          var lx = legs2[l][0], ll = legs2[l][1];
          line(ctx, lx, -24, lx + sw * ll * 0.9, -4, '#4a3320', 5.2);
          rr(ctx, lx + sw * ll * 0.9 - 2.4, -4.5, 5.2, 4.5, 1.4, '#2f2114', '#1c120a', 1);
        }
        // 말 몸통
        ell(ctx, -2, -32, 30, 14.5, '#6b4a2d');
        ell(ctx, -2, -35, 27, 9, '#7a5734');
        // 말 목 + 머리 (공격 시 앞으로 숙임)
        ctx.save();
        ctx.translate(28, -40);
        ctx.rotate(-0.12 + thrust * 0.12);
        poly(ctx, [[-6, 2], [4, -14], [14, -10], [6, 6]], '#6b4a2d', '#3a2612', 1.4);
        poly(ctx, [[4, -17], [22, -16], [28, -7], [20, -3], [4, -7]], '#7a5734', '#3a2612', 1.5);
        poly(ctx, [[6, -18], [22, -17], [28, -8], [22, -5], [12, -8]], '#aeb8c8', '#4a5468', 1.4);
        line(ctx, 14, -16, 24, -12, '#e8eef8', 1.2);
        cir(ctx, 20, -9, 1.5, '#1c120a');
        poly(ctx, [[12, -18], [8 - fl * 0.4, -26], [16, -19]], '#c8324a', '#6e1424', 1.1);
        ctx.restore();
        // 기사 안장 천
        rr(ctx, -16, -50, 26, 12, 3, '#2b4fc8', '#16265e', 1.5);
        line(ctx, -16, -44.5, 10, -44.5, '#ffd84a', 1.4);
        poly(ctx, [[-4, -41], [-1, -47], [2, -41], [5, -46], [8, -41]], '#ffd84a');
        ell(ctx, -2, -42, 18, 5, '#2b4fc8');
        // 기사 몸통 (판금 갑옷)
        poly(ctx, [[-8, -64], [8, -65], [10, -50], [5, -44], [-7, -44], [-9, -52]], '#b9c4d6', '#4a5468', 1.6);
        line(ctx, -6, -60, 7, -61, '#eef3fa', 1.4);
        line(ctx, 0, -63, 0, -46, '#7a869c', 1.2);
        // 기사 망토
        poly(ctx, [[-7, -64], [-16 - fl, -56], [-22 - fl, -36], [-10, -40], [-6, -48]], '#c8324a', '#6e1424', 1.5);
        poly(ctx, [[-7, -64], [-12 - fl * 0.5, -52], [-14 - fl * 0.5, -38], [-8, -44]], '#e2495f');
        // 어깨 갑옷
        cir(ctx, -3, -64, 4.4, '#d3dbe6', '#4a5468', 1.3);
        cir(ctx, 7, -63, 4.2, '#c3ccd9', '#4a5468', 1.3);
        // 투구 (그레이트 헬름)
        rr(ctx, -2, -76, 14, 12, 4, '#d3dbe6', '#4a5468', 1.5);
        line(ctx, 1, -71, 10, -71, '#2a3244', 1.8);
        line(ctx, 5.5, -76, 5.5, -71, '#7a869c', 1);
        cir(ctx, 8, -70.5, 0.8, '#7df3ff');
        // 투구 깃털(붉은 관)
        poly(ctx, [[-1, -77], [5 + fl * 0.4, -87], [13 + fl * 0.5, -82], [14, -75], [7, -79], [0, -75]], '#c8324a', '#6e1424', 1.4);
        line(ctx, 3, -79, 9, -83, '#ff7a8a', 1.2);
        // 방패
        poly(ctx, [[-12, -60], [-3, -62], [2, -58], [1, -44], [-7, -40], [-13, -46]], '#2b4fc8', '#16265e', 1.6);
        poly(ctx, [[-7, -58], [-3.5, -52], [-7, -46], [-10.5, -52]], '#ffd84a');
        // 창 + 페넌트
        ctx.save();
        ctx.translate(4, -58);
        ctx.rotate(-0.16 - thrust * 0.3);
        line(ctx, -24, 0, 44, -3, '#6b4a2d', 3.2);
        poly(ctx, [[44, -3], [56, -6.5], [57, -2.5], [46, 0.5]], '#e8eef8', '#6d7a8c', 1.3);
        line(ctx, 46, -3.5, 55, -5, '#ffffff', 1);
        var pf = Math.sin(t * 5 + walk * 2) * 1.8;
        poly(ctx, [[36, -3], [20, -12 - pf], [14, -6 - pf], [26, -2]], '#c8324a', '#6e1424', 1.1);
        poly(ctx, [[36, -3], [24, -9 - pf * 0.6], [20, -5 - pf * 0.6], [30, -1.5]], '#ffd84a');
        ctx.restore();
        // 기사 팔
        poly(ctx, [[6, -58], [14, -56], [14, -52], [6, -53]], '#b9c4d6', '#4a5468', 1.2);
      }

      /* ── ERA 2 · 근대 화약 시대 ─────────────── */

      function drawMusket(atk, walk, t) {
        var sw = Math.sin(walk * 7.5) * 3.4;
        var kick = atk > 0 ? Math.sin(atk * Math.PI) : 0;
        // 배낭(등 뒤)
        rr(ctx, -12, -36, 8, 15, 2.5, '#b08a5a', '#5c4428', 1.3);
        rr(ctx, -12.5, -38, 9, 4, 2, '#8a8a8a', '#4a4a4a', 1);
        // 다리
        line(ctx, -2.5, -26, -2.5 + sw * 0.6, -18, '#2f3a66', 4.4);
        line(ctx, 3, -26, 3 - sw * 0.6, -18, '#37437a', 4.4);
        line(ctx, -2.5 + sw * 0.6, -18, -2.5 + sw, -8, '#e8e4d8', 4.4);
        line(ctx, 3 - sw * 0.6, -18, 3 - sw, -8, '#efebe0', 4.4);
        ell(ctx, -2.5 + sw * 0.9, -2, 4.6, 2.4, '#2a2a30', '#111', 1);
        ell(ctx, 3 - sw * 0.9, -2, 4.6, 2.4, '#2a2a30', '#111', 1);
        // 붉은 군복 상의
        poly(ctx, [[-8, -42], [7, -43], [9, -30], [6, -23], [-7, -23], [-9, -31]], '#c8324a', '#6e1424', 1.5);
        // 흰 십자 멜빵 + 금단추
        line(ctx, -6, -42, 6, -25, '#f4f0e6', 2.4);
        line(ctx, 6, -42, -6, -25, '#f4f0e6', 2.2);
        cir(ctx, 0, -34, 1.3, '#ffd84a'); cir(ctx, 0, -30, 1.3, '#ffd84a'); cir(ctx, 0, -26, 1.3, '#ffd84a');
        // 어깨 견장
        rr(ctx, -8, -44, 7, 3.2, 1.4, '#ffd84a', '#a37a12', 0.8);
        // 허리띠
        rr(ctx, -8, -26, 16, 3, 1.2, '#f4f0e6', '#8a8474', 1);
        // 머리
        cir(ctx, 2.5, -49, 5.6, '#e8b98a', '#7a5230', 1.3);
        line(ctx, 4.5, -49.6, 7, -49.6, '#1c120a', 1.6);
        poly(ctx, [[4, -45.5], [8, -45], [7.4, -43.2], [4, -44.2]], '#4a3320');
        // 셰이코 모자
        rr(ctx, -4, -53.5, 13, 3, 1.2, '#1e2340', '#0e1228', 1);
        poly(ctx, [[-3.5, -53.5], [-3.2, -64], [8.6, -64], [8.8, -53.5]], '#26305e', '#0e1228', 1.3);
        rr(ctx, -2.4, -59, 6, 5, 1.2, '#ffd84a', '#a37a12', 0.8);
        line(ctx, -3.5, -53.8, 8.8, -53.8, '#c8324a', 1.2);
        var pw = Math.sin(t * 4 + walk) * 1.2;
        poly(ctx, [[2, -64], [3 + pw, -72], [6 + pw, -67], [7, -63.5]], '#c8324a', '#6e1424', 1);
        // 머스킷 총
        ctx.save();
        ctx.translate(5, -35);
        ctx.rotate(-0.08 - kick * 0.16 + (atk > 0 ? 0 : 0.12));
        poly(ctx, [[-8, 1], [2, -2.4], [4, 0], [-6, 4]], '#6b4422', '#3a2410', 1.2);
        rr(ctx, 0, -2.8, 32, 4, 1.4, '#8a5a2b', '#3a2410', 1.2);
        rr(ctx, 26, -3.4, 20, 2.6, 1, '#c3ccd9', '#4a5468', 0.9);
        poly(ctx, [[45, -3], [57, -1.6], [45, -0.2]], '#e8eef8', '#6d7a8c', 0.9);
        line(ctx, 10, 1.4, 12, 4.4, '#c3ccd9', 1.4);
        if (kick > 0.55) {
          ctx.globalAlpha = (kick - 0.55) * 2.1;
          star(ctx, 50, -2.2, 5, 9, 3.2, 0.4, '#ffb347');
          star(ctx, 50, -2.2, 5, 5.4, 2, 0.4, '#fff6c8');
          cir(ctx, 56, -2.2, 2.4, '#fff');
          ctx.globalAlpha = 1;
        }
        ctx.restore();
        // 팔
        poly(ctx, [[3, -38], [11, -37], [12, -34], [4, -34.5]], '#c8324a', '#6e1424', 1.2);
        cir(ctx, 13, -36.5, 2.1, '#e8b98a', '#7a5230', 1);
      }

      function drawGrenadier(atk, walk, t) {
        var sw = Math.sin(walk * 7.5) * 3.4;
        var swing = atk > 0 ? Math.sin(atk * Math.PI) : 0;
        // 배낭
        rr(ctx, -12, -36, 8, 14, 2.5, '#b08a5a', '#5c4428', 1.2);
        // 다리
        line(ctx, -2.5, -26, -2.5 + sw * 0.6, -18, '#26305e', 4.4);
        line(ctx, 3, -26, 3 - sw * 0.6, -18, '#2f3a70', 4.4);
        line(ctx, -2.5 + sw * 0.6, -18, -2.5 + sw, -8, '#e8e4d8', 4.4);
        line(ctx, 3 - sw * 0.6, -18, 3 - sw, -8, '#efebe0', 4.4);
        ell(ctx, -2.5 + sw * 0.9, -2, 4.6, 2.4, '#2a2a30', '#111', 1);
        ell(ctx, 3 - sw * 0.9, -2, 4.6, 2.4, '#2a2a30', '#111', 1);
        // 군복
        poly(ctx, [[-8, -42], [7, -43], [9, -30], [6, -23], [-7, -23], [-9, -31]], '#2b4fc8', '#16265e', 1.5);
        line(ctx, -6, -41, 5, -25, '#f4f0e6', 2.2);
        line(ctx, 6, -41, -4, -25, '#f4f0e6', 2);
        for (var b = 0; b < 3; b++) cir(ctx, 0.4, -35 + b * 3.6, 1.2, '#ffd84a');
        // 금 견장
        rr(ctx, -8.5, -44, 8, 3.4, 1.5, '#ffd84a', '#a37a12', 0.8);
        for (var ep = 0; ep < 4; ep++) line(ctx, -7 + ep * 2, -44, -7 + ep * 2, -40.6, '#a37a12', 0.8);
        // 허리띠
        rr(ctx, -8, -26, 16, 3, 1.2, '#f4f0e6', '#8a8474', 1);
        cir(ctx, 0.5, -24.5, 1.8, '#ffd84a', '#a37a12', 0.8);
        // 머리 + 콧수염
        cir(ctx, 2.5, -49, 5.6, '#e8b98a', '#7a5230', 1.3);
        line(ctx, 4.8, -50, 7, -50, '#1c120a', 1.6);
        poly(ctx, [[2.4, -46.4], [6, -45], [9, -46.8], [6.4, -44.4], [3.4, -44.8]], '#3a2612');
        // 곰가죽 모자 + 황동 판 + 붉은 띠 + 술
        poly(ctx, [[-4, -53], [-4.6, -66], [0, -69], [9.6, -69], [11, -66], [9.8, -53]], '#2a2622', '#111', 1.5);
        ctx.strokeStyle = '#4a433a'; ctx.lineWidth = 1.1;
        for (var f = 0; f < 5; f++) { ctx.beginPath(); ctx.moveTo(-2.4 + f * 2.4, -67); ctx.lineTo(-2 + f * 2.4, -55); ctx.stroke(); }
        rr(ctx, 0, -61.5, 5.8, 5.4, 1.2, '#ffd84a', '#a37a12', 0.9);
        line(ctx, -4.4, -55, 10.4, -55, '#c8324a', 1.4);
        var pw = Math.sin(t * 5 + walk) * 1.6;
        poly(ctx, [[5, -69], [7 + pw, -75], [10 + pw, -71], [9.4, -68]], '#c8324a', '#6e1424', 1.1);
        // 수류탄 던지는 팔
        ctx.save();
        ctx.translate(5, -39);
        ctx.rotate(-0.5 - swing * 2.6);
        poly(ctx, [[-1, -2.4], [9, -2.6], [9.6, 2], [0, 2.4]], '#c8324a', '#6e1424', 1.2);
        cir(ctx, 11, 0, 2.4, '#e8b98a', '#7a5230', 1);
        cir(ctx, 15.5, -1.5, 5.4, '#2f3a2c', '#141c12', 1.4);
        cir(ctx, 13.8, -3.2, 1.4, '#5a6b4a');
        rr(ctx, 13, -8, 5, 2.6, 1, '#c8a44a', '#7a5a12', 0.8);
        line(ctx, 16.5, -8, 18.5, -11, '#8a7a5a', 1.4);
        var fz = 0.7 + Math.sin(t * 18) * 0.3;
        star(ctx, 19, -12, 4, 3.4 * fz, 1.4 * fz, t * 3, '#ffb347');
        cir(ctx, 19, -12, 1.3, '#fff6c8');
        if (swing > 0.4) {
          ctx.globalAlpha = swing * 0.5;
          ctx.strokeStyle = '#ffcf7a'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(8, 0, 16, -1.3, 0.2); ctx.stroke();
          ctx.globalAlpha = 1;
        }
        ctx.restore();
      }

      function drawCannonUnit(atk, walk, t) {
        var recoil = atk > 0 ? Math.sin(atk * Math.PI) : 0;
        // 포차 (나무 꼬리)
        poly(ctx, [[-30, -18], [-52, -3], [-48, 0], [-26, -12]], '#6b4422', '#3a2410', 1.5);
        // 포신 (청동) — 반동
        ctx.save();
        ctx.translate(-recoil * 4, 0);
        ctx.rotate(-0.12 - recoil * 0.14);
        poly(ctx, [[-6, -36], [36, -32], [37, -24], [-6, -27]], '#b07a3a', '#5a3a12', 1.6);
        rr(ctx, 6, -36.5, 4, 10.5, 1.2, '#8a5a22', '#5a3a12', 1);
        rr(ctx, 22, -34.5, 3.4, 10, 1.2, '#8a5a22', '#5a3a12', 1);
        poly(ctx, [[34, -33.5], [44, -36], [44, -21], [34, -24]], '#c98a45', '#5a3a12', 1.6);
        ell(ctx, 44, -28.5, 2.4, 7.4, '#3a2612');
        line(ctx, -2, -34, 34, -30.4, '#e8b06a', 1.4);
        if (recoil > 0.5) {
          ctx.globalAlpha = (recoil - 0.5) * 2;
          star(ctx, 52, -28.5, 6, 14, 5, 0.2, '#ffb347');
          star(ctx, 52, -28.5, 6, 8.5, 2.8, 0.2, '#fff3c0');
          cir(ctx, 60, -28.5, 3.4, '#ffffff');
          ctx.globalAlpha = 1;
        }
        ctx.restore();
        // 포방패
        poly(ctx, [[-10, -36], [6, -40], [10, -18], [-12, -14]], '#7a7f8c', '#33373f', 1.6);
        line(ctx, -6, -32, 4, -34, '#aab0bc', 1.2);
        cir(ctx, -2, -24, 2.2, '#33373f');
        // 차바퀴 2개
        for (var wi = 0; wi < 2; wi++) {
          var wx = -14 + wi * 26;
          cir(ctx, wx, -12, 12.5, '#8a5a2c', '#3a2410', 1.8);
          cir(ctx, wx, -12, 10, '#b07a3a');
          cir(ctx, wx, -12, 3.4, '#ffd84a', '#8a6428', 1.2);
          ctx.strokeStyle = '#5a3a12'; ctx.lineWidth = 1.4;
          for (var sp = 0; sp < 6; sp++) {
            var an = sp * Math.PI / 3 + 0.3;
            ctx.beginPath(); ctx.moveTo(wx + Math.cos(an) * 3.4, -12 + Math.sin(an) * 3.4);
            ctx.lineTo(wx + Math.cos(an) * 10, -12 + Math.sin(an) * 10); ctx.stroke();
          }
          cir(ctx, wx, -12, 11.4, null, '#aab0bc', 1.2);
        }
        // 포탄 더미
        cir(ctx, -24, -4, 3.4, '#2f343c', '#15181c', 1.1);
        cir(ctx, -18, -3, 3.4, '#2f343c', '#15181c', 1.1);
        cir(ctx, -21, -9, 3.4, '#3a4048', '#15181c', 1.1);
        // 포수 (셰이코 모자)
        rr(ctx, -30, -40, 11, 20, 3, '#2b4fc8', '#16265e', 1.3);
        line(ctx, -30, -35, -19, -37, '#f4f0e6', 1.8);
        cir(ctx, -24, -45, 5, '#e8b98a', '#7a5230', 1.2);
        rr(ctx, -29.4, -49, 11.4, 2.6, 1, '#1e2340', '#0e1228', 1);
        poly(ctx, [[-28.6, -49], [-28.2, -58], [-19, -58], [-18.6, -49]], '#26305e', '#0e1228', 1.2);
        rr(ctx, -26.4, -54, 5, 4, 1, '#ffd84a', '#a37a12', 0.7);
        poly(ctx, [[-26, -58], [-24.6, -63], [-22.4, -58]], '#c8324a');
        // 램로드
        line(ctx, -18, -34, 6, -44, '#8a6a3c', 1.8);
      }

      /* ── ERA 3 · 현대 밀리터리 시대 ─────────── */

      function drawRifle(atk, walk, t) {
        var sw = Math.sin(walk * 7.5) * 3.6;
        var kick = atk > 0 ? Math.sin(atk * Math.PI) : 0;
        // 배낭/무전기
        rr(ctx, -11, -39, 8, 15, 2.5, '#4a5540', '#262e20', 1.3);
        line(ctx, -9, -39, -9, -47, '#2e3230', 1.4);
        // 다리 (전투복 + 무릎 패드 + 부츠)
        line(ctx, -3, -24, -3 + sw, -9, '#5d6b4a', 4.6);
        line(ctx, 3, -24, 3 - sw, -9, '#66754f', 4.6);
        ell(ctx, -3 + sw, -10.5, 3.4, 3, '#3a4234', '#1c2118', 1.1);
        ell(ctx, 3 - sw, -10.5, 3.4, 3, '#3a4234', '#1c2118', 1.1);
        rr(ctx, -6 + sw, -5.5, 6.4, 5.5, 1.8, '#3a3428', '#1a1710', 1.2);
        rr(ctx, 0.2 - sw, -5.5, 6.4, 5.5, 1.8, '#403a2c', '#1a1710', 1.2);
        // 전술 방탄복
        poly(ctx, [[-8.5, -43], [8, -44], [9.5, -31], [6.5, -23], [-7.5, -23], [-9.5, -32]], '#4a5a3c', '#232d1c', 1.5);
        rr(ctx, -5.5, -39, 12, 9, 2, '#5f7150', '#2a3522', 1.2);
        for (var pch = 0; pch < 3; pch++) rr(ctx, -2 + pch * 3.8, -29.5, 3.2, 5, 1, '#3c4832', '#1c2416', 0.9);
        line(ctx, -8, -34, -8, -25, '#2e3826', 2);
        line(ctx, -3, -41, 3, -41, '#8a9a70', 1.2);
        // 발라클라바 + 눈
        cir(ctx, 2.5, -49.5, 5.4, '#3a4034', '#1c2118', 1.3);
        rr(ctx, 0, -51.5, 8.5, 3.2, 1.4, '#d9a67a', '#6b4522', 1);
        cir(ctx, 4, -49.9, 1.1, '#141a10'); cir(ctx, 7.2, -49.9, 1.1, '#141a10');
        // 전술 헬멧 + NVG 마운트 + 헤드셋
        ctx.beginPath(); ctx.arc(2.5, -51, 7.6, Math.PI, Math.PI * 2); ctx.fillStyle = '#4a5a3a'; ctx.fill();
        ctx.strokeStyle = '#232d1c'; ctx.lineWidth = 1.5; ctx.stroke();
        rr(ctx, -5.4, -52, 15.8, 3.4, 1.4, '#3a4830', '#1c2416', 1.2);
        rr(ctx, 5.5, -57.5, 4.2, 4.2, 1.2, '#2a3026', '#10140e', 1);
        cir(ctx, 9.6, -55.4, 1.8, '#7df3ff', '#1c3a40', 0.8);
        cir(ctx, -2.6, -49.4, 2.6, '#2e3628', '#141a10', 1);
        line(ctx, -1, -48.5, 1.4, -47, '#2e3628', 1.4);
        // 소매
        poly(ctx, [[2, -39], [11, -36.5], [11.6, -32.6], [3, -34]], '#5d6b4a', '#232d1c', 1.2);
        // 돌격소총
        ctx.save();
        ctx.translate(4, -36.5);
        ctx.rotate(-0.05 - kick * 0.12);
        poly(ctx, [[-9, 1.2], [-2, -2.4], [0, 0.6], [-7, 4.4]], '#2e3230', '#141614', 1.1);
        rr(ctx, -1, -3.4, 19, 6, 1.5, '#3a403c', '#161a18', 1.2);
        poly(ctx, [[7, 2.4], [12, 2.4], [10.4, 9.6], [5.6, 8.4]], '#2a2e2c', '#111', 1);
        poly(ctx, [[1.4, 2.4], [4.6, 2.4], [3.4, 7.4], [1, 7]], '#2e3230', '#111', 1);
        rr(ctx, 18, -3, 16, 4.4, 1.4, '#4a5048', '#1c211c', 1.1);
        rr(ctx, 33, -2.2, 12, 2.2, 0.9, '#2a2e2c', '#111', 0.9);
        rr(ctx, 42, -3.6, 4.4, 4.4, 1.2, '#1e2220', '#0c0e0c', 0.9);
        rr(ctx, 6, -7.4, 10, 4, 1.2, '#23262a', '#0c0e0e', 1);
        cir(ctx, 16.4, -5.4, 1.5, '#7df3ff', '#1c3a40', 0.7);
        rr(ctx, 24, 1.4, 3.2, 4.4, 1, '#2a2e2c', '#111', 0.9);
        if (kick > 0.5) {
          ctx.globalAlpha = (kick - 0.5) * 2;
          star(ctx, 49, -1.2, 5, 10, 3.6, 0.35, '#ffd76a');
          star(ctx, 49, -1.2, 5, 6, 2.2, 0.35, '#fff9d6');
          cir(ctx, 54, -1.2, 2.2, '#fff');
          ctx.globalAlpha = 1;
        }
        ctx.restore();
        // 앞손
        cir(ctx, 28.5, -33.6, 2.3, '#3a4034', '#1c2118', 1);
      }

      function drawBazooka(atk, walk, t) {
        var sw = Math.sin(walk * 7.5) * 3.4;
        var kick = atk > 0 ? Math.sin(atk * Math.PI) : 0;
        // 예비 로켓 배낭
        rr(ctx, -13, -40, 7, 16, 2.5, '#4a5540', '#262e20', 1.3);
        poly(ctx, [[-12, -40], [-9.5, -46], [-7, -40]], '#ff9a3d', '#8a4a12', 1);
        // 다리
        line(ctx, -3, -24, -3 + sw, -9, '#5d6b4a', 4.6);
        line(ctx, 3, -24, 3 - sw, -9, '#66754f', 4.6);
        rr(ctx, -6 + sw, -5.5, 6.4, 5.5, 1.8, '#3a3428', '#1a1710', 1.2);
        rr(ctx, 0.2 - sw, -5.5, 6.4, 5.5, 1.8, '#403a2c', '#1a1710', 1.2);
        ell(ctx, 3 - sw * 0.6, -10.5, 3.4, 3, '#3a4234', '#1c2118', 1.1);
        // 중장갑 방탄복
        poly(ctx, [[-8.5, -43], [8, -44], [9.5, -31], [6.5, -23], [-7.5, -23], [-9.5, -32]], '#4a5a3c', '#232d1c', 1.5);
        rr(ctx, -6, -40, 12, 10, 2, '#5f7150', '#2a3522', 1.2);
        line(ctx, -8, -35, 8, -36, '#2e3826', 2);
        // 얼굴 + 고글
        cir(ctx, 2.5, -49.5, 5.4, '#3a4034', '#1c2118', 1.3);
        rr(ctx, -1, -52.4, 10.4, 4.6, 2, '#2a3026', '#10140e', 1);
        rr(ctx, 0.4, -51.4, 7.4, 2.6, 1.2, '#ffd76a', '#8a6a12', 0.8);
        line(ctx, 2.4, -51, 5, -49.4, '#fff6c8', 1);
        // 전술 헬멧 + 위장 천
        ctx.beginPath(); ctx.arc(2.5, -51, 7.6, Math.PI, Math.PI * 2); ctx.fillStyle = '#4a5a3a'; ctx.fill();
        ctx.strokeStyle = '#232d1c'; ctx.lineWidth = 1.5; ctx.stroke();
        rr(ctx, -5.4, -52, 15.8, 3.4, 1.4, '#3a4830', '#1c2416', 1.2);
        poly(ctx, [[-3, -56], [0, -60], [5, -58], [8, -61], [8.4, -55]], '#5d6b4a', '#2a3522', 1);
        // RPG 발사관
        ctx.save();
        ctx.translate(0, -44);
        ctx.rotate(-0.14 - kick * 0.1);
        ctx.translate(-kick * 3, 0);
        poly(ctx, [[-16, -4], [-8, -5.6], [-8, 5.6], [-16, 4]], '#3a4034', '#161a14', 1.3);
        rr(ctx, -8, -5.4, 42, 10.8, 4.4, '#55684a', '#222c1c', 1.5);
        rr(ctx, 2, -6.6, 9, 13.2, 2.5, '#7a5228', '#3a2410', 1.1);
        rr(ctx, 22, -6.4, 5, 12.8, 2, '#3a4034', '#161a14', 1.1);
        line(ctx, 15, -6, 15, -11, '#2e3230', 1.8);
        rr(ctx, 8, -9.5, 8, 2.6, 1, '#23262a', '#0c0e0e', 0.8);
        rr(ctx, 34, -5, 7, 10, 2, '#4a5540', '#222c1c', 1.2);
        poly(ctx, [[40, -4.6], [52, 0], [40, 4.6]], '#d97a2a', '#7a3c10', 1.3);
        cir(ctx, 44, 0, 1.3, '#ffd84a');
        if (kick > 0.45) {
          ctx.globalAlpha = (kick - 0.45) * 1.7;
          poly(ctx, [[-16, -4], [-32, -8], [-24, 0], [-32, 8], [-16, 4]], '#ffb347');
          poly(ctx, [[-16, -2], [-26, 0], [-16, 2]], '#fff6c8');
          star(ctx, 54, 0, 5, 11, 4, 0.3, '#ffb347');
          star(ctx, 54, 0, 5, 6, 2.4, 0.3, '#fff6c8');
          cir(ctx, -22 - kick * 6, -3, 5 + kick * 3, 'rgba(230,230,235,.5)');
          ctx.globalAlpha = 1;
        }
        ctx.restore();
        // 팔
        poly(ctx, [[1, -41], [10, -42], [11, -38.4], [2, -37.6]], '#5d6b4a', '#232d1c', 1.2);
        cir(ctx, 9.5, -40.4, 2.3, '#3a4034', '#1c2118', 1);
      }

      function drawTank(atk, walk, t) {
        var recoil = atk > 0 ? Math.sin(atk * Math.PI) : 0;
        // 배기 연기
        ctx.globalAlpha = 0.32;
        for (var sm = 0; sm < 3; sm++) {
          var sk = (t * 0.7 + sm * 0.33) % 1;
          cir(ctx, -40 - sk * 12, -30 - sk * 10, 3 + sk * 4, 'rgba(200,200,205,.5)');
        }
        ctx.globalAlpha = 1;
        // 캐터필러 (트랙)
        rr(ctx, -38, -17, 74, 17, 8, '#2c3326', '#12160f', 2);
        rr(ctx, -35, -14, 68, 8, 4, '#3f4936');
        // 바퀴
        for (var w = 0; w < 6; w++) {
          var wx = -31 + w * 11.4;
          cir(ctx, wx, -7.5, 5, '#566048', '#1c2218', 1.3);
          cir(ctx, wx, -7.5, 2, '#8a9474', '#2c3326', 0.9);
          line(ctx, wx - 3, -7.5, wx + 3, -7.5, '#2c3326', 1.2);
        }
        cir(ctx, -34, -13, 2.6, '#566048', '#1c2218', 1); cir(ctx, 32, -13, 2.6, '#566048', '#1c2218', 1);
        // 차체
        poly(ctx, [[-38, -18], [-30, -31], [30, -31], [40, -18]], '#5d6b4a', '#222b1a', 1.8);
        poly(ctx, [[-34, -18], [-27, -27], [28, -27], [35, -18]], '#6b7a56');
        // 반응장갑 블록
        for (var ra = 0; ra < 5; ra++) rr(ctx, -26 + ra * 11, -26, 8.4, 5.4, 1.2, '#4a5540', '#1c2416', 0.9);
        cir(ctx, 34, -22, 2.6, '#fff3c0', '#6b6a4a', 1); cir(ctx, -32, -22, 2.4, '#ffb3a0', '#6b3a34', 1);
        poly(ctx, [[30, -31], [40, -18], [33, -18], [26, -31]], '#4f5c40', '#222b1a', 1.2);
        // 포탑
        poly(ctx, [[-17, -31], [-11, -46], [14, -46], [22, -31]], '#6b7a56', '#222b1a', 1.8);
        poly(ctx, [[-11, -46], [14, -46], [17, -40], [-14, -40]], '#7a8a62');
        rr(ctx, -8, -45, 9, 5, 1, '#55634a', '#1c2416', 0.8); rr(ctx, 4, -45, 9, 5, 1, '#55634a', '#1c2416', 0.8);
        // 큐폴라 + 기관총
        rr(ctx, -8, -51, 12, 6, 2.4, '#56634a', '#1c2416', 1.2);
        line(ctx, -2, -51, -2, -56, '#2e3230', 1.8);
        line(ctx, -2, -55, 8, -56, '#2e3230', 1.8);
        cir(ctx, 7, -53.4, 1.4, '#3a4034');
        // 안테나
        line(ctx, -13, -46, -17, -63, '#2e3230', 1);
        // 연막탄 발사기
        for (var sg = 0; sg < 3; sg++) rr(ctx, 14 + sg * 4, -43, 2.8, 5, 1, '#3a4034', '#141a10', 0.7);
        // 주포
        ctx.save();
        ctx.translate(16 - recoil * 4.5, -39);
        ctx.rotate(-0.04 - recoil * 0.04);
        rr(ctx, 0, -2.8, 34, 5.6, 1.8, '#4a5540', '#1e2618', 1.3);
        rr(ctx, 8, -3.6, 14, 7.2, 1.8, '#5d6b4a', '#1e2618', 1);
        rr(ctx, 30, -3.8, 9, 7.6, 1.8, '#3a4332', '#141a10', 1.1);
        line(ctx, 31.5, -2, 31.5, 2, '#141a10', 1.2); line(ctx, 35, -2, 35, 2, '#141a10', 1.2);
        if (recoil > 0.45) {
          ctx.globalAlpha = (recoil - 0.45) * 1.8;
          star(ctx, 46, 0, 6, 16, 5.6, 0.2, '#ffb347');
          star(ctx, 46, 0, 6, 10, 3.2, 0.2, '#fff6c8');
          cir(ctx, 54, 0, 3.6, '#fff');
          cir(ctx, 52, -4, 5 + recoil * 3, 'rgba(230,230,235,.45)');
          ctx.globalAlpha = 1;
        }
        ctx.restore();
        // 포탑 해치
        rr(ctx, 8, -49, 9, 3.4, 1.4, '#55634a', '#1c2416', 1);
      }

      /* ── ERA 4 · 미래 사이버 시대 ─────────────── */

      function drawLaser(atk, walk, t) {
        var sw = Math.sin(walk * 7.5) * 3.6;
        var kick = atk > 0 ? Math.sin(atk * Math.PI) : 0;
        var pulse = 0.7 + Math.sin(t * 6) * 0.3;
        // 추진 배낭
        rr(ctx, -12, -42, 7.5, 15, 2.5, '#3a3f78', '#1b1e48', 1.3);
        ctx.globalAlpha = 0.55 + pulse * 0.35;
        rr(ctx, -13, -39, 2.6, 8, 1.2, '#22e3ff');
        poly(ctx, [[-11, -27], [-15, -21], [-8, -22]], 'rgba(125,243,255,.85)');
        ctx.globalAlpha = 1;
        // 다리
        line(ctx, -3, -24, -3 + sw, -9, '#3f4688', 4.8);
        line(ctx, 3, -24, 3 - sw, -9, '#4a52a0', 4.8);
        rr(ctx, -6 + sw, -5.6, 6.6, 5.6, 2, '#2b2f62', '#14163a', 1.2);
        rr(ctx, 0.2 - sw, -5.6, 6.6, 5.6, 2, '#333878', '#14163a', 1.2);
        cir(ctx, -3 + sw * 0.7, -11, 1.6, '#22e3ff');
        cir(ctx, 3 - sw * 0.7, -11, 1.6, '#22e3ff');
        // 몸통 (파워 아머 + 코어)
        poly(ctx, [[-8.5, -43], [8, -44], [10, -31], [6.5, -23], [-7.5, -23], [-9.5, -32]], '#4a52a0', '#1e2250', 1.5);
        poly(ctx, [[-5, -41], [5, -42], [6.5, -32], [0, -29], [-6, -32]], '#5d66bd', '#1e2250', 1.2);
        ctx.globalAlpha = 0.55 + pulse * 0.4;
        cir(ctx, 0.4, -35.5, 3.2, 'rgba(34,227,255,.55)');
        cir(ctx, 0.4, -35.5, 1.9, '#bff8ff');
        ctx.globalAlpha = 1;
        line(ctx, -7, -40, -6, -30, '#22e3ff', 1.4);
        line(ctx, 7, -41, 7, -31, '#22e3ff', 1.2);
        // 어깨 갑판
        rr(ctx, -9, -46, 8, 5.4, 2, '#5d66bd', '#1e2250', 1.2);
        rr(ctx, 2.5, -46.5, 8.4, 5.4, 2, '#6872d0', '#1e2250', 1.2);
        line(ctx, 4, -44, 9, -44, '#22e3ff', 1.2);
        // 헬멧 + 발광 바이저
        rr(ctx, -3.4, -58.5, 14.4, 13.4, 5, '#4a52a0', '#1e2250', 1.5);
        poly(ctx, [[-3.4, -57], [4, -61], [11.6, -57], [11.4, -54], [-3.2, -54]], '#6872d0');
        ctx.globalAlpha = 0.55 + pulse * 0.4;
        rr(ctx, 0.4, -53.6, 10.6, 4.4, 2.2, 'rgba(34,227,255,.55)');
        ctx.globalAlpha = 1;
        rr(ctx, 1, -53.2, 9.4, 3.4, 1.7, '#22e3ff');
        rr(ctx, 2, -52.8, 6.2, 1.4, 0.7, '#d8fbff');
        poly(ctx, [[-1.6, -58.5], [-4.6, -65], [0.4, -59.5]], '#6872d0', '#1e2250', 1);
        // 레이저 소총
        ctx.save();
        ctx.translate(4, -38);
        ctx.rotate(-0.05 - kick * 0.1);
        poly(ctx, [[-10, 1], [-3, -2.4], [-1, 0.8], [-8, 4.2]], '#343a80', '#161a44', 1.1);
        rr(ctx, -1.4, -3.6, 22, 6.6, 2, '#4a52a0', '#1e2250', 1.3);
        rr(ctx, 3, -5.4, 8, 3, 1.2, '#2b2f62', '#14163a', 0.9);
        ctx.globalAlpha = 0.65 + pulse * 0.3;
        rr(ctx, 5, 2.4, 6, 4.4, 1.4, '#22e3ff');
        ctx.globalAlpha = 1;
        rr(ctx, 20, -2.6, 16, 4.2, 1.6, '#3a4088', '#161a44', 1.1);
        ctx.globalAlpha = 0.6 + pulse * 0.35;
        rr(ctx, 22, -1.2, 18, 1.6, 0.8, '#7df3ff');
        ctx.globalAlpha = 1;
        poly(ctx, [[36, -3], [48, -1.2], [36, 1.8]], '#3a4088', '#161a44', 1);
        ctx.globalAlpha = kick > 0.1 ? 0.95 : 0.55 + pulse * 0.3;
        poly(ctx, [[37.4, -1.6], [48.4, -1], [37.4, 1.2]], '#ff7ae8');
        ctx.globalAlpha = 1;
        if (kick > 0.4) {
          ctx.globalAlpha = (kick - 0.4) * 1.6;
          cir(ctx, 51, -0.6, 12, 'rgba(125,243,255,.35)');
          star(ctx, 51, -0.6, 6, 12, 3.6, kick * 3, '#bff8ff');
          star(ctx, 51, -0.6, 4, 6.6, 2, -kick * 2, '#ffffff');
          ctx.globalAlpha = 1;
        }
        ctx.restore();
        // 팔
        poly(ctx, [[1, -40], [11, -38], [11.6, -34], [2, -35.2]], '#4a52a0', '#1e2250', 1.2);
        line(ctx, 3, -37.6, 10, -36.4, '#22e3ff', 1.2);
      }

      function drawMech(atk, walk, t) {
        var sw = Math.sin(walk * 7) * 3.4;
        var kick = atk > 0 ? Math.sin(atk * Math.PI) : 0;
        var pulse = 0.65 + Math.sin(t * 5) * 0.35;
        // 백팩 추진기 불꽃
        poly(ctx, [[-20, -52], [-31, -46 - Math.sin(t * 20) * 2], [-20, -40]], '#22e3ff');
        poly(ctx, [[-20, -50], [-27, -46], [-20, -43]], '#e6fcff');
        // 다리 (관절형)
        rr(ctx, -15, -30, 11, 16, 4, '#3f4580', '#1c2050', 1.6);
        rr(ctx, -15 + sw, -16, 11, 16, 3.4, '#4b5294', '#1c2050', 1.5);
        rr(ctx, -18 + sw, -4, 15, 6, 2.6, '#343a70', '#141840', 1.4);
        rr(ctx, 4, -30, 11, 16, 4, '#4b5294', '#1c2050', 1.6);
        rr(ctx, 4 - sw, -16, 11, 16, 3.4, '#565eb0', '#1c2050', 1.5);
        rr(ctx, 2 - sw, -4, 15, 6, 2.6, '#343a70', '#141840', 1.4);
        cir(ctx, -9.5 + sw * 0.5, -16, 2.6, '#2b2f62', '#141840', 1);
        cir(ctx, 9.5 - sw * 0.5, -16, 2.6, '#2b2f62', '#141840', 1);
        cir(ctx, -9.5 + sw * 0.3, -16, 1.2, '#22e3ff');
        cir(ctx, 9.5 - sw * 0.3, -16, 1.2, '#22e3ff');
        // 골반
        rr(ctx, -13, -36, 28, 9, 3.4, '#343a70', '#141840', 1.5);
        // 몸통
        poly(ctx, [[-18, -66], [18, -66], [21, -42], [14, -34], [-14, -34], [-21, -42]], '#4b5294', '#1c2050', 1.8);
        poly(ctx, [[-14, -62], [14, -62], [16, -46], [-16, -46]], '#5d66bd');
        // 코어
        cir(ctx, 0, -52, 8.5, '#2b2f62', '#141840', 1.3);
        ctx.globalAlpha = 0.5 + pulse * 0.4;
        cir(ctx, 0, -52, 7, 'rgba(34,227,255,.55)');
        cir(ctx, 0, -52, 3.6, '#bff8ff');
        ctx.globalAlpha = 1;
        line(ctx, -16, -44, 16, -44, '#22e3ff', 1.2);
        // 어깨 패드
        poly(ctx, [[-30, -66], [-10, -70], [-8, -54], [-26, -52]], '#5d66bd', '#1c2050', 1.8);
        poly(ctx, [[10, -70], [30, -66], [26, -52], [8, -54]], '#6872d0', '#1c2050', 1.8);
        line(ctx, -26, -62, -12, -64, '#22e3ff', 1.4);
        line(ctx, 12, -64, 26, -62, '#22e3ff', 1.4);
        // 머리
        rr(ctx, -7, -84, 17, 15, 5, '#4b5294', '#1c2050', 1.7);
        poly(ctx, [[-5, -83], [1.5, -87], [10.5, -83], [10, -80], [-4.6, -80]], '#6872d0');
        rr(ctx, 0, -79.4, 11, 4.2, 2, '#1c2050');
        ctx.globalAlpha = 0.6 + pulse * 0.4;
        rr(ctx, 1, -78.8, 9, 3, 1.5, '#ff4fd8');
        ctx.globalAlpha = 1;
        rr(ctx, 2.4, -78.4, 3.2, 1.4, 0.7, '#ffe6fb');
        line(ctx, -5, -84, -9, -92, '#343a70', 1.4);
        cir(ctx, -9, -92.4, 1.4, '#ff4fd8');
        // 왼팔 (에너지 방패)
        poly(ctx, [[-24, -54], [-33, -48], [-30, -34], [-21, -38]], '#3f4580', '#1c2050', 1.5);
        ctx.globalAlpha = 0.45 + pulse * 0.3;
        poly(ctx, [[-36, -50], [-42, -40], [-34, -30], [-28, -40]], 'rgba(34,227,255,.5)', '#22e3ff', 1.2);
        poly(ctx, [[-35, -47], [-39, -40], [-34, -34], [-31, -40]], 'rgba(216,251,255,.75)');
        ctx.globalAlpha = 1;
        // 오른팔 + 플라즈마 캐논
        ctx.save();
        ctx.translate(12, -58);
        ctx.rotate(-0.1 - kick * 0.14);
        rr(ctx, 0, -7, 24, 14, 5, '#4b5294', '#1c2050', 1.6);
        rr(ctx, 22, -5.4, 16, 10.8, 4, '#3a4088', '#161a44', 1.5);
        ctx.globalAlpha = 0.55 + pulse * 0.35;
        cir(ctx, 40, 0, 6.4, 'rgba(34,227,255,.55)');
        ctx.globalAlpha = 1;
        cir(ctx, 39, 0, 3.6, '#22e3ff', '#0e5a70', 1.2);
        cir(ctx, 38.4, -0.6, 1.4, '#e6fcff');
        if (kick > 0.4) {
          ctx.globalAlpha = (kick - 0.4) * 1.7;
          cir(ctx, 42, 0, 14, 'rgba(125,243,255,.35)');
          star(ctx, 42, 0, 6, 14, 4.4, kick * 2.5, '#bff8ff');
          star(ctx, 42, 0, 4, 7.6, 2.6, -kick * 2, '#ffffff');
          ctx.globalAlpha = 1;
        }
        ctx.restore();
      }

      function drawColossus(atk, walk, t) {
        var sw = Math.sin(walk * 5) * 3.2;
        var kick = atk > 0 ? Math.sin(atk * Math.PI) : 0;
        var pulse = 0.6 + Math.sin(t * 4.2) * 0.4;
        // 에너지 날개
        ctx.globalAlpha = 0.45 + pulse * 0.25;
        poly(ctx, [[-20, -72], [-46, -86], [-34, -66], [-48, -54], [-22, -58]], 'rgba(255,79,216,.45)', '#ff4fd8', 1.4);
        poly(ctx, [[-22, -68], [-40, -78], [-31, -64], [-41, -57], [-24, -60]], 'rgba(255,170,240,.6)');
        ctx.globalAlpha = 1;
        // 다리
        rr(ctx, -20, -34, 15, 20, 5, '#3a3270', '#1a1640', 1.8);
        rr(ctx, -21 + sw, -16, 16, 16, 4, '#463d88', '#1a1640', 1.7);
        rr(ctx, -24 + sw, -4.6, 20, 6.4, 2.6, '#2e2760', '#120f34', 1.5);
        rr(ctx, 5, -34, 15, 20, 5, '#463d88', '#1a1640', 1.8);
        rr(ctx, 5 - sw, -16, 16, 16, 4, '#524899', '#1a1640', 1.7);
        rr(ctx, 4 - sw, -4.6, 20, 6.4, 2.6, '#2e2760', '#120f34', 1.5);
        cir(ctx, -13 + sw * 0.5, -17, 2.8, '#22e3ff'); cir(ctx, 13 - sw * 0.5, -17, 2.8, '#22e3ff');
        // 허리/골반
        poly(ctx, [[-22, -44], [22, -44], [18, -32], [-18, -32]], '#2e2760', '#120f34', 1.6);
        line(ctx, -16, -38, 16, -38, '#22e3ff', 1.4);
        // 거대한 몸통
        poly(ctx, [[-26, -82], [26, -82], [32, -54], [20, -42], [-20, -42], [-32, -54]], '#514693', '#1c1648', 2);
        poly(ctx, [[-20, -78], [20, -78], [24, -58], [-24, -58]], '#6256b3');
        // 가슴 코어
        cir(ctx, 0, -66, 11, '#1c1648', '#0e0a2a', 1.6);
        ctx.globalAlpha = 0.5 + pulse * 0.4;
        cir(ctx, 0, -66, 9.4, 'rgba(255,79,216,.5)');
        cir(ctx, 0, -66, 5.2, '#ff9ae8');
        cir(ctx, 0, -66, 2.6, '#ffffff');
        ctx.globalAlpha = 1;
        line(ctx, -22, -52, 22, -52, '#22e3ff', 1.4);
        line(ctx, -18, -76, -24, -54, '#ff4fd8', 1.3);
        line(ctx, 18, -76, 24, -54, '#ff4fd8', 1.3);
        // 어깨 캐논
        poly(ctx, [[-42, -84], [-22, -90], [-18, -72], [-38, -66]], '#463d88', '#1a1640', 1.8);
        poly(ctx, [[22, -90], [42, -84], [38, -66], [18, -72]], '#524899', '#1a1640', 1.8);
        rr(ctx, -40, -92, 8, 8, 2.4, '#2e2760', '#120f34', 1.3);
        line(ctx, -36, -90, -36, -94, '#22e3ff', 1.8);
        line(ctx, 32, -88, 32, -94, '#ff4fd8', 1.8);
        line(ctx, -34, -80, -24, -83, '#22e3ff', 1.2);
        line(ctx, 24, -83, 34, -80, '#ff4fd8', 1.2);
        // 머리 (뿔관 + 발광 눈)
        poly(ctx, [[-12, -82], [-8, -100], [0, -92], [8, -100], [12, -82], [6, -78], [-6, -78]], '#6256b3', '#1c1648', 1.8);
        poly(ctx, [[-10, -88], [-22, -104], [-14, -96], [-6, -88]], '#ff4fd8', '#8a1a70', 1.3);
        poly(ctx, [[10, -88], [22, -104], [14, -96], [6, -88]], '#ff4fd8', '#8a1a70', 1.3);
        ctx.globalAlpha = 0.6 + pulse * 0.4;
        rr(ctx, -5, -87, 11, 3.4, 1.6, '#ff4fd8');
        rr(ctx, 4.6, -87, 11, 3.4, 1.6, '#22e3ff');
        ctx.globalAlpha = 1;
        rr(ctx, 0, -86.6, 6, 2.4, 1.1, '#ffffff');
        // 뒤쪽 팔 (플라즈마 블레이드)
        poly(ctx, [[-30, -70], [-40, -58], [-42, -42], [-33, -46], [-28, -60]], '#3a3270', '#1a1640', 1.6);
        ctx.globalAlpha = 0.7 + pulse * 0.3;
        poly(ctx, [[-42, -42], [-48, -24], [-40, -14], [-35, -34]], '#ff7ae8', '#ffffff', 1);
        poly(ctx, [[-41, -40], [-45, -25], [-40, -19], [-37, -34]], '#ffe6fb');
        ctx.globalAlpha = 1;
        // 앞팔: 거대 플라즈마 캐논
        ctx.save();
        ctx.translate(22, -62);
        ctx.rotate(-0.3 - kick * 0.22);
        rr(ctx, 0, -9, 30, 18, 6, '#463d88', '#1a1640', 1.8);
        rr(ctx, 26, -8, 20, 16, 5, '#3a3270', '#1a1640', 1.7);
        line(ctx, 6, -5, 24, -5, '#ff4fd8', 1.4);
        ctx.globalAlpha = 0.45 + pulse * 0.35;
        cir(ctx, 50, 0, 14, 'rgba(255,79,216,.45)');
        ctx.globalAlpha = 1;
        cir(ctx, 49, 0, 8.4, '#ff4fd8', '#7a145e', 1.8);
        cir(ctx, 49, 0, 5, '#ffb8f4');
        cir(ctx, 47.6, -1.6, 2.2, '#ffffff');
        ctx.strokeStyle = '#7df3ff'; ctx.lineWidth = 1.3; ctx.lineCap = 'round';
        var arc = Math.sin(t * 22) * 2.2;
        ctx.beginPath(); ctx.moveTo(49, -8); ctx.lineTo(53 + arc, -13); ctx.lineTo(50, -16 - arc); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(40, 7); ctx.lineTo(36 - arc, 12); ctx.lineTo(41 + arc, 14); ctx.stroke();
        if (kick > 0.35) {
          ctx.globalAlpha = (kick - 0.35) * 1.5;
          cir(ctx, 54, 0, 20, 'rgba(255,122,232,.4)');
          star(ctx, 54, 0, 7, 20, 6.4, kick * 2, '#ffb8f4');
          star(ctx, 54, 0, 5, 12, 4, -kick * 2, '#ffffff');
          ctx.globalAlpha = 1;
        }
        ctx.restore();
      }

      /* ── 투사체 · 이펙트 ─────────────────── */
      function drawProjectiles() {
        for (var i = 0; i < projs.length; i++) {
          var p = projs[i];
          var yoff = p.arc ? -Math.sin(clamp(p.t / 1.1, 0, 1) * Math.PI) * p.arc : 0;
          var y = p.y + yoff;
          var col = p.side === 'p' ? '#ffe27a' : '#ffb3a8';
          if (p.kind === 'stone') {
            ctx.globalAlpha = 0.35;
            for (var s0 = 1; s0 <= 3; s0++) cir(ctx, p.x - p.vx * 0.006 * s0, y - p.vy * 0.006 * s0, 3.6 - s0 * 0.6, 'rgba(200,205,215,.5)');
            ctx.globalAlpha = 1;
            ctx.save(); ctx.translate(p.x, y); ctx.rotate(p.t * 14);
            poly(ctx, [[-4.4, -1], [-1.6, -4.2], [3.4, -3.2], [4.6, 0.8], [1.4, 4.2], [-3.4, 3]], '#9aa2ad', '#4a505c', 1.3);
            poly(ctx, [[-1.6, -2.6], [2.4, -2.2], [1.8, 0.4]], '#c3cad4');
            ctx.restore();
          } else if (p.kind === 'arrow') {
            var a = Math.atan2(p.vy, p.vx);
            ctx.save(); ctx.translate(p.x, y); ctx.rotate(a);
            ctx.globalAlpha = 0.5;
            line(ctx, -22, 0, -6, 0, 'rgba(255,240,200,.55)', 1.6);
            ctx.globalAlpha = 1;
            line(ctx, -12, 0, 10, 0, '#8a5a2b', 2.2);
            poly(ctx, [[10, 0], [3.4, -3], [3.4, 3]], '#dfe6f2', '#6d7a8c', 0.9);
            poly(ctx, [[-12, 0], [-16, -3.4], [-10.6, -1.4], [-10.6, 1.4], [-16, 3.4]], '#e8dcc0', '#8a7a5a', 0.7);
            if (p.side === 'e') { ctx.globalAlpha = 0.55; cir(ctx, 11, 0, 2.4, 'rgba(255,120,80,.6)'); ctx.globalAlpha = 1; }
            ctx.restore();
          } else if (p.kind === 'bullet') {
            var bx0 = p.x - p.vx * 0.02, by0 = y - p.vy * 0.02;
            line(ctx, bx0, by0, p.x, y, 'rgba(255,230,140,.4)', 4.5);
            line(ctx, bx0, by0, p.x, y, '#ffef9a', 2);
            cir(ctx, p.x, y, 1.8, '#ffffff');
          } else if (p.kind === 'laser') {
            var lx = p.vx * 0.022, ly = p.vy * 0.022;
            line(ctx, p.x - lx * 1.8, y - ly * 1.8, p.x, y, 'rgba(34,227,255,.3)', 9);
            line(ctx, p.x - lx, y - ly, p.x, y, '#22e3ff', 4.4);
            line(ctx, p.x - lx * 0.85, y - ly * 0.85, p.x, y, '#e6fcff', 1.8);
            cir(ctx, p.x, y, 2.6, '#ffffff');
          } else if (p.kind === 'plasma') {
            var px0 = p.vx * 0.02, py0 = p.vy * 0.02;
            ctx.globalAlpha = 0.35;
            line(ctx, p.x - px0 * 2.2, y - py0 * 2.2, p.x, y, 'rgba(255,79,216,.5)', 10);
            ctx.globalAlpha = 1;
            line(ctx, p.x - px0 * 1.4, y - py0 * 1.4, p.x, y, '#ff4fd8', 4.4);
            cir(ctx, p.x, y, 5.4, 'rgba(255,122,232,.55)');
            cir(ctx, p.x, y, 3.2, '#ffb8f4');
            cir(ctx, p.x, y, 1.5, '#ffffff');
          } else if (p.kind === 'grenade' || p.kind === 'bomb') {
            ctx.save(); ctx.translate(p.x, y); ctx.rotate(p.t * 9);
            cir(ctx, 0, 0, 5, '#2f3a2c', '#141c12', 1.5);
            cir(ctx, -1.6, -1.6, 1.5, '#5a6b4a');
            rr(ctx, -2, -7.4, 4, 3, 1, '#c8a44a', '#7a5a12', 0.8);
            star(ctx, 2.4, -8.4, 4, 2.6, 1.1, p.t * 16, '#ffb347');
            ctx.restore();
          } else if (p.kind === 'shell') {
            var a2 = Math.atan2(p.vy, p.vx);
            ctx.globalAlpha = 0.4;
            cir(ctx, p.x - p.vx * 0.012, y - p.vy * 0.012, 3.6, 'rgba(220,220,225,.5)');
            ctx.globalAlpha = 1;
            ctx.save(); ctx.translate(p.x, y); ctx.rotate(a2);
            rr(ctx, -10, -3.4, 20, 6.8, 2.6, '#4a4f5a', '#1c2026', 1.5);
            poly(ctx, [[10, -3.4], [16, 0], [10, 3.4]], '#c98a45', '#5a3a12', 1.1);
            line(ctx, -8, -1.4, 8, -1.4, '#8a929e', 1.2);
            ctx.restore();
          } else if (p.kind === 'rocket') {
            var a3 = Math.atan2(p.vy, p.vx);
            ctx.globalAlpha = 0.4;
            cir(ctx, p.x - p.vx * 0.02, y - p.vy * 0.02, 4.4, 'rgba(220,220,225,.5)');
            ctx.globalAlpha = 1;
            ctx.save(); ctx.translate(p.x, y); ctx.rotate(a3);
            poly(ctx, [[-12, -2.2], [-20, -5], [-18, 0], [-20, 5], [-12, 2.2]], '#ffb347');
            poly(ctx, [[-12, -1.4], [-17, 0], [-12, 1.4]], '#fff6c8');
            rr(ctx, -12, -3.2, 20, 6.4, 2.4, '#55684a', '#222c1c', 1.3);
            poly(ctx, [[8, -3.2], [16, 0], [8, 3.2]], '#d97a2a', '#7a3c10', 1.2);
            poly(ctx, [[-12, -3], [-16, -6], [-10, -3]], '#3a4034'); poly(ctx, [[-12, 3], [-16, 6], [-10, 3]], '#3a4034');
            ctx.restore();
          } else if (p.kind === 'turret') {
            line(ctx, p.x - p.vx * 0.014, y - p.vy * 0.014, p.x, y, p.side === 'p' ? 'rgba(255,226,122,.4)' : 'rgba(255,154,154,.4)', 5);
            line(ctx, p.x - p.vx * 0.01, y - p.vy * 0.01, p.x, y, p.side === 'p' ? '#ffe27a' : '#ff9a9a', 2.4);
            cir(ctx, p.x, y, 1.6, '#fff');
          } else { cir(ctx, p.x, y, 4, col); }
        }
      }

      function drawFx() {
        for (var i = 0; i < fx.length; i++) {
          var f = fx[i];
          var k = f.t / f.life;
          if (f.kind === 'boom') {
            var r = (f.r || 50) * (0.3 + k * 1.05);
            ctx.globalAlpha = (1 - k) * 0.92;
            cir(ctx, f.x, f.y - 10, r * 1.18, 'rgba(70,70,80,.35)');
            cir(ctx, f.x, f.y - 10, r, 'rgba(255,130,40,.8)');
            cir(ctx, f.x, f.y - 10, r * 0.72, 'rgba(255,205,90,.9)');
            cir(ctx, f.x, f.y - 10, r * 0.4, 'rgba(255,250,220,.95)');
            ctx.strokeStyle = 'rgba(255,220,140,.9)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
            for (var b = 0; b < 6; b++) {
              var ba = b * 1.047 + f.x * 0.07;
              var r0 = r * 0.9, r1 = r * 1.35;
              ctx.beginPath(); ctx.moveTo(f.x + Math.cos(ba) * r0, f.y - 10 + Math.sin(ba) * r0 * 0.7);
              ctx.lineTo(f.x + Math.cos(ba) * r1, f.y - 10 + Math.sin(ba) * r1 * 0.7); ctx.stroke();
            }
            ctx.globalAlpha = 1;
          } else if (f.kind === 'beam') {
            ctx.globalAlpha = (1 - k) * 0.9;
            var bw = 14 + k * 44;
            var grd = ctx.createLinearGradient(f.x - bw, 0, f.x + bw, 0);
            grd.addColorStop(0, 'rgba(34,227,255,0)');
            grd.addColorStop(0.28, 'rgba(34,227,255,.55)');
            grd.addColorStop(0.5, 'rgba(255,255,255,.98)');
            grd.addColorStop(0.72, 'rgba(34,227,255,.55)');
            grd.addColorStop(1, 'rgba(34,227,255,0)');
            ctx.fillStyle = grd;
            ctx.fillRect(f.x - bw, 0, bw * 2, GY);
            ctx.strokeStyle = 'rgba(190,250,255,.9)'; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.ellipse(f.x, GY - 4, 26 + k * 70, 8 + k * 22, 0, 0, Math.PI * 2); ctx.stroke();
            ctx.globalAlpha = 1;
          } else if (f.kind === 'dust') {
            ctx.globalAlpha = (1 - k) * 0.75;
            var ds = f.size || 1;
            ell(ctx, f.x, f.y, 12 + k * 20, 5 + k * 8, 'rgba(240,240,245,.7)');
            ell(ctx, f.x - 8 * ds, f.y - 4, 7 + k * 12, 4 + k * 5, 'rgba(230,230,238,.6)');
            ell(ctx, f.x + 9 * ds, f.y - 6, 6 + k * 10, 4 + k * 4, 'rgba(255,255,255,.55)');
            ctx.globalAlpha = 1;
          } else if (f.kind === 'spark') {
            ctx.globalAlpha = 1 - k;
            cir(ctx, f.x, f.y, 4 + k * 11, f.color || '#ffe27a');
            ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.lineCap = 'round';
            var rot = (f.x + f.y) * 0.13;
            for (var sp = 0; sp < 5; sp++) {
              var sa = rot + sp * 1.2566;
              var s0 = 5 + k * 10, s1 = 10 + k * 20;
              ctx.beginPath(); ctx.moveTo(f.x + Math.cos(sa) * s0, f.y + Math.sin(sa) * s0);
              ctx.lineTo(f.x + Math.cos(sa) * s1, f.y + Math.sin(sa) * s1); ctx.stroke();
            }
            cir(ctx, f.x, f.y, 2.4, '#fff');
            ctx.globalAlpha = 1;
          } else if (f.kind === 'muzzle') {
            var mk = k;
            var ms = (f.size || 1) * (0.85 + mk * 0.75);
            ctx.save();
            ctx.translate(f.x, f.y);
            ctx.scale(f.dir * ms, ms);
            ctx.globalAlpha = 1 - mk;
            if (f.pkind === 'laser' || f.pkind === 'plasma') {
              var mc = f.pkind === 'laser' ? '#22e3ff' : '#ff4fd8';
              cir(ctx, 2, 0, 11, f.pkind === 'laser' ? 'rgba(34,227,255,.35)' : 'rgba(255,79,216,.35)');
              star(ctx, 2, 0, 6, 13, 3.8, mk * 2.4, '#d8fbff');
              star(ctx, 2, 0, 4, 7.4, 2.4, -mk * 2, '#ffffff');
              ctx.strokeStyle = mc; ctx.lineWidth = 1.6;
              ctx.beginPath(); ctx.arc(2, 0, 7 + mk * 9, 0, Math.PI * 2); ctx.stroke();
            } else {
              var fcol = f.pkind === 'shell' || f.pkind === 'rocket' ? '#ffb347' : '#ffd76a';
              cir(ctx, 2, 0, 8 + mk * 4, 'rgba(255,190,90,.35)');
              star(ctx, 3, 0, 5, 12, 4.2, 0.3, fcol);
              star(ctx, 3, 0, 5, 7.5, 2.4, 0.3, '#fff9d6');
              cir(ctx, 4, 0, 2.8, '#ffffff');
              ctx.globalAlpha = (1 - mk) * 0.4;
              cir(ctx, 9 + mk * 10, -2 - mk * 5, 4 + mk * 5, 'rgba(235,235,240,.65)');
              cir(ctx, 14 + mk * 12, -5 - mk * 7, 3 + mk * 4, 'rgba(235,235,240,.5)');
            }
            ctx.restore();
          } else if (f.kind === 'slash') {
            var sl = f.size || 1;
            ctx.save();
            ctx.translate(f.x, f.y);
            ctx.scale(f.dir * sl, sl);
            var a0 = -1.2 + k * 0.95, a1 = a0 + 1.65;
            var sc2 = f.color || '#fff3b0';
            ctx.globalAlpha = (1 - k) * 0.95;
            ctx.lineCap = 'round';
            ctx.strokeStyle = sc2; ctx.lineWidth = 5.4 * (1 - k * 0.55);
            ctx.beginPath(); ctx.arc(0, 0, 17, a0, a1); ctx.stroke();
            ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.1 * (1 - k * 0.5);
            ctx.beginPath(); ctx.arc(0, 0, 17, a0 + 0.16, a1 - 0.12); ctx.stroke();
            ctx.globalAlpha = (1 - k) * 0.5;
            ctx.strokeStyle = sc2; ctx.lineWidth = 2.2;
            ctx.beginPath(); ctx.arc(0, 0, 21.5, a0 + 0.3, a1); ctx.stroke();
            ctx.restore();
          } else if (f.kind === 'spawn') {
            ctx.globalAlpha = (1 - k) * 0.75;
            var scol = f.side === 'p' ? 'rgba(110,200,255,.85)' : 'rgba(255,120,120,.8)';
            ctx.strokeStyle = scol; ctx.lineWidth = 2.4;
            ctx.beginPath(); ctx.ellipse(f.x, GY - 2, 12 + k * 18, 5 + k * 7, 0, 0, Math.PI * 2); ctx.stroke();
            ctx.fillStyle = f.side === 'p' ? 'rgba(110,200,255,.22)' : 'rgba(255,120,120,.2)';
            ctx.fill();
            ctx.globalAlpha = 1;
          } else if (f.kind === 'basehit') {
            ctx.globalAlpha = (1 - k) * 0.85;
            cir(ctx, f.x, f.y, 16 + k * 26, 'rgba(255,220,120,.8)');
            ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2.4;
            ctx.beginPath(); ctx.arc(f.x, f.y, 12 + k * 34, 0, Math.PI * 2); ctx.stroke();
            ctx.globalAlpha = 1;
          } else if (f.kind === 'evolve') {
            ctx.globalAlpha = (1 - k) * 0.85;
            for (var e = 0; e < 3; e++) {
              ctx.strokeStyle = f.side === 'p' ? 'rgba(125,243,255,.9)' : 'rgba(255,150,150,.9)';
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.ellipse(f.x, GY - 10, (30 + e * 26) * (0.6 + k), (14 + e * 10) * (0.6 + k), 0, 0, Math.PI * 2);
              ctx.stroke();
            }
            ctx.globalAlpha = 1;
          }
        }
      }

      function drawStrikes() {
        for (var i = 0; i < strikes.length; i++) {
          var s = strikes[i];
          var k = clamp(1 - s.t / Math.max(0.01, s.fall), 0, 1);
          if (s.kind === 'meteor') {
            var y = -40 + k * (GY - 30);
            ctx.globalAlpha = 0.35;
            line(ctx, s.x - 44, y - 52, s.x, y, 'rgba(255,120,50,.45)', 13);
            ctx.globalAlpha = 0.9;
            line(ctx, s.x - 30, y - 36, s.x, y, '#ffb15a', 7);
            line(ctx, s.x - 24, y - 29, s.x, y, '#fff3c0', 2.6);
            cir(ctx, s.x, y, 12, '#8a5a3b', '#4a2a18', 2);
            cir(ctx, s.x - 3, y - 3, 5, '#c98a3a');
            cir(ctx, s.x + 3, y + 3, 3, '#ffd89a');
            ctx.globalAlpha = 1;
            ctx.globalAlpha = 0.5;
            cir(ctx, s.x, GY - 6, s.r * (0.4 + k * 0.5), 'rgba(255,120,60,.32)');
            ctx.globalAlpha = 1;
          } else if (s.kind === 'arrow') {
            for (var a = 0; a < 3; a++) {
              var yy = -20 + k * (GY - 20) + a * 18;
              ctx.globalAlpha = 0.45;
              line(ctx, s.x - 26, yy - 32, s.x, yy, 'rgba(255,120,60,.55)', 6);
              ctx.globalAlpha = 1;
              line(ctx, s.x - 14, yy - 18, s.x, yy, '#ff8a3d', 2.6);
              cir(ctx, s.x, yy, 2.8, '#ffd84a');
              cir(ctx, s.x, yy, 1.2, '#fff');
            }
          } else if (s.kind === 'shell') {
            var y2 = -20 + k * (GY - 30);
            ctx.globalAlpha = 0.4;
            cir(ctx, s.x, y2 - 8, 4.4, 'rgba(220,220,225,.5)');
            ctx.globalAlpha = 1;
            cir(ctx, s.x, y2, 6, '#4a4f5a', '#23272e', 1.6);
            poly(ctx, [[s.x - 3.6, y2 - 4], [s.x, y2 - 10], [s.x + 3.6, y2 - 4]], '#c98a45', '#5a3a12', 1.2);
            ctx.globalAlpha = 0.4;
            cir(ctx, s.x, GY - 6, s.r * 0.8, 'rgba(255,140,60,.3)');
            ctx.globalAlpha = 1;
          } else if (s.kind === 'bomb') {
            var y3 = -20 + k * (GY - 30);
            ctx.save();
            ctx.translate(s.x, y3);
            ctx.rotate(k * 3);
            rr(ctx, -4, -8, 8, 14, 3, '#3a4234');
            poly(ctx, [[-4, 8], [4, 8], [0, 14]], '#5a6b4a');
            ctx.restore();
          } else if (s.kind === 'orbital') {
            ctx.globalAlpha = 0.3 + k * 0.4;
            ctx.fillStyle = 'rgba(120,240,255,.55)';
            ctx.fillRect(s.x - 12, 0, 24, GY);
            ctx.fillStyle = 'rgba(230,252,255,.85)';
            ctx.fillRect(s.x - 3.5, 0, 7, GY);
            ctx.globalAlpha = 1;
            ctx.globalAlpha = 0.45;
            cir(ctx, s.x, GY - 6, s.r * 0.9, 'rgba(120,240,255,.35)');
            ctx.globalAlpha = 1;
            ctx.globalAlpha = 0.8;
            cir(ctx, s.x, GY - 6, s.r * 0.35 * (0.5 + k * 0.6), '#e6fcff');
            ctx.globalAlpha = 1;
          }
        }
      }

      function drawFloats() {
        ctx.font = 'bold 15px system-ui, sans-serif';
        ctx.textAlign = 'center';
        for (var i = 0; i < floats.length; i++) {
          var f = floats[i];
          var k = f.t / f.life;
          ctx.globalAlpha = 1 - k;
          ctx.fillStyle = f.color;
          ctx.strokeStyle = 'rgba(20,20,40,.55)';
          ctx.lineWidth = 3;
          ctx.strokeText(f.text, f.x, f.y - k * 26);
          ctx.fillText(f.text, f.x, f.y - k * 26);
          ctx.globalAlpha = 1;
        }
        ctx.textAlign = 'left';
      }

      function drawEvoFlash() {
        if (st.evoFlash <= 0) return;
        var a = clamp(st.evoFlash, 0, 1) * 0.55;
        ctx.fillStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')';
        ctx.fillRect(0, 0, W, H);
      }

      function draw() {
        if (!st) return;
        ctx.clearRect(0, 0, W, H);
        drawBG();
        drawBase('p', st.era, my.hp / my.max);
        drawBase('e', st.eraE, en.hp / en.max);
        var sorted = units.slice().sort(function (a, b) { return b.size - a.size; });
        for (var i = 0; i < sorted.length; i++) drawUnit(sorted[i]);
        drawProjectiles();
        drawStrikes();
        drawFx();
        drawFloats();
        drawEvoFlash();
      }

      /* ── 업데이트 ───────────────────────────── */
      function updateFx(dt) {
        for (var i = fx.length - 1; i >= 0; i--) {
          fx[i].t += dt;
          if (fx[i].t >= fx[i].life) fx.splice(i, 1);
        }
        for (var j = floats.length - 1; j >= 0; j--) {
          floats[j].t += dt;
          if (floats[j].t >= floats[j].life) floats.splice(j, 1);
        }
      }

      function update(dt) {
        if (!st) return;
        st.time += dt;
        if (st.evoFlash > 0) st.evoFlash = Math.max(0, st.evoFlash - dt * 1.6);
        if (bannerT > 0) {
          bannerT -= dt;
          if (bannerT <= 0) bannerEl.classList.remove('show');
        }
        if (my.flash > 0) my.flash = Math.max(0, my.flash - dt);
        if (en.flash > 0) en.flash = Math.max(0, en.flash - dt);

        if (!st.over) {
          st.gold = Math.min(99999, st.gold + goldRate() * dt);
          if (st.spCd > 0) st.spCd = Math.max(0, st.spCd - dt);
          aiUpdate(dt);
          updateUnits(dt);
          updateTurrets(dt);
          updateProjs(dt);
          updateStrikes(dt);
          if (my.hp <= 0) endGame(false);
          else if (en.hp <= 0) endGame(true);
        }
        updateFx(dt);
      }

      /* ── 프레임 ─────────────────────────────── */
      function frame(ts) {
        if (destroyed) return;
        if (!lastTs) lastTs = ts;
        var dt = Math.min(0.05, (ts - lastTs) / 1000);
        lastTs = ts;
        update(dt);
        draw();
        hudAcc += dt;
        if (hudAcc > 0.12) { hudAcc = 0; updateHud(); }
        raf = window.requestAnimationFrame(frame);
      }

      /* ── 입력 ───────────────────────────────── */
      unitsEl.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('.ao-unit') : null;
        if (!b) return;
        produce(Number(b.getAttribute('data-i')));
        if (b.blur) b.blur();
      }, { signal: ac.signal });

      slotsEl.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('.ao-slot') : null;
        if (!b) return;
        var i = Number(b.getAttribute('data-slot'));
        if (e.shiftKey) turretSell(i);
        else turretBuildOrUpgrade(i);
        if (b.blur) b.blur();
      }, { signal: ac.signal });
      slotsEl.addEventListener('contextmenu', function (e) {
        var b = e.target.closest ? e.target.closest('.ao-slot') : null;
        if (!b) return;
        e.preventDefault();
        turretSell(Number(b.getAttribute('data-slot')));
      }, { signal: ac.signal });

      turretBtn.addEventListener('click', function () {
        var i = tur.p.indexOf(null);
        if (i >= 0) turretBuildOrUpgrade(i);
        else {
          // 가장 낮은 레벨 업그레이드
          var bestI = -1, bestLv = 99;
          for (var k = 0; k < tur.p.length; k++) {
            if (tur.p[k] && tur.p[k].lv < TURRET_MAX && tur.p[k].lv < bestLv) { bestLv = tur.p[k].lv; bestI = k; }
          }
          if (bestI >= 0) turretBuildOrUpgrade(bestI);
          else flashBanner('🔧 모든 포탑이 최고 레벨이에요', 1.0);
        }
        turretBtn.blur();
      }, { signal: ac.signal });

      specialBtn.addEventListener('click', function () { castSpecial(); specialBtn.blur(); }, { signal: ac.signal });
      evolveBtn.addEventListener('click', function () { evolve(); evolveBtn.blur(); }, { signal: ac.signal });
      newBtn.addEventListener('click', function () { newGame(); newBtn.blur(); }, { signal: ac.signal });
      retryBtn.addEventListener('click', function () { newGame(); retryBtn.blur(); }, { signal: ac.signal });

      modesEl.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('.ao-opt') : null;
        if (!b) return;
        diff = b.getAttribute('data-diff');
        Array.prototype.forEach.call(modesEl.querySelectorAll('.ao-opt'), function (x) {
          var on = x === b;
          x.classList.toggle('is-active', on);
          x.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        newGame();
        if (b.blur) b.blur();
      }, { signal: ac.signal });

      /* ── 키보드 ─────────────────────────────── */
      window.addEventListener('keydown', function (e) {
        if (!document.body.contains(canvas)) return;
        var tag = (e.target && e.target.tagName) || '';
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        var k = e.key;
        if (k === '1' || k === '2' || k === '3') { produce(Number(k) - 1); e.preventDefault(); }
        else if (k === '4') { turretBtn.click(); e.preventDefault(); }
        else if (k === ' ' || k === 'Spacebar' || k === 'q' || k === 'Q') { castSpecial(); e.preventDefault(); }
        else if (k === 'e' || k === 'E') { evolve(); e.preventDefault(); }
        else if (k === 'r' || k === 'R') { newGame(); e.preventDefault(); }
      }, { signal: ac.signal });

      /* ── 시작 ───────────────────────────────── */
      newGame();
      draw();
      raf = window.requestAnimationFrame(frame);

      return {
        destroy: function () {
          destroyed = true;
          if (raf) window.cancelAnimationFrame(raf);
          try { ac.abort(); } catch (e) {}
        }
      };
    }
  });
})();
