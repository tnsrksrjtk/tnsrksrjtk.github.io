/* 동구 아케이드 — 게임 12: '공주를 구하세요!'
   2026-12-19 개편: 낙하 구출 방식 — 공(보석)을 매치해 없애면 위쪽 돌무더기·장애물이
   부서지면서 칸이 점점 아래로 내려가고, 공주가 아래 출구까지 내려와 탈출한다.
   2026-12-19 2차 개편: 이동 횟수 제한·숫자 타이머 제거 → 실시간 '추격 압박'.
   위쪽에서 불길·가시 천장(추격자)이 계속 내려와 윗줄을 삼키고, 공주가 있는 줄에 닿으면
   즉시 GAME OVER. 공주가 아래로 내려갈수록 불길과의 거리가 벌어진다.
   · 추격자가 가까울수록 공주가 "Hurry up!! 빨리요!" 말풍선을 띄우고 다급하게 손을 흔들며
     심박(tick) 경고음이 빨라진다.
   · 오리지널 공주 캐릭터·UI(배너·결과 오버레이·HUD)는 그대로 유지. */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };

  /* ── 레이아웃 상수 (논리 좌표 430×690) ─────────── */
  var W = 430, H = 690;
  var COLS = 8, ROWS = 8, CELL = 46;
  var BX = Math.round((W - COLS * CELL) / 2);   // 31
  var BY = 104;
  var SHAFT_H = ROWS * CELL;                    // 368
  var EXIT_Y = BY + SHAFT_H;                    // 472
  var BEST_KEY = 'best_rescue';
  var TAU = Math.PI * 2;

  /* ── 추격자(불길·가시 천장) 상수 ───────────────── */
  var CHASE_CLIP_TOP = 34;      // 불길은 이 아래로만 그린다 (상단 헤더 보호)
  var CHASE_START = 48;         // 스테이지 시작 시 불길 앞면 y (보드 위에서 바로 내려옴)
  var CATCH_OFFSET = 6;         // 불길이 공주 줄 윗선+6px 에 닿으면 잡힘
  var ROW_BURN_AT = 0.55;       // 불길이 줄 높이의 55%를 넘으면 그 줄을 삼킨다
  var BUBBLES = [
    'Hurry up!! 빨리요!',
    '불이 내려와요!!',
    '조금만 더!!',
    'Hurry up!! 어서어서!',
    '불길이 코앞이에요!!',
    '서둘러요!!'
  ];

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }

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

  /* ── 스테이지 (6단계) ─────────────────────────────
     rubble: [{r,c,hp}] 돌무더기(장애물) · pcol: 공주가 내려올 열 · speed: 추격 불길 속도(px/s) */
  var STAGES = [
    { name: '돌무더기 길을 뚫어라', hazard: 'rocks', speed: 5.5, colors: 4, pcol: 3,
      rubble: [{ r: 2, c: 3, hp: 1 }, { r: 4, c: 3, hp: 1 }, { r: 1, c: 1, hp: 1 }, { r: 1, c: 6, hp: 1 }, { r: 5, c: 5, hp: 1 }],
      hint: '공주 바로 아래 칸을 맞추면 공주가 한 칸씩 내려와요!' },
    { name: '무너지는 돌탑', hazard: 'rocks', speed: 6.1, colors: 4, pcol: 4,
      rubble: [{ r: 1, c: 4, hp: 1 }, { r: 3, c: 4, hp: 2 }, { r: 5, c: 4, hp: 1 }, { r: 2, c: 2, hp: 1 }, { r: 2, c: 6, hp: 1 }, { r: 6, c: 1, hp: 1 }],
      hint: '단단한 돌무더기는 옆·아래 보석을 터뜨려 부수세요!' },
    { name: '깊은 우물', hazard: 'rocks', speed: 6.7, colors: 4, pcol: 2,
      rubble: [{ r: 1, c: 2, hp: 2 }, { r: 3, c: 2, hp: 1 }, { r: 4, c: 2, hp: 2 }, { r: 6, c: 2, hp: 1 }, { r: 1, c: 5, hp: 1 }, { r: 3, c: 6, hp: 2 }, { r: 5, c: 4, hp: 1 }],
      hint: '깊은 우물 — 로켓·폭탄 특수 블록을 활용하세요!' },
    { name: '흔들리는 석굴', hazard: 'rocks', speed: 7.3, colors: 4, pcol: 5,
      rubble: [{ r: 1, c: 5, hp: 1 }, { r: 2, c: 5, hp: 2 }, { r: 4, c: 5, hp: 1 }, { r: 6, c: 5, hp: 2 }, { r: 1, c: 2, hp: 2 }, { r: 3, c: 3, hp: 1 }, { r: 5, c: 1, hp: 1 }, { r: 4, c: 7, hp: 1 }],
      hint: '석굴의 돌무더기가 길을 막고 있어요 — 아래부터 차근차근!' },
    { name: '무너진 성벽', hazard: 'rocks', speed: 7.9, colors: 4, pcol: 3,
      rubble: [{ r: 1, c: 3, hp: 2 }, { r: 2, c: 3, hp: 1 }, { r: 4, c: 3, hp: 2 }, { r: 5, c: 3, hp: 2 }, { r: 2, c: 1, hp: 1 }, { r: 2, c: 6, hp: 2 }, { r: 4, c: 6, hp: 1 }, { r: 6, c: 6, hp: 2 }, { r: 5, c: 0, hp: 1 }],
      hint: '성벽이 무너져 내려요 — 돌무더기를 부수며 출구를 여세요!' },
    { name: '마왕의 탑', hazard: 'rocks', speed: 8.5, colors: 4, pcol: 4,
      rubble: [{ r: 1, c: 4, hp: 2 }, { r: 2, c: 4, hp: 2 }, { r: 4, c: 4, hp: 3 }, { r: 6, c: 4, hp: 2 }, { r: 7, c: 4, hp: 2 }, { r: 1, c: 1, hp: 2 }, { r: 2, c: 6, hp: 2 }, { r: 4, c: 1, hp: 1 }, { r: 5, c: 6, hp: 2 }],
      hint: '최종 결전! 출구 앞 돌무더기까지 모두 부수고 탈출하세요!' }
  ];


  /* ── 모듈 자체 스타일 ─────────────────────────── */
  var CSS = [
    '.rs-root{position:relative;width:100%;display:flex;flex-direction:column;align-items:center;gap:8px}',
    '.rs-stage-wrap{position:relative;width:100%;max-width:430px;margin:0 auto;border-radius:16px;overflow:hidden;',
    'background:#07060f;border:2px solid #2a1f38;box-shadow:0 0 0 1px rgba(255,200,61,.10),0 16px 34px rgba(0,0,0,.55)}',
    '.rs-canvas{display:block;width:100%;height:auto;border-radius:14px;touch-action:none;',
    '-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}',
    '.rs-banner{position:absolute;left:50%;top:16%;transform:translate(-50%,-50%) scale(.9);opacity:0;z-index:8;',
    'pointer-events:none;white-space:nowrap;font-weight:900;font-size:19px;letter-spacing:-.02em;color:#fff;',
    'padding:6px 16px;border-radius:999px;background:rgba(12,8,20,.62);border:1px solid rgba(255,200,61,.4);',
    'text-shadow:0 0 16px rgba(255,190,60,.85),0 3px 0 rgba(0,0,0,.45);transition:opacity .22s ease,transform .22s ease}',
    '.rs-banner.show{opacity:1;transform:translate(-50%,-50%) scale(1)}',
    '.rs-banner.clear{color:#b6ffdd;border-color:rgba(52,245,165,.55);text-shadow:0 0 18px rgba(52,245,165,.9),0 3px 0 rgba(0,0,0,.45)}',
    '.rs-banner.bad{color:#ffc0c8;border-color:rgba(255,90,110,.55);text-shadow:0 0 18px rgba(255,70,90,.9),0 3px 0 rgba(0,0,0,.45)}',
    '.rs-stage-wrap .result-overlay{border-radius:14px}',
    '.rs-stage-wrap .result-overlay h3{font-size:clamp(20px,5.4vw,26px)}',
    '.rs-stage-wrap .result-overlay .big{font-size:clamp(22px,6vw,30px);margin-bottom:10px}',
    '.rs-stage-wrap .result-overlay p{margin:0 0 10px;font-size:13px}',
    '.rs-hint{margin:0;font-size:12px;line-height:1.65;color:#bfaec9;text-align:center}',
    '.rs-hint b{color:#ffe27a}',
    '@media (max-width:520px){',
    '.rs-banner{font-size:15px;padding:5px 12px}',
    '.rs-hint{font-size:11px}',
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

  /* ── 보석 스프라이트 (색 4종) ────────────────── */
  function buildGemSprite(color) {
    var S = 96, cv = document.createElement('canvas');
    cv.width = S; cv.height = S;
    var g = cv.getContext('2d');
    var cx = S / 2, cy = S / 2;
    g.save();
    g.translate(cx, cy);

    // 바닥 그림자
    g.fillStyle = 'rgba(0,0,0,.38)';
    g.beginPath(); g.ellipse(0, 26, 26, 7, 0, 0, TAU); g.fill();

    if (color === 0) {           /* 루비 — 붉은 보석 */
      var grad = g.createLinearGradient(-26, -30, 22, 30);
      grad.addColorStop(0, '#ffb3bd');
      grad.addColorStop(0.35, '#ff4d63');
      grad.addColorStop(0.72, '#c30f37');
      grad.addColorStop(1, '#7a0620');
      g.beginPath();
      for (var i = 0; i < 8; i++) {
        var a = -Math.PI / 2 + i * TAU / 8;
        var x = Math.cos(a) * 33, y = Math.sin(a) * 33;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.closePath();
      g.fillStyle = grad; g.fill();
      g.lineWidth = 2.5; g.strokeStyle = 'rgba(255,225,230,.75)'; g.stroke();
      // 면
      g.strokeStyle = 'rgba(255,255,255,.34)'; g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(0, -30); g.lineTo(-14, 0); g.lineTo(0, 30); g.lineTo(14, 0); g.closePath(); g.stroke();
      g.beginPath(); g.moveTo(-31, -8); g.lineTo(31, -8); g.stroke();
      // 하이라이트
      g.fillStyle = 'rgba(255,255,255,.6)';
      g.beginPath(); g.ellipse(-11, -14, 9, 5.5, -0.6, 0, TAU); g.fill();

    } else if (color === 1) {    /* 방패 — 푸른 방패 */
      var g2 = g.createLinearGradient(-26, -30, 24, 32);
      g2.addColorStop(0, '#bfe8ff');
      g2.addColorStop(0.4, '#4fa8f0');
      g2.addColorStop(0.8, '#1d5cc0');
      g2.addColorStop(1, '#0f3575');
      g.beginPath();
      g.moveTo(0, -33);
      g.quadraticCurveTo(20, -25, 30, -22);
      g.quadraticCurveTo(29, 12, 0, 33);
      g.quadraticCurveTo(-29, 12, -30, -22);
      g.quadraticCurveTo(-20, -25, 0, -33);
      g.closePath();
      g.fillStyle = g2; g.fill();
      g.lineWidth = 3; g.strokeStyle = '#dff2ff'; g.stroke();
      // 안쪽 방패
      g.beginPath();
      g.moveTo(0, -25);
      g.quadraticCurveTo(14, -19, 21, -17);
      g.quadraticCurveTo(20, 9, 0, 24);
      g.quadraticCurveTo(-20, 9, -21, -17);
      g.quadraticCurveTo(-14, -19, 0, -25);
      g.closePath();
      g.fillStyle = 'rgba(255,255,255,.22)'; g.fill();
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.5; g.stroke();
      // 십자 문양
      g.fillStyle = '#ffe27a';
      g.fillRect(-3, -18, 6, 30);
      g.fillRect(-13, -8, 26, 6);
      g.fillStyle = 'rgba(255,255,255,.55)';
      g.beginPath(); g.ellipse(-12, -18, 8, 5, -0.5, 0, TAU); g.fill();

    } else if (color === 2) {    /* 클로버 — 초록 네잎 */
      var g3 = g.createRadialGradient(-10, -14, 4, 0, 0, 34);
      g3.addColorStop(0, '#c8ffb0');
      g3.addColorStop(0.45, '#43cf6a');
      g3.addColorStop(1, '#14772f');
      g.strokeStyle = '#0e5c24'; g.lineWidth = 5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(1, 4); g.quadraticCurveTo(4, 20, 12, 30); g.stroke();
      var petals = [[-1, -15], [15, -1], [-1, 13], [-17, -1]];
      for (var p = 0; p < 4; p++) {
        g.beginPath();
        g.arc(petals[p][0], petals[p][1], 13, 0, TAU);
        g.fillStyle = g3; g.fill();
        g.strokeStyle = 'rgba(230,255,225,.65)'; g.lineWidth = 2; g.stroke();
      }
      g.fillStyle = 'rgba(255,255,255,.55)';
      g.beginPath(); g.ellipse(-6, -18, 6, 3.6, -0.7, 0, TAU); g.fill();
      g.fillStyle = '#ffe27a';
      g.beginPath(); g.arc(0, 0, 4, 0, TAU); g.fill();

    } else {                     /* 티아라 코인 — 노란 금화 */
      var g4 = g.createRadialGradient(-10, -12, 6, 0, 0, 34);
      g4.addColorStop(0, '#fff8c8');
      g4.addColorStop(0.4, '#ffd24d');
      g4.addColorStop(0.8, '#e09a0a');
      g4.addColorStop(1, '#a86800');
      g.beginPath(); g.arc(0, 0, 33, 0, TAU);
      g.fillStyle = g4; g.fill();
      g.lineWidth = 3; g.strokeStyle = '#fff0ad'; g.stroke();
      g.beginPath(); g.arc(0, 0, 25, 0, TAU);
      g.strokeStyle = 'rgba(150,90,0,.5)'; g.lineWidth = 2; g.stroke();
      // 티아라 마크
      g.fillStyle = '#8a5200';
      g.beginPath();
      g.moveTo(-15, 9); g.lineTo(-15, -3); g.lineTo(-8, 3); g.lineTo(0, -11);
      g.lineTo(8, 3); g.lineTo(15, -3); g.lineTo(15, 9);
      g.closePath(); g.fill();
      g.fillStyle = '#ffe98a';
      g.fillRect(-22, 11, 44, 5);
      g.fillStyle = 'rgba(255,255,255,.6)';
      g.beginPath(); g.ellipse(-13, -14, 9, 5, -0.6, 0, TAU); g.fill();
    }
    g.restore();
    return cv;
  }

  /* ─────────────────────────────────────────────── */
  Arcade.register({
    id: 'rescue',
    title: '공주를 구하세요!',
    emoji: '👸',
    theme: 'puzzle',
    tags: ['퍼즐', '매치3', '구출'],
    desc: '보석을 매치해 돌무더기를 부수면 칸이 아래로 내려가고, 공주가 아래 출구까지 내려와 탈출하는 낙하 구출 퍼즐! 위에서 불길이 실시간으로 쫓아와요 — 6단계.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return v + '단계'; },
    controls: '보석을 끌거나 눌러 이웃과 교체해 3개 매치 · 방향키 이동 + Space 교체',

    mount: function (root) {
      ensureStyle();

      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>👸 공주를 구하세요!</h1>' +
              '<p class="sub">위에서 불길이 쫓아와요! 보석을 매치해 길을 뚫고, 불길에 잡히기 전에 공주를 아래 출구로 탈출시키세요!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">스테이지</span><span class="val" id="rs-hud-stage">1 / ' + STAGES.length + '</span></div>' +
              '<div class="pill" id="rs-hud-chase-pill"><span class="lbl">추격 거리</span><span class="val" id="rs-hud-chase">0.0칸</span></div>' +
              '<div class="pill"><span class="lbl">구출</span><span class="val" id="rs-hud-progress">0%</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="rs-hud-best">0단계</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="rs-root">' +
          '<div class="rs-stage-wrap">' +
            '<canvas class="rs-canvas" id="rs-canvas" role="img" aria-label="공주를 구하세요! 낙하 구출 퍼즐 게임 화면"></canvas>' +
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
          '<p class="rs-hint" id="rs-hint">보석을 <b>끌거나 눌러서</b> 3개를 맞추세요 · PC: <b>방향키</b> 이동 + <b>Space</b> 교체 · 위에서 내려오는 <b>불길</b>을 피해 공주를 <b>아래 출구</b>까지!</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var canvas = $('rs-canvas');
      var ctx = canvas.getContext('2d');
      var overlay = $('rs-overlay');
      var ovTitle = $('rs-ovtitle');
      var ovSub = $('rs-ovsub');
      var ovBig = $('rs-ovbig');
      var ovNew = $('rs-newrec');
      var btnPrimary = $('rs-primary');
      var btnSecondary = $('rs-secondary');
      var bannerEl = $('rs-banner');
      var hintEl = $('rs-hint');
      var hudStageEl = $('rs-hud-stage');
      var hudChaseEl = $('rs-hud-chase');
      var hudChasePill = $('rs-hud-chase-pill');
      var hudProgressEl = $('rs-hud-progress');
      var hudBestEl = $('rs-hud-best');

      var gemSprites = [buildGemSprite(0), buildGemSprite(1), buildGemSprite(2), buildGemSprite(3)];

      var state = null, grid = null;
      var T = 0, lastTs = 0, rafId = 0, destroyed = false, busy = false;
      var fastMode = false;
      var selected = null, dragStart = null, dragged = false;
      var timers = [], fx = [];
      var storedBest = Number(Arcade.storage.get(BEST_KEY, 0)) || 0;
      var dpr = 1;

      var ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
      function listen(el, type, fn, opts) {
        if (!el) return;
        if (ac) el.addEventListener(type, fn, Object.assign({}, opts, { signal: ac.signal }));
        else el.addEventListener(type, fn, opts);
      }
      function after(sec, fn) { timers.push({ t: fastMode ? Math.min(0.012, sec) : sec, fn: fn }); }

      /* ── 그리드 셀 ───────────────────────────────── */
      function makeGem(c, sp) { return { t: 'gem', c: c, sp: sp || null, fall: 0, pop: 0 }; }
      function makeRubble(hp) { return { t: 'rubble', hp: hp, maxHp: hp, fall: 0, pop: 0 }; }
      function makePrincess() { return { t: 'princess', fall: 0, pop: 0 }; }
      function isGem(cell) { return !!(cell && cell.t === 'gem'); }

      function findMatches(g) {
        var groups = [], r, c, k, end, cells, i;
        for (r = 0; r < ROWS; r++) {
          c = 0;
          while (c < COLS) {
            if (!isGem(g[r][c])) { c++; continue; }
            k = g[r][c].c;
            end = c + 1;
            while (end < COLS && isGem(g[r][end]) && g[r][end].c === k) end++;
            if (end - c >= 3) {
              cells = [];
              for (i = c; i < end; i++) cells.push([r, i]);
              groups.push({ cells: cells, dir: 'h', len: end - c, color: k });
            }
            c = end;
          }
        }
        for (c = 0; c < COLS; c++) {
          r = 0;
          while (r < ROWS) {
            if (!isGem(g[r][c])) { r++; continue; }
            k = g[r][c].c;
            end = r + 1;
            while (end < ROWS && isGem(g[end][c]) && g[end][c].c === k) end++;
            if (end - r >= 3) {
              cells = [];
              for (i = r; i < end; i++) cells.push([i, c]);
              groups.push({ cells: cells, dir: 'v', len: end - r, color: k });
            }
            r = end;
          }
        }
        return groups;
      }

      function swapCells(g, r1, c1, r2, c2) {
        var t = g[r1][c1]; g[r1][c1] = g[r2][c2]; g[r2][c2] = t;
      }

      function findMove(g) {
        var r, c;
        for (r = 0; r < ROWS; r++) {
          for (c = 0; c < COLS; c++) {
            if (!isGem(g[r][c])) continue;
            if (c + 1 < COLS && isGem(g[r][c + 1])) {
              swapCells(g, r, c, r, c + 1);
              if (findMatches(g).length) { swapCells(g, r, c, r, c + 1); return { r1: r, c1: c, r2: r, c2: c + 1 }; }
              swapCells(g, r, c, r, c + 1);
            }
            if (r + 1 < ROWS && isGem(g[r + 1][c])) {
              swapCells(g, r, c, r + 1, c);
              if (findMatches(g).length) { swapCells(g, r, c, r + 1, c); return { r1: r, c1: c, r2: r + 1, c2: c }; }
              swapCells(g, r, c, r + 1, c);
            }
          }
        }
        return null;
      }

      function princessPos() {
        if (!grid) return null;
        for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) {
          if (grid[r][c] && grid[r][c].t === 'princess') return { r: r, c: c };
        }
        return null;
      }

      function randomColor(colors) { return (Math.random() * colors) | 0; }

      function genGemColors(def) {
        for (var r = 0; r < ROWS; r++) {
          for (var c = 0; c < COLS; c++) {
            if (state && r < state.burnRows) { grid[r][c] = null; continue; }
            var cell = grid[r][c];
            if (!cell) { cell = grid[r][c] = makeGem(0); }
            if (cell.t !== 'gem') continue;
            var opts = [];
            for (var k = 0; k < def.colors; k++) {
              if (c >= 2 && isGem(grid[r][c - 1]) && isGem(grid[r][c - 2]) && grid[r][c - 1].c === k && grid[r][c - 2].c === k) continue;
              if (r >= 2 && isGem(grid[r - 1][c]) && isGem(grid[r - 2][c]) && grid[r - 1][c].c === k && grid[r - 2][c].c === k) continue;
              opts.push(k);
            }
            cell.c = opts.length ? pick(opts) : randomColor(def.colors);
            cell.sp = null; cell.fall = 0; cell.pop = 0;
          }
        }
      }

      function reshuffleGems() {
        if (!state) return;
        for (var guard = 0; guard < 120; guard++) {
          genGemColors(state.def);
          if (!findMatches(grid).length && findMove(grid)) break;
        }
        state.shake = Math.min(1, state.shake + 0.3);
      }

      /* ── 진행도 · 추격 거리 ─────────────────────── */
      function chaseGapRows() {
        if (!state) return 0;
        var p = princessPos();
        if (!p) return 0;
        var catchY = BY + p.r * CELL + CATCH_OFFSET;
        return Math.max(0, (catchY - state.chaseY) / CELL);
      }

      function updateProgress() {
        var p = princessPos();
        state.princessRow = p ? p.r : ROWS;
        state.progress = clamp(Math.round(state.princessRow / (ROWS - 1) * 100), 0, 100);
        updateHud();
      }

      function dangerLevel() {
        if (!state || state.status === 'clear' || state.status === 'escape') return 0;
        if (state.status === 'caught' || state.status === 'fail') return 1;
        return clamp(1 - chaseGapRows() / 3.2, 0, 1);
      }

      function updateHud() {
        if (!state) return;
        hudStageEl.textContent = state.stage + ' / ' + STAGES.length;
        hudProgressEl.textContent = Math.round(state.progress) + '%';
        hudBestEl.textContent = Math.max(storedBest, state.stage) + '단계';
        updateChaseHud(true);
      }

      function updateChaseHud(force) {
        if (!state || !hudChaseEl) return;
        var gap = chaseGapRows();
        var txt = gap.toFixed(1) + '칸';
        if (!force && txt === state.chaseHudTxt) return;
        state.chaseHudTxt = txt;
        hudChaseEl.textContent = txt;
        var low = gap < 1.0;
        var hot = gap < 2.0 && !low;
        if (hudChaseEl.classList.contains('low') !== low) hudChaseEl.classList.toggle('low', low);
        var col = low ? '' : (hot ? '#c2570c' : '');
        if (hudChaseEl.style.color !== col) hudChaseEl.style.color = col;
        if (hudChasePill && hudChasePill.classList.contains('hot') !== hot) hudChasePill.classList.toggle('hot', hot);
      }

      /* ── 스테이지 시작/초기화 ─────────────────── */
      function startStage(n) {
        n = clamp(n, 1, STAGES.length);
        var def = STAGES[n - 1];
        state = {
          stage: n, def: def, speed: def.speed || 6,
          colors: def.colors, pcol: def.pcol,
          status: 'playing', escapeT: 0, escapeCol: def.pcol,
          progress: 0, progressShown: 0, princessRow: 0,
          best: storedBest, shake: 0, lastCleared: 0,
          chaseY: CHASE_START, burnRows: 0, caughtT: 0, caughtFrom: CHASE_START,
          escapeGap: 0, chaseHudTxt: '',
          bubble: null, bubbleCd: 0.45, bubbleLast: -1,
          tickT: 0, tickDub: 0, hudT: 0,
          cursor: { r: 0, c: def.pcol }, kb: false
        };
        grid = [];
        for (var r = 0; r < ROWS; r++) { var row = []; for (var c = 0; c < COLS; c++) row.push(null); grid.push(row); }
        def.rubble.forEach(function (rb) { if (grid[rb.r] && grid[rb.r][rb.c] === null) grid[rb.r][rb.c] = makeRubble(rb.hp); });
        grid[0][def.pcol] = makePrincess();
        var guard = 0;
        do {
          genGemColors(def);
          if (findMatches(grid).length) { guard++; continue; }
          if (findMove(grid)) break;
          guard++;
        } while (guard < 100);
        updateProgress();
        selected = null; dragStart = null; dragged = false;
        busy = false; timers = []; fx = [];
        overlay.classList.remove('show');
        ovNew.hidden = true;
        hideBanner();
        hintEl.innerHTML = '보석을 <b>끌거나 눌러서</b> 3개를 맞추세요 · PC: <b>방향키</b> 이동 + <b>Space</b> 교체 · 위에서 내려오는 <b>불길</b>을 피해 공주를 <b>아래 출구</b>까지!';
        showBanner(n + '단계 · ' + def.name, 2.1, '');
        updateHud();
      }

      /* ── 배너/오버레이 ────────────────────────── */
      var bannerT = 0, bannerDur = 0;
      function showBanner(text, dur, cls) {
        bannerEl.textContent = text;
        bannerEl.className = 'rs-banner' + (cls ? ' ' + cls : '');
        void bannerEl.offsetWidth;
        bannerEl.classList.add('show');
        bannerT = 0; bannerDur = dur || 1.6;
      }
      function hideBanner() { bannerEl.classList.remove('show'); bannerDur = 0; bannerT = 0; }

      function showOverlay(kind, isNew) {
        var allClear = (kind === 'clear' && state.stage >= STAGES.length);
        if (kind === 'clear') {
          ovTitle.textContent = allClear ? 'ALL CLEAR!' : 'STAGE CLEAR!';
          ovSub.textContent = allClear
            ? '여섯 공주를 모두 출구로 탈출시켰습니다! 당신은 진정한 구출 영웅 💖'
            : state.stage + '단계 · ' + state.def.name + ' — 공주가 출구로 탈출했습니다!';
          ovBig.textContent = '구출 완료! 🔥 불길과 ' + state.escapeGap.toFixed(1) + '칸 차이';
          btnPrimary.textContent = allClear ? '1단계부터 다시' : '다음 스테이지 →';
          btnSecondary.textContent = allClear ? '마지막 단계 다시' : '다시 하기';
          btnPrimary.onclick = function () { startStage(allClear ? 1 : state.stage + 1); };
          btnSecondary.onclick = function () { startStage(allClear ? STAGES.length : state.stage); };
        } else {
          ovTitle.textContent = 'GAME OVER';
          ovSub.textContent = '불길이 공주를 삼켰어요! · 공주 구출 ' + state.progress + '%';
          ovBig.textContent = state.stage + '단계 도전';
          btnPrimary.textContent = '다시 도전';
          btnSecondary.textContent = '1단계부터';
          btnPrimary.onclick = function () { startStage(state.stage); };
          btnSecondary.onclick = function () { startStage(1); };
        }
        ovNew.hidden = !isNew || kind !== 'clear';
        overlay.classList.add('show');
      }

      /* ── 해석(턴) 로직 ─────────────────────────── */
      function planFromGroups(groups, swapped) {
        var count = {}, i, j;
        groups.forEach(function (g) {
          g.cells.forEach(function (rc) {
            var k = rc[0] + ',' + rc[1];
            count[k] = (count[k] || 0) + 1;
          });
        });
        var spawns = {}, clear = {};
        var rank = { lightning: 3, dynamite: 2, rocketH: 1, rocketV: 1 };
        groups.forEach(function (g) {
          g.cells.forEach(function (rc) { clear[rc[0] + ',' + rc[1]] = true; });
          var cross = g.cells.some(function (rc) { return count[rc[0] + ',' + rc[1]] > 1; });
          var kind = null;
          if (cross) kind = 'lightning';
          else if (g.len >= 5) kind = 'dynamite';
          else if (g.len === 4) kind = (g.dir === 'h' ? 'rocketH' : 'rocketV');
          if (!kind) return;
          var pos = null;
          if (swapped) {
            for (i = 0; i < g.cells.length; i++) {
              if (g.cells[i][0] === swapped.r && g.cells[i][1] === swapped.c) { pos = g.cells[i]; break; }
            }
          }
          if (!pos) pos = g.cells[Math.floor(g.cells.length / 2)];
          var key = pos[0] + ',' + pos[1];
          if (!spawns[key] || rank[kind] > rank[spawns[key]]) spawns[key] = kind;
        });
        return { clear: clear, spawns: spawns };
      }

      function expandClears(startKeys) {
        var set = {}, queue = [], k;
        for (k = 0; k < startKeys.length; k++) {
          if (!set[startKeys[k]]) { set[startKeys[k]] = true; queue.push(startKeys[k]); }
        }
        var guard = 0;
        while (queue.length && guard++ < 900) {
          var key = queue.shift();
          var parts = key.split(',');
          var r = +parts[0], c = +parts[1];
          var cell = grid[r] && grid[r][c];
          if (!isGem(cell) || !cell.sp) continue;
          var add = [], i, rr2, cc2;
          if (cell.sp === 'rocketH') {
            for (i = 0; i < COLS; i++) add.push([r, i]);
          } else if (cell.sp === 'rocketV') {
            for (i = 0; i < ROWS; i++) add.push([i, c]);
          } else if (cell.sp === 'dynamite') {
            for (rr2 = r - 1; rr2 <= r + 1; rr2++) {
              for (cc2 = c - 1; cc2 <= c + 1; cc2++) {
                if (rr2 >= 0 && rr2 < ROWS && cc2 >= 0 && cc2 < COLS) add.push([rr2, cc2]);
              }
            }
          } else if (cell.sp === 'lightning') {
            var target = cell.c;
            for (rr2 = 0; rr2 < ROWS; rr2++) {
              for (cc2 = 0; cc2 < COLS; cc2++) {
                if (isGem(grid[rr2][cc2]) && grid[rr2][cc2].c === target) add.push([rr2, cc2]);
              }
            }
          }
          for (i = 0; i < add.length; i++) {
            var kk = add[i][0] + ',' + add[i][1];
            if (!set[kk]) { set[kk] = true; queue.push(kk); }
          }
        }
        return set;
      }

      function cellCenter(r, c) {
        return { x: BX + c * CELL + CELL / 2, y: BY + r * CELL + CELL / 2 };
      }

      function sparkAt(r, c, color, special) {
        var p = cellCenter(r, c);
        var palettes = ['#ff6b7f', '#6cc4ff', '#63dd8a', '#ffd74d'];
        var base = palettes[color] || '#fff';
        var n = special ? 14 : 8;
        for (var i = 0; i < n; i++) {
          var a = rand(0, TAU), sp = rand(40, 190);
          fx.push({
            kind: special ? 'star' : 'dot',
            x: p.x, y: p.y,
            vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
            life: rand(0.32, 0.6), max: 0.6,
            r: rand(1.6, 3.6),
            color: i % 3 === 0 ? '#fff6c8' : base
          });
        }
        if (special) {
          fx.push({ kind: 'ring', x: p.x, y: p.y, life: 0.42, max: 0.42, r: CELL * 0.35, color: base });
        }
      }

      function sparkStone(r, c) {
        var p = cellCenter(r, c);
        for (var i = 0; i < 12; i++) {
          var a = rand(0, TAU), sp = rand(40, 170);
          fx.push({
            kind: 'dot', x: p.x, y: p.y,
            vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 50,
            life: rand(0.3, 0.65), max: 0.65,
            r: rand(2, 4.4),
            color: i % 3 === 0 ? '#f3e7cf' : (i % 2 ? '#b7a58a' : '#8d7c62')
          });
        }
        fx.push({ kind: 'ring', x: p.x, y: p.y, life: 0.36, max: 0.36, r: CELL * 0.3, color: '#e6d8bd' });
      }

      /* ── 셀 제거 + 돌무더기 타격 ─────────────── */
      function applyClear(clearSet) {
        var n = 0, hitRubble = {}, anySpecial = false;
        Object.keys(clearSet).forEach(function (k) {
          var p = k.split(',');
          var r = +p[0], c = +p[1];
          var cell = grid[r] && grid[r][c];
          if (!cell) return;
          if (cell.t === 'gem') {
            if (cell.sp) anySpecial = true;
            sparkAt(r, c, cell.c, !!cell.sp);
            grid[r][c] = null;
            n++;
            // 맞춰서 터진 보석 옆(상·하·좌·우)의 돌무더기가 부서진다
            var nb = [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]];
            for (var i = 0; i < 4; i++) {
              var nr = nb[i][0], nc = nb[i][1];
              var rc = grid[nr] && grid[nr][nc];
              if (rc && rc.t === 'rubble') hitRubble[nr + ',' + nc] = true;
            }
          } else if (cell.t === 'rubble') {
            hitRubble[r + ',' + c] = true;
          }
        });
        if (n > 0) SND.play(anySpecial ? 'special' : (state.chain >= 3 ? 'match3' : state.chain === 2 ? 'match2' : 'match'));
        Object.keys(hitRubble).forEach(function (k) {
          var p = k.split(',');
          var r = +p[0], c = +p[1];
          var rb = grid[r] && grid[r][c];
          if (!rb || rb.t !== 'rubble') return;
          rb.hp -= 1;
          SND.play('rock');
          rb.pop = 1;
          state.shake = Math.min(1, state.shake + 0.2);
          var cp = cellCenter(r, c);
          fx.push({ kind: 'ring', x: cp.x, y: cp.y, life: 0.3, max: 0.3, r: CELL * 0.22, color: '#e6d8bd' });
          if (rb.hp <= 0) {
            SND.play('brick');
            sparkStone(r, c);
            grid[r][c] = null;
          }
        });
        state.lastCleared += n;
        if (n) state.shake = Math.min(1, state.shake + 0.12);
        return n;
      }

      function collapseAndRefill() {
        for (var c = 0; c < COLS; c++) {
          var write = ROWS - 1;
          for (var r = ROWS - 1; r >= 0; r--) {
            if (grid[r][c]) {
              if (write !== r) {
                grid[write][c] = grid[r][c];
                grid[r][c] = null;
                grid[write][c].fall = (write - r) * CELL;
              }
              write--;
            }
          }
          for (r = write; r >= 0; r--) {
            if (r < state.burnRows) { grid[r][c] = null; continue; }   // 불길이 삼킨 줄은 다시 채우지 않는다
            grid[r][c] = makeGem(randomColor(state.colors));
            grid[r][c].fall = (write - r + 1) * CELL;
            grid[r][c].pop = 0.4;
          }
        }
        updateProgress();
      }

      function checkEscape() {
        var p = princessPos();
        updateProgress();
        if (p && p.r >= ROWS - 1 && state.status === 'playing') {
          // 공주가 맨 아래 출구 자리에 도착 → 출구로 탈출!
          state.status = 'escape';
          state.escapeT = 0;
          state.escapeCol = p.c;
          state.escapeGap = Math.max(0, (BY + p.r * CELL + CATCH_OFFSET - state.chaseY) / CELL);
          busy = true;
          SND.play('fanfare');
          state.shake = Math.min(1, state.shake + 0.4);
          showBanner('출구로 탈출!', 1.3, 'clear');
          updateChaseHud(true);
        }
      }

      function runSequence(seedClear, seedSpawns) {
        busy = true;
        state.lastCleared = 0;
        state.chain = 0;
        var steps = 0;
        var curClear = seedClear, curSpawns = seedSpawns || {};

        function step() {
          if (destroyed) return;
          state.chain++;
          var expanded = expandClears(Object.keys(curClear));
          Object.keys(curSpawns).forEach(function (k) { delete expanded[k]; });
          applyClear(expanded);
          Object.keys(curSpawns).forEach(function (k) {
            var p = k.split(',');
            var cell = grid[+p[0]] && grid[+p[0]][+p[1]];
            if (cell && cell.t === 'gem') { cell.sp = curSpawns[k]; cell.pop = 1.2; }
          });
          after(0.2, function () {
            if (destroyed) return;
            collapseAndRefill();
            checkEscape();
            if (state.status !== 'playing') return;
            after(0.18, function () {
              if (destroyed) return;
              var groups = findMatches(grid);
              if (groups.length && steps++ < 24) {
                var plan = planFromGroups(groups, null);
                curClear = plan.clear;
                curSpawns = plan.spawns;
                step();
              } else {
                if (!findMove(grid)) reshuffleGems();
                finishTurn();
              }
            });
          });
        }
        step();
      }

      function finishTurn() {
        busy = false;
      }

      function clearStage() {
        SND.play('win');
        state.status = 'clear';
        state.bubble = null;
        var isNew = state.stage > storedBest;
        if (isNew) { storedBest = state.stage; Arcade.storage.set(BEST_KEY, storedBest); }
        state.best = storedBest;
        state.progress = 100;
        updateHud();
        showBanner('STAGE CLEAR!', 2.2, 'clear');
        after(0.75, function () { if (!destroyed) showOverlay('clear', isNew); });
      }

      /* ── 추격자: 줄 삼키기 · 잡힘 ─────────────────── */
      function burnSpark(r, c) {
        var p = cellCenter(r, c);
        for (var i = 0; i < 7; i++) {
          var a = rand(0, TAU), sp = rand(30, 120);
          fx.push({
            kind: 'dot', x: p.x, y: p.y + rand(-CELL * 0.3, CELL * 0.3),
            vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 70,
            life: rand(0.3, 0.6), max: 0.6,
            r: rand(1.6, 3.4),
            color: i % 3 === 0 ? '#ffd166' : (i % 2 ? '#ff9a3d' : '#ff6a2a')
          });
        }
      }

      function consumeRow(r) {
        var any = false;
        for (var c = 0; c < COLS; c++) {
          var cell = grid[r][c];
          if (!cell || cell.t === 'princess') continue;
          if (cell.t === 'gem') burnSpark(r, c);
          grid[r][c] = null;
          any = true;
        }
        if (any) {
          SND.play('whoosh');
          state.shake = Math.min(1, state.shake + 0.22);
        }
      }

      function advanceChase(dt) {
        if (!state || state.status !== 'playing') return;
        state.chaseY += state.speed * dt;
        // 불길이 줄을 집어삼킨다 (위에서부터 차례로)
        while (state.burnRows < ROWS && state.chaseY >= BY + state.burnRows * CELL + CELL * ROW_BURN_AT) {
          consumeRow(state.burnRows);
          state.burnRows++;
        }
        // 공주가 있는 줄에 닿으면 즉시 잡힘 → GAME OVER
        var p = princessPos();
        if (p && state.chaseY >= BY + p.r * CELL + CATCH_OFFSET) catchByFire();
      }

      function catchByFire() {
        if (!state || state.status !== 'playing') return;
        state.status = 'caught';
        state.caughtT = 0;
        state.caughtFrom = state.chaseY;
        busy = false;
        selected = null; dragStart = null;
        state.shake = 1;
        state.bubble = { text: '꺄아악!!', t: 0, dur: 1.05 };
        updateChaseHud(true);
        SND.play('boom');
        SND.play('hurt');
        showBanner('🔥 불길에 삼켜졌다!', 1.2, 'bad');
      }

      function bubbleCooldown(gap) {
        if (gap < 0.8) return 0.38 + Math.random() * 0.25;
        if (gap < 1.4) return 0.7 + Math.random() * 0.35;
        if (gap < 2.2) return 1.25 + Math.random() * 0.5;
        if (gap < 3.2) return 1.9 + Math.random() * 0.6;
        return 2.5 + Math.random() * 0.9;
      }

      function startBubble(gap) {
        var idx = (Math.random() * BUBBLES.length) | 0;
        if (idx === state.bubbleLast) idx = (idx + 1) % BUBBLES.length;
        state.bubbleLast = idx;
        state.bubble = {
          text: BUBBLES[idx], t: 0,
          dur: gap < 1.2 ? 0.95 + Math.random() * 0.2 : 1.1 + Math.random() * 0.25
        };
      }

      function updateChaseFx(dt) {
        var gap = chaseGapRows();
        // HUD 추격 거리 (0.12초 간격으로만 갱신)
        state.hudT -= dt;
        if (state.hudT <= 0) { state.hudT = 0.12; updateChaseHud(false); }
        // 공주 말풍선: 가까울수록 자주 톡톡
        if (!state.bubble) {
          state.bubbleCd -= dt;
          if (state.bubbleCd <= 0) {
            startBubble(gap);
            state.bubbleCd = bubbleCooldown(gap);
          }
        }
        // 심박 경고음 — 가까울수록 빨라진다
        if (gap < 2.5) {
          state.tickT -= dt;
          if (state.tickT <= 0) {
            state.tickT = gap < 0.8 ? 0.40 : gap < 1.4 ? 0.58 : gap < 2.0 ? 0.85 : 1.25;
            SND.play('tick');
            state.tickDub = 0.11;
          }
        }
        if (state.tickDub > 0) {
          state.tickDub -= dt;
          if (state.tickDub <= 0) SND.play('tick');
        }
      }

      function trySwap(r1, c1, r2, c2) {
        if (destroyed || busy || !state || state.status !== 'playing') return false;
        if (r1 === r2 && c1 === c2) return false;
        if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return false;
        if (r1 < 0 || r1 >= ROWS || c1 < 0 || c1 >= COLS) return false;
        if (r2 < 0 || r2 >= ROWS || c2 < 0 || c2 >= COLS) return false;
        var a = grid[r1][c1], b = grid[r2][c2];
        if (!a || !b) return false;
        if (a.t !== 'gem' || b.t !== 'gem') {
          SND.play('swapbad');
          selected = null;
          state.shake = Math.min(1, state.shake + 0.18);
          showHintMsg('돌무더기와 공주는 옮길 수 없어요 — 보석끼리 바꾸세요!');
          return false;
        }

        swapCells(grid, r1, c1, r2, c2);
        var groups = findMatches(grid);
        var spHere = grid[r2][c2].sp;
        var spThere = grid[r1][c1].sp;

        if (!groups.length) {
          if (!spHere && !spThere) {
            SND.play('swapbad');
            swapCells(grid, r1, c1, r2, c2);
            selected = null;
            state.shake = Math.min(1, state.shake + 0.22);
            var p1 = cellCenter(r1, c1);
            fx.push({ kind: 'ring', x: p1.x, y: p1.y, life: 0.28, max: 0.28, r: CELL * 0.24, color: '#ff8f9c' });
            return false;
          }
          // 특수 블록끼리 맞부딪힘 → 발동
          SND.play('special');
          var seeds = {};
          if (spHere) seeds[r2 + ',' + c2] = true;
          if (spThere) seeds[r1 + ',' + c1] = true;
          updateHud();
          runSequence(seeds, {});
          return true;
        }

        SND.play('swap');
        var plan = planFromGroups(groups, { r: r2, c: c2 });
        if (spHere) plan.clear[r2 + ',' + c2] = true;
        if (spThere) plan.clear[r1 + ',' + c1] = true;
        selected = null;
        updateHud();
        runSequence(plan.clear, plan.spawns);
        return true;
      }

      function showHintMsg(msg) {
        hintEl.innerHTML = '💡 ' + msg + ' · 보석을 <b>끌거나 눌러서</b> 3개를 맞추세요 · PC: <b>방향키</b> + <b>Space</b> 교체';
        clearTimeout(showHintMsg._t);
        showHintMsg._t = setTimeout(function () {
          if (destroyed || !state) return;
          hintEl.innerHTML = '보석을 <b>끌거나 눌러서</b> 3개를 맞추세요 · PC: <b>방향키</b> 이동 + <b>Space</b> 교체 · 위에서 내려오는 <b>불길</b>을 피해 공주를 <b>아래 출구</b>까지!';
        }, 1900);
      }

      /* ── 그리기: 상단 상태 · 샤프트 ───────────── */
      function drawHeader() {
        ctx.save();
        // 단계 배지
        font(ctx, 12.5, 900);
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(255,200,61,.16)';
        rr(ctx, 14, 5, 124, 26, 13); ctx.fill();
        ctx.strokeStyle = 'rgba(255,200,61,.55)'; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.fillStyle = '#ffe27a';
        ctx.fillText('STAGE ' + state.stage + ' / ' + STAGES.length, 25, 18);
        // 추격 거리 배지 (오른쪽)
        var gap = chaseGapRows();
        var chaseCol = gap < 1.0 ? '#ff6b7a' : gap < 2.0 ? '#ffb347' : '#ffe27a';
        var cp = gap < 1.0 ? (0.65 + 0.35 * Math.sin(T * 10)) : 1;
        ctx.fillStyle = gap < 1.0
          ? 'rgba(255,70,50,' + (0.16 + 0.16 * cp).toFixed(2) + ')'
          : (gap < 2.0 ? 'rgba(255,150,50,.16)' : 'rgba(255,255,255,.08)');
        rr(ctx, W - 14 - 122, 5, 122, 26, 13); ctx.fill();
        ctx.strokeStyle = gap < 1.0 ? 'rgba(255,90,110,.75)' : (gap < 2.0 ? 'rgba(255,170,70,.6)' : 'rgba(160,190,255,.4)');
        ctx.lineWidth = 1.4; ctx.stroke();
        ctx.fillStyle = chaseCol;
        ctx.textAlign = 'right';
        ctx.fillText('🔥 추격 ' + gap.toFixed(1) + '칸', W - 25, 18);
        // 가운데: 출구까지 남은 칸
        var left = Math.max(0, (ROWS - 1) - state.princessRow);
        ctx.textAlign = 'center';
        font(ctx, 11.5, 800);
        ctx.fillStyle = '#bfaec9';
        ctx.fillText(left > 0 ? ('⬇ 출구까지 ' + left + '칸') : '⬇ 출구 도착!', W / 2, 18);
        ctx.restore();
      }

      function drawShaft() {
        var x0 = BX - 8, y0 = BY - 8, w0 = COLS * CELL + 16, h0 = SHAFT_H + 16;
        ctx.save();
        // 바깥 석벽
        var wall = ctx.createLinearGradient(x0, y0, x0 + w0, y0 + h0);
        wall.addColorStop(0, '#3a2c58'); wall.addColorStop(0.5, '#2a2044'); wall.addColorStop(1, '#1d1633');
        rr(ctx, x0, y0, w0, h0, 14); ctx.fillStyle = wall; ctx.fill();
        ctx.lineWidth = 2.5; ctx.strokeStyle = '#6a5596'; ctx.stroke();
        // 안쪽 어두운 샤프트
        rr(ctx, BX, BY, COLS * CELL, SHAFT_H, 8); ctx.fillStyle = '#100b1e'; ctx.fill();
        // 칸 배경 (은은한 격자)
        for (var r = 0; r < ROWS; r++) {
          for (var c = 0; c < COLS; c++) {
            var cx = BX + c * CELL, cy = BY + r * CELL;
            ctx.fillStyle = ((r + c) & 1) ? 'rgba(255,255,255,.035)' : 'rgba(255,255,255,.015)';
            rr(ctx, cx + 2, cy + 2, CELL - 4, CELL - 4, 8); ctx.fill();
          }
        }
        // 공주가 있는 열 표시 (출구 가이드 점선)
        if (state) {
          var pcx = BX + state.pcol * CELL + CELL / 2;
          ctx.strokeStyle = 'rgba(255,210,90,.28)';
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 7]);
          ctx.beginPath(); ctx.moveTo(pcx, BY - 2); ctx.lineTo(pcx, EXIT_Y); ctx.stroke();
          ctx.setLineDash([]);
          // 출구 아치 (아래)
          drawExitArch(state.pcol);
        }
        ctx.restore();
      }

      function drawExitArch(col) {
        var ex = BX + col * CELL + CELL / 2;
        var ey = EXIT_Y + 4;
        ctx.save();
        // 빛무리
        var glowP = 0.6 + 0.4 * Math.sin(T * 3);
        var gl0 = ctx.createRadialGradient(ex, ey + 40, 6, ex, ey + 40, 66);
        gl0.addColorStop(0, 'rgba(255,226,122,' + (0.45 * glowP).toFixed(2) + ')');
        gl0.addColorStop(1, 'rgba(255,226,122,0)');
        ctx.fillStyle = gl0;
        ctx.beginPath(); ctx.arc(ex, ey + 40, 66, 0, TAU); ctx.fill();
        // 아치 문틀
        ctx.fillStyle = '#3b2a54';
        ctx.beginPath();
        ctx.moveTo(ex - 44, ey + 84);
        ctx.lineTo(ex - 44, ey + 30);
        ctx.quadraticCurveTo(ex - 44, ey, ex, ey);
        ctx.quadraticCurveTo(ex + 44, ey, ex + 44, ey + 30);
        ctx.lineTo(ex + 44, ey + 84);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 3; ctx.stroke();
        // 환한 문
        var dg = ctx.createLinearGradient(0, ey + 10, 0, ey + 84);
        dg.addColorStop(0, 'rgba(255,246,200,.96)');
        dg.addColorStop(0.55, 'rgba(255,196,70,.92)');
        dg.addColorStop(1, 'rgba(190,90,10,.92)');
        ctx.fillStyle = dg;
        ctx.beginPath();
        ctx.moveTo(ex - 32, ey + 84);
        ctx.lineTo(ex - 32, ey + 34);
        ctx.quadraticCurveTo(ex - 32, ey + 12, ex, ey + 12);
        ctx.quadraticCurveTo(ex + 32, ey + 12, ex + 32, ey + 34);
        ctx.lineTo(ex + 32, ey + 84);
        ctx.closePath(); ctx.fill();
        // 계단
        ctx.fillStyle = '#7a68a0';
        rr(ctx, ex - 52, ey + 84, 104, 11, 4); ctx.fill();
        ctx.strokeStyle = '#2a2044'; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.fillStyle = '#63528a';
        rr(ctx, ex - 64, ey + 95, 128, 11, 4); ctx.fill(); ctx.stroke();
        // EXIT 표지
        font(ctx, 12, 900);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(12,8,20,.8)';
        rr(ctx, ex - 32, ey - 20, 64, 20, 10); ctx.fill();
        ctx.fillStyle = '#ffe27a';
        ctx.fillText('⬇ 출구', ex, ey - 9);
        ctx.restore();
      }

      /* ── 그리기: 추격자(불길·가시 천장) · 말풍선 ────── */
      function chaseFrontY(x, cy) {
        var u = (x - BX) / (COLS * CELL);
        return cy + Math.sin(u * 19 + T * 3.4) * 3.0 + Math.sin(u * 8.1 - T * 4.6) * 2.0 + Math.sin(u * 41 + T * 6.3) * 1.1;
      }

      function drawChaser() {
        if (!state) return;
        var cy = state.chaseY;
        if (cy <= CHASE_CLIP_TOP + 1) return;
        var x0 = BX, w = COLS * CELL, x, i;
        ctx.save();
        ctx.beginPath();
        ctx.rect(x0 - 2, CHASE_CLIP_TOP, w + 4, EXIT_Y + 6 - CHASE_CLIP_TOP);
        ctx.clip();

        // 1) 용암 몸통 — 위는 검붉은 연기, 아래로 갈수록 타오르는 주황
        var topY = Math.min(CHASE_CLIP_TOP, cy - 1);
        var g1 = ctx.createLinearGradient(0, topY, 0, cy);
        g1.addColorStop(0, 'rgba(14,4,10,.98)');
        g1.addColorStop(0.35, '#2c0704');
        g1.addColorStop(0.7, '#7e1505');
        g1.addColorStop(1, '#e8470b');
        ctx.fillStyle = g1;
        ctx.beginPath();
        ctx.moveTo(x0 - 2, topY);
        for (x = x0 - 2; x <= x0 + w + 2; x += 4) ctx.lineTo(x, chaseFrontY(x, cy));
        ctx.lineTo(x0 + w + 2, topY);
        ctx.closePath();
        ctx.fill();

        // 2) 앞단의 뜨거운 불턱
        ctx.beginPath();
        for (x = x0 - 2; x <= x0 + w + 2; x += 4) {
          var fy0 = chaseFrontY(x, cy);
          if (x === x0 - 2) ctx.moveTo(x, fy0 - 26); else ctx.lineTo(x, fy0 - 26);
        }
        for (x = x0 + w + 2; x >= x0 - 2; x -= 4) ctx.lineTo(x, chaseFrontY(x, cy) + 2);
        ctx.closePath();
        var g2 = ctx.createLinearGradient(0, cy - 28, 0, cy + 2);
        g2.addColorStop(0, 'rgba(255,90,18,0)');
        g2.addColorStop(0.5, 'rgba(255,120,24,.6)');
        g2.addColorStop(1, 'rgba(255,226,120,.98)');
        ctx.fillStyle = g2; ctx.fill();

        // 3) 위로 넘실대는 불꽃 혀
        for (i = 0; i < 12; i++) {
          var tx = x0 + (i + 0.5) * (w / 12) + Math.sin(T * 2 + i * 1.3) * 5;
          var fh = 16 + Math.sin(T * 7.3 + i * 1.7) * 7 + (i % 3) * 3;
          var tw = 9;
          var fby = chaseFrontY(tx, cy) + 1;
          var tg = ctx.createLinearGradient(0, fby - fh, 0, fby);
          tg.addColorStop(0, 'rgba(255,205,70,0)');
          tg.addColorStop(1, 'rgba(255,175,45,.9)');
          ctx.fillStyle = tg;
          ctx.beginPath();
          ctx.moveTo(tx - tw, fby);
          ctx.quadraticCurveTo(tx - tw * 0.5, fby - fh * 0.6, tx, fby - fh);
          ctx.quadraticCurveTo(tx + tw * 0.5, fby - fh * 0.55, tx + tw, fby);
          ctx.closePath(); ctx.fill();
        }

        // 4) 가시 천장 — 줄마다 박힌 검붉은 쇠가시
        for (i = 0; i < COLS; i++) {
          var sx = x0 + (i + 0.5) * CELL;
          var sy = chaseFrontY(sx, cy) + 1;
          var sg = ctx.createLinearGradient(0, sy - 18, 0, sy);
          sg.addColorStop(0, '#1b1024');
          sg.addColorStop(0.6, '#3c2440');
          sg.addColorStop(1, '#6b3d55');
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.moveTo(sx - 13, sy - 17);
          ctx.lineTo(sx + 13, sy - 17);
          ctx.lineTo(sx, sy + 1);
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = 'rgba(255,180,80,.8)'; ctx.lineWidth = 1.6; ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(sx - 13, sy - 17); ctx.lineTo(sx, sy + 1); ctx.lineTo(sx + 13, sy - 17);
          ctx.stroke();
        }

        // 5) 흩날리는 불티
        for (i = 0; i < 18; i++) {
          var ex = x0 + ((i * 53.7 + T * (18 + (i % 4) * 9)) % w);
          var lf = (T * (0.45 + (i % 5) * 0.09) + i * 0.37) % 1;
          var ey = cy - 2 - lf * 54;
          if (ey < CHASE_CLIP_TOP) continue;
          var ea = (1 - lf) * (0.5 + 0.4 * Math.sin(T * 11 + i * 2.1));
          if (ea <= 0.02) continue;
          ctx.fillStyle = 'rgba(255,' + (140 + (i % 3) * 30) + ',60,' + ea.toFixed(2) + ')';
          ctx.beginPath(); ctx.arc(ex, ey, 1.2 + (i % 3) * 0.7, 0, TAU); ctx.fill();
        }

        // 6) 위험 신호 — 불길이 코앞일 때 앞단 아래로 붉은 빛이 맥동
        if (state.status === 'playing') {
          var gap = chaseGapRows();
          if (gap < 1.6) {
            var dp = clamp(1 - gap / 1.6, 0, 1);
            var pl = 0.6 + 0.4 * Math.sin(T * 12);
            var dg = ctx.createLinearGradient(0, cy, 0, cy + 34);
            dg.addColorStop(0, 'rgba(255,70,30,' + (0.34 * dp * pl).toFixed(2) + ')');
            dg.addColorStop(1, 'rgba(255,70,30,0)');
            ctx.fillStyle = dg;
            ctx.fillRect(x0 - 2, cy, w + 4, 34);
          }
        }
        ctx.restore();
      }

      function drawBubble() {
        if (!state || !state.bubble) return;
        var pp = princessPos();
        if (!pp) return;
        var b = state.bubble;
        var k = clamp(b.t / b.dur, 0, 1);
        var gap = state.status === 'playing' ? chaseGapRows() : 0;
        var hot = state.status === 'playing' && gap < 0.9;
        // 통통 튀는 등장 + 사라질 때 펴이드
        var sc = k < 0.18 ? 0.55 + 0.45 * (k / 0.18) + Math.sin((k / 0.18) * Math.PI) * 0.14 : 1;
        var alpha = k > 0.82 ? Math.max(0, (1 - k) / 0.18) : Math.min(1, k / 0.07);
        font(ctx, 12, 900);
        var tw = ctx.measureText(b.text).width;
        var bw = tw + 22, bh = 26;
        var pcx = BX + pp.c * CELL + CELL / 2;
        var bx = clamp(pcx - bw / 2, BX + 3, BX + COLS * CELL - bw - 3);
        var cellTop = BY + pp.r * CELL;
        var rise = Math.sin(Math.min(1, k / 0.35) * Math.PI) * 2.5;
        var by = cellTop - bh - 9 - rise;
        if (by < 34) by = 34;
        var tailX = clamp(pcx, bx + 14, bx + bw - 14);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(tailX, by + bh + 6);
        ctx.scale(sc, sc);
        ctx.translate(-tailX, -(by + bh + 6));
        // 꼬리
        ctx.fillStyle = hot ? '#ffe1d8' : '#fff6dc';
        ctx.strokeStyle = hot ? '#ff4d5d' : '#4a2a52';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(tailX - 6, by + bh - 1);
        ctx.lineTo(tailX + 1, by + bh + 9);
        ctx.lineTo(tailX + 8, by + bh - 1);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        // 말풍선
        ctx.beginPath();
        rr(ctx, bx, by, bw, bh, 12);
        ctx.fill(); ctx.stroke();
        // 꼬리 이음면 지우기
        ctx.fillStyle = hot ? '#ffe1d8' : '#fff6dc';
        ctx.fillRect(tailX - 5, by + bh - 4, 12, 5);
        // 글씨
        ctx.fillStyle = hot ? '#a3122a' : '#3a1a3a';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        font(ctx, 12, 900);
        ctx.fillText(b.text, bx + bw / 2, by + bh / 2 + 0.5);
        ctx.restore();
      }

      /* ── 그리기: 보드 ─────────────────────────── */
      function drawSpecial(x, y, kind, t) {
        ctx.save();
        ctx.translate(x, y);
        var wob = Math.sin(t * 5 + x * 0.1) * 0.06;
        if (kind === 'rocketH' || kind === 'rocketV') {
          if (kind === 'rocketV') ctx.rotate(Math.PI / 2);
          ctx.rotate(wob);
          ctx.fillStyle = '#e9f2ff';
          rr(ctx, -15, -6, 24, 12, 5); ctx.fill();
          ctx.fillStyle = '#ff4d5d';
          rr(ctx, -15, -6, 7, 12, 3.5); ctx.fill();
          ctx.fillStyle = '#2b3f7a';
          ctx.beginPath(); ctx.moveTo(9, -6); ctx.lineTo(17, 0); ctx.lineTo(9, 6); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#ffc83d';
          ctx.beginPath(); ctx.moveTo(-6, 6); ctx.lineTo(-2, 12); ctx.lineTo(2, 6); ctx.closePath(); ctx.fill();
          ctx.beginPath(); ctx.moveTo(-6, -6); ctx.lineTo(-2, -12); ctx.lineTo(2, -6); ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(255,170,40,.9)';
          ctx.beginPath();
          ctx.moveTo(-14, -4); ctx.lineTo(-14 - 8 - Math.abs(Math.sin(t * 20)) * 3, 0); ctx.lineTo(-14, 4);
          ctx.closePath(); ctx.fill();
        } else if (kind === 'dynamite') {
          ctx.rotate(wob);
          ctx.fillStyle = '#241a2c';
          ctx.beginPath(); ctx.arc(0, 1, 11, 0, TAU); ctx.fill();
          ctx.strokeStyle = '#6b5b7a'; ctx.lineWidth = 1.4; ctx.stroke();
          ctx.fillStyle = '#ff4d5d';
          ctx.fillRect(-11, -3, 22, 5);
          ctx.strokeStyle = '#d9c6a4'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(3, -9); ctx.quadraticCurveTo(10, -14, 7, -18); ctx.stroke();
          var sp = 1 + Math.abs(Math.sin(t * 12)) * 1.6;
          ctx.fillStyle = 'rgba(255,220,120,.95)';
          ctx.beginPath(); ctx.arc(7, -19, 2.2 * sp, 0, TAU); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,.85)';
          ctx.beginPath(); ctx.arc(2, -3, 2.4, 0, TAU); ctx.fill();
        } else if (kind === 'lightning') {
          ctx.rotate(wob);
          var lg = ctx.createRadialGradient(-3, -4, 2, 0, 0, 15);
          lg.addColorStop(0, '#ffffff');
          lg.addColorStop(0.45, '#c39bff');
          lg.addColorStop(1, 'rgba(90,40,180,.25)');
          ctx.fillStyle = lg;
          ctx.beginPath(); ctx.arc(0, 0, 14, 0, TAU); ctx.fill();
          ctx.strokeStyle = 'rgba(230,210,255,.9)'; ctx.lineWidth = 1.6; ctx.stroke();
          ctx.fillStyle = '#3a1170';
          ctx.beginPath();
          ctx.moveTo(1, -10); ctx.lineTo(-6, 1); ctx.lineTo(-1, 1); ctx.lineTo(-3, 11);
          ctx.lineTo(6, -2); ctx.lineTo(1, -2); ctx.lineTo(3, -10);
          ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }

      /* 돌무더기 블록 그리기 (둥근 바위 + 균열 + 내구도 점) */
      function drawRubble(cx, cy, size, cell) {
        ctx.save();
        ctx.translate(cx, cy);
        if (cell.pop > 0) { var k = 1 + cell.pop * 0.14; ctx.scale(k, k); }
        var s = size / 2;
        var g = ctx.createLinearGradient(-s, -s, s, s);
        g.addColorStop(0, '#cbbba0');
        g.addColorStop(0.5, '#9a8a70');
        g.addColorStop(1, '#635441');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(-s * 0.86, s * 0.62);
        ctx.quadraticCurveTo(-s * 1.02, 0, -s * 0.72, -s * 0.52);
        ctx.quadraticCurveTo(-s * 0.34, -s * 0.98, s * 0.16, -s * 0.82);
        ctx.quadraticCurveTo(s * 0.86, -s * 0.68, s * 0.92, -s * 0.06);
        ctx.quadraticCurveTo(s * 0.98, s * 0.56, s * 0.52, s * 0.72);
        ctx.quadraticCurveTo(-s * 0.2, s * 0.92, -s * 0.86, s * 0.62);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#3d3222'; ctx.lineWidth = 1.8; ctx.stroke();
        // 윗면 하이라이트
        ctx.fillStyle = 'rgba(255,250,235,.32)';
        ctx.beginPath(); ctx.ellipse(-s * 0.26, -s * 0.44, s * 0.34, s * 0.16, -0.4, 0, TAU); ctx.fill();
        // 균열
        ctx.strokeStyle = 'rgba(50,38,22,.6)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-s * 0.3, -s * 0.2); ctx.lineTo(-s * 0.08, s * 0.06); ctx.lineTo(-s * 0.2, s * 0.42);
        ctx.moveTo(s * 0.06, s * 0.02); ctx.lineTo(s * 0.34, -s * 0.18);
        ctx.stroke();
        if (cell.hp < cell.maxHp) {
          ctx.strokeStyle = 'rgba(255,240,200,.75)'; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(s * 0.1, s * 0.1); ctx.lineTo(s * 0.3, s * 0.38); ctx.stroke();
        }
        // 내구도 점
        if (cell.maxHp > 1) {
          for (var i = 0; i < cell.maxHp; i++) {
            var px = -(cell.maxHp - 1) * 4.5 + i * 9;
            ctx.fillStyle = i < cell.hp ? '#ffe27a' : 'rgba(255,226,122,.25)';
            ctx.beginPath(); ctx.arc(px, -s - 1, 2.1, 0, TAU); ctx.fill();
          }
        }
        ctx.restore();
      }

      function drawBoard() {
        if (!state) return;
        ctx.save();
        if (state.shake > 0.001) ctx.translate((Math.random() - 0.5) * 6 * state.shake, (Math.random() - 0.5) * 6 * state.shake);

        // 선택 칸
        if (selected) {
          var sx = BX + selected.c * CELL, sy = BY + selected.r * CELL;
          ctx.strokeStyle = 'rgba(255,226,122,.95)';
          ctx.lineWidth = 2.6;
          rr(ctx, sx + 1.5, sy + 1.5, CELL - 3, CELL - 3, 10);
          ctx.stroke();
        }
        // 키보드 커서
        if (state.kb && state.cursor) {
          var kx = BX + state.cursor.c * CELL, ky = BY + state.cursor.r * CELL;
          var pu = 0.5 + Math.sin(T * 6) * 0.3;
          ctx.strokeStyle = 'rgba(125,243,255,' + (0.45 + 0.45 * pu) + ')';
          ctx.lineWidth = 2.6;
          rr(ctx, kx + 2, ky + 2, CELL - 4, CELL - 4, 9);
          ctx.stroke();
        }

        // 셀 그리기 (아래쪽이 위에 보이게 위→아래)
        for (var r = 0; r < ROWS; r++) {
          for (var c = 0; c < COLS; c++) {
            var cell = grid[r][c];
            if (!cell) continue;
            var cx = BX + c * CELL + CELL / 2;
            var cy = BY + r * CELL + CELL / 2 - (cell.fall || 0);
            if (cell.t === 'gem') {
              var size = CELL - 6;
              if (cell.pop > 0) size *= 1 + cell.pop * 0.28;
              ctx.drawImage(gemSprites[cell.c], cx - size / 2, cy - size / 2, size, size);
              if (cell.sp) drawSpecial(cx, cy, cell.sp, T);
            } else if (cell.t === 'rubble') {
              var rs = CELL - 5;
              if (cell.pop > 0) rs *= 1 + cell.pop * 0.14;
              drawRubble(cx, cy, rs, cell);
            } else if (cell.t === 'princess') {
              // 공주 그리기 — 셀 바닥을 딛고 서 있다
              if (state.status === 'escape') {
                // 출구로 떨어지는 연출
                var ek = clamp(state.escapeT / 0.85, 0, 1);
                var fell = ek * ek * (CELL * 1.35);
                var ex = BX + state.escapeCol * CELL + CELL / 2;
                drawPrincessAt(ex, BY + r * CELL + CELL - 3 + fell, 0.5, 'cheer', 0, T);
              } else {
                var bob = Math.sin(T * 2.6) * 1.2;
                drawPrincessAt(cx, BY + r * CELL + CELL - 3 + bob, 0.5, princessMood(), dangerLevel(), T);
              }
            }
          }
        }

        // 마지막으로 터진 칸 반짝임 (선택 강조)
        if (selected) {
          var s2x = BX + selected.c * CELL, s2y = BY + selected.r * CELL;
          ctx.strokeStyle = 'rgba(255,226,122,.95)';
          ctx.lineWidth = 2.6;
          rr(ctx, s2x + 1.5, s2y + 1.5, CELL - 3, CELL - 3, 10);
          ctx.stroke();
        }

        // 파티클
        for (var i = 0; i < fx.length; i++) {
          var f = fx[i];
          var a = clamp(f.life / f.max, 0, 1);
          if (f.kind === 'ring') {
            ctx.save();
            ctx.globalAlpha = a * 0.8;
            ctx.strokeStyle = f.color;
            ctx.lineWidth = 2.6 * a + 0.6;
            ctx.beginPath(); ctx.arc(f.x, f.y, f.r + (1 - a) * CELL * 0.75, 0, TAU); ctx.stroke();
            ctx.restore();
          } else if (f.kind === 'star') {
            ctx.save(); ctx.globalAlpha = a;
            drawStar(f.x, f.y, f.r * 1.8, f.color);
            ctx.restore();
          } else {
            ctx.save();
            ctx.globalAlpha = a;
            ctx.fillStyle = f.color;
            ctx.beginPath(); ctx.arc(f.x, f.y, f.r * a + 0.6, 0, TAU); ctx.fill();
            ctx.restore();
          }
        }
        ctx.restore();
      }

      function drawStar(x, y, r, color) {
        ctx.save();
        ctx.fillStyle = color;
        ctx.beginPath();
        for (var i = 0; i < 8; i++) {
          var a = -Math.PI / 2 + i * Math.PI / 4;
          var rad = i % 2 === 0 ? r : r * 0.42;
          var px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }

      function drawFooter() {
        if (!state) return;
        ctx.save();
        font(ctx, 12.5, 900);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffe27a';
        ctx.fillText(state.stage + '단계 · ' + state.def.name, W / 2, 622);
        font(ctx, 10.5, 700);
        ctx.fillStyle = '#c9b8d6';
        ctx.fillText(state.def.hint, W / 2, 641);
        font(ctx, 9.8, 800);
        ctx.fillStyle = '#9a8bb0';
        ctx.fillText('보석을 맞추면 옆의 돌무더기가 부서지고 칸이 아래로 내려가요', W / 2, 659);
        ctx.fillText('위에서 불길이 내려와요 — 공주가 내려갈수록 거리가 벌어져요', W / 2, 675);
        ctx.restore();
      }

      /* ── 공주 그리기 (오리지널 아트 유지, 위치·크기만 인자화) ── */
      function drawTiara(x, y, t, mood) {
        ctx.save();
        ctx.translate(x, y);
        var g = ctx.createLinearGradient(0, -14, 0, 3);
        g.addColorStop(0, '#fff8cc');
        g.addColorStop(0.45, '#ffc83d');
        g.addColorStop(1, '#bf7f08');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(-11, 2);
        ctx.lineTo(-10.5, -4.5);
        ctx.quadraticCurveTo(-8, -2.2, -6.2, -4.2);
        ctx.lineTo(-3.4, -10.5);
        ctx.quadraticCurveTo(-1.4, -6.8, 0, -13.5);
        ctx.quadraticCurveTo(1.4, -6.8, 3.4, -10.5);
        ctx.lineTo(6.2, -4.2);
        ctx.quadraticCurveTo(8, -2.2, 10.5, -4.5);
        ctx.lineTo(11, 2);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(120,70,0,.55)';
        ctx.lineWidth = 1;
        ctx.stroke();
        // 티아라 밴드
        ctx.fillStyle = '#ffe98a';
        rr(ctx, -11.5, -2.6, 23, 4.8, 2.4);
        ctx.fill();
        ctx.strokeStyle = 'rgba(120,70,0,.4)';
        ctx.beginPath();
        ctx.moveTo(-10.5, 2.1); ctx.lineTo(10.5, 2.1);
        ctx.stroke();
        // 보석: 가운데 분홍 다이아, 양쪽 하늘색, 꼭대기 진주
        ctx.fillStyle = '#ff5fa2';
        ctx.beginPath();
        ctx.moveTo(0, -3.6); ctx.lineTo(2.4, -0.2); ctx.lineTo(0, 2.4); ctx.lineTo(-2.4, -0.2);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#69c8ff';
        ctx.beginPath(); ctx.arc(-6.8, 0, 1.5, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(6.8, 0, 1.5, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fffbe6';
        ctx.beginPath(); ctx.arc(0, -12.8, 1.5, 0, TAU); ctx.fill();
        if (mood === 'cheer') {
          var tw = 0.6 + Math.sin(t * 8) * 0.4;
          ctx.strokeStyle = 'rgba(255,255,220,' + tw + ')';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-18, -11); ctx.lineTo(-13, -11);
          ctx.moveTo(-15.5, -13.5); ctx.lineTo(-15.5, -8.5);
          ctx.moveTo(13, -12); ctx.lineTo(18, -12);
          ctx.moveTo(15.5, -14.5); ctx.lineTo(15.5, -9.5);
          ctx.stroke();
        }
        ctx.restore();
      }

      function drawPrincessAt(x, y, sc, mood, danger, t) {
        danger = danger || 0;
        var pan = (mood === 'worry' && danger > 0.55);   // 불길이 코앞 — 다급 모드
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(sc, sc);
        ctx.translate(-x, -y);
        var bob = mood === 'cheer' ? Math.abs(Math.sin(t * 7)) * 7 : Math.sin(t * 2.4) * 1.2;
        ctx.save();
        ctx.translate(x, y - bob);
        if (mood === 'worry') ctx.translate(Math.sin(t * (pan ? 42 : 26)) * (pan ? 1.6 : 0.8), 0);

        // 그림자
        ctx.fillStyle = 'rgba(0,0,0,.32)';
        ctx.beginPath();
        ctx.ellipse(0, 1.5, 20, 5, 0, 0, TAU);
        ctx.fill();

        var sway = Math.sin(t * 2.2) * 1.6;
        var hairBack = ctx.createLinearGradient(0, -78, 0, -14);
        hairBack.addColorStop(0, '#8a4a2e');
        hairBack.addColorStop(0.5, '#6a3522');
        hairBack.addColorStop(1, '#43200f');

        // 뒤로 흐르는 긴 머리
        ctx.fillStyle = hairBack;
        ctx.beginPath();
        ctx.moveTo(-13.5, -73);
        ctx.quadraticCurveTo(-22, -56, -20 + sway, -31);
        ctx.quadraticCurveTo(-18.5 + sway, -20, -11 + sway, -14);
        ctx.lineTo(11 + sway, -14);
        ctx.quadraticCurveTo(18.5 + sway, -20, 20 + sway, -31);
        ctx.quadraticCurveTo(22, -56, 13.5, -73);
        ctx.closePath();
        ctx.fill();
        // 머리 윤기
        ctx.strokeStyle = 'rgba(255,185,130,.35)';
        ctx.lineWidth = 1.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-16, -48); ctx.quadraticCurveTo(-18.5, -34, -15 + sway, -20);
        ctx.moveTo(16, -48); ctx.quadraticCurveTo(18.5, -34, 15 + sway, -20);
        ctx.stroke();

        // 드레스 (분홍 → 보라)
        var dress = ctx.createLinearGradient(0, -51, 0, -1);
        dress.addColorStop(0, '#ffa6dc');
        dress.addColorStop(0.5, '#d977e2');
        dress.addColorStop(1, '#7b46cf');
        ctx.fillStyle = dress;
        ctx.beginPath();
        ctx.moveTo(-9.5, -50);
        ctx.lineTo(9.5, -50);
        ctx.quadraticCurveTo(13, -42, 10.5, -34);
        ctx.quadraticCurveTo(21, -22, 24.5, -4);
        ctx.quadraticCurveTo(13, 1.5, 0, -0.5);
        ctx.quadraticCurveTo(-13, 1.5, -24.5, -4);
        ctx.quadraticCurveTo(-21, -22, -10.5, -34);
        ctx.quadraticCurveTo(-13, -42, -9.5, -50);
        ctx.closePath();
        ctx.fill();
        // 스커트 주름
        ctx.strokeStyle = 'rgba(255,255,255,.28)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(-5, -32); ctx.quadraticCurveTo(-9, -18, -12, -3);
        ctx.moveTo(5, -32); ctx.quadraticCurveTo(9, -18, 12, -3);
        ctx.moveTo(0, -32); ctx.lineTo(0, -1.5);
        ctx.stroke();
        // 스커트 밑단 흰 레이스
        ctx.strokeStyle = 'rgba(255,240,250,.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-23.5, -5);
        ctx.quadraticCurveTo(-12, 0.5, 0, -1.5);
        ctx.quadraticCurveTo(12, 0.5, 23.5, -5);
        ctx.stroke();
        // 허리 금장 띠 + 리본
        ctx.fillStyle = '#ffd24d';
        rr(ctx, -11.5, -36.5, 23, 5, 2.4);
        ctx.fill();
        ctx.fillStyle = '#ff7fbf';
        ctx.beginPath();
        ctx.moveTo(0, -34); ctx.lineTo(-5, -38.5); ctx.lineTo(-5, -30); ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(0, -34); ctx.lineTo(5, -38.5); ctx.lineTo(5, -30); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffe98a';
        ctx.beginPath(); ctx.arc(0, -34, 2, 0, TAU); ctx.fill();
        // 목선 레이스
        ctx.fillStyle = '#fff0fa';
        ctx.beginPath();
        ctx.moveTo(-9.5, -50);
        ctx.quadraticCurveTo(0, -45, 9.5, -50);
        ctx.lineTo(8, -46.5);
        ctx.quadraticCurveTo(0, -42, -8, -46.5);
        ctx.closePath();
        ctx.fill();

        // 퍼프 소매
        ctx.fillStyle = '#ff9ad6';
        ctx.strokeStyle = 'rgba(255,255,255,.6)';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(-11.5, -46.5, 6, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(11.5, -46.5, 6, 0, TAU); ctx.fill(); ctx.stroke();

        // 팔
        ctx.strokeStyle = '#f9d3b4';
        ctx.lineWidth = 4.8;
        ctx.lineCap = 'round';
        if (mood === 'cheer') {
          var wave = Math.sin(t * 9) * 2.4;
          ctx.beginPath(); ctx.moveTo(-12, -45); ctx.lineTo(-20, -64 + wave); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(12, -45); ctx.lineTo(20, -64 - wave); ctx.stroke();
          ctx.fillStyle = '#f9d3b4';
          ctx.beginPath(); ctx.arc(-20.5, -66 + wave, 3.6, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.arc(20.5, -66 - wave, 3.6, 0, TAU); ctx.fill();
        } else if (mood === 'sad') {
          ctx.beginPath(); ctx.moveTo(-12, -45); ctx.lineTo(-15, -30); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(12, -45); ctx.lineTo(15, -30); ctx.stroke();
          ctx.fillStyle = '#f9d3b4';
          ctx.beginPath(); ctx.arc(-15.5, -28.5, 3.3, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.arc(15.5, -28.5, 3.3, 0, TAU); ctx.fill();
        } else if (pan) {
          // 다급하게 양손을 흔들며 살려 달라고 외치는 모습
          var waveP = Math.sin(t * 15) * 4.4;
          ctx.beginPath(); ctx.moveTo(-12, -45); ctx.lineTo(-21, -63 + waveP); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(12, -45); ctx.lineTo(21, -63 - waveP); ctx.stroke();
          ctx.fillStyle = '#f9d3b4';
          ctx.beginPath(); ctx.arc(-21.5, -65 + waveP, 3.6, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.arc(21.5, -65 - waveP, 3.6, 0, TAU); ctx.fill();
          // 손 흔들림 선
          ctx.strokeStyle = 'rgba(255,230,200,.65)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(-21.5, -65 + waveP, 6.2, Math.PI * 0.9, Math.PI * 1.5);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(21.5, -65 - waveP, 6.2, Math.PI * 1.5, Math.PI * 2.1);
          ctx.stroke();
        } else {
          // 겁먹고 두 손을 가슴 앞에 모은 모습
          var jit = Math.sin(t * 20) * 0.6;
          ctx.beginPath(); ctx.moveTo(-12, -45); ctx.lineTo(-3.5, -37 + jit); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(12, -45); ctx.lineTo(3.5, -37 - jit); ctx.stroke();
          ctx.fillStyle = '#f9d3b4';
          ctx.beginPath(); ctx.arc(-2.6, -36, 3.2, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.arc(2.6, -36, 3.2, 0, TAU); ctx.fill();
        }

        // 머리
        var hy = -63;
        ctx.fillStyle = '#f9d3b4';
        ctx.beginPath(); ctx.arc(0, hy, 13, 0, TAU); ctx.fill();
        // 볼
        ctx.fillStyle = 'rgba(255,130,150,.38)';
        ctx.beginPath(); ctx.arc(-7.4, hy + 4.2, 3.2, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(7.4, hy + 4.2, 3.2, 0, TAU); ctx.fill();
        // 앞머리 (가르마 스타일) + 옆 머리카락
        var hairFront = ctx.createLinearGradient(0, hy - 15, 0, hy + 16);
        hairFront.addColorStop(0, '#8a4a2e');
        hairFront.addColorStop(1, '#5b2c1a');
        ctx.fillStyle = hairFront;
        ctx.beginPath();
        ctx.arc(0, hy - 1.5, 13.7, Math.PI * 1.0, Math.PI * 2.0);
        ctx.quadraticCurveTo(9.5, hy - 5.5, 5.5, hy - 2);
        ctx.quadraticCurveTo(3.5, hy - 6.5, -0.5, hy - 3.6);
        ctx.quadraticCurveTo(-4.5, hy - 6.5, -8, hy - 2.4);
        ctx.quadraticCurveTo(-12, hy - 5, -13.7, hy - 1);
        ctx.closePath();
        ctx.fill();
        // 양옆으로 흘러내리는 앞머리 가닥
        ctx.beginPath();
        ctx.moveTo(-13.4, hy - 3);
        ctx.quadraticCurveTo(-16.5, hy + 8, -12.5, hy + 19);
        ctx.quadraticCurveTo(-10, hy + 8, -10, hy - 1);
        ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(13.4, hy - 3);
        ctx.quadraticCurveTo(16.5, hy + 8, 12.5, hy + 19);
        ctx.quadraticCurveTo(10, hy + 8, 10, hy - 1);
        ctx.closePath(); ctx.fill();
        // 앞머리 윤기
        ctx.strokeStyle = 'rgba(255,190,140,.42)';
        ctx.lineWidth = 1.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-8, hy - 9.5);
        ctx.quadraticCurveTo(-3, hy - 12.5, 2, hy - 11.5);
        ctx.stroke();
        // 작은 귀고리
        ctx.fillStyle = '#ffd24d';
        ctx.beginPath(); ctx.arc(-12.8, hy + 6, 1.5, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(12.8, hy + 6, 1.5, 0, TAU); ctx.fill();

        // 눈썹
        ctx.strokeStyle = '#5a2f1c';
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        if (mood === 'worry') {
          // 겁먹은 눈썹 (안쪽이 올라감)
          ctx.beginPath(); ctx.moveTo(-8, hy - 4.4); ctx.lineTo(-3.2, hy - 6.6); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(8, hy - 4.4); ctx.lineTo(3.2, hy - 6.6); ctx.stroke();
        } else if (mood === 'cheer') {
          // 환한 웃음 눈썹 (둥글게 활처럼)
          ctx.beginPath(); ctx.moveTo(-8.2, hy - 5.8); ctx.quadraticCurveTo(-5.6, hy - 8, -3, hy - 6.4); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(8.2, hy - 5.8); ctx.quadraticCurveTo(5.6, hy - 8, 3, hy - 6.4); ctx.stroke();
        } else {
          ctx.beginPath(); ctx.moveTo(-8, hy - 5); ctx.lineTo(-3.4, hy - 6.4); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(8, hy - 5); ctx.lineTo(3.4, hy - 6.4); ctx.stroke();
        }

        // 눈
        if (mood === 'cheer') {
          // 웃는 눈 (∩ ∩)
          ctx.strokeStyle = '#2a1220';
          ctx.lineWidth = 1.9;
          ctx.beginPath(); ctx.arc(-5.4, hy + 0.4, 3.1, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
          ctx.beginPath(); ctx.arc(5.4, hy + 0.4, 3.1, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
        } else if (mood === 'sad') {
          // 시무룩한 감은 눈 + 눈물
          ctx.strokeStyle = '#2a1220';
          ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.arc(-5.4, hy + 1.2, 3, Math.PI * 0.12, Math.PI * 0.88); ctx.stroke();
          ctx.beginPath(); ctx.arc(5.4, hy + 1.2, 3, Math.PI * 0.12, Math.PI * 0.88); ctx.stroke();
          ctx.fillStyle = 'rgba(150,220,255,.85)';
          ctx.beginPath(); ctx.arc(8.2, hy + 5.5 + Math.sin(t * 4) * 0.6, 1.8, 0, TAU); ctx.fill();
        } else {
          // 동그랗게 놀란 큰 눈
          var blink = Math.sin(t * 1.7) > 0.97;
          if (blink) {
            ctx.strokeStyle = '#2a1220';
            ctx.lineWidth = 1.7;
            ctx.beginPath(); ctx.moveTo(-8, hy - 0.5); ctx.lineTo(-3, hy - 0.5); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(3, hy - 0.5); ctx.lineTo(8, hy - 0.5); ctx.stroke();
          } else {
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.ellipse(-5.4, hy - 0.6, 3.5, 3.9, 0, 0, TAU); ctx.fill();
            ctx.beginPath(); ctx.ellipse(5.4, hy - 0.6, 3.5, 3.9, 0, 0, TAU); ctx.fill();
            ctx.fillStyle = '#7b3fa8';
            ctx.beginPath(); ctx.arc(-5.4, hy - 0.2, 2.3, 0, TAU); ctx.fill();
            ctx.beginPath(); ctx.arc(5.4, hy - 0.2, 2.3, 0, TAU); ctx.fill();
            ctx.fillStyle = '#2a1220';
            ctx.beginPath(); ctx.arc(-5.4, hy - 0.2, 1.35, 0, TAU); ctx.fill();
            ctx.beginPath(); ctx.arc(5.4, hy - 0.2, 1.35, 0, TAU); ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,.95)';
            ctx.beginPath(); ctx.arc(-6.2, hy - 1.2, 0.85, 0, TAU); ctx.fill();
            ctx.beginPath(); ctx.arc(4.6, hy - 1.2, 0.85, 0, TAU); ctx.fill();
          }
        }

        // 입
        if (mood === 'cheer') {
          ctx.fillStyle = '#a32848';
          ctx.beginPath();
          ctx.arc(0, hy + 5.2, 4.2, 0.12 * Math.PI, 0.88 * Math.PI);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ff8fa8';
          ctx.beginPath();
          ctx.ellipse(0, hy + 7.4, 2.4, 1.5, 0, 0, TAU);
          ctx.fill();
        } else if (mood === 'sad') {
          ctx.strokeStyle = '#8a4a4a';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, hy + 12, 4, 1.15 * Math.PI, 1.85 * Math.PI);
          ctx.stroke();
        } else {
          // 겁먹고 작게 벌린 입
          ctx.fillStyle = '#8a3040';
          ctx.beginPath();
          ctx.ellipse(0, hy + 7.4, 2.2, 2.9, 0, 0, TAU);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,.35)';
          ctx.beginPath();
          ctx.ellipse(0, hy + 6.3, 1.2, 0.8, 0, 0, TAU);
          ctx.fill();
        }

        // 식은땀 — 위기가 다가올수록
        if (mood === 'worry' && danger > 0.26) {
          var sa = clamp((danger - 0.26) / 0.3, 0, 1);
          for (var si = 0; si < 3; si++) {
            var ph = (T * 1.35 + si * 0.33) % 1;
            var side = si === 1 ? 1 : -1;
            var dx0 = side * (14 + si * 1.5) + ph * side * 5;
            var dy0 = -70 + ph * 26;
            var al = (1 - ph) * sa;
            ctx.fillStyle = 'rgba(150,225,255,' + (0.9 * al) + ')';
            ctx.beginPath();
            ctx.ellipse(dx0, dy0, 1.9, 2.9, side * 0.5, 0, TAU);
            ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,' + (0.8 * al) + ')';
            ctx.beginPath();
            ctx.ellipse(dx0 - 0.5 * side, dy0 - 0.9, 0.7, 1.0, 0, 0, TAU);
            ctx.fill();
          }
        }

        // 티아라 + 반짝이
        drawTiara(0, hy - 12.6, t, mood);
        ctx.restore();
        ctx.restore();
      }


      function princessMood() {
        if (!state) return 'worry';
        if (state.status === 'clear' || state.status === 'escape') return 'cheer';
        if (state.status === 'fail' || state.status === 'caught') return 'sad';
        return 'worry';
      }

      /* ── 파티클 갱신 ──────────────────────────── */
      function updateParticles(dt) {
        var i;
        for (i = fx.length - 1; i >= 0; i--) {
          var f = fx[i];
          f.life -= dt;
          if (f.life <= 0) { fx.splice(i, 1); continue; }
          if (f.kind !== 'ring') {
            f.x += f.vx * dt;
            f.y += f.vy * dt;
            f.vy += 620 * dt;
            f.vx *= 0.985;
          }
        }
        for (var r = 0; r < ROWS; r++) {
          for (var c = 0; c < COLS; c++) {
            var cell = grid && grid[r][c];
            if (!cell) continue;
            if (cell.fall > 0) cell.fall = Math.max(0, cell.fall - 1400 * dt);
            if (cell.pop > 0) cell.pop = Math.max(0, cell.pop - 4.2 * dt);
          }
        }
      }

      /* ── 프레임 ──────────────────────────────── */
      function draw() {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
        var bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0d0917');
        bg.addColorStop(1, '#080510');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        drawHeader();
        drawShaft();
        drawBoard();
        drawChaser();
        drawBubble();
        drawFooter();

        // 탈출 성공 반짝임
        if (state && state.status === 'clear') {
          for (var i = 0; i < 8; i++) {
            var ph = T * 2.2 + i * 0.9;
            var sx = W / 2 + Math.cos(ph) * (70 + (i % 3) * 22);
            var sy = EXIT_Y + 44 + Math.sin(ph * 1.3) * 24;
            drawStar(sx, sy, 3 + (i % 3) * 1.4, 'rgba(255,240,160,' + (0.5 + 0.4 * Math.sin(ph * 3)) + ')');
          }
        }
      }

      function frame(ts) {
        if (destroyed) return;
        if (!lastTs) lastTs = ts;
        var dt = Math.min(0.05, (ts - lastTs) / 1000 || 0);
        lastTs = ts;
        T += dt;

        if (timers.length) {
          var snapshotTimers = timers.slice();
          timers = [];
          for (var i = 0; i < snapshotTimers.length; i++) {
            var tm = snapshotTimers[i];
            tm.t -= dt;
            if (tm.t <= 0) tm.fn();
            else timers.push(tm);
          }
        }

        if (state) {
          state.progressShown = lerp(state.progressShown, state.progress, Math.min(1, dt * 4.5));
          state.shake = Math.max(0, state.shake - dt * 2.6);
          if (state.status === 'playing') {
            advanceChase(dt);              // 불길 하강 · 줄 삼키기 · 공주 잡힘 판정
          }
          if (state.status === 'playing') {
            updateChaseFx(dt);             // 말풍선 · 심박 경고음 · 추격 HUD
          }
          if (state.status === 'caught') {
            state.caughtT += dt;
            var sk = clamp(state.caughtT / 0.35, 0, 1);
            state.chaseY = lerp(state.caughtFrom, EXIT_Y + 26, sk * sk);
            if (state.caughtT >= 0.95) {
              state.status = 'fail';
              state.bubble = null;
              SND.play('gameover');
              showOverlay('fail', false);
            }
          }
          if (state.status === 'escape') {
            state.escapeT += dt;
            if (state.escapeT > 0.95) {
              state.status = 'clear';
              clearStage();
            }
          }
          if (state.bubble) {
            state.bubble.t += dt;
            if (state.bubble.t > state.bubble.dur) state.bubble = null;
          }
          if (bannerDur > 0) {
            bannerT += dt;
            if (bannerT > bannerDur) hideBanner();
          }
          updateParticles(dt);
        }

        draw();
        rafId = window.requestAnimationFrame(frame);
      }

      /* ── 입력 ────────────────────────────────── */
      function pointFromEvent(ev) {
        var rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return null;
        return {
          x: (ev.clientX - rect.left) / rect.width * W,
          y: (ev.clientY - rect.top) / rect.height * H
        };
      }
      function cellFromPoint(p) {
        if (!p) return null;
        var c = Math.floor((p.x - BX) / CELL);
        var r = Math.floor((p.y - BY) / CELL);
        if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return null;
        return { r: r, c: c };
      }

      listen(canvas, 'pointerdown', function (ev) {
        if (!state || state.status !== 'playing' || busy) return;
        var p = pointFromEvent(ev);
        var cell = cellFromPoint(p);
        if (!cell) return;
        if (ev.cancelable) ev.preventDefault();
        state.kb = false;
        state.cursor.r = cell.r; state.cursor.c = cell.c;
        dragStart = { r: cell.r, c: cell.c, x: p.x, y: p.y };
        dragged = false;
        try { canvas.setPointerCapture(ev.pointerId); } catch (e) {}
      }, { passive: false });

      listen(canvas, 'pointermove', function (ev) {
        if (!dragStart || dragged) return;
        var p = pointFromEvent(ev);
        if (!p) return;
        var dx = p.x - dragStart.x, dy = p.y - dragStart.y;
        if (Math.sqrt(dx * dx + dy * dy) < CELL * 0.42) return;
        var tr = dragStart.r, tc = dragStart.c;
        if (Math.abs(dx) > Math.abs(dy)) tc += dx > 0 ? 1 : -1;
        else tr += dy > 0 ? 1 : -1;
        dragged = true;
        var from = dragStart;
        dragStart = null;
        selected = null;
        trySwap(from.r, from.c, tr, tc);
      }, { passive: true });

      listen(window, 'pointerup', function (ev) {
        if (!dragStart) { dragged = false; return; }
        var from = dragStart;
        dragStart = null;
        if (dragged) { dragged = false; return; }
        var p = pointFromEvent(ev);
        var cell = cellFromPoint(p) || { r: from.r, c: from.c };
        if (!state || state.status !== 'playing' || busy) return;
        state.cursor.r = cell.r; state.cursor.c = cell.c;
        if (selected && Math.abs(selected.r - cell.r) + Math.abs(selected.c - cell.c) === 1) {
          var s = selected;
          selected = null;
          trySwap(s.r, s.c, cell.r, cell.c);
        } else if (selected && selected.r === cell.r && selected.c === cell.c) {
          selected = null;
        } else {
          selected = { r: cell.r, c: cell.c };
        }
      }, { passive: true });

      listen(window, 'pointercancel', function () {
        dragStart = null; dragged = false;
      }, { passive: true });

      /* ── PC 키보드: 방향키 커서 이동 · Space/Enter 스왑 ─────── */
      function cursorMove(dr, dc) {
        if (!state || state.status !== 'playing') return false;
        state.kb = true;
        var nr = clamp(state.cursor.r + dr, 0, ROWS - 1);
        var nc = clamp(state.cursor.c + dc, 0, COLS - 1);
        if (nr === state.cursor.r && nc === state.cursor.c) return false;
        state.cursor.r = nr; state.cursor.c = nc;
        return true;
      }
      function cursorAction() {
        if (!state || busy || state.status !== 'playing') return false;
        state.kb = true;
        var cur = state.cursor;
        if (selected) {
          if (selected.r === cur.r && selected.c === cur.c) { selected = null; return true; }
          if (Math.abs(selected.r - cur.r) + Math.abs(selected.c - cur.c) === 1) {
            var s = selected;
            selected = null;
            return trySwap(s.r, s.c, cur.r, cur.c);
          }
        }
        selected = { r: cur.r, c: cur.c };
        return true;
      }
      listen(window, 'keydown', function (ev) {
        if (!state || state.status !== 'playing') return;
        if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
        var k = ev.key;
        if (k === 'ArrowLeft' || k === 'a' || k === 'A') { ev.preventDefault(); cursorMove(0, -1); }
        else if (k === 'ArrowRight' || k === 'd' || k === 'D') { ev.preventDefault(); cursorMove(0, 1); }
        else if (k === 'ArrowUp' || k === 'w' || k === 'W') { ev.preventDefault(); cursorMove(-1, 0); }
        else if (k === 'ArrowDown' || k === 's' || k === 'S') { ev.preventDefault(); cursorMove(1, 0); }
        else if (k === ' ' || k === 'Spacebar' || k === 'Enter') { ev.preventDefault(); cursorAction(); }
        else if (k === 'Escape') { selected = null; }
      }, { passive: false });

      // Esc: 보석 선택 중에는 선택 해제, 없으면 공통 일시정지(app.js)
      if (Arcade.setEscGuard) Arcade.setEscGuard(function () { return !!selected; });

      /* ── 캔버스 크기 ─────────────────────────── */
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

      /* ── 시작 ────────────────────────────────── */
      startStage(1);
      resize();
      rafId = window.requestAnimationFrame(function (ts) { lastTs = ts; frame(ts); });

      // __RS_TEST_HOOK__
      return {
        destroy: function () {
          destroyed = true;
          if (Arcade.setEscGuard) Arcade.setEscGuard(null);
          if (rafId) window.cancelAnimationFrame(rafId);
          timers = [];
          try { if (ac) ac.abort(); } catch (e) {}
        }
      };
    }
  });
})();
