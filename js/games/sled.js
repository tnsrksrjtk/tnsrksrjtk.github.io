/* 동구 아케이드 — 게임 8: 강아지 썰매 (눈밭 질주 액션 러너 · 스테이지) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;

  var W = 480, H = 640;
  var BEST_KEY = 'best_sled';
  var TAU = Math.PI * 2;
  var MONO = 'ui-monospace, Menlo, Consolas, monospace';

  var HORIZON = 96;
  var DOG_Y = 540;
  var PERSP = 260;
  var X_MAX = 182;
  var METER = 0.05; // px → m
  var NAMES = ['나무', '바위', '눈덩이'];

  function rand(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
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

  Arcade.register({
    id: 'sled',
    title: '강아지 썰매',
    emoji: '🛷',
    theme: 'sled',
    tags: ['액션', '러너'],
    desc: '귀여운 강아지가 썰매를 타고 눈밭을 질주! 장애물을 피하고 뼈다귀와 선물을 모으세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    guide:
      '<h2>게임 방법</h2>' +
      '<ul>' +
        '<li>귀여운 강아지가 썰매를 타고 눈밭을 내려갑니다. <strong>좌우 이동</strong>으로 나무·바위·눈덩이를 피하고, <strong>점프</strong>로 바위와 눈덩이를 뛰어넘으세요.</li>' +
        '<li><strong>나무(🌲)</strong>는 높아서 뛰어넘을 수 없어요 — 좌우로 피해야 합니다. <strong>바위·눈덩이</strong>는 점프로 넘거나 옆으로 피할 수 있어요.</li>' +
        '<li>얼음길(파란 얼음판)에서는 미끄러져 방향 전환이 느려집니다.</li>' +
        '<li>🦴 뼈다귀(+100점), 🎁 선물(+300점)을 모으며 목표 거리만큼 달리면 <strong>STAGE CLEAR!</strong> 다음 스테이지는 더 빠르고 눈보라가 거세집니다.</li>' +
        '<li>장애물에 부딪히면 하트가 하나 줄고 잠시 느려집니다. 하트 3개가 모두 사라지면 게임 오버. 클리어할 때마다 하트 1개를 회복합니다.</li>' +
        '<li>PC: <span class="kbd">←→</span>/<span class="kbd">AD</span> 좌우 이동 · <span class="kbd">↑</span>/<span class="kbd">W</span>/<span class="kbd">Space</span> 점프. 모바일: ◀ ▶ 이동 · ⬆ 점프 버튼.</li>' +
      '</ul>' +
      '<p>점수는 최고 기록으로 내 브라우저에만 저장됩니다.</p>',

    mount: function (root) {
      root.innerHTML =
        '<div class="game-shell sl-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🛷 강아지 썰매</h1>' +
              '<p class="sub">귀여운 강아지와 함께 눈밭을 질주!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">점수</span><span class="val" id="sl-score">0</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="sl-best">0</span></div>' +
              '<div class="pill"><span class="lbl">스테이지</span><span class="val" id="sl-stage">1</span></div>' +
              '<div class="pill"><span class="lbl">거리</span><span class="val" id="sl-dist">0m</span></div>' +
              '<div class="pill"><span class="lbl">하트</span><span class="val rc-hearts" id="sl-hearts">♥♥♥</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="sl-root">' +
            '<div class="sl-stage-wrap">' +
              '<canvas class="sl-canvas" id="sl-canvas" width="480" height="640" role="img" aria-label="강아지 썰매 게임 화면"></canvas>' +
              '<div class="result-overlay" id="sl-overlay" role="dialog" aria-label="게임 결과">' +
                '<h3 id="sl-ovtitle">GAME OVER</h3>' +
                '<p id="sl-ovsub"></p>' +
                '<div class="new-record" id="sl-newrec" hidden>🏆 새 기록!</div>' +
                '<div class="big" id="sl-ovscore">0</div>' +
                '<div class="ov-actions"><button class="btn primary" type="button" id="sl-retry">다시 도전</button></div>' +
              '</div>' +
            '</div>' +
            '<div class="sl-controls">' +
              '<button class="pad-btn sl-move" type="button" id="sl-left" aria-label="왼쪽으로 이동">◀</button>' +
              '<button class="pad-btn sl-move" type="button" id="sl-right" aria-label="오른쪽으로 이동">▶</button>' +
              '<button class="btn accent sl-jump" type="button" id="sl-jump">⬆ 점프</button>' +
            '</div>' +
            '<p class="sl-hint">PC: <span class="kbd">←→</span>/<span class="kbd">AD</span> 이동 · <span class="kbd">↑</span>/<span class="kbd">W</span>/<span class="kbd">Space</span> 점프 · 모바일: ◀ ▶ · ⬆ 점프</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var canvas = $('sl-canvas');
      var ctx = canvas.getContext('2d');
      var overlay = $('sl-overlay');
      var ovTitle = $('sl-ovtitle');
      var ovSub = $('sl-ovsub');
      var ovScore = $('sl-ovscore');
      var ovNewRec = $('sl-newrec');
      var retryBtn = $('sl-retry');
      var scoreEl = $('sl-score');
      var bestEl = $('sl-best');
      var stageEl = $('sl-stage');
      var distEl = $('sl-dist');
      var heartsEl = $('sl-hearts');
      var jumpBtn = $('sl-jump');

      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);

      var storedBest = Number(Arcade.storage.get(BEST_KEY, 0)) || 0;
      var state;
      var destroyed = false;
      var rafId = 0;
      var lastTs = 0;
      var keys = { left: false, right: false };
      var ac = new AbortController();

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
          travel: 0,
          distance: 0,
          goal: 380,
          baseSpeed: 400,
          slowT: 0,
          spawnDist: 0,
          gapPx: 220,
          pineDist: 0,
          blizzard: 0,
          objects: [],
          pines: [],
          snow: [],
          particles: [],
          popups: [],
          banner: null, bannerT: 0,
          shake: 0, flash: 0,
          dog: { x: 0, vx: 0, z: 0, vz: 0, onIce: false },
          fxQueue: []
        };
      }

      function initSnow() {
        state.snow = [];
        for (var i = 0; i < 70; i++) {
          state.snow.push({ x: Math.random() * W, y: Math.random() * H, r: rand(1, 2.6), sp: rand(120, 260), drift: rand(-30, 30) });
        }
      }

      function startStage(n, fresh) {
        state.stage = n;
        state.phase = 'drive';
        state.phaseT = 0;
        state.travel = 0;
        state.distance = 0;
        state.goal = 380 + (n - 1) * 120;
        state.baseSpeed = 400 + (n - 1) * 55;
        state.slowT = 0;
        state.invuln = 1.3;
        state.spawnDist = 0;
        state.gapPx = 0.62 * state.baseSpeed;
        state.pineDist = 0;
        state.blizzard = Math.min(1, (n - 1) * 0.35);
        state.objects.length = 0;
        state.pines.length = 0;
        state.particles.length = 0;
        state.popups.length = 0;
        state.fxQueue.length = 0;
        state.dog.x = 0; state.dog.vx = 0; state.dog.z = 0; state.dog.vz = 0; state.dog.onIce = false;
        initSnow();
        // 초기 원경 나무 몇 그루
        for (var i = 0; i < 8; i++) {
          state.pines.push({ d: 200 + i * 230 + rand(-40, 40), side: i % 2 ? 1 : -1, x: rand(215, 300), s: rand(0.75, 1.15) });
        }
        state.banner = { text: 'STAGE ' + n, kind: 'stage', dur: 1.8 };
        state.bannerT = 0;
      }

      /* ── 효과 ───────────────────────────────────── */
      function addParticle(p) { if (state.particles.length < 200) state.particles.push(p); }
      function addPop(sx, sy, txt, color) {
        state.popups.push({ x: sx, y: sy, txt: txt, color: color || '#ffe9a8', life: 1.0, max: 1.0 });
      }
      function addSpark(x, y, color, n, sp) {
        n = n || 8; sp = sp || 150;
        for (var i = 0; i < n; i++) {
          var a = Math.random() * TAU, v = rand(sp * 0.3, sp);
          addParticle({ kind: 'spark', x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rand(1.5, 3.5), life: rand(0.25, 0.55), max: 0.55, color: color || '#ffffff' });
        }
      }
      function snowPuff(sx, sy) {
        for (var i = 0; i < 6; i++) {
          addParticle({ kind: 'puff', x: sx + rand(-12, 12), y: sy + rand(-4, 4), vx: rand(-70, 70), vy: rand(-110, -20), r: rand(3, 7), life: rand(0.3, 0.55), max: 0.55, color: 'rgba(255,255,255,.8)' });
        }
      }

      /* ── 스폰 ────────────────────────────────────── */
      function spawnWave() {
        var cols = [-150, -75, 0, 75, 150];
        var shuffled = cols.slice();
        for (var s = shuffled.length - 1; s > 0; s--) {
          var j = Math.floor(Math.random() * (s + 1));
          var tmp = shuffled[s]; shuffled[s] = shuffled[j]; shuffled[j] = tmp;
        }
        var n = Math.random() < 0.28 + state.stage * 0.06 ? 2 : 1;
        var used = [];
        var i;
        for (i = 0; i < n; i++) {
          var col = shuffled[i];
          var roll = Math.random();
          var type;
          if (roll < 0.30) type = 'tree';
          else if (roll < 0.58) type = 'rock';
          else if (roll < 0.86) type = 'snowball';
          else type = 'ice';
          if (type === 'ice') {
            state.objects.push({ type: 'ice', d: 1850 + rand(-80, 80), x: col + rand(-20, 20), r: 70, hit: true, seed: rand(0, TAU) });
          } else {
            var r = type === 'tree' ? 30 : 26;
            state.objects.push({ type: type, d: 1880 + rand(-90, 90), x: clamp(col + rand(-18, 18), -165, 165), r: r, hit: false, seed: rand(0, TAU) });
          }
          used.push(col);
        }
        // 아이템 줄 (장애물이 없는 칸)
        if (Math.random() < 0.78) {
          var freeCols = [];
          for (i = 0; i < cols.length; i++) if (used.indexOf(cols[i]) === -1) freeCols.push(cols[i]);
          if (freeCols.length) {
            var fc = freeCols[(Math.random() * freeCols.length) | 0];
            var kind = Math.random() < 0.22 ? 'gift' : 'bone';
            var count = kind === 'gift' ? 1 : 2;
            for (i = 0; i < count; i++) {
              state.objects.push({ type: kind, d: 1640 + i * 140 + rand(-20, 20), x: clamp(fc + rand(-12, 12), -160, 160), r: 20, hit: true, seed: rand(0, TAU) });
            }
          }
        }
      }

      function jump() {
        if (state.status !== 'playing' || state.phase !== 'drive') return;
        var dog = state.dog;
        if (dog.z <= 0) {
          dog.vz = 440;
          dog.z = 0.01;
          snowPuff(W / 2 + dog.x, DOG_Y + 16);
        }
      }

      function hitObstacle(o) {
        if (state.invuln > 0) return;
        state.hearts--;
        state.invuln = 1.8;
        state.slowT = 0.7;
        state.shake = 1;
        state.flash = 0.5;
        var sx = W / 2 + o.x, sy = DOG_Y - 30;
        addPop(sx, sy, '쾅! −1♥', '#ff8fa3');
        addSpark(sx, sy, '#ffc83d', 16, 240);
        if (state.hearts <= 0) gameOver('장애물에 부딪혔어요');
      }

      function gameOver(reason) {
        if (state.status === 'over') return;
        state.status = 'over';
        state.phase = 'over';
        var finalScore = Math.floor(state.score);
        state.score = finalScore;
        var isNew = false;
        if (finalScore > state.best) {
          state.best = finalScore;
          storedBest = finalScore;
          isNew = true;
          Arcade.storage.set(BEST_KEY, state.best);
        }
        ovTitle.textContent = 'GAME OVER';
        ovSub.textContent = reason + ' · 스테이지 ' + state.stage + ' 도달 (' + Math.floor(state.distance) + 'm)';
        ovScore.textContent = Arcade.fmtNumber(finalScore) + '점';
        ovNewRec.hidden = !isNew;
        overlay.classList.add('show');
        updateHud(true);
      }

      function stageClear() {
        if (state.phase !== 'drive') return;
        state.phase = 'clear';
        state.phaseT = 0;
        var bonus = 500 * state.stage;
        state.score += bonus;
        state.hearts = Math.min(state.maxHearts, state.hearts + 1);
        state.banner = { text: 'STAGE ' + state.stage + ' CLEAR!', kind: 'clear', dur: 2.6 };
        state.bannerT = 0;
        addPop(W / 2, H * 0.56, '완주 보너스 +' + Arcade.fmtNumber(bonus), '#34f5a5');
        state.invuln = 3;
      }

      function restart() {
        state = newState();
        overlay.classList.remove('show');
        startStage(1, true);
        updateHud(true);
      }

      /* ── 업데이트 ────────────────────────────────── */
      function update(dt) {
        state.time += dt;
        if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.6);
        if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 2.8);
        if (state.banner) {
          state.bannerT += dt;
          if (state.bannerT > (state.banner.dur || 1.8)) state.banner = null;
        }
        var i;
        for (i = state.particles.length - 1; i >= 0; i--) {
          var pt = state.particles[i];
          pt.life -= dt;
          if (pt.life <= 0) { state.particles.splice(i, 1); continue; }
          pt.x += pt.vx * dt; pt.y += pt.vy * dt;
          if (pt.kind === 'puff') { pt.r += 18 * dt; pt.vx *= Math.pow(0.2, dt); pt.vy *= Math.pow(0.2, dt); }
          else { pt.vx *= Math.pow(0.1, dt); pt.vy *= Math.pow(0.1, dt); }
        }
        for (i = state.popups.length - 1; i >= 0; i--) {
          var po = state.popups[i];
          po.life -= dt; po.y -= 28 * dt;
          if (po.life <= 0) state.popups.splice(i, 1);
        }
        // 눈송이 (화면 효과)
        for (i = 0; i < state.snow.length; i++) {
          var sn = state.snow[i];
          sn.y += (sn.sp * (0.6 + state.blizzard * 0.8)) * dt;
          sn.x += (sn.drift + state.dog.vx * -0.15) * dt;
          if (sn.y > H + 6) { sn.y = -6; sn.x = Math.random() * W; }
          if (sn.x < -6) sn.x = W + 6; else if (sn.x > W + 6) sn.x = -6;
        }

        if (state.status !== 'playing') return;

        if (state.phase === 'clear') {
          state.phaseT += dt;
          state.travel += state.baseSpeed * 0.5 * dt;
          for (i = state.objects.length - 1; i >= 0; i--) {
            var o = state.objects[i];
            o.d -= state.baseSpeed * 0.5 * dt;
            if (o.d < -280) state.objects.splice(i, 1);
          }
          if (state.phaseT > 2.5) startStage(state.stage + 1, false);
          return;
        }

        if (state.invuln > 0) state.invuln = Math.max(0, state.invuln - dt);
        if (state.slowT > 0) state.slowT = Math.max(0, state.slowT - dt);

        var speed = state.baseSpeed * (state.slowT > 0 ? 0.58 : 1);
        var dog = state.dog;

        // 얼음길 판정
        dog.onIce = false;
        for (i = 0; i < state.objects.length; i++) {
          var ic = state.objects[i];
          if (ic.type === 'ice' && Math.abs(ic.d) < 95 && Math.abs(ic.x - dog.x) < 105) { dog.onIce = true; break; }
        }

        // 이동
        var ax = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        if (ax) dog.vx += ax * 1900 * (dog.onIce ? 0.4 : 1) * dt;
        dog.vx *= Math.pow(dog.onIce ? 0.55 : 0.0008, dt);
        dog.vx = clamp(dog.vx, -335, 335);
        dog.x += dog.vx * dt;
        if (dog.x < -X_MAX) { dog.x = -X_MAX; dog.vx = 0; }
        if (dog.x > X_MAX) { dog.x = X_MAX; dog.vx = 0; }

        // 점프
        if (dog.z > 0) {
          dog.vz -= 1300 * dt;
          dog.z += dog.vz * dt;
          if (dog.z <= 0) {
            dog.z = 0; dog.vz = 0;
            snowPuff(W / 2 + dog.x, DOG_Y + 16);
          }
        }

        // 전진
        state.travel += speed * dt;
        state.distance = state.travel * METER;
        state.score += speed * dt * METER;

        // 스폰
        state.spawnDist += speed * dt;
        if (state.spawnDist >= state.gapPx) {
          state.spawnDist = 0;
          state.gapPx = Math.max(0.4, 0.62 - (state.stage - 1) * 0.03) * speed * rand(0.85, 1.18);
          spawnWave();
        }
        state.pineDist += speed * dt;
        if (state.pineDist > 150) {
          state.pineDist = 0;
          state.pines.push({ d: 1900 + rand(-60, 60), side: Math.random() < 0.5 ? 1 : -1, x: rand(215, 300), s: rand(0.75, 1.15) });
        }

        // 나무(사이드) 이동
        for (i = state.pines.length - 1; i >= 0; i--) {
          var pn = state.pines[i];
          pn.d -= speed * dt;
          if (pn.d < -260) state.pines.splice(i, 1);
        }

        // 오브젝트 이동 · 충돌
        for (i = state.objects.length - 1; i >= 0; i--) {
          var o = state.objects[i];
          o.d -= speed * dt * (o.type === 'snowball' ? 1.5 : 1);
          if (o.d < -300) { state.objects.splice(i, 1); continue; }
          if (o.type === 'ice') continue;

          if (o.type === 'bone' || o.type === 'gift') {
            if (Math.abs(o.d) < 46 && Math.abs(o.x - dog.x) < 38) {
              var pts = o.type === 'gift' ? 300 : 100;
              state.score += pts;
              var sx = W / 2 + o.x, sy = DOG_Y - 50 - dog.z;
              addPop(sx, sy, '+' + pts, o.type === 'gift' ? '#ff8df0' : '#ffe08a');
              addSpark(sx, sy, o.type === 'gift' ? '#ff8df0' : '#ffe08a', 8, 150);
              state.objects.splice(i, 1);
            }
            continue;
          }

          // 장애물 충돌
          if (state.invuln <= 0 && Math.abs(o.d) < o.r + 22 && Math.abs(o.x - dog.x) < o.r + 18) {
            var jumpable = (o.type === 'rock' || o.type === 'snowball');
            if (jumpable && dog.z > 32) continue; // 점프로 통과
            o.hit = true;
            hitObstacle(o);
            if (state.status !== 'playing') return;
            if (o.type === 'snowball') state.objects.splice(i, 1);
          }
        }

        // 썰매 눈보라 분사 파티클
        if (Math.random() < 0.5) {
          addParticle({ kind: 'puff', x: W / 2 + dog.x - 40 + rand(-8, 8), y: DOG_Y + 20, vx: rand(-80, -20), vy: rand(-30, 10), r: rand(2.5, 5), life: rand(0.25, 0.5), max: 0.5, color: 'rgba(255,255,255,.75)' });
        }

        if (state.distance >= state.goal) stageClear();
      }

      /* ── 그리기 ──────────────────────────────────── */
      function proj(d) {
        var k = 1 / (1 + d / PERSP);
        return { k: k, y: HORIZON + (DOG_Y - HORIZON) * k };
      }

      function drawBackground() {
        // 하늘
        var sky = ctx.createLinearGradient(0, 0, 0, HORIZON + 40);
        sky.addColorStop(0, '#0b1640');
        sky.addColorStop(0.55, '#27396f');
        sky.addColorStop(1, '#7d8fc7');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, HORIZON + 50);
        // 별
        for (var i = 0; i < 40; i++) {
          var sx = (i * 97.3 + 11) % W, sy = (i * 43.1 + 7) % (HORIZON - 20);
          var tw = 0.4 + 0.6 * Math.abs(Math.sin(state.time * 1.6 + i));
          ctx.fillStyle = 'rgba(220,235,255,' + (tw * 0.8) + ')';
          ctx.fillRect(sx, sy, 2, 2);
        }
        // 달
        ctx.fillStyle = 'rgba(240,240,210,.22)';
        ctx.beginPath(); ctx.arc(390, 46, 34, 0, TAU); ctx.fill();
        ctx.fillStyle = '#f4f1d0';
        ctx.beginPath(); ctx.arc(390, 46, 20, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(180,176,140,.5)';
        ctx.beginPath(); ctx.arc(384, 42, 4, 0, TAU); ctx.arc(396, 52, 5, 0, TAU); ctx.fill();

        // 먼 산
        var layers = [
          { c: '#3a4a7e', h: 46, off: 0.15 },
          { c: '#2a3764', h: 30, off: 0.35 }
        ];
        for (var l = 0; l < layers.length; l++) {
          var L = layers[l];
          ctx.fillStyle = L.c;
          ctx.beginPath();
          ctx.moveTo(0, HORIZON + 6);
          for (var x = 0; x <= W; x += 60) {
            var px = x + Math.sin((x + l * 90) * 0.02) * 20;
            var peak = HORIZON + 6 - L.h * (0.35 + 0.65 * Math.abs(Math.sin((x + l * 51) * 0.017)));
            ctx.lineTo(px, peak);
            // 봉우리 눈
          }
          ctx.lineTo(W, HORIZON + 6);
          ctx.closePath();
          ctx.fill();
        }
        // 눈 덮인 지면
        var g = ctx.createLinearGradient(0, HORIZON, 0, H);
        g.addColorStop(0, '#dfeaff');
        g.addColorStop(1, '#9fbbe6');
        ctx.fillStyle = g;
        ctx.fillRect(0, HORIZON, W, H - HORIZON);
        // 구름 지평선 글로우
        var hg = ctx.createLinearGradient(0, HORIZON - 24, 0, HORIZON + 20);
        hg.addColorStop(0, 'rgba(190,215,255,0)');
        hg.addColorStop(0.6, 'rgba(190,215,255,.45)');
        hg.addColorStop(1, 'rgba(190,215,255,0)');
        ctx.fillStyle = hg;
        ctx.fillRect(0, HORIZON - 24, W, 44);

        // 썰매길 (원근 사다리꼴)
        var edgeNear = 232, edgeFar = 8;
        ctx.fillStyle = '#eef5ff';
        ctx.beginPath();
        ctx.moveTo(W / 2 - edgeNear, H);
        ctx.lineTo(W / 2 + edgeNear, H);
        ctx.lineTo(W / 2 + edgeFar, HORIZON);
        ctx.lineTo(W / 2 - edgeFar, HORIZON);
        ctx.closePath();
        ctx.fill();
        // 길 가장자리 음영
        ctx.strokeStyle = 'rgba(150,180,225,.7)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(W / 2 - edgeNear, H); ctx.lineTo(W / 2 - edgeFar, HORIZON);
        ctx.moveTo(W / 2 + edgeNear, H); ctx.lineTo(W / 2 + edgeFar, HORIZON);
        ctx.stroke();
        // 썰매 자국 (원근감 있는 두 줄)
        ctx.strokeStyle = 'rgba(150,180,225,.45)';
        ctx.lineWidth = 3;
        for (var s = -1; s <= 1; s += 2) {
          ctx.beginPath();
          ctx.moveTo(W / 2 + s * 62, H);
          ctx.lineTo(W / 2 + s * 2, HORIZON);
          ctx.stroke();
        }
        // 속도감 스트라이프 (이동)
        ctx.strokeStyle = 'rgba(255,255,255,.55)';
        ctx.lineWidth = 2;
        for (var k = 0; k < 9; k++) {
          var t = ((k / 9 + (state.travel * 0.0007)) % 1);
          var y1 = HORIZON + (H - HORIZON) * (t * t);
          var y2 = HORIZON + (H - HORIZON) * ((t + 0.035) * (t + 0.035));
          var half = 12 + (y1 - HORIZON) * 0.55;
          ctx.globalAlpha = 0.25 + t * 0.35;
          ctx.beginPath(); ctx.moveTo(W / 2 - half, y1); ctx.lineTo(W / 2 - half * 0.94, y2); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(W / 2 + half, y1); ctx.lineTo(W / 2 + half * 0.94, y2); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      function drawSidePine(p) {
        var pr = proj(p.d);
        if (pr.k < 0.06) return;
        var x = W / 2 + p.side * p.x * pr.k;
        var s = pr.k * p.s * 1.1;
        if (x < -80 || x > W + 80) return;
        ctx.save();
        ctx.translate(x, pr.y);
        ctx.scale(s, s);
        ctx.fillStyle = '#4a3018';
        ctx.fillRect(-5, 0, 10, 26);
        ctx.fillStyle = '#1c5c46';
        ctx.beginPath(); ctx.moveTo(0, -96); ctx.lineTo(38, -28); ctx.lineTo(-38, -28); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(0, -64); ctx.lineTo(46, 2); ctx.lineTo(-46, 2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#f4f8ff';
        ctx.beginPath(); ctx.moveTo(0, -96); ctx.lineTo(17, -66); ctx.lineTo(0, -72); ctx.lineTo(-17, -66); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(0, -62); ctx.lineTo(22, -30); ctx.lineTo(0, -36); ctx.lineTo(-22, -30); ctx.closePath(); ctx.fill();
        ctx.restore();
      }

      function drawIce(o) {
        var pr = proj(o.d);
        if (pr.k < 0.05) return;
        var x = W / 2 + o.x * pr.k, y = pr.y;
        var w = 150 * pr.k, h = 58 * pr.k;
        ctx.save();
        ctx.globalAlpha = 0.88;
        var g = ctx.createLinearGradient(0, y - h, 0, y + h * 0.4);
        g.addColorStop(0, '#bfe9ff');
        g.addColorStop(1, '#6fb6ee');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(x, y, w * 0.5, h * 0.42, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.85)';
        ctx.lineWidth = Math.max(1, 2.5 * pr.k);
        ctx.beginPath(); ctx.ellipse(x, y, w * 0.42, h * 0.32, 0, 0, TAU); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.65)';
        ctx.beginPath();
        ctx.moveTo(x - w * 0.25, y - h * 0.1); ctx.lineTo(x - w * 0.05, y + h * 0.06);
        ctx.moveTo(x + w * 0.08, y - h * 0.14); ctx.lineTo(x + w * 0.22, y - h * 0.02);
        ctx.stroke();
        ctx.restore();
      }

      function drawTree(o) {
        var pr = proj(o.d);
        if (pr.k < 0.05) return;
        var x = W / 2 + o.x * pr.k, y = pr.y;
        var s = pr.k * 1.25;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(s, s);
        ctx.fillStyle = 'rgba(20,40,80,.28)';
        ctx.beginPath(); ctx.ellipse(0, 4, 34, 10, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#5a3a1a';
        ctx.fillRect(-6, -18, 12, 22);
        ctx.fillStyle = '#1f7a52';
        ctx.beginPath(); ctx.moveTo(0, -130); ctx.lineTo(36, -62); ctx.lineTo(-36, -62); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(0, -94); ctx.lineTo(44, -16); ctx.lineTo(-44, -16); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#f6faff';
        ctx.beginPath(); ctx.moveTo(0, -130); ctx.lineTo(16, -99); ctx.lineTo(0, -106); ctx.lineTo(-16, -99); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(0, -92); ctx.lineTo(20, -60); ctx.lineTo(0, -66); ctx.lineTo(-20, -60); ctx.closePath(); ctx.fill();
        ctx.restore();
      }

      function drawRock(o) {
        var pr = proj(o.d);
        if (pr.k < 0.05) return;
        var x = W / 2 + o.x * pr.k, y = pr.y;
        var s = pr.k * 1.15;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(s, s);
        ctx.fillStyle = 'rgba(20,40,80,.28)';
        ctx.beginPath(); ctx.ellipse(0, 2, 30, 9, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#6b7794';
        ctx.beginPath();
        ctx.moveTo(-30, 0); ctx.lineTo(-22, -26); ctx.lineTo(-4, -36); ctx.lineTo(18, -30); ctx.lineTo(30, -6); ctx.lineTo(24, 2);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#8693b2';
        ctx.beginPath(); ctx.moveTo(-22, -26); ctx.lineTo(-4, -36); ctx.lineTo(6, -20); ctx.lineTo(-10, -12); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#f6faff';
        ctx.beginPath(); ctx.moveTo(-18, -28); ctx.lineTo(-4, -37); ctx.lineTo(14, -31); ctx.lineTo(6, -22); ctx.lineTo(-8, -22); ctx.closePath(); ctx.fill();
        ctx.restore();
      }

      function drawSnowball(o) {
        var pr = proj(o.d);
        if (pr.k < 0.05) return;
        var x = W / 2 + o.x * pr.k, y = pr.y;
        var r = 27 * pr.k;
        ctx.save();
        ctx.fillStyle = 'rgba(20,40,80,.25)';
        ctx.beginPath(); ctx.ellipse(x, y + 2, r * 1.05, r * 0.36, 0, 0, TAU); ctx.fill();
        var g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.95, r * 0.15, x, y - r * 0.8, r * 1.25);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.6, '#dbe8fb');
        g.addColorStop(1, '#9fb8de');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y - r * 0.8, r, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(120,150,200,.5)';
        ctx.lineWidth = Math.max(1, 2 * pr.k);
        var rot = state.travel * 0.04 + o.seed;
        ctx.beginPath(); ctx.arc(x, y - r * 0.8, r * 0.72, rot, rot + 1.2); ctx.stroke();
        ctx.beginPath(); ctx.arc(x, y - r * 0.8, r * 0.72, rot + Math.PI, rot + Math.PI + 1.2); ctx.stroke();
        ctx.restore();
      }

      function drawBone(o) {
        var pr = proj(o.d);
        if (pr.k < 0.05) return;
        var x = W / 2 + o.x * pr.k, y = pr.y - Math.abs(Math.sin(state.time * 4 + o.seed)) * 8 * pr.k;
        var s = pr.k * 1.1;
        ctx.save();
        ctx.translate(x, y - 16 * s);
        ctx.scale(s, s);
        ctx.rotate(-0.35);
        ctx.fillStyle = '#fff2cf';
        ctx.strokeStyle = '#c9a25a';
        ctx.lineWidth = 2;
        rr(ctx, -14, -5, 28, 10, 5); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(-15, -5, 6, 0, TAU); ctx.arc(-15, 5, 6, 0, TAU);
        ctx.arc(15, -5, 6, 0, TAU); ctx.arc(15, 5, 6, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(-15, -5, 6, 0, TAU); ctx.stroke();
        ctx.beginPath(); ctx.arc(-15, 5, 6, 0, TAU); ctx.stroke();
        ctx.beginPath(); ctx.arc(15, -5, 6, 0, TAU); ctx.stroke();
        ctx.beginPath(); ctx.arc(15, 5, 6, 0, TAU); ctx.stroke();
        ctx.restore();
      }

      function drawGift(o) {
        var pr = proj(o.d);
        if (pr.k < 0.05) return;
        var x = W / 2 + o.x * pr.k, y = pr.y - Math.abs(Math.sin(state.time * 3.5 + o.seed)) * 8 * pr.k;
        var s = pr.k * 1.15;
        ctx.save();
        ctx.translate(x, y - 18 * s);
        ctx.scale(s, s);
        ctx.fillStyle = '#ff4d8d';
        rr(ctx, -18, -16, 36, 32, 4); ctx.fill();
        ctx.fillStyle = '#ffc83d';
        ctx.fillRect(-4, -16, 8, 32);
        ctx.fillRect(-18, -4, 36, 8);
        ctx.fillStyle = '#ffe27a';
        ctx.beginPath(); ctx.ellipse(-8, -19, 8, 5, -0.4, 0, TAU); ctx.ellipse(8, -19, 8, 5, 0.4, 0, TAU); ctx.fill();
        ctx.restore();
      }

      function drawDogSled(cx, groundY, jumpZ, steer) {
        // 그림자
        var sh = 1 - Math.min(0.45, jumpZ / 220);
        ctx.save();
        ctx.fillStyle = 'rgba(15,35,75,' + (0.32 * sh) + ')';
        ctx.beginPath(); ctx.ellipse(cx, groundY + 18, 54 * sh, 15 * sh, 0, 0, TAU); ctx.fill();
        ctx.restore();

        var y = groundY - jumpZ * 0.92;
        ctx.save();
        ctx.translate(cx, y);
        ctx.rotate(steer * 0.13);
        if (state.invuln > 0 && state.status === 'playing' && Math.floor(state.time * 16) % 2 === 0) ctx.globalAlpha = 0.55;

        // 썰매 날
        ctx.strokeStyle = '#c98a3a'; ctx.lineWidth = 7; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-48, 36); ctx.lineTo(42, 36); ctx.quadraticCurveTo(62, 36, 58, 18); ctx.stroke();
        ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(-40, 32); ctx.lineTo(40, 32); ctx.stroke();
        // 썰매 판
        var dg = ctx.createLinearGradient(0, 2, 0, 32);
        dg.addColorStop(0, '#f06a5a'); dg.addColorStop(1, '#96251f');
        ctx.fillStyle = dg;
        rr(ctx, -48, 2, 98, 24, 9); ctx.fill();
        ctx.strokeStyle = 'rgba(255,220,200,.65)'; ctx.lineWidth = 2;
        rr(ctx, -48, 2, 98, 24, 9); ctx.stroke();

        // 꼬리
        ctx.strokeStyle = '#d98f3a'; ctx.lineWidth = 9; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-26, -12); ctx.quadraticCurveTo(-46, -28, -30, -40); ctx.stroke();
        // 몸통
        var bg = ctx.createLinearGradient(0, -48, 0, 12);
        bg.addColorStop(0, '#ffd08a'); bg.addColorStop(1, '#d98f3a');
        ctx.fillStyle = bg;
        ctx.beginPath(); ctx.ellipse(-8, -16, 27, 30, -0.1, 0, TAU); ctx.fill();
        // 가슴 털
        ctx.fillStyle = '#fff3dc';
        ctx.beginPath(); ctx.ellipse(12, -12, 14, 20, 0.15, 0, TAU); ctx.fill();
        // 머리
        ctx.fillStyle = '#f2b45e';
        ctx.beginPath(); ctx.arc(22, -42, 22, 0, TAU); ctx.fill();
        // 귀
        ctx.fillStyle = '#d98f3a';
        ctx.beginPath(); ctx.moveTo(8, -58); ctx.lineTo(4, -82); ctx.lineTo(20, -64); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(34, -60); ctx.lineTo(44, -82); ctx.lineTo(46, -56); ctx.closePath(); ctx.fill();
        // 주둥이
        ctx.fillStyle = '#fff3dc';
        ctx.beginPath(); ctx.ellipse(38, -36, 15, 12, 0.1, 0, TAU); ctx.fill();
        ctx.fillStyle = '#1a1020';
        ctx.beginPath(); ctx.ellipse(50, -40, 4.5, 3.5, 0, 0, TAU); ctx.fill();
        // 혀
        ctx.fillStyle = '#ff6a7a';
        ctx.beginPath(); ctx.ellipse(42, -29, 4, 6, 0, 0, TAU); ctx.fill();
        // 눈
        ctx.fillStyle = '#1a1020';
        ctx.beginPath(); ctx.arc(28, -46, 3.4, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(29, -47, 1.2, 0, TAU); ctx.fill();
        // 목도리
        ctx.fillStyle = '#ff4d5d';
        rr(ctx, -2, -28, 30, 10, 5); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-2, -24); ctx.lineTo(-24, -12); ctx.lineTo(-10, -4); ctx.lineTo(2, -20); ctx.closePath(); ctx.fill();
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
          ctx.fillText(bn.text, W / 2, H * 0.34);
        } else {
          ctx.font = '900 36px ' + MONO;
          ctx.fillStyle = '#ffffff';
          ctx.shadowColor = '#22e3ff';
          ctx.shadowBlur = 18;
          ctx.fillText(bn.text, W / 2, H * 0.34);
          ctx.shadowBlur = 0;
          ctx.font = '900 13px ' + MONO;
          ctx.fillStyle = '#7df3ff';
          ctx.fillText('GOAL ' + Math.round(state.goal) + 'm', W / 2, H * 0.34 + 32);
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
        drawBackground();

        // 얼음길 (먼 것 → 가까운 것)
        var i;
        var sorted = state.objects.slice().sort(function (a, b) { return b.d - a.d; });
        var pines = state.pines.slice().sort(function (a, b) { return b.d - a.d; });

        // 사이드 소나무 (뒤쪽부터)
        for (i = 0; i < pines.length; i++) drawSidePine(pines[i]);

        // 얼음 (지면)
        for (i = 0; i < sorted.length; i++) if (sorted[i].type === 'ice') drawIce(sorted[i]);

        // 오브젝트 (먼 것 → 가까운 것)
        for (i = 0; i < sorted.length; i++) {
          var o = sorted[i];
          if (o.d < 60) continue; // 강아지 뒤/아래는 그리지 않음
          if (o.type === 'tree') drawTree(o);
          else if (o.type === 'rock') drawRock(o);
          else if (o.type === 'snowball') drawSnowball(o);
          else if (o.type === 'bone') drawBone(o);
          else if (o.type === 'gift') drawGift(o);
        }

        // 강아지 썰매
        var dog = state.dog;
        if (state.status === 'playing') {
          drawDogSled(W / 2 + dog.x, DOG_Y, dog.z, clamp(dog.vx / 335, -1, 1));
        }

        // 파티클
        for (i = 0; i < state.particles.length; i++) {
          var pt = state.particles[i];
          var kk = pt.life / pt.max;
          ctx.globalAlpha = Math.min(1, kk * 1.4);
          ctx.fillStyle = pt.color;
          ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r * (pt.kind === 'puff' ? 1.1 : 0.5 + kk * 0.7), 0, TAU); ctx.fill();
        }
        ctx.globalAlpha = 1;

        // 눈송이
        for (i = 0; i < state.snow.length; i++) {
          var sn = state.snow[i];
          ctx.fillStyle = 'rgba(255,255,255,' + (0.45 + (i % 3) * 0.15) + ')';
          ctx.beginPath(); ctx.arc(sn.x, sn.y, sn.r * (0.8 + state.blizzard * 0.5), 0, TAU); ctx.fill();
        }
        // 눈보라 줄무늬 (스테이지 2+)
        if (state.blizzard > 0.05) {
          ctx.strokeStyle = 'rgba(255,255,255,' + (0.12 + state.blizzard * 0.18) + ')';
          ctx.lineWidth = 2;
          for (var b = 0; b < 12; b++) {
            var bx = ((b * 137 + state.time * 620) % (W + 160)) - 80;
            var by = (b * 83 + state.time * 260) % H;
            ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - 36, by + 16); ctx.stroke();
          }
        }

        // 상단 진행 게이지
        var prog = clamp(state.distance / state.goal, 0, 1);
        ctx.save();
        ctx.fillStyle = 'rgba(6,10,22,.55)';
        rr(ctx, 16, 14, W - 32, 8, 4); ctx.fill();
        var pg = ctx.createLinearGradient(16, 0, W - 16, 0);
        pg.addColorStop(0, '#22e3ff'); pg.addColorStop(1, '#ffc83d');
        ctx.fillStyle = pg;
        rr(ctx, 16, 14, Math.max(6, (W - 32) * prog), 8, 4); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(16 + (W - 32) * prog, 18, 6, 0, TAU); ctx.fill();
        ctx.restore();

        // 팝업 텍스트
        ctx.save();
        ctx.font = '900 15px ' + MONO;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (i = 0; i < state.popups.length; i++) {
          var po = state.popups[i];
          ctx.globalAlpha = Math.min(1, po.life / 0.4);
          ctx.lineWidth = 4;
          ctx.strokeStyle = 'rgba(6,10,22,.85)';
          ctx.strokeText(po.txt, po.x, po.y);
          ctx.fillStyle = po.color;
          ctx.fillText(po.txt, po.x, po.y);
        }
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
        var distTxt = Math.min(Math.round(state.goal), Math.floor(state.distance)) + '/' + Math.round(state.goal) + 'm';
        if (force || distEl.textContent !== distTxt) distEl.textContent = distTxt;
        var hearts = '';
        for (var i = 0; i < state.maxHearts; i++) hearts += i < state.hearts ? '♥' : '♡';
        if (force || heartsEl.textContent !== hearts) heartsEl.textContent = hearts;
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
        else if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === ' ' || k === 'Spacebar') {
          e.preventDefault();
          if (!e.repeat) {
            if (state.status === 'over') restart();
            else jump();
          }
        }
        else if (k === 'Enter' && state.status === 'over') {
          restart();
        }
      }
      function onKeyUp(e) {
        var k = e.key;
        if (k === 'ArrowLeft' || k === 'a' || k === 'A') keys.left = false;
        else if (k === 'ArrowRight' || k === 'd' || k === 'D') keys.right = false;
      }
      window.addEventListener('keydown', onKeyDown, { signal: ac.signal });
      window.addEventListener('keyup', onKeyUp, { signal: ac.signal });
      window.addEventListener('blur', function () { keys.left = keys.right = false; }, { signal: ac.signal });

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
      bindHold($('sl-left'), 'left');
      bindHold($('sl-right'), 'right');
      jumpBtn.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        jump();
      }, { signal: ac.signal });
      jumpBtn.addEventListener('click', function (e) { e.preventDefault(); }, { signal: ac.signal });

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
