/* 동구 아케이드 — 게임 1: 타워 디펜스 (HTML5 Canvas) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;

  var W = 480, H = 672, CELL = 48, COLS = 10, ROWS = 14;
  var TAU = Math.PI * 2;
  var BEST_KEY = 'best_td';

  /* ── 경로 (10 × 14 격자) ───────────────────────── */
  var PATH_CELLS = (function () {
    var cells = [];
    var add = function (c, r) { cells.push([c, r]); };
    var i;
    for (i = 0; i <= 8; i++) add(i, 1);        // 왼쪽 → 오른쪽 (1행)
    for (i = 2; i <= 3; i++) add(8, i);        // 아래로
    for (i = 7; i >= 1; i--) add(i, 3);        // 왼쪽으로
    for (i = 4; i <= 6; i++) add(1, i);        // 아래로
    for (i = 2; i <= 8; i++) add(i, 6);        // 오른쪽으로
    for (i = 7; i <= 8; i++) add(8, i);        // 아래로
    for (i = 7; i >= 1; i--) add(i, 8);        // 왼쪽으로
    for (i = 9; i <= 11; i++) add(1, i);       // 아래로
    for (i = 2; i <= 7; i++) add(i, 11);       // 오른쪽으로
    for (i = 12; i <= 13; i++) add(7, i);      // 아래 출구로
    return cells;
  })();

  var PATH_SET = (function () {
    var s = {};
    for (var i = 0; i < PATH_CELLS.length; i++) s[PATH_CELLS[i][1] * COLS + PATH_CELLS[i][0]] = true;
    return s;
  })();

  var PATH = (function () {
    var pts = [{ x: -30, y: 72 }];
    for (var i = 0; i < PATH_CELLS.length; i++) {
      pts.push({ x: PATH_CELLS[i][0] * CELL + CELL / 2, y: PATH_CELLS[i][1] * CELL + CELL / 2 });
    }
    pts.push({ x: 360, y: H + 30 });
    var segs = [], total = 0;
    for (var k = 0; k < pts.length - 1; k++) {
      var a = pts[k], b = pts[k + 1];
      var len = Math.hypot(b.x - a.x, b.y - a.y);
      segs.push({ a: a, b: b, len: len, start: total });
      total += len;
    }
    return { pts: pts, segs: segs, total: total };
  })();

  function pointAt(d) {
    var segs = PATH.segs;
    if (d <= 0) {
      var s0 = segs[0];
      return { x: s0.a.x, y: s0.a.y, angle: Math.atan2(s0.b.y - s0.a.y, s0.b.x - s0.a.x) };
    }
    for (var i = 0; i < segs.length; i++) {
      var s = segs[i];
      if (d <= s.start + s.len) {
        var t = (d - s.start) / s.len;
        return {
          x: s.a.x + (s.b.x - s.a.x) * t,
          y: s.a.y + (s.b.y - s.a.y) * t,
          angle: Math.atan2(s.b.y - s.a.y, s.b.x - s.a.x)
        };
      }
    }
    var last = segs[segs.length - 1];
    return { x: last.b.x, y: last.b.y, angle: Math.atan2(last.b.y - last.a.y, last.b.x - last.a.x) };
  }

  /* ── 타워 · 적 정의 ────────────────────────────── */
  var TOWER_DEFS = {
    arrow: {
      name: '화살탑', icon: '🏹', color: '#22c55e', cost: 50, upgradeCosts: [45, 85],
      levels: [
        { damage: 12, range: 118, cd: 0.55 },
        { damage: 20, range: 130, cd: 0.47 },
        { damage: 32, range: 142, cd: 0.40 }
      ]
    },
    cannon: {
      name: '대포', icon: '💣', color: '#f97316', cost: 90, upgradeCosts: [80, 140],
      levels: [
        { damage: 26, range: 125, cd: 1.35, splash: 48 },
        { damage: 42, range: 135, cd: 1.20, splash: 56 },
        { damage: 64, range: 145, cd: 1.05, splash: 64 }
      ]
    },
    frost: {
      name: '얼음탑', icon: '❄️', color: '#0ea5e9', cost: 70, upgradeCosts: [60, 110],
      levels: [
        { damage: 5, range: 100, cd: 0.75, slow: 0.55, slowDur: 1.1 },
        { damage: 8, range: 112, cd: 0.70, slow: 0.45, slowDur: 1.3 },
        { damage: 12, range: 125, cd: 0.65, slow: 0.35, slowDur: 1.5 }
      ]
    }
  };
  var TOWER_ORDER = ['arrow', 'cannon', 'frost'];

  var ENEMY_TYPES = {
    slime: { name: '슬라임', hp: 38, speed: 60, gold: 6, r: 14, color: '#86efac', dark: '#15803d', leak: 1 },
    bat: { name: '박쥐', hp: 26, speed: 100, gold: 6, r: 12, color: '#c4b5fd', dark: '#6d28d9', leak: 1 },
    golem: { name: '골렘', hp: 115, speed: 40, gold: 14, r: 18, color: '#fca5a5', dark: '#b91c1c', leak: 2 },
    boss: { name: '보스', hp: 480, speed: 34, gold: 70, r: 25, color: '#fcd34d', dark: '#92400e', leak: 5 }
  };

  function buildWave(n) {
    var ev = [];
    var push = function (t, type) { ev.push({ t: t, type: type }); };
    var i;
    if (n % 5 === 0) {
      push(0.4, 'boss');
      if (n >= 15) push(1.4, 'boss');
      var slimes = 4 + n;
      for (i = 0; i < slimes; i++) push(2.5 + i * 0.65, 'slime');
      if (n >= 10) {
        var bats = 4 + Math.floor(n * 0.6);
        for (i = 0; i < bats; i++) push(3.0 + i * 0.45, 'bat');
        var golems = 1 + Math.floor((n - 10) / 5);
        for (i = 0; i < golems; i++) push(4.5 + i * 1.3, 'golem');
      }
    } else {
      var t = 0;
      var slimeGap = Math.max(0.38, 0.9 - n * 0.025);
      var slimeCount = 5 + Math.floor(n * 1.15);
      for (i = 0; i < slimeCount; i++) { push(t, 'slime'); t += slimeGap; }
      if (n >= 2) {
        var batCount = Math.min(14, 2 + Math.floor(n * 0.8));
        for (i = 0; i < batCount; i++) push(1.2 + i * 0.42, 'bat');
      }
      if (n >= 4) {
        var golemCount = 1 + Math.floor((n - 4) * 0.45);
        for (i = 0; i < golemCount; i++) push(2.2 + i * 1.25, 'golem');
      }
      if (n >= 8) {
        var extraBats = 4 + Math.floor(n * 0.35);
        for (i = 0; i < extraBats; i++) push(5.0 + i * 0.32, 'bat');
      }
    }
    ev.sort(function (a, b) { return a.t - b.t; });
    return ev;
  }

  /* ── 캔버스 그리기 도우미 ──────────────────────── */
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

  function drawChevron(ctx, x, y, angle, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(-5, -7);
    ctx.lineTo(4, 0);
    ctx.lineTo(-5, 7);
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.restore();
  }

  function paintBackground(ctx) {
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        ctx.fillStyle = ((r + c) & 1) ? '#e7f2de' : '#edf6e5';
        ctx.fillRect(c * CELL, r * CELL, CELL, CELL);
      }
    }
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (var i = 0; i < PATH.pts.length; i++) {
      if (i === 0) ctx.moveTo(PATH.pts[i].x, PATH.pts[i].y);
      else ctx.lineTo(PATH.pts[i].x, PATH.pts[i].y);
    }
    ctx.lineWidth = CELL - 5;
    ctx.strokeStyle = '#c9a66b';
    ctx.stroke();
    ctx.lineWidth = CELL - 11;
    ctx.strokeStyle = '#f2dcae';
    ctx.stroke();
    ctx.save();
    ctx.setLineDash([8, 10]);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(166,124,60,.5)';
    ctx.stroke();
    ctx.restore();

    drawChevron(ctx, 7, 72, 0, '#16a34a');
    drawChevron(ctx, 19, 72, 0, '#16a34a');
    drawChevron(ctx, 360, H - 17, Math.PI / 2, '#dc2626');
    drawChevron(ctx, 360, H - 29, Math.PI / 2, '#dc2626');
  }

  function paintHighlight(ctx) {
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        if (PATH_SET[r * COLS + c]) continue;
        rr(ctx, c * CELL + 4, r * CELL + 4, CELL - 8, CELL - 8, 10);
        ctx.fillStyle = 'rgba(34,197,94,.10)';
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = 'rgba(22,163,74,.5)';
        ctx.stroke();
      }
    }
  }

  function makeLayer(paint) {
    var cv = document.createElement('canvas');
    cv.width = W * 2;
    cv.height = H * 2;
    var g = cv.getContext('2d');
    g.setTransform(2, 0, 0, 2, 0, 0);
    paint(g);
    return cv;
  }

  function drawRangeCircle(ctx, x, y, radius, color) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fillStyle = 'rgba(255,255,255,.20)';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.stroke();
    ctx.restore();
  }

  function drawTowerShape(ctx, t) {
    var def = TOWER_DEFS[t.type];
    var x = t.x, y = t.y;

    ctx.fillStyle = 'rgba(30,41,59,.18)';
    ctx.beginPath();
    ctx.ellipse(x, y + 15, 18, 7, 0, 0, TAU);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(x, y, 17, 0, TAU);
    ctx.fillStyle = '#2f3b52';
    ctx.fill();
    if (t.level >= 3) {
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#fbbf24';
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(x, y, 13, 0, TAU);
    ctx.fillStyle = def.color;
    ctx.fill();

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t.angle);
    if (t.type === 'arrow') {
      ctx.fillStyle = '#14532d';
      rr(ctx, -2, -3, 22, 6, 3);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(20, 0);
      ctx.lineTo(12, -6);
      ctx.lineTo(12, 6);
      ctx.closePath();
      ctx.fillStyle = '#fde68a';
      ctx.fill();
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, TAU);
      ctx.fillStyle = '#22c55e';
      ctx.fill();
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (t.type === 'cannon') {
      ctx.fillStyle = '#7c2d12';
      rr(ctx, -2, -5.5, 24, 11, 5);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(22, 0, 6, 0, TAU);
      ctx.fillStyle = '#431407';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, 8.5, 0, TAU);
      ctx.fillStyle = '#f97316';
      ctx.fill();
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      for (var i = 0; i < 3; i++) {
        var a = i * Math.PI / 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 15, Math.sin(a) * 15);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, TAU);
      ctx.fillStyle = '#38bdf8';
      ctx.fill();
      ctx.strokeStyle = '#075985';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();

    // 레벨 표시 (노란 점)
    for (var k = 0; k < t.level; k++) {
      var px = x + (k - (t.level - 1) / 2) * 7.5;
      ctx.beginPath();
      ctx.arc(px, y + 20, 2.4, 0, TAU);
      ctx.fillStyle = '#fbbf24';
      ctx.fill();
      ctx.strokeStyle = 'rgba(120,53,15,.85)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  function drawEnemy(ctx, e, simTime) {
    var def = ENEMY_TYPES[e.type];
    var r = e.r;
    var x = e.x;
    var y = e.y + Math.sin(simTime * 7 + e.id * 1.7) * (r * 0.05);

    ctx.fillStyle = 'rgba(30,41,59,.16)';
    ctx.beginPath();
    ctx.ellipse(e.x, e.y + r * 0.82, r * 0.85, r * 0.32, 0, 0, TAU);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : def.color;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = def.dark;
    ctx.stroke();

    if (e.type === 'boss') {
      ctx.beginPath();
      ctx.moveTo(x - r * 0.55, y - r * 0.82);
      ctx.lineTo(x - r * 0.62, y - r * 1.28);
      ctx.lineTo(x - r * 0.25, y - r * 1.02);
      ctx.lineTo(x, y - r * 1.38);
      ctx.lineTo(x + r * 0.25, y - r * 1.02);
      ctx.lineTo(x + r * 0.62, y - r * 1.28);
      ctx.lineTo(x + r * 0.55, y - r * 0.82);
      ctx.closePath();
      ctx.fillStyle = '#fbbf24';
      ctx.fill();
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    var ex = r * 0.34, ey = y - r * 0.08, er = Math.max(2.4, r * 0.22);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x - ex, ey, er, 0, TAU);
    ctx.arc(x + ex, ey, er, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#1e293b';
    var pr = Math.max(1.2, er * 0.52);
    ctx.beginPath();
    ctx.arc(x - ex + r * 0.06, ey + r * 0.02, pr, 0, TAU);
    ctx.arc(x + ex + r * 0.06, ey + r * 0.02, pr, 0, TAU);
    ctx.fill();

    if (e.type === 'golem' || e.type === 'boss') {
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - ex - er, ey - er * 1.15);
      ctx.lineTo(x - ex + er * 0.7, ey - er * 0.55);
      ctx.moveTo(x + ex + er, ey - er * 1.15);
      ctx.lineTo(x + ex - er * 0.7, ey - er * 0.55);
      ctx.stroke();
    }

    if (e.slowUntil > simTime) {
      ctx.strokeStyle = 'rgba(56,189,248,.95)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, y, r + 3.5, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(x + r * 0.7, y - r * 0.7, 2.5, 0, TAU);
      ctx.fill();
    }

    var bw = Math.max(26, r * 2.1), bh = 4.5;
    var bx = x - bw / 2, by = y - r - 10;
    ctx.fillStyle = 'rgba(15,23,42,.55)';
    rr(ctx, bx - 1.5, by - 1.5, bw + 3, bh + 3, 3);
    ctx.fill();
    var ratio = Math.max(0, Math.min(1, e.hp / e.maxHp));
    ctx.fillStyle = ratio > 0.5 ? '#4ade80' : ratio > 0.25 ? '#facc15' : '#f87171';
    if (ratio > 0) {
      rr(ctx, bx, by, Math.max(2, bw * ratio), bh, 2);
      ctx.fill();
    }
  }

  /* ── 게임 정의 ─────────────────────────────────── */
  Arcade.register({
    id: 'tower',
    title: '타워 디펜스',
    emoji: '🏰',
    theme: 'td',
    tags: ['전략', '디펜스'],
    desc: '길을 따라 몰려오는 적을 타워로 막아라! 골드로 타워를 짓고 업그레이드하며 웨이브를 버텨 보세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return '웨이브 ' + v; },
    guide:
      '<h2>게임 방법</h2>' +
      '<ul>' +
        '<li>아래에서 <strong>타워를 고른 뒤 초록색 빈 칸</strong>을 눌러 설치하세요. 길 위에는 지을 수 없어요.</li>' +
        '<li>설치한 타워를 누르면 <strong>업그레이드</strong>(최대 Lv.3)하거나 <strong>판매</strong>할 수 있어요.</li>' +
        '<li>준비가 되면 <strong>웨이브 시작</strong> 버튼으로 다음 웨이브를 부르세요. 웨이브를 막아내면 골드 보너스를 받아요.</li>' +
        '<li>적이 아래쪽 출구에 닿으면 라이프가 줄어들고, 라이프가 0이 되면 게임 오버! 최고 웨이브 기록에 도전해 보세요.</li>' +
        '<li>화살탑(50G)은 빠른 단일 공격 · 대포(90G)는 넓은 범위 피해 · 얼음탑(70G)은 주변 적을 느리게 만듭니다.</li>' +
      '</ul>' +
      '<p>PC에서는 <span class="kbd">1</span> <span class="kbd">2</span> <span class="kbd">3</span> 타워 선택 · <span class="kbd">Space</span> 웨이브 시작 · <span class="kbd">F</span> 배속 전환 · <span class="kbd">Esc</span> 선택 해제 · <span class="kbd">U</span> 업그레이드.</p>',

    mount: function (root) {
      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🏰 타워 디펜스</h1>' +
              '<p class="sub">몰려오는 적을 막아 기지를 지켜라!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">골드</span><span class="val" id="td-gold">160</span></div>' +
              '<div class="pill"><span class="lbl">라이프</span><span class="val" id="td-lives">20</span></div>' +
              '<div class="pill"><span class="lbl">웨이브</span><span class="val" id="td-wave">1</span></div>' +
              '<div class="pill"><span class="lbl">최고 웨이브</span><span class="val" id="td-best">-</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="td-root">' +
            '<div class="td-toprow">' +
              '<div class="td-status" id="td-status">웨이브 1 준비 완료</div>' +
              '<div class="td-topbtns">' +
                '<button class="btn" type="button" id="td-reset">🔄 새 게임</button>' +
                '<button class="btn" type="button" id="td-speed" aria-label="게임 속도 전환">▶ 1배속</button>' +
                '<button class="btn primary" type="button" id="td-wavebtn">웨이브 1 시작 ▶</button>' +
              '</div>' +
            '</div>' +
            '<div class="td-stage-wrap">' +
              '<canvas class="td-canvas" id="td-canvas" width="480" height="672" role="img" aria-label="타워 디펜스 게임 화면"></canvas>' +
              '<div class="td-toast" id="td-toast" role="status" aria-live="polite"></div>' +
              '<div class="result-overlay" id="td-overlay" role="dialog" aria-label="게임 결과">' +
                '<h3>게임 오버</h3>' +
                '<p id="td-overp"></p>' +
                '<div class="new-record" id="td-newrec" hidden>🏆 새 기록!</div>' +
                '<div class="ov-actions"><button class="btn primary" type="button" id="td-retry">다시 도전</button></div>' +
              '</div>' +
            '</div>' +
            '<div class="td-shop" id="td-shop" role="group" aria-label="타워 선택">' +
              '<button class="td-shop-btn" type="button" data-tower="arrow" aria-pressed="false">' +
                '<span class="ts-icon" aria-hidden="true">🏹</span><span class="ts-name">화살탑</span><span class="ts-cost">50G</span>' +
              '</button>' +
              '<button class="td-shop-btn" type="button" data-tower="cannon" aria-pressed="false">' +
                '<span class="ts-icon" aria-hidden="true">💣</span><span class="ts-name">대포</span><span class="ts-cost">90G</span>' +
              '</button>' +
              '<button class="td-shop-btn" type="button" data-tower="frost" aria-pressed="false">' +
                '<span class="ts-icon" aria-hidden="true">❄️</span><span class="ts-name">얼음탑</span><span class="ts-cost">70G</span>' +
              '</button>' +
            '</div>' +
            '<div class="td-sel" id="td-sel" hidden>' +
              '<div class="td-sel-info">' +
                '<span class="td-sel-name" id="td-selname">타워</span>' +
                '<span class="td-sel-lv" id="td-sellv">Lv.1</span>' +
                '<span class="td-sel-stats" id="td-selstats"></span>' +
              '</div>' +
              '<div class="td-sel-actions">' +
                '<button class="btn primary" type="button" id="td-upgrade">⬆ 업그레이드</button>' +
                '<button class="btn" type="button" id="td-sell">판매</button>' +
              '</div>' +
            '</div>' +
            '<p class="td-hint" id="td-hint">타워를 고른 뒤 초록색 빈 칸을 눌러 설치하세요.</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var canvas = $('td-canvas');
      var ctx = canvas.getContext('2d');
      var statusEl = $('td-status');
      var goldEl = $('td-gold');
      var livesEl = $('td-lives');
      var waveEl = $('td-wave');
      var bestEl = $('td-best');
      var speedBtn = $('td-speed');
      var resetBtn = $('td-reset');
      var waveBtn = $('td-wavebtn');
      var shopEl = $('td-shop');
      var shopBtns = Array.prototype.slice.call(root.querySelectorAll('.td-shop-btn'));
      var selPanel = $('td-sel');
      var selNameEl = $('td-selname');
      var selLvEl = $('td-sellv');
      var selStatsEl = $('td-selstats');
      var upgradeBtn = $('td-upgrade');
      var sellBtn = $('td-sell');
      var hintEl = $('td-hint');
      var toastEl = $('td-toast');
      var overlay = $('td-overlay');
      var overP = $('td-overp');
      var overNewRec = $('td-newrec');
      var retryBtn = $('td-retry');

      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = W * dpr;
      canvas.height = H * dpr;

      var bgLayer = makeLayer(paintBackground);
      var hlLayer = makeLayer(paintHighlight);

      var best0 = Number(Arcade.storage.get(BEST_KEY, 0)) || 0;

      var state = {
        gold: 160,
        lives: 20,
        wave: 1,
        best: best0,
        runNewRecord: false,
        status: 'ready',
        speed: 1,
        simTime: 0,
        enemies: [],
        towers: [],
        projectiles: [],
        effects: [],
        floats: [],
        spawnEvents: [],
        spawnIdx: 0,
        waveTime: 0,
        nextId: 1,
        buildMode: null,
        selectedTowerId: null,
        hover: null
      };

      var STEP = 1 / 60;
      var rafId = 0;
      var lastTs = 0;
      var acc = 0;
      var destroyed = false;
      var toastTimer = 0;
      var lastStatusText = '';
      var ac = new AbortController();

      function findTower(id) {
        for (var i = 0; i < state.towers.length; i++) if (state.towers[i].id === id) return state.towers[i];
        return null;
      }
      function towerAt(c, r) {
        for (var i = 0; i < state.towers.length; i++) {
          if (state.towers[i].c === c && state.towers[i].r === r) return state.towers[i];
        }
        return null;
      }

      function showToast(msg) {
        toastEl.textContent = msg;
        toastEl.classList.add('show');
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 1500);
      }

      function addEffect(type, x, y, radius, color) {
        var life = type === 'ring' ? 0.45 : type === 'boom' ? 0.32 : type === 'burst' ? 0.26 : 0.16;
        state.effects.push({ type: type, x: x, y: y, r: radius, color: color, age: 0, life: life });
      }
      function addFloat(x, y, text, color) {
        state.floats.push({ x: x, y: y, text: text, color: color, age: 0, life: 0.9 });
      }

      function updateHud() {
        goldEl.textContent = Arcade.fmtNumber(state.gold);
        livesEl.textContent = String(state.lives);
        livesEl.style.color = state.lives <= 5 ? '#dc2626' : '';
        waveEl.textContent = String(state.wave);
        bestEl.textContent = state.best ? String(state.best) : '-';

        for (var i = 0; i < shopBtns.length; i++) {
          var btn = shopBtns[i];
          var type = btn.getAttribute('data-tower');
          btn.classList.toggle('on', state.buildMode === type);
          btn.classList.toggle('poor', state.gold < TOWER_DEFS[type].cost);
          btn.setAttribute('aria-pressed', state.buildMode === type ? 'true' : 'false');
        }

        if (state.selectedTowerId) {
          var t = findTower(state.selectedTowerId);
          if (t) {
            var def = TOWER_DEFS[t.type];
            if (t.level >= def.levels.length) {
              upgradeBtn.disabled = true;
              upgradeBtn.textContent = '최고 레벨';
            } else {
              upgradeBtn.disabled = false;
              var cost = def.upgradeCosts[t.level - 1];
              upgradeBtn.textContent = '⬆ 업그레이드 ' + cost + 'G';
              upgradeBtn.classList.toggle('poor', state.gold < cost);
            }
            sellBtn.textContent = '판매 +' + Math.floor(t.invested * 0.6) + 'G';
          }
        }
      }

      function updateWaveBtn() {
        if (state.status === 'ready') {
          waveBtn.disabled = false;
          waveBtn.textContent = '웨이브 ' + state.wave + ' 시작 ▶';
        } else if (state.status === 'wave') {
          waveBtn.disabled = true;
          waveBtn.textContent = '웨이브 ' + state.wave + ' 진행 중';
        } else {
          waveBtn.disabled = true;
          waveBtn.textContent = '게임 오버';
        }
      }

      function updateSpeedBtn() {
        speedBtn.textContent = state.speed === 2 ? '⏩ 2배속' : '▶ 1배속';
        speedBtn.setAttribute('aria-pressed', state.speed === 2 ? 'true' : 'false');
        speedBtn.classList.toggle('accent', state.speed === 2);
      }

      function updateSelectedPanel() {
        var t = state.selectedTowerId ? findTower(state.selectedTowerId) : null;
        if (!t) {
          selPanel.hidden = true;
          hintEl.hidden = false;
          hintEl.textContent = state.buildMode
            ? '설치할 초록색 칸을 눌러 주세요. (타워 버튼을 다시 누르면 취소)'
            : '타워를 고른 뒤 초록색 빈 칸을 눌러 설치하세요. 설치한 타워를 누르면 업그레이드할 수 있어요.';
          return;
        }
        selPanel.hidden = false;
        hintEl.hidden = true;
        var def = TOWER_DEFS[t.type];
        var st = def.levels[t.level - 1];
        selNameEl.textContent = def.icon + ' ' + def.name;
        selLvEl.textContent = 'Lv.' + t.level;
        if (t.type === 'arrow') {
          selStatsEl.textContent = '공격 ' + st.damage + ' · 사거리 ' + st.range + ' · 연사 ' + st.cd + '초';
        } else if (t.type === 'cannon') {
          selStatsEl.textContent = '피해 ' + st.damage + ' · 폭발 ' + st.splash + ' · 사거리 ' + st.range;
        } else {
          selStatsEl.textContent = '피해 ' + st.damage + ' · 둔화 ' + Math.round((1 - st.slow) * 100) + '% · 사거리 ' + st.range;
        }
        updateHud();
      }

      function refreshStatusText() {
        var txt;
        if (state.status === 'over') {
          txt = '게임 오버';
        } else if (state.status === 'wave') {
          var remain = (state.spawnEvents.length - state.spawnIdx) + state.enemies.length;
          txt = '웨이브 ' + state.wave + ' 진행 중 · 남은 적 ' + remain + '마리';
        } else {
          txt = '웨이브 ' + state.wave + ' 준비 완료 — 타워를 설치하고 시작하세요';
        }
        if (txt !== lastStatusText) {
          lastStatusText = txt;
          statusEl.textContent = txt;
        }
      }

      function spawnEnemy(type) {
        var def = ENEMY_TYPES[type];
        var hp = Math.round(def.hp * Math.pow(1.11, state.wave - 1));
        state.enemies.push({
          id: state.nextId++,
          type: type,
          hp: hp,
          maxHp: hp,
          speed: def.speed,
          gold: Math.round(def.gold * (1 + (state.wave - 1) * 0.03)),
          leak: def.leak,
          r: def.r,
          dist: 0,
          x: -30,
          y: 72,
          angle: 0,
          slowUntil: 0,
          slowFactor: 1,
          hitFlash: 0,
          dead: false
        });
      }

      function damageEnemy(e, dmg) {
        if (e.dead) return;
        e.hp -= dmg;
        e.hitFlash = 0.08;
        if (e.hp <= 0) {
          e.dead = true;
          state.gold += e.gold;
          addFloat(e.x, e.y - e.r - 4, '+' + e.gold + 'G', '#fde047');
          addEffect('burst', e.x, e.y, e.r + 10, ENEMY_TYPES[e.type].color);
          updateHud();
        }
      }

      function fireTower(t, st, target) {
        if (t.type === 'arrow') {
          state.projectiles.push({
            type: 'arrow', x: t.x, y: t.y, target: target, speed: 460,
            damage: st.damage, angle: t.angle, dead: false
          });
        } else if (t.type === 'cannon') {
          var d = Math.hypot(target.x - t.x, target.y - t.y);
          state.projectiles.push({
            type: 'shell', sx: t.x, sy: t.y, x: t.x, y: t.y,
            tx: target.x, ty: target.y, t: 0, dur: Math.max(0.12, Math.min(0.6, d / 380)),
            damage: st.damage, splash: st.splash, arcH: 0, dead: false
          });
        } else {
          // 얼음탑: 범위 내 모든 적에게 피해 + 둔화
          for (var i = 0; i < state.enemies.length; i++) {
            var e = state.enemies[i];
            if (e.dead) continue;
            var dd = Math.hypot(e.x - t.x, e.y - t.y);
            if (dd <= st.range + e.r * 0.4) {
              if (e.slowUntil <= state.simTime || st.slow <= e.slowFactor) e.slowFactor = st.slow;
              e.slowUntil = Math.max(e.slowUntil, state.simTime + st.slowDur);
              damageEnemy(e, st.damage);
            }
          }
          addEffect('ring', t.x, t.y, st.range, 'rgba(125,211,252,.9)');
        }
      }

      function step(dt) {
        state.simTime += dt;
        if (state.status === 'wave') state.waveTime += dt;

        // 적 스폰
        if (state.status === 'wave') {
          while (state.spawnIdx < state.spawnEvents.length && state.waveTime >= state.spawnEvents[state.spawnIdx].t) {
            spawnEnemy(state.spawnEvents[state.spawnIdx].type);
            state.spawnIdx++;
          }
        }

        var i, e, t;
        // 적 이동
        for (i = 0; i < state.enemies.length; i++) {
          e = state.enemies[i];
          if (e.dead) continue;
          var spd = e.speed;
          if (e.slowUntil > state.simTime) spd *= e.slowFactor;
          e.dist += spd * dt;
          if (e.hitFlash > 0) e.hitFlash -= dt;
          var p = pointAt(e.dist);
          e.x = p.x;
          e.y = p.y;
          e.angle = p.angle;
          if (e.dist >= PATH.total) {
            e.dead = true;
            state.lives = Math.max(0, state.lives - e.leak);
            addFloat(e.x, e.y - 26, '-' + e.leak + ' 라이프', '#fca5a5');
            updateHud();
            if (state.lives <= 0) {
              gameOver();
              break;
            }
          }
        }
        if (state.status === 'over') {
          state.enemies = state.enemies.filter(function (x) { return !x.dead; });
          return;
        }

        // 타워 발사
        for (i = 0; i < state.towers.length; i++) {
          t = state.towers[i];
          var def = TOWER_DEFS[t.type];
          var st = def.levels[t.level - 1];
          if (t.cd > 0) t.cd -= dt;
          var target = null, bestDist = -1;
          for (var j = 0; j < state.enemies.length; j++) {
            var en = state.enemies[j];
            if (en.dead) continue;
            var dx = en.x - t.x, dy = en.y - t.y;
            if (dx * dx + dy * dy <= st.range * st.range && en.dist > bestDist) {
              bestDist = en.dist;
              target = en;
            }
          }
          if (target) {
            t.angle = Math.atan2(target.y - t.y, target.x - t.x);
            if (t.cd <= 0) {
              t.cd = st.cd;
              fireTower(t, st, target);
            }
          } else if (t.cd < 0) {
            t.cd = 0;
          }
        }

        // 발사체
        for (i = 0; i < state.projectiles.length; i++) {
          var pr = state.projectiles[i];
          if (pr.dead) continue;
          if (pr.type === 'arrow') {
            var tg = pr.target;
            if (!tg || tg.dead) { pr.dead = true; continue; }
            var adx = tg.x - pr.x, ady = tg.y - pr.y;
            var ad = Math.hypot(adx, ady);
            var move = pr.speed * dt;
            if (ad <= move + 4) {
              pr.x = tg.x;
              pr.y = tg.y;
              addEffect('hit', tg.x, tg.y, 10, '#fde68a');
              damageEnemy(tg, pr.damage);
              pr.dead = true;
            } else {
              pr.x += (adx / ad) * move;
              pr.y += (ady / ad) * move;
              pr.angle = Math.atan2(ady, adx);
            }
          } else {
            pr.t += dt;
            var k = Math.min(1, pr.t / pr.dur);
            pr.x = pr.sx + (pr.tx - pr.sx) * k;
            pr.y = pr.sy + (pr.ty - pr.sy) * k;
            pr.arcH = Math.sin(k * Math.PI) * 14;
            if (k >= 1) {
              pr.dead = true;
              for (var m = 0; m < state.enemies.length; m++) {
                var ee = state.enemies[m];
                if (ee.dead) continue;
                var dist = Math.hypot(ee.x - pr.tx, ee.y - pr.ty);
                if (dist <= pr.splash + ee.r * 0.5) damageEnemy(ee, pr.damage);
              }
              addEffect('boom', pr.tx, pr.ty, pr.splash, 'rgba(251,146,60,.75)');
            }
          }
        }

        // 정리
        state.enemies = state.enemies.filter(function (x) { return !x.dead; });
        state.projectiles = state.projectiles.filter(function (x) { return !x.dead; });

        for (i = 0; i < state.effects.length; i++) state.effects[i].age += dt;
        state.effects = state.effects.filter(function (f) { return f.age < f.life; });
        for (i = 0; i < state.floats.length; i++) {
          state.floats[i].age += dt;
          state.floats[i].y -= 24 * dt;
        }
        state.floats = state.floats.filter(function (f) { return f.age < f.life; });

        // 웨이브 클리어 확인
        if (state.status === 'wave' && state.spawnIdx >= state.spawnEvents.length && state.enemies.length === 0) {
          var bonus = 20 + state.wave * 4;
          state.gold += bonus;
          state.wave += 1;
          state.status = 'ready';
          updateWaveBtn();
          updateHud();
          updateSelectedPanel();
          showToast('웨이브 클리어! +' + bonus + 'G 보너스');
          addFloat(W / 2, H / 2 + 30, '웨이브 클리어 +' + bonus + 'G', '#fde047');
        }
      }

      function gameOver() {
        if (state.status === 'over') return;
        state.status = 'over';
        state.buildMode = null;
        state.selectedTowerId = null;
        state.hover = null;
        updateWaveBtn();
        updateHud();
        updateSelectedPanel();
        overP.textContent = '웨이브 ' + state.wave + '에서 쓰러졌어요 · 모은 골드 ' + Arcade.fmtNumber(state.gold) + 'G';
        overNewRec.hidden = !state.runNewRecord;
        overlay.classList.add('show');
      }

      function startWave() {
        if (state.status !== 'ready') return;
        state.spawnEvents = buildWave(state.wave);
        state.spawnIdx = 0;
        state.waveTime = 0;
        state.status = 'wave';
        if (state.wave > state.best) {
          state.best = state.wave;
          state.runNewRecord = true;
          Arcade.storage.set(BEST_KEY, state.best);
        }
        updateWaveBtn();
        updateHud();
        refreshStatusText();
      }

      function resetGame() {
        state.gold = 160;
        state.lives = 20;
        state.wave = 1;
        state.runNewRecord = false;
        state.status = 'ready';
        state.speed = 1;
        state.simTime = 0;
        state.enemies = [];
        state.towers = [];
        state.projectiles = [];
        state.effects = [];
        state.floats = [];
        state.spawnEvents = [];
        state.spawnIdx = 0;
        state.waveTime = 0;
        state.nextId = 1;
        state.buildMode = null;
        state.selectedTowerId = null;
        state.hover = null;
        acc = 0;
        lastTs = 0;
        overlay.classList.remove('show');
        updateSpeedBtn();
        updateWaveBtn();
        updateHud();
        updateSelectedPanel();
        refreshStatusText();
      }

      function toggleSpeed() {
        state.speed = state.speed === 2 ? 1 : 2;
        acc = 0;
        updateSpeedBtn();
      }

      function toggleBuildMode(type) {
        if (state.status === 'over') return;
        if (state.buildMode === type) {
          state.buildMode = null;
        } else {
          if (state.gold < TOWER_DEFS[type].cost) {
            showToast('골드가 부족해요 (' + TOWER_DEFS[type].cost + 'G 필요)');
            return;
          }
          state.buildMode = type;
          state.selectedTowerId = null;
        }
        updateHud();
        updateSelectedPanel();
      }

      function handleCell(cell) {
        if (!cell || state.status === 'over') return;
        var idx = cell.r * COLS + cell.c;
        var existing = towerAt(cell.c, cell.r);

        if (state.buildMode) {
          var def = TOWER_DEFS[state.buildMode];
          if (existing) {
            state.buildMode = null;
            state.selectedTowerId = existing.id;
            updateHud();
            updateSelectedPanel();
            return;
          }
          if (PATH_SET[idx]) {
            showToast('길 위에는 지을 수 없어요');
            return;
          }
          if (state.gold < def.cost) {
            showToast('골드가 부족해요 (' + def.cost + 'G 필요)');
            return;
          }
          state.gold -= def.cost;
          var tower = {
            id: state.nextId++,
            type: state.buildMode,
            c: cell.c,
            r: cell.r,
            x: cell.c * CELL + CELL / 2,
            y: cell.r * CELL + CELL / 2,
            level: 1,
            cd: 0,
            angle: -Math.PI / 2,
            invested: def.cost
          };
          state.towers.push(tower);
          addEffect('ring', tower.x, tower.y, CELL * 0.95, 'rgba(255,255,255,.95)');
          addFloat(tower.x, tower.y - 22, '-' + def.cost + 'G', '#fca5a5');
          if (state.gold < def.cost) state.buildMode = null;
          updateHud();
          updateSelectedPanel();
          return;
        }

        if (existing) {
          state.selectedTowerId = existing.id;
        } else {
          state.selectedTowerId = null;
        }
        updateHud();
        updateSelectedPanel();
      }

      function upgradeSelected() {
        var t = state.selectedTowerId ? findTower(state.selectedTowerId) : null;
        if (!t) return;
        var def = TOWER_DEFS[t.type];
        if (t.level >= def.levels.length) {
          showToast('이미 최고 레벨이에요');
          return;
        }
        var cost = def.upgradeCosts[t.level - 1];
        if (state.gold < cost) {
          showToast('골드가 부족해요 (' + cost + 'G 필요)');
          return;
        }
        state.gold -= cost;
        t.invested += cost;
        t.level += 1;
        addEffect('ring', t.x, t.y, CELL * 1.2, 'rgba(251,191,36,.95)');
        addFloat(t.x, t.y - 24, 'Lv.' + t.level, '#fde68a');
        updateHud();
        updateSelectedPanel();
        showToast(def.name + ' Lv.' + t.level + ' 업그레이드!');
      }

      function sellSelected() {
        var t = state.selectedTowerId ? findTower(state.selectedTowerId) : null;
        if (!t) return;
        var refund = Math.floor(t.invested * 0.6);
        state.gold += refund;
        state.towers = state.towers.filter(function (x) { return x.id !== t.id; });
        state.selectedTowerId = null;
        addFloat(t.x, t.y - 16, '+' + refund + 'G', '#fde047');
        updateHud();
        updateSelectedPanel();
        showToast('타워를 판매했어요 (+' + refund + 'G)');
      }

      function cellFromClient(clientX, clientY) {
        var rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return null;
        var x = (clientX - rect.left) * (W / rect.width);
        var y = (clientY - rect.top) * (H / rect.height);
        var c = Math.floor(x / CELL), r = Math.floor(y / CELL);
        if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return null;
        return { c: c, r: r };
      }

      /* ── 입력 이벤트 ─────────────────────────── */
      canvas.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        handleCell(cellFromClient(e.clientX, e.clientY));
      }, { signal: ac.signal });

      canvas.addEventListener('pointermove', function (e) {
        if (e.pointerType === 'touch') return;
        state.hover = cellFromClient(e.clientX, e.clientY);
      }, { signal: ac.signal });

      canvas.addEventListener('pointerleave', function () {
        state.hover = null;
      }, { signal: ac.signal });

      shopEl.addEventListener('click', function (e) {
        var btn = e.target.closest('.td-shop-btn');
        if (!btn) return;
        toggleBuildMode(btn.getAttribute('data-tower'));
        btn.blur();
      }, { signal: ac.signal });

      speedBtn.addEventListener('click', function () { toggleSpeed(); speedBtn.blur(); }, { signal: ac.signal });
      resetBtn.addEventListener('click', function () { resetGame(); resetBtn.blur(); }, { signal: ac.signal });
      waveBtn.addEventListener('click', function () { startWave(); waveBtn.blur(); }, { signal: ac.signal });
      upgradeBtn.addEventListener('click', function () { upgradeSelected(); upgradeBtn.blur(); }, { signal: ac.signal });
      sellBtn.addEventListener('click', function () { sellSelected(); sellBtn.blur(); }, { signal: ac.signal });
      retryBtn.addEventListener('click', function () { resetGame(); retryBtn.blur(); }, { signal: ac.signal });

      window.addEventListener('keydown', function (e) {
        if (destroyed) return;
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        var tag = e.target && e.target.tagName ? e.target.tagName : '';
        var onControl = tag === 'BUTTON' || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
        var key = e.key;

        if (key === '1') { toggleBuildMode('arrow'); }
        else if (key === '2') { toggleBuildMode('cannon'); }
        else if (key === '3') { toggleBuildMode('frost'); }
        else if (key === 'f' || key === 'F') { toggleSpeed(); }
        else if (key === 'u' || key === 'U') { upgradeSelected(); }
        else if (key === 'Escape') {
          state.buildMode = null;
          state.selectedTowerId = null;
          updateHud();
          updateSelectedPanel();
        } else if (key === ' ' || key === 'Enter') {
          if (onControl) return;
          e.preventDefault();
          if (state.status === 'ready') startWave();
        }
      }, { signal: ac.signal });

      /* ── 렌더링 ──────────────────────────────── */
      function draw() {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.globalAlpha = 1;
        ctx.drawImage(bgLayer, 0, 0, W, H);

        // 설치 가능 칸 하이라이트
        if (state.buildMode && state.status !== 'over') {
          ctx.drawImage(hlLayer, 0, 0, W, H);
        }

        // 선택한 타워의 사거리
        var selT = state.selectedTowerId ? findTower(state.selectedTowerId) : null;
        if (selT) {
          var selSt = TOWER_DEFS[selT.type].levels[selT.level - 1];
          drawRangeCircle(ctx, selT.x, selT.y, selSt.range, 'rgba(37,99,235,.9)');
        }

        // 마우스 호버 미리보기
        if (state.buildMode && state.status !== 'over' && state.hover) {
          var hc = state.hover;
          var hidx = hc.r * COLS + hc.c;
          var hx = hc.c * CELL, hy = hc.r * CELL;
          var hdef = TOWER_DEFS[state.buildMode];
          var valid = !PATH_SET[hidx] && !towerAt(hc.c, hc.r);
          if (valid) {
            drawRangeCircle(ctx, hx + CELL / 2, hy + CELL / 2, hdef.levels[0].range, 'rgba(22,163,74,.85)');
            ctx.fillStyle = 'rgba(34,197,94,.22)';
            rr(ctx, hx + 2, hy + 2, CELL - 4, CELL - 4, 10);
            ctx.fill();
            ctx.strokeStyle = '#16a34a';
            ctx.lineWidth = 2.5;
            ctx.stroke();
            ctx.save();
            ctx.globalAlpha = 0.55;
            drawTowerShape(ctx, { x: hx + CELL / 2, y: hy + CELL / 2, type: state.buildMode, level: 1, angle: -Math.PI / 2 });
            ctx.restore();
          } else {
            ctx.fillStyle = 'rgba(220,38,38,.18)';
            rr(ctx, hx + 2, hy + 2, CELL - 4, CELL - 4, 10);
            ctx.fill();
            ctx.strokeStyle = '#dc2626';
            ctx.lineWidth = 2.5;
            ctx.stroke();
          }
        }

        // 선택된 타워 칸 강조
        if (selT) {
          ctx.strokeStyle = '#2563eb';
          ctx.lineWidth = 3;
          rr(ctx, selT.c * CELL + 3, selT.r * CELL + 3, CELL - 6, CELL - 6, 10);
          ctx.stroke();
        }

        // 타워
        for (var i = 0; i < state.towers.length; i++) drawTowerShape(ctx, state.towers[i]);

        // 적
        for (var j = 0; j < state.enemies.length; j++) drawEnemy(ctx, state.enemies[j], state.simTime);

        // 발사체
        for (var k = 0; k < state.projectiles.length; k++) {
          var pr = state.projectiles[k];
          if (pr.type === 'arrow') {
            ctx.save();
            ctx.translate(pr.x, pr.y);
            ctx.rotate(pr.angle || 0);
            ctx.strokeStyle = '#92400e';
            ctx.lineWidth = 3;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(-11, 0);
            ctx.lineTo(7, 0);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(10, 0);
            ctx.lineTo(3, -4.5);
            ctx.lineTo(3, 4.5);
            ctx.closePath();
            ctx.fillStyle = '#fde68a';
            ctx.fill();
            ctx.strokeStyle = '#78350f';
            ctx.lineWidth = 1.2;
            ctx.stroke();
            ctx.restore();
          } else {
            var sy = pr.y - (pr.arcH || 0);
            ctx.fillStyle = 'rgba(30,41,59,.2)';
            ctx.beginPath();
            ctx.ellipse(pr.x, pr.y + 2, 5, 2.5, 0, 0, TAU);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(pr.x, sy, 5.5, 0, TAU);
            ctx.fillStyle = '#292524';
            ctx.fill();
            ctx.strokeStyle = '#fb923c';
            ctx.lineWidth = 2;
            ctx.stroke();
          }
        }

        // 효과
        for (var m = 0; m < state.effects.length; m++) {
          var f = state.effects[m];
          var fk = Math.min(1, f.age / f.life);
          var ease = 1 - Math.pow(1 - fk, 3);
          var rad = Math.max(1, f.r * ease);
          ctx.save();
          ctx.globalAlpha = 1 - fk;
          if (f.type === 'ring') {
            ctx.strokeStyle = f.color;
            ctx.lineWidth = 1 + 3 * (1 - fk);
            ctx.beginPath();
            ctx.arc(f.x, f.y, rad, 0, TAU);
            ctx.stroke();
          } else if (f.type === 'boom') {
            ctx.fillStyle = f.color;
            ctx.beginPath();
            ctx.arc(f.x, f.y, rad, 0, TAU);
            ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,.8)';
            ctx.lineWidth = 2;
            ctx.stroke();
          } else {
            ctx.fillStyle = f.color;
            ctx.beginPath();
            ctx.arc(f.x, f.y, rad, 0, TAU);
            ctx.fill();
          }
          ctx.restore();
        }

        // 떠오르는 글자
        for (var n = 0; n < state.floats.length; n++) {
          var fl = state.floats[n];
          var lk = Math.min(1, fl.age / fl.life);
          ctx.save();
          ctx.globalAlpha = 1 - lk * lk;
          ctx.font = 'bold 14px Pretendard, -apple-system, "Malgun Gothic", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.lineWidth = 3;
          ctx.strokeStyle = 'rgba(15,23,42,.8)';
          ctx.strokeText(fl.text, fl.x, fl.y);
          ctx.fillStyle = fl.color;
          ctx.fillText(fl.text, fl.x, fl.y);
          ctx.restore();
        }
      }

      function frame(ts) {
        if (destroyed) return;
        rafId = window.requestAnimationFrame(frame);
        if (!lastTs) lastTs = ts;
        var dt = (ts - lastTs) / 1000;
        lastTs = ts;
        if (dt > 0.1) dt = 0.1;
        if (dt < 0) dt = 0;

        if (state.status !== 'over') {
          acc += dt * state.speed;
          var steps = 0;
          while (acc >= STEP && steps < 14) {
            step(STEP);
            acc -= STEP;
            steps++;
            if (state.status === 'over') break;
          }
          if (steps >= 14) acc = 0;
        }
        refreshStatusText();
        draw();
      }

      // 초기화
      resetGame();
      rafId = window.requestAnimationFrame(frame);

      return {
        destroy: function () {
          destroyed = true;
          if (rafId) window.cancelAnimationFrame(rafId);
          if (toastTimer) clearTimeout(toastTimer);
          try { ac.abort(); } catch (e) {}
          state.enemies = [];
          state.projectiles = [];
        }
      };
    }
  });
})();
