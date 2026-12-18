/* 동구 아케이드 — 게임 15: 동구 월척 낚시 (타이밍 낚시 · 물고기 도감) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;

  var W = 480, H = 640;
  var BEST_KEY = 'best_fishing';
  var DEX_KEY = 'fish_dex';
  var MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  var SANS = '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
  var WATER_Y = 300;
  var ROD_TIP = { x: 176, y: 368 };

  var RARITY = {
    common: { label: '일반', color: '#34c76a', ink: '#0b8a4c', weight: 62, zone: 0.30, speed: 0.95 },
    rare:   { label: '희귀', color: '#35a8ef', ink: '#0b6fb8', weight: 26, zone: 0.24, speed: 1.25 },
    epic:   { label: '영웅', color: '#9a6bff', ink: '#6a34c9', weight: 9,  zone: 0.19, speed: 1.55 },
    legend: { label: '전설', color: '#ffc83d', ink: '#b5600a', weight: 3,  zone: 0.14, speed: 1.85 }
  };

  var FISH = [
    { id: 'minnow',   name: '피라미',     emoji: '🐟', rarity: 'common', pts: 40,   min: 8,   max: 16 },
    { id: 'carp',     name: '붕어',       emoji: '🐠', rarity: 'common', pts: 60,   min: 12,  max: 30 },
    { id: 'catfish',  name: '메기',       emoji: '🐟', rarity: 'common', pts: 80,   min: 25,  max: 55 },
    { id: 'bass',     name: '배스',       emoji: '🐠', rarity: 'rare',   pts: 160,  min: 25,  max: 50 },
    { id: 'trout',    name: '송어',       emoji: '🐟', rarity: 'rare',   pts: 200,  min: 28,  max: 62 },
    { id: 'mandarin', name: '쏘가리',     emoji: '🐡', rarity: 'rare',   pts: 240,  min: 22,  max: 48 },
    { id: 'eel',      name: '민물장어',   emoji: '🐍', rarity: 'epic',   pts: 420,  min: 50,  max: 95 },
    { id: 'salmon',   name: '연어',       emoji: '🐟', rarity: 'epic',   pts: 480,  min: 55,  max: 100 },
    { id: 'sturgeon', name: '철갑상어',   emoji: '🐋', rarity: 'epic',   pts: 600,  min: 80,  max: 150 },
    { id: 'giantcarp', name: '월척 잉어', emoji: '🐠', rarity: 'legend', pts: 1000, min: 70,  max: 115 },
    { id: 'goldcarp', name: '황금 잉어',  emoji: '✨', rarity: 'legend', pts: 1400, min: 60,  max: 95 },
    { id: 'catking',  name: '메기 대왕',  emoji: '🐋', rarity: 'legend', pts: 1800, min: 120, max: 210 }
  ];

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function rr(ctx, x, y, w, h, r) {
    var q = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + q, y);
    ctx.arcTo(x + w, y, x + w, y + h, q);
    ctx.arcTo(x + w, y + h, x, y + h, q);
    ctx.arcTo(x, y + h, x, y, q);
    ctx.arcTo(x, y, x + w, y, q);
    ctx.closePath();
  }

  Arcade.register({
    id: 'fishing',
    title: '동구 월척 낚시',
    emoji: '🎣',
    theme: 'fishing',
    tags: ['타이밍', '낚시'],
    desc: '찌를 던지고 입질이 오면 움직이는 게이지의 초록 구간에서 당기세요! 희귀 물고기 도감을 모아 보세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    guide:
      '<h2>게임 방법</h2>' +
      '<ul>' +
        '<li><strong>던지기</strong>(<span class="kbd">Space</span>·버튼·화면 탭)로 찌를 물에 던지고 물고기가 올 때까지 기다리세요.</li>' +
        '<li>찌가 쑥 빠지며 <strong>입질!</strong>이 오면 화면 위에 게이지가 나타납니다. 움직이는 표시가 <strong>노란 초록 구간</strong> 안에 있을 때 <strong>당기기</strong>로 누르세요!</li>' +
        '<li>구간 한가운데에 가까울수록 <strong>PERFECT</strong> — 점수가 1.5배! 구간을 벗어나거나 입질 전에 당기면 물고기가 도망가요.</li>' +
        '<li>희귀도는 <strong>일반 · 희귀 · 영웅 · 전설</strong> 4단계. 희귀한 물고기일수록 구간이 좁고 빠르지만 점수가 큽니다.</li>' +
        '<li>연달아 낚으면 <strong>연속 콤보</strong> 보너스가 붙고, 잡은 물고기는 <strong>📖 도감</strong>에 최대 크기와 횟수가 기록됩니다.</li>' +
        '<li>PC: <span class="kbd">Space</span>/<span class="kbd">Enter</span> 또는 화면 클릭. 모바일: 큰 버튼 또는 화면 탭.</li>' +
      '</ul>' +
      '<p>점수와 도감은 서버가 아닌 내 브라우저에만 저장됩니다.</p>',

    mount: function (root) {
      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🎣 동구 월척 낚시</h1>' +
              '<p class="sub">입질 순간을 놓치지 마라! 오늘의 월척은 누구?</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">점수</span><span class="val" id="fs-score">0</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="fs-best">-</span></div>' +
              '<div class="pill"><span class="lbl">연속</span><span class="val" id="fs-streak">0</span></div>' +
              '<div class="pill"><span class="lbl">도감</span><span class="val" id="fs-dexcount">0/12</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="fs-root">' +
            '<div class="fs-stage-wrap">' +
              '<canvas class="fs-canvas" id="fs-canvas" width="480" height="640" role="img" aria-label="동구 월척 낚시 게임 화면"></canvas>' +
              '<div class="ac-banner" id="fs-banner" aria-live="polite"></div>' +
              '<div class="fs-dex" id="fs-dex" hidden>' +
                '<div class="fs-dex-head"><h3>📖 물고기 도감</h3><button class="btn fs-dex-close" type="button" id="fs-dex-close">닫기 ✕</button></div>' +
                '<p class="fs-dex-sub" id="fs-dex-sub"></p>' +
                '<div class="fs-dex-grid" id="fs-dex-grid"></div>' +
              '</div>' +
            '</div>' +
            '<div class="fs-controls">' +
              '<button class="btn primary fs-action" type="button" id="fs-action">🎣 던지기</button>' +
              '<button class="btn fs-dex-btn" type="button" id="fs-dex-open">📖 도감</button>' +
            '</div>' +
            '<p class="fs-hint">PC: <span class="kbd">Space</span> 던지기·당기기 · 화면 클릭 · 모바일: 큰 버튼 또는 화면 탭</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var canvas = $('fs-canvas');
      var ctx = canvas.getContext('2d');
      var scoreEl = $('fs-score');
      var bestEl = $('fs-best');
      var streakEl = $('fs-streak');
      var dexCountEl = $('fs-dexcount');
      var bannerEl = $('fs-banner');
      var actionBtn = $('fs-action');
      var dexOpenBtn = $('fs-dex-open');
      var dexEl = $('fs-dex');
      var dexCloseBtn = $('fs-dex-close');
      var dexSubEl = $('fs-dex-sub');
      var dexGridEl = $('fs-dex-grid');

      var dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var storedBest = Arcade.storage.get(BEST_KEY, null);
      var best = (storedBest === null || storedBest === undefined) ? null : Number(storedBest);
      var dex = Arcade.storage.get(DEX_KEY, null);
      if (!dex || typeof dex !== 'object') dex = {};

      var state = 'idle'; // idle | casting | waiting | bite | result | fail
      var stateT = 0;
      var time = 0;
      var score = 0;
      var streak = 0;
      var fish = null;
      var result = null;
      var failMsg = '';
      var waitT = 0;
      var bobber = { x: ROD_TIP.x, y: ROD_TIP.y, fromX: 0, fromY: 0, tx: 0, ty: 0 };
      var gauge = { t: 0, pos: 0, center: 0.5, width: 0.3, speed: 1 };
      var ripples = [];
      var rippleT = 0;
      var shadow = { x: 0, y: 0, active: false, dir: 1 };
      var clouds = [
        { x: 60, y: 54, s: 1.0, v: 8 },
        { x: 250, y: 96, s: 0.75, v: 5 },
        { x: 400, y: 44, s: 0.9, v: 6.5 }
      ];
      var ambient = [
        { x: 80, y: 430, v: 26, s: 0.7 },
        { x: 380, y: 560, v: -20, s: 0.85 }
      ];
      var bannerT = 0;
      var ac = new AbortController();
      var rafId = 0, lastTs = 0, destroyed = false;

      function caughtCount() {
        var n = 0;
        for (var i = 0; i < FISH.length; i++) if (dex[FISH[i].id]) n++;
        return n;
      }

      function updateHud() {
        scoreEl.textContent = Arcade.fmtNumber(score);
        bestEl.textContent = (best === null || best === undefined) ? '-' : Arcade.fmtNumber(best);
        streakEl.textContent = String(streak);
        dexCountEl.textContent = caughtCount() + '/' + FISH.length;
      }

      function showBanner(text, cls, dur) {
        bannerEl.textContent = text;
        bannerEl.className = 'ac-banner show' + (cls ? ' ' + cls : '');
        bannerT = dur || 1.0;
      }

      function updateActionBtn() {
        if (state === 'idle') {
          actionBtn.textContent = '🎣 던지기';
          actionBtn.classList.add('primary');
          actionBtn.classList.remove('accent');
        } else if (state === 'bite') {
          actionBtn.textContent = '⬆ 지금 당기기!';
          actionBtn.classList.add('primary');
          actionBtn.classList.remove('accent');
        } else if (state === 'casting' || state === 'waiting') {
          actionBtn.textContent = '⬆ 당기기';
          actionBtn.classList.remove('primary');
          actionBtn.classList.add('accent');
        } else {
          actionBtn.textContent = '🎣 던지기';
          actionBtn.classList.remove('primary');
          actionBtn.classList.add('accent');
        }
      }

      function pickFish() {
        var total = 0, key;
        for (key in RARITY) total += RARITY[key].weight;
        var r = Math.random() * total;
        var rarity = 'common';
        for (key in RARITY) {
          r -= RARITY[key].weight;
          if (r <= 0) { rarity = key; break; }
        }
        var pool = FISH.filter(function (f) { return f.rarity === rarity; });
        return pool[Math.floor(Math.random() * pool.length)];
      }

      function addRipple(x, y, maxR) {
        ripples.push({ x: x, y: y, t: 0, life: 0.9, max: maxR || 34 });
      }

      function toIdle() {
        state = 'idle';
        stateT = 0;
        fish = null;
        shadow.active = false;
        updateActionBtn();
      }

      function startCast() {
        state = 'casting';
        stateT = 0;
        bobber.fromX = ROD_TIP.x;
        bobber.fromY = ROD_TIP.y;
        bobber.tx = rand(196, 430);
        bobber.ty = rand(390, 520);
        bobber.x = ROD_TIP.x;
        bobber.y = ROD_TIP.y;
        shadow.active = false;
        updateActionBtn();
      }

      function startWaiting() {
        state = 'waiting';
        stateT = 0;
        fish = pickFish();
        waitT = rand(1.0, 2.9);
        addRipple(bobber.tx, bobber.ty, 30);
        // 물고기 그림자 접근
        shadow.active = true;
        shadow.dir = Math.random() < 0.5 ? 1 : -1;
        shadow.x = bobber.tx + shadow.dir * rand(130, 190);
        shadow.y = bobber.ty + rand(16, 40);
        updateActionBtn();
      }

      function startBite() {
        var rar = RARITY[fish.rarity];
        state = 'bite';
        stateT = 0;
        gauge.t = 0.12 + Math.random() * 0.4;
        gauge.width = rar.zone;
        gauge.speed = rar.speed;
        gauge.center = rand(gauge.width / 2 + 0.07, 1 - gauge.width / 2 - 0.07);
        gauge.pos = 0;
        addRipple(bobber.tx, bobber.ty, 46);
        addRipple(bobber.tx, bobber.ty, 30);
        showBanner('입질!!', 'boss', 0.75);
        updateActionBtn();
      }

      function failCatch(msg) {
        state = 'fail';
        stateT = 0;
        failMsg = msg;
        streak = 0;
        updateHud();
        shadow.active = false;
        showBanner('도망갔다!', 'boss', 1.0);
        updateActionBtn();
      }

      function catchFish(perfect) {
        var rar = RARITY[fish.rarity];
        var ratio = Math.pow(Math.random(), 0.65);
        var size = Math.round(fish.min + (fish.max - fish.min) * ratio);
        var streakNow = streak + 1;
        var pts = Math.round(fish.pts * (0.8 + 0.4 * ratio) * (perfect ? 1.5 : 1) * (1 + 0.1 * Math.min(streakNow - 1, 10)));
        streak = streakNow;
        score += pts;
        var entry = dex[fish.id] || { c: 0, m: 0 };
        var newDex = !dex[fish.id];
        entry.c += 1;
        if (size > entry.m) entry.m = size;
        dex[fish.id] = entry;
        Arcade.storage.set(DEX_KEY, dex);
        if (best === null || best === undefined || score > best) {
          best = score;
          Arcade.storage.set(BEST_KEY, best);
        }
        result = { fish: fish, size: size, ratio: ratio, pts: pts, perfect: perfect, newDex: newDex, rarity: rar };
        state = 'result';
        stateT = 0;
        addRipple(bobber.tx, bobber.ty, 52);
        addRipple(bobber.tx, bobber.ty, 34);
        shadow.active = false;
        updateHud();
        updateActionBtn();
      }

      function resolveBite() {
        var half = gauge.width / 2;
        var d = Math.abs(gauge.pos - gauge.center);
        if (d <= half) catchFish(d <= half * 0.35);
        else failCatch('아깝다! 타이밍이 조금 어긋났어요');
      }

      function doAction() {
        if (state === 'idle') { startCast(); return; }
        if (state === 'casting' || state === 'waiting') { failCatch('너무 성급했어요! 물고기가 도망갔어요'); return; }
        if (state === 'bite') { resolveBite(); return; }
        if (state === 'result' && stateT > 0.6) { toIdle(); return; }
        if (state === 'fail' && stateT > 0.5) { toIdle(); return; }
      }

      function update(dt) {
        var i;
        time += dt;

        if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) bannerEl.classList.remove('show'); }

        for (i = 0; i < clouds.length; i++) {
          clouds[i].x += clouds[i].v * dt;
          if (clouds[i].x > W + 90) clouds[i].x = -90;
        }
        for (i = 0; i < ambient.length; i++) {
          ambient[i].x += ambient[i].v * dt;
          if (ambient[i].v > 0 && ambient[i].x > W + 60) ambient[i].x = -60;
          if (ambient[i].v < 0 && ambient[i].x < -60) ambient[i].x = W + 60;
        }
        for (i = ripples.length - 1; i >= 0; i--) {
          ripples[i].t += dt;
          if (ripples[i].t > ripples[i].life) ripples.splice(i, 1);
        }

        stateT += dt;

        if (state === 'casting') {
          var k = Math.min(1, stateT / 0.62);
          bobber.x = lerp(bobber.fromX, bobber.tx, k);
          bobber.y = lerp(bobber.fromY, bobber.ty, k) - Math.sin(k * Math.PI) * 130;
          if (k >= 1) startWaiting();
        } else if (state === 'waiting') {
          bobber.x = bobber.tx;
          bobber.y = bobber.ty + Math.sin(time * 3.2) * 2;
          rippleT -= dt;
          if (rippleT <= 0) { rippleT = 0.7; addRipple(bobber.tx, bobber.ty, 26); }
          // 그림자가 찌 쪽으로
          var txx = bobber.tx + shadow.dir * 46 + Math.sin(time * 2.1) * 14;
          var tyy = bobber.ty + 24;
          shadow.x += (txx - shadow.x) * Math.min(1, dt * 1.5);
          shadow.y += (tyy - shadow.y) * Math.min(1, dt * 1.5);
          waitT -= dt;
          if (waitT <= 0) startBite();
        } else if (state === 'bite') {
          bobber.x = bobber.tx;
          bobber.y = bobber.ty + 8 + Math.sin(time * 26) * 2.5;
          rippleT -= dt;
          if (rippleT <= 0) { rippleT = 0.22; addRipple(bobber.tx, bobber.ty, 44); }
          shadow.x += (bobber.tx - shadow.x) * Math.min(1, dt * 5);
          shadow.y += (bobber.ty + 18 - shadow.y) * Math.min(1, dt * 5);

          gauge.t += dt * gauge.speed;
          var p = gauge.t % 2;
          gauge.pos = p < 1 ? p : 2 - p;
          if (stateT > 6.5) failCatch('시간이 너무 오래 걸렸어요! 물고기가 도망갔어요');
        } else if (state === 'result') {
          bobber.x = bobber.tx;
          bobber.y = bobber.ty + Math.sin(time * 3.2) * 2;
          if (stateT > 2.6) toIdle();
        } else if (state === 'fail') {
          bobber.x = bobber.tx;
          bobber.y = bobber.ty + Math.sin(time * 3.2) * 2;
          if (stateT > 1.25) toIdle();
        } else {
          // idle
          bobber.x = ROD_TIP.x + 4;
          bobber.y = ROD_TIP.y + 46 + Math.sin(time * 3) * 3;
        }
      }

      /* ── 그리기 ───────────────────────────────── */
      function drawCloud(c) {
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.scale(c.s, c.s);
        ctx.fillStyle = 'rgba(255,255,255,.92)';
        ctx.beginPath();
        ctx.arc(0, 0, 24, 0, Math.PI * 2);
        ctx.arc(24, 6, 18, 0, Math.PI * 2);
        ctx.arc(-24, 8, 16, 0, Math.PI * 2);
        ctx.arc(6, -12, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      function drawShadow(x, y, s, alpha) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#0c3d6e';
        ctx.beginPath();
        ctx.ellipse(x, y, 34 * s, 12 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        // 꼬리
        ctx.beginPath();
        ctx.moveTo(x - 30 * s, y);
        ctx.lineTo(x - 52 * s, y - 12 * s);
        ctx.lineTo(x - 48 * s, y + 10 * s);
        ctx.closePath();
        ctx.fill();
        // 눈
        ctx.fillStyle = 'rgba(255,255,255,.55)';
        ctx.beginPath(); ctx.arc(x + 18 * s, y - 2 * s, 2.4 * s, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      function drawScene() {
        var i;
        // 하늘
        var sky = ctx.createLinearGradient(0, 0, 0, WATER_Y);
        sky.addColorStop(0, '#57b6ff');
        sky.addColorStop(0.65, '#a8e0ff');
        sky.addColorStop(1, '#e6f8ff');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, WATER_Y + 2);

        // 해
        ctx.fillStyle = '#fff3a8';
        ctx.beginPath(); ctx.arc(402, 68, 40, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fffad6';
        ctx.beginPath(); ctx.arc(402, 68, 28, 0, Math.PI * 2); ctx.fill();

        // 구름
        for (i = 0; i < clouds.length; i++) drawCloud(clouds[i]);

        // 먼 산
        ctx.fillStyle = '#7fc78e';
        ctx.beginPath();
        ctx.moveTo(0, WATER_Y);
        ctx.lineTo(0, 262);
        ctx.quadraticCurveTo(70, 208, 140, 258);
        ctx.quadraticCurveTo(230, 220, 320, 268);
        ctx.quadraticCurveTo(390, 232, 480, 258);
        ctx.lineTo(480, WATER_Y);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#63b177';
        ctx.beginPath();
        ctx.moveTo(0, WATER_Y);
        ctx.lineTo(0, 282);
        ctx.quadraticCurveTo(120, 250, 220, 286);
        ctx.quadraticCurveTo(340, 258, 480, 284);
        ctx.lineTo(480, WATER_Y);
        ctx.closePath();
        ctx.fill();

        // 물
        var water = ctx.createLinearGradient(0, WATER_Y, 0, H);
        water.addColorStop(0, '#3ba0e6');
        water.addColorStop(0.5, '#2478c6');
        water.addColorStop(1, '#123f85');
        ctx.fillStyle = water;
        ctx.fillRect(0, WATER_Y, W, H - WATER_Y);

        // 수면 반짝임
        ctx.fillStyle = 'rgba(255,255,255,.5)';
        ctx.fillRect(0, WATER_Y, W, 3);
        // 물결
        ctx.strokeStyle = 'rgba(190,232,255,.35)';
        ctx.lineWidth = 2;
        for (i = 0; i < 12; i++) {
          var wy = WATER_Y + 22 + i * 27;
          var off = Math.sin(time * 1.3 + i * 0.9) * 16;
          ctx.beginPath();
          ctx.moveTo(-20 + off, wy);
          ctx.quadraticCurveTo(60 + off, wy - 5, 130 + off, wy);
          ctx.quadraticCurveTo(210 + off, wy + 5, 290 + off, wy);
          ctx.moveTo(300 - off, wy + 8);
          ctx.quadraticCurveTo(380 - off, wy + 3, 470 - off, wy + 8);
          ctx.stroke();
        }

        // 배경 물고기 그림자
        for (i = 0; i < ambient.length; i++) {
          var am = ambient[i];
          if (am.v < 0) {
            ctx.save(); ctx.translate(am.x, am.y); ctx.scale(-1, 1);
            drawShadow(0, 0, am.s, 0.2);
            ctx.restore();
          } else {
            drawShadow(am.x, am.y, am.s, 0.2);
          }
        }

        // 입질 중 물고기 그림자
        if (shadow.active) {
          if (shadow.dir > 0) drawShadow(shadow.x, shadow.y, 1.05, 0.34);
          else {
            ctx.save(); ctx.translate(shadow.x, shadow.y); ctx.scale(-1, 1);
            drawShadow(0, 0, 1.05, 0.34);
            ctx.restore();
          }
        }

        // 물결 링
        for (i = 0; i < ripples.length; i++) {
          var rp = ripples[i];
          var k = rp.t / rp.life;
          ctx.strokeStyle = 'rgba(255,255,255,' + (0.7 * (1 - k)).toFixed(2) + ')';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.ellipse(rp.x, rp.y, 8 + k * rp.max, 3 + k * rp.max * 0.34, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        // 나무 부두
        ctx.fillStyle = '#8a5a2b';
        ctx.fillRect(28, 540, 150, 14);
        ctx.fillStyle = '#b57a3c';
        for (i = 0; i < 5; i++) ctx.fillRect(30 + i * 29, 542, 26, 10);
        ctx.fillStyle = '#6b4420';
        ctx.fillRect(40, 554, 12, 60);
        ctx.fillRect(150, 554, 12, 60);
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#0c1240';
        ctx.strokeRect(28, 540, 150, 14);
        ctx.strokeRect(40, 554, 12, 60);
        ctx.strokeRect(150, 554, 12, 60);

        // 낚시꾼
        ctx.save();
        ctx.fillStyle = 'rgba(10,30,70,.25)';
        ctx.beginPath(); ctx.ellipse(100, 540, 30, 8, 0, 0, Math.PI * 2); ctx.fill();
        // 다리
        ctx.fillStyle = '#2b3a80';
        ctx.fillRect(88, 508, 10, 32);
        ctx.fillRect(104, 508, 10, 32);
        ctx.fillStyle = '#1c2258';
        ctx.fillRect(85, 532, 15, 8);
        ctx.fillRect(102, 532, 15, 8);
        // 몸통 (노란 셔츠 + 파란 멜빵)
        ctx.fillStyle = '#ffd43b';
        rr(ctx, 80, 464, 42, 48, 12); ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = '#0c1240'; ctx.stroke();
        ctx.fillStyle = '#3f6fe0';
        rr(ctx, 80, 484, 42, 28, 8); ctx.fill();
        ctx.fillRect(88, 466, 7, 22);
        ctx.fillRect(108, 466, 7, 22);
        // 머리
        ctx.fillStyle = '#f7cfa6';
        ctx.beginPath(); ctx.arc(101, 448, 18, 0, Math.PI * 2); ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = '#0c1240'; ctx.stroke();
        // 눈 · 입
        ctx.fillStyle = '#1c2258';
        ctx.beginPath(); ctx.arc(95, 447, 2.4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(108, 447, 2.4, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#8a3a2a'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(101, 453, 5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
        // 밀짚모자
        ctx.fillStyle = '#e9b85c';
        ctx.beginPath(); ctx.ellipse(101, 434, 32, 8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.lineWidth = 2.5; ctx.strokeStyle = '#0c1240'; ctx.stroke();
        ctx.beginPath(); ctx.ellipse(101, 426, 17, 12, 0, Math.PI, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ff5c7a';
        ctx.fillRect(84, 430, 34, 5);
        ctx.restore();

        // 낚싯줄
        ctx.strokeStyle = 'rgba(255,255,255,.85)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(ROD_TIP.x, ROD_TIP.y);
        var midX = (ROD_TIP.x + bobber.x) / 2;
        var midY = (ROD_TIP.y + bobber.y) / 2 + 26;
        ctx.quadraticCurveTo(midX, midY, bobber.x, bobber.y - 8);
        ctx.stroke();

        // 낚싯대
        ctx.strokeStyle = '#7a4a1e';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(132, 478);
        ctx.lineTo(ROD_TIP.x, ROD_TIP.y);
        ctx.stroke();
        ctx.strokeStyle = '#c98a3a';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(132, 474);
        ctx.lineTo(ROD_TIP.x, ROD_TIP.y - 3);
        ctx.stroke();
        ctx.lineCap = 'butt';
        // 팔
        ctx.strokeStyle = '#ffd43b';
        ctx.lineWidth = 10;
        ctx.beginPath(); ctx.moveTo(118, 478); ctx.lineTo(140, 474); ctx.stroke();
        ctx.strokeStyle = '#0c1240'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(118, 473); ctx.lineTo(140, 469); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(118, 483); ctx.lineTo(140, 479); ctx.stroke();
        ctx.fillStyle = '#f7cfa6';
        ctx.beginPath(); ctx.arc(142, 474, 6, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#0c1240'; ctx.lineWidth = 2; ctx.stroke();

        // 찌
        var bx = bobber.x, by = bobber.y;
        if (state !== 'idle' && state !== 'casting') {
          ctx.fillStyle = 'rgba(255,255,255,.35)';
          ctx.beginPath(); ctx.ellipse(bx, by + 10, 12, 4, 0, 0, Math.PI * 2); ctx.fill();
        }
        ctx.strokeStyle = '#0c1240'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(bx, by - 14); ctx.lineTo(bx, by - 6); ctx.stroke();
        ctx.fillStyle = '#ff4d5d';
        ctx.beginPath(); ctx.arc(bx, by - 2, 8, Math.PI, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(bx, by - 2, 8, 0, Math.PI); ctx.fill();
        ctx.beginPath(); ctx.arc(bx, by - 2, 8, 0, Math.PI * 2);
        ctx.lineWidth = 2; ctx.strokeStyle = '#0c1240'; ctx.stroke();
        ctx.fillStyle = '#ffe27a';
        ctx.beginPath(); ctx.arc(bx, by - 16, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.stroke();

        // 찌 주변 "!" 표시
        if (state === 'bite') {
          ctx.fillStyle = '#ff4d6d';
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 3;
          ctx.font = '900 30px ' + SANS;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.strokeText('❗', bx, by - 36 + Math.sin(time * 20) * 2);
          ctx.fillText('❗', bx, by - 36 + Math.sin(time * 20) * 2);
        } else if (state === 'waiting') {
          ctx.fillStyle = 'rgba(255,255,255,.85)';
          ctx.font = '900 13px ' + SANS;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('… 입질을 기다리는 중', W / 2, 614);
        }
      }

      function drawGauge() {
        var px = 60, py = 86, pw = 360, ph = 104;
        ctx.save();
        rr(ctx, px, py, pw, ph, 16);
        ctx.fillStyle = 'rgba(12,18,64,.92)';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#ffe27a';
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffe27a';
        ctx.font = '900 16px ' + SANS;
        ctx.fillText('입질! 지금 당기세요!', W / 2, py + 22);

        var barX = px + 24, barY = py + 42, barW = pw - 48, barH = 26;
        rr(ctx, barX, barY, barW, barH, 13);
        ctx.fillStyle = '#0a1030';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#7df3ff';
        ctx.stroke();

        // 목표 구간
        var z0 = gauge.center - gauge.width / 2;
        var z1 = gauge.center + gauge.width / 2;
        var zx = barX + z0 * barW, zw = (z1 - z0) * barW;
        var zg = ctx.createLinearGradient(zx, 0, zx + zw, 0);
        zg.addColorStop(0, '#4be08a');
        zg.addColorStop(0.5, '#ffe27a');
        zg.addColorStop(1, '#4be08a');
        rr(ctx, zx, barY + 2, zw, barH - 4, 9);
        ctx.fillStyle = zg;
        ctx.fill();
        // 완벽 구간 표시
        var pw2 = gauge.width * 0.35;
        var px0 = barX + (gauge.center - pw2 / 2) * barW;
        ctx.fillStyle = 'rgba(255,255,255,.85)';
        ctx.fillRect(px0, barY + 5, pw2 * barW, barH - 10);

        // 이동 표시
        var mx = barX + clamp(gauge.pos, 0, 1) * barW;
        ctx.fillStyle = '#ff4d6d';
        ctx.fillRect(mx - 3, barY - 6, 6, barH + 12);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(mx - 1.5, barY - 4, 3, barH + 8);
        ctx.beginPath(); ctx.arc(mx, barY - 7, 6, 0, Math.PI * 2);
        ctx.fillStyle = '#ff4d6d'; ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();

        ctx.fillStyle = '#d5defa';
        ctx.font = '800 11.5px ' + SANS;
        ctx.fillText('표시가 구간 안에 있을 때 Space · 당기기 버튼!', W / 2, py + ph - 14);
        ctx.restore();
      }

      function drawResult() {
        var r = result;
        var px = 44, py = 150, pw = 392, ph = 316;
        var rar = r.rarity;
        ctx.save();
        rr(ctx, px, py, pw, ph, 22);
        ctx.fillStyle = 'rgba(255,253,245,.97)';
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#1c2258';
        ctx.stroke();

        // 희귀도 리본
        rr(ctx, W / 2 - 56, py - 16, 112, 32, 16);
        ctx.fillStyle = rar.color;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#1c2258';
        ctx.stroke();
        ctx.fillStyle = (r.fish.rarity === 'epic') ? '#ffffff' : '#10174d';
        ctx.font = '900 14px ' + SANS;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(rar.label, W / 2, py + 1);

        // 희귀도 후광 + 물고기
        var bob = Math.sin(time * 3) * 4;
        var glow = ctx.createRadialGradient(W / 2, py + 86, 4, W / 2, py + 86, 64);
        glow.addColorStop(0, rar.color);
        glow.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.save();
        ctx.globalAlpha = 0.42;
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(W / 2, py + 86, 64, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.font = '700 78px ' + SANS;
        ctx.fillText(r.fish.emoji, W / 2, py + 86 + bob);
        if (r.newDex) {
          ctx.save();
          ctx.translate(W / 2 + 92, py + 62);
          ctx.rotate(-0.18);
          ctx.fillStyle = '#ff3fd8';
          rr(ctx, -34, -13, 68, 26, 8);
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.font = '900 13px ' + MONO;
          ctx.fillText('NEW!', 0, 1);
          ctx.restore();
        }

        // 이름 · 크기
        ctx.fillStyle = '#1c2258';
        ctx.font = '900 28px ' + SANS;
        ctx.fillText(r.fish.name, W / 2, py + 148);
        ctx.fillStyle = '#4a5488';
        ctx.font = '800 15px ' + SANS;
        ctx.fillText(r.size + ' cm  ·  최대 ' + r.fish.max + ' cm', W / 2, py + 176);

        // 점수
        ctx.fillStyle = r.perfect ? '#c2570c' : '#1c2258';
        ctx.font = '900 30px ' + MONO;
        ctx.fillText('+' + Arcade.fmtNumber(r.pts) + '점', W / 2, py + 220);
        if (r.perfect) {
          ctx.fillStyle = '#e07800';
          ctx.font = '900 15px ' + SANS;
          ctx.fillText('★ PERFECT! 1.5배 보너스 ★', W / 2, py + 246);
        }

        ctx.fillStyle = '#5f6ba0';
        ctx.font = '800 12.5px ' + SANS;
        ctx.fillText(stateT > 0.6 ? 'Space · 던지기 버튼으로 계속' : '도감에 기록하는 중…', W / 2, py + ph - 24);
        ctx.restore();
      }

      function drawIdleGuide() {
        ctx.save();
        var txt = state === 'idle' ? '🎣 Space · 던지기 버튼으로 낚싯대를 던지세요!' : failMsg;
        if (state === 'idle' || state === 'fail') {
          ctx.font = '900 14px ' + SANS;
          var tw = ctx.measureText(txt).width;
          var bw = tw + 36;
          rr(ctx, W / 2 - bw / 2, 596, bw, 34, 17);
          ctx.fillStyle = 'rgba(12,18,64,.82)';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = state === 'fail' ? '#ff8fa3' : '#ffe27a';
          ctx.stroke();
          ctx.fillStyle = state === 'fail' ? '#ffd7de' : '#ffe27a';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(txt, W / 2, 613);
        }
        ctx.restore();
      }

      function render() {
        drawScene();
        if (state === 'bite') drawGauge();
        if (state === 'result' && result) drawResult();
        drawIdleGuide();
      }

      /* ── 도감 ─────────────────────────────────── */
      function renderDex() {
        var caught = caughtCount();
        dexSubEl.textContent = '수집 ' + caught + ' / ' + FISH.length + '종 · 잡은 물고기는 최대 크기와 횟수가 기록돼요.';
        var html = '';
        for (var i = 0; i < FISH.length; i++) {
          var f = FISH[i];
          var rar = RARITY[f.rarity];
          var e = dex[f.id];
          if (e) {
            html += '<div class="fs-dex-card found" style="border-left-color:' + rar.color + '">' +
              '<span class="fs-dex-emoji" aria-hidden="true">' + f.emoji + '</span>' +
              '<div class="fs-dex-info"><b>' + f.name + '</b>' +
              '<small><span style="color:' + rar.ink + ';font-weight:900">' + rar.label + '</span> · 최대 ' + e.m + 'cm · ' + e.c + '회</small></div>' +
              '</div>';
          } else {
            html += '<div class="fs-dex-card unknown">' +
              '<span class="fs-dex-emoji" aria-hidden="true">❓</span>' +
              '<div class="fs-dex-info"><b>???</b>' +
              '<small><span style="color:' + rar.ink + ';font-weight:900">' + rar.label + '</span> · 아직 못 잡았어요</small></div>' +
              '</div>';
          }
        }
        dexGridEl.innerHTML = html;
      }

      dexOpenBtn.addEventListener('click', function () {
        renderDex();
        dexEl.hidden = false;
        dexOpenBtn.blur();
      }, { signal: ac.signal });
      dexCloseBtn.addEventListener('click', function () {
        dexEl.hidden = true;
        dexCloseBtn.blur();
      }, { signal: ac.signal });

      actionBtn.addEventListener('click', function () { doAction(); actionBtn.blur(); }, { signal: ac.signal });

      canvas.addEventListener('pointerdown', function (e) {
        if (state === 'result' || state === 'fail') return;
        e.preventDefault();
        doAction();
      }, { signal: ac.signal });

      window.addEventListener('keydown', function (e) {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          if (!e.repeat) doAction();
        }
      }, { signal: ac.signal });

      /* ── 루프 ─────────────────────────────────── */
      function frame(ts) {
        if (destroyed) return;
        if (!lastTs) lastTs = ts;
        var dt = Math.min(0.04, (ts - lastTs) / 1000);
        lastTs = ts;
        update(dt);
        render();
        rafId = window.requestAnimationFrame(frame);
      }

      updateHud();
      updateActionBtn();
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
