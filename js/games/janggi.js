/* 동구 아케이드 — 게임 17: 장기 (한국 장기 정통 규칙 · AI 난이도 3단계) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };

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

  /* 상(象) 경로: 직선 1칸 → 대각선 1칸 → 대각선 1칸.
     직선 1칸(멱)과 중간 대각선 1칸(멱) 두 곳이 모두 비어 있어야 이동·공격할 수 있다. */
  function elephPathClear(b, r, c, dr, dc) {
    var sr = r + (Math.abs(dr) === 3 ? sgn(dr) : 0);
    var sc = c + (Math.abs(dc) === 3 ? sgn(dc) : 0);
    if (b[sr * COLS + sc]) return false;
    var mr = sr + sgn(dr), mc = sc + sgn(dc);
    if (b[mr * COLS + mc]) return false;
    return true;
  }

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
          if (!elephPathClear(b, r, c, dr, dc)) continue;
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
      // 공격자(상) 쪽에서 대상 칸으로 향하는 경로의 두 멱 칸을 모두 검사
      if (elephPathClear(b, nr, nc, -dr, -dc)) return true;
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
      var ok = !isKingAttacked(b, side);
      b[m.from] = moving; b[m.to] = cap;
      if (ok) out.push(m);
    }
    return out;
  }

  /* 빅장: 양쪽 왕이 같은 세로줄에서 마주 본 상태를 풀 수 있는 합법 수가 있는지 */
  function hasFacingResolve(b, side) {
    var pseudo = genPseudo(b, side, []);
    for (var i = 0; i < pseudo.length; i++) {
      var m = pseudo[i];
      var moving = b[m.from], cap = b[m.to];
      b[m.to] = moving; b[m.from] = null;
      var ok = !isKingAttacked(b, side) && !facingKings(b);
      b[m.from] = moving; b[m.to] = cap;
      if (ok) return true;
    }
    return false;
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
    desc: '한국 장기 정통 규칙! 초(녹색)로 AI 한(빨강)과 대국하세요. 난이도 초급·중급·고급과 차림 선택, 외통수 승부와 빅장 무승부!',
    bestKey: BEST_KEY,
    formatBest: function (v) {
      if (!v) return '-';
      return (v.w || 0) + '승 ' + (v.l || 0) + '패';
    },
    controls: '기물 클릭 → 이동할 점 클릭 · ↩ 되돌리기 · 난이도·차림 선택은 상단',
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
                '<p class="ov-reason" id="jg-ovreason"></p>' +
                '<p id="jg-ovsub"></p>' +
                '<div class="new-record" id="jg-newrec" hidden></div>' +
                '<div class="ov-actions">' +
                  '<button class="btn primary" type="button" id="jg-retry">다시 도전</button>' +
                  '<button class="btn ov-peek" type="button" id="jg-peek">👁 판 다시 보기</button>' +
                '</div>' +
              '</div>' +
              '<button class="btn ov-peek-back" type="button" id="jg-peekback" hidden>↩ 결과 보기</button>' +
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
            '<p class="jg-hint">기물을 누르면 <b>이동 가능한 칸</b>이 표시됩니다 · 초(녹색)가 먼저 두고 한(빨강)은 AI가 둡니다 · 왕이 마주 보면 <b>빅장</b>(상대가 풀지 않으면 무승부) · 빨간 점선 칸은 두면 왕이 잡히는 <b>자살수</b>라 둘 수 없습니다 · <span class="kbd">Esc</span>로 선택 취소</p>' +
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
      var ovReason = $('jg-ovreason');
      var peekBtn = $('jg-peek');
      var peekBackBtn = $('jg-peekback');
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
        turn: 0, selected: -1, legal: [], suicide: [], suicideFlash: -1, lastMove: null,
        over: false, thinking: false, animating: false, history: [],
        facePending: false, faceCaller: null
      };
      /* 2026-12-19: 기물 이동 모션 — 출발 칸에서 도착 칸으로 부드럽게 미끄러지는 애니메이션(0.26초) + 잡기 강조/진동 */
      var anim = null, animRaf = 0;
      var ANIM_DUR = 0.26;
      var mateInfo = null, resultTimer = 0;
      var bannerTimer = 0, suicideFlashTimer = 0;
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

      function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
      function easeInOutCubic(k) { return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; }

      /* ── 기물 이동 애니메이션 (플레이어 · AI 공통) ──
         board 반영과 afterMove(턴 넘김·AI 응수)는 애니메이션이 끝난 뒤 실행하고,
         그동안은 state.animating=true로 클릭·되돌리기를 막는다. */
      function commitMove(from, to, bySide) {
        if (anim || state.over) return false;
        var piece = board[from];
        if (!piece) return false;
        var cap = board[to] || null;
        state.selected = -1; state.legal = []; state.suicide = []; state.suicideFlash = -1;
        state.history.push({ from: from, to: to, cap: cap });
        anim = { from: from, to: to, piece: piece, cap: cap, t: 0, dur: ANIM_DUR, side: bySide, last: 0, hitSnd: false };
        if (!cap) SND.play('place');   // 나무 말 탁! (잡기는 도착 임팩트에서 울림)
        state.animating = true;
        animRaf = window.requestAnimationFrame(animStep);
        return true;
      }

      function cancelAnim() {
        if (animRaf) { cancelAnimationFrame(animRaf); animRaf = 0; }
        anim = null;
        state.animating = false;
      }

      function animStep(ts) {
        animRaf = 0;
        if (destroyed || !anim) return;
        if (!anim.last) anim.last = ts;
        var dt = Math.min(0.05, Math.max(0, (ts - anim.last) / 1000));
        anim.last = ts;
        anim.t += dt;
        if (anim.cap && !anim.hitSnd && anim.t >= anim.dur * 0.8) { anim.hitSnd = true; SND.play('capture'); }
        if (anim.t >= anim.dur) {
          var a = anim;
          anim = null;
          state.animating = false;
          board[a.to] = a.piece;
          board[a.from] = null;
          afterMove(a.side);
          return;
        }
        draw();
        animRaf = window.requestAnimationFrame(animStep);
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

        // 외통수 하이라이트 — 왕과 결정타 기물을 또렷하게 표시
        if (mateInfo) {
          var kIdx = mateInfo.kingIdx, aIdx = mateInfo.attackers[0];
          var kr = (kIdx / COLS) | 0, kc = kIdx % COLS;
          var kx = cellX(kc), ky = cellY(kr);
          c.save();
          c.fillStyle = 'rgba(232,54,93,.22)';
          c.beginPath(); c.arc(kx, ky, 34, 0, Math.PI * 2); c.fill();
          c.strokeStyle = '#ff2d55'; c.lineWidth = 4;
          c.beginPath(); c.arc(kx, ky, 31, 0, Math.PI * 2); c.stroke();
          c.strokeStyle = '#ffe27a'; c.lineWidth = 2.4;
          c.beginPath(); c.arc(kx, ky, 37, 0, Math.PI * 2); c.stroke();
          for (var mi = 0; mi < mateInfo.attackers.length; mi++) {
            var ai2 = mateInfo.attackers[mi];
            var ar = (ai2 / COLS) | 0, ac2 = ai2 % COLS;
            var ax = cellX(ac2), ay = cellY(ar);
            c.strokeStyle = 'rgba(255,140,26,.95)'; c.lineWidth = 3;
            c.beginPath(); c.arc(ax, ay, 28, 0, Math.PI * 2); c.stroke();
            c.setLineDash([6, 5]);
            c.strokeStyle = 'rgba(255,60,90,.85)'; c.lineWidth = 2.5;
            c.beginPath(); c.moveTo(ax, ay); c.lineTo(kx, ky); c.stroke();
            c.setLineDash([]);
          }
          // 라벨
          var lab = '외통수!';
          c.font = '900 13px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
          var lw = c.measureText(lab).width + 22;
          var lx = Math.min(Math.max(kx, lw / 2 + 6), W - lw / 2 - 6);
          var ly = Math.min(Math.max(ky - 46, 18), H - 18);
          roundRect(c, lx - lw / 2, ly - 12, lw, 24, 12);
          c.fillStyle = 'rgba(180,20,40,.94)'; c.fill();
          c.strokeStyle = '#ffe27a'; c.lineWidth = 2; c.stroke();
          c.fillStyle = '#fff3b0'; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText(lab, lx, ly + 1);
          c.restore();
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
          // 자살수 칸: 규칙상 갈 수 있지만 두면 내 왕이 공격받는 자리 → 은은한 빨간 표시
          for (var si = 0; si < state.suicide.length; si++) {
            var sr2 = (state.suicide[si].to / COLS) | 0, sc2 = state.suicide[si].to % COLS;
            var sx = cellX(sc2), sy = cellY(sr2);
            c.save();
            c.beginPath(); c.arc(sx, sy, 24, 0, Math.PI * 2);
            c.fillStyle = 'rgba(232,54,93,.10)'; c.fill();
            c.setLineDash([5, 4]);
            c.lineWidth = 2.4; c.strokeStyle = 'rgba(232,54,93,.62)'; c.stroke();
            c.setLineDash([]);
            if (!board[state.suicide[si].to]) {
              c.beginPath();
              c.moveTo(sx - 7, sy - 7); c.lineTo(sx + 7, sy + 7);
              c.moveTo(sx + 7, sy - 7); c.lineTo(sx - 7, sy + 7);
              c.lineWidth = 3; c.lineCap = 'round'; c.strokeStyle = 'rgba(214,31,71,.78)'; c.stroke();
            }
            c.restore();
          }
          // 자살수 칸을 눌렀을 때 잠깐 빨간 테두리로 강조
          if (state.suicideFlash >= 0) {
            var fr2 = (state.suicideFlash / COLS) | 0, fc2 = state.suicideFlash % COLS;
            c.save();
            c.beginPath(); c.arc(cellX(fc2), cellY(fr2), 27, 0, Math.PI * 2);
            c.lineWidth = 5; c.strokeStyle = '#ff2d55'; c.stroke();
            c.restore();
          }
        }

        // 기물
        var checkIdx = -1;
        var sideToCheck = state.over ? -1 : state.turn;
        if (sideToCheck >= 0 && isKingAttacked(board, sideToCheck)) checkIdx = findKing(board, sideToCheck);

        function drawPieceAt(x, y, p, alpha, scale, isCheck) {
          var rad = 22 * (scale || 1);
          var isCho = p.s === 0;
          c.save();
          if (alpha != null) c.globalAlpha = alpha;
          c.beginPath(); c.ellipse(x + 2, y + 4, rad, rad * 0.9, 0, 0, Math.PI * 2);
          c.fillStyle = 'rgba(70,35,0,.28)'; c.fill();
          c.beginPath(); c.arc(x, y, rad, 0, Math.PI * 2);
          c.fillStyle = isCho ? '#effbf3' : '#fff1f2'; c.fill();
          c.lineWidth = 3 * (scale || 1); c.strokeStyle = isCho ? '#169155' : '#cf2f4a'; c.stroke();
          c.beginPath(); c.arc(x, y, rad - 4.2 * (scale || 1), 0, Math.PI * 2);
          c.lineWidth = 1; c.strokeStyle = isCho ? 'rgba(22,145,85,.45)' : 'rgba(207,47,74,.45)'; c.stroke();
          c.fillStyle = isCho ? '#0b6a38' : '#b11f3a';
          c.font = '900 ' + (p.t === 'K' ? 23 : 24) * (scale || 1) + 'px "Noto Sans KR", "Apple SD Gothic Neo", sans-serif';
          c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText(GLYPH[p.s][p.t], x, y + 1.5 * (scale || 1));
          if (isCheck) {
            c.beginPath(); c.arc(x, y, rad + 5, 0, Math.PI * 2);
            c.lineWidth = 3.5; c.strokeStyle = '#ff2d55'; c.stroke();
          }
          c.restore();
        }

        var ak = anim ? clamp01(anim.t / anim.dur) : 0;
        var ae = easeInOutCubic(ak);
        var imp = anim && ak > 0.8 ? (ak - 0.8) / 0.2 : 0;   // 도착 직전 임팩트 구간(0~1)

        for (var idx = 0; idx < TOTAL; idx++) {
          var p = board[idx];
          if (!p) continue;
          var pr = (idx / COLS) | 0, pc = idx % COLS;
          var x = cellX(pc), y = cellY(pr);
          if (anim && idx === anim.from) continue;              // 움직이는 기물은 아래에서 따로 그린다
          if (anim && idx === anim.to && anim.cap) {
            // 잡히는 기물: 살짝 진동하며 줄어들고 사라진다
            if (imp > 0) {
              var sh = Math.sin(imp * 34) * 4.2 * (1 - imp * 0.5);
              drawPieceAt(x + sh, y - imp * 3, p, Math.max(0, 1 - imp * 1.05), 1 - imp * 0.22, false);
              c.save();
              c.beginPath(); c.arc(x, y, 24 + imp * 16, 0, Math.PI * 2);
              c.lineWidth = 4 * (1 - imp) + 0.6; c.strokeStyle = 'rgba(232,54,93,' + (0.85 * (1 - imp)).toFixed(3) + ')'; c.stroke();
              c.beginPath(); c.arc(x, y, 8 + imp * 26, 0, Math.PI * 2);
              c.fillStyle = 'rgba(255,214,90,' + (0.5 * (1 - imp)).toFixed(3) + ')'; c.fill();
              c.restore();
            } else {
              drawPieceAt(x, y, p, 1, 1, false);
            }
            continue;
          }
          drawPieceAt(x, y, p, null, 1, idx === checkIdx);
        }

        // 움직이는 기물(플레이어·AI 모두): 미끄러지는 궤적과 함께 이동
        if (anim) {
          var a = anim;
          var fr = (a.from / COLS) | 0, fc = a.from % COLS, tr = (a.to / COLS) | 0, tc = a.to % COLS;
          var fx = cellX(fc), fy = cellY(fr), tx = cellX(tc), ty = cellY(tr);
          var isJump = a.piece.t === 'H' || a.piece.t === 'E';
          function posAt(k) {
            var e = easeInOutCubic(clamp01(k));
            var hop = Math.sin(clamp01(k) * Math.PI) * (isJump ? 24 : 4.5);
            return { x: fx + (tx - fx) * e, y: fy + (ty - fy) * e - hop };
          }
          // 잔상 궤적
          for (var gi = 3; gi >= 1; gi--) {
            var gk = ak - gi * 0.07;
            if (gk > 0) {
              var gp = posAt(gk);
              c.save();
              c.globalAlpha = 0.16 * (1 - gi * 0.24);
              c.beginPath(); c.arc(gp.x, gp.y, 19 - gi * 2, 0, Math.PI * 2);
              c.fillStyle = a.piece.s === 0 ? '#169155' : '#cf2f4a'; c.fill();
              c.restore();
            }
          }
          // 출발 칸의 이동 표시(옅은 점선 원)
          var mp = posAt(ak);
          c.save();
          c.beginPath(); c.arc(fx, fy, 12, 0, Math.PI * 2);
          c.fillStyle = 'rgba(255,255,255,.35)'; c.fill();
          c.beginPath(); c.arc(mp.x, mp.y + (isJump ? 0 : 3), 21, 0, Math.PI * 2);
          c.fillStyle = 'rgba(70,35,0,.16)'; c.fill();
          var bob = imp > 0 ? Math.sin(imp * Math.PI) * 4 : 0;
          drawPieceAt(mp.x, mp.y - bob, a.piece, 1, 1 + (imp > 0 ? Math.sin(imp * Math.PI) * 0.08 : 0), false);
          // 도착 임팩트 링
          if (imp > 0) {
            c.beginPath(); c.arc(tx, ty, 24 + imp * 18, 0, Math.PI * 2);
            c.lineWidth = 3.2 * (1 - imp) + 0.5;
            c.strokeStyle = (a.cap ? 'rgba(232,54,93,' : 'rgba(255,170,26,') + (0.9 * (1 - imp)).toFixed(3) + ')';
            c.stroke();
          }
          c.restore();
        }
      }

      var PIECE_NAME = { R: '차', C: '포', H: '마', E: '상', A: '사', K: '왕', P: '졸/병' };
      function sideName(s) { return s === 0 ? '초(초록)' : '한(빨강)'; }
      function idxName(idx) {
        var r = (idx / COLS) | 0, c = idx % COLS;
        return (r + 1) + '행 ' + (c + 1) + '열';
      }

      /* 외통수 정보 계산: 진 쪽 왕 위치와, 왕을 직접 노리는 상대 기물들 */
      function buildMateInfo(win) {
        var loser = win ? 1 : 0;
        var winner = 1 - loser;
        var kIdx = findKing(board, loser);
        if (kIdx == null || kIdx < 0) return { kingIdx: -1, attackers: [], checked: false, loser: loser };
        var pseudo = genPseudo(board, winner, []);
        var attackers = [];
        for (var i = 0; i < pseudo.length; i++) {
          if (pseudo[i].to === kIdx && attackers.indexOf(pseudo[i].from) === -1) attackers.push(pseudo[i].from);
        }
        return { kingIdx: kIdx, attackers: attackers, checked: attackers.length > 0, loser: loser, winner: winner };
      }

      function mateReasonText(info, win) {
        var loserName = sideName(info.loser);
        var who = win ? '상대 한(빨강)' : '내 초(초록)';
        if (info.checked) {
          var atk = board[info.attackers[0]];
          var atkName = atk ? (PIECE_NAME[atk.t] + '(' + GLYPH[atk.s][atk.t] + ')') : '상대 기물';
          var extra = info.attackers.length > 1 ? ' 외 ' + (info.attackers.length - 1) + '개 기물' : '';
          return '패배 이유(외통수): ' + who + '의 ' + atkName + extra + '에게 장군당한 ' + loserName + ' 왕(' + idxName(info.kingIdx) +
            ')이 피하거나 막을 수 있는 합법 수가 없습니다.' + (win ? ' 승리!' : '');
        }
        return '패배 이유(스테일메이트): ' + loserName + ' 왕(' + idxName(info.kingIdx) + ')이 장군은 아니지만 움직일 수 있는 합법 수가 없어 외통수로 판정됐습니다.';
      }

      function endGame(win) {
        cancelAnim();
        SND.play(win ? 'win' : 'lose');
        state.over = true;
        state.thinking = false;
        state.facePending = false; state.faceCaller = null;
        if (win) record.w = (record.w || 0) + 1; else record.l = (record.l || 0) + 1;
        Arcade.storage.set(BEST_KEY, record);
        state.selected = -1; state.legal = []; state.suicide = []; state.suicideFlash = -1;
        mateInfo = buildMateInfo(win);
        updateHud();
        draw();
        var diffName = difficulty === 'easy' ? '초급' : difficulty === 'hard' ? '고급' : '중급';
        ovTitle.textContent = win ? '🎉 승리! (외통수)' : '😢 패배 — 외통수';
        var reason = mateReasonText(mateInfo, win);
        // 승리 문구는 '패배 이유'가 아니라 '승리 이유'로 바꿔 보여준다
        if (win) reason = reason.replace('패배 이유', '승리 이유').replace('승리!', '').replace(/\s+$/, '');
        ovReason.textContent = reason;
        var ms = materialScore();
        ovSub.textContent = '기물 점수 초 ' + ms.cho.toFixed(1) + ' : 한 ' + ms.han.toFixed(1) + ' · AI ' + diffName;
        newRecEl.hidden = false;
        newRecEl.textContent = '🏆 전적 ' + (record.w || 0) + '승 ' + (record.l || 0) + '패';
        showBanner(win ? '외통수 승리!' : '외통수 패배 — 왕이 갇혔습니다', win ? 'clear' : 'boss', 1450);
        // 결정타(왕 + 공격 기물)를 1.4초 먼저 보여준 뒤 결과 창을 띄운다
        overlay.classList.remove('show');
        peekBackBtn.hidden = true;
        clearTimeout(resultTimer);
        resultTimer = setTimeout(function () {
          if (destroyed) return;
          overlay.classList.add('show');
        }, 1400);
      }

      /* 빅장 무승부: 승패 전적(record)은 바꾸지 않고 결과 창을 띄운다 */
      function endGameDraw(caller, violator, noResolve) {
        cancelAnim();
        SND.play('check');
        state.over = true;
        state.thinking = false;
        state.facePending = false; state.faceCaller = null;
        state.selected = -1; state.legal = []; state.suicide = []; state.suicideFlash = -1;
        mateInfo = null;
        updateHud();
        draw();
        var diffName = difficulty === 'easy' ? '초급' : difficulty === 'hard' ? '고급' : '중급';
        ovTitle.textContent = '🤝 무승부 — 빅장';
        ovReason.textContent = noResolve
          ? '빅장 무승부: ' + sideName(caller) + '의 빅장을 ' + sideName(violator) + '이(가) 풀 수 있는 합법 수가 없어 무승부로 판정됐습니다.'
          : '빅장 무승부: ' + sideName(caller) + '의 빅장에 ' + sideName(violator) + '이(가) 빅장을 풀지 않거나 맞빅장을 불러 무승부로 판정됐습니다.';
        var ms = materialScore();
        ovSub.textContent = '기물 점수 초 ' + ms.cho.toFixed(1) + ' : 한 ' + ms.han.toFixed(1) + ' · AI ' + diffName;
        newRecEl.hidden = true;
        showBanner('빅장 무승부', 'clear', 1450);
        overlay.classList.remove('show');
        peekBackBtn.hidden = true;
        clearTimeout(resultTimer);
        resultTimer = setTimeout(function () {
          if (destroyed) return;
          overlay.classList.add('show');
        }, 1400);
      }

      function afterMove(bySide) {
        state.selected = -1; state.legal = []; state.suicide = []; state.suicideFlash = -1;
        if (state.history.length) {
          var h = state.history[state.history.length - 1];
          state.lastMove = { from: h.from, to: h.to };
        }
        var other = 1 - bySide;
        var moves = genMoves(board, other);
        var face = facingKings(board);
        var wasPending = state.facePending;
        var caller = state.faceCaller;
        state.facePending = false;
        updateHud();
        draw();
        /* 빅장 무승부: 상대가 부른 빅장을 피하지 않았거나 맞빅장을 부른 경우 */
        if (wasPending && face) { endGameDraw(caller == null ? other : caller, bySide, false); return; }
        if (face && !hasFacingResolve(board, other)) {
          if (moves.length === 0 && isKingAttacked(board, other)) { endGame(bySide === 0); return; }
          endGameDraw(bySide, other, true); return;
        }
        if (moves.length === 0) { endGame(bySide === 0); return; }
        if (face) {
          state.facePending = true; state.faceCaller = bySide;
          showBanner('빅장!', 'boss', 1100); SND.play('check');
        } else if (isKingAttacked(board, other)) {
          showBanner('장군!', 'boss', 950); SND.play('check');
        }
        if (other === 1) {
          state.turn = 1; state.thinking = true;
          updateHud();
          setTimeout(function () {
            if (destroyed || state.over || state.animating) return;
            var mv = chooseAIMove(board, 1, difficulty);
            if (!mv) { state.thinking = false; endGame(true); return; }
            state.thinking = false;
            updateHud();
            if (!commitMove(mv.from, mv.to, 1)) { state.turn = 0; }
          }, 130);
        } else {
          state.turn = 0;
          updateHud();
        }
      }

      function doHumanMove(m) {
        commitMove(m.from, m.to, 0);
      }

      /* 기물 선택: 합법수(state.legal)와, 규칙상으론 갈 수 있지만 두면 내 왕이 잡히는 자살수(state.suicide)를 함께 계산 */
      function selectPiece(idx) {
        var pseudo = genPseudo(board, 0, []).filter(function (m) { return m.from === idx; });
        var legalAll = genMoves(board, 0).filter(function (m) { return m.from === idx; });
        var legalTo = {};
        for (var i = 0; i < legalAll.length; i++) legalTo[legalAll[i].to] = true;
        var suicide = [];
        for (var j = 0; j < pseudo.length; j++) {
          if (!legalTo[pseudo[j].to]) suicide.push(pseudo[j]);
        }
        state.selected = idx;
        state.legal = legalAll;
        state.suicide = suicide;
        state.suicideFlash = -1;
      }

      /* 자살수 클릭 안내: 기물은 움직이지 않고 화면에 자살수임을 명확히 알린다 */
      function showSuicideNotice(idx) {
        SND.play('check');
        showBanner('⚠️ 자살수! 왕이 잡히는 자리', 'boss', 2000);
        state.suicideFlash = idx;
        clearTimeout(suicideFlashTimer);
        suicideFlashTimer = setTimeout(function () {
          state.suicideFlash = -1;
          if (!destroyed) draw();
        }, 420);
        draw();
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
        if (state.over || state.thinking || state.animating || state.turn !== 0) return;
        var idx = eventToCell(e);
        if (idx < 0) return;
        e.preventDefault();
        if (state.selected >= 0) {
          for (var i = 0; i < state.legal.length; i++) {
            if (state.legal[i].to === idx) { doHumanMove(state.legal[i]); return; }
          }
          // 자살수 칸: 움직이지 않고 안내만 띄운다 (선택은 유지 → 바로 다른 안전한 칸 선택 가능)
          for (var si = 0; si < state.suicide.length; si++) {
            if (state.suicide[si].to === idx) { showSuicideNotice(idx); return; }
          }
        }
        var p = board[idx];
        if (p && p.s === 0) {
          SND.play('select');
          selectPiece(idx);
          draw();
        } else if (state.selected >= 0) {
          state.selected = -1; state.legal = []; state.suicide = []; state.suicideFlash = -1; draw();
        }
      }

      function undo() {
        if (state.thinking || state.over || state.animating || !state.history.length) return;
        var n = state.history.length >= 2 ? 2 : 1;
        for (var i = 0; i < n; i++) {
          var h = state.history.pop();
          board[h.from] = board[h.to]; board[h.to] = h.cap;
        }
        state.turn = 0; state.selected = -1; state.legal = []; state.suicide = []; state.suicideFlash = -1;
        state.lastMove = state.history.length ? state.history[state.history.length - 1] : null;
        state.facePending = facingKings(board);
        state.faceCaller = state.facePending ? 1 : null;
        updateHud(); draw();
      }

      function newGame() {
        cancelAnim();
        mateInfo = null;
        clearTimeout(resultTimer);
        peekBackBtn.hidden = true;
        board = initialBoard(formation);
        state.turn = 0; state.selected = -1; state.legal = []; state.suicide = []; state.suicideFlash = -1; state.lastMove = null;
        state.over = false; state.thinking = false; state.animating = false; state.history = [];
        state.facePending = false; state.faceCaller = null;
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

      window.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && state.selected >= 0) { state.selected = -1; state.legal = []; state.suicide = []; state.suicideFlash = -1; draw(); }
      }, { signal: ac.signal });
      if (Arcade.setEscGuard) Arcade.setEscGuard(function () { return state && state.selected >= 0; });

      newGame();

      return {
        destroy: function () {
          destroyed = true;
          if (Arcade.setEscGuard) Arcade.setEscGuard(null);
          if (animRaf) { cancelAnimationFrame(animRaf); animRaf = 0; }
          clearTimeout(bannerTimer);
          clearTimeout(resultTimer);
          clearTimeout(suicideFlashTimer);
          try { ac.abort(); } catch (e) {}
        }
      };
    }
  });
})();
