/* 동구 아케이드 — 게임 5: 총과 폭탄 미로탈출 (스테이지 + 보스전 · HTML5 Canvas) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;

  var COLS = 15, ROWS = 13, TILE = 32, W = COLS * TILE, H = ROWS * TILE;
  var BEST_KEY = 'best_maze';
  var TAU = Math.PI * 2;
  var MONO = 'ui-monospace, Menlo, Consolas, monospace';
  var FLOOR = 0, STEEL = 1, BRICK = 2, EXIT = 3;
  var CORNERS = [{ c: 13, r: 1 }, { c: 13, r: 11 }, { c: 1, r: 11 }];
  var DIRS4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  function rand(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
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

  Arcade.register({
    id: 'maze',
    title: '총과 폭탄 미로탈출',
    emoji: '🔫',
    theme: 'maze',
    tags: ['액션', '퍼즐'],
    desc: '미로에서 총을 쏘고 폭탄으로 벽을 부수며 열쇠를 찾아 탈출! 스테이지마다 보스전이 기다립니다.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    guide:
      '<h2>게임 방법</h2>' +
      '<ul>' +
        '<li>탑다운 미로에서 <strong>이동</strong>하며 <strong>총</strong>으로 적을 쏘고, <strong>폭탄</strong>을 설치해 시간차 폭발로 벽(벽돌)·장애물·적을 터뜨리세요.</li>' +
        '<li>미로 어딘가에 숨은 <strong>🔑 열쇠</strong>를 찾아, 출구 근처 보스방으로 들어가면 <strong>보스전</strong>이 시작됩니다.</li>' +
        '<li>보스는 탄막 패턴 공격과 부하 소환을 하며, 화면 위 <strong>보스 체력바</strong>를 0으로 만들면 <strong>BOSS DOWN!</strong> — 열쇠를 가지고 있으면 <strong>출구가 열립니다</strong>.</li>' +
        '<li>열린 출구로 들어가면 <strong>STAGE CLEAR!</strong> 다음 스테이지로 넘어갑니다. 스테이지가 오를수록 적과 보스가 강해집니다.</li>' +
        '<li>하트(♥) 3개가 모두 사라지면 게임 오버. 클리어할 때마다 하트 1개를 회복합니다.</li>' +
        '<li>PC: <span class="kbd">←↑↓→</span>/<span class="kbd">WASD</span> 이동 · <span class="kbd">Space</span>/<span class="kbd">J</span> 발사 · <span class="kbd">B</span>/<span class="kbd">K</span> 폭탄. 모바일: 가상 D패드 + 발사/폭탄 버튼.</li>' +
      '</ul>' +
      '<p>점수는 최고 기록으로 내 브라우저에만 저장됩니다.</p>',

    mount: function (root) {
      root.innerHTML =
        '<div class="game-shell mz-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🔫 총과 폭탄 미로탈출</h1>' +
              '<p class="sub">미로를 뚫고 보스를 쓰러뜨려 탈출하라!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">점수</span><span class="val" id="mz-score">0</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="mz-best">0</span></div>' +
              '<div class="pill"><span class="lbl">스테이지</span><span class="val" id="mz-stage">1</span></div>' +
              '<div class="pill"><span class="lbl">하트</span><span class="val mz-hearts" id="mz-hearts">♥♥♥</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="mz-root">' +
            '<p class="mz-objective" id="mz-objective">🔑 열쇠를 찾아 출구로 가세요</p>' +
            '<div class="mz-stage-wrap">' +
              '<canvas class="mz-canvas" id="mz-canvas" width="480" height="416" role="img" aria-label="총과 폭탄 미로탈출 게임 화면"></canvas>' +
              '<div class="result-overlay" id="mz-overlay" role="dialog" aria-label="게임 결과">' +
                '<h3 id="mz-ovtitle">GAME OVER</h3>' +
                '<p id="mz-ovsub"></p>' +
                '<div class="new-record" id="mz-newrec" hidden>🏆 새 기록!</div>' +
                '<div class="big" id="mz-ovscore">0</div>' +
                '<div class="ov-actions"><button class="btn primary" type="button" id="mz-retry">다시 도전</button></div>' +
              '</div>' +
            '</div>' +
            '<div class="mz-controls">' +
              '<div class="pad-dpad" role="group" aria-label="이동 방향키">' +
                '<span></span><button class="pad-btn" type="button" id="mz-up" aria-label="위로 이동">▲</button><span></span>' +
                '<button class="pad-btn" type="button" id="mz-left" aria-label="왼쪽 이동">◀</button><span class="pad-mid"></span><button class="pad-btn" type="button" id="mz-right" aria-label="오른쪽 이동">▶</button>' +
                '<span></span><button class="pad-btn" type="button" id="mz-down" aria-label="아래로 이동">▼</button><span></span>' +
              '</div>' +
              '<div class="mz-actions">' +
                '<button class="btn accent mz-act" type="button" id="mz-shoot">🔫 발사</button>' +
                '<button class="btn mz-act" type="button" id="mz-bomb">💣 폭탄</button>' +
              '</div>' +
            '</div>' +
            '<p class="mz-hint">PC: <span class="kbd">←↑↓→</span>/<span class="kbd">WASD</span> 이동 · <span class="kbd">Space</span>/<span class="kbd">J</span> 발사 · <span class="kbd">B</span>/<span class="kbd">K</span> 폭탄 · 모바일: D패드 + 버튼</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var canvas = $('mz-canvas');
      var ctx = canvas.getContext('2d');
      var overlay = $('mz-overlay');
      var ovTitle = $('mz-ovtitle');
      var ovSub = $('mz-ovsub');
      var ovScore = $('mz-ovscore');
      var ovNewRec = $('mz-newrec');
      var retryBtn = $('mz-retry');
      var scoreEl = $('mz-score');
      var bestEl = $('mz-best');
      var stageEl = $('mz-stage');
      var heartsEl = $('mz-hearts');
      var objectiveEl = $('mz-objective');
      var shootBtn = $('mz-shoot');
      var bombBtn = $('mz-bomb');

      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);

      var storedBest = Number(Arcade.storage.get(BEST_KEY, 0)) || 0;
      var state;
      var destroyed = false;
      var rafId = 0;
      var lastTs = 0;
      var keys = { up: false, down: false, left: false, right: false, fire: false };
      var ac = new AbortController();

      /* ── 상태 ───────────────────────────────────── */
      function newState() {
        return {
          status: 'playing',
          phase: 'explore',       // explore | boss | clear | over
          phaseT: 0,
          time: 0,
          stage: 1,
          score: 0,
          best: Number(storedBest) || 0,
          hearts: 3, maxHearts: 3,
          invuln: 0,
          grid: null,
          key: null,
          exit: null,
          arena: null,
          boss: null,
          bossTriggered: false,
          bossDefeated: false,
          exitOpen: false,
          player: { x: 0, y: 0, dir: { x: 0, y: -1 }, r: 10, fireCd: 0, bombCd: 0, hitFlash: 0 },
          enemies: [], bullets: [], ebullets: [], bombs: [], blasts: [], pickups: [],
          particles: [], popups: [],
          banner: null, bannerT: 0,
          shake: 0, flash: 0,
          fxQueue: []
        };
      }

      function idx(c, r) { return r * COLS + c; }
      function inBounds(c, r) { return c >= 0 && r >= 0 && c < COLS && r < ROWS; }
      function tileAt(c, r) {
        if (!inBounds(c, r)) return STEEL;
        return state.grid[idx(c, r)];
      }
      function solidAt(c, r) {
        var t = tileAt(c, r);
        if (t === STEEL || t === BRICK) return true;
        if (t === EXIT) return !state.exitOpen;
        return false;
      }
      function circleHitsWall(x, y, r) {
        var c0 = Math.floor((x - r) / TILE), c1 = Math.floor((x + r) / TILE);
        var r0 = Math.floor((y - r) / TILE), r1 = Math.floor((y + r) / TILE);
        for (var rr2 = r0; rr2 <= r1; rr2++) {
          for (var cc = c0; cc <= c1; cc++) {
            if (solidAt(cc, rr2)) return true;
          }
        }
        return false;
      }
      function moveEntity(ent, dx, dy) {
        var moved = false;
        if (dx !== 0) {
          var nx = ent.x + dx;
          if (!circleHitsWall(nx, ent.y, ent.r)) { ent.x = nx; moved = true; }
        }
        if (dy !== 0) {
          var ny = ent.y + dy;
          if (!circleHitsWall(ent.x, ny, ent.r)) { ent.y = ny; moved = true; }
        }
        return moved;
      }
      function inArena(c, r) {
        var a = state.arena;
        return !!a && c >= a.c0 && c <= a.c1 && r >= a.r0 && r <= a.r1;
      }

      /* ── 미로 생성 ───────────────────────────────── */
      function generate(stage) {
        var g = new Uint8Array(COLS * ROWS);
        state.grid = g;
        var c, r, i;
        for (c = 0; c < COLS; c++) { g[idx(c, 0)] = STEEL; g[idx(c, ROWS - 1)] = STEEL; }
        for (r = 0; r < ROWS; r++) { g[idx(0, r)] = STEEL; g[idx(COLS - 1, r)] = STEEL; }

        // 네온 철기둥(부서지지 않음) — 격자 형태로 배치해 미로 느낌을 만든다
        for (r = 2; r <= ROWS - 3; r += 2) {
          for (c = 2; c <= COLS - 3; c += 2) {
            if (Math.random() < 0.52) g[idx(c, r)] = STEEL;
          }
        }

        // 출구가 있는 모서리에 5x5 보스 아레나 확보
        var corner = CORNERS[(Math.random() * CORNERS.length) | 0];
        var ec = corner.c, er = corner.r;
        var ac0 = clamp(ec - 2, 1, COLS - 6), ar0 = clamp(er - 2, 1, ROWS - 6);
        for (r = ar0; r < ar0 + 5; r++) {
          for (c = ac0; c < ac0 + 5; c++) g[idx(c, r)] = FLOOR;
        }
        state.arena = { c0: ac0, r0: ar0, c1: ac0 + 4, r1: ar0 + 4, cc: ac0 + 2, cr: ar0 + 2 };
        g[idx(ec, er)] = EXIT;
        state.exit = { c: ec, r: er, x: ec * TILE + TILE / 2, y: er * TILE + TILE / 2 };
        state.exitOpen = false;

        // 시작 지점 2x2 확보
        for (r = 1; r <= 2; r++) for (c = 1; c <= 2; c++) g[idx(c, r)] = FLOOR;

        // 열쇠 위치: 보스 아레나·시작점에서 떨어진 바닥 칸
        var candidates = [];
        for (r = 1; r < ROWS - 1; r++) {
          for (c = 1; c < COLS - 1; c++) {
            if (g[idx(c, r)] !== FLOOR) continue;
            if (c >= ac0 && c <= ac0 + 4 && r >= ar0 && r <= ar0 + 4) continue;
            if (c <= 3 && r <= 3) continue;
            if (Math.abs(c - ec) + Math.abs(r - er) < 6) continue;
            candidates.push({ c: c, r: r });
          }
        }
        if (!candidates.length) candidates.push({ c: COLS - 2, r: 1 });
        var kp = candidates[(Math.random() * candidates.length) | 0];

        // 부서지는 벽돌 벽
        var brickP = 0.22 + Math.min(0.16, (stage - 1) * 0.04);
        for (r = 1; r < ROWS - 1; r++) {
          for (c = 1; c < COLS - 1; c++) {
            if (g[idx(c, r)] !== FLOOR) continue;
            if (c >= ac0 && c <= ac0 + 4 && r >= ar0 && r <= ar0 + 4) continue;
            if (c <= 2 && r <= 2) continue;
            if (c === kp.c && r === kp.r) continue;
            if (Math.random() < brickP) g[idx(c, r)] = BRICK;
          }
        }
        g[idx(kp.c, kp.r)] = FLOOR;
        state.key = { c: kp.c, r: kp.r, x: kp.c * TILE + TILE / 2, y: kp.r * TILE + TILE / 2, got: false, phase: rand(0, TAU) };

        // 안전 장치: 시작점 → 열쇠 · 아레나 중심이 벽돌 포함 경로로 이어지도록 확인
        ensureReach(1, 1, kp.c, kp.r);
        ensureReach(1, 1, ac0 + 2, ar0 + 2);
      }

      function ensureReach(sc, sr, tc, tr) {
        var q = [idx(sc, sr)];
        var prev = {};
        prev[idx(sc, sr)] = -1;
        var found = false;
        while (q.length) {
          var cur = q.shift();
          var cc = cur % COLS, rr2 = Math.floor(cur / COLS);
          if (cc === tc && rr2 === tr) { found = true; break; }
          for (var d = 0; d < 4; d++) {
            var nc = cc + DIRS4[d][0], nr = rr2 + DIRS4[d][1];
            if (!inBounds(nc, nr)) continue;
            var ni = idx(nc, nr);
            if (prev[ni] !== undefined) continue;
            var t = state.grid[ni];
            if (t === STEEL) continue;
            prev[ni] = cur;
            q.push(ni);
          }
        }
        if (found) return;
        // 경로가 없으면 벽돌·철기둥을 뚫어 길을 만든다(안전 장치)
        var cur2 = idx(tc, tr);
        var guard = 0;
        while (cur2 !== -1 && guard++ < 400) {
          var cx = cur2 % COLS, cy = Math.floor(cur2 / COLS);
          if (state.grid[cur2] !== EXIT) state.grid[cur2] = FLOOR;
          cur2 = prev[cur2] !== undefined ? prev[cur2] : -1;
        }
      }

      function spawnEnemy(kind, x, y) {
        var e = {
          kind: kind, x: x, y: y, t: rand(0, TAU), hitFlash: 0, dead: false,
          stuck: 0, fireT: rand(1.4, 2.6), hp: 2, maxHp: 2, r: 10, speed: 40, score: 100
        };
        if (kind === 'runner') { e.hp = e.maxHp = 1; e.r = 8; e.speed = 74 + state.stage * 5; e.score = 150; }
        else if (kind === 'spitter') { e.hp = e.maxHp = 3; e.r = 11; e.speed = 26 + state.stage * 2; e.score = 180; }
        else { e.hp = e.maxHp = 2; e.r = 10; e.speed = 38 + state.stage * 4; e.score = 100; }
        state.enemies.push(e);
        return e;
      }

      function spawnEnemies(stage) {
        var count = Math.min(7, 3 + stage);
        var pool = [];
        for (var r = 1; r < ROWS - 1; r++) {
          for (var c = 1; c < COLS - 1; c++) {
            if (tileAt(c, r) !== FLOOR) continue;
            if (inArena(c, r)) continue;
            if (c <= 3 && r <= 3) continue;
            if (Math.hypot(c - 1, r - 1) * TILE < TILE * 5.5) continue;
            if (c === state.key.c && r === state.key.r) continue;
            if (c === state.exit.c && r === state.exit.r) continue;
            pool.push({ c: c, r: r });
          }
        }
        shuffle(pool);
        for (var i = 0; i < count && i < pool.length; i++) {
          var p = pool[i];
          var roll = Math.random();
          var kind = 'slime';
          if (stage >= 2 && roll < 0.32) kind = 'spitter';
          else if (roll > 0.6) kind = 'runner';
          spawnEnemy(kind, p.c * TILE + TILE / 2, p.r * TILE + TILE / 2);
        }
      }

      function startStage(n) {
        state.stage = n;
        state.phase = 'explore';
        state.phaseT = 0;
        state.bossTriggered = false;
        state.bossDefeated = false;
        state.boss = null;
        state.enemies.length = 0;
        state.bullets.length = 0;
        state.ebullets.length = 0;
        state.bombs.length = 0;
        state.blasts.length = 0;
        state.pickups.length = 0;
        state.invuln = 1.2;
        generate(n);
        state.player.x = 1 * TILE + TILE / 2;
        state.player.y = 1 * TILE + TILE / 2;
        state.player.dir.x = 1; state.player.dir.y = 0;
        state.player.fireCd = 0; state.player.bombCd = 0;
        spawnEnemies(n);
        state.banner = { text: 'STAGE ' + n, kind: 'stage', dur: 1.8 };
        state.bannerT = 0;
        updateObjective();
      }

      /* ── 효과 도우미 ─────────────────────────────── */
      function addParticle(p) { if (state.particles.length < 320) state.particles.push(p); }
      function addPop(x, y, txt, color) {
        state.popups.push({ x: x, y: y, txt: txt, color: color || '#ffe9a8', life: 0.95, max: 0.95 });
      }
      function addSpark(x, y, color, n, sp) {
        n = n || 6; sp = sp || 120;
        for (var i = 0; i < n; i++) {
          var a = Math.random() * TAU, v = rand(sp * 0.3, sp);
          addParticle({ kind: 'spark', x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rand(1.4, 3), life: rand(0.2, 0.45), max: 0.45, color: color || '#fff3c4' });
        }
      }
      function spawnRing(x, y, color, size) {
        addParticle({ kind: 'ring', x: x, y: y, r: 4, vr: (size || 90), life: 0.34, max: 0.34, color: color || '#ffc83d' });
      }
      function explodeFx(x, y, scale, colors) {
        colors = colors || ['#fff6c2', '#ffc83d', '#ff7a3d'];
        addParticle({ kind: 'ring', x: x, y: y, r: 4 * scale, vr: 130 * scale, life: 0.34, max: 0.34, color: colors[1] });
        addParticle({ kind: 'flash', x: x, y: y, r: 20 * scale, life: 0.18, max: 0.18, color: '#fff3c4' });
        var n = Math.min(22, Math.round(10 * scale));
        for (var i = 0; i < n; i++) {
          var a = Math.random() * TAU, sp = rand(50, 240) * scale;
          addParticle({ kind: 'spark', x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: rand(1.4, 3.6), life: rand(0.25, 0.55), max: 0.55, color: colors[(Math.random() * colors.length) | 0] });
        }
      }

      /* ── 플레이어 ────────────────────────────────── */
      function fireBullet() {
        var p = state.player;
        var dx = p.dir.x, dy = p.dir.y;
        if (!dx && !dy) { dx = 0; dy = -1; }
        state.bullets.push({ x: p.x + dx * 13, y: p.y + dy * 13, vx: dx * 450, vy: dy * 450, r: 4, dmg: 1, life: 0.78 });
        addSpark(p.x + dx * 15, p.y + dy * 15, '#9fe8ff', 2, 70);
      }

      function placeBomb() {
        if (state.status !== 'playing') return;
        if (state.phase === 'clear' || state.phase === 'over') return;
        var p = state.player;
        if (p.bombCd > 0) return;
        if (state.bombs.length >= 2) return;
        var c = Math.floor(p.x / TILE), r = Math.floor(p.y / TILE);
        if (tileAt(c, r) !== FLOOR) return;
        for (var i = 0; i < state.bombs.length; i++) {
          if (state.bombs[i].c === c && state.bombs[i].r === r) return;
        }
        state.bombs.push({ c: c, r: r, x: c * TILE + TILE / 2, y: r * TILE + TILE / 2, fuse: 1.5, maxFuse: 1.5 });
        p.bombCd = 0.35;
        addPop(p.x, p.y - 16, '폭탄 설치!', '#ffc83d');
        spawnRing(p.x, p.y, '#ffc83d', 40);
      }

      function hurtPlayer() {
        if (state.status !== 'playing' || state.invuln > 0) return;
        var p = state.player;
        state.hearts--;
        state.invuln = 1.7;
        state.shake = Math.max(state.shake, 0.9);
        state.flash = 0.5;
        explodeFx(p.x, p.y, 0.8, ['#ffffff', '#7df3ff', '#ff4d6d']);
        addPop(p.x, p.y - 18, '피격!', '#ff8fa3');
        if (state.hearts <= 0) gameOver();
      }

      function updatePlayer(dt) {
        var p = state.player;
        if (state.invuln > 0) state.invuln = Math.max(0, state.invuln - dt);
        if (p.fireCd > 0) p.fireCd -= dt;
        if (p.bombCd > 0) p.bombCd -= dt;

        var ax = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        var ay = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
        if (ax || ay) {
          var len = Math.hypot(ax, ay) || 1;
          var nx = ax / len, ny = ay / len;
          p.dir.x = nx; p.dir.y = ny;
          moveEntity(p, nx * 134 * dt, ny * 134 * dt);
        }
        if (keys.fire && p.fireCd <= 0) {
          fireBullet();
          p.fireCd = 0.24;
        }

        // 열쇠 줍기
        if (state.key && !state.key.got && Math.hypot(p.x - state.key.x, p.y - state.key.y) < 19) {
          pickKey();
        }
        // 출구 도달
        if (state.exitOpen && Math.hypot(p.x - state.exit.x, p.y - state.exit.y) < 15) {
          stageClear();
          return;
        }
        // 보스방 진입 → 보스전
        if (state.phase === 'explore' && !state.bossTriggered && Math.hypot(p.x - state.exit.x, p.y - state.exit.y) < TILE * 3.6) {
          startBoss();
        }
      }

      function pickKey() {
        state.key.got = true;
        state.score += 200;
        addPop(state.key.x, state.key.y - 16, '열쇠 획득! +200', '#ffe08a');
        addSpark(state.key.x, state.key.y, '#ffe08a', 16, 180);
        spawnRing(state.key.x, state.key.y, '#ffe08a', 80);
        if (state.bossDefeated) openExit();
        else addPop(state.player.x, state.player.y - 26, '보스방으로!', '#7df3ff');
        updateObjective();
      }

      function openExit() {
        if (state.exitOpen) return;
        state.exitOpen = true;
        state.score += 300;
        addPop(state.exit.x, state.exit.y - 20, '출구 개방!', '#34f5a5');
        spawnRing(state.exit.x, state.exit.y, '#34f5a5', 120);
        addSpark(state.exit.x, state.exit.y, '#34f5a5', 18, 160);
        updateObjective();
      }

      function stageClear() {
        if (state.phase === 'clear') return;
        state.phase = 'clear';
        state.phaseT = 0;
        var bonus = 500 * state.stage;
        state.score += bonus;
        state.banner = { text: 'STAGE ' + state.stage + ' CLEAR!', kind: 'clear', dur: 2.6 };
        state.bannerT = 0;
        state.hearts = Math.min(state.maxHearts, state.hearts + 1);
        for (var i = 0; i < state.enemies.length; i++) {
          var e = state.enemies[i];
          if (!e.dead) explodeFx(e.x, e.y, 0.9);
        }
        state.enemies.length = 0;
        state.bullets.length = 0;
        state.ebullets.length = 0;
        state.bombs.length = 0;
        state.blasts.length = 0;
        state.invuln = 3;
        addPop(state.player.x, state.player.y - 22, '+' + bonus, '#34f5a5');
      }

      /* ── 적 ──────────────────────────────────────── */
      function updateEnemies(dt) {
        var p = state.player;
        for (var i = state.enemies.length - 1; i >= 0; i--) {
          var e = state.enemies[i];
          if (e.dead) { state.enemies.splice(i, 1); continue; }
          e.t += dt;
          if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
          var dx = p.x - e.x, dy = p.y - e.y;
          var dist = Math.hypot(dx, dy) || 1;
          var dirx = dx / dist, diry = dy / dist;

          if (e.kind === 'spitter') {
            if (dist < 90) { dirx = -dirx; diry = -diry; }
            else if (dist < 230) {
              var sgn = Math.sin(e.t * 0.9) > 0 ? 1 : -1;
              var sx = -diry * sgn, sy = dirx * sgn;
              dirx = sx; diry = sy;
            } else { dirx = 0; diry = 0; }
            e.fireT -= dt;
            if (e.fireT <= 0 && dist < 300) {
              e.fireT = Math.max(1.5, 2.7 - state.stage * 0.12);
              var ang = Math.atan2(dy, dx);
              state.ebullets.push({ x: e.x, y: e.y, vx: Math.cos(ang) * 125, vy: Math.sin(ang) * 125, r: 4.5, life: 3.4 });
              addSpark(e.x, e.y, '#c46bff', 3, 70);
            }
          } else if (e.kind === 'runner') {
            var w = Math.sin(e.t * 7) * 0.5;
            var nx = dirx * Math.cos(w) - diry * Math.sin(w);
            var ny = dirx * Math.sin(w) + diry * Math.cos(w);
            dirx = nx; diry = ny;
          }

          var sp = e.speed;
          if (dirx !== 0 || diry !== 0) {
            var moved = moveEntity(e, dirx * sp * dt, diry * sp * dt);
            if (!moved) {
              e.stuck += dt;
              if (e.stuck > 0.2) {
                var s2 = Math.random() < 0.5 ? 1 : -1;
                moveEntity(e, -diry * s2 * sp * dt, dirx * s2 * sp * dt);
                if (e.stuck > 1.1) e.stuck = 0;
              }
            } else e.stuck = 0;
          }

          // 플레이어 접촉
          if (state.invuln <= 0 && Math.hypot(e.x - p.x, e.y - p.y) < e.r + p.r - 1) {
            hurtPlayer();
          }
        }
      }

      function damageEnemy(e, dmg) {
        if (e.dead) return;
        e.hp -= dmg;
        e.hitFlash = 0.09;
        if (e.hp <= 0) {
          e.dead = true;
          state.score += e.score;
          explodeFx(e.x, e.y, e.kind === 'runner' ? 0.7 : 0.9, e.kind === 'spitter' ? ['#ffffff', '#c46bff', '#ff3fd8'] : ['#fff6c2', '#ffc83d', '#ff7a3d']);
          addPop(e.x, e.y - 14, '+' + e.score, '#ffe9a8');
          if (Math.random() < 0.12) {
            state.pickups.push({ x: e.x, y: e.y, kind: 'heart', t: rand(0, TAU), life: 16 });
          }
        }
      }

      /* ── 보스 ────────────────────────────────────── */
      function startBoss() {
        if (state.bossTriggered) return;
        state.bossTriggered = true;
        state.phase = 'boss';
        var ar = state.arena;
        var hp = 26 + (state.stage - 1) * 16;
        var bx = ar.cc * TILE + TILE / 2, by = ar.cr * TILE + TILE / 2;
        state.boss = {
          x: bx, y: by, r: 22, hp: hp, maxHp: hp, t: 0, hitFlash: 0,
          fireT: 1.7, volley: 0, minionT: 5.5, dead: false
        };
        state.banner = { text: 'WARNING!! BOSS', kind: 'boss', dur: 2.0 };
        state.bannerT = 0;
        state.shake = Math.max(state.shake, 0.7);
        spawnRing(bx, by, '#ff3fd8', 160);
        updateObjective();
      }

      function updateBoss(dt) {
        var b = state.boss;
        if (!b) return;
        b.t += dt;
        if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);
        var ar = state.arena;
        var ox = ar.cc * TILE + TILE / 2, oy = ar.cr * TILE + TILE / 2;
        var orbitR = TILE * 1.15;
        b.x = clamp(ox + Math.cos(b.t * 0.8) * orbitR, ar.c0 * TILE + TILE * 0.75, ar.c1 * TILE + TILE * 0.25);
        b.y = clamp(oy + Math.sin(b.t * 1.35) * orbitR * 0.7, ar.r0 * TILE + TILE * 0.75, ar.r1 * TILE + TILE * 0.25);

        var rage = b.hp < b.maxHp * 0.5;
        var p = state.player;
        b.fireT -= dt;
        if (b.fireT <= 0) {
          b.volley++;
          var v = b.volley % 3;
          var base = Math.atan2(p.y - b.y, p.x - b.x);
          var i, a;
          if (v === 1) {
            var n = (rage ? 12 : 8) + Math.min(4, state.stage);
            var off = rand(0, TAU);
            var bspd = rage ? 88 : 74;
            for (i = 0; i < n; i++) {
              a = off + i / n * TAU;
              state.ebullets.push({ x: b.x, y: b.y, vx: Math.cos(a) * bspd, vy: Math.sin(a) * bspd, r: 5, life: 4.2 });
            }
          } else if (v === 2) {
            var s2 = rage ? 168 : 140;
            for (var k = -1; k <= 1; k++) {
              a = base + k * 0.28;
              state.ebullets.push({ x: b.x, y: b.y, vx: Math.cos(a) * s2, vy: Math.sin(a) * s2, r: 4.5, life: 4.2 });
            }
          } else {
            var s3 = rage ? 195 : 160;
            a = base;
            for (var k2 = 0; k2 < (rage ? 3 : 2); k2++) {
              state.ebullets.push({ x: b.x, y: b.y, vx: Math.cos(a) * s3, vy: Math.sin(a) * s3, r: 4, life: 4.2 });
              a += 0.15;
            }
          }
          addSpark(b.x, b.y, '#ff8df0', 4, 90);
          b.fireT = (rage ? 0.92 : 1.4) + Math.random() * 0.25;
        }

        b.minionT -= dt;
        if (b.minionT <= 0) {
          b.minionT = rage ? 5.5 : 7.5;
          var alive = 0;
          for (var e2 = 0; e2 < state.enemies.length; e2++) if (!state.enemies[e2].dead) alive++;
          if (alive < 3) {
            var spots = [[ar.cc - 2, ar.cr], [ar.cc + 2, ar.cr], [ar.cc, ar.cr - 1], [ar.cc, ar.cr + 1]];
            for (var s = 0; s < 2 && alive < 3; s++) {
              var sp2 = spots[(Math.random() * spots.length) | 0];
              var sx = clamp(sp2[0], ar.c0, ar.c1), sy = clamp(sp2[1], ar.r0, ar.r1);
              if (solidAt(sx, sy)) { sx = ar.cc; sy = ar.cr + 1; }
              spawnEnemy(Math.random() < 0.5 ? 'runner' : 'slime', sx * TILE + TILE / 2, sy * TILE + TILE / 2);
              alive++;
              spawnRing(sx * TILE + TILE / 2, sy * TILE + TILE / 2, '#ff3fd8', 70);
            }
            addPop(b.x, b.y - 30, '소환!', '#ff8df0');
          }
        }

        if (state.invuln <= 0 && Math.hypot(b.x - p.x, b.y - p.y) < b.r + p.r - 2) hurtPlayer();
      }

      function damageBoss(dmg) {
        var b = state.boss;
        if (!b || b.dead) return;
        b.hp -= dmg;
        b.hitFlash = 0.09;
        if (b.hp <= 0) { b.hp = 0; killBoss(); }
      }

      function killBoss() {
        var b = state.boss;
        if (!b) return;
        b.dead = true;
        var bx = b.x, by = b.y;
        var bonus = 1000 * state.stage;
        state.score += bonus;
        addPop(bx, by - 26, '+' + Arcade.fmtNumber(bonus), '#ffe9a8');
        state.shake = 1.2;
        state.flash = 0.8;
        for (var k = 0; k < 6; k++) {
          (function (kk) {
            state.fxQueue.push({
              t: kk * 0.12,
              fn: function () {
                explodeFx(bx + rand(-42, 42), by + rand(-32, 32), rand(1.0, 1.7), ['#ffffff', '#ff8df0', '#ffc83d', '#ff3fd8']);
                state.shake = Math.max(state.shake, 0.5);
              }
            });
          })(k);
        }
        state.ebullets.length = 0;
        state.boss = null;
        state.bossDefeated = true;
        state.phase = 'explore';
        state.banner = { text: 'BOSS DOWN!', kind: 'clear', dur: 1.9 };
        state.bannerT = 0;
        if (state.key.got) {
          openExit();
        } else {
          addPop(state.exit.x, state.exit.y - 24, '열쇠가 필요해!', '#ffc83d');
        }
        updateObjective();
      }

      /* ── 폭탄 · 탄 · 아이템 ───────────────────────── */
      function destroyBrick(c, r) {
        if (tileAt(c, r) !== BRICK) return;
        state.grid[idx(c, r)] = FLOOR;
        state.score += 10;
        var x = c * TILE + TILE / 2, y = r * TILE + TILE / 2;
        for (var i = 0; i < 8; i++) {
          var a = Math.random() * TAU, sp = rand(40, 170);
          addParticle({ kind: 'debris', x: x + rand(-8, 8), y: y + rand(-8, 8), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, r: rand(2.2, 4.5), life: rand(0.35, 0.7), max: 0.7, color: Math.random() < 0.5 ? '#b35a3c' : '#7a3a2a' });
        }
        if (Math.random() < 0.07) state.pickups.push({ x: x, y: y, kind: 'heart', t: rand(0, TAU), life: 16 });
      }

      function inCells(cells, c, r) {
        for (var i = 0; i < cells.length; i++) if (cells[i].c === c && cells[i].r === r) return true;
        return false;
      }

      function explodeBomb(bm) {
        var cells = [{ c: bm.c, r: bm.r }];
        for (var d = 0; d < 4; d++) {
          for (var k = 1; k <= 2; k++) {
            var cc = bm.c + DIRS4[d][0] * k, rr2 = bm.r + DIRS4[d][1] * k;
            var t = tileAt(cc, rr2);
            if (t === STEEL) break;
            if (t === EXIT && !state.exitOpen) break;
            if (t === BRICK) {
              destroyBrick(cc, rr2);
              cells.push({ c: cc, r: rr2 });
              break;
            }
            cells.push({ c: cc, r: rr2 });
          }
        }
        for (var i = 0; i < cells.length; i++) {
          state.blasts.push({ c: cells[i].c, r: cells[i].r, t: 0.36, max: 0.36 });
        }
        var cx = bm.x, cy = bm.y;
        explodeFx(cx, cy, 1.25, ['#ffffff', '#ffc83d', '#ff7a3d', '#ff4d6d']);
        state.shake = Math.max(state.shake, 0.6);

        // 연쇄 폭발
        for (var j = 0; j < state.bombs.length; j++) {
          var o = state.bombs[j];
          if (inCells(cells, o.c, o.r)) o.fuse = Math.min(o.fuse, 0.04);
        }
        // 적 피해
        for (var e = state.enemies.length - 1; e >= 0; e--) {
          var en = state.enemies[e];
          if (en.dead) continue;
          var ec = Math.floor(en.x / TILE), er = Math.floor(en.y / TILE);
          if (inCells(cells, ec, er)) damageEnemy(en, 4);
        }
        // 보스 피해
        if (state.boss) {
          var bc = Math.floor(state.boss.x / TILE), br = Math.floor(state.boss.y / TILE);
          if (inCells(cells, bc, br) || inCells(cells, bc - 1, br) || inCells(cells, bc + 1, br) || inCells(cells, bc, br - 1) || inCells(cells, bc, br + 1)) {
            damageBoss(5);
          }
        }
        // 플레이어 피해 (자기 폭탄에도 주의)
        var p = state.player;
        var pc = Math.floor(p.x / TILE), pr = Math.floor(p.y / TILE);
        if (inCells(cells, pc, pr)) hurtPlayer();
      }

      function updateBombs(dt) {
        for (var i = state.bombs.length - 1; i >= 0; i--) {
          var b = state.bombs[i];
          b.fuse -= dt;
          if (b.fuse <= 0) {
            state.bombs.splice(i, 1);
            explodeBomb(b);
          }
        }
      }

      function updateBullets(dt) {
        var p = state.player;
        for (var i = state.bullets.length - 1; i >= 0; i--) {
          var b = state.bullets[i];
          b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
          if (b.life <= 0) { state.bullets.splice(i, 1); continue; }
          if (circleHitsWall(b.x, b.y, 2)) {
            addSpark(b.x, b.y, '#9fe8ff', 3, 80);
            state.bullets.splice(i, 1);
            continue;
          }
          var hit = false;
          for (var j = 0; j < state.enemies.length; j++) {
            var e = state.enemies[j];
            if (e.dead) continue;
            if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + b.r + 1) {
              damageEnemy(e, b.dmg);
              addSpark(b.x, b.y, '#ffffff', 4, 110);
              hit = true;
              break;
            }
          }
          if (!hit && state.boss && Math.hypot(state.boss.x - b.x, state.boss.y - b.y) < state.boss.r + b.r + 2) {
            damageBoss(b.dmg);
            addSpark(b.x, b.y, '#ff8df0', 4, 120);
            hit = true;
          }
          if (hit) state.bullets.splice(i, 1);
        }

        for (var m = state.ebullets.length - 1; m >= 0; m--) {
          var eb = state.ebullets[m];
          eb.x += eb.vx * dt; eb.y += eb.vy * dt; eb.life -= dt;
          if (eb.life <= 0 || circleHitsWall(eb.x, eb.y, 2)) {
            addSpark(eb.x, eb.y, '#ff8df0', 3, 70);
            state.ebullets.splice(m, 1);
            continue;
          }
          if (state.invuln <= 0 && Math.hypot(eb.x - p.x, eb.y - p.y) < eb.r + p.r - 1) {
            state.ebullets.splice(m, 1);
            hurtPlayer();
          }
        }
      }

      function updatePickups(dt) {
        var p = state.player;
        for (var i = state.pickups.length - 1; i >= 0; i--) {
          var u = state.pickups[i];
          u.t += dt; u.life -= dt;
          if (u.life <= 0) { state.pickups.splice(i, 1); continue; }
          if (Math.hypot(u.x - p.x, u.y - p.y) < 18) {
            if (state.hearts < state.maxHearts) {
              state.hearts++;
              addPop(u.x, u.y - 14, '하트 +1', '#ff8fa3');
            } else {
              state.score += 150;
              addPop(u.x, u.y - 14, '+150', '#ff8fa3');
            }
            addSpark(u.x, u.y, '#ff8fa3', 8, 120);
            state.pickups.splice(i, 1);
          }
        }
      }

      function updateBlasts(dt) {
        for (var i = state.blasts.length - 1; i >= 0; i--) {
          state.blasts[i].t -= dt;
          if (state.blasts[i].t <= 0) state.blasts.splice(i, 1);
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
            p.vx *= Math.pow(0.1, dt); p.vy = p.vy * Math.pow(0.1, dt);
          } else if (p.kind === 'debris') {
            p.x += p.vx * dt; p.y += p.vy * dt;
            p.vy += 260 * dt;
          } else if (p.kind === 'ring') {
            p.r += p.vr * dt;
          }
        }
        var pops = state.popups;
        for (var j = pops.length - 1; j >= 0; j--) {
          var t = pops[j];
          t.life -= dt;
          t.y -= 26 * dt;
          if (t.life <= 0) pops.splice(j, 1);
        }
      }

      function updateObjective() {
        if (!state || !state.exit) return;
        var txt;
        if (state.exitOpen) txt = '🚪 열린 출구로 들어가세요!';
        else if (state.boss && !state.boss.dead) txt = '💀 보스를 처치하세요!';
        else if (state.bossDefeated && !state.key.got) txt = '🔑 열쇠를 찾아야 출구가 열려요!';
        else if (state.bossTriggered && !state.boss) txt = '🔑 열쇠를 찾아 출구로!';
        else if (state.key && state.key.got) txt = '📍 출구 근처 보스방으로 가세요!';
        else txt = '🔑 열쇠를 찾아 출구로 가세요!';
        if (objectiveEl.textContent !== txt) objectiveEl.textContent = txt;
      }

      /* ── 게임 오버 · 재시작 ───────────────────────── */
      function gameOver() {
        state.status = 'over';
        state.phase = 'over';
        var isNew = false;
        if (state.score > state.best) {
          state.best = state.score;
          storedBest = state.score;
          isNew = true;
          Arcade.storage.set(BEST_KEY, state.best);
        }
        ovTitle.textContent = 'GAME OVER';
        ovSub.textContent = '스테이지 ' + state.stage + ' 도달 · 탈출 점수';
        ovScore.textContent = Arcade.fmtNumber(state.score) + '점';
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

      /* ── 업데이트 ────────────────────────────────── */
      function update(dt) {
        state.time += dt;
        if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.6);
        if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 2.8);
        if (state.banner) {
          state.bannerT += dt;
          if (state.bannerT > (state.banner.dur || 1.9)) state.banner = null;
        }
        for (var f = state.fxQueue.length - 1; f >= 0; f--) {
          var fx = state.fxQueue[f];
          fx.t -= dt;
          if (fx.t <= 0) { state.fxQueue.splice(f, 1); try { fx.fn(); } catch (err) {} }
        }
        updateParticles(dt);
        updateBlasts(dt);

        if (state.status !== 'playing') return;

        if (state.phase === 'clear') {
          state.phaseT += dt;
          if (state.phaseT > 2.6) startStage(state.stage + 1);
          return;
        }

        updatePlayer(dt);
        if (state.status !== 'playing' || state.phase === 'clear') return;
        updateEnemies(dt);
        if (state.status !== 'playing') return;
        updateBoss(dt);
        if (state.status !== 'playing') return;
        updateBullets(dt);
        updateBombs(dt);
        updatePickups(dt);
        if (state.phase === 'explore' && !state.bossTriggered && state.exit && Math.hypot(state.player.x - state.exit.x, state.player.y - state.exit.y) < TILE * 3.6) {
          startBoss();
        }
      }

      /* ── 그리기 ──────────────────────────────────── */
      function drawTiles(ctx) {
        for (var r = 0; r < ROWS; r++) {
          for (var c = 0; c < COLS; c++) {
            var t = state.grid[idx(c, r)];
            var x = c * TILE, y = r * TILE;
            if (t === STEEL) {
              var g = ctx.createLinearGradient(x, y, x, y + TILE);
              g.addColorStop(0, '#3d4f86');
              g.addColorStop(0.5, '#25335f');
              g.addColorStop(1, '#131c3a');
              ctx.fillStyle = g;
              ctx.fillRect(x, y, TILE, TILE);
              ctx.fillStyle = 'rgba(190,225,255,.35)';
              ctx.fillRect(x, y, TILE, 2);
              ctx.fillStyle = 'rgba(5,9,20,.65)';
              ctx.fillRect(x, y + TILE - 3, TILE, 3);
              ctx.strokeStyle = '#0a1020';
              ctx.lineWidth = 1;
              ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
              ctx.fillStyle = 'rgba(125,243,255,.35)';
              ctx.fillRect(x + 5, y + 5, 3, 3);
              ctx.fillRect(x + TILE - 8, y + 5, 3, 3);
              ctx.fillRect(x + 5, y + TILE - 8, 3, 3);
              ctx.fillRect(x + TILE - 8, y + TILE - 8, 3, 3);
            } else {
              ctx.fillStyle = ((c + r) % 2 === 0) ? '#0f1932' : '#0d162c';
              ctx.fillRect(x, y, TILE, TILE);
              ctx.strokeStyle = 'rgba(125,243,255,.05)';
              ctx.lineWidth = 1;
              ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
              if (t === BRICK) {
                var bg = ctx.createLinearGradient(x, y, x, y + TILE);
                bg.addColorStop(0, '#9a4c37');
                bg.addColorStop(0.55, '#7a3a2a');
                bg.addColorStop(1, '#552620');
                ctx.fillStyle = bg;
                ctx.fillRect(x, y, TILE, TILE);
                ctx.strokeStyle = 'rgba(22,8,10,.75)';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(x, y + 11); ctx.lineTo(x + TILE, y + 11);
                ctx.moveTo(x, y + 22); ctx.lineTo(x + TILE, y + 22);
                ctx.moveTo(x + 16, y); ctx.lineTo(x + 16, y + 11);
                ctx.moveTo(x + 8, y + 11); ctx.lineTo(x + 8, y + 22);
                ctx.moveTo(x + 24, y + 11); ctx.lineTo(x + 24, y + 22);
                ctx.moveTo(x + 16, y + 22); ctx.lineTo(x + 16, y + TILE);
                ctx.stroke();
                ctx.fillStyle = 'rgba(255,170,70,.3)';
                ctx.fillRect(x, y, TILE, 2);
              }
            }
          }
        }
      }

      function drawExit(ctx) {
        var ex = state.exit;
        if (!ex) return;
        var cx = ex.x, cy = ex.y;
        if (!state.exitOpen) {
          ctx.save();
          ctx.fillStyle = '#141a31';
          rr(ctx, cx - 12, cy - 13, 24, 26, 4); ctx.fill();
          ctx.strokeStyle = '#ff4d6d';
          ctx.lineWidth = 2;
          rr(ctx, cx - 12, cy - 13, 24, 26, 4); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,77,109,.8)';
          ctx.lineWidth = 2.5;
          var i;
          for (i = -6; i <= 6; i += 6) {
            ctx.beginPath(); ctx.moveTo(cx + i, cy - 9); ctx.lineTo(cx + i, cy + 8); ctx.stroke();
          }
          // 자물쇠
          ctx.fillStyle = '#ffc83d';
          rr(ctx, cx - 5, cy + 8, 10, 8, 2); ctx.fill();
          ctx.strokeStyle = '#ffc83d';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(cx, cy + 8, 4, Math.PI, 0); ctx.stroke();
          ctx.restore();
        } else {
          var pulse = 0.82 + Math.sin(state.time * 6) * 0.18;
          ctx.save();
          var g = ctx.createRadialGradient(cx, cy, 1, cx, cy, 24);
          g.addColorStop(0, 'rgba(255,255,255,.95)');
          g.addColorStop(0.35, 'rgba(52,245,165,.9)');
          g.addColorStop(0.7, 'rgba(34,227,255,.45)');
          g.addColorStop(1, 'rgba(34,227,255,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(cx, cy, 24 * pulse, 0, TAU); ctx.fill();
          ctx.strokeStyle = '#d8fff0';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(cx, cy, 11 * pulse, 0, TAU); ctx.stroke();
          ctx.restore();
        }
      }

      function drawKey(ctx) {
        var k = state.key;
        if (!k || k.got) return;
        var y = k.y + Math.sin(state.time * 4 + k.phase) * 2.5;
        ctx.save();
        var g = ctx.createRadialGradient(k.x, y, 1, k.x, y, 20);
        g.addColorStop(0, 'rgba(255,224,138,.55)');
        g.addColorStop(1, 'rgba(255,224,138,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(k.x, y, 20, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#ffe08a';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(k.x - 4, y, 5, 0, TAU); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(k.x + 1, y); ctx.lineTo(k.x + 11, y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(k.x + 7, y); ctx.lineTo(k.x + 7, y + 5); ctx.moveTo(k.x + 11, y); ctx.lineTo(k.x + 11, y + 5); ctx.stroke();
        ctx.restore();
      }

      function drawPickups(ctx) {
        for (var i = 0; i < state.pickups.length; i++) {
          var u = state.pickups[i];
          var y = u.y + Math.sin(state.time * 4 + u.t) * 2;
          var g = ctx.createRadialGradient(u.x, y, 1, u.x, y, 14);
          g.addColorStop(0, 'rgba(255,120,150,.5)');
          g.addColorStop(1, 'rgba(255,120,150,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(u.x, y, 14, 0, TAU); ctx.fill();
          ctx.fillStyle = '#ff5c8a';
          ctx.font = '900 15px ' + MONO;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('♥', u.x, y + 1);
        }
      }

      function drawBlasts(ctx) {
        for (var i = 0; i < state.blasts.length; i++) {
          var b = state.blasts[i];
          var k = b.t / b.max;
          var x = b.c * TILE + TILE / 2, y = b.r * TILE + TILE / 2;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = Math.min(1, k * 1.3);
          var g = ctx.createRadialGradient(x, y, 2, x, y, TILE * 0.85);
          g.addColorStop(0, '#ffffff');
          g.addColorStop(0.35, '#ffd166');
          g.addColorStop(0.75, 'rgba(255,120,60,.6)');
          g.addColorStop(1, 'rgba(255,60,30,0)');
          ctx.fillStyle = g;
          ctx.fillRect(b.c * TILE - 4, b.r * TILE - 4, TILE + 8, TILE + 8);
          ctx.strokeStyle = 'rgba(255,230,160,' + (k * 0.9) + ')';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x - 10 * k, y); ctx.lineTo(x + 10 * k, y);
          ctx.moveTo(x, y - 10 * k); ctx.lineTo(x, y + 10 * k);
          ctx.stroke();
          ctx.restore();
        }
      }

      function drawBombs(ctx) {
        for (var i = 0; i < state.bombs.length; i++) {
          var b = state.bombs[i];
          var frac = clamp(b.fuse / b.maxFuse, 0, 1);
          var hot = b.fuse < 0.55;
          var pulse = hot ? (0.75 + Math.sin(state.time * 36) * 0.25) : 1;
          var rad = 11;
          ctx.save();
          ctx.fillStyle = 'rgba(0,0,0,.35)';
          ctx.beginPath(); ctx.ellipse(b.x, b.y + 8, 11, 5, 0, 0, TAU); ctx.fill();
          var g = ctx.createRadialGradient(b.x - 3, b.y - 4, 1, b.x, b.y, rad + 2);
          if (hot) { g.addColorStop(0, '#ffd0c0'); g.addColorStop(0.4, '#ff5c4d'); g.addColorStop(1, '#7a1616'); }
          else { g.addColorStop(0, '#a9b6dd'); g.addColorStop(0.45, '#3a4a7a'); g.addColorStop(1, '#141b33'); }
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(b.x, b.y, rad * pulse, 0, TAU); ctx.fill();
          ctx.strokeStyle = hot ? '#ffe08a' : 'rgba(200,225,255,.5)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          // 심지 스파크
          ctx.strokeStyle = '#c9a26b'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(b.x + 3, b.y - 9); ctx.quadraticCurveTo(b.x + 8, b.y - 15, b.x + 5, b.y - 18); ctx.stroke();
          ctx.fillStyle = hot ? '#fff3c4' : '#ffc83d';
          ctx.beginPath(); ctx.arc(b.x + 5, b.y - 18, hot ? 2.6 + Math.sin(state.time * 40) : 2, 0, TAU); ctx.fill();
          // 남은 시간 원호
          ctx.strokeStyle = 'rgba(255,200,61,.75)';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(b.x, b.y, rad + 4, -Math.PI / 2, -Math.PI / 2 + TAU * frac); ctx.stroke();
          ctx.restore();
        }
      }

      function drawEnemies(ctx) {
        for (var i = 0; i < state.enemies.length; i++) {
          var e = state.enemies[i];
          if (e.dead) continue;
          ctx.save();
          ctx.fillStyle = 'rgba(0,0,0,.35)';
          ctx.beginPath(); ctx.ellipse(e.x, e.y + e.r * 0.75, e.r * 0.95, e.r * 0.45, 0, 0, TAU); ctx.fill();
          if (e.kind === 'slime') {
            var sq = 1 + Math.sin(e.t * 5) * 0.08;
            var g = ctx.createRadialGradient(e.x - 3, e.y - 4, 1, e.x, e.y, e.r + 2);
            g.addColorStop(0, '#c8ffd8'); g.addColorStop(0.45, '#34f5a5'); g.addColorStop(1, '#0d6b52');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.ellipse(e.x, e.y, e.r / sq, e.r * sq, 0, 0, TAU); ctx.fill();
            ctx.strokeStyle = 'rgba(220,255,235,.55)'; ctx.lineWidth = 1.2; ctx.stroke();
            ctx.fillStyle = '#06131a';
            ctx.beginPath(); ctx.arc(e.x - 3.5, e.y - 2, 2.4, 0, TAU); ctx.arc(e.x + 3.5, e.y - 2, 2.4, 0, TAU); ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.arc(e.x - 4.2, e.y - 2.8, 0.9, 0, TAU); ctx.arc(e.x + 2.8, e.y - 2.8, 0.9, 0, TAU); ctx.fill();
          } else if (e.kind === 'runner') {
            var flap = Math.sin(e.t * 16) * 0.6;
            ctx.fillStyle = '#ff3fd8';
            ctx.beginPath(); ctx.moveTo(e.x - 4, e.y); ctx.lineTo(e.x - 13, e.y - 7 + flap * 8); ctx.lineTo(e.x - 7, e.y + 4); ctx.closePath(); ctx.fill();
            ctx.beginPath(); ctx.moveTo(e.x + 4, e.y); ctx.lineTo(e.x + 13, e.y - 7 + flap * 8); ctx.lineTo(e.x + 7, e.y + 4); ctx.closePath(); ctx.fill();
            var g2 = ctx.createRadialGradient(e.x - 2, e.y - 3, 1, e.x, e.y, e.r + 1);
            g2.addColorStop(0, '#ffd0f4'); g2.addColorStop(0.5, '#ff3fd8'); g2.addColorStop(1, '#7a1270');
            ctx.fillStyle = g2;
            ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, TAU); ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.arc(e.x - 3, e.y - 1, 2, 0, TAU); ctx.arc(e.x + 3, e.y - 1, 2, 0, TAU); ctx.fill();
            ctx.fillStyle = '#3a0436';
            ctx.beginPath(); ctx.arc(e.x - 3, e.y - 1, 1, 0, TAU); ctx.arc(e.x + 3, e.y - 1, 1, 0, TAU); ctx.fill();
          } else {
            var g3 = ctx.createRadialGradient(e.x - 3, e.y - 4, 1, e.x, e.y, e.r + 2);
            g3.addColorStop(0, '#e6d4ff'); g3.addColorStop(0.45, '#a65cf0'); g3.addColorStop(1, '#38126e');
            ctx.fillStyle = g3;
            ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, TAU); ctx.fill();
            ctx.strokeStyle = 'rgba(230,210,255,.6)'; ctx.lineWidth = 1.5;
            ctx.beginPath();
            for (var s = 0; s < 8; s++) {
              var a = s / 8 * TAU + e.t * 0.8;
              ctx.moveTo(e.x + Math.cos(a) * e.r, e.y + Math.sin(a) * e.r);
              ctx.lineTo(e.x + Math.cos(a) * (e.r + 4), e.y + Math.sin(a) * (e.r + 4));
            }
            ctx.stroke();
            var eyeR = 3.6 + Math.sin(e.t * 4) * 0.5;
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.arc(e.x, e.y, eyeR, 0, TAU); ctx.fill();
            ctx.fillStyle = '#3c146e';
            ctx.beginPath(); ctx.arc(e.x + Math.cos(Math.atan2(state.player.y - e.y, state.player.x - e.x)) * 1.4, e.y + Math.sin(Math.atan2(state.player.y - e.y, state.player.x - e.x)) * 1.4, 1.7, 0, TAU); ctx.fill();
          }
          if (e.hitFlash > 0) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = Math.min(1, e.hitFlash * 12);
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 3, 0, TAU); ctx.fill();
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = 1;
          }
          ctx.restore();
          if (e.hp < e.maxHp) {
            var bw = Math.max(22, e.r * 2), bh = 3.5;
            var bx = e.x - bw / 2, by = e.y - e.r - 9;
            ctx.fillStyle = 'rgba(6,10,22,.75)';
            rr(ctx, bx - 1.5, by - 1.5, bw + 3, bh + 3, 2.5); ctx.fill();
            var ratio = clamp(e.hp / e.maxHp, 0, 1);
            ctx.fillStyle = ratio > 0.5 ? '#34f5a5' : '#ffc83d';
            rr(ctx, bx, by, Math.max(2, bw * ratio), bh, 2); ctx.fill();
          }
        }
      }

      function drawBoss(ctx) {
        var b = state.boss;
        if (!b) return;
        var p = state.player;
        var rage = b.hp < b.maxHp * 0.5;
        ctx.save();
        // 그림자
        ctx.fillStyle = 'rgba(0,0,0,.4)';
        ctx.beginPath(); ctx.ellipse(b.x, b.y + b.r * 0.95, b.r * 1.05, b.r * 0.4, 0, 0, TAU); ctx.fill();
        // 오라
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        var ag = ctx.createRadialGradient(b.x, b.y, 4, b.x, b.y, b.r * 2.3);
        ag.addColorStop(0, rage ? 'rgba(255,77,109,.55)' : 'rgba(255,63,216,.45)');
        ag.addColorStop(1, 'rgba(255,63,216,0)');
        ctx.fillStyle = ag;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 2.3, 0, TAU); ctx.fill();
        ctx.restore();
        // 회전하는 장갑 링
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.t * 0.9);
        for (var s = 0; s < 8; s++) {
          var a = s / 8 * TAU;
          ctx.save();
          ctx.rotate(a);
          ctx.fillStyle = s % 2 ? '#5b6ea8' : '#33457a';
          ctx.strokeStyle = 'rgba(210,232,255,.5)';
          ctx.lineWidth = 1.2;
          rr(ctx, b.r * 0.78, -5, b.r * 0.52, 10, 3);
          ctx.fill(); ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
        // 코어
        var cg = ctx.createRadialGradient(b.x - 5, b.y - 6, 2, b.x, b.y, b.r);
        if (rage) { cg.addColorStop(0, '#ffe0e6'); cg.addColorStop(0.45, '#ff4d6d'); cg.addColorStop(1, '#5c0f24'); }
        else { cg.addColorStop(0, '#f2d4ff'); cg.addColorStop(0.45, '#c46bff'); cg.addColorStop(1, '#3a146e'); }
        ctx.fillStyle = cg;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(240,225,255,.75)';
        ctx.lineWidth = 2;
        ctx.stroke();
        // 큰 눈 (플레이어 추적)
        var ang = Math.atan2(p.y - b.y, p.x - b.x);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.ellipse(b.x, b.y, b.r * 0.62, b.r * 0.5, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = rage ? '#ff2d55' : '#ff3fd8';
        ctx.beginPath(); ctx.arc(b.x + Math.cos(ang) * b.r * 0.22, b.y + Math.sin(ang) * b.r * 0.22, b.r * 0.3, 0, TAU); ctx.fill();
        ctx.fillStyle = '#14061f';
        ctx.beginPath(); ctx.arc(b.x + Math.cos(ang) * b.r * 0.28, b.y + Math.sin(ang) * b.r * 0.28, b.r * 0.14, 0, TAU); ctx.fill();
        if (b.hitFlash > 0) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = Math.min(1, b.hitFlash * 10);
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 4, 0, TAU); ctx.fill();
        }
        ctx.restore();
      }

      function drawPlayer(ctx) {
        if (state.status === 'over') return;
        var p = state.player;
        ctx.save();
        // 글로우
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        var pg = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 22);
        pg.addColorStop(0, 'rgba(34,227,255,.35)');
        pg.addColorStop(1, 'rgba(34,227,255,0)');
        ctx.fillStyle = pg;
        ctx.beginPath(); ctx.arc(p.x, p.y, 22, 0, TAU); ctx.fill();
        ctx.restore();
        ctx.fillStyle = 'rgba(0,0,0,.4)';
        ctx.beginPath(); ctx.ellipse(p.x, p.y + 9, 10, 5, 0, 0, TAU); ctx.fill();
        if (state.invuln > 0 && Math.floor(state.time * 16) % 2 === 0) ctx.globalAlpha = 0.45;
        var ang = Math.atan2(p.dir.y, p.dir.x);
        // 총
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        ctx.fillStyle = '#2c3a63';
        rr(ctx, 4, -3, 15, 6, 2); ctx.fill();
        ctx.strokeStyle = 'rgba(200,230,255,.6)'; ctx.lineWidth = 1;
        rr(ctx, 4, -3, 15, 6, 2); ctx.stroke();
        ctx.fillStyle = '#ffe08a';
        rr(ctx, 16, -2, 4, 4, 1); ctx.fill();
        ctx.restore();
        // 몸통
        var g = ctx.createRadialGradient(p.x - 4, p.y - 5, 1, p.x, p.y, 13);
        g.addColorStop(0, '#d6fdff');
        g.addColorStop(0.45, '#22e3ff');
        g.addColorStop(1, '#0b5f88');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(230,250,255,.8)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        // 눈 (바라보는 방향)
        var ex = Math.cos(ang) * 3.6, ey = Math.sin(ang) * 3.6;
        var nx = -Math.sin(ang) * 3.1, ny = Math.cos(ang) * 3.1;
        ctx.fillStyle = '#08121f';
        ctx.beginPath(); ctx.arc(p.x + ex + nx, p.y + ey + ny, 1.8, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(p.x + ex - nx, p.y + ey - ny, 1.8, 0, TAU); ctx.fill();
        ctx.restore();
      }

      function drawBullets(ctx) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (var i = 0; i < state.bullets.length; i++) {
          var b = state.bullets[i];
          var g = ctx.createRadialGradient(b.x, b.y, 1, b.x, b.y, 11);
          g.addColorStop(0, 'rgba(255,255,255,.95)');
          g.addColorStop(0.4, 'rgba(125,243,255,.85)');
          g.addColorStop(1, 'rgba(34,227,255,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(b.x, b.y, 11, 0, TAU); ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(b.x, b.y, 2.6, 0, TAU); ctx.fill();
        }
        for (var j = 0; j < state.ebullets.length; j++) {
          var e = state.ebullets[j];
          var g2 = ctx.createRadialGradient(e.x, e.y, 1, e.x, e.y, e.r * 3);
          g2.addColorStop(0, 'rgba(255,255,255,.95)');
          g2.addColorStop(0.35, 'rgba(255,63,216,.85)');
          g2.addColorStop(1, 'rgba(255,63,216,0)');
          ctx.fillStyle = g2;
          ctx.beginPath(); ctx.arc(e.x, e.y, e.r * 3, 0, TAU); ctx.fill();
          ctx.fillStyle = '#ffe0fa';
          ctx.beginPath(); ctx.arc(e.x, e.y, e.r * 0.55, 0, TAU); ctx.fill();
        }
        ctx.restore();
      }

      function drawParticles(ctx) {
        var arr = state.particles;
        for (var i = 0; i < arr.length; i++) {
          var p = arr[i];
          if (p.kind === 'debris') {
            var k = p.life / p.max;
            ctx.save();
            ctx.globalAlpha = Math.min(1, k * 1.5);
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r);
            ctx.restore();
          }
        }
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (var j = 0; j < arr.length; j++) {
          var q = arr[j];
          var kk = q.life / q.max;
          if (q.kind === 'spark') {
            ctx.globalAlpha = Math.min(1, kk * 1.4);
            ctx.fillStyle = q.color;
            ctx.beginPath(); ctx.arc(q.x, q.y, q.r * (0.4 + kk * 0.8), 0, TAU); ctx.fill();
          } else if (q.kind === 'ring') {
            ctx.globalAlpha = kk;
            ctx.strokeStyle = q.color;
            ctx.lineWidth = 3 * kk + 1;
            ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, TAU); ctx.stroke();
          } else if (q.kind === 'flash') {
            ctx.globalAlpha = kk * 0.9;
            var g = ctx.createRadialGradient(q.x, q.y, 1, q.x, q.y, q.r * (1.6 - kk * 0.6));
            g.addColorStop(0, '#ffffff');
            g.addColorStop(0.4, q.color);
            g.addColorStop(1, 'rgba(255,255,0,0)');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(q.x, q.y, q.r * (1.6 - kk * 0.6), 0, TAU); ctx.fill();
          }
        }
        ctx.restore();
        ctx.globalAlpha = 1;
      }

      function drawPopups(ctx) {
        ctx.save();
        ctx.font = '900 12px ' + MONO;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (var i = 0; i < state.popups.length; i++) {
          var t = state.popups[i];
          ctx.globalAlpha = Math.min(1, t.life / 0.4);
          ctx.lineWidth = 3;
          ctx.strokeStyle = 'rgba(6,10,22,.85)';
          ctx.strokeText(t.txt, t.x, t.y);
          ctx.fillStyle = t.color;
          ctx.fillText(t.txt, t.x, t.y);
        }
        ctx.restore();
      }

      function drawBossBar(ctx) {
        var b = state.boss;
        if (!b) return;
        var bw = 320, bh = 13, bx = (W - bw) / 2, by = 18;
        ctx.save();
        ctx.fillStyle = 'rgba(6,10,22,.82)';
        rr(ctx, bx - 3, by - 3, bw + 6, bh + 6, 8); ctx.fill();
        ctx.strokeStyle = 'rgba(255,63,216,.7)';
        ctx.lineWidth = 1.5;
        rr(ctx, bx - 3, by - 3, bw + 6, bh + 6, 8); ctx.stroke();
        var ratio = clamp(b.hp / b.maxHp, 0, 1);
        var g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
        g.addColorStop(0, '#ff3fd8');
        g.addColorStop(0.5, '#ffc83d');
        g.addColorStop(1, '#ff4d6d');
        ctx.fillStyle = g;
        rr(ctx, bx, by, Math.max(4, bw * ratio), bh, 6); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.35)';
        rr(ctx, bx, by, Math.max(4, bw * ratio), bh * 0.42, 5); ctx.fill();
        ctx.fillStyle = '#ffc4f3';
        ctx.font = '900 10px ' + MONO;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillText('BOSS', bx, by - 5);
        ctx.textAlign = 'right';
        ctx.fillText(Math.ceil(b.hp) + ' / ' + b.maxHp, bx + bw, by - 5);
        ctx.restore();
      }

      function drawBanner(ctx) {
        if (!state.banner) return;
        var bn = state.banner;
        var t = state.bannerT;
        var dur = bn.dur || 1.9;
        var a = t < 0.2 ? t / 0.2 : t > dur - 0.35 ? Math.max(0, (dur - t) / 0.35) : 1;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (bn.kind === 'boss') {
          var blink = Math.floor(t * 8) % 2 === 0;
          ctx.fillStyle = 'rgba(6,10,22,.7)';
          ctx.fillRect(0, H * 0.4 - 26, W, 52);
          ctx.strokeStyle = 'rgba(255,63,216,.65)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, H * 0.4 - 26); ctx.lineTo(W, H * 0.4 - 26);
          ctx.moveTo(0, H * 0.4 + 26); ctx.lineTo(W, H * 0.4 + 26);
          ctx.stroke();
          ctx.font = '900 28px ' + MONO;
          ctx.fillStyle = blink ? '#ff8df0' : '#ffc83d';
          ctx.shadowColor = blink ? '#ff3fd8' : '#ffc83d';
          ctx.shadowBlur = 16;
          ctx.fillText(bn.text, W / 2, H * 0.4 + 1);
        } else if (bn.kind === 'clear') {
          ctx.font = '900 30px ' + MONO;
          ctx.fillStyle = '#7dffcf';
          ctx.shadowColor = '#34f5a5';
          ctx.shadowBlur = 20;
          ctx.fillText(bn.text, W / 2, H * 0.36);
        } else {
          ctx.font = '900 34px ' + MONO;
          ctx.fillStyle = '#ffffff';
          ctx.shadowColor = '#22e3ff';
          ctx.shadowBlur = 18;
          ctx.fillText(bn.text, W / 2, H * 0.36);
          ctx.shadowBlur = 0;
          ctx.font = '900 13px ' + MONO;
          ctx.fillStyle = '#7df3ff';
          ctx.fillText('GET READY!', W / 2, H * 0.36 + 30);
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
        // 배경(바닥)
        ctx.fillStyle = '#070b16';
        ctx.fillRect(-10, -10, W + 20, H + 20);
        if (state.grid) {
          drawTiles(ctx);
          drawExit(ctx);
          drawKey(ctx);
          drawPickups(ctx);
          drawBlasts(ctx);
          drawBombs(ctx);
          drawEnemies(ctx);
          drawBoss(ctx);
          drawPlayer(ctx);
          drawBullets(ctx);
          drawParticles(ctx);
          drawPopups(ctx);
          drawBossBar(ctx);
          drawBanner(ctx);
        }
        // CRT 비네트
        var vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.85);
        vg.addColorStop(0, 'rgba(0,0,0,0)');
        vg.addColorStop(1, 'rgba(0,0,0,.45)');
        ctx.fillStyle = vg;
        ctx.fillRect(0, 0, W, H);
        if (state.flash > 0) {
          ctx.fillStyle = 'rgba(255,235,240,' + (state.flash * 0.4) + ')';
          ctx.fillRect(0, 0, W, H);
        }
        ctx.restore();
      }

      function updateHud(force) {
        var scoreTxt = Arcade.fmtNumber(state.score);
        var bestTxt = Arcade.fmtNumber(state.best);
        if (force || scoreEl.textContent !== scoreTxt) scoreEl.textContent = scoreTxt;
        if (force || bestEl.textContent !== bestTxt) bestEl.textContent = bestTxt;
        var stageTxt = String(state.stage);
        if (force || stageEl.textContent !== stageTxt) stageEl.textContent = stageTxt;
        var hearts = '';
        for (var i = 0; i < state.maxHearts; i++) hearts += i < state.hearts ? '♥' : '♡';
        if (force || heartsEl.textContent !== hearts) heartsEl.textContent = hearts;
        updateObjective();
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
      function setKey(name, v) { keys[name] = v; }

      function onKeyDown(e) {
        var k = e.key;
        if (k === 'ArrowLeft' || k === 'a' || k === 'A') { keys.left = true; e.preventDefault(); }
        else if (k === 'ArrowRight' || k === 'd' || k === 'D') { keys.right = true; e.preventDefault(); }
        else if (k === 'ArrowUp' || k === 'w' || k === 'W') { keys.up = true; e.preventDefault(); }
        else if (k === 'ArrowDown' || k === 's' || k === 'S') { keys.down = true; e.preventDefault(); }
        else if (k === ' ' || k === 'Spacebar' || k === 'j' || k === 'J') {
          e.preventDefault();
          keys.fire = true;
          if (state.status === 'over' && !e.repeat) restart();
        }
        else if (k === 'b' || k === 'B' || k === 'k' || k === 'K') {
          e.preventDefault();
          if (!e.repeat) placeBomb();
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
        else if (k === ' ' || k === 'Spacebar' || k === 'j' || k === 'J') keys.fire = false;
      }
      window.addEventListener('keydown', onKeyDown, { signal: ac.signal });
      window.addEventListener('keyup', onKeyUp, { signal: ac.signal });
      window.addEventListener('blur', function () {
        keys.up = keys.down = keys.left = keys.right = keys.fire = false;
      }, { signal: ac.signal });

      function bindHold(btn, name) {
        btn.addEventListener('pointerdown', function (e) {
          e.preventDefault();
          setKey(name, true);
          try { btn.setPointerCapture(e.pointerId); } catch (err) {}
        }, { signal: ac.signal });
        var off = function () { setKey(name, false); };
        btn.addEventListener('pointerup', off, { signal: ac.signal });
        btn.addEventListener('pointercancel', off, { signal: ac.signal });
        btn.addEventListener('lostpointercapture', off, { signal: ac.signal });
        btn.addEventListener('contextmenu', function (e) { e.preventDefault(); }, { signal: ac.signal });
      }
      bindHold($('mz-up'), 'up');
      bindHold($('mz-down'), 'down');
      bindHold($('mz-left'), 'left');
      bindHold($('mz-right'), 'right');
      bindHold(shootBtn, 'fire');
      bombBtn.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        placeBomb();
      }, { signal: ac.signal });
      bombBtn.addEventListener('click', function (e) { e.preventDefault(); }, { signal: ac.signal });

      retryBtn.addEventListener('click', function () { restart(); retryBtn.blur(); }, { signal: ac.signal });

      // 시작
      state = newState();
      startStage(1);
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
