/* 동구 아케이드 — 게임 1: 현대 타워 디펜스 (와이드 지그재그 맵 · 현대전 타워 7종 · 군사기지 방어) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;

  var W = 960, H = 600, CELL = 40, COLS = 24, ROWS = 15;
  var TAU = Math.PI * 2;
  var BEST_KEY = 'best_td';
  var BASE_C0 = 20; // 군사기지 시작 열 (20~23)
  var BASE_R0 = 11; // 군사기지 시작 행 (11~14)

  /* ── 지그재그 경로 (24 × 15 격자, 길이 약 4,640px) ───── */
  var PATH_CELLS = (function () {
    var cells = [];
    var add = function (c, r) { cells.push([c, r]); };
    var i;
    for (i = 0; i <= 22; i++) add(i, 1);        // 1행: 왼쪽 → 오른쪽
    for (i = 2; i <= 4; i++) add(22, i);        // 아래로
    for (i = 21; i >= 1; i--) add(i, 4);        // 4행: 왼쪽으로
    for (i = 5; i <= 7; i++) add(1, i);         // 아래로
    for (i = 2; i <= 22; i++) add(i, 7);        // 7행: 오른쪽으로
    for (i = 8; i <= 10; i++) add(22, i);       // 아래로
    for (i = 21; i >= 1; i--) add(i, 10);       // 10행: 왼쪽으로
    for (i = 11; i <= 13; i++) add(1, i);       // 아래로
    for (i = 2; i <= 19; i++) add(i, 13);       // 13행: 오른쪽 → 군사기지 정문
    return cells;
  })();

  function isBaseCell(c, r) { return c >= BASE_C0 && r >= BASE_R0; }

  var PATH_SET = (function () {
    var s = {};
    for (var i = 0; i < PATH_CELLS.length; i++) s[PATH_CELLS[i][1] * COLS + PATH_CELLS[i][0]] = true;
    return s;
  })();

  var PATH = (function () {
    var pts = [{ x: -30, y: 1 * CELL + CELL / 2 }];
    for (var i = 0; i < PATH_CELLS.length; i++) {
      pts.push({ x: PATH_CELLS[i][0] * CELL + CELL / 2, y: PATH_CELLS[i][1] * CELL + CELL / 2 });
    }
    pts.push({ x: 818, y: 13 * CELL + CELL / 2 });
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

  /* ── 현대전 타워 7종 ──────────────────────────── */
  var TOWER_DEFS = {
    infantry: {
      name: '보병', icon: '🪖', color: '#22c55e', light: '#86efac', dark: '#166534',
      cost: 50, upgradeCosts: [40, 75],
      levels: [
        { damage: 8,  range: 112, cd: 0.24 },
        { damage: 13, range: 124, cd: 0.21 },
        { damage: 20, range: 136, cd: 0.18 }
      ]
    },
    atgm: {
      name: '미사일병', icon: '🚀', color: '#f97316', light: '#fdba74', dark: '#9a3412',
      cost: 85, upgradeCosts: [70, 120],
      levels: [
        { damage: 62,  range: 152, cd: 1.5,  splash: 30, armorBonus: 1.5 },
        { damage: 98,  range: 166, cd: 1.35, splash: 36, armorBonus: 1.5 },
        { damage: 150, range: 182, cd: 1.2,  splash: 44, armorBonus: 1.6 }
      ]
    },
    tank: {
      name: '탱크', icon: '🛞', color: '#38bdf8', light: '#bae6fd', dark: '#075985',
      cost: 120, upgradeCosts: [95, 160],
      levels: [
        { damage: 78,  range: 132, cd: 1.35, splash: 40 },
        { damage: 120, range: 144, cd: 1.2,  splash: 48 },
        { damage: 185, range: 158, cd: 1.05, splash: 58 }
      ]
    },
    artillery: {
      name: '자주포', icon: '💣', color: '#a78bfa', light: '#ddd6fe', dark: '#4c1d95',
      cost: 155, upgradeCosts: [125, 210],
      levels: [
        { damage: 125, range: 300, cd: 2.4, splash: 70 },
        { damage: 190, range: 325, cd: 2.2, splash: 82 },
        { damage: 290, range: 355, cd: 2.0, splash: 96 }
      ]
    },
    mlrs: {
      name: 'MLRS', icon: '🚚', color: '#f472b6', light: '#fbcfe8', dark: '#831843',
      cost: 200, upgradeCosts: [165, 270],
      levels: [
        { damage: 30, range: 190, cd: 3.3, splash: 40, rockets: 6 },
        { damage: 36, range: 205, cd: 3.1, splash: 46, rockets: 8 },
        { damage: 44, range: 220, cd: 2.9, splash: 52, rockets: 10 }
      ]
    },
    laser: {
      name: '레이저', icon: '⚡', color: '#22d3ee', light: '#a5f3fc', dark: '#0e7490',
      cost: 230, upgradeCosts: [190, 300],
      levels: [
        { dps: 44, range: 150, cd: 0 },
        { dps: 66, range: 164, cd: 0 },
        { dps: 96, range: 180, cd: 0 }
      ]
    },
    sam: {
      name: '유도 미사일', icon: '🛰️', color: '#facc15', light: '#fef08a', dark: '#854d0e',
      cost: 280, upgradeCosts: [220, 340],
      levels: [
        { damage: 130, range: 230, cd: 2.1, splash: 55, missiles: 2 },
        { damage: 190, range: 250, cd: 1.9, splash: 62, missiles: 3 },
        { damage: 290, range: 270, cd: 1.7, splash: 70, missiles: 4 }
      ]
    }
  };
  var TOWER_ORDER = ['infantry', 'atgm', 'tank', 'artillery', 'mlrs', 'laser', 'sam'];

  /* ── 현대전 적군 ─────────────────────────────── */
  var ENEMY_TYPES = {
    rifle:  { name: '적 보병',   hp: 46,   speed: 105, gold: 6,  r: 10, leak: 1, color: '#fca5a5', dark: '#991b1b', armored: false, air: false },
    apc:    { name: '장갑차',    hp: 150,  speed: 80,  gold: 12, r: 14, leak: 2, color: '#f87171', dark: '#7f1d1d', armored: true,  air: false },
    drone:  { name: '자폭 드론', hp: 55,   speed: 150, gold: 8,  r: 9,  leak: 1, color: '#fda4af', dark: '#9f1239', armored: false, air: true },
    heli:   { name: '공격 헬기', hp: 210,  speed: 110, gold: 24, r: 15, leak: 2, color: '#fb7185', dark: '#881337', armored: false, air: true },
    tank:   { name: '적 전차',   hp: 360,  speed: 62,  gold: 30, r: 18, leak: 3, color: '#f43f5e', dark: '#7f1d1d', armored: true,  air: false },
    boss:   { name: '메가 탱크', hp: 1100, speed: 46,  gold: 90, r: 25, leak: 5, color: '#fbbf24', dark: '#7c2d12', armored: true,  air: false }
  };

  function buildWave(n) {
    var ev = [];
    var push = function (t, type) { ev.push({ t: t, type: type }); };
    var i;
    if (n % 5 === 0) {
      push(0.5, 'boss');
      if (n >= 15) push(1.8, 'boss');
      var rifles = 4 + n;
      for (i = 0; i < rifles; i++) push(2.5 + i * 0.55, 'rifle');
      var drones = 2 + Math.floor(n * 0.5);
      for (i = 0; i < drones; i++) push(3.0 + i * 0.4, 'drone');
      if (n >= 10) {
        var tanks = 1 + Math.floor((n - 10) / 4);
        for (i = 0; i < tanks; i++) push(4.5 + i * 1.5, 'tank');
        var helis = Math.floor(n / 5);
        for (i = 0; i < helis; i++) push(5.5 + i * 1.1, 'heli');
      }
    } else {
      var t = 0;
      var gap = Math.max(0.36, 0.85 - n * 0.02);
      var rc = 5 + Math.floor(n * 1.15);
      for (i = 0; i < rc; i++) { push(t, 'rifle'); t += gap; }
      if (n >= 2) {
        var dc = Math.min(14, 2 + Math.floor(n * 0.7));
        for (i = 0; i < dc; i++) push(1.2 + i * 0.4, 'drone');
      }
      if (n >= 4) {
        var ac = 1 + Math.floor((n - 4) * 0.45);
        for (i = 0; i < ac; i++) push(2.2 + i * 1.25, 'apc');
      }
      if (n >= 6) {
        var hc = Math.min(8, 1 + Math.floor((n - 6) * 0.3));
        for (i = 0; i < hc; i++) push(3.2 + i * 1.4, 'heli');
      }
      if (n >= 8) {
        var tc = 1 + Math.floor((n - 8) * 0.3);
        for (i = 0; i < tc; i++) push(4.2 + i * 1.6, 'tank');
      }
    }
    ev.sort(function (a, b) { return a.t - b.t; });
    return ev;
  }

  /* ── 그리기 도우미 ─────────────────────────────── */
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
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function angleLerp(a, b, k) {
    var d = b - a;
    while (d > Math.PI) d -= TAU;
    while (d < -Math.PI) d += TAU;
    return a + d * Math.min(1, k);
  }
  function drawMuzzle(ctx, x, y, size, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color || '#fff3b0';
    ctx.beginPath();
    for (var i = 0; i < 8; i++) {
      var a = i / 8 * TAU;
      var rad = (i % 2 === 0) ? size : size * 0.42;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /* ── 배경 (정적 레이어) ───────────────────────── */
  function paintBackground(ctx) {
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#2c3f9c'); bg.addColorStop(1, '#19266a');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    var r, c;
    for (r = 0; r < ROWS; r++) {
      for (c = 0; c < COLS; c++) {
        var x = c * CELL, y = r * CELL;
        if (PATH_SET[r * COLS + c]) continue;
        if (isBaseCell(c, r)) continue;
        // 입체 잔디(군용 올리브) 블록
        var side = ((r + c) & 1) ? '#4b7a3d' : '#568a46';
        var top1 = ((r + c) & 1) ? '#a8dc7c' : '#b4e689';
        var top2 = ((r + c) & 1) ? '#7fc45a' : '#8bcf66';
        rr(ctx, x + 3, y + 8, CELL - 6, CELL - 10, 8);
        ctx.fillStyle = side; ctx.fill();
        var g = ctx.createLinearGradient(x, y + 2, x, y + CELL - 10);
        g.addColorStop(0, '#c8f29c');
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

    // 아스팔트 도로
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
    pathStroke(CELL - 1, 'rgba(12,18,44,.55)', 5);
    pathStroke(CELL - 4, '#4b5565', 0);
    pathStroke(CELL - 10, '#727d8f', 0);
    // 가장자리 흰선
    ctx.save();
    ctx.globalAlpha = 0.55;
    pathStroke(2, '#e6edf7', 0);
    ctx.restore();
    // 중앙 점선
    pathStroke(CELL - 10, '#727d8f', 0);
    ctx.save();
    ctx.setLineDash([10, 12]);
    pathStroke(2.6, 'rgba(255,214,90,.85)', 0);
    ctx.restore();
    // 도로 위 타이어 자국 점
    for (var s = 0; s < 70; s++) {
      var t = ((s + 0.5) / 70) * PATH.total;
      var pt = pointAt(t);
      var ox = ((s * 37) % 17) - 8;
      ctx.fillStyle = 'rgba(30,38,52,.25)';
      ctx.beginPath(); ctx.ellipse(pt.x + ox, pt.y + 7, 3.2, 1.8, 0, 0, TAU); ctx.fill();
    }

    // 적군 출현 초소 (왼쪽 위)
    ctx.fillStyle = '#64748b';
    rr(ctx, -8, 34, 30, 50, 8); ctx.fill();
    ctx.fillStyle = '#94a3b8';
    rr(ctx, -6, 36, 24, 44, 6); ctx.fill();
    ctx.fillStyle = '#ef4444';
    rr(ctx, -2, 42, 16, 8, 3); ctx.fill();
    ctx.fillStyle = '#fde68a';
    for (var st = 0; st < 3; st++) ctx.fillRect(0 + st * 5, 62, 3, 14);
    ctx.fillStyle = '#e11d48';
    ctx.beginPath(); ctx.moveTo(20, 30); ctx.lineTo(38, 36); ctx.lineTo(20, 42); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 2; ctx.stroke();

    // ── 군사기지 (오른쪽 아래) 정적 부분 ──
    paintBase(ctx);

    // 네온 테두리
    ctx.strokeStyle = 'rgba(125,243,255,.65)';
    ctx.lineWidth = 3;
    rr(ctx, 1.5, 1.5, W - 3, H - 3, 10); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.25)';
    ctx.lineWidth = 1.5;
    rr(ctx, 5, 5, W - 10, H - 10, 8); ctx.stroke();
  }

  function paintBase(ctx) {
    var bx = BASE_C0 * CELL, by = BASE_R0 * CELL; // 800, 440
    // 콘크리트 기지 바닥
    rr(ctx, bx - 8, by - 4, W - bx + 8, H - by + 4, 10);
    ctx.fillStyle = '#8e99ab'; ctx.fill();
    ctx.strokeStyle = '#1c2540'; ctx.lineWidth = 3; ctx.stroke();
    // 바닥 격자
    ctx.strokeStyle = 'rgba(30,42,70,.22)'; ctx.lineWidth = 1.5;
    for (var gx = bx + 10; gx < W; gx += 24) { ctx.beginPath(); ctx.moveTo(gx, by + 2); ctx.lineTo(gx, H - 2); ctx.stroke(); }
    for (var gy = by + 12; gy < H; gy += 24) { ctx.beginPath(); ctx.moveTo(bx, gy); ctx.lineTo(W - 2, gy); ctx.stroke(); }

    // 위쪽 방호벽 + 철조망 기둥
    ctx.fillStyle = '#5f6b80';
    rr(ctx, bx + 4, by - 8, W - bx - 4, 12, 5); ctx.fill();
    ctx.strokeStyle = '#1c2540'; ctx.lineWidth = 2.2; ctx.stroke();
    for (var p = bx + 14; p < W - 6; p += 22) {
      ctx.fillStyle = '#cbd5e1'; rr(ctx, p - 2, by - 16, 4, 12, 1.5); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(230,240,255,.7)'; ctx.lineWidth = 1.2;
    for (var w = 0; w < 2; w++) {
      ctx.beginPath();
      for (var wx = bx + 12; wx <= W - 8; wx += 6) {
        var wy = by - 12 + (w ? 3 : 0) + ((Math.floor(wx / 6) % 2) ? 2 : -2);
        if (wx === bx + 12) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
      }
      ctx.stroke();
    }

    // 정문 기둥 (경로가 들어오는 y=540)
    var gateY = 13 * CELL + CELL / 2;
    for (var s = -1; s <= 1; s += 2) {
      ctx.fillStyle = '#cbd5e1';
      rr(ctx, bx - 10, gateY + s * 22 - 8, 14, 16, 3); ctx.fill();
      ctx.strokeStyle = '#1c2540'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = (s < 0) ? '#ef4444' : '#2946b8';
      ctx.beginPath(); ctx.arc(bx - 3, gateY + s * 22 - 12, 3.4, 0, TAU); ctx.fill();
    }
    // 차단봉 (들어올린 상태)
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(bx - 4, gateY - 18); ctx.lineTo(bx + 4, gateY - 44); ctx.stroke();
    ctx.lineCap = 'butt';

    // 지휘소 본부 건물 (HQ)
    var hx = 852, hy = 470;
    ctx.fillStyle = '#33405c';
    rr(ctx, hx - 4, hy - 4, 60, 46, 6); ctx.fill(); // 그림자
    var hg = ctx.createLinearGradient(0, hy - 30, 0, hy + 40);
    hg.addColorStop(0, '#eef2f8'); hg.addColorStop(1, '#c3cedd');
    ctx.fillStyle = hg;
    rr(ctx, hx, hy - 26, 54, 44, 5); ctx.fill();
    ctx.strokeStyle = '#1c2540'; ctx.lineWidth = 2.5; ctx.stroke();
    // 지붕
    ctx.fillStyle = '#3d5a45';
    rr(ctx, hx - 4, hy - 34, 62, 12, 4); ctx.fill();
    ctx.strokeStyle = '#1c2540'; ctx.lineWidth = 2.2; ctx.stroke();
    // 창문
    ctx.fillStyle = '#7df3ff';
    for (var hw = 0; hw < 3; hw++) {
      rr(ctx, hx + 7 + hw * 15, hy - 18, 10, 9, 2); ctx.fill();
      ctx.strokeStyle = '#1c2540'; ctx.lineWidth = 1.4; ctx.stroke();
    }
    // 문
    ctx.fillStyle = '#25314c';
    rr(ctx, hx + 19, hy + 2, 16, 16, 3); ctx.fill();
    // HQ 표시
    ctx.fillStyle = '#1c2540';
    ctx.font = '900 9px ui-monospace, monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('HQ', hx + 27, hy + 26);
    // 본부 안테나
    ctx.strokeStyle = '#1c2540'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(hx + 44, hy - 34); ctx.lineTo(hx + 44, hy - 58); ctx.stroke();
    ctx.fillStyle = '#ff5c5c';
    ctx.beginPath(); ctx.arc(hx + 44, hy - 60, 3.4, 0, TAU); ctx.fill();

    // 레이더 타워 받침
    ctx.fillStyle = '#4a5875';
    rr(ctx, 805, 456, 22, 30, 4); ctx.fill();
    ctx.strokeStyle = '#1c2540'; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.fillStyle = '#7df3ff';
    rr(ctx, 809, 461, 14, 7, 2); ctx.fill();

    // 헬기 착륙장 (H)
    var padX = 922, padY = 566;
    ctx.fillStyle = '#4b5565';
    ctx.beginPath(); ctx.arc(padX, padY, 24, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(padX, padY, 21, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(padX - 8, padY - 9); ctx.lineTo(padX - 8, padY + 9);
    ctx.moveTo(padX + 8, padY - 9); ctx.lineTo(padX + 8, padY + 9);
    ctx.moveTo(padX - 8, padY); ctx.lineTo(padX + 8, padY);
    ctx.stroke();
    ctx.lineCap = 'butt';

    // 모래주머니 방어선 (기지 아래쪽 가장자리)
    for (var sb = 0; sb < 4; sb++) {
      var sbx = bx + 26 + sb * 18;
      var sby = H - 12 - (sb % 2) * 4;
      ctx.fillStyle = sb % 2 ? '#c9a86a' : '#b8955a';
      ctx.beginPath(); ctx.ellipse(sbx, sby, 9, 5, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#5a4a26'; ctx.lineWidth = 1.6; ctx.stroke();
    }
  }

  function paintHighlight(ctx) {
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        if (PATH_SET[r * COLS + c] || isBaseCell(c, r)) continue;
        var x = c * CELL, y = r * CELL;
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
    ctx.fillStyle = 'rgba(255,255,255,.14)';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.stroke();
    ctx.restore();
  }

  /* ── 타워 그리기 ───────────────────────────────── */
  function drawTowerShape(ctx, t, simTime) {
    var def = TOWER_DEFS[t.type];
    var lvl = Math.max(1, Math.min(3, t.level || 1));
    var recoil = t.recoil || 0;
    var flash = t.flash || 0;
    var time = simTime || 0;
    var seed = t.id || 0;

    ctx.save();
    ctx.translate(t.x, t.y);

    // Lv3 오라
    if (lvl >= 3) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var pa = 0.5 + 0.5 * Math.sin(time * 4 + seed);
      ctx.globalAlpha = 0.26 + pa * 0.2;
      var auraR = 26 + pa * 5;
      var ag = ctx.createRadialGradient(0, 2, 4, 0, 2, auraR);
      ag.addColorStop(0, def.light);
      ag.addColorStop(0.55, def.color);
      ag.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ag;
      ctx.beginPath(); ctx.arc(0, 2, auraR, 0, TAU); ctx.fill();
      ctx.restore();
    }

    // 드롭 섀도
    ctx.fillStyle = 'rgba(10,18,50,.32)';
    ctx.beginPath(); ctx.ellipse(2, 12, 17, 7, 0, 0, TAU); ctx.fill();

    // 공용 받침대
    ctx.fillStyle = '#1a2757';
    ctx.beginPath(); ctx.ellipse(0, 8, 16, 7, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#3d4f92';
    rr(ctx, -16, 4, 32, 6, 4); ctx.fill();
    var bg = ctx.createLinearGradient(-16, 0, 16, 0);
    bg.addColorStop(0, '#7189e0'); bg.addColorStop(0.5, '#4054a8'); bg.addColorStop(1, '#26357a');
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.ellipse(0, 4, 16, 7, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.ellipse(0, 4, 15, 6.4, 0, 0, TAU); ctx.stroke();
    if (lvl >= 2) {
      ctx.strokeStyle = lvl >= 3 ? '#ffd166' : '#e3ecff';
      ctx.lineWidth = lvl >= 3 ? 2.4 : 1.7;
      ctx.beginPath(); ctx.ellipse(0, 4, 12.5, 5.2, 0, 0, TAU); ctx.stroke();
    }

    if (t.type === 'infantry') {
      // 모래주머니 참호
      for (var sb = 0; sb < 10; sb++) {
        var a = sb / 10 * TAU;
        ctx.fillStyle = sb % 2 ? '#c9a86a' : '#b8955a';
        ctx.beginPath(); ctx.ellipse(Math.cos(a) * 11, 4 + Math.sin(a) * 5.4, 5, 3.4, a, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#5a4a26'; ctx.lineWidth = 1.3; ctx.stroke();
      }
      // 두 번째 사수 (Lv3)
      if (lvl >= 3) {
        ctx.fillStyle = '#3f6212';
        rr(ctx, -12, -4, 8, 9, 3); ctx.fill();
        ctx.fillStyle = '#84cc16';
        ctx.beginPath(); ctx.arc(-8, -6, 4.4, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#14210a'; ctx.lineWidth = 1.4; ctx.stroke();
      }
      // 사수 몸통 · 헬멧
      ctx.fillStyle = lvl >= 2 ? '#3f6212' : '#4d7c0f';
      rr(ctx, -7, -9, 14, 14, 6); ctx.fill();
      ctx.strokeStyle = '#14210a'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = '#65a30d';
      ctx.beginPath(); ctx.arc(0, -12, 6.8, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#14210a'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = '#3f6212';
      ctx.beginPath(); ctx.arc(0, -12.5, 6.8, Math.PI, TAU); ctx.fill();
      // 회전 소총
      ctx.save();
      ctx.rotate(t.angle || 0);
      var rc = recoil * 2.2;
      ctx.fillStyle = '#28303f';
      rr(ctx, 1 - rc, 1, 24, 4.4, 2); ctx.fill();
      ctx.fillStyle = '#0f172a';
      rr(ctx, 22 - rc, 0.4, 6, 5.6, 1.5); ctx.fill();
      if (flash > 0.3) drawMuzzle(ctx, 31 - rc, 3.2, 7, '#fff3b0');
      ctx.restore();
    } else if (t.type === 'atgm') {
      // 무릎 사수
      ctx.fillStyle = '#9a3412';
      rr(ctx, -8, -8, 14, 13, 5); ctx.fill();
      ctx.strokeStyle = '#3a1204'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath(); ctx.arc(0, -11, 6, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#3a1204'; ctx.lineWidth = 1.8; ctx.stroke();
      // 발사관
      ctx.save();
      ctx.rotate(t.angle || 0);
      var rc2 = recoil * 5;
      ctx.fillStyle = '#374151';
      rr(ctx, -10 - rc2, -4.2, 36, 8.4, 3); ctx.fill();
      ctx.strokeStyle = '#0b1120'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(26 - rc2, -4);
      ctx.lineTo(34 - rc2, 0);
      ctx.lineTo(26 - rc2, 4);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 1.4; ctx.stroke();
      if (lvl >= 2) { ctx.fillStyle = '#fbbf24'; ctx.fillRect(6 - rc2, -4.2, 4, 8.4); }
      if (flash > 0.3) drawMuzzle(ctx, 37 - rc2, 0, 9, '#ffd08a');
      ctx.restore();
    } else if (t.type === 'tank') {
      ctx.save();
      ctx.rotate(t.angle || 0);
      // 궤도
      ctx.fillStyle = '#1f2937';
      rr(ctx, -15, -12, 30, 7, 3); ctx.fill();
      rr(ctx, -15, 5, 30, 7, 3); ctx.fill();
      ctx.fillStyle = '#4b5563';
      for (var w = 0; w < 4; w++) {
        ctx.beginPath(); ctx.arc(-10.5 + w * 7, -8.5, 2, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(-10.5 + w * 7, 8.5, 2, 0, TAU); ctx.fill();
      }
      // 차체
      var hullG = ctx.createLinearGradient(0, -9, 0, 9);
      hullG.addColorStop(0, lvl >= 3 ? '#7dd3fc' : '#60c8f8');
      hullG.addColorStop(1, lvl >= 3 ? '#0284c7' : '#1d7fb8');
      ctx.fillStyle = hullG;
      rr(ctx, -13, -8, 26, 16, 4); ctx.fill();
      ctx.strokeStyle = '#0c2a44'; ctx.lineWidth = 2; ctx.stroke();
      // 포탑
      ctx.fillStyle = lvl >= 3 ? '#bae6fd' : '#8ad8fa';
      ctx.beginPath(); ctx.arc(0, 0, 7.5, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#0c2a44'; ctx.lineWidth = 2; ctx.stroke();
      // 포신
      var rc3 = recoil * 4.5;
      ctx.fillStyle = '#1e293b';
      rr(ctx, 5 - rc3, -2.6, 24, 5.2, 2); ctx.fill();
      ctx.fillStyle = '#0f172a';
      rr(ctx, 26 - rc3, -4, 5, 8, 2); ctx.fill();
      if (flash > 0.3) drawMuzzle(ctx, 34 - rc3, 0, 10, '#ffe9a8');
      ctx.restore();
    } else if (t.type === 'artillery') {
      ctx.save();
      ctx.rotate(t.angle || 0);
      // 차대
      ctx.fillStyle = '#6d28d9';
      rr(ctx, -15, -9, 26, 18, 5); ctx.fill();
      ctx.strokeStyle = '#2b1658'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#ddd6fe';
      rr(ctx, -13, -5, 8, 7, 2); ctx.fill();
      // 바퀴
      ctx.fillStyle = '#1f2937';
      for (var ar = 0; ar < 3; ar++) { ctx.beginPath(); ctx.arc(-9 + ar * 8, 10, 3.4, 0, TAU); ctx.fill(); }
      // 곡사포신
      var rc4 = recoil * 6;
      var barrelG = ctx.createLinearGradient(0, -4, 0, 4);
      barrelG.addColorStop(0, '#e9d5ff'); barrelG.addColorStop(1, '#8b5cf6');
      ctx.fillStyle = barrelG;
      rr(ctx, 3 - rc4, -3.6, 36, 7.2, 3); ctx.fill();
      ctx.strokeStyle = '#2b1658'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#4c1d95';
      rr(ctx, 34 - rc4, -5.5, 7, 11, 2); ctx.fill();
      if (flash > 0.3) drawMuzzle(ctx, 45 - rc4, 0, 12, '#f3e8ff');
      ctx.restore();
    } else if (t.type === 'mlrs') {
      ctx.save();
      ctx.rotate(t.angle || 0);
      // 트럭
      ctx.fillStyle = '#9d174d';
      rr(ctx, -16, -8, 26, 16, 4); ctx.fill();
      ctx.strokeStyle = '#3d0a21'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#fbcfe8';
      rr(ctx, -14, -5, 7, 7, 2); ctx.fill();
      ctx.fillStyle = '#1f2937';
      for (var mr = 0; mr < 3; mr++) { ctx.beginPath(); ctx.arc(-11 + mr * 8, 9, 3.4, 0, TAU); ctx.fill(); }
      // 로켓 발사대 (3 × 3 튜브)
      ctx.fillStyle = '#ec4899';
      rr(ctx, -3, -10, 21, 20, 3); ctx.fill();
      ctx.strokeStyle = '#3d0a21'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#1f1124';
      for (var tr = 0; tr < 3; tr++) {
        for (var tc = 0; tc < 3; tc++) {
          ctx.beginPath(); ctx.arc(1.5 + tr * 6, -6 + tc * 6, 2, 0, TAU); ctx.fill();
        }
      }
      if (t.salvoLeft > 0) {
        ctx.fillStyle = '#ffe27a';
        for (var tf = 0; tf < 3; tf++) {
          ctx.beginPath();
          ctx.moveTo(18, -6 + tf * 6 - 2.4);
          ctx.lineTo(26 + Math.sin(time * 40 + tf) * 3, -6 + tf * 6);
          ctx.lineTo(18, -6 + tf * 6 + 2.4);
          ctx.closePath(); ctx.fill();
        }
      }
      ctx.restore();
    } else if (t.type === 'laser') {
      // 기둥
      var pil = ctx.createLinearGradient(-8, 0, 8, 0);
      pil.addColorStop(0, '#a5f3fc'); pil.addColorStop(0.5, '#22d3ee'); pil.addColorStop(1, '#0e7490');
      ctx.fillStyle = pil;
      rr(ctx, -8, -13, 16, 19, 4); ctx.fill();
      ctx.strokeStyle = '#083344'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#cffafe';
      rr(ctx, -6, -15, 12, 5, 2); ctx.fill();
      // 방출기 헤드
      ctx.save();
      ctx.rotate(t.angle || 0);
      ctx.fillStyle = '#155e75';
      rr(ctx, -5, -6.5, 17, 13, 4); ctx.fill();
      ctx.strokeStyle = '#083344'; ctx.lineWidth = 2; ctx.stroke();
      var pulse = 0.6 + 0.4 * Math.sin(time * 8 + seed);
      ctx.fillStyle = 'rgba(165,243,252,' + pulse.toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(12, 0, 4.6, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#083344'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.restore();
    } else if (t.type === 'sam') {
      // 벙커
      var sg = ctx.createLinearGradient(0, -10, 0, 10);
      sg.addColorStop(0, '#fde047'); sg.addColorStop(1, '#ca8a04');
      ctx.fillStyle = sg;
      rr(ctx, -12, -9, 24, 19, 4); ctx.fill();
      ctx.strokeStyle = '#422006'; ctx.lineWidth = 2; ctx.stroke();
      // 발사대
      ctx.save();
      ctx.rotate(t.angle || 0);
      ctx.fillStyle = '#92400e';
      rr(ctx, -4, -9, 9, 18, 2); ctx.fill();
      var mcount = Math.min(4, lvl + 1);
      for (var mi = 0; mi < mcount; mi++) {
        var my = -7.5 + mi * (15 / Math.max(1, mcount - 1));
        ctx.fillStyle = '#f8fafc';
        rr(ctx, 4, my - 2, 22, 4, 2); ctx.fill();
        ctx.strokeStyle = '#334155'; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.moveTo(26, my - 2); ctx.lineTo(32, my); ctx.lineTo(26, my + 2); ctx.closePath(); ctx.fill();
      }
      if (flash > 0.3) drawMuzzle(ctx, 34, 0, 11, '#ffe9a8');
      ctx.restore();
      // 소형 레이더 접시
      ctx.save();
      ctx.translate(-10, -10);
      ctx.rotate(time * 1.6 + seed);
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath(); ctx.ellipse(0, 0, 6, 2.6, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#422006'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  /* ── 적군 그리기 ───────────────────────────────── */
  function drawHpBar(ctx, e) {
    if (e.hp >= e.maxHp && e.type !== 'boss') return;
    var w = Math.max(22, e.r * 2 + 6), h = 4;
    var x = e.x - w / 2, y = e.y - e.r - 16;
    ctx.fillStyle = 'rgba(10,16,40,.72)';
    rr(ctx, x - 1.5, y - 1.5, w + 3, h + 3, 3); ctx.fill();
    var ratio = clamp(e.hp / e.maxHp, 0, 1);
    ctx.fillStyle = ratio > 0.5 ? '#4ade80' : ratio > 0.25 ? '#facc15' : '#f87171';
    rr(ctx, x, y, w * ratio, h, 2); ctx.fill();
  }

  function drawEnemy(ctx, e, simTime) {
    var time = simTime || 0;
    var def = ENEMY_TYPES[e.type];
    var hit = e.hitFlash > 0;

    // 그림자
    ctx.save();
    ctx.fillStyle = 'rgba(10,18,50,.25)';
    var sh = e.type === 'drone' || e.type === 'heli' ? 1.3 : 1;
    ctx.beginPath(); ctx.ellipse(e.x + 2, e.y + 10 * sh, e.r * 0.95, e.r * 0.4, 0, 0, TAU); ctx.fill();
    ctx.restore();

    ctx.save();
    if (e.type === 'rifle') {
      ctx.translate(e.x, e.y);
      var bob = Math.sin(time * 9 + e.id) * 1.4;
      // 다리
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(-4.5, 0, 3.4, 10);
      ctx.fillRect(1.1, 0, 3.4, 10);
      // 몸통
      ctx.fillStyle = hit ? '#ffffff' : '#dc2626';
      rr(ctx, -6.5, -8 + bob * 0.3, 13, 12, 3); ctx.fill();
      ctx.strokeStyle = '#450a0a'; ctx.lineWidth = 1.5; ctx.stroke();
      // 헬멧
      ctx.fillStyle = hit ? '#ffffff' : '#991b1b';
      ctx.beginPath(); ctx.arc(0, -11 + bob * 0.3, 5.6, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#450a0a'; ctx.lineWidth = 1.5; ctx.stroke();
      // 소총
      var dir = Math.cos(e.angle) >= 0 ? 1 : -1;
      ctx.strokeStyle = '#1f2937'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(dir * 2, -3); ctx.lineTo(dir * 12, -1); ctx.stroke();
      ctx.lineCap = 'butt';
    } else if (e.type === 'apc' || e.type === 'tank' || e.type === 'boss') {
      ctx.translate(e.x, e.y);
      ctx.rotate(e.angle);
      var sc = e.type === 'boss' ? 1.45 : e.type === 'tank' ? 1.08 : 0.95;
      ctx.scale(sc, sc);
      // 궤도/바퀴
      ctx.fillStyle = '#1f2937';
      if (e.type === 'apc') {
        rr(ctx, -16, -10, 32, 6, 2.5); ctx.fill();
        rr(ctx, -16, 4, 32, 6, 2.5); ctx.fill();
        ctx.fillStyle = '#4b5563';
        for (var aw = 0; aw < 4; aw++) {
          ctx.beginPath(); ctx.arc(-11 + aw * 7.4, -7, 2.2, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.arc(-11 + aw * 7.4, 7, 2.2, 0, TAU); ctx.fill();
        }
      } else {
        rr(ctx, -19, -12, 38, 7.5, 3); ctx.fill();
        rr(ctx, -19, 4.5, 38, 7.5, 3); ctx.fill();
        ctx.fillStyle = '#4b5563';
        for (var tw = 0; tw < 5; tw++) {
          ctx.beginPath(); ctx.arc(-14 + tw * 7, -8.2, 2.3, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.arc(-14 + tw * 7, 8.2, 2.3, 0, TAU); ctx.fill();
        }
      }
      if (e.type === 'boss') {
        ctx.fillStyle = 'rgba(251,191,36,' + (0.25 + 0.15 * Math.sin(time * 6 + e.id)).toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(0, 0, 22, 0, TAU); ctx.fill();
      }
      // 차체
      var hullC = hit ? '#ffffff' : (e.type === 'boss' ? '#b45309' : e.type === 'tank' ? '#991b1b' : '#b91c1c');
      ctx.fillStyle = hullC;
      rr(ctx, -16, -8, 32, 16, 4); ctx.fill();
      ctx.strokeStyle = '#3b0707'; ctx.lineWidth = 2; ctx.stroke();
      // 위장 무늬
      ctx.fillStyle = 'rgba(0,0,0,.18)';
      rr(ctx, -10, -5, 8, 5, 2); ctx.fill();
      rr(ctx, 4, 1, 9, 5, 2); ctx.fill();
      // 포탑
      ctx.fillStyle = hit ? '#ffffff' : (e.type === 'boss' ? '#f59e0b' : e.type === 'tank' ? '#ef4444' : '#f87171');
      ctx.beginPath();
      if (e.type === 'boss') ctx.arc(0, 0, 10.5, 0, TAU);
      else ctx.arc(0, 0, e.type === 'tank' ? 8 : 5.5, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#3b0707'; ctx.lineWidth = 2; ctx.stroke();
      // 포신
      ctx.fillStyle = '#1f2937';
      if (e.type === 'boss') {
        rr(ctx, 6, -5, 26, 4, 1.5); ctx.fill();
        rr(ctx, 6, 1, 26, 4, 1.5); ctx.fill();
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath(); ctx.arc(-2, 0, 3, 0, TAU); ctx.fill();
      } else {
        rr(ctx, 4, -2.4, e.type === 'tank' ? 22 : 15, 4.8, 2); ctx.fill();
      }
    } else if (e.type === 'drone') {
      var hov = Math.sin(time * 5 + e.id) * 2.5;
      ctx.translate(e.x, e.y - 12 + hov);
      // X 팔
      ctx.strokeStyle = '#374151'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-9, -6); ctx.lineTo(9, 6);
      ctx.moveTo(-9, 6); ctx.lineTo(9, -6);
      ctx.stroke();
      // 회전 로터
      var spin = (time * 26 + e.id) % Math.PI;
      ctx.fillStyle = 'rgba(210,225,255,.55)';
      for (var rd = 0; rd < 4; rd++) {
        var rx2 = (rd < 2 ? -9 : 9), ry2 = (rd % 2 === 0 ? -6 : 6);
        ctx.beginPath(); ctx.ellipse(rx2, ry2, 5 * Math.abs(Math.cos(spin)) + 1.5, 2, 0, 0, TAU); ctx.fill();
      }
      // 몸체
      ctx.fillStyle = hit ? '#ffffff' : '#e11d48';
      ctx.beginPath(); ctx.arc(0, 0, 5.6, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#450a0a'; ctx.lineWidth = 1.8; ctx.stroke();
      // 점멸등
      if ((time * 4 + e.id) % 1 < 0.5) {
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, TAU); ctx.fill();
      }
    } else if (e.type === 'heli') {
      var hovh = Math.sin(time * 3 + e.id) * 2;
      ctx.translate(e.x, e.y - 15 + hovh);
      var flip = Math.cos(e.angle) >= 0 ? 1 : -1;
      ctx.scale(flip, 1);
      // 꼬리
      ctx.fillStyle = hit ? '#ffffff' : '#7f1d1d';
      rr(ctx, -20, -2.5, 15, 5, 2); ctx.fill();
      ctx.strokeStyle = '#450a0a'; ctx.lineWidth = 1.5; ctx.stroke();
      // 꼬리 로터
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      ctx.beginPath(); ctx.ellipse(-20, 0, 1.8, 6 * Math.abs(Math.cos(time * 30 + e.id)), 0, 0, TAU); ctx.fill();
      // 동체
      ctx.fillStyle = hit ? '#ffffff' : '#b91c1c';
      ctx.beginPath(); ctx.ellipse(0, 0, 11.5, 7.2, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#450a0a'; ctx.lineWidth = 2; ctx.stroke();
      // 콕핏
      ctx.fillStyle = '#7dd3fc';
      ctx.beginPath(); ctx.ellipse(5.5, -1, 5, 3.6, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#0c2a44'; ctx.lineWidth = 1.4; ctx.stroke();
      // 메인 로터
      var sp = Math.cos(time * 30 + e.id);
      ctx.strokeStyle = '#111827'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-16 * sp, -10); ctx.lineTo(16 * sp, -10); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-3 * sp, -12); ctx.lineTo(3 * sp, -8); ctx.stroke();
      ctx.lineCap = 'butt';
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(-1.5, -12, 3, 5);
      // 무장 포드
      ctx.fillStyle = '#4b5563';
      rr(ctx, -5, 4, 10, 3, 1.5); ctx.fill();
    }
    ctx.restore();

    drawHpBar(ctx, e);
    if (e.hitFlash > 0 && e.type !== 'rifle') {
      ctx.save();
      ctx.globalAlpha = clamp(e.hitFlash * 8, 0, 0.45);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r * 1.1, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }

  /* ── 게임 정의 ─────────────────────────────────── */
  Arcade.register({
    id: 'tower',
    title: '현대 타워 디펜스',
    emoji: '🛡️',
    theme: 'td',
    tags: ['전략', '디펜스', '현대전'],
    desc: '지그재그로 길어진 와이드 전장에서 보병 · 미사일병 · 탱크 · 자주포 · MLRS · 레이저 · 유도 미사일로 군사기지를 지켜라!',
    bestKey: BEST_KEY,
    formatBest: function (v) { return '웨이브 ' + v; },
    guide:
      '<h2>게임 방법</h2>' +
      '<ul>' +
        '<li>아래 <strong>상점에서 타워를 고른 뒤 초록색 빈 칸</strong>을 눌러 설치하세요. 아스팔트 길과 군사기지 위에는 지을 수 없어요.</li>' +
        '<li>설치한 타워를 누르면 <strong>업그레이드</strong>(최대 Lv.3)하거나 <strong>판매</strong>할 수 있어요.</li>' +
        '<li>적은 왼쪽 위 초소에서 출발해 <strong>지그재그로 긴 길</strong>을 달려 오른쪽 아래 <strong>군사기지(HQ)</strong>로 들어옵니다. 기지에 닿으면 라이프가 줄고 0이 되면 게임 오버!</li>' +
        '<li><strong>타워 7종</strong>: 🪖 보병(속사) · 🚀 미사일병(장갑 추가 피해) · 🛞 탱크(단일·소형 폭발) · 💣 자주포(초장거리 곡사·큰 폭발) · 🚚 MLRS(다연장 로켓 일제 사격) · ⚡ 레이저(관통 지속 빔) · 🛰️ 유도 미사일(고화력 유도탄 세례).</li>' +
        '<li><strong>적 6종</strong>: 적 보병 · 장갑차 · 자폭 드론 · 공격 헬기 · 적 전차, 그리고 5웨이브마다 <strong>메가 탱크 보스</strong>가 등장합니다.</li>' +
        '<li>웨이브를 막아내면 골드 보너스를 받아요. 최고 웨이브 기록에 도전해 보세요!</li>' +
      '</ul>' +
      '<p>PC에서는 <span class="kbd">1</span>~<span class="kbd">7</span> 타워 선택 · <span class="kbd">Space</span> 웨이브 시작 · <span class="kbd">F</span> 배속 전환 · <span class="kbd">Esc</span> 선택 해제 · <span class="kbd">U</span> 업그레이드.</p>',

    mount: function (root) {
      var shopHtml = '';
      for (var oi = 0; oi < TOWER_ORDER.length; oi++) {
        var td = TOWER_DEFS[TOWER_ORDER[oi]];
        shopHtml +=
          '<button class="td-shop-btn" type="button" data-tower="' + TOWER_ORDER[oi] + '" aria-pressed="false">' +
            '<span class="ts-icon" aria-hidden="true">' + td.icon + '</span><span class="ts-name">' + td.name + '</span><span class="ts-cost">' + td.cost + 'G</span>' +
          '</button>';
      }

      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🛡️ 현대 타워 디펜스</h1>' +
              '<p class="sub">지그재그 전장을 뚫고 오는 현대전 적들로부터 군사기지를 지켜라!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">골드</span><span class="val" id="td-gold">180</span></div>' +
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
              '<canvas class="td-canvas" id="td-canvas" width="960" height="600" role="img" aria-label="현대 타워 디펜스 게임 화면"></canvas>' +
              '<div class="td-toast" id="td-toast" role="status" aria-live="polite"></div>' +
              '<div class="result-overlay" id="td-overlay" role="dialog" aria-label="게임 결과">' +
                '<h3>기지 함락</h3>' +
                '<p id="td-overp"></p>' +
                '<div class="new-record" id="td-newrec" hidden>🏆 새 기록!</div>' +
                '<div class="ov-actions"><button class="btn primary" type="button" id="td-retry">다시 도전</button></div>' +
              '</div>' +
            '</div>' +
            '<div class="td-shop" id="td-shop" role="group" aria-label="타워 선택">' + shopHtml + '</div>' +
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
        gold: 180,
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
      function validCell(c, r) {
        if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return false;
        if (PATH_SET[r * COLS + c]) return false;
        if (isBaseCell(c, r)) return false;
        return true;
      }

      function showToast(msg) {
        toastEl.textContent = msg;
        toastEl.classList.add('show');
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 1500);
      }

      function addEffect(type, x, y, radius, color) {
        var life = type === 'ring' ? 0.45 : type === 'boom' ? 0.34 : type === 'burst' ? 0.24 : type === 'smoke' ? 0.55 : type === 'flash' ? 0.12 : 0.16;
        state.effects.push({ type: type, x: x, y: y, r: radius, color: color, age: 0, life: life });
        if (state.effects.length > 420) state.effects.splice(0, state.effects.length - 420);
      }
      function addFloat(x, y, text, color) {
        state.floats.push({ x: x, y: y, text: text, color: color, age: 0, life: 0.9 });
      }

      function statsText(type, st) {
        if (type === 'infantry') return '공격 ' + st.damage + ' · 사거리 ' + st.range + ' · 연사 ' + st.cd + '초';
        if (type === 'atgm') return '피해 ' + st.damage + ' (장갑 ×' + st.armorBonus + ') · 폭발 ' + st.splash + ' · 사거리 ' + st.range;
        if (type === 'tank') return '피해 ' + st.damage + ' · 폭발 ' + st.splash + ' · 사거리 ' + st.range;
        if (type === 'artillery') return '피해 ' + st.damage + ' · 폭발 ' + st.splash + ' · 사거리 ' + st.range;
        if (type === 'mlrs') return '로켓 ' + st.rockets + '발 × ' + st.damage + ' · 폭발 ' + st.splash + ' · 사거리 ' + st.range;
        if (type === 'laser') return '초당 ' + st.dps + ' 관통 빔 · 사거리 ' + st.range;
        if (type === 'sam') return '유도탄 ' + st.missiles + '발 × ' + st.damage + ' · 폭발 ' + st.splash + ' · 사거리 ' + st.range;
        return '';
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
          waveBtn.textContent = '기지 함락';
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
        selStatsEl.textContent = statsText(t.type, st);
        updateHud();
      }

      function refreshStatusText() {
        var txt;
        if (state.status === 'over') {
          txt = '기지 함락 — 군사기지가 적에게 점령됐어요';
        } else if (state.status === 'wave') {
          var remain = (state.spawnEvents.length - state.spawnIdx) + state.enemies.length;
          txt = '웨이브 ' + state.wave + ' 진행 중 · 남은 적 ' + remain + '기';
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
        var hp = Math.round(def.hp * Math.pow(1.21, state.wave - 1));
        var dx = -30, dy = 60;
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
          x: dx,
          y: dy,
          angle: 0,
          hitFlash: 0,
          dead: false
        });
      }

      function damageEnemy(e, dmg, silent) {
        if (e.dead) return;
        e.hp -= dmg;
        if (!silent) e.hitFlash = 0.08;
        else e.hitFlash = Math.max(e.hitFlash, 0.03);
        if (e.hp <= 0) {
          e.dead = true;
          state.gold += e.gold;
          addFloat(e.x, e.y - e.r - 6, '+' + e.gold + 'G', '#fde047');
          addEffect('burst', e.x, e.y, e.r + 10, ENEMY_TYPES[e.type].color);
          if (e.type === 'boss') {
            addEffect('boom', e.x, e.y, 70, 'rgba(251,146,60,.8)');
            addEffect('ring', e.x, e.y, 90, 'rgba(255,220,150,.95)');
          }
          updateHud();
        }
      }

      function splashDamage(x, y, radius, dmg, armorBonus) {
        for (var i = 0; i < state.enemies.length; i++) {
          var e = state.enemies[i];
          if (e.dead) continue;
          var d = Math.hypot(e.x - x, e.y - y);
          if (d <= radius + e.r * 0.5) {
            var val = dmg;
            if (armorBonus && ENEMY_TYPES[e.type].armored) val *= armorBonus;
            damageEnemy(e, val);
          }
        }
      }

      function launchMlrsRocket(t, st, target) {
        var spread = 34;
        var tx = target.x + rnd(-spread, spread);
        var ty = target.y + rnd(-spread, spread);
        var dist = Math.hypot(tx - t.x, ty - t.y);
        state.projectiles.push({
          type: 'mlrs', sx: t.x, sy: t.y, x: t.x, y: t.y, tx: tx, ty: ty,
          t: 0, dur: Math.max(0.45, Math.min(1.1, dist / 320)), arcH: 60 + dist * 0.12,
          damage: st.damage, splash: st.splash, dead: false
        });
        addEffect('flash', t.x, t.y, 12, '#ffe27a');
        addEffect('smoke', t.x, t.y, 8, 'rgba(230,232,240,.7)');
      }

      function launchSamMissile(t, st, target, slot) {
        var ang = (t.angle || 0) + (slot % 2 === 0 ? -0.35 : 0.35);
        state.projectiles.push({
          type: 'sam', x: t.x + Math.cos(ang) * 12, y: t.y + Math.sin(ang) * 12,
          target: target, tx: target.x, ty: target.y,
          angle: ang, speed: 300, turn: 5.2,
          damage: st.damage, splash: st.splash, trail: 0, dead: false
        });
        addEffect('flash', t.x + Math.cos(ang) * 12, t.y + Math.sin(ang) * 12, 12, '#fff3b0');
      }

      function fireTower(t, st, target) {
        if (t.type === 'infantry') {
          state.projectiles.push({
            type: 'bullet', x: t.x + Math.cos(t.angle) * 16, y: t.y + Math.sin(t.angle) * 16,
            target: target, speed: 780, damage: st.damage, angle: t.angle, dead: false
          });
          addEffect('flash', t.x + Math.cos(t.angle) * 22, t.y + Math.sin(t.angle) * 22, 7, '#fff3b0');
        } else if (t.type === 'atgm') {
          state.projectiles.push({
            type: 'rocket', x: t.x + Math.cos(t.angle) * 14, y: t.y + Math.sin(t.angle) * 14,
            target: target, tx: target.x, ty: target.y,
            angle: t.angle, speed: 320, turn: 4.6, trail: 0,
            damage: st.damage, splash: st.splash, armorBonus: st.armorBonus, dead: false
          });
        } else if (t.type === 'tank') {
          state.projectiles.push({
            type: 'shell', x: t.x + Math.cos(t.angle) * 18, y: t.y + Math.sin(t.angle) * 18,
            target: target, tx: target.x, ty: target.y,
            angle: t.angle, speed: 600, trail: 0,
            damage: st.damage, splash: st.splash, dead: false
          });
          addEffect('flash', t.x + Math.cos(t.angle) * 32, t.y + Math.sin(t.angle) * 32, 11, '#ffe9a8');
        } else if (t.type === 'artillery') {
          var d = Math.hypot(target.x - t.x, target.y - t.y);
          // 약간 예측 사격 (이동 방향으로 살짝 앞)
          var lead = Math.min(40, d * 0.12) * ((ENEMY_TYPES[target.type].speed) / 105);
          var tx = target.x + Math.cos(target.angle) * lead;
          var ty = target.y + Math.sin(target.angle) * lead;
          state.projectiles.push({
            type: 'arty', sx: t.x, sy: t.y, x: t.x, y: t.y, tx: tx, ty: ty,
            t: 0, dur: Math.max(0.45, Math.min(1.15, d / 300)), arcH: 110 + d * 0.14,
            damage: st.damage, splash: st.splash, dead: false
          });
          addEffect('flash', t.x + Math.cos(t.angle) * 36, t.y + Math.sin(t.angle) * 36, 15, '#f3e8ff');
        } else if (t.type === 'mlrs') {
          t.salvoLeft = st.rockets;
          t.salvoTimer = 0;
          t.salvoTarget = target;
        } else if (t.type === 'sam') {
          t.missileLeft = st.missiles;
          t.missileTimer = 0;
          t.salvoTarget = target;
        }
      }

      /* ── 시뮬레이션 스텝 ─────────────────────────── */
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
          e.dist += e.speed * dt;
          if (e.hitFlash > 0) e.hitFlash -= dt;
          var p = pointAt(e.dist);
          e.x = p.x;
          e.y = p.y;
          e.angle = p.angle;
          if (e.dist >= PATH.total) {
            e.dead = true;
            state.lives = Math.max(0, state.lives - e.leak);
            addFloat(e.x - 10, e.y - 30, '-' + e.leak + ' 라이프', '#fca5a5');
            addEffect('ring', 800, 540, 46, 'rgba(255,90,90,.9)');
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

        // 타워 발사 · 레이저
        for (i = 0; i < state.towers.length; i++) {
          t = state.towers[i];
          var def = TOWER_DEFS[t.type];
          var st = def.levels[t.level - 1];
          if (t.cd > 0) t.cd -= dt;
          if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - dt * 4.5);
          if (t.flash > 0) t.flash = Math.max(0, t.flash - dt * 9);

          // 사거리 안에서 기지에 가장 가까운(진행이 앞선) 적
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

          if (t.type === 'laser') {
            if (target) {
              t.angle = angleLerp(t.angle || 0, Math.atan2(target.y - t.y, target.x - t.x), dt * 10);
            }
            var beamEnd = null;
            if (target) {
              var ca = Math.cos(t.angle), sa = Math.sin(t.angle);
              var reach = 0;
              for (var li = 0; li < state.enemies.length; li++) {
                var le = state.enemies[li];
                if (le.dead) continue;
                var lx = le.x - t.x, ly = le.y - t.y;
                var along = lx * ca + ly * sa;
                var perp = Math.abs(-lx * sa + ly * ca);
                if (along > 0 && along <= st.range + 12 && perp <= le.r + 5) {
                  damageEnemy(le, st.dps * dt, true);
                  if (along > reach) reach = along;
                }
              }
              if (reach > 0) beamEnd = Math.min(st.range, reach + 8);
              else beamEnd = Math.min(st.range, Math.hypot(target.x - t.x, target.y - t.y) + 6);
              t.beam = {
                x1: t.x + ca * 12, y1: t.y + sa * 12 - 3,
                x2: t.x + ca * beamEnd, y2: t.y + sa * beamEnd - 3
              };
            } else {
              t.beam = null;
            }
            continue;
          }

          if (target) {
            t.angle = angleLerp(t.angle || 0, Math.atan2(target.y - t.y, target.x - t.x), dt * 14);
            if (t.cd <= 0) {
              t.cd = st.cd;
              t.recoil = 1;
              t.flash = 1;
              fireTower(t, st, target);
            }
          } else if (t.cd < 0) {
            t.cd = 0;
          }

          // MLRS 일제 사격 진행
          if (t.type === 'mlrs' && t.salvoLeft > 0) {
            t.salvoTimer -= dt;
            if (t.salvoTimer <= 0) {
              var mt = t.salvoTarget;
              if (!mt || mt.dead) {
                // 새 표적: 사거리 내 아무 적
                mt = null;
                for (var mr = 0; mr < state.enemies.length; mr++) {
                  var me = state.enemies[mr];
                  if (!me.dead && Math.hypot(me.x - t.x, me.y - t.y) <= st.range + 20) { mt = me; break; }
                }
              }
              if (mt) {
                t.salvoTarget = mt;
                launchMlrsRocket(t, st, mt);
              } else {
                t.salvoLeft = 0;
              }
              t.salvoLeft--;
              t.salvoTimer = 0.085;
              t.recoil = 1;
            }
          }
          // 유도 미사일 연사 진행
          if (t.type === 'sam' && t.missileLeft > 0) {
            t.missileTimer -= dt;
            if (t.missileTimer <= 0) {
              var stg = t.salvoTarget;
              if (!stg || stg.dead) {
                stg = null;
                for (var sr = 0; sr < state.enemies.length; sr++) {
                  var se = state.enemies[sr];
                  if (!se.dead && Math.hypot(se.x - t.x, se.y - t.y) <= st.range + 20) { stg = se; break; }
                }
              }
              if (stg) {
                t.salvoTarget = stg;
                launchSamMissile(t, st, stg, t.missileLeft);
              } else {
                t.missileLeft = 0;
              }
              t.missileLeft--;
              t.missileTimer = 0.14;
              t.recoil = 1;
              t.flash = 1;
            }
          }
        }

        // 발사체
        for (i = 0; i < state.projectiles.length; i++) {
          var pr = state.projectiles[i];
          if (pr.dead) continue;

          if (pr.type === 'bullet') {
            var bt = pr.target;
            if (!bt || bt.dead) { pr.dead = true; continue; }
            var bdx = bt.x - pr.x, bdy = bt.y - pr.y;
            var bd = Math.hypot(bdx, bdy);
            var bmove = pr.speed * dt;
            if (bd <= bmove + 5) {
              damageEnemy(bt, pr.damage);
              addEffect('spark', bt.x, bt.y, 6, '#fde68a');
              pr.dead = true;
            } else {
              pr.x += (bdx / bd) * bmove;
              pr.y += (bdy / bd) * bmove;
              pr.angle = Math.atan2(bdy, bdx);
            }
          } else if (pr.type === 'rocket' || pr.type === 'sam') {
            // 유도탄 (미사일병 · 유도 미사일 기지)
            var rt = pr.target;
            if (rt && !rt.dead) { pr.tx = rt.x; pr.ty = rt.y; }
            var rdx = pr.tx - pr.x, rdy = pr.ty - pr.y;
            var rd = Math.hypot(rdx, rdy);
            pr.angle = angleLerp(pr.angle, Math.atan2(rdy, rdx), dt * pr.turn);
            var rmove = pr.speed * dt;
            pr.trail -= dt;
            if (pr.trail <= 0) {
              pr.trail = 0.035;
              addEffect('smoke', pr.x, pr.y, pr.type === 'sam' ? 5 : 4, 'rgba(226,232,240,.75)');
            }
            if (rd <= rmove + 8) {
              pr.dead = true;
              splashDamage(pr.tx, pr.ty, pr.splash, pr.damage, pr.armorBonus || 0);
              addEffect('boom', pr.tx, pr.ty, pr.splash * 0.8, 'rgba(251,146,60,.75)');
              addEffect('ring', pr.tx, pr.ty, pr.splash, 'rgba(255,220,150,.9)');
            } else {
              pr.x += Math.cos(pr.angle) * rmove;
              pr.y += Math.sin(pr.angle) * rmove;
            }
          } else if (pr.type === 'shell') {
            var shT = pr.target;
            if (shT && !shT.dead) { pr.tx = shT.x; pr.ty = shT.y; }
            var sdx = pr.tx - pr.x, sdy = pr.ty - pr.y;
            var sd = Math.hypot(sdx, sdy);
            var smove = pr.speed * dt;
            pr.angle = Math.atan2(sdy, sdx);
            pr.trail -= dt;
            if (pr.trail <= 0) {
              pr.trail = 0.03;
              addEffect('smoke', pr.x, pr.y, 3.5, 'rgba(226,232,240,.6)');
            }
            if (sd <= smove + 6) {
              pr.dead = true;
              splashDamage(pr.tx, pr.ty, pr.splash, pr.damage, 0);
              addEffect('boom', pr.tx, pr.ty, pr.splash * 0.72, 'rgba(251,146,60,.75)');
            } else {
              pr.x += (sdx / sd) * smove;
              pr.y += (sdy / sd) * smove;
            }
          } else if (pr.type === 'arty' || pr.type === 'mlrs') {
            pr.t += dt;
            var k = Math.min(1, pr.t / pr.dur);
            pr.x = pr.sx + (pr.tx - pr.sx) * k;
            pr.y = pr.sy + (pr.ty - pr.sy) * k;
            pr.h = Math.sin(k * Math.PI) * pr.arcH;
            if (k >= 1) {
              pr.dead = true;
              splashDamage(pr.tx, pr.ty, pr.splash, pr.damage, 0);
              addEffect('boom', pr.tx, pr.ty, pr.splash * (pr.type === 'arty' ? 0.82 : 0.7), 'rgba(251,146,60,.78)');
              addEffect('ring', pr.tx, pr.ty, pr.splash, 'rgba(255,220,150,.85)');
              for (var sm = 0; sm < (pr.type === 'arty' ? 5 : 3); sm++) {
                addEffect('smoke', pr.tx + rnd(-pr.splash * 0.4, pr.splash * 0.4), pr.ty + rnd(-pr.splash * 0.3, pr.splash * 0.3), 12, 'rgba(180,185,200,.6)');
              }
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

        // 웨이브 클리어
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
        overP.textContent = '웨이브 ' + state.wave + '에서 군사기지가 함락됐어요 · 모은 골드 ' + Arcade.fmtNumber(state.gold) + 'G';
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
        state.gold = 180;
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
          if (isBaseCell(cell.c, cell.r)) {
            showToast('군사기지 위에는 지을 수 없어요');
            return;
          }
          if (PATH_SET[idx]) {
            showToast('도로 위에는 지을 수 없어요');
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
            recoil: 0,
            flash: 0,
            salvoLeft: 0,
            salvoTimer: 0,
            missileLeft: 0,
            missileTimer: 0,
            beam: null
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

        if (key >= '1' && key <= '7') {
          toggleBuildMode(TOWER_ORDER[Number(key) - 1]);
        } else if (key === 'f' || key === 'F') { toggleSpeed(); }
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
      function drawBeams() {
        for (var i = 0; i < state.towers.length; i++) {
          var t = state.towers[i];
          if (!t.beam) continue;
          var b = t.beam;
          var pul = 0.75 + 0.25 * Math.sin(state.simTime * 30 + t.id);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.lineCap = 'round';
          ctx.strokeStyle = 'rgba(34,211,238,' + (0.32 * pul).toFixed(2) + ')';
          ctx.lineWidth = 15;
          ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
          ctx.strokeStyle = 'rgba(125,243,255,' + (0.8 * pul).toFixed(2) + ')';
          ctx.lineWidth = 6;
          ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
          var hg = ctx.createRadialGradient(b.x2, b.y2, 1, b.x2, b.y2, 16);
          hg.addColorStop(0, 'rgba(255,255,255,.95)');
          hg.addColorStop(0.4, 'rgba(125,243,255,.8)');
          hg.addColorStop(1, 'rgba(34,211,238,0)');
          ctx.fillStyle = hg;
          ctx.beginPath(); ctx.arc(b.x2, b.y2, 16, 0, TAU); ctx.fill();
          ctx.restore();
        }
      }

      function drawBaseDynamic(time) {
        // 회전 레이더 접시
        ctx.save();
        ctx.translate(816, 452);
        var ra = time * 1.8;
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath(); ctx.ellipse(0, 0, 13, 5, ra, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#1c2540'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#7df3ff';
        ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, TAU); ctx.fill();
        ctx.restore();
        // 경고등 점멸
        var bl = 0.4 + 0.6 * Math.abs(Math.sin(time * 3));
        ctx.fillStyle = 'rgba(255,80,80,' + bl.toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(874, 408, 4, 0, TAU); ctx.fill();
        // 지휘소 깃발
        ctx.strokeStyle = '#1c2540'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(842, 436); ctx.lineTo(842, 412); ctx.stroke();
        var wave = Math.sin(time * 4) * 3;
        ctx.fillStyle = '#ff5c5c';
        ctx.beginPath();
        ctx.moveTo(842, 412);
        ctx.quadraticCurveTo(852, 413 + wave, 864, 414);
        ctx.lineTo(862, 424);
        ctx.quadraticCurveTo(852, 423 + wave, 842, 424);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#1c2540'; ctx.lineWidth = 1.6; ctx.stroke();
        // 기지 표식
        ctx.fillStyle = 'rgba(28,37,64,.85)';
        rr(ctx, 812, 494, 70, 20, 6); ctx.fill();
        ctx.fillStyle = '#ffe27a';
        ctx.font = '900 11px ' + SANS_FONT;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('🛡️ 군사기지', 847, 505);
      }
      var SANS_FONT = '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';

      function draw() {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.globalAlpha = 1;
        ctx.drawImage(bgLayer, 0, 0, W, H);

        // 구름 그림자
        for (var cl = 0; cl < 3; cl++) {
          var clx = ((state.simTime * (10 + cl * 5) + cl * 320) % (W + 360)) - 180;
          var cly = 120 + cl * 190;
          ctx.fillStyle = 'rgba(20,30,90,.08)';
          ctx.beginPath(); ctx.ellipse(clx, cly, 130, 48, 0, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.ellipse(clx + 66, cly + 18, 76, 30, 0, 0, TAU); ctx.fill();
        }

        drawBaseDynamic(state.simTime);

        // 설치 가능 칸 하이라이트
        if (state.buildMode && state.status !== 'over') {
          ctx.save();
          ctx.globalAlpha = 0.68 + Math.sin(state.simTime * 5) * 0.26;
          ctx.drawImage(hlLayer, 0, 0, W, H);
          ctx.restore();
        }

        // 선택한 타워 사거리
        var selT = state.selectedTowerId ? findTower(state.selectedTowerId) : null;
        if (selT) {
          var selSt = TOWER_DEFS[selT.type].levels[selT.level - 1];
          drawRangeCircle(ctx, selT.x, selT.y, selSt.range, 'rgba(37,99,235,.9)');
        }

        // 마우스 호버 미리보기
        if (state.buildMode && state.status !== 'over' && state.hover) {
          var hc = state.hover;
          var hx = hc.c * CELL, hy = hc.r * CELL;
          var hdef = TOWER_DEFS[state.buildMode];
          var valid = validCell(hc.c, hc.r) && !towerAt(hc.c, hc.r);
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
            drawTowerShape(ctx, { x: hx + CELL / 2, y: hy + CELL / 2, type: state.buildMode, level: 1, angle: -Math.PI / 2 }, state.simTime);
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

        // 적
        var enemyOrder = state.enemies.slice().sort(function (a, b) { return a.y - b.y; });
        for (var j = 0; j < enemyOrder.length; j++) drawEnemy(ctx, enemyOrder[j], state.simTime);

        // 타워 (아래쪽이 위에 보이게)
        var towerOrder = state.towers.slice().sort(function (a, b) { return a.y - b.y; });
        for (var i = 0; i < towerOrder.length; i++) drawTowerShape(ctx, towerOrder[i], state.simTime);

        // 레이저 빔
        drawBeams();

        // 발사체
        for (var k = 0; k < state.projectiles.length; k++) {
          var pr = state.projectiles[k];
          if (pr.type === 'bullet') {
            var bx = pr.x, by = pr.y;
            ctx.save();
            ctx.translate(bx, by);
            ctx.rotate(pr.angle || 0);
            var tg = ctx.createLinearGradient(-22, 0, 4, 0);
            tg.addColorStop(0, 'rgba(253,230,138,0)'); tg.addColorStop(1, 'rgba(253,230,138,.95)');
            ctx.strokeStyle = tg; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(3, 0); ctx.stroke();
            ctx.fillStyle = '#fff7cc';
            ctx.beginPath(); ctx.arc(3, 0, 2.2, 0, TAU); ctx.fill();
            ctx.restore();
          } else if (pr.type === 'rocket' || pr.type === 'sam' || pr.type === 'shell') {
            var py = pr.y;
            var arc = 0;
            if (pr.type === 'shell') { // 살짝 포물선 느낌
              arc = 0;
            }
            ctx.save();
            ctx.translate(pr.x, py + arc);
            ctx.rotate(pr.angle || 0);
            // 추진 화염
            ctx.globalCompositeOperation = 'lighter';
            var fg = ctx.createRadialGradient(-10, 0, 1, -10, 0, 12);
            fg.addColorStop(0, 'rgba(255,248,210,.95)');
            fg.addColorStop(0.4, 'rgba(255,170,60,.85)');
            fg.addColorStop(1, 'rgba(255,90,20,0)');
            ctx.fillStyle = fg;
            ctx.beginPath(); ctx.arc(-10, 0, 12, 0, TAU); ctx.fill();
            ctx.globalCompositeOperation = 'source-over';
            if (pr.type === 'sam') {
              ctx.fillStyle = '#f8fafc';
              rr(ctx, -10, -2.6, 22, 5.2, 2.4); ctx.fill();
              ctx.fillStyle = '#ef4444';
              ctx.beginPath(); ctx.moveTo(12, -2.6); ctx.lineTo(18, 0); ctx.lineTo(12, 2.6); ctx.closePath(); ctx.fill();
              ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.2; ctx.stroke();
            } else if (pr.type === 'rocket') {
              ctx.fillStyle = '#475569';
              rr(ctx, -10, -3, 20, 6, 2.4); ctx.fill();
              ctx.fillStyle = '#ef4444';
              ctx.beginPath(); ctx.moveTo(10, -3); ctx.lineTo(16, 0); ctx.lineTo(10, 3); ctx.closePath(); ctx.fill();
              ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.2; ctx.stroke();
            } else {
              // tank shell
              ctx.fillStyle = '#1e293b';
              rr(ctx, -8, -2.6, 18, 5.2, 2); ctx.fill();
              ctx.fillStyle = '#fde68a';
              ctx.beginPath(); ctx.arc(10, 0, 3.2, 0, TAU); ctx.fill();
            }
            ctx.restore();
          } else if (pr.type === 'arty' || pr.type === 'mlrs') {
            // 착탄 지점 예고 링
            ctx.save();
            ctx.strokeStyle = pr.type === 'arty' ? 'rgba(255,120,80,.55)' : 'rgba(255,120,180,.45)';
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 5]);
            ctx.beginPath(); ctx.ellipse(pr.tx, pr.ty, pr.splash * 0.72, pr.splash * 0.4, 0, 0, TAU); ctx.stroke();
            ctx.restore();
            // 비행체 (공중 높이)
            var airY = pr.y - pr.h;
            ctx.fillStyle = 'rgba(10,18,50,.22)';
            ctx.beginPath(); ctx.ellipse(pr.x, pr.y + 2, 6, 2.6, 0, 0, TAU); ctx.fill();
            ctx.save();
            ctx.translate(pr.x, airY);
            ctx.rotate(Math.atan2(pr.ty - pr.sy, pr.tx - pr.sx));
            ctx.globalCompositeOperation = 'lighter';
            var fg2 = ctx.createRadialGradient(-10, 0, 1, -10, 0, 14);
            fg2.addColorStop(0, 'rgba(255,248,210,.95)');
            fg2.addColorStop(0.4, 'rgba(255,170,60,.85)');
            fg2.addColorStop(1, 'rgba(255,90,20,0)');
            ctx.fillStyle = fg2;
            ctx.beginPath(); ctx.arc(-10, 0, 14, 0, TAU); ctx.fill();
            ctx.globalCompositeOperation = 'source-over';
            if (pr.type === 'arty') {
              ctx.fillStyle = '#2f3550';
              rr(ctx, -10, -4, 20, 8, 3.5); ctx.fill();
              ctx.fillStyle = '#ff9f1c';
              ctx.beginPath(); ctx.moveTo(10, -4); ctx.lineTo(17, 0); ctx.lineTo(10, 4); ctx.closePath(); ctx.fill();
              ctx.strokeStyle = '#111827'; ctx.lineWidth = 1.4; ctx.stroke();
            } else {
              ctx.fillStyle = '#f9a8d4';
              rr(ctx, -9, -3, 17, 6, 2.5); ctx.fill();
              ctx.fillStyle = '#db2777';
              ctx.beginPath(); ctx.moveTo(8, -3); ctx.lineTo(14, 0); ctx.lineTo(8, 3); ctx.closePath(); ctx.fill();
              ctx.strokeStyle = '#500724'; ctx.lineWidth = 1.2; ctx.stroke();
            }
            ctx.restore();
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
            ctx.lineWidth = 1.5 + 4 * (1 - fk);
            ctx.beginPath(); ctx.ellipse(f.x, f.y + 4, rad, rad * 0.55, 0, 0, TAU); ctx.stroke();
          } else if (f.type === 'boom') {
            var br = Math.max(1, f.r * (0.45 + 0.55 * ease));
            var bgr = ctx.createRadialGradient(f.x - br * 0.2, f.y - br * 0.3, 1, f.x, f.y, br);
            bgr.addColorStop(0, 'rgba(255,255,240,.98)');
            bgr.addColorStop(0.35, 'rgba(255,214,90,.94)');
            bgr.addColorStop(0.7, 'rgba(255,120,30,.82)');
            bgr.addColorStop(1, 'rgba(255,60,20,0)');
            ctx.fillStyle = bgr;
            ctx.beginPath(); ctx.arc(f.x, f.y - 4, br, 0, TAU); ctx.fill();
            ctx.strokeStyle = 'rgba(255,220,150,.9)';
            ctx.lineWidth = 3 * (1 - fk) + 1;
            ctx.beginPath(); ctx.ellipse(f.x, f.y + 5, rad, rad * 0.5, 0, 0, TAU); ctx.stroke();
            for (var sp = 0; sp < 7; sp++) {
              var sa = sp * 0.9 + f.age * 12;
              var sd = rad * (0.5 + (sp % 3) * 0.3);
              ctx.fillStyle = sp % 2 ? '#ffe27a' : '#ff9f1c';
              ctx.beginPath(); ctx.arc(f.x + Math.cos(sa) * sd, f.y - 4 + Math.sin(sa) * sd * 0.8, 2.8 * (1 - fk), 0, TAU); ctx.fill();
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
          } else if (f.type === 'smoke') {
            var sr = f.r * (0.6 + fk * 1.6);
            ctx.fillStyle = f.color;
            ctx.globalAlpha = (1 - fk) * 0.55;
            ctx.beginPath(); ctx.arc(f.x + Math.sin(f.age * 20 + f.x) * 3, f.y - fk * 10, sr, 0, TAU); ctx.fill();
          } else if (f.type === 'flash') {
            drawMuzzle(ctx, f.x, f.y, f.r * (1.2 - fk * 0.4), f.color);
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
          ctx.font = 'bold 15px Pretendard, -apple-system, "Malgun Gothic", sans-serif';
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
