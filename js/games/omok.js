/* 동구 아케이드 — 게임 18: 오목 (15×15 · 일반룰 5목 · AI 난이도 3단계) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };

  var SIZE = 15, TOTAL = SIZE * SIZE;
  var W = 560, H = 600, CELL = 36;
  var X0 = 28, Y0 = 64;
  var BEST_KEY = 'omok_rec';
  var DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];

  function inBoard(r, c) { return r >= 0 && r < SIZE && c >= 0 && c < SIZE; }
  function rc(idx) { return [(idx / SIZE) | 0, idx % SIZE]; }

  function checkWin(b, r, c, side) {
    for (var d = 0; d < 4; d++) {
      var dr = DIRS[d][0], dc = DIRS[d][1];
      var cells = [{ r: r, c: c }];
      var k = 1;
      while (inBoard(r + dr * k, c + dc * k) && b[(r + dr * k) * SIZE + (c + dc * k)] === side) {
        cells.push({ r: r + dr * k, c: c + dc * k }); k++;
      }
      k = 1;
      while (inBoard(r - dr * k, c - dc * k) && b[(r - dr * k) * SIZE + (c - dc * k)] === side) {
        cells.unshift({ r: r - dr * k, c: c - dc * k }); k++;
      }
      if (cells.length >= 5) return { cells: cells, len: cells.length };
    }
    return null;
  }

  function winsAt(b, r, c, side) {
    for (var d = 0; d < 4; d++) {
      var dr = DIRS[d][0], dc = DIRS[d][1], count = 1, k = 1;
      while (inBoard(r + dr * k, c + dc * k) && b[(r + dr * k) * SIZE + (c + dc * k)] === side) { count++; k++; }
      k = 1;
      while (inBoard(r - dr * k, c - dc * k) && b[(r - dr * k) * SIZE + (c - dc * k)] === side) { count++; k++; }
      if (count >= 5) return true;
    }
    return false;
  }

  // (r,c)에 side를 놓는다고 가정했을 때 5칸 창(윈도)으로 공격 잠재력 점수
  function windowScore(b, r, c, side) {
    var opp = 3 - side, total = 0;
    for (var d = 0; d < 4; d++) {
      var dr = DIRS[d][0], dc = DIRS[d][1];
      for (var off = -4; off <= 0; off++) {
        var own = 0, empty = 0, bad = false;
        for (var k = 0; k < 5; k++) {
          var rr = r + dr * (off + k), cc = c + dc * (off + k);
          if (rr < 0 || rr >= SIZE || cc < 0 || cc >= SIZE) { bad = true; break; }
          var v = (rr === r && cc === c) ? side : b[rr * SIZE + cc];
          if (v === opp) { bad = true; break; }
          if (v === side) own++; else empty++;
        }
        if (bad) continue;
        if (own === 5) total += 1000000;
        else if (own === 4) total += 20000;
        else if (own === 3) total += 1200;
        else if (own === 2) total += 90;
        else if (own === 1) total += 6;
      }
    }
    return total;
  }

  function candidates(b, radius) {
    var seen = Object.create(null), list = [];
    for (var i = 0; i < TOTAL; i++) {
      if (!b[i]) continue;
      var p = rc(i);
      for (var dr = -radius; dr <= radius; dr++) {
        for (var dc = -radius; dc <= radius; dc++) {
          if (!dr && !dc) continue;
          var rr = p[0] + dr, cc = p[1] + dc;
          if (rr < 0 || rr >= SIZE || cc < 0 || cc >= SIZE) continue;
          var j = rr * SIZE + cc;
          if (b[j] || seen[j]) continue;
          seen[j] = 1; list.push(j);
        }
      }
    }
    return list;
  }

  function aiChoose(b, side, level) {
    var opp = 3 - side;
    var all = candidates(b, 2);
    if (!all.length) return 7 * SIZE + 7;
    var i, idx, p;

    // 어떤 난이도든 즉시 5목(이기기/막기)은 찾는다
    var bestWin = -1, bestWinScore = -Infinity;
    for (i = 0; i < all.length; i++) {
      idx = all[i]; p = rc(idx);
      if (winsAt(b, p[0], p[1], side)) {
        var ws = windowScore(b, p[0], p[1], side);
        if (ws > bestWinScore) { bestWinScore = ws; bestWin = idx; }
      }
    }
    if (bestWin >= 0) return bestWin;

    var bestBlock = -1, bestBlockScore = -Infinity;
    for (i = 0; i < all.length; i++) {
      idx = all[i]; p = rc(idx);
      if (winsAt(b, p[0], p[1], opp)) {
        var bs = windowScore(b, p[0], p[1], side) + windowScore(b, p[0], p[1], opp);
        if (bs > bestBlockScore) { bestBlockScore = bs; bestBlock = idx; }
      }
    }
    if (bestBlock >= 0) return bestBlock;

    if (level === 'easy') {
      // 초급: 1칸 주변만, 얕은 점수 + 큰 무작위성
      var near = all.filter(function (ci) {
        var pr = rc(ci);
        for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) {
          var rr = pr[0] + dr, cc = pr[1] + dc;
          if (inBoard(rr, cc) && b[rr * SIZE + cc]) return true;
        }
        return false;
      });
      if (!near.length) near = all;
      var bestE = near[0], bv = -Infinity;
      for (i = 0; i < near.length; i++) {
        idx = near[i]; p = rc(idx);
        var atk = windowScore(b, p[0], p[1], side);
        var def = windowScore(b, p[0], p[1], opp);
        var v = atk * 0.35 + def * 0.5 + Math.random() * 220;
        if (Math.random() < 0.2) v -= 400;
        if (v > bv) { bv = v; bestE = idx; }
      }
      return bestE;
    }

    if (level === 'medium') {
      // 중급: 열린 3·4 공격/방어 패턴 점수
      var bestM = all[0], bvM = -Infinity;
      for (i = 0; i < all.length; i++) {
        idx = all[i]; p = rc(idx);
        var a = windowScore(b, p[0], p[1], side);
        var df = windowScore(b, p[0], p[1], opp);
        var val = a + df * 0.92 + Math.random() * 8;
        if (val > bvM) { bvM = val; bestM = idx; }
      }
      return bestM;
    }

    // 고급: 상위 후보 2수 탐색 + 위협 점수 (내 수 → 상대 최선 응수)
    var list = [];
    for (i = 0; i < all.length; i++) {
      idx = all[i]; p = rc(idx);
      var atkH = windowScore(b, p[0], p[1], side);
      var defH = windowScore(b, p[0], p[1], opp);
      list.push({ idx: idx, s: atkH + defH * 1.02 });
    }
    list.sort(function (x, y) { return y.s - x.s; });
    var top = list.slice(0, Math.min(10, list.length));
    var bestH = top[0].idx, bestVal = -Infinity;
    for (i = 0; i < top.length; i++) {
      idx = top[i].idx; p = rc(idx);
      b[idx] = side;
      if (winsAt(b, p[0], p[1], side)) { b[idx] = 0; return idx; }
      // 상대 최선 응수
      var reply = candidates(b, 1);
      var oppBest = 0;
      for (var j = 0; j < reply.length; j++) {
        var q = rc(reply[j]);
        var oa = windowScore(b, q[0], q[1], opp);
        var od = windowScore(b, q[0], q[1], side);
        var ov = oa + od * 0.85;
        if (ov > oppBest) oppBest = ov;
      }
      b[idx] = 0;
      var myVal = top[i].s - oppBest * 0.88;
      if (myVal > bestVal) { bestVal = myVal; bestH = idx; }
    }
    return bestH;
  }

  /* ── 게임 등록 ─────────────────────────────────── */
  Arcade.register({
    id: 'omok',
    title: '오목',
    emoji: '⚫',
    theme: 'omok',
    tags: ['보드', '두뇌'],
    desc: '15×15 오목판에서 AI와 대결! 흑·백 선후공 선택과 난이도 초급·중급·고급, 한 수 무르기, 정확한 5목 판정.',
    bestKey: BEST_KEY,
    formatBest: function (v) {
      if (!v) return '-';
      return (v.w || 0) + '승 ' + (v.l || 0) + '패';
    },
    controls: '바둑판 클릭/터치로 착수 · PC 마우스 미리보기 · ↩ 한 수 무르기',
    mount: function (root) {
      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>⚫ 오목</h1>' +
              '<p class="sub">15×15 · 일반룰(5목 이상 승리) · AI 3단계</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">차례</span><span class="val" id="om-turn">내 차례</span></div>' +
              '<div class="pill"><span class="lbl">전적</span><span class="val" id="om-rec">-</span></div>' +
              '<div class="pill"><span class="lbl">규칙</span><span class="val" id="om-rule">5목↑</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="om-root">' +
            '<div class="om-stage-wrap">' +
              '<canvas class="om-canvas" id="om-canvas" width="' + W + '" height="' + H + '" role="img" aria-label="오목 게임판"></canvas>' +
              '<div class="ac-banner" id="om-banner" aria-live="polite"></div>' +
              '<div class="result-overlay" id="om-overlay" role="dialog" aria-label="게임 결과">' +
                '<h3 id="om-ovtitle"></h3>' +
                '<p class="ov-reason" id="om-ovreason"></p>' +
                '<p id="om-ovsub"></p>' +
                '<div class="new-record" id="om-newrec" hidden></div>' +
                '<div class="ov-actions">' +
                  '<button class="btn primary" type="button" id="om-retry">다시 도전</button>' +
                  '<button class="btn ov-peek" type="button" id="om-peek">👁 판 다시 보기</button>' +
                '</div>' +
              '</div>' +
              '<button class="btn ov-peek-back" type="button" id="om-peekback" hidden>↩ 결과 보기</button>' +
            '</div>' +
            '<div class="om-controls">' +
              '<div class="om-group">' +
                '<span class="om-lbl">AI 난이도</span>' +
                '<div class="om-btns" id="om-diff">' +
                  '<button class="btn om-opt" type="button" data-diff="easy">초급</button>' +
                  '<button class="btn om-opt is-active" type="button" data-diff="medium">중급</button>' +
                  '<button class="btn om-opt" type="button" data-diff="hard">고급</button>' +
                '</div>' +
              '</div>' +
              '<div class="om-group">' +
                '<span class="om-lbl">내 돌 (선후공)</span>' +
                '<div class="om-btns" id="om-side">' +
                  '<button class="btn om-opt is-active" type="button" data-side="black">⚫ 흑 선공</button>' +
                  '<button class="btn om-opt" type="button" data-side="white">⚪ 백 후공</button>' +
                '</div>' +
              '</div>' +
              '<div class="om-actions">' +
                '<button class="btn" type="button" id="om-undo">↩ 한 수 무르기</button>' +
                '<button class="btn" type="button" id="om-new">🔄 새 게임</button>' +
              '</div>' +
            '</div>' +
            '<p class="om-hint">바둑판을 누르면 내 돌이 놓입니다 · 마지막 수는 <b style="color:#ff5a7a">빨간 점</b> · 5목 이상 이으면 승리(장목도 승리, 금수 없음)</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var canvas = $('om-canvas');
      var ctx = canvas.getContext('2d');
      var turnEl = $('om-turn');
      var recEl = $('om-rec');
      var bannerEl = $('om-banner');
      var overlay = $('om-overlay');
      var ovTitle = $('om-ovtitle');
      var ovSub = $('om-ovsub');
      var newRecEl = $('om-newrec');
      var ovReason = $('om-ovreason');
      var peekBtn = $('om-peek');
      var peekBackBtn = $('om-peekback');
      var retryBtn = $('om-retry');
      var undoBtn = $('om-undo');
      var newBtn = $('om-new');
      var diffWrap = $('om-diff');
      var sideWrap = $('om-side');

      var record = Arcade.storage.get(BEST_KEY, null);
      if (!record || typeof record !== 'object') record = { w: 0, l: 0 };

      var difficulty = 'medium';
      var playerSide = 1; // 1 = 흑, 2 = 백
      var aiSide = 2;
      var board = new Array(TOTAL).fill(0);
      var history = [];
      var lastMove = -1;
      var winInfo = null;
      var hoverIdx = -1;
      var over = false;
      var thinking = false;
      var bannerTimer = 0;
      var destroyed = false;
      var ac = new AbortController();

      function clampNum(v, a, b) { return v < a ? a : v > b ? b : v; }
      var winGlowT = 0, winGlowRaf = 0, resultTimer = 0;
      function startWinGlow() {
        stopWinGlow();
        var last = 0;
        function step(ts) {
          if (destroyed) return;
          if (!last) last = ts;
          winGlowT += Math.min(0.05, (ts - last) / 1000); last = ts;
          if (winInfo) { draw(); winGlowRaf = window.requestAnimationFrame(step); }
          else winGlowRaf = 0;
        }
        winGlowRaf = window.requestAnimationFrame(step);
      }
      function stopWinGlow() { if (winGlowRaf) { cancelAnimationFrame(winGlowRaf); winGlowRaf = 0; } }

      function cx(c) { return X0 + c * CELL; }
      function cy(r) { return Y0 + r * CELL; }

      function updateHud() {
        if (over) turnEl.textContent = '종료';
        else if (thinking) turnEl.textContent = 'AI 생각 중…';
        else turnEl.textContent = '내 차례';
        recEl.textContent = (record.w || record.l) ? ((record.w || 0) + '승 ' + (record.l || 0) + '패') : '-';
      }

      function showBanner(text, cls, ms) {
        bannerEl.textContent = text;
        bannerEl.className = 'ac-banner show' + (cls ? ' ' + cls : '');
        clearTimeout(bannerTimer);
        bannerTimer = setTimeout(function () { bannerEl.className = 'ac-banner'; }, ms || 900);
      }

      function drawStone(r, c, side, alpha) {
        var x = cx(c), y = cy(r), rad = 15.6;
        ctx.save();
        if (alpha !== undefined) ctx.globalAlpha = alpha;
        ctx.beginPath(); ctx.ellipse(x + 1.5, y + 3.5, rad, rad * 0.92, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(60,35,5,.3)'; ctx.fill();
        var g = ctx.createRadialGradient(x - 5, y - 6, 2, x, y, rad);
        if (side === 1) {
          g.addColorStop(0, '#6b7280'); g.addColorStop(0.45, '#262b3a'); g.addColorStop(1, '#0b0e18');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
          ctx.lineWidth = 1.5; ctx.strokeStyle = '#05070d'; ctx.stroke();
        } else {
          g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, '#f4f6fb'); g.addColorStop(1, '#c9cfdd');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
          ctx.lineWidth = 1.5; ctx.strokeStyle = '#8b93a8'; ctx.stroke();
        }
        ctx.beginPath(); ctx.ellipse(x - 4.5, y - 5, 4.2, 2.6, -0.5, 0, Math.PI * 2);
        ctx.fillStyle = side === 1 ? 'rgba(255,255,255,.22)' : 'rgba(255,255,255,.9)'; ctx.fill();
        ctx.restore();
      }

      function draw() {
        var c = ctx;
        c.clearRect(0, 0, W, H);
        var g = c.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#fbe3ac'); g.addColorStop(1, '#e2b56a');
        c.fillStyle = g;
        c.beginPath();
        if (c.roundRect) c.roundRect(0, 0, W, H, 16); else c.rect(0, 0, W, H);
        c.fill();

        // 격자
        c.strokeStyle = '#5f3c14'; c.lineWidth = 1.25;
        for (var i = 0; i < SIZE; i++) {
          c.beginPath(); c.moveTo(cx(0), cy(i)); c.lineTo(cx(SIZE - 1), cy(i)); c.stroke();
          c.beginPath(); c.moveTo(cx(i), cy(0)); c.lineTo(cx(i), cy(SIZE - 1)); c.stroke();
        }
        c.lineWidth = 2.6;
        c.strokeRect(cx(0), cy(0), (SIZE - 1) * CELL, (SIZE - 1) * CELL);

        // 화점
        [[3, 3], [3, 7], [3, 11], [7, 3], [7, 7], [7, 11], [11, 3], [11, 7], [11, 11]].forEach(function (p) {
          c.beginPath(); c.arc(cx(p[1]), cy(p[0]), 3.6, 0, Math.PI * 2);
          c.fillStyle = '#5f3c14'; c.fill();
        });

        // 좌표
        c.font = '700 10px ui-monospace, Menlo, monospace';
        c.fillStyle = 'rgba(95,60,20,.7)';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        for (var k = 0; k < SIZE; k++) {
          c.fillText(String.fromCharCode(65 + k), cx(k), 44);
          c.fillText(String(k + 1), 12, cy(k));
        }

        // 승리 5목 강조 (반짝이는 금색 줄 + 각 돌 링 + 라벨)
        if (winInfo) {
          var pulse = 0.55 + 0.45 * Math.abs(Math.sin(winGlowT * 3.2));
          var f = winInfo.cells[0], l = winInfo.cells[winInfo.cells.length - 1];
          c.save();
          c.lineCap = 'round';
          c.beginPath(); c.moveTo(cx(f.c), cy(f.r)); c.lineTo(cx(l.c), cy(l.r));
          c.strokeStyle = 'rgba(255,90,90,' + (0.35 + 0.4 * pulse).toFixed(2) + ')'; c.lineWidth = 14; c.stroke();
          c.beginPath(); c.moveTo(cx(f.c), cy(f.r)); c.lineTo(cx(l.c), cy(l.r));
          c.strokeStyle = 'rgba(255,226,80,' + (0.75 + 0.25 * pulse).toFixed(2) + ')'; c.lineWidth = 5; c.stroke();
          for (var wi = 0; wi < winInfo.cells.length; wi++) {
            var wc = winInfo.cells[wi];
            c.beginPath(); c.arc(cx(wc.c), cy(wc.r), 18.5 + pulse * 2.4, 0, Math.PI * 2);
            c.strokeStyle = 'rgba(255,255,255,' + (0.5 + 0.45 * pulse).toFixed(2) + ')'; c.lineWidth = 2.4; c.stroke();
          }
          // 라벨
          var mx = (cx(f.c) + cx(l.c)) / 2, my = (cy(f.r) + cy(l.r)) / 2;
          var label = winInfo.len + '목 완성!';
          c.font = '900 13px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
          var lw = c.measureText(label).width + 22;
          var ly = clampNum(my - 30, 34, H - 30);
          c.beginPath();
          if (c.roundRect) c.roundRect(mx - lw / 2, ly - 12, lw, 24, 12); else c.rect(mx - lw / 2, ly - 12, lw, 24);
          c.fillStyle = 'rgba(180,20,40,.92)'; c.fill();
          c.strokeStyle = '#ffe27a'; c.lineWidth = 2; c.stroke();
          c.fillStyle = '#fff3b0'; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText(label, mx, ly + 1);
          c.restore();
        }

        // 호버 미리보기
        if (hoverIdx >= 0 && !board[hoverIdx] && !over && !thinking && (history.length === 0 || true)) {
          var hp = rc(hoverIdx);
          drawStone(hp[0], hp[1], playerSide, 0.42);
        }

        // 돌
        for (var idx = 0; idx < TOTAL; idx++) {
          if (!board[idx]) continue;
          var p = rc(idx);
          drawStone(p[0], p[1], board[idx]);
        }

        // 마지막 착수 표시
        if (lastMove >= 0 && !winInfo) {
          var lp = rc(lastMove);
          c.beginPath(); c.arc(cx(lp[1]), cy(lp[0]), 4.2, 0, Math.PI * 2);
          c.fillStyle = '#ff3d63'; c.fill();
          c.lineWidth = 1.5; c.strokeStyle = '#fff'; c.stroke();
        }
      }

      function dirName(cells) {
        if (!cells || cells.length < 2) return '';
        var a = cells[0], z = cells[cells.length - 1];
        var dr = Math.abs(z.r - a.r), dc = Math.abs(z.c - a.c);
        if (dr === 0) return '가로';
        if (dc === 0) return '세로';
        return (dr === dc) ? ((z.r - a.r) * (z.c - a.c) > 0 ? '↘ 대각선' : '↗ 대각선') : '대각선';
      }
      function cellName(p) { return String.fromCharCode(65 + p.c) + (p.r + 1); }
      function winReasonText(winner, info) {
        if (winner === 0) return '무승부 이유: 판 225칸이 모두 차서 더 놓을 곳이 없습니다.';
        var who = winner === 1 ? '흑' : '백';
        var mine = winner === playerSide;
        var d = dirName(info.cells);
        var a = info.cells[0], z = info.cells[info.cells.length - 1];
        return (mine ? '승리 이유: 내 ' : '패배 이유: 상대 ') + who + '돌이 ' + d + ' ' + info.len + '목을 완성했습니다 (' +
          cellName(a) + ' → ' + cellName(z) + ')' + (info.len >= 6 ? ' · 장목도 승리' : '') + '.';
      }

      function endGame(winner, info) {
        SND.play(winner === 0 ? 'lose' : (winner === playerSide ? 'win' : 'lose'));
        over = true;
        thinking = false;
        winInfo = info || null;
        hoverIdx = -1;
        var humanWon = winner === playerSide;
        if (record.w === undefined) record.w = 0;
        if (record.l === undefined) record.l = 0;
        if (winner === 0) { /* 무승부 */ }
        else if (humanWon) record.w++; else record.l++;
        Arcade.storage.set(BEST_KEY, record);
        updateHud();
        // 결과를 바로 띄우지 않고, 결정타(5목 줄)를 1.4초 먼저 보여준다
        updateHud(); draw();
        startWinGlow();
        var name = winner === 1 ? '흑' : winner === 2 ? '백' : '';
        if (winner !== 0 && info) showBanner('결정타! ' + name + ' ' + info.len + '목!', 'boss', 1500);
        else if (winner === 0) showBanner('판이 가득 찼습니다', 'boss', 1500);
        ovReason.textContent = winReasonText(winner, info);
        if (winner === 0) {
          ovTitle.textContent = '🤝 무승부!';
          ovSub.textContent = '판이 가득 찼어요. 다시 도전해 보세요!';
        } else {
          ovTitle.textContent = humanWon ? '🎉 승리!' : '😢 패배…';
          ovSub.textContent = name + ' ' + info.len + '목 완성 · 내가 ' + (playerSide === 1 ? '흑' : '백') + ' · AI ' + (difficulty === 'easy' ? '초급' : difficulty === 'hard' ? '고급' : '중급');
        }
        newRecEl.hidden = false;
        newRecEl.textContent = '🏆 전적 ' + (record.w || 0) + '승 ' + (record.l || 0) + '패';
        overlay.classList.remove('show');
        peekBackBtn.hidden = true;
        clearTimeout(resultTimer);
        resultTimer = setTimeout(function () {
          if (destroyed) return;
          overlay.classList.add('show');
        }, 1400);
      }

      function place(idx, side) {
        var p = rc(idx);
        SND.play('place');   // 돌 "탁!"
        board[idx] = side;
        history.push({ idx: idx, side: side });
        lastMove = idx;
        var win = checkWin(board, p[0], p[1], side);
        if (win) { endGame(side, win); return true; }
        var full = history.length >= TOTAL;
        if (full) { endGame(0, null); return true; }
        return false;
      }

      function scheduleAI() {
        thinking = true;
        hoverIdx = -1;
        updateHud(); draw();
        setTimeout(function () {
          if (destroyed || over) return;
          var idx = aiChoose(board, aiSide, difficulty);
          thinking = false;
          if (!place(idx, aiSide)) { updateHud(); draw(); }
        }, 140);
      }

      function humanMove(idx) {
        if (over || thinking || board[idx]) return;
        if (place(idx, playerSide)) return;
        updateHud(); draw();
        scheduleAI();
      }

      function rebuild() {
        board = new Array(TOTAL).fill(0);
        for (var i = 0; i < history.length; i++) board[history[i].idx] = history[i].side;
        lastMove = history.length ? history[history.length - 1].idx : -1;
        winInfo = null;
      }

      function undo() {
        if (thinking || over || !history.length) return;
        while (history.length && history[history.length - 1].side === aiSide) history.pop();
        if (history.length && history[history.length - 1].side === playerSide) history.pop();
        rebuild();
        clearTimeout(resultTimer); stopWinGlow();
        overlay.classList.remove('show');
        peekBackBtn.hidden = true;
        updateHud(); draw();
      }

      function newGame() {
        aiSide = 3 - playerSide;
        board = new Array(TOTAL).fill(0);
        history = []; lastMove = -1; winInfo = null; hoverIdx = -1;
        over = false; thinking = false;
        clearTimeout(resultTimer); stopWinGlow();
        overlay.classList.remove('show');
        peekBackBtn.hidden = true;
        updateHud(); draw();
        if (aiSide === 1) scheduleAI();
      }

      function eventToCell(e) {
        var rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return -1;
        var x = (e.clientX - rect.left) * (W / rect.width);
        var y = (e.clientY - rect.top) * (H / rect.height);
        var col = Math.round((x - X0) / CELL), row = Math.round((y - Y0) / CELL);
        if (col < 0 || col >= SIZE || row < 0 || row >= SIZE) return -1;
        var dx = x - cx(col), dy = y - cy(row);
        if (dx * dx + dy * dy > Math.pow(CELL * 0.72, 2)) return -1;
        return row * SIZE + col;
      }

      canvas.addEventListener('pointerdown', function (e) {
        if (over || thinking) return;
        var idx = eventToCell(e);
        if (idx < 0) return;
        e.preventDefault();
        humanMove(idx);
      }, { signal: ac.signal });

      canvas.addEventListener('pointermove', function (e) {
        if (e.pointerType && e.pointerType !== 'mouse') return;
        if (over || thinking) { if (hoverIdx !== -1) { hoverIdx = -1; draw(); } return; }
        var idx = eventToCell(e);
        if (idx !== hoverIdx) { hoverIdx = idx; draw(); }
      }, { signal: ac.signal });

      canvas.addEventListener('pointerleave', function () {
        if (hoverIdx !== -1) { hoverIdx = -1; draw(); }
      }, { signal: ac.signal });

      canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); }, { signal: ac.signal });

      function setActive(wrap, attr, val) {
        Array.prototype.forEach.call(wrap.querySelectorAll('.om-opt'), function (b) {
          var on = b.getAttribute(attr) === val;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
      }

      diffWrap.addEventListener('click', function (e) {
        var b = e.target.closest('.om-opt');
        if (!b) return;
        difficulty = b.getAttribute('data-diff');
        setActive(diffWrap, 'data-diff', difficulty);
        if (b.blur) b.blur();
      }, { signal: ac.signal });

      sideWrap.addEventListener('click', function (e) {
        var b = e.target.closest('.om-opt');
        if (!b) return;
        playerSide = b.getAttribute('data-side') === 'white' ? 2 : 1;
        setActive(sideWrap, 'data-side', playerSide === 1 ? 'black' : 'white');
        newGame();
        if (b.blur) b.blur();
      }, { signal: ac.signal });

      peekBtn.addEventListener('click', function () {
        overlay.classList.remove('show');
        peekBackBtn.hidden = false;
        peekBtn.blur();
      }, { signal: ac.signal });
      peekBackBtn.addEventListener('click', function () {
        overlay.classList.add('show');
        peekBackBtn.hidden = true;
        peekBackBtn.blur();
      }, { signal: ac.signal });

      undoBtn.addEventListener('click', function () { undo(); undoBtn.blur(); }, { signal: ac.signal });
      newBtn.addEventListener('click', function () { newGame(); newBtn.blur(); }, { signal: ac.signal });
      retryBtn.addEventListener('click', function () { newGame(); retryBtn.blur(); }, { signal: ac.signal });

      newGame();

      return {
        destroy: function () {
          destroyed = true;
          clearTimeout(bannerTimer);
          clearTimeout(resultTimer);
          if (winGlowRaf) cancelAnimationFrame(winGlowRaf);
          try { ac.abort(); } catch (e) {}
        }
      };
    }
  });
})();
