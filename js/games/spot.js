/* 동구 아케이드 — 게임 14: 틀린그림찾기
   2D Canvas 일러스트 — 눈에 딱 들어오는 정면 2D 그림 두 장을 비교해 다른 곳 6곳을 찾는 관찰 퍼즐
   · 스테이지마다 완전히 다른 테마 7종 (숲속 오두막 · 바닷가 등대 · 거리 카페 · 회전목마 · 우주 정거장 · 겨울 눈마을 · 사막 오아시스)
   · 모든 차이는 variant 플래그로만 그려지고, 등록된 6개 정답 원 밖의 픽셀은 원본·변형이 100% 동일
   · 픽셀 diff 자동 검증용 _spotTest API 포함 (게임 동작에는 영향 없음) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };
  var BEST_KEY = 'best_spot';
  var TAU = Math.PI * 2;
  var DIFF_COUNT = 6;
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

  /* ── 스테이지 1: 숲속 오두막 ─────────────────────── */
  function drawForest(c, v) {
    drawSun(c, 62, 72, 24);
    cloud(c, 300, 72, 0.95, '#ffffff');
    cloud(c, 152, 46, 0.62, '#f4fbff');
    bird(c, 120, 118, 1.0, '#3b4a66');
    if (!v) bird(c, 330, 140, 1.15, '#3b4a66');   // 차이: 새 한 마리 없음
    bird(c, 352, 96, 0.85, '#3b4a66');

    // 소나무 · 둥근 나무
    pine(c, 45, 412, 1.15, '#3f9e63');
    pine(c, 375, 420, 0.85, '#36945c');
    E(c, 350, 404, 19, 12, '#4fae64', INK, 2.5);
    E(c, 108, 404, 20, 11, '#4fae64', INK, 2.5);

    // 굴뚝 & 연기
    R(c, 245, 158, 28, 68, 3, '#9b7a63');
    R(c, 239, 150, 40, 13, 3, '#7d5f4c');
    C(c, 255, 134, 13, '#eef2f8', '#b8c6da', 2);
    C(c, 271, 111, 11, '#eef2f8', '#b8c6da', 2);
    if (!v) C(c, 258, 89, 10, '#eef2f8', '#b8c6da', 2);   // 차이: 맨 위 연기 한 줄기 없음

    // 오두막
    R(c, 95, 250, 190, 150, 8, '#f6e6c8');
    P(c, [78, 258, 190, 168, 302, 258], '#c4573c');
    R(c, 72, 252, 236, 14, 5, '#a8452f');

    // 왼쪽 창문 (차이: 유리 색)
    R(c, 114, 278, 52, 48, 6, '#8a5a36');
    R(c, 119, 283, 42, 38, 3, v ? '#ff8fc7' : '#ffe27a');
    L(c, 140, 283, 140, 321, '#8a5a36', 3);
    L(c, 119, 302, 161, 302, '#8a5a36', 3);
    // 창가 화분 (고정)
    R(c, 112, 328, 56, 11, 4, '#8a5a36');
    C(c, 126, 328, 5.5, '#ff5c8a', INK, 1.8);
    C(c, 140, 326, 5.5, '#ffd166', INK, 1.8);
    C(c, 154, 328, 5.5, '#ff8fb3', INK, 1.8);

    // 오른쪽 창문 (고정)
    R(c, 236, 282, 50, 46, 6, '#8a5a36');
    R(c, 241, 287, 40, 36, 3, '#ffe27a');
    L(c, 261, 287, 261, 323, '#8a5a36', 3);
    L(c, 241, 305, 281, 305, '#8a5a36', 3);

    // 문 (차이: 문 색)
    R(c, 173, 322, 42, 78, 5, v ? '#3f74c9' : '#8a5a36');
    C(c, 207, 362, 3.5, '#ffd54a', '#8a6a1f', 1.5);
    R(c, 166, 398, 56, 8, 3, '#b7a58a');

    // 디딤돌 길
    E(c, 194, 436, 18, 7, '#e7d3a8', '#c9b184', 2);
    E(c, 178, 466, 16, 6, '#e7d3a8', '#c9b184', 2);
    E(c, 202, 496, 17, 6.5, '#e7d3a8', '#c9b184', 2);
    E(c, 182, 522, 15, 6, '#e7d3a8', '#c9b184', 2);

    // 꽃밭 (차이: 꽃 한 송이 색)
    flower(c, 48, 474, 1.0, '#ff8fb3');
    flower(c, 138, 490, 0.9, '#ffd166');
    flower(c, 95, 468, 1.35, v ? '#9b6be8' : '#ff5c8a');
    flower(c, 250, 472, 0.95, '#ffd166');
    flower(c, 275, 492, 0.85, '#ffffff');

    // 우체통 (차이: 색)
    L(c, 322, 396, 322, 432, '#7d5f4c', 6);
    R(c, 302, 364, 40, 32, 6, v ? '#2fb8a8' : '#e8365d');

    // 풀숲 디테일
    L(c, 30, 430, 34, 420, '#2f8a4a', 3);
    L(c, 34, 430, 38, 420, '#2f8a4a', 3);
    L(c, 356, 448, 360, 438, '#2f8a4a', 3);
    L(c, 360, 448, 364, 438, '#2f8a4a', 3);
  }

  /* ── 스테이지 2: 바닷가 등대와 요트 ─────────────────── */
  function drawLighthouse(c, v) {
    drawSun(c, 330, 66, 26);
    cloud(c, 88, 82, 1.05, '#ffffff');
    cloud(c, 238, 52, 0.66, '#f4fbff');
    if (!v) bird(c, 235, 105, 1.15, '#5b728e');   // 차이: 갈매기 한 마리 없음
    bird(c, 150, 150, 0.95, '#5b728e');
    bird(c, 318, 140, 0.80, '#5b728e');

    // 등대 기단 바위
    E(c, 85, 404, 54, 15, '#9aa5b1', INK, 2.5);
    E(c, 50, 410, 22, 9, '#8d99ae', INK, 2.5);
    E(c, 120, 408, 20, 8, '#a3b0bd', INK, 2.5);

    // 등대 몸통
    function lhX(y) { var t = (398 - y) / 233; return [54 + 16 * t, 116 - 6 * t]; }
    P(c, [54, 398, 116, 398, 110, 165, 70, 165], '#f7f7f2', null);
    var ub0 = lhX(215), ub1 = lhX(250);
    P(c, [ub0[0], 215, ub0[1], 215, ub1[1], 250, ub1[0], 250], '#e8505b', null);
    var lb0 = lhX(300), lb1 = lhX(340);
    P(c, [lb0[0], 300, lb0[1], 300, lb1[1], 340, lb1[0], 340], v ? '#3f7fd0' : '#e8505b', null);   // 차이: 아래 줄무늬 색
    P(c, [54, 398, 116, 398, 110, 165, 70, 165], null, INK, 2.5);
    C(c, 85, 272, 7, '#bfeaff', INK, 2);
    R(c, 78, 360, 14, 38, 6, '#7a5230', INK, 2);

    // 전망대 · 등대 불빛 · 지붕
    P(c, [100, 128, 190, 96, 190, 168, 100, 146], 'rgba(255,238,150,0.45)', null);
    R(c, 64, 156, 42, 10, 3, '#37474f');
    R(c, 70, 120, 30, 36, 4, '#d9f4ff');
    L(c, 80, 120, 80, 156, '#37474f', 2);
    L(c, 90, 120, 90, 156, '#37474f', 2);
    P(c, [85, 92, 60, 122, 110, 122], '#2f6f8f');
    C(c, 85, 88, 5, '#ffd54a', INK, 2);

    // 관리인 집
    R(c, 130, 352, 56, 48, 4, '#fff1db');
    P(c, [122, 356, 158, 322, 194, 356], '#3f7fae');
    R(c, 138, 372, 16, 28, 3, '#7a5230', INK, 2);
    R(c, 160, 366, 16, 16, 3, '#ffe27a', INK, 2);

    // 부표 (고정)
    L(c, 175, 320, 175, 306, '#37474f', 3);
    P(c, [175, 320, 166, 348, 184, 348], '#e8505b');
    E(c, 175, 350, 12, 6, '#e8505b');
    // 노란 부표 (차이: 한 개 없음)
    if (!v) {
      L(c, 220, 300, 220, 288, '#37474f', 3);
      P(c, [220, 300, 210, 334, 230, 334], '#ffb020');
      E(c, 220, 336, 14, 6.5, '#ffb020');
      C(c, 220, 286, 4, '#ffe27a', INK, 1.5);
    }

    // 요트
    L(c, 290, 352, 290, 198, '#7a5230', 5);
    P(c, [232, 352, 350, 352, 332, 386, 250, 386], '#b5563c');
    L(c, 240, 362, 342, 362, '#fff1db', 4);
    P(c, [294, 222, 294, 344, 368, 344], '#fffaf0');
    P(c, [295.5, 298, 337.6, 298, 348.5, 316, 295.5, 316], v ? '#3fbf7a' : '#f08a3d', null);   // 차이: 돛 줄무늬 색
    P(c, [294, 222, 294, 344, 368, 344], null, INK, 2.5);
    // 깃발 (차이: 방향)
    if (v) P(c, [290, 202, 264, 211, 290, 220], '#e8365d');
    else P(c, [290, 202, 316, 211, 290, 220], '#e8365d');

    // 모래사장 소품 (고정)
    P(c, [330, 486, 336, 496, 347, 497, 339, 504, 342, 515, 330, 508, 318, 515, 321, 504, 313, 497, 324, 496], '#ff7f9e', INK, 2);
    R(c, 352, 470, 34, 20, 4, '#e8c98c');
    P(c, [352, 470, 352, 458, 362, 466], '#e8c98c');
    P(c, [369, 470, 369, 456, 380, 466], '#e8c98c');
    L(c, 369, 456, 369, 446, '#8a5a36', 2.5);
    P(c, [369, 446, 381, 450, 369, 455], '#e8365d');
    E(c, 28, 516, 9, 6, '#fff1db', INK, 2);

    // 파라솔 (차이: 캐노피 색)
    L(c, 95, 446, 95, 512, '#8a5a36', 5);
    var umbCol = v ? '#3f9be8' : '#ff6b6b';
    c.save();
    c.beginPath(); c.ellipse(95, 446, 44, 24, 0, Math.PI, TAU); c.closePath();
    c.fillStyle = '#ffffff'; c.fill(); c.clip();
    for (var ui = 0; ui < 5; ui += 2) c.fillRect(95 - 44 + ui * 17.6, 418, 17.6, 32);
    c.restore();
    c.save();
    c.beginPath(); c.ellipse(95, 446, 44, 24, 0, Math.PI, TAU); c.closePath();
    c.save(); c.clip();
    c.fillStyle = umbCol;
    for (var uj = 0; uj < 5; uj += 2) c.fillRect(95 - 44 + uj * 17.6, 418, 17.6, 32);
    c.restore();
    c.strokeStyle = INK; c.lineWidth = 2.5; c.stroke();
    c.restore();
    C(c, 95, 420, 4, '#ffd54a', '#e8a020', 2);
  }

  /* ── 스테이지 3: 거리 카페 ─────────────────────────── */
  function drawCafe(c, v) {
    // 카페 건물
    R(c, 70, 180, 260, 220, 6, '#fbe7cf');
    R(c, 60, 162, 280, 26, 8, '#c96b5b');

    // 가랜드 깃발 (처마 띠 앞으로 늘어뜨림 · 차이: 오른쪽 끝 깃발 하나 없음)
    c.save();
    c.beginPath(); c.moveTo(18, 128); c.quadraticCurveTo(200, 200, 382, 132);
    c.strokeStyle = '#8a5a36'; c.lineWidth = 2.5; c.stroke();
    c.restore();
    var flagT = [0.12, 0.27, 0.42, 0.58, 0.73, 0.88];
    var flagCols = ['#ff8fb3', '#ffd23f', '#3fbfc9', '#b06be8', '#ff8fb3', '#ffd170'];
    for (var fi = 0; fi < flagT.length; fi++) {
      var ft = flagT[fi];
      var fx0 = (1 - ft) * (1 - ft) * 18 + 2 * (1 - ft) * ft * 200 + ft * ft * 382;
      var fy0 = (1 - ft) * (1 - ft) * 128 + 2 * (1 - ft) * ft * 200 + ft * ft * 132;
      if (fi === 5 && v) continue;   // 차이: 오른쪽 끝 깃발 하나 없음
      P(c, [fx0 - 11, fy0, fx0 + 11, fy0, fx0, fy0 + 24], flagCols[fi], INK, 2);
    }

    // 간판 (차이: 그림 모양)
    L(c, 194, 188, 194, 192, '#8a5a36', 3);
    L(c, 216, 188, 216, 192, '#8a5a36', 3);
    R(c, 178, 192, 54, 38, 8, '#fff7e8');
    if (!v) {
      // 커피잔
      R(c, 196, 204, 16, 13, 3, '#8a5a36', INK, 2);
      c.beginPath(); c.arc(214, 210, 5, -Math.PI / 2, Math.PI / 2); c.strokeStyle = INK; c.lineWidth = 2.5; c.stroke();
      L(c, 200, 200, 200, 196, '#8a5a36', 2); L(c, 205, 200, 205, 195, '#8a5a36', 2);
    } else {
      star(c, 205, 211, 5, 13, 5.5, -Math.PI / 2, '#ffd23f', INK, 2);
    }

    // 차양 (차이: 가운데 줄무늬 색)
    var awnCol = v ? '#3f8fe8' : '#ff6b6b';
    for (var ai = 0; ai < 5; ai++) {
      var ax = 120 + ai * 34;
      var acol = ai === 2 ? awnCol : (ai % 2 === 0 ? '#ff6b6b' : '#fff6ef');
      R(c, ax, 244, 34, 38, 0, acol, null);
      c.beginPath(); c.arc(ax + 17, 282, 17, 0, Math.PI); c.closePath();
      c.fillStyle = acol; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.2; c.stroke();
    }
    R(c, 120, 244, 170, 38, 3, null, INK, 2.5);

    // 왼쪽 진열 창
    R(c, 86, 308, 60, 62, 6, '#8a5a36');
    R(c, 91, 313, 50, 52, 3, '#cdeeff');
    R(c, 101, 340, 30, 16, 3, '#ffd6e8');
    L(c, 101, 340, 131, 340, '#ff8fb3', 5);
    C(c, 116, 332, 4, '#e8365d', INK, 1.5);
    // 창가 화분 (고정)
    R(c, 84, 372, 64, 12, 4, '#8a5a36');
    C(c, 100, 372, 6, '#ff8fb3', INK, 2); C(c, 116, 370, 6, '#ffd166', INK, 2); C(c, 132, 372, 6, '#ffffff', INK, 2);

    // 오른쪽 창
    R(c, 264, 308, 60, 62, 6, '#8a5a36');
    R(c, 269, 313, 50, 52, 3, '#cdeeff');
    R(c, 279, 344, 14, 12, 3, '#ffffff', INK, 2);
    R(c, 297, 344, 14, 12, 3, '#ffffff', INK, 2);

    // 문 (차이: 문 색)
    R(c, 184, 324, 42, 76, 5, v ? '#3f9e6a' : '#8a5a36');
    C(c, 216, 364, 3.5, '#ffd54a', '#8a6a1f', 1.5);
    R(c, 178, 398, 54, 8, 3, '#b9a98c');

    // 가로등 (차이: 불빛 색)
    L(c, 34, 404, 34, 262, '#37474f', 6);
    R(c, 18, 402, 32, 10, 4, '#37474f');
    R(c, 21, 218, 26, 10, 4, '#37474f');
    R(c, 23, 226, 22, 32, 7, '#37474f');
    R(c, 27, 230, 14, 24, 5, v ? '#8fe8ff' : '#ffe27a', INK, 2);

    // 고양이 (차이: 색)
    var catCol = v ? '#9aa5b1' : '#f2a04a';
    c.save();
    c.beginPath(); c.moveTo(351, 468); c.quadraticCurveTo(373, 460, 363, 436);
    c.strokeStyle = catCol; c.lineWidth = 8; c.lineCap = 'round'; c.stroke();
    c.restore();
    E(c, 336, 458, 19, 22, catCol);
    E(c, 324, 478, 8, 5, catCol, INK, 2.2);
    E(c, 348, 478, 8, 5, catCol, INK, 2.2);
    C(c, 336, 426, 14, catCol);
    P(c, [324, 418, 328, 404, 337, 414], catCol);
    P(c, [348, 418, 344, 404, 335, 414], catCol);
    C(c, 330, 424, 2.2, INK, null);
    C(c, 342, 424, 2.2, INK, null);
    P(c, [333, 430, 339, 430, 336, 434], '#ff8fa3', null);
    L(c, 320, 428, 306, 424, '#ffffff', 1.6);
    L(c, 320, 432, 306, 432, '#ffffff', 1.6);
    L(c, 352, 428, 366, 424, '#ffffff', 1.6);
    L(c, 352, 432, 366, 432, '#ffffff', 1.6);
  }

  /* ── 스테이지 4: 회전목마 놀이공원 ─────────────────── */
  function gondo(c, x, y, col) {
    L(c, x, y - 20, x, y - 9, '#4f6194', 3);
    R(c, x - 11, y - 9, 22, 18, 5, col, INK, 2.5);
    R(c, x - 6, y - 4, 12, 8, 2, '#ffffff', null);
  }
  function horse(c, x, y, col, saddle) {
    // 꼬리
    c.save();
    c.beginPath(); c.moveTo(x + 20, y - 4); c.quadraticCurveTo(x + 33, y + 2, x + 26, y + 15);
    c.strokeStyle = col; c.lineWidth = 6; c.lineCap = 'round'; c.stroke();
    c.restore();
    // 다리
    R(c, x - 12, y + 8, 6, 17, 3, col, INK, 2);
    R(c, x + 6, y + 8, 6, 17, 3, col, INK, 2);
    // 목
    P(c, [x - 16, y - 4, x - 25, y - 22, x - 15, y - 28, x - 6, y - 12], col, INK, 2.5);
    // 몸통
    E(c, x, y, 22, 13, col, INK, 2.5);
    // 머리
    E(c, x - 30, y - 24, 10, 7, col, INK, 2.5);
    P(c, [x - 34, y - 32, x - 30, y - 26, x - 26, y - 31], col, INK, 2);
    // 갈기
    L(c, x - 22, y - 28, x - 12, y - 10, saddle, 4);
    // 눈
    C(c, x - 32, y - 25, 1.8, INK, null);
    // 안장
    R(c, x - 8, y - 9, 18, 10, 4, saddle, INK, 2);
  }
  function drawCarousel(c, v) {
    cloud(c, 60, 68, 0.9, '#ffffff');
    cloud(c, 300, 58, 0.72, '#f4fbff');

    // 관람차
    var fx = 95, fy = 190, fr = 78;
    L(c, fx, fy, 56, 400, '#5b6c9c', 7);
    L(c, fx, fy, 134, 400, '#5b6c9c', 7);
    L(c, 72, 330, 118, 330, '#5b6c9c', 5);
    c.beginPath(); c.arc(fx, fy, fr, 0, TAU); c.strokeStyle = '#4f6194'; c.lineWidth = 7; c.stroke();
    c.beginPath(); c.arc(fx, fy, 56, 0, TAU); c.strokeStyle = '#8ea0cc'; c.lineWidth = 3; c.stroke();
    for (var si = 0; si < 8; si++) {
      var sa = si / 8 * TAU + 0.39;
      L(c, fx + Math.cos(sa) * 14, fy + Math.sin(sa) * 14, fx + Math.cos(sa) * (fr - 6), fy + Math.sin(sa) * (fr - 6), '#8ea0cc', 3);
    }
    var gCols = ['#ffd23f', '#3fbfc9', '#ff8fb3', '#4f8fe8', '#ff6b6b'];
    for (var gi = 1; gi < 6; gi++) {
      var ga = -Math.PI / 2 + gi * Math.PI / 3;
      gondo(c, fx + Math.cos(ga) * fr, fy + Math.sin(ga) * fr, gCols[gi - 1]);
    }
    gondo(c, fx, fy - fr, v ? '#b06be8' : '#ffd23f');   // 차이: 꼭대기 곤돌라 색
    // 중심 (차이: 모양)
    if (!v) { C(c, fx, fy, 13, '#ffd23f'); C(c, fx, fy, 4.5, '#e8a020', null); }
    else { star(c, fx, fy, 5, 17, 7.5, -Math.PI / 2, '#ffd23f', INK, 2.5); }

    // 회전목마
    R(c, 186, 410, 168, 30, 10, '#f6e2b8');
    L(c, 192, 422, 348, 422, '#e2b96a', 3);
    L(c, 268, 130, 268, 104, '#8a5a36', 4);
    P(c, [268, 102, 292, 111, 268, 120], '#e8365d');
    R(c, 261, 200, 14, 212, 4, '#d9b25a');
    // 지붕 (5조각 · 차이: 가운데 조각 색)
    var roofCols = ['#ff8fb3', '#fff6fa', v ? '#3fbfc9' : '#ffd23f', '#fff6fa', '#ff8fb3'];
    for (var ri = 0; ri < 5; ri++) {
      var rx0 = 176 + ri * 37.6;
      P(c, [270, 130, rx0, 236, rx0 + 37.6, 236], roofCols[ri], INK, 2.5);
      c.beginPath(); c.arc(rx0 + 18.8, 236, 14, 0, Math.PI); c.closePath();
      c.fillStyle = roofCols[ri]; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.5; c.stroke();
    }
    // 기둥 + 목마
    L(c, 225, 236, 225, 410, '#e8c56a', 5);
    L(c, 270, 236, 270, 410, '#e8c56a', 5);
    L(c, 318, 236, 318, 410, '#e8c56a', 5);
    horse(c, 216, 316, '#fff6ea', '#3fbfc9');
    horse(c, 274, 380, '#fff6ea', '#b06be8');
    if (!v) horse(c, 318, 334, '#fff6ea', '#e8365d');   // 차이: 목마 한 마리 없음

    // 풍선 다발 (차이: 가운데 풍선 색)
    var bx = 356, by = 206;
    L(c, 342, 141, bx, by, '#8a5a36', 2);
    L(c, 368, 137, bx, by, '#8a5a36', 2);
    L(c, 356, 169, bx, by, '#8a5a36', 2);
    E(c, 342, 128, 13, 16, '#ff6b6b');
    E(c, 356, 150, 13, 16, '#3fbfc9');
    E(c, 368, 120, 13, 16, v ? '#b06be8' : '#ffd23f');   // 차이: 풍선 색
    P(c, [368, 136, 364, 141, 372, 141], v ? '#b06be8' : '#ffd23f', null);

    // 팝콘 카트 (차이: 줄무늬 색)
    var popCol = v ? '#3f8fe8' : '#e84a5f';
    R(c, 320, 436, 42, 34, 3, '#ffffff');
    c.save();
    rrPath(c, 320, 436, 42, 34, 3); c.clip();
    for (var pi = 0; pi < 3; pi++) { c.fillStyle = popCol; c.fillRect(322 + pi * 14, 436, 8, 34); }
    c.restore();
    rrPath(c, 320, 436, 42, 34, 3); c.strokeStyle = INK; c.lineWidth = 2.5; c.stroke();
    C(c, 330, 434, 7, '#fff3c4', INK, 1.8);
    C(c, 342, 430, 8, '#fff3c4', INK, 1.8);
    C(c, 354, 434, 7, '#fff3c4', INK, 1.8);
    R(c, 314, 470, 54, 42, 6, '#f6e2b8');
    L(c, 318, 486, 364, 486, '#d9b25a', 3);
    C(c, 328, 516, 9, '#37474f', INK, 2);
    C(c, 354, 516, 9, '#37474f', INK, 2);

    // 잔디 디테일
    L(c, 40, 470, 44, 460, '#3f9e63', 3);
    L(c, 44, 470, 48, 460, '#3f9e63', 3);
    L(c, 130, 500, 134, 490, '#3f9e63', 3);
    L(c, 134, 500, 138, 490, '#3f9e63', 3);
  }

  /* ── 스테이지 5: 우주 정거장과 행성 ─────────────────── */
  function drawSpace(c, v) {
    // 작은 달
    C(c, 52, 92, 22, '#b9c6e8');
    C(c, 45, 86, 5, '#9aa9d2', null);
    C(c, 60, 98, 7, '#9aa9d2', null);

    // 반짝별 (차이: 별 하나 없음)
    if (!v) sparkle(c, 230, 62, 13, '#ffe27a', '#c99a1a');   // 차이
    sparkle(c, 128, 44, 8, '#cfe0ff', '#7f95c8');
    sparkle(c, 372, 226, 9, '#ffe27a', '#c99a1a');

    // 고리 행성 (차이: 행성 색)
    c.save(); c.translate(310, 100); c.rotate(-0.32);
    c.beginPath(); c.ellipse(0, 0, 62, 17, 0, 0, TAU); c.strokeStyle = '#ffe27a'; c.lineWidth = 7; c.stroke();
    c.restore();
    C(c, 310, 100, 38, v ? '#8f7bf0' : '#ff9f4a');
    c.save(); c.translate(310, 100); c.rotate(-0.32);
    c.beginPath(); c.ellipse(0, 0, 62, 17, 0, 0, Math.PI); c.strokeStyle = '#ffe27a'; c.lineWidth = 7; c.stroke();
    c.restore();

    // 우주 정거장
    L(c, 96, 138, 150, 138, '#9aa5b1', 6);
    L(c, 194, 138, 246, 138, '#9aa5b1', 6);
    R(c, 58, 122, 46, 32, 4, '#3f7fe8');
    L(c, 80, 122, 80, 154, '#9fc2ff', 2); L(c, 58, 138, 104, 138, '#9fc2ff', 2);
    R(c, 240, 122, 46, 32, 4, '#3f7fe8');
    L(c, 263, 122, 263, 154, '#9fc2ff', 2); L(c, 240, 138, 286, 138, '#9fc2ff', 2);
    R(c, 148, 114, 48, 48, 10, '#e8edf7');
    R(c, 158, 126, 28, 24, 6, '#c8d4ea');
    C(c, 172, 138, 7, '#7df3ff', INK, 2);
    L(c, 172, 114, 172, 98, '#c8d4ea', 4);
    C(c, 172, 95, 5, '#ffd54a', INK, 2);

    // UFO (차이: 불빛 하나 없음)
    E(c, 68, 192, 18, 12, '#9ff0ff');
    E(c, 68, 203, 42, 15, '#b8c4d6');
    var lights = [[38, 208], [56, 212], [80, 212], [98, 208]];
    for (var li = 0; li < lights.length; li++) {
      if (li === 3 && v) continue;   // 차이: 불빛 하나 없음
      C(c, lights[li][0], lights[li][1], 5, '#ffe27a', INK, 1.5);
    }

    // 로켓 (차이: 창문 색)
    P(c, [88, 304, 122, 304, 105, 258], '#e8505b');
    R(c, 88, 300, 34, 116, 8, '#f4f7fc');
    P(c, [88, 304, 122, 304, 105, 258], '#e8505b');
    R(c, 88, 378, 34, 8, 0, '#e8505b', null);
    C(c, 105, 332, 10, v ? '#ff8fc7' : '#7df3ff', INK, 2.5);   // 차이: 창문 색
    P(c, [88, 390, 68, 418, 88, 418], '#e8505b');
    P(c, [122, 390, 142, 418, 122, 418], '#e8505b');

    // 달 표면 깃발 (차이: 방향)
    L(c, 222, 480, 222, 412, '#c8d4ea', 4);
    if (v) P(c, [222, 416, 196, 425, 222, 434], '#22e3ff');
    else P(c, [222, 416, 248, 425, 222, 434], '#22e3ff');
    E(c, 222, 481, 14, 4, 'rgba(40,48,80,.35)', null);

    // 크리스털 (고정)
    P(c, [42, 470, 52, 494, 42, 510, 32, 494], '#7df3ff');
    P(c, [62, 486, 70, 504, 62, 518, 54, 504], '#a78bfa');
    P(c, [382, 470, 391, 492, 382, 506, 373, 492], '#7df3ff');

    // 외계인 (차이: 색)
    var alienCol = v ? '#c76be8' : '#5fd35f';
    L(c, 322, 406, 316, 394, alienCol, 3);
    L(c, 338, 406, 344, 394, alienCol, 3);
    C(c, 316, 392, 4, '#ffe27a', INK, 1.5);
    C(c, 344, 392, 4, '#ffe27a', INK, 1.5);
    E(c, 330, 420, 16, 13, alienCol);
    E(c, 330, 448, 12, 16, alienCol);
    E(c, 322, 466, 7, 5, alienCol);
    E(c, 338, 466, 7, 5, alienCol);
    E(c, 323, 419, 4.5, 5.5, '#ffffff', INK, 1.5);
    E(c, 337, 419, 4.5, 5.5, '#ffffff', INK, 1.5);
    C(c, 324, 420, 2, INK, null);
    C(c, 336, 420, 2, INK, null);
  }

  /* ── 스테이지 6: 겨울 눈사람 마을 ───────────────────── */
  function drawWinter(c, v) {
    // 눈 덮인 집 (차이: 지붕 색)
    R(c, 100, 258, 18, 46, 3, '#9b7a63');
    R(c, 32, 330, 98, 72, 5, '#eedfc4');
    C(c, 112, 240, 11, '#f2f6fb', '#c3d2e4', 2);
    if (!v) C(c, 126, 219, 9, '#f2f6fb', '#c3d2e4', 2);   // 차이: 연기 한 줄기 없음
    P(c, [22, 336, 81, 276, 140, 336], v ? '#3f9e6a' : '#c4573c');   // 차이: 지붕 색
    L(c, 81, 280, 29, 334, '#ffffff', 9);
    L(c, 81, 280, 133, 334, '#ffffff', 9);
    C(c, 81, 280, 8, '#ffffff', '#b7d2ee', 2);
    R(c, 56, 356, 26, 44, 4, '#8a5a36');
    R(c, 96, 356, 24, 22, 4, '#ffe27a');
    L(c, 108, 356, 108, 378, '#8a5a36', 2);
    L(c, 96, 367, 120, 367, '#8a5a36', 2);

    // 소나무 (차이: 한 그루 없음)
    if (!v) snowPine(c, 342, 432, 1.0);
    snowPine(c, 294, 436, 0.78);
    snowPine(c, 384, 440, 0.62);

    // 눈사람
    C(c, 200, 470, 52, '#ffffff', '#7f9cc4', 3);
    C(c, 200, 406, 38, '#ffffff', '#7f9cc4', 3);
    C(c, 200, 346, 28, '#ffffff', '#7f9cc4', 3);
    L(c, 166, 398, 132, 378, '#6b4a2c', 5);
    L(c, 146, 388, 138, 370, '#6b4a2c', 4);
    L(c, 234, 398, 268, 378, '#6b4a2c', 5);
    L(c, 254, 388, 262, 370, '#6b4a2c', 4);
    R(c, 170, 318, 60, 9, 4, '#2f3550');
    R(c, 181, 280, 38, 42, 5, '#2f3550');
    R(c, 181, 306, 38, 8, 0, '#e8505b', null);
    C(c, 190, 340, 3.2, '#2f3550', null);
    C(c, 210, 340, 3.2, '#2f3550', null);
    P(c, [200, 345, 224, 350, 200, 355], '#ff8a1c', INK, 2);
    C(c, 181, 352, 4, 'rgba(255,140,170,.65)', null);
    C(c, 219, 352, 4, 'rgba(255,140,170,.65)', null);
    // 목도리 (차이: 색)
    var scarfCol = v ? '#ff9f3d' : '#e8365d';
    R(c, 166, 360, 68, 18, 9, scarfCol);
    R(c, 214, 374, 18, 34, 6, scarfCol);
    L(c, 223, 388, 223, 404, 'rgba(0,0,0,.18)', 2);
    // 단추 (차이: 가운데 단추 없음)
    C(c, 200, 448, 6, '#2f3550', null);
    if (!v) C(c, 200, 470, 6, '#2f3550', null);
    C(c, 200, 492, 6, '#2f3550', null);

    // 썰매 (차이: 색)
    var sledCol = v ? '#3f7fd0' : '#e8505b';
    c.save();
    c.beginPath(); c.moveTo(46, 502); c.lineTo(114, 502); c.quadraticCurveTo(126, 502, 126, 488);
    c.strokeStyle = '#37474f'; c.lineWidth = 5; c.lineCap = 'round'; c.stroke();
    c.restore();
    L(c, 62, 492, 62, 502, '#37474f', 4);
    L(c, 102, 492, 102, 502, '#37474f', 4);
    R(c, 50, 480, 64, 12, 5, sledCol);
    R(c, 102, 468, 14, 26, 5, sledCol);

    // 선물 상자
    R(c, 138, 488, 26, 22, 4, '#3fa85f');
    L(c, 151, 488, 151, 510, '#ffe27a', 3); L(c, 138, 499, 164, 499, '#ffe27a', 3);
    R(c, 246, 492, 24, 20, 4, '#e8505b');
    L(c, 258, 492, 258, 512, '#ffe27a', 3); L(c, 246, 502, 270, 502, '#ffe27a', 3);
  }

  /* ── 스테이지 7: 사막 오아시스 ─────────────────────── */
  function palm(c, x, baseY, topX, topY, s) {
    c.save();
    c.beginPath(); c.moveTo(x, baseY); c.quadraticCurveTo(x + (topX - x) * 0.3, (baseY + topY) / 2, topX, topY);
    c.strokeStyle = '#a9743f'; c.lineWidth = 10 * s; c.lineCap = 'round'; c.stroke();
    c.restore();
    var tips = [[topX - 34 * s, topY - 22 * s], [topX - 22 * s, topY - 36 * s], [topX, topY - 42 * s], [topX + 22 * s, topY - 36 * s], [topX + 34 * s, topY - 22 * s]];
    for (var i = 0; i < tips.length; i++) {
      c.save();
      c.beginPath(); c.moveTo(topX, topY);
      c.quadraticCurveTo((topX + tips[i][0]) / 2, topY - 30 * s, tips[i][0], tips[i][1]);
      c.strokeStyle = '#3f9e63'; c.lineWidth = 8 * s; c.lineCap = 'round'; c.stroke();
      c.restore();
    }
    C(c, topX - 5 * s, topY + 4 * s, 5 * s, '#a9743f', INK, 2);
  }
  function duck(c, x, y, body, head) {
    E(c, x, y, 11, 7, body, INK, 2);
    C(c, x + 9, y - 8, 5.5, head, INK, 2);
    P(c, [x + 14, y - 8, x + 20, y - 6, x + 14, y - 4], '#ff9f3d', INK, 1.5);
    C(c, x + 10, y - 9, 1.4, INK, null);
  }
  function drawDesert(c, v) {
    drawSun(c, 330, 78, 30, '#ffb23d', '#e08a1f', '#f59a2e');
    cloud(c, 230, 118, 0.8, '#fff7e8');
    cloud(c, 58, 58, 0.65, '#fff7e8');
    bird(c, 150, 88, 0.9, '#7a5a3a');
    if (!v) bird(c, 95, 120, 1.15, '#7a5a3a');   // 차이: 새 한 마리 없음

    // 피라미드 (고정 큰 것 + 차이: 작은 것 색)
    P(c, [15, 400, 75, 315, 135, 400], '#e3bd7c');
    L(c, 75, 315, 75, 400, '#c99a55', 2.5);
    P(c, [165, 400, 205, 322, 245, 400], v ? '#d1654f' : '#e8c98c');   // 차이: 피라미드 색
    L(c, 205, 322, 205, 400, 'rgba(90,60,20,.25)', 2.5);

    // 천막 (차이: 줄무늬 색)
    L(c, 92, 352, 92, 342, '#8a5a36', 3);
    P(c, [92, 342, 108, 347, 92, 352], '#ffd23f');
    c.save();
    c.beginPath(); c.moveTo(60, 400); c.lineTo(92, 352); c.lineTo(124, 400); c.closePath();
    c.fillStyle = '#fff1d6'; c.fill(); c.clip();
    c.fillStyle = v ? '#3f8fe8' : '#e8505b';
    c.fillRect(70, 345, 9, 60); c.fillRect(86, 345, 9, 60); c.fillRect(102, 345, 9, 60);
    c.restore();
    P(c, [60, 400, 92, 352, 124, 400], null, INK, 2.5);

    // 오아시스 연못
    E(c, 120, 492, 82, 34, '#4bb8e8');
    E(c, 120, 488, 68, 24, '#8fd8f5', null);
    E(c, 70, 470, 12, 4, '#3f9e63', INK, 1.5);
    E(c, 182, 508, 11, 4, '#3f9e63', INK, 1.5);
    duck(c, 82, 492, '#ffffff', '#ffffff');
    if (!v) duck(c, 155, 492, '#fff3c4', '#fff3c4');   // 차이: 오리 한 마리 없음

    // 야자수 (고정)
    palm(c, 18, 470, 26, 382, 0.9);

    // 선인장 (차이: 꽃 색)
    R(c, 352, 402, 22, 84, 11, '#3fa85f');
    R(c, 336, 428, 18, 12, 6, '#3fa85f');
    R(c, 336, 412, 12, 24, 6, '#3fa85f');
    R(c, 372, 444, 16, 11, 5, '#3fa85f');
    R(c, 378, 432, 11, 20, 5, '#3fa85f');
    L(c, 363, 430, 363, 470, '#2f8a4c', 2);
    var blossomCol = v ? '#ffd23f' : '#ff5c8a';
    for (var bi = 0; bi < 5; bi++) {
      var ba = bi / 5 * TAU - Math.PI / 2;
      C(c, 363 + Math.cos(ba) * 7, 395 + Math.sin(ba) * 7, 5.5, blossomCol, INK, 1.8);
    }
    C(c, 363, 395, 4, '#fff1a8', INK, 1.5);

    // 낙타 (차이: 혹 하나 없음)
    C(c, 269, 434, 14, '#c98a4b');
    if (!v) C(c, 296, 433, 14, '#c98a4b');   // 차이: 두 번째 혹 없음
    // 다리
    R(c, 256, 468, 10, 34, 4, '#c98a4b');
    R(c, 270, 468, 10, 34, 4, '#c98a4b');
    R(c, 292, 468, 10, 34, 4, '#c98a4b');
    R(c, 306, 468, 10, 34, 4, '#c98a4b');
    // 몸통
    E(c, 282, 454, 32, 18, '#c98a4b');
    // 꼬리
    L(c, 251, 448, 240, 468, '#a86f3a', 5);
    // 목 & 머리
    L(c, 300, 450, 322, 420, INK, 17);
    L(c, 300, 450, 322, 420, '#c98a4b', 12.5);
    E(c, 327, 414, 14, 9, '#c98a4b');
    P(c, [320, 405, 324, 395, 331, 405], '#c98a4b');
    C(c, 331, 412, 1.8, INK, null);

    // 모래 위 작은 돌
    E(c, 300, 522, 10, 5, '#d9b474', INK, 1.8);
    E(c, 28, 500, 8, 4, '#d9b474', INK, 1.8);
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

  /* ── 스테이지 정의 (테마 7종 · 스테이지마다 정확히 6곳) ── */
  var STAGES = [
    {
      name: '숲속 오두막', time: 70, horizon: 400,
      bg: { sky: ['#9fdcff', '#e8f7ff'], hills: ['#9bdc86', '#79c96e'], ground: ['#86d46d', '#52ab4c'] },
      diffs: [
        { id: 0, x: 194, y: 361, r: 46, label: '문 색' },
        { id: 1, x: 140, y: 302, r: 31, label: '왼쪽 창문 색' },
        { id: 2, x: 258, y: 89, r: 15, label: '굴뚝 연기' },
        { id: 3, x: 95, y: 442, r: 34, label: '꽃 색' },
        { id: 4, x: 322, y: 380, r: 28, label: '우체통 색' },
        { id: 5, x: 330, y: 140, r: 25, label: '새 한 마리' }
      ],
      draw: drawForest
    },
    {
      name: '바닷가 등대', time: 66, horizon: 300,
      bg: { sky: ['#7fcdf7', '#e6f8ff'], hills: null, ground: ['#48b6e8', '#2f92c9'], groundDeco: seaGroundDeco },
      diffs: [
        { id: 0, x: 86, y: 320, r: 37, label: '등대 줄무늬 색' },
        { id: 1, x: 322, y: 307, r: 33, label: '돛 줄무늬 색' },
        { id: 2, x: 290, y: 211, r: 31, label: '깃발 방향' },
        { id: 3, x: 220, y: 313, r: 37, label: '노란 부표' },
        { id: 4, x: 235, y: 105, r: 26, label: '갈매기 한 마리' },
        { id: 5, x: 95, y: 434, r: 49, label: '파라솔 색' }
      ],
      draw: drawLighthouse
    },
    {
      name: '거리 카페', time: 62, horizon: 400,
      bg: { sky: ['#ffe2bd', '#fff6e6'], hills: null, ground: ['#eadcc4', '#d6c2a2'], skyDeco: citySkyDeco, groundDeco: cityGroundDeco },
      diffs: [
        { id: 0, x: 205, y: 271, r: 35, label: '차양 줄무늬 색' },
        { id: 1, x: 205, y: 211, r: 22, label: '간판 그림' },
        { id: 2, x: 205, y: 362, r: 46, label: '문 색' },
        { id: 3, x: 340, y: 441, r: 48, label: '고양이 색' },
        { id: 4, x: 34, y: 240, r: 16, label: '가로등 불빛 색' },
        { id: 5, x: 338, y: 157, r: 22, label: '가랜드 깃발' }
      ],
      draw: drawCafe
    },
    {
      name: '회전목마 놀이공원', time: 58, horizon: 400,
      bg: { sky: ['#7cc7ff', '#e9f6ff'], hills: ['#a7e08f', '#82cf76'], ground: ['#f7d9a8', '#e6b877'] },
      diffs: [
        { id: 0, x: 95, y: 190, r: 22, label: '관람차 중심 모양' },
        { id: 1, x: 95, y: 106, r: 21, label: '관람차 곤돌라 색' },
        { id: 2, x: 270, y: 190, r: 65, label: '회전목마 지붕 색' },
        { id: 3, x: 368, y: 120, r: 27, label: '풍선 색' },
        { id: 4, x: 341, y: 453, r: 31, label: '팝콘 줄무늬 색' },
        { id: 5, x: 315, y: 329, r: 50, label: '목마 한 마리' }
      ],
      draw: drawCarousel
    },
    {
      name: '우주 정거장', time: 54, horizon: 420,
      bg: { sky: ['#0d1440', '#2a1d5e'], hills: null, ground: ['#8f98b0', '#69728a'], skyDeco: spaceSkyDeco, groundDeco: spaceGroundDeco },
      diffs: [
        { id: 0, x: 105, y: 332, r: 15, label: '로켓 창문 색' },
        { id: 1, x: 310, y: 100, r: 42, label: '행성 색' },
        { id: 2, x: 98, y: 208, r: 13, label: 'UFO 불빛' },
        { id: 3, x: 222, y: 425, r: 33, label: '깃발 방향' },
        { id: 4, x: 230, y: 62, r: 18, label: '별 하나 없음' },
        { id: 5, x: 330, y: 430, r: 48, label: '외계인 색' }
      ],
      draw: drawSpace
    },
    {
      name: '겨울 눈사람 마을', time: 52, horizon: 400,
      bg: { sky: ['#b9dcff', '#eef8ff'], hills: ['#e8f3ff', '#cfe4fb'], ground: ['#f7fcff', '#dcecfb'], skyDeco: winterSkyDeco, groundDeco: winterGroundDeco },
      diffs: [
        { id: 0, x: 199, y: 384, r: 43, label: '목도리 색' },
        { id: 1, x: 200, y: 470, r: 12, label: '단추 하나' },
        { id: 2, x: 81, y: 306, r: 68, label: '집 지붕 색' },
        { id: 3, x: 126, y: 219, r: 14, label: '굴뚝 연기' },
        { id: 4, x: 342, y: 384, r: 60, label: '소나무 한 그루' },
        { id: 5, x: 87, y: 486, r: 47, label: '썰매 색' }
      ],
      draw: drawWinter
    },
    {
      name: '사막 오아시스', time: 50, horizon: 400,
      bg: { sky: ['#ffd08a', '#fff0cc'], hills: ['#f2c377', '#e6ac5c'], ground: ['#f7d79a', '#e2b064'], groundDeco: desertGroundDeco },
      diffs: [
        { id: 0, x: 205, y: 366, r: 58, label: '피라미드 색' },
        { id: 1, x: 363, y: 395, r: 21, label: '선인장 꽃 색' },
        { id: 2, x: 296, y: 433, r: 19, label: '낙타 혹 개수' },
        { id: 3, x: 158, y: 489, r: 21, label: '오리 한 마리' },
        { id: 4, x: 92, y: 376, r: 44, label: '천막 줄무늬 색' },
        { id: 5, x: 95, y: 120, r: 25, label: '새 한 마리' }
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
    desc: '좌우(모바일은 위아래)의 2D 그림 두 장을 비교해 다른 곳 6곳을 찾아내는 관찰 퍼즐!',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    controls: '두 그림에서 다른 곳 6곳을 클릭/터치 · 힌트 3개',
    mount: function (root) {
      root.innerHTML =
        '<div class="game-shell sp3-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🔍 틀린그림찾기</h1>' +
              '<p class="sub">두 그림에서 서로 다른 곳 6곳을 찾아라!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">점수</span><span class="val" id="sp-score">0</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="sp-best">0</span></div>' +
              '<div class="pill"><span class="lbl">스테이지</span><span class="val" id="sp-stage">1</span></div>' +
              '<div class="pill"><span class="lbl">찾은 곳</span><span class="val" id="sp-found">0/6</span></div>' +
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
        // 배경은 한 번 그린 비트맵을 두 화면에 그대로 복사 → 구분 띠·정답 6곳 밖 픽셀은 원본·변형이 100% 동일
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
