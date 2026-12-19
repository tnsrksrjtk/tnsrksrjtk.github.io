/* 동구 아케이드 — 게임 21: ⚔️ 동구 에이지 오브 워 (5시대 기지 대전 · Canvas 2D) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;

  var W = 1000, H = 560, GY = 478;
  var BX = { p: 116, e: 884 };
  var HALF = 62;
  var SPAWN = { p: 202, e: 798 };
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
          dmg: def.dmg * mult, range: def.range, speed: def.speed, cd: def.cd, kind: def.kind,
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
          var gap = 15 * (u.size + v.size) / 2 + 7;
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
          if (dx < -30) continue;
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
          var reach = u.range + (u.size > 1 ? 8 : 0);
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
          fx.push({ kind: 'slash', x: u.x + dir * 20 * u.size, y: GY - 24 * u.size, t: 0, life: 0.18, dir: dir });
        } else {
          var bx = atBase ? (u.side === 'p' ? BX.e - HALF : BX.p + HALF) : 0;
          spawnProj(u, tgt, atBase, bx);
        }
      }

      function spawnProj(u, tgt, atBase, bx) {
        var dir = u.side === 'p' ? 1 : -1;
        var fx0 = u.x + dir * 16 * u.size;
        var fy0 = GY - 28 * u.size;
        var tx, ty;
        if (atBase) { tx = bx; ty = GY - 30; }
        else { tx = tgt.x; ty = GY - 20 * tgt.size; }
        var ang = Math.atan2(ty - fy0, tx - fx0);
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
        fx.push({ kind: 'spark', x: u.x, y: GY - 22 * u.size, t: 0, life: 0.22, color: killerSide === 'p' ? '#ffe27a' : '#ff9a9a' });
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
          floats.push({ x: u.x, y: GY - 46 * u.size, text: '+' + reward + '💰', t: 0, life: 1.0, color: '#ffd84a' });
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
            var ang = Math.atan2((GY - 20 * best.size) - ty, best.x - tx);
            t.ang = ang;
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
            var vy = GY - 20 * v.size;
            if (Math.abs(v.x - p.x) < 9 + 8 * v.size && Math.abs(vy - p.y) < 26 * v.size) {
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
        var y = hit ? GY - 24 * hit.size : p.y;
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

      /* ── 유닛 ─────────────────────────────── */
      function drawUnit(u) {
        var dir = u.side === 'p' ? 1 : -1;
        var s = u.size;
        ctx.save();
        ell(ctx, u.x, GY + 2, 14 * s, 4.5 * s, 'rgba(20,30,60,.2)');
        ctx.translate(u.x, GY);
        ctx.scale(dir * s * 1.3, s * 1.3);
        var bob = Math.sin(u.walk * 7.5) * 1.2;
        ctx.translate(0, bob);
        var lunge = u.atk > 0 ? Math.sin(u.atk * Math.PI) * 5 : 0;
        ctx.translate(lunge, 0);
        var atk = u.atk;

        if (u.hitT > 0) {
          ctx.globalAlpha = 1;
          ctx.shadowColor = '#fff';
          ctx.shadowBlur = 12;
        }

        switch (u.art) {
          case 'club': drawClub(atk, u.walk); break;
          case 'sling': drawSling(atk, u.walk); break;
          case 'mammoth': drawMammoth(atk, u.walk); break;
          case 'sword': drawSword(atk, u.walk); break;
          case 'archer': drawArcher(atk, u.walk); break;
          case 'knight': drawKnight(atk, u.walk); break;
          case 'musket': drawMusket(atk, u.walk); break;
          case 'grenadier': drawGrenadier(atk, u.walk); break;
          case 'cannon': drawCannonUnit(atk); break;
          case 'rifle': drawRifle(atk, u.walk); break;
          case 'bazooka': drawBazooka(atk, u.walk); break;
          case 'tank': drawTank(atk); break;
          case 'laser': drawLaser(atk, u.walk); break;
          case 'mech': drawMech(atk, u.walk); break;
          case 'colossus': drawColossus(atk, u.walk); break;
          default: drawClub(atk, u.walk);
        }
        ctx.shadowBlur = 0;
        ctx.restore();

        // 체력 바
        if (u.hp < u.maxHp - 0.5) {
          var w = 34 * s, h = 4.5;
          var x = u.x - w / 2, y = GY - (52 + 12 * (s - 1)) * s * 1.3 - 8;
          ctx.fillStyle = 'rgba(10,20,50,.55)';
          ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
          var ratio = clamp(u.hp / u.maxHp, 0, 1);
          ctx.fillStyle = u.side === 'p' ? (ratio > 0.4 ? '#4ade80' : '#fbbf24') : (ratio > 0.4 ? '#f87171' : '#fca5a5');
          ctx.fillRect(x, y, w * ratio, h);
        }
      }

      /* 유닛 아트: 원점 = 발밑, +x 방향 */

      function legs(walk, color) {
        var sw = Math.sin(walk * 7.5) * 3.4;
        line(ctx, -3, -12, -3 + sw, 0, color, 4);
        line(ctx, 3, -12, 3 - sw, 0, color, 4);
      }

      function drawClub(atk, walk) {
        legs(walk, '#6b4a24');
        rr(ctx, -9, -30, 18, 20, 7, '#9a6a33', '#6b4a24', 2);
        // 가죽 조끼
        rr(ctx, -9, -26, 18, 8, 3, '#b98544');
        cir(ctx, 1, -35, 8, '#f0c8a0', '#8a5a34', 2);
        // 머리카락
        poly(ctx, [[-7, -38], [-1, -46], [8, -39], [4, -33], [-5, -34]], '#5a3a1a');
        cir(ctx, 4, -35, 1.6, '#2a1a10');
        // 팔 + 몽둥이
        ctx.save();
        ctx.translate(6, -26);
        ctx.rotate(-0.7 - Math.sin(atk * Math.PI) * 1.5);
        line(ctx, 0, 0, 14, -6, '#f0c8a0', 3.4);
        line(ctx, 14, -6, 26, -14, '#8a5a2b', 6);
        cir(ctx, 27, -15, 5.5, '#a97642', '#6b4a24', 2);
        ctx.restore();
      }

      function drawSling(atk, walk) {
        legs(walk, '#6b4a24');
        rr(ctx, -8, -29, 16, 19, 6, '#8a5f2c', '#5c3d1c', 2);
        cir(ctx, 0, -34, 7.5, '#f0c8a0', '#8a5a34', 2);
        poly(ctx, [[-7, -37], [0, -44], [7, -37]], '#4a3018');
        cir(ctx, 3, -34, 1.5, '#2a1a10');
        // 슬링
        var a = atk > 0 ? -2.4 + atk * 3 : -1.2 + Math.sin(walk * 6) * 0.5;
        ctx.save();
        ctx.translate(8, -26);
        ctx.rotate(a);
        line(ctx, 0, 0, 16, 0, '#f0c8a0', 3);
        line(ctx, 16, 0, 20, -8, '#5c3d1c', 1.6);
        line(ctx, 16, 0, 20, 8, '#5c3d1c', 1.6);
        cir(ctx, 20, 0, 3.4, '#9aa2ad', '#5b6270', 1.4);
        ctx.restore();
      }

      function drawMammoth(atk, walk) {
        var sw = Math.sin(walk * 6) * 3;
        // 다리
        ctx.fillStyle = '#7a5a3a';
        ctx.fillRect(-22, -18, 12, 18);
        ctx.fillRect(-4, -18, 12, 18);
        ctx.fillRect(12, -18, 12, 18);
        ctx.fillRect(28, -18, 11, 18);
        // 몸통
        ell(ctx, 6, -34, 34, 22, '#8a6440');
        ell(ctx, 6, -38, 30, 16, '#9a7448');
        // 엄니 + 코
        ctx.save();
        ctx.translate(38, -38);
        ctx.rotate(Math.sin(atk * Math.PI) * 0.3);
        ell(ctx, 8, 0, 16, 14, '#8a6440');
        poly(ctx, [[2, 8], [-12, 2], [-6, -6]], '#efe7d2', '#b8ab8a', 1.5);
        poly(ctx, [[6, 8], [18, 20], [8, 16]], '#efe7d2', '#b8ab8a', 1.5);
        ctx.restore();
        // 귀
        ell(ctx, 30, -44, 9, 12, '#7a5a3a');
        cir(ctx, 40, -46, 2.6, '#2a1a10');
        // 안장 + 기수
        rr(ctx, -14, -58, 34, 10, 4, '#c8324a', '#8a1b2c', 2);
        rr(ctx, -2, -74, 14, 18, 5, '#9a6a33', '#6b4a24', 2);
        cir(ctx, 5, -80, 7, '#f0c8a0', '#8a5a34', 2);
        poly(ctx, [[-2, -84], [5, -92], [12, -84]], '#5a3a1a');
        line(ctx, 12, -70, 26, -88, '#8a5a2b', 4);
      }

      function drawSword(atk, walk) {
        legs(walk, '#4a5a8a');
        // 방패
        poly(ctx, [[-14, -30], [-4, -34], [4, -30], [2, -12], [-12, -12]], '#c8324a', '#8a1b2c', 2);
        line(ctx, -5, -30, -5, -14, '#ffe27a', 2);
        rr(ctx, -9, -32, 18, 20, 5, '#7a86b8', '#3d477a', 2);
        cir(ctx, 0, -38, 8, '#f0c8a0');
        // 투구
        poly(ctx, [[-9, -40], [0, -50], [9, -40], [9, -36], [-9, -36]], '#c7d0e0', '#69738c', 2);
        line(ctx, -1, -46, -1, -36, '#69738c', 2);
        // 검
        ctx.save();
        ctx.translate(8, -26);
        ctx.rotate(-1.1 + Math.sin(atk * Math.PI) * 1.3);
        line(ctx, 0, 0, 30, 0, '#e8eef8', 4);
        line(ctx, 0, -6, 0, 6, '#c8a44a', 3);
        ctx.restore();
      }

      function drawArcher(atk, walk) {
        legs(walk, '#4a5a3a');
        rr(ctx, -8, -30, 16, 20, 6, '#5d7a4a', '#3a4d2e', 2);
        cir(ctx, 0, -36, 7.5, '#f0c8a0');
        poly(ctx, [[-8, -38], [0, -48], [8, -38], [6, -34], [-6, -34]], '#3f6a35');
        // 활
        var pull = atk > 0 ? Math.sin(atk * Math.PI) : 0;
        ctx.save();
        ctx.translate(10, -28);
        ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.arc(0, 0, 17, -1.15, 1.15); ctx.stroke();
        ctx.strokeStyle = '#e8e2cf'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(6.9, -15.6); ctx.lineTo(-pull * 6, 0); ctx.lineTo(6.9, 15.6); ctx.stroke();
        if (pull > 0.1) {
          ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(-pull * 6, 0); ctx.lineTo(16, 0); ctx.stroke();
        }
        ctx.restore();
      }

      function drawKnight(atk, walk) {
        var sw = Math.sin(walk * 7) * 4;
        // 말
        ell(ctx, 0, -30, 30, 16, '#6b4a2d');
        line(ctx, -20, -22, -24 + sw, 0, '#6b4a2d', 5);
        line(ctx, -6, -22, -2 - sw, 0, '#6b4a2d', 5);
        line(ctx, 14, -22, 10 + sw, 0, '#6b4a2d', 5);
        line(ctx, 24, -22, 28 - sw, 0, '#6b4a2d', 5);
        // 목 + 머리
        ctx.save();
        ctx.translate(30, -38);
        ctx.rotate(-0.3);
        ell(ctx, 6, 0, 14, 8, '#6b4a2d');
        cir(ctx, 16, -2, 2.4, '#2a1a10');
        poly(ctx, [[-2, -6], [-6, -16], [2, -8]], '#4a3320');
        ctx.restore();
        // 꼬리
        line(ctx, -28, -34, -40, -24, '#4a3320', 4);
        // 기사
        rr(ctx, -8, -62, 18, 22, 5, '#8f9ab8', '#4a5470', 2);
        poly(ctx, [[-10, -66], [0, -56], [10, -66], [6, -54], [-6, -54]], '#c8324a');
        cir(ctx, 0, -70, 8, '#c7d0e0', '#69738c', 2);
        line(ctx, -1, -76, -1, -66, '#69738c', 2);
        // 창
        ctx.save();
        ctx.translate(6, -58);
        ctx.rotate(-0.18 + (atk > 0 ? Math.sin(atk * Math.PI) * 0.25 : 0));
        line(ctx, -18, 0, 54, -4, '#8a5a2b', 4);
        poly(ctx, [[54, -4], [68, -7], [54, -12]], '#dfe6f2', '#8f9ab8', 1.5);
        poly(ctx, [[30, -2], [38, -22], [44, -2]], '#c8324a');
        ctx.restore();
        // 방패
        poly(ctx, [[-16, -56], [-6, -62], [2, -56], [0, -40], [-14, -40]], '#2b4fc8', '#16265e', 2);
      }

      function drawMusket(atk, walk) {
        legs(walk, '#2f3a5c');
        rr(ctx, -9, -32, 18, 22, 5, '#3f4f86', '#1f2a52', 2);
        line(ctx, -9, -26, 9, -30, '#c8b06a', 2.4);
        cir(ctx, 0, -39, 8, '#f0c8a0');
        // 모자
        rr(ctx, -11, -50, 22, 6, 3, '#1f2a52');
        rr(ctx, -7, -60, 14, 12, 4, '#26325e');
        poly(ctx, [[-7, -50], [7, -50], [3, -44], [-3, -44]], '#1a2246');
        // 총
        ctx.save();
        ctx.translate(6, -32);
        ctx.rotate(-0.12 + (atk > 0 ? Math.sin(atk * Math.PI) * -0.22 : 0));
        rr(ctx, -4, -3, 34, 5, 2, '#5a4530');
        rr(ctx, 26, -2, 16, 3, 1.4, '#3a3f4a');
        line(ctx, 6, 2, 6, 9, '#5a4530', 3);
        ctx.restore();
      }

      function drawGrenadier(atk, walk) {
        legs(walk, '#2f3a5c');
        rr(ctx, -9, -32, 18, 22, 5, '#6b3f8a', '#3d2354', 2);
        line(ctx, -9, -26, 9, -30, '#d9c07a', 2.4);
        cir(ctx, 0, -39, 8, '#f0c8a0');
        rr(ctx, -10, -50, 20, 7, 3, '#c8324a');
        rr(ctx, -6, -58, 12, 10, 4, '#a3243a');
        // 수류탄
        ctx.save();
        ctx.translate(8, -30);
        var th = atk > 0 ? Math.sin(atk * Math.PI) : 0;
        ctx.translate(th * 6, -th * 8);
        cir(ctx, 4, 0, 6, '#3a4a34', '#1f2a1c', 2);
        rr(ctx, 3, -9, 6, 4, 2, '#c8a44a');
        ctx.restore();
      }

      function drawCannonUnit(atk) {
        // 차바퀴
        cir(ctx, -16, -12, 12, '#7a5a34', '#4a3320', 3);
        cir(ctx, 12, -12, 12, '#7a5a34', '#4a3320', 3);
        cir(ctx, -16, -12, 4, '#d9c07a'); cir(ctx, 12, -12, 4, '#d9c07a');
        // 몸체
        rr(ctx, -26, -34, 54, 16, 6, '#5a5f6b', '#2c3038', 2.5);
        // 포신
        ctx.save();
        ctx.translate(20, -28);
        ctx.rotate(-0.08 - (atk > 0 ? Math.sin(atk * Math.PI) * 0.18 : 0));
        rr(ctx, 0, -7, 40, 14, 6, '#4a4f5a', '#23272e', 2.5);
        rr(ctx, 34, -9, 8, 18, 3, '#8a8072', '#3a352c', 2);
        ctx.restore();
        // 장갑판
        poly(ctx, [[-26, -34], [-14, -50], [24, -50], [28, -34]], '#6b7280', '#2c3038', 2);
        cir(ctx, -2, -42, 8, '#3f4a3a', '#1f2a1c', 2);
        line(ctx, -2, -42, 10, -42, '#c8a44a', 2);
      }

      function drawRifle(atk, walk) {
        legs(walk, '#3f4a3a');
        rr(ctx, -9, -32, 18, 22, 5, '#5d6b4a', '#2f3a28', 2);
        line(ctx, -9, -26, 9, -28, '#8a8a6a', 2);
        cir(ctx, 0, -39, 8, '#e0b48b');
        // 헬멧
        ctx.beginPath(); ctx.arc(0, -40, 10, Math.PI, Math.PI * 2); ctx.fillStyle = '#4a5a3a'; ctx.fill();
        ctx.strokeStyle = '#2a3520'; ctx.lineWidth = 2; ctx.stroke();
        rr(ctx, -10, -41, 20, 5, 2, '#3a4a2c');
        // 총
        ctx.save();
        ctx.translate(6, -30);
        ctx.rotate(-0.1 - (atk > 0 ? Math.sin(atk * Math.PI) * 0.1 : 0));
        rr(ctx, -6, -2.5, 32, 5, 2, '#2e3230');
        rr(ctx, 22, -4, 8, 3, 1.5, '#4a4f4a');
        line(ctx, 4, 2, 0, 9, '#2e3230', 3);
        ctx.restore();
      }

      function drawBazooka(atk, walk) {
        legs(walk, '#3f4a3a');
        rr(ctx, -9, -32, 18, 22, 5, '#6b6b4a', '#3a3a26', 2);
        cir(ctx, 0, -39, 8, '#e0b48b');
        ctx.beginPath(); ctx.arc(0, -40, 10, Math.PI, Math.PI * 2); ctx.fillStyle = '#4a5a3a'; ctx.fill();
        rr(ctx, -10, -41, 20, 5, 2, '#3a4a2c');
        // 로켓통
        ctx.save();
        ctx.translate(-4, -36);
        ctx.rotate(-0.1 - (atk > 0 ? Math.sin(atk * Math.PI) * 0.12 : 0));
        rr(ctx, -10, -6, 46, 12, 6, '#4a5a3f', '#26301f', 2);
        rr(ctx, 30, -8, 8, 16, 3, '#2c3526');
        cir(ctx, 40, 0, 5, '#ff9a3d');
        ctx.restore();
      }

      function drawTank(atk) {
        // 캐터필러
        rr(ctx, -34, -20, 70, 20, 9, '#3a4234', '#1e241a', 2.5);
        for (var i = 0; i < 5; i++) cir(ctx, -26 + i * 14, -10, 6, '#6b7560', '#2a3226', 1.5);
        // 차체
        poly(ctx, [[-34, -20], [-26, -34], [30, -34], [36, -20]], '#5d6b4a', '#2c3524', 2.5);
        // 포탑
        rr(ctx, -14, -46, 34, 14, 5, '#6b7a56', '#2c3524', 2.5);
        ctx.save();
        ctx.translate(18, -40);
        ctx.rotate(-0.06 - (atk > 0 ? Math.sin(atk * Math.PI) * 0.06 : 0));
        rr(ctx, 0, -4, 34, 8, 3, '#4a5540', '#232c1e', 2);
        rr(ctx, 30, -5, 7, 10, 2, '#8a9070');
        ctx.restore();
        cir(ctx, -6, -40, 4, '#2c3524');
        line(ctx, -14, -46, -14, -56, '#4a5540', 2);
      }

      function drawLaser(atk, walk) {
        legs(walk, '#3a3f6a');
        rr(ctx, -9, -32, 18, 22, 5, '#5a5fa8', '#2b2f5e', 2);
        // 네온 라인
        ctx.globalAlpha = 0.9;
        line(ctx, -9, -27, 9, -27, '#22e3ff', 2);
        ctx.globalAlpha = 1;
        cir(ctx, 0, -39, 8, '#e8ccb0');
        // 헬멧(바이저)
        rr(ctx, -10, -50, 20, 13, 6, '#4a5088', '#232756', 2);
        rr(ctx, -8, -45, 16, 5, 2.5, '#22e3ff');
        // 레이저 소총
        ctx.save();
        ctx.translate(6, -30);
        ctx.rotate(-0.08 - (atk > 0 ? Math.sin(atk * Math.PI) * 0.08 : 0));
        rr(ctx, -6, -3, 34, 6, 3, '#4a5088', '#232756', 1.6);
        rr(ctx, 24, -5, 10, 10, 3, '#2b2f5e', '#22e3ff', 1.4);
        ctx.restore();
      }

      function drawMech(atk, walk) {
        var sw = Math.sin(walk * 7) * 4;
        // 다리
        rr(ctx, -14, -22, 10, 22, 4, '#4a4f86', '#262a52', 2);
        rr(ctx, 4, -22, 10, 22, 4, '#4a4f86', '#262a52', 2);
        rr(ctx, -18, -4, 16, 6, 3, '#3a3f6a');
        rr(ctx, 2, -4, 16, 6, 3, '#3a3f6a');
        // 몸체
        rr(ctx, -18, -58, 36, 36, 9, '#5c62a8', '#262a52', 2.5);
        rr(ctx, -12, -52, 24, 12, 4, '#22e3ff');
        ctx.globalAlpha = 0.55;
        rr(ctx, -10, -50, 20, 8, 3, '#d8fbff');
        ctx.globalAlpha = 1;
        // 어깨
        rr(ctx, -26, -56, 12, 22, 5, '#4a4f86', '#262a52', 2);
        // 머리
        rr(ctx, -10, -74, 20, 16, 6, '#5c62a8', '#262a52', 2);
        rr(ctx, -7, -68, 14, 4, 2, '#ff4fd8');
        // 팔 + 포
        ctx.save();
        ctx.translate(10, -48);
        ctx.rotate(-0.18 - (atk > 0 ? Math.sin(atk * Math.PI) * 0.12 : 0));
        rr(ctx, 0, -6, 34, 12, 5, '#4a4f86', '#262a52', 2);
        cir(ctx, 36, 0, 5, '#22e3ff');
        ctx.restore();
        // 등 추진기
        ctx.globalAlpha = 0.7 + Math.sin(walk * 6) * 0.2;
        poly(ctx, [[-18, -52], [-30, -44], [-18, -40]], '#22e3ff');
        ctx.globalAlpha = 1;
      }

      function drawColossus(atk, walk) {
        var sw = Math.sin(walk * 5) * 4;
        // 다리
        rr(ctx, -20, -26, 14, 26, 6, '#3f3f7a', '#1c1c40', 2.5);
        rr(ctx, 6, -26, 14, 26, 6, '#3f3f7a', '#1c1c40', 2.5);
        // 몸통
        poly(ctx, [[-24, -70], [24, -70], [30, -30], [-30, -30]], '#5a52a8', '#241f52', 3);
        rr(ctx, -14, -62, 28, 16, 6, '#22e3ff');
        ctx.globalAlpha = 0.6;
        rr(ctx, -11, -59, 22, 10, 4, '#e6fcff');
        ctx.globalAlpha = 1;
        // 어깨 골렘
        cir(ctx, -30, -64, 13, '#4a4490', '#241f52', 2.5);
        cir(ctx, 30, -64, 13, '#4a4490', '#241f52', 2.5);
        // 머리
        poly(ctx, [[-13, -70], [0, -92], [13, -70]], '#6a62c0', '#241f52', 2.5);
        cir(ctx, 0, -76, 5, '#ff4fd8');
        // 팔 + 플라즈마
        ctx.save();
        ctx.translate(26, -60);
        ctx.rotate(-0.3 - (atk > 0 ? Math.sin(atk * Math.PI) * 0.2 : 0));
        rr(ctx, 0, -7, 32, 14, 6, '#4a4490', '#241f52', 2.5);
        cir(ctx, 36, 0, 8, '#ff4fd8', '#8a1a70', 2);
        ctx.globalAlpha = 0.5 + Math.sin(walk * 8) * 0.2;
        cir(ctx, 36, 0, 13, 'rgba(255,79,216,.45)');
        ctx.globalAlpha = 1;
        ctx.restore();
        // 코어 발광
        ctx.globalAlpha = 0.4 + Math.sin(walk * 4) * 0.2;
        cir(ctx, 0, -44, 10, 'rgba(34,227,255,.5)');
        ctx.globalAlpha = 1;
      }

      /* ── 투사체 · 이펙트 ─────────────────── */
      function drawProjectiles() {
        for (var i = 0; i < projs.length; i++) {
          var p = projs[i];
          var yoff = p.arc ? -Math.sin(clamp(p.t / 1.1, 0, 1) * Math.PI) * p.arc : 0;
          var y = p.y + yoff;
          var col = p.side === 'p' ? '#ffe27a' : '#ffb3a8';
          if (p.kind === 'stone') { cir(ctx, p.x, y, 4, '#9aa2ad', '#5b6270', 1.4); }
          else if (p.kind === 'arrow') {
            var a = Math.atan2(p.vy, p.vx);
            ctx.save(); ctx.translate(p.x, y); ctx.rotate(a);
            line(ctx, -10, 0, 8, 0, '#7a5230', 2.2);
            poly(ctx, [[8, 0], [2, -3], [2, 3]], '#cfd6e2');
            ctx.restore();
          }
          else if (p.kind === 'bullet') {
            line(ctx, p.x - p.vx * 0.012, y - p.vy * 0.012, p.x, y, '#ffef9a', 2.4);
          }
          else if (p.kind === 'laser' || p.kind === 'plasma') {
            line(ctx, p.x - p.vx * 0.016, y - p.vy * 0.016, p.x, y, p.kind === 'laser' ? '#7df3ff' : '#ff7ae8', 4);
            cir(ctx, p.x, y, 3, '#fff');
          }
          else if (p.kind === 'grenade' || p.kind === 'bomb') {
            cir(ctx, p.x, y, 5, '#3a4a34', '#1f2a1c', 1.6);
          }
          else if (p.kind === 'shell' || p.kind === 'rocket') {
            var a2 = Math.atan2(p.vy, p.vx);
            ctx.save(); ctx.translate(p.x, y); ctx.rotate(a2);
            rr(ctx, -10, -3.5, 20, 7, 3, p.kind === 'rocket' ? '#6b7a56' : '#5a5f6b');
            if (p.kind === 'rocket') { poly(ctx, [[10, -3.5], [18, 0], [10, 3.5]], '#ff9a3d'); }
            ctx.restore();
          }
          else if (p.kind === 'turret') {
            line(ctx, p.x - p.vx * 0.01, y - p.vy * 0.01, p.x, y, p.side === 'p' ? '#ffe27a' : '#ff9a9a', 2.6);
          }
          else { cir(ctx, p.x, y, 4, col); }
        }
      }

      function drawFx() {
        for (var i = 0; i < fx.length; i++) {
          var f = fx[i];
          var k = f.t / f.life;
          if (f.kind === 'boom') {
            var r = (f.r || 50) * (0.35 + k * 1.05);
            ctx.globalAlpha = (1 - k) * 0.9;
            cir(ctx, f.x, f.y - 10, r, 'rgba(255,170,60,.75)');
            cir(ctx, f.x, f.y - 10, r * 0.6, 'rgba(255,240,170,.9)');
            cir(ctx, f.x, f.y - 10, r * 0.28, '#fff');
            ctx.globalAlpha = 1;
          } else if (f.kind === 'beam') {
            ctx.globalAlpha = (1 - k) * 0.85;
            var bw = 16 + k * 40;
            var grd = ctx.createLinearGradient(f.x - bw, 0, f.x + bw, 0);
            grd.addColorStop(0, 'rgba(34,227,255,0)');
            grd.addColorStop(0.5, 'rgba(255,255,255,.95)');
            grd.addColorStop(1, 'rgba(34,227,255,0)');
            ctx.fillStyle = grd;
            ctx.fillRect(f.x - bw, 0, bw * 2, GY);
            ctx.globalAlpha = 1;
          } else if (f.kind === 'dust') {
            ctx.globalAlpha = (1 - k) * 0.8;
            ell(ctx, f.x, f.y, 14 + k * 22, 6 + k * 8, 'rgba(255,255,255,.7)');
            ctx.globalAlpha = 1;
          } else if (f.kind === 'spark') {
            ctx.globalAlpha = 1 - k;
            cir(ctx, f.x, f.y, 5 + k * 10, f.color || '#ffe27a');
            ctx.globalAlpha = 1;
          } else if (f.kind === 'slash') {
            ctx.globalAlpha = (1 - k) * 0.9;
            ctx.strokeStyle = '#fff6c2'; ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(f.x, f.y, 20, -0.9 + k * 0.7, 0.9 + k * 0.7);
            ctx.stroke();
            ctx.globalAlpha = 1;
          } else if (f.kind === 'spawn') {
            ctx.globalAlpha = (1 - k) * 0.7;
            ell(ctx, f.x, GY - 4, 14 + k * 16, 6 + k * 6, f.side === 'p' ? 'rgba(125,243,255,.7)' : 'rgba(255,150,150,.6)');
            ctx.globalAlpha = 1;
          } else if (f.kind === 'basehit') {
            ctx.globalAlpha = (1 - k) * 0.85;
            cir(ctx, f.x, f.y, 18 + k * 30, 'rgba(255,220,120,.8)');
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
            ctx.globalAlpha = 0.9;
            line(ctx, s.x - 30, y - 36, s.x, y, '#ffb15a', 7);
            cir(ctx, s.x, y, 12, '#8a5a3b', '#4a2a18', 2);
            cir(ctx, s.x - 3, y - 3, 5, '#c98a3a');
            ctx.globalAlpha = 1;
            ctx.globalAlpha = 0.5;
            cir(ctx, s.x, GY - 6, s.r * (0.4 + k * 0.5), 'rgba(255,120,60,.32)');
            ctx.globalAlpha = 1;
          } else if (s.kind === 'arrow') {
            for (var a = 0; a < 3; a++) {
              var yy = -20 + k * (GY - 20) + a * 18;
              line(ctx, s.x - 14, yy - 18, s.x, yy, '#ff8a3d', 2.6);
              cir(ctx, s.x, yy, 2.6, '#ffd84a');
            }
          } else if (s.kind === 'shell') {
            var y2 = -20 + k * (GY - 30);
            cir(ctx, s.x, y2, 6, '#4a4f5a', '#23272e', 1.6);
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
            ctx.globalAlpha = 0.35 + k * 0.5;
            ctx.fillStyle = 'rgba(120,240,255,.55)';
            ctx.fillRect(s.x - 6, 0, 12, GY);
            ctx.globalAlpha = 1;
            ctx.globalAlpha = 0.45;
            cir(ctx, s.x, GY - 6, s.r * 0.9, 'rgba(120,240,255,.35)');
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

      /* __AO_HOOK__ */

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
