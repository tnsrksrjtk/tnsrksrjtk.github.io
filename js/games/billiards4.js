/* 동구 아케이드 — 게임 20: 4구 당구 (빨간 공 2개 · 흰 공 · 노란 공 · 목표 100점) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;

  var W = 680, H = 420;
  var L = 42, T = 52, R = 638, B = 368;
  var RAD = 11.5;
  var DT = 0.004;
  var TARGET = 100;
  var BEST_KEY = 'best_billiards4';

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function cushionEvent(b, nx, ny, ev, idx) {
    if (idx !== ev.cue) return;
    ev.cushions++;
    if (b.spinX) {
      if (nx !== 0) b.vy += b.spinX * 0.34 * Math.abs(b.vx) * (nx > 0 ? -1 : 1);
      else b.vx += b.spinX * 0.34 * Math.abs(b.vy) * (ny > 0 ? 1 : -1);
      b.spinX *= 0.75;
    }
  }

  function ballHit(bs, i, j, ev) {
    if (i !== ev.cue && j !== ev.cue) return;
    var other = i === ev.cue ? j : i;
    var o = bs[other];
    if (o.red) {
      if (o.id === 'red1' && !ev.hitR1) ev.hitR1 = true;
      else if (o.id === 'red2' && !ev.hitR2) ev.hitR2 = true;
      else return;
      if (ev.hitR1 && ev.hitR2 && ev.secondCushions < 0) ev.secondCushions = ev.cushions;
    } else {
      // 상대 공(또는 내가 아닌 공): 빨간 공 2개를 맞히기 전에 맞히면 파울
      if (!(ev.hitR1 && ev.hitR2)) ev.foul = true;
    }
  }

  function physicsStep(bs, dt, ev) {
    var i, j, b;
    var decay = Math.exp(-0.82 * dt);
    for (i = 0; i < bs.length; i++) {
      b = bs[i];
      var sp2 = b.vx * b.vx + b.vy * b.vy;
      if (sp2 < 4) { b.vx = 0; b.vy = 0; continue; }
      if (i === ev.cue && b.spinX && sp2 > 3600) {
        var sp = Math.sqrt(sp2);
        var px = -b.vy / sp, py = b.vx / sp;
        b.vx += px * b.spinX * 55 * dt;
        b.vy += py * b.spinX * 55 * dt;
      }
      b.vx *= decay; b.vy *= decay;
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < L + RAD) { b.x = L + RAD; b.vx = -b.vx * 0.86; b.vy *= 0.985; cushionEvent(b, 1, 0, ev, i); }
      else if (b.x > R - RAD) { b.x = R - RAD; b.vx = -b.vx * 0.86; b.vy *= 0.985; cushionEvent(b, -1, 0, ev, i); }
      if (b.y < T + RAD) { b.y = T + RAD; b.vy = -b.vy * 0.86; b.vx *= 0.985; cushionEvent(b, 0, 1, ev, i); }
      else if (b.y > B - RAD) { b.y = B - RAD; b.vy = -b.vy * 0.86; b.vx *= 0.985; cushionEvent(b, 0, -1, ev, i); }
    }
    for (i = 0; i < bs.length; i++) {
      for (j = i + 1; j < bs.length; j++) {
        var a = bs[i], c = bs[j];
        var dx = c.x - a.x, dy = c.y - a.y;
        var d2 = dx * dx + dy * dy;
        var min = RAD * 2;
        if (d2 >= min * min || d2 === 0) continue;
        var d = Math.sqrt(d2);
        var nx = dx / d, ny = dy / d;
        var overlap = min - d;
        a.x -= nx * overlap / 2; a.y -= ny * overlap / 2;
        c.x += nx * overlap / 2; c.y += ny * overlap / 2;
        var rvn = (a.vx - c.vx) * nx + (a.vy - c.vy) * ny;
        if (rvn <= 0) continue;
        var involvesCue = (i === ev.cue || j === ev.cue);
        var preVx = 0, preVy = 0, preSp = 0;
        if (involvesCue) {
          preVx = bs[ev.cue].vx; preVy = bs[ev.cue].vy;
          preSp = Math.sqrt(preVx * preVx + preVy * preVy);
        }
        var imp = (1 + 0.96) * rvn / 2;
        a.vx -= imp * nx; a.vy -= imp * ny;
        c.vx += imp * nx; c.vy += imp * ny;
        ballHit(bs, i, j, ev);
        if (involvesCue && preSp > 90 && bs[ev.cue].spinY) {
          var ux = preVx / preSp, uy = preVy / preSp;
          bs[ev.cue].vx += ux * bs[ev.cue].spinY * 190;
          bs[ev.cue].vy += uy * bs[ev.cue].spinY * 190;
        }
        if (involvesCue) { bs[ev.cue].spinY *= 0.45; bs[ev.cue].spinX *= 0.7; }
      }
    }
  }

  function moving(bs) {
    for (var i = 0; i < bs.length; i++) {
      if (bs[i].vx * bs[i].vx + bs[i].vy * bs[i].vy > 16) return true;
    }
    return false;
  }

  Arcade.register({
    id: 'billiards4',
    title: '4구 당구',
    emoji: '🔴',
    theme: 'billiards',
    tags: ['당구', '스포츠'],
    desc: '빨간 공 2개를 모두 맞히면 +10점! 상대 공(노란 공)을 건드리면 파울 -10점. 쿠션 보너스와 AI 대전, 목표 100점.',
    bestKey: BEST_KEY,
    formatBest: function (v) {
      if (v === null || v === undefined) return '-';
      return '최단 ' + Arcade.fmtNumber(v) + '이닝';
    },
    guide:
      '<h2>게임 방법</h2>' +
      '<ul>' +
        '<li><strong>4구 당구</strong> 규칙입니다. 내 공(흰색)으로 <strong>빨간 공 2개를 모두 맞히면 +10점</strong>!</li>' +
        '<li><strong>쿠션 보너스</strong>: 빨간 공 2개를 맞히기 전에 쿠션에 닿은 횟수 1회마다 <strong>+2점</strong>(최대 3회 = +6점). 최대 한 샷 <strong>+16점</strong>.</li>' +
        '<li><strong>파울</strong>: 상대 공(노란색 — AI 대전에서는 AI의 공)을 빨간 공 2개를 맞히기 전에 건드리면 <strong>-10점</strong>이고 턴이 넘어갑니다(점수는 0점 아래로 내려가지 않아요).</li>' +
        '<li>점수를 내면 계속 치고, 빨간 공을 다 못 맞히거나 파울을 하면 턴이 넘어갑니다.</li>' +
        '<li><strong>혼자 도전</strong>: 목표 100점, 최소 이닝으로 클리어 도전! <strong>AI 대전</strong>: AI(노란 공)와 먼저 100점에 도달하는 쪽이 승리.</li>' +
        '<li>화면을 <strong>누르거나 드래그</strong>해 조준(예상 진행선 표시) → <strong>파워</strong>와 <strong>당점</strong>(밀어치기·끌어치기·좌우 회전)을 정하고 <strong>발사</strong>!</li>' +
        '<li>PC 키보드: <span class="kbd">←</span><span class="kbd">→</span> 조준 · <span class="kbd">↑</span><span class="kbd">↓</span> 파워 · <span class="kbd">Space</span> 발사.</li>' +
      '</ul>' +
      '<p>최단 이닝 기록은 서버가 아닌 내 브라우저에만 저장됩니다.</p>',

    mount: function (root) {
      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🔴 4구 당구</h1>' +
              '<p class="sub">빨간 공 2개 +10점 · 상대 공 파울 -10점 · 목표 100점!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">내 점수</span><span class="val" id="b4-score">0</span></div>' +
              '<div class="pill"><span class="lbl">AI 점수</span><span class="val" id="b4-aiscore">-</span></div>' +
              '<div class="pill"><span class="lbl">이닝</span><span class="val" id="b4-inn">1</span></div>' +
              '<div class="pill"><span class="lbl">최단</span><span class="val" id="b4-best">-</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="b4-root">' +
            '<div class="b4-stage-wrap">' +
              '<canvas class="b4-canvas" id="b4-canvas" width="' + W + '" height="' + H + '" role="img" aria-label="4구 당구 게임 화면"></canvas>' +
              '<div class="ac-banner" id="b4-banner" aria-live="polite"></div>' +
              '<div class="result-overlay" id="b4-overlay" role="dialog" aria-label="게임 결과">' +
                '<h3 id="b4-ovtitle"></h3>' +
                '<p id="b4-ovsub"></p>' +
                '<div class="new-record" id="b4-newrec" hidden></div>' +
                '<div class="ov-actions"><button class="btn primary" type="button" id="b4-retry">다시 도전</button></div>' +
              '</div>' +
            '</div>' +
            '<div class="b4-controls">' +
              '<div class="b4-aimrow">' +
                '<div class="b4-spinwrap">' +
                  '<canvas class="b4-spin" id="b4-spin" width="92" height="92" aria-label="당점 조절"></canvas>' +
                  '<span class="b4-lbl">당점</span>' +
                '</div>' +
                '<div class="b4-powerwrap">' +
                  '<label class="b4-lbl" for="b4-power">파워 <span id="b4-powval">65%</span></label>' +
                  '<input class="b4-power" id="b4-power" type="range" min="10" max="100" step="5" value="65" />' +
                  '<span class="b4-spininfo" id="b4-spininfo">무회전 (가운데)</span>' +
                '</div>' +
              '</div>' +
              '<div class="b4-btns">' +
                '<button class="btn primary b4-shoot" type="button" id="b4-shoot">🎯 발사</button>' +
                '<button class="btn b4-reset-spin" type="button" id="b4-spincenter">가운데</button>' +
              '</div>' +
              '<div class="b4-modes" id="b4-modes">' +
                '<button class="btn b4-opt is-active" type="button" data-mode="solo">혼자 도전</button>' +
                '<button class="btn b4-opt" type="button" data-mode="ai">AI 대전</button>' +
                '<button class="btn" type="button" id="b4-new">🔄 새 게임</button>' +
              '</div>' +
            '</div>' +
            '<p class="b4-hint">화면을 <b>누르거나 드래그</b>해 조준 → 파워·당점 조절 → <b>발사</b> · 빨간 공 2개 = <b>+10점</b>(쿠션 보너스 최대 +6) · 상대 공을 먼저 맞히면 <b>-10점</b>!</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var canvas = $('b4-canvas');
      var ctx = canvas.getContext('2d');
      var spinCanvas = $('b4-spin');
      var sctx = spinCanvas.getContext('2d');
      var scoreEl = $('b4-score');
      var aiScoreEl = $('b4-aiscore');
      var innEl = $('b4-inn');
      var bestEl = $('b4-best');
      var bannerEl = $('b4-banner');
      var overlay = $('b4-overlay');
      var ovTitle = $('b4-ovtitle');
      var ovSub = $('b4-ovsub');
      var newRecEl = $('b4-newrec');
      var retryBtn = $('b4-retry');
      var shootBtn = $('b4-shoot');
      var spinCenterBtn = $('b4-spincenter');
      var powerEl = $('b4-power');
      var powValEl = $('b4-powval');
      var spinInfoEl = $('b4-spininfo');
      var modesEl = $('b4-modes');
      var newBtn = $('b4-new');

      var balls = [];
      var mode = 'solo';
      var phase = 'aim'; // aim | rolling | ai | over
      var turn = 'player';
      var scoreP = 0, scoreA = 0, innings = 1;
      var aimAngle = 0;
      var power = 65;
      var spin = { x: 0, y: 0 };
      var shot = null;
      var over = false;
      var acc = 0;
      var lastTs = 0;
      var raf = 0;
      var bannerTimer = 0;
      var aiTimer = 0;
      var aiTimer2 = 0;
      var destroyed = false;
      var ac = new AbortController();

      var storedBest = Arcade.storage.get(BEST_KEY, null);
      var best = (storedBest === null || storedBest === undefined) ? null : Number(storedBest);
      if (best !== null && !isFinite(best)) best = null;

      function cueIndex() { return turn === 'player' ? 0 : 1; }

      function resetBalls() {
        balls = [
          { id: 'white', x: 150, y: 210, vx: 0, vy: 0, spinX: 0, spinY: 0 },
          { id: 'yellow', x: 530, y: 285, vx: 0, vy: 0, spinX: 0, spinY: 0 },
          { id: 'red1', red: true, x: 310, y: 180, vx: 0, vy: 0, spinX: 0, spinY: 0 },
          { id: 'red2', red: true, x: 370, y: 240, vx: 0, vy: 0, spinX: 0, spinY: 0 }
        ];
        aimAngle = -0.185;
      }

      function cloneBalls() {
        return balls.map(function (b) {
          return { id: b.id, red: !!b.red, x: b.x, y: b.y, vx: 0, vy: 0, spinX: 0, spinY: 0 };
        });
      }

      function simulateShot(angle, pw) {
        var bs = cloneBalls();
        var ev = { cue: cueIndex(), cushions: 0, hitR1: false, hitR2: false, secondCushions: -1, foul: false };
        var speed = 240 + pw * 10;
        bs[ev.cue].vx = Math.cos(angle) * speed;
        bs[ev.cue].vy = Math.sin(angle) * speed;
        var t = 0;
        while (t < 9) {
          physicsStep(bs, DT, ev);
          t += DT;
          if (ev.foul) break;
          if (!moving(bs)) break;
        }
        ev.points = (!ev.foul && ev.hitR1 && ev.hitR2) ? (10 + Math.min(Math.max(ev.secondCushions, 0), 3) * 2) : 0;
        return ev;
      }

      function chooseAIShot() {
        var scoring = [], near = null, nearQ = -1;
        for (var deg = 0; deg < 360; deg += 6) {
          var ang = deg * Math.PI / 180;
          for (var pi = 0; pi < 3; pi++) {
            var pw = 50 + pi * 25;
            var ev = simulateShot(ang, pw);
            if (ev.points > 0) scoring.push({ angle: ang, power: pw, pts: ev.points });
            else {
              var q = (ev.hitR1 ? 1 : 0) + (ev.hitR2 ? 1 : 0) + Math.min(ev.cushions, 3) * 0.08 - (ev.foul ? 4 : 0);
              if (q > nearQ) { nearQ = q; near = { angle: ang, power: pw }; }
            }
          }
        }
        if (scoring.length) {
          // 높은 점수 샷을 선호하되 약간의 실수 허용
          scoring.sort(function (a, b) { return b.pts - a.pts; });
          var pick = scoring[Math.floor(Math.random() * Math.max(1, Math.min(3, scoring.length)))];
          return { angle: pick.angle + (Math.random() - 0.5) * 0.022, power: pick.power };
        }
        if (near) return { angle: near.angle + (Math.random() - 0.5) * 0.03, power: near.power };
        return { angle: Math.random() * Math.PI * 2, power: 60 };
      }

      /* ── 그리기 ─────────────────────────────── */
      function drawTable() {
        var c = ctx;
        c.clearRect(0, 0, W, H);
        var fg = c.createLinearGradient(0, 0, 0, H);
        fg.addColorStop(0, '#e0a453'); fg.addColorStop(1, '#a86a2b');
        c.fillStyle = fg;
        c.beginPath();
        if (c.roundRect) c.roundRect(0, 0, W, H, 18); else c.rect(0, 0, W, H);
        c.fill();
        c.lineWidth = 3; c.strokeStyle = '#6b3d12'; c.stroke();

        c.fillStyle = '#0f5a37';
        c.beginPath(); c.roundRect(L - 14, T - 14, (R - L) + 28, (B - T) + 28, 10); c.fill();
        var cg = c.createRadialGradient((L + R) / 2, (T + B) / 2, 30, (L + R) / 2, (T + B) / 2, 360);
        cg.addColorStop(0, '#37b476'); cg.addColorStop(1, '#1c814f');
        c.fillStyle = cg;
        c.fillRect(L, T, R - L, B - T);
        c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 2;
        c.strokeRect(L, T, R - L, B - T);
        c.strokeStyle = 'rgba(6,40,24,.55)'; c.lineWidth = 1;
        c.strokeRect(L - 8, T - 8, (R - L) + 16, (B - T) + 16);

        c.fillStyle = 'rgba(255,248,220,.92)';
        var i, dx, dy;
        for (i = 1; i <= 6; i++) {
          dx = L + i * (R - L) / 7;
          c.beginPath(); c.arc(dx, T - 17, 2.6, 0, Math.PI * 2); c.fill();
          c.beginPath(); c.arc(dx, B + 17, 2.6, 0, Math.PI * 2); c.fill();
        }
        for (i = 1; i <= 3; i++) {
          dy = T + i * (B - T) / 4;
          c.beginPath(); c.arc(L - 17, dy, 2.6, 0, Math.PI * 2); c.fill();
          c.beginPath(); c.arc(R + 17, dy, 2.6, 0, Math.PI * 2); c.fill();
        }
        c.beginPath(); c.arc((L + R) / 2, (T + B) / 2, 2.6, 0, Math.PI * 2);
        c.fillStyle = 'rgba(255,255,255,.5)'; c.fill();
      }

      function drawBall(b) {
        var c = ctx;
        c.beginPath(); c.ellipse(b.x + 2, b.y + 4, RAD, RAD * 0.9, 0, 0, Math.PI * 2);
        c.fillStyle = 'rgba(0,30,15,.35)'; c.fill();
        var g = c.createRadialGradient(b.x - 4, b.y - 5, 1.5, b.x, b.y, RAD + 1);
        if (b.id === 'white') { g.addColorStop(0, '#ffffff'); g.addColorStop(0.65, '#f2f5fb'); g.addColorStop(1, '#b9c2d4'); }
        else if (b.id === 'yellow') { g.addColorStop(0, '#fff3a8'); g.addColorStop(0.55, '#ffd23d'); g.addColorStop(1, '#c78a00'); }
        else { g.addColorStop(0, '#ff9aa8'); g.addColorStop(0.55, '#e8365d'); g.addColorStop(1, '#9c0d29'); }
        c.beginPath(); c.arc(b.x, b.y, RAD, 0, Math.PI * 2);
        c.fillStyle = g; c.fill();
        c.lineWidth = 1.2;
        c.strokeStyle = b.id === 'white' ? '#8994ab' : (b.id === 'yellow' ? '#b47a00' : '#7d0b20');
        c.stroke();
        if (b.id === 'white') {
          c.beginPath(); c.arc(b.x + 4, b.y + 3, 2.2, 0, Math.PI * 2);
          c.fillStyle = 'rgba(232,54,93,.85)'; c.fill();
        } else if (b.id === 'yellow') {
          c.beginPath(); c.arc(b.x + 4, b.y + 3, 2.2, 0, Math.PI * 2);
          c.fillStyle = 'rgba(28,34,88,.55)'; c.fill();
        }
      }

      function predict(angle) {
        var cue = balls[cueIndex()];
        var pts = [{ x: cue.x, y: cue.y }];
        var x = cue.x, y = cue.y;
        var dx = Math.cos(angle), dy = Math.sin(angle);
        var hit = null;
        for (var b = 0; b < 3; b++) {
          var bestT = Infinity, hitIdx = -1;
          for (var i = 0; i < balls.length; i++) {
            if (i === cueIndex()) continue;
            var ox = balls[i].x - x, oy = balls[i].y - y;
            var proj = ox * dx + oy * dy;
            if (proj <= 0) continue;
            var rr = RAD * 2;
            var d2 = ox * ox + oy * oy - proj * proj;
            if (d2 > rr * rr) continue;
            var t = proj - Math.sqrt(rr * rr - d2);
            if (t > 0.01 && t < bestT) { bestT = t; hitIdx = i; }
          }
          var tw = Infinity, nx = 0, ny = 0;
          if (dx > 0.0001) { var t1 = (R - RAD - x) / dx; if (t1 < tw) { tw = t1; nx = 1; ny = 0; } }
          if (dx < -0.0001) { var t2 = (L + RAD - x) / dx; if (t2 < tw) { tw = t2; nx = -1; ny = 0; } }
          if (dy > 0.0001) { var t3 = (B - RAD - y) / dy; if (t3 < tw) { tw = t3; nx = 0; ny = 1; } }
          if (dy < -0.0001) { var t4 = (T + RAD - y) / dy; if (t4 < tw) { tw = t4; nx = 0; ny = -1; } }
          if (bestT < tw) {
            var hx = x + dx * bestT, hy = y + dy * bestT;
            pts.push({ x: hx, y: hy });
            hit = { idx: hitIdx, x: hx, y: hy };
            break;
          }
          var wx = x + dx * tw, wy = y + dy * tw;
          pts.push({ x: wx, y: wy });
          x = wx; y = wy;
          if (nx !== 0) dx = -dx; else dy = -dy;
          if (b === 1) break;
        }
        return { pts: pts, hit: hit };
      }

      function drawAim() {
        if ((phase !== 'aim' && phase !== 'ai') || over) return;
        if (phase === 'aim' && turn !== 'player') return;
        var c = ctx, cue = balls[cueIndex()];
        var pr = predict(aimAngle);
        c.save();
        c.setLineDash([8, 7]);
        c.lineWidth = 2.5;
        c.strokeStyle = turn === 'player' ? 'rgba(255,248,200,.92)' : 'rgba(255,180,180,.85)';
        c.beginPath();
        c.moveTo(pr.pts[0].x, pr.pts[0].y);
        for (var i = 1; i < pr.pts.length; i++) c.lineTo(pr.pts[i].x, pr.pts[i].y);
        c.stroke();
        c.setLineDash([]);
        if (pr.hit) {
          c.beginPath(); c.arc(pr.hit.x, pr.hit.y, RAD, 0, Math.PI * 2);
          c.strokeStyle = 'rgba(255,248,200,.9)'; c.lineWidth = 2; c.stroke();
        }
        var back = 34 + power * 0.22;
        var bx = cue.x - Math.cos(aimAngle) * back, by = cue.y - Math.sin(aimAngle) * back;
        var ex = cue.x - Math.cos(aimAngle) * (back + 130), ey = cue.y - Math.sin(aimAngle) * (back + 130);
        c.lineCap = 'round';
        c.lineWidth = 7; c.strokeStyle = '#7a4a1e';
        c.beginPath(); c.moveTo(bx, by); c.lineTo(ex, ey); c.stroke();
        c.lineWidth = 3.4; c.strokeStyle = '#e7c183';
        c.beginPath(); c.moveTo(bx, by); c.lineTo(ex, ey); c.stroke();
        c.lineWidth = 4; c.strokeStyle = '#f5f8ff';
        c.beginPath(); c.moveTo(bx, by); c.lineTo(bx - Math.cos(aimAngle) * 6, by - Math.sin(aimAngle) * 6); c.stroke();
        c.restore();
      }

      function draw() {
        drawTable();
        drawAim();
        for (var i = 0; i < balls.length; i++) drawBall(balls[i]);
        if (phase === 'aim' && turn === 'player' && !over) {
          var cue = balls[0];
          ctx.save();
          ctx.beginPath(); ctx.arc(cue.x - spin.x * 7, cue.y + spin.y * 7, 2.6, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255,90,120,.9)'; ctx.fill();
          ctx.restore();
        }
      }

      function drawSpin() {
        sctx.clearRect(0, 0, 92, 92);
        var g = sctx.createRadialGradient(38, 36, 6, 46, 46, 42);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, '#eef2fa'); g.addColorStop(1, '#b6c0d4');
        sctx.beginPath(); sctx.arc(46, 46, 40, 0, Math.PI * 2);
        sctx.fillStyle = g; sctx.fill();
        sctx.lineWidth = 2.5; sctx.strokeStyle = '#1c2258'; sctx.stroke();
        sctx.beginPath(); sctx.moveTo(46, 12); sctx.lineTo(46, 80); sctx.moveTo(12, 46); sctx.lineTo(80, 46);
        sctx.strokeStyle = 'rgba(28,34,88,.22)'; sctx.lineWidth = 1.2; sctx.stroke();
        var dx = 46 + spin.x * 30, dy = 46 - spin.y * 30;
        sctx.beginPath(); sctx.arc(dx, dy, 7, 0, Math.PI * 2);
        sctx.fillStyle = '#e8365d'; sctx.fill();
        sctx.lineWidth = 2; sctx.strokeStyle = '#fff'; sctx.stroke();
      }

      function updateSpinLabel() {
        var parts = [];
        if (spin.y > 0.22) parts.push('밀어치기(상단)');
        else if (spin.y < -0.22) parts.push('끌어치기(하단)');
        if (spin.x < -0.22) parts.push('좌회전');
        else if (spin.x > 0.22) parts.push('우회전');
        spinInfoEl.textContent = parts.length ? parts.join(' · ') : '무회전 (가운데)';
      }

      function updateHud() {
        scoreEl.textContent = scoreP + '/' + TARGET;
        aiScoreEl.textContent = mode === 'ai' ? String(scoreA) : '-';
        innEl.textContent = String(innings);
        bestEl.textContent = best === null ? '-' : best + '이닝';
      }

      function showBanner(text, cls, ms) {
        bannerEl.textContent = text;
        bannerEl.className = 'ac-banner show' + (cls ? ' ' + cls : '');
        clearTimeout(bannerTimer);
        bannerTimer = setTimeout(function () { bannerEl.className = 'ac-banner'; }, ms || 900);
      }

      /* ── 게임 흐름 ─────────────────────────────── */
      function startRoll(angle, pw, sx, sy) {
        var ci = cueIndex();
        shot = { cue: ci, cushions: 0, hitR1: false, hitR2: false, secondCushions: -1, foul: false };
        var cue = balls[ci];
        cue.x = clamp(cue.x, L + RAD, R - RAD);
        cue.y = clamp(cue.y, T + RAD, B - RAD);
        var speed = 240 + pw * 10;
        cue.vx = Math.cos(angle) * speed;
        cue.vy = Math.sin(angle) * speed;
        cue.spinX = sx; cue.spinY = sy;
        phase = 'rolling';
        acc = 0;
        updateHud();
      }

      function shootPlayer() {
        if (phase !== 'aim' || over || turn !== 'player') return;
        startRoll(aimAngle, power, spin.x, spin.y);
      }

      function endGame(won) {
        over = true;
        phase = 'over';
        var sub = '이닝 ' + innings;
        if (mode === 'solo') {
          ovTitle.textContent = '🎉 목표 달성! ' + TARGET + '점';
          ovSub.textContent = sub + ' 만에 클리어!';
          var isNew = best === null || innings < best;
          if (isNew) {
            best = innings;
            Arcade.storage.set(BEST_KEY, best);
            updateHud();
          }
          newRecEl.hidden = !isNew;
          newRecEl.textContent = '🏆 새 최단 기록 ' + innings + '이닝!';
        } else {
          ovTitle.textContent = won ? '🎉 승리! ' + scoreP + ' : ' + scoreA : '😢 패배 ' + scoreP + ' : ' + scoreA;
          ovSub.textContent = sub + ' · AI ' + scoreA + '점';
          newRecEl.hidden = true;
        }
        overlay.classList.add('show');
      }

      function finishRoll() {
        for (var i = 0; i < balls.length; i++) { balls[i].vx = 0; balls[i].vy = 0; balls[i].spinX = 0; balls[i].spinY = 0; }
        var ev = shot;
        var scored = ev && !ev.foul && ev.hitR1 && ev.hitR2;
        var points = scored ? (10 + Math.min(Math.max(ev.secondCushions, 0), 3) * 2) : 0;
        var foul = ev && ev.foul;

        if (foul) {
          if (turn === 'player') scoreP = Math.max(0, scoreP - 10);
          else scoreA = Math.max(0, scoreA - 10);
          showBanner('-10 파울!', 'boss', 1000);
        } else if (points > 0) {
          if (turn === 'player') scoreP += points;
          else scoreA += points;
          var bonus = Math.min(Math.max(ev.secondCushions, 0), 3);
          showBanner('+' + points + '점!' + (bonus > 0 ? ' (기본 10 + 쿠션 ' + bonus + '×2)' : ''), 'clear', 1050);
        } else {
          showBanner(ev && (ev.hitR1 || ev.hitR2) ? '빨간 공 하나만! 0점' : '노 포인트', '', 900);
        }

        updateHud();
        if (points > 0) {
          if (scoreP >= TARGET) { endGame(true); return; }
          if (mode === 'ai' && scoreA >= TARGET) { endGame(false); return; }
        }

        var keepTurn = points > 0;
        if (keepTurn) {
          if (turn === 'ai') scheduleAI(700);
          else phase = 'aim';
        } else {
          // 턴 넘김 (혼자 모드에서도 다음 샷으로 이어짐)
          if (mode === 'solo') {
            innings++;
            phase = 'aim';
            updateHud();
          } else if (turn === 'player') {
            turn = 'ai';
            updateHud();
            scheduleAI(850);
          } else {
            turn = 'player';
            innings++;
            phase = 'aim';
            updateHud();
          }
        }
        draw();
      }

      function scheduleAI(delay) {
        phase = 'ai';
        draw();
        clearTimeout(aiTimer);
        clearTimeout(aiTimer2);
        aiTimer = setTimeout(function () {
          if (destroyed || over) return;
          var choice = chooseAIShot();
          aimAngle = choice.angle;
          power = choice.power;
          powerEl.value = String(power);
          powValEl.textContent = power + '%';
          draw();
          aiTimer2 = setTimeout(function () {
            if (destroyed || over) return;
            startRoll(choice.angle, choice.power, 0, 0);
          }, 450);
        }, delay || 700);
      }

      function newGame() {
        clearTimeout(aiTimer);
        clearTimeout(aiTimer2);
        resetBalls();
        scoreP = 0; scoreA = 0; innings = 1;
        turn = 'player'; phase = 'aim'; over = false; shot = null;
        power = 65; powerEl.value = '65'; powValEl.textContent = '65%';
        spin.x = 0; spin.y = 0;
        overlay.classList.remove('show');
        updateSpinLabel(); drawSpin(); updateHud(); draw();
      }

      /* ── 입력 ─────────────────────────────── */
      function canvasPoint(e) {
        var rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return null;
        return {
          x: (e.clientX - rect.left) * (W / rect.width),
          y: (e.clientY - rect.top) * (H / rect.height)
        };
      }

      function aimFromEvent(e) {
        if (phase !== 'aim' || over || turn !== 'player') return;
        var p = canvasPoint(e);
        if (!p) return;
        var cue = balls[cueIndex()];
        var dx = p.x - cue.x, dy = p.y - cue.y;
        if (dx * dx + dy * dy < 80) return;
        aimAngle = Math.atan2(dy, dx);
      }

      canvas.addEventListener('pointerdown', function (e) {
        if (phase !== 'aim' || over || turn !== 'player') return;
        e.preventDefault();
        aimFromEvent(e);
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      }, { signal: ac.signal });
      canvas.addEventListener('pointermove', function (e) {
        if (e.pointerType === 'mouse' && e.buttons === 0) return;
        if (phase !== 'aim' || over || turn !== 'player') return;
        e.preventDefault();
        aimFromEvent(e);
      }, { signal: ac.signal });
      canvas.addEventListener('pointerup', function (e) { e.preventDefault(); }, { signal: ac.signal });
      canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); }, { signal: ac.signal });

      function spinFromEvent(e) {
        var rect = spinCanvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        var x = (e.clientX - rect.left) * (92 / rect.width);
        var y = (e.clientY - rect.top) * (92 / rect.height);
        var sx = (x - 46) / 30, sy = -(y - 46) / 30;
        var m = Math.sqrt(sx * sx + sy * sy);
        if (m > 1) { sx /= m; sy /= m; }
        spin.x = clamp(sx, -1, 1); spin.y = clamp(sy, -1, 1);
        updateSpinLabel(); drawSpin(); draw();
      }
      spinCanvas.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        try { spinCanvas.setPointerCapture(e.pointerId); } catch (err) {}
        spinFromEvent(e);
      }, { signal: ac.signal });
      spinCanvas.addEventListener('pointermove', function (e) {
        if (e.buttons === 0 && e.pointerType === 'mouse') return;
        e.preventDefault(); spinFromEvent(e);
      }, { signal: ac.signal });

      spinCenterBtn.addEventListener('click', function () {
        spin.x = 0; spin.y = 0; updateSpinLabel(); drawSpin(); draw(); spinCenterBtn.blur();
      }, { signal: ac.signal });

      powerEl.addEventListener('input', function () {
        power = Number(powerEl.value) || 65;
        powValEl.textContent = power + '%';
        draw();
      }, { signal: ac.signal });

      shootBtn.addEventListener('click', function () { shootPlayer(); shootBtn.blur(); }, { signal: ac.signal });
      newBtn.addEventListener('click', function () { newGame(); newBtn.blur(); }, { signal: ac.signal });
      retryBtn.addEventListener('click', function () { newGame(); retryBtn.blur(); }, { signal: ac.signal });

      modesEl.addEventListener('click', function (e) {
        var b = e.target.closest('.b4-opt');
        if (!b) return;
        mode = b.getAttribute('data-mode');
        Array.prototype.forEach.call(modesEl.querySelectorAll('.b4-opt'), function (x) {
          var on = x === b;
          x.classList.toggle('is-active', on);
          x.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        newGame();
        if (b.blur) b.blur();
      }, { signal: ac.signal });

      window.addEventListener('keydown', function (e) {
        if (!document.body.contains(canvas)) return;
        if (phase === 'aim' && turn === 'player' && !over) {
          if (e.key === 'ArrowLeft') { aimAngle -= 0.03; e.preventDefault(); }
          else if (e.key === 'ArrowRight') { aimAngle += 0.03; e.preventDefault(); }
          else if (e.key === 'ArrowUp') { power = clamp(power + 5, 10, 100); powerEl.value = String(power); powValEl.textContent = power + '%'; e.preventDefault(); }
          else if (e.key === 'ArrowDown') { power = clamp(power - 5, 10, 100); powerEl.value = String(power); powValEl.textContent = power + '%'; e.preventDefault(); }
          else if (e.key === ' ' || e.key === 'Enter') { shootPlayer(); e.preventDefault(); }
        }
      }, { signal: ac.signal });

      function frame(ts) {
        if (destroyed) return;
        if (!lastTs) lastTs = ts;
        var dt = Math.min(0.05, (ts - lastTs) / 1000);
        lastTs = ts;
        if (phase === 'rolling') {
          acc += dt;
          var steps = 0;
          while (acc >= DT && steps < 40) {
            physicsStep(balls, DT, shot);
            acc -= DT; steps++;
          }
          if (!moving(balls) || !shot) {
            if (shot) finishRoll(); else phase = 'aim';
          }
        }
        draw();
        raf = window.requestAnimationFrame(frame);
      }

      newGame();
      raf = window.requestAnimationFrame(frame);

      return {
        destroy: function () {
          destroyed = true;
          clearTimeout(aiTimer);
          clearTimeout(aiTimer2);
          clearTimeout(bannerTimer);
          if (raf) window.cancelAnimationFrame(raf);
          try { ac.abort(); } catch (e) {}
        }
      };
    }
  });
})();
