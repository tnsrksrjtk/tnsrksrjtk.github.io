/* 동구 아케이드 — 게임 2: 2048 */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;

  var SIZE = 4;
  var BEST_KEY = 'best_2048';

  function emptyGrid() {
    var g = [];
    for (var r = 0; r < SIZE; r++) {
      var row = [];
      for (var c = 0; c < SIZE; c++) row.push(0);
      g.push(row);
    }
    return g;
  }

  function cloneGrid(g) {
    return g.map(function (row) { return row.slice(); });
  }

  function slideLine(line) {
    var arr = line.filter(function (v) { return v !== 0; });
    var out = [];
    var merged = [];
    var gain = 0;
    for (var i = 0; i < arr.length; i++) {
      if (i + 1 < arr.length && arr[i] === arr[i + 1]) {
        var v = arr[i] * 2;
        out.push(v);
        gain += v;
        merged.push(out.length - 1);
        i++;
      } else {
        out.push(arr[i]);
      }
    }
    while (out.length < SIZE) out.push(0);
    return { line: out, gain: gain, merged: merged };
  }

  // dir: 'left' | 'right' | 'up' | 'down'
  function moveGrid(grid, dir) {
    var g = cloneGrid(grid);
    var gain = 0;
    var moved = false;
    var mergedPositions = [];

    for (var i = 0; i < SIZE; i++) {
      var line = [];
      for (var k = 0; k < SIZE; k++) {
        if (dir === 'left') line.push(g[i][k]);
        else if (dir === 'right') line.push(g[i][SIZE - 1 - k]);
        else if (dir === 'up') line.push(g[k][i]);
        else line.push(g[SIZE - 1 - k][i]);
      }

      var res = slideLine(line);
      for (var k2 = 0; k2 < SIZE; k2++) {
        if (res.line[k2] !== line[k2]) { moved = true; break; }
      }
      gain += res.gain;

      for (var k3 = 0; k3 < SIZE; k3++) {
        var v = res.line[k3];
        if (dir === 'left') g[i][k3] = v;
        else if (dir === 'right') g[i][SIZE - 1 - k3] = v;
        else if (dir === 'up') g[k3][i] = v;
        else g[SIZE - 1 - k3][i] = v;
      }
      for (var m = 0; m < res.merged.length; m++) {
        var mi = res.merged[m];
        if (dir === 'left') mergedPositions.push([i, mi]);
        else if (dir === 'right') mergedPositions.push([i, SIZE - 1 - mi]);
        else if (dir === 'up') mergedPositions.push([mi, i]);
        else mergedPositions.push([SIZE - 1 - mi, i]);
      }
    }
    return { grid: g, gain: gain, moved: moved, mergedPositions: mergedPositions };
  }

  function hasMoves(grid) {
    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        if (grid[r][c] === 0) return true;
        if (c + 1 < SIZE && grid[r][c] === grid[r][c + 1]) return true;
        if (r + 1 < SIZE && grid[r][c] === grid[r + 1][c]) return true;
      }
    }
    return false;
  }

  Arcade.register({
    id: '2048',
    title: '2048',
    emoji: '🔢',
    theme: '2048',
    tags: ['퍼즐', '숫자'],
    desc: '같은 숫자 타일을 합쳐 더 큰 숫자를 만들어 보세요. 2048을 만들면 승리!',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    guide:
      '<h2>게임 방법</h2>' +
      '<ul>' +
        '<li>방향키 · <span class="kbd">W</span> <span class="kbd">A</span> <span class="kbd">S</span> <span class="kbd">D</span> · 화면 스와이프 · 방향 버튼으로 타일을 움직여요.</li>' +
        '<li>같은 숫자 타일 두 개가 부딪히면 하나로 합쳐지고 점수를 얻어요.</li>' +
        '<li>이동할 때마다 새 타일(2 또는 4)이 생기고, 더 이상 움직일 수 없으면 게임 오버!</li>' +
        '<li>2048 타일을 만들면 승리하고, 계속 플레이하며 더 높은 점수에 도전할 수 있어요.</li>' +
      '</ul>' +
      '<p>최고 점수는 이 브라우저에 자동으로 저장됩니다.</p>',

    mount: function (root) {
      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🔢 2048</h1>' +
              '<p class="sub">같은 숫자 타일을 합쳐 2048을 만들어 보세요!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">점수</span><span class="val" id="g2-score">0</span><span class="score-pop" id="g2-pop" aria-hidden="true"></span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="g2-best">0</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="g2048-root">' +
            '<div class="g2048-wrap">' +
              '<div class="g2048-board" id="g2-board" aria-label="2048 게임판"></div>' +
              '<div class="result-overlay" id="g2-overlay" role="dialog" aria-label="게임 결과">' +
                '<h3 id="g2-ovtitle"></h3>' +
                '<p id="g2-ovsub"></p>' +
                '<div class="new-record" id="g2-newrec" hidden>🏆 새 기록!</div>' +
                '<div class="ov-actions">' +
                  '<button class="btn primary" type="button" id="g2-continue" hidden>계속하기</button>' +
                  '<button class="btn primary" type="button" id="g2-retry">새 게임</button>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div class="g2048-controls">' +
              '<div class="g2048-pad" role="group" aria-label="방향 버튼">' +
                '<span class="sp"></span>' +
                '<button class="btn" type="button" data-dir="up" aria-label="위로 이동">▲</button>' +
                '<span class="sp"></span>' +
                '<button class="btn" type="button" data-dir="left" aria-label="왼쪽으로 이동">◀</button>' +
                '<span class="sp"></span>' +
                '<button class="btn" type="button" data-dir="right" aria-label="오른쪽으로 이동">▶</button>' +
                '<span class="sp"></span>' +
                '<button class="btn" type="button" data-dir="down" aria-label="아래로 이동">▼</button>' +
                '<span class="sp"></span>' +
              '</div>' +
              '<div class="g2048-side">' +
                '<button class="btn primary" type="button" id="g2-new">🔄 새 게임</button>' +
                '<p class="g2048-help">방향키 · WASD<br>스와이프 · 방향 버튼</p>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var boardEl = $('g2-board');
      var overlay = $('g2-overlay');
      var ovTitle = $('g2-ovtitle');
      var ovSub = $('g2-ovsub');
      var ovNewRec = $('g2-newrec');
      var continueBtn = $('g2-continue');
      var retryBtn = $('g2-retry');
      var newBtn = $('g2-new');
      var scoreEl = $('g2-score');
      var bestEl = $('g2-best');
      var popEl = $('g2-pop');

      var cells = [];
      for (var i = 0; i < SIZE * SIZE; i++) {
        var cell = document.createElement('div');
        cell.className = 'g2048-cell';
        boardEl.appendChild(cell);
        cells.push(cell);
      }

      var startBest = Number(Arcade.storage.get(BEST_KEY, 0)) || 0;
      var best = startBest;
      var grid = emptyGrid();
      var score = 0;
      var won = false;
      var keepPlaying = false;
      var over = false;
      var newRecord = false;
      var newPositions = new Set();
      var mergedSet = new Set();
      var popTimer = 0;
      var ac = new AbortController();
      var destroyed = false;

      function addRandomTile() {
        var empty = [];
        for (var r = 0; r < SIZE; r++) {
          for (var c = 0; c < SIZE; c++) {
            if (grid[r][c] === 0) empty.push([r, c]);
          }
        }
        if (!empty.length) return null;
        var pick = empty[Math.floor(Math.random() * empty.length)];
        grid[pick[0]][pick[1]] = Math.random() < 0.9 ? 2 : 4;
        return pick;
      }

      function render() {
        for (var r = 0; r < SIZE; r++) {
          for (var c = 0; c < SIZE; c++) {
            var v = grid[r][c];
            var cell = cells[r * SIZE + c];
            if (!v) {
              cell.innerHTML = '';
              continue;
            }
            var tile = document.createElement('div');
            var cls = 'tile2048 t' + (v > 2048 ? 'super' : v);
            var digits = String(v).length;
            if (digits === 3) cls += ' len3';
            else if (digits >= 4) cls += ' len4';
            var key = r * SIZE + c;
            if (newPositions.has(key)) cls += ' pop';
            if (mergedSet.has(key)) cls += ' bump';
            tile.className = cls;
            tile.textContent = String(v);
            cell.innerHTML = '';
            cell.appendChild(tile);
          }
        }
        newPositions = new Set();
        mergedSet = new Set();
        scoreEl.textContent = Arcade.fmtNumber(score);
        bestEl.textContent = Arcade.fmtNumber(best);
      }

      function showScorePop(gain) {
        popEl.textContent = '+' + gain;
        popEl.classList.remove('show');
        // 강제 리플로우로 애니메이션 재시작
        void popEl.offsetWidth;
        popEl.classList.add('show');
        if (popTimer) clearTimeout(popTimer);
        popTimer = setTimeout(function () { popEl.classList.remove('show'); }, 750);
      }

      function hideOverlay() {
        overlay.classList.remove('show');
      }

      function showWin() {
        ovTitle.textContent = '🎉 2048 달성!';
        ovSub.textContent = '현재 점수 ' + Arcade.fmtNumber(score) + '점 · 계속해서 더 높은 점수에 도전해 보세요!';
        ovNewRec.hidden = !newRecord;
        continueBtn.hidden = false;
        retryBtn.textContent = '새 게임';
        overlay.classList.add('show');
      }

      function showOver() {
        over = true;
        ovTitle.textContent = '게임 오버!';
        ovSub.textContent = '최종 점수 ' + Arcade.fmtNumber(score) + '점';
        ovNewRec.hidden = !newRecord;
        continueBtn.hidden = true;
        retryBtn.textContent = '다시 도전';
        overlay.classList.add('show');
      }

      function newGame() {
        grid = emptyGrid();
        score = 0;
        won = false;
        keepPlaying = false;
        over = false;
        newRecord = false;
        mergedSet = new Set();
        newPositions = new Set();
        var a = addRandomTile();
        var b = addRandomTile();
        if (a) newPositions.add(a[0] * SIZE + a[1]);
        if (b) newPositions.add(b[0] * SIZE + b[1]);
        hideOverlay();
        render();
      }

      function doMove(dir) {
        if (destroyed || over) return;
        if (won && !keepPlaying) return;

        var res = moveGrid(grid, dir);
        if (!res.moved) return;

        grid = res.grid;
        if (res.gain > 0) {
          score += res.gain;
          showScorePop(res.gain);
        }
        mergedSet = new Set();
        for (var i = 0; i < res.mergedPositions.length; i++) {
          var p = res.mergedPositions[i];
          mergedSet.add(p[0] * SIZE + p[1]);
        }
        newPositions = new Set();
        var np = addRandomTile();
        if (np) newPositions.add(np[0] * SIZE + np[1]);

        if (score > best) {
          best = score;
          Arcade.storage.set(BEST_KEY, best);
        }
        if (score > startBest) newRecord = true;

        render();

        if (!won && grid.some(function (row) { return row.indexOf(2048) !== -1; })) {
          won = true;
          if (!keepPlaying) {
            showWin();
            return;
          }
        }
        if (!hasMoves(grid)) {
          showOver();
        }
      }

      function continueGame() {
        keepPlaying = true;
        hideOverlay();
        if (!hasMoves(grid)) showOver();
      }

      /* ── 입력 ─────────────────────────────── */
      var keyMap = {
        ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
        w: 'up', a: 'left', s: 'down', d: 'right',
        W: 'up', A: 'left', S: 'down', D: 'right'
      };

      window.addEventListener('keydown', function (e) {
        if (destroyed) return;
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        var dir = keyMap[e.key];
        if (!dir) return;
        var tag = e.target && e.target.tagName ? e.target.tagName : '';
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        doMove(dir);
      }, { signal: ac.signal });

      var padEl = root.querySelector('.g2048-pad');
      padEl.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-dir]');
        if (!btn) return;
        doMove(btn.getAttribute('data-dir'));
        btn.blur();
      }, { signal: ac.signal });

      newBtn.addEventListener('click', function () { newGame(); newBtn.blur(); }, { signal: ac.signal });
      retryBtn.addEventListener('click', function () { newGame(); retryBtn.blur(); }, { signal: ac.signal });
      continueBtn.addEventListener('click', function () { continueGame(); continueBtn.blur(); }, { signal: ac.signal });

      // 스와이프
      var startX = 0, startY = 0, tracking = false;
      boardEl.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        tracking = true;
        startX = e.clientX;
        startY = e.clientY;
      }, { signal: ac.signal });
      window.addEventListener('pointerup', function (e) {
        if (!tracking) return;
        tracking = false;
        var dx = e.clientX - startX;
        var dy = e.clientY - startY;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
        if (Math.abs(dx) > Math.abs(dy)) doMove(dx > 0 ? 'right' : 'left');
        else doMove(dy > 0 ? 'down' : 'up');
      }, { signal: ac.signal });
      window.addEventListener('pointercancel', function () { tracking = false; }, { signal: ac.signal });

      newGame();

      return {
        destroy: function () {
          destroyed = true;
          if (popTimer) clearTimeout(popTimer);
          try { ac.abort(); } catch (e) {}
        }
      };
    }
  });
})();
