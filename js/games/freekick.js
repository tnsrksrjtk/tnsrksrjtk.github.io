/* 동구 아케이드 — 게임 22: 동구 프리킥 커브슛 (2026-12-20 개편 · 커브 축소 · 공수 교대(프리킥↔골키퍼) · 5골 선취 · 64강 토너먼트) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };

  /* ── 무대 상수 (가상 좌표 960×600) ───────────────────────────── */
  var W = 960, H = 600;
  var GOAL_CX = 480, GOAL_HALF = 150;
  var GOAL_X0 = GOAL_CX - GOAL_HALF;      // 330 (왼쪽 포스트)
  var GOAL_X1 = GOAL_CX + GOAL_HALF;      // 630 (오른쪽 포스트)
  var GOAL_Y = 150;                       // 골라인(지면) y
  var CROSS_H = 116;                      // 크로스바 높이(px)
  var BALL_R = 14;
  var G_GRAV = 2600;                      // 중력(px/s²)
  var CURVE_K = 900;                      // 좌우 커브(마그누스) 가속도 계수(1600 → 900, 기존의 약 56% — 실제 프리킥처럼 완만하게 감기는 커브)
  var CURVE_REF_DIST = 414;               // 커브 가속도 기준 거리(스테이지1) — 거리가 멀어져도 휘어짐 폭이 일정하도록 보정
  var WIND_UNIT = 24;                     // 바람 1칸당 가속도(px/s²)
  var MAX_PULL = 200;                     // 슬링샷 최대 당김 거리(px)
  var WALL_H = 66;                        // 수비벽 기본 키(px)
  var SAVE_W = 42, SAVE_H = 102;          // 골키퍼 선방 범위(가로·세로 — 커진 골키퍼에 맞춤)
  var KEEPER_SCALE = 1.02;                // 골키퍼 몸집(기존 0.72 → 화면 키 약 103px, 기존 81px의 1.27배 · 골대 높이의 ~78%)
  var DT = 1 / 120;                       // 물리 고정 스텝
  var BEST_KEY = 'best_freekick';         // 최고 점수(홈 카드 배지 — 우승 기록이 있으면 '우승 N회'로 표시)
  var TOUR_WIN_KEY = 'tour_wins_freekick';   // 🏆 64강 토너먼트 우승 횟수(localStorage)
  var TOUR_SAVE_KEY = 'tour_save_freekick';  // 진행 중인 토너먼트 이어하기 저장(localStorage)
  var WIN_GOALS = 5;                      // 한 경기 선취 골 수 — 먼저 5골!
  var GK_READY = 1.0;                     // 골키퍼 차례: AI가 차기 전 준비 시간(초)
  var GK_RUN_CONTACT = 0.32;              // AI 도움닫기 시작 → 임팩트까지(초)
  var GK_DIVE_DUR = 0.42;                 // 골키퍼 다이빙 동작 시간(초)
  var GKK_SPEED = 330;                    // 플레이어 골키퍼 좌우 이동 속도(월드 px/s)
  var GKK_MIN = GOAL_X0 + 24, GKK_MAX = GOAL_X1 - 24;
  var H_LO = 2, H_HI = CROSS_H - 8;       // 조준 목표 높이(골대 하단=땅볼 ~ 크로스바 아래)
  var SPIN_H = 36;                        // 당점 로빙/드라이브의 목표 높이 보정(px)
  var AIM_PEAK_CAP = 150;                 // 예상 궤적 최고점 상한 기본(px, 화면 밖으로 솟지 않게)
  var PEAK_CAP_PER_DIST = 0.18;           // 거리가 멀어진 만큼 상한을 올려 먼 스테이지에서도 점프 벽을 넘게
  var PEAK_SCREEN_Y = 18;                 // 궤적 정점이 이 화면 y보다 위로 솟으면 상한을 낮춰 화면 안에 묶는다
  var GROUND_PEAK = 12;                   // 땅볼(elev 0) 궤적 최고점 상한(px) — 잔디를 스치며 깔려 가는 낮은 슛
  var GROUND_KNEE = 0.32;                 // elev 0~0.32 구간에서 최고점 상한이 땅볼→기본 상한으로 부드럽게 열림
  var CAP_FLOOR = 2;                      // 최고점 상한 하한(A + CAP_FLOOR)
  var AIM_CLAMP = 165;                    // 좌우 조준을 골대 밖까지 허용(커브로 감아 넣기)
  var ELEV_DEFAULT = 0.5;                 // 기본 조준 높이(0=땅볼 ~ 1=탑 코너)
  var AIM_ZONE_Y = 268;                   // 화면에서 골대 조준 영역(골대 문 안쪽)의 아래 끝(960×600 기준)
  var POWER_HALF = 0.72;                  // 2단계 왕복 파워 게이지: 약하게→강하게 한쪽 편도 시간(초)
  var AIM_PREVIEW_POWER = 60;             // 1단계(위치 지정) 궤적 미리보기에 쓰는 기준 파워(%)
  var DIST_BASE = 414;                    // 64강 키커-골라인 거리

  /* ── 🏆 64강 토너먼트 대진 (64강 → 32강 → 16강 → 8강 → 4강 → 결승) ─────
     라운드가 올라갈수록 상대 팀 이름·유니폼 색이 바뀌고, AI 골키퍼 반응속도·
     AI 키커의 킥 정교함(노이즈↓ · 파워↑ · 커브·로빙 활용↑)이 단계적으로 강해진다. */
  var ROUND_NAMES = ['64강', '32강', '16강', '8강', '4강', '결승'];
  var ROUNDS = [
    { key: 'r64', name: '64강', opp: '할배 풋살단', tag: '주말 리그',
      desc: '느긋한 수비벽 2명 · 골키퍼 반응 느림 · 직선슛 위주',
      pal: { light: '#ffd0b8', main: '#ff8a5c', dark: '#b9401c', trim: '#fff1e6', shorts: '#2b2440', sock: '#ffb38f', num: '#ffffff' },
      cfg: { dist: 414, wallN: 2, jump: false, react: 0.30, kSpeed: 115, kRead: 0.10, windMax: 0,
             noise: 74, hNoise: 34, pLo: 48, pHi: 68, curve: 0.28, curveChance: 0.22, lobChance: 0.12, corner: 0.30 } },
    { key: 'r32', name: '32강', opp: '효성동 유나이티드', tag: '동네 강호',
      desc: '수비벽 3명 · 골키퍼 조금 빠름 · 가끔 감아차기',
      pal: { light: '#fff0a8', main: '#ffc82e', dark: '#b57a00', trim: '#fff7d6', shorts: '#3a2a12', sock: '#ffe27a', num: '#3a2600' },
      cfg: { dist: 422, wallN: 3, jump: false, react: 0.27, kSpeed: 135, kRead: 0.24, windMax: 1,
             noise: 60, hNoise: 30, pLo: 54, pHi: 76, curve: 0.42, curveChance: 0.36, lobChance: 0.20, corner: 0.45 } },
    { key: 'r16', name: '16강', opp: '계양 파이터스', tag: '시 리그',
      desc: '점프 수비벽 3명 · 골키퍼 빠름 · 커브·로빙 시작',
      pal: { light: '#a8f5c9', main: '#35d07f', dark: '#0f8a4c', trim: '#e9fff2', shorts: '#16283c', sock: '#7ff0b0', num: '#ffffff' },
      cfg: { dist: 430, wallN: 3, jump: true, react: 0.24, kSpeed: 155, kRead: 0.40, windMax: 2,
             noise: 50, hNoise: 25, pLo: 60, pHi: 82, curve: 0.55, curveChance: 0.48, lobChance: 0.28, corner: 0.58 } },
    { key: 'r8', name: '8강', opp: '인천 웨이브', tag: '인천 3부',
      desc: '점프 수비벽 4명 · 민첩한 골키퍼 · 날카로운 감아차기',
      pal: { light: '#b8ecff', main: '#2fb5f5', dark: '#0b62a8', trim: '#eaf9ff', shorts: '#102448', sock: '#8fe0ff', num: '#ffffff' },
      cfg: { dist: 440, wallN: 4, jump: true, react: 0.21, kSpeed: 178, kRead: 0.56, windMax: 3,
             noise: 40, hNoise: 20, pLo: 66, pHi: 88, curve: 0.68, curveChance: 0.58, lobChance: 0.34, corner: 0.70 } },
    { key: 'r4', name: '4강', opp: '청라 FC', tag: '준프로',
      desc: '수비벽 4명(점프) · 빠른 골키퍼 · 강력한 커브슛',
      pal: { light: '#d9c6ff', main: '#8f63ff', dark: '#4a26a8', trim: '#f1eaff', shorts: '#1d1840', sock: '#c7b0ff', num: '#ffffff' },
      cfg: { dist: 452, wallN: 4, jump: true, react: 0.18, kSpeed: 202, kRead: 0.72, windMax: 4,
             noise: 31, hNoise: 15, pLo: 72, pHi: 94, curve: 0.82, curveChance: 0.68, lobChance: 0.40, corner: 0.80 } },
    { key: 'final', name: '결승', opp: '국가대표 챔피언', tag: '챔피언',
      desc: '점프 수비벽 5명 · 초고속 골키퍼 · 완벽에 가까운 킥 정교함',
      pal: { light: '#ffb3c0', main: '#ff4566', dark: '#a8102f', trim: '#fff0f2', shorts: '#261228', sock: '#ff8aa0', num: '#ffffff' },
      cfg: { dist: 464, wallN: 5, jump: true, react: 0.15, kSpeed: 228, kRead: 0.88, windMax: 5,
             noise: 24, hNoise: 11, pLo: 80, pHi: 100, curve: 0.95, curveChance: 0.78, lobChance: 0.45, corner: 0.90 } }
  ];
  var PLAYER_KEEPER_PAL = { light: '#e2ff63', main: '#a9ef38', dark: '#63c81f', sleeve: '#b6f43b', trim: '#f6f9ff', shorts: '#122052', sock: '#e7ff55', num: '#122052' };

  /* ── 낮은 백뷰 카메라(차는 선수 눈높이 부근의 낮은 시점) — 골대를 더 멀리 ───────── */
  var CAM = { focal: 600, horizon: 160, h: 76, zSpot: 130, zGoal: 525, span: 395 };
  /* ── 골키퍼 시점 카메라(골라인 뒤 골문 정면 — 골키퍼의 등 뒤에서 키커를 바라본다) ── */
  var GKCAM = { focal: 620, horizon: 248, camH: 118, back: 236, camX: GOAL_CX };
  var KICK_CONTACT = 0.20;                // 드래그 놓은 뒤 발이 공에 닿는 순간(초)
  var KICK_TOTAL = 0.62;                  // 키커 동작(도움닫기~팔로스루) 종료

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeOut(t) { t = clamp(t, 0, 1); return 1 - (1 - t) * (1 - t); }
  function easeIn(t) { t = clamp(t, 0, 1); return t * t; }
  function easeInOut(t) { t = clamp(t, 0, 1); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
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
  var FONT = 'system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';

  /* ── 축구공 무늬: 정이십면체 꼭짓점 12곳 = 검은 오각형 12개 ──────
     공에 쿼터니언 회전(q)을 먹여 스핀 방향대로 무늬가 뱅글뱅글 돈다. */
  var PHI = (1 + Math.sqrt(5)) / 2;
  var ICO = (function () {
    var t = PHI, n = Math.sqrt(1 + t * t);
    var v = [
      [0, 1, t], [0, -1, t], [0, 1, -t], [0, -1, -t],
      [1, t, 0], [-1, t, 0], [1, -t, 0], [-1, -t, 0],
      [t, 0, 1], [-t, 0, 1], [t, 0, -1], [-t, 0, -1]
    ];
    for (var i = 0; i < v.length; i++) v[i] = [v[i][0] / n, v[i][1] / n, v[i][2] / n];
    return v;
  })();
  var Q0 = (function () {      // 꼭짓점 (0,1,φ)을 화면 정면(+z)으로 돌려 놓는 기본 자세
    var y = 1 / Math.sqrt(1 + PHI * PHI), z = PHI / Math.sqrt(1 + PHI * PHI);
    var th = Math.atan2(y, z);
    return [Math.cos(th / 2), Math.sin(th / 2), 0, 0];
  })();
  var PATCH_A = 0.355;         // 오각형 무늬 각반지름(rad)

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

  function drawSoccerBall(c, cx, cy, R, q) {
    var g = c.createRadialGradient(cx - R * 0.36, cy - R * 0.42, R * 0.12, cx, cy, R * 1.05);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, '#f2f6ff'); g.addColorStop(1, '#b7c3dd');
    c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.fillStyle = g; c.fill();
    c.save();
    c.beginPath(); c.arc(cx, cy, R - 0.8, 0, Math.PI * 2); c.clip();
    var i, k;
    for (i = 0; i < ICO.length; i++) {
      var r = qrot(q, ICO[i]);
      if (r[2] <= 0.03) continue;                       // 공 뒤쪽(반구) 무늬는 가려진다
      var rx = r[0], ry = r[1], rz = r[2];
      var refx = Math.abs(rz) > 0.92 ? 1 : 0, refy = Math.abs(rz) > 0.92 ? 0 : 1, refz = 0;
      if (Math.abs(ry) > 0.92) { refx = 1; refy = 0; refz = 0; }
      var ux = refy * rz - refz * ry, uy = refz * rx - refx * rz, uz = refx * ry - refy * rx;
      var ul = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1;
      ux /= ul; uy /= ul; uz /= ul;
      var vx = ry * uz - rz * uy, vy = rz * ux - rx * uz, vz = rx * uy - ry * ux;
      var ca = Math.cos(PATCH_A), sa = Math.sin(PATCH_A);
      c.beginPath();
      for (k = 0; k < 5; k++) {
        var ang = k * Math.PI * 2 / 5 + 0.5;
        var cc = Math.cos(ang), ss = Math.sin(ang);
        var px = ca * rx + sa * (cc * ux + ss * vx);
        var py = ca * ry + sa * (cc * uy + ss * vy);
        var pz = ca * rz + sa * (cc * uz + ss * vz);
        var X = cx + px * R, Y = cy - py * R;
        if (k === 0) c.moveTo(X, Y); else c.lineTo(X, Y);
      }
      c.closePath();
      c.fillStyle = 'rgba(26,32,72,.94)';
      c.fill();
    }
    // 광택
    var hg = c.createRadialGradient(cx - R * 0.42, cy - R * 0.46, 1, cx - R * 0.4, cy - R * 0.44, R * 0.6);
    hg.addColorStop(0, 'rgba(255,255,255,.75)'); hg.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = hg;
    c.beginPath(); c.arc(cx - R * 0.36, cy - R * 0.4, R * 0.5, 0, Math.PI * 2); c.fill();
    c.restore();
    c.lineWidth = Math.max(1.5, R * 0.09); c.strokeStyle = 'rgba(28,34,88,.6)';
    c.beginPath(); c.arc(cx, cy, R - 0.5, 0, Math.PI * 2); c.stroke();
  }

  /* ── 라운드별 AI 골키퍼 유니폼 색(상대 팀 컬러) ───────────────── */
  function keeperPal(p) {
    return { light: p.light, main: p.main, dark: p.dark, sleeve: p.main, trim: p.trim, shorts: p.shorts, sock: p.sock, num: p.num || '#122052' };
  }
  function gaussRand() {
    var u = 1 - Math.random(), v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  Arcade.register({
    id: 'freekick',
    title: '동구 프리킥 커브슛',
    emoji: '⚽',
    theme: 'freekick',
    tags: ['축구', '스포츠'],
    desc: '프리킥 공격 1번 ↔ 골키퍼 수비 1번, 먼저 5골을 넣는 쪽이 승리! 공격 턴에는 목표 지점을 찍고 왕복 파워 게이지에 맞춰 슛하고, 수비 턴에는 골문 정면 시점에서 키퍼를 움직여 다이빙·선방! 🏆 64강 → 32강 → 16강 → 8강 → 4강 → 결승 토너먼트에서 점점 강해지는 상대를 꺾고 우승 트로피에 도전하세요. (5:5 동점이면 서든데스)',
    bestKey: BEST_KEY,
    formatBest: function (v) {
      var w = Number(Arcade.storage.get(TOUR_WIN_KEY, 0)) || 0;
      if (w > 0) return '우승 ' + w + '회';
      if (v === null || v === undefined) return '-';
      return Arcade.fmtNumber(v) + '점';
    },
    controls: '공격: ① 골대 위 커서(또는 ←→↑↓)로 위치 지정 → 클릭/Enter · ② 왕복 파워 게이지가 원하는 힘에 왔을 때 Space/클릭으로 슛 · 당점 패드로 커브·드라이브·로빙 · 수비: ←→/A D 이동 · ↑/Space 다이빙 · 마우스 클릭/터치 위치로 다이빙(위/아래로 높낮이) · Esc 일시정지',
    mount: function (root) {
      root.innerHTML =
        '<style>' +
          /* 토너먼트·골키퍼 UI — freekick.js 단독 배포용으로 범위를 .fk-로 한정해 주입 */
          '.fk-modeswitch{display:flex;gap:6px}' +
          '.fk-modebtn{flex:1 1 0;min-height:40px;font-size:12px;font-weight:900;padding:6px 6px}' +
          '.fk-modebtn.is-active{background:linear-gradient(180deg,#ffe88f 0%,#ffc83d 48%,#ff9f1c 100%);border-color:#fff0c0;color:#1c1226;box-shadow:0 4px 0 #9a5600,inset 0 1px 0 rgba(255,255,255,.6)}' +
          '.fk-tour{display:flex;flex-direction:column;gap:5px;padding:7px 8px;border-radius:11px;background:rgba(10,18,54,.82);border:1.5px solid rgba(255,214,110,.42)}' +
          '.fk-rounds{display:flex;gap:4px;align-items:stretch}' +
          '.fk-rchip{flex:1 1 0;min-width:0;text-align:center;font-size:10.5px;font-weight:900;padding:4px 0;border-radius:8px;border:1.5px solid rgba(140,170,255,.3);background:rgba(12,20,56,.72);color:#93a6da;white-space:nowrap;letter-spacing:-.03em}' +
          '.fk-rchip.is-cur{border-color:#ffe27a;color:#1c1226;background:linear-gradient(180deg,#ffe88f,#ffc83d);box-shadow:0 0 10px rgba(255,200,61,.5)}' +
          '.fk-rchip.is-done{border-color:#5ee6a8;color:#00311f;background:linear-gradient(180deg,#9bf7cf,#39d99a)}' +
          '.fk-opp{display:flex;align-items:center;justify-content:space-between;gap:6px}' +
          '.fk-oppname{font-size:12.5px;font-weight:900;color:#fff;letter-spacing:-.01em;display:flex;align-items:center;gap:6px;min-width:0}' +
          '.fk-oppdot{flex:none;width:12px;height:12px;border-radius:50%;border:2px solid rgba(255,255,255,.85);box-shadow:0 0 6px rgba(0,0,0,.5)}' +
          '.fk-opptag{flex:none;font-size:10px;font-weight:900;color:#1c1226;padding:2px 7px;border-radius:99px;background:linear-gradient(180deg,#bff4ff,#7dd8ff);font-family:var(--mono)}' +
          '.fk-oppdesc{font-size:10.5px;font-weight:800;color:#bfd0ff;line-height:1.4;word-break:keep-all}' +
          '.fk-winsrow{font-size:11px;font-weight:900;color:#ffe27a;text-align:right;font-family:var(--mono)}' +
          '.fk-gkpad{display:flex;gap:6px}' +
          '.fk-gkbtn{flex:1 1 0;min-height:52px;font-size:13px;font-weight:900;border-radius:12px;padding:6px 4px;touch-action:none;user-select:none;-webkit-user-select:none}' +
          '.fk-gkbtn.dive{flex:1.5 1 0;background:linear-gradient(180deg,#ffe88f 0%,#ffc83d 48%,#ff9f1c 100%);border-color:#fff0c0;color:#1c1226;box-shadow:0 4px 0 #9a5600}' +
          '.fk-gkinfo{display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;color:#9fe8ff;min-height:28px;line-height:1.4;text-align:center;word-break:keep-all}' +
          '.fk-trophy{font-size:54px;line-height:1;margin:0 0 4px;filter:drop-shadow(0 0 18px rgba(255,214,90,.85));animation:fkTrophyBounce 1s ease-in-out infinite}' +
          '@keyframes fkTrophyBounce{0%,100%{transform:translateY(0) scale(1)}50%{transform:translateY(-8px) scale(1.06)}}' +
          '@media (prefers-reduced-motion:reduce){.fk-trophy{animation:none}}' +
          '.fk-stage-wrap .result-overlay.fk-ov-win{background:radial-gradient(circle at 50% 36%,rgba(10,54,42,.93),rgba(6,9,26,.92) 72%);box-shadow:inset 0 0 0 2px rgba(94,230,168,.62)}' +
          '.fk-stage-wrap .result-overlay.fk-ov-champ{background:radial-gradient(circle at 50% 36%,rgba(70,50,6,.95),rgba(8,10,34,.93) 72%);box-shadow:inset 0 0 0 2px rgba(255,214,110,.85)}' +
          '.fk-stage-wrap .result-overlay.fk-ov-champ h3{color:#ffe88f;text-shadow:0 0 20px rgba(255,200,61,.9),0 2px 0 rgba(60,36,0,.7)}' +
          '.fk-stage-wrap .result-overlay.fk-ov-champ p{color:#ffeec2}' +
          '.fk-stage-wrap .result-overlay.fk-ov-lose{background:radial-gradient(circle at 50% 36%,rgba(58,12,24,.94),rgba(6,9,26,.92) 72%);box-shadow:inset 0 0 0 2px rgba(255,120,140,.55)}' +
          '@media (max-width:680px){.fk-gkbtn{min-height:50px;font-size:12.5px}}' +
        '</style>' +
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>⚽ 동구 프리킥 커브슛</h1>' +
              '<p class="sub">프리킥 공격 ↔ 골키퍼 수비를 번갈아! 먼저 5골을 넣고 64강 → 결승까지 정복하자!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">내 점수</span><span class="val" id="fk-score">0</span></div>' +
              '<div class="pill"><span class="lbl">상대</span><span class="val" id="fk-ai">0</span></div>' +
              '<div class="pill"><span class="lbl">라운드</span><span class="val" id="fk-round">64강</span></div>' +
              '<div class="pill"><span class="lbl">🏆 우승</span><span class="val" id="fk-wins">0회</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="fk-root">' +
            '<div class="fk-stage-wrap">' +
              '<canvas class="fk-canvas" id="fk-canvas" width="' + W + '" height="' + H + '" role="img" aria-label="동구 프리킥 커브슛 게임 화면"></canvas>' +
              '<div class="ac-banner" id="fk-banner" aria-live="polite"></div>' +
              '<div class="result-overlay" id="fk-overlay" role="dialog" aria-label="게임 결과">' +
                '<div class="fk-trophy" id="fk-trophy" hidden>🏆</div>' +
                '<h3 id="fk-ovtitle"></h3>' +
                '<p id="fk-ovsub"></p>' +
                '<div class="new-record" id="fk-newrec" hidden></div>' +
                '<div class="ov-actions"><button class="btn primary" type="button" id="fk-retry">▶ 다음 라운드 도전</button><button class="btn" type="button" id="fk-ov2" hidden>64강부터 새 도전</button></div>' +
              '</div>' +
            '</div>' +
            '<div class="fk-controls">' +
              '<div class="fk-modeswitch">' +
                '<button class="btn fk-modebtn is-active" type="button" id="fk-mode-tour">🏆 64강 토너먼트</button>' +
                '<button class="btn fk-modebtn" type="button" id="fk-mode-prac">🎯 자유 연습</button>' +
              '</div>' +
              '<div class="fk-tour" id="fk-tour">' +
                '<div class="fk-rounds" id="fk-rounds"></div>' +
                '<div class="fk-opp"><span class="fk-oppname" id="fk-oppname"></span><span class="fk-opptag" id="fk-opptag"></span></div>' +
                '<div class="fk-oppdesc" id="fk-oppdesc"></div>' +
                '<div class="fk-winsrow" id="fk-winsrow">🏆 우승 0회</div>' +
              '</div>' +
              '<div class="fk-atkpanel" id="fk-atkpanel">' +
                '<div class="fk-spinhead">' +
                  '<span class="fk-lbl">🎯 당점 패드 <small>공을 찰 지점</small></span>' +
                  '<span class="fk-spininfo" id="fk-spininfo">중앙 · 직선슛</span>' +
                '</div>' +
                '<div class="fk-spinrow">' +
                  '<div class="fk-spinwrap">' +
                    '<canvas class="fk-spin" id="fk-spin" width="150" height="150" role="img" aria-label="공 당점(회전) 조절 패드"></canvas>' +
                    '<span class="fk-spinlegend">위 드라이브 · 아래 로빙 · 좌우 커브</span>' +
                    '<span class="fk-spinlegend" style="color:#ffd27a;font-weight:800">가운데를 누르면 당점 초기화</span>' +
                  '</div>' +
                '</div>' +
                '<div class="fk-powerwrap">' +
                  '<label class="fk-lbl" for="fk-power">⚡ 파워 <span id="fk-powval">대기</span> <small id="fk-powhint">① 위치 지정 후 결정</small></label>' +
                  '<input class="fk-power" id="fk-power" type="range" min="0" max="100" step="1" value="60" tabindex="-1" style="pointer-events:none;cursor:default" aria-label="왕복 파워 게이지 표시" />' +
                '</div>' +
              '</div>' +
              '<div class="fk-gkpanel" id="fk-gkpanel" style="display:none">' +
                '<div class="fk-spinhead">' +
                  '<span class="fk-lbl">🧤 골키퍼 조작 <small>AI 프리킥을 막아라!</small></span>' +
                  '<span class="fk-gkinfo" id="fk-gkinfo">←→/A D 이동 · ↑/Space·탭 다이빙</span>' +
                '</div>' +
                '<div class="fk-gkpad">' +
                  '<button class="btn fk-gkbtn" type="button" id="fk-gk-left" aria-label="골키퍼 왼쪽 이동">◀ 이동</button>' +
                  '<button class="btn fk-gkbtn dive" type="button" id="fk-gk-dive" aria-label="다이빙">🧤 다이빙!</button>' +
                  '<button class="btn fk-gkbtn" type="button" id="fk-gk-right" aria-label="골키퍼 오른쪽 이동">이동 ▶</button>' +
                '</div>' +
              '</div>' +
              '<div class="fk-wind" id="fk-wind">바람: 없음</div>' +
              '<p class="fk-rule" id="fk-rule"></p>' +
              '<div class="fk-modes"><button class="btn" type="button" id="fk-reaim" style="display:none">🎯 다시 조준</button><button class="btn" type="button" id="fk-new">🔄 새 도전</button></div>' +
            '</div>' +
            '<p class="fk-hint"><b>🏆 64강부터 결승까지 — 한 경기 먼저 5골을 넣는 쪽이 승리!</b> 공격 차례에는 ① 골대 위에서 마우스 커서로 목표 지점(좌우·높이)을 고르고 클릭(또는 Enter) → ② 왕복하는 파워 게이지가 원하는 힘에 왔을 때 Space/클릭으로 슛! <b>당점 패드</b>로 공을 찰 지점을 바꾸면 수비벽을 살짝 감아 도는 커브 궤적이 점선으로 보여요. 이어서 <b>골키퍼 차례</b>에는 시점이 골문 정면으로 바뀌고 AI 키커가 슛을 날립니다 — <b>←→/A D 이동 · ↑/Space 다이빙</b>, 마우스 클릭·터치한 위치로 다이빙(위쪽을 찍으면 높게, 아래쪽을 찍으면 낮게), 모바일은 <b>◀ 이동 · 🧤 다이빙 · 이동 ▶</b> 버튼! 위치를 다시 고르려면 우클릭·Esc 또는 <b>다시 조준</b> 버튼. 5:5 동점이면 서든데스!</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var canvas = $('fk-canvas');
      var ctx = canvas.getContext('2d');
      var spinCanvas = $('fk-spin');
      var sctx = spinCanvas.getContext('2d');
      var scoreEl = $('fk-score');
      var aiEl = $('fk-ai');
      var roundEl = $('fk-round');
      var winsEl = $('fk-wins');
      var bannerEl = $('fk-banner');
      var overlay = $('fk-overlay');
      var ovTitle = $('fk-ovtitle');
      var ovSub = $('fk-ovsub');
      var newRecEl = $('fk-newrec');
      var retryBtn = $('fk-retry');
      var ov2Btn = $('fk-ov2');
      var trophyEl = $('fk-trophy');
      var powerEl = $('fk-power');
      var powValEl = $('fk-powval');
      var powHintEl = $('fk-powhint');
      var reaimBtn = $('fk-reaim');
      var spinInfoEl = $('fk-spininfo');
      var windEl = $('fk-wind');
      var ruleEl = $('fk-rule');
      var newBtn = $('fk-new');
      var tourEl = $('fk-tour');
      var roundsEl = $('fk-rounds');
      var oppNameEl = $('fk-oppname');
      var oppTagEl = $('fk-opptag');
      var oppDescEl = $('fk-oppdesc');
      var winsRowEl = $('fk-winsrow');
      var atkPanelEl = $('fk-atkpanel');
      var gkPanelEl = $('fk-gkpanel');
      var gkInfoEl = $('fk-gkinfo');
      var modeTourBtn = $('fk-mode-tour');
      var modePracBtn = $('fk-mode-prac');
      var gkLeftBtn = $('fk-gk-left');
      var gkRightBtn = $('fk-gk-right');
      var gkDiveBtn = $('fk-gk-dive');

      var ac = new AbortController();
      var destroyed = false;
      var raf = 0, lastTs = 0, acc = 0;
      var bannerTimer = 0, cheerTimer = 0;

      var storedBest = Arcade.storage.get(BEST_KEY, null);
      var storedWins = Number(Arcade.storage.get(TOUR_WIN_KEY, 0)) || 0;
      var S = {
        time: 0,
        mode: 'tour',          // tour(64강 토너먼트) | practice(자유 연습)
        turn: 'attack',        // attack(내 프리킥) | defense(내 골키퍼)
        view: 'attack',        // attack | gk
        phase: 'aim',          // aim | power | kick | flight | result | gk_ready | gk_run | gk_flight | menu | over
        round: 0, pair: 0,     // round: 0=64강 … 5=결승
        pScore: 0, aScore: 0, sudden: false,
        cfg: ROUNDS[0].cfg, pal: ROUNDS[0].pal,
        score: 0,
        best: (storedBest === null || storedBest === undefined) ? 0 : Number(storedBest) || 0,
        bestBefore: 0, wins: storedWins,
        over: false, modal: false,
        spot: { x: GOAL_CX, y: GOAL_Y + ROUNDS[0].cfg.dist },
        cam: { x: GOAL_CX, k: CAM.span / DIST_BASE, tan: 0 },
        aimAngle: -Math.PI / 2,
        elev: ELEV_DEFAULT,
        power: AIM_PREVIEW_POWER,
        powerT: 0,             // 2단계 왕복 파워 게이지 경과(초)
        locked: false,         // 위치 지정 완료(잠금) 여부
        spin: { x: 0, y: 0 },
        wind: { dir: 0, lvl: 0, ax: 0 },
        wall: { n: 2, cx: GOAL_CX, y: 358, half: 20, jump: false, jumpH: 0, jumpStart: 0, jumpDur: 0.5 },
        keeper: { x: GOAL_CX, target: GOAL_CX, react: 0.3, speed: 120, read: 0.1, timer: 0, leanTarget: 0, leanAmt: 0, saveAnim: 0 },
        ball: { gx: GOAL_CX, gy: 468, h: 0, vx: 0, vy: 0, vz: 0, grav: G_GRAV, spinX: 0, spinY: 0, q: Q0.slice(), caught: false },
        shotTime: 0, tflightEst: 0.5,
        shotFlags: { wall: false, bounces: 0 },
        resultTimer: 0, pendingAction: null,
        lastGain: null, lastOutcome: null,
        trail: [], confetti: [], pops: [], spray: [],
        netShake: 0, shake: 0,
        kick: null, mood: null, windup: 0,
        aiPlan: null, aiKick: null, gkk: null, gkReadyT: 0,
        gkKeyL: false, gkKeyR: false, gkTouchMove: 0, gkMove: 0, gkHover: false
      };
      S.bestBefore = S.best;
      var press = null;        // 1단계: 캔버스를 누른 손가락/마우스 추적
      var _powKey = '';
      var ovPrimaryFn = null, ovSecondaryFn = null;
      // 2단계(왕복 파워 게이지)에서 Esc는 '다시 조준'(취소) — 그 외에는 공용 Esc 일시정지
      if (Arcade.setEscGuard) Arcade.setEscGuard(function () { return S.phase === 'power' && !S.over && !S.modal; });

      /* ── 카메라·원근 투영 ───────────────────────────────────────
         키커(공) 바로 뒤 낮은 시점(높이 CAM.h)에서 골대를 올려다본다.
         깊이(z)는 골라인 470 → 공 위치 130 → 카메라 뒤로 갈수록 작아진다. */
      function camSetup() {
        var gap = Math.max(1, S.spot.y - GOAL_Y);
        S.cam.k = CAM.span / gap;
        S.cam.x = S.spot.x;
        S.cam.tan = (GOAL_CX - S.spot.x) / CAM.zGoal;
      }
      function zAt(gy) {
        var z;
        if (gy >= S.spot.y) z = CAM.zSpot - (gy - S.spot.y) * S.cam.k;
        else z = CAM.zSpot + (S.spot.y - gy) * S.cam.k;
        return Math.max(54, z);
      }
      function proj(gx, gy, h) {
        var z = zAt(gy);
        var xr = (gx - S.cam.x) - z * S.cam.tan;
        return {
          x: W / 2 + CAM.focal * xr / z,
          y: CAM.horizon + (CAM.h - (h || 0)) * CAM.focal / z,
          z: z,
          s: CAM.focal / z
        };
      }
      function ballRadiusAt(z) {
        return clamp(20 * Math.pow(CAM.zSpot / z, 0.85), 7.5, 26);
      }
      function ballScreen(b) {
        var g = proj(b.gx, b.gy, 0);
        var R = ballRadiusAt(g.z);
        return { g: g, R: R, x: g.x, y: g.y - R * 0.9 - (b.h || 0) * g.s, z: g.z };
      }

      /* ── 골키퍼 시점 투영: 골라인 뒤(카메라 gy = GOAL_Y - back)에서 키커 쪽(+gy)을 바라본다.
         공이 가까워질수록 커지고, 골대는 화면 양쪽 포스트 사이에 크게 들어온다. */
      function projGK(gx, gy, h) {
        var d = Math.max(24, gy - (GOAL_Y - GKCAM.back));
        return {
          x: W / 2 + GKCAM.focal * (gx - GKCAM.camX) / d,
          y: GKCAM.horizon + (GKCAM.camH - (h || 0)) * GKCAM.focal / d,
          d: d, s: GKCAM.focal / d
        };
      }
      function gkBallRadius(d) {
        return clamp(BALL_R * GKCAM.focal / d * 0.95, 5, 96);
      }
      function gkBallScreen(b) {
        var g = projGK(b.gx, b.gy, b.h);
        var R = gkBallRadius(g.d);
        return { g: g, R: R, x: g.x, y: g.y - R * 0.85 };
      }
      function gkWorldXAtGoal(sx) {
        return GKCAM.camX + (sx - W / 2) * (GKCAM.back / GKCAM.focal);
      }

      /* ── 배경(관중석·조명탑·광고판·잔디·라인) — 스테이지마다 1회 렌더 ── */
      var bgCanvas = null;
      function quadMesh(c, q, nx, ny, lineCol, fillCol, amp, t, ph) {
        function P(u, v) {
          var ax = lerp(q[0].x, q[1].x, u), ay = lerp(q[0].y, q[1].y, u);
          var bx = lerp(q[3].x, q[2].x, u), by = lerp(q[3].y, q[2].y, u);
          var x = lerp(ax, bx, v), y = lerp(ay, by, v);
          if (amp > 0.01) {
            y += Math.sin(t * 30 + u * 9 + v * 5 + ph * 7) * amp * (0.35 + 0.65 * Math.sin(v * Math.PI));
            x += Math.cos(t * 24 + u * 6 + ph) * amp * 0.4;
          }
          return { x: x, y: y };
        }
        c.save();
        c.beginPath(); c.moveTo(q[0].x, q[0].y); c.lineTo(q[1].x, q[1].y); c.lineTo(q[2].x, q[2].y); c.lineTo(q[3].x, q[3].y); c.closePath();
        c.fillStyle = fillCol; c.fill();
        c.clip();
        c.strokeStyle = lineCol; c.lineWidth = 1.05;
        var i, u, v, p0, p1;
        for (i = 0; i <= nx; i++) { u = i / nx; p0 = P(u, 0); p1 = P(u, 1); c.beginPath(); c.moveTo(p0.x, p0.y); c.lineTo(p1.x, p1.y); c.stroke(); }
        for (i = 0; i <= ny; i++) { v = i / ny; p0 = P(0, v); p1 = P(1, v); c.beginPath(); c.moveTo(p0.x, p0.y); c.lineTo(p1.x, p1.y); c.stroke(); }
        c.restore();
      }
      function drawFloodlight(c, x, y) {
        // 빛무리
        var gl = c.createRadialGradient(x, y, 4, x, y, 190);
        gl.addColorStop(0, 'rgba(255,250,214,.92)'); gl.addColorStop(0.22, 'rgba(255,246,180,.34)'); gl.addColorStop(1, 'rgba(255,246,180,0)');
        c.fillStyle = gl; c.beginPath(); c.arc(x, y, 190, 0, Math.PI * 2); c.fill();
        // 철탑
        c.strokeStyle = 'rgba(150,175,235,.7)'; c.lineWidth = 2.4;
        c.beginPath(); c.moveTo(x - 22, y + 8); c.lineTo(x - 12, y - 12); c.moveTo(x + 22, y + 8); c.lineTo(x + 12, y - 12); c.stroke();
        c.lineWidth = 1.6;
        for (var i = 0; i < 4; i++) {
          var yy = y + 6 - i * 5;
          c.beginPath(); c.moveTo(x - 22 + i * 2.6, yy); c.lineTo(x + 22 - i * 2.6, yy); c.stroke();
        }
        // 램프 판
        c.fillStyle = '#dfe9ff'; rr(c, x - 30, y - 20, 60, 12, 3); c.fill();
        c.fillStyle = '#ffe57a';
        for (var k = 0; k < 6; k++) { c.beginPath(); c.arc(x - 24 + k * 9.6, y - 14, 3.1, 0, Math.PI * 2); c.fill(); }
        // 빛줄기
        c.save();
        c.globalCompositeOperation = 'lighter';
        var beam = c.createLinearGradient(x, y, x, y + 260);
        beam.addColorStop(0, 'rgba(255,248,200,.22)'); beam.addColorStop(1, 'rgba(255,248,200,0)');
        c.fillStyle = beam;
        var sgn = x < W / 2 ? 1 : -1;
        c.beginPath(); c.moveTo(x - 26, y - 12); c.lineTo(x + 26, y - 12); c.lineTo(x + sgn * 180, y + 280); c.lineTo(x + sgn * 60, y + 280); c.closePath(); c.fill();
        c.restore();
      }
      function drawWorldPoly(c, pts, close) {
        c.beginPath();
        for (var i = 0; i < pts.length; i++) {
          var p = proj(pts[i][0], pts[i][1], 0);
          if (i === 0) c.moveTo(p.x, p.y); else c.lineTo(p.x, p.y);
        }
        if (close) c.closePath();
        c.stroke();
      }
      function buildBackground() {
        var cv = document.createElement('canvas');
        cv.width = W; cv.height = H;
        var c = cv.getContext('2d');
        var i, j;

        // ── 밤하늘
        var sky = c.createLinearGradient(0, 0, 0, 250);
        sky.addColorStop(0, '#040920'); sky.addColorStop(0.5, '#0c1848'); sky.addColorStop(1, '#1a3485');
        c.fillStyle = sky; c.fillRect(0, 0, W, 250);
        for (i = 0; i < 70; i++) {
          var stx = rnd(i * 13 + 2) * W, sty = rnd(i * 17 + 5) * 120;
          c.globalAlpha = 0.4 + rnd(i * 7) * 0.6; c.fillStyle = '#dfe8ff';
          c.fillRect(stx, sty, 1.5, 1.5);
        }
        c.globalAlpha = 1;

        // ── 지붕
        var roof = c.createLinearGradient(0, 0, 0, 50);
        roof.addColorStop(0, '#070d28'); roof.addColorStop(0.7, '#152258'); roof.addColorStop(1, '#2a3f8c');
        c.fillStyle = roof; c.fillRect(0, 0, W, 46);
        c.fillStyle = 'rgba(130,170,255,.35)'; c.fillRect(0, 44, W, 3);
        // 지붕 조명 줄
        for (i = 0; i < 16; i++) {
          c.fillStyle = 'rgba(255,240,180,.55)';
          c.beginPath(); c.arc(40 + i * 58, 41, 2.2, 0, Math.PI * 2); c.fill();
        }

        // ── 관중석(원형으로 살짝 휘어지는 2층 구조)
        var bowl = c.createLinearGradient(0, 46, 0, 234);
        bowl.addColorStop(0, '#0b1438'); bowl.addColorStop(0.55, '#131f4e'); bowl.addColorStop(1, '#1b2a63');
        c.fillStyle = bowl;
        c.beginPath(); c.moveTo(0, 48); c.quadraticCurveTo(W / 2, 38, W, 48); c.lineTo(W, 234); c.lineTo(0, 234); c.closePath(); c.fill();

        // 관중
        var cols = ['#ff6b6b', '#ffd166', '#7df3ff', '#c08bff', '#7dff9a', '#ffffff', '#ff9f5a', '#5ab0ff'];
        var rows = 11;
        for (j = 0; j < rows; j++) {
          var v = j / (rows - 1);
          var baseY = 64 + v * 148;
          var rad = 1.35 + v * 1.55;
          var step = 9 + v * 3.4;
          var sag = 5 + v * 17;
          for (var x = 4; x < W; x += step) {
            var dx = (x - 480) / 480;
            var y = baseY + dx * dx * sag + (rnd(j * 991 + x * 7.3) - 0.5) * 4;
            if (rnd(j * 131 + x * 3.1) < 0.16) continue;
            var jx = x + (rnd(x + j * 7) - 0.5) * step * 0.55;
            c.globalAlpha = 0.78;
            c.fillStyle = cols[Math.floor(rnd(j * 57 + x * 1.7) * cols.length)];
            c.beginPath(); c.arc(jx, y, rad, 0, Math.PI * 2); c.fill();
            c.globalAlpha = 0.55; c.fillStyle = '#f1c9a5';
            c.beginPath(); c.arc(jx, y - rad * 0.95, rad * 0.6, 0, Math.PI * 2); c.fill();
          }
        }
        c.globalAlpha = 1;

        // 층 구분 레일
        c.strokeStyle = 'rgba(0,0,0,.34)'; c.lineWidth = 2;
        for (j = 1; j < 5; j++) {
          var ry = 62 + j * 34;
          c.beginPath(); c.moveTo(0, ry); c.quadraticCurveTo(W / 2, ry - 8, W, ry); c.stroke();
        }
        // 계단 통로
        c.strokeStyle = 'rgba(210,225,255,.10)'; c.lineWidth = 10;
        var aisles = [200, 380, 580, 760];
        for (i = 0; i < aisles.length; i++) {
          c.beginPath(); c.moveTo(aisles[i], 56); c.lineTo(aisles[i] + (aisles[i] < 480 ? -26 : 26), 216); c.stroke();
        }
        // 관중석 앞벽
        c.fillStyle = '#0a1230'; c.fillRect(0, 214, W, 20);
        var led = c.createLinearGradient(0, 214, 0, 226);
        led.addColorStop(0, 'rgba(80,200,255,.45)'); led.addColorStop(0.5, 'rgba(255,226,122,.8)'); led.addColorStop(1, 'rgba(80,200,255,.35)');
        c.fillStyle = led; c.fillRect(0, 217, W, 4);

        // ── 조명탑
        drawFloodlight(c, 118, 24);
        drawFloodlight(c, 842, 24);

        // ── 골 뒤 광고판 (원근 투영)
        var gyB = GOAL_Y - 56;
        var boards = ['#ff5c7a', '#2f6fe0', '#ffc83d', '#22b573', '#8f6bff', '#ff8a3d', '#e63950', '#1f8fd6'];
        var labels = ['동구 아케이드', 'DONG-GU ARCADE', 'GOAL!!', '프리킥 커브슛', 'FREE KICK', '커브슛!', '동구 아케이드', 'TOP CORNER'];
        var bw = 62, bx0 = GOAL_CX - bw * 4;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        for (i = 0; i < 8; i++) {
          var gx0 = bx0 + i * bw, gx1 = gx0 + bw;
          var p0 = proj(gx0, gyB, 0), p1 = proj(gx1, gyB, 0);
          var pt0 = proj(gx0, gyB, 18), pt1 = proj(gx1, gyB, 18);
          c.fillStyle = boards[i % boards.length];
          c.beginPath(); c.moveTo(p0.x, p0.y); c.lineTo(p1.x, p1.y); c.lineTo(pt1.x, pt1.y); c.lineTo(pt0.x, pt0.y); c.closePath(); c.fill();
          c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 1.5; c.stroke();
          c.fillStyle = 'rgba(255,255,255,.94)';
          c.font = '900 8px ' + FONT;
          c.save();
          c.beginPath(); c.moveTo(p0.x, p0.y); c.lineTo(p1.x, p1.y); c.lineTo(pt1.x, pt1.y); c.lineTo(pt0.x, pt0.y); c.closePath(); c.clip();
          c.fillText(labels[i % labels.length], (p0.x + p1.x) / 2, (p0.y + pt0.y) / 2 + 0.5);
          c.restore();
        }

        // ── 잔디 (광고판 아래 끝에 맞춰 시작 높이를 잡는다 — 골대가 멀어진 만큼 위로)
        var gLine = proj(480, GOAL_Y, 0).y;
        var gTop = Math.min(240, Math.round(proj(480, GOAL_Y - 56, 0).y));
        var pg = c.createLinearGradient(0, gTop, 0, H);
        pg.addColorStop(0, '#2e9b62'); pg.addColorStop(0.35, '#39b877'); pg.addColorStop(1, '#1f7f4c');
        c.fillStyle = pg; c.fillRect(0, gTop, W, H - gTop);
        // 골 밖(뒤) 어둡게
        c.fillStyle = 'rgba(4,20,12,.35)'; c.fillRect(0, gTop, W, Math.max(0, gLine - gTop - 1));
        // 잔디 줄무늬 (원근)
        var gy, bi;
        for (gy = GOAL_Y, bi = 0; gy < S.spot.y + 70; gy += 24, bi++) {
          if (bi % 2 === 0) continue;
          var y0 = proj(480, gy, 0).y, y1 = proj(480, gy + 24, 0).y;
          c.fillStyle = 'rgba(255,255,255,.065)';
          c.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0));
        }
        // 경기장 라인
        c.strokeStyle = 'rgba(240,255,248,.85)'; c.lineWidth = 2.6; c.lineJoin = 'round';
        c.beginPath(); c.moveTo(0, gLine); c.lineTo(W, gLine); c.stroke();
        // 6야드 박스
        drawWorldPoly(c, [[480 - 105, GOAL_Y], [480 - 105, GOAL_Y + 68], [480 + 105, GOAL_Y + 68], [480 + 105, GOAL_Y]], false);
        // 페널티 박스
        drawWorldPoly(c, [[480 - 220, GOAL_Y], [480 - 220, GOAL_Y + 182], [480 + 220, GOAL_Y + 182], [480 + 220, GOAL_Y]], false);
        // 페널티 스팟 + 아크
        var ps = proj(480, GOAL_Y + 142, 0);
        c.fillStyle = 'rgba(240,255,248,.9)';
        c.beginPath(); c.ellipse(ps.x, ps.y, 4.2 * ps.s / 1.28, 2.2 * ps.s / 1.28, 0, 0, Math.PI * 2); c.fill();
        var arcPts = [];
        for (i = 0; i <= 18; i++) {
          var ang = Math.PI * (30 + (120 * i / 18)) / 180;
          arcPts.push([480 + Math.cos(ang) * 70, GOAL_Y + 142 + Math.sin(ang) * 70]);
        }
        drawWorldPoly(c, arcPts, false);

        // 가장자리 비네트
        var vg = c.createRadialGradient(W / 2, H * 0.52, 220, W / 2, H * 0.52, 620);
        vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(2,6,24,.5)');
        c.fillStyle = vg; c.fillRect(0, 0, W, H);
        return cv;
      }

      /* ── 그리기: 골대(3D 그물망 · 포스트 · 크로스바) ── */
      function drawPost3D(c, x, y0, y1, w) {
        var g = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
        g.addColorStop(0, '#aebbe0'); g.addColorStop(0.35, '#ffffff'); g.addColorStop(0.6, '#f4f7ff'); g.addColorStop(1, '#8f9cc6');
        c.fillStyle = g;
        rr(c, x - w / 2, y1 - 2, w, y0 - y1 + 4, w / 2); c.fill();
        c.strokeStyle = 'rgba(20,28,80,.6)'; c.lineWidth = 1.6; c.stroke();
      }
      function drawGoal(c) {
        var t = S.time, amp = S.netShake * 5;
        var gyF = GOAL_Y, gyB = GOAL_Y - 64;
        var fl = proj(GOAL_X0, gyF, 0), fr = proj(GOAL_X1, gyF, 0);
        var flt = proj(GOAL_X0, gyF, CROSS_H), frt = proj(GOAL_X1, gyF, CROSS_H);
        var bl = proj(GOAL_X0, gyB, 0), br = proj(GOAL_X1, gyB, 0);
        var blt = proj(GOAL_X0, gyB, CROSS_H), brt = proj(GOAL_X1, gyB, CROSS_H);
        // 골라인 그림자
        c.fillStyle = 'rgba(0,0,0,.22)';
        c.beginPath(); c.ellipse((fl.x + fr.x) / 2, fl.y + 4, (fr.x - fl.x) / 2 + 10, 7, 0, 0, Math.PI * 2); c.fill();
        // 뒤 그물판
        quadMesh(c, [bl, br, brt, blt], 18, 9, 'rgba(255,255,255,.36)', 'rgba(6,12,40,.42)', amp, t, 0.6);
        // 옆 그물판
        quadMesh(c, [fl, bl, blt, flt], 5, 9, 'rgba(255,255,255,.30)', 'rgba(6,12,40,.20)', amp, t, 0.4);
        quadMesh(c, [br, fr, frt, brt], 5, 9, 'rgba(255,255,255,.30)', 'rgba(6,12,40,.20)', amp, t, 0.4);
        // 위 그물판
        quadMesh(c, [flt, frt, brt, blt], 18, 5, 'rgba(255,255,255,.26)', 'rgba(6,12,40,.12)', amp, t, 0.3);
        // 뒤 프레임
        c.strokeStyle = 'rgba(215,230,255,.72)'; c.lineWidth = 2.4; c.lineCap = 'round'; c.lineJoin = 'round';
        c.beginPath();
        c.moveTo(blt.x, blt.y); c.lineTo(brt.x, brt.y);
        c.moveTo(bl.x, bl.y); c.lineTo(blt.x, blt.y);
        c.moveTo(br.x, br.y); c.lineTo(brt.x, brt.y);
        c.stroke();
        // 앞 포스트
        drawPost3D(c, fl.x, fl.y, flt.y, 9);
        drawPost3D(c, fr.x, fr.y, frt.y, 9);
        // 크로스바
        var bg = c.createLinearGradient(0, flt.y - 7, 0, flt.y + 7);
        bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.55, '#eef3ff'); bg.addColorStop(1, '#9aa8cf');
        c.fillStyle = bg;
        rr(c, flt.x - 7, flt.y - 6, frt.x - flt.x + 14, 12, 6); c.fill();
        c.strokeStyle = 'rgba(20,28,80,.6)'; c.lineWidth = 1.6; c.stroke();
        // 포스트 하이라이트
        c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(fl.x - 1.5, flt.y + 10); c.lineTo(fl.x - 1.5, fl.y - 14); c.moveTo(fr.x - 1.5, frt.y + 10); c.lineTo(fr.x - 1.5, fr.y - 14); c.stroke();
      }

      /* ── 그리기: 골키퍼(작고 아담한 비율 · 준비/다이빙/선방 자세 · 라운드별 상대 유니폼 색) ── */
      function drawKeeperArm(c, sx, sy, a, e, side, save, pal) {
        var a2 = a + e;
        var ex = sx + Math.sin(a) * 16, ey = sy + Math.cos(a) * 16;
        var wx = ex + Math.sin(a2) * 15, wy = ey + Math.cos(a2) * 15;
        c.lineCap = 'round';
        c.strokeStyle = pal.sleeve; c.lineWidth = 9;
        c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + Math.sin(a) * 8, sy + Math.cos(a) * 8); c.stroke();
        c.strokeStyle = '#f0c39a'; c.lineWidth = 6.2;
        c.beginPath(); c.moveTo(sx + Math.sin(a) * 8, sy + Math.cos(a) * 8); c.lineTo(ex, ey); c.lineTo(wx, wy); c.stroke();
        // 글러브
        if (save > 0.02) {
          c.save();
          c.globalAlpha = Math.min(1, save * 1.2);
          c.fillStyle = 'rgba(125,243,255,.35)';
          c.beginPath(); c.arc(wx, wy, 11 + (1 - save) * 8, 0, Math.PI * 2); c.fill();
          c.restore();
        }
        c.fillStyle = '#f7faff'; c.strokeStyle = '#2f6fe0'; c.lineWidth = 1.8;
        c.beginPath(); c.arc(wx, wy, 6.6, 0, Math.PI * 2); c.fill(); c.stroke();
        c.fillStyle = '#2f6fe0';
        c.beginPath(); c.arc(wx + Math.sin(a2) * 1.4, wy + Math.cos(a2) * 1.4, 2.6, 0, Math.PI * 2); c.fill();
      }
      function drawKeeperFigure(c, k) {
        var pal = k.pal || PLAYER_KEEPER_PAL;
        var lean = k.leanAmt, dive = Math.abs(lean), save = k.saveAnim;
        c.lineCap = 'round'; c.lineJoin = 'round';
        // 다리(살짝 굽힌 준비 자세)
        c.strokeStyle = pal.shorts; c.lineWidth = 8.5;
        c.beginPath(); c.moveTo(-6, -45); c.lineTo(-9.5, -23); c.moveTo(6, -45); c.lineTo(9.5, -23); c.stroke();
        c.strokeStyle = pal.sock; c.lineWidth = 6.8;
        c.beginPath(); c.moveTo(-9.5, -24); c.lineTo(-10.5, -6); c.moveTo(9.5, -24); c.lineTo(10.5, -6); c.stroke();
        c.strokeStyle = '#1c2258'; c.lineWidth = 6.9;
        c.beginPath(); c.moveTo(-9.9, -15); c.lineTo(-10.1, -12); c.moveTo(9.9, -15); c.lineTo(10.1, -12); c.stroke();
        // 축구화
        c.fillStyle = '#111633';
        rr(c, -17, -7, 13, 8, 3.5); c.fill(); rr(c, 4, -7, 13, 8, 3.5); c.fill();
        c.fillStyle = '#ffd23d'; c.fillRect(-15, -1.5, 9, 2); c.fillRect(6, -1.5, 9, 2);
        // 반바지
        c.fillStyle = pal.shorts; rr(c, -13.5, -52, 27, 17, 6); c.fill();
        c.fillStyle = pal.trim; c.fillRect(-13.5, -51, 3, 14); c.fillRect(10.5, -51, 3, 14); c.fill();
        // 팔 자세(높은 다이빙이면 양손을 위로 뻗는다)
        var aL, eL, aR, eR;
        if (save > 0.02) { aL = -2.35; eL = -0.15; aR = 2.35; eR = 0.15; }
        else if (k.highDive) { aL = -2.25; eL = -0.15; aR = 2.25; eR = 0.15; }
        else if (lean < -0.12) { aL = -1.15 - dive * 1.25; eL = -0.12; aR = 0.95 + dive * 0.15; eR = 0.45; }
        else if (lean > 0.12) { aR = 1.15 + dive * 1.25; eR = 0.12; aL = -0.95 - dive * 0.15; eL = -0.45; }
        else { aL = -1.05; eL = -0.4; aR = 1.05; eR = 0.4; }
        drawKeeperArm(c, -14, -83, aL, eL, -1, save, pal);
        drawKeeperArm(c, 14, -83, aR, eR, 1, save, pal);
        // 상의(상대 팀 컬러)
        var jg = c.createLinearGradient(0, -92, 0, -48);
        jg.addColorStop(0, pal.light); jg.addColorStop(0.55, pal.main); jg.addColorStop(1, pal.dark);
        c.fillStyle = jg;
        c.beginPath();
        c.moveTo(-12, -48); c.lineTo(-16, -80); c.quadraticCurveTo(-16, -90, -8, -91);
        c.lineTo(8, -91); c.quadraticCurveTo(16, -90, 16, -80); c.lineTo(12, -48);
        c.quadraticCurveTo(0, -45, -12, -48); c.closePath(); c.fill();
        c.strokeStyle = 'rgba(16,24,70,.55)'; c.lineWidth = 1.6; c.stroke();
        // 목 깃
        c.fillStyle = pal.shorts; c.beginPath(); c.ellipse(0, -90, 6.5, 2.6, 0, 0, Math.PI * 2); c.fill();
        // 옆 라인
        c.strokeStyle = 'rgba(18,32,82,.45)'; c.lineWidth = 1.6;
        c.beginPath(); c.moveTo(-12.5, -52); c.lineTo(-14.5, -82); c.moveTo(12.5, -52); c.lineTo(14.5, -82); c.stroke();
        // 등번호 1
        c.fillStyle = pal.num || '#122052'; c.font = '900 17px ' + FONT;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('1', 0, -67);
        // 머리
        c.fillStyle = '#f0c39a'; rr(c, -4, -97, 8, 8, 3); c.fill();
        c.beginPath(); c.arc(0, -104, 8.8, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(60,40,30,.35)'; c.lineWidth = 1; c.stroke();
        // 머리카락
        c.fillStyle = '#2a2138';
        c.beginPath(); c.arc(0, -105.5, 9, Math.PI * 1.02, Math.PI * 1.98); c.quadraticCurveTo(4, -109, -9, -103); c.closePath(); c.fill();
        // 눈썹·눈·입
        c.fillStyle = '#1a1c3a';
        c.beginPath(); c.arc(-3.2, -103.5, 1.3, 0, Math.PI * 2); c.arc(3.2, -103.5, 1.3, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#1a1c3a'; c.lineWidth = 1.1;
        c.beginPath(); c.moveTo(-5.2, -106.2); c.lineTo(-1.8, -105.5); c.moveTo(5.2, -106.2); c.lineTo(1.8, -105.5); c.stroke();
        c.beginPath(); c.moveTo(-1.8, -99.5); c.lineTo(1.8, -99.5); c.stroke();
        // 선방 이펙트
        if (save > 0.02) {
          c.save();
          c.strokeStyle = 'rgba(125,243,255,' + Math.min(1, save).toFixed(2) + ')';
          c.lineWidth = 3.4; c.lineCap = 'round';
          for (var i = 0; i < 6; i++) {
            var a = i * Math.PI / 3 + 0.3;
            var r0 = 30 + (1 - save) * 16, r1 = r0 + 12;
            c.beginPath(); c.moveTo(Math.cos(a) * r0, -62 + Math.sin(a) * r0);
            c.lineTo(Math.cos(a) * r1, -62 + Math.sin(a) * r1); c.stroke();
          }
          c.restore();
        }
      }
      function drawKeeper(c) {
        var k = S.keeper;
        var p = proj(k.x, GOAL_Y + 7, 0);
        var ks = KEEPER_SCALE * (p.s / 1.296);
        c.save();
        c.fillStyle = 'rgba(0,0,0,.34)';
        c.beginPath(); c.ellipse(p.x, p.y + 2, 27, 6.6, 0, 0, Math.PI * 2); c.fill();
        c.translate(p.x, p.y);
        c.translate(0, -Math.min(12, Math.abs(k.leanAmt) * 10));
        c.rotate(k.leanAmt * 0.62);
        c.scale(ks, ks);
        drawKeeperFigure(c, k);
        c.restore();
      }
      /* 골키퍼 시점(내 수비): 골문 정면에서 크게 보이는 내 골키퍼 — 좌우 이동·다이빙 회전 */
      function drawGKeeper(c) {
        var g = S.gkk;
        if (!g) return;
        var ep = g.diving ? easeOut(clamp(g.t / g.dur, 0, 1)) : 0;
        var offW = g.diving ? (g.dir || 0) * 104 * ep : 0;      // 판정 범위(gkReach)와 똑같은 월드 이동량
        var p = projGK(g.x + offW, GOAL_Y + 7, 0);
        var p0 = projGK(g.x, GOAL_Y + 7, 0);
        var ks = 1.72 * (p.s / 2.55);
        c.save();
        // 그림자: 다이빙하면 몸이 뜨므로 원래 자리에 약해지며 남는다
        c.fillStyle = 'rgba(0,0,0,' + (0.36 - 0.14 * ep).toFixed(2) + ')';
        c.beginPath(); c.ellipse(p0.x, p0.y + 3, 52 - 10 * ep, 12 - 2 * ep, 0, 0, Math.PI * 2); c.fill();
        c.translate(p.x, p.y);
        if (g.diving) {
          c.translate(0, -(g.high ? 44 : 16) * ep);
          c.rotate(((g.dir || 0) * 1.05 + (g.high ? 0 : (g.dir || 0) * 0.16)) * ep);
        } else {
          // 준비 자세: 살짝 웅크리며 좌우로 몸을 기울인다
          var idle = Math.sin(S.time * 3.2) * 0.05 + g.move * 0.10;
          c.translate(0, -Math.abs(g.move) * 4);
          c.rotate(idle);
        }
        c.scale(ks, ks);
        drawKeeperFigure(c, { leanAmt: g.diving ? (g.dir || 0) : 0, saveAnim: g.saveAnim, highDive: g.diving && g.high, pal: PLAYER_KEEPER_PAL });
        c.restore();
        // 잡기(캐치)한 공이 글러브에 붙어 있다
        if (S.ball.caught) {
          var bs = gkBallScreen(S.ball);
          drawSoccerBall(c, bs.x, bs.y, Math.max(16, bs.R * 0.72), S.ball.q);
        }
      }

      /* ── 그리기: 수비벽(등번호·팔·점프 자세) ── */
      function wallJumpOffset(t) {
        var w = S.wall;
        if (!w.jump) return 0;
        var u = (t - w.jumpStart) / w.jumpDur;
        if (u <= 0 || u >= 1) return 0;
        return w.jumpH * Math.sin(Math.PI * u);
      }
      function drawWallFigure(c, idx, jumping, t, pal) {
        var bend = jumping ? 5 : 0;
        pal = pal || S.pal;
        c.lineCap = 'round'; c.lineJoin = 'round';
        // 다리
        c.strokeStyle = pal.shorts; c.lineWidth = 10;
        c.beginPath(); c.moveTo(-6, -42); c.lineTo(-7, -27); c.moveTo(6, -42); c.lineTo(7, -27); c.stroke();
        c.strokeStyle = pal.sock; c.lineWidth = 7.5;
        c.beginPath(); c.moveTo(-7, -28); c.lineTo(-9, -7 + bend * 0.6); c.moveTo(7, -28); c.lineTo(9, -7 + bend * 0.6); c.stroke();
        c.strokeStyle = '#ffffff'; c.lineWidth = 7.6;
        c.beginPath(); c.moveTo(-7.8, -19); c.lineTo(-8.1, -16); c.moveTo(7.8, -19); c.lineTo(8.1, -16); c.stroke();
        // 축구화
        c.fillStyle = '#12142e';
        rr(c, -15, -7, 12, 7.5, 3.2); c.fill(); rr(c, 3, -7, 12, 7.5, 3.2); c.fill();
        c.fillStyle = 'rgba(255,255,255,.8)'; c.fillRect(-13.5, -1.5, 9, 1.6); c.fillRect(4.5, -1.5, 9, 1.6);
        // 반바지
        c.fillStyle = pal.shorts; rr(c, -13, -50, 26, 16, 5); c.fill();
        // 상의(라운드별 상대 팀 컬러 수비팀)
        var jg = c.createLinearGradient(0, -90, 0, -46);
        jg.addColorStop(0, pal.light); jg.addColorStop(0.55, pal.main); jg.addColorStop(1, pal.dark);
        c.fillStyle = jg;
        c.beginPath();
        c.moveTo(-12, -47); c.lineTo(-16, -80); c.quadraticCurveTo(-16, -89, -8, -90); c.lineTo(8, -90);
        c.quadraticCurveTo(16, -89, 16, -80); c.lineTo(12, -47); c.quadraticCurveTo(0, -44, -12, -47); c.closePath(); c.fill();
        c.strokeStyle = 'rgba(20,20,60,.5)'; c.lineWidth = 1.5; c.stroke();
        // 옆줄
        c.fillStyle = pal.trim;
        c.beginPath(); c.moveTo(-15.5, -58); c.lineTo(-17.5, -80); c.lineTo(-15, -84); c.lineTo(-13, -58); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(15.5, -58); c.lineTo(17.5, -80); c.lineTo(15, -84); c.lineTo(13, -58); c.closePath(); c.fill();
        // 등번호
        c.fillStyle = pal.num || 'rgba(255,255,255,.95)'; c.font = '900 15px ' + FONT;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(String(idx + 2), 0, -64);
        // 팔
        if (jumping) {
          c.strokeStyle = pal.main; c.lineWidth = 8;
          c.beginPath(); c.moveTo(-14, -82); c.lineTo(-17, -98); c.moveTo(14, -82); c.lineTo(17, -98); c.stroke();
          c.strokeStyle = '#f0c39a'; c.lineWidth = 6;
          c.beginPath(); c.moveTo(-17, -98); c.lineTo(-18, -110); c.moveTo(17, -98); c.lineTo(18, -110); c.stroke();
          c.fillStyle = '#f0c39a';
          c.beginPath(); c.arc(-18, -112, 4.6, 0, Math.PI * 2); c.arc(18, -112, 4.6, 0, Math.PI * 2); c.fill();
        } else {
          c.strokeStyle = pal.main; c.lineWidth = 8;
          c.beginPath(); c.moveTo(-14, -82); c.lineTo(-16, -68); c.moveTo(14, -82); c.lineTo(16, -68); c.stroke();
          c.strokeStyle = '#f0c39a'; c.lineWidth = 6;
          c.beginPath(); c.moveTo(-16, -68); c.lineTo(-12, -54); c.moveTo(16, -68); c.lineTo(12, -54); c.stroke();
        }
        // 머리(뒷모습)
        c.fillStyle = '#f0c39a'; rr(c, -4, -95, 8, 7, 3); c.fill();
        c.beginPath(); c.arc(0, -102, 8.4, 0, Math.PI * 2); c.fill();
        var hairCols = ['#2a2138', '#3a2a1e', '#1c1c28', '#4a3320', '#262233'];
        c.fillStyle = hairCols[idx % hairCols.length];
        var st = idx % 4;
        if (st === 3) {
          c.beginPath(); c.arc(0, -103, 8.8, Math.PI, Math.PI * 2); c.fill();
          c.fillStyle = '#ffffff'; c.fillRect(-8.8, -103.5, 17.6, 3.2);
        } else if (st === 2) {
          for (var q = 0; q < 6; q++) {
            var ang = Math.PI + q * Math.PI / 5;
            c.beginPath(); c.arc(Math.cos(ang) * 7, -102 + Math.sin(ang) * 6, 4, 0, Math.PI * 2); c.fill();
          }
        } else if (st === 1) {
          c.beginPath(); c.arc(0, -102.8, 8.0, Math.PI * 0.98, Math.PI * 2.02); c.fill();
        } else {
          c.beginPath(); c.arc(0, -103, 8.9, Math.PI * 0.94, Math.PI * 2.06); c.closePath(); c.fill();
          c.fillStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.arc(-2, -105, 4, 0, Math.PI * 2); c.fill();
        }
      }
      function drawWall(c) {
        var w = S.wall;
        if (!w || w.n <= 0) return;
        var j = (S.phase === 'flight') ? wallJumpOffset(S.shotTime) : 0;
        for (var i = 0; i < w.n; i++) {
          var pxw = w.cx + (i - (w.n - 1) / 2) * 20;
          var p = proj(pxw, w.y, 0);
          var lift = j * p.s;
          var ws = 1.2 * (p.s / 2.42);
          c.save();
          c.fillStyle = 'rgba(0,0,0,.32)';
          c.beginPath(); c.ellipse(p.x, p.y + 3, 20 * ws / 1.2, 5.2 * ws / 1.2, 0, 0, Math.PI * 2); c.fill();
          c.restore();
          c.save();
          c.translate(p.x, p.y - lift);
          c.scale(ws, ws);
          drawWallFigure(c, i, j > 2, S.time, S.pal);
          c.restore();
        }
      }

      /* ══════════════════════════════════════════════════════════════
         골키퍼 시점(내 수비 턴) — 골문 정면 배경 · 골대 · AI 키커 · 내 골키퍼
         ══════════════════════════════════════════════════════════════ */
      var bgGKCanvas = null;
      function gkPoly(c, pts, close) {
        c.beginPath();
        for (var i = 0; i < pts.length; i++) {
          var p = projGK(pts[i][0], pts[i][1], pts[i][2] || 0);
          if (i === 0) c.moveTo(p.x, p.y); else c.lineTo(p.x, p.y);
        }
        if (close) c.closePath();
      }
      function buildGKBackground() {
        var cv = document.createElement('canvas');
        cv.width = W; cv.height = H;
        var c = cv.getContext('2d');
        var i, j;
        // 밤하늘
        var sky = c.createLinearGradient(0, 0, 0, 190);
        sky.addColorStop(0, '#040920'); sky.addColorStop(0.55, '#0c1848'); sky.addColorStop(1, '#1a3485');
        c.fillStyle = sky; c.fillRect(0, 0, W, 200);
        for (i = 0; i < 60; i++) {
          var stx = rnd(i * 13 + 2) * W, sty = rnd(i * 17 + 5) * 120;
          c.globalAlpha = 0.4 + rnd(i * 7) * 0.6; c.fillStyle = '#dfe8ff';
          c.fillRect(stx, sty, 1.5, 1.5);
        }
        c.globalAlpha = 1;
        // 지붕
        var roof = c.createLinearGradient(0, 0, 0, 46);
        roof.addColorStop(0, '#070d28'); roof.addColorStop(0.7, '#152258'); roof.addColorStop(1, '#2a3f8c');
        c.fillStyle = roof; c.fillRect(0, 0, W, 44);
        c.fillStyle = 'rgba(130,170,255,.35)'; c.fillRect(0, 42, W, 3);
        for (i = 0; i < 16; i++) {
          c.fillStyle = 'rgba(255,240,180,.55)';
          c.beginPath(); c.arc(40 + i * 58, 39, 2.2, 0, Math.PI * 2); c.fill();
        }
        // 맞은편 관중석
        var bowl = c.createLinearGradient(0, 44, 0, 228);
        bowl.addColorStop(0, '#0b1438'); bowl.addColorStop(0.55, '#131f4e'); bowl.addColorStop(1, '#1b2a63');
        c.fillStyle = bowl;
        c.beginPath(); c.moveTo(0, 46); c.quadraticCurveTo(W / 2, 36, W, 46); c.lineTo(W, 228); c.lineTo(0, 228); c.closePath(); c.fill();
        var cols = ['#ff6b6b', '#ffd166', '#7df3ff', '#c08bff', '#7dff9a', '#ffffff', '#ff9f5a', '#5ab0ff'];
        var rows = 10;
        for (j = 0; j < rows; j++) {
          var v = j / (rows - 1);
          var baseY = 64 + v * 138;
          var rad = 1.3 + v * 1.5;
          var step = 9 + v * 3.2;
          var sag = 4 + v * 15;
          for (var x = 4; x < W; x += step) {
            var dx = (x - 480) / 480;
            var y = baseY + dx * dx * sag + (rnd(j * 991 + x * 7.3) - 0.5) * 4;
            if (rnd(j * 131 + x * 3.1) < 0.16) continue;
            var jx = x + (rnd(x + j * 7) - 0.5) * step * 0.55;
            c.globalAlpha = 0.78;
            c.fillStyle = cols[Math.floor(rnd(j * 57 + x * 1.7) * cols.length)];
            c.beginPath(); c.arc(jx, y, rad, 0, Math.PI * 2); c.fill();
            c.globalAlpha = 0.55; c.fillStyle = '#f1c9a5';
            c.beginPath(); c.arc(jx, y - rad * 0.95, rad * 0.6, 0, Math.PI * 2); c.fill();
          }
        }
        c.globalAlpha = 1;
        c.strokeStyle = 'rgba(0,0,0,.34)'; c.lineWidth = 2;
        for (j = 1; j < 5; j++) {
          var ry = 62 + j * 32;
          c.beginPath(); c.moveTo(0, ry); c.quadraticCurveTo(W / 2, ry - 7, W, ry); c.stroke();
        }
        c.strokeStyle = 'rgba(210,225,255,.10)'; c.lineWidth = 10;
        var aisles = [200, 380, 580, 760];
        for (i = 0; i < aisles.length; i++) {
          c.beginPath(); c.moveTo(aisles[i], 54); c.lineTo(aisles[i] + (aisles[i] < 480 ? -24 : 24), 212); c.stroke();
        }
        // 관중석 앞벽 + 광고판
        c.fillStyle = '#0a1230'; c.fillRect(0, 210, W, 32);
        var boards = ['#ff5c7a', '#2f6fe0', '#ffc83d', '#22b573', '#8f6bff', '#ff8a3d', '#e63950', '#1f8fd6'];
        var labels = ['동구 아케이드', 'DONG-GU ARCADE', 'GOAL!!', '프리킥 커브슛', 'FREE KICK', '커브슛!', '동구 아케이드', 'TOP CORNER'];
        var bw = W / 8;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        for (i = 0; i < 8; i++) {
          c.fillStyle = boards[i]; c.fillRect(i * bw, 214, bw - 2, 22);
          c.fillStyle = 'rgba(255,255,255,.94)'; c.font = '900 10px ' + FONT;
          c.fillText(labels[i], i * bw + bw / 2, 225.5);
        }
        // 조명탑
        drawFloodlight(c, 118, 24);
        drawFloodlight(c, 842, 24);
        // 잔디
        var top = 234;
        var pg = c.createLinearGradient(0, top, 0, H);
        pg.addColorStop(0, '#2e9b62'); pg.addColorStop(0.35, '#39b877'); pg.addColorStop(1, '#1e7d4a');
        c.fillStyle = pg; c.fillRect(0, top, W, H - top);
        // 잔디 줄무늬(골라인에서 멀어질수록 좁아지는 원근)
        for (var gy = GOAL_Y, bi = 0; gy < GOAL_Y + 1100; gy += 54, bi++) {
          if (bi % 2 === 0) continue;
          var q0 = projGK(-1400, gy, 0), q1 = projGK(1400, gy, 0), q2 = projGK(1400, gy + 54, 0), q3 = projGK(-1400, gy + 54, 0);
          c.fillStyle = 'rgba(255,255,255,.055)';
          c.beginPath(); c.moveTo(q0.x, q0.y); c.lineTo(q1.x, q1.y); c.lineTo(q2.x, q2.y); c.lineTo(q3.x, q3.y); c.closePath(); c.fill();
        }
        // 경기장 라인
        c.strokeStyle = 'rgba(240,255,248,.82)'; c.lineWidth = 2.4; c.lineJoin = 'round';
        var gl = projGK(GOAL_CX, GOAL_Y, 0).y;
        c.beginPath(); c.moveTo(0, gl); c.lineTo(W, gl); c.stroke();
        // 6야드 박스
        gkPoly(c, [[GOAL_CX - 105, GOAL_Y], [GOAL_CX - 105, GOAL_Y + 68], [GOAL_CX + 105, GOAL_Y + 68], [GOAL_CX + 105, GOAL_Y]], false); c.stroke();
        // 페널티 박스
        gkPoly(c, [[GOAL_CX - 220, GOAL_Y], [GOAL_CX - 220, GOAL_Y + 182], [GOAL_CX + 220, GOAL_Y + 182], [GOAL_CX + 220, GOAL_Y]], false); c.stroke();
        // 페널티 스팟 + 아크
        var ps = projGK(GOAL_CX, GOAL_Y + 142, 0);
        c.fillStyle = 'rgba(240,255,248,.9)';
        c.beginPath(); c.ellipse(ps.x, ps.y, 5, 2.4, 0, 0, Math.PI * 2); c.fill();
        var arc = [];
        for (i = 0; i <= 18; i++) {
          var ang = Math.PI * i / 18;
          arc.push([GOAL_CX + Math.cos(ang) * 70, GOAL_Y + 142 + Math.sin(ang) * 70, 0]);
        }
        gkPoly(c, arc, false); c.stroke();
        // 가장자리 비네트
        var vg = c.createRadialGradient(W / 2, H * 0.55, 240, W / 2, H * 0.55, 640);
        vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(2,6,24,.46)');
        c.fillStyle = vg; c.fillRect(0, 0, W, H);
        return cv;
      }
      function drawGKGoalFrame(c) {
        var gy = GOAL_Y;
        var fl = projGK(GOAL_X0, gy, 0), fr = projGK(GOAL_X1, gy, 0);
        var tl = projGK(GOAL_X0, gy, CROSS_H), tr = projGK(GOAL_X1, gy, CROSS_H);
        // 골문 안쪽 옅은 그물망
        c.save();
        c.beginPath(); c.rect(tl.x, tl.y, tr.x - tl.x, fl.y - tl.y); c.clip();
        c.strokeStyle = 'rgba(255,255,255,.075)'; c.lineWidth = 1.2;
        var k2, gx;
        for (gx = GOAL_X0; gx <= GOAL_X1 + 1; gx += 25) {
          var a = projGK(gx, gy, 0), b = projGK(gx, gy, CROSS_H);
          c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
        }
        for (k2 = 0; k2 <= 5; k2++) {
          var h = CROSS_H * k2 / 5;
          var a2 = projGK(GOAL_X0, gy, h), b2 = projGK(GOAL_X1, gy, h);
          c.beginPath(); c.moveTo(a2.x, a2.y); c.lineTo(b2.x, b2.y); c.stroke();
        }
        c.restore();
        // 포스트 + 크로스바
        drawPost3D(c, fl.x, fl.y, tl.y, 15);
        drawPost3D(c, fr.x, fr.y, tr.y, 15);
        var bg = c.createLinearGradient(0, tl.y - 9, 0, tl.y + 9);
        bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.55, '#eef3ff'); bg.addColorStop(1, '#9aa8cf');
        c.fillStyle = bg; rr(c, tl.x - 10, tl.y - 9, tr.x - tl.x + 20, 17, 8); c.fill();
        c.strokeStyle = 'rgba(20,28,80,.6)'; c.lineWidth = 2; c.stroke();
        c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(fl.x - 3, tl.y + 20); c.lineTo(fl.x - 3, fl.y - 22); c.moveTo(fr.x - 3, tr.y + 20); c.lineTo(fr.x - 3, fr.y - 22); c.stroke();
      }
      /* ── 그리기: AI 키커(정면 모습 · 도움닫기→임팩트→팔로스루, 상대 팀 컬러) ── */
      function drawFrontArm(c, sx, sy, side, sw, pal) {
        var a = side * (0.42 + sw * 0.55), b = a + side * 0.35;
        var ex = sx + Math.sin(a) * 12, ey = sy + Math.cos(a) * 12;
        var wx = ex + Math.sin(b) * 12, wy = ey + Math.cos(b) * 12;
        c.strokeStyle = pal.main; c.lineWidth = 8;
        c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex, ey); c.stroke();
        c.strokeStyle = '#e9b88d'; c.lineWidth = 6;
        c.beginPath(); c.moveTo(ex, ey); c.lineTo(wx, wy); c.stroke();
        c.fillStyle = '#e9b88d'; c.beginPath(); c.arc(wx, wy, 4, 0, Math.PI * 2); c.fill();
      }
      function drawFrontLeg(c, hx, hy, fx, fy, pal) {
        var kx = (hx + fx) / 2 + (hx < 0 ? -2 : 2), ky = (hy + fy) / 2 - 3;
        var mx = lerp(hx, kx, 0.42), my = lerp(hy, ky, 0.42);
        c.strokeStyle = pal.shorts; c.lineWidth = 12;
        c.beginPath(); c.moveTo(hx, hy); c.lineTo(mx, my); c.stroke();
        c.strokeStyle = '#e9b88d'; c.lineWidth = 8.6;
        c.beginPath(); c.moveTo(mx, my); c.lineTo(kx, ky); c.stroke();
        var sx = lerp(kx, fx, 0.32), sy = lerp(ky, fy, 0.32);
        c.strokeStyle = '#e9b88d'; c.lineWidth = 7.4;
        c.beginPath(); c.moveTo(kx, ky); c.lineTo(sx, sy); c.stroke();
        c.strokeStyle = pal.sock; c.lineWidth = 7.8;
        c.beginPath(); c.moveTo(sx, sy); c.lineTo(fx, fy); c.stroke();
        c.save(); c.translate(fx, fy); c.rotate(clamp((fx - hx) * 0.025, -0.5, 0.5));
        c.fillStyle = '#ffd23d'; c.strokeStyle = '#7a4a00'; c.lineWidth = 1.4;
        c.beginPath(); c.ellipse(0, 2.2, 9.2, 4.8, 0, 0, Math.PI * 2); c.fill(); c.stroke();
        c.restore();
      }
      function drawAIKickerFront(c) {
        var ak = S.aiKick;
        var pal = S.pal;
        var g = projGK(S.spot.x, S.spot.y, 0);
        var sc = g.s * 1.04;
        var t = ak ? ak.t : 0, contact = ak ? ak.contact : GK_RUN_CONTACT;
        var run = clamp(t / contact, 0, 1);
        var ox = 0, legSw = 0, armSw = 0, lean = 0, hop = 0;
        if (!ak) { ox = 34; armSw = 0.15; }
        else if (t < contact) {
          var rp = easeOut(run);
          ox = 34 * (1 - rp);
          legSw = Math.sin(run * Math.PI * 3.2) * 0.8;
          armSw = -legSw * 0.9 + 0.15;
          hop = Math.abs(Math.sin(run * Math.PI * 3.2)) * 4;
          lean = 0.07 * rp;
        } else {
          var ck = easeOut(clamp((t - contact) / 0.10, 0, 1));
          var fol = easeOut(clamp((t - contact - 0.10) / 0.42, 0, 1));
          legSw = lerp(0.8, -1.35, ck);
          armSw = lerp(-0.7, 0.85, ck);
          lean = lerp(0.07, -0.12, ck) + 0.08 * fol;
          hop = Math.sin(Math.PI * clamp(ck * 0.9 + fol * 0.45, 0, 1)) * 5;
          ox = 0;
        }
        // 발밑 그림자
        c.save();
        c.fillStyle = 'rgba(0,0,0,.32)';
        c.beginPath(); c.ellipse(g.x + ox * g.s * 0.9, g.y + 2, 24 * sc, 6.5 * sc, 0, 0, Math.PI * 2); c.fill();
        c.restore();
        c.save();
        c.translate(g.x + ox * g.s, g.y - hop * g.s);
        c.scale(sc, sc);
        c.rotate(lean * 0.5);
        c.lineCap = 'round'; c.lineJoin = 'round';
        var hipY = -48 + Math.abs(legSw) * 1.5;
        // 왼발(지지) · 오른발(차는 발)
        var standSw = -legSw * 0.16;
        drawFrontLeg(c, -6, hipY, -8 + standSw * 6, -4, pal);
        var kfx = 7 + legSw * 9.5;
        var kfy = -4 - Math.max(0, -legSw) * 22 - Math.max(0, legSw) * 12;
        drawFrontLeg(c, 6, hipY, kfx, kfy, pal);
        // 반바지
        c.fillStyle = pal.shorts; rr(c, -12, hipY - 4, 24, 15, 5); c.fill();
        c.fillStyle = pal.trim; c.fillRect(-12, hipY - 3, 3, 12); c.fillRect(9, hipY - 3, 3, 12); c.fill();
        // 상의
        var topY = hipY - 34;
        var jg = c.createLinearGradient(0, topY, 0, hipY);
        jg.addColorStop(0, pal.light); jg.addColorStop(0.5, pal.main); jg.addColorStop(1, pal.dark);
        c.fillStyle = jg;
        c.beginPath();
        c.moveTo(-11, hipY - 1); c.lineTo(-17, topY + 8); c.quadraticCurveTo(-17, topY - 2, -8, topY - 3);
        c.lineTo(8, topY - 3); c.quadraticCurveTo(17, topY - 2, 17, topY + 8); c.lineTo(11, hipY - 1);
        c.quadraticCurveTo(0, hipY + 2, -11, hipY - 1); c.closePath(); c.fill();
        c.strokeStyle = 'rgba(16,24,70,.5)'; c.lineWidth = 1.5; c.stroke();
        c.strokeStyle = pal.trim; c.lineWidth = 2.4;
        c.beginPath(); c.moveTo(-14, hipY - 6); c.lineTo(-15.5, topY + 10); c.moveTo(14, hipY - 6); c.lineTo(15.5, topY + 10); c.stroke();
        c.fillStyle = pal.num || '#ffffff'; c.font = '900 19px ' + FONT;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('9', 0, topY + 18);
        // 팔
        drawFrontArm(c, -15, topY + 8, -1, 0.3 + armSw, pal);
        drawFrontArm(c, 15, topY + 8, 1, 0.3 - armSw, pal);
        // 목·머리(정면)
        var headY = topY - 12;
        c.fillStyle = '#e2ad82'; rr(c, -4, topY - 8, 8, 10, 3); c.fill();
        c.fillStyle = '#f0c39a'; c.beginPath(); c.arc(0, headY, 10, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(60,40,30,.3)'; c.lineWidth = 1; c.stroke();
        c.fillStyle = '#241c30';
        c.beginPath(); c.arc(0, headY - 1.5, 10.2, Math.PI * 1.02, Math.PI * 1.98); c.quadraticCurveTo(3, headY - 8, -6, headY - 5.5); c.closePath(); c.fill();
        c.fillStyle = '#1a1c3a';
        c.beginPath(); c.arc(-3.4, headY + 0.5, 1.35, 0, Math.PI * 2); c.arc(3.4, headY + 0.5, 1.35, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#1a1c3a'; c.lineWidth = 1.1;
        c.beginPath(); c.moveTo(-5.4, headY - 2.4); c.lineTo(-1.8, headY - 1.8); c.moveTo(5.4, headY - 2.4); c.lineTo(1.8, headY - 1.8); c.stroke();
        c.beginPath(); c.moveTo(-2.2, headY + 5); c.lineTo(2.2, headY + 5); c.stroke();
        c.restore();
      }
      function drawGKTrail(c) {
        for (var i = 0; i < S.trail.length; i++) {
          var p = S.trail[i];
          if (p.life <= 0) continue;
          var pp = projGK(p.gx, p.gy, p.h);
          var R = gkBallRadius(pp.d) * 0.5;
          c.globalAlpha = p.life * 0.28; c.fillStyle = '#ffe9a0';
          c.beginPath(); c.arc(pp.x, pp.y - R * 1.5, R * (0.25 + 0.6 * p.life), 0, Math.PI * 2); c.fill();
        }
        c.globalAlpha = 1;
      }
      function drawGKBall(c) {
        var b = S.ball;
        if (b.caught) return;                 // 글러브에 잡힌 공은 골키퍼가 그린다
        if (b.gy > GOAL_Y - 6) {
          var gg = projGK(b.gx, b.gy, 0);
          var R0 = gkBallRadius(gg.d);
          var sh = clamp(1 - b.h / 260, 0.25, 1);
          c.save(); c.globalAlpha = 0.3 * sh; c.fillStyle = '#04180c';
          c.beginPath(); c.ellipse(gg.x, gg.y, R0 * 0.95 * sh, R0 * 0.34 * sh, 0, 0, Math.PI * 2); c.fill(); c.restore();
        }
        var bs = gkBallScreen(b);
        drawSoccerBall(c, bs.x, bs.y, bs.R, b.q);
      }
      /* 골키퍼 시점 안내 칩(좌상단) · 상단 중앙 스코어보드 */
      function drawGKChip(c) {
        if (S.phase !== 'gk_ready' && S.phase !== 'gk_run' && S.phase !== 'gk_flight') return;
        var label = S.phase === 'gk_flight' ? '🧤 막아라! 탭/클릭 = 다이빙' : '🛡️ 골키퍼 차례! ↑/Space·탭 = 다이빙';
        c.save();
        c.font = '900 12px ' + FONT;
        var w = c.measureText(label).width + 26;
        var x = 12, y = 12, h = 30;
        c.fillStyle = 'rgba(8,14,44,.84)';
        rr(c, x, y, w, h, 15); c.fill();
        c.strokeStyle = 'rgba(255,214,110,.85)'; c.lineWidth = 1.6; c.stroke();
        c.fillStyle = '#ffe9a8'; c.textAlign = 'left'; c.textBaseline = 'middle';
        c.fillText(label, x + 13, y + h / 2 + 1);
        c.restore();
      }
      function drawScoreChip(c) {
        if (S.phase === 'power' || S.phase === 'kick' || S.modal || S.phase === 'over') return;
        var roundTxt, scoreTxt;
        if (S.mode === 'practice') {
          roundTxt = '🎯 자유 연습 (승부 없음)';
          scoreTxt = (S.turn === 'defense' ? '🧤 ' : '⚽ ') + '내 골 ' + S.pScore + ' · 상대 골 ' + S.aScore;
        } else {
          roundTxt = '🏆 ' + ROUNDS[S.round].name + ' · ' + ROUNDS[S.round].opp + (S.sudden ? ' · 🔥 서든데스' : '');
          scoreTxt = (S.turn === 'defense' ? '🧤 ' : '⚽ ') + '나 ' + S.pScore + '  :  ' + S.aScore + ' 상대';
        }
        c.save();
        c.font = '900 15px ' + FONT; var w1 = c.measureText(scoreTxt).width;
        c.font = '900 10.5px ' + FONT; var w2 = c.measureText(roundTxt).width;
        var w = clamp(Math.max(w1, w2) + 34, 190, 420);
        var x = (W - w) / 2, y = 10, h = 46;
        c.fillStyle = 'rgba(8,14,44,.86)';
        rr(c, x, y, w, h, 12); c.fill();
        c.strokeStyle = S.sudden ? 'rgba(255,120,140,.95)' : 'rgba(255,214,110,.72)'; c.lineWidth = 1.7; c.stroke();
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '900 10.5px ' + FONT; c.fillStyle = S.sudden ? '#ffb3c0' : '#ffe9a8';
        c.fillText(roundTxt, W / 2, y + 14);
        c.font = '900 16px ' + FONT; c.fillStyle = '#ffffff';
        c.fillText(scoreTxt, W / 2, y + 32);
        c.restore();
      }

      /* ── 그리기: 키커(뒷모습 · 도움닫기/슈팅/세리머니/좌절) ── */
      function kickerAnchor() {
        if (S.kick && S.kick.t < KICK_TOTAL) {
          var u = S.kick.t;
          var gx, gy;
          if (u < 0.16) {
            var mv = easeInOut(u / 0.16);
            gx = lerp(-26, -10.5, mv); gy = lerp(18, 5, mv);
          } else if (u < 0.42) {
            var fol = easeOut((u - 0.20) / 0.22);
            gx = lerp(-10.5, -13, fol); gy = lerp(5, 2, fol);
          } else {
            var st = easeInOut((u - 0.42) / 0.20);
            gx = lerp(-13, -12, st); gy = lerp(2, 4, st);
          }
          return { gx: S.spot.x + gx, gy: S.spot.y + gy };
        }
        if (S.mood) return { gx: S.spot.x - 11, gy: S.spot.y + 5 };
        if (S.phase === 'flight' || S.phase === 'result') return { gx: S.spot.x - 12, gy: S.spot.y + 4 };
        return { gx: S.spot.x - 26, gy: S.spot.y + 18 };
      }
      function kickerMode() {
        if (S.mood) return S.mood.type;            // goal | miss
        if (S.kick) return S.kick.t < KICK_TOTAL ? 'kick' : 'watch';
        if (S.phase === 'flight' || S.phase === 'result') return 'watch';
        return 'windup';
      }
      function poseWindup(p) {
        var br = Math.sin(S.time * 2.1) * 0.6;
        return {
          lean: -0.10 - p * 0.30,
          drop: 3 + p * 5 + br * 0.4,
          headTilt: 0.02 + p * 0.08, headY: 0,
          legL: { hip: -0.09 - p * 0.06, knee: 0.12 + p * 0.22 },
          legR: { hip: 0.24 + p * 0.42, knee: 0.25 + p * 1.95 },
          armL: { s: -0.32 - p * 1.55, e: -0.22 - p * 0.12 },
          armR: { s: 0.32 + p * 0.72, e: 0.22 + p * 0.22 }
        };
      }
      function poseWatch(t) {
        var br = Math.sin(t * 2.1) * 0.6;
        return {
          lean: 0.06, drop: 2 + br * 0.4, headTilt: -0.03, headY: 0,
          legL: { hip: -0.10, knee: 0.12 },
          legR: { hip: 0.12, knee: 0.12 },
          armL: { s: -0.34, e: -0.18 },
          armR: { s: 0.34, e: 0.18 }
        };
      }
      function blendPose(a, b, t) {
        return {
          lean: lerp(a.lean, b.lean, t), drop: lerp(a.drop, b.drop, t),
          headTilt: lerp(a.headTilt, b.headTilt, t), headY: lerp(a.headY, b.headY, t),
          kneel: t > 0.5 ? !!b.kneel : !!a.kneel,
          legL: { hip: lerp(a.legL.hip, b.legL.hip, t), knee: lerp(a.legL.knee, b.legL.knee, t) },
          legR: { hip: lerp(a.legR.hip, b.legR.hip, t), knee: lerp(a.legR.knee, b.legR.knee, t) },
          armL: { s: lerp(a.armL.s, b.armL.s, t), e: lerp(a.armL.e, b.armL.e, t) },
          armR: { s: lerp(a.armR.s, b.armR.s, t), e: lerp(a.armR.e, b.armR.e, t) }
        };
      }
      function poseKick(u) {
        if (u < 0.16) {
          var k = u / 0.16, sw = Math.sin(k * Math.PI * 2);
          return {
            lean: -0.12 + k * 0.10,
            drop: 8 - k * 2,
            headTilt: 0.1 - k * 0.08, headY: 0,
            legL: { hip: -0.12 + sw * 0.35, knee: 0.2 + Math.abs(sw) * 0.5 },
            legR: { hip: 0.62 + sw * 0.06, knee: 2.2 - k * 0.10 },
            armL: { s: -1.75 + sw * 0.45, e: -0.30 },
            armR: { s: 0.95 - sw * 0.45, e: 0.35 }
          };
        }
        if (u < KICK_CONTACT) {
          var k2 = easeIn((u - 0.16) / 0.04);
          return {
            lean: -0.02 + k2 * 0.24,
            drop: 6 - k2 * 3,
            headTilt: 0.02, headY: 0,
            legL: { hip: -0.10, knee: 0.22 },
            legR: { hip: 0.62 - 0.05 * k2, knee: 2.1 - 2.02 * k2 },
            armL: { s: -1.75 + k2 * 0.15, e: -0.25 },
            armR: { s: 0.95 - k2 * 0.2, e: 0.3 }
          };
        }
        if (u < 0.42) {
          var k3 = easeOut((u - KICK_CONTACT) / 0.22);
          return {
            lean: 0.22 + k3 * 0.10,
            drop: 3 + k3 * 2,
            headTilt: 0.05, headY: 0,
            legL: { hip: -0.14 - k3 * 0.06, knee: 0.25 + k3 * 0.1 },
            legR: { hip: 0.57 - 1.05 * k3, knee: 0.08 + 0.85 * k3 },
            armL: { s: -1.6 + k3 * 0.55, e: -0.25 + k3 * 0.1 },
            armR: { s: 0.75 + k3 * 0.2, e: 0.3 }
          };
        }
        var k4 = easeInOut((u - 0.42) / 0.20);
        var a = {
          lean: 0.32, drop: 5, headTilt: 0.05, headY: 0,
          legL: { hip: -0.2, knee: 0.35 }, legR: { hip: -0.48, knee: 0.93 },
          armL: { s: -1.05, e: -0.15 }, armR: { s: 0.95, e: 0.3 }
        };
        return blendPose(a, poseWatch(0), k4);
      }
      function celPose(t) {
        var runDur = 0.28, slideDur = 0.78;
        if (t < runDur) {
          var k = t / runDur;
          var ox = -68 * easeOut(k);
          var sw = Math.sin(k * Math.PI * 2 * 1.5);
          return {
            ox: ox,
            pose: {
              lean: 0.14, drop: 5 + Math.abs(sw) * 3, headTilt: -0.05, headY: 0,
              legL: { hip: -0.1 + sw * 0.55, knee: 0.2 + Math.max(0, sw) * 0.9 },
              legR: { hip: 0.1 - sw * 0.55, knee: 0.2 + Math.max(0, -sw) * 0.9 },
              armL: { s: -0.5 + sw * 0.6, e: -0.9 },
              armR: { s: 0.5 - sw * 0.6, e: 0.9 }
            }
          };
        }
        var s2 = clamp((t - runDur) / slideDur, 0, 1);
        var slide = 165 * (1 - (1 - s2) * (1 - s2));
        ox = -68 - slide;
        var down = easeOut(clamp((t - runDur) / 0.12, 0, 1));
        var sway = s2 >= 1 ? Math.sin(t * 7) * 0.04 : 0;
        return {
          ox: ox,
          pose: {
            lean: -0.10 - 0.06 * down + sway,
            drop: 8 + 38 * down,
            kneel: down > 0.5,
            headTilt: -0.10, headY: 0,
            legL: { hip: -0.26 * down, knee: 0.5 },
            legR: { hip: 0.26 * down, knee: 0.5 },
            armL: { s: lerp(-0.9, -2.45, down) + Math.sin(t * 9) * 0.10 * down, e: lerp(-0.5, -0.22, down) },
            armR: { s: lerp(0.9, 2.45, down) - Math.sin(t * 9) * 0.10 * down, e: lerp(0.5, 0.22, down) }
          }
        };
      }
      function poseDeject(t) {
        var down = easeOut(clamp((t - 0.10) / 0.34, 0, 1));
        var hands = easeOut(clamp(t / 0.22, 0, 1));
        var sob = down * Math.sin(t * 6.5) * 1.1;
        return {
          lean: lerp(0.06, 0.18, down),
          drop: 2 + 44 * down,
          kneel: down > 0.5,
          headTilt: lerp(0.05, 0.42, hands),
          headY: 3 * hands + sob * 0.4,
          legL: { hip: lerp(-0.10, -0.22, down), knee: 0.5 },
          legR: { hip: lerp(0.12, 0.22, down), knee: 0.5 },
          armL: { s: lerp(-0.34, -2.45, hands), e: lerp(-0.18, -1.9, hands) },
          armR: { s: lerp(0.34, 2.45, hands), e: lerp(0.18, 1.9, hands) }
        };
      }
      function drawKickerLeg(c, hx, hy, L, side) {
        var a1 = L.hip, a2 = L.hip + L.knee;
        var kx = hx + Math.sin(a1) * 36, ky = hy + Math.cos(a1) * 36;
        var ax = kx + Math.sin(a2) * 34, ay = ky + Math.cos(a2) * 34;
        c.lineCap = 'round';
        // 반바지 부분 허벅지
        var mx = hx + Math.sin(a1) * 20, my = hy + Math.cos(a1) * 20;
        c.strokeStyle = '#0f1f52'; c.lineWidth = 15;
        c.beginPath(); c.moveTo(hx, hy); c.lineTo(mx, my); c.stroke();
        // 허벅지 피부
        c.strokeStyle = '#e9b88d'; c.lineWidth = 11.5;
        c.beginPath(); c.moveTo(mx, my); c.lineTo(kx, ky); c.stroke();
        // 종아리
        var s1x = kx + Math.sin(a2) * 6, s1y = ky + Math.cos(a2) * 6;
        c.strokeStyle = '#e9b88d'; c.lineWidth = 10;
        c.beginPath(); c.moveTo(kx, ky); c.lineTo(s1x, s1y); c.stroke();
        c.strokeStyle = '#f6f9ff'; c.lineWidth = 9;
        c.beginPath(); c.moveTo(s1x, s1y); c.lineTo(ax, ay); c.stroke();
        // 양말 파란 줄
        c.strokeStyle = '#2b8bf0'; c.lineWidth = 9.6;
        c.beginPath();
        c.moveTo(lerp(s1x, ax, 0.30), lerp(s1y, ay, 0.30));
        c.lineTo(lerp(s1x, ax, 0.46), lerp(s1y, ay, 0.46));
        c.stroke();
        // 축구화
        c.save();
        c.translate(ax, ay); c.rotate(a2);
        var sole = Math.cos(a2) < -0.25;
        c.fillStyle = '#ff6a3d'; c.strokeStyle = '#7a2a12'; c.lineWidth = 1.5;
        c.beginPath(); c.ellipse(side * 4, 2, 11, 5.6, 0, 0, Math.PI * 2); c.fill(); c.stroke();
        if (sole) {
          c.fillStyle = '#2b1a1f';
          c.beginPath(); c.ellipse(side * 4, 2, 7.5, 3.4, 0, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#dfe6ff';
          for (var i = 0; i < 4; i++) { c.beginPath(); c.arc(side * 4 - 6 + i * 4, 2, 1, 0, Math.PI * 2); c.fill(); }
        } else {
          c.fillStyle = 'rgba(255,255,255,.85)';
          c.beginPath(); c.ellipse(side * 7, 1, 4.5, 1.6, 0.25, 0, Math.PI * 2); c.fill();
        }
        c.restore();
      }
      function drawKneelLeg(c, hx, hy, hipA, side) {
        var a1 = hipA;
        var mx = hx + Math.sin(a1) * 18, my = hy + Math.cos(a1) * 18;
        var kx = hx + Math.sin(a1) * 34, ky = Math.min(3, hy + Math.cos(a1) * 34);
        c.lineCap = 'round';
        c.strokeStyle = '#0f1f52'; c.lineWidth = 15;
        c.beginPath(); c.moveTo(hx, hy); c.lineTo(mx, my); c.stroke();
        c.strokeStyle = '#e9b88d'; c.lineWidth = 11.5;
        c.beginPath(); c.moveTo(mx, my); c.lineTo(kx, ky); c.stroke();
        // 접힌 발목·축구화(무릎 뒤로 접힘)
        c.fillStyle = '#f6f9ff';
        c.beginPath(); c.ellipse(kx + side * 8, ky - 2, 9, 5.2, 0.25 * side, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#ff6a3d';
        c.beginPath(); c.ellipse(kx + side * 13, ky, 8, 4.4, 0.2 * side, 0, Math.PI * 2); c.fill();
      }
      function drawKickerArm(c, sx, sy, A, side) {
        var a1 = A.s, a2 = A.s + A.e;
        var ex = sx + Math.sin(a1) * 22, ey = sy + Math.cos(a1) * 22;
        var wx = ex + Math.sin(a2) * 20, wy = ey + Math.cos(a2) * 20;
        c.lineCap = 'round';
        // 소매
        c.strokeStyle = '#2b8bf0'; c.lineWidth = 11;
        c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + Math.sin(a1) * 11, sy + Math.cos(a1) * 11); c.stroke();
        c.strokeStyle = '#f6f9ff'; c.lineWidth = 11;
        c.beginPath();
        c.moveTo(sx + Math.sin(a1) * 10, sy + Math.cos(a1) * 10);
        c.lineTo(sx + Math.sin(a1) * 12.5, sy + Math.cos(a1) * 12.5);
        c.stroke();
        // 팔
        c.strokeStyle = '#e9b88d'; c.lineWidth = 8;
        c.beginPath(); c.moveTo(sx + Math.sin(a1) * 12, sy + Math.cos(a1) * 12); c.lineTo(ex, ey); c.lineTo(wx, wy); c.stroke();
        // 손
        c.fillStyle = '#e9b88d'; c.beginPath(); c.arc(wx, wy, 5, 0, Math.PI * 2); c.fill();
        // 주장 완장(왼팔)
        if (side < 0) {
          var bx = lerp(sx, sx + Math.sin(a1) * 12, 0.6), by = lerp(sy, sy + Math.cos(a1) * 12, 0.6);
          c.strokeStyle = '#ffd23d'; c.lineWidth = 8.8;
          c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + Math.sin(a1) * 3, by + Math.cos(a1) * 3); c.stroke();
        }
      }
      function drawKickerFigure(c, P) {
        var hipY = -78 + (P.drop || 0);
        var lean = P.lean || 0;
        var lc = Math.cos(lean), ls = Math.sin(lean);
        var hxL = -7 * lc, hyL = hipY - 7 * ls;
        var hxR = 7 * lc, hyR = hipY + 7 * ls;
        // ── 다리
        if (P.kneel) {
          drawKneelLeg(c, hxL, hyL, P.legL.hip, -1);
          drawKneelLeg(c, hxR, hyR, P.legR.hip, 1);
        } else {
          drawKickerLeg(c, hxL, hyL, P.legL, -1);
          drawKickerLeg(c, hxR, hyR, P.legR, 1);
        }
        // ── 상체(허리 기준 회전)
        c.save();
        c.translate(0, hipY);
        c.rotate(lean);
        // 반바지
        var sg = c.createLinearGradient(0, -6, 0, 18);
        sg.addColorStop(0, '#16296a'); sg.addColorStop(1, '#0b1740');
        c.fillStyle = sg; rr(c, -16, -6, 32, 23, 7); c.fill();
        c.fillStyle = 'rgba(255,255,255,.9)'; c.fillRect(-16, -5, 3, 18); c.fillRect(13, -5, 3, 18);
        c.strokeStyle = 'rgba(8,14,40,.5)'; c.lineWidth = 1.4; c.stroke();
        // 유니폼(하늘색)
        var jg = c.createLinearGradient(0, -50, 0, -2);
        jg.addColorStop(0, '#7fe0ff'); jg.addColorStop(0.5, '#2f95f2'); jg.addColorStop(1, '#1b5fd6');
        c.fillStyle = jg;
        c.beginPath();
        c.moveTo(-17, -3); c.lineTo(-19, -30); c.quadraticCurveTo(-19, -44, -11, -49);
        c.lineTo(-6, -51); c.lineTo(6, -51); c.lineTo(11, -49);
        c.quadraticCurveTo(19, -44, 19, -30); c.lineTo(17, -3);
        c.quadraticCurveTo(0, 1, -17, -3); c.closePath(); c.fill();
        c.strokeStyle = 'rgba(10,20,70,.55)'; c.lineWidth = 1.5; c.stroke();
        // 옆줄
        c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2.6;
        c.beginPath(); c.moveTo(-17.5, -8); c.lineTo(-18.3, -34); c.moveTo(17.5, -8); c.lineTo(18.3, -34); c.stroke();
        // 깃
        c.strokeStyle = '#f6f9ff'; c.lineWidth = 3;
        c.beginPath(); c.arc(0, -52, 9, Math.PI * 0.12, Math.PI * 0.88); c.stroke();
        // 등번호 10
        c.font = '900 23px ' + FONT;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.lineWidth = 3.2; c.strokeStyle = 'rgba(9,22,72,.75)';
        c.strokeText('10', 0, -21);
        c.fillStyle = '#ffffff';
        c.fillText('10', 0, -21);
        c.font = '900 6.5px ' + FONT;
        c.fillStyle = 'rgba(255,255,255,.92)';
        c.fillText('DONG-GU', 0, -41);
        // 팔
        drawKickerArm(c, -17, -41, P.armL, -1);
        drawKickerArm(c, 17, -41, P.armR, 1);
        // ── 머리(뒷모습 · 헤어밴드)
        c.save();
        c.translate(0, -52 + (P.headY || 0));
        c.rotate(P.headTilt || 0);
        // 목
        c.fillStyle = '#e2ad82'; rr(c, -4.5, -8, 9, 12, 3); c.fill();
        // 귀
        c.fillStyle = '#e9b88d';
        c.beginPath(); c.arc(-14, -18, 3.6, 0, Math.PI * 2); c.arc(14, -18, 3.6, 0, Math.PI * 2); c.fill();
        // 머리(뒤통수)
        c.fillStyle = '#2b2033';
        c.beginPath(); c.arc(0, -18, 14.5, 0, Math.PI * 2); c.fill();
        // 뒤통수 피부 살짝(목덜미)
        c.fillStyle = '#e9b88d';
        c.beginPath(); c.ellipse(0, -7.5, 7.5, 4.2, 0, 0, Math.PI * 2); c.fill();
        // 머리카락 하이라이트
        c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 2;
        c.beginPath(); c.arc(-3, -22, 9, -2.4, -0.9); c.stroke();
        // 헤어밴드
        c.fillStyle = '#f6fbff'; rr(c, -14.6, -23.5, 29.2, 6, 3); c.fill();
        c.fillStyle = '#2b8bf0'; c.fillRect(-14.6, -20.6, 4, 3.1);
        c.restore();
        c.restore();
      }
      function drawKicker(c) {
        var a = kickerAnchor();
        var p = proj(a.gx, a.gy, 0);
        var sc = 1.16 * (110.7 / Math.max(70, p.z));
        var pose, ox = 0;
        var mode = kickerMode();
        if (mode === 'windup') pose = poseWindup(S.windup);
        else if (mode === 'kick') pose = poseKick(S.kick.t);
        else if (mode === 'goal') { var cel = celPose(S.mood.t); pose = cel.pose; ox = cel.ox; }
        else if (mode === 'miss') pose = poseDeject(S.mood.t);
        else pose = poseWatch(S.time);
        var x = clamp(p.x + ox, 78 * sc, W - 78 * sc);
        // 발밑 그림자
        c.save();
        c.fillStyle = 'rgba(0,0,0,.34)';
        c.beginPath(); c.ellipse(clamp(p.x + ox * 0.96, 60, W - 60), p.y + 2, 46 * sc, 11 * sc, 0, 0, Math.PI * 2); c.fill();
        // 슬라이딩 흙먼지(발밑)
        if (mode === 'goal' && S.mood.t > 0.28 && S.mood.t < 1.15) {
          var s2 = clamp((S.mood.t - 0.28) / 0.78, 0, 1);
          c.fillStyle = 'rgba(210,255,225,' + (0.4 * (1 - s2)).toFixed(2) + ')';
          c.beginPath(); c.ellipse(x + 30 * sc, p.y - 2, 34 * sc * (0.5 + s2), 8 * sc, 0, 0, Math.PI * 2); c.fill();
        }
        c.restore();
        c.save();
        c.translate(x, p.y);
        c.scale(sc, sc);
        drawKickerFigure(c, pose);
        c.restore();
        // 승리 별 반짝임
        if (mode === 'goal' && S.mood.t > 0.5) {
          var tt = S.mood.t;
          for (var i = 0; i < 4; i++) {
            var ang = tt * 2 + i * Math.PI / 2;
            var rx = x + Math.cos(ang) * (44 + (i % 2) * 10) * sc, ry = p.y - 118 * sc + Math.sin(ang) * 26 * sc;
            c.save();
            c.globalAlpha = 0.55 + 0.35 * Math.sin(tt * 8 + i);
            c.fillStyle = '#ffe27a';
            c.beginPath();
            c.moveTo(rx, ry - 6); c.lineTo(rx + 2, ry - 2); c.lineTo(rx + 6, ry); c.lineTo(rx + 2, ry + 2);
            c.lineTo(rx, ry + 6); c.lineTo(rx - 2, ry + 2); c.lineTo(rx - 6, ry); c.lineTo(rx - 2, ry - 2);
            c.closePath(); c.fill();
            c.restore();
          }
        }
      }

      /* ── 그리기: 공 궤적 잔상 ── */
      function drawTrail(c) {
        for (var i = 0; i < S.trail.length; i++) {
          var p = S.trail[i];
          if (p.life <= 0) continue;
          var pp = proj(p.gx, p.gy, p.h);
          var R = ballRadiusAt(pp.z) * 0.52;
          c.globalAlpha = p.life * 0.3;
          c.fillStyle = '#ffe9a0';
          c.beginPath(); c.arc(pp.x, pp.y - R * 1.7, R * (0.25 + 0.6 * p.life), 0, Math.PI * 2); c.fill();
        }
        c.globalAlpha = 1;
      }

      /* ── 그리기: 공 ── */
      function drawBallOnPitch(c) {
        var b = S.ball;
        var bs = ballScreen(b);
        if (b.gy > GOAL_Y - 6) {
          var sh = 1 - Math.min(0.6, b.h / 300);
          c.save();
          c.globalAlpha = 0.38 * (1 - Math.min(0.72, b.h / 320));
          c.fillStyle = '#04180c';
          c.beginPath(); c.ellipse(bs.g.x, bs.g.y, bs.R * 1.02 * sh, bs.R * 0.42 * sh, 0, 0, Math.PI * 2); c.fill();
          c.restore();
        }
        drawSoccerBall(c, bs.x, bs.y, bs.R, b.q);
      }

      /* ── 그리기: 예상 궤적 1개 · 목표 링 · 드래그 파워 링 · 당점 칩 ── */
      function shootSpeed(pw) { return 420 + pw * 3.8; }
      /* 목표 높이(px): elev(0=땅볼 ~ 1=크로스바 바로 아래) + 당점 로빙/드라이브 보정 */
      function aimTargetHeight(sy, elev) {
        var base = H_LO + (H_HI - H_LO) * clamp(elev === undefined ? S.elev : elev, 0, 1);
        return Math.max(2, base - sy * SPIN_H);
      }
      /* elev별 예상 궤적 최고점 상한(px): 아래쪽(땅볼)은 잔디를 스치도록 낮게(GROUND_PEAK),
         위로 갈수록 기본 상한(AIM_PEAK_CAP)까지 부드럽게 열린다. 거리가 먼 스테이지는
         상한을 거리만큼 올려 점프하는 수비벽을 넘을 수 있게 한다. */
      function peakCapForElev(elev) {
        var dist = Math.max(1, S.spot.y - GOAL_Y);
        var top = AIM_PEAK_CAP + Math.max(0, dist - DIST_BASE) * PEAK_CAP_PER_DIST;
        var t = clamp(elev / GROUND_KNEE, 0, 1);
        t = t * t * (3 - 2 * t);
        return GROUND_PEAK + (top - GROUND_PEAK) * t;
      }
      /* 좌우 커브(마그누스) 가속도 — 스테이지 거리에 맞춰 보정해 멀어져도 휘어짐 폭이 일정하다 */
      function curveAccel() {
        var f = CURVE_REF_DIST / Math.max(1, S.spot.y - GOAL_Y);
        return CURVE_K * f * f;
      }
      /* 슛 발사 파라미터 — 골라인에서 목표 높이(hT)에 정확히 닿도록 vz를 풀고,
         장거리·저파워에서 궤적이 화면 위로 너무 솟으면 중력을 살짝 낮춰 최고점을 상한 아래로 묶는다.
         상한은 elev에 따라: 땅볼이면 GROUND_PEAK로 잔디를 스치게, 높이 조준이면 AIM_PEAK_CAP(+거리 보정).
         그래도 궤적 정점이 화면 위로 벗어나면(먼 스테이지·높은 조준) 그만큼만 상한을 낮춘다. */
      function solveShotGravity(A, T, cap) {
        var g = G_GRAV;
        var qa = T * T / 4, qb = A - 2 * cap, qc = A * A / (T * T);
        var disc = qb * qb - 4 * qa * qc;
        if (qa > 0 && disc > 0) {
          var gCap = (-qb + Math.sqrt(disc)) / (2 * qa);
          if (gCap > 0 && gCap < g) g = gCap;
        }
        return { g: g, vz: (A + 0.5 * g * T * (T + DT)) / T };               // 반암시적 오일러 보정
      }
      function shotParams(ang, pw, sy, elev) {
        var spd = shootSpeed(pw);
        var vy = Math.sin(ang) * spd;
        var T = Math.max(0.2, (S.spot.y - GOAL_Y) / Math.max(60, -vy));
        var hT = aimTargetHeight(sy, elev);
        var drive = sy > 0 ? sy * 300 * (4 / 35) * 1.06 * T * T : 0;   // 드라이브 추가 하강 이동량
        var A = hT + drive;
        var cap = Math.max(peakCapForElev(clamp(elev === undefined ? S.elev : elev, 0, 1)), A + CAP_FLOOR);
        var sol = solveShotGravity(A, T, cap);
        for (var it = 0; it < 2; it++) {
          if (sol.g <= 1e-6) break;
          var pk = sol.vz * sol.vz / (2 * sol.g), tA = sol.vz / sol.g;
          if (tA <= 0.02 || tA >= T || pk <= A) break;
          var zA = zAt(S.spot.y + vy * tA);
          var yA = CAM.horizon + (CAM.h - pk) * CAM.focal / zA;
          if (yA >= PEAK_SCREEN_Y) break;
          var lim = pk - (PEAK_SCREEN_Y - yA) * zA / CAM.focal;
          if (lim <= A + CAP_FLOOR) break;
          sol = solveShotGravity(A, T, lim);
        }
        return { spd: spd, vy: vy, T: T, hT: hT, g: sol.g, vz: sol.vz };
      }
      /* 발사와 똑같은 물리(중력·드라이브·커브·바람)로 골라인 횡단점까지 미리 시뮬레이션 */
      function simulateShot(bx, by, ang, pw, sx, sy, elev) {
        var sp = shotParams(ang, pw, sy, elev);
        var st = { gx: bx, gy: by, h: 0, vx: Math.cos(ang) * sp.spd, vy: sp.vy, vz: sp.vz };
        var pts = [{ x: bx, y: by, h: 0 }];
        var t = 0, cross = null;
        var maxT = sp.T * 1.2 + 0.08;
        for (var i = 0; i < 320 && t < maxT; i++) {
          var pgx = st.gx, pgy = st.gy, ph = st.h;
          t += DT;
          var p = Math.min(1.3, t / sp.T);
          var az = -sp.g;
          if (sy > 0) az -= sy * 300 * Math.pow(p, 1.5);
          st.vz += az * DT; st.h += st.vz * DT;
          if (st.h < 0) st.h = 0;
          var cf = Math.max(0.45, Math.min(1.15, -st.vy / 600));
          st.vx += (sx * curveAccel() * cf + S.wind.ax) * DT;
          st.gx += st.vx * DT; st.gy += st.vy * DT;
          if (pgy > GOAL_Y && st.gy <= GOAL_Y) {
            var f = (pgy - GOAL_Y) / (pgy - st.gy);
            var ch = Math.max(0, ph + (st.h - ph) * f);
            cross = { x: pgx + (st.gx - pgx) * f, h: ch };
            pts.push({ x: cross.x, y: GOAL_Y, h: ch });
            break;
          }
          pts.push({ x: st.gx, y: st.gy, h: st.h });
        }
        if (!cross) cross = { x: st.gx, h: Math.max(0, st.h) };
        return { pts: pts, cross: cross, params: sp };
      }
      /* 궤적 위 점(x,y,h)을 공 중심 화면 좌표로 (공은 지면에서 반지름만큼 떠 보인다) */
      function shotPointScreen(x, y, h) {
        var p = proj(x, y, h);
        return { x: p.x, y: p.y - ballRadiusAt(p.z) * 0.9, z: p.z };
      }
      function drawAim(c) {
        if ((S.phase !== 'aim' && S.phase !== 'power') || S.over) return;
        var bx = S.spot.x, by = S.spot.y, i;
        var bp = ballScreen(S.ball);
        var sim = simulateShot(bx, by, S.aimAngle, S.power, S.spin.x, S.spin.y, S.elev);
        var cr = sim.cross;
        c.save();
        // ① 예상 궤적 점선 1개 — 공에서 골라인 횡단점까지 (커브·높이·바람·드라이브 모두 반영)
        var lx0 = bp.x, ly0 = bp.y;
        function tracePath() {
          c.beginPath();
          c.moveTo(lx0, ly0);
          for (var k = 1; k < sim.pts.length; k++) {
            var q = shotPointScreen(sim.pts[k].x, sim.pts[k].y, sim.pts[k].h);
            c.lineTo(q.x, q.y);
          }
          c.stroke();
        }
        c.lineCap = 'round'; c.lineJoin = 'round';
        c.setLineDash([9, 7]);
        c.strokeStyle = 'rgba(255,226,122,.26)'; c.lineWidth = 6.5; tracePath();
        c.strokeStyle = 'rgba(255,240,168,.95)'; c.lineWidth = 2.6; tracePath();
        c.setLineDash([]);
        // ② 목표 링 — 골라인 지면(z=0)이 아니라 실제 조준한 골대 높이 위치에 띄운다
        var tp = shotPointScreen(cr.x, GOAL_Y, cr.h);
        var inGoal = cr.x >= GOAL_X0 && cr.x <= GOAL_X1 && cr.h <= CROSS_H;
        var col = inGoal ? '#7df3ff' : '#ffb15a';
        var r0 = 14 * (1 + 0.06 * Math.sin(S.time * 5));
        c.save();
        c.shadowColor = col; c.shadowBlur = 12;
        c.strokeStyle = col; c.lineWidth = 2.8;
        c.beginPath(); c.arc(tp.x, tp.y, r0, 0, Math.PI * 2); c.stroke();
        c.restore();
        c.strokeStyle = inGoal ? 'rgba(125,243,255,.65)' : 'rgba(255,177,90,.65)'; c.lineWidth = 1.6;
        c.beginPath(); c.arc(tp.x, tp.y, r0 * 0.42, 0, Math.PI * 2); c.stroke();
        c.fillStyle = col;
        c.beginPath(); c.arc(tp.x, tp.y, 3, 0, Math.PI * 2); c.fill();
        // 링 아래 목표 높이 라벨
        var zone = cr.h > CROSS_H ? '크로스바 위' : (!inGoal ? '골대 밖' :
          (cr.h >= CROSS_H * 0.56 ? '상단' : (cr.h <= CROSS_H * 0.15 ? '땅볼' : '중간')));
        c.font = '900 12px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.lineWidth = 3.4; c.strokeStyle = 'rgba(8,14,44,.85)';
        c.strokeText(zone, tp.x, tp.y + r0 + 13);
        c.fillStyle = col; c.fillText(zone, tp.x, tp.y + r0 + 13);
        // 공 위 당점 요약 칩
        var chip = spinChipText();
        c.font = '900 13px ' + FONT;
        var cw = c.measureText(chip).width + 24;
        var cx = clamp(bp.x, cw / 2 + 8, W - cw / 2 - 8), cy = bp.y - bp.R - 30;
        c.fillStyle = 'rgba(8,14,44,.82)';
        rr(c, cx - cw / 2, cy - 12, cw, 24, 12); c.fill();
        c.strokeStyle = 'rgba(255,226,122,.8)'; c.lineWidth = 1.5; c.stroke();
        c.fillStyle = '#ffe27a'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(chip, cx, cy + 1);
        // 공 주변 파워 링 — 2단계 왕복 게이지의 힘에 맞춰 차오름
        var wp = clamp(S.windup, 0, 1);
        if (wp > 0.015) {
          var R2 = bp.R + 7 + wp * 7;
          c.beginPath(); c.arc(bp.x, bp.y, R2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * wp);
          c.strokeStyle = wp > 0.75 ? '#ff5d73' : (wp > 0.4 ? '#ffd23d' : '#7dffb0');
          c.lineWidth = 4; c.lineCap = 'round'; c.stroke();
        }
        c.restore();
      }

      /* ── 그리기: 1단계 안내 칩(좌상단) · 2단계 왕복 파워 게이지(상단 중앙) · 바람 칩(우상단) ── */
      function drawStepChip(c) {
        if (S.over || S.phase !== 'aim') return;
        var label = '① 골대 위 목표를 클릭(탭)!';
        c.save();
        c.font = '900 12.5px ' + FONT;
        var w = c.measureText(label).width + 28;
        var x = 16, y = 14, h = 30;
        c.fillStyle = 'rgba(8,14,44,.82)';
        rr(c, x, y, w, h, 15); c.fill();
        c.strokeStyle = 'rgba(125,243,255,.85)'; c.lineWidth = 1.6; c.stroke();
        c.fillStyle = '#a8f4ff'; c.textAlign = 'left'; c.textBaseline = 'middle';
        c.fillText(label, x + 14, y + h / 2 + 1);
        c.restore();
      }
      /* 월척낚시식 왕복 파워 바 — 바늘이 약하게(0%)↔강하게(100%)를 부드럽게 오간다.
         Space/클릭을 누르는 그 순간의 바늘 위치가 곧 슛 파워가 된다. */
      function drawPowerGauge(c) {
        if (S.over) return;
        if (S.phase !== 'power' && S.phase !== 'kick') return;
        var val = clamp((S.phase === 'kick' && S.kick) ? S.kick.power : S.power, 0, 100);
        var gw = 470, gh = 74, gx = (W - gw) / 2, gy = 10;
        var tx = gx + 20, tw = gw - 110, ty = gy + 30, th = 20;
        var nx = tx + tw * val / 100;
        c.save();
        // 패널
        c.shadowColor = 'rgba(255,226,122,.35)'; c.shadowBlur = 14;
        c.fillStyle = 'rgba(8,14,44,.88)';
        rr(c, gx, gy, gw, gh, 14); c.fill();
        c.shadowBlur = 0;
        c.strokeStyle = 'rgba(255,226,122,.9)'; c.lineWidth = 1.8; c.stroke();
        // 캡션
        c.font = '900 12.5px ' + FONT; c.textBaseline = 'middle';
        c.textAlign = 'left'; c.fillStyle = '#a8f4ff';
        c.fillText('📍 위치 지정 완료', gx + 18, gy + 15);
        c.textAlign = 'right'; c.fillStyle = '#ffe27a';
        c.fillText(S.phase === 'kick' ? '슛!' : '② Space / 클릭(탭)으로 슛!', gx + gw - 18, gy + 15);
        // 트랙(약함 초록 → 강함 빨강)
        c.fillStyle = 'rgba(255,255,255,.14)';
        rr(c, tx, ty, tw, th, 10); c.fill();
        var pg = c.createLinearGradient(tx, 0, tx + tw, 0);
        pg.addColorStop(0, '#4be08a'); pg.addColorStop(0.5, '#ffe27a'); pg.addColorStop(1, '#ff4d6d');
        c.save();
        rr(c, tx, ty, tw, th, 10); c.clip();
        c.fillStyle = pg;
        c.fillRect(tx, ty, tw * val / 100, th);
        c.globalAlpha = 0.26; c.fillStyle = '#0a1030';
        for (var i = 1; i < 10; i++) c.fillRect(tx + tw * i / 10 - 1, ty, 2, th);
        c.restore();
        c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1.4;
        rr(c, tx, ty, tw, th, 10); c.stroke();
        // 바늘 + 위아래 삼각 포인터
        c.save();
        c.shadowColor = '#ffffff'; c.shadowBlur = 10;
        c.strokeStyle = '#ffffff'; c.lineWidth = 4; c.lineCap = 'round';
        c.beginPath(); c.moveTo(nx, ty - 6); c.lineTo(nx, ty + th + 6); c.stroke();
        c.restore();
        c.fillStyle = '#ffffff';
        c.beginPath(); c.moveTo(nx, ty - 1); c.lineTo(nx - 7, ty - 11); c.lineTo(nx + 7, ty - 11); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(nx, ty + th + 1); c.lineTo(nx - 6, ty + th + 10); c.lineTo(nx + 6, ty + th + 10); c.closePath(); c.fill();
        // 좌우 라벨
        c.font = '900 11.5px ' + FONT;
        c.textAlign = 'left'; c.fillStyle = '#8ef0b8';
        c.fillText('약하게', tx, ty + th + 15);
        c.textAlign = 'right'; c.fillStyle = '#ff8fa1';
        c.fillText('강하게', tx + tw, ty + th + 15);
        // 현재 힘 %
        c.textAlign = 'right'; c.fillStyle = '#ffffff'; c.font = '900 19px ' + FONT;
        c.fillText(Math.round(val) + '%', gx + gw - 18, gy + 47);
        c.restore();
      }
      function drawWindChip(c) {
        var w = 152, h = 30, x = W - w - 14, y = 12;
        c.save();
        c.fillStyle = 'rgba(8,14,44,.78)';
        rr(c, x, y, w, h, 15); c.fill();
        c.strokeStyle = 'rgba(125,243,255,.5)'; c.lineWidth = 1.5; c.stroke();
        c.font = '900 13px ' + FONT;
        c.textBaseline = 'middle'; c.textAlign = 'left';
        if (S.wind.lvl <= 0) {
          c.fillStyle = '#bfe0ff';
          c.fillText('바람: 없음', x + 16, y + h / 2 + 1);
        } else {
          var dir = S.wind.dir;
          var cx0 = x + 16 + (dir > 0 ? 0 : 44);
          c.strokeStyle = '#dff6ff'; c.fillStyle = '#dff6ff'; c.lineWidth = 3; c.lineCap = 'round';
          c.beginPath(); c.moveTo(cx0, y + h / 2); c.lineTo(cx0 + 36, y + h / 2); c.stroke();
          c.beginPath();
          if (dir > 0) { c.moveTo(cx0 + 44, y + h / 2); c.lineTo(cx0 + 33, y + h / 2 - 7); c.lineTo(cx0 + 33, y + h / 2 + 7); }
          else { c.moveTo(cx0, y + h / 2); c.lineTo(cx0 + 11, y + h / 2 - 7); c.lineTo(cx0 + 11, y + h / 2 + 7); }
          c.closePath(); c.fill();
          for (var i = 0; i < 5; i++) {
            c.fillStyle = i < S.wind.lvl ? '#ffe27a' : 'rgba(255,255,255,.18)';
            c.fillRect(x + 78 + i * 9, y + 11, 6, 5);
            c.fillRect(x + 78 + i * 9, y + 18, 6, 5);
          }
          c.fillStyle = '#cfe7ff';
          c.fillText(String(S.wind.lvl), x + 128, y + h / 2 + 1);
        }
        c.restore();
      }

      /* ── 그리기: 파티클(꽃가루·잔디 파편) · 점수 팝업 ── */
      function spawnConfetti(x, y) {
        var cols = ['#ffe27a', '#7df3ff', '#ff6b81', '#7dff9a', '#c08bff', '#ffffff', '#ff9f5a'];
        for (var i = 0; i < 60; i++) {
          var a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
          var sp = 140 + Math.random() * 300;
          S.confetti.push({
            x: x + (Math.random() - 0.5) * 70, y: y + (Math.random() - 0.5) * 30,
            vx: Math.cos(a) * sp * 0.9, vy: Math.sin(a) * sp - 40,
            rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 12,
            size: 5 + Math.random() * 6, color: cols[Math.floor(Math.random() * cols.length)],
            life: 1.1 + Math.random() * 0.6
          });
        }
      }
      function spawnSpray(x, y, n, vx0, vy0) {
        var cols = ['#8ef0b8', '#5fd695', '#d8ffe8', '#3fbf7d'];
        for (var i = 0; i < n; i++) {
          S.spray.push({
            x: x + (Math.random() - 0.5) * 22, y: y + (Math.random() - 0.5) * 6,
            vx: vx0 + (Math.random() - 0.5) * 140, vy: vy0 - Math.random() * 120,
            life: 0.45 + Math.random() * 0.35, max: 0.8,
            size: 2.2 + Math.random() * 3.2, color: cols[Math.floor(Math.random() * cols.length)]
          });
        }
      }
      function addPop(x, y, text, color) {
        S.pops.push({ x: x, y: y, text: text, color: color || '#ffe27a', life: 1.15, max: 1.15 });
      }
      function drawFx(c) {
        var i, p;
        for (i = 0; i < S.spray.length; i++) {
          p = S.spray[i];
          c.globalAlpha = Math.min(1, p.life * 2.2);
          c.fillStyle = p.color;
          c.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        }
        c.globalAlpha = 1;
        for (i = 0; i < S.confetti.length; i++) {
          p = S.confetti[i];
          c.save();
          c.globalAlpha = Math.min(1, p.life * 1.6);
          c.translate(p.x, p.y); c.rotate(p.rot);
          c.fillStyle = p.color;
          c.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.62);
          c.restore();
        }
        for (i = 0; i < S.pops.length; i++) {
          p = S.pops[i];
          var k = p.life / p.max;
          c.save();
          c.globalAlpha = Math.min(1, k * 2.2);
          c.font = '900 21px ' + FONT;
          c.textAlign = 'center'; c.textBaseline = 'middle';
          c.lineWidth = 5; c.strokeStyle = 'rgba(8,12,40,.85)';
          c.strokeText(p.text, p.x, p.y);
          c.fillStyle = p.color;
          c.fillText(p.text, p.x, p.y);
          c.restore();
        }
      }

      function drawAttackView(c) {
        if (bgCanvas) c.drawImage(bgCanvas, 0, 0);
        drawGoal(c);
        drawKeeper(c);
        drawWall(c);
        drawAim(c);
        drawTrail(c);
        drawBallOnPitch(c);
        drawKicker(c);
        drawFx(c);
        if (!S.modal && S.phase !== 'over') {
          drawStepChip(c);
          drawPowerGauge(c);
          drawScoreChip(c);
          drawWindChip(c);
        }
      }
      function drawGKView(c) {
        if (!bgGKCanvas) bgGKCanvas = buildGKBackground();
        c.drawImage(bgGKCanvas, 0, 0);
        drawAIKickerFront(c);
        drawGKGoalFrame(c);
        drawGKeeper(c);
        drawGKTrail(c);
        drawGKBall(c);
        drawFx(c);
        if (!S.modal && S.phase !== 'over') {
          drawGKChip(c);
          drawScoreChip(c);
          drawWindChip(c);
        }
      }
      function draw() {
        var c = ctx;
        c.save();
        c.clearRect(0, 0, W, H);
        if (S.shake > 0.15) c.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
        if (S.view === 'gk' && S.turn === 'defense') drawGKView(c);
        else drawAttackView(c);
        c.restore();
      }

      /* ── 당점 패드(오른쪽 패널) 그리기 ── */
      var QPAD = (function () {
        var th = 0.42;
        return [Math.cos(th / 2), Math.sin(th / 2), 0, 0];
      })();
      function drawSpinPad() {
        var c = sctx;
        c.clearRect(0, 0, 150, 150);
        var bg = c.createRadialGradient(75, 70, 10, 75, 75, 76);
        bg.addColorStop(0, 'rgba(30,44,110,.92)'); bg.addColorStop(1, 'rgba(10,16,48,.96)');
        c.beginPath(); c.arc(75, 75, 73, 0, Math.PI * 2); c.fillStyle = bg; c.fill();
        c.strokeStyle = 'rgba(140,170,255,.5)'; c.lineWidth = 2; c.stroke();
        // 십자선
        c.strokeStyle = 'rgba(140,170,255,.22)'; c.lineWidth = 1;
        c.beginPath(); c.moveTo(75, 28); c.lineTo(75, 122); c.moveTo(29, 75); c.lineTo(121, 75); c.stroke();
        // 축구공 그림
        drawSoccerBall(c, 75, 75, 46, QPAD);
        // 라벨
        c.font = '900 9px ' + FONT;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = '#9fe8ff'; c.fillText('드라이브', 75, 11);
        c.fillStyle = '#ffd7a8'; c.fillText('로빙', 75, 139);
        c.fillStyle = '#c8d4ff'; c.textAlign = 'left'; c.fillText('좌', 9, 75);
        c.textAlign = 'right'; c.fillText('우', 141, 75);
        // 중앙 = 초기화 표시
        c.strokeStyle = 'rgba(255,226,122,.55)'; c.lineWidth = 1.5;
        c.beginPath(); c.arc(75, 75, 13, 0, Math.PI * 2); c.stroke();
        // 당점 마커
        var mx = 75 + S.spin.x * 36, my = 75 - S.spin.y * 36;
        c.beginPath(); c.moveTo(75, 75); c.lineTo(mx, my);
        c.strokeStyle = 'rgba(255,77,109,.6)'; c.lineWidth = 1.5; c.stroke();
        c.beginPath(); c.arc(mx, my, 7.5, 0, Math.PI * 2); c.fillStyle = '#ff3d63'; c.fill();
        c.lineWidth = 2.5; c.strokeStyle = '#ffffff'; c.stroke();
      }

      function heightZoneText() {
        if (S.elev >= 0.60) return '상단';
        if (S.elev <= 0.145) return '땅볼';
        return '중간';
      }
      function spinChipText() {
        var parts = [heightZoneText()];
        if (S.spin.x > 0.15) parts.push('↻ 우커브');
        else if (S.spin.x < -0.15) parts.push('↺ 좌커브');
        if (S.spin.y > 0.15) parts.push('드라이브');
        else if (S.spin.y < -0.15) parts.push('로빙');
        if (parts.length === 1) parts.push('직선슛');
        return parts.join(' · ');
      }
      function updateSpinUi() {
        var parts = [], tips = [];
        if (S.spin.x > 0.15) { parts.push('오른쪽 커브'); tips.push('공이 오른쪽으로 휩니다'); }
        else if (S.spin.x < -0.15) { parts.push('왼쪽 커브'); tips.push('공이 왼쪽으로 휩니다'); }
        if (S.spin.y > 0.15) { parts.push('드라이브'); tips.push('낮게 빠르게 뚝 떨어집니다'); }
        else if (S.spin.y < -0.15) { parts.push('로빙'); tips.push('높게 떠서 내려옵니다'); }
        if (!parts.length) { spinInfoEl.textContent = '중앙 · 직선슛 (가운데 = 초기화)'; return; }
        spinInfoEl.textContent = parts.join(' + ') + ' — ' + tips.join(', ');
      }
      function updateWindUi() {
        if (S.wind.lvl <= 0) { windEl.textContent = '💨 바람: 없음'; return; }
        windEl.textContent = '💨 바람: ' + (S.wind.dir > 0 ? '오른쪽 →' : '← 왼쪽') + ' ' + S.wind.lvl + '칸 (공이 ' + (S.wind.dir > 0 ? '오른쪽' : '왼쪽') + '으로 밀림)';
      }
      function keeperSpeedText(react) {
        return react <= 0.16 ? '매우 빠름' : (react <= 0.20 ? '빠름' : (react <= 0.26 ? '보통' : '느림'));
      }
      function updateRuleUi() {
        if (S.mode === 'practice') {
          ruleEl.innerHTML = '🎯 <b>자유 연습</b> · 승부 없이 프리킥(공격)과 골키퍼(수비)를 번갈아 연습합니다' + (S.wind.lvl > 0 ? ' · 바람 ' + S.wind.lvl + '칸' : '');
          return;
        }
        var R = ROUNDS[S.round], cfg = S.cfg;
        if (S.turn === 'defense') {
          ruleEl.innerHTML = '🛡️ <b>' + R.name + ' 골키퍼 차례</b> · 상대 키커 <b>' + R.opp + '</b> · ←→/A D 이동 · ↑/Space·탭 다이빙' + (S.wind.lvl > 0 ? ' · 바람 ' + S.wind.lvl + '칸' : '');
          return;
        }
        var distM = Math.round((cfg.dist) / 12.7);
        var spotName = S.spot.x < GOAL_CX - 30 ? '왼쪽 각도' : (S.spot.x > GOAL_CX + 30 ? '오른쪽 각도' : '정면');
        var wallTxt = '수비벽 ' + cfg.wallN + '명' + (cfg.jump ? '(점프)' : '');
        ruleEl.innerHTML = '⚽ <b>' + R.name + '</b> 공격 · 상대 <b>' + R.opp + '</b> · ' + spotName + ' 약 ' + distM + 'm · ' + wallTxt +
          ' · 골키퍼 <b>' + keeperSpeedText(cfg.react) + '</b>';
      }
      function updateHud() {
        scoreEl.textContent = String(S.pScore);
        aiEl.textContent = String(S.aScore);
        roundEl.textContent = S.mode === 'practice' ? '연습' : ROUNDS[S.round].name;
        winsEl.textContent = S.wins + '회';
      }
      function updateRoundPanel() {
        var isPrac = S.mode === 'practice';
        tourEl.style.display = isPrac ? 'none' : '';
        modeTourBtn.classList.toggle('is-active', !isPrac);
        modePracBtn.classList.toggle('is-active', isPrac);
        winsRowEl.textContent = '🏆 우승 ' + S.wins + '회' + (!isPrac && S.sudden ? ' · 🔥 서든데스' : '');
        if (isPrac) { roundEl.textContent = '연습'; return; }
        var R = ROUNDS[S.round];
        var html = '';
        for (var i = 0; i < ROUNDS.length; i++) {
          var cls = i < S.round ? ' is-done' : (i === S.round ? ' is-cur' : '');
          html += '<span class="fk-rchip' + cls + '">' + ROUND_NAMES[i] + '</span>';
        }
        roundsEl.innerHTML = html;
        oppNameEl.innerHTML = '<span class="fk-oppdot" style="background:' + R.pal.main + '"></span>' + R.opp;
        oppTagEl.textContent = R.tag;
        oppDescEl.textContent = R.desc;
        roundEl.textContent = R.name;
      }
      function syncTurnUi() {
        var isDef = S.turn === 'defense';
        atkPanelEl.style.display = isDef ? 'none' : '';
        gkPanelEl.style.display = isDef ? '' : 'none';
        updateGkInfo();
      }
      var _gkInfoKey = '';
      function updateGkInfo() {
        var txt;
        if (S.phase === 'gk_ready') txt = '←→/A D·버튼으로 자리를 잡고, AI가 차면 ↑/Space·탭(또는 다이빙 버튼)으로 다이빙! 화면 위쪽=높게 · 아래쪽=낮게';
        else if (S.phase === 'gk_run') txt = 'AI가 달려옵니다! 슛 방향을 보고 다이빙 준비 — ↑/Space·탭=높게, ↓=낮게';
        else if (S.phase === 'gk_flight') txt = '지금! 탭/클릭한 위치로 다이빙 (위쪽=높게·아래쪽=낮게) · 버튼은 몸을 향한 쪽으로 높게';
        else txt = '🧤 ←→/A D 이동 · ↑/Space 다이빙 · 마우스 클릭·터치 위치로 다이빙';
        if (txt === _gkInfoKey) return;
        _gkInfoKey = txt;
        gkInfoEl.textContent = txt;
      }
      function boolClass(el, cls, on) { if (on) el.classList.add(cls); else el.classList.remove(cls); }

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

      /* ── 스테이지/공 초기화 ── */
      function resetBall() {
        var b = S.ball;
        b.gx = S.spot.x; b.gy = S.spot.y; b.h = 0; b.vx = 0; b.vy = 0; b.vz = 0; b.grav = G_GRAV;
        b.spinX = 0; b.spinY = 0; b.q = Q0.slice();
        S.trail = [];
      }
      /* ── 라운드·턴 준비 ──────────────────────────────────────── */
      function playerSpotX() { return [480, 436, 524, 452, 508, 480][S.round]; }
      function aiSpotX() { return [480, 524, 436, 508, 452, 480][S.round]; }
      function clearDynamics() {
        S.shotTime = 0; S.shotFlags = { wall: false, bounces: 0 };
        S.resultTimer = 0; S.pendingAction = null;
        S.lastGain = null; S.lastOutcome = null;
        S.netShake = 0; S.shake = 0; S.confetti = []; S.pops = []; S.spray = [];
        S.kick = null; S.mood = null; S.windup = 0;
        S.ball.caught = false;
        resetBall();
      }
      function applyRoundConfig(round, windOpt) {
        S.round = clamp(round, 0, ROUNDS.length - 1);
        var R = ROUNDS[S.round];
        S.cfg = R.cfg; S.pal = R.pal;
        if (windOpt) {
          S.wind = { dir: windOpt.dir, lvl: windOpt.lvl, ax: windOpt.dir * windOpt.lvl * WIND_UNIT };
        } else {
          var wl = 0, wd = 0;
          if (R.cfg.windMax > 0) { wl = 1 + Math.floor(Math.random() * R.cfg.windMax); wd = Math.random() < 0.5 ? -1 : 1; }
          S.wind = { dir: wd, lvl: wl, ax: wd * wl * WIND_UNIT };
        }
        updateRoundPanel(); updateWindUi(); updateHud();
      }
      function setupAttackTurn() {
        var cfg = S.cfg;
        var bx = playerSpotX(), gy0 = GOAL_Y + cfg.dist;
        S.spot = { x: bx, y: gy0 };
        var wallD = 108 + Math.min(20, S.round * 3 + (S.sudden ? 3 : 0));
        var wallY = gy0 - wallD; var frac = wallD / cfg.dist; var wallCx = bx + (GOAL_CX - bx) * frac;
        S.wall = { n: cfg.wallN, cx: wallCx, y: wallY, half: (cfg.wallN - 1) * 10 + 10, jump: cfg.jump, jumpH: 30 + S.round * 3, jumpStart: 0, jumpDur: 0.5 };
        S.keeper = { x: GOAL_CX, target: GOAL_CX, react: cfg.react, speed: cfg.kSpeed, read: cfg.kRead, timer: 0, leanTarget: 0, leanAmt: 0, saveAnim: 0, pal: keeperPal(S.pal), highDive: false };
        S.aiPlan = null; S.aiKick = null; S.gkk = null;
        clearDynamics();
        camSetup();
        bgCanvas = buildBackground();
        S.aimAngle = clampAngle(Math.atan2(GOAL_Y - S.spot.y, GOAL_CX - S.spot.x));
        S.elev = ELEV_DEFAULT;
        S.locked = false; S.powerT = 0; S.power = AIM_PREVIEW_POWER;
      }
      function setupDefenseTurn() {
        var cfg = S.cfg;
        var bx = aiSpotX(), gy0 = GOAL_Y + cfg.dist + 4;
        S.spot = { x: bx, y: gy0 };
        S.wall = { n: 0, cx: GOAL_CX, y: gy0 - 108, half: 0, jump: false, jumpH: 0, jumpStart: 0, jumpDur: 0.5 };
        clearDynamics();
        camSetup();
        S.ball.gx = bx; S.ball.gy = gy0; S.ball.h = 0; S.ball.q = Q0.slice();
        S.gkk = { x: GOAL_CX, face: 0, move: 0, diving: false, high: false, dir: 0, t: 0, dur: GK_DIVE_DUR, saveAnim: 0 };
        S.aiKick = { t: 0, contact: GK_RUN_CONTACT, launched: false };
        S.gkReadyT = 0; S.gkTouchMove = 0; S.gkKeyL = false; S.gkKeyR = false; S.gkMove = 0;
        S.aiPlan = planAIShot();
        S.phase = 'gk_ready';
      }
      function clampAngle(a) {
        while (a > Math.PI) a -= Math.PI * 2;
        while (a < -Math.PI) a += Math.PI * 2;
        return clamp(a, -Math.PI + 0.26, -0.26);
      }
      function setPower(v) {
        S.power = clamp(v, 0, 100);
        syncPowerUi();
      }
      /* 파워 표시(오른쪽 패널의 왕복 게이지 미러 + 안내 문구 + 다시 조준 버튼) 동기화 */
      function syncPowerUi() {
        var pv = Math.round(S.power);
        var hint, txt, show = true;
        if (S.modal) { hint = ''; txt = '—'; show = false; }
        else if (S.over) { hint = '게임 종료'; txt = '—'; }
        else if (S.turn === 'defense' || S.phase === 'menu') { hint = '🧤 골키퍼 차례'; txt = '—'; }
        else if (S.phase === 'power') { hint = '왕복 중! Space/클릭으로 결정'; txt = pv + '%'; }
        else if (S.phase === 'kick') { hint = '슛!'; txt = pv + '%'; }
        else if (S.phase === 'aim') { hint = '① 위치 지정 후 결정'; txt = '대기'; }
        else { hint = ''; txt = pv + '%'; }
        var key = S.phase + '|' + txt + '|' + hint + '|' + pv + '|' + (S.over ? 1 : 0) + '|' + (S.modal ? 1 : 0) + '|' + S.turn;
        if (key === _powKey) return;
        _powKey = key;
        powerEl.value = String(S.phase === 'aim' ? AIM_PREVIEW_POWER : Math.max(0, pv));
        powValEl.textContent = txt;
        if (powHintEl) powHintEl.textContent = hint;
        if (reaimBtn) reaimBtn.style.display = (S.phase === 'power' && !S.over && !S.modal) ? '' : 'none';
      }
      /* ── 2단계 타이밍 샷 ─────────────────────────────────────────
         ① aim: 골대 위 목표(좌우·높이)를 커서/키로 고르고 클릭/Enter로 확정
         ② power: 약하게(0%)↔강하게(100%)를 왕복하는 파워 게이지가
            원하는 힘에 왔을 때 Space/클릭 → 그 순간의 힘 그대로 슛! */
      function lockTarget() {
        if (S.phase !== 'aim' || S.over || S.modal || S.turn !== 'attack') return;
        S.phase = 'power';
        S.locked = true;
        S.powerT = 0;
        S.power = 0;
        S.windup = 0;
        syncPowerUi();
        showBanner('📍 위치 지정 완료!', 'clear', 900);
        SND.play('select');
        draw();
      }
      function reaim(silent) {
        if (S.phase !== 'power' || S.over || S.modal) return;
        S.phase = 'aim';
        S.locked = false;
        S.windup = 0;
        S.power = AIM_PREVIEW_POWER;
        syncPowerUi();
        if (!silent) {
          showBanner('다시 조준 — 골대를 클릭해 위치 지정!', 'clear', 900);
          SND.play('select');
        }
        draw();
      }

      /* ── 물리·판정 ─────────────────────────────────────────────── */
      function spinBallVisual(b, dt) {
        var sp2 = b.vx * b.vx + b.vy * b.vy;
        var wx = 0, wz = 0;
        if (sp2 > 1) {
          var sp = Math.sqrt(sp2);
          var roll = sp * 0.02;
          wx += (-b.vy / sp) * roll;
          wz += (-b.vx / sp) * roll;
        }
        wz += -b.spinX * 9;
        wx += b.spinY * 7;
        if (wx || wz) rotateBall(b.q, wx, 0, wz, dt);
      }
      function predictCrossX(b) {
        if (b.vy >= -40) return b.gx;
        var tLeft = (b.gy - GOAL_Y) / (-b.vy);
        var cf = Math.max(0.45, Math.min(1.15, -b.vy / 600));
        var a = b.spinX * curveAccel() * cf * S.keeper.read + S.wind.ax * 0.85;
        return b.gx + b.vx * tLeft + 0.5 * a * tLeft * tLeft;
      }
      function stepKeeper(dt) {
        var k = S.keeper, b = S.ball;
        k.timer += dt;
        if (k.timer >= k.react) {
          k.target = clamp(predictCrossX(b), GOAL_X0 + 8, GOAL_X1 - 8);
        }
        var dx = k.target - k.x;
        var ms = k.speed * dt;
        if (Math.abs(dx) <= ms) k.x = k.target;
        else k.x += (dx > 0 ? ms : -ms);
        k.leanTarget = Math.abs(dx) > 3 ? (dx > 0 ? 1 : -1) : 0;
      }
      /* 드래그를 놓으면 바로 쏘지 않고, 키커가 도움닫기·슈팅 동작을 거쳐
         발이 공에 닿는 순간(KICK_CONTACT) 공을 발사한다. */
      function startKick() {
        if (S.phase !== 'power' || S.over || S.modal) return;
        S.kick = { t: 0, launched: false, power: S.power, aim: S.aimAngle, elev: S.elev, spinX: S.spin.x, spinY: S.spin.y };
        S.phase = 'kick';
        press = null;
        syncPowerUi();
        hideBanner();
        SND.play('select');
      }
      function launchBall() {
        var k = S.kick;
        if (!k) return;
        var b = S.ball;
        var sp = shotParams(k.aim, k.power, k.spinY, k.elev);
        b.gx = S.spot.x; b.gy = S.spot.y; b.h = 0;
        b.vx = Math.cos(k.aim) * sp.spd;
        b.vy = sp.vy;
        b.vz = sp.vz;
        b.grav = sp.g;
        b.spinX = k.spinX; b.spinY = k.spinY;
        S.tflightEst = Math.max(0.2, (b.gy - GOAL_Y) / Math.max(60, -b.vy));
        var tw = (S.spot.y - S.wall.y) / Math.max(60, -b.vy);
        S.wall.jumpStart = Math.max(0, tw - S.wall.jumpDur * 0.5);
        S.phase = 'flight';
        S.shotTime = 0; acc = 0;
        S.trail = [];
        S.lastOutcome = null; S.lastGain = null;
        S.shotFlags = { wall: false, bounces: 0 };
        S.keeper.timer = 0; S.keeper.target = GOAL_CX; S.keeper.leanTarget = 0; S.keeper.saveAnim = 0;
        S.ball.caught = false;
        hideBanner();
        updateHud();
        // 킥 순간 잔디 파편
        var bp = proj(S.spot.x, S.spot.y, 0);
        spawnSpray(bp.x, bp.y - 4, 8, -60, -40);
        S.shake = Math.max(S.shake, 2.4);
        SND.play('shot');
      }

      function stepFlight(dt) {
        var b = S.ball;
        var prevGx = b.gx, prevGy = b.gy, prevH = b.h;
        var p = Math.min(1.3, S.shotTime / S.tflightEst);
        var az = -(b.grav || G_GRAV);
        if (b.spinY > 0) az -= b.spinY * 300 * Math.pow(p, 1.5);
        b.vz += az * dt;
        b.h += b.vz * dt;
        if (b.h <= 0 && b.vz < 0) {
          b.h = 0;
          if (-b.vz > 70) {
            b.vz = -b.vz * 0.36;
            S.shotFlags.bounces++;
            if (S.shotFlags.bounces === 1) SND.play('cushion');
          } else b.vz = 0;
          b.vx *= 0.988; b.vy *= 0.988;
        }
        var cf = Math.max(0.45, Math.min(1.15, -b.vy / 600));
        b.vx += (b.spinX * curveAccel() * cf + S.wind.ax) * dt;
        b.gx += b.vx * dt;
        b.gy += b.vy * dt;
        spinBallVisual(b, dt);
        S.trail.push({ gx: b.gx, gy: b.gy, h: b.h, life: 1 });
        if (S.trail.length > 50) S.trail.shift();
        // 수비벽
        if (!S.shotFlags.wall && prevGy > S.wall.y && b.gy <= S.wall.y && b.vy < 0) {
          var f = (prevGy - S.wall.y) / (prevGy - b.gy);
          var wx = prevGx + (b.gx - prevGx) * f;
          var wh = prevH + (b.h - prevH) * f;
          var wj = wallJumpOffset(S.shotTime);
          if (Math.abs(wx - S.wall.cx) <= S.wall.half + 2 && wh <= WALL_H + wj) {
            S.shotFlags.wall = true;
            b.gx = wx; b.gy = S.wall.y; b.h = Math.max(0, wh);
            onMiss('wall', wx, Math.max(0, wh));
            return;
          }
        }
        // 골라인 통과
        if (prevGy > GOAL_Y && b.gy <= GOAL_Y && b.vy < 0) {
          var f2 = (prevGy - GOAL_Y) / (prevGy - b.gy);
          var gx = prevGx + (b.gx - prevGx) * f2;
          var gh = prevH + (b.h - prevH) * f2;
          b.gx = gx; b.gy = GOAL_Y; b.h = Math.max(0, gh);
          judgeGoal(gx, Math.max(0, gh));
          return;
        }
        if (b.gy < GOAL_Y - 70 || b.gx < -30 || b.gx > W + 30) { onMiss('over', b.gx, Math.max(0, b.h)); return; }
      }

      function judgeGoal(gx, gh) {
        var k = S.keeper;
        if (gx < GOAL_X0 - 8 || gx > GOAL_X1 + 8) { onMiss('wide', gx, gh); return; }
        if ((Math.abs(gx - GOAL_X0) <= 6 || Math.abs(gx - GOAL_X1) <= 6) && gh <= CROSS_H) {
          onMiss('post', gx, gh, gx < GOAL_CX ? GOAL_X0 : GOAL_X1); return;
        }
        if (gh > CROSS_H) {
          if (gh <= CROSS_H + 8 && gx >= GOAL_X0 - 8 && gx <= GOAL_X1 + 8) onMiss('bar', gx, gh);
          else onMiss('over', gx, gh);
          return;
        }
        if (gx <= GOAL_X0 + 6 || gx >= GOAL_X1 - 6) { onMiss('post', gx, gh, gx < GOAL_CX ? GOAL_X0 : GOAL_X1); return; }
        var dx = (gx - k.x) / SAVE_W, dy = gh / SAVE_H;
        if (dx * dx + dy * dy <= 1) { onMiss('saved', gx, gh); return; }
        onGoal(gx, gh);
      }

      function onGoal(gx, gh) {
        var near = Math.min(gx - GOAL_X0, GOAL_X1 - gx);
        var top = (gh >= CROSS_H * 0.56 && near <= 54);
        var pts = 100 + S.round * 25 + (top ? 50 : 0);
        S.score += pts; saveBest();
        S.pScore += 1;
        S.lastGain = { top: top, pts: pts };
        S.netShake = 1; S.shake = 9;
        S.phase = 'result'; S.resultTimer = top ? 2.1 : 1.9;
        S.pendingAction = 'afterAttack';
        S.mood = { type: 'goal', t: 0 };
        var b = S.ball;
        b.vx = gx < GOAL_CX ? -40 : 40; b.vy = 10; b.vz = Math.min(b.vz, -30);
        var gp = proj(gx, GOAL_Y, gh);
        spawnConfetti(gp.x, Math.max(46, gp.y));
        addPop(clamp(gp.x, 70, W - 70), Math.max(54, gp.y - 28), '+' + pts, top ? '#ffd24d' : '#a9ffdc');
        var lead = S.pScore + ' : ' + S.aScore;
        showBanner((top ? '🔥 탑 코너 골! ' : '⚽ GOAL!! ') + lead, 'clear', 1400);
        SND.play('score');
        clearTimeout(cheerTimer);
        cheerTimer = setTimeout(function () { if (!destroyed) SND.play('fanfare'); }, 130);
        updateHud(); updateRoundPanel();
      }

      function onMiss(kind, gx, gh, extra) {
        var b = S.ball;
        var msg = { wall: '수비벽에 막혔다!', saved: '골키퍼 선방!', post: '골대를 맞혔다!', bar: '크로스바를 맞혔다!', over: '크로스바 위로!', wide: '골대 옆으로!' }[kind] || '노골';
        msg += ' ' + S.pScore + ' : ' + S.aScore;
        S.phase = 'result';
        S.resultTimer = kind === 'wall' ? 1.55 : 1.72;
        S.pendingAction = 'afterAttack';
        S.lastOutcome = kind;
        S.mood = { type: 'miss', t: 0 };
        if (kind === 'wall') {
          b.gx = gx; b.gy = S.wall.y + 4; b.h = Math.max(0, gh);
          b.vy = Math.abs(b.vy) * 0.28 + 40;
          b.vx = -b.vx * 0.35 + (gx < S.wall.cx ? -70 : 70);
          b.vz = Math.max(b.vz, 90);
          S.shake = 6; SND.play('hit'); SND.play('cushion');
          var wp = proj(gx, S.wall.y, gh);
          addPop(clamp(wp.x, 70, W - 70), Math.max(50, wp.y - 26), '수비벽!', '#ffd7de');
        } else if (kind === 'saved') {
          b.gx = gx; b.gy = GOAL_Y + 2; b.h = Math.max(0, gh);
          b.vy = Math.abs(b.vy) * 0.42 + 60;
          b.vx = (gx < S.keeper.x ? -1 : 1) * (120 + Math.random() * 60);
          b.vz = 150 + Math.random() * 60;
          S.keeper.saveAnim = 1; S.shake = 5;
          SND.play('cushion'); SND.play('hit');
          var sp = proj(gx, GOAL_Y, gh);
          addPop(clamp(sp.x, 70, W - 70), Math.max(50, sp.y - 26), '선방!', '#9fe8ff');
        } else if (kind === 'post' || kind === 'bar') {
          if (kind === 'post') {
            var px = extra || (gx < GOAL_CX ? GOAL_X0 : GOAL_X1);
            b.gx = px; b.gy = GOAL_Y + 2;
            b.vx = (gx < GOAL_CX ? 1 : -1) * Math.abs(b.vx) * 0.5;
            b.vy = Math.abs(b.vy) * 0.5 + 30; b.vz = Math.max(b.vz, 80);
          } else {
            b.gy = GOAL_Y + 2; b.vz = -Math.abs(b.vz) * 0.35 - 60;
            b.vy = Math.abs(b.vy) * 0.35 + 20; b.vx *= 0.5;
          }
          S.shake = 8; SND.play('clack'); SND.play('cushion');
          var pp2 = proj(gx, GOAL_Y, gh);
          addPop(clamp(pp2.x, 70, W - 70), Math.max(50, pp2.y - 26), kind === 'post' ? '골대!' : '크로스바!', '#ffd7de');
        } else if (kind === 'over') {
          b.vy = Math.abs(b.vy) * 0.4; b.vx *= 0.6;
          SND.play('cushion');
        } else {
          b.vy = Math.abs(b.vy) * 0.4; b.vx *= 0.8;
          SND.play('cushion');
        }
        showBanner(msg, 'boss', 1050);
        updateHud();
      }

      function stepFreeBall(dt) {
        var b = S.ball;
        if (b.caught) { spinBallVisual(b, dt * 0.3); return; }
        b.vz -= G_GRAV * 0.55 * dt;
        b.h += b.vz * dt;
        if (b.h <= 0 && b.vz < 0) {
          b.h = 0;
          if (-b.vz > 60) b.vz = -b.vz * 0.34; else b.vz = 0;
          b.vx *= 0.97; b.vy *= 0.97;
        }
        b.gx += b.vx * dt; b.gy += b.vy * dt;
        if (b.gy > H - 8) { b.gy = H - 8; b.vy = 0; b.vx *= 0.9; }
        if (b.gx < BALL_R) { b.gx = BALL_R; b.vx = -b.vx * 0.4; }
        if (b.gx > W - BALL_R) { b.gx = W - BALL_R; b.vx = -b.vx * 0.4; }
        spinBallVisual(b, dt);
      }

      function advanceFlightStep() {
        S.shotTime += DT;
        stepKeeper(DT);
        stepFlight(DT);
      }
      function advanceResultStep(dt) {
        stepFreeBall(dt);
        S.resultTimer -= dt;
        if (S.resultTimer <= 0 && S.pendingAction) {
          var act = S.pendingAction;
          S.pendingAction = null;
          if (act === 'afterAttack') afterAttackResolved();
          else if (act === 'afterDefense') afterDefenseResolved();
        }
      }
      function afterAttackResolved() {
        if (S.mode === 'practice') { startDefenseTurn('🛡️ 골키퍼 차례 — 막아보자!'); return; }
        if (S.pScore >= WIN_GOALS) startDefenseTurn('🔥 마지막 공격! 반드시 막아라!');
        else startDefenseTurn('🛡️ 골키퍼 차례 — AI의 프리킥!');
      }
      function nextPair(msg) { S.pair++; startAttackTurn(msg, 'clear'); }
      function afterDefenseResolved() {
        if (S.mode === 'practice') { startAttackTurn('⚽ 다시 공격 차례!'); return; }
        if (S.sudden) {
          if (S.pScore !== S.aScore) { endMatch(S.pScore > S.aScore ? 'win' : 'lose'); return; }
          nextPair('🔥 서든데스 계속! 한 골 차로 승부!');
          return;
        }
        if (S.pScore >= WIN_GOALS || S.aScore >= WIN_GOALS) {
          if (S.pScore === S.aScore) { S.sudden = true; updateRoundPanel(); nextPair('🔥 5:5! 서든데스 시작 — 한 골 차로 승부!'); }
          else endMatch(S.pScore > S.aScore ? 'win' : 'lose');
          return;
        }
        nextPair('⚽ 공격 차례! ' + S.pScore + ' : ' + S.aScore);
      }

      /* ── 기록·저장·오버레이·모드 전환 ─────────────────────────── */
      function saveBest() {
        if (S.score > S.best) { S.best = S.score; Arcade.storage.set(BEST_KEY, S.best); }
      }
      function saveTour() {
        if (S.mode !== 'tour') return;
        Arcade.storage.set(TOUR_SAVE_KEY, {
          v: 2, active: true, round: S.round, p: S.pScore, a: S.aScore, sudden: S.sudden, turn: S.turn,
          pair: S.pair, windDir: S.wind.dir, windLvl: S.wind.lvl, score: S.score
        });
      }
      function clearTourSave() {
        Arcade.storage.set(TOUR_SAVE_KEY, { v: 2, active: false });
      }
      function hideOverlay() {
        overlay.classList.remove('show', 'fk-ov-win', 'fk-ov-champ', 'fk-ov-lose');
        S.modal = false;
      }
      function showOverlay(o) {
        ovTitle.textContent = o.title;
        ovSub.innerHTML = o.sub || '';
        trophyEl.hidden = !o.trophy;
        newRecEl.hidden = !o.record;
        newRecEl.textContent = o.record || '';
        ovPrimaryFn = o.primary ? o.primary.fn : null;
        ovSecondaryFn = o.secondary ? o.secondary.fn : null;
        retryBtn.textContent = o.primary ? o.primary.label : '확인';
        ov2Btn.hidden = !o.secondary;
        if (o.secondary) ov2Btn.textContent = o.secondary.label;
        overlay.classList.remove('fk-ov-win', 'fk-ov-champ', 'fk-ov-lose');
        if (o.cls) overlay.classList.add(o.cls);
        overlay.classList.add('show');
        S.modal = true;
        syncPowerUi();
      }
      function startAttackTurn(bannerText, cls) {
        S.turn = 'attack'; S.view = 'attack';
        press = null; S.gkKeyL = false; S.gkKeyR = false; S.gkTouchMove = 0; S.gkMove = 0;
        setupAttackTurn();
        S.phase = 'aim';
        saveTour();
        _gkInfoKey = '';
        updateHud(); updateRuleUi(); updateRoundPanel(); syncPowerUi(); syncTurnUi();
        draw();
        if (bannerText) showBanner(bannerText, cls || 'clear', 1150);
      }
      function startDefenseTurn(bannerText, cls) {
        S.turn = 'defense'; S.view = 'gk';
        press = null;
        setupDefenseTurn();
        saveTour();
        _gkInfoKey = '';
        updateHud(); updateRuleUi(); updateRoundPanel(); syncPowerUi(); syncTurnUi();
        draw();
        if (bannerText) showBanner(bannerText, cls || 'boss', 1150);
      }
      function startMatch(round, opts) {
        opts = opts || {};
        S.mode = 'tour'; S.over = false;
        S.pScore = 0; S.aScore = 0; S.sudden = false; S.pair = 0;
        if (round === 0) S.score = 0;
        hideOverlay();
        applyRoundConfig(round, null);
        var bt = opts.banner === undefined ? ('🏆 ' + ROUNDS[S.round].name + ' 시작! 상대: ' + ROUNDS[S.round].opp) : opts.banner;
        startAttackTurn(bt, 'clear');
        updateRoundPanel();
      }
      function startPractice() {
        S.mode = 'practice'; S.over = false;
        S.pScore = 0; S.aScore = 0; S.sudden = false; S.pair = 0; S.score = 0;
        hideOverlay();
        applyRoundConfig(0, { dir: 0, lvl: 0 });
        startAttackTurn('🎯 자유 연습 시작! 공격 ↔ 골키퍼를 번갈아 연습합니다', 'clear');
        updateRoundPanel();
      }
      function resumeFromSave(sv) {
        S.mode = 'tour'; S.over = false;
        S.pScore = clamp(Number(sv.p) || 0, 0, 99); S.aScore = clamp(Number(sv.a) || 0, 0, 99);
        S.sudden = !!sv.sudden; S.pair = Number(sv.pair) || 0; S.score = Number(sv.score) || 0;
        hideOverlay();
        applyRoundConfig(Number(sv.round) || 0, { dir: Number(sv.windDir) || 0, lvl: Number(sv.windLvl) || 0 });
        if (sv.turn === 'defense') startDefenseTurn('▶ 이어하기 — ' + ROUNDS[S.round].name + ' 골키퍼 차례!');
        else startAttackTurn('▶ 이어하기 — ' + ROUNDS[S.round].name + ' 공격 차례!');
        updateRoundPanel();
      }
      function askResume(sv) {
        S.mode = 'tour'; S.over = false;
        S.pScore = Number(sv.p) || 0; S.aScore = Number(sv.a) || 0;
        S.sudden = !!sv.sudden; S.pair = Number(sv.pair) || 0; S.score = Number(sv.score) || 0;
        applyRoundConfig(Number(sv.round) || 0, { dir: Number(sv.windDir) || 0, lvl: Number(sv.windLvl) || 0 });
        S.turn = 'attack'; S.view = 'attack';
        setupAttackTurn();
        S.phase = 'menu';
        _gkInfoKey = '';
        updateHud(); updateRuleUi(); updateRoundPanel(); syncPowerUi(); syncTurnUi(); draw();
        var R = ROUNDS[S.round];
        var turnTxt = sv.turn === 'defense' ? '골키퍼 차례' : '공격 차례';
        showOverlay({
          title: '🏆 64강 토너먼트',
          sub: '진행 중인 도전이 있어요!<br><b>' + R.name + ' · ' + R.opp + '</b> — 나 <b>' + S.pScore + ' : ' + S.aScore + '</b> 상대 (' + turnTxt + ')',
          record: '🏆 우승 ' + S.wins + '회 · 진행 상황은 자동 저장됩니다',
          primary: { label: '▶ 이어하기', fn: function () { resumeFromSave(sv); } },
          secondary: { label: '🔄 64강부터 새 도전', fn: function () { startMatch(0); } }
        });
      }
      function setMode(m) {
        if (m === 'practice') {
          if (S.mode === 'practice' && !S.over) return;
          startPractice();
          return;
        }
        if (S.mode === 'tour' && !S.over) return;
        var sv = Arcade.storage.get(TOUR_SAVE_KEY, null);
        if (sv && sv.active) askResume(sv); else startMatch(0);
      }
      function endMatch(result) {
        var R = ROUNDS[S.round];
        if (result === 'win') {
          S.score += 250 + S.round * 150; saveBest();
          if (S.round < ROUNDS.length - 1) {
            var nextR = S.round + 1;
            startMatch(nextR, { banner: null });
            hideBanner();
            var NR = ROUNDS[nextR];
            showOverlay({
              title: '🎉 ' + R.name + ' 승리!',
              sub: '다음 상대: <b>' + NR.name + ' · ' + NR.opp + '</b> (' + NR.tag + ')<br>' + NR.desc,
              record: '진행 상황은 자동 저장됩니다 — 언제든 이어서 도전!',
              cls: 'fk-ov-win',
              primary: { label: '▶ ' + NR.name + ' 도전!', fn: function () {
                hideOverlay();
                showBanner('🏆 ' + ROUNDS[S.round].name + ' 시작! 상대: ' + ROUNDS[S.round].opp, 'clear', 1400);
                syncPowerUi(); updateRuleUi(); draw();
              } }
            });
            SND.play('clear');
            clearTimeout(cheerTimer); cheerTimer = setTimeout(function () { if (!destroyed) SND.play('fanfare'); }, 140);
          } else {
            S.wins += 1; Arcade.storage.set(TOUR_WIN_KEY, S.wins);
            S.score += 1000; saveBest();
            clearTourSave();
            S.over = true; S.phase = 'over';
            syncPowerUi(); updateHud(); updateRoundPanel();
            SND.play('win');
            clearTimeout(cheerTimer); cheerTimer = setTimeout(function () { if (!destroyed) { SND.play('fanfare'); SND.play('score'); } }, 160);
            spawnConfetti(W / 2, 200); spawnConfetti(W / 3, 160); spawnConfetti(W * 2 / 3, 160);
            showOverlay({
              title: '🏆 우승이다!!', trophy: true,
              sub: '64강 → 32강 → 16강 → 8강 → 4강 → 결승을 모두 정복!<br>최종 스코어 나 <b>' + S.pScore + ' : ' + S.aScore + '</b> ' + R.opp + '<br>🏆 우승 통산 <b>' + S.wins + '회</b>',
              record: '🏆 우승 ' + S.wins + '회 달성!',
              cls: 'fk-ov-champ',
              primary: { label: '🔄 새 토너먼트 도전', fn: function () { startMatch(0); } },
              secondary: { label: '🎯 자유 연습', fn: function () { startPractice(); } }
            });
          }
        } else {
          clearTourSave();
          S.over = true; S.phase = 'over'; S.mood = null;
          syncPowerUi(); updateHud(); updateRoundPanel();
          SND.play('lose');
          setTimeout(function () { if (!destroyed) SND.play('gameover'); }, 180);
          var title = S.round === ROUNDS.length - 1 ? '🥈 준우승… 결승 석패!' : '😢 탈락… ' + R.name + '에서 아쉽게!';
          showOverlay({
            title: title,
            sub: '최종 스코어 나 <b>' + S.pScore + ' : ' + S.aScore + '</b> ' + R.opp + '<br>같은 라운드에 다시 도전하거나 64강부터 새로 시작해 보세요!',
            cls: 'fk-ov-lose',
            primary: { label: '🔄 같은 라운드 재도전', fn: function () { var r = S.round; startMatch(r); } },
            secondary: { label: '🏠 64강부터 새 도전', fn: function () { startMatch(0); } }
          });
        }
      }

      /* ── AI 키커 슛 설계(골문 코너 지향 + 정확도 노이즈 + 커브·로빙) ── */
      function planAIShot() {
        var cfg = S.cfg, dist = S.spot.y - GOAL_Y;
        var bx = S.spot.x, by = S.spot.y;
        var side = Math.random() < 0.5 ? -1 : 1;
        var cornerBias = cfg.corner * (0.55 + Math.random() * 0.45);
        var tx = GOAL_CX + side * (GOAL_HALF - 18) * cornerBias + gaussRand() * cfg.noise;
        var hRoll = Math.random();
        var th = hRoll < 0.30 ? 14 + Math.random() * 26 : (hRoll < 0.72 ? 46 + Math.random() * 28 : 82 + Math.random() * 24);
        if (Math.random() < cfg.lobChance) th = Math.min(CROSS_H - 8, 80 + Math.random() * 26);
        th += gaussRand() * cfg.hNoise * 0.5;
        th = clamp(th, 4, CROSS_H + 34);
        tx = clamp(tx, GOAL_X0 - 46, GOAL_X1 + 46);
        var spinX = 0, spinY = 0;
        if (Math.random() < cfg.curveChance) spinX = (Math.random() < 0.5 ? -1 : 1) * cfg.curve * (0.55 + Math.random() * 0.45);
        if (Math.random() < cfg.lobChance) spinY = -(0.22 + Math.random() * 0.45);
        else if (Math.random() < 0.22) spinY = 0.18 + Math.random() * 0.38;
        var power = cfg.pLo + Math.random() * (cfg.pHi - cfg.pLo);
        var elev = clamp((th - H_LO + spinY * SPIN_H) / (H_HI - H_LO), 0.03, 1);
        var ang = clampAngle(Math.atan2(GOAL_Y - by, tx - bx));
        var sim = simulateShot(bx, by, ang, power, spinX, spinY, elev);
        for (var it = 0; it < 5; it++) {
          var err = tx - sim.cross.x;
          if (Math.abs(err) < 1.2) break;
          ang = clampAngle(ang + err / Math.max(140, dist));
          sim = simulateShot(bx, by, ang, power, spinX, spinY, elev);
        }
        return { bx: bx, by: by, ang: ang, power: power, spinX: spinX, spinY: spinY, elev: elev, sim: sim, T: sim.params.T };
      }
      function launchAIShot() {
        var plan = S.aiPlan, ak = S.aiKick;
        if (!plan || !ak || ak.launched) return;
        ak.launched = true;
        var b = S.ball;
        var sp = shotParams(plan.ang, plan.power, plan.spinY, plan.elev);
        b.gx = plan.bx; b.gy = plan.by; b.h = 0;
        b.vx = Math.cos(plan.ang) * sp.spd;
        b.vy = sp.vy; b.vz = sp.vz; b.grav = sp.g;
        b.spinX = plan.spinX; b.spinY = plan.spinY; b.caught = false;
        S.tflightEst = Math.max(0.2, (b.gy - GOAL_Y) / Math.max(60, -b.vy));
        S.phase = 'gk_flight';
        S.shotTime = 0; acc = 0; S.trail = []; S.shotFlags = { bounces: 0 };
        var gp = projGK(S.spot.x, S.spot.y, 0);
        spawnSpray(clamp(gp.x, 60, W - 60), gp.y - 3, 8, (Math.random() - 0.5) * 120, -50);
        S.shake = Math.max(S.shake, 2.4);
        SND.play('shot');
        updateGkInfo();
      }
      function gkReach() {
        var g = S.gkk;
        if (!g || !g.diving) return { cx: g ? g.x : GOAL_CX, cy: 50, rx: 54, ry: 64, p: 0 };
        var p = easeOut(clamp(g.t / g.dur, 0, 1));
        var off = (g.dir || 0) * 104 * p;
        if (g.high) return { cx: g.x + off, cy: 28 + 52 * p, rx: 58, ry: 56, p: p };
        return { cx: g.x + off, cy: 26, rx: 66, ry: 50, p: p };
      }
      function gkDive(dir, high) {
        if (S.over || S.modal || S.turn !== 'defense' || !S.gkk) return;
        if (S.phase !== 'gk_ready' && S.phase !== 'gk_run' && S.phase !== 'gk_flight') return;
        var g = S.gkk;
        if (g.diving) return;
        g.diving = true; g.dir = dir; g.high = !!high; g.t = 0;
        if (dir) g.face = dir;
        SND.play('jump');
        updateGkInfo();
        draw();
      }
      function stepGKFlight(dt) {
        var b = S.ball;
        var prevGx = b.gx, prevGy = b.gy, prevH = b.h;
        var p = Math.min(1.3, S.shotTime / S.tflightEst);
        var az = -(b.grav || G_GRAV);
        if (b.spinY > 0) az -= b.spinY * 300 * Math.pow(p, 1.5);
        b.vz += az * dt;
        b.h += b.vz * dt;
        if (b.h <= 0 && b.vz < 0) {
          b.h = 0;
          if (-b.vz > 70) b.vz = -b.vz * 0.36; else b.vz = 0;
          b.vx *= 0.988; b.vy *= 0.988;
        }
        var cf = Math.max(0.45, Math.min(1.15, -b.vy / 600));
        b.vx += (b.spinX * curveAccel() * cf + S.wind.ax) * dt;
        b.gx += b.vx * dt;
        b.gy += b.vy * dt;
        spinBallVisual(b, dt);
        S.trail.push({ gx: b.gx, gy: b.gy, h: b.h, life: 1 });
        if (S.trail.length > 50) S.trail.shift();
        if (prevGy > GOAL_Y && b.gy <= GOAL_Y && b.vy < 0) {
          var f2 = (prevGy - GOAL_Y) / (prevGy - b.gy);
          var gx = prevGx + (b.gx - prevGx) * f2;
          var gh = prevH + (b.h - prevH) * f2;
          b.gx = gx; b.gy = GOAL_Y; b.h = Math.max(0, gh);
          judgeGK(gx, Math.max(0, gh));
          return;
        }
        if (b.gy < GOAL_Y - 90 || b.gx < -40 || b.gx > W + 40) { judgeGK(b.gx, Math.max(0, b.h)); return; }
      }
      function judgeGK(gx, gh) {
        var r = gkReach();
        var dx = (gx - r.cx) / r.rx, dy = (gh - r.cy) / r.ry;
        if (dx * dx + dy * dy <= 1) { onGKSave(gx, gh, dx * dx + dy * dy <= 0.31); return; }
        if (gx < GOAL_X0 - 8 || gx > GOAL_X1 + 8) { onGKMiss('wide', gx, gh); return; }
        if (Math.abs(gx - GOAL_X0) <= 6 || Math.abs(gx - GOAL_X1) <= 6) { onGKMiss('post', gx, gh, gx < GOAL_CX ? GOAL_X0 : GOAL_X1); return; }
        if (gh > CROSS_H) {
          if (gh <= CROSS_H + 8 && gx >= GOAL_X0 - 8 && gx <= GOAL_X1 + 8) onGKMiss('bar', gx, gh);
          else onGKMiss('over', gx, gh);
          return;
        }
        if (gx <= GOAL_X0 + 6 || gx >= GOAL_X1 - 6) { onGKMiss('post', gx, gh, gx < GOAL_CX ? GOAL_X0 : GOAL_X1); return; }
        onGKGoal(gx, gh);
      }
      function onGKSave(gx, gh, isCatch) {
        var b = S.ball, g = S.gkk;
        var r = gkReach();
        b.gx = gx; b.gy = GOAL_Y + 2; b.h = Math.max(0, gh);
        g.saveAnim = 1;
        var sp = projGK(gx, GOAL_Y, gh);
        if (isCatch) {
          b.caught = true; b.vx = 0; b.vy = 0; b.vz = 0;
          S.lastOutcome = 'catch';
          addPop(clamp(sp.x, 80, W - 80), Math.max(70, sp.y - 40), '캐치!!', '#9fe8ff');
          showBanner('🧤 캐치!! 완벽한 선방! ' + S.pScore + ' : ' + S.aScore, 'clear', 1400);
          SND.play('cushion'); SND.play('select');
        } else {
          b.vy = Math.abs(b.vy) * 0.36 + 70;
          b.vx = (gx < r.cx ? -1 : 1) * (110 + Math.random() * 90);
          b.vz = 130 + Math.random() * 80;
          S.lastOutcome = 'save';
          addPop(clamp(sp.x, 80, W - 80), Math.max(70, sp.y - 40), '선방!!', '#9fe8ff');
          showBanner('🛡️ 선방!! 쳐냈다! ' + S.pScore + ' : ' + S.aScore, 'clear', 1400);
          SND.play('cushion'); SND.play('hit');
        }
        S.shake = 5;
        S.phase = 'result'; S.resultTimer = 1.75; S.pendingAction = 'afterDefense';
        updateHud(); updateRoundPanel();
      }
      function onGKGoal(gx, gh) {
        S.aScore += 1;
        S.lastOutcome = 'conceded';
        S.netShake = 1; S.shake = 8;
        S.phase = 'result'; S.resultTimer = 1.9; S.pendingAction = 'afterDefense';
        var b = S.ball;
        b.gy = GOAL_Y - 2; b.vy = Math.min(b.vy, -60);
        var gp = projGK(gx, GOAL_Y, gh);
        addPop(clamp(gp.x, 80, W - 80), Math.max(80, gp.y - 30), '실점…', '#ff9aa8');
        showBanner('😖 실점… ' + S.pScore + ' : ' + S.aScore, 'boss', 1400);
        SND.play('lose'); SND.play('cushion');
        updateHud(); updateRoundPanel();
      }
      function onGKMiss(kind, gx, gh, extra) {
        var b = S.ball;
        S.lastOutcome = 'ai_' + kind;
        var msg = { wide: '😮‍💨 빗나갔다! 위기 모면!', over: '😮‍💨 크로스바 위로! 위기 모면!', post: '골대 강타! 위기 모면!', bar: '크로스바 강타! 위기 모면!' }[kind] || '위기 모면!';
        msg += ' ' + S.pScore + ' : ' + S.aScore;
        S.phase = 'result'; S.resultTimer = 1.6; S.pendingAction = 'afterDefense';
        if (kind === 'post') {
          var px = extra || (gx < GOAL_CX ? GOAL_X0 : GOAL_X1);
          b.gx = px; b.gy = GOAL_Y + 2; b.vx = (gx < GOAL_CX ? 1 : -1) * Math.abs(b.vx) * 0.5;
          b.vy = Math.abs(b.vy) * 0.5 + 30; b.vz = Math.max(b.vz, 80);
          S.shake = 8; SND.play('clack'); SND.play('cushion');
        } else if (kind === 'bar') {
          b.gy = GOAL_Y + 2; b.vz = -Math.abs(b.vz) * 0.35 - 60; b.vy = Math.abs(b.vy) * 0.35 + 20; b.vx *= 0.5;
          S.shake = 8; SND.play('clack'); SND.play('cushion');
        } else if (kind === 'over') {
          b.vy = Math.abs(b.vy) * 0.4; b.vx *= 0.6; SND.play('cushion');
        } else {
          b.vy = Math.abs(b.vy) * 0.4; b.vx *= 0.8; SND.play('cushion');
        }
        var gp = projGK(gx, GOAL_Y, Math.min(gh, CROSS_H));
        addPop(clamp(gp.x, 80, W - 80), Math.max(80, gp.y - 30), kind === 'post' ? '골대!' : (kind === 'bar' ? '크로스바!' : '아웃!'), '#d8ffe8');
        showBanner(msg, 'clear', 1300);
        updateHud(); updateRoundPanel();
      }
      function advanceGKStep() {
        S.shotTime += DT;
        stepGKFlight(DT);
      }

      /* ── 입력 ──────────────────────────────────────────────────── */
      function canvasPoint(e) {
        var rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return null;
        return { x: (e.clientX - rect.left) * (W / rect.width), y: (e.clientY - rect.top) * (H / rect.height) };
      }
      /* 화면 커서 위치 → 골라인 평면(z=470) 위 목표점(gx, 높이 h)으로 역투영.
         좌우(X)는 조준 방향(aimAngle), 상하(Y)는 목표 높이(S.elev)로 함께 조준된다. */
      function aimAtPointer(p) {
        var z = CAM.zGoal;
        var gx = S.cam.x + z * S.cam.tan + (p.x - W / 2) * z / CAM.focal;
        var h = CAM.h - (p.y - CAM.horizon) * z / CAM.focal;
        gx = clamp(gx, GOAL_X0 - AIM_CLAMP, GOAL_X1 + AIM_CLAMP);
        S.aimAngle = clampAngle(Math.atan2(GOAL_Y - S.spot.y, gx - S.spot.x));
        S.elev = clamp((h - H_LO) / (H_HI - H_LO), 0, 1);
      }
      canvas.addEventListener('pointerdown', function (e) {
        if (S.over || S.modal) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;   // 우클릭 등은 위치 재지정(우클릭)으로
        var p = canvasPoint(e); if (!p) return;
        if (S.turn === 'defense') {
          if (S.phase !== 'gk_ready' && S.phase !== 'gk_run' && S.phase !== 'gk_flight') return;
          e.preventDefault();
          var gk = S.gkk; if (!gk || gk.diving) return;
          var wx = gkWorldXAtGoal(p.x);
          var diff = wx - gk.x;
          var dir = Math.abs(diff) < 26 ? 0 : (diff > 0 ? 1 : -1);
          var crossY = projGK(GOAL_CX, GOAL_Y, CROSS_H).y;
          var groundY = projGK(GOAL_CX, GOAL_Y, 0).y;
          var midY = crossY + (groundY - crossY) * 0.5;
          gkDive(dir, p.y < midY);       // 탭/클릭한 위치로 다이빙(위쪽=높게·아래쪽=낮게)
          return;
        }
        if (S.phase === 'power') {
          // ② 왕복 파워 게이지 — 누르는 그 순간의 힘으로 슛!
          e.preventDefault();
          startKick();
          return;
        }
        if (S.phase !== 'aim') return;
        e.preventDefault();
        // ① 위치 지정 — 누른 지점(골대 위)으로 바로 조준하고, 손을 떼면 '위치 지정 완료'
        press = { id: e.pointerId };
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
        if (p.y < AIM_ZONE_Y) aimAtPointer(p);
        draw();
      }, { signal: ac.signal });
      canvas.addEventListener('pointermove', function (e) {
        if (S.over || S.modal) return;
        if (S.turn === 'defense') {
          // 수비 준비 시간: 마우스를 움직이면 골키퍼가 그 좌우 위치로 슬쩍 이동
          if (S.phase !== 'gk_ready' || e.pointerType !== 'mouse') return;
          var pd = canvasPoint(e); if (!pd) return;
          var gd = S.gkk; if (!gd || gd.diving) return;
          gd.x = clamp(gkWorldXAtGoal(pd.x), GKK_MIN, GKK_MAX);
          gd.face = pd.x < W / 2 ? -1 : 1;
          draw();
          return;
        }
        if (S.phase !== 'aim') return;
        var p = canvasPoint(e); if (!p) return;
        if (press && press.id === e.pointerId) {
          e.preventDefault();
          if (p.y < AIM_ZONE_Y) { aimAtPointer(p); draw(); }
        } else if (e.pointerType === 'mouse' && e.buttons === 0) {
          // 조준 중 마우스 이동: 골대 위 커서 위치가 곧 목표점(좌우 + 높이)
          if (p.y < AIM_ZONE_Y) { aimAtPointer(p); draw(); }
        }
      }, { signal: ac.signal });
      canvas.addEventListener('pointerup', function (e) {
        if (!press || press.id !== e.pointerId) return;
        press = null;
        if (S.phase === 'aim' && !S.over && !S.modal && S.turn === 'attack') lockTarget();   // 위치 지정 완료 → 2단계 파워 측정
      }, { signal: ac.signal });
      canvas.addEventListener('pointercancel', function (e) {
        if (press && press.id === e.pointerId) press = null;
      }, { signal: ac.signal });
      canvas.addEventListener('contextmenu', function (e) {
        e.preventDefault();
        if (S.phase === 'power' && !S.over && !S.modal) reaim();       // 우클릭 = 다시 조준
      }, { signal: ac.signal });

      /* 당점 패드 (가운데 클릭 = 초기화) */
      var spinDragId = null;
      function spinFromEvent(e, allowReset) {
        var rect = spinCanvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        var x = (e.clientX - rect.left) * (150 / rect.width);
        var y = (e.clientY - rect.top) * (150 / rect.height);
        var dxp = x - 75, dyp = y - 75;
        var raw = Math.sqrt(dxp * dxp + dyp * dyp);
        if (raw < 10) {
          // 중앙 = 당점 초기화(직선슛)
          var wasReset = false;
          if (S.spin.x !== 0 || S.spin.y !== 0) wasReset = true;
          S.spin.x = 0; S.spin.y = 0;
          if (allowReset) {
            updateSpinUi(); drawSpinPad(); draw();
            if (wasReset) { showBanner('당점 초기화 · 직선슛', 'clear', 700); SND.play('select'); }
          }
          return;
        }
        if (raw < 13) { S.spin.x = 0; S.spin.y = 0; updateSpinUi(); drawSpinPad(); draw(); return; }
        var sx = dxp / 36, sy = -dyp / 36;
        var m = Math.sqrt(sx * sx + sy * sy);
        if (m > 1) { sx /= m; sy /= m; }
        S.spin.x = clamp(sx, -1, 1); S.spin.y = clamp(sy, -1, 1);
        updateSpinUi(); drawSpinPad(); draw();
      }
      spinCanvas.addEventListener('pointerdown', function (e) {
        if (S.over || S.modal || S.turn === 'defense') return;
        e.preventDefault();
        spinDragId = e.pointerId;
        try { spinCanvas.setPointerCapture(e.pointerId); } catch (err) {}
        spinFromEvent(e, true);
      }, { signal: ac.signal });
      spinCanvas.addEventListener('pointermove', function (e) {
        if (spinDragId !== e.pointerId) return;
        e.preventDefault();
        spinFromEvent(e, false);
      }, { signal: ac.signal });
      spinCanvas.addEventListener('pointerup', function (e) {
        if (spinDragId === e.pointerId) spinDragId = null;
      }, { signal: ac.signal });
      spinCanvas.addEventListener('pointercancel', function (e) {
        if (spinDragId === e.pointerId) spinDragId = null;
      }, { signal: ac.signal });

      newBtn.addEventListener('click', function () {
        if (S.mode === 'practice') startPractice(); else startMatch(0);
        newBtn.blur();
      }, { signal: ac.signal });
      retryBtn.addEventListener('click', function () { var fn = ovPrimaryFn; retryBtn.blur(); if (fn) fn(); }, { signal: ac.signal });
      ov2Btn.addEventListener('click', function () { var fn = ovSecondaryFn; ov2Btn.blur(); if (fn) fn(); }, { signal: ac.signal });
      reaimBtn.addEventListener('click', function () { reaim(); reaimBtn.blur(); }, { signal: ac.signal });
      modeTourBtn.addEventListener('click', function () { setMode('tour'); modeTourBtn.blur(); }, { signal: ac.signal });
      modePracBtn.addEventListener('click', function () { setMode('practice'); modePracBtn.blur(); }, { signal: ac.signal });
      /* 모바일 골키퍼 터치 버튼: 좌우 버튼은 누르고 있는 동안 이동, 다이빙 버튼은 바라보는 쪽으로 높게 다이빙 */
      function gkHold(btn, dir) {
        var start = function (e) { e.preventDefault(); S.gkTouchMove = dir; if (S.gkk) S.gkk.face = dir; };
        var end = function () { if (S.gkTouchMove === dir) S.gkTouchMove = 0; };
        btn.addEventListener('pointerdown', start, { signal: ac.signal });
        btn.addEventListener('pointerup', end, { signal: ac.signal });
        btn.addEventListener('pointerleave', end, { signal: ac.signal });
        btn.addEventListener('pointercancel', end, { signal: ac.signal });
        btn.addEventListener('click', function (e) { e.preventDefault(); btn.blur(); }, { signal: ac.signal });
      }
      gkHold(gkLeftBtn, -1);
      gkHold(gkRightBtn, 1);
      gkDiveBtn.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        var g = S.gkk; if (!g) return;
        var dir = S.gkMove || g.face || 0;
        gkDive(dir, true);
      }, { signal: ac.signal });
      gkDiveBtn.addEventListener('click', function (e) { e.preventDefault(); gkDiveBtn.blur(); }, { signal: ac.signal });

      window.addEventListener('keydown', function (e) {
        if (!document.body.contains(canvas)) return;
        if (S.modal || S.over) return;
        if (S.turn === 'defense') {
          if (S.phase === 'gk_ready' || S.phase === 'gk_run' || S.phase === 'gk_flight') {
            var dk = e.key;
            if (dk === 'ArrowLeft' || dk === 'a' || dk === 'A') { S.gkKeyL = true; e.preventDefault(); }
            else if (dk === 'ArrowRight' || dk === 'd' || dk === 'D') { S.gkKeyR = true; e.preventDefault(); }
            else if (dk === 'ArrowUp' || dk === 'w' || dk === 'W' || dk === ' ') {
              e.preventDefault();
              // 누르고 있는 방향(←→/A D)으로 높게 다이빙 — 아무 방향도 안 누르면 제자리 높게 점프
              if (!e.repeat) gkDive((S.gkKeyR ? 1 : 0) - (S.gkKeyL ? 1 : 0), true);
            } else if (dk === 'ArrowDown' || dk === 's' || dk === 'S') {
              e.preventDefault();
              if (!e.repeat) gkDive((S.gkKeyR ? 1 : 0) - (S.gkKeyL ? 1 : 0), false);
            }
          }
          return;
        }
        if (S.phase === 'aim' && !S.over) {
          if (e.key === 'ArrowLeft') { S.aimAngle = clampAngle(S.aimAngle - 0.028); e.preventDefault(); draw(); }
          else if (e.key === 'ArrowRight') { S.aimAngle = clampAngle(S.aimAngle + 0.028); e.preventDefault(); draw(); }
          else if (e.key === 'ArrowUp') { S.elev = clamp(S.elev + 0.08, 0, 1); e.preventDefault(); draw(); }
          else if (e.key === 'ArrowDown') { S.elev = clamp(S.elev - 0.08, 0, 1); e.preventDefault(); draw(); }
          else if (e.key === ' ' || e.key === 'Enter') { lockTarget(); e.preventDefault(); }   // ① 위치 지정 완료 → 2단계 파워 측정
        } else if (S.phase === 'power' && !S.over) {
          // 키를 누르고 있어서 반복되는 keydown은 무시(위치 지정용 Space를 누른 채여도 바로 슛되지 않게)
          if (e.repeat) { if (e.key === ' ' || e.key === 'Enter') e.preventDefault(); return; }
          if (e.key === ' ' || e.key === 'Enter') { startKick(); e.preventDefault(); }         // ② 그 순간의 힘으로 슛!
          else if (e.key === 'Escape') { reaim(); e.preventDefault(); }                        // Esc = 다시 조준(취소)
          else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            // 잠근 위치를 풀고 화살표로 미세 조정
            reaim(true);
            if (e.key === 'ArrowLeft') S.aimAngle = clampAngle(S.aimAngle - 0.028);
            else if (e.key === 'ArrowRight') S.aimAngle = clampAngle(S.aimAngle + 0.028);
            else if (e.key === 'ArrowUp') S.elev = clamp(S.elev + 0.08, 0, 1);
            else S.elev = clamp(S.elev - 0.08, 0, 1);
            e.preventDefault(); draw();
          }
        }
      }, { signal: ac.signal });
      window.addEventListener('keyup', function (e) {
        var k = e.key;
        if (k === 'ArrowLeft' || k === 'a' || k === 'A') S.gkKeyL = false;
        if (k === 'ArrowRight' || k === 'd' || k === 'D') S.gkKeyR = false;
      }, { signal: ac.signal });
      window.addEventListener('blur', function () { S.gkKeyL = false; S.gkKeyR = false; S.gkTouchMove = 0; }, { signal: ac.signal });

      /* ── 프레임 루프 ── */
      function updatePresentation(dt) {
        S.time += dt;
        var i;
        // ── 골키퍼(내 수비) 턴: 이동·다이빙·AI 도움닫기·발사 ──
        if (S.turn === 'defense' && S.gkk) {
          var gk = S.gkk;
          if (S.phase === 'gk_ready') {
            S.gkReadyT += dt;
            if (S.gkReadyT >= GK_READY) {
              S.gkReadyT = 0; S.phase = 'gk_run';
              if (S.aiKick) S.aiKick.t = 0;
              SND.play('select'); updateGkInfo();
            }
          }
          if (S.phase === 'gk_ready' || S.phase === 'gk_run' || S.phase === 'gk_flight') {
            S.gkMove = (S.gkKeyL ? -1 : 0) + (S.gkKeyR ? 1 : 0);
            if (S.gkMove === 0 && S.gkTouchMove) S.gkMove = S.gkTouchMove;
            if (!gk.diving) {
              if (S.gkMove) {
                gk.x = clamp(gk.x + S.gkMove * GKK_SPEED * dt, GKK_MIN, GKK_MAX);
                gk.face = S.gkMove; gk.dir = S.gkMove;
              }
              gk.move = S.gkMove;
            } else {
              gk.move = 0;
            }
          } else {
            S.gkMove = 0; gk.move = 0;
          }
          if (S.aiKick && (S.phase === 'gk_run' || S.phase === 'gk_flight' || S.phase === 'result')) {
            S.aiKick.t += dt;
            if (S.phase === 'gk_run' && !S.aiKick.launched && S.aiKick.t >= S.aiKick.contact) launchAIShot();
          }
          if (gk.diving) gk.t += dt; else gk.t = 0;
          if (gk.saveAnim > 0) gk.saveAnim = Math.max(0, gk.saveAnim - dt * 1.25);
        }
        // 키커 동작 타이머 & 공 발사
        if (S.kick) {
          S.kick.t += dt;
          if (!S.kick.launched && S.kick.t >= KICK_CONTACT) {
            S.kick.launched = true;
            launchBall();
          }
          if (S.kick.t > 0.9) S.kick = null;
        }
        if (S.mood) S.mood.t += dt;
        // ② 왕복 파워 게이지: 약하게(0%) ↔ 강하게(100%) — 바늘 위치가 곧 그 순간의 힘(power)
        if (S.phase === 'power' && !S.over) {
          S.powerT += dt;
          var pu = (S.powerT / POWER_HALF) % 2;
          S.power = (pu < 1 ? pu : 2 - pu) * 100;
          syncPowerUi();
        }
        // 파워에 맞춰 키커 도움닫기(다리 빼기) 자세가 실시간 연동
        var wTarget = 0;
        if (S.phase === 'power' && !S.over) wTarget = clamp(S.power / 100, 0, 1);
        S.windup += (wTarget - S.windup) * Math.min(1, dt * 16);
        if (S.windup < 0.002 && wTarget === 0) S.windup = 0;
        // 궤적 잔상
        for (i = S.trail.length - 1; i >= 0; i--) {
          S.trail[i].life -= dt * 1.5;
          if (S.trail[i].life <= 0) S.trail.splice(i, 1);
        }
        if (S.netShake > 0) S.netShake = Math.max(0, S.netShake - dt * 1.25);
        if (S.shake > 0.15) S.shake *= Math.pow(0.0015, dt); else S.shake = 0;
        for (i = S.confetti.length - 1; i >= 0; i--) {
          var p = S.confetti[i];
          p.vy += 560 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.life -= dt;
          if (p.life <= 0 || p.y > H + 30) S.confetti.splice(i, 1);
        }
        for (i = S.spray.length - 1; i >= 0; i--) {
          var sp = S.spray[i];
          sp.vy += 520 * dt; sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.life -= dt;
          if (sp.life <= 0) S.spray.splice(i, 1);
        }
        for (i = S.pops.length - 1; i >= 0; i--) {
          var q = S.pops[i];
          q.y -= 26 * dt; q.life -= dt;
          if (q.life <= 0) S.pops.splice(i, 1);
        }
        if (S.keeper.saveAnim > 0) S.keeper.saveAnim = Math.max(0, S.keeper.saveAnim - dt * 1.5);
        S.keeper.leanAmt += (S.keeper.leanTarget - S.keeper.leanAmt) * Math.min(1, dt * 10);
        // 세리머니 무릎 슬라이딩 잔디 파편
        if (S.mood && S.mood.type === 'goal') {
          var mt = S.mood.t;
          if (mt > 0.30 && mt < 1.05 && Math.random() < 0.75) {
            var a = kickerAnchor();
            var kp = proj(a.gx, a.gy, 0);
            var s2 = clamp((mt - 0.28) / 0.78, 0, 1);
            var kx = kp.x - 68 - 165 * (1 - (1 - s2) * (1 - s2));
            spawnSpray(clamp(kx, 80, W - 80) + 16, kp.y - 3, 2, 60, -70);
          }
        }
        // 조준·파워 단계: 당점 방향으로 공이 천천히 돌며 스핀을 미리 보여 준다
        if ((S.phase === 'aim' || S.phase === 'power') && !S.over) {
          var sx = S.spin.x, sy = S.spin.y;
          if (Math.abs(sx) > 0.04 || Math.abs(sy) > 0.04) {
            rotateBall(S.ball.q, sy * 3.2, 0, -sx * 3.6, dt);
          }
        }
      }
      function frame(ts) {
        if (destroyed) return;
        if (!lastTs) lastTs = ts;
        var dt = Math.min(0.05, (ts - lastTs) / 1000);
        lastTs = ts;
        if (dt < 0) dt = 0;
        updatePresentation(dt);
        if (S.phase === 'flight') {
          acc += dt;
          var steps = 0;
          while (acc >= DT && steps < 24 && S.phase === 'flight') {
            advanceFlightStep();
            acc -= DT; steps++;
          }
          if (steps >= 24) acc = 0;
        } else if (S.phase === 'gk_flight') {
          acc += dt;
          var gsteps = 0;
          while (acc >= DT && gsteps < 24 && S.phase === 'gk_flight') {
            advanceGKStep();
            acc -= DT; gsteps++;
          }
          if (gsteps >= 24) acc = 0;
        } else if (S.phase === 'result') {
          acc += dt;
          var s2 = 0;
          while (acc >= DT && s2 < 16) {
            advanceResultStep(DT);
            acc -= DT; s2++;
            if (S.phase !== 'result' && S.phase !== 'flight') break;
          }
          if (s2 >= 16) acc = 0;
        } else {
          acc = 0;
        }
        draw();
        raf = window.requestAnimationFrame(frame);
      }

      /* ── 시작 ── */
      updateSpinUi(); drawSpinPad();
      S.bestBefore = S.best;
      var savedTour = Arcade.storage.get(TOUR_SAVE_KEY, null);
      if (savedTour && savedTour.active && typeof savedTour.round === 'number') askResume(savedTour);
      else startMatch(0);
      raf = window.requestAnimationFrame(frame);

      return {
        destroy: function () {
          destroyed = true;
          clearTimeout(bannerTimer);
          clearTimeout(cheerTimer);
          if (Arcade.setEscGuard) Arcade.setEscGuard(null);
          if (raf) window.cancelAnimationFrame(raf);
          try { ac.abort(); } catch (e) {}
        }
      };
    }
  });
})();
