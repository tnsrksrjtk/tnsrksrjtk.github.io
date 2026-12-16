/* 동구 아케이드 — 게임 6: 레트로 자동차 경주 (3D풍 원근 도로 레이싱 · 스테이지) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;

  var W = 480, H = 600;
  var BEST_KEY = 'best_racing';
  var TAU = Math.PI * 2;
  var MONO = 'ui-monospace, Menlo, Consolas, monospace';

  var SEG_LEN = 200;
  var RUMBLE_LEN = 3;
  var ROAD_W = 2000;
  var LANES = 4;
  var CAM_HEIGHT = 1000;
  var CAM_DEPTH = 1 / Math.tan((100 / 2) * Math.PI / 180);
  var DRAW_DIST = 140;
  var PLAYER_Z = CAM_HEIGHT * CAM_DEPTH;
  var CAR_W = 640;
  var UPM = 1 / 80; // world units → meter
  var STAGE_TIME = 30;
  var LANE_OFFSETS = [-0.75, -0.25, 0.25, 0.75];

  function rand(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeIn(a, b, p) { return a + (b - a) * Math.pow(p, 2); }
  function easeOut(a, b, p) { return a + (b - a) * (1 - Math.pow(1 - p, 2)); }
  function easeInOut(a, b, p) { return a + (b - a) * (-Math.cos(p * Math.PI) / 2 + 0.5); }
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
  function poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
    ctx.closePath();
    ctx.fill();
  }

  var THEMES = [
    {
      name: 'day', night: false,
      sky: ['#2f9bff', '#7fd0ff', '#dff3ff'],
      horizonGlow: 'rgba(255,255,240,.5)',
      sun: { x: 0.78, y: 0.34, r: 30, c1: '#fffbe0', c2: '#ffd84d' },
      cloud: 'rgba(255,255,255,.88)',
      mount: ['#4c7cb4', '#356095'],
      fogRgb: '207,235,255',
      light: { road: '#7c818c', grass: '#3aa662', rumble: '#ffffff', lane: '#ffffff' },
      dark: { road: '#747984', grass: '#329457', rumble: '#ff4d5a', lane: '#ffffff' }
    },
    {
      name: 'sunset', night: false,
      sky: ['#2a1650', '#b23f7a', '#ffb56b'],
      horizonGlow: 'rgba(255,200,120,.65)',
      sun: { x: 0.5, y: 0.45, r: 44, c1: '#fff3c4', c2: '#ff6a3d' },
      cloud: 'rgba(255,190,170,.5)',
      mount: ['#5c2a70', '#3d1c50'],
      fogRgb: '255,165,115',
      light: { road: '#6c5a74', grass: '#8c4a70', rumble: '#ffe08a', lane: '#ffe9c7' },
      dark: { road: '#5f4f67', grass: '#7a3e60', rumble: '#ff6a3d', lane: '#ffe9c7' }
    },
    {
      name: 'night', night: true,
      sky: ['#040716', '#0d1438', '#2a1f5e'],
      horizonGlow: 'rgba(125,243,255,.35)',
      sun: { x: 0.2, y: 0.28, r: 20, c1: '#ffffff', c2: '#9fb4ff' },
      cloud: 'rgba(120,140,255,.12)',
      mount: ['#1b2452', '#101737'],
      fogRgb: '20,18,56',
      light: { road: '#262d54', grass: '#101737', rumble: '#22e3ff', lane: '#7df3ff' },
      dark: { road: '#1f264a', grass: '#0d1430', rumble: '#ff3fd8', lane: '#7df3ff' }
    }
  ];

  var CAR_COLORS = [
    ['#ffd6d6', '#ff4d5d', '#8a1626'],
    ['#d6ecff', '#3f8cff', '#143c8a'],
    ['#fff3c4', '#ffc83d', '#8a5a00'],
    ['#d8ffe6', '#34f5a5', '#0d6b4a'],
    ['#f0daff', '#a65cf0', '#4a1e8a'],
    ['#ffffff', '#c8d2ee', '#5a6790']
  ];

  Arcade.register({
    id: 'racing',
    title: '레트로 자동차 경주',
    emoji: '🏎️',
    theme: 'racing',
    tags: ['레이싱', '속도'],
    desc: '옛날 오락실 아웃런 감성의 3D풍 도로 레이싱! 차량과 장애물을 피해 제한 시간 안에 완주하세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    guide:
      '<h2>게임 방법</h2>' +
      '<ul>' +
        '<li>4차선 원근 도로를 자동으로 달립니다. <strong>좌우</strong>로 차선을 바꿔 상대 차량과 <strong>장애물(라바콘)</strong>을 피하세요.</li>' +
        '<li><strong>⏱ 제한 시간</strong> 안에 정해진 거리를 달려 결승선을 통과하면 <strong>STAGE CLEAR</strong>! 1/3, 2/3 지점의 <strong>체크포인트</strong>와 도로 위 <strong>⛽ 연료통</strong>을 먹으면 시간이 늘어납니다.</li>' +
        '<li><strong>⚡ 부스트(🚀)</strong> 아이템으로 부스트 게이지를 채우고, 부스트 버튼/키로 잠깐 빠르게 달릴 수 있습니다.</li>' +
        '<li>차량·장애물에 부딪히면 하트가 하나 줄고 속도가 크게 떨어지며 시간이 2초 줄어듭니다. 하트가 0이 되거나 시간이 다 되면 게임 오버.</li>' +
        '<li>스테이지가 오를수록 도로가 길어지고 차량·장애물이 많아지며, 배경이 <strong>낮 → 석양 → 밤 네온</strong>으로 바뀝니다.</li>' +
        '<li>PC: <span class="kbd">←→</span>/<span class="kbd">AD</span> 조향 · <span class="kbd">↑</span>/<span class="kbd">W</span> 가속 · <span class="kbd">↓</span>/<span class="kbd">S</span> 브레이크 · <span class="kbd">Space</span> 부스트. 모바일: ◀ ▶ 버튼 · 부스트 · 브레이크 또는 화면 드래그.</li>' +
      '</ul>' +
      '<p>점수는 거리·아이템·체크포인트·스테이지 보너스로 쌓이며 최고 기록은 내 브라우저에만 저장됩니다.</p>',

    mount: function (root) {
      root.innerHTML =
        '<div class="game-shell rc-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🏎️ 레트로 자동차 경주</h1>' +
              '<p class="sub">아웃런 감성 3D풍 도로 레이싱!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">점수</span><span class="val" id="rc-score">0</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="rc-best">0</span></div>' +
              '<div class="pill"><span class="lbl">스테이지</span><span class="val" id="rc-stage">1</span></div>' +
              '<div class="pill"><span class="lbl">거리</span><span class="val" id="rc-dist">0m</span></div>' +
              '<div class="pill"><span class="lbl">시간</span><span class="val" id="rc-time">0:30</span></div>' +
              '<div class="pill"><span class="lbl">하트</span><span class="val rc-hearts" id="rc-hearts">♥♥♥</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="rc-root">' +
            '<div class="rc-stage-wrap">' +
              '<canvas class="rc-canvas" id="rc-canvas" width="480" height="600" role="img" aria-label="레트로 자동차 경주 게임 화면"></canvas>' +
              '<div class="result-overlay" id="rc-overlay" role="dialog" aria-label="게임 결과">' +
                '<h3 id="rc-ovtitle">GAME OVER</h3>' +
                '<p id="rc-ovsub"></p>' +
                '<div class="new-record" id="rc-newrec" hidden>🏆 새 기록!</div>' +
                '<div class="big" id="rc-ovscore">0</div>' +
                '<div class="ov-actions"><button class="btn primary" type="button" id="rc-retry">다시 도전</button></div>' +
              '</div>' +
            '</div>' +
            '<div class="rc-meter-row">' +
              '<div class="rc-meter"><span class="rc-mlbl">🚀 부스트</span><div class="rc-gauge"><div class="rc-gauge-fill" id="rc-boostfill"></div></div></div>' +
            '</div>' +
            '<div class="rc-controls">' +
              '<button class="pad-btn rc-steer" type="button" id="rc-left" aria-label="왼쪽으로 조향">◀</button>' +
              '<button class="pad-btn rc-steer" type="button" id="rc-right" aria-label="오른쪽으로 조향">▶</button>' +
              '<button class="btn rc-brake" type="button" id="rc-brake">🛑 브레이크</button>' +
              '<button class="btn accent rc-boostbtn" type="button" id="rc-boost">🚀 부스트</button>' +
            '</div>' +
            '<p class="rc-hint">PC: <span class="kbd">←→</span>/<span class="kbd">AD</span> 조향 · <span class="kbd">↑</span> 가속 · <span class="kbd">↓</span> 브레이크 · <span class="kbd">Space</span> 부스트 · 모바일: 버튼 또는 화면 드래그</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var canvas = $('rc-canvas');
      var ctx = canvas.getContext('2d');
      var overlay = $('rc-overlay');
      var ovTitle = $('rc-ovtitle');
      var ovSub = $('rc-ovsub');
      var ovScore = $('rc-ovscore');
      var ovNewRec = $('rc-newrec');
      var retryBtn = $('rc-retry');
      var scoreEl = $('rc-score');
      var bestEl = $('rc-best');
      var stageEl = $('rc-stage');
      var distEl = $('rc-dist');
      var timeEl = $('rc-time');
      var heartsEl = $('rc-hearts');
      var boostFill = $('rc-boostfill');

      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);

      var storedBest = Number(Arcade.storage.get(BEST_KEY, 0)) || 0;
      var state;
      var segments = [];
      var destroyed = false;
      var rafId = 0;
      var lastTs = 0;
      var keys = { left: false, right: false, up: false, down: false, boost: false };
      var dragSteer = 0;
      var dragId = -1;
      var ac = new AbortController();

      /* ── 상태 ───────────────────────────────────── */
      function newState() {
        return {
          status: 'playing',      // playing | over
          phase: 'drive',         // drive | clear | over
          phaseT: 0,
          time: 0,
          stage: 1,
          score: 0,
          best: Number(storedBest) || 0,
          hearts: 3, maxHearts: 3,
          invuln: 0,
          position: 0,
          speed: 0,
          boosting: false,
          boost: 0.5,
          playerX: 0,
          playerY: 0,
          timeLeft: STAGE_TIME, timeMax: STAGE_TIME,
          finishSegs: 300,
          finishPos: 300 * SEG_LEN,
          checkpoints: [],
          theme: 0,
          bgX: 0,
          traffic: [], pickups: [],
          particles: [], popups: [],
          banner: null, bannerT: 0,
          shake: 0, flash: 0,
          fxQueue: []
        };
      }

      /* ── 트랙 ───────────────────────────────────── */
      function lastY() { return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y; }
      function addSegment(curve, y) {
        var n = segments.length;
        segments.push({
          index: n,
          p1: { world: { x: 0, y: lastY(), z: n * SEG_LEN }, camera: {}, screen: { scale: 0, x: 0, y: 0, w: 0 } },
          p2: { world: { x: 0, y: y, z: (n + 1) * SEG_LEN }, camera: {}, screen: { scale: 0, x: 0, y: 0, w: 0 } },
          curve: curve,
          finish: false
        });
      }
      function addRoad(enter, hold, leave, curve, hill) {
        var startY = lastY();
        var endY = startY + hill * SEG_LEN;
        var total = enter + hold + leave;
        var n;
        for (n = 0; n < enter; n++) addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
        for (n = 0; n < hold; n++) addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
        for (n = 0; n < leave; n++) addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
      }

      function buildTrack(stage) {
        segments = [];
        var total = state.finishSegs + 70;
        addRoad(20, 30, 20, 0, 0);
        var sections = 0;
        while (segments.length < total && sections++ < 60) {
          var len = 24 + Math.floor(Math.random() * 30);
          var r = Math.random();
          if (r < 0.3) {
            addRoad(14, len, 14, 0, (Math.random() < 0.55 ? (Math.random() < 0.5 ? 1 : -1) * (8 + Math.random() * 26) : 0));
          } else {
            var curve = (Math.random() < 0.5 ? -1 : 1) * (1.4 + Math.random() * 2.2 + Math.min(1.4, stage * 0.3));
            addRoad(14, len, 14, curve, (Math.random() < 0.5 ? (Math.random() < 0.5 ? 1 : -1) * (6 + Math.random() * 22) : 0));
          }
        }
        if (segments.length > total) segments.length = total;
        while (segments.length < total) addSegment(0, lastY());
        for (var i = 0; i < segments.length; i++) {
          segments[i].finish = (i >= state.finishSegs && i < state.finishSegs + 2);
        }
      }

      function findSegment(z) {
        var i = Math.floor(z / SEG_LEN);
        if (i < 0) i = 0;
        if (i >= segments.length) i = segments.length - 1;
        return segments[i];
      }

      function project(p, camX, camY, camZ) {
        p.camera.x = p.world.x - camX;
        p.camera.y = p.world.y - camY;
        p.camera.z = p.world.z - camZ;
        var sc = CAM_DEPTH / p.camera.z;
        p.screen.scale = sc;
        p.screen.x = Math.round(W / 2 + sc * p.camera.x * W / 2);
        p.screen.y = Math.round(H / 2 - sc * p.camera.y * H / 2);
        p.screen.w = Math.round(sc * ROAD_W * W / 2);
      }

      /* ── 트래픽 · 아이템 ─────────────────────────── */
      function laneOffset() {
        return LANE_OFFSETS[(Math.random() * LANE_OFFSETS.length) | 0] + rand(-0.05, 0.05);
      }
      function newTraffic(z) {
        var col = CAR_COLORS[(Math.random() * CAR_COLORS.length) | 0];
        var truck = Math.random() < 0.16;
        return {
          kind: truck ? 'truck' : 'car',
          offset: laneOffset(),
          z: z,
          speed: truck ? rand(520, 820) : rand(760, 1650),
          color: col
        };
      }
      function newCone(z) {
        return { kind: 'cone', offset: laneOffset(), z: z, speed: 0, color: CAR_COLORS[2] };
      }
      function newPickup(z, type) {
        return { kind: 'pickup', type: type, offset: LANE_OFFSETS[(Math.random() * LANE_OFFSETS.length) | 0], z: z, speed: 0 };
      }

      function populateTraffic(stage) {
        state.traffic = [];
        state.pickups = [];
        var maxZ = state.finishPos - 2500;
        var cars = 5 + stage * 2;
        var cones = 2 + stage;
        var i, z;
        for (i = 0; i < cars; i++) {
          z = rand(35, 125) * SEG_LEN;
          if (z < maxZ) state.traffic.push(newTraffic(z));
        }
        for (i = 0; i < cones; i++) {
          z = rand(35, 125) * SEG_LEN;
          if (z < maxZ) state.traffic.push(newCone(z));
        }
        for (i = 0; i < 5; i++) {
          z = rand(22, 120) * SEG_LEN;
          if (z < maxZ) state.pickups.push(newPickup(z, i % 2 === 0 ? 'fuel' : 'boost'));
        }
      }

      /* ── 스테이지 ────────────────────────────────── */
      function startStage(n, fresh) {
        state.stage = n;
        state.phase = 'drive';
        state.phaseT = 0;
        state.position = 0;
        state.speed = 0;
        state.playerX = 0;
        state.invuln = 1.2;
        state.timeLeft = STAGE_TIME;
        state.timeMax = STAGE_TIME;
        state.finishSegs = 300 + (n - 1) * 55;
        state.finishPos = state.finishSegs * SEG_LEN;
        state.checkpoints = [
          { pos: Math.floor(state.finishPos / 3), done: false },
          { pos: Math.floor(state.finishPos * 2 / 3), done: false }
        ];
        state.theme = (n - 1) % 3;
        state.traffic.length = 0;
        state.pickups.length = 0;
        state.particles.length = 0;
        state.popups.length = 0;
        state.fxQueue.length = 0;
        state.boost = fresh ? 0.5 : Math.max(state.boost, 0.4);
        buildTrack(n);
        populateTraffic(n);
        state.banner = { text: 'STAGE ' + n, kind: 'stage', dur: 1.8 };
        state.bannerT = 0;
      }

      /* ── 효과 ───────────────────────────────────── */
      function addParticle(p) { if (state.particles.length < 160) state.particles.push(p); }
      function addPop(x, y, txt, color) {
        state.popups.push({ x: x, y: y, txt: txt, color: color || '#ffe9a8', life: 1.1, max: 1.1 });
      }
      function addSpark(x, y, color, n, sp) {
        n = n || 8; sp = sp || 160;
        for (var i = 0; i < n; i++) {
          var a = Math.random() * TAU, v = rand(sp * 0.3, sp);
          addParticle({ kind: 'spark', x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rand(1.5, 3.4), life: rand(0.25, 0.55), max: 0.55, color: color || '#ffe08a' });
        }
      }

      function crash() {
        if (state.invuln > 0 || state.phase !== 'drive') return;
        state.hearts--;
        state.invuln = 1.6;
        state.speed *= 0.26;
        state.timeLeft = Math.max(0.4, state.timeLeft - 2);
        state.shake = 1.1;
        state.flash = 0.55;
        addPop(W / 2, H * 0.72, '충돌! -2초', '#ff8fa3');
        addSpark(W / 2, H * 0.78, '#ffc83d', 18, 260);
        if (state.hearts <= 0) gameOver('차량 파손');
      }

      function gameOver(reason) {
        if (state.status === 'over') return;
        state.status = 'over';
        state.phase = 'over';
        var isNew = false;
        var finalScore = Math.floor(state.score);
        state.score = finalScore;
        if (finalScore > state.best) {
          state.best = finalScore;
          storedBest = finalScore;
          isNew = true;
          Arcade.storage.set(BEST_KEY, state.best);
        }
        ovTitle.textContent = 'GAME OVER';
        ovSub.textContent = reason + ' · 스테이지 ' + state.stage + ' 도달 (' + Math.floor(state.position * UPM) + 'm)';
        ovScore.textContent = Arcade.fmtNumber(finalScore) + '점';
        ovNewRec.hidden = !isNew;
        overlay.classList.add('show');
        updateHud(true);
      }

      function stageClear() {
        if (state.phase !== 'drive') return;
        state.phase = 'clear';
        state.phaseT = 0;
        var timeBonus = Math.floor(state.timeLeft) * 20;
        var bonus = 1000 * state.stage + timeBonus;
        state.score += bonus;
        state.hearts = Math.min(state.maxHearts, state.hearts + 1);
        state.banner = { text: 'STAGE ' + state.stage + ' CLEAR!', kind: 'clear', dur: 2.6 };
        state.bannerT = 0;
        addPop(W / 2, H * 0.62, '완주 보너스 +' + Arcade.fmtNumber(bonus), '#34f5a5');
        state.invuln = 3;
      }

      function restart() {
        state = newState();
        overlay.classList.remove('show');
        startStage(1, true);
        updateHud(true);
      }

      /* ── 업데이트 ────────────────────────────────── */
      function steerInput() {
        var s = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        if (s === 0 && dragSteer !== 0) s = dragSteer;
        return clamp(s, -1, 1);
      }

      function update(dt) {
        state.time += dt;
        if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.6);
        if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 2.8);
        if (state.banner) {
          state.bannerT += dt;
          if (state.bannerT > (state.banner.dur || 1.8)) state.banner = null;
        }
        // 파티클 · 팝업
        var i;
        for (i = state.particles.length - 1; i >= 0; i--) {
          var pt = state.particles[i];
          pt.life -= dt;
          if (pt.life <= 0) { state.particles.splice(i, 1); continue; }
          pt.x += pt.vx * dt; pt.y += pt.vy * dt;
          pt.vx *= Math.pow(0.1, dt); pt.vy *= Math.pow(0.1, dt);
        }
        for (i = state.popups.length - 1; i >= 0; i--) {
          var po = state.popups[i];
          po.life -= dt; po.y -= 26 * dt;
          if (po.life <= 0) state.popups.splice(i, 1);
        }

        if (state.status !== 'playing') return;

        if (state.phase === 'clear') {
          state.phaseT += dt;
          state.speed = Math.max(600, state.speed - 1400 * dt);
          state.position = Math.min(state.position + state.speed * dt, state.finishPos + 45 * SEG_LEN);
          if (state.phaseT > 2.6) startStage(state.stage + 1, false);
          return;
        }

        if (state.invuln > 0) state.invuln = Math.max(0, state.invuln - dt);

        // 남은 시간
        state.timeLeft -= dt;
        if (state.timeLeft <= 0) {
          state.timeLeft = 0;
          gameOver('시간 초과');
          return;
        }

        var playerSegment = findSegment(state.position + PLAYER_Z);
        var steer = steerInput();
        var speedNorm = clamp(state.speed / 3200, 0, 1.4);

        // 조향
        var dx = dt * 2.7 * (0.35 + speedNorm * 0.85);
        state.playerX += steer * dx;
        state.playerX -= dx * speedNorm * playerSegment.curve * 0.34;
        state.playerX = clamp(state.playerX, -1.55, 1.55);

        // 속도
        var baseMax = 2950 + state.stage * 240;
        var maxSpeed = baseMax;
        var offroad = Math.abs(state.playerX) > 1.05;
        if (offroad) maxSpeed = 1150;
        state.boosting = false;
        if (keys.boost && state.boost > 0.01 && !offroad) {
          state.boosting = true;
          state.boost = Math.max(0, state.boost - dt * 0.4);
          maxSpeed *= 1.32;
        }
        var accel;
        if (keys.down) accel = -3800;
        else if (state.speed < maxSpeed) accel = (keys.up ? 2700 : 1550) + (state.boosting ? 1500 : 0);
        else accel = -1300;
        if (offroad && state.speed > maxSpeed) accel = -3300;
        state.speed = clamp(state.speed + accel * dt, 0, maxSpeed);
        if (keys.down && state.speed < 250) state.speed = 0;

        // 이동
        var move = state.speed * dt;
        state.position = Math.min(state.position + move, state.finishPos + 60 * SEG_LEN);
        state.score += move * UPM;
        if (offroad) state.shake = Math.max(state.shake, 0.22);
        // 배경 패럴랙스
        state.bgX += (playerSegment.curve * move * 0.06 + steer * move * 0.02);
        if (state.bgX > 100000) state.bgX -= 100000;
        if (state.bgX < -100000) state.bgX += 100000;

        // 체크포인트
        for (i = 0; i < state.checkpoints.length; i++) {
          var cp = state.checkpoints[i];
          if (!cp.done && state.position >= cp.pos) {
            cp.done = true;
            state.timeLeft += 6;
            state.score += 300;
            state.banner = { text: 'CHECKPOINT +6s', kind: 'check', dur: 1.3 };
            state.bannerT = 0;
            addSpark(W / 2, H * 0.5, '#34f5a5', 20, 240);
          }
        }

        // 트래픽
        var pz = state.position + PLAYER_Z;
        var maxAhead = (DRAW_DIST + 8) * SEG_LEN;
        var limitZ = state.finishPos - 2500;
        for (i = 0; i < state.traffic.length; i++) {
          var t = state.traffic[i];
          t.z += t.speed * dt;
          if (t.z < state.position - 1800 || t.z > state.position + maxAhead) {
            var nz = state.position + rand(70, DRAW_DIST - 8) * SEG_LEN;
            if (nz < limitZ) {
              t.z = nz;
              t.offset = laneOffset();
              if (t.kind === 'car') t.speed = rand(760, 1650);
            } else {
              continue;
            }
          }
          if (Math.abs(t.z - pz) < (t.kind === 'cone' ? 190 : 250)) {
            var halfW = t.kind === 'cone' ? 0.17 : (t.kind === 'truck' ? 0.34 : 0.29);
            if (Math.abs(state.playerX - t.offset) < halfW + 0.09 && state.invuln <= 0) {
              if (t.kind !== 'cone') t.z = state.position - 1200;
              crash();
              if (state.status !== 'playing') return;
            }
          }
        }

        // 아이템
        for (i = 0; i < state.pickups.length; i++) {
          var u = state.pickups[i];
          if (u.z < state.position - 1500 || u.z > state.position + maxAhead) {
            var nz2 = state.position + rand(55, DRAW_DIST - 12) * SEG_LEN;
            if (nz2 < limitZ) {
              u.z = nz2;
              u.offset = LANE_OFFSETS[(Math.random() * LANE_OFFSETS.length) | 0];
              u.type = Math.random() < 0.6 ? 'fuel' : 'boost';
            }
            continue;
          }
          if (Math.abs(u.z - pz) < 260 && Math.abs(state.playerX - u.offset) < 0.34) {
            if (u.type === 'fuel') {
              state.timeLeft = Math.min(60, state.timeLeft + 4);
              state.score += 200;
              addPop(W / 2, H * 0.66, '⛽ 연료 +4초', '#34f5a5');
              addSpark(W / 2, H * 0.7, '#34f5a5', 10, 180);
            } else {
              state.boost = Math.min(1, state.boost + 0.5);
              state.score += 100;
              addPop(W / 2, H * 0.66, '⚡ 부스트 충전!', '#ffc83d');
              addSpark(W / 2, H * 0.7, '#ffc83d', 10, 180);
            }
            u.z = state.position - 1400;
          }
        }

        // 결승선
        if (state.position >= state.finishPos) stageClear();
      }

      /* ── 그리기 ──────────────────────────────────── */
      function drawSkyline(bx, horizon) {
        var off = (((bx * 0.3) % 320) + 320) % 320;
        for (var k = -1; k < 5; k++) {
          var bx0 = k * 130 - off;
          var blds = [
            [bx0, 78, 46, '#141b40', '#22e3ff'],
            [bx0 + 54, 58, 92, '#101636', '#ff3fd8'],
            [bx0 + 88, 70, 40, '#171f48', '#ffc83d']
          ];
          for (var b = 0; b < blds.length; b++) {
            var bd = blds[b];
            var x = bd[0], w = bd[1], h = bd[2];
            var top = horizon - h;
            ctx.fillStyle = bd[3];
            ctx.fillRect(x, top, w, h);
            ctx.fillStyle = bd[4];
            ctx.globalAlpha = 0.75;
            for (var wy = top + 8; wy < horizon - 6; wy += 12) {
              for (var wx = x + 6; wx < x + w - 6; wx += 10) {
                if (((wx * 7 + wy * 13 + b) | 0) % 3 === 0) ctx.fillRect(wx, wy, 4, 5);
              }
            }
            ctx.globalAlpha = 1;
            // 옥상 네온
            ctx.fillStyle = bd[4];
            ctx.fillRect(x, top - 2, w, 2);
          }
        }
      }

      function drawBackground(th, playerY) {
        var horizon = H * 0.5;
        var g = ctx.createLinearGradient(0, 0, 0, horizon);
        g.addColorStop(0, th.sky[0]);
        g.addColorStop(0.55, th.sky[1]);
        g.addColorStop(1, th.sky[2]);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, horizon + 2);

        var shiftY = clamp(playerY * 0.004, -36, 36);
        var bx = state.bgX;
        var i;

        if (th.night) {
          for (i = 0; i < 50; i++) {
            var sx = (((i * 97.3 + bx * 0.04) % W) + W) % W;
            var sy = (i * 53.7) % (horizon * 0.62);
            var tw = 0.35 + 0.65 * Math.abs(Math.sin(state.time * 1.6 + i));
            ctx.fillStyle = 'rgba(210,230,255,' + (tw * 0.85) + ')';
            ctx.fillRect(sx, sy, 2, 2);
          }
          drawSkyline(bx, horizon + shiftY * 0.4);
        } else {
          for (i = 0; i < 4; i++) {
            var cx = (((i * 170 + state.time * 7 - bx * 0.22) % (W + 180)) + (W + 180)) % (W + 180) - 90;
            var cy = 36 + (i % 3) * 30 + shiftY * 0.3;
            ctx.fillStyle = th.cloud;
            ctx.beginPath();
            ctx.ellipse(cx, cy, 44, 14, 0, 0, TAU);
            ctx.ellipse(cx + 26, cy + 4, 30, 11, 0, 0, TAU);
            ctx.ellipse(cx - 26, cy + 5, 28, 10, 0, 0, TAU);
            ctx.fill();
          }
        }

        // 해 / 달
        var sunX = W * th.sun.x;
        var sunY = horizon * th.sun.y + shiftY * 0.35;
        var r = th.sun.r;
        var sg = ctx.createRadialGradient(sunX, sunY, 2, sunX, sunY, r * 2.6);
        sg.addColorStop(0, th.sun.c1);
        sg.addColorStop(0.42, th.sun.c2);
        sg.addColorStop(1, 'rgba(255,200,120,0)');
        ctx.fillStyle = sg;
        ctx.beginPath(); ctx.arc(sunX, sunY, r * 2.6, 0, TAU); ctx.fill();
        ctx.fillStyle = th.sun.c1;
        ctx.beginPath(); ctx.arc(sunX, sunY, r, 0, TAU); ctx.fill();

        // 산 (2겹 패럴랙스)
        for (var layer = 0; layer < 2; layer++) {
          var sp = 0.12 + layer * 0.18;
          var off = (((bx * sp) % 240) + 240) % 240;
          var baseY = horizon + shiftY * (0.45 + layer * 0.3) + layer * 14;
          var amp = 72 - layer * 24;
          ctx.fillStyle = th.mount[layer];
          ctx.beginPath();
          ctx.moveTo(-240 - off, baseY + 20);
          for (var x = -240 - off; x <= W + 240; x += 80) {
            var wx2 = x + off;
            var peak = baseY - amp * (0.5 + 0.5 * Math.abs(Math.sin(wx2 * 0.011 + layer * 1.7)));
            ctx.lineTo(x + 40, peak);
            ctx.lineTo(x + 80, baseY - amp * 0.1);
          }
          ctx.lineTo(W + 240, baseY + 20);
          ctx.closePath();
          ctx.fill();
        }

        // 지평선 네온 글로우
        ctx.fillStyle = th.horizonGlow;
        ctx.fillRect(0, horizon - 2 + shiftY * 0.5, W, 3);

        // 지면 기본색 (도로 세그먼트 사이 빈틈 방지)
        ctx.fillStyle = th.dark.grass;
        ctx.fillRect(0, horizon, W, H - horizon);
      }

      function drawSegment(seg, th, dist) {
        var base = Math.floor(seg.index / RUMBLE_LEN) % 2 ? th.dark : th.light;
        var p1 = seg.p1.screen, p2 = seg.p2.screen;
        var x1 = p1.x, y1 = p1.y, w1 = p1.w;
        var x2 = p2.x, y2 = p2.y, w2 = p2.w;
        var h = y1 - y2;
        if (h <= 0) return;
        var r1 = w1 * 0.14 + 1.5, r2 = w2 * 0.14 + 0.5;
        var l1 = w1 * 0.03 + 0.6, l2 = w2 * 0.03 + 0.3;

        // 잔디
        ctx.fillStyle = base.grass;
        ctx.fillRect(0, y2, W, h + 0.5);

        // 럼블
        poly(ctx, x1 - w1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - r2, y2, base.rumble);
        poly(ctx, x1 + w1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + r2, y2, base.rumble);

        // 도로
        if (seg.finish) {
          poly(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, '#f4f7ff');
          // 체커 무늬 8칸
          for (var c = 0; c < 8; c++) {
            if ((c + seg.index) % 2 === 0) continue;
            var f0 = c / 8, f1 = (c + 1) / 8;
            poly(ctx,
              x1 - w1 + 2 * w1 * f0, y1, x1 - w1 + 2 * w1 * f1, y1,
              x2 - w2 + 2 * w2 * f1, y2, x2 - w2 + 2 * w2 * f0, y2, '#10131f');
          }
        } else {
          poly(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, base.road);
        }

        // 차선 점선 (4차선 → 구분선 3개)
        if (!seg.finish && Math.floor(seg.index / 5) % 2 === 0) {
          var laneW1 = w1 * 2 / LANES, laneW2 = w2 * 2 / LANES;
          var lx1 = x1 - w1 + laneW1, lx2 = x2 - w2 + laneW2;
          for (var lane = 1; lane < LANES; lane++) {
            poly(ctx, lx1 - l1 / 2, y1, lx1 + l1 / 2, y1, lx2 + l2 / 2, y2, lx2 - l2 / 2, y2, base.lane);
            lx1 += laneW1; lx2 += laneW2;
          }
        }

        // 원거리 안개
        var fog = Math.pow(dist / DRAW_DIST, 2.1) * 0.9;
        if (fog > 0.02) {
          ctx.fillStyle = 'rgba(' + th.fogRgb + ',' + fog.toFixed(3) + ')';
          ctx.fillRect(0, y2, W, h + 0.5);
        }
      }

      function drawTrafficCar(x, bottomY, w, t) {
        if (w < 3) return;
        var h = w * 0.62;
        if (t.kind === 'truck') h = w * 0.85;
        var top = bottomY - h;
        ctx.save();
        // 그림자
        ctx.fillStyle = 'rgba(0,0,0,.35)';
        ctx.beginPath(); ctx.ellipse(x, bottomY, w * 0.56, Math.max(1.5, w * 0.11), 0, 0, TAU); ctx.fill();
        if (w < 14) {
          ctx.fillStyle = t.color[1];
          rr(ctx, x - w * 0.42, top + h * 0.2, w * 0.84, h * 0.8, 2); ctx.fill();
          ctx.restore();
          return;
        }
        var col = t.color;
        // 바퀴
        ctx.fillStyle = '#070a14';
        rr(ctx, x - w * 0.52, bottomY - h * 0.38, w * 0.15, h * 0.38, w * 0.04); ctx.fill();
        rr(ctx, x + w * 0.37, bottomY - h * 0.38, w * 0.15, h * 0.38, w * 0.04); ctx.fill();
        // 차체
        var g = ctx.createLinearGradient(0, top, 0, bottomY);
        g.addColorStop(0, col[0]); g.addColorStop(0.5, col[1]); g.addColorStop(1, col[2]);
        ctx.fillStyle = g;
        if (t.kind === 'truck') {
          rr(ctx, x - w * 0.46, top + h * 0.06, w * 0.92, h * 0.9, w * 0.08); ctx.fill();
          ctx.fillStyle = col[2];
          rr(ctx, x - w * 0.36, top, w * 0.72, h * 0.3, w * 0.08); ctx.fill();
          ctx.fillStyle = 'rgba(140,220,255,.45)';
          rr(ctx, x - w * 0.28, top + h * 0.06, w * 0.56, h * 0.18, w * 0.05); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,.18)';
          rr(ctx, x - w * 0.4, top + h * 0.42, w * 0.8, h * 0.34, w * 0.04); ctx.fill();
        } else {
          rr(ctx, x - w * 0.46, top + h * 0.26, w * 0.92, h * 0.72, w * 0.1); ctx.fill();
          ctx.fillStyle = col[2];
          rr(ctx, x - w * 0.34, top, w * 0.68, h * 0.42, w * 0.12); ctx.fill();
          ctx.fillStyle = 'rgba(150,225,255,.55)';
          rr(ctx, x - w * 0.26, top + h * 0.07, w * 0.52, h * 0.26, w * 0.07); ctx.fill();
        }
        // 미등
        ctx.fillStyle = '#ff3348';
        ctx.shadowColor = '#ff3348'; ctx.shadowBlur = w * 0.12;
        rr(ctx, x - w * 0.42, bottomY - h * 0.32, w * 0.18, h * 0.1, 2); ctx.fill();
        rr(ctx, x + w * 0.24, bottomY - h * 0.32, w * 0.18, h * 0.1, 2); ctx.fill();
        ctx.shadowBlur = 0;
        // 범퍼
        ctx.fillStyle = 'rgba(10,14,28,.85)';
        rr(ctx, x - w * 0.44, bottomY - h * 0.18, w * 0.88, h * 0.13, 3); ctx.fill();
        ctx.restore();
      }

      function drawCone(x, bottomY, w) {
        if (w < 3) return;
        var h = w * 0.95;
        var top = bottomY - h;
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,.3)';
        ctx.beginPath(); ctx.ellipse(x, bottomY, w * 0.5, Math.max(1, w * 0.12), 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ff7a1c';
        ctx.beginPath();
        ctx.moveTo(x, top);
        ctx.lineTo(x + w * 0.38, bottomY);
        ctx.lineTo(x - w * 0.38, bottomY);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x - w * 0.24, top + h * 0.42, w * 0.48, h * 0.16);
        ctx.fillStyle = '#ff9f1c';
        ctx.fillRect(x - w * 0.48, bottomY - h * 0.1, w * 0.96, h * 0.1);
        ctx.restore();
      }

      function drawPickupSprite(x, y, w, type) {
        if (w < 4) return;
        var bob = Math.sin(state.time * 5 + x * 0.05) * w * 0.06;
        var cy = y - w * 0.55 + bob;
        ctx.save();
        var col = type === 'fuel' ? '#34f5a5' : '#ffc83d';
        var gl = ctx.createRadialGradient(x, cy, 1, x, cy, w * 0.62);
        gl.addColorStop(0, type === 'fuel' ? 'rgba(52,245,165,.55)' : 'rgba(255,200,61,.55)');
        gl.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gl;
        ctx.beginPath(); ctx.arc(x, cy, w * 0.62, 0, TAU); ctx.fill();
        ctx.fillStyle = type === 'fuel' ? '#0e5c45' : '#6b4a00';
        rr(ctx, x - w * 0.3, cy - w * 0.3, w * 0.6, w * 0.6, w * 0.14); ctx.fill();
        ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.5, w * 0.05);
        rr(ctx, x - w * 0.3, cy - w * 0.3, w * 0.6, w * 0.6, w * 0.14); ctx.stroke();
        if (type === 'fuel') {
          // 연료통: 물방울 모양
          ctx.fillStyle = '#b6ffe0';
          ctx.beginPath();
          ctx.moveTo(x, cy - w * 0.18);
          ctx.quadraticCurveTo(x + w * 0.18, cy + w * 0.02, x, cy + w * 0.16);
          ctx.quadraticCurveTo(x - w * 0.18, cy + w * 0.02, x, cy - w * 0.18);
          ctx.fill();
        } else {
          // 번개
          ctx.fillStyle = '#fff3c4';
          ctx.beginPath();
          ctx.moveTo(x + w * 0.06, cy - w * 0.2);
          ctx.lineTo(x - w * 0.12, cy + w * 0.03);
          ctx.lineTo(x + w * 0.01, cy + w * 0.03);
          ctx.lineTo(x - w * 0.06, cy + w * 0.2);
          ctx.lineTo(x + w * 0.13, cy - w * 0.04);
          ctx.lineTo(x, cy - w * 0.04);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      function drawPlayerCar(steer) {
        var offroad = Math.abs(state.playerX) > 1.05;
        var bob = offroad ? Math.sin(state.time * 42) * 1.8 : 0;
        var w = 150, h = 92;
        var cx = W / 2 + steer * 5;
        var bottom = H - 44 + bob;
        var top = bottom - h;
        ctx.save();
        // 그림자
        ctx.fillStyle = 'rgba(0,0,0,.42)';
        ctx.beginPath(); ctx.ellipse(cx, bottom, w * 0.52, 12, 0, 0, TAU); ctx.fill();
        if (state.invuln > 0 && Math.floor(state.time * 16) % 2 === 0) ctx.globalAlpha = 0.5;
        ctx.translate(cx, bottom);
        ctx.rotate(steer * 0.035);
        ctx.translate(-cx, -bottom);

        // 부스트 화염
        if (state.boosting) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (var s = -1; s <= 1; s += 2) {
            var fx = cx + s * w * 0.2;
            var fl = 30 + Math.sin(state.time * 52 + s) * 9;
            var fg = ctx.createLinearGradient(0, bottom - 12, 0, bottom + fl);
            fg.addColorStop(0, 'rgba(255,255,255,.95)');
            fg.addColorStop(0.35, 'rgba(125,243,255,.9)');
            fg.addColorStop(0.75, 'rgba(255,130,60,.7)');
            fg.addColorStop(1, 'rgba(255,80,40,0)');
            ctx.fillStyle = fg;
            ctx.beginPath();
            ctx.moveTo(fx - 10, bottom - 16);
            ctx.lineTo(fx, bottom + fl);
            ctx.lineTo(fx + 10, bottom - 16);
            ctx.closePath(); ctx.fill();
          }
          ctx.restore();
        }
        // 바퀴
        ctx.fillStyle = '#070a14';
        rr(ctx, cx - w * 0.53, bottom - h * 0.42, w * 0.16, h * 0.42, 5); ctx.fill();
        rr(ctx, cx + w * 0.37, bottom - h * 0.42, w * 0.16, h * 0.42, 5); ctx.fill();
        // 차체
        var g = ctx.createLinearGradient(0, top, 0, bottom);
        g.addColorStop(0, '#ffe0e0');
        g.addColorStop(0.35, '#ff5c6c');
        g.addColorStop(0.8, '#c81f3a');
        g.addColorStop(1, '#6e0d20');
        ctx.fillStyle = g;
        rr(ctx, cx - w * 0.46, top + h * 0.3, w * 0.92, h * 0.7, 12); ctx.fill();
        ctx.strokeStyle = 'rgba(255,220,225,.65)'; ctx.lineWidth = 2;
        rr(ctx, cx - w * 0.46, top + h * 0.3, w * 0.92, h * 0.7, 12); ctx.stroke();
        // 캐빈
        ctx.fillStyle = '#c81f3a';
        rr(ctx, cx - w * 0.33, top, w * 0.66, h * 0.44, 14); ctx.fill();
        ctx.strokeStyle = 'rgba(255,220,225,.5)'; ctx.lineWidth = 1.5;
        rr(ctx, cx - w * 0.33, top, w * 0.66, h * 0.44, 14); ctx.stroke();
        // 뒷유리
        var wg = ctx.createLinearGradient(0, top + 8, 0, top + h * 0.36);
        wg.addColorStop(0, '#9ff0ff'); wg.addColorStop(1, '#123a5e');
        ctx.fillStyle = wg;
        rr(ctx, cx - w * 0.25, top + h * 0.08, w * 0.5, h * 0.26, 8); ctx.fill();
        // 스트라이프
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx - 5, top + h * 0.44, 10, h * 0.5);
        // 스포일러
        ctx.fillStyle = '#2a0a14';
        rr(ctx, cx - w * 0.5, top + h * 0.42, w, 9, 4); ctx.fill();
        // 미등
        ctx.fillStyle = '#ff2d55';
        ctx.shadowColor = '#ff2d55'; ctx.shadowBlur = 12;
        rr(ctx, cx - w * 0.42, bottom - h * 0.34, w * 0.2, h * 0.1, 3); ctx.fill();
        rr(ctx, cx + w * 0.22, bottom - h * 0.34, w * 0.2, h * 0.1, 3); ctx.fill();
        ctx.shadowBlur = 0;
        // 범퍼
        ctx.fillStyle = '#1b2238';
        rr(ctx, cx - w * 0.44, bottom - h * 0.18, w * 0.88, h * 0.14, 5); ctx.fill();
        ctx.restore();
      }

      function drawBanner() {
        if (!state.banner) return;
        var bn = state.banner;
        var t = state.bannerT;
        var dur = bn.dur || 1.8;
        var a = t < 0.2 ? t / 0.2 : t > dur - 0.3 ? Math.max(0, (dur - t) / 0.3) : 1;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (bn.kind === 'clear') {
          ctx.font = '900 32px ' + MONO;
          ctx.fillStyle = '#7dffcf';
          ctx.shadowColor = '#34f5a5';
          ctx.shadowBlur = 20;
          ctx.fillText(bn.text, W / 2, H * 0.32);
        } else if (bn.kind === 'check') {
          ctx.font = '900 22px ' + MONO;
          ctx.fillStyle = '#b8ffe0';
          ctx.shadowColor = '#34f5a5';
          ctx.shadowBlur = 14;
          ctx.fillText(bn.text, W / 2, H * 0.32);
        } else {
          ctx.font = '900 36px ' + MONO;
          ctx.fillStyle = '#ffffff';
          ctx.shadowColor = '#22e3ff';
          ctx.shadowBlur = 18;
          ctx.fillText(bn.text, W / 2, H * 0.32);
          ctx.shadowBlur = 0;
          ctx.font = '900 13px ' + MONO;
          ctx.fillStyle = '#7df3ff';
          ctx.fillText('FINISH IN ' + Math.round(state.finishPos * UPM) + 'm · ' + Math.floor(state.timeLeft) + 's', W / 2, H * 0.32 + 32);
        }
        ctx.restore();
      }

      function render() {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
        ctx.save();
        if (state.shake > 0) {
          var s = state.shake * 5;
          ctx.translate(rand(-s, s), rand(-s, s));
        }

        var th = THEMES[state.theme] || THEMES[0];
        var baseSegment = findSegment(state.position);
        var basePercent = (state.position % SEG_LEN) / SEG_LEN;
        var playerSegment = findSegment(state.position + PLAYER_Z);
        var playerPercent = ((state.position + PLAYER_Z) % SEG_LEN) / SEG_LEN;
        var playerY = lerp(playerSegment.p1.world.y, playerSegment.p2.world.y, playerPercent);
        state.playerY = playerY;

        drawBackground(th, playerY);

        // 화면에 보이는 객체들을 세그먼트별로 분류
        var objBySeg = {};
        var i;
        for (i = 0; i < state.traffic.length; i++) {
          var t = state.traffic[i];
          if (t.z < state.position + 300 || t.z > state.position + (DRAW_DIST - 1) * SEG_LEN) continue;
          var si = Math.floor(t.z / SEG_LEN);
          if (si < 0 || si >= segments.length) continue;
          var pct = (t.z % SEG_LEN) / SEG_LEN;
          if (!objBySeg[si]) objBySeg[si] = [];
          objBySeg[si].push({ obj: t, pct: pct });
        }
        for (i = 0; i < state.pickups.length; i++) {
          var u = state.pickups[i];
          if (u.z < state.position + 300 || u.z > state.position + (DRAW_DIST - 1) * SEG_LEN) continue;
          var si2 = Math.floor(u.z / SEG_LEN);
          if (si2 < 0 || si2 >= segments.length) continue;
          if (!objBySeg[si2]) objBySeg[si2] = [];
          objBySeg[si2].push({ obj: u, pct: (u.z % SEG_LEN) / SEG_LEN });
        }

        // 도로 세그먼트 (가까운 것 → 먼 것)
        var maxy = H;
        var x = 0;
        var dx = -(baseSegment.curve * basePercent);
        var baseIndex = baseSegment.index;
        for (var n = 0; n < DRAW_DIST; n++) {
          var seg = segments[baseIndex + n];
          if (!seg) break;
          project(seg.p1, state.playerX * ROAD_W - x, playerY + CAM_HEIGHT, state.position);
          project(seg.p2, state.playerX * ROAD_W - x - dx, playerY + CAM_HEIGHT, state.position);
          x += dx;
          dx += seg.curve;
          if (seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxy) continue;
          drawSegment(seg, th, n);
          maxy = seg.p1.screen.y;
        }

        // 객체 (먼 것 → 가까운 것)
        for (var n2 = DRAW_DIST - 1; n2 >= 0; n2--) {
          var seg2 = segments[baseIndex + n2];
          if (!seg2 || seg2.p1.camera.z <= CAM_DEPTH || !seg2.p1.screen.scale) continue;
          var list = objBySeg[seg2.index];
          if (!list) continue;
          for (var k = 0; k < list.length; k++) {
            var it = list[k];
            var sc = lerp(seg2.p1.screen.scale, seg2.p2.screen.scale, it.pct);
            var sx = lerp(seg2.p1.screen.x, seg2.p2.screen.x, it.pct);
            var sy = lerp(seg2.p1.screen.y, seg2.p2.screen.y, it.pct);
            if (sc <= 0) continue;
            var ox = sx + sc * it.obj.offset * ROAD_W * W / 2;
            var w = sc * CAR_W * W / 2;
            if (it.obj.kind === 'pickup') drawPickupSprite(ox, sy, w * 0.72, it.obj.type);
            else if (it.obj.kind === 'cone') drawCone(ox, sy, w * 0.55);
            else drawTrafficCar(ox, sy, it.obj.kind === 'truck' ? w * 1.18 : w, it.obj);
          }
        }

        // 부스트 속도선
        if (state.boosting) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = 'rgba(190,240,255,.55)';
          ctx.lineWidth = 2;
          var cxS = W / 2, cyS = H * 0.5;
          for (var sl = 0; sl < 14; sl++) {
            var ang = sl / 14 * TAU + state.time * 0.35;
            var r0 = 110 + ((sl * 53 + state.time * 900) % 170);
            var len = 26 + (sl % 4) * 12;
            ctx.globalAlpha = 0.35 + 0.3 * Math.sin(state.time * 24 + sl);
            ctx.beginPath();
            ctx.moveTo(cxS + Math.cos(ang) * r0, cyS + Math.sin(ang) * r0 * 0.8);
            ctx.lineTo(cxS + Math.cos(ang) * (r0 + len), cyS + Math.sin(ang) * (r0 + len) * 0.8);
            ctx.stroke();
          }
          ctx.restore();
        }

        // 플레이어 차량
        if (state.status === 'playing') drawPlayerCar(steerInput());

        // 파티클
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (var pi = 0; pi < state.particles.length; pi++) {
          var pp = state.particles[pi];
          var kk = pp.life / pp.max;
          ctx.globalAlpha = Math.min(1, kk * 1.4);
          ctx.fillStyle = pp.color;
          ctx.beginPath(); ctx.arc(pp.x, pp.y, pp.r * (0.4 + kk * 0.8), 0, TAU); ctx.fill();
        }
        ctx.restore();
        ctx.globalAlpha = 1;

        // 팝업 텍스트
        ctx.save();
        ctx.font = '900 15px ' + MONO;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (var qi = 0; qi < state.popups.length; qi++) {
          var q = state.popups[qi];
          ctx.globalAlpha = Math.min(1, q.life / 0.4);
          ctx.lineWidth = 4;
          ctx.strokeStyle = 'rgba(6,10,22,.85)';
          ctx.strokeText(q.txt, q.x, q.y);
          ctx.fillStyle = q.color;
          ctx.fillText(q.txt, q.x, q.y);
        }
        ctx.restore();

        // 상단 진행 게이지 (거리)
        var prog = clamp(state.position / state.finishPos, 0, 1);
        ctx.save();
        ctx.fillStyle = 'rgba(6,10,22,.6)';
        rr(ctx, 16, 14, W - 32, 8, 4); ctx.fill();
        var pg = ctx.createLinearGradient(16, 0, W - 16, 0);
        pg.addColorStop(0, '#22e3ff'); pg.addColorStop(1, '#ffc83d');
        ctx.fillStyle = pg;
        rr(ctx, 16, 14, Math.max(6, (W - 32) * prog), 8, 4); ctx.fill();
        // 체크포인트 눈금
        ctx.fillStyle = '#b8ffe0';
        for (var ci = 0; ci < state.checkpoints.length; ci++) {
          var cx2 = 16 + (W - 32) * clamp(state.checkpoints[ci].pos / state.finishPos, 0, 1);
          ctx.fillRect(cx2 - 1, 11, 2, 14);
        }
        // 결승 깃발
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(W - 20, 8, 4, 20);
        ctx.restore();

        drawBanner();

        // 비네트
        var vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.85);
        vg.addColorStop(0, 'rgba(0,0,0,0)');
        vg.addColorStop(1, 'rgba(0,0,0,.4)');
        ctx.fillStyle = vg;
        ctx.fillRect(0, 0, W, H);
        if (state.flash > 0) {
          ctx.fillStyle = 'rgba(255,235,240,' + (state.flash * 0.45) + ')';
          ctx.fillRect(0, 0, W, H);
        }
        ctx.restore();
      }

      function updateHud(force) {
        var scoreTxt = Arcade.fmtNumber(Math.floor(state.score));
        if (force || scoreEl.textContent !== scoreTxt) scoreEl.textContent = scoreTxt;
        var bestTxt = Arcade.fmtNumber(state.best);
        if (force || bestEl.textContent !== bestTxt) bestEl.textContent = bestTxt;
        var stageTxt = String(state.stage);
        if (force || stageEl.textContent !== stageTxt) stageEl.textContent = stageTxt;
        var goalM = Math.round(state.finishPos * UPM);
        var curM = Math.min(goalM, Math.floor(state.position * UPM));
        var distTxt = curM + '/' + goalM + 'm';
        if (force || distEl.textContent !== distTxt) distEl.textContent = distTxt;
        var timeTxt = Arcade.fmtTime(Math.ceil(Math.max(0, state.timeLeft)));
        if (force || timeEl.textContent !== timeTxt) {
          timeEl.textContent = timeTxt;
          timeEl.style.color = state.timeLeft <= 6 ? '#ff5c7a' : '';
        }
        var hearts = '';
        for (var i = 0; i < state.maxHearts; i++) hearts += i < state.hearts ? '♥' : '♡';
        if (force || heartsEl.textContent !== hearts) heartsEl.textContent = hearts;
        var pct = Math.round(clamp(state.boost, 0, 1) * 100);
        if (force || boostFill.style.width !== pct + '%') boostFill.style.width = pct + '%';
        boostFill.classList.toggle('full', state.boost >= 0.5);
      }

      function frame(ts) {
        if (destroyed) return;
        if (!lastTs) lastTs = ts;
        var dt = (ts - lastTs) / 1000;
        lastTs = ts;
        if (dt > 0.05) dt = 0.05;
        if (dt < 0) dt = 0;
        update(dt);
        render();
        updateHud(false);
        rafId = window.requestAnimationFrame(frame);
      }

      /* ── 입력 ────────────────────────────────────── */
      function onKeyDown(e) {
        var k = e.key;
        if (k === 'ArrowLeft' || k === 'a' || k === 'A') { keys.left = true; e.preventDefault(); }
        else if (k === 'ArrowRight' || k === 'd' || k === 'D') { keys.right = true; e.preventDefault(); }
        else if (k === 'ArrowUp' || k === 'w' || k === 'W') { keys.up = true; e.preventDefault(); }
        else if (k === 'ArrowDown' || k === 's' || k === 'S') { keys.down = true; e.preventDefault(); }
        else if (k === ' ' || k === 'Spacebar' || k === 'Shift' || k === 'x' || k === 'X') {
          e.preventDefault();
          keys.boost = true;
          if (state.status === 'over' && !e.repeat) restart();
        }
        else if (k === 'Enter' && state.status === 'over') {
          restart();
        }
      }
      function onKeyUp(e) {
        var k = e.key;
        if (k === 'ArrowLeft' || k === 'a' || k === 'A') keys.left = false;
        else if (k === 'ArrowRight' || k === 'd' || k === 'D') keys.right = false;
        else if (k === 'ArrowUp' || k === 'w' || k === 'W') keys.up = false;
        else if (k === 'ArrowDown' || k === 's' || k === 'S') keys.down = false;
        else if (k === ' ' || k === 'Spacebar' || k === 'Shift' || k === 'x' || k === 'X') keys.boost = false;
      }
      window.addEventListener('keydown', onKeyDown, { signal: ac.signal });
      window.addEventListener('keyup', onKeyUp, { signal: ac.signal });
      window.addEventListener('blur', function () {
        keys.left = keys.right = keys.up = keys.down = keys.boost = false;
        dragSteer = 0; dragId = -1;
      }, { signal: ac.signal });

      function bindHold(btn, name) {
        btn.addEventListener('pointerdown', function (e) {
          e.preventDefault();
          keys[name] = true;
          try { btn.setPointerCapture(e.pointerId); } catch (err) {}
        }, { signal: ac.signal });
        var off = function () { keys[name] = false; };
        btn.addEventListener('pointerup', off, { signal: ac.signal });
        btn.addEventListener('pointercancel', off, { signal: ac.signal });
        btn.addEventListener('lostpointercapture', off, { signal: ac.signal });
        btn.addEventListener('contextmenu', function (e) { e.preventDefault(); }, { signal: ac.signal });
      }
      bindHold($('rc-left'), 'left');
      bindHold($('rc-right'), 'right');
      bindHold($('rc-brake'), 'down');
      bindHold($('rc-boost'), 'boost');

      // 화면 드래그 조향
      canvas.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        dragId = e.pointerId;
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
        applyDrag(e);
      }, { signal: ac.signal });
      canvas.addEventListener('pointermove', function (e) {
        if (dragId !== e.pointerId) return;
        e.preventDefault();
        applyDrag(e);
      }, { signal: ac.signal });
      function applyDrag(e) {
        var rect = canvas.getBoundingClientRect();
        var fx = (e.clientX - rect.left) / rect.width;
        dragSteer = clamp((fx - 0.5) * 3.4, -1, 1);
      }
      function endDrag(e) {
        if (dragId === e.pointerId) { dragId = -1; dragSteer = 0; }
      }
      canvas.addEventListener('pointerup', endDrag, { signal: ac.signal });
      canvas.addEventListener('pointercancel', endDrag, { signal: ac.signal });

      retryBtn.addEventListener('click', function () { restart(); retryBtn.blur(); }, { signal: ac.signal });

      // 시작
      state = newState();
      startStage(1, true);
      updateHud(true);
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
