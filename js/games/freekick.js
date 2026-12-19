/* 동구 아케이드 — 게임 22: 동구 프리킥 커브슛 (당점 패드 · 커브 물리 · 수비벽 · 골키퍼) */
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
  var CURVE_K = 950;                      // 좌우 커브(마그누스) 가속도 계수
  var WIND_UNIT = 24;                     // 바람 1칸당 가속도(px/s²)
  var MAX_PULL = 200;                     // 슬링샷 최대 당김 거리(px)
  var WALL_H = 66;                        // 수비벽 기본 키(px)
  var SAVE_W = 36, SAVE_H = 98;           // 골키퍼 선방 범위(가로·세로)
  var DT = 1 / 120;                       // 물리 고정 스텝
  var BALLS_PER_STAGE = 3;                // 스테이지당 남은 볼
  var BEST_KEY = 'best_freekick';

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
      // 접평면 기저 u, v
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

  /* ── 스테이지 난이도 설정 ───────────────────────────────────────
     거리·각도(중앙→좌→우) · 수비벽 2~5명(3스테이지부터 점프) ·
     골키퍼 반응/속도/커브 읽기 · 바람(2스테이지부터) */
  function stageConfig(stage) {
    var cyc = (stage - 1) % 3;
    var dist = 318 + Math.min(84, Math.floor((stage - 1) / 2) * 12);
    var gy0 = GOAL_Y + dist;
    var bx = GOAL_CX;
    if (cyc === 1) bx = 318 - Math.min(18, Math.floor((stage - 1) / 3) * 4);
    else if (cyc === 2) bx = 642 + Math.min(18, Math.floor((stage - 1) / 3) * 4);
    var n = Math.min(5, 2 + Math.floor((stage - 1) / 2));
    var jump = stage >= 3;
    var jumpH = 30 + Math.min(14, stage);
    var react = Math.max(0.13, 0.30 - (stage - 1) * 0.02);
    var kSpeed = Math.min(250, 120 + (stage - 1) * 16);
    var kRead = Math.min(0.9, 0.10 + (stage - 1) * 0.11);
    var wlvl = 0, wdir = 0;
    if (stage > 1) {
      wlvl = 1 + Math.floor(Math.random() * Math.max(1, Math.min(5, 1 + Math.floor(stage / 2))));
      wdir = Math.random() < 0.5 ? -1 : 1;
    }
    var wallD = 108 + Math.min(28, stage * 2);
    var wallY = gy0 - wallD;
    var frac = wallD / dist;
    var wallCx = bx + (GOAL_CX - bx) * frac;
    return {
      bx: bx, gy0: gy0, dist: dist,
      n: n, wallCx: wallCx, wallY: wallY, half: (n - 1) * 10 + 10,
      jump: jump, jumpH: jumpH,
      react: react, kSpeed: kSpeed, kRead: kRead,
      windDir: wdir, windLvl: wlvl, windAx: wdir * wlvl * WIND_UNIT
    };
  }

  Arcade.register({
    id: 'freekick',
    title: '동구 프리킥 커브슛',
    emoji: '⚽',
    theme: 'freekick',
    tags: ['축구', '스포츠'],
    desc: '당점 패드로 커브·드라이브·로빙을 걸고, 공을 뒤로 당겼다 놓아 프리킥 골! 수비벽과 골키퍼를 피해 탑 코너를 노리세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) {
      if (v === null || v === undefined) return '-';
      return Arcade.fmtNumber(v) + '점';
    },
    controls: '공 아래를 뒤로 당겼다 놓아 슛(드래그) · ←→ 조준 · ↑↓ 파워 · Space 슛 · 당점 패드로 커브/높이',
    mount: function (root) {
      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>⚽ 동구 프리킥 커브슛</h1>' +
              '<p class="sub">당점 패드로 커브·드라이브·로빙을 걸고, 뒤로 당겼다 놓아 프리킥 골을 노려 보세요!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">점수</span><span class="val" id="fk-score">0</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="fk-best">0</span></div>' +
              '<div class="pill"><span class="lbl">스테이지</span><span class="val" id="fk-stage">1</span></div>' +
              '<div class="pill"><span class="lbl">남은 볼</span><span class="val" id="fk-balls">3</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="fk-root">' +
            '<div class="fk-stage-wrap">' +
              '<canvas class="fk-canvas" id="fk-canvas" width="' + W + '" height="' + H + '" role="img" aria-label="동구 프리킥 커브슛 게임 화면"></canvas>' +
              '<div class="ac-banner" id="fk-banner" aria-live="polite"></div>' +
              '<div class="result-overlay" id="fk-overlay" role="dialog" aria-label="게임 결과">' +
                '<h3 id="fk-ovtitle"></h3>' +
                '<p id="fk-ovsub"></p>' +
                '<div class="new-record" id="fk-newrec" hidden></div>' +
                '<div class="ov-actions"><button class="btn primary" type="button" id="fk-retry">다시 도전</button></div>' +
              '</div>' +
            '</div>' +
            '<div class="fk-controls">' +
              '<div class="fk-spinhead">' +
                '<span class="fk-lbl">🎯 당점 패드 <small>공을 찰 지점</small></span>' +
                '<span class="fk-spininfo" id="fk-spininfo">중앙 · 직선슛</span>' +
              '</div>' +
              '<div class="fk-spinrow">' +
                '<div class="fk-spinwrap">' +
                  '<canvas class="fk-spin" id="fk-spin" width="150" height="150" role="img" aria-label="공 당점(회전) 조절 패드"></canvas>' +
                  '<span class="fk-spinlegend">위 드라이브 · 아래 로빙 · 좌우 커브</span>' +
                '</div>' +
              '</div>' +
              '<div class="fk-powerwrap">' +
                '<label class="fk-lbl" for="fk-power">파워 <span id="fk-powval">60%</span></label>' +
                '<input class="fk-power" id="fk-power" type="range" min="20" max="100" step="5" value="60" />' +
              '</div>' +
              '<div class="fk-btns">' +
                '<button class="btn primary fk-shoot" type="button" id="fk-shoot">⚽ 슛! (Space)</button>' +
                '<button class="btn fk-reset-spin" type="button" id="fk-reset-spin">당점 초기화</button>' +
              '</div>' +
              '<div class="fk-wind" id="fk-wind">바람: 없음</div>' +
              '<p class="fk-rule" id="fk-rule"></p>' +
              '<div class="fk-modes"><button class="btn" type="button" id="fk-new">🔄 새 게임</button></div>' +
            '</div>' +
            '<p class="fk-hint">공 <b>아래를 뒤로 당겼다 놓으면 슛!</b> (위쪽을 누르면 그쪽으로 조준) · 오른쪽 <b>당점 패드</b>에서 찰 지점을 골라 <b>커브·드라이브·로빙</b>을 걸고, 수비벽과 골키퍼를 피해 <b>골대 구석</b>을 노리세요. 탑 코너 골은 보너스!</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var canvas = $('fk-canvas');
      var ctx = canvas.getContext('2d');
      var spinCanvas = $('fk-spin');
      var sctx = spinCanvas.getContext('2d');
      var scoreEl = $('fk-score');
      var bestEl = $('fk-best');
      var stageEl = $('fk-stage');
      var ballsEl = $('fk-balls');
      var bannerEl = $('fk-banner');
      var overlay = $('fk-overlay');
      var ovTitle = $('fk-ovtitle');
      var ovSub = $('fk-ovsub');
      var newRecEl = $('fk-newrec');
      var retryBtn = $('fk-retry');
      var powerEl = $('fk-power');
      var powValEl = $('fk-powval');
      var spinInfoEl = $('fk-spininfo');
      var windEl = $('fk-wind');
      var ruleEl = $('fk-rule');
      var shootBtn = $('fk-shoot');
      var resetSpinBtn = $('fk-reset-spin');
      var newBtn = $('fk-new');

      var ac = new AbortController();
      var destroyed = false;
      var raf = 0, lastTs = 0, acc = 0;
      var bannerTimer = 0, cheerTimer = 0;

      var storedBest = Arcade.storage.get(BEST_KEY, null);
      var S = {
        time: 0,
        phase: 'aim',          // aim | flight | result | over
        stage: 1, score: 0, balls: BALLS_PER_STAGE,
        best: (storedBest === null || storedBest === undefined) ? 0 : Number(storedBest) || 0,
        bestBefore: 0,
        over: false,
        spot: { x: GOAL_CX, y: 468 },
        aimAngle: -Math.PI / 2,
        power: 60,
        spin: { x: 0, y: 0 },
        wind: { dir: 0, lvl: 0, ax: 0 },
        wall: { n: 2, cx: GOAL_CX, y: 358, half: 20, jump: false, jumpH: 0, jumpStart: 0, jumpDur: 0.5 },
        keeper: { x: GOAL_CX, target: GOAL_CX, react: 0.3, speed: 120, read: 0.1, timer: 0, leanTarget: 0, leanAmt: 0, saveAnim: 0 },
        ball: { gx: GOAL_CX, gy: 468, h: 0, vx: 0, vy: 0, vz: 0, spinX: 0, spinY: 0, q: Q0.slice() },
        shotTime: 0, tflightEst: 0.5,
        shotFlags: { wall: false, bounces: 0 },
        resultTimer: 0, pendingAction: null,
        lastGain: null,
        trail: [], confetti: [], pops: [],
        netShake: 0, shake: 0
      };
      S.bestBefore = S.best;
      var drag = null;

      /* ── 정적 배경(경기장·잔디·라인) 1회 렌더 ── */
      var bgCanvas = null;
      function buildBackground() {
        var cv = document.createElement('canvas');
        cv.width = W; cv.height = H;
        var c = cv.getContext('2d');
        // 밤하늘
        var sky = c.createLinearGradient(0, 0, 0, GOAL_Y);
        sky.addColorStop(0, '#070d33'); sky.addColorStop(0.55, '#17286f'); sky.addColorStop(1, '#2847ab');
        c.fillStyle = sky; c.fillRect(0, 0, W, GOAL_Y);
        // 조명탑
        var fl = [[64, 10], [896, 10]];
        for (var i = 0; i < fl.length; i++) {
          var lg = c.createRadialGradient(fl[i][0], fl[i][1], 2, fl[i][0], fl[i][1], 150);
          lg.addColorStop(0, 'rgba(255,250,210,.92)'); lg.addColorStop(0.25, 'rgba(255,246,180,.34)'); lg.addColorStop(1, 'rgba(255,246,180,0)');
          c.fillStyle = lg; c.beginPath(); c.arc(fl[i][0], fl[i][1], 150, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#dbe7ff'; c.fillRect(fl[i][0] - 26, fl[i][1] - 3, 52, 10);
          c.fillStyle = '#ffe27a';
          for (var k = 0; k < 5; k++) { c.beginPath(); c.arc(fl[i][0] - 20 + k * 10, fl[i][1] + 2, 3, 0, Math.PI * 2); c.fill(); }
        }
        // 관중석
        var cols = ['#ff6b6b', '#ffd166', '#7df3ff', '#c08bff', '#7dff9a', '#ffffff', '#ff9f5a'];
        for (var j = 0; j < 320; j++) {
          var rx = rnd(j * 3 + 1), ry = rnd(j * 7 + 5), rc = rnd(j * 5 + 9);
          c.fillStyle = cols[Math.floor(rc * cols.length)];
          c.globalAlpha = 0.82;
          c.beginPath(); c.arc(rx * W, 24 + ry * (GOAL_Y - 44), 2 + rc * 1.4, 0, Math.PI * 2); c.fill();
        }
        c.globalAlpha = 1;
        c.strokeStyle = 'rgba(0,0,0,.26)'; c.lineWidth = 2;
        for (var ty = 42; ty < GOAL_Y - 14; ty += 22) { c.beginPath(); c.moveTo(0, ty); c.lineTo(W, ty); c.stroke(); }
        // 광고판
        var boards = ['#ff5c7a', '#2f6fe0', '#ffc83d', '#22b573', '#8f6bff', '#ff8a3d'];
        var labels = ['동구 아케이드', 'DONG-GU ARCADE', 'GOAL!!', '프리킥 커브슛', 'FREE KICK', '커브슛!'];
        var bw = W / 6;
        c.font = '900 10px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        for (var b = 0; b < 6; b++) {
          c.fillStyle = boards[b];
          c.fillRect(b * bw + 2, GOAL_Y - 15, bw - 4, 15);
          c.fillStyle = 'rgba(255,255,255,.94)';
          c.fillText(labels[b], b * bw + bw / 2, GOAL_Y - 7.5);
        }
        // 잔디
        var pg = c.createLinearGradient(0, GOAL_Y, 0, H);
        pg.addColorStop(0, '#2b9a60'); pg.addColorStop(0.45, '#37b673'); pg.addColorStop(1, '#248a55');
        c.fillStyle = pg; c.fillRect(0, GOAL_Y, W, H - GOAL_Y);
        // 잔디 줄무늬(원근)
        var bands = 9;
        for (var q = 0; q < bands; q++) {
          if (q % 2 === 0) continue;
          var y0 = GOAL_Y + (H - GOAL_Y) * Math.pow(q / bands, 1.22);
          var y1 = GOAL_Y + (H - GOAL_Y) * Math.pow((q + 1) / bands, 1.22);
          c.fillStyle = 'rgba(255,255,255,.06)';
          c.fillRect(0, y0, W, y1 - y0);
        }
        // 라인
        c.strokeStyle = 'rgba(240,255,245,.82)'; c.lineWidth = 3; c.lineJoin = 'round';
        c.beginPath(); c.moveTo(0, GOAL_Y); c.lineTo(W, GOAL_Y); c.stroke();
        c.beginPath(); c.moveTo(118, GOAL_Y); c.lineTo(6, H); c.moveTo(842, GOAL_Y); c.lineTo(954, H); c.stroke();
        c.beginPath(); c.moveTo(252, GOAL_Y); c.lineTo(708, GOAL_Y); c.lineTo(796, 336); c.lineTo(164, 336); c.closePath(); c.stroke();
        c.beginPath(); c.moveTo(302, GOAL_Y); c.lineTo(658, GOAL_Y); c.lineTo(694, 232); c.lineTo(266, 232); c.closePath(); c.stroke();
        c.beginPath(); c.arc(480, 336, 104, Math.PI * 0.14, Math.PI * 0.86); c.stroke();
        c.beginPath(); c.arc(480, 268, 4, 0, Math.PI * 2); c.fillStyle = 'rgba(240,255,245,.9)'; c.fill();
        return cv;
      }
      bgCanvas = buildBackground();

      /* ── 그리기: 골대 그물 + 포스트 ── */
      function drawPost(c, x) {
        var yTop = GOAL_Y - CROSS_H;
        var g = c.createLinearGradient(x - 6, 0, x + 6, 0);
        g.addColorStop(0, '#c9d5f2'); g.addColorStop(0.45, '#ffffff'); g.addColorStop(1, '#a8b6da');
        c.fillStyle = g;
        rr(c, x - 6, yTop, 12, CROSS_H + 4, 4); c.fill();
        c.strokeStyle = 'rgba(28,34,88,.55)'; c.lineWidth = 1.5; c.stroke();
      }
      function drawGoal(c) {
        var x0 = GOAL_X0, x1 = GOAL_X1, yTop = GOAL_Y - CROSS_H;
        var t = S.time, amp = S.netShake * 5;
        // 골라인 그림자
        c.fillStyle = 'rgba(0,0,0,.2)';
        c.beginPath(); c.ellipse((x0 + x1) / 2, GOAL_Y + 5, (x1 - x0) / 2 + 8, 7, 0, 0, Math.PI * 2); c.fill();
        // 골망 내부
        c.fillStyle = 'rgba(8,14,46,.28)';
        c.fillRect(x0 + 6, yTop + 5, x1 - x0 - 12, CROSS_H - 4);
        // 그물망 (득점 시 물결!)
        c.strokeStyle = 'rgba(255,255,255,.38)'; c.lineWidth = 1.2;
        var inset = 8, gx, gy, off;
        for (gx = x0 + 18; gx < x1 - 12; gx += 14) {
          off = amp ? Math.sin(t * 34 + gx * 0.06) * amp : 0;
          c.beginPath(); c.moveTo(gx, yTop + inset);
          c.quadraticCurveTo(gx + off, (yTop + GOAL_Y) / 2, gx + off * 0.4, GOAL_Y - 2); c.stroke();
        }
        for (gy = yTop + 18; gy < GOAL_Y - 6; gy += 13) {
          off = amp ? Math.sin(t * 30 + gy * 0.07) * amp * 0.8 : 0;
          c.beginPath(); c.moveTo(x0 + inset, gy);
          c.quadraticCurveTo((x0 + x1) / 2, gy + off, x1 - inset, gy); c.stroke();
        }
        // 뒤쪽 그물 프레임
        c.strokeStyle = 'rgba(220,235,255,.6)'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(x0 + 4, yTop + 5); c.lineTo(x0 + 28, yTop + 2); c.lineTo(x1 - 28, yTop + 2); c.lineTo(x1 - 4, yTop + 5); c.stroke();
        // 포스트·크로스바
        drawPost(c, x0);
        drawPost(c, x1);
        var g = c.createLinearGradient(0, yTop - 4, 0, yTop + 10);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, '#eef2ff'); g.addColorStop(1, '#aab6d8');
        c.fillStyle = g;
        rr(c, x0 - 7, yTop - 4, x1 - x0 + 14, 13, 5); c.fill();
        c.strokeStyle = 'rgba(28,34,88,.55)'; c.lineWidth = 1.5; c.stroke();
      }

      /* ── 그리기: 골키퍼 ── */
      function drawKeeper(c) {
        var k = S.keeper;
        var x = k.x, y = GOAL_Y + 9;
        c.save();
        c.fillStyle = 'rgba(0,0,0,.3)';
        c.beginPath(); c.ellipse(x, y + 2, 27, 6, 0, 0, Math.PI * 2); c.fill();
        c.translate(x, y);
        c.rotate(k.leanAmt * 0.62);
        // 다리·양말
        c.strokeStyle = '#1c2258'; c.lineWidth = 9; c.lineCap = 'round';
        c.beginPath(); c.moveTo(-8, -26); c.lineTo(-10, -2); c.moveTo(8, -26); c.lineTo(10, -2); c.stroke();
        c.strokeStyle = '#ff5c7a'; c.lineWidth = 9;
        c.beginPath(); c.moveTo(-10, -9); c.lineTo(-10, -2); c.moveTo(10, -9); c.lineTo(10, -2); c.stroke();
        // 반바지
        c.fillStyle = '#1c2258'; rr(c, -17, -40, 34, 20, 6); c.fill();
        // 유니폼
        var jg = c.createLinearGradient(0, -76, 0, -30);
        jg.addColorStop(0, '#ffe27a'); jg.addColorStop(1, '#ff9f1c');
        c.fillStyle = jg; rr(c, -18, -72, 36, 40, 10); c.fill();
        c.strokeStyle = 'rgba(28,34,88,.65)'; c.lineWidth = 2; c.stroke();
        c.fillStyle = '#1c2258'; c.font = '900 14px system-ui, -apple-system, sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('1', 0, -52);
        // 팔(위로 벌린 준비 자세) + 글러브
        c.strokeStyle = '#ffb02e'; c.lineWidth = 9; c.lineCap = 'round';
        c.beginPath(); c.moveTo(-16, -66); c.lineTo(-30, -87); c.moveTo(16, -66); c.lineTo(30, -87); c.stroke();
        c.fillStyle = '#7df3ff'; c.strokeStyle = '#1c2258'; c.lineWidth = 2;
        c.beginPath(); c.arc(-32, -91, 8.5, 0, Math.PI * 2); c.fill(); c.stroke();
        c.beginPath(); c.arc(32, -91, 8.5, 0, Math.PI * 2); c.fill(); c.stroke();
        // 머리
        c.beginPath(); c.arc(0, -83, 12, 0, Math.PI * 2); c.fillStyle = '#f4c9a0'; c.fill(); c.stroke();
        c.fillStyle = '#2b2238';
        c.beginPath(); c.arc(0, -86, 12, Math.PI, Math.PI * 2); c.fill();
        c.fillStyle = '#12203a';
        c.beginPath(); c.arc(-4.5, -82, 1.8, 0, Math.PI * 2); c.arc(4.5, -82, 1.8, 0, Math.PI * 2); c.fill();
        // 선방 이펙트
        if (k.saveAnim > 0) {
          c.strokeStyle = 'rgba(125,243,255,' + Math.min(1, k.saveAnim).toFixed(2) + ')';
          c.lineWidth = 4; c.lineCap = 'round';
          for (var i = 0; i < 6; i++) {
            var a = i * Math.PI / 3 + 0.3;
            var r0 = 34 + (1 - k.saveAnim) * 16, r1 = r0 + 12;
            c.beginPath(); c.moveTo(Math.cos(a) * r0, -56 + Math.sin(a) * r0);
            c.lineTo(Math.cos(a) * r1, -56 + Math.sin(a) * r1); c.stroke();
          }
        }
        c.restore();
      }

      /* ── 그리기: 수비벽 ── */
      function wallJumpOffset(t) {
        var w = S.wall;
        if (!w.jump) return 0;
        var u = (t - w.jumpStart) / w.jumpDur;
        if (u <= 0 || u >= 1) return 0;
        return w.jumpH * Math.sin(Math.PI * u);
      }
      function drawWall(c) {
        var w = S.wall;
        if (!w || w.n <= 0) return;
        var j = (S.phase === 'flight') ? wallJumpOffset(S.shotTime) : 0;
        for (var i = 0; i < w.n; i++) {
          var px = w.cx + (i - (w.n - 1) / 2) * 20;
          var py = w.y - j;
          c.save();
          c.fillStyle = 'rgba(0,0,0,.28)';
          c.beginPath(); c.ellipse(px, w.y + 3, 14, 4.2, 0, 0, Math.PI * 2); c.fill();
          c.translate(px, py);
          // 다리
          c.strokeStyle = '#1c2258'; c.lineWidth = 6.5; c.lineCap = 'round';
          c.beginPath(); c.moveTo(-4.5, -19); c.lineTo(-4.5, -2); c.moveTo(4.5, -19); c.lineTo(4.5, -2); c.stroke();
          // 반바지
          c.fillStyle = '#10204f'; rr(c, -10.5, -31, 21, 13, 4); c.fill();
          // 상의(빨강 수비팀)
          var jg = c.createLinearGradient(0, -55, 0, -29);
          jg.addColorStop(0, '#ff6b81'); jg.addColorStop(1, '#d7263d');
          c.fillStyle = jg; rr(c, -11, -55, 22, 27, 6); c.fill();
          c.strokeStyle = 'rgba(28,34,88,.55)'; c.lineWidth = 1.5; c.stroke();
          c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(-2, -55, 4, 26);
          // 팔(점프하면 위로!)
          c.strokeStyle = '#e8455f'; c.lineWidth = 6; c.lineCap = 'round';
          if (j > 3) {
            c.beginPath(); c.moveTo(-10, -50); c.lineTo(-14, -62); c.moveTo(10, -50); c.lineTo(14, -62); c.stroke();
          } else {
            c.beginPath(); c.moveTo(-10, -49); c.lineTo(-2, -40); c.moveTo(10, -49); c.lineTo(2, -40); c.stroke();
          }
          // 머리
          c.fillStyle = '#f4c9a0'; c.strokeStyle = '#1c2258'; c.lineWidth = 1.5;
          c.beginPath(); c.arc(0, -59.5, 7.2, 0, Math.PI * 2); c.fill(); c.stroke();
          c.fillStyle = '#2b2238';
          c.beginPath(); c.arc(0, -61.5, 7.2, Math.PI, Math.PI * 2); c.fill();
          c.restore();
        }
      }

      /* ── 그리기: 공 궤적 잔상 ── */
      function drawTrail(c) {
        for (var i = 0; i < S.trail.length; i++) {
          var p = S.trail[i];
          if (p.life <= 0) continue;
          c.globalAlpha = p.life * 0.4;
          c.fillStyle = '#fff6c2';
          c.beginPath(); c.arc(p.x, p.y, 2.2 + p.life * 2.4, 0, Math.PI * 2); c.fill();
        }
        c.globalAlpha = 1;
      }

      /* ── 그리기: 공 ── */
      function drawBallOnPitch(c) {
        var b = S.ball;
        var depth = clamp((b.gy - GOAL_Y) / Math.max(1, S.spot.y - GOAL_Y), 0, 1.25);
        var sc = 0.78 + 0.3 * depth;
        var R = BALL_R * sc;
        if (b.gy > GOAL_Y - 2) {
          var sh = 1 - Math.min(0.62, b.h / 300);
          c.save();
          c.globalAlpha = 0.34 * (1 - Math.min(0.75, b.h / 320));
          c.fillStyle = '#04180c';
          c.beginPath(); c.ellipse(b.gx + 2, b.gy + 3, R * 1.02 * sh, R * 0.5 * sh, 0, 0, Math.PI * 2); c.fill();
          c.restore();
        }
        drawSoccerBall(c, b.gx, b.gy - b.h, R, b.q);
      }

      /* ── 그리기: 조준선 · 파워 게이지 · 커브 미리보기 ── */
      function shootSpeed(pw) { return 420 + pw * 3.8; }
      function simulatePreview(bx, by, ang, pw, sx, sy, dur) {
        var spd = shootSpeed(pw);
        var st = {
          gx: bx, gy: by, h: 0, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
          vz: 740 + pw * 0.5 + (-sy) * 90
        };
        var tflight = Math.max(0.2, (by - GOAL_Y) / Math.max(60, -st.vy));
        var pts = [{ x: st.gx, y: st.gy, h: 0 }];
        var dt = dur / 20, t = 0;
        for (var i = 0; i < 20; i++) {
          var p = Math.min(1.3, t / tflight);
          var az = -G_GRAV;
          if (sy > 0) az -= sy * 300 * Math.pow(p, 1.5);
          st.vz += az * dt; st.h += st.vz * dt;
          if (st.h < 0) st.h = 0;
          var cf = Math.max(0.45, Math.min(1.15, -st.vy / 600));
          st.vx += (sx * CURVE_K * cf + S.wind.ax) * dt;
          st.gx += st.vx * dt; st.gy += st.vy * dt;
          t += dt;
          pts.push({ x: st.gx, y: st.gy, h: st.h });
        }
        return pts;
      }
      function drawAim(c) {
        if (S.phase !== 'aim' || S.over) return;
        var bx = S.spot.x, by = S.spot.y;
        var dx = Math.cos(S.aimAngle), dy = Math.sin(S.aimAngle);
        c.save();
        // 조준 점선 (골라인까지)
        var tEnd = 480;
        if (dy < -0.001) tEnd = Math.min(tEnd, (GOAL_Y - by) / dy - 4);
        var ex = bx + dx * tEnd, ey = by + dy * tEnd;
        c.setLineDash([9, 8]);
        c.lineWidth = 2.6; c.strokeStyle = 'rgba(255,255,255,.85)';
        c.beginPath(); c.moveTo(bx + dx * 22, by + dy * 22); c.lineTo(ex, ey); c.stroke();
        c.setLineDash([]);
        // 화살촉
        var hx = bx + dx * (tEnd + 6), hy = by + dy * (tEnd + 6);
        c.fillStyle = 'rgba(255,255,255,.9)';
        c.beginPath();
        c.moveTo(hx, hy);
        c.lineTo(hx - dx * 14 + dy * 7, hy - dy * 14 - dx * 7);
        c.lineTo(hx - dx * 14 - dy * 7, hy - dy * 14 + dx * 7);
        c.closePath(); c.fill();
        // 직선 조준점 (골라인 교차)
        if (dy < -0.001) {
          var tt = (GOAL_Y - by) / dy;
          var tx = bx + dx * tt;
          var inGoal = tx >= GOAL_X0 && tx <= GOAL_X1;
          c.beginPath(); c.arc(tx, GOAL_Y, 9, 0, Math.PI * 2);
          c.strokeStyle = inGoal ? '#7df3ff' : '#ffb15a'; c.lineWidth = 2.5; c.stroke();
          c.beginPath();
          c.moveTo(tx - 13, GOAL_Y); c.lineTo(tx + 13, GOAL_Y);
          c.moveTo(tx, GOAL_Y - 13); c.lineTo(tx, GOAL_Y + 13);
          c.strokeStyle = inGoal ? 'rgba(125,243,255,.85)' : 'rgba(255,177,90,.85)';
          c.lineWidth = 1.6; c.stroke();
        }
        // 커브·높이 짧은 미리보기(0.24초) — 당점에 따라 어느 쪽으로 휘는지 보여 준다
        var prev = simulatePreview(bx, by, S.aimAngle, S.power, S.spin.x, S.spin.y, 0.24);
        c.setLineDash([4, 6]);
        c.strokeStyle = 'rgba(255,226,122,.8)'; c.lineWidth = 2.3;
        c.beginPath(); c.moveTo(prev[0].x, prev[0].y - prev[0].h);
        for (var i = 1; i < prev.length; i++) c.lineTo(prev[i].x, prev[i].y - prev[i].h);
        c.stroke();
        c.setLineDash([]);
        // 당점 요약 칩 (공 아래)
        var chip = spinChipText();
        c.font = '900 13px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
        var cw = c.measureText(chip).width + 22;
        c.fillStyle = 'rgba(8,14,44,.78)';
        rr(c, bx - cw / 2, by + 26, cw, 24, 12); c.fill();
        c.strokeStyle = 'rgba(255,226,122,.75)'; c.lineWidth = 1.5; c.stroke();
        c.fillStyle = '#ffe27a'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(chip, bx, by + 38);
        // 파워 게이지
        var gw = 260, gh = 16, gx0 = (W - gw) / 2, gy0 = H - 52;
        c.fillStyle = 'rgba(10,16,40,.8)';
        rr(c, gx0 - 12, gy0 - 8, gw + 24, gh + 36, 12); c.fill();
        c.strokeStyle = 'rgba(255,226,122,.9)'; c.lineWidth = 2; c.stroke();
        c.fillStyle = 'rgba(255,255,255,.18)';
        rr(c, gx0, gy0, gw, gh, 8); c.fill();
        var pg = c.createLinearGradient(gx0, 0, gx0 + gw, 0);
        pg.addColorStop(0, '#4be08a'); pg.addColorStop(0.55, '#ffe27a'); pg.addColorStop(1, '#ff4d6d');
        c.fillStyle = pg;
        rr(c, gx0, gy0, Math.max(8, gw * S.power / 100), gh, 8); c.fill();
        c.fillStyle = '#ffffff';
        c.font = '900 13px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText((drag && drag.pulling ? '놓으면 슛!  파워 ' : '파워 ') + S.power + '%', W / 2, gy0 + gh + 11);
        // 뒤로 당기는 중이면 슬링샷 선
        if (drag && drag.id !== undefined) {
          c.beginPath(); c.moveTo(bx, by); c.lineTo(drag.x, drag.y);
          c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2; c.setLineDash([5, 5]); c.stroke(); c.setLineDash([]);
          c.beginPath(); c.arc(drag.x, drag.y, 9, 0, Math.PI * 2);
          c.fillStyle = 'rgba(255,255,255,.22)'; c.fill();
          c.strokeStyle = '#ffe27a'; c.lineWidth = 2.4; c.stroke();
        }
        c.restore();
      }

      /* ── 그리기: 바람 칩 (캔버스 우측 상단) ── */
      function drawWindChip(c) {
        var w = 152, h = 30, x = W - w - 14, y = 12;
        c.save();
        c.fillStyle = 'rgba(8,14,44,.75)';
        rr(c, x, y, w, h, 15); c.fill();
        c.strokeStyle = 'rgba(125,243,255,.5)'; c.lineWidth = 1.5; c.stroke();
        c.font = '900 13px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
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
          // 세기 막대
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

      /* ── 그리기: 파티클(꽃가루) · 점수 팝업 ── */
      function spawnConfetti(x, y) {
        var cols = ['#ffe27a', '#7df3ff', '#ff6b81', '#7dff9a', '#c08bff', '#ffffff', '#ff9f5a'];
        for (var i = 0; i < 54; i++) {
          var a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
          var sp = 140 + Math.random() * 300;
          S.confetti.push({
            x: x + (Math.random() - 0.5) * 60, y: y + (Math.random() - 0.5) * 30,
            vx: Math.cos(a) * sp * 0.9, vy: Math.sin(a) * sp - 40,
            rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 12,
            size: 5 + Math.random() * 6, color: cols[Math.floor(Math.random() * cols.length)],
            life: 1.1 + Math.random() * 0.5
          });
        }
      }
      function addPop(x, y, text, color) {
        S.pops.push({ x: x, y: y, text: text, color: color || '#ffe27a', life: 1.15, max: 1.15 });
      }
      function drawFx(c) {
        var i, p;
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
          c.font = '900 21px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
          c.textAlign = 'center'; c.textBaseline = 'middle';
          c.lineWidth = 5; c.strokeStyle = 'rgba(8,12,40,.85)';
          c.strokeText(p.text, p.x, p.y);
          c.fillStyle = p.color;
          c.fillText(p.text, p.x, p.y);
          c.restore();
        }
      }

      function draw() {
        var c = ctx;
        c.save();
        c.clearRect(0, 0, W, H);
        if (S.shake > 0.15) c.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
        if (bgCanvas) c.drawImage(bgCanvas, 0, 0);
        drawGoal(c);
        drawKeeper(c);
        drawWall(c);
        drawAim(c);
        drawTrail(c);
        drawBallOnPitch(c);
        drawFx(c);
        drawWindChip(c);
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
        c.font = '900 9px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = '#9fe8ff'; c.fillText('드라이브', 75, 11);
        c.fillStyle = '#ffd7a8'; c.fillText('로빙', 75, 139);
        c.fillStyle = '#c8d4ff'; c.textAlign = 'left'; c.fillText('좌', 9, 75);
        c.textAlign = 'right'; c.fillText('우', 141, 75);
        // 당점 마커
        var mx = 75 + S.spin.x * 36, my = 75 - S.spin.y * 36;
        c.beginPath(); c.moveTo(75, 75); c.lineTo(mx, my);
        c.strokeStyle = 'rgba(255,77,109,.6)'; c.lineWidth = 1.5; c.stroke();
        c.beginPath(); c.arc(mx, my, 7.5, 0, Math.PI * 2); c.fillStyle = '#ff3d63'; c.fill();
        c.lineWidth = 2.5; c.strokeStyle = '#ffffff'; c.stroke();
      }

      function spinChipText() {
        var parts = [];
        if (S.spin.x > 0.15) parts.push('↻ 우커브');
        else if (S.spin.x < -0.15) parts.push('↺ 좌커브');
        if (S.spin.y > 0.15) parts.push('드라이브');
        else if (S.spin.y < -0.15) parts.push('로빙');
        if (!parts.length) return '직선슛';
        return parts.join(' · ');
      }
      function updateSpinUi() {
        var parts = [], tips = [];
        if (S.spin.x > 0.15) { parts.push('오른쪽 커브'); tips.push('공이 오른쪽으로 휩니다'); }
        else if (S.spin.x < -0.15) { parts.push('왼쪽 커브'); tips.push('공이 왼쪽으로 휩니다'); }
        if (S.spin.y > 0.15) { parts.push('드라이브'); tips.push('낮게 빠르게 뚝 떨어집니다'); }
        else if (S.spin.y < -0.15) { parts.push('로빙'); tips.push('높게 떠서 내려옵니다'); }
        if (!parts.length) { spinInfoEl.textContent = '중앙 · 직선슛'; return; }
        spinInfoEl.textContent = parts.join(' + ') + ' — ' + tips.join(', ');
      }
      function updateWindUi() {
        if (S.wind.lvl <= 0) { windEl.textContent = '💨 바람: 없음'; return; }
        windEl.textContent = '💨 바람: ' + (S.wind.dir > 0 ? '오른쪽 →' : '← 왼쪽') + ' ' + S.wind.lvl + '칸 (공이 ' + (S.wind.dir > 0 ? '오른쪽' : '왼쪽') + '으로 밀림)';
      }
      function updateRuleUi() {
        var distM = Math.round((S.spot.y - GOAL_Y) / 12.7);
        var spotName = S.spot.x < GOAL_CX - 40 ? '왼쪽 각도' : (S.spot.x > GOAL_CX + 40 ? '오른쪽 각도' : '중앙');
        var wallTxt = '수비벽 ' + S.wall.n + '명' + (S.wall.jump ? '(점프)' : '');
        var kTxt = S.keeper.react <= 0.16 ? '매우 빠름' : (S.keeper.react <= 0.22 ? '빠름' : (S.keeper.react <= 0.28 ? '보통' : '느림'));
        ruleEl.innerHTML = '스테이지 <b>' + S.stage + '</b> · ' + spotName + ' 약 ' + distM + 'm · ' + wallTxt +
          ' · 골키퍼 <b>' + kTxt + '</b>' + (S.wind.lvl > 0 ? ' · 바람 ' + S.wind.lvl + '칸' : ' · 바람 없음');
      }
      function updateHud() {
        scoreEl.textContent = Arcade.fmtNumber(S.score);
        bestEl.textContent = Arcade.fmtNumber(Math.max(S.best, S.score));
        stageEl.textContent = String(S.stage);
        ballsEl.textContent = String(Math.max(0, S.balls));
        boolClass(ballsEl, 'low', S.balls <= 1 && !S.over);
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
        b.gx = S.spot.x; b.gy = S.spot.y; b.h = 0; b.vx = 0; b.vy = 0; b.vz = 0;
        b.spinX = 0; b.spinY = 0; b.q = Q0.slice();
        S.trail = [];
      }
      function setupStage(stage, freshBalls) {
        var c = stageConfig(stage);
        S.stage = stage;
        S.spot = { x: c.bx, y: c.gy0 };
        S.wind = { dir: c.windDir, lvl: c.windLvl, ax: c.windAx };
        S.wall = {
          n: c.n, cx: c.wallCx, y: c.wallY, half: c.half,
          jump: c.jump, jumpH: c.jumpH, jumpStart: 0, jumpDur: 0.5
        };
        S.keeper = {
          x: GOAL_CX, target: GOAL_CX, react: c.react, speed: c.kSpeed, read: c.kRead,
          timer: 0, leanTarget: 0, leanAmt: 0, saveAnim: 0
        };
        if (freshBalls) S.balls = BALLS_PER_STAGE;
        S.shotTime = 0; S.shotFlags = { wall: false, bounces: 0 };
        S.resultTimer = 0; S.pendingAction = null;
        S.lastGain = null; S.lastOutcome = null;
        S.netShake = 0; S.shake = 0; S.confetti = []; S.pops = [];
        resetBall();
        // 기본 조준: 골대 중앙(약간 위)을 향해
        S.aimAngle = clampAngle(Math.atan2((GOAL_Y + CROSS_H * 0.4) - S.spot.y, GOAL_CX - S.spot.x));
        S.phase = 'aim';
        updateHud(); updateRuleUi(); updateWindUi();
      }
      function clampAngle(a) {
        while (a > Math.PI) a -= Math.PI * 2;
        while (a < -Math.PI) a += Math.PI * 2;
        return clamp(a, -Math.PI + 0.26, -0.26);
      }
      function setPower(v) {
        S.power = clamp(Math.round(v / 5) * 5, 20, 100);
        powerEl.value = String(S.power);
        powValEl.textContent = S.power + '%';
      }

      /* ── 물리·판정 ─────────────────────────────────────────────── */
      function spinBallVisual(b, dt) {
        var sp2 = b.vx * b.vx + b.vy * b.vy;
        var wx = 0, wz = 0;
        if (sp2 > 1) {
          var sp = Math.sqrt(sp2);
          var roll = sp * 0.02;
          wx += (-b.vy / sp) * roll;    // 위로 날아가면 + (화면 앞면이 아래로 → 앞으로 굴러감)
          wz += (-b.vx / sp) * roll;
        }
        wz += -b.spinX * 9;             // 우회전(+ spinX) = 화면에서 시계 방향
        wx += b.spinY * 7;              // 드라이브(+) 앞으로 더 굴러감 · 로빙(-) 역회전
        if (wx || wz) rotateBall(b.q, wx, 0, wz, dt);
      }
      function predictCrossX(b) {
        if (b.vy >= -40) return b.gx;
        var tLeft = (b.gy - GOAL_Y) / (-b.vy);
        var cf = Math.max(0.45, Math.min(1.15, -b.vy / 600));
        var a = b.spinX * CURVE_K * cf * S.keeper.read + S.wind.ax * 0.85;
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
      function shoot() {
        if (S.phase !== 'aim' || S.over) return;
        var b = S.ball;
        var spd = shootSpeed(S.power);
        b.gx = S.spot.x; b.gy = S.spot.y; b.h = 0;
        b.vx = Math.cos(S.aimAngle) * spd;
        b.vy = Math.sin(S.aimAngle) * spd;
        b.vz = 740 + S.power * 0.5 + (-S.spin.y) * 90;
        b.spinX = S.spin.x; b.spinY = S.spin.y;
        S.tflightEst = Math.max(0.2, (b.gy - GOAL_Y) / Math.max(60, -b.vy));
        var tw = (S.spot.y - S.wall.y) / Math.max(60, -b.vy);
        S.wall.jumpStart = Math.max(0, tw - S.wall.jumpDur * 0.5);
        S.phase = 'flight';
        S.shotTime = 0; acc = 0;
        S.trail = [];
        S.lastOutcome = null; S.lastGain = null;
        S.shotFlags = { wall: false, bounces: 0 };
        S.keeper.timer = 0; S.keeper.target = GOAL_CX; S.keeper.leanTarget = 0; S.keeper.saveAnim = 0;
        S.balls -= 1;
        drag = null;
        hideBanner();
        updateHud();
        SND.play('shot');
      }

      function stepFlight(dt) {
        var b = S.ball;
        var prevGx = b.gx, prevGy = b.gy, prevH = b.h;
        var p = Math.min(1.3, S.shotTime / S.tflightEst);
        var az = -G_GRAV;
        if (b.spinY > 0) az -= b.spinY * 300 * Math.pow(p, 1.5);    // 드라이브: 갈수록 강하게 내리꽂힌다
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
        b.vx += (b.spinX * CURVE_K * cf + S.wind.ax) * dt;          // 커브 + 바람
        b.gx += b.vx * dt;
        b.gy += b.vy * dt;
        spinBallVisual(b, dt);
        S.trail.push({ x: b.gx, y: b.gy - b.h, life: 1 });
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
        var base = 100 + (S.stage - 1) * 20;
        var bonus = top ? 100 : 0;
        var clearBonus = Math.max(0, S.balls) * 30;
        var total = base + bonus + clearBonus;
        S.score += total;
        if (S.score > S.best) { S.best = S.score; Arcade.storage.set(BEST_KEY, S.best); }
        S.lastGain = { base: base, bonus: bonus, clearBonus: clearBonus, top: top, total: total };
        S.netShake = 1; S.shake = 9;
        S.phase = 'result'; S.resultTimer = top ? 1.65 : 1.4;
        S.pendingAction = 'nextStage';
        var b = S.ball;
        b.vx = gx < GOAL_CX ? -40 : 40; b.vy = 10; b.vz = Math.min(b.vz, -30);
        spawnConfetti(gx, Math.max(40, GOAL_Y - gh));
        addPop(clamp(gx, 70, W - 70), Math.max(54, GOAL_Y - gh - 26), '+' + (base + bonus), top ? '#ffd24d' : '#a9ffdc');
        if (clearBonus > 0) addPop(W / 2, GOAL_Y + 70, '남은 볼 보너스 +' + clearBonus, '#9fe8ff');
        showBanner((top ? '탑 코너 골! +' : 'GOAL! +') + (base + bonus), 'clear', 1250);
        SND.play('score');
        clearTimeout(cheerTimer);
        cheerTimer = setTimeout(function () { if (!destroyed) SND.play('fanfare'); }, 130);
        updateHud();
      }

      function onMiss(kind, gx, gh, extra) {
        var b = S.ball;
        var msg = { wall: '수비벽에 막혔다!', saved: '골키퍼 선방!', post: '골대를 맞혔다!', bar: '크로스바를 맞혔다!', over: '크로스바 위로!', wide: '골대 옆으로!' }[kind] || '노골';
        S.phase = 'result';
        S.resultTimer = kind === 'wall' ? 1.05 : 1.25;
        S.pendingAction = 'nextShot';
        S.lastOutcome = kind;
        if (kind === 'wall') {
          b.gx = gx; b.gy = S.wall.y + 4; b.h = Math.max(0, gh);
          b.vy = Math.abs(b.vy) * 0.28 + 40;
          b.vx = -b.vx * 0.35 + (gx < S.wall.cx ? -70 : 70);
          b.vz = Math.max(b.vz, 90);
          S.shake = 6; SND.play('hit'); SND.play('cushion');
          addPop(clamp(gx, 70, W - 70), S.wall.y - gh - 22, '수비벽!', '#ffd7de');
        } else if (kind === 'saved') {
          b.gx = gx; b.gy = GOAL_Y + 2; b.h = Math.max(0, gh);
          b.vy = Math.abs(b.vy) * 0.42 + 60;
          b.vx = (gx < S.keeper.x ? -1 : 1) * (120 + Math.random() * 60);
          b.vz = 150 + Math.random() * 60;
          S.keeper.saveAnim = 1; S.shake = 5;
          SND.play('cushion'); SND.play('hit');
          addPop(clamp(gx, 70, W - 70), Math.max(50, GOAL_Y - gh - 24), '선방!', '#9fe8ff');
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
          addPop(clamp(gx, 70, W - 70), Math.max(50, GOAL_Y - gh - 22), kind === 'post' ? '골대!' : '크로스바!', '#ffd7de');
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
          if (act === 'nextStage') nextStage(); else nextShot();
        }
      }
      function nextShot() {
        if (S.balls <= 0) { endGame(); return; }
        resetBall();
        S.phase = 'aim';
        S.keeper.x = GOAL_CX; S.keeper.target = GOAL_CX; S.keeper.leanTarget = 0; S.keeper.leanAmt = 0; S.keeper.saveAnim = 0;
        S.netShake = 0;
        updateHud();
        draw();
      }
      function nextStage() {
        var g = S.lastGain || {};
        setupStage(S.stage + 1, true);
        showBanner('스테이지 ' + S.stage + ' 도전!' + (g.clearBonus > 0 ? ' (남은 볼 보너스 +' + g.clearBonus + ')' : ''), 'clear', 1150);
        SND.play('clear');
      }
      function endGame() {
        S.over = true; S.phase = 'over';
        SND.play('gameover');
        ovTitle.textContent = '게임 종료!';
        ovSub.textContent = '도달 스테이지 ' + S.stage + ' · 최종 점수 ' + Arcade.fmtNumber(S.score) + '점';
        var isNew = S.score > S.bestBefore && S.score > 0;
        newRecEl.hidden = !isNew;
        newRecEl.textContent = '🏆 새 최고 점수 ' + Arcade.fmtNumber(S.score) + '점!';
        overlay.classList.add('show');
        updateHud();
      }
      function newGame() {
        S.score = 0; S.over = false; S.bestBefore = S.best;
        S.confetti = []; S.pops = []; S.trail = [];
        S.resultTimer = 0; S.pendingAction = null; S.lastGain = null;
        overlay.classList.remove('show');
        hideBanner();
        setupStage(1, true);
        updateHud(); draw();
      }

      /* ── 입력 ──────────────────────────────────────────────────── */
      function canvasPoint(e) {
        var rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return null;
        return { x: (e.clientX - rect.left) * (W / rect.width), y: (e.clientY - rect.top) * (H / rect.height) };
      }
      canvas.addEventListener('pointerdown', function (e) {
        if (S.phase !== 'aim' || S.over) return;
        e.preventDefault();
        var p = canvasPoint(e); if (!p) return;
        drag = { id: e.pointerId, x: p.x, y: p.y, pulling: false, pull: 0 };
        // 공 위쪽(골대 쪽)을 누르면 그쪽을 겨냥
        if (p.y < S.spot.y - 16) {
          var ddx = p.x - S.spot.x, ddy = p.y - S.spot.y;
          if (ddx * ddx + ddy * ddy > 500) S.aimAngle = clampAngle(Math.atan2(ddy, ddx));
        }
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
        draw();
      }, { signal: ac.signal });
      canvas.addEventListener('pointermove', function (e) {
        if (S.phase !== 'aim' || S.over) return;
        var p = canvasPoint(e); if (!p) return;
        var sx = S.spot.x, sy = S.spot.y;
        if (drag && drag.id === e.pointerId) {
          e.preventDefault();
          drag.x = p.x; drag.y = p.y;
          var vx = sx - p.x, vy = sy - p.y;
          if (p.y > sy + 6) {
            // 공 아래로 당김 → 슬링샷: 방향 = 당긴 점 → 공, 파워 = 당긴 거리
            var dist = Math.sqrt(vx * vx + vy * vy);
            S.aimAngle = clampAngle(Math.atan2(vy, vx));
            if (dist > 26) {
              drag.pulling = true; drag.pull = dist;
              setPower(Math.round((18 + Math.min(1, (dist - 26) / (MAX_PULL - 26)) * 82) / 5) * 5);
            } else { drag.pulling = false; drag.pull = dist; }
          } else {
            // 위쪽으로 이동 → 그쪽을 겨냥
            var ddx = p.x - sx, ddy = p.y - sy;
            if (ddx * ddx + ddy * ddy > 900) S.aimAngle = clampAngle(Math.atan2(ddy, ddx));
            drag.pulling = false; drag.pull = 0;
          }
          draw();
        } else if (e.pointerType === 'mouse' && e.buttons === 0) {
          var mdx = p.x - sx, mdy = p.y - sy;
          if (mdy < -30 && mdx * mdx + mdy * mdy > 600) { S.aimAngle = clampAngle(Math.atan2(mdy, mdx)); draw(); }
        }
      }, { signal: ac.signal });
      canvas.addEventListener('pointerup', function (e) {
        if (!drag || drag.id !== e.pointerId) return;
        var d = drag; drag = null;
        if (S.phase === 'aim' && !S.over && d.pulling && d.pull > 34) shoot();
        else draw();
      }, { signal: ac.signal });
      canvas.addEventListener('pointercancel', function (e) {
        if (drag && drag.id === e.pointerId) { drag = null; draw(); }
      }, { signal: ac.signal });
      canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); }, { signal: ac.signal });

      /* 당점 패드 */
      var spinDragId = null;
      function spinFromEvent(e) {
        var rect = spinCanvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        var x = (e.clientX - rect.left) * (150 / rect.width);
        var y = (e.clientY - rect.top) * (150 / rect.height);
        var sx = (x - 75) / 36, sy = -(y - 75) / 36;
        var m = Math.sqrt(sx * sx + sy * sy);
        if (m > 1) { sx /= m; sy /= m; }
        S.spin.x = clamp(sx, -1, 1); S.spin.y = clamp(sy, -1, 1);
        updateSpinUi(); drawSpinPad(); draw();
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
        S.power = Number(powerEl.value) || 60;
        powValEl.textContent = S.power + '%';
        draw();
      }, { signal: ac.signal });

      shootBtn.addEventListener('click', function () { shoot(); shootBtn.blur(); }, { signal: ac.signal });
      resetSpinBtn.addEventListener('click', function () {
        S.spin.x = 0; S.spin.y = 0;
        updateSpinUi(); drawSpinPad(); draw();
        SND.play('select'); resetSpinBtn.blur();
      }, { signal: ac.signal });
      newBtn.addEventListener('click', function () { newGame(); newBtn.blur(); }, { signal: ac.signal });
      retryBtn.addEventListener('click', function () { newGame(); retryBtn.blur(); }, { signal: ac.signal });

      window.addEventListener('keydown', function (e) {
        if (!document.body.contains(canvas)) return;
        if (S.phase === 'aim' && !S.over) {
          if (e.key === 'ArrowLeft') { S.aimAngle = clampAngle(S.aimAngle - 0.028); e.preventDefault(); draw(); }
          else if (e.key === 'ArrowRight') { S.aimAngle = clampAngle(S.aimAngle + 0.028); e.preventDefault(); draw(); }
          else if (e.key === 'ArrowUp') { setPower(S.power + 5); e.preventDefault(); draw(); }
          else if (e.key === 'ArrowDown') { setPower(S.power - 5); e.preventDefault(); draw(); }
          else if (e.key === ' ' || e.key === 'Enter') { shoot(); e.preventDefault(); }
        }
      }, { signal: ac.signal });

      /* ── 프레임 루프 ── */
      function updatePresentation(dt) {
        S.time += dt;
        var i;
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
        for (i = S.pops.length - 1; i >= 0; i--) {
          var q = S.pops[i];
          q.y -= 26 * dt; q.life -= dt;
          if (q.life <= 0) S.pops.splice(i, 1);
        }
        if (S.keeper.saveAnim > 0) S.keeper.saveAnim = Math.max(0, S.keeper.saveAnim - dt * 1.5);
        S.keeper.leanAmt += (S.keeper.leanTarget - S.keeper.leanAmt) * Math.min(1, dt * 10);
        // 조준 중: 당점 방향으로 공이 천천히 돌며 스핀을 미리 보여 준다
        if (S.phase === 'aim' && !S.over) {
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
        if (S.phase === 'flight') {
          acc += dt;
          var steps = 0;
          while (acc >= DT && steps < 24 && S.phase === 'flight') {
            advanceFlightStep();
            acc -= DT; steps++;
          }
          if (steps >= 24) acc = 0;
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
        updatePresentation(dt);
        draw();
        raf = window.requestAnimationFrame(frame);
      }

      /* ── 시작 ── */
      setupStage(1, true);
      updateSpinUi(); drawSpinPad(); setPower(60);
      draw();
      raf = window.requestAnimationFrame(frame);

      return {
        destroy: function () {
          destroyed = true;
          clearTimeout(bannerTimer);
          clearTimeout(cheerTimer);
          if (raf) window.cancelAnimationFrame(raf);
          try { ac.abort(); } catch (e) {}
        }
      };
    }
  });
})();
