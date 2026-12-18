/* 동구 아케이드 — 게임 13: 동구 브릭 브레이커 (레트로 벽돌깨기) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;

  var W = 480, H = 640;
  var BEST_KEY = 'best_brick';
  var COLS = 8;
  var MX = 20, BH = 24, GAP = 5, TOP0 = 72;
  var BW = (W - MX * 2 - GAP * (COLS - 1)) / COLS;
  var PADDLE_Y = H - 48, PADDLE_H = 14;
  var BALL_R = 7;
  var BASE_SPEED = 330;
  var ITEM_R = 13;
  var MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  var SANS = '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';

  var ROW_COLORS = ['#ff5fa2', '#ffb02e', '#49d7ff', '#5fe08f', '#a98bff', '#ff8a4c'];
  var ITEM_COLORS = { M: '#ff3fd8', W: '#22c55e', L: '#ffc83d', H: '#ff4d6d' };

  var STAGES = [
    { rows: ['11111111', '11111111', '11111111', '22111122'] },
    { rows: ['01111110', '12222221', '12322221', '12222221', '01111110'] },
    { boss: true, rows: ['11111111', '10000001'] },
    { rows: ['10101010', '01010101', '11111111', '22222222', '01111110'] },
    { rows: ['33333333', '12222221', '11111111', '11111111', '00111100'] },
    { boss: true, rows: ['01111110', '11000011', '01111110'] }
  ];

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rand(a, b) { return a + Math.random() * (b - a); }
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

  function heartsText(n) {
    var s = '';
    for (var i = 0; i < n; i++) s += '♥';
    return s || '-';
  }

  Arcade.register({
    id: 'brick',
    title: '동구 브릭 브레이커',
    emoji: '🧱',
    theme: 'brick',
    tags: ['아케이드', '클래식'],
    desc: '패들로 공을 튕겨 다채로운 벽돌을 깨세요! 멀티볼·패들 확장·레이저 아이템과 보스 스테이지가 기다립니다.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    guide:
      '<h2>게임 방법</h2>' +
      '<ul>' +
        '<li>아래 <strong>패들</strong>을 좌우로 움직여 공을 튕겨 위쪽 벽돌을 모두 깨면 <strong>STAGE CLEAR!</strong></li>' +
        '<li><span class="kbd">Space</span>·<span class="kbd">Enter</span> 또는 <strong>발사</strong> 버튼으로 공을 쏘고, <strong>레이저</strong>가 준비되면 같은 버튼으로 위쪽으로 레이저를 발사합니다.</li>' +
        '<li>벽돌을 깨면 가끔 아이템이 떨어져요: <strong>M</strong> 멀티볼(공 3개로 분열) · <strong>W</strong> 패들 확장 · <strong>L</strong> 레이저 6발 · <strong>H</strong> 하트 회복.</li>' +
        '<li>금속 벽돌(2~3번)은 여러 번 맞혀야 깨지고, 점수가 더 높아요. 공을 놓치면 하트가 하나 줄어요.</li>' +
        '<li>3·6·9… 스테이지는 <strong>보스 스테이지</strong>! 움직이는 보스 블록을 공과 레이저로 공격해 체력을 0으로 만드세요. 보스가 쏘는 불똥에 패들이 맞으면 잠시 작아져요.</li>' +
        '<li>PC: <span class="kbd">←</span><span class="kbd">→</span>/<span class="kbd">AD</span> 이동 · 마우스로 패들 이동 · <span class="kbd">Space</span> 발사/레이저. 모바일: 화면을 드래그하거나 ◀ ▶ · 발사 버튼.</li>' +
      '</ul>' +
      '<p>점수는 최고 기록으로 내 브라우저에만 저장됩니다.</p>',

    mount: function (root) {
      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🧱 동구 브릭 브레이커</h1>' +
              '<p class="sub">패들로 공을 튕겨 모든 벽돌을 깨부숴라!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">점수</span><span class="val" id="bb-score">0</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="bb-best">-</span></div>' +
              '<div class="pill"><span class="lbl">스테이지</span><span class="val" id="bb-stage">1</span></div>' +
              '<div class="pill"><span class="lbl">하트</span><span class="val bb-hearts" id="bb-lives">♥♥♥</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="bb-root">' +
            '<div class="bb-stage-wrap">' +
              '<canvas class="bb-canvas" id="bb-canvas" width="480" height="640" role="img" aria-label="동구 브릭 브레이커 게임 화면"></canvas>' +
              '<div class="sh-bossbar" id="bb-bossbar" hidden><span class="lbl">BOSS</span><div class="track"><i id="bb-bossfill"></i></div></div>' +
              '<div class="ac-banner" id="bb-banner" aria-live="polite"></div>' +
              '<div class="result-overlay" id="bb-overlay" role="dialog" aria-label="게임 결과">' +
                '<h3 id="bb-ovtitle">GAME OVER</h3>' +
                '<p id="bb-ovsub"></p>' +
                '<div class="new-record" id="bb-newrec" hidden>🏆 새 기록!</div>' +
                '<div class="big" id="bb-ovscore">0</div>' +
                '<div class="ov-actions"><button class="btn primary" type="button" id="bb-retry">다시 도전</button></div>' +
              '</div>' +
            '</div>' +
            '<div class="bb-controls">' +
              '<button class="btn bb-move" type="button" id="bb-left" aria-label="왼쪽">◀</button>' +
              '<button class="btn primary bb-action" type="button" id="bb-action">🚀 발사</button>' +
              '<button class="btn bb-move" type="button" id="bb-right" aria-label="오른쪽">▶</button>' +
            '</div>' +
            '<p class="bb-hint">PC: <span class="kbd">←</span><span class="kbd">→</span>/<span class="kbd">AD</span> 이동 · <span class="kbd">Space</span> 발사·레이저 · 마우스로 패들 이동 · 모바일: 버튼 또는 화면 드래그</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var canvas = $('bb-canvas');
      var ctx = canvas.getContext('2d');
      var wrap = canvas.parentNode;
      var overlay = $('bb-overlay');
      var ovTitle = $('bb-ovtitle');
      var ovSub = $('bb-ovsub');
      var ovScore = $('bb-ovscore');
      var ovNewRec = $('bb-newrec');
      var retryBtn = $('bb-retry');
      var scoreEl = $('bb-score');
      var bestEl = $('bb-best');
      var stageEl = $('bb-stage');
      var livesEl = $('bb-lives');
      var actionBtn = $('bb-action');
      var leftBtn = $('bb-left');
      var rightBtn = $('bb-right');
      var bannerEl = $('bb-banner');
      var bossBar = $('bb-bossbar');
      var bossFill = $('bb-bossfill');

      var dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var storedBest = Arcade.storage.get(BEST_KEY, null);
      var best = (storedBest === null || storedBest === undefined) ? null : Number(storedBest);

      var state = 'ready'; // ready | playing | clear | over
      var score = 0, stage = 1, lives = 3;
      var stageHasBoss = false;
      var paddle = { cx: W / 2, w: 88, baseW: 88, vx: 0, prevCx: W / 2 };
      var balls = [];
      var bricks = [];
      var items = [];
      var lasers = [];
      var pellets = [];
      var particles = [];
      var boss = null;
      var laser = 0;
      var wideT = 0;
      var shrinkT = 0;
      var keys = { left: false, right: false };
      var bannerT = 0;
      var clearT = 0;
      var time = 0;
      var newRecord = false;
      var ac = new AbortController();
      var rafId = 0, lastTs = 0, destroyed = false;

      /* ── HUD · 배너 ───────────────────────────── */
      function updateHud() {
        scoreEl.textContent = Arcade.fmtNumber(score);
        bestEl.textContent = (best === null || best === undefined) ? '-' : Arcade.fmtNumber(best);
        stageEl.textContent = String(stage);
        livesEl.textContent = heartsText(lives);
      }

      function updateActionBtn() {
        if (state === 'ready') {
          actionBtn.textContent = '🚀 발사';
          actionBtn.classList.add('primary');
        } else if (state === 'playing' && laser > 0) {
          actionBtn.textContent = '⚡ 레이저 ' + laser;
          actionBtn.classList.add('primary');
        } else if (state === 'playing') {
          actionBtn.textContent = '⏳ 비행 중';
          actionBtn.classList.remove('primary');
        } else {
          actionBtn.textContent = '🚀 발사';
          actionBtn.classList.add('primary');
        }
      }

      function showBanner(text, cls, dur) {
        bannerEl.textContent = text;
        bannerEl.className = 'ac-banner show' + (cls ? ' ' + cls : '');
        bannerT = dur || 1.3;
      }

      /* ── 스테이지 구성 ────────────────────────── */
      function loadStage(n) {
        stage = n;
        bricks = [];
        items = [];
        lasers = [];
        pellets = [];
        particles = [];
        boss = null;
        bossBar.hidden = true;

        var def = STAGES[(n - 1) % STAGES.length];
        var loops = Math.floor((n - 1) / STAGES.length);
        stageHasBoss = !!def.boss;
        var top = TOP0;

        if (stageHasBoss) {
          var hp = 26 + n * 6 + loops * 12;
          boss = {
            x: (W - 170) / 2, y: 78, w: 170, h: 78,
            hp: hp, maxHp: hp, dir: Math.random() < 0.5 ? -1 : 1,
            t: 1.8, hitT: 0, wob: 0
          };
          bossBar.hidden = false;
          bossFill.style.width = '100%';
          top = 206;
        }

        for (var r = 0; r < def.rows.length; r++) {
          var row = def.rows[r];
          for (var c = 0; c < COLS; c++) {
            var ch = row.charAt(c);
            if (ch === '0' || ch === '') continue;
            var bhp = Number(ch) + Math.min(2, loops);
            bricks.push({
              x: MX + c * (BW + GAP),
              y: top + r * (BH + GAP),
              w: BW, h: BH,
              hp: bhp, maxHp: bhp,
              color: ROW_COLORS[r % ROW_COLORS.length],
              flash: 0
            });
          }
        }
        updateActionBtn();
      }

      function resetBall() {
        balls = [{ x: paddle.cx, y: PADDLE_Y - BALL_R - 2, vx: 0, vy: 0, stuck: true }];
        state = 'ready';
        updateActionBtn();
      }

      function launch() {
        if (state !== 'ready' || !balls.length) return;
        var b = balls[0];
        var sp = Math.min(BASE_SPEED + 170, BASE_SPEED + (stage - 1) * 15);
        var ang = rand(-0.42, 0.42);
        b.stuck = false;
        b.vx = Math.sin(ang) * sp;
        b.vy = -Math.cos(ang) * sp;
        state = 'playing';
        updateActionBtn();
      }

      function doAction() {
        if (state === 'ready') { launch(); return; }
        if (state === 'playing' && laser > 0) {
          laser--;
          lasers.push({ x: paddle.cx - paddle.w / 2 + 7, y: PADDLE_Y - 4, vy: -780 });
          lasers.push({ x: paddle.cx + paddle.w / 2 - 7, y: PADDLE_Y - 4, vy: -780 });
          updateActionBtn();
        }
      }

      function burst(x, y, color, n) {
        for (var i = 0; i < n; i++) {
          var a = Math.random() * Math.PI * 2;
          var sp = rand(40, 220);
          particles.push({
            x: x, y: y,
            vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
            life: rand(0.35, 0.7), max: 0.7,
            size: rand(3, 6), color: color
          });
        }
      }

      function dropItem(x, y) {
        if (Math.random() > 0.16) return;
        var roll = Math.random();
        var type = roll < 0.32 ? 'M' : roll < 0.62 ? 'W' : roll < 0.86 ? 'L' : 'H';
        items.push({ x: x, y: y, vy: 150, type: type, t: 0 });
      }

      function applyItem(type) {
        if (type === 'M') {
          var cur = balls.slice();
          for (var i = 0; i < cur.length && balls.length < 7; i++) {
            var b = cur[i];
            if (b.stuck) continue;
            for (var s = -1; s <= 1 && balls.length < 7; s += 2) {
              var sp = Math.hypot(b.vx, b.vy) || BASE_SPEED;
              var a = Math.atan2(b.vy, b.vx) + s * 0.5;
              balls.push({ x: b.x, y: b.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, stuck: false });
            }
          }
          showBanner('멀티볼!', '', 0.9);
        } else if (type === 'W') {
          wideT = 15;
          showBanner('패들 확장!', '', 0.9);
        } else if (type === 'L') {
          laser = Math.min(12, laser + 6);
          showBanner('레이저 준비!', '', 0.9);
        } else if (type === 'H') {
          lives = Math.min(4, lives + 1);
          updateHud();
          showBanner('하트 +1', '', 0.9);
        }
        updateActionBtn();
      }

      function hitBrick(b, dmg) {
        if (!b || b.hp <= 0) return;
        b.hp -= dmg;
        b.flash = 0.16;
        score += 10;
        if (b.hp <= 0) {
          score += b.maxHp >= 2 ? 90 : 50;
          burst(b.x + b.w / 2, b.y + b.h / 2, b.color, 9);
          dropItem(b.x + b.w / 2, b.y + b.h / 2);
          var idx = bricks.indexOf(b);
          if (idx >= 0) bricks.splice(idx, 1);
          updateHud();
          checkStageClear();
        } else {
          updateHud();
        }
      }

      function hitBoss(dmg) {
        if (!boss) return;
        boss.hp -= dmg;
        boss.hitT = 0.18;
        boss.wob = 1;
        score += dmg * 4;
        burst(boss.x + boss.w / 2 + rand(-60, 60), boss.y + rand(10, 60), '#ff6b9d', 4);
        bossFill.style.width = Math.max(0, boss.hp / boss.maxHp * 100) + '%';
        updateHud();
        if (boss.hp <= 0) {
          burst(boss.x + boss.w / 2, boss.y + boss.h / 2, '#ffc83d', 28);
          burst(boss.x + boss.w / 2, boss.y + boss.h / 2, '#ff4d6d', 22);
          score += 400 + stage * 50;
          boss = null;
          bossBar.hidden = true;
          pellets = [];
          checkStageClear();
        }
      }

      function checkStageClear() {
        if (state !== 'playing') return;
        var done = stageHasBoss ? !boss : bricks.length === 0;
        if (!done) return;
        state = 'clear';
        clearT = 1.8;
        score += 200 * stage;
        if (lives < 4) lives++;
        balls = [];
        lasers = [];
        pellets = [];
        items = [];
        updateHud();
        showBanner(stageHasBoss ? 'BOSS DOWN!' : 'STAGE ' + stage + ' CLEAR!', 'clear', 1.8);
      }

      function nextStage() {
        loadStage(stage + 1);
        paddle.baseW = 88;
        wideT = 0; shrinkT = 0;
        resetBall();
        updateHud();
        if (stageHasBoss) showBanner('BOSS STAGE!', 'boss', 1.5);
        else showBanner('STAGE ' + stage, '', 1.1);
      }

      function loseLife() {
        lives--;
        updateHud();
        balls = []; lasers = []; pellets = []; items = [];
        wideT = 0; shrinkT = 0;
        updateActionBtn();
        if (lives <= 0) { gameOver(); return; }
        resetBall();
        showBanner('아쉽다! 하트 -1', 'boss', 1.1);
      }

      function gameOver() {
        state = 'over';
        if (best === null || best === undefined || score > best) {
          best = score;
          newRecord = true;
          Arcade.storage.set(BEST_KEY, best);
        }
        updateHud();
        ovTitle.textContent = 'GAME OVER';
        ovSub.textContent = '스테이지 ' + stage + ' · 벽돌을 모두 깨고 보스를 무찌르세요!';
        ovScore.textContent = Arcade.fmtNumber(score) + '점';
        ovNewRec.hidden = !newRecord;
        retryBtn.textContent = '다시 도전';
        overlay.classList.add('show');
        updateActionBtn();
      }

      function restart() {
        overlay.classList.remove('show');
        score = 0; lives = 3; laser = 0; wideT = 0; shrinkT = 0; newRecord = false;
        paddle.baseW = 88; paddle.w = 88; paddle.cx = W / 2; paddle.prevCx = W / 2; paddle.vx = 0;
        keys.left = false; keys.right = false;
        loadStage(1);
        resetBall();
        updateHud();
        showBanner('STAGE 1', '', 1.1);
      }

      /* ── 물리 ─────────────────────────────────── */
      function collideRect(ball, rx, ry, rw, rh) {
        var nx = clamp(ball.x, rx, rx + rw);
        var ny = clamp(ball.y, ry, ry + rh);
        var dx = ball.x - nx, dy = ball.y - ny;
        if (dx * dx + dy * dy > BALL_R * BALL_R) return false;
        var oL = (ball.x + BALL_R) - rx;
        var oR = (rx + rw) - (ball.x - BALL_R);
        var oT = (ball.y + BALL_R) - ry;
        var oB = (ry + rh) - (ball.y - BALL_R);
        var minX = Math.min(oL, oR), minY = Math.min(oT, oB);
        if (minX < minY) {
          if (oL < oR) { ball.x = rx - BALL_R; ball.vx = -Math.abs(ball.vx); }
          else { ball.x = rx + rw + BALL_R; ball.vx = Math.abs(ball.vx); }
        } else {
          if (oT < oB) { ball.y = ry - BALL_R; ball.vy = -Math.abs(ball.vy); }
          else { ball.y = ry + rh + BALL_R; ball.vy = Math.abs(ball.vy); }
        }
        return true;
      }

      function step(dt) {
        var i, j, b;

        // 패들 타이머 · 폭
        if (wideT > 0) { wideT -= dt; if (wideT < 0) wideT = 0; }
        if (shrinkT > 0) { shrinkT -= dt; if (shrinkT < 0) shrinkT = 0; }
        var wantW = paddle.baseW + (wideT > 0 ? 34 : 0);
        if (shrinkT > 0) wantW = Math.max(56, wantW - 26);
        paddle.w = wantW;

        // 패들 이동
        var dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        if (dir !== 0) {
          paddle.cx += dir * 560 * dt;
        }
        paddle.cx = clamp(paddle.cx, 8 + paddle.w / 2, W - 8 - paddle.w / 2);
        paddle.vx = (paddle.cx - paddle.prevCx) / Math.max(0.001, dt);
        paddle.prevCx = paddle.cx;

        if (state === 'ready') {
          if (balls[0]) { balls[0].x = paddle.cx; balls[0].y = PADDLE_Y - BALL_R - 2; }
          return;
        }
        if (state !== 'playing') return;

        // 공
        for (i = balls.length - 1; i >= 0; i--) {
          b = balls[i];
          b.x += b.vx * dt;
          b.y += b.vy * dt;

          if (b.x < 8 + BALL_R) { b.x = 8 + BALL_R; b.vx = Math.abs(b.vx); }
          if (b.x > W - 8 - BALL_R) { b.x = W - 8 - BALL_R; b.vx = -Math.abs(b.vx); }
          if (b.y < 44 + BALL_R) { b.y = 44 + BALL_R; b.vy = Math.abs(b.vy); }

          // 패들
          if (b.vy > 0 && b.y + BALL_R >= PADDLE_Y && b.y - BALL_R <= PADDLE_Y + PADDLE_H + 4 &&
              Math.abs(b.x - paddle.cx) <= paddle.w / 2 + BALL_R) {
            var rel = clamp((b.x - paddle.cx) / (paddle.w / 2 + BALL_R * 0.4), -1, 1);
            var ang = rel * 1.02;
            var sp = Math.hypot(b.vx, b.vy);
            if (sp < 250) sp = 250;
            b.vx = Math.sin(ang) * sp + paddle.vx * 0.1;
            b.vy = -Math.abs(Math.cos(ang)) * sp;
            if (b.vy > -sp * 0.32) b.vy = -sp * 0.32;
            var sp2 = Math.hypot(b.vx, b.vy);
            if (sp2 > 0) { b.vx *= sp / sp2; b.vy *= sp / sp2; }
            b.y = PADDLE_Y - BALL_R;
          }

          // 바닥
          if (b.y - BALL_R > H + 4) { balls.splice(i, 1); continue; }

          // 벽돌
          var hitSomething = false;
          for (j = bricks.length - 1; j >= 0; j--) {
            var br = bricks[j];
            if (collideRect(b, br.x, br.y, br.w, br.h)) {
              hitBrick(br, 1);
              hitSomething = true;
              break;
            }
          }
          if (hitSomething || state !== 'playing') continue;

          // 보스
          if (boss && b.bossHitCd === undefined) b.bossHitCd = 0;
          if (boss) {
            if (b.bossHitCd > 0) b.bossHitCd -= dt;
            if (b.bossHitCd <= 0 && collideRect(b, boss.x, boss.y, boss.w, boss.h)) {
              b.bossHitCd = 0.12;
              hitBoss(1);
            }
          }
        }

        if (state !== 'playing') return;

        // 레이저
        for (i = lasers.length - 1; i >= 0; i--) {
          var lz = lasers[i];
          lz.y += lz.vy * dt;
          var gone = false;
          for (j = bricks.length - 1; j >= 0; j--) {
            var b2 = bricks[j];
            if (lz.x >= b2.x && lz.x <= b2.x + b2.w && lz.y <= b2.y + b2.h && lz.y >= b2.y - 8) {
              hitBrick(b2, 1);
              lz.hit = 0.1;
              gone = true;
              break;
            }
          }
          if (!gone && boss && lz.x >= boss.x && lz.x <= boss.x + boss.w && lz.y <= boss.y + boss.h && lz.y >= boss.y) {
            hitBoss(6);
            lz.hit = 0.1;
            gone = true;
          }
          if (gone || lz.y < 38) lasers.splice(i, 1);
        }

        if (state !== 'playing') return;

        // 보스
        if (boss) {
          boss.x += boss.dir * (70 + stage * 6) * dt;
          if (boss.x < 14) { boss.x = 14; boss.dir = 1; }
          if (boss.x + boss.w > W - 14) { boss.x = W - 14 - boss.w; boss.dir = -1; }
          if (boss.hitT > 0) boss.hitT -= dt;
          boss.t -= dt;
          if (boss.t <= 0) {
            boss.t = Math.max(1.15, 2.5 - stage * 0.05);
            var px = boss.x + boss.w / 2, py = boss.y + boss.h - 6;
            var ddx = paddle.cx - px, ddy = PADDLE_Y - py;
            var dd = Math.hypot(ddx, ddy) || 1;
            var psp = 150 + Math.min(90, stage * 5);
            pellets.push({ x: px, y: py, vx: ddx / dd * psp, vy: ddy / dd * psp });
          }
        }

        // 불똥
        for (i = pellets.length - 1; i >= 0; i--) {
          var p = pellets[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.y >= PADDLE_Y && p.y <= PADDLE_Y + PADDLE_H + 8 &&
              Math.abs(p.x - paddle.cx) <= paddle.w / 2 + 6) {
            shrinkT = 5;
            burst(p.x, p.y, '#ffb02e', 8);
            pellets.splice(i, 1);
            showBanner('패들 축소!', 'boss', 0.9);
            continue;
          }
          if (p.y > H + 20 || p.x < -20 || p.x > W + 20) pellets.splice(i, 1);
        }

        // 아이템
        for (i = items.length - 1; i >= 0; i--) {
          var it = items[i];
          it.t += dt;
          it.y += it.vy * dt;
          if (it.y + ITEM_R >= PADDLE_Y && it.y - ITEM_R <= PADDLE_Y + PADDLE_H + 4 &&
              Math.abs(it.x - paddle.cx) <= paddle.w / 2 + ITEM_R) {
            applyItem(it.type);
            burst(it.x, it.y, ITEM_COLORS[it.type], 6);
            items.splice(i, 1);
            continue;
          }
          if (it.y > H + 30) items.splice(i, 1);
        }

        // 파티클
        for (i = particles.length - 1; i >= 0; i--) {
          var pt = particles[i];
          pt.life -= dt;
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.vy += 320 * dt;
          if (pt.life <= 0) particles.splice(i, 1);
        }

        // 벽돌 플래시
        for (i = 0; i < bricks.length; i++) {
          if (bricks[i].flash > 0) bricks[i].flash -= dt;
        }

        // 공 모두 잃음
        if (balls.length === 0) loseLife();
      }

      /* ── 그리기 ───────────────────────────────── */
      function drawBrick(b) {
        var x = b.x, y = b.y, w = b.w, h = b.h;
        var g = ctx.createLinearGradient(0, y, 0, y + h);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.18, b.color);
        g.addColorStop(1, '#151b4e');
        ctx.save();
        if (b.flash > 0) ctx.globalAlpha = 0.75;
        rr(ctx, x, y, w, h, 6);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#0c1240';
        ctx.stroke();
        // 윗면 하이라이트
        ctx.fillStyle = 'rgba(255,255,255,.5)';
        rr(ctx, x + 4, y + 3, w - 8, 4, 2);
        ctx.fill();
        // 단단한 벽돌 표시
        if (b.maxHp >= 2) {
          ctx.strokeStyle = 'rgba(255,255,255,.9)';
          ctx.lineWidth = 2;
          rr(ctx, x + 3.5, y + 3.5, w - 7, h - 7, 3.5);
          ctx.stroke();
          ctx.fillStyle = '#fff';
          ctx.font = '900 10px ' + MONO;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(b.hp), x + w / 2, y + h / 2 + 1);
        }
        if (b.flash > 0) {
          ctx.fillStyle = 'rgba(255,255,255,' + (b.flash / 0.16 * 0.7).toFixed(2) + ')';
          rr(ctx, x, y, w, h, 6);
          ctx.fill();
        }
        ctx.restore();
      }

      function drawBoss() {
        var bx = boss.x, by = boss.y, bw = boss.w, bh = boss.h;
        var wob = boss.wob > 0 ? Math.sin(time * 70) * 3 * boss.wob : 0;
        ctx.save();
        ctx.translate(bx + bw / 2 + wob, by + bh / 2);
        // 몸통
        var g = ctx.createLinearGradient(0, -bh / 2, 0, bh / 2);
        g.addColorStop(0, '#ff8fd0');
        g.addColorStop(0.5, '#c037f0');
        g.addColorStop(1, '#4a0f8a');
        rr(ctx, -bw / 2, -bh / 2, bw, bh, 18);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#0c1240';
        ctx.stroke();
        // 왕관
        ctx.beginPath();
        ctx.moveTo(-44, -bh / 2 + 2);
        ctx.lineTo(-50, -bh / 2 - 24);
        ctx.lineTo(-22, -bh / 2 - 8);
        ctx.lineTo(0, -bh / 2 - 30);
        ctx.lineTo(22, -bh / 2 - 8);
        ctx.lineTo(50, -bh / 2 - 24);
        ctx.lineTo(44, -bh / 2 + 2);
        ctx.closePath();
        ctx.fillStyle = '#ffd43b';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#0c1240';
        ctx.stroke();
        ctx.fillStyle = '#ff4d6d';
        ctx.beginPath(); ctx.arc(0, -bh / 2 - 4, 5, 0, Math.PI * 2); ctx.fill();
        // 눈
        var blink = (Math.sin(time * 2.2) > 0.96) ? 0.2 : 1;
        for (var s = -1; s <= 1; s += 2) {
          ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.ellipse(s * 34, -8, 20, 17 * blink, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#1c2258';
          ctx.beginPath(); ctx.arc(s * 34 + Math.sign(paddle.cx - (bx + bw / 2)) * 5, -8, 8, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.arc(s * 34 + Math.sign(paddle.cx - (bx + bw / 2)) * 5 + 2, -11, 2.5, 0, Math.PI * 2); ctx.fill();
        }
        // 입
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#0c1240';
        ctx.beginPath();
        ctx.moveTo(-34, 20);
        for (var k = -34; k <= 34; k += 8) ctx.lineTo(k + 4, 20 + ((k / 8) % 2 === 0 ? 8 : -2));
        ctx.stroke();
        if (boss.hitT > 0) {
          ctx.fillStyle = 'rgba(255,255,255,' + (boss.hitT / 0.18 * 0.65).toFixed(2) + ')';
          rr(ctx, -bw / 2, -bh / 2, bw, bh, 18);
          ctx.fill();
        }
        ctx.restore();
        if (boss.wob > 0) boss.wob = Math.max(0, boss.wob - 0.08);
      }

      function drawPaddle() {
        var pw = paddle.w, ph = PADDLE_H;
        var x = paddle.cx - pw / 2, y = PADDLE_Y;
        var g = ctx.createLinearGradient(0, y, 0, y + ph);
        if (shrinkT > 0) {
          g.addColorStop(0, '#ffe0e6'); g.addColorStop(1, '#ff5c7a');
        } else if (wideT > 0) {
          g.addColorStop(0, '#e6ffe9'); g.addColorStop(1, '#22c55e');
        } else {
          g.addColorStop(0, '#e8fbff'); g.addColorStop(1, '#22c4e8');
        }
        rr(ctx, x, y, pw, ph, 7);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#0c1240';
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.65)';
        rr(ctx, x + 5, y + 3, pw - 10, 3.5, 2);
        ctx.fill();
        if (laser > 0) {
          ctx.fillStyle = '#ffe27a';
          ctx.strokeStyle = '#0c1240';
          ctx.lineWidth = 2;
          rr(ctx, x - 2, y - 5, 8, 9, 2); ctx.fill(); ctx.stroke();
          rr(ctx, x + pw - 6, y - 5, 8, 9, 2); ctx.fill(); ctx.stroke();
        }
      }

      function render() {
        // 배경
        var bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#1a2266');
        bg.addColorStop(0.55, '#121a52');
        bg.addColorStop(1, '#0b1038');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        // 별 · 장식
        for (var i = 0; i < 26; i++) {
          var sx = (i * 71 + 23) % W;
          var sy = 40 + ((i * 137 + 41) % (H - 120));
          var tw = 0.35 + 0.35 * Math.sin(time * 1.8 + i);
          ctx.fillStyle = 'rgba(160,200,255,' + tw.toFixed(2) + ')';
          ctx.beginPath(); ctx.arc(sx, sy, (i % 3 === 0) ? 2 : 1.2, 0, Math.PI * 2); ctx.fill();
        }
        // 좌우 벽
        ctx.fillStyle = 'rgba(125,243,255,.28)';
        ctx.fillRect(0, 0, 6, H);
        ctx.fillRect(W - 6, 0, 6, H);
        ctx.fillStyle = 'rgba(255,255,255,.12)';
        ctx.fillRect(6, 0, 2, H);
        ctx.fillRect(W - 8, 0, 2, H);

        if (state === 'clear' || state === 'over') {
          // 남은 요소는 그대로 그린다
        }

        for (i = 0; i < bricks.length; i++) drawBrick(bricks[i]);
        if (boss) drawBoss();

        // 아이템
        for (i = 0; i < items.length; i++) {
          var it = items[i];
          var wob = Math.sin(it.t * 8) * 2;
          ctx.save();
          ctx.translate(it.x + wob, it.y);
          rr(ctx, -ITEM_R, -ITEM_R, ITEM_R * 2, ITEM_R * 2, 7);
          ctx.fillStyle = ITEM_COLORS[it.type];
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = '#0c1240';
          ctx.stroke();
          ctx.fillStyle = '#fff';
          ctx.font = '900 15px ' + MONO;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(it.type, 0, 1);
          ctx.restore();
        }

        // 레이저
        for (i = 0; i < lasers.length; i++) {
          var lz = lasers[i];
          ctx.fillStyle = 'rgba(255,226,122,.35)';
          ctx.fillRect(lz.x - 4, lz.y - 6, 8, 24);
          ctx.fillStyle = '#ffe27a';
          ctx.fillRect(lz.x - 2, lz.y - 14, 4, 22);
          ctx.fillStyle = '#fff';
          ctx.fillRect(lz.x - 1, lz.y - 12, 2, 16);
        }

        // 불똥
        for (i = 0; i < pellets.length; i++) {
          var p = pellets[i];
          var pg = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, 11);
          pg.addColorStop(0, '#fff7c2');
          pg.addColorStop(0.5, '#ffb02e');
          pg.addColorStop(1, 'rgba(255,90,40,0)');
          ctx.fillStyle = pg;
          ctx.beginPath(); ctx.arc(p.x, p.y, 11, 0, Math.PI * 2); ctx.fill();
        }

        drawPaddle();

        // 공
        for (i = 0; i < balls.length; i++) {
          var b = balls[i];
          var bgl = ctx.createRadialGradient(b.x, b.y, 1, b.x, b.y, BALL_R * 2.2);
          bgl.addColorStop(0, 'rgba(255,255,255,.95)');
          bgl.addColorStop(0.45, 'rgba(125,243,255,.55)');
          bgl.addColorStop(1, 'rgba(125,243,255,0)');
          ctx.fillStyle = bgl;
          ctx.beginPath(); ctx.arc(b.x, b.y, BALL_R * 2.2, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = '#35c8ff';
          ctx.stroke();
        }

        // 파티클
        for (i = 0; i < particles.length; i++) {
          var pt = particles[i];
          ctx.globalAlpha = Math.max(0, pt.life / pt.max);
          ctx.fillStyle = pt.color;
          ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
        }
        ctx.globalAlpha = 1;

        // 안내 문구
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (state === 'ready') {
          ctx.fillStyle = 'rgba(255,255,255,.92)';
          ctx.font = '900 14px ' + SANS;
          ctx.fillText('SPACE · 발사 버튼으로 공을 쏘세요!', W / 2, PADDLE_Y - 46);
        } else if (state === 'playing' && laser > 0) {
          ctx.fillStyle = '#ffe27a';
          ctx.font = '900 13px ' + SANS;
          ctx.fillText('⚡ 레이저 ' + laser + '발 준비! Space · 레이저 버튼', W / 2, PADDLE_Y - 40);
        }
      }

      /* ── 메인 루프 ────────────────────────────── */
      function frame(ts) {
        if (destroyed) return;
        if (!lastTs) lastTs = ts;
        var dt = Math.min(0.04, (ts - lastTs) / 1000);
        lastTs = ts;
        time += dt;

        if (bannerT > 0) {
          bannerT -= dt;
          if (bannerT <= 0) bannerEl.classList.remove('show');
        }

        if (state === 'clear') {
          clearT -= dt;
          // 파티클만 살짝 계속
          for (var pi = particles.length - 1; pi >= 0; pi--) {
            var pp = particles[pi];
            pp.life -= dt; pp.x += pp.vx * dt; pp.y += pp.vy * dt; pp.vy += 320 * dt;
            if (pp.life <= 0) particles.splice(pi, 1);
          }
          if (clearT <= 0) nextStage();
        } else if (state !== 'over') {
          var steps = Math.max(1, Math.min(6, Math.ceil(dt / 0.008)));
          var sdt = dt / steps;
          for (var s = 0; s < steps; s++) {
            if (state === 'playing' || state === 'ready') step(sdt);
            if (state === 'over' || state === 'clear') break;
          }
        }

        render();
        rafId = window.requestAnimationFrame(frame);
      }

      /* ── 입력 ─────────────────────────────────── */
      function holdButton(btn, key) {
        btn.addEventListener('pointerdown', function (e) {
          e.preventDefault();
          keys[key] = true;
          try { btn.setPointerCapture(e.pointerId); } catch (err) {}
        }, { signal: ac.signal });
        var stop = function () { keys[key] = false; };
        btn.addEventListener('pointerup', stop, { signal: ac.signal });
        btn.addEventListener('pointercancel', stop, { signal: ac.signal });
        btn.addEventListener('lostpointercapture', stop, { signal: ac.signal });
      }
      holdButton(leftBtn, 'left');
      holdButton(rightBtn, 'right');

      actionBtn.addEventListener('click', function () { doAction(); actionBtn.blur(); }, { signal: ac.signal });
      retryBtn.addEventListener('click', function () { restart(); retryBtn.blur(); }, { signal: ac.signal });

      function canvasPos(e) {
        var r = canvas.getBoundingClientRect();
        return {
          x: (e.clientX - r.left) / r.width * W,
          y: (e.clientY - r.top) / r.height * H
        };
      }

      canvas.addEventListener('pointermove', function (e) {
        if (state === 'over' || state === 'clear') return;
        var p = canvasPos(e);
        paddle.cx = clamp(p.x, 8 + paddle.w / 2, W - 8 - paddle.w / 2);
      }, { signal: ac.signal });

      canvas.addEventListener('pointerdown', function (e) {
        if (state === 'over' || state === 'clear') return;
        e.preventDefault();
        var p = canvasPos(e);
        paddle.cx = clamp(p.x, 8 + paddle.w / 2, W - 8 - paddle.w / 2);
        if (state === 'ready') doAction();
      }, { signal: ac.signal });

      window.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { keys.left = true; e.preventDefault(); }
        else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { keys.right = true; e.preventDefault(); }
        else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) doAction(); }
      }, { signal: ac.signal });

      window.addEventListener('keyup', function (e) {
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
        else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
      }, { signal: ac.signal });

      /* ── 시작 ─────────────────────────────────── */
      loadStage(1);
      resetBall();
      updateHud();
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
