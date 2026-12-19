/* 동구 아케이드 — 게임 1: 현대 타워 디펜스 (7차선 뱀 경로 · 1줄 설치 차선 · 기지 HP/데미지 표시 · 현대전 타워 7종) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };

  var W = 960, H = 600, CELL = 40, COLS = 24, ROWS = 15;
  var TAU = Math.PI * 2;
  var BEST_KEY = 'best_td';
  var BASE_C0 = 20; // 군사기지 시작 열 (20~23)
  var BASE_R0 = 12; // 군사기지 시작 행 (12~14) — 기지 위 10행에 1줄 설치 차선을 남기려고 1칸 축소
  var BASE_LIVES = 20; // 기지 HP 최대치
  var HQ_DOOR = { x: 854, y: 540 }; // 지휘소 정문 앞 = 적이 기지를 공격하는 지점

  /* ── 왔다갔다 복잡한 뱀 경로 (24 × 15 격자, 7차선 · 12번 꺾임, 길이 약 6,940px) ──
     2026-12-19 3차 개편: "길 한 줄에 무기 한 개씩만" —
     도로 차선(1·3·5·7·9·11·13행) 사이사이에 정확히 1칸 두께의 설치 차선(0·2·4·6·8·10·12·14행)만 남겨
     한 줄에 타워가 딱 한 개 두께로만 들어가게 좁혔다. 대신 길은 왼쪽↔오른쪽 끝까지 7번 왕복한다. */
  var PATH_CELLS = (function () {
    var cells = [];
    var add = function (c, r) { cells.push([c, r]); };
    var i;
    for (i = 0; i <= 23; i++) add(i, 1);        // 1행: 왼쪽 → 오른쪽 끝
    add(23, 2); add(23, 3);                     // 오른쪽 끝 아래로
    for (i = 22; i >= 0; i--) add(i, 3);        // 3행: 오른쪽 → 왼쪽 끝
    add(0, 4); add(0, 5);                       // 왼쪽 끝 아래로
    for (i = 1; i <= 23; i++) add(i, 5);        // 5행: 왼쪽 → 오른쪽 끝
    add(23, 6); add(23, 7);                     // 오른쪽 끝 아래로
    for (i = 22; i >= 0; i--) add(i, 7);        // 7행: 오른쪽 → 왼쪽 끝
    add(0, 8); add(0, 9);                       // 왼쪽 끝 아래로
    for (i = 1; i <= 23; i++) add(i, 9);        // 9행: 왼쪽 → 오른쪽 끝
    add(23, 10); add(23, 11);                   // 오른쪽 끝 아래로
    for (i = 22; i >= 0; i--) add(i, 11);       // 11행: 오른쪽 → 왼쪽 끝
    add(0, 12); add(0, 13);                     // 왼쪽 끝 아래로
    for (i = 1; i <= 19; i++) add(i, 13);       // 13행: 왼쪽 → 군사기지 정문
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
    pts.push({ x: HQ_DOOR.x, y: HQ_DOOR.y });   // 정문을 지나 지휘소 정문 앞까지 들어옴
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

  /* ── 현대전 타워 7종 (2026-12-19 2차 개편: 가격·사거리 티어화) ──
     사거리 티어: 보병(가장 짧은 총) → 미사일병 → 탱크 → MLRS/레이저 → 자주포/유도미사일 */
  var TOWER_DEFS = {
    infantry: {
      name: '보병', icon: '🪖', color: '#22c55e', light: '#86efac', dark: '#166534',
      cost: 60, upgradeCosts: [55, 100],
      levels: [
        { damage: 9,  range: 72,  cd: 0.24 },
        { damage: 15, range: 82,  cd: 0.21 },
        { damage: 24, range: 92,  cd: 0.18 }
      ]
    },
    atgm: {
      name: '미사일병', icon: '🚀', color: '#f97316', light: '#fdba74', dark: '#9a3412',
      cost: 105, upgradeCosts: [90, 160],
      levels: [
        { damage: 66,  range: 96,  cd: 1.5,  splash: 30, armorBonus: 1.5 },
        { damage: 104, range: 108, cd: 1.35, splash: 36, armorBonus: 1.5 },
        { damage: 160, range: 120, cd: 1.2,  splash: 44, armorBonus: 1.6 }
      ]
    },
    tank: {
      name: '탱크', icon: '🛞', color: '#38bdf8', light: '#bae6fd', dark: '#075985',
      cost: 150, upgradeCosts: [125, 210],
      levels: [
        { damage: 84,  range: 114, cd: 1.35, splash: 40 },
        { damage: 130, range: 128, cd: 1.2,  splash: 48 },
        { damage: 200, range: 142, cd: 1.05, splash: 58 }
      ]
    },
    artillery: {
      name: '자주포', icon: '💣', color: '#a78bfa', light: '#ddd6fe', dark: '#4c1d95',
      cost: 330, upgradeCosts: [270, 440],
      levels: [
        { damage: 130, range: 216, cd: 2.4, splash: 70 },
        { damage: 200, range: 246, cd: 2.2, splash: 82 },
        { damage: 305, range: 276, cd: 2.0, splash: 96 }
      ]
    },
    mlrs: {
      name: 'MLRS', icon: '🚚', color: '#f472b6', light: '#fbcfe8', dark: '#831843',
      cost: 250, upgradeCosts: [210, 340],
      levels: [
        { damage: 32, range: 152, cd: 3.3, splash: 40, rockets: 6 },
        { damage: 39, range: 168, cd: 3.1, splash: 46, rockets: 8 },
        { damage: 48, range: 184, cd: 2.9, splash: 52, rockets: 10 }
      ]
    },
    laser: {
      name: '레이저', icon: '⚡', color: '#22d3ee', light: '#a5f3fc', dark: '#0e7490',
      cost: 280, upgradeCosts: [240, 380],
      levels: [
        { dps: 46, range: 160, cd: 0 },
        { dps: 70, range: 178, cd: 0 },
        { dps: 102, range: 196, cd: 0 }
      ]
    },
    sam: {
      name: '유도 미사일', icon: '🛰️', color: '#facc15', light: '#fef08a', dark: '#854d0e',
      cost: 300, upgradeCosts: [240, 380],
      levels: [
        { damage: 135, range: 200, cd: 2.1, splash: 55, missiles: 2 },
        { damage: 200, range: 228, cd: 1.9, splash: 62, missiles: 3 },
        { damage: 305, range: 256, cd: 1.7, splash: 70, missiles: 4 }
      ]
    }
  };
  var TOWER_ORDER = ['infantry', 'atgm', 'tank', 'artillery', 'mlrs', 'laser', 'sam'];

  /* ── 괴물 군단 (2026-12-19 2차 개편: 웨이브가 올라갈수록 강해진다) ──
     슬라임 → 소형 변이체 → 비행 괴물 → 돌격 괴수 → 암석 골렘 → 거대 보스 괴물 */
  var ENEMY_TYPES = {
    slime:  { name: '슬라임',       hp: 46,   speed: 92,  gold: 6,  r: 11, leak: 1, color: '#86efac', dark: '#15803d', armored: false, air: false },
    mutant: { name: '소형 변이체',   hp: 82,   speed: 126, gold: 9,  r: 10, leak: 1, color: '#f0abfc', dark: '#86198f', armored: false, air: false },
    bat:    { name: '비행 괴물',     hp: 78,   speed: 138, gold: 11, r: 10, leak: 1, color: '#a5b4fc', dark: '#3730a3', armored: false, air: true },
    brute:  { name: '돌격 괴수',     hp: 250,  speed: 76,  gold: 22, r: 16, leak: 2, color: '#fb923c', dark: '#9a3412', armored: true,  air: false },
    golem:  { name: '암석 골렘',     hp: 420,  speed: 56,  gold: 32, r: 18, leak: 3, color: '#94a3b8', dark: '#334155', armored: true,  air: false },
    boss:   { name: '거대 보스 괴물', hp: 1250, speed: 44, gold: 95, r: 27, leak: 5, color: '#fbbf24', dark: '#7c2d12', armored: true,  air: false }
  };

  function buildWave(n) {
    var ev = [];
    var push = function (t, type) { ev.push({ t: t, type: type }); };
    var i;
    if (n % 5 === 0) {
      push(0.5, 'boss');
      if (n >= 15) push(2.0, 'boss');
      var slimes = 4 + Math.floor(n * 0.9);
      for (i = 0; i < slimes; i++) push(2.4 + i * 0.52, 'slime');
      var bats = 2 + Math.floor(n * 0.5);
      for (i = 0; i < bats; i++) push(3.0 + i * 0.4, 'bat');
      if (n >= 10) {
        var brutes = 1 + Math.floor((n - 10) / 5);
        for (i = 0; i < brutes; i++) push(4.5 + i * 1.5, 'brute');
        var golems = Math.floor(n / 10);
        for (i = 0; i < golems; i++) push(5.5 + i * 1.7, 'golem');
      }
    } else {
      var t = 0;
      var gap = Math.max(0.36, 0.85 - n * 0.02);
      var sc = 5 + Math.floor(n * 1.15);
      for (i = 0; i < sc; i++) { push(t, 'slime'); t += gap; }
      if (n >= 2) {
        var bc = Math.min(14, 2 + Math.floor(n * 0.7));
        for (i = 0; i < bc; i++) push(1.2 + i * 0.4, 'bat');
      }
      if (n >= 4) {
        var mc = 1 + Math.floor((n - 3) * 0.5);
        for (i = 0; i < mc; i++) push(2.2 + i * 1.2, 'mutant');
      }
      if (n >= 6) {
        var brc = Math.min(8, 1 + Math.floor((n - 5) * 0.35));
        for (i = 0; i < brc; i++) push(3.2 + i * 1.4, 'brute');
      }
      if (n >= 8) {
        var gc = 1 + Math.floor((n - 7) * 0.3);
        for (i = 0; i < gc; i++) push(4.2 + i * 1.6, 'golem');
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
    var bx = BASE_C0 * CELL, by = BASE_R0 * CELL; // 800, 480 (4×3칸 = 160×120)
    var bw = W - bx, bh = H - by;
    // 콘크리트 기지 바닥
    rr(ctx, bx - 8, by - 4, bw + 8, bh + 4, 10);
    ctx.fillStyle = '#8e99ab'; ctx.fill();
    ctx.strokeStyle = '#1c2540'; ctx.lineWidth = 3; ctx.stroke();
    // 바닥 격자
    ctx.strokeStyle = 'rgba(30,42,70,.22)'; ctx.lineWidth = 1.5;
    for (var gx = bx + 10; gx < W; gx += 24) { ctx.beginPath(); ctx.moveTo(gx, by + 2); ctx.lineTo(gx, H - 2); ctx.stroke(); }
    for (var gy = by + 12; gy < H; gy += 24) { ctx.beginPath(); ctx.moveTo(bx, gy); ctx.lineTo(W - 2, gy); ctx.stroke(); }

    // 위쪽 방호벽 + 철조망 기둥
    ctx.fillStyle = '#5f6b80';
    rr(ctx, bx + 4, by - 8, bw - 4, 12, 5); ctx.fill();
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

    // 기지 안 진입로 (정문 y=540 → 지휘소 정문)
    var gateY = 13 * CELL + CELL / 2;
    ctx.fillStyle = '#39424f';
    rr(ctx, bx - 8, gateY - 18, 72, 36, 8); ctx.fill();
    ctx.fillStyle = '#5c6676';
    rr(ctx, bx - 6, gateY - 15, 68, 30, 6); ctx.fill();
    ctx.save();
    ctx.setLineDash([7, 7]);
    ctx.strokeStyle = 'rgba(255,214,90,.85)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(bx + 6, gateY); ctx.lineTo(HQ_DOOR.x - 12, gateY); ctx.stroke();
    ctx.restore();

    // 기지 HP 계기판 홈 (실제 게이지는 drawBaseHpBar가 매 프레임 그림)
    rr(ctx, bx + 4, by + 6, bw - 8, 36, 8);
    ctx.fillStyle = '#0d1430'; ctx.fill();
    ctx.strokeStyle = 'rgba(125,243,255,.45)'; ctx.lineWidth = 1.5; ctx.stroke();

    // 정문 기둥 (경로가 들어오는 y=540)
    for (var s = -1; s <= 1; s += 2) {
      ctx.fillStyle = '#cbd5e1';
      rr(ctx, bx - 10, gateY + s * 22 - 8, 14, 16, 3); ctx.fill();
      ctx.strokeStyle = '#1c2540'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = (s < 0) ? '#ef4444' : '#2946b8';
      ctx.beginPath(); ctx.arc(bx - 3, gateY + s * 22 - 12, 3.4, 0, TAU); ctx.fill();
    }

    // ── 지휘소 본부 건물 (HQ) — 정문 바로 오른쪽 ──
    var hx = 856, hy = 536, hw = 58, hh = 56;
    ctx.fillStyle = '#33405c';
    rr(ctx, hx - 3, hy + 2, hw + 5, hh + 2, 6); ctx.fill(); // 그림자
    var hg = ctx.createLinearGradient(0, hy, 0, hy + hh);
    hg.addColorStop(0, '#eef2f8'); hg.addColorStop(1, '#c3cedd');
    ctx.fillStyle = hg;
    rr(ctx, hx, hy, hw, hh, 5); ctx.fill();
    ctx.strokeStyle = '#1c2540'; ctx.lineWidth = 2.5; ctx.stroke();
    // 지붕
    ctx.fillStyle = '#3d5a45';
    rr(ctx, hx - 4, hy - 8, hw + 8, 12, 4); ctx.fill();
    ctx.strokeStyle = '#1c2540'; ctx.lineWidth = 2.2; ctx.stroke();
    // 창문
    ctx.fillStyle = '#7df3ff';
    for (var hwin = 0; hwin < 3; hwin++) {
      rr(ctx, hx + 15 + hwin * 14, hy + 10, 10, 9, 2); ctx.fill();
      ctx.strokeStyle = '#1c2540'; ctx.lineWidth = 1.4; ctx.stroke();
    }
    // 정문 (왼쪽 벽 — 적이 공격해 오는 곳) + 위험 줄무늬
    ctx.fillStyle = '#25314c';
    rr(ctx, hx - 2, hy + 1, 11, 28, 3); ctx.fill();
    ctx.strokeStyle = '#1c2540'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = '#ffd166';
    for (var hz = 0; hz < 3; hz++) { rr(ctx, hx - 1, hy + 5 + hz * 8, 9, 3.4, 1.5); ctx.fill(); }
    // HQ 표시
    ctx.fillStyle = '#1c2540';
    ctx.font = '900 9px ui-monospace, monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('HQ', hx + 31, hy + 36);

    // 레이더 타워 받침 (정문 아래쪽)
    ctx.fillStyle = '#4a5875';
    rr(ctx, 806, 562, 22, 28, 4); ctx.fill();
    ctx.strokeStyle = '#1c2540'; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.fillStyle = '#7df3ff';
    rr(ctx, 810, 567, 14, 7, 2); ctx.fill();

    // 헬기 착륙장 (H) — 기지 오른쪽 아래
    var padX = 938, padY = 568;
    ctx.fillStyle = '#4b5565';
    ctx.beginPath(); ctx.arc(padX, padY, 19, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(padX, padY, 16.5, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(padX - 6.5, padY - 7.5); ctx.lineTo(padX - 6.5, padY + 7.5);
    ctx.moveTo(padX + 6.5, padY - 7.5); ctx.lineTo(padX + 6.5, padY + 7.5);
    ctx.moveTo(padX - 6.5, padY); ctx.lineTo(padX + 6.5, padY);
    ctx.stroke();
    ctx.lineCap = 'butt';

    // 모래주머니 방어선 (레이더 받침과 본부 사이)
    for (var sb = 0; sb < 2; sb++) {
      var sbx = 835 + sb * 11;
      var sby = H - 9 - (sb % 2) * 3;
      ctx.fillStyle = sb % 2 ? '#c9a86a' : '#b8955a';
      ctx.beginPath(); ctx.ellipse(sbx, sby, 7, 4, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#5a4a26'; ctx.lineWidth = 1.5; ctx.stroke();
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

    // ── 2026-12-19 2차 개편: 레벨업 외형 변화 (Lv2 장갑·파츠 추가 → Lv3 쌍포신·네온 코어) ──
    if (lvl >= 2) {
      ctx.save();
      ctx.rotate(t.angle || 0);
      if (t.type === 'infantry') {
        // Lv2: 강화 방탄 조끼 · Lv3: 두 번째 소총 (쌍열)
        ctx.fillStyle = lvl >= 3 ? '#a3e635' : '#84cc16';
        ctx.strokeStyle = '#14210a'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.ellipse(-1.5, -6.2, 5.4, 3.6, 0, 0, TAU); ctx.fill(); ctx.stroke();
        if (lvl >= 3) {
          var rcB = recoil * 2.2;
          ctx.fillStyle = '#334155';
          rr(ctx, 1 - rcB, -5.6, 23, 3.8, 1.8); ctx.fill();
          ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.2; ctx.stroke();
          ctx.fillStyle = '#0f172a';
          rr(ctx, 21 - rcB, -6, 6, 4.8, 1.5); ctx.fill();
          if (flash > 0.3) drawMuzzle(ctx, 30 - rcB, -3.8, 6, '#fff3b0');
        }
      } else if (t.type === 'atgm') {
        // Lv2: 조준 스코프 · Lv3: 쌍발 발사관 + 열상 조준기
        ctx.fillStyle = '#fbbf24';
        rr(ctx, 4, -8.8, 8, 4.4, 2); ctx.fill();
        ctx.strokeStyle = '#3a1204'; ctx.lineWidth = 1.3; ctx.stroke();
        if (lvl >= 3) {
          var rcC = recoil * 5;
          ctx.fillStyle = '#4b5563';
          rr(ctx, -10 - rcC, -12.2, 34, 7, 2.8); ctx.fill();
          ctx.strokeStyle = '#0b1120'; ctx.lineWidth = 1.6; ctx.stroke();
          ctx.fillStyle = '#ef4444';
          ctx.beginPath(); ctx.moveTo(24 - rcC, -11.4); ctx.lineTo(32 - rcC, -8.7); ctx.lineTo(24 - rcC, -6); ctx.closePath(); ctx.fill();
          if (flash > 0.3) drawMuzzle(ctx, 36 - rcC, -8.7, 7, '#ffd08a');
        }
      } else if (t.type === 'tank') {
        // Lv2: 반응장갑 블록 · Lv3: 쌍포신 + 포탑 링
        ctx.fillStyle = lvl >= 3 ? '#bae6fd' : '#7dd3fc';
        ctx.strokeStyle = '#0c2a44'; ctx.lineWidth = 1.3;
        rr(ctx, -13, -10.4, 7, 4.2, 2); ctx.fill(); ctx.stroke();
        rr(ctx, -13, 6.2, 7, 4.2, 2); ctx.fill(); ctx.stroke();
        rr(ctx, 4, -10.4, 7, 4.2, 2); ctx.fill(); ctx.stroke();
        if (lvl >= 3) {
          var rcD = recoil * 4.5;
          ctx.fillStyle = '#1e293b';
          rr(ctx, 5 - rcD, -6.4, 26, 4.2, 2); ctx.fill();
          rr(ctx, 5 - rcD, 2.2, 26, 4.2, 2); ctx.fill();
          ctx.fillStyle = '#0f172a';
          rr(ctx, 28 - rcD, -7.2, 5, 6, 2); ctx.fill();
          rr(ctx, 28 - rcD, 1.6, 5, 6, 2); ctx.fill();
          if (flash > 0.3) { drawMuzzle(ctx, 36 - rcD, -4.3, 8, '#ffe9a8'); drawMuzzle(ctx, 36 - rcD, 4.3, 8, '#ffe9a8'); }
          ctx.strokeStyle = 'rgba(125,243,255,.85)'; ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.arc(0, 0, 9.2, 0, TAU); ctx.stroke();
        }
      } else if (t.type === 'artillery') {
        // Lv2: 중장갑 바닥판 · Lv3: 쌍포신 + 안정기 잭
        ctx.fillStyle = '#c4b5fd';
        ctx.strokeStyle = '#2b1658'; ctx.lineWidth = 1.4;
        rr(ctx, -16, -11.4, 10, 4.4, 2); ctx.fill(); ctx.stroke();
        rr(ctx, 4, -11.4, 10, 4.4, 2); ctx.fill(); ctx.stroke();
        if (lvl >= 3) {
          var rcE = recoil * 6;
          ctx.fillStyle = '#ddd6fe';
          rr(ctx, 3 - rcE, -8.4, 35, 5, 2.4); ctx.fill();
          ctx.strokeStyle = '#2b1658'; ctx.lineWidth = 1.8; ctx.stroke();
          ctx.fillStyle = '#4c1d95';
          rr(ctx, 33 - rcE, -10.6, 6, 10.5, 2); ctx.fill();
          if (flash > 0.3) drawMuzzle(ctx, 44 - rcE, -5.8, 9, '#f3e8ff');
          // 안정기 잭 (양옆)
          ctx.strokeStyle = '#6d28d9'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(-14, 11); ctx.lineTo(-19, 16); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(-4, 11); ctx.lineTo(1, 16); ctx.stroke();
        }
      } else if (t.type === 'mlrs') {
        // Lv2: 확장 로켓 랙 · Lv3: 측면 포드 + 발광 로켓 팁
        ctx.fillStyle = '#fbcfe8';
        ctx.strokeStyle = '#500724'; ctx.lineWidth = 1.3;
        rr(ctx, -3, -13.6, 21, 4.4, 2.2); ctx.fill(); ctx.stroke();
        if (lvl >= 3) {
          ctx.fillStyle = '#ec4899';
          rr(ctx, -8, -9.4, 7, 18.8, 3); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#fde68a';
          for (var tp = 0; tp < 3; tp++) { ctx.beginPath(); ctx.arc(-4.5, -5 + tp * 5, 1.8, 0, TAU); ctx.fill(); }
          ctx.fillStyle = '#ec4899';
          rr(ctx, 14, -9.4, 6.4, 18.8, 3); ctx.fill(); ctx.stroke();
        }
      } else if (t.type === 'laser') {
        // Lv2: 집속 코일 링 · Lv3: 부유 고리 + 이중 렌즈
        ctx.strokeStyle = 'rgba(165,243,252,.9)'; ctx.lineWidth = 2;
        rr(ctx, -5, -8.4, 13, 2.6, 1.3); ctx.stroke();
        rr(ctx, -5, 5.8, 13, 2.6, 1.3); ctx.stroke();
        if (lvl >= 3) {
          var orbA = time * 3.2 + seed;
          ctx.strokeStyle = 'rgba(125,243,255,.75)'; ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.ellipse(0, -4, 16 + Math.sin(orbA) * 1.5, 6, orbA * 0.25, 0, TAU); ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(Math.cos(orbA) * 16, -4 + Math.sin(orbA) * 6, 2.2, 0, TAU); ctx.fill();
          ctx.fillStyle = 'rgba(125,243,255,.9)';
          ctx.beginPath(); ctx.arc(12, -2.4, 2.6, 0, TAU); ctx.fill();
        }
      } else if (t.type === 'sam') {
        // Lv2: 대형 레이더 접시 · Lv3: 추가 발사관 + 금빛 코어
        ctx.fillStyle = '#e2e8f0';
        ctx.strokeStyle = '#422006'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.ellipse(-10, -13, 8, 3.6, -0.4, 0, TAU); ctx.fill(); ctx.stroke();
        if (lvl >= 3) {
          ctx.strokeStyle = '#b45309'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(-10, -12); ctx.lineTo(-10, -7); ctx.stroke();
          // 여분 유도탄 2발 (양옆)
          ctx.fillStyle = '#f8fafc';
          rr(ctx, -15, -2.4, 20, 3.6, 1.8); ctx.fill();
          ctx.strokeStyle = '#334155'; ctx.lineWidth = 1; ctx.stroke();
          ctx.fillStyle = '#ef4444';
          ctx.beginPath(); ctx.moveTo(5, -2.4); ctx.lineTo(10, -0.6); ctx.lineTo(5, 1.2); ctx.closePath(); ctx.fill();
        }
      }
      ctx.restore();

      // Lv3 네온 코어 (받침대 중앙 발광)
      if (lvl >= 3) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        var coreP = 0.55 + 0.45 * Math.sin(time * 5 + seed);
        var cgr = ctx.createRadialGradient(0, 3, 1, 0, 3, 13);
        cgr.addColorStop(0, 'rgba(255,255,255,' + (0.9 * coreP).toFixed(2) + ')');
        cgr.addColorStop(0.5, def.light);
        cgr.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = cgr;
        ctx.beginPath(); ctx.arc(0, 3, 13, 0, TAU); ctx.fill();
        ctx.restore();
      }
      // 레벨 별 배지 (Lv2 ★ / Lv3 ★★)
      ctx.save();
      ctx.translate(0, -28);
      ctx.fillStyle = lvl >= 3 ? '#ffd166' : '#e3ecff';
      ctx.strokeStyle = '#14204a'; ctx.lineWidth = 1.2;
      var stars = lvl >= 3 ? 2 : 1;
      for (var stv = 0; stv < stars; stv++) {
        var ox = (stv - (stars - 1) / 2) * 9;
        ctx.beginPath();
        for (var sti = 0; sti < 10; sti++) {
          var sa = -Math.PI / 2 + sti * Math.PI / 5;
          var sr2 = sti % 2 === 0 ? 4.2 : 1.9;
          var px2 = ox + Math.cos(sa) * sr2, py2 = Math.sin(sa) * sr2;
          if (sti === 0) ctx.moveTo(px2, py2); else ctx.lineTo(px2, py2);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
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
    var col = hit ? '#ffffff' : def.color;
    var dark = def.dark;
    var air = !!def.air;

    // 그림자
    ctx.save();
    ctx.fillStyle = 'rgba(10,18,50,.25)';
    if (air) {
      ctx.beginPath(); ctx.ellipse(e.x + 2, e.y + 13, e.r * 0.7, e.r * 0.28, 0, 0, TAU); ctx.fill();
    } else {
      ctx.beginPath(); ctx.ellipse(e.x + 2, e.y + e.r * 0.78, e.r * 0.95, e.r * 0.4, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();

    ctx.save();
    if (e.type === 'slime') {
      // 슬라임: 말랑하게 출렁이는 둥근 몸통
      var sq = Math.sin(time * 7 + e.id) * 0.1;
      ctx.translate(e.x, e.y + 2);
      ctx.scale(1 + sq, 1 - sq);
      var sg = ctx.createRadialGradient(-e.r * 0.3, -e.r * 0.45, 1, 0, 0, e.r * 1.2);
      sg.addColorStop(0, hit ? '#ffffff' : '#d9fbe3');
      sg.addColorStop(0.45, col);
      sg.addColorStop(1, dark);
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(-e.r, e.r * 0.72);
      ctx.quadraticCurveTo(-e.r * 1.12, -e.r * 0.15, -e.r * 0.55, -e.r * 0.72);
      ctx.quadraticCurveTo(0, -e.r * 1.08, e.r * 0.55, -e.r * 0.72);
      ctx.quadraticCurveTo(e.r * 1.12, -e.r * 0.15, e.r, e.r * 0.72);
      ctx.quadraticCurveTo(0, e.r * 0.98, -e.r, e.r * 0.72);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = dark; ctx.lineWidth = 1.8; ctx.stroke();
      // 윤기
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.beginPath(); ctx.ellipse(-e.r * 0.35, -e.r * 0.45, e.r * 0.3, e.r * 0.16, -0.5, 0, TAU); ctx.fill();
      // 눈
      ctx.fillStyle = '#0f2a18';
      var blink = Math.sin(time * 2.4 + e.id) > 0.96;
      if (!blink) {
        ctx.beginPath(); ctx.arc(-e.r * 0.34, -e.r * 0.05, e.r * 0.16, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(e.r * 0.34, -e.r * 0.05, e.r * 0.16, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.9)';
        ctx.beginPath(); ctx.arc(-e.r * 0.38, -e.r * 0.1, e.r * 0.06, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(e.r * 0.3, -e.r * 0.1, e.r * 0.06, 0, TAU); ctx.fill();
      } else {
        ctx.strokeStyle = '#0f2a18'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-e.r * 0.46, -e.r * 0.05); ctx.lineTo(-e.r * 0.22, -e.r * 0.05); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(e.r * 0.22, -e.r * 0.05); ctx.lineTo(e.r * 0.46, -e.r * 0.05); ctx.stroke();
      }
      // 입
      ctx.strokeStyle = '#0f2a18'; ctx.lineWidth = 1.7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, e.r * 0.12, e.r * 0.3, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    } else if (e.type === 'mutant') {
      // 소형 변이체: 보라색 한눈 괴물
      var bob = Math.sin(time * 11 + e.id) * 1.4;
      ctx.translate(e.x, e.y + bob * 0.5);
      // 다리
      ctx.strokeStyle = dark; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      var legSw = Math.sin(time * 13 + e.id) * 2.6;
      ctx.beginPath(); ctx.moveTo(-3.4, 4); ctx.lineTo(-4.4 + legSw, 10); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(3.4, 4); ctx.lineTo(4.4 - legSw, 10); ctx.stroke();
      // 뿔
      ctx.fillStyle = hit ? '#fff' : '#c084fc';
      ctx.beginPath(); ctx.moveTo(-6.5, -7.5); ctx.quadraticCurveTo(-9.5, -12, -6.2, -11.5); ctx.quadraticCurveTo(-5, -9.5, -4, -8); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(6.5, -7.5); ctx.quadraticCurveTo(9.5, -12, 6.2, -11.5); ctx.quadraticCurveTo(5, -9.5, 4, -8); ctx.closePath(); ctx.fill();
      // 몸통
      var mg = ctx.createRadialGradient(-2.5, -4, 1, 0, -1, 11);
      mg.addColorStop(0, hit ? '#ffffff' : '#f5d0fe');
      mg.addColorStop(0.5, col);
      mg.addColorStop(1, dark);
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.ellipse(0, -1, 8.4, 8.8, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = dark; ctx.lineWidth = 1.7; ctx.stroke();
      // 큰 외눈
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(0, -2.4, 4.4, 0, TAU); ctx.fill();
      ctx.strokeStyle = dark; ctx.lineWidth = 1.2; ctx.stroke();
      var look = Math.cos(e.angle) * 1.2;
      ctx.fillStyle = '#be123c';
      ctx.beginPath(); ctx.arc(look, -2.2, 2.3, 0, TAU); ctx.fill();
      ctx.fillStyle = '#1b0a20';
      ctx.beginPath(); ctx.arc(look, -2.2, 1.1, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.95)';
      ctx.beginPath(); ctx.arc(look - 0.9, -3.1, 0.7, 0, TAU); ctx.fill();
      // 이빨 미소
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(-3.4, 3); ctx.quadraticCurveTo(0, 6.4, 3.4, 3); ctx.quadraticCurveTo(0, 4.4, -3.4, 3); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = dark; ctx.lineWidth = 1.1; ctx.stroke();
    } else if (e.type === 'bat') {
      // 비행 괴물: 펄럭이는 날개 박쥐
      var hov = Math.sin(time * 5 + e.id) * 2.4;
      ctx.translate(e.x, e.y - 12 + hov);
      var flap = Math.sin(time * 16 + e.id);
      // 날개 (양쪽)
      ctx.fillStyle = hit ? '#ffffff' : '#6366f1';
      for (var w = -1; w <= 1; w += 2) {
        ctx.beginPath();
        ctx.moveTo(w * 3.5, -1.5);
        ctx.quadraticCurveTo(w * 12, -6 - flap * 5, w * 17.5, -1 + flap * 3);
        ctx.quadraticCurveTo(w * 13, 1 + flap * 2, w * 12.5, 4.5 + flap * 2.4);
        ctx.quadraticCurveTo(w * 9, 2.4, w * 7, 5.6 + flap * 1.6);
        ctx.quadraticCurveTo(w * 5, 2.4, w * 3.2, 3.6);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#312e81'; ctx.lineWidth = 1.5; ctx.stroke();
      }
      // 몸통
      var bg2 = ctx.createRadialGradient(-2, -3, 1, 0, 0, 9);
      bg2.addColorStop(0, hit ? '#ffffff' : '#c7d2fe');
      bg2.addColorStop(0.55, col);
      bg2.addColorStop(1, dark);
      ctx.fillStyle = bg2;
      ctx.beginPath(); ctx.ellipse(0, 0, 6.6, 7.4, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#312e81'; ctx.lineWidth = 1.7; ctx.stroke();
      // 귀
      ctx.fillStyle = hit ? '#ffffff' : col;
      ctx.beginPath(); ctx.moveTo(-4.4, -5.8); ctx.quadraticCurveTo(-5.6, -10.4, -2.4, -7.4); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(4.4, -5.8); ctx.quadraticCurveTo(5.6, -10.4, 2.4, -7.4); ctx.closePath(); ctx.fill();
      // 눈
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(-2.4, -1.2, 1.9, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(2.4, -1.2, 1.9, 0, TAU); ctx.fill();
      ctx.fillStyle = '#1e1b4b';
      ctx.beginPath(); ctx.arc(-2.4, -1.2, 0.8, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(2.4, -1.2, 0.8, 0, TAU); ctx.fill();
      // 송곳니
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(-1.8, 3.2); ctx.lineTo(-0.9, 5.6); ctx.lineTo(0, 3.4); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(1.8, 3.2); ctx.lineTo(0.9, 5.6); ctx.lineTo(0, 3.4); ctx.closePath(); ctx.fill();
    } else if (e.type === 'brute') {
      // 돌격 괴수: 주황빛 덩치 큰 괴물
      ctx.translate(e.x, e.y);
      var sw = Math.sin(time * 9 + e.id) * 1.6;
      // 팔
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.ellipse(-e.r * 0.82, 2 + sw, 5.2, 8, 0.35, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(e.r * 0.82, 2 - sw, 5.2, 8, -0.35, 0, TAU); ctx.fill();
      // 다리
      ctx.beginPath(); ctx.ellipse(-6.5, e.r * 0.72, 4.6, 5.4, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(6.5, e.r * 0.72, 4.6, 5.4, 0, 0, TAU); ctx.fill();
      // 몸통
      var brg = ctx.createRadialGradient(-5, -7, 2, 0, 0, e.r * 1.35);
      brg.addColorStop(0, hit ? '#ffffff' : '#ffd7b0');
      brg.addColorStop(0.45, col);
      brg.addColorStop(1, dark);
      ctx.fillStyle = brg;
      ctx.beginPath(); ctx.ellipse(0, -1, e.r, e.r * 1.02, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = dark; ctx.lineWidth = 2; ctx.stroke();
      // 뿔
      ctx.fillStyle = hit ? '#ffffff' : '#fef3c7';
      ctx.beginPath(); ctx.moveTo(-6, -e.r * 0.82); ctx.quadraticCurveTo(-10, -e.r * 1.55, -4.5, -e.r * 1.34); ctx.quadraticCurveTo(-3.4, -e.r * 1.05, -2.4, -e.r * 0.94); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.3; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(6, -e.r * 0.82); ctx.quadraticCurveTo(10, -e.r * 1.55, 4.5, -e.r * 1.34); ctx.quadraticCurveTo(3.4, -e.r * 1.05, 2.4, -e.r * 0.94); ctx.closePath(); ctx.fill(); ctx.stroke();
      // 눈 (노란 불빛)
      ctx.fillStyle = '#1c1917';
      ctx.beginPath(); ctx.ellipse(-5, -e.r * 0.28, 3.4, 2.6, 0.2, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(5, -e.r * 0.28, 3.4, 2.6, -0.2, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(-4.6, -e.r * 0.28, 1.6, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(4.6, -e.r * 0.28, 1.6, 0, TAU); ctx.fill();
      // 입 + 이빨
      ctx.fillStyle = '#4a1008';
      ctx.beginPath(); ctx.ellipse(0, e.r * 0.3, 5.4, 3.2, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff7ed';
      ctx.beginPath(); ctx.moveTo(-3.4, e.r * 0.24); ctx.lineTo(-2.2, e.r * 0.5); ctx.lineTo(-1, e.r * 0.26); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(3.4, e.r * 0.24); ctx.lineTo(2.2, e.r * 0.5); ctx.lineTo(1, e.r * 0.26); ctx.closePath(); ctx.fill();
    } else if (e.type === 'golem') {
      // 암석 골렘: 둥근 돌덩이 몸체 + 빛나는 균열
      ctx.translate(e.x, e.y);
      var gstep = Math.sin(time * 6 + e.id) * 1.4;
      // 주먹
      ctx.fillStyle = hit ? '#ffffff' : '#64748b';
      ctx.beginPath(); ctx.ellipse(-e.r * 0.95, 3 + gstep, 6, 7.4, 0.2, 0, TAU); ctx.fill();
      ctx.strokeStyle = dark; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(e.r * 0.95, 3 - gstep, 6, 7.4, -0.2, 0, TAU); ctx.fill(); ctx.stroke();
      // 몸통 (둥근 바위)
      var gg = ctx.createRadialGradient(-5, -7, 2, 0, 0, e.r * 1.4);
      gg.addColorStop(0, hit ? '#ffffff' : '#e2e8f0');
      gg.addColorStop(0.5, col);
      gg.addColorStop(1, dark);
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.moveTo(-e.r * 0.9, 4);
      ctx.quadraticCurveTo(-e.r * 1.08, -e.r * 0.5, -e.r * 0.42, -e.r * 0.92);
      ctx.quadraticCurveTo(0, -e.r * 1.14, e.r * 0.42, -e.r * 0.92);
      ctx.quadraticCurveTo(e.r * 1.08, -e.r * 0.5, e.r * 0.9, 4);
      ctx.quadraticCurveTo(0, e.r * 0.92, -e.r * 0.9, 4);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = dark; ctx.lineWidth = 2; ctx.stroke();
      // 머리 바위
      ctx.fillStyle = hit ? '#ffffff' : '#cbd5e1';
      ctx.beginPath(); ctx.ellipse(0, -e.r * 0.82, e.r * 0.55, e.r * 0.46, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = dark; ctx.lineWidth = 1.8; ctx.stroke();
      // 발광 균열 라인
      var gk = 0.55 + 0.35 * Math.sin(time * 4 + e.id);
      ctx.strokeStyle = 'rgba(125,243,255,' + gk.toFixed(2) + ')';
      ctx.lineWidth = 1.8; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-e.r * 0.4, -e.r * 0.2); ctx.lineTo(-e.r * 0.1, 0); ctx.lineTo(-e.r * 0.22, e.r * 0.36);
      ctx.moveTo(e.r * 0.1, 0); ctx.lineTo(e.r * 0.42, -e.r * 0.18); ctx.lineTo(e.r * 0.3, e.r * 0.3);
      ctx.stroke();
      // 눈
      ctx.fillStyle = 'rgba(125,243,255,' + (0.75 + 0.25 * Math.sin(time * 6 + e.id)).toFixed(2) + ')';
      ctx.beginPath(); ctx.ellipse(-4.2, -e.r * 0.84, 2.3, 1.6, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(4.2, -e.r * 0.84, 2.3, 1.6, 0, 0, TAU); ctx.fill();
    } else if (e.type === 'boss') {
      // 거대 보스 괴물: 황금 뿔 왕관을 쓴 대형 괴물
      ctx.translate(e.x, e.y);
      var bs = 1.25;
      ctx.scale(bs, bs);
      var bp = Math.sin(time * 4 + e.id);
      // 금빛 오라
      ctx.fillStyle = 'rgba(251,191,36,' + (0.22 + 0.14 * bp).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(0, 0, 27, 0, TAU); ctx.fill();
      // 팔
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.ellipse(-14.5, 4, 6.5, 10, 0.4, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(14.5, 4, 6.5, 10, -0.4, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#3a1405'; ctx.lineWidth = 1.6; ctx.stroke();
      // 발톱
      ctx.fillStyle = '#fde68a';
      for (var cl = -1; cl <= 1; cl += 2) {
        ctx.beginPath(); ctx.moveTo(cl * 16, 12); ctx.lineTo(cl * 18.5, 16.4); ctx.lineTo(cl * 14, 13.8); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(cl * 12.6, 12.6); ctx.lineTo(cl * 14, 16.6); ctx.lineTo(cl * 11, 13.8); ctx.closePath(); ctx.fill();
      }
      // 몸통
      var bg3 = ctx.createRadialGradient(-6, -9, 2, 0, 0, 23);
      bg3.addColorStop(0, hit ? '#ffffff' : '#fde68a');
      bg3.addColorStop(0.45, '#d97706');
      bg3.addColorStop(1, '#5a2208');
      ctx.fillStyle = bg3;
      ctx.beginPath(); ctx.ellipse(0, -1, 16.5, 17.5, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#3a1405'; ctx.lineWidth = 2.2; ctx.stroke();
      // 등 가시
      ctx.fillStyle = '#fbbf24';
      for (var spk = -1; spk <= 1; spk++) {
        ctx.beginPath();
        ctx.moveTo(spk * 8 - 3, -14 + Math.abs(spk) * 2);
        ctx.quadraticCurveTo(spk * 8, -21 + Math.abs(spk) * 3, spk * 8 + 3, -14 + Math.abs(spk) * 2);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.2; ctx.stroke();
      }
      // 뿔 왕관
      ctx.fillStyle = '#fde68a';
      ctx.beginPath(); ctx.moveTo(-9, -13); ctx.quadraticCurveTo(-13, -22, -6.5, -18); ctx.quadraticCurveTo(-4, -15, -3, -14); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.3; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(9, -13); ctx.quadraticCurveTo(13, -22, 6.5, -18); ctx.quadraticCurveTo(4, -15, 3, -14); ctx.closePath(); ctx.fill(); ctx.stroke();
      // 눈 (붉은 불빛)
      ctx.fillStyle = '#1c0a05';
      ctx.beginPath(); ctx.ellipse(-6.4, -4.4, 4.4, 3.2, 0.22, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(6.4, -4.4, 4.4, 3.2, -0.22, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ff3b3b';
      ctx.beginPath(); ctx.arc(-5.8, -4.4, 2.1, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(5.8, -4.4, 2.1, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffe4e6';
      ctx.beginPath(); ctx.arc(-6.4, -5, 0.8, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(5.2, -5, 0.8, 0, TAU); ctx.fill();
      // 거대한 입 + 이빨
      ctx.fillStyle = '#3b0a0a';
      ctx.beginPath(); ctx.ellipse(0, 6.4, 8.4, 5, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff7ed';
      for (var tt = -1; tt <= 1; tt++) {
        ctx.beginPath(); ctx.moveTo(tt * 4.6 - 1.8, 2.2); ctx.lineTo(tt * 4.6, 6); ctx.lineTo(tt * 4.6 + 1.8, 2.2); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(tt * 4.6 - 1.6, 10.4); ctx.lineTo(tt * 4.6, 7); ctx.lineTo(tt * 4.6 + 1.6, 10.4); ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();

    drawHpBar(ctx, e);
    if (e.hitFlash > 0) {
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
    desc: '7번 왕복하는 뱀 경로를 몰려오는 괴물 군단! 한 줄에 타워 1개씩만 놓는 1줄 설치 차선에서 보병 · 미사일병 · 탱크 · 자주포 · MLRS · 레이저 · 유도 미사일로 군사기지를 지켜라!',
    bestKey: BEST_KEY,
    formatBest: function (v) { return '웨이브 ' + v; },
    controls: '1~7 타워 선택 · Space 웨이브 시작 · F 배속 · U 업그레이드 · Esc 해제 · 클릭 설치',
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
              '<p class="sub">슬라임부터 거대 보스 괴물까지 — 괴물 군단으로부터 군사기지를 지켜라!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">골드</span><span class="val" id="td-gold">180</span></div>' +
              '<div class="pill"><span class="lbl">기지 HP</span><span class="val" id="td-lives">20</span></div>' +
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
            '<p class="td-hint" id="td-hint">타워를 고른 뒤 초록색 1줄 설치 칸을 눌러 설치하세요. (길 한 줄에 타워 1개씩만 배치)</p>' +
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
        lives: BASE_LIVES,
        hpShown: BASE_LIVES,   // 기지 HP 게이지 잔상용 (천천히 따라오는 값)
        baseFlash: 0,          // 기지 피격 번쩍임 타이머
        shake: 0,              // 기지 피격 화면 흔들림 타이머
        baseHits: 0,           // 이번 판 기지 피격 횟수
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
      function addFloat(x, y, text, color, size, life, vy) {
        state.floats.push({ x: x, y: y, text: text, color: color, age: 0, life: life || 0.9, size: size || 15, vy: vy || 24 });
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
            ? '설치할 초록색 1줄 칸을 눌러 주세요. 길 한 줄에 타워 1개씩만 놓을 수 있어요. (타워 버튼을 다시 누르면 취소)'
            : '타워를 고른 뒤 초록색 1줄 설치 칸을 눌러 설치하세요. 길 한 줄에 타워 1개씩만 배치할 수 있어요.';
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
          SND.play(e.type === 'boss' ? 'explosion' : (e.type === 'golem' || e.type === 'brute' ? 'boom' : 'hit'));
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
          damage: st.damage, splash: st.splash, trail: 0, age: 0, lost: 0, dead: false
        });
        addEffect('flash', t.x + Math.cos(ang) * 12, t.y + Math.sin(ang) * 12, 12, '#fff3b0');
      }

      function fireTower(t, st, target) {
        if (t.type === 'infantry') {
          SND.play('gun');
          state.projectiles.push({
            type: 'bullet', x: t.x + Math.cos(t.angle) * 16, y: t.y + Math.sin(t.angle) * 16,
            target: target, speed: 780, damage: st.damage, angle: t.angle, dead: false
          });
          addEffect('flash', t.x + Math.cos(t.angle) * 22, t.y + Math.sin(t.angle) * 22, 7, '#fff3b0');
        } else if (t.type === 'atgm') {
          SND.play('missile');
          state.projectiles.push({
            type: 'rocket', x: t.x + Math.cos(t.angle) * 14, y: t.y + Math.sin(t.angle) * 14,
            target: target, tx: target.x, ty: target.y,
            angle: t.angle, speed: 320, turn: 4.6, trail: 0,
            damage: st.damage, splash: st.splash, armorBonus: st.armorBonus, age: 0, lost: 0, dead: false
          });
        } else if (t.type === 'tank') {
          SND.play('cannon');
          state.projectiles.push({
            type: 'shell', x: t.x + Math.cos(t.angle) * 18, y: t.y + Math.sin(t.angle) * 18,
            target: target, tx: target.x, ty: target.y,
            angle: t.angle, speed: 600, trail: 0,
            damage: st.damage, splash: st.splash, dead: false
          });
          addEffect('flash', t.x + Math.cos(t.angle) * 32, t.y + Math.sin(t.angle) * 32, 11, '#ffe9a8');
        } else if (t.type === 'artillery') {
          SND.play('cannon');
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
          SND.play('missile');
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
            var beforeLives = state.lives;
            state.lives = Math.max(0, beforeLives - e.leak);
            var dealt = beforeLives - state.lives;   // 실제로 깎인 기지 HP = 떠오르는 데미지
            if (dealt > 0) {
              state.baseFlash = 0.32;
              state.shake = 0.28;
              state.baseHits++;
              SND.play('hurt');
              // 기지(HQ) 위로 떠오르는 실제 데미지 숫자: -1 · -2 · -3 · -5
              addFloat(HQ_DOOR.x + rnd(14, 34), HQ_DOOR.y - 10, '-' + dealt, '#ff4d4d', 30, 1.05, 40);
            }
            addEffect('ring', HQ_DOOR.x, HQ_DOOR.y, 70, 'rgba(255,90,90,.95)');
            addEffect('burst', HQ_DOOR.x, HQ_DOOR.y, 36, 'rgba(255,170,120,.95)');
            addEffect('boom', HQ_DOOR.x - 2, HQ_DOOR.y, 44, 'rgba(255,140,80,.7)');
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
                SND.play('missile');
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
                SND.play('missile');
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
            // 유도탄 (미사일병 · 유도 미사일)
            // 2026-12-19 수정: 목표가 먼저 죽으면 그 자리를 계속 빙글빙글 돌던 버그 →
            //   가까운 다음 적을 추적하고, 없으면 직진하다 잠시 뒤 소멸한다.
            var rt = pr.target;
            if (!rt || rt.dead) {
              var nt = null, nd = 1e9;
              for (var ej = 0; ej < state.enemies.length; ej++) {
                var ce = state.enemies[ej];
                if (ce.dead) continue;
                var cd = Math.hypot(ce.x - pr.x, ce.y - pr.y);
                if (cd < nd && cd <= 240) { nd = cd; nt = ce; }
              }
              pr.target = nt; rt = nt;
              if (nt) { pr.tx = nt.x; pr.ty = nt.y; pr.lost = 0; }
            }
            pr.age = (pr.age || 0) + dt;
            var rmove = pr.speed * dt;
            pr.trail -= dt;
            if (pr.trail <= 0) {
              pr.trail = 0.035;
              addEffect('smoke', pr.x, pr.y, pr.type === 'sam' ? 5 : 4, 'rgba(226,232,240,.75)');
            }
            if (rt && !rt.dead) {
              pr.tx = rt.x; pr.ty = rt.y;
              var rdx = pr.tx - pr.x, rdy = pr.ty - pr.y;
              var rd = Math.hypot(rdx, rdy);
              pr.angle = angleLerp(pr.angle, Math.atan2(rdy, rdx), dt * pr.turn);
              if (rd <= rmove + 14) {
                pr.dead = true;
                splashDamage(pr.tx, pr.ty, pr.splash, pr.damage, pr.armorBonus || 0);
                addEffect('boom', pr.tx, pr.ty, pr.splash * 0.8, 'rgba(251,146,60,.75)');
                addEffect('ring', pr.tx, pr.ty, pr.splash, 'rgba(255,220,150,.9)');
              } else {
                pr.x += Math.cos(pr.angle) * rmove;
                pr.y += Math.sin(pr.angle) * rmove;
              }
            } else {
              // 목표를 잃음 → 직진 후 소멸
              pr.lost = (pr.lost || 0) + dt;
              pr.x += Math.cos(pr.angle) * rmove;
              pr.y += Math.sin(pr.angle) * rmove;
              if (pr.lost > 0.55 || pr.x < -30 || pr.x > W + 30 || pr.y < -30 || pr.y > H + 30 || pr.age > 6) {
                pr.dead = true;
                splashDamage(pr.x, pr.y, pr.splash * 0.7, pr.damage * 0.6, pr.armorBonus || 0);
                addEffect('burst', pr.x, pr.y, pr.splash * 0.5, 'rgba(255,220,150,.85)');
              }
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
          state.floats[i].y -= (state.floats[i].vy || 24) * dt;
        }
        state.floats = state.floats.filter(function (f) { return f.age < f.life; });

        // 웨이브 클리어
        if (state.status === 'wave' && state.spawnIdx >= state.spawnEvents.length && state.enemies.length === 0) {
          var bonus = 20 + state.wave * 4;
          state.gold += bonus;
          state.wave += 1;
          state.status = 'ready';
          SND.play('clear');   // 웨이브 클리어
          updateWaveBtn();
          updateHud();
          updateSelectedPanel();
          showToast('웨이브 클리어! +' + bonus + 'G 보너스');
          addFloat(W / 2, H / 2 + 30, '웨이브 클리어 +' + bonus + 'G', '#fde047');
        }
      }

      function gameOver() {
        SND.play('gameover');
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
        SND.play('wave');   // 웨이브 시작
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
        state.lives = BASE_LIVES;
        state.hpShown = BASE_LIVES;
        state.baseFlash = 0;
        state.shake = 0;
        state.baseHits = 0;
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
          SND.play('build');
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
        SND.play('upgrade');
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
        SND.play('click');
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
        // 회전 레이더 접시 (기지 왼쪽 아래 받침 위)
        ctx.save();
        ctx.translate(817, 557);
        var ra = time * 1.8;
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath(); ctx.ellipse(0, 0, 13, 5, ra, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#1c2540'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#7df3ff';
        ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, TAU); ctx.fill();
        ctx.restore();
        // 경고등 점멸 (지휘소 지붕 위)
        var bl = 0.4 + 0.6 * Math.abs(Math.sin(time * 3));
        ctx.fillStyle = 'rgba(255,80,80,' + bl.toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(906, 529, 4, 0, TAU); ctx.fill();
        // 기지 피격 번쩍임 · 충격파
        if (state.baseFlash > 0) {
          var bf = Math.min(1, state.baseFlash / 0.32);
          ctx.save();
          ctx.globalAlpha = bf * 0.42;
          ctx.fillStyle = '#ffd9d9';
          rr(ctx, 792, 476, 168, 124, 10); ctx.fill();
          ctx.restore();
          ctx.save();
          ctx.globalAlpha = bf;
          ctx.strokeStyle = '#ff5a5a'; ctx.lineWidth = 2 + 4 * bf;
          ctx.beginPath(); ctx.arc(HQ_DOOR.x - 2, HQ_DOOR.y, 12 + (1 - bf) * 62, 0, TAU); ctx.stroke();
          ctx.restore();
          drawMuzzle(ctx, HQ_DOOR.x - 8, HQ_DOOR.y, 22 + (1 - bf) * 24, 'rgba(255,230,140,' + (bf * 0.95).toFixed(2) + ')');
        }
      }
      var SANS_FONT = '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';

      // 기지 자체 위에 항상 선명하게 보이는 큰 HP 게이지 + 숫자 (기지 HP 18 / 20)
      function drawBaseHpBar(time) {
        var hp = state.lives, maxLives = BASE_LIVES;
        var ratio = clamp(hp / maxLives, 0, 1);
        var x = 804, y = 486, w = 152, h = 36;
        var flash = state.baseFlash > 0 ? Math.min(1, state.baseFlash / 0.32) : 0;
        ctx.save();
        // 3D 판넬
        var pg = ctx.createLinearGradient(0, y, 0, y + h);
        pg.addColorStop(0, '#1d2a55'); pg.addColorStop(1, '#0b1230');
        rr(ctx, x, y, w, h, 9); ctx.fillStyle = pg; ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = flash > 0 ? 'rgba(255,110,110,' + (0.55 + 0.45 * flash).toFixed(2) + ')' : 'rgba(125,243,255,.85)';
        ctx.stroke();
        // 안쪽 베벨 하이라이트
        ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 1.2;
        rr(ctx, x + 2.2, y + 2.2, w - 4.4, h - 4.4, 7); ctx.stroke();
        // 문구: 🛡️ 기지 HP  /  현재 / 최대
        ctx.textBaseline = 'middle';
        ctx.font = '900 11px ' + SANS_FONT;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#ffe27a';
        ctx.fillText('🛡️ 기지 HP', x + 7, y + 11);
        ctx.textAlign = 'right';
        ctx.fillStyle = ratio > 0.5 ? '#ffffff' : ratio > 0.25 ? '#ffe066' : '#ff7b7b';
        ctx.fillText(hp + ' / ' + maxLives, x + w - 7, y + 11);
        // HP 바 트랙
        var bx2 = x + 6, bw2 = w - 12, by2 = y + 18, bh2 = 13;
        rr(ctx, bx2, by2, bw2, bh2, 6.5); ctx.fillStyle = '#070b1c'; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.lineWidth = 1; ctx.stroke();
        // 방금 잃은 HP 잔상 (천천히 줄어드는 붉은 바)
        var shown = clamp(state.hpShown / maxLives, 0, 1);
        if (shown > ratio + 0.002) {
          rr(ctx, bx2, by2, Math.max(4, bw2 * shown), bh2, 6.5);
          ctx.fillStyle = 'rgba(255,110,100,.8)'; ctx.fill();
        }
        // 현재 HP 필
        if (ratio > 0.001) {
          var fw = Math.max(5, bw2 * ratio);
          var fg2 = ctx.createLinearGradient(0, by2, 0, by2 + bh2);
          if (ratio > 0.5) { fg2.addColorStop(0, '#86efac'); fg2.addColorStop(0.5, '#22c55e'); fg2.addColorStop(1, '#15803d'); }
          else if (ratio > 0.25) { fg2.addColorStop(0, '#fde68a'); fg2.addColorStop(0.5, '#facc15'); fg2.addColorStop(1, '#a16207'); }
          else { fg2.addColorStop(0, '#fca5a5'); fg2.addColorStop(0.5, '#ef4444'); fg2.addColorStop(1, '#991b1b'); }
          rr(ctx, bx2, by2, fw, bh2, 6.5); ctx.fillStyle = fg2; ctx.fill();
          // 유리 광택
          ctx.save(); ctx.globalAlpha = 0.32; ctx.fillStyle = '#ffffff';
          rr(ctx, bx2 + 2, by2 + 1.6, Math.max(2, fw - 4), bh2 * 0.42, 3); ctx.fill();
          ctx.restore();
          // 위험 시 맥박
          if (ratio <= 0.25) {
            ctx.save();
            ctx.globalAlpha = 0.25 + 0.25 * Math.sin(time * 9);
            rr(ctx, bx2, by2, fw, bh2, 6.5); ctx.fillStyle = '#ff4d4d'; ctx.fill();
            ctx.restore();
          }
        }
        // 5칸 눈금
        ctx.strokeStyle = 'rgba(8,12,30,.6)'; ctx.lineWidth = 1.4;
        for (var tk = 1; tk < 4; tk++) {
          var tx2 = bx2 + bw2 * (tk / 4);
          ctx.beginPath(); ctx.moveTo(tx2, by2 + 1.5); ctx.lineTo(tx2, by2 + bh2 - 1.5); ctx.stroke();
        }
        // 피격 시 테두리 번쩍
        if (flash > 0) {
          rr(ctx, x - 2, y - 2, w + 4, h + 4, 11);
          ctx.strokeStyle = 'rgba(255,80,80,' + (flash * 0.95).toFixed(2) + ')';
          ctx.lineWidth = 3.5; ctx.stroke();
        }
        ctx.restore();
      }

      function draw() {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.globalAlpha = 1;

        // 기지 피격 시 화면 흔들림
        var shk = state.shake > 0 ? Math.min(1, state.shake / 0.28) : 0;
        ctx.save();
        if (shk > 0) {
          ctx.fillStyle = '#19266a'; ctx.fillRect(0, 0, W, H);
          ctx.translate(Math.sin(state.simTime * 95) * 5 * shk, Math.cos(state.simTime * 81) * 4 * shk);
        }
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

        // 선택된 타워 칸 강조 + 업그레이드 배지
        if (selT) {
          ctx.strokeStyle = '#ffd166';
          ctx.lineWidth = 3.4;
          ctx.save();
          ctx.shadowColor = 'rgba(255,210,90,.9)'; ctx.shadowBlur = 8;
          rr(ctx, selT.c * CELL + 3, selT.r * CELL + 3, CELL - 6, CELL - 6, 10);
          ctx.stroke();
          ctx.restore();
          if (selT.level < 3) {
            var upBob = Math.sin(state.simTime * 5) * 2;
            ctx.save();
            ctx.translate(selT.x, selT.y - CELL * 0.98 + upBob);
            ctx.fillStyle = 'rgba(255,206,60,.97)';
            rr(ctx, -30, -11, 60, 22, 11); ctx.fill();
            ctx.strokeStyle = '#1c2258'; ctx.lineWidth = 2; ctx.stroke();
            ctx.fillStyle = '#1c1226';
            ctx.font = '900 11px ' + SANS_FONT;
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText('⬆ 업그레이드', 0, 1);
            ctx.restore();
          }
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
        ctx.restore(); // 화면 흔들림 해제

        // 기지 HP 게이지 — 흔들림과 무관하게 맨 위에 항상 선명하게 고정 표시
        drawBaseHpBar(state.simTime);

        // 떠오르는 글자
        for (var n = 0; n < state.floats.length; n++) {
          var fl = state.floats[n];
          var lk = Math.min(1, fl.age / fl.life);
          var fsz = fl.size || 15;
          ctx.save();
          ctx.globalAlpha = 1 - lk * lk;
          var pop = fsz >= 20 ? 1 + 0.3 * Math.max(0, 1 - fl.age * 9) : 1;
          ctx.translate(fl.x, fl.y);
          ctx.scale(pop, pop);
          ctx.font = (fsz >= 20 ? '900 ' : 'bold ') + fsz + 'px Pretendard, -apple-system, "Malgun Gothic", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.lineWidth = Math.max(3, fsz * 0.22);
          ctx.strokeStyle = 'rgba(15,23,42,.85)';
          ctx.strokeText(fl.text, 0, 0);
          ctx.fillStyle = fl.color;
          ctx.fillText(fl.text, 0, 0);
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

        if (state.baseFlash > 0) state.baseFlash = Math.max(0, state.baseFlash - dt);
        if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);
        state.hpShown += (state.lives - state.hpShown) * Math.min(1, dt * 5);
        if (Math.abs(state.lives - state.hpShown) < 0.02) state.hpShown = state.lives;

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
      // Esc: 선택한 타워/설치 모드가 있을 때는 선택 해제, 없을 때는 공통 일시정지(app.js)
      if (Arcade.setEscGuard) Arcade.setEscGuard(function () { return !!(state.buildMode || state.selectedTowerId); });
      rafId = window.requestAnimationFrame(frame);

      return {
        destroy: function () {
          destroyed = true;
          if (Arcade.setEscGuard) Arcade.setEscGuard(null);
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
