/* 동구 아케이드 — 게임 26: 🎴 동구 맞고 (한게임 신맞고 스타일 정통 2인 고스톱) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };
  var TEST_HOOK = (typeof window !== 'undefined' && window.__MG_TEST_HOOK__ === true);

  /* ── 전용 스타일 주입 (style.css 충돌 방지) ─────────────────────── */
  (function injectStyle() {
    if (document.getElementById('mg-style')) return;
    var st = document.createElement('style');
    st.id = 'mg-style';
    st.textContent = [
      '.theme-matgo{background:radial-gradient(circle at 50% 42%, #2f9e6a 0%, #14603f 46%, #082a22 100%)}',
      '.mg-root{width:100%;display:flex;flex-direction:column;align-items:center;gap:12px}',
      '.mg-stage-wrap{position:relative;width:100%;max-width:760px;aspect-ratio:760/940;border-radius:16px;overflow:hidden;',
      '  border:4px solid #0c2b22;box-shadow:0 0 0 2px rgba(255,215,120,.35),0 16px 34px rgba(0,0,0,.5);background:#0b2a20;touch-action:none}',
      '.mg-canvas{width:100%;height:100%;display:block;touch-action:none;cursor:pointer}',
      '.mg-stage-wrap .mg-banner{top:24%;font-size:clamp(22px,4.6vw,42px);letter-spacing:.04em;',
      '  text-shadow:0 2px 0 rgba(6,20,14,.95),0 0 16px rgba(6,20,14,.9),0 0 26px rgba(255,220,90,.9)}',
      '.mg-banner.hot{color:#fff3a8;text-shadow:0 2px 0 rgba(60,20,0,.9),0 0 14px rgba(60,20,0,.9),0 0 26px rgba(255,150,30,.95)}',
      '.mg-banner.bad{color:#ffd6dd;text-shadow:0 2px 0 rgba(40,0,8,.9),0 0 14px rgba(40,0,8,.9),0 0 26px rgba(255,60,90,.95)}',
      '.mg-banner.boom{color:#fff;text-shadow:0 2px 0 rgba(60,10,0,.9),0 0 26px rgba(255,120,20,1);font-size:clamp(26px,5.4vw,50px)}',
      '.mg-banner.shake{color:#d8f6ff;text-shadow:0 2px 0 rgba(0,20,40,.9),0 0 26px rgba(60,190,255,.95)}',
      '.mg-banner.bonus{color:#ffe9a8;font-size:clamp(18px,3.6vw,32px)}',
      '.mg-banner.go{color:#b8ffdf;text-shadow:0 2px 0 rgba(0,30,20,.9),0 0 26px rgba(52,245,165,.95)}',
      '.mg-banner.bad2{color:#ffe0e6;text-shadow:0 2px 0 rgba(40,0,8,.9),0 0 26px rgba(255,90,120,.95)}',
      '.mg-stage-wrap.mg-shake{animation:mgShake .32s linear}',
      '@keyframes mgShake{0%,100%{transform:translate(0,0)}20%{transform:translate(-5px,3px)}40%{transform:translate(5px,-3px)}60%{transform:translate(-4px,-2px)}80%{transform:translate(4px,2px)}}',
      '.mg-modal{position:absolute;inset:0;z-index:14;display:none;align-items:center;justify-content:center;padding:14px;',
      '  background:rgba(4,10,8,.78);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px)}',
      '.mg-modal.show{display:flex;animation:fadeIn .16s ease}',
      '.mg-modal-card{width:min(100%,430px);background:linear-gradient(180deg,#16233f 0%,#0e1730 100%);border:2px solid #ffd66b;border-radius:16px;',
      '  padding:16px 16px 14px;text-align:center;color:#fff;box-shadow:0 10px 30px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.15)}',
      '.mg-modal-card h3{margin:0 0 6px;font-size:clamp(19px,3.4vw,24px);font-weight:900;color:#ffe27a;letter-spacing:-.02em}',
      '.mg-modal-card p{margin:0 0 8px;font-size:13px;color:#d5defa;line-height:1.55}',
      '.mg-modal-card .mg-gohint{font-size:11.5px;color:#a9b8e0}',
      '.mg-modal-card .ov-actions{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:10px}',
      '.mg-modal-card .btn{min-height:44px}',
      '.mg-result{z-index:15}',
      '.mg-result .mg-ovscore{font-family:var(--mono);font-size:clamp(20px,4.2vw,32px);font-weight:900;color:#ffe27a;margin:2px 0 6px;text-shadow:0 0 14px rgba(255,200,61,.55)}',
      '.mg-break{display:flex;flex-wrap:wrap;gap:5px;justify-content:center;margin:4px 0 8px}',
      '.mg-break span{display:inline-block;padding:3px 8px;border-radius:999px;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.22);',
      '  font-size:11.5px;font-weight:800;color:#eef3ff}',
      '.mg-break span.x2{background:rgba(255,92,122,.24);border-color:rgba(255,120,150,.6);color:#ffd9e2}',
      '.mg-break span.go{background:rgba(52,245,165,.2);border-color:rgba(52,245,165,.55);color:#c8ffe6}',
      '.mg-result p.mg-ovmoney{font-size:13px;margin:0 0 8px;color:#cfe0ff}',
      '.mg-controls{width:100%;max-width:760px;display:flex;flex-direction:column;gap:8px}',
      '.mg-group{display:flex;flex-direction:column;gap:6px}',
      '.mg-lbl{font-size:11.5px;font-weight:800;color:#9fb3e6;letter-spacing:.04em}',
      '.mg-diff{display:flex;gap:6px}',
      '.mg-diff .btn{flex:1 1 0;min-height:42px;font-size:13px}',
      '.mg-diff .mg-dif.is-active{background:linear-gradient(180deg,#ffe88f 0%,#ffc83d 48%,#ff9f1c 100%);border-color:#fff0c0;color:#1c1226}',
      '.mg-diffinfo{font-size:11.5px;color:#b9c6ee}',
      '.mg-scorebox{padding:8px 10px;border-radius:11px;background:rgba(9,15,45,.55);border:1.5px solid rgba(140,170,255,.3);',
      '  font-size:12px;color:#e6edff;line-height:1.55;word-break:keep-all}',
      '.mg-scorebox b{color:#ffe27a}',
      '.mg-rule{padding:8px 10px;border-radius:11px;background:rgba(9,15,45,.55);border:1.5px solid rgba(140,170,255,.3);',
      '  font-size:11.5px;color:#cdd9ff;line-height:1.65;word-break:keep-all}',
      '.mg-rule b{color:#ffe27a}',
      '.mg-actions{display:flex;gap:6px}',
      '.mg-actions .btn{flex:1 1 auto;min-height:44px;font-size:13px}',
      '.mg-hint{margin:0;font-size:12.5px;color:#d5defa;text-align:center;line-height:1.65;max-width:760px}',
      '.mg-hint b{color:#ffe27a}',
      '@media (max-width:680px){',
      '  body.in-game #game-view:has(.mg-root) .hud .pill{padding:3px 7px}',
      '  body.in-game #game-view:has(.mg-root) .hud .pill .val{font-size:14px}',
      '  .mg-hint{font-size:11.5px;line-height:1.6}',
      '  .mg-rule{font-size:10.5px;padding:6px 8px}',
      '  .mg-scorebox{font-size:11px;padding:6px 8px}',
      '  .mg-modal-card{padding:12px 12px 10px}',
      '  .mg-modal-card h3{font-size:18px}',
      '  .mg-modal-card p{font-size:11.5px}',
      '  .mg-modal-card .btn{min-height:42px;font-size:12.5px;padding:8px 10px}',
      '  .mg-diff .btn{min-height:44px}',
      '}',
      '@media (min-width:860px){',
      '  body.in-game .mg-root{display:grid;grid-template-columns:minmax(0,1fr) clamp(250px,22vw,340px);',
      '    grid-template-rows:auto auto auto auto;align-content:start;align-items:start;gap:9px 14px;width:100%;max-width:none;margin:0}',
      '  body.in-game .mg-stage-wrap{grid-column:1;grid-row:1 / span 4;margin:0 auto;max-width:min(100%,calc((100dvh - 285px) * 0.8085))}',
      '  body.in-game .mg-controls{grid-column:2;grid-row:1;width:100%;max-width:none;background:rgba(9,15,45,.55);',
      '    border:2px solid rgba(140,170,255,.3);border-radius:14px;padding:9px 10px;box-shadow:inset 0 1px 0 rgba(160,200,255,.16);gap:8px}',
      '  body.in-game .mg-hint{grid-column:2;grid-row:2;max-width:none;width:100%;text-align:left;font-size:12px;line-height:1.6;',
      '    color:#dbe4ff;background:rgba(255,255,255,.06);border:1px dashed rgba(160,190,255,.4);border-radius:12px;padding:8px 10px;margin:0}',
      '  body.in-game .mg-root > #game-guide.one-line{grid-column:2;grid-row:3;max-width:none;width:100%;margin:0;padding:7px 10px;',
      '    background:rgba(9,15,45,.55);border:1.5px dashed rgba(160,190,255,.42);border-radius:12px;box-shadow:none;color:#dbe4ff;',
      '    font-size:11.5px;font-weight:800;line-height:1.5;justify-content:flex-start;text-align:left}',
      '  body.in-game #game-view:has(.mg-root){--game-w:calc((100dvh - 285px) * 0.8085 + clamp(250px,22vw,340px) + 14px)}',
      '  body.in-game.game-zoomed .mg-root > #game-guide.one-line,',
      '  body.in-game #game-view:fullscreen .mg-root > #game-guide.one-line{grid-column:2;grid-row:3;margin:0;padding:5px 9px;font-size:10.5px;justify-content:flex-start;text-align:left}',
      '  body.in-game.game-zoomed .mg-hint, body.in-game #game-view:fullscreen .mg-hint{display:none}',
      '  body.in-game.game-zoomed .mg-stage-wrap, body.in-game #game-view:fullscreen .mg-stage-wrap{max-width:min(100%,calc((100dvh - 130px) * 0.8085))}',
      '}'
    ].join('\n');
    document.head.appendChild(st);
  })();

  /* ── 상수 ───────────────────────────────────────────────────────── */
  var BEST_KEY = 'best_matgo';
  var CW = 760, CH = 940;
  var START_MONEY = 100000, REFILL_MONEY = 50000, POINT_MONEY = 100;
  var FONT = '"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",system-ui,sans-serif';
  var EMOJI_FONT = '"Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif';

  var FIELD_W = 66, FIELD_H = 94, FIELD_X0 = 95, FIELD_STEP = 72, FIELD_Y0 = 134, FIELD_ROW_H = 100, FIELD_PER_ROW = 8;
  var HAND_W = 100, HAND_H = 142, HAND_GAP = 10, HAND_Y0 = 552, HAND_ROW_H = 150, HAND_PER_ROW = 5;
  var TAKEN_W = 34, TAKEN_H = 48, TAKEN_STEP = 25;
  var AI_TAKEN_Y = 70, PLAYER_TAKEN_Y = 488;

  var MONTH_INFO = {
    1: { name: '송학', emoji: '🌲', c1: '#e8f3d6', c2: '#9fce7a', accent: '#1f7a3a' },
    2: { name: '매조', emoji: '🌸', c1: '#fde9ef', c2: '#f5a8c0', accent: '#c2265a' },
    3: { name: '벚꽃', emoji: '🌷', c1: '#fff0f4', c2: '#ffb7cd', accent: '#d6316b' },
    4: { name: '흑싸리', emoji: '🪻', c1: '#eee6fb', c2: '#b79bea', accent: '#5b32a8' },
    5: { name: '난초', emoji: '🌿', c1: '#e7f7ea', c2: '#8fd6a4', accent: '#14784a' },
    6: { name: '모란', emoji: '🌺', c1: '#ffeef0', c2: '#ff9bac', accent: '#c21e4b' },
    7: { name: '홍싸리', emoji: '🌾', c1: '#ffeef4', c2: '#ff9ec4', accent: '#c41b63' },
    8: { name: '공산', emoji: '🌕', c1: '#eef3ff', c2: '#a9bbff', accent: '#2244b8' },
    9: { name: '국화', emoji: '🌼', c1: '#fffbe0', c2: '#ffe07a', accent: '#b8860b' },
    10: { name: '단풍', emoji: '🍁', c1: '#fff0e2', c2: '#ffab6b', accent: '#c2491a' },
    11: { name: '오동', emoji: '🪷', c1: '#f3e9fb', c2: '#c79ae8', accent: '#6a2c9c' },
    12: { name: '비', emoji: '☂️', c1: '#e9f4fb', c2: '#9cc9ea', accent: '#1f5f91' }
  };
  var YEOL_EMOJI = { 2: '🐦', 4: '🐦', 5: '🌉', 6: '🦋', 7: '🐗', 8: '🐦', 9: '🍶', 10: '🦌', 12: '🐦' };
  var TYPE_ORDER = { gwang: 0, yeol: 1, tti: 2, bonus: 3, pi: 4 };
  var TAKEN_ORDER = { gwang: 0, yeol: 1, tti: 2, pi: 3, bonus: 4 };

  var DIFFS = {
    easy: { label: '초급', desc: '가끔 엉뚱한 패를 내는 초보 AI', noise: 170, shakeP: 0.15 },
    mid: { label: '중급', desc: '먹을 패를 차분히 고르는 중급 AI', noise: 55, shakeP: 0.45 },
    hard: { label: '고급', desc: '족보·고/스톱까지 노리는 고급 AI', noise: 10, shakeP: 0.72 }
  };

  /* ── 화투 48장 정의 ─────────────────────────────────────────────── */
  var RAW_DEF = [
    /* 1월 송학 */ [1, 'gwang', '1g', {}], [1, 'tti', '1t', { dan: 'hong' }], [1, 'pi', '1p1', {}], [1, 'pi', '1p2', {}],
    /* 2월 매조 */ [2, 'yeol', '2y', { godori: true }], [2, 'tti', '2t', { dan: 'hong' }], [2, 'pi', '2p1', {}], [2, 'pi', '2p2', {}],
    /* 3월 벚꽃 */ [3, 'gwang', '3g', {}], [3, 'tti', '3t', { dan: 'hong' }], [3, 'pi', '3p1', {}], [3, 'pi', '3p2', {}],
    /* 4월 흑싸리 */ [4, 'yeol', '4y', { godori: true }], [4, 'tti', '4t', { dan: 'cho' }], [4, 'pi', '4p1', {}], [4, 'pi', '4p2', {}],
    /* 5월 난초 */ [5, 'yeol', '5y', {}], [5, 'tti', '5t', { dan: 'cho' }], [5, 'pi', '5p1', {}], [5, 'pi', '5p2', {}],
    /* 6월 모란 */ [6, 'yeol', '6y', {}], [6, 'tti', '6t', { dan: 'cheong' }], [6, 'pi', '6p1', {}], [6, 'pi', '6p2', {}],
    /* 7월 홍싸리 */ [7, 'yeol', '7y', {}], [7, 'tti', '7t', { dan: 'cho' }], [7, 'pi', '7p1', {}], [7, 'pi', '7p2', {}],
    /* 8월 공산 */ [8, 'gwang', '8g', {}], [8, 'yeol', '8y', { godori: true }], [8, 'pi', '8p1', {}], [8, 'pi', '8p2', {}],
    /* 9월 국화 */ [9, 'yeol', '9y', { kukjin: true }], [9, 'tti', '9t', { dan: 'cheong' }], [9, 'pi', '9p1', {}], [9, 'pi', '9p2', {}],
    /* 10월 단풍 */ [10, 'yeol', '10y', {}], [10, 'tti', '10t', { dan: 'cheong' }], [10, 'pi', '10p1', {}], [10, 'pi', '10p2', {}],
    /* 11월 오동 */ [11, 'gwang', '11g', {}], [11, 'bonus', '11b', {}], [11, 'pi', '11p1', {}], [11, 'pi', '11p2', {}],
    /* 12월 비 */ [12, 'gwang', '12g', { bigwang: true }], [12, 'yeol', '12y', {}], [12, 'tti', '12t', { dan: null }], [12, 'bonus', '12b', {}]
  ];
  var DECK_DEF = RAW_DEF.map(function (r) {
    var card = { id: r[2], m: r[0], t: r[1], dan: r[3].dan || null, godori: !!r[3].godori, kukjin: !!r[3].kukjin, bi: !!r[3].bigwang };
    card.name = MONTH_INFO[card.m].name;
    return card;
  });
  var CARD_BY_ID = {};
  DECK_DEF.forEach(function (c) { CARD_BY_ID[c.id] = c; });

  function cardFromSpec(spec) {
    if (typeof spec === 'string') {
      var c = CARD_BY_ID[spec];
      if (!c) throw new Error('unknown card id ' + spec);
      return c;
    }
    return spec;
  }
  function cardsFromSpecs(arr) { return (arr || []).map(cardFromSpec); }
  function buildDeck() { return DECK_DEF.slice(); }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function cmpField(a, b) {
    return (a.m - b.m) || (TYPE_ORDER[a.t] - TYPE_ORDER[b.t]) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  }
  function cmpTaken(a, b) {
    return (TAKEN_ORDER[a.t] - TAKEN_ORDER[b.t]) || (a.m - b.m) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  }

  /* ── 점수 계산 ─────────────────────────────────────────────────── */
  function evalVariant(cards, kukjinAsPi) {
    var gwang = 0, bi = false, yeol = 0, godoriN = 0, tti = 0, pi = 0;
    var dans = { hong: 0, cheong: 0, cho: 0 };
    var hasKukjin = false;
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      if (c.t === 'gwang') { gwang++; if (c.m === 12) bi = true; }
      else if (c.t === 'yeol') {
        if (c.kukjin) {
          hasKukjin = true;
          if (kukjinAsPi) { pi += 2; continue; }
        }
        yeol++;
        if (c.godori) godoriN++;
      } else if (c.t === 'tti') {
        tti++;
        if (c.dan) dans[c.dan]++;
      } else if (c.t === 'pi') pi += 1;
      else if (c.t === 'bonus') pi += 2;
    }
    var gwangPts = 0;
    if (gwang === 5) gwangPts = 15;
    else if (gwang === 4) gwangPts = 4;
    else if (gwang === 3) gwangPts = bi ? 2 : 3;
    var yeolPts = yeol >= 5 ? (yeol - 4) : 0;
    var godoriPts = godoriN >= 3 ? 5 : 0;
    var ttiPts = tti >= 5 ? (tti - 4) : 0;
    var danPts = 0, danNames = [];
    if (dans.hong >= 3) { danPts += 3; danNames.push('홍단'); }
    if (dans.cheong >= 3) { danPts += 3; danNames.push('청단'); }
    if (dans.cho >= 3) { danPts += 3; danNames.push('초단'); }
    var piPts = pi >= 10 ? (pi - 9) : 0;
    var total = gwangPts + yeolPts + godoriPts + ttiPts + danPts + piPts;
    return {
      gwang: gwang, bi: bi, yeol: yeol, godoriN: godoriN, tti: tti, pi: pi,
      gwangPts: gwangPts, yeolPts: yeolPts, godoriPts: godoriPts, ttiPts: ttiPts, danPts: danPts, danNames: danNames, piPts: piPts,
      total: total, kukjinAsPi: !!kukjinAsPi, hasKukjin: hasKukjin
    };
  }

  function computeScore(cards) {
    var A = evalVariant(cards, false);
    var B = evalVariant(cards, true);
    var pick = (A.hasKukjin && B.total > A.total) ? B : A;
    var items = [];
    if (pick.gwangPts) {
      if (pick.gwang === 5) items.push('오광 15점');
      else if (pick.gwang === 4) items.push('4광 4점');
      else items.push(pick.bi ? '비광 3광 2점' : '3광 3점');
    }
    if (pick.yeolPts) items.push('열끗 ' + pick.yeol + '장 ' + pick.yeolPts + '점');
    if (pick.godoriPts) items.push('고도리 +5점');
    if (pick.ttiPts) items.push('띠 ' + pick.tti + '장 ' + pick.ttiPts + '점');
    for (var i = 0; i < pick.danNames.length; i++) items.push(pick.danNames[i] + ' +3점');
    if (pick.piPts) items.push('피 ' + pick.pi + '장 ' + pick.piPts + '점');
    pick.items = items;
    return pick;
  }

  /* ── 게임 상태 ─────────────────────────────────────────────────── */
  function loadRecord() {
    var rec = Arcade.storage.get(BEST_KEY, null);
    if (!rec || typeof rec !== 'object') rec = { money: START_MONEY, best: 0, w: 0, l: 0 };
    rec.money = Number(rec.money); if (!isFinite(rec.money) || rec.money < 0) rec.money = START_MONEY;
    rec.best = Number(rec.best) || 0; rec.w = Number(rec.w) || 0; rec.l = Number(rec.l) || 0;
    return rec;
  }
  function saveRecord() {
    try { Arcade.storage.set(BEST_KEY, { money: S.rec.money, best: S.rec.best, w: S.rec.w, l: S.rec.l }); } catch (e) {}
  }

  var S = {
    phase: 'idle',           /* idle | player | ai | go | shake | over */
    difficulty: 'mid',
    deck: [], field: [], hands: [[], []], taken: [[], []],
    ppeok: {},               /* month -> player who made the 뻑 stack */
    go: [0, 0], goScore: [-1, -1],
    shake: 0, carryMult: 1, round: 0,
    starter: 0, turn: 0,
    busy: false, over: false,
    hoverIdx: -1, pendingShakeIdx: -1,
    frozen: false,
    events: [],
    lastSettle: null, lastWinner: -1,
    nextStarter: 0, nextCarry: 1,
    rec: { money: START_MONEY, best: 0, w: 0, l: 0 },
    destroyed: false
  };

  var destroyed = false;
  var rafId = 0;
  var timers = [];
  var bannerQ = [], bannerBusy = false, bannerTimer = 0;
  var guardUntil = 0;      /* 모달이 열린 직후 같은 탭의 합성 click 이 버튼을 누르지 않게 */
  var lastCanvasDownAt = 0;
  function armGuard() { guardUntil = Date.now() + 380; }
  function guarded(fn) {
    return function (e) {
      if (Date.now() - lastCanvasDownAt < 300) { if (e && e.preventDefault) e.preventDefault(); if (e && e.stopPropagation) e.stopPropagation(); return; }
      fn(e);
    };
  }
  var ac = null;           /* AbortController */
  var canvas = null, ctx = null;

  function later(fn, ms) {
    var id = setTimeout(function () {
      var k = timers.indexOf(id); if (k >= 0) timers.splice(k, 1);
      if (destroyed) return;
      try { fn(); } catch (e) { if (window.console) console.error(e); }
    }, TEST_HOOK ? Math.min(ms, 40) : ms);
    timers.push(id);
    return id;
  }
  function clearTimers() {
    for (var i = 0; i < timers.length; i++) clearTimeout(timers[i]);
    timers = [];
    if (bannerTimer) { clearTimeout(bannerTimer); bannerTimer = 0; }
    bannerQ = []; bannerBusy = false;
  }
  function addEvent(type, p, data) {
    S.events.push({ t: type, p: p, d: data, at: Date.now() });
    if (S.events.length > 80) S.events.shift();
  }
  function hasEvent(type, since) {
    for (var i = S.events.length - 1; i >= 0; i--) {
      if (since != null && i < since) break;
      if (S.events[i].t === type) return true;
    }
    return false;
  }

  function liveScore(p) {
    var b = computeScore(S.taken[p]);
    var s = b.total + S.go[p];
    if (S.go[p] >= 3) s *= Math.pow(2, S.go[p] - 2);
    return s;
  }
  function goMultOf(n) { return n >= 3 ? Math.pow(2, n - 2) : 1; }

  function computeSettleInfo(winner) {
    var loser = 1 - winner;
    var b = computeScore(S.taken[winner]);
    var lb = computeScore(S.taken[loser]);
    var goBonus = S.go[winner];
    var goMult = goMultOf(S.go[winner]);
    var shakeMult = Math.pow(2, S.shake);
    var meongtta = b.yeol >= 7;
    var meongMult = meongtta ? 2 : 1;
    var park = [];
    if (b.gwangPts > 0 && lb.gwang === 0) park.push({ name: '광박', mult: 2 });
    if (b.piPts > 0 && lb.pi <= 7) park.push({ name: '피박', mult: 2 });
    if (S.go[loser] > 0) park.push({ name: '고박', mult: 2 });
    if (meongtta && lb.yeol === 0) park.push({ name: '멍박', mult: 2 });
    var parkMult = 1;
    for (var i = 0; i < park.length; i++) parkMult *= park[i].mult;
    var carry = S.carryMult || 1;
    var subtotal = b.total + goBonus;
    var finalScore = subtotal * goMult * shakeMult * meongMult * parkMult * carry;
    var mults = [];
    if (goMult > 1) mults.push({ name: S.go[winner] + '고', mult: goMult });
    if (shakeMult > 1) mults.push({ name: '흔들기·폭탄', mult: shakeMult });
    if (meongMult > 1) mults.push({ name: '멍따(열끗 7장~)', mult: meongMult });
    for (var k = 0; k < park.length; k++) mults.push({ name: park[k].name, mult: park[k].mult });
    if (carry > 1) mults.push({ name: '나가리 이월', mult: carry });
    return {
      winner: winner, loser: loser, base: b, loserBase: lb, goBonus: goBonus, goMult: goMult,
      shakeMult: shakeMult, meongtta: meongtta, meongMult: meongMult, park: park, parkMult: parkMult,
      carry: carry, subtotal: subtotal, finalScore: finalScore, mults: mults
    };
  }

  /* ── 플레이 코어 ───────────────────────────────────────────────── */
  function isTurnPhase(p) { return S.phase === (p === 0 ? 'player' : 'ai'); }

  function sortField() { S.field.sort(cmpField); }
  function removeFromField(cards) {
    for (var i = 0; i < cards.length; i++) {
      var k = S.field.indexOf(cards[i]);
      if (k >= 0) S.field.splice(k, 1);
    }
  }
  function undoTake(p, cards) {
    for (var i = 0; i < cards.length; i++) {
      var k = S.taken[p].indexOf(cards[i]);
      if (k >= 0) S.taken[p].splice(k, 1);
    }
  }
  function takeCards(p, cards, evtType) {
    for (var i = 0; i < cards.length; i++) S.taken[p].push(cards[i]);
    if (evtType) addEvent(evtType, p, cards.map(function (c) { return c.id; }));
  }
  function stealPi(from, to, n, reason) {
    var stolen = [];
    for (var k = 0; k < n; k++) {
      var arr = S.taken[from], idx = -1, i;
      for (i = 0; i < arr.length; i++) { if (arr[i].t === 'pi') { idx = i; break; } }
      if (idx < 0) { for (i = 0; i < arr.length; i++) { if (arr[i].t === 'bonus') { idx = i; break; } } }
      if (idx < 0) break;
      var c = arr.splice(idx, 1)[0];
      S.taken[to].push(c);
      stolen.push(c);
    }
    if (stolen.length) addEvent('steal', to, { from: from, n: stolen.length, reason: reason, cards: stolen.map(function (c) { return c.id; }) });
    return stolen;
  }

  /* 한 장 내기 — handIdx 패를 내고 덱 뒤집기까지 한 차례 진행 */
  function playHand(p, idx, opts) {
    opts = opts || {};
    if (S.over || S.busy || !isTurnPhase(p)) return false;
    var hand = S.hands[p];
    if (idx < 0 || idx >= hand.length) return false;
    var card = hand[idx];

    /* 보너스피: 차례를 소모하지 않고 먹은 뒤 덱에서 한 장 보충 */
    if (card.t === 'bonus') {
      hand.splice(idx, 1);
      S.taken[p].push(card);
      addEvent('bonus', p, card.id);
      showBanner(p === 0 ? '보너스피 +2!' : 'AI 보너스피 +2', 'bonus');
      SND.play('pickup');
      if (S.deck.length) hand.push(S.deck.pop());
      updateAll();
      if (hand.length === 0 && S.deck.length === 0 && S.hands[0].length === 0 && S.hands[1].length === 0) { finishTurn(p); }
      return true;
    }

    S.busy = true;
    S.hoverIdx = -1;
    hand.splice(idx, 1);
    S.lastPlay = card;
    addEvent('play', p, card.id);
    SND.play('place');

    var sameOnField = S.field.filter(function (c) { return c.m === card.m; });
    var handSame = 0;
    for (var i = 0; i < hand.length; i++) if (hand[i].m === card.m) handSame++;
    var holdCount = handSame + 1;

    /* 💣 폭탄: 같은 달 3장 보유 + 바닥에 4번째 1장 → 3장 동시에 내고 4장 획득 */
    if (holdCount >= 3 && sameOnField.length === 1) {
      var extras = [];
      for (var hi = 0; hi < hand.length && extras.length < 2; hi++) {
        if (hand[hi].m === card.m) { extras.push(hand[hi]); }
      }
      for (var ei = 0; ei < extras.length; ei++) {
        var k = hand.indexOf(extras[ei]);
        if (k >= 0) hand.splice(k, 1);
      }
      var four = [sameOnField[0], card].concat(extras);
      removeFromField([sameOnField[0]]);
      takeCards(p, four, '폭탄');
      addEvent('폭탄', p, { month: card.m, cards: four.map(function (c) { return c.id; }) });
      S.shake++;
      showBanner('💣 폭탄! ×2', 'boom');
      SND.play('boom');
      shakeScreen();
      if (hand.length > 0) stealPi(1 - p, p, 1, '폭탄');
      updateAll();
      flipDeck(p, { played: card, mode: 'afterBomb' });
      return true;
    }

    /* 🫨 흔들기: 바닥에 없는 달 3장 보유 + 선언 */
    if (opts.shake && sameOnField.length === 0 && holdCount >= 3) {
      S.shake++;
      addEvent('흔들기', p, card.m);
      showBanner('🫨 흔들기! ×2', 'shake');
      SND.play('alert');
    }

    if (sameOnField.length === 0) {
      S.field.push(card);
      sortField();
      addEvent('toField', p, card.id);
      updateAll();
      flipDeck(p, { played: card, mode: 'open' });
      return true;
    }
    if (sameOnField.length === 1) {
      var fcard = sameOnField[0];
      removeFromField([fcard]);
      takeCards(p, [card, fcard], 'take');
      SND.play('capture');
      updateAll();
      flipDeck(p, { played: card, mode: 'matched1', takenPair: [card, fcard] });
      return true;
    }
    if (sameOnField.length === 2) {
      var pair2 = sameOnField.slice(0, 2);
      removeFromField(pair2);
      SND.play('capture');
      updateAll();
      flipDeck(p, { played: card, mode: 'matched2', pending3: [card].concat(pair2) });
      return true;
    }
    /* 바닥에 3장(뻑 스택) + 내 4번째 패 */
    var three = sameOnField.slice(0, 3);
    removeFromField(three);
    var four2 = [card].concat(three);
    takeCards(p, four2, 'take');
    SND.play('capture');
    var ppeokOwner = S.ppeok[card.m];
    if (ppeokOwner === p) {
      addEvent('자뻑', p, card.m);
      showBanner('자뻑! 피 2장!', 'hot');
      SND.play('special');
      if (hand.length > 0) stealPi(1 - p, p, 2, '자뻑');
    } else {
      addEvent('뻑먹기', p, card.m);
      showBanner('뻑 먹기! 피 1장', 'hot');
      SND.play('snap');
      if (hand.length > 0) stealPi(1 - p, p, 1, '뻑먹기');
    }
    delete S.ppeok[card.m];
    updateAll();
    flipDeck(p, { played: card, mode: 'afterTake4' });
    return true;
  }

  /* 덱 뒤집기 */
  function flipDeck(p, ctxObj) {
    if (S.deck.length === 0) { resolveEndOfTurn(p, ctxObj); return; }
    var f = S.deck.pop();
    S.lastFlip = f;
    addEvent('flip', p, f.id);
    SND.play('open');

    /* 보너스피: 먹고 한 장 더 뒤집기 */
    if (f.t === 'bonus') {
      S.taken[p].push(f);
      addEvent('bonus', p, f.id);
      showBanner(p === 0 ? '보너스피 +2!' : 'AI 보너스피 +2', 'bonus');
      SND.play('pickup');
      updateAll();
      flipDeck(p, ctxObj);
      return;
    }

    var mode = ctxObj.mode;
    var lastOne = S.hands[p].length === 0;

    /* 쪽: 바닥에 없어 낸 패 + 뒤집은 패가 같은 달 */
    if (mode === 'open' && f.m === ctxObj.played.m) {
      removeFromField([ctxObj.played]);
      takeCards(p, [ctxObj.played, f], '쪽');
      showBanner('쪽! 피 1장', 'hot');
      SND.play('snap'); SND.play('hit');
      if (!lastOne) stealPi(1 - p, p, 1, '쪽');
      updateAll();
      resolveEndOfTurn(p, ctxObj);
      return;
    }

    /* 뻑: 바닥 1장과 맞춰 먹었는데 뒤집은 패도 같은 달 → 3장 모두 바닥 (마지막 패 제외) */
    if (mode === 'matched1' && f.m === ctxObj.played.m) {
      if (!lastOne) {
        undoTake(p, ctxObj.takenPair);
        removeFromField([ctxObj.played]);
        S.field.push(ctxObj.played, ctxObj.takenPair[1], f);
        sortField();
        S.ppeok[f.m] = p;
        addEvent('뻑', p, f.m);
        showBanner('뻑! 세 장 쌓임', 'bad');
        SND.play('wrong'); SND.play('snap');
        updateAll();
        resolveEndOfTurn(p, ctxObj);
        return;
      }
      /* 마지막 패: 뻑 없이 그냥 먹음 */
      takeCards(p, [f], 'take');
      updateAll();
      resolveEndOfTurn(p, ctxObj);
      return;
    }

    /* 따닥: 바닥 2장 + 낸 패 + 뒤집은 패 같은 달 → 4장 획득 */
    if (mode === 'matched2' && f.m === ctxObj.played.m) {
      takeCards(p, ctxObj.pending3.concat([f]), '따닥');
      showBanner('따닥! 피 1장', 'hot');
      SND.play('snap'); SND.play('combo');
      if (!lastOne) stealPi(1 - p, p, 1, '따닥');
      updateAll();
      resolveEndOfTurn(p, ctxObj);
      return;
    }
    if (mode === 'matched2') {
      takeCards(p, ctxObj.pending3, 'take');
      ctxObj.mode = 'afterTake3';
    }

    /* 일반 뒤집기 매칭 */
    var sf = S.field.filter(function (c) { return c.m === f.m; });
    if (sf.length >= 1) {
      removeFromField(sf);
      takeCards(p, [f].concat(sf), 'take');
      SND.play('capture');
      updateAll();
      if (sf.length === 3) {
        var owner = S.ppeok[f.m];
        if (owner === p) {
          addEvent('자뻑', p, f.m);
          showBanner('자뻑! 피 2장!', 'hot');
          SND.play('special');
          if (!lastOne) stealPi(1 - p, p, 2, '자뻑');
        } else {
          addEvent('뻑먹기', p, f.m);
          showBanner('뻑 먹기! 피 1장', 'hot');
          SND.play('snap');
          if (!lastOne) stealPi(1 - p, p, 1, '뻑먹기');
        }
        delete S.ppeok[f.m];
      }
    } else {
      S.field.push(f);
      sortField();
      addEvent('toField', p, f.id);
      updateAll();
    }
    resolveEndOfTurn(p, ctxObj);
  }

  function resolveEndOfTurn(p, ctxObj) {
    sortField();
    /* 쓸: 한 차례 끝에 바닥이 텅 빔 (마지막 패 제외) */
    if (S.field.length === 0 && S.hands[p].length > 0) {
      addEvent('쓸', p);
      showBanner('쓸! 바닥 싹쓸이', 'hot');
      SND.play('clear');
      stealPi(1 - p, p, 1, '쓸');
    }
    updateAll();
    finishTurn(p);
  }

  function finishTurn(p) {
    updateAll();
    var sc = liveScore(p);
    if (sc >= 7 && sc > S.goScore[p] && S.hands[p].length > 0) {
      if (p === 0) {
        S.phase = 'go';
        S.busy = false;
        showGoModal();
        return;
      }
      if (aiWantGo()) { doGo(1); return; }
      stopRound(1);
      return;
    }
    if (S.hands[0].length === 0 && S.hands[1].length === 0 && S.deck.length === 0) { roundExhausted(); return; }
    advanceTurn(p);
  }

  function doGo(p) {
    S.go[p] += 1;
    S.goScore[p] = liveScore(p);
    addEvent('go', p, S.go[p]);
    showBanner(p === 0 ? ('고! ' + S.go[p] + '고') : ('AI 고! ' + S.go[p] + '고'), 'go');
    SND.play(p === 0 ? 'score' : 'alert');
    updateAll();
    if (S.hands[0].length === 0 && S.hands[1].length === 0 && S.deck.length === 0) { roundExhausted(); return; }
    advanceTurn(p);
  }

  function advanceTurn(p) {
    var nxt = 1 - p;
    S.turn = nxt;
    S.hoverIdx = -1;
    if (S.hands[0].length === 0 && S.hands[1].length === 0 && S.deck.length === 0) { roundExhausted(); return; }
    if (nxt === 1) {
      S.phase = 'ai';
      S.busy = true;
      updateAll();
      if (!S.frozen) later(aiTurn, 520 + Math.random() * 380);
    } else {
      S.phase = 'player';
      if (S.hands[0].length === 0 && S.deck.length > 0) {
        S.busy = true;
        updateAll();
        later(function () { if (!S.over && !S.destroyed && S.phase === 'player' && S.busy) emptyHandFlip(0); }, 600);
        return;
      }
      S.busy = false;
      updateAll();
    }
  }

  /* 손패가 빈 플레이어의 차례: 덱만 뒤집는다 */
  function emptyHandFlip(p) {
    S.busy = true;
    flipDeck(p, { played: null, mode: 'afterBomb' });
  }

  /* ── AI ───────────────────────────────────────────────────────── */
  function cardWorth(card) {
    if (card.t === 'gwang') return card.m === 12 ? 75 : 115;
    if (card.t === 'yeol') return card.godori ? 105 : (card.kukjin ? 100 : 72);
    if (card.t === 'tti') return card.dan ? 78 : 55;
    if (card.t === 'bonus') return 90;
    return 22;
  }

  function aiChoose() {
    var hand = S.hands[1], field = S.field;
    var diff = DIFFS[S.difficulty] || DIFFS.mid;
    var best = null;
    /* 보너스피는 바로 먹는다(차례 유지) */
    for (var bi = 0; bi < hand.length; bi++) if (hand[bi].t === 'bonus') return { idx: bi, shake: false };
    for (var i = 0; i < hand.length; i++) {
      var c = hand[i];
      var same = field.filter(function (f) { return f.m === c.m; });
      var handSame = 0;
      for (var j = 0; j < hand.length; j++) if (hand[j].m === c.m) handSame++;
      var sc = 0;
      if (same.length === 1 && handSame >= 3) {
        sc = 1000 + cardWorth(c) + cardWorth(same[0]);       /* 폭탄 */
      } else if (same.length >= 1) {
        var take = 0;
        for (var t = 0; t < same.length; t++) take += cardWorth(same[t]);
        sc = 240 + cardWorth(c) + take * 1.25;
        if (same.length === 2) sc += 90;
        if (same.length === 3) sc += 30;
        if (c.dan) {
          var myDan = 0;
          for (var d = 0; d < S.taken[1].length; d++) if (S.taken[1][d].dan === c.dan) myDan++;
          if (myDan === 2) sc += 70;
        }
        if (c.godori) {
          var myG = 0;
          for (var g = 0; g < S.taken[1].length; g++) if (S.taken[1][g].godori) myG++;
          if (myG === 2) sc += 90;
        }
      } else {
        sc = 40 - cardWorth(c) * 0.6;
        if (handSame >= 3) sc += 60;
        if (c.dan) {
          var opDan = 0;
          for (var od = 0; od < S.taken[0].length; od++) if (S.taken[0][od].dan === c.dan) opDan++;
          if (opDan >= 2) sc -= 55;
        }
        if (c.godori) {
          var opG = 0;
          for (var og = 0; og < S.taken[0].length; og++) if (S.taken[0][og].godori) opG++;
          if (opG >= 2) sc -= 65;
        }
      }
      sc += (Math.random() * 2 - 1) * diff.noise;
      if (!best || sc > best.sc) best = { idx: i, sc: sc, shake: false };
    }
    if (best) {
      var c2 = hand[best.idx];
      var sameF = 0, sameH = 0;
      for (var k = 0; k < field.length; k++) if (field[k].m === c2.m) sameF++;
      for (var k2 = 0; k2 < hand.length; k2++) if (hand[k2].m === c2.m) sameH++;
      if (c2.t !== 'bonus' && sameF === 0 && sameH >= 3 && Math.random() < diff.shakeP) best.shake = true;
    }
    return best || { idx: 0, shake: false };
  }

  function aiWantGo() {
    var s = liveScore(1);
    var handN = S.hands[1].length;
    var potential = 0;
    for (var i = 0; i < S.hands[1].length; i++) {
      var c = S.hands[1][i];
      for (var j = 0; j < S.field.length; j++) {
        if (S.field[j].m === c.m) { potential += cardWorth(c); break; }
      }
    }
    var diff = S.difficulty;
    if (diff === 'easy') {
      if (handN <= 2) return false;
      if (s <= 8) return Math.random() < 0.35;
      return false;
    }
    if (diff === 'mid') {
      if (handN <= 2) return false;
      if (s >= 11) return false;
      if (s <= 8) return Math.random() < 0.65;
      if (s <= 10) return Math.random() < 0.4 || potential > 260;
      return false;
    }
    if (handN <= 1) return false;
    if (s >= 13) return false;
    if (s <= 7) return true;
    if (s <= 10) return potential > 180 || Math.random() < 0.6;
    if (s <= 12) return potential > 320 && Math.random() < 0.5;
    return false;
  }

  function aiTurn() {
    if (destroyed || S.over || S.frozen) return;
    if (S.phase !== 'ai') return;
    if (S.hands[1].length === 0) {
      if (S.deck.length === 0) { roundExhausted(); return; }
      emptyHandFlip(1);
      return;
    }
    var ch = aiChoose();
    S.busy = false;
    var card = S.hands[1][ch.idx];
    playHand(1, ch.idx, { shake: !!ch.shake });
    if (card && card.t === 'bonus' && S.phase === 'ai' && !S.over) {
      later(aiTurn, 420);
    }
  }

  /* ── 판 시작·정산·결과 ──────────────────────────────────────────── */
  function dealRound() {
    var tries = 0, d;
    for (tries = 0; tries < 40; tries++) {
      d = shuffle(buildDeck());
      S.hands[0] = d.splice(0, 10);
      S.hands[1] = d.splice(0, 10);
      S.field = d.splice(0, 8);
      S.deck = d;                     /* 덱 맨 위 = pop() */
      var cnt = {}, bad = false;
      for (var i = 0; i < S.field.length; i++) {
        cnt[S.field[i].m] = (cnt[S.field[i].m] || 0) + 1;
        if (cnt[S.field[i].m] >= 4) { bad = true; break; }
      }
      if (!bad) break;
    }
    /* 바닥에 보너스피가 깔리면 선이 가져가고 덱에서 한 장 채움 (보충 패가 또 보너스면 반복) */
    var st = S.starter;
    for (var guard = 0; guard < 6; guard++) {
      var found = false;
      for (var k = S.field.length - 1; k >= 0; k--) {
        if (S.field[k].t === 'bonus') {
          var bc = S.field.splice(k, 1)[0];
          S.taken[st].push(bc);
          addEvent('bonus', st, bc.id);
          found = true;
        }
      }
      while (S.field.length < 8 && S.deck.length) S.field.push(S.deck.pop());
      if (!found) break;
    }
    sortField();
  }

  function startRound(starter) {
    clearTimers();
    if (starter != null) S.starter = starter;
    S.round += 1;
    S.go = [0, 0]; S.goScore = [-1, -1];
    S.shake = 0; S.ppeok = {};
    S.taken = [[], []]; S.field = []; S.deck = []; S.hands = [[], []];
    S.over = false; S.busy = false;
    S.hoverIdx = -1; S.pendingShakeIdx = -1;
    S.lastSettle = null;
    hideModals(); hideOverlay();
    dealRound();
    S.turn = S.starter;
    if (S.starter === 1) {
      S.phase = 'ai'; S.busy = true;
      updateAll();
      if (!S.frozen) later(aiTurn, 760);
    } else {
      S.phase = 'player'; S.busy = false;
      updateAll();
    }
  }

  function roundExhausted() {
    if (S.over) return;
    var s0 = liveScore(0), s1 = liveScore(1);
    if (s0 >= 7 || s1 >= 7) {
      if (s0 === s1) { nagari(); return; }
      stopRound(s0 > s1 ? 0 : 1);
    } else {
      nagari();
    }
  }

  function nagari() {
    S.phase = 'over'; S.over = true; S.busy = false;
    clearTimers();
    S.carryMult = (S.carryMult || 1) * 2;
    S.nextStarter = S.starter;
    S.nextCarry = S.carryMult;
    addEvent('nagari', -1, S.carryMult);
    var title = $('mg-ovtitle'), sc = $('mg-ovscore'), br = $('mg-ovbreak'), nr = $('mg-newrec'), nx = $('mg-next'), mm = $('mg-ovmoney');
    if (title) title.textContent = '🌫️ 나가리';
    if (sc) sc.textContent = '다음 판은 판돈 ×2!';
    if (br) br.innerHTML = '<span>서로 7점 미달</span><span class="x2">나가리 이월 ×' + S.carryMult + '</span>';
    if (mm) mm.textContent = '다음 판은 같은 선으로 시작합니다.';
    if (nr) nr.hidden = true;
    if (nx) nx.textContent = '다음 판 ▶';
    var ov = $('mg-overlay'); if (ov) ov.classList.add('show');
    armGuard();
    updateAll();
    SND.play('alert');
  }

  function stopRound(winner) {
    if (S.over) return;
    var info = computeSettleInfo(winner);
    S.phase = 'over'; S.over = true; S.busy = false;
    clearTimers();
    var delta = info.finalScore * POINT_MONEY;
    var newRecord = false, refill = false;
    if (winner === 0) {
      S.rec.money += delta;
      S.rec.w += 1;
      if (info.finalScore > S.rec.best) { S.rec.best = info.finalScore; newRecord = true; }
    } else {
      S.rec.money -= delta;
      S.rec.l += 1;
      if (S.rec.money < 0) { S.rec.money = REFILL_MONEY; refill = true; }
    }
    saveRecord();
    S.lastSettle = { winner: winner, info: info, delta: delta, newRecord: newRecord, refill: refill };
    S.lastWinner = winner;
    S.nextStarter = winner;
    S.nextCarry = 1;
    addEvent('settle', winner, info.finalScore);

    var title = $('mg-ovtitle'), sc = $('mg-ovscore'), br = $('mg-ovbreak'), nr = $('mg-newrec'), nx = $('mg-next'), mm = $('mg-ovmoney');
    if (title) title.textContent = winner === 0 ? '🏆 이겼다!' : '😢 졌다…';
    if (sc) sc.textContent = (winner === 0 ? '+' : 'AI ') + info.finalScore + '점';
    if (mm) {
      var txt = (winner === 0 ? '+' : '-') + Arcade.fmtNumber(delta) + '냥 · 보유 ' + Arcade.fmtNumber(S.rec.money) + '냥';
      if (refill) txt += ' (파산! ' + Arcade.fmtNumber(REFILL_MONEY) + '냥으로 다시 시작)';
      mm.textContent = txt;
    }
    if (br) {
      var chips = [];
      for (var i = 0; i < info.base.items.length; i++) chips.push('<span>' + info.base.items[i] + '</span>');
      if (info.goBonus > 0) chips.push('<span class="go">고 ' + info.goBonus + '회 +' + info.goBonus + '점</span>');
      for (var m = 0; m < info.mults.length; m++) chips.push('<span class="x2">' + info.mults[m].name + ' ×' + info.mults[m].mult + '</span>');
      br.innerHTML = chips.join('') || '<span>점수 없음</span>';
    }
    if (nr) { nr.hidden = !newRecord; nr.textContent = '🏆 신기록! 최고 ' + info.finalScore + '점'; }
    if (nx) nx.textContent = '다음 판 ▶';
    var ov = $('mg-overlay'); if (ov) ov.classList.add('show');
    armGuard();
    updateAll();
    SND.play(winner === 0 ? 'fanfare' : 'lose');
  }

  function nextRound() {
    if (!S.over) return;
    hideOverlay(); hideModals();
    S.starter = S.nextStarter;
    S.carryMult = S.nextCarry || 1;
    startRound(S.starter);
  }

  function newGame() {
    hideOverlay(); hideModals();
    clearTimers();
    S.round = 0; S.carryMult = 1; S.starter = 0;
    startRound(0);
  }

  /* ── UI 핸들러 ─────────────────────────────────────────────────── */
  function $(id) { return document.getElementById(id); }
  function showBanner(text, kind) {
    bannerQ.push({ text: text, kind: kind || '' });
    if (!bannerBusy) nextBanner();
  }
  function nextBanner() {
    if (destroyed) { bannerBusy = false; return; }
    if (!bannerQ.length) { bannerBusy = false; return; }
    var b = bannerQ.shift();
    bannerBusy = true;
    var el = $('mg-banner');
    if (el) { el.textContent = b.text; el.className = 'ac-banner mg-banner show ' + b.kind; }
    bannerTimer = setTimeout(function () {
      if (destroyed) return;
      var e2 = $('mg-banner'); if (e2) e2.classList.remove('show');
      bannerTimer = setTimeout(function () {
        if (destroyed) return;
        bannerBusy = false;
        nextBanner();
      }, TEST_HOOK ? 20 : 120);
    }, TEST_HOOK ? 160 : 700);
  }
  function shakeScreen() {
    var el = document.querySelector('.mg-stage-wrap');
    if (!el) return;
    el.classList.remove('mg-shake');
    /* reflow */
    void el.offsetWidth;
    el.classList.add('mg-shake');
    setTimeout(function () { if (el) el.classList.remove('mg-shake'); }, 380);
  }
  function hideModals() {
    var a = $('mg-gomodal'); if (a) a.classList.remove('show');
    var b = $('mg-shakemodal'); if (b) b.classList.remove('show');
  }
  function hideOverlay() { var o = $('mg-overlay'); if (o) o.classList.remove('show'); }

  function showGoModal() {
    var b = computeScore(S.taken[0]);
    var live = liveScore(0);
    var scEl = $('mg-goscore');
    if (scEl) scEl.textContent = '현재 ' + live + '점' + (S.go[0] > 0 ? ' (' + S.go[0] + '고)' : '') + ' — 계속 먹을까요, 지금 멈출까요?';
    var br = $('mg-gobreak');
    if (br) {
      var chips = [];
      for (var i = 0; i < b.items.length; i++) chips.push('<span>' + b.items[i] + '</span>');
      if (S.go[0] > 0) chips.push('<span class="go">지금까지 ' + S.go[0] + '고 +' + S.go[0] + '점</span>');
      if (S.shake > 0) chips.push('<span class="x2">흔들기·폭탄 ×' + Math.pow(2, S.shake) + '</span>');
      br.innerHTML = chips.join('');
    }
    var m = $('mg-gomodal'); if (m) m.classList.add('show');
    armGuard();
    SND.play('alert');
  }
  function showShakeModal(card) {
    var txt = $('mg-shaketext');
    if (txt) txt.textContent = (card ? card.m + '월(' + MONTH_INFO[card.m].name + ') ' : '') + '같은 달 3장을 보여주고 흔들면 이 판 점수가 ×2!';
    var m = $('mg-shakemodal'); if (m) m.classList.add('show');
    armGuard();
    SND.play('select');
  }

  function onHandClick(idx) {
    if (S.phase !== 'player' || S.busy || S.over) return;
    var hand = S.hands[0];
    var card = hand[idx];
    if (!card) return;
    if (card.t === 'bonus') { SND.play('click'); playHand(0, idx, {}); return; }
    var fieldSame = 0, handSame = 0;
    for (var i = 0; i < S.field.length; i++) if (S.field[i].m === card.m) fieldSame++;
    for (var j = 0; j < hand.length; j++) if (hand[j].m === card.m) handSame++;
    if (fieldSame === 0 && handSame >= 3) {
      S.pendingShakeIdx = idx;
      S.phase = 'shake';
      showShakeModal(card);
      return;
    }
    SND.play('click');
    playHand(0, idx, {});
  }

  function decideShake(yes) {
    var m = $('mg-shakemodal'); if (m) m.classList.remove('show');
    if (S.pendingShakeIdx < 0 || S.phase !== 'shake') return;
    var idx = S.pendingShakeIdx;
    S.pendingShakeIdx = -1;
    S.phase = 'player';
    SND.play('click');
    playHand(0, idx, { shake: !!yes });
  }
  function decideGo(yes) {
    var m = $('mg-gomodal'); if (m) m.classList.remove('show');
    if (S.phase !== 'go') return;
    SND.play('click');
    if (yes) { S.phase = 'player'; doGo(0); }
    else { S.phase = 'player'; stopRound(0); }
  }

  /* ── 캔버스 렌더링 ─────────────────────────────────────────────── */
  function rr(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.lineTo(x + w - r, y);
    c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r);
    c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r);
    c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }

  function drawCardBack(c, x, y, w, h) {
    var r = Math.max(3, w * 0.1);
    c.save();
    c.shadowColor = 'rgba(0,0,0,.38)'; c.shadowBlur = Math.max(2, w * 0.14); c.shadowOffsetY = Math.max(1, h * 0.04);
    rr(c, x, y, w, h, r); c.fillStyle = '#1a2a63'; c.fill();
    c.restore();
    var g = c.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, '#27408f'); g.addColorStop(0.5, '#152451'); g.addColorStop(1, '#2c4699');
    rr(c, x + 1, y + 1, w - 2, h - 2, r); c.fillStyle = g; c.fill();
    c.strokeStyle = 'rgba(255,215,120,.9)'; c.lineWidth = Math.max(1, w * 0.035);
    rr(c, x + w * 0.09, y + h * 0.07, w * 0.82, h * 0.86, r * 0.7); c.stroke();
    c.save(); rr(c, x + 2, y + 2, w - 4, h - 4, r); c.clip();
    c.strokeStyle = 'rgba(255,255,255,.09)'; c.lineWidth = 1;
    var step = Math.max(6, w * 0.22);
    for (var d = -h; d < w + h; d += step) {
      c.beginPath(); c.moveTo(x + d, y); c.lineTo(x + d + h, y + h); c.stroke();
      c.beginPath(); c.moveTo(x + d, y); c.lineTo(x + d - h, y + h); c.stroke();
    }
    c.beginPath(); c.arc(x + w / 2, y + h / 2, w * 0.23, 0, Math.PI * 2); c.fillStyle = 'rgba(255,215,120,.95)'; c.fill();
    c.beginPath(); c.arc(x + w / 2, y + h / 2, w * 0.15, 0, Math.PI * 2); c.fillStyle = '#1a2a63'; c.fill();
    c.restore();
  }

  function drawCard(c, x, y, w, h, card, opt) {
    opt = opt || {};
    var info = MONTH_INFO[card.m];
    var r = Math.max(3, w * 0.085);
    var big = w >= 60;

    if (!opt.noShadow) {
      c.save();
      c.shadowColor = 'rgba(0,0,0,.42)'; c.shadowBlur = Math.max(2, w * 0.16); c.shadowOffsetY = Math.max(1.5, h * 0.04);
      rr(c, x, y, w, h, r); c.fillStyle = '#f8f1dd'; c.fill();
      c.restore();
    }
    var pg = c.createLinearGradient(x, y, x + w, y + h);
    pg.addColorStop(0, '#fffaf0'); pg.addColorStop(1, '#f2e5c6');
    rr(c, x, y, w, h, r); c.fillStyle = pg; c.fill();

    c.save();
    rr(c, x, y, w, h, r); c.clip();
    var hg = c.createLinearGradient(x, y, x, y + h * 0.64);
    hg.addColorStop(0, info.c1); hg.addColorStop(1, info.c2);
    c.fillStyle = hg; c.fillRect(x, y, w, h * 0.66);
    c.globalAlpha = 0.18; c.fillStyle = '#ffffff';
    c.fillRect(x, y + h * 0.30, w, h * 0.045);
    c.globalAlpha = 1;

    /* 식물 모티프 */
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = Math.round(h * 0.36) + 'px ' + EMOJI_FONT;
    c.fillText(info.emoji, x + w * 0.56, y + h * 0.42);

    /* 월 배지 */
    var br = w * 0.185;
    c.beginPath(); c.arc(x + w * 0.24, y + h * 0.145, br, 0, Math.PI * 2);
    c.fillStyle = info.accent; c.fill();
    c.strokeStyle = '#ffffff'; c.lineWidth = Math.max(1, w * 0.026); c.stroke();
    c.fillStyle = '#ffffff';
    c.font = '900 ' + Math.round(w * 0.205) + 'px ' + FONT;
    c.fillText(String(card.m), x + w * 0.24, y + h * 0.155);
    c.restore();

    /* 종류 표시 */
    if (card.t === 'gwang') {
      c.save(); rr(c, x + 1, y + 1, w - 2, h - 2, r);
      c.strokeStyle = '#d9a514'; c.lineWidth = Math.max(2, w * 0.05); c.stroke(); c.restore();
      var gx = x + w * 0.78, gy = y + h * 0.155, gr = w * 0.165;
      c.beginPath(); c.arc(gx, gy, gr, 0, Math.PI * 2);
      c.fillStyle = card.bi ? '#2f6ea8' : '#c81e1e'; c.fill();
      c.strokeStyle = '#ffe27a'; c.lineWidth = Math.max(1, w * 0.03); c.stroke();
      c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '900 ' + Math.round(w * 0.17) + 'px ' + FONT;
      c.fillText(card.bi ? '雨' : '光', gx, gy + gr * 0.06);
      /* 반짝임 */
      c.fillStyle = '#fff6c2';
      c.beginPath(); c.arc(x + w * 0.12, y + h * 0.33, Math.max(1, w * 0.035), 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(x + w * 0.9, y + h * 0.36, Math.max(1, w * 0.03), 0, Math.PI * 2); c.fill();
    } else if (card.t === 'yeol') {
      var tw = w * 0.34, th = h * 0.155, tx = x + w - tw - w * 0.04, ty = y + h * 0.79;
      rr(c, tx, ty, tw, th, th * 0.35); c.fillStyle = '#5b2bb8'; c.fill();
      c.strokeStyle = '#ffffff'; c.lineWidth = Math.max(1, w * 0.02); c.stroke();
      c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '900 ' + Math.round(w * 0.145) + 'px ' + FONT;
      c.fillText('열', tx + tw / 2, ty + th / 2 + 0.5);
      var ye = YEOL_EMOJI[card.m] || '🐦';
      c.font = Math.round(h * 0.21) + 'px ' + EMOJI_FONT;
      c.fillText(ye, x + w * 0.32, y + h * 0.56);
      if (card.godori) {
        c.beginPath(); c.arc(x + w * 0.32, y + h * 0.56, w * 0.15, 0, Math.PI * 2);
        c.strokeStyle = '#ffd23d'; c.lineWidth = Math.max(1.2, w * 0.028); c.stroke();
      }
    } else if (card.t === 'tti') {
      var danCol = card.dan === 'hong' ? '#e2334c' : card.dan === 'cheong' ? '#2c63d9' : card.dan === 'cho' ? '#e6482e' : '#7b8797';
      var danTxt = card.dan === 'hong' ? '홍단' : card.dan === 'cheong' ? '청단' : card.dan === 'cho' ? '초단' : '비띠';
      c.save();
      c.translate(x + w * 0.5, y + h * 0.62);
      c.rotate(-0.10);
      var rw = w * 1.22, rh = h * 0.19;
      c.fillStyle = danCol; c.fillRect(-rw / 2, -rh / 2, rw, rh);
      c.fillStyle = 'rgba(255,255,255,.24)'; c.fillRect(-rw / 2, -rh / 2, rw, rh * 0.22);
      if (card.dan === 'cho') {
        c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = Math.max(1, w * 0.02);
        for (var dx = -rw / 2 + 6; dx < rw / 2; dx += 8) { c.beginPath(); c.moveTo(dx, rh / 2); c.lineTo(dx + 5, -rh / 2); c.stroke(); }
      }
      c.strokeStyle = '#ffffff'; c.lineWidth = Math.max(1, w * 0.02);
      c.strokeRect(-rw / 2 + w * 0.02, -rh / 2 + rh * 0.10, rw - w * 0.04, rh * 0.80);
      c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '900 ' + Math.round(h * 0.135) + 'px ' + FONT;
      c.fillText(danTxt, 0, 1);
      c.restore();
    } else if (card.t === 'bonus') {
      var bx = x + w * 0.72, by = y + h * 0.52, brr = w * 0.255;
      c.beginPath(); c.arc(bx, by, brr, 0, Math.PI * 2); c.fillStyle = '#d81b60'; c.fill();
      c.strokeStyle = '#ffffff'; c.lineWidth = Math.max(1.2, w * 0.03); c.stroke();
      c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '900 ' + Math.round(w * 0.21) + 'px ' + FONT;
      c.fillText('쌍', bx, by - brr * 0.26);
      c.font = '900 ' + Math.round(w * 0.16) + 'px ' + FONT;
      c.fillText('×2', bx, by + brr * 0.42);
    } else {
      /* 피 */
      var pw = w * 0.34, ph = h * 0.155, px = x + w - pw - w * 0.04, py = y + h * 0.79;
      rr(c, px, py, pw, ph, ph * 0.35); c.fillStyle = 'rgba(45,52,80,.86)'; c.fill();
      c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '900 ' + Math.round(w * 0.15) + 'px ' + FONT;
      c.fillText('피', px + pw / 2, py + ph / 2 + 0.5);
    }
    if (card.kukjin) {
      c.fillStyle = '#5b2bb8'; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      c.font = '900 ' + Math.round(w * 0.12) + 'px ' + FONT;
      c.fillText('국진', x + w * 0.09, y + h * 0.79);
    }

    /* 월 이름 */
    c.fillStyle = '#2a2f45'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '800 ' + Math.round(w * 0.13) + 'px ' + FONT;
    c.fillText(card.bi ? '비광' : info.name, x + w * 0.42, y + h * 0.90);

    /* 테두리 */
    rr(c, x + 0.5, y + 0.5, w - 1, h - 1, r);
    c.strokeStyle = opt.hl ? '#ffe27a' : 'rgba(30,30,40,.65)';
    c.lineWidth = opt.hl ? Math.max(2.5, w * 0.05) : Math.max(1, w * 0.024);
    c.stroke();
    if (opt.hl) {
      c.save(); c.shadowColor = '#ffe27a'; c.shadowBlur = Math.max(6, w * 0.3);
      rr(c, x, y, w, h, r); c.strokeStyle = 'rgba(255,226,122,.95)'; c.lineWidth = Math.max(2, w * 0.035); c.stroke(); c.restore();
    }
  }

  function handRects() {
    var hand = S.hands[0];
    var rects = [];
    for (var r = 0; r < 2; r++) {
      var start = r * HAND_PER_ROW;
      var cnt = Math.max(0, Math.min(HAND_PER_ROW, hand.length - start));
      if (!cnt) continue;
      var total = cnt * HAND_W + (cnt - 1) * HAND_GAP;
      var x0 = (CW - total) / 2;
      for (var j = 0; j < cnt; j++) {
        var i = start + j;
        var y = HAND_Y0 + r * HAND_ROW_H;
        if (i === S.hoverIdx) y -= 10;
        rects.push({ i: i, x: x0 + j * (HAND_W + HAND_GAP), y: y, w: HAND_W, h: HAND_H, card: hand[i] });
      }
    }
    return rects;
  }

  function fieldRects() {
    var rects = [];
    for (var i = 0; i < S.field.length; i++) {
      var row = Math.floor(i / FIELD_PER_ROW), col = i % FIELD_PER_ROW;
      rects.push({ i: i, x: FIELD_X0 + col * FIELD_STEP, y: FIELD_Y0 + row * FIELD_ROW_H, w: FIELD_W, h: FIELD_H, card: S.field[i] });
    }
    return rects;
  }

  function hitHand(x, y) {
    var rects = handRects();
    for (var i = rects.length - 1; i >= 0; i--) {
      var r = rects[i];
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r;
    }
    return null;
  }

  function drawChip(c, x, y, w, h, lbl, val, accent) {
    rr(c, x, y, w, h, 12);
    c.fillStyle = 'rgba(8,18,36,.72)'; c.fill();
    c.strokeStyle = accent || 'rgba(255,220,130,.55)'; c.lineWidth = 2; c.stroke();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#bfd0f5'; c.font = '800 ' + Math.round(h * 0.26) + 'px ' + FONT;
    c.fillText(lbl, x + w / 2, y + h * 0.30);
    c.fillStyle = '#ffe27a'; c.font = '900 ' + Math.round(h * 0.40) + 'px ' + FONT;
    c.fillText(val, x + w / 2, y + h * 0.68);
  }

  function drawTakenRow(c, p, y) {
    var list = S.taken[p].slice().sort(cmpTaken);
    var total = list.length ? (list.length - 1) * TAKEN_STEP + TAKEN_W : 0;
    var x0 = (CW - total) / 2;
    if (!list.length) {
      c.fillStyle = 'rgba(255,255,255,.28)'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '700 13px ' + FONT;
      c.fillText(p === 0 ? '내가 먹은 패가 여기에 모입니다' : 'AI가 먹은 패가 여기에 모입니다', CW / 2, y + TAKEN_H / 2);
      return;
    }
    for (var i = 0; i < list.length; i++) {
      drawCard(c, x0 + i * TAKEN_STEP, y, TAKEN_W, TAKEN_H, list[i], { noShadow: i > 0 });
    }
  }

  function draw() {
    if (!ctx || destroyed) return;
    var c = ctx;
    var t = (window.performance && performance.now) ? performance.now() : Date.now();
    c.clearRect(0, 0, CW, CH);

    /* 펠트 테이블 */
    var bg = c.createRadialGradient(CW * 0.5, CH * 0.42, 60, CW * 0.5, CH * 0.5, 620);
    bg.addColorStop(0, '#2f9a67'); bg.addColorStop(0.55, '#1a6e4b'); bg.addColorStop(1, '#0a3427');
    c.fillStyle = bg; c.fillRect(0, 0, CW, CH);
    c.save();
    c.strokeStyle = 'rgba(255,255,255,.045)'; c.lineWidth = 1;
    for (var d = -CH; d < CW + CH; d += 44) {
      c.beginPath(); c.moveTo(d, 0); c.lineTo(d + CH, CH); c.stroke();
      c.beginPath(); c.moveTo(d, 0); c.lineTo(d - CH, CH); c.stroke();
    }
    c.restore();
    c.strokeStyle = 'rgba(255,215,120,.30)'; c.lineWidth = 3;
    rr(c, 10, 10, CW - 20, CH - 20, 20); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.10)'; c.lineWidth = 1;
    rr(c, 18, 18, CW - 36, CH - 36, 16); c.stroke();

    /* AI 손패(뒷면) */
    var nAi = S.hands[1].length;
    var backsW = nAi ? 40 + (nAi - 1) * 22 : 40;
    var bx0 = (CW - backsW) / 2;
    for (var ai = 0; ai < nAi; ai++) drawCardBack(c, bx0 + ai * 22, 6, 40, 54);
    if (!nAi) {
      c.fillStyle = 'rgba(255,255,255,.3)'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '700 13px ' + FONT; c.fillText('AI 손패 없음', CW / 2, 34);
    }
    c.fillStyle = 'rgba(255,255,255,.6)'; c.textAlign = 'left'; c.textBaseline = 'middle';
    c.font = '800 13px ' + FONT;
    c.fillText('🤖 AI 손패 · ' + nAi + '장', 16, 20);

    /* AI 점수 칩 + 선 표시 */
    var aiChipLbl = '🤖 AI' + (S.starter === 1 ? ' · 선' : '');
    drawChip(c, CW - 148, 8, 132, 50, aiChipLbl, liveScore(1) + '점', 'rgba(140,190,255,.6)');

    /* AI 먹은 패 */
    drawTakenRow(c, 1, AI_TAKEN_Y);

    /* 바닥 패 */
    c.fillStyle = 'rgba(255,255,255,.55)'; c.textAlign = 'left'; c.textBaseline = 'middle';
    c.font = '800 12px ' + FONT;
    c.fillText('바닥 패 · ' + S.field.length + '장', 16, FIELD_Y0 - 14);
    var hoverCard = (S.hoverIdx >= 0 && S.hands[0][S.hoverIdx]) ? S.hands[0][S.hoverIdx] : null;
    var fr = fieldRects();
    for (var fi = 0; fi < fr.length; fi++) {
      var r = fr[fi];
      var hl = !!(hoverCard && S.phase === 'player' && r.card.m === hoverCard.m);
      drawCard(c, r.x, r.y, r.w, r.h, r.card, { hl: hl });
      /* 같은 달 2장↑ / 뻑 표시 */
      var sameCnt = 0;
      for (var q = 0; q < S.field.length; q++) if (S.field[q].m === r.card.m) sameCnt++;
      if (sameCnt >= 2 && (fi === 0 || S.field[fi - 1].m !== r.card.m)) {
        var label = sameCnt >= 3 ? '뻑' : sameCnt + '장';
        rr(c, r.x + 4, r.y + r.h - 8, sameCnt >= 3 ? 34 : 34, 18, 8);
        c.fillStyle = sameCnt >= 3 ? '#b91c34' : 'rgba(10,20,40,.85)'; c.fill();
        c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '900 11px ' + FONT;
        c.fillText(label, r.x + 21, r.y + r.h + 1);
      }
    }

    /* 중앙 덱 */
    var dkX = CW / 2 - 31, dkY = 338;
    drawCardBack(c, dkX + 5, dkY - 4, 62, 88);
    drawCardBack(c, dkX + 2.5, dkY - 2, 62, 88);
    drawCardBack(c, dkX, dkY, 62, 88);
    rr(c, CW / 2 - 30, dkY + 88, 60, 22, 11);
    c.fillStyle = 'rgba(8,18,36,.82)'; c.fill();
    c.fillStyle = '#ffe27a'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '900 13px ' + FONT;
    c.fillText('덱 ' + S.deck.length, CW / 2, dkY + 99.5);
    if (S.phase === 'player' && !S.over) {
      var pulse = 0.35 + 0.35 * Math.sin(t / 300);
      c.save(); c.globalAlpha = pulse; rr(c, dkX - 5, dkY - 5, 72, 98, 12);
      c.strokeStyle = '#ffe27a'; c.lineWidth = 3; c.stroke(); c.restore();
    }

    /* 차례 안내 */
    var hintText = '';
    if (S.phase === 'player') hintText = '👉 내 차례 — 손패를 탭하세요';
    else if (S.phase === 'ai') hintText = '🤖 AI가 생각 중…';
    else if (S.phase === 'go') hintText = '🔥 고 또는 스톱을 고르세요!';
    else if (S.phase === 'shake') hintText = '🫨 흔들기 / 그냥 내기 선택';
    else if (S.phase === 'over') hintText = '판이 끝났습니다';
    rr(c, CW / 2 - 190, 452, 380, 32, 16);
    c.fillStyle = 'rgba(6,16,30,.62)'; c.fill();
    c.strokeStyle = 'rgba(255,220,130,.35)'; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = '#eaf3ff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '800 15px ' + FONT;
    c.fillText(hintText, CW / 2, 469);

    /* 내 먹은 패 */
    drawTakenRow(c, 0, PLAYER_TAKEN_Y);
    c.fillStyle = 'rgba(255,255,255,.55)'; c.textAlign = 'left'; c.textBaseline = 'middle';
    c.font = '800 12px ' + FONT;
    c.fillText('🙋 내 먹은 패', 16, PLAYER_TAKEN_Y + TAKEN_H + 8);

    /* 내 손패 */
    if (S.phase === 'player' && S.hands[0].length) {
      rr(c, 104, HAND_Y0 - 14, CW - 208, 292, 18);
      c.fillStyle = 'rgba(255,255,255,.05)'; c.fill();
    }
    var hr = handRects();
    for (var hi = 0; hi < hr.length; hi++) {
      var hrect = hr[hi];
      if (!hrect.card) continue;
      if (hrect.i === S.hoverIdx && S.phase === 'player') {
        c.save(); c.shadowColor = 'rgba(255,226,122,.9)'; c.shadowBlur = 22;
        rr(c, hrect.x, hrect.y, hrect.w, hrect.h, 10); c.fillStyle = 'rgba(255,226,122,.25)'; c.fill(); c.restore();
      }
      var hhl = !!(hoverCard && hrect.card.m === hoverCard.m && S.phase === 'player');
      drawCard(c, hrect.x, hrect.y, hrect.w, hrect.h, hrect.card, { hl: hhl && hrect.i === S.hoverIdx });
      if (hrect.card.t === 'bonus' || hrect.card.m === 9) { /* 별도 표시 없음 */ }
    }

    /* 하단 스트립: 내 점수 칩 · 배수 · 선 */
    var myLbl = '🙋 나' + (S.starter === 0 ? ' · 선' : '');
    drawChip(c, 10, 858, 160, 64, myLbl, liveScore(0) + '점', 'rgba(255,226,122,.7)');
    /* 배수 칩 */
    var x2 = [];
    if (S.go[0] > 0) x2.push('나 ' + S.go[0] + '고');
    if (S.go[1] > 0) x2.push('AI ' + S.go[1] + '고');
    if (S.shake > 0) x2.push('흔들기·폭탄 ×' + Math.pow(2, S.shake));
    if (S.carryMult > 1) x2.push('나가리 ×' + S.carryMult);
    rr(c, 560, 858, 190, 64, 12); c.fillStyle = 'rgba(8,18,36,.66)'; c.fill();
    c.strokeStyle = 'rgba(255,140,160,.4)'; c.lineWidth = 1.5; c.stroke();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#c3d2f5'; c.font = '800 12px ' + FONT;
    c.fillText('판 배수', 655, 872);
    c.fillStyle = x2.length ? '#ffb3c2' : '#8fa0cc'; c.font = '900 13px ' + FONT;
    c.fillText(x2.length ? x2.join(' · ') : '없음', 655, 896);
    c.fillText('남은 패 ' + (S.hands[0].length + S.hands[1].length + S.deck.length) + ' · ' + S.round + '판', 655, 915);
    c.fillStyle = 'rgba(255,255,255,.5)'; c.textAlign = 'center'; c.font = '700 12px ' + FONT;
    c.fillText('동구 맞고 · 신맞고 스타일', CW / 2, 912);
  }

  /* ── DOM 업데이트 ──────────────────────────────────────────────── */
  function setText(id, txt) { var el = $(id); if (el) el.textContent = txt; }

  function updateDiffInfo() {
    var d = DIFFS[S.difficulty] || DIFFS.mid;
    setText('mg-diffinfo', d.label + ' · ' + d.desc);
  }

  function updateAll() {
    if (destroyed) return;
    setText('mg-score', liveScore(0) + '점');
    setText('mg-aiscore', liveScore(1) + '점');
    setText('mg-money', Arcade.fmtNumber(S.rec.money));
    setText('mg-best', S.rec.best ? S.rec.best + '점' : '-');
    updateDiffInfo();
    var box = $('mg-scorebox');
    if (box) {
      var b = computeScore(S.taken[0]);
      var bb = computeScore(S.taken[1]);
      var html = '<b>내 족보</b> ' + (b.items.length ? b.items.join(' · ') : '아직 없음') + ' → <b>' + b.total + '점</b>';
      if (S.go[0] > 0) html += ' <span style="color:#8ff5c9">(+' + S.go[0] + '고)</span>';
      if (S.shake > 0) html += '<br><span style="color:#ffd9a0">흔들기·폭탄 ×' + Math.pow(2, S.shake) + '</span>';
      html += '<br><span style="opacity:.82">AI: ' + (bb.items.length ? bb.items.join(' · ') : '없음') + ' → ' + liveScore(1) + '점</span>';
      box.innerHTML = html;
    }
    var difWrap = $('mg-diff');
    if (difWrap) {
      Array.prototype.forEach.call(difWrap.querySelectorAll('.mg-dif'), function (btn) {
        var on = btn.getAttribute('data-diff') === S.difficulty;
        btn.classList.toggle('is-active', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    draw();
  }

  /* ── 등록 ─────────────────────────────────────────────────────── */
  Arcade.register({
    id: 'matgo',
    title: '동구 맞고',
    emoji: '🎴',
    theme: 'matgo',
    tags: ['화투', '고스톱', '보드'],
    desc: '한게임 신맞고 스타일 정통 2인 맞고! 쪽·따닥·뻑·자뻑·쓸·폭탄·흔들기 연출과 7점 고/스톱, 광박·피박·고박·멍따 정산까지. 초급·중급·고급 AI와 화투 한 판!',
    bestKey: BEST_KEY,
    formatBest: function (v) {
      if (!v) return '-';
      return '최고 ' + Arcade.fmtNumber(v) + '점';
    },
    controls: '손패 카드 탭 → 내기 · 같은 달 3장은 흔들기 선택 · 7점부터 고/스톱 · Esc 일시정지',
    mount: function (root) {
      S.rec = loadRecord();
      S.events = [];
      S.difficulty = 'mid';
      S.round = 0; S.carryMult = 1; S.starter = 0;

      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🎴 동구 맞고</h1>' +
              '<p class="sub">한게임 신맞고 스타일 정통 2인 맞고 — 쪽·따닥·뻑·폭탄·흔들기·고/스톱!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">내 점수</span><span class="val" id="mg-score">0점</span></div>' +
              '<div class="pill"><span class="lbl">AI 점수</span><span class="val" id="mg-aiscore">0점</span></div>' +
              '<div class="pill"><span class="lbl">보유 머니</span><span class="val" id="mg-money">100,000</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="mg-best">-</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="mg-root">' +
            '<div class="mg-stage-wrap">' +
              '<canvas class="mg-canvas" id="mg-canvas" width="' + CW + '" height="' + CH + '" role="img" aria-label="동구 맞고 화투 게임판"></canvas>' +
              '<div class="ac-banner mg-banner" id="mg-banner" aria-live="polite"></div>' +
              '<div class="mg-result result-overlay" id="mg-overlay" role="dialog" aria-label="판 결과">' +
                '<h3 id="mg-ovtitle"></h3>' +
                '<p class="mg-ovscore" id="mg-ovscore"></p>' +
                '<div class="mg-break" id="mg-ovbreak"></div>' +
                '<p class="mg-ovmoney" id="mg-ovmoney"></p>' +
                '<div class="new-record" id="mg-newrec" hidden></div>' +
                '<div class="ov-actions"><button class="btn primary" type="button" id="mg-next">다음 판 ▶</button></div>' +
              '</div>' +
              '<div class="mg-modal" id="mg-gomodal" role="dialog" aria-label="고 또는 스톱 선택">' +
                '<div class="mg-modal-card">' +
                  '<h3>🔥 7점 달성!</h3>' +
                  '<p id="mg-goscore"></p>' +
                  '<div class="mg-break" id="mg-gobreak"></div>' +
                  '<p class="mg-gohint">고를 부르면 <b>+1점</b>(3고부터 ×2 배수) · 스톱하면 지금 점수로 정산!<br>고를 불렀는데 상대가 먼저 나면 <b>고박 ×2</b>!</p>' +
                  '<div class="ov-actions">' +
                    '<button class="btn primary" type="button" id="mg-go">🔥 고 (계속)</button>' +
                    '<button class="btn" type="button" id="mg-stop">✋ 스톱 (정산)</button>' +
                  '</div>' +
                '</div>' +
              '</div>' +
              '<div class="mg-modal" id="mg-shakemodal" role="dialog" aria-label="흔들기 선택">' +
                '<div class="mg-modal-card">' +
                  '<h3>🫨 같은 달 3장!</h3>' +
                  '<p id="mg-shaketext"></p>' +
                  '<div class="ov-actions">' +
                    '<button class="btn primary" type="button" id="mg-shake-yes">🫨 흔들기 (×2)</button>' +
                    '<button class="btn" type="button" id="mg-shake-no">그냥 내기</button>' +
                  '</div>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div class="mg-controls">' +
              '<div class="mg-group">' +
                '<span class="mg-lbl">AI 난이도</span>' +
                '<div class="mg-diff" id="mg-diff">' +
                  '<button class="btn mg-dif" type="button" data-diff="easy">초급</button>' +
                  '<button class="btn mg-dif is-active" type="button" data-diff="mid">중급</button>' +
                  '<button class="btn mg-dif" type="button" data-diff="hard">고급</button>' +
                '</div>' +
                '<span class="mg-diffinfo" id="mg-diffinfo"></span>' +
              '</div>' +
              '<div class="mg-group">' +
                '<span class="mg-lbl">현재 족보</span>' +
                '<div class="mg-scorebox" id="mg-scorebox">-</div>' +
              '</div>' +
              '<div class="mg-group">' +
                '<span class="mg-lbl">규칙 요약</span>' +
                '<div class="mg-rule">' +
                  '<b>7점</b>부터 <b>고/스톱</b> · 고마다 +1점, <b>3고부터 ×2</b> (4고 ×4)<br>' +
                  '<b>쪽·따닥·쓸·폭탄</b> → 상대 피 1장 · <b>자뻑</b> → 2장<br>' +
                  '<b>광박</b>(상대 광 0) · <b>피박</b>(상대 피 7장 이하) · <b>고박</b> · <b>멍따</b>(열끗 7장~) ×2<br>' +
                  '점수: 3광 3점(비광 2)·4광 4·5광 15 · 고도리 5 · 홍/청/초단 3 · 열끗·띠 5장~ 1점씩 · 피 10장~ 1점씩(쌍피 2장)' +
                '</div>' +
              '</div>' +
              '<div class="mg-actions">' +
                '<button class="btn" type="button" id="mg-new">🔄 새 판</button>' +
              '</div>' +
            '</div>' +
            '<p class="mg-hint">손패를 <b>탭</b>하면 바로 냅니다. 같은 달 3장이면 <b>흔들기</b>를 묻고, 바닥에 4번째 패가 있으면 <b>💣 폭탄</b>! 7점을 넘으면 <b>고/스톱</b>을 고르세요. <span class="kbd">Esc</span> 일시정지.</p>' +
          '</div>' +
        '</div>';

      canvas = root.querySelector('#mg-canvas');
      ctx = canvas ? canvas.getContext('2d') : null;
      ac = new AbortController();
      destroyed = false;
      S.destroyed = false;

      var diffWrap = root.querySelector('#mg-diff');
      if (diffWrap) diffWrap.addEventListener('click', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('.mg-dif') : null;
        if (!btn) return;
        S.difficulty = btn.getAttribute('data-diff') || 'mid';
        if (btn.blur) btn.blur();
        SND.play('click');
        updateAll();
      }, { signal: ac.signal });

      var newBtn = root.querySelector('#mg-new');
      if (newBtn) newBtn.addEventListener('click', function () { if (newBtn.blur) newBtn.blur(); SND.play('click'); newGame(); }, { signal: ac.signal });
      var nextBtn = root.querySelector('#mg-next');
      if (nextBtn) nextBtn.addEventListener('click', guarded(function () { if (nextBtn.blur) nextBtn.blur(); SND.play('click'); nextRound(); }), { signal: ac.signal });
      var goBtn = root.querySelector('#mg-go');
      if (goBtn) goBtn.addEventListener('click', guarded(function () { if (goBtn.blur) goBtn.blur(); decideGo(true); }), { signal: ac.signal });
      var stopBtn = root.querySelector('#mg-stop');
      if (stopBtn) stopBtn.addEventListener('click', guarded(function () { if (stopBtn.blur) stopBtn.blur(); decideGo(false); }), { signal: ac.signal });
      var shYes = root.querySelector('#mg-shake-yes');
      if (shYes) shYes.addEventListener('click', guarded(function () { if (shYes.blur) shYes.blur(); decideShake(true); }), { signal: ac.signal });
      var shNo = root.querySelector('#mg-shake-no');
      if (shNo) shNo.addEventListener('click', guarded(function () { if (shNo.blur) shNo.blur(); decideShake(false); }), { signal: ac.signal });

      function toCanvas(e) {
        var rect = canvas.getBoundingClientRect();
        return { x: (e.clientX - rect.left) * CW / rect.width, y: (e.clientY - rect.top) * CH / rect.height };
      }
      canvas.addEventListener('pointermove', function (e) {
        if (S.phase !== 'player' || S.busy || S.over) { if (S.hoverIdx !== -1) { S.hoverIdx = -1; } canvas.style.cursor = 'default'; return; }
        var pt = toCanvas(e);
        var hit = hitHand(pt.x, pt.y);
        S.hoverIdx = hit ? hit.i : -1;
        canvas.style.cursor = hit ? 'pointer' : 'default';
      }, { signal: ac.signal });
      canvas.addEventListener('pointerleave', function () { S.hoverIdx = -1; }, { signal: ac.signal });
      canvas.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        lastCanvasDownAt = Date.now();
        if (!canvas) return;
        var pt = toCanvas(e);
        if (S.phase === 'player' && !S.busy && !S.over) {
          var hit = hitHand(pt.x, pt.y);
          if (hit) { S.hoverIdx = hit.i; onHandClick(hit.i); }
        }
      }, { signal: ac.signal });
      canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); }, { signal: ac.signal });

      window.addEventListener('keydown', function (e) {
        if (S.phase !== 'player' || S.busy || S.over) return;
        if (e.key >= '1' && e.key <= '9') { onHandClick(Number(e.key) - 1); }
        else if (e.key === '0') { onHandClick(9); }
      }, { signal: ac.signal });

      if (TEST_HOOK) exposeTestHook();

      startRound(0);

      function loop() {
        if (destroyed) return;
        draw();
        rafId = requestAnimationFrame(loop);
      }
      rafId = requestAnimationFrame(loop);

      return {
        destroy: function () {
          destroyed = true; S.destroyed = true; S.phase = 'idle'; S.over = true;
          if (rafId) { try { cancelAnimationFrame(rafId); } catch (e) {} rafId = 0; }
          clearTimers();
          try { ac.abort(); } catch (e) {}
          if (Arcade.setEscGuard) Arcade.setEscGuard(null);
          canvas = null; ctx = null;
        }
      };
    }
  });

  /* ── 테스트 훅 (테스트 사본에서만 활성화) ─────────────────────────── */
  function exposeTestHook() {
    function resetState(patch) {
      clearTimers();
      hideModals(); hideOverlay();
      patch = patch || {};
      S.hands[0] = cardsFromSpecs(patch.hand0 || []);
      S.hands[1] = cardsFromSpecs(patch.hand1 || []);
      S.field = cardsFromSpecs(patch.field || []);
      S.deck = cardsFromSpecs(patch.deck || []);      /* 맨 끝이 덱 위 */
      S.taken[0] = cardsFromSpecs(patch.taken0 || []);
      S.taken[1] = cardsFromSpecs(patch.taken1 || []);
      S.ppeok = patch.ppeok || {};
      S.go = patch.go || [0, 0];
      S.goScore = patch.goScore || [-1, -1];
      S.shake = patch.shake || 0;
      S.carryMult = patch.carryMult || 1;
      S.starter = patch.starter || 0;
      S.turn = patch.turn || 0;
      S.round = patch.round || 1;
      S.difficulty = patch.difficulty || S.difficulty;
      S.phase = patch.phase || 'player';
      S.busy = false; S.over = false;
      S.frozen = !!patch.frozen;
      S.hoverIdx = -1; S.pendingShakeIdx = -1;
      S.events = [];
      S.lastSettle = null;
      S.rec = patch.rec ? Object.assign({ money: START_MONEY, best: 0, w: 0, l: 0 }, patch.rec) : S.rec;
      sortField();
      updateAll();
      return true;
    }
    window.__mg = {
      deckDef: DECK_DEF,
      buildDeck: buildDeck,
      computeScore: computeScore,
      evalVariant: evalVariant,
      liveScore: liveScore,
      settleInfo: computeSettleInfo,
      state: function () { return S; },
      freeze: function (v) { S.frozen = !!v; return S.frozen; },
      setup: resetState,
      play: function (p, idx, opts) { return playHand(p, idx, opts || {}); },
      click: function (idx) { onHandClick(idx); },
      decideGo: decideGo,
      decideShake: decideShake,
      goChoice: function (yes) { decideGo(yes); },
      shakeChoice: function (yes) { decideShake(yes); },
      aiChoose: aiChoose,
      aiWantGo: aiWantGo,
      aiStep: function () { S.busy = false; aiTurn(); },
      startRound: startRound,
      nextRound: nextRound,
      newGame: newGame,
      stopRound: stopRound,
      roundExhausted: roundExhausted,
      handRects: handRects,
      fieldRects: fieldRects,
      draw: draw,
      info: function () { return { cw: CW, ch: CH, handW: HAND_W, handH: HAND_H, handY0: HAND_Y0, handRowH: HAND_ROW_H }; }
    };
  }
})();
