/* 동구 아케이드 — 게임 28: 🃏 동구 원카드 (한게임 스타일 4인 대전 / 1:1 카드게임) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };
  var TEST_HOOK = (typeof window !== 'undefined' && window.__OC_TEST_HOOK__ === true);

  /* ── 전용 스타일 주입 (style.css 충돌 방지) ─────────────────────── */
  function injectStyle() {
    if (typeof document === 'undefined' || document.getElementById('oc-style')) return;
    var st = document.createElement('style');
    st.id = 'oc-style';
    st.textContent = [
      '.theme-onecard{background:radial-gradient(circle at 50% 42%, #2fbf85 0%, #0f6b48 46%, #062a1d 100%)}',
      '.oc-root{width:100%;display:flex;flex-direction:column;align-items:center;gap:12px}',
      '.oc-stage-wrap{position:relative;width:100%;max-width:760px;aspect-ratio:760/680;border-radius:16px;overflow:hidden;',
      '  border:4px solid #06382a;box-shadow:0 0 0 2px rgba(255,214,107,.38),0 16px 34px rgba(0,0,0,.5);background:#062a1d;touch-action:none}',
      '.oc-canvas{width:100%;height:100%;display:block;touch-action:none;cursor:pointer}',
      '.oc-banner{top:14%;font-size:clamp(16px,3.4vw,28px);letter-spacing:.02em;',
      '  text-shadow:0 2px 0 rgba(4,20,14,.95),0 0 16px rgba(4,20,14,.9),0 0 24px rgba(255,220,90,.75)}',
      '.oc-banner.hot{color:#fff3a8;text-shadow:0 2px 0 rgba(60,20,0,.9),0 0 12px rgba(60,20,0,.9),0 0 24px rgba(255,150,30,.95)}',
      '.oc-banner.boss{color:#ffd6dd;text-shadow:0 2px 0 rgba(40,0,8,.9),0 0 12px rgba(40,0,8,.9),0 0 24px rgba(255,60,90,.95)}',
      '.oc-banner.clear{color:#b8ffe0;text-shadow:0 2px 0 rgba(0,30,20,.9),0 0 12px rgba(0,30,20,.9),0 0 24px rgba(52,245,165,.95)}',
      '.oc-actbtn{position:absolute;left:50%;transform:translate(-50%,-50%);z-index:12;min-height:46px;padding:8px 18px;border-radius:999px;font-size:15px;white-space:nowrap}',
      '.oc-actbtn[hidden]{display:none!important}',
      '.oc-onebtn{top:61%;background:linear-gradient(180deg,#ffe88f 0%,#ffc83d 46%,#ff8f1c 100%);color:#2a1502;font-weight:900;font-size:17px;letter-spacing:.02em;border-color:#5a2a00;box-shadow:0 4px 0 #8a4a00,0 0 0 0 rgba(255,210,70,.7);animation:ocPulse .62s ease-in-out infinite alternate}',
      '@keyframes ocPulse{from{box-shadow:0 4px 0 #8a4a00,0 0 0 0 rgba(255,210,70,.75)}to{box-shadow:0 4px 0 #8a4a00,0 0 0 13px rgba(255,210,70,0);filter:brightness(1.1)}}',
      '.oc-takebtn{top:72%;background:linear-gradient(180deg,#ff8a9c 0%,#e82345 50%,#a80f2c 100%);color:#fff;border-color:#4a0614;box-shadow:0 4px 0 #5e0718;font-weight:900}',
      '.oc-passbtn{top:72%;font-weight:900;font-size:13.5px;min-height:40px}',
      '.oc-modal{position:absolute;inset:0;z-index:14;display:none;align-items:center;justify-content:center;padding:14px;background:rgba(3,14,10,.8);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px)}',
      '.oc-modal.show{display:flex;animation:fadeIn .16s ease}',
      '.oc-modal-card{width:min(100%,360px);background:linear-gradient(180deg,#12223f 0%,#0b1730 100%);border:2px solid #ffd66b;border-radius:16px;padding:14px 14px 12px;text-align:center;color:#fff;box-shadow:0 10px 30px rgba(0,0,0,.55)}',
      '.oc-modal-card h3{margin:0 0 4px;font-size:19px;font-weight:900;color:#ffe27a}',
      '.oc-modal-card p{margin:0 0 10px;font-size:12.5px;color:#d5defa}',
      '.oc-suits{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}',
      '.oc-suitbtn{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-height:74px;border-radius:12px;border:2px solid #1c2258;background:linear-gradient(180deg,#ffffff,#e8edf9);color:#16203c;font-size:30px;line-height:1;font-weight:900;box-shadow:0 4px 0 #1c2258;cursor:pointer}',
      '.oc-suitbtn.red{color:#d21f3c}',
      '.oc-suitbtn small{font-size:10px;font-weight:800;color:#3a4478}',
      '.oc-suitbtn:active{transform:translateY(3px);box-shadow:0 1px 0 #1c2258}',
      '.oc-controls{width:100%;max-width:760px;display:flex;flex-direction:column;gap:8px}',
      '.oc-group{display:flex;flex-direction:column;gap:5px}',
      '.oc-lbl{font-size:11.5px;font-weight:800;color:#9fb3e6;letter-spacing:.04em}',
      '.oc-optrow{display:flex;gap:6px}',
      '.oc-optrow .oc-opt{flex:1 1 0;min-height:40px;font-size:12.5px;padding:6px 8px;border-radius:10px;white-space:nowrap}',
      '.oc-opt.is-active{background:linear-gradient(180deg,#ffe88f 0%,#ffc83d 48%,#ff9f1c 100%);border-color:#fff0c0;color:#1c1226;box-shadow:0 3px 0 #9a5600}',
      '.oc-diffinfo{font-size:11.5px;color:#b9c6ee}',
      '.oc-status{padding:8px 10px;border-radius:11px;background:rgba(9,15,45,.55);border:1.5px solid rgba(140,170,255,.3);font-size:12px;color:#e6edff;line-height:1.55;word-break:keep-all}',
      '.oc-status b{color:#ffe27a}',
      '.oc-rule{padding:8px 10px;border-radius:11px;background:rgba(9,15,45,.55);border:1.5px solid rgba(140,170,255,.3);font-size:11.5px;color:#cdd9ff;line-height:1.65;word-break:keep-all}',
      '.oc-rule b{color:#ffe27a}',
      '.oc-actions{display:flex;gap:6px}',
      '.oc-actions .btn{flex:1 1 auto;min-height:44px;font-size:13px}',
      '.oc-hint{margin:0;font-size:12.5px;color:#d5defa;text-align:center;line-height:1.65;max-width:760px}',
      '.oc-hint b{color:#ffe27a}',
      '.oc-ovscore{font-family:var(--mono);font-size:clamp(18px,3.6vw,26px);font-weight:900;color:#ffe27a;margin:2px 0 6px;text-shadow:0 0 14px rgba(255,200,61,.55)}',
      '.oc-stage-wrap .result-overlay{border-radius:12px}',
      '@media (max-width:680px){',
      '  body.in-game #game-view:has(.oc-root) .hud .pill{padding:3px 7px}',
      '  body.in-game #game-view:has(.oc-root) .hud .pill .val{font-size:14px}',
      '  .oc-hint{font-size:11.5px;line-height:1.6}',
      '  .oc-rule{font-size:10.5px;padding:6px 8px}',
      '  .oc-status{font-size:11px;padding:6px 8px}',
      '  .oc-actbtn{min-height:40px;padding:6px 14px;font-size:13px}',
      '  .oc-onebtn{font-size:14.5px}',
      '  .oc-optrow .oc-opt{min-height:42px}',
      '  .oc-suitbtn{min-height:64px;font-size:26px}',
      '}',
      '@media (min-width:860px){',
      '  body.in-game .oc-root{display:grid;grid-template-columns:minmax(0,1fr) clamp(250px,22vw,340px);grid-template-rows:auto auto auto auto;align-content:start;align-items:start;gap:9px 14px;width:100%;max-width:none;margin:0}',
      '  body.in-game .oc-stage-wrap{grid-column:1;grid-row:1 / span 4;margin:0 auto;max-width:min(100%,calc((100dvh - 290px) * 1.1176))}',
      '  body.in-game .oc-controls{grid-column:2;grid-row:1;width:100%;max-width:none;background:rgba(9,15,45,.55);border:2px solid rgba(140,170,255,.3);border-radius:14px;padding:9px 10px;box-shadow:inset 0 1px 0 rgba(160,200,255,.16);gap:8px}',
      '  body.in-game .oc-hint{grid-column:2;grid-row:2;max-width:none;width:100%;text-align:left;font-size:12px;line-height:1.6;color:#dbe4ff;background:rgba(255,255,255,.06);border:1px dashed rgba(160,190,255,.4);border-radius:12px;padding:8px 10px;margin:0}',
      '  body.in-game .oc-root > #game-guide.one-line{grid-column:2;grid-row:3;max-width:none;width:100%;margin:0;padding:7px 10px;background:rgba(9,15,45,.55);border:1.5px dashed rgba(160,190,255,.42);border-radius:12px;box-shadow:none;color:#dbe4ff;font-size:11.5px;font-weight:800;line-height:1.5;justify-content:flex-start;text-align:left}',
      '  body.in-game #game-view:has(.oc-root){--game-w:calc((100dvh - 290px) * 1.1176 + clamp(250px,22vw,340px) + 14px)}',
      '  body.in-game.game-zoomed .oc-root > #game-guide.one-line,',
      '  body.in-game #game-view:fullscreen .oc-root > #game-guide.one-line{grid-column:2;grid-row:3;margin:0;padding:5px 9px;font-size:10.5px;justify-content:flex-start;text-align:left}',
      '  body.in-game.game-zoomed .oc-hint, body.in-game #game-view:fullscreen .oc-hint{display:none}',
      '  body.in-game.game-zoomed .oc-stage-wrap, body.in-game #game-view:fullscreen .oc-stage-wrap{max-width:min(100%,calc((100dvh - 130px) * 1.1176))}',
      '}'
    ].join('\n');
    document.head.appendChild(st);
  }
  injectStyle();

  /* ── 상수 · 카드 정의 ───────────────────────────────────────────── */
  var BEST_KEY = 'best_onecard';
  var CW = 760, CH = 680;
  var HAND_W = 88, HAND_H = 120;
  var DX = 268, DY = 201, DW = 88, DH = 120;
  var PX = 402, PY = 196, PW = 92, PH = 126;
  var MAX_HAND_BANKRUPT = 15;
  var ONE_SECONDS = 4.0;
  var FONT = '"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",system-ui,sans-serif';
  var EMOJI_FONT = '"Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif';

  var SUITS = {
    spade: { sym: '♠', name: '스페이드', red: false },
    heart: { sym: '♥', name: '하트', red: true },
    diamond: { sym: '♦', name: '다이아', red: true },
    club: { sym: '♣', name: '클럽', red: false }
  };
  var SUIT_ORDER = ['spade', 'heart', 'diamond', 'club'];
  var RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  var RANK_ORDER = { A: 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '10': 10, J: 11, Q: 12, K: 13 };

  var DIFF_LABEL = { easy: '초급', mid: '중급', hard: '고급' };
  var DIFF_DESC = {
    easy: '가끔 엉뚱한 카드를 내고 원카드 선언도 깜빡하는 초보 AI',
    mid: '공격과 방어를 차분히 계산하는 중급 AI',
    hard: '원카드를 절대 잊지 않고 공격을 첩첩이 쌓는 고급 AI'
  };

  function makeCard(id, suit, rank) {
    var c = { id: id, suit: suit, rank: rank, atk: 0, kind: 'normal', red: false };
    if (suit === 'joker') {
      c.kind = 'attack';
      c.atk = rank === 'BJ' ? 5 : 7;
      c.red = false;
      return c;
    }
    c.red = !!SUITS[suit].red;
    if (rank === '2') { c.kind = 'attack'; c.atk = 2; }
    else if (rank === 'A') { c.kind = 'attack'; c.atk = (suit === 'spade' ? 5 : 3); }
    else if (rank === '7') { c.kind = 'seven'; }
    else if (rank === 'J') { c.kind = 'jack'; }
    else if (rank === 'Q') { c.kind = 'queen'; }
    else if (rank === 'K') { c.kind = 'king'; }
    return c;
  }

  function makeDeck() {
    var deck = [], id = 0, s, r, i;
    for (i = 0; i < SUIT_ORDER.length; i++) {
      s = SUIT_ORDER[i];
      for (r = 0; r < RANKS.length; r++) deck.push(makeCard(id++, s, RANKS[r]));
    }
    deck.push(makeCard(52, 'joker', 'BJ'));   // 흑백 조커
    deck.push(makeCard(53, 'joker', 'CJ'));   // 컬러 조커
    return deck;
  }

  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = (Math.random() * (i + 1)) | 0;
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  function sortHand(hand) {
    hand.sort(function (a, b) {
      var sa = a.suit === 'joker' ? 9 : SUIT_ORDER.indexOf(a.suit);
      var sb = b.suit === 'joker' ? 9 : SUIT_ORDER.indexOf(b.suit);
      if (sa !== sb) return sa - sb;
      if (a.suit === 'joker' && b.suit === 'joker') return (a.rank === 'CJ' ? 1 : 0) - (b.rank === 'CJ' ? 1 : 0);
      return RANK_ORDER[a.rank] - RANK_ORDER[b.rank];
    });
    return hand;
  }

  function isAttack(card) { return card && card.kind === 'attack'; }
  function codeOf(card) {
    if (!card) return '';
    if (card.suit === 'joker') return card.rank;
    return card.suit[0].toUpperCase() + card.rank;
  }
  function cardFromCode(code) {
    if (code === 'BJ' || code === 'CJ') return makeCard(100 + (code === 'BJ' ? 0 : 1), 'joker', code);
    var map = { S: 'spade', H: 'heart', D: 'diamond', C: 'club' };
    var s = map[code[0]], r = code.slice(1);
    return makeCard(200 + SUIT_ORDER.indexOf(s) * 13 + RANKS.indexOf(r), s, r);
  }

  /* ── 상태 ───────────────────────────────────────────────────────── */
  var S = {
    phase: 'idle',       // 'play' | 'suit' | 'over'
    mode: '4p',
    difficulty: 'mid',
    bankruptOn: true,
    players: [],
    deck: [], discard: [],
    activeSuit: null,
    dir: 1,
    turn: 0,
    pending: 0,
    pendingAtk: 0,
    clock: 0,
    lastTs: 0,
    timers: [],
    oneCards: [],
    bubbles: [],
    anim: null,
    hoverIdx: -1,
    drawnChance: false,
    humanDrewThisTurn: false,
    over: false,
    roundWinner: -1,
    score: 0,
    record: { best: 0, w: 0, l: 0 },
    newRecord: false,
    rafId: 0,
    resultTimer: 0,
    frozen: false,
    destroyed: false
  };

  var els = null;
  var ctx = null;
  var ac = null;

  function loadRecord() {
    var r = Arcade.storage.get(BEST_KEY, null);
    if (!r || typeof r !== 'object') r = { best: 0, w: 0, l: 0 };
    if (typeof r.best !== 'number' || !isFinite(r.best)) r.best = 0;
    if (typeof r.w !== 'number') r.w = 0;
    if (typeof r.l !== 'number') r.l = 0;
    return r;
  }
  function saveRecord(r) { Arcade.storage.set(BEST_KEY, r); }

  function addTimer(delay, fn) {
    S.timers.push({ at: S.clock + delay, fn: fn });
  }

  function showBanner(text, cls, ms) {
    if (!els || !els.banner) return;
    els.banner.textContent = text;
    els.banner.className = 'ac-banner oc-banner show' + (cls ? ' ' + cls : '');
    clearTimeout(showBanner._t);
    showBanner._t = setTimeout(function () {
      if (els && els.banner) els.banner.className = 'ac-banner oc-banner';
    }, ms || 1000);
  }

  function addBubble(player, text, sec) {
    S.bubbles.push({ player: player, text: text, until: S.clock + (sec || 2.2) });
  }

  /* ── 좌석 배치 ──────────────────────────────────────────────────── */
  function seats() {
    if (S.mode === '2p') {
      return [
        { x: 10, y: 10, w: 128, h: 34, name: '나', face: '😎' },
        { x: 268, y: 12, w: 224, h: 64, name: 'AI 1', face: '🤖' }
      ];
    }
    return [
      { x: 10, y: 10, w: 128, h: 34, name: '나', face: '😎' },
      { x: 10, y: 262, w: 126, h: 92, name: 'AI 1', face: '🤖' },
      { x: 268, y: 12, w: 224, h: 64, name: 'AI 2', face: '👾' },
      { x: 624, y: 262, w: 126, h: 92, name: 'AI 3', face: '🐱' }
    ];
  }

  /* ── 규칙 엔진 ──────────────────────────────────────────────────── */
  function activeCount() {
    var n = 0;
    for (var i = 0; i < S.players.length; i++) if (!S.players[i].out) n++;
    return n;
  }

  function isPlayable(card) {
    var top = S.discard[S.discard.length - 1];
    if (!top) return true;
    if (card.suit === 'joker') return true;
    if (top.suit === 'joker') return true;
    if (card.rank === top.rank) return true;
    if (S.activeSuit && card.suit === S.activeSuit) return true;
    return false;
  }

  function canPlayCard(pi, card) {
    if (S.pending > 0) return isAttack(card) && card.atk >= S.pendingAtk;
    return isPlayable(card);
  }

  function playableIndexes(pi) {
    var p = S.players[pi], out = [];
    if (!p) return out;
    for (var i = 0; i < p.hand.length; i++) if (canPlayCard(pi, p.hand[i])) out.push(i);
    return out;
  }

  function peekNextActive(pi, steps) {
    var n = S.players.length, idx = pi, moved = 0, guard = 0;
    while (moved < steps && guard < 60) {
      guard++;
      idx = (idx + S.dir + n) % n;
      if (!S.players[idx].out) moved++;
    }
    return idx;
  }

  function advanceTurn(steps) {
    var n = S.players.length, moved = 0, guard = 0;
    S.humanDrewThisTurn = false;
    while (moved < steps && guard < 80) {
      guard++;
      S.turn = (S.turn + S.dir + n) % n;
      if (!S.players[S.turn].out) moved++;
    }
  }

  function drawFromDeck() {
    if (!S.deck.length) {
      if (S.discard.length > 1) {
        var top = S.discard.pop();
        var rest = S.discard.splice(0, S.discard.length);
        S.deck = shuffle(rest);
        S.discard = [top];
        showBanner('덱 소진! 버린 카드를 다시 섞었어요', 'clear', 1000);
      } else {
        return null;
      }
    }
    return S.deck.pop();
  }

  function drawCards(pi, n) {
    var p = S.players[pi], got = 0;
    for (var i = 0; i < n; i++) {
      var c = drawFromDeck();
      if (!c) break;
      p.hand.push(c);
      got++;
    }
    sortHand(p.hand);
    if (got > 0 && pi === 0) SND.play('place');
    return got;
  }

  function clearOneCard(pi) {
    for (var i = S.oneCards.length - 1; i >= 0; i--) {
      if (S.oneCards[i].player === pi) S.oneCards.splice(i, 1);
    }
    if (S.players[pi]) S.players[pi].declared = false;
  }

  function triggerOneCard(pi) {
    var p = S.players[pi];
    if (!p || p.hand.length !== 1) return;
    p.declared = false;
    var forget = 0;
    if (pi !== 0) {
      if (S.difficulty === 'easy') forget = 0.32;
      else if (S.difficulty === 'mid') forget = 0.08;
    }
    var willForget = Math.random() < forget;
    S.oneCards.push({
      player: pi,
      at: pi === 0 ? Infinity : (willForget ? Infinity : S.clock + 0.75),
      failAt: S.clock + ONE_SECONDS,
      declared: false
    });
    if (pi === 0) {
      SND.play('alert');
      showBanner('원카드! ' + ONE_SECONDS.toFixed(0) + '초 안에 📢 버튼을 누르세요!', 'hot', 1300);
    } else if (!willForget) {
      addBubble(pi, '한 장 남았어!', 1.1);
    }
  }

  function declareOneCardEntry(oc) {
    oc.declared = true;
    var p = S.players[oc.player];
    if (p) p.declared = true;
    S.bubbles.push({ player: oc.player, text: '📢 원카드!', until: S.clock + 2.2 });
    showBanner((oc.player === 0 ? '나' : p.name) + ': 📢 원카드!', 'hot', 950);
    SND.play('check');
  }

  function failOneCardEntry(oc) {
    var p = S.players[oc.player];
    var nm = oc.player === 0 ? '나' : p.name;
    p.declared = false;
    S.oneCards.splice(S.oneCards.indexOf(oc), 1);
    drawCards(oc.player, 1);
    SND.play('wrong');
    showBanner(nm + ': 원카드 늦음! 벌칙 1장', 'boss', 1400);
    updateHud();
    if (S.bankruptOn && p.hand.length >= MAX_HAND_BANKRUPT) {
      bankrupt(oc.player);
    }
  }

  function declareHumanOneCard() {
    for (var i = 0; i < S.oneCards.length; i++) {
      var oc = S.oneCards[i];
      if (oc.player === 0 && !oc.declared) {
        declareOneCardEntry(oc);
        updateHud(); updateButtons();
        return true;
      }
    }
    return false;
  }

  function bankrupt(pi) {
    var p = S.players[pi];
    if (!p || p.out) return false;
    p.out = true;
    p.declared = false;
    clearOneCard(pi);
    if (pi === 0) {
      showBanner('나 파산! 손패 ' + MAX_HAND_BANKRUPT + '장 초과', 'boss', 1500);
      SND.play('wrong');
      endRound(-2);
      return true;
    }
    // 탈락한 AI의 손패는 덱에 섞어 넣는다 (남은 카드로 게임이 원활히 돌도록)
    var back = p.hand.splice(0, p.hand.length);
    S.deck = shuffle(S.deck.concat(back));
    showBanner(p.name + ' 파산! 손패 ' + MAX_HAND_BANKRUPT + '장 초과 → 카드를 덱에 섞어요', 'boss', 1500);
    SND.play('wrong');
    var act = 0, lastIdx = 0;
    for (var i = 0; i < S.players.length; i++) if (!S.players[i].out) { act++; lastIdx = i; }
    if (act <= 1) { endRound(lastIdx); return true; }
    return false;
  }

  function endRound(winner) {
    if (S.over) return;
    S.over = true;
    S.roundWinner = winner;
    S.phase = 'over';
    S.timers = []; S.oneCards = []; S.bubbles = [];
    S.drawnChance = false; S.anim = null; S.hoverIdx = -1;
    var delta, title, reason;
    if (winner === 0) {
      var sum = 0;
      for (var i = 1; i < S.players.length; i++) if (!S.players[i].out) sum += S.players[i].hand.length;
      delta = 100 + sum * 10;
      title = '🎉 승리!';
      reason = '내가 먼저 손패를 다 털었어요! (상대 남은 패 합계 ' + sum + '장)';
      SND.play('win');
      showBanner('WIN! 원카드 성공!', 'clear', 1400);
    } else if (winner === -2) {
      delta = -150;
      title = '💥 파산!';
      reason = '손패가 ' + MAX_HAND_BANKRUPT + '장을 넘어 파산했어요…';
      SND.play('lose');
      showBanner('파산!', 'boss', 1400);
    } else {
      var mine = S.players[0].hand.length;
      delta = -(20 + mine * 10);
      title = '😢 패배…';
      reason = S.players[winner].name + '가 먼저 손패를 다 털었어요 (내 남은 패 ' + mine + '장)';
      SND.play('lose');
      showBanner('LOSE…', 'boss', 1200);
    }
    S.score += delta;
    var rec = loadRecord();
    if (winner === 0) rec.w++; else rec.l++;
    var isNew = false;
    if (S.score > rec.best) { rec.best = S.score; isNew = true; }
    S.record = rec; saveRecord(rec);
    updateHud(); updateButtons(); draw();
    clearTimeout(S.resultTimer);
    S.resultTimer = setTimeout(function () {
      if (S.destroyed || !els) return;
      els.ovtitle.textContent = title;
      els.ovscore.textContent = (delta > 0 ? '+' : '') + delta + '점 · 누적 ' + (S.score > 0 ? '+' : '') + S.score + '점';
      els.ovsub.textContent = reason + ' · ' + (S.mode === '4p' ? '4인 대전' : '1:1 대결') + ' · AI ' + DIFF_LABEL[S.difficulty];
      els.newrec.hidden = !isNew;
      if (isNew) els.newrec.textContent = '🏆 신기록! 최고 ' + Arcade.fmtNumber(rec.best) + '점';
      els.overlay.classList.add('show');
    }, 900);
  }

  function doPlay(pi, handIdx) {
    var p = S.players[pi];
    var card = p.hand[handIdx];
    if (!card) return;
    var from = { x: 380, y: 290, w: 88, h: 120 };
    if (pi === 0) {
      var lay = handLayout(p.hand);
      for (var i = 0; i < lay.length; i++) {
        if (lay[i].idx === handIdx) { from = { x: lay[i].x, y: lay[i].y, w: lay[i].w, h: lay[i].h }; break; }
      }
    } else {
      var st = seats()[pi];
      if (st) from = { x: st.x + st.w / 2 - 44, y: st.y + st.h / 2 - 60, w: 88, h: 120 };
    }
    p.hand.splice(handIdx, 1);
    S.discard.push(card);
    S.anim = { card: card, from: from, t: 0, dur: 0.24 };
    S.hoverIdx = -1;
    S.drawnChance = false;
    S.humanDrewThisTurn = false;
    SND.play('open');
    updateHud();
    if (p.hand.length === 0) { endRound(pi); return; }
    if (p.hand.length === 1) triggerOneCard(pi);
    applyEffect(pi, card);
  }

  function applyEffect(pi, card) {
    var p = S.players[pi];
    var nm = pi === 0 ? '나' : p.name;
    if (card.kind === 'attack') {
      S.pending += card.atk;
      S.pendingAtk = card.atk;
      S.activeSuit = card.suit === 'joker' ? null : card.suit;
      var label = card.suit === 'joker' ? (card.rank === 'BJ' ? '흑백 조커' : '컬러 조커')
        : ((card.suit === 'spade' && card.rank === 'A') ? '♠A' : card.rank);
      showBanner(nm + ': ' + label + ' 공격! +' + card.atk + '장 (누적 +' + S.pending + '장)', 'boss', 1250);
      SND.play('alert');
      advanceTurn(1);
      afterTurn();
      return;
    }
    if (card.kind === 'seven') {
      if (pi === 0) {
        S.phase = 'suit';
        SND.play('ui');
        updateHud(); updateButtons(); draw();
        return; // 무늬 선택 대기
      }
      var s = aiPickSuit(pi);
      S.activeSuit = s;
      showBanner(nm + ': 무늬 변경 → ' + SUITS[s].sym + ' ' + SUITS[s].name + '!', 'clear', 1100);
      SND.play('special');
      advanceTurn(1);
      afterTurn();
      return;
    }
    S.activeSuit = card.suit;
    if (card.kind === 'jack') {
      showBanner(nm + ': 점프! ' + (activeCount() === 2 ? '한 번 더!' : '다음 차례 건너뛰기'), 'clear', 1000);
      SND.play('jump');
      advanceTurn(2);
    } else if (card.kind === 'queen') {
      S.dir *= -1;
      showBanner(nm + ': 반전! ↺ ' + (S.dir > 0 ? '시계 방향' : '반시계 방향'), 'clear', 1000);
      SND.play('swap');
      advanceTurn(1);
    } else if (card.kind === 'king') {
      showBanner(nm + ': 한 번 더!', 'hot', 900);
      SND.play('combo');
    } else {
      advanceTurn(1);
    }
    afterTurn();
  }

  function applySuitChoice(pi, suit) {
    if (S.phase !== 'suit' || !SUITS[suit]) return false;
    S.phase = 'play';
    S.activeSuit = suit;
    showBanner((pi === 0 ? '나' : S.players[pi].name) + ': 무늬 변경 → ' + SUITS[suit].sym + ' ' + SUITS[suit].name + '!', 'clear', 1100);
    SND.play('special');
    advanceTurn(1);
    afterTurn();
    return true;
  }

  function playHumanCard(idx) {
    if (S.phase !== 'play' || S.over || S.turn !== 0) return false;
    var p = S.players[0];
    var card = p.hand[idx];
    if (!card) return false;
    if (!canPlayCard(0, card)) return false;
    S.drawnChance = false;
    doPlay(0, idx);
    return true;
  }

  function takePenalty(pi) {
    if (S.phase !== 'play' || S.over || S.pending <= 0) return;
    var n = S.pending;
    S.pending = 0; S.pendingAtk = 0;
    var top = S.discard[S.discard.length - 1];
    S.activeSuit = top && top.suit !== 'joker' ? top.suit : null;
    var p = S.players[pi];
    if (!p || p.out) return;
    clearOneCard(pi);
    drawCards(pi, n);
    SND.play('place');
    var nm = pi === 0 ? '나' : p.name;
    showBanner(nm + ': 공격 받음! +' + n + '장', pi === 0 ? 'boss' : '', 1150);
    updateHud();
    if (S.bankruptOn && p.hand.length >= MAX_HAND_BANKRUPT) {
      if (bankrupt(pi)) return;
    }
    advanceTurn(1);
    afterTurn();
  }

  function humanAutoDraw() {
    if (S.phase !== 'play' || S.over || S.turn !== 0 || S.drawnChance) return;
    if (S.pending > 0) return;
    if (playableIndexes(0).length > 0) return;
    var p = S.players[0];
    var c = drawFromDeck();
    S.humanDrewThisTurn = true;
    if (!c) {
      showBanner('덱에 카드가 없어요! 차례를 넘깁니다', '', 900);
      addTimer(0.5, function () {
        if (S.phase !== 'play' || S.over || S.turn !== 0) return;
        advanceTurn(1); afterTurn();
      });
      return;
    }
    p.hand.push(c); sortHand(p.hand);
    SND.play('place');
    updateHud();
    if (S.bankruptOn && p.hand.length >= MAX_HAND_BANKRUPT) {
      if (bankrupt(0)) return;
    }
    if (canPlayCard(0, c)) {
      S.drawnChance = true;
      showBanner('뽑은 카드로 낼 수 있어요! (또는 차례 넘기기)', 'clear', 1400);
      updateHud(); updateButtons(); draw();
    } else {
      showBanner('낼 카드가 없어 1장 뽑고 차례를 넘깁니다', '', 1000);
      addTimer(0.6, function () {
        if (S.phase !== 'play' || S.over || S.turn !== 0 || S.drawnChance) return;
        advanceTurn(1); afterTurn();
      });
      updateHud(); updateButtons(); draw();
    }
  }

  function passDrawn() {
    if (S.phase !== 'play' || S.over || S.turn !== 0 || !S.drawnChance) return;
    S.drawnChance = false;
    advanceTurn(1);
    afterTurn();
  }

  function afterTurn() {
    if (S.phase !== 'play' || S.over) { updateHud(); updateButtons(); return; }
    if (activeCount() <= 1) {
      var only = 0;
      for (var k = 0; k < S.players.length; k++) if (!S.players[k].out) only = k;
      endRound(only);
      return;
    }
    updateHud(); updateButtons();
    if (S.turn === 0) {
      if (S.pending === 0 && !S.drawnChance && !S.humanDrewThisTurn && playableIndexes(0).length === 0) {
        addTimer(0.6, function () {
          if (S.phase !== 'play' || S.over || S.turn !== 0 || S.drawnChance || S.humanDrewThisTurn) return;
          if (S.pending === 0 && playableIndexes(0).length === 0) humanAutoDraw();
        });
      }
    } else {
      var aiIdx = S.turn;
      addTimer(aiDelay(), function () {
        if (S.phase !== 'play' || S.over || S.turn !== aiIdx) return;
        aiMove(aiIdx);
      });
    }
  }

  function aiDelay() {
    return S.difficulty === 'easy' ? 1.02 : S.difficulty === 'mid' ? 0.82 : 0.68;
  }

  function aiPickSuit(pi) {
    var hand = S.players[pi].hand, cnt = { spade: 0, heart: 0, diamond: 0, club: 0 };
    for (var i = 0; i < hand.length; i++) if (hand[i].suit !== 'joker') cnt[hand[i].suit]++;
    var best = SUIT_ORDER[0];
    for (var k = 1; k < SUIT_ORDER.length; k++) {
      if (cnt[SUIT_ORDER[k]] > cnt[best]) best = SUIT_ORDER[k];
      else if (cnt[SUIT_ORDER[k]] === cnt[best] && SUITS[SUIT_ORDER[k]].red && !SUITS[best].red) best = SUIT_ORDER[k];
    }
    return best;
  }

  function hasFollowUp(hand, skipIdx, suit, rank) {
    for (var j = 0; j < hand.length; j++) {
      if (j === skipIdx) continue;
      var x = hand[j];
      if (x.suit === 'joker' || x.suit === suit || x.rank === rank) return true;
    }
    return false;
  }

  function aiChoose(pi) {
    var p = S.players[pi], hand = p.hand, diff = S.difficulty;
    var nextIdx = peekNextActive(pi, 1);
    var nextCount = (nextIdx === pi) ? hand.length : S.players[nextIdx].hand.length;
    var i;

    if (S.pending > 0) {
      var defs = [];
      for (i = 0; i < hand.length; i++) {
        if (isAttack(hand[i]) && hand[i].atk >= S.pendingAtk) defs.push(i);
      }
      if (!defs.length) return { action: 'take' };
      if (diff === 'easy' && Math.random() < 0.35) return { action: 'take' };
      defs.sort(function (a, b) { return hand[a].atk - hand[b].atk; });
      if (diff === 'easy') return { action: 'play', idx: defs[(Math.random() * defs.length) | 0] };
      var pick = (nextCount <= 2) ? defs[defs.length - 1] : defs[0];
      return { action: 'play', idx: pick };
    }

    var plays = [];
    for (i = 0; i < hand.length; i++) if (isPlayable(hand[i])) plays.push(i);
    if (!plays.length) return { action: 'draw' };

    var bestIdx = plays[0], bestScore = -Infinity;
    for (var k = 0; k < plays.length; k++) {
      i = plays[k];
      var c = hand[i], sc = 10;
      if (c.kind === 'attack') {
        sc += 5 + c.atk * 1.1;
        if (nextCount <= 2) sc += 16;
        if (c.suit === 'joker') sc -= 9;
        if (c.suit === 'spade' && c.rank === 'A') sc += 3;
      } else if (c.kind === 'king') {
        sc += hasFollowUp(hand, i, c.suit, c.rank) ? 12 : -3;
      } else if (c.kind === 'jack') {
        if (activeCount() <= 2) sc += hasFollowUp(hand, i, c.suit, c.rank) ? 12 : -4;
        else sc += nextCount <= 2 ? 14 : -1;
      } else if (c.kind === 'queen') {
        sc -= 1;
      } else if (c.kind === 'seven') {
        var maxs = 0, sIdx, j;
        for (sIdx = 0; sIdx < SUIT_ORDER.length; sIdx++) {
          var cntS = 0;
          for (j = 0; j < hand.length; j++) {
            if (j !== i && hand[j].suit === SUIT_ORDER[sIdx]) cntS++;
          }
          if (cntS > maxs) maxs = cntS;
        }
        sc += 2 + maxs * 1.5 - (nextCount <= 2 ? 2 : 0);
      } else {
        var sameSuit = 0;
        for (var q = 0; q < hand.length; q++) if (q !== i && hand[q].suit === c.suit) sameSuit++;
        sc += 2 - sameSuit * 0.6;
      }
      if (diff === 'easy') sc = Math.random() * 30 + (c.kind === 'attack' ? 4 : 0);
      else if (diff === 'mid') sc += Math.random() * 7;
      else sc += Math.random() * 1.2;
      if (sc > bestScore) { bestScore = sc; bestIdx = i; }
    }
    return { action: 'play', idx: bestIdx };
  }

  function aiMove(pi) {
    if (S.phase !== 'play' || S.over || S.turn !== pi) return;
    var p = S.players[pi];
    if (!p || p.out) return;
    var act = aiChoose(pi);
    if (act.action === 'take') { takePenalty(pi); return; }
    if (act.action === 'draw') {
      var c = drawFromDeck();
      if (!c) { advanceTurn(1); afterTurn(); return; }
      p.hand.push(c); sortHand(p.hand);
      SND.play('place');
      updateHud();
      if (S.bankruptOn && p.hand.length >= MAX_HAND_BANKRUPT) {
        if (bankrupt(pi)) return;
      }
      if (isPlayable(c)) {
        addTimer(0.5, function () {
          if (S.phase !== 'play' || S.over || S.turn !== pi) return;
          var idx = p.hand.indexOf(c);
          if (idx >= 0 && canPlayCard(pi, c)) doPlay(pi, idx);
          else { advanceTurn(1); afterTurn(); }
        });
      } else {
        showBanner(p.name + ': 낼 카드가 없어 1장 뽑고 넘어갑니다', '', 900);
        addTimer(0.55, function () {
          if (S.phase !== 'play' || S.over || S.turn !== pi) return;
          advanceTurn(1); afterTurn();
        });
      }
      return;
    }
    doPlay(pi, act.idx);
  }

  function tickOneCards() {
    for (var i = S.oneCards.length - 1; i >= 0; i--) {
      var oc = S.oneCards[i];
      var p = S.players[oc.player];
      if (!p || p.out || p.hand.length !== 1) { S.oneCards.splice(i, 1); continue; }
      if (oc.declared) continue;
      if (oc.player !== 0 && S.clock >= oc.at) { declareOneCardEntry(oc); continue; }
      if (S.clock >= oc.failAt) failOneCardEntry(oc);
    }
  }

  function processTimers() {
    var guard = 0;
    while (guard++ < 30) {
      var due = null;
      for (var i = 0; i < S.timers.length; i++) {
        if (S.timers[i].at <= S.clock) { due = S.timers.splice(i, 1)[0]; break; }
      }
      if (!due) break;
      try { due.fn(); } catch (e) { if (window.console) window.console.error(e); }
    }
  }

  /* ── 라운드 시작 ────────────────────────────────────────────────── */
  function startRound() {
    clearTimeout(S.resultTimer);
    if (els && els.overlay) els.overlay.classList.remove('show');
    S.timers = []; S.oneCards = []; S.bubbles = []; S.anim = null;
    S.over = false; S.roundWinner = -1;
    S.drawnChance = false; S.humanDrewThisTurn = false; S.hoverIdx = -1;
    S.dir = 1; S.pending = 0; S.pendingAtk = 0;
    S.phase = 'play';
    var is2 = S.mode === '2p';
    var n = is2 ? 2 : 4;
    var handSize = is2 ? 10 : 7;
    var deck = shuffle(makeDeck());
    var names = ['나', 'AI 1', 'AI 2', 'AI 3'];
    var faces = ['😎', '🤖', '👾', '🐱'];
    S.players = [];
    for (var i = 0; i < n; i++) {
      S.players.push({
        idx: i, name: names[i], face: faces[i],
        hand: sortHand(deck.splice(0, handSize)),
        out: false, declared: false, isAI: i !== 0
      });
    }
    S.deck = deck;
    // 시작 카드: 일반 숫자 카드(3~10)가 나올 때까지 덱 위에서 뒤집어 아래로 되돌린다
    var open = null, guard = 0;
    while (S.deck.length && guard++ < 60) {
      var c = S.deck.pop();
      if (c.kind === 'normal') { open = c; break; }
      S.deck.unshift(c);
    }
    if (!open) open = S.deck.pop() || makeCard(0, 'club', '5');
    S.discard = [open];
    S.activeSuit = open.suit !== 'joker' ? open.suit : null;
    S.turn = (TEST_HOOK && typeof window.__OC_FORCE_STARTER__ === 'number')
      ? Math.max(0, Math.min(n - 1, window.__OC_FORCE_STARTER__ | 0))
      : ((Math.random() * n) | 0);
    S.lastTs = 0;
    var starter = S.turn === 0 ? '나' : S.players[S.turn].name;
    showBanner('선공: ' + starter + ' · ' + (is2 ? '1:1 대결' : '4인 대전') + ' 시작!', 'clear', 1300);
    SND.play('start');
    updateHud(); updateButtons(); draw();
    afterTurn();
  }

  /* ── HUD · 버튼 ─────────────────────────────────────────────────── */
  function updateHud() {
    if (!els) return;
    var p = S.players[0];
    if (p) els.myhand.textContent = p.hand.length + '장';
    els.score.textContent = (S.score > 0 ? '+' : '') + S.score;
    var ais = [];
    for (var i = 1; i < S.players.length; i++) ais.push(S.players[i].out ? '파산' : String(S.players[i].hand.length));
    els.aihand.textContent = ais.length ? ais.join('·') : '-';
    var rec = S.record || loadRecord();
    els.best.textContent = (rec && rec.best) ? (Arcade.fmtNumber(rec.best) + '점') : '-';
    var st;
    if (!S.players.length || S.phase === 'idle') st = '게임을 준비하는 중…';
    else if (S.over) st = '판이 끝났어요 — <b>다음 판 ▶</b> 또는 <b>새 게임</b>';
    else if (S.phase === 'suit') st = '7 카드! 바꿀 무늬를 고르세요';
    else if (S.turn === 0) {
      if (S.pending > 0) st = '⚠ 공격 +' + S.pending + '장! 방어 카드로 넘기거나 <b>받기</b>';
      else if (playableIndexes(0).length > 0) st = '🎮 내 차례 — 빛나는 카드를 탭!';
      else st = '내 차례 — 낼 카드가 없어 1장 뽑아요…';
    } else {
      st = '🤖 ' + S.players[S.turn].name + ' 생각 중…' + (S.pending > 0 ? (' (공격 +' + S.pending + '장)') : '');
    }
    var sub = '방향 ' + (S.dir > 0 ? '↻ 시계' : '↺ 반시계') + ' · 무늬 ' +
      (S.activeSuit ? (SUITS[S.activeSuit].sym + ' ' + SUITS[S.activeSuit].name) : '자유(조커)');
    els.status.innerHTML = '<b>' + st + '</b><br>' + sub;
  }

  function updateButtons() {
    if (!els) return;
    var myTurn = S.phase === 'play' && S.turn === 0 && !S.over;
    if (myTurn && S.pending > 0) {
      els.take.hidden = false;
      els.take.textContent = '🖐 공격 받기 (+' + S.pending + '장)';
    } else {
      els.take.hidden = true;
    }
    var oc = null;
    for (var i = 0; i < S.oneCards.length; i++) {
      if (S.oneCards[i].player === 0 && !S.oneCards[i].declared) oc = S.oneCards[i];
    }
    if (oc && S.phase === 'play' && !S.over) {
      els.oneBtn.hidden = false;
      els.oneT.textContent = Math.max(0, oc.failAt - S.clock).toFixed(1) + '초';
    } else {
      els.oneBtn.hidden = true;
    }
    els.pass.hidden = !(myTurn && S.drawnChance);
    if (els.suitmodal) els.suitmodal.classList.toggle('show', S.phase === 'suit');
  }

  /* ── 카드 배치 · 히트 테스트 ───────────────────────────────────── */
  function handLayout(hand) {
    var n = hand.length, res = [];
    if (!n) return res;
    var rows = [];
    if (n > 8) {
      var r1 = Math.ceil(n / 2);
      var top = [], bot = [];
      for (var i = 0; i < r1; i++) top.push(i);
      for (var j = r1; j < n; j++) bot.push(j);
      rows = [top, bot];
    } else {
      var all = [];
      for (var k = 0; k < n; k++) all.push(k);
      rows = [all];
    }
    for (var r = 0; r < rows.length; r++) {
      var idxs = rows[r], cnt = idxs.length;
      var step = cnt > 1 ? Math.min(HAND_W + 6, (CW - 24 - HAND_W) / (cnt - 1)) : 0;
      var total = HAND_W + step * (cnt - 1);
      var x0 = (CW - total) / 2;
      var y = rows.length === 1 ? (CH - HAND_H - 10) : (r === 0 ? (CH - HAND_H * 2 - 18) : (CH - HAND_H - 8));
      for (var m = 0; m < cnt; m++) {
        res.push({ idx: idxs[m], x: x0 + step * m, y: y, w: HAND_W, h: HAND_H, row: r, order: m });
      }
    }
    return res;
  }

  function hitHand(pt) {
    var p = S.players[0];
    if (!p) return -1;
    var lay = handLayout(p.hand);
    for (var i = lay.length - 1; i >= 0; i--) {
      var e = lay[i];
      if (pt.x >= e.x && pt.x <= e.x + e.w && pt.y >= e.y - 14 && pt.y <= e.y + e.h) return e.idx;
    }
    return -1;
  }

  function hitDeck(pt) {
    return pt.x >= DX && pt.x <= DX + DW && pt.y >= DY && pt.y <= DY + DH;
  }

  /* ── 캔버스 그리기 ─────────────────────────────────────────────── */
  function rr(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function drawFelt(c) {
    var g = c.createRadialGradient(CW / 2, 270, 40, CW / 2, 300, 540);
    g.addColorStop(0, '#2aa673');
    g.addColorStop(0.45, '#148a5c');
    g.addColorStop(0.8, '#0a5a3e');
    g.addColorStop(1, '#05321f');
    c.fillStyle = g;
    c.fillRect(0, 0, CW, CH);
    c.save();
    c.globalAlpha = 0.05;
    c.strokeStyle = '#ffffff';
    c.lineWidth = 1;
    for (var i = -CH; i < CW + CH; i += 28) {
      c.beginPath(); c.moveTo(i, 0); c.lineTo(i + CH, CH); c.stroke();
      c.beginPath(); c.moveTo(i, 0); c.lineTo(i - CH, CH); c.stroke();
    }
    c.restore();
    c.save();
    c.beginPath(); c.ellipse(CW / 2, 312, 334, 206, 0, 0, Math.PI * 2);
    c.strokeStyle = 'rgba(255,214,107,.20)'; c.lineWidth = 5; c.stroke();
    c.beginPath(); c.ellipse(CW / 2, 312, 326, 198, 0, 0, Math.PI * 2);
    c.strokeStyle = 'rgba(0,0,0,.22)'; c.lineWidth = 2; c.stroke();
    c.restore();
    var v = c.createRadialGradient(CW / 2, CH / 2, CH * 0.34, CW / 2, CH / 2, CH * 0.86);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,12,8,.46)');
    c.fillStyle = v;
    c.fillRect(0, 0, CW, CH);
  }

  function drawCardBack(c, x, y, w, h) {
    c.save();
    rr(c, x, y, w, h, w * 0.1);
    var g = c.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, '#b3243a'); g.addColorStop(0.5, '#7d1226'); g.addColorStop(1, '#4c0a18');
    c.fillStyle = g; c.fill();
    c.save();
    rr(c, x, y, w, h, w * 0.1); c.clip();
    c.strokeStyle = 'rgba(255,214,107,.22)'; c.lineWidth = Math.max(1, w * 0.02);
    var step = Math.max(4, w * 0.17);
    for (var i = -h; i < w + h; i += step) {
      c.beginPath(); c.moveTo(x + i, y); c.lineTo(x + i + h, y + h); c.stroke();
      c.beginPath(); c.moveTo(x + i + h, y); c.lineTo(x + i, y + h); c.stroke();
    }
    c.restore();
    rr(c, x + w * 0.07, y + h * 0.07, w * 0.86, h * 0.86, w * 0.07);
    c.strokeStyle = 'rgba(255,214,107,.78)'; c.lineWidth = Math.max(1.2, w * 0.024); c.stroke();
    var cx = x + w / 2, cy = y + h / 2, d = w * 0.15;
    c.beginPath(); c.moveTo(cx, cy - d); c.lineTo(cx + d, cy); c.lineTo(cx, cy + d); c.lineTo(cx - d, cy); c.closePath();
    c.fillStyle = 'rgba(255,214,107,.92)'; c.fill();
    c.beginPath(); c.arc(cx, cy, Math.max(1.5, d * 0.36), 0, Math.PI * 2); c.fillStyle = '#7d1226'; c.fill();
    rr(c, x, y, w, h, w * 0.1);
    c.strokeStyle = 'rgba(12,20,36,.85)'; c.lineWidth = Math.max(1, w * 0.025); c.stroke();
    c.restore();
  }

  function ribbonOf(card) {
    if (card.kind === 'attack') {
      if (card.suit === 'joker') return { bg: '#6d28d9', fg: '#ffffff', text: '+' + card.atk + ' 공격' };
      if (card.suit === 'spade' && card.rank === 'A') return { bg: '#ffcf3d', fg: '#3a1a04', text: '♠A +5' };
      return { bg: '#d61c3c', fg: '#ffffff', text: '공격 +' + card.atk };
    }
    if (card.kind === 'seven') return { bg: '#5b21b6', fg: '#ffffff', text: '무늬 변경' };
    if (card.kind === 'jack') return { bg: '#1d4ed8', fg: '#ffffff', text: '점프' };
    if (card.kind === 'queen') return { bg: '#0e7490', fg: '#ffffff', text: '반전 ↺' };
    if (card.kind === 'king') return { bg: '#c2410c', fg: '#ffffff', text: '한 번 더' };
    return null;
  }

  function drawCardFace(c, x, y, w, h, card, opts) {
    opts = opts || {};
    var r = w * 0.1;
    c.save();
    if (opts.alpha != null) c.globalAlpha = opts.alpha;
    if (opts.rot) {
      c.translate(x + w / 2, y + h / 2);
      c.rotate(opts.rot);
      c.translate(-(x + w / 2), -(y + h / 2));
    }
    c.shadowColor = opts.glow ? 'rgba(255,214,80,.95)' : 'rgba(0,0,0,.45)';
    c.shadowBlur = opts.glow ? 16 : 7;
    c.shadowOffsetY = opts.glow ? 0 : 3;
    rr(c, x, y, w, h, r);
    if (card.suit === 'joker' && card.rank === 'CJ') {
      var cg = c.createLinearGradient(x, y, x + w, y + h);
      cg.addColorStop(0, '#ffe9f4'); cg.addColorStop(0.35, '#fff3c4');
      cg.addColorStop(0.65, '#d9fff1'); cg.addColorStop(1, '#dbe4ff');
      c.fillStyle = cg;
    } else if (card.suit === 'joker') {
      var bg = c.createLinearGradient(x, y, x, y + h);
      bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.5, '#e1e7f2'); bg.addColorStop(1, '#a9b5c9');
      c.fillStyle = bg;
    } else {
      var fg = c.createLinearGradient(x, y, x, y + h);
      fg.addColorStop(0, '#ffffff'); fg.addColorStop(0.7, '#f4f6fb'); fg.addColorStop(1, '#e3e8f2');
      c.fillStyle = fg;
    }
    c.fill();
    c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0;

    c.lineWidth = Math.max(1.2, w * 0.025);
    c.strokeStyle = card.suit === 'joker' ? (card.rank === 'CJ' ? '#b8860b' : '#2a3450') : 'rgba(28,40,72,.55)';
    rr(c, x, y, w, h, r);
    c.stroke();

    var col = card.suit === 'joker' ? '#101728' : (card.red ? '#d61c3c' : '#161f38');
    var suitCol = card.red ? '#d61c3c' : '#161f38';
    var cx = x + w / 2;
    var rankTxt = card.suit === 'joker' ? '★' : card.rank;

    // 왼쪽 위 모서리
    c.textAlign = 'left'; c.textBaseline = 'top';
    var crSize = h * (card.rank === '10' ? 0.20 : 0.235);
    c.font = '900 ' + crSize + 'px ' + FONT;
    c.fillStyle = col;
    c.fillText(rankTxt, x + w * 0.075, y + h * 0.04);
    if (card.suit !== 'joker') {
      c.font = '900 ' + (h * 0.155) + 'px ' + FONT;
      c.fillStyle = suitCol;
      c.fillText(SUITS[card.suit].sym, x + w * 0.085, y + h * 0.04 + crSize * 1.04);
    }

    // 오른쪽 아래(180° 회전) 모서리
    c.save();
    c.translate(x + w * 0.915, y + h * 0.955);
    c.rotate(Math.PI);
    c.font = '900 ' + (h * 0.17) + 'px ' + FONT;
    c.fillStyle = col;
    c.textAlign = 'left'; c.textBaseline = 'top';
    c.fillText(rankTxt, 0, 0);
    c.restore();

    // 가운데 그림
    c.textAlign = 'center'; c.textBaseline = 'middle';
    if (card.suit === 'joker') {
      c.font = (h * 0.26) + 'px ' + EMOJI_FONT;
      c.fillText('🃏', cx, y + h * 0.38);
      c.font = '900 ' + (h * 0.125) + 'px ' + FONT;
      c.fillStyle = '#0f1830';
      c.fillText(card.rank === 'BJ' ? '흑백 조커' : '컬러 조커', cx, y + h * 0.60);
    } else if (card.kind === 'jack' || card.kind === 'queen' || card.kind === 'king') {
      c.font = '900 ' + (h * 0.34) + 'px ' + FONT;
      c.fillStyle = col;
      c.fillText(card.rank, cx, y + h * 0.41);
      c.font = (h * 0.22) + 'px ' + EMOJI_FONT;
      c.fillText(card.kind === 'king' ? '👑' : card.kind === 'queen' ? '👸' : '🎩', cx, y + h * 0.66);
    } else if (card.rank === 'A' || card.rank === '2') {
      c.font = '900 ' + (h * 0.30) + 'px ' + FONT;
      c.fillStyle = col;
      c.fillText(card.rank, cx, y + h * 0.42);
      c.font = '900 ' + (h * 0.22) + 'px ' + FONT;
      c.fillStyle = suitCol;
      c.fillText(SUITS[card.suit].sym, cx, y + h * 0.64);
    } else {
      c.font = '900 ' + (h * 0.44) + 'px ' + FONT;
      c.fillStyle = suitCol;
      c.fillText(SUITS[card.suit].sym, cx, y + h * 0.45);
    }

    // 특수 카드 리본
    var rib = ribbonOf(card);
    if (rib) {
      var rw = w * 0.86, rh = h * 0.14, rx = x + (w - rw) / 2, ry = y + h * 0.80;
      rr(c, rx, ry, rw, rh, rh / 2);
      c.fillStyle = rib.bg; c.fill();
      c.font = '900 ' + (h * 0.095) + 'px ' + FONT;
      c.fillStyle = rib.fg; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(rib.text, cx, ry + rh / 2 + h * 0.006);
    }

    if (opts.dim) {
      rr(c, x, y, w, h, r);
      c.fillStyle = 'rgba(5,14,12,.55)';
      c.fill();
    }
    if (opts.glow) {
      rr(c, x - 1.5, y - 1.5, w + 3, h + 3, r + 1.5);
      c.strokeStyle = '#ffe27a'; c.lineWidth = 2.8; c.stroke();
    } else if (opts.gold) {
      rr(c, x + 1, y + 1, w - 2, h - 2, r);
      c.strokeStyle = 'rgba(255,214,77,.95)'; c.lineWidth = 2.2; c.stroke();
    }
    c.restore();
  }

  function drawChip(c, x, y, w, h, text, bg, fg, size) {
    rr(c, x, y, w, h, h / 2);
    c.fillStyle = bg; c.fill();
    c.fillStyle = fg;
    c.font = '900 ' + size + 'px ' + FONT;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(text, x + w / 2, y + h / 2 + 1);
  }

  function drawSeat(c, seat, pi) {
    var p = S.players[pi];
    if (!p) return;
    var active = !S.over && (S.phase === 'play' || S.phase === 'suit') && S.turn === pi && !p.out;
    c.save();
    c.shadowColor = active ? 'rgba(255,210,70,.85)' : 'rgba(0,0,0,.5)';
    c.shadowBlur = active ? 16 : 8;
    c.shadowOffsetY = active ? 0 : 2;
    rr(c, seat.x, seat.y, seat.w, seat.h, seat.h < 50 ? 10 : 12);
    c.fillStyle = p.out ? 'rgba(60,16,20,.78)' : 'rgba(7,24,18,.76)';
    c.fill();
    c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0;
    c.lineWidth = active ? 2.6 : 1.3;
    c.strokeStyle = active ? '#ffd24d' : 'rgba(255,214,107,.32)';
    rr(c, seat.x, seat.y, seat.w, seat.h, seat.h < 50 ? 10 : 12);
    c.stroke();

    if (seat.h < 50) {
      c.font = '16px ' + EMOJI_FONT; c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText(p.face, seat.x + 8, seat.y + seat.h / 2 + 1);
      c.font = '900 14px ' + FONT; c.fillStyle = '#f3f8ff';
      c.fillText('나' + (p.out ? ' · 파산' : ''), seat.x + 32, seat.y + seat.h / 2 + 1);
      if (active) drawChip(c, seat.x + seat.w - 42, seat.y + seat.h / 2 - 10, 36, 20, '차례', '#ffd24d', '#3a1a04', 11);
    } else {
      var ax = seat.x + 30, ay = seat.y + seat.h / 2;
      c.beginPath(); c.arc(ax, ay, 20, 0, Math.PI * 2);
      c.fillStyle = active ? 'rgba(255,214,107,.22)' : 'rgba(255,255,255,.08)';
      c.fill();
      c.lineWidth = 1.6; c.strokeStyle = active ? '#ffd24d' : 'rgba(160,200,255,.3)'; c.stroke();
      c.font = '22px ' + EMOJI_FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = '#ffffff';
      c.fillText(p.face, ax, ay + 1);

      c.textAlign = 'left';
      c.font = '900 13px ' + FONT; c.fillStyle = active ? '#ffe27a' : '#e7f0ff';
      c.fillText(p.name, seat.x + 56, seat.y + 25);
      c.font = '900 21px ' + FONT; c.fillStyle = p.out ? '#ff8a96' : '#ffe27a';
      var cntTxt = p.out ? '파산' : (p.hand.length + '장');
      c.fillText(cntTxt, seat.x + 56, seat.y + 53);
      if (!p.out) {
        var tw = c.measureText(cntTxt).width;
        c.save();
        c.translate(Math.min(seat.x + seat.w - 30, seat.x + 60 + tw), seat.y + 40);
        c.rotate(-0.12);
        drawCardBack(c, 0, 0, 20, 27);
        c.restore();
      }
      if (!p.out && p.hand.length === 1 && p.declared) {
        drawChip(c, seat.x + seat.w - 60, seat.y + 6, 54, 18, '원카드!', '#ffe27a', '#3a1a04', 10);
      }
      if (active) drawChip(c, seat.x + seat.w - 44, seat.y + seat.h - 24, 38, 18, '차례', '#ffd24d', '#3a1a04', 10);
    }
    c.restore();
  }

  function drawDeck(c) {
    drawCardBack(c, DX + 5, DY - 5, DW, DH);
    drawCardBack(c, DX + 2.5, DY - 2.5, DW, DH);
    drawCardBack(c, DX, DY, DW, DH);
    var txt = '덱 ' + S.deck.length + '장';
    c.font = '900 12px ' + FONT;
    var tw = c.measureText(txt).width + 18;
    rr(c, DX + DW / 2 - tw / 2, DY + DH + 6, tw, 22, 11);
    c.fillStyle = 'rgba(6,20,16,.8)'; c.fill();
    c.strokeStyle = 'rgba(255,214,107,.4)'; c.lineWidth = 1.2; c.stroke();
    c.fillStyle = '#ffe9b0'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(txt, DX + DW / 2, DY + DH + 18);
  }

  function drawDiscard(c) {
    var d = S.discard;
    if (!d.length) return;
    var skipTop = S.anim && S.anim.card === d[d.length - 1];
    var last = skipTop ? d.length - 2 : d.length - 1;
    var start = Math.max(0, last - 3);
    for (var i = start; i <= last; i++) {
      if (i < 0) continue;
      var k = i - start;
      drawCardFace(c, PX - 4 + k * 1.5, PY + 4 - k * 1.5, PW, PH, d[i], { alpha: i === last ? 1 : 0.55, rot: (k - 1) * 0.05 });
    }
    if (skipTop) return;
    var top = d[d.length - 1];
    if (top.kind === 'seven' && S.activeSuit) {
      rr(c, PX - 5, PY - 5, PW + 10, PH + 10, 13);
      c.strokeStyle = '#ffe27a'; c.lineWidth = 2.4;
      c.setLineDash([6, 4]); c.stroke(); c.setLineDash([]);
    }
  }

  function drawChipsRow(c) {
    var items = [];
    if (S.pending > 0) {
      var pulse = 0.6 + 0.4 * Math.abs(Math.sin(S.clock * 5));
      items.push({
        t: '⚠ 공격 누적 +' + S.pending + '장!', fg: '#ffffff',
        bg: 'rgba(196,22,48,' + (0.84 + 0.14 * pulse).toFixed(2) + ')', border: '#ffd24d', big: true
      });
    }
    items.push({ t: '방향 ' + (S.dir > 0 ? '↻ 시계' : '↺ 반시계'), fg: '#cfe8ff', border: 'rgba(125,200,255,.45)' });
    if (S.activeSuit) {
      items.push({ t: '무늬 ' + SUITS[S.activeSuit].sym + ' ' + SUITS[S.activeSuit].name, fg: SUITS[S.activeSuit].red ? '#ff8aa0' : '#e6eeff', border: 'rgba(255,214,107,.45)' });
    } else {
      items.push({ t: '무늬 자유(조커)', fg: '#ffe27a', border: 'rgba(255,214,107,.45)' });
    }
    c.save();
    var pad = 12, gap = 8, h = 26, i, w, total = 0, widths = [], fonts = [];
    for (i = 0; i < items.length; i++) {
      fonts.push('900 ' + (items[i].big ? 14 : 12.5) + 'px ' + FONT);
      c.font = fonts[i];
      w = c.measureText(items[i].t).width + pad * 2;
      widths.push(w); total += w + (i ? gap : 0);
    }
    var x = CW / 2 - total / 2, y = 357;
    for (i = 0; i < items.length; i++) {
      if (items[i].big) {
        c.shadowColor = 'rgba(255,60,90,.8)'; c.shadowBlur = 12;
      } else { c.shadowColor = 'transparent'; c.shadowBlur = 0; }
      rr(c, x, y, widths[i], h, h / 2);
      c.fillStyle = items[i].bg || 'rgba(6,20,16,.82)'; c.fill();
      c.shadowBlur = 0;
      c.strokeStyle = items[i].border; c.lineWidth = items[i].big ? (1.6 + Math.abs(Math.sin(S.clock * 5)) * 1.2) : 1.2; c.stroke();
      c.font = fonts[i];
      c.fillStyle = items[i].fg; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(items[i].t, x + widths[i] / 2, y + h / 2 + 1);
      x += widths[i] + gap;
    }
    c.restore();
  }

  function drawHand(c) {
    var p = S.players[0];
    if (!p) return;
    var lay = handLayout(p.hand);
    var myTurn = !S.over && S.phase === 'play' && S.turn === 0;
    for (var i = 0; i < lay.length; i++) {
      var e = lay[i];
      var card = p.hand[e.idx];
      if (!card) continue;
      var ok = myTurn && canPlayCard(0, card);
      var hover = myTurn && ok && S.hoverIdx === e.idx;
      var lift = hover ? 16 : (ok ? 6 : 0);
      var opts = {};
      if (myTurn && !ok) opts.dim = true;
      if (hover) opts.glow = true;
      else if (ok) opts.gold = true;
      drawCardFace(c, e.x, e.y - lift, e.w, e.h, card, opts);
    }
  }

  function drawAnim(c) {
    if (!S.anim) return;
    var a = S.anim;
    var k = Math.min(1, a.t / a.dur);
    var e = 1 - Math.pow(1 - k, 3);
    var x = a.from.x + (PX - a.from.x) * e;
    var y = a.from.y + (PY - a.from.y) * e - Math.sin(e * Math.PI) * 26;
    var w = a.from.w + (PW - a.from.w) * e;
    var h = a.from.h + (PH - a.from.h) * e;
    drawCardFace(c, x, y, w, h, a.card, { rot: (1 - e) * 0.14, glow: e > 0.85 });
  }

  function drawBubbles(c, sts) {
    for (var i = 0; i < S.bubbles.length; i++) {
      var b = S.bubbles[i];
      if (b.until <= S.clock) continue;
      var seat = sts[b.player];
      if (!seat) continue;
      var left = b.until - S.clock;
      var alpha = left < 0.3 ? Math.max(0, left / 0.3) : 1;
      c.save();
      c.globalAlpha = alpha;
      c.font = '900 13px ' + FONT;
      var tw = c.measureText(b.text).width + 20;
      var bx = seat.x + seat.w / 2 - tw / 2;
      var by = seat.y + seat.h + 6;
      if (by + 26 > CH) by = seat.y - 30;
      rr(c, bx, by, tw, 26, 13);
      c.fillStyle = '#fff8e6'; c.fill();
      c.strokeStyle = '#c98a00'; c.lineWidth = 1.5; c.stroke();
      // 꼬리
      c.beginPath();
      c.moveTo(seat.x + seat.w / 2 - 5, by);
      c.lineTo(seat.x + seat.w / 2, by - 6);
      c.lineTo(seat.x + seat.w / 2 + 5, by);
      c.closePath();
      c.fillStyle = '#fff8e6'; c.fill();
      c.fillStyle = '#3a1a04'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(b.text, bx + tw / 2, by + 14);
      c.restore();
    }
  }

  function draw() {
    if (!ctx) return;
    var c = ctx;
    c.clearRect(0, 0, CW, CH);
    drawFelt(c);
    var sts = seats();
    for (var i = 0; i < sts.length; i++) drawSeat(c, sts[i], i);
    drawDeck(c);
    drawDiscard(c);
    drawChipsRow(c);
    drawHand(c);
    drawAnim(c);
    drawBubbles(c, sts);
  }

  /* ── 메인 루프 ─────────────────────────────────────────────────── */
  function loop(ts) {
    if (S.destroyed) return;
    var dt = 0;
    if (S.lastTs) dt = Math.min(0.06, Math.max(0, (ts - S.lastTs) / 1000));
    S.lastTs = ts;
    if (S.phase !== 'suit' && !S.frozen) {
      S.clock += dt;
      if (S.anim) {
        S.anim.t += dt;
        if (S.anim.t >= S.anim.dur) S.anim = null;
      }
      processTimers();
      tickOneCards();
      for (var i = S.bubbles.length - 1; i >= 0; i--) if (S.bubbles[i].until <= S.clock) S.bubbles.splice(i, 1);
    }
    updateButtons();
    draw();
    S.rafId = requestAnimationFrame(loop);
  }

  /* ── 등록 ─────────────────────────────────────────────────────── */
  Arcade.register({
    id: 'onecard',
    title: '동구 원카드',
    emoji: '🃏',
    theme: 'onecard',
    tags: ['카드', '보드', '원카드'],
    desc: '한게임 스타일 정통 원카드! 4인 대전(나 vs AI 3명) 또는 1:1 대결 — 2·A·조커 공격 누적과 방어, 7 무늬 변경, J 점프·Q 반전·K 한 번 더, 제때 외치는 📢 원카드!까지.',
    bestKey: BEST_KEY,
    formatBest: function (v) {
      if (!v || !v.best) return '-';
      return Arcade.fmtNumber(v.best) + '점';
    },
    controls: '내 손패 카드 탭 → 내기 · ⚠ 공격 시 방어 카드 또는 받기 · 7은 무늬 선택 · 📢 원카드! 버튼 · Esc 일시정지',
    mount: function (root) {
      injectStyle();
      S.record = loadRecord();
      S.score = 0;
      S.destroyed = false;
      S.newRecord = false;
      S.anim = null; S.bubbles = []; S.timers = []; S.oneCards = [];
      S.lastTs = 0;

      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🃏 동구 원카드</h1>' +
              '<p class="sub">한게임 스타일 원카드 — 4인 대전 / 1:1 · 공격·방어·무늬변경·📢 원카드!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">내 남은 패</span><span class="val" id="oc-myhand">7장</span></div>' +
              '<div class="pill"><span class="lbl">누적 점수</span><span class="val" id="oc-score">0</span></div>' +
              '<div class="pill"><span class="lbl">AI 패 수</span><span class="val" id="oc-aihand">7·7·7</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="oc-best">-</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="oc-root">' +
            '<div class="oc-stage-wrap">' +
              '<canvas class="oc-canvas" id="oc-canvas" width="' + CW + '" height="' + CH + '" role="img" aria-label="동구 원카드 게임판 — 4인 또는 1:1 카드 대전"></canvas>' +
              '<div class="ac-banner oc-banner" id="oc-banner" aria-live="polite"></div>' +
              '<button class="btn primary oc-actbtn oc-onebtn" type="button" id="oc-onecard">📢 원카드! <span id="oc-onet">4.0초</span></button>' +
              '<button class="btn oc-actbtn oc-takebtn" type="button" id="oc-take">🖐 공격 받기</button>' +
              '<button class="btn oc-actbtn oc-passbtn" type="button" id="oc-pass">⏭ 차례 넘기기</button>' +
              '<div class="oc-modal" id="oc-suitmodal" role="dialog" aria-label="무늬 변경">' +
                '<div class="oc-modal-card">' +
                  '<h3>7 · 무늬 변경</h3>' +
                  '<p>다음 차례부터 이 무늬를 따라야 해요. 바꿀 무늬를 고르세요!</p>' +
                  '<div class="oc-suits">' +
                    '<button class="oc-suitbtn red" type="button" data-suit="heart">♥<small>하트</small></button>' +
                    '<button class="oc-suitbtn" type="button" data-suit="spade">♠<small>스페이드</small></button>' +
                    '<button class="oc-suitbtn red" type="button" data-suit="diamond">♦<small>다이아</small></button>' +
                    '<button class="oc-suitbtn" type="button" data-suit="club">♣<small>클럽</small></button>' +
                  '</div>' +
                '</div>' +
              '</div>' +
              '<div class="result-overlay" id="oc-overlay" role="dialog" aria-label="판 결과">' +
                '<h3 id="oc-ovtitle"></h3>' +
                '<p class="oc-ovscore" id="oc-ovscore"></p>' +
                '<p id="oc-ovsub"></p>' +
                '<div class="new-record" id="oc-newrec" hidden></div>' +
                '<div class="ov-actions"><button class="btn primary" type="button" id="oc-next">다음 판 ▶</button></div>' +
              '</div>' +
            '</div>' +
            '<div class="oc-controls">' +
              '<div class="oc-group">' +
                '<span class="oc-lbl">인원</span>' +
                '<div class="oc-optrow" id="oc-mode">' +
                  '<button class="btn oc-opt is-active" type="button" data-mode="4p">4인 대전</button>' +
                  '<button class="btn oc-opt" type="button" data-mode="2p">1:1 대결</button>' +
                '</div>' +
              '</div>' +
              '<div class="oc-group">' +
                '<span class="oc-lbl">AI 난이도</span>' +
                '<div class="oc-optrow" id="oc-diff">' +
                  '<button class="btn oc-opt" type="button" data-diff="easy">초급</button>' +
                  '<button class="btn oc-opt is-active" type="button" data-diff="mid">중급</button>' +
                  '<button class="btn oc-opt" type="button" data-diff="hard">고급</button>' +
                '</div>' +
                '<span class="oc-diffinfo" id="oc-diffinfo"></span>' +
              '</div>' +
              '<div class="oc-group">' +
                '<span class="oc-lbl">지금 상황</span>' +
                '<div class="oc-status" id="oc-status">-</div>' +
              '</div>' +
              '<div class="oc-group">' +
                '<span class="oc-lbl">룰 요약</span>' +
                '<div class="oc-rule">' +
                  '같은 <b>무늬</b> 또는 같은 <b>숫자·글자</b>를 내세요. <b>조커</b>는 아무 카드에나!<br>' +
                  '<b>공격</b>: 2(+2) · A(+3, ♠A는 +5) · 흑백조커(+5) · 컬러조커(+7)<br>' +
                  '<b>방어</b>: 같은 급 이상 공격 카드로 누적 넘기기 (예: 2 → A → 조커). 못 넘기면 전부 받기<br>' +
                  '<b>7</b> 무늬변경 · <b>J</b> 점프(다음 사람 건너뛰기) · <b>Q</b> 반전 ↺ · <b>K</b> 한 번 더!<br>' +
                  '<b>📢 원카드!</b> 2장→1장이 되면 ' + ONE_SECONDS.toFixed(0) + '초 안에 버튼! 늦으면 벌칙 1장<br>' +
                  '먼저 손패를 다 내면 승리 · <b>15장</b> 넘으면 파산(아래에서 ON/OFF · 탈락 AI의 패는 덱에 섞임)' +
                '</div>' +
              '</div>' +
              '<div class="oc-group">' +
                '<span class="oc-lbl">파산 룰</span>' +
                '<div class="oc-optrow" id="oc-bankrupt">' +
                  '<button class="btn oc-opt is-active" type="button" data-bankrupt="on">ON · 15장↑ 파산</button>' +
                  '<button class="btn oc-opt" type="button" data-bankrupt="off">OFF</button>' +
                '</div>' +
              '</div>' +
              '<div class="oc-actions">' +
                '<button class="btn" type="button" id="oc-new">🔄 새 게임</button>' +
              '</div>' +
            '</div>' +
            '<p class="oc-hint">빛나는 <b>내 손패 카드</b>를 탭하면 바로 냅니다. <b>⚠ 공격</b>을 받으면 방어 카드(같은 급 이상)로 넘기거나 <b>🖐 받기</b>를 누르세요. <b>7</b>을 내면 무늬를 고르고, 2장→1장이 되면 <b>📢 원카드!</b> 버튼을 ' + ONE_SECONDS.toFixed(0) + '초 안에 누르세요! <span class="kbd">Esc</span> 일시정지.</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      els = {
        canvas: $('oc-canvas'),
        banner: $('oc-banner'),
        oneBtn: $('oc-onecard'),
        oneT: $('oc-onet'),
        take: $('oc-take'),
        pass: $('oc-pass'),
        suitmodal: $('oc-suitmodal'),
        overlay: $('oc-overlay'),
        ovtitle: $('oc-ovtitle'),
        ovscore: $('oc-ovscore'),
        ovsub: $('oc-ovsub'),
        newrec: $('oc-newrec'),
        next: $('oc-next'),
        modeWrap: $('oc-mode'),
        diffWrap: $('oc-diff'),
        diffinfo: $('oc-diffinfo'),
        status: $('oc-status'),
        bankruptWrap: $('oc-bankrupt'),
        newBtn: $('oc-new'),
        myhand: $('oc-myhand'),
        score: $('oc-score'),
        aihand: $('oc-aihand'),
        best: $('oc-best')
      };
      ctx = els.canvas ? els.canvas.getContext('2d') : null;
      ac = new AbortController();
      S.destroyed = false;
      var sig = { signal: ac.signal };

      function canvasPoint(e) {
        var rect = els.canvas.getBoundingClientRect();
        return { x: (e.clientX - rect.left) * CW / rect.width, y: (e.clientY - rect.top) * CH / rect.height };
      }

      els.canvas.addEventListener('pointermove', function (e) {
        if (S.phase !== 'play' || S.over || S.turn !== 0) {
          if (S.hoverIdx !== -1) S.hoverIdx = -1;
          els.canvas.style.cursor = 'default';
          return;
        }
        var pt = canvasPoint(e);
        var hit = hitHand(pt);
        S.hoverIdx = hit;
        var p = S.players[0];
        var ok = hit >= 0 && p && p.hand[hit] && canPlayCard(0, p.hand[hit]);
        els.canvas.style.cursor = (ok || hitDeck(pt)) ? 'pointer' : 'default';
      }, sig);
      els.canvas.addEventListener('pointerleave', function () { S.hoverIdx = -1; }, sig);
      els.canvas.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        if (S.phase !== 'play' || S.over || S.turn !== 0) return;
        var pt = canvasPoint(e);
        var hit = hitHand(pt);
        if (hit >= 0) {
          var p = S.players[0];
          var card = p && p.hand[hit];
          if (card && canPlayCard(0, card)) {
            playHumanCard(hit);
          } else if (card) {
            SND.play('wrong');
            if (S.pending > 0) showBanner('공격 중엔 더 센 공격 카드로만 방어할 수 있어요! (아니면 🖐 받기)', 'boss', 1300);
            else showBanner('같은 무늬(' + (S.activeSuit ? SUITS[S.activeSuit].sym : '?') + ') 또는 같은 숫자·글자만 낼 수 있어요!', '', 1100);
          }
          return;
        }
        if (hitDeck(pt) && S.pending === 0 && playableIndexes(0).length === 0 && !S.drawnChance && !S.humanDrewThisTurn) {
          humanAutoDraw();
        }
      }, sig);
      els.canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); }, sig);

      els.oneBtn.addEventListener('click', function () {
        if (els.oneBtn.blur) els.oneBtn.blur();
        declareHumanOneCard();
      }, sig);
      els.take.addEventListener('click', function () {
        if (els.take.blur) els.take.blur();
        SND.play('click');
        if (S.phase === 'play' && !S.over && S.turn === 0 && S.pending > 0) takePenalty(0);
      }, sig);
      els.pass.addEventListener('click', function () {
        if (els.pass.blur) els.pass.blur();
        SND.play('click');
        passDrawn();
      }, sig);
      els.suitmodal.addEventListener('click', function (e) {
        var b = e.target && e.target.closest ? e.target.closest('.oc-suitbtn') : null;
        if (!b) return;
        if (b.blur) b.blur();
        applySuitChoice(0, b.getAttribute('data-suit'));
      }, sig);
      els.next.addEventListener('click', function () {
        if (els.next.blur) els.next.blur();
        SND.play('click');
        els.overlay.classList.remove('show');
        startRound();
      }, sig);
      els.newBtn.addEventListener('click', function () {
        if (els.newBtn.blur) els.newBtn.blur();
        SND.play('click');
        S.score = 0; S.newRecord = false;
        startRound();
      }, sig);

      function setActive(wrap, attr, val) {
        var btns = wrap.querySelectorAll('.oc-opt');
        for (var i = 0; i < btns.length; i++) {
          var on = btns[i].getAttribute(attr) === val;
          btns[i].classList.toggle('is-active', on);
          btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
        }
      }

      els.modeWrap.addEventListener('click', function (e) {
        var b = e.target && e.target.closest ? e.target.closest('.oc-opt') : null;
        if (!b) return;
        if (b.blur) b.blur();
        var m = b.getAttribute('data-mode');
        if (m === S.mode) return;
        S.mode = m;
        setActive(els.modeWrap, 'data-mode', m);
        SND.play('click');
        startRound();
      }, sig);

      els.diffWrap.addEventListener('click', function (e) {
        var b = e.target && e.target.closest ? e.target.closest('.oc-opt') : null;
        if (!b) return;
        if (b.blur) b.blur();
        S.difficulty = b.getAttribute('data-diff') || 'mid';
        setActive(els.diffWrap, 'data-diff', S.difficulty);
        els.diffinfo.textContent = DIFF_DESC[S.difficulty];
        SND.play('click');
        updateHud();
      }, sig);

      els.bankruptWrap.addEventListener('click', function (e) {
        var b = e.target && e.target.closest ? e.target.closest('.oc-opt') : null;
        if (!b) return;
        if (b.blur) b.blur();
        S.bankruptOn = b.getAttribute('data-bankrupt') === 'on';
        setActive(els.bankruptWrap, 'data-bankrupt', S.bankruptOn ? 'on' : 'off');
        SND.play('click');
        showBanner('파산 룰: ' + (S.bankruptOn ? 'ON (손패 15장↑ 탈락)' : 'OFF (끝까지 승부)'), '', 1000);
        updateHud();
      }, sig);

      els.diffinfo.textContent = DIFF_DESC[S.difficulty];

      if (TEST_HOOK) exposeTestHook();

      startRound();
      S.rafId = requestAnimationFrame(loop);

      return {
        destroy: function () {
          S.destroyed = true;
          S.phase = 'idle';
          S.over = true;
          clearTimeout(S.resultTimer);
          clearTimeout(showBanner._t);
          if (S.rafId) { try { cancelAnimationFrame(S.rafId); } catch (e) {} S.rafId = 0; }
          try { ac.abort(); } catch (e) {}
          if (Arcade.setEscGuard) Arcade.setEscGuard(null);
          els = null; ctx = null; ac = null;
        }
      };
    }
  });

  /* ── 테스트 훅 (테스트 사본에서만 활성화) ─────────────────────────── */
  function exposeTestHook() {
    function snap() {
      return {
        phase: S.phase, turn: S.turn, dir: S.dir, pending: S.pending, pendingAtk: S.pendingAtk,
        activeSuit: S.activeSuit, over: S.over, roundWinner: S.roundWinner, mode: S.mode, difficulty: S.difficulty,
        hands: S.players.map(function (p) { return p.hand.map(codeOf); }),
        outs: S.players.map(function (p) { return !!p.out; }),
        deck: S.deck.length, discard: S.discard.map(codeOf), score: S.score, clock: S.clock,
        oneCards: S.oneCards.map(function (o) { return { player: o.player, declared: o.declared, failAt: o.failAt, at: o.at }; }),
        drawnChance: S.drawnChance, bank: S.bankruptOn, record: S.record
      };
    }
    window.__OC__ = {
      S: S,
      snapshot: snap,
      startRound: startRound,
      newGame: function () { S.score = 0; startRound(); },
      setMode: function (m) { S.mode = m; },
      setDiff: function (d) { S.difficulty = d; },
      setBankrupt: function (b) { S.bankruptOn = !!b; },
      playCardAt: function (pi, idx) {
        if (S.phase !== 'play' || S.over || S.turn !== pi) return false;
        var p = S.players[pi];
        if (!p || !p.hand[idx] || !canPlayCard(pi, p.hand[idx])) return false;
        S.drawnChance = false;
        doPlay(pi, idx);
        return true;
      },
      playHumanCard: playHumanCard,
      declare: declareHumanOneCard,
      take: function (pi) { takePenalty(typeof pi === 'number' ? pi : 0); },
      chooseSuit: function (suit) { return applySuitChoice(0, suit); },
      passDrawn: passDrawn,
      humanAutoDraw: humanAutoDraw,
      playable: function (pi) { return playableIndexes(pi); },
      aiChoose: aiChoose,
      canPlayCode: function (code, pending, pendingAtk, topCode, activeSuit) {
        // 순수 판정 테스트용: 가짜 상태에서 카드 낼 수 있는지
        var old = { p: S.pending, pa: S.pendingAtk, d: S.discard, as: S.activeSuit };
        if (pending != null) S.pending = pending;
        if (pendingAtk != null) S.pendingAtk = pendingAtk;
        if (topCode != null) S.discard = [cardFromCode(topCode)];
        if (activeSuit !== undefined) S.activeSuit = activeSuit;
        var res = canPlayCard(0, cardFromCode(code));
        S.pending = old.p; S.pendingAtk = old.pa; S.discard = old.d; S.activeSuit = old.as;
        return res;
      },
      customSetup: function (opts) {
        opts = opts || {};
        S.mode = opts.mode || '4p';
        if (opts.difficulty) S.difficulty = opts.difficulty;
        if (opts.bankruptOn !== undefined) S.bankruptOn = !!opts.bankruptOn;
        clearTimeout(S.resultTimer);
        if (els && els.overlay) els.overlay.classList.remove('show');
        S.timers = []; S.oneCards = []; S.bubbles = []; S.anim = null;
        S.over = false; S.roundWinner = -1;
        S.drawnChance = false; S.humanDrewThisTurn = false; S.hoverIdx = -1;
        var n = S.mode === '2p' ? 2 : 4;
        var names = ['나', 'AI 1', 'AI 2', 'AI 3'], faces = ['😎', '🤖', '👾', '🐱'];
        S.players = [];
        for (var i = 0; i < n; i++) {
          S.players.push({
            idx: i, name: names[i], face: faces[i],
            hand: (opts.hands && opts.hands[i]) ? opts.hands[i].map(cardFromCode) : [],
            out: false, declared: false, isAI: i !== 0
          });
        }
        S.deck = (opts.deck || []).map(cardFromCode);
        S.discard = (opts.discard || []).map(cardFromCode);
        var top = S.discard[S.discard.length - 1];
        S.activeSuit = opts.activeSuit !== undefined ? opts.activeSuit : (top && top.suit !== 'joker' ? top.suit : null);
        S.pending = opts.pending || 0;
        S.pendingAtk = opts.pendingAtk || 0;
        S.dir = opts.dir || 1;
        S.turn = opts.turn || 0;
        S.phase = 'play';
        S.lastTs = 0;
        updateHud(); updateButtons(); draw();
        if (!opts.noAuto) afterTurn();
        return true;
      },
      flush: function (seconds, quiet) {
        var t = 0, step = 0.05;
        while (t < seconds) {
          t += step;
          S.clock += step;
          if (S.anim) { S.anim.t += step; if (S.anim.t >= S.anim.dur) S.anim = null; }
          processTimers();
          tickOneCards();
        }
        if (!quiet) { updateHud(); updateButtons(); draw(); }
        return snap();
      },
      setClock: function (v) { S.clock = v; },
      handPoint: function (idx) {
        if (!els || !els.canvas) return null;
        var p = S.players[0];
        if (!p) return null;
        var lay = handLayout(p.hand), rect = els.canvas.getBoundingClientRect();
        for (var i = 0; i < lay.length; i++) {
          if (lay[i].idx === idx) {
            var cx = lay[i].x + lay[i].w / 2, cy = lay[i].y + lay[i].h / 2;
            return { x: rect.left + cx * rect.width / CW, y: rect.top + cy * rect.height / CH };
          }
        }
        return null;
      },
      deckPoint: function () {
        if (!els || !els.canvas) return null;
        var rect = els.canvas.getBoundingClientRect();
        return { x: rect.left + (DX + DW / 2) * rect.width / CW, y: rect.top + (DY + DH / 2) * rect.height / CH };
      },
      freeze: function (v) { S.frozen = (v !== false); },
      clearTimers: function () { S.timers = []; },
      lastBanner: function () { return els && els.banner ? els.banner.textContent : ''; }
    };
  }
})();
