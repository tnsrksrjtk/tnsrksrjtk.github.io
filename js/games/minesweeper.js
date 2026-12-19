/* 동구 아케이드 — 게임 3: 지뢰찾기 (9 × 9, 지뢰 10개) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };

  var SIZE = 9;
  var TOTAL = SIZE * SIZE;
  var MINES = 10;
  var BEST_KEY = 'best_mines';

  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  // 각 칸의 이웃 목록 미리 계산
  var NEIGHBORS = (function () {
    var list = [];
    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        var nb = [];
        for (var dr = -1; dr <= 1; dr++) {
          for (var dc = -1; dc <= 1; dc++) {
            if (!dr && !dc) continue;
            var nr = r + dr, nc = c + dc;
            if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE) nb.push(nr * SIZE + nc);
          }
        }
        list.push(nb);
      }
    }
    return list;
  })();

  Arcade.register({
    id: 'mines',
    title: '지뢰찾기',
    emoji: '💣',
    theme: 'mines',
    tags: ['두뇌', '전략'],
    desc: '숫자 힌트를 보고 지뢰를 피해 모든 안전한 칸을 열어 보세요. 첫 칸은 항상 안전!',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtTime(v); },
    controls: '클릭/탭 열기 · 우클릭/F 깃발 · 방향키 이동 · Enter/Space 열기',
    mount: function (root) {
      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>💣 지뢰찾기</h1>' +
              '<p class="sub">숫자 힌트를 믿고 안전한 칸을 모두 여세요!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill"><span class="lbl">남은 지뢰</span><span class="val" id="ms-mines">10</span></div>' +
              '<div class="pill"><span class="lbl">시간</span><span class="val" id="ms-time">0:00</span></div>' +
              '<div class="pill hot"><span class="lbl">최고 기록</span><span class="val" id="ms-best">-</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="ms-root">' +
            '<div class="ms-wrap">' +
              '<div class="ms-board" id="ms-board" role="grid" aria-label="지뢰찾기 게임판"></div>' +
              '<div class="result-overlay" id="ms-overlay" role="dialog" aria-label="게임 결과">' +
                '<h3 id="ms-ovtitle"></h3>' +
                '<p id="ms-ovsub"></p>' +
                '<div class="new-record" id="ms-newrec" hidden>🏆 새 기록!</div>' +
                '<div class="ov-actions"><button class="btn primary" type="button" id="ms-retry">다시 도전</button></div>' +
              '</div>' +
            '</div>' +
            '<div class="ms-toolbar">' +
              '<button class="btn" type="button" id="ms-mode" aria-pressed="false">⛏ 열기 모드</button>' +
              '<button class="btn" type="button" id="ms-new">🔄 새 게임</button>' +
            '</div>' +
            '<p class="ms-hint" id="ms-hint">칸을 누르면 열려요 · <strong>깃발 모드</strong>나 우클릭(PC)으로 지뢰를 표시하세요.</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var board = $('ms-board');
      var overlay = $('ms-overlay');
      var ovTitle = $('ms-ovtitle');
      var ovSub = $('ms-ovsub');
      var ovNewRec = $('ms-newrec');
      var retryBtn = $('ms-retry');
      var newBtn = $('ms-new');
      var modeBtn = $('ms-mode');
      var minesEl = $('ms-mines');
      var timeEl = $('ms-time');
      var bestEl = $('ms-best');
      var hintEl = $('ms-hint');

      var storedBest = Arcade.storage.get(BEST_KEY, null);
      var best = (storedBest === null || storedBest === undefined) ? null : Number(storedBest);

      var cells = [];
      var mines = new Set();
      var revealed = new Uint8Array(TOTAL);
      var flags = new Uint8Array(TOTAL);
      var adj = new Uint8Array(TOTAL);
      var revealedCount = 0;
      var started = false;
      var finished = false;
      var won = false;
      var lostBomb = -1;
      var flagMode = false;
      var startTime = 0;
      var elapsed = 0;
      var timerId = 0;
      var newRecord = false;
      var ac = new AbortController();
      var destroyed = false;

      function updateBestPill() {
        bestEl.textContent = (best === null || best === undefined) ? '-' : Arcade.fmtTime(best);
      }

      function countFlags() {
        var n = 0;
        for (var i = 0; i < TOTAL; i++) if (flags[i] && !revealed[i]) n++;
        return n;
      }

      function updateMineCount() {
        minesEl.textContent = String(MINES - countFlags());
      }

      function updateModeBtn() {
        modeBtn.classList.toggle('accent', flagMode);
        modeBtn.setAttribute('aria-pressed', flagMode ? 'true' : 'false');
        modeBtn.textContent = flagMode ? '🚩 깃발 모드' : '⛏ 열기 모드';
        hintEl.innerHTML = flagMode
          ? '깃발 모드가 켜져 있어요. 칸을 누르면 깃발을 꽂습니다. 다시 눌러 열기 모드로 돌아가세요.'
          : '칸을 누르면 열려요 · <strong>깃발 모드</strong>나 우클릭(PC)으로 지뢰를 표시하세요.';
      }

      function buildBoard() {
        board.innerHTML = '';
        cells = [];
        for (var i = 0; i < TOTAL; i++) {
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'ms-cell';
          b.setAttribute('role', 'gridcell');
          b.setAttribute('data-i', String(i));
          b.setAttribute('aria-label', (Math.floor(i / SIZE) + 1) + '행 ' + ((i % SIZE) + 1) + '열');
          b.tabIndex = i === 0 ? 0 : -1;
          board.appendChild(b);
          cells.push(b);
        }
      }

      function renderCell(i) {
        var btn = cells[i];
        if (!btn) return;
        var cls = 'ms-cell';
        var txt = '';
        if (revealed[i]) {
          cls += ' open';
          if (mines.has(i)) {
            cls += (i === lostBomb) ? ' boom' : ' mine';
            txt = (i === lostBomb) ? '💥' : '💣';
          } else {
            var n = adj[i];
            if (n > 0) {
              cls += ' n' + n;
              txt = String(n);
            }
          }
        } else if (flags[i]) {
          if (finished && !won) {
            cls += ' flag wrong';
            txt = '❌';
          } else {
            cls += ' flag';
            txt = '🚩';
          }
        } else if (finished && !won && mines.has(i)) {
          cls += ' mine';
          txt = '💣';
        }
        btn.className = cls;
        btn.textContent = txt;
      }

      function placeMines(safeIdx) {
        mines = new Set();
        var forbidden = {};
        forbidden[safeIdx] = true;
        for (var k = 0; k < NEIGHBORS[safeIdx].length; k++) forbidden[NEIGHBORS[safeIdx][k]] = true;
        var pool = [];
        for (var i = 0; i < TOTAL; i++) if (!forbidden[i]) pool.push(i);
        shuffle(pool);
        for (var m = 0; m < MINES; m++) mines.add(pool[m]);
        for (var j = 0; j < TOTAL; j++) {
          var c = 0;
          for (var n = 0; n < NEIGHBORS[j].length; n++) if (mines.has(NEIGHBORS[j][n])) c++;
          adj[j] = c;
        }
      }

      // 2026-12-19: Esc 일시정지 동안에는 기록 시간이 흐르지 않도록 보정
      var pauseMark = 0, pausedTotal = 0;
      function activeElapsedMs() {
        var now = Date.now();
        var paused = pausedTotal + (pauseMark ? Math.max(0, now - pauseMark) : 0);
        return Math.max(0, now - startTime - paused);
      }
      function startTimer() {
        startTime = Date.now();
        pausedTotal = 0; pauseMark = 0;
        elapsed = 0;
        timeEl.textContent = '0:00';
        timerId = setInterval(function () {
          var nowPaused = !!(window.Arcade && Arcade.isPaused && Arcade.isPaused());
          if (nowPaused) { if (!pauseMark) pauseMark = Date.now(); }
          else if (pauseMark) { pausedTotal += Date.now() - pauseMark; pauseMark = 0; }
          elapsed = Math.floor(activeElapsedMs() / 1000);
          if (elapsed > 5999) elapsed = 5999;
          timeEl.textContent = Arcade.fmtTime(elapsed);
        }, 250);
      }

      function stopTimer() {
        if (timerId) {
          clearInterval(timerId);
          timerId = 0;
          if (pauseMark) { pausedTotal += Date.now() - pauseMark; pauseMark = 0; }
          elapsed = Math.floor(activeElapsedMs() / 1000);
          if (elapsed > 5999) elapsed = 5999;
          timeEl.textContent = Arcade.fmtTime(elapsed);
        }
      }

      function toggleFlag(i) {
        if (finished || revealed[i]) return;
        SND.play('flag');
        flags[i] = flags[i] ? 0 : 1;
        renderCell(i);
        updateMineCount();
      }

      function reveal(i) {
        if (finished || revealed[i] || flags[i]) return;

        if (!started) {
          started = true;
          placeMines(i);
          startTimer();
        }

        if (mines.has(i)) {
          SND.play('boom');
          revealed[i] = 1;
          lostBomb = i;
          lose();
          return;
        }

        SND.play(revealedCount > 0 ? 'open' : 'select');
        // 0인 칸은 주변까지 연쇄으로 열기
        var stack = [i];
        while (stack.length) {
          var cur = stack.pop();
          if (revealed[cur] || flags[cur] || mines.has(cur)) continue;
          revealed[cur] = 1;
          revealedCount++;
          renderCell(cur);
          if (adj[cur] === 0) {
            var nb = NEIGHBORS[cur];
            for (var k = 0; k < nb.length; k++) {
              if (!revealed[nb[k]] && !flags[nb[k]]) stack.push(nb[k]);
            }
          }
        }
        updateMineCount();

        if (revealedCount === TOTAL - MINES) win();
      }

      function win() {
        SND.play('win');
        finished = true;
        won = true;
        stopTimer();
        // 남은 지뢰에 깃발 표시
        for (var i = 0; i < TOTAL; i++) {
          if (mines.has(i)) {
            flags[i] = 1;
            renderCell(i);
          }
        }
        updateMineCount();

        if (best === null || best === undefined || elapsed < best) {
          best = elapsed;
          newRecord = true;
          Arcade.storage.set(BEST_KEY, best);
        }
        updateBestPill();

        ovTitle.textContent = '🎉 클리어!';
        ovSub.textContent = '시간 ' + Arcade.fmtTime(elapsed) + ' · 지뢰 ' + MINES + '개를 모두 찾았어요';
        ovNewRec.hidden = !newRecord;
        retryBtn.textContent = '다시 도전';
        overlay.classList.add('show');
      }

      function lose() {
        SND.play('lose');
        finished = true;
        won = false;
        stopTimer();
        for (var i = 0; i < TOTAL; i++) renderCell(i);
        updateMineCount();

        ovTitle.textContent = '💥 지뢰를 밟았어요!';
        ovSub.textContent = '시간 ' + Arcade.fmtTime(elapsed) + ' · 다시 도전해 보세요';
        ovNewRec.hidden = true;
        retryBtn.textContent = '다시 도전';
        overlay.classList.add('show');
      }

      function newGame() {
        if (timerId) { clearInterval(timerId); timerId = 0; }
        mines = new Set();
        revealed = new Uint8Array(TOTAL);
        flags = new Uint8Array(TOTAL);
        adj = new Uint8Array(TOTAL);
        revealedCount = 0;
        started = false;
        finished = false;
        won = false;
        lostBomb = -1;
        flagMode = false;
        elapsed = 0;
        newRecord = false;
        if (timerId) clearInterval(timerId);
        timerId = 0;
        timeEl.textContent = '0:00';
        minesEl.textContent = String(MINES);
        overlay.classList.remove('show');
        updateBestPill();
        buildBoard();
        updateModeBtn();
      }

      /* ── 입력 ─────────────────────────────── */
      board.addEventListener('click', function (e) {
        var btn = e.target.closest('.ms-cell');
        if (!btn || finished) return;
        var i = Number(btn.getAttribute('data-i'));
        if (flagMode) toggleFlag(i);
        else reveal(i);
      }, { signal: ac.signal });

      board.addEventListener('contextmenu', function (e) {
        var btn = e.target.closest('.ms-cell');
        if (!btn) return;
        e.preventDefault();
        if (finished) return;
        toggleFlag(Number(btn.getAttribute('data-i')));
      }, { signal: ac.signal });

      board.addEventListener('focusin', function (e) {
        var btn = e.target.closest('.ms-cell');
        if (!btn) return;
        for (var i = 0; i < cells.length; i++) cells[i].tabIndex = (cells[i] === btn) ? 0 : -1;
      }, { signal: ac.signal });

      board.addEventListener('keydown', function (e) {
        var btn = e.target.closest('.ms-cell');
        if (!btn) return;
        var i = Number(btn.getAttribute('data-i'));
        var r = Math.floor(i / SIZE), c = i % SIZE;
        var ni = -1;
        if (e.key === 'ArrowUp') ni = (r > 0) ? i - SIZE : i;
        else if (e.key === 'ArrowDown') ni = (r < SIZE - 1) ? i + SIZE : i;
        else if (e.key === 'ArrowLeft') ni = (c > 0) ? i - 1 : i;
        else if (e.key === 'ArrowRight') ni = (c < SIZE - 1) ? i + 1 : i;
        else if (e.key === 'f' || e.key === 'F') {
          e.preventDefault();
          if (!finished) toggleFlag(i);
          return;
        } else {
          return;
        }
        e.preventDefault();
        if (cells[ni]) {
          cells[ni].tabIndex = 0;
          btn.tabIndex = -1;
          cells[ni].focus();
        }
      }, { signal: ac.signal });

      modeBtn.addEventListener('click', function () {
        flagMode = !flagMode;
        updateModeBtn();
        modeBtn.blur();
      }, { signal: ac.signal });

      newBtn.addEventListener('click', function () { newGame(); newBtn.blur(); }, { signal: ac.signal });
      retryBtn.addEventListener('click', function () { newGame(); retryBtn.blur(); }, { signal: ac.signal });

      newGame();

      return {
        destroy: function () {
          destroyed = true;
          if (timerId) clearInterval(timerId);
          try { ac.abort(); } catch (e) {}
        }
      };
    }
  });
})();
