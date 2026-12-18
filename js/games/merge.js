/* 동구 아케이드 — 게임 14: 동구 후르츠 머지 (과일 합치기 물리 퍼즐) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;

  var W = 480, H = 640;
  var BEST_KEY = 'best_merge';
  var BOX_L = 34, BOX_R = 446, BOX_TOP = 58, BOX_BOTTOM = 622;
  var DANGER_Y = 112;
  var AIM_Y = 42;
  var GRAV = 1500;
  var MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  var SANS = '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';

  var FRUITS = [
    { name: '체리', emoji: '🍒', r: 15, color: '#ff4f6d', score: 2 },
    { name: '딸기', emoji: '🍓', r: 20, color: '#ff5c7a', score: 4 },
    { name: '포도', emoji: '🍇', r: 26, color: '#9b6bff', score: 8 },
    { name: '귤', emoji: '🍊', r: 33, color: '#ff9f2e', score: 16 },
    { name: '사과', emoji: '🍎', r: 41, color: '#ff5347', score: 32 },
    { name: '배', emoji: '🍐', r: 49, color: '#bfd94f', score: 64 },
    { name: '복숭아', emoji: '🍑', r: 58, color: '#ff9db8', score: 128 },
    { name: '파인애플', emoji: '🍍', r: 68, color: '#ffc93a', score: 256 },
    { name: '멜론', emoji: '🍈', r: 79, color: '#8fdd63', score: 512 },
    { name: '수박', emoji: '🍉', r: 91, color: '#3fcf6a', score: 1024 }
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

  Arcade.register({
    id: 'merge',
    title: '동구 후르츠 머지',
    emoji: '🍉',
    theme: 'merge',
    tags: ['퍼즐', '전략'],
    desc: '작은 과일을 떨어뜨려 같은 과일끼리 합치세요! 체리부터 수박까지 키우는 중독성 퍼즐.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    guide:
      '<h2>게임 방법</h2>' +
      '<ul>' +
        '<li>위에서 과일을 조준해 떨어뜨리면, <strong>같은 과일끼리 닿을 때</strong> 한 단계 큰 과일로 합쳐집니다.</li>' +
        '<li>순서: 체리 → 딸기 → 포도 → 귤 → 사과 → 배 → 복숭아 → 파인애플 → 멜론 → <strong>수박</strong>! 수박끼리 만나면 크게 터지며 점수를 줍니다.</li>' +
        '<li>합칠 때마다 점수가 오르고, 짧은 시간 안에 연달아 합치면 <strong>콤보</strong> 배수가 붙어요.</li>' +
        '<li>과일이 <strong>빨간 위험선</strong> 위에서 1.5초 넘게 머물면 게임 오버! 큰 과일이 위로 쌓이지 않게 조심하세요.</li>' +
        '<li>PC: 마우스를 움직여 조준하고 <strong>클릭</strong>(또는 <span class="kbd">←</span><span class="kbd">→</span> 이동 · <span class="kbd">Space</span> 낙하). 모바일: 화면을 움직여 조준하고 떼면 떨어져요. ◀ ▶ · 떨어뜨리기 버튼도 돼요.</li>' +
        '<li>오른쪽(모바일 아래)의 <strong>다음 과일</strong>을 보고 자리를 미리 계획하세요.</li>' +
      '</ul>' +
      '<p>점수는 최고 기록으로 내 브라우저에만 저장됩니다.</p>',

    mount: function (root) {
      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🍉 동구 후르츠 머지</h1>' +
              '<p class="sub">같은 과일을 합쳐 수박까지 키워라!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">점수</span><span class="val" id="fm-score">0</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="fm-best">-</span></div>' +
              '<div class="pill"><span class="lbl">콤보</span><span class="val" id="fm-combo">x1</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="fm-root">' +
            '<div class="fm-stage-wrap">' +
              '<canvas class="fm-canvas" id="fm-canvas" width="480" height="640" role="img" aria-label="동구 후르츠 머지 게임 화면"></canvas>' +
              '<div class="ac-banner" id="fm-banner" aria-live="polite"></div>' +
              '<div class="result-overlay" id="fm-overlay" role="dialog" aria-label="게임 결과">' +
                '<h3 id="fm-ovtitle">GAME OVER</h3>' +
                '<p id="fm-ovsub"></p>' +
                '<div class="new-record" id="fm-newrec" hidden>🏆 새 기록!</div>' +
                '<div class="big" id="fm-ovscore">0</div>' +
                '<div class="ov-actions"><button class="btn primary" type="button" id="fm-retry">다시 도전</button></div>' +
              '</div>' +
            '</div>' +
            '<div class="fm-controls">' +
              '<button class="btn fm-move" type="button" id="fm-left" aria-label="왼쪽">◀</button>' +
              '<button class="btn primary fm-drop" type="button" id="fm-drop">⬇ 떨어뜨리기</button>' +
              '<button class="btn fm-move" type="button" id="fm-right" aria-label="오른쪽">▶</button>' +
              '<div class="fm-next">다음 과일 <b id="fm-next-emoji">🍒</b><span id="fm-next-name">체리</span></div>' +
            '</div>' +
            '<p class="fm-hint">PC: 마우스 조준 · 클릭 낙하 · <span class="kbd">←</span><span class="kbd">→</span> 조준 · <span class="kbd">Space</span> 낙하 · 모바일: 화면을 움직여 조준하고 떼면 낙하</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var canvas = $('fm-canvas');
      var ctx = canvas.getContext('2d');
      var overlay = $('fm-overlay');
      var ovTitle = $('fm-ovtitle');
      var ovSub = $('fm-ovsub');
      var ovScore = $('fm-ovscore');
      var ovNewRec = $('fm-newrec');
      var retryBtn = $('fm-retry');
      var scoreEl = $('fm-score');
      var bestEl = $('fm-best');
      var comboEl = $('fm-combo');
      var bannerEl = $('fm-banner');
      var leftBtn = $('fm-left');
      var rightBtn = $('fm-right');
      var dropBtn = $('fm-drop');
      var nextEmojiEl = $('fm-next-emoji');
      var nextNameEl = $('fm-next-name');

      var dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var storedBest = Arcade.storage.get(BEST_KEY, null);
      var best = (storedBest === null || storedBest === undefined) ? null : Number(storedBest);

      var state = 'playing'; // playing | over
      var score = 0;
      var combo = 0;
      var comboT = 0;
      var fruits = [];
      var popups = [];
      var sparks = [];
      var aimX = W / 2;
      var curLevel = 0;
      var nextLevel = 0;
      var dropCd = 0;
      var keys = { left: false, right: false };
      var dragging = false;
      var time = 0;
      var bannerT = 0;
      var newRecord = false;
      var ac = new AbortController();
      var rafId = 0, lastTs = 0, destroyed = false;

      function pickLevel() {
        var r = Math.random();
        if (r < 0.35) return 0;
        if (r < 0.65) return 1;
        if (r < 0.85) return 2;
        return 3;
      }

      function updateNextUi() {
        nextEmojiEl.textContent = FRUITS[nextLevel].emoji;
        nextNameEl.textContent = FRUITS[nextLevel].name;
      }

      function updateHud() {
        scoreEl.textContent = Arcade.fmtNumber(score);
        bestEl.textContent = (best === null || best === undefined) ? '-' : Arcade.fmtNumber(best);
        comboEl.textContent = 'x' + Math.max(1, combo);
      }

      function showBanner(text, cls, dur) {
        bannerEl.textContent = text;
        bannerEl.className = 'ac-banner show' + (cls ? ' ' + cls : '');
        bannerT = dur || 1.0;
      }

      function makeFruit(level, x, y, vx, vy) {
        var r = FRUITS[level].r;
        return {
          level: level, x: x, y: y, vx: vx || 0, vy: vy || 0,
          r: r, mass: r * r * 0.01, ang: 0, angVel: 0,
          born: time, pop: 0.18, danger: 0, dead: false
        };
      }

      function clampAim(x) {
        var r = FRUITS[curLevel].r;
        return clamp(x, BOX_L + r + 2, BOX_R - r - 2);
      }

      function dropFruit() {
        if (state !== 'playing' || dropCd > 0) return;
        var r = FRUITS[curLevel].r;
        var x = clamp(aimX, BOX_L + r + 2, BOX_R - r - 2);
        fruits.push(makeFruit(curLevel, x, AIM_Y, 0, 60));
        curLevel = nextLevel;
        nextLevel = pickLevel();
        dropCd = 0.45;
        aimX = clampAim(aimX);
        updateNextUi();
      }

      function addPopup(x, y, text, color, life) {
        popups.push({ x: x, y: y, text: text, color: color || '#ffe27a', t: 0, life: life || 0.9 });
      }

      function burst(x, y, color, n, power) {
        for (var i = 0; i < n; i++) {
          var a = Math.random() * Math.PI * 2;
          var sp = rand(60, power || 260);
          sparks.push({
            x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
            life: rand(0.3, 0.65), max: 0.65, size: rand(3, 7), color: color
          });
        }
      }

      function addScore(base, x, y, isBig) {
        if (comboT > 0) combo++; else combo = 1;
        comboT = 1.5;
        var mult = 1 + 0.25 * (combo - 1);
        var gain = Math.round(base * mult);
        score += gain;
        addPopup(x, y, '+' + gain, isBig ? '#ffe27a' : '#ffffff', 0.95);
        if (combo >= 2) addPopup(x, y - 24, '콤보 x' + combo + '!', '#ff8fd0', 1.05);
        updateHud();
      }

      function mergePair(a, b) {
        var ia = fruits.indexOf(a), ib = fruits.indexOf(b);
        if (ia < 0 || ib < 0) return;
        var newLevel = a.level + 1;
        var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        var vx = (a.vx + b.vx) / 2, vy = (a.vy + b.vy) / 2 - 70;
        var colorA = FRUITS[a.level].color;
        // 큰 인덱스부터 지워 안전하게 제거
        if (ia > ib) { fruits.splice(ia, 1); fruits.splice(ib, 1); }
        else { fruits.splice(ib, 1); fruits.splice(ia, 1); }
        burst(mx, my, colorA, 8, 190);

        if (newLevel >= FRUITS.length) {
          // 수박 + 수박 = 대폭발
          burst(mx, my, '#3fcf6a', 26, 340);
          burst(mx, my, '#ff5fa2', 16, 300);
          addScore(2000, mx, my - 10, true);
          addPopup(mx, my - 48, '수박 터짐!', '#ffe27a', 1.2);
          showBanner('수박 터짐!', 'clear', 1.0);
        } else {
          var nf = makeFruit(newLevel, mx, clamp(my, BOX_TOP + FRUITS[newLevel].r, BOX_BOTTOM - FRUITS[newLevel].r), vx, vy);
          nf.pop = 0.2;
          fruits.push(nf);
          addScore(FRUITS[newLevel].score, mx, my - FRUITS[newLevel].r * 0.4, newLevel >= 8);
          if (newLevel === FRUITS.length - 1) {
            showBanner('수박 완성!', 'clear', 1.1);
          }
        }
      }

      function tryMerges() {
        for (var pass = 0; pass < 8; pass++) {
          var found = false;
          for (var i = 0; i < fruits.length && !found; i++) {
            var a = fruits[i];
            for (var j = i + 1; j < fruits.length; j++) {
              var b = fruits[j];
              if (a.level !== b.level) continue;
              var dx = b.x - a.x, dy = b.y - a.y;
              var lim = a.r + b.r + 2.5;
              if (dx * dx + dy * dy <= lim * lim) {
                mergePair(a, b);
                found = true;
                break;
              }
            }
          }
          if (!found) break;
        }
      }

      function step(dt) {
        var i, j;

        if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) bannerEl.classList.remove('show'); }
        if (dropCd > 0) dropCd -= dt;
        if (comboT > 0) { comboT -= dt; if (comboT <= 0 && combo > 0) { combo = 0; updateHud(); } }

        // 조준 이동
        var dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        if (dir !== 0) aimX = clampAim(aimX + dir * 320 * dt);

        if (state !== 'playing') return;

        // 물리 적분
        for (i = 0; i < fruits.length; i++) {
          var f = fruits[i];
          f.vy += GRAV * dt;
          f.vx *= (1 - 0.12 * dt);
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          f.ang += f.angVel * dt;
          f.angVel *= (1 - 0.8 * dt);
          if (f.pop > 0) f.pop -= dt;

          // 벽
          if (f.x - f.r < BOX_L) {
            f.x = BOX_L + f.r;
            if (f.vx < 0) f.vx = -f.vx * 0.22;
            f.angVel = -f.vy / f.r * 0.8;
          } else if (f.x + f.r > BOX_R) {
            f.x = BOX_R - f.r;
            if (f.vx > 0) f.vx = -f.vx * 0.22;
            f.angVel = f.vy / f.r * 0.8;
          }
          if (f.y + f.r > BOX_BOTTOM) {
            f.y = BOX_BOTTOM - f.r;
            if (f.vy > 0) f.vy = -f.vy * 0.14;
            f.vx *= (1 - 3.2 * dt);
            f.angVel = f.vx / f.r;
            if (Math.abs(f.vy) < 14) f.vy = 0;
          }
        }

        // 원-원 충돌
        for (i = 0; i < fruits.length; i++) {
          var a = fruits[i];
          for (j = i + 1; j < fruits.length; j++) {
            var b = fruits[j];
            var dx = b.x - a.x, dy = b.y - a.y;
            var minD = a.r + b.r;
            if (Math.abs(dx) >= minD || Math.abs(dy) >= minD) continue;
            var d2 = dx * dx + dy * dy;
            if (d2 >= minD * minD) continue;
            var d = Math.sqrt(d2) || 0.001;
            var nx = dx / d, ny = dy / d;
            var overlap = minD - d;
            var total = a.mass + b.mass;
            var pa = b.mass / total, pb = a.mass / total;
            a.x -= nx * overlap * pa;
            a.y -= ny * overlap * pa;
            b.x += nx * overlap * pb;
            b.y += ny * overlap * pb;
            var rvx = b.vx - a.vx, rvy = b.vy - a.vy;
            var vn = rvx * nx + rvy * ny;
            if (vn < 0) {
              var rest = 0.12;
              var imp = -(1 + rest) * vn / (1 / a.mass + 1 / b.mass);
              a.vx -= imp * nx / a.mass; a.vy -= imp * ny / a.mass;
              b.vx += imp * nx / b.mass; b.vy += imp * ny / b.mass;
              var tx = -ny, ty = nx;
              var vt = rvx * tx + rvy * ty;
              var jt = -vt * 0.1 / (1 / a.mass + 1 / b.mass);
              a.vx -= jt * tx / a.mass; a.vy -= jt * ty / a.mass;
              b.vx += jt * tx / b.mass; b.vy += jt * ty / b.mass;
              a.angVel += vt / a.r * 0.03;
              b.angVel -= vt / b.r * 0.03;
            }
          }
        }

        // 벽/바닥 보정 (충돌 후 다시 한 번)
        for (i = 0; i < fruits.length; i++) {
          var g = fruits[i];
          if (g.x - g.r < BOX_L) g.x = BOX_L + g.r;
          if (g.x + g.r > BOX_R) g.x = BOX_R - g.r;
          if (g.y + g.r > BOX_BOTTOM) g.y = BOX_BOTTOM - g.r;
        }

        // 합치기
        tryMerges();
        if (state !== 'playing') return;

        // 위험선 판정
        var dangerNow = false;
        for (i = 0; i < fruits.length; i++) {
          var q = fruits[i];
          var speed = Math.hypot(q.vx, q.vy);
          if (q.y - q.r < DANGER_Y && speed < 80 && time - q.born > 0.7) {
            q.danger += dt;
            dangerNow = true;
          } else {
            q.danger = Math.max(0, q.danger - dt * 2);
          }
          if (q.danger > 1.5) { gameOver(); return; }
        }
        if (dangerNow) dangerGlow = 1; else dangerGlow = Math.max(0, dangerGlow - dt * 3);

        // 팝업 · 파티클
        for (i = popups.length - 1; i >= 0; i--) {
          popups[i].t += dt;
          if (popups[i].t > popups[i].life) popups.splice(i, 1);
        }
        for (i = sparks.length - 1; i >= 0; i--) {
          var s = sparks[i];
          s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 420 * dt;
          if (s.life <= 0) sparks.splice(i, 1);
        }
      }

      var dangerGlow = 0;

      function gameOver() {
        state = 'over';
        if (best === null || best === undefined || score > best) {
          best = score;
          newRecord = true;
          Arcade.storage.set(BEST_KEY, best);
        }
        updateHud();
        ovTitle.textContent = 'GAME OVER';
        ovSub.textContent = '과일이 위험선을 넘었어요! 더 큰 과일을 노려 보세요.';
        ovScore.textContent = Arcade.fmtNumber(score) + '점';
        ovNewRec.hidden = !newRecord;
        retryBtn.textContent = '다시 도전';
        overlay.classList.add('show');
      }

      function restart() {
        overlay.classList.remove('show');
        score = 0; combo = 0; comboT = 0; newRecord = false;
        fruits = []; popups = []; sparks = [];
        aimX = W / 2; dropCd = 0;
        curLevel = pickLevel();
        nextLevel = pickLevel();
        state = 'playing';
        time = 0; lastTs = 0;
        updateNextUi();
        updateHud();
      }

      /* ── 그리기 ───────────────────────────────── */
      function drawFruit(f) {
        var r = f.r;
        var s = 1;
        if (f.pop > 0) s = 1 + Math.sin((1 - Math.max(0, f.pop) / 0.2) * Math.PI) * 0.14;
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.ang);
        ctx.scale(s, s);

        // 그림자
        ctx.fillStyle = 'rgba(20,40,90,.18)';
        ctx.beginPath(); ctx.ellipse(2, 4, r, r, 0, 0, Math.PI * 2); ctx.fill();

        // 몸통
        var col = FRUITS[f.level].color;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fillStyle = col; ctx.fill();
        var g = ctx.createLinearGradient(0, -r, 0, r);
        g.addColorStop(0, 'rgba(255,255,255,.62)');
        g.addColorStop(0.45, 'rgba(255,255,255,.05)');
        g.addColorStop(1, 'rgba(18,28,78,.36)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
        ctx.lineWidth = Math.max(3, r * 0.09);
        ctx.strokeStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
        ctx.lineWidth = Math.max(1.5, r * 0.045);
        ctx.strokeStyle = '#0c1240';
        ctx.beginPath(); ctx.arc(0, 0, r + ctx.lineWidth * 0.5, 0, Math.PI * 2); ctx.stroke();

        // 윤기
        ctx.fillStyle = 'rgba(255,255,255,.55)';
        ctx.beginPath(); ctx.ellipse(-r * 0.36, -r * 0.42, r * 0.24, r * 0.14, -0.6, 0, Math.PI * 2); ctx.fill();

        // 이모지
        ctx.font = '700 ' + Math.round(r * 1.28) + 'px ' + SANS;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(FRUITS[f.level].emoji, 0, r * 0.04);
        ctx.restore();

        // 위험 표시
        if (f.danger > 0.3) {
          ctx.save();
          ctx.globalAlpha = Math.min(0.7, (f.danger - 0.3) * 1.2);
          ctx.strokeStyle = '#ff4d6d';
          ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(f.x, f.y, r + 4, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
      }

      function render() {
        // 배경
        var bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#1d2a78');
        bg.addColorStop(0.5, '#16205e');
        bg.addColorStop(1, '#0c123c');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        for (var i = 0; i < 24; i++) {
          var sx = (i * 83 + 17) % W;
          var sy = (i * 113 + 29) % H;
          var tw = 0.25 + 0.3 * Math.sin(time * 1.6 + i);
          ctx.fillStyle = 'rgba(170,205,255,' + tw.toFixed(2) + ')';
          ctx.beginPath(); ctx.arc(sx, sy, (i % 4 === 0) ? 2 : 1.2, 0, Math.PI * 2); ctx.fill();
        }

        // 상자 프레임
        ctx.save();
        rr(ctx, BOX_L - 12, BOX_TOP - 12, BOX_R - BOX_L + 24, BOX_BOTTOM - BOX_TOP + 24, 18);
        var fg = ctx.createLinearGradient(0, BOX_TOP - 12, 0, BOX_BOTTOM + 12);
        fg.addColorStop(0, '#ffe27a');
        fg.addColorStop(0.5, '#ffb02e');
        fg.addColorStop(1, '#e07800');
        ctx.fillStyle = fg;
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#0c1240';
        ctx.stroke();
        ctx.restore();

        // 유리 상자 안
        ctx.save();
        rr(ctx, BOX_L, BOX_TOP, BOX_R - BOX_L, BOX_BOTTOM - BOX_TOP, 10);
        var ig = ctx.createLinearGradient(0, BOX_TOP, 0, BOX_BOTTOM);
        ig.addColorStop(0, '#f4fbff');
        ig.addColorStop(0.5, '#e3f3ff');
        ig.addColorStop(1, '#c9e6ff');
        ctx.fillStyle = ig;
        ctx.fill();
        ctx.clip();

        // 위험선
        var dcol = dangerGlow > 0 ? 'rgba(255,77,109,' + (0.55 + 0.4 * Math.abs(Math.sin(time * 12))) + ')' : 'rgba(255,77,109,.55)';
        ctx.strokeStyle = dcol;
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 8]);
        ctx.beginPath(); ctx.moveTo(BOX_L, DANGER_Y); ctx.lineTo(BOX_R, DANGER_Y); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = dcol;
        ctx.font = '900 11px ' + MONO;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillText('DANGER LINE', BOX_L + 8, DANGER_Y - 4);

        // 상자 안 과일들
        for (i = 0; i < fruits.length; i++) drawFruit(fruits[i]);

        // 콤보 타이머 바 (상자 위)
        // 파티클
        for (i = 0; i < sparks.length; i++) {
          var s = sparks[i];
          ctx.globalAlpha = Math.max(0, s.life / s.max);
          ctx.fillStyle = s.color;
          ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
        }
        ctx.globalAlpha = 1;

        // 팝업
        for (i = 0; i < popups.length; i++) {
          var p = popups[i];
          var k = p.t / p.life;
          ctx.globalAlpha = Math.max(0, 1 - k * k);
          ctx.fillStyle = p.color;
          ctx.strokeStyle = '#0c1240';
          ctx.lineWidth = 4;
          ctx.font = '900 18px ' + SANS;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          var py = p.y - k * 38;
          ctx.strokeText(p.text, p.x, py);
          ctx.fillText(p.text, p.x, py);
        }
        ctx.globalAlpha = 1;
        ctx.restore();

        // 조준 중인 과일 + 낙하선
        if (state === 'playing') {
          var cr = FRUITS[curLevel].r;
          var cx = clamp(aimX, BOX_L + cr + 2, BOX_R - cr - 2);
          ctx.save();
          ctx.strokeStyle = 'rgba(28,34,88,.35)';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 7]);
          ctx.beginPath(); ctx.moveTo(cx, AIM_Y + cr + 4); ctx.lineTo(cx, BOX_BOTTOM - 8); ctx.stroke();
          ctx.setLineDash([]);
          var hover = makeFruit(curLevel, cx, AIM_Y + Math.sin(time * 4) * 2, 0, 0);
          hover.ang = Math.sin(time * 2) * 0.08;
          drawFruit(hover);
          ctx.restore();
        }

        // 다음 과일 (좌상단 미니 배지)
        ctx.save();
        rr(ctx, 10, 8, 104, 38, 12);
        ctx.fillStyle = 'rgba(28,34,88,.82)';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ffe27a';
        ctx.stroke();
        ctx.fillStyle = '#ffe27a';
        ctx.font = '900 10px ' + MONO;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('NEXT', 20, 19);
        ctx.font = '700 20px ' + SANS;
        ctx.fillText(FRUITS[nextLevel].emoji, 20, 34);
        ctx.fillStyle = '#fff';
        ctx.font = '900 13px ' + SANS;
        ctx.fillText(FRUITS[nextLevel].name, 48, 30);
        ctx.restore();

        // 위험 경고
        if (dangerGlow > 0 && state === 'playing') {
          ctx.save();
          ctx.globalAlpha = Math.min(0.9, dangerGlow);
          ctx.fillStyle = '#ff4d6d';
          ctx.font = '900 15px ' + SANS;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('⚠ 위험! 과일이 위험선을 넘었어요!', W / 2, DANGER_Y + 22);
          ctx.restore();
        }
      }

      /* ── 루프 ─────────────────────────────────── */
      function frame(ts) {
        if (destroyed) return;
        if (!lastTs) lastTs = ts;
        var dt = Math.min(0.04, (ts - lastTs) / 1000);
        lastTs = ts;
        time += dt;

        var steps = Math.max(1, Math.min(5, Math.ceil(dt / 0.008)));
        var sdt = dt / steps;
        for (var s = 0; s < steps; s++) step(sdt);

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

      dropBtn.addEventListener('click', function () { dropFruit(); dropBtn.blur(); }, { signal: ac.signal });
      retryBtn.addEventListener('click', function () { restart(); retryBtn.blur(); }, { signal: ac.signal });

      function canvasX(e) {
        var r = canvas.getBoundingClientRect();
        return (e.clientX - r.left) / r.width * W;
      }

      canvas.addEventListener('pointerdown', function (e) {
        if (state !== 'playing') return;
        e.preventDefault();
        dragging = true;
        aimX = clampAim(canvasX(e));
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      }, { signal: ac.signal });

      canvas.addEventListener('pointermove', function (e) {
        if (state !== 'playing') return;
        aimX = clampAim(canvasX(e));
      }, { signal: ac.signal });

      canvas.addEventListener('pointerup', function (e) {
        if (state !== 'playing' || !dragging) return;
        dragging = false;
        aimX = clampAim(canvasX(e));
        dropFruit();
      }, { signal: ac.signal });

      canvas.addEventListener('pointercancel', function () { dragging = false; }, { signal: ac.signal });

      window.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { keys.left = true; e.preventDefault(); }
        else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { keys.right = true; e.preventDefault(); }
        else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) dropFruit(); }
      }, { signal: ac.signal });

      window.addEventListener('keyup', function (e) {
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
        else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
      }, { signal: ac.signal });

      /* ── 시작 ─────────────────────────────────── */
      curLevel = pickLevel();
      nextLevel = pickLevel();
      aimX = clampAim(W / 2);
      updateNextUi();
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
