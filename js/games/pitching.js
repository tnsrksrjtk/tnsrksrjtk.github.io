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
  var ZONE = { x0: 443, x1: 517, y0: 232, y1: 328 };   // 스트라이크 존(포수 쪽 평면) — 74×96 콤팩트, 홈플레이트 바로 위(타자 무릎~가슴·포수 앞)
  var ZCX = 480, ZCY = 280;
  var REL = { x: 480, y: 486 };                         // 투수 손 릴리스 지점 (시선 시작점 — 화면 아래 중앙)
  var WINDUP_T = 0.34;                                  // 와인드업 시간(초)
  var MAX_PULL = 170;                                   // 슬링샷 최대 당김(px)
  var MAX_PULL_CSS = 105;                               // 모바일·PC 공통 손가락/마우스 당김 기준(css px)
  var DT = 1 / 120;                                     // 물리 고정 스텝
  var BEST_KEY = 'best_pitching';
  var CORNER = 12;                                      // 코너 존 두께(px)
  var MAX_OUTS = 3, MAX_RUNS = 3;
  var AIM_LIM = { x0: ZONE.x0 - 20, x1: ZONE.x1 + 20, y0: ZONE.y0 - 10, y1: ZONE.y1 + 18 };
  var BALL_R0 = 13, BALL_R1 = 4.2;
  /* ── 제구·스피드 왕복 게이지 ──
     바늘이 좌우로 왔다 갔다 하다가 중앙 기준선(스윗스팟)에 딱 맞을 때 누르면 100% 제구·풀스피드,
     기준선에서 멀수록 구속이 떨어지고 제구가 흔들리다가(실투) 한가운데 몰리거나 존 밖으로 빠진다 */
  var GAUGE = {
    SWEEP_T: 0.95,       // 좌→우 한 번 스윙 시간(초) — 스테이지가 오를수록 조금씩 짧아진다
    PERFECT: 0.075,      // |p| ≤ PERFECT → 완벽 제구
    GOOD: 0.28,          // 약간 빗나감 — 구속·제구 살짝 흔들림
    WILD: 0.58,          // |p| ≥ WILD → 실투(가운데 몰림 또는 존 밖 폭투/볼)
    MAX_DEV: 15          // 흔들림 구간에서 좌우로 밀리는 최대 px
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
     당점 왼쪽(−, 반시계 회전) → 커브(왼쪽 꺾임) · 아래 → 포크볼 · 위 → 체인지업 · 중앙 → 포심 직구 */
  var PITCHES = {
    fastball: { id: 'fastball', name: '포심 직구', color: '#ff9a5a', baseT: 0.50, baseKmh: 156, late: 1.7,
      desc: '강속구! 거의 직진(살짝 뜸) — 가운데로 몰리면 장타 위험!' },
    slider: { id: 'slider', name: '슬라이더', color: '#7df3ff', baseT: 0.60, baseKmh: 139, late: 2.0,
      desc: '오른쪽으로 꺽이며 살짝 떨어지는 변화구.' },
    curve: { id: 'curve', name: '커브', color: '#c08bff', baseT: 0.78, baseKmh: 121, late: 2.25,
      desc: '왼쪽으로 크게 휘며 떨어지는 느린 변화구.' },
    fork: { id: 'fork', name: '포크볼', color: '#7dffa8', baseT: 0.64, baseKmh: 131, late: 2.9,
      desc: '홈 앞에서 뚝 떨어지는 드롭볼 — 떨어지면 볼 위험!' },
    changeup: { id: 'changeup', name: '체인지업', color: '#ffe27a', baseT: 0.74, baseKmh: 127, late: 1.8,
      desc: '느려서 타이밍을 빼앗는 완급구.' }
  };

  function classifyPitch(spin) {
    var sx = spin.x, sy = spin.y;
    var mag = Math.sqrt(sx * sx + sy * sy);
    if (mag < 0.25) return 'fastball';
    if (Math.abs(sx) >= Math.abs(sy)) return sx > 0 ? 'slider' : 'curve';
    return sy > 0 ? 'fork' : 'changeup';
  }

  /* 당점·파워·바람 → 궤적 모델 (도착점 = 조준점 + (bx, by)) — 축소한 존에 맞춰 변화량도 비례 축소 */
  function pitchModel(spin, power, wind) {
    var type = classifyPitch(spin);
    var def = PITCHES[type];
    var sx = spin.x, sy = spin.y;
    var wl = wind ? (wind.lvl || 0) * (wind.dir || 0) : 0;
    var bx = sx * 48 + wl * 4.8;
    var vert = 0;
    if (sy > 0) vert += sy * 65; else vert += (-sy) * 21.5;
    if (sx > 0) vert += sx * 18.5; else if (sx < 0) vert += (-sx) * 32;
    var by = -9 + vert;                       // 기본 포심 직구: 살짝 뜨는 −9px
    bx = clamp(bx, -64, 64);
    by = clamp(by, -21, 73);
    var pw = clamp(power, 20, 100);
    var T = def.baseT * (1.45 - 0.45 * (pw / 100));
    var kmh = Math.round(def.baseKmh * (0.78 + 0.22 * (pw / 100)));
    return {
      type: type, def: def, name: def.name, color: def.color,
      sx: sx, sy: sy, bx: bx, by: by, late: def.late,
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
      y: clamp(ZCY + 6 + (fy - ZCY) * 0.70, ZONE.y0 + 14, ZONE.y1 + 2)
    };
  }
  /* ── 전경 투수(등번호 24) 투구 동작 키프레임 ──
     wind: 세트 → 다리(무릎)를 높이 들어올리는 와인드업 → 글러브와 공이 갈라지며 팔을 뒤로
           → 상체를 비틀어 뒤로 젖힌 코킹 정점 → 팔을 위에서 앞으로 채찍처럼 뿌려 릴리스
     follow: 릴리스 → 팔이 몸 앞을 가로질러 왼쪽 아래로 크게 휘둘러지는 풀 팔로우 스루
     행: [진행도, rockDx, rockDy, tilt, twist, handX, handY, elbX, elbY, gloveX, gloveY, gelbX, gelbY, legLift] */
  var WIND_KEYS = [
    [0.00,   0,    0,  0.000,  0.00, 480, 486, 560, 528, 448, 493, 434, 514, 0.00],
    [0.20,   7,   -7,  0.030, -0.05, 486, 480, 566, 520, 452, 478, 438, 504, 0.55],
    [0.36,  12,  -13,  0.055, -0.10, 490, 474, 570, 514, 456, 452, 440, 486, 1.00],
    [0.52,   6,   -7,  0.030, -0.16, 574, 512, 648, 538, 452, 448, 438, 480, 0.50],
    [0.66,   0,   -4,  0.020,  0.36, 626, 378, 672, 452, 448, 450, 436, 478, 0.00],
    [0.78,  -2,   -5,  0.030,  0.44, 616, 356, 674, 444, 448, 454, 436, 480, 0.00],
    [0.88,  -8,   -3, -0.030,  0.14, 556, 392, 636, 414, 444, 474, 436, 486, 0.00],
    [1.00, -12,    0, -0.100, -0.30, 480, 486, 543, 421, 436, 496, 434, 502, 0.00]
  ];
  var FOLLOW_KEYS = [
    [0.00, -12,    0, -0.100, -0.30, 480, 486, 543, 421, 436, 496, 434, 502, 0.00],
    [0.40, -15,    7, -0.150, -0.62, 440, 528, 514, 478, 428, 510, 432, 508, 0.00],
    [1.00, -12,   12, -0.110, -0.55, 408, 546, 486, 532, 424, 520, 430, 516, 0.00]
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

  function ballPosAt(m, aim, u) {
    var e = Math.pow(Math.max(0, u), m.late);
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
    var fx = aim.x + m.bx, fy = aim.y + m.by;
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
    D += Math.min(0.22, (Math.abs(m.bx) + Math.max(0, m.by)) / 190);
    D += (inZone ? (1 - centerFrac) : 1) * 0.14;
    if (m.type === 'fastball') D -= centerFrac * 0.22;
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
      '.pt-stage-wrap .ac-banner{top:29%;font-size:clamp(18px,3.2vw,32px);letter-spacing:.03em}',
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
    desc: '당점 패드로 포심·슬라이더·커브·포크볼·체인지업을 고르고, 스트라이크 존을 클릭해 조준한 뒤 공을 당겨 놓아 제구·스피드 게이지 시작! 중앙 기준선에 맞춰 멈추면 완벽 제구, 벗어나면 실투! 코너 변화구로 헛스윙·루킹 삼진을 잡으세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return v === null || v === undefined ? '-' : Arcade.fmtNumber(v) + '점'; },
    controls: '스트라이크 존 클릭·드래그로 코스 조준 · 공을 당겨 놓거나 톡 탭 → 제구·스피드 게이지 · 중앙 기준선에 맞춰 Space·클릭으로 확정 · ←→↑↓ 조준 · W/S 파워 · 당점 패드로 구종',

    mount: function (root) {
      injectStyle();
      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🥎 동구 마구 스트라이크</h1>' +
              '<p class="sub">구종과 코스를 고르고, 제구·스피드 게이지를 중앙에 맞춰 완벽 제구로 삼진을 잡으세요!</p>' +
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
                  '<span class="pt-spinlegend">위 체인지업 · 아래 포크볼 · 좌 커브 · 우 슬라이더</span>' +
                '</div>' +
              '</div>' +
              '<div class="pt-pitchchip" id="pt-pitchchip">● 포심 직구 · 142km/h · 직진</div>' +
              '<div class="pt-powerwrap">' +
                '<label class="pt-lbl" for="pt-power">파워 <span id="pt-powval">60%</span></label>' +
                '<input class="pt-power" id="pt-power" type="range" min="20" max="100" step="5" value="60" />' +
              '</div>' +
              '<div class="pt-btns">' +
                '<button class="btn primary pt-shoot" type="button" id="pt-shoot">⚾ 투구! (Space)</button>' +
                '<button class="btn pt-reset-spin" type="button" id="pt-reset-spin">당점 초기화</button>' +
              '</div>' +
              '<div class="pt-scout" id="pt-scout">🕵️ 타자 정보</div>' +
              '<div class="pt-wind" id="pt-wind">💨 바람: 없음</div>' +
              '<p class="pt-rule" id="pt-rule"></p>' +
              '<div class="pt-modes"><button class="btn" type="button" id="pt-new">🔄 새 게임</button></div>' +
            '</div>' +
            '<p class="pt-hint"><b>스트라이크 존을 클릭·드래그</b>해 코스를 조준하고, 화면 아래 <b>공을 당겨 놓거나 톡 탭</b>하면 <b>제구·스피드 게이지</b>가 나타나요. 바늘이 <b>중앙 기준선</b>에 왔을 때 <b>Space·클릭·탭</b>으로 멈추면 완벽 제구! 벗어날수록 구속이 떨어지고 <b>실투(가운데 몰림·존 밖)</b>가 나요. 오른쪽 <b>당점 패드</b>로 <b>포심·슬라이더·커브·포크볼·체인지업</b>을 고르세요!</p>' +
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
        swing: { active: false, done: false, t: 0, dur: 0.26 },
        trail: [], confetti: [], pops: [],
        shake: 0, catchFlash: 0, umpCall: 0,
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
        sky.addColorStop(0, '#060b28'); sky.addColorStop(1, '#1a2f7a');
        c.fillStyle = sky; c.fillRect(0, 0, W, 64);
        for (i = 0; i < 46; i++) {
          c.globalAlpha = 0.25 + 0.5 * rnd(i * 11 + 3);
          c.fillStyle = '#ffffff';
          c.fillRect((i * 197.3 + 17) % W, 2 + (i * 31.7) % 30, 1.6, 1.6);
        }
        c.globalAlpha = 1;
        // 구장 조명탑 4기
        var lights = [96, 344, 616, 864];
        for (i = 0; i < lights.length; i++) {
          var lx = lights[i];
          var lg = c.createRadialGradient(lx, 12, 2, lx, 12, 74);
          lg.addColorStop(0, 'rgba(255,250,210,.95)'); lg.addColorStop(0.25, 'rgba(255,246,180,.30)'); lg.addColorStop(1, 'rgba(255,246,180,0)');
          c.fillStyle = lg; c.beginPath(); c.arc(lx, 12, 74, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#1b2a63'; c.fillRect(lx - 21, 4, 42, 14);
          c.fillStyle = '#ffe27a';
          for (var k = 0; k < 5; k++) { c.beginPath(); c.arc(lx - 16 + k * 8, 11, 2.6, 0, Math.PI * 2); c.fill(); }
        }
        // 관중석 (담장 위)
        var cols = ['#ff6b6b', '#ffd166', '#7df3ff', '#c08bff', '#7dff9a', '#ffffff', '#ff9f5a'];
        for (i = 0; i < 360; i++) {
          var rx = rnd(i * 3 + 1), ry = rnd(i * 7 + 5), rc = rnd(i * 5 + 9);
          c.fillStyle = cols[Math.floor(rc * cols.length)];
          c.globalAlpha = 0.85;
          c.beginPath(); c.arc(rx * W, 22 + ry * 36, 1.6 + rc * 1.2, 0, Math.PI * 2); c.fill();
        }
        c.globalAlpha = 1;
        c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(0, 40); c.lineTo(W, 40); c.stroke();
        // 백스톱 담장 + 광고판
        var wall = c.createLinearGradient(0, 62, 0, 100);
        wall.addColorStop(0, '#1c4aa4'); wall.addColorStop(1, '#123377');
        c.fillStyle = wall; c.fillRect(0, 62, W, 38);
        c.fillStyle = '#ffd24d'; c.fillRect(0, 62, W, 4);
        var boards = ['#ff5c7a', '#2f6fe0', '#ffc83d', '#22b573', '#8f6bff', '#ff8a3d'];
        var labels = ['동구 아케이드', 'DONG-GU ARCADE', 'STRIKE!', '마구 스트라이크', 'DONG-GU', '⚾ ⚾ ⚾'];
        var bw = W / 6;
        c.font = '900 9.5px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        for (i = 0; i < 6; i++) {
          c.fillStyle = boards[i];
          c.fillRect(i * bw + 4, 70, bw - 8, 24);
          c.fillStyle = 'rgba(255,255,255,.95)';
          c.fillText(labels[i], i * bw + bw / 2, 82);
        }
        // 잔디 (마운드 뒤에서 먼 홈플레이트 쪽으로 이어지는 원근 그라데이션)
        var gg = c.createLinearGradient(0, 100, 0, H);
        gg.addColorStop(0, '#1f7a4c'); gg.addColorStop(0.35, '#2a965b'); gg.addColorStop(1, '#2f9d63');
        c.fillStyle = gg; c.fillRect(0, 100, W, H - 100);
        // 잔디 깎기 줄무늬 (원근) — 소실점 (480, 98)으로 모이는 밝고 어두운 사선 띠 (선명하게)
        var vx = 480, vy = 98;
        for (i = 0; i < 12; i++) {
          var t0 = i / 12, t1 = (i + 1) / 12;
          var xa0 = vx + (t0 - 0.5) * 2 * (W * 1.35), xb0 = vx + (t1 - 0.5) * 2 * (W * 1.35);
          c.fillStyle = (i % 2 === 0) ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.11)';
          c.beginPath();
          c.moveTo(vx + (xa0 - vx) * 0.08, vy); c.lineTo(vx + (xb0 - vx) * 0.08, vy);
          c.lineTo(xb0, H); c.lineTo(xa0, H); c.closePath(); c.fill();
        }
        // 홈플레이트 주변 흙 원 (더 먼 곳 — 작고 납작하게)
        var dg = c.createRadialGradient(480, 322, 6, 480, 332, 132);
        dg.addColorStop(0, '#cf9257'); dg.addColorStop(0.7, '#bd7c44'); dg.addColorStop(1, '#a2683a');
        c.fillStyle = dg;
        c.beginPath(); c.ellipse(480, 326, 126, 60, 0, 0, Math.PI * 2); c.fill();
        // 홈플레이트 흙 경계선 — 밝은 테두리 + 바깥 그늘로 또렷하게
        c.strokeStyle = 'rgba(255,236,204,.42)'; c.lineWidth = 2.2;
        c.beginPath(); c.ellipse(480, 325.4, 125, 58.8, 0, 0, Math.PI * 2); c.stroke();
        c.strokeStyle = 'rgba(84,46,16,.62)'; c.lineWidth = 3;
        c.beginPath(); c.ellipse(480, 326, 126, 60, 0, 0, Math.PI * 2); c.stroke();
        // 1·3루 파울 라인 (홈플레이트 양옆 → 화면 아래 좌우로 벌어지는 선명한 흰 석회선)
        c.lineCap = 'round';
        c.strokeStyle = 'rgba(10,24,30,.45)'; c.lineWidth = 8;
        c.beginPath(); c.moveTo(466, 334); c.lineTo(100, 601); c.stroke();
        c.beginPath(); c.moveTo(494, 334); c.lineTo(860, 601); c.stroke();
        c.strokeStyle = 'rgba(255,255,255,.96)'; c.lineWidth = 4.6;
        c.beginPath(); c.moveTo(466, 334); c.lineTo(100, 601); c.stroke();
        c.beginPath(); c.moveTo(494, 334); c.lineTo(860, 601); c.stroke();
        // 마운드 흙 (바로 아래 카메라 발밑 — 화면 아래쪽 가장자리만)
        var mg = c.createRadialGradient(480, 590, 40, 480, 600, 300);
        mg.addColorStop(0, '#d39a60'); mg.addColorStop(0.75, '#bd7e46'); mg.addColorStop(1, '#9c6234');
        c.fillStyle = mg;
        c.beginPath(); c.ellipse(480, 616, 300, 104, 0, 0, Math.PI * 2); c.fill();
        // 마운드 흙 경계선 — 밝은 테두리 + 바깥 그늘
        c.strokeStyle = 'rgba(255,238,206,.5)'; c.lineWidth = 3;
        c.beginPath(); c.ellipse(480, 614.4, 296, 100.5, 0, 0, Math.PI * 2); c.stroke();
        c.strokeStyle = 'rgba(84,46,16,.62)'; c.lineWidth = 4;
        c.beginPath(); c.ellipse(480, 616, 300, 104, 0, 0, Math.PI * 2); c.stroke();
        // 마운드 흙 결
        c.strokeStyle = 'rgba(120,70,30,.18)'; c.lineWidth = 2;
        for (i = 0; i < 4; i++) {
          c.beginPath(); c.ellipse(480, 622, 110 + i * 42, 34 + i * 14, 0, Math.PI * 1.08, Math.PI * 1.92); c.stroke();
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

      /* ── 배경 위 지면 마크: 좌·우 타자 박스 · 포수석 박스 · 홈 플레이트 (선명한 흰 분필 라인) ── */
      function drawHomeMarks(c) {
        c.save();
        c.lineJoin = 'round';
        // 좌·우 타자 박스 (원근 사다리꼴) — 타자석을 거의 끝까지 뒤로(포수 옆, 위로 27px) 올렸다
        var boxes = [
          [[524, 279], [560, 276], [564, 316], [522, 319]],   // 우타석(화면 오른쪽 — 타자 자리)
          [[436, 279], [400, 276], [396, 316], [438, 319]],   // 좌타석(화면 왼쪽)
          [[448, 339], [512, 339], [524, 364], [436, 364]]    // 포수석(홈플레이트 뒤)
        ];
        for (var b = 0; b < boxes.length; b++) {
          var q = boxes[b];
          c.beginPath(); c.moveTo(q[0][0], q[0][1]);
          for (var k = 1; k < 4; k++) c.lineTo(q[k][0], q[k][1]);
          c.closePath();
          c.strokeStyle = 'rgba(16,24,60,.40)'; c.lineWidth = 4.2; c.stroke();
          c.strokeStyle = 'rgba(255,255,255,.94)'; c.lineWidth = 2.1; c.stroke();
        }
        // 홈 플레이트 (오각형)
        c.fillStyle = '#ffffff'; c.strokeStyle = '#1c2258'; c.lineWidth = 1.8;
        c.beginPath();
        c.moveTo(468.5, 320); c.lineTo(491.5, 320); c.lineTo(491.5, 326); c.lineTo(480, 333); c.lineTo(468.5, 326);
        c.closePath(); c.fill(); c.stroke();
        c.restore();
      }

      /* ── 심판 (포수 뒤 — 마스크·스트라이크 제스처) ── */
      function drawUmpire(c) {
        var bob = Math.sin(S.time * 1.8) * 0.5;
        var call = S.umpCall || 0;
        var ux = 451;
        c.save();
        c.lineCap = 'round'; c.lineJoin = 'round';
        // 몸통 (남색 셔츠 + 가슴 보호대)
        c.fillStyle = '#1c2658';
        c.beginPath();
        c.moveTo(ux - 10.5, 314 + bob);
        c.quadraticCurveTo(ux - 11.5, 285 + bob, ux - 13, 271 + bob);
        c.quadraticCurveTo(ux - 13.6, 263 + bob, ux - 6.5, 261 + bob);
        c.lineTo(ux + 6.5, 261 + bob);
        c.quadraticCurveTo(ux + 13.6, 263 + bob, ux + 13, 271 + bob);
        c.quadraticCurveTo(ux + 11.5, 285 + bob, ux + 10.5, 314 + bob);
        c.closePath(); c.fill();
        c.strokeStyle = '#0b1030'; c.lineWidth = 1.3; c.stroke();
        // 가슴 보호대
        c.fillStyle = '#2b3878';
        rr(c, ux - 8, 272 + bob, 16, 23, 4.5); c.fill();
        // 소매 파이핑
        c.strokeStyle = '#8fa8ff'; c.lineWidth = 1.1;
        c.beginPath(); c.moveTo(ux - 12, 281 + bob); c.lineTo(ux + 12, 281 + bob); c.stroke();
        // 칼라
        c.fillStyle = '#e8edff';
        c.beginPath(); c.moveTo(ux - 4, 261 + bob); c.lineTo(ux + 0.5, 261 + bob); c.lineTo(ux - 2, 269 + bob); c.closePath(); c.fill();
        // 볼 주머니 (허리)
        c.fillStyle = '#10163a'; rr(c, ux - 10.5, 303 + bob, 6, 7, 2.2); c.fill();
        // 팔 (스트라이크 콜 제스처: 포수 왼쪽으로 팔을 높이 뻗는다)
        var ax = ux - 11, ay = 273 + bob;
        var gx = ax - 3 - call * 15, gy = ay + 17 - call * 24;
        c.strokeStyle = '#1c2658'; c.lineWidth = 5.2;
        c.beginPath(); c.moveTo(ax, ay); c.lineTo(ax - 4 - call * 5, ay + 8 - call * 7); c.lineTo(gx, gy); c.stroke();
        c.strokeStyle = '#8fa8ff'; c.lineWidth = 1.1;
        c.beginPath(); c.moveTo(ax - 3 - call * 4, ay + 6 - call * 5); c.lineTo(ax - 5 - call * 5, ay + 5 - call * 6); c.stroke();
        c.fillStyle = '#e8b88a';
        c.beginPath(); c.arc(gx, gy, 3.1, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#0b1030'; c.lineWidth = 1; c.stroke();
        // 머리 + 모자 + 마스크
        var hy = 253 + bob;
        c.fillStyle = '#e8b88a';
        c.beginPath(); c.arc(ux, hy, 8.2, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#0b1030'; c.lineWidth = 1.2; c.stroke();
        c.fillStyle = '#13204a';
        c.beginPath(); c.arc(ux, hy - 2.2, 8.8, Math.PI, Math.PI * 2); c.fill();
        c.beginPath(); c.ellipse(ux, hy - 2.4, 10.2, 2.3, 0, 0, Math.PI * 2); c.fill();
        // 마스크 철망
        c.strokeStyle = 'rgba(220,230,255,.85)'; c.lineWidth = 0.95;
        c.beginPath();
        c.moveTo(ux - 5.8, hy + 0.6); c.lineTo(ux + 5.8, hy + 0.6);
        c.moveTo(ux - 6.2, hy + 4); c.lineTo(ux + 6.2, hy + 4);
        c.moveTo(ux - 3.2, hy - 3); c.lineTo(ux - 3.2, hy + 8.2);
        c.moveTo(ux, hy - 3); c.lineTo(ux, hy + 8.2);
        c.moveTo(ux + 3.2, hy - 3); c.lineTo(ux + 3.2, hy + 8.2);
        c.stroke();
        // 마스크 테두리
        c.strokeStyle = '#c9d4ff'; c.lineWidth = 1.3;
        rr(c, ux - 7.4, hy - 3.2, 14.8, 12.6, 4.2); c.stroke();
        c.restore();
      }

      /* ── 포수 (미트가 예상 도착점을 따라간다) — 진짜 포수 비율·장비 ── */
      function drawCatcher(c) {
        var bob = Math.sin(S.time * 2.2) * 0.6;
        var fx, fy;
        if (S.pitch && S.pitch.res && S.phase !== 'aim' && S.phase !== 'gauge') { fx = S.pitch.res.final.x; fy = S.pitch.res.final.y; }
        else {
          var pm = pitchModel(S.spin, S.power, S.wind);
          fx = S.aim.x + pm.bx; fy = S.aim.y + pm.by;
        }
        var mp = catcherMittPos(fx, fy);
        var mx = mp.x, my = mp.y;
        var cx = 480;
        c.save();
        c.lineCap = 'round'; c.lineJoin = 'round';

        /* ── 무릎·정강이 보호대 (양쪽) ── */
        for (var sd = -1; sd <= 1; sd += 2) {
          var lx = cx + sd * 13.5;
          ptTaper(c, lx, 292 + bob, lx + sd * 2, 311, 6.2, 5.4, '#eef1f8');
          ptTaper(c, lx + sd * 2, 309, lx + sd * 1, 330, 5.2, 4.4, '#1f3fa8');
          c.strokeStyle = 'rgba(8,14,44,.55)'; c.lineWidth = 1.1;
          c.beginPath(); c.moveTo(lx + sd * 3, 314); c.lineTo(lx + sd * 2, 329); c.stroke();
          c.fillStyle = '#d7263d';
          rr(c, lx - 5 + sd * 2, 307, 10, 7.5, 3); c.fill();
          c.strokeStyle = '#0c1240'; c.lineWidth = 1.1; c.stroke();
          c.fillStyle = '#161e4c';
          c.beginPath(); c.ellipse(lx - sd * 2.5, 334, 6.4, 2.6, 0, 0, Math.PI * 2); c.fill();
        }

        /* ── 몸통: 흰 유니폼 + 빨간 가슴 프로텍터 ── */
        ptTaper(c, cx, 277 + bob, cx, 293 + bob, 15.5, 14.5, '#eef1f8');
        c.fillStyle = 'rgba(40,52,110,.18)';
        rr(c, cx + 4, 277 + bob, 10, 16, 4); c.fill();
        for (var sd2 = -1; sd2 <= 1; sd2 += 2) {
          ptTaper(c, cx + sd2 * 11, 276 + bob, cx + sd2 * 16, 286 + bob, 6.4, 5.6, '#eef1f8');
          c.fillStyle = '#d7263d';
          rr(c, cx + sd2 * 15 - 4.5, 273 + bob, 9, 8, 3.5); c.fill();
        }
        // 가슴 프로텍터
        var tg = c.createLinearGradient(cx - 14, 270, cx + 14, 302);
        tg.addColorStop(0, '#e03b50'); tg.addColorStop(1, '#a82336');
        c.fillStyle = tg;
        rr(c, cx - 12.5, 271 + bob, 25, 30, 7); c.fill();
        c.strokeStyle = '#0c1240'; c.lineWidth = 1.3; c.stroke();
        c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1;
        c.beginPath(); c.moveTo(cx, 273 + bob); c.lineTo(cx, 299 + bob); c.stroke();
        c.beginPath(); c.moveTo(cx - 10, 281 + bob); c.lineTo(cx + 10, 281 + bob); c.stroke();
        c.beginPath(); c.moveTo(cx - 10, 290 + bob); c.lineTo(cx + 10, 290 + bob); c.stroke();
        c.strokeStyle = '#8c1c2e'; c.lineWidth = 2.4;
        c.beginPath(); c.moveTo(cx - 11, 273 + bob); c.lineTo(cx - 15, 275 + bob); c.stroke();
        c.beginPath(); c.moveTo(cx + 11, 273 + bob); c.lineTo(cx + 15, 275 + bob); c.stroke();

        /* ── 머리 + 헬멧 + 마스크 ── */
        var hy = 257 + bob;
        c.fillStyle = '#eab584';
        c.beginPath(); c.arc(cx, hy, 7.2, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(20,26,60,.45)'; c.lineWidth = 1.1; c.stroke();
        c.fillStyle = '#1c2444';
        c.beginPath(); c.arc(cx - 2.6, hy + 0.6, 0.95, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.arc(cx + 2.6, hy + 0.6, 0.95, 0, Math.PI * 2); c.fill();
        var hgd = c.createLinearGradient(cx - 8, hy - 10, cx + 5, hy + 2);
        hgd.addColorStop(0, '#3a63e0'); hgd.addColorStop(1, '#16296f');
        c.fillStyle = hgd;
        c.beginPath(); c.arc(cx, hy - 1.4, 8.6, Math.PI * 0.98, Math.PI * 2.02); c.fill();
        c.fillStyle = '#12205a';
        c.beginPath(); c.ellipse(cx, hy - 2.2, 10.4, 2.3, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = 'rgba(255,255,255,.35)';
        c.beginPath(); c.ellipse(cx - 2.6, hy - 6.4, 3.2, 1.1, -0.4, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#16296f';
        c.beginPath(); c.ellipse(cx - 8.4, hy + 1, 2.6, 4.2, 0.1, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.ellipse(cx + 8.4, hy + 1, 2.6, 4.2, -0.1, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(220,230,255,.9)'; c.lineWidth = 0.9;
        c.beginPath();
        c.moveTo(cx - 5.6, hy + 0.4); c.lineTo(cx + 5.6, hy + 0.4);
        c.moveTo(cx - 6, hy + 3.6); c.lineTo(cx + 6, hy + 3.6);
        c.moveTo(cx - 2.8, hy - 2.6); c.lineTo(cx - 2.8, hy + 7);
        c.moveTo(cx, hy - 2.6); c.lineTo(cx, hy + 7);
        c.moveTo(cx + 2.8, hy - 2.6); c.lineTo(cx + 2.8, hy + 7);
        c.stroke();
        c.strokeStyle = '#c9d4ff'; c.lineWidth = 1.2;
        rr(c, cx - 7, hy - 2.6, 14, 11, 3.6); c.stroke();

        /* ── 포수 미트 팔 (오른쪽 어깨 → 미트) ── */
        ptTaper(c, cx + 15, 283 + bob, mx + 5, my + 3, 3.6, 2.8, '#1f3fa8');
        ptTaper(c, cx + 19, 285 + bob, mx + 4, my + 3, 1.8, 1.4, 'rgba(8,14,44,.4)');
        var mg = c.createRadialGradient(mx - 3, my - 3, 1, mx, my, 11);
        mg.addColorStop(0, '#c98548'); mg.addColorStop(1, '#6d3d16');
        c.fillStyle = mg; c.strokeStyle = '#3f2208'; c.lineWidth = 1.4;
        c.beginPath(); c.ellipse(mx, my, 8.6, 7.6, -0.15, 0, Math.PI * 2); c.fill(); c.stroke();
        c.fillStyle = '#5c3a18';
        c.beginPath(); c.ellipse(mx, my + 0.4, 4.4, 3.8, -0.15, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(255,220,170,.8)'; c.lineWidth = 1.1;
        c.beginPath(); c.arc(mx, my - 0.8, 6.4, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
        if (S.catchFlash > 0) {
          c.strokeStyle = 'rgba(255,226,122,' + S.catchFlash.toFixed(2) + ')'; c.lineWidth = 2.2;
          c.beginPath(); c.arc(mx, my, 8.4 + (1 - S.catchFlash) * 12, 0, Math.PI * 2); c.stroke();
        }
        c.restore();
      }

      /* ── 타자 (좌타 · 오른쪽 타석 · 헬멧·유니폼·스탠스·스윙) — 7.5등신 비율, 1.27배 확대 + 타자석 뒤로 ── */
      var BAT_SCALE = 1.27, BAT_LIFT = 27;   // 타자 크기 확대(키 ~86 → ~111px) + 타자석을 거의 끝까지 뒤로(포수 옆, 15 → 27px)
      function drawBatter(c) {
        var b = S.batter || { num: 1 };
        var jersey = TEAM_COLORS[(S.stage - 1) % TEAM_COLORS.length];
        var bx = 553;
        var idle = Math.sin(S.time * 2.2) * 0.6;
        var ang = -1.05, p = 0;
        if (S.swing && S.swing.active) {
          p = clamp(S.swing.t / S.swing.dur, 0, 1);
          var e = 1 - Math.pow(1 - p, 3);
          ang = -1.05 + (-3.55 + 1.05) * e;
        }
        c.save();
        c.lineCap = 'round'; c.lineJoin = 'round';
        // 타자석을 뒤로(위로 15px) 옮기고 발밑(bx, 349) 기준으로 1.27배 비례 확대 — 체격·배트·헬멧 함께 커진다
        c.translate(0, -BAT_LIFT);
        c.translate(bx, 349); c.scale(BAT_SCALE, BAT_SCALE); c.translate(-bx, -349);
        /* 그림자 */
        c.fillStyle = 'rgba(0,0,0,.22)';
        c.beginPath(); c.ellipse(bx + 1, 349, 15, 3.4, 0, 0, Math.PI * 2); c.fill();

        /* ── 클리트 ── */
        c.fillStyle = '#1c2258';
        rr(c, bx - 10, 342, 9.5, 6, 2.6); c.fill();
        rr(c, bx + 0.5, 342, 9.5, 6, 2.6); c.fill();
        c.fillStyle = '#eef1ff';
        c.fillRect(bx - 8.6, 343.4, 6.4, 1.1); c.fillRect(bx + 1.8, 343.4, 6.4, 1.1);

        /* ── 다리 (흰 바지 + 핀스트라이프 + 파란 양말) ── */
        ptTaper(c, bx - 3, 315, bx - 4.6, 331, 4.4, 3.5, '#e9ecf5');
        ptTaper(c, bx - 4.6, 331, bx - 5, 342, 3.3, 2.5, '#e2e6f1');
        ptTaper(c, bx - 5, 336, bx - 5, 343, 2.2, 2.0, '#22378f');
        ptTaper(c, bx - 3, 316, bx - 4.6, 331, 1.0, 0.9, 'rgba(206,36,56,.5)');
        ptTaper(c, bx + 3, 315, bx + 4.2, 331, 4.6, 3.6, '#faf9f5');
        ptTaper(c, bx + 4.2, 331, bx + 4.6, 342, 3.4, 2.5, '#f2f2ee');
        ptTaper(c, bx + 4.6, 336, bx + 4.6, 343, 2.2, 2.0, '#22378f');
        ptTaper(c, bx + 3, 316, bx + 4.2, 331, 1.1, 0.9, 'rgba(206,36,56,.55)');
        c.fillStyle = 'rgba(20,26,60,.14)';
        c.beginPath(); c.ellipse(bx - 4.6, 331, 2.8, 2, 0, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.ellipse(bx + 4.2, 331, 2.9, 2, 0, 0, Math.PI * 2); c.fill();

        /* ── 몸통: 저지 (팀 컬러 + 음영 + 벨트 + 등번호) ── */
        var jg = c.createLinearGradient(bx - 7, 0, bx + 7, 0);
        jg.addColorStop(0, '#18245e'); jg.addColorStop(0.5, jersey); jg.addColorStop(1, '#121c4c');
        c.fillStyle = jg;
        c.beginPath();
        c.moveTo(bx - 6.5, 282 + idle * 0.3);
        c.quadraticCurveTo(bx - 7.5, 296 + idle * 0.3, bx - 6, 314);
        c.lineTo(bx + 6, 314);
        c.quadraticCurveTo(bx + 7.5, 296 + idle * 0.3, bx + 6.5, 282 + idle * 0.3);
        c.closePath(); c.fill();
        c.strokeStyle = '#1c2258'; c.lineWidth = 1.1; c.stroke();
        c.fillStyle = 'rgba(255,255,255,.20)';
        rr(c, bx - 5, 284 + idle * 0.3, 3.2, 26, 1.5); c.fill();
        c.fillStyle = '#1c2258'; rr(c, bx - 6, 313, 12.4, 3.2, 1.2); c.fill();
        c.fillStyle = '#ffd24d'; c.fillRect(bx - 0.8, 313.2, 2, 2.6);
        c.fillStyle = '#ffffff'; c.font = '900 6.8px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(String(b.num % 100), bx + 0.2, 298 + idle * 0.3);

        /* ── 머리 + 헬멧 (귀덮개 · 챙이 왼쪽 = 플레이트 방향) ── */
        var hy = 269 + idle * 0.4;
        ptTaper(c, bx + 1.5, hy + 5, bx + 1.5, hy + 12, 2.6, 2.8, '#e0ae7e');
        c.fillStyle = '#f4c9a0';
        c.beginPath(); c.arc(bx - 1.4, hy, 5.2, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(20,26,60,.4)'; c.lineWidth = 1; c.stroke();
        c.fillStyle = '#12203a';
        c.beginPath(); c.arc(bx - 4.2, hy + 0.6, 0.9, 0, Math.PI * 2); c.fill();
        var hg = c.createLinearGradient(bx - 8, hy - 8, bx + 4, hy + 2);
        hg.addColorStop(0, '#3f66e4'); hg.addColorStop(1, '#17318c');
        c.fillStyle = hg;
        c.beginPath(); c.arc(bx - 0.8, hy - 1.6, 6.4, Math.PI * 0.94, Math.PI * 2.06); c.fill();
        c.beginPath(); c.ellipse(bx - 5.4, hy + 1.4, 2.3, 3.7, 0.12, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#16296f';
        c.beginPath(); c.ellipse(bx - 9.6, hy - 1.6, 4.8, 1.7, -0.08, 0, Math.PI * 2); c.fill();
        c.fillStyle = 'rgba(255,255,255,.38)';
        c.beginPath(); c.ellipse(bx - 2.4, hy - 5.2, 2.4, 0.9, -0.4, 0, Math.PI * 2); c.fill();

        /* ── 스윙 아크 잔상 ── */
        if (S.swing && S.swing.active && p < 1) {
          c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2.4; c.lineCap = 'round';
          c.beginPath(); c.arc(bx - 1, 293, 27, ang - 0.5, ang + 0.08); c.stroke();
          c.strokeStyle = 'rgba(255,240,170,.3)'; c.lineWidth = 6;
          c.beginPath(); c.arc(bx - 1, 293, 25.4, ang - 0.7, ang); c.stroke();
        }
        /* ── 팔 + 배트 ── */
        var px = bx - 1.5, py = 293 + idle * 0.3;
        var hl = 30;
        var tx = px + Math.cos(ang) * hl, ty = py + Math.sin(ang) * hl;
        ptTaper(c, bx + 3, 285, px + 2, py, 3.6, 2.6, jersey);
        ptTaper(c, bx + 5, 285, px + 3.2, py, 1.5, 1.2, 'rgba(20,26,60,.3)');
        c.fillStyle = '#f4f1ea'; c.strokeStyle = '#1c2258'; c.lineWidth = 0.9;
        c.beginPath(); c.arc(px, py, 2.5, 0, Math.PI * 2); c.fill(); c.stroke();
        c.strokeStyle = '#22284e'; c.lineWidth = 2.0; c.lineCap = 'round';
        c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(ang) * hl * 0.34, py + Math.sin(ang) * hl * 0.34); c.stroke();
        var batG = c.createLinearGradient(px, py, tx, ty);
        batG.addColorStop(0, '#d9a35a'); batG.addColorStop(0.6, '#eec27a'); batG.addColorStop(1, '#c98a44');
        c.strokeStyle = batG; c.lineWidth = 3.6;
        c.beginPath();
        c.moveTo(px + Math.cos(ang) * hl * 0.58, py + Math.sin(ang) * hl * 0.58);
        c.lineTo(tx, ty); c.stroke();
        c.restore();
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
         릴리스 → 몸 앞을 가로지르는 풀 팔로우 스루. 소매·팔뚝·손·목·모자 뒤통수는 매끄러운
         곡선 실루엣과 원통 명암으로 사람답게 그린다 ── */
      function drawPitcher(c) {
        var cx = 480 + 66;
        var AY = 452;                 // 몸통 기준 높이 (기존 482 → 30px 위: 허벅지와 무릎 들어올림까지 보이게)
        var phase = S.phase;
        var pose = pitcherPose();
        var bob = pitcherBob();
        var rockDx = pose.rockDx, rockDy = pose.rockDy, tilt = pose.tilt, twist = pose.twist;
        var handX = pose.handX, handY = pose.handY + ((phase === 'aim' || phase === 'gauge' || phase === 'windup') ? bob * 1.2 : 0);
        var holding = (phase === 'aim' || phase === 'gauge' || phase === 'windup');
        c.save();
        c.lineCap = 'round'; c.lineJoin = 'round';
        // 마운드 위 그림자
        c.fillStyle = 'rgba(0,0,0,.24)';
        c.beginPath(); c.ellipse(cx + 4, 596, 128, 24, 0, 0, Math.PI * 2); c.fill();

        /* ── 다리: 흰 바지 허벅지 + 글러브 쪽 다리 무릎 들어올리기 ── */
        var legTop = AY + 108 + rockDy * 0.3;
        // 축발(오른쪽) 다리 — 버티는 다리
        ptLimb(c, [{ x: cx + 27 + rockDx * 0.5, y: legTop }, { x: cx + 31 + rockDx * 0.4, y: legTop + 44 }, { x: cx + 34 + rockDx * 0.3, y: legTop + 84 }],
          [26, 24, 22], '#ffffff', '#dfe5f6', '#9aa5c6', 'rgba(20,28,80,.5)', 2, 8);
        c.strokeStyle = 'rgba(28,42,110,.42)'; c.lineWidth = 2.4;
        c.beginPath(); c.moveTo(cx + 12 + rockDx * 0.5, legTop + 8); c.lineTo(cx + 17 + rockDx * 0.4, legTop + 84); c.stroke();
        // 글러브 쪽(왼쪽) 다리 — 무릎을 높이 들어올렸다가 내려 디딘다
        var kL = pose.legLift;
        var hipL = { x: cx - 27 + rockDx * 0.5, y: legTop };
        var kneeL = { x: hipL.x - 2 - 64 * kL, y: hipL.y + 44 - 104 * kL };
        var anklL = { x: kneeL.x + 4 + 22 * kL, y: kneeL.y + 46 - 6 * kL };
        ptLimb(c, [hipL, { x: (hipL.x + kneeL.x) / 2 - 3 * kL, y: (hipL.y + kneeL.y) / 2 + 1 }, kneeL],
          [26, 25, 19], '#ffffff', '#e4e9f8', '#9aa5c6', 'rgba(20,28,80,.5)', 2, 8);
        var sdx = anklL.x - kneeL.x, sdy = anklL.y - kneeL.y, sl = Math.sqrt(sdx * sdx + sdy * sdy) || 1;
        var sux = sdx / sl, suy = sdy / sl;
        var cuffP = { x: kneeL.x + sux * 12, y: kneeL.y + suy * 12 };
        ptLimb(c, [kneeL, cuffP], [19, 17], '#f4f6fc', '#dfe5f6', '#9aa5c6', 'rgba(20,28,80,.5)', 1.8, 4);
        ptLimb(c, [{ x: cuffP.x + sux * 2, y: cuffP.y + suy * 2 }, { x: anklL.x - sux * 7, y: anklL.y - suy * 7 }, anklL],
          [13, 13, 9], '#3f5fd0', '#22327e', '#10173f', 'rgba(8,12,44,.6)', 1.8, 6);
        c.save();
        c.translate(anklL.x + 4, anklL.y + 5); c.rotate(0.16 + 0.55 * kL);
        c.fillStyle = '#16246b'; c.strokeStyle = 'rgba(8,12,44,.7)'; c.lineWidth = 1.8;
        c.beginPath(); c.ellipse(0, 0, 21, 9, 0, 0, Math.PI * 2); c.fill(); c.stroke();
        c.fillStyle = '#e9eeff'; c.fillRect(-13, -1.5, 20, 2.6);
        c.restore();

        /* ── 글러브 팔 (왼쪽 어깨 → 글러브): 팔뚝(피부) → 소매 → 손목 밴드 → 글러브 ── */
        var gSh = { x: cx - 58 + rockDx - twist * 10, y: AY + 26 + rockDy + bob * 0.4 };
        var gEl = { x: pose.gelbX, y: pose.gelbY };
        var glX = pose.gloveX, glY = pose.gloveY + bob * 0.4;
        var gWr = { x: glX + 17, y: glY + 3 };
        var gLen = Math.sqrt((gEl.x - gSh.x) * (gEl.x - gSh.x) + (gEl.y - gSh.y) * (gEl.y - gSh.y)) || 1;
        var gd1 = { x: (gEl.x - gSh.x) / gLen, y: (gEl.y - gSh.y) / gLen };
        var gCuff = { x: gSh.x + gd1.x * gLen * 0.64, y: gSh.y + gd1.y * gLen * 0.64 };
        // 팔뚝 (소매 속에서 시작해 팔꿈치를 지나 글러브 손목까지 — 매끄러운 곡선 실루엣)
        ptLimb(c, [{ x: gCuff.x + gd1.x * 3, y: gCuff.y + gd1.y * 3 }, gEl, { x: glX + 5, y: glY + 2 }],
          [8.4, 7.4, 5.8], '#f6cfa4', '#e8b88a', '#a9683c', 'rgba(112,64,30,.55)', 1.4, 10);
        // 소매 (어깨 → 팔꿈치 앞 — 매끄럽게 좁아지는 소매)
        ptLimb(c, [gSh, { x: (gSh.x + gCuff.x) / 2, y: (gSh.y + gCuff.y) / 2 + 1 }, gCuff],
          [13.6, 12.6, 11.4], '#3f5fd0', '#22327e', '#10173f', 'rgba(8,12,44,.6)', 1.8, 10);
        // 소매 끝 금색 테두리
        var gcn = { x: -gd1.y, y: gd1.x };
        c.strokeStyle = '#ffd24d'; c.lineWidth = 3.6;
        c.beginPath();
        c.moveTo(gCuff.x + gd1.x * 6.4 + gcn.x * 10.4, gCuff.y + gd1.y * 6.4 + gcn.y * 10.4);
        c.lineTo(gCuff.x + gd1.x * 6.4 - gcn.x * 10.4, gCuff.y + gd1.y * 6.4 - gcn.y * 10.4);
        c.stroke();
        // 손목 밴드 (글러브 입구)
        var gwdx = gWr.x - gEl.x, gwdy = gWr.y - gEl.y, gwlen = Math.sqrt(gwdx * gwdx + gwdy * gwdy) || 1;
        var gwux = gwdx / gwlen, gwuy = gwdy / gwlen;
        ptLimb(c, [{ x: gWr.x - gwux * 2.5, y: gWr.y - gwuy * 2.5 }, { x: gWr.x + gwux * 2.5, y: gWr.y + gwuy * 2.5 }],
          [6.0, 5.7], '#ffffff', '#e8edff', '#aeb8d8', 'rgba(40,50,100,.45)', 1.3, 4);
        // 글러브 (가죽 미트 · 웰팅 · 손가락 칸)
        var glG = c.createRadialGradient(glX - 7, glY - 8, 3, glX, glY, 28);
        glG.addColorStop(0, '#cf8a4a'); glG.addColorStop(0.6, '#a5682f'); glG.addColorStop(1, '#6d3d16');
        c.fillStyle = glG;
        c.beginPath(); c.ellipse(glX - 2, glY, 19, 22, -0.15, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#3f2208'; c.lineWidth = 2.4; c.stroke();
        c.strokeStyle = 'rgba(255,222,168,.78)'; c.lineWidth = 1.9;
        c.beginPath(); c.arc(glX - 2, glY + 2, 11.5, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
        c.beginPath(); c.moveTo(glX - 7, glY - 17); c.lineTo(glX + 5, glY - 20); c.lineTo(glX + 11, glY - 10); c.stroke();
        c.beginPath(); c.moveTo(glX - 10, glY - 7); c.quadraticCurveTo(glX - 2, glY - 3.5, glX + 8, glY - 8.5); c.stroke();
        c.fillStyle = '#4a280c';
        c.beginPath(); c.ellipse(glX - 2, glY + 3.5, 9, 10, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(63,34,8,.6)'; c.lineWidth = 1.6;
        c.beginPath(); c.moveTo(glX - 12, glY + 7); c.lineTo(glX - 3, glY + 13.5); c.stroke();
        c.beginPath(); c.moveTo(glX - 5, glY + 11); c.lineTo(glX + 4, glY + 15); c.stroke();

        /* ── 몸통 (등 뒤: 어깨·등번호 24·벨트·바지) — 비틀림(twist) + 기울기 회전 ── */
        c.save();
        c.translate(cx + rockDx, AY + rockDy + bob * 0.5);
        c.rotate(tilt);
        c.translate(0, 108);
        c.transform(1 - Math.abs(twist) * 0.20, 0, -twist * 0.30, 1, 0, 0);
        c.translate(0, -108);
        // 바지 (허리 아래 — 명암·주름)
        var pg = c.createLinearGradient(-52, 0, 52, 0);
        pg.addColorStop(0, '#c9d2ec'); pg.addColorStop(0.45, '#eef1fb'); pg.addColorStop(1, '#c2cbe8');
        c.fillStyle = pg;
        rr(c, -52, 106, 104, 70, 16); c.fill();
        c.strokeStyle = 'rgba(20,28,80,.4)'; c.lineWidth = 2; c.stroke();
        c.strokeStyle = 'rgba(20,28,80,.32)'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(0, 112); c.lineTo(0, 170); c.stroke();
        c.strokeStyle = 'rgba(20,28,80,.16)'; c.lineWidth = 2.4;
        c.beginPath(); c.moveTo(-30, 118); c.quadraticCurveTo(-26, 144, -30, 170); c.stroke();
        c.beginPath(); c.moveTo(30, 118); c.quadraticCurveTo(26, 144, 30, 170); c.stroke();
        c.strokeStyle = '#1c2a6e'; c.lineWidth = 5;
        c.beginPath(); c.moveTo(-44, 110); c.lineTo(-48, 172); c.stroke();
        c.beginPath(); c.moveTo(44, 110); c.lineTo(48, 172); c.stroke();
        // 저지 (남색 + 노란 파이핑 + 핀스트라이프)
        var jg = c.createLinearGradient(-66, 0, 66, 0);
        jg.addColorStop(0, '#141f56'); jg.addColorStop(0.42, '#2a3f98'); jg.addColorStop(0.62, '#3148a8'); jg.addColorStop(1, '#131c50');
        c.fillStyle = jg;
        c.beginPath();
        c.moveTo(-64, 44); c.quadraticCurveTo(-62, 4, -24, -2);
        c.quadraticCurveTo(0, -10, 24, -2);
        c.quadraticCurveTo(62, 4, 64, 44);
        c.lineTo(54, 112); c.lineTo(-54, 112); c.closePath(); c.fill();
        c.strokeStyle = 'rgba(10,14,50,.55)'; c.lineWidth = 2.4; c.stroke();
        // 핀스트라이프
        c.save();
        c.beginPath(); c.moveTo(-64, 44); c.quadraticCurveTo(-62, 4, -24, -2); c.quadraticCurveTo(0, -10, 24, -2); c.quadraticCurveTo(62, 4, 64, 44); c.lineTo(54, 112); c.lineTo(-54, 112); c.closePath(); c.clip();
        c.strokeStyle = 'rgba(220,232,255,.18)'; c.lineWidth = 2;
        for (var v = -5; v <= 5; v++) { c.beginPath(); c.moveTo(v * 13, -12); c.lineTo(v * 11, 114); c.stroke(); }
        // 옆구리 음영 · 등 중앙 광
        c.fillStyle = 'rgba(8,12,44,.28)';
        c.beginPath(); c.moveTo(-64, 44); c.lineTo(-64, 112); c.lineTo(-40, 112); c.quadraticCurveTo(-48, 60, -40, 6); c.closePath(); c.fill();
        c.fillStyle = 'rgba(140,170,255,.16)';
        c.beginPath(); c.moveTo(-6, -8); c.lineTo(16, -4); c.quadraticCurveTo(30, 50, 26, 110); c.lineTo(2, 110); c.quadraticCurveTo(6, 50, -6, -8); c.closePath(); c.fill();
        // 겨드랑이 주름
        c.strokeStyle = 'rgba(8,12,44,.35)'; c.lineWidth = 2.2;
        c.beginPath(); c.moveTo(-44, 26); c.quadraticCurveTo(-36, 52, -42, 78); c.stroke();
        c.beginPath(); c.moveTo(44, 26); c.quadraticCurveTo(36, 52, 42, 78); c.stroke();
        c.restore();
        // 어깨 파이핑
        c.strokeStyle = '#ffd24d'; c.lineWidth = 3.4;
        c.beginPath(); c.moveTo(-58, 30); c.quadraticCurveTo(-46, 6, -20, 1); c.stroke();
        c.beginPath(); c.moveTo(58, 30); c.quadraticCurveTo(46, 6, 20, 1); c.stroke();
        // 칼라
        c.fillStyle = '#ffd24d';
        c.beginPath(); c.ellipse(0, -4, 20, 6.5, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#141b48';
        c.beginPath(); c.ellipse(0, -5, 12, 4, 0, 0, Math.PI * 2); c.fill();
        // 등번호 24
        c.fillStyle = '#ffd24d';
        c.font = '900 40px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.strokeStyle = 'rgba(8,12,44,.7)'; c.lineWidth = 5;
        c.strokeText('24', 0, 58); c.fillText('24', 0, 58);
        // 벨트
        c.fillStyle = '#10163a';
        c.fillRect(-54, 100, 108, 11);
        c.fillStyle = '#ffd24d';
        c.fillRect(-5, 102, 10, 7);
        c.fillStyle = '#dfe6ff';
        c.fillRect(-34, 100, 4, 11); c.fillRect(30, 100, 4, 11);
        c.restore();

        /* ── 목·머리(뒤통수)·모자 — 매끄러운 실루엣 ── */
        var hx = cx + rockDx * 1.1 + twist * 9, hy = AY - 42 + rockDy * 0.8 + bob;
        // 목덜미: 머리 밑에서 칼라로 자연스럽게 모이는 곡선 (블록·띠 없이 원통 명암)
        var nkG = c.createLinearGradient(hx - 19, 0, hx + 19, 0);
        nkG.addColorStop(0, '#f4cda2'); nkG.addColorStop(0.45, '#e8b88a'); nkG.addColorStop(1, '#b0703f');
        c.fillStyle = nkG;
        c.beginPath();
        c.moveTo(hx - 15.5, hy + 4);
        c.quadraticCurveTo(hx - 16.5, hy + 24, hx - 20.5, hy + 37);
        c.quadraticCurveTo(hx - 8, hy + 44, hx, hy + 44);
        c.quadraticCurveTo(hx + 8, hy + 44, hx + 20.5, hy + 37);
        c.quadraticCurveTo(hx + 16.5, hy + 24, hx + 15.5, hy + 4);
        c.closePath(); c.fill();
        // 목덜미 그늘 (머리·모자 아래)
        var nkSh = c.createLinearGradient(0, hy + 10, 0, hy + 42);
        nkSh.addColorStop(0, 'rgba(118,64,28,.5)'); nkSh.addColorStop(1, 'rgba(118,64,28,0)');
        c.fillStyle = nkSh;
        c.beginPath(); c.ellipse(hx, hy + 17, 17.5, 11, 0, 0, Math.PI * 2); c.fill();
        // 머리카락 (모자 아래 삐져나온 뒤통수 머리 — 얇은 반달 모양)
        c.fillStyle = '#241c14';
        c.beginPath(); c.ellipse(hx, hy + 14.6, 19.5, 5.0, 0, 0, Math.PI * 2); c.fill();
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
        // 뒷조절 스트랩 + 버클 (뒤통수 아래 — 머리카락 틈 위로)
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
        c.beginPath(); c.ellipse(colX, colY + 1, 19.5, 6.6, 0, 0.07 * Math.PI, 0.93 * Math.PI); c.stroke();
        c.strokeStyle = 'rgba(8,12,44,.3)'; c.lineWidth = 1.5;
        c.beginPath(); c.ellipse(colX, colY + 1, 19.5, 6.6, 0, 0.04 * Math.PI, 0.96 * Math.PI); c.stroke();

        /* ── 던지는 팔 (오른팔): 어깨 → 팔꿈치 → 손목 → 손 ── */
        var shX = cx + 58 + rockDx + twist * 16, shY = AY + 20 + rockDy + bob * 0.5;
        var ex = pose.elbX, ey = pose.elbY;
        var tdx = handX - ex, tdy = handY - ey, tlen = Math.sqrt(tdx * tdx + tdy * tdy) || 1;
        var tux = tdx / tlen, tuy = tdy / tlen;               // 팔꿈치 → 손 방향
        var wrX = handX - tux * 15.5, wrY = handY - tuy * 15.5; // 손목
        var tLen = Math.sqrt((ex - shX) * (ex - shX) + (ey - shY) * (ey - shY)) || 1;
        var td1 = { x: (ex - shX) / tLen, y: (ey - shY) / tLen };
        var tCuff = { x: shX + td1.x * tLen * 0.66, y: shY + td1.y * tLen * 0.66 };
        // 팔뚝 (소매 속에서 팔꿈치를 지나 손목까지 — 매끄러운 곡선 + 근육 명암)
        ptLimb(c, [{ x: tCuff.x + td1.x * 2, y: tCuff.y + td1.y * 2 }, { x: ex, y: ey }, { x: wrX + tux * 3, y: wrY + tuy * 3 }],
          [9.4, 8.0, 6.4], '#f6cfa4', '#e8b88a', '#a9683c', 'rgba(112,64,30,.55)', 1.5, 12);
        // 소매 (어깨 → 팔꿈치 앞 — 매끄럽게 좁아지는 소매)
        ptLimb(c, [{ x: shX - 3, y: shY }, { x: (shX + tCuff.x) / 2 + 1, y: (shY + tCuff.y) / 2 + 0.5 }, tCuff],
          [14.4, 13.0, 11.6], '#3f5fd0', '#22327e', '#10173f', 'rgba(8,12,44,.6)', 1.8, 10);
        // 소매 끝 금색 테두리
        var tcn = { x: -td1.y, y: td1.x };
        c.strokeStyle = '#ffd24d'; c.lineWidth = 3.8;
        c.beginPath();
        c.moveTo(tCuff.x + td1.x * 6.6 + tcn.x * 10.6, tCuff.y + td1.y * 6.6 + tcn.y * 10.6);
        c.lineTo(tCuff.x + td1.x * 6.6 - tcn.x * 10.6, tCuff.y + td1.y * 6.6 - tcn.y * 10.6);
        c.stroke();
        // 손바닥 (공 뒤·손목 쪽에서 받치는 손 — 매끄러운 둥근 형태)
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
          [6.9, 6.5], '#ffffff', '#e8edff', '#aeb8d8', 'rgba(40,50,100,.45)', 1.3, 4);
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
        var pts = pathPoints(m, aim, 0.02, 1, 26);
        if (pts.length < 2) return;
        // 1) 글로우
        c.save();
        c.globalAlpha = 0.34 * alpha;
        c.strokeStyle = m.color; c.lineWidth = 10; c.lineCap = 'round'; c.lineJoin = 'round';
        c.shadowColor = m.color; c.shadowBlur = 12;
        c.beginPath(); c.moveTo(pts[0].x, pts[0].y);
        for (var i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y);
        c.stroke();
        c.restore();
        // 2) 본선 (어두운 테두리 → 구종 색)
        strokePath(c, pts, 'rgba(8,14,44,.72)', 6.0, 0.85 * alpha);
        strokePath(c, pts, m.color, 3.5, 1.0 * alpha);
        // 3) 흐르는 점선 (손 → 홈 방향으로 흘러간다)
        c.save();
        c.globalAlpha = 0.95 * alpha;
        c.setLineDash([6, 9]); c.lineDashOffset = -((S.time * 90) % 15);
        c.strokeStyle = 'rgba(255,255,255,.96)'; c.lineWidth = 1.8; c.lineCap = 'round';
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
          var e = pts[pts.length - 1], q = pts[pts.length - 3];
          var ang = Math.atan2(e.y - q.y, e.x - q.x);
          c.save();
          c.globalAlpha = alpha;
          c.translate(e.x, e.y); c.rotate(ang);
          c.fillStyle = m.color;
          c.strokeStyle = 'rgba(8,14,44,.6)'; c.lineWidth = 1.6; c.lineJoin = 'round';
          c.beginPath(); c.moveTo(11, 0); c.lineTo(-5, -6.6); c.lineTo(-1.5, 0); c.lineTo(-5, 6.6); c.closePath();
          c.fill(); c.stroke();
          c.restore();
        }
      }
      /* 비행·와인드업·결과 중 궤적선 연출 */
      function drawPathFx(c) {
        var m = S.pitch;
        if (!m || !m.aim || !m.res) return;
        if (S.phase === 'windup') {
          drawPitchCurve(c, m, m.aim, 0.75, true, 0);
        } else if (S.phase === 'flight') {
          var u = clamp(S.t / m.T, 0, 1);
          drawPitchCurve(c, m, m.aim, 0.42, false, 0);
          // 실제 날아간 구간을 선명한 흰 궤적으로 덧그린다
          var tp = pathPoints(m, m.aim, 0.02, Math.max(0.02, u), 20);
          strokePath(c, tp, m.color, 3.4, 0.85);
          strokePath(c, tp, 'rgba(255,255,255,.8)', 1.4, 0.8);
        } else if (S.phase === 'result') {
          var a = (S.catchFlash > 0 ? 0.35 : 0.2);
          drawPitchCurve(c, m, m.aim, a, false, 0);
        }
      }

      /* ── 조준 UI (조준점·마구 궤적선·콤팩트 예상 도착점·파워 게이지) ── */
      function drawAim(c) {
        if ((S.phase !== 'aim' && S.phase !== 'gauge') || S.over) return;
        var m = (S.phase === 'gauge' && S.pitch) ? S.pitch : pitchModel(S.spin, S.power, S.wind);
        var fx = S.aim.x + m.bx, fy = S.aim.y + m.by;
        var dxOut = Math.max(0, ZONE.x0 - fx, fx - ZONE.x1);
        var dyOut = Math.max(0, ZONE.y0 - fy, fy - ZONE.y1);
        var outDist = Math.sqrt(dxOut * dxOut + dyOut * dyOut);
        var inZone = outDist <= 0.5;
        c.save();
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
        var tyy = fy - 14; if (tyy < ZONE.y0 - 13) tyy = fy + 15;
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
          c.fillText((drag && drag.pulling ? '놓으면 게이지 시작!  ' : '') + m.name + ' · 파워 ' + S.power + '% · ' + m.kmh + 'km/h', W / 2, gy0 + gh + 15);
          // 공 안내 칩 (조준 중에만 — 존 위쪽 잔디에 띄운다)
          if (!drag || !drag.pulling) {
            var hint = '🧤 공을 당겨 놓거나 톡 탭 → 제구 게이지!';
            c.font = '900 10.5px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
            var hw = c.measureText(hint).width + 20;
            c.fillStyle = 'rgba(8,14,44,.76)';
            rr(c, W / 2 - hw / 2, 104, hw, 20, 10); c.fill();
            c.strokeStyle = 'rgba(255,226,122,.55)'; c.lineWidth = 1.2; c.stroke();
            c.fillStyle = '#ffe27a'; c.fillText(hint, W / 2, 114.5);
          }
        }
        c.restore();
      }

      /* ── 제구·스피드 왕복 게이지 (바늘이 좌우로 왕복 — 중앙 기준선에 맞춰 누르면 완벽 제구) ── */
      function drawGauge(c) {
        if (S.over) return;
        var p = gaugePos();
        var gx0 = 282, gw = 396, gy0 = 392, gh = 24;
        var cx = gx0 + gw / 2;
        var xFor = function (q) { return cx + q * (gw / 2 - 10); };
        c.save();
        /* 패널 */
        c.fillStyle = 'rgba(8,14,44,.90)';
        rr(c, gx0 - 18, gy0 - 46, gw + 36, gh + 80, 16); c.fill();
        c.strokeStyle = 'rgba(255,226,122,.9)'; c.lineWidth = 2.2; c.stroke();
        /* 제목 · 현재 상태 */
        c.font = '900 15px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = '#ffe27a';
        c.fillText('⚡ 스피드 · 제구 게이지 — 중앙 기준선에 맞춰 Space / 클릭!', cx, gy0 - 31);
        var gradeNow = gaugeGrade(p);
        var status = gradeNow === 'perfect' ? '지금! 완벽 제구 구간!' : (gradeNow === 'good' ? '양호' : (gradeNow === 'shake' ? '흔들림 주의' : '실투 위험!'));
        c.font = '900 12.5px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
        c.fillStyle = gradeNow === 'perfect' ? '#9fffc4' : (gradeNow === 'good' ? '#ffe27a' : '#ff9a8a');
        c.fillText(status, cx, gy0 - 13);
        /* 트랙 */
        c.fillStyle = 'rgba(255,255,255,.14)';
        rr(c, gx0, gy0, gw, gh, gh / 2); c.fill();
        c.save();
        rr(c, gx0, gy0, gw, gh, gh / 2); c.clip();
        /* 실투 구간 (양 끝) */
        c.fillStyle = 'rgba(255,80,96,.55)';
        c.fillRect(gx0, gy0, xFor(-GAUGE.WILD) - gx0, gh);
        c.fillRect(xFor(GAUGE.WILD), gy0, gx0 + gw - xFor(GAUGE.WILD), gh);
        /* 굿 구간 */
        c.fillStyle = 'rgba(255,206,80,.45)';
        c.fillRect(xFor(-GAUGE.GOOD), gy0, xFor(GAUGE.GOOD) - xFor(-GAUGE.GOOD), gh);
        /* 완벽 구간 (스윗스팟) */
        var sg = c.createLinearGradient(0, gy0, 0, gy0 + gh);
        sg.addColorStop(0, 'rgba(170,255,205,.95)'); sg.addColorStop(1, 'rgba(60,235,150,.95)');
        c.fillStyle = sg;
        c.fillRect(xFor(-GAUGE.PERFECT), gy0, xFor(GAUGE.PERFECT) - xFor(-GAUGE.PERFECT), gh);
        /* 구분 눈금 */
        c.strokeStyle = 'rgba(8,14,44,.5)'; c.lineWidth = 1.5;
        for (var i = 1; i < 10; i++) {
          var tx = gx0 + gw * i / 10;
          c.beginPath(); c.moveTo(tx, gy0 + (i === 5 ? 0 : gh * 0.3)); c.lineTo(tx, gy0 + gh - (i === 5 ? 0 : gh * 0.3)); c.stroke();
        }
        c.restore();
        /* 중앙 기준선 (초록/노란 스윗스팟 선) */
        var pulse = 0.5 + 0.5 * Math.sin(S.time * 9);
        c.save();
        c.shadowColor = 'rgba(160,255,190,.95)'; c.shadowBlur = 8 + pulse * 6;
        c.strokeStyle = '#f2ffb8'; c.lineWidth = 3.6; c.lineCap = 'round';
        c.beginPath(); c.moveTo(cx, gy0 - 8); c.lineTo(cx, gy0 + gh + 8); c.stroke();
        c.restore();
        /* 라벨 */
        c.font = '900 10px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
        c.textAlign = 'left'; c.fillStyle = '#ff9aa6';
        c.fillText('실투', gx0 + 4, gy0 + gh + 14);
        c.textAlign = 'right';
        c.fillText('실투', gx0 + gw - 4, gy0 + gh + 14);
        c.textAlign = 'center'; c.fillStyle = '#9fffc4';
        c.fillText('완벽 제구', cx, gy0 + gh + 14);
        /* 바늘 */
        var nx = xFor(p);
        c.save();
        c.shadowColor = 'rgba(255,238,150,.95)'; c.shadowBlur = 10;
        c.fillStyle = '#fff7c9';
        rr(c, nx - 2.6, gy0 - 7, 5.2, gh + 14, 2.6); c.fill();
        c.restore();
        c.fillStyle = '#ffe27a';
        c.strokeStyle = 'rgba(8,14,44,.8)'; c.lineWidth = 1.4;
        c.beginPath(); c.moveTo(nx, gy0 - 4); c.lineTo(nx - 6, gy0 - 14); c.lineTo(nx + 6, gy0 - 14); c.closePath();
        c.fill(); c.stroke();
        c.restore();
      }

      /* ── 공 + 잔상 ── */
      function drawTrailAndBall(c) {
        var i, p;
        // 잔상
        for (i = 0; i < S.trail.length; i++) {
          p = S.trail[i];
          if (p.life <= 0) continue;
          c.globalAlpha = Math.max(0, p.life) * 0.5;
          c.fillStyle = p.color || '#fff6c2';
          c.beginPath(); c.arc(p.x, p.y, p.r * (0.35 + p.life * 0.6), 0, Math.PI * 2); c.fill();
        }
        c.globalAlpha = 1;
        var m = S.pitch;
        if (S.phase === 'aim' || S.phase === 'gauge') {
          var bobY = Math.sin(S.time * 1.7) * 1.4 * 1.2;   // 투수 손과 같은 호흡(보브) — 손가락이 공을 정확히 감싼다
          var bx = REL.x, by = REL.y + bobY;
          drawBaseball(c, bx, by, BALL_R0, S.phase === 'gauge' ? S.ball.q : S.padQ);
          drawPitcherGrip(c, bx, by, BALL_R0);
          if (S.phase === 'gauge') return;            // 게이지 중에는 공을 쥔 채로 바늘을 기다린다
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
          drawBaseball(c, bp.x, bp.y, r, S.ball.q);
          return;
        }
        if (S.phase === 'result' && S.ballAnim) {
          var ba = S.ballAnim;
          if (ba.life > 0) {
            if (ba.catchT >= 0) {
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
        if (S.shake > 0.2) c.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
        if (bgCanvas) c.drawImage(bgCanvas, 0, 0);
        drawUmpire(c);
        drawCatcher(c);
        drawHomeMarks(c);
        drawBatter(c);
        drawPitcher(c);
        drawZone(c);
        if (S.phase === 'aim') drawAim(c);
        else drawPathFx(c);
        if (S.phase === 'gauge') { drawAim(c); drawGauge(c); }
        drawTrailAndBall(c);
        drawCountBox(c);
        drawWindChip(c);
        drawPops(c);
        drawConfetti(c);
        c.restore();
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
        // 라벨 (어두운 테두리로 공 위에서도 읽히게)
        c.font = '900 9px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.lineWidth = 3; c.strokeStyle = 'rgba(8,14,44,.92)'; c.fillStyle = '#ffe27a';
        c.strokeText('체인지업', 75, 10); c.fillText('체인지업', 75, 10);
        c.fillStyle = '#7dffa8';
        c.strokeText('포크볼', 75, 140); c.fillText('포크볼', 75, 140);
        c.fillStyle = '#c8d4ff'; c.textAlign = 'left';
        c.strokeText('커브', 5, 78); c.fillText('커브', 5, 78);
        c.textAlign = 'right';
        c.strokeText('슬라이더', 145, 78); c.fillText('슬라이더', 145, 78);
        // 회전 방향 화살표 (고리)
        var sx = S.spin.x, sy = S.spin.y, mag = Math.sqrt(sx * sx + sy * sy);
        c.save();
        c.lineWidth = 3; c.lineCap = 'round';
        if (mag < 0.25) {
          // 직구: 강속구 표시
          c.fillStyle = '#ff9a5a'; c.font = '900 11px system-ui, sans-serif'; c.textAlign = 'center';
          c.fillText('⚡직구', 75, 55);
        } else if (Math.abs(sx) >= Math.abs(sy)) {
          // 좌우 회전 화살표 (윗쪽 고리)
          c.strokeStyle = sx > 0 ? '#7df3ff' : '#c08bff';
          c.beginPath(); c.arc(75, 78, 56, Math.PI * 1.12, Math.PI * 1.88); c.stroke();
          // 화살촉: sx>0 → 시계 방향(오른쪽으로 끝), sx<0 → 반시계
          var ah = sx > 0 ? Math.PI * 1.88 : Math.PI * 1.12;
          var hx = 75 + Math.cos(ah) * 56, hy = 78 + Math.sin(ah) * 56;
          var tx = -Math.sin(ah) * (sx > 0 ? 1 : -1), ty = Math.cos(ah) * (sx > 0 ? 1 : -1);
          c.fillStyle = sx > 0 ? '#7df3ff' : '#c08bff';
          c.beginPath();
          c.moveTo(hx + tx * 9, hy + ty * 9);
          c.lineTo(hx - tx * 3 + Math.cos(ah) * 7 * (sx > 0 ? 1 : -1), hy - ty * 3 + Math.sin(ah) * 7 * (sx > 0 ? 1 : -1));
          c.lineTo(hx - tx * 3 - Math.cos(ah) * 7 * (sx > 0 ? 1 : -1), hy - ty * 3 - Math.sin(ah) * 7 * (sx > 0 ? 1 : -1));
          c.closePath(); c.fill();
        } else {
          // 위아래 회전 화살표 (좌측 옆 고리)
          c.strokeStyle = sy > 0 ? '#7dffa8' : '#ffe27a';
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
        return head + extra + ' — ' + def.desc;
      }
      function breakText(m) {
        var parts = [];
        if (Math.abs(m.bx) >= 12) parts.push((m.bx > 0 ? '오른쪽 ' : '왼쪽 ') + Math.round(Math.abs(m.bx)) + 'px');
        if (m.by >= 25) parts.push('낙차 ' + Math.round(m.by) + 'px');
        else if (m.by <= -8) parts.push('뜨는 기세 ' + Math.round(-m.by) + 'px');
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
        pitchChipEl.innerHTML = '<span style="color:' + m.color + '">●</span> ' + m.name + ' · ' + m.kmh + 'km/h · ' + breakText(m) + extra;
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

      /* ── 상태 초기화 ── */
      function resetBallToHand() {
        S.ball.x = REL.x; S.ball.y = REL.y;
        S.ball.q = S.padQ.slice();
        S.ballAnim = null;
        S.trail = [];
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
        S.pendingAction = null; S.resultTimer = 0; S.lastResult = null;
        S.pops = []; S.confetti = []; S.shake = 0; S.catchFlash = 0;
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

      /* ── 제구·스피드 왕복 게이지 ─────────────────────────────── */
      function gaugePos() {
        var sweep = Math.max(0.62, GAUGE.SWEEP_T - 0.045 * ((S.stage || 1) - 1));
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
      /* 게이지 오차(p: -1..+1) → 구속·제구 보정 결과 (순수 함수) */
      function applyGauge(p, aim, m, rnd) {
        rnd = rnd || Math.random;
        var e = Math.abs(p);
        var grade = gaugeGrade(p);
        var out = {
          p: p, err: e, grade: grade, kmhMul: 1, speedMul: 1, dx: 0, dy: 0,
          wild: null, absFinal: null, msg: '', sub: ''
        };
        if (grade === 'perfect') {
          out.msg = '🎯 완벽 제구!'; out.sub = '100% 제구 · 풀스피드';
          return out;
        }
        if (grade === 'good') {
          var k1 = clamp((e - GAUGE.PERFECT) / (GAUGE.WILD - GAUGE.PERFECT), 0, 1);
          out.kmhMul = 1 - 0.07 * k1;
          out.speedMul = 1 + 0.06 * k1;
          out.dx = p * 9 * k1;
          out.dy = 3 * k1;
          out.msg = '제구 성공'; out.sub = '살짝 흔들렸지만 괜찮아요';
          return out;
        }
        if (grade === 'shake') {
          var k2 = clamp((e - GAUGE.PERFECT) / (GAUGE.WILD - GAUGE.PERFECT), 0, 1);
          out.kmhMul = 1 - 0.14 * k2;
          out.speedMul = 1 + 0.14 * k2;
          out.dx = p * GAUGE.MAX_DEV * k2;
          out.dy = 6 * k2;
          out.msg = '⚠️ 제구 흔들림!'; out.sub = '구속도 떨어졌어요';
          return out;
        }
        /* 실투: 오차가 아주 크다 */
        out.speedMul = 1 + 0.30;
        if (rnd() < 0.5) {
          out.wild = 'middle';
          out.kmhMul = 0.80 + 0.06 * rnd();
          out.absFinal = {
            x: ZCX + (rnd() - 0.5) * (ZONE.x1 - ZONE.x0) * 0.30,
            y: ZCY - 4 + (rnd() - 0.5) * (ZONE.y1 - ZONE.y0) * 0.26
          };
          out.msg = '⚠️ 실투! 가운데 몰림!'; out.sub = '한가운데로 몰렸어요 — 장타 위험!';
        } else {
          out.wild = 'outside';
          out.kmhMul = 0.78 + 0.06 * rnd();
          var side = Math.floor(rnd() * 3);
          var dist = 10 + rnd() * 16;
          var zw = ZONE.x1 - ZONE.x0, zh = ZONE.y1 - ZONE.y0;
          if (side === 0) out.absFinal = { x: ZONE.x0 - dist, y: ZONE.y0 + rnd() * zh };
          else if (side === 1) out.absFinal = { x: ZONE.x1 + dist, y: ZONE.y0 + rnd() * zh };
          else out.absFinal = { x: ZONE.x0 + rnd() * zw, y: ZONE.y1 + dist };
          out.msg = '⚠️ 제구 흔들림!'; out.sub = '공이 존 밖으로 크게 빠졌어요!';
        }
        return out;
      }

      /* ── 투구 시작: 조준 완료 → 게이지 등장(바늘 왕복 시작) ── */
      function shoot() {
        if (S.phase !== 'aim' || S.over) return;
        var m = pitchModel(S.spin, S.power, S.wind);
        m.aim = { x: S.aim.x, y: S.aim.y };
        m.baseKmh = m.kmh; m.baseT = m.T;
        S.pitch = m;
        S.gauge = { pAtLock: null, grade: null, wild: null };
        S.phase = 'gauge'; S.t = 0;
        S.swing = { active: false, done: false, t: 0, dur: 0.26 };
        S.trail = [];
        S.ballAnim = null;
        S.ball.q = S.padQ.slice();
        drag = null;
        hideBanner();
        shootBtn.innerHTML = '⏱ 지금! <span class="kbd">Space</span>';
        shootBtn.classList.add('gauge-on');
        updateHud();
        SND.play('ui');
        draw();
      }
      var startGauge = shoot;

      /* ── 게이지 멈춤: 바늘 위치로 제구·구속을 확정하고 와인드업 시작 ── */
      function lockGauge() {
        if (S.phase !== 'gauge' || S.over || !S.pitch) return;
        var p = gaugePos();
        var m = S.pitch;
        var g = applyGauge(p, S.aim, m, Math.random);
        var fx0 = S.aim.x + m.bx, fy0 = S.aim.y + m.by;
        var fx = fx0 + g.dx, fy = fy0 + g.dy;
        if (g.absFinal) { fx = g.absFinal.x; fy = g.absFinal.y; }
        /* 최종 도착점에 맞도록 aim을 보정(변화구의 휘어짐은 그대로 유지) */
        m.aim = {
          x: clamp(fx - m.bx, ZONE.x0 - 46, ZONE.x1 + 46),
          y: clamp(fy - m.by, ZONE.y0 - 26, ZONE.y1 + 44)
        };
        m.kmh = Math.max(96, Math.round(m.baseKmh * g.kmhMul));
        m.T = m.baseT * g.speedMul;
        m.wild = g.wild;
        m.gaugeErr = p;
        m.gaugeGrade = g.grade;
        m.res = judgePitch(m, m.aim, { balls: S.balls, strikes: S.strikes }, S.batter, Math.random);
        S.gauge.pAtLock = p;
        S.gauge.grade = g.grade;
        S.gauge.wild = g.wild;
        S.phase = 'windup'; S.t = 0;
        shootBtn.innerHTML = '⚾ 투구! <span class="kbd">Space</span>';
        shootBtn.classList.remove('gauge-on');
        /* 게이지 피드백 */
        if (g.grade === 'perfect') {
          showBanner('🎯 완벽 제구!', 'clear', 850);
          addPop(clamp(fx, 110, W - 110), Math.max(70, fy - 28), '🎯 완벽 제구!', '#7dffa8', 19);
          SND.play('correct');
        } else if (g.grade === 'good') {
          addPop(clamp(fx, 110, W - 110), Math.max(70, fy - 28), '제구 성공', '#cde7ff', 15);
        } else if (g.grade === 'shake') {
          showBanner('⚠️ 제구 흔들림!', 'boss', 900);
          addPop(clamp(fx, 110, W - 110), Math.max(70, fy - 28), '⚠️ 흔들림!', '#ffb15a', 17);
          SND.play('bounce');
        } else if (g.wild === 'middle') {
          showBanner('⚠️ 실투! 가운데 몰림!', 'boss', 1100);
          addPop(ZCX, ZONE.y0 - 20, '⚠️ 실투! 가운데 몰림!', '#ff6b7a', 18);
          SND.play('wrong');
        } else {
          showBanner('⚠️ 제구 흔들림! 존 밖으로!', 'boss', 1100);
          addPop(clamp(fx, 120, W - 120), Math.max(60, Math.min(fy, 300)), '⚠️ 실투! 존 밖!', '#ff8a5a', 17);
          SND.play('wrong');
        }
        updateHud();
        SND.play('whoosh');
        draw();
      }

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
          addPop(W / 2, 352, '이닝 클리어 보너스 +' + cb, '#9fe8ff', 22);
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
          finishBatter();
        } else if (out === 'homerun') {
          S.pitchCount += 1;
          S.runs += 2;
          showBanner('홈런!! 2실점', 'boss', 1350);
          addPop(px, py, '홈런!!', '#ff5c7a', 28);
          spawnConfetti(fx, fy, 44);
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
        var dirx = 0, diry = 0, life = 0.28, catchT = -1;
        var mp = catcherMittPos(fx, fy);
        var mx = mp.x, my = mp.y;
        if (out === 'hit') { dirx = 250 + Math.random() * 90; diry = -430 - Math.random() * 60; life = 1.0; catchT = -2; }
        else if (out === 'homerun') { dirx = 300 + Math.random() * 80; diry = -560 - Math.random() * 60; life = 1.5; catchT = -2; }
        else if (out === 'foul') { dirx = -190 - Math.random() * 70; diry = -270 - Math.random() * 60; life = 0.9; catchT = -2; }
        else if (out === 'out') { dirx = 42 + Math.random() * 40; diry = -130 - Math.random() * 40; life = 0.9; catchT = -2; }
        S.ballAnim = { kind: out, x: fx, y: fy, vx: dirx, vy: diry, life: life, catchT: catchT, mx: mx, my: my, flash: 0 };
        if (out === 'hit' || out === 'homerun') S.ballAnim.flash = 1;
        SND.play('snap');
        applyOutcome(res);
        if (S.pitch.res.swing) SND.play(out === 'swingmiss' ? 'slash' : 'hit');
      }

      function advanceResultStep(dt, sdt) {
        var ba = S.ballAnim;
        if (ba) {
          if (ba.catchT >= 0) {
            ba.catchT += dt;
            if (ba.catchT >= 0.26) { ba.life = 0; ba.catchT = -1; }
          } else if (ba.catchT === -2) {
            ba.x += ba.vx * sdt; ba.y += ba.vy * sdt;
            ba.vy += 620 * sdt;
            ba.life -= sdt;
            if (ba.life > 0) {
              S.trail.push({ x: ba.x, y: ba.y, r: BALL_R1, life: 0.9, color: ba.kind === 'foul' || ba.kind === 'out' ? '#ffd7de' : (ba.kind === 'homerun' ? '#ff8a5a' : '#ffe27a') });
              if (S.trail.length > 40) S.trail.shift();
            }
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
            S.phase = 'aim'; S.t = 0; S.pitch = null; S.gauge = null; S.ballAnim = null; S.trail = [];
            S.swing.active = false; S.swing.done = false; S.swing.t = 0;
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
          S.trail[i].life -= dt * 1.4;
          if (S.trail[i].life <= 0) S.trail.splice(i, 1);
        }
        if (S.catchFlash > 0) S.catchFlash = Math.max(0, S.catchFlash - dt * 2.4);
        if (S.umpCall > 0) S.umpCall = Math.max(0, S.umpCall - dt * 1.15);
        if (padFlash > 0) padFlash = Math.max(0, padFlash - dt * 3);
        if (S.shake > 0.2) S.shake *= Math.pow(0.002, dt); else S.shake = 0;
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
        if (S.swing.active) S.swing.t += dt;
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
          // 타자 스윙 타이밍 (도착 직전)
          if (m.res.swing && !S.swing.done && S.t >= Math.max(0, m.T - 0.19)) {
            S.swing.done = true; S.swing.active = true; S.swing.t = 0;
            SND.play('slash');
          }
          // 공 회전(실밥) — 구종 회전 방향대로
          var rt = spinRates(S.spin, m.type);
          rotateBall(S.ball.q, rt.wx, 0, rt.wz, dt);
          var u = clamp(S.t / m.T, 0, 1);
          var bp = ballPosAt(m, m.aim, u);
          S.ball.x = bp.x; S.ball.y = bp.y;
          S.trail.push({ x: bp.x, y: bp.y, r: ballRAt(u), life: 1, color: m.color });
          if (S.trail.length > 34) S.trail.shift();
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
        if (p.y <= 400) {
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
