/* 동구 아케이드 — 게임 16: 동구 갤럭시 디펜더 (갤러그풍 레트로 슈팅) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };

  var W = 480, H = 640;
  var BEST_KEY = 'best_defender';
  var MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  var SANS = '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';

  var FORM_X0 = 44, FORM_DX = 56;
  var FORM_Y0 = 98, FORM_DY = 46;
  var EB_CAP = 64;
  var WARN_LEAD = 1.15;
  var RAID_EDGES = ['L', 'R', 'TR', 'TL', 'L', 'R', 'BR', 'BL'];
  var RAID_EDGES_EARLY = ['L', 'R', 'TR', 'TL'];

  /* 오리지널 픽셀 아트 (2프레임) */
  var SPRITES = {
    0: [
      ['..1111..', '.111111.', '11222211', '11311311', '11222211', '.111111.', '.1.11.1.', '1......1'],
      ['..1111..', '.111111.', '11222211', '11311311', '11222211', '.111111.', '1.1..1.1', '.1.11.1.']
    ],
    1: [
      ['2......2', '21....12', '21111112', '11311311', '21111112', '.211112.', '..2..2..', '.2.22.2.'],
      ['2......2', '21....12', '21111112', '11311311', '21111112', '.211112.', '.2.22.2.', '2.2..2.2']
    ],
    2: [
      ['...2222...', '..211112..', '.21111112.', '2113113112', '2111111112', '.21111112.', '..2.11.2..', '.2.2..2.2.'],
      ['...2222...', '..211112..', '.21111112.', '2113113112', '2111111112', '.21111112.', '...2112...', '..2.22.2..']
    ]
  };

  /* 웨이브가 오를수록 한 방에 안 터지도록 체력 한 단계 상향 (기본 1→2, 2→3) */
  var E_TYPES = {
    0: { hp: 2, pts: 100, r: 14, px: 3.2, colors: { '1': '#7dff5a', '2': '#ffd43b', '3': '#ffffff' } },
    1: { hp: 2, pts: 150, r: 14, px: 3.2, colors: { '1': '#58b7ff', '2': '#ff5fa2', '3': '#ffffff' } },
    2: { hp: 3, pts: 300, r: 19, px: 3.4, colors: { '1': '#ff7a8a', '2': '#c08bff', '3': '#ffffff' } }
  };
  var BONUS_COLORS = { '1': '#ffe27a', '2': '#ff8fd0', '3': '#ffffff' };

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
  function bez(p0, p1, p2, p3, t) {
    var u = 1 - t;
    var a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
    return {
      x: a * p0.x + b * p1.x + c * p2.x + d * p3.x,
      y: a * p0.y + b * p1.y + c * p2.y + d * p3.y
    };
  }
  function turnToward(cur, target, maxStep) {
    var d = target - cur;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    if (d > maxStep) return cur + maxStep;
    if (d < -maxStep) return cur - maxStep;
    return target;
  }
  function heartsText(n) {
    var s = '';
    for (var i = 0; i < n; i++) s += '♥';
    return s || '-';
  }

  Arcade.register({
    id: 'defender',
    title: '동구 갤럭시 디펜더',
    emoji: '👾',
    theme: 'defender',
    tags: ['슈팅', '아케이드'],
    desc: '사방에서 몰려드는 외계인 함대를 360° 자동 조준 사격으로 격추하라! 웨이브 진행과 더블 샷 파워업, 보너스 스테이지까지.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    controls: '←→/AD 이동 · Space 필살기 · 드래그 이동 · 360° 자동 조준 사격 (모바일: 버튼/드래그)',
    mount: function (root) {
      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>👾 동구 갤럭시 디펜더</h1>' +
              '<p class="sub">사방에서 몰려드는 외계인 함대를 360° 자동 조준 사격으로 격추하라!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">점수</span><span class="val" id="gd-score">0</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="gd-best">-</span></div>' +
              '<div class="pill"><span class="lbl">웨이브</span><span class="val" id="gd-wave">1</span></div>' +
              '<div class="pill"><span class="lbl">하트</span><span class="val gd-hearts" id="gd-lives">♥♥♥</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="gd-root">' +
            '<div class="gd-stage-wrap">' +
              '<canvas class="gd-canvas" id="gd-canvas" width="480" height="640" role="img" aria-label="동구 갤럭시 디펜더 게임 화면"></canvas>' +
              '<div class="ac-banner" id="gd-banner" aria-live="polite"></div>' +
              '<div class="result-overlay" id="gd-overlay" role="dialog" aria-label="게임 결과">' +
                '<h3 id="gd-ovtitle">GAME OVER</h3>' +
                '<p id="gd-ovsub"></p>' +
                '<div class="new-record" id="gd-newrec" hidden>🏆 새 기록!</div>' +
                '<div class="big" id="gd-ovscore">0</div>' +
                '<div class="ov-actions"><button class="btn primary" type="button" id="gd-retry">다시 도전</button></div>' +
              '</div>' +
            '</div>' +
            '<div class="gd-bar">' +
              '<div class="gd-meta"><span class="gd-label">파워</span><span class="gd-pips" id="gd-power">■□□</span></div>' +
              '<button class="btn accent gd-bomb" type="button" id="gd-bomb">💥 필살기 <span id="gd-bombn">1</span></button>' +
              '<div class="gd-meta"><span class="gd-label">실드</span><span class="gd-pips" id="gd-shield">OFF</span></div>' +
              '<div class="gd-move">' +
                '<button class="btn gd-movebtn" type="button" id="gd-left" aria-label="왼쪽">◀</button>' +
                '<button class="btn gd-movebtn" type="button" id="gd-right" aria-label="오른쪽">▶</button>' +
              '</div>' +
            '</div>' +
            '<p class="gd-hint">PC: <span class="kbd">←</span><span class="kbd">→</span>/<span class="kbd">AD</span> 이동 · <span class="kbd">Space</span> 필살기 · 드래그 이동 · 360° 자동 조준 사격 · 모바일: ◀ ▶ 버튼 또는 화면 드래그</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var canvas = $('gd-canvas');
      var ctx = canvas.getContext('2d');
      var overlay = $('gd-overlay');
      var ovTitle = $('gd-ovtitle');
      var ovSub = $('gd-ovsub');
      var ovScore = $('gd-ovscore');
      var ovNewRec = $('gd-newrec');
      var retryBtn = $('gd-retry');
      var scoreEl = $('gd-score');
      var bestEl = $('gd-best');
      var waveEl = $('gd-wave');
      var livesEl = $('gd-lives');
      var powerEl = $('gd-power');
      var shieldEl = $('gd-shield');
      var bombBtn = $('gd-bomb');
      var bombNEl = $('gd-bombn');
      var bannerEl = $('gd-banner');
      var leftBtn = $('gd-left');
      var rightBtn = $('gd-right');

      var dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var storedBest = Arcade.storage.get(BEST_KEY, null);
      var best = (storedBest === null || storedBest === undefined) ? null : Number(storedBest);

      var stars = [];
      for (var si = 0; si < 78; si++) {
        stars.push({
          x: Math.random() * W, y: Math.random() * H,
          s: rand(18, 95), r: rand(0.7, 2.0),
          a: rand(0.35, 0.95), layer: si % 3
        });
      }

      var phase = 'intro'; // intro | play | clear | over
      var introT = 0;
      var clearT = 0;
      var time = 0;
      var wave = 1;
      var bonusStage = false;
      var bonusTotal = 0;
      var bonusKilled = 0;
      var score = 0;
      var enemies = [];
      var bullets = [];
      var ebullets = [];
      var powerups = [];
      var particles = [];
      var warnings = [];
      var queue = [];
      var spawnCursor = 0;
      var elapsed = 0;
      var diveT = 1.5;
      var fireT = 0;
      var formShootT = 1.8;
      var bannerT = 0;
      var newRecord = false;

      var player = {
        x: W / 2, y: 586, r: 14,
        lives: 3, power: 1, shield: 0, bombs: 1,
        invuln: 0, aim: -Math.PI / 2, target: null
      };
      var keys = { left: false, right: false };
      var dragging = false;
      var dragOffset = 0;

      var ac = new AbortController();
      var rafId = 0, lastTs = 0, destroyed = false;

      /* ── HUD ──────────────────────────────────── */
      function updateHud() {
        scoreEl.textContent = Arcade.fmtNumber(score);
        bestEl.textContent = (best === null || best === undefined) ? '-' : Arcade.fmtNumber(best);
        waveEl.textContent = String(wave) + (bonusStage ? ' 🎁' : '');
        livesEl.textContent = heartsText(player.lives);
        var p = '';
        for (var i = 0; i < 3; i++) p += i < player.power ? '■' : '□';
        powerEl.textContent = p;
        shieldEl.textContent = player.shield > 0 ? 'ON x' + player.shield : 'OFF';
        bombNEl.textContent = String(player.bombs);
        bombBtn.classList.toggle('off', player.bombs <= 0);
      }

      function showBanner(text, cls, dur) {
        bannerEl.textContent = text;
        bannerEl.className = 'ac-banner show' + (cls ? ' ' + cls : '');
        bannerT = dur || 1.2;
      }

      /* ── 웨이브 구성 ──────────────────────────── */
      function waveHpBonus(n) { return 0; }

      function pickRaidEdge(n, k) {
        var pool = n >= 2 ? RAID_EDGES : RAID_EDGES_EARLY;
        return pool[(k + n) % pool.length];
      }

      /* 측면(L/R)·대각선 위 모서리(TL/TR)·후방 아래 모서리(BL/BR)에서 진입하는 기습 편대 경로 */
      function makeRaidPlan(edge, n) {
        var spd = 150 + Math.min(100, n * 6);
        if (edge === 'L' || edge === 'R') {
          var y0 = rand(150, 505);
          var y1 = clamp(y0 + rand(-90, 90), 130, 520);
          var x0 = edge === 'L' ? -34 : W + 34;
          var x3 = edge === 'L' ? W + 34 : -34;
          return {
            start: { x: x0, y: y0 }, speed: spd,
            wps: [
              { x: edge === 'L' ? rand(110, 190) : W - rand(110, 190), y: clamp(y0 + rand(-45, 45), 120, 520) },
              { x: edge === 'L' ? rand(280, 360) : W - rand(280, 360), y: clamp((y0 + y1) / 2 + rand(-40, 40), 120, 530) },
              { x: x3, y: y1 }
            ],
            warn: { side: edge, x: edge === 'L' ? 26 : W - 26, y: y0, ang: edge === 'L' ? 0 : Math.PI, rear: false }
          };
        }
        if (edge === 'TL' || edge === 'TR') {
          var l = edge === 'TL' ? 1 : -1;
          return {
            start: { x: l > 0 ? -32 : W + 32, y: -32 }, speed: spd,
            wps: [
              { x: l > 0 ? rand(110, 190) : W - rand(110, 190), y: rand(160, 250) },
              { x: l > 0 ? rand(290, 370) : W - rand(290, 370), y: rand(340, 450) },
              { x: l > 0 ? W + 34 : -34, y: rand(430, 540) }
            ],
            warn: { side: edge, x: l > 0 ? 32 : W - 32, y: 34, ang: l > 0 ? Math.PI / 4 : Math.PI * 3 / 4, rear: false }
          };
        }
        // BL / BR — 아래쪽 모서리에서 대각선으로 올라오는 후방 기습
        var l2 = edge === 'BL' ? 1 : -1;
        return {
          start: { x: l2 > 0 ? -26 : W + 26, y: H + 26 }, speed: spd + 12,
          wps: [
            { x: l2 > 0 ? rand(80, 140) : W - rand(80, 140), y: rand(482, 518) },
            { x: l2 > 0 ? rand(180, 260) : W - rand(180, 260), y: rand(360, 430) },
            { x: l2 > 0 ? rand(290, 370) : W - rand(290, 370), y: rand(200, 280) },
            { x: l2 > 0 ? W + 34 : -34, y: rand(110, 190) }
          ],
          warn: { side: edge, x: l2 > 0 ? 32 : W - 32, y: H - 34, ang: l2 > 0 ? -Math.PI / 4 : -Math.PI * 3 / 4, rear: true }
        };
      }

      function startWave(n) {
        wave = n;
        bonusStage = (n % 4 === 0);
        enemies = [];
        bullets = [];
        ebullets = [];
        powerups = [];
        particles = [];
        warnings = [];
        queue = [];
        spawnCursor = 0;
        elapsed = 0;
        diveT = 1.5;
        fireT = 0;
        formShootT = 1.8;
        bonusTotal = 0;
        bonusKilled = 0;

        if (bonusStage) {
          for (var i = 0; i < 36; i++) {
            queue.push({ bonus: true, raid: false, side: (i % 2 === 0 ? 1 : -1), row: Math.floor(i / 6), col: i % 6, delay: 0.15 + i * 0.08, warned: false });
          }
          bonusTotal = 36;
          showBanner('BONUS STAGE!', 'clear', 1.5);
          introT = 1.4;
        } else {
          // 편대: 웨이브 1~2는 3줄(24), 3~4는 4줄(32), 5부터 5줄(40)
          var rowsN = Math.min(5, 3 + Math.floor((n - 1) / 2));
          var cols = 8;
          var idx = 0;
          for (var r = 0; r < rowsN; r++) {
            for (var c = 0; c < cols; c++) {
              var type;
              if (r === rowsN - 1 && n >= 2) type = 2;
              else if (r === 0 && n >= 5) type = 2;
              else type = ((r + c) % 2 === 0) ? 1 : 0;
              queue.push({
                bonus: false, raid: false, type: type, row: r, col: c,
                side: (c < cols / 2 ? 1 : -1),
                style: (c + r * 2) % 3,
                delay: 0.65 + idx * 0.13, warned: false
              });
              idx++;
            }
          }
          // 측면·대각선·후방에서 번갈아 들어오는 기습 편대 (웨이브마다 7~16기)
          var raidN = Math.min(16, 6 + Math.floor(n * 1.2));
          var spacing = clamp(13.5 / raidN, 0.85, 2.0);
          var tRaid = 2.4;
          for (var k = 0; k < raidN; k++) {
            var edge = pickRaidEdge(n, k);
            queue.push({
              bonus: false, raid: true, edge: edge, plan: makeRaidPlan(edge, n),
              type: (n >= 3 && k % 5 === 4) ? 2 : (k % 2 === 0 ? 0 : 1),
              row: 0, col: k % 8, side: 1, warned: false,
              delay: tRaid
            });
            tRaid += spacing * rand(0.85, 1.25);
          }
          queue.sort(function (a, b) { return a.delay - b.delay; });
          showBanner('WAVE ' + n, 'boss', 1.2);
          introT = 1.0;
        }
        SND.play('wave');
        phase = 'intro';
        updateHud();
      }

      function spawnRaider(spec) {
        var def = E_TYPES[spec.type];
        var hp = def.hp + waveHpBonus(wave);
        var wps = [];
        for (var i = 0; i < spec.plan.wps.length; i++) wps.push({ x: spec.plan.wps[i].x, y: spec.plan.wps[i].y });
        enemies.push({
          bonus: false, raid: true, type: spec.type, hp: hp, maxHp: hp, pts: def.pts + 50, r: def.r,
          x: spec.plan.start.x, y: spec.plan.start.y,
          slotX: 0, slotY: 0, col: spec.col, row: 0, side: 1,
          state: 'raid', t: 0, dur: 0, p0: null, p1: null, p2: null, p3: null,
          ang: 0, flash: 0, frame: 0, vx: 0, vy: 0,
          wps: wps, wpIdx: 0, speed: spec.plan.speed,
          shootT: 0.55 + Math.random() * 0.55
        });
      }

      function spawnEnemy(spec) {
        if (spec.bonus) {
          var y0 = 66 + spec.row * 50;
          enemies.push({
            bonus: true, raid: false, type: 1, hp: 1, pts: 200, r: 14,
            x: spec.side > 0 ? -40 : W + 40, y: y0,
            baseY: y0 + (spec.col % 2 ? 16 : -8),
            vx: spec.side * (126 + wave * 4),
            phase: spec.col * 0.9 + spec.row * 1.4,
            state: 'bonus', ang: 0, flash: 0, frame: 0, col: spec.col, row: spec.row
          });
          return;
        }
        if (spec.raid) { spawnRaider(spec); return; }
        var def = E_TYPES[spec.type];
        var slotX = FORM_X0 + spec.col * FORM_DX;
        var slotY = FORM_Y0 + spec.row * FORM_DY;
        var side = spec.side;
        var p0, p1, p2;
        if (spec.style === 0) {
          // 좌우 바깥 위쪽에서 큰 호를 그리며 (기존 진입로)
          p0 = { x: side > 0 ? -46 : W + 46, y: 66 + spec.row * 18 };
          p1 = { x: side > 0 ? 115 : W - 115, y: -80 };
          p2 = { x: W / 2 + (side > 0 ? -70 : 70), y: 36 + spec.row * 14 };
        } else if (spec.style === 1) {
          // 좌우 측면 중단 높이에서 대각선으로 미끄러지듯 합류
          p0 = { x: side > 0 ? -44 : W + 44, y: 140 + spec.row * 26 };
          p1 = { x: side > 0 ? 70 : W - 70, y: 90 + spec.row * 20 };
          p2 = { x: slotX + (side > 0 ? -56 : 56), y: slotY - 34 };
        } else {
          // 위쪽에서 곧장 강하해 합류
          p0 = { x: slotX + (side > 0 ? -50 : 50), y: -42 };
          p1 = { x: slotX + (side > 0 ? -22 : 22), y: 8 };
          p2 = { x: slotX, y: slotY - 58 };
        }
        var p3 = { x: slotX, y: slotY };
        var hp = def.hp + waveHpBonus(wave);
        enemies.push({
          bonus: false, raid: false, type: spec.type, hp: hp, maxHp: hp,
          pts: def.pts, r: def.r,
          x: p0.x, y: p0.y, slotX: slotX, slotY: slotY,
          col: spec.col, row: spec.row, side: side,
          state: 'enter', t: 0, dur: 1.45 + spec.row * 0.1 + (spec.col % 3) * 0.07,
          p0: p0, p1: p1, p2: p2, p3: p3,
          ang: 0, flash: 0, frame: 0, vx: 0, vy: 0,
          wps: null, wpIdx: 0, speed: 0, shootT: 0.5
        });
      }

      function startDive(e) {
        e.state = 'dive';
        e.side = Math.random() < 0.5 ? -1 : 1;
        var px = player.x;
        e.speed = 185 + Math.min(150, wave * 8);
        e.wps = [
          { x: clamp(e.x + e.side * 70, 20, W - 20), y: e.y + 100 },
          { x: clamp(px + rand(-80, 80), 30, W - 30), y: 420 },
          { x: clamp(px + rand(-130, 130), 26, W - 26), y: 640 },
          { x: e.slotX + e.side * 190, y: 760 }
        ];
        e.wpIdx = 0;
        e.vx = 0; e.vy = e.speed;
        e.shootT = 0.32 + Math.random() * 0.36;
      }

      function dropPowerup(x, y) {
        var r = Math.random();
        var type = r < 0.45 ? 'D' : r < 0.78 ? 'S' : 'B';
        powerups.push({ x: x, y: y, vy: 92, type: type, t: 0 });
      }

      function burst(x, y, color, n) {
        for (var i = 0; i < n; i++) {
          var a = Math.random() * Math.PI * 2;
          var sp = rand(30, 200);
          particles.push({
            x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
            life: rand(0.3, 0.65), max: 0.65, size: rand(2.5, 5.5), color: color
          });
        }
      }

      function killEnemy(e, award) {
        var idx = enemies.indexOf(e);
        if (idx < 0) return;
        enemies.splice(idx, 1);
        if (player.target === e) player.target = null;
        if (e.bonus) {
          SND.play('pickup');
          burst(e.x, e.y, '#ffe27a', 9);
          if (award !== false) {
            bonusKilled++;
            score += e.pts + wave * 10;
            updateHud();
          }
          return;
        }
        SND.play('explosion');
        burst(e.x, e.y, e.type === 2 ? '#ff8fd0' : '#7df3ff', e.type === 2 ? 16 : 9);
        if (award !== false) {
          score += e.pts + Math.floor((wave - 1) * 10);
          updateHud();
          if (Math.random() < (e.type === 2 ? 0.4 : 0.07)) dropPowerup(e.x, e.y);
        }
      }

      function hitPlayer() {
        if (player.invuln > 0 || phase === 'over') return;
        if (player.shield > 0) {
          SND.play('shield');
          player.shield--;
          player.invuln = 1.2;
          burst(player.x, player.y, '#5fe0ff', 16);
          showBanner('실드!', 'warn', 0.8);
          updateHud();
          return;
        }
        SND.play('hurt');
        player.lives--;
        player.power = Math.max(1, player.power - 1);
        player.invuln = 2.2;
        burst(player.x, player.y, '#ff6b9d', 22);
        updateHud();
        if (player.lives <= 0) { gameOver(); return; }
        player.x = W / 2;
        showBanner('기체 파괴!', 'boss', 0.9);
      }

      function doBomb() {
        if (phase !== 'play' || player.bombs <= 0) return;
        SND.play('special');
        player.bombs--;
        for (var i = 0; i < ebullets.length; i++) burst(ebullets[i].x, ebullets[i].y, '#ffb02e', 2);
        ebullets = [];
        var list = enemies.slice();
        for (var j = 0; j < list.length; j++) {
          var e = list[j];
          if (e.state === 'enter' && !e.bonus && e.t < 0.2) continue;
          e.hp -= 6;
          e.flash = 0.15;
          if (e.hp <= 0) killEnemy(e, true);
        }
        burst(W / 2, 300, '#7df3ff', 26);
        showBanner('MEGA CRASH!', 'bomb', 1.0);
        updateHud();
      }

      function gameOver() {
        SND.play('gameover');
        phase = 'over';
        warnings = [];
        if (best === null || best === undefined || score > best) {
          best = score;
          newRecord = true;
          Arcade.storage.set(BEST_KEY, best);
        }
        updateHud();
        ovTitle.textContent = 'GAME OVER';
        ovSub.textContent = '웨이브 ' + wave + ' 도달 · 사방에서 몰려드는 외계인 함대를 모두 격추하세요!';
        ovScore.textContent = Arcade.fmtNumber(score) + '점';
        ovNewRec.hidden = !newRecord;
        retryBtn.textContent = '다시 도전';
        overlay.classList.add('show');
      }

      function restart() {
        overlay.classList.remove('show');
        score = 0; newRecord = false;
        player.x = W / 2; player.lives = 3; player.power = 1; player.shield = 0; player.bombs = 1; player.invuln = 1.2;
        player.aim = -Math.PI / 2; player.target = null;
        keys.left = false; keys.right = false;
        startWave(1);
      }

      /* ── 업데이트 ─────────────────────────────── */
      function update(dt) {
        var i, j;

        // 별
        for (i = 0; i < stars.length; i++) {
          var st = stars[i];
          st.y += st.s * (st.layer === 2 ? 1.5 : 1) * dt;
          if (st.y > H) { st.y = -4; st.x = Math.random() * W; }
        }

        // 배너
        if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) bannerEl.classList.remove('show'); }

        // 파티클
        for (i = particles.length - 1; i >= 0; i--) {
          var pt = particles[i];
          pt.life -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 160 * dt;
          if (pt.life <= 0) particles.splice(i, 1);
        }

        // 경고 마커
        for (i = warnings.length - 1; i >= 0; i--) {
          warnings[i].t += dt;
          if (warnings[i].t >= warnings[i].dur) warnings.splice(i, 1);
        }

        if (phase === 'over') return;

        // 플레이어 이동
        if (player.invuln > 0) player.invuln -= dt;
        var dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        if (dir !== 0) player.x += dir * 330 * dt;
        player.x = clamp(player.x, 22, W - 22);

        if (phase === 'intro') {
          player.aim = turnToward(player.aim, -Math.PI / 2, 6 * dt);
          introT -= dt;
          if (introT <= 0) { phase = 'play'; elapsed = 0; }
          return;
        }

        if (phase === 'clear') {
          clearT -= dt;
          player.aim = turnToward(player.aim, -Math.PI / 2, 6 * dt);
          // 남은 탄 정리
          for (i = ebullets.length - 1; i >= 0; i--) {
            var eb = ebullets[i];
            eb.x += eb.vx * dt; eb.y += eb.vy * dt;
            if (eb.y > H + 20 || eb.y < -20 || eb.x < -20 || eb.x > W + 20) ebullets.splice(i, 1);
          }
          if (clearT <= 0) startWave(wave + 1);
          return;
        }

        // phase === 'play'
        elapsed += dt;

        // 자동 조준: 화면 안에서 가장 가까운(또는 돌격 중인) 적을 겨냥해 기체가 360° 회전
        var wantAng = -Math.PI / 2;
        var tgt = null, tgtScore = 1e9;
        for (i = 0; i < enemies.length; i++) {
          var ae = enemies[i];
          if (ae.x < -4 || ae.x > W + 4 || ae.y < -4 || ae.y > H + 4) continue;
          var adx0 = ae.x - player.x, ady0 = ae.y - player.y;
          var sc = Math.sqrt(adx0 * adx0 + ady0 * ady0);
          if (ae.state === 'dive' || ae.state === 'raid') sc -= 46;
          if (ae.state === 'enter' && ae.t < 0.35) sc += 60;
          if (sc < tgtScore) { tgtScore = sc; tgt = ae; }
        }
        player.target = tgt;
        if (tgt) {
          // 이동 중인 적에게는 탄 도달 시간만큼 앞선 요격 지점을 겨냥한다
          var aimX = tgt.x, aimY = tgt.y;
          if (tgt.state === 'dive' || tgt.state === 'raid') {
            for (var li = 0; li < 2; li++) {
              var ldx = aimX - player.x, ldy = aimY - player.y;
              var ld = Math.sqrt(ldx * ldx + ldy * ldy) || 1;
              var lt = ld / 700;
              aimX = tgt.x + tgt.vx * lt;
              aimY = tgt.y + tgt.vy * lt;
            }
          }
          wantAng = Math.atan2(aimY - player.y, aimX - player.x);
        }
        player.aim = turnToward(player.aim, wantAng, 11 * dt);

        // 기습 편대는 진입 1.15초 전부터 같은 방향 가장자리에 경고 마커를 표시
        for (var qi = spawnCursor; qi < queue.length; qi++) {
          var qw = queue[qi];
          if (qw.delay > elapsed + WARN_LEAD) break;
          if (qw.raid && !qw.warned) {
            qw.warned = true;
            var wm = qw.plan.warn;
            warnings.push({
              side: wm.side, x: wm.x, y: wm.y, ang: wm.ang, rear: wm.rear,
              t: 0, dur: Math.max(0.5, qw.delay - elapsed)
            });
          }
        }

        // 스폰 대기열
        while (spawnCursor < queue.length && queue[spawnCursor].delay <= elapsed) {
          spawnEnemy(queue[spawnCursor]);
          spawnCursor++;
        }
        // 보너스 스테이지 제한 시간(22초)이 지나면 남은 황금 함대는 퇴장
        if (bonusStage && elapsed > 22 && enemies.length) {
          for (var bxi = enemies.length - 1; bxi >= 0; bxi--) {
            if (enemies[bxi].bonus) enemies.splice(bxi, 1);
          }
        }

        // 자동 연사 (기체가 겨냥한 방향으로)
        fireT -= dt;
        if (fireT <= 0) {
          fireT = 0.17;
          SND.play('gun');
          var pAng = player.aim;
          var pdx = Math.cos(pAng), pdy = Math.sin(pAng);
          var pnx = -pdy, pny = pdx;
          var noseX = player.x + pdx * 20, noseY = player.y + pdy * 20;
          var addShot = function (offN, spread, speed) {
            var sa = pAng + spread;
            var sx = Math.cos(sa), sy = Math.sin(sa);
            bullets.push({ x: noseX + pnx * offN, y: noseY + pny * offN, vx: sx * speed, vy: sy * speed, dmg: 1 });
          };
          if (player.power === 1) {
            addShot(0, 0, 700);
          } else if (player.power === 2) {
            addShot(-8, 0, 700);
            addShot(8, 0, 700);
          } else {
            addShot(0, 0, 720);
            addShot(-10, -0.14, 690);
            addShot(10, 0.14, 690);
          }
        }

        // 아군 탄
        for (i = bullets.length - 1; i >= 0; i--) {
          var b = bullets[i];
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          if (b.x < -14 || b.x > W + 14 || b.y < -14 || b.y > H + 14) { bullets.splice(i, 1); continue; }
          var hit = false;
          for (j = enemies.length - 1; j >= 0; j--) {
            var en = enemies[j];
            var ddx = en.x - b.x, ddy = en.y - b.y;
            var lim = en.r + 5;
            if (ddx * ddx + ddy * ddy <= lim * lim) {
              en.hp -= b.dmg;
              en.flash = 0.1;
              bullets.splice(i, 1);
              if (en.hp <= 0) killEnemy(en, true);
              hit = true;
              break;
            }
          }
          if (hit) continue;
        }

        // 적 탄
        for (i = ebullets.length - 1; i >= 0; i--) {
          var eb2 = ebullets[i];
          eb2.x += eb2.vx * dt;
          eb2.y += eb2.vy * dt;
          if (eb2.y > H + 20 || eb2.y < -20 || eb2.x < -20 || eb2.x > W + 20) { ebullets.splice(i, 1); continue; }
          var pdx2 = player.x - eb2.x, pdy2 = (player.y - 4) - eb2.y;
          if (pdx2 * pdx2 + pdy2 * pdy2 <= (eb2.r + 12) * (eb2.r + 12)) {
            ebullets.splice(i, 1);
            hitPlayer();
            if (phase === 'over') return;
          }
        }

        // 적 이동
        for (i = enemies.length - 1; i >= 0; i--) {
          var e = enemies[i];
          if (e.flash > 0) e.flash -= dt;
          e.frame = Math.floor(time * 5 + e.col * 0.5) % 2;

          if (e.bonus) {
            e.x += e.vx * dt;
            e.y = e.baseY + Math.sin(time * 2.4 + e.phase) * 36;
            if (e.x < -70 || e.x > W + 70) {
              // 제한 시간 전에는 반대편에서 다시 등장해 여러 번 노릴 수 있다
              if (elapsed < 17) e.x = e.vx > 0 ? -50 : W + 50;
              else { enemies.splice(i, 1); }
              continue;
            }
          } else if (e.state === 'enter') {
            e.t += dt / e.dur;
            if (e.t >= 1) {
              e.state = 'form'; e.x = e.slotX; e.y = e.slotY; e.ang = 0;
            } else {
              var px0 = e.x;
              var pos = bez(e.p0, e.p1, e.p2, e.p3, e.t);
              e.x = pos.x;
              e.ang = Math.atan2(pos.y - e.y, pos.x - px0) + Math.PI / 2;
              e.y = pos.y;
            }
          } else if (e.state === 'form') {
            e.x = e.slotX + Math.sin(time * 1.5 + e.row * 0.7) * 5;
            e.y = e.slotY + Math.sin(time * 2.0 + e.col * 0.5) * 3;
            e.ang = Math.sin(time * 1.5 + e.row * 0.7) * 0.06;
          } else if (e.state === 'dive' || e.state === 'return' || e.state === 'raid') {
            var gone = false;
            if (e.wps && e.wpIdx < e.wps.length) {
              var wp = e.wps[e.wpIdx];
              var wdx = wp.x - e.x, wdy = wp.y - e.y;
              var wd = Math.hypot(wdx, wdy);
              if (wd < 22) {
                e.wpIdx++;
                if (e.wpIdx >= e.wps.length) {
                  if (e.state === 'dive') {
                    e.state = 'return';
                    e.x = e.slotX; e.y = -40; e.vx = 0; e.vy = 120;
                    e.ang = 0;
                    e.wps = [{ x: e.slotX, y: e.slotY }]; e.wpIdx = 0;
                  } else if (e.state === 'return') {
                    e.state = 'form'; e.x = e.slotX; e.y = e.slotY; e.ang = 0; e.vx = 0; e.vy = 0;
                  } else {
                    gone = true; // 기습 편대는 화면 밖으로 빠져나가면 퇴장
                  }
                }
              } else {
                var wantVx = wdx / wd * e.speed, wantVy = wdy / wd * e.speed;
                var k = Math.min(1, dt * 6);
                e.vx += (wantVx - e.vx) * k;
                e.vy += (wantVy - e.vy) * k;
                e.x += e.vx * dt; e.y += e.vy * dt;
                e.ang = Math.atan2(e.vy, e.vx) + Math.PI / 2;
              }
            }
            if (gone) { enemies.splice(i, 1); continue; }
            if (e.state === 'dive') {
              e.shootT -= dt;
              if (e.shootT <= 0 && e.y > 40 && e.y < 560 && ebullets.length < EB_CAP) {
                e.shootT = Math.max(0.4, 0.85 - wave * 0.03) + Math.random() * 0.32;
                var adx = player.x - e.x, ady = player.y - e.y;
                var ad = Math.hypot(adx, ady) || 1;
                var bs = 215 + Math.min(110, wave * 6.5);
                ebullets.push({ x: e.x, y: e.y + 8, vx: adx / ad * bs, vy: ady / ad * bs, r: 5 });
              }
            } else if (e.state === 'raid') {
              if (e.x > 4 && e.x < W - 4 && e.y > 20 && e.y < H - 26) {
                e.shootT -= dt;
                if (e.shootT <= 0 && ebullets.length < EB_CAP) {
                  e.shootT = Math.max(0.55, 1.1 - wave * 0.03) + Math.random() * 0.4;
                  var rdx = player.x - e.x, rdy = player.y - e.y;
                  var rd = Math.hypot(rdx, rdy) || 1;
                  var rbs = 205 + Math.min(110, wave * 6.5);
                  ebullets.push({ x: e.x + rdx / rd * 14, y: e.y + rdy / rd * 14, vx: rdx / rd * rbs, vy: rdy / rd * rbs, r: 5 });
                }
              }
            }
          }

          // 플레이어 충돌
          if (player.invuln <= 0 && phase === 'play') {
            var cdx = e.x - player.x, cdy = e.y - player.y;
            var cr = e.r + 12;
            if (cdx * cdx + cdy * cdy <= cr * cr) {
              hitPlayer();
              killEnemy(e, false);
              if (phase === 'over') return;
            }
          }
        }

        // 편대 사격 (웨이브 2부터 가끔 한 발씩 조준 사격)
        if (!bonusStage && wave >= 2) {
          formShootT -= dt;
          if (formShootT <= 0 && ebullets.length < EB_CAP) {
            formShootT = Math.max(1.25, 3.1 - wave * 0.16) + Math.random() * 0.7;
            var formers = [];
            for (i = 0; i < enemies.length; i++) {
              if (enemies[i].state === 'form') formers.push(enemies[i]);
            }
            if (formers.length) {
              var se = formers[Math.floor(Math.random() * formers.length)];
              var fdx = player.x - se.x, fdy = player.y - se.y;
              var fd = Math.hypot(fdx, fdy) || 1;
              var fbs = 190 + Math.min(110, wave * 6.5);
              ebullets.push({ x: se.x, y: se.y + 10, vx: fdx / fd * fbs, vy: fdy / fd * fbs, r: 5 });
              se.flash = 0.08;
            }
          }
        }

        // 다이빙 시작
        if (!bonusStage) {
          diveT -= dt;
          if (diveT <= 0) {
            diveT = Math.max(0.38, 1.2 - wave * 0.06) + Math.random() * 0.4;
            var divers = 0, cands = [];
            for (i = 0; i < enemies.length; i++) {
              if (enemies[i].state === 'dive') divers++;
              else if (enemies[i].state === 'form') cands.push(enemies[i]);
            }
            if (cands.length && divers < Math.min(7, 1 + Math.floor((wave + 1) / 2))) {
              startDive(cands[Math.floor(Math.random() * cands.length)]);
            }
          }
        }

        // 파워업
        for (i = powerups.length - 1; i >= 0; i--) {
          var pu = powerups[i];
          pu.t += dt;
          pu.y += pu.vy * dt;
          if (Math.abs(pu.x - player.x) < 26 && Math.abs(pu.y - player.y) < 24) {
            if (pu.type === 'D') { player.power = Math.min(3, player.power + 1); showBanner('더블 샷!', '', 0.8); }
            else if (pu.type === 'S') { player.shield = Math.min(2, player.shield + 1); showBanner('실드 +1', '', 0.8); }
            else { player.bombs = Math.min(3, player.bombs + 1); showBanner('필살기 +1', '', 0.8); }
            burst(pu.x, pu.y, '#ffe27a', 8);
            SND.play('pickup');
            powerups.splice(i, 1);
            updateHud();
            continue;
          }
          if (pu.y > H + 30) powerups.splice(i, 1);
        }

        // 웨이브 클리어 판정
        if (spawnCursor >= queue.length && enemies.length === 0) {
          phase = 'clear';
          clearT = 1.6;
          warnings = [];
          var bonusPts = wave * 100;
          SND.play('clear');
          var perfect = bonusStage && bonusKilled >= bonusTotal && bonusTotal > 0;
          if (perfect) bonusPts += 2000;
          score += bonusPts;
          updateHud();
          if (perfect) showBanner('PERFECT! +2000', 'clear', 1.8);
          else showBanner(bonusStage ? 'BONUS CLEAR!' : 'WAVE ' + wave + ' CLEAR!', 'clear', 1.6);
        }
      }

      /* ── 그리기 ───────────────────────────────── */
      function drawSprite(map, cx, cy, px, colors, flash) {
        var cols = map[0].length, rows = map.length;
        var x0 = cx - cols * px / 2, y0 = cy - rows * px / 2;
        for (var r = 0; r < rows; r++) {
          var row = map[r];
          for (var c = 0; c < cols; c++) {
            var ch = row.charAt(c);
            if (ch === '.' || ch === '') continue;
            ctx.fillStyle = flash ? '#ffffff' : (colors[ch] || '#fff');
            ctx.fillRect(x0 + c * px, y0 + r * px, px + 0.6, px + 0.6);
          }
        }
      }

      function drawPlayer() {
        var blink = player.invuln > 0 && Math.floor(time * 16) % 2 === 0;
        if (blink) return;
        var x = player.x, y = player.y;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(player.aim + Math.PI / 2);

        // 불꽃
        var fl = 10 + Math.sin(time * 30) * 4;
        var fg = ctx.createLinearGradient(0, 14, 0, 22 + fl);
        fg.addColorStop(0, '#fff7c2');
        fg.addColorStop(0.5, '#ffb02e');
        fg.addColorStop(1, 'rgba(255,77,109,0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(-7, 14);
        ctx.lineTo(0, 20 + fl);
        ctx.lineTo(7, 14);
        ctx.closePath();
        ctx.fill();

        // 동체
        var g = ctx.createLinearGradient(0, -22, 0, 18);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.45, '#7df3ff');
        g.addColorStop(1, '#2a7fe0');
        ctx.beginPath();
        ctx.moveTo(0, -22);
        ctx.lineTo(7, -4);
        ctx.lineTo(20, 8);
        ctx.lineTo(20, 15);
        ctx.lineTo(8, 12);
        ctx.lineTo(5, 18);
        ctx.lineTo(-5, 18);
        ctx.lineTo(-8, 12);
        ctx.lineTo(-20, 15);
        ctx.lineTo(-20, 8);
        ctx.lineTo(-7, -4);
        ctx.closePath();
        ctx.fillStyle = g;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#0c1240';
        ctx.stroke();
        // 조종석
        ctx.beginPath(); ctx.ellipse(0, -3, 4.5, 8.5, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#ff4d6d'; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
        // 날개 줄
        ctx.strokeStyle = 'rgba(255,255,255,.75)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-16, 10); ctx.lineTo(-7, 6); ctx.moveTo(16, 10); ctx.lineTo(7, 6); ctx.stroke();
        ctx.restore();

        // 실드
        if (player.shield > 0) {
          ctx.save();
          ctx.translate(x, y);
          ctx.strokeStyle = 'rgba(125,243,255,' + (0.55 + 0.35 * Math.sin(time * 6)).toFixed(2) + ')';
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,.35)';
          ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(0, 0, 25, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }

        // 조준 가이드 점선 (기체가 겨냥 중인 방향)
        var ax = Math.cos(player.aim), ay = Math.sin(player.aim);
        ctx.save();
        ctx.translate(x + ax * 28, y + ay * 28);
        ctx.rotate(player.aim + Math.PI / 2);
        ctx.fillStyle = 'rgba(125,243,255,.55)';
        for (var k = 0; k < 3; k++) ctx.fillRect(-1.5, -k * 9, 3, 4.5);
        ctx.restore();
      }

      function drawEnemy(e) {
        var px, colors, frame, map;
        if (e.bonus) {
          px = 3.2;
          colors = BONUS_COLORS;
          map = SPRITES[1][e.frame];
        } else {
          var def = E_TYPES[e.type];
          px = def.px;
          colors = def.colors;
          map = SPRITES[e.type][e.frame];
        }
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(e.ang);
        drawSprite(map, 0, 0, px, colors, e.flash > 0);
        ctx.restore();
      }

      function drawTargetLock(e) {
        if (!e) return;
        var r = e.r + 11 + Math.sin(time * 10) * 1.5;
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(time * 2.4);
        ctx.strokeStyle = 'rgba(125,243,255,.85)';
        ctx.lineWidth = 2;
        for (var k = 0; k < 4; k++) {
          ctx.beginPath();
          ctx.arc(0, 0, r, k * Math.PI / 2 + 0.28, k * Math.PI / 2 + Math.PI / 2 - 0.28);
          ctx.stroke();
        }
        ctx.restore();
      }

      function drawWarning(w) {
        var pulse = 0.5 + 0.5 * Math.sin(time * 22);
        var col = w.rear ? '#ff4d6d' : '#ffd43b';
        ctx.save();
        ctx.globalAlpha = 0.5 + 0.5 * pulse;
        // 가장자리 경고 띠
        ctx.fillStyle = col;
        if (w.side === 'L') ctx.fillRect(0, w.y - 34, 7, 68);
        else if (w.side === 'R') ctx.fillRect(W - 7, w.y - 34, 7, 68);
        else if (w.side === 'TL') { ctx.fillRect(0, 0, 60, 6); ctx.fillRect(0, 0, 6, 60); }
        else if (w.side === 'TR') { ctx.fillRect(W - 60, 0, 60, 6); ctx.fillRect(W - 6, 0, 6, 60); }
        else if (w.side === 'BL') { ctx.fillRect(0, H - 6, 60, 6); ctx.fillRect(0, H - 60, 6, 60); }
        else if (w.side === 'BR') { ctx.fillRect(W - 60, H - 6, 60, 6); ctx.fillRect(W - 6, H - 60, 6, 60); }
        // 화살표 + 느낌표 배지
        ctx.translate(w.x, w.y);
        ctx.rotate(w.ang);
        ctx.fillStyle = col;
        ctx.strokeStyle = '#0c1240';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(16, 0); ctx.lineTo(-4, -11); ctx.lineTo(-4, 11);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(-17, 0, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#0c1240';
        ctx.font = '900 15px ' + SANS;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('!', -17, 1);
        ctx.restore();

        if (w.rear) {
          ctx.save();
          ctx.globalAlpha = 0.65 + 0.35 * pulse;
          ctx.fillStyle = '#ff4d6d';
          ctx.font = '900 12px ' + SANS;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('후방!', w.x + (w.x < W / 2 ? 40 : -40), w.y + (w.y > H / 2 ? 24 : -24));
          ctx.restore();
        }
      }

      function drawPowerup(pu) {
        var col = pu.type === 'D' ? '#35c8ff' : pu.type === 'S' ? '#34c76a' : '#ffc83d';
        ctx.save();
        ctx.translate(pu.x, pu.y);
        ctx.rotate(Math.sin(pu.t * 5) * 0.12);
        var sc = 1 + Math.sin(pu.t * 9) * 0.06;
        ctx.scale(sc, sc);
        var glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 24);
        glow.addColorStop(0, 'rgba(255,255,255,.55)');
        glow.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.fill();
        rr(ctx, -15, -15, 30, 30, 8);
        ctx.fillStyle = col; ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = '#0c1240'; ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = '900 17px ' + MONO;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pu.type, 0, 1);
        ctx.restore();
      }

      function render() {
        // 우주 배경
        var bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0a0f3c');
        bg.addColorStop(0.5, '#121a52');
        bg.addColorStop(1, '#070a28');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // 은하수 느낌
        var neb = ctx.createRadialGradient(120, 180, 10, 120, 180, 220);
        neb.addColorStop(0, 'rgba(192,139,255,.16)');
        neb.addColorStop(1, 'rgba(192,139,255,0)');
        ctx.fillStyle = neb;
        ctx.fillRect(0, 0, W, H);
        var neb2 = ctx.createRadialGradient(390, 420, 10, 390, 420, 200);
        neb2.addColorStop(0, 'rgba(34,227,255,.13)');
        neb2.addColorStop(1, 'rgba(34,227,255,0)');
        ctx.fillStyle = neb2;
        ctx.fillRect(0, 0, W, H);

        // 별
        for (var i = 0; i < stars.length; i++) {
          var st = stars[i];
          ctx.fillStyle = 'rgba(255,255,255,' + (st.a * (st.layer === 2 ? 0.95 : 0.65)).toFixed(2) + ')';
          ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2); ctx.fill();
        }

        // 적
        for (i = 0; i < enemies.length; i++) drawEnemy(enemies[i]);

        // 조준 잠금 표시
        if (phase === 'play' || phase === 'intro') drawTargetLock(player.target);

        // 아군 탄
        for (i = 0; i < bullets.length; i++) {
          var b = bullets[i];
          ctx.save();
          ctx.translate(b.x, b.y);
          ctx.rotate(Math.atan2(b.vy, b.vx) + Math.PI / 2);
          ctx.fillStyle = 'rgba(125,243,255,.35)';
          ctx.fillRect(-4, -10, 8, 20);
          ctx.fillStyle = '#bff7ff';
          ctx.fillRect(-2, -12, 4, 18);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(-1, -12, 2, 12);
          ctx.restore();
        }

        // 적 탄
        for (i = 0; i < ebullets.length; i++) {
          var eb = ebullets[i];
          var eg = ctx.createRadialGradient(eb.x, eb.y, 1, eb.x, eb.y, 10);
          eg.addColorStop(0, '#fff3c2');
          eg.addColorStop(0.5, '#ff7a4d');
          eg.addColorStop(1, 'rgba(255,77,109,0)');
          ctx.fillStyle = eg;
          ctx.beginPath(); ctx.arc(eb.x, eb.y, 10, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.arc(eb.x, eb.y, 2.6, 0, Math.PI * 2); ctx.fill();
        }

        // 파워업
        for (i = 0; i < powerups.length; i++) drawPowerup(powerups[i]);

        // 플레이어
        if (phase !== 'over') drawPlayer();

        // 파티클
        for (i = 0; i < particles.length; i++) {
          var pt = particles[i];
          ctx.globalAlpha = Math.max(0, pt.life / pt.max);
          ctx.fillStyle = pt.color;
          ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
        }
        ctx.globalAlpha = 1;

        // 측면·후방 경고 마커
        for (i = 0; i < warnings.length; i++) drawWarning(warnings[i]);

        // 보너스 스테이지 안내
        if (bonusStage && phase === 'play') {
          ctx.fillStyle = 'rgba(255,226,122,.9)';
          ctx.font = '900 13px ' + SANS;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('🎁 BONUS STAGE — 황금 함대 ' + bonusKilled + '/' + bonusTotal, W / 2, 30);
        }
      }

      /* ── 루프 ─────────────────────────────────── */
      function frame(ts) {
        if (destroyed) return;
        if (!lastTs) lastTs = ts;
        var dt = Math.min(0.04, (ts - lastTs) / 1000);
        lastTs = ts;
        time += dt;
        update(dt);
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

      bombBtn.addEventListener('click', function () { doBomb(); bombBtn.blur(); }, { signal: ac.signal });
      retryBtn.addEventListener('click', function () { restart(); retryBtn.blur(); }, { signal: ac.signal });

      function canvasX(e) {
        var r = canvas.getBoundingClientRect();
        return (e.clientX - r.left) / r.width * W;
      }

      canvas.addEventListener('pointerdown', function (e) {
        if (phase === 'over') return;
        e.preventDefault();
        dragging = true;
        var cx = canvasX(e);
        dragOffset = player.x - cx;
        player.x = clamp(cx + dragOffset, 22, W - 22);
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      }, { signal: ac.signal });

      canvas.addEventListener('pointermove', function (e) {
        if (!dragging || phase === 'over') return;
        player.x = clamp(canvasX(e) + dragOffset, 22, W - 22);
      }, { signal: ac.signal });

      canvas.addEventListener('pointerup', function () { dragging = false; }, { signal: ac.signal });
      canvas.addEventListener('pointercancel', function () { dragging = false; }, { signal: ac.signal });

      window.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { keys.left = true; e.preventDefault(); }
        else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { keys.right = true; e.preventDefault(); }
        else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) doBomb(); }
      }, { signal: ac.signal });

      window.addEventListener('keyup', function (e) {
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
        else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
      }, { signal: ac.signal });

      /* ── 시작 ─────────────────────────────────── */
      // __GD_HOOK_ANCHOR__
      startWave(1);
      player.invuln = 1.2;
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
