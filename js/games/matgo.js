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
      '.mg-root{width:100%;display:flex;flex-direction:column;align-items:center;gap:10px}',
      '.mg-stage-wrap{position:relative;width:100%;max-width:760px;aspect-ratio:760/940;border-radius:16px;overflow:hidden;',
      '  border:4px solid #0c2b22;box-shadow:0 0 0 2px rgba(255,215,120,.35),0 16px 34px rgba(0,0,0,.5);background:#0b2a20;touch-action:none}',
      '.mg-canvas{width:100%;height:100%;display:block;touch-action:none;cursor:pointer}',
      '.mg-stage-wrap .mg-banner{top:24%;font-size:clamp(24px,4.8vw,48px);letter-spacing:.04em;',
      '  text-shadow:0 2px 0 rgba(6,20,14,.95),0 0 16px rgba(6,20,14,.9),0 0 26px rgba(255,220,90,.9)}',
      '.mg-banner.hot{color:#fff3a8;text-shadow:0 2px 0 rgba(60,20,0,.9),0 0 14px rgba(60,20,0,.9),0 0 26px rgba(255,150,30,.95)}',
      '.mg-banner.bad{color:#ffd6dd;text-shadow:0 2px 0 rgba(40,0,8,.9),0 0 14px rgba(40,0,8,.9),0 0 26px rgba(255,60,90,.95)}',
      '.mg-banner.boom{color:#fff;text-shadow:0 2px 0 rgba(60,10,0,.9),0 0 26px rgba(255,120,20,1);font-size:clamp(28px,5.6vw,54px)}',
      '.mg-banner.shake{color:#d8f6ff;text-shadow:0 2px 0 rgba(0,20,40,.9),0 0 26px rgba(60,190,255,.95)}',
      '.mg-banner.bonus{color:#ffe9a8;font-size:clamp(20px,3.8vw,34px)}',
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
      /* ── 점수·보유 머니 대형 스코어보드 (모바일: 게임판 위 3칸 / 데스크톱: 오른쪽 사이드) ── */
      '.mg-side{display:contents}',
      '.mg-scoreboard{order:-1;width:100%;display:grid;grid-template-columns:1fr 1fr 1.2fr;gap:6px}',
      '.mg-sb-card{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;min-width:0;',
      '  padding:6px 5px 7px;border-radius:12px;border:2px solid rgba(140,170,255,.45);',
      '  background:linear-gradient(180deg,#1c2f6e 0%,#0d1840 100%);box-shadow:inset 0 1px 0 rgba(170,205,255,.28),0 3px 0 #0c1238;color:#fff}',
      '.mg-sb-head{display:flex;align-items:center;justify-content:center;gap:4px;font-size:12.5px;font-weight:900;color:#dbe6ff;line-height:1.2;white-space:nowrap}',
      '.mg-sb-val{font-size:clamp(22px,6vw,30px);font-weight:900;line-height:1.08;letter-spacing:-.01em;font-variant-numeric:tabular-nums;',
      '  text-shadow:0 2px 0 rgba(0,0,0,.55);white-space:nowrap;color:#fff}',
      '.mg-sb-me{border-color:#ffd66b;background:linear-gradient(180deg,#364c95 0%,#182a63 100%)}',
      '.mg-sb-me .mg-sb-val{color:#ffe27a}',
      '.mg-sb-ai .mg-sb-val{color:#d3e4ff}',
      '.mg-sb-money{border-color:#7ff0c0}',
      '.mg-sb-money .mg-sb-val{color:#a8ffd8}',
      '.mg-sb-tag{display:inline-block;font-size:10.5px;font-weight:900;padding:1px 5px;border-radius:6px;background:#ffcf3d;color:#3a2200;line-height:1.25}',
      '.mg-sb-sub{font-size:11.5px;font-weight:800;color:#c9d6f8;line-height:1.25;white-space:nowrap}',
      '.mg-sb-sub b{color:#ffe27a}',
      '.mg-sb-meta{display:none}',
      '.mg-sb-card.is-turn{box-shadow:0 0 0 2px #ffe27a,0 0 18px rgba(255,220,90,.5),inset 0 1px 0 rgba(170,205,255,.28)}',
      '.mg-controls{width:100%;max-width:760px;display:flex;flex-direction:column;gap:8px}',
      '.mg-group{display:flex;flex-direction:column;gap:6px}',
      '.mg-lbl{font-size:12px;font-weight:900;color:#a9bcf0;letter-spacing:.04em}',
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
      '.mg-rule-details{width:100%}',
      '.mg-rule-details > summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:5px;font-size:12px;font-weight:900;color:#a9bcf0;letter-spacing:.04em;padding:3px 0;user-select:none}',
      '.mg-rule-details > summary::-webkit-details-marker{display:none}',
      '.mg-rule-details > summary::before{content:"▸";font-size:13px;color:#ffd66b}',
      '.mg-rule-details[open] > summary::before{content:"▾"}',
      '.mg-rule-details .mg-rule{margin-top:5px}',
      '.mg-actions{display:flex;gap:6px}',
      '.mg-actions .btn{flex:1 1 auto;min-height:44px;font-size:13px}',
      '.mg-hint{margin:0;font-size:12.5px;color:#d5defa;text-align:center;line-height:1.65;max-width:760px}',
      '.mg-hint b{color:#ffe27a}',
      '@media (max-width:680px){',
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
      '  body.in-game #game-view:has(.mg-root) .mg-root{display:grid;grid-template-columns:minmax(0,1fr) clamp(232px,19vw,300px) !important;',
      '    grid-template-areas:"stage side" "hint hint" "guide guide";grid-template-rows:auto auto auto;align-content:start;align-items:start;gap:8px 10px;width:100%;max-width:none;margin:0}',
      '  body.in-game #game-view:has(.mg-root) .mg-side{grid-area:side;display:flex;flex-direction:column;gap:8px;min-width:0;width:100%}',
      '  body.in-game #game-view:has(.mg-root) .mg-stage-wrap{grid-area:stage;margin:0 auto;aspect-ratio:1120/720;',
      '    max-width:min(100%,calc((100dvh - 220px) * 1.5556))}',
      '  body.in-game:not(.game-zoomed) #game-view:not(:fullscreen):has(.mg-root) .mg-stage-wrap{max-width:min(100%,calc((100dvh - 220px) * 1.5556)) !important}',
      '  body.in-game #game-view:has(.mg-root) .mg-scoreboard{width:100%;display:flex;flex-direction:column;gap:7px}',
      '  body.in-game #game-view:has(.mg-root) .mg-sb-card{align-items:flex-start;padding:6px 12px 7px;border-radius:14px;gap:0}',
      '  body.in-game #game-view:has(.mg-root) .mg-sb-head{justify-content:flex-start;font-size:14.5px;gap:6px}',
      '  body.in-game #game-view:has(.mg-root) .mg-sb-val{font-size:clamp(34px,3.4vw,46px);line-height:1.02}',
      '  body.in-game #game-view:has(.mg-root) .mg-sb-money .mg-sb-val{font-size:clamp(26px,2.6vw,36px)}',
      '  body.in-game #game-view:has(.mg-root) .mg-sb-sub{font-size:13px}',
      '  body.in-game #game-view:has(.mg-root) .mg-sb-tag{font-size:11.5px;padding:1px 6px}',
      '  body.in-game #game-view:has(.mg-root) .mg-sb-meta{display:flex;justify-content:space-between;align-items:center;gap:6px;padding:4px 11px;border-radius:11px;',
      '    background:rgba(9,15,45,.55);border:1.5px solid rgba(140,170,255,.3);font-size:12.5px;font-weight:800;color:#cfdcff}',
      '  body.in-game #game-view:has(.mg-root) .mg-sb-meta b{color:#ffe27a;font-size:14.5px;font-weight:900}',
      '  body.in-game #game-view:has(.mg-root) .mg-controls{width:100%;max-width:none;background:rgba(9,15,45,.55);',
      '    border:2px solid rgba(140,170,255,.3);border-radius:14px;padding:8px 9px !important;box-shadow:inset 0 1px 0 rgba(160,200,255,.16);gap:6px !important}',
      '  body.in-game #game-view:has(.mg-root) .mg-diff .btn{min-height:38px !important;font-size:12.5px;padding:6px 8px}',
      '  body.in-game #game-view:has(.mg-root) .mg-hint{grid-area:hint;max-width:none;width:100%;text-align:left;font-size:12.5px !important;line-height:1.45 !important;',
      '    color:#dbe4ff;background:rgba(255,255,255,.06);border:1px dashed rgba(160,190,255,.4);border-radius:12px;padding:5px 10px !important;margin:0}',
      '  body.in-game #game-view:has(.mg-root) .mg-rule, body.in-game #game-view:has(.mg-root) .mg-scorebox{font-size:12px !important;line-height:1.45 !important}',
      '  body.in-game #game-view:has(.mg-root) .mg-scorebox{padding:5px 9px !important}',
      '  body.in-game #game-view:has(.mg-root) .mg-root > #game-guide.one-line{grid-area:guide;max-width:none;width:100%;margin:0;padding:5px 10px;',
      '    background:rgba(9,15,45,.55);border:1.5px dashed rgba(160,190,255,.42);border-radius:12px;box-shadow:none;color:#dbe4ff;',
      '    font-size:11.5px;font-weight:800;line-height:1.5;justify-content:flex-start;text-align:left}',
      '  html body.in-game #game-view:has(.mg-root){--game-w:calc((100dvh - 210px) * 1.5556 + clamp(232px,19vw,300px) + 10px) !important}',
      '  body.in-game.game-zoomed #game-view:has(.mg-root) .mg-hint, body.in-game #game-view:fullscreen:has(.mg-root) .mg-hint{display:none}',
      '  body.in-game.game-zoomed #game-view:has(.mg-root) .mg-stage-wrap, body.in-game #game-view:fullscreen:has(.mg-root) .mg-stage-wrap{max-width:min(100%,calc((100dvh - 120px) * 1.5556)) !important}',
      '}'    ].join('\n');
    document.head.appendChild(st);
  })();

  /* ── 상수 ───────────────────────────────────────────────────────── */
  var BEST_KEY = 'best_matgo';
  /* 캔버스 논리 크기 — 좁은 화면(세로형 760×940) / 와이드 데스크톱(가로형 1120×720) 두 레이아웃 */
  var CW = 760, CH = 940;
  var WIDE = false;                                            /* true = 와이드(가로) 레이아웃 */
  var START_MONEY = 100000, REFILL_MONEY = 50000, POINT_MONEY = 100;
  var FONT = '"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",system-ui,sans-serif';

  var DECK_W = 84, DECK_H = 118, DECK_X = 338, DECK_Y = 244;   /* 중앙 덱(뒤집힌 쌓인 패) — 바닥 패가 둘러싼다 */
  var FIELD_CY = 303;                                          /* 바닥 패 무리 세로 중심 */
  var FIELD_MAX_H = 308;                                       /* 바닥 패 블록 최대 높이 */
  var HAND_W = 100, HAND_H = 142, HAND_GAP = 10, HAND_Y0 = 552, HAND_ROW_H = 150, HAND_PER_ROW = 5;
  var TAKEN_W = 34, TAKEN_H = 48, TAKEN_STEP = 25;
  var AI_TAKEN_Y = 70, PLAYER_TAKEN_Y = 488;
  var TAKEN_SAFE_X = 150;                                      /* 먹은 패 줄 왼쪽 라벨 필 예약 폭 */
  var AI_BACK_W = 40, AI_BACK_H = 54, AI_BACK_STEP = 22, AI_BACK_Y = 6;
  var HAND_BOX_X = 104, HAND_BOX_Y = 538, HAND_BOX_W = 552, HAND_BOX_H = 292;

  /* 현재 캔버스 레이아웃 지표를 적용한다. wide = 데스크톱 와이드(1120×720), false = 세로형(760×940) */
  function applyLayout(wide) {
    WIDE = !!wide;
    if (WIDE) {
      CW = 1120; CH = 720;
      DECK_W = 96; DECK_H = 134; DECK_X = Math.round((CW - DECK_W) / 2); DECK_Y = 273;
      FIELD_CY = 340; FIELD_MAX_H = 282;
      HAND_W = 100; HAND_H = 142; HAND_GAP = 8; HAND_Y0 = 564; HAND_ROW_H = 150; HAND_PER_ROW = 10;
      TAKEN_W = 52; TAKEN_H = 74; TAKEN_STEP = 52;
      AI_TAKEN_Y = 72; PLAYER_TAKEN_Y = 486;
      TAKEN_SAFE_X = 196;
      AI_BACK_W = 40; AI_BACK_H = 54; AI_BACK_STEP = 22; AI_BACK_Y = 12;
      HAND_BOX_X = 14; HAND_BOX_Y = HAND_Y0 - 8; HAND_BOX_W = CW - 28; HAND_BOX_H = HAND_H + 16;
    } else {
      CW = 760; CH = 940;
      DECK_W = 84; DECK_H = 118; DECK_X = 338; DECK_Y = 244;
      FIELD_CY = 303; FIELD_MAX_H = 308;
      HAND_W = 100; HAND_H = 142; HAND_GAP = 10; HAND_Y0 = 552; HAND_ROW_H = 150; HAND_PER_ROW = 5;
      TAKEN_W = 34; TAKEN_H = 48; TAKEN_STEP = 25;
      AI_TAKEN_Y = 70; PLAYER_TAKEN_Y = 488;
      TAKEN_SAFE_X = 150;
      AI_BACK_W = 40; AI_BACK_H = 54; AI_BACK_STEP = 22; AI_BACK_Y = 6;
      HAND_BOX_X = 104; HAND_BOX_Y = HAND_Y0 - 14; HAND_BOX_W = CW - 208; HAND_BOX_H = 292;
    }
    var st = document.querySelector('.mg-root .mg-stage-wrap');
    if (st) st.classList.toggle('mg-wide', WIDE);
    if (canvas && ctx) {
      var dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
      canvas.width = Math.round(CW * dpr);
      canvas.height = Math.round(CH * dpr);
      try { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); } catch (e) {}
    }
  }

  function fieldFallbackRect() {
    var h = 136, w = Math.round(h * 0.704);
    return { x: CW / 2 - w / 2, y: FIELD_CY - h / 2, w: w, h: h };
  }

  var MONTH_INFO = {
    1: { name: '송학' },
    2: { name: '매조' },
    3: { name: '벚꽃' },
    4: { name: '흑싸리' },
    5: { name: '난초' },
    6: { name: '모란' },
    7: { name: '홍싸리' },
    8: { name: '공산' },
    9: { name: '국화' },
    10: { name: '단풍' },
    11: { name: '오동' },
    12: { name: '비' }
  };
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
  var wideMq = null;       /* (min-width:860px) 레이아웃 전환 감지 */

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
    resetAnims();
  }
  /* ── 패 치는 모션 · 충돌 \"딱!\" 사운드 · 먹은 패 정리 연출 ─────────── */
  var ANIM = { instant: TEST_HOOK, flights: [], bumps: [], rings: [], pending: null, hidden: {} };
  var HITS = [];
  var FLY_HAND_MS = 380, FLY_DECK_MS = 360, FLY_TAKEN_MS = 230, TAKEN_STAGGER_MS = 72;

  function nowMs() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
  function animInstant() { return ANIM.instant; }
  function resetAnims() {
    ANIM.flights.length = 0; ANIM.bumps.length = 0; ANIM.rings.length = 0; ANIM.pending = null; ANIM.hidden = {};
  }
  function realLater(fn, ms) {
    var id = setTimeout(function () {
      var k = timers.indexOf(id); if (k >= 0) timers.splice(k, 1);
      if (destroyed) return;
      try { fn(); } catch (e) { if (window.console) console.error(e); }
    }, ms);
    timers.push(id);
    return id;
  }
  function isFlying(cardId) {
    if (ANIM.hidden[cardId]) return true;
    for (var i = 0; i < ANIM.flights.length; i++) {
      if (ANIM.flights[i].card && ANIM.flights[i].card.id === cardId) return true;
    }
    return false;
  }

  /* Web Audio — 맑고 단단한 아크릴 화투장 \"딱!\" 합성 (DGSound 음소거·볼륨 설정을 그대로 따름) */
  var hwCtx = null, hwMaster = null;
  function ensureHwCtx() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!hwCtx) {
      try {
        hwCtx = new AC();
        hwMaster = hwCtx.createGain();
        hwMaster.gain.value = 0.7;
        hwMaster.connect(hwCtx.destination);
      } catch (e) { hwCtx = null; hwMaster = null; }
    }
    if (hwCtx && hwCtx.state === 'suspended') { try { hwCtx.resume(); } catch (e) {} }
    return hwCtx;
  }
  function hwOutputGain() {
    var st = (SND.getSettings ? SND.getSettings() : null) || { mute: false, vol: 0.7 };
    if (st.mute || !(st.vol > 0)) return 0;
    if (SND.isMuted && SND.isMuted()) return 0;
    return Math.pow(st.vol, 1.5) * 0.9;
  }
  function hwClackLayer(ctxA, t0, o) {
    var sr = ctxA.sampleRate;
    /* 1) 짧은 고역대 노이즈 어택 — 단단한 플라스틱/나무 테가 부딪히는 소리 */
    var nd = o.noiseDur || 0.026;
    var buf = ctxA.createBuffer(1, Math.max(1, Math.floor(sr * nd)), sr);
    var dat = buf.getChannelData(0);
    for (var i = 0; i < dat.length; i++) {
      dat[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / dat.length, 3.4);
    }
    var src = ctxA.createBufferSource(); src.buffer = buf;
    var bp = ctxA.createBiquadFilter(); bp.type = 'bandpass';
    bp.frequency.setValueAtTime(o.noiseFreq || 4000, t0); bp.Q.value = 0.9;
    var hp = ctxA.createBiquadFilter(); hp.type = 'highpass';
    hp.frequency.setValueAtTime(o.hp || 1500, t0);
    var ng = ctxA.createGain();
    ng.gain.setValueAtTime(Math.max(0.0002, o.gain * (o.noiseAmt == null ? 0.95 : o.noiseAmt)), t0);
    ng.gain.exponentialRampToValueAtTime(0.0001, t0 + nd);
    src.connect(bp); bp.connect(hp); hp.connect(ng); ng.connect(hwMaster);
    src.start(t0); src.stop(t0 + nd + 0.01);

    /* 2) 공명 부분음 — 맑은 상부배음 + 단단한 바디감 */
    var f1 = (o.f1 || 2500) * (1 + (Math.random() * 0.03 - 0.015));
    var body = (o.body || 430) * (1 + (Math.random() * 0.03 - 0.015));
    var parts = [
      [f1, 0.058, 0.62, 'triangle'],
      [f1 * 1.58, 0.032, 0.34, 'sine'],
      [f1 * 2.36, 0.020, 0.20, 'sine'],
      [body, 0.072, 0.46, 'sine'],
      [body * 0.47, 0.058, 0.28, 'triangle']
    ];
    for (var p = 0; p < parts.length; p++) {
      var osc = ctxA.createOscillator();
      osc.type = parts[p][3];
      osc.frequency.setValueAtTime(parts[p][0], t0);
      var g = ctxA.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.gain * parts[p][2]), t0 + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + parts[p][1]);
      osc.connect(g); g.connect(hwMaster);
      osc.start(t0); osc.stop(t0 + parts[p][1] + 0.02);
    }
  }
  function playHwatuClack(kind) {
    kind = kind || 'hit';
    HITS.push({ kind: kind, at: nowMs() });
    if (HITS.length > 48) HITS.shift();
    var out = hwOutputGain();
    if (out <= 0) return;
    var ctxA = ensureHwCtx(); if (!ctxA || !hwMaster) return;
    try {
      hwMaster.gain.setTargetAtTime(out, ctxA.currentTime, 0.008);
      var t = ctxA.currentTime + 0.002;
      if (kind === 'match' || kind === 'combo') {
        /* 매칭 성공 — 맑은 \"딱!\" 2연타 (따닥은 3연타) */
        hwClackLayer(ctxA, t, { gain: 0.64, f1: 2460, body: 430, noiseFreq: 3900 });
        hwClackLayer(ctxA, t + 0.056, { gain: 0.74, f1: 2780, body: 480, noiseFreq: 4400, hp: 1650 });
        if (kind === 'combo') hwClackLayer(ctxA, t + 0.112, { gain: 0.70, f1: 3040, body: 510, noiseFreq: 4700, hp: 1750 });
      } else if (kind === 'bomb') {
        hwClackLayer(ctxA, t, { gain: 0.70, f1: 2300, body: 400, noiseFreq: 3600 });
        hwClackLayer(ctxA, t + 0.052, { gain: 0.72, f1: 2550, body: 430, noiseFreq: 4000 });
        hwClackLayer(ctxA, t + 0.104, { gain: 0.78, f1: 2850, body: 470, noiseFreq: 4400, hp: 1700 });
      } else if (kind === 'felt') {
        /* 빈 바닥에 내려놓을 때 — 조금 더 부드러운 \"탁\" */
        hwClackLayer(ctxA, t, { gain: 0.48, f1: 1720, body: 245, noiseFreq: 2300, hp: 650, noiseAmt: 0.72, noiseDur: 0.032 });
      } else if (kind === 'taken') {
        /* 먹은 패가 먹은 패 칸에 정리될 때 — 작은 \"톡\" */
        hwClackLayer(ctxA, t, { gain: 0.23, f1: 2080, body: 320, noiseFreq: 2950, hp: 1050, noiseAmt: 0.6, noiseDur: 0.02 });
      } else {
        /* 바닥 패 위에 맞대어 치는 소리 — 맑고 단단한 \"딱!\" */
        hwClackLayer(ctxA, t, { gain: 0.68, f1: 2520, body: 430, noiseFreq: 4000 });
      }
    } catch (e) {}
  }

  /* 비행 · 충돌 흔들림 · 충격 링 */
  function launchFlight(o) {
    var f = {
      card: o.card, from: o.from, to: o.to, t0: nowMs(), dur: Math.max(1, o.dur || 300),
      arc: o.arc || 0, lift: o.lift == null ? 16 : o.lift, flip: !!o.flip, rot: o.rot || 0,
      onLand: o.onLand
    };
    ANIM.flights.push(f);
    if (animInstant()) finishFlight(f);
    else realLater(function () { finishFlight(f); }, f.dur + 300);   /* rAF가 멈춘 환경용 백업 타이머 */
    return f;
  }
  function finishFlight(f) {
    if (!f || f.done) return;
    f.done = true;
    var k = ANIM.flights.indexOf(f);
    if (k >= 0) ANIM.flights.splice(k, 1);
    if (f.onLand) f.onLand();
  }
  /* 매 프레임 가장 먼저 — 화면에서 패가 목적지에 "딱" 닿는 그 프레임에 충돌 처리 */
  function settleDueFlights(now) {
    for (var guard = 0; guard < 24; guard++) {
      var due = null;
      for (var i = 0; i < ANIM.flights.length; i++) {
        var f = ANIM.flights[i];
        if (!f.done && now - f.t0 >= f.dur) { due = f; break; }
      }
      if (!due) break;
      finishFlight(due);
    }
  }
  function addBump(cardId, amp) {
    ANIM.bumps.push({ id: cardId, t0: nowMs(), dur: 280, amp: amp || 5 });
    if (ANIM.bumps.length > 16) ANIM.bumps.shift();
  }
  function bumpOf(cardId, now) {
    var best = null;
    for (var i = ANIM.bumps.length - 1; i >= 0; i--) {
      var b = ANIM.bumps[i];
      if (b.id !== cardId) continue;
      var k = (now - b.t0) / b.dur;
      if (k >= 0 && k < 1) { best = b; break; }
    }
    if (!best) return null;
    var kk = (now - best.t0) / best.dur, d = 1 - kk;
    return {
      dx: Math.sin(kk * Math.PI * 5) * best.amp * d,
      dy: Math.sin(kk * Math.PI * 3) * best.amp * 0.4 * d,
      rot: Math.sin(kk * Math.PI * 4) * 0.038 * d
    };
  }
  function addRing(rect, color) {
    if (!rect) return;
    ANIM.rings.push({ x: rect.x + rect.w / 2, y: rect.y + rect.h / 2, w: rect.w, h: rect.h, t0: nowMs(), dur: 330, color: color || '#fff2a8' });
    if (ANIM.rings.length > 8) ANIM.rings.shift();
  }
  function fieldRectMap() {
    var m = {}, rs = fieldRects();
    for (var i = 0; i < rs.length; i++) m[rs[i].card.id] = { x: rs[i].x, y: rs[i].y, w: rs[i].w, h: rs[i].h };
    return m;
  }
  function takenRowGeom(p) {
    var list = S.taken[p].slice().sort(cmpTaken);
    var n = list.length;
    var step = TAKEN_STEP, total = 0;
    if (n > 1) {
      var availW = CW - TAKEN_SAFE_X - 10;
      step = Math.min(TAKEN_STEP, Math.max(8, Math.floor((availW - TAKEN_W) / (n - 1))));
    }
    if (n) total = (n - 1) * step + TAKEN_W;
    var x0 = Math.max(TAKEN_SAFE_X, Math.round((CW - total) / 2));
    if (n && x0 + total > CW - 8) x0 = Math.max(8, CW - 8 - total);
    return { list: list, x0: x0, step: step, total: total };
  }
  function takenMap() {
    var m = {};
    for (var p = 0; p < 2; p++) {
      var g = takenRowGeom(p);
      var y = p === 1 ? AI_TAKEN_Y : PLAYER_TAKEN_Y;
      for (var i = 0; i < g.list.length; i++) {
        m[g.list[i].id] = { card: g.list[i], p: p, x: g.x0 + i * g.step, y: y, w: TAKEN_W, h: TAKEN_H };
      }
    }
    return m;
  }
  function takenSlotRect(p, card) {
    var g = takenRowGeom(p);
    var idx = g.list.indexOf(card); if (idx < 0) idx = g.list.length - 1;
    return { x: g.x0 + idx * g.step, y: p === 1 ? AI_TAKEN_Y : PLAYER_TAKEN_Y, w: TAKEN_W, h: TAKEN_H };
  }
  function deckTopRect() { return { x: DECK_X, y: DECK_Y, w: DECK_W, h: DECK_H }; }
  function handCardSourceRect(p, idx) {
    if (p === 0) {
      var rs = handRects();
      for (var i = 0; i < rs.length; i++) if (rs[i].i === idx) return { x: rs[i].x, y: rs[i].y, w: rs[i].w, h: rs[i].h };
      return { x: CW / 2 - HAND_W / 2, y: HAND_Y0, w: HAND_W, h: HAND_H };
    }
    var n = S.hands[1].length;
    var backsW = n ? AI_BACK_W + (n - 1) * AI_BACK_STEP : AI_BACK_W;
    return { x: (CW - backsW) / 2 + idx * AI_BACK_STEP, y: AI_BACK_Y, w: AI_BACK_W, h: AI_BACK_H };
  }
  function removePendingFieldCards(ctxObj) {
    var ids = ctxObj && ctxObj.pendingFieldIds;
    if (!ids || !ids.length) return;
    var arr = [];
    for (var i = 0; i < S.field.length; i++) if (ids.indexOf(S.field[i].id) >= 0) arr.push(S.field[i]);
    removeFromField(arr);
    for (var k = 0; k < ids.length; k++) { delete ANIM.hidden[ids[k]]; }
    ctxObj.pendingFieldIds = null;
  }
  /* 먹은 패가 양쪽 먹은 패 영역으로 순서대로 날아가는 연출 */
  function animateTakenTransitions(preMap, sourceRects, done) {
    var post = takenMap();
    var moves = [];
    for (var id in post) {
      if (!Object.prototype.hasOwnProperty.call(post, id)) continue;
      var pp = post[id], pre = preMap ? preMap[id] : null;
      if (!pre || pre.p !== pp.p) {
        var src = (sourceRects && sourceRects[id]) || (pre ? { x: pre.x, y: pre.y, w: pre.w, h: pre.h } : null);
        if (src) moves.push({ card: pp.card, src: { x: src.x, y: src.y, w: src.w, h: src.h }, dst: pp });
      }
    }
    if (!moves.length) { updateAll(); done(); return; }
    moves.sort(function (a, b) { return (a.dst.p - b.dst.p) || (a.dst.x - b.dst.x); });
    for (var h = 0; h < moves.length; h++) ANIM.hidden[moves[h].card.id] = true;
    var remaining = moves.length;
    for (var k = 0; k < moves.length; k++) {
      (function (mv, delay) {
        var go = function () {
          launchFlight({
            card: mv.card, from: mv.src, to: { x: mv.dst.x, y: mv.dst.y, w: TAKEN_W, h: TAKEN_H },
            dur: FLY_TAKEN_MS, arc: 12, lift: 8,
            onLand: function () {
              delete ANIM.hidden[mv.card.id];
              playHwatuClack('taken');
              remaining--;
              if (remaining === 0) { updateAll(); done(); }
            }
          });
        };
        if (animInstant() || delay <= 0) go();
        else realLater(go, delay);
      })(moves[k], animInstant() ? 0 : k * TAKEN_STAGGER_MS);
    }
    updateAll();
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

  /* 한 장 내기 — handIdx 패를 내고 덱 뒤집기까지 한 차례 진행 (느린 포물선 비행 + 충돌 \"딱!\") */
  function playHand(p, idx, opts) {
    opts = opts || {};
    if (S.over || S.busy || !isTurnPhase(p)) return false;
    var hand = S.hands[p];
    if (idx < 0 || idx >= hand.length) return false;
    var card = hand[idx];

    /* 보너스피: 차례를 소모하지 않고 먹은 뒤 덱에서 한 장 보충 */
    if (card.t === 'bonus') {
      S.busy = true;
      S.hoverIdx = -1;
      var bSrc = handCardSourceRect(p, idx);
      hand.splice(idx, 1);
      S.taken[p].push(card);
      addEvent('bonus', p, card.id);
      showBanner(p === 0 ? '보너스피 +2!' : 'AI 보너스피 +2', 'bonus');
      SND.play('pickup');
      if (S.deck.length) hand.push(S.deck.pop());
      var bDst = takenSlotRect(p, card);
      launchFlight({
        card: card, from: bSrc, to: bDst, dur: FLY_HAND_MS - 70, arc: 18,
        onLand: function () {
          playHwatuClack('taken');
          if (S.hands[0].length === 0 && S.hands[1].length === 0 && S.deck.length === 0) { finishTurn(p); return; }
          if (isTurnPhase(p)) { S.busy = false; updateAll(); }
        }
      });
      updateAll();
      return true;
    }

    S.busy = true;
    S.hoverIdx = -1;
    var src = handCardSourceRect(p, idx);
    hand.splice(idx, 1);
    S.lastPlay = card;
    addEvent('play', p, card.id);

    var sameOnField = S.field.filter(function (c) { return c.m === card.m; });
    var handSame = 0;
    for (var i = 0; i < hand.length; i++) if (hand[i].m === card.m) handSame++;
    var holdCount = handSame + 1;

    /* 💣 폭탄: 같은 달 3장 보유 + 바닥에 4번째 1장 → 3장 동시에 내고 4장 획득 */
    if (holdCount >= 3 && sameOnField.length === 1) {
      var target = sameOnField[0];
      var fmapB = fieldRectMap();
      var tr = fmapB[target.id] || { x: DECK_X, y: DECK_Y, w: DECK_W, h: DECK_H };
      var extraCards = [], extraRects = [];
      for (var hj = 0; hj < hand.length && extraCards.length < 2; hj++) {
        if (hand[hj].m === card.m) {
          extraRects.push(handCardSourceRect(p, hj));
          extraCards.push(hand[hj]);
        }
      }
      launchFlight({
        card: card, from: src, to: tr, dur: FLY_HAND_MS, arc: 30,
        onLand: function () {
          playHwatuClack('bomb');
          addRing(tr, '#ffb347');
          addBump(target.id, 7);
          showBanner('💣 폭탄! ×2', 'boom');
          SND.play('boom');
          shakeScreen();
          var preT = takenMap();
          var fromMap = {};
          var frNow = fieldRectMap();
          fromMap[target.id] = frNow[target.id] || tr;
          fromMap[card.id] = tr;
          for (var ex = 0; ex < extraCards.length; ex++) {
            var k = hand.indexOf(extraCards[ex]);
            if (k >= 0) hand.splice(k, 1);
            fromMap[extraCards[ex].id] = extraRects[ex] || tr;
          }
          var four = [target, card].concat(extraCards);
          removeFromField([target]);
          takeCards(p, four, '폭탄');
          addEvent('폭탄', p, { month: card.m, cards: four.map(function (c) { return c.id; }) });
          S.shake++;
          if (hand.length > 0) stealPi(1 - p, p, 1, '폭탄');
          animateTakenTransitions(preT, fromMap, function () {
            flipDeck(p, { played: card, mode: 'afterBomb', playedRect: tr });
          });
        }
      });
      return true;
    }

    /* 🫨 흔들기: 바닥에 없는 달 3장 보유 + 선언 */
    if (opts.shake && sameOnField.length === 0 && holdCount >= 3) {
      S.shake++;
      addEvent('흔들기', p, card.m);
      showBanner('🫨 흔들기! ×2', 'shake');
      SND.play('alert');
    }

    /* 바닥에 같은 달 없음 → 바닥에 내려놓고 덱 뒤집기 */
    if (sameOnField.length === 0) {
      S.field.push(card);
      sortField();
      addEvent('toField', p, card.id);
      var dst0 = fieldRectMap()[card.id] || fieldFallbackRect();
      launchFlight({
        card: card, from: src, to: dst0, dur: FLY_HAND_MS, arc: 30,
        onLand: function () {
          playHwatuClack('felt');
          addRing(dst0);
          addBump(card.id, 5);
          flipDeck(p, { played: card, mode: 'open', playedRect: dst0 });
        }
      });
      updateAll();
      return true;
    }

    /* 바닥 1장과 같은 달 → 그 패 위에 딱! 맞대고 먹기 */
    if (sameOnField.length === 1) {
      var fcard = sameOnField[0];
      var tr1 = fieldRectMap()[fcard.id] || fieldFallbackRect();
      launchFlight({
        card: card, from: src, to: tr1, dur: FLY_HAND_MS, arc: 30,
        onLand: function () {
          playHwatuClack('match');
          addRing(tr1);
          addBump(fcard.id, 6);
          var preT = takenMap();
          var fromMap = {}; fromMap[card.id] = tr1; fromMap[fcard.id] = tr1;
          removeFromField([fcard]);
          takeCards(p, [card, fcard], 'take');
          SND.play('capture');
          animateTakenTransitions(preT, fromMap, function () {
            flipDeck(p, { played: card, mode: 'matched1', takenPair: [card, fcard], playedRect: tr1 });
          });
        }
      });
      return true;
    }

    /* 바닥 2장과 같은 달 → 두 패 위에 맞대고, 덱 결과에 따라 따닥/3장 획득 */
    if (sameOnField.length === 2) {
      var pair2 = sameOnField.slice(0, 2);
      var fm2 = fieldRectMap();
      var r0 = fm2[pair2[0].id] || fieldFallbackRect();
      var r1 = fm2[pair2[1].id] || r0;
      var over = { x: r0.x + 14, y: r0.y - 10, w: r0.w, h: r0.h };
      launchFlight({
        card: card, from: src, to: over, dur: FLY_HAND_MS, arc: 30,
        onLand: function () {
          playHwatuClack('match');
          addRing(over);
          ANIM.pending = {
            t0: nowMs(),
            fieldIds: [pair2[0].id, pair2[1].id],
            cards: [
              { card: pair2[1], x: r1.x, y: r1.y, w: r1.w, h: r1.h },
              { card: pair2[0], x: r0.x, y: r0.y, w: r0.w, h: r0.h },
              { card: card, x: over.x, y: over.y, w: over.w, h: over.h }
            ]
          };
          ANIM.hidden[pair2[0].id] = true; ANIM.hidden[pair2[1].id] = true;
          var prects = {};
          prects[card.id] = over; prects[pair2[0].id] = r0; prects[pair2[1].id] = r1;
          updateAll();
          flipDeck(p, { played: card, mode: 'matched2', pending3: [card].concat(pair2), pendingRects: prects, playedRect: over, pendingFieldIds: [pair2[0].id, pair2[1].id] });
        }
      });
      return true;
    }

    /* 바닥에 3장(뻑 스택) + 내 4번째 패 */
    var three = sameOnField.slice(0, 3);
    var fm3 = fieldRectMap();
    var tr3 = fm3[three[0].id] || fieldFallbackRect();
    launchFlight({
      card: card, from: src, to: tr3, dur: FLY_HAND_MS, arc: 30,
      onLand: function () {
        playHwatuClack('match');
        addRing(tr3);
        var preT = takenMap();
        var fromMap = {}; fromMap[card.id] = tr3;
        for (var ti = 0; ti < three.length; ti++) {
          fromMap[three[ti].id] = fm3[three[ti].id] || tr3;
          addBump(three[ti].id, 5);
        }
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
        animateTakenTransitions(preT, fromMap, function () {
          flipDeck(p, { played: card, mode: 'afterTake4', playedRect: tr3 });
        });
      }
    });
    return true;
  }

  /* 덱 뒤집기 — 뒤집힌 패가 포물선으로 날아가 충돌하는 순간 규칙 적용 + \"딱!\" */
  function flipDeck(p, ctxObj) {
    if (S.deck.length === 0) { resolveEndOfTurn(p, ctxObj); return; }
    var f = S.deck.pop();
    S.lastFlip = f;
    addEvent('flip', p, f.id);
    SND.play('open');
    var from = deckTopRect();

    /* 보너스피: 먹고 한 장 더 뒤집기 */
    if (f.t === 'bonus') {
      S.taken[p].push(f);
      addEvent('bonus', p, f.id);
      showBanner(p === 0 ? '보너스피 +2!' : 'AI 보너스피 +2', 'bonus');
      SND.play('pickup');
      var bdst = takenSlotRect(p, f);
      launchFlight({
        card: f, from: from, to: bdst, dur: FLY_DECK_MS, arc: 20, flip: true,
        onLand: function () {
          playHwatuClack('taken');
          flipDeck(p, ctxObj);
        }
      });
      updateAll();
      return;
    }

    var mode = ctxObj.mode;
    var lastOne = S.hands[p].length === 0;
    var pendingRects = ctxObj.pendingRects || null;
    var fallbackRect = fieldFallbackRect();

    /* 쪽: 바닥에 없어 낸 패 + 뒤집은 패가 같은 달 */
    if (mode === 'open' && f.m === ctxObj.played.m) {
      var trA = fieldRectMap()[ctxObj.played.id] || ctxObj.playedRect || fallbackRect;
      launchFlight({
        card: f, from: from, to: trA, dur: FLY_DECK_MS, arc: 22, flip: true,
        onLand: function () {
          playHwatuClack('match');
          addRing(trA);
          var preT = takenMap();
          var fromMap = {}; fromMap[ctxObj.played.id] = trA; fromMap[f.id] = trA;
          removeFromField([ctxObj.played]);
          takeCards(p, [ctxObj.played, f], '쪽');
          showBanner('쪽! 피 1장', 'hot');
          SND.play('snap'); SND.play('hit');
          if (!lastOne) stealPi(1 - p, p, 1, '쪽');
          animateTakenTransitions(preT, fromMap, function () { resolveEndOfTurn(p, ctxObj); });
        }
      });
      return;
    }

    /* 뻑: 바닥 1장과 맞춰 먹었는데 뒤집은 패도 같은 달 → 3장 모두 바닥 (마지막 패 제외) */
    if (mode === 'matched1' && f.m === ctxObj.played.m) {
      var trB = ctxObj.playedRect || fallbackRect;
      launchFlight({
        card: f, from: from, to: trB, dur: FLY_DECK_MS, arc: 22, flip: true,
        onLand: function () {
          if (!lastOne) {
            playHwatuClack('hit');
            addRing(trB, '#ff9db0');
            undoTake(p, ctxObj.takenPair);
            removeFromField([ctxObj.played]);
            S.field.push(ctxObj.played, ctxObj.takenPair[1], f);
            sortField();
            S.ppeok[f.m] = p;
            addEvent('뻑', p, f.m);
            showBanner('뻑! 세 장 쌓임', 'bad');
            SND.play('wrong'); SND.play('snap');
            updateAll();
            addBump(ctxObj.played.id, 6); addBump(ctxObj.takenPair[1].id, 5); addBump(f.id, 6);
            resolveEndOfTurn(p, ctxObj);
            return;
          }
          /* 마지막 패: 뻑 없이 그냥 먹음 */
          playHwatuClack('taken');
          var preT = takenMap();
          var fromMap = {}; fromMap[f.id] = trB;
          takeCards(p, [f], 'take');
          animateTakenTransitions(preT, fromMap, function () { resolveEndOfTurn(p, ctxObj); });
        }
      });
      return;
    }

    /* 따닥: 바닥 2장 + 낸 패 + 뒤집은 패 같은 달 → 4장 획득 */
    if (mode === 'matched2' && f.m === ctxObj.played.m) {
      var trC = ctxObj.playedRect || fallbackRect;
      launchFlight({
        card: f, from: from, to: trC, dur: FLY_DECK_MS, arc: 22, flip: true,
        onLand: function () {
          playHwatuClack('combo');
          addRing(trC, '#ffe27a');
          var preT = takenMap();
          var fromMap = {};
          if (pendingRects) { for (var pid in pendingRects) if (Object.prototype.hasOwnProperty.call(pendingRects, pid)) fromMap[pid] = pendingRects[pid]; }
          fromMap[f.id] = trC;
          ANIM.pending = null;
          removePendingFieldCards(ctxObj);
          takeCards(p, ctxObj.pending3.concat([f]), '따닥');
          showBanner('따닥! 피 1장', 'hot');
          SND.play('snap'); SND.play('combo');
          if (!lastOne) stealPi(1 - p, p, 1, '따닥');
          animateTakenTransitions(preT, fromMap, function () { resolveEndOfTurn(p, ctxObj); });
        }
      });
      return;
    }

    /* matched2이지만 뒤집힌 패는 다른 달 → 낸 패+바닥 2장(3장)이 먼저 내 먹은 패로 */
    var sf = S.field.filter(function (c) { return c.m === f.m; });
    var hadPending = (mode === 'matched2');
    if (hadPending) ctxObj.mode = 'afterTake3';

    if (sf.length >= 1) {
      var trF = fieldRectMap()[sf[0].id] || fallbackRect;
      launchFlight({
        card: f, from: from, to: trF, dur: FLY_DECK_MS, arc: 22, flip: true,
        onLand: function () {
          playHwatuClack('match');
          addRing(trF);
          var preT = takenMap();
          var fromMap = {};
          if (hadPending) {
            if (pendingRects) { for (var pid2 in pendingRects) if (Object.prototype.hasOwnProperty.call(pendingRects, pid2)) fromMap[pid2] = pendingRects[pid2]; }
            ANIM.pending = null;
            removePendingFieldCards(ctxObj);
            takeCards(p, ctxObj.pending3, 'take');
          }
          var sfRects = fieldRectMap();
          fromMap[f.id] = trF;
          for (var si = 0; si < sf.length; si++) fromMap[sf[si].id] = sfRects[sf[si].id] || trF;
          removeFromField(sf);
          takeCards(p, [f].concat(sf), 'take');
          SND.play('capture');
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
          animateTakenTransitions(preT, fromMap, function () { resolveEndOfTurn(p, ctxObj); });
        }
      });
      return;
    }

    /* 바닥에 같은 달 없음 → 뒤집힌 패를 바닥에 내려놓기 */
    var preTPend = hadPending ? takenMap() : null;
    var pendFrom = {};
    if (hadPending && pendingRects) { for (var pid3 in pendingRects) if (Object.prototype.hasOwnProperty.call(pendingRects, pid3)) pendFrom[pid3] = pendingRects[pid3]; }
    var dstZ;
    if (hadPending) {
      /* 맞대어 대기 중인 바닥 2장은 아직 field에 남아 있으므로, 그 2장을 뺀 최종 배치를 미리 계산해 목적지로 삼는다 */
      var simField = S.field.filter(function (c) { return !(ctxObj.pendingFieldIds && ctxObj.pendingFieldIds.indexOf(c.id) >= 0); });
      simField.push(f); simField.sort(cmpField);
      var realField = S.field; S.field = simField;
      dstZ = fieldRectMap()[f.id] || fallbackRect;
      S.field = realField;
    } else {
      S.field.push(f);
      sortField();
      addEvent('toField', p, f.id);
      dstZ = fieldRectMap()[f.id] || fallbackRect;
    }
    launchFlight({
      card: f, from: from, to: dstZ, dur: FLY_DECK_MS, arc: 22, flip: true,
      onLand: function () {
        playHwatuClack('felt');
        addRing(dstZ);
        addBump(f.id, 5);
        if (hadPending) {
          ANIM.pending = null;
          removePendingFieldCards(ctxObj);
          S.field.push(f);
          sortField();
          addEvent('toField', p, f.id);
          takeCards(p, ctxObj.pending3, 'take');
          animateTakenTransitions(preTPend, pendFrom, function () { resolveEndOfTurn(p, ctxObj); });
        } else {
          resolveEndOfTurn(p, ctxObj);
        }
      }
    });
    updateAll();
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

  /* ── 실제 화투장 48장 벡터 도안 V3 (굵은 먹선 · 진한 원색 · 100×142 논리 좌표) ── */
  var HW = {
    ink: '#111111', red: '#d61a1a', redD: '#9c0f0f', redL: '#ff4d4d',
    yellow: '#f7c600', yellowD: '#c99a00', orange: '#f27a12',
    green: '#1c7c2c', greenD: '#0f5220', greenL: '#3aa84a',
    blue: '#1654c8', blueD: '#0c3486', blueL: '#5b93e8',
    pink: '#f2557f', pinkL: '#ffa0bd', purple: '#6a2fb0', purpleL: '#c0a0ff',
    brown: '#8a4a1e', brownD: '#4a2410', tan: '#d69a4a',
    white: '#fffdf2', cream: '#ffe9a8', sky: '#4a7aa8', navy: '#0f2a5e', plum: '#2a103e'
  };

  function hwDot(c, x, y, r, col, lw) {
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = col; c.fill();
    if (lw) { c.strokeStyle = HW.ink; c.lineWidth = lw; c.stroke(); }
  }

  function hwStroke(c, pts, lw, col) {
    if (!pts || pts.length < 2) return;
    c.save();
    c.strokeStyle = col || HW.ink; c.lineWidth = lw || 2; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length - 1; i++) {
      var mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
      c.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
    }
    var last = pts[pts.length - 1];
    c.lineTo(last[0], last[1]);
    c.stroke();
    c.restore();
  }

  function hwOval(c, cx, cy, rx, ry, rot, fill, lw) {
    c.save(); c.translate(cx, cy); c.rotate(rot || 0);
    c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    c.fillStyle = fill; c.fill();
    if (lw !== 0) { c.strokeStyle = HW.ink; c.lineWidth = lw || 2.4; c.stroke(); }
    c.restore();
  }

  function hwBurst(c, cx, cy, r, n, rot, lw) {
    c.save(); c.strokeStyle = HW.ink; c.lineWidth = lw || 3.4; c.lineCap = 'round';
    for (var i = 0; i < n; i++) {
      var a = (rot || 0) + i * Math.PI * 2 / n;
      var len = r * (0.8 + 0.2 * (((i * 5) % 4) / 3));
      c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len); c.stroke();
    }
    c.beginPath(); c.arc(cx, cy, (lw || 3.4) * 1.15, 0, Math.PI * 2); c.fillStyle = HW.ink; c.fill();
    c.restore();
  }

  function hwLeafV3(c, x, y, len, wid, ang, fill, lw) {
    c.save(); c.translate(x, y); c.rotate(ang);
    c.beginPath(); c.moveTo(0, 0);
    c.bezierCurveTo(len * 0.22, -wid, len * 0.78, -wid * 0.82, len, 0);
    c.bezierCurveTo(len * 0.78, wid * 0.82, len * 0.22, wid, 0, 0);
    c.closePath(); c.fillStyle = fill; c.fill();
    c.strokeStyle = HW.ink; c.lineWidth = lw || 2.2; c.lineJoin = 'round'; c.stroke();
    c.restore();
  }

  function hwRibbonV3(c, label, kind) {
    c.save();
    c.translate(50, 76); c.rotate(-0.42);
    var L = 122, W = 30;
    c.fillStyle = HW.ink; c.fillRect(-L / 2 - 4, -W / 2 - 4, L + 8, W + 8);
    c.fillStyle = HW.white; c.fillRect(-L / 2 - 1.6, -W / 2 - 1.6, L + 3.2, W + 3.2);
    var fill = kind === 'cheong' ? '#1654c8' : '#e01414';
    c.fillStyle = fill; c.fillRect(-L / 2, -W / 2, L, W);
    c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(-L / 2, W / 2 - 5, L, 5);
    if (label) {
      c.fillStyle = '#fffdf2'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '900 20px ' + FONT;
      var chars = label.split('');
      for (var i = 0; i < chars.length; i++) c.fillText(chars[i], (i - (chars.length - 1) / 2) * 23, 1.5);
    } else {
      c.strokeStyle = 'rgba(255,253,242,.9)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(-L / 2 + 12, -W / 2 + 5); c.lineTo(-L / 2 + 12, W / 2 - 5); c.stroke();
      c.beginPath(); c.moveTo(L / 2 - 12, -W / 2 + 5); c.lineTo(L / 2 - 12, W / 2 - 5); c.stroke();
    }
    c.restore();
  }

  function hwCraneV3(c, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s); c.lineJoin = 'round'; c.lineCap = 'round';
    /* 다리 */
    c.strokeStyle = HW.ink; c.lineWidth = 3.2;
    c.beginPath(); c.moveTo(-10, 7); c.lineTo(-30, 17); c.moveTo(-8, 10); c.lineTo(-27, 22); c.stroke();
    /* 꼬리 검은 깃 */
    c.fillStyle = HW.ink;
    c.beginPath(); c.moveTo(0, 1); c.bezierCurveTo(12, -4, 26, 4, 33, 16); c.bezierCurveTo(22, 15, 10, 14, 0, 10); c.closePath(); c.fill();
    /* 몸통 흰색 */
    c.beginPath(); c.ellipse(0, 4, 20, 11, -0.16, 0, Math.PI * 2);
    c.fillStyle = HW.white; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 3.2; c.stroke();
    /* 날개 */
    c.beginPath(); c.moveTo(-4, 1); c.bezierCurveTo(-12, -18, -16, -32, -2, -37); c.bezierCurveTo(9, -29, 11, -14, 9, 0); c.closePath();
    c.fillStyle = HW.white; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 3; c.stroke();
    c.beginPath(); c.moveTo(-3, -34); c.bezierCurveTo(-5, -22, -2, -12, 4, -1); c.bezierCurveTo(7, -14, 5, -26, -3, -34); c.closePath(); c.fillStyle = HW.ink; c.fill();
    /* 목 */
    c.strokeStyle = HW.ink; c.lineWidth = 14; c.beginPath(); c.moveTo(11, 2); c.quadraticCurveTo(27, -3, 24, -22); c.stroke();
    c.strokeStyle = HW.white; c.lineWidth = 7; c.beginPath(); c.moveTo(11, 2); c.quadraticCurveTo(27, -3, 24, -22); c.stroke();
    /* 머리 */
    c.beginPath(); c.arc(24, -24, 6.8, 0, Math.PI * 2); c.fillStyle = HW.white; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 3; c.stroke();
    /* 붉은 머리꼭지 */
    c.beginPath(); c.arc(22, -31.5, 3.6, 0, Math.PI * 2); c.fillStyle = HW.red; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 1.6; c.stroke();
    /* 부리 */
    c.beginPath(); c.moveTo(29, -26); c.lineTo(43, -22.5); c.lineTo(29, -20); c.closePath(); c.fillStyle = HW.ink; c.fill();
    c.beginPath(); c.arc(26, -24.5, 1.4, 0, Math.PI * 2); c.fillStyle = HW.ink; c.fill();
    c.restore();
  }

  function hwPlumV3(c, cx, cy, r, petal, core) {
    for (var i = 0; i < 5; i++) {
      var a = -Math.PI / 2 + i * Math.PI * 2 / 5;
      var px = cx + Math.cos(a) * r * 0.58, py = cy + Math.sin(a) * r * 0.58;
      c.beginPath(); c.arc(px, py, r * 0.52, 0, Math.PI * 2);
      c.fillStyle = petal; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = Math.max(1.9, r * 0.12); c.stroke();
    }
    c.beginPath(); c.arc(cx, cy, r * 0.28, 0, Math.PI * 2); c.fillStyle = core || HW.yellow; c.fill();
    c.strokeStyle = HW.ink; c.lineWidth = Math.max(1.2, r * 0.07); c.stroke();
    c.fillStyle = HW.ink;
    for (var j = 0; j < 5; j++) { var b = j * Math.PI * 2 / 5 + 0.3; c.beginPath(); c.arc(cx + Math.cos(b) * r * 0.15, cy + Math.sin(b) * r * 0.15, Math.max(0.9, r * 0.05), 0, Math.PI * 2); c.fill(); }
  }

  function hwSakuraV3(c, cx, cy, r, rot, fill) {
    c.save(); c.translate(cx, cy); c.rotate(rot || 0);
    for (var i = 0; i < 5; i++) {
      c.save(); c.rotate(i * Math.PI * 2 / 5);
      c.beginPath();
      c.moveTo(0, 0);
      c.bezierCurveTo(-r * 0.46, -r * 0.16, -r * 0.52, -r * 0.64, -r * 0.18, -r * 0.90);
      c.lineTo(0, -r * 0.68);
      c.lineTo(r * 0.18, -r * 0.90);
      c.bezierCurveTo(r * 0.52, -r * 0.64, r * 0.46, -r * 0.16, 0, 0);
      c.closePath();
      c.fillStyle = fill || HW.white; c.fill();
      c.strokeStyle = HW.ink; c.lineWidth = Math.max(1.9, r * 0.11); c.lineJoin = 'round'; c.stroke();
      c.restore();
    }
    c.beginPath(); c.arc(0, 0, r * 0.20, 0, Math.PI * 2); c.fillStyle = HW.red; c.fill();
    c.strokeStyle = HW.ink; c.lineWidth = Math.max(1, r * 0.05); c.stroke();
    c.strokeStyle = HW.yellow; c.lineWidth = Math.max(1, r * 0.05);
    for (var j = 0; j < 7; j++) {
      var a = j * Math.PI * 2 / 7;
      c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * r * 0.34, Math.sin(a) * r * 0.34); c.stroke();
    }
    c.restore();
  }

  function hwCurtainV3(c, x, y, w, h) {
    c.save();
    var cols = ['#e01414', '#f7c600', '#1c7c2c', '#1654c8', '#8a2fb0', '#fffdf2', '#e01414', '#f7c600'];
    var n = cols.length, sw = w / n;
    for (var i = 0; i < n; i++) { c.fillStyle = cols[i]; c.fillRect(x + i * sw, y, sw + 0.5, h); }
    c.strokeStyle = HW.ink; c.lineWidth = 2.6;
    for (var j = 0; j <= n; j++) { c.beginPath(); c.moveTo(x + j * sw, y); c.lineTo(x + j * sw, y + h); c.stroke(); }
    c.fillStyle = HW.ink; c.fillRect(x - 4, y - 7, w + 8, 8);
    c.beginPath(); c.moveTo(x - 3, y + h); c.lineTo(x + w + 3, y + h); c.lineTo(x + w + 3, y + h + 2);
    for (var k = n; k >= 0; k--) { c.arc(x + k * sw, y + h + 1, sw / 2, 0, Math.PI); }
    c.closePath(); c.fillStyle = HW.ink; c.fill();
    c.strokeStyle = HW.ink; c.lineWidth = 3.4; c.strokeRect(x, y, w, h);
    c.restore();
  }

  function hwWarblerV3(c, x, y, s, flip) {
    c.save(); c.translate(x, y); c.scale(flip ? -s : s, s); c.lineJoin = 'round';
    c.strokeStyle = HW.ink; c.lineWidth = 2.6; c.lineCap = 'round';
    /* 꽁지 */
    c.beginPath(); c.moveTo(-10, 4); c.lineTo(-30, 19); c.lineTo(-24, 23); c.lineTo(-5, 11); c.closePath();
    c.fillStyle = HW.greenD; c.fill(); c.stroke();
    /* 몸통 */
    c.beginPath(); c.ellipse(0, 0, 15, 11, -0.32, 0, Math.PI * 2); c.fillStyle = '#9ccf1f'; c.fill(); c.stroke();
    /* 배 노랑 */
    c.beginPath(); c.ellipse(2, 5, 10, 6, -0.32, 0, Math.PI * 2); c.fillStyle = HW.yellow; c.fill(); c.stroke();
    /* 등 날개 — 짙은 남록 */
    c.beginPath(); c.ellipse(-6, -4, 9, 4.6, -0.55, 0, Math.PI * 2); c.fillStyle = '#2f5210'; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2; c.stroke();
    /* 머리 */
    c.beginPath(); c.arc(14, -10, 8.2, 0, Math.PI * 2); c.fillStyle = '#9ccf1f'; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2.6; c.stroke();
    /* 눈썹 흰 줄 */
    c.strokeStyle = HW.white; c.lineWidth = 3.2; c.beginPath(); c.moveTo(9, -14); c.quadraticCurveTo(15, -17, 21, -12.5); c.stroke();
    c.fillStyle = HW.ink; c.beginPath(); c.arc(18, -9.5, 2.2, 0, Math.PI * 2); c.fill();
    /* 부리 */
    c.beginPath(); c.moveTo(22, -10); c.lineTo(32, -7); c.lineTo(22, -5); c.closePath(); c.fillStyle = HW.ink; c.fill();
    /* 다리 */
    c.strokeStyle = HW.ink; c.lineWidth = 2.2;
    c.beginPath(); c.moveTo(2, 10); c.lineTo(3, 19); c.moveTo(9, 8); c.lineTo(10, 17); c.stroke();
    c.restore();
  }

  function hwWisteriaV3(c, x0, y0, len, sway) {
    var pts = [], k;
    for (k = 0; k <= 6; k++) pts.push([x0 + sway * Math.sin(k * 0.8), y0 + len * k / 6]);
    hwStroke(c, pts, 5, HW.ink);
    for (k = 1; k <= 6; k++) {
      var px = x0 + sway * Math.sin(k * 0.8), py = y0 + len * k / 6;
      var s = 1.05 - k * 0.09;
      hwOval(c, px - 8 * s, py + 3, 11 * s, 6.5 * s, 0.9, HW.ink, 0);
      hwOval(c, px + 8 * s, py + 2, 11 * s, 6.5 * s, -0.9, HW.ink, 0);
      hwDot(c, px - 8 * s, py + 2, 2.4 * s, HW.purpleL);
      hwDot(c, px + 8 * s, py + 1, 2.4 * s, HW.purpleL);
      hwDot(c, px, py + 4, 2.2 * s, HW.pink);
    }
    hwOval(c, x0, y0 + len + 4, 8, 9, 0, HW.ink, 0);
  }

  function hwCuckooV3(c, x, y, s, flip) {
    c.save(); c.translate(x, y); c.scale(flip ? -s : s, s); c.lineJoin = 'round';
    c.strokeStyle = HW.ink; c.lineWidth = 2.6; c.lineCap = 'round';
    /* 꽁지 */
    c.beginPath(); c.moveTo(-9, 6); c.lineTo(-36, 28); c.lineTo(-30, 32); c.lineTo(-4, 12); c.closePath();
    c.fillStyle = '#5a5a66'; c.fill(); c.stroke();
    /* 몸통 회색 */
    c.beginPath(); c.ellipse(0, 0, 20, 12, -0.25, 0, Math.PI * 2); c.fillStyle = '#b9bcc8'; c.fill(); c.stroke();
    /* 날개 어두운 회색 */
    c.beginPath(); c.ellipse(-4, -4, 13, 6, -0.4, 0, Math.PI * 2); c.fillStyle = '#6d7080'; c.fill(); c.stroke();
    /* 배 흰 줄무늬 */
    c.save();
    c.beginPath(); c.ellipse(2, 5, 12, 7, -0.25, 0, Math.PI * 2); c.fillStyle = HW.white; c.fill(); c.clip();
    c.strokeStyle = HW.ink; c.lineWidth = 2;
    for (var i = -10; i < 14; i += 4.5) { c.beginPath(); c.moveTo(i, -2); c.lineTo(i + 4, 14); c.stroke(); }
    c.restore();
    c.beginPath(); c.ellipse(2, 5, 12, 7, -0.25, 0, Math.PI * 2); c.strokeStyle = HW.ink; c.lineWidth = 2.6; c.stroke();
    /* 머리 */
    c.beginPath(); c.arc(18, -9, 8.5, 0, Math.PI * 2); c.fillStyle = '#b9bcc8'; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2.6; c.stroke();
    c.fillStyle = HW.ink; c.beginPath(); c.arc(21, -10, 2, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.moveTo(26, -9); c.lineTo(35, -7); c.lineTo(26, -5); c.closePath(); c.fillStyle = HW.ink; c.fill();
    c.strokeStyle = HW.ink; c.lineWidth = 2.2;
    c.beginPath(); c.moveTo(4, 10); c.lineTo(5, 18); c.moveTo(11, 8); c.lineTo(12, 16); c.stroke();
    c.restore();
  }

  function hwIrisV3(c, x, y, r, rot) {
    c.save(); c.translate(x, y); c.rotate(rot || 0);
    for (var i = 0; i < 5; i++) {
      c.save(); c.rotate(i * Math.PI * 2 / 5 - 0.5);
      c.beginPath(); c.ellipse(r * 0.62, 0, r * 0.64, r * 0.30, 0, 0, Math.PI * 2);
      c.fillStyle = i % 2 ? HW.purple : '#5b7cf0'; c.fill();
      c.strokeStyle = HW.ink; c.lineWidth = Math.max(1.8, r * 0.10); c.stroke();
      c.restore();
    }
    c.beginPath(); c.arc(0, 0, r * 0.24, 0, Math.PI * 2); c.fillStyle = HW.yellow; c.fill();
    c.strokeStyle = HW.ink; c.lineWidth = Math.max(1.2, r * 0.07); c.stroke();
    c.restore();
  }

  function hwBridgeV3(c) {
    c.save();
    /* 붉은 아치 다리 */
    c.strokeStyle = HW.ink; c.lineWidth = 17; c.lineCap = 'round';
    c.beginPath(); c.moveTo(14, 124); c.quadraticCurveTo(50, 96, 88, 118); c.stroke();
    c.strokeStyle = '#d61a1a'; c.lineWidth = 10.5;
    c.beginPath(); c.moveTo(14, 124); c.quadraticCurveTo(50, 96, 88, 118); c.stroke();
    /* 난간 기둥 */
    var px = [22, 36, 50, 64, 78];
    c.strokeStyle = HW.ink; c.lineWidth = 5.5;
    for (var i = 0; i < px.length; i++) {
      var t = (px[i] - 14) / 74;
      var dy = (1 - t) * (1 - t) * 124 + 2 * (1 - t) * t * 96 + t * t * 118;
      c.beginPath(); c.moveTo(px[i], dy); c.lineTo(px[i], dy - 16); c.stroke();
    }
    c.strokeStyle = HW.ink; c.lineWidth = 8;
    c.beginPath(); c.moveTo(14, 108); c.quadraticCurveTo(50, 80, 88, 102); c.stroke();
    c.strokeStyle = HW.yellow; c.lineWidth = 3.2;
    c.beginPath(); c.moveTo(14, 108); c.quadraticCurveTo(50, 80, 88, 102); c.stroke();
    c.restore();
  }

  function hwPeonyV3(c, cx, cy, r) {
    var rings = [[9, 1.0, '#c8141a'], [7, 0.78, '#ef2a40'], [5, 0.54, '#ff5c78'], [3, 0.32, '#ff9ab0']];
    for (var k = 0; k < rings.length; k++) {
      var n = rings[k][0], rr0 = r * rings[k][1], colr = rings[k][2], pw = r * 0.36 * (1 - k * 0.06);
      for (var i = 0; i < n; i++) {
        var a = i * Math.PI * 2 / n + k * 0.5;
        c.save(); c.translate(cx, cy); c.rotate(a);
        c.beginPath(); c.ellipse(rr0 * 0.64, 0, rr0 * 0.46, pw, 0, 0, Math.PI * 2);
        c.fillStyle = colr; c.fill();
        c.strokeStyle = HW.ink; c.lineWidth = Math.max(1.6, r * 0.05); c.stroke();
        c.restore();
      }
    }
    c.beginPath(); c.arc(cx, cy, r * 0.17, 0, Math.PI * 2); c.fillStyle = HW.yellow; c.fill();
    c.strokeStyle = HW.ink; c.lineWidth = Math.max(1.4, r * 0.05); c.stroke();
  }

  function hwButterflyV3(c, x, y, s, rot) {
    c.save(); c.translate(x, y); c.rotate(rot || 0); c.scale(s, s);
    c.lineJoin = 'round';
    c.fillStyle = HW.ink;
    c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-18, -21, -31, -11, -20, 1); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(18, -21, 31, -11, 20, 1); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-18, 4, -22, 18, -9, 15); c.quadraticCurveTo(-2, 11, 0, 0); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(18, 4, 22, 18, 9, 15); c.quadraticCurveTo(2, 11, 0, 0); c.closePath(); c.fill();
    c.fillStyle = HW.yellow;
    c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-15, -17, -25, -9, -17, 0); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(15, -17, 25, -9, 17, 0); c.closePath(); c.fill();
    c.fillStyle = HW.white;
    c.beginPath(); c.arc(-14, -8, 3.4, 0, Math.PI * 2); c.fill(); c.beginPath(); c.arc(14, -8, 3.4, 0, Math.PI * 2); c.fill();
    c.fillStyle = HW.ink; c.beginPath(); c.arc(-15, -8, 1.5, 0, Math.PI * 2); c.fill(); c.beginPath(); c.arc(15, -8, 1.5, 0, Math.PI * 2); c.fill();
    c.strokeStyle = HW.ink; c.lineWidth = 2.8; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, -7); c.lineTo(0, 11); c.stroke();
    c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(0, -7); c.quadraticCurveTo(-5, -16, -9, -17); c.moveTo(0, -7); c.quadraticCurveTo(5, -16, 9, -17); c.stroke();
    c.restore();
  }

  function hwBushCloverV3(c, x0, y0, x1, y1, bend, col) {
    var pts = [], i;
    for (i = 0; i <= 6; i++) {
      var t = i / 6;
      pts.push([x0 + (x1 - x0) * t + bend * Math.sin(Math.PI * t), y0 + (y1 - y0) * t]);
    }
    hwStroke(c, pts, 4, HW.ink);
    for (i = 1; i < pts.length; i++) {
      var p = pts[i], sgn = i % 2 ? 1 : -1;
      hwLeafV3(c, p[0], p[1], 14, 5.2, 0.62 * sgn + 0.3, col || HW.red, 2);
      hwLeafV3(c, p[0], p[1], 12, 4.6, -0.62 * sgn + 0.9, (col === '#ff3d6e') ? HW.red : '#ff3d6e', 2);
      hwDot(c, p[0], p[1], 2.6, HW.ink);
    }
  }

  function hwBoarV3(c, x, y, s, flip) {
    c.save(); c.translate(x, y); c.scale(flip ? -s : s, s); c.lineJoin = 'round';
    c.strokeStyle = HW.ink; c.lineWidth = 5; c.lineCap = 'round';
    /* 다리 */
    c.beginPath(); c.moveTo(-12, 10); c.lineTo(-14, 25); c.moveTo(-3, 12); c.lineTo(-4, 26); c.moveTo(10, 10); c.lineTo(12, 25); c.moveTo(17, 8); c.lineTo(20, 22); c.stroke();
    /* 몸통 */
    c.beginPath(); c.ellipse(2, 2, 26, 15, -0.05, 0, Math.PI * 2); c.fillStyle = '#7a4a26'; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 3.4; c.stroke();
    /* 등털 */
    c.strokeStyle = HW.ink; c.lineWidth = 3;
    for (var i = -9; i <= 16; i += 5) { c.beginPath(); c.moveTo(i, -12 + Math.abs(i) * 0.08); c.lineTo(i - 1, -19); c.stroke(); }
    /* 머리 */
    c.beginPath(); c.moveTo(-19, -3); c.quadraticCurveTo(-32, -1, -32, 8); c.quadraticCurveTo(-30, 15, -16, 13); c.closePath();
    c.fillStyle = '#8a5a30'; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 3.4; c.stroke();
    c.beginPath(); c.ellipse(-32, 8, 5.5, 6, 0, 0, Math.PI * 2); c.fillStyle = HW.tan; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2.6; c.stroke();
    c.fillStyle = HW.ink; c.beginPath(); c.arc(-33, 8, 1.6, 0, Math.PI * 2); c.fill();
    /* 엄니 흰색 */
    c.strokeStyle = HW.white; c.lineWidth = 3.4; c.beginPath(); c.moveTo(-26, 13); c.quadraticCurveTo(-29, 8, -35, 8); c.stroke();
    c.strokeStyle = HW.ink; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-26, 15); c.quadraticCurveTo(-29, 10, -35, 10); c.stroke();
    /* 귀 */
    c.beginPath(); c.moveTo(-14, -9); c.lineTo(-10, -20); c.lineTo(-4, -9); c.closePath(); c.fillStyle = '#6a3e1e'; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2.8; c.stroke();
    /* 눈 */
    c.fillStyle = HW.ink; c.beginPath(); c.arc(-19, -2, 2, 0, Math.PI * 2); c.fill();
    c.fillStyle = HW.white; c.beginPath(); c.arc(-19.5, -2.4, 0.7, 0, Math.PI * 2); c.fill();
    /* 꼬리 */
    c.strokeStyle = HW.ink; c.lineWidth = 2.6; c.beginPath(); c.moveTo(27, 0); c.quadraticCurveTo(34, 2, 31, 9); c.stroke();
    c.restore();
  }

  function hwGooseV3(c, x, y, s, rot) {
    c.save(); c.translate(x, y); c.rotate(rot || 0); c.scale(s, s); c.lineJoin = 'round';
    /* 날개 */
    c.fillStyle = HW.ink;
    c.beginPath(); c.moveTo(0, -2); c.quadraticCurveTo(-5, -15, 2, -21); c.quadraticCurveTo(5, -11, 4, -2); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(0, -2); c.quadraticCurveTo(7, -14, 13, -17); c.quadraticCurveTo(10, -8, 4, -1); c.closePath(); c.fill();
    /* 몸통 흰색 */
    c.beginPath(); c.ellipse(0, 0, 13, 5.4, 0.05, 0, Math.PI * 2); c.fillStyle = HW.white; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2.2; c.stroke();
    /* 목·머리 */
    c.strokeStyle = HW.white; c.lineWidth = 5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-10, -1); c.quadraticCurveTo(-19, -3, -23, -6); c.stroke();
    c.strokeStyle = HW.ink; c.lineWidth = 1.3; c.beginPath(); c.moveTo(-10, 1); c.quadraticCurveTo(-19, -1, -24, -4); c.stroke();
    c.beginPath(); c.arc(-24, -6, 3, 0, Math.PI * 2); c.fillStyle = HW.white; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 1.8; c.stroke();
    /* 부리 */
    c.fillStyle = HW.orange; c.beginPath(); c.moveTo(-27, -6.5); c.lineTo(-33, -5.5); c.lineTo(-27, -4); c.closePath(); c.fill();
    /* 눈 */
    c.fillStyle = HW.ink; c.beginPath(); c.arc(-25, -7, 0.9, 0, Math.PI * 2); c.fill();
    c.restore();
  }

  function hwChryV3(c, cx, cy, r) {
    for (var ring = 0; ring < 2; ring++) {
      var n = ring === 0 ? 14 : 10, pl = ring === 0 ? r * 0.42 : r * 0.34, pw = ring === 0 ? r * 0.15 : ring === 1 ? r * 0.13 : r * 0.1;
      for (var i = 0; i < n; i++) {
        var a = i * Math.PI * 2 / n + ring * 0.24;
        c.save(); c.translate(cx, cy); c.rotate(a);
        c.beginPath(); c.ellipse(pl * 1.06, 0, pl * 0.64, pw, 0, 0, Math.PI * 2);
        c.fillStyle = ring === 0 ? '#f7c600' : '#ffd92e'; c.fill();
        c.strokeStyle = HW.ink; c.lineWidth = Math.max(1.7, r * 0.055); c.stroke();
        c.restore();
      }
    }
    c.beginPath(); c.arc(cx, cy, r * 0.24, 0, Math.PI * 2); c.fillStyle = HW.orange; c.fill();
    c.strokeStyle = HW.ink; c.lineWidth = Math.max(1.4, r * 0.05); c.stroke();
    c.beginPath(); c.arc(cx, cy, r * 0.11, 0, Math.PI * 2); c.fillStyle = HW.yellow; c.fill();
  }

  function hwSakeCupV3(c, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s);
    c.strokeStyle = HW.ink; c.lineJoin = 'round';
    /* 받침 */
    c.fillStyle = '#8a1418'; c.fillRect(-22, 15, 44, 6); c.strokeRect(-22, 15, 44, 6);
    c.fillRect(-14, 21, 28, 5); c.strokeRect(-14, 21, 28, 5);
    /* 잔 */
    c.beginPath(); c.moveTo(-24, -10); c.lineTo(24, -10); c.lineTo(15, 14); c.lineTo(-15, 14); c.closePath();
    c.fillStyle = '#e01414'; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 3; c.stroke();
    /* 금테 입구 */
    c.beginPath(); c.ellipse(0, -10, 24, 5.2, 0, 0, Math.PI * 2); c.fillStyle = HW.yellow; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2.6; c.stroke();
    c.beginPath(); c.ellipse(0, -10, 18, 3.4, 0, 0, Math.PI * 2); c.fillStyle = '#7a0d12'; c.fill();
    /* 壽 */
    c.fillStyle = HW.white; c.font = '900 17px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('壽', 0, 3.5);
    c.restore();
  }

  function hwMapleV3(c, cx, cy, r, rot, fill) {
    c.save(); c.translate(cx, cy); c.rotate(rot || 0);
    var offs = [-120, -78, -38, 0, 38, 78, 120];
    var lens = [0.52, 0.74, 0.9, 1.0, 0.9, 0.74, 0.52];
    var pts = [], i;
    for (i = 0; i < 7; i++) pts.push({ a: (-90 + offs[i]) * Math.PI / 180, len: lens[i] * r });
    var notches = [];
    notches.push((-90 + offs[0] - 24) * Math.PI / 180);
    for (i = 0; i < 6; i++) notches.push((-90 + (offs[i] + offs[i + 1]) / 2) * Math.PI / 180);
    notches.push((-90 + offs[6] + 24) * Math.PI / 180);
    var nr = r * 0.42;
    c.beginPath();
    c.moveTo(Math.cos(notches[0]) * nr, Math.sin(notches[0]) * nr);
    for (i = 0; i < 7; i++) {
      var pa = pts[i].a, pl = pts[i].len, na = notches[i], nb = notches[i + 1];
      var ma = (na + pa) / 2;
      c.quadraticCurveTo(Math.cos(ma) * pl * 0.66, Math.sin(ma) * pl * 0.66, Math.cos(pa) * pl, Math.sin(pa) * pl);
      var mb = (pa + nb) / 2;
      c.quadraticCurveTo(Math.cos(mb) * pl * 0.66, Math.sin(mb) * pl * 0.66, Math.cos(nb) * nr, Math.sin(nb) * nr);
    }
    c.closePath();
    c.fillStyle = fill; c.fill();
    c.strokeStyle = HW.ink; c.lineWidth = Math.max(2.4, r * 0.11); c.lineJoin = 'round'; c.stroke();
    c.strokeStyle = 'rgba(17,17,17,.55)'; c.lineWidth = Math.max(1.4, r * 0.07);
    for (i = 0; i < 7; i++) {
      c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(pts[i].a) * pts[i].len * 0.78, Math.sin(pts[i].a) * pts[i].len * 0.78); c.stroke();
    }
    c.strokeStyle = HW.ink; c.lineWidth = Math.max(3, r * 0.14); c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, r * 0.05); c.lineTo(r * 0.04, r * 0.62); c.stroke();
    c.restore();
  }

  function hwDeerV3(c, x, y, s, flip) {
    c.save(); c.translate(x, y); c.scale(flip ? -s : s, s); c.lineJoin = 'round'; c.lineCap = 'round';
    /* 다리 */
    c.strokeStyle = HW.ink; c.lineWidth = 8;
    c.beginPath(); c.moveTo(-10, 12); c.lineTo(-12, 32); c.moveTo(-3, 14); c.lineTo(-2, 32); c.moveTo(12, 12); c.lineTo(13, 31); c.moveTo(19, 10); c.lineTo(22, 30); c.stroke();
    c.strokeStyle = HW.tan; c.lineWidth = 4.4;
    c.beginPath(); c.moveTo(-10, 12); c.lineTo(-12, 32); c.moveTo(-3, 14); c.lineTo(-2, 32); c.moveTo(12, 12); c.lineTo(13, 31); c.moveTo(19, 10); c.lineTo(22, 30); c.stroke();
    /* 몸통 */
    c.beginPath(); c.ellipse(4, 2, 22, 13, -0.08, 0, Math.PI * 2); c.fillStyle = HW.tan; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 3.4; c.stroke();
    /* 배 흰색 */
    c.beginPath(); c.ellipse(4, 9, 16, 5, -0.08, 0, Math.PI * 2); c.fillStyle = HW.white; c.fill();
    /* 흰 점무늬 */
    c.fillStyle = HW.white;
    var sp = [[-6, -3, 2.6], [4, -5, 2.4], [11, -1, 2.4], [0, 3, 2.2], [15, -5, 2.2], [-2, -8, 2]];
    for (var i = 0; i < sp.length; i++) { c.beginPath(); c.arc(sp[i][0], sp[i][1], sp[i][2], 0, Math.PI * 2); c.fill(); }
    /* 목 */
    c.strokeStyle = HW.ink; c.lineWidth = 14; c.beginPath(); c.moveTo(-14, -2); c.lineTo(-22, -20); c.stroke();
    c.strokeStyle = HW.tan; c.lineWidth = 8.6; c.beginPath(); c.moveTo(-14, -2); c.lineTo(-22, -20); c.stroke();
    /* 머리 */
    c.beginPath(); c.ellipse(-26, -25, 10, 7.2, -0.25, 0, Math.PI * 2); c.fillStyle = HW.tan; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 3.2; c.stroke();
    /* 귀 */
    c.beginPath(); c.moveTo(-20, -31); c.lineTo(-15, -40); c.lineTo(-25, -33); c.closePath(); c.fillStyle = HW.tan; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2.6; c.stroke();
    /* 눈·코 */
    c.fillStyle = HW.ink; c.beginPath(); c.arc(-29, -26, 1.9, 0, Math.PI * 2); c.fill(); c.beginPath(); c.arc(-35, -24, 2.1, 0, Math.PI * 2); c.fill();
    /* 뿔 */
    c.strokeStyle = HW.ink; c.lineWidth = 3.2;
    c.beginPath();
    c.moveTo(-22, -32); c.lineTo(-20, -45); c.moveTo(-21, -39); c.lineTo(-28, -45); c.moveTo(-20, -43); c.lineTo(-13, -49);
    c.moveTo(-27, -31); c.lineTo(-27, -45); c.moveTo(-27, -39); c.lineTo(-34, -42); c.stroke();
    c.restore();
  }

  function hwPaulowniaLeaf(c, x, y, len, wid, ang, fill, vein) {
    c.save(); c.translate(x, y); c.rotate(ang);
    c.beginPath(); c.moveTo(0, 0);
    c.bezierCurveTo(len * 0.10, -wid * 0.9, len * 0.55, -wid, len * 0.82, -wid * 0.42);
    c.quadraticCurveTo(len * 1.04, 0, len * 0.82, wid * 0.42);
    c.bezierCurveTo(len * 0.55, wid, len * 0.10, wid * 0.9, 0, 0);
    c.closePath();
    c.fillStyle = fill || HW.ink; c.fill();
    c.strokeStyle = vein || '#6a4a9a'; c.lineWidth = Math.max(2, wid * 0.10); c.lineCap = 'round';
    c.beginPath(); c.moveTo(len * 0.06, 0); c.lineTo(len * 0.9, 0); c.stroke();
    c.lineWidth = Math.max(1.4, wid * 0.07);
    for (var i = 1; i <= 3; i++) {
      var px = len * (0.22 + i * 0.17);
      c.beginPath(); c.moveTo(px, 0); c.lineTo(px + len * 0.12, -wid * 0.42); c.moveTo(px, 0); c.lineTo(px + len * 0.12, wid * 0.42); c.stroke();
    }
    c.restore();
  }

  function hwPaulowniaFlower(c, x, y, s, col) {
    c.save(); c.translate(x, y); c.scale(s, s);
    c.strokeStyle = HW.ink; c.lineJoin = 'round'; c.lineCap = 'round';
    /* 꽃잎 5장 */
    for (var i = 0; i < 5; i++) {
      var a = -Math.PI / 2 + (i - 2) * 0.55;
      c.save(); c.rotate(a + Math.PI / 2);
      c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-6, -8, -6, -17, 0, -19); c.bezierCurveTo(6, -17, 6, -8, 0, 0); c.closePath();
      c.fillStyle = col; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2.6; c.stroke();
      c.restore();
    }
    c.beginPath(); c.arc(0, 1, 3.2, 0, Math.PI * 2); c.fillStyle = HW.white; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 1.8; c.stroke();
    c.restore();
  }

  function hwPhoenixV3(c, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s); c.lineJoin = 'round'; c.lineCap = 'round';
    /* 꼬리깃 — 화려한 원색 5가닥 */
    var cols = [HW.red, HW.yellow, HW.green, HW.blue, '#8a2fb0'];
    for (var i = 0; i < 5; i++) {
      var off = (i - 2) * 5.5;
      var tipX = 22 + off * 1.5, tipY = 58;
      c.strokeStyle = HW.ink; c.lineWidth = 9.5;
      c.beginPath(); c.moveTo(5, 12); c.bezierCurveTo(19 + off, 30, 5 + off * 2, 44, tipX, tipY); c.stroke();
      c.strokeStyle = cols[i]; c.lineWidth = 5;
      c.beginPath(); c.moveTo(5, 12); c.bezierCurveTo(19 + off, 30, 5 + off * 2, 44, tipX, tipY); c.stroke();
      c.beginPath(); c.arc(tipX, tipY, 4, 0, Math.PI * 2); c.fillStyle = HW.yellow; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 1.8; c.stroke();
    }
    /* 몸통 */
    c.beginPath(); c.ellipse(0, 0, 15, 11.5, -0.3, 0, Math.PI * 2); c.fillStyle = HW.red; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 3.4; c.stroke();
    c.beginPath(); c.ellipse(4, 4, 9, 6.5, -0.3, 0, Math.PI * 2); c.fillStyle = HW.yellow; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2.4; c.stroke();
    /* 날개 좌우 */
    c.beginPath(); c.moveTo(-2, -4); c.bezierCurveTo(-16, -24, -34, -24, -39, -14); c.bezierCurveTo(-27, -12, -20, -5, -13, 3); c.closePath();
    c.fillStyle = HW.yellow; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 3; c.stroke();
    c.beginPath(); c.moveTo(3, -6); c.bezierCurveTo(9, -27, 25, -34, 32, -27); c.bezierCurveTo(22, -20, 18, -11, 13, 1); c.closePath();
    c.fillStyle = HW.orange; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 3; c.stroke();
    c.strokeStyle = HW.red; c.lineWidth = 2.2;
    c.beginPath(); c.moveTo(-11, -9); c.lineTo(-29, -19); c.moveTo(-7, -5); c.lineTo(-22, -9); c.moveTo(9, -11); c.lineTo(25, -26); c.stroke();
    /* 목·머리 */
    c.strokeStyle = HW.ink; c.lineWidth = 10.5; c.beginPath(); c.moveTo(-7, -7); c.quadraticCurveTo(-15, -22, -6, -29); c.stroke();
    c.strokeStyle = HW.red; c.lineWidth = 6; c.beginPath(); c.moveTo(-7, -7); c.quadraticCurveTo(-15, -22, -6, -29); c.stroke();
    c.beginPath(); c.arc(-6, -31, 6.5, 0, Math.PI * 2); c.fillStyle = HW.red; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 3; c.stroke();
    /* 볏 */
    c.strokeStyle = HW.yellow; c.lineWidth = 3; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-3, -36); c.lineTo(2, -43); c.moveTo(-7, -36); c.lineTo(-9, -44); c.stroke();
    /* 부리 */
    c.beginPath(); c.moveTo(-12, -31); c.lineTo(-21, -28); c.lineTo(-12, -26); c.closePath(); c.fillStyle = HW.yellow; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2; c.stroke();
    /* 눈 */
    c.fillStyle = HW.white; c.beginPath(); c.arc(-8, -32, 1.9, 0, Math.PI * 2); c.fill(); c.fillStyle = HW.ink; c.beginPath(); c.arc(-8.4, -32, 1, 0, Math.PI * 2); c.fill();
    c.restore();
  }

  function hwCloudBand(c) {
    c.save();
    c.fillStyle = HW.ink;
    c.beginPath(); c.moveTo(-2, -2); c.lineTo(102, -2); c.lineTo(102, 26);
    c.arc(88, 24, 12, 0, Math.PI, true);
    c.arc(66, 20, 14, 0, Math.PI, true);
    c.arc(44, 26, 12, 0, Math.PI, true);
    c.arc(22, 22, 14, 0, Math.PI, true);
    c.arc(4, 26, 12, 0, Math.PI, true);
    c.closePath(); c.fill();
    c.restore();
  }

  function hwRainLinesV3(c) {
    c.save(); c.strokeStyle = HW.ink; c.lineWidth = 3.2; c.lineCap = 'round';
    var lines = [[84, 30, 58, 70], [98, 46, 76, 80], [66, 18, 42, 56], [90, 78, 68, 112], [48, 48, 26, 84], [72, 96, 52, 128], [34, 98, 16, 126], [96, 100, 78, 130]];
    for (var i = 0; i < lines.length; i++) { c.beginPath(); c.moveTo(lines[i][0], lines[i][1]); c.lineTo(lines[i][2], lines[i][3]); c.stroke(); }
    c.restore();
  }

  function hwWillowV3(c) {
    hwStroke(c, [[6, 142], [9, 104], [14, 66], [12, 40]], 6, HW.ink);
    hwStroke(c, [[13, 44], [28, 32], [44, 28], [58, 30]], 4, HW.ink);
    var xs = [15, 24, 33, 42, 52, 61];
    for (var i = 0; i < xs.length; i++) {
      var x = xs[i], top = 26 + (i % 2) * 4, len = 24 + (i % 3) * 9;
      hwStroke(c, [[x - 4, top], [x, top + len * 0.5], [x - 2, top + len]], 2.6, HW.ink);
      for (var k = 1; k <= 4; k++) {
        var yy = top + len * k / 4.5;
        hwLeafV3(c, x - 2, yy, 9, 3.4, 1.1 + (k % 2 ? 0.5 : -0.2), HW.green, 1.6);
      }
    }
  }

  function hwFrogV3(c, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s); c.lineJoin = 'round';
    c.fillStyle = HW.green; c.strokeStyle = HW.ink; c.lineWidth = 2.8;
    c.beginPath(); c.ellipse(-14, 5, 7, 9, 0.5, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(13, 5, 7, 9, -0.5, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(0, 0, 17, 12, 0, 0, Math.PI * 2); c.fillStyle = '#3aa84a'; c.fill(); c.stroke();
    c.beginPath(); c.ellipse(0, 5, 11, 5.5, 0, 0, Math.PI * 2); c.fillStyle = '#e8f6b0'; c.fill();
    c.beginPath(); c.arc(-8, -10, 5.5, 0, Math.PI * 2); c.fillStyle = '#3aa84a'; c.fill(); c.stroke();
    c.beginPath(); c.arc(8, -10, 5.5, 0, Math.PI * 2); c.fillStyle = '#3aa84a'; c.fill(); c.stroke();
    c.fillStyle = HW.ink; c.beginPath(); c.arc(-8, -10, 2.2, 0, Math.PI * 2); c.fill(); c.beginPath(); c.arc(8, -10, 2.2, 0, Math.PI * 2); c.fill();
    c.strokeStyle = HW.ink; c.lineWidth = 2.2; c.beginPath(); c.moveTo(-7, 4); c.quadraticCurveTo(0, 8, 7, 4); c.stroke();
    c.restore();
  }

  function hwRainPersonV3(c, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s); c.lineJoin = 'round'; c.lineCap = 'round';
    /* 다리·장화 */
    c.strokeStyle = HW.ink; c.lineWidth = 7;
    c.beginPath(); c.moveTo(-5, 22); c.lineTo(-10, 44); c.moveTo(5, 22); c.lineTo(9, 44); c.stroke();
    c.fillStyle = HW.ink; c.fillRect(-19, 42, 14, 5); c.fillRect(4, 42, 14, 5);
    /* 노란 우비 */
    c.beginPath(); c.moveTo(-14, -9); c.lineTo(13, -9); c.lineTo(19, 26); c.lineTo(-18, 26); c.closePath();
    c.fillStyle = HW.yellow; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 3.2; c.stroke();
    c.strokeStyle = 'rgba(120,80,0,.55)'; c.lineWidth = 1.8;
    c.beginPath(); c.moveTo(0, -8); c.lineTo(0, 25); c.stroke();
    /* 팔 */
    c.strokeStyle = HW.ink; c.lineWidth = 9; c.beginPath(); c.moveTo(9, 2); c.lineTo(20, -4); c.stroke();
    c.strokeStyle = HW.yellow; c.lineWidth = 4.4; c.beginPath(); c.moveTo(9, 2); c.lineTo(20, -4); c.stroke();
    /* 얼굴 */
    c.beginPath(); c.arc(0, -17, 8.5, 0, Math.PI * 2); c.fillStyle = '#f2c9a0'; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2.8; c.stroke();
    c.fillStyle = HW.ink; c.beginPath(); c.arc(-3, -17, 1.4, 0, Math.PI * 2); c.fill(); c.beginPath(); c.arc(3, -17, 1.4, 0, Math.PI * 2); c.fill();
    /* 삿갓 */
    c.beginPath(); c.moveTo(0, -42); c.lineTo(-24, -21); c.quadraticCurveTo(0, -14, 24, -21); c.closePath();
    c.fillStyle = '#e0b030'; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 3.2; c.stroke();
    c.strokeStyle = 'rgba(70,45,10,.6)'; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(0, -42); c.lineTo(-14, -21); c.moveTo(0, -42); c.lineTo(14, -21); c.moveTo(0, -42); c.lineTo(0, -17); c.stroke();
    /* 붉은 우산 */
    c.strokeStyle = HW.ink; c.lineWidth = 5; c.beginPath(); c.moveTo(22, -2); c.lineTo(26, -40); c.stroke();
    c.beginPath(); c.moveTo(26, -40); c.quadraticCurveTo(26, -58, 44, -58); c.quadraticCurveTo(62, -58, 62, -40);
    c.quadraticCurveTo(53, -46, 44, -40); c.quadraticCurveTo(35, -46, 26, -40); c.closePath();
    c.fillStyle = HW.red; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 3.4; c.stroke();
    c.strokeStyle = 'rgba(17,17,17,.65)'; c.lineWidth = 1.8;
    c.beginPath(); c.moveTo(44, -58); c.lineTo(36, -42); c.moveTo(44, -58); c.lineTo(44, -40); c.moveTo(44, -58); c.lineTo(52, -42); c.stroke();
    c.restore();
  }

  function hwSwallowV3(c, x, y, s, rot) {
    c.save(); c.translate(x, y); c.rotate(rot || 0); c.scale(s, s); c.lineJoin = 'round'; c.lineCap = 'round';
    /* 꽁지 (가위) */
    c.fillStyle = HW.ink;
    c.beginPath(); c.moveTo(-6, 2); c.lineTo(-34, -8); c.lineTo(-24, 2); c.lineTo(-36, 14); c.lineTo(-4, 8); c.closePath(); c.fill();
    /* 날개 */
    c.beginPath(); c.moveTo(2, -2); c.bezierCurveTo(-4, -20, 10, -30, 28, -28); c.bezierCurveTo(14, -18, 11, -8, 8, 0); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(2, 4); c.bezierCurveTo(-4, 20, 8, 28, 22, 28); c.bezierCurveTo(10, 18, 9, 8, 6, 2); c.closePath(); c.fill();
    /* 몸통 */
    c.beginPath(); c.ellipse(4, 2, 15, 7, -0.15, 0, Math.PI * 2); c.fillStyle = '#111b33'; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2.6; c.stroke();
    /* 흰 배 */
    c.beginPath(); c.ellipse(5, 5, 10, 3.6, -0.15, 0, Math.PI * 2); c.fillStyle = HW.white; c.fill();
    /* 붉은 턱 */
    c.beginPath(); c.ellipse(14, -1, 4.6, 2.8, -0.2, 0, Math.PI * 2); c.fillStyle = HW.red; c.fill();
    /* 머리 */
    c.beginPath(); c.arc(17, -2, 5, 0, Math.PI * 2); c.fillStyle = '#111b33'; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2.4; c.stroke();
    c.fillStyle = HW.white; c.beginPath(); c.arc(19, -3, 1.2, 0, Math.PI * 2); c.fill();
    c.fillStyle = HW.yellow; c.beginPath(); c.moveTo(22, -2); c.lineTo(29, -1); c.lineTo(22, 1); c.closePath(); c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 1.2; c.stroke();
    c.restore();
  }

  function hwDrumV3(c, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s); c.lineJoin = 'round';
    /* 북 몸통 */
    c.beginPath(); c.moveTo(-22, -2); c.bezierCurveTo(-28, 10, -26, 22, -20, 30); c.lineTo(18, 30); c.bezierCurveTo(26, 22, 27, 10, 21, -2); c.closePath();
    c.fillStyle = '#d61a1a'; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 3.4; c.stroke();
    /* 금색 가죽끈 */
    c.strokeStyle = HW.yellow; c.lineWidth = 2.6;
    for (var i = -15; i <= 11; i += 8) {
      c.beginPath(); c.moveTo(i, 2); c.lineTo(i + 8, 29); c.moveTo(i + 8, 2); c.lineTo(i, 29); c.stroke();
    }
    /* 북면 */
    c.beginPath(); c.ellipse(0, -4, 22, 13.5, 0, 0, Math.PI * 2); c.fillStyle = HW.white; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 3.4; c.stroke();
    /* 금못 */
    c.fillStyle = HW.yellow;
    for (var j = 0; j < 12; j++) { var a = j * Math.PI / 6; c.beginPath(); c.arc(Math.cos(a) * 19, -4 + Math.sin(a) * 11.4, 1.8, 0, Math.PI * 2); c.fill(); }
    /* 태극 */
    c.save(); c.translate(0, -4);
    c.beginPath(); c.arc(0, 0, 6.5, 0, Math.PI * 2); c.fillStyle = HW.red; c.fill();
    c.beginPath(); c.arc(0, 0, 6.5, Math.PI / 2, Math.PI * 1.5); c.fillStyle = HW.blue; c.fill();
    c.beginPath(); c.arc(0, 3.2, 3.2, 0, Math.PI * 2); c.fillStyle = HW.blue; c.fill();
    c.beginPath(); c.arc(0, -3.2, 3.2, 0, Math.PI * 2); c.fillStyle = HW.red; c.fill();
    c.restore();
    c.restore();
  }

  function hwLightningV3(c, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s);
    c.beginPath(); c.moveTo(8, -34); c.lineTo(-12, -6); c.lineTo(1, -6); c.lineTo(-14, 30); c.lineTo(16, -2); c.lineTo(3, -2); c.lineTo(20, -34); c.closePath();
    c.fillStyle = HW.yellow; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 3.4; c.lineJoin = 'round'; c.stroke();
    c.restore();
  }

  function hwMoonV3(c, cx, cy, r, fill, halo) {
    if (halo) { c.beginPath(); c.arc(cx, cy, r + 5, 0, Math.PI * 2); c.fillStyle = halo; c.fill(); }
    c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fillStyle = fill; c.fill();
  }

  function hwBillV3(c, y, r) {
    /* 검은 둥근 산 + 달빛 흰 테두리 */
    c.save();
    c.beginPath(); c.moveTo(-2, 142); c.lineTo(-2, y + 8);
    c.quadraticCurveTo(16, y - r * 0.7, 34, y + 2);
    c.quadraticCurveTo(48, y - r, 62, y - r * 0.55);
    c.quadraticCurveTo(84, y - r * 0.1, 102, y + 12);
    c.lineTo(102, 142); c.closePath();
    c.fillStyle = '#000000'; c.fill();
    c.strokeStyle = HW.white; c.lineWidth = 3; c.stroke();
    c.restore();
  }

  /* ── 12개월 도안 ────────────────────────────────────────────────── */
  function hwArt1(c, card) {
    if (card.t === 'gwang') {
      /* 큰 빨간 태양 */
      c.beginPath(); c.arc(36, 45, 27, 0, Math.PI * 2); c.fillStyle = HW.red; c.fill();
      c.strokeStyle = HW.ink; c.lineWidth = 4; c.stroke();
      c.beginPath(); c.arc(36, 45, 19.5, 0, Math.PI * 2); c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 2.6; c.stroke();
      /* 검은 굵은 소나무 줄기 */
      hwStroke(c, [[96, 142], [87, 112], [91, 84], [79, 58], [73, 34], [60, 18]], 11, HW.ink);
      hwStroke(c, [[87, 94], [68, 84], [56, 78]], 7, HW.ink);
      hwStroke(c, [[81, 60], [96, 46]], 6.5, HW.ink);
      /* 상단 검은 굵은 소나무 잎 */
      hwBurst(c, 58, 18, 27, 16, 0.2, 4.2);
      hwBurst(c, 86, 32, 22, 14, 0.4, 3.8);
      hwBurst(c, 52, 72, 22, 14, 0.1, 3.8);
      hwBurst(c, 94, 54, 17, 12, 0.5, 3.2);
      /* 흰 학 */
      hwCraneV3(c, 33, 102, 1.2);
    } else if (card.t === 'tti') {
      hwStroke(c, [[94, 142], [88, 110], [90, 84], [82, 58]], 8, HW.ink);
      hwBurst(c, 82, 40, 27, 14, 0.3, 4.2);
      hwBurst(c, 94, 86, 20, 12, 0.1, 3.6);
      hwBurst(c, 30, 22, 19, 12, 0.2, 3.6);
      hwRibbonV3(c, '홍단', 'hong');
    } else {
      var flip = card.id === '1p2';
      c.save(); if (flip) { c.translate(100, 0); c.scale(-1, 1); }
      c.beginPath(); c.arc(27, 28, 14, 0, Math.PI * 2); c.fillStyle = HW.red; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 3.2; c.stroke();
      hwStroke(c, [[58, 142], [51, 112], [61, 86], [53, 60], [63, 36], [57, 16]], 12, HW.ink);
      hwStroke(c, [[55, 108], [77, 94], [87, 84]], 7, HW.ink);
      hwStroke(c, [[57, 82], [35, 68], [23, 58]], 7, HW.ink);
      hwBurst(c, 58, 18, 25, 14, 0.2, 4.2);
      hwBurst(c, 87, 82, 21, 12, 0.2, 3.8);
      hwBurst(c, 22, 56, 20, 12, 0.1, 3.8);
      hwBurst(c, 66, 72, 17, 10, 0.4, 3.2);
      c.restore();
    }
  }

  function hwArt2(c, card) {
    if (card.t === 'yeol') {
      hwStroke(c, [[8, 140], [20, 112], [34, 90], [50, 70], [68, 50], [86, 32]], 7, HW.ink);
      hwStroke(c, [[34, 90], [56, 96], [72, 102]], 4.4, HW.ink);
      hwStroke(c, [[50, 70], [38, 52], [28, 38]], 4.4, HW.ink);
      hwStroke(c, [[68, 50], [82, 60]], 4, HW.ink);
      hwPlumV3(c, 24, 112, 14, HW.white);
      hwPlumV3(c, 52, 58, 15, '#ff6a95');
      hwPlumV3(c, 84, 34, 14, HW.white);
      hwPlumV3(c, 42, 78, 10, HW.redL, HW.yellow);
      hwPlumV3(c, 72, 64, 9, '#ff6a95', HW.white);
      hwDot(c, 30, 42, 3.4, HW.redL, 1.8); hwDot(c, 78, 86, 3.4, HW.redL, 1.8); hwDot(c, 60, 40, 3, HW.white, 1.8);
      hwWarblerV3(c, 58, 88, 1.18, false);
    } else if (card.t === 'tti') {
      hwStroke(c, [[6, 134], [20, 110], [36, 94], [54, 82]], 5.4, HW.ink);
      hwPlumV3(c, 24, 106, 15, HW.white);
      hwPlumV3(c, 46, 84, 12, '#ff6a95');
      hwStroke(c, [[94, 28], [80, 44], [70, 58]], 4.4, HW.ink);
      hwPlumV3(c, 84, 34, 14, '#ff6a95');
      hwDot(c, 68, 66, 3.4, HW.redL, 1.8);
      hwRibbonV3(c, '홍단', 'hong');
    } else {
      var flip = card.id === '2p2';
      c.save(); if (flip) { c.translate(100, 0); c.scale(-1, 1); }
      hwStroke(c, [[12, 138], [26, 112], [40, 94], [56, 78], [72, 58], [88, 44]], 7.4, HW.ink);
      hwStroke(c, [[40, 94], [62, 100], [78, 104]], 4.4, HW.ink);
      hwStroke(c, [[56, 78], [42, 56], [34, 40]], 4.4, HW.ink);
      hwPlumV3(c, 30, 104, 16, '#ff6a95');
      hwPlumV3(c, 58, 72, 15, HW.white);
      hwPlumV3(c, 82, 42, 15, HW.redL);
      hwPlumV3(c, 46, 46, 10, HW.white);
      hwPlumV3(c, 68, 104, 10, '#ff6a95');
      hwDot(c, 18, 82, 3.6, HW.white, 1.8); hwDot(c, 92, 66, 3.6, HW.redL, 1.8);
      c.restore();
    }
  }

  function hwArt3(c, card) {
    if (card.t === 'gwang') {
      hwCurtainV3(c, 5, 90, 90, 44);
      hwStroke(c, [[4, 24], [26, 36], [50, 28], [74, 36], [96, 24]], 7, HW.ink);
      hwStroke(c, [[28, 34], [36, 50], [44, 58]], 4.4, HW.ink);
      hwStroke(c, [[66, 34], [76, 50]], 4.2, HW.ink);
      hwSakuraV3(c, 24, 26, 16, 0.2, '#ff8fb4');
      hwSakuraV3(c, 52, 22, 15, 0.7, HW.redL);
      hwSakuraV3(c, 78, 30, 15, 0.3, '#ff8fb4');
      hwSakuraV3(c, 42, 58, 12, 0.5, HW.white);
      hwSakuraV3(c, 74, 58, 11, 0.1, HW.redL);
      hwSakuraV3(c, 14, 64, 10, 0.8, '#ff8fb4');
    } else if (card.t === 'tti') {
      hwStroke(c, [[8, 122], [22, 106], [32, 96]], 4.6, HW.ink);
      hwSakuraV3(c, 26, 108, 16, 0.4, HW.white);
      hwSakuraV3(c, 48, 124, 11, 0.9, HW.redL);
      hwStroke(c, [[94, 36], [82, 50]], 4.2, HW.ink);
      hwSakuraV3(c, 84, 40, 15, 0.2, HW.white);
      hwRibbonV3(c, '홍단', 'hong');
    } else {
      var flip = card.id === '3p2';
      c.save(); if (flip) { c.translate(100, 0); c.scale(-1, 1); }
      hwStroke(c, [[8, 136], [24, 110], [42, 90], [62, 70], [86, 44]], 7.4, HW.ink);
      hwStroke(c, [[42, 90], [66, 98], [82, 106]], 4.4, HW.ink);
      hwStroke(c, [[62, 70], [48, 52]], 3.8, HW.ink);
      hwSakuraV3(c, 26, 110, 16, 0.3, '#ff8fb4');
      hwSakuraV3(c, 52, 82, 16, 0.8, HW.redL);
      hwSakuraV3(c, 80, 48, 16, 0.2, HW.white);
      hwSakuraV3(c, 46, 54, 11, 0.5, HW.redL);
      hwSakuraV3(c, 76, 102, 11, 0.4, '#ff8fb4');
      c.restore();
    }
  }

  function hwArt4(c, card) {
    if (card.t === 'yeol') {
      c.save();
      c.beginPath(); c.arc(24, 32, 15, 0, Math.PI * 2); c.fillStyle = HW.yellow; c.fill();
      c.beginPath(); c.arc(30, 27, 13.5, 0, Math.PI * 2); c.fillStyle = '#6a3ad0'; c.fill();
      c.restore();
      hwWisteriaV3(c, 42, 14, 56, 6);
      hwWisteriaV3(c, 62, 8, 44, -5);
      hwWisteriaV3(c, 86, 18, 52, 5);
      hwWisteriaV3(c, 72, 22, 34, 4);
      hwStroke(c, [[8, 126], [32, 114], [58, 116], [92, 126]], 7, HW.ink);
      hwStroke(c, [[26, 118], [18, 104]], 4.4, HW.ink);
      hwCuckooV3(c, 46, 98, 1.12, false);
    } else if (card.t === 'tti') {
      hwWisteriaV3(c, 20, 12, 54, 5);
      hwWisteriaV3(c, 80, 12, 48, -5);
      hwWisteriaV3(c, 80, 90, 42, 4);
      hwWisteriaV3(c, 24, 94, 38, -4);
      hwRibbonV3(c, '', 'cho');
    } else {
      var flip = card.id === '4p2';
      c.save(); if (flip) { c.translate(100, 0); c.scale(-1, 1); }
      hwStroke(c, [[8, 10], [30, 14], [62, 46]], 5.4, HW.ink);
      hwWisteriaV3(c, 24, 12, 68, 7);
      hwWisteriaV3(c, 44, 8, 58, -5);
      hwWisteriaV3(c, 60, 12, 72, 6);
      hwWisteriaV3(c, 82, 10, 50, -4);
      hwWisteriaV3(c, 34, 64, 52, -4);
      hwWisteriaV3(c, 74, 60, 56, 5);
      c.restore();
    }
  }

  function hwArt5(c, card) {
    function blades(c2, dx) {
      dx = dx || 0;
      var arr = [
        [[10 + dx, 138], [16 + dx, 98], [34 + dx, 64], [52 + dx, 42]],
        [[14 + dx, 138], [30 + dx, 104], [52 + dx, 80], [76 + dx, 64]],
        [[8 + dx, 132], [4 + dx, 94], [12 + dx, 58], [26 + dx, 34]],
        [[22 + dx, 138], [40 + dx, 112], [62 + dx, 100], [88 + dx, 94]]
      ];
      for (var i = 0; i < arr.length; i++) {
        hwStroke(c2, arr[i], 11, HW.ink);
        hwStroke(c2, arr[i], 5.6, i % 2 ? HW.greenL : HW.green);
      }
    }
    if (card.t === 'yeol') {
      blades(c);
      hwIrisV3(c, 44, 54, 13, 0.2);
      hwIrisV3(c, 22, 70, 11, 0.6);
      hwIrisV3(c, 64, 68, 10, -0.3);
      hwBridgeV3(c);
    } else if (card.t === 'tti') {
      c.save(); c.translate(-4, 2); c.scale(0.55, 0.55); blades(c); c.restore();
      c.save(); c.translate(30, 58); c.scale(0.6, 0.6); blades(c); c.restore();
      hwIrisV3(c, 24, 34, 11, 0.3);
      hwIrisV3(c, 80, 96, 11, 0.5);
      hwRibbonV3(c, '', 'cho');
    } else {
      var flip = card.id === '5p2';
      c.save(); if (flip) { c.translate(100, 0); c.scale(-1, 1); }
      blades(c);
      hwIrisV3(c, 44, 52, 15, 0.2);
      hwIrisV3(c, 22, 74, 13, 0.6);
      hwIrisV3(c, 66, 68, 12, -0.3);
      hwIrisV3(c, 38, 36, 10, 0.5);
      c.restore();
    }
  }

  function hwArt6(c, card) {
    function peonyGroup(c2, x, y, r) {
      hwLeafV3(c2, x - 4, y + 6, r * 1.4, r * 0.52, -2.5, HW.green, 3);
      hwLeafV3(c2, x + 4, y + 6, r * 1.4, r * 0.52, -0.6, HW.greenL, 3);
      hwLeafV3(c2, x - 2, y + 10, r * 2.6, r * 0.42, 1.85, HW.green, 3);
      hwLeafV3(c2, x + 6, y + 8, r * 1.9, r * 0.4, 0.5, HW.greenL, 3);
      hwLeafV3(c2, x - 10, y + 2, r * 1.2, r * 0.46, 2.9, HW.greenD, 3);
      hwStroke(c2, [[x, y + r], [x + 2, y + r * 1.6], [x - 4, 140]], 6, HW.ink);
      hwPeonyV3(c2, x, y, r);
    }
    if (card.t === 'yeol') {
      peonyGroup(c, 34, 84, 28);
      peonyGroup(c, 78, 116, 15);
      hwStroke(c, [[42, 110], [58, 82], [72, 56]], 5, HW.ink);
      hwButterflyV3(c, 70, 34, 1.4, 0.25);
    } else if (card.t === 'tti') {
      peonyGroup(c, 22, 112, 15);
      peonyGroup(c, 84, 110, 11);
      hwRibbonV3(c, '청단', 'cheong');
    } else {
      var flip = card.id === '6p2';
      c.save(); if (flip) { c.translate(100, 0); c.scale(-1, 1); }
      peonyGroup(c, 48, 84, 31);
      c.restore();
    }
  }

  function hwArt7(c, card) {
    if (card.t === 'yeol') {
      hwBushCloverV3(c, 10, 138, 76, 42, -20, HW.red);
      hwBushCloverV3(c, 28, 138, 92, 54, 16, '#ff3d6e');
      hwBushCloverV3(c, 52, 136, 94, 86, 10, HW.red);
      hwBoarV3(c, 44, 104, 1.14, false);
    } else if (card.t === 'tti') {
      hwBushCloverV3(c, 8, 136, 46, 78, -12, HW.red);
      hwBushCloverV3(c, 92, 42, 56, 88, 14, '#ff3d6e');
      hwRibbonV3(c, '', 'cho');
    } else {
      var flip = card.id === '7p2';
      c.save(); if (flip) { c.translate(100, 0); c.scale(-1, 1); }
      hwBushCloverV3(c, 12, 138, 72, 36, -18, HW.red);
      hwBushCloverV3(c, 24, 138, 92, 56, 14, '#ff3d6e');
      hwBushCloverV3(c, 40, 128, 84, 92, 8, HW.red);
      hwBushCloverV3(c, 16, 104, 4, 60, -8, '#ff3d6e');
      c.restore();
    }
  }

  function hwArt8(c, card) {
    if (card.t === 'gwang') {
      /* 위쪽 절반 이상 새까만 밤하늘 (배경 #111) — 큰 흰 보름달 — 아래 검은 둥근 산 */
      c.beginPath(); c.arc(50, 46, 36, 0, Math.PI * 2); c.fillStyle = 'rgba(255,253,242,.10)'; c.fill();
      c.beginPath(); c.arc(50, 46, 31, 0, Math.PI * 2); c.fillStyle = HW.white; c.fill();
      c.strokeStyle = 'rgba(180,180,170,.5)'; c.lineWidth = 2.2;
      c.beginPath(); c.arc(50, 46, 26, 0.4, 1.5); c.stroke();
      c.beginPath(); c.arc(50, 46, 20, 3.6, 4.9); c.stroke();
      hwBillV3(c, 100, 26);
      /* 앞쪽 작은 산 */
      c.save();
      c.beginPath(); c.moveTo(36, 142); c.quadraticCurveTo(56, 98, 78, 118); c.quadraticCurveTo(90, 126, 102, 118);
      c.lineTo(102, 142); c.closePath(); c.fillStyle = '#000'; c.fill();
      c.strokeStyle = HW.white; c.lineWidth = 3; c.stroke();
      c.restore();
    } else if (card.t === 'yeol') {
      hwMoonV3(c, 78, 26, 12, HW.white, 'rgba(255,253,242,.16)');
      hwGooseV3(c, 24, 38, 1.25, 0.05);
      hwGooseV3(c, 46, 62, 1.1, 0.08);
      hwGooseV3(c, 68, 84, 0.98, 0.10);
      hwBillV3(c, 104, 22);
    } else {
      var flip = card.id === '8p2';
      c.save(); if (flip) { c.translate(100, 0); c.scale(-1, 1); }
      hwMoonV3(c, 28, 32, 15, HW.white, 'rgba(255,253,242,.16)');
      hwBillV3(c, 106, 30);
      /* 흰 풀숲 */
      c.strokeStyle = HW.white; c.lineWidth = 3.4; c.lineCap = 'round';
      c.beginPath(); c.moveTo(24, 108); c.lineTo(22, 94); c.moveTo(29, 108); c.lineTo(31, 96); c.moveTo(52, 98); c.lineTo(50, 84); c.moveTo(57, 98); c.lineTo(59, 86); c.moveTo(80, 106); c.lineTo(82, 92); c.stroke();
      c.restore();
    }
  }

  function hwArt9(c, card) {
    function chryGroup(c2, x, y, r) {
      hwLeafV3(c2, x - 2, y + r * 0.5, r * 1.5, r * 0.52, -2.4, HW.green, 2.8);
      hwLeafV3(c2, x + 2, y + r * 0.5, r * 1.5, r * 0.52, -0.7, HW.greenL, 2.8);
      hwLeafV3(c2, x, y + r * 0.6, r * 2.3, r * 0.44, 1.75, HW.green, 2.8);
      hwStroke(c2, [[x, y + r * 0.8], [x - 1, 140]], 6, HW.ink);
      hwChryV3(c2, x, y, r);
    }
    if (card.t === 'yeol') {
      chryGroup(c, 28, 46, 23);
      chryGroup(c, 70, 34, 15);
      chryGroup(c, 20, 98, 13);
      hwSakeCupV3(c, 64, 100, 1.12);
    } else if (card.t === 'tti') {
      chryGroup(c, 20, 112, 15);
      chryGroup(c, 84, 108, 12);
      hwChryV3(c, 78, 34, 13);
      hwRibbonV3(c, '청단', 'cheong');
    } else {
      var flip = card.id === '9p2';
      c.save(); if (flip) { c.translate(100, 0); c.scale(-1, 1); }
      chryGroup(c, 42, 60, 26);
      chryGroup(c, 74, 106, 15);
      chryGroup(c, 20, 108, 12);
      c.restore();
    }
  }

  function hwArt10(c, card) {
    if (card.t === 'yeol') {
      hwStroke(c, [[92, 10], [72, 24], [54, 30], [38, 42], [26, 58]], 5.4, HW.ink);
      hwStroke(c, [[72, 24], [82, 44], [84, 60]], 4, HW.ink);
      hwMapleV3(c, 24, 38, 19, 0.35, HW.yellow);
      hwMapleV3(c, 68, 26, 16, -0.4, HW.orange);
      hwMapleV3(c, 84, 60, 14, 0.8, HW.yellow);
      hwMapleV3(c, 56, 50, 10, 0.1, HW.orange);
      hwDeerV3(c, 46, 90, 1.12, false);
    } else if (card.t === 'tti') {
      hwStroke(c, [[88, 110], [74, 98], [60, 92]], 4.4, HW.ink);
      hwMapleV3(c, 78, 106, 15, 0.4, HW.yellow);
      hwMapleV3(c, 58, 118, 11, 0.9, HW.orange);
      hwMapleV3(c, 78, 38, 14, -0.3, HW.orange);
      hwRibbonV3(c, '청단', 'cheong');
    } else {
      var flip = card.id === '10p2';
      c.save(); if (flip) { c.translate(100, 0); c.scale(-1, 1); }
      hwStroke(c, [[88, 118], [70, 92], [48, 70], [22, 42]], 6, HW.ink);
      hwStroke(c, [[70, 92], [56, 108], [46, 124]], 4, HW.ink);
      hwStroke(c, [[48, 70], [30, 78], [18, 92]], 4, HW.ink);
      hwMapleV3(c, 28, 44, 19, 0.4, HW.yellow);
      hwMapleV3(c, 54, 74, 18, -0.3, HW.orange);
      hwMapleV3(c, 78, 98, 18, 0.6, HW.yellow);
      hwMapleV3(c, 44, 110, 12, -0.6, HW.orange);
      c.restore();
    }
  }

  function hwArt11(c, card) {
    if (card.t === 'gwang') {
      /* 검정색 큼직한 오동잎이 카드 꽉 채움 */
      hwPaulowniaLeaf(c, 6, 24, 40, 19, 0.5, HW.ink);
      hwPaulowniaLeaf(c, 12, 16, 30, 15, 1.05, HW.ink);
      hwPaulowniaLeaf(c, 94, 20, 38, 18, 2.6, HW.ink);
      hwPaulowniaLeaf(c, 88, 14, 28, 14, 2.05, HW.ink);
      hwPaulowniaLeaf(c, 94, 112, 34, 16, 2.35, HW.ink);
      hwPaulowniaLeaf(c, 6, 108, 32, 15, 0.85, HW.ink);
      hwPaulowniaLeaf(c, 60, 136, 36, 17, -1.1, HW.ink);
      /* 노랑/빨강 오동꽃 */
      hwPaulowniaFlower(c, 24, 46, 1.15, HW.yellow);
      hwPaulowniaFlower(c, 78, 46, 1.15, HW.red);
      hwPaulowniaFlower(c, 82, 86, 1.0, HW.yellow);
      hwPaulowniaFlower(c, 18, 88, 1.0, HW.red);
      /* 화려한 봉황 */
      hwPhoenixV3(c, 48, 66, 1.05);
    } else if (card.t === 'bonus') {
      hwPaulowniaLeaf(c, 4, 30, 40, 19, 0.45, HW.ink);
      hwPaulowniaLeaf(c, 96, 28, 40, 19, 2.65, HW.ink);
      hwPaulowniaLeaf(c, 8, 128, 36, 17, 0.75, HW.ink);
      hwPaulowniaLeaf(c, 94, 126, 36, 17, 2.4, HW.ink);
      hwPaulowniaFlower(c, 20, 68, 1.1, HW.yellow);
      hwPaulowniaFlower(c, 82, 68, 1.1, HW.red);
      /* "쌍피" 붉은 원 */
      c.save();
      c.beginPath(); c.arc(56, 92, 30, 0, Math.PI * 2); c.fillStyle = HW.ink; c.fill();
      c.beginPath(); c.arc(56, 92, 27, 0, Math.PI * 2); c.fillStyle = HW.red; c.fill();
      c.strokeStyle = HW.yellow; c.lineWidth = 4; c.beginPath(); c.arc(56, 92, 24, 0, Math.PI * 2); c.stroke();
      c.fillStyle = HW.white; c.font = '900 27px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('쌍', 56, 86);
      c.font = '900 15px ' + FONT; c.fillStyle = HW.yellow;
      c.fillText('피', 56, 109);
      c.restore();
    } else {
      var flip = card.id === '11p2';
      c.save(); if (flip) { c.translate(100, 0); c.scale(-1, 1); }
      hwPaulowniaLeaf(c, 8, 116, 44, 20, 0.6, HW.ink);
      hwPaulowniaLeaf(c, 40, 134, 42, 19, -0.7, HW.ink);
      hwPaulowniaLeaf(c, 94, 108, 42, 20, 2.5, HW.ink);
      hwPaulowniaLeaf(c, 62, 136, 36, 17, -2.1, HW.ink);
      hwPaulowniaLeaf(c, 10, 24, 38, 18, 0.5, HW.ink);
      hwPaulowniaLeaf(c, 94, 26, 38, 18, 2.6, HW.ink);
      hwPaulowniaFlower(c, 34, 54, 1.25, HW.yellow);
      hwPaulowniaFlower(c, 66, 78, 1.25, HW.red);
      hwPaulowniaFlower(c, 44, 98, 1.0, HW.yellow);
      hwPaulowniaFlower(c, 80, 46, 0.95, HW.red);
      c.restore();
    }
  }

  function hwArt12(c, card) {
    if (card.t === 'gwang') {
      hwCloudBand(c);
      hwRainLinesV3(c);
      hwWillowV3(c);
      hwRainPersonV3(c, 40, 84, 0.98);
      hwFrogV3(c, 82, 124, 1.05);
    } else if (card.t === 'yeol') {
      hwCloudBand(c);
      hwRainLinesV3(c);
      hwSwallowV3(c, 44, 76, 1.8, -0.18);
    } else if (card.t === 'tti') {
      hwCloudBand(c);
      hwRainLinesV3(c);
      /* 꺾인 붉은 비띠 */
      c.save();
      c.lineJoin = 'miter'; c.miterLimit = 4; c.lineCap = 'butt';
      function bent(pts, lw, col) {
        c.save(); c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); c.lineTo(pts[1][0], pts[1][1]); c.lineTo(pts[2][0], pts[2][1]); c.stroke(); c.restore();
      }
      bent([[18, 130], [47, 81], [84, 32]], 33, HW.ink);
      bent([[18, 130], [47, 81], [84, 32]], 27, HW.white);
      bent([[18, 130], [47, 81], [84, 32]], 21, '#e01414');
      c.save(); c.fillStyle = 'rgba(17,17,17,.42)';
      c.beginPath(); c.moveTo(39, 72); c.lineTo(56, 78); c.lineTo(49, 94); c.closePath(); c.fill(); c.restore();
      c.restore();
    } else {
      hwCloudBand(c);
      hwRainLinesV3(c);
      hwLightningV3(c, 70, 58, 1.05);
      hwDrumV3(c, 32, 102, 0.95);
      /* "쌍피" 붉은 원 */
      c.save();
      c.beginPath(); c.arc(72, 112, 20, 0, Math.PI * 2); c.fillStyle = HW.ink; c.fill();
      c.beginPath(); c.arc(72, 112, 17.5, 0, Math.PI * 2); c.fillStyle = HW.red; c.fill();
      c.strokeStyle = HW.yellow; c.lineWidth = 2.8; c.beginPath(); c.arc(72, 112, 15, 0, Math.PI * 2); c.stroke();
      c.fillStyle = HW.white; c.font = '900 17px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('쌍', 72, 108);
      c.font = '900 9px ' + FONT; c.fillStyle = HW.yellow; c.fillText('피', 72, 121);
      c.restore();
    }
  }

  function hwArt(c, card) {
    var m = card.m;
    if (m === 1) hwArt1(c, card);
    else if (m === 2) hwArt2(c, card);
    else if (m === 3) hwArt3(c, card);
    else if (m === 4) hwArt4(c, card);
    else if (m === 5) hwArt5(c, card);
    else if (m === 6) hwArt6(c, card);
    else if (m === 7) hwArt7(c, card);
    else if (m === 8) hwArt8(c, card);
    else if (m === 9) hwArt9(c, card);
    else if (m === 10) hwArt10(c, card);
    else if (m === 11) hwArt11(c, card);
    else if (m === 12) hwArt12(c, card);
  }

  function hwGround(card) {
    switch (card.m) {
      case 1: return '#f7c600';
      case 2: return '#1c7c2c';
      case 3: return '#f0558a';
      case 4: return '#6a3ad0';
      case 5: return '#0e8a8a';
      case 6: return '#1654c8';
      case 7: return '#ef7a12';
      case 8: return card.t === 'gwang' ? '#111111' : '#0f2a5e';
      case 9: return '#a0121a';
      case 10: return '#c8102e';
      case 11: return '#42186e';
      case 12: return '#4a7aa8';
    }
    return '#f7c600';
  }

  /* ── 모서리 배지 (월 숫자 · 광/쌍) ─────────────────────────────── */
  function hwMonthBadge(c, m) {
    c.save();
    c.beginPath(); c.arc(15, 15, 11.4, 0, Math.PI * 2);
    c.fillStyle = '#fffdf2'; c.fill();
    c.strokeStyle = '#111111'; c.lineWidth = 3.2; c.stroke();
    c.fillStyle = '#111111'; c.font = '900 14.5px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(String(m), 15, 15.8);
    c.restore();
  }

  function hwTypeBadge(c, card) {
    if (card.t === 'gwang') {
      c.save();
      c.beginPath(); c.arc(84.5, 15, 12.4, 0, Math.PI * 2);
      c.fillStyle = card.bi ? '#1654c8' : '#d61a1a'; c.fill();
      c.strokeStyle = '#111111'; c.lineWidth = 3.2; c.stroke();
      c.strokeStyle = '#f7c600'; c.lineWidth = 2; c.beginPath(); c.arc(84.5, 15, 9.2, 0, Math.PI * 2); c.stroke();
      c.fillStyle = '#fffdf2'; c.font = '900 14px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(card.bi ? '雨' : '光', 84.5, 15.8);
      c.restore();
    } else if (card.t === 'bonus') {
      c.save();
      c.beginPath(); c.arc(84.5, 15, 12.4, 0, Math.PI * 2);
      c.fillStyle = '#d61a1a'; c.fill();
      c.strokeStyle = '#111111'; c.lineWidth = 3.2; c.stroke();
      c.strokeStyle = '#f7c600'; c.lineWidth = 2; c.beginPath(); c.arc(84.5, 15, 9.2, 0, Math.PI * 2); c.stroke();
      c.fillStyle = '#fffdf2'; c.font = '900 14px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('쌍', 84.5, 15.8);
      c.restore();
    }
  }

  /* ── 화투패 한 장 그리기 (도안은 카드별 2배 해상도 캐시 → 매 프레임 빠름) ── */
  var hwFaceCache = {};
  function hwRenderFace(c, card) {
    c.fillStyle = hwGround(card);
    c.fillRect(0, 0, 100, 142);
    hwArt(c, card);
    /* 굵은 검은 먹 테두리 */
    rr(c, 2.8, 2.8, 94.4, 136.4, 5.5);
    c.strokeStyle = '#111111'; c.lineWidth = 3.8; c.stroke();
    /* 모서리 배지 */
    hwMonthBadge(c, card.m);
    hwTypeBadge(c, card);
  }
  function hwFace(card) {
    var key = card.id;
    if (hwFaceCache[key]) return hwFaceCache[key];
    var oc = document.createElement('canvas');
    oc.width = 200; oc.height = 284;
    var g = oc.getContext('2d');
    g.scale(2, 2);
    hwRenderFace(g, card);
    hwFaceCache[key] = oc;
    return oc;
  }
  function drawCard(c, x, y, w, h, card, opt) {
    opt = opt || {};
    var r = Math.max(3, w * 0.06);
    if (!opt.noShadow) {
      c.save();
      c.shadowColor = 'rgba(0,0,0,.42)'; c.shadowBlur = Math.max(2, w * 0.16); c.shadowOffsetY = Math.max(1.5, h * 0.04);
      rr(c, x, y, w, h, r); c.fillStyle = '#fffdf4'; c.fill();
      c.restore();
    }
    c.save();
    rr(c, x, y, w, h, r); c.clip();
    c.imageSmoothingEnabled = true;
    try { c.imageSmoothingQuality = 'high'; } catch (e) {}
    c.drawImage(hwFace(card), x, y, w, h);
    c.restore();

    /* 외곽선 */
    rr(c, x + 0.5, y + 0.5, w - 1, h - 1, r);
    c.strokeStyle = 'rgba(17,17,17,.85)';
    c.lineWidth = Math.max(1.2, w * 0.028);
    c.stroke();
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

  /* 바닥 패 배치 — 가운데 뒤집힌 덱을 중심으로 좌측 무리 · 우측 무리로 둘러싼다.
     와이드: 8장 좌 2×2·우 2×2 (96×137) / 9~12장 좌우 2열×3행 / 13장~ 좌우 3열
     세로형: 8장 좌 2×2·우 2×2 (96×136) / 9~12장 좌우 2열×3행 / 13장~ 좌우 3열 */
  function fieldRects() {
    var n = S.field.length;
    var rects = [];
    if (!n) return rects;
    var cx = CW / 2, cy = FIELD_CY;
    var leftCount = Math.ceil(n / 2), rightCount = n - leftCount;
    var cols, rows, W, H, gapX, gapY, innerGap;
    if (n <= 12) {
      cols = 2;
      rows = Math.max(1, Math.ceil(leftCount / cols));
      if (WIDE) {
        if (rows >= 3) { gapX = 7; gapY = 8; H = Math.floor((FIELD_MAX_H - 2 * gapY) / 3); }
        else { gapX = 12; gapY = 8; H = Math.floor((FIELD_MAX_H - gapY) / 2); }
        innerGap = 44;
      } else {
        H = rows >= 3 ? 104 : 136;
        gapX = 8; gapY = 10; innerGap = 70;
      }
      W = Math.round(H * 0.704);
    } else {
      cols = 3;
      var sideMax = Math.ceil(n / 2);
      rows = Math.max(3, Math.ceil(sideMax / cols));
      if (WIDE) {
        gapX = 6; gapY = 5;
        H = Math.min(88, Math.floor((FIELD_MAX_H - (rows - 1) * gapY) / rows));
        innerGap = 44;
      } else {
        gapX = 8; gapY = 6;
        H = Math.min(104, Math.floor((356 - (rows - 1) * 6) / rows));
        innerGap = 34;
      }
      W = Math.round(H * 0.704);
    }
    var blockW = cols * W + (cols - 1) * gapX;
    var leftInner = cx - DECK_W / 2 - innerGap;
    var leftCX = leftInner - blockW / 2;
    var rightCX = cx + DECK_W / 2 + innerGap + blockW / 2;
    function placeBlock(count, blockCX, startIdx) {
      if (count <= 0) return;
      var rowsUsed = Math.max(1, Math.ceil(count / cols));
      var totalH = rowsUsed * H + (rowsUsed - 1) * gapY;
      var y0 = cy - totalH / 2;
      for (var j = 0; j < count; j++) {
        var r = Math.floor(j / cols), col = j % cols;
        var inRow = Math.min(cols, count - r * cols);
        var rowW = inRow * W + (inRow - 1) * gapX;
        var x0 = blockCX - rowW / 2;
        rects.push({ i: startIdx + j, x: Math.round(x0 + col * (W + gapX)), y: Math.round(y0 + r * (H + gapY)), w: W, h: H, card: S.field[startIdx + j] });
      }
    }
    placeBlock(leftCount, leftCX, 0);
    placeBlock(rightCount, rightCX, leftCount);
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

  /* ── 캔버스 글씨 도우미: 진한 알약 배경 + 굵은 고딕으로 어디서나 선명하게 ── */
  function drawPill(c, text, x, y, h, fs, opt) {
    opt = opt || {};
    var padX = opt.padX != null ? opt.padX : Math.round(fs * 0.62);
    c.save();
    c.font = '900 ' + fs + 'px ' + FONT;
    var tw = c.measureText(text).width;
    var w = Math.ceil(tw + padX * 2);
    var px = opt.align === 'center' ? Math.round(x - w / 2) : (opt.align === 'right' ? Math.round(x - w) : Math.round(x));
    rr(c, px, y, w, h, opt.r != null ? opt.r : h / 2);
    c.fillStyle = opt.bg || 'rgba(4,12,26,.9)'; c.fill();
    c.strokeStyle = opt.border || 'rgba(255,220,130,.9)'; c.lineWidth = opt.lw || 2.2; c.stroke();
    c.fillStyle = opt.color || '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(text, px + w / 2, y + h / 2 + Math.max(1, fs * 0.05));
    c.restore();
    return { x: px, y: y, w: w, h: h };
  }
  function drawFitText(c, text, cx, y, maxW, fs, minFs, weight, color, align) {
    var f = fs;
    c.save();
    c.textAlign = align || 'center'; c.textBaseline = 'middle';
    do {
      c.font = (weight || '900') + ' ' + f + 'px ' + FONT;
      if (c.measureText(text).width <= maxW || f <= minFs) break;
      f -= 1;
    } while (f > minFs);
    c.fillStyle = color || '#fff';
    c.fillText(text, cx, y);
    c.restore();
    return f;
  }

  function multItems() {
    var x2 = [];
    if (S.go[0] > 0) x2.push('나 ' + S.go[0] + '고');
    if (S.go[1] > 0) x2.push('AI ' + S.go[1] + '고');
    if (S.shake > 0) x2.push('흔들기 ×' + Math.pow(2, S.shake));
    if (S.carryMult > 1) x2.push('나가리 ×' + S.carryMult);
    return x2;
  }

  /* 와이드: 오른쪽 위 '판 배수' 대형 칩 */
  function drawMultChip(c) {
    var x = CW - 20 - 236, y = 12, w = 236, h = 54;
    rr(c, x, y, w, h, 13);
    c.fillStyle = 'rgba(4,12,26,.9)'; c.fill();
    c.strokeStyle = 'rgba(255,150,170,.8)'; c.lineWidth = 2.2; c.stroke();
    c.textAlign = 'left'; c.textBaseline = 'middle';
    c.fillStyle = '#dbe6ff'; c.font = '900 15.5px ' + FONT;
    c.fillText('🔥 판 배수', x + 15, y + 18);
    var items = multItems();
    var txt = items.length ? items.join(' · ') : '없음';
    drawFitText(c, txt, x + w / 2, y + 39, w - 24, 20, 11, '900', items.length ? '#ffd166' : '#9fb0da', 'center');
  }

  /* 세로형: 하단 판 배수 · 남은 패 박스 (와이드에서는 오른쪽 스코어보드가 담당) */
  function drawBottomStrip(c) {
    var y = 852, h = 70;
    rr(c, 8, y, 340, h, 13);
    c.fillStyle = 'rgba(4,12,26,.88)'; c.fill();
    c.strokeStyle = 'rgba(255,150,170,.75)'; c.lineWidth = 2; c.stroke();
    c.textAlign = 'left'; c.textBaseline = 'middle';
    c.fillStyle = '#dbe6ff'; c.font = '900 15px ' + FONT;
    c.fillText('🔥 판 배수', 22, y + 17);
    var items = multItems();
    if (!items.length) {
      c.fillStyle = '#9fb0da'; c.font = '900 18px ' + FONT;
      c.fillText('없음', 22, y + 46);
    } else if (items.length === 1) {
      drawFitText(c, items[0], 22, y + 46, 340 - 32, 20, 12, '900', '#ffd166', 'left');
    } else {
      drawFitText(c, items[0], 22, y + 38, 340 - 32, 16, 11, '900', '#ffd166', 'left');
      drawFitText(c, items.slice(1).join(' · '), 22, y + 57, 340 - 32, 15, 10, '900', '#ffd166', 'left');
    }
    rr(c, 412, y, 340, h, 13);
    c.fillStyle = 'rgba(4,12,26,.88)'; c.fill();
    c.strokeStyle = 'rgba(255,220,130,.75)'; c.lineWidth = 2; c.stroke();
    var left = S.hands[0].length + S.hands[1].length + S.deck.length;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#ffe27a'; c.font = '900 18px ' + FONT;
    c.fillText('남은 패 ' + left + ' · ' + S.round + '판', 412 + 170, y + 26);
    c.fillStyle = '#cfdcff'; c.font = '800 14px ' + FONT;
    c.fillText('🎴 동구 맞고 · 신맞고 스타일', 412 + 170, y + 51);
  }

  function drawTakenRow(c, p, y) {
    var g = takenRowGeom(p);
    var list = g.list;
    var lh = WIDE ? 36 : 28, lfs = WIDE ? 19 : 14.5;
    drawPill(c, p === 1 ? '🤖 AI 먹은 패' : '🙋 내 먹은 패', WIDE ? 20 : 10, y + Math.round((TAKEN_H - lh) / 2), lh, lfs,
      { align: 'left', color: p === 1 ? '#dbe9ff' : '#ffe9f0', border: p === 1 ? 'rgba(150,200,255,.85)' : 'rgba(255,190,120,.9)' });
    if (!list.length) {
      c.fillStyle = 'rgba(255,255,255,' + (WIDE ? '0.5' : '0.42') + ')';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = (WIDE ? '800 20px ' : '800 14px ') + FONT;
      c.fillText(p === 0 ? '내가 먹은 패가 여기에 모입니다' : 'AI가 먹은 패가 여기에 모입니다', CW / 2, y + TAKEN_H / 2);
      return;
    }
    for (var i = 0; i < list.length; i++) {
      if (isFlying(list[i].id)) continue;
      drawCard(c, g.x0 + i * g.step, y, TAKEN_W, TAKEN_H, list[i], { noShadow: i > 0 });
    }
  }

  /* 날아가는 패 — 포물선 · 회전 · 덱 패는 앞뒤로 뒤집히며 착지 */
  function drawFlightCard(c, f, now) {
    var k = Math.min(1, Math.max(0, (now - f.t0) / f.dur));
    var e = Math.pow(k, 1.32);
    var x = f.from.x + (f.to.x - f.from.x) * e;
    var y = f.from.y + (f.to.y - f.from.y) * e - Math.sin(Math.PI * k) * f.arc;
    var w = f.from.w + (f.to.w - f.from.w) * e;
    var h = f.from.h + (f.to.h - f.from.h) * e;
    var rot = (f.rot || 0) * (1 - k) + Math.sin(Math.PI * k) * 0.055;
    var squish = k > 0.86 ? 1 - ((k - 0.86) / 0.14) * 0.07 : 1;
    c.save();
    c.translate(x + w / 2, y + h / 2);
    c.rotate(rot);
    var lift = Math.sin(Math.PI * k) * f.lift;
    c.save();
    c.globalAlpha = 0.30 * (1 - k * 0.35);
    c.fillStyle = '#000';
    rr(c, -w / 2 + 4, -h / 2 + 9 + lift * 0.75, w, h, Math.max(3, w * 0.06)); c.fill();
    c.restore();
    if (f.flip && k < 0.5) {
      c.scale(Math.max(0.05, 1 - k * 2), squish);
      drawCardBack(c, -w / 2, -h / 2, w, h);
    } else {
      if (f.flip) c.scale(Math.max(0.05, (k - 0.5) * 2), squish);
      else c.scale(1, squish);
      drawCard(c, -w / 2, -h / 2, w, h, f.card, { noShadow: true });
    }
    c.restore();
  }

  function draw() {
    if (!ctx || destroyed) return;
    var c = ctx;
    var t = (window.performance && performance.now) ? performance.now() : Date.now();
    c.clearRect(0, 0, CW, CH);

    /* 펠트 테이블 */
    var bg = c.createRadialGradient(CW * 0.5, CH * 0.42, 60, CW * 0.5, CH * 0.5, Math.max(CW, CH) * 0.82);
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

    /* AI 손패(뒷면) + 라벨 알약 */
    var nAi = S.hands[1].length;
    var backsW = nAi ? AI_BACK_W + (nAi - 1) * AI_BACK_STEP : AI_BACK_W;
    var bx0 = (CW - backsW) / 2;
    for (var ai = 0; ai < nAi; ai++) drawCardBack(c, bx0 + ai * AI_BACK_STEP, AI_BACK_Y, AI_BACK_W, AI_BACK_H);
    if (!nAi) {
      c.fillStyle = 'rgba(255,255,255,.55)'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '900 ' + (WIDE ? 20 : 15) + 'px ' + FONT;
      c.fillText('AI 손패 없음', CW / 2, AI_BACK_Y + AI_BACK_H / 2);
    }
    drawPill(c, '🤖 AI 손패 · ' + nAi + '장', WIDE ? 20 : 10, WIDE ? 16 : 7, WIDE ? 36 : 30, WIDE ? 20 : 15.5,
      { align: 'left', color: '#f2f7ff', border: 'rgba(255,220,130,.78)' });

    if (WIDE) drawMultChip(c);

    /* AI 먹은 패 (왼쪽 라벨 알약 포함) */
    drawTakenRow(c, 1, AI_TAKEN_Y);

    /* 바닥 패 라벨 알약 (가운데 덱 위) */
    var flyingFieldN = 0;
    for (var fq = 0; fq < S.field.length; fq++) if (isFlying(S.field[fq].id)) flyingFieldN++;
    var shownFieldN = S.field.length - flyingFieldN;
    drawPill(c, '바닥 패 · ' + shownFieldN + '장', CW / 2, WIDE ? 200 : 158, WIDE ? 36 : 34, WIDE ? 21 : 17,
      { align: 'center', color: '#ffe27a', border: 'rgba(255,220,130,.85)' });

    var fr = fieldRects();
    for (var fi = 0; fi < fr.length; fi++) {
      var r = fr[fi];
      if (isFlying(r.card.id)) continue;
      var fb = bumpOf(r.card.id, t);
      if (fb) {
        c.save();
        c.translate(r.x + r.w / 2 + fb.dx, r.y + r.h / 2 + fb.dy);
        c.rotate(fb.rot);
        drawCard(c, -r.w / 2, -r.h / 2, r.w, r.h, r.card, {});
        c.restore();
      } else {
        drawCard(c, r.x, r.y, r.w, r.h, r.card, {});
      }
      /* 같은 달 2장↑ / 뻑 표시 — 카드 크기에 비례한 굵은 배지 */
      var sameCnt = 0;
      for (var q = 0; q < S.field.length; q++) if (S.field[q].m === r.card.m) sameCnt++;
      if (sameCnt >= 2 && (fi === 0 || S.field[fi - 1].m !== r.card.m)) {
        var label = sameCnt >= 3 ? '뻑' : sameCnt + '장';
        var bh = Math.max(18, Math.round(r.h * 0.155));
        var bw = Math.round(Math.max(bh * 1.85, r.w * 0.5));
        var bfs = Math.max(11, Math.round(bh * 0.74));
        var bx = Math.round(r.x + (r.w - bw) / 2), by = Math.round(r.y + r.h - bh - Math.max(3, r.h * 0.03));
        rr(c, bx, by, bw, bh, Math.round(bh / 2));
        c.fillStyle = sameCnt >= 3 ? '#c2183a' : 'rgba(5,12,28,.95)'; c.fill();
        c.strokeStyle = 'rgba(255,226,122,.95)'; c.lineWidth = 2; c.stroke();
        c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '900 ' + bfs + 'px ' + FONT;
        c.fillText(label, bx + bw / 2, by + bh / 2 + 1);
      }
    }

    /* 맞대어 잠시 대기 중인 3장(따닥 판정 전) — 살짝 겹치고 흔들리며 버팀 */
    if (ANIM.pending) {
      var PD = ANIM.pending, pdt = t - PD.t0;
      var pw = Math.max(0, 1 - pdt / 320);
      for (var pi = 0; pi < PD.cards.length; pi++) {
        var pc = PD.cards[pi];
        var isTop = pi === PD.cards.length - 1;
        c.save();
        c.translate(pc.x + pc.w / 2 + (isTop ? Math.sin(pdt / 15) * 2.5 * pw : Math.sin(pdt / 18 + pi) * 1.6 * pw),
                    pc.y + pc.h / 2 + (isTop ? 0 : Math.sin(pdt / 20 + pi * 1.4) * 1.2 * pw));
        c.rotate((isTop ? -0.025 : 0) + Math.sin(pdt / 22 + pi * 1.8) * 0.014 * (pw + 0.15));
        drawCard(c, -pc.w / 2, -pc.h / 2, pc.w, pc.h, pc.card, { noShadow: pi === 0 });
        c.restore();
      }
    }

    /* 중앙 덱 — 바닥 패가 둘러싸는 중심 */
    var dkX = DECK_X, dkY = DECK_Y;
    drawCardBack(c, dkX + 6, dkY - 5, DECK_W, DECK_H);
    drawCardBack(c, dkX + 3, dkY - 2.5, DECK_W, DECK_H);
    drawCardBack(c, dkX, dkY, DECK_W, DECK_H);
    drawPill(c, '덱 ' + S.deck.length, CW / 2, dkY + DECK_H - (WIDE ? 6 : 3), WIDE ? 34 : 26, WIDE ? 20 : 15,
      { align: 'center', color: '#ffe27a', border: 'rgba(255,220,130,.85)' });
    if (S.phase === 'player' && !S.busy && !S.over) {
      var pulse = 0.35 + 0.35 * Math.sin(t / 300);
      c.save(); c.globalAlpha = pulse; rr(c, dkX - 6, dkY - 6, DECK_W + 12, DECK_H + 12, 12);
      c.strokeStyle = '#ffe27a'; c.lineWidth = 3; c.stroke(); c.restore();
    }

    /* 차례 안내 — 큰 알약 + 굵은 흰 글씨 */
    var hintText = '';
    var narrow = !WIDE && shownFieldN > 8;
    if (S.phase === 'player' && S.busy) hintText = narrow ? '🎴 패 내는 중…' : '🎴 패를 내는 중…';
    else if (S.phase === 'player') hintText = narrow ? '👉 내 차례 — 손패 탭' : '👉 내 차례 — 손패를 탭하세요';
    else if (S.phase === 'ai') hintText = narrow ? '🤖 AI 생각 중…' : '🤖 AI가 생각 중…';
    else if (S.phase === 'go') hintText = narrow ? '🔥 고 / 스톱' : '🔥 고 또는 스톱을 고르세요!';
    else if (S.phase === 'shake') hintText = narrow ? '🫨 흔들기 선택' : '🫨 흔들기 / 그냥 내기 선택';
    else if (S.phase === 'over') hintText = narrow ? '판 끝' : '판이 끝났습니다';
    var hintFs = WIDE ? 25 : (narrow ? 15.5 : 17);
    var hintH = WIDE ? 44 : 36;
    var hintY = WIDE ? 150 : 446;
    var hotHint = S.phase === 'go' || S.phase === 'shake';
    c.save();
    c.font = '900 ' + hintFs + 'px ' + FONT;
    var htw = c.measureText(hintText).width;
    var hpad = WIDE ? hintFs * 1.7 : (narrow ? hintFs * 1.3 : hintFs * 1.5);
    var hw = Math.min(CW - 40, Math.ceil(htw + hpad));
    rr(c, CW / 2 - hw / 2, hintY, hw, hintH, hintH / 2);
    c.fillStyle = hotHint ? 'rgba(70,20,8,.94)' : 'rgba(4,12,26,.9)'; c.fill();
    c.strokeStyle = hotHint ? 'rgba(255,196,96,1)' : 'rgba(255,220,130,.9)'; c.lineWidth = 2.6; c.stroke();
    c.fillStyle = hotHint ? '#fff3b0' : '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(hintText, CW / 2, hintY + hintH / 2 + Math.max(1, hintFs * 0.05));
    c.restore();

    /* 내 먹은 패 (왼쪽 라벨 알약 포함) */
    drawTakenRow(c, 0, PLAYER_TAKEN_Y);

    /* 내 손패 */
    if (S.phase === 'player' && S.hands[0].length) {
      rr(c, HAND_BOX_X, HAND_BOX_Y, HAND_BOX_W, HAND_BOX_H, 18);
      c.fillStyle = 'rgba(255,255,255,.055)'; c.fill();
    }
    var hr = handRects();
    for (var hi = 0; hi < hr.length; hi++) {
      var hrect = hr[hi];
      if (!hrect.card) continue;
      drawCard(c, hrect.x, hrect.y, hrect.w, hrect.h, hrect.card, {});
    }

    /* 하단 스트립 (세로형 한정): 판 배수 · 남은 패 박스 */
    if (!WIDE) drawBottomStrip(c);

    /* 충돌 충격 링 · 날아가는 패 (가장 위) */
    for (var ri = 0; ri < ANIM.rings.length; ri++) {
      var rg = ANIM.rings[ri];
      var rk = (t - rg.t0) / rg.dur;
      if (rk < 0 || rk >= 1) continue;
      var rw = rg.w * (1 + rk * 0.42), rh = rg.h * (1 + rk * 0.42);
      c.save();
      c.globalAlpha = (1 - rk) * 0.78;
      c.strokeStyle = rg.color; c.lineWidth = 3.5 * (1 - rk * 0.5);
      c.shadowColor = rg.color; c.shadowBlur = 14;
      rr(c, rg.x - rw / 2, rg.y - rh / 2, rw, rh, 10); c.stroke();
      c.restore();
    }
    for (var fli = 0; fli < ANIM.flights.length; fli++) drawFlightCard(c, ANIM.flights[fli], t);
    if (ANIM.rings.length) {
      ANIM.rings = ANIM.rings.filter(function (g) { return t - g.t0 < g.dur; });
    }
    if (ANIM.bumps.length) {
      ANIM.bumps = ANIM.bumps.filter(function (g) { return t - g.t0 < g.dur; });
    }
  }

  /* ── DOM 업데이트 ──────────────────────────────────────────────── */
  function setText(id, txt) { var el = $(id); if (el) el.textContent = txt; }
  var sbCache = {};

  /* 오른쪽(모바일은 위) 대형 스코어보드 — 값이 바뀔 때만 DOM을 건드린다 */
  function syncScoreboard() {
    if (destroyed) return;
    var my = liveScore(0) + '점', ai = liveScore(1) + '점';
    var money = Arcade.fmtNumber(S.rec.money);
    var best = S.rec.best ? S.rec.best + '점' : '-';
    var left = S.hands[0].length + S.hands[1].length + S.deck.length;
    var round = S.round;
    if (sbCache.score !== my) { setText('mg-score', my); sbCache.score = my; }
    if (sbCache.ai !== ai) { setText('mg-aiscore', ai); sbCache.ai = ai; }
    if (sbCache.money !== money) { setText('mg-money', money); sbCache.money = money; }
    if (sbCache.best !== best) { setText('mg-best', best); sbCache.best = best; }
    if (sbCache.left !== left) { setText('mg-left', String(left)); sbCache.left = left; }
    if (sbCache.round !== round) { setText('mg-round', String(round)); sbCache.round = round; }
    var myTag = $('mg-mytag'), aiTag = $('mg-aitag');
    if (myTag) { var md = S.starter === 0 ? '' : 'none'; if (myTag.style.display !== md) myTag.style.display = md; }
    if (aiTag) { var ad = S.starter === 1 ? '' : 'none'; if (aiTag.style.display !== ad) aiTag.style.display = ad; }
    var meCard = $('mg-sb-me'), aiCard = $('mg-sb-ai');
    if (meCard) meCard.classList.toggle('is-turn', S.phase === 'player' || S.phase === 'go' || S.phase === 'shake');
    if (aiCard) aiCard.classList.toggle('is-turn', S.phase === 'ai');
  }

  function updateDiffInfo() {
    var d = DIFFS[S.difficulty] || DIFFS.mid;
    setText('mg-diffinfo', d.label + ' · ' + d.desc);
  }

  function updateAll() {
    if (destroyed) return;
    syncScoreboard();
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
            '<div class="mg-side">' +
            '<div class="mg-scoreboard" id="mg-scoreboard" aria-label="점수판">' +
              '<div class="mg-sb-card mg-sb-me" id="mg-sb-me">' +
                '<div class="mg-sb-head"><span>🙋 내 점수</span><span class="mg-sb-tag" id="mg-mytag" style="display:none">선</span></div>' +
                '<div class="mg-sb-val" id="mg-score">0점</div>' +
              '</div>' +
              '<div class="mg-sb-card mg-sb-ai" id="mg-sb-ai">' +
                '<div class="mg-sb-head"><span>🤖 AI 점수</span><span class="mg-sb-tag" id="mg-aitag" style="display:none">선</span></div>' +
                '<div class="mg-sb-val" id="mg-aiscore">0점</div>' +
              '</div>' +
              '<div class="mg-sb-card mg-sb-money">' +
                '<div class="mg-sb-head"><span>💰 보유 머니</span></div>' +
                '<div class="mg-sb-val" id="mg-money">100,000</div>' +
                '<div class="mg-sb-sub">최고 <b id="mg-best">-</b></div>' +
              '</div>' +
              '<div class="mg-sb-meta"><span>남은 패 <b id="mg-left">36</b></span><span><b id="mg-round">1</b>판</span></div>' +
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
              '<details class="mg-rule-details">' +
                '<summary>📖 규칙 요약</summary>' +
                '<div class="mg-rule">' +
                  '<b>7점</b>부터 <b>고/스톱</b> · 고마다 +1점, <b>3고부터 ×2</b> (4고 ×4)<br>' +
                  '<b>쪽·따닥·쓸·폭탄</b> → 상대 피 1장 · <b>자뻑</b> → 2장<br>' +
                  '<b>광박</b>(상대 광 0) · <b>피박</b>(상대 피 7장 이하) · <b>고박</b> · <b>멍따</b>(열끗 7장~) ×2<br>' +
                  '점수: 3광 3점(비광 2)·4광 4·5광 15 · 고도리 5 · 홍/청/초단 3 · 열끗·띠 5장~ 1점씩 · 피 10장~ 1점씩(쌍피 2장)' +
                '</div>' +
              '</details>' +
              '<div class="mg-actions">' +
                '<button class="btn" type="button" id="mg-new">🔄 새 판</button>' +
              '</div>' +
            '</div>' +
            '</div>' +
            '<p class="mg-hint">손패를 <b>탭</b>하면 바로 냅니다 · 같은 달 3장은 <b>흔들기</b> · 4번째 패가 있으면 <b>💣 폭탄</b>! · 7점부터 <b>고/스톱</b> · <span class="kbd">Esc</span> 일시정지</p>' +
          '</div>' +
        '</div>';

      canvas = root.querySelector('#mg-canvas');
      ctx = canvas ? canvas.getContext('2d') : null;
      ac = new AbortController();
      destroyed = false;
      S.destroyed = false;
      sbCache = {};

      /* 데스크톱(≥860px)은 가로 와이드 보드(1120×720), 좁은 화면은 세로형(760×940) */
      wideMq = window.matchMedia ? window.matchMedia('(min-width: 860px)') : null;
      applyLayout(!!(wideMq && wideMq.matches));
      if (wideMq) {
        var onWideChange = function () { if (!destroyed) applyLayout(!!wideMq.matches); };
        if (wideMq.addEventListener) wideMq.addEventListener('change', onWideChange, { signal: ac.signal });
        else if (wideMq.addListener) wideMq.addListener(onWideChange);
      }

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
        ensureHwCtx();
        if (!canvas) return;
        var pt = toCanvas(e);
        if (S.phase === 'player' && !S.busy && !S.over) {
          var hit = hitHand(pt.x, pt.y);
          if (hit) { S.hoverIdx = hit.i; onHandClick(hit.i); }
        }
      }, { signal: ac.signal });
      canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); }, { signal: ac.signal });

      window.addEventListener('pointerdown', function () { ensureHwCtx(); }, { capture: true, passive: true, signal: ac.signal });
      window.addEventListener('keydown', function (e) {
        ensureHwCtx();
        if (S.phase !== 'player' || S.busy || S.over) return;
        if (e.key >= '1' && e.key <= '9') { onHandClick(Number(e.key) - 1); }
        else if (e.key === '0') { onHandClick(9); }
      }, { signal: ac.signal });

      if (TEST_HOOK) exposeTestHook();

      startRound(0);

      function loop() {
        if (destroyed) return;
        settleDueFlights(nowMs());
        draw();
        syncScoreboard();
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
          canvas = null; ctx = null; wideMq = null;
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
      HITS.length = 0;
      resetAnims();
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
      clacks: function () { return HITS.slice(); },
      anims: function () {
        var now = nowMs();
        return {
          instant: ANIM.instant,
          flights: ANIM.flights.map(function (f) { return { id: f.card && f.card.id, dur: f.dur, t0: f.t0, elapsed: now - f.t0, from: f.from, to: f.to, flip: f.flip }; }),
          pending: ANIM.pending ? ANIM.pending.cards.map(function (p) { return p.card.id; }) : null,
          bumps: ANIM.bumps.length,
          rings: ANIM.rings.length
        };
      },
      setInstant: function (v) { ANIM.instant = (v !== false); resetAnims(); return ANIM.instant; },
      info: function () {
        return {
          cw: CW, ch: CH, wide: WIDE, handW: HAND_W, handH: HAND_H, handY0: HAND_Y0, handRowH: HAND_ROW_H, handPerRow: HAND_PER_ROW,
          takenW: TAKEN_W, takenH: TAKEN_H, takenStep: TAKEN_STEP, aiTakenY: AI_TAKEN_Y, playerTakenY: PLAYER_TAKEN_Y,
          deckW: DECK_W, deckH: DECK_H, deckX: DECK_X, deckY: DECK_Y, fieldCY: FIELD_CY,
          viewed: { x0: 0, y0: 0 }
        };
      },
      takenRects: function (p) {
        var g = takenRowGeom(p);
        var y = p === 1 ? AI_TAKEN_Y : PLAYER_TAKEN_Y;
        return g.list.map(function (c, i) { return { id: c.id, x: g.x0 + i * g.step, y: y, w: TAKEN_W, h: TAKEN_H }; });
      },
      textW: function (text, fs) {
        var cv = document.createElement('canvas');
        var g = cv.getContext('2d');
        g.font = '900 ' + fs + 'px ' + FONT;
        return Math.ceil(g.measureText(text).width);
      }
    };
  }
})();
