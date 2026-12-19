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
  var ZONE = { x0: 430, x1: 530, y0: 138, y1: 268 };   // 스트라이크 존(포수 쪽 평면) — 100×130 콤팩트
  var ZCX = 480, ZCY = 203;
  var REL = { x: 480, y: 486 };                         // 투수 손 릴리스 지점 (시선 시작점 — 화면 아래 중앙)
  var WINDUP_T = 0.34;                                  // 와인드업 시간(초)
  var MAX_PULL = 170;                                   // 슬링샷 최대 당김(px)
  var MAX_PULL_CSS = 105;                               // 모바일·PC 공통 손가락/마우스 당김 기준(css px)
  var DT = 1 / 120;                                     // 물리 고정 스텝
  var BEST_KEY = 'best_pitching';
  var CORNER = 16;                                      // 코너 존 두께(px)
  var MAX_OUTS = 3, MAX_RUNS = 3;
  var AIM_LIM = { x0: ZONE.x0 - 26, x1: ZONE.x1 + 26, y0: ZONE.y0 - 14, y1: ZONE.y1 + 24 };
  var BALL_R0 = 14, BALL_R1 = 4.6;
  var TEAM_COLORS = ['#2f5fd0', '#d7263d', '#169155', '#7a3fd0', '#c2570c', '#0e7490'];

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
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
    var bx = sx * 64 + wl * 6.4;
    var vert = 0;
    if (sy > 0) vert += sy * 87; else vert += (-sy) * 29;
    if (sx > 0) vert += sx * 24.5; else if (sx < 0) vert += (-sx) * 42.5;
    var by = -12 + vert;                      // 기본 포심 직구: 살짝 뜨는 −12px
    bx = clamp(bx, -86, 86);
    by = clamp(by, -28, 98);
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
  /* 포수 미트가 따라가는 위치 (원근에 맞춰 축소된 범위) */
  function catcherMittPos(fx, fy) {
    return {
      x: clamp(480 + (fx - 480) * 0.62, ZONE.x0 + 8, ZONE.x1 - 8),
      y: clamp(282 + (fy - 282) * 0.62, ZONE.y0 + 36, ZONE.y1 + 8)
    };
  }
  /* 와인드업 중 투수 손(공) 위치 — 손이 뒤로 돌았다가 앞으로 나온다 */
  function windupHand(t) {
    var w = clamp(t / WINDUP_T, 0, 1);
    var cx = 604, cy = 362;
    var a = (1 - w) * (1 - w), b = 2 * (1 - w) * w, c = w * w;
    return { x: a * REL.x + b * cx + c * REL.x, y: a * REL.y + b * cy + c * REL.y, w: w };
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
    var centerFrac = clamp((edge - CORNER) / 36, 0, 1);
    // 타자가 속는 정도(타이밍·구질 읽기)
    var D = 0;
    D += ({ fastball: 0, slider: 0.20, curve: 0.32, fork: 0.36, changeup: 0.42 })[m.type] || 0;
    D += Math.min(0.22, (Math.abs(m.bx) + Math.max(0, m.by)) / 270);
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
      distNorm = Math.min(1.6, outDist / 33);
      pSwing = (1 - batter.eye) * (count.strikes === 2 ? 0.62 : 0.20) * Math.exp(-1.6 * distNorm);
      if (count.strikes === 0) pSwing += batter.firstSwing * 0.3 * Math.exp(-1.4 * distNorm);
      pSwing = clamp(pSwing, 0, 0.55);
    }
    var base = {
      final: { x: fx, y: fy }, inZone: inZone, outDist: outDist, edge: edge, corner: corner,
      centerFrac: centerFrac, deception: D, pSwing: pSwing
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
      distNorm = Math.min(1.5, outDist / 33);
      pContact = clamp(0.42 - 0.24 * D - 0.16 * distNorm - 0.10 * batter.contact, 0.04, 0.42);
    }
    base.pContact = pContact;
    if (rng() >= pContact) { base.outcome = 'swingmiss'; base.contact = false; return base; }
    base.contact = true;
    var solid;
    if (inZone) {
      solid = 0.02 + 0.30 * centerFrac * (0.6 + batter.power) + 0.20 * batter.power - 0.55 * D +
        (m.type === 'fastball' ? 0.10 : 0) + (m.kmh >= 140 ? 0.05 : 0);
    } else {
      solid = 0.10 * batter.power - 0.20 * D;
    }
    solid = clamp(solid, 0, 0.85);
    base.solid = solid;
    if (rng() < solid) {
      var hrP = clamp(0.10 + 0.45 * batter.power + 0.15 * centerFrac - 0.25 * D +
        (m.kmh >= 140 ? 0.05 : 0) - (inZone ? 0 : 0.25), 0.02, 0.85);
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
    desc: '당점 패드로 포심·슬라이더·커브·포크볼·체인지업을 고르고, 스트라이크 존을 클릭해 코스를 조준한 뒤 공을 뒤로 당겼다 놓아 투구! 코너 변화구로 헛스윙·루킹 삼진을 잡으세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return v === null || v === undefined ? '-' : Arcade.fmtNumber(v) + '점'; },
    controls: '스트라이크 존 클릭·드래그로 코스 조준 · 공을 뒤로 당겼다 놓아 투구 · ←→↑↓ 조준 · W/S 파워 · Space 투구 · 당점 패드로 구종',

    mount: function (root) {
      injectStyle();
      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🥎 동구 마구 스트라이크</h1>' +
              '<p class="sub">당점 패드로 구종을 고르고 스트라이크 존을 조준해, 뒤로 당겼다 놓아 삼진을 잡으세요!</p>' +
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
            '<p class="pt-hint"><b>스트라이크 존을 클릭·드래그</b>해 코스를 조준하고, 화면 아래 <b>공을 뒤로 당겼다 놓으면 투구!</b> 오른쪽 <b>당점 패드</b>로 <b>포심·슬라이더·커브·포크볼·체인지업</b>을 고르세요. 가운데 직구는 맞아 나가니, <b>코너를 찌르는 변화구와 완급 조절</b>로 헛스윙·루킹 삼진을 잡으세요!</p>' +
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
        lastResult: null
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
        // 잔디 줄무늬 (원근) — 소실점 (480, 98)으로 모인다
        var vx = 480, vy = 98;
        for (i = 0; i < 10; i++) {
          if (i % 2) continue;
          var t0 = i / 10, t1 = (i + 1) / 10;
          var xa0 = vx + (t0 - 0.5) * 2 * (W * 1.35), xb0 = vx + (t1 - 0.5) * 2 * (W * 1.35);
          c.fillStyle = 'rgba(255,255,255,.055)';
          c.beginPath();
          c.moveTo(vx + (xa0 - vx) * 0.08, vy); c.lineTo(vx + (xb0 - vx) * 0.08, vy);
          c.lineTo(xb0, H); c.lineTo(xa0, H); c.closePath(); c.fill();
        }
        // 홈플레이트 주변 흙 원 (더 먼 곳 — 작고 납작하게)
        var dg = c.createRadialGradient(480, 332, 8, 480, 344, 170);
        dg.addColorStop(0, '#cf9257'); dg.addColorStop(0.7, '#bd7c44'); dg.addColorStop(1, '#a2683a');
        c.fillStyle = dg;
        c.beginPath(); c.ellipse(480, 338, 164, 80, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(90,50,18,.45)'; c.lineWidth = 2.2;
        c.beginPath(); c.ellipse(480, 338, 164, 80, 0, 0, Math.PI * 2); c.stroke();
        // 파울 라인 (홈 → 카메라 쪽 좌우로 거대하게 벌어지는 사선 — 먼 거리감)
        c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 4; c.lineCap = 'round';
        c.beginPath(); c.moveTo(462, 362); c.lineTo(66, 600); c.stroke();
        c.beginPath(); c.moveTo(498, 362); c.lineTo(894, 600); c.stroke();
        // 마운드 흙 (바로 아래 카메라 발밑 — 화면 아래쪽 가장자리만)
        var mg = c.createRadialGradient(480, 590, 40, 480, 600, 300);
        mg.addColorStop(0, '#d39a60'); mg.addColorStop(0.75, '#bd7e46'); mg.addColorStop(1, '#9c6234');
        c.fillStyle = mg;
        c.beginPath(); c.ellipse(480, 616, 300, 104, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(90,50,18,.4)'; c.lineWidth = 3;
        c.beginPath(); c.ellipse(480, 616, 300, 104, 0, 0, Math.PI * 2); c.stroke();
        // 마운드 흙 결
        c.strokeStyle = 'rgba(120,70,30,.18)'; c.lineWidth = 2;
        for (i = 0; i < 4; i++) {
          c.beginPath(); c.ellipse(480, 622, 110 + i * 42, 34 + i * 14, 0, Math.PI * 1.08, Math.PI * 1.92); c.stroke();
        }
        bgCanvas = cv;
      }

      /* ── 배경 위 지면 마크: 타자 박스·홈 플레이트 (먼 곳, 작게) ── */
      function drawHomeMarks(c) {
        c.save();
        c.strokeStyle = 'rgba(255,255,255,.62)'; c.lineWidth = 2.2;
        // 우타자 박스 / 좌타자 박스 (원근 사다리꼴)
        c.beginPath(); c.moveTo(541, 336); c.lineTo(584, 333); c.lineTo(588, 383); c.lineTo(538, 387); c.closePath(); c.stroke();
        c.beginPath(); c.moveTo(419, 336); c.lineTo(376, 333); c.lineTo(372, 383); c.lineTo(422, 387); c.closePath(); c.stroke();
        // 홈 플레이트 (오각형)
        c.fillStyle = '#ffffff'; c.strokeStyle = '#1c2258'; c.lineWidth = 1.9;
        c.beginPath();
        c.moveTo(466, 350); c.lineTo(494, 350); c.lineTo(494, 358); c.lineTo(480, 366); c.lineTo(466, 358);
        c.closePath(); c.fill(); c.stroke();
        c.restore();
      }

      /* ── 심판 (포수 뒤 — 마스크·제스처) ── */
      function drawUmpire(c) {
        var bob = Math.sin(S.time * 1.8) * 0.6;
        var call = S.umpCall || 0;
        c.save();
        // 몸통 (남색 셔츠 + 가슴 보호대)
        c.fillStyle = '#1b2350';
        rr(c, 426, 287 + bob, 36, 52, 10); c.fill();
        c.strokeStyle = '#0b1030'; c.lineWidth = 1.7; c.stroke();
        c.fillStyle = '#2a3676';
        rr(c, 431, 294 + bob, 26, 30, 6); c.fill();
        // 칼라
        c.fillStyle = '#e8edff';
        c.beginPath(); c.moveTo(439, 287 + bob); c.lineTo(449, 287 + bob); c.lineTo(444, 298 + bob); c.closePath(); c.fill();
        // 볼 주머니 (허리)
        c.fillStyle = '#10163a';
        rr(c, 429, 326 + bob, 10, 9, 3); c.fill();
        // 팔 (스트라이크 콜 제스처: 포수 왼쪽으로 오른팔을 높이 뻗는다 — 포수 몸에 가리지 않게 왼쪽 바깥으로)
        c.strokeStyle = '#1b2350'; c.lineWidth = 7.6; c.lineCap = 'round';
        var ax = 429, ay = 300 + bob;
        var gx = ax - 4 - call * 22, gy = ay + 25 - call * 36;
        c.beginPath(); c.moveTo(ax, ay); c.lineTo(ax - 5 - call * 8, ay + 12 - call * 10); c.lineTo(gx, gy); c.stroke();
        // 소매 파이핑
        c.strokeStyle = '#8fa8ff'; c.lineWidth = 1.6;
        c.beginPath(); c.moveTo(ax - 4 - call * 6, ay + 9 - call * 8); c.lineTo(ax - 6 - call * 8, ay + 8 - call * 9); c.stroke();
        // 손(주먹)
        c.fillStyle = '#e8b88a';
        c.beginPath(); c.arc(gx, gy, 4.4, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#0b1030'; c.lineWidth = 1.3; c.stroke();
        // 머리 + 모자 + 마스크
        c.fillStyle = '#e8b88a';
        c.beginPath(); c.arc(445, 273 + bob, 11.5, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#0b1030'; c.lineWidth = 1.7; c.stroke();
        c.fillStyle = '#12203a';
        c.beginPath(); c.arc(445, 269 + bob, 12.4, Math.PI, Math.PI * 2); c.fill();
        c.beginPath(); c.ellipse(445, 268 + bob, 14.2, 3.2, 0, 0, Math.PI * 2); c.fill();
        // 마스크 철망
        c.strokeStyle = 'rgba(220,230,255,.85)'; c.lineWidth = 1.3;
        c.beginPath();
        c.moveTo(436, 274 + bob); c.lineTo(454, 274 + bob);
        c.moveTo(437, 279 + bob); c.lineTo(453, 279 + bob);
        c.moveTo(440, 268 + bob); c.lineTo(440, 283 + bob);
        c.moveTo(445, 268 + bob); c.lineTo(445, 283 + bob);
        c.moveTo(450, 268 + bob); c.lineTo(450, 283 + bob);
        c.stroke();
        // 마스크 테두리
        c.strokeStyle = '#c9d4ff'; c.lineWidth = 1.7;
        rr(c, 434, 267 + bob, 22, 17, 5.5); c.stroke();
        c.restore();
      }

      /* ── 포수 (미트가 예상 도착점을 따라간다) ── */
      function drawCatcher(c) {
        var bob = Math.sin(S.time * 2.2) * 0.7;
        var fx, fy;
        if (S.pitch && S.phase !== 'aim') { fx = S.pitch.res.final.x; fy = S.pitch.res.final.y; }
        else {
          var pm = pitchModel(S.spin, S.power, S.wind);
          fx = S.aim.x + pm.bx; fy = S.aim.y + pm.by;
        }
        var mp = catcherMittPos(fx, fy);
        var mx = mp.x, my = mp.y;
        c.save();
        c.lineWidth = 1.8; c.strokeStyle = '#0c1240';
        // 무릎·정강이 보호대
        c.fillStyle = '#1f3fa8';
        rr(c, 440, 325, 23, 40, 7); c.fill(); c.stroke();
        rr(c, 497, 325, 23, 40, 7); c.fill(); c.stroke();
        c.fillStyle = '#d7263d';
        rr(c, 438, 328, 26, 15, 5); c.fill(); c.stroke();
        rr(c, 496, 328, 26, 15, 5); c.fill(); c.stroke();
        // 몸통 보호대
        c.fillStyle = '#eef1f8';
        rr(c, 455, 284 + bob, 50, 44, 9); c.fill(); c.stroke();
        c.fillStyle = '#d7263d';
        rr(c, 461, 290 + bob, 38, 31, 6); c.fill();
        c.strokeStyle = 'rgba(255,255,255,.82)'; c.lineWidth = 1.4;
        c.beginPath(); c.moveTo(480, 291 + bob); c.lineTo(480, 320 + bob); c.stroke();
        c.beginPath(); c.moveTo(464, 302 + bob); c.lineTo(496, 302 + bob); c.stroke();
        c.strokeStyle = '#0c1240'; c.lineWidth = 1.8;
        // 머리 + 헬멧 + 마스크
        c.fillStyle = '#f0c8a0';
        c.beginPath(); c.arc(480, 267 + bob, 11.5, 0, Math.PI * 2); c.fill(); c.stroke();
        c.fillStyle = '#1f3fa8';
        c.beginPath(); c.arc(480, 263 + bob, 12.8, Math.PI, Math.PI * 2); c.fill();
        c.beginPath(); c.ellipse(480, 262 + bob, 14.6, 3, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#12203a';
        c.beginPath(); c.arc(475.5, 269 + bob, 1.6, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.arc(484.5, 269 + bob, 1.6, 0, Math.PI * 2); c.fill();
        // 마스크 철망
        c.strokeStyle = '#12203a'; c.lineWidth = 1.3;
        c.beginPath();
        c.moveTo(470, 273 + bob); c.lineTo(490, 273 + bob);
        c.moveTo(471, 277 + bob); c.lineTo(489, 277 + bob);
        c.moveTo(480, 263 + bob); c.lineTo(480, 280 + bob);
        c.moveTo(475, 265 + bob); c.lineTo(475, 280 + bob);
        c.moveTo(485, 265 + bob); c.lineTo(485, 280 + bob);
        c.stroke();
        c.strokeStyle = '#c9d4ff'; c.lineWidth = 1.5;
        rr(c, 468, 262 + bob, 24, 17, 5.5); c.stroke();
        // 포수 미트 팔
        c.strokeStyle = '#1f3fa8'; c.lineWidth = 7; c.lineCap = 'round';
        c.beginPath(); c.moveTo(516, 309 + bob); c.lineTo(mx + 5, my + 3); c.stroke();
        // 미트 (예상 도착점 추적)
        c.fillStyle = '#9a632f'; c.strokeStyle = '#5c3a18'; c.lineWidth = 1.9;
        c.beginPath(); c.ellipse(mx, my, 12, 10.6, 0, 0, Math.PI * 2); c.fill(); c.stroke();
        c.fillStyle = '#5c3a18';
        c.beginPath(); c.ellipse(mx, my, 6.7, 5.6, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(255,220,170,.75)'; c.lineWidth = 1.3;
        c.beginPath(); c.arc(mx, my - 1.3, 9, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
        // 캐치 플래시
        if (S.catchFlash > 0) {
          c.strokeStyle = 'rgba(255,226,122,' + S.catchFlash.toFixed(2) + ')'; c.lineWidth = 2.8;
          c.beginPath(); c.arc(mx, my, 11.5 + (1 - S.catchFlash) * 14, 0, Math.PI * 2); c.stroke();
        }
        c.restore();
      }

      /* ── 타자 (우타 · 헬멧·유니폼·스탠스·스윙) ── */
      function drawBatter(c) {
        var b = S.batter || { num: 1 };
        var jersey = TEAM_COLORS[(S.stage - 1) % TEAM_COLORS.length];
        var bx = 586;
        var idle = Math.sin(S.time * 2.2) * 0.8;
        var ang = -1.05, p = 0;
        if (S.swing && S.swing.active) {
          p = clamp(S.swing.t / S.swing.dur, 0, 1);
          var e = 1 - Math.pow(1 - p, 3);
          ang = -1.05 + (-3.55 + 1.05) * e;
        }
        c.save();
        // 그림자
        c.fillStyle = 'rgba(0,0,0,.24)';
        c.beginPath(); c.ellipse(bx, 377, 28, 5.8, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#1c2258'; c.lineWidth = 1.7;
        // 발 (클리트)
        c.fillStyle = '#1c2258';
        rr(c, bx - 19.5, 367.5, 18, 9.7, 4.4); c.fill();
        rr(c, bx + 1.5, 367.5, 18, 9.7, 4.4); c.fill();
        c.fillStyle = '#eef1ff';
        c.fillRect(bx - 17, 369, 12.5, 1.6); c.fillRect(bx + 4, 369, 12.5, 1.6);
        // 다리 (흰 바지 + 핀스트라이프)
        c.fillStyle = '#eef1f8';
        rr(c, bx - 17, 334, 14, 37, 5.3); c.fill(); c.stroke();
        rr(c, bx + 3.5, 334, 14, 37, 5.3); c.fill(); c.stroke();
        c.strokeStyle = 'rgba(216,45,64,.55)'; c.lineWidth = 1;
        c.beginPath(); c.moveTo(bx - 12.5, 336); c.lineTo(bx - 12.5, 369); c.stroke();
        c.beginPath(); c.moveTo(bx + 8, 336); c.lineTo(bx + 8, 369); c.stroke();
        c.strokeStyle = '#1c2258'; c.lineWidth = 1.7;
        // 몸통 (팀 유니폼 + 윗단추·등번호)
        c.fillStyle = jersey;
        rr(c, bx - 16, 275 + idle * 0.35, 33.5, 63, 9); c.fill(); c.stroke();
        c.fillStyle = '#1c2258'; rr(c, bx - 16, 329, 33.5, 7, 3.5); c.fill();
        c.fillStyle = 'rgba(255,255,255,.85)';
        rr(c, bx - 11.5, 279 + idle * 0.35, 3, 49, 1.6); c.fill();
        c.fillStyle = '#ffffff'; c.font = '900 12.5px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(String(b.num % 100), bx + 3.5, 303 + idle * 0.35);
        // 머리 + 헬멧 (귀덮개 · 챙이 왼쪽 = 플레이트 방향)
        c.fillStyle = '#f4c9a0';
        c.beginPath(); c.arc(bx - 7, 262.5 + idle * 0.45, 9.7, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#1c2258'; c.lineWidth = 1.7; c.stroke();
        var hg = c.createLinearGradient(bx - 18, 248, bx + 4, 266);
        hg.addColorStop(0, '#3a63e0'); hg.addColorStop(1, '#17318c');
        c.fillStyle = hg;
        c.beginPath(); c.arc(bx - 5.5, 257.5 + idle * 0.45, 11.4, Math.PI * 0.94, Math.PI * 2.06); c.fill();
        c.beginPath(); c.ellipse(bx - 14.5, 263 + idle * 0.45, 4, 6.4, 0.1, 0, Math.PI * 2); c.fill();   // 귀덮개
        c.fillStyle = '#16296f';
        c.beginPath(); c.ellipse(bx - 20, 257.5 + idle * 0.45, 8.4, 3, -0.1, 0, Math.PI * 2); c.fill();   // 챙
        c.fillStyle = 'rgba(255,255,255,.38)';
        c.beginPath(); c.ellipse(bx - 9, 251 + idle * 0.45, 4, 1.6, -0.4, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#12203a';
        c.beginPath(); c.arc(bx - 13.5, 263.5 + idle * 0.45, 1.4, 0, Math.PI * 2); c.fill();
        // 스윙 아크 잔상
        if (S.swing && S.swing.active && p < 1) {
          c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3.5; c.lineCap = 'round';
          c.beginPath();
          c.arc(bx - 2, 297, 58, ang - 0.5, ang + 0.08);
          c.stroke();
          c.strokeStyle = 'rgba(255,240,170,.32)'; c.lineWidth = 8.8;
          c.beginPath();
          c.arc(bx - 2, 297, 54.5, ang - 0.7, ang);
          c.stroke();
        }
        // 팔 + 배트
        var px = bx - 3.5, py = 297 + idle * 0.35;
        var hl = 61.6;
        var tx = px + Math.cos(ang) * hl, ty = py + Math.sin(ang) * hl;
        c.strokeStyle = jersey; c.lineWidth = 7.5; c.lineCap = 'round';
        c.beginPath(); c.moveTo(bx - 2, 283); c.lineTo(px + 2, py); c.stroke();
        c.strokeStyle = '#f4c9a0'; c.lineWidth = 4.8;
        c.beginPath(); c.moveTo(px + 2, py); c.lineTo(px - 3.5, py + 4.4); c.stroke();
        // 배트 손잡이
        c.strokeStyle = '#22284e'; c.lineWidth = 3.9; c.lineCap = 'round';
        c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(ang) * hl * 0.34, py + Math.sin(ang) * hl * 0.34); c.stroke();
        // 배럴 (나무)
        var batG = c.createLinearGradient(px, py, tx, ty);
        batG.addColorStop(0, '#d9a35a'); batG.addColorStop(0.6, '#eec27a'); batG.addColorStop(1, '#c98a44');
        c.strokeStyle = batG; c.lineWidth = 6.7;
        c.beginPath();
        c.moveTo(px + Math.cos(ang) * hl * 0.6, py + Math.sin(ang) * hl * 0.6);
        c.lineTo(tx, ty); c.stroke();
        // 타격 장갑
        c.fillStyle = '#ffffff'; c.strokeStyle = '#1c2258'; c.lineWidth = 1.3;
        c.beginPath(); c.arc(px, py, 4.8, 0, Math.PI * 2); c.fill(); c.stroke();
        c.restore();
      }

      /* ── 투수(시선이 손 위치에서 시작하는 어깨너머 프레이밍): 와인드업·투구 폼·팔로우 스루 ──
         몸은 화면 오른쪽 아래로 물러나고, 던지는 팔이 화면 아래 중앙의 릴리스 손(REL)으로 뻗는다 */
      function drawPitcher(c) {
        var cx = 480 + 66;
        var phase = S.phase;
        var w = 0, follow = 0;
        if (phase === 'windup') w = clamp(S.t / WINDUP_T, 0, 1);
        else if (phase === 'flight') follow = 0.55;
        else if (phase === 'result') follow = 1;
        var bob = Math.sin(S.time * 1.7) * 1.4;
        var rockDx = 0, rockDy = 0, tilt = 0;
        if (phase === 'windup') {
          rockDx = Math.sin(w * Math.PI) * 10;
          rockDy = Math.sin(w * Math.PI) * 4;
          tilt = Math.sin(w * Math.PI) * 0.05;
        } else if (follow) {
          rockDx = 8;
          rockDy = 10 + bob * 0.3;
          tilt = 0.035;
        }
        c.save();
        // 마운드 위 그림자
        c.fillStyle = 'rgba(0,0,0,.24)';
        c.beginPath(); c.ellipse(cx + 4, 592, 128, 24, 0, 0, Math.PI * 2); c.fill();
        /* ── 글러브 팔 (왼쪽 어깨 → 화면 왼쪽 아래 글러브) ── */
        var gLift = phase === 'windup' ? Math.sin(w * Math.PI) * -34 : (follow ? 12 : 0);
        var gSh = { x: 480 + 66 - 58 + rockDx, y: 508 + rockDy + bob * 0.4 };
        var gEl = { x: 398 + rockDx * 0.5, y: 530 + gLift * 0.4 + bob * 0.3 };
        var glX = 336 + rockDx * 0.2, glY = 518 + gLift + bob * 0.4;
        c.strokeStyle = '#1c2a6e'; c.lineWidth = 23; c.lineCap = 'round';
        c.beginPath(); c.moveTo(gSh.x, gSh.y); c.lineTo(gEl.x, gEl.y); c.stroke();
        c.strokeStyle = '#e8b88a'; c.lineWidth = 13;
        c.beginPath(); c.moveTo(gEl.x, gEl.y); c.lineTo(glX, glY - 8); c.stroke();
        // 글러브
        var glG = c.createRadialGradient(glX - 6, glY - 8, 3, glX, glY, 32);
        glG.addColorStop(0, '#c17a3c'); glG.addColorStop(1, '#6d3d16');
        c.fillStyle = glG;
        c.beginPath(); c.ellipse(glX - 2, glY, 23, 27, -0.15, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#3f2208'; c.lineWidth = 2.6; c.stroke();
        c.strokeStyle = 'rgba(255,222,168,.75)'; c.lineWidth = 2;
        c.beginPath(); c.arc(glX - 2, glY + 2, 14, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
        c.beginPath(); c.moveTo(glX - 8, glY - 20); c.lineTo(glX + 6, glY - 24); c.lineTo(glX + 14, glY - 12); c.stroke();
        c.fillStyle = '#4a280c';
        c.beginPath(); c.ellipse(glX - 2, glY + 4, 11, 12, 0, 0, Math.PI * 2); c.fill();
        /* ── 몸통 (등 뒤: 어깨·등번호·벨트·바지) — 화면 오른쪽 아래로 ── */
        c.save();
        c.translate(cx + rockDx, 482 + rockDy + bob * 0.5);
        c.rotate(tilt);
        // 바지 (허리 아래)
        c.fillStyle = '#dfe6ff';
        rr(c, -52, 106, 104, 70, 16); c.fill();
        c.strokeStyle = 'rgba(20,28,80,.4)'; c.lineWidth = 2; c.stroke();
        c.strokeStyle = 'rgba(20,28,80,.35)'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(0, 112); c.lineTo(0, 170); c.stroke();
        c.strokeStyle = '#1c2a6e'; c.lineWidth = 5;
        c.beginPath(); c.moveTo(-44, 110); c.lineTo(-48, 172); c.stroke();
        c.beginPath(); c.moveTo(44, 110); c.lineTo(48, 172); c.stroke();
        // 저지 (남색 + 노란 파이핑 + 핀스트라이프)
        var jg = c.createLinearGradient(-66, 0, 66, 0);
        jg.addColorStop(0, '#182462'); jg.addColorStop(0.5, '#273a8e'); jg.addColorStop(1, '#182462');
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
        c.strokeStyle = 'rgba(220,232,255,.16)'; c.lineWidth = 2;
        for (var v = -5; v <= 5; v++) { c.beginPath(); c.moveTo(v * 13, -12); c.lineTo(v * 11, 114); c.stroke(); }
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
        // 벨트 고리
        c.fillStyle = '#dfe6ff';
        c.fillRect(-34, 100, 4, 11); c.fillRect(30, 100, 4, 11);
        c.restore();

        /* ── 머리(뒤통수) + 모자 ── */
        var hx = cx + rockDx * 1.1, hy = 440 + rockDy * 0.8 + bob;
        // 목덜미
        c.fillStyle = '#e8b88a';
        rr(c, hx - 19, hy + 20, 38, 24, 10); c.fill();
        c.strokeStyle = 'rgba(20,26,60,.35)'; c.lineWidth = 1.8; c.stroke();
        // 모자 뒤통수 (패널 · 뒷조절 스트랩 · 위 버튼)
        var cg = c.createRadialGradient(hx - 8, hy - 12, 4, hx, hy, 32);
        cg.addColorStop(0, '#3a63e0'); cg.addColorStop(1, '#16296f');
        c.fillStyle = cg;
        c.beginPath(); c.arc(hx, hy, 27, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#0c1240'; c.lineWidth = 2.4; c.stroke();
        // 패널 이음선
        c.strokeStyle = 'rgba(10,16,64,.55)'; c.lineWidth = 1.8;
        c.beginPath(); c.moveTo(hx, hy - 26); c.quadraticCurveTo(hx - 10, hy, hx - 4, hy + 26); c.stroke();
        c.beginPath(); c.moveTo(hx, hy - 26); c.quadraticCurveTo(hx + 10, hy, hx + 4, hy + 26); c.stroke();
        // 챙 끝이 좌우로 살짝 보인다 (앞쪽으로 낮게)
        c.fillStyle = '#12205a';
        c.beginPath(); c.ellipse(hx - 25, hy - 4, 8, 4.2, -0.35, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.ellipse(hx + 25, hy - 4, 8, 4.2, 0.35, 0, Math.PI * 2); c.fill();
        // 뒷조절 스트랩
        c.fillStyle = '#12203a';
        rr(c, hx - 13, hy + 6, 26, 8, 4); c.fill();
        c.fillStyle = '#ffd24d';
        c.beginPath(); c.arc(hx, hy - 24, 3.2, 0, Math.PI * 2); c.fill();
        // 귀
        c.fillStyle = '#e8b88a';
        c.beginPath(); c.ellipse(hx - 27, hy + 8, 4.2, 7, 0.1, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.ellipse(hx + 27, hy + 8, 4.2, 7, -0.1, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(20,26,60,.4)'; c.lineWidth = 1.4; c.stroke();

        /* ── 던지는 팔 (오른팔) — 화면 아래 중앙 릴리스 손(REL)으로 뻗는다 ── */
        var shX = cx + 58 + rockDx, shY = 502 + rockDy + bob * 0.5;
        var handX, handY;
        if (phase === 'windup') {
          var wh = windupHand(S.t);
          handX = wh.x; handY = wh.y;
        } else if (phase === 'flight' && S.pitch) {
          var kf = clamp(S.t / (S.pitch.T * 0.5), 0, 1);
          handX = REL.x + (398 - REL.x) * kf * kf;
          handY = REL.y + (546 - REL.y) * kf * kf;
        } else if (phase === 'result') {
          handX = 398; handY = 548;
        } else {
          handX = REL.x; handY = REL.y + bob * 1.2;
        }
        // 팔꿈치 (바깥쪽으로 굽는다)
        var emx = (shX + handX) / 2, emy = (shY + handY) / 2;
        var ex = emx + 20, ey = emy + 10;
        if (phase === 'windup' && w > 0.2 && w < 0.75) { ex = emx + 32; ey = emy - 6; }
        c.strokeStyle = '#22327e'; c.lineWidth = 26; c.lineCap = 'round';
        c.beginPath(); c.moveTo(shX, shY); c.lineTo(ex, ey); c.stroke();
        c.strokeStyle = '#e8b88a'; c.lineWidth = 16;
        c.beginPath(); c.moveTo(ex, ey); c.lineTo(handX, handY); c.stroke();
        c.strokeStyle = 'rgba(20,26,60,.35)'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(ex, ey); c.lineTo(handX, handY); c.stroke();
        // 소매 파이핑
        c.strokeStyle = '#ffd24d'; c.lineWidth = 4;
        c.beginPath(); c.moveTo(ex + (shX - ex) * 0.2, ey + (shY - ey) * 0.2); c.stroke();
        // 손 (공을 쥔 손)
        c.fillStyle = '#e8b88a';
        c.beginPath(); c.arc(handX, handY, 12, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(20,26,60,.45)'; c.lineWidth = 2; c.stroke();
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
        c.lineWidth = 2.2;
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
        if (S.phase === 'aim') {
          c.strokeStyle = 'rgba(255,214,90,' + (0.55 + 0.4 * pulse) + ')';
          c.lineWidth = 2.6; c.lineCap = 'round';
          var L = 11, cs = [[ZONE.x0 + 2, ZONE.y0 + 2, 1, 1], [ZONE.x1 - 2, ZONE.y0 + 2, -1, 1], [ZONE.x0 + 2, ZONE.y1 - 2, 1, -1], [ZONE.x1 - 2, ZONE.y1 - 2, -1, -1]];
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
        if (S.phase !== 'aim' || S.over) return;
        var m = pitchModel(S.spin, S.power, S.wind);
        var fx = S.aim.x + m.bx, fy = S.aim.y + m.by;
        var dxOut = Math.max(0, ZONE.x0 - fx, fx - ZONE.x1);
        var dyOut = Math.max(0, ZONE.y0 - fy, fy - ZONE.y1);
        var outDist = Math.sqrt(dxOut * dxOut + dyOut * dyOut);
        var inZone = outDist <= 0.5;
        var col = m.color;
        c.save();
        // 마구 궤적선 — 손에서 홈플레이트까지 꺾여 날아가는 길을 선명하게 (글로우 + 색선 + 흐르는 점선 + 화살촉)
        drawPitchCurve(c, m, S.aim, 1, true, 0);
        // 예상 도착점 마커 (콤팩트)
        var okCol = inZone ? '#7dffa8' : '#ff8a5a';
        var edgeIn = inZone ? Math.min(fx - ZONE.x0, ZONE.x1 - fx, fy - ZONE.y0, ZONE.y1 - fy) : 0;
        var corner = inZone && edgeIn <= CORNER;
        if (corner) okCol = '#ffd24d';
        var pr = 6.0 + Math.sin(S.time * 5) * 0.8;
        c.strokeStyle = okCol; c.lineWidth = 2.0;
        c.beginPath(); c.arc(fx, fy, pr, 0, Math.PI * 2); c.stroke();
        c.fillStyle = okCol;
        c.beginPath(); c.arc(fx, fy, 2.2, 0, Math.PI * 2); c.fill();
        c.font = '900 9px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        var tag = !inZone ? '볼!' : (corner ? '코너!' : '스트라이크');
        var tw = c.measureText(tag).width + 11;
        var tyy = fy - 18; if (tyy < ZONE.y0 - 16) tyy = fy + 18;
        c.fillStyle = 'rgba(8,14,44,.82)';
        rr(c, fx - tw / 2, tyy - 8.5, tw, 17, 8.5); c.fill();
        c.strokeStyle = okCol; c.lineWidth = 1.3; c.stroke();
        c.fillStyle = okCol; c.fillText(tag, fx, tyy + 0.5);
        // 조준점 (십자선 원 — 콤팩트)
        var ax = S.aim.x, ay = S.aim.y;
        c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 1.9;
        c.beginPath(); c.arc(ax, ay, 8.6, 0, Math.PI * 2); c.stroke();
        c.beginPath();
        c.moveTo(ax - 14, ay); c.lineTo(ax - 5.2, ay); c.moveTo(ax + 5.2, ay); c.lineTo(ax + 14, ay);
        c.moveTo(ax, ay - 14); c.lineTo(ax, ay - 5.2); c.moveTo(ax, ay + 5.2); c.lineTo(ax, ay + 14);
        c.stroke();
        c.fillStyle = 'rgba(255,255,255,.95)';
        c.beginPath(); c.arc(ax, ay, 1.8, 0, Math.PI * 2); c.fill();
        // 슬링샷 당기는 선
        if (drag && drag.pulling) {
          c.setLineDash([6, 5]);
          c.strokeStyle = 'rgba(255,226,122,.9)'; c.lineWidth = 3;
          c.beginPath(); c.moveTo(REL.x, REL.y); c.lineTo(drag.x, drag.y); c.stroke();
          c.setLineDash([]);
          c.fillStyle = 'rgba(255,226,122,.25)'; c.strokeStyle = '#ffe27a'; c.lineWidth = 2.4;
          c.beginPath(); c.arc(drag.x, drag.y, 9, 0, Math.PI * 2); c.fill(); c.stroke();
        }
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
        c.fillText((drag && drag.pulling ? '놓으면 투구!  ' : '') + m.name + ' · 파워 ' + S.power + '% · ' + m.kmh + 'km/h', W / 2, gy0 + gh + 15);
        // 공 안내 칩 (조준 중에만 — 존 위쪽 잔디에 띄운다)
        if (!drag || !drag.pulling) {
          var hint = '🧤 공을 아래로 뒤로 당겼다 놓기';
          c.font = '900 11.5px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
          var hw = c.measureText(hint).width + 22;
          c.fillStyle = 'rgba(8,14,44,.76)';
          rr(c, W / 2 - hw / 2, 112, hw, 22, 11); c.fill();
          c.strokeStyle = 'rgba(255,226,122,.55)'; c.lineWidth = 1.3; c.stroke();
          c.fillStyle = '#ffe27a'; c.fillText(hint, W / 2, 123.5);
        }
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
        if (S.phase === 'aim') {
          var bobY = Math.sin(S.time * 2.6) * 2.2;
          var bx = REL.x, by = REL.y + bobY;
          // 당김 가능 표시 링 (콤팩트)
          var ringR = 15 + Math.sin(S.time * 4) * 1.7;
          c.strokeStyle = 'rgba(255,226,122,.65)'; c.lineWidth = 2.2;
          c.beginPath(); c.arc(bx, by, ringR, 0, Math.PI * 2); c.stroke();
          drawBaseball(c, bx, by, BALL_R0, S.padQ);
          // 아래 화살표 (아래로 당기라는 안내)
          c.fillStyle = '#ffe27a';
          c.beginPath();
          c.moveTo(bx + 28, by + 1); c.lineTo(bx + 36, by + 1); c.lineTo(bx + 32, by + 10); c.closePath(); c.fill();
          return;
        }
        if (S.phase === 'windup') {
          var wh = windupHand(S.t);
          drawBaseball(c, wh.x, wh.y, BALL_R0, S.ball.q);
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
      function updatePitchChip() {
        var m = pitchModel(S.spin, S.power, S.wind);
        pitchChipEl.innerHTML = '<span style="color:' + m.color + '">●</span> ' + m.name + ' · ' + m.kmh + 'km/h · ' + breakText(m);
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
        S.pitch = null; S.swing.active = false; S.swing.done = false; S.swing.t = 0;
        S.pendingAction = null; S.resultTimer = 0; S.lastResult = null;
        S.pops = []; S.confetti = []; S.shake = 0; S.catchFlash = 0;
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

      /* ── 투구 ──────────────────────────────────────────────────── */
      function shoot() {
        if (S.phase !== 'aim' || S.over) return;
        var m = pitchModel(S.spin, S.power, S.wind);
        m.aim = { x: S.aim.x, y: S.aim.y };
        m.res = judgePitch(m, m.aim, { balls: S.balls, strikes: S.strikes }, S.batter, Math.random);
        S.pitch = m;
        S.phase = 'windup'; S.t = 0;
        S.swing = { active: false, done: false, t: 0, dur: 0.26 };
        S.trail = [];
        S.ballAnim = null;
        S.ball.q = S.padQ.slice();
        drag = null;
        hideBanner();
        updateHud(); updatePitchChip();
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
            S.phase = 'aim'; S.t = 0; S.pitch = null; S.ballAnim = null; S.trail = [];
            S.swing.active = false; S.swing.done = false; S.swing.t = 0;
            resetBallToHand();
            updateHud();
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
          }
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
        if (S.phase !== 'aim' || S.over) return;
        e.preventDefault();
        var p = canvasPoint(e); if (!p) return;
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
        if (p.y <= 400) {
          // 존·필드 클릭 → 코스 조준
          drag = { id: e.pointerId, mode: 'aim', x: p.x, y: p.y, sx: p.x, sy: p.y, pulling: false, pull: 0 };
          clampAim(p.x, p.y);
          SND.play('select');
        } else {
          // 공·아래쪽 → 뒤로 당겨 파워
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
        if (S.phase === 'aim' && !S.over && d.mode === 'pull' && d.pulling && d.pull > 20) shoot();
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

      shootBtn.addEventListener('click', function () { shoot(); shootBtn.blur(); }, { signal: ac.signal });
      resetSpinBtn.addEventListener('click', function () {
        S.spin.x = 0; S.spin.y = 0;
        updateSpinUi(); updatePitchChip(); drawSpinPad(); draw();
        SND.play('select'); resetSpinBtn.blur();
      }, { signal: ac.signal });
      newBtn.addEventListener('click', function () { newGame(); newBtn.blur(); }, { signal: ac.signal });
      retryBtn.addEventListener('click', function () { newGame(); retryBtn.blur(); }, { signal: ac.signal });

      window.addEventListener('keydown', function (e) {
        if (!document.body.contains(canvas)) return;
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
