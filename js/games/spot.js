/* 동구 아케이드 — 게임 14: 틀린그림찾기
   2D Canvas 일러스트 — 눈에 딱 들어오는 정면 2D 그림 두 장을 비교해 다른 곳 8곳을 찾는 관찰 퍼즐
   · 스테이지마다 완전히 다른 테마 7종 (숲속 오두막 · 바닷가 등대 · 거리 카페 · 회전목마 · 우주 정거장 · 겨울 눈마을 · 사막 오아시스)
   · 화면 구석구석까지 소품·패턴·창살·간판·꽃·나뭇잎·바위·구름·별·조명·동물·장식으로 오밀조밀하게 채운 고난도 일러스트
   · 모든 차이는 variant 플래그로만 그려지고, 등록된 8개 정답 원 밖의 픽셀은 원본·변형이 100% 동일
   · 픽셀 diff 자동 검증용 _spotTest API 포함 (게임 동작에는 영향 없음) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };
  var BEST_KEY = 'best_spot';
  var TAU = Math.PI * 2;
  var DIFF_COUNT = 8;
  var LW = 400, LH = 540;        // 논리 일러스트 좌표계 (모든 스테이지 공통)
  var RES = 2.5;                  // 오프스크린 장면 비트맵 배율 (1000×1350)
  var INK = '#2e2a44';

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ── 좌우(모바일 상하) 두 화면 사이 어두운 구분 띠 + 화면별 둥근 테두리 스타일 ── */
  var GAP_STYLE_ID = 'sp3-gap-style';
  function ensureGapStyle() {
    if (typeof document === 'undefined' || document.getElementById(GAP_STYLE_ID)) return;
    var st = document.createElement('style');
    st.id = GAP_STYLE_ID;
    st.textContent =
      '.sp3-gapband{position:absolute;z-index:1;pointer-events:none;' +
        'background:linear-gradient(180deg,#080c24,#161d4a 50%,#080c24);' +
        'box-shadow:inset 0 0 0 1px rgba(120,150,255,.10)}' +
      '.sp3-gapband::after{content:"";position:absolute;left:50%;top:8px;bottom:8px;width:2px;margin-left:-1px;' +
        'background:repeating-linear-gradient(180deg,rgba(150,180,255,.60) 0 5px,transparent 5px 12px);border-radius:2px}' +
      '.sp3-gapband.horiz::after{left:8px;right:8px;top:50%;bottom:auto;width:auto;height:2px;margin:-1px 0 0 0;' +
        'background:repeating-linear-gradient(90deg,rgba(150,180,255,.60) 0 5px,transparent 5px 12px)}' +
      '.sp3-frame{position:absolute;z-index:1;pointer-events:none;border-radius:12px;' +
        'border:3px solid #1a2152;box-sizing:border-box;' +
        'box-shadow:0 0 0 8px #080c24, inset 0 0 0 2px rgba(255,255,255,.28), inset 0 0 16px rgba(8,12,40,.22)}';
    document.head.appendChild(st);
  }

  /* ── 2D 그리기 프리미티브 ───────────────────────────── */
  function rrPath(c, x, y, w, h, r) {
    r = Math.min(r == null ? 0 : r, Math.abs(w) / 2, Math.abs(h) / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }
  function fs(c, fill, stroke, lw) {
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw == null ? 2.5 : lw; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
  }
  function R(c, x, y, w, h, r, fill, stroke, lw) {
    rrPath(c, x, y, w, h, r);
    fs(c, fill, stroke === undefined ? INK : stroke, lw);
  }
  function C(c, x, y, r, fill, stroke, lw) {
    c.beginPath(); c.arc(x, y, r, 0, TAU);
    fs(c, fill, stroke === undefined ? INK : stroke, lw);
  }
  function E(c, x, y, rx, ry, fill, stroke, lw) {
    c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU);
    fs(c, fill, stroke === undefined ? INK : stroke, lw);
  }
  function P(c, pts, fill, stroke, lw) {
    c.beginPath(); c.moveTo(pts[0], pts[1]);
    for (var i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.closePath();
    fs(c, fill, stroke === undefined ? INK : stroke, lw);
  }
  function L(c, x1, y1, x2, y2, col, lw) {
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2);
    c.strokeStyle = col || INK; c.lineWidth = lw || 2.5; c.lineCap = 'round'; c.stroke();
  }
  function starPath(c, cx, cy, n, ro, ri, rot) {
    c.beginPath();
    for (var i = 0; i < n * 2; i++) {
      var rr0 = (i % 2 === 0) ? ro : ri;
      var a = (rot || 0) + i * Math.PI / n;
      var x = cx + Math.cos(a) * rr0, y = cy + Math.sin(a) * rr0;
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.closePath();
  }
  function star(c, cx, cy, n, ro, ri, rot, fill, stroke, lw) {
    starPath(c, cx, cy, n, ro, ri, rot);
    fs(c, fill, stroke === undefined ? INK : stroke, lw);
  }
  function sparkle(c, cx, cy, ro, fill, stroke) {
    c.beginPath();
    for (var i = 0; i < 8; i++) {
      var rr0 = (i % 2 === 0) ? ro : ro * 0.30;
      var a = i * Math.PI / 4;
      var x = cx + Math.cos(a) * rr0, y = cy + Math.sin(a) * rr0;
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.closePath();
    fs(c, fill || '#ffe27a', stroke === undefined ? '#c99a1a' : stroke, 2);
  }
  function cloud(c, x, y, s, col) {
    c.save(); c.translate(x, y); c.scale(s, s);
    c.fillStyle = col || '#ffffff';
    c.beginPath();
    c.arc(-24, 4, 15, 0, TAU); c.arc(-6, -8, 20, 0, TAU);
    c.arc(16, -3, 18, 0, TAU); c.arc(32, 6, 13, 0, TAU); c.arc(6, 8, 16, 0, TAU);
    c.fill();
    c.restore();
  }
  function drawSun(c, x, y, r, fill, stroke, rayCol) {
    c.save();
    c.strokeStyle = rayCol || '#ffb020'; c.lineWidth = 4; c.lineCap = 'round';
    for (var i = 0; i < 8; i++) {
      var a = i / 8 * TAU;
      c.beginPath();
      c.moveTo(x + Math.cos(a) * (r + 6), y + Math.sin(a) * (r + 6));
      c.lineTo(x + Math.cos(a) * (r + 13), y + Math.sin(a) * (r + 13));
      c.stroke();
    }
    c.restore();
    C(c, x, y, r, fill || '#ffd94a', stroke || '#e8a020', 2.5);
  }
  function bird(c, x, y, s, col) {
    c.save(); c.translate(x, y); c.scale(s, s);
    c.strokeStyle = col || '#3b4a66'; c.lineWidth = 3; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(-16, 0); c.quadraticCurveTo(-8, -11, 0, 0); c.quadraticCurveTo(8, -11, 16, 0);
    c.stroke();
    c.restore();
  }
  function flower(c, x, y, s, petal, centerCol) {
    s = s || 1;
    var by = y, fy = by - 24 * s;
    c.save();
    L(c, x, by, x, fy + 6 * s, '#3f8f52', 3.2 * s);
    E(c, x + 7 * s, by - 12 * s, 7 * s, 3.5 * s, '#4fae64', '#2f7a45', 1.5);
    for (var i = 0; i < 5; i++) {
      var a = i / 5 * TAU - Math.PI / 2 + 0.25;
      C(c, x + Math.cos(a) * 7.5 * s, fy + Math.sin(a) * 7.5 * s, 6.5 * s, petal, INK, 2);
    }
    C(c, x, fy, 4.5 * s, centerCol || '#ffe27a', INK, 1.6);
    c.restore();
  }
  function pine(c, x, baseY, s, fill) {
    L(c, x, baseY, x, baseY - 22 * s, '#7a5230', 8 * s);
    P(c, [x - 28 * s, baseY - 16 * s, x + 28 * s, baseY - 16 * s, x, baseY - 62 * s], fill || '#3f9e63', INK, 2.5);
    P(c, [x - 22 * s, baseY - 38 * s, x + 22 * s, baseY - 38 * s, x, baseY - 80 * s], fill || '#3f9e63', INK, 2.5);
    P(c, [x - 16 * s, baseY - 58 * s, x + 16 * s, baseY - 58 * s, x, baseY - 100 * s], fill || '#3f9e63', INK, 2.5);
  }
  function snowPine(c, x, baseY, s) {
    L(c, x, baseY, x, baseY - 20 * s, '#7a5230', 7 * s);
    P(c, [x - 30 * s, baseY - 14 * s, x + 30 * s, baseY - 14 * s, x, baseY - 56 * s], '#2f8a58', INK, 2.5);
    P(c, [x - 24 * s, baseY - 36 * s, x + 24 * s, baseY - 36 * s, x, baseY - 74 * s], '#2f8a58', INK, 2.5);
    P(c, [x - 17 * s, baseY - 56 * s, x + 17 * s, baseY - 56 * s, x, baseY - 94 * s], '#2f8a58', INK, 2.5);
    P(c, [x - 12 * s, baseY - 82 * s, x + 12 * s, baseY - 82 * s, x, baseY - 96 * s], '#ffffff', '#b7d2ee', 2);
    P(c, [x - 17 * s, baseY - 52 * s, x + 17 * s, baseY - 52 * s, x, baseY - 62 * s], '#ffffff', '#b7d2ee', 2);
  }
  function rnd(n) { var x = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); }

  /* ── 오밀조밀 디테일 헬퍼 (텍스처·소품·동물) ────────── */
  function dot(c, x, y, r, col) {
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = col; c.fill();
  }
  function oval(c, x, y, rx, ry, rot, col) {
    c.beginPath(); c.ellipse(x, y, rx, ry, rot || 0, 0, TAU); c.fillStyle = col; c.fill();
  }
  function polyPath(c, pts) {
    c.beginPath(); c.moveTo(pts[0], pts[1]);
    for (var i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.closePath();
  }
  function grassTuft(c, x, y, s, col) {
    col = col || '#2f8a4a'; s = s || 1;
    L(c, x - 4 * s, y, x - 7 * s, y - 9 * s, col, 2.4 * s);
    L(c, x, y, x, y - 13 * s, col, 2.4 * s);
    L(c, x + 4 * s, y, x + 7 * s, y - 9 * s, col, 2.4 * s);
  }
  function bush(c, x, y, s, col, light) {
    col = col || '#4fae64'; light = light || '#8fe09a'; s = s || 1;
    var dk = '#2c7a45';
    C(c, x - 15 * s, y, 14 * s, col, dk, 2.2);
    C(c, x + 15 * s, y, 13 * s, col, dk, 2.2);
    C(c, x, y - 9 * s, 17 * s, col, dk, 2.2);
    dot(c, x - 6 * s, y - 11 * s, 2.8 * s, light);
    dot(c, x + 8 * s, y - 6 * s, 2.4 * s, light);
    dot(c, x - 13 * s, y + 1 * s, 2.2 * s, light);
    dot(c, x + 14 * s, y + 2 * s, 2.2 * s, light);
  }
  function roundTree(c, x, baseY, s, leaf, dark, light, trunk) {
    leaf = leaf || '#4fae64'; dark = dark || '#2c7a45'; light = light || '#8fe09a'; trunk = trunk || '#8a5a36';
    P(c, [x - 8 * s, baseY, x + 8 * s, baseY, x + 5 * s, baseY - 66 * s, x - 5 * s, baseY - 66 * s], trunk, INK, 2.5);
    L(c, x - 2 * s, baseY - 12 * s, x - 1 * s, baseY - 52 * s, 'rgba(60,35,15,.30)', 2);
    L(c, x + 3 * s, baseY - 20 * s, x + 2 * s, baseY - 40 * s, 'rgba(60,35,15,.20)', 2);
    var blobs = [[-22, -58, 21], [20, -60, 21], [0, -84, 27], [-28, -82, 17], [28, -84, 17], [0, -54, 19]];
    for (var i = 0; i < blobs.length; i++) C(c, x + blobs[i][0] * s, baseY + blobs[i][1] * s, blobs[i][2] * s, leaf, dark, 2.4);
    dot(c, x - 12 * s, baseY - 86 * s, 5 * s, light);
    dot(c, x - 4 * s, baseY - 68 * s, 3.4 * s, light);
    dot(c, x + 14 * s, baseY - 76 * s, 4 * s, light);
    dot(c, x - 24 * s, baseY - 64 * s, 3 * s, light);
    dot(c, x + 24 * s, baseY - 66 * s, 3 * s, light);
  }
  function bricks(c, x, y, w, h, bw, bh, line, lw) {
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    c.strokeStyle = line || 'rgba(60,35,25,.32)'; c.lineWidth = lw || 1.6;
    var rows = Math.ceil(h / bh) + 1;
    for (var r = 0; r <= rows; r++) {
      var yy = y + r * bh;
      c.beginPath(); c.moveTo(x, yy); c.lineTo(x + w, yy); c.stroke();
      var off = (r % 2) * bw * 0.5;
      for (var xx = x - bw + off; xx < x + w + bw; xx += bw) {
        c.beginPath(); c.moveTo(xx, yy); c.lineTo(xx, yy + bh); c.stroke();
      }
    }
    c.restore();
  }
  function planks(c, x, y, w, h, vertical, n, line, lw) {
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    c.strokeStyle = line || 'rgba(70,45,20,.30)'; c.lineWidth = lw || 1.6;
    for (var i = 1; i < n; i++) {
      if (vertical) { var xx = x + w * i / n; c.beginPath(); c.moveTo(xx, y); c.lineTo(xx, y + h); }
      else { var yy = y + h * i / n; c.beginPath(); c.moveTo(x, yy); c.lineTo(x + w, yy); }
      c.stroke();
    }
    c.restore();
  }
  function tileRows(c, x0, y0, x1, y1, sw, sh, col, lw) {
    c.save(); c.strokeStyle = col || 'rgba(70,30,20,.30)'; c.lineWidth = lw || 1.6;
    var row = 0;
    for (var yy = y0; yy < y1 + sh; yy += sh, row++) {
      var off = (row % 2) ? sw * 0.5 : 0;
      for (var xx = x0 - sw + off; xx < x1 + sw; xx += sw) {
        c.beginPath(); c.moveTo(xx, yy); c.lineTo(xx + sw, yy); c.arc(xx + sw / 2, yy, sw / 2, 0, Math.PI); c.closePath(); c.stroke();
      }
    }
    c.restore();
  }
  function fence(c, x0, x1, y, h, step, col, hi) {
    col = col || '#a9743f'; hi = hi || '#c9925a';
    R(c, x0, y + h * 0.28, x1 - x0, 5, 2, hi, INK, 2);
    R(c, x0, y + h * 0.62, x1 - x0, 5, 2, hi, INK, 2);
    for (var x = x0; x <= x1 + 0.1; x += step) {
      P(c, [x - 5, y + h, x + 5, y + h, x + 5, y + 6, x, y, x - 5, y + 6], col, INK, 2.2);
      L(c, x - 1.5, y + 9, x - 1.5, y + h - 4, 'rgba(70,40,15,.25)', 1.4);
    }
  }
  function pebble(c, x, y, rx, ry, col) {
    E(c, x, y, rx, ry, col || '#c9c2b6', '#8e8779', 1.8);
    dot(c, x - rx * 0.25, y - ry * 0.3, rx * 0.32, 'rgba(255,255,255,.38)');
  }
  function mushroom(c, x, y, s, cap, spots) {
    cap = cap || '#e8505b'; spots = spots || '#fff1e0'; s = s || 1;
    R(c, x - 4 * s, y - 10 * s, 8 * s, 12 * s, 3 * s, '#fff1dc', INK, 2);
    c.save();
    c.beginPath(); c.ellipse(x, y - 10 * s, 12 * s, 10 * s, 0, Math.PI, TAU); c.closePath();
    c.fillStyle = cap; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.2; c.stroke();
    c.restore();
    dot(c, x - 4 * s, y - 14 * s, 2.2 * s, spots); dot(c, x + 3 * s, y - 16 * s, 1.8 * s, spots); dot(c, x + 6 * s, y - 12 * s, 1.4 * s, spots);
  }
  function butterfly(c, x, y, s, col, col2) {
    col = col || '#ff8fb3'; col2 = col2 || '#ffd166'; s = s || 1;
    E(c, x - 6 * s, y - 3 * s, 6 * s, 5 * s, col, INK, 1.6);
    E(c, x + 6 * s, y - 3 * s, 6 * s, 5 * s, col, INK, 1.6);
    E(c, x - 4 * s, y + 4 * s, 4 * s, 3.5 * s, col2, INK, 1.4);
    E(c, x + 4 * s, y + 4 * s, 4 * s, 3.5 * s, col2, INK, 1.4);
    L(c, x, y - 5 * s, x, y + 6 * s, INK, 2);
  }
  function birdSit(c, x, y, s, col, belly, face) {
    col = col || '#e8505b'; belly = belly || '#fff1dc'; face = face || 1; s = s || 1;
    P(c, [x - face * 8 * s, y - 2 * s, x - face * 20 * s, y - 7 * s, x - face * 15 * s, y + 4 * s], col, INK, 1.8);
    E(c, x, y, 11 * s, 9 * s, col, INK, 2.2);
    E(c, x - face * 2 * s, y + 3 * s, 6 * s, 4.4 * s, belly, null);
    C(c, x + face * 8 * s, y - 8 * s, 6.5 * s, col, INK, 2.2);
    P(c, [x + face * 14 * s, y - 8 * s, x + face * 21 * s, y - 6 * s, x + face * 14 * s, y - 4 * s], '#ffb020', INK, 1.5);
    dot(c, x + face * 10 * s, y - 9 * s, 1.6 * s, INK);
    c.beginPath(); c.arc(x - face * 1 * s, y, 5 * s, 0.25, Math.PI - 0.25); c.strokeStyle = INK; c.lineWidth = 1.5; c.stroke();
  }
  function ripple(c, x, y, w, col, lw) {
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + w * 0.25, y - w * 0.18, x + w * 0.5, y);
    c.quadraticCurveTo(x + w * 0.75, y + w * 0.18, x + w, y);
    c.strokeStyle = col || 'rgba(255,255,255,.62)'; c.lineWidth = lw || 2.6; c.lineCap = 'round'; c.stroke();
  }
  function shadow(c, x, y, rx, ry) { oval(c, x, y, rx, ry, 0, 'rgba(20,30,60,.14)'); }
  function tinyStar(c, x, y, r, col, col2) {
    star(c, x, y, 4, r, r * 0.38, 0, col || '#ffe27a', col2 || '#c99a1a', 1.6);
  }
  /* ── 스테이지 1: 숲속 오두막 (오밀조밀 숲속 마당) ─────────── */
  function drawForest(c, v) {
    // 먼 숲 능선
    pine(c, 8, 406, 0.55, '#4fae64');
    pine(c, 390, 408, 0.6, '#4fae64');

    // 하늘: 해(얼굴) · 구름 · 새 · 연
    drawSun(c, 58, 66, 24);
    dot(c, 50, 62, 2.4, INK); dot(c, 66, 62, 2.4, INK);
    c.beginPath(); c.arc(58, 70, 8, 0.25, Math.PI - 0.25); c.strokeStyle = INK; c.lineWidth = 2.2; c.stroke();
    cloud(c, 300, 64, 0.95, '#ffffff');
    cloud(c, 164, 42, 0.62, '#f4fbff');
    cloud(c, 226, 92, 0.48, '#ffffff');
    cloud(c, 28, 152, 0.55, '#f4fbff');
    bird(c, 118, 120, 1.0, '#3b4a66');
    bird(c, 90, 152, 0.7, '#3b4a66');
    bird(c, 352, 96, 0.85, '#3b4a66');
    bird(c, 330, 140, 1.15, '#3b4a66');

    // 연 (꼬리 장식 포함)
    var kx = 342, ky = 176;
    c.beginPath(); c.moveTo(kx, ky + 20); c.quadraticCurveTo(372, 226, 399, 262);
    c.strokeStyle = '#8a5a36'; c.lineWidth = 2; c.stroke();
    c.beginPath(); c.moveTo(kx, ky + 22); c.quadraticCurveTo(kx - 12, ky + 44, kx + 4, ky + 64);
    c.strokeStyle = '#8a5a36'; c.lineWidth = 2; c.stroke();
    P(c, [kx - 6, ky + 34, kx + 2, ky + 30, kx - 2, ky + 40], '#3fbfc9', INK, 1.4);
    P(c, [kx - 2, ky + 54, kx + 6, ky + 50, kx + 2, ky + 60], '#b06be8', INK, 1.4);
    P(c, [kx, ky - 22, kx + 16, ky, kx, ky], '#ffd23f', INK, 2);
    P(c, [kx, ky - 22, kx - 16, ky, kx, ky], '#ff6b6b', INK, 2);
    P(c, [kx, ky + 22, kx + 16, ky, kx, ky], '#3fbfc9', INK, 2);
    P(c, [kx, ky + 22, kx - 16, ky, kx, ky], '#ff8fb3', INK, 2);

    // 나비
    butterfly(c, 150, 232, 0.95, '#ff8fb3', '#ffd166');
    butterfly(c, 302, 214, 0.8, '#7ec8ff', '#ffe27a');

    // 왼쪽 소나무 숲
    pine(c, 62, 398, 0.8, '#36945c');
    pine(c, 34, 424, 1.5, '#3f9e63');
    pine(c, 14, 456, 0.95, '#2f8a58');

    // 오른쪽 큰 사과나무
    roundTree(c, 366, 430, 1.1, '#4fae64', '#2c7a45', '#8fe09a', '#8a5a36');
    var apple = function (ax, ay, miss) {
      if (miss && v) return;   // 차이: 사과 한 개 없음
      C(c, ax, ay, 7, '#e8365d', '#8a1f33', 1.8);
      L(c, ax, ay - 6, ax + 2, ay - 11, '#7a5230', 2);
      E(c, ax + 5, ay - 9, 4, 2.2, '#4fae64', '#2c7a45', 1.2);
      dot(c, ax - 2.5, ay - 2.5, 1.8, 'rgba(255,255,255,.55)');
    };
    apple(340, 356, false); apple(360, 332, false); apple(382, 368, false); apple(346, 386, false);
    apple(388, 328, true);

    // 굴뚝 연기 (맨 위 한 줄기: 차이)
    C(c, 264, 86, 12, '#eef2f8', '#b8c6da', 2.2);
    C(c, 250, 67, 10, '#eef2f8', '#b8c6da', 2.2);
    C(c, 270, 50, 9, '#eef2f8', '#b8c6da', 2.2);
    if (!v) C(c, 257, 30, 8.5, '#eef2f8', '#b8c6da', 2.2);   // 차이 1: 맨 위 연기 한 줄기 없음
    // 굴뚝 (벽돌 무늬)
    R(c, 246, 104, 36, 100, 2, '#b98a70');
    bricks(c, 246, 104, 36, 100, 12, 8, 'rgba(70,40,30,.35)', 1.5);
    R(c, 240, 96, 48, 12, 3, '#7d5f4c');

    // 오두막 벽체
    R(c, 88, 248, 224, 164, 8, '#f8e8ca');
    planks(c, 88, 248, 224, 164, false, 9, 'rgba(150,110,70,.14)', 1.4);
    R(c, 88, 248, 9, 164, 2, '#a9743f');
    R(c, 303, 248, 9, 164, 2, '#a9743f');
    L(c, 92, 262, 92, 400, 'rgba(70,40,15,.25)', 1.5);
    L(c, 307, 262, 307, 400, 'rgba(70,40,15,.25)', 1.5);

    // 지붕 (비늘 기와 무늬)
    c.save();
    polyPath(c, [200, 144, 74, 250, 326, 250]); c.clip();
    c.fillStyle = '#c4573c'; c.fillRect(60, 140, 280, 120);
    tileRows(c, 80, 152, 320, 250, 17, 11, 'rgba(110,35,25,.34)', 1.6);
    c.restore();
    P(c, [200, 144, 74, 250, 326, 250], null, INK, 2.8);
    R(c, 68, 244, 264, 13, 5, '#a8452f');
    C(c, 200, 144, 4.5, '#a8452f', INK, 2);
    // 다락 창
    C(c, 200, 210, 17, '#8a5a36', INK, 2.4);
    C(c, 200, 210, 12, '#ffe27a', INK, 2);
    L(c, 188, 210, 212, 210, '#8a5a36', 2.4);
    L(c, 200, 198, 200, 222, '#8a5a36', 2.4);

    // 지붕 위 파랑새 (차이)
    if (!v) birdSit(c, 232, 170, 1.15, '#3b7fd0', '#ffd166', 1);   // 차이 2: 지붕 위 새 한 마리 없음

    // 왼쪽 창문 (차이: 유리 색)
    R(c, 104, 274, 64, 60, 7, '#8a5a36');
    R(c, 112, 282, 48, 44, 3, v ? '#ff8fc7' : '#ffe27a');   // 차이 3: 왼쪽 창문 유리 색
    L(c, 136, 282, 136, 326, '#8a5a36', 3);
    L(c, 112, 304, 160, 304, '#8a5a36', 3);
    L(c, 116, 287, 116, 301, 'rgba(255,255,255,.55)', 2);
    // 왼쪽 창가 화분 (고정)
    R(c, 100, 334, 72, 13, 4, '#8a5a36');
    L(c, 104, 340, 168, 340, 'rgba(70,40,15,.3)', 1.4);
    E(c, 121, 336, 5, 2.5, '#4fae64', '#2c7a45', 1.2); E(c, 155, 336, 5, 2.5, '#4fae64', '#2c7a45', 1.2);
    C(c, 112, 331, 8, '#ff5c8a', INK, 2); C(c, 130, 329, 8, '#ffd166', INK, 2); C(c, 148, 331, 8, '#ff8fb3', INK, 2); C(c, 164, 329, 8, '#ffffff', INK, 2);

    // 오른쪽 창문 + 셔터
    R(c, 228, 276, 11, 58, 3, '#3f9b86');
    R(c, 297, 276, 11, 58, 3, '#3f9b86');
    for (var sy = 283; sy < 330; sy += 8) { L(c, 231, sy, 236, sy, 'rgba(15,60,50,.38)', 1.4); L(c, 300, sy, 305, sy, 'rgba(15,60,50,.38)', 1.4); }
    R(c, 240, 276, 56, 58, 7, '#8a5a36');
    R(c, 247, 283, 42, 44, 3, '#ffe27a');
    L(c, 268, 283, 268, 327, '#8a5a36', 3);
    L(c, 247, 305, 289, 305, '#8a5a36', 3);
    L(c, 251, 288, 251, 302, 'rgba(255,255,255,.55)', 2);
    // 오른쪽 창가 화분 (꽃 한 송이 색: 차이)
    R(c, 232, 334, 72, 13, 4, '#8a5a36');
    L(c, 236, 340, 300, 340, 'rgba(70,40,15,.3)', 1.4);
    E(c, 252, 336, 5, 2.5, '#4fae64', '#2c7a45', 1.2); E(c, 284, 336, 5, 2.5, '#4fae64', '#2c7a45', 1.2);
    C(c, 244, 331, 8, '#ff5c8a', INK, 2); C(c, 260, 329, 8, '#ffd166', INK, 2); C(c, 276, 331, 8, '#ff8fb3', INK, 2);
    C(c, 292, 329, 8, v ? '#9b6be8' : '#ff9f3d', INK, 2);   // 차이 4: 오른쪽 화분 꽃 한 송이 색

    // 문 (나무 문)
    var doorCol = '#8a5a36';
    R(c, 182, 318, 46, 80, 5, doorCol);
    planks(c, 184, 320, 42, 76, true, 4, 'rgba(0,0,0,.18)', 1.4);
    R(c, 190, 326, 22, 15, 3, '#ffe27a', INK, 2);
    L(c, 201, 326, 201, 341, '#8a5a36', 2);
    // 문 화환
    C(c, 205, 358, 12, '#3f9e63', '#2c7a45', 2.4);
    C(c, 205, 358, 5.5, doorCol, null);
    dot(c, 199, 352, 2, '#ff8fb3'); dot(c, 210, 354, 2, '#ffd166'); dot(c, 204, 366, 2, '#ff8fb3');
    P(c, [205, 372, 197, 367, 200, 377], '#e8365d', INK, 1.5);
    P(c, [205, 372, 213, 367, 210, 377], '#e8365d', INK, 1.5);
    C(c, 205, 372, 2, '#ffd54a', INK, 1);
    C(c, 220, 362, 3.5, '#ffd54a', '#8a6a1f', 1.5);
    R(c, 182, 332, 5, 11, 2, '#6b6b7a', INK, 1.4);
    R(c, 182, 378, 5, 11, 2, '#6b6b7a', INK, 1.4);
    // 문 위 처마 등불 (차이: 불빛 색)
    L(c, 205, 257, 205, 267, '#37474f', 2.6);
    R(c, 196, 266, 18, 6, 2, '#37474f');
    R(c, 197, 272, 16, 20, 4, v ? '#8fe8ff' : '#ffe27a', INK, 2);   // 차이 6: 처마 등불 색
    R(c, 200, 291, 10, 4, 2, '#37474f');
    L(c, 205, 277, 205, 287, 'rgba(255,255,255,.55)', 2);

    // 돌 기초 · 문턱
    R(c, 88, 396, 224, 16, 4, '#b7a58a');
    bricks(c, 88, 396, 224, 16, 18, 8, 'rgba(80,65,45,.35)', 1.4);
    R(c, 174, 402, 62, 10, 3, '#c9b79c');

    // 우체통 (차이: 색)
    L(c, 344, 378, 344, 432, '#7d5f4c', 6);
    R(c, 322, 346, 44, 32, 8, v ? '#2fb8a8' : '#e8365d');   // 차이 7: 우체통 색
    R(c, 333, 355, 20, 4, 2, '#2e2a44', null);
    C(c, 360, 366, 2.2, '#ffffff', INK, 1.2);
    L(c, 362, 348, 362, 336, '#8a5a36', 2.6);
    P(c, [362, 336, 374, 341, 362, 346], '#ffd54a', INK, 1.6);
    E(c, 336, 376, 10, 3, 'rgba(20,30,60,.16)', null);

    // 마당 장식: 통나무 통
    R(c, 312, 396, 28, 30, 4, '#a9743f');
    planks(c, 312, 396, 28, 30, true, 4, 'rgba(70,40,15,.32)', 1.5);
    L(c, 312, 404, 340, 404, '#6b6b7a', 2.6); L(c, 312, 418, 340, 418, '#6b6b7a', 2.6);
    E(c, 326, 396, 14, 5, '#c9925a', INK, 2);

    // 잔디 · 길
    shadow(c, 200, 434, 96, 12);
    var stepStone = function (x, y, rx, ry) { E(c, x, y, rx, ry, '#eedcb4', '#c9b184', 2.2); L(c, x - rx * 0.4, y - 1, x + rx * 0.2, y + 1, 'rgba(160,130,80,.35)', 1.5); };
    stepStone(207, 432, 23, 8); stepStone(194, 456, 21, 7.5); stepStone(190, 482, 21, 7.5); stepStone(205, 508, 22, 8); stepStone(192, 534, 20, 7.5);

    // 왼쪽 울타리 + 꽃밭
    fence(c, 2, 128, 464, 36, 15);
    flower(c, 28, 532, 1.1, '#ff8fb3');
    flower(c, 58, 518, 0.9, '#ffd166');
    flower(c, 84, 534, 1.3, v ? '#9b6be8' : '#ff5c8a');   // 차이 8: 꽃밭 꽃 한 송이 색
    flower(c, 116, 530, 1.15, '#ffd166');
    flower(c, 146, 524, 0.9, '#ffffff');
    flower(c, 12, 480, 0.7, '#ffffff');
    flower(c, 160, 508, 0.7, '#ff8fb3');
    // 꽃밭 돌 테두리
    pebble(c, 18, 536, 8, 4, '#cfc8bc'); pebble(c, 44, 536, 7, 3.6, '#c2bcb0'); pebble(c, 104, 538, 8, 4, '#cfc8bc'); pebble(c, 134, 538, 7, 3.4, '#c2bcb0'); pebble(c, 170, 532, 8, 4, '#cfc8bc');

    // 길가 고양이
    var catCol = '#f2a04a';
    c.save(); c.beginPath(); c.moveTo(268, 492); c.quadraticCurveTo(284, 488, 276, 472); c.strokeStyle = catCol; c.lineWidth = 6; c.lineCap = 'round'; c.stroke(); c.restore();
    E(c, 253, 484, 13, 16, catCol, INK, 2.2);
    E(c, 244, 498, 6, 4, catCol, INK, 1.8); E(c, 262, 498, 6, 4, catCol, INK, 1.8);
    C(c, 253, 462, 11.5, catCol, INK, 2.2);
    P(c, [244, 456, 247, 444, 254, 452], catCol, INK, 1.8);
    P(c, [262, 456, 259, 444, 252, 452], catCol, INK, 1.8);
    dot(c, 249, 461, 1.8, INK); dot(c, 257, 461, 1.8, INK);
    P(c, [251, 466, 255, 466, 253, 469], '#ff8fa3', null);
    R(c, 244, 470, 18, 5, 2, '#e8365d', INK, 1.4);
    L(c, 240, 464, 230, 461, 'rgba(46,42,68,.6)', 1.4); L(c, 240, 467, 230, 468, 'rgba(46,42,68,.6)', 1.4);
    L(c, 266, 464, 276, 461, 'rgba(46,42,68,.6)', 1.4); L(c, 266, 467, 276, 468, 'rgba(46,42,68,.6)', 1.4);

    // 오른쪽 울타리 · 물뿌리개 · 버섯
    fence(c, 292, 398, 470, 32, 15);
    shadow(c, 314, 530, 26, 6);
    c.beginPath(); c.arc(330, 512, 9, -Math.PI / 2, Math.PI / 2); c.strokeStyle = '#2f7888'; c.lineWidth = 4; c.stroke();
    R(c, 298, 502, 32, 26, 5, '#3f9fb0');
    L(c, 298, 512, 282, 494, '#3f9fb0', 5);
    E(c, 280, 492, 6, 4, '#2f7888', INK, 1.6);
    L(c, 304, 508, 304, 524, 'rgba(255,255,255,.4)', 2);
    mushroom(c, 344, 508, 1.3, '#e8505b');
    mushroom(c, 364, 522, 1.0, '#e8505b');
    mushroom(c, 384, 504, 0.85, '#ff9f3d');

    // 풀숲 디테일
    grassTuft(c, 14, 446, 1.1); grassTuft(c, 54, 446, 1.0); grassTuft(c, 132, 452, 1.1);
    grassTuft(c, 284, 452, 1.0); grassTuft(c, 392, 464, 1.1); grassTuft(c, 20, 514, 1.0);
    grassTuft(c, 172, 534, 1.1); grassTuft(c, 292, 536, 1.0); grassTuft(c, 386, 534, 1.1);
    grassTuft(c, 110, 470, 0.9); grassTuft(c, 300, 484, 0.9);
    pebble(c, 306, 520, 6, 3, '#cfc8bc'); pebble(c, 232, 524, 5, 2.6, '#c2bcb0');
  }
  /* ── 스테이지 2: 바닷가 등대와 어시장 선착장 ─────────────────── */
  function drawLighthouse(c, v) {
    // 하늘: 해 · 구름 · 갈매기 떼
    drawSun(c, 334, 58, 24);
    cloud(c, 86, 62, 1.0, '#ffffff');
    cloud(c, 206, 42, 0.62, '#f4fbff');
    cloud(c, 36, 120, 0.52, '#f4fbff');
    cloud(c, 374, 130, 0.5, '#ffffff');
    bird(c, 150, 148, 0.95, '#5b728e');
    bird(c, 318, 142, 0.8, '#5b728e');
    bird(c, 118, 108, 0.7, '#5b728e');
    bird(c, 356, 92, 0.85, '#5b728e');
    if (!v) bird(c, 256, 100, 1.15, '#5b728e');   // 차이 0: 갈매기 한 마리 없음

    // 먼 섬과 작은 돛배
    E(c, 258, 308, 42, 9, '#8fcf9a', '#5aa877', 1.8);
    E(c, 270, 303, 18, 6, '#7cc48a', null);
    R(c, 244, 295, 14, 10, 2, '#fff1db', INK, 1.6);
    P(c, [241, 296, 251, 288, 261, 296], '#e8505b', INK, 1.6);
    P(c, [172, 320, 198, 320, 193, 327, 177, 327], '#8a5a36', INK, 1.4);
    P(c, [186, 296, 186, 318, 199, 318], '#fffaf0', INK, 1.4);
    P(c, [183, 302, 183, 318, 174, 318], '#ffe9c4', INK, 1.4);
    ripple(c, 96, 344, 30, 'rgba(255,255,255,.55)', 2.4);
    ripple(c, 250, 356, 40, 'rgba(255,255,255,.5)', 2.4);

    // 큰 요트 (돛 · 줄무늬 · 깃발)
    P(c, [266, 346, 316, 346, 316, 236], '#ffe9c4', INK, 2.4);
    P(c, [324, 344, 324, 220, 392, 344], '#fffaf0', INK, 2.6);
    P(c, [324, 240, 334.6, 240, 341, 252, 324, 252], '#bfe6ff', null);
    P(c, [324, 276, 353.8, 276, 363.4, 294, 324, 294], v ? '#3fbf7a' : '#f08a3d', null);   // 차이 1: 돛 줄무늬 색
    L(c, 320, 376, 320, 204, '#7a5230', 6);
    L(c, 320, 346, 388, 346, '#7a5230', 4);
    P(c, [258, 348, 392, 348, 374, 382, 278, 382], '#b5563c', INK, 2.6);
    L(c, 266, 360, 384, 360, '#fff1db', 4);
    C(c, 298, 370, 3, '#bfeaff', INK, 1.4); C(c, 322, 370, 3, '#bfeaff', INK, 1.4); C(c, 348, 370, 3, '#bfeaff', INK, 1.4);
    // 깃발 (차이: 방향)
    if (v) P(c, [320, 206, 294, 215, 320, 224], '#e8365d', INK, 2);   // 차이 2: 깃발 방향
    else P(c, [320, 206, 346, 215, 320, 224], '#e8365d', INK, 2);

    // 바다 위 부표 두 개 (노란 부표: 차이)
    L(c, 168, 348, 168, 332, '#37474f', 3);
    P(c, [168, 348, 158, 374, 178, 374], '#e8505b');
    E(c, 168, 376, 13, 6, '#e8505b');
    L(c, 160, 360, 176, 360, '#fff1db', 2.4);
    C(c, 168, 330, 4, '#ffe27a', INK, 1.5);
    if (!v) {   // 차이 3: 노란 부표 한 개 없음
      L(c, 216, 346, 216, 330, '#37474f', 3);
      P(c, [216, 346, 205, 374, 227, 374], '#ffb020');
      E(c, 216, 376, 15, 7, '#ffb020');
      L(c, 207, 360, 225, 360, '#fff7e0', 2.4);
      C(c, 216, 328, 4, '#ffe27a', INK, 1.5);
    }
    ripple(c, 150, 392, 30, 'rgba(255,255,255,.5)', 2.4);
    ripple(c, 192, 390, 26, 'rgba(255,255,255,.5)', 2.4);

    // 관리인 집 (등대 왼쪽, 작은 집)
    R(c, 50, 314, 15, 30, 2, '#9b7a63');
    bricks(c, 50, 314, 15, 30, 8, 6, 'rgba(60,40,30,.35)', 1.2);
    C(c, 57, 302, 7, '#eef2f8', '#b8c6da', 1.8);
    C(c, 46, 290, 5.5, '#eef2f8', '#b8c6da', 1.8);
    R(c, 2, 356, 62, 60, 4, '#fff1db');
    planks(c, 2, 356, 62, 60, false, 5, 'rgba(150,110,70,.14)', 1.4);
    c.save();
    polyPath(c, [-8, 360, 32, 322, 72, 360]); c.clip();
    c.fillStyle = '#3f7fae'; c.fillRect(-10, 320, 86, 44);
    tileRows(c, -4, 330, 70, 362, 13, 8, 'rgba(15,40,70,.32)', 1.4);
    c.restore();
    P(c, [-8, 360, 32, 322, 72, 360], null, INK, 2.6);
    R(c, 6, 384, 16, 32, 4, '#7a5230');
    L(c, 11, 388, 11, 412, 'rgba(0,0,0,.2)', 1.4); L(c, 16, 388, 16, 412, 'rgba(0,0,0,.2)', 1.4);
    C(c, 19, 400, 2.2, '#ffd54a', '#8a6a1f', 1.2);
    R(c, 28, 374, 26, 22, 3, '#ffe27a', INK, 2);
    L(c, 41, 374, 41, 396, '#8a5a36', 2.2);
    L(c, 28, 385, 54, 385, '#8a5a36', 2.2);
    R(c, 26, 396, 30, 7, 3, '#8a5a36');
    dot(c, 33, 394, 3.2, '#ff5c8a'); dot(c, 44, 393, 3.2, '#ffd166'); dot(c, 52, 394, 3.2, '#ff8fb3');

    // 절벽 바위
    P(c, [0, 474, 0, 436, 24, 424, 52, 430, 78, 420, 116, 424, 156, 420, 204, 428, 244, 440, 262, 456, 270, 474], '#8d99ae');
    L(c, 30, 434, 22, 452, 'rgba(50,60,80,.35)', 2.2); L(c, 40, 444, 52, 458, 'rgba(50,60,80,.3)', 2);
    L(c, 70, 428, 78, 444, 'rgba(50,60,80,.35)', 2.2); L(c, 122, 430, 132, 448, 'rgba(50,60,80,.3)', 2);
    L(c, 190, 434, 182, 452, 'rgba(50,60,80,.3)', 2); L(c, 226, 446, 236, 462, 'rgba(50,60,80,.3)', 2);
    L(c, 106, 440, 118, 456, 'rgba(255,255,255,.22)', 4);
    L(c, 210, 440, 222, 452, 'rgba(255,255,255,.18)', 4);
    E(c, 12, 470, 16, 6, '#7d8899', null); E(c, 52, 472, 20, 6, '#7d8899', null); E(c, 250, 470, 16, 6, '#7d8899', null);
    grassTuft(c, 24, 428, 0.9, '#5faa6a'); grassTuft(c, 104, 426, 0.9, '#5faa6a'); grassTuft(c, 232, 442, 0.9, '#5faa6a');

    // 등대
    function lhX(y) { var t = (416 - y) / 260; return [46 + 22 * t, 150 - 26 * t]; }
    function lhBand(y0, y1, col) {
      var a = lhX(y0), b = lhX(y1);
      P(c, [a[0], y0, a[1], y0, b[1], y1, b[0], y1], col, null);
    }
    E(c, 98, 424, 66, 14, '#b5bfca', '#7d8899', 2.2);
    P(c, [46, 416, 150, 416, 124, 156, 68, 156], '#f7f7f2', null);
    lhBand(392, 416, '#cfd5db');
    c.save();
    polyPath(c, [lhX(392)[0], 392, lhX(392)[1], 392, lhX(416)[1], 416, lhX(416)[0], 416]); c.clip();
    bricks(c, 40, 392, 120, 26, 15, 8, 'rgba(90,100,115,.35)', 1.4);
    c.restore();
    lhBand(334, 376, '#e8505b');
    lhBand(250, 290, '#e8505b');
    lhBand(186, 206, v ? '#3f7fd0' : '#e8505b');   // 차이 4: 등대 위쪽 줄무늬 색
    for (var ly = 218; ly < 392; ly += 34) {
      if ((ly > 246 && ly < 294) || (ly > 330 && ly < 380)) continue;
      var lxr = lhX(ly);
      L(c, lxr[0] + 5, ly, lxr[1] - 5, ly, 'rgba(120,130,150,.25)', 1.4);
    }
    P(c, [46, 416, 150, 416, 124, 156, 68, 156], null, INK, 2.8);
    // 둥근 창 2개
    C(c, 98, 228, 8, '#bfeaff', INK, 2.2);
    L(c, 90, 228, 106, 228, '#37474f', 2); L(c, 98, 220, 98, 236, '#37474f', 2);
    C(c, 98, 314, 8, '#bfeaff', INK, 2.2);
    L(c, 90, 314, 106, 314, '#37474f', 2); L(c, 98, 306, 98, 322, '#37474f', 2);
    // 문
    R(c, 84, 368, 28, 46, 10, '#7a5230', INK, 2.4);
    L(c, 93, 372, 93, 412, 'rgba(0,0,0,.22)', 1.4); L(c, 102, 372, 102, 412, 'rgba(0,0,0,.22)', 1.4);
    C(c, 104, 392, 2.4, '#ffd54a', '#8a6a1f', 1.2);
    R(c, 78, 412, 40, 6, 2, '#7d8899');

    // 등대 빛줄기
    P(c, [120, 128, 252, 98, 252, 170, 120, 148], 'rgba(255,238,150,.32)', null);
    P(c, [76, 128, 0, 112, 0, 170, 76, 148], 'rgba(255,238,150,.20)', null);
    // 전망대 · 등탑
    R(c, 60, 148, 76, 10, 3, '#37474f');
    L(c, 62, 132, 134, 132, '#37474f', 3);
    for (var px = 62; px <= 134; px += 9) L(c, px, 132, px, 148, '#37474f', 2.2);
    R(c, 76, 118, 44, 32, 5, '#d9f4ff', INK, 2.4);
    C(c, 98, 136, 9, '#ffe27a', '#e8a020', 2);
    L(c, 84, 120, 84, 148, '#37474f', 2.4); L(c, 112, 120, 112, 148, '#37474f', 2.4);
    L(c, 76, 134, 120, 134, '#37474f', 2.2);
    c.save();
    polyPath(c, [74, 120, 98, 84, 122, 120]); c.clip();
    c.fillStyle = '#2f6f8f'; c.fillRect(70, 82, 56, 40);
    tileRows(c, 76, 90, 122, 122, 12, 8, 'rgba(10,40,60,.4)', 1.5);
    c.restore();
    P(c, [74, 120, 98, 84, 122, 120], null, INK, 2.6);
    L(c, 98, 84, 98, 72, '#37474f', 3);
    C(c, 98, 69, 4.5, '#ffd54a', INK, 2);
    // 전망대 난간 위 갈매기
    birdSit(c, 128, 127, 0.8, '#ffffff', '#dfe8f2', -1);

    // 선착장
    R(c, 244, 398, 10, 34, 2, '#7d5f4c', INK, 2.2);
    R(c, 294, 404, 10, 28, 2, '#7d5f4c', INK, 2.2);
    R(c, 344, 406, 10, 26, 2, '#7d5f4c', INK, 2.2);
    R(c, 388, 402, 9, 30, 2, '#7d5f4c', INK, 2.2);
    // 나룻배 (선착장 옆)
    c.beginPath(); c.moveTo(284, 378); c.quadraticCurveTo(298, 392, 308, 398);
    c.strokeStyle = '#e8dcc0'; c.lineWidth = 2; c.stroke();
    P(c, [226, 378, 284, 378, 272, 400, 238, 400], '#e8a13d', INK, 2.4);
    L(c, 232, 386, 278, 386, '#c97a2a', 3);
    L(c, 248, 378, 248, 399, '#b5563c', 3); L(c, 262, 378, 262, 399, '#b5563c', 3);
    // 선착장 데크
    R(c, 240, 396, 160, 17, 2, '#c9925a', INK, 2.4);
    planks(c, 242, 397, 156, 15, true, 22, 'rgba(80,50,20,.28)', 1.3);
    R(c, 240, 408, 160, 5, 0, '#a9743f', null);
    // 선착장 등대 기둥
    L(c, 246, 396, 246, 340, '#37474f', 4);
    R(c, 237, 322, 18, 20, 4, '#ffe27a', INK, 2.2);
    R(c, 234, 318, 24, 6, 4, '#37474f');
    R(c, 240, 342, 12, 4, 3, '#37474f');

    // 생선 가게 천막 · 간판
    R(c, 306, 350, 8, 46, 2, '#8a5a36', INK, 2.2);
    R(c, 386, 350, 8, 46, 2, '#8a5a36', INK, 2.2);
    L(c, 320, 312, 320, 328, '#8a5a36', 2.4); L(c, 372, 312, 372, 328, '#8a5a36', 2.4);
    R(c, 308, 290, 76, 26, 6, '#fff7e8', INK, 2.4);
    E(c, 338, 303, 12, 6.5, '#3f8fe8', INK, 1.8);
    P(c, [349, 303, 358, 297, 358, 309], '#3f8fe8', INK, 1.8);
    dot(c, 332, 301, 1.6, INK);
    // 천막 (청록/흰 줄무늬 + 물결 가장자리)
    c.save();
    rrPath(c, 296, 326, 110, 22, 4); c.clip();
    c.fillStyle = '#fff6ef'; c.fillRect(296, 326, 110, 22);
    c.fillStyle = '#3fa6b8';
    for (var ci = 0; ci < 6; ci += 2) c.fillRect(296 + ci * 24, 326, 24, 22);
    c.restore();
    rrPath(c, 296, 326, 110, 22, 4); c.strokeStyle = INK; c.lineWidth = 2.4; c.stroke();
    for (var si = 0; si < 6; si++) {
      c.beginPath(); c.arc(296 + 9.2 + si * 18.3, 348, 9.2, 0, Math.PI);
      c.fillStyle = si % 2 === 0 ? '#3fa6b8' : '#fff6ef'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
    }
    // 천막 아래 매달린 생선
    for (var fi = 0; fi < 3; fi++) {
      var fx0 = 318 + fi * 27, fy0 = 366 + (fi % 2) * 2;
      L(c, fx0, 358, fx0, fy0 + 2, '#8a8a99', 1.6);
      E(c, fx0, fy0, 9, 5, fi === 1 ? '#9fd6ea' : '#8fc4dc', INK, 1.6);
      P(c, [fx0 - 8, fy0, fx0 - 15, fy0 - 5, fx0 - 15, fy0 + 5], fi === 1 ? '#9fd6ea' : '#8fc4dc', INK, 1.4);
      dot(c, fx0 + 5, fy0 - 1, 1.3, INK);
    }
    // 계산대 · 상자
    R(c, 300, 382, 98, 20, 3, '#d9a066', INK, 2.4);
    planks(c, 300, 382, 98, 20, true, 7, 'rgba(80,50,20,.25)', 1.3);
    R(c, 300, 392, 98, 8, 0, '#b98a5a', INK, 2);
    R(c, 306, 368, 26, 14, 2, '#c9925a', INK, 1.8);
    E(c, 314, 368, 8, 4, '#9fd6ea', INK, 1.4); E(c, 326, 368, 7, 4, '#ffb3c3', INK, 1.4);
    R(c, 370, 370, 22, 12, 2, '#c9925a', INK, 1.8);
    C(c, 380, 370, 4.5, '#ffb3c3', INK, 1.4);
    // 구명튜브
    C(c, 388, 360, 9, '#e8365d', INK, 2);
    C(c, 388, 360, 4.5, '#fff6ef', INK, 1.4);
    // 데크 위 고양이
    E(c, 272, 388, 12, 7, '#f2e3c8', INK, 1.8);
    C(c, 262, 384, 6, '#f2e3c8', INK, 1.8);
    P(c, [257, 381, 258, 375, 263, 379], '#f2e3c8', INK, 1.4);
    P(c, [264, 380, 267, 375, 267, 381], '#f2e3c8', INK, 1.4);
    dot(c, 260, 384, 1.2, INK); dot(c, 264, 384, 1.2, INK);
    L(c, 282, 390, 292, 384, '#f2e3c8', 3.4);

    // ── 모래사장 ──
    // 파라솔 (차이: 캐노피 색)
    L(c, 86, 448, 86, 532, '#8a5a36', 5);
    var umbCol = v ? '#3f9be8' : '#ff6b6b';
    c.save();
    c.beginPath(); c.ellipse(86, 448, 48, 26, 0, Math.PI, TAU); c.closePath();
    c.fillStyle = '#ffffff'; c.fill(); c.clip();
    for (var ui = 0; ui < 6; ui += 2) c.fillRect(86 - 48 + ui * 16, 420, 16, 32);
    c.restore();
    c.save();
    c.beginPath(); c.ellipse(86, 448, 48, 26, 0, Math.PI, TAU); c.closePath();
    c.save(); c.clip();
    c.fillStyle = umbCol;
    for (var uj = 0; uj < 6; uj += 2) c.fillRect(86 - 48 + uj * 16, 420, 16, 32);
    c.restore();
    c.strokeStyle = INK; c.lineWidth = 2.6; c.stroke();
    c.restore();
    C(c, 86, 420, 4.5, '#ffd54a', '#e8a020', 2);
    ripple(c, 86, 448, 48, 'rgba(46,42,68,.35)', 2);
    // 돗자리
    P(c, [22, 514, 82, 500, 96, 526, 36, 540], '#ffe27a', INK, 2.2);
    L(c, 38, 516, 80, 506, '#e8505b', 4); L(c, 46, 528, 88, 518, '#3fbfc9', 4);
    // 모래 위 갈매기
    L(c, 148, 512, 148, 522, '#e8a020', 2.4); L(c, 155, 512, 155, 522, '#e8a020', 2.4);
    E(c, 150, 502, 14, 10, '#ffffff', INK, 2.2);
    L(c, 140, 503, 128, 496, '#dfe8f2', 5);
    C(c, 163, 490, 8, '#ffffff', INK, 2.2);
    P(c, [170, 489, 179, 492, 170, 494], '#ffb020', INK, 1.5);
    dot(c, 165, 488, 1.6, INK);
    // 불가사리 · 조개 · 발자국
    star(c, 190, 512, 5, 13, 6, -Math.PI / 2, '#ff8fb3', INK, 2);
    dot(c, 190, 512, 2.2, '#ffe27a');
    E(c, 120, 506, 8, 5, '#fff1db', INK, 1.8);
    E(c, 214, 482, 7, 4.5, '#ffd9e0', INK, 1.8);
    E(c, 272, 492, 6, 4, '#fff1db', INK, 1.6);
    dot(c, 164, 532, 3, 'rgba(180,140,80,.40)'); dot(c, 174, 536, 3, 'rgba(180,140,80,.40)');
    dot(c, 186, 538, 3, 'rgba(180,140,80,.40)'); dot(c, 210, 536, 3, 'rgba(180,140,80,.40)');

    // 게 (차이: 한 마리 없음)
    if (!v) {   // 차이 5: 게 한 마리 없음
      L(c, 244, 515, 240, 508, '#e8505b', 2.4); L(c, 256, 515, 260, 508, '#e8505b', 2.4);
      C(c, 240, 506, 3, '#ffffff', INK, 1.4); dot(c, 240, 506, 1.3, INK);
      C(c, 260, 506, 3, '#ffffff', INK, 1.4); dot(c, 260, 506, 1.3, INK);
      L(c, 240, 522, 232, 528, '#e8505b', 2.2); L(c, 240, 526, 234, 534, '#e8505b', 2.2);
      L(c, 260, 522, 268, 528, '#e8505b', 2.2); L(c, 260, 526, 266, 534, '#e8505b', 2.2);
      E(c, 232, 516, 7, 4.5, '#e8505b', INK, 1.8); C(c, 223, 512, 5.5, '#e8505b', INK, 1.8);
      E(c, 268, 516, 7, 4.5, '#e8505b', INK, 1.8); C(c, 277, 512, 5.5, '#e8505b', INK, 1.8);
      E(c, 250, 522, 13, 9, '#e8505b', INK, 2.2);
      dot(c, 245, 519, 2, '#ffb3b3'); dot(c, 255, 519, 2, '#ffb3b3');
    }

    // 모래성 (깃발 색: 차이)
    R(c, 290, 496, 68, 28, 2, '#e8c98c', INK, 2.2);
    bricks(c, 290, 496, 68, 28, 14, 7, 'rgba(140,100,50,.32)', 1.4);
    R(c, 282, 482, 16, 42, 2, '#e3c283', INK, 2.2);
    R(c, 350, 482, 16, 42, 2, '#e3c283', INK, 2.2);
    for (var ki = 0; ki < 3; ki++) {
      R(c, 282 + ki * 6, 476, 4, 7, 0, '#e3c283', INK, 1.4);
      R(c, 350 + ki * 6, 476, 4, 7, 0, '#e3c283', INK, 1.4);
      R(c, 294 + ki * 6, 490, 4, 6, 0, '#e8c98c', INK, 1.4);
    }
    R(c, 316, 506, 15, 18, 7, '#b98a5a', INK, 1.8);
    L(c, 324, 486, 324, 462, '#8a5a36', 3);
    P(c, [324, 462, 340, 467, 324, 472], v ? '#3fbf7a' : '#e8365d', INK, 1.8);   // 차이 6: 모래성 깃발 색
    C(c, 324, 460, 2.4, '#ffd54a', INK, 1.2);

    // 양동이 · 삽 · 조개껍데기
    shadow(c, 378, 532, 18, 4);
    R(c, 366, 508, 26, 24, 3, '#3f9be8', INK, 2.2);
    c.beginPath(); c.arc(379, 508, 13, Math.PI, TAU); c.strokeStyle = '#2f7ab8'; c.lineWidth = 2.4; c.stroke();
    L(c, 367, 516, 391, 516, '#bfe6ff', 2.4);
    star(c, 372, 520, 4, 5, 2, 0.4, '#ffd54a', null);
    L(c, 394, 512, 386, 494, '#8a5a36', 4);
    P(c, [386, 494, 380, 482, 392, 480, 390, 492], '#9aa5b1', INK, 1.8);
    pebble(c, 356, 530, 6, 3, '#e3d3b0'); pebble(c, 212, 528, 5, 2.6, '#e3d3b0');
    pebble(c, 116, 534, 7, 3.2, '#e3d3b0'); pebble(c, 302, 532, 5, 2.6, '#e3d3b0');
  }
  /* ── 스테이지 3: 거리 카페 (2층 카페 거리 풍경) ─────────── */
  function drawCafe(c, v) {
    // 하늘: 구름 · 새
    cloud(c, 320, 26, 0.52, '#fff8ec');
    cloud(c, 62, 24, 0.48, '#fff8ec');
    bird(c, 362, 52, 0.7, '#7a5a4a');
    bird(c, 28, 50, 0.6, '#7a5a4a');

    // 가랜드 깃발 줄 (차이: 오른쪽 깃발 하나 없음)
    c.beginPath(); c.moveTo(-4, 46); c.quadraticCurveTo(200, 96, 404, 46);
    c.strokeStyle = '#8a5a36'; c.lineWidth = 2.4; c.stroke();
    var fT = [0.07, 0.18, 0.29, 0.40, 0.51, 0.62, 0.73];
    var fCols = ['#ff8fb3', '#ffd23f', '#3fbfc9', '#b06be8', '#ffd23f', '#ff8fb3', '#ffd170'];
    for (var fi = 0; fi < fT.length; fi++) {
      if (fi === 6 && v) continue;   // 차이 0: 가랜드 깃발 하나 없음
      var ft = fT[fi];
      var fx = ft * 400;
      var fy = 46 + 2 * ft * (1 - ft) * 50;
      P(c, [fx - 11, fy, fx + 11, fy, fx, fy + 22], fCols[fi], INK, 2);
      L(c, fx, fy + 3, fx, fy + 12, 'rgba(255,255,255,.45)', 2);
    }

    // 굴뚝 & 연기
    C(c, 52, 62, 6, '#eef2f8', '#b8c6da', 1.8);
    C(c, 58, 50, 4.5, '#eef2f8', '#b8c6da', 1.8);
    R(c, 44, 78, 16, 30, 2, '#b98a70', INK, 2.2);
    bricks(c, 44, 78, 16, 30, 8, 6, 'rgba(60,40,30,.35)', 1.2);
    R(c, 40, 72, 24, 8, 2, '#7d5f4c', INK, 2);
    C(c, 330, 66, 5.5, '#eef2f8', '#b8c6da', 1.8);
    C(c, 337, 54, 4.5, '#eef2f8', '#b8c6da', 1.8);
    R(c, 322, 82, 16, 26, 2, '#b98a70', INK, 2.2);
    bricks(c, 322, 82, 16, 26, 8, 6, 'rgba(60,40,30,.35)', 1.2);
    R(c, 318, 76, 24, 8, 2, '#7d5f4c', INK, 2);

    // 지붕 (금속 슬레이트 마름모 무늬)
    R(c, 40, 100, 320, 40, 5, '#5f7396');
    c.save(); rrPath(c, 40, 100, 320, 40, 5); c.clip();
    for (var si = 50; si < 360; si += 20) L(c, si, 100, si, 140, 'rgba(20,30,60,.22)', 1.6);
    for (var sj = 110; sj < 140; sj += 10) L(c, 40, sj, 360, sj, 'rgba(255,255,255,.10)', 1.4);
    c.restore();
    rrPath(c, 40, 100, 320, 40, 5); c.strokeStyle = INK; c.lineWidth = 2.6; c.stroke();
    // 옥상 난간 장식
    L(c, 44, 92, 356, 92, '#2e3a5c', 3);
    for (var ci = 46; ci <= 354; ci += 16) { L(c, ci, 86, ci, 100, '#2e3a5c', 2.2); dot(c, ci, 85, 2.2, '#2e3a5c'); }
    // 처마 띠
    R(c, 28, 138, 344, 13, 4, '#c96b5b');
    L(c, 32, 145, 368, 145, 'rgba(120,40,35,.35)', 1.8);
    // 다락 창 2개 + 환풍구
    var dorm = function (dx) {
      P(c, [dx - 20, 112, dx, 90, dx + 20, 112], '#c96b5b', INK, 2.4);
      R(c, dx - 15, 108, 30, 28, 2, '#fbe7cf', INK, 2.2);
      R(c, dx - 11, 112, 22, 20, 2, '#ffe27a', INK, 1.8);
      L(c, dx, 112, dx, 132, '#8a5a36', 2.2);
      L(c, dx - 11, 122, dx + 11, 122, '#8a5a36', 2.2);
      R(c, dx - 18, 134, 36, 5, 2, '#a8452f', INK, 1.6);
    };
    dorm(118); dorm(282);
    C(c, 200, 122, 9, '#c9d9ee', INK, 2.2);
    L(c, 191, 122, 209, 122, '#37474f', 2); L(c, 200, 113, 200, 131, '#37474f', 2);

    // 2층 벽
    R(c, 34, 151, 332, 80, 0, '#fbe7cf');
    for (var wi = 0; wi < 5; wi++) L(c, 42, 160 + wi * 14, 358, 160 + wi * 14, 'rgba(160,120,70,.10)', 1.6);
    R(c, 34, 151, 8, 80, 0, '#f0d8b8', INK, 2);
    R(c, 358, 151, 8, 80, 0, '#f0d8b8', INK, 2);

    // 2층 창문 3개
    var win2 = function (cx, curCol, fcols) {
      R(c, cx - 35, 157, 11, 62, 3, '#4f9ab0', INK, 2.2);
      R(c, cx + 24, 157, 11, 62, 3, '#4f9ab0', INK, 2.2);
      for (var sy = 164; sy < 216; sy += 8) { L(c, cx - 32.5, sy, cx - 26.5, sy, 'rgba(10,50,70,.4)', 1.4); L(c, cx + 26.5, sy, cx + 32.5, sy, 'rgba(10,50,70,.4)', 1.4); }
      R(c, cx - 23, 157, 46, 62, 6, '#8a5a36', INK, 2.4);
      R(c, cx - 18, 164, 36, 48, 3, '#cdeeff', INK, 2);
      P(c, [cx - 18, 164, cx - 6, 164, cx - 18, 179], curCol, null);
      P(c, [cx + 18, 164, cx + 6, 164, cx + 18, 179], curCol, null);
      L(c, cx, 164, cx, 212, '#8a5a36', 2.6);
      L(c, cx - 18, 188, cx + 18, 188, '#8a5a36', 2.6);
      L(c, cx - 14, 196, cx - 14, 208, 'rgba(255,255,255,.6)', 2);
      // 창가 화분
      R(c, cx - 28, 219, 56, 11, 3, '#8a5a36', INK, 2);
      L(c, cx - 24, 224, cx + 24, 224, 'rgba(70,40,15,.3)', 1.4);
      E(c, cx - 27, 222, 4, 2.4, '#4fae64', null); E(c, cx + 27, 222, 4, 2.4, '#4fae64', null);
      C(c, cx - 17, 215, 7.5, fcols[0], INK, 1.8);
      C(c, cx, 213, 7.5, fcols[1], INK, 1.8);
      C(c, cx + 17, 215, 7.5, fcols[2], INK, 1.8);
    };
    var curM = v ? '#9b6be8' : '#ff8fb3';
    win2(102, '#ff8fb3', ['#ff5c8a', '#ffd166', '#ffffff']);
    win2(200, curM, ['#ff8fb3', '#ffd166', '#ff5c8a']);   // 차이 1: 가운데 창 커튼 색
    win2(298, '#ff8fb3', ['#ff5c8a', '#ffd166', v ? '#9b6be8' : '#ff9f3d']);   // 차이 2: 오른쪽 창가 꽃 한 송이 색

    // 층 구분 몰딩 + 치아 장식
    R(c, 30, 231, 340, 7, 2, '#e2c9a6', INK, 2.2);
    for (var di = 0; di < 8; di++) {
      R(c, 40 + di * 13, 238, 8, 5, 1, '#e2c9a6', INK, 1.4);
      R(c, 268 + di * 13, 238, 8, 5, 1, '#e2c9a6', INK, 1.4);
    }

    // 1층 벽 + 걸레받이
    R(c, 34, 238, 332, 162, 0, '#fbe7cf');
    R(c, 34, 390, 332, 10, 0, '#e2c9a6', INK, 2.2);
    for (var pi2 = 44; pi2 < 366; pi2 += 16) L(c, pi2, 392, pi2, 399, 'rgba(120,90,60,.22)', 1.4);

    // 벽부 등 2개
    var sconce = function (sx) {
      R(c, sx - 9, 244, 18, 5, 2, '#37474f', INK, 1.8);
      R(c, sx - 8, 249, 16, 19, 4, '#ffe27a', INK, 2);
      L(c, sx, 252, sx, 264, 'rgba(255,255,255,.6)', 2);
      R(c, sx - 6, 268, 12, 4, 2, '#37474f');
    };
    sconce(58); sconce(342);

    // 간판 (차이: 그림 모양)
    L(c, 168, 237, 168, 243, '#8a5a36', 2.6); L(c, 232, 237, 232, 243, '#8a5a36', 2.6);
    R(c, 154, 242, 92, 28, 8, '#fff7e8', INK, 2.6);
    R(c, 158, 246, 84, 20, 5, null, '#e2c9a6', 1.6);
    if (!v) {
      E(c, 195, 265, 13, 2.4, '#8a5a36', INK, 1.4);
      R(c, 186, 253, 18, 12, 3, '#8a5a36', INK, 1.8);
      c.beginPath(); c.arc(206, 258, 4.5, -Math.PI / 2, Math.PI / 2); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
      L(c, 190, 250, 190, 246, '#8a5a36', 2); L(c, 196, 250, 196, 245, '#8a5a36', 2);
    } else {
      star(c, 198, 257, 5, 12, 5, -Math.PI / 2, '#ffd23f', INK, 1.8);   // 차이 3: 간판 그림
    }

    // 어닝 (10줄무늬 · 한 줄 색: 차이)
    R(c, 78, 272, 244, 8, 3, '#c96b5b', INK, 2.2);
    for (var ai = 0; ai < 10; ai++) {
      var ax = 78 + ai * 24.4;
      var acol = ai === 6 ? (v ? '#3f8fe8' : '#ff6b6b') : (ai % 2 === 0 ? '#ff6b6b' : '#fff6ef');   // 차이 4: 어닝 한 줄 색
      R(c, ax, 280, 24.4, 22, 0, acol, null);
      c.beginPath(); c.arc(ax + 12.2, 302, 12.2, 0, Math.PI); c.closePath();
      c.fillStyle = acol; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.2; c.stroke();
    }
    for (var al = 1; al < 10; al++) L(c, 78 + al * 24.4, 280, 78 + al * 24.4, 302, INK, 2.2);
    R(c, 78, 280, 244, 22, 0, null, INK, 2.4);

    // 왼쪽 진열창 (케이크 · 컵케이크 · 크루아상)
    R(c, 54, 320, 114, 68, 6, '#8a5a36', INK, 2.4);
    R(c, 60, 326, 102, 56, 3, '#cdeeff', INK, 2);
    c.save(); rrPath(c, 60, 326, 102, 56, 3); c.clip();
    L(c, 60, 352, 162, 352, '#c9925a', 3);
    L(c, 60, 370, 162, 370, '#c9925a', 3);
    E(c, 82, 351, 17, 3, '#fff7e8', INK, 1.6);
    c.beginPath(); c.arc(82, 341, 10, Math.PI, TAU); c.closePath(); c.fillStyle = '#ffd9e0'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.6; c.stroke();
    C(c, 82, 329, 2.6, '#e8365d', INK, 1.2);
    L(c, 76, 341, 88, 341, '#fff7e8', 2);
    P(c, [105, 350, 119, 350, 117, 340, 107, 340], '#d9a066', INK, 1.6);
    C(c, 112, 338, 7, '#ffb3c3', INK, 1.6); C(c, 112, 329, 2.2, '#e8365d', INK, 1.1);
    P(c, [133, 350, 147, 350, 145, 340, 135, 340], '#d9a066', INK, 1.6);
    C(c, 140, 338, 7, '#a78bfa', INK, 1.6); C(c, 140, 329, 2.2, '#e8365d', INK, 1.1);
    E(c, 78, 364, 11, 5.5, '#e8a13d', INK, 1.6);
    c.beginPath(); c.arc(78, 364, 4, 0.3, Math.PI - 0.3); c.strokeStyle = '#b06f20'; c.lineWidth = 1.4; c.stroke();
    E(c, 103, 364, 11, 5.5, '#e8a13d', INK, 1.6);
    c.beginPath(); c.arc(103, 364, 4, 0.3, Math.PI - 0.3); c.strokeStyle = '#b06f20'; c.lineWidth = 1.4; c.stroke();
    C(c, 125, 364, 5, '#ff8fb3', INK, 1.4); C(c, 137, 364, 5, '#8fe09a', INK, 1.4); C(c, 149, 364, 5, '#ffd166', INK, 1.4);
    R(c, 68, 374, 16, 5, 1, '#fff7e8', INK, 1.2); R(c, 92, 374, 16, 5, 1, '#fff7e8', INK, 1.2); R(c, 116, 374, 16, 5, 1, '#fff7e8', INK, 1.2);
    L(c, 66, 330, 66, 344, 'rgba(255,255,255,.65)', 2.4); L(c, 70, 330, 70, 338, 'rgba(255,255,255,.5)', 2);
    c.restore();

    // 오른쪽 진열창 (컵 · 찻주전자 · 접시)
    R(c, 252, 320, 92, 68, 6, '#8a5a36', INK, 2.4);
    R(c, 258, 326, 80, 56, 3, '#cdeeff', INK, 2);
    c.save(); rrPath(c, 258, 326, 80, 56, 3); c.clip();
    L(c, 258, 352, 338, 352, '#c9925a', 3);
    L(c, 258, 370, 338, 370, '#c9925a', 3);
    E(c, 281, 350, 13, 2.6, '#ffffff', INK, 1.4);
    R(c, 274, 340, 14, 10, 3, '#ffffff', INK, 1.6);
    c.beginPath(); c.arc(289, 344, 3.8, -Math.PI / 2, Math.PI / 2); c.strokeStyle = INK; c.lineWidth = 1.8; c.stroke();
    L(c, 278, 337, 278, 333, '#b8c6da', 1.6); L(c, 283, 337, 283, 332, '#b8c6da', 1.6);
    C(c, 312, 344, 11, '#fff7e8', INK, 1.8);
    L(c, 302, 346, 294, 341, '#fff7e8', 4);
    c.beginPath(); c.arc(312, 336, 5, Math.PI, TAU); c.strokeStyle = INK; c.lineWidth = 1.8; c.stroke();
    dot(c, 312, 333, 2, '#e8365d');
    c.beginPath(); c.arc(323, 344, 5, -Math.PI / 2, Math.PI / 2); c.strokeStyle = INK; c.lineWidth = 1.8; c.stroke();
    E(c, 276, 366, 12, 4, '#ffffff', INK, 1.4); E(c, 276, 362, 10, 3, '#ffd9e0', INK, 1.3);
    R(c, 298, 360, 30, 10, 2, '#fff7e8', INK, 1.4);
    L(c, 302, 364, 324, 364, '#c9a58a', 1.4); L(c, 302, 367, 318, 367, '#c9a58a', 1.4);
    L(c, 264, 330, 264, 344, 'rgba(255,255,255,.65)', 2.4);
    c.restore();

    // 문 (나무 문 + 유리 + OPEN 표지)
    R(c, 176, 318, 64, 76, 6, '#8a5a36', INK, 2.4);
    R(c, 182, 322, 52, 68, 4, '#8a5a36', INK, 2.2);
    L(c, 208, 324, 208, 388, 'rgba(0,0,0,.18)', 1.6);
    R(c, 190, 328, 36, 26, 3, '#cdeeff', INK, 2);
    R(c, 197, 338, 22, 10, 2, '#fff7e8', INK, 1.4);
    dot(c, 208, 343, 2.2, '#e8365d');
    L(c, 224, 352, 224, 370, '#ffd54a', 4.5); C(c, 224, 352, 2.4, '#ffd54a', INK, 1.2); C(c, 224, 370, 2.4, '#ffd54a', INK, 1.2);
    R(c, 186, 376, 44, 9, 2, '#c9925a', INK, 1.6);
    R(c, 170, 392, 76, 8, 3, '#b9a98c', INK, 2);

    // ── 거리 풍경: 가로등 ──
    R(c, 8, 420, 26, 9, 3, '#37474f', INK, 2.2);
    L(c, 20, 422, 20, 252, '#37474f', 6);
    P(c, [4, 228, 20, 212, 36, 228], '#37474f', INK, 2.2);
    C(c, 20, 210, 3.5, '#37474f', INK, 1.6);
    R(c, 8, 228, 24, 30, 6, '#37474f', INK, 2.4);
    R(c, 12, 232, 16, 22, 4, v ? '#8fe8ff' : '#ffe27a', INK, 1.8);   // 차이 5: 가로등 불빛 색
    L(c, 12, 243, 28, 243, '#37474f', 1.6);
    L(c, 17, 236, 17, 250, 'rgba(255,255,255,.5)', 1.6);

    // ── 야외 테이블 (의자 2개 · 컵 · 크루아상 접시) ──
    // 왼쪽 의자
    R(c, 12, 462, 16, 40, 5, '#3f9e6a', INK, 2.2);
    L(c, 16, 472, 26, 472, 'rgba(15,60,50,.4)', 1.6); L(c, 16, 484, 26, 484, 'rgba(15,60,50,.4)', 1.6);
    R(c, 10, 500, 38, 9, 4, '#c9925a', INK, 2.2);
    L(c, 15, 509, 13, 534, '#8a5a36', 4); L(c, 43, 509, 45, 534, '#8a5a36', 4);
    // 오른쪽 의자
    R(c, 130, 466, 14, 36, 5, '#3f9e6a', INK, 2.2);
    L(c, 134, 476, 142, 476, 'rgba(15,60,50,.4)', 1.6); L(c, 134, 488, 142, 488, 'rgba(15,60,50,.4)', 1.6);
    R(c, 110, 500, 38, 9, 4, '#c9925a', INK, 2.2);
    L(c, 115, 509, 113, 534, '#8a5a36', 4); L(c, 143, 509, 145, 534, '#8a5a36', 4);
    // 테이블
    L(c, 78, 480, 78, 514, '#37474f', 5);
    E(c, 78, 516, 20, 6, '#37474f', INK, 2);
    E(c, 78, 476, 38, 10, '#fff7e8', INK, 2.4);
    E(c, 78, 474, 33, 7, '#f6e6cc', null);
    // 접시 + 크루아상
    E(c, 66, 471, 15, 4.2, '#ffffff', INK, 1.6);
    E(c, 66, 467, 10, 5.5, '#e8a13d', INK, 1.6);
    c.beginPath(); c.arc(66, 467, 4, 0.3, Math.PI - 0.3); c.strokeStyle = '#b06f20'; c.lineWidth = 1.4; c.stroke();
    // 컵 (차이: 오른쪽 컵 하나 없음)
    if (!v) {   // 차이 6: 테이블 위 컵 하나 없음
      L(c, 97, 452, 97, 446, '#b8c6da', 2); L(c, 102, 452, 102, 445, '#b8c6da', 2);
      E(c, 100, 469, 11, 3, '#ffffff', INK, 1.4);
      R(c, 93, 456, 14, 12, 3, '#ffffff', INK, 1.8);
      E(c, 100, 457, 6, 2, '#8a5a36', null);
      c.beginPath(); c.arc(108, 461, 4.5, -Math.PI / 2, Math.PI / 2); c.strokeStyle = INK; c.lineWidth = 1.8; c.stroke();
    }

    // ── 메뉴 입간판 ──
    P(c, [166, 532, 172, 466, 196, 466, 204, 532], '#8a5a36', INK, 2.4);
    R(c, 175, 474, 18, 40, 2, '#3f4a52', INK, 1.8);
    L(c, 179, 482, 189, 482, '#fff7e8', 2); L(c, 179, 487, 187, 487, '#ffd166', 1.8);
    L(c, 179, 494, 189, 494, '#fff7e8', 2); L(c, 179, 499, 186, 499, '#ffd166', 1.8);
    L(c, 179, 506, 189, 506, '#fff7e8', 2);
    R(c, 172, 520, 24, 6, 1, '#a9743f', INK, 1.6);

    // ── 화분에 심은 꽃나무 ──
    shadow(c, 242, 528, 24, 5);
    R(c, 224, 498, 34, 28, 4, '#d9795a', INK, 2.4);
    R(c, 220, 494, 42, 9, 4, '#e58a6a', INK, 2.2);
    L(c, 241, 496, 241, 478, '#8a5a36', 4);
    C(c, 226, 474, 12, '#4fae64', '#2c7a45', 2.2);
    C(c, 256, 474, 12, '#4fae64', '#2c7a45', 2.2);
    C(c, 241, 470, 18, '#4fae64', '#2c7a45', 2.4);
    C(c, 233, 465, 5, '#ff8fb3', INK, 1.5); C(c, 249, 462, 5, '#ffd166', INK, 1.5); C(c, 243, 476, 4.5, '#ffffff', INK, 1.5);
    L(c, 241, 486, 241, 494, 'rgba(255,255,255,.35)', 2);
    E(c, 242, 500, 13, 2.5, '#5a4030', null);

    // ── 고양이 (차이 7: 색) ──
    var catCol = v ? '#9aa5b1' : '#f2a04a';
    c.save();
    c.beginPath(); c.moveTo(358, 500); c.quadraticCurveTo(380, 492, 372, 466);
    c.strokeStyle = catCol; c.lineWidth = 9; c.lineCap = 'round'; c.stroke();
    c.restore();
    E(c, 328, 504, 9, 5.5, catCol, INK, 2);
    E(c, 356, 504, 9, 5.5, catCol, INK, 2);
    E(c, 342, 482, 21, 24, catCol, INK, 2.4);
    E(c, 342, 490, 10, 13, '#fff7e8', null);
    C(c, 342, 450, 17, catCol, INK, 2.4);
    P(c, [328, 442, 331, 426, 342, 436], catCol, INK, 2);
    P(c, [356, 442, 353, 426, 342, 436], catCol, INK, 2);
    P(c, [333, 436, 333, 431, 338, 436], '#ffb3c3', null);
    P(c, [351, 436, 351, 431, 346, 436], '#ffb3c3', null);
    dot(c, 336, 449, 2.2, INK); dot(c, 348, 449, 2.2, INK);
    P(c, [339, 455, 345, 455, 342, 459], '#ff8fa3', null);
    L(c, 326, 452, 314, 448, INK, 1.4); L(c, 326, 456, 314, 457, INK, 1.4);
    L(c, 358, 452, 370, 448, INK, 1.4); L(c, 358, 456, 370, 457, INK, 1.4);
    R(c, 330, 462, 24, 5, 2, '#e8365d', INK, 1.4);
    C(c, 342, 469, 3, '#ffd54a', INK, 1.2);

    // ── 비둘기 · 물웅덩이 · 바닥 디테일 ──
    birdSit(c, 163, 526, 0.62, '#9aa5b1', '#e8edf7', 1);
    birdSit(c, 294, 528, 0.55, '#8e99ab', '#e8edf7', -1);
    E(c, 306, 520, 22, 6, 'rgba(140,200,240,.5)', null);
    ripple(c, 296, 520, 20, 'rgba(255,255,255,.7)', 2);
    dot(c, 24, 530, 3, 'rgba(160,120,70,.30)'); dot(c, 58, 538, 3, 'rgba(160,120,70,.30)');
    dot(c, 226, 534, 3, 'rgba(160,120,70,.30)'); dot(c, 250, 538, 3, 'rgba(160,120,70,.30)');
    // 떨어진 꽃잎
    E(c, 152, 476, 3.5, 2.2, '#ff8fb3', null); E(c, 190, 536, 3.5, 2.2, '#ffd166', null);
    E(c, 268, 512, 3.5, 2.2, '#ff8fb3', null);
  }
  /* ── 스테이지 4: 회전목마 놀이공원 (관람차 · 목마 · 풍선 · 팝콘) ── */
  function gondo(c, x, y, col) {
    L(c, x, y - 20, x, y - 9, '#4f6194', 3);
    R(c, x - 11, y - 9, 22, 18, 5, col, INK, 2.4);
    R(c, x - 6, y - 4, 12, 8, 2, '#ffffff', null);
    L(c, x - 11, y + 1, x + 11, y + 1, 'rgba(46,42,68,.35)', 1.6);
  }
  function horse2(c, x, y, col, saddle, s) {
    s = s || 1;
    c.save(); c.translate(x, y); c.scale(s, s);
    // 꼬리
    c.beginPath(); c.moveTo(20, -4); c.quadraticCurveTo(34, 2, 27, 17);
    c.strokeStyle = saddle; c.lineWidth = 6; c.lineCap = 'round'; c.stroke();
    // 다리
    R(c, -12, 8, 7, 18, 3, col, INK, 2);
    R(c, 6, 8, 7, 18, 3, col, INK, 2);
    R(c, -3, 10, 7, 16, 3, col, INK, 2);
    // 목
    P(c, [-16, -4, -26, -22, -16, -29, -6, -12], col, INK, 2.5);
    // 몸통
    E(c, 0, 0, 22, 13, col, INK, 2.5);
    // 머리 + 귀
    E(c, -31, -24, 11, 7.5, col, INK, 2.5);
    P(c, [-35, -33, -31, -27, -26, -32], col, INK, 2);
    // 갈기
    L(c, -22, -29, -10, -12, saddle, 4);
    L(c, -19, -22, -9, -10, '#fff1dc', 2);
    L(c, -16, -19, -8, -9, saddle, 2);
    // 고삐 + 눈
    L(c, -38, -23, -28, -15, '#8a5a36', 1.8);
    C(c, -34, -25, 1.8, INK, null);
    // 안장 + 담요
    R(c, -9, -10, 19, 11, 4, saddle, INK, 2);
    R(c, -4, -7, 9, 5, 1, '#fff1dc', null);
    dot(c, 0, 2, 1.5, '#fff1dc');
    c.restore();
  }
  function drawCarousel(c, v) {
    // 하늘: 구름 · 새
    cloud(c, 58, 46, 0.82, '#ffffff');
    cloud(c, 318, 54, 0.6, '#f4fbff');
    cloud(c, 232, 104, 0.46, '#ffffff');
    bird(c, 244, 88, 0.8, '#3b4a66');
    bird(c, 378, 78, 0.7, '#3b4a66');

    // 천장 가랜드 (차이: 깃발 하나 없음)
    c.beginPath(); c.moveTo(-4, 24); c.quadraticCurveTo(200, 64, 404, 24);
    c.strokeStyle = '#8a5a36'; c.lineWidth = 2.2; c.stroke();
    var fT4 = [0.08, 0.19, 0.30, 0.41, 0.52, 0.63, 0.74, 0.86];
    var fC4 = ['#ffd23f', '#ff8fb3', '#3fbfc9', '#b06be8', '#ffd23f', '#ff6b6b', '#3fbfc9', '#ff8fb3'];
    for (var fi = 0; fi < fT4.length; fi++) {
      if (fi === 3 && v) continue;   // 차이 0: 가랜드 깃발 하나 없음
      var ft = fT4[fi];
      var fx = ft * 400;
      var fy = 24 + 2 * ft * (1 - ft) * 40;
      P(c, [fx - 10, fy, fx + 10, fy, fx, fy + 20], fC4[fi], INK, 2);
    }

    // ── 관람차 ──
    var fx0 = 92, fy0 = 186, fr = 88;
    L(c, fx0, fy0, 62, 426, '#5b6c9c', 7);
    L(c, fx0, fy0, 122, 426, '#5b6c9c', 7);
    L(c, 72, 342, 112, 342, '#5b6c9c', 5);
    R(c, 52, 420, 22, 9, 3, '#5b6c9c', INK, 2);
    R(c, 110, 420, 22, 9, 3, '#5b6c9c', INK, 2);
    c.beginPath(); c.arc(fx0, fy0, fr, 0, TAU); c.strokeStyle = '#4f6194'; c.lineWidth = 8; c.stroke();
    c.beginPath(); c.arc(fx0, fy0, 60, 0, TAU); c.strokeStyle = '#8ea0cc'; c.lineWidth = 3; c.stroke();
    for (var si = 0; si < 12; si++) {
      var sa = si / 12 * TAU + 0.26;
      L(c, fx0 + Math.cos(sa) * 12, fy0 + Math.sin(sa) * 12, fx0 + Math.cos(sa) * (fr - 4), fy0 + Math.sin(sa) * (fr - 4), '#8ea0cc', 3);
    }
    for (var bi = 0; bi < 24; bi++) {
      var ba = bi / 24 * TAU + 0.13;
      dot(c, fx0 + Math.cos(ba) * fr, fy0 + Math.sin(ba) * fr, 2.2, bi % 2 ? '#fff1a8' : '#ffffff');
    }
    var gCols = ['#ffd23f', '#3fbfc9', '#ff8fb3', '#4f8fe8', '#ff6b6b', '#8fe09a', '#b06be8', '#ff9f3d', '#3fbfc9', '#ff8fb3'];
    for (var gi = 0; gi < 10; gi++) {
      var ga = -Math.PI / 2 + gi * Math.PI / 5;
      var gx = fx0 + Math.cos(ga) * fr, gy = fy0 + Math.sin(ga) * fr;
      if (gi === 0) gondo(c, gx, gy, v ? '#b06be8' : '#ffd23f');   // 차이 1: 꼭대기 곤돌라 색
      else gondo(c, gx, gy, gCols[gi]);
    }
    // 중심 (차이: 모양)
    if (!v) { C(c, fx0, fy0, 14, '#ffd23f', INK, 2.4); C(c, fx0, fy0, 4.5, '#e8a020', null); }
    else { star(c, fx0, fy0, 5, 16, 7, -Math.PI / 2, '#ffd23f', INK, 2.4); }   // 차이 2: 중심 모양

    // ── 티켓 부스 (차이: 지붕 색) ──
    shadow(c, 36, 426, 36, 6);
    var boothRoof = v ? '#3fbfc9' : '#e8505b';
    R(c, 8, 352, 52, 70, 4, '#fff1db', INK, 2.4);
    planks(c, 8, 352, 52, 70, false, 5, 'rgba(150,110,70,.16)', 1.4);
    P(c, [2, 352, 34, 326, 66, 352], boothRoof, INK, 2.6);   // 차이 3: 티켓 부스 지붕 색
    for (var bi2 = 0; bi2 < 4; bi2++) {
      c.beginPath(); c.arc(10 + bi2 * 16, 352, 8, 0, Math.PI); c.closePath();
      c.fillStyle = boothRoof; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.2; c.stroke();
    }
    C(c, 34, 325, 3.5, '#ffd54a', INK, 1.4);
    R(c, 14, 362, 40, 24, 3, '#cdeeff', INK, 2);
    L(c, 34, 362, 34, 386, '#8a5a36', 2.2);
    C(c, 22, 376, 4.5, '#ffd166', INK, 1.4); C(c, 44, 377, 4.5, '#ff8fb3', INK, 1.4);
    R(c, 10, 386, 48, 8, 3, '#c9925a', INK, 2);
    R(c, 6, 416, 56, 8, 3, '#b9a98c', INK, 2);

    // ── 회전목마 ──
    shadow(c, 272, 440, 112, 14);
    // 꼭대기 깃발 (차이: 방향)
    L(c, 272, 152, 272, 120, '#8a5a36', 4);
    if (v) P(c, [272, 122, 248, 130, 272, 138], '#e8365d', INK, 2);   // 차이 4: 깃발 방향
    else P(c, [272, 122, 296, 130, 272, 138], '#e8365d', INK, 2);
    C(c, 272, 120, 3.5, '#ffd54a', INK, 1.6);
    // 지붕 7조각 + 물결 처마
    var roofCols = ['#ff8fb3', '#fff6fa', '#ffd23f', '#fff6fa', '#ff8fb3', '#fff6fa', '#ffd23f'];
    for (var ri = 0; ri < 7; ri++) {
      var rx0 = 170 + ri * 29.14;
      P(c, [272, 150, rx0, 246, rx0 + 29.14, 246], roofCols[ri], INK, 2.4);
      c.beginPath(); c.arc(rx0 + 14.57, 246, 14.57, 0, Math.PI); c.closePath();
      c.fillStyle = roofCols[ri]; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.4; c.stroke();
    }
    // 지붕 위 전구 점
    for (var bl = 0; bl < 7; bl++) dot(c, 184.6 + bl * 29.14, 240, 2.6, '#fff1a8');
    // 기둥 + 천장 띠
    R(c, 264, 256, 16, 148, 5, '#d9b25a', INK, 2.2);
    c.save(); rrPath(c, 264, 256, 16, 148, 5); c.clip();
    for (var pl = 258; pl < 410; pl += 16) L(c, 262, pl, 282, pl - 10, 'rgba(120,80,20,.28)', 2);
    c.restore();
    R(c, 170, 246, 204, 10, 4, '#e8c56a', INK, 2.4);
    for (var eb = 0; eb < 12; eb++) dot(c, 180 + eb * 16.7, 251, 2.2, eb % 2 ? '#fff1a8' : '#ff6b6b');
    // 말 기둥
    var pxs = [210, 250, 300, 326];
    for (var pk = 0; pk < pxs.length; pk++) L(c, pxs[pk], 256, pxs[pk], 406, '#e8c56a', 5);
    // 발판 + 계단
    R(c, 180, 404, 184, 24, 8, '#f6e2b8', INK, 2.6);
    for (var pn = 0; pn < 5; pn++) { R(c, 190 + pn * 34, 409, 26, 14, 3, '#ffe9c4', INK, 1.6); dot(c, 203 + pn * 34, 416, 2.6, '#e8505b'); }
    R(c, 172, 426, 200, 12, 6, '#e2b96a', INK, 2.6);
    for (var pj = 180; pj < 370; pj += 14) L(c, pj, 428, pj, 436, 'rgba(120,80,20,.28)', 1.6);
    R(c, 254, 436, 36, 8, 3, '#d9a05a', INK, 2);
    // 목마 4마리 (한 마리 없음: 차이)
    horse2(c, 210, 322, '#fff6ea', '#3fbfc9', 1.05);
    horse2(c, 250, 388, '#fff6ea', '#b06be8', 1.0);
    if (!v) horse2(c, 300, 324, '#fff6ea', '#e8365d', 1.05);   // 차이 5: 목마 한 마리 없음
    horse2(c, 326, 386, '#fff6ea', '#ffd23f', 1.0);

    // ── 풍선 다발 (차이: 오른쪽 풍선 색) ──
    L(c, 332, 151, 351, 182, '#8a5a36', 1.8); L(c, 350, 127, 351, 182, '#8a5a36', 1.8);
    L(c, 367, 150, 352, 182, '#8a5a36', 1.8); L(c, 351, 171, 351, 182, '#8a5a36', 1.8);
    var balloon = function (bx, by, rx, ry, col) {
      E(c, bx, by, rx, ry, col, INK, 2.2);
      oval(c, bx - rx * 0.35, by - ry * 0.4, rx * 0.22, ry * 0.3, -0.5, 'rgba(255,255,255,.55)');
      P(c, [bx - 3.5, by + ry - 1, bx + 3.5, by + ry - 1, bx, by + ry + 5], col, INK, 1.4);
    };
    balloon(332, 134, 13, 16, '#ff6b6b');
    balloon(350, 110, 13, 16, '#ff8fb3');
    balloon(351, 155, 12, 15, '#3fbfc9');
    balloon(367, 133, 13, 16, v ? '#b06be8' : '#ffd23f');   // 차이 6: 오른쪽 풍선 색
    C(c, 351, 184, 4, '#e8c56a', INK, 1.6);
    P(c, [351, 188, 344, 198, 351, 196, 358, 198], '#3fbfc9', INK, 1.4);

    // ── 오른쪽 깃발 기둥 ──
    L(c, 388, 432, 388, 228, '#8a5a36', 5);
    R(c, 380, 428, 16, 8, 2, '#b9a98c', INK, 1.8);
    P(c, [388, 230, 368, 238, 388, 246], '#3fbfc9', INK, 2);
    C(c, 388, 226, 3.5, '#ffd54a', INK, 1.4);

    // ── 산책로 ──
    P(c, [206, 542, 302, 542, 286, 440, 246, 440], '#f2ddb0', '#d9bf8a', 2.2);
    L(c, 240, 466, 290, 466, '#d9bf8a', 2); L(c, 234, 492, 295, 492, '#d9bf8a', 2); L(c, 228, 518, 296, 518, '#d9bf8a', 2);

    // ── 벤치 & 곰인형 ──
    shadow(c, 118, 538, 48, 5);
    L(c, 80, 515, 78, 540, '#8a5a36', 4.5); L(c, 158, 515, 160, 540, '#8a5a36', 4.5);
    R(c, 74, 492, 8, 22, 3, '#c9925a', INK, 2); R(c, 156, 492, 8, 22, 3, '#c9925a', INK, 2);
    R(c, 82, 484, 72, 22, 5, '#d9a066', INK, 2.4);
    L(c, 86, 491, 150, 491, 'rgba(90,55,20,.35)', 1.8); L(c, 86, 499, 150, 499, 'rgba(90,55,20,.35)', 1.8);
    R(c, 76, 504, 86, 11, 4, '#c9925a', INK, 2.4);
    // 곰인형
    C(c, 110, 472, 3.5, '#b98a5a', INK, 1.4); C(c, 126, 472, 3.5, '#b98a5a', INK, 1.4);
    E(c, 118, 493, 9, 10, '#b98a5a', INK, 1.8);
    C(c, 118, 479, 8.5, '#b98a5a', INK, 1.8);
    E(c, 118, 482, 4, 3.2, '#fff1dc', null);
    dot(c, 114, 478, 1.5, INK); dot(c, 122, 478, 1.5, INK); dot(c, 118, 474, 2, '#8a5a36');
    P(c, [112, 486, 124, 486, 118, 489], '#e8365d', null);
    E(c, 110, 498, 3.5, 4.5, '#b98a5a', INK, 1.4); E(c, 126, 498, 3.5, 4.5, '#b98a5a', INK, 1.4);

    // ── 팝콘 카트 (차이: 한 줄무늬 색) ──
    shadow(c, 351, 532, 44, 5);
    C(c, 326, 518, 12, '#37474f', INK, 2.4); C(c, 326, 518, 3.5, '#c9c2b6', INK, 1.4);
    C(c, 376, 518, 12, '#37474f', INK, 2.4); C(c, 376, 518, 3.5, '#c9c2b6', INK, 1.4);
    R(c, 310, 464, 82, 46, 4, '#ffffff', INK, 2.4);
    c.save(); rrPath(c, 310, 464, 82, 46, 4); c.clip();
    for (var ps = 0; ps < 5; ps++) {
      var psc = ps === 2 ? (v ? '#3f8fe8' : '#e84a5f') : '#e84a5f';   // 차이 7: 팝콘 카트 줄무늬 하나 색
      c.fillStyle = psc; c.fillRect(314 + ps * 16, 464, 10, 46);
    }
    c.restore();
    rrPath(c, 310, 464, 82, 46, 4); c.strokeStyle = INK; c.lineWidth = 2.4; c.stroke();
    C(c, 322, 452, 8, '#fff3c4', INK, 1.8); C(c, 338, 448, 9, '#fff3c4', INK, 1.8);
    C(c, 356, 450, 8, '#fff3c4', INK, 1.8); C(c, 372, 452, 8, '#fff3c4', INK, 1.8);
    R(c, 304, 460, 94, 9, 4, '#f6e2b8', INK, 2.2);
    L(c, 392, 470, 399, 462, '#8a5a36', 4);

    // ── 잔디 디테일: 꽃 · 풀 · 색종이 ──
    flower(c, 22, 500, 1.0, '#ff8fb3');
    flower(c, 46, 528, 0.9, '#ffd166');
    flower(c, 186, 530, 0.95, '#ffffff');
    flower(c, 28, 464, 0.8, '#ffd166');
    grassTuft(c, 12, 470, 1.0); grassTuft(c, 60, 446, 0.9); grassTuft(c, 168, 452, 1.0);
    grassTuft(c, 300, 460, 0.9); grassTuft(c, 396, 460, 1.0); grassTuft(c, 182, 500, 0.9);
    grassTuft(c, 20, 536, 1.0); grassTuft(c, 172, 536, 0.9);
    dot(c, 150, 470, 2.6, '#ff6b6b'); dot(c, 196, 478, 2.6, '#ffd23f'); dot(c, 308, 472, 2.6, '#3fbfc9');
    dot(c, 252, 470, 2.4, '#ff8fb3'); dot(c, 276, 508, 2.4, '#ffd23f'); dot(c, 176, 486, 2.2, '#b06be8');
  }
  /* ── 스테이지 5: 우주 정거장 (달 기지 · 로켓 · 외계인) ─────────── */
  function drawSpace(c, v) {
    // 작은 달 + 별
    C(c, 50, 78, 22, '#b9c6e8', '#7f90c4', 2.4);
    C(c, 42, 70, 5, '#9aa9d2', null); C(c, 58, 84, 7, '#9aa9d2', null); C(c, 44, 90, 3.5, '#9aa9d2', null);
    tinyStar(c, 78, 50, 5, '#cfe0ff', '#7f95c8'); tinyStar(c, 22, 112, 4, '#ffe27a', '#c99a1a');

    // 반짝별 (차이: 별 하나 없음)
    if (!v) sparkle(c, 230, 58, 13, '#ffe27a', '#c99a1a');   // 차이 0: 별 하나 없음
    sparkle(c, 128, 44, 8, '#cfe0ff', '#7f95c8');
    sparkle(c, 386, 204, 9, '#ffe27a', '#c99a1a');
    sparkle(c, 36, 150, 7, '#cfe0ff', '#7f95c8');
    sparkle(c, 252, 196, 6, '#ffe27a', '#c99a1a');
    tinyStar(c, 96, 108, 4, '#ffffff', '#7f95c8'); tinyStar(c, 270, 118, 4, '#ffe27a', '#c99a1a');
    tinyStar(c, 166, 84, 3.5, '#ffffff', '#7f95c8'); tinyStar(c, 390, 162, 4, '#ffffff', '#7f95c8');
    tinyStar(c, 118, 182, 4, '#cfe0ff', '#7f95c8'); tinyStar(c, 306, 152, 3.5, '#ffffff', '#7f95c8');
    // 별자리
    L(c, 120, 88, 140, 96, 'rgba(200,220,255,.5)', 1.4); L(c, 140, 96, 152, 82, 'rgba(200,220,255,.5)', 1.4);
    tinyStar(c, 120, 88, 3.5, '#ffffff', '#7f95c8'); tinyStar(c, 140, 96, 3.5, '#ffffff', '#7f95c8'); tinyStar(c, 152, 82, 3.5, '#ffffff', '#7f95c8');

    // 고리 행성 (차이: 행성 색)
    c.save(); c.translate(322, 66); c.rotate(-0.32);
    c.beginPath(); c.ellipse(0, 0, 60, 16, 0, 0, TAU); c.strokeStyle = '#ffe27a'; c.lineWidth = 7; c.stroke();
    c.restore();
    C(c, 322, 66, 34, v ? '#8f7bf0' : '#ff9f4a', INK, 2.6);   // 차이 1: 행성 색
    c.save(); c.beginPath(); c.arc(322, 66, 32.5, 0, TAU); c.clip();
    oval(c, 322, 52, 40, 6, 0, 'rgba(255,255,255,.24)');
    oval(c, 322, 78, 40, 7, 0, 'rgba(80,30,60,.20)');
    oval(c, 322, 66, 40, 4, 0, 'rgba(255,255,255,.16)');
    c.restore();
    C(c, 290, 38, 5, '#e8edf7', INK, 1.6);
    c.save(); c.translate(322, 66); c.rotate(-0.32);
    c.beginPath(); c.ellipse(0, 0, 60, 16, 0, 0.05, Math.PI - 0.05); c.strokeStyle = '#ffe27a'; c.lineWidth = 7; c.stroke();
    c.restore();

    // ── 우주 정거장 ──
    L(c, 90, 140, 98, 140, '#9aa5b1', 6);
    L(c, 262, 140, 270, 140, '#9aa5b1', 6);
    // 왼쪽 태양판
    R(c, 12, 114, 78, 52, 4, '#3f7fe8', INK, 2.4);
    for (var sc = 0; sc < 4; sc++) for (var sr = 0; sr < 2; sr++) {
      R(c, 15 + sc * 19.2, 117 + sr * 26, 15.2, 20, 2, '#6fa8ff', 'rgba(255,255,255,.55)', 1.4);
    }
    // 오른쪽 태양판 (차이: 한 칸 색)
    R(c, 270, 114, 78, 52, 4, '#3f7fe8', INK, 2.4);
    for (var sc2 = 0; sc2 < 4; sc2++) for (var sr2 = 0; sr2 < 2; sr2++) {
      var cellCol = (sc2 === 2 && sr2 === 0) ? (v ? '#ffd23f' : '#6fa8ff') : '#6fa8ff';
      R(c, 273 + sc2 * 19.2, 117 + sr2 * 26, 15.2, 20, 2, cellCol, 'rgba(255,255,255,.55)', 1.4);   // 차이 2: 태양판 한 칸 색
    }
    // 모듈
    R(c, 98, 124, 56, 32, 9, '#dfe6f2');
    R(c, 206, 124, 56, 32, 9, '#dfe6f2');
    R(c, 150, 112, 60, 56, 14, '#eef2fa');
    L(c, 158, 152, 202, 152, 'rgba(90,110,150,.35)', 1.6);
    C(c, 116, 140, 6, '#7df3ff', INK, 1.8); C(c, 136, 140, 6, '#7df3ff', INK, 1.8);
    C(c, 224, 140, 6, '#7df3ff', INK, 1.8); C(c, 244, 140, 6, '#7df3ff', INK, 1.8);
    R(c, 168, 168, 24, 14, 4, '#c8d4ea', INK, 2.2);
    R(c, 174, 178, 12, 6, 2, '#9aa5b1', INK, 1.6);
    C(c, 180, 140, 12, '#c8d4ea', INK, 2.4);
    C(c, 180, 140, 8, '#7df3ff', INK, 2);
    dot(c, 178, 137, 2.2, 'rgba(255,255,255,.7)');
    // 안테나 접시 + 신호등
    L(c, 126, 124, 126, 112, '#9aa5b1', 3);
    E(c, 126, 110, 12, 5, '#dfe6f2', INK, 2);
    dot(c, 126, 105, 2.4, '#ff6b6b');
    L(c, 180, 112, 180, 94, '#c8d4ea', 4);
    C(c, 180, 91, 5, '#ffd54a', INK, 1.8);

    // ── UFO (차이: 불빛 하나 없음) ──
    P(c, [50, 208, 82, 208, 102, 246, 30, 246], 'rgba(255,238,150,.18)', null);
    E(c, 66, 190, 19, 13, '#9ff0ff', INK, 2.2);
    dot(c, 60, 189, 2.2, '#2e2a44'); dot(c, 72, 189, 2.2, '#2e2a44');
    E(c, 66, 200, 44, 15, '#b8c4d6', INK, 2.4);
    E(c, 66, 196, 30, 8, '#d7e0ee', null);
    var lights = [[35, 206], [56, 210], [78, 210], [99, 206]];
    for (var li = 0; li < lights.length; li++) {
      if (li === 3 && v) continue;   // 차이 3: UFO 불빛 하나 없음
      C(c, lights[li][0], lights[li][1], 7, '#ffe27a', INK, 1.8);
    }

    // ── 로켓 (차이: 창문 색) ──
    R(c, 58, 410, 92, 9, 3, '#9aa5b1', INK, 2.2);
    L(c, 66, 419, 66, 428, '#7d8aa0', 4); L(c, 142, 419, 142, 428, '#7d8aa0', 4);
    P(c, [76, 358, 54, 404, 76, 396], '#e8505b', INK, 2.4);
    P(c, [130, 358, 152, 404, 130, 396], '#e8505b', INK, 2.4);
    R(c, 76, 286, 54, 116, 8, '#f4f7fc');
    R(c, 76, 312, 54, 14, 0, '#e8505b', null);
    R(c, 76, 372, 54, 12, 0, '#e8505b', null);
    R(c, 76, 286, 54, 116, 8, null, INK, 2.6);
    P(c, [76, 290, 103, 232, 130, 290], '#e8505b', INK, 2.6);
    L(c, 76, 290, 130, 290, INK, 2.2);
    C(c, 103, 340, 15, '#c8d4ea', INK, 2.4);
    C(c, 103, 340, 11, v ? '#ff8fc7' : '#7df3ff', INK, 2);   // 차이 4: 로켓 창문 색
    dot(c, 99, 336, 2.4, 'rgba(255,255,255,.65)');
    for (var rv = 0; rv < 5; rv++) { dot(c, 82, 296 + rv * 22, 1.8, '#9fb0cc'); dot(c, 124, 296 + rv * 22, 1.8, '#9fb0cc'); }
    L(c, 84, 358, 84, 398, 'rgba(80,100,140,.35)', 1.6); L(c, 91, 358, 91, 398, 'rgba(80,100,140,.35)', 1.6);
    for (var rl = 366; rl < 398; rl += 10) L(c, 84, rl, 91, rl, 'rgba(80,100,140,.35)', 1.6);
    P(c, [86, 400, 120, 400, 126, 410, 80, 410], '#9aa5b1', INK, 2.4);

    // ── 우주유영 줄 + 우주비행사 (차이: 바이저 색) ──
    c.beginPath(); c.moveTo(186, 186); c.bezierCurveTo(200, 200, 176, 216, 204, 250);
    c.strokeStyle = '#dfe6f2'; c.lineWidth = 2.4; c.stroke();
    L(c, 212, 278, 204, 298, INK, 12); L(c, 212, 278, 204, 298, '#ffffff', 8);
    L(c, 228, 278, 236, 296, INK, 12); L(c, 228, 278, 236, 296, '#ffffff', 8);
    R(c, 190, 294, 20, 12, 5, '#e8505b', INK, 2);
    R(c, 232, 292, 20, 12, 5, '#e8505b', INK, 2);
    L(c, 204, 250, 184, 256, INK, 12); L(c, 204, 250, 184, 256, '#ffffff', 8);
    L(c, 238, 250, 258, 240, INK, 12); L(c, 238, 250, 258, 240, '#ffffff', 8);
    C(c, 182, 257, 7, '#e8505b', INK, 2); C(c, 260, 239, 7, '#e8505b', INK, 2);
    R(c, 190, 244, 16, 30, 6, '#c8d4ea', INK, 2.2);
    R(c, 200, 238, 42, 42, 12, '#f4f7fc', INK, 2.4);
    R(c, 210, 252, 20, 14, 3, '#c8d4ea', INK, 1.8);
    dot(c, 216, 259, 2.4, '#e8505b'); dot(c, 224, 259, 2.4, '#3fbfc9');
    C(c, 220, 224, 17, '#ffffff', INK, 2.4);
    E(c, 220, 226, 12, 10, v ? '#7df3ff' : '#ffd54a', INK, 2);   // 차이 5: 바이저 색
    oval(c, 215, 222, 4, 2.2, -0.5, 'rgba(255,255,255,.6)');
    L(c, 238, 212, 244, 206, '#c8d4ea', 2.4); C(c, 245, 204, 2.4, '#ff6b6b', INK, 1.2);

    // ── 작은 위성 ──
    C(c, 348, 262, 13, '#c8d4ea', INK, 2.2);
    L(c, 338, 254, 322, 244, '#9aa5b1', 2.4); L(c, 358, 254, 374, 244, '#9aa5b1', 2.4);
    L(c, 338, 270, 322, 280, '#9aa5b1', 2.4); L(c, 358, 270, 374, 280, '#9aa5b1', 2.4);
    dot(c, 322, 244, 3, '#ff6b6b'); dot(c, 374, 244, 3, '#ff6b6b'); dot(c, 322, 280, 3, '#ff6b6b'); dot(c, 374, 280, 3, '#ff6b6b');
    L(c, 348, 249, 348, 240, '#9aa5b1', 2.4); dot(c, 348, 238, 3, '#ffe27a');

    // ── 달 표면: 돔 기지 ──
    R(c, 118, 492, 64, 8, 3, '#9aa5b1', INK, 2.2);
    c.save();
    c.beginPath(); c.arc(150, 492, 30, Math.PI, TAU); c.closePath();
    c.fillStyle = '#bfe6ff'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.4; c.stroke();
    c.restore();
    L(c, 150, 463, 150, 492, '#7fa8cc', 1.8); L(c, 130, 472, 121, 492, '#7fa8cc', 1.8); L(c, 170, 472, 179, 492, '#7fa8cc', 1.8);
    R(c, 142, 478, 16, 14, 6, '#7a8aa8', INK, 1.8);
    L(c, 150, 462, 150, 448, '#c8d4ea', 2.4); C(c, 150, 446, 3, '#ffd54a', INK, 1.4);

    // ── 달 깃발 (차이: 방향) ──
    L(c, 224, 480, 224, 420, '#c8d4ea', 4);
    if (v) P(c, [224, 422, 198, 431, 224, 440], '#22e3ff', INK, 2);   // 차이 6: 깃발 방향
    else P(c, [224, 422, 250, 431, 224, 440], '#22e3ff', INK, 2);
    C(c, 224, 419, 3.2, '#ffd54a', INK, 1.4);
    E(c, 224, 481, 15, 4, 'rgba(30,36,70,.4)', null);

    // ── 달 탐사차 ──
    L(c, 270, 492, 270, 478, '#c8d4ea', 2.4); C(c, 270, 476, 3, '#ff6b6b', INK, 1.4);
    R(c, 246, 494, 46, 16, 4, '#e8edf7', INK, 2.4);
    R(c, 254, 485, 30, 9, 2, '#3f7fe8', INK, 1.8);
    L(c, 256, 490, 282, 490, 'rgba(255,255,255,.5)', 1.4); L(c, 269, 485, 269, 494, 'rgba(255,255,255,.5)', 1.4);
    C(c, 254, 514, 9, '#37474f', INK, 2.2); C(c, 254, 514, 3, '#c9c2b6', null);
    C(c, 286, 514, 9, '#37474f', INK, 2.2); C(c, 286, 514, 3, '#c9c2b6', null);
    C(c, 270, 517, 8, '#37474f', INK, 2.2); C(c, 270, 517, 2.6, '#c9c2b6', null);

    // ── 외계인 (차이: 색) ──
    var alienCol = v ? '#c76be8' : '#5fd35f';
    L(c, 322, 398, 316, 386, '#c8d4ea', 3); L(c, 338, 398, 344, 386, '#c8d4ea', 3);
    C(c, 315, 384, 4, '#ffe27a', INK, 1.6); C(c, 345, 384, 4, '#ffe27a', INK, 1.6);
    L(c, 316, 446, 308, 454, alienCol, 6); L(c, 344, 446, 352, 454, alienCol, 6);
    E(c, 330, 440, 16, 19, alienCol, INK, 2.4);
    oval(c, 330, 446, 9, 11, 0, 'rgba(255,255,255,.30)');
    E(c, 330, 412, 20, 17, alienCol, INK, 2.4);
    E(c, 322, 412, 5.5, 7, '#ffffff', INK, 1.8); E(c, 338, 412, 5.5, 7, '#ffffff', INK, 1.8);
    C(c, 323, 413, 2.4, '#2e2a44', null); C(c, 337, 413, 2.4, '#2e2a44', null);
    c.beginPath(); c.arc(330, 421, 6, 0.2, Math.PI - 0.2); c.strokeStyle = INK; c.lineWidth = 1.8; c.stroke();
    E(c, 318, 468, 8, 5, alienCol, INK, 2); E(c, 342, 468, 8, 5, alienCol, INK, 2);

    // ── 크리스털 · 달 바위 ──
    P(c, [38, 498, 50, 466, 62, 498, 50, 516], '#7df3ff', INK, 2.2);
    L(c, 50, 472, 50, 512, 'rgba(255,255,255,.5)', 1.6);
    P(c, [58, 510, 68, 486, 78, 510, 68, 524], '#a78bfa', INK, 2.2);
    P(c, [22, 512, 30, 492, 38, 512, 30, 526], '#7df3ff', INK, 2.2);
    P(c, [376, 492, 386, 466, 396, 492, 386, 510], '#7df3ff', INK, 2.2);
    P(c, [360, 508, 368, 488, 376, 508, 368, 522], '#a78bfa', INK, 2.2);
    pebble(c, 96, 520, 10, 5, '#7d8aa0'); pebble(c, 108, 528, 6, 3, '#69728a');
    pebble(c, 210, 532, 8, 4, '#7d8aa0'); pebble(c, 30, 470, 6, 3, '#7d8aa0');
    dot(c, 50, 474, 2, '#ffffff'); dot(c, 386, 470, 2, '#ffffff'); dot(c, 68, 490, 1.6, '#ffffff');
    tinyStar(c, 126, 536, 4, '#ffffff', '#7f95c8'); tinyStar(c, 240, 512, 3.5, '#ffe27a', '#c99a1a');
  }
  /* ── 스테이지 6: 겨울 눈사람 마을 (통나무집 · 양철집 · 눈사람 · 썰매) ── */
  function drawWinter(c, v) {
    // 하늘: 겨울 해 · 구름 · 눈송이
    drawSun(c, 344, 56, 20, '#fff3c4', '#e8c070', '#f6dc9a');
    cloud(c, 108, 56, 0.85, '#ffffff');
    cloud(c, 232, 40, 0.58, '#f2f9ff');
    cloud(c, 40, 130, 0.5, '#ffffff');
    cloud(c, 300, 140, 0.55, '#f2f9ff');
    bird(c, 190, 96, 0.75, '#7a8aa8');
    bird(c, 218, 76, 0.6, '#7a8aa8');
    tinyStar(c, 150, 230, 5, '#ffffff', '#b7d2ee'); tinyStar(c, 338, 176, 4.5, '#ffffff', '#b7d2ee');
    tinyStar(c, 66, 196, 4.5, '#ffffff', '#b7d2ee'); tinyStar(c, 258, 218, 4, '#ffffff', '#b7d2ee');

    // 먼 눈 소나무
    snowPine(c, 12, 404, 0.55); snowPine(c, 390, 406, 0.55);

    // ── 왼쪽 통나무집 ──
    // 굴뚝 연기 (차이: 맨 위 한 줄기 없음)
    C(c, 92, 228, 7, '#eef2f8', '#b8c6da', 2);
    C(c, 100, 214, 6, '#eef2f8', '#b8c6da', 2);
    C(c, 90, 200, 5.5, '#eef2f8', '#b8c6da', 2);
    if (!v) C(c, 98, 187, 5, '#eef2f8', '#b8c6da', 2);   // 차이 0: 굴뚝 연기 맨 위 한 줄기 없음
    R(c, 82, 246, 18, 58, 2, '#9b7a63');
    bricks(c, 82, 246, 18, 58, 9, 7, 'rgba(60,40,30,.35)', 1.3);
    R(c, 78, 240, 26, 9, 3, '#7d5f4c');
    E(c, 91, 239, 13, 4, '#ffffff', '#b7d2ee', 1.4);   // 굴뚝 위 눈
    // 벽 (통나무)
    R(c, 6, 306, 96, 108, 6, '#d9a066');
    for (var lg = 320; lg < 410; lg += 13) L(c, 8, lg, 100, lg, 'rgba(90,55,20,.28)', 2);
    R(c, 6, 306, 7, 108, 2, '#b98a55'); R(c, 95, 306, 7, 108, 2, '#b98a55');
    // 지붕 (차이: 지붕 색)
    c.save();
    polyPath(c, [54, 226, -10, 304, 118, 304]); c.clip();
    c.fillStyle = v ? '#3f9e6a' : '#c4573c'; c.fillRect(-12, 222, 136, 86);   // 차이 1: 왼쪽 집 지붕 색
    tileRows(c, -4, 240, 120, 304, 15, 10, 'rgba(40,20,20,.26)', 1.5);
    L(c, 54, 226, -10, 304, '#ffffff', 20); L(c, 54, 226, 118, 304, '#ffffff', 20);
    C(c, 54, 226, 12, '#ffffff', null);
    c.restore();
    P(c, [54, 226, -10, 304, 118, 304], null, INK, 2.6);
    for (var dr = 0; dr < 8; dr++) {
      c.beginPath(); c.arc(dr * 16, 305, 8, 0, Math.PI); c.closePath();
      c.fillStyle = '#ffffff'; c.fill(); c.strokeStyle = '#b7d2ee'; c.lineWidth = 1.6; c.stroke();
    }
    // 창문
    R(c, 18, 340, 38, 40, 5, '#8a5a36');
    R(c, 23, 345, 28, 30, 3, '#ffd166', INK, 2);
    L(c, 37, 345, 37, 375, '#8a5a36', 2.4); L(c, 23, 360, 51, 360, '#8a5a36', 2.4);
    E(c, 37, 341, 22, 4, '#ffffff', '#b7d2ee', 1.4);
    // 문 + 화환
    R(c, 66, 352, 28, 62, 5, '#8a5a36', INK, 2.4);
    L(c, 75, 356, 75, 410, 'rgba(0,0,0,.18)', 1.5); L(c, 84, 356, 84, 410, 'rgba(0,0,0,.18)', 1.5);
    C(c, 80, 376, 9, '#3f9e63', '#2c7a45', 2);
    C(c, 80, 376, 4, '#8a5a36', null);
    P(c, [80, 384, 74, 380, 76, 389], '#e8365d', INK, 1.2); P(c, [80, 384, 86, 380, 84, 389], '#e8365d', INK, 1.2);
    C(c, 88, 392, 2.2, '#ffd54a', '#8a6a1f', 1.2);
    E(c, 52, 414, 58, 9, '#ffffff', '#cfdfef', 1.4);

    // ── 오른쪽 양철집 ──
    C(c, 389, 250, 6, '#eef2f8', '#b8c6da', 2);
    C(c, 395, 238, 5, '#eef2f8', '#b8c6da', 2);
    C(c, 386, 226, 4.5, '#eef2f8', '#b8c6da', 2);
    R(c, 382, 262, 14, 54, 2, '#9b7a63');
    bricks(c, 382, 262, 14, 54, 7, 7, 'rgba(60,40,30,.35)', 1.2);
    R(c, 378, 256, 22, 8, 3, '#7d5f4c');
    E(c, 389, 255, 11, 4, '#ffffff', '#b7d2ee', 1.4);
    R(c, 298, 316, 100, 98, 6, '#f3e7d3');
    R(c, 298, 316, 6, 98, 0, '#8a5a36'); R(c, 392, 316, 6, 98, 0, '#8a5a36');
    L(c, 300, 338, 396, 338, '#8a5a36', 3); L(c, 300, 406, 396, 406, '#8a5a36', 3);
    // 지붕 + 눈 (파란 양철지붕)
    c.save();
    polyPath(c, [348, 244, 288, 318, 408, 318]); c.clip();
    c.fillStyle = '#4f8fbf'; c.fillRect(284, 240, 128, 86);
    tileRows(c, 290, 258, 410, 318, 14, 10, 'rgba(15,40,70,.28)', 1.5);
    L(c, 348, 244, 288, 318, '#ffffff', 20); L(c, 348, 244, 408, 318, '#ffffff', 20);
    C(c, 348, 244, 12, '#ffffff', null);
    c.restore();
    P(c, [348, 244, 288, 318, 408, 318], null, INK, 2.6);
    // 다락 둥근 창 (차이: 불빛 색)
    C(c, 348, 290, 13.5, '#8a5a36', INK, 2.4);
    C(c, 348, 290, 10, v ? '#ff9de0' : '#ffd166', INK, 2);   // 차이 2: 다락 창 불빛 색
    L(c, 338, 290, 358, 290, '#8a5a36', 2.2); L(c, 348, 280, 348, 300, '#8a5a36', 2.2);
    // 고드름
    for (var ic = 0; ic < 6; ic++) {
      var icx = 296 + ic * 18.4;
      P(c, [icx - 3.5, 318, icx + 3.5, 318, icx, 331], '#e6f6ff', INK, 1.2);
    }
    // 창문 2개
    R(c, 308, 344, 28, 32, 4, '#8a5a36');
    R(c, 312, 348, 20, 24, 2, '#ffd166', INK, 1.8);
    L(c, 322, 348, 322, 372, '#8a5a36', 2.2); L(c, 312, 360, 332, 360, '#8a5a36', 2.2);
    R(c, 364, 344, 28, 32, 4, '#8a5a36');
    R(c, 368, 348, 20, 24, 2, '#ffd166', INK, 1.8);
    L(c, 378, 348, 378, 372, '#8a5a36', 2.2); L(c, 368, 360, 388, 360, '#8a5a36', 2.2);
    // 문 + 화환
    R(c, 336, 356, 24, 58, 5, '#8a5a36', INK, 2.4);
    C(c, 348, 380, 8, '#3f9e63', '#2c7a45', 2);
    C(c, 348, 380, 3.5, '#8a5a36', null);
    P(c, [348, 388, 343, 384, 345, 392], '#e8365d', INK, 1.2); P(c, [348, 388, 353, 384, 351, 392], '#e8365d', INK, 1.2);
    C(c, 354, 396, 2, '#ffd54a', '#8a6a1f', 1.2);
    E(c, 348, 416, 56, 9, '#ffffff', '#cfdfef', 1.4);

    // ── 가운데: 가로등 · 눈 소나무 ──
    L(c, 152, 428, 152, 306, '#37474f', 5);
    R(c, 144, 426, 16, 6, 2, '#37474f');
    R(c, 142, 280, 20, 28, 5, '#37474f', INK, 2.2);
    R(c, 146, 284, 12, 20, 3, '#ffe27a', INK, 1.8);
    P(c, [138, 282, 152, 266, 166, 282], '#37474f', INK, 2.2);
    E(c, 152, 270, 10, 4, '#ffffff', '#b7d2ee', 1.4);
    snowPine(c, 134, 436, 1.1);
    snowPine(c, 266, 438, 1.15);
    snowPine(c, 246, 420, 0.72);
    snowPine(c, 108, 438, 0.7);

    // ── 눈사람 (목도리 색 · 단추 · 팔의 새: 차이) ──
    shadow(c, 198, 524, 60, 8);
    // 팔 (나뭇가지)
    L(c, 161, 398, 112, 370, '#6b4a2c', 6);
    L(c, 138, 384, 124, 366, '#6b4a2c', 4.5); L(c, 134, 381, 120, 388, '#6b4a2c', 4.5);
    L(c, 235, 398, 286, 372, '#6b4a2c', 6);
    L(c, 262, 384, 252, 366, '#6b4a2c', 4.5); L(c, 268, 379, 286, 388, '#6b4a2c', 4.5);
    // 몸 3단
    C(c, 198, 470, 55, '#ffffff', '#7f9cc4', 3);
    C(c, 198, 404, 39, '#ffffff', '#7f9cc4', 3);
    C(c, 198, 344, 29, '#ffffff', '#7f9cc4', 3);
    // 단추 (가운데 아래 단추 하나 없음: 차이)
    C(c, 198, 430, 7.5, '#2f3550', null);
    if (!v) C(c, 198, 482, 7.5, '#2f3550', null);   // 차이 3: 단추 하나 없음
    C(c, 198, 504, 7.5, '#2f3550', null);
    // 모자
    R(c, 164, 310, 68, 10, 4, '#2f3550', INK, 2.2);
    R(c, 176, 268, 44, 46, 5, '#2f3550', INK, 2.2);
    R(c, 176, 296, 44, 8, 0, '#e8505b', null);
    L(c, 176, 300, 220, 300, 'rgba(0,0,0,.25)', 1.4);
    // 얼굴
    C(c, 189, 338, 3.4, '#2f3550', null); C(c, 207, 338, 3.4, '#2f3550', null);
    dot(c, 187, 336, 1.2, '#ffffff'); dot(c, 205, 336, 1.2, '#ffffff');
    P(c, [198, 344, 226, 350, 198, 355], '#ff8a1c', INK, 2);
    C(c, 182, 352, 4.5, 'rgba(255,140,170,.6)', null); C(c, 214, 352, 4.5, 'rgba(255,140,170,.6)', null);
    dot(c, 189, 358, 1.8, '#2f3550'); dot(c, 194, 361, 1.8, '#2f3550'); dot(c, 202, 361, 1.8, '#2f3550'); dot(c, 207, 358, 1.8, '#2f3550');
    // 목도리 (차이: 색)
    var scarfCol = v ? '#ff9f3d' : '#e8365d';
    R(c, 218, 372, 20, 42, 7, scarfCol, INK, 2.4);
    R(c, 160, 358, 76, 20, 10, scarfCol, INK, 2.4);   // 차이 4: 목도리 색
    L(c, 166, 364, 216, 364, 'rgba(255,255,255,.35)', 2.4); L(c, 166, 372, 216, 372, 'rgba(255,255,255,.25)', 2);
    L(c, 224, 380, 232, 380, 'rgba(0,0,0,.18)', 2); L(c, 224, 392, 232, 392, 'rgba(0,0,0,.18)', 2); L(c, 223, 404, 233, 404, 'rgba(0,0,0,.18)', 2);
    // 팔에 앉은 붉은 새 (차이: 한 마리 없음)
    if (!v) birdSit(c, 279, 368, 0.8, '#e8365d', '#fff1dc', -1);   // 차이 5: 팔에 앉은 새 한 마리 없음

    // ── 썰매 (차이: 색) ──
    var sledCol = v ? '#3f7fd0' : '#e8505b';
    shadow(c, 68, 534, 46, 5);
    c.save();
    c.beginPath(); c.moveTo(20, 530); c.lineTo(96, 530); c.quadraticCurveTo(112, 530, 112, 512);
    c.strokeStyle = '#37474f'; c.lineWidth = 5; c.lineCap = 'round'; c.stroke();
    c.restore();
    L(c, 34, 520, 34, 530, '#37474f', 4); L(c, 84, 520, 84, 530, '#37474f', 4);
    R(c, 26, 508, 68, 12, 5, sledCol, INK, 2.4);   // 차이 6: 썰매 색
    R(c, 82, 494, 14, 28, 5, sledCol, INK, 2.4);
    L(c, 40, 514, 84, 514, 'rgba(255,255,255,.35)', 2);

    // ── 선물 상자 (리본 색: 차이) ──
    var ribCol = v ? '#3fbfc9' : '#ffe27a';
    R(c, 258, 500, 26, 22, 4, '#3fa85f');
    L(c, 271, 500, 271, 522, ribCol, 3); L(c, 258, 511, 284, 511, ribCol, 3);   // 차이 7: 리본 색
    C(c, 265, 497, 4.5, ribCol, INK, 1.2); C(c, 277, 497, 4.5, ribCol, INK, 1.2); dot(c, 271, 499, 2.6, ribCol);
    R(c, 286, 512, 22, 18, 4, '#e8505b');
    L(c, 297, 512, 297, 530, '#ffe27a', 2.6); L(c, 286, 521, 308, 521, '#ffe27a', 2.6);
    C(c, 297, 510, 5, '#ffe27a', INK, 1.2);

    // ── 눈 요새 ──
    for (var fr = 0; fr < 3; fr++) {
      for (var fc = 0; fc < 4; fc++) {
        if (fr === 0 && fc === 3) continue;
        var bx = 300 + fc * 24 + (fr % 2) * 8, by = 494 + fr * 15;
        R(c, bx, by, 22, 14, 5, '#ffffff', '#9fb8d8', 1.6);
      }
    }
    L(c, 326, 494, 326, 470, '#8a5a36', 2.6);
    P(c, [326, 470, 342, 475, 326, 480], '#ff8fb3', INK, 1.6);

    // ── 발자국 · 눈 더미 · 풀 · 반짝이 ──
    E(c, 96, 446, 60, 10, 'rgba(255,255,255,.85)', null);
    E(c, 300, 450, 62, 10, 'rgba(255,255,255,.85)', null);
    var fp = [[152, 536], [164, 528], [176, 536], [186, 524], [150, 520], [140, 536]];
    for (var fpi = 0; fpi < fp.length; fpi++) E(c, fp[fpi][0], fp[fpi][1], 5, 2.6, '#b7cfe8', null);
    tinyStar(c, 142, 496, 4, '#ffffff', '#b7d2ee'); tinyStar(c, 298, 470, 4, '#ffffff', '#b7d2ee');
    tinyStar(c, 30, 486, 3.5, '#ffffff', '#b7d2ee'); tinyStar(c, 388, 534, 3.5, '#ffffff', '#b7d2ee');
    dot(c, 240, 538, 2.2, '#ffffff'); dot(c, 118, 500, 2.2, '#ffffff'); dot(c, 380, 478, 2.4, '#b7cfe8');
  }
  /* ── 스테이지 7: 사막 오아시스 (피라미드 · 천막 · 오아시스 · 낙타) ── */
  function palm(c, x, baseY, topX, topY, s) {
    c.save();
    c.beginPath(); c.moveTo(x, baseY); c.quadraticCurveTo(x + (topX - x) * 0.3, (baseY + topY) / 2, topX, topY);
    c.strokeStyle = '#a9743f'; c.lineWidth = 11 * s; c.lineCap = 'round'; c.stroke();
    c.restore();
    for (var i = 1; i < 6; i++) {
      var t = i / 6;
      var mx = (1 - t) * (1 - t) * x + 2 * (1 - t) * t * (x + (topX - x) * 0.3) + t * t * topX;
      var my = (1 - t) * (1 - t) * baseY + 2 * (1 - t) * t * ((baseY + topY) / 2) + t * t * topY;
      L(c, mx - 5 * s, my, mx + 5 * s, my, 'rgba(90,55,20,.35)', 1.8);
    }
    var tips = [[topX - 40 * s, topY - 14 * s], [topX - 34 * s, topY - 32 * s], [topX - 12 * s, topY - 44 * s], [topX + 10 * s, topY - 44 * s], [topX + 30 * s, topY - 34 * s], [topX + 42 * s, topY - 16 * s], [topX + 4 * s, topY - 6 * s]];
    for (var j = 0; j < tips.length; j++) {
      c.save();
      c.beginPath(); c.moveTo(topX, topY);
      c.quadraticCurveTo((topX + tips[j][0]) / 2, topY - 34 * s, tips[j][0], tips[j][1]);
      c.strokeStyle = '#2f8a4c'; c.lineWidth = 10 * s; c.lineCap = 'round'; c.stroke();
      c.beginPath(); c.moveTo(topX, topY);
      c.quadraticCurveTo((topX + tips[j][0]) / 2, topY - 34 * s, tips[j][0], tips[j][1]);
      c.strokeStyle = '#4fae64'; c.lineWidth = 6.5 * s; c.lineCap = 'round'; c.stroke();
      c.restore();
    }
    C(c, topX - 6 * s, topY + 5 * s, 5 * s, '#a9743f', INK, 2);
    C(c, topX + 6 * s, topY + 6 * s, 5 * s, '#a9743f', INK, 2);
  }
  function duck(c, x, y, body, head) {
    E(c, x, y, 11, 7, body, INK, 2);
    E(c, x - 3, y, 6, 3.4, 'rgba(255,255,255,.35)', null);
    C(c, x + 9, y - 8, 5.5, head, INK, 2);
    P(c, [x + 14, y - 8, x + 20, y - 6, x + 14, y - 4], '#ff9f3d', INK, 1.5);
    C(c, x + 10, y - 9, 1.4, INK, null);
  }
  function drawDesert(c, v) {
    // 하늘: 해 · 구름 · 열기구 · 새
    C(c, 326, 70, 46, 'rgba(255,236,160,.35)', null);
    drawSun(c, 326, 70, 32, '#ffb23d', '#e08a1f', '#f59a2e');
    cloud(c, 214, 44, 0.58, '#fff7e8');
    cloud(c, 368, 150, 0.5, '#fff7e8');
    cloud(c, 148, 148, 0.42, '#fff7e8');
    cloud(c, 232, 204, 1.05, '#fff3dc');
    cloud(c, 78, 226, 0.8, '#fff7e8');
    cloud(c, 372, 248, 0.66, '#fff3dc');
    cloud(c, 26, 272, 0.62, '#fff7e8');
    cloud(c, 176, 256, 0.5, '#fff7e8');
    // 작은 열기구
    c.save(); c.beginPath(); c.ellipse(324, 178, 16, 20, 0, 0, TAU); c.clip();
    c.fillStyle = '#fff1dc'; c.fillRect(304, 154, 40, 50);
    c.fillStyle = '#b06be8'; c.fillRect(310, 154, 7, 50);
    c.fillStyle = '#ffd23f'; c.fillRect(322, 154, 7, 50);
    c.fillStyle = '#e8505b'; c.fillRect(334, 154, 7, 50);
    c.restore();
    c.beginPath(); c.ellipse(324, 178, 16, 20, 0, 0, TAU); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
    L(c, 316, 196, 318, 206, '#8a5a36', 1.6); L(c, 332, 196, 330, 206, '#8a5a36', 1.6);
    R(c, 316, 206, 16, 10, 2, '#b98a5a', INK, 1.8);
    // 열기구
    c.save(); c.beginPath(); c.ellipse(74, 88, 26, 32, 0, 0, TAU); c.clip();
    c.fillStyle = '#fff1dc'; c.fillRect(44, 52, 60, 74);
    c.fillStyle = '#ff8fb3'; c.fillRect(50, 52, 11, 74);
    c.fillStyle = '#ffd23f'; c.fillRect(66, 52, 11, 74);
    c.fillStyle = '#3fbfc9'; c.fillRect(82, 52, 11, 74);
    c.restore();
    c.beginPath(); c.ellipse(74, 88, 26, 32, 0, 0, TAU); c.strokeStyle = INK; c.lineWidth = 2.4; c.stroke();
    oval(c, 62, 74, 4, 8, 0.3, 'rgba(255,255,255,.5)');
    L(c, 62, 118, 66, 133, '#8a5a36', 1.8); L(c, 86, 118, 82, 133, '#8a5a36', 1.8);
    R(c, 64, 132, 20, 14, 3, '#b98a5a', INK, 2);
    L(c, 64, 137, 84, 137, '#8a5a36', 2);
    // 새 떼 (한 마리 없음: 차이)
    bird(c, 190, 70, 0.75, '#7a5a3a');
    bird(c, 124, 132, 0.7, '#7a5a3a');
    bird(c, 256, 158, 0.9, '#7a5a3a');
    bird(c, 220, 134, 0.65, '#7a5a3a');
    bird(c, 296, 122, 0.7, '#7a5a3a');
    bird(c, 48, 156, 0.62, '#7a5a3a');
    bird(c, 274, 210, 0.6, '#7a5a3a');
    bird(c, 196, 232, 0.7, '#7a5a3a');
    bird(c, 302, 276, 0.64, '#7a5a3a');
    if (!v) bird(c, 150, 96, 1.15, '#7a5a3a');   // 차이 0: 새 한 마리 없음

    // ── 피라미드 3개 (가운데 것 꼭대기 돌 색: 차이) ──
    var pyr = function (ax, ay, bx0, bx1, by, fill, capCol) {
      P(c, [ax, ay, bx0, by, bx1, by], fill);
      P(c, [ax, ay, bx1, by, ax, by], 'rgba(120,80,30,.16)', null);
      c.save(); polyPath(c, [ax, ay, bx0, by, bx1, by]); c.clip();
      c.strokeStyle = 'rgba(120,85,40,.26)'; c.lineWidth = 1.4;
      for (var yy = by - 5; yy > ay + 6; yy -= 9) { c.beginPath(); c.moveTo(bx0, yy); c.lineTo(bx1, yy); c.stroke(); }
      for (var row = 0; row < 14; row++) {
        var y1 = by - 5 - row * 9 - 4.5;
        if (y1 < ay + 4) break;
        for (var xx = bx0 + (row % 2) * 9; xx < bx1; xx += 18) { c.beginPath(); c.moveTo(xx, y1); c.lineTo(xx, y1 + 4.5); c.stroke(); }
      }
      c.restore();
      var hw = (bx1 - ax);
      var capW = hw * 30 / (by - ay);
      P(c, [ax, ay, ax + capW, ay + 30, ax - capW, ay + 30], capCol, INK, 1.6);
      P(c, [ax, ay, bx0, by, bx1, by], null, INK, 2.4);
    };
    pyr(54, 262, -4, 112, 404, '#e3bd7c', '#ffd23f');
    pyr(158, 296, 116, 200, 402, '#e8c98c', v ? '#3f8fe8' : '#ffd23f');   // 차이 1: 피라미드 꼭대기 돌 색
    pyr(238, 326, 204, 272, 402, '#dfb879', '#ffd23f');

    // ── 왼쪽 천막 (줄무늬 하나 색: 차이) ──
    L(c, 66, 338, 66, 322, '#8a5a36', 3);
    P(c, [66, 322, 82, 327, 66, 332], '#ffd23f', INK, 1.8);
    P(c, [66, 336, 8, 404, 124, 404], '#fff1d6');
    c.save(); polyPath(c, [66, 336, 8, 404, 124, 404]); c.clip();
    for (var ti = 0; ti < 8; ti++) {
      var tcol = ti === 4 ? (v ? '#3f8fe8' : '#e8505b') : (ti % 2 === 0 ? '#e8505b' : '#fff1d6');   // 차이 2: 천막 한 줄무늬 색
      c.fillStyle = tcol; c.fillRect(10 + ti * 14, 334, 14, 72);
    }
    c.restore();
    C(c, 66, 338, 5, '#ffd23f', INK, 1.8);   // 천막 꼭대기 장식
    P(c, [66, 336, 8, 404, 124, 404], null, INK, 2.6);
    // 천막 입구 + 깃발 끈
    P(c, [46, 404, 57, 382, 68, 404], '#7a4a2c', INK, 2);
    L(c, 8, 404, 0, 412, '#8a5a36', 2.4); L(c, 124, 404, 132, 412, '#8a5a36', 2.4);

    // ── 오른쪽 양탄자·항아리 가게 ──
    R(c, 290, 368, 7, 42, 2, '#8a5a36', INK, 2.2);
    R(c, 388, 368, 7, 42, 2, '#8a5a36', INK, 2.2);
    c.save(); rrPath(c, 282, 352, 120, 16, 4); c.clip();
    c.fillStyle = '#fff1d6'; c.fillRect(282, 352, 120, 16);
    c.fillStyle = '#3fa6b8'; for (var ci = 0; ci < 8; ci += 2) c.fillRect(282 + ci * 15, 352, 15, 16);
    c.restore();
    rrPath(c, 282, 352, 120, 16, 4); c.strokeStyle = INK; c.lineWidth = 2.4; c.stroke();
    for (var si = 0; si < 8; si++) {
      c.beginPath(); c.arc(289.5 + si * 15, 368, 7.5, 0, Math.PI); c.closePath();
      c.fillStyle = si % 2 === 0 ? '#3fa6b8' : '#fff1d6'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
    }
    // 계산대
    R(c, 284, 392, 116, 18, 3, '#d9a066', INK, 2.4);
    planks(c, 284, 392, 116, 18, true, 8, 'rgba(80,50,20,.25)', 1.3);
    R(c, 284, 402, 116, 8, 0, '#b98a5a', INK, 2);
    // 앞에 걸린 작은 양탄자 2장
    R(c, 302, 406, 38, 15, 2, '#b06be8', INK, 1.8);
    P(c, [321, 408, 331, 413, 321, 418, 311, 413], '#ffd23f', null);
    for (var fr1 = 0; fr1 < 5; fr1++) L(c, 304 + fr1 * 8, 421, 304 + fr1 * 8, 426, '#b06be8', 2);
    R(c, 348, 406, 34, 14, 2, '#e8505b', INK, 1.8);
    L(c, 352, 413, 378, 413, '#ffd23f', 2.4);
    for (var fr2 = 0; fr2 < 4; fr2++) L(c, 351 + fr2 * 9, 420, 351 + fr2 * 9, 425, '#e8505b', 2);
    // 항아리 A (테라코타)
    C(c, 298, 382, 10, '#d9795a', INK, 2);
    R(c, 293, 366, 10, 7, 2, '#c96b4a', INK, 1.6);
    E(c, 298, 366, 6, 2.2, '#8a4a32', INK, 1.2);
    L(c, 290, 382, 306, 382, '#fff1d6', 2.2);
    // 항아리 B (노란 무늬)
    C(c, 322, 383, 9, '#e8c56a', INK, 1.8);
    R(c, 318, 372, 8, 5, 2, '#d9b25a', INK, 1.4);
    dot(c, 319, 383, 1.8, '#b98a3a'); dot(c, 326, 383, 1.8, '#b98a3a'); dot(c, 322, 388, 1.8, '#b98a3a');
    // 푸른 물동이 (차이: 한 개 없음)
    if (!v) {   // 차이 3: 푸른 물동이 한 개 없음
      C(c, 348, 382, 8.5, '#3f8fd8', INK, 2);
      R(c, 345, 368, 6, 9, 2, '#3f8fd8', INK, 1.6);
      E(c, 348, 367, 4.5, 2, '#2f6fb8', INK, 1.2);
      L(c, 340, 384, 356, 384, '#bfe6ff', 2);
    }
    // 과일 바구니
    E(c, 374, 383, 11, 9, '#c9925a', INK, 1.8);
    L(c, 364, 380, 384, 380, 'rgba(90,55,20,.35)', 1.6); L(c, 365, 386, 383, 386, 'rgba(90,55,20,.35)', 1.6);
    C(c, 368, 375, 4.2, '#ff8a3d', INK, 1.3); C(c, 376, 375, 4.2, '#ffd23f', INK, 1.3); C(c, 372, 371, 4.2, '#e8505b', INK, 1.3);

    // ── 작은 전갈 (모래 위) ──
    L(c, 146, 438, 152, 430, '#8a5a3a', 3); L(c, 152, 430, 148, 424, '#8a5a3a', 3);
    C(c, 148, 422, 3, '#8a5a3a', INK, 1.2);
    E(c, 140, 440, 8, 5, '#8a5a3a', INK, 1.6);
    L(c, 134, 438, 128, 434, '#8a5a3a', 2); L(c, 134, 442, 128, 446, '#8a5a3a', 2);
    L(c, 136, 445, 132, 450, '#8a5a3a', 1.8); L(c, 142, 446, 142, 451, '#8a5a3a', 1.8); L(c, 147, 445, 150, 450, '#8a5a3a', 1.8);

    // ── 오아시스 연못 ──
    E(c, 190, 496, 92, 38, '#e8c98c', '#c9a05a', 2);
    E(c, 190, 496, 84, 32, '#4bb8e8', INK, 2.2);
    E(c, 190, 492, 68, 22, '#8fd8f5', null);
    ripple(c, 150, 510, 34, 'rgba(255,255,255,.65)', 2.6);
    ripple(c, 206, 514, 30, 'rgba(255,255,255,.55)', 2.4);
    ripple(c, 176, 470, 26, 'rgba(255,255,255,.6)', 2.2);
    ripple(c, 232, 478, 20, 'rgba(255,255,255,.5)', 2);
    // 물가 풀 · 부들
    L(c, 122, 500, 124, 470, '#3f9e63', 2.6); E(c, 124, 468, 3, 8, '#8a5a36', INK, 1.2);
    L(c, 130, 502, 134, 476, '#3f9e63', 2.6); E(c, 134, 474, 3, 7, '#8a5a36', INK, 1.2);
    grassTuft(c, 118, 506, 1.0, '#3f9e63'); grassTuft(c, 258, 512, 1.0, '#3f9e63');
    // 연잎 + 연꽃 (차이: 연꽃 한 송이 없음)
    E(c, 210, 486, 12, 4.5, '#3f9e63', INK, 1.4); L(c, 202, 486, 218, 486, '#2c7a45', 1.4);
    E(c, 150, 484, 13, 5, '#3f9e63', INK, 1.4); L(c, 141, 484, 159, 484, '#2c7a45', 1.4);
    if (!v) {   // 차이 4: 연꽃 한 송이 없음
      for (var lp = 0; lp < 5; lp++) {
        var la = lp / 5 * TAU - Math.PI / 2;
        C(c, 150 + Math.cos(la) * 6, 476 + Math.sin(la) * 6 + 2, 5.2, '#ff8fb3', INK, 1.6);
      }
      C(c, 150, 478, 4.4, '#ffd23f', INK, 1.4);
    }
    // 오리들 (한 마리 없음: 차이)
    duck(c, 168, 498, '#ffffff', '#ffffff');
    duck(c, 200, 482, '#fff3c4', '#fff3c4');
    if (!v) duck(c, 228, 500, '#fff3c4', '#fff3c4');   // 차이 5: 오리 한 마리 없음

    // ── 야자수 ──
    palm(c, 102, 486, 80, 340, 1.15);
    palm(c, 268, 488, 284, 348, 1.02);
    palm(c, 132, 474, 124, 372, 0.74);

    // ── 왼쪽 선인장 (꽃 색: 차이) ──
    shadow(c, 36, 536, 26, 5);
    R(c, 8, 486, 20, 12, 6, '#3fa85f', INK, 2.2);
    R(c, 8, 466, 12, 28, 6, '#3fa85f', INK, 2.2);
    R(c, 52, 502, 16, 11, 5, '#3fa85f', INK, 2.2);
    R(c, 58, 484, 10, 24, 5, '#3fa85f', INK, 2.2);
    R(c, 26, 462, 24, 72, 12, '#3fa85f', INK, 2.4);
    L(c, 32, 470, 32, 528, 'rgba(20,90,50,.35)', 2); L(c, 38, 468, 38, 466, 'rgba(20,90,50,.35)', 2);
    L(c, 44, 470, 44, 528, 'rgba(20,90,50,.35)', 2);
    dot(c, 12, 474, 1.6, '#e8f7e0'); dot(c, 16, 490, 1.6, '#e8f7e0'); dot(c, 62, 492, 1.6, '#e8f7e0'); dot(c, 32, 486, 1.6, '#e8f7e0'); dot(c, 44, 506, 1.6, '#e8f7e0');
    var blossomCol = v ? '#ffd23f' : '#ff5c8a';
    for (var bl = 0; bl < 5; bl++) {
      var ba = bl / 5 * TAU - Math.PI / 2;
      C(c, 38 + Math.cos(ba) * 7, 458 + Math.sin(ba) * 7, 5.5, blossomCol, INK, 1.8);   // 차이 6: 선인장 꽃 색
    }
    C(c, 38, 458, 4, '#fff1a8', INK, 1.5);

    // ── 모래 위 항아리 ──
    C(c, 86, 514, 10, '#d9795a', INK, 2);
    R(c, 81, 498, 10, 8, 2, '#c96b4a', INK, 1.6);
    E(c, 86, 497, 6, 2.2, '#8a4a32', INK, 1.2);
    L(c, 78, 516, 94, 516, '#fff1d6', 2.2); dot(c, 86, 510, 2, '#ffd23f');

    // ── 낙타 (혹 하나 없음: 차이) ──
    shadow(c, 320, 510, 40, 6);
    L(c, 290, 458, 280, 476, '#a86f3a', 5);
    R(c, 296, 478, 10, 34, 4, '#c98a4b', INK, 2.2);
    R(c, 310, 478, 10, 34, 4, '#c98a4b', INK, 2.2);
    R(c, 332, 478, 10, 34, 4, '#c98a4b', INK, 2.2);
    R(c, 346, 478, 10, 34, 4, '#c98a4b', INK, 2.2);
    E(c, 322, 462, 34, 18, '#c98a4b', INK, 2.6);
    // 안장 담요
    R(c, 302, 448, 40, 22, 6, '#e8505b', INK, 2.2);
    L(c, 306, 456, 338, 456, '#ffd23f', 2.4);
    dot(c, 310, 464, 2.2, '#ffd23f'); dot(c, 322, 464, 2.2, '#ffd23f'); dot(c, 334, 464, 2.2, '#ffd23f');
    // 혹 2개 (하나 없음: 차이)
    C(c, 308, 446, 15, '#c98a4b', INK, 2.4);
    if (!v) C(c, 336, 444, 15, '#c98a4b', INK, 2.4);   // 차이 7: 낙타 혹 하나 없음
    // 목 · 머리
    L(c, 344, 458, 366, 426, INK, 17);
    L(c, 344, 458, 366, 426, '#c98a4b', 12.5);
    E(c, 371, 420, 15, 9.5, '#c98a4b', INK, 2.4);
    P(c, [364, 412, 367, 401, 374, 411], '#c98a4b', INK, 1.8);
    C(c, 376, 418, 2, INK, null);
    dot(c, 383, 423, 1.4, '#8a5a36');
    L(c, 362, 416, 350, 412, '#8a5a36', 3);

    // ── 모래 · 풀 · 돌 디테일 ──
    grassTuft(c, 100, 466, 1.0, '#b98a55'); grassTuft(c, 284, 460, 1.0, '#b98a55');
    grassTuft(c, 232, 536, 1.0, '#b98a55'); grassTuft(c, 372, 536, 0.9, '#b98a55');
    grassTuft(c, 14, 448, 0.9, '#b98a55'); grassTuft(c, 388, 448, 0.9, '#b98a55');
    pebble(c, 112, 534, 8, 4, '#d9b474'); pebble(c, 286, 532, 9, 4.5, '#d9b474');
    pebble(c, 352, 534, 7, 3.5, '#d9b474'); pebble(c, 64, 470, 6, 3, '#d9b474');
    pebble(c, 390, 524, 6, 3, '#d9b474'); pebble(c, 176, 536, 6, 3, '#d9b474');
    dot(c, 60, 528, 2.4, 'rgba(160,110,50,.4)'); dot(c, 270, 520, 2.4, 'rgba(160,110,50,.4)'); dot(c, 330, 528, 2.4, 'rgba(160,110,50,.4)');
  }
  /* ── 배경 (화면 가득 채움 · 원본/변형 완전 동일) ───────── */
  function drawBackdrop(c, w, h, st, tr) {
    var hy = clamp(tr.hy, 0, h);
    var bg = st.bg;
    var g = c.createLinearGradient(0, 0, 0, Math.max(1, hy));
    g.addColorStop(0, bg.sky[0]); g.addColorStop(1, bg.sky[1]);
    c.fillStyle = g; c.fillRect(0, 0, w, hy + 1);
    if (bg.skyDeco) bg.skyDeco(c, w, hy, tr, st);
    if (bg.hills) {
      var step = Math.max(70, 128 * tr.s);
      var n = Math.ceil(w / step) + 2;
      for (var layer = 0; layer < 2; layer++) {
        c.fillStyle = bg.hills[layer];
        var amp = (layer === 0 ? 34 : 22) * tr.s;
        for (var i = 0; i < n; i++) {
          var cx = -step + i * step + (layer ? step * 0.35 : 0);
          var rw = step * (layer ? 0.62 : 0.70);
          var rh = amp * (0.85 + 0.30 * Math.sin(i * 1.7 + layer * 2.1));
          c.beginPath(); c.ellipse(cx, hy + 2, rw, rh, 0, 0, TAU); c.fill();
        }
      }
    }
    var g2 = c.createLinearGradient(0, hy, 0, Math.max(hy + 1, h));
    g2.addColorStop(0, bg.ground[0]); g2.addColorStop(1, bg.ground[1]);
    c.fillStyle = g2; c.fillRect(0, hy, w, Math.max(0, h - hy));
    if (bg.groundDeco) bg.groundDeco(c, w, h, tr);
  }
  /* ── 스테이지별 배경 장식 (화면 가득 · 원본/변형 동일) ── */
  function seaGroundDeco(c, w, h, tr) {
    var s = tr.s, oy = tr.oy;
    c.save();
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 2.5; c.lineCap = 'round';
    for (var r = 0; r < 4; r++) {
      var y = oy + (326 + r * 24) * s;
      var off = (r % 2) * 40 * s;
      for (var x = off; x < w; x += 90 * s) {
        c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 12 * s, y - 5 * s, x + 24 * s, y); c.stroke();
      }
    }
    var sy = oy + 420 * s;
    var g = c.createLinearGradient(0, sy, 0, h);
    g.addColorStop(0, '#f7e3b0'); g.addColorStop(1, '#e6c684');
    c.fillStyle = g; c.fillRect(0, sy, w, Math.max(0, h - sy));
    c.fillStyle = 'rgba(180,140,80,.30)';
    for (var i = 0; i < 18; i++) {
      var px = rnd(i * 2.3 + 1) * w, py = sy + (12 + rnd(i * 2.3 + 2) * 96) * s;
      c.beginPath(); c.arc(px, py, 1.8 * s, 0, TAU); c.fill();
    }
    c.restore();
  }
  function citySkyDeco(c, w, hy, tr) {
    var cols = ['#f3c9b8', '#cfd9f2', '#f5e0a8', '#c8e3d6', '#e8cfe8', '#f2d0a0'];
    var bw = Math.max(46, 68 * tr.s);
    var n = Math.ceil(w / bw) + 1;
    c.save();
    for (var i = 0; i < n; i++) {
      var bx0 = i * bw - 8;
      var bh = (48 + rnd(i * 1.7 + 3) * 62) * tr.s;
      var y0 = tr.hy - bh;
      c.globalAlpha = 0.9;
      c.fillStyle = cols[i % cols.length];
      c.fillRect(bx0, y0, bw - 8 * tr.s, bh);
      c.fillStyle = 'rgba(255,255,255,.55)';
      for (var wy = 0; wy < 3; wy++) {
        for (var wx = 0; wx < 2; wx++) {
          if (rnd(i * 11 + wy * 3 + wx) > 0.55) continue;
          c.fillRect(bx0 + (0.16 + wx * 0.42) * (bw - 8 * tr.s), y0 + (8 + wy * 16) * tr.s, 7 * tr.s, 9 * tr.s);
        }
      }
    }
    c.globalAlpha = 1;
    c.restore();
  }
  function cityGroundDeco(c, w, h, tr) {
    var s = tr.s;
    c.save();
    c.strokeStyle = 'rgba(150,120,80,.20)'; c.lineWidth = 2;
    for (var i = 1; i < 6; i++) {
      var y = tr.hy + i * 26 * s;
      c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke();
    }
    for (var r = 0; r < 5; r++) {
      var y0 = tr.hy + r * 26 * s, y1 = y0 + 26 * s;
      for (var x = (r % 2) * 30 * s; x < w; x += 60 * s) {
        c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y1); c.stroke();
      }
    }
    c.restore();
  }
  function spaceSkyDeco(c, w, hy, tr) {
    var s = tr.s;
    c.save();
    var g1 = c.createRadialGradient(tr.ox + 310 * s, tr.oy + 110 * s, 0, tr.ox + 310 * s, tr.oy + 110 * s, 150 * s);
    g1.addColorStop(0, 'rgba(150,110,255,.35)'); g1.addColorStop(1, 'rgba(150,110,255,0)');
    c.fillStyle = g1; c.fillRect(0, 0, w, hy);
    var g2 = c.createRadialGradient(tr.ox + 70 * s, tr.oy + 250 * s, 0, tr.ox + 70 * s, tr.oy + 250 * s, 130 * s);
    g2.addColorStop(0, 'rgba(60,140,255,.28)'); g2.addColorStop(1, 'rgba(60,140,255,0)');
    c.fillStyle = g2; c.fillRect(0, 0, w, hy);
    for (var i = 0; i < 120; i++) {
      var sx = rnd(i * 3 + 1) * w;
      var sy = rnd(i * 3 + 2) * hy;
      var sr = (0.6 + rnd(i * 3 + 3) * 1.5) * Math.max(0.7, s);
      c.globalAlpha = 0.45 + rnd(i + 50) * 0.55;
      c.fillStyle = i % 7 === 0 ? '#ffe9a8' : '#ffffff';
      c.beginPath(); c.arc(sx, sy, sr, 0, TAU); c.fill();
    }
    c.globalAlpha = 1;
    c.restore();
  }
  function spaceGroundDeco(c, w, h, tr) {
    var s = tr.s;
    c.save();
    var cr = [[0.08, 48, 26, 8], [0.27, 88, 18, 6], [0.48, 42, 22, 7], [0.70, 78, 20, 6], [0.90, 48, 22, 7], [0.62, 102, 30, 8]];
    for (var i = 0; i < cr.length; i++) {
      var q = cr[i];
      c.beginPath(); c.ellipse(q[0] * w, tr.hy + q[1] * s, q[2] * s, q[3] * s, 0, 0, TAU);
      c.fillStyle = 'rgba(60,68,92,.45)'; c.fill();
    }
    c.restore();
  }
  function winterSkyDeco(c, w, hy, tr) {
    var s = tr.s;
    c.save();
    c.fillStyle = '#ffffff';
    for (var i = 0; i < 46; i++) {
      var sx = rnd(i * 2.1 + 5) * w;
      var sy = rnd(i * 2.1 + 6) * hy;
      var sr = (1.2 + rnd(i + 90) * 2.2) * Math.max(0.7, s);
      c.globalAlpha = 0.75;
      c.beginPath(); c.arc(sx, sy, sr, 0, TAU); c.fill();
    }
    c.globalAlpha = 1;
    c.restore();
  }
  function winterGroundDeco(c, w, h, tr) {
    var s = tr.s;
    c.save();
    c.fillStyle = 'rgba(255,255,255,.85)';
    for (var i = 0; i < 7; i++) {
      var cx = (i + 0.5) / 7 * w, cy = tr.hy + (30 + (i % 3) * 26) * s;
      c.beginPath(); c.ellipse(cx, cy, 60 * s, 14 * s, 0, 0, TAU); c.fill();
    }
    c.restore();
  }
  function desertGroundDeco(c, w, h, tr) {
    var s = tr.s;
    c.save();
    c.strokeStyle = 'rgba(170,120,50,.25)'; c.lineWidth = 2.5; c.lineCap = 'round';
    for (var r = 0; r < 5; r++) {
      var y = tr.hy + (22 + r * 24) * s;
      for (var x = (r % 2) * 40 * s; x < w; x += 80 * s) {
        c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 14 * s, y - 4 * s, x + 28 * s, y); c.stroke();
      }
    }
    c.restore();
  }
  /* ── 스테이지 정의 (테마 7종 · 스테이지마다 정확히 8곳) ── */
  var STAGES = [
    {
      name: '숲속 오두막', time: 95, horizon: 400,
      bg: { sky: ['#9fdcff', '#e8f7ff'], hills: ['#9bdc86', '#79c96e'], ground: ['#86d46d', '#52ab4c'] },
      diffs: [
        { id: 0, x: 136, y: 304, r: 34, label: '왼쪽 창문 유리 색' },
        { id: 1, x: 292, y: 329, r: 13, label: '화분 꽃 한 송이 색' },
        { id: 2, x: 257, y: 30, r: 13, label: '굴뚝 연기 한 줄기' },
        { id: 3, x: 232, y: 167, r: 29, label: '지붕 위 새 한 마리' },
        { id: 4, x: 344, y: 362, r: 28, label: '우체통 색' },
        { id: 5, x: 85, y: 503, r: 24, label: '꽃밭 꽃 한 송이 색' },
        { id: 6, x: 205, y: 281, r: 16, label: '처마 등불 색' },
        { id: 7, x: 389, y: 326, r: 14, label: '사과 한 개 없음' }
      ],
      draw: drawForest
    },
    {
      name: '바닷가 등대', time: 92, horizon: 300,
      bg: { sky: ['#7fcdf7', '#e6f8ff'], hills: null, ground: ['#48b6e8', '#2f92c9'], groundDeco: seaGroundDeco },
      diffs: [
        { id: 0, x: 256, y: 95, r: 22, label: '갈매기 한 마리' },
        { id: 1, x: 345, y: 285, r: 26, label: '돛 줄무늬 색' },
        { id: 2, x: 320, y: 215, r: 29, label: '깃발 방향' },
        { id: 3, x: 216, y: 354, r: 32, label: '노란 부표' },
        { id: 4, x: 96, y: 196, r: 37, label: '등대 줄무늬 색' },
        { id: 5, x: 250, y: 519, r: 38, label: '게 한 마리' },
        { id: 6, x: 331, y: 467, r: 15, label: '모래성 깃발 색' },
        { id: 7, x: 86, y: 434, r: 51, label: '파라솔 색' }
      ],
      draw: drawLighthouse
    },
    {
      name: '거리 카페', time: 90, horizon: 400,
      bg: { sky: ['#ffe2bd', '#fff6e6'], hills: null, ground: ['#eadcc4', '#d6c2a2'], skyDeco: citySkyDeco, groundDeco: cityGroundDeco },
      diffs: [
        { id: 0, x: 292, y: 77, r: 19, label: '가랜드 깃발 하나' },
        { id: 1, x: 200, y: 172, r: 21, label: '가운데 창 커튼 색' },
        { id: 2, x: 315, y: 215, r: 13, label: '창가 꽃 한 송이 색' },
        { id: 3, x: 197, y: 256, r: 21, label: '간판 그림' },
        { id: 4, x: 237, y: 297, r: 25, label: '어닝 줄무늬 색' },
        { id: 5, x: 20, y: 243, r: 15, label: '가로등 불빛 색' },
        { id: 6, x: 101, y: 460, r: 19, label: '테이블 위 컵' },
        { id: 7, x: 345, y: 468, r: 52, label: '고양이 색' }
      ],
      draw: drawCafe
    },
    {
      name: '회전목마 놀이공원', time: 88, horizon: 400,
      bg: { sky: ['#7cc7ff', '#e9f6ff'], hills: ['#a7e08f', '#82cf76'], ground: ['#9fde86', '#5fbd5c'] },
      diffs: [
        { id: 0, x: 164, y: 54, r: 17, label: '가랜드 깃발 하나' },
        { id: 1, x: 92, y: 97, r: 18, label: '꼭대기 곤돌라 색' },
        { id: 2, x: 92, y: 186, r: 19.5, label: '관람차 중심 모양' },
        { id: 3, x: 34, y: 343, r: 38, label: '티켓 부스 지붕 색' },
        { id: 4, x: 272, y: 130, r: 28, label: '꼭대기 깃발 방향' },
        { id: 5, x: 294, y: 320, r: 53, label: '목마 한 마리' },
        { id: 6, x: 367, y: 134, r: 27, label: '풍선 색' },
        { id: 7, x: 351, y: 489, r: 25, label: '팝콘 줄무늬 색' }
      ],
      draw: drawCarousel
    },
    {
      name: '우주 정거장', time: 86, horizon: 420,
      bg: { sky: ['#0d1440', '#2a1d5e'], hills: null, ground: ['#8f98b0', '#69728a'], skyDeco: spaceSkyDeco, groundDeco: spaceGroundDeco },
      diffs: [
        { id: 0, x: 230, y: 58, r: 16, label: '별 하나 없음' },
        { id: 1, x: 322, y: 66, r: 37, label: '행성 색' },
        { id: 2, x: 99, y: 207, r: 15, label: 'UFO 불빛' },
        { id: 3, x: 103, y: 340, r: 15, label: '로켓 창문 색' },
        { id: 4, x: 220, y: 227, r: 14, label: '바이저 색' },
        { id: 5, x: 320, y: 127, r: 14, label: '태양판 한 칸 색' },
        { id: 6, x: 224, y: 431, r: 29, label: '깃발 방향' },
        { id: 7, x: 330, y: 427, r: 53, label: '외계인 색' }
      ],
      draw: drawSpace
    },
    {
      name: '겨울 눈사람 마을', time: 84, horizon: 400,
      bg: { sky: ['#b9dcff', '#eef8ff'], hills: ['#e8f3ff', '#cfe4fb'], ground: ['#f7fcff', '#dcecfb'], skyDeco: winterSkyDeco, groundDeco: winterGroundDeco },
      diffs: [
        { id: 0, x: 98, y: 187, r: 11, label: '굴뚝 연기 한 줄기' },
        { id: 1, x: 54, y: 272, r: 60, label: '왼쪽 집 지붕 색' },
        { id: 2, x: 348, y: 290, r: 14, label: '다락 창 불빛 색' },
        { id: 3, x: 198, y: 482, r: 12, label: '단추 하나' },
        { id: 4, x: 199, y: 388, r: 52, label: '목도리 색' },
        { id: 5, x: 279, y: 365, r: 21, label: '팔에 앉은 새' },
        { id: 6, x: 67, y: 512, r: 50, label: '썰매 색' },
        { id: 7, x: 271, y: 509, r: 21, label: '선물 상자 리본 색' }
      ],
      draw: drawWinter
    },
    {
      name: '사막 오아시스', time: 82, horizon: 400,
      bg: { sky: ['#ffd08a', '#fff0cc'], hills: ['#f2c377', '#e6ac5c'], ground: ['#f7d79a', '#e2b064'], groundDeco: desertGroundDeco },
      diffs: [
        { id: 0, x: 150, y: 92, r: 22, label: '새 한 마리' },
        { id: 1, x: 158, y: 311, r: 20, label: '피라미드 꼭대기 돌 색' },
        { id: 2, x: 73, y: 373, r: 32, label: '천막 줄무늬 색' },
        { id: 3, x: 348, y: 378, r: 16, label: '푸른 물동이' },
        { id: 4, x: 150, y: 478, r: 16, label: '연꽃 한 송이' },
        { id: 5, x: 232, y: 496, r: 19, label: '오리 한 마리' },
        { id: 6, x: 38, y: 458, r: 19, label: '선인장 꽃 색' },
        { id: 7, x: 335, y: 444, r: 21, label: '낙타 혹 하나' }
      ],
      draw: drawDesert
    }
  ];
  /* ── 장면/전체 렌더 (게임·자동 검증 공용) ─────────────── */
  function paintScene(c, st, variant, scale) {
    c.save();
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.lineJoin = 'round'; c.lineCap = 'round';
    st.draw(c, variant);
    c.restore();
  }
  function paintFull(c, st, variant, scale) {
    var w = LW * scale, h = LH * scale;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, w, h);
    drawBackdrop(c, w, h, st, { s: scale, ox: 0, oy: 0, hy: st.horizon * scale });
    c.restore();
    paintScene(c, st, variant, scale);
  }

  /* 픽셀 diff 100% 일치 자동 검증용 — 그리기 함수 그대로 사용, 게임 동작과 무관 */
  var SPOT_TEST = {
    LW: LW, LH: LH, diffCount: DIFF_COUNT,
    stageCount: STAGES.length,
    stages: STAGES.map(function (s) {
      return {
        name: s.name, horizon: s.horizon,
        diffs: s.diffs.map(function (d) { return { id: d.id, x: d.x, y: d.y, r: d.r, label: d.label }; })
      };
    }),
    renderPair: function (idx, scale) {
      scale = scale || 2;
      var st = STAGES[idx];
      var a = document.createElement('canvas'), b = document.createElement('canvas');
      a.width = b.width = Math.round(LW * scale); a.height = b.height = Math.round(LH * scale);
      paintFull(a.getContext('2d'), st, false, scale);
      paintFull(b.getContext('2d'), st, true, scale);
      return {
        a: a, b: b, scale: scale, horizon: st.horizon,
        diffs: st.diffs.map(function (d) { return { id: d.id, x: d.x, y: d.y, r: d.r, label: d.label }; })
      };
    }
  };

  /* ── 게임 등록 ─────────────────────────────────────── */
  var spotDef = {
    id: 'spot',
    title: '틀린그림찾기',
    emoji: '🔍',
    theme: 'spot',
    tags: ['관찰', '두뇌'],
    desc: '좌우(모바일은 위아래)의 2D 그림 두 장을 비교해 다른 곳 ' + DIFF_COUNT + '곳을 찾아내는 관찰 퍼즐!',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    controls: '두 그림에서 다른 곳 ' + DIFF_COUNT + '곳을 클릭/터치 · 힌트 3개',
    mount: function (root) {
      root.innerHTML =
        '<div class="game-shell sp3-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🔍 틀린그림찾기</h1>' +
              '<p class="sub">두 그림에서 서로 다른 곳 ' + DIFF_COUNT + '곳을 찾아라!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">점수</span><span class="val" id="sp-score">0</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="sp-best">0</span></div>' +
              '<div class="pill"><span class="lbl">스테이지</span><span class="val" id="sp-stage">1</span></div>' +
              '<div class="pill"><span class="lbl">찾은 곳</span><span class="val" id="sp-found">0/' + DIFF_COUNT + '</span></div>' +
              '<div class="pill"><span class="lbl">하트</span><span class="val" id="sp-hearts">♥♥♥</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="sp3-root" id="sp3-root">' +
            '<div class="sp3-bar">' +
              '<div class="sp3-timer" role="progressbar" aria-label="남은 시간"><i id="sp3-timefill"></i></div>' +
              '<span class="sp3-time" id="sp3-time">1:10</span>' +
              '<button class="sp3-btn" type="button" id="sp3-hint">💡 힌트 <span id="sp3-hintn">3</span></button>' +
              '<button class="sp3-btn" type="button" id="sp3-again">🔄 다시</button>' +
            '</div>' +
            '<div class="sp3-wrap" id="sp3-wrap">' +
              '<canvas class="sp3-canvas" id="sp3-canvas" role="img" aria-label="틀린그림찾기 두 그림"></canvas>' +
              '<span class="sp3-tag" id="sp3-tag-a">원본</span>' +
              '<span class="sp3-tag" id="sp3-tag-b">다른 곳 찾기</span>' +
              '<div class="sp3-fb" id="sp3-fb" aria-live="polite"></div>' +
              '<div class="result-overlay" id="sp3-overlay" role="dialog" aria-label="게임 결과">' +
                '<h3 id="sp3-ovtitle">STAGE CLEAR!</h3>' +
                '<p id="sp3-ovsub"></p>' +
                '<div class="new-record" id="sp3-newrec" hidden>🏆 새 기록!</div>' +
                '<div class="big" id="sp3-ovscore">0</div>' +
                '<div class="ov-actions"><button class="btn primary" type="button" id="sp3-next">다음 스테이지 ▶</button></div>' +
              '</div>' +
            '</div>' +
            '<p class="sp3-hint">💡 두 그림을 번갈아 보며 다른 곳을 눌러 찾으세요. 틀리면 시간 −4초 · 하트 −1!</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var wrap = $('sp3-wrap'), canvas = $('sp3-canvas');
      var overlay = $('sp3-overlay'), ovTitle = $('sp3-ovtitle'), ovSub = $('sp3-ovsub'), ovScore = $('sp3-ovscore'), ovNewRec = $('sp3-newrec'), nextBtn = $('sp3-next');
      var scoreEl = $('sp-score'), bestEl = $('sp-best'), stageEl = $('sp-stage'), foundEl = $('sp-found'), heartsEl = $('sp-hearts');
      var timeEl = $('sp3-time'), timeFill = $('sp3-timefill'), fbEl = $('sp3-fb');
      var hintBtn = $('sp3-hint'), hintNEl = $('sp3-hintn'), againBtn = $('sp3-again');
      var tagA = $('sp3-tag-a'), tagB = $('sp3-tag-b');

      /* 두 화면을 감싸는 둥근 테두리 2개와 가운데 어두운 구분 띠 요소 */
      ensureGapStyle();
      var frameEls = [];
      for (var fi0 = 0; fi0 < 2; fi0++) {
        var fe0 = document.createElement('div');
        fe0.className = 'sp3-frame'; fe0.setAttribute('aria-hidden', 'true');
        wrap.appendChild(fe0); frameEls.push(fe0);
      }
      var gapBand = document.createElement('div');
      gapBand.className = 'sp3-gapband'; gapBand.setAttribute('aria-hidden', 'true');
      wrap.appendChild(gapBand);

      var ctx = canvas.getContext('2d');
      var dpr = 1;

      var storedBest = Number(Arcade.storage.get(BEST_KEY, 0)) || 0;
      var state = null;
      var destroyed = false, rafId = 0, lastTs = 0;
      var ac = new AbortController();

      var found = {};                            // diffId -> true
      var markers = [{}, {}];                    // side -> { diffId: 발견 시각(state.time) }
      var hint = { id: -1, t: 0 };
      var particles = [];
      var layout = { w: 0, h: 0, desktop: true, gap: 17, pad: 6, halves: [], xf: [] };
      var pointerStart = null;
      var layoutDirty = true;
      var stagedBmp = { idx: -1, a: null, b: null };
      var bgCache = { key: '', bmp: null };   // 두 화면에 같은 배경 비트맵을 그대로 복사(좌우 픽셀 완전 동일)

      /* ── 상태 ─────────────────────────────────── */
      function newState() {
        return {
          status: 'playing', stage: 1, score: 0, best: storedBest,
          foundCount: 0, hearts: 3, timeLeft: 70, timeMax: 70, hints: 3,
          time: 0
        };
      }
      function setFb(msg, cls) {
        fbEl.textContent = msg;
        fbEl.className = 'sp3-fb' + (cls ? ' ' + cls : '');
      }
      function stageIdx() { return (state.stage - 1) % STAGES.length; }
      function stageConf() { return STAGES[stageIdx()]; }

      /* ── 장면 비트맵 (원본 A · 변형 B) ─────────── */
      function makeBmp(stageDef, variant) {
        var cv = document.createElement('canvas');
        cv.width = Math.round(LW * RES); cv.height = Math.round(LH * RES);
        paintScene(cv.getContext('2d'), stageDef, variant, RES);
        return cv;
      }
      function ensureScene(idx) {
        if (stagedBmp.idx === idx) return;
        var st = STAGES[idx];
        stagedBmp.a = makeBmp(st, false);
        stagedBmp.b = makeBmp(st, true);
        stagedBmp.idx = idx;
      }
      function ensureBackdrop(st, idx, w, h) {
        var xf0 = { s: Math.min(w / LW, h / LH), ox: 0, oy: 0 };
        xf0.ox = (w - LW * xf0.s) / 2;
        xf0.oy = h - LH * xf0.s;
        var key = idx + ':' + w + ':' + h + ':' + dpr;
        if (bgCache.key === key && bgCache.bmp) return bgCache.bmp;
        var cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.round(w * dpr)); cv.height = Math.max(1, Math.round(h * dpr));
        var bc = cv.getContext('2d');
        bc.setTransform(dpr, 0, 0, dpr, 0, 0);
        drawBackdrop(bc, w, h, st, { s: xf0.s, ox: xf0.ox, oy: xf0.oy, hy: xf0.oy + st.horizon * xf0.s });
        bgCache = { key: key, bmp: cv };
        return cv;
      }

      /* ── 레이아웃: 좌우(모바일 상하) 14~17px 어두운 구분 띠 + 둥근 테두리 + 세로 꽉 찬 화면 ── */
      var PANE_PAD = 6;
      var PANE_GAP_MIN = 14, PANE_GAP_MAX = 17;
      function layoutNow() {
        var W = Math.max(200, wrap.clientWidth || 480);
        var desktop = window.innerWidth >= 680;
        var vh = window.innerHeight || 800;
        var topOff = 0;
        try { topOff = wrap.getBoundingClientRect().top; } catch (e) { topOff = 0; }
        if (!topOff || topOff < 0) topOff = desktop ? 250 : 226;
        var availH = Math.max(240, vh - topOff - 16);
        var P = PANE_PAD;
        var GAP = Math.round(clamp(W * 0.017, PANE_GAP_MIN, PANE_GAP_MAX));
        var H;
        if (desktop) {
          var hwD0 = (W - P * 2 - GAP) / 2;
          H = Math.round(clamp(Math.min(availH, hwD0 * 1.55), 320, 1100));
        } else {
          H = Math.round(clamp(Math.min(availH, W * 1.9), 340, 1100));
        }
        layout.w = W; layout.h = H; layout.desktop = desktop; layout.gap = GAP; layout.pad = P;
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        var cw = Math.max(1, Math.round(W * dpr)), ch = Math.max(1, Math.round(H * dpr));
        if (canvas.width !== cw) canvas.width = cw;
        if (canvas.height !== ch) canvas.height = ch;
        canvas.style.width = '100%';
        canvas.style.height = H + 'px';
        if (desktop) {
          var hwD = Math.floor((W - P * 2 - GAP) / 2);   // 정수 픽셀 정렬(두 화면 동일 위상 → 원본/변형 밖 픽셀 완전 일치)
          layout.halves = [
            { x: P, y: P, w: hwD, h: H - P * 2 },
            { x: P + hwD + GAP, y: P, w: hwD, h: H - P * 2 }
          ];
          tagA.style.left = (P + 8) + 'px'; tagA.style.top = (P + 6) + 'px';
          tagB.style.left = (P + hwD + GAP + 8) + 'px'; tagB.style.top = (P + 6) + 'px';
          gapBand.className = 'sp3-gapband';
          gapBand.style.left = (P + hwD) + 'px'; gapBand.style.top = P + 'px';
          gapBand.style.width = GAP + 'px'; gapBand.style.height = (H - P * 2) + 'px';
        } else {
          var hh = Math.floor((H - P * 2 - GAP) / 2);
          layout.halves = [
            { x: P, y: P, w: W - P * 2, h: hh },
            { x: P, y: P + hh + GAP, w: W - P * 2, h: hh }
          ];
          tagA.style.left = (P + 8) + 'px'; tagA.style.top = (P + 6) + 'px';
          tagB.style.left = (P + 8) + 'px'; tagB.style.top = (P + hh + GAP + 6) + 'px';
          gapBand.className = 'sp3-gapband horiz';
          gapBand.style.left = P + 'px'; gapBand.style.top = (P + hh) + 'px';
          gapBand.style.width = (W - P * 2) + 'px'; gapBand.style.height = GAP + 'px';
        }
        layout.xf = [];
        for (var ti = 0; ti < 2; ti++) {
          var hf = layout.halves[ti], fe = frameEls[ti];
          fe.style.left = hf.x + 'px'; fe.style.top = hf.y + 'px';
          fe.style.width = hf.w + 'px'; fe.style.height = hf.h + 'px';
          var sc = Math.min(hf.w / LW, hf.h / LH);
          layout.xf.push({ s: sc, ox: (hf.w - LW * sc) / 2, oy: hf.h - LH * sc });
        }
      }
      function layoutNowIfNeeded() { if (layoutDirty) { layoutNow(); layoutDirty = false; } }

      /* ── 그리기 ───────────────────────────────── */
      function spawnBurst(d, side) {
        var xf = layout.xf[side];
        if (!xf) return;
        var cx = xf.ox + d.x * xf.s, cy = xf.oy + d.y * xf.s;
        for (var i = 0; i < 14; i++) {
          var a = (i / 14) * TAU + 0.4;
          var sp0 = 90 + (i % 3) * 55;
          particles.push({
            side: side,
            x: cx, y: cy,
            vx: Math.cos(a) * sp0, vy: Math.sin(a) * sp0 - 60,
            life: 0.62, max: 0.62,
            size: 2.6 + (i % 2) * 1.4,
            col: ['#22c55e', '#ffd23f', '#ffffff'][i % 3]   // 좌우 화면 같은 색→픽셀 동일
          });
        }
      }
      function drawParticles(c2d, side) {
        for (var i = 0; i < particles.length; i++) {
          var p = particles[i];
          if (p.side !== side) continue;
          var a = Math.max(0, p.life / p.max);
          c2d.globalAlpha = a;
          c2d.fillStyle = p.col;
          c2d.beginPath(); c2d.arc(p.x, p.y, p.size * (0.5 + 0.5 * a), 0, TAU); c2d.fill();
        }
        c2d.globalAlpha = 1;
      }
      function drawHalf(c2d, half, xf, side, st, now) {
        c2d.save();
        c2d.translate(half.x, half.y);
        c2d.beginPath(); c2d.rect(0, 0, half.w, half.h); c2d.clip();
        // 배경은 한 번 그린 비트맵을 두 화면에 그대로 복사 → 구분 띠·정답 8곳 밖 픽셀은 원본·변형이 100% 동일
        c2d.drawImage(ensureBackdrop(st, stageIdx(), half.w, half.h), 0, 0, half.w, half.h);
        var bmp = side === 0 ? stagedBmp.a : stagedBmp.b;
        c2d.imageSmoothingEnabled = true;
        if ('imageSmoothingQuality' in c2d) c2d.imageSmoothingQuality = 'high';
        c2d.drawImage(bmp, xf.ox, xf.oy, LW * xf.s, LH * xf.s);

        for (var i = 0; i < st.diffs.length; i++) {
          var d = st.diffs[i];
          var dx = xf.ox + d.x * xf.s, dy = xf.oy + d.y * xf.s, dr = d.r * xf.s;
          var markT = markers[side][d.id];
          if (markT != null) {
            var k = clamp((now - markT) / 0.32, 0, 1);
            var sc = 0.45 + 0.55 * (1 - Math.pow(1 - k, 3)) + 0.10 * Math.sin(k * Math.PI);
            var rr0 = (dr + 4) * sc;
            c2d.beginPath(); c2d.arc(dx, dy, rr0, 0, TAU);
            c2d.fillStyle = 'rgba(34,197,94,.16)'; c2d.fill();
            c2d.strokeStyle = '#ffffff'; c2d.lineWidth = 7; c2d.stroke();
            c2d.strokeStyle = '#22c55e'; c2d.lineWidth = 4; c2d.stroke();
          }
          if (hint.id === d.id) {
            var pulse = 0.86 + 0.14 * Math.sin(hint.t * 10);
            var hr = (dr + 4) * pulse;
            var ha = hint.t > 2.4 ? Math.max(0, 1 - (hint.t - 2.4) / 0.5) : 1;
            c2d.save();
            c2d.globalAlpha = ha;
            c2d.beginPath(); c2d.arc(dx, dy, hr, 0, TAU);
            c2d.fillStyle = 'rgba(255,200,61,.18)'; c2d.fill();
            c2d.strokeStyle = '#fff3b0'; c2d.lineWidth = 8; c2d.stroke();
            c2d.strokeStyle = '#ffc83d'; c2d.lineWidth = 4.5; c2d.stroke();
            c2d.restore();
          }
        }
        drawParticles(c2d, side);
        c2d.restore();
      }
      function renderFrame() {
        layoutNowIfNeeded();
        var st = stageConf();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = '#080c24';
        ctx.fillRect(0, 0, layout.w, layout.h);
        for (var i = 0; i < 2; i++) {
          drawHalf(ctx, layout.halves[i], layout.xf[i], i, st, state.time);
        }
      }

      /* ── 게임 흐름 ─────────────────────────────── */
      function startStage(n) {
        state.stage = n;
        state.foundCount = 0;
        found = {};
        markers = [{}, {}];
        particles = [];
        hint = { id: -1, t: 0 };
        state.hints = 3;
        state.timeLeft = state.timeMax = STAGES[(n - 1) % STAGES.length].time;
        state.status = 'playing';
        overlay.classList.remove('show');
        ensureScene(stageIdx());
        updateHud();
        setFb('두 그림에서 다른 곳 ' + DIFF_COUNT + '곳을 찾아보세요!', 'info');
      }
      function restartGame() {
        var best = state ? Math.max(state.best, storedBest) : storedBest;
        state = newState();
        state.best = best;
        startStage(1);
      }
      function gameOver(reason) {
        SND.play('gameover');
        state.status = 'over';
        var isNew = state.score > state.best;
        if (isNew) { state.best = state.score; storedBest = state.score; Arcade.storage.set(BEST_KEY, storedBest); }
        ovTitle.textContent = 'GAME OVER';
        ovSub.textContent = reason || ('스테이지 ' + state.stage + '에서 시간이 다 됐어요');
        ovScore.textContent = Arcade.fmtNumber(state.score) + '점';
        ovNewRec.hidden = !isNew;
        nextBtn.textContent = '다시 도전 ▶';
        nextBtn.setAttribute('data-act', 'retry');
        overlay.classList.add('show');
        updateHud();
      }
      function stageClear() {
        SND.play('clear');
        state.status = 'clear';
        var bonus = 500 * state.stage + Math.round(state.timeLeft) * 10;
        state.score += bonus;
        var isNew = state.score > state.best;
        if (isNew) { state.best = state.score; storedBest = state.score; Arcade.storage.set(BEST_KEY, storedBest); }
        ovTitle.textContent = 'STAGE CLEAR!';
        ovSub.textContent = '스테이지 ' + state.stage + ' · 보너스 +' + Arcade.fmtNumber(bonus) + '점';
        ovScore.textContent = Arcade.fmtNumber(state.score) + '점';
        ovNewRec.hidden = !isNew;
        nextBtn.textContent = '다음 스테이지 ▶';
        nextBtn.setAttribute('data-act', 'next');
        overlay.classList.add('show');
        updateHud();
      }
      function markFound(d) {
        if (found[d.id]) return;
        SND.play('correct');
        found[d.id] = true;
        state.foundCount++;
        state.score += 200;
        markers[0][d.id] = state.time;
        markers[1][d.id] = state.time;
        spawnBurst(d, 0); spawnBurst(d, 1);
        if (hint.id === d.id) hint.id = -1;
        setFb('정답! 다른 곳 ' + state.foundCount + '/' + DIFF_COUNT + ' · +200점', 'ok');
        updateHud();
        if (state.foundCount >= DIFF_COUNT) stageClear();
      }
      function wrongClick() {
        if (state.status !== 'playing') return;
        SND.play('wrong');
        state.timeLeft = Math.max(0, state.timeLeft - 4);
        state.hearts--;
        wrap.classList.remove('shake'); void wrap.offsetWidth; wrap.classList.add('shake');
        setFb('아니에요! 시간 −4초 · 하트 −1 (남은 하트 ' + Math.max(0, state.hearts) + '개)', 'bad');
        updateHud();
        if (state.hearts <= 0) { gameOver('하트를 모두 잃었어요!'); return; }
        if (state.timeLeft <= 0) gameOver('시간 초과!');
      }
      function useHint() {
        if (state.status !== 'playing') return;
        if (state.hints <= 0) { setFb('힌트를 모두 썼어요.', 'bad'); SND.play('wrong'); return; }
        SND.play('pickup');
        var diffs = stageConf().diffs;
        var pick = null;
        for (var i = 0; i < diffs.length; i++) { if (!found[diffs[i].id]) { pick = diffs[i]; break; } }
        if (!pick) return;
        state.hints--;
        state.timeLeft = Math.max(0, state.timeLeft - 6);
        hint.id = pick.id; hint.t = 0;
        setFb('힌트! 노란 원이 반짝이는 곳을 보세요. 시간 −6초', 'info');
        updateHud();
      }

      /* ── 클릭 판정 (2D · 클릭 오차 허용) ─────────── */
      function diffAtLocal(halfIdx, lx, ly) {
        var xf = layout.xf[halfIdx], st = stageConf();
        var bestUn = -1, bestUnD = Infinity, foundHit = false;
        for (var i = 0; i < st.diffs.length; i++) {
          var d = st.diffs[i];
          var ddx = lx - (xf.ox + d.x * xf.s), ddy = ly - (xf.oy + d.y * xf.s);
          var dist = Math.hypot(ddx, ddy);
          var th = d.r * xf.s + 10;   // 클릭 오차 10px 허용
          if (dist > th) continue;
          if (found[d.id]) foundHit = true;
          else if (dist < bestUnD) { bestUnD = dist; bestUn = i; }
        }
        return { unfound: bestUn, foundHit: foundHit };
      }
      function handlePointerClick(clientX, clientY) {
        if (state.status !== 'playing') return;
        var rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        var px = (clientX - rect.left) * (layout.w / rect.width);
        var py = (clientY - rect.top) * (layout.h / rect.height);
        // 두 화면 사이 구분 띠·여백은 화면 밖으로 보고 클릭 무시 — 각 화면 사각형 안일 때만 판정
        var halfIdx = -1;
        for (var hi = 0; hi < 2; hi++) {
          var hf = layout.halves[hi];
          if (px >= hf.x && px <= hf.x + hf.w && py >= hf.y && py <= hf.y + hf.h) { halfIdx = hi; break; }
        }
        if (halfIdx < 0) return;
        var hf2 = layout.halves[halfIdx];
        var hit = diffAtLocal(halfIdx, px - hf2.x, py - hf2.y);
        if (hit.unfound >= 0) markFound(stageConf().diffs[hit.unfound]);
        else if (hit.foundHit) setFb('이미 찾은 곳이에요!', 'info');
        else wrongClick();
      }

      /* ── 입력 ─────────────────────────────────── */
      canvas.addEventListener('pointerdown', function (e) {
        if (e.button !== undefined && e.pointerType === 'mouse' && e.button !== 0) return;
        pointerStart = { x: e.clientX, y: e.clientY };
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      });
      canvas.addEventListener('pointerup', function (e) {
        if (!pointerStart) return;
        var dx = e.clientX - pointerStart.x, dy = e.clientY - pointerStart.y;
        pointerStart = null;
        if (Math.hypot(dx, dy) <= 8) handlePointerClick(e.clientX, e.clientY);
      });
      canvas.addEventListener('pointercancel', function () { pointerStart = null; });
      canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

      hintBtn.addEventListener('click', function () { useHint(); hintBtn.blur(); });
      againBtn.addEventListener('click', function () { restartGame(); againBtn.blur(); });
      nextBtn.addEventListener('click', function () {
        var act = nextBtn.getAttribute('data-act');
        if (act === 'retry') restartGame();
        else startStage(state.stage + 1);
        nextBtn.blur();
      });
      window.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && state.status === 'clear') { startStage(state.stage + 1); }
      }, { signal: ac.signal });
      if (Arcade.setEscGuard) Arcade.setEscGuard(function () { return !!(state && state.status === 'clear'); });

      var ro = new ResizeObserver(function () { layoutDirty = true; });
      ro.observe(wrap);
      window.addEventListener('resize', function () { layoutDirty = true; }, { signal: ac.signal });

      /* ── HUD ──────────────────────────────────── */
      function fmtTime(sec) {
        var s = Math.max(0, Math.ceil(sec));
        return Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60);
      }
      function updateHud() {
        scoreEl.textContent = Arcade.fmtNumber(state.score);
        bestEl.textContent = Arcade.fmtNumber(Math.max(storedBest, state.score));
        stageEl.textContent = String(state.stage);
        foundEl.textContent = state.foundCount + '/' + DIFF_COUNT;
        heartsEl.textContent = '♥'.repeat(Math.max(0, state.hearts)) + '♡'.repeat(Math.max(0, 3 - state.hearts));
        timeEl.textContent = fmtTime(state.timeLeft);
        timeFill.style.width = Math.max(0, Math.min(100, (state.timeLeft / state.timeMax) * 100)) + '%';
        timeFill.classList.toggle('warn', state.timeLeft <= state.timeMax * 0.35 && state.timeLeft > state.timeMax * 0.15);
        timeFill.classList.toggle('danger', state.timeLeft <= state.timeMax * 0.15);
        hintNEl.textContent = String(state.hints);
        hintBtn.disabled = state.hints <= 0 || state.status !== 'playing';
      }

      /* ── 프레임 ───────────────────────────────── */
      function frame(ts) {
        if (destroyed) return;
        var dt = Math.min(0.05, (ts - lastTs) / 1000 || 0);
        lastTs = ts;
        state.time += dt;

        if (state.status === 'playing') {
          state.timeLeft -= dt;
          if (state.timeLeft <= 0) { state.timeLeft = 0; gameOver('시간 초과!'); }
        }
        if (hint.id >= 0) {
          hint.t += dt;
          if (hint.t > 2.9) hint.id = -1;
        }
        for (var pi = particles.length - 1; pi >= 0; pi--) {
          var p = particles[pi];
          p.life -= dt;
          if (p.life <= 0) { particles.splice(pi, 1); continue; }
          p.vy += 420 * dt;
          p.x += p.vx * dt; p.y += p.vy * dt;
        }
        updateHud();
        renderFrame();
        rafId = window.requestAnimationFrame(frame);
      }

      state = newState();
      layoutNow(); layoutDirty = false;
      startStage(1);
      rafId = window.requestAnimationFrame(function (ts) { lastTs = ts; frame(ts); });

      return {
        destroy: function () {
          destroyed = true;
          if (Arcade.setEscGuard) Arcade.setEscGuard(null);
          if (rafId) window.cancelAnimationFrame(rafId);
          try { ro.disconnect(); } catch (e) {}
          try { ac.abort(); } catch (e) {}
        }
      };
    }
  };
  spotDef._spotTest = SPOT_TEST;
  Arcade.register(spotDef);
})();
