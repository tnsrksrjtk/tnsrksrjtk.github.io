/* 동구 아케이드 — 게임 7: 틀린그림찾기 (스테이지별 캔버스 일러스트 5곳 찾기) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;

  var BEST_KEY = 'best_spot';
  var TAU = Math.PI * 2;
  var MONO = 'ui-monospace, Menlo, Consolas, monospace';
  var LW = 480, LH = 360; // 논리 좌표

  /* ── 그리기 도우미 ───────────────────────────── */
  function circle(ctx, x, y, r, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }
  function ell(ctx, x, y, rx, ry, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill();
  }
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
  function star(ctx, cx, cy, r1, r2, pts, rot, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    for (var i = 0; i < pts * 2; i++) {
      var r = i % 2 === 0 ? r1 : r2;
      var a = rot + i * Math.PI / pts;
      var x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }
  function cloud(ctx, x, y, s) {
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    ctx.beginPath();
    ctx.ellipse(x, y, 36 * s, 13 * s, 0, 0, TAU);
    ctx.ellipse(x + 24 * s, y + 4 * s, 25 * s, 10 * s, 0, 0, TAU);
    ctx.ellipse(x - 24 * s, y + 5 * s, 23 * s, 9 * s, 0, 0, TAU);
    ctx.ellipse(x + 4 * s, y - 9 * s, 20 * s, 11 * s, 0, 0, TAU);
    ctx.fill();
  }
  function gull(ctx, x, y, s) {
    ctx.strokeStyle = '#38506e';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 10 * s, y);
    ctx.quadraticCurveTo(x - 4 * s, y - 7 * s, x, y);
    ctx.quadraticCurveTo(x + 4 * s, y - 7 * s, x + 10 * s, y);
    ctx.stroke();
  }
  function duck(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ell(ctx, 0, 0, 15, 9, '#ffffff');
    circle(ctx, 11, -8, 7, '#ffffff');
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath(); ctx.moveTo(17, -8); ctx.lineTo(25, -6); ctx.lineTo(17, -4); ctx.closePath(); ctx.fill();
    circle(ctx, 12.5, -10, 1.6, '#1a1020');
    ctx.restore();
  }
  function drawDog(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    // 그림자
    ell(ctx, 0, 22, 26, 7, 'rgba(20,50,30,.3)');
    // 꼬리
    ctx.strokeStyle = '#a8642c'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(16, 6); ctx.quadraticCurveTo(34, 0, 28, -14); ctx.stroke();
    // 몸통
    ell(ctx, 0, 6, 19, 17, '#b8763a');
    ell(ctx, -2, 10, 12, 12, '#f0d6a8');
    // 머리
    circle(ctx, -6, -14, 14, '#b8763a');
    // 귀
    ctx.fillStyle = '#8a5424';
    ctx.beginPath(); ctx.moveTo(-18, -22); ctx.lineTo(-20, -38); ctx.lineTo(-6, -27); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(4, -24); ctx.lineTo(10, -38); ctx.lineTo(14, -22); ctx.closePath(); ctx.fill();
    // 얼굴
    ell(ctx, -10, -10, 8, 6, '#f0d6a8');
    circle(ctx, -13, -16, 2.4, '#1a1020'); circle(ctx, -1, -16, 2.4, '#1a1020');
    circle(ctx, -10, -9, 3.2, '#1a1020');
    // 목걸이
    ctx.strokeStyle = '#ff4d5d'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(-4, 0, 15, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.restore();
  }
  function drawPine(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.fillStyle = '#5a3a1a';
    ctx.fillRect(-5, 0, 10, 34);
    ctx.fillStyle = '#1f7a52';
    ctx.beginPath(); ctx.moveTo(0, -86); ctx.lineTo(34, -30); ctx.lineTo(-34, -30); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, -58); ctx.lineTo(44, 4); ctx.lineTo(-44, 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f6faff';
    ctx.beginPath(); ctx.moveTo(0, -86); ctx.lineTo(16, -58); ctx.lineTo(0, -64); ctx.lineTo(-16, -58); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, -56); ctx.lineTo(20, -26); ctx.lineTo(0, -32); ctx.lineTo(-20, -26); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function drawSleigh(ctx, x, y, bodyColor) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = '#8a5a2a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-42, 28); ctx.lineTo(38, 28); ctx.quadraticCurveTo(52, 28, 50, 14); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-30, 28); ctx.lineTo(-30, 18); ctx.moveTo(26, 28); ctx.lineTo(26, 18); ctx.stroke();
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.moveTo(-44, 2); ctx.lineTo(-36, 16); ctx.lineTo(34, 16); ctx.lineTo(44, -4); ctx.lineTo(30, -4);
    ctx.quadraticCurveTo(20, 10, -20, 8); ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffc83d'; rr(ctx, -22, -18, 20, 20, 3); ctx.fill();
    ctx.fillStyle = '#ff4d5d'; ctx.fillRect(-14, -18, 4, 20); ctx.fillRect(-22, -11, 20, 4);
    ctx.fillStyle = '#7df3ff'; rr(ctx, 2, -14, 18, 16, 3); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(9, -14, 4, 16); ctx.fillRect(2, -8, 18, 3);
    ctx.restore();
  }

  /* ── 장면 1: 바닷가 마을 ─────────────────────── */
  function drawSea(ctx, alt) {
    var sky = ctx.createLinearGradient(0, 0, 0, 230);
    sky.addColorStop(0, '#58c4ff'); sky.addColorStop(1, '#d9f5ff');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, LW, 240);

    // 해 (diff 0: 색·웃는 얼굴)
    var sx = 380, sy = 58, i;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,225,110,.95)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (i = 0; i < 8; i++) {
      var a = i / 8 * TAU;
      ctx.beginPath(); ctx.moveTo(sx + Math.cos(a) * 38, sy + Math.sin(a) * 38); ctx.lineTo(sx + Math.cos(a) * 50, sy + Math.sin(a) * 50); ctx.stroke();
    }
    var sg = ctx.createRadialGradient(sx - 8, sy - 8, 4, sx, sy, 33);
    if (alt[0]) { sg.addColorStop(0, '#ffd9b0'); sg.addColorStop(1, '#ff7a3d'); }
    else { sg.addColorStop(0, '#fff9c0'); sg.addColorStop(1, '#ffce3d'); }
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sx, sy, 30, 0, TAU); ctx.fill();
    if (alt[0]) {
      ctx.fillStyle = '#6a2a10';
      ctx.beginPath(); ctx.arc(sx - 9, sy - 4, 3.2, 0, TAU); ctx.arc(sx + 9, sy - 4, 3.2, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#6a2a10'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(sx, sy + 5, 10, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    }
    ctx.restore();

    cloud(ctx, 80, 72, 1); cloud(ctx, 250, 46, 0.8); cloud(ctx, 160, 108, 0.55);
    gull(ctx, 105, 78, 1);
    if (alt[2]) gull(ctx, 150, 92, 0.85);

    // 바다
    var sea = ctx.createLinearGradient(0, 215, 0, 275);
    sea.addColorStop(0, '#1b86c9'); sea.addColorStop(1, '#42b9e8');
    ctx.fillStyle = sea; ctx.fillRect(0, 215, LW, 62);
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2;
    for (var w = 0; w < 7; w++) {
      var wx = 20 + w * 68, wy = 228 + (w % 3) * 12;
      ctx.beginPath(); ctx.moveTo(wx, wy); ctx.quadraticCurveTo(wx + 10, wy - 5, wx + 20, wy); ctx.quadraticCurveTo(wx + 30, wy + 5, wx + 40, wy); ctx.stroke();
    }

    // 등대
    ctx.fillStyle = '#f4f7ff';
    ctx.beginPath(); ctx.moveTo(418, 218); ctx.lineTo(425, 128); ctx.lineTo(443, 128); ctx.lineTo(450, 218); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8455a';
    ctx.beginPath(); ctx.moveTo(421, 188); ctx.lineTo(447, 188); ctx.lineTo(448.5, 204); ctx.lineTo(420, 204); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(424, 152); ctx.lineTo(444, 152); ctx.lineTo(445, 166); ctx.lineTo(423, 166); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2c3a63'; ctx.fillRect(422, 120, 24, 9);
    ctx.fillStyle = '#ffe27a'; ctx.fillRect(427, 122, 14, 5);
    ctx.fillStyle = '#c73545';
    ctx.beginPath(); ctx.moveTo(418, 120); ctx.lineTo(434, 104); ctx.lineTo(450, 120); ctx.closePath(); ctx.fill();

    // 보트
    ctx.fillStyle = '#8a5a2a';
    ctx.beginPath(); ctx.moveTo(152, 212); ctx.lineTo(238, 212); ctx.lineTo(224, 234); ctx.lineTo(166, 234); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c98a4a'; ctx.fillRect(158, 218, 74, 5);
    ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(195, 212); ctx.lineTo(195, 138); ctx.stroke();
    ctx.fillStyle = '#fff8ec';
    ctx.beginPath(); ctx.moveTo(199, 146); ctx.lineTo(199, 206); ctx.lineTo(234, 200); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#d8c8a8'; ctx.lineWidth = 1.5; ctx.stroke();
    // 깃발 (diff 1: 색·방향)
    if (alt[1]) {
      ctx.fillStyle = '#3f8cff';
      ctx.beginPath(); ctx.moveTo(195, 136); ctx.lineTo(172, 143); ctx.lineTo(195, 150); ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = '#ff4d5d';
      ctx.beginPath(); ctx.moveTo(195, 136); ctx.lineTo(218, 143); ctx.lineTo(195, 150); ctx.closePath(); ctx.fill();
    }

    // 모래사장
    var sand = ctx.createLinearGradient(0, 262, 0, 360);
    sand.addColorStop(0, '#f8e9bd'); sand.addColorStop(1, '#e6cf8d');
    ctx.fillStyle = sand;
    ctx.beginPath(); ctx.moveTo(0, 268); ctx.quadraticCurveTo(240, 250, 480, 268); ctx.lineTo(480, 360); ctx.lineTo(0, 360); ctx.closePath(); ctx.fill();

    // 야자수 (왼쪽)
    ctx.strokeStyle = '#8a5a2a'; ctx.lineWidth = 10; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(34, 312); ctx.quadraticCurveTo(30, 240, 58, 180); ctx.stroke();
    ctx.fillStyle = '#2f9a5c';
    for (var p = 0; p < 6; p++) {
      var pa = -Math.PI * 0.9 + p * 0.55;
      ctx.save(); ctx.translate(58, 180); ctx.rotate(pa);
      ctx.beginPath(); ctx.ellipse(34, 0, 36, 10, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }
    circle(ctx, 58, 180, 9, '#8a5a2a');

    // 모래성
    ctx.fillStyle = '#d9b978';
    ctx.fillRect(215, 300, 62, 34);
    ctx.fillRect(208, 288, 18, 46);
    ctx.fillRect(266, 288, 18, 46);
    ctx.fillStyle = '#c9a764'; ctx.fillRect(215, 300, 62, 5);
    ctx.fillStyle = '#8a6a3a'; ctx.fillRect(238, 313, 14, 21);

    // 돗자리
    ctx.fillStyle = '#ffd6e0'; ctx.fillRect(292, 306, 54, 26);
    ctx.fillStyle = '#ff8fa3'; ctx.fillRect(292, 312, 54, 4); ctx.fillRect(292, 322, 54, 4);

    // 파라솔 (diff 3: 줄무늬 색)
    var ux = 352, uy = 258, ur = 56;
    ctx.strokeStyle = '#8a5a2a'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(ux, uy); ctx.lineTo(ux + 4, 336); ctx.stroke();
    var c1 = alt[3] ? '#3f8cff' : '#ff4d5d';
    for (var u = 0; u < 6; u++) {
      ctx.fillStyle = u % 2 ? '#fff8ec' : c1;
      ctx.beginPath();
      ctx.moveTo(ux, uy);
      ctx.arc(ux, uy, ur, Math.PI + u * Math.PI / 6, Math.PI + (u + 1) * Math.PI / 6);
      ctx.closePath(); ctx.fill();
    }
    circle(ctx, ux, uy, 6, c1);

    // 게
    ctx.fillStyle = '#ff5c4d';
    ctx.beginPath(); ctx.ellipse(112, 320, 17, 12, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#ff5c4d'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(99, 314); ctx.lineTo(90, 303); ctx.moveTo(125, 314); ctx.lineTo(134, 303); ctx.stroke();
    circle(ctx, 88, 300, 5, '#ff5c4d'); circle(ctx, 136, 300, 5, '#ff5c4d');
    circle(ctx, 107, 310, 3, '#fff'); circle(ctx, 117, 310, 3, '#fff');
    circle(ctx, 107, 310, 1.4, '#1a1020'); circle(ctx, 117, 310, 1.4, '#1a1020');

    // 불가사리 (diff 4: 불가사리 ↔ 조개)
    if (!alt[4]) {
      star(ctx, 62, 318, 15, 7, 5, -Math.PI / 2, '#ff9f1c');
    } else {
      ctx.fillStyle = '#f0c8d8';
      ctx.beginPath(); ctx.arc(62, 322, 14, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#c98aa8'; ctx.lineWidth = 2;
      for (var sh = 0; sh < 4; sh++) {
        ctx.beginPath(); ctx.arc(62, 322, 4 + sh * 2.5, Math.PI, 0); ctx.stroke();
      }
    }

    // 조개·모래 점
    ctx.fillStyle = 'rgba(190,160,100,.5)';
    for (var d = 0; d < 26; d++) {
      var dxp = (d * 83 + 11) % 470, dyp = 275 + (d * 37) % 80;
      ctx.beginPath(); ctx.arc(dxp, dyp, 1.5, 0, TAU); ctx.fill();
    }
  }

  /* ── 장면 2: 우주 ────────────────────────────── */
  function drawSpace(ctx, alt) {
    var bg = ctx.createLinearGradient(0, 0, 0, LH);
    bg.addColorStop(0, '#070b24'); bg.addColorStop(0.55, '#191450'); bg.addColorStop(1, '#0a0d28');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, LW, LH);
    var n1 = ctx.createRadialGradient(120, 230, 10, 120, 230, 150);
    n1.addColorStop(0, 'rgba(255,63,216,.18)'); n1.addColorStop(1, 'rgba(255,63,216,0)');
    ctx.fillStyle = n1; ctx.fillRect(0, 0, LW, LH);
    var n2 = ctx.createRadialGradient(400, 260, 10, 400, 260, 160);
    n2.addColorStop(0, 'rgba(34,227,255,.16)'); n2.addColorStop(1, 'rgba(34,227,255,0)');
    ctx.fillStyle = n2; ctx.fillRect(0, 0, LW, LH);

    for (var i = 0; i < 70; i++) {
      var x = (i * 73.7 + 17) % LW, y = (i * 47.3 + 11) % 350;
      var r = 0.8 + (i % 3) * 0.55;
      ctx.fillStyle = i % 4 === 0 ? '#ffe9a8' : '#d6e4ff';
      ctx.globalAlpha = 0.55 + (i % 3) * 0.15;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 달 (diff 0: 보름달 ↔ 초승달)
    var mx = 48, my = 50;
    if (!alt[0]) {
      circle(ctx, mx, my, 21, '#f4f1d0');
      circle(ctx, mx - 7, my - 5, 4, 'rgba(180,176,140,.6)');
      circle(ctx, mx + 6, my + 6, 5, 'rgba(180,176,140,.55)');
      circle(ctx, mx + 2, my - 9, 2.5, 'rgba(180,176,140,.5)');
    } else {
      ctx.fillStyle = '#f4f1d0';
      ctx.beginPath();
      ctx.arc(mx, my, 21, 0.25 * Math.PI, 1.75 * Math.PI, false);
      ctx.arc(mx + 12, my, 17, 1.62 * Math.PI, 0.38 * Math.PI, true);
      ctx.closePath(); ctx.fill();
    }

    // UFO 빔 (diff 1: 빔 있음 ↔ 없음)
    if (!alt[1]) {
      var beam = ctx.createLinearGradient(0, 54, 0, 142);
      beam.addColorStop(0, 'rgba(125,255,190,.55)'); beam.addColorStop(1, 'rgba(125,255,190,0)');
      ctx.fillStyle = beam;
      ctx.beginPath(); ctx.moveTo(212, 54); ctx.lineTo(248, 54); ctx.lineTo(278, 142); ctx.lineTo(182, 142); ctx.closePath(); ctx.fill();
    }
    ell(ctx, 230, 46, 30, 10, '#8f9cff');
    ell(ctx, 230, 42, 30, 5, '#c8d2ee');
    ell(ctx, 230, 34, 13, 11, 'rgba(125,243,255,.85)');
    circle(ctx, 212, 46, 3, '#ffc83d'); circle(ctx, 230, 49, 3, '#ff3fd8'); circle(ctx, 248, 46, 3, '#34f5a5');

    // 행성 + 고리 (diff 2: 고리 색)
    var ringCol = alt[2] ? '#ff3fd8' : '#ffd93d';
    ctx.save();
    ctx.translate(365, 122); ctx.rotate(-0.35);
    ctx.strokeStyle = ringCol; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.ellipse(0, 0, 76, 22, 0, 0, TAU); ctx.stroke();
    ctx.restore();
    var pg = ctx.createRadialGradient(350, 106, 6, 365, 122, 48);
    pg.addColorStop(0, '#b9a8ff'); pg.addColorStop(0.55, '#6b4fe0'); pg.addColorStop(1, '#2a1a6e');
    ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(365, 122, 44, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.16)';
    ctx.beginPath(); ctx.ellipse(365, 104, 38, 7, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(365, 140, 42, 7, 0, 0, TAU); ctx.fill();
    circle(ctx, 350, 118, 8, 'rgba(255,255,255,.12)');
    ctx.save();
    ctx.translate(365, 122); ctx.rotate(-0.35);
    ctx.strokeStyle = ringCol; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.ellipse(0, 0, 76, 22, 0, 0.06 * Math.PI, Math.PI - 0.06 * Math.PI); ctx.stroke();
    ctx.restore();

    // 로켓 (diff 3: 창문 1개 ↔ 2개)
    var rx = 173;
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath(); ctx.moveTo(160, 258); ctx.quadraticCurveTo(173, 300, 186, 258); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe27a';
    ctx.beginPath(); ctx.moveTo(166, 258); ctx.quadraticCurveTo(173, 284, 180, 258); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff4d5d';
    ctx.beginPath(); ctx.moveTo(152, 228); ctx.lineTo(132, 266); ctx.lineTo(154, 258); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(194, 228); ctx.lineTo(214, 266); ctx.lineTo(192, 258); ctx.closePath(); ctx.fill();
    var rb = ctx.createLinearGradient(150, 0, 196, 0);
    rb.addColorStop(0, '#c8d2ee'); rb.addColorStop(0.5, '#ffffff'); rb.addColorStop(1, '#9aa8c8');
    ctx.fillStyle = rb;
    ctx.beginPath();
    ctx.moveTo(173, 132);
    ctx.quadraticCurveTo(198, 160, 196, 200);
    ctx.lineTo(196, 262); ctx.lineTo(150, 262); ctx.lineTo(150, 200);
    ctx.quadraticCurveTo(148, 160, 173, 132);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff4d5d'; ctx.fillRect(150, 246, 46, 10);
    circle(ctx, 173, 186, 11, '#22a8e8');
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(173, 186, 11, 0, TAU); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.arc(169, 182, 3.5, 0, TAU); ctx.fill();
    if (alt[3]) {
      circle(ctx, 173, 218, 8, '#22a8e8');
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(173, 218, 8, 0, TAU); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.arc(171, 215, 2.5, 0, TAU); ctx.fill();
    }

    // 인공위성 (장식)
    ctx.fillStyle = '#c8d2ee'; ctx.fillRect(272, 298, 20, 16);
    ctx.fillStyle = '#3f8cff'; ctx.fillRect(246, 300, 24, 12); ctx.fillRect(294, 300, 24, 12);
    ctx.strokeStyle = '#8fa0cc'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(246, 306); ctx.lineTo(318, 306); ctx.stroke();

    // 작은 행성 + 외계인 (diff 4: 외계인 있음 ↔ 없음)
    ctx.fillStyle = '#3a3270';
    ctx.beginPath(); ctx.arc(40, 370, 104, 0, TAU); ctx.fill();
    ctx.fillStyle = '#4d4490';
    ctx.beginPath(); ctx.arc(40, 370, 86, 0, TAU); ctx.fill();
    circle(ctx, 24, 300, 9, 'rgba(255,255,255,.1)');
    if (!alt[4]) {
      ell(ctx, 82, 292, 13, 15, '#7dff9f');
      ctx.strokeStyle = '#7dff9f'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(77, 279); ctx.lineTo(74, 268); ctx.moveTo(87, 279); ctx.lineTo(90, 268); ctx.stroke();
      circle(ctx, 74, 267, 3, '#ff3fd8'); circle(ctx, 90, 267, 3, '#ff3fd8');
      ell(ctx, 77, 291, 4, 5, '#0a0d28'); ell(ctx, 88, 291, 4, 5, '#0a0d28');
      circle(ctx, 78, 289, 1.5, '#ffffff'); circle(ctx, 89, 289, 1.5, '#ffffff');
      ctx.strokeStyle = '#0d5a3a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(82, 299, 5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    } else {
      circle(ctx, 84, 300, 11, '#5c54a8');
      circle(ctx, 80, 296, 3, 'rgba(255,255,255,.14)');
    }

    // 우주비행사 (장식)
    ctx.fillStyle = '#e8eefc';
    rr(ctx, 302, 236, 30, 42, 10); ctx.fill();
    rr(ctx, 296, 242, 8, 26, 4); ctx.fill();
    rr(ctx, 330, 242, 8, 26, 4); ctx.fill();
    rr(ctx, 308, 276, 9, 20, 4); ctx.fill();
    rr(ctx, 318, 276, 9, 20, 4); ctx.fill();
    circle(ctx, 317, 214, 18, '#f4f8ff');
    ell(ctx, 317, 215, 12, 9, '#22a8e8');
    ell(ctx, 313, 211, 4, 3, 'rgba(255,255,255,.6)');
    ctx.fillStyle = '#ff4d5d'; rr(ctx, 310, 242, 14, 6, 2); ctx.fill();
  }

  /* ── 장면 3: 아기자기한 과일가게 ──────────────── */
  function drawShop(ctx, alt) {
    var sky = ctx.createLinearGradient(0, 0, 0, 90);
    sky.addColorStop(0, '#6ec2ff'); sky.addColorStop(1, '#dff4ff');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, LW, 90);
    circle(ctx, 40, 28, 15, '#ffe27a');
    cloud(ctx, 120, 34, 0.7); cloud(ctx, 330, 26, 0.6);
    ctx.fillStyle = 'rgba(140,160,200,.35)'; ctx.fillRect(0, 50, 34, 50); ctx.fillRect(450, 44, 30, 56);

    // 벽
    ctx.fillStyle = '#fff1d6'; ctx.fillRect(30, 70, 420, 235);
    ctx.strokeStyle = 'rgba(210,180,130,.35)'; ctx.lineWidth = 1.5;
    var by;
    for (by = 100; by < 300; by += 28) { ctx.beginPath(); ctx.moveTo(30, by); ctx.lineTo(450, by); ctx.stroke(); }
    for (var bx = 70; bx < 450; bx += 56) { ctx.beginPath(); ctx.moveTo(bx, 70); ctx.lineTo(bx, 305); ctx.stroke(); }
    ctx.fillStyle = '#8a4a3a'; ctx.fillRect(24, 60, 432, 14);

    // 인도
    var sw = ctx.createLinearGradient(0, 305, 0, 360);
    sw.addColorStop(0, '#d6dcec'); sw.addColorStop(1, '#b6c0d8');
    ctx.fillStyle = sw; ctx.fillRect(0, 305, LW, 55);
    ctx.strokeStyle = 'rgba(120,135,170,.4)'; ctx.lineWidth = 1.5;
    for (var sx2 = 20; sx2 < LW; sx2 += 52) { ctx.beginPath(); ctx.moveTo(sx2, 305); ctx.lineTo(sx2 - 8, 360); ctx.stroke(); }

    // 차양 (diff 0: 빨강 ↔ 초록)
    var a1 = alt[0] ? '#34c98f' : '#ff5c6c';
    var a2 = alt[0] ? '#eafff5' : '#fff6ec';
    for (var i = 0; i < 12; i++) {
      ctx.fillStyle = i % 2 ? a2 : a1;
      var x0 = 36 + i * 34, y0 = 78;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + 34, y0); ctx.lineTo(x0 + 34, 104); ctx.quadraticCurveTo(x0 + 17, 120, x0, 104); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = 'rgba(0,0,0,.1)'; ctx.fillRect(36, 74, 408, 5);

    // 간판
    ctx.fillStyle = '#fffaf0'; rr(ctx, 168, 122, 144, 46, 8); ctx.fill();
    ctx.strokeStyle = '#c98a3a'; ctx.lineWidth = 4; rr(ctx, 168, 122, 144, 46, 8); ctx.stroke();
    ctx.strokeStyle = '#8a5a2a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(186, 112); ctx.lineTo(186, 122); ctx.moveTo(294, 112); ctx.lineTo(294, 122); ctx.stroke();
    // 아이콘 (diff 1: 사과 ↔ 별)
    if (!alt[1]) {
      circle(ctx, 196, 145, 11, '#ff4d5d');
      ctx.fillStyle = '#34f5a5';
      ctx.beginPath(); ctx.ellipse(201, 133, 6, 3, -0.5, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#6a3a1a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(196, 136); ctx.lineTo(196, 130); ctx.stroke();
    } else {
      star(ctx, 196, 145, 12, 5.5, 5, -Math.PI / 2, '#ffc83d');
    }
    ctx.fillStyle = '#8a5a2a'; ctx.font = '900 20px ' + MONO; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('FRUIT', 214, 147);

    // 진열창
    ctx.fillStyle = '#8a5a2a'; rr(ctx, 60, 184, 168, 100, 8); ctx.fill();
    ctx.fillStyle = '#bfe8ff'; rr(ctx, 66, 190, 156, 88, 5); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.4)';
    ctx.beginPath(); ctx.moveTo(74, 190); ctx.lineTo(108, 190); ctx.lineTo(84, 278); ctx.lineTo(66, 278); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8a5a2a'; ctx.fillRect(66, 236, 156, 4);
    // 사과 (위 칸)
    for (var ap = 0; ap < 3; ap++) {
      circle(ctx, 88 + ap * 26, 220, 10, '#ff4d5d');
      ctx.fillStyle = '#34f5a5'; ctx.beginPath(); ctx.ellipse(92 + ap * 26, 210, 5, 2.5, -0.4, 0, TAU); ctx.fill();
    }
    // 오렌지 (아래 칸)
    circle(ctx, 88, 260, 9, '#ffa62b'); circle(ctx, 114, 260, 9, '#ffa62b');
    // 수박 조각 (diff 2: 빨강 ↔ 노랑)
    ctx.save();
    ctx.translate(180, 250);
    ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI); ctx.closePath();
    ctx.fillStyle = '#2f9a5c'; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI); ctx.closePath();
    ctx.fillStyle = alt[2] ? '#ffd93d' : '#ff5c6c'; ctx.fill();
    circle(ctx, -7, 7, 1.8, '#2a1020'); circle(ctx, 0, 10, 1.8, '#2a1020'); circle(ctx, 7, 7, 1.8, '#2a1020');
    ctx.restore();

    // 문
    ctx.fillStyle = '#a8642c'; rr(ctx, 282, 186, 84, 120, 6); ctx.fill();
    ctx.fillStyle = '#bfe8ff'; rr(ctx, 290, 194, 68, 60, 4); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.45)';
    ctx.beginPath(); ctx.moveTo(300, 194); ctx.lineTo(322, 194); ctx.lineTo(306, 254); ctx.lineTo(290, 254); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8a5a2a'; rr(ctx, 290, 260, 68, 40, 4); ctx.fill();
    circle(ctx, 356, 250, 4, '#ffc83d');
    // 문 걸이 간판 (diff 3: OPEN 있음 ↔ 없음)
    if (!alt[3]) {
      ctx.strokeStyle = '#8a5a2a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(308, 192); ctx.lineTo(308, 201); ctx.moveTo(328, 192); ctx.lineTo(328, 201); ctx.stroke();
      ctx.fillStyle = '#34c98f'; rr(ctx, 298, 201, 40, 20, 4); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.font = '900 11px ' + MONO; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('OPEN', 318, 212);
    }

    // 고양이 (diff 4: 지붕 위 고양이 있음 ↔ 없음)
    if (!alt[4]) {
      ell(ctx, 418, 46, 15, 17, '#404a6e');
      circle(ctx, 418, 27, 11, '#404a6e');
      ctx.fillStyle = '#404a6e';
      ctx.beginPath(); ctx.moveTo(408, 22); ctx.lineTo(407, 10); ctx.lineTo(416, 18); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(428, 22); ctx.lineTo(429, 10); ctx.lineTo(420, 18); ctx.closePath(); ctx.fill();
      circle(ctx, 414, 27, 2, '#ffe27a'); circle(ctx, 422, 27, 2, '#ffe27a');
      ctx.strokeStyle = '#404a6e'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(432, 58); ctx.quadraticCurveTo(450, 52, 444, 38); ctx.stroke();
}

    // 화분 (장식)
    ctx.fillStyle = '#c96a4a'; rr(ctx, 244, 322, 22, 22, 3); ctx.fill();
    ctx.fillStyle = '#2f9a5c';
    ell(ctx, 250, 306, 8, 16, '#2f9a5c');
    ell(ctx, 262, 310, 7, 14, '#37a866');
    circle(ctx, 252, 296, 5, '#ff8fa3'); circle(ctx, 266, 300, 5, '#ffe27a');
    // 풀숲 (왼쪽 아래)
    ell(ctx, 24, 340, 40, 22, '#3aa662');
    circle(ctx, 12, 326, 4, '#fff'); circle(ctx, 32, 322, 4, '#ff8fa3');
  }

  /* ── 장면 4: 공원 피크닉 ─────────────────────── */
  function drawPark(ctx, alt) {
    var sky = ctx.createLinearGradient(0, 0, 0, 170);
    sky.addColorStop(0, '#63bfff'); sky.addColorStop(1, '#dff4ff');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, LW, 170);

    circle(ctx, 50, 46, 22, '#ffe27a');
    ctx.strokeStyle = 'rgba(255,226,122,.85)'; ctx.lineWidth = 3;
    for (var i = 0; i < 8; i++) {
      var a = i / 8 * TAU;
      ctx.beginPath(); ctx.moveTo(50 + Math.cos(a) * 28, 46 + Math.sin(a) * 28); ctx.lineTo(50 + Math.cos(a) * 38, 46 + Math.sin(a) * 38); ctx.stroke();
    }
    cloud(ctx, 200, 44, 0.8); cloud(ctx, 400, 34, 0.7);

    // 연 (diff 0: 빨강 ↔ 파랑)
    var kx = 352, ky = 64;
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(kx, ky + 26); ctx.quadraticCurveTo(310, 150, 280, 228); ctx.stroke();
    ctx.save(); ctx.translate(kx, ky); ctx.rotate(0.25);
    ctx.fillStyle = alt[0] ? '#3f8cff' : '#ff4d5d';
    ctx.beginPath(); ctx.moveTo(0, -28); ctx.lineTo(22, 0); ctx.lineTo(0, 30); ctx.lineTo(-22, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = alt[0] ? '#9fd0ff' : '#ffd93d';
    ctx.beginPath(); ctx.moveTo(0, -28); ctx.lineTo(22, 0); ctx.lineTo(0, 2); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, 30); ctx.lineTo(-22, 0); ctx.lineTo(0, 2); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = alt[0] ? '#ffc83d' : '#ff3fd8';
    ctx.beginPath(); ctx.moveTo(kx - 4, ky + 40); ctx.lineTo(kx + 8, ky + 46); ctx.lineTo(kx - 4, ky + 52); ctx.closePath(); ctx.fill();

    // 잔디
    var gr = ctx.createLinearGradient(0, 150, 0, 360);
    gr.addColorStop(0, '#5cc06a'); gr.addColorStop(1, '#2f8a4c');
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.moveTo(0, 165); ctx.quadraticCurveTo(180, 135, 480, 160); ctx.lineTo(480, 360); ctx.lineTo(0, 360); ctx.closePath(); ctx.fill();
    // 먼 언덕
    ctx.fillStyle = '#4aa85f';
    ctx.beginPath(); ctx.moveTo(280, 165); ctx.quadraticCurveTo(360, 105, 480, 150); ctx.lineTo(480, 180); ctx.closePath(); ctx.fill();

    // 나무
    ctx.fillStyle = '#7a4a2a';
    ctx.beginPath(); ctx.moveTo(44, 220); ctx.lineTo(52, 140); ctx.lineTo(68, 140); ctx.lineTo(74, 220); ctx.closePath(); ctx.fill();
    circle(ctx, 58, 110, 48, '#2f9a5c');
    circle(ctx, 26, 132, 28, '#37a866');
    circle(ctx, 92, 128, 30, '#37a866');
    circle(ctx, 62, 86, 28, '#43b873');
    // 사과 (diff 1: 사과 있음 ↔ 없음)
    if (!alt[1]) {
      circle(ctx, 38, 108, 5, '#ff4d5d'); circle(ctx, 64, 94, 5, '#ff4d5d'); circle(ctx, 80, 122, 5, '#ff4d5d');
    }

    // 벤치 (장식)
    ctx.fillStyle = '#8a5a2a';
    ctx.fillRect(118, 208, 88, 8); ctx.fillRect(118, 222, 88, 8);
    ctx.fillStyle = '#5a3a1a'; ctx.fillRect(124, 230, 8, 28); ctx.fillRect(192, 230, 8, 28);

    // 꽃 (장식)
    for (var f = 0; f < 14; f++) {
      var fx = 20 + (f * 97) % 450, fy = 238 + (f * 53) % 108;
      if (fx > 140 && fx < 310 && fy > 246) continue;
      if (fx > 340 && fy > 250) continue;
      circle(ctx, fx, fy, 3.2, f % 3 === 0 ? '#ff8fa3' : f % 3 === 1 ? '#ffe27a' : '#ffffff');
      ctx.strokeStyle = '#2f7a45'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(fx, fy + 3); ctx.lineTo(fx, fy + 9); ctx.stroke();
    }

    // 연못
    ell(ctx, 400, 300, 94, 46, '#2f86cc');
    ell(ctx, 400, 296, 84, 38, '#49a8e8');
    ell(ctx, 378, 284, 28, 8, 'rgba(255,255,255,.35)');
    // 오리 (diff 2: 세 번째 오리)
    duck(ctx, 356, 298, 0.9);
    duck(ctx, 444, 308, 0.9);
    if (alt[2]) duck(ctx, 398, 276, 0.85);

    // 돗자리 (diff 3: 빨강 ↔ 파랑 체크)
    ctx.save();
    ctx.translate(222, 296);
    var cA = alt[3] ? '#3f8cff' : '#ff4d5d';
    for (var r2 = 0; r2 < 4; r2++) {
      for (var c2 = 0; c2 < 6; c2++) {
        ctx.fillStyle = (r2 + c2) % 2 ? '#fff8ec' : cA;
        var x0 = -66 + c2 * 22 + r2 * 4, y0 = -44 + r2 * 20;
        ctx.beginPath();
        ctx.moveTo(x0, y0); ctx.lineTo(x0 + 22, y0);
        ctx.lineTo(x0 + 22 + 18, y0 + 20); ctx.lineTo(x0 + 18, y0 + 20);
        ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
    // 바구니
    ctx.fillStyle = '#c98a4a'; rr(ctx, 196, 262, 42, 30, 6); ctx.fill();
    ctx.strokeStyle = '#8a5a2a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(217, 262, 18, Math.PI, 0); ctx.stroke();
    circle(ctx, 208, 260, 6, '#ff4d5d'); circle(ctx, 226, 258, 6, '#ffa62b');

    // 강아지 (diff 4: 강아지 ↔ 공)
    if (!alt[4]) {
      drawDog(ctx, 322, 296);
    } else {
      circle(ctx, 322, 306, 11, '#ffc83d');
      ctx.strokeStyle = '#ff7a1c'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(322, 306, 11, 0, Math.PI); ctx.stroke();
    }
  }

  /* ── 장면 5: 눈 오는 마을 ────────────────────── */
  function drawSnow(ctx, alt) {
    var sky = ctx.createLinearGradient(0, 0, 0, 250);
    sky.addColorStop(0, '#0d1240'); sky.addColorStop(0.55, '#33306e'); sky.addColorStop(1, '#7a6cb0');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, LW, 260);
    for (var i = 0; i < 40; i++) {
      var sx = (i * 89.3 + 13) % LW, sy = (i * 41.7 + 9) % 190;
      ctx.fillStyle = 'rgba(220,235,255,' + (0.35 + (i % 3) * 0.2) + ')';
      ctx.fillRect(sx, sy, 2, 2);
    }
    // 달 (diff 0: 보름달 ↔ 초승달)
    var mx = 394, my = 54;
    if (!alt[0]) {
      circle(ctx, mx, my, 21, '#f4f1d0');
      circle(ctx, mx - 7, my - 5, 4, 'rgba(180,176,140,.6)');
      circle(ctx, mx + 6, my + 5, 5, 'rgba(180,176,140,.55)');
    } else {
      ctx.fillStyle = '#f4f1d0';
      ctx.beginPath();
      ctx.arc(mx, my, 21, 0.25 * Math.PI, 1.75 * Math.PI, false);
      ctx.arc(mx + 12, my, 17, 1.62 * Math.PI, 0.38 * Math.PI, true);
      ctx.closePath(); ctx.fill();
    }

    // 눈밭
    var sn = ctx.createLinearGradient(0, 230, 0, 360);
    sn.addColorStop(0, '#f4f8ff'); sn.addColorStop(1, '#c9d8f2');
    ctx.fillStyle = sn;
    ctx.beginPath();
    ctx.moveTo(0, 250); ctx.quadraticCurveTo(120, 220, 260, 244); ctx.quadraticCurveTo(380, 226, 480, 250);
    ctx.lineTo(480, 360); ctx.lineTo(0, 360); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(150,175,220,.4)';
    ctx.beginPath(); ctx.ellipse(120, 332, 70, 12, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(360, 330, 80, 12, 0, 0, TAU); ctx.fill();

    // 소나무 (장식)
    drawPine(ctx, 30, 250, 1.0);
    drawPine(ctx, 462, 236, 0.75);
    drawPine(ctx, 186, 292, 0.6);

    // 집
    ctx.fillStyle = '#8a5a3a'; ctx.fillRect(222, 162, 134, 122);
    ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.fillRect(222, 162, 134, 8);
    ctx.fillStyle = '#6e4528'; ctx.fillRect(222, 284, 134, 8);
    // 굴뚝 + 연기 (diff 1: 연기 있음 ↔ 없음)
    ctx.fillStyle = '#7a3a3a'; ctx.fillRect(300, 120, 22, 44);
    ctx.fillStyle = '#9a4a4a'; ctx.fillRect(297, 116, 28, 8);
    if (!alt[1]) {
      circle(ctx, 312, 106, 8, 'rgba(230,235,250,.75)');
      circle(ctx, 320, 92, 9, 'rgba(230,235,250,.6)');
      circle(ctx, 314, 76, 10, 'rgba(230,235,250,.45)');
      circle(ctx, 324, 62, 11, 'rgba(230,235,250,.3)');
    }
    // 눈 덮인 지붕
    ctx.fillStyle = '#f6faff';
    ctx.beginPath(); ctx.moveTo(206, 166); ctx.lineTo(289, 108); ctx.lineTo(372, 166); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#cfdcf5';
    ctx.beginPath(); ctx.moveTo(206, 166); ctx.lineTo(372, 166); ctx.lineTo(366, 174); ctx.lineTo(212, 174); ctx.closePath(); ctx.fill();

    // 문
    ctx.fillStyle = '#2f6e5a'; rr(ctx, 272, 232, 36, 52, 4); ctx.fill();
    circle(ctx, 300, 260, 2.6, '#ffc83d');

    // 창문 2개 (diff 2: 오른쪽 창문 불 켜짐 ↔ 꺼짐)
    ctx.fillStyle = '#6a3a1a';
    ctx.fillRect(246, 192, 30, 30); ctx.fillRect(316, 192, 30, 30);
    ctx.fillStyle = '#ffe27a'; ctx.fillRect(249, 195, 24, 24);
    ctx.fillStyle = alt[2] ? '#26305a' : '#ffe27a'; ctx.fillRect(319, 195, 24, 24);
    ctx.strokeStyle = '#6a3a1a'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(261, 195); ctx.lineTo(261, 219); ctx.moveTo(249, 207); ctx.lineTo(273, 207);
    ctx.moveTo(331, 195); ctx.lineTo(331, 219); ctx.moveTo(319, 207); ctx.lineTo(343, 207);
    ctx.stroke();

    // 눈사람
    circle(ctx, 96, 312, 34, '#f6faff');
    circle(ctx, 96, 276, 24, '#f6faff');
    circle(ctx, 96, 250, 18, '#f6faff');
    ctx.strokeStyle = '#b8c8e6'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(96, 312, 34, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
    circle(ctx, 90, 246, 2.6, '#1a2035'); circle(ctx, 102, 246, 2.6, '#1a2035');
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath(); ctx.moveTo(96, 250); ctx.lineTo(112, 254); ctx.lineTo(96, 257); ctx.closePath(); ctx.fill();
    circle(ctx, 96, 272, 2.6, '#1a2035'); circle(ctx, 96, 284, 2.6, '#1a2035'); circle(ctx, 96, 296, 2.6, '#1a2035');
    ctx.strokeStyle = '#7a4a2a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(72, 272); ctx.lineTo(48, 258); ctx.moveTo(120, 272); ctx.lineTo(144, 256); ctx.stroke();
    // 모자 (diff 3: 모자 있음 ↔ 없음)
    if (!alt[3]) {
      ctx.fillStyle = '#1a2035';
      ctx.fillRect(77, 214, 38, 6); ctx.fillRect(84, 196, 24, 20);
      ctx.fillStyle = '#ff4d5d'; ctx.fillRect(84, 210, 24, 4);
    }

    // 썰매 (diff 4: 빨강 ↔ 초록)
    drawSleigh(ctx, 396, 304, alt[4] ? '#34c98f' : '#ff4d5d');

    // 눈송이
    for (var s = 0; s < 55; s++) {
      var fx2 = (s * 91.7 + 7) % LW, fy2 = (s * 67.1 + 13) % 360;
      ctx.fillStyle = 'rgba(255,255,255,' + (0.35 + (s % 4) * 0.15) + ')';
      ctx.beginPath(); ctx.arc(fx2, fy2, 1.2 + (s % 3) * 0.7, 0, TAU); ctx.fill();
    }
  }

  /* ── 장면 목록 (diff 좌표는 0~1 정규화) ───────── */
  var SCENES = [
    {
      name: '바닷가 마을', draw: drawSea,
      diffs: [
        { x: 380 / 480, y: 58 / 360, rx: 0.085, ry: 0.105 },   // 해 색·얼굴
        { x: 195 / 480, y: 143 / 360, rx: 0.06, ry: 0.07 },    // 보트 깃발
        { x: 150 / 480, y: 90 / 360, rx: 0.06, ry: 0.075 },    // 갈매기 한 마리 더
        { x: 352 / 480, y: 244 / 360, rx: 0.105, ry: 0.115 },  // 파라솔 줄무늬 색
        { x: 62 / 480, y: 318 / 360, rx: 0.055, ry: 0.075 }    // 불가사리 ↔ 조개
      ]
    },
    {
      name: '우주 탐험', draw: drawSpace,
      diffs: [
        { x: 48 / 480, y: 50 / 360, rx: 0.065, ry: 0.085 },    // 보름달 ↔ 초승달
        { x: 230 / 480, y: 96 / 360, rx: 0.06, ry: 0.087 },    // UFO 빔
        { x: 365 / 480, y: 122 / 360, rx: 0.13, ry: 0.165 },   // 고리 색
        { x: 173 / 480, y: 202 / 360, rx: 0.055, ry: 0.085 },  // 로켓 창문 개수
        { x: 82 / 480, y: 292 / 360, rx: 0.06, ry: 0.085 }     // 외계인
      ]
    },
    {
      name: '과일가게', draw: drawShop,
      diffs: [
        { x: 240 / 480, y: 95 / 360, rx: 0.24, ry: 0.05 },     // 차양 색
        { x: 196 / 480, y: 145 / 360, rx: 0.055, ry: 0.065 },  // 간판 아이콘
        { x: 182 / 480, y: 264 / 360, rx: 0.055, ry: 0.075 },  // 수박 색
        { x: 318 / 480, y: 210 / 360, rx: 0.06, ry: 0.07 },    // OPEN 간판
        { x: 418 / 480, y: 42 / 360, rx: 0.06, ry: 0.085 }     // 지붕 고양이
      ]
    },
    {
      name: '공원 피크닉', draw: drawPark,
      diffs: [
        { x: 352 / 480, y: 64 / 360, rx: 0.07, ry: 0.1 },      // 연 색
        { x: 60 / 480, y: 108 / 360, rx: 0.07, ry: 0.09 },     // 나무 사과
        { x: 398 / 480, y: 276 / 360, rx: 0.05, ry: 0.065 },   // 오리 한 마리 더
        { x: 222 / 480, y: 296 / 360, rx: 0.125, ry: 0.105 },  // 돗자리 색
        { x: 322 / 480, y: 288 / 360, rx: 0.055, ry: 0.08 }    // 강아지 ↔ 공
      ]
    },
    {
      name: '눈 오는 마을', draw: drawSnow,
      diffs: [
        { x: 394 / 480, y: 54 / 360, rx: 0.06, ry: 0.08 },     // 보름달 ↔ 초승달
        { x: 315 / 480, y: 90 / 360, rx: 0.06, ry: 0.085 },    // 굴뚝 연기
        { x: 331 / 480, y: 207 / 360, rx: 0.05, ry: 0.065 },   // 오른쪽 창문 불
        { x: 96 / 480, y: 212 / 360, rx: 0.055, ry: 0.07 },    // 눈사람 모자
        { x: 396 / 480, y: 306 / 360, rx: 0.08, ry: 0.09 }     // 썰매 색
      ]
    }
  ];

  Arcade.register({
    id: 'spot',
    title: '틀린그림찾기',
    emoji: '🔍',
    theme: 'spot',
    tags: ['두뇌', '관찰'],
    desc: '아기자기한 두 그림을 나란히 놓고 다른 부분 5곳을 제한 시간 안에 찾아보세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    guide:
      '<h2>게임 방법</h2>' +
      '<ul>' +
        '<li>좌우(모바일은 위아래)에 놓인 두 그림에서 <strong>서로 다른 부분 5곳</strong>을 찾아 그림을 클릭/터치하세요. 어느 쪽 그림을 눌러도 됩니다.</li>' +
        '<li>다 찾으면 <strong>STAGE CLEAR!</strong> 다음 스테이지에서는 새로운 장면(바닷가 마을 · 우주 · 과일가게 · 공원 피크닉 · 눈 오는 마을)이 나오고 제한 시간이 조금씩 줄어듭니다.</li>' +
        '<li><strong>🔍 힌트</strong> 버튼을 누르면 아직 못 찾은 곳 하나를 노란 원으로 보여 주는 대신 시간이 5초 줄어듭니다(스테이지마다 3번).</li>' +
        '<li>틀린 곳을 누르면 시간이 3초 줄어드니 신중하게! 제한 시간이 0이 되면 게임 오버입니다.</li>' +
      '</ul>' +
      '<p>찾은 곳마다 +200점, 스테이지 클리어 보너스와 남은 시간 보너스가 더해집니다. 최고 점수는 내 브라우저에만 저장됩니다.</p>',

    mount: function (root) {
      root.innerHTML =
        '<div class="game-shell sp-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🔍 틀린그림찾기</h1>' +
              '<p class="sub">두 그림에서 다른 곳 5군데를 찾아보세요!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">점수</span><span class="val" id="sp-score">0</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="sp-best">0</span></div>' +
              '<div class="pill"><span class="lbl">스테이지</span><span class="val" id="sp-stage">1</span></div>' +
              '<div class="pill"><span class="lbl">찾은 곳</span><span class="val" id="sp-found">0/5</span></div>' +
              '<div class="pill"><span class="lbl">시간</span><span class="val" id="sp-time">1:00</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="sp-root" id="sp-root">' +
            '<div class="sp-timer"><div class="sp-timer-fill" id="sp-timerfill"></div></div>' +
            '<div class="sp-pair">' +
              '<div class="sp-frame" id="sp-frame-a">' +
                '<canvas class="sp-canvas" id="sp-canvas-a" width="960" height="720" role="img" aria-label="그림 A"></canvas>' +
                '<div class="sp-layer" id="sp-layer-a"></div>' +
                '<span class="sp-tag">그림 A</span>' +
              '</div>' +
              '<div class="sp-frame" id="sp-frame-b">' +
                '<canvas class="sp-canvas" id="sp-canvas-b" width="960" height="720" role="img" aria-label="그림 B"></canvas>' +
                '<div class="sp-layer" id="sp-layer-b"></div>' +
                '<span class="sp-tag">그림 B</span>' +
              '</div>' +
            '</div>' +
            '<div class="sp-tools">' +
              '<button class="btn" type="button" id="sp-hint">🔍 힌트 (−5초) <span id="sp-hintn">3</span></button>' +
              '<button class="btn" type="button" id="sp-restart">🔄 다시 도전</button>' +
            '</div>' +
            '<p class="sp-msg" id="sp-msg">두 그림에서 다른 부분 5곳을 찾아 클릭/터치하세요!</p>' +
            '<div class="sp-banner" id="sp-banner" hidden>' +
              '<h3 id="sp-bannertitle"></h3>' +
              '<p id="sp-bannersub"></p>' +
            '</div>' +
            '<div class="result-overlay" id="sp-overlay" role="dialog" aria-label="게임 결과">' +
              '<h3 id="sp-ovtitle">GAME OVER</h3>' +
              '<p id="sp-ovsub"></p>' +
              '<div class="new-record" id="sp-newrec" hidden>🏆 새 기록!</div>' +
              '<div class="big" id="sp-ovscore">0</div>' +
              '<div class="ov-actions"><button class="btn primary" type="button" id="sp-retry">다시 도전</button></div>' +
            '</div>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var canvasA = $('sp-canvas-a'), canvasB = $('sp-canvas-b');
      var layerA = $('sp-layer-a'), layerB = $('sp-layer-b');
      var frameA = $('sp-frame-a'), frameB = $('sp-frame-b');
      var overlay = $('sp-overlay');
      var ovTitle = $('sp-ovtitle'), ovSub = $('sp-ovsub'), ovScore = $('sp-ovscore'), ovNewRec = $('sp-newrec');
      var retryBtn = $('sp-retry'), restartBtn = $('sp-restart'), hintBtn = $('sp-hint'), hintNEl = $('sp-hintn');
      var scoreEl = $('sp-score'), bestEl = $('sp-best'), stageEl = $('sp-stage'), foundEl = $('sp-found'), timeEl = $('sp-time');
      var timerFill = $('sp-timerfill'), msgEl = $('sp-msg');
      var bannerEl = $('sp-banner'), bannerTitle = $('sp-bannertitle'), bannerSub = $('sp-bannersub');

      var storedBest = Number(Arcade.storage.get(BEST_KEY, 0)) || 0;
      var state;
      var destroyed = false;
      var rafId = 0;
      var lastTs = 0;
      var ac = new AbortController();

      function newState() {
        return {
          status: 'playing',
          phase: 'play',        // play | clear | over
          phaseT: 0,
          time: 0,
          stage: 1,
          sceneIdx: 0,
          score: 0,
          best: Number(storedBest) || 0,
          found: [false, false, false, false, false],
          foundCount: 0,
          hintsLeft: 3,
          timeLeft: 60, timeMax: 60,
          hint: null,           // { idx, t }
          wrongs: []            // { el, t }
        };
      }

      function paintScenes() {
        var sc = SCENES[state.sceneIdx];
        var S = 2;
        var allFalse = [false, false, false, false, false];
        var allTrue = [true, true, true, true, true];
        [canvasA, canvasB].forEach(function (cv, i) {
          cv.width = LW * S; cv.height = LH * S;
          var c = cv.getContext('2d');
          c.setTransform(S, 0, 0, S, 0, 0);
          c.clearRect(0, 0, LW, LH);
          sc.draw(c, i === 1 ? allTrue : allFalse);
        });
      }

      function clearLayers() {
        layerA.innerHTML = '';
        layerB.innerHTML = '';
      }

      function normToStyle(d) {
        var w = (d.rx * 2 * 100).toFixed(2) + '%';
        var h = (d.ry * 2 * 100).toFixed(2) + '%';
        var left = ((d.x - d.rx) * 100).toFixed(2) + '%';
        var top = ((d.y - d.ry) * 100).toFixed(2) + '%';
        return 'left:' + left + ';top:' + top + ';width:' + w + ';height:' + h + ';';
      }

      function addFoundMarks(i) {
        var d = SCENES[state.sceneIdx].diffs[i];
        [layerA, layerB].forEach(function (layer) {
          var el = document.createElement('span');
          el.className = 'sp-mark found';
          el.setAttribute('style', normToStyle(d));
          layer.appendChild(el);
        });
      }

      function addHintMarks(i, duration) {
        var d = SCENES[state.sceneIdx].diffs[i];
        var els = [];
        [layerA, layerB].forEach(function (layer) {
          var el = document.createElement('span');
          el.className = 'sp-mark hint';
          el.setAttribute('style', normToStyle(d));
          layer.appendChild(el);
          els.push(el);
        });
        state.hint = { idx: i, t: duration, els: els };
      }

      function clearHint() {
        if (!state.hint) return;
        for (var i = 0; i < state.hint.els.length; i++) {
          var el = state.hint.els[i];
          if (el && el.parentNode) el.parentNode.removeChild(el);
        }
        state.hint = null;
      }

      function addWrongMark(layer, nx, ny) {
        var el = document.createElement('span');
        el.className = 'sp-wrong';
        el.textContent = '✕ −3초';
        el.setAttribute('style', 'left:' + (nx * 100).toFixed(2) + '%;top:' + (ny * 100).toFixed(2) + '%;');
        layer.appendChild(el);
        state.wrongs.push({ el: el, t: 0.85 });
      }

      function flashFrame(frame) {
        frame.classList.remove('shake');
        // 강제 리플로우로 애니메이션 재시작
        void frame.offsetWidth;
        frame.classList.add('shake');
      }

      function setMsg(txt, kind) {
        msgEl.textContent = txt;
        msgEl.className = 'sp-msg' + (kind ? ' ' + kind : '');
      }

      function updateFoundHud() {
        foundEl.textContent = state.foundCount + '/5';
      }

      function startStage(n) {
        state.stage = n;
        state.phase = 'play';
        state.phaseT = 0;
        state.sceneIdx = (n - 1) % SCENES.length;
        state.found = [false, false, false, false, false];
        state.foundCount = 0;
        state.hintsLeft = 3;
        state.timeMax = Math.max(36, 62 - (n - 1) * 4);
        state.timeLeft = state.timeMax;
        clearHint();
        for (var i = 0; i < state.wrongs.length; i++) {
          if (state.wrongs[i].el.parentNode) state.wrongs[i].el.parentNode.removeChild(state.wrongs[i].el);
        }
        state.wrongs = [];
        clearLayers();
        bannerEl.hidden = true;
        frameA.classList.remove('shake');
        frameB.classList.remove('shake');
        paintScenes();
        hintNEl.textContent = String(state.hintsLeft);
        hintBtn.disabled = false;
        setMsg('[' + SCENES[state.sceneIdx].name + '] 두 그림에서 다른 부분 5곳을 찾으세요!');
        updateFoundHud();
        updateHud(true);
      }

      function foundDiff(i) {
        if (state.found[i]) return;
        state.found[i] = true;
        state.foundCount++;
        state.score += 200;
        if (state.hint && state.hint.idx === i) clearHint();
        addFoundMarks(i);
        updateFoundHud();
        setMsg('찾았어요! ' + state.foundCount + '/5 · +200점', 'ok');
        if (state.foundCount >= 5) {
          stageClear();
        }
      }

      function onMiss(layer, nx, ny, frame) {
        state.timeLeft = Math.max(0, state.timeLeft - 3);
        addWrongMark(layer, nx, ny);
        flashFrame(frame);
        setMsg('앗, 다른 곳이 아니에요! −3초', 'bad');
        if (state.timeLeft <= 0) gameOver('시간 초과');
      }

      function stageClear() {
        if (state.phase !== 'play') return;
        state.phase = 'clear';
        state.phaseT = 0;
        var timeBonus = Math.floor(state.timeLeft) * 10;
        var bonus = 500 * state.stage + timeBonus;
        state.score += bonus;
        bannerTitle.textContent = 'STAGE ' + state.stage + ' CLEAR!';
        bannerSub.textContent = '보너스 +' + Arcade.fmtNumber(bonus) + '점' + (state.stage < SCENES.length ? ' · 다음 장면으로!' : ' · 다음 스테이지!');
        bannerEl.hidden = false;
        setMsg('모두 찾았다! STAGE ' + state.stage + ' CLEAR!', 'ok');
        updateHud(true);
      }

      function gameOver(reason) {
        if (state.status === 'over') return;
        state.status = 'over';
        state.phase = 'over';
        clearHint();
        var finalScore = Math.floor(state.score);
        state.score = finalScore;
        var isNew = false;
        if (finalScore > state.best) {
          state.best = finalScore;
          storedBest = finalScore;
          isNew = true;
          Arcade.storage.set(BEST_KEY, state.best);
        }
        bannerEl.hidden = true;
        ovTitle.textContent = 'GAME OVER';
        ovSub.textContent = reason + ' · 스테이지 ' + state.stage + ' 도달';
        ovScore.textContent = Arcade.fmtNumber(finalScore) + '점';
        ovNewRec.hidden = !isNew;
        overlay.classList.add('show');
        updateHud(true);
      }

      function restart() {
        state = newState();
        overlay.classList.remove('show');
        startStage(1);
        updateHud(true);
      }

      function useHint() {
        if (state.status !== 'playing' || state.phase !== 'play') return;
        if (state.hintsLeft <= 0) return;
        var pool = [];
        for (var i = 0; i < 5; i++) if (!state.found[i]) pool.push(i);
        if (!pool.length) return;
        var pick = pool[(Math.random() * pool.length) | 0];
        state.hintsLeft--;
        state.timeLeft = Math.max(0, state.timeLeft - 5);
        hintNEl.textContent = String(state.hintsLeft);
        hintBtn.disabled = state.hintsLeft <= 0;
        clearHint();
        addHintMarks(pick, 1.8);
        setMsg('힌트! 노란 원을 확인하세요 · −5초', 'info');
        if (state.timeLeft <= 0) gameOver('시간 초과');
      }

      function onPointerClick(e, canvas, layer, frame) {
        if (state.status !== 'playing' || state.phase !== 'play') return;
        var rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        var nx = (e.clientX - rect.left) / rect.width;
        var ny = (e.clientY - rect.top) / rect.height;
        var sc = SCENES[state.sceneIdx];
        for (var i = 0; i < sc.diffs.length; i++) {
          if (state.found[i]) continue;
          var d = sc.diffs[i];
          var dx = (nx - d.x) / d.rx;
          var dy = (ny - d.y) / d.ry;
          if (dx * dx + dy * dy <= 1) {
            foundDiff(i);
            return;
          }
        }
        onMiss(layer, nx, ny, frame);
      }

      canvasA.addEventListener('click', function (e) { onPointerClick(e, canvasA, layerA, frameA); }, { signal: ac.signal });
      canvasB.addEventListener('click', function (e) { onPointerClick(e, canvasB, layerB, frameB); }, { signal: ac.signal });

      hintBtn.addEventListener('click', function () { useHint(); hintBtn.blur(); }, { signal: ac.signal });
      retryBtn.addEventListener('click', function () { restart(); retryBtn.blur(); }, { signal: ac.signal });
      restartBtn.addEventListener('click', function () { restart(); restartBtn.blur(); }, { signal: ac.signal });

      function updateHud(force) {
        var scoreTxt = Arcade.fmtNumber(Math.floor(state.score));
        if (force || scoreEl.textContent !== scoreTxt) scoreEl.textContent = scoreTxt;
        var bestTxt = Arcade.fmtNumber(state.best);
        if (force || bestEl.textContent !== bestTxt) bestEl.textContent = bestTxt;
        var stTxt = String(state.stage);
        if (force || stageEl.textContent !== stTxt) stageEl.textContent = stTxt;
        var timeTxt = Arcade.fmtTime(Math.ceil(Math.max(0, state.timeLeft)));
        if (force || timeEl.textContent !== timeTxt) {
          timeEl.textContent = timeTxt;
          timeEl.style.color = state.timeLeft <= 8 ? '#ff5c7a' : '';
        }
        var pct = Math.max(0, Math.min(100, state.timeLeft / state.timeMax * 100));
        var wTxt = pct.toFixed(1) + '%';
        if (force || timerFill.style.width !== wTxt) {
          timerFill.style.width = wTxt;
          timerFill.classList.toggle('warn', pct < 45 && pct >= 22);
          timerFill.classList.toggle('danger', pct < 22);
        }
      }

      function update(dt) {
        state.time += dt;
        // 잘못 누른 표시 제거
        for (var i = state.wrongs.length - 1; i >= 0; i--) {
          var w = state.wrongs[i];
          w.t -= dt;
          if (w.t <= 0) {
            if (w.el.parentNode) w.el.parentNode.removeChild(w.el);
            state.wrongs.splice(i, 1);
          }
        }
        // 힌트 표시 제거
        if (state.hint) {
          state.hint.t -= dt;
          if (state.hint.t <= 0) clearHint();
        }
        if (state.status !== 'playing') return;
        if (state.phase === 'clear') {
          state.phaseT += dt;
          if (state.phaseT > 2.3) startStage(state.stage + 1);
          return;
        }
        state.timeLeft -= dt;
        if (state.timeLeft <= 0) {
          state.timeLeft = 0;
          gameOver('시간 초과');
        }
      }

      function frame(ts) {
        if (destroyed) return;
        if (!lastTs) lastTs = ts;
        var dt = (ts - lastTs) / 1000;
        lastTs = ts;
        if (dt > 0.1) dt = 0.1;
        if (dt < 0) dt = 0;
        update(dt);
        updateHud(false);
        rafId = window.requestAnimationFrame(frame);
      }

      // 시작
      state = newState();
      startStage(1);
      rafId = window.requestAnimationFrame(frame);

      return {
        destroy: function () {
          destroyed = true;
          if (rafId) window.cancelAnimationFrame(rafId);
          try { ac.abort(); } catch (e) {}
        }
      };
    }
  });
})();
