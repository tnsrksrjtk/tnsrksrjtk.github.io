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
      name: '화살탑', icon: '🏹', color: '#22c55e', light: '#86efac', dark: '#166534', cost: 50, upgradeCosts: [45, 85],
      levels: [
        { damage: 12, range: 118, cd: 0.55 },
        { damage: 20, range: 130, cd: 0.47 },
        { damage: 32, range: 142, cd: 0.40 }
      ]
    },
    cannon: {
      name: '대포', icon: '💣', color: '#f97316', light: '#fdba74', dark: '#9a3412', cost: 90, upgradeCosts: [80, 140],
      levels: [
        { damage: 26, range: 125, cd: 1.35, splash: 48 },
        { damage: 42, range: 135, cd: 1.20, splash: 56 },
        { damage: 64, range: 145, cd: 1.05, splash: 64 }
      ]
    },
    frost: {
      name: '얼음탑', icon: '❄️', color: '#0ea5e9', light: '#7dd3fc', dark: '#075985', cost: 70, upgradeCosts: [60, 110],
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
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#3346a8'); bg.addColorStop(1, '#1d2a6e');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    var r, c;
    for (r = 0; r < ROWS; r++) {
      for (c = 0; c < COLS; c++) {
        var x = c * CELL, y = r * CELL;
        if (PATH_SET[r * COLS + c]) {
          // 길 타일: 가라앉은 흙길
          ctx.fillStyle = ((r + c) & 1) ? '#c9965c' : '#d2a065';
          ctx.fillRect(x, y, CELL, CELL);
          ctx.fillStyle = 'rgba(90,50,20,.22)';
          ctx.fillRect(x, y, CELL, 5);
        } else {
          // 입체 잔디 블록: 옆면(두께) + 윗면 + 하이라이트
          var side = ((r + c) & 1) ? '#2f8a4a' : '#369657';
          var top1 = ((r + c) & 1) ? '#7ed862' : '#8be873';
          var top2 = ((r + c) & 1) ? '#56b94f' : '#63c65b';
          rr(ctx, x + 3, y + 8, CELL - 6, CELL - 10, 8);
          ctx.fillStyle = side; ctx.fill();
          var g = ctx.createLinearGradient(x, y + 2, x, y + CELL - 10);
          g.addColorStop(0, '#a6f28a');
          g.addColorStop(0.3, top1);
          g.addColorStop(1, top2);
          rr(ctx, x + 3, y + 2, CELL - 6, CELL - 13, 8);
          ctx.fillStyle = g; ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,.4)';
          ctx.lineWidth = 1.4;
          rr(ctx, x + 4.5, y + 3.5, CELL - 9, CELL - 16, 7);
          ctx.stroke();
        }
      }
    }

    // 입체 흙길: 두께 → 윗면 → 중앙 점선
    function pathStroke(width, color, dy) {
      ctx.beginPath();
      for (var i = 0; i < PATH.pts.length; i++) {
        var p = PATH.pts[i];
        if (i === 0) ctx.moveTo(p.x, p.y + dy); else ctx.lineTo(p.x, p.y + dy);
      }
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
    }
    pathStroke(CELL - 1, 'rgba(60,32,10,.55)', 6);
    pathStroke(CELL - 5, '#b97f45', 0);
    pathStroke(CELL - 11, '#efc98d', 0);
    ctx.save();
    ctx.setLineDash([9, 11]);
    pathStroke(2.5, 'rgba(150,95,40,.65)', 0);
    ctx.restore();

    // 길 위 작은 돌 장식
    for (var s = 0; s < 46; s++) {
      var t = ((s + 0.5) / 46) * PATH.total;
      var pt = pointAt(t);
      var ox = ((s * 37) % 13) - 6, oy = (((s * 53) % 15) - 7) + 8;
      if (Math.abs(ox) > 14) ox = ox > 0 ? 12 : -12;
      ctx.fillStyle = 'rgba(160,110,60,.35)';
      ctx.beginPath(); ctx.ellipse(pt.x + ox, pt.y + oy, 3.2, 2, 0, 0, TAU); ctx.fill();
    }

    // 시작 아치 (왼쪽 위)
    ctx.fillStyle = '#166534';
    rr(ctx, -6, 48, 28, 48, 7); ctx.fill();
    ctx.fillStyle = '#34d399';
    rr(ctx, -4, 50, 22, 40, 6); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    rr(ctx, -1, 54, 5, 32, 2); ctx.fill();

    // 출구 성문 (아래) — 성곽 + 빛나는 관문
    var gx = 360, gy = 648;
    var side2, px;
    for (side2 = -1; side2 <= 1; side2 += 2) {
      px = gx + side2 * 31;
      ctx.fillStyle = '#6b4a2a';
      rr(ctx, px - 8, gy - 26, 16, 46, 4); ctx.fill();
      ctx.fillStyle = '#9a6b3a';
      rr(ctx, px - 8, gy - 26, 16, 13, 4); ctx.fill();
      ctx.fillStyle = '#ffd166';
      rr(ctx, px - 10, gy - 31, 20, 8, 3); ctx.fill();
    }
    ctx.fillStyle = '#7a5530';
    ctx.beginPath();
    ctx.moveTo(gx - 31, gy - 18);
    ctx.quadraticCurveTo(gx, gy - 54, gx + 31, gy - 18);
    ctx.lineTo(gx + 22, gy - 18);
    ctx.quadraticCurveTo(gx, gy - 40, gx - 22, gy - 18);
    ctx.closePath(); ctx.fill();
    var eg = ctx.createRadialGradient(gx, gy - 12, 2, gx, gy - 12, 30);
    eg.addColorStop(0, 'rgba(255,240,160,.8)');
    eg.addColorStop(1, 'rgba(255,200,60,0)');
    ctx.fillStyle = eg;
    ctx.beginPath(); ctx.arc(gx, gy - 12, 30, 0, TAU); ctx.fill();

    // 네온 테두리 (입체 프레임)
    ctx.strokeStyle = 'rgba(125,243,255,.65)';
    ctx.lineWidth = 3;
    rr(ctx, 1.5, 1.5, W - 3, H - 3, 10); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.25)';
    ctx.lineWidth = 1.5;
    rr(ctx, 5, 5, W - 10, H - 10, 8); ctx.stroke();
  }


  function paintHighlight(ctx) {
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        if (PATH_SET[r * COLS + c]) continue;
        var x = c * CELL, y = r * CELL;
        // 입체 발판 위 하이라이트
        rr(ctx, x + 5, y + 4, CELL - 10, CELL - 16, 7);
        ctx.fillStyle = 'rgba(255,255,255,.26)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.95)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.5)';
        ctx.beginPath(); ctx.arc(x + CELL / 2, y + CELL / 2 - 4, 3.2, 0, TAU); ctx.fill();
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

  var TOWER_SCALE = 0.72;   // 셀(48px) 대비 아담하게 — 경로·적이 잘 보이도록 축소

  function drawTowerShape(ctx, t, simTime) {
    var def = TOWER_DEFS[t.type];
    var x = t.x, y = t.y;
    var lvl = Math.max(1, Math.min(3, t.level || 1));
    var recoil = t.recoil || 0;
    var time = simTime || 0;
    var fired = recoil > 0.5;
    var seed = t.id || 0;

    ctx.save();
    // 타워 중심 기준으로 전체 축소
    ctx.translate(x, y);
    ctx.scale(TOWER_SCALE, TOWER_SCALE);
    ctx.translate(-x, -y);

    // Lv3 네온 오라 — 발밑에서 은은하게 퍼지는 빛
    if (lvl >= 3) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var pa = 0.5 + 0.5 * Math.sin(time * 4 + seed);
      ctx.globalAlpha = 0.32 + pa * 0.22;
      var auraR = 30 + pa * 6;
      var ag = ctx.createRadialGradient(x, y, 6, x, y, auraR);
      ag.addColorStop(0, def.light);
      ag.addColorStop(0.55, def.color);
      ag.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ag;
      ctx.beginPath(); ctx.arc(x, y, auraR, 0, TAU); ctx.fill();
      ctx.restore();
      // 금빛 링 (Lv3)
      ctx.strokeStyle = 'rgba(255,215,102,' + (0.65 + pa * 0.35) + ')';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.ellipse(x, y + 4, 18, 8, 0, 0, TAU); ctx.stroke();
    }

    // 드롭 섀도 (오른쪽 아래)
    ctx.fillStyle = 'rgba(12,22,60,.32)';
    ctx.beginPath(); ctx.ellipse(x + 6, y + 15, 18, 7.5, 0, 0, TAU); ctx.fill();

    // 원형 받침대: 옆면 + 윗면
    var bh = 7;
    ctx.fillStyle = '#1a2757';
    ctx.beginPath(); ctx.ellipse(x, y + 5 + bh, 17, 7.5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#243577';
    rr(ctx, x - 17, y + 4, 34, bh + 3, 4); ctx.fill();
    var bg = ctx.createLinearGradient(x - 17, 0, x + 17, 0);
    bg.addColorStop(0, '#5a74d8'); bg.addColorStop(0.5, '#34479a'); bg.addColorStop(1, '#1e2d6e');
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.ellipse(x, y + 4, 17, 7.5, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(x, y + 4, 16, 7, 0, 0, TAU); ctx.stroke();
    if (lvl >= 2) {
      // Lv2: 강화 장갑 테두리 / Lv3: 금빛 테두리 + 장갑 못
      ctx.strokeStyle = lvl >= 3 ? '#ffd166' : '#e3ecff';
      ctx.lineWidth = lvl >= 3 ? 2.6 : 1.8;
      ctx.beginPath(); ctx.ellipse(x, y + 4, 13.5, 5.7, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = lvl >= 3 ? '#ffe27a' : '#c7d2ff';
      for (var bolt = 0; bolt < 4; bolt++) {
        var ba = bolt / 4 * TAU + 0.4;
        ctx.beginPath(); ctx.arc(x + Math.cos(ba) * 14.5, y + 4 + Math.sin(ba) * 6, 1.2, 0, TAU); ctx.fill();
      }
    }

    // 높이 솟은 기둥 — 레벨이 오를수록 조금씩 높아짐
    var bodyH = 13 + lvl * 5;
    var topY = y - bodyH;
    var cg = ctx.createLinearGradient(x - 10, 0, x + 10, 0);
    cg.addColorStop(0, def.light); cg.addColorStop(0.45, def.color); cg.addColorStop(1, def.dark);
    ctx.fillStyle = cg;
    rr(ctx, x - 10, topY, 20, bodyH + 6, 5); ctx.fill();
    // Lv2+ 강화 장갑 줄무늬 / Lv3 금빛 밴드
    ctx.fillStyle = lvl >= 3 ? 'rgba(255,215,102,.9)' : 'rgba(255,255,255,.28)';
    ctx.fillRect(x - 10, topY + bodyH * 0.52, 20, lvl >= 3 ? 3.4 : 2.6);
    if (lvl >= 2) {
      ctx.fillStyle = 'rgba(12,22,60,.35)';
      ctx.fillRect(x - 10, topY + 2.5, 20, 2.2);
      ctx.fillStyle = 'rgba(255,255,255,.22)';
      ctx.fillRect(x - 8, topY + bodyH * 0.24, 3, bodyH * 0.24);
    }
    ctx.fillStyle = 'rgba(0,0,0,.2)';
    ctx.fillRect(x - 9, topY + bodyH - 2, 18, 4);
    ctx.fillStyle = def.light;
    ctx.beginPath(); ctx.ellipse(x, topY + 2, 10, 4.2, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = lvl >= 3 ? '#ffe27a' : 'rgba(255,255,255,.65)';
    ctx.lineWidth = lvl >= 3 ? 1.8 : 1.2;
    ctx.beginPath(); ctx.ellipse(x, topY + 2, 10, 4.2, 0, 0, TAU); ctx.stroke();
    // Lv2+ 발광 코어 (기둥 앞면)
    if (lvl >= 2) {
      var corePulse = 0.6 + 0.4 * Math.sin(time * 5 + seed);
      ctx.fillStyle = 'rgba(255,255,255,' + (0.45 + corePulse * 0.5) + ')';
      ctx.beginPath(); ctx.arc(x, topY + bodyH * 0.5, lvl >= 3 ? 3.4 : 2.6, 0, TAU); ctx.fill();
      ctx.strokeStyle = lvl >= 3 ? '#ffe27a' : def.light;
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(x, topY + bodyH * 0.5, lvl >= 3 ? 5.2 : 4, 0, TAU); ctx.stroke();
    }

    // 회전하는 터렛 헤드 (반동 반영)
    ctx.save();
    ctx.translate(x, topY - 4);
    ctx.rotate(t.angle || 0);
    ctx.translate(-recoil * 5, 0);

    if (t.type === 'arrow') {
      // ── 화살탑: Lv1 단포 → Lv2 쌍포 → Lv3 3연발 중화살포 ──
      var nBows = lvl;
      var step = lvl === 1 ? 0 : (lvl === 2 ? 8 : 6.5);
      for (var b = 0; b < nBows; b++) {
        var oy = (b - (nBows - 1) / 2) * step;
        ctx.save();
        ctx.translate(0, oy);
        ctx.strokeStyle = lvl >= 3 ? '#b45309' : '#78350f';
        ctx.lineWidth = lvl >= 2 ? 3.2 : 4; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(7, -12); ctx.quadraticCurveTo(17, -6, 17, 0);
        ctx.quadraticCurveTo(17, 6, 7, 12);
        ctx.stroke();
        ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.moveTo(7, -12); ctx.lineTo(3, 0); ctx.lineTo(7, 12); ctx.stroke();
        // 화살대 + 화살촉 (Lv3 금빛 화살촉)
        ctx.strokeStyle = '#78350f'; ctx.lineWidth = lvl >= 3 ? 2.6 : 2;
        ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(19, 0); ctx.stroke();
        ctx.fillStyle = lvl >= 3 ? '#ffe27a' : '#fde68a';
        ctx.beginPath(); ctx.moveTo(23, 0); ctx.lineTo(12, -4.5); ctx.lineTo(12, 4.5); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = lvl >= 3 ? '#b45309' : '#78350f'; ctx.lineWidth = 1.1; ctx.stroke();
        if (fired) {
          ctx.fillStyle = 'rgba(255,240,160,.9)';
          ctx.beginPath(); ctx.arc(26, 0, lvl >= 3 ? 6 : 5, 0, TAU); ctx.fill();
        }
        ctx.restore();
      }
      // 터렛 몸통
      ctx.fillStyle = lvl >= 3 ? '#0f5132' : '#166534';
      rr(ctx, -8, -7, 18, 14, 5); ctx.fill();
      ctx.fillStyle = lvl >= 3 ? '#34d399' : '#22c55e';
      rr(ctx, -8, -7, 18, 6, 4); ctx.fill();
      if (lvl >= 2) {
        // 강화 장갑판 + 발광 코어
        ctx.fillStyle = lvl >= 3 ? '#ffe27a' : '#e3ecff';
        rr(ctx, -6, -8.5, 6, 17, 2); ctx.fill();
      }
      var orbR = lvl >= 3 ? 5.5 : 4.5;
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath(); ctx.arc(-2, 0, orbR, 0, TAU); ctx.fill();
      ctx.strokeStyle = lvl >= 3 ? '#ffd166' : '#166534'; ctx.lineWidth = 2; ctx.stroke();
      if (lvl >= 2) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(-2, 0, lvl >= 3 ? 2.6 : 1.8, 0, TAU); ctx.fill();
      }
      if (lvl >= 3) {
        // 별 문장
        ctx.fillStyle = '#ffe27a';
        ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1;
        drawStarPath(ctx, -8, -8, 5, 2.2, 5); ctx.fill(); ctx.stroke();
      }
    } else if (t.type === 'cannon') {
      // ── 대포: Lv1 단포 → Lv2 쌍포 → Lv3 3연장 중대포 ──
      // 포탑 베이스 (레벨별 장갑 강화)
      ctx.fillStyle = lvl >= 3 ? '#78350f' : '#7c2d12';
      ctx.beginPath(); ctx.arc(-4, 0, lvl >= 3 ? 11 : 9.5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#f97316';
      ctx.beginPath(); ctx.arc(-4, 0, lvl >= 3 ? 8.5 : 7, 0, TAU); ctx.fill();
      if (lvl >= 2) {
        ctx.strokeStyle = lvl >= 3 ? '#ffd166' : '#fdba74';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(-4, 0, lvl >= 3 ? 6 : 5, 0, TAU); ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(-4, 0, lvl >= 3 ? 3 : 2.2, 0, TAU); ctx.fill();
      }
      var barrels = lvl === 1 ? [[0, 0, 26, 13]] : lvl === 2 ? [[0, -4.5, 24, 7.5], [0, 4.5, 24, 7.5]] : [[0, 0, 31, 11], [0, -8.5, 25, 6.5], [0, 8.5, 25, 6.5]];
      for (var bi = 0; bi < barrels.length; bi++) {
        var bx = barrels[bi][0], by = barrels[bi][1], blen = barrels[bi][2], bth = barrels[bi][3];
        var gun = ctx.createLinearGradient(0, by - bth / 2, 0, by + bth / 2);
        gun.addColorStop(0, '#9aa3b8'); gun.addColorStop(0.45, '#3b4254'); gun.addColorStop(1, '#171b28');
        ctx.fillStyle = gun;
        rr(ctx, bx, by - bth / 2, blen, bth, bth * 0.38); ctx.fill();
        // 포신 밴드: Lv2 주황 / Lv3 금빛
        ctx.fillStyle = lvl >= 3 ? '#ffd166' : '#f97316';
        ctx.fillRect(bx + 5, by - bth / 2, lvl >= 3 ? 3.6 : 3.2, bth);
        ctx.fillStyle = '#0f131f';
        ctx.beginPath(); ctx.ellipse(bx + blen, by, bth * 0.34, bth * 0.5, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = lvl >= 3 ? '#ffe27a' : '#94a3b8'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.ellipse(bx + blen, by, bth * 0.34, bth * 0.5, 0, 0, TAU); ctx.stroke();
      }
      if (lvl >= 3) {
        ctx.fillStyle = '#ffe27a';
        ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1;
        drawStarPath(ctx, -4, -11, 5, 2.2, 5); ctx.fill(); ctx.stroke();
      }
      if (fired) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        var fr = lvl >= 3 ? 18 : lvl === 2 ? 14 : 13;
        var fx0 = lvl >= 3 ? 36 : 30;
        var fg = ctx.createRadialGradient(fx0, 0, 1, fx0, 0, fr);
        fg.addColorStop(0, '#ffffff'); fg.addColorStop(0.4, '#ffd166'); fg.addColorStop(0.8, '#ff7a1c'); fg.addColorStop(1, 'rgba(255,90,20,0)');
        ctx.fillStyle = fg;
        ctx.beginPath(); ctx.arc(fx0, 0, fr, 0, TAU); ctx.fill();
        ctx.restore();
      }
    } else {
      // ── 얼음탑: Lv1 6각 수정 → Lv2 8각 쌍고리 → Lv3 12각 얼음 왕관 ──
      var petals = lvl === 1 ? 6 : lvl === 2 ? 8 : 12;
      var pr = lvl === 1 ? 17 : lvl === 2 ? 18.5 : 20;
      ctx.save();
      ctx.rotate(time * (0.9 + lvl * 0.25) + seed);
      for (var s = 0; s < petals; s++) {
        ctx.save();
        ctx.rotate(s / petals * TAU);
        ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(pr, 0); ctx.lineTo(0, 4); ctx.closePath();
        if (lvl >= 3 && s % 3 === 0) ctx.fillStyle = '#fde68a';
        else if (lvl >= 3 && s % 3 === 1) ctx.fillStyle = '#7dd3fc';
        else ctx.fillStyle = s % 2 ? '#7dd3fc' : '#e0f2fe';
        ctx.fill(); ctx.strokeStyle = lvl >= 3 ? '#0369a1' : '#0284c7'; ctx.lineWidth = 1; ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      // Lv2+ 바깥 고리
      if (lvl >= 2) {
        ctx.strokeStyle = lvl >= 3 ? 'rgba(255,226,122,.9)' : 'rgba(224,242,254,.85)';
        ctx.lineWidth = lvl >= 3 ? 2.2 : 1.5;
        ctx.beginPath(); ctx.arc(0, 0, lvl >= 3 ? 14 : 12, 0, TAU); ctx.stroke();
      }
      var cr = lvl === 1 ? 9 : lvl === 2 ? 10 : 11.5;
      var ig = ctx.createRadialGradient(-3, -3, 1, 0, 0, cr);
      ig.addColorStop(0, '#ffffff'); ig.addColorStop(0.5, lvl >= 3 ? '#bae6fd' : '#38bdf8'); ig.addColorStop(1, lvl >= 3 ? '#0369a1' : '#075985');
      ctx.fillStyle = ig;
      ctx.beginPath(); ctx.arc(0, 0, cr, 0, TAU); ctx.fill();
      ctx.strokeStyle = lvl >= 3 ? '#ffe27a' : '#e0f2fe'; ctx.lineWidth = lvl >= 3 ? 2.4 : 2; ctx.stroke();
      var tw = 0.5 + 0.5 * Math.sin(time * 5 + seed);
      ctx.fillStyle = 'rgba(255,255,255,' + (0.5 + tw * 0.5) + ')';
      ctx.beginPath(); ctx.arc(-4, -4, lvl >= 3 ? 3 : 2.2, 0, TAU); ctx.fill();
      if (lvl >= 3) {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#bae6fd'; ctx.lineWidth = 1.2;
        drawStarPath(ctx, 0, 0, 6, 2.4, 6); ctx.fill(); ctx.stroke();
      }
    }
    ctx.restore();

    // 레벨 표시 (받침대 앞면의 보석 — 레벨만큼 다이아몬드)
    for (var k = 0; k < lvl; k++) {
      var px = x + (k - (lvl - 1) / 2) * 7.5;
      var py = y + 14.5;
      ctx.fillStyle = lvl >= 3 ? '#ffe27a' : '#ffd166';
      ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px, py - 3.2); ctx.lineTo(px + 2.8, py); ctx.lineTo(px, py + 3.2); ctx.lineTo(px - 2.8, py);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  function drawStarPath(ctx, cx, cy, outer, inner, points) {
    ctx.beginPath();
    for (var i = 0; i < points * 2; i++) {
      var r = i % 2 === 0 ? outer : inner;
      var a = -Math.PI / 2 + i * Math.PI / points;
      var px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function drawEnemy(ctx, e, simTime) {
    var def = ENEMY_TYPES[e.type];
    var r = e.r;
    var phase = e.id * 1.7;
    var hop = 0;
    if (e.type === 'slime') hop = Math.abs(Math.sin(simTime * 7 + phase)) * 6;
    else if (e.type === 'bat') hop = 9 + Math.sin(simTime * 9 + phase) * 4;
    else if (e.type === 'golem') hop = Math.abs(Math.sin(simTime * 4 + phase)) * 2;
    else hop = Math.sin(simTime * 2.4 + phase) * 3;
    var x = e.x;
    var y = e.y - hop;

    // 바닥 그림자
    ctx.fillStyle = 'rgba(10,20,60,' + Math.max(0.12, 0.34 - hop * 0.012) + ')';
    ctx.beginPath();
    ctx.ellipse(e.x + 2, e.y + r * 0.8, r * (0.92 - hop * 0.012), r * 0.34, 0, 0, TAU);
    ctx.fill();

    // 보스 오라
    if (e.type === 'boss') {
      var au = 0.55 + Math.sin(simTime * 4) * 0.2;
      var ag = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 1.9);
      ag.addColorStop(0, 'rgba(255,200,80,' + (au * 0.5) + ')');
      ag.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = ag;
      ctx.beginPath(); ctx.arc(x, y, r * 1.9, 0, TAU); ctx.fill();
    }

    // 박쥐 날개 (몸통 뒤)
    if (e.type === 'bat') {
      var flap = Math.sin(simTime * 18 + phase);
      for (var ws = -1; ws <= 1; ws += 2) {
        ctx.fillStyle = '#7c3aed';
        ctx.beginPath();
        ctx.moveTo(x + ws * r * 0.4, y);
        ctx.quadraticCurveTo(x + ws * (r * 1.5), y - r * (0.9 + flap * 0.5), x + ws * (r * 2.0), y - r * 0.1);
        ctx.quadraticCurveTo(x + ws * (r * 1.4), y + r * 0.15, x + ws * (r * 1.5), y + r * 0.55);
        ctx.quadraticCurveTo(x + ws * (r * 0.9), y + r * 0.25, x + ws * r * 0.4, y + r * 0.3);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#4c1d95'; ctx.lineWidth = 1.5; ctx.stroke();
      }
    }

    // 구체 몸통
    ctx.save();
    if (e.type === 'slime') {
      var sq = 1 + Math.sin(simTime * 10 + phase) * 0.07;
      var g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.1, x, y, r * 1.2);
      g.addColorStop(0, e.hitFlash > 0 ? '#ffffff' : '#dcfce7');
      g.addColorStop(0.45, e.hitFlash > 0 ? '#ffffff' : def.color);
      g.addColorStop(1, def.dark);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(x, y, r / sq, r * sq, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.6)';
      ctx.beginPath(); ctx.ellipse(x - r * 0.35, y - r * 0.45, r * 0.25, r * 0.15, -0.5, 0, TAU); ctx.fill();
    } else if (e.type === 'bat') {
      var gb = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.15);
      gb.addColorStop(0, e.hitFlash > 0 ? '#ffffff' : '#ede9fe');
      gb.addColorStop(0.5, e.hitFlash > 0 ? '#ffffff' : def.color);
      gb.addColorStop(1, def.dark);
      ctx.fillStyle = gb;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = def.dark;
      ctx.beginPath(); ctx.moveTo(x - r * 0.55, y - r * 0.7); ctx.lineTo(x - r * 0.35, y - r * 1.45); ctx.lineTo(x - r * 0.05, y - r * 0.9); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + r * 0.55, y - r * 0.7); ctx.lineTo(x + r * 0.35, y - r * 1.45); ctx.lineTo(x + r * 0.05, y - r * 0.9); ctx.closePath(); ctx.fill();
    } else if (e.type === 'golem') {
      var gg = ctx.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.12, x, y, r * 1.2);
      gg.addColorStop(0, e.hitFlash > 0 ? '#ffffff' : '#ffe4e4');
      gg.addColorStop(0.45, e.hitFlash > 0 ? '#ffffff' : def.color);
      gg.addColorStop(1, def.dark);
      ctx.fillStyle = gg;
      rr(ctx, x - r * 0.86, y - r * 0.9, r * 1.72, r * 1.8, r * 0.42); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.strokeStyle = 'rgba(120,30,30,.5)'; ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(x - r * 0.5, y - r * 0.35); ctx.lineTo(x - r * 0.2, y - r * 0.05); ctx.lineTo(x - r * 0.4, y + r * 0.3);
      ctx.moveTo(x + r * 0.45, y - r * 0.2); ctx.lineTo(x + r * 0.2, y + r * 0.15);
      ctx.stroke();
      ctx.fillStyle = '#991b1b';
      ctx.beginPath(); ctx.arc(x - r * 1.02, y + r * 0.1 + Math.sin(simTime * 5 + phase) * 2, r * 0.34, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(x + r * 1.02, y + r * 0.1 - Math.sin(simTime * 5 + phase) * 2, r * 0.34, 0, TAU); ctx.fill();
    } else {
      var gbo = ctx.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.12, x, y, r * 1.2);
      gbo.addColorStop(0, e.hitFlash > 0 ? '#ffffff' : '#fff7cc');
      gbo.addColorStop(0.45, e.hitFlash > 0 ? '#ffffff' : def.color);
      gbo.addColorStop(1, def.dark);
      ctx.fillStyle = gbo;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(x - r * 0.62, y - r * 0.82);
      ctx.lineTo(x - r * 0.72, y - r * 1.38);
      ctx.lineTo(x - r * 0.3, y - r * 1.08);
      ctx.lineTo(x, y - r * 1.5);
      ctx.lineTo(x + r * 0.3, y - r * 1.08);
      ctx.lineTo(x + r * 0.72, y - r * 1.38);
      ctx.lineTo(x + r * 0.62, y - r * 0.82);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = '#ff4d6d';
      ctx.beginPath(); ctx.arc(x, y - r * 1.12, r * 0.13, 0, TAU); ctx.fill();
    }
    ctx.restore();

    // 눈 (진행 방향을 바라봄)
    var lookX = Math.cos(e.angle || 0) * r * 0.1, lookY = Math.sin(e.angle || 0) * r * 0.06;
    var ex = r * 0.34, ey = y - r * 0.1, er = Math.max(2.6, r * 0.23);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x - ex, ey, er, 0, TAU); ctx.arc(x + ex, ey, er, 0, TAU); ctx.fill();
    ctx.fillStyle = '#1e293b';
    var pr = Math.max(1.4, er * 0.55);
    ctx.beginPath();
    ctx.arc(x - ex + lookX, ey + lookY, pr, 0, TAU);
    ctx.arc(x + ex + lookX, ey + lookY, pr, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x - ex + lookX - pr * 0.3, ey + lookY - pr * 0.35, pr * 0.32, 0, TAU);
    ctx.arc(x + ex + lookX - pr * 0.3, ey + lookY - pr * 0.35, pr * 0.32, 0, TAU);
    ctx.fill();

    if (e.type === 'golem' || e.type === 'boss') {
      ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - ex - er, ey - er * 1.15); ctx.lineTo(x - ex + er * 0.7, ey - er * 0.55);
      ctx.moveTo(x + ex + er, ey - er * 1.15); ctx.lineTo(x + ex - er * 0.7, ey - er * 0.55);
      ctx.stroke();
    }

    if (e.slowUntil > simTime) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56,189,248,.95)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(x, y, r + 4, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#e0f2fe';
      for (var f = 0; f < 3; f++) {
        var fa = simTime * 2 + f * 2.1;
        ctx.beginPath(); ctx.arc(x + Math.cos(fa) * (r + 6), y + Math.sin(fa) * (r + 6) * 0.8, 2.4, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }

    // 체력 바 (입체 글로시 스타일)
    var bw = Math.max(28, r * 2.1), bh = 5;
    var bx = x - bw / 2, by = y - r - 12;
    ctx.fillStyle = 'rgba(15,23,60,.72)';
    rr(ctx, bx - 1.5, by - 1.5, bw + 3, bh + 3, 3.5); ctx.fill();
    var ratio = Math.max(0, Math.min(1, e.hp / e.maxHp));
    if (ratio > 0) {
      var hb = ctx.createLinearGradient(0, by, 0, by + bh);
      var c1 = ratio > 0.5 ? '#4ade80' : ratio > 0.25 ? '#facc15' : '#f87171';
      hb.addColorStop(0, '#ffffff'); hb.addColorStop(0.35, c1); hb.addColorStop(1, c1);
      ctx.fillStyle = hb;
      rr(ctx, bx, by, Math.max(3, bw * ratio), bh, 2.5); ctx.fill();
    }
  }


  /* ── 수호자 기사 (출구 성문 앞 캐릭터) ─────── */
  function drawHero(ctx, simTime, swing) {
    var hx = 314, hy = 646;
    var bob = Math.sin(simTime * 4) * 2;
    var y = hy + bob;
    swing = swing || 0;
    ctx.save();
    // 그림자
    ctx.fillStyle = 'rgba(10,20,60,.35)';
    ctx.beginPath(); ctx.ellipse(hx + 2, hy + 17, 17, 6, 0, 0, TAU); ctx.fill();
    // 망토 (흩날림)
    ctx.fillStyle = '#e23fc4';
    ctx.beginPath();
    ctx.moveTo(hx - 8, y - 16);
    ctx.quadraticCurveTo(hx - 25, y - 2, hx - 17 + Math.sin(simTime * 6) * 3, y + 13);
    ctx.lineTo(hx - 2, y + 8); ctx.closePath(); ctx.fill();
    // 몸통 갑옷 (음영)
    var ag = ctx.createLinearGradient(hx - 10, 0, hx + 10, 0);
    ag.addColorStop(0, '#9fd8ff'); ag.addColorStop(0.5, '#3b82f6'); ag.addColorStop(1, '#1d4ed8');
    ctx.fillStyle = ag;
    rr(ctx, hx - 9, y - 16, 18, 24, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.4;
    rr(ctx, hx - 9, y - 16, 18, 24, 7); ctx.stroke();
    // 머리 + 투구
    ctx.fillStyle = '#ffd7a8';
    ctx.beginPath(); ctx.arc(hx, y - 24, 9, 0, TAU); ctx.fill();
    var hg = ctx.createLinearGradient(hx - 9, 0, hx + 9, 0);
    hg.addColorStop(0, '#bfe3ff'); hg.addColorStop(0.5, '#3b82f6'); hg.addColorStop(1, '#1e40af');
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.arc(hx, y - 26, 9.5, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1e3a8a';
    rr(ctx, hx - 10, y - 27, 20, 4, 2); ctx.fill();
    // 깃털
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.moveTo(hx, y - 35);
    ctx.quadraticCurveTo(hx + 11 + Math.sin(simTime * 8) * 3, y - 43, hx + 15, y - 34);
    ctx.quadraticCurveTo(hx + 6, y - 36, hx, y - 33);
    ctx.closePath(); ctx.fill();
    // 눈
    ctx.fillStyle = '#1c2258';
    ctx.beginPath(); ctx.arc(hx - 3.5, y - 23, 1.6, 0, TAU); ctx.arc(hx + 3.5, y - 23, 1.6, 0, TAU); ctx.fill();
    // 방패 (왼손) + 발광
    var pulse = 0.6 + Math.sin(simTime * 5) * 0.25;
    var shg = ctx.createRadialGradient(hx - 15, y - 5, 1, hx - 15, y - 5, 19);
    shg.addColorStop(0, 'rgba(255,230,120,' + (0.5 * pulse) + ')');
    shg.addColorStop(1, 'rgba(255,200,60,0)');
    ctx.fillStyle = shg;
    ctx.beginPath(); ctx.arc(hx - 15, y - 5, 19, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath(); ctx.ellipse(hx - 15, y - 5, 8.5, 10.5, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = '#fff7cc';
    ctx.beginPath(); ctx.ellipse(hx - 16.5, y - 7.5, 2.5, 3.5, -0.4, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(hx - 15, y - 5, 2.6, 0, TAU); ctx.fill();
    // 검 (오른손) — 공격 스윙
    ctx.save();
    ctx.translate(hx + 11, y - 6);
    ctx.rotate(-0.5 - Math.max(0, swing) * 1.2);
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath(); ctx.moveTo(0, -2.5); ctx.lineTo(24, -1.5); ctx.lineTo(28, 0); ctx.lineTo(24, 1.5); ctx.lineTo(0, 2.5); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = '#fbbf24'; ctx.fillRect(-3, -4, 4, 8);
    ctx.fillStyle = '#92400e'; ctx.fillRect(-8, -2, 5, 4);
    ctx.restore();
    // 발
    ctx.fillStyle = '#1e3a8a';
    rr(ctx, hx - 7, y + 6, 6, 8, 3); ctx.fill();
    rr(ctx, hx + 1, y + 6, 6, 8, 3); ctx.fill();
    ctx.restore();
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
        hover: null,
        heroSwing: 0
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
          state.heroSwing = 1;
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
        if (state.heroSwing > 0) state.heroSwing = Math.max(0, state.heroSwing - dt * 3);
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
          if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - dt * 4.5);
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
              t.recoil = 1;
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
        state.heroSwing = 0;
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
            invested: def.cost,
            recoil: 0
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

        // 구름 그림자 (생동감)
        for (var cl = 0; cl < 3; cl++) {
          var clx = ((state.simTime * (9 + cl * 5) + cl * 190) % (W + 320)) - 160;
          var cly = 120 + cl * 200;
          ctx.fillStyle = 'rgba(20,30,90,.07)';
          ctx.beginPath(); ctx.ellipse(clx, cly, 120, 46, 0, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.ellipse(clx + 60, cly + 18, 70, 30, 0, 0, TAU); ctx.fill();
        }

        // 설치 가능 칸 하이라이트
        if (state.buildMode && state.status !== 'over') {
          ctx.save();
          ctx.globalAlpha = 0.68 + Math.sin(state.simTime * 5) * 0.26;
          ctx.drawImage(hlLayer, 0, 0, W, H);
          ctx.restore();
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

        // 수호자 기사 (출구 성문 앞)
        drawHero(ctx, state.simTime, state.heroSwing);

        // 타워 (3D, 높이순으로 아래쪽 타워가 위에 보이도록)
        var towerOrder = state.towers.slice().sort(function (a, b) { return a.y - b.y; });
        for (var i = 0; i < towerOrder.length; i++) drawTowerShape(ctx, towerOrder[i], state.simTime);

        // 적
        var enemyOrder = state.enemies.slice().sort(function (a, b) { return a.y - b.y; });
        for (var j = 0; j < enemyOrder.length; j++) drawEnemy(ctx, enemyOrder[j], state.simTime);

        // 발사체 (탄도 + 그림자 + 궤적)
        for (var k = 0; k < state.projectiles.length; k++) {
          var pr = state.projectiles[k];
          if (pr.type === 'arrow') {
            ctx.fillStyle = 'rgba(10,20,60,.22)';
            ctx.beginPath(); ctx.ellipse(pr.x + 2, pr.y + 7, 6, 2.5, 0, 0, TAU); ctx.fill();
            ctx.save();
            ctx.translate(pr.x, pr.y - 2);
            ctx.rotate(pr.angle || 0);
            var tg = ctx.createLinearGradient(-26, 0, 4, 0);
            tg.addColorStop(0, 'rgba(253,230,138,0)'); tg.addColorStop(1, 'rgba(253,230,138,.85)');
            ctx.strokeStyle = tg; ctx.lineWidth = 4; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(2, 0); ctx.stroke();
            ctx.strokeStyle = '#92400e'; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(7, 0); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(3, -4.5); ctx.lineTo(3, 4.5); ctx.closePath();
            ctx.fillStyle = '#fde68a'; ctx.fill();
            ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.2; ctx.stroke();
            ctx.restore();
          } else {
            var sy = pr.y - (pr.arcH || 0) - 8;
            var shs = Math.max(0.45, 1 - (pr.arcH || 0) / 60);
            ctx.fillStyle = 'rgba(10,20,60,.28)';
            ctx.beginPath(); ctx.ellipse(pr.x, pr.y + 4, 7 * shs, 3 * shs, 0, 0, TAU); ctx.fill();
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            var fgr = ctx.createRadialGradient(pr.x, sy, 1, pr.x, sy, 15);
            fgr.addColorStop(0, 'rgba(255,248,220,.95)'); fgr.addColorStop(0.4, 'rgba(255,170,60,.8)'); fgr.addColorStop(1, 'rgba(255,90,20,0)');
            ctx.fillStyle = fgr;
            ctx.beginPath(); ctx.arc(pr.x, sy, 15, 0, TAU); ctx.fill();
            ctx.restore();
            var sgr = ctx.createRadialGradient(pr.x - 2, sy - 2.5, 0.5, pr.x, sy, 6.5);
            sgr.addColorStop(0, '#9aa3b8'); sgr.addColorStop(0.5, '#1f2433'); sgr.addColorStop(1, '#070a12');
            ctx.fillStyle = sgr;
            ctx.beginPath(); ctx.arc(pr.x, sy, 6, 0, TAU); ctx.fill();
            ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 1.6; ctx.stroke();
          }
        }

        // 효과 (충격파 · 폭발 · 파편)
        for (var m = 0; m < state.effects.length; m++) {
          var f = state.effects[m];
          var fk = Math.min(1, f.age / f.life);
          var ease = 1 - Math.pow(1 - fk, 3);
          var rad = Math.max(1, f.r * ease);
          ctx.save();
          ctx.globalAlpha = 1 - fk;
          if (f.type === 'ring') {
            ctx.strokeStyle = f.color;
            ctx.lineWidth = 1.5 + 4 * (1 - fk);
            ctx.beginPath(); ctx.ellipse(f.x, f.y + 4, rad, rad * 0.55, 0, 0, TAU); ctx.stroke();
            ctx.strokeStyle = 'rgba(255,255,255,.8)';
            ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.ellipse(f.x, f.y + 4, rad * 0.86, rad * 0.47, 0, 0, TAU); ctx.stroke();
          } else if (f.type === 'boom') {
            ctx.strokeStyle = 'rgba(255,220,150,.9)';
            ctx.lineWidth = 3 * (1 - fk) + 1;
            ctx.beginPath(); ctx.ellipse(f.x, f.y + 6, rad, rad * 0.5, 0, 0, TAU); ctx.stroke();
            var bgr = ctx.createRadialGradient(f.x - rad * 0.2, f.y - rad * 0.3, 1, f.x, f.y, rad);
            bgr.addColorStop(0, 'rgba(255,255,240,.98)');
            bgr.addColorStop(0.35, 'rgba(255,214,90,.92)');
            bgr.addColorStop(0.7, 'rgba(255,120,30,.8)');
            bgr.addColorStop(1, 'rgba(255,60,20,0)');
            ctx.fillStyle = bgr;
            ctx.beginPath(); ctx.arc(f.x, f.y - 6, rad, 0, TAU); ctx.fill();
            for (var sp = 0; sp < 7; sp++) {
              var sa = sp * 0.9 + f.age * 12;
              var sd = rad * (0.5 + (sp % 3) * 0.3);
              ctx.fillStyle = sp % 2 ? '#ffe27a' : '#ff9f1c';
              ctx.beginPath(); ctx.arc(f.x + Math.cos(sa) * sd, f.y - 6 + Math.sin(sa) * sd * 0.8, 2.8 * (1 - fk), 0, TAU); ctx.fill();
            }
          } else if (f.type === 'burst') {
            ctx.strokeStyle = f.color;
            ctx.lineWidth = 2.5;
            for (var bs = 0; bs < 6; bs++) {
              var ba = bs / 6 * TAU + f.age * 6;
              ctx.beginPath();
              ctx.moveTo(f.x + Math.cos(ba) * rad * 0.4, f.y + Math.sin(ba) * rad * 0.4);
              ctx.lineTo(f.x + Math.cos(ba) * rad, f.y + Math.sin(ba) * rad);
              ctx.stroke();
            }
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.arc(f.x, f.y, Math.max(1, 5 * (1 - fk)), 0, TAU); ctx.fill();
          } else {
            var hg2 = ctx.createRadialGradient(f.x, f.y, 1, f.x, f.y, rad);
            hg2.addColorStop(0, '#ffffff'); hg2.addColorStop(0.5, f.color); hg2.addColorStop(1, 'rgba(253,230,138,0)');
            ctx.fillStyle = hg2;
            ctx.beginPath(); ctx.arc(f.x, f.y, rad, 0, TAU); ctx.fill();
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
