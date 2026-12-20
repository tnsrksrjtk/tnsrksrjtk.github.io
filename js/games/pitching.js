/* 동구 아케이드 — 게임 24: 동구 마구 스트라이크 (당점 그립 · 변화구 물리 · 타자 승부) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };

  /* ── 무대 상수 (가상 좌표 960×600) ───────────────────────────────
     투수 손(릴리스) 위치에서 먼 홈플레이트를 바라보는 1인치·어깨너머 원근 시점 —
     손 앞에서 콤팩트한 스트라이크 존과 타점 원, 꺾여 날아가는 궤적선이 선명하게 보인다 */
  var W = 960, H = 600;
  var SCENE_UP = 64;                                    // 무대(홈 스테이지·마운드·투수) 전체를 화면 위로 끌어올린 이동량
  /* ── 홈 스테이지(포수·타자·심판·홈마크) 원근 변환 ──
     포수·타자·존을 화면 위쪽(안내 배지 바로 아래)까지 끌어올리고 살짝 축소해
     투수~홈플레이트 화면 거리를 길게(원거리 시점) 만든다. 변화구 궤적이 훨씬 크게 보인다.
     old→new: nx = 480 + s*(ox-480), ny = (273+dy) + s*(oy-273) */
  var HOME_T = { s: 0.88, dy: -42, px: 480, baseOld: 273, baseNew: 231 };
  function homeNewX(ox) { return HOME_T.px + HOME_T.s * (ox - HOME_T.px); }
  function homeNewY(oy) { return HOME_T.baseNew + HOME_T.s * (oy - HOME_T.baseOld); }
  /* 스트라이크 존(포수 쪽 평면) — 원래 74×80(443..517, 164..244)을 HOME_T로 옮긴 위치 (약 65×70) */
  var ZONE = { x0: 447.4, x1: 512.6, y0: 135.1, y1: 205.5 };
  var ZCX = 480, ZCY = 170.3;
  var REL = { x: 480, y: 422 };                         // 투수 손 릴리스 지점 (시선 시작점 — 화면 아래 중앙)
  var WINDUP_T = 0.34;                                  // 와인드업 시간(초)
  var MAX_PULL = 170;                                   // 슬링샷 최대 당김(px)
  var MAX_PULL_CSS = 105;                               // 모바일·PC 공통 손가락/마우스 당김 기준(css px)
  var DT = 1 / 120;                                     // 물리 고정 스텝
  var BEST_KEY = 'best_pitching';
  var CORNER = 10.6;                                    // 코너 존 두께(px) — 존 축소 비율에 맞춤
  var MAX_OUTS = 3, MAX_RUNS = 3;
  var AIM_LIM = { x0: ZONE.x0 - 20, x1: ZONE.x1 + 20, y0: ZONE.y0 - 10, y1: ZONE.y1 + 18 };
  var BALL_R0 = 13, BALL_R1 = 4.2;
  /* ── 2단계 왕복 게이지 ──
     ① 제구력 게이지(먼저): 중앙 기준선(스윗스팟)에 딱 맞출수록 조준한 곳에 정확히 꽂히고 변화 각도도 100%,
        멀어질수록 궤적이 흔들리다가 실투(한가운데 몰림 또는 존 밖)가 된다.
     ② 스피드 게이지(이어서): 왼쪽(느리게) ↔ 오른쪽(빠르게) 완급 조절 — 누른 위치 그대로 구속이 정해지고,
        빠를수록 구질 위력(변화 폭)이 살아나고 느릴수록 변화가 약해진다.
     두 게이지 모두 예전(1.9초 왕복)보다 약 1.45~1.7배 빠르게 왕복한다 */
  var GAUGE = {
    SWEEP_T: 0.61,       // 좌→우 한 번 스윙 시간(초) — 기존 0.95의 약 1.56배 속도
    SWEEP_STEP: 0.029,   // 스테이지(이닝)가 오를수록 짧아지는 양
    SWEEP_MIN: 0.40,     // 아무리 높은 이닝이라도 이보다 빠르지는 않다 (기존 0.62의 약 1.55배 속도)
    SPEED_STEP_MUL: 0.94,// ② 스피드 게이지는 ①보다 살짝 더 빠르게
    BOLT_MUL: 0.90,      // ⚡번개 마구는 두 게이지 모두 더 쫀득하게
    PERFECT: 0.075,      // |p| ≤ PERFECT → 완벽 제구
    GOOD: 0.28,          // 약간 빗나감 — 제구가 살짝 흔들림
    WILD: 0.58,          // |p| ≥ WILD → 실투(가운데 몰림 또는 존 밖 폭투/볼)
    MAX_DEV: 15,         // 흔들림 구간에서 좌우로 밀리는 최대 px
    SPEED_W_MAX: 1.05,   // ② 스피드 게이지 오른쪽 끝 = 구종 기본 구속의 105%
    SPEED_W_MIN: 0.70    // ② 스피드 게이지 왼쪽 끝 = 구종 기본 구속의 70%
  };
  var TEAM_COLORS = ['#2f5fd0', '#d7263d', '#169155', '#7a3fd0', '#c2570c', '#0e7490'];

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function rnd(n) { var x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); }
  function rr(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }

  /* ── 야구공 실밥 곡선 (공 위 3D 곡선): 위아래에서 만나는 두 개의 C 실밥 ── */
  var SEAM_PTS = (function () {
    var pts = [], n = 160, k = 0.95;
    for (var i = 0; i <= n; i++) {
      var s = i / n, phi, x, z, sn;
      if (s <= 0.5) {
        phi = Math.PI * (s * 2);
        sn = Math.sin(k * Math.sin(phi));
        x = Math.sin(phi) * Math.cos(k * Math.sin(phi));
        z = Math.sin(phi) * sn;
      } else {
        phi = Math.PI * (2 - s * 2);
        sn = Math.sin(k * Math.sin(phi));
        x = -Math.sin(phi) * Math.cos(k * Math.sin(phi));
        z = Math.sin(phi) * sn;
      }
      pts.push([x, -Math.cos(phi), z]);
    }
    return pts;
  })();

  function qrot(q, v) {
    var qw = q[0], qx = q[1], qy = q[2], qz = q[3];
    var x = v[0], y = v[1], z = v[2];
    var tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
    return [
      x + qw * tx + (qy * tz - qz * ty),
      y + qw * ty + (qz * tx - qx * tz),
      z + qw * tz + (qx * ty - qy * tx)
    ];
  }
  function rotateBall(q, wx, wy, wz, dt) {
    var hx = wx * dt * 0.5, hy = wy * dt * 0.5, hz = wz * dt * 0.5;
    var qw = q[0], qx = q[1], qy = q[2], qz = q[3];
    var nw = -hx * qx - hy * qy - hz * qz;
    var nx = qw * hx + hy * qz - hz * qy;
    var ny = qw * hy + hz * qx - hx * qz;
    var nz = qw * hz + hx * qy - hy * qx;
    qw += nw; qx += nx; qy += ny; qz += nz;
    var m = Math.sqrt(qw * qw + qx * qx + qy * qy + qz * qz) || 1;
    q[0] = qw / m; q[1] = qx / m; q[2] = qy / m; q[3] = qz / m;
  }

  /* ── 야구공 그리기 (빨간 실밥이 회전 방향대로 흐른다) ─────────────── */
  function drawBaseball(c, cx, cy, R, q) {
    var g = c.createRadialGradient(cx - R * 0.36, cy - R * 0.42, R * 0.1, cx, cy, R * 1.05);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.62, '#f4f6fb'); g.addColorStop(1, '#b3bdd4');
    c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.fillStyle = g; c.fill();
    c.save();
    c.beginPath(); c.arc(cx, cy, R - 0.6, 0, Math.PI * 2); c.clip();
    // 실밥 선
    var prev = null, i;
    for (i = 0; i < SEAM_PTS.length; i++) {
      var p = qrot(q, SEAM_PTS[i]);
      var vis = p[2] > 0.02;
      var X = cx + p[0] * R, Y = cy + p[1] * R;
      if (vis && prev && prev.vis) {
        var fade = clamp((Math.min(p[2], prev.z) - 0.02) / 0.3, 0.22, 1);
        c.globalAlpha = fade;
        c.strokeStyle = '#d92038';
        c.lineWidth = Math.max(1.1, R * 0.075);
        c.lineCap = 'round';
        c.beginPath(); c.moveTo(prev.X, prev.Y); c.lineTo(X, Y); c.stroke();
      }
      prev = { vis: vis, X: X, Y: Y, z: p[2] };
    }
    // 바늘땀 (짧은 수직 실밥)
    c.globalAlpha = 1;
    for (var j = 0; j < SEAM_PTS.length - 2; j += 4) {
      var p2 = qrot(q, SEAM_PTS[j]);
      if (p2[2] <= 0.07) continue;
      var p3 = qrot(q, SEAM_PTS[j + 2]);
      var X2 = cx + p2[0] * R, Y2 = cy + p2[1] * R;
      var tx = (cx + p3[0] * R) - X2, ty = (cy + p3[1] * R) - Y2;
      var tl = Math.sqrt(tx * tx + ty * ty) || 1;
      var nx = -ty / tl, ny = tx / tl;
      var sl = Math.max(1.3, R * 0.13);
      c.globalAlpha = clamp((p2[2] - 0.05) / 0.35, 0.3, 1);
      c.strokeStyle = '#e2233a';
      c.lineWidth = Math.max(1, R * 0.055);
      c.beginPath();
      c.moveTo(X2 - nx * sl, Y2 - ny * sl); c.lineTo(X2 + nx * sl, Y2 + ny * sl);
      c.stroke();
    }
    c.globalAlpha = 1;
    // 광택
    var hg = c.createRadialGradient(cx - R * 0.4, cy - R * 0.46, 1, cx - R * 0.38, cy - R * 0.44, R * 0.62);
    hg.addColorStop(0, 'rgba(255,255,255,.8)'); hg.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = hg; c.beginPath(); c.arc(cx - R * 0.34, cy - R * 0.38, R * 0.52, 0, Math.PI * 2); c.fill();
    c.restore();
    c.lineWidth = Math.max(1.4, R * 0.08); c.strokeStyle = 'rgba(28,34,88,.55)';
    c.beginPath(); c.arc(cx, cy, R - 0.5, 0, Math.PI * 2); c.stroke();
  }

  /* ── 구종(당점) 정의와 분류 ───────────────────────────────────────
     당점 오른쪽(+, 시계 회전) → 슬라이더(오른쪽 꺾임)
     당점 왼쪽(−, 반시계 회전) → 커브(왼쪽 꺾임) · 아래 → 포크볼 · 위 → 체인지업 · 중앙 → 포심 직구
     late = 꺾임이 몰리는 정도(클수록 마지막 1/3에서 확 꺾이는 late break)
     fx = 궤적 잔상 연출 — flame(불꽃) · blade(노란 날카로운 선) · arc(파란 큰 호) · dive(초록 급강하) · fade(분홍 완급) */
  var PITCHES = {
    fastball: { id: 'fastball', name: '포심 직구', color: '#ff9a5a', accent: '#fff3d0', fx: 'flame', baseT: 0.50, baseKmh: 156, late: 1.6,
      desc: '강속구! 거의 직진(살짝 뜸) — 가운데로 몰리면 장타 위험!' },
    slider: { id: 'slider', name: '슬라이더', color: '#ffe14d', accent: '#fffbe0', fx: 'blade', baseT: 0.60, baseKmh: 139, late: 2.7,
      desc: '오른쪽으로 크게 휘었다가 날카롭게 떨어지는 변화구.' },
    curve: { id: 'curve', name: '커브', color: '#5aa8ff', accent: '#d6f0ff', fx: 'arc', baseT: 0.78, baseKmh: 121, late: 3.1,
      desc: '왼쪽으로 크게 휘며 홈 앞에서 뚝 떨어지는 느린 변화구.' },
    fork: { id: 'fork', name: '포크볼', color: '#7dffa8', accent: '#e4ffec', fx: 'dive', baseT: 0.64, baseKmh: 131, late: 5.8,
      desc: '홈 앞에서 뚝 떨어지는 급강하 드롭볼 — 떨어지면 볼 위험!' },
    changeup: { id: 'changeup', name: '체인지업', color: '#ff9ad5', accent: '#ffe6f6', fx: 'fade', baseT: 0.74, baseKmh: 127, late: 2.6,
      desc: '느려서 타이밍을 빼앗는 완급구 — 살짝 떨어지며 흐른다.' }
  };

  function classifyPitch(spin) {
    var sx = spin.x, sy = spin.y;
    var mag = Math.sqrt(sx * sx + sy * sy);
    if (mag < 0.25) return 'fastball';
    if (Math.abs(sx) >= Math.abs(sy)) return sx > 0 ? 'slider' : 'curve';
    return sy > 0 ? 'fork' : 'changeup';
  }

  /* 당점·파워·바람 → 궤적 모델
     (bx, by) = 공이 궤적에서 확 꺾이는 최대 변화량 — 공은 조준점(최종 도착점)을 향해
     처음엔 (조준점 − 변화벡터) 쪽으로 나아가다가 마지막 1/3에서 (bx, by)만큼 확 휘어 조준점에 꽂힌다.
     변화량을 대폭 키워(구종별 약 2.5~3배 + 마지막 1/3에 몰리는 late break) 커브·슬라이더·포크볼이 화면에서 한눈에 휘어 보이게 한다 */
  function pitchModel(spin, power, wind) {
    var type = classifyPitch(spin);
    var def = PITCHES[type];
    var sx = spin.x, sy = spin.y;
    var wl = wind ? (wind.lvl || 0) * (wind.dir || 0) : 0;
    var bx = sx * 96 + wl * 6;
    var vert = 0;
    if (sy > 0) vert += sy * 122; else vert += (-sy) * 52;
    if (sx > 0) vert += sx * 24; else if (sx < 0) vert += (-sx) * 48;
    var by = -10 + vert;                      // 기본 포심 직구: 살짝 뜨는 −10px
    var mag = Math.sqrt(sx * sx + sy * sy);
    var diag = Math.min(Math.abs(sx), Math.abs(sy));
    // 대각선 끝(두 회전을 섞은 코너 — 예: 왼쪽+아래 = 크게 휘며 뚝 떨어지는 커브)까지 꼭 끌면 '번개 마구'
    // 꺾임 12% 증폭 + 무지개 번개 잔상
    var bolt = (type !== 'fastball' && mag >= 0.90 && diag >= 0.42);
    if (bolt) { bx *= 1.12; by = -10 + (by + 10) * 1.12; }
    /* 홈플레이트를 위로 멀리 옮긴 만큼 변화 폭을 약 18% 키워 궤적이 크게 휘어 보이게 한다 */
    bx = clamp(bx * 1.18, -158, 158);
    by = clamp(-10 + (by + 10) * 1.18, -34, 168);
    var pw = clamp(power, 20, 100);
    var T = def.baseT * (1.45 - 0.45 * (pw / 100));
    var kmh = Math.round(def.baseKmh * (0.78 + 0.22 * (pw / 100)));
    return {
      type: type, def: def, name: def.name, color: def.color, accent: def.accent || '#ffffff', fxStyle: def.fx || 'line',
      sx: sx, sy: sy, bx: bx, by: by, late: def.late, bolt: bolt,
      T: T, kmh: kmh, power: pw, wind: wl
    };
  }
  /* 공의 원근 반지름 — 손 앞은 크게, 먼 포수 미트 앞은 작게 */
  function ballRAt(u) {
    u = clamp(u, 0, 1);
    return BALL_R0 * Math.pow(BALL_R1 / BALL_R0, Math.pow(u, 0.85));
  }
  /* 포수 미트가 따라가는 위치 (원근에 맞춰 축소된 범위 — 미트는 존보다 포수 쪽이라 살짝 아래·안쪽) */
  function catcherMittPos(fx, fy) {
    return {
      x: clamp(480 + (fx - 480) * 0.62, ZONE.x0 + 6, ZONE.x1 - 6),
      y: clamp(ZCY + 8 + (fy - ZCY) * 0.70, ZONE.y0 + 12, ZONE.y1 + 2)
    };
  }
  /* ── 전경 투수(등번호 24) 투구 동작 키프레임 ──
     wind: 세트 → 다리(무릎)를 높이 들어올리는 와인드업 → 글러브와 공이 갈라지며 팔을 뒤로
           → 상체를 비틀어 뒤로 젖힌 코킹 정점 → 팔을 위에서 앞으로 채찍처럼 뿌려 릴리스
     follow: 릴리스 → 팔이 몸 앞을 가로질러 왼쪽 아래로 크게 휘둘러지는 풀 팔로우 스루
     행: [진행도, rockDx, rockDy, tilt, twist, handX, handY, elbX, elbY, gloveX, gloveY, gelbX, gelbY, legLift] */
  var WIND_KEYS = [
    [0.00,   0,    0,  0.000,  0.00, 480, 422, 560, 464, 448, 429, 434, 450, 0.00],
    [0.20,   7,   -7,  0.030, -0.05, 486, 416, 566, 456, 452, 414, 438, 440, 0.55],
    [0.36,  12,  -13,  0.055, -0.10, 490, 410, 570, 450, 456, 388, 440, 422, 1.00],
    [0.52,   6,   -7,  0.030, -0.16, 574, 448, 648, 474, 452, 384, 438, 416, 0.50],
    [0.66,   0,   -4,  0.020,  0.36, 626, 314, 672, 388, 448, 386, 436, 414, 0.00],
    [0.78,  -2,   -5,  0.030,  0.44, 616, 292, 674, 380, 448, 390, 436, 416, 0.00],
    [0.88,  -8,   -3, -0.030,  0.14, 556, 328, 636, 350, 444, 410, 436, 422, 0.00],
    [1.00, -12,    0, -0.100, -0.30, 480, 422, 543, 357, 436, 432, 434, 438, 0.00]
  ];
  var FOLLOW_KEYS = [
    [0.00, -12,    0, -0.100, -0.30, 480, 422, 543, 357, 436, 432, 434, 438, 0.00],
    [0.40, -15,    7, -0.150, -0.62, 440, 464, 514, 414, 428, 446, 432, 444, 0.00],
    [1.00, -12,   12, -0.110, -0.55, 408, 482, 486, 468, 424, 456, 430, 452, 0.00]
  ];
  function poseLerp(keys, p) {
    p = clamp(p, 0, 1);
    var i = 0;
    while (i < keys.length - 2 && p > keys[i + 1][0]) i++;
    var a = keys[i], b = keys[i + 1];
    var t = clamp((p - a[0]) / (b[0] - a[0] || 1), 0, 1);
    t = t * t * (3 - 2 * t);
    var v = [];
    for (var k = 1; k < a.length; k++) v.push(a[k] + (b[k] - a[k]) * t);
    return { rockDx: v[0], rockDy: v[1], tilt: v[2], twist: v[3], handX: v[4], handY: v[5], elbX: v[6], elbY: v[7],
      gloveX: v[8], gloveY: v[9], gelbX: v[10], gelbY: v[11], legLift: v[12] };
  }
  function windPose(w) { return poseLerp(WIND_KEYS, w); }
  function followPose(k) { return poseLerp(FOLLOW_KEYS, k); }

  /* 와인드업 중 투수 손(공) 위치 — 세트 → 뒤로 돌았다가 위로 코킹 → 앞으로 채찍처럼 릴리스 */
  function windupHand(t, tm) {
    var w = clamp(t / WINDUP_T, 0, 1);
    var p = windPose(w);
    var bob = Math.sin((tm || 0) * 1.7) * 1.4 * 1.2;
    return { x: p.handX, y: p.handY + bob, w: w };
  }
  /* 궤적선 점 목록 (릴리스 → 홈플레이트) — 휘어지는 궤적을 선명하게 그린다 */
  function pathPoints(m, aim, fromU, toU, n) {
    var pts = [], i;
    for (i = 0; i <= n; i++) {
      var u = fromU + (toU - fromU) * (i / n);
      var p = ballPosAt(m, aim, u);
      pts.push(p);
    }
    return pts;
  }
  function strokePath(c, pts, color, width, alpha) {
    if (pts.length < 2) return;
    c.save();
    c.globalAlpha = alpha;
    c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(pts[0].x, pts[0].y);
    for (var i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y);
    c.stroke();
    c.restore();
  }

  /* 화면상 회전 각속도 (y 아래 +, z 시점쪽 +): 슬라이더 오른쪽=시계(+wz) · 커브 왼쪽=반시계(−wz) */
  function spinRates(spin, type) {
    switch (type) {
      case 'fastball': return { wx: -26, wz: 0 };   // 백스핀: 앞면이 아래로 흐르며 뜨는 기세
      case 'slider': return { wx: 3, wz: 24 };      // 시계 방향
      case 'curve': return { wx: 5, wz: -22 };      // 반시계 방향
      case 'fork': return { wx: 22, wz: 0 };        // 톱스핀: 앞면이 위로 → 뚝 떨어짐
      case 'changeup': return { wx: -15, wz: 0 };   // 느린 백스핀
    }
    return { wx: 0, wz: 0 };
  }

  /* 공 위치 (u: 0=릴리스 → 1=조준점). 직선(REL→조준점) 위에 변화 성분 (u^late − u)를 더한다 —
     u=0과 u=1에서 0이 되어 공은 정확히 조준점에 꽂히고, 초반엔 (조준점 − 변화벡터) 쪽으로 나아가다
     마지막 1/3에서 변화벡터만큼 확 휘어 들어온다(late break) */
  function ballPosAt(m, aim, u) {
    u = clamp(u, 0, 1);
    var e = Math.pow(u, m.late) - u;
    return {
      x: REL.x + (aim.x - REL.x) * u + m.bx * e,
      y: REL.y + (aim.y - REL.y) * u + m.by * e
    };
  }

  /* ── 타자 유형·능력치 ─────────────────────────────────────────── */
  function stageSkill(stage) {
    var s = Math.max(0, stage - 1);
    return {
      eye: clamp(0.28 + 0.070 * s, 0.28, 0.93),       // 선구안: 높을수록 볼을 잘 고른다
      contact: clamp(0.30 + 0.065 * s, 0.30, 0.90),   // 정확도: 높을수록 헛스윙이 적다
      power: clamp(0.22 + 0.060 * s, 0.22, 0.88)      // 장타력: 높을수록 안타·홈런이 많다
    };
  }
  var ARCH = [
    { id: 'balanced', name: '균형형', desc: '무난한 타자예요. 코너 변화구로 승부하세요.', eye: 0, contact: 0, power: 0, firstSwing: 0 },
    { id: 'power', name: '파워히터', desc: '가운데 직구·높은 공에 강해요! 변화구로 코너를 찌르세요.', eye: -0.05, contact: -0.05, power: 0.15, firstSwing: 0.03 },
    { id: 'contact', name: '교타자', desc: '공에 잘 맞혀요. 변화구와 코너 승부가 약점이에요.', eye: 0.0, contact: 0.11, power: -0.10, firstSwing: 0 },
    { id: 'eye', name: '선구안형', desc: '볼을 잘 골라요. 존 안 코너로 변화구를 던지세요.', eye: 0.15, contact: 0.02, power: -0.05, firstSwing: -0.05 },
    { id: 'first', name: '초구 공략형', desc: '첫 공부터 노려요. 초구 변화구·코너로 빼앗으세요.', eye: -0.04, contact: 0.02, power: 0.04, firstSwing: 0.15 },
    { id: 'chase', name: '변화구 약점형', desc: '변화구에 헛스윙이 많아요. 완급 조절로 삼진을 잡으세요.', eye: -0.07, contact: -0.04, power: 0.0, firstSwing: 0.02 }
  ];
  function makeBatter(stage, num, r) {
    r = r || Math.random;
    var sk = stageSkill(stage);
    var idx;
    if (stage <= 1) idx = r() < 0.5 ? 0 : (r() < 0.5 ? 1 : 2);
    else idx = Math.floor(r() * ARCH.length);
    if (idx < 0 || idx >= ARCH.length) idx = 0;
    var a = ARCH[idx];
    return {
      num: num, id: a.id, arch: a.name, desc: a.desc,
      eye: clamp(sk.eye + a.eye, 0.05, 0.95),
      contact: clamp(sk.contact + a.contact, 0.05, 0.95),
      power: clamp(sk.power + a.power, 0.05, 0.95),
      firstSwing: a.firstSwing
    };
  }

  /* ── 승부 판정 엔진 (순수 함수) ──────────────────────────────────
     결과: called(루킹 스트라이크) · ball · swingmiss(헛스윙) ·
           foul · out(범타) · hit(안타) · homerun */
  function judgePitch(m, aim, count, batter, rng) {
    rng = rng || Math.random;
    var fx = aim.x, fy = aim.y;               // 변화구도 조준점(최종 도착점)에 정확히 꽂힌다
    var dxOut = Math.max(0, ZONE.x0 - fx, fx - ZONE.x1);
    var dyOut = Math.max(0, ZONE.y0 - fy, fy - ZONE.y1);
    var outDist = Math.sqrt(dxOut * dxOut + dyOut * dyOut);
    var inZone = outDist <= 0.5;
    var edge = inZone ? Math.min(fx - ZONE.x0, ZONE.x1 - fx, fy - ZONE.y0, ZONE.y1 - fy) : 0;
    var corner = inZone && edge <= CORNER;
    var centerFrac = clamp((edge - CORNER) / 26, 0, 1);
    // 타자가 속는 정도(타이밍·구질 읽기)
    var D = 0;
    D += ({ fastball: 0, slider: 0.20, curve: 0.32, fork: 0.36, changeup: 0.42 })[m.type] || 0;
    D += Math.min(0.22, (Math.abs(m.bx) + Math.max(0, m.by)) / 400);
    D += (inZone ? (1 - centerFrac) : 1) * 0.14;
    if (m.type === 'fastball') D -= centerFrac * 0.22;
    // ② 스피드 게이지 완급 효과 — 느리게 던지면 타이밍을 빼앗고, 빠르게 던지면 속도로 압도한다
    if (m.speedRatio) {
      D += clamp((0.86 - m.speedRatio) * 1.1, 0, 0.22);   // 느린 완급구 보너스 (최대 +0.22)
      D += clamp((m.speedRatio - 0.95) * 1.2, 0, 0.12);   // 강속구 보너스 (최대 +0.12)
    }
    D = clamp(D, 0, 1);

    var pSwing, distNorm;
    if (inZone) {
      pSwing = 0.94 - 0.30 * D - 0.10 * (batter.eye - 0.5);
      if (count.strikes === 0) pSwing += batter.firstSwing;
      if (count.strikes === 2) pSwing += 0.08;
      pSwing = clamp(pSwing, 0.30, 0.98);
    } else {
      distNorm = Math.min(1.6, outDist / 24);
      pSwing = (1 - batter.eye) * (count.strikes === 2 ? 0.62 : 0.20) * Math.exp(-1.6 * distNorm);
      if (count.strikes === 0) pSwing += batter.firstSwing * 0.3 * Math.exp(-1.4 * distNorm);
      pSwing = clamp(pSwing, 0, 0.55);
    }
    var base = {
      final: { x: fx, y: fy }, inZone: inZone, outDist: outDist, edge: edge, corner: corner,
      centerFrac: centerFrac, deception: D, pSwing: pSwing, wild: m.wild || null, gaugeErr: m.gaugeErr, gaugeGrade: m.gaugeGrade || null
    };
    if (rng() >= pSwing) {
      base.swing = false;
      base.outcome = inZone ? 'called' : 'ball';
      return base;
    }
    base.swing = true;
    var pContact;
    if (inZone) {
      pContact = clamp(0.90 - 0.62 * D - 0.22 * batter.contact, 0.10, 0.93);
    } else {
      distNorm = Math.min(1.5, outDist / 24);
      pContact = clamp(0.42 - 0.24 * D - 0.16 * distNorm - 0.10 * batter.contact, 0.04, 0.42);
    }
    base.pContact = pContact;
    if (rng() >= pContact) { base.outcome = 'swingmiss'; base.contact = false; return base; }
    base.contact = true;
    var solid;
    if (inZone) {
      solid = 0.02 + 0.30 * centerFrac * (0.6 + batter.power) + 0.20 * batter.power - 0.55 * D +
        (m.type === 'fastball' ? 0.10 : 0) + (m.kmh >= 140 ? 0.05 : 0);
      if (m.wild === 'middle') solid += 0.14;   // 실투! 가운데 몰리면 장타·홈런 확률이 확 올라간다
    } else {
      solid = 0.10 * batter.power - 0.20 * D;
    }
    solid = clamp(solid, 0, 0.90);
    base.solid = solid;
    if (rng() < solid) {
      var hrP = clamp(0.10 + 0.45 * batter.power + 0.15 * centerFrac - 0.25 * D +
        (m.kmh >= 140 ? 0.05 : 0) - (inZone ? 0 : 0.25) + (m.wild === 'middle' ? 0.16 : 0), 0.02, 0.90);
      base.hrP = hrP;
      base.outcome = rng() < hrP ? 'homerun' : 'hit';
      base.hard = true;
      return base;
    }
    var foulP = inZone ? clamp(0.48 + 0.30 * D - 0.15 * batter.contact + (count.strikes === 2 ? 0.08 : 0), 0.2, 0.85) : 0.74;
    base.foulP = foulP;
    if (rng() < foulP) { base.outcome = 'foul'; return base; }
    var bloopP = clamp(0.05 + 0.10 * batter.contact, 0.03, 0.18);
    base.outcome = rng() < bloopP ? 'hit' : 'out';
    base.hard = false;
    return base;
  }

  /* ── 스타일 주입 (다른 파일 css/style.css를 건드리지 않는다) ───── */
  function injectStyle() {
    if (typeof document === 'undefined' || document.getElementById('pt-style')) return;
    var s = document.createElement('style');
    s.id = 'pt-style';
    s.textContent = [
      '.theme-pitching{background:radial-gradient(circle at 50% 42%, #d5e2ff 0%, #3f62d8 46%, #0c1240 100%)}',
      '.pt-root{width:100%;display:flex;flex-direction:column;align-items:center;gap:12px}',
      '.pt-stage-wrap{position:relative;width:100%;max-width:960px;aspect-ratio:960/600;border-radius:14px;overflow:hidden;border:4px solid #0c1240;box-shadow:0 0 0 2px rgba(140,170,255,.35),0 16px 32px rgba(0,0,0,.45);background:#0b1020;touch-action:none}',
      '.pt-canvas{width:100%;height:100%;display:block;touch-action:none;cursor:crosshair}',
      '.pt-stage-wrap .ac-banner{top:16%;font-size:clamp(18px,3.2vw,32px);letter-spacing:.03em}',
      '.pt-stage-wrap .result-overlay{border-radius:12px}',
      '.pt-controls{width:100%;max-width:960px;display:flex;flex-direction:column;gap:8px;align-items:stretch}',
      '.pt-spinhead{display:flex;flex-direction:column;gap:2px;align-items:center;text-align:center}',
      '.pt-lbl{font-size:11px;font-weight:900;color:#c8d4ff;letter-spacing:.03em;font-family:var(--mono)}',
      '.pt-lbl small{font-weight:700;color:#8fa2da;font-size:10px}',
      '.pt-spininfo{font-size:11.5px;font-weight:800;color:#ffe27a;min-height:16px;line-height:1.4;word-break:keep-all}',
      '.pt-spinrow{display:flex;justify-content:center}',
      '.pt-spinwrap{display:flex;flex-direction:column;align-items:center;gap:3px}',
      '.pt-spin{width:150px;height:150px;display:block;touch-action:none;cursor:pointer;border-radius:50%}',
      '.pt-spinlegend{font-size:10px;font-weight:700;color:#a9b8ec;text-align:center}',
      '.pt-pitchchip{padding:6px 10px;border-radius:10px;background:rgba(24,34,90,.85);border:1.5px solid rgba(255,226,122,.42);font-size:12px;font-weight:900;color:#fff;text-align:center;line-height:1.4;word-break:keep-all}',
      '.pt-powerwrap{display:flex;flex-direction:column;gap:4px}',
      '.pt-power{width:100%;height:30px;accent-color:#ffc83d;cursor:pointer}',
      '.pt-btns{display:flex;gap:6px}',
      '.pt-shoot{flex:2 1 0;min-height:48px;border-radius:12px;font-size:14.5px}',
      '.pt-shoot.gauge-on{background:linear-gradient(180deg,#ffe27a,#ff9f1c)!important;color:#3a1c00!important;box-shadow:0 0 0 3px rgba(255,226,122,.6),0 4px 0 #9a5600!important;animation:ptGaugePulse .42s ease-in-out infinite alternate}',
      '@keyframes ptGaugePulse{from{transform:scale(1)}to{transform:scale(1.04)}}',
      '.pt-reset-spin{flex:1 1 0;min-height:48px;border-radius:12px;font-size:12px;padding:6px 8px}',
      '.pt-scout{padding:7px 10px;border-radius:10px;background:rgba(24,34,90,.85);border:1.5px solid rgba(125,243,255,.3);font-size:11.5px;font-weight:800;color:#cfe0ff;text-align:left;line-height:1.5;word-break:keep-all}',
      '.pt-scout b{color:#ffb15a}',
      '.pt-wind{padding:6px 10px;border-radius:10px;background:rgba(24,34,90,.85);border:1.5px solid rgba(125,243,255,.3);font-size:11.5px;font-weight:800;color:#cfe0ff;text-align:center;line-height:1.45}',
      '.pt-rule{margin:0;padding:6px 10px;border-radius:10px;background:rgba(24,34,90,.85);border:1.5px solid rgba(125,243,255,.3);font-size:11px;font-weight:800;color:#cfe0ff;text-align:left;line-height:1.5;word-break:keep-all}',
      '.pt-rule b{color:#ffe27a}',
      '.pt-modes{display:flex;gap:6px}',
      '.pt-modes .btn{flex:1 1 auto;min-height:44px;font-size:12.5px}',
      '.pt-hint{margin:0;font-size:12.5px;color:#d5defa;text-align:center;line-height:1.7;max-width:960px}',
      '.pt-hint b{color:#ffe27a}',
      'body.in-game .pt-stage-wrap{max-width:min(100%, calc((100dvh - 400px) * 1.6))}',
      '#game-view:fullscreen .pt-stage-wrap,body.game-zoomed .pt-stage-wrap{max-width:min(100%, calc((100dvh - 250px) * 1.6))}',
      '@media (max-width:680px){',
      '  body.in-game .pt-stage-wrap{max-width:min(100%, max(220px, calc((100dvh - 370px) * 1.6)))}',
      '  #game-view:fullscreen .pt-stage-wrap,body.game-zoomed .pt-stage-wrap{max-width:min(100%, max(220px, calc((100dvh - 360px) * 1.6)))}',
      '  .pt-spin{width:132px;height:132px}',
      '  .pt-hint{font-size:11.5px;line-height:1.6}',
      '  .pt-rule{font-size:10.5px;padding:6px 8px}',
      '  .pt-wind{font-size:10.5px}',
      '  .pt-scout{font-size:10.5px}',
      '}',
      '@media (max-width:859px) and (orientation:landscape){',
      '  body.in-game .pt-stage-wrap{max-width:100%}',
      '  body.game-zoomed .pt-stage-wrap,#game-view:fullscreen .pt-stage-wrap{max-width:min(100%, max(220px, calc((100dvh - 150px) * 1.6)))}',
      '}',
      '@media (max-width:859px) and (orientation:portrait){',
      '  body.in-game .pt-stage-wrap{max-width:min(100%, max(240px, calc((100dvh - 390px) * 1.6)))}',
      '  body.game-zoomed .pt-stage-wrap,#game-view:fullscreen .pt-stage-wrap{max-width:min(100%, max(230px, calc((100dvh - 190px) * 1.6)))}',
      '}',
      '@media (min-width:860px){',
      '  body.in-game .pt-root{display:grid;grid-template-columns:minmax(0,1fr) clamp(250px,22vw,340px);grid-template-rows:auto auto auto auto auto auto;align-content:start;align-items:start;gap:9px 14px;width:100%;max-width:none;margin:0}',
      '  body.in-game .pt-stage-wrap{grid-column:1;grid-row:1 / span 6;margin:0 auto;max-width:min(100%,calc((100dvh - 190px) * 1.6))}',
      '  body.in-game .pt-controls{grid-column:2;grid-row:1;width:100%;max-width:none;background:rgba(9,15,45,.55);border:2px solid rgba(140,170,255,.3);border-radius:14px;padding:9px 10px;box-shadow:inset 0 1px 0 rgba(160,200,255,.16);gap:6px}',
      '  body.in-game .pt-spin{width:132px;height:132px}',
      '  body.in-game .pt-shoot{min-height:42px;font-size:13.5px}',
      '  body.in-game .pt-reset-spin{min-height:42px;font-size:11.5px}',
      '  body.in-game .pt-modes .btn{min-height:38px;font-size:12px}',
      '  body.in-game .pt-hint{grid-column:2;grid-row:2;max-width:none;width:100%;text-align:left;font-size:11.5px;line-height:1.55;color:#dbe4ff;background:rgba(255,255,255,.06);border:1px dashed rgba(160,190,255,.4);border-radius:12px;padding:7px 10px;margin:0}',
      '  body.in-game .pt-root > #game-guide.one-line{grid-column:2;grid-row:6;max-width:none;width:100%;margin:0;padding:7px 10px;background:rgba(9,15,45,.55);border:1.5px dashed rgba(160,190,255,.42);border-radius:12px;box-shadow:none;color:#dbe4ff;font-size:11px;font-weight:800;line-height:1.5;justify-content:flex-start;text-align:left}',
      '  body.in-game #game-view:has(.pt-root){--game-w:calc((100dvh - 190px) * 1.6 + clamp(250px,22vw,340px) + 14px)}',
      '  body.in-game.game-zoomed .pt-root > #game-guide.one-line,',
      '  body.in-game #game-view:fullscreen .pt-root > #game-guide.one-line{grid-column:2;grid-row:6;margin:0;padding:5px 9px;font-size:10.5px;justify-content:flex-start;text-align:left}',
      '}',
      '@media (min-width:860px) and (max-height:820px){',
      '  body.in-game .pt-spin{width:116px;height:116px}',
      '  body.in-game .pt-controls{gap:5px;padding:7px 9px}',
      '  body.in-game .pt-scout{font-size:10.5px;padding:5px 8px}',
      '  body.in-game .pt-rule{font-size:10px;padding:5px 8px}',
      '}'
    ].join('\n');
    document.head.appendChild(s);
  }

  Arcade.register({
    id: 'pitching',
    title: '동구 마구 스트라이크',
    emoji: '🥎',
    theme: 'pitching',
    tags: ['야구', '스포츠', '투수'],
    desc: '당점 패드로 포심·슬라이더·커브·포크볼·체인지업을 고르고, 스트라이크 존을 클릭해 조준한 뒤 공을 당겨 놓아 투구 시작! ① 제구력 게이지를 중앙 기준선에 맞춰 Space → 이어서 ② 스피드 게이지를 왼쪽(느리게)~오른쪽(빠르게) 원하는 구속에서 Space! 제구가 어긋나면 실투, 스피드를 낮추면 완급구가 된다. 코너 변화구로 헛스윙·루킹 삼진을 잡으세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return v === null || v === undefined ? '-' : Arcade.fmtNumber(v) + '점'; },
    controls: '스트라이크 존 클릭·드래그로 코스 조준 · 공을 당겨 놓거나 톡 탭 → ① 제구력 게이지 Space → ② 스피드 게이지 Space · ←→↑↓ 조준 · W/S 파워 · 당점 패드로 구종',

    mount: function (root) {
      injectStyle();
      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🥎 동구 마구 스트라이크</h1>' +
              '<p class="sub">구종과 코스를 고르고, ① 제구력 → ② 스피드 게이지를 차례로 맞춰 완벽 제구로 삼진을 잡으세요!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">점수</span><span class="val" id="pt-score">0</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="pt-best">0</span></div>' +
              '<div class="pill"><span class="lbl">이닝</span><span class="val" id="pt-stage">1</span></div>' +
              '<div class="pill"><span class="lbl">볼카운트</span><span class="val" id="pt-count">0-0</span></div>' +
              '<div class="pill"><span class="lbl">아웃</span><span class="val" id="pt-outs">0/3</span></div>' +
              '<div class="pill"><span class="lbl">실점</span><span class="val" id="pt-runs">0/3</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="pt-root">' +
            '<div class="pt-stage-wrap">' +
              '<canvas class="pt-canvas" id="pt-canvas" width="' + W + '" height="' + H + '" role="img" aria-label="동구 마구 스트라이크 게임 화면 — 투수가 당점과 코스로 투구"></canvas>' +
              '<div class="ac-banner" id="pt-banner" aria-live="polite"></div>' +
              '<div class="result-overlay" id="pt-overlay" role="dialog" aria-label="게임 결과">' +
                '<h3 id="pt-ovtitle"></h3>' +
                '<p id="pt-ovsub"></p>' +
                '<div class="new-record" id="pt-newrec" hidden></div>' +
                '<div class="ov-actions"><button class="btn primary" type="button" id="pt-retry">다시 도전</button></div>' +
              '</div>' +
            '</div>' +
            '<div class="pt-controls">' +
              '<div class="pt-spinhead">' +
                '<span class="pt-lbl">🎯 당점 패드 <small>공을 쥐는 지점</small></span>' +
                '<span class="pt-spininfo" id="pt-spininfo">중앙 · 포심 직구</span>' +
              '</div>' +
              '<div class="pt-spinrow">' +
                '<div class="pt-spinwrap">' +
                  '<canvas class="pt-spin" id="pt-spin" width="150" height="150" role="img" aria-label="야구공 당점(그립 회전) 조절 패드"></canvas>' +
                  '<span class="pt-spinlegend">위 체인지업 · 아래 포크볼 · 좌 커브 · 우 슬라이더 · 대각선 끝 ⚡번개 마구</span>' +
                '</div>' +
              '</div>' +
              '<div class="pt-pitchchip" id="pt-pitchchip">● 포심 직구 · 142km/h · 직진</div>' +
              '<div class="pt-powerwrap">' +
                '<label class="pt-lbl" for="pt-power">파워 <span id="pt-powval">60%</span></label>' +
                '<input class="pt-power" id="pt-power" type="range" min="20" max="100" step="5" value="60" />' +
              '</div>' +
              '<div class="pt-btns">' +
                '<button class="btn primary pt-shoot" type="button" id="pt-shoot">⚾ 투구! (Space)</button>' +                '<button class="btn pt-reset-spin" type="button" id="pt-reset-spin">당점 초기화</button>' +
              '</div>' +
              '<div class="pt-scout" id="pt-scout">🕵️ 타자 정보</div>' +
              '<div class="pt-wind" id="pt-wind">💨 바람: 없음</div>' +
              '<p class="pt-rule" id="pt-rule"></p>' +
              '<div class="pt-modes"><button class="btn" type="button" id="pt-new">🔄 새 게임</button></div>' +
            '</div>' +
            '<p class="pt-hint"><b>스트라이크 존을 클릭·드래그</b>해 코스를 조준하고, 화면 아래 <b>공을 당겨 놓거나 톡 탭</b>하면 <b>① 제구력 게이지</b>가 나타나요. 바늘이 <b>중앙 기준선</b>에 왔을 때 <b>Space·클릭·탭</b>으로 멈추면 완벽 제구! 이어서 <b>② 스피드 게이지</b>가 왕복하는데, <b>왼쪽(느리게)~오른쪽(빠르게)</b> 원하는 위치에서 한 번 더 <b>Space·클릭·탭</b>을 누르면 그대로 구속이 정해지며 투구! 제구가 빗나가면 <b>실투(가운데 몰림·존 밖)</b>, 스피드를 낮추면 느린 완급구가 돼요. 오른쪽 <b>당점 패드</b>로 <b>포심·슬라이더·커브·포크볼·체인지업</b>을 고르세요 — 변화구는 조준한 곳으로 <b>홈 앞에서 확 휘어 꽂히고</b>, 당점을 대각선 끝까지 끌면 <b>⚡번개 마구</b>가 터져요!</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var canvas = $('pt-canvas');
      var ctx = canvas.getContext('2d');
      var spinCanvas = $('pt-spin');
      var sctx = spinCanvas.getContext('2d');
      var scoreEl = $('pt-score');
      var bestEl = $('pt-best');
      var stageEl = $('pt-stage');
      var countEl = $('pt-count');
      var outsEl = $('pt-outs');
      var runsEl = $('pt-runs');
      var bannerEl = $('pt-banner');
      var overlay = $('pt-overlay');
      var ovTitle = $('pt-ovtitle');
      var ovSub = $('pt-ovsub');
      var newRecEl = $('pt-newrec');
      var retryBtn = $('pt-retry');
      var powerEl = $('pt-power');
      var powValEl = $('pt-powval');
      var spinInfoEl = $('pt-spininfo');
      var pitchChipEl = $('pt-pitchchip');
      var scoutEl = $('pt-scout');
      var windEl = $('pt-wind');
      var ruleEl = $('pt-rule');
      var shootBtn = $('pt-shoot');
      var resetSpinBtn = $('pt-reset-spin');
      var newBtn = $('pt-new');

      var ac = new AbortController();
      var destroyed = false;
      var raf = 0, lastTs = 0, acc = 0;
      var bannerTimer = 0, soundTimer = 0;

      var storedBest = Arcade.storage.get(BEST_KEY, null);
      var S = {
        time: 0,
        phase: 'aim',          // aim | windup | flight | result | over
        stage: 1, score: 0,
        best: (storedBest === null || storedBest === undefined) ? 0 : Number(storedBest) || 0,
        bestBefore: 0,
        outs: 0, runs: 0, balls: 0, strikes: 0, pitchCount: 0,
        batterNum: 1, batter: null,
        over: false,
        aim: { x: ZCX, y: ZCY },
        power: 60,
        spin: { x: 0, y: 0 },
        wind: { dir: 0, lvl: 0 },
        padQ: [1, 0, 0, 0],
        ball: { x: REL.x, y: REL.y, q: [1, 0, 0, 0], r: BALL_R0 },
        ballAnim: null,
        pitch: null,
        t: 0,
        swing: { active: false, done: false, t: 0, dur: 0.34, miss: false, dust: false },
        trail: [], confetti: [], pops: [], hitTrail: [], dust: [], sparks: [],
        shake: 0, catchFlash: 0, umpCall: 0, zoom: 0, flash: 0,
        impact: null, slashFx: null, callFx: null,
        resultTimer: 0, pendingAction: null,
        lastResult: null,
        gauge: null
      };
      S.bestBefore = S.best;
      S.batter = makeBatter(1, 1, Math.random);
      var drag = null;
      var spinDragId = null;
      var padFlash = 0;

      /* ── 정적 배경(구장·관중·담장·잔디·흙) 1회 렌더 — 마운드 뒤 낮은 시점 ── */
      var bgCanvas = null;
      function buildBackground() {
        var cv = document.createElement('canvas');
        cv.width = W; cv.height = H;
        var c = cv.getContext('2d');
        var i, j;
        // 밤하늘
        var sky = c.createLinearGradient(0, 0, 0, 64);
        sky.addColorStop(0, '#060b28'); sky.addColorStop(0.55, '#122257'); sky.addColorStop(1, '#1e3585');
        c.fillStyle = sky; c.fillRect(0, 0, W, 64);
        for (i = 0; i < 46; i++) {
          c.globalAlpha = 0.25 + 0.5 * rnd(i * 11 + 3);
          c.fillStyle = '#ffffff';
          c.beginPath(); c.arc((i * 197.3 + 17) % W, 3 + (i * 31.7) % 28, 0.9 + rnd(i * 5) * 0.7, 0, Math.PI * 2); c.fill();
        }
        c.globalAlpha = 1;
        // 구장 조명탑 4기 (둥근 하우징 + 둥근 램프 + 후광)
        var lights = [96, 344, 616, 864];
        for (i = 0; i < lights.length; i++) {
          var lx = lights[i];
          var lg = c.createRadialGradient(lx, 12, 2, lx, 12, 84);
          lg.addColorStop(0, 'rgba(255,250,210,.95)'); lg.addColorStop(0.25, 'rgba(255,246,180,.30)'); lg.addColorStop(1, 'rgba(255,246,180,0)');
          c.fillStyle = lg; c.beginPath(); c.arc(lx, 12, 84, 0, Math.PI * 2); c.fill();
          var lg2 = c.createLinearGradient(0, 3, 0, 20);
          lg2.addColorStop(0, '#2a3f8c'); lg2.addColorStop(1, '#16255e');
          c.fillStyle = lg2;
          rr(c, lx - 23, 3, 46, 16, 8); c.fill();
          c.strokeStyle = 'rgba(140,170,255,.35)'; c.lineWidth = 1.2; c.stroke();
          for (var k = 0; k < 5; k++) {
            var ly2 = 11 + Math.sin(k * 1.1) * 1.2;
            c.fillStyle = '#ffe27a';
            c.beginPath(); c.arc(lx - 16 + k * 8, ly2, 3.0, 0, Math.PI * 2); c.fill();
            c.fillStyle = 'rgba(255,255,255,.75)';
            c.beginPath(); c.arc(lx - 16 + k * 8, ly2, 1.2, 0, Math.PI * 2); c.fill();
          }
        }
        // 관중석 (담장 위)
        var cols = ['#ff6b6b', '#ffd166', '#7df3ff', '#c08bff', '#7dff9a', '#ffffff', '#ff9f5a'];
        for (i = 0; i < 360; i++) {
          var rx = rnd(i * 3 + 1), ry = rnd(i * 7 + 5), rc = rnd(i * 5 + 9);
          c.fillStyle = cols[Math.floor(rc * cols.length)];
          c.globalAlpha = 0.85;
          c.beginPath(); c.arc(rx * W, 24 + ry * 34, 1.5 + rc * 1.1, 0, Math.PI * 2); c.fill();
        }
        c.globalAlpha = 1;
        // 백스톱 담장 (아래로 갈수록 짙어지는 곡면 음영) + 둥근 모서리 광고판
        var wall = c.createLinearGradient(0, 60, 0, 102);
        wall.addColorStop(0, '#2658c0'); wall.addColorStop(0.2, '#1c4aa4'); wall.addColorStop(1, '#102c6a');
        c.fillStyle = wall;
        c.beginPath(); c.moveTo(0, 62); c.lineTo(W, 62); c.lineTo(W, 102); c.lineTo(0, 102); c.closePath(); c.fill();
        c.fillStyle = 'rgba(255,210,77,.95)'; rr(c, -8, 62, W + 16, 4.6, 2.3); c.fill();
        var boards = ['#ff5c7a', '#2f6fe0', '#ffc83d', '#22b573', '#8f6bff', '#ff8a3d'];
        var labels = ['동구 아케이드', 'DONG-GU ARCADE', 'STRIKE!', '마구 스트라이크', 'DONG-GU', '⚾ ⚾ ⚾'];
        var bw = W / 6;
        c.font = '900 9.5px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        for (i = 0; i < 6; i++) {
          var bx0 = i * bw + 4, by0 = 70, bwd = bw - 8, bht = 24;
          c.fillStyle = 'rgba(6,10,36,.35)';
          rr(c, bx0, by0 + 2.5, bwd, bht, 8); c.fill();
          var bg2 = c.createLinearGradient(0, by0, 0, by0 + bht);
          bg2.addColorStop(0, 'rgba(255,255,255,.22)'); bg2.addColorStop(0.45, 'rgba(255,255,255,0)'); bg2.addColorStop(1, 'rgba(8,14,44,.42)');
          c.fillStyle = boards[i];
          rr(c, bx0, by0, bwd, bht, 8); c.fill();
          c.fillStyle = bg2; rr(c, bx0, by0, bwd, bht, 8); c.fill();
          c.fillStyle = 'rgba(255,255,255,.22)';
          rr(c, bx0 + 6, by0 + 2.2, bwd - 12, 5.6, 2.8); c.fill();
          c.fillStyle = 'rgba(255,255,255,.97)';
          c.fillText(labels[i], i * bw + bw / 2, 82.5);
        }
        // 잔디 (마운드 뒤에서 먼 홈플레이트 쪽으로 이어지는 원근 그라데이션)
        var gg = c.createLinearGradient(0, 100, 0, H);
        gg.addColorStop(0, '#1d7549'); gg.addColorStop(0.35, '#27915a'); gg.addColorStop(1, '#2e9a62');
        c.fillStyle = gg; c.fillRect(0, 100, W, H - 100);
        // 잔디 깎기 줄무늬 (원근) — 소실점 (480, 98)으로 모이는 밝고 어두운 사선 띠
        var vx = 480, vy = 98;
        for (i = 0; i < 12; i++) {
          var t0 = i / 12, t1 = (i + 1) / 12;
          var xa0 = vx + (t0 - 0.5) * 2 * (W * 1.35), xb0 = vx + (t1 - 0.5) * 2 * (W * 1.35);
          c.fillStyle = (i % 2 === 0) ? 'rgba(255,255,255,.045)' : 'rgba(255,255,255,.10)';
          c.beginPath();
          c.moveTo(vx + (xa0 - vx) * 0.08, vy); c.lineTo(vx + (xb0 - vx) * 0.08, vy);
          c.lineTo(xb0, H); c.lineTo(xa0, H); c.closePath(); c.fill();
        }
        // 홈 스테이지 둘레 은은한 조명 (잔디 영역만)
        c.save();
        c.beginPath(); c.rect(0, 100, W, H - 100); c.clip();
        var HYG = homeNewY(262);
        var glow = c.createRadialGradient(480, HYG, 18, 480, HYG, 220);
        glow.addColorStop(0, 'rgba(190,255,214,.15)'); glow.addColorStop(1, 'rgba(190,255,214,0)');
        c.fillStyle = glow; c.beginPath(); c.ellipse(480, HYG, 220, 176, 0, 0, Math.PI * 2); c.fill();
        c.restore();

        /* ── 홈플레이트 흙 원 (화면 위쪽 — 안내 배지 바로 아래 먼 홈 스테이지) ── */
        var HY = homeNewY(262), HS = HOME_T.s;
        c.fillStyle = 'rgba(40,24,10,.26)';
        c.beginPath(); c.ellipse(480, HY + 5 * HS, 132 * HS, 62 * HS, 0, 0, Math.PI * 2); c.fill();
        var dg = c.createRadialGradient(480, HY - 8 * HS, 6, 480, HY + 4 * HS, 136 * HS);
        dg.addColorStop(0, '#d9a065'); dg.addColorStop(0.6, '#c2864c'); dg.addColorStop(1, '#a66b3c');
        c.fillStyle = dg;
        c.beginPath(); c.ellipse(480, HY, 128 * HS, 60 * HS, 0, 0, Math.PI * 2); c.fill();
        // 흙 원 경계선 — 밝은 테두리 + 바깥 그늘
        c.strokeStyle = 'rgba(255,236,204,.45)'; c.lineWidth = 2.0;
        c.beginPath(); c.ellipse(480, HY - HS, 125.6 * HS, 58.2 * HS, 0, 0, Math.PI * 2); c.stroke();
        c.strokeStyle = 'rgba(84,46,16,.62)'; c.lineWidth = 2.8;
        c.beginPath(); c.ellipse(480, HY, 128 * HS, 60 * HS, 0, 0, Math.PI * 2); c.stroke();
        // 흙 결 (부드러운 원호)
        c.strokeStyle = 'rgba(120,70,30,.15)'; c.lineWidth = 1.8;
        for (i = 0; i < 3; i++) {
          c.beginPath(); c.ellipse(480, HY + 2 * HS, (46 + i * 30) * HS, (22 + i * 12) * HS, 0, Math.PI * 1.08, Math.PI * 1.92); c.stroke();
        }
        // 1·3루 파울 라인 (홈플레이트 양옆 → 화면 아래 좌우로 벌어지는 선명한 흰 석회선 — 먼 홈 스테이지에서 화면 끝까지 연장)
        c.lineCap = 'round';
        var FL0 = { x: homeNewX(466), y: homeNewY(270) }, FL1 = { x: homeNewX(494), y: homeNewY(270) };
        var FLE = { x: homeNewX(14), y: homeNewY(601) }, FRE = { x: homeNewX(946), y: homeNewY(601) };
        var extL = (H + 4 - FL0.y) / (FLE.y - FL0.y), extR = (H + 4 - FL1.y) / (FRE.y - FL1.y);
        var FLE2 = { x: FL0.x + (FLE.x - FL0.x) * extL, y: H + 4 };
        var FRE2 = { x: FL1.x + (FRE.x - FL1.x) * extR, y: H + 4 };
        c.strokeStyle = 'rgba(10,24,30,.42)'; c.lineWidth = 7.4;
        c.beginPath(); c.moveTo(FL0.x, FL0.y); c.lineTo(FLE2.x, FLE2.y); c.stroke();
        c.beginPath(); c.moveTo(FL1.x, FL1.y); c.lineTo(FRE2.x, FRE2.y); c.stroke();
        c.strokeStyle = 'rgba(255,255,255,.96)'; c.lineWidth = 4.2;
        c.beginPath(); c.moveTo(FL0.x, FL0.y); c.lineTo(FLE2.x, FLE2.y); c.stroke();
        c.beginPath(); c.moveTo(FL1.x, FL1.y); c.lineTo(FRE2.x, FRE2.y); c.stroke();
        // 마운드 흙 (화면 아래 — 투수가 서 있는 곳, 부드러운 그라데이션과 곡선 경계)
        var MY = 552;
        c.fillStyle = 'rgba(40,24,10,.24)';
        c.beginPath(); c.ellipse(480, MY + 4, 306, 106, 0, 0, Math.PI * 2); c.fill();
        var mg = c.createRadialGradient(480, MY - 30, 30, 480, MY - 16, 312);
        mg.addColorStop(0, '#dba36a'); mg.addColorStop(0.66, '#c3884d'); mg.addColorStop(1, '#9e6535');
        c.fillStyle = mg;
        c.beginPath(); c.ellipse(480, MY, 300, 104, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(255,238,206,.5)'; c.lineWidth = 3;
        c.beginPath(); c.ellipse(480, MY - 1.6, 296, 100.5, 0, 0, Math.PI * 2); c.stroke();
        c.strokeStyle = 'rgba(84,46,16,.62)'; c.lineWidth = 4;
        c.beginPath(); c.ellipse(480, MY, 300, 104, 0, 0, Math.PI * 2); c.stroke();
        // 마운드 흙 결
        c.strokeStyle = 'rgba(120,70,30,.17)'; c.lineWidth = 2;
        for (i = 0; i < 4; i++) {
          c.beginPath(); c.ellipse(480, MY + 6, 110 + i * 42, 34 + i * 14, 0, Math.PI * 1.08, Math.PI * 1.92); c.stroke();
        }
        bgCanvas = cv;
      }
      /* ── 인체 도우미: 원통형으로 좁아지는 팔다리(캡슐) ── */
      function ptTaper(c, x1, y1, x2, y2, r1, r2, fill) {
        var dx = x2 - x1, dy = y2 - y1, L = Math.sqrt(dx * dx + dy * dy);
        var steps = Math.max(2, Math.min(12, Math.ceil(L / Math.max(1, Math.min(r1, r2) * 0.85))));
        c.fillStyle = fill;
        for (var i = 0; i <= steps; i++) {
          var t = i / steps;
          c.beginPath(); c.arc(x1 + dx * t, y1 + dy * t, r1 + (r2 - r1) * t, 0, Math.PI * 2); c.fill();
        }
      }

      /* ── 둥근 모서리 다각형 (분필 라인·홈플레이트용) ── */
      function roundedPoly(c, pts, r) {
        var n = pts.length, i;
        c.beginPath();
        for (i = 0; i < n; i++) {
          var p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
          var v1x = p0[0] - p1[0], v1y = p0[1] - p1[1], l1 = Math.sqrt(v1x * v1x + v1y * v1y) || 1;
          var v2x = p2[0] - p1[0], v2y = p2[1] - p1[1], l2 = Math.sqrt(v2x * v2x + v2y * v2y) || 1;
          var rr1 = Math.min(r, l1 / 2, l2 / 2);
          var ax = p1[0] + v1x / l1 * rr1, ay = p1[1] + v1y / l1 * rr1;
          var bx1 = p1[0] + v2x / l2 * rr1, by1 = p1[1] + v2y / l2 * rr1;
          if (i === 0) c.moveTo(ax, ay); else c.lineTo(ax, ay);
          c.quadraticCurveTo(p1[0], p1[1], bx1, by1);
        }
        c.closePath();
      }

      /* ── 지면 마크: 좌·우 타자 박스 · 포수석 박스 · 홈 플레이트 (부드러운 모서리 흰 분필 라인) ── */
      function drawHomeMarks(c) {
        c.save();
        c.lineJoin = 'round';
        // 좌·우 타자 박스 (원근 사다리꼴) · 포수석 박스
        var boxes = [
          [[524, 215], [560, 212], [564, 252], [522, 255]],   // 우타석(화면 오른쪽 — 타자 자리)
          [[436, 215], [400, 212], [396, 252], [438, 255]],   // 좌타석(화면 왼쪽)
          [[449, 276], [511, 276], [523, 300], [437, 300]]    // 포수석(홈플레이트 뒤)
        ];
        for (var b = 0; b < boxes.length; b++) {
          roundedPoly(c, boxes[b], 6);
          c.strokeStyle = 'rgba(16,24,60,.36)'; c.lineWidth = 4.4; c.stroke();
          c.strokeStyle = 'rgba(255,255,255,.94)'; c.lineWidth = 2.1; c.stroke();
        }
        // 홈 플레이트 (모서리를 둥글린 오각형 + 입체 음영)
        c.fillStyle = 'rgba(40,24,10,.30)';
        roundedPoly(c, [[468.5, 258.5], [491.5, 258.5], [491.5, 264], [480, 271], [468.5, 264]], 1.6); c.fill();
        var hg = c.createLinearGradient(468, 256, 492, 269);
        hg.addColorStop(0, '#ffffff'); hg.addColorStop(1, '#e2e8fa');
        c.fillStyle = hg; c.strokeStyle = '#1c2258'; c.lineWidth = 1.6;
        roundedPoly(c, [[468.5, 256], [491.5, 256], [491.5, 262], [480, 269], [468.5, 262]], 1.8); c.fill(); c.stroke();
        c.restore();
      }

      /* ── 심판 (포수 뒤 — 둥근 어깨·곡면 가슴 보호대·마스크·스트라이크 제스처) ── */
      function drawUmpire(c) {
        var bob = Math.sin(S.time * 1.8) * 0.5;
        var call = S.umpCall || 0;
        c.save();
        c.translate(451, 250);
        c.lineCap = 'round'; c.lineJoin = 'round';
        /* 몸통 (남색 셔츠 — 둥근 어깨에서 허리로 좁아지는 실루엣) */
        var bg = c.createLinearGradient(-14, 0, 14, 0);
        bg.addColorStop(0, '#33459a'); bg.addColorStop(0.45, '#1c2658'); bg.addColorStop(1, '#0f1740');
        c.fillStyle = bg;
        c.beginPath();
        c.moveTo(-11.5, bob);
        c.bezierCurveTo(-12.5, -16 + bob, -14.5, -34 + bob, -13.5, -44 + bob);
        c.quadraticCurveTo(-13.2, -52 + bob, -5, -54.5 + bob);
        c.quadraticCurveTo(0, -57 + bob, 5, -54.5 + bob);
        c.quadraticCurveTo(13.2, -52 + bob, 13.5, -44 + bob);
        c.bezierCurveTo(14.5, -34 + bob, 12.5, -16 + bob, 11.5, bob);
        c.quadraticCurveTo(0, 3 + bob, -11.5, bob);
        c.closePath(); c.fill();
        c.strokeStyle = 'rgba(6,10,34,.7)'; c.lineWidth = 1.3; c.stroke();
        /* 가슴 보호대 (둥근 사각 + 곡선 패딩 라인) */
        var pg = c.createLinearGradient(0, -48 + bob, 0, -10 + bob);
        pg.addColorStop(0, '#3a4a96'); pg.addColorStop(1, '#1d2860');
        c.fillStyle = pg;
        rr(c, -8.5, -46 + bob, 17, 30, 7); c.fill();
        c.strokeStyle = 'rgba(120,150,255,.35)'; c.lineWidth = 1.1; c.stroke();
        c.strokeStyle = 'rgba(160,185,255,.4)'; c.lineWidth = 1;
        c.beginPath(); c.moveTo(-5.5, -38 + bob); c.quadraticCurveTo(0, -34 + bob, 5.5, -38 + bob); c.stroke();
        c.beginPath(); c.moveTo(-5.5, -29 + bob); c.quadraticCurveTo(0, -25 + bob, 5.5, -29 + bob); c.stroke();
        /* 소매 파이핑 (완곡선) */
        c.strokeStyle = 'rgba(143,168,255,.75)'; c.lineWidth = 1.1;
        c.beginPath(); c.moveTo(-11, -31 + bob); c.quadraticCurveTo(0, -28 + bob, 11, -31 + bob); c.stroke();
        /* 팔 (스트라이크 콜 제스처 — 둥근 관절) */
        var ax = -11, ay = -41 + bob;
        var gx = ax - 3 - call * 15, gy = ay + 17 - call * 24;
        ptLimb(c, [{ x: ax, y: ay }, { x: ax - 4 - call * 5, y: ay + 8 - call * 7 }, { x: gx, y: gy }],
          [5.6, 4.8, 3.4], '#33459a', '#1c2658', '#0d1540', 'rgba(6,10,34,.65)', 1.2, 10);
        c.fillStyle = '#e8b88a';
        c.beginPath(); c.arc(gx, gy, 3.2, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#0b1030'; c.lineWidth = 1; c.stroke();
        /* 목 + 머리 + 모자 + 마스크 */
        ptLimb(c, [{ x: 0, y: -53 + bob }, { x: 0, y: -60 + bob }], [6.4, 7.0], '#f2c79c', '#e8b88a', '#b0703f', 'rgba(20,26,60,.4)', 1.1, 4);
        var hy = -63 + bob;
        var fg = c.createRadialGradient(-3, hy - 3, 1, 0, hy, 9);
        fg.addColorStop(0, '#f8d3aa'); fg.addColorStop(0.7, '#e8b88a'); fg.addColorStop(1, '#c98a58');
        c.fillStyle = fg;
        c.beginPath(); c.arc(0, hy, 8.2, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(20,26,60,.45)'; c.lineWidth = 1.2; c.stroke();
        // 모자 (둥근 돔 + 곡선 챙)
        var cg = c.createLinearGradient(0, hy - 11, 0, hy - 1);
        cg.addColorStop(0, '#2a3f96'); cg.addColorStop(1, '#101a4c');
        c.fillStyle = cg;
        c.beginPath(); c.arc(0, hy - 2.2, 8.8, Math.PI * 1.02, Math.PI * 1.98); c.quadraticCurveTo(0, hy - 3.4, -8.6, hy - 2.2); c.closePath(); c.fill();
        c.beginPath(); c.ellipse(0, hy - 2.4, 10.4, 2.3, 0, 0, Math.PI * 2); c.fill();
        // 마스크 철망 (곡선)
        c.strokeStyle = 'rgba(220,230,255,.85)'; c.lineWidth = 0.95;
        c.beginPath();
        c.moveTo(-5.8, hy + 0.8); c.quadraticCurveTo(0, hy + 2, 5.8, hy + 0.8);
        c.moveTo(-6.2, hy + 4.2); c.quadraticCurveTo(0, hy + 5.6, 6.2, hy + 4.2);
        c.moveTo(-3.2, hy - 2.6); c.lineTo(-3.2, hy + 8.0);
        c.moveTo(0, hy - 3); c.lineTo(0, hy + 8.4);
        c.moveTo(3.2, hy - 2.6); c.lineTo(3.2, hy + 8.0);
        c.stroke();
        c.strokeStyle = '#c9d4ff'; c.lineWidth = 1.3;
        rr(c, -7.4, hy - 3.2, 14.8, 12.6, 5.0); c.stroke();
        c.restore();
      }

      /* ── 포수 (미트가 예상 도착점을 따라간다) — 넓은 어깨·탄탄한 팔뚝·둥근 가슴 보호대·정강이 보호대 ── */
      function drawCatcher(c) {
        var bob = Math.sin(S.time * 2.2) * 0.6;
        var fx, fy;
        if (S.pitch && S.pitch.res && S.phase !== 'aim' && S.phase !== 'gauge') { fx = S.pitch.res.final.x; fy = S.pitch.res.final.y; }
        else {
          fx = S.aim.x; fy = S.aim.y;             // 미트는 최종 도착점(조준점)을 기다린다
        }
        var mp = catcherMittPos(fx, fy);
        var mx = (mp.x - 480) / HOME_T.s, my = (mp.y - HOME_T.baseNew) / HOME_T.s;   // 발밑 원점 로컬 좌표(변환 전 스테이지 좌표)
        c.save();
        c.translate(480, 273);
        c.lineCap = 'round'; c.lineJoin = 'round';

        /* 그림자 */
        var shg = c.createRadialGradient(0, 1.5, 2, 0, 1.5, 28);
        shg.addColorStop(0, 'rgba(0,0,0,.30)'); shg.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = shg;
        c.beginPath(); c.ellipse(0, 1.5, 28, 6.4, 0, 0, Math.PI * 2); c.fill();

        /* ── 정강이 보호대·다리 (양쪽) ── */
        for (var sd = -1; sd <= 1; sd += 2) {
          var hip = { x: sd * 9.5, y: -44 + bob * 0.3 };
          var knee = { x: sd * 17, y: -37 };
          var ankle = { x: sd * 13.5, y: -6 };
          // 허벅지 (흰 바지 + 근육 곡선)
          ptLimb(c, [hip, { x: sd * 14.0, y: -40.5 }, knee], [8.8, 9.4, 7.8], '#ffffff', '#e9edf8', '#a3adcc', 'rgba(20,28,80,.5)', 1.4, 10);
          // 정강이 보호대 (파란 패드 — 종아리 볼록)
          ptLimb(c, [{ x: knee.x + sd * 0.6, y: -35 }, { x: (knee.x + ankle.x) / 2 + sd * 0.8, y: -21 }, ankle], [6.6, 6.0, 4.6], '#3d5fd2', '#1c3796', '#0e184c', 'rgba(8,12,44,.6)', 1.4, 10);
          // 패드 하이라이트
          c.strokeStyle = 'rgba(160,190,255,.5)'; c.lineWidth = 1.6;
          c.beginPath(); c.moveTo(knee.x - sd * 1.6, -31); c.quadraticCurveTo((knee.x + ankle.x) / 2 - sd * 1.2, -20, ankle.x - sd * 1.2, -9); c.stroke();
          // 무릎 보호대 (빨간 쿠션)
          var kg = c.createRadialGradient(knee.x - 2, knee.y - 2, 1, knee.x, knee.y, 8);
          kg.addColorStop(0, '#ff7284'); kg.addColorStop(1, '#c21f36');
          c.fillStyle = kg;
          c.beginPath(); c.ellipse(knee.x + sd * 1.6, knee.y, 6.0, 5.2, sd * 0.2, 0, Math.PI * 2); c.fill();
          c.strokeStyle = '#0c1240'; c.lineWidth = 1.2; c.stroke();
          // 클리트 (둥근 발)
          c.fillStyle = '#161e4c';
          c.beginPath(); c.ellipse(ankle.x - sd * 1.2, -1.2, 7.6, 3.1, 0, 0, Math.PI * 2); c.fill();
          c.strokeStyle = 'rgba(8,12,44,.7)'; c.lineWidth = 1; c.stroke();
          c.fillStyle = '#eef1ff';
          c.beginPath(); c.ellipse(ankle.x - sd * 1.2, -2.3, 4.4, 0.8, 0, 0, Math.PI * 2); c.fill();
        }

        /* ── 몸통: 흰 유니폼 (넓은 어깨 → 좁은 허리) ── */
        var jg = c.createLinearGradient(-18, 0, 18, 0);
        jg.addColorStop(0, '#ffffff'); jg.addColorStop(0.5, '#eef1f8'); jg.addColorStop(1, '#b9c2da');
        c.fillStyle = jg;
        c.beginPath();
        c.moveTo(-10.5, -41 + bob);
        c.bezierCurveTo(-13.5, -51 + bob, -18.4, -60 + bob, -18.4, -67 + bob);
        c.quadraticCurveTo(-18, -75.4 + bob, -7.6, -78.4 + bob);
        c.quadraticCurveTo(0, -80.6 + bob, 7.6, -78.4 + bob);
        c.quadraticCurveTo(18, -75.4 + bob, 18.4, -67 + bob);
        c.bezierCurveTo(18.4, -60 + bob, 13.5, -51 + bob, 10.5, -41 + bob);
        c.quadraticCurveTo(0, -37.4 + bob, -10.5, -41 + bob);
        c.closePath(); c.fill();
        c.strokeStyle = 'rgba(20,28,80,.45)'; c.lineWidth = 1.4; c.stroke();

        /* 어깨 (삼각근 — 굴곡 있는 소매 + 붉은 테두리) */
        for (var sd2 = -1; sd2 <= 1; sd2 += 2) {
          var sg = c.createRadialGradient(sd2 * 18 - 2, -70 + bob, 1, sd2 * 18.5, -66 + bob, 12);
          sg.addColorStop(0, '#ffffff'); sg.addColorStop(0.6, '#e9edf8'); sg.addColorStop(1, '#a9b2cf');
          c.fillStyle = sg;
          c.beginPath(); c.ellipse(sd2 * 18.5, -66 + bob, 8.6, 9.4, sd2 * 0.25, 0, Math.PI * 2); c.fill();
          c.strokeStyle = 'rgba(20,28,80,.45)'; c.lineWidth = 1.2; c.stroke();
          c.strokeStyle = '#d7263d'; c.lineWidth = 2.1;
          c.beginPath(); c.arc(sd2 * 18.5, -66 + bob, 6.4, sd2 > 0 ? 0.3 : Math.PI - 0.9, sd2 > 0 ? Math.PI - 0.35 : 0.9); c.stroke();
        }

        /* 가슴 프로텍터 (둥근 방패 — 가슴·복근 곡선 음영, 넓은 흉근) */
        var tg = c.createLinearGradient(-14, -74 + bob, 14, -42 + bob);
        tg.addColorStop(0, '#f35569'); tg.addColorStop(0.5, '#d7263d'); tg.addColorStop(1, '#981f30');
        c.fillStyle = tg;
        c.beginPath();
        c.moveTo(-13.5, -71 + bob);
        c.quadraticCurveTo(0, -76.5 + bob, 13.5, -71 + bob);
        c.bezierCurveTo(15.2, -60 + bob, 14.2, -50 + bob, 9.8, -45.4 + bob);
        c.quadraticCurveTo(0, -40.8 + bob, -9.8, -45.4 + bob);
        c.bezierCurveTo(-14.2, -50 + bob, -15.2, -60 + bob, -13.5, -71 + bob);
        c.closePath(); c.fill();
        c.strokeStyle = '#0c1240'; c.lineWidth = 1.4; c.stroke();
        // 가슴(대흉근) 좌우 곡선 + 복근 라인
        c.strokeStyle = 'rgba(255,255,255,.36)'; c.lineWidth = 1.1;
        c.beginPath(); c.moveTo(0, -72 + bob); c.quadraticCurveTo(0.6, -60 + bob, 0, -47 + bob); c.stroke();
        c.beginPath(); c.moveTo(-11, -63 + bob); c.quadraticCurveTo(-5.5, -59.2 + bob, -1.4, -62 + bob); c.stroke();
        c.beginPath(); c.moveTo(11, -63 + bob); c.quadraticCurveTo(5.5, -59.2 + bob, 1.4, -62 + bob); c.stroke();
        c.beginPath(); c.moveTo(-9.5, -54 + bob); c.quadraticCurveTo(0, -50.8 + bob, 9.5, -54 + bob); c.stroke();
        c.beginPath(); c.moveTo(-7.2, -48.5 + bob); c.quadraticCurveTo(0, -45.8 + bob, 7.2, -48.5 + bob); c.stroke();
        c.fillStyle = 'rgba(255,255,255,.16)';
        c.beginPath(); c.ellipse(-6.5, -67 + bob, 5.4, 3.4, -0.25, 0, Math.PI * 2); c.fill();
        // 스트랩 (어깨 위 곡선)
        c.strokeStyle = '#8c1c2e'; c.lineWidth = 2.6;
        c.beginPath(); c.moveTo(-11.5, -72 + bob); c.quadraticCurveTo(-15, -74 + bob, -17, -69 + bob); c.stroke();
        c.beginPath(); c.moveTo(11.5, -72 + bob); c.quadraticCurveTo(15, -74 + bob, 17, -69 + bob); c.stroke();

        /* 왼팔 (화면 왼쪽 — 무릎에 가볍게 얹은 균형 잡는 팔) */
        var lsh = { x: -18.0, y: -65 + bob }, lel = { x: -21.5, y: -52 + bob }, lhd = { x: -14, y: -45 + bob };
        ptLimb(c, [lsh, lel], [5.6, 5.0], '#ffffff', '#e4e9f8', '#a0aac8', 'rgba(20,28,80,.5)', 1.3, 8);
        ptLimb(c, [lel, { x: -18.2, y: -48 + bob }, lhd], [5.0, 5.6, 4.0], '#f8d3aa', '#e8b88a', '#a96a3c', 'rgba(104,58,26,.55)', 1.3, 8);

        /* ── 머리 + 헬멧 + 마스크 ── */
        var hy = -85 + bob;
        var hg = c.createRadialGradient(-2.5, hy - 3, 1, 0, hy, 9);
        hg.addColorStop(0, '#f8d3aa'); hg.addColorStop(0.7, '#eab584'); hg.addColorStop(1, '#c98a58');
        c.fillStyle = hg;
        c.beginPath(); c.arc(0, hy, 7.8, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(20,26,60,.45)'; c.lineWidth = 1.1; c.stroke();
        c.fillStyle = '#1c2444';
        c.beginPath(); c.arc(-2.8, hy + 0.8, 0.95, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.arc(2.8, hy + 0.8, 0.95, 0, Math.PI * 2); c.fill();
        // 헬멧 돔
        var hgd = c.createLinearGradient(-8, hy - 10, 6, hy + 2);
        hgd.addColorStop(0, '#4a72f0'); hgd.addColorStop(0.55, '#2748b6'); hgd.addColorStop(1, '#16296f');
        c.fillStyle = hgd;
        c.beginPath(); c.arc(0, hy - 1.4, 8.9, Math.PI * 0.98, Math.PI * 2.02); c.fill();
        c.strokeStyle = 'rgba(8,12,44,.5)'; c.lineWidth = 1.1; c.stroke();
        c.fillStyle = '#12205a';
        c.beginPath(); c.ellipse(0, hy - 2.2, 10.6, 2.4, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = 'rgba(255,255,255,.35)';
        c.beginPath(); c.ellipse(-2.8, hy - 6.6, 3.4, 1.2, -0.4, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#16296f';
        c.beginPath(); c.ellipse(-8.8, hy + 1, 2.8, 4.4, 0.1, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.ellipse(8.8, hy + 1, 2.8, 4.4, -0.1, 0, Math.PI * 2); c.fill();
        // 마스크 철망 (완곡한 바)
        c.strokeStyle = 'rgba(220,230,255,.9)'; c.lineWidth = 0.95;
        c.beginPath();
        c.moveTo(-5.8, hy + 0.6); c.quadraticCurveTo(0, hy + 1.8, 5.8, hy + 0.6);
        c.moveTo(-6.2, hy + 3.8); c.quadraticCurveTo(0, hy + 5, 6.2, hy + 3.8);
        c.moveTo(-2.9, hy - 2.4); c.quadraticCurveTo(-3.4, hy + 2, -2.9, hy + 7);
        c.moveTo(0, hy - 2.6); c.lineTo(0, hy + 7.2);
        c.moveTo(2.9, hy - 2.4); c.quadraticCurveTo(3.4, hy + 2, 2.9, hy + 7);
        c.stroke();
        c.strokeStyle = '#c9d4ff'; c.lineWidth = 1.25;
        rr(c, -7.2, hy - 2.6, 14.4, 11.2, 4.4); c.stroke();

        /* ── 미트 팔 (오른쪽 어깨 → 미트) — 굽힌 팔꿈치·볼록한 팔뚝 ── */
        var mSh = { x: 18.0, y: -65 + bob };
        var mEl = { x: (mSh.x + mx) / 2 + 5.0, y: my + 11 };
        ptLimb(c, [mSh, { x: (mSh.x + mEl.x) / 2 + 1.0, y: (mSh.y + mEl.y) / 2 }, mEl], [5.8, 6.2, 4.8], '#ffffff', '#e4e9f8', '#a0aac8', 'rgba(20,28,80,.5)', 1.3, 8);
        ptLimb(c, [mEl, { x: (mEl.x + mx) / 2 + 1.6, y: (mEl.y + my) / 2 + 1.4 }, { x: mx + 3.4, y: my + 2 }], [5.0, 5.8, 4.2], '#f8d3aa', '#e8b88a', '#a96a3c', 'rgba(104,58,26,.55)', 1.3, 8);
        // 미트 (둥근 가죽 — 패드·주머니·레이스)
        var mg = c.createRadialGradient(mx - 3.4, my - 3.6, 1.2, mx, my, 12.5);
        mg.addColorStop(0, '#e0a05e'); mg.addColorStop(0.55, '#b8783a'); mg.addColorStop(1, '#6d3d16');
        c.fillStyle = mg; c.strokeStyle = '#3f2208'; c.lineWidth = 1.5;
        c.beginPath(); c.ellipse(mx, my, 9.4, 8.4, -0.16, 0, Math.PI * 2); c.fill(); c.stroke();
        c.fillStyle = 'rgba(70,36,10,.75)';
        c.beginPath(); c.ellipse(mx + 0.4, my + 0.6, 4.6, 3.9, -0.16, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(255,226,180,.85)'; c.lineWidth = 1.2;
        c.beginPath(); c.arc(mx, my - 0.8, 6.9, Math.PI * 1.12, Math.PI * 1.88); c.stroke();
        c.strokeStyle = 'rgba(90,50,18,.6)'; c.lineWidth = 1;
        c.beginPath(); c.moveTo(mx - 7, my + 3.2); c.quadraticCurveTo(mx, my + 6.2, mx + 7, my + 2.6); c.stroke();
        if (S.catchFlash > 0) {
          c.strokeStyle = 'rgba(255,226,122,' + S.catchFlash.toFixed(2) + ')'; c.lineWidth = 2.4;
          c.beginPath(); c.arc(mx, my, 9.4 + (1 - S.catchFlash) * 12, 0, Math.PI * 2); c.stroke();
        }
        c.restore();
      }

      /* ── 타자 (오른쪽 타석 · 헬멧·유니폼·근육질 스탠스·스윙) — 넓은 어깨·탄탄한 팔뚝·허벅지, 부드러운 곡선 ──
         방망이를 크게(로컬 길이 48·배럴 두께 5.8 → 화면 약 62×15px) 키우고,
         스윙은 로드 → 임팩트 → 팔로우스루 키프레임 + 모션 블러 잔상 궤적으로 크게 휘두른다 */
      var BAT_SCALE = 1.30, BAT_X = 553, BAT_Y = 264, BAT_TILT = -1.08;
      var BAT_LEN = 50, BAT_BARREL = 6.0, HIP_PIV = -42;
      var SWING_KEYS = [
        { p: 0.00, rot: 0.000, hx: 3.0,  hy: -60.0, ang: -1.08, hipx: 0.0,  hipy: 0.0, footx: 0.0,  footy: 0.0,  head: 0.00 },
        { p: 0.20, rot: 0.095, hx: 6.8,  hy: -63.8, ang: -0.56, hipx: 1.5,  hipy: 1.1, footx: -0.4, footy: -2.6, head: 0.04 },
        { p: 0.56, rot: -0.240, hx: -1.8, hy: -55.2, ang: -2.72, hipx: -3.6, hipy: 1.6, footx: -2.4, footy: 0.00, head: -0.11 },
        { p: 0.78, rot: -0.300, hx: -4.2, hy: -60.6, ang: -3.62, hipx: -3.4, hipy: 1.2, footx: -2.4, footy: 0.00, head: -0.07 },
        { p: 1.00, rot: -0.250, hx: -0.6, hy: -67.0, ang: -4.30, hipx: -1.8, hipy: 0.7, footx: -1.6, footy: 0.00, head: -0.02 }
      ];
      var POSE_FIELDS = ['rot', 'hx', 'hy', 'ang', 'hipx', 'hipy', 'footx', 'footy', 'head'];
      var POSE_OUT = { rot: 0, hx: 0, hy: 0, ang: 0, hipx: 0, hipy: 0, footx: 0, footy: 0, head: 0 };
      function batterPose(p) {
        p = clamp(p, 0, 1);
        var i = 0, n = SWING_KEYS.length;
        while (i < n - 2 && p > SWING_KEYS[i + 1].p) i++;
        var a = SWING_KEYS[i], b = SWING_KEYS[i + 1];
        var u = clamp((p - a.p) / (b.p - a.p), 0, 1);
        var e;
        if (i === 0) e = u * u * (3 - 2 * u);                 // 로드 — 부드럽게 코킹
        else if (i === 1) e = u * u * (1.15 - 0.15 * u);       // 휘두르기 — 갈수록 가속
        else if (i === 2) e = 1 - Math.pow(1 - u, 2.2);        // 팔로우스루 — 빠르게 이어지다 감속
        else e = u * u * (3 - 2 * u);                          // 마무리 랩
        for (var k = 0; k < POSE_FIELDS.length; k++) {
          var f = POSE_FIELDS[k];
          POSE_OUT[f] = a[f] + (b[f] - a[f]) * e;
        }
        return POSE_OUT;
      }
      /* 두 관절 팔꿈치 IK — 손 위치가 어디든 팔 길이를 지킨 채 팔꿈치가 자연스럽게 굽는다 */
      function armElbow(sx, sy, hx, hy, l1, l2, bend) {
        var dx = hx - sx, dy = hy - sy, d = Math.sqrt(dx * dx + dy * dy) || 0.001;
        var dc = Math.min(d, l1 + l2 - 0.05);
        var a = (l1 * l1 - l2 * l2 + dc * dc) / (2 * dc);
        var h2 = Math.sqrt(Math.max(0, l1 * l1 - a * a));
        var ux = dx / d, uy = dy / d;
        return { x: sx + ux * a - uy * h2 * bend, y: sy + uy * a + ux * h2 * bend };
      }
      function torsoRotPt(x, y, rot) {
        var c = Math.cos(rot), s = Math.sin(rot), dy = y - HIP_PIV;
        return { x: x * c - dy * s, y: HIP_PIV + x * s + dy * c };
      }
      /* 방망이 — 굵은 원목 배럴·그립 테이프·브랜드 밴드·하이라이트 */
      function drawBat(c, hx, hy, ang) {
        var hl = BAT_LEN;
        var cs = Math.cos(ang), sn = Math.sin(ang);
        var kx = -sn, ky = cs;                    // 방망이에 수직인 단위 벡터
        var k0 = { x: hx + cs * 2.2, y: hy + sn * 2.2 };
        var k1 = { x: hx + cs * hl * 0.30, y: hy + sn * hl * 0.30 };
        var k2 = { x: hx + cs * hl * 0.74, y: hy + sn * hl * 0.74 };
        var k3 = { x: hx + cs * hl, y: hy + sn * hl };
        c.save();
        c.lineCap = 'round';
        // 그림자 (살짝 아래·오른쪽)
        c.strokeStyle = 'rgba(6,10,34,.22)';
        c.lineWidth = BAT_BARREL * 1.9;
        c.beginPath(); c.moveTo(k1.x + 2.2, k1.y + 3.0); c.lineTo(k2.x + 2.2, k2.y + 3.0); c.stroke();
        c.lineWidth = 5;
        c.beginPath(); c.moveTo(k0.x + 1.6, k0.y + 2.2); c.lineTo(k1.x + 2.2, k1.y + 3.0); c.stroke();
        // 손잡이 (짙은 남색 그립)
        ptLimb(c, [k0, k1], [1.7, 2.0], '#4a5280', '#2a325e', '#141a3c', 'rgba(6,8,24,.75)', 1.0, 4);
        // 그립 테이프 줄무늬
        c.strokeStyle = 'rgba(210,220,255,.45)'; c.lineWidth = 0.8;
        for (var i = 0; i < 3; i++) {
          var t = 0.07 + i * 0.075;
          var px = hx + cs * hl * t, py = hy + sn * hl * t;
          c.beginPath(); c.moveTo(px - kx * 2.0, py - ky * 2.0); c.lineTo(px + kx * 2.0, py + ky * 2.0); c.stroke();
        }
        // 배럴 (굵은 원목 — 손잡이에서 부드럽게 불룩해지는 테이퍼)
        ptLimb(c, [k1, { x: (k1.x + k2.x) / 2, y: (k1.y + k2.y) / 2 }, k2, k3],
          [2.1, 4.2, BAT_BARREL, BAT_BARREL - 0.4], '#ffe4b0', '#f1bd72', '#b0762f', 'rgba(56,30,8,.72)', 1.4, 10);
        // 끝동 캡 (둥근 마감 + 어두운 링)
        c.fillStyle = '#e8b46c'; c.strokeStyle = 'rgba(56,30,8,.78)'; c.lineWidth = 1.2;
        c.beginPath(); c.arc(k3.x, k3.y, BAT_BARREL - 0.5, 0, Math.PI * 2); c.fill(); c.stroke();
        c.fillStyle = '#a56a2c';
        c.beginPath(); c.arc(k3.x, k3.y, BAT_BARREL - 2.5, 0, Math.PI * 2); c.fill();
        // 브랜드 밴드 (짙은 남색 링 + 금선)
        var bx = hx + cs * hl * 0.80, by = hy + sn * hl * 0.80;
        c.strokeStyle = '#1c2258'; c.lineWidth = 2.4; c.lineCap = 'butt';
        c.beginPath(); c.moveTo(bx - kx * (BAT_BARREL - 0.3), by - ky * (BAT_BARREL - 0.3)); c.lineTo(bx + kx * (BAT_BARREL - 0.3), by + ky * (BAT_BARREL - 0.3)); c.stroke();
        c.strokeStyle = '#ffd24d'; c.lineWidth = 0.8;
        c.beginPath(); c.moveTo(bx - cs * 1.1 - kx * (BAT_BARREL - 0.3), by - sn * 1.1 - ky * (BAT_BARREL - 0.3)); c.lineTo(bx - cs * 1.1 + kx * (BAT_BARREL - 0.3), by - sn * 1.1 + ky * (BAT_BARREL - 0.3)); c.stroke();
        // 하이라이트 (위쪽 광택 띠)
        c.lineCap = 'round';
        c.strokeStyle = 'rgba(255,251,232,.82)'; c.lineWidth = 1.9;
        c.beginPath();
        c.moveTo(k1.x - kx * 0.9, k1.y - ky * 0.9);
        c.quadraticCurveTo((k1.x + k2.x) / 2 - kx * 2.7, (k1.y + k2.y) / 2 - ky * 2.7, k2.x - kx * 3.7, k2.y - ky * 3.7);
        c.stroke();
        // 나뭇결 (가는 곡선)
        c.strokeStyle = 'rgba(150,95,38,.38)'; c.lineWidth = 0.7;
        c.beginPath();
        c.moveTo(k1.x + kx * 0.6, k1.y + ky * 0.6);
        c.quadraticCurveTo((k1.x + k2.x) / 2 + kx * 2.0, (k1.y + k2.y) / 2 + ky * 2.0, k2.x + kx * 2.4, k2.y + ky * 2.4);
        c.stroke();
        // 손잡이 끝동 (둥근 노브)
        c.fillStyle = '#1d234c'; c.strokeStyle = 'rgba(6,8,24,.78)'; c.lineWidth = 1;
        c.beginPath(); c.arc(hx - cs * 2.0, hy - sn * 2.0, 2.7, 0, Math.PI * 2); c.fill(); c.stroke();
        c.restore();
      }
      /* 스윙 고스트 배트 — 모션 블러 잔상 */
      function drawBatGhost(c, hx, hy, ang, alpha, ew) {
        var cs = Math.cos(ang), sn = Math.sin(ang), hl = BAT_LEN;
        if (alpha <= 0.01) return;
        c.save();
        c.lineCap = 'round';
        c.strokeStyle = 'rgba(255,244,205,' + alpha.toFixed(3) + ')';
        c.lineWidth = ew;
        c.beginPath(); c.moveTo(hx + cs * hl * 0.25, hy + sn * hl * 0.25); c.lineTo(hx + cs * hl, hy + sn * hl); c.stroke();
        c.strokeStyle = 'rgba(255,214,110,' + (alpha * 0.8).toFixed(3) + ')';
        c.lineWidth = ew * 0.5;
        c.beginPath(); c.moveTo(hx + cs * hl * 0.58, hy + sn * hl * 0.58); c.lineTo(hx + cs * hl, hy + sn * hl); c.stroke();
        c.restore();
      }
      function drawBatter(c) {
        var b = S.batter || { num: 1 };
        var jersey = TEAM_COLORS[(S.stage - 1) % TEAM_COLORS.length];
        var idle = Math.sin(S.time * 2.2) * 0.6;
        var p = 0, swinging = false, over = 0;
        if (S.swing && S.swing.active) {
          swinging = true;
          p = clamp(S.swing.t / S.swing.dur, 0, 1);
          if (S.swing.miss) {
            var ot = S.swing.t - S.swing.dur;
            over = clamp(ot / 0.20, 0, 1) * (1 - clamp((ot - 0.50) / 0.32, 0, 1));
          }
        }
        var po = batterPose(p);
        var rot = po.rot, hx = po.hx, hy = po.hy, ang = po.ang;
        var hipx = po.hipx, hipy = po.hipy, footx = po.footx, footy = po.footy, headT = po.head;
        if (!swinging) {
          ang = BAT_TILT + Math.sin(S.time * 2.2) * 0.035;
          hy += idle * 0.35; hx += idle * 0.25;
        } else {
          // 헛스윙 후 살짝 앞으로 쏠렸다 돌아오는 밸런스 붕괴
          rot -= 0.12 * over; hipy += 1.6 * over; headT -= 0.12 * over;
        }
        c.save();
        c.lineCap = 'round'; c.lineJoin = 'round';
        c.translate(BAT_X, BAT_Y);
        c.scale(BAT_SCALE, BAT_SCALE);

        /* 그림자 (부드러운 방사형 타원) */
        var shg = c.createRadialGradient(1, 1.4, 2, 1, 1.4, 19);
        shg.addColorStop(0, 'rgba(0,0,0,.34)'); shg.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = shg;
        c.beginPath(); c.ellipse(1, 1.4, 19, 4.8, 0, 0, Math.PI * 2); c.fill();

        /* ── 스파이크 (둥근 클리트 — 앞발은 스트라이드에 맞춰 미끄러진다) ── */
        for (var f = -1; f <= 1; f += 2) {
          var fx = f * 5.6 + (f < 0 ? footx : 0);
          var fy = -1.6 + (f < 0 ? footy : 0);
          var cg = c.createLinearGradient(0, fy - 3.4, 0, fy + 2.6);
          cg.addColorStop(0, '#2c3a84'); cg.addColorStop(1, '#10163c');
          c.fillStyle = cg;
          c.beginPath(); c.ellipse(fx + 1.2, fy, 6.2, 3.0, 0, 0, Math.PI * 2); c.fill();
          c.strokeStyle = 'rgba(8,12,44,.7)'; c.lineWidth = 1; c.stroke();
          c.fillStyle = '#eef1ff';
          rr(c, fx - 2.6, fy - 1.9, 7.4, 0.9, 0.45); c.fill();
          c.fillStyle = '#ffd24d';
          c.beginPath(); c.ellipse(fx + 2.4, fy + 1.0, 0.9, 0.5, 0, 0, Math.PI * 2); c.fill();
        }

        /* ── 다리: 굵은 허벅지(쿼드) → 무릎 → 종아리(파란 양말) — 엉덩이 회전·무릎 꺾임에 따라 동적으로 ── */
        var hipL = { x: -5.2 + hipx, y: -40 + hipy }, hipR = { x: 5.2 + hipx, y: -40 + hipy };
        var ankL = { x: -6.0 + footx, y: -5.5 + footy }, ankR = { x: 6.0, y: -5.5 };
        var kneeL = { x: (hipL.x + ankL.x) / 2 - 0.8 - hipy * 0.75, y: (hipL.y + ankL.y) / 2 + hipy * 0.12 };
        var kneeR = { x: (hipR.x + ankR.x) / 2 + 0.8 + hipy * 0.55, y: (hipR.y + ankR.y) / 2 + hipy * 0.12 };
        // 허벅지 (흰 바지 + 근육 볼록)
        ptLimb(c, [hipL, { x: (hipL.x + kneeL.x) / 2 - 0.9, y: (hipL.y + kneeL.y) / 2 }, kneeL], [7.4, 8.4, 6.0], '#ffffff', '#eef1f8', '#aab1c8', 'rgba(28,36,86,.55)', 1.2, 10);
        ptLimb(c, [hipR, { x: (hipR.x + kneeR.x) / 2 + 0.9, y: (hipR.y + kneeR.y) / 2 }, kneeR], [7.6, 8.6, 6.2], '#ffffff', '#f4f5f2', '#b6bccd', 'rgba(28,36,86,.55)', 1.2, 10);
        // 핀스트라이프
        c.strokeStyle = 'rgba(206,36,56,.55)'; c.lineWidth = 0.9;
        c.beginPath(); c.moveTo(hipL.x - 3.4, hipL.y + 2); c.quadraticCurveTo(hipL.x - 4.2, (hipL.y + kneeL.y) / 2, kneeL.x - 1.4, kneeL.y + 1.6); c.stroke();
        c.beginPath(); c.moveTo(hipR.x + 3.4, hipR.y + 2); c.quadraticCurveTo(hipR.x + 4.2, (hipR.y + kneeR.y) / 2, kneeR.x + 1.4, kneeR.y + 1.6); c.stroke();
        // 무릎 (둥근 관절 힌트)
        c.fillStyle = 'rgba(18,24,64,.12)';
        c.beginPath(); c.ellipse(kneeL.x, kneeL.y + 0.6, 5.0, 3.8, 0.06, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.ellipse(kneeR.x, kneeR.y + 0.6, 5.2, 4.0, -0.06, 0, Math.PI * 2); c.fill();
        // 종아리 (파란 양말 — 종아리 근육 볼록)
        ptLimb(c, [kneeL, { x: (kneeL.x + ankL.x) / 2 - 0.8, y: (kneeL.y + ankL.y) / 2 }, ankL], [5.0, 5.6, 3.4], '#4a60d0', '#2c41ad', '#141e62', 'rgba(8,12,44,.6)', 1.1, 8);
        ptLimb(c, [kneeR, { x: (kneeR.x + ankR.x) / 2 + 0.8, y: (kneeR.y + ankR.y) / 2 }, ankR], [5.2, 5.8, 3.4], '#5570e0', '#354cc0', '#16226a', 'rgba(8,12,44,.6)', 1.1, 8);
        c.strokeStyle = 'rgba(238,241,255,.85)'; c.lineWidth = 1.3;
        c.beginPath(); c.moveTo(kneeL.x - 3.4, kneeL.y + 4.9); c.quadraticCurveTo(kneeL.x, kneeL.y + 6.1, kneeL.x + 2.8, kneeL.y + 4.7); c.stroke();
        c.beginPath(); c.moveTo(kneeR.x - 3.4, kneeR.y + 4.9); c.quadraticCurveTo(kneeR.x, kneeR.y + 6.1, kneeR.x + 2.8, kneeR.y + 4.7); c.stroke();

        /* ── 상체 전체를 허리 중심으로 회전(몸통 비틀림·체중 이동) ── */
        c.save();
        c.translate(hipx, hipy);
        c.translate(0, HIP_PIV); c.rotate(rot); c.translate(0, -HIP_PIV);

        /* ── 골반 (둥근 허리 라인 — 옆선 핀스트라이프) ── */
        var wg = c.createLinearGradient(-11, 0, 11, 0);
        wg.addColorStop(0, '#d3daee'); wg.addColorStop(0.42, '#f7f8fc'); wg.addColorStop(0.62, '#f0f2f9'); wg.addColorStop(1, '#b6bfd8');
        c.fillStyle = wg;
        c.beginPath();
        c.moveTo(-8.8, -46); c.quadraticCurveTo(-10.2, -40, -9.4, -32.6);
        c.quadraticCurveTo(0, -29.2, 9.4, -32.6);
        c.quadraticCurveTo(10.2, -40, 8.8, -46); c.closePath(); c.fill();
        c.strokeStyle = 'rgba(28,36,86,.4)'; c.lineWidth = 1; c.stroke();
        c.strokeStyle = 'rgba(206,36,56,.5)'; c.lineWidth = 0.8;
        for (var pv = -2; pv <= 2; pv++) {
          c.beginPath(); c.moveTo(pv * 3.4, -33); c.quadraticCurveTo(pv * 3.2, -40, pv * 3.0, -45); c.stroke();
        }

        /* ── 몸통 저지: 넓은 어깨 → 좁은 허리 (역삼각형 파워 체형) ── */
        var jg = c.createLinearGradient(-14, 0, 14, 0);
        jg.addColorStop(0, '#18245e'); jg.addColorStop(0.42, jersey); jg.addColorStop(0.72, jersey); jg.addColorStop(1, '#121c4c');
        c.fillStyle = jg;
        c.beginPath();
        c.moveTo(-8.6, -44);
        c.bezierCurveTo(-10.4, -52, -13.4, -60, -14.2, -67);
        c.quadraticCurveTo(-14.8, -73, -6.5, -75);
        c.quadraticCurveTo(0, -76.6, 6.5, -75);
        c.quadraticCurveTo(14.8, -73, 14.2, -67);
        c.bezierCurveTo(13.4, -60, 10.4, -52, 8.6, -44);
        c.quadraticCurveTo(0, -41.4, -8.6, -44);
        c.closePath(); c.fill();
        c.strokeStyle = 'rgba(8,12,44,.55)'; c.lineWidth = 1.1; c.stroke();
        // 벨트 (저지 아래 허리에 두른 곡선 띠 + 금색 버클)
        c.strokeStyle = '#1c2258'; c.lineWidth = 3.0; c.lineCap = 'round';
        c.beginPath(); c.moveTo(-8.8, -41.6); c.quadraticCurveTo(0, -39.2, 8.8, -41.6); c.stroke();
        c.fillStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 0.7;
        c.strokeStyle = 'rgba(180,198,255,.5)'; c.beginPath(); c.moveTo(-7.6, -42.6); c.quadraticCurveTo(0, -40.4, 7.6, -42.6); c.stroke();
        c.fillStyle = '#ffd24d';
        rr(c, -1.9, -43.4, 3.8, 3.4, 1.2); c.fill();
        c.fillStyle = '#8a6a10'; rr(c, -0.8, -42.4, 1.6, 1.4, 0.5); c.fill();
        // 핀스트라이프 (몸통 곡면을 따라 휘어지는 가는 선)
        c.strokeStyle = 'rgba(220,232,255,.22)'; c.lineWidth = 0.55;
        for (var v = -2; v <= 2; v++) {
          c.beginPath(); c.moveTo(v * 4.1, -75); c.quadraticCurveTo(v * 3.6, -60, v * 2.8, -43); c.stroke();
        }
        // 등 근육 음영 (승모근·광배·척추 홈)
        c.fillStyle = 'rgba(6,10,40,.30)';
        c.beginPath(); c.moveTo(-1.6, -75); c.quadraticCurveTo(-0.6, -60, -1.2, -44); c.lineTo(1.2, -44); c.quadraticCurveTo(0.6, -60, 1.6, -75); c.closePath(); c.fill();
        c.fillStyle = 'rgba(140,170,255,.14)';
        c.beginPath(); c.moveTo(-12.5, -70); c.quadraticCurveTo(-11, -58, -7.4, -46); c.quadraticCurveTo(-9.4, -57, -10.2, -69); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(12.5, -70); c.quadraticCurveTo(11, -58, 7.4, -46); c.quadraticCurveTo(9.4, -57, 10.2, -69); c.closePath(); c.fill();
        // 등번호
        c.fillStyle = '#ffffff'; c.font = '900 7px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.strokeStyle = 'rgba(8,12,44,.5)'; c.lineWidth = 1.4;
        c.strokeText(String(b.num % 100), -1.4, -57.5); c.fillText(String(b.num % 100), -1.4, -57.5);
        // 어깨 (삼각근 — 둥근 소매 + 금색 테)
        for (var sd2 = -1; sd2 <= 1; sd2 += 2) {
          var sg = c.createRadialGradient(sd2 * 12.6 - 1.6, -69, 1, sd2 * 12.6, -67.4, 8.0);
          sg.addColorStop(0, 'rgba(140,172,255,.5)'); sg.addColorStop(0.5, jersey); sg.addColorStop(1, '#101a48');
          c.fillStyle = sg;
          c.beginPath(); c.ellipse(sd2 * 12.6, -67.6, 5.8, 6.2, sd2 * 0.28, 0, Math.PI * 2); c.fill();
          c.strokeStyle = 'rgba(8,12,44,.5)'; c.lineWidth = 1; c.stroke();
          c.strokeStyle = '#ffd24d'; c.lineWidth = 1.3;
          c.beginPath(); c.arc(sd2 * 12.6, -67.6, 4.2, sd2 > 0 ? 0.25 : Math.PI - 0.85, sd2 > 0 ? Math.PI - 0.3 : 0.85); c.stroke();
        }

        /* ── 목 + 머리 + 헬멧 (왼쪽 = 플레이트 방향 — 몸통이 기울어도 눈은 공을 따라 수평 유지) ── */
        c.save();
        c.translate(0.6, -77);
        c.rotate(-rot * 0.72 + headT);
        c.translate(-0.6, 77);
        var hy0 = -81 + idle * 0.3;
        ptLimb(c, [{ x: 0.6, y: hy0 + 5 }, { x: 0.6, y: hy0 + 10.5 }], [3.4, 4.0], '#f8d3aa', '#e8b88a', '#b0703f', 'rgba(104,54,20,.5)', 1, 4);
        var fg = c.createRadialGradient(-3.5, hy0 - 1.6, 0.6, -1.4, hy0, 7);
        fg.addColorStop(0, '#ffd8ab'); fg.addColorStop(0.7, '#f4c9a0'); fg.addColorStop(1, '#c98a58');
        c.fillStyle = fg;
        c.beginPath(); c.arc(-1.4, hy0, 5.4, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(20,26,60,.4)'; c.lineWidth = 1; c.stroke();
        c.fillStyle = '#12203a';
        c.beginPath(); c.ellipse(-4.4, hy0 + 0.6, 0.9, 1.0, 0, 0, Math.PI * 2); c.fill();
        // 헬멧 (돔 + 귀덮개 + 왼쪽으로 뻗은 챙)
        var hgd = c.createLinearGradient(-8, hy0 - 8, 5, hy0 + 2);
        hgd.addColorStop(0, '#4a72f0'); hgd.addColorStop(0.55, '#2748b6'); hgd.addColorStop(1, '#16296f');
        c.fillStyle = hgd;
        c.beginPath(); c.arc(-0.8, hy0 - 1.6, 6.6, Math.PI * 0.94, Math.PI * 2.06); c.fill();
        c.strokeStyle = 'rgba(8,12,44,.5)'; c.lineWidth = 1; c.stroke();
        c.fillStyle = '#2748b6';
        c.beginPath(); c.ellipse(-5.6, hy0 + 1.4, 2.4, 3.8, 0.12, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#16296f';
        c.beginPath(); c.ellipse(-9.6, hy0 - 1.8, 4.6, 1.7, -0.08, 0, Math.PI * 2); c.fill();
        c.fillStyle = 'rgba(255,255,255,.4)';
        c.beginPath(); c.ellipse(-2.4, hy0 - 5.4, 2.6, 1.0, -0.4, 0, Math.PI * 2); c.fill();
        c.restore();

        /* ── 두 팔 (2관절 IK) + 장갑 + 큰 방망이 ── */
        var shF = { x: -9.0, y: -68.0 }, shB = { x: 7.6, y: -68.2 };
        var elF = armElbow(shF.x, shF.y, hx, hy, 8.2, 9.6, 1);
        var elB = armElbow(shB.x, shB.y, hx, hy, 6.6, 8.8, -1);
        // 뒷팔 (어깨 뒤 → 팔꿈치 → 손)
        ptLimb(c, [shB, elB, { x: hx + 2.2, y: hy + 0.4 }], [4.2, 5.0, 3.2], '#f8d3aa', '#e8b88a', '#a96a3c', 'rgba(104,58,26,.6)', 1.1, 8);
        // 앞팔 (화면 왼쪽 어깨 → 팔꿈치 → 손)
        ptLimb(c, [shF, elF, { x: hx - 1.0, y: hy + 0.8 }], [4.0, 4.8, 3.0], '#ffd8ab', '#f2bf8e', '#b0703f', 'rgba(104,58,26,.6)', 1.1, 8);
        c.restore();   // 상체 회전 끝

        /* ── 스윙 모션 블러: 고스트 배트 + 부채꼴 궤적 + 배럴 끝 하이라이트 ── */
        if (swinging && p > 0.20 && p < 0.995) {
          var fade = 1 - clamp((p - 0.86) / 0.13, 0, 1);
          var lags = [0.045, 0.085, 0.13];
          for (var li = 0; li < lags.length; li++) {
            var gp = p - lags[li];
            if (gp < 0.16) continue;
            var gpo = batterPose(gp);
            var ghx = gpo.hx, ghy = gpo.hy, gang = gpo.ang + gpo.rot, grot = gpo.rot, ghip = gpo.hipx, ghiy = gpo.hipy;
            var gpt = torsoRotPt(ghx, ghy, grot);
            drawBatGhost(c, gpt.x + ghip, gpt.y + ghiy, gang, (0.36 - li * 0.095) * fade, 12 - li * 1.6);
          }
          var N = 12, pA = Math.max(0.18, p - 0.30);
          var tipPts = [], inPts = [];
          for (var ti = 0; ti <= N; ti++) {
            var tk = ti / N, tp = pA + (p - pA) * tk;
            var tpo = batterPose(tp);
            var trot = tpo.rot, thx = tpo.hx, thy = tpo.hy, tang = tpo.ang, thipx = tpo.hipx, thipy = tpo.hipy;
            var tx = thx + Math.cos(tang) * BAT_LEN, ty = thy + Math.sin(tang) * BAT_LEN;
            var ix = thx + Math.cos(tang) * BAT_LEN * 0.36, iy = thy + Math.sin(tang) * BAT_LEN * 0.36;
            var rt = torsoRotPt(tx, ty, trot), ri = torsoRotPt(ix, iy, trot);
            tipPts.push({ x: rt.x + thipx, y: rt.y + thipy });
            inPts.push({ x: ri.x + thipx, y: ri.y + thipy });
          }
          for (ti = 1; ti <= N; ti++) {
            var kk = ti / N;
            var aa = Math.pow(kk, 1.7) * 0.64 * fade;
            var g1 = c.createLinearGradient(inPts[ti - 1].x, inPts[ti - 1].y, tipPts[ti - 1].x, tipPts[ti - 1].y);
            g1.addColorStop(0, 'rgba(255,176,66,' + (aa * 0.40).toFixed(3) + ')');
            g1.addColorStop(0.55, 'rgba(255,226,140,' + (aa * 0.85).toFixed(3) + ')');
            g1.addColorStop(1, 'rgba(255,252,235,' + aa.toFixed(3) + ')');
            c.fillStyle = g1;
            c.beginPath();
            c.moveTo(inPts[ti - 1].x, inPts[ti - 1].y);
            c.lineTo(tipPts[ti - 1].x, tipPts[ti - 1].y);
            c.lineTo(tipPts[ti].x, tipPts[ti].y);
            c.lineTo(inPts[ti].x, inPts[ti].y);
            c.closePath(); c.fill();
          }
          // 배럴 끝 궤적 하이라이트
          c.save();
          c.shadowColor = 'rgba(255,226,130,.95)'; c.shadowBlur = 9;
          c.strokeStyle = 'rgba(255,255,255,' + (0.92 * fade).toFixed(3) + ')';
          c.lineWidth = 2.0; c.lineCap = 'round'; c.lineJoin = 'round';
          c.beginPath(); c.moveTo(tipPts[0].x, tipPts[0].y);
          for (ti = 1; ti <= N; ti++) c.lineTo(tipPts[ti].x, tipPts[ti].y);
          c.stroke();
          c.restore();
          // 스윕 방향 속도선 (짧은 흰 빗금 3개)
          var last = tipPts[N], prev2 = tipPts[Math.max(0, N - 2)];
          var dxs = last.x - prev2.x, dys = last.y - prev2.y, ls = Math.sqrt(dxs * dxs + dys * dys) || 1;
          var ux = dxs / ls, uy = dys / ls;
          c.save();
          c.strokeStyle = 'rgba(255,255,255,' + (0.7 * fade).toFixed(3) + ')';
          c.lineCap = 'round';
          for (var si = 0; si < 3; si++) {
            var off = (si - 1) * 9;
            var sx0 = last.x - ux * (14 + si * 8) - uy * off, sy0 = last.y - uy * (14 + si * 8) + ux * off;
            var sx1 = sx0 - ux * (16 + si * 5), sy1 = sy0 - uy * (16 + si * 5);
            c.lineWidth = 1.6 - si * 0.3;
            c.beginPath(); c.moveTo(sx0, sy0); c.lineTo(sx1, sy1); c.stroke();
          }
          c.restore();
        }

        /* ── 큰 방망이 + 타격 장갑 (모션 블러 위에 또렷하게) ── */
        var hpt = torsoRotPt(hx, hy, rot);
        var whx = hpt.x + hipx, why = hpt.y + hipy, wang = ang + rot;
        drawBat(c, whx, why, wang);
        var glg = c.createRadialGradient(whx - 1.6, why - 1.6, 0.5, whx, why, 4.6);
        glg.addColorStop(0, '#ffffff'); glg.addColorStop(1, '#c9cfe4');
        c.fillStyle = glg; c.strokeStyle = '#1c2258'; c.lineWidth = 1;
        c.beginPath(); c.arc(whx, why, 3.6, 0, Math.PI * 2); c.fill(); c.stroke();
        c.fillStyle = '#d7263d';
        c.beginPath(); c.arc(whx - 1.8, why + 0.9, 1.2, 0, Math.PI * 2); c.fill();
        c.restore();
      }

      /* ── 매끄러운 팔다리 실루엣(가변 두께) — 원형 브러시 사슬의 '구슬 마디' 없이 연속 곡선으로 그린다 ── */
      function limbPath(c, pts, rad, steps) {
        steps = steps || 14;
        var n = pts.length, P = [], R = [], i, j;
        for (i = 0; i < n - 1; i++) {
          var p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
          for (j = 0; j < steps; j++) {
            var t = j / steps, t2 = t * t, t3 = t2 * t;
            P.push({
              x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
              y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3)
            });
            R.push(rad[i] + (rad[i + 1] - rad[i]) * t);
          }
        }
        P.push({ x: pts[n - 1].x, y: pts[n - 1].y }); R.push(rad[n - 1]);
        var L = [], Rt = [];
        for (i = 0; i < P.length; i++) {
          var a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
          var dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
          var nx = -dy / d, ny = dx / d;
          L.push({ x: P[i].x + nx * R[i], y: P[i].y + ny * R[i] });
          Rt.push({ x: P[i].x - nx * R[i], y: P[i].y - ny * R[i] });
        }
        var e = P.length - 1;
        var aL0 = Math.atan2(L[0].y - P[0].y, L[0].x - P[0].x);
        var aR0 = Math.atan2(Rt[0].y - P[0].y, Rt[0].x - P[0].x);
        var aLe = Math.atan2(L[e].y - P[e].y, L[e].x - P[e].x);
        var aRe = Math.atan2(Rt[e].y - P[e].y, Rt[e].x - P[e].x);
        c.beginPath();
        c.moveTo(L[0].x, L[0].y);
        for (i = 1; i <= e; i++) c.lineTo(L[i].x, L[i].y);
        c.arc(P[e].x, P[e].y, R[e], aLe, aRe, true);
        for (i = e - 1; i >= 0; i--) c.lineTo(Rt[i].x, Rt[i].y);
        c.arc(P[0].x, P[0].y, R[0], aR0, aL0, true);
        c.closePath();
      }

      /* 가변 두께 팔다리 채우기 — 위(광원)에서 아래(그늘)로 흐르는 원통 명암 */
      function ptLimb(c, pts, rad, light, base, dark, outline, ow, steps) {
        limbPath(c, pts, rad, steps);
        var p0 = pts[0], p1 = pts[pts.length - 1];
        var dx = p1.x - p0.x, dy = p1.y - p0.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        var nx = -dy / d, ny = dx / d;
        if (ny > 0.15) { nx = -nx; ny = -ny; }
        var mx = (p0.x + p1.x) / 2, my = (p0.y + p1.y) / 2;
        var rmax = 0;
        for (var i = 0; i < rad.length; i++) rmax = Math.max(rmax, rad[i]);
        var g = c.createLinearGradient(mx + nx * rmax, my + ny * rmax, mx - nx * rmax, my - ny * rmax);
        g.addColorStop(0, light); g.addColorStop(0.42, base); g.addColorStop(1, dark);
        c.fillStyle = g; c.fill();
        if (outline) { c.strokeStyle = outline; c.lineWidth = ow || 1.6; c.stroke(); }
      }

      /* 공을 감싸 쥔 손가락 — 공 위에 덧그려 자연스러운 그립 (검지·중지·약지 + 엄지) */
      function drawPitcherGrip(c, hx, hy, r) {
        c.save();
        c.translate(hx, hy);
        c.lineCap = 'round'; c.lineJoin = 'round';
        var fingers = [
          { a0: -0.06, a1: 2.18, rr: r + 2.3, w: 4.6, hi: '#f2c79c' },  // 약지 (아래 바깥)
          { a0: -0.22, a1: 1.98, rr: r + 0.8, w: 5.2, hi: '#f6d0a6' },  // 중지
          { a0: -0.38, a1: 1.76, rr: r - 0.6, w: 5.4, hi: '#f8d6ae' }   // 검지 (위)
        ];
        for (var i = 0; i < fingers.length; i++) {
          var f = fingers[i];
          c.strokeStyle = 'rgba(104,58,26,.6)'; c.lineWidth = f.w + 2.2;
          c.beginPath(); c.arc(0, 0, f.rr, f.a0, f.a1); c.stroke();
          c.strokeStyle = '#e8b88a'; c.lineWidth = f.w;
          c.beginPath(); c.arc(0, 0, f.rr, f.a0, f.a1); c.stroke();
          c.strokeStyle = f.hi; c.lineWidth = f.w * 0.34;
          c.beginPath(); c.arc(0, 0, f.rr - f.w * 0.2, f.a0 + 0.14, f.a1 - 0.26); c.stroke();
        }
        // 엄지 (위쪽에서 공을 누르는 곡선)
        c.strokeStyle = 'rgba(104,58,26,.6)'; c.lineWidth = 7.4;
        c.beginPath(); c.arc(0, 0, r + 1.2, -1.52, -0.6); c.stroke();
        c.strokeStyle = '#e8b88a'; c.lineWidth = 5.4;
        c.beginPath(); c.arc(0, 0, r + 1.2, -1.52, -0.6); c.stroke();
        c.strokeStyle = '#f8d6ae'; c.lineWidth = 1.8;
        c.beginPath(); c.arc(0, 0, r + 2.4, -1.42, -0.7); c.stroke();
        // 손가락 관절 주름
        c.strokeStyle = 'rgba(120,66,30,.38)'; c.lineWidth = 1.2;
        for (var j = 0; j < fingers.length; j++) {
          var ff = fingers[j], am = (ff.a0 + ff.a1) * 0.46;
          c.beginPath();
          c.moveTo(Math.cos(am) * (ff.rr - ff.w * 0.45), Math.sin(am) * (ff.rr - ff.w * 0.45));
          c.lineTo(Math.cos(am) * (ff.rr + ff.w * 0.45), Math.sin(am) * (ff.rr + ff.w * 0.45));
          c.stroke();
        }
        c.restore();
      }

      function pitcherBob() { return Math.sin(S.time * 1.7) * 1.4; }
      function pitcherPose() {
        /* 현재 위상에 맞는 투구 자세 (aim·gauge = 세트, windup = 키프레임, flight/result = 팔로우 스루) */
        if (S.phase === 'windup') return windPose(S.t / WINDUP_T);
        if (S.phase === 'flight' && S.pitch) return followPose(clamp(S.t / (S.pitch.T * 0.5), 0, 1));
        if (S.phase === 'result') return followPose(1);
        return windPose(0);
      }

      /* ── 투수(등번호 24): 다리 들어올리는 와인드업 → 상체 비틀어 뒤로 젖힘 → 채찍처럼 뿌리는
         릴리스 → 몸 앞을 가로지르는 풀 팔로우 스루. 넓은 어깨·발달한 광배·탄탄한 팔뚝의 근육질 체형과
         둥근 곡선 실루엣(클리트·바지·저지·벨트·모자 모두 완곡 처리) ── */
      function drawPitcher(c) {
        var cx = 546;
        var AY = 388;                 // 몸통 기준 높이 (무대 상향에 맞춰 452 → 388)
        var phase = S.phase;
        var pose = pitcherPose();
        var bob = pitcherBob();
        var rockDx = pose.rockDx, rockDy = pose.rockDy, tilt = pose.tilt, twist = pose.twist;
        var handX = pose.handX, handY = pose.handY + ((phase === 'aim' || phase === 'gauge' || phase === 'windup') ? bob * 1.2 : 0);
        var holding = (phase === 'aim' || phase === 'gauge' || phase === 'windup');
        c.save();
        c.lineCap = 'round'; c.lineJoin = 'round';

        /* 둥근 클리트 (발바닥 곡선 + 흰 스트라이프 + 금색 포인트) */
        function cleat(x, y, rot) {
          c.save(); c.translate(x, y); c.rotate(rot);
          var cgd = c.createLinearGradient(0, -11, 0, 8);
          cgd.addColorStop(0, '#31409a'); cgd.addColorStop(1, '#0e1440');
          c.fillStyle = cgd; c.strokeStyle = 'rgba(6,10,36,.75)'; c.lineWidth = 1.8;
          c.beginPath();
          c.moveTo(-23, 2);
          c.quadraticCurveTo(-25, -8, -12, -10);
          c.quadraticCurveTo(4, -13, 17, -8);
          c.quadraticCurveTo(25, -5, 22, 2);
          c.quadraticCurveTo(0, 9, -23, 2);
          c.closePath(); c.fill(); c.stroke();
          c.fillStyle = '#e9eeff';
          c.beginPath(); c.ellipse(-4, -7.4, 12, 1.6, 0.06, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#ffd24d';
          c.beginPath(); c.ellipse(10, 1, 5.4, 2.2, 0.05, 0, Math.PI * 2); c.fill();
          c.fillStyle = 'rgba(6,10,36,.8)';
          for (var q = -1; q <= 1; q++) { c.beginPath(); c.ellipse(q * 9 - 2, 6.2, 2.2, 1.6, 0, 0, Math.PI * 2); c.fill(); }
          c.restore();
        }

        // 마운드 위 그림자 (부드러운 방사형)
        var shG = c.createRadialGradient(cx + 4, 588, 10, cx + 4, 588, 145);
        shG.addColorStop(0, 'rgba(0,0,0,.36)'); shG.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = shG;
        c.beginPath(); c.ellipse(cx + 4, 588, 145, 26, 0, 0, Math.PI * 2); c.fill();

        /* ── 다리: 흰 니커 바지 허벅지(쿼드) + 파란 양말(종아리 근육) ── */
        var legTop = AY + 106 + rockDy * 0.3;
        // 버티는 축발(오른쪽) 다리 — 허벅지·종아리 곡선
        var rHip = { x: cx + 26 + rockDx * 0.5, y: legTop };
        var rKnee = { x: cx + 31 + rockDx * 0.4, y: legTop + 45 };
        var rAnk = { x: cx + 34 + rockDx * 0.3, y: legTop + 84 };
        ptLimb(c, [rHip, { x: rHip.x + 2, y: legTop + 23 }, rKnee], [28, 30, 23], '#ffffff', '#e9edf8', '#9aa5c6', 'rgba(20,28,80,.5)', 2, 10);
        c.strokeStyle = 'rgba(28,42,110,.40)'; c.lineWidth = 2.6;
        c.beginPath(); c.moveTo(rHip.x - 16, legTop + 8); c.quadraticCurveTo(rHip.x - 10, legTop + 44, rKnee.x - 14, rKnee.y - 6); c.stroke();
        c.strokeStyle = '#ffd24d'; c.lineWidth = 3.4;
        c.beginPath(); c.moveTo(rKnee.x - 11, rKnee.y + 9); c.quadraticCurveTo(rKnee.x + 1, rKnee.y + 13.4, rKnee.x + 12, rKnee.y + 8.4); c.stroke();
        ptLimb(c, [rKnee, { x: rKnee.x + 1, y: legTop + 66 }, rAnk], [15.5, 17, 10.5], '#4a60d0', '#22327e', '#10173f', 'rgba(8,12,44,.6)', 1.8, 10);
        cleat(rAnk.x + 3, rAnk.y + 4, 0.08);

        // 글러브 쪽(왼쪽) 다리 — 무릎을 높이 들어올렸다가 내려 디딘다
        var kL = pose.legLift;
        var hipL = { x: cx - 27 + rockDx * 0.5, y: legTop };
        var kneeL = { x: hipL.x - 2 - 64 * kL, y: hipL.y + 44 - 104 * kL };
        var anklL = { x: kneeL.x + 4 + 22 * kL, y: kneeL.y + 46 - 6 * kL };
        ptLimb(c, [hipL, { x: (hipL.x + kneeL.x) / 2 - 3 * kL, y: (hipL.y + kneeL.y) / 2 + 1 }, kneeL], [28, 30, 21], '#ffffff', '#e4e9f8', '#9aa5c6', 'rgba(20,28,80,.5)', 2, 10);
        var sdx = anklL.x - kneeL.x, sdy = anklL.y - kneeL.y, sl = Math.sqrt(sdx * sdx + sdy * sdy) || 1;
        var sux = sdx / sl, suy = sdy / sl;
        var cuffP = { x: kneeL.x + sux * 12, y: kneeL.y + suy * 12 };
        ptLimb(c, [kneeL, cuffP], [20, 18], '#f4f6fc', '#dfe5f6', '#9aa5c6', 'rgba(20,28,80,.5)', 1.8, 4);
        ptLimb(c, [{ x: cuffP.x + sux * 2, y: cuffP.y + suy * 2 }, { x: (cuffP.x + anklL.x) / 2 + sux * 2, y: (cuffP.y + anklL.y) / 2 + suy * 2 - 2 }, { x: anklL.x - sux * 3, y: anklL.y - suy * 3 }],
          [14.5, 16.0, 10.5], '#3f5fd0', '#22327e', '#10173f', 'rgba(8,12,44,.6)', 1.8, 8);
        cleat(anklL.x + 3, anklL.y + 4, 0.14 + 0.5 * kL);

        /* ── 글러브 팔 (왼쪽 어깨 → 글러브): 삼각근 → 소매 → 팔뚝(근육) → 손목 밴드 → 글러브 ── */
        var gSh = { x: cx - 58 + rockDx - twist * 10, y: AY + 26 + rockDy + bob * 0.4 };
        var gEl = { x: pose.gelbX, y: pose.gelbY };
        var glX = pose.gloveX, glY = pose.gloveY + bob * 0.4;
        var gWr = { x: glX + 17, y: glY + 3 };
        var gLen = Math.sqrt((gEl.x - gSh.x) * (gEl.x - gSh.x) + (gEl.y - gSh.y) * (gEl.y - gSh.y)) || 1;
        var gd1 = { x: (gEl.x - gSh.x) / gLen, y: (gEl.y - gSh.y) / gLen };
        var gCuff = { x: gSh.x + gd1.x * gLen * 0.62, y: gSh.y + gd1.y * gLen * 0.62 };
        // 팔뚝 (이두·전완 볼록한 곡선 실루엣)
        ptLimb(c, [{ x: gCuff.x + gd1.x * 3, y: gCuff.y + gd1.y * 3 }, { x: (gCuff.x + gEl.x) / 2 + 1.5, y: (gCuff.y + gEl.y) / 2 + 2.5 }, gEl, { x: glX + 5, y: glY + 2 }],
          [11.4, 12.8, 10.6, 7.4], '#f6cfa4', '#e8b88a', '#a9683c', 'rgba(112,64,30,.55)', 1.5, 10);
        // 소매 (어깨 → 팔꿈치 앞 — 넓은 삼각근이 도드라지는 소매)
        ptLimb(c, [gSh, { x: (gSh.x + gCuff.x) / 2, y: (gSh.y + gCuff.y) / 2 + 1 }, gCuff],
          [18.0, 17.0, 14.2], '#4a6ae0', '#22327e', '#10173f', 'rgba(8,12,44,.6)', 1.8, 10);
        var gdg = c.createRadialGradient(gSh.x - 4, gSh.y - 6, 2, gSh.x, gSh.y, 21);
        gdg.addColorStop(0, '#4d6de4'); gdg.addColorStop(0.55, '#2a44a8'); gdg.addColorStop(1, '#131e5c');
        c.fillStyle = gdg;
        c.beginPath(); c.ellipse(gSh.x, gSh.y + 2, 17.5, 17, -0.2, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(8,12,44,.5)'; c.lineWidth = 1.8; c.stroke();
        // 소매 끝 금색 테두리
        var gcn = { x: -gd1.y, y: gd1.x };
        c.strokeStyle = '#ffd24d'; c.lineWidth = 4.0; c.lineCap = 'round';
        c.beginPath();
        c.moveTo(gCuff.x + gd1.x * 6.4 + gcn.x * 11.4, gCuff.y + gd1.y * 6.4 + gcn.y * 11.4);
        c.lineTo(gCuff.x + gd1.x * 6.4 - gcn.x * 11.4, gCuff.y + gd1.y * 6.4 - gcn.y * 11.4);
        c.stroke();
        // 손목 밴드 (글러브 입구)
        var gwdx = gWr.x - gEl.x, gwdy = gWr.y - gEl.y, gwlen = Math.sqrt(gwdx * gwdx + gwdy * gwdy) || 1;
        var gwux = gwdx / gwlen, gwuy = gwdy / gwlen;
        ptLimb(c, [{ x: gWr.x - gwux * 2.5, y: gWr.y - gwuy * 2.5 }, { x: gWr.x + gwux * 2.5, y: gWr.y + gwuy * 2.5 }],
          [7.4, 7.0], '#ffffff', '#e8edff', '#aeb8d8', 'rgba(40,50,100,.45)', 1.3, 4);
        // 글러브 (가죽 미트 · 둥근 웰팅 · 손가락 칸)
        var glG = c.createRadialGradient(glX - 7, glY - 8, 3, glX, glY, 29);
        glG.addColorStop(0, '#d79452'); glG.addColorStop(0.6, '#a5682f'); glG.addColorStop(1, '#6d3d16');
        c.fillStyle = glG;
        c.beginPath(); c.ellipse(glX - 2, glY, 20.5, 23.5, -0.15, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#3f2208'; c.lineWidth = 2.4; c.stroke();
        c.strokeStyle = 'rgba(255,222,168,.78)'; c.lineWidth = 1.9;
        c.beginPath(); c.arc(glX - 2, glY + 2, 12.4, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
        c.beginPath(); c.moveTo(glX - 7, glY - 18); c.quadraticCurveTo(glX - 1, glY - 22, glX + 5, glY - 20.5); c.quadraticCurveTo(glX + 9, glY - 16, glX + 11, glY - 10); c.stroke();
        c.beginPath(); c.moveTo(glX - 10, glY - 7); c.quadraticCurveTo(glX - 2, glY - 3.5, glX + 8, glY - 8.5); c.stroke();
        c.fillStyle = '#4a280c';
        c.beginPath(); c.ellipse(glX - 2, glY + 3.5, 9.6, 10.6, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(63,34,8,.6)'; c.lineWidth = 1.6;
        c.beginPath(); c.moveTo(glX - 12, glY + 7); c.quadraticCurveTo(glX - 8, glY + 11, glX - 3, glY + 13.5); c.stroke();
        c.beginPath(); c.moveTo(glX - 5, glY + 11); c.quadraticCurveTo(glX, glY + 13.6, glX + 4, glY + 15); c.stroke();

        /* ── 몸통 (등 뒤: 넓은 어깨·발달한 광배·좁은 허리·등번호 24) — 비틀림(twist) + 기울기 회전 ── */
        c.save();
        c.translate(cx + rockDx, AY + rockDy + bob * 0.5);
        c.rotate(tilt);
        c.translate(0, 108);
        c.transform(1 - Math.abs(twist) * 0.20, 0, -twist * 0.30, 1, 0, 0);
        c.translate(0, -108);
        // 바지 (허리 아래 — 둥근 골반, 명암·곡선 주름)
        var pg = c.createLinearGradient(-56, 0, 56, 0);
        pg.addColorStop(0, '#b7c2e0'); pg.addColorStop(0.4, '#f4f6fd'); pg.addColorStop(0.62, '#e8ecf8'); pg.addColorStop(1, '#b2bddc');
        c.fillStyle = pg;
        c.beginPath();
        c.moveTo(-47, 92);
        c.quadraticCurveTo(-56, 112, -56, 140);
        c.quadraticCurveTo(-56, 168, -40, 172);
        c.quadraticCurveTo(0, 181, 40, 172);
        c.quadraticCurveTo(56, 168, 56, 140);
        c.quadraticCurveTo(56, 112, 47, 92);
        c.closePath(); c.fill();
        c.strokeStyle = 'rgba(20,28,80,.4)'; c.lineWidth = 2; c.stroke();
        c.strokeStyle = 'rgba(20,28,80,.30)'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(0, 116); c.quadraticCurveTo(2, 146, 0, 177); c.stroke();
        c.strokeStyle = 'rgba(20,28,80,.15)'; c.lineWidth = 2.6;
        c.beginPath(); c.moveTo(-30, 118); c.quadraticCurveTo(-36, 144, -28, 168); c.stroke();
        c.beginPath(); c.moveTo(30, 118); c.quadraticCurveTo(36, 144, 28, 168); c.stroke();
        c.strokeStyle = '#1c2a6e'; c.lineWidth = 5; c.lineCap = 'round';
        c.beginPath(); c.moveTo(-46, 108); c.quadraticCurveTo(-52, 140, -46, 168); c.stroke();
        c.beginPath(); c.moveTo(46, 108); c.quadraticCurveTo(52, 140, 46, 168); c.stroke();

        // 저지 (남색 — 넓은 어깨 ±74 · 광배 ±68 → 허리 ±46, 곡선 실루엣 + 입체 음영)
        var jg = c.createLinearGradient(-72, 0, 72, 0);
        jg.addColorStop(0, '#101a4c'); jg.addColorStop(0.3, '#223a8e'); jg.addColorStop(0.5, '#3149ad'); jg.addColorStop(0.72, '#22367e'); jg.addColorStop(1, '#0f1846');
        c.fillStyle = jg;
        c.beginPath();
        c.moveTo(-46, 104);
        c.bezierCurveTo(-54, 82, -68, 56, -74, 30);
        c.quadraticCurveTo(-79, 12, -58, 2);
        c.quadraticCurveTo(-34, -8, 0, -12);
        c.quadraticCurveTo(34, -8, 58, 2);
        c.quadraticCurveTo(79, 12, 74, 30);
        c.bezierCurveTo(68, 56, 54, 82, 46, 104);
        c.quadraticCurveTo(0, 112, -46, 104);
        c.closePath(); c.fill();
        c.strokeStyle = 'rgba(8,12,44,.6)'; c.lineWidth = 2.4; c.stroke();
        // 핀스트라이프 (광배 곡면을 따라 휘는 가는 선) + 등 근육 음영
        c.save();
        c.beginPath();
        c.moveTo(-46, 104);
        c.bezierCurveTo(-54, 82, -68, 56, -74, 30);
        c.quadraticCurveTo(-79, 12, -58, 2);
        c.quadraticCurveTo(-34, -8, 0, -12);
        c.quadraticCurveTo(34, -8, 58, 2);
        c.quadraticCurveTo(79, 12, 74, 30);
        c.bezierCurveTo(68, 56, 54, 82, 46, 104);
        c.quadraticCurveTo(0, 112, -46, 104);
        c.closePath(); c.clip();
        c.strokeStyle = 'rgba(220,232,255,.17)'; c.lineWidth = 2;
        for (var v = -5; v <= 5; v++) {
          c.beginPath(); c.moveTo(v * 12.6, -14); c.quadraticCurveTo(v * 11.8, 50, v * 9.2, 114); c.stroke();
        }
        // 척추 홈
        c.fillStyle = 'rgba(6,10,44,.34)';
        c.beginPath(); c.moveTo(-5, -12); c.quadraticCurveTo(-2.4, 50, -4, 108); c.lineTo(4, 108); c.quadraticCurveTo(2.4, 50, 5, -12); c.closePath(); c.fill();
        // 광배(날개 근육) 그늘
        c.fillStyle = 'rgba(6,10,44,.26)';
        c.beginPath(); c.moveTo(-70, 36); c.quadraticCurveTo(-52, 42, -36, 34); c.quadraticCurveTo(-52, 70, -47, 100); c.quadraticCurveTo(-58, 74, -72, 52); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(70, 36); c.quadraticCurveTo(52, 42, 36, 34); c.quadraticCurveTo(52, 70, 47, 100); c.quadraticCurveTo(58, 74, 72, 52); c.closePath(); c.fill();
        // 승모근 (목에서 어깨로 흐르는 곡선 근육)
        c.fillStyle = 'rgba(150,180,255,.16)';
        c.beginPath(); c.moveTo(-26, -8); c.quadraticCurveTo(-44, 2, -56, 14); c.quadraticCurveTo(-36, 16, -14, 12); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(26, -8); c.quadraticCurveTo(44, 2, 56, 14); c.quadraticCurveTo(36, 16, 14, 12); c.closePath(); c.fill();
        // 견갑골·광배 하이라이트 (부드러운 타원)
        c.fillStyle = 'rgba(150,180,255,.13)';
        c.beginPath(); c.ellipse(-28, 40, 20, 30, 0.35, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.ellipse(28, 40, 20, 30, -0.35, 0, Math.PI * 2); c.fill();
        // 허리 옆구리 그늘
        c.fillStyle = 'rgba(8,12,44,.24)';
        c.beginPath(); c.moveTo(-64, 40); c.quadraticCurveTo(-54, 74, -46, 106); c.lineTo(-36, 104); c.quadraticCurveTo(-46, 74, -52, 44); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(64, 40); c.quadraticCurveTo(54, 74, 46, 106); c.lineTo(36, 104); c.quadraticCurveTo(46, 74, 52, 44); c.closePath(); c.fill();
        c.restore();
        // 어깨 파이핑 (금색 곡선)
        c.strokeStyle = '#ffd24d'; c.lineWidth = 3.6; c.lineCap = 'round';
        c.beginPath(); c.moveTo(-64, 30); c.quadraticCurveTo(-52, 8, -24, 0); c.stroke();
        c.beginPath(); c.moveTo(64, 30); c.quadraticCurveTo(52, 8, 24, 0); c.stroke();
        // 칼라 (둥근 V넥)
        c.fillStyle = '#ffd24d';
        c.beginPath(); c.ellipse(0, -6, 24, 8.4, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#131a44';
        c.beginPath(); c.ellipse(0, -7, 15, 5.4, 0, 0, Math.PI * 2); c.fill();
        // 등번호 24
        c.fillStyle = '#ffd24d';
        c.font = '900 42px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.strokeStyle = 'rgba(8,12,44,.7)'; c.lineWidth = 5;
        c.strokeText('24', 0, 58); c.fillText('24', 0, 58);
        // 벨트 (곡선 띠 + 금색 버클 + 벨트 고리)
        c.strokeStyle = '#10163a'; c.lineWidth = 12; c.lineCap = 'round';
        c.beginPath(); c.moveTo(-47, 101); c.quadraticCurveTo(0, 109, 47, 101); c.stroke();
        c.strokeStyle = 'rgba(140,170,255,.25)'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(-44, 96.4); c.quadraticCurveTo(0, 104, 44, 96.4); c.stroke();
        c.fillStyle = '#ffd24d';
        rr(c, -7, 99.6, 14, 10, 4); c.fill();
        c.fillStyle = '#10163a'; rr(c, -3.2, 102.6, 6.4, 4, 1.6); c.fill();
        c.strokeStyle = '#dfe6ff'; c.lineWidth = 4;
        c.beginPath(); c.moveTo(-31, 102); c.lineTo(-32, 108); c.stroke();
        c.beginPath(); c.moveTo(28, 103); c.lineTo(29, 109); c.stroke();
        c.restore();

        /* ── 목덜미(승모근) · 머리(뒤통수) · 모자 — 매끄러운 곡선 실루엣 ── */
        var hx = cx + rockDx * 1.1 + twist * 9, hy = AY - 42 + rockDy * 0.8 + bob;
        // 목덜미 + 승모근: 머리 밑에서 어깨로 부드럽게 퍼지는 곡선
        var nkG = c.createLinearGradient(hx - 30, 0, hx + 30, 0);
        nkG.addColorStop(0, '#f8d3aa'); nkG.addColorStop(0.42, '#e8b88a'); nkG.addColorStop(1, '#a96a3c');
        c.fillStyle = nkG;
        c.beginPath();
        c.moveTo(hx - 15, hy + 3);
        c.quadraticCurveTo(hx - 16.5, hy + 20, hx - 27, hy + 33);
        c.quadraticCurveTo(hx - 16, hy + 45, hx, hy + 45);
        c.quadraticCurveTo(hx + 16, hy + 45, hx + 27, hy + 33);
        c.quadraticCurveTo(hx + 16.5, hy + 20, hx + 15, hy + 3);
        c.closePath(); c.fill();
        // 목덜미 그늘 (머리·모자 아래) + 승모근 하이라이트
        var nkSh = c.createLinearGradient(0, hy + 8, 0, hy + 42);
        nkSh.addColorStop(0, 'rgba(118,64,28,.5)'); nkSh.addColorStop(1, 'rgba(118,64,28,0)');
        c.fillStyle = nkSh;
        c.beginPath(); c.ellipse(hx, hy + 16, 19, 12, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = 'rgba(255,236,210,.26)';
        c.beginPath(); c.ellipse(hx - 13, hy + 28, 8, 3.6, -0.55, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.ellipse(hx + 13, hy + 28, 8, 3.6, 0.55, 0, Math.PI * 2); c.fill();
        // 머리카락 (모자 아래 삐져나온 뒤통수 머리 — 얇은 반달 모양)
        c.fillStyle = '#241c14';
        c.beginPath(); c.ellipse(hx, hy + 13.4, 18.5, 4.2, 0, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.ellipse(hx - 20, hy + 11.5, 3.2, 4.8, 0.25, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.ellipse(hx + 20, hy + 11.5, 3.2, 4.8, -0.25, 0, Math.PI * 2); c.fill();
        // 모자 크라운 (둥근 돔 — 뒤통수에 자연스럽게 앉는다)
        var capG = c.createRadialGradient(hx - 9, hy - 15, 3, hx - 2, hy - 4, 36);
        capG.addColorStop(0, '#4a72f0'); capG.addColorStop(0.5, '#2748b6'); capG.addColorStop(1, '#111a4e');
        c.fillStyle = capG;
        c.beginPath();
        c.moveTo(hx - 26.5, hy + 5);
        c.bezierCurveTo(hx - 27.5, hy - 14, hx - 15, hy - 29, hx, hy - 29);
        c.bezierCurveTo(hx + 15, hy - 29, hx + 27.5, hy - 14, hx + 26.5, hy + 5);
        c.quadraticCurveTo(hx + 13, hy + 11.5, hx, hy + 11.5);
        c.quadraticCurveTo(hx - 13, hy + 11.5, hx - 26.5, hy + 5);
        c.closePath(); c.fill();
        c.strokeStyle = 'rgba(8,12,44,.68)'; c.lineWidth = 2; c.stroke();
        // 패널 이음선 (위 버튼 → 뒤통수)
        c.strokeStyle = 'rgba(8,12,44,.42)'; c.lineWidth = 1.6;
        c.beginPath(); c.moveTo(hx, hy - 28.5); c.lineTo(hx, hy + 9); c.stroke();
        c.beginPath(); c.moveTo(hx, hy - 28.5); c.quadraticCurveTo(hx - 15, hy - 17, hx - 19.5, hy + 3.6); c.stroke();
        c.beginPath(); c.moveTo(hx, hy - 28.5); c.quadraticCurveTo(hx + 15, hy - 17, hx + 19.5, hy + 3.6); c.stroke();
        // 통풍구
        c.fillStyle = 'rgba(8,12,44,.55)';
        var vents = [[-7.5, -15], [-10.5, -7], [-13.2, 1], [7.5, -15], [10.5, -7], [13.2, 1]];
        for (var vh = 0; vh < vents.length; vh++) {
          c.beginPath(); c.ellipse(hx + vents[vh][0], hy + vents[vh][1], 1.1, 1.5, 0, 0, Math.PI * 2); c.fill();
        }
        // 광택 (왼쪽 위)
        c.fillStyle = 'rgba(160,192,255,.28)';
        c.beginPath(); c.ellipse(hx - 11, hy - 17.5, 10, 4.2, -0.5, 0, Math.PI * 2); c.fill();
        // 챙 끝 (좌우로 살짝 보이는 곡선 챙)
        c.fillStyle = '#16296b'; c.strokeStyle = 'rgba(8,12,44,.6)'; c.lineWidth = 1.4;
        c.beginPath(); c.moveTo(hx - 23.5, hy - 11); c.quadraticCurveTo(hx - 34.5, hy - 8, hx - 33, hy + 1);
        c.quadraticCurveTo(hx - 28.5, hy - 2, hx - 24.2, hy + 0.5); c.closePath(); c.fill(); c.stroke();
        c.beginPath(); c.moveTo(hx + 23.5, hy - 11); c.quadraticCurveTo(hx + 34.5, hy - 8, hx + 33, hy + 1);
        c.quadraticCurveTo(hx + 28.5, hy - 2, hx + 24.2, hy + 0.5); c.closePath(); c.fill(); c.stroke();
        // 뒷조절 스트랩 + 버클
        c.fillStyle = '#12203a';
        c.beginPath(); c.moveTo(hx - 12, hy + 2.6); c.quadraticCurveTo(hx, hy + 8.6, hx + 12, hy + 2.6);
        c.lineTo(hx + 11, hy + 7.6); c.quadraticCurveTo(hx, hy + 13.6, hx - 11, hy + 7.6); c.closePath(); c.fill();
        c.fillStyle = '#ffd24d'; c.beginPath(); c.arc(hx, hy - 28.5, 3.2, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#c9d4ff'; rr(c, hx - 3.4, hy + 7.4, 6.8, 4.2, 1.4); c.fill();
        c.fillStyle = '#12203a'; rr(c, hx - 1.3, hy + 8.5, 2.6, 2, 0.6); c.fill();
        // 귀 (모자 옆 아래에 작게)
        c.fillStyle = '#e8b88a'; c.strokeStyle = 'rgba(20,26,60,.42)'; c.lineWidth = 1.3;
        c.beginPath(); c.ellipse(hx - 26.5, hy + 10, 3.6, 6.2, 0.16, 0, Math.PI * 2); c.fill(); c.stroke();
        c.beginPath(); c.ellipse(hx + 26.5, hy + 10, 3.6, 6.2, -0.16, 0, Math.PI * 2); c.fill(); c.stroke();
        // 칼라 금색 띠 (목 아래를 감싸는 뒤쪽 테두리 — 목 위에 덧그림)
        var colX = cx + rockDx, colY = AY + rockDy + bob * 0.5 - 4;
        c.strokeStyle = '#ffd24d'; c.lineWidth = 4.4; c.lineCap = 'round';
        c.beginPath(); c.ellipse(colX, colY + 1, 21.5, 7.0, 0, 0.07 * Math.PI, 0.93 * Math.PI); c.stroke();
        c.strokeStyle = 'rgba(8,12,44,.3)'; c.lineWidth = 1.5;
        c.beginPath(); c.ellipse(colX, colY + 1, 21.5, 7.0, 0, 0.04 * Math.PI, 0.96 * Math.PI); c.stroke();

        /* ── 던지는 팔 (오른팔): 삼각근 → 소매 → 팔꿈치 → 손목 → 손 (근육질 곡선) ── */
        var shX = cx + 58 + rockDx + twist * 16, shY = AY + 20 + rockDy + bob * 0.5;
        var ex = pose.elbX, ey = pose.elbY;
        var tdx = handX - ex, tdy = handY - ey, tlen = Math.sqrt(tdx * tdx + tdy * tdy) || 1;
        var tux = tdx / tlen, tuy = tdy / tlen;               // 팔꿈치 → 손 방향
        var wrX = handX - tux * 15.5, wrY = handY - tuy * 15.5; // 손목
        var tLen = Math.sqrt((ex - shX) * (ex - shX) + (ey - shY) * (ey - shY)) || 1;
        var td1 = { x: (ex - shX) / tLen, y: (ey - shY) / tLen };
        var tCuff = { x: shX + td1.x * tLen * 0.64, y: shY + td1.y * tLen * 0.64 };
        // 팔뚝 (소매 속에서 팔꿈치를 지나 손목까지 — 이두·전완 볼록)
        ptLimb(c, [{ x: tCuff.x + td1.x * 2, y: tCuff.y + td1.y * 2 }, { x: ex, y: ey }, { x: wrX + tux * 3, y: wrY + tuy * 3 }],
          [12.2, 14.4, 9.0], '#f8d3aa', '#e8b88a', '#a9683c', 'rgba(112,64,30,.55)', 1.6, 12);
        // 소매 (어깨 → 팔꿈치 앞 — 넓어지는 삼각근)
        ptLimb(c, [{ x: shX - 3, y: shY }, { x: (shX + tCuff.x) / 2 + 1, y: (shY + tCuff.y) / 2 + 0.5 }, tCuff],
          [18.4, 17.4, 14.6], '#4a6ae0', '#22327e', '#10173f', 'rgba(8,12,44,.6)', 1.8, 10);
        // 삼각근 캡 (둥근 어깨)
        var tdg = c.createRadialGradient(shX - 5, shY - 6, 2, shX, shY, 21);
        tdg.addColorStop(0, '#4d6de4'); tdg.addColorStop(0.55, '#2a44a8'); tdg.addColorStop(1, '#131e5c');
        c.fillStyle = tdg;
        c.beginPath(); c.ellipse(shX, shY, 17.5, 17, 0.2, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(8,12,44,.5)'; c.lineWidth = 1.8; c.stroke();
        // 소매 끝 금색 테두리
        var tcn = { x: -td1.y, y: td1.x };
        c.strokeStyle = '#ffd24d'; c.lineWidth = 4.2;
        c.beginPath();
        c.moveTo(tCuff.x + td1.x * 6.6 + tcn.x * 11.4, tCuff.y + td1.y * 6.6 + tcn.y * 11.4);
        c.lineTo(tCuff.x + td1.x * 6.6 - tcn.x * 11.4, tCuff.y + td1.y * 6.6 - tcn.y * 11.4);
        c.stroke();
        // 손바닥 (공 뒤·손목 쪽에서 받치는 손 — 둥근 형태)
        c.save();
        c.translate(handX, handY); c.rotate(Math.atan2(tuy, tux));
        var pG = c.createLinearGradient(0, -12, 0, 12);
        pG.addColorStop(0, '#f8d3aa'); pG.addColorStop(0.5, '#e8b88a'); pG.addColorStop(1, '#a96a3c');
        c.fillStyle = pG; c.strokeStyle = 'rgba(104,58,26,.6)'; c.lineWidth = 1.6;
        c.beginPath(); c.ellipse(-5.5, 2.2, 12.6, 11.4, 0, 0, Math.PI * 2); c.fill(); c.stroke();
        c.fillStyle = 'rgba(255,236,210,.32)';
        c.beginPath(); c.ellipse(-8.5, -3.2, 7.2, 3.4, -0.18, 0, Math.PI * 2); c.fill();
        if (!holding) {
          // 빈 손(팔로우 스루): 펴진 손가락 세 개 + 엄지
          for (var f = 0; f < 3; f++) {
            var fy = -5.2 + f * 5.2;
            ptLimb(c, [{ x: 2, y: fy }, { x: 9, y: fy * 1.22 + 0.6 }, { x: 16 - f * 1.4, y: fy * 1.42 + 1 }], [3.3, 2.8, 2.1], '#f8d3aa', '#e8b88a', '#a96a3c', 'rgba(104,58,26,.55)', 1.2, 6);
          }
          ptLimb(c, [{ x: -3, y: -7 }, { x: 3.5, y: -12.5 }, { x: 8.5, y: -13 }], [3.5, 3.0, 2.2], '#f8d3aa', '#e8b88a', '#a96a3c', 'rgba(104,58,26,.55)', 1.2, 6);
        }
        c.restore();
        // 손목 밴드
        ptLimb(c, [{ x: wrX - tux * 2.5, y: wrY - tuy * 2.5 }, { x: wrX + tux * 2.5, y: wrY + tuy * 2.5 }],
          [8.6, 8.2], '#ffffff', '#e8edff', '#aeb8d8', 'rgba(40,50,100,.45)', 1.3, 4);
        c.restore();
      }

      /* ── 스트라이크 존 (콤팩트) ── */
      function drawZone(c) {
        var pulse = 0.5 + 0.5 * Math.sin(S.time * 3.4);
        c.save();
        c.fillStyle = S.phase === 'aim' ? 'rgba(255,255,255,.08)' : 'rgba(255,255,255,.05)';
        c.fillRect(ZONE.x0, ZONE.y0, ZONE.x1 - ZONE.x0, ZONE.y1 - ZONE.y0);
        // 바깥 테두리
        c.strokeStyle = 'rgba(255,255,255,' + (S.phase === 'aim' ? 0.92 : 0.6) + ')';
        c.lineWidth = 2.0;
        c.strokeRect(ZONE.x0, ZONE.y0, ZONE.x1 - ZONE.x0, ZONE.y1 - ZONE.y0);
        // 3×3 격자
        c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 1.1;
        var i, gx, gy;
        for (i = 1; i < 3; i++) {
          gx = ZONE.x0 + (ZONE.x1 - ZONE.x0) * i / 3;
          gy = ZONE.y0 + (ZONE.y1 - ZONE.y0) * i / 3;
          c.beginPath(); c.moveTo(gx, ZONE.y0); c.lineTo(gx, ZONE.y1); c.stroke();
          c.beginPath(); c.moveTo(ZONE.x0, gy); c.lineTo(ZONE.x1, gy); c.stroke();
        }
        // 코너 타깃 (금색 ㄱ자)
        if (S.phase === 'aim' || S.phase === 'gauge') {
          c.strokeStyle = 'rgba(255,214,90,' + (0.55 + 0.4 * pulse) + ')';
          c.lineWidth = 2.2; c.lineCap = 'round';
          var L = 8, cs = [[ZONE.x0 + 2, ZONE.y0 + 2, 1, 1], [ZONE.x1 - 2, ZONE.y0 + 2, -1, 1], [ZONE.x0 + 2, ZONE.y1 - 2, 1, -1], [ZONE.x1 - 2, ZONE.y1 - 2, -1, -1]];
          for (i = 0; i < cs.length; i++) {
            var qq = cs[i];
            c.beginPath();
            c.moveTo(qq[0] + qq[2] * L, qq[1]); c.lineTo(qq[0], qq[1]); c.lineTo(qq[0], qq[1] + qq[3] * L);
            c.stroke();
          }
        }
        c.restore();
      }

      function easeOut(p) { return 1 - Math.pow(1 - p, 3); }

      /* ── 마구 궤적선: 손(REL)에서 홈플레이트(aim)까지 꺾여 날아가는 길 ──
         drawPitchCurve: 글로우 + 색선 + 흐르는 흰 점선 + 도착 화살촉
         traveled: 0..1 — 실제로 날아간 구간을 더 밝게 덧그린다 */
      function drawPitchCurve(c, m, aim, alpha, arrow, traveled) {
        if (!m || !aim) return;
        var pts = pathPoints(m, aim, 0.02, 1, 30);
        if (pts.length < 2) return;
        // 1) 글로우 (번개 마구는 보라빛 번개 글로우 한 겹 더)
        c.save();
        c.globalAlpha = 0.40 * alpha;
        c.strokeStyle = m.color; c.lineWidth = 14.5; c.lineCap = 'round'; c.lineJoin = 'round';
        c.shadowColor = m.color; c.shadowBlur = 16;
        c.beginPath(); c.moveTo(pts[0].x, pts[0].y);
        for (var i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y);
        c.stroke();
        if (m.bolt) {
          c.globalAlpha = 0.42 * alpha;
          c.strokeStyle = '#b06bff'; c.lineWidth = 19; c.shadowColor = '#b06bff'; c.shadowBlur = 20;
          c.beginPath(); c.moveTo(pts[0].x, pts[0].y);
          for (i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y);
          c.stroke();
        }
        c.restore();
        // 2) 본선 (어두운 테두리 → 구종 색)
        strokePath(c, pts, 'rgba(8,14,44,.80)', 7.6, 0.9 * alpha);
        strokePath(c, pts, m.color, 4.9, 1.0 * alpha);
        strokePath(c, pts, m.accent || '#ffffff', 1.6, 0.6 * alpha);
        // 3) 흐르는 점선 (손 → 홈 방향으로 흘러간다)
        c.save();
        c.globalAlpha = 0.95 * alpha;
        c.setLineDash([6, 9]); c.lineDashOffset = -((S.time * 90) % 15);
        c.strokeStyle = 'rgba(255,255,255,.96)'; c.lineWidth = 2.0; c.lineCap = 'round';
        c.beginPath(); c.moveTo(pts[0].x, pts[0].y);
        for (var j = 1; j < pts.length; j++) c.lineTo(pts[j].x, pts[j].y);
        c.stroke();
        c.restore();
        // 4) 날아간 구간 밝게
        if (traveled && traveled > 0.03) {
          var tp = pathPoints(m, aim, 0.02, 0.02 + 0.98 * clamp(traveled, 0, 1), Math.max(4, Math.round(26 * traveled)));
          strokePath(c, tp, 'rgba(255,255,255,.95)', 2.2, 0.95 * alpha);
        }
        // 5) 화살촉
        if (arrow) {
          var e = pts[pts.length - 1], q = pts[pts.length - 4];
          var ang = Math.atan2(e.y - q.y, e.x - q.x);
          c.save();
          c.globalAlpha = alpha;
          c.translate(e.x, e.y); c.rotate(ang);
          c.fillStyle = m.color;
          c.strokeStyle = 'rgba(8,14,44,.65)'; c.lineWidth = 1.8; c.lineJoin = 'round';
          c.beginPath(); c.moveTo(13.5, 0); c.lineTo(-6, -7.6); c.lineTo(-1.8, 0); c.lineTo(-6, 7.6); c.closePath();
          c.fill(); c.stroke();
          c.restore();
        }
      }
      /* 비행·와인드업·결과 중 궤적선 연출 */
      function drawPathFx(c) {
        var m = S.pitch;
        if (!m || !m.aim || !m.res) return;
        if (S.phase === 'windup') {
          drawPitchCurve(c, m, m.aim, 0.80, true, 0);
        } else if (S.phase === 'flight') {
          // 예정 궤적은 옅게 깔고, 실제 날아간 자리는 아래의 구종별 리본 잔상(drawPitchTrail)이 선명하게 그린다
          drawPitchCurve(c, m, m.aim, 0.26, false, 0);
        } else if (S.phase === 'result') {
          var a = (S.catchFlash > 0 ? 0.30 : 0.16);
          drawPitchCurve(c, m, m.aim, a, false, 0);
        }
      }

      /* ── 조준 UI (조준점·마구 궤적선·콤팩트 예상 도착점·파워 게이지) ── */
      function drawAim(c) {
        if ((S.phase !== 'aim' && S.phase !== 'gauge') || S.over) return;
        var m = (S.phase === 'gauge' && S.pitch) ? S.pitch : pitchModel(S.spin, S.power, S.wind);
        var fx = S.aim.x, fy = S.aim.y;         // 예상 도착점 = 조준점 (변화구도 조준점에 꽂힌다)
        var dxOut = Math.max(0, ZONE.x0 - fx, fx - ZONE.x1);
        var dyOut = Math.max(0, ZONE.y0 - fy, fy - ZONE.y1);
        var outDist = Math.sqrt(dxOut * dxOut + dyOut * dyOut);
        var inZone = outDist <= 0.5;
        c.save();
        // 타자가 처음 읽는 직선(초기 진행 방향 연장선) — 변화구가 그 선에서 얼마나 벗어나 꽂히는지 한눈에 보인다
        if (Math.sqrt(m.bx * m.bx + m.by * m.by) >= 14) {
          var gex = S.aim.x - m.bx, gey = S.aim.y - m.by;
          c.save();
          c.globalAlpha = S.phase === 'gauge' ? 0.22 : 0.34;
          c.strokeStyle = '#ffffff'; c.lineWidth = 1.5; c.setLineDash([3, 6]);
          c.lineDashOffset = -((S.time * 40) % 9);
          c.beginPath(); c.moveTo(REL.x, REL.y); c.lineTo(gex, gey); c.stroke();
          c.setLineDash([]);
          c.globalAlpha = S.phase === 'gauge' ? 0.34 : 0.55;
          c.strokeStyle = '#ffffff'; c.lineWidth = 1.4;
          c.beginPath(); c.arc(gex, gey, 3.6, 0, Math.PI * 2); c.stroke();
          c.restore();
        }
        // 마구 궤적선 — 손에서 홈플레이트까지 꺾여 날아가는 길 (글로우 + 색선 + 흐르는 점선 + 화살촉)
        drawPitchCurve(c, m, S.aim, S.phase === 'gauge' ? 0.65 : 1, true, 0);
        // 예상 도착점 마커 (콤팩트)
        var okCol = inZone ? '#7dffa8' : '#ff8a5a';
        var edgeIn = inZone ? Math.min(fx - ZONE.x0, ZONE.x1 - fx, fy - ZONE.y0, ZONE.y1 - fy) : 0;
        var corner = inZone && edgeIn <= CORNER;
        if (corner) okCol = '#ffd24d';
        var pr = 4.4 + Math.sin(S.time * 5) * 0.6;
        c.strokeStyle = okCol; c.lineWidth = 1.8;
        c.beginPath(); c.arc(fx, fy, pr, 0, Math.PI * 2); c.stroke();
        c.fillStyle = okCol;
        c.beginPath(); c.arc(fx, fy, 1.8, 0, Math.PI * 2); c.fill();
        c.font = '900 8px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        var tag = !inZone ? '볼!' : (corner ? '코너!' : '스트라이크');
        var tw = c.measureText(tag).width + 9;
        var tyy = fy - 14; if (tyy < ZONE.y0 - 13) tyy = fy + 16;
        c.fillStyle = 'rgba(8,14,44,.82)';
        rr(c, fx - tw / 2, tyy - 7.5, tw, 15, 7.5); c.fill();
        c.strokeStyle = okCol; c.lineWidth = 1.2; c.stroke();
        c.fillStyle = okCol; c.fillText(tag, fx, tyy + 0.5);
        // 조준점 (십자선 원 — 콤팩트)
        var ax = S.aim.x, ay = S.aim.y;
        c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 1.7;
        c.beginPath(); c.arc(ax, ay, 6.4, 0, Math.PI * 2); c.stroke();
        c.beginPath();
        c.moveTo(ax - 10.5, ay); c.lineTo(ax - 4, ay); c.moveTo(ax + 4, ay); c.lineTo(ax + 10.5, ay);
        c.moveTo(ax, ay - 10.5); c.lineTo(ax, ay - 4); c.moveTo(ax, ay + 4); c.lineTo(ax, ay + 10.5);
        c.stroke();
        c.fillStyle = 'rgba(255,255,255,.95)';
        c.beginPath(); c.arc(ax, ay, 1.5, 0, Math.PI * 2); c.fill();
        // 슬링샷 당기는 선
        if (drag && drag.pulling) {
          c.setLineDash([5, 4]);
          c.strokeStyle = 'rgba(255,226,122,.9)'; c.lineWidth = 2.6;
          c.beginPath(); c.moveTo(REL.x, REL.y); c.lineTo(drag.x, drag.y); c.stroke();
          c.setLineDash([]);
          c.fillStyle = 'rgba(255,226,122,.25)'; c.strokeStyle = '#ffe27a'; c.lineWidth = 2.2;
          c.beginPath(); c.arc(drag.x, drag.y, 8, 0, Math.PI * 2); c.fill(); c.stroke();
        }
        if (S.phase === 'aim') {
          // 파워 게이지
          var gw = 240, gh = 13, gx0 = (W - gw) / 2, gy0 = H - 52;
          c.fillStyle = 'rgba(10,16,40,.82)';
          rr(c, gx0 - 14, gy0 - 10, gw + 28, gh + 40, 12); c.fill();
          c.strokeStyle = 'rgba(255,226,122,.9)'; c.lineWidth = 2; c.stroke();
          c.fillStyle = 'rgba(255,255,255,.18)';
          rr(c, gx0, gy0, gw, gh, 6.5); c.fill();
          var pg = c.createLinearGradient(gx0, 0, gx0 + gw, 0);
          pg.addColorStop(0, '#58c7ff'); pg.addColorStop(0.55, '#7dffa8'); pg.addColorStop(1, '#ffd24d');
          c.fillStyle = pg;
          rr(c, gx0, gy0, Math.max(8, gw * S.power / 100), gh, 6.5); c.fill();
          c.fillStyle = '#ffffff';
          c.font = '900 12px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
          c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText((drag && drag.pulling ? '놓으면 게이지 시작!  ' : '') + (m.bolt ? '⚡번개 마구 ' : '') + m.name + ' · 파워 ' + S.power + '% · ' + m.kmh + 'km/h', W / 2, gy0 + gh + 15);
          // 공 안내 칩 (조준 중에만 — 존 위쪽 잔디에 띄운다)
          if (!drag || !drag.pulling) {
            var hint = '🧤 공을 당겨 놓거나 톡 탭 → ① 제구력 → ② 스피드 게이지!';
            c.font = '900 11px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
            var hw = c.measureText(hint).width + 22;
            c.fillStyle = 'rgba(8,14,44,.86)';
            rr(c, W / 2 - hw / 2, 66, hw, 22, 11); c.fill();
            c.strokeStyle = 'rgba(255,226,122,.6)'; c.lineWidth = 1.3; c.stroke();
            c.fillStyle = '#ffe27a'; c.fillText(hint, W / 2, 77.5);
          }
        }
        c.restore();
      }

      /* ── 2단계 왕복 게이지 ──
         ① 제구력(위): 중앙 기준선(스윗스팟)에 맞출수록 조준한 곳에 정확히 꽂히고 변화 각도 100%
         ② 스피드(아래): 왼쪽(느리게) ↔ 오른쪽(빠르게) 원하는 구속에서 누르면 그 구속으로 투구 */
      var GAUGE_UI = { gx0: 276, gw: 408, gh: 24, py: 384, ph: 190 };
      function gradeText(grade, live) {
        if (grade === 'perfect') return live ? '지금! 완벽 제구 구간!' : '완벽 제구!';
        if (grade === 'good') return live ? '양호 — 조금만 더!' : '양호';
        if (grade === 'shake') return live ? '흔들림 주의!' : '흔들림';
        return live ? '실투 위험!' : '실투!';
      }
      function gradeColor(grade) {
        return grade === 'perfect' ? '#9fffc4' : (grade === 'good' ? '#ffe27a' : (grade === 'shake' ? '#ffb15a' : '#ff8a8a'));
      }
      function drawGauge(c) {
        if (S.over || !S.gauge) return;
        var g = S.gauge, step = g.step;
        var gx0 = GAUGE_UI.gx0, gw = GAUGE_UI.gw, gh = GAUGE_UI.gh;
        var cx = gx0 + gw / 2;
        var xFor = function (q) { return cx + q * (gw / 2 - 10); };
        var py = GAUGE_UI.py, ph = GAUGE_UI.ph;
        var row1Y = py + 66, bar1Y = py + 74, cap1Y = bar1Y + gh + 14;
        var row2Y = cap1Y + 18, bar2Y = row2Y + 8, cap2Y = bar2Y + gh + 14;

        function track(kind, gy, p, mode, grade) {
          var active = mode === 'active', locked = mode === 'locked';
          var dim = active ? 1 : (locked ? 0.72 : 0.32);
          c.save();
          c.fillStyle = 'rgba(255,255,255,' + (active ? 0.15 : 0.08) + ')';
          rr(c, gx0, gy, gw, gh, gh / 2); c.fill();
          c.save();
          rr(c, gx0, gy, gw, gh, gh / 2); c.clip();
          if (kind === 'ctrl') {
            c.globalAlpha = dim;
            c.fillStyle = 'rgba(255,80,96,.60)';
            c.fillRect(gx0, gy, xFor(-GAUGE.WILD) - gx0, gh);
            c.fillRect(xFor(GAUGE.WILD), gy, gx0 + gw - xFor(GAUGE.WILD), gh);
            c.fillStyle = 'rgba(255,206,80,.50)';
            c.fillRect(xFor(-GAUGE.GOOD), gy, xFor(GAUGE.GOOD) - xFor(-GAUGE.GOOD), gh);
            var sg = c.createLinearGradient(0, gy, 0, gy + gh);
            sg.addColorStop(0, 'rgba(170,255,205,.98)'); sg.addColorStop(1, 'rgba(60,235,150,.98)');
            c.fillStyle = sg;
            c.fillRect(xFor(-GAUGE.PERFECT), gy, xFor(GAUGE.PERFECT) - xFor(-GAUGE.PERFECT), gh);
            c.globalAlpha = 1;
          } else {
            // 스피드: 왼쪽 파랑(느리게) → 오른쪽 주황·빨강(빠르게)
            c.globalAlpha = active ? 1 : (locked ? 0.85 : 0.30);
            var pgd = c.createLinearGradient(gx0, 0, gx0 + gw, 0);
            pgd.addColorStop(0, '#2f7cf6'); pgd.addColorStop(0.34, '#36d3ff');
            pgd.addColorStop(0.56, '#ffe14d'); pgd.addColorStop(0.80, '#ff9f1c'); pgd.addColorStop(1, '#ff3d54');
            c.fillStyle = pgd;
            c.fillRect(gx0, gy, gw, gh);
            c.globalAlpha = 1;
          }
          // 구분 눈금
          c.globalAlpha = active ? 0.8 : 0.45;
          c.strokeStyle = 'rgba(8,14,44,.5)'; c.lineWidth = 1.5;
          for (var i = 1; i < 10; i++) {
            if (i === 5) continue;
            var tx = gx0 + gw * i / 10;
            c.beginPath(); c.moveTo(tx, gy + gh * 0.3); c.lineTo(tx, gy + gh - gh * 0.3); c.stroke();
          }
          c.globalAlpha = 1;
          c.restore();
          // 중앙 기준선
          if (active || locked) {
            var pulse = active ? 0.5 + 0.5 * Math.sin(S.time * 10) : 0;
            c.save();
            c.shadowColor = kind === 'ctrl' ? 'rgba(160,255,190,.95)' : 'rgba(255,255,255,.9)';
            c.shadowBlur = active ? 7 + pulse * 6 : 0;
            c.strokeStyle = kind === 'ctrl' ? '#f2ffb8' : 'rgba(255,255,255,.85)';
            c.lineWidth = active ? 3.4 : 2.2; c.lineCap = 'round';
            c.beginPath(); c.moveTo(cx, gy - (active ? 6 : 3)); c.lineTo(cx, gy + gh + (active ? 6 : 3)); c.stroke();
            c.restore();
          }
          // 바늘
          if (mode === 'wait') return;
          var nx = xFor(clamp(p, -1, 1));
          var nCol = locked ? gradeColor(grade) : '#fff7c9';
          c.save();
          c.shadowColor = locked ? gradeColor(grade) : 'rgba(255,238,150,.95)';
          c.shadowBlur = active ? 10 : 6;
          c.fillStyle = nCol;
          rr(c, nx - 2.8, gy - 6, 5.6, gh + 12, 2.8); c.fill();
          c.restore();
          c.fillStyle = locked ? gradeColor(grade) : '#ffe27a';
          c.strokeStyle = 'rgba(8,14,44,.8)'; c.lineWidth = 1.4;
          var triY = gy - (locked ? 6 : 10);
          c.beginPath();
          c.moveTo(nx, gy - 3); c.lineTo(nx - 6, triY); c.lineTo(nx + 6, triY);
          c.closePath(); c.fill(); c.stroke();
        }

        var p1 = (step === 1) ? gaugePos() : (g.pCtrl != null ? g.pCtrl : 0);
        var p2 = (step === 2) ? gaugePos() : 0;
        var liveCtrl = gaugeGrade(p1);
        var ctrlLockedGrade = g.ctrlGrade || liveCtrl;
        var m = S.pitch;
        var liveRatio = GAUGE.SPEED_W_MIN + (GAUGE.SPEED_W_MAX - GAUGE.SPEED_W_MIN) * clamp((p2 + 1) / 2, 0, 1);
        var liveKmh = m ? Math.round(m.baseKmh * liveRatio) : 0;
        var pctOf = function (ratio) { return Math.round(ratio * 100) + '%'; };

        c.save();
        /* 패널 */
        c.fillStyle = 'rgba(8,14,44,.93)';
        rr(c, gx0 - 24, py, gw + 48, ph, 16); c.fill();
        c.strokeStyle = step === 1 ? 'rgba(125,243,255,.95)' : 'rgba(255,200,90,.95)';
        c.lineWidth = 2.4; c.stroke();
        /* 헤더: 지금 어느 단계인지 한눈에 */
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '900 17px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
        c.fillStyle = step === 1 ? '#9fe8ff' : '#ffe27a';
        c.fillText(step === 1 ? '① 제구력 맞추기 — 중앙 기준선에 맞춰 Space / 클릭!'
                             : '② 스피드 맞추기 — 원하는 구속에서 Space / 클릭!', cx, py + 21);
        /* 현재 상태 줄 */
        c.font = '900 13.5px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
        if (step === 1) {
          c.fillStyle = gradeColor(liveCtrl);
          c.fillText(gradeText(liveCtrl, true), cx, py + 41);
        } else {
          c.fillStyle = '#cfe0ff';
          c.fillText('✓ 제구력 ' + gradeText(ctrlLockedGrade, false) + '  ·  지금 구속 ' + liveKmh + 'km/h (' + pctOf(liveRatio) + ')', cx, py + 41);
        }

        /* ① 제구력 줄 */
        c.font = '900 14.5px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
        c.textAlign = 'left';
        c.fillStyle = step === 1 ? '#9fe8ff' : 'rgba(160,200,235,.75)';
        c.fillText('① 제구력', gx0, row1Y);
        c.textAlign = 'right';
        if (step === 1) {
          c.fillStyle = '#ffe27a'; c.font = '800 12.5px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
          c.fillText('중앙 = 완벽 제구', gx0 + gw, row1Y);
        } else {
          c.fillStyle = gradeColor(ctrlLockedGrade); c.font = '900 13.5px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
          c.fillText('✓ ' + gradeText(ctrlLockedGrade, false), gx0 + gw, row1Y);
        }
        track('ctrl', bar1Y, p1, step === 1 ? 'active' : 'locked', ctrlLockedGrade);
        c.font = '900 10px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
        c.textAlign = 'left'; c.fillStyle = step === 1 ? '#ff9aa6' : 'rgba(255,154,166,.6)';
        c.fillText('실투', gx0 + 4, cap1Y);
        c.textAlign = 'right'; c.fillText('실투', gx0 + gw - 4, cap1Y);
        c.textAlign = 'center'; c.fillStyle = step === 1 ? '#9fffc4' : 'rgba(159,255,196,.6)';
        c.fillText('완벽 제구', cx, cap1Y);

        /* ② 스피드 줄 */
        c.font = '900 14.5px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
        c.textAlign = 'left';
        c.fillStyle = step === 2 ? '#ffe27a' : 'rgba(255,226,122,.55)';
        c.fillText('② 스피드', gx0, row2Y);
        c.textAlign = 'right';
        if (step === 1) {
          c.fillStyle = 'rgba(200,212,255,.6)'; c.font = '800 12.5px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
          c.fillText('제구력 확정 후 시작', gx0 + gw, row2Y);
        } else {
          c.fillStyle = '#ffe27a'; c.font = '900 13.5px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
          c.fillText(liveKmh + ' km/h (' + pctOf(liveRatio) + ')', gx0 + gw, row2Y);
        }
        track('speed', bar2Y, p2, step === 2 ? 'active' : 'wait', 'good');
        c.font = '900 10px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
        c.textAlign = 'left'; c.fillStyle = step === 2 ? '#7cc4ff' : 'rgba(124,196,255,.55)';
        c.fillText('🐢 느리게', gx0 + 4, cap2Y);
        c.textAlign = 'right'; c.fillStyle = step === 2 ? '#ff9a8a' : 'rgba(255,154,138,.55)';
        c.fillText('빠르게 🐇', gx0 + gw - 4, cap2Y);
        c.textAlign = 'center'; c.fillStyle = step === 2 ? '#fff2b8' : 'rgba(255,242,184,.55)';
        c.fillText('완급 조절', cx, cap2Y);
        c.restore();
      }

      /* ── 구종별 마구 궤적 잔상(리본) — 공이 지나간 길을 구종 색·연출로 선명하게 그린다 ──
         flame(직구 불꽃) · blade(슬라이더 노란 칼선) · arc(커브 파란 큰 호) · dive(포크 초록 급강하) · fade(체인지업 분홍 물결)
         번개 마구(bolt)면 무지개 번개가 지지직 따라붙는다 */
      function drawPitchTrail(c) {
        var m = S.pitch, tr = S.trail, n = tr.length, i;
        if (!tr || n < 2) return;
        var style = m ? (m.fxStyle || 'line') : 'line';
        var col = m ? m.color : '#fff6c2';
        var acc = m ? (m.accent || '#ffffff') : '#ffffff';
        var t = S.time;
        var a, b, k, lf, w;
        /* ② 스피드 게이지 완급 연출: 느린 공은 잔상이 가늘고 옅게, 빠른 공은 굵고 밝게 + 스피드선 */
        var spd = (m && m.speedRatio) ? clamp((m.speedRatio - GAUGE.SPEED_W_MIN) / (GAUGE.SPEED_W_MAX - GAUGE.SPEED_W_MIN), 0, 1) : 0.5;
        var sfW = 0.78 + 0.55 * spd;        // 리본 굵기 배율 0.78 → 1.33
        var sfA = 0.58 + 0.62 * spd;        // 리본 밝기 배율 0.58 → 1.20
        c.save();
        c.lineCap = 'round'; c.lineJoin = 'round';
        // 1) 바깥 글로우 리본
        for (i = 1; i < n; i++) {
          a = tr[i - 1]; b = tr[i]; k = i / (n - 1); lf = clamp(b.life, 0, 1);
          if (lf <= 0.01) continue;
          w = b.r * (0.55 + 1.55 * k);
          c.globalAlpha = clamp(0.14 * lf * (0.35 + 0.65 * k) * sfA, 0, 1);
          c.strokeStyle = col; c.lineWidth = w * (style === 'arc' ? 4.4 : style === 'blade' ? 2.6 : 3.6) * sfW;
          c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
        }
        // 2) 본 리본 + 밝은 코어
        for (i = 1; i < n; i++) {
          a = tr[i - 1]; b = tr[i]; k = i / (n - 1); lf = clamp(b.life, 0, 1);
          if (lf <= 0.01) continue;
          w = b.r * (0.55 + 1.55 * k);
          c.globalAlpha = clamp(0.70 * lf * (0.30 + 0.70 * k) * sfA, 0, 1);
          c.strokeStyle = col; c.lineWidth = w * (style === 'blade' ? 1.0 : style === 'arc' ? 2.2 : 1.6) * sfW;
          c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
          c.globalAlpha = clamp(0.90 * lf * (0.25 + 0.75 * k) * sfA, 0, 1);
          c.strokeStyle = acc; c.lineWidth = Math.max(0.7, w * (style === 'arc' ? 0.66 : 0.5) * sfW);
          c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
        }
        // 2.5) 빠른 공 스피드선 — 구속이 빠를수록 공 뒤로 길게 뻗는 직선 잔상
        if (spd > 0.55 && n > 6) {
          var sfk = (spd - 0.55) / 0.45;                       // 0..1
          var j0 = Math.max(2, n - Math.round(5 + 13 * sfk));
          for (var sl = 0; sl < 3; sl++) {
            var offK = (sl - 1) * (1.1 + 2.2 * sfk);
            c.globalAlpha = 0.62 * sfk;
            c.strokeStyle = sl === 1 ? '#ffffff' : acc;
            c.lineWidth = 1.0 + 1.6 * sfk;
            c.beginPath();
            for (i = j0; i < n; i++) {
              a = tr[i - 1]; b = tr[i]; k = i / (n - 1);
              var sdx = b.x - a.x, sdy = b.y - a.y, sdl = Math.sqrt(sdx * sdx + sdy * sdy) || 1;
              var pxn = -sdy / sdl, pyn = sdx / sdl, oo = offK * k;
              var sx2 = b.x + pxn * oo, sy2 = b.y + pyn * oo;
              if (i === j0) c.moveTo(sx2, sy2); else c.lineTo(sx2, sy2);
            }
            c.stroke();
          }
        }
        // 3) 구종별 잔상 연출
        if (style === 'flame') {
          // 직구 — 타오르는 불꽃 혀 + 불티
          for (i = 2; i < n; i += 2) {
            b = tr[i]; k = i / (n - 1); lf = clamp(b.life, 0, 1); if (lf <= 0.01) continue;
            var fl = 0.55 + 0.45 * Math.sin(t * 36 + i * 1.7);
            var fr = b.r * (1.3 + 2.4 * k) * fl;
            c.globalAlpha = 0.30 * lf * k;
            c.fillStyle = i % 4 === 0 ? '#ffd36b' : '#ff7a2a';
            c.beginPath(); c.arc(b.x + Math.sin(t * 24 + i * 2.1) * 2.4, b.y - fr * 0.3, fr, 0, Math.PI * 2); c.fill();
            c.globalAlpha = 0.6 * lf * k;
            c.fillStyle = '#fff3cf';
            c.beginPath(); c.arc(b.x, b.y, Math.max(0.8, b.r * 0.72 * fl), 0, Math.PI * 2); c.fill();
          }
        } else if (style === 'blade') {
          // 슬라이더 — 날카로운 노란 칼선 + 옆으로 튀는 스파크
          for (i = 3; i < n; i += 2) {
            a = tr[i - 1]; b = tr[i]; k = i / (n - 1); lf = clamp(b.life, 0, 1); if (lf <= 0.01) continue;
            var ddx = b.x - a.x, ddy = b.y - a.y, dl = Math.sqrt(ddx * ddx + ddy * ddy) || 1;
            var nx = -ddy / dl, ny = ddx / dl, hl = (4 + 7 * k) * (0.6 + 0.4 * Math.sin(i * 2.3 + t * 12));
            c.globalAlpha = 0.78 * lf * k;
            c.strokeStyle = '#fff6bf'; c.lineWidth = 1.5;
            c.beginPath(); c.moveTo(b.x - nx * hl, b.y - ny * hl); c.lineTo(b.x + nx * hl, b.y + ny * hl); c.stroke();
          }
        } else if (style === 'arc') {
          // 커브 — 파란 호를 따라 반짝이는 별가루
          for (i = 2; i < n; i += 2) {
            b = tr[i]; k = i / (n - 1); lf = clamp(b.life, 0, 1); if (lf <= 0.01) continue;
            var tw = 0.5 + 0.5 * Math.sin(t * 18 + i * 2.3);
            var ox = Math.sin(i * 1.3) * 7 * k, oy = Math.cos(i * 2.1) * 7 * k - 2;
            c.globalAlpha = 0.75 * lf * k * tw;
            c.fillStyle = '#d6f0ff';
            c.beginPath(); c.arc(b.x + ox, b.y + oy, 1.1 + 1.5 * tw * k, 0, Math.PI * 2); c.fill();
          }
        } else if (style === 'dive') {
          // 포크볼 — 초록 급강하 빗금 (떨어지는 기세)
          for (i = 2; i < n; i += 2) {
            b = tr[i]; k = i / (n - 1); lf = clamp(b.life, 0, 1); if (lf <= 0.01) continue;
            var fall = ((t * 130 + i * 9) % 20);
            c.globalAlpha = 0.6 * lf * k;
            c.strokeStyle = '#a4ffc4'; c.lineWidth = 1.6;
            c.beginPath(); c.moveTo(b.x, b.y + 2); c.lineTo(b.x - 1.2, b.y + 7 + fall * 0.7); c.stroke();
          }
        } else if (style === 'fade') {
          // 체인지업 — 분홍 물결 고리 (느릿느릿 번지는 완급)
          for (i = 3; i < n; i += 5) {
            b = tr[i]; k = i / (n - 1); lf = clamp(b.life, 0, 1); if (lf <= 0.01) continue;
            var ph = (t * 2.2 + i * 0.37) % 1;
            c.globalAlpha = (1 - ph) * 0.6 * lf * k;
            c.strokeStyle = '#ffc2e6'; c.lineWidth = 1.6;
            c.beginPath(); c.arc(b.x, b.y, b.r * (1.3 + ph * 2.8), 0, Math.PI * 2); c.stroke();
          }
        }
        // 4) 번개 마구 — 무지개 번개가 지지직 따라붙는다 (톱니 번개 + 흰 코어)
        if (m && m.bolt) {
          var seed = Math.floor(t * 24);
          var jp = [];
          for (i = 0; i < n; i++) {
            b = tr[i]; k = i / (n - 1); lf = clamp(b.life, 0, 1);
            var amp = b.r * 4.8 * k;
            jp.push({
              x: b.x + (rnd(i * 7.3 + seed * 3.17) - 0.5) * amp,
              y: b.y + (rnd(i * 5.1 + seed * 2.71) - 0.5) * amp,
              lf: lf, k: k
            });
          }
          for (i = 1; i < n; i++) {
            a = jp[i - 1]; b = jp[i];
            if (b.lf <= 0.01) continue;
            k = b.k; lf = b.lf;
            var hue = Math.round((i * 9 + t * 380) % 360);
            c.globalAlpha = 0.72 * lf * (0.35 + 0.65 * k);
            c.strokeStyle = 'hsl(' + hue + ',100%,64%)';
            c.lineWidth = 1.2 + 4.2 * k;
            c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
            c.globalAlpha = 0.95 * lf * (0.35 + 0.65 * k);
            c.strokeStyle = '#ffffff';
            c.lineWidth = 0.8 + 1.5 * k;
            c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
          }
        }
        c.restore();
      }

      /* ── 공 + 잔상 ── */
      function drawTrailAndBall(c) {
        var i, p;
        drawPitchTrail(c);
        var m = S.pitch;
        if (S.phase === 'aim' || S.phase === 'gauge') {
          if (S.phase === 'gauge') return;            // 게이지 패널이 손 위치(REL)를 덮으므로 게이지 중에는 손의 공을 숨긴다
          var bobY = Math.sin(S.time * 1.7) * 1.4 * 1.2;   // 투수 손과 같은 호흡(보브) — 손가락이 공을 정확히 감싼다
          var bx = REL.x, by = REL.y + bobY;
          drawBaseball(c, bx, by, BALL_R0, S.padQ);
          drawPitcherGrip(c, bx, by, BALL_R0);
          // 당김 가능 표시 링 (콤팩트)
          var ringR = 19.5 + Math.sin(S.time * 4) * 1.6;
          c.strokeStyle = 'rgba(255,226,122,.65)'; c.lineWidth = 2.2;
          c.beginPath(); c.arc(bx, by, ringR, 0, Math.PI * 2); c.stroke();
          // 아래 화살표 (아래로 당기라는 안내)
          c.fillStyle = '#ffe27a';
          c.beginPath();
          c.moveTo(bx + 30, by + 1); c.lineTo(bx + 38, by + 1); c.lineTo(bx + 34, by + 10); c.closePath(); c.fill();
          return;
        }
        if (S.phase === 'windup') {
          var wh = windupHand(S.t, S.time);
          drawBaseball(c, wh.x, wh.y, BALL_R0, S.ball.q);
          drawPitcherGrip(c, wh.x, wh.y, BALL_R0);
          return;
        }
        if (S.phase === 'flight' && m) {
          var u = clamp(S.t / m.T, 0, 1);
          var bp = ballPosAt(m, m.aim, u);
          var r = ballRAt(u);
          // 비행 중 공 주변 구종 색 후광 (번개 마구는 더 밝게)
          c.save();
          var fspd = m.speedRatio ? clamp((m.speedRatio - GAUGE.SPEED_W_MIN) / (GAUGE.SPEED_W_MAX - GAUGE.SPEED_W_MIN), 0, 1) : 0.5;
          var hr = r * ((m.bolt ? 4.4 : 3.6) + 1.2 * fspd);     // 빠른 공은 후광도 더 크게
          var hg = c.createRadialGradient(bp.x, bp.y, r * 0.35, bp.x, bp.y, hr);
          hg.addColorStop(0, m.bolt ? 'rgba(255,255,255,.85)' : 'rgba(255,255,255,.55)');
          hg.addColorStop(0.42, m.color);
          hg.addColorStop(1, 'rgba(8,14,44,0)');
          c.globalAlpha = clamp((m.bolt ? 0.62 : 0.46) * (0.62 + 0.66 * fspd), 0, 1); c.fillStyle = hg;
          c.beginPath(); c.arc(bp.x, bp.y, hr, 0, Math.PI * 2); c.fill();
          c.restore();
          drawBaseball(c, bp.x, bp.y, r, S.ball.q);
          return;
        }
        if (S.phase === 'result' && S.ballAnim) {
          var ba = S.ballAnim;
          if (ba.life > 0) {
            if (ba.contact) {
              // 3D 타구 — 원근 투영으로 멀어지며 작아진다
              var pr = project3D(ba);
              var br = Math.max(3.0, ba.size * pr.s);
              var grow = ba.t < 0.07 ? 1 + (1 - ba.t / 0.07) * 0.5 : 1;
              if (!ba.rolled) {
                // 지면 그림자 (높이에 따라 옅고 작게)
                var shk = clamp(1 - ba.H / 460, 0.12, 1);
                c.save();
                c.globalAlpha = 0.26 * shk;
                c.fillStyle = '#05122a';
                c.beginPath(); c.ellipse(pr.x, pr.gy + 1.6, Math.max(2.2, br * 2.3 * shk), Math.max(1, br * 0.62 * shk), 0, 0, Math.PI * 2); c.fill();
                c.restore();
              } else {
                c.save();
                c.globalAlpha = 0.24;
                c.fillStyle = '#05122a';
                c.beginPath(); c.ellipse(pr.x, pr.gy + 1.4, br * 1.7, br * 0.5, 0, 0, Math.PI * 2); c.fill();
                c.restore();
              }
              // 불꽃 글로우 (공 주변 번짐)
              if (ba.kind !== 'out' || ba.t < 0.3) {
                var hg2 = c.createRadialGradient(pr.x, pr.y, br * 0.4, pr.x, pr.y, br * (ba.kind === 'homerun' ? 5.2 : 3.8));
                hg2.addColorStop(0, 'rgba(255,244,200,.85)');
                hg2.addColorStop(0.45, ba.kind === 'homerun' ? 'rgba(255,150,70,.45)' : 'rgba(255,226,122,.38)');
                hg2.addColorStop(1, 'rgba(255,180,80,0)');
                c.save();
                c.fillStyle = hg2;
                c.beginPath(); c.arc(pr.x, pr.y, br * (ba.kind === 'homerun' ? 5.2 : 3.8), 0, Math.PI * 2); c.fill();
                c.restore();
              }
              drawBaseball(c, pr.x, pr.y, br * grow, S.ball.q);
              // 임팩트 직후 속도선 (공 뒤로 짧은 빗금)
              if (ba.t < 0.18 && !ba.rolled) {
                var slk = 1 - ba.t / 0.18;
                c.save();
                c.globalAlpha = slk * 0.8;
                c.strokeStyle = '#ffffff'; c.lineCap = 'round';
                var ang0 = Math.atan2(-ba.vh - 0.4 * Math.abs(ba.vh) - 30, (ba.vx >= 0 ? 1 : -1) * Math.max(50, Math.abs(ba.vx) * 0.55 + ba.vz * 0.25));
                for (var q = 0; q < 4; q++) {
                  var oa = (q - 1.5) * 0.16;
                  var L = 16 + q * 5;
                  c.lineWidth = 2.4 - q * 0.3;
                  c.beginPath();
                  c.moveTo(pr.x - Math.cos(ang0 + oa) * (br + 4), pr.y - Math.sin(ang0 + oa) * (br + 4));
                  c.lineTo(pr.x - Math.cos(ang0 + oa) * (br + 4 + L), pr.y - Math.sin(ang0 + oa) * (br + 4 + L));
                  c.stroke();
                }
                c.restore();
              }
            } else if (ba.catchT >= 0) {
              // 미트로 빨려 들어가는 공
              var cp = clamp(ba.catchT / 0.26, 0, 1);
              var cx0 = ba.x + (ba.mx - ba.x) * cp, cy0 = ba.y + (ba.my - ba.y) * cp;
              drawBaseball(c, cx0, cy0, BALL_R1 * (1 - cp * 0.35), S.ball.q);
            } else {
              drawBaseball(c, ba.x, ba.y, Math.max(6, BALL_R1 * 1.35), S.ball.q);
            }
          }
        }
      }

      /* ══ 타구 3D 원근 연출 ═══════════════════════════════════════════
         X: 좌우 · Z: 깊이(멀수록 +) · H: 지면 위 높이 — 소실점 원근(CAM)으로 화면에 투영한다
         타구는 임팩트 지점에서 하늘·그라운드로 날아가며 멀어질수록 작아지고 잔상 꼬리를 남긴다 */
      var CAM = { f: 620, cx: 480, hor: 96, g0: homeNewY(262) };
      function project3D(ba) {
        var s = CAM.f / (CAM.f + ba.Z);
        return {
          x: CAM.cx + ba.X * s,
          y: CAM.hor + (CAM.g0 - CAM.hor) * s - ba.H * s,
          s: s,
          gy: CAM.hor + (CAM.g0 - CAM.hor) * s
        };
      }
      function makeBattedBall(out, fx, fy) {
        var X0 = fx - CAM.cx, H0 = CAM.g0 - fy;
        var r = Math.random();
        var ba = {
          kind: out, contact: true, X: X0, Z: 6, H: H0, vx: 0, vz: 0, vh: 0, g: 0,
          t: 0, life: 1.5, bounces: 0, rolled: false, distShown: false,
          color: '#ffe27a', trailCol: '#ffe27a', size: 5.2
        };
        if (out === 'homerun') {
          var side = r < 0.5 ? -1 : 1;
          ba.vx = side * (300 + Math.random() * 110);
          ba.vz = 880 + Math.random() * 140;
          ba.vh = 510 + Math.random() * 70;
          ba.g = 480;
          ba.life = 1.95;
          ba.trailCol = '#ff8a3d'; ba.color = '#ff5c7a'; ba.size = 6.0;
        } else if (out === 'hit') {
          var side2 = r < 0.62 ? 1 : -1;
          ba.vx = side2 * (250 + Math.random() * 110);
          ba.vz = 420 + Math.random() * 60;
          ba.vh = 390 + Math.random() * 50;
          ba.g = 1500;
          ba.life = 1.8;
          ba.trailCol = '#ffe27a'; ba.color = '#ffb15a'; ba.size = 5.3;
        } else if (out === 'foul') {
          ba.vx = -(210 + Math.random() * 70);
          ba.vz = 270 + Math.random() * 60;
          ba.vh = 500 + Math.random() * 60;
          ba.g = 950;
          ba.life = 1.5;
          ba.trailCol = '#ffb3c0'; ba.color = '#ffd7de'; ba.size = 4.9;
        } else {   // out — 짧게 뜬 범타
          ba.vx = 30 + (Math.random() - 0.5) * 90;
          ba.vz = 420 + Math.random() * 50;
          ba.vh = 380 + Math.random() * 40;
          ba.g = 1000;
          ba.life = 1.4;
          ba.trailCol = '#dfe8ff'; ba.color = '#cde7ff'; ba.size = 4.8;
        }
        return ba;
      }
      /* 타구 잔상 궤적 (불꽃 꼬리) */
      function drawHitTrail(c) {
        var tr = S.hitTrail, i, p;
        if (!tr.length) return;
        c.save();
        c.lineCap = 'round'; c.lineJoin = 'round';
        for (i = 0; i < tr.length; i += 2) {
          p = tr[i];
          if (p.life <= 0) continue;
          c.globalAlpha = clamp(p.life, 0, 1) * 0.16;
          c.fillStyle = p.color;
          c.beginPath(); c.arc(p.x, p.y, p.r * 3.6, 0, Math.PI * 2); c.fill();
        }
        for (i = 1; i < tr.length; i++) {
          var a0 = tr[i - 1], a1 = tr[i];
          if (a1.life <= 0) continue;
          c.globalAlpha = Math.pow(clamp(a1.life, 0, 1), 1.15) * 0.62;
          c.strokeStyle = a1.color;
          c.lineWidth = Math.max(1.6, a1.r * 2.7);
          c.beginPath(); c.moveTo(a0.x, a0.y); c.lineTo(a1.x, a1.y); c.stroke();
        }
        for (i = 1; i < tr.length; i++) {
          var b1 = tr[i];
          if (b1.life <= 0) continue;
          c.globalAlpha = clamp(b1.life, 0, 1) * 0.95;
          c.strokeStyle = '#ffffff';
          c.lineWidth = Math.max(1.0, b1.r * 1.05);
          c.beginPath(); c.moveTo(tr[i - 1].x, tr[i - 1].y); c.lineTo(b1.x, b1.y); c.stroke();
        }
        c.restore();
      }
      function drawDust(c) {
        for (var i = 0; i < S.dust.length; i++) {
          var d = S.dust[i];
          if (d.life <= 0) continue;
          c.save();
          c.globalAlpha = clamp(d.life / d.max, 0, 1) * 0.55;
          c.fillStyle = d.color;
          c.beginPath(); c.arc(d.x, d.y, d.r, 0, Math.PI * 2); c.fill();
          c.restore();
        }
      }
      function drawSparks(c) {
        for (var i = 0; i < S.sparks.length; i++) {
          var p = S.sparks[i];
          if (p.life <= 0) continue;
          var k = clamp(p.life / p.max, 0, 1);
          c.save();
          c.globalAlpha = k;
          c.fillStyle = p.color;
          c.beginPath(); c.arc(p.x, p.y, Math.max(0.8, p.r * k), 0, Math.PI * 2); c.fill();
          c.restore();
        }
      }
      /* 임팩트 섬광·충격파·스파크 + 헛스윙 참격 */
      function drawImpactFx(c) {
        var im = S.impact;
        if (im) {
          var t = im.t;
          if (t < im.dur) {
            c.save();
            c.translate(im.x, im.y);
            // 충격 별빛 섬광
            if (t < 0.16) {
              var e = t / 0.16;
              var R1 = (im.big ? 34 : 22) + (im.big ? 78 : 50) * (1 - Math.pow(1 - e, 3));
              var R2 = R1 * 0.42;
              var spikes = im.big ? 12 : 9;
              c.rotate(t * 2.2);
              c.globalAlpha = 1 - e * 0.9;
              c.fillStyle = '#ffffff';
              c.beginPath();
              for (var i = 0; i < spikes * 2; i++) {
                var rad = (i % 2 === 0) ? R1 * (0.82 + 0.18 * Math.sin(i * 2.3 + t * 42)) : R2;
                var aa = Math.PI * i / spikes;
                var px0 = Math.cos(aa) * rad, py0 = Math.sin(aa) * rad;
                if (i === 0) c.moveTo(px0, py0); else c.lineTo(px0, py0);
              }
              c.closePath(); c.fill();
            }
            // 충격파 링
            var rr0 = t / 0.42;
            if (rr0 < 1) {
              var er = 1 - Math.pow(1 - rr0, 2);
              c.globalAlpha = (1 - rr0) * 0.9;
              c.strokeStyle = im.color; c.lineWidth = (im.big ? 6 : 4) * (1 - rr0) + 0.6;
              c.beginPath(); c.arc(0, 0, 8 + (im.big ? 92 : 58) * er, 0, Math.PI * 2); c.stroke();
              if (im.big) {
                c.globalAlpha = (1 - rr0) * 0.7; c.strokeStyle = '#ffffff'; c.lineWidth = 2.5 * (1 - rr0) + 0.4;
                c.beginPath(); c.arc(0, 0, 4 + 60 * er, 0, Math.PI * 2); c.stroke();
              }
            }
            // 스파크 선
            if (t < 0.34) {
              var sp = t / 0.34;
              c.globalAlpha = 1 - sp;
              c.strokeStyle = '#fff6cf'; c.lineCap = 'round';
              for (var j = 0; j < (im.big ? 14 : 9); j++) {
                var ja = j * 2.399 + 0.6;
                var d0 = 10 + 80 * Math.pow(sp, 0.7) * (0.7 + 0.3 * Math.sin(j * 3.1));
                c.lineWidth = 2.4 * (1 - sp) + 0.4;
                c.beginPath();
                c.moveTo(Math.cos(ja) * d0, Math.sin(ja) * d0);
                c.lineTo(Math.cos(ja) * (d0 + 12 * (1 - sp) + 3), Math.sin(ja) * (d0 + 12 * (1 - sp) + 3));
                c.stroke();
              }
            }
            c.restore();
          }
        }
        // 헛스윙 참격 이펙트 (X자 베기)
        var sl = S.slashFx;
        if (sl) {
          var st = sl.t / sl.dur;
          if (st < 1) {
            c.save();
            c.translate(sl.x, sl.y);
            c.rotate(sl.rot);
            var se = 1 - Math.pow(1 - st, 2.2);
            var sw = 1 - st;
            c.lineCap = 'round';
            for (var q = 0; q < 2; q++) {
              var dir = q === 0 ? -1 : 1;
              var L = (q === 0 ? 54 : 42) * (0.4 + se * 0.75);
              c.save();
              c.rotate(dir * 0.62);
              c.globalAlpha = sw * 0.95;
              c.strokeStyle = 'rgba(8,14,44,.6)'; c.lineWidth = 8 * sw + 2;
              c.beginPath(); c.moveTo(-L, 0); c.lineTo(L, 0); c.stroke();
              c.strokeStyle = '#ffffff'; c.lineWidth = 3.6 * sw + 0.8;
              c.beginPath(); c.moveTo(-L * (1 - st * 0.25), 0); c.lineTo(L * (0.5 + 0.5 * se), 0); c.stroke();
              c.strokeStyle = sl.color; c.lineWidth = 1.6;
              c.beginPath(); c.moveTo(-L * 0.7, -3); c.lineTo(L * 0.8, -3); c.stroke();
              c.restore();
            }
            c.globalAlpha = sw * 0.6;
            c.strokeStyle = sl.color; c.lineWidth = 2.4 * sw + 0.6;
            c.beginPath(); c.arc(0, 0, 12 + 42 * se, 0, Math.PI * 2); c.stroke();
            c.restore();
          }
        }
      }
      function setCallFx(text, sub, color) {
        S.callFx = { text: text, sub: sub || '', color: color || '#ffd24d', t: 0, dur: 0.95, x: 682, y: 150 };
      }
      /* 큰 만화식 외침 ("STRIKE!" / "헛스윙!" / "HOME RUN!") — 슬램 인 + 파열선 */
      function drawCallFx(c) {
        var cf = S.callFx;
        if (!cf) return;
        var k = cf.t / cf.dur;
        if (k >= 1) return;
        var inP = clamp(cf.t / 0.11, 0, 1);
        var scl = 1.95 - 0.95 * (1 - Math.pow(1 - inP, 3));
        var wob = 1 + 0.05 * Math.sin(cf.t * 38) * Math.exp(-cf.t * 9);
        var alpha = k < 0.72 ? 1 : clamp((1 - k) / 0.28, 0, 1);
        c.save();
        c.globalAlpha = alpha;
        c.translate(cf.x, cf.y);
        c.rotate(-0.12);
        c.transform(1, 0, -0.10, 1, 0, 0);
        if (cf.t < 0.28) {
          var bt = cf.t / 0.28;
          c.save();
          c.globalAlpha = alpha * (1 - bt) * 0.85;
          c.strokeStyle = cf.color; c.lineCap = 'round';
          for (var i = 0; i < 12; i++) {
            var aa = i * Math.PI * 2 / 12 + 0.2;
            var r0 = 40 + 70 * bt, r1 = r0 + 26 * (1 - bt) + 6;
            c.lineWidth = 3.4 * (1 - bt) + 0.6;
            c.beginPath();
            c.moveTo(Math.cos(aa) * r0, Math.sin(aa) * r0 * 0.55);
            c.lineTo(Math.cos(aa) * r1, Math.sin(aa) * r1 * 0.55);
            c.stroke();
          }
          c.restore();
        }
        c.scale(scl * wob, scl * wob);
        c.font = '900 44px "Arial Black", "Malgun Gothic", system-ui, sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.lineJoin = 'round';
        c.strokeStyle = 'rgba(8,12,40,.92)'; c.lineWidth = 10;
        c.strokeText(cf.text, 0, 0);
        var tg = c.createLinearGradient(0, -24, 0, 24);
        tg.addColorStop(0, '#ffffff'); tg.addColorStop(0.5, cf.color); tg.addColorStop(1, cf.color);
        c.fillStyle = tg;
        c.fillText(cf.text, 0, 0);
        if (cf.sub) {
          c.font = '900 20px "Malgun Gothic", system-ui, sans-serif';
          c.lineWidth = 6; c.strokeStyle = 'rgba(8,12,40,.92)';
          c.strokeText(cf.sub, 0, 30);
          c.fillStyle = '#fff6d8';
          c.fillText(cf.sub, 0, 30);
        }
        c.restore();
      }

      /* ── 볼카운트 표시(캔버스 좌상단) ── */
      function drawCountBox(c) {
        c.save();
        c.fillStyle = 'rgba(8,14,44,.72)';
        rr(c, 14, 12, 158, 58, 12); c.fill();
        c.strokeStyle = 'rgba(140,170,255,.45)'; c.lineWidth = 1.6; c.stroke();
        c.font = '900 14px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
        c.textAlign = 'left'; c.textBaseline = 'middle';
        c.fillStyle = '#ffe27a'; c.fillText('B', 26, 30);
        c.fillStyle = '#ff8a9a'; c.fillText('S', 26, 52);
        var i;
        for (i = 0; i < 3; i++) {
          c.beginPath(); c.arc(50 + i * 20, 30, 7, 0, Math.PI * 2);
          if (i < S.balls) { c.fillStyle = '#ffd24d'; c.fill(); }
          c.strokeStyle = 'rgba(255,226,122,.8)'; c.lineWidth = 1.8; c.stroke();
        }
        for (i = 0; i < 2; i++) {
          c.beginPath(); c.arc(50 + i * 20, 52, 7, 0, Math.PI * 2);
          if (i < S.strikes) { c.fillStyle = '#ff5c7a'; c.fill(); }
          c.strokeStyle = 'rgba(255,140,160,.8)'; c.lineWidth = 1.8; c.stroke();
        }
        // 아웃·실점 미니 표시
        c.fillStyle = '#cfe0ff'; c.font = '900 12px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
        c.fillText('OUT', 104, 30); c.fillText('R', 104, 52);
        c.fillStyle = '#7df3ff';
        for (i = 0; i < MAX_OUTS; i++) {
          c.beginPath(); c.arc(140 + i * 12, 30, 4.4, 0, Math.PI * 2);
          if (i < S.outs) { c.fill(); } else { c.strokeStyle = 'rgba(125,243,255,.6)'; c.lineWidth = 1.4; c.stroke(); }
        }
        c.fillStyle = '#ff9a5a';
        for (i = 0; i < MAX_RUNS; i++) {
          c.beginPath(); c.arc(140 + i * 12, 52, 4.4, 0, Math.PI * 2);
          if (i < S.runs) { c.fill(); } else { c.strokeStyle = 'rgba(255,154,90,.6)'; c.lineWidth = 1.4; c.stroke(); }
        }
        c.restore();
      }

      function drawWindChip(c) {
        if (!S.wind || S.wind.lvl <= 0) return;
        var w = 150, h = 30, x = W - w - 14, y = 12;
        c.save();
        c.fillStyle = 'rgba(8,14,44,.75)';
        rr(c, x, y, w, h, 15); c.fill();
        c.strokeStyle = 'rgba(125,243,255,.55)'; c.lineWidth = 1.5; c.stroke();
        c.font = '900 13px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
        c.textBaseline = 'middle'; c.textAlign = 'left';
        c.fillStyle = '#bfe0ff';
        var dir = S.wind.dir;
        c.fillText('바람 ' + (dir > 0 ? '→ 오른쪽' : '← 왼쪽') + ' ' + S.wind.lvl, x + 14, y + h / 2 + 1);
        c.restore();
      }

      function drawPops(c) {
        for (var i = 0; i < S.pops.length; i++) {
          var q = S.pops[i];
          if (q.life <= 0) continue;
          c.save();
          c.globalAlpha = clamp(q.life * 2, 0, 1);
          c.font = '900 ' + (q.size || 20) + 'px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
          c.textAlign = 'center'; c.textBaseline = 'middle';
          c.lineWidth = 5; c.strokeStyle = 'rgba(8,14,44,.85)';
          c.strokeText(q.text, q.x, q.y);
          c.fillStyle = q.color || '#ffe27a';
          c.fillText(q.text, q.x, q.y);
          c.restore();
        }
      }
      function drawConfetti(c) {
        for (var i = 0; i < S.confetti.length; i++) {
          var p = S.confetti[i];
          if (p.life <= 0) continue;
          c.save();
          c.globalAlpha = clamp(p.life * 1.6, 0, 1);
          c.translate(p.x, p.y); c.rotate(p.rot);
          c.fillStyle = p.color;
          c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          c.restore();
        }
      }

      function draw() {
        var c = ctx;
        c.save();
        // 카메라 흔들림 + 임팩트 줌 펀치
        if (S.shake > 0.2) c.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
        if (S.zoom > 0.001) {
          var zs = 1 + S.zoom;
          c.translate(480, 215); c.scale(zs, zs); c.translate(-480, -215);
        }
        if (bgCanvas) c.drawImage(bgCanvas, 0, 0);
        /* 홈 스테이지(심판·포수·홈마크·타자)는 원거리 시점으로 위쪽에 배치 — HOME_T 변환 안에서 기존 좌표 그대로 그린다 */
        c.save();
        c.translate(HOME_T.px, HOME_T.baseNew); c.scale(HOME_T.s, HOME_T.s); c.translate(-HOME_T.px, -HOME_T.baseOld);
        drawUmpire(c);
        drawCatcher(c);
        drawHomeMarks(c);
        drawBatter(c);
        c.restore();
        drawPitcher(c);
        drawDust(c);
        drawZone(c);
        if (S.phase === 'aim') drawAim(c);
        else drawPathFx(c);
        if (S.phase === 'gauge') { drawAim(c); drawGauge(c); }
        drawHitTrail(c);
        drawTrailAndBall(c);
        drawImpactFx(c);
        drawSparks(c);
        drawConfetti(c);
        drawCountBox(c);
        drawWindChip(c);
        drawPops(c);
        c.restore();
        drawCallFx(c);
        if (S.flash > 0.002) {
          c.save();
          c.fillStyle = 'rgba(255,255,255,' + clamp(S.flash, 0, 1).toFixed(3) + ')';
          c.fillRect(0, 0, W, H);
          c.restore();
        }
      }

      /* ── 당점 패드 ── */
      function drawSpinPad() {
        var c = sctx;
        c.clearRect(0, 0, 150, 150);
        var bg = c.createRadialGradient(75, 70, 10, 75, 75, 76);
        bg.addColorStop(0, 'rgba(30,44,110,.92)'); bg.addColorStop(1, 'rgba(10,16,48,.96)');
        c.beginPath(); c.arc(75, 75, 73, 0, Math.PI * 2); c.fillStyle = bg; c.fill();
        c.strokeStyle = 'rgba(140,170,255,.5)'; c.lineWidth = 2; c.stroke();
        // 십자선
        c.strokeStyle = 'rgba(140,170,255,.22)'; c.lineWidth = 1;
        c.beginPath(); c.moveTo(75, 26); c.lineTo(75, 130); c.moveTo(23, 78); c.lineTo(127, 78); c.stroke();
        // 야구공 (지정한 회전 방향으로 실밥이 돈다)
        drawBaseball(c, 75, 78, 43, S.padQ);
        // 라벨 (어두운 테두리로 공 위에서도 읽히게 — 구종 색과 일치)
        c.font = '900 9px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.lineWidth = 3; c.strokeStyle = 'rgba(8,14,44,.92)';
        c.fillStyle = PITCHES.changeup.color;
        c.strokeText('체인지업', 75, 10); c.fillText('체인지업', 75, 10);
        c.fillStyle = PITCHES.fork.color;
        c.strokeText('포크볼', 75, 140); c.fillText('포크볼', 75, 140);
        c.fillStyle = PITCHES.curve.color; c.textAlign = 'left';
        c.strokeText('커브', 5, 78); c.fillText('커브', 5, 78);
        c.textAlign = 'right'; c.fillStyle = PITCHES.slider.color;
        c.strokeText('슬라이더', 145, 78); c.fillText('슬라이더', 145, 78);
        // 회전 방향 화살표 (고리)
        var sx = S.spin.x, sy = S.spin.y, mag = Math.sqrt(sx * sx + sy * sy);
        var padBolt = (mag >= 0.90 && Math.min(Math.abs(sx), Math.abs(sy)) >= 0.42);
        c.save();
        c.lineWidth = 3; c.lineCap = 'round';
        if (mag < 0.25) {
          // 직구: 강속구 표시
          c.fillStyle = PITCHES.fastball.color; c.font = '900 11px system-ui, sans-serif'; c.textAlign = 'center';
          c.fillText('⚡직구', 75, 55);
        } else if (padBolt) {
          // 번개 마구 — 대각선 끝까지 끌면 무지개 고리!
          c.strokeStyle = 'hsl(' + Math.round((S.time * 300) % 360) + ',100%,72%)';
          c.beginPath(); c.arc(75, 78, 56, Math.PI * 1.12, Math.PI * 1.88); c.stroke();
          c.fillStyle = '#fffbe0'; c.font = '900 10px system-ui, sans-serif'; c.textAlign = 'center';
          c.fillText('⚡번개 마구', 75, 55);
        } else if (Math.abs(sx) >= Math.abs(sy)) {
          // 좌우 회전 화살표 (윗쪽 고리)
          c.strokeStyle = sx > 0 ? PITCHES.slider.color : PITCHES.curve.color;
          c.beginPath(); c.arc(75, 78, 56, Math.PI * 1.12, Math.PI * 1.88); c.stroke();
          // 화살촉: sx>0 → 시계 방향(오른쪽으로 끝), sx<0 → 반시계
          var ah = sx > 0 ? Math.PI * 1.88 : Math.PI * 1.12;
          var hx = 75 + Math.cos(ah) * 56, hy = 78 + Math.sin(ah) * 56;
          var tx = -Math.sin(ah) * (sx > 0 ? 1 : -1), ty = Math.cos(ah) * (sx > 0 ? 1 : -1);
          c.fillStyle = sx > 0 ? PITCHES.slider.color : PITCHES.curve.color;
          c.beginPath();
          c.moveTo(hx + tx * 9, hy + ty * 9);
          c.lineTo(hx - tx * 3 + Math.cos(ah) * 7 * (sx > 0 ? 1 : -1), hy - ty * 3 + Math.sin(ah) * 7 * (sx > 0 ? 1 : -1));
          c.lineTo(hx - tx * 3 - Math.cos(ah) * 7 * (sx > 0 ? 1 : -1), hy - ty * 3 - Math.sin(ah) * 7 * (sx > 0 ? 1 : -1));
          c.closePath(); c.fill();
        } else {
          // 위아래 회전 화살표 (좌측 옆 고리)
          c.strokeStyle = sy > 0 ? PITCHES.fork.color : PITCHES.changeup.color;
          c.beginPath(); c.arc(75, 78, 56, sy > 0 ? Math.PI * 0.62 : Math.PI * 1.62, sy > 0 ? Math.PI * 1.38 : Math.PI * 2.38); c.stroke();
        }
        c.restore();
        // 당점 마커
        var mx = 75 + S.spin.x * 38, my = 78 + S.spin.y * 38;
        c.beginPath(); c.moveTo(75, 78); c.lineTo(mx, my);
        c.strokeStyle = 'rgba(255,77,109,.65)'; c.lineWidth = 1.6; c.stroke();
        var mr = 7.5 + padFlash * 3;
        c.beginPath(); c.arc(mx, my, mr, 0, Math.PI * 2); c.fillStyle = '#ff3d63'; c.fill();
        c.lineWidth = 2.5; c.strokeStyle = '#ffffff'; c.stroke();
      }

      function spinInfoText(spin) {
        var type = classifyPitch(spin);
        var def = PITCHES[type];
        var sx = spin.x, sy = spin.y;
        var head;
        if (type === 'fastball') head = '중앙 · 포심 직구';
        else if (type === 'slider') head = '오른쪽 · 슬라이더 (시계 회전)';
        else if (type === 'curve') head = '왼쪽 · 커브 (반시계 회전)';
        else if (type === 'fork') head = '아래 · 포크볼 (뚝 떨어짐)';
        else head = '위 · 체인지업 (느린 완급구)';
        var extra = '';
        if (type === 'slider' && sy > 0.18) extra = ' · 아래쪽 드롭 추가';
        if (type === 'slider' && sy < -0.18) extra = ' · 덜 떨어짐';
        if (type === 'curve' && sy > 0.18) extra = ' · 낙차 추가';
        if (type === 'fork' && Math.abs(sx) > 0.18) extra = sx > 0 ? ' · 살짝 오른쪽' : ' · 살짝 왼쪽';
        if (type === 'changeup' && Math.abs(sx) > 0.18) extra = sx > 0 ? ' · 살짝 오른쪽' : ' · 살짝 왼쪽';
        var mag = Math.sqrt(sx * sx + sy * sy);
        if (type !== 'fastball' && mag >= 0.90 && Math.min(Math.abs(sx), Math.abs(sy)) >= 0.42) extra += ' · ⚡번개 마구!';
        return head + extra + ' — ' + def.desc;
      }
      function breakText(m) {
        var parts = [];
        if (Math.abs(m.bx) >= 12) parts.push((m.bx > 0 ? '오른쪽 ' : '왼쪽 ') + Math.round(Math.abs(m.bx)) + 'px');
        if (m.by >= 25) parts.push('낙차 ' + Math.round(m.by) + 'px');
        else if (m.by <= -8) parts.push('뜨는 기세 ' + Math.round(-m.by) + 'px');
        if (m.bolt) parts.push('⚡번개 마구');
        if (m.wind) parts.push('바람 ' + (m.wind > 0 ? '→' : '←'));
        return parts.length ? parts.join(' · ') : '직진';
      }
      function updateSpinUi() {
        spinInfoEl.textContent = spinInfoText(S.spin);
      }
      function updatePitchChip(mOverride) {
        var m = mOverride || pitchModel(S.spin, S.power, S.wind);
        var extra = '';
        if (m.wild === 'middle') extra = ' · <span style="color:#ff6b7a">실투(몰림)</span>';
        else if (m.wild === 'outside') extra = ' · <span style="color:#ff8a5a">실투(존 밖)</span>';
        else if (m.gaugeGrade === 'perfect') extra = ' · <span style="color:#7dffa8">완벽 제구</span>';
        pitchChipEl.innerHTML = '<span style="color:' + m.color + '">●</span> ' + (m.bolt ? '⚡번개 마구 ' : '') + m.name + ' · ' + m.kmh + 'km/h · ' + breakText(m) + extra;
      }
      function updateScoutUi() {
        var b = S.batter;
        scoutEl.innerHTML = '🕵️ <b>타자 #' + b.num + ' · ' + b.arch + '</b> — ' + b.desc;
      }
      function updateWindUi() {
        if (S.wind.lvl <= 0) { windEl.textContent = '💨 바람: 없음 (3회부터 분다)'; return; }
        windEl.textContent = '💨 바람: ' + (S.wind.dir > 0 ? '오른쪽 →' : '← 왼쪽') + ' ' + S.wind.lvl + '칸 (공이 ' + (S.wind.dir > 0 ? '오른쪽' : '왼쪽') + '으로 밀림)';
      }
      function updateRuleUi() {
        var sk = stageSkill(S.stage);
        var lvl = sk.eye < 0.45 ? '초보' : (sk.eye < 0.62 ? '중급' : (sk.eye < 0.78 ? '상급' : '프로'));
        ruleEl.innerHTML = '이닝 <b>' + S.stage + '</b> 타선 <b>' + lvl + '</b> · 3아웃(삼진·범타) → 다음 이닝<br>실점 <b>3</b>점이면 게임 종료 · 볼넷은 밀어내기 1실점';
      }
      function updateHud() {
        scoreEl.textContent = Arcade.fmtNumber(S.score);
        bestEl.textContent = Arcade.fmtNumber(Math.max(S.best, S.score));
        stageEl.textContent = String(S.stage);
        countEl.textContent = S.balls + '-' + S.strikes;
        outsEl.textContent = Math.min(S.outs, MAX_OUTS) + '/' + MAX_OUTS;
        runsEl.textContent = Math.min(S.runs, MAX_RUNS) + '/' + MAX_RUNS;
      }

      function showBanner(text, cls, ms) {
        bannerEl.textContent = text;
        bannerEl.className = 'ac-banner show' + (cls ? ' ' + cls : '');
        clearTimeout(bannerTimer);
        bannerTimer = setTimeout(function () { bannerEl.className = 'ac-banner'; }, ms || 1000);
      }
      function hideBanner() {
        clearTimeout(bannerTimer);
        bannerEl.className = 'ac-banner';
      }
      function addPop(x, y, text, color, size) {
        S.pops.push({ x: x, y: y, text: text, color: color || '#ffe27a', life: 1.15, size: size || 20 });
      }
      function spawnConfetti(x, y, n) {
        var cols = ['#ffd24d', '#ff5c7a', '#7df3ff', '#7dffa8', '#c08bff', '#ffffff'];
        for (var i = 0; i < n; i++) {
          var a = Math.random() * Math.PI * 2, sp = 80 + Math.random() * 260;
          S.confetti.push({
            x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 140,
            w: 5 + Math.random() * 6, h: 4 + Math.random() * 5,
            rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14,
            color: cols[Math.floor(Math.random() * cols.length)], life: 1.2 + Math.random() * 0.5
          });
        }
      }
      function spawnDust(x, y, n, color, power) {
        power = power || 1;
        for (var i = 0; i < n; i++) {
          var a = Math.random() * Math.PI * 2, sp = (10 + Math.random() * 34) * power;
          S.dust.push({
            x: x + (Math.random() - 0.5) * 8, y: y + (Math.random() - 0.5) * 3,
            vx: Math.cos(a) * sp - 10 * power, vy: -Math.abs(Math.sin(a)) * sp * 0.8 - 6,
            r: 2.2 + Math.random() * 3.2, life: 0.4 + Math.random() * 0.25, max: 0.65,
            color: color || 'rgba(232,200,150,.8)'
          });
        }
      }
      function spawnSparks(x, y, n, color) {
        for (var i = 0; i < n; i++) {
          var a = Math.random() * Math.PI * 2, sp = 90 + Math.random() * 300;
          S.sparks.push({
            x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
            life: 0.28 + Math.random() * 0.32, max: 0.6, r: 1.6 + Math.random() * 2.2,
            color: color || '#ffe27a'
          });
        }
      }
      function spawnSpark(x, y, color) {
        var a = Math.random() * Math.PI * 2, sp = 20 + Math.random() * 70;
        S.sparks.push({
          x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20,
          life: 0.22 + Math.random() * 0.3, max: 0.52, r: 1.4 + Math.random() * 2.0,
          color: color || '#ffb15a'
        });
      }

      /* ── 상태 초기화 ── */
      function resetBallToHand() {
        S.ball.x = REL.x; S.ball.y = REL.y;
        S.ball.q = S.padQ.slice();
        S.ballAnim = null;
        S.trail = []; S.hitTrail = [];
        S.impact = null; S.slashFx = null; S.callFx = null; S.zoom = 0; S.flash = 0;
      }
      function setPower(v) {
        S.power = clamp(Math.round(v / 5) * 5, 20, 100);
        powerEl.value = String(S.power);
        powValEl.textContent = S.power + '%';
        updatePitchChip();
      }
      function setupStage(stage) {
        S.stage = stage;
        S.outs = 0; S.runs = 0; S.balls = 0; S.strikes = 0; S.pitchCount = 0;
        S.batterNum = 1;
        S.batter = makeBatter(stage, 1, Math.random);
        var wl = 0, wd = 0;
        if (stage >= 3) {
          wl = 1 + Math.floor(Math.random() * Math.max(1, Math.min(3, Math.floor(stage / 3))));
          wd = Math.random() < 0.5 ? -1 : 1;
        }
        S.wind = { dir: wd, lvl: wl };
        S.phase = 'aim'; S.t = 0;
        S.pitch = null; S.gauge = null; S.swing.active = false; S.swing.done = false; S.swing.t = 0;
        S.swing.dur = 0.34; S.swing.miss = false; S.swing.dust = false;
        S.pendingAction = null; S.resultTimer = 0; S.lastResult = null;
        S.pops = []; S.confetti = []; S.shake = 0; S.catchFlash = 0;
        S.dust = []; S.sparks = []; S.hitTrail = []; S.zoom = 0; S.flash = 0;
        S.impact = null; S.slashFx = null; S.callFx = null;
        if (shootBtn) { shootBtn.innerHTML = '⚾ 투구! <span class="kbd">Space</span>'; shootBtn.classList.remove('gauge-on'); }
        resetBallToHand();
        updateHud(); updateScoutUi(); updateWindUi(); updateRuleUi(); updatePitchChip();
      }
      function newBatter() {
        S.batterNum += 1;
        S.batter = makeBatter(S.stage, S.batterNum, Math.random);
        S.balls = 0; S.strikes = 0; S.pitchCount = 0;
        updateScoutUi();
      }
      function newGame() {
        S.score = 0; S.over = false; S.bestBefore = S.best;
        overlay.classList.remove('show');
        hideBanner();
        S.pops = []; S.confetti = [];
        setupStage(1);
        updateSpinUi(); drawSpinPad(); setPower(60);
        draw();
      }
      function endGame() {
        S.over = true; S.phase = 'over';
        SND.play('gameover');
        ovTitle.textContent = '게임 종료!';
        ovSub.textContent = '도달 이닝 ' + S.stage + ' · 최종 점수 ' + Arcade.fmtNumber(S.score) + '점 · 삼진 ' + S.totalK + '개';
        var isNew = S.score > S.bestBefore && S.score > 0;
        newRecEl.hidden = !isNew;
        newRecEl.textContent = '🏆 새 최고 점수 ' + Arcade.fmtNumber(S.score) + '점!';
        overlay.classList.add('show');
        updateHud();
      }
      S.totalK = 0;

      /* ── 2단계 왕복 게이지: ① 제구력 → ② 스피드 ───────────────── */
      function gaugeSweep() {
        var stage = Math.max(1, S.stage || 1);
        var sweep = Math.max(GAUGE.SWEEP_MIN, GAUGE.SWEEP_T - GAUGE.SWEEP_STEP * (stage - 1));
        if (S.gauge && S.gauge.step === 2) sweep *= GAUGE.SPEED_STEP_MUL;
        if (S.pitch && S.pitch.bolt) sweep *= GAUGE.BOLT_MUL;
        return sweep;
      }
      function gaugePos() {
        var sweep = gaugeSweep();
        var t = Math.max(0, S.t || 0);
        var cyc = t / sweep;
        var k = cyc % 2;
        return k < 1 ? -1 + 2 * k : 1 - 2 * (k - 1);
      }
      function gaugeGrade(p) {
        var e = Math.abs(p);
        if (e <= GAUGE.PERFECT) return 'perfect';
        if (e <= GAUGE.GOOD) return 'good';
        if (e < GAUGE.WILD) return 'shake';
        return 'wild';
      }
      /* 실투 위치 (존 한가운데 몰림 또는 존 밖) */
      function wildSpot(kind, rnd) {
        rnd = rnd || Math.random;
        var zw = ZONE.x1 - ZONE.x0, zh = ZONE.y1 - ZONE.y0;
        if (kind === 'middle') {
          return { x: ZCX + (rnd() - 0.5) * zw * 0.30, y: ZCY - 4 + (rnd() - 0.5) * zh * 0.26 };
        }
        var side = Math.floor(rnd() * 3);
        var dist = 10 + rnd() * 16;
        if (side === 0) return { x: ZONE.x0 - dist, y: ZONE.y0 + rnd() * zh };
        if (side === 1) return { x: ZONE.x1 + dist, y: ZONE.y0 + rnd() * zh };
        return { x: ZONE.x0 + rnd() * zw, y: ZONE.y1 + dist };
      }
      /* ① 제구력 게이지 오차(p: -1..+1, 0=중앙) → 제구 보정·변화 위력 배율 (순수 함수) */
      function applyControlGauge(p, rnd) {
        rnd = rnd || Math.random;
        var e = Math.abs(p);
        var grade = gaugeGrade(p);
        var out = { p: p, err: e, grade: grade, dx: 0, dy: 0, wild: null, absFinal: null, breakMul: 1, msg: '', sub: '' };
        if (grade === 'perfect') { out.msg = '🎯 완벽 제구!'; out.sub = '제구 100% · 변화 각도 100%'; return out; }
        var kg = (GAUGE.GOOD - GAUGE.PERFECT) / (GAUGE.WILD - GAUGE.PERFECT);
        var k = clamp((e - GAUGE.PERFECT) / (GAUGE.WILD - GAUGE.PERFECT), 0, 1);
        if (grade === 'good') {
          var u1 = k / kg;                                  // 0..1
          out.dx = p * 9 * u1;
          out.dy = 3 * u1;
          out.breakMul = 1 - 0.06 * u1;
          out.msg = '제구 성공'; out.sub = '살짝 흔들렸지만 괜찮아요';
          return out;
        }
        if (grade === 'shake') {
          var u2 = clamp((k - kg) / (1 - kg), 0, 1);        // 0..1
          out.dx = p * (9 + (GAUGE.MAX_DEV - 9) * u2);
          out.dy = 3 + 3 * u2;
          out.breakMul = 0.94 - 0.30 * u2;                  // 0.94 → 0.64
          out.msg = '⚠️ 제구 흔들림!'; out.sub = '제구가 흔들려 변화도 약해져요';
          return out;
        }
        /* 실투 */
        out.wild = rnd() < 0.5 ? 'middle' : 'outside';
        out.breakMul = 0.50;
        out.absFinal = wildSpot(out.wild, rnd);
        if (out.wild === 'middle') {
          out.msg = '⚠️ 실투! 가운데 몰림!'; out.sub = '한가운데로 몰렸어요 — 장타 위험!';
        } else {
          out.msg = '⚠️ 제구 흔들림!'; out.sub = '공이 존 밖으로 크게 빠졌어요!';
        }
        return out;
      }
      /* ② 스피드 게이지 위치(p: -1=왼쪽 느리게 .. +1=오른쪽 빠르게) → 구속·변화 위력 배율 (순수 함수)
         왼쪽 끝 = 기본 구속의 70% · 오른쪽 끝 = 105%. 누른 위치 그대로 구속이 정해진다 */
      function applySpeedGauge(p, baseKmh) {
        var v = clamp((clamp(p, -1, 1) + 1) / 2, 0, 1);
        var ratio = GAUGE.SPEED_W_MIN + (GAUGE.SPEED_W_MAX - GAUGE.SPEED_W_MIN) * v;
        return {
          p: p, v: v, ratio: ratio,
          kmh: Math.round((baseKmh || 130) * ratio),
          speedMul: 1 / ratio,                 // 빠를수록 빨리, 느릴수록 늦게 도착
          breakMul: 0.78 + 0.28 * v            // 빠를수록 구질 위력(변화 폭)이 살아난다
        };
      }
      /* 두 게이지 결과를 합쳐 최종 투구 모델에 반영 */
      function finalizePitch(m, g, rnd) {
        rnd = rnd || Math.random;
        var ctrl = g.ctrlResult, spd = g.speedResult;
        var wild = ctrl.wild || null;
        var grade = g.ctrlGrade;
        var breakMul = ctrl.breakMul * spd.breakMul;
        var fx = S.aim.x + ctrl.dx, fy = S.aim.y + ctrl.dy;
        if (wild) { var w = ctrl.absFinal || wildSpot(wild, rnd); fx = w.x; fy = w.y; }
        m.aim = { x: clamp(fx, ZONE.x0 - 40, ZONE.x1 + 40), y: clamp(fy, ZONE.y0 - 30, ZONE.y1 + 44) };
        m.kmh = Math.max(80, spd.kmh);
        m.T = m.baseT * spd.speedMul;
        m.bx = m.baseBx * breakMul;
        m.by = -10 + (m.baseBy + 10) * breakMul;
        m.breakMul = breakMul;
        m.speedRatio = spd.ratio;
        m.wild = wild;
        m.gaugeErr = g.pCtrl;
        m.gaugeGrade = grade;
        m.speedP = g.pSpeed;
        m.res = judgePitch(m, m.aim, { balls: S.balls, strikes: S.strikes }, S.batter, rnd);
        return { grade: grade, wild: wild, breakMul: breakMul, fx: fx, fy: fy };
      }

      /* ── 투구 시작: 조준 완료 → ① 제구력 게이지 등장(바늘 왕복 시작) ── */
      function shoot() {
        if (S.phase !== 'aim' || S.over) return;
        var m = pitchModel(S.spin, S.power, S.wind);
        m.aim = { x: S.aim.x, y: S.aim.y };
        m.baseKmh = m.kmh; m.baseT = m.T; m.baseBx = m.bx; m.baseBy = m.by;
        S.pitch = m;
        S.gauge = { step: 1, pCtrl: null, ctrlGrade: null, ctrlWild: null, ctrlResult: null, pSpeed: null, speedResult: null };
        S.phase = 'gauge'; S.t = 0;
        S.swing = { active: false, done: false, t: 0, dur: 0.34, miss: false, dust: false };
        S.trail = []; S.hitTrail = []; S.dust = []; S.sparks = [];
        S.ballAnim = null; S.impact = null; S.slashFx = null; S.callFx = null; S.zoom = 0; S.flash = 0;
        S.ball.q = S.padQ.slice();
        drag = null;
        hideBanner();
        shootBtn.innerHTML = '① 제구력! <span class="kbd">Space</span>';
        shootBtn.classList.add('gauge-on');
        updateHud();
        SND.play('ui');
        draw();
      }
      var startGauge = shoot;

      /* ── 게이지 멈춤(2단계): ① 제구력 확정 → ② 스피드로 이어가고, ② 확정 즉시 투구 ── */
      function advanceGauge() {
        if (S.phase !== 'gauge' || S.over || !S.pitch || !S.gauge) return;
        var m = S.pitch, g = S.gauge;
        var p = gaugePos();
        if (g.step === 1) {
          /* ① 제구력 확정 */
          var c = applyControlGauge(p, Math.random);
          g.pCtrl = p; g.ctrlGrade = c.grade; g.ctrlWild = c.wild; g.ctrlResult = c;
          g.step = 2; S.t = 0;                       // ② 스피드 게이지 시작 (바늘이 왼쪽 끝에서 다시 출발)
          shootBtn.innerHTML = '② 스피드! <span class="kbd">Space</span>';
          addPop(clamp(W / 2, 120, W - 120), GAUGE_UI.py - 12, '① 제구력 ' + gradeText(c.grade, false), gradeColor(c.grade), 16);
          SND.play(c.grade === 'perfect' ? 'correct' : (c.wild ? 'wrong' : 'select'));
          draw();
          return;
        }
        /* ② 스피드 확정 → 최종 투구 */
        var sres = applySpeedGauge(p, m.baseKmh);
        g.pSpeed = p; g.speedResult = sres;
        var fin = finalizePitch(m, g, Math.random);
        g.grade = fin.grade; g.wild = fin.wild;
        var fx = fin.fx, fy = fin.fy;
        S.phase = 'windup'; S.t = 0;
        shootBtn.innerHTML = '⚾ 투구! <span class="kbd">Space</span>';
        shootBtn.classList.remove('gauge-on');
        updatePitchChip(m);
        /* 게이지 피드백 — 실투는 ① 제구력에서만 나온다(② 스피드는 완급 조절) */
        var grade = fin.grade, wild = fin.wild;
        if (wild === 'middle') {
          showBanner('⚠️ 실투! 가운데 몰림!', 'boss', 1100);
          addPop(ZCX, ZONE.y0 - 20, '⚠️ 실투! 가운데 몰림!', '#ff6b7a', 18);
          SND.play('wrong');
        } else if (wild === 'outside') {
          showBanner('⚠️ 제구 흔들림! 존 밖으로!', 'boss', 1100);
          addPop(clamp(fx, 120, W - 120), Math.max(60, Math.min(fy, 300)), '⚠️ 실투! 존 밖!', '#ff8a5a', 17);
          SND.play('wrong');
        } else if (grade === 'perfect') {
          showBanner('🎯 완벽 제구! ' + m.kmh + 'km/h!', 'clear', 850);
          addPop(clamp(fx, 110, W - 110), Math.max(70, fy - 28), '🎯 완벽 제구!', '#7dffa8', 19);
          SND.play('correct');
        } else if (grade === 'good') {
          addPop(clamp(fx, 110, W - 110), Math.max(70, fy - 28), '제구 성공', '#cde7ff', 15);
        } else if (grade === 'shake') {
          showBanner('⚠️ 제구 흔들림!', 'boss', 900);
          addPop(clamp(fx, 110, W - 110), Math.max(70, fy - 28), '⚠️ 흔들림!', '#ffb15a', 17);
          SND.play('bounce');
        }
        updateHud();
        SND.play('whoosh');
        draw();
      }
      var lockGauge = advanceGauge;

      /* ── 결과 적용 ─────────────────────────────────────────────── */
      function finishBatter() {
        // 3아웃 → 이닝 클리어 / 실점 3 → 게임 종료 / 아니면 다음 타자
        if (S.outs >= MAX_OUTS) {
          var cb = 150 + 50 * S.stage + Math.max(0, 2 - S.runs) * 40;
          S.score += cb;
          if (S.score > S.best) { S.best = S.score; Arcade.storage.set(BEST_KEY, S.best); }
          S.pendingAction = 'stageClear';
          S.resultTimer = Math.max(S.resultTimer, 1.75);
          showBanner('이닝 클리어! +' + cb, 'clear', 1550);
          addPop(W / 2, 296, '이닝 클리어 보너스 +' + cb, '#9fe8ff', 22);
          clearTimeout(soundTimer);
          soundTimer = setTimeout(function () { if (!destroyed) SND.play('fanfare'); }, 200);
          SND.play('clear');
        } else if (S.runs >= MAX_RUNS) {
          S.pendingAction = 'endGame';
          S.resultTimer = Math.max(S.resultTimer, 1.5);
          showBanner('실점 3점! 게임 종료', 'boss', 1400);
        } else {
          S.pendingAction = 'nextBatter';
          S.resultTimer = Math.max(S.resultTimer, 1.35);
        }
      }

      function applyOutcome(res) {
        var out = res.outcome;
        var gained = 0;
        var fx = res.final.x, fy = res.final.y;
        var px = clamp(fx, 90, W - 90);
        var py = Math.max(70, fy - 34);
        S.lastResult = res;
        S.resultTimer = 1.25;
        if (out === 'called' || out === 'swingmiss') {
          S.strikes += 1;
          S.pitchCount += 1;
          S.catchFlash = 1;
          if (out === 'called') S.umpCall = 1;
          if (S.strikes >= 3) {
            // 삼진 아웃!
            S.totalK += 1;
            S.outs += 1;
            var kBonus = 80 + 20 * S.stage;
            var tags = [];
            if (res.corner) { kBonus += 20; tags.push('코너'); }
            if (out === 'called') { kBonus += 20; tags.push('루킹'); }
            if (S.pitchCount <= 3) { kBonus += 40; tags.push(S.pitchCount + '구'); }
            gained = (res.corner ? 25 : 10) + kBonus;
            S.score += gained;
            if (S.score > S.best) { S.best = S.score; Arcade.storage.set(BEST_KEY, S.best); }
            var label = out === 'called' ? '루킹 삼진!' : '헛스윙 삼진!';
            setCallFx('STRIKE OUT!', out === 'called' ? '루킹 삼진!' : '헛스윙 삼진!', out === 'called' ? '#ffd24d' : '#ff5c7a');
            if (out === 'swingmiss') S.slashFx = { x: fx, y: fy, t: 0, dur: 0.4, rot: -0.32, color: '#ff8a9a' };
            if (out === 'swingmiss') S.swing.miss = true;
            showBanner(label + ' +' + gained, 'clear', 1350);
            addPop(px, py, '+' + gained, '#ffe27a', 24);
            if (tags.length) addPop(px, py - 28, tags.join(' · ') + ' 보너스', '#9fe8ff', 17);
            spawnConfetti(fx, fy, 26);
            S.shake = 7;
            SND.play('combo');
            finishBatter();
          } else {
            gained = res.corner ? 25 : 10;
            S.score += gained;
            if (S.score > S.best) { S.best = S.score; Arcade.storage.set(BEST_KEY, S.best); }
            setCallFx('STRIKE!', out === 'called' ? '루킹 스트라이크' : '헛스윙!', out === 'called' ? '#ffd24d' : '#ff5c7a');
            if (out === 'swingmiss') {
              S.slashFx = { x: fx, y: fy, t: 0, dur: 0.4, rot: -0.32, color: '#ff8a9a' };
              S.swing.miss = true;                // 방망이가 공을 지나쳐 버린 '속은' 밸런스 붕괴 모션
              S.shake = Math.max(S.shake, 4.5);
              S.zoom = Math.max(S.zoom, 0.02);
            }
            showBanner(out === 'called' ? '스트라이크!' : '헛스윙!', '', 850);
            addPop(px, py, '+' + gained + (res.corner ? ' 코너!' : ''), res.corner ? '#ffd24d' : '#7dffa8', 19);
            SND.play('correct');
            S.pendingAction = 'nextPitch';
          }
        } else if (out === 'ball') {
          S.balls += 1;
          S.pitchCount += 1;
          if (S.balls >= 4) {
            S.runs += 1;
            showBanner('볼넷! 밀어내기 1실점', 'boss', 1200);
            addPop(px, py, '볼넷', '#ff9a5a', 22);
            SND.play('wrong');
            SND.play('hurt');
            finishBatter();
          } else {
            showBanner('볼!', '', 800);
            addPop(px, py, '볼', '#bfe0ff', 19);
            SND.play('bounce');
            S.pendingAction = 'nextPitch';
          }
        } else if (out === 'foul') {
          S.pitchCount += 1;
          if (S.strikes < 2) S.strikes += 1;
          showBanner('파울!', '', 800);
          addPop(px, py, '파울', '#ffd7de', 18);
          SND.play('clack');
          S.resultTimer = Math.max(S.resultTimer, 1.4);
          S.pendingAction = 'nextPitch';
        } else if (out === 'out') {
          S.pitchCount += 1;
          S.outs += 1;
          gained = 20 + 5 * S.stage;
          S.score += gained;
          if (S.score > S.best) { S.best = S.score; Arcade.storage.set(BEST_KEY, S.best); }
          showBanner('범타 아웃! +' + gained, '', 1100);
          addPop(px, py, '+' + gained + ' 아웃', '#7dffa8', 20);
          SND.play('pocket');
          finishBatter();
        } else if (out === 'hit') {
          S.pitchCount += 1;
          S.runs += 1;
          showBanner('안타! 1실점', 'boss', 1200);
          addPop(px, py, '안타!', '#ffb15a', 24);
          SND.play('crash');
          S.resultTimer = Math.max(S.resultTimer, 1.75);
          finishBatter();
        } else if (out === 'homerun') {
          S.pitchCount += 1;
          S.runs += 2;
          showBanner('홈런!! 2실점', 'boss', 1350);
          spawnConfetti(fx, fy, 44);
          setCallFx('HOME RUN!', '', '#ff5c7a');
          S.resultTimer = Math.max(S.resultTimer, 1.9);
          SND.play('explosion');
          finishBatter();
        }
        updateHud();
      }

      function onPlate() {
        var m = S.pitch, res = m.res, out = res.outcome;
        var fx = res.final.x, fy = res.final.y;
        S.ball.x = fx; S.ball.y = fy;
        S.phase = 'result'; S.t = 0;
        var mp = catcherMittPos(fx, fy);
        var mx = mp.x, my = mp.y;
        var hitBall = (out === 'foul' || out === 'out' || out === 'hit' || out === 'homerun');
        if (hitBall) {
          // 타격 성공 — 3D 원근으로 외야 하늘·그라운드로 날아가는 타구 (+ 임팩트 섬광·카메라 펀치)
          S.ballAnim = makeBattedBall(out, fx, fy);
          S.hitTrail = [];
          S.impact = {
            x: fx, y: fy, t: 0, dur: out === 'homerun' ? 0.55 : 0.42,
            big: out === 'homerun' || out === 'hit',
            color: out === 'homerun' ? '#ff7a5a' : (out === 'hit' ? '#ffd24d' : (out === 'foul' ? '#ffd7de' : '#bfe8ff'))
          };
          S.zoom = Math.max(S.zoom, out === 'homerun' ? 0.085 : out === 'hit' ? 0.05 : 0.022);
          S.flash = Math.max(S.flash, out === 'homerun' ? 0.45 : out === 'hit' ? 0.2 : 0);
          S.shake = Math.max(S.shake, out === 'homerun' ? 12 : out === 'hit' ? 6 : 3);
          spawnSparks(fx, fy, out === 'homerun' ? 16 : out === 'hit' ? 11 : 6, out === 'homerun' ? '#ffb15a' : '#ffe27a');
        } else {
          S.ballAnim = { kind: out, x: fx, y: fy, mx: mx, my: my, catchT: -1, life: 1 };
          // 미트에 꽂히는 순간 구종 색 스파크 한 줌 (변화구의 마무리 맛)
          spawnSparks(fx, fy, out === 'swingmiss' ? 8 : 5, m.color);
        }
        SND.play('snap');
        applyOutcome(res);
        if (S.pitch.res.swing) SND.play(out === 'swingmiss' ? 'slash' : 'hit');
      }

      function advanceResultStep(dt, sdt) {
        var ba = S.ballAnim;
        if (ba) {
          if (ba.contact) {
            // 3D 타구 비행 — 중력·바운드·구르기, 멀어질수록 작아지며 잔상 꼬리를 남긴다
            ba.life -= sdt;
            if (ba.life > 0) {
              ba.t += sdt;
              ba.X += ba.vx * sdt;
              ba.Z += ba.vz * sdt;
              if (!ba.rolled) {
                ba.vh -= ba.g * sdt;
                ba.H += ba.vh * sdt;
                if (ba.H <= 0) {
                  ba.H = 0;
                  var bp = project3D(ba);
                  if (ba.bounces < 2 && Math.abs(ba.vh) > 110) {
                    spawnDust(bp.x, bp.gy, 5, 'rgba(236,206,160,.85)', 0.9);
                    ba.bounces++;
                    ba.vh = -ba.vh * 0.42;
                    ba.vx *= 0.72; ba.vz *= 0.72;
                  } else {
                    ba.rolled = true; ba.vh = 0;
                    ba.vx *= 0.5; ba.vz *= 0.5;
                    spawnDust(bp.x, bp.gy, 3, 'rgba(236,206,160,.7)', 0.6);
                  }
                }
              } else {
                var df = Math.pow(0.10, sdt);
                ba.vx *= df; ba.vz *= df;
              }
              var pr = project3D(ba);
              var br = Math.max(3.0, ba.size * pr.s);
              S.hitTrail.push({ x: pr.x, y: pr.y, r: br, life: 1, color: ba.trailCol });
              if (S.hitTrail.length > 110) S.hitTrail.shift();
              if (ba.kind === 'homerun') {
                if (S.hitTrail.length % 3 === 0) spawnSpark(pr.x + (Math.random() - 0.5) * 6, pr.y + (Math.random() - 0.5) * 6, '#ffb15a');
                if (!ba.distShown && ba.t > 0.55) {
                  ba.distShown = true;
                  addPop(clamp(pr.x, 120, W - 120), Math.min(H - 40, pr.y + 30), '비거리 ' + (124 + Math.floor(Math.random() * 16)) + 'm', '#ffd66b', 17);
                  spawnConfetti(pr.x, pr.y, 26);
                }
              }
              rotateBall(S.ball.q, 9, 0, -7, sdt);
            }
          } else if (ba.catchT >= 0) {
            ba.catchT += dt;
            if (ba.catchT >= 0.26) { ba.life = 0; ba.catchT = -1; }
          }
        }
        S.resultTimer -= sdt;
        if (S.resultTimer <= 0 && S.pendingAction) {
          var act = S.pendingAction;
          S.pendingAction = null;
          if (act === 'stageClear') {
            setupStage(S.stage + 1);
            showBanner('이닝 ' + S.stage + ' 도전!', 'clear', 1200);
            SND.play('start');
          } else if (act === 'endGame') {
            endGame();
          } else if (act === 'nextPitch' || act === 'nextBatter') {
            if (act === 'nextBatter') newBatter();
            S.phase = 'aim'; S.t = 0; S.pitch = null; S.gauge = null; S.ballAnim = null; S.trail = []; S.hitTrail = [];
            S.swing.active = false; S.swing.done = false; S.swing.t = 0; S.swing.miss = false; S.swing.dust = false;
            S.impact = null; S.slashFx = null; S.callFx = null; S.dust = []; S.sparks = [];
            resetBallToHand();
            updateHud(); updatePitchChip();
            draw();
          }
        }
      }

      /* ── 프레임 루프 ── */
      function updatePresentation(dt) {
        S.time += dt;
        var i;
        for (i = S.trail.length - 1; i >= 0; i--) {
          S.trail[i].life -= dt * 1.05;
          if (S.trail[i].life <= 0) S.trail.splice(i, 1);
        }
        if (S.catchFlash > 0) S.catchFlash = Math.max(0, S.catchFlash - dt * 2.4);
        if (S.umpCall > 0) S.umpCall = Math.max(0, S.umpCall - dt * 1.15);
        if (padFlash > 0) padFlash = Math.max(0, padFlash - dt * 3);
        if (S.shake > 0.2) S.shake *= Math.pow(0.002, dt); else S.shake = 0;
        if (S.zoom > 0.001) S.zoom *= Math.pow(0.00025, dt); else S.zoom = 0;
        if (S.flash > 0) S.flash = Math.max(0, S.flash - dt * 2.6);
        if (S.impact) { S.impact.t += dt; if (S.impact.t >= S.impact.dur) S.impact = null; }
        if (S.slashFx) { S.slashFx.t += dt; if (S.slashFx.t >= S.slashFx.dur) S.slashFx = null; }
        if (S.callFx) { S.callFx.t += dt; if (S.callFx.t >= S.callFx.dur) S.callFx = null; }
        for (i = S.hitTrail.length - 1; i >= 0; i--) {
          S.hitTrail[i].life -= dt * 1.35;
          if (S.hitTrail[i].life <= 0) S.hitTrail.splice(i, 1);
        }
        for (i = S.dust.length - 1; i >= 0; i--) {
          var du = S.dust[i];
          du.life -= dt; du.x += du.vx * dt; du.y += du.vy * dt;
          du.vx *= Math.pow(0.2, dt); du.vy += 26 * dt; du.r += dt * 9;
          if (du.life <= 0) S.dust.splice(i, 1);
        }
        for (i = S.sparks.length - 1; i >= 0; i--) {
          var skp = S.sparks[i];
          skp.life -= dt; skp.x += skp.vx * dt; skp.y += skp.vy * dt; skp.vy += 340 * dt; skp.vx *= Math.pow(0.4, dt);
          if (skp.life <= 0) S.sparks.splice(i, 1);
        }
        for (i = S.confetti.length - 1; i >= 0; i--) {
          var p = S.confetti[i];
          p.vy += 560 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.life -= dt;
          if (p.life <= 0 || p.y > H + 30) S.confetti.splice(i, 1);
        }
        for (i = S.pops.length - 1; i >= 0; i--) {
          var q = S.pops[i];
          q.y -= 26 * dt; q.life -= dt;
          if (q.life <= 0) S.pops.splice(i, 1);
        }
        // 당점 패드 공: 지정한 회전 방향대로 실밥이 돈다 (조준 중에는 천천히)
        if (S.phase === 'aim') {
          var type = classifyPitch(S.spin);
          var rt = spinRates(S.spin, type);
          rotateBall(S.padQ, rt.wx * 0.55, 0, rt.wz * 0.55, dt);
        }
        if (S.swing.active) {
          S.swing.t += dt;
          if (!S.swing.dust && S.swing.t / S.swing.dur > 0.26) {
            S.swing.dust = true;
            var bdnx = homeNewX(BAT_X), bdny = homeNewY(BAT_Y);
            spawnDust(bdnx - 6, bdny - 2, 4, 'rgba(232,200,150,.85)', 0.75);
            spawnDust(bdnx + 6, bdny - 1, 3, 'rgba(232,200,150,.85)', 0.5);
          }
        }
      }

      function frame(ts) {
        if (destroyed) return;
        if (!lastTs) lastTs = ts;
        var dt = Math.min(0.05, (ts - lastTs) / 1000);
        lastTs = ts;
        if (dt < 0) dt = 0;
        if (S.phase === 'windup') {
          S.t += dt;
          if (S.t >= WINDUP_T) {
            S.phase = 'flight'; S.t = 0;
            S.acc = 0;
            updatePitchChip(S.pitch);
          }
        } else if (S.phase === 'gauge') {
          S.t += dt;
          acc = 0;
        } else if (S.phase === 'flight' && S.pitch) {
          S.t += dt;
          var m = S.pitch;
          // 타자 스윙 타이밍 — 변화구는 변화가 크게 꺾이기 전에 방망이가 먼저 지나가도록 살짝 이르게 휘둘러
          // '속아 넘어가는' 헛스윙을 만든다 (직구 0.19초 · 슬라이더 0.215초 · 커브·포크·체인지업 0.235초 전)
          var swingLead = 0.19 + (m.type === 'fastball' ? 0 : (m.type === 'slider' ? 0.025 : 0.045));
          // ② 스피드 게이지 완급 조절 — 느린 공은 타자가 타이밍을 뺏겨 일찍 휘두르고, 빠른 공은 늦게 따라붙는다
          if (m.speedRatio) swingLead = clamp(swingLead + (m.speedRatio < 0.85 ? (0.85 - m.speedRatio) * 0.42 : -(m.speedRatio - 0.85) * 0.16), 0.05, 0.34);
          if (m.res.swing && !S.swing.done && S.t >= Math.max(0, m.T - swingLead)) {
            S.swing.done = true; S.swing.active = true; S.swing.t = 0;
            SND.play('slash');
          }
          // 공 회전(실밥) — 구종 회전 방향대로, 구속이 빠를수록 더 빠르게 돈다
          var rt = spinRates(S.spin, m.type);
          var rotK = m.speedRatio ? clamp(m.speedRatio / 0.875, 0.6, 1.4) : 1;
          rotateBall(S.ball.q, rt.wx, 0, rt.wz, dt * rotK);
          var u = clamp(S.t / m.T, 0, 1);
          var bp = ballPosAt(m, m.aim, u);
          S.ball.x = bp.x; S.ball.y = bp.y;
          // 궤적 잔상 표본 — 프레임레이트와 무관하게 2px 이상 움직일 때마다 촘촘히 남긴다
          var tl = S.trail.length ? S.trail[S.trail.length - 1] : null;
          if (!tl || Math.abs(tl.x - bp.x) + Math.abs(tl.y - bp.y) >= 2) {
            S.trail.push({ x: bp.x, y: bp.y, r: ballRAt(u), life: 1, color: m.color, u: u });
            if (S.trail.length > 72) S.trail.shift();
          }
          if (u >= 1) onPlate();
        } else if (S.phase === 'result') {
          acc += dt;
          var steps = 0;
          while (acc >= DT && steps < 16) {
            advanceResultStep(DT, DT);
            acc -= DT; steps++;
            if (S.phase !== 'result') break;
          }
          if (steps >= 16) acc = 0;
        } else {
          acc = 0;
        }
        updatePresentation(dt);
        drawSpinPad();
        draw();
        raf = window.requestAnimationFrame(frame);
      }

      /* ── 입력 ──────────────────────────────────────────────────── */
      function canvasPoint(e) {
        var rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return null;
        return { x: (e.clientX - rect.left) * (W / rect.width), y: (e.clientY - rect.top) * (H / rect.height) };
      }
      function clampAim(x, y) {
        S.aim.x = clamp(x, AIM_LIM.x0, AIM_LIM.x1);
        S.aim.y = clamp(y, AIM_LIM.y0, AIM_LIM.y1);
      }
      canvas.addEventListener('pointerdown', function (e) {
        if (S.over) return;
        if (S.phase === 'gauge') {
          // 게이지 중 클릭·터치 → 그 자리에서 바늘 고정
          e.preventDefault();
          lockGauge();
          return;
        }
        if (S.phase !== 'aim') return;
        e.preventDefault();
        var p = canvasPoint(e); if (!p) return;
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
        if (p.y <= REL.y - 62) {
          // 존·필드 클릭 → 코스 조준
          drag = { id: e.pointerId, mode: 'aim', x: p.x, y: p.y, sx: p.x, sy: p.y, pulling: false, pull: 0 };
          clampAim(p.x, p.y);
          SND.play('select');
        } else {
          // 공·아래쪽 → 뒤로 당겨 파워(놓으면 게이지 시작), 그냥 톡 탭해도 게이지 시작
          drag = { id: e.pointerId, mode: 'pull', x: p.x, y: p.y, sx: p.x, sy: p.y, cx0: e.clientX, cy0: e.clientY, pulling: false, pull: 0 };
        }
        draw();
      }, { signal: ac.signal });
      canvas.addEventListener('pointermove', function (e) {
        if (S.phase !== 'aim' || S.over) return;
        var p = canvasPoint(e); if (!p) return;
        if (drag && drag.id === e.pointerId) {
          e.preventDefault();
          drag.x = p.x; drag.y = p.y;
          if (drag.mode === 'aim') {
            clampAim(p.x, p.y);
          } else {
            var dx = e.clientX - drag.cx0, dy = e.clientY - drag.cy0;
            var dist = Math.sqrt(dx * dx + dy * dy);
            if (dy > 5 && dist > 12) {
              drag.pulling = true; drag.pull = dist;
              setPower(20 + clamp((dist - 12) / (MAX_PULL_CSS - 12), 0, 1) * 80);
            } else { drag.pulling = false; drag.pull = 0; }
          }
          draw();
        }
      }, { signal: ac.signal });
      canvas.addEventListener('pointerup', function (e) {
        if (!drag || drag.id !== e.pointerId) return;
        var d = drag; drag = null;
        if (S.phase === 'aim' && !S.over && d.mode === 'pull') shoot();   // 당겨 놓기·톡 탭 → 제구 게이지 시작
        else draw();
      }, { signal: ac.signal });
      canvas.addEventListener('pointercancel', function (e) {
        if (drag && drag.id === e.pointerId) { drag = null; draw(); }
      }, { signal: ac.signal });
      canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); }, { signal: ac.signal });

      /* 당점 패드 */
      function spinFromEvent(e) {
        var rect = spinCanvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        var x = (e.clientX - rect.left) * (150 / rect.width);
        var y = (e.clientY - rect.top) * (150 / rect.height);
        var sx = (x - 75) / 38, sy = (y - 78) / 38;
        var m = Math.sqrt(sx * sx + sy * sy);
        if (m > 1) { sx /= m; sy /= m; }
        S.spin.x = clamp(sx, -1, 1); S.spin.y = clamp(sy, -1, 1);
        padFlash = 1;
        updateSpinUi(); updatePitchChip(); drawSpinPad(); draw();
      }
      spinCanvas.addEventListener('pointerdown', function (e) {
        if (S.over) return;
        e.preventDefault();
        spinDragId = e.pointerId;
        try { spinCanvas.setPointerCapture(e.pointerId); } catch (err) {}
        spinFromEvent(e);
      }, { signal: ac.signal });
      spinCanvas.addEventListener('pointermove', function (e) {
        if (spinDragId !== e.pointerId) return;
        e.preventDefault();
        spinFromEvent(e);
      }, { signal: ac.signal });
      spinCanvas.addEventListener('pointerup', function (e) {
        if (spinDragId === e.pointerId) spinDragId = null;
      }, { signal: ac.signal });
      spinCanvas.addEventListener('pointercancel', function (e) {
        if (spinDragId === e.pointerId) spinDragId = null;
      }, { signal: ac.signal });

      powerEl.addEventListener('input', function () {
        S.power = clamp(Math.round(Number(powerEl.value) / 5) * 5, 20, 100);
        powValEl.textContent = S.power + '%';
        updatePitchChip(); draw();
      }, { signal: ac.signal });

      shootBtn.addEventListener('click', function () {
        if (S.phase === 'gauge') lockGauge(); else shoot();
        shootBtn.blur();
      }, { signal: ac.signal });
      resetSpinBtn.addEventListener('click', function () {
        S.spin.x = 0; S.spin.y = 0;
        updateSpinUi(); updatePitchChip(); drawSpinPad(); draw();
        SND.play('select'); resetSpinBtn.blur();
      }, { signal: ac.signal });
      newBtn.addEventListener('click', function () { newGame(); newBtn.blur(); }, { signal: ac.signal });
      retryBtn.addEventListener('click', function () { newGame(); retryBtn.blur(); }, { signal: ac.signal });

      window.addEventListener('keydown', function (e) {
        if (!document.body.contains(canvas)) return;
        if (S.phase === 'gauge' && !S.over) {
          if (e.key === ' ' || e.key === 'Enter') { lockGauge(); e.preventDefault(); }
          return;
        }
        if (S.phase === 'aim' && !S.over) {
          var step = e.shiftKey ? 3 : 9;
          if (e.key === 'ArrowLeft') { clampAim(S.aim.x - step, S.aim.y); e.preventDefault(); draw(); }
          else if (e.key === 'ArrowRight') { clampAim(S.aim.x + step, S.aim.y); e.preventDefault(); draw(); }
          else if (e.key === 'ArrowUp') { clampAim(S.aim.x, S.aim.y - step); e.preventDefault(); draw(); }
          else if (e.key === 'ArrowDown') { clampAim(S.aim.x, S.aim.y + step); e.preventDefault(); draw(); }
          else if (e.key === 'w' || e.key === 'W') { setPower(S.power + 5); e.preventDefault(); draw(); }
          else if (e.key === 's' || e.key === 'S') { setPower(S.power - 5); e.preventDefault(); draw(); }
          else if (e.key === ' ' || e.key === 'Enter') { shoot(); e.preventDefault(); }
        }
      }, { signal: ac.signal });

      /* __PT_HOOK__ */

      /* ── 시작 ── */
      buildBackground();
      setupStage(1);
      updateSpinUi(); drawSpinPad(); setPower(60);
      draw();
      raf = window.requestAnimationFrame(frame);

      return {
        destroy: function () {
          destroyed = true;
          clearTimeout(bannerTimer);
          clearTimeout(soundTimer);
          if (raf) window.cancelAnimationFrame(raf);
          try { ac.abort(); } catch (e) {}
        }
      };
    }
  });
})();
