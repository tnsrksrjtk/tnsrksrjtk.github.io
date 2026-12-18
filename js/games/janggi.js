/* 동구 아케이드 — 게임 17: 장기 (한국 장기 정통 규칙 · AI 난이도 3단계) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;

  var COLS = 9, ROWS = 10, TOTAL = COLS * ROWS;
  var W = 520, H = 600, X0 = 44, Y0 = 54, CELL = 54;
  var BEST_KEY = 'janggi_rec';

  var VALUES = { R: 13, C: 7, H: 5, E: 3, A: 3, P: 2, K: 0 };
  var GLYPH = {
    0: { R: '車', C: '包', H: '馬', E: '象', A: '士', K: '楚', P: '卒' },
    1: { R: '車', C: '包', H: '馬', E: '象', A: '士', K: '漢', P: '兵' }
  };
  var DIRS4 = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  var DIAG4 = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  var HORSE = [[-2, -1], [-2, 1], [2, -1], [2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2]];
  var ELEPH = [[-3, -2], [-3, 2], [3, -2], [3, 2], [-2, -3], [-2, 3], [2, -3], [2, 3]];

  function inBoard(r, c) { return r >= 0 && r < ROWS && c >= 0 && c < COLS; }
  function inPalace(r, c, side) {
    if (c < 3 || c > 5) return false;
    return side === 0 ? (r >= 7 && r <= 9) : (r >= 0 && r <= 2);
  }
  function onPalaceDiag(r, c, side) {
    var lr = side === 0 ? r - 7 : r;
    var lc = c - 3;
    return lr === lc || lr + lc === 2;
  }
  function sgn(v) { return v > 0 ? 1 : v < 0 ? -1 : 0; }

  function makePiece(s, t) { return { s: s, t: t }; }

  function backRank(s, form) {
    var left = form === 'sangma' ? ['E', 'H'] : ['H', 'E'];
    var right = form === 'sangma' ? ['E', 'H'] : (form === 'mirror' ? ['E', 'H'] : ['H', 'E']);
    return [
      makePiece(s, 'R'), makePiece(s, left[0]), makePiece(s, left[1]),
      makePiece(s, 'A'), makePiece(s, 'K'), makePiece(s, 'A'),
      makePiece(s, right[0]), makePiece(s, right[1]), makePiece(s, 'R')
    ];
  }

  function initialBoard(form) {
    var b = new Array(TOTAL).fill(null);
    var hanBack = backRank(1, form), choBack = backRank(0, form);
    for (var c = 0; c < COLS; c++) { b[c] = hanBack[c]; b[9 * COLS + c] = choBack[c]; }
    b[2 * COLS + 1] = makePiece(1, 'C'); b[2 * COLS + 7] = makePiece(1, 'C');
    b[7 * COLS + 1] = makePiece(0, 'C'); b[7 * COLS + 7] = makePiece(0, 'C');
    for (var i = 0; i < COLS; i += 2) {
      b[3 * COLS + i] = makePiece(1, 'P');
      b[6 * COLS + i] = makePiece(0, 'P');
    }
    return b;
  }

  /* ── 기물 이동 규칙 ─────────────────────────────── */
  function genPseudo(b, side, out) {
    for (var idx = 0; idx < TOTAL; idx++) {
      var p = b[idx];
      if (!p || p.s !== side) continue;
      var r = (idx / COLS) | 0, c = idx % COLS, t = p.t;
      var k, dr, dc, nr, nc, q;
      if (t === 'R') {
        for (k = 0; k < 4; k++) {
          dr = DIRS4[k][0]; dc = DIRS4[k][1]; nr = r + dr; nc = c + dc;
          while (inBoard(nr, nc)) {
            q = b[nr * COLS + nc];
            if (!q) out.push({ from: idx, to: nr * COLS + nc });
            else { if (q.s !== side) out.push({ from: idx, to: nr * COLS + nc }); break; }
            nr += dr; nc += dc;
          }
        }
      } else if (t === 'C') {
        // 포: 다른 기물 1개를 넘어야 이동/잡기, 포는 넘지도 잡지도 못한다
        for (k = 0; k < 4; k++) {
          dr = DIRS4[k][0]; dc = DIRS4[k][1]; nr = r + dr; nc = c + dc;
          var screen = null;
          while (inBoard(nr, nc)) {
            q = b[nr * COLS + nc];
            if (q) { screen = q; break; }
            nr += dr; nc += dc;
          }
          if (!screen || screen.t === 'C') continue;
          nr += dr; nc += dc;
          while (inBoard(nr, nc)) {
            q = b[nr * COLS + nc];
            if (!q) out.push({ from: idx, to: nr * COLS + nc });
            else {
              if (q.s !== side && q.t !== 'C') out.push({ from: idx, to: nr * COLS + nc });
              break;
            }
            nr += dr; nc += dc;
          }
        }
      } else if (t === 'H') {
        for (k = 0; k < 8; k++) {
          dr = HORSE[k][0]; dc = HORSE[k][1]; nr = r + dr; nc = c + dc;
          if (!inBoard(nr, nc)) continue;
          var hlr = r + (Math.abs(dr) === 2 ? sgn(dr) : 0);
          var hlc = c + (Math.abs(dc) === 2 ? sgn(dc) : 0);
          if (b[hlr * COLS + hlc]) continue;
          q = b[nr * COLS + nc];
          if (!q || q.s !== side) out.push({ from: idx, to: nr * COLS + nc });
        }
      } else if (t === 'E') {
        for (k = 0; k < 8; k++) {
          dr = ELEPH[k][0]; dc = ELEPH[k][1]; nr = r + dr; nc = c + dc;
          if (!inBoard(nr, nc)) continue;
          var elr = r + (Math.abs(dr) === 3 ? sgn(dr) : 0);
          var elc = c + (Math.abs(dc) === 3 ? sgn(dc) : 0);
          if (b[elr * COLS + elc]) continue;
          q = b[nr * COLS + nc];
          if (!q || q.s !== side) out.push({ from: idx, to: nr * COLS + nc });
        }
      } else if (t === 'A' || t === 'K') {
        for (k = 0; k < 4; k++) {
          nr = r + DIRS4[k][0]; nc = c + DIRS4[k][1];
          if (!inPalace(nr, nc, side)) continue;
          q = b[nr * COLS + nc];
          if (!q || q.s !== side) out.push({ from: idx, to: nr * COLS + nc });
        }
        if (onPalaceDiag(r, c, side)) {
          for (k = 0; k < 4; k++) {
            nr = r + DIAG4[k][0]; nc = c + DIAG4[k][1];
            if (!inPalace(nr, nc, side) || !onPalaceDiag(nr, nc, side)) continue;
            q = b[nr * COLS + nc];
            if (!q || q.s !== side) out.push({ from: idx, to: nr * COLS + nc });
          }
        }
      } else if (t === 'P') {
        var fwd = side === 0 ? -1 : 1;
        var enemySide = 1 - side;
        var inEnemyPalace = inPalace(r, c, enemySide);
        var cand = [[fwd, 0], [0, -1], [0, 1]];
        if (inEnemyPalace) { cand.push([fwd, -1]); cand.push([fwd, 1]); }
        for (k = 0; k < cand.length; k++) {
          nr = r + cand[k][0]; nc = c + cand[k][1];
          if (!inBoard(nr, nc)) continue;
          if (Math.abs(cand[k][1]) === 1 && cand[k][0] !== 0 && !inPalace(nr, nc, enemySide)) continue;
          q = b[nr * COLS + nc];
          if (!q || q.s !== side) out.push({ from: idx, to: nr * COLS + nc });
        }
      }
    }
    return out;
  }

  function findKing(b, side) {
    for (var i = 0; i < TOTAL; i++) {
      var p = b[i];
      if (p && p.s === side && p.t === 'K') return i;
    }
    return -1;
  }

  function isAttacked(b, r, c, by) {
    var k, dr, dc, nr, nc, q, seen;

    // 차·포 (직선)
    for (k = 0; k < 4; k++) {
      dr = DIRS4[k][0]; dc = DIRS4[k][1]; nr = r + dr; nc = c + dc; seen = 0;
      while (inBoard(nr, nc)) {
        q = b[nr * COLS + nc];
        if (q) {
          if (seen === 0) {
            if (q.s === by && q.t === 'R') return true;
            if (q.t === 'C') break; // 포는 포를 넘지 못한다
            seen = 1;
          } else {
            if (q.s === by && q.t === 'C') return true;
            break;
          }
        }
        nr += dr; nc += dc;
      }
    }

    // 마
    for (k = 0; k < 8; k++) {
      dr = HORSE[k][0]; dc = HORSE[k][1];
      nr = r + dr; nc = c + dc;
      if (!inBoard(nr, nc)) continue;
      q = b[nr * COLS + nc];
      if (!q || q.s !== by || q.t !== 'H') continue;
      var hlr = r + dr - (Math.abs(dr) === 2 ? sgn(dr) : 0);
      var hlc = c + dc - (Math.abs(dc) === 2 ? sgn(dc) : 0);
      if (!b[hlr * COLS + hlc]) return true;
    }

    // 상
    for (k = 0; k < 8; k++) {
      dr = ELEPH[k][0]; dc = ELEPH[k][1];
      nr = r + dr; nc = c + dc;
      if (!inBoard(nr, nc)) continue;
      q = b[nr * COLS + nc];
      if (!q || q.s !== by || q.t !== 'E') continue;
      var elr = r + dr - (Math.abs(dr) === 3 ? sgn(dr) : 0);
      var elc = c + dc - (Math.abs(dc) === 3 ? sgn(dc) : 0);
      if (!b[elr * COLS + elc]) return true;
    }

    // 궁·사 (궁성 안 직선 + 대각선)
    if (inPalace(r, c, by)) {
      for (k = 0; k < 4; k++) {
        nr = r + DIRS4[k][0]; nc = c + DIRS4[k][1];
        if (!inPalace(nr, nc, by)) continue;
        q = b[nr * COLS + nc];
        if (q && q.s === by && (q.t === 'K' || q.t === 'A')) return true;
      }
      if (onPalaceDiag(r, c, by)) {
        for (k = 0; k < 4; k++) {
          nr = r + DIAG4[k][0]; nc = c + DIAG4[k][1];
          if (!inPalace(nr, nc, by) || !onPalaceDiag(nr, nc, by)) continue;
          q = b[nr * COLS + nc];
          if (q && q.s === by && (q.t === 'K' || q.t === 'A')) return true;
        }
      }
    }

    // 졸·병
    var fwd = by === 0 ? -1 : 1;
    var cands = [[-fwd, 0], [0, -1], [0, 1], [-fwd, -1], [-fwd, 1]];
    for (k = 0; k < cands.length; k++) {
      dr = cands[k][0]; dc = cands[k][1];
      nr = r + dr; nc = c + dc;
      if (!inBoard(nr, nc)) continue;
      q = b[nr * COLS + nc];
      if (!q || q.s !== by || q.t !== 'P') continue;
      if (dc !== 0 && dr !== 0) {
        // 대각선은 양쪽 모두 적 궁성 안일 때만
        if (!inPalace(nr, nc, 1 - by) || !inPalace(r, c, 1 - by)) continue;
      }
      return true;
    }
    return false;
  }

  function facingKings(b) {
    var k0 = findKing(b, 0), k1 = findKing(b, 1);
    if (k0 < 0 || k1 < 0) return false;
    if (k0 % COLS !== k1 % COLS) return false;
    var c = k0 % COLS;
    var r0 = (k0 / COLS) | 0, r1 = (k1 / COLS) | 0;
    var a = Math.min(r0, r1), z = Math.max(r0, r1);
    for (var r = a + 1; r < z; r++) if (b[r * COLS + c]) return false;
    return true;
  }

  function isKingAttacked(b, side) {
    var ki = findKing(b, side);
    if (ki < 0) return true;
    return isAttacked(b, (ki / COLS) | 0, ki % COLS, 1 - side);
  }

  function genMoves(b, side) {
    var pseudo = genPseudo(b, side, []);
    var out = [];
    for (var i = 0; i < pseudo.length; i++) {
      var m = pseudo[i];
      var moving = b[m.from], cap = b[m.to];
      b[m.to] = moving; b[m.from] = null;
      var ok = !isKingAttacked(b, side) && !facingKings(b);
      b[m.from] = moving; b[m.to] = cap;
      if (ok) out.push(m);
    }
    return out;
  }

  /* ── 평가 · AI 탐색 ─────────────────────────────── */
  function evaluate(b, side) {
    var sc = 0;
    for (var i = 0; i < TOTAL; i++) {
      var p = b[i];
      if (!p) continue;
      var r = (i / COLS) | 0, c = i % COLS;
      var v = VALUES[p.t];
      if (p.t === 'P') {
        v += p.s === 0 ? (6 - r) * 0.18 : (r - 3) * 0.18;
        v += (4 - Math.abs(c - 4)) * 0.05;
      } else if (p.t === 'R' || p.t === 'C' || p.t === 'H') {
        v += (4 - Math.abs(c - 4)) * 0.06;
        if (p.t === 'R' || p.t === 'C') v += (p.s === 0 ? (9 - r) : r) * 0.04;
      } else if (p.t === 'K') {
        if (r === (p.s === 0 ? 8 : 1) && c === 4) v += 0.15;
      }
      sc += p.s === side ? v : -v;
    }
    return sc;
  }

  function orderMoves(b, moves) {
    for (var i = 0; i < moves.length; i++) {
      var cap = b[moves[i].to];
      moves[i]._s = cap ? VALUES[cap.t] * 10 + 1 : 0;
    }
    moves.sort(function (x, y) { return y._s - x._s; });
    return moves;
  }

  function search(b, side, depth, alpha, beta, ply) {
    if (depth <= 0) return evaluate(b, side);
    var moves = genMoves(b, side);
    if (moves.length === 0) return -100000 + ply;
    orderMoves(b, moves);
    var best = -Infinity;
    for (var i = 0; i < moves.length; i++) {
      var m = moves[i], moving = b[m.from], cap = b[m.to];
      b[m.to] = moving; b[m.from] = null;
      var sc = -search(b, 1 - side, depth - 1, -beta, -alpha, ply + 1);
      b[m.from] = moving; b[m.to] = cap;
      if (sc > best) best = sc;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;
    }
    return best;
  }

  function chooseAIMove(b, side, diff) {
    var moves = genMoves(b, side);
    if (!moves.length) return null;

    if (diff === 'easy') {
      // 초급: 가벼운 휴리스틱 + 무작위성 (큰 수 읽기 없음)
      var bestM = moves[0], bestV = -Infinity;
      for (var i = 0; i < moves.length; i++) {
        var m = moves[i], cap = b[m.to];
        var v = (cap ? VALUES[cap.t] : 0) * 0.9 + Math.random() * 3.2;
        var mv = b[m.from];
        b[m.to] = mv; b[m.from] = null;
        v += evaluate(b, side) * 0.05;
        b[m.from] = mv; b[m.to] = cap;
        if (Math.random() < 0.12) v -= 2.5;
        if (v > bestV) { bestV = v; bestM = m; }
      }
      return bestM;
    }

    var depth = diff === 'hard' ? 3 : 2;
    orderMoves(b, moves);
    var best = -Infinity, bestMove = moves[0], alpha = -Infinity, beta = Infinity;
    for (var j = 0; j < moves.length; j++) {
      var mv2 = moves[j], piece = b[mv2.from], c2 = b[mv2.to];
      b[mv2.to] = piece; b[mv2.from] = null;
      var sc = -search(b, 1 - side, depth - 1, -beta, -alpha, 1);
      b[mv2.from] = piece; b[mv2.to] = c2;
      if (sc > best) { best = sc; bestMove = mv2; }
      if (best > alpha) alpha = best;
    }
    return bestMove;
  }

  /* ── 게임 등록 ─────────────────────────────────── */
  Arcade.register({
    id: 'janggi',
    title: '장기',
    emoji: '🀄',
    theme: 'janggi',
    tags: ['보드', '두뇌'],
    desc: '한국 장기 정통 규칙! 초(녹색)로 AI 한(빨강)과 대국하세요. 난이도 초급·중급·고급과 차림 선택, 외통수 승부!',
    bestKey: BEST_KEY,
    formatBest: function (v) {
      if (!v) return '-';
      return (v.w || 0) + '승 ' + (v.l || 0) + '패';
    },
    guide:
      '<h2>게임 방법</h2>' +
      '<ul>' +
        '<li>한국 장기 정통 규칙입니다. <strong>초(녹색)</strong>가 먼저 두며, 플레이어는 초, AI는 한(빨간색)을 둡니다.</li>' +
        '<li>기물을 누르면 이동 가능한 칸이 <strong>점</strong>으로 표시됩니다. 점을 누르면 이동! 상대 기물이 있는 칸은 <strong>고리</strong>로 표시돼요(잡기).</li>' +
        '<li><strong>차</strong>는 직선, <strong>포</strong>는 다른 기물 하나를 넘어야 이동·잡기(포는 포를 넘거나 잡지 못함), <strong>마</strong>는 날일자(발목 막힘), <strong>상</strong>은 용자리(첫 칸 막힘).</li>' +
        '<li><strong>사·궁</strong>은 궁성 안에서 직선·대각선 한 칸, <strong>졸·병</strong>은 앞과 옆 한 칸(적 궁성 안에서는 앞 대각선도 가능).</li>' +
        '<li>상대 궁을 공격하면 <strong>장군!</strong> — 상대는 반드시 피해야 합니다. 상대가 둘 수 있는 수가 없으면 <strong>외통수</strong> 승리!</li>' +
        '<li>점수: 차 13 · 포 7 · 마 5 · 상 3 · 사 3 · 졸(병) 2점, 후수인 한에게 <strong>1.5점 덤</strong>.</li>' +
        '<li>난이도 <strong>초급(가벼운 휴리스틱) · 중급(2수 앞) · 고급(3수 앞 알파-베타 탐색 + 위치 가중치)</strong>, 차림은 마상마상·상마상마·좌우대칭 중 고르세요.</li>' +
        '<li>되돌리기는 내 마지막 수와 AI의 응수를 함께 취소합니다.</li>' +
      '</ul>' +
      '<p>전적은 서버가 아닌 내 브라우저에만 저장됩니다.</p>',

    mount: function (root) {
      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🀄 장기</h1>' +
              '<p class="sub">초(녹색)가 먼저! 정통 한국 장기 규칙과 AI 3단계.</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">기물 점수 초 : 한</span><span class="val" id="jg-score">-</span></div>' +
              '<div class="pill"><span class="lbl">차례</span><span class="val" id="jg-turn">내 차례</span></div>' +
              '<div class="pill"><span class="lbl">전적</span><span class="val" id="jg-rec">-</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="jg-root">' +
            '<div class="jg-stage-wrap">' +
              '<canvas class="jg-canvas" id="jg-canvas" width="' + W + '" height="' + H + '" role="img" aria-label="장기 게임판"></canvas>' +
              '<div class="ac-banner" id="jg-banner" aria-live="polite"></div>' +
              '<div class="result-overlay" id="jg-overlay" role="dialog" aria-label="게임 결과">' +
                '<h3 id="jg-ovtitle"></h3>' +
                '<p id="jg-ovsub"></p>' +
                '<div class="new-record" id="jg-newrec" hidden></div>' +
                '<div class="ov-actions"><button class="btn primary" type="button" id="jg-retry">다시 도전</button></div>' +
              '</div>' +
            '</div>' +
            '<div class="jg-controls">' +
              '<div class="jg-group">' +
                '<span class="jg-lbl">AI 난이도</span>' +
                '<div class="jg-btns" id="jg-diff">' +
                  '<button class="btn jg-opt" type="button" data-diff="easy">초급</button>' +
                  '<button class="btn jg-opt is-active" type="button" data-diff="medium">중급</button>' +
                  '<button class="btn jg-opt" type="button" data-diff="hard">고급</button>' +
                '</div>' +
              '</div>' +
              '<div class="jg-group">' +
                '<span class="jg-lbl">차림</span>' +
                '<div class="jg-btns" id="jg-form">' +
                  '<button class="btn jg-opt is-active" type="button" data-form="basic">마상마상</button>' +
                  '<button class="btn jg-opt" type="button" data-form="sangma">상마상마</button>' +
                  '<button class="btn jg-opt" type="button" data-form="mirror">좌우대칭</button>' +
                '</div>' +
              '</div>' +
              '<div class="jg-actions">' +
                '<button class="btn" type="button" id="jg-undo">↩ 되돌리기</button>' +
                '<button class="btn" type="button" id="jg-new">🔄 새 판</button>' +
              '</div>' +
            '</div>' +
            '<p class="jg-hint">기물을 누르면 <b>이동 가능한 칸</b>이 표시됩니다 · 초(녹색)가 먼저 두고 한(빨강)은 AI가 둡니다 · <span class="kbd">Esc</span>로 선택 취소</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var canvas = $('jg-canvas');
      var ctx = canvas.getContext('2d');
      var scoreEl = $('jg-score');
      var turnEl = $('jg-turn');
      var recEl = $('jg-rec');
      var bannerEl = $('jg-banner');
      var overlay = $('jg-overlay');
      var ovTitle = $('jg-ovtitle');
      var ovSub = $('jg-ovsub');
      var newRecEl = $('jg-newrec');
      var retryBtn = $('jg-retry');
      var undoBtn = $('jg-undo');
      var newBtn = $('jg-new');
      var diffWrap = $('jg-diff');
      var formWrap = $('jg-form');

      var record = Arcade.storage.get(BEST_KEY, null);
      if (!record || typeof record !== 'object') record = { w: 0, l: 0 };

      var difficulty = 'medium';
      var formation = 'basic';
      var board = initialBoard(formation);
      var state = {
        turn: 0, selected: -1, legal: [], lastMove: null,
        over: false, thinking: false, history: []
      };
      var bannerTimer = 0;
      var destroyed = false;
      var ac = new AbortController();

      function cellX(c) { return X0 + c * CELL; }
      function cellY(r) { return Y0 + r * CELL; }
      function roundRect(c, x, y, w, h, r) {
        var q = Math.min(r, w / 2, h / 2);
        c.beginPath();
        c.moveTo(x + q, y);
        c.arcTo(x + w, y, x + w, y + h, q);
        c.arcTo(x + w, y + h, x, y + h, q);
        c.arcTo(x, y + h, x, y, q);
        c.arcTo(x, y, x + w, y, q);
        c.closePath();
      }

      function materialScore() {
        var sc = [0, 0];
        for (var i = 0; i < TOTAL; i++) if (board[i]) sc[board[i].s] += VALUES[board[i].t];
        return { cho: sc[0], han: sc[1] + 1.5 };
      }

      function updateHud() {
        var ms = materialScore();
        scoreEl.textContent = ms.cho.toFixed(1) + ' : ' + ms.han.toFixed(1);
        turnEl.textContent = state.over ? '종료' : state.thinking ? 'AI 생각 중…' : (state.turn === 0 ? '내 차례' : 'AI 차례');
        recEl.textContent = (record.w || record.l) ? ((record.w || 0) + '승 ' + (record.l || 0) + '패') : '-';
      }

      function showBanner(text, cls, ms) {
        bannerEl.textContent = text;
        bannerEl.className = 'ac-banner show' + (cls ? ' ' + cls : '');
        clearTimeout(bannerTimer);
        bannerTimer = setTimeout(function () { bannerEl.className = 'ac-banner'; }, ms || 1000);
      }

      function draw() {
        var c = ctx;
        c.clearRect(0, 0, W, H);
        var g = c.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#fbe7bd'); g.addColorStop(1, '#e9bd76');
        c.fillStyle = g; roundRect(c, 0, 0, W, H, 16); c.fill();

        // 나무결
        c.save();
        c.globalAlpha = 0.10;
        c.strokeStyle = '#8a5a22'; c.lineWidth = 2;
        for (var w = 0; w < 7; w++) {
          c.beginPath();
          c.moveTo(8, 40 + w * 86);
          c.bezierCurveTo(160, 26 + w * 86, 340, 58 + w * 86, W - 8, 38 + w * 86);
          c.stroke();
        }
        c.restore();

        // 격자
        c.strokeStyle = '#6b4318'; c.lineWidth = 1.7;
        for (var r = 0; r < ROWS; r++) {
          c.beginPath(); c.moveTo(cellX(0), cellY(r)); c.lineTo(cellX(8), cellY(r)); c.stroke();
        }
        for (var col = 0; col < COLS; col++) {
          c.beginPath(); c.moveTo(cellX(col), cellY(0)); c.lineTo(cellX(col), cellY(9)); c.stroke();
        }
        // 바깥 테두리
        c.lineWidth = 3.4;
        c.strokeRect(cellX(0), cellY(0), 8 * CELL, 9 * CELL);

        // 궁성 대각선
        c.lineWidth = 1.7;
        function pdiag(r1, c1, r2, c2) { c.beginPath(); c.moveTo(cellX(c1), cellY(r1)); c.lineTo(cellX(c2), cellY(r2)); c.stroke(); }
        pdiag(0, 3, 2, 5); pdiag(0, 5, 2, 3);
        pdiag(7, 3, 9, 5); pdiag(7, 5, 9, 3);

        // 초 · 한 표시
        c.font = '800 13px "Noto Sans KR", "Apple SD Gothic Neo", sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = 'rgba(207,47,74,.8)';
        c.fillText('한 진영', cellX(0) + 30, Y0 - 30);
        c.fillStyle = 'rgba(22,145,85,.85)';
        c.fillText('초 진영', cellX(0) + 30, Y0 + 9 * CELL + 30);

        // 마지막 수 표시
        if (state.lastMove) {
          [state.lastMove.from, state.lastMove.to].forEach(function (idx) {
            var rr = (idx / COLS) | 0, cc = idx % COLS;
            c.beginPath(); c.arc(cellX(cc), cellY(rr), 25, 0, Math.PI * 2);
            c.fillStyle = 'rgba(255,205,60,.42)'; c.fill();
            c.lineWidth = 2.5; c.strokeStyle = '#e08a00'; c.stroke();
          });
        }

        // 선택 기물 + 이동 가능 칸
        if (state.selected >= 0) {
          var sr = (state.selected / COLS) | 0, sc = state.selected % COLS;
          c.beginPath(); c.arc(cellX(sc), cellY(sr), 27, 0, Math.PI * 2);
          c.lineWidth = 3.5; c.strokeStyle = '#ff8c1a'; c.stroke();
          for (var i = 0; i < state.legal.length; i++) {
            var m = state.legal[i];
            var tr = (m.to / COLS) | 0, tc = m.to % COLS;
            var isCap = !!board[m.to];
            c.beginPath(); c.arc(cellX(tc), cellY(tr), isCap ? 25 : 9, 0, Math.PI * 2);
            if (isCap) {
              c.lineWidth = 4; c.strokeStyle = '#e8365d'; c.stroke();
              c.fillStyle = 'rgba(232,54,93,.18)'; c.fill();
            } else {
              c.fillStyle = 'rgba(22,145,85,.55)'; c.fill();
              c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.8)'; c.stroke();
            }
          }
        }

        // 기물
        var checkIdx = -1;
        var sideToCheck = state.over ? -1 : state.turn;
        if (sideToCheck >= 0 && isKingAttacked(board, sideToCheck)) checkIdx = findKing(board, sideToCheck);

        for (var idx = 0; idx < TOTAL; idx++) {
          var p = board[idx];
          if (!p) continue;
          var pr = (idx / COLS) | 0, pc = idx % COLS;
          var x = cellX(pc), y = cellY(pr), rad = 22;
          var isCho = p.s === 0;
          c.beginPath(); c.ellipse(x + 2, y + 4, rad, rad * 0.9, 0, 0, Math.PI * 2);
          c.fillStyle = 'rgba(70,35,0,.28)'; c.fill();
          c.beginPath(); c.arc(x, y, rad, 0, Math.PI * 2);
          c.fillStyle = isCho ? '#effbf3' : '#fff1f2'; c.fill();
          c.lineWidth = 3; c.strokeStyle = isCho ? '#169155' : '#cf2f4a'; c.stroke();
          c.beginPath(); c.arc(x, y, rad - 4.2, 0, Math.PI * 2);
          c.lineWidth = 1; c.strokeStyle = isCho ? 'rgba(22,145,85,.45)' : 'rgba(207,47,74,.45)'; c.stroke();
          c.fillStyle = isCho ? '#0b6a38' : '#b11f3a';
          c.font = '900 ' + (p.t === 'K' ? 23 : 24) + 'px "Noto Sans KR", "Apple SD Gothic Neo", sans-serif';
          c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText(GLYPH[p.s][p.t], x, y + 1.5);
          if (idx === checkIdx) {
            c.beginPath(); c.arc(x, y, rad + 5, 0, Math.PI * 2);
            c.lineWidth = 3.5; c.strokeStyle = '#ff2d55'; c.stroke();
          }
        }
      }

      function endGame(win) {
        state.over = true;
        state.thinking = false;
        if (win) record.w = (record.w || 0) + 1; else record.l = (record.l || 0) + 1;
        Arcade.storage.set(BEST_KEY, record);
        state.selected = -1; state.legal = [];
        updateHud();
        draw();
        var diffName = difficulty === 'easy' ? '초급' : difficulty === 'hard' ? '고급' : '중급';
        ovTitle.textContent = win ? '🎉 승리! (외통수)' : '😢 패배 — 외통수';
        var ms = materialScore();
        ovSub.textContent = '기물 점수 초 ' + ms.cho.toFixed(1) + ' : 한 ' + ms.han.toFixed(1) + ' · AI ' + diffName;
        newRecEl.hidden = false;
        newRecEl.textContent = '🏆 전적 ' + (record.w || 0) + '승 ' + (record.l || 0) + '패';
        overlay.classList.add('show');
      }

      function afterMove(bySide) {
        state.selected = -1; state.legal = [];
        if (state.history.length) {
          var h = state.history[state.history.length - 1];
          state.lastMove = { from: h.from, to: h.to };
        }
        var other = 1 - bySide;
        var moves = genMoves(board, other);
        updateHud();
        draw();
        if (moves.length === 0) { endGame(bySide === 0); return; }
        if (isKingAttacked(board, other)) showBanner('장군!', 'boss', 950);
        if (other === 1) {
          state.turn = 1; state.thinking = true;
          updateHud();
          setTimeout(function () {
            if (destroyed || state.over) return;
            var mv = chooseAIMove(board, 1, difficulty);
            if (!mv) { state.thinking = false; endGame(true); return; }
            state.history.push({ from: mv.from, to: mv.to, cap: board[mv.to] });
            board[mv.to] = board[mv.from]; board[mv.from] = null;
            state.thinking = false;
            state.turn = 0;
            afterMove(1);
          }, 130);
        } else {
          state.turn = 0;
          updateHud();
        }
      }

      function doHumanMove(m) {
        state.history.push({ from: m.from, to: m.to, cap: board[m.to] });
        board[m.to] = board[m.from]; board[m.from] = null;
        afterMove(0);
      }

      function eventToCell(e) {
        var rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return -1;
        var x = (e.clientX - rect.left) * (W / rect.width);
        var y = (e.clientY - rect.top) * (H / rect.height);
        var col = Math.round((x - X0) / CELL), row = Math.round((y - Y0) / CELL);
        if (col < 0 || col > 8 || row < 0 || row > 9) return -1;
        var dx = x - cellX(col), dy = y - cellY(row);
        if (dx * dx + dy * dy > Math.pow(CELL * 0.66, 2)) return -1;
        return row * COLS + col;
      }

      function onPoint(e) {
        if (state.over || state.thinking || state.turn !== 0) return;
        var idx = eventToCell(e);
        if (idx < 0) return;
        e.preventDefault();
        if (state.selected >= 0) {
          for (var i = 0; i < state.legal.length; i++) {
            if (state.legal[i].to === idx) { doHumanMove(state.legal[i]); return; }
          }
        }
        var p = board[idx];
        if (p && p.s === 0) {
          state.selected = idx;
          state.legal = genMoves(board, 0).filter(function (m) { return m.from === idx; });
          draw();
        } else if (state.selected >= 0) {
          state.selected = -1; state.legal = []; draw();
        }
      }

      function undo() {
        if (state.thinking || state.over || !state.history.length) return;
        var n = state.history.length >= 2 ? 2 : 1;
        for (var i = 0; i < n; i++) {
          var h = state.history.pop();
          board[h.from] = board[h.to]; board[h.to] = h.cap;
        }
        state.turn = 0; state.selected = -1; state.legal = [];
        state.lastMove = state.history.length ? state.history[state.history.length - 1] : null;
        updateHud(); draw();
      }

      function newGame() {
        board = initialBoard(formation);
        state.turn = 0; state.selected = -1; state.legal = []; state.lastMove = null;
        state.over = false; state.thinking = false; state.history = [];
        overlay.classList.remove('show');
        updateHud(); draw();
      }

      function setActive(wrap, attr, val) {
        Array.prototype.forEach.call(wrap.querySelectorAll('.jg-opt'), function (b) {
          var on = b.getAttribute(attr) === val;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
      }

      canvas.addEventListener('pointerdown', onPoint, { signal: ac.signal });
      canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); }, { signal: ac.signal });

      diffWrap.addEventListener('click', function (e) {
        var b = e.target.closest('.jg-opt');
        if (!b) return;
        difficulty = b.getAttribute('data-diff');
        setActive(diffWrap, 'data-diff', difficulty);
        if (b.blur) b.blur();
      }, { signal: ac.signal });

      formWrap.addEventListener('click', function (e) {
        var b = e.target.closest('.jg-opt');
        if (!b) return;
        formation = b.getAttribute('data-form');
        setActive(formWrap, 'data-form', formation);
        newGame();
        if (b.blur) b.blur();
      }, { signal: ac.signal });

      undoBtn.addEventListener('click', function () { undo(); undoBtn.blur(); }, { signal: ac.signal });
      newBtn.addEventListener('click', function () { newGame(); newBtn.blur(); }, { signal: ac.signal });
      retryBtn.addEventListener('click', function () { newGame(); retryBtn.blur(); }, { signal: ac.signal });

      window.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && state.selected >= 0) { state.selected = -1; state.legal = []; draw(); }
      }, { signal: ac.signal });

      newGame();

      return {
        destroy: function () {
          destroyed = true;
          clearTimeout(bannerTimer);
          try { ac.abort(); } catch (e) {}
        }
      };
    }
  });
})();
