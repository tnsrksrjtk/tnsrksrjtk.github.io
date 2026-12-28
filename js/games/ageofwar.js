/* 동구 아케이드 — 게임 21: ⚔️ 동구 에이지 오브 워 (6시대 기지 대전 · Canvas 2D) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };

  var W = 1000, H = 560, GY = 478;
  var BX = { p: 116, e: 884 };
  var HALF = 62;
  var SPAWN = { p: 194, e: 806 };
  var LIMIT = 14;
  var MAX_ERA = 5; // 0 원시 ~ 5 우주·은하
  var GAME_SPEED = 0.82; // 전체 진행 속도(유닛·투사체·쿨다운·골드·AI) — 기존보다 약 18% 천천히
  var BEST_KEY = 'best_ageofwar';
  var WINS_KEY = 'aow_wins';

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  /* ── 6시대 데이터 (시대마다 포탑 3종: ⚡속사 / 💥중화력 / 🎯·❄️특수) ── */
  var ROLE_ICON = { rapid: '⚡', splash: '💥', sniper: '🎯', slow: '❄️' };
  var ERAS = [
    {
      name: '원시 시대', short: '원시', icon: '🦴', tint: '#c98a3a',
      base: 1200, need: 420,
      baseName: '뼈 야영지',
      units: [
        { k: 'club', name: '몽둥이 전사', cost: 50, hp: 130, dmg: 13, range: 36, speed: 56, cd: 0.9, kind: 'melee', art: 'club', icon: '🪵', size: 1 },
        { k: 'sling', name: '돌팔매 투척병', cost: 80, hp: 80, dmg: 12, range: 80, speed: 46, cd: 1.35, kind: 'ranged', art: 'sling', icon: '🪨', pkind: 'stone', size: 1 },
        { k: 'mammoth', name: '매머드 기수', cost: 175, hp: 420, dmg: 34, range: 50, speed: 38, cd: 1.45, kind: 'melee', art: 'mammoth', icon: '🦣', splash: 30, size: 1.24 }
      ],
      turrets: [
        { k: 'rapid', name: '뼈 속사 투석기', dmg: 11, range: 250, cd: 0.42, pkind: 'stone' },
        { k: 'splash', name: '바위 투척탑', dmg: 27, range: 255, cd: 1.7, pkind: 'stone', splash: 44 },
        { k: 'slow', name: '얼음 뼈 토템', dmg: 14, range: 272, cd: 1.25, pkind: 'frost', slow: 1.8, splash: 0 }
      ],
      special: { key: 'meteor', name: '운석 낙하', icon: '☄️', cd: 26 }
    },
    {
      name: '중세 기사 시대', short: '중세', icon: '🏰', tint: '#c8324a',
      base: 1800, need: 950,
      baseName: '기사 성채',
      units: [
        { k: 'sword', name: '검방패 보병', cost: 70, hp: 210, dmg: 18, range: 38, speed: 58, cd: 0.85, kind: 'melee', art: 'sword', icon: '🛡️', size: 1 },
        { k: 'archer', name: '장궁수', cost: 100, hp: 110, dmg: 16, range: 95, speed: 50, cd: 1.45, kind: 'ranged', art: 'archer', icon: '🏹', pkind: 'arrow', size: 1 },
        { k: 'knight', name: '중장 기병', cost: 230, hp: 560, dmg: 40, range: 50, speed: 64, cd: 1.3, kind: 'melee', art: 'knight', icon: '🐎', splash: 18, size: 1.13 }
      ],
      turrets: [
        { k: 'rapid', name: '연노 속사탑', dmg: 14, range: 262, cd: 0.36, pkind: 'arrow' },
        { k: 'splash', name: '발리스타 중노포', dmg: 39, range: 270, cd: 1.75, pkind: 'bolt', splash: 40 },
        { k: 'sniper', name: '장궁 망루', dmg: 33, range: 336, cd: 1.45, pkind: 'arrow', splash: 0 }
      ],
      special: { key: 'arrows', name: '불화살 비', icon: '🔥', cd: 28 }
    },
    {
      name: '근대 화약 시대', short: '근대', icon: '💣', tint: '#d9a13b',
      base: 2500, need: 1700,
      baseName: '화약 요새',
      units: [
        { k: 'musket', name: '머스킷 총병', cost: 110, hp: 250, dmg: 26, range: 105, speed: 52, cd: 1.5, kind: 'ranged', art: 'musket', icon: '💂', pkind: 'bullet', size: 1 },
        { k: 'grenadier', name: '척탄병', cost: 150, hp: 220, dmg: 30, range: 118, speed: 48, cd: 1.9, kind: 'ranged', art: 'grenadier', icon: '💣', pkind: 'grenade', splash: 42, size: 1 },
        { k: 'cannon', name: '야포 · 기갑', cost: 280, hp: 620, dmg: 62, range: 130, speed: 34, cd: 2.5, kind: 'ranged', art: 'cannon', icon: '💥', pkind: 'shell', splash: 60, size: 1.14 }
      ],
      turrets: [
        { k: 'rapid', name: '개틀링 머스킷탑', dmg: 20, range: 282, cd: 0.3, pkind: 'bullet' },
        { k: 'splash', name: '대포 포탑', dmg: 54, range: 292, cd: 1.8, pkind: 'shell', splash: 55 },
        { k: 'sniper', name: '철갑 저격포', dmg: 78, range: 366, cd: 2.2, pkind: 'shell', splash: 0 }
      ],
      special: { key: 'barrage', name: '함포 일제 포격', icon: '💥', cd: 30 }
    },
    {
      name: '현대 밀리터리 시대', short: '현대', icon: '🪖', tint: '#4f7d3a',
      base: 3300, need: 2600,
      baseName: '밀리터리 기지',
      units: [
        { k: 'rifle', name: '돌격소총병', cost: 135, hp: 320, dmg: 22, range: 110, speed: 56, cd: 0.55, kind: 'ranged', art: 'rifle', icon: '🪖', pkind: 'bullet', size: 1 },
        { k: 'bazooka', name: '바주카 · 저격병', cost: 185, hp: 260, dmg: 70, range: 142, speed: 46, cd: 1.9, kind: 'ranged', art: 'bazooka', icon: '🚀', pkind: 'rocket', splash: 45, size: 1 },
        { k: 'tank', name: '전차', cost: 340, hp: 1150, dmg: 85, range: 132, speed: 38, cd: 2.1, kind: 'ranged', art: 'tank', icon: '🛞', pkind: 'shell', splash: 70, size: 1.24 }
      ],
      turrets: [
        { k: 'rapid', name: '기관포 포탑', dmg: 24, range: 302, cd: 0.2, pkind: 'bullet' },
        { k: 'splash', name: '유탄 발사기', dmg: 60, range: 292, cd: 1.6, pkind: 'grenade', splash: 60 },
        { k: 'sniper', name: '미사일 포대', dmg: 108, range: 384, cd: 2.6, pkind: 'rocket', splash: 38 }
      ],
      special: { key: 'bombing', name: '전투기 융단폭격', icon: '✈️', cd: 32 }
    },
    {
      name: '미래 사이버 시대', short: '미래', icon: '🌌', tint: '#22e3ff',
      base: 4200, need: 4200,
      baseName: '사이버 요새',
      units: [
        { k: 'laser', name: '레이저 병사', cost: 165, hp: 400, dmg: 30, range: 118, speed: 58, cd: 0.5, kind: 'ranged', art: 'laser', icon: '🔫', pkind: 'laser', size: 1 },
        { k: 'mech', name: '메카 슈트', cost: 230, hp: 680, dmg: 52, range: 130, speed: 50, cd: 1.1, kind: 'ranged', art: 'mech', icon: '🤖', pkind: 'plasma', splash: 30, size: 1.08 },
        { k: 'colossus', name: '플라즈마 거신', cost: 430, hp: 1800, dmg: 140, range: 148, speed: 36, cd: 2.2, kind: 'ranged', art: 'colossus', icon: '👾', pkind: 'plasma', splash: 90, size: 1.45 }
      ],
      turrets: [
        { k: 'rapid', name: '펄스 레이저탑', dmg: 32, range: 318, cd: 0.18, pkind: 'laser' },
        { k: 'splash', name: '플라즈마 캐논탑', dmg: 92, range: 314, cd: 1.5, pkind: 'plasma', splash: 62 },
        { k: 'slow', name: '테슬라 EMP 타워', dmg: 30, range: 352, cd: 0.9, pkind: 'tesla', slow: 1.9, splash: 30 }
      ],
      special: { key: 'orbital', name: '궤도 레이저 폭격', icon: '🛰️', cd: 34 }
    },
    {
      name: '우주·은하 시대', short: '우주', icon: '🪐', tint: '#a78bfa',
      base: 5200, need: 99999,
      baseName: '은하 정거장 코어',
      units: [
        { k: 'saber', name: '광선검 성기사', cost: 250, hp: 1000, dmg: 92, range: 42, speed: 66, cd: 0.72, kind: 'melee', art: 'saber', icon: '🗡️', splash: 22, size: 1 },
        { k: 'starsniper', name: '성간 저격병', cost: 320, hp: 650, dmg: 155, range: 158, speed: 52, cd: 1.35, kind: 'ranged', art: 'starsniper', icon: '🔭', pkind: 'pulse', size: 1 },
        { k: 'cruiser', name: '미니 우주전함', cost: 580, hp: 2600, dmg: 180, range: 162, speed: 42, cd: 1.7, kind: 'ranged', art: 'cruiser', icon: '🚀', pkind: 'turbo', splash: 75, size: 1.5 }
      ],
      turrets: [
        { k: 'rapid', name: '광자 속사포', dmg: 46, range: 332, cd: 0.16, pkind: 'laser' },
        { k: 'splash', name: '플라즈마 폭격포', dmg: 128, range: 332, cd: 1.5, pkind: 'plasma', splash: 68 },
        { k: 'slow', name: '중력장 발생기', dmg: 44, range: 372, cd: 1.0, pkind: 'grav', slow: 2.1, splash: 26 }
      ],
      special: { key: 'blackhole', name: '블랙홀', icon: '🕳️', cd: 38 }
    }
  ];

  /* 2026-12-19 난이도 재조정: 고급은 골드·생산·진화·포탑·필살기를 대폭 강화, 초급·중급도 전반적으로 살짝 상향.
     2026-12-27 동규 님 요청: "초급인데도 좀 어려워 — 초급은 상대편 포탑하고 필살기 사용을 줄이고, 지금 초급의 포탑·필살기는 고급 수준"
     → 적 포탑·필살기만 난이도별로 다시 분리했다. 초급은 아주 약하고 드물게, 중급은 그 중간, 고급은 기존 고급의 매서운 포탑·필살기 유지.
     gold=적 골드 수입 배율 · spawn=유닛 생산 간격(작을수록 빠름) · evoMul=진화 필요 XP 배율(작을수록 빠름) · evoWait=진화 대기 초
     stat=적 유닛 능력치 배율 · baseMul=적 기지 체력 배율 · turMul=적 포탑 건설 주기 배율(작을수록 자주 지음)
     turChance=위협 없을 때 포탑 건설 확률 · turMax=초반 동시 적 포탑 수 상한 · turMaxLate=진화 후 상한 · turGrowEra=상한이 늘어나는 적 시대
     turMaxLv=적 포탑 최대 레벨(초반) · turMaxLvLate=상한이 늘어난 뒤 최대 레벨 · turDmg=적 포탑 피해 배율 · turCd=적 포탑 발사 간격 배율(클수록 느림)
     spCd=적 필살기 쿨타임 배율(초기 대기 22초×배율, 사용 후 시대 쿨타임×배율) · spMin=필살기 사용 최소 아군 수 · spDmg=적 필살기 피해 배율
     wave=몰아치기 주기(초) · burst=몰아치기 병력 수
     2026-12-28 동규 님 요청: "중급은 적능력치를 아주 약간만 올리고 고급은 약간 내려줘 — 편차가 심한거 같은데"
     → 중급은 소폭 상향·고급은 소폭 하향해 초급~중급~고급 사이를 부드러운 계단 곡선으로 완화했다(초급은 그대로 유지). */
  var DIFFS = {
    easy: { label: '초급', gold: 0.86, spawn: 2.35, evoMul: 1.32, evoWait: 5.0, stat: 0.92, baseMul: 0.94, turMul: 5.4, spCd: 4.4, wave: 46, burst: 2, turChance: 0.32, spMin: 5, turMax: 1, turMaxLate: 2, turGrowEra: 2, turMaxLv: 1, turMaxLvLate: 2, turDmg: 0.55, turCd: 1.1, spDmg: 0.45 },
    mid: { label: '중급', gold: 1.28, spawn: 1.48, evoMul: 0.86, evoWait: 1.4, stat: 1.11, baseMul: 1.05, turMul: 1.5, spCd: 1.65, wave: 29, burst: 3, turChance: 0.68, spMin: 3, turMax: 2, turMaxLate: 3, turGrowEra: 1, turMaxLv: 3, turMaxLvLate: 3, turDmg: 0.84, turCd: 1.1, spDmg: 0.76 },
    hard: { label: '고급', gold: 1.6, spawn: 1.12, evoMul: 0.68, evoWait: 0.6, stat: 1.19, baseMul: 1.11, turMul: 0.75, spCd: 1.1, wave: 24, burst: 4, turChance: 0.82, spMin: 2, turMax: 4, turMaxLate: 4, turGrowEra: 0, turMaxLv: 3, turMaxLvLate: 3, turDmg: 0.94, turCd: 1.0, spDmg: 0.9 }
  };

  var SLOT_COST = [150, 210, 280, 360];        // 층별 포탑 설치 비용 (1층→4층)
  var TURRET_MAX = 3;
  /* ── 기지 층수(방어구 높이) 확장 — 원작 Age of War 감성 ──
     기지를 골드로 위층까지 확장하고, 높은 층에 단 포탑일수록 사거리가 길어진다. */
  var MAX_FLOORS = 4;
  var FLOOR_COST = [0, 240, 430, 660];        // n층으로 기지 확장 비용 (인덱스 = 늘어날 층)
  var FLOOR_ROLE = [0, 1, 2, 2];              // 층별 포탑 역할 (시대 turrets 배열 인덱스: 속사/중화력/특수)
  var FLOOR_RANGE_MUL = [0.70, 0.86, 1.05, 1.28]; // 낮은 층은 짧게 · 중간 층은 중간 · 높은 층은 멀리
  var FLOOR_SURF = [84, 166, 248, 330];       // 층별 포탑이 올라앉는 높이 (지면 기준 px)
  var FLOOR_DX = [-20, 18, -14, 12];          // 층별 좌우 엇갈림 (탑 위로 솟는 모양)
  var FLOOR_HW = [68, 58, 48, 40];            // 층별 발코니 반폭
  var TOWER_PAL = [
    { wall: ['#b07a3e', '#8a5c30', '#6a4522'], edge: '#42280f', lip: '#c8924a', lipEdge: '#4a2e14', trim: '#e8dcc0', glow: '#ffb347' },
    { wall: ['#d7d2c4', '#b6b0a0', '#8a857a'], edge: '#55514a', lip: '#ded9cc', lipEdge: '#5a564e', trim: '#ffd84a', glow: '#ffcf6a' },
    { wall: ['#c98a5e', '#b06a44', '#7a4428'], edge: '#4a2a12', lip: '#c9bfa8', lipEdge: '#5a3014', trim: '#ffd84a', glow: '#ffb347' },
    { wall: ['#a7af9e', '#8a9382', '#5c6456'], edge: '#2f3628', lip: '#96a08c', lipEdge: '#3e4638', trim: '#ffd84a', glow: '#7df3ff' },
    { wall: ['#7a83c8', '#4f5698', '#2a2e5e'], edge: '#161a44', lip: '#7a83c8', lipEdge: '#1c2050', trim: '#22e3ff', glow: '#22e3ff' },
    { wall: ['#7e88d8', '#4a519e', '#272a5e'], edge: '#14163e', lip: '#a3adf0', lipEdge: '#1a1c46', trim: '#a78bfa', glow: '#7df3ff' }
  ];

  /* ── 화면 팔레트 ─────────────────────────────── */
  var SKY = [
    ['#8fd0ff', '#ffe6b8', '#ffd7a0'],
    ['#a9cffb', '#ffe0c6', '#f7c98f'],
    ['#c3d9ef', '#ffe3bd', '#e8c69a'],
    ['#b9cbe0', '#f2e2c9', '#d9c9a8'],
    ['#b7c4ff', '#d9c7ff', '#a9b6ff'],
    ['#0a0e2e', '#241a5e', '#4a2a7a']
  ];
  var GROUND_C = [
    ['#9c7a4d', '#6b512f'],
    ['#8d9857', '#5f6a3a'],
    ['#948c66', '#625c3c'],
    ['#83857a', '#56584e'],
    ['#616692', '#3d4265'],
    ['#6f74a8', '#2a2d55']
  ];
  var RIDGE_C = [
    ['#8fb98a', '#6f9a70'],
    ['#8aa07a', '#6b8160'],
    ['#a5a389', '#82806a'],
    ['#9aa3ad', '#7a828c'],
    ['#8f96cf', '#6b72ad'],
    ['#3c3a82', '#25255c']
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
    desc: '원시 매머드 기수부터 우주 미니 우주전함·블랙홀까지 — 6개 시대로 진화하며 유닛·포탑·필살기를 키워 적 기지를 파괴하라! 정통 횡스크롤 기지 대전 전략.',
    bestKey: BEST_KEY,
    formatBest: function (v) {
      if (v === null || v === undefined) return '-';
      return '최단 ' + Arcade.fmtTime(v);
    },
    controls: '1·2·3 유닛 생산 · 4 포탑 · 5 기지 확장(층 높이↑) · Space/Q 필살기 · E 시대 진화 (높은 층 포탑일수록 사거리 ↑)',
    mount: function (root) {
      var unitRows = ERAS[0].units;
      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>⚔️ 동구 에이지 오브 워</h1>' +
              '<p class="sub">원시 → 우주·은하 6개 시대. 유닛·포탑·필살기를 진화시켜 적 기지를 무너뜨려라!</p>' +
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
                '<button class="btn ao-tbtn ao-basebtn" type="button" id="ao-baseup">🏰 기지 확장 (5)</button>' +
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
              '<span class="kbd">1</span><span class="kbd">2</span><span class="kbd">3</span> 유닛 · <span class="kbd">4</span> 포탑 · <span class="kbd">5</span> 기지 확장 · ' +
              '<span class="kbd">Space</span>/<span class="kbd">Q</span> 필살기 · <span class="kbd">E</span> 시대 진화 — ' +
              '기지를 위로 확장해 높은 층에 포탑을 달면 사거리가 더 멀리 나가요!' +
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
      var baseBtn = $('ao-baseup');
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
      var tur = { p: [null, null, null, null], e: [null, null, null, null] };
      var diff = 'easy'; // 2026-12-27 수정: 화면에 초급 버튼이 켜져 있는데 실제로는 중급으로 시작되던 불일치를 바로잡음(기본 = 초급)
      var destroyed = false;
      var raf = 0, lastTs = 0, hudAcc = 0, bannerT = 0;
      var ac = new AbortController();

      var storedBest = Arcade.storage.get(BEST_KEY, null);
      var best = (storedBest === null || storedBest === undefined) ? null : Number(storedBest);
      if (best !== null && !isFinite(best)) best = null;
      var wins = Number(Arcade.storage.get(WINS_KEY, 0)) || 0;

      /* ── 기지 층수·포탑 도우미 ─────────────────── */
      function floorCount(side) { return side === 'p' ? st.floorP : st.floorE; }
      function baseMaxFor(side, era) {
        var base = ERAS[era].base * (side === 'e' ? DIFFS[diff].baseMul : 1);
        var fl = side === 'e' ? st.floorE : st.floorP;
        return Math.round(base * (1 + 0.10 * (fl - 1)));
      }
      function turretDef(era, floor) {
        var defs = ERAS[era].turrets;
        return defs[FLOOR_ROLE[floor]] || defs[0];
      }
      function turretRange(era, floor) {
        return Math.round(turretDef(era, floor).range * FLOOR_RANGE_MUL[floor]);
      }
      function turretPos(side, floor, era) {
        var dx = FLOOR_DX[floor] || 0;
        return { x: BX[side] + (side === 'p' ? dx : -dx), y: GY - (FLOOR_SURF[floor] + 45) };
      }

      /* ── 상태 초기화 ─────────────────────────── */
      function newGame() {
        var d = DIFFS[diff];
        st = {
          gold: 130, xp: 0, era: 0, goldE: 120, goldD: 30, aiXp: 0, eraE: 0,
          time: 0, spCd: 10, aiSpCd: 22 * d.spCd, over: false, win: null,
          aiTimer: d.spawn * 2.4, aiTurT: 4 + d.turMul * 6, aiEvoT: 0, aiWaveT: Math.min(18, d.wave * 0.6), evoFlash: 0,
          killsP: 0, killsE: 0, dmgDealt: 0,
          floorP: 1, floorE: 1
        };
        units = []; projs = []; fx = []; floats = []; strikes = [];
        my.max = baseMaxFor('p', 0); my.hp = my.max; my.flash = 0;
        en.max = baseMaxFor('e', 0); en.hp = en.max; en.flash = 0;
        tur.p = [null, null, null, null]; tur.e = [null, null, null, null];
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

      // 키 4·상단 포탑 버튼이 지금 실행할 동작: 빈 층 설치 → 가장 낮은 레벨 업그레이드 → 없으면 null(모두 MAX)
      function nextTurretMove() {
        for (var fi = 0; fi < st.floorP; fi++) {
          if (!tur.p[fi]) return { i: fi, kind: 'build', cost: SLOT_COST[fi] };
        }
        var bestI = -1, bestLv = TURRET_MAX;
        for (var k = 0; k < st.floorP; k++) {
          if (tur.p[k] && tur.p[k].lv < TURRET_MAX && tur.p[k].lv < bestLv) { bestLv = tur.p[k].lv; bestI = k; }
        }
        if (bestI >= 0) return { i: bestI, kind: 'upgrade', cost: turretUpCost(bestI) };
        return null;
      }

      function renderSlots() {
        slotsEl.style.gridTemplateColumns = 'repeat(' + MAX_FLOORS + ', 1fr)';
        var html = '';
        var costStyle = 'display:block;font-size:10px;line-height:1.15;white-space:nowrap;';
        for (var i = 0; i < MAX_FLOORS; i++) {
          var fl = (i + 1) + '층';
          var t = tur.p[i];
          if (i >= st.floorP) {
            // 아직 열지 않은 층: 잠금 표시 (기지 확장 5번으로 열림)
            html += '<button class="ao-slot locked" type="button" data-slot="' + i + '" title="' + fl + ' — 잠김 · 기지 확장(5) 후 열림" style="opacity:.42;border-style:dashed;cursor:default">' +
              '<span class="ao-slot-txt">' + fl + ' 🔒</span></button>';
            continue;
          }
          var def = turretDef(st.era, i);
          var ico = ROLE_ICON[def.k] || '🛠️';
          var rg = turretRange(st.era, i);
          if (!t) {
            html += '<button class="ao-slot empty" type="button" data-slot="' + i + '" title="' + fl + ' · ' + def.name + ' — 설치 ' + SLOT_COST[i] + ' 골드 · 사거리 ' + rg + ' (높은 층일수록 길음)">' +
              '<span class="ao-slot-ico">' + ico + '</span>' +
              '<span class="ao-slot-txt">' + fl + '</span>' +
              '<span class="ao-slot-cost" style="' + costStyle + '">' + SLOT_COST[i] + '💰</span></button>';
          } else if (t.lv >= TURRET_MAX) {
            html += '<button class="ao-slot lv" type="button" data-slot="' + i + '" title="' + fl + ' · ' + def.name + ' Lv.' + t.lv + ' — 사거리 ' + rg + ' · 최고 레벨(MAX) · Shift/우클릭하면 철거">' +
              '<span class="ao-slot-ico">' + ico + '</span>' +
              '<span class="ao-slot-txt">' + fl + ' Lv.' + t.lv + '</span>' +
              '<span class="ao-slot-cost" style="' + costStyle + '">MAX</span></button>';
          } else {
            html += '<button class="ao-slot lv" type="button" data-slot="' + i + '" title="' + fl + ' · ' + def.name + ' Lv.' + t.lv + ' — 사거리 ' + rg + ' · 누르면 업그레이드 (' + turretUpCost(i) + ' 골드 → Lv.' + (t.lv + 1) + '), Shift/우클릭하면 철거">' +
              '<span class="ao-slot-ico">' + ico + '</span>' +
              '<span class="ao-slot-txt">' + fl + ' Lv.' + t.lv + '</span>' +
              '<span class="ao-slot-cost" style="' + costStyle + '">' + turretUpCost(i) + '💰</span></button>';
          }
        }
        slotsEl.innerHTML = html;
      }

      function updateHud(force) {
        if (!st) return;
        goldEl.textContent = Math.floor(st.gold);
        var need = ERAS[st.era].need;
        if (st.era >= MAX_ERA) xpEl.textContent = 'MAX';
        else xpEl.textContent = Math.floor(st.xp) + '/' + need;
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
        if (st.era >= MAX_ERA) {
          evolveBtn.textContent = '🪐 최종 시대 도달';
          evolveBtn.classList.add('ao-max');
          evolveBtn.disabled = true;
        } else {
          evolveBtn.classList.remove('ao-max');
          var pct = clamp(st.xp / need * 100, 0, 100);
          evolveBtn.textContent = '⬆️ 시대 진화 (E) · XP ' + Math.floor(pct) + '%';
          evolveBtn.disabled = st.xp < need;
        }
        // 포탑 — 4번 키로 바로 실행될 다음 동작의 비용까지 표시
        var mv = nextTurretMove();
        if (!mv) {
          turretBtn.textContent = '🔨 모든 포탑 MAX';
          turretBtn.classList.remove('poor');
        } else if (mv.kind === 'build') {
          turretBtn.textContent = '🔨 ' + (mv.i + 1) + '층 포탑 설치 · ' + mv.cost + '💰 (4)';
          turretBtn.classList.toggle('poor', st.gold < mv.cost);
        } else {
          turretBtn.textContent = '🔨 ' + (mv.i + 1) + '층 포탑 업그레이드 · ' + mv.cost + '💰 (4)';
          turretBtn.classList.toggle('poor', st.gold < mv.cost);
        }
        // 기지 확장
        if (st.floorP >= MAX_FLOORS) {
          baseBtn.textContent = '🏰 기지 최고 층수 (4층)';
          baseBtn.classList.add('poor');
          baseBtn.disabled = true;
        } else {
          var fc = FLOOR_COST[st.floorP];
          baseBtn.disabled = st.over;
          baseBtn.textContent = '🏰 기지 확장 → ' + (st.floorP + 1) + '층 (' + fc + '💰 · 5)';
          baseBtn.classList.toggle('poor', st.gold < fc);
        }
        renderSlotState();
      }

      var slotStateCache = '';
      function renderSlotState() {
        var arr = tur.p;
        var sig = arr.map(function (t) { return t ? t.lv : 0; }).join(',') + '|' + st.gold + '|' + st.floorP;
        if (sig === slotStateCache) return;
        slotStateCache = sig;
        Array.prototype.forEach.call(slotsEl.querySelectorAll('.ao-slot'), function (b) {
          var i = Number(b.getAttribute('data-slot'));
          if (i >= st.floorP) return;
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
        if (st.era >= MAX_ERA) return;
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
          cost: def.cost, cdT: 0.45, atk: 0, walk: Math.random() * 3, hitT: 0, t: 0, dead: false, slowT: 0, pullT: 0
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
        SND.play('spawn');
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
          if (u.slowT > 0) u.slowT = Math.max(0, u.slowT - dt);
          if (u.pullT > 0) u.pullT = Math.max(0, u.pullT - dt);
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
        var slow = u.slowT > 0 ? 0.5 : 1;
        u.x += dir * u.speed * slow * dt;
        u.walk += dt * 1.05;
        // 기지 앞을 넘어서지 않도록
        var front = u.side === 'p' ? BX.e - HALF - 2 : BX.p + HALF + 2;
        if (u.side === 'p') u.x = Math.min(u.x, front);
        else u.x = Math.max(u.x, front);
      }

      function doAttack(u, tgt, atBase) {
        var SNDK = u.kind === 'melee' ? 'slash' : (u.pkind === 'bullet' ? 'gun' : u.pkind === 'laser' ? 'laser' : u.pkind === 'plasma' ? 'plasma' : u.pkind === 'pulse' || u.pkind === 'turbo' ? 'laser' : u.pkind === 'rocket' ? 'missile' : u.pkind === 'arrow' || u.pkind === 'bolt' ? 'arrow' : u.pkind === 'grenade' ? 'cannon' : u.pkind === 'stone' ? 'whoosh' : 'cannon');
        if (u.side === 'p') SND.play(SNDK);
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
        var tx, ty, ang;
        if (atBase) {
          // 기지 타격: 총구가 기지 벽을 넘어서 있어도 항상 정면(+dir)으로 발사
          tx = fx0 + dir * 120; ty = GY - 44;
          ang = Math.atan2(ty - fy0, dir * 120);
        } else {
          tx = tgt.x; ty = unitMidY(tgt);
          ang = Math.atan2(ty - fy0, tx - fx0);
        }
        if (u.pkind !== 'stone' && u.pkind !== 'grenade' && u.pkind !== 'arrow') {
          fx.push({ kind: 'muzzle', x: fx0, y: fy0, t: 0, life: 0.11, dir: dir, pkind: u.pkind, size: u.size });
        }
        var sp = u.pkind === 'shell' ? 400 : u.pkind === 'rocket' ? 470 : u.pkind === 'laser' ? 1150 : u.pkind === 'pulse' ? 1500 : u.pkind === 'turbo' ? 920 : 640;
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
          st.goldD = Math.min(9999, st.goldD + reward * 0.5); // 적 처치 보상 일부는 적 기지 방어 기금으로
          if (st.eraE < MAX_ERA) st.aiXp += xp;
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
        if (!st || st.over || st.era >= MAX_ERA) return false;
        SND.play('evolve');
        var need = ERAS[st.era].need;
        if (st.xp < need) { flashBanner('⚡ XP가 아직 부족해요 (' + Math.floor(st.xp) + '/' + need + ')', 1.3); return false; }
        var prev = my.max;
        st.era++;
        st.xp = 0;
        my.max = baseMaxFor('p', st.era);
        my.hp = Math.min(my.max, my.hp + (my.max - prev) * 0.9 + 80);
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
        if (st.eraE >= MAX_ERA) return;
        SND.play('alert');
        var prev = en.max;
        st.eraE++;
        st.aiXp = 0;
        st.aiEvoT = 0;
        en.max = baseMaxFor('e', st.eraE);
        en.hp = Math.min(en.max, en.hp + (en.max - prev) * 0.9 + 80);
        fx.push({ kind: 'evolve', x: BX.e, y: GY - 70, t: 0, life: 1.0, side: 'e' });
        flashBanner('⚠️ 적 기지가 ' + ERAS[st.eraE].name + '(으)로 진화했습니다!', 1.8);
      }

      /* ── 필살기 (유닛 전용 · 기지 무적) ─────── */
      function castSpecial() { return castSpecialSide('p'); }

      function castSpecialSide(side) {
        if (!st || st.over) return false;
        var isP = side === 'p';
        if (isP) {
          if (st.spCd > 0.05) { flashBanner('⏳ 필살기 쿨타임 ' + Math.ceil(st.spCd) + '초', 1.0); return false; }
        } else if (st.aiSpCd > 0.05) return false;
        var eraI = isP ? st.era : st.eraE;
        var sp = ERAS[eraI].special;
        if (isP) { st.spCd = sp.cd; st.evoFlash = 0.5; }
        else st.aiSpCd = sp.cd * DIFFS[diff].spCd;
        SND.play(sp.key === 'blackhole' ? 'blackhole' : sp.key === 'arrows' ? 'arrow' : sp.key === 'meteor' ? 'special' : 'cannon');   // 필살기!
        var mx = function (x) { return isP ? x : W - x; };
        var i, n, x0;
        // 2026-12-19 동규 님 요청: 필살기는 적 기지에 피해를 주지 않고(양쪽 기지 모두 무적) 비워 두며,
        // 유닛 타격 범위는 넓히고 데미지는 조금만 낮춘다.
        if (sp.key === 'meteor') {
          for (i = 0; i < 5; i++) pushStrike(mx(rnd(BX.e - 310, BX.e - 40)), i * 0.24, 'meteor', 105, 128, 0.55, side);
        } else if (sp.key === 'arrows') {
          for (i = 0; i < 7; i++) {
            n = 3 + Math.floor(Math.random() * 2);
            for (var j = 0; j < n; j++) {
              x0 = rnd(BX.e - 400, BX.e - 40);
              pushStrike(mx(x0), 0.15 + i * 0.26 + j * 0.05, 'arrow', 30, 74, 0.32, side);
            }
          }
        } else if (sp.key === 'barrage') {
          for (i = 0; i < 6; i++) pushStrike(mx(BX.e - 50 - i * 58), i * 0.22, 'shell', 150, 148, 0.5, side);
        } else if (sp.key === 'bombing') {
          for (i = 0; i < 9; i++) pushStrike(mx(BX.e - 30 - i * 40 + rnd(-14, 14)), 0.3 + i * 0.18, 'bomb', 132, 138, 0.42, side);
        } else if (sp.key === 'orbital') {
          for (i = 0; i < 3; i++) pushStrike(mx(BX.e - 90 - i * 110), 0.25 + i * 0.3, 'orbital', 264, 134, 0.4, side);
        } else if (sp.key === 'blackhole') {
          // 상대 병사 무리 한가운데에 소용돌이치는 블랙홀을 연다 (기지는 끌지도 않는다)
          var sum = 0, cnt = 0, foeSide = isP ? 'e' : 'p';
          for (i = 0; i < units.length; i++) {
            var v = units[i];
            if (v.dead || v.side !== foeSide) continue;
            sum += v.x; cnt++;
          }
          var hx = cnt > 0 ? sum / cnt : (isP ? BX.e - 150 : BX.p + 150);
          hx = isP ? clamp(hx, 230, BX.e - 150) : clamp(hx, BX.p + 150, W - 230);
          strikes.push({ kind: 'blackhole', side: side, x: hx, t: 0.45, fall: 0.45, age: 0, life: 3.6, r: 300, dmg: 68 * (side === 'e' ? DIFFS[diff].spDmg : 1), tickT: 0.1, tick: 0.2 });
          fx.push({ kind: 'spawn', x: hx, y: GY - 70, t: 0, life: 0.5, side: side });
        }
        if (isP) { flashBanner(sp.icon + ' ' + sp.name + '!', 1.4); updateHud(); }
        else flashBanner('⚠️ 적 기지의 ' + sp.icon + ' ' + sp.name + '!', 1.4);
        return true;
      }

      function pushStrike(x, delay, kind, dmg, r, fall, side) {
        // 2026-12-27: 적 기지 필살기는 난이도별 피해 배율(초급 45% · 중급 72% · 고급 100%)을 곱한다. 내 필살기는 그대로.
        var sd = side || 'p';
        var mul = sd === 'e' ? DIFFS[diff].spDmg : 1;
        strikes.push({ x: clamp(x, 40, W - 40), t: delay, fall: fall || 0.4, kind: kind, dmg: dmg * mul, r: r, side: sd });
      }

      function updateStrikes(dt) {
        for (var i = strikes.length - 1; i >= 0; i--) {
          var s = strikes[i];
          var side = s.side || 'p';
          var foe = side === 'p' ? 'e' : 'p';
          if (s.kind === 'blackhole') {
            if (s.t > 0) { s.t -= dt; continue; }
            s.age += dt;
            // 강한 중력으로 적 병사들을 중심으로 끌어당긴다
            for (var h = 0; h < units.length; h++) {
              var hu = units[h];
              if (hu.dead || hu.side !== foe) continue;
              var hd = hu.x - s.x;
              var ad = Math.abs(hd);
              if (ad > s.r) continue;
              var pull = 80 + 190 * (1 - ad / s.r);
              hu.x -= clamp(hd, -pull * dt, pull * dt);
              hu.pullT = 0.12;
            }
            s.tickT -= dt;
            if (s.tickT <= 0) {
              s.tickT = s.tick;
              for (var k = 0; k < units.length; k++) {
                var ku = units[k];
                if (ku.dead || ku.side !== foe) continue;
                var kd = Math.abs(ku.x - s.x);
                if (kd <= s.r) damageUnit(ku, s.dmg * (0.65 + 0.55 * (1 - kd / s.r)), side);
              }
              fx.push({ kind: 'spark', x: s.x + rnd(-34, 34), y: GY - 70 + rnd(-34, 34), t: 0, life: 0.22, color: '#c9a6ff' });
            }
            if (s.age >= s.life) {
              fx.push({ kind: 'boom', x: s.x, y: GY - 60, t: 0, life: 0.5, r: 150 });
              strikes.splice(i, 1);
            }
            continue;
          }
          s.t -= dt;
          if (s.t > 0) continue;
          // 착탄 — 상대 유닛(병사)에게만 피해, 상대 기지 HP는 절대 깎지 않는다
          for (var j = 0; j < units.length; j++) {
            var u2 = units[j];
            if (u2.dead || u2.side !== foe) continue;
            if (Math.abs(u2.x - s.x) <= s.r + 10 * u2.size) damageUnit(u2, s.dmg, side);
          }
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
        if (i < 0 || i >= st.floorP) { flashBanner('🏰 먼저 기지를 확장해 층을 늘리세요 (5)', 1.1); return false; }
        var t = tur.p[i];
        var cost = turretUpCost(i);
        if (t && t.lv >= TURRET_MAX) { flashBanner('🔧 포탑이 최고 레벨이에요', 1.0); return false; }
        if (st.gold < cost) { flashBanner('💰 골드가 부족해요 (필요 ' + cost + ')', 1.1); return false; }
        st.gold -= cost;
        SND.play(t ? 'upgrade' : 'build');
        if (t) t.lv++;
        else tur.p[i] = { lv: 1, cd: 0.4, ang: 0 };
        var tp = turretPos('p', i, st.era);
        fx.push({ kind: 'spawn', x: tp.x, y: tp.y, t: 0, life: 0.4, side: 'p' });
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

      /* ── 기지 확장: 위로 층을 올려 방어구 높이를 높인다 ── */
      function expandBase(side) {
        if (!st || st.over) return false;
        var isP = side !== 'e';
        var fl = floorCount(side);
        if (fl >= MAX_FLOORS) {
          if (isP) flashBanner('🏰 기지가 이미 최고 층수(4층)예요', 1.0);
          return false;
        }
        var cost = FLOOR_COST[fl];
        if (isP) {
          if (st.gold < cost) { flashBanner('💰 골드가 부족해요 (기지 확장 ' + cost + ' 필요)', 1.1); return false; }
          st.gold -= cost;
          st.floorP++;
          var prev = my.max;
          my.max = baseMaxFor('p', st.era);
          my.hp = Math.min(my.max, my.hp + (my.max - prev) + 40);
          SND.play('build');
          flashBanner('🏰 기지 확장! ' + st.floorP + '층 개방 — ' + st.floorP + '층 포탑은 사거리 ' + turretRange(st.era, st.floorP - 1) + ', 높은 층일수록 멀리!', 1.9);
          renderSlots();
          updateHud(true);
        } else {
          if (st.goldE < cost) return false;
          st.goldE -= cost;
          st.floorE++;
          var prevE = en.max;
          en.max = baseMaxFor('e', st.eraE);
          en.hp = Math.min(en.max, en.hp + (en.max - prevE) + 40);
          flashBanner('⚠️ 적 기지가 ' + st.floorE + '층으로 확장됐습니다!', 1.4);
        }
        fx.push({ kind: 'evolve', x: BX[side], y: GY - 70, t: 0, life: 0.8, side: side });
        return true;
      }

      var TURRET_SPD = { bullet: 860, laser: 1100, plasma: 640, shell: 560, arrow: 720, bolt: 780, rocket: 640, grenade: 520, stone: 520, frost: 560, tesla: 900, grav: 560, pulse: 1300, turbo: 900 };

      function updateTurrets(dt) {
        var dcfg = DIFFS[diff];
        for (var s = 0; s < 2; s++) {
          var side = s === 0 ? 'p' : 'e';
          var arr = tur[side];
          var eraI = side === 'p' ? st.era : st.eraE;
          var nf = floorCount(side);
          for (var i = 0; i < nf; i++) {
            var t = arr[i];
            if (!t) continue;
            var base = turretDef(eraI, i);
            if (!base) continue;
            t.cd = Math.max(0, t.cd - dt);
            if (t.cd > 0) continue;
            var tp0 = turretPos(side, i, eraI);
            var tx = tp0.x, ty = tp0.y + 6;
            var range = base.range * FLOOR_RANGE_MUL[i]; // 높은 층일수록 사거리가 길다
            var best = null, bd = 1e9;
            for (var j = 0; j < units.length; j++) {
              var v = units[j];
              if (v.dead || v.side === side) continue;
              var d = Math.abs(v.x - tx);
              if (d <= range && d < bd) { bd = d; best = v; }
            }
            if (!best) continue;
            // 2026-12-27: 적 포탑만 난이도별 피해·발사 간격 배율 적용 (초급 DPS 50% · 중급 73% · 고급 100%)
            var dmg = base.dmg * (1 + 0.6 * (t.lv - 1)) * (side === 'e' ? dcfg.turDmg : 1);
            var wang = Math.atan2(unitMidY(best) - ty, best.x - tx);
            var localAng = side === 'p' ? wang : Math.PI - wang;
            if (localAng > Math.PI / 2) localAng -= Math.PI * 2;
            t.ang = clamp(localAng, -1.15, 1.15);
            var pkind = base.pkind || 'bullet';
            var spd = TURRET_SPD[pkind] || 780;
            var mfx = tx + Math.cos(wang) * 18, mfy = ty + Math.sin(wang) * 18;
            var kindFx = (pkind === 'laser' || pkind === 'plasma' || pkind === 'pulse' || pkind === 'turbo' || pkind === 'tesla' || pkind === 'grav' || pkind === 'frost') ? pkind : 'bullet';
            fx.push({ kind: 'muzzle', x: mfx, y: mfy, t: 0, life: 0.1, dir: Math.cos(wang) >= 0 ? 1 : -1, pkind: kindFx, size: 0.72 + 0.1 * t.lv });
            projs.push({
              x: tx + Math.cos(wang) * 16, y: ty + Math.sin(wang) * 16, vx: Math.cos(wang) * spd, vy: Math.sin(wang) * spd,
              dmg: dmg, splash: base.splash || 0, slow: base.slow || 0, side: side, kind: pkind, t: 0, life: 1.6,
              arc: (pkind === 'shell' || pkind === 'grenade' || pkind === 'stone') ? 26 : 0, base: false, size: 0.62 + 0.08 * t.lv
            });
            t.cd = Math.max(0.1, (base.cd - 0.03 * (t.lv - 1)) * (side === 'e' ? dcfg.turCd : 1));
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
            var swp = Math.abs(p.vx) * dt * 0.55;
            var swpy = Math.abs(p.vy) * dt * 0.55;
            if (Math.abs(v.x - p.x) < 6 + 5.5 * v.size + swp && Math.abs(vy - p.y) < Math.max(12, 19 * v.size) + swpy) {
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
        if (p.side === 'p') SND.play(p.splash ? 'explosion' : (p.kind === 'laser' || p.kind === 'plasma' || p.kind === 'pulse' || p.kind === 'turbo' ? 'hit' : 'hit'));
        var foe = p.side === 'p' ? 'e' : 'p';
        if (hit === 'base') {
          damageBase(foe, p.dmg * 1.0, p.side, p.x);
          fx.push({ kind: 'boom', x: p.x, y: GY - 50, t: 0, life: 0.4, r: 44 });
          return;
        }
        if (hit) damageUnit(hit, p.dmg, p.side);
        if (p.slow) applySlow(p.x, p.splash || 24, p.slow, p.side, hit);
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

      function applySlow(x, radius, seconds, side, direct) {
        for (var i = 0; i < units.length; i++) {
          var v = units[i];
          if (v.dead || v.side === side) continue;
          if (v === direct || Math.abs(v.x - x) <= radius + 10 * v.size) v.slowT = Math.max(v.slowT, seconds);
        }
      }

      /* ── AI ─────────────────────────────────── */
      function aiUpdate(dt) {
        var d = DIFFS[diff];
        st.goldE = Math.min(9999, st.goldE + (7.8 + st.eraE * 3.0) * d.gold * dt);
        // 아군 병사가 적 기지 앞(420px 이내)에 다가왔는지 — 위협이 크면 방어 기금이 더 빨리 모인다
        var threat = 0;
        for (var ti = 0; ti < units.length; ti++) {
          var tu2 = units[ti];
          if (!tu2.dead && tu2.side === 'p' && tu2.x > BX.e - 420) threat++;
        }
        // 적 AI의 방어 기금: 유닛 생산 골드와 별도로 모아 기지 확장·포탑 건설에 쓴다(적도 기지를 지킨다)
        var defShare = threat > 0 ? 0.72 : 0.42;
        st.goldD = Math.min(9999, st.goldD + (7.8 + st.eraE * 3.0) * d.gold * defShare * dt);

        // 적 AI 필살기: 아군 병사가 모여 있을 때만, 기지에는 절대 피해 없음
        st.aiSpCd = Math.max(0, st.aiSpCd - dt);
        if (st.aiSpCd <= 0) {
          var pCount = countSide('p');
          if (pCount >= d.spMin) castSpecialSide('e');
          else st.aiSpCd = 2.6;
        }

        // 적 AI도 시간이 지나면 서서히 성장한다(플레이어가 싸우지 않아도 진화)
        if (st.eraE < MAX_ERA) st.aiXp += dt * (2.6 + st.eraE * 0.5) * (d.gold * 0.9 + 0.15);
        if (st.eraE < MAX_ERA) {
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
          var burst = d.burst;
          for (var bi = 0; bi < burst; bi++) {
            var bl = ERAS[st.eraE].units.filter(function (u) { return u.cost <= st.goldE; });
            if (!bl.length || countSide('e') >= LIMIT) break;
            bl.sort(function (a, c) { return a.cost - c.cost; });
            var pickU = bl[Math.min(bl.length - 1, Math.floor(Math.random() * 2))];
            st.goldE -= pickU.cost;
            spawnUnit('e', pickU, st.eraE);
            fx.push({ kind: 'spawn', x: SPAWN.e, y: GY - 20, t: 0, life: 0.4, side: 'e', size: pickU.size || 1 });
          }
          st.aiWaveT = d.wave * rnd(0.85, 1.2);
        }

        // 기지 방어: 적 AI도 골드·시간·시대에 따라 기지 층수를 올리고 포탑을 달아 아군 유닛을 요격한다
        // 2026-12-27: 난이도별 적 포탑 상한(turMax→turMaxLate)·최대 레벨(turMaxLv→turMaxLvLate). 초급은 초반 기본 포탑 1기·Lv.1, 적 시대 2(근대)부터 2기·Lv.2까지만.
        st.aiTurT -= dt * (threat > 0 ? 2.2 : 1);
        if (st.aiTurT <= 0) {
          var eTurN = 0;
          for (var ec = 0; ec < MAX_FLOORS; ec++) if (tur.e[ec]) eTurN++;
          var capNow = st.eraE >= d.turGrowEra ? d.turMaxLate : d.turMax;
          var lvCap = Math.min(TURRET_MAX, st.eraE >= d.turGrowEra ? d.turMaxLvLate : d.turMaxLv);
          var empty = -1;
          for (var fi = 0; fi < st.floorE; fi++) if (!tur.e[fi]) { empty = fi; break; }
          var canNew = empty >= 0 && eTurN < capNow;
          var wantExpand = empty < 0 && eTurN < capNow && st.floorE < MAX_FLOORS && st.floorE <= st.eraE + 1;
          var defCost = canNew ? SLOT_COST[empty] : (wantExpand ? FLOOR_COST[st.floorE] : 0);
          if (!defCost) {
            var minLv = 99;
            for (var k0 = 0; k0 < st.floorE; k0++) {
              var tt0 = tur.e[k0];
              if (tt0 && tt0.lv < lvCap && tt0.lv < minLv) { minLv = tt0.lv; defCost = 140 * tt0.lv + 60; }
            }
          }
          // 위협을 받으면 방어 기금이 모자라도 남은 유닛 골드에서 조금 보태 급히 지킨다
          var purse = st.goldD + (threat > 0 ? Math.max(0, st.goldE - 80) * 0.7 : 0);
          if (defCost > 0 && purse >= defCost && (threat > 0 || Math.random() < d.turChance)) {
            var paid = Math.min(st.goldD, defCost);
            st.goldD -= paid;
            st.goldE -= (defCost - paid);
            if (canNew) {
              tur.e[empty] = { lv: 1, cd: 0.6, ang: 0 };
            } else if (wantExpand) {
              expandBase('e');
            } else {
              var upI = -1, upLv = 99;
              for (var k = 0; k < st.floorE; k++) {
                var tt = tur.e[k];
                if (tt && tt.lv < lvCap && tt.lv < upLv) { upLv = tt.lv; upI = k; }
              }
              if (upI >= 0) tur.e[upI].lv++;
            }
            st.aiTurT = d.turMul * rnd(5.5, 9.5);
          } else {
            st.aiTurT = defCost > 0 ? 0.7 : 2.5; // 아직 모자라면 곧 다시 확인 / 상한이면 조금 뒤 재확인
          }
        }
      }

      /* ── 승패 ───────────────────────────────── */
      function endGame(win) {
        SND.play(win ? 'win' : 'lose');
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
        if (era >= 5) { drawSpaceBG(); return; }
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

      function drawSpaceBG() {
        var t = st.time;
        var g = ctx.createLinearGradient(0, 0, 0, GY);
        g.addColorStop(0, '#070a26');
        g.addColorStop(0.45, '#1d1650');
        g.addColorStop(0.8, '#4a2a78');
        g.addColorStop(1, '#6a3a8e');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, GY + 2);

        // 별
        for (var i = 0; i < 110; i++) {
          var sx = (i * 173 + 37) % W;
          var sy = (i * 97 + (i % 7) * 13) % (GY - 40);
          var tw = 0.45 + 0.55 * Math.abs(Math.sin(t * (0.8 + (i % 5) * 0.25) + i));
          var sr = 0.7 + (i % 4) * 0.45;
          ctx.globalAlpha = tw;
          cir(ctx, sx, sy, sr, i % 9 === 0 ? '#bfe6ff' : i % 7 === 0 ? '#ffd9f4' : '#ffffff');
        }
        ctx.globalAlpha = 1;

        // 성운
        var n1 = ctx.createRadialGradient(270, 170, 10, 270, 170, 240);
        n1.addColorStop(0, 'rgba(120,90,255,.42)');
        n1.addColorStop(0.5, 'rgba(190,80,230,.16)');
        n1.addColorStop(1, 'rgba(120,90,255,0)');
        ctx.fillStyle = n1;
        ctx.fillRect(0, 0, W, GY);
        var n2 = ctx.createRadialGradient(720, 120, 10, 720, 120, 220);
        n2.addColorStop(0, 'rgba(40,190,255,.3)');
        n2.addColorStop(0.55, 'rgba(60,120,255,.12)');
        n2.addColorStop(1, 'rgba(40,190,255,0)');
        ctx.fillStyle = n2;
        ctx.fillRect(0, 0, W, GY);

        // 은하수 띠
        ctx.save();
        ctx.translate(500, 200);
        ctx.rotate(-0.32);
        var mg = ctx.createLinearGradient(0, -70, 0, 70);
        mg.addColorStop(0, 'rgba(190,160,255,0)');
        mg.addColorStop(0.5, 'rgba(210,190,255,.14)');
        mg.addColorStop(1, 'rgba(190,160,255,0)');
        ctx.fillStyle = mg;
        ctx.fillRect(-560, -70, 1120, 140);
        ctx.restore();

        // 고리 행성
        var px = 795, py = 118;
        var pg2 = ctx.createRadialGradient(px - 14, py - 16, 4, px, py, 46);
        pg2.addColorStop(0, '#ffe3c2');
        pg2.addColorStop(0.45, '#f29a6e');
        pg2.addColorStop(1, '#7a3a6a');
        cir(ctx, px, py, 44, pg2);
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(-0.32);
        ctx.strokeStyle = 'rgba(255,214,170,.75)'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.ellipse(0, 0, 74, 17, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(190,140,255,.5)'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.ellipse(0, 0, 62, 13, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();

        // 작은 위성
        cir(ctx, 176, 92, 16, '#cfd6ff');
        cir(ctx, 171, 87, 5, '#aab4e8');
        cir(ctx, 182, 97, 3.4, '#9aa4dc');

        // 먼 은하 기지 실루엣
        ctx.globalAlpha = 0.5;
        for (var f = 0; f < 5; f++) {
          var fx0 = 60 + f * 210;
          var fh = 34 + (f % 2) * 22;
          rr(ctx, fx0, GY - 30 - fh, 70, fh + 30, 12, 'rgba(70,60,150,.55)');
          rr(ctx, fx0 + 18, GY - 44 - fh, 34, 20, 8, 'rgba(90,80,180,.55)');
          cir(ctx, fx0 + 35, GY - 46 - fh, 3.4, 'rgba(160,240,255,.8)');
        }
        ctx.globalAlpha = 1;

        // 지면: 우주 정거장 갑판
        var gg = ctx.createLinearGradient(0, GY - 8, 0, H);
        gg.addColorStop(0, '#7176ad');
        gg.addColorStop(0.25, '#41447a');
        gg.addColorStop(1, '#202246');
        ctx.fillStyle = gg;
        ctx.fillRect(0, GY - 6, W, H - GY + 6);
        ctx.fillStyle = 'rgba(190,240,255,.55)';
        ctx.fillRect(0, GY - 6, W, 2.5);
        ctx.strokeStyle = 'rgba(20,22,60,.5)'; ctx.lineWidth = 1.5;
        for (var k = 0; k < 14; k++) {
          var gx = k * 76 + 20;
          ctx.beginPath(); ctx.moveTo(gx, GY); ctx.lineTo(gx - 26, H); ctx.stroke();
        }
        ctx.beginPath(); ctx.moveTo(0, GY + 30); ctx.lineTo(W, GY + 30); ctx.stroke();
        for (var rv = 0; rv < 18; rv++) cir(ctx, 24 + rv * 56, GY + 8, 2, 'rgba(170,235,255,.45)');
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

      /* ── 기지 공통 그리기 도우미 ─────────────── */
      function lg(x0, y0, x1, y1, stops) {
        var g = ctx.createLinearGradient(x0, y0, x1, y1);
        for (var i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
        return g;
      }
      function rg(x0, y0, r0, x1, y1, r1, stops) {
        var g = ctx.createRadialGradient(x0, y0, r0, x1, y1, r1);
        for (var i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
        return g;
      }
      // 모서리를 부드럽게 둥글린 다각형
      function rpoly(c, pts, fill, stroke, lw, rad) {
        var n = pts.length;
        var R = rad === undefined ? 2.4 : rad;
        c.beginPath();
        for (var i = 0; i < n; i++) {
          var p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
          var v1x = p0[0] - p1[0], v1y = p0[1] - p1[1];
          var v2x = p2[0] - p1[0], v2y = p2[1] - p1[1];
          var l1 = Math.sqrt(v1x * v1x + v1y * v1y) || 1, l2 = Math.sqrt(v2x * v2x + v2y * v2y) || 1;
          var r0 = Math.min(R, l1 * 0.42, l2 * 0.42);
          var ax = p1[0] + v1x / l1 * r0, ay = p1[1] + v1y / l1 * r0;
          var bx = p1[0] + v2x / l2 * r0, by = p1[1] + v2y / l2 * r0;
          if (i === 0) c.moveTo(ax, ay); else c.lineTo(ax, ay);
          c.quadraticCurveTo(p1[0], p1[1], bx, by);
        }
        c.closePath();
        if (fill) { c.fillStyle = fill; c.fill(); }
        if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 2; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
      }
      function flame(x, y, t, s) {
        var w = Math.sin(t * 12 + x) * 0.2;
        ctx.save(); ctx.translate(x, y); ctx.scale(s || 1, s || 1);
        rpoly(ctx, [[0, -15], [5.4 + w * 4, -5], [3.2, 3.4], [-3.2, 3.4], [-5.4 - w * 4, -5]], '#ff8a2a', '#b84a10', 1.2, 2);
        rpoly(ctx, [[0, -10], [2.8 + w * 2, -2.4], [0, 2.2], [-2.8 - w * 2, -3.2]], '#ffd84a');
        rpoly(ctx, [[0, -5.4], [1.2, -1.4], [0, 1.4], [-1.2, -1.8]], '#fff6c8');
        ctx.restore();
      }

      /* ── 기지 ─────────────────────────────── */
      function drawBase(side, era, ratio) {
        var x = BX[side];
        var b = side === 'p' ? my : en;
        var sgn = side === 'p' ? 1 : -1;
        var tt = st.time;
        var floors = floorCount(side);
        ctx.save();
        ctx.translate(x, GY);
        ctx.scale(sgn, 1);

        // 그림자
        ell(ctx, 0, 4, 104, 15, 'rgba(15,22,50,.25)');

        // 기지 확장으로 위로 솟는 탑(본체 뒤에 그린다)
        drawTowerShaft(era, floors);

        var roofY = -150;
        if (era === 0) roofY = drawBasePrimitive(tt);
        else if (era === 1) roofY = drawBaseMedieval(tt, side);
        else if (era === 2) roofY = drawBaseGunpowder(tt);
        else if (era === 3) roofY = drawBaseModern(tt);
        else if (era === 4) roofY = drawBaseCyber(tt);
        else roofY = drawBaseSpace(tt);

        // 층별 발코니(포탑 마운트) — 본체 앞에 그려 탑에 층이 달린 것처럼
        drawFloorPlatforms(era, floors);

        // 기지 피격 섬광
        var topY = Math.min(roofY, -FLOOR_SURF[floors - 1] - 24);
        if (b.flash > 0) {
          ctx.globalAlpha = b.flash * 2.0;
          rr(ctx, -96, topY + 26, 192, -topY - 26, 14, '#fff');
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
        ctx.fillText((side === 'p' ? '🏠 내 기지 · ' : '🏴 적 기지 · ') + ERAS[era].short + ' · ' + floors + '층', x, GY + 42);
        ctx.textAlign = 'left';

        // 포탑 — 층별 위치(높이)와 사거리가 다르다
        var slots = tur[side];
        for (var i = 0; i < floors; i++) {
          if (!slots[i]) continue;
          var tp = turretPos(side, i, era);
          drawTurret(tp.x, tp.y, era, slots[i], side, i);
        }
      }

      /* ── 기지 확장 탑(샤프트)과 층별 발코니 ── */
      function drawTowerShaft(era, floors) {
        if (floors <= 1) return;
        var pal = TOWER_PAL[era];
        var bot = 92;
        var top = FLOOR_SURF[floors - 1] + 12;
        ctx.save();
        // 뒤쪽 그림자 탑
        ctx.globalAlpha = 0.22;
        poly(ctx, [[-FLOOR_HW[0] + 10, -bot], [-FLOOR_HW[floors - 1] + 16, -top + 8], [FLOOR_HW[floors - 1] - 16, -top + 8], [FLOOR_HW[0] - 10, -bot]], '#0a1030');
        ctx.globalAlpha = 1;
        // 탑 몸체 (위로 갈수록 좁아지는 사다리꼴)
        var bw = FLOOR_HW[0] - 6, tw = FLOOR_HW[floors - 1] - 8;
        poly(ctx, [[-bw, -bot], [-tw, -top], [tw, -top], [bw, -bot]], lg(0, -top, 0, -bot, [[0, pal.wall[0]], [0.5, pal.wall[1]], [1, pal.wall[2]]]), pal.edge, 3);
        // 좌우 기둥 라인
        line(ctx, -bw + 6, -bot, -tw + 4, -top + 6, 'rgba(255,255,255,.22)', 2);
        line(ctx, bw - 6, -bot, tw - 4, -top + 6, 'rgba(0,0,0,.18)', 2);
        for (var f = 1; f < floors; f++) {
          var h = FLOOR_SURF[f];
          var w = FLOOR_HW[f] - 8;
          // 층 구분 띠
          line(ctx, -w, -(h - 20), w, -(h - 20), 'rgba(0,0,0,.18)', 2.4);
          // 층별 창/발광 슬릿
          var wy = -(h - 40);
          if (era >= 4) {
            ctx.globalAlpha = 0.55 + Math.sin(st.time * 3 + f + tx0Noise(era)) * 0.25;
            rr(ctx, -13, wy, 26, 7, 3.5, pal.glow);
            ctx.globalAlpha = 1;
          } else if (era === 3) {
            rr(ctx, -10, wy, 20, 9, 3, '#1e2a34', pal.edge, 1.4);
            rr(ctx, -6.5, wy + 2, 13, 4, 2, pal.glow);
          } else if (era === 0) {
            rr(ctx, -10, wy, 20, 9, 3, '#3a2a18', pal.edge, 1.4);
            cir(ctx, -5, wy + 4.5, 1.7, pal.glow); cir(ctx, 5, wy + 4.5, 1.7, pal.glow);
          } else {
            rr(ctx, -9, wy, 18, 11, 4.5, '#2a241c', pal.edge, 1.4);
            rr(ctx, -5.5, wy + 2, 11, 6.6, 3, pal.glow);
          }
        }
        ctx.restore();
      }
      function tx0Noise(era) { return era * 0.7; }

      function drawFloorPlatforms(era, floors) {
        var pal = TOWER_PAL[era];
        for (var f = 0; f < floors; f++) {
          var h = FLOOR_SURF[f];
          var hw = FLOOR_HW[f];
          // 받침 브래킷
          poly(ctx, [[-hw + 12, -h + 10], [-hw + 26, -h + 26], [-hw + 10, -h + 26]], pal.edge);
          poly(ctx, [[hw - 12, -h + 10], [hw - 26, -h + 26], [hw - 10, -h + 26]], pal.edge);
          // 상판 슬래브
          rr(ctx, -hw, -h, hw * 2, 10, 3, pal.lip, pal.lipEdge, 2.2);
          rr(ctx, -hw + 4, -h + 2, hw * 2 - 8, 2.8, 1.4, 'rgba(255,255,255,.30)');
          // 시대별 장식
          if (era >= 4) {
            rr(ctx, -hw + 9, -h + 5.2, hw * 2 - 18, 2.4, 1.2, pal.trim);
          } else if (era === 1 || era === 2) {
            for (var k = 0; k < 5; k++) rr(ctx, -hw + 10 + k * (hw * 2 - 20) / 4 - 3, -h - 4, 6, 5, 1.5, pal.lip, pal.lipEdge, 1.2);
          } else {
            for (var k2 = 0; k2 < 4; k2++) cir(ctx, -hw + 12 + k2 * (hw * 2 - 24) / 3, -h + 5, 1.6, pal.trim);
          }
        }
        // 다음 층 자리 (아직 잠긴 층) — 옅은 점선으로 확장 가능 표시
        if (floors < MAX_FLOORS) {
          var nh = FLOOR_SURF[floors], nhw = FLOOR_HW[floors];
          ctx.save();
          ctx.globalAlpha = 0.30;
          ctx.setLineDash([6, 5]);
          ctx.strokeStyle = pal.trim; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(-nhw, -nh); ctx.lineTo(nhw, -nh); ctx.stroke();
          ctx.setLineDash([]);
          // 잠금 자물쇠
          ctx.globalAlpha = 0.55;
          rr(ctx, -7, -nh - 14, 14, 11, 3, 'rgba(10,14,40,.55)');
          ctx.beginPath(); ctx.arc(0, -nh - 14, 5, Math.PI, 0); ctx.stroke();
          ctx.restore();
        }
      }

      /* ── ERA 0 · 원시: 뼈 야영지 ─────────── */
      function drawBasePrimitive(t) {
        // 뒤쪽 작은 천막 2개
        rpoly(ctx, [[-88, 0], [-76, -44], [-50, -92], [-30, -44], [-24, 0]], '#7f532a', '#4a2e14', 2.6, 6);
        rpoly(ctx, [[24, 0], [30, -42], [50, -84], [70, -42], [86, 0]], '#8a5c30', '#4a2e14', 2.6, 6);
        // 토템 기둥 (왼쪽)
        line(ctx, -62, -70, -66, -180, '#6b4522', 4.5);
        poly(ctx, [[-66, -180], [-92, -172 + Math.sin(t * 4) * 2], [-66, -160]], '#e8dcc0', '#8a7a5a', 1.6);
        poly(ctx, [[-80, -171], [-85, -174], [-81, -173.5]], '#c8324a');
        rpoly(ctx, [[-72, -150], [-86, -142], [-70, -144]], '#c8324a', '#6e1424', 1.4, 2);
        rpoly(ctx, [[-66, -150], [-50, -138], [-65, -141]], '#c8324a', '#6e1424', 1.4, 2);
        cir(ctx, -66, -153, 5.4, '#d99a66', '#5c3a1a', 1.4);
        poly(ctx, [[-66, -152], [-58, -149], [-66, -148]], '#e8dcc0');
        // 메인 천막 (부드러운 곡선)
        ctx.beginPath();
        ctx.moveTo(-88, 0);
        ctx.bezierCurveTo(-78, -60, -52, -108, -22, -136);
        ctx.quadraticCurveTo(0, -156, 22, -136);
        ctx.bezierCurveTo(52, -108, 78, -60, 88, 0);
        ctx.closePath();
        ctx.fillStyle = lg(-80, 0, 70, -130, [[0, '#c58a4c'], [0.45, '#a86e36'], [1, '#7a4a20']]);
        ctx.fill();
        ctx.strokeStyle = '#4a2e14'; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke();
        // 천막 주름(곡선)
        ctx.strokeStyle = 'rgba(255,230,180,.28)'; ctx.lineWidth = 2.2;
        for (var i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.moveTo(i * 17, -4);
          ctx.quadraticCurveTo(i * 24, -66, i * 5, -130 + Math.abs(i) * 12);
          ctx.stroke();
        }
        // 무늬 띠 (전쟁 페인트)
        ctx.strokeStyle = 'rgba(200,50,74,.8)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-56, -34); ctx.quadraticCurveTo(0, -22, 56, -34); ctx.stroke();
        ctx.strokeStyle = 'rgba(232,220,192,.75)'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(-50, -30); ctx.quadraticCurveTo(0, -18, 50, -30); ctx.stroke();
        for (var d = -2; d <= 2; d++) poly(ctx, [[d * 16 - 5, -24], [d * 16, -15], [d * 16 + 5, -24]], '#e8dcc0');
        // 입구 아치 (안쪽 불빛)
        ctx.beginPath();
        ctx.moveTo(-26, 0);
        ctx.quadraticCurveTo(-26, -58, 0, -64);
        ctx.quadraticCurveTo(26, -58, 26, 0);
        ctx.closePath();
        ctx.fillStyle = rg(0, -16, 2, 0, -26, 36, [[0, 'rgba(255,196,90,.9)'], [0.55, 'rgba(120,64,20,.78)'], [1, 'rgba(30,16,6,.92)']]);
        ctx.fill();
        ctx.strokeStyle = '#3c2714'; ctx.lineWidth = 3; ctx.stroke();
        // 입구 뼈 아치
        ctx.strokeStyle = '#efe7d2'; ctx.lineWidth = 3.4;
        ctx.beginPath(); ctx.moveTo(-31, -2); ctx.quadraticCurveTo(-31, -62, 0, -70); ctx.quadraticCurveTo(31, -62, 31, -2); ctx.stroke();
        for (var k = 0; k < 5; k++) cir(ctx, -24 + k * 12, -63 + Math.abs(k - 2) * Math.abs(k - 2) * 2.4, 3.1, '#f4ecd8', '#a89872', 1);
        // 매머드 해골 (입구 위)
        ctx.save();
        ctx.translate(0, -98);
        ell(ctx, 0, 0, 20, 16, '#efe7d2');
        ctx.strokeStyle = '#a89872'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(0, 0, 20, 16, 0, 0, Math.PI * 2); ctx.stroke();
        cir(ctx, -7.4, -3, 4.2, '#3a2a18'); cir(ctx, 7.4, -3, 4.2, '#3a2a18');
        var em = 0.6 + Math.sin(t * 5) * 0.35;
        cir(ctx, -7.4, -3, 1.6, 'rgba(255,170,60,' + em.toFixed(2) + ')');
        cir(ctx, 7.4, -3, 1.6, 'rgba(255,170,60,' + em.toFixed(2) + ')');
        poly(ctx, [[-4, 7], [4, 7], [0, 13]], '#5c4a2e');
        ctx.strokeStyle = '#3a2a18'; ctx.lineWidth = 7.5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-16, 8); ctx.quadraticCurveTo(-42, 14, -44, -14); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(16, 8); ctx.quadraticCurveTo(42, 14, 44, -14); ctx.stroke();
        ctx.strokeStyle = '#f4ecd8'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(-16, 8); ctx.quadraticCurveTo(-42, 14, -44, -14); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(16, 8); ctx.quadraticCurveTo(42, 14, 44, -14); ctx.stroke();
        ctx.restore();
        // 뼈 울타리 + 가죽 방패 + 창
        for (var f2 = -1; f2 <= 1; f2 += 2) {
          for (var j = 0; j < 3; j++) {
            var lx = f2 * (60 + j * 11);
            var ly = -30 - j * 13;
            rr(ctx, lx - 3.2, ly, 6.4, 30 + (2 - j) * 8, 3, '#8a5c30', '#3f2812', 1.4);
            cir(ctx, lx, ly - 1, 3.6, '#efe7d2', '#a89872', 1);
          }
          ell(ctx, f2 * 65, -50, 14, 16, '#7a5228');
          cir(ctx, f2 * 65, -50, 13, '#96552e', '#e8dcc0', 2.2);
          cir(ctx, f2 * 65, -50, 4.2, '#e8dcc0');
          line(ctx, f2 * 74, 0, f2 * 77, -86, '#6b4522', 2.8);
          poly(ctx, [[f2 * 77, -86], [f2 * 80, -99], [f2 * 73, -88]], '#efe7d2', '#8a7a5a', 1.2);
        }
        // 모닥불
        flame(-78, -4, t, 1.15);
        ell(ctx, -78, 0, 11, 3.4, 'rgba(40,24,10,.5)');
        // 가죽 깃발 (꼭대기)
        line(ctx, 0, -150, 0, -186, '#5c3a1a', 3.4);
        poly(ctx, [[0, -186], [30 + Math.sin(t * 5) * 3, -178], [0, -166]], '#c8324a', '#7a1d2c', 1.6);
        cir(ctx, 0, -186, 3.4, '#ffd84a');
        // 포탑 마운트 통나무 선반
        rr(ctx, -60, -84, 120, 12, 6, '#8a5c30', '#4a2e14', 2.2);
        for (var m = 0; m < 6; m++) cir(ctx, -50 + m * 20, -78, 2.2, '#e8dcc0');
        return -186;
      }

      /* ── ERA 1 · 중세: 기사 성채 ─────────── */
      function drawBaseMedieval(t, side) {
        var flagC = side === 'p' ? '#2b6fd6' : '#d63848';
        var flagD = side === 'p' ? '#173f8a' : '#8a1b2c';
        var stone = lg(0, -150, 0, 0, [[0, '#d7d2c4'], [0.5, '#b6b0a0'], [1, '#8a857a']]);
        var edge = '#5a564e';
        // 중앙 성벽
        rpoly(ctx, [[-78, 0], [-78, -112], [78, -112], [78, 0]], stone, edge, 3, 5);
        ctx.strokeStyle = 'rgba(80,76,66,.32)'; ctx.lineWidth = 1.6;
        for (var ry = -100; ry < -8; ry += 16) {
          ctx.beginPath(); ctx.moveTo(-76, ry); ctx.lineTo(76, ry); ctx.stroke();
        }
        for (var rx = -70; rx < 76; rx += 26) {
          for (var row = 0; row < 7; row++) {
            var off = row % 2 ? 13 : 0;
            ctx.beginPath(); ctx.moveTo(rx + off, -112 + row * 16); ctx.lineTo(rx + off, -96 + row * 16); ctx.stroke();
          }
        }
        // 성가퀴 (둥근 멜론)
        for (var c = 0; c < 9; c++) {
          rpoly(ctx, [[-78 + c * 18, -112], [-78 + c * 18, -124], [-64 + c * 18, -124], [-64 + c * 18, -112]], '#cfc9ba', edge, 2, 3);
        }
        // 좌우 원형 탑 + 원뿔 지붕
        for (var sT = -1; sT <= 1; sT += 2) {
          var tx0 = sT * 72;
          rr(ctx, tx0 - 22, -150, 44, 150, 7, stone, edge, 2.8);
          ctx.strokeStyle = 'rgba(80,76,66,.3)'; ctx.lineWidth = 1.4;
          for (var ty = -136; ty < 0; ty += 18) { ctx.beginPath(); ctx.moveTo(tx0 - 21, ty); ctx.lineTo(tx0 + 21, ty); ctx.stroke(); }
          // 탑 창문 (발광)
          for (var w = 0; w < 2; w++) {
            rr(ctx, tx0 - 5, -128 + w * 50, 10, 22, 5, '#2a3350', '#3a3a48', 1.6);
            rr(ctx, tx0 - 2.6, -124 + w * 50, 5.2, 14, 2.6, 'rgba(255,206,120,.55)');
          }
          // 탑 테두리 성가퀴
          rr(ctx, tx0 - 25, -160, 50, 12, 4, '#ded9cc', edge, 2.4);
          for (var cm = 0; cm < 4; cm++) rpoly(ctx, [[tx0 - 25 + cm * 13, -160], [tx0 - 25 + cm * 13, -170], [tx0 - 15 + cm * 13, -170], [tx0 - 15 + cm * 13, -160]], '#e6e1d4', edge, 1.8, 2);
          // 원뿔 지붕
          ctx.beginPath();
          ctx.moveTo(tx0 - 30, -168);
          ctx.quadraticCurveTo(tx0 - 10, -186, tx0, -206);
          ctx.quadraticCurveTo(tx0 + 10, -186, tx0 + 30, -168);
          ctx.closePath();
          ctx.fillStyle = lg(tx0 - 26, -206, tx0 + 26, -168, [[0, '#e05264'], [0.5, '#c8324a'], [1, '#8a1b2c']]);
          ctx.fill(); ctx.strokeStyle = '#4a1a22'; ctx.lineWidth = 2.4; ctx.stroke();
          ctx.strokeStyle = 'rgba(255,216,100,.75)'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(tx0 - 24, -172); ctx.quadraticCurveTo(tx0, -196, tx0 + 24, -172); ctx.stroke();
          // 깃발
          line(ctx, tx0, -206, tx0, -228, edge, 2.6);
          cir(ctx, tx0, -230, 3, '#ffd84a', '#a37a12', 1);
          var fw = Math.sin(t * 4.4 + sT) * 3;
          poly(ctx, [[tx0, -224], [tx0 + 24 * sT, -219 + fw], [tx0, -211]], flagC, flagD, 1.4);
        }
        // 중앙 아치 문 (철문 + 사슬)
        ctx.beginPath();
        ctx.moveTo(-27, 0); ctx.lineTo(-27, -40); ctx.quadraticCurveTo(-27, -62, 0, -66); ctx.quadraticCurveTo(27, -62, 27, -40); ctx.lineTo(27, 0); ctx.closePath();
        ctx.fillStyle = '#3a2a1c'; ctx.fill(); ctx.strokeStyle = '#2c1c0e'; ctx.lineWidth = 3; ctx.stroke();
        rr(ctx, -23, -44, 46, 44, 2, '#6a4e34');
        ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 2;
        for (var g = -17; g <= 17; g += 11) { ctx.beginPath(); ctx.moveTo(g, -44); ctx.lineTo(g, -2); ctx.stroke(); }
        ctx.beginPath(); ctx.moveTo(-23, -26); ctx.lineTo(23, -26); ctx.stroke();
        for (var st2 = 0; st2 < 6; st2++) cir(ctx, -19 + st2 * 7.6, -36, 1.6, '#c0c8d4');
        ctx.strokeStyle = '#8a857a'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(-31, -40); ctx.quadraticCurveTo(-31, -68, 0, -72); ctx.quadraticCurveTo(31, -68, 31, -40); ctx.stroke();
        // 문 위 문장 방패
        ctx.save(); ctx.translate(0, -92);
        rpoly(ctx, [[-12, -12], [12, -12], [12, 4], [0, 14], [-12, 4]], flagC, '#ffd84a', 2, 3);
        poly(ctx, [[0, -8], [4, -1], [9, -1], [4, 2.6], [6, 8], [0, 4.4], [-6, 8], [-4, 2.6], [-9, -1], [-4, -1]], '#ffd84a');
        ctx.restore();
        // 횃불 (문 좌우)
        for (var tf = -1; tf <= 1; tf += 2) {
          line(ctx, tf * 44, -66, tf * 44, -52, '#3a2a1a', 3);
          rr(ctx, tf * 44 - 5, -68, 10, 8, 2, '#5a4a3a');
          flame(tf * 44, -76, t, 0.95);
        }
        // 걸린 배너 2개
        for (var bn = -1; bn <= 1; bn += 2) {
          rr(ctx, bn * 52 - 9, -104, 18, 40, 3, flagC, flagD, 1.8);
          poly(ctx, [[bn * 52 - 9, -64], [bn * 52, -56], [bn * 52 + 9, -64]], flagD);
          cir(ctx, bn * 52, -90, 4.6, '#ffd84a');
        }
        // 성벽 위 덩굴
        poly(ctx, [[-70, -112], [-62, -118], [-54, -112]], '#5c8a4a');
        poly(ctx, [[62, -112], [70, -120], [76, -112]], '#5c8a4a');
        // 포탑 마운트 성곽 선반
        rr(ctx, -62, -104, 124, 12, 5, '#c9c3b4', edge, 2.4);
        for (var mc = 0; mc < 7; mc++) rr(ctx, -56 + mc * 18, -96, 8, 8, 2, '#a9a394', edge, 1.2);
        return -230;
      }

      /* ── ERA 2 · 근대: 화약 요새 ─────────── */
      function drawBaseGunpowder(t) {
        var brick = lg(0, -120, 0, 0, [[0, '#c98a5e'], [0.5, '#b06a44'], [1, '#7a4428']]);
        var edge = '#5a3014';
        // 계단식 대좌
        rpoly(ctx, [[-94, 0], [-82, -22], [82, -22], [94, 0]], '#8a8a80', '#4a4a44', 2.6, 5);
        // 경사진 벽체
        rpoly(ctx, [[-74, -22], [-64, -96], [64, -96], [74, -22]], brick, edge, 3, 4);
        ctx.strokeStyle = 'rgba(70,32,12,.32)'; ctx.lineWidth = 1.5;
        for (var ry = -84; ry < -24; ry += 13) { ctx.beginPath(); ctx.moveTo(-70, ry); ctx.lineTo(70, ry); ctx.stroke(); }
        for (var rx = -60; rx < 64; rx += 22) {
          for (var r2 = 0; r2 < 6; r2++) {
            var ox = r2 % 2 ? 11 : 0;
            ctx.beginPath(); ctx.moveTo(rx + ox, -96 + r2 * 13); ctx.lineTo(rx + ox, -83 + r2 * 13); ctx.stroke();
          }
        }
        // 상단 성가퀴 + 총안
        rpoly(ctx, [[-68, -96], [-68, -112], [68, -112], [68, -96]], '#c9bfa8', edge, 2.6, 3);
        for (var m = 0; m < 7; m++) rr(ctx, -62 + m * 18, -108, 9, 10, 2.5, '#3a2418');
        // 중앙 돔 탑 (탄약고)
        rr(ctx, -30, -150, 60, 58, 8, '#c9c0ae', edge, 2.8);
        ctx.beginPath();
        ctx.moveTo(-38, -150);
        ctx.quadraticCurveTo(0, -198, 38, -150);
        ctx.closePath();
        ctx.fillStyle = lg(-30, -192, 30, -150, [[0, '#6fb0a8'], [0.5, '#3f8a80'], [1, '#2a5c56']]);
        ctx.fill(); ctx.strokeStyle = '#1c3a36'; ctx.lineWidth = 2.6; ctx.stroke();
        ctx.strokeStyle = 'rgba(210,240,230,.35)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(0, -192); ctx.quadraticCurveTo(-18, -172, -30, -152); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -192); ctx.quadraticCurveTo(18, -172, 30, -152); ctx.stroke();
        // 풍향계 깃발
        line(ctx, 0, -192, 0, -216, '#3a3a34', 2.6);
        cir(ctx, 0, -218, 3.2, '#ffd84a', '#a37a12', 1.2);
        var gw = Math.sin(t * 3.6) * 2;
        poly(ctx, [[0, -212], [26, -206 + gw], [0, -199]], '#e8b23a', '#8a6412', 1.4);
        // 둥근 창문 (발광)
        cir(ctx, 0, -56, 8.6, '#2a1c14', '#8a6428', 2.2);
        cir(ctx, 0, -56, 6.4, 'rgba(255,196,90,.75)'); cir(ctx, 0, -56, 2.8, '#fff6cc');
        // 좌우 대포 (벽 구멍에서 포신)
        for (var sC = -1; sC <= 1; sC += 2) {
          rr(ctx, sC * 46 - 13, -74, 26, 20, 4, '#2a1e16', '#140e08', 2.2);
          ctx.save();
          ctx.translate(sC * 48, -64);
          ctx.rotate(sC * -0.18);
          rr(ctx, Math.min(0, sC * 30), -6.4, 30, 12.8, 5, '#4a4a48', '#1e1e1c', 2);
          rr(ctx, sC * 24 - (sC > 0 ? 0 : 8), -8, 8, 16, 3, '#6a6a66', '#1e1e1c', 1.6);
          ctx.restore();
        }
        // 모래주머니 + 포탄 더미 + 화약통
        for (var sb = 0; sb < 3; sb++) ell(ctx, -56 + sb * 16, -8, 11, 6, '#c8b482');
        for (var sb2 = 0; sb2 < 2; sb2++) ell(ctx, -48 + sb2 * 16, -17, 11, 6, '#bfa876');
        for (var cb = 0; cb < 3; cb++) cir(ctx, 50 + (cb % 2) * 8, -6 - Math.floor(cb / 2) * 8, 4.6, '#2f343c', '#15181c', 1.4);
        rr(ctx, -86, -34, 16, 24, 4, '#8a5a2c', '#3a2410', 1.8);
        rr(ctx, -86, -26, 16, 4, 1.5, '#4a4a48'); rr(ctx, -86, -16, 16, 4, 1.5, '#4a4a48');
        // 굴뚝 + 연기
        rr(ctx, 44, -146, 12, 34, 3, '#8a8478', '#3a3832', 2);
        ctx.globalAlpha = 0.5;
        for (var sm = 0; sm < 3; sm++) {
          var sk = (t * 0.35 + sm * 0.33) % 1;
          cir(ctx, 50 + Math.sin(sk * 6 + sm) * 5, -150 - sk * 34, 5 + sk * 8, 'rgba(230,226,214,.5)');
        }
        ctx.globalAlpha = 1;
        // 횃불
        line(ctx, -66, -112, -66, -100, '#3a2a1a', 3);
        flame(-66, -104, t, 0.9);
        // 포탑 마운트 선반
        rr(ctx, -62, -104, 124, 12, 5, '#c9bfa8', edge, 2.4);
        for (var mc = 0; mc < 7; mc++) rr(ctx, -56 + mc * 18, -96, 8, 8, 2, '#a89a7c', edge, 1.2);
        return -218;
      }

      /* ── ERA 3 · 현대: 밀리터리 기지 ─────── */
      function drawBaseModern(t) {
        var conc = lg(0, -120, 0, 0, [[0, '#a7af9e'], [0.5, '#8a9382'], [1, '#5c6456']]);
        var edge = '#3e4638';
        // 좌우 콘크리트 날개
        rpoly(ctx, [[-96, 0], [-88, -40], [-70, -70], [-44, -70], [-44, 0]], '#7d8674', edge, 3, 5);
        rpoly(ctx, [[96, 0], [88, -40], [70, -70], [44, -70], [44, 0]], '#7d8674', edge, 3, 5);
        // 위장 무늬
        ell(ctx, -70, -44, 16, 8, 'rgba(74,90,60,.7)'); ell(ctx, -58, -24, 12, 7, 'rgba(120,110,74,.65)');
        ell(ctx, 70, -40, 15, 8, 'rgba(74,90,60,.7)'); ell(ctx, 60, -20, 11, 6, 'rgba(120,110,74,.65)');
        // 중앙 벙커 본체
        rpoly(ctx, [[-58, 0], [-62, -58], [-46, -108], [46, -108], [62, -58], [58, 0]], conc, edge, 3.2, 10);
        rpoly(ctx, [[-40, -104], [40, -104], [50, -62], [-50, -62]], '#96a08c', edge, 2.2, 8);
        ctx.strokeStyle = 'rgba(40,48,34,.4)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-46, -84); ctx.lineTo(46, -84); ctx.stroke();
        // 관제탑
        rpoly(ctx, [[-26, -108], [-22, -150], [22, -150], [26, -108]], '#8a9382', edge, 2.8, 6);
        rr(ctx, -22, -140, 44, 16, 5, '#1e2a34', '#0e161c', 2);
        var blink = 0.55 + Math.sin(t * 3.2) * 0.35;
        for (var w = 0; w < 4; w++) rr(ctx, -18 + w * 10, -137, 7, 10, 2, 'rgba(120,230,255,' + blink.toFixed(2) + ')');
        rpoly(ctx, [[-30, -150], [-24, -164], [24, -164], [30, -150]], '#6f7868', edge, 2.4, 5);
        // 안테나 마스트
        line(ctx, 0, -164, 0, -206, edge, 2.8);
        line(ctx, -8, -184, 8, -184, edge, 2);
        line(ctx, -5, -194, 5, -194, edge, 1.8);
        ctx.globalAlpha = 0.5 + Math.sin(t * 5) * 0.5;
        cir(ctx, 0, -208, 3.2, '#ff5a4a');
        ctx.globalAlpha = 1;
        // 회전 레이더
        line(ctx, -62, -70, -62, -104, edge, 4);
        ctx.save();
        ctx.translate(-62, -112);
        ctx.rotate(Math.sin(t * 1.1) * 0.6);
        ell(ctx, 0, 0, 30, 10, '#dfe5d8', edge, 2.4);
        ell(ctx, 0, -2, 22, 6, '#b8c0b0');
        cir(ctx, 0, 4, 3.2, '#ffd84a', '#8a6a12', 1);
        ctx.restore();
        // 위성 접시
        ctx.save();
        ctx.translate(62, -96);
        ctx.rotate(0.3);
        ell(ctx, 0, 0, 18, 9, '#c8d0c0', edge, 2.2);
        line(ctx, 0, 0, 8, -9, edge, 2);
        cir(ctx, 8, -10, 2.4, '#ffd84a');
        ctx.restore();
        // 사격 슬릿
        for (var sl = -1; sl <= 1; sl++) {
          rr(ctx, sl * 30 - 12, -56, 24, 8, 3, '#141c14');
          rr(ctx, sl * 30 - 10, -54.6, 20, 2.4, 1.2, 'rgba(125,243,255,.5)');
        }
        // 중앙 장갑문 + 경고 줄무늬
        rpoly(ctx, [[-16, 0], [-16, -32], [16, -32], [16, 0]], '#4a5444', '#1c2418', 2.2, 4);
        line(ctx, 0, -32, 0, 0, '#1c2418', 2);
        for (var hz = 0; hz < 4; hz++) poly(ctx, [[-13 + hz * 7, -6], [-9 + hz * 7, -14], [-5 + hz * 7, -14], [-9 + hz * 7, -6]], '#ffd84a');
        // 모래주머니 성벽
        for (var sb = 0; sb < 7; sb++) ell(ctx, -72 + sb * 24, -3, 15, 8, sb % 2 ? '#c2b283' : '#b6a678');
        for (var sb2 = 0; sb2 < 6; sb2++) ell(ctx, -60 + sb2 * 24, -13, 15, 8, sb2 % 2 ? '#b6a678' : '#c2b283');
        // 철조망
        ctx.strokeStyle = 'rgba(60,66,56,.85)'; ctx.lineWidth = 1.6;
        for (var wz = 0; wz < 5; wz++) { ctx.beginPath(); ctx.arc(-40 + wz * 20, -66, 5, 0, Math.PI * 2); ctx.stroke(); }
        ctx.beginPath(); ctx.moveTo(-46, -66); ctx.lineTo(46, -66); ctx.stroke();
        // 탐조등 불빛
        ctx.globalAlpha = 0.16 + Math.sin(t * 2.4) * 0.05;
        poly(ctx, [[34, -104], [96, -150], [110, -30]], 'rgba(255,246,180,.9)');
        ctx.globalAlpha = 1;
        rr(ctx, 30, -112, 12, 10, 3, edge, '#1c2418', 1.6);
        // 깃발
        line(ctx, 46, -108, 46, -142, edge, 2.4);
        poly(ctx, [[46, -142], [72 + Math.sin(t * 4) * 2, -136], [46, -128]], '#3f8c3a', '#26572a', 1.4);
        // 포탑 마운트 캣워크
        rr(ctx, -62, -102, 124, 12, 4, '#96a08c', edge, 2.4);
        for (var mc = 0; mc < 7; mc++) rr(ctx, -56 + mc * 18, -94, 8, 8, 2, '#6f7868', edge, 1.2);
        return -210;
      }

      /* ── ERA 4 · 미래: 사이버 요새 ─────────── */
      function drawBaseCyber(t) {
        var pulse = 0.55 + Math.sin(t * 2.8) * 0.35;
        // 안티그라비티 추진 불꽃
        for (var th = -1; th <= 1; th += 2) {
          ctx.globalAlpha = 0.55;
          poly(ctx, [[th * 44 - 12, 0], [th * 44, 20 + Math.sin(t * 12 + th) * 4], [th * 44 + 12, 0]], 'rgba(34,227,255,.8)');
          ctx.globalAlpha = 1;
        }
        var hull = lg(0, -200, 0, 0, [[0, '#7a83c8'], [0.45, '#4f5698'], [1, '#2a2e5e']]);
        var edge = '#1c2050';
        // 기단
        rpoly(ctx, [[-92, 0], [-80, -34], [80, -34], [92, 0]], '#3a3f7a', edge, 3, 10);
        rr(ctx, -74, -28, 148, 8, 4, 'rgba(34,227,255,' + (0.5 + pulse * 0.4).toFixed(2) + ')');
        // 좌우 테크 포드
        rpoly(ctx, [[-84, -34], [-88, -84], [-64, -112], [-42, -92], [-42, -34]], '#525a9e', edge, 2.8, 10);
        rpoly(ctx, [[84, -34], [88, -84], [64, -112], [42, -92], [42, -34]], '#525a9e', edge, 2.8, 10);
        rr(ctx, -78, -78, 24, 8, 4, '#ff4fd8'); rr(ctx, 54, -78, 24, 8, 4, '#ff4fd8');
        rr(ctx, -74, -58, 16, 16, 4, 'rgba(34,227,255,.65)'); rr(ctx, 58, -58, 16, 16, 4, 'rgba(34,227,255,.65)');
        // 메인 타워
        rpoly(ctx, [[-46, -34], [-42, -118], [42, -118], [46, -34]], hull, edge, 3, 10);
        rpoly(ctx, [[-30, -118], [-24, -164], [24, -164], [30, -118]], '#5d66b8', edge, 2.8, 8);
        // 네온 회로
        ctx.strokeStyle = 'rgba(34,227,255,' + (0.45 + pulse * 0.45).toFixed(2) + ')'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-34, -50); ctx.lineTo(-34, -108); ctx.lineTo(-20, -108); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(34, -50); ctx.lineTo(34, -108); ctx.lineTo(20, -108); ctx.stroke();
        // 중앙 리액터 창
        rpoly(ctx, [[-16, -100], [16, -100], [20, -76], [0, -62], [-20, -76]], '#141a44', edge, 2.4, 4);
        ctx.globalAlpha = 0.55 + pulse * 0.4;
        rpoly(ctx, [[-11, -96], [11, -96], [14, -78], [0, -68], [-14, -78]], 'rgba(34,227,255,.7)', '#7df3ff', 1.4, 3);
        ctx.globalAlpha = 1;
        cir(ctx, 0, -82, 4.2, '#e6fcff');
        // 첨탑 + 궤도 구체
        rpoly(ctx, [[-12, -164], [-4, -196], [4, -196], [12, -164]], '#6f78d0', edge, 2.4, 4);
        line(ctx, 0, -196, 0, -218, '#7df3ff', 2.6);
        ctx.globalAlpha = 0.5 + pulse * 0.4;
        cir(ctx, 0, -226, 12, 'rgba(34,227,255,.35)');
        ctx.globalAlpha = 1;
        cir(ctx, 0, -226, 6, '#d8fbff', '#22e3ff', 2);
        ctx.save();
        ctx.translate(0, -226);
        ctx.rotate(t * 1.4);
        ctx.strokeStyle = 'rgba(255,79,216,.8)'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.ellipse(0, 0, 19, 6, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        // 에너지 실드 아크
        ctx.globalAlpha = 0.22 + pulse * 0.16;
        ctx.strokeStyle = '#7df3ff'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, -60, 104, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
        ctx.globalAlpha = 1;
        // 포탑 마운트 네온 플랫폼
        rr(ctx, -62, -104, 124, 12, 5, '#5d66b8', edge, 2.4);
        for (var mc = 0; mc < 3; mc++) rr(ctx, -58 + mc * 40, -100, 36, 4, 2, 'rgba(34,227,255,.7)');
        return -232;
      }

      /* ── ERA 5 · 우주: 은하 정거장 코어 ───── */
      function drawBaseSpace(t) {
        var pulse = 0.55 + Math.sin(t * 2.2) * 0.35;
        var edge = '#1a1c46';
        // 부양 추진 불꽃
        for (var th = -1; th <= 1; th += 2) {
          var fx = th * 52;
          ctx.globalAlpha = 0.65;
          poly(ctx, [[fx - 14, 0], [fx + Math.sin(t * 10 + th) * 4, 26], [fx + 14, 0]], 'rgba(120,220,255,.85)');
          poly(ctx, [[fx - 7, 0], [fx + Math.sin(t * 14) * 2, 16], [fx + 7, 0]], '#e6fcff');
          ctx.globalAlpha = 1;
        }
        // 도킹 암 + 태양광 패널
        for (var da = -1; da <= 1; da += 2) {
          rpoly(ctx, [[da * 46, -60], [da * 96, -72], [da * 100, -52], [da * 46, -36]], '#5961ad', edge, 2.8, 8);
          rr(ctx, da * 92 - 5, -76, 10, 30, 4, '#7e88d8', edge, 2);
          cir(ctx, da * 96, -80, 4, '#7df3ff', '#22e3ff', 1.6);
          ctx.save();
          ctx.translate(da * 78, -96);
          ctx.rotate(da * 0.22);
          rr(ctx, -18, -10, 36, 20, 3, '#2a3f9a', '#7df3ff', 1.6);
          ctx.strokeStyle = 'rgba(125,243,255,.5)'; ctx.lineWidth = 1;
          for (var pl = -1; pl <= 1; pl++) { ctx.beginPath(); ctx.moveTo(pl * 9, -10); ctx.lineTo(pl * 9, 10); ctx.stroke(); }
          ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(18, 0); ctx.stroke();
          ctx.restore();
        }
        // 하부 도넛 링
        rr(ctx, -66, -46, 132, 30, 14, '#4a519e', edge, 3);
        rr(ctx, -56, -40, 112, 8, 4, 'rgba(160,220,255,' + (0.45 + pulse * 0.3).toFixed(2) + ')');
        // 중앙 코어 돔
        var cg = rg(-18, -126, 4, 0, -108, 60, [[0, '#ffffff'], [0.25, '#bfe9ff'], [0.55, '#6f9cf0'], [1, '#2f3a8a']]);
        cir(ctx, 0, -108, 50, cg, edge, 3);
        ctx.strokeStyle = 'rgba(20,24,70,.55)'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(0, -108, 42, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-50, -108); ctx.lineTo(50, -108); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -158); ctx.lineTo(0, -58); ctx.stroke();
        // 반응로 (발광)
        ctx.globalAlpha = 0.45 + pulse * 0.4;
        cir(ctx, 0, -108, 30, 'rgba(125,243,255,.5)');
        ctx.globalAlpha = 1;
        cir(ctx, 0, -108, 19, '#101a52', '#7df3ff', 2.4);
        var core = rg(0, -108, 1, 0, -108, 17, [[0, '#ffffff'], [0.35, '#bfe9ff'], [0.7, '#7a5cff'], [1, '#2a1a7a']]);
        cir(ctx, 0, -108, 15, core);
        cir(ctx, -4, -112, 4, 'rgba(255,255,255,.85)');
        // 궤도 고리 2개 (회전)
        ctx.save();
        ctx.translate(0, -108);
        ctx.rotate(t * 0.6);
        ctx.strokeStyle = 'rgba(190,170,255,.85)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(0, 0, 66, 18, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(125,243,255,.6)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.ellipse(0, 0, 58, 14, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        ctx.save();
        ctx.translate(0, -108);
        ctx.rotate(-t * 0.45 + 0.5);
        ctx.strokeStyle = 'rgba(125,243,255,.65)'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.ellipse(0, 0, 74, 22, 0, 0, Math.PI * 2); ctx.stroke();
        cir(ctx, 74, 0, 4, '#ffffff', '#7df3ff', 1.4);
        ctx.restore();
        // 상단 안테나 첨탑
        rpoly(ctx, [[-10, -156], [-4, -186], [4, -186], [10, -156]], '#7e88d8', edge, 2.4, 3);
        line(ctx, 0, -186, 0, -210, '#c9d0ff', 2.4);
        ctx.globalAlpha = 0.55 + pulse * 0.4;
        cir(ctx, 0, -216, 10, 'rgba(160,220,255,.4)');
        ctx.globalAlpha = 1;
        cir(ctx, 0, -216, 4.4, '#ffffff', '#7df3ff', 1.6);
        // 에너지 실드 돔
        ctx.globalAlpha = 0.16 + pulse * 0.14;
        ctx.strokeStyle = '#9b8bff'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, -84, 114, Math.PI * 1.06, Math.PI * 1.94); ctx.stroke();
        ctx.fillStyle = 'rgba(125,180,255,.10)';
        ctx.beginPath(); ctx.arc(0, -84, 114, Math.PI * 1.06, Math.PI * 1.94); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 1;
        // 포탑 마운트 메탈 선반
        rr(ctx, -62, -104, 124, 12, 6, '#7e88d8', edge, 2.4);
        for (var mc = 0; mc < 3; mc++) rr(ctx, -58 + mc * 40, -100, 36, 4, 2, 'rgba(190,240,255,.8)');
        return -224;
      }

      /* ── 포탑 (시대 × 3역할) ─────────────── */
      function drawTurret(tx, y, era, t, side, type) {
        var lv = t.lv;
        var cfg = turretDef(era, type);
        var role = cfg.k;
        var pal = [
          { body: '#a97642', body2: '#8a5c30', dark: '#4a2e14', trim: '#e8dcc0', glow: '#ffb347', glow2: '#fff3c0', barrel: '#7a5228', metal: '#c9b48a' },
          { body: '#c9c3b4', body2: '#a9a394', dark: '#4d4a42', trim: '#ffd84a', glow: '#ffcf6a', glow2: '#fff6cc', barrel: '#7a4a2a', metal: '#d9d4c8' },
          { body: '#b06a44', body2: '#8a5234', dark: '#4a2a14', trim: '#ffd84a', glow: '#ffb347', glow2: '#fff3c0', barrel: '#4a4a48', metal: '#c98a5a' },
          { body: '#8a9382', body2: '#6f7868', dark: '#2f3628', trim: '#ffd84a', glow: '#7df3ff', glow2: '#e6fcff', barrel: '#3e4638', metal: '#a7af9e' },
          { body: '#5d66b8', body2: '#3f4580', dark: '#161a44', trim: '#22e3ff', glow: '#22e3ff', glow2: '#e6fcff', barrel: '#2b2f62', metal: '#7a83c8' },
          { body: '#7e88d8', body2: '#4a519e', dark: '#14163e', trim: '#a78bfa', glow: '#7df3ff', glow2: '#ffffff', barrel: '#2a2e62', metal: '#c9d0ff' }
        ][era];
        var pulse = 0.6 + Math.sin(st.time * 4 + tx) * 0.3;

        ctx.save();
        ctx.translate(tx, y);
        if (side === 'e') ctx.scale(-1, 1);
        // 받침대
        ell(ctx, 0, 46, 22, 6, 'rgba(10,16,40,.35)');
        rpoly(ctx, [[-18, 45], [-15, 22], [15, 22], [18, 45]], pal.body2, pal.dark, 2.4, 5);
        rr(ctx, -15, 18, 30, 8, 4, pal.metal, pal.dark, 2);
        // 레벨 핍
        for (var i = 0; i < lv; i++) cir(ctx, -8 + i * 8, 38, 2.8, '#ffd84a', '#8a5a00', 1);
        if (lv >= 2) rr(ctx, -15, 22, 30, 3, 1.5, pal.trim);

        // 회전하는 무기 머리
        ctx.save();
        ctx.translate(0, 8);
        ctx.rotate(clamp(t.ang || 0, -1.15, 1.15));
        rr(ctx, -9, 2, 18, 16, 5, pal.body2, pal.dark, 2.2);
        if (role === 'rapid') drawTurretRapid(era, pal, pulse);
        else if (role === 'splash') drawTurretHeavy(era, pal, pulse);
        else if (role === 'sniper') drawTurretSniper(era, pal, pulse);
        else drawTurretSlow(era, pal, pulse);
        ctx.restore();

        // 최고 레벨 별 배지
        if (lv >= 3) star(ctx, 19, -26, 5, 6, 2.6, 0, '#ffd84a');
        ctx.restore();
      }

      function drawTurretRapid(era, pal, pulse) {
        if (era <= 1) {
          // 뼈/나무 투석 포크
          rr(ctx, -14, -12, 28, 16, 7, pal.body, pal.dark, 2.4);
          ctx.strokeStyle = pal.barrel; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(4, -12); ctx.quadraticCurveTo(22, -24, 33, -10); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(4, -12); ctx.quadraticCurveTo(22, 0, 33, -10); ctx.stroke();
          cir(ctx, 27, -13, 4.6, pal.metal, pal.dark, 1.4);
          cir(ctx, 4, 0, 3.6, pal.glow, pal.dark, 1.2);
          if (era === 1) { poly(ctx, [[8, -14], [34, -10], [8, -8]], pal.trim, pal.dark, 1); }
        } else if (era <= 3) {
          // 다연장 기관포
          rr(ctx, -15, -12, 30, 18, 7, pal.body, pal.dark, 2.4);
          rr(ctx, -8, -17, 16, 10, 4, pal.body2, pal.dark, 1.8);
          for (var b = 0; b < 3; b++) rr(ctx, 8, -14 + b * 6.4, 30, 4.6, 2, pal.barrel, pal.dark, 1.4);
          rr(ctx, 34, -15, 6, 18, 2.4, pal.metal, pal.dark, 1.4);
          cir(ctx, -4, 1, 4.6, pal.glow, pal.dark, 1.3);
          if (era === 2) cir(ctx, -15, 1, 5.4, pal.metal, pal.dark, 1.4);
          else rr(ctx, -19, -4, 8, 12, 3, pal.body2, pal.dark, 1.4);
        } else {
          // 광자 쌍열 레이저
          rpoly(ctx, [[-16, -13], [10, -13], [20, -7], [20, 6], [10, 12], [-16, 12]], pal.body, pal.dark, 2.4, 6);
          rr(ctx, 14, -10, 28, 5.4, 2.4, pal.barrel, pal.trim, 1.4);
          rr(ctx, 14, 3, 28, 5.4, 2.4, pal.barrel, pal.trim, 1.4);
          rr(ctx, 34, -12, 6, 9, 2.4, pal.glow, pal.dark, 1.2);
          rr(ctx, 34, 2, 6, 9, 2.4, pal.glow, pal.dark, 1.2);
          ctx.globalAlpha = 0.5 + pulse * 0.4;
          cir(ctx, 0, -1, 8, 'rgba(125,243,255,.4)');
          ctx.globalAlpha = 1;
          cir(ctx, 0, -1, 4.6, pal.glow, pal.dark, 1.3);
          cir(ctx, -1.4, -2.4, 1.8, '#ffffff');
        }
      }

      function drawTurretHeavy(era, pal, pulse) {
        if (era === 0) {
          // 바위 투척 팔
          rpoly(ctx, [[-16, -12], [8, -16], [14, 4], [-14, 10]], pal.body, pal.dark, 2.4, 6);
          ctx.save();
          ctx.translate(2, -10);
          ctx.rotate(-0.5);
          rr(ctx, 0, -3.4, 34, 6.8, 3, pal.barrel, pal.dark, 1.6);
          cir(ctx, 38, 0, 9.4, '#9aa2ad', '#4a505c', 1.8);
          cir(ctx, 35, -3, 3.2, '#c3cad4');
          ctx.restore();
          cir(ctx, -6, 0, 3.4, pal.glow, pal.dark, 1.1);
        } else {
          rpoly(ctx, [[-18, -14], [12, -14], [20, -8], [20, 8], [12, 14], [-18, 14]], pal.body, pal.dark, 2.6, 7);
          rr(ctx, 12, -8, 28, 16, 5, pal.barrel, pal.dark, 2.2);
          rr(ctx, 22, -6, 7, 12, 2.4, pal.metal, pal.dark, 1.4);
          rr(ctx, 34, -10, 10, 20, 4, pal.metal, pal.dark, 2);
          cir(ctx, 44, 0, 6.4, pal.dark);
          cir(ctx, 44, 0, 4.4, pal.glow);
          rpoly(ctx, [[6, -16], [18, -20], [22, 0], [18, 20], [6, 16]], pal.body2, pal.dark, 2.2, 4);
          cir(ctx, 13, 0, 2.6, pal.trim);
          cir(ctx, -8, 0, 4.2, pal.glow, pal.dark, 1.2);
          if (era >= 4) { rr(ctx, 28, -12, 18, 4, 2, pal.trim); }
        }
      }

      function drawTurretSniper(era, pal, pulse) {
        rpoly(ctx, [[-15, -11], [10, -11], [16, -5], [16, 6], [10, 11], [-15, 11]], pal.body, pal.dark, 2.4, 6);
        rr(ctx, 8, -3.4, 42, 6.8, 3.2, pal.barrel, pal.dark, 1.8);
        rr(ctx, 40, -5.4, 8, 10.8, 3, pal.metal, pal.dark, 1.6);
        rr(ctx, 16, -9, 14, 4, 1.8, pal.body2, pal.dark, 1.2);
        cir(ctx, 30, -7, 2, pal.glow);
        ctx.globalAlpha = 0.5 + Math.sin(st.time * 3 + 1) * 0.3;
        cir(ctx, 49, 0, 4, pal.glow);
        ctx.globalAlpha = 1;
        cir(ctx, -4, 0, 3.4, pal.glow, pal.dark, 1.1);
        if (era === 1) poly(ctx, [[-15, -11], [-25, -16], [-18, -6]], pal.trim, pal.dark, 1.2);
        if (era >= 4) rr(ctx, -12, -14, 18, 4, 2, pal.trim);
      }

      function drawTurretSlow(era, pal, pulse) {
        rpoly(ctx, [[-13, -10], [12, -10], [16, 6], [10, 14], [-14, 14], [-16, 2]], pal.body, pal.dark, 2.4, 6);
        if (era <= 1) {
          // 얼음 크리스털 토템
          line(ctx, 2, -4, 4, -26, pal.barrel, 3.4);
          poly(ctx, [[4, -46], [13, -31], [4, -25], [-5, -31]], '#bfe9ff', '#5bb8e8', 1.6);
          poly(ctx, [[4, -41], [9, -32], [4, -28]], '#e6fcff');
          ctx.globalAlpha = 0.3 + pulse * 0.25;
          cir(ctx, 4, -32, 11, 'rgba(125,220,255,.6)');
          ctx.globalAlpha = 1;
        } else if (era === 4) {
          // 테슬라 코일
          line(ctx, 0, -6, 0, -26, pal.barrel, 3.6);
          for (var r = 0; r < 3; r++) ell(ctx, 0, -12 - r * 6, 12 - r * 2.4, 3.4, pal.metal, pal.dark, 1.4);
          ctx.globalAlpha = 0.55 + pulse * 0.4;
          cir(ctx, 0, -34, 10, 'rgba(180,140,255,.5)');
          ctx.globalAlpha = 1;
          cir(ctx, 0, -34, 4.4, pal.glow, pal.dark, 1.4);
          ctx.strokeStyle = pal.glow; ctx.lineWidth = 1.4;
          var ar = Math.sin(st.time * 20) * 3;
          ctx.beginPath(); ctx.moveTo(0, -38); ctx.lineTo(6 + ar, -44); ctx.lineTo(2, -49); ctx.stroke();
        } else {
          // 중력장 발생기: 부유 구체 + 회전 고리
          ctx.globalAlpha = 0.4 + pulse * 0.35;
          cir(ctx, 0, -24, 18, 'rgba(120,110,255,.4)');
          ctx.globalAlpha = 1;
          cir(ctx, 0, -24, 9.4, '#2a2470', pal.trim, 2);
          cir(ctx, 0, -24, 4.8, pal.glow);
          cir(ctx, -1.6, -26, 1.8, '#ffffff');
          ctx.save();
          ctx.translate(0, -24);
          ctx.rotate(st.time * 1.8);
          ctx.strokeStyle = pal.trim; ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.ellipse(0, 0, 16, 5, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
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
        laser: 65, mech: 92, colossus: 104,
        saber: 72, starsniper: 70, cruiser: 84
      };
      var ART_GUN = { sling: 27, musket: 35, grenadier: 39, cannon: 29, rifle: 37.5, bazooka: 44, tank: 40, laser: 39, mech: 58, colossus: 62, starsniper: 38, cruiser: 36 };
      var ART_MUZ = { sling: 16, musket: 57, grenadier: 14, cannon: 48, rifle: 48, bazooka: 52, tank: 55, laser: 55, mech: 52, colossus: 70, starsniper: 60, cruiser: 62 };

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
        if (u.era >= 5) return u.art === 'saber' ? '#8ff5ff' : '#c9a6ff';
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
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        var bob = Math.sin(u.walk * 7.5) * 1.1;
        if (u.pullT > 0) bob += Math.sin(u.t * 26) * 1.6;
        ctx.translate(0, bob);
        var lunge = u.atk > 0 ? Math.sin(u.atk * Math.PI) * 4.5 : 0;
        ctx.translate(lunge, 0);
        var atk = u.atk, walk = u.walk, tt = u.t;

        if (u.slowT > 0) {
          ctx.globalAlpha = 0.55;
          ctx.beginPath();
          ctx.ellipse(0, -2, 20, 7, 0, 0, Math.PI * 2);
          ctx.strokeStyle = '#8fe3ff'; ctx.lineWidth = 2.2; ctx.stroke();
          ctx.globalAlpha = 1;
        }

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
          case 'saber': drawSaber(atk, walk, tt); break;
          case 'starsniper': drawStarsniper(atk, walk, tt); break;
          case 'cruiser': drawCruiser(atk, walk, tt); break;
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
        rpoly(ctx, [[-8, -40], [-15 - fl, -30], [-13, -19], [-8, -22]], '#6d4a26', '#3f2812', 1.4);
        // 몸통
        rpoly(ctx, [[-10, -42], [8, -44], [11, -30], [6, -22], [-8, -22], [-11, -32]], '#c98a55', '#6b4522', 1.8);
        // 가죽 조끼 + 멜빵
        rpoly(ctx, [[-10, -41], [-2, -43], [-3, -25], [-8, -23], [-11, -32]], '#8a5a2c', '#4a2e14', 1.4);
        line(ctx, -3, -42, 8, -29, '#5c3a1a', 2.2);
        cir(ctx, 8, -30, 1.4, '#e8d9b0');
        // 털 어깨 갑옷
        ell(ctx, -6, -42, 6.5, 4.5, '#7a5228');
        rpoly(ctx, [[-12, -42], [-10, -46], [-8, -43], [-6, -47], [-4, -43], [-2, -45], [-1, -41]], '#9a6c38');
        // 허리 가죽띠 + 해골 장식
        rr(ctx, -10, -26, 20, 4, 1.6, '#5a3a1a', '#2f1c0a', 1.2);
        cir(ctx, 1, -24, 2.2, '#efe7d2', '#8a7a5a', 1);
        cir(ctx, 0.3, -24.4, 0.5, '#5a3a1a'); cir(ctx, 1.8, -24.4, 0.5, '#5a3a1a');
        // 목걸이(이빨)
        for (var i = 0; i < 3; i++) rpoly(ctx, [[-4 + i * 3, -41], [-3 + i * 3, -37.5], [-1.6 + i * 3, -40]], '#f2ead6');
        // 머리 + 수염
        cir(ctx, 3, -49, 6.6, '#d99a66', '#7a4a24', 1.6);
        rpoly(ctx, [[-1, -47], [2, -42.5], [7, -44], [8.5, -48], [4, -46.5]], '#4a2e14');
        // 전쟁 페인트
        line(ctx, 4, -51, 8, -50, '#c8324a', 1.6);
        line(ctx, 5, -48.6, 8, -48, '#c8324a', 1.4);
        // 눈
        cir(ctx, 6, -50.2, 1.25, '#fff'); cir(ctx, 6.6, -50.2, 0.75, '#1c120a');
        // 뿔 투구 (짐승 가죽 + 뼈)
        rpoly(ctx, [[-4, -52], [0, -58.5], [9, -57], [10.5, -52], [4, -53.5], [-2, -51]], '#6b4a24', '#3a2610', 1.5);
        rpoly(ctx, [[-4, -53], [-10, -60], [-13, -57], [-6, -51]], '#efe7d2', '#a89872', 1.3);
        rpoly(ctx, [[8, -57], [15, -63], [18, -59], [11, -53]], '#efe7d2', '#a89872', 1.3);
        rpoly(ctx, [[-0.5, -57.5], [3, -61.5], [6, -56.5]], '#b8a98a');
        // 팔 + 몽둥이
        ctx.save();
        ctx.translate(6, -36);
        ctx.rotate(-0.85 + swing * 2.25);
        rpoly(ctx, [[-1, -2], [10, -3], [11, 2], [0, 3]], '#c98a55', '#6b4522', 1.4);
        line(ctx, 2, 0.5, 8, 0, '#a06c38', 1.2);
        line(ctx, 8, 0, 26, -3, '#7a5228', 5.4);
        line(ctx, 8, 0, 26, -3, '#a06c38', 2.2);
        ell(ctx, 29, -3.4, 7.5, 6.5, '#8a5c2c', '#4a2e14', 1.6);
        // 가시(뼈/돌)
        rpoly(ctx, [[27, -10], [29, -15], [31, -9.5]], '#efe7d2', '#a89872', 1);
        rpoly(ctx, [[33, -8], [38, -10.5], [34.5, -5.5]], '#efe7d2', '#a89872', 1);
        rpoly(ctx, [[24, 1], [25, 6], [28, 2.5]], '#efe7d2', '#a89872', 1);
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
        rpoly(ctx, [[-7, -24], [7, -24], [6, -16], [-6, -16]], '#8a5a2c', '#4a2e14', 1.3);
        // 몸통
        rpoly(ctx, [[-7.5, -40], [6.5, -41], [8, -30], [5, -23], [-6.5, -23], [-8.5, -30]], '#b87a4a', '#6b4522', 1.5);
        // 가죽 어깨띠 + 돌주머니(등 뒤)
        line(ctx, 6, -39, -6, -27, '#5c3a1a', 2.6);
        ell(ctx, -7.5, -32, 3.4, 5, '#7a5228', '#3f2812', 1.2);
        cir(ctx, -8.5, -36, 1.6, '#9aa2ad'); cir(ctx, -6.8, -34.2, 1.5, '#9aa2ad');
        // 목걸이(조개/뼈)
        cir(ctx, -2, -37.5, 1.1, '#efe7d2'); cir(ctx, 1.2, -37.8, 1.1, '#efe7d2'); cir(ctx, 4, -37, 1.1, '#efe7d2');
        // 머리 + 머리띠
        cir(ctx, 2, -46, 6, '#d99a66', '#7a4a24', 1.4);
        rpoly(ctx, [[-4.5, -49], [2, -52.5], [9, -48.5], [8, -46], [-4, -46.5]], '#4a3018', '#2f1c0c', 1.2);
        line(ctx, -4.5, -49.5, 1, -51.5, '#e8dcc0', 1.2);
        // 깃털 2장 (바람에 흔들림)
        var fw = Math.sin(t * 4 + walk) * 1.6;
        rpoly(ctx, [[-4, -50], [-10 - fw, -58], [-6 - fw * 0.4, -51]], '#c8324a', '#7a1d2c', 1);
        rpoly(ctx, [[-5, -49], [-12 - fw * 0.8, -52], [-6, -47.5]], '#e8dcc0', '#8a7a5a', 1);
        cir(ctx, 4.6, -46.5, 1.1, '#1c120a');
        line(ctx, 2.6, -44.5, 5.2, -44, '#c8324a', 1.2);
        // 팔 + 돌팔매
        ctx.save();
        ctx.translate(4, -36);
        if (atk > 0) ctx.rotate(-0.4 + (th - 0.35) * 2.4);
        else ctx.rotate(-0.25 + Math.sin(walk * 6) * 0.15);
        rpoly(ctx, [[-1, -2], [9, -2.5], [9, 2], [0, 2.5]], '#c98a55', '#6b4522', 1.2);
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
          rpoly(ctx, [[fx2, -30], [fx2 + 4.5, -22 - (k % 2) * 2], [fx2 + 9, -30]], '#5c3d22');
        }
        rpoly(ctx, [[-30, -46], [-35, -38], [-30, -36]], '#5c3d22');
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
        for (var d = 0; d < 3; d++) rpoly(ctx, [[-8 + d * 9, -59.5], [-4.5 + d * 9, -55], [-1 + d * 9, -59.5]], '#ffd84a');
        // 토템 깃발(등 뒤)
        line(ctx, -16, -60, -20, -88, '#5c3a1a', 2);
        rpoly(ctx, [[-20, -88], [-32, -84], [-20, -79]], '#e8dcc0', '#8a7a5a', 1.2);
        rpoly(ctx, [[-24, -84], [-27, -86], [-24.5, -86.5]], '#c8324a');
        // 머리 (공격 시 들이받기)
        ctx.save();
        ctx.translate(32, -46);
        ctx.rotate(thrust * 0.22);
        ell(ctx, -6, -8, 8, 11, '#5c3d22');
        ell(ctx, -5, -8, 5, 8, '#8a6238');
        ell(ctx, 10, -2, 15, 14, '#7a5833');
        ell(ctx, 12, -6, 13, 9, '#8f6640');
        cir(ctx, 15, -5, 1.9, '#fff'); cir(ctx, 15.8, -5, 1.1, '#1c120a');
        rpoly(ctx, [[11, -9], [19, -8], [18, -6.5]], '#4a2f18');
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
        rpoly(ctx, [[-2, -12], [2, -20], [8, -15], [12, -21], [16, -14], [22, -18], [24, -10], [12, -14]], '#5c3d22');
        ctx.restore();
        // 기수 (부족 추장)
        rr(ctx, -2, -76, 13, 17, 4, '#a06c38', '#5c3a1a', 1.5);
        line(ctx, -2, -71, 11, -68, '#efe7d2', 1.6);
        rpoly(ctx, [[-3, -76], [2, -82], [9, -78], [10, -74], [-2, -74]], '#6b4a24', '#3a2610', 1.2);
        cir(ctx, 5.5, -83, 5.4, '#d99a66', '#7a4a24', 1.4);
        rpoly(ctx, [[0.5, -87], [-5, -95], [-7, -91], [-1, -85]], '#efe7d2', '#a89872', 1.1);
        rpoly(ctx, [[10, -87], [16, -95], [18, -91], [12, -85]], '#efe7d2', '#a89872', 1.1);
        rpoly(ctx, [[2, -87.5], [5.5, -92.5], [9.5, -87]], '#c8324a', '#7a1d2c', 1.1);
        cir(ctx, 7.4, -83.6, 1, '#1c120a');
        // 창
        ctx.save();
        ctx.translate(10, -74);
        ctx.rotate(0.15 - thrust * 0.5);
        line(ctx, -14, 6, 30, -8, '#7a5228', 2.6);
        rpoly(ctx, [[30, -8], [40, -12], [33, -4]], '#efe7d2', '#a89872', 1.2);
        rpoly(ctx, [[24, -6.5], [28, -13], [29, -4]], '#c8324a');
        ctx.restore();
        // 기수 팔
        rpoly(ctx, [[9, -72], [15, -70], [14, -66], [9, -67]], '#c98a55', '#6b4522', 1.2);
      }

      /* ── ERA 1 · 중세 기사 시대 ─────────────── */

      function drawSword(atk, walk, t) {
        var sw = Math.sin(walk * 7.5) * 3.2;
        var swing = atk > 0 ? Math.sin(atk * Math.PI) : 0;
        // 망토 (바람에 펄럭)
        var fl = Math.sin(t * 3.4 + walk * 2) * 2;
        rpoly(ctx, [[-7, -41], [-16 - fl, -33], [-13 + fl * 0.4, -16], [-6, -22]], '#a3223a', '#5e1122', 1.5);
        rpoly(ctx, [[-7, -41], [-12 - fl * 0.5, -30], [-9, -20], [-5, -24]], '#c8324a');
        // 다리 (정강이 갑옷)
        line(ctx, -2.5, -24, -2.5 + sw, -5, '#e8ccb0', 4.2);
        line(ctx, 3, -24, 3 - sw, -5, '#f0d6ba', 4.2);
        rr(ctx, -5.3 + sw * 0.8, -12, 5.5, 8, 2, '#c3ccd9', '#5a6478', 1.3);
        rr(ctx, 0.3 - sw * 0.8, -12, 5.5, 8, 2, '#d3dbe6', '#5a6478', 1.3);
        ell(ctx, -2.5 + sw, -1.8, 4.6, 2.4, '#6b4a24', '#3a2610', 1.2);
        ell(ctx, 3 - sw, -1.8, 4.6, 2.4, '#7a552a', '#3a2610', 1.2);
        cir(ctx, 0.5, -13, 2.2, '#c3ccd9', '#5a6478', 1.2);
        // 청동 흉갑
        rpoly(ctx, [[-8, -42], [7, -43], [9, -30], [5, -22], [-7, -22], [-9, -31]], '#c79a4a', '#6b4d1c', 1.6);
        line(ctx, -5, -38, 5, -38, '#e8c47a', 1.6);
        line(ctx, 0, -41, 0, -24, '#8a6428', 1.4);
        rpoly(ctx, [[-7, -31], [0, -28], [6, -31], [5, -25], [0, -23], [-6, -25]], '#8a6428');
        // 허리 가죽 띠 + 페테루게스
        rr(ctx, -8, -26, 17, 3.6, 1.5, '#5c3a1a', '#2f1c0a', 1.1);
        for (var p = 0; p < 4; p++) {
          rpoly(ctx, [[-7 + p * 4.2, -22], [-4.2 + p * 4.2, -22], [-4.6 + p * 4.2, -14.5], [-6.6 + p * 4.2, -14.5]], '#8a5a2c', '#4a2e14', 1);
        }
        // 둥근 방패 (앞팔) — 크게
        ctx.save();
        ctx.translate(9 + swing * 2.5, -32);
        ctx.rotate(-0.12 + swing * 0.25);
        ell(ctx, 0, 0, 12.5, 13.5, '#8a1d2c');
        cir(ctx, 0, 0, 12, '#c8324a', '#ffd84a', 2.2);
        cir(ctx, 0, 0, 9.4, '#b02a40');
        rpoly(ctx, [[0, -8], [2.6, -1.5], [8, -1.5], [3.6, 2.4], [5.4, 8], [0, 4.4], [-5.4, 8], [-3.6, 2.4], [-8, -1.5], [-2.6, -1.5]], '#ffd84a', '#a37a12', 1);
        cir(ctx, 0, 0, 3.1, '#e8c47a', '#8a6428', 1.4);
        cir(ctx, -0.8, -0.8, 1, '#fff3c0');
        ctx.restore();
        // 머리 + 투구
        cir(ctx, 2.5, -47.5, 5.6, '#e8ccb0', '#7a5230', 1.4);
        cir(ctx, 4.6, -48, 1, '#1c120a');
        ctx.beginPath(); ctx.arc(2.5, -48.5, 6.8, Math.PI, Math.PI * 2); ctx.fillStyle = '#c3ccd9'; ctx.fill();
        ctx.strokeStyle = '#5a6478'; ctx.lineWidth = 1.4; ctx.stroke();
        rr(ctx, -4.5, -49.5, 14, 3, 1.4, '#aeb8c8', '#5a6478', 1.2);
        rpoly(ctx, [[2.5, -49.5], [6, -55], [9.5, -49.5]], '#9aa6b8', '#5a6478', 1.2);
        rr(ctx, -4.5, -48.5, 3, 7, 1.4, '#c3ccd9', '#5a6478', 1.1);
        // 붉은 부채꼴 깃털(트랜스버스 크레스트)
        var cw = Math.sin(t * 5 + walk * 2) * 1.2;
        rpoly(ctx, [[-5, -56], [1 + cw * 0.5, -64], [8 + cw, -63], [13 + cw * 0.6, -55], [10, -56], [4 + cw * 0.4, -59], [-1, -55]], '#c8324a', '#6e1424', 1.4);
        line(ctx, -2, -56.5, 4 + cw * 0.4, -60.5, '#ff7a8a', 1.4);
        line(ctx, 4, -56.5, 9 + cw * 0.6, -60, '#ff7a8a', 1.2);
        // 검 팔 + 검
        ctx.save();
        ctx.translate(6, -36);
        ctx.rotate(-1.15 + swing * 2.35);
        rpoly(ctx, [[-1, -2.4], [9, -2.8], [10, 2], [0, 2.4]], '#c79a4a', '#6b4d1c', 1.2);
        line(ctx, 8, 0, 13, 0, '#5c3a1a', 3);
        cir(ctx, 7.5, 0, 2.2, '#ffd84a', '#8a6428', 1);
        rr(ctx, 13, -5, 3, 10, 1.4, '#ffd84a', '#8a6428', 1.1);
        rpoly(ctx, [[15.5, -2.6], [39, -1.2], [42, 0], [39, 1.2], [15.5, 2.6]], '#eef3fa', '#7a869c', 1.3);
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
        rpoly(ctx, [[-6, -39], [-16 - fl, -32], [-19 - fl * 0.5, -18], [-10, -20], [-5, -24]], '#3f6a35', '#233d1e', 1.5);
        rpoly(ctx, [[-6, -39], [-12 - fl * 0.6, -30], [-10, -21], [-5, -26]], '#5d8a4a');
        // 다리
        line(ctx, -2.5, -22, -2.5 + sw, -3, '#5c4428', 4.2);
        ell(ctx, -2.5 + sw * 0.9, -2, 4.4, 2.4, '#6e5232', '#33220f', 1.1);
        line(ctx, 3, -22, 3 - sw, -3, '#6e5232', 4.2);
        ell(ctx, 3 - sw * 0.9, -2, 4.4, 2.4, '#7a5c3a', '#33220f', 1.1);
        // 몸통 (튜닉 + 가죽 흉갑)
        rpoly(ctx, [[-7.5, -39], [7, -40], [8.5, -29], [5, -21], [-6.5, -21], [-8.5, -29]], '#6d8f52', '#2f4a26', 1.5);
        rpoly(ctx, [[-7.5, -37], [7, -38], [8, -30], [-8, -29]], '#8a6a3c', '#4a3218', 1.2);
        line(ctx, -7, -34, 7, -35, '#c8b06a', 1.4);
        // 화살통 (등 뒤, 깃털)
        ctx.save();
        ctx.translate(-9, -34);
        ctx.rotate(0.35);
        rr(ctx, -2.5, -8, 5, 16, 2, '#7a5228', '#3f2812', 1.2);
        for (var q = 0; q < 3; q++) {
          line(ctx, -1.4 + q * 1.6, -8, -2.5 + q * 1.6, -15, '#c8b06a', 1.2);
          rpoly(ctx, [[-2.5 + q * 1.6, -15], [-4.4 + q * 1.6, -18], [-1.6 + q * 1.6, -16], [0.4 + q * 1.6, -18.5]], '#e8dcc0', '#8a7a5a', 0.8);
        }
        ctx.restore();
        // 머리 + 후드
        cir(ctx, 2.5, -45, 5.6, '#e0b48b', '#7a5230', 1.3);
        rpoly(ctx, [[-5.5, -45], [-3.5, -53], [4, -55], [10, -50], [9.5, -46], [7.5, -51.5], [1, -51], [-2.5, -46]], '#3f6a35', '#233d1e', 1.4);
        rpoly(ctx, [[3, -51], [11, -49.5], [8.5, -47], [3, -48.5]], '#2f5228');
        cir(ctx, 5.4, -46.8, 1.1, '#1c120a');
        // 후드 깃털
        var fw = Math.sin(t * 4) * 1.4;
        rpoly(ctx, [[-2, -52], [-7 - fw, -61], [-2.5, -54]], '#e8dcc0', '#8a7a5a', 1);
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
          rpoly(ctx, [[25, 0], [30, -2.4], [30, 2.4]], '#dfe6f2', '#7a869c', 0.8);
          rpoly(ctx, [[bx - pull * 13, 0], [bx - pull * 13 - 5, -2.4], [bx - pull * 13 - 4, 0], [bx - pull * 13 - 5, 2.4]], '#e8dcc0');
          ctx.globalAlpha = pull * 0.7;
          cir(ctx, 29, 0, 3.2, 'rgba(255,216,74,.6)');
          ctx.globalAlpha = 1;
        }
        // 앞팔
        rpoly(ctx, [[-1, -1.6], [8, -1.4], [8.6, 1.8], [-0.6, 2]], '#6d8f52', '#2f4a26', 1.2);
        // 뒷손 (시위 당김)
        rpoly(ctx, [[-6, 2.5], [bx - pull * 13, -0.6], [bx - pull * 13 + 0.6, 2.4], [-5, 5]], '#5d8048', '#2f4a26', 1.2);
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
        rpoly(ctx, [[-6, 2], [4, -14], [14, -10], [6, 6]], '#6b4a2d', '#3a2612', 1.4);
        rpoly(ctx, [[4, -17], [22, -16], [28, -7], [20, -3], [4, -7]], '#7a5734', '#3a2612', 1.5);
        rpoly(ctx, [[6, -18], [22, -17], [28, -8], [22, -5], [12, -8]], '#aeb8c8', '#4a5468', 1.4);
        line(ctx, 14, -16, 24, -12, '#e8eef8', 1.2);
        cir(ctx, 20, -9, 1.5, '#1c120a');
        rpoly(ctx, [[12, -18], [8 - fl * 0.4, -26], [16, -19]], '#c8324a', '#6e1424', 1.1);
        ctx.restore();
        // 기사 안장 천
        rr(ctx, -16, -50, 26, 12, 3, '#2b4fc8', '#16265e', 1.5);
        line(ctx, -16, -44.5, 10, -44.5, '#ffd84a', 1.4);
        rpoly(ctx, [[-4, -41], [-1, -47], [2, -41], [5, -46], [8, -41]], '#ffd84a');
        ell(ctx, -2, -42, 18, 5, '#2b4fc8');
        // 기사 몸통 (판금 갑옷)
        rpoly(ctx, [[-8, -64], [8, -65], [10, -50], [5, -44], [-7, -44], [-9, -52]], '#b9c4d6', '#4a5468', 1.6);
        line(ctx, -6, -60, 7, -61, '#eef3fa', 1.4);
        line(ctx, 0, -63, 0, -46, '#7a869c', 1.2);
        // 기사 망토
        rpoly(ctx, [[-7, -64], [-16 - fl, -56], [-22 - fl, -36], [-10, -40], [-6, -48]], '#c8324a', '#6e1424', 1.5);
        rpoly(ctx, [[-7, -64], [-12 - fl * 0.5, -52], [-14 - fl * 0.5, -38], [-8, -44]], '#e2495f');
        // 어깨 갑옷
        cir(ctx, -3, -64, 4.4, '#d3dbe6', '#4a5468', 1.3);
        cir(ctx, 7, -63, 4.2, '#c3ccd9', '#4a5468', 1.3);
        // 투구 (그레이트 헬름)
        rr(ctx, -2, -76, 14, 12, 4, '#d3dbe6', '#4a5468', 1.5);
        line(ctx, 1, -71, 10, -71, '#2a3244', 1.8);
        line(ctx, 5.5, -76, 5.5, -71, '#7a869c', 1);
        cir(ctx, 8, -70.5, 0.8, '#7df3ff');
        // 투구 깃털(붉은 관)
        rpoly(ctx, [[-1, -77], [5 + fl * 0.4, -87], [13 + fl * 0.5, -82], [14, -75], [7, -79], [0, -75]], '#c8324a', '#6e1424', 1.4);
        line(ctx, 3, -79, 9, -83, '#ff7a8a', 1.2);
        // 방패
        rpoly(ctx, [[-12, -60], [-3, -62], [2, -58], [1, -44], [-7, -40], [-13, -46]], '#2b4fc8', '#16265e', 1.6);
        rpoly(ctx, [[-7, -58], [-3.5, -52], [-7, -46], [-10.5, -52]], '#ffd84a');
        // 창 + 페넌트
        ctx.save();
        ctx.translate(4, -58);
        ctx.rotate(-0.16 - thrust * 0.3);
        line(ctx, -24, 0, 44, -3, '#6b4a2d', 3.2);
        rpoly(ctx, [[44, -3], [56, -6.5], [57, -2.5], [46, 0.5]], '#e8eef8', '#6d7a8c', 1.3);
        line(ctx, 46, -3.5, 55, -5, '#ffffff', 1);
        var pf = Math.sin(t * 5 + walk * 2) * 1.8;
        rpoly(ctx, [[36, -3], [20, -12 - pf], [14, -6 - pf], [26, -2]], '#c8324a', '#6e1424', 1.1);
        rpoly(ctx, [[36, -3], [24, -9 - pf * 0.6], [20, -5 - pf * 0.6], [30, -1.5]], '#ffd84a');
        ctx.restore();
        // 기사 팔
        rpoly(ctx, [[6, -58], [14, -56], [14, -52], [6, -53]], '#b9c4d6', '#4a5468', 1.2);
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
        rpoly(ctx, [[-8, -42], [7, -43], [9, -30], [6, -23], [-7, -23], [-9, -31]], '#c8324a', '#6e1424', 1.5);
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
        rpoly(ctx, [[4, -45.5], [8, -45], [7.4, -43.2], [4, -44.2]], '#4a3320');
        // 셰이코 모자
        rr(ctx, -4, -53.5, 13, 3, 1.2, '#1e2340', '#0e1228', 1);
        rpoly(ctx, [[-3.5, -53.5], [-3.2, -64], [8.6, -64], [8.8, -53.5]], '#26305e', '#0e1228', 1.3);
        rr(ctx, -2.4, -59, 6, 5, 1.2, '#ffd84a', '#a37a12', 0.8);
        line(ctx, -3.5, -53.8, 8.8, -53.8, '#c8324a', 1.2);
        var pw = Math.sin(t * 4 + walk) * 1.2;
        rpoly(ctx, [[2, -64], [3 + pw, -72], [6 + pw, -67], [7, -63.5]], '#c8324a', '#6e1424', 1);
        // 머스킷 총
        ctx.save();
        ctx.translate(5, -35);
        ctx.rotate(-0.08 - kick * 0.16 + (atk > 0 ? 0 : 0.12));
        rpoly(ctx, [[-8, 1], [2, -2.4], [4, 0], [-6, 4]], '#6b4422', '#3a2410', 1.2);
        rr(ctx, 0, -2.8, 32, 4, 1.4, '#8a5a2b', '#3a2410', 1.2);
        rr(ctx, 26, -3.4, 20, 2.6, 1, '#c3ccd9', '#4a5468', 0.9);
        rpoly(ctx, [[45, -3], [57, -1.6], [45, -0.2]], '#e8eef8', '#6d7a8c', 0.9);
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
        rpoly(ctx, [[3, -38], [11, -37], [12, -34], [4, -34.5]], '#c8324a', '#6e1424', 1.2);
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
        rpoly(ctx, [[-8, -42], [7, -43], [9, -30], [6, -23], [-7, -23], [-9, -31]], '#2b4fc8', '#16265e', 1.5);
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
        rpoly(ctx, [[2.4, -46.4], [6, -45], [9, -46.8], [6.4, -44.4], [3.4, -44.8]], '#3a2612');
        // 곰가죽 모자 + 황동 판 + 붉은 띠 + 술
        rpoly(ctx, [[-4, -53], [-4.6, -66], [0, -69], [9.6, -69], [11, -66], [9.8, -53]], '#2a2622', '#111', 1.5);
        ctx.strokeStyle = '#4a433a'; ctx.lineWidth = 1.1;
        for (var f = 0; f < 5; f++) { ctx.beginPath(); ctx.moveTo(-2.4 + f * 2.4, -67); ctx.lineTo(-2 + f * 2.4, -55); ctx.stroke(); }
        rr(ctx, 0, -61.5, 5.8, 5.4, 1.2, '#ffd84a', '#a37a12', 0.9);
        line(ctx, -4.4, -55, 10.4, -55, '#c8324a', 1.4);
        var pw = Math.sin(t * 5 + walk) * 1.6;
        rpoly(ctx, [[5, -69], [7 + pw, -75], [10 + pw, -71], [9.4, -68]], '#c8324a', '#6e1424', 1.1);
        // 수류탄 던지는 팔
        ctx.save();
        ctx.translate(5, -39);
        ctx.rotate(-0.5 - swing * 2.6);
        rpoly(ctx, [[-1, -2.4], [9, -2.6], [9.6, 2], [0, 2.4]], '#c8324a', '#6e1424', 1.2);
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
        rpoly(ctx, [[-30, -18], [-52, -3], [-48, 0], [-26, -12]], '#6b4422', '#3a2410', 1.5);
        // 포신 (청동) — 반동
        ctx.save();
        ctx.translate(-recoil * 4, 0);
        ctx.rotate(-0.12 - recoil * 0.14);
        rpoly(ctx, [[-6, -36], [36, -32], [37, -24], [-6, -27]], '#b07a3a', '#5a3a12', 1.6);
        rr(ctx, 6, -36.5, 4, 10.5, 1.2, '#8a5a22', '#5a3a12', 1);
        rr(ctx, 22, -34.5, 3.4, 10, 1.2, '#8a5a22', '#5a3a12', 1);
        rpoly(ctx, [[34, -33.5], [44, -36], [44, -21], [34, -24]], '#c98a45', '#5a3a12', 1.6);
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
        rpoly(ctx, [[-10, -36], [6, -40], [10, -18], [-12, -14]], '#7a7f8c', '#33373f', 1.6);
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
        rpoly(ctx, [[-28.6, -49], [-28.2, -58], [-19, -58], [-18.6, -49]], '#26305e', '#0e1228', 1.2);
        rr(ctx, -26.4, -54, 5, 4, 1, '#ffd84a', '#a37a12', 0.7);
        rpoly(ctx, [[-26, -58], [-24.6, -63], [-22.4, -58]], '#c8324a');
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
        rpoly(ctx, [[-8.5, -43], [8, -44], [9.5, -31], [6.5, -23], [-7.5, -23], [-9.5, -32]], '#4a5a3c', '#232d1c', 1.5);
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
        rpoly(ctx, [[2, -39], [11, -36.5], [11.6, -32.6], [3, -34]], '#5d6b4a', '#232d1c', 1.2);
        // 돌격소총
        ctx.save();
        ctx.translate(4, -36.5);
        ctx.rotate(-0.05 - kick * 0.12);
        rpoly(ctx, [[-9, 1.2], [-2, -2.4], [0, 0.6], [-7, 4.4]], '#2e3230', '#141614', 1.1);
        rr(ctx, -1, -3.4, 19, 6, 1.5, '#3a403c', '#161a18', 1.2);
        rpoly(ctx, [[7, 2.4], [12, 2.4], [10.4, 9.6], [5.6, 8.4]], '#2a2e2c', '#111', 1);
        rpoly(ctx, [[1.4, 2.4], [4.6, 2.4], [3.4, 7.4], [1, 7]], '#2e3230', '#111', 1);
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
        rpoly(ctx, [[-12, -40], [-9.5, -46], [-7, -40]], '#ff9a3d', '#8a4a12', 1);
        // 다리
        line(ctx, -3, -24, -3 + sw, -9, '#5d6b4a', 4.6);
        line(ctx, 3, -24, 3 - sw, -9, '#66754f', 4.6);
        rr(ctx, -6 + sw, -5.5, 6.4, 5.5, 1.8, '#3a3428', '#1a1710', 1.2);
        rr(ctx, 0.2 - sw, -5.5, 6.4, 5.5, 1.8, '#403a2c', '#1a1710', 1.2);
        ell(ctx, 3 - sw * 0.6, -10.5, 3.4, 3, '#3a4234', '#1c2118', 1.1);
        // 중장갑 방탄복
        rpoly(ctx, [[-8.5, -43], [8, -44], [9.5, -31], [6.5, -23], [-7.5, -23], [-9.5, -32]], '#4a5a3c', '#232d1c', 1.5);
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
        rpoly(ctx, [[-3, -56], [0, -60], [5, -58], [8, -61], [8.4, -55]], '#5d6b4a', '#2a3522', 1);
        // RPG 발사관
        ctx.save();
        ctx.translate(0, -44);
        ctx.rotate(-0.14 - kick * 0.1);
        ctx.translate(-kick * 3, 0);
        rpoly(ctx, [[-16, -4], [-8, -5.6], [-8, 5.6], [-16, 4]], '#3a4034', '#161a14', 1.3);
        rr(ctx, -8, -5.4, 42, 10.8, 4.4, '#55684a', '#222c1c', 1.5);
        rr(ctx, 2, -6.6, 9, 13.2, 2.5, '#7a5228', '#3a2410', 1.1);
        rr(ctx, 22, -6.4, 5, 12.8, 2, '#3a4034', '#161a14', 1.1);
        line(ctx, 15, -6, 15, -11, '#2e3230', 1.8);
        rr(ctx, 8, -9.5, 8, 2.6, 1, '#23262a', '#0c0e0e', 0.8);
        rr(ctx, 34, -5, 7, 10, 2, '#4a5540', '#222c1c', 1.2);
        rpoly(ctx, [[40, -4.6], [52, 0], [40, 4.6]], '#d97a2a', '#7a3c10', 1.3);
        cir(ctx, 44, 0, 1.3, '#ffd84a');
        if (kick > 0.45) {
          ctx.globalAlpha = (kick - 0.45) * 1.7;
          rpoly(ctx, [[-16, -4], [-32, -8], [-24, 0], [-32, 8], [-16, 4]], '#ffb347');
          rpoly(ctx, [[-16, -2], [-26, 0], [-16, 2]], '#fff6c8');
          star(ctx, 54, 0, 5, 11, 4, 0.3, '#ffb347');
          star(ctx, 54, 0, 5, 6, 2.4, 0.3, '#fff6c8');
          cir(ctx, -22 - kick * 6, -3, 5 + kick * 3, 'rgba(230,230,235,.5)');
          ctx.globalAlpha = 1;
        }
        ctx.restore();
        // 팔
        rpoly(ctx, [[1, -41], [10, -42], [11, -38.4], [2, -37.6]], '#5d6b4a', '#232d1c', 1.2);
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
        rpoly(ctx, [[-38, -18], [-30, -31], [30, -31], [40, -18]], '#5d6b4a', '#222b1a', 1.8);
        rpoly(ctx, [[-34, -18], [-27, -27], [28, -27], [35, -18]], '#6b7a56');
        // 반응장갑 블록
        for (var ra = 0; ra < 5; ra++) rr(ctx, -26 + ra * 11, -26, 8.4, 5.4, 1.2, '#4a5540', '#1c2416', 0.9);
        cir(ctx, 34, -22, 2.6, '#fff3c0', '#6b6a4a', 1); cir(ctx, -32, -22, 2.4, '#ffb3a0', '#6b3a34', 1);
        rpoly(ctx, [[30, -31], [40, -18], [33, -18], [26, -31]], '#4f5c40', '#222b1a', 1.2);
        // 포탑
        rpoly(ctx, [[-17, -31], [-11, -46], [14, -46], [22, -31]], '#6b7a56', '#222b1a', 1.8);
        rpoly(ctx, [[-11, -46], [14, -46], [17, -40], [-14, -40]], '#7a8a62');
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
        rpoly(ctx, [[-11, -27], [-15, -21], [-8, -22]], 'rgba(125,243,255,.85)');
        ctx.globalAlpha = 1;
        // 다리
        line(ctx, -3, -24, -3 + sw, -9, '#3f4688', 4.8);
        line(ctx, 3, -24, 3 - sw, -9, '#4a52a0', 4.8);
        rr(ctx, -6 + sw, -5.6, 6.6, 5.6, 2, '#2b2f62', '#14163a', 1.2);
        rr(ctx, 0.2 - sw, -5.6, 6.6, 5.6, 2, '#333878', '#14163a', 1.2);
        cir(ctx, -3 + sw * 0.7, -11, 1.6, '#22e3ff');
        cir(ctx, 3 - sw * 0.7, -11, 1.6, '#22e3ff');
        // 몸통 (파워 아머 + 코어)
        rpoly(ctx, [[-8.5, -43], [8, -44], [10, -31], [6.5, -23], [-7.5, -23], [-9.5, -32]], '#4a52a0', '#1e2250', 1.5);
        rpoly(ctx, [[-5, -41], [5, -42], [6.5, -32], [0, -29], [-6, -32]], '#5d66bd', '#1e2250', 1.2);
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
        rpoly(ctx, [[-3.4, -57], [4, -61], [11.6, -57], [11.4, -54], [-3.2, -54]], '#6872d0');
        ctx.globalAlpha = 0.55 + pulse * 0.4;
        rr(ctx, 0.4, -53.6, 10.6, 4.4, 2.2, 'rgba(34,227,255,.55)');
        ctx.globalAlpha = 1;
        rr(ctx, 1, -53.2, 9.4, 3.4, 1.7, '#22e3ff');
        rr(ctx, 2, -52.8, 6.2, 1.4, 0.7, '#d8fbff');
        rpoly(ctx, [[-1.6, -58.5], [-4.6, -65], [0.4, -59.5]], '#6872d0', '#1e2250', 1);
        // 레이저 소총
        ctx.save();
        ctx.translate(4, -38);
        ctx.rotate(-0.05 - kick * 0.1);
        rpoly(ctx, [[-10, 1], [-3, -2.4], [-1, 0.8], [-8, 4.2]], '#343a80', '#161a44', 1.1);
        rr(ctx, -1.4, -3.6, 22, 6.6, 2, '#4a52a0', '#1e2250', 1.3);
        rr(ctx, 3, -5.4, 8, 3, 1.2, '#2b2f62', '#14163a', 0.9);
        ctx.globalAlpha = 0.65 + pulse * 0.3;
        rr(ctx, 5, 2.4, 6, 4.4, 1.4, '#22e3ff');
        ctx.globalAlpha = 1;
        rr(ctx, 20, -2.6, 16, 4.2, 1.6, '#3a4088', '#161a44', 1.1);
        ctx.globalAlpha = 0.6 + pulse * 0.35;
        rr(ctx, 22, -1.2, 18, 1.6, 0.8, '#7df3ff');
        ctx.globalAlpha = 1;
        rpoly(ctx, [[36, -3], [48, -1.2], [36, 1.8]], '#3a4088', '#161a44', 1);
        ctx.globalAlpha = kick > 0.1 ? 0.95 : 0.55 + pulse * 0.3;
        rpoly(ctx, [[37.4, -1.6], [48.4, -1], [37.4, 1.2]], '#ff7ae8');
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
        rpoly(ctx, [[1, -40], [11, -38], [11.6, -34], [2, -35.2]], '#4a52a0', '#1e2250', 1.2);
        line(ctx, 3, -37.6, 10, -36.4, '#22e3ff', 1.2);
      }

      function drawMech(atk, walk, t) {
        var sw = Math.sin(walk * 7) * 3.4;
        var kick = atk > 0 ? Math.sin(atk * Math.PI) : 0;
        var pulse = 0.65 + Math.sin(t * 5) * 0.35;
        // 백팩 추진기 불꽃
        rpoly(ctx, [[-20, -52], [-31, -46 - Math.sin(t * 20) * 2], [-20, -40]], '#22e3ff');
        rpoly(ctx, [[-20, -50], [-27, -46], [-20, -43]], '#e6fcff');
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
        rpoly(ctx, [[-18, -66], [18, -66], [21, -42], [14, -34], [-14, -34], [-21, -42]], '#4b5294', '#1c2050', 1.8);
        rpoly(ctx, [[-14, -62], [14, -62], [16, -46], [-16, -46]], '#5d66bd');
        // 코어
        cir(ctx, 0, -52, 8.5, '#2b2f62', '#141840', 1.3);
        ctx.globalAlpha = 0.5 + pulse * 0.4;
        cir(ctx, 0, -52, 7, 'rgba(34,227,255,.55)');
        cir(ctx, 0, -52, 3.6, '#bff8ff');
        ctx.globalAlpha = 1;
        line(ctx, -16, -44, 16, -44, '#22e3ff', 1.2);
        // 어깨 패드
        rpoly(ctx, [[-30, -66], [-10, -70], [-8, -54], [-26, -52]], '#5d66bd', '#1c2050', 1.8);
        rpoly(ctx, [[10, -70], [30, -66], [26, -52], [8, -54]], '#6872d0', '#1c2050', 1.8);
        line(ctx, -26, -62, -12, -64, '#22e3ff', 1.4);
        line(ctx, 12, -64, 26, -62, '#22e3ff', 1.4);
        // 머리
        rr(ctx, -7, -84, 17, 15, 5, '#4b5294', '#1c2050', 1.7);
        rpoly(ctx, [[-5, -83], [1.5, -87], [10.5, -83], [10, -80], [-4.6, -80]], '#6872d0');
        rr(ctx, 0, -79.4, 11, 4.2, 2, '#1c2050');
        ctx.globalAlpha = 0.6 + pulse * 0.4;
        rr(ctx, 1, -78.8, 9, 3, 1.5, '#ff4fd8');
        ctx.globalAlpha = 1;
        rr(ctx, 2.4, -78.4, 3.2, 1.4, 0.7, '#ffe6fb');
        line(ctx, -5, -84, -9, -92, '#343a70', 1.4);
        cir(ctx, -9, -92.4, 1.4, '#ff4fd8');
        // 왼팔 (에너지 방패)
        rpoly(ctx, [[-24, -54], [-33, -48], [-30, -34], [-21, -38]], '#3f4580', '#1c2050', 1.5);
        ctx.globalAlpha = 0.45 + pulse * 0.3;
        rpoly(ctx, [[-36, -50], [-42, -40], [-34, -30], [-28, -40]], 'rgba(34,227,255,.5)', '#22e3ff', 1.2);
        rpoly(ctx, [[-35, -47], [-39, -40], [-34, -34], [-31, -40]], 'rgba(216,251,255,.75)');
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
        rpoly(ctx, [[-20, -72], [-46, -86], [-34, -66], [-48, -54], [-22, -58]], 'rgba(255,79,216,.45)', '#ff4fd8', 1.4);
        rpoly(ctx, [[-22, -68], [-40, -78], [-31, -64], [-41, -57], [-24, -60]], 'rgba(255,170,240,.6)');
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
        rpoly(ctx, [[-22, -44], [22, -44], [18, -32], [-18, -32]], '#2e2760', '#120f34', 1.6);
        line(ctx, -16, -38, 16, -38, '#22e3ff', 1.4);
        // 거대한 몸통
        rpoly(ctx, [[-26, -82], [26, -82], [32, -54], [20, -42], [-20, -42], [-32, -54]], '#514693', '#1c1648', 2);
        rpoly(ctx, [[-20, -78], [20, -78], [24, -58], [-24, -58]], '#6256b3');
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
        rpoly(ctx, [[-42, -84], [-22, -90], [-18, -72], [-38, -66]], '#463d88', '#1a1640', 1.8);
        rpoly(ctx, [[22, -90], [42, -84], [38, -66], [18, -72]], '#524899', '#1a1640', 1.8);
        rr(ctx, -40, -92, 8, 8, 2.4, '#2e2760', '#120f34', 1.3);
        line(ctx, -36, -90, -36, -94, '#22e3ff', 1.8);
        line(ctx, 32, -88, 32, -94, '#ff4fd8', 1.8);
        line(ctx, -34, -80, -24, -83, '#22e3ff', 1.2);
        line(ctx, 24, -83, 34, -80, '#ff4fd8', 1.2);
        // 머리 (뿔관 + 발광 눈)
        rpoly(ctx, [[-12, -82], [-8, -100], [0, -92], [8, -100], [12, -82], [6, -78], [-6, -78]], '#6256b3', '#1c1648', 1.8);
        rpoly(ctx, [[-10, -88], [-22, -104], [-14, -96], [-6, -88]], '#ff4fd8', '#8a1a70', 1.3);
        rpoly(ctx, [[10, -88], [22, -104], [14, -96], [6, -88]], '#ff4fd8', '#8a1a70', 1.3);
        ctx.globalAlpha = 0.6 + pulse * 0.4;
        rr(ctx, -5, -87, 11, 3.4, 1.6, '#ff4fd8');
        rr(ctx, 4.6, -87, 11, 3.4, 1.6, '#22e3ff');
        ctx.globalAlpha = 1;
        rr(ctx, 0, -86.6, 6, 2.4, 1.1, '#ffffff');
        // 뒤쪽 팔 (플라즈마 블레이드)
        rpoly(ctx, [[-30, -70], [-40, -58], [-42, -42], [-33, -46], [-28, -60]], '#3a3270', '#1a1640', 1.6);
        ctx.globalAlpha = 0.7 + pulse * 0.3;
        rpoly(ctx, [[-42, -42], [-48, -24], [-40, -14], [-35, -34]], '#ff7ae8', '#ffffff', 1);
        rpoly(ctx, [[-41, -40], [-45, -25], [-40, -19], [-37, -34]], '#ffe6fb');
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

      /* ── ERA 5 · 우주·은하 시대 ─────────────── */

      function drawSaber(atk, walk, t) {
        var sw = Math.sin(walk * 8) * 3.4;
        var swing = atk > 0 ? Math.sin(atk * Math.PI) : 0;
        var pulse = 0.65 + Math.sin(t * 7) * 0.35;
        var fl = Math.sin(t * 3.6 + walk * 2) * 2.2;
        // 별빛 망토
        ctx.beginPath();
        ctx.moveTo(-7, -46);
        ctx.quadraticCurveTo(-20 - fl, -32, -18 - fl * 0.6, -12);
        ctx.quadraticCurveTo(-11, -18, -5, -26);
        ctx.closePath();
        ctx.fillStyle = '#3a2e8a'; ctx.fill();
        ctx.strokeStyle = '#1c1660'; ctx.lineWidth = 1.6; ctx.lineJoin = 'round'; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-7, -45); ctx.quadraticCurveTo(-14 - fl * 0.6, -32, -12 - fl * 0.4, -16);
        ctx.strokeStyle = '#6c5ce0'; ctx.lineWidth = 1.4; ctx.stroke();
        // 다리 (에너지 그리브)
        rpoly(ctx, [[-4.6, -26], [-0.6, -26], [-0.6 + sw, -4], [-5.4 + sw, -4]], '#2b3a8c', '#10184a', 1.4, 2);
        rpoly(ctx, [[1, -26], [5, -26], [5 - sw, -4], [0.2 - sw, -4]], '#3a4cb0', '#10184a', 1.4, 2);
        rr(ctx, -6.4 + sw, -10, 6.4, 4.4, 1.6, '#7df3ff', '#1c5a70', 1);
        rr(ctx, -0.6 - sw, -10, 6.4, 4.4, 1.6, '#7df3ff', '#1c5a70', 1);
        rr(ctx, -7.4 + sw, -4.6, 7.4, 4.6, 2, '#1c2460', '#0a0e34', 1.2);
        rr(ctx, -0.4 - sw, -4.6, 7.4, 4.6, 2, '#222c74', '#0a0e34', 1.2);
        // 유선형 파워 아머
        rpoly(ctx, [[-9, -46], [8, -47], [10, -34], [6.4, -25], [-7.4, -25], [-10.4, -35]], '#3f52c2', '#10184a', 1.8, 4);
        rpoly(ctx, [[-5.6, -44], [5.4, -45], [6.8, -35], [0, -31], [-6.6, -35]], '#5f74e6', '#1a2a7a', 1.2, 3);
        ctx.globalAlpha = 0.55 + pulse * 0.4;
        cir(ctx, 0.5, -38.5, 5, 'rgba(125,243,255,.5)');
        ctx.globalAlpha = 1;
        cir(ctx, 0.5, -38.5, 2.6, '#bff8ff');
        // 둥근 어깨 갑판
        rpoly(ctx, [[-11, -49], [-2, -51], [0, -43], [-10, -42]], '#5f74e6', '#10184a', 1.4, 3);
        rpoly(ctx, [[3, -51], [12, -49], [11, -42], [1, -43]], '#6c82f0', '#10184a', 1.4, 3);
        line(ctx, -8, -47, -3, -47, '#7df3ff', 1.3); line(ctx, 5, -48, 10, -47, '#7df3ff', 1.3);
        // 헬멧 + T 바이저 + 빛나는 크레스트
        ctx.beginPath(); ctx.arc(2.4, -53.5, 7.2, Math.PI * 0.95, Math.PI * 2.05); ctx.fillStyle = '#4a5ed6'; ctx.fill(); ctx.strokeStyle = '#10184a'; ctx.lineWidth = 1.5; ctx.stroke();
        rr(ctx, -4.6, -54, 15, 11, 4.4, '#4a5ed6', '#10184a', 1.5);
        ctx.globalAlpha = 0.6 + pulse * 0.35;
        rr(ctx, 1, -52.4, 10.4, 3.6, 1.8, 'rgba(125,243,255,.6)');
        ctx.globalAlpha = 1;
        rr(ctx, 1.6, -52, 9, 2.8, 1.4, '#7df3ff');
        rr(ctx, 5.2, -52, 2.4, 6, 1.2, '#7df3ff');
        var cw = Math.sin(t * 5 + walk * 2) * 1.4;
        rpoly(ctx, [[-2, -60], [3 + cw * 0.4, -68], [10 + cw, -65], [8, -58]], '#a78bfa', '#5b3cc4', 1.3, 2);
        line(ctx, 1, -61, 6 + cw * 0.6, -64.4, '#e6dcff', 1.2);
        // 왼팔 + 에너지 방패 (발광 육각)
        ctx.save();
        ctx.translate(-8, -39);
        ctx.rotate(0.12);
        rpoly(ctx, [[0, -3], [8, -2.4], [8.6, 2], [0, 2.6]], '#3f52c2', '#10184a', 1.2, 2);
        ctx.globalAlpha = 0.4 + pulse * 0.3;
        rpoly(ctx, [[3, -18], [12, -11], [12, 4], [3, 11], [-6, 4], [-6, -11]], 'rgba(125,243,255,.45)', '#7df3ff', 1.6, 3);
        rpoly(ctx, [[3, -13], [8.4, -8.6], [8.4, 2], [3, 5.6], [-2.4, 2], [-2.4, -8.6]], 'rgba(216,251,255,.6)');
        ctx.globalAlpha = 1;
        ctx.restore();
        // 오른팔 + 네온 광선검
        ctx.save();
        ctx.translate(6, -40);
        ctx.rotate(-1.05 + swing * 2.2);
        rpoly(ctx, [[-1, -2.4], [8, -2.6], [8.6, 2], [0, 2.4]], '#4a5ed6', '#10184a', 1.2, 2);
        rr(ctx, 7, -2.6, 9, 5.2, 2, '#20264e', '#0a0e2a', 1.2);
        rr(ctx, 14.6, -3.4, 2.6, 6.8, 1, '#a78bfa', '#5b3cc4', 0.8);
        ctx.shadowColor = '#22e3ff'; ctx.shadowBlur = 12;
        rr(ctx, 17, -2.2, 42, 4.4, 2.2, '#22e3ff');
        ctx.shadowBlur = 0;
        rr(ctx, 17.6, -1.2, 40, 1.8, 0.9, '#e6fcff');
        cir(ctx, 60, 0, 3, 'rgba(200,250,255,.9)');
        if (swing > 0.2) {
          ctx.globalAlpha = swing * 0.5;
          ctx.strokeStyle = '#8ff5ff'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(8, 0, 46, -0.85, 0.5); ctx.stroke();
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.arc(8, 0, 46, -0.7, 0.35); ctx.stroke();
          ctx.globalAlpha = 1;
        }
        ctx.restore();
      }

      function drawStarsniper(atk, walk, t) {
        var sw = Math.sin(walk * 7.5) * 3.4;
        var kick = atk > 0 ? Math.sin(atk * Math.PI) : 0;
        var pulse = 0.6 + Math.sin(t * 5) * 0.3;
        // 제트팩
        rr(ctx, -13, -44, 8, 17, 3, '#2e3a86', '#10184a', 1.4);
        ctx.globalAlpha = 0.55 + pulse * 0.35;
        rr(ctx, -12, -30, 2.8, 7, 1.4, '#22e3ff');
        ctx.globalAlpha = 1;
        // 슬림 우주 슈트 다리
        rpoly(ctx, [[-3.6, -25], [0.6, -25], [0.6 + sw, -4], [-4.4 + sw, -4]], '#2e3a86', '#10184a', 1.4, 2);
        rpoly(ctx, [[1.4, -25], [5.4, -25], [5.4 - sw, -4], [0.4 - sw, -4]], '#3a4aa4', '#10184a', 1.4, 2);
        rr(ctx, -6 + sw, -4.6, 7, 4.6, 2, '#1c2460', '#0a0e34', 1.2);
        rr(ctx, 0 - sw, -4.6, 7, 4.6, 2, '#222c74', '#0a0e34', 1.2);
        cir(ctx, -3 + sw * 0.6, -12, 1.7, '#7df3ff'); cir(ctx, 3 - sw * 0.6, -12, 1.7, '#7df3ff');
        // 몸통
        rpoly(ctx, [[-8, -43], [7, -44], [9, -32], [5.4, -24], [-6.6, -24], [-9.4, -33]], '#3a4aa4', '#10184a', 1.6, 4);
        rpoly(ctx, [[-5, -41], [5, -42], [6, -33], [0, -30], [-5.6, -33]], '#5668cf', '#1a2a7a', 1.1, 3);
        rr(ctx, -7, -28, 13, 3.4, 1.4, '#1c2460');
        cir(ctx, 0, -37.6, 2.2, '#7df3ff');
        // 둥근 우주 헬멧 + 반사 바이저 + 안테나
        cir(ctx, 2.4, -52.4, 7.6, '#e8eef8', '#8a96b8', 1.6);
        rr(ctx, 0.4, -56, 10.6, 9, 4.2, '#10184a', '#5b6aa8', 1.4);
        ctx.globalAlpha = 0.65 + pulse * 0.3;
        rpoly(ctx, [[2, -54.6], [9, -54.2], [9.4, -50], [2.4, -49.4]], 'rgba(125,243,255,.75)', '#7df3ff', 1, 2);
        ctx.globalAlpha = 1;
        line(ctx, 3.4, -52.6, 6.4, -52.2, '#ffffff', 1);
        line(ctx, -2.6, -56, -5.6, -65, '#8a96b8', 1.4); cir(ctx, -5.8, -66, 1.8, '#ff5a8a');
        // 산소 탱크
        rr(ctx, -12, -41, 4.6, 12, 2, '#5668cf', '#10184a', 1.1);
        // 성간 펄스 라이플
        ctx.save();
        ctx.translate(2, -38);
        ctx.rotate(-0.06 - kick * 0.12);
        ctx.translate(-kick * 3.4, 0);
        rpoly(ctx, [[-9, 1], [-2, -2.6], [0, 0.6], [-7, 4.2]], '#1c2460', '#0a0e34', 1.1, 2);
        rr(ctx, -1.4, -3.8, 22, 7, 2.4, '#3a4aa4', '#10184a', 1.3);
        rr(ctx, 4, -6, 10, 3.4, 1.4, '#2a3488', '#0a0e34', 1);
        ctx.globalAlpha = 0.6 + pulse * 0.3;
        rr(ctx, 6, 2.6, 6, 3.8, 1.4, '#22e3ff');
        ctx.globalAlpha = 1;
        rr(ctx, 20, -2.8, 30, 5.2, 2.2, '#2e3a86', '#10184a', 1.2);
        for (var r = 0; r < 3; r++) rr(ctx, 24 + r * 8, -3.6, 3, 6.8, 1.2, '#a78bfa', '#4a2f9a', 0.8);
        ctx.globalAlpha = 0.6 + pulse * 0.35;
        rr(ctx, 22, -1.3, 32, 1.6, 0.8, '#7df3ff');
        ctx.globalAlpha = 1;
        rr(ctx, 47, -3.6, 7, 6.8, 2, '#10184a', '#0a0e34', 1);
        ctx.globalAlpha = kick > 0.1 ? 0.95 : 0.55 + pulse * 0.3;
        rpoly(ctx, [[53.4, -2.6], [62, 0], [53.4, 2.6]], '#a78bfa');
        ctx.globalAlpha = 1;
        if (kick > 0.4) {
          ctx.globalAlpha = (kick - 0.4) * 1.6;
          cir(ctx, 64, 0, 13, 'rgba(140,120,255,.4)');
          star(ctx, 64, 0, 6, 13, 4, kick * 3, '#d8d0ff');
          star(ctx, 64, 0, 4, 7.4, 2.4, -kick * 2, '#ffffff');
          ctx.globalAlpha = 1;
        }
        ctx.restore();
        // 팔
        rpoly(ctx, [[0, -40], [10, -38.4], [10.6, -34], [1, -35.4]], '#3a4aa4', '#10184a', 1.2, 2);
        cir(ctx, 10.4, -36.2, 2.2, '#2e3a86', '#10184a', 1);
      }

      function drawCruiser(atk, walk, t) {
        var kick = atk > 0 ? Math.sin(atk * Math.PI) : 0;
        var pulse = 0.6 + Math.sin(t * 4) * 0.3;
        var hov = Math.sin(t * 2.6) * 2.2;
        // 지면 그림자 + 호버 추진 불꽃
        ell(ctx, 0, 2, 40, 6, 'rgba(20,30,60,.2)');
        for (var e = 0; e < 3; e++) {
          var ex = -26 + e * 26;
          ctx.globalAlpha = 0.5 + pulse * 0.25;
          rpoly(ctx, [[ex - 7, -18 + hov], [ex + Math.sin(t * 16 + e) * 2, -2 - hov], [ex + 7, -18 + hov]], 'rgba(120,220,255,.75)');
          ctx.globalAlpha = 1;
        }
        ctx.save();
        ctx.translate(0, hov);
        // 엔진 포드
        rpoly(ctx, [[-62, -42], [-40, -48], [-38, -34], [-58, -30]], '#3a46a0', '#10184a', 1.8, 4);
        rpoly(ctx, [[-62, -42], [-74 + Math.sin(t * 18) * 2, -36], [-62, -30]], 'rgba(255,150,90,.85)');
        rpoly(ctx, [[-62, -40], [-69, -36], [-62, -33]], '#fff3c0');
        // 유선형 함체
        var hull = lg(0, -58, 0, -20, [[0, '#9aa8f0'], [0.45, '#5f6fd0'], [1, '#2c3684']]);
        ctx.beginPath();
        ctx.moveTo(-44, -34);
        ctx.quadraticCurveTo(-30, -54, 6, -54);
        ctx.quadraticCurveTo(44, -52, 62, -34);
        ctx.quadraticCurveTo(40, -22, 4, -22);
        ctx.quadraticCurveTo(-30, -22, -44, -34);
        ctx.closePath();
        ctx.fillStyle = hull; ctx.fill(); ctx.strokeStyle = '#10184a'; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-34, -38); ctx.quadraticCurveTo(0, -50, 50, -37);
        ctx.strokeStyle = 'rgba(220,235,255,.55)'; ctx.lineWidth = 2.2; ctx.stroke();
        // 함교 + 창
        rpoly(ctx, [[-12, -54], [-8, -66], [14, -66], [18, -54]], '#4a5acc', '#10184a', 1.8, 4);
        rr(ctx, -4, -62, 14, 4, 1.6, 'rgba(125,243,255,' + (0.6 + pulse * 0.3).toFixed(2) + ')');
        line(ctx, 2, -66, 2, -74, '#8a96d8', 1.8); cir(ctx, 2, -75, 1.8, '#ff5a8a');
        // 현측 포탑 2기
        for (var tp = 0; tp < 2; tp++) {
          var px = -14 + tp * 26;
          rr(ctx, px - 7, -58, 14, 8, 3, '#6f7ee0', '#10184a', 1.4);
          rr(ctx, px + 3, -55.4, 16, 3.6, 1.6, '#2e3a86', '#10184a', 1.1);
        }
        // 전면 주포 (발광 배럴)
        ctx.save();
        ctx.translate(44 - kick * 4, -34);
        ctx.rotate(-0.06 - kick * 0.05);
        rr(ctx, 0, -4.4, 22, 8.8, 3.6, '#3a46a0', '#10184a', 1.6);
        ctx.globalAlpha = 0.6 + pulse * 0.3;
        rr(ctx, 16, -2.2, 14, 4.4, 2.2, '#7df3ff');
        ctx.globalAlpha = 1;
        rr(ctx, 26, -3.4, 5, 6.8, 2, '#a78bfa', '#4a2f9a', 1.2);
        if (kick > 0.35) {
          ctx.globalAlpha = (kick - 0.35) * 1.6;
          cir(ctx, 36, 0, 14, 'rgba(125,243,255,.4)');
          star(ctx, 36, 0, 6, 15, 4.6, kick * 2, '#bff8ff');
          star(ctx, 36, 0, 4, 8.4, 2.6, -kick * 2, '#ffffff');
          ctx.globalAlpha = 1;
        }
        ctx.restore();
        // 네온 라인 + 코어
        ctx.strokeStyle = 'rgba(125,243,255,' + (0.5 + pulse * 0.35).toFixed(2) + ')'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-30, -31); ctx.quadraticCurveTo(4, -25, 42, -31); ctx.stroke();
        cir(ctx, 8, -30, 3.4, '#bff8ff'); cir(ctx, 8, -30, 6.4, null, '#22e3ff', 1.2);
        // 방패 발생기 링
        ctx.globalAlpha = 0.35 + pulse * 0.25;
        ctx.strokeStyle = '#a78bfa'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.ellipse(6, -40, 56, 20, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
        ctx.globalAlpha = 1;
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
          } else if (p.kind === 'arrow' || p.kind === 'bolt') {
            var a = Math.atan2(p.vy, p.vx);
            ctx.save(); ctx.translate(p.x, y); ctx.rotate(a);
            var bigB = p.kind === 'bolt';
            ctx.globalAlpha = 0.5;
            line(ctx, -22, 0, -6, 0, 'rgba(255,240,200,.55)', 1.6);
            ctx.globalAlpha = 1;
            line(ctx, -12, 0, 10, 0, bigB ? '#6b4422' : '#8a5a2b', bigB ? 3.2 : 2.2);
            poly(ctx, [[10, 0], [3.4, bigB ? -4.4 : -3], [3.4, bigB ? 4.4 : 3]], '#dfe6f2', '#6d7a8c', 0.9);
            if (bigB) poly(ctx, [[-8, -1.8], [-14, 0], [-8, 1.8]], '#ffd84a', '#8a6a12', 0.8);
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
          } else if (p.kind === 'pulse') {
            var pux = p.vx * 0.03, puy = p.vy * 0.03;
            ctx.globalAlpha = 0.35;
            line(ctx, p.x - pux * 1.7, y - puy * 1.7, p.x, y, 'rgba(170,140,255,.6)', 10);
            ctx.globalAlpha = 1;
            line(ctx, p.x - pux, y - puy, p.x, y, '#a78bfa', 4.4);
            line(ctx, p.x - pux * 0.8, y - puy * 0.8, p.x, y, '#e6fcff', 1.8);
            cir(ctx, p.x, y, 3, '#ffffff');
          } else if (p.kind === 'turbo') {
            var tux = p.vx * 0.024, tuy = p.vy * 0.024;
            ctx.globalAlpha = 0.35;
            line(ctx, p.x - tux * 1.8, y - tuy * 1.8, p.x, y, 'rgba(80,255,170,.5)', 10);
            ctx.globalAlpha = 1;
            line(ctx, p.x - tux, y - tuy, p.x, y, '#4dffa6', 4.6);
            cir(ctx, p.x, y, 5, 'rgba(140,255,200,.6)');
            cir(ctx, p.x, y, 2.8, '#e6fff2');
          } else if (p.kind === 'frost') {
            ctx.globalAlpha = 0.35;
            cir(ctx, p.x - p.vx * 0.012, y - p.vy * 0.012, 4.4, 'rgba(140,220,255,.55)');
            ctx.globalAlpha = 1;
            cir(ctx, p.x, y, 5.4, 'rgba(125,220,255,.65)');
            cir(ctx, p.x, y, 3.4, '#d8f4ff');
            cir(ctx, p.x - 1, y - 1, 1.4, '#ffffff');
            star(ctx, p.x, y, 4, 7, 2, p.t * 8, 'rgba(190,240,255,.6)');
          } else if (p.kind === 'tesla') {
            var tx1 = p.x - p.vx * 0.02, ty1 = y - p.vy * 0.02;
            ctx.strokeStyle = 'rgba(170,140,255,.9)'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(tx1, ty1);
            ctx.lineTo((tx1 + p.x) / 2 + (p.t * 97 % 8 - 4), (ty1 + y) / 2 + (p.t * 53 % 7 - 3));
            ctx.lineTo(p.x, y);
            ctx.stroke();
            ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(tx1, ty1); ctx.lineTo(p.x, y); ctx.stroke();
            cir(ctx, p.x, y, 2.6, '#e6dcff');
          } else if (p.kind === 'grav') {
            ctx.globalAlpha = 0.4;
            cir(ctx, p.x - p.vx * 0.012, y - p.vy * 0.012, 7, 'rgba(120,100,255,.45)');
            ctx.globalAlpha = 1;
            cir(ctx, p.x, y, 5.4, '#3a2e9a', '#c9b8ff', 1.6);
            cir(ctx, p.x, y, 2.4, '#bff8ff');
            ctx.save(); ctx.translate(p.x, y); ctx.rotate(p.t * 6);
            ctx.strokeStyle = 'rgba(190,170,255,.8)'; ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.ellipse(0, 0, 8, 3, 0, 0, Math.PI * 2); ctx.stroke();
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
            if (f.pkind === 'laser' || f.pkind === 'plasma' || f.pkind === 'pulse' || f.pkind === 'turbo' || f.pkind === 'tesla' || f.pkind === 'grav' || f.pkind === 'frost') {
              var mc = f.pkind === 'laser' ? '#22e3ff' : f.pkind === 'plasma' ? '#ff4fd8' : f.pkind === 'pulse' ? '#a78bfa' : f.pkind === 'turbo' ? '#4dffa6' : f.pkind === 'tesla' ? '#b9a8ff' : f.pkind === 'grav' ? '#9b8bff' : '#8fe3ff';
              cir(ctx, 2, 0, 11, f.pkind === 'laser' ? 'rgba(34,227,255,.35)' : f.pkind === 'plasma' ? 'rgba(255,79,216,.35)' : f.pkind === 'turbo' ? 'rgba(77,255,166,.3)' : 'rgba(160,130,255,.35)');
              star(ctx, 2, 0, 6, 13, 3.8, mk * 2.4, f.pkind === 'turbo' ? '#d8ffec' : '#d8fbff');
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
          if (s.kind === 'blackhole') {
            var cx0 = s.x, cy0 = GY - 92;
            if (s.t > 0) {
              // 소환 전조: 보랏빛 핵이 커진다
              var ch = clamp(1 - s.t / Math.max(0.01, s.fall), 0, 1);
              ctx.globalAlpha = ch * 0.85;
              cir(ctx, cx0, cy0, 6 + ch * 22, 'rgba(150,110,255,.5)');
              cir(ctx, cx0, cy0, 3 + ch * 10, '#e6dcff');
              ctx.globalAlpha = 1;
              continue;
            }
            var age = s.age, life = s.life;
            var grow = clamp(age / 0.5, 0, 1) * clamp((life - age) / 0.45, 0, 1);
            var R = s.r * (0.55 + 0.45 * clamp(age / 0.6, 0, 1));
            // 중력장 어둠물결
            var gr = ctx.createRadialGradient(cx0, cy0, 8, cx0, cy0, R);
            gr.addColorStop(0, 'rgba(0,0,0,0)');
            gr.addColorStop(0.28, 'rgba(10,4,30,.92)');
            gr.addColorStop(0.5, 'rgba(60,30,140,.55)');
            gr.addColorStop(0.78, 'rgba(120,90,255,.22)');
            gr.addColorStop(1, 'rgba(40,20,100,0)');
            ctx.fillStyle = gr;
            ctx.beginPath(); ctx.ellipse(cx0, cy0, R, R * 0.62, 0, 0, Math.PI * 2); ctx.fill();
            // 빙글도는 강착 원반
            ctx.save();
            ctx.translate(cx0, cy0);
            ctx.scale(1, 0.4);
            ctx.rotate(age * 2.4);
            for (var ar = 0; ar < 4; ar++) {
              ctx.strokeStyle = ar % 2 ? 'rgba(190,160,255,' + (0.75 * grow).toFixed(2) + ')' : 'rgba(125,243,255,' + (0.6 * grow).toFixed(2) + ')';
              ctx.lineWidth = 7 - ar;
              ctx.beginPath();
              ctx.arc(0, 0, 46 + ar * 20, ar * 1.3, ar * 1.3 + 2.1);
              ctx.stroke();
            }
            ctx.restore();
            // 나선 소용돌이 팔
            for (var sw2 = 0; sw2 < 5; sw2++) {
              ctx.strokeStyle = sw2 % 2 ? 'rgba(150,120,255,.6)' : 'rgba(190,240,255,.5)';
              ctx.lineWidth = 2.4;
              ctx.beginPath();
              var a0 = age * 3.4 + sw2 * 1.2566;
              var rr0 = 18, rr1 = R * 0.82;
              var px0 = cx0 + Math.cos(a0) * rr0, py0 = cy0 + Math.sin(a0) * rr0 * 0.55;
              var px1 = cx0 + Math.cos(a0 + 1.1) * (rr0 + rr1) * 0.5, py1 = cy0 + Math.sin(a0 + 1.1) * (rr0 + rr1) * 0.28;
              var px2 = cx0 + Math.cos(a0 + 1.9) * rr1, py2 = cy0 + Math.sin(a0 + 1.9) * rr1 * 0.55;
              ctx.moveTo(px0, py0); ctx.quadraticCurveTo(px1, py1, px2, py2); ctx.stroke();
            }
            // 사건의 지평선
            cir(ctx, cx0, cy0, 30 * grow + 6, 'rgba(3,2,14,.97)');
            ctx.strokeStyle = 'rgba(200,175,255,' + (0.85 * grow).toFixed(2) + ')'; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(cx0, cy0, 30 * grow + 8, 0, Math.PI * 2); ctx.stroke();
            ctx.strokeStyle = 'rgba(125,243,255,' + (0.5 * grow).toFixed(2) + ')'; ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.arc(cx0, cy0, 30 * grow + 14, 0, Math.PI * 2); ctx.stroke();
            // 빨려드는 입자
            for (var pp = 0; pp < 14; pp++) {
              var pa = pp * 2.3 + age * (1.4 + (pp % 3) * 0.4);
              var pr = R * (0.95 - ((pp * 0.37 + age * 0.4) % 0.85));
              cir(ctx, cx0 + Math.cos(pa) * pr, cy0 + Math.sin(pa) * pr * 0.6, 1.6 + (pp % 3), pp % 2 ? '#d8d0ff' : '#bff8ff');
            }
            continue;
          }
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
        var rdt = Math.min(0.05, (ts - lastTs) / 1000);
        lastTs = ts;
        update(rdt * GAME_SPEED);
        draw();
        hudAcc += rdt;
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
        var mv = nextTurretMove();
        if (mv) turretBuildOrUpgrade(mv.i);
        else flashBanner('🔧 모든 포탑이 최고 레벨이에요', 1.0);
        turretBtn.blur();
      }, { signal: ac.signal });

      baseBtn.addEventListener('click', function () { expandBase('p'); baseBtn.blur(); }, { signal: ac.signal });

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
        else if (k === '5') { expandBase('p'); e.preventDefault(); }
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
