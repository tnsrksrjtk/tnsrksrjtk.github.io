/* 동구 아케이드 — 게임 2: 스트라이커 1945 (세로 스크롤 슈팅 · HTML5 Canvas) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;

  var W = 480, H = 640, BEST_KEY = 'best_shooter', TAU = Math.PI * 2;
  var WAVES_PER_STAGE = 2;
  var MONO = 'ui-monospace, Menlo, Consolas, monospace';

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

  /* ── 미리 그려 두는 스프라이트(글로우·구름) ───────── */
  function makeGlowSprite(size, inner, mid, outer) {
    var cv = document.createElement('canvas');
    cv.width = cv.height = size;
    var g = cv.getContext('2d');
    var c = size / 2;
    var gr = g.createRadialGradient(c, c, 0, c, c, c);
    gr.addColorStop(0, inner);
    gr.addColorStop(0.35, mid);
    gr.addColorStop(1, outer);
    g.fillStyle = gr;
    g.fillRect(0, 0, size, size);
    return cv;
  }

  function makeCloudSprite() {
    var cv = document.createElement('canvas');
    cv.width = 240; cv.height = 120;
    var g = cv.getContext('2d');
    var blobs = [
      [70, 70, 46], [120, 58, 58], [172, 72, 42], [96, 84, 40], [146, 82, 44]
    ];
    for (var i = 0; i < blobs.length; i++) {
      var b = blobs[i];
      var gr = g.createRadialGradient(b[0] - 8, b[1] - 10, 2, b[0], b[1], b[2]);
      gr.addColorStop(0, 'rgba(255,255,255,0.95)');
      gr.addColorStop(0.55, 'rgba(215,240,255,0.55)');
      gr.addColorStop(1, 'rgba(180,220,255,0)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(b[0], b[1], b[2], 0, TAU); g.fill();
    }
    return cv;
  }

  /* ── 적기 팔레트 ────────────────────────────────── */
  var EPAL = {
    scout: { hi: '#ffe0cc', mid: '#ff6a3d', dark: '#7c1f10', glow: 'rgba(255,176,61,.9)', canopy: '#2c0b07' },
    diver: { hi: '#d2f8ff', mid: '#2fa8e0', dark: '#0b3f6b', glow: 'rgba(79,216,255,.9)', canopy: '#062033' },
    gunner: { hi: '#f3dcff', mid: '#a65cf0', dark: '#3c146e', glow: 'rgba(196,107,255,.9)', canopy: '#1a0633' }
  };

  var ISLANDS = [
    { x: 92, y0: 40, rx: 72, ry: 46, sp: 20, seed: 3 },
    { x: 372, y0: 300, rx: 98, ry: 58, sp: 16, seed: 5 },
    { x: 150, y0: 560, rx: 62, ry: 40, sp: 24, seed: 7 },
    { x: 410, y0: 760, rx: 54, ry: 34, sp: 19, seed: 9 },
    { x: 250, y0: 900, rx: 120, ry: 64, sp: 13, seed: 11 }
  ];
  var CLOUDS_FAR = [
    { x: 60, y0: 0, s: 1.15, sp: 42, a: 0.2 },
    { x: 320, y0: 180, s: 0.9, sp: 48, a: 0.16 },
    { x: 160, y0: 420, s: 1.3, sp: 38, a: 0.18 },
    { x: 400, y0: 560, s: 1.0, sp: 44, a: 0.15 }
  ];
  var CLOUDS_NEAR = [
    { x: 90, y0: 60, s: 1.5, sp: 92, a: 0.1 },
    { x: 350, y0: 380, s: 1.8, sp: 100, a: 0.09 },
    { x: 200, y0: 620, s: 1.4, sp: 86, a: 0.1 }
  ];

  Arcade.register({
    id: 'shooter',
    title: '스트라이커 1945',
    emoji: '✈️',
    theme: 'shooter',
    tags: ['슈팅', '액션'],
    desc: '옛날 오락실 세로 슈팅! 자동 연사와 필살기로 적기 편대를 뚫고 보스를 격추하세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    guide:
      '<h2>게임 방법</h2>' +
      '<ul>' +
        '<li>전투기는 <strong>자동으로 연사</strong>합니다. 적을 맞히면 점수를 얻고, 가끔 아이템이 떨어집니다.</li>' +
        '<li><strong>P</strong>(파워)는 연사·탄 수를 강화하고, <strong>S</strong>(실드)는 공격을 한 번 막아 주며, <strong>B</strong>(폭탄)은 필살기를 하나 늘려 줍니다.</li>' +
        '<li><strong>필살기</strong>는 화면의 적탄을 모두 지우고 모든 적에게 큰 피해를 줍니다. 기체가 맞으면 목숨이 하나 줄어요.</li>' +
        '<li>매 스테이지는 <strong>2개 웨이브</strong>의 적기 편대를 뚫으면 <strong>보스전</strong>으로 이어집니다. 보스의 체력 바를 0으로 만들면 <strong>STAGE CLEAR</strong>! 다음 스테이지가 시작됩니다.</li>' +
        '<li>스테이지가 올라갈수록 적기·탄막이 빨라지고 보스의 체력도 높아집니다. HUD의 <strong>스테이지</strong> 표시(예: 1-1, 1-BOSS)로 진행을 확인하세요.</li>' +
        '<li>PC: <span class="kbd">←↑↓→</span> 또는 <span class="kbd">W</span><span class="kbd">A</span><span class="kbd">S</span><span class="kbd">D</span> 이동 · <span class="kbd">Space</span> 필살기. 모바일: 화면을 드래그해 이동하고 필살기 버튼을 누르세요.</li>' +
      '</ul>' +
      '<p>게임이 끝나면 점수가 최고 기록에 저장됩니다(내 브라우저에만).</p>',

    mount: function (root) {
      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>✈️ 스트라이커 1945</h1>' +
              '<p class="sub">옛날 오락실 세로 슈팅! 편대를 뚫고 보스를 격추하라!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">점수</span><span class="val" id="sh-score">0</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="sh-best">0</span></div>' +
              '<div class="pill"><span class="lbl">스테이지</span><span class="val" id="sh-stage">1-1</span></div>' +
              '<div class="pill"><span class="lbl">기체</span><span class="val" id="sh-lives">3</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="sh-root">' +
            '<div class="sh-stage-wrap">' +
              '<canvas class="sh-canvas" id="sh-canvas" width="480" height="640" role="img" aria-label="스트라이커 1945 게임 화면"></canvas>' +
              '<div class="result-overlay" id="sh-overlay" role="dialog" aria-label="게임 결과">' +
                '<h3 id="sh-ovtitle">GAME OVER</h3>' +
                '<p id="sh-ovsub"></p>' +
                '<div class="new-record" id="sh-newrec" hidden>🏆 새 기록!</div>' +
                '<div class="big" id="sh-ovscore">0</div>' +
                '<div class="ov-actions"><button class="btn primary" type="button" id="sh-retry">다시 도전</button></div>' +
              '</div>' +
            '</div>' +
            '<div class="sh-bar">' +
              '<div class="sh-meta"><span class="sh-label">파워</span><span class="sh-pips" id="sh-power">■□□</span></div>' +
              '<button class="btn accent sh-bomb" type="button" id="sh-bomb">💥 필살기 <span id="sh-bombn">2</span></button>' +
              '<div class="sh-meta"><span class="sh-label">실드</span><span class="sh-pips" id="sh-shield">OFF</span></div>' +
            '</div>' +
            '<p class="sh-hint">PC: <span class="kbd">←↑↓→</span>/<span class="kbd">WASD</span> 이동 · <span class="kbd">Space</span> 필살기 · 모바일: 게임 화면을 드래그해 이동</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var canvas = $('sh-canvas');
      var ctx = canvas.getContext('2d');
      var overlay = $('sh-overlay');
      var ovTitle = $('sh-ovtitle');
      var ovSub = $('sh-ovsub');
      var ovScore = $('sh-ovscore');
      var ovNewRec = $('sh-newrec');
      var retryBtn = $('sh-retry');
      var scoreEl = $('sh-score');
      var bestEl = $('sh-best');
      var stageEl = $('sh-stage');
      var livesEl = $('sh-lives');
      var powerEl = $('sh-power');
      var shieldEl = $('sh-shield');
      var bombBtn = $('sh-bomb');
      var bombNEl = $('sh-bombn');

      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);

      var sprBulletMag = makeGlowSprite(40, '#ffffff', 'rgba(255,90,230,.95)', 'rgba(255,63,216,0)');
      var sprBulletAmber = makeGlowSprite(40, '#ffffff', 'rgba(255,205,90,.95)', 'rgba(255,150,30,0)');
      var sprBulletCyan = makeGlowSprite(40, '#ffffff', 'rgba(120,240,255,.95)', 'rgba(34,227,255,0)');
      var sprCloud = makeCloudSprite();

      var storedBest = Arcade.storage.get(BEST_KEY, 0);
      var state;
      var destroyed = false;
      var rafId = 0;
      var lastTs = 0;
      var keys = {};
      var dragging = false;
      var lastPtr = { x: 0, y: 0 };
      var ac = new AbortController();

      function newState() {
        return {
          status: 'playing',
          time: 0, bgT: 0,
          score: 0, best: Number(storedBest) || 0,
          wave: 0, waveInStage: 0, waveBase: 0, stage: 1, phase: 'wave', stageClearT: 0,
          lives: 3, bombs: 2, power: 1, shield: 0,
          invuln: 1.2,
          player: { x: W / 2, y: H - 96, vx: 0, vy: 0, tilt: 0 },
          bullets: [], ebullets: [], enemies: [], powerups: [], particles: [], popups: [],
          boss: null, bossCount: 0,
          waveQueue: [], waveT: 0, waveClearT: 0,
          banner: null, bannerT: 0, cleared: false,
          shake: 0, flash: 0, fireT: 0,
          fxQueue: []
        };
      }

      /* ── 사운드 없음 · 효과 도우미 ─────────────── */
      function addPop(x, y, txt, color) {
        state.popups.push({ x: x, y: y, txt: txt, color: color || '#ffe9a8', life: 0.9, max: 0.9 });
      }

      function addParticle(p) { if (state.particles.length < 420) state.particles.push(p); }

      function explode(x, y, scale, colors) {
        colors = colors || ['#fff6c2', '#ffc83d', '#ff7a3d', '#ff3fd8'];
        addParticle({ kind: 'ring', x: x, y: y, r: 4 * scale, vr: 150 * scale, life: 0.36, max: 0.36, color: colors[1] });
        addParticle({ kind: 'flash', x: x, y: y, r: 26 * scale, life: 0.16, max: 0.16, color: '#fff3c4' });
        var n = Math.round(12 * scale); if (n > 26) n = 26;
        for (var i = 0; i < n; i++) {
          var a = Math.random() * TAU, sp = rand(60, 260) * scale;
          addParticle({
            kind: 'spark', x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
            r: rand(1.6, 4.2) * Math.min(1.5, scale), life: rand(0.28, 0.62), max: 0.62,
            color: colors[(Math.random() * colors.length) | 0]
          });
        }
        for (var j = 0; j < Math.round(4 * scale); j++) {
          addParticle({
            kind: 'smoke', x: x + rand(-10, 10), y: y + rand(-10, 10),
            vx: rand(-20, 20), vy: rand(-34, -6), r: rand(8, 16) * scale, vr: 22 * scale,
            life: rand(0.45, 0.8), max: 0.8
          });
        }
      }

      function burstBullets(x, y, list, color) {
        for (var i = 0; i < list.length; i++) {
          var b = list[i];
          addParticle({ kind: 'spark', x: b.x, y: b.y, vx: rand(-30, 30), vy: rand(-30, 30), r: 2.4, life: 0.3, max: 0.3, color: color || '#7df3ff' });
        }
      }

      /* ── 웨이브 구성 ──────────────────────────── */
      function pushEnemy(e) { state.enemies.push(e); }

      function spawnScout(x, y, targetY, phase) {
        var wave = state.wave;
        pushEnemy({
          kind: 'scout', x: x, y: y, baseX: x, targetY: targetY,
          hp: 2, maxHp: 2, r: 15, t: 0, phase: phase || rand(0, TAU),
          fireT: rand(1.1, 2.2), fireInt: Math.max(1.4, 2.8 - wave * 0.06),
          dir: rand(0, 1) < 0.5 ? -1 : 1,
          hitFlash: 0, score: 100, dead: false
        });
      }

      function spawnFormation(cx, wave) {
        var dx = 44, dy = 30;
        spawnScout(cx, -34, 84, rand(0, TAU));
        for (var side = -1; side <= 1; side += 2) {
          spawnScout(clamp(cx + side * dx, 30, W - 30), -34 - dy, 84 + 12, rand(0, TAU));
          spawnScout(clamp(cx + side * dx * 2, 30, W - 30), -34 - dy * 2, 84 + 24, rand(0, TAU));
        }
      }

      function spawnDiver(wave, side) {
        var x = side > 0 ? W + 34 : -34;
        var y = rand(40, 150);
        var vx = -side * (150 + Math.random() * 55 + wave * 4);
        var vy = 135 + Math.random() * 45 + wave * 3;
        pushEnemy({
          kind: 'diver', x: x, y: y, vx: vx, vy: vy,
          hp: 2, maxHp: 2, r: 14, t: 0, phase: rand(0, TAU),
          fireT: 0.7, fired: false, hitFlash: 0, score: 150, dead: false
        });
      }

      function spawnGunner(wave, side) {
        var x = side > 0 ? W - 74 : 74;
        pushEnemy({
          kind: 'gunner', x: x, y: -44, vx: (side > 0 ? -1 : 1) * (48 + wave * 2), vy: 78,
          targetY: 96 + rand(0, 36), hp: 6 + Math.min(8, wave), maxHp: 6 + Math.min(8, wave),
          r: 23, t: 0, phase: rand(0, TAU), fireT: 1.7,
          fireInt: Math.max(1.3, 2.3 - wave * 0.04),
          entered: false, hitFlash: 0, score: 250, dead: false
        });
      }

      function spawnBoss(idx) {
        var hp = 90 + (idx - 1) * 70;
        var b = {
          kind: 'boss', isBoss: true, x: W / 2, y: -120, r: 52,
          hp: hp, maxHp: hp, t: 0, dir: idx % 2 ? -1 : 1,
          fireT: 2.2, volley: 0, minionT: 4.5, entered: false,
          hitFlash: 0, phase: 0, score: 1500 * idx, dead: false
        };
        state.boss = b;
        pushEnemy(b);
        state.banner = { text: 'WARNING!! BOSS', kind: 'boss', dur: 2.2 };
        state.bannerT = 0;
      }

      function buildWave(n) {
        var q = [];
        var push = function (t, fn) { q.push({ t: t, fn: fn }); };
        var t = 0.5;
        var forms = n >= 4 ? 3 : 2;
        for (var f = 0; f < forms; f++) {
          (function (delay) {
            var cx = 100 + Math.random() * (W - 200);
            push(delay, function () { spawnFormation(cx, n); });
          })(t);
          t += 2.0;
        }
        if (n >= 2) {
          var divers = 3 + Math.min(5, n);
          for (var d = 0; d < divers; d++) {
            (function (k) {
              push(1.2 + k * 0.55, function () { spawnDiver(n, k % 2 ? 1 : -1); });
            })(d);
          }
        }
        if (n >= 2) {
          var gunners = n >= 5 ? 2 : 1;
          for (var g = 0; g < gunners; g++) {
            (function (k) { push(2.4 + k * 2.6, function () { spawnGunner(n, k % 2 ? 1 : -1); }); })(g);
          }
        }
        return q;
      }

      function startStage(st) {
        state.stage = st;
        state.waveBase = (st - 1) * WAVES_PER_STAGE;
        state.waveInStage = 0;
        state.phase = 'wave';
        state.stageClearT = 0;
        state.cleared = false;
        state.waveClearT = 0;
        state.banner = { text: 'STAGE ' + st, kind: 'stage', dur: 1.9 };
        state.bannerT = 0;
        startNextWave(true);
      }

      function startNextWave(first) {
        state.waveInStage++;
        state.wave = state.waveBase + state.waveInStage;
        state.waveT = first ? -1.3 : -0.5;
        state.waveClearT = 0;
        state.cleared = false;
        state.waveQueue = buildWave(state.wave);
        if (!first) {
          state.banner = { text: 'WAVE ' + state.waveInStage + '/' + WAVES_PER_STAGE, kind: 'wave', dur: 1.25 };
          state.bannerT = 0;
        }
      }

      function beginBoss() {
        state.phase = 'boss';
        spawnBoss(state.stage);
      }

      function stageClear() {
        state.phase = 'clear';
        state.stageClearT = 0;
        state.waveQueue = [];
        state.banner = { text: 'STAGE CLEAR!', kind: 'clear', dur: 2.8 };
        state.bannerT = 0;
        // 남은 잡몹 정리
        for (var i = 0; i < state.enemies.length; i++) {
          var e = state.enemies[i];
          if (e.dead) continue;
          e.dead = true;
          explode(e.x, e.y, 0.9);
        }
        var bonus = 500 * state.stage;
        state.score += bonus;
        addPop(state.player.x, state.player.y - 34, 'STAGE ' + state.stage + ' CLEAR +' + bonus, '#34f5a5');
      }

      /* ── 아이템 · 적 탄 ───────────────────────── */
      function dropPowerup(x, y, kind) {
        state.powerups.push({ x: x, y: y, vy: 58, kind: kind, t: rand(0, TAU), r: 17 });
      }

      function dropRandom(x, y) {
        var roll = Math.random();
        if (roll < 0.42) dropPowerup(x, y, 'P');
        else if (roll < 0.78) dropPowerup(x, y, 'S');
        else dropPowerup(x, y, 'B');
      }

      function eBullet(x, y, ang, speed, color, r) {
        state.ebullets.push({ x: x, y: y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, r: r || 5, color: color || 'mag' });
      }

      function aimAt(x, y) {
        var p = state.player;
        return Math.atan2(p.y - y, p.x - x);
      }

      /* ── 피격 처리 ─────────────────────────────── */
      function damageEnemy(e, dmg) {
        if (e.dead) return;
        e.hp -= dmg;
        e.hitFlash = 0.09;
        if (e.hp <= 0) {
          e.dead = true;
          state.score += e.score;
          if (e.isBoss) {
            var bx = e.x, by = e.y;
            addPop(bx, by - 20, '+' + Arcade.fmtNumber(e.score), '#ffe9a8');
            state.shake = 1.2;
            state.flash = 0.9;
            burstBullets(0, 0, state.ebullets, '#ff9bea');
            state.ebullets.length = 0;
            for (var k = 0; k < 6; k++) {
              (function (kk) {
                state.fxQueue.push({
                  t: kk * 0.11,
                  fn: function () {
                    explode(bx + rand(-70, 70), by + rand(-40, 40), rand(1.1, 2.0));
                    state.shake = Math.max(state.shake, 0.5);
                  }
                });
              })(k);
            }
            dropPowerup(bx - 34, by, 'P');
            dropPowerup(bx, by, 'S');
            dropPowerup(bx + 34, by, 'B');
            if (state.boss === e) state.boss = null;
            state.bossCount++;
            stageClear();
          } else {
            explode(e.x, e.y, e.kind === 'gunner' ? 1.25 : 0.85,
              e.kind === 'gunner' ? ['#fff3c4', '#c46bff', '#ff3fd8', '#ffc83d'] : ['#fff6c2', '#ffc83d', '#ff7a3d', '#ff3fd8']);
            addPop(e.x, e.y - 14, '+' + e.score, '#ffe9a8');
            if (e.kind === 'gunner' || Math.random() < 0.13) dropRandom(e.x, e.y);
          }
        }
      }

      function hitPlayer() {
        if (state.status !== 'playing' || state.invuln > 0) return;
        var p = state.player;
        if (state.shield > 0) {
          state.shield--;
          state.invuln = 1.2;
          explode(p.x, p.y, 0.8, ['#ffffff', '#7df3ff', '#22e3ff']);
          addPop(p.x, p.y - 28, '실드!', '#7df3ff');
          state.shake = Math.max(state.shake, 0.6);
          return;
        }
        state.lives--;
        state.invuln = 2.4;
        state.power = Math.max(1, state.power - 1);
        explode(p.x, p.y, 1.5, ['#ffffff', '#7df3ff', '#ffc83d', '#ff7a3d']);
        addPop(p.x, p.y - 30, '피격!', '#ff8fa3');
        state.shake = 1;
        state.flash = 0.55;
        // 가까운 적탄 정리
        for (var i = state.ebullets.length - 1; i >= 0; i--) {
          var b = state.ebullets[i];
          if ((b.x - p.x) * (b.x - p.x) + (b.y - p.y) * (b.y - p.y) < 130 * 130) {
            addParticle({ kind: 'spark', x: b.x, y: b.y, vx: rand(-40, 40), vy: rand(-40, 40), r: 2.2, life: 0.28, max: 0.28, color: '#ff9bea' });
            state.ebullets.splice(i, 1);
          }
        }
        if (state.lives <= 0) gameOver();
      }

      function useBomb() {
        if (state.status !== 'playing' || state.bombs <= 0) return;
        state.bombs--;
        state.flash = 1;
        state.shake = 1.1;
        state.invuln = Math.max(state.invuln, 1.0);
        burstBullets(0, 0, state.ebullets, '#ff9bea');
        state.ebullets.length = 0;
        var list = state.enemies.slice();
        for (var i = 0; i < list.length; i++) {
          var e = list[i];
          if (e.dead) continue;
          explode(e.x, e.y, 0.6, ['#ffffff', '#7df3ff', '#ff3fd8']);
          damageEnemy(e, e.isBoss ? 30 : 14);
        }
        addPop(state.player.x, state.player.y - 40, '필살기!', '#ff9bea');
      }

      function applyPowerup(kind) {
        var p = state.player;
        if (kind === 'P') {
          if (state.power < 3) { state.power++; addPop(p.x, p.y - 30, '파워 업!', '#ffc83d'); }
          else { state.score += 300; addPop(p.x, p.y - 30, '+300', '#ffc83d'); }
          state.fireT = Math.min(state.fireT, 0.05);
        } else if (kind === 'S') {
          if (state.shield < 2) { state.shield++; addPop(p.x, p.y - 30, '실드 +1', '#7df3ff'); }
          else { state.score += 200; addPop(p.x, p.y - 30, '+200', '#7df3ff'); }
        } else {
          if (state.bombs < 4) { state.bombs++; addPop(p.x, p.y - 30, '폭탄 +1', '#ff9bea'); }
          else { state.score += 200; addPop(p.x, p.y - 30, '+200', '#ff9bea'); }
        }
      }

      function gameOver() {
        state.status = 'over';
        var isNew = false;
        if (state.score > state.best) {
          state.best = state.score;
          storedBest = state.score;
          isNew = true;
          Arcade.storage.set(BEST_KEY, state.best);
        }
        ovTitle.textContent = 'GAME OVER';
        ovSub.textContent = '스테이지 ' + state.stage + ' 도달 · 격추 점수';
        ovScore.textContent = Arcade.fmtNumber(state.score) + '점';
        ovNewRec.hidden = !isNew;
        overlay.classList.add('show');
        updateHud(true);
      }

      function restart() {
        state = newState();
        overlay.classList.remove('show');
        startStage(1);
        state.player.x = W / 2;
        state.player.y = H - 96;
        updateHud(true);
      }

      /* ── 업데이트 ─────────────────────────────── */
      function firePlayer() {
        var p = state.player;
        var pw = state.power;
        var interval = pw === 1 ? 0.15 : pw === 2 ? 0.125 : 0.105;
        state.fireT = interval;
        var spd = 640;
        if (pw === 1) {
          state.bullets.push({ x: p.x, y: p.y - 24, vx: 0, vy: -spd, dmg: 1.1, r: 4 });
        } else if (pw === 2) {
          state.bullets.push({ x: p.x - 8, y: p.y - 22, vx: 0, vy: -spd, dmg: 1.1, r: 4 });
          state.bullets.push({ x: p.x + 8, y: p.y - 22, vx: 0, vy: -spd, dmg: 1.1, r: 4 });
        } else {
          state.bullets.push({ x: p.x, y: p.y - 26, vx: 0, vy: -spd, dmg: 1.25, r: 4 });
          state.bullets.push({ x: p.x - 10, y: p.y - 16, vx: -90, vy: -spd * 0.96, dmg: 1.0, r: 3.5 });
          state.bullets.push({ x: p.x + 10, y: p.y - 16, vx: 90, vy: -spd * 0.96, dmg: 1.0, r: 3.5 });
        }
      }

      function update(dt) {
        state.time += dt;
        state.bgT += dt;
        if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.6);
        if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 2.8);
        if (state.banner) {
          state.bannerT += dt;
          if (state.bannerT > (state.banner.dur || 1.9)) state.banner = null;
        }
        // 지연 효과
        for (var f = state.fxQueue.length - 1; f >= 0; f--) {
          var fx = state.fxQueue[f];
          fx.t -= dt;
          if (fx.t <= 0) { state.fxQueue.splice(f, 1); try { fx.fn(); } catch (err) {} }
        }
        if (state.status !== 'playing') {
          updateParticles(dt);
          return;
        }

        var p = state.player;
        var px = p.x, py = p.y;
        // ── 이동 (키보드 + 드래그) ──
        var ax = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        var ay = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
        if (ax || ay) {
          var len = Math.hypot(ax, ay) || 1;
          var tvx = ax / len * 290, tvy = ay / len * 290;
          p.vx += (tvx - p.vx) * Math.min(1, dt * 14);
          p.vy += (tvy - p.vy) * Math.min(1, dt * 14);
        } else {
          p.vx *= Math.pow(0.0005, dt);
          p.vy *= Math.pow(0.0005, dt);
        }
        p.x = clamp(p.x + p.vx * dt, 18, W - 18);
        p.y = clamp(p.y + p.vy * dt, 64, H - 30);
        p.tilt += (clamp(p.vx / 290, -1, 1) * 0.32 - p.tilt) * Math.min(1, dt * 12);
        if (state.invuln > 0) state.invuln = Math.max(0, state.invuln - dt);

        // 자동 연사
        state.fireT -= dt;
        if (state.fireT <= 0) firePlayer();

        // ── 스테이지 · 웨이브 스폰 ──
        if (state.phase === 'wave') {
          state.waveT += dt;
          while (state.waveQueue.length && state.waveQueue[0].t <= state.waveT) {
            var item = state.waveQueue.shift();
            item.fn();
          }
        } else if (state.phase === 'clear') {
          state.stageClearT += dt;
          state.invuln = Math.max(state.invuln, 1.0);
          if (state.stageClearT > 2.8) startStage(state.stage + 1);
        }

        // ── 아군 탄 ──
        for (var i = state.bullets.length - 1; i >= 0; i--) {
          var b = state.bullets[i];
          b.x += b.vx * dt; b.y += b.vy * dt;
          if (b.y < -24 || b.x < -24 || b.x > W + 24) { state.bullets.splice(i, 1); continue; }
          for (var j = 0; j < state.enemies.length; j++) {
            var en = state.enemies[j];
            if (en.dead) continue;
            var rr2 = en.r * (en.isBoss ? 0.95 : 0.92) + b.r;
            if ((en.x - b.x) * (en.x - b.x) + (en.y - b.y) * (en.y - b.y) < rr2 * rr2) {
              addParticle({ kind: 'spark', x: b.x, y: b.y, vx: rand(-30, 30), vy: rand(-10, 50), r: 2, life: 0.18, max: 0.18, color: '#bff8ff' });
              damageEnemy(en, b.dmg);
              state.bullets.splice(i, 1);
              break;
            }
          }
        }

        // ── 적기 ──
        for (var k = state.enemies.length - 1; k >= 0; k--) {
          var e = state.enemies[k];
          if (e.dead) { state.enemies.splice(k, 1); if (state.boss === e) state.boss = null; continue; }
          e.t += dt;
          if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
          px = state.player.x; py = state.player.y;

          if (e.kind === 'scout') {
            if (e.y < e.targetY) {
              e.y += 105 * dt;
            } else {
              e.hold = (e.hold || 0) + dt;
              if (e.hold < 6) {
                e.y += 10 * dt;
                e.x = clamp(e.baseX + Math.sin(e.t * 1.7 + e.phase) * 24 + e.dir * e.t * 6, 20, W - 20);
              } else {
                // 대형을 오래 지키면 아래로 돌진해 화면을 벗어난다
                e.y += (70 + (e.hold - 6) * 50) * dt;
                e.x = clamp(e.baseX + Math.sin(e.t * 1.7 + e.phase) * 24, 20, W - 20);
              }
            }
            e.fireT -= dt;
            if (e.fireT <= 0 && e.y > 12 && e.y < H - 80 && (e.hold || 0) < 6) {
              eBullet(e.x, e.y + 14, aimAt(e.x, e.y), 150 + state.wave * 4, 'mag', 4.6);
              e.fireT = e.fireInt + Math.random() * 0.8;
            }
            if (e.y > H + 40) { state.enemies.splice(k, 1); continue; }
          } else if (e.kind === 'diver') {
            e.x += e.vx * dt;
            e.y += e.vy * dt + Math.sin(e.t * 6 + e.phase) * 18 * dt;
            if (!e.fired && e.t > 0.55 && e.x > 30 && e.x < W - 30 && e.y < H - 160) {
              e.fired = true;
              eBullet(e.x, e.y, aimAt(e.x, e.y), 160 + state.wave * 4, 'amber', 4.6);
            }
            if (e.x < -70 || e.x > W + 70 || e.y > H + 60) { state.enemies.splice(k, 1); continue; }
          } else if (e.kind === 'gunner') {
            if (!e.entered) {
              e.y += e.vy * dt;
              if (e.y >= e.targetY) { e.y = e.targetY; e.entered = true; }
            } else {
              e.x += e.vx * dt;
              e.y = e.targetY + Math.sin(e.t * 1.4) * 10;
              if (e.x < 60) { e.x = 60; e.vx = Math.abs(e.vx); }
              if (e.x > W - 60) { e.x = W - 60; e.vx = -Math.abs(e.vx); }
            }
            e.fireT -= dt;
            if (e.fireT <= 0 && e.entered) {
              var base = aimAt(e.x, e.y);
              for (var s = -1; s <= 1; s++) eBullet(e.x, e.y + 18, base + s * 0.26, 150 + state.wave * 4, 'mag', 5);
              e.fireT = e.fireInt + Math.random() * 0.5;
            }
          } else if (e.kind === 'boss') {
            if (!e.entered) {
              e.y += 74 * dt;
              if (e.y >= 132) { e.y = 132; e.entered = true; }
            } else {
              e.x += e.dir * (52 + Math.min(40, e.phase * 5)) * dt;
              if (e.x < 92) { e.x = 92; e.dir = 1; }
              if (e.x > W - 92) { e.x = W - 92; e.dir = -1; }
              e.y = 132 + Math.sin(e.t * 1.6) * 10;
              e.fireT -= dt;
              var rage = e.hp < e.maxHp * 0.5;
              var bspd = (state.stage - 1) * 8;
              if (rage) e.phase = Math.min(4, e.phase + dt * 0.5);
              if (e.fireT <= 0) {
                e.volley++;
                var v = e.volley % 3;
                if (v === 1) {
                  for (var a = -2; a <= 2; a++) eBullet(e.x, e.y + 46, Math.PI / 2 + a * 0.22, 155 + e.phase * 8 + bspd, 'amber', 5.4);
                } else if (v === 2) {
                  var ba = aimAt(e.x, e.y + 30);
                  for (var a2 = -1; a2 <= 1; a2++) eBullet(e.x, e.y + 46, ba + a2 * 0.12, 235 + bspd, 'mag', 5);
                } else {
                  var cnt = (rage ? 14 : 10) + Math.min(4, state.stage - 1);
                  var off = rand(0, TAU);
                  for (var a3 = 0; a3 < cnt; a3++) eBullet(e.x, e.y, off + a3 / cnt * TAU, 130 + e.phase * 8 + bspd, 'mag', 5.4);
                }
                e.fireT = (rage ? 0.95 : 1.25) + Math.random() * 0.25;
              }
              if (rage) {
                e.minionT -= dt;
                if (e.minionT <= 0) {
                  e.minionT = 5.5;
                  spawnScout(e.x - 90, -30, 86, rand(0, TAU));
                  spawnScout(e.x + 90, -30, 86, rand(0, TAU));
                }
              }
            }
          }

          // 적기 몸통 충돌
          var hitR = e.r * 0.74 + 9;
          if (state.invuln <= 0 && (e.x - px) * (e.x - px) + (e.y - py) * (e.y - py) < hitR * hitR) {
            if (!e.isBoss) damageEnemy(e, 99);
            hitPlayer();
          }
        }

        // ── 적 탄 ──
        for (var m = state.ebullets.length - 1; m >= 0; m--) {
          var eb = state.ebullets[m];
          eb.x += eb.vx * dt; eb.y += eb.vy * dt;
          if (eb.x < -20 || eb.x > W + 20 || eb.y < -20 || eb.y > H + 20) { state.ebullets.splice(m, 1); continue; }
          var pr = (state.shield > 0 ? 15 : 8) + eb.r * 0.4;
          if ((eb.x - px) * (eb.x - px) + (eb.y - py) * (eb.y - py) < pr * pr) {
            state.ebullets.splice(m, 1);
            hitPlayer();
          }
        }

        // ── 아이템 ──
        for (var q = state.powerups.length - 1; q >= 0; q--) {
          var pu = state.powerups[q];
          pu.y += pu.vy * dt;
          pu.t += dt;
          if (pu.y > H + 30) { state.powerups.splice(q, 1); continue; }
          if ((pu.x - px) * (pu.x - px) + (pu.y - py) * (pu.y - py) < 28 * 28) {
            applyPowerup(pu.kind);
            state.powerups.splice(q, 1);
          }
        }

        updateParticles(dt);

        // ── 웨이브 · 스테이지 진행 판정 ──
        if (state.phase === 'wave' && state.waveQueue.length === 0 && state.enemies.length === 0 && state.status === 'playing') {
          state.waveClearT += dt;
          if (!state.cleared && state.waveClearT > 0.3) {
            state.cleared = true;
            var bonus = 50 * state.wave;
            state.score += bonus;
            addPop(state.player.x, state.player.y - 30, '웨이브 클리어 +' + bonus, '#34f5a5');
          }
          if (state.waveClearT > 1.1) {
            if (state.waveInStage < WAVES_PER_STAGE) startNextWave(false);
            else beginBoss();
          }
        } else if (state.phase === 'wave') {
          state.waveClearT = 0;
        }
      }

      function updateParticles(dt) {
        var arr = state.particles;
        for (var i = arr.length - 1; i >= 0; i--) {
          var p = arr[i];
          p.life -= dt;
          if (p.life <= 0) { arr.splice(i, 1); continue; }
          if (p.kind === 'spark') {
            p.x += p.vx * dt; p.y += p.vy * dt;
            p.vx *= Math.pow(0.12, dt); p.vy = p.vy * Math.pow(0.12, dt) + 70 * dt;
          } else if (p.kind === 'ring') {
            p.r += p.vr * dt;
          } else if (p.kind === 'smoke') {
            p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
          }
        }
        var pops = state.popups;
        for (var j = pops.length - 1; j >= 0; j--) {
          var t = pops[j];
          t.life -= dt;
          t.y -= 34 * dt;
          if (t.life <= 0) pops.splice(j, 1);
        }
      }

      /* ── 그리기: 배경 (다층 패럴랙스) ───────────── */
      function drawSea(ctx) {
        var g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#0c4863');
        g.addColorStop(0.45, '#083350');
        g.addColorStop(1, '#051d33');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);

        // 햇빛 물결
        ctx.save();
        ctx.globalAlpha = 0.07;
        ctx.fillStyle = '#bff8ff';
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(150, 0); ctx.lineTo(300, H); ctx.lineTo(120, H); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(260, 0); ctx.lineTo(330, 0); ctx.lineTo(470, H); ctx.lineTo(380, H); ctx.closePath(); ctx.fill();
        ctx.restore();

        // 반짝이는 파도 줄
        ctx.save();
        ctx.lineWidth = 2;
        for (var i = 0; i < 8; i++) {
          var y = ((i * 100 + state.bgT * 54) % (H + 140)) - 70;
          ctx.strokeStyle = 'rgba(125,243,255,0.09)';
          ctx.beginPath();
          for (var x = 0; x <= W; x += 24) {
            var yy = y + Math.sin(x * 0.021 + i * 1.3 + state.bgT * 0.9) * 6;
            if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
          }
          ctx.stroke();
        }
        // 물결 반짝임
        for (var k = 0; k < 30; k++) {
          var gx = (k * 151 + k * k * 17) % W;
          var gy = ((k * 83 + state.bgT * 68) % (H + 60)) - 30;
          ctx.strokeStyle = 'rgba(190,245,255,' + (0.1 + (k % 3) * 0.04) + ')';
          ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + 12, gy); ctx.stroke();
        }
        ctx.restore();
      }

      function drawIslands(ctx) {
        for (var i = 0; i < ISLANDS.length; i++) {
          var isl = ISLANDS[i];
          var span = H + 380;
          var y = ((isl.y0 + state.bgT * isl.sp) % span) - 190;
          var x = isl.x, rx = isl.rx, ry = isl.ry;
          // 물그림자
          ctx.fillStyle = 'rgba(0,0,0,0.3)';
          ctx.beginPath(); ctx.ellipse(x + 6, y + ry * 0.62, rx * 1.06, ry * 0.52, 0, 0, TAU); ctx.fill();
          // 절벽
          ctx.fillStyle = '#6f5d3f';
          ctx.beginPath(); ctx.ellipse(x, y + 10, rx, ry, 0, 0, TAU); ctx.fill();
          // 모래사장
          ctx.fillStyle = '#e3d195';
          ctx.beginPath(); ctx.ellipse(x, y + 4, rx, ry, 0, 0, TAU); ctx.fill();
          // 육지
          var lg = ctx.createLinearGradient(0, y - ry, 0, y + ry);
          lg.addColorStop(0, '#52d78f');
          lg.addColorStop(0.55, '#2a9c73');
          lg.addColorStop(1, '#16624f');
          ctx.fillStyle = lg;
          ctx.beginPath(); ctx.ellipse(x, y, rx * 0.84, ry * 0.8, 0, 0, TAU); ctx.fill();
          // 하이라이트
          ctx.strokeStyle = 'rgba(225,255,235,0.4)';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(x, y, rx * 0.84, ry * 0.8, 0, Math.PI * 1.05, Math.PI * 1.7); ctx.stroke();
          // 숲
          ctx.fillStyle = 'rgba(10,70,52,0.55)';
          for (var t = 0; t < 3; t++) {
            var a = isl.seed + t * 2.1;
            var tx = x + Math.cos(a) * rx * 0.38;
            var ty = y + Math.sin(a) * ry * 0.3;
            ctx.beginPath(); ctx.arc(tx, ty, Math.max(5, rx * 0.11), 0, TAU); ctx.fill();
          }
        }
      }

      function drawCloudLayer(ctx, list, offset) {
        for (var i = 0; i < list.length; i++) {
          var c = list[i];
          var span = H + 260;
          var y = ((c.y0 + state.bgT * c.sp + offset) % span) - 150;
          ctx.globalAlpha = c.a;
          ctx.drawImage(sprCloud, c.x - 120 * c.s, y - 60 * c.s, 240 * c.s, 120 * c.s);
        }
        ctx.globalAlpha = 1;
      }

      /* ── 그리기: 그림자 (고도감) ───────────────── */
      function drawShadow(ctx, x, y, rx, ry, alpha) {
        var g = ctx.createRadialGradient(0, 0, rx * 0.15, 0, 0, rx);
        g.addColorStop(0, 'rgba(0,0,0,' + alpha + ')');
        g.addColorStop(0.7, 'rgba(0,0,0,' + (alpha * 0.55) + ')');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(1, ry / rx);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, rx, 0, TAU); ctx.fill();
        ctx.restore();
      }

      function drawShadows(ctx) {
        drawShadow(ctx, state.player.x + 12 + state.player.tilt * 14, state.player.y + 36, 26, 11, 0.34);
        for (var i = 0; i < state.enemies.length; i++) {
          var e = state.enemies[i];
          if (e.isBoss) drawShadow(ctx, e.x + 16, e.y + 48, 92, 30, 0.32);
          else drawShadow(ctx, e.x + 10, e.y + 30, e.r * 1.25, e.r * 0.5, 0.28);
        }
      }

      /* ── 그리기: 아군기 ────────────────────────── */
      function drawPlayer(ctx, p, t) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.tilt);
        if (state.invuln > 0 && Math.floor(t * 16) % 2 === 0) ctx.globalAlpha = 0.4;

        // 엔진 불꽃
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        var fl = 20 + Math.sin(t * 38) * 5;
        var eg = ctx.createLinearGradient(0, 18, 0, 30 + fl);
        eg.addColorStop(0, 'rgba(170,248,255,0.95)');
        eg.addColorStop(0.45, 'rgba(40,180,255,0.75)');
        eg.addColorStop(1, 'rgba(30,90,255,0)');
        ctx.fillStyle = eg;
        ctx.beginPath(); ctx.moveTo(-6, 18); ctx.lineTo(0, 30 + fl); ctx.lineTo(6, 18); ctx.closePath(); ctx.fill();
        ctx.restore();

        // 양쪽 날개
        for (var s = -1; s <= 1; s += 2) {
          ctx.save();
          ctx.scale(s, 1);
          var wg = ctx.createLinearGradient(4, 0, 27, 0);
          wg.addColorStop(0, '#7cc4ea');
          wg.addColorStop(0.55, '#3578a8');
          wg.addColorStop(1, '#173a5e');
          ctx.fillStyle = wg;
          ctx.strokeStyle = 'rgba(205,242,255,0.7)';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(4, -4);
          ctx.lineTo(26, 12);
          ctx.lineTo(24, 20);
          ctx.lineTo(8, 13);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
          // 꼬리 날개
          ctx.fillStyle = '#1c4a76';
          ctx.beginPath(); ctx.moveTo(6, 14); ctx.lineTo(14, 25); ctx.lineTo(6, 22); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.restore();
        }

        // 동체 (메탈릭 그라데이션)
        var fg = ctx.createLinearGradient(-10, 0, 10, 0);
        fg.addColorStop(0, '#173d63');
        fg.addColorStop(0.32, '#6fb7e0');
        fg.addColorStop(0.5, '#eefdff');
        fg.addColorStop(0.68, '#4e97c8');
        fg.addColorStop(1, '#143556');
        ctx.fillStyle = fg;
        ctx.strokeStyle = 'rgba(215,245,255,0.6)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, -27);
        ctx.quadraticCurveTo(9, -13, 10, 8);
        ctx.lineTo(7, 22);
        ctx.lineTo(-7, 22);
        ctx.lineTo(-10, 8);
        ctx.quadraticCurveTo(-9, -13, 0, -27);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        // 패널 라인
        ctx.strokeStyle = 'rgba(12,44,74,0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(-6, 12); ctx.lineTo(6, 12); ctx.moveTo(-8, 2); ctx.lineTo(8, 2); ctx.stroke();

        // 조종석
        var cg = ctx.createRadialGradient(-1.6, -12, 1, 0, -9, 9);
        cg.addColorStop(0, '#e6fdff');
        cg.addColorStop(0.45, '#3f9ad6');
        cg.addColorStop(1, '#082b4f');
        ctx.fillStyle = cg;
        ctx.beginPath(); ctx.ellipse(0, -9, 4.6, 8, 0, 0, TAU); ctx.fill();

        // 실드 링
        if (state.shield > 0) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = 'rgba(125,243,255,' + (0.55 + Math.sin(t * 6) * 0.2) + ')';
          ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.arc(0, 0, 27 + Math.sin(t * 5) * 1.5, 0, TAU); ctx.stroke();
          if (state.shield > 1) {
            ctx.strokeStyle = 'rgba(255,200,61,0.5)';
            ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.arc(0, 0, 32, 0, TAU); ctx.stroke();
          }
          ctx.restore();
        }
        ctx.restore();
      }

      /* ── 그리기: 적기 ──────────────────────────── */
      function drawEnemy(ctx, e, t) {
        if (e.isBoss) { drawBoss(ctx, e, t); return; }
        var pal = EPAL[e.kind] || EPAL.scout;
        var r = e.r;
        ctx.save();
        ctx.translate(e.x, e.y);
        var ang;
        if (e.kind === 'diver') ang = Math.atan2(e.vy, e.vx) + Math.PI / 2;
        else ang = Math.PI + Math.sin(t * 2.2 + e.phase) * 0.08 * (e.dir || 1);
        ctx.rotate(ang);

        // 엔진 불꽃
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        var fl = r * 0.8 + Math.sin(t * 36 + e.phase) * r * 0.16;
        var gg = ctx.createLinearGradient(0, r * 0.6, 0, r * 0.6 + fl);
        gg.addColorStop(0, pal.glow);
        gg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = gg;
        ctx.beginPath(); ctx.moveTo(-r * 0.26, r * 0.6); ctx.lineTo(0, r * 0.6 + fl); ctx.lineTo(r * 0.26, r * 0.6); ctx.closePath(); ctx.fill();
        ctx.restore();

        // 날개
        for (var s = -1; s <= 1; s += 2) {
          ctx.save();
          ctx.scale(s, 1);
          var wg = ctx.createLinearGradient(r * 0.25, 0, r * 1.3, r * 0.6);
          wg.addColorStop(0, pal.mid);
          wg.addColorStop(0.6, pal.mid);
          wg.addColorStop(1, pal.dark);
          ctx.fillStyle = wg;
          ctx.strokeStyle = 'rgba(235,248,255,0.6)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(r * 0.26, -r * 0.2);
          ctx.lineTo(r * 1.28, r * 0.4);
          ctx.lineTo(r * 1.05, r * 0.82);
          ctx.lineTo(r * 0.3, r * 0.52);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
          if (e.kind === 'gunner') {
            ctx.fillStyle = pal.dark;
            ctx.beginPath(); ctx.ellipse(r * 0.82, r * 0.22, r * 0.22, r * 0.5, 0, 0, TAU); ctx.fill();
          }
          ctx.restore();
        }

        // 동체
        var fg = ctx.createLinearGradient(-r * 0.45, 0, r * 0.45, 0);
        fg.addColorStop(0, pal.dark);
        fg.addColorStop(0.33, pal.mid);
        fg.addColorStop(0.5, pal.hi);
        fg.addColorStop(0.67, pal.mid);
        fg.addColorStop(1, pal.dark);
        ctx.fillStyle = fg;
        ctx.strokeStyle = 'rgba(235,248,255,0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.06);
        ctx.quadraticCurveTo(r * 0.42, -r * 0.35, r * 0.4, r * 0.3);
        ctx.lineTo(r * 0.27, r * 0.72);
        ctx.lineTo(-r * 0.27, r * 0.72);
        ctx.lineTo(-r * 0.4, r * 0.3);
        ctx.quadraticCurveTo(-r * 0.42, -r * 0.35, 0, -r * 1.06);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        // 꼬리 날개 · 조종석
        ctx.fillStyle = pal.dark;
        ctx.beginPath(); ctx.moveTo(-r * 0.12, r * 0.42); ctx.lineTo(0, r * 0.94); ctx.lineTo(r * 0.12, r * 0.42); ctx.closePath(); ctx.fill();

        var cg = ctx.createRadialGradient(-r * 0.08, -r * 0.26, 1, 0, -r * 0.16, r * 0.36);
        cg.addColorStop(0, '#ffffff');
        cg.addColorStop(0.35, pal.glow);
        cg.addColorStop(1, pal.canopy);
        ctx.fillStyle = cg;
        ctx.beginPath(); ctx.ellipse(0, -r * 0.16, r * 0.2, r * 0.34, 0, 0, TAU); ctx.fill();

        if (e.hitFlash > 0) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = Math.min(1, e.hitFlash * 12);
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(0, 0, r * 1.15, 0, TAU); ctx.fill();
        }
        ctx.restore();

        // 체력 바 (약해진 적만)
        if (e.hp < e.maxHp) {
          var bw = Math.max(26, r * 2.1), bh = 4;
          var bx = e.x - bw / 2, by = e.y - r - 10;
          ctx.fillStyle = 'rgba(6,10,22,0.7)';
          rr(ctx, bx - 1.5, by - 1.5, bw + 3, bh + 3, 3); ctx.fill();
          var ratio = Math.max(0, e.hp / e.maxHp);
          ctx.fillStyle = ratio > 0.5 ? '#34f5a5' : ratio > 0.25 ? '#ffc83d' : '#ff4d6d';
          rr(ctx, bx, by, Math.max(2, bw * ratio), bh, 2); ctx.fill();
        }
      }

      function drawBoss(ctx, b, t) {
        var r = b.r;
        ctx.save();
        ctx.translate(b.x, b.y + Math.sin(t * 3) * 2);

        // 엔진 글로우
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (var s = -1; s <= 1; s += 2) {
          var gx = s * r * 0.95, gy = -r * 0.28;
          var gg = ctx.createRadialGradient(gx, gy, 2, gx, gy, r * 0.95);
          gg.addColorStop(0, 'rgba(255,200,100,0.85)');
          gg.addColorStop(0.5, 'rgba(255,90,50,0.35)');
          gg.addColorStop(1, 'rgba(255,0,0,0)');
          ctx.fillStyle = gg;
          ctx.beginPath(); ctx.arc(gx, gy, r * 0.95, 0, TAU); ctx.fill();
        }
        ctx.restore();

        // 날개
        for (var w = -1; w <= 1; w += 2) {
          ctx.save();
          ctx.scale(w, 1);
          var wg = ctx.createLinearGradient(0, -r * 0.5, r * 1.9, r * 0.6);
          wg.addColorStop(0, '#8a9ccb');
          wg.addColorStop(0.5, '#3a4a7a');
          wg.addColorStop(1, '#141c36');
          ctx.fillStyle = wg;
          ctx.strokeStyle = 'rgba(205,228,255,0.55)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(r * 0.35, -r * 0.25);
          ctx.lineTo(r * 1.95, r * 0.15);
          ctx.lineTo(r * 1.8, r * 0.62);
          ctx.lineTo(r * 0.5, r * 0.55);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.restore();
        }

        // 중앙 동체
        var hg = ctx.createLinearGradient(-r * 0.75, 0, r * 0.75, 0);
        hg.addColorStop(0, '#16203e');
        hg.addColorStop(0.3, '#5b6ea8');
        hg.addColorStop(0.5, '#e3ecff');
        hg.addColorStop(0.72, '#5b6ea8');
        hg.addColorStop(1, '#141c36');
        ctx.fillStyle = hg;
        ctx.strokeStyle = 'rgba(210,232,255,0.6)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, r * 1.28);
        ctx.quadraticCurveTo(r * 0.6, r * 0.55, r * 0.72, -r * 0.25);
        ctx.lineTo(r * 0.5, -r * 0.85);
        ctx.lineTo(-r * 0.5, -r * 0.85);
        ctx.lineTo(-r * 0.72, -r * 0.25);
        ctx.quadraticCurveTo(-r * 0.6, r * 0.55, 0, r * 1.28);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        ctx.strokeStyle = 'rgba(10,16,36,0.55)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-r * 0.5, -r * 0.2); ctx.lineTo(r * 0.5, -r * 0.2);
        ctx.moveTo(-r * 0.42, r * 0.25); ctx.lineTo(r * 0.42, r * 0.25);
        ctx.stroke();

        // 코어
        var pulse = 0.78 + Math.sin(t * 6) * 0.22;
        var cg = ctx.createRadialGradient(0, r * 0.05, 1, 0, r * 0.05, r * 0.48 * pulse);
        cg.addColorStop(0, '#ffffff');
        cg.addColorStop(0.3, '#ff8df0');
        cg.addColorStop(0.7, '#ff3fd8');
        cg.addColorStop(1, 'rgba(255,63,216,0)');
        ctx.fillStyle = cg;
        ctx.beginPath(); ctx.arc(0, r * 0.05, r * 0.48 * pulse, 0, TAU); ctx.fill();

        // 조종석
        var kg = ctx.createRadialGradient(-r * 0.1, -r * 0.36, 1, 0, -r * 0.28, r * 0.32);
        kg.addColorStop(0, '#d6fcff');
        kg.addColorStop(0.5, '#3f9ad6');
        kg.addColorStop(1, '#0b2a4d');
        ctx.fillStyle = kg;
        ctx.beginPath(); ctx.ellipse(0, -r * 0.3, r * 0.24, r * 0.34, 0, 0, TAU); ctx.fill();

        // 포탑
        for (var g2 = -1; g2 <= 1; g2 += 2) {
          ctx.fillStyle = '#202b4d';
          ctx.beginPath(); ctx.arc(g2 * r * 0.78, r * 0.35, r * 0.2, 0, TAU); ctx.fill();
          ctx.strokeStyle = '#ff3fd8';
          ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.moveTo(g2 * r * 0.78, r * 0.35); ctx.lineTo(g2 * r * 0.78, r * 0.74); ctx.stroke();
        }

        if (b.hitFlash > 0) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = Math.min(1, b.hitFlash * 10);
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.ellipse(0, 0, r * 1.9, r * 1.2, 0, 0, TAU); ctx.fill();
        }
        ctx.restore();
      }

      /* ── 그리기: 탄 · 아이템 · 파티클 ───────────── */
      function drawPowerups(ctx, t) {
        for (var i = 0; i < state.powerups.length; i++) {
          var pu = state.powerups[i];
          var col = pu.kind === 'P' ? ['#fff0b0', '#ffc83d', '#a85f00'] :
                    pu.kind === 'S' ? ['#d6fcff', '#22e3ff', '#0a6c84'] : ['#ffc4f4', '#ff3fd8', '#7c1670'];
          var rot = Math.sin(pu.t * 3.2) * 0.35;
          ctx.save();
          ctx.translate(pu.x, pu.y);
          // 글로우
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          var gl = ctx.createRadialGradient(0, 0, 2, 0, 0, 34);
          gl.addColorStop(0, pu.kind === 'P' ? 'rgba(255,200,61,0.5)' : pu.kind === 'S' ? 'rgba(34,227,255,0.5)' : 'rgba(255,63,216,0.5)');
          gl.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = gl;
          ctx.beginPath(); ctx.arc(0, 0, 34, 0, TAU); ctx.fill();
          ctx.restore();
          ctx.rotate(rot);
          var g = ctx.createLinearGradient(-16, -16, 16, 16);
          g.addColorStop(0, col[0]); g.addColorStop(0.5, col[1]); g.addColorStop(1, col[2]);
          ctx.fillStyle = g;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          rr(ctx, -15, -15, 30, 30, 7);
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#1a1024';
          ctx.font = '900 20px ' + MONO;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(pu.kind, 0, 1);
          ctx.restore();
        }
      }

      function drawBullets(ctx) {
        // 아군 탄
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (var i = 0; i < state.bullets.length; i++) {
          var b = state.bullets[i];
          ctx.fillStyle = 'rgba(34,227,255,0.4)';
          rr(ctx, b.x - 4.5, b.y - 10, 9, 26, 4.5); ctx.fill();
          ctx.fillStyle = '#f2fdff';
          rr(ctx, b.x - 2, b.y - 12, 4, 18, 2); ctx.fill();
        }
        ctx.restore();

        // 적 탄
        for (var j = 0; j < state.ebullets.length; j++) {
          var e = state.ebullets[j];
          var spr = e.color === 'amber' ? sprBulletAmber : e.color === 'cyan' ? sprBulletCyan : sprBulletMag;
          var sz = e.r * 4.2;
          ctx.drawImage(spr, e.x - sz / 2, e.y - sz / 2, sz, sz);
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(e.x, e.y, e.r * 0.52, 0, TAU); ctx.fill();
        }
      }

      function drawParticles(ctx) {
        var arr = state.particles;
        // 연기 (보통 합성)
        for (var i = 0; i < arr.length; i++) {
          var p = arr[i];
          if (p.kind !== 'smoke') continue;
          var a = (p.life / p.max) * 0.35;
          ctx.fillStyle = 'rgba(30,38,60,' + a + ')';
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
        }
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (var j = 0; j < arr.length; j++) {
          var q = arr[j];
          var k = q.life / q.max;
          if (q.kind === 'spark') {
            ctx.globalAlpha = Math.min(1, k * 1.4);
            ctx.fillStyle = q.color;
            ctx.beginPath(); ctx.arc(q.x, q.y, q.r * (0.4 + k * 0.8), 0, TAU); ctx.fill();
          } else if (q.kind === 'ring') {
            ctx.globalAlpha = k;
            ctx.strokeStyle = q.color;
            ctx.lineWidth = 3 * k + 1;
            ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, TAU); ctx.stroke();
          } else if (q.kind === 'flash') {
            ctx.globalAlpha = k * 0.9;
            var g = ctx.createRadialGradient(q.x, q.y, 1, q.x, q.y, q.r * (1.6 - k * 0.6));
            g.addColorStop(0, '#ffffff');
            g.addColorStop(0.4, q.color);
            g.addColorStop(1, 'rgba(255,255,0,0)');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(q.x, q.y, q.r * (1.6 - k * 0.6), 0, TAU); ctx.fill();
          }
        }
        ctx.restore();
        ctx.globalAlpha = 1;
      }

      function drawPopups(ctx) {
        ctx.save();
        ctx.font = '900 13px ' + MONO;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (var i = 0; i < state.popups.length; i++) {
          var t = state.popups[i];
          ctx.globalAlpha = Math.min(1, t.life / 0.4);
          ctx.lineWidth = 3;
          ctx.strokeStyle = 'rgba(6,10,22,0.85)';
          ctx.strokeText(t.txt, t.x, t.y);
          ctx.fillStyle = t.color;
          ctx.fillText(t.txt, t.x, t.y);
        }
        ctx.restore();
      }

      function drawBossBar(ctx) {
        var b = state.boss;
        if (!b) return;
        var bw = 320, bh = 14, bx = (W - bw) / 2, by = 20;
        ctx.save();
        ctx.fillStyle = 'rgba(6,10,22,0.8)';
        rr(ctx, bx - 3, by - 3, bw + 6, bh + 6, 8); ctx.fill();
        ctx.strokeStyle = 'rgba(255,63,216,0.7)';
        ctx.lineWidth = 1.5;
        rr(ctx, bx - 3, by - 3, bw + 6, bh + 6, 8); ctx.stroke();
        var ratio = clamp(b.hp / b.maxHp, 0, 1);
        var g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
        g.addColorStop(0, '#ff3fd8');
        g.addColorStop(0.5, '#ffc83d');
        g.addColorStop(1, '#ff4d6d');
        ctx.fillStyle = g;
        rr(ctx, bx, by, Math.max(4, bw * ratio), bh, 6); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        rr(ctx, bx, by, Math.max(4, bw * ratio), bh * 0.42, 5); ctx.fill();
        ctx.fillStyle = '#ffc4f3';
        ctx.font = '900 11px ' + MONO;
        ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
        ctx.fillText('BOSS', bx, by - 6);
        ctx.textAlign = 'right';
        ctx.fillText(Math.ceil(b.hp) + ' / ' + b.maxHp, bx + bw, by - 6);
        ctx.restore();
      }

      function drawBanner(ctx) {
        if (!state.banner) return;
        var t = state.bannerT;
        var a = t < 0.25 ? t / 0.25 : t > 1.5 ? Math.max(0, (1.9 - t) / 0.4) : 1;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        if (state.banner.kind === 'boss') {
          var blink = Math.floor(t * 8) % 2 === 0;
          ctx.font = '900 30px ' + MONO;
          ctx.fillStyle = 'rgba(6,10,22,0.65)';
          ctx.fillRect(0, H * 0.33 - 28, W, 56);
          ctx.strokeStyle = 'rgba(255,63,216,0.65)';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(0, H * 0.33 - 28); ctx.lineTo(W, H * 0.33 - 28); ctx.moveTo(0, H * 0.33 + 28); ctx.lineTo(W, H * 0.33 + 28); ctx.stroke();
          ctx.fillStyle = blink ? '#ff8df0' : '#ffc83d';
          ctx.shadowColor = blink ? '#ff3fd8' : '#ffc83d';
          ctx.shadowBlur = 18;
          ctx.fillText(state.banner.text, W / 2, H * 0.33 + 1);
        } else if (state.banner.kind === 'clear') {
          ctx.font = '900 36px ' + MONO;
          ctx.fillStyle = '#7dffcf';
          ctx.shadowColor = '#34f5a5';
          ctx.shadowBlur = 22;
          ctx.fillText(state.banner.text, W / 2, H * 0.3);
          ctx.shadowBlur = 0;
          ctx.font = '900 15px ' + MONO;
          ctx.fillStyle = '#ffe9a8';
          ctx.fillText('STAGE ' + state.stage + ' COMPLETE · NEXT STAGE', W / 2, H * 0.3 + 34);
        } else if (state.banner.kind === 'stage') {
          ctx.font = '900 40px ' + MONO;
          ctx.fillStyle = '#ffffff';
          ctx.shadowColor = '#22e3ff';
          ctx.shadowBlur = 20;
          ctx.fillText(state.banner.text, W / 2, H * 0.3);
          ctx.shadowBlur = 0;
          ctx.font = '900 15px ' + MONO;
          ctx.fillStyle = '#7df3ff';
          ctx.fillText('GET READY!', W / 2, H * 0.3 + 34);
        } else {
          ctx.font = '900 30px ' + MONO;
          ctx.fillStyle = '#ffffff';
          ctx.shadowColor = '#22e3ff';
          ctx.shadowBlur = 18;
          ctx.fillText(state.banner.text, W / 2, H * 0.3);
        }
        ctx.restore();
      }

      /* ── 렌더링 ────────────────────────────────── */
      function render() {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
        ctx.save();
        if (state.shake > 0) {
          var sh = state.shake * 7;
          ctx.translate(rand(-sh, sh), rand(-sh, sh));
        }
        drawSea(ctx);
        drawIslands(ctx);
        drawCloudLayer(ctx, CLOUDS_FAR, 0);
        drawShadows(ctx);
        drawPowerups(ctx, state.time);
        for (var i = 0; i < state.enemies.length; i++) drawEnemy(ctx, state.enemies[i], state.time);
        drawBullets(ctx);
        if (state.status === 'playing') drawPlayer(ctx, state.player, state.time);
        drawParticles(ctx);
        drawPopups(ctx);
        drawCloudLayer(ctx, CLOUDS_NEAR, 40);
        drawBossBar(ctx);
        drawBanner(ctx);

        // 상단/하단 비네트
        var vg = ctx.createLinearGradient(0, 0, 0, H);
        vg.addColorStop(0, 'rgba(4,8,18,0.35)');
        vg.addColorStop(0.12, 'rgba(4,8,18,0)');
        vg.addColorStop(0.88, 'rgba(4,8,18,0)');
        vg.addColorStop(1, 'rgba(4,8,18,0.4)');
        ctx.fillStyle = vg;
        ctx.fillRect(0, 0, W, H);

        if (state.flash > 0) {
          ctx.fillStyle = 'rgba(190,245,255,' + (state.flash * 0.55) + ')';
          ctx.fillRect(0, 0, W, H);
        }
        ctx.restore();
      }

      function updateHud(force) {
        var scoreTxt = Arcade.fmtNumber(state.score);
        var bestTxt = Arcade.fmtNumber(state.best);
        if (force || scoreEl.textContent !== scoreTxt) scoreEl.textContent = scoreTxt;
        if (force || bestEl.textContent !== bestTxt) bestEl.textContent = bestTxt;
        var waveTxt = state.phase === 'boss' ? state.stage + '-BOSS' : state.phase === 'clear' ? 'CLEAR' : state.stage + '-' + state.waveInStage;
        if (force || stageEl.textContent !== waveTxt) stageEl.textContent = waveTxt;
        var livesTxt = String(state.lives);
        if (force || livesEl.textContent !== livesTxt) livesEl.textContent = livesTxt;
        var pips = '';
        for (var i = 1; i <= 3; i++) pips += i <= state.power ? '■' : '□';
        if (force || powerEl.textContent !== pips) powerEl.textContent = pips;
        var shTxt = state.shield > 0 ? (state.shield > 1 ? '■■' : '■□') : 'OFF';
        if (force || shieldEl.textContent !== shTxt) shieldEl.textContent = shTxt;
        var bn = String(state.bombs);
        if (force || bombNEl.textContent !== bn) bombNEl.textContent = bn;
        var dis = state.bombs <= 0 || state.status !== 'playing';
        if (bombBtn.disabled !== dis) bombBtn.disabled = dis;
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

      /* ── 입력 ──────────────────────────────────── */
      function onKeyDown(e) {
        var k = e.key;
        if (k === 'ArrowLeft' || k === 'a' || k === 'A') { keys.left = true; e.preventDefault(); }
        else if (k === 'ArrowRight' || k === 'd' || k === 'D') { keys.right = true; e.preventDefault(); }
        else if (k === 'ArrowUp' || k === 'w' || k === 'W') { keys.up = true; e.preventDefault(); }
        else if (k === 'ArrowDown' || k === 's' || k === 'S') { keys.down = true; e.preventDefault(); }
        else if (k === ' ' || k === 'Spacebar' || k === 'b' || k === 'B') {
          e.preventDefault();
          if (!e.repeat) {
            if (state.status === 'playing') useBomb();
            else if (state.status === 'over') restart();
          }
        } else if (k === 'Enter' && state.status === 'over') {
          restart();
        }
      }
      function onKeyUp(e) {
        var k = e.key;
        if (k === 'ArrowLeft' || k === 'a' || k === 'A') keys.left = false;
        else if (k === 'ArrowRight' || k === 'd' || k === 'D') keys.right = false;
        else if (k === 'ArrowUp' || k === 'w' || k === 'W') keys.up = false;
        else if (k === 'ArrowDown' || k === 's' || k === 'S') keys.down = false;
      }
      window.addEventListener('keydown', onKeyDown, { signal: ac.signal });
      window.addEventListener('keyup', onKeyUp, { signal: ac.signal });
      window.addEventListener('blur', function () { keys.left = keys.right = keys.up = keys.down = false; dragging = false; }, { signal: ac.signal });

      canvas.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        dragging = true;
        lastPtr.x = e.clientX; lastPtr.y = e.clientY;
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      }, { signal: ac.signal });
      canvas.addEventListener('pointermove', function (e) {
        if (!dragging || state.status !== 'playing') return;
        e.preventDefault();
        var rect = canvas.getBoundingClientRect();
        var scale = W / rect.width;
        var dx = (e.clientX - lastPtr.x) * scale;
        var dy = (e.clientY - lastPtr.y) * scale;
        lastPtr.x = e.clientX; lastPtr.y = e.clientY;
        var p = state.player;
        p.x = clamp(p.x + dx * 1.15, 18, W - 18);
        p.y = clamp(p.y + dy * 1.15, 64, H - 30);
        p.vx = dx * 12;
        p.vy = dy * 12;
      }, { signal: ac.signal });
      var endDrag = function () { dragging = false; };
      canvas.addEventListener('pointerup', endDrag, { signal: ac.signal });
      canvas.addEventListener('pointercancel', endDrag, { signal: ac.signal });

      bombBtn.addEventListener('click', function () { useBomb(); bombBtn.blur(); }, { signal: ac.signal });
      retryBtn.addEventListener('click', function () { restart(); retryBtn.blur(); }, { signal: ac.signal });

      // 시작
      storedBest = Number(Arcade.storage.get(BEST_KEY, 0)) || 0;
      restart();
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
