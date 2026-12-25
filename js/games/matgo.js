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
      '.mg-confetti{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:30}',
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
      /* 선택 모달(고/스톱·흔들기): 판을 가리지 않는 콤팩트 반투명 플로팅 바 — 배경 어둡게 덮지 않음 */
      '.mg-modal{position:absolute;inset:0;z-index:14;display:none;align-items:flex-end;justify-content:center;padding:0 6px 0.5%;',
      '  background:rgba(0,0,0,.05);pointer-events:none}',
      '.mg-modal.show{display:flex;animation:fadeIn .16s ease}',
      '.mg-stage-wrap.mg-wide .mg-modal{align-items:flex-start;padding:0}',
      '.mg-stage-wrap.mg-wide .mg-modal-card{position:absolute;top:20.9%;left:50%;transform:translateX(-50%);width:min(calc(100% - 20px),760px);padding:5px 10px}',
      '.mg-stage-wrap.mg-wide .mg-modal-card .btn{min-height:32px}',
      '.mg-modal-card{pointer-events:auto;width:min(100%,760px);display:flex;flex-wrap:nowrap;align-items:center;justify-content:center;gap:6px 10px;',
      '  background:rgba(10,20,46,.80);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);border:2px solid #ffd66b;border-radius:14px;',
      '  padding:6px 10px;text-align:center;color:#fff;box-shadow:0 8px 22px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.15)}',
      '.mg-modal-card h3{margin:0;font-size:clamp(14px,1.7vw,17px);font-weight:900;color:#ffe27a;letter-spacing:-.02em;white-space:nowrap}',
      '.mg-modal-card p{margin:0;font-size:12px;color:#d5defa;line-height:1.35}',
      '.mg-modal-card #mg-goscore,.mg-modal-card #mg-shaketext{flex:1 1 auto;min-width:0;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:800}',
      '.mg-modal-card .mg-break{margin:0;gap:4px;flex-wrap:nowrap;overflow:hidden;flex:0 1 auto}',
      '.mg-modal-card .mg-break span{font-size:10.5px;padding:2px 6px;white-space:nowrap}',
      '.mg-modal-card .mg-gohint{display:none}',
      '.mg-modal-card .ov-actions{display:flex;gap:6px;justify-content:center;flex-wrap:nowrap;margin:0;flex:0 0 auto}',
      '.mg-modal-card .btn{min-height:34px;font-size:12.5px;padding:5px 10px;white-space:nowrap}',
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
      '.mg-diff .mg-mode-btn.is-active{background:linear-gradient(180deg,#ffe88f 0%,#ffc83d 48%,#ff9f1c 100%);border-color:#fff0c0;color:#1c1226}',
      /* ── 토너먼트 패널 · 딴돈 게이지 ── */
      '.mg-tour{display:none;flex-direction:column;gap:5px;padding:7px 9px 8px;border-radius:11px;background:linear-gradient(180deg,rgba(24,44,112,.84),rgba(9,15,45,.72));border:1.5px solid rgba(255,214,107,.55);color:#fff;width:100%;box-sizing:border-box}',
      '.mg-root.mode-tour .mg-tour{display:flex}',
      '.mg-root.mode-tour .mg-free-only{display:none !important}',
      '.mg-root:not(.mode-tour) .mg-tour-only{display:none !important}',
      '.mg-root.mode-tour .mg-diffgroup{display:none}',
      '.mg-root.mode-tour .mg-sb-val{font-size:clamp(17px,4.9vw,24px)}',
      '.mg-sb-card > .mg-free-only,.mg-sb-card > .mg-tour-only{width:100%;display:flex;flex-direction:column;align-items:center;min-width:0}',
      '.mg-tour-top{display:flex;align-items:center;gap:5px;flex-wrap:nowrap;white-space:nowrap;overflow:hidden;min-width:0}',
      '.mg-tour-round{font-size:13px;font-weight:900;color:#ffe27a;letter-spacing:-.01em;flex:0 0 auto}',
      '.mg-tour-opp{font-size:12px;font-weight:800;color:#eaf0ff;overflow:hidden;text-overflow:ellipsis;min-width:0}',
      '.mg-tour-tag{font-size:10.5px;font-weight:900;padding:1px 5px;border-radius:6px;background:#ffcf3d;color:#3a2200;flex:0 0 auto}',
      '.mg-tour-point{margin-left:auto;font-size:11px;font-weight:800;color:#a8ffd8;flex:0 0 auto}',
      '.mg-tour-point b{color:#fff3b0}',
      '.mg-tour-ladder{display:flex;align-items:center;gap:2px;font-size:10px;font-weight:900;color:#8ea2d8}',
      '.mg-tour-ladder span{flex:1 1 0;text-align:center;padding:2px 0;border-radius:6px;background:rgba(255,255,255,.07);border:1px solid rgba(140,170,255,.22);white-space:nowrap}',
      '.mg-tour-ladder span.done{background:rgba(52,245,165,.18);border-color:rgba(52,245,165,.55);color:#b8ffe2}',
      '.mg-tour-ladder span.now{background:linear-gradient(180deg,#ffe88f,#ff9f1c);border-color:#fff0c0;color:#1c1226;box-shadow:0 0 8px rgba(255,200,61,.6)}',
      '.mg-tour-nums{display:grid;grid-template-columns:1fr 1fr;gap:4px}',
      '.mg-tour-num{background:rgba(34,52,124,.55);border:1px solid rgba(140,170,255,.3);border-radius:8px;padding:3px 7px;display:flex;flex-direction:column;min-width:0}',
      '.mg-tour-num em{font-style:normal;font-size:10px;font-weight:800;color:#c9d6f8;white-space:nowrap}',
      '.mg-tour-num b{font-size:16px;font-weight:900;line-height:1.15;color:#ffe27a;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.mg-tour-num.opp b{color:#d3e4ff}',
      '.mg-tour-goal{display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:11px;font-weight:800;color:#dbe6ff;white-space:nowrap}',
      '.mg-tour-goal b{color:#a8ffd8}',
      '.mg-tour-new{flex:0 0 auto;min-height:28px !important;font-size:11px !important;padding:3px 8px !important}',
      '.mg-gauge{height:9px;border-radius:999px;background:rgba(4,12,26,.7);border:1px solid rgba(140,170,255,.35);overflow:hidden;width:100%;box-sizing:border-box}',
      '.mg-gauge i{display:block;height:100%;width:0%;border-radius:999px;background:linear-gradient(90deg,#34f5a5,#ffe27a 70%,#ff9f1c);transition:width .3s ease}',
      '.mg-sb-gauge{height:8px;border-radius:999px;background:rgba(4,12,26,.7);border:1px solid rgba(140,240,192,.4);overflow:hidden;width:100%;margin:3px 0 2px;box-sizing:border-box}',
      '.mg-sb-gauge i{display:block;height:100%;width:0%;border-radius:999px;background:linear-gradient(90deg,#34f5a5,#ffe27a 70%,#ff9f1c);transition:width .3s ease}',
      '.mg-sb-money.is-danger{border-color:#ff5c7a;box-shadow:0 0 0 2px rgba(255,92,122,.5),inset 0 1px 0 rgba(170,205,255,.28)}',
      /* ── 우승 트로피 세리머니 ── */
      '.mg-trophy{display:none;font-size:clamp(58px,13vw,104px);line-height:1;margin-top:-4px;filter:drop-shadow(0 0 18px rgba(255,200,61,.95));animation:mgTrophy 1.1s ease-in-out infinite alternate}',
      '.mg-result.mg-champ .mg-trophy{display:block}',
      '@keyframes mgTrophy{0%{transform:translateY(0) scale(1) rotate(-4deg)}100%{transform:translateY(-8px) scale(1.08) rotate(4deg)}}',
      '.mg-result.mg-champ{border-color:#ffe27a !important;box-shadow:0 0 0 2px rgba(255,226,122,.6),0 0 44px rgba(255,190,50,.65),0 14px 40px rgba(0,0,0,.55) !important;background:radial-gradient(circle at 50% 16%, rgba(132,92,12,.96) 0%, rgba(24,18,52,.97) 64%) !important}',
      '.mg-result.mg-champ h3{font-size:clamp(22px,4.6vw,34px) !important;color:#fff3b0 !important;text-shadow:0 0 14px rgba(255,190,60,.9) !important}',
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
      '  .mg-stage-wrap:not(.mg-wide) .mg-modal-card{padding:3px 7px;gap:4px 6px}',
      '  .mg-stage-wrap:not(.mg-wide) .mg-modal-card h3{display:none}',
      '  .mg-stage-wrap:not(.mg-wide) .mg-modal-card #mg-goscore,.mg-stage-wrap:not(.mg-wide) .mg-modal-card #mg-shaketext{font-size:11px}',
      '  .mg-stage-wrap:not(.mg-wide) .mg-modal-card .mg-break{display:none}',
      '  .mg-stage-wrap:not(.mg-wide) .mg-modal-card .btn{min-height:32px;font-size:11.5px;padding:4px 8px}',
      '  .mg-diff .btn{min-height:44px}',
      '  .mg-tour{padding:5px 7px 6px;gap:4px}',
      '  .mg-tour-num b{font-size:14px}',
      '  .mg-tour-ladder{font-size:9px}',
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
      '  body.in-game #game-view:has(.mg-root.mode-tour) .mg-sb-val{font-size:clamp(28px,2.8vw,40px)}',
      '  body.in-game #game-view:has(.mg-root.mode-tour) .mg-sb-card > .mg-free-only,body.in-game #game-view:has(.mg-root.mode-tour) .mg-sb-card > .mg-tour-only{align-items:flex-start}',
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
  /* ── 딴돈 기준 맞고 토너먼트: 64강 → 32강 → 16강 → 8강 → 4강 → 결승 ── */
  var TOUR_NAMES = ['64강', '32강', '16강', '8강', '4강', '결승'];
  var TOUR_ROUNDS = [
    { name: '64강', opp: '효성동 아마추어', ai: 'easy', tag: '🌱 초급', point: 1000,  my: 12000,  oppMoney: 10000,  target: 8000 },
    { name: '32강', opp: '계양 클럽 유망주', ai: 'mid',  tag: '🌿 중급', point: 2000,  my: 24000,  oppMoney: 20000,  target: 16000 },
    { name: '16강', opp: '인천 실력자',     ai: 'mid',  tag: '🌿 중급', point: 5000,  my: 60000,  oppMoney: 50000,  target: 40000 },
    { name: '8강',  opp: '전국 대회 상위권', ai: 'hard', tag: '🔥 고급', point: 10000, my: 120000, oppMoney: 100000, target: 80000 },
    { name: '4강',  opp: '프로 화투 기사',  ai: 'hard', tag: '🔥 고급', point: 20000, my: 240000, oppMoney: 200000, target: 160000 },
    { name: '결승', opp: '전설의 타짜',     ai: 'taja', tag: '👑 타짜', point: 50000, my: 600000, oppMoney: 500000, target: 400000 }
  ];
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
    if (confCanvas && confCtx) {
      var dpr2 = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
      confCanvas.width = Math.round(CW * dpr2);
      confCanvas.height = Math.round(CH * dpr2);
      try { confCtx.setTransform(dpr2, 0, 0, dpr2, 0, 0); } catch (e) {}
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
    hard: { label: '고급', desc: '족보·고/스톱까지 노리는 고급 AI', noise: 10, shakeP: 0.72 },
    taja: { label: '타짜', desc: '상대 패를 읽고 고/스톱까지 완벽하게 노리는 전설의 타짜 AI', noise: 4, shakeP: 0.9 }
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
    /* 11월 오동 — 11b는 11월 일반 쌍피 패(피 2장, 다른 11월 패와 짝맞춤) */ [11, 'gwang', '11g', {}], [11, 'pi', '11b', { pp: 2 }], [11, 'pi', '11p1', {}], [11, 'pi', '11p2', {}],
    /* 12월 비 — 12b는 12월 일반 쌍피 패(피 2장, 다른 12월 패와 짝맞춤) */ [12, 'gwang', '12g', { bigwang: true }], [12, 'yeol', '12y', {}], [12, 'tti', '12t', { dan: null }], [12, 'pi', '12b', { pp: 2 }],
    /* 보너스 패 (황금/빨강 서비스 피) — 이 3장만 내면 바로 먹은 피(+2/+3) + 덱 한 장 보충 */
    [0, 'bonus', 'B2a', { pp: 2, service: true }], [0, 'bonus', 'B2b', { pp: 2, service: true }], [0, 'bonus', 'B3', { pp: 3, service: true }]
  ];
  var DECK_DEF = RAW_DEF.map(function (r) {
    var card = { id: r[2], m: r[0], t: r[1], dan: r[3].dan || null, godori: !!r[3].godori, kukjin: !!r[3].kukjin, bi: !!r[3].bigwang,
      pp: r[3].pp || (r[1] === 'pi' ? 1 : 0), service: !!r[3].service };
    card.name = card.m ? MONTH_INFO[card.m].name : '보너스';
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
      } else if (c.t === 'pi') pi += (c.pp || 1);
      else if (c.t === 'bonus') pi += (c.pp || 2);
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
    rec.tourBest = Math.max(0, Math.min(TOUR_NAMES.length, Number(rec.tourBest) || 0));
    rec.tourChamp = Math.max(0, Number(rec.tourChamp) || 0);
    return rec;
  }
  function saveRecord() {
    try { Arcade.storage.set(BEST_KEY, { money: S.rec.money, best: S.rec.best, w: S.rec.w, l: S.rec.l, tourBest: S.rec.tourBest || 0, tourChamp: S.rec.tourChamp || 0 }); } catch (e) {}
  }

  var S = {
    phase: 'idle',           /* idle | player | ai | go | shake | over */
    difficulty: 'mid',
    mode: 'tour',            /* tour = 딴돈 기준 토너먼트 / free = 자유 대전 */
    overAction: 'next',      /* next | tourNext | tourRetry | tourChamp */
    tour: null,              /* { active, round, myMoney, oppStart, oppMoney, target } */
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
    rec: { money: START_MONEY, best: 0, w: 0, l: 0, tourBest: 0, tourChamp: 0 },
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
  var confCanvas = null, confCtx = null;   /* 오버레이 위 색종이 캔버스 */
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
  var ANIM = { instant: TEST_HOOK, flights: [], bumps: [], rings: [], pending: null, hidden: {}, confetti: [], confettiT: 0 };
  var HITS = [];
  /* 2026-12-25: 패 가져오는 속도 완화(나·AI 공통) — 비행 시간·먹은 패 순차 이동 간격을 약 1.5~1.6배로 늦춤
     (손패 380→570 · 덱 뒤집기 360→540 · 먹은 패 230→360 · 순차 간격 72→110ms) */
  var FLY_HAND_MS = 570, FLY_DECK_MS = 540, FLY_TAKEN_MS = 360, TAKEN_STAGGER_MS = 110;
  var CONF_COLORS = ['#ffe27a', '#ff9f1c', '#ff5c7a', '#34f5a5', '#6fcdf0', '#fff6c0', '#ffd66b'];

  function nowMs() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
  function animInstant() { return ANIM.instant; }
  function resetAnims() {
    ANIM.flights.length = 0; ANIM.bumps.length = 0; ANIM.rings.length = 0; ANIM.pending = null; ANIM.hidden = {};
    ANIM.confetti.length = 0; ANIM.confettiT = 0;
  }
  /* 우승 세리머니 — 펠트 위로 쏟아지는 색종이 */
  function spawnConfetti(n) {
    for (var i = 0; i < n; i++) {
      ANIM.confetti.push({
        x: Math.random() * CW, y: -20 - Math.random() * CH * 0.5,
        vx: (Math.random() * 2 - 1) * 70, vy: 90 + Math.random() * 170,
        w: 5 + Math.random() * 6, h: 8 + Math.random() * 8,
        rot: Math.random() * Math.PI * 2, vr: (Math.random() * 2 - 1) * 7,
        col: CONF_COLORS[Math.floor(Math.random() * CONF_COLORS.length)],
        sway: 1.2 + Math.random() * 2, ph: Math.random() * Math.PI * 2, life: 0, max: 2.6 + Math.random() * 1.8
      });
    }
    if (ANIM.confetti.length > 320) ANIM.confetti.splice(0, ANIM.confetti.length - 320);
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
  /* ── 먹은 패 4종 그룹(광·열끗·띠·피) 끼리끼리 배치 ───────────────── */
  var TAKEN_GROUP_DEFS = [
    { key: 'gwang', label: '광', color: '#ffe27a', border: 'rgba(255,214,107,.92)', tray: 'rgba(4,12,26,.32)', trayLine: 'rgba(255,214,107,.46)' },
    { key: 'yeol',  label: '열', color: '#c3e9ff', border: 'rgba(120,200,255,.92)', tray: 'rgba(4,12,26,.32)', trayLine: 'rgba(120,200,255,.46)' },
    { key: 'tti',   label: '띠', color: '#ffd0da', border: 'rgba(255,140,168,.92)', tray: 'rgba(4,12,26,.32)', trayLine: 'rgba(255,140,168,.46)' },
    { key: 'pi',    label: '피', color: '#c9ffd9', border: 'rgba(130,240,170,.92)', tray: 'rgba(4,12,26,.32)', trayLine: 'rgba(130,240,170,.46)' }
  ];
  function takenGroupIndex(card) {
    if (card.t === 'gwang') return 0;
    if (card.t === 'yeol') return 1;
    if (card.t === 'tti') return 2;
    return 3;                                   /* 피·쌍피·보너스피는 모두 피 그룹 */
  }
  function takenGroupBadgeValue(gi, list) {
    if (gi !== 3) return list.length;           /* 광·열·띠는 장수 */
    var v = 0;                                  /* 피 그룹은 피 장수(쌍피 2·보너스 2/3 포함 — 족보의 피 장수와 같은 기준) */
    for (var i = 0; i < list.length; i++) v += (list[i].pp || 1);
    return v;
  }
  function takenMetrics() {
    if (WIDE) return { gapMin: 10, gapMax: 26, padX: 5, badgeH: 30, badgeFs: 15.5, badgePadX: 8, badgeGap: 5, baseStep: 28, trayR: 10, trayPadY: 2, minStep: 5 };
    return { gapMin: 6, gapMax: 14, padX: 3, badgeH: 24, badgeFs: 13.5, badgePadX: 5, badgeGap: 3, baseStep: 18, trayR: 7, trayPadY: 2, minStep: 3 };
  }
  var _mgMeasureCtx = null, _mgMeasureCache = {};
  function measureBoldPx(text, fs) {
    var key = fs + '|' + text;
    if (_mgMeasureCache[key] != null) return _mgMeasureCache[key];
    var w;
    try {
      if (!_mgMeasureCtx) _mgMeasureCtx = document.createElement('canvas').getContext('2d');
      _mgMeasureCtx.font = '900 ' + fs + 'px ' + FONT;
      w = Math.ceil(_mgMeasureCtx.measureText(text).width);
    } catch (e) { w = Math.ceil(text.length * fs * 0.9); }
    _mgMeasureCache[key] = w;
    return w;
  }
  function takenRowGeom(p) {
    var list = S.taken[p].slice().sort(cmpTaken);
    var y = p === 1 ? AI_TAKEN_Y : PLAYER_TAKEN_Y;
    var M = takenMetrics();
    var regionX0 = TAKEN_SAFE_X, regionX1 = CW - (WIDE ? 12 : 8);
    var availW = regionX1 - regionX0;
    var buckets = [[], [], [], []];
    for (var i = 0; i < list.length; i++) buckets[takenGroupIndex(list[i])].push(list[i]);
    var infos = [], fixed = 0, units = 0;
    for (var g = 0; g < 4; g++) {
      var cnt = buckets[g].length;
      var btxt = TAKEN_GROUP_DEFS[g].label + ' ' + takenGroupBadgeValue(g, buckets[g]);
      var bw = measureBoldPx(btxt, M.badgeFs) + M.badgePadX * 2;
      var baseW = M.padX * 2 + bw + (cnt ? M.badgeGap + TAKEN_W : 0);
      infos.push({ def: TAKEN_GROUP_DEFS[g], list: buckets[g], count: cnt, badgeText: btxt, badgeW: bw, baseW: baseW });
      fixed += baseW;
      if (cnt > 1) units += cnt - 1;
    }
    /* 카드 겹침 간격: 기본 간격을 넘으면 그룹 공통으로 자동 축소해 화면·다른 그룹 침범 0 */
    var gaps = M.gapMin * 3;
    var step = M.baseStep;
    var spaceForSteps = availW - fixed - gaps;
    if (units > 0 && spaceForSteps < units * M.baseStep) step = Math.max(M.minStep, Math.floor(spaceForSteps / units));
    var totalW = fixed + units * step + gaps;
    var gap = M.gapMin;
    if (totalW < availW) {
      var addGap = Math.min(M.gapMax - M.gapMin, Math.floor((availW - totalW) / 3));
      if (addGap > 0) { gap = M.gapMin + addGap; totalW += addGap * 3; }
    }
    var startX = regionX0 + Math.max(0, Math.floor((availW - totalW) / 2));
    var cursor = startX, groups = [], map = {};
    for (var g2 = 0; g2 < 4; g2++) {
      var gi = infos[g2];
      var cardsW = gi.count ? (TAKEN_W + (gi.count - 1) * step) : 0;
      var gw = M.padX * 2 + gi.badgeW + (gi.count ? M.badgeGap + cardsW : 0);
      var bx = cursor + M.padX;
      var by = y + Math.round((TAKEN_H - M.badgeH) / 2);
      var cards = [];
      var cx = cursor + M.padX + gi.badgeW + M.badgeGap;
      for (var k = 0; k < gi.list.length; k++) {
        var rec = { card: gi.list[k], p: p, g: g2, x: cx + k * step, y: y, w: TAKEN_W, h: TAKEN_H };
        cards.push(rec);
        map[gi.list[k].id] = rec;
      }
      groups.push({
        key: gi.def.key, label: gi.def.label, def: gi.def, index: g2, count: gi.count, badgeValue: takenGroupBadgeValue(g2, gi.list),
        x: cursor, y: y, w: gw, h: TAKEN_H, badgeText: gi.badgeText,
        badge: { x: bx, y: by, w: gi.badgeW, h: M.badgeH },
        list: gi.list, cards: cards, step: step
      });
      cursor += gw + gap;
    }
    return { p: p, y: y, list: list, groups: groups, map: map, x0: regionX0, x1: regionX1, startX: startX, totalW: totalW,
      step: step, gap: gap, badgeH: M.badgeH, badgeFs: M.badgeFs, badgePadX: M.badgePadX, trayR: M.trayR, trayPadY: M.trayPadY };
  }
  function takenMap() {
    var m = {};
    for (var p = 0; p < 2; p++) {
      var g = takenRowGeom(p);
      for (var id in g.map) if (Object.prototype.hasOwnProperty.call(g.map, id)) m[id] = g.map[id];
    }
    return m;
  }
  function takenSlotRect(p, card) {
    var g = takenRowGeom(p);
    var hit = g.map[card.id];
    if (hit) return { x: hit.x, y: hit.y, w: TAKEN_W, h: TAKEN_H };
    var grp = g.groups[takenGroupIndex(card)];
    var last = grp.cards.length ? grp.cards[grp.cards.length - 1] : null;
    if (last) return { x: last.x, y: last.y, w: TAKEN_W, h: TAKEN_H };
    return { x: grp.x + Math.max(0, grp.w - TAKEN_W), y: g.y, w: TAKEN_W, h: TAKEN_H };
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

  /* ── 토너먼트 진행 도우미 ──────────────────────────────────────── */
  function tourCfg(idx) {
    var r = idx == null ? (S.tour ? S.tour.round : 0) : idx;
    r = Math.max(0, Math.min(TOUR_ROUNDS.length - 1, r));
    return TOUR_ROUNDS[r];
  }
  function isTour() { return S.mode === 'tour' && !!S.tour && S.tour.active; }
  function curAiKey() { return isTour() ? tourCfg().ai : S.difficulty; }
  function curPointMoney() { return isTour() ? tourCfg().point : POINT_MONEY; }
  function tourWon() { return S.tour ? (S.tour.oppStart - S.tour.oppMoney) : 0; }
  function tourGaugePct() {
    if (!S.tour) return 0;
    var w = tourWon(), t = S.tour.target || 1;
    return Math.max(0, Math.min(100, Math.round(w / t * 100)));
  }
  function tourBestLabel() {
    var tb = (S.rec && S.rec.tourBest) || 0;
    if (S.rec && S.rec.tourChamp > 0) return '우승';
    if (tb <= 0) return TOUR_NAMES[0];
    return TOUR_NAMES[Math.min(tb, TOUR_NAMES.length - 1)];
  }
  function startTourRound(idx) {
    var r = Math.max(0, Math.min(TOUR_ROUNDS.length - 1, idx));
    var c = TOUR_ROUNDS[r];
    S.mode = 'tour';
    S.tour = { active: true, round: r, myMoney: c.my, oppStart: c.oppMoney, oppMoney: c.oppMoney, target: c.target };
    S.overAction = 'next';
    hideOverlay(); hideModals();
    S.round = 0; S.carryMult = 1; S.starter = 0;
    startRound(0);
    showBanner('🏆 ' + c.name + ' · ' + c.opp + ' (' + c.tag + ')', 'hot');
  }
  function setMode(mode) {
    if (mode !== 'tour' && mode !== 'free') return;
    if (mode === S.mode && mode === 'tour' && S.tour && S.tour.active) return;
    hideOverlay(); hideModals();
    if (mode === 'tour') {
      if (!S.tour || !S.tour.active) { startTourRound(0); updateAll(); return; }
      S.mode = 'tour'; S.overAction = 'next';
      S.round = 0; S.carryMult = 1; S.starter = 0;
      startRound(0);
      var c = tourCfg();
      showBanner('🏆 ' + c.name + ' · ' + c.opp + ' (' + c.tag + ')', 'hot');
    } else {
      S.mode = 'free'; S.overAction = 'next';
      S.round = 0; S.carryMult = 1; S.starter = 0;
      startRound(0);
    }
    updateAll();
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
      for (i = 0; i < arr.length; i++) { if (arr[i].t === 'pi' && (arr[i].pp || 1) === 1) { idx = i; break; } }
      if (idx < 0) { for (i = 0; i < arr.length; i++) { if (arr[i].t === 'pi') { idx = i; break; } } }
      if (idx < 0) {
        var bestPp = 99;
        for (i = 0; i < arr.length; i++) { if (arr[i].t === 'bonus' && (arr[i].pp || 2) < bestPp) { bestPp = arr[i].pp || 2; idx = i; } }
      }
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
      var cpp = card.pp || 2;
      showBanner(p === 0 ? '✨ 보너스 ' + cpp + '피 +' + cpp + '!' : 'AI 보너스 ' + cpp + '피 +' + cpp, 'bonus');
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
      var fpp = f.pp || 2;
      showBanner(p === 0 ? '✨ 보너스 ' + fpp + '피 +' + fpp + '!' : 'AI 보너스 ' + fpp + '피 +' + fpp, 'bonus');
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
      if (!S.frozen) later(aiTurn, 780 + Math.random() * 570);
    } else {
      S.phase = 'player';
      if (S.hands[0].length === 0 && S.deck.length > 0) {
        S.busy = true;
        updateAll();
        later(function () { if (!S.over && !S.destroyed && S.phase === 'player' && S.busy) emptyHandFlip(0); }, 900);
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
    if (card.t === 'bonus') return 90 + (card.pp || 2) * 15;
    if (card.t === 'pi' && (card.pp || 1) > 1) return 52;
    return 22;
  }

  function aiChoose() {
    var hand = S.hands[1], field = S.field;
    var diff = DIFFS[curAiKey()] || DIFFS.mid;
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
    var diff = curAiKey();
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
    if (diff === 'taja') {
      if (handN <= 1) return false;
      if (s >= 13) return false;
      if (s <= 8) return true;
      if (s <= 10) return potential > 130 || Math.random() < 0.72;
      if (s <= 12) return potential > 260 && Math.random() < 0.6;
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
      later(aiTurn, 630);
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
    S.overAction = 'next';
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
      if (!S.frozen) later(aiTurn, 1140);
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
    S.overAction = 'next';
    S.carryMult = (S.carryMult || 1) * 2;
    S.nextStarter = S.starter;
    S.nextCarry = S.carryMult;
    addEvent('nagari', -1, S.carryMult);
    var title = $('mg-ovtitle'), sc = $('mg-ovscore'), br = $('mg-ovbreak'), nr = $('mg-newrec'), nx = $('mg-next'), mm = $('mg-ovmoney'), rs = $('mg-restart');
    if (title) title.textContent = '🌫️ 나가리';
    if (sc) sc.textContent = '다음 판은 판돈 ×2!';
    if (br) br.innerHTML = '<span>서로 7점 미달</span><span class="x2">나가리 이월 ×' + S.carryMult + '</span>';
    if (mm) mm.textContent = '다음 판은 같은 선으로 시작합니다.';
    if (nr) nr.hidden = true;
    if (nx) nx.textContent = '다음 판 ▶';
    if (rs) rs.hidden = true;
    var ov = $('mg-overlay'); if (ov) { ov.classList.remove('mg-champ'); ov.classList.add('show'); }
    armGuard();
    updateAll();
    SND.play('alert');
  }

  function stopRound(winner) {
    if (S.over) return;
    var info = computeSettleInfo(winner);
    S.phase = 'over'; S.over = true; S.busy = false;
    clearTimers();
    if (isTour()) { stopRoundTour(winner, info); return; }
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
    S.overAction = 'next';
    addEvent('settle', winner, info.finalScore);

    var title = $('mg-ovtitle'), sc = $('mg-ovscore'), br = $('mg-ovbreak'), nr = $('mg-newrec'), nx = $('mg-next'), mm = $('mg-ovmoney'), rs = $('mg-restart');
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
    if (rs) rs.hidden = true;
    var ov = $('mg-overlay'); if (ov) { ov.classList.remove('mg-champ'); ov.classList.add('show'); }
    armGuard();
    updateAll();
    SND.play(winner === 0 ? 'fanfare' : 'lose');
  }

  /* ── 토너먼트 판 정산 (딴돈 기준) ───────────────────────────────
     이긴 점수 × 점당 판돈만큼 상대 머니에서 빼고 내 머니로 옮긴다.
     상대 머니 파산 또는 목표 딴돈 달성 → 라운드 승리(다음 강 진출)
     내 머니 파산 → 토너먼트 탈락(현재 라운드 재도전 또는 64강부터 새 도전) */
  function tourChipsHtml(info) {
    var chips = [];
    for (var i = 0; i < info.base.items.length; i++) chips.push('<span>' + info.base.items[i] + '</span>');
    if (info.goBonus > 0) chips.push('<span class="go">고 ' + info.goBonus + '회 +' + info.goBonus + '점</span>');
    for (var m = 0; m < info.mults.length; m++) chips.push('<span class="x2">' + info.mults[m].name + ' ×' + info.mults[m].mult + '</span>');
    return chips.join('') || '<span>점수 없음</span>';
  }

  function stopRoundTour(winner, info) {
    var T = S.tour, cfg = TOUR_ROUNDS[T.round];
    var delta = info.finalScore * cfg.point;
    var paid;
    if (winner === 0) { paid = Math.min(delta, T.oppMoney); T.oppMoney -= paid; T.myMoney += paid; }
    else { paid = Math.min(delta, T.myMoney); T.myMoney -= paid; T.oppMoney += paid; }
    var won = tourWon();
    var wonTxt = (won >= 0 ? '+' : '') + Arcade.fmtNumber(won);
    var bankruptOpp = T.oppMoney <= 0;
    var roundWon = winner === 0 && (bankruptOpp || won >= T.target);
    var myBankrupt = winner === 1 && T.myMoney <= 0;
    var isFinal = T.round >= TOUR_ROUNDS.length - 1;
    var newRec = false;
    if (roundWon && isFinal) {
      S.rec.tourChamp = (S.rec.tourChamp || 0) + 1;
      S.rec.tourBest = TOUR_NAMES.length;
      newRec = true; saveRecord();
    } else if (roundWon) {
      if ((S.rec.tourBest || 0) < T.round + 1) { S.rec.tourBest = T.round + 1; newRec = true; }
      saveRecord();
    } else {
      saveRecord();
    }
    S.lastSettle = { winner: winner, info: info, delta: paid, tour: true, won: won, roundWon: roundWon, myBankrupt: myBankrupt };
    S.lastWinner = winner;
    S.nextStarter = winner;
    S.nextCarry = 1;
    addEvent('settle', winner, info.finalScore);

    var title = $('mg-ovtitle'), sc = $('mg-ovscore'), br = $('mg-ovbreak'), nr = $('mg-newrec'), nx = $('mg-next'), mm = $('mg-ovmoney'), rs = $('mg-restart');
    var ov = $('mg-overlay');
    if (br) br.innerHTML = tourChipsHtml(info);
    if (rs) rs.hidden = true;
    if (ov) ov.classList.remove('mg-champ');

    if (roundWon && isFinal) {
      /* 🏆 전국 맞고 챔피언 우승 세리머니 */
      T.active = false;
      S.overAction = 'tourChamp';
      if (title) title.textContent = '🏆 전국 맞고 챔피언!';
      if (sc) sc.textContent = '결승전 +' + info.finalScore + '점 · 딴돈 +' + Arcade.fmtNumber(won) + '냥';
      if (mm) mm.textContent = '64강 → 32강 → 16강 → 8강 → 4강 → 결승 제패! ' + cfg.opp + ' 격파!';
      if (nr) { nr.hidden = false; nr.textContent = '🏆 우승 ' + S.rec.tourChamp + '회 달성!' + (newRec ? ' 신기록!' : ''); }
      if (nx) nx.textContent = '🔄 64강부터 다시 도전';
      if (ov) ov.classList.add('show', 'mg-champ');
      spawnConfetti(170);
      SND.play('fanfare'); SND.play('boom');
      realLater(function () { SND.play('evolve'); }, 420);
      realLater(function () { spawnConfetti(80); SND.play('boom'); }, 900);
      armGuard(); updateAll();
      return;
    }
    if (roundWon) {
      /* 라운드 승리 → 다음 강 진출 */
      var next = TOUR_ROUNDS[T.round + 1];
      S.overAction = 'tourNext';
      if (title) title.textContent = '🏆 ' + cfg.name + ' 승리!';
      if (sc) sc.textContent = '+' + info.finalScore + '점 · ' + (bankruptOpp ? '상대 파산!' : '목표 딴돈 달성!');
      if (mm) mm.textContent = '딴돈 +' + Arcade.fmtNumber(won) + '냥 · 다음 상대 ' + next.name + ' ' + next.opp + ' (' + next.tag + ' · 판돈 ' + Arcade.fmtNumber(next.point) + '냥)';
      if (nr) nr.hidden = true;
      if (nx) nx.textContent = '▶ ' + next.name + ' 진출';
      if (ov) ov.classList.add('show');
      spawnConfetti(70);
      SND.play('fanfare');
      armGuard(); updateAll();
      return;
    }
    if (myBankrupt) {
      /* 💀 파산 → 토너먼트 탈락 */
      T.active = false;
      S.overAction = 'tourRetry';
      if (title) title.textContent = '💀 파산! 토너먼트 탈락';
      if (sc) sc.textContent = '-' + info.finalScore + '점 · 내 머니 0냥';
      if (mm) mm.textContent = cfg.name + '에서 탈락… 최고 도달 ' + tourBestLabel() + ' · 딴돈 ' + wonTxt + '냥';
      if (nr) nr.hidden = true;
      if (nx) nx.textContent = '🔄 ' + cfg.name + ' 재도전';
      if (rs) { rs.hidden = false; rs.textContent = '🏁 64강부터 새 도전'; }
      if (ov) ov.classList.add('show');
      SND.play('lose');
      armGuard(); updateAll();
      return;
    }
    /* 같은 라운드 계속 — 딴돈 게이지만 오르고 내려간다 */
    S.overAction = 'next';
    if (title) title.textContent = winner === 0 ? '🏆 이겼다!' : '😢 졌다…';
    if (sc) sc.textContent = (winner === 0 ? '+' : '-') + info.finalScore + '점';
    if (mm) mm.textContent = (winner === 0 ? '+' : '-') + Arcade.fmtNumber(paid) + '냥 · 딴돈 ' + wonTxt + ' / 목표 ' + Arcade.fmtNumber(T.target) + ' · 상대 머니 ' + Arcade.fmtNumber(T.oppMoney) + '냥';
    if (nr) nr.hidden = true;
    if (nx) nx.textContent = '다음 판 ▶';
    if (ov) ov.classList.add('show');
    SND.play(winner === 0 ? 'fanfare' : 'lose');
    armGuard(); updateAll();
  }

  function nextRound() {
    if (!S.over) return;
    hideOverlay(); hideModals();
    var act = S.overAction || 'next';
    S.overAction = 'next';
    if (act === 'tourNext' && S.tour) { startTourRound(S.tour.round + 1); return; }
    if (act === 'tourRetry' && S.tour) { startTourRound(S.tour.round); return; }
    if (act === 'tourRestart' || act === 'tourChamp') { startTourRound(0); return; }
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
  function hideOverlay() { var o = $('mg-overlay'); if (o) { o.classList.remove('show'); o.classList.remove('mg-champ'); } }

  function showGoModal() {
    var b = computeScore(S.taken[0]);
    var live = liveScore(0);
    var scEl = $('mg-goscore');
    if (scEl) scEl.textContent = WIDE
      ? ('현재 ' + live + '점' + (S.go[0] > 0 ? ' (' + S.go[0] + '고)' : ''))
      : ('🔥 7점 달성! ' + live + '점' + (S.go[0] > 0 ? ' (' + S.go[0] + '고)' : ''));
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
    if (txt) txt.textContent = (card ? card.m + '월(' + MONTH_INFO[card.m].name + ') ' : '') + '3장 · 흔들면 이 판 점수 ×2!';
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

  /* ── 정통 화투장 도안 v2 (실제 화투 사진 대조 — 굵은 먹 덩어리 · 겹꽃잎 · 민화 디테일 · 100×142 논리 좌표) ── */
  var HW = {
    frame: '#e2472f', frameD: '#a82a17', ink: '#0b0b0b', ink2: '#1c1c1c',
    white: '#ffffff', paper: '#fffdf6', cream: '#fff0b8',
    red: '#e2361f', redD: '#9c1a0d', redL: '#f4684a',
    fl: '#e94c2a', flD: '#a82510', flL: '#ff8f68',
    yel: '#f7c531', yelD: '#cc8d10', org: '#ee7f20', gold: '#ffcf3d', goldD: '#d8960c',
    blu: '#1b9ad6', bluD: '#0a6d99', bluL: '#6fcdf0',
    grn: '#3cae52', grnD: '#1c7438', grnL: '#8ed45a', lime: '#cfe067', olive: '#aeb63c',
    tan: '#e2a23c', brn: '#9c5a1c', gray: '#8f959a', skin: '#f3c9a2'
  };

  function hwLine(c, pts, w, col) {
    if (!pts || pts.length < 2) return;
    c.save();
    c.strokeStyle = col || HW.ink; c.lineWidth = w || 2.4; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length - 1; i++) {
      var mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
      c.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
    }
    var last = pts[pts.length - 1];
    c.lineTo(last[0], last[1]);
    c.stroke(); c.restore();
  }

  function hwDotT(c, x, y, r, col, lw) {
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = col; c.fill();
    if (lw) { c.strokeStyle = HW.ink; c.lineWidth = lw; c.stroke(); }
  }

  function hwOvalT(c, cx, cy, rx, ry, rot, fill, lw, strokeCol) {
    c.save(); c.translate(cx, cy); c.rotate(rot || 0);
    c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    c.fillStyle = fill; c.fill();
    if (lw) { c.strokeStyle = strokeCol || HW.ink; c.lineWidth = lw; c.stroke(); }
    c.restore();
  }

  /* 검은 먹 덩어리: 위쪽 윤곽선(pts)에서 아래(closeY)까지 새까맣게 채운다. 흰 여백에 밝은 테두리 살짝 */
  function hwInkMass(c, pts, closeY) {
    closeY = closeY == null ? 136 : closeY;
    function topEdge() {
      c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
      for (var i = 1; i < pts.length - 1; i++) {
        var mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
        c.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
      }
      var last = pts[pts.length - 1];
      c.lineTo(last[0], last[1]);
    }
    c.save();
    /* 밝은 윤곽 하이라이트 (사진의 판화식 흰 여백) */
    c.save(); c.translate(-1.2, -1.4); c.strokeStyle = 'rgba(226,230,220,.88)'; c.lineWidth = 2.1; c.lineJoin = 'round'; topEdge(); c.stroke(); c.restore();
    c.beginPath(); c.moveTo(pts[0][0], closeY); c.lineTo(pts[0][0], pts[0][1]);
    for (var j = 1; j < pts.length - 1; j++) {
      var mx2 = (pts[j][0] + pts[j + 1][0]) / 2, my2 = (pts[j][1] + pts[j + 1][1]) / 2;
      c.quadraticCurveTo(pts[j][0], pts[j][1], mx2, my2);
    }
    var last = pts[pts.length - 1];
    c.lineTo(last[0], last[1]); c.lineTo(last[0], closeY); c.closePath();
    c.fillStyle = HW.ink; c.fill();
    c.restore();
  }

  /* 8월 공산 — 둥근 검은 산 언덕 */
  function hwDome(c, topY, bottomY) {
    bottomY = bottomY == null ? 137 : bottomY;
    function path() {
      c.beginPath(); c.moveTo(6, bottomY); c.lineTo(6, topY + 26);
      c.bezierCurveTo(18, topY + 3, 34, topY - 4, 50, topY - 4);
      c.bezierCurveTo(66, topY - 4, 82, topY + 3, 94, topY + 26);
      c.lineTo(94, bottomY); c.closePath();
    }
    c.save();
    c.save(); c.translate(-1.1, -1.3); c.fillStyle = 'rgba(226,230,220,.9)'; path(); c.fill(); c.restore();
    path(); c.fillStyle = HW.ink; c.fill();
    c.restore();
  }

  /* 뾰족한 검은 풀잎/난초잎 */
  function hwBlade(c, x0, y0, x1, y1, w, bend) {
    var dx = x1 - x0, dy = y1 - y0, len = Math.sqrt(dx * dx + dy * dy) || 1;
    var nx = -dy / len, ny = dx / len;
    var cx = (x0 + x1) / 2 + nx * (bend || 0), cy = (y0 + y1) / 2 + ny * (bend || 0);
    c.save();
    c.beginPath();
    c.moveTo(x0 - nx * w * 0.5, y0 - ny * w * 0.5);
    c.quadraticCurveTo(cx - nx * w * 0.26, cy - ny * w * 0.26, x1, y1);
    c.quadraticCurveTo(cx + nx * w * 0.26, cy + ny * w * 0.26, x0 + nx * w * 0.5, y0 + ny * w * 0.5);
    c.closePath(); c.fillStyle = HW.ink; c.fill();
    c.restore();
  }

  /* 갈라진 잎(사진의 새까만 도화잎·벚꽃잎) — 5갈래 뾰족잎 */
  function hwLeafT(c, x, y, r, rot, col) {
    c.save(); c.translate(x, y); c.rotate(rot || 0);
    c.beginPath();
    c.moveTo(0, r * 0.9);
    c.quadraticCurveTo(-r * 0.34, r * 0.5, -r * 0.78, r * 0.36);
    c.quadraticCurveTo(-r * 0.44, r * 0.08, -r * 0.98, -r * 0.22);
    c.quadraticCurveTo(-r * 0.46, -r * 0.40, -r * 0.62, -r * 0.92);
    c.quadraticCurveTo(-r * 0.16, -r * 0.60, 0, -r * 1.04);
    c.quadraticCurveTo(r * 0.16, -r * 0.60, r * 0.62, -r * 0.92);
    c.quadraticCurveTo(r * 0.46, -r * 0.40, r * 0.98, -r * 0.22);
    c.quadraticCurveTo(r * 0.44, r * 0.08, r * 0.78, r * 0.36);
    c.quadraticCurveTo(r * 0.34, r * 0.5, 0, r * 0.9);
    c.closePath();
    c.fillStyle = col || HW.ink; c.fill();
    c.restore();
  }

  /* 光 빨간 원 */
  function hwGwangMark(c, x, y, r) {
    c.save();
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = '#9c1c10'; c.fill();
    c.beginPath(); c.arc(x, y, r * 0.86, 0, Math.PI * 2); c.fillStyle = '#e53c22'; c.fill();
    c.strokeStyle = 'rgba(255,244,224,.92)'; c.lineWidth = Math.max(1.1, r * 0.12);
    c.beginPath(); c.arc(x, y, r * 0.72, 0, Math.PI * 2); c.stroke();
    c.fillStyle = '#ffffff'; c.font = '900 ' + Math.round(r * 1.06) + 'px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('光', x, y + r * 0.06);
    c.restore();
  }

  /* 전통 띠 — 굵은 검은 먹테 + 빨강/파랑 + 붓글씨(홍단/청단) */
  function hwRibbonT(c, x0, y0, x1, y1, w, kind, bend) {
    var mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    var dx = x1 - x0, dy = y1 - y0, len = Math.sqrt(dx * dx + dy * dy) || 1;
    var nx = -dy / len, ny = dx / len;
    var cx = mx + nx * (bend || 0), cy = my + ny * (bend || 0);
    var col = kind === 'cheong' ? HW.blu : HW.red;
    function path() { c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(cx, cy, x1, y1); }
    c.save(); c.lineCap = 'butt'; c.lineJoin = 'round';
    path(); c.strokeStyle = HW.ink; c.lineWidth = w + 3.4; c.stroke();
    path(); c.strokeStyle = col; c.lineWidth = w; c.stroke();
    /* 위쪽 접힌 띠면 — 밝은 띠 + 아래쪽 어두운 음영 */
    path(); c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = w * 0.5; c.stroke();
    c.strokeStyle = kind === 'cheong' ? 'rgba(255,255,255,.34)' : 'rgba(255,226,200,.34)'; c.lineWidth = w * 0.16;
    c.save(); c.translate(-nx * w * 0.26, -ny * w * 0.26); path(); c.stroke(); c.restore();
    c.strokeStyle = kind === 'cheong' ? 'rgba(4,48,76,.5)' : 'rgba(96,14,6,.42)'; c.lineWidth = w * 0.16;
    c.save(); c.translate(nx * w * 0.30, ny * w * 0.30); path(); c.stroke(); c.restore();
    /* 접힘 표시 두 줄 */
    c.strokeStyle = kind === 'cheong' ? 'rgba(4,56,84,.55)' : 'rgba(110,18,8,.5)'; c.lineWidth = 1.4;
    var ang = Math.atan2(y1 - y0, x1 - x0);
    var ux = Math.cos(ang), uy = Math.sin(ang);
    for (var f = 0.30; f <= 0.72; f += 0.21) {
      var px = (1 - f) * (1 - f) * x0 + 2 * (1 - f) * f * cx + f * f * x1;
      var py = (1 - f) * (1 - f) * y0 + 2 * (1 - f) * f * cy + f * f * y1;
      c.beginPath(); c.moveTo(px - nx * w * 0.5, py - ny * w * 0.5); c.lineTo(px + nx * w * 0.5, py + ny * w * 0.5); c.stroke();
    }
    c.restore();
    if (kind !== 'cho') {
      var label = kind === 'cheong' ? '청단' : '홍단';
      var ca = Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2;
      c.save();
      c.translate(mx + nx * (bend || 0) * 0.5, my + ny * (bend || 0) * 0.5); c.rotate(ca);
      c.fillStyle = '#140a06'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '900 ' + Math.round(w * 0.82) + 'px ' + FONT;
      c.fillText(label[0], 0, -w * 0.52);
      c.fillText(label[1], 0, w * 0.52);
      c.restore();
    }
  }

  /* 매화꽃 (2월) — 둥근 5장 붉은 꽃 + 노란 수술 */
  function hwPlumT(c, cx, cy, r) {
    c.save();
    for (var i = 0; i < 5; i++) {
      var a = -Math.PI / 2 + i * Math.PI * 2 / 5;
      c.beginPath(); c.arc(cx + Math.cos(a) * r * 0.58, cy + Math.sin(a) * r * 0.58, r * 0.50, 0, Math.PI * 2);
      c.fillStyle = HW.fl; c.fill(); c.strokeStyle = HW.flD; c.lineWidth = Math.max(1, r * 0.12); c.stroke();
    }
    c.beginPath(); c.arc(cx, cy, r * 0.30, 0, Math.PI * 2); c.fillStyle = HW.yel; c.fill();
    c.strokeStyle = HW.flD; c.lineWidth = Math.max(0.8, r * 0.09); c.stroke();
    c.beginPath(); c.arc(cx, cy, r * 0.11, 0, Math.PI * 2); c.fillStyle = HW.flD; c.fill();
    c.restore();
  }

  /* 벚꽃 (3월) — 끝이 갈라진 5장 + 흰 동심원 + 진홍 테두리 */
  function hwSakuraT(c, cx, cy, r, rot, col) {
    c.save(); c.translate(cx, cy); c.rotate(rot || 0);
    for (var i = 0; i < 5; i++) {
      c.save(); c.rotate(i * Math.PI * 2 / 5);
      c.beginPath();
      c.moveTo(0, 0);
      c.bezierCurveTo(-r * 0.52, -r * 0.18, -r * 0.56, -r * 0.66, -r * 0.20, -r * 0.92);
      c.lineTo(-r * 0.02, -r * 0.64);
      c.lineTo(r * 0.20, -r * 0.92);
      c.bezierCurveTo(r * 0.56, -r * 0.66, r * 0.52, -r * 0.18, 0, 0);
      c.closePath();
      c.fillStyle = col || HW.fl; c.fill();
      c.strokeStyle = HW.flD; c.lineWidth = Math.max(1.1, r * 0.095); c.lineJoin = 'round'; c.stroke();
      c.beginPath(); c.arc(0, -r * 0.44, r * 0.17, 0, Math.PI * 2); c.fillStyle = 'rgba(255,244,230,.88)'; c.fill();
      c.restore();
    }
    c.beginPath(); c.arc(0, 0, r * 0.30, 0, Math.PI * 2); c.fillStyle = HW.white; c.fill();
    c.strokeStyle = HW.flD; c.lineWidth = Math.max(0.9, r * 0.07); c.stroke();
    c.beginPath(); c.arc(0, 0, r * 0.17, 0, Math.PI * 2); c.fillStyle = HW.fl; c.fill();
    c.beginPath(); c.arc(0, 0, r * 0.08, 0, Math.PI * 2); c.fillStyle = HW.yel; c.fill();
    c.restore();
  }

  /* 국화 (9월) — 붉은 기운 도는 주황 겹꽃잎 + 노란 중심 */
  function hwChrysT(c, cx, cy, r) {
    var cols = ['#e2541f', '#f09a22', '#ffd84a'];
    for (var ring = 0; ring < 3; ring++) {
      var n = ring === 0 ? 18 : ring === 1 ? 13 : 8;
      var pl = r * (ring === 0 ? 1.0 : ring === 1 ? 0.78 : 0.52);
      var pw = r * (ring === 0 ? 0.115 : ring === 1 ? 0.125 : 0.135);
      for (var i = 0; i < n; i++) {
        var a = i * Math.PI * 2 / n + ring * 0.27;
        c.save(); c.translate(cx, cy); c.rotate(a);
        c.beginPath(); c.ellipse(pl * 0.62, 0, pl * 0.46, pw, 0, 0, Math.PI * 2);
        c.fillStyle = cols[ring]; c.fill(); c.strokeStyle = 'rgba(122,40,8,.9)'; c.lineWidth = Math.max(0.9, r * 0.045); c.stroke();
        c.restore();
      }
    }
    c.beginPath(); c.arc(cx, cy, r * 0.2, 0, Math.PI * 2); c.fillStyle = HW.yelD; c.fill();
    c.strokeStyle = 'rgba(122,40,8,.85)'; c.lineWidth = Math.max(0.8, r * 0.04); c.stroke();
  }

  /* 모란 (6월) — 겹겹이 붉은 꽃 + 노란 꽃심 */
  function hwPeonyT(c, cx, cy, r) {
    var rings = [[11, 1.0, HW.flD], [9, 0.84, HW.fl], [7, 0.64, '#f2643e'], [5, 0.44, '#ff9068']];
    for (var k = 0; k < rings.length; k++) {
      var n = rings[k][0], rr0 = r * rings[k][1], col = rings[k][2];
      for (var i = 0; i < n; i++) {
        var a = i * Math.PI * 2 / n + k * 0.42;
        c.save(); c.translate(cx, cy); c.rotate(a);
        c.beginPath(); c.ellipse(rr0 * 0.60, 0, rr0 * 0.46, r * (0.34 - k * 0.045), 0, 0, Math.PI * 2);
        c.fillStyle = col; c.fill(); c.strokeStyle = 'rgba(96,16,6,.9)'; c.lineWidth = Math.max(1, r * 0.045); c.stroke();
        c.restore();
      }
    }
    c.beginPath(); c.arc(cx, cy, r * 0.15, 0, Math.PI * 2); c.fillStyle = HW.yel; c.fill();
    c.strokeStyle = 'rgba(96,16,6,.85)'; c.lineWidth = Math.max(0.8, r * 0.04); c.stroke();
  }

  /* 단풍잎 (10월) — 뾰족한 7갈래 별잎 + 검은 테두리 */
  function hwMapleT(c, cx, cy, r, rot, col) {
    c.save(); c.translate(cx, cy); c.rotate(rot || 0);
    var offs = [-115, -75, -37, 0, 37, 75, 115];
    var lens = [0.52, 0.78, 0.92, 1.0, 0.92, 0.78, 0.52];
    var pts = [];
    for (var i = 0; i < 7; i++) pts.push({ a: (-90 + offs[i]) * Math.PI / 180, l: lens[i] * r });
    var notch = [];
    notch.push(pts[0].a - 0.42);
    for (var j = 0; j < 6; j++) notch.push((pts[j].a + pts[j + 1].a) / 2);
    notch.push(pts[6].a + 0.42);
    var nr = r * 0.34;
    c.beginPath();
    c.moveTo(Math.cos(notch[0]) * nr, Math.sin(notch[0]) * nr);
    for (var k = 0; k < 7; k++) {
      var pa = pts[k].a, pl = pts[k].l;
      var m1 = notch[k] + (pa - notch[k]) * 0.55;
      c.quadraticCurveTo(Math.cos(m1) * pl * 0.72, Math.sin(m1) * pl * 0.72, Math.cos(pa) * pl, Math.sin(pa) * pl);
      var m2 = pa + (notch[k + 1] - pa) * 0.45;
      c.quadraticCurveTo(Math.cos(m2) * pl * 0.72, Math.sin(m2) * pl * 0.72, Math.cos(notch[k + 1]) * nr, Math.sin(notch[k + 1]) * nr);
    }
    c.closePath();
    c.fillStyle = col; c.fill();
    c.strokeStyle = col === HW.ink ? HW.ink : 'rgba(140,36,10,.95)'; c.lineWidth = Math.max(1.3, r * 0.09); c.lineJoin = 'round'; c.stroke();
    if (col !== HW.ink) {
      c.strokeStyle = 'rgba(100,18,8,.62)'; c.lineWidth = Math.max(0.9, r * 0.065); c.lineCap = 'round';
      for (var v = 0; v < 7; v++) { c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(pts[v].a) * pts[v].l * 0.78, Math.sin(pts[v].a) * pts[v].l * 0.78); c.stroke(); }
    }
    c.strokeStyle = col === HW.ink ? HW.ink : HW.flD; c.lineWidth = Math.max(1.5, r * 0.1); c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, 0); c.lineTo(0, r * 0.72); c.stroke();
    c.restore();
  }

  /* 5월 난초 — 사진 속 새까만 붓꽃(창포) 꽃송이: 위로 선 꽃잎 3장 + 처진 꽃잎 2장 + 연둣빛 꽃심 */
  function hwIrisT(c, x, y, s, rot) {
    c.save(); c.translate(x, y); c.rotate(rot || 0); c.scale(s, s);
    c.lineJoin = 'round'; c.lineCap = 'round';
    function upright(dx, lean, len) {
      c.save(); c.translate(dx, 0); c.rotate(lean);
      c.beginPath(); c.moveTo(0, 2);
      c.bezierCurveTo(-10, -len * 0.35, -7, -len * 0.8, 0, -len);
      c.bezierCurveTo(7, -len * 0.8, 10, -len * 0.35, 0, 2);
      c.closePath(); c.fillStyle = HW.ink; c.fill();
      c.strokeStyle = 'rgba(238,240,230,.88)'; c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(0, -2); c.quadraticCurveTo(-2, -len * 0.5, 0, -len * 0.86); c.stroke();
      c.restore();
    }
    upright(0, 0, 24); upright(-9, -0.42, 20); upright(9, 0.42, 20);
    c.fillStyle = HW.ink;
    c.save(); c.translate(-4, 2); c.rotate(0.95);
    c.beginPath(); c.ellipse(0, 10, 5.2, 11, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(238,240,230,.75)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, 4); c.lineTo(0, 18); c.stroke(); c.restore();
    c.save(); c.translate(4, 2); c.rotate(-0.95);
    c.beginPath(); c.ellipse(0, 10, 5.2, 11, 0, 0, Math.PI * 2); c.fillStyle = HW.ink; c.fill();
    c.strokeStyle = 'rgba(238,240,230,.75)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, 4); c.lineTo(0, 18); c.stroke(); c.restore();
    c.beginPath(); c.arc(0, 0, 4.4, 0, Math.PI * 2); c.fillStyle = HW.lime; c.fill();
    c.strokeStyle = HW.ink; c.lineWidth = 1.2; c.stroke();
    c.beginPath(); c.arc(0, 0, 1.6, 0, Math.PI * 2); c.fillStyle = HW.ink; c.fill();
    c.restore();
  }

  /* 오동잎 (11월) — 세 갈래로 갈라진 넓은 새까만 잎 */
  function hwPaulLeaf(c, x, y, len, wid, ang, fill) {
    c.save(); c.translate(x, y); c.rotate(ang);
    c.beginPath(); c.moveTo(0, 0);
    c.bezierCurveTo(len * 0.06, -wid * 0.5, len * 0.34, -wid * 0.86, len * 0.62, -wid * 0.88);
    c.quadraticCurveTo(len * 0.76, -wid * 0.86, len * 0.72, -wid * 0.60);
    c.quadraticCurveTo(len * 0.60, -wid * 0.40, len * 0.76, -wid * 0.30);
    c.quadraticCurveTo(len * 0.98, -wid * 0.24, len * 1.04, 0);
    c.quadraticCurveTo(len * 0.98, wid * 0.24, len * 0.76, wid * 0.30);
    c.quadraticCurveTo(len * 0.60, wid * 0.40, len * 0.72, wid * 0.60);
    c.quadraticCurveTo(len * 0.76, wid * 0.86, len * 0.62, wid * 0.88);
    c.bezierCurveTo(len * 0.34, wid * 0.86, len * 0.06, wid * 0.5, 0, 0);
    c.closePath();
    c.fillStyle = fill || HW.ink; c.fill();
    if (!fill || fill === HW.ink) {
      c.strokeStyle = 'rgba(240,242,232,.5)'; c.lineWidth = Math.max(1.1, wid * 0.05); c.lineCap = 'round';
      c.beginPath(); c.moveTo(len * 0.08, 0); c.quadraticCurveTo(len * 0.5, -wid * 0.04, len * 0.94, 0); c.stroke();
    }
    c.restore();
  }

  /* 오동 가지 — 검은 잎이 달린 가지 + 별 모양 잎 뭉치 */
  function hwPaulSprig(c, x0, y0, x1, y1, bend, s) {
    s = s || 1;
    var mx = (x0 + x1) / 2 + (bend || 0), my = (y0 + y1) / 2;
    c.save(); c.strokeStyle = HW.ink; c.lineWidth = 2.4 * s; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(mx, my, x1, y1); c.stroke();
    for (var i = 1; i <= 4; i++) {
      var t = i / 4.8;
      var px = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * mx + t * t * x1;
      var py = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * my + t * t * y1;
      var side = i % 2 ? 1 : -1;
      c.save(); c.translate(px, py); c.rotate(side * 0.85 - 0.5);
      c.beginPath(); c.ellipse(0, -7 * s, 4 * s, 8.4 * s, 0, 0, Math.PI * 2); c.fillStyle = HW.ink; c.fill();
      c.beginPath(); c.ellipse(0, 7 * s, 4 * s, 8.4 * s, 0, 0, Math.PI * 2); c.fillStyle = HW.ink; c.fill();
      c.restore();
    }
    c.save(); c.translate(x1, y1);
    for (var k = 0; k < 3; k++) { c.save(); c.rotate(k * 2.1 - 0.4); c.beginPath(); c.ellipse(0, -6.4 * s, 3.2 * s, 7 * s, 0, 0, Math.PI * 2); c.fillStyle = HW.ink; c.fill(); c.restore(); }
    c.restore();
    c.restore();
  }

  /* 흑싸리 가지 (4월) — 가는 회색 줄기에 위로 향한 새까만 타원잎 */
  function hwHeukStem(c, pts, s) {
    s = s || 1;
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = '#7b8085'; c.lineWidth = 1.5 * s;
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.stroke();
    for (var k = 1; k < pts.length; k++) {
      var p = pts[k], q = pts[k - 1];
      var dx = p[0] - q[0], dy = p[1] - q[1];
      var L = Math.sqrt(dx * dx + dy * dy) || 1;
      var ux = dx / L, uy = dy / L;
      var phi = Math.atan2(ux, -uy);
      var n = Math.max(1, Math.round(L / (6.6 * s)));
      for (var j = 0; j < n; j++) {
        var t = (j + 0.5) / n;
        var px = q[0] + dx * t, py = q[1] + dy * t;
        var side = (j % 2) ? 1 : -1;
        c.save(); c.translate(px + side * 2.6 * s, py); c.rotate(phi + side * 0.62);
        c.beginPath(); c.ellipse(0, -5.6 * s, 2.7 * s, 4.5 * s, 0, 0, Math.PI * 2);
        c.fillStyle = HW.ink; c.fill(); c.restore();
      }
      if (k === pts.length - 1) {
        c.save(); c.translate(p[0], p[1]); c.rotate(phi);
        c.beginPath(); c.ellipse(0, -4.2 * s, 2.7 * s, 4.4 * s, 0, 0, Math.PI * 2); c.fillStyle = HW.ink; c.fill(); c.restore();
      }
    }
    c.restore();
  }

  /* 홍싸리 가지 (7월) — 가는 회색 줄기에 붉은 잎·검은 잎이 번갈아 */
  function hwRedClover(c, pts, s) {
    s = s || 1;
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = '#8b9094'; c.lineWidth = 1.5 * s;
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.stroke();
    for (var k = 1; k < pts.length; k++) {
      var p = pts[k], q = pts[k - 1];
      var dx = p[0] - q[0], dy = p[1] - q[1];
      var L = Math.sqrt(dx * dx + dy * dy) || 1;
      var ux = dx / L, uy = dy / L;
      var phi = Math.atan2(ux, -uy);
      var n = Math.max(1, Math.round(L / (7.6 * s)));
      for (var j = 0; j < n; j++) {
        var t = (j + 0.5) / n;
        var px = q[0] + dx * t, py = q[1] + dy * t;
        var side = (j % 2) ? 1 : -1;
        var red = ((k + j) % 2) === 0;
        c.save(); c.translate(px + side * 2.2 * s, py); c.rotate(phi + side * 0.74);
        c.beginPath(); c.ellipse(0, -5.6 * s, 2.9 * s, 5.0 * s, 0, 0, Math.PI * 2);
        c.fillStyle = red ? HW.fl : HW.ink; c.fill(); c.restore();
      }
      if (k === pts.length - 1) {
        c.save(); c.translate(p[0], p[1]); c.rotate(phi);
        var red2 = (k % 2) === 0;
        c.beginPath(); c.ellipse(0, -4.0 * s, 2.9 * s, 4.8 * s, 0, 0, Math.PI * 2);
        c.fillStyle = red2 ? HW.fl : HW.ink; c.fill(); c.restore();
      }
    }
    c.restore();
  }

  /* 모란·국화 곁의 노랗고 초록진 나비 (6월) */
  function hwButterflyT(c, x, y, s, rot) {
    c.save(); c.translate(x, y); c.rotate(rot || 0); c.scale(s, s);
    c.lineJoin = 'round';
    c.fillStyle = '#b9c244'; c.strokeStyle = HW.ink; c.lineWidth = 1.5;
    c.beginPath(); c.ellipse(-7, -6, 8.5, 5.4, -0.5, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(7, -6, 8.5, 5.4, 0.5, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = '#e4d977';
    c.beginPath(); c.ellipse(-6, 4.5, 5.6, 4.0, 0.4, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(6, 4.5, 5.6, 4.0, -0.4, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = HW.ink;
    c.beginPath(); c.arc(-8, -6.4, 1.5, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(8, -6.4, 1.5, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(-6, 4.6, 1.1, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(6, 4.6, 1.1, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(0, 0, 1.9, 6.4, 0, 0, Math.PI * 2); c.fillStyle = HW.ink; c.fill();
    c.strokeStyle = HW.ink; c.lineWidth = 1;
    c.beginPath(); c.moveTo(-1, -6); c.lineTo(-4, -10); c.moveTo(1, -6); c.lineTo(4, -10); c.stroke();
    c.restore();
  }

  /* 4월 흑싸리·비 배경의 하얀 구름 문양 */
  function hwCloudT(c, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s);
    c.strokeStyle = '#9aa0a5'; c.lineWidth = 1.6; c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-16, 6); c.bezierCurveTo(-20, -2, -10, -6, -4, -2);
    c.bezierCurveTo(0, -9, 12, -8, 12, -1);
    c.bezierCurveTo(20, -3, 22, 6, 14, 8);
    c.bezierCurveTo(8, 11, 2, 6, 6, 2);
    c.bezierCurveTo(2, 0, -2, 4, 2, 7);
    c.stroke();
    c.restore();
  }

  /* ── 동물·새·인물 ─────────────────────────────────────────────────── */
  function hwCraneT(c, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s); c.lineJoin = 'round'; c.lineCap = 'round';
    /* 다리 */
    c.strokeStyle = HW.ink; c.lineWidth = 2.2;
    c.beginPath(); c.moveTo(-3, 16); c.lineTo(-5, 44); c.moveTo(6, 16); c.lineTo(8, 43); c.stroke();
    c.beginPath(); c.moveTo(-5, 44); c.lineTo(-14, 46); c.moveTo(-5, 44); c.lineTo(-4, 49); c.moveTo(8, 43); c.lineTo(17, 45); c.moveTo(8, 43); c.lineTo(8, 48); c.stroke();
    /* 꼬리 검은 깃 */
    c.fillStyle = HW.ink;
    c.beginPath(); c.moveTo(-10, 5); c.quadraticCurveTo(-26, 6, -36, 22); c.quadraticCurveTo(-22, 20, -9, 13); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(-8, 10); c.quadraticCurveTo(-22, 14, -30, 28); c.quadraticCurveTo(-18, 24, -6, 16); c.closePath(); c.fill();
    /* 몸통 흰색 */
    c.beginPath(); c.ellipse(0, 8, 20, 11.5, -0.14, 0, Math.PI * 2); c.fillStyle = HW.white; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2.4; c.stroke();
    /* 검은 날개 (등) */
    c.save(); c.translate(-5, 0); c.rotate(-0.42);
    c.beginPath(); c.ellipse(0, 0, 13.5, 7.6, 0, 0, Math.PI * 2); c.fillStyle = HW.ink; c.fill();
    c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(-8, 1); c.lineTo(8, -1); c.moveTo(-6, 4); c.lineTo(6, 2); c.moveTo(-3, 6.5); c.lineTo(8, 4); c.stroke();
    c.restore();
    /* 흰 목 */
    c.strokeStyle = HW.ink; c.lineWidth = 10; c.beginPath(); c.moveTo(10, 2); c.quadraticCurveTo(21, -10, 12, -32); c.stroke();
    c.strokeStyle = HW.white; c.lineWidth = 5.6; c.beginPath(); c.moveTo(10, 2); c.quadraticCurveTo(21, -10, 12, -32); c.stroke();
    /* 머리 */
    c.beginPath(); c.arc(11, -35, 5.8, 0, Math.PI * 2); c.fillStyle = HW.white; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2.2; c.stroke();
    /* 붉은 정수리 */
    c.beginPath(); c.arc(9.5, -41, 3.3, 0, Math.PI * 2); c.fillStyle = HW.red; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 1.1; c.stroke();
    /* 부리·눈 */
    c.beginPath(); c.moveTo(16, -36); c.lineTo(30, -33.5); c.lineTo(16, -31); c.closePath(); c.fillStyle = HW.ink; c.fill();
    c.beginPath(); c.arc(13.5, -35.5, 1.15, 0, Math.PI * 2); c.fillStyle = HW.ink; c.fill();
    c.restore();
  }

  function hwWarblerT(c, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s); c.lineJoin = 'round'; c.lineCap = 'round';
    /* 꽁지 */
    c.fillStyle = HW.grnD; c.strokeStyle = HW.ink; c.lineWidth = 1.8;
    c.beginPath(); c.moveTo(10, 4); c.lineTo(44, 26); c.lineTo(38, 32); c.lineTo(6, 13); c.closePath(); c.fill(); c.stroke();
    /* 몸통 초록 */
    c.beginPath(); c.ellipse(0, 0, 20, 13, 0.42, 0, Math.PI * 2); c.fillStyle = HW.grn; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2.2; c.stroke();
    /* 노란 배 */
    c.beginPath(); c.ellipse(-7, 8, 11.5, 6.8, 0.5, 0, Math.PI * 2); c.fillStyle = '#ffe14a'; c.fill();
    /* 어두운 날개 + 노란 날개띠 */
    c.beginPath(); c.ellipse(7, -4, 12.5, 5.6, 0.55, 0, Math.PI * 2); c.fillStyle = HW.grnD; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 1.8; c.stroke();
    c.strokeStyle = '#ffe14a'; c.lineWidth = 2.4;
    c.beginPath(); c.moveTo(0, -1); c.quadraticCurveTo(8, -4, 15, -9); c.stroke();
    /* 머리 */
    c.beginPath(); c.arc(-17, -14, 9.5, 0, Math.PI * 2); c.fillStyle = HW.grn; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2.2; c.stroke();
    /* 노란 얼굴 */
    c.beginPath(); c.arc(-19, -12, 5.6, 0, Math.PI * 2); c.fillStyle = '#ffe14a'; c.fill();
    /* 눈·부리 */
    c.beginPath(); c.arc(-21, -15.5, 1.9, 0, Math.PI * 2); c.fillStyle = HW.ink; c.fill();
    c.beginPath(); c.moveTo(-8, -19); c.lineTo(4, -17); c.lineTo(-8, -13); c.closePath(); c.fillStyle = HW.ink; c.fill();
    /* 다리 */
    c.strokeStyle = HW.ink; c.lineWidth = 1.8;
    c.beginPath(); c.moveTo(-3, 11); c.lineTo(-4, 20); c.moveTo(4, 10); c.lineTo(4, 19); c.stroke();
    c.restore();
  }

  function hwCuckooT(c, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s); c.lineJoin = 'round'; c.lineCap = 'round';
    /* 꽁지 */
    c.fillStyle = '#c0432a'; c.strokeStyle = HW.ink; c.lineWidth = 1.8;
    c.beginPath(); c.moveTo(-8, 8); c.lineTo(-36, 34); c.lineTo(-26, 38); c.lineTo(0, 16); c.closePath(); c.fill(); c.stroke();
    /* 몸통 노란 황록 */
    c.beginPath(); c.ellipse(2, 2, 21, 12, -0.35, 0, Math.PI * 2); c.fillStyle = '#e8be2c'; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2.4; c.stroke();
    c.beginPath(); c.ellipse(6, 6, 12, 6, -0.35, 0, Math.PI * 2); c.fillStyle = '#f6d84a'; c.fill();
    /* 검은 깃 줄무늬 */
    c.strokeStyle = 'rgba(20,12,6,.8)'; c.lineWidth = 1.6;
    for (var i = -4; i <= 10; i += 5) { c.beginPath(); c.moveTo(i, -2); c.lineTo(i - 3, 6); c.stroke(); }
    /* 위로 든 붉은 날개 */
    c.beginPath(); c.moveTo(-14, -2); c.bezierCurveTo(-26, -20, -38, -30, -46, -34); c.bezierCurveTo(-34, -18, -26, -6, -16, 6); c.closePath();
    c.fillStyle = '#d24a2a'; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2.2; c.stroke();
    /* 위로 든 황록 날개 */
    c.beginPath(); c.moveTo(2, -8); c.bezierCurveTo(8, -28, 22, -42, 38, -46); c.bezierCurveTo(30, -30, 22, -16, 14, -2); c.closePath();
    c.fillStyle = '#d8b83a'; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2.2; c.stroke();
    /* 머리·부리·눈 */
    c.beginPath(); c.arc(-17, 6, 8, 0, Math.PI * 2); c.fillStyle = '#e8be2c'; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2.2; c.stroke();
    c.beginPath(); c.moveTo(-24, 4); c.lineTo(-35, 6); c.lineTo(-24, 10); c.closePath(); c.fillStyle = HW.ink; c.fill();
    c.beginPath(); c.arc(-19, 4, 1.8, 0, Math.PI * 2); c.fillStyle = HW.ink; c.fill();
    c.restore();
  }

  function hwBoarT(c, x, y, s, flip) {
    c.save(); c.translate(x, y); c.scale(flip ? -s : s, s); c.lineJoin = 'round'; c.lineCap = 'round';
    /* 다리 */
    c.strokeStyle = HW.ink; c.lineWidth = 6;
    c.beginPath(); c.moveTo(-14, 8); c.lineTo(-16, 24); c.moveTo(-4, 10); c.lineTo(-5, 25); c.moveTo(10, 8); c.lineTo(12, 24); c.moveTo(18, 6); c.lineTo(21, 21); c.stroke();
    c.strokeStyle = '#f2c62e'; c.lineWidth = 2.6;
    c.beginPath(); c.moveTo(-14, 8); c.lineTo(-16, 24); c.moveTo(-4, 10); c.lineTo(-5, 25); c.moveTo(10, 8); c.lineTo(12, 24); c.moveTo(18, 6); c.lineTo(21, 21); c.stroke();
    /* 몸통 노랑 */
    c.beginPath(); c.ellipse(2, 0, 27, 16, -0.05, 0, Math.PI * 2); c.fillStyle = '#f2c62e'; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2.6; c.stroke();
    /* 검은 줄무늬 */
    c.strokeStyle = HW.ink; c.lineWidth = 2.4;
    for (var i = -12; i <= 14; i += 6) { c.beginPath(); c.moveTo(i, -12 + Math.abs(i) * 0.08); c.lineTo(i - 2, -3); c.stroke(); }
    /* 머리·코 */
    c.beginPath(); c.moveTo(-20, -4); c.quadraticCurveTo(-34, -2, -34, 8); c.quadraticCurveTo(-32, 15, -16, 13); c.closePath();
    c.fillStyle = '#e8b822'; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2.6; c.stroke();
    c.beginPath(); c.ellipse(-34, 8, 5, 5.6, 0, 0, Math.PI * 2); c.fillStyle = '#c98f1a'; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2; c.stroke();
    c.beginPath(); c.arc(-36, 9, 1.4, 0, Math.PI * 2); c.fillStyle = HW.ink; c.fill();
    /* 귀·눈·꼬리 */
    c.beginPath(); c.moveTo(-15, -10); c.lineTo(-11, -21); c.lineTo(-4, -10); c.closePath(); c.fillStyle = '#e8b822'; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2.2; c.stroke();
    c.beginPath(); c.arc(-21, -3, 1.9, 0, Math.PI * 2); c.fillStyle = HW.ink; c.fill();
    c.strokeStyle = HW.ink; c.lineWidth = 2.2; c.beginPath(); c.moveTo(29, 0); c.quadraticCurveTo(35, 2, 32, 8); c.stroke();
    /* 엄니 */
    c.strokeStyle = HW.ink; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-27, 13); c.quadraticCurveTo(-31, 7, -37, 8); c.stroke();
    c.restore();
  }

  function hwDeerT(c, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s); c.lineJoin = 'round'; c.lineCap = 'round';
    /* 다리 */
    c.strokeStyle = HW.ink; c.lineWidth = 6.5;
    c.beginPath(); c.moveTo(-12, 12); c.lineTo(-14, 32); c.moveTo(-4, 14); c.lineTo(-3, 32); c.moveTo(12, 12); c.lineTo(14, 31); c.moveTo(20, 10); c.lineTo(23, 30); c.stroke();
    c.strokeStyle = '#f2b82e'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(-12, 12); c.lineTo(-14, 32); c.moveTo(-4, 14); c.lineTo(-3, 32); c.moveTo(12, 12); c.lineTo(14, 31); c.moveTo(20, 10); c.lineTo(23, 30); c.stroke();
    /* 몸통 노랑 */
    c.beginPath(); c.ellipse(4, 2, 22, 13, -0.08, 0, Math.PI * 2); c.fillStyle = '#f2b82e'; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2.6; c.stroke();
    /* 검은 줄무늬 */
    c.strokeStyle = HW.ink; c.lineWidth = 2.2;
    for (var i = -4; i <= 16; i += 5) { c.beginPath(); c.moveTo(i, -11); c.lineTo(i + 1, -2); c.stroke(); }
    /* 목·머리 */
    c.strokeStyle = HW.ink; c.lineWidth = 9; c.beginPath(); c.moveTo(-14, -2); c.lineTo(-22, -20); c.stroke();
    c.strokeStyle = '#f2b82e'; c.lineWidth = 5.2; c.beginPath(); c.moveTo(-14, -2); c.lineTo(-22, -20); c.stroke();
    c.beginPath(); c.ellipse(-26, -25, 9.5, 7, -0.25, 0, Math.PI * 2); c.fillStyle = '#f2b82e'; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2.4; c.stroke();
    c.beginPath(); c.moveTo(-20, -31); c.lineTo(-15, -40); c.lineTo(-25, -33); c.closePath(); c.fillStyle = '#f2b82e'; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2; c.stroke();
    c.beginPath(); c.arc(-29, -26, 1.8, 0, Math.PI * 2); c.fillStyle = HW.ink; c.fill();
    c.beginPath(); c.arc(-35, -24, 2, 0, Math.PI * 2); c.fillStyle = HW.ink; c.fill();
    /* 뿔 */
    c.strokeStyle = HW.ink; c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(-22, -32); c.lineTo(-20, -46); c.moveTo(-21, -40); c.lineTo(-29, -46); c.moveTo(-20, -44); c.lineTo(-12, -50);
    c.moveTo(-27, -31); c.lineTo(-27, -46); c.moveTo(-27, -40); c.lineTo(-35, -43); c.stroke();
    c.restore();
  }

  function hwGooseT(c, x, y, s, rot, col) {
    c.save(); c.translate(x, y); c.rotate(rot || 0); c.scale(s, s); c.lineJoin = 'round'; c.lineCap = 'round';
    c.fillStyle = col; c.strokeStyle = HW.ink; c.lineWidth = 1.5;
    /* 날개 */
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-6, -12, 2, -20); c.quadraticCurveTo(8, -10, 6, 0); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(2, 0); c.quadraticCurveTo(12, -10, 22, -10); c.quadraticCurveTo(14, -2, 8, 2); c.closePath(); c.fill(); c.stroke();
    /* 몸통 */
    c.beginPath(); c.ellipse(0, 2, 15, 5.4, 0.08, 0, Math.PI * 2); c.fillStyle = col; c.fill(); c.stroke();
    /* 목·머리 */
    c.beginPath(); c.moveTo(-12, 2); c.quadraticCurveTo(-24, 0, -30, -4); c.lineTo(-30, 0); c.quadraticCurveTo(-24, 5, -12, 5); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.arc(-31, -2, 3, 0, Math.PI * 2); c.fill(); c.stroke();
    /* 부리 */
    c.beginPath(); c.moveTo(-34, -2); c.lineTo(-40, -1); c.lineTo(-34, 0.6); c.closePath(); c.fillStyle = HW.ink; c.fill();
    c.restore();
  }

  function hwSwallowT(c, x, y, s, rot) {
    c.save(); c.translate(x, y); c.rotate(rot || 0); c.scale(s, s); c.lineJoin = 'round'; c.lineCap = 'round';
    /* 깊게 갈라진 꽁지 */
    c.fillStyle = HW.ink;
    c.beginPath(); c.moveTo(-4, 4); c.lineTo(-36, 2); c.lineTo(-14, 12); c.lineTo(-34, 24); c.lineTo(-2, 12); c.closePath(); c.fill();
    /* 날개 두 장 — 황록 날개 */
    c.fillStyle = '#b6bd42'; c.strokeStyle = HW.ink; c.lineWidth = 1.8;
    c.beginPath(); c.moveTo(2, -2); c.bezierCurveTo(-6, -22, 12, -34, 32, -32); c.bezierCurveTo(16, -20, 12, -8, 8, 0); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(2, 4); c.bezierCurveTo(-2, 22, 14, 32, 30, 30); c.bezierCurveTo(14, 20, 10, 8, 8, 2); c.closePath(); c.fill(); c.stroke();
    /* 붉은 몸통 */
    c.beginPath(); c.ellipse(4, 3, 15, 6.6, -0.12, 0, Math.PI * 2); c.fillStyle = '#c8402a'; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2; c.stroke();
    /* 노란 배 */
    c.beginPath(); c.ellipse(6, 5.4, 9, 3, -0.12, 0, Math.PI * 2); c.fillStyle = '#e8c23a'; c.fill();
    /* 머리 */
    c.beginPath(); c.arc(18, -1, 5.2, 0, Math.PI * 2); c.fillStyle = '#c8402a'; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 1.9; c.stroke();
    c.fillStyle = HW.white; c.beginPath(); c.arc(20, -2, 1.2, 0, Math.PI * 2); c.fill();
    c.fillStyle = HW.yel; c.beginPath(); c.moveTo(23, -1); c.lineTo(31, 0); c.lineTo(23, 2); c.closePath(); c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 1.1; c.stroke();
    c.restore();
  }

  function hwFrogT(c, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s); c.lineJoin = 'round';
    c.fillStyle = '#f0c22e'; c.strokeStyle = HW.ink; c.lineWidth = 2.2;
    c.beginPath(); c.ellipse(-12, 5, 6, 8, 0.5, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(11, 5, 6, 8, -0.5, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(0, 0, 16, 11, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.arc(-7, -9, 5, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.arc(7, -9, 5, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = HW.ink; c.beginPath(); c.arc(-7, -9, 2, 0, Math.PI * 2); c.fill(); c.beginPath(); c.arc(7, -9, 2, 0, Math.PI * 2); c.fill();
    c.strokeStyle = HW.ink; c.lineWidth = 1.8; c.beginPath(); c.moveTo(-6, 3); c.quadraticCurveTo(0, 7, 6, 3); c.stroke();
    c.restore();
  }

  function hwPhoenixT(c, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s); c.lineJoin = 'round'; c.lineCap = 'round';
    /* 꼬리깃 */
    c.strokeStyle = HW.ink; c.lineWidth = 6.5;
    c.beginPath(); c.moveTo(-8, 14); c.quadraticCurveTo(-12, 28, -16, 38); c.stroke();
    c.beginPath(); c.moveTo(-2, 16); c.quadraticCurveTo(-2, 28, 2, 39); c.stroke();
    c.strokeStyle = '#f2a422'; c.lineWidth = 3.2;
    c.beginPath(); c.moveTo(-8, 14); c.quadraticCurveTo(-12, 28, -16, 38); c.stroke();
    c.beginPath(); c.moveTo(-2, 16); c.quadraticCurveTo(-2, 28, 2, 39); c.stroke();
    /* 몸통 빨강 */
    c.beginPath(); c.ellipse(0, 4, 18, 13, -0.35, 0, Math.PI * 2); c.fillStyle = '#e03a24'; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2.4; c.stroke();
    /* 노란 가슴 */
    c.beginPath(); c.ellipse(2, 7, 10, 7, -0.35, 0, Math.PI * 2); c.fillStyle = '#f2b82e'; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 1.8; c.stroke();
    /* 날개 */
    c.beginPath(); c.moveTo(-10, 0); c.bezierCurveTo(-22, -13, -31, -8, -34, 3); c.bezierCurveTo(-26, 4, -20, 9, -12, 12); c.closePath(); c.fillStyle = '#f2a422'; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2.2; c.stroke();
    c.beginPath(); c.moveTo(6, -4); c.bezierCurveTo(12, -20, 24, -20, 29, -11); c.bezierCurveTo(22, -9, 18, -2, 14, 8); c.closePath(); c.fillStyle = '#e03a24'; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2.2; c.stroke();
    /* 목·머리·볏 */
    c.strokeStyle = HW.ink; c.lineWidth = 9; c.beginPath(); c.moveTo(8, -4); c.quadraticCurveTo(18, -16, 12, -24); c.stroke();
    c.strokeStyle = '#e03a24'; c.lineWidth = 5.5; c.beginPath(); c.moveTo(8, -4); c.quadraticCurveTo(18, -16, 12, -24); c.stroke();
    c.beginPath(); c.arc(11, -26, 6.5, 0, Math.PI * 2); c.fillStyle = '#e03a24'; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2.2; c.stroke();
    c.fillStyle = '#f2c62e';
    c.beginPath(); c.moveTo(8, -32); c.lineTo(11, -40); c.lineTo(13, -31); c.closePath(); c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 1.2; c.stroke();
    c.beginPath(); c.moveTo(14, -31); c.lineTo(19, -36); c.lineTo(17, -28); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(5, -27); c.lineTo(-3, -25); c.lineTo(5, -22); c.closePath(); c.fillStyle = '#f2c62e'; c.fill(); c.stroke();
    c.beginPath(); c.arc(13, -27.5, 1.5, 0, Math.PI * 2); c.fillStyle = HW.white; c.fill();
    c.beginPath(); c.arc(13.3, -27.5, 0.8, 0, Math.PI * 2); c.fillStyle = HW.ink; c.fill();
    c.restore();
  }

  /* 12월 비광 — 빨간 옷 선비 + 연둣빛 우산 */
  function hwRainPersonT(c, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s); c.lineJoin = 'round'; c.lineCap = 'round';
    /* 다리·신발 */
    c.strokeStyle = HW.ink; c.lineWidth = 4;
    c.beginPath(); c.moveTo(-5, 26); c.lineTo(-6, 42); c.moveTo(5, 26); c.lineTo(6, 42); c.stroke();
    c.fillStyle = HW.ink; c.fillRect(-12, 42, 10, 4); c.fillRect(2, 42, 10, 4);
    /* 빨간 도포 */
    c.beginPath(); c.moveTo(-11, 0); c.lineTo(11, 0); c.lineTo(15, 30); c.lineTo(-15, 30); c.closePath();
    c.fillStyle = '#e03a24'; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2.4; c.stroke();
    c.strokeStyle = 'rgba(90,14,6,.6)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(0, 2); c.lineTo(0, 29); c.stroke();
    c.strokeStyle = 'rgba(255,220,170,.45)'; c.lineWidth = 1.1;
    c.beginPath(); c.moveTo(-8, 8); c.lineTo(-10, 26); c.moveTo(8, 8); c.lineTo(10, 26); c.stroke();
    /* 얼굴·갓 */
    c.beginPath(); c.arc(0, -9, 7, 0, Math.PI * 2); c.fillStyle = HW.skin; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2; c.stroke();
    c.fillStyle = HW.ink;
    c.beginPath(); c.moveTo(-14, -14); c.lineTo(14, -14); c.lineTo(9, -18); c.lineTo(6, -26); c.lineTo(-6, -26); c.lineTo(-9, -18); c.closePath(); c.fill();
    c.fillStyle = HW.ink; c.beginPath(); c.arc(-2.5, -9, 1.1, 0, Math.PI * 2); c.fill(); c.beginPath(); c.arc(2.5, -9, 1.1, 0, Math.PI * 2); c.fill();
    /* 연둣빛 우산 */
    c.strokeStyle = HW.ink; c.lineWidth = 2.6; c.beginPath(); c.moveTo(14, 2); c.lineTo(18, -20); c.stroke();
    c.beginPath(); c.moveTo(18, -20); c.quadraticCurveTo(18, -38, 30, -38); c.quadraticCurveTo(42, -38, 42, -20);
    c.quadraticCurveTo(36, -25, 30, -20); c.quadraticCurveTo(24, -25, 18, -20); c.closePath();
    c.fillStyle = '#63b85a'; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2.2; c.stroke();
    c.strokeStyle = 'rgba(10,50,20,.55)'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(30, -38); c.lineTo(24, -21); c.moveTo(30, -38); c.lineTo(30, -20); c.moveTo(30, -38); c.lineTo(36, -21); c.stroke();
    c.restore();
  }

  /* 9월 국진 술잔 — 기울어진 붉은 주발에 壽 */
  function hwCupT(c, x, y, s, rot) {
    c.save(); c.translate(x, y); c.rotate(rot || 0); c.scale(s, s);
    c.beginPath(); c.moveTo(-15, -12); c.lineTo(15, -12); c.lineTo(11, 16); c.quadraticCurveTo(0, 20, -11, 16); c.closePath();
    c.fillStyle = HW.red; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 2.2; c.stroke();
    c.beginPath(); c.ellipse(0, -12, 15, 4.4, 0, 0, Math.PI * 2); c.fillStyle = HW.redD; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 1.8; c.stroke();
    c.strokeStyle = 'rgba(255,224,190,.55)'; c.lineWidth = 1.3;
    c.beginPath(); c.moveTo(-13, -5); c.lineTo(13, -5); c.stroke();
    c.fillStyle = '#2a0c06'; c.font = '900 16px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('壽', 0, 4);
    c.restore();
  }

  function hwRainT(c, lines) {
    c.save(); c.strokeStyle = HW.ink; c.lineWidth = 1.25; c.lineCap = 'round';
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i];
      c.beginPath(); c.moveTo(l[0], l[1]); c.lineTo(l[0] + l[2], l[1] + l[3]); c.stroke();
    }
    c.restore();
  }

  /* 카드별 바탕색 — 사진처럼 4월·8월·12월은 살짝 회색 빛 종이, 8광·비쌍피는 온통 붉은 바탕 */
  function hwCardBg(card) {
    if (card.id === '8g' || card.id === '12b') return HW.frame;
    if (card.m === 4) return '#e7ebee';
    if (card.m === 8) return '#f3f4f5';
    if (card.m === 12) return '#eef1f4';
    return HW.white;
  }

  /* ── 12개월 정통 도안 ────────────────────────────────────────────── */
  function hwArt1(c, card) {
    if (card.t === 'gwang') {
      /* 검은 소나무 먹 덩어리(오른쪽·아래) + 흰 학 + 光(아래 오른쪽) */
      hwInkMass(c, [[28, 136], [32, 112], [38, 88], [46, 62], [52, 36], [60, 10], [72, 7], [93, 7], [93, 24]], 136);
      hwLine(c, [[46, 136], [52, 104], [60, 76], [68, 46], [76, 20]], 4.2, HW.ink);
      for (var i = 0; i < 5; i++) {
        var px = 78 - i * 2.6, py = 26 + i * 20;
        hwLine(c, [[px, py], [px - 13, py - 7], [px - 18, py - 4]], 7.5, HW.ink);
        hwLine(c, [[px, py], [px - 15, py + 3]], 7, HW.ink);
      }
      hwDotT(c, 62, 34, 2.2, HW.lime); hwDotT(c, 54, 66, 2.2, HW.lime); hwDotT(c, 44, 104, 2, HW.lime); hwDotT(c, 80, 22, 2.2, HW.lime);
      hwGwangMark(c, 76, 114, 11.5);
      hwCraneT(c, 25, 76, 1.1);
    } else if (card.t === 'tti') {
      /* 붉은 홍단 띠 + 검은 소나무 */
      hwInkMass(c, [[7, 136], [7, 86], [12, 66], [20, 58], [30, 66], [38, 88], [44, 112], [50, 136]], 136);
      hwInkMass(c, [[60, 136], [66, 112], [74, 96], [84, 92], [93, 98], [93, 136]], 136);
      hwLine(c, [[20, 58], [28, 42], [40, 36], [52, 38]], 6.2, HW.ink);
      hwLine(c, [[34, 46], [38, 30]], 5, HW.ink);
      hwLine(c, [[72, 96], [80, 78], [92, 70]], 5.4, HW.ink);
      hwDotT(c, 20, 56, 2.2, HW.lime); hwDotT(c, 40, 34, 2.2, HW.lime); hwDotT(c, 54, 38, 2, HW.lime); hwDotT(c, 86, 72, 2.2, HW.lime);
      hwRibbonT(c, 34, 10, 58, 94, 15.5, 'hong', -7);
    } else {
      /* 검은 소나무 봉우리 두 개 (피) */
      if (card.id === '1p1') {
        hwInkMass(c, [[7, 136], [7, 100], [11, 78], [19, 62], [27, 80], [34, 104], [39, 136]], 136);
        hwInkMass(c, [[50, 136], [54, 104], [60, 70], [70, 36], [78, 14], [88, 7], [93, 7], [93, 30]], 136);
        hwDotT(c, 19, 60, 2.3, HW.lime); hwDotT(c, 78, 13, 2.3, HW.lime); hwDotT(c, 69, 37, 2.2, HW.lime); hwDotT(c, 58, 74, 2.2, HW.lime);
      } else {
        hwInkMass(c, [[7, 136], [7, 92], [11, 64], [19, 44], [27, 62], [33, 90], [38, 136]], 136);
        hwInkMass(c, [[44, 136], [46, 104], [51, 84], [56, 92], [60, 112], [63, 136]], 136);
        hwInkMass(c, [[68, 136], [70, 108], [76, 76], [84, 46], [90, 28], [93, 24], [93, 44]], 136);
        hwDotT(c, 19, 42, 2.3, HW.lime); hwDotT(c, 52, 82, 2.2, HW.lime); hwDotT(c, 89, 27, 2.3, HW.lime); hwDotT(c, 76, 76, 2.1, HW.lime);
      }
    }
  }

  function hwArt2(c, card) {
    if (card.t === 'yeol') {
      /* 위 모서리 붉은 테 + 검은 가지 + 붉은 매화 + 초록 휘파람새 */
      c.fillStyle = HW.red;
      c.beginPath(); c.moveTo(7, 7); c.lineTo(48, 7); c.quadraticCurveTo(38, 13, 26, 12); c.quadraticCurveTo(15, 13, 7, 18); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(62, 7); c.lineTo(93, 7); c.lineTo(93, 16); c.quadraticCurveTo(84, 10, 74, 10); c.quadraticCurveTo(67, 10, 62, 7); c.closePath(); c.fill();
      hwLine(c, [[7, 104], [20, 96], [34, 88], [46, 86], [58, 92], [70, 100], [84, 102], [93, 98]], 7.2, HW.ink);
      hwLine(c, [[70, 100], [78, 112], [86, 126]], 5.2, HW.ink);
      hwLine(c, [[30, 92], [26, 72], [30, 56]], 3.4, HW.ink);
      hwLeafT(c, 26, 78, 7, 2.5, HW.ink); hwLeafT(c, 80, 116, 7, 0.9, HW.ink); hwLeafT(c, 62, 84, 6, -0.6, HW.ink);
      hwPlumT(c, 76, 30, 12.5); hwPlumT(c, 86, 56, 11); hwPlumT(c, 74, 116, 11.5); hwPlumT(c, 88, 86, 9.5);
      hwPlumT(c, 16, 46, 8.5); hwPlumT(c, 54, 120, 10);
      hwWarblerT(c, 38, 52, 1.14);
    } else if (card.t === 'tti') {
      hwLine(c, [[7, 122], [20, 106], [34, 98], [48, 92]], 5.4, HW.ink);
      hwLine(c, [[60, 118], [76, 102], [93, 92]], 5.4, HW.ink);
      hwLine(c, [[70, 104], [74, 86]], 3.2, HW.ink);
      hwLeafT(c, 22, 110, 7, 2.2, HW.ink); hwLeafT(c, 80, 106, 7, 0.8, HW.ink);
      hwPlumT(c, 22, 26, 12); hwPlumT(c, 72, 30, 12.5); hwPlumT(c, 86, 72, 11); hwPlumT(c, 22, 120, 11); hwPlumT(c, 66, 122, 10.5);
      hwDotT(c, 40, 44, 2.8, HW.red, 1.2); hwDotT(c, 84, 104, 2.8, HW.red, 1.2); hwDotT(c, 14, 86, 2.6, HW.red, 1.2);
      hwRibbonT(c, 50, 12, 56, 108, 15.5, 'hong', 5);
    } else {
      if (card.id === '2p1') {
        hwInkMass(c, [[56, 136], [62, 120], [72, 112], [84, 112], [93, 116], [93, 136]], 136);
        hwLine(c, [[64, 128], [50, 118], [38, 110], [26, 104]], 5.4, HW.ink);
        hwLine(c, [[44, 100], [40, 76], [46, 54]], 3.6, HW.ink);
        hwLine(c, [[62, 104], [58, 78], [64, 58]], 3.6, HW.ink);
        hwPlumT(c, 30, 108, 13); hwPlumT(c, 50, 96, 12); hwPlumT(c, 70, 108, 12); hwPlumT(c, 44, 124, 11); hwPlumT(c, 84, 120, 10); hwPlumT(c, 64, 82, 9);
        hwDotT(c, 46, 50, 3.4, HW.red, 1.3); hwDotT(c, 64, 54, 3.4, HW.red, 1.3); hwDotT(c, 30, 40, 2.4, HW.fl, 1.2);
      } else {
        hwLine(c, [[20, 136], [24, 108], [32, 84], [40, 62]], 5, HW.ink);
        hwLine(c, [[64, 136], [68, 110], [74, 86], [80, 60]], 5, HW.ink);
        hwLine(c, [[32, 96], [48, 102], [62, 102]], 3.8, HW.ink);
        hwLeafT(c, 26, 112, 7, 2.4, HW.ink); hwLeafT(c, 76, 104, 7, 1.0, HW.ink);
        hwPlumT(c, 24, 112, 12); hwPlumT(c, 42, 126, 11); hwPlumT(c, 62, 110, 13); hwPlumT(c, 82, 122, 11); hwPlumT(c, 86, 92, 9); hwPlumT(c, 50, 90, 8.5);
        hwDotT(c, 40, 58, 3.2, HW.red, 1.3); hwDotT(c, 80, 56, 3.2, HW.red, 1.3); hwDotT(c, 66, 76, 2.2, HW.fl, 1.2);
      }
    }
  }

  function hwArt3(c, card) {
    if (card.t === 'gwang') {
      /* 위: 붉은 벚꽃 무리 + 검은 잎 / 가운데: 초록 장막 띠 + 술 / 아래: 검은 장막 + 붉은 바닥 + 光 */
      hwLine(c, [[12, 34], [30, 26], [52, 30], [72, 24], [90, 30]], 3.2, HW.ink);
      hwLeafT(c, 30, 44, 8.5, -0.4, HW.ink); hwLeafT(c, 62, 46, 8.5, 0.5, HW.ink); hwLeafT(c, 88, 30, 7.5, 1.1, HW.ink); hwLeafT(c, 12, 46, 7, 2.6, HW.ink);
      hwSakuraT(c, 22, 20, 12, 0.2); hwSakuraT(c, 42, 15, 11, 0.6); hwSakuraT(c, 64, 22, 12, 0.3); hwSakuraT(c, 84, 20, 11, 0.8);
      hwSakuraT(c, 34, 38, 10, 0.4); hwSakuraT(c, 56, 40, 10, 0.1); hwSakuraT(c, 78, 40, 10, 0.7);
      hwSakuraT(c, 46, 31, 8, 0.9, HW.flL);
      /* 초록 장막 띠 + 흰 점 + 술 */
      c.fillStyle = '#1f7a45'; c.fillRect(7, 52, 86, 7.5);
      c.fillStyle = HW.ink; c.fillRect(7, 59.5, 86, 44.5);
      c.fillStyle = HW.white;
      for (var t = 0; t < 7; t++) { c.beginPath(); c.arc(15 + t * 12.5, 55.7, 2.0, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = '#2f9657';
      for (var t2 = 0; t2 < 6; t2++) {
        c.fillRect(18.5 + t2 * 12.5, 59, 2.8, 7);
        c.beginPath(); c.arc(19.9 + t2 * 12.5, 67.6, 2.3, 0, Math.PI * 2); c.fill();
      }
      /* 붉은 바닥 */
      c.fillStyle = HW.red; c.fillRect(7, 104, 86, 31);
      c.fillStyle = 'rgba(70,10,4,.5)'; c.fillRect(7, 104, 86, 2.2);
      hwGwangMark(c, 24, 117, 11.5);
    } else if (card.t === 'tti') {
      hwLine(c, [[8, 44], [22, 34], [36, 38]], 4.4, HW.ink);
      hwLine(c, [[58, 122], [76, 110], [92, 112]], 4.4, HW.ink);
      hwLeafT(c, 30, 26, 8, -0.5, HW.ink); hwLeafT(c, 78, 34, 8, 0.6, HW.ink); hwLeafT(c, 22, 92, 8, 2.4, HW.ink); hwLeafT(c, 80, 96, 8, 1.0, HW.ink);
      hwSakuraT(c, 22, 28, 11, 0.3); hwSakuraT(c, 80, 28, 11.5, 0.5); hwSakuraT(c, 86, 54, 10.5, 0.2);
      hwSakuraT(c, 24, 80, 11.5, 0.6); hwSakuraT(c, 76, 86, 10.5, 0.4); hwSakuraT(c, 28, 114, 11, 0.1); hwSakuraT(c, 72, 116, 11, 0.7);
      hwRibbonT(c, 50, 12, 48, 110, 15.5, 'hong', 6);
    } else {
      if (card.id === '3p1') {
        hwInkMass(c, [[7, 136], [10, 106], [18, 86], [28, 74], [36, 84], [42, 104], [46, 136]], 136);
        hwLine(c, [[30, 80], [46, 62], [62, 44], [80, 28]], 5.4, HW.ink);
        hwLine(c, [[46, 62], [64, 72], [80, 80]], 3.4, HW.ink);
        hwLeafT(c, 30, 58, 8, -0.6, HW.ink); hwLeafT(c, 68, 34, 8, 0.6, HW.ink); hwLeafT(c, 76, 94, 8, 1.2, HW.ink); hwLeafT(c, 16, 104, 7, 2.5, HW.ink);
        hwSakuraT(c, 22, 26, 12, 0.3); hwSakuraT(c, 50, 36, 12, 0.8); hwSakuraT(c, 76, 60, 11.5, 0.2);
        hwSakuraT(c, 42, 86, 11.5, 0.5, HW.flL); hwSakuraT(c, 68, 108, 11, 0.4); hwSakuraT(c, 84, 90, 9.5, 0.6);
      } else {
        hwInkMass(c, [[7, 136], [8, 90], [12, 56], [20, 30], [28, 14], [34, 24], [30, 52], [28, 88], [32, 118], [34, 136]], 136);
        hwLine(c, [[28, 50], [46, 44], [62, 48]], 4.2, HW.ink);
        hwLeafT(c, 44, 32, 8, -0.4, HW.ink); hwLeafT(c, 78, 56, 8, 0.7, HW.ink); hwLeafT(c, 40, 104, 7, 2.6, HW.ink);
        hwSakuraT(c, 56, 24, 12, 0.2); hwSakuraT(c, 82, 34, 11.5, 0.5); hwSakuraT(c, 62, 62, 12, 0.9);
        hwSakuraT(c, 82, 78, 11, 0.3, HW.flL); hwSakuraT(c, 56, 96, 11.5, 0.6); hwSakuraT(c, 76, 116, 11, 0.2); hwSakuraT(c, 50, 124, 9, 0.5);
      }
    }
  }

  function hwArt4(c, card) {
    if (card.t === 'yeol') {
      /* 두견새(노란 뻐꾸기) + 검은 흑싸리 가지 */
      hwHeukStem(c, [[90, 136], [86, 104], [88, 72], [82, 42], [88, 16]], 1.0);
      hwHeukStem(c, [[64, 136], [70, 112], [84, 96]], 0.92);
      hwHeukStem(c, [[36, 22], [58, 14], [80, 18]], 0.85);
      hwHeukStem(c, [[16, 136], [22, 112], [32, 100]], 0.8);
      hwCloudT(c, 18, 118, 0.9);
      hwCuckooT(c, 50, 58, 1.06);
    } else if (card.t === 'tti') {
      hwHeukStem(c, [[16, 136], [14, 100], [18, 66], [14, 36]], 1.0);
      hwHeukStem(c, [[86, 136], [88, 100], [84, 64], [88, 34]], 1.0);
      hwHeukStem(c, [[50, 136], [52, 112], [46, 96]], 0.9);
      hwRibbonT(c, 52, 18, 48, 120, 15.5, 'cho', 3);
    } else {
      if (card.id === '4p1') {
        hwHeukStem(c, [[50, 136], [34, 110], [26, 78], [28, 44], [22, 20]], 1.05);
        hwHeukStem(c, [[50, 136], [50, 104], [46, 70], [50, 38]], 1.05);
        hwHeukStem(c, [[54, 136], [66, 108], [72, 76], [70, 46], [76, 24]], 1.05);
        hwHeukStem(c, [[34, 112], [18, 100], [12, 82]], 0.9);
        hwHeukStem(c, [[68, 104], [84, 96], [90, 78]], 0.9);
      } else {
        hwHeukStem(c, [[28, 136], [22, 104], [24, 72], [18, 42]], 1.05);
        hwHeukStem(c, [[52, 136], [48, 102], [50, 66], [46, 30]], 1.05);
        hwHeukStem(c, [[74, 136], [76, 104], [72, 70], [78, 42], [86, 24]], 1.05);
        hwHeukStem(c, [[48, 104], [64, 94], [86, 92]], 0.9);
        hwHeukStem(c, [[50, 68], [34, 58], [16, 56]], 0.9);
      }
    }
  }

  function hwArt5(c, card) {
    if (card.t === 'yeol') {
      /* 위 붉은 구름 + 검은 난초(붓꽃) 초 + 아래 노랑/파랑 다리 */
      c.fillStyle = HW.red;
      c.beginPath(); c.moveTo(7, 7); c.lineTo(93, 7); c.lineTo(93, 13);
      c.quadraticCurveTo(84, 21, 74, 14); c.quadraticCurveTo(64, 22, 54, 14); c.quadraticCurveTo(42, 22, 32, 14); c.quadraticCurveTo(20, 21, 7, 13); c.closePath(); c.fill();
      hwBlade(c, 14, 102, 10, 44, 8, 5); hwBlade(c, 24, 102, 22, 34, 9, -5); hwBlade(c, 34, 102, 36, 30, 9, 6);
      hwBlade(c, 46, 102, 52, 28, 9, -7); hwBlade(c, 58, 102, 66, 34, 9, 7); hwBlade(c, 70, 102, 80, 46, 8, 6);
      hwBlade(c, 80, 102, 90, 66, 7, 5);
      hwIrisT(c, 36, 58, 1.0, -0.12); hwIrisT(c, 62, 70, 0.95, 0.14);
      /* 노란 다리 + 파란 물 */
      c.fillStyle = HW.blu; c.fillRect(60, 102, 33, 33);
      c.fillStyle = '#f7cf3a'; c.fillRect(7, 100, 53, 35);
      c.strokeStyle = HW.ink; c.lineWidth = 2; c.strokeRect(7, 100, 53, 35);
      c.fillStyle = 'rgba(20,12,6,.35)'; c.fillRect(7, 100, 53, 3.2);
      /* 다리 난간 기둥 */
      c.strokeStyle = HW.ink; c.lineWidth = 1.8;
      c.beginPath(); c.moveTo(20, 108); c.lineTo(20, 135); c.moveTo(36, 108); c.lineTo(36, 135); c.moveTo(52, 108); c.lineTo(52, 135); c.stroke();
      /* 붉은 둥근 장식 */
      for (var i = 0; i < 3; i++) { c.beginPath(); c.arc(13 + i * 16, 114, 3.6, 0, Math.PI * 2); c.fillStyle = HW.red; c.fill(); c.strokeStyle = HW.ink; c.lineWidth = 1.2; c.stroke(); }
      c.fillStyle = HW.ink; c.fillRect(7, 124, 53, 2);
      hwBlade(c, 30, 100, 26, 78, 7, -3); hwBlade(c, 52, 100, 62, 80, 7, 4);
    } else if (card.t === 'tti') {
      hwBlade(c, 16, 136, 8, 66, 9, 5); hwBlade(c, 26, 136, 16, 40, 9, -4); hwBlade(c, 14, 120, 20, 84, 7, 4);
      hwBlade(c, 80, 136, 90, 66, 9, -5); hwBlade(c, 70, 136, 82, 44, 9, 4); hwBlade(c, 86, 120, 80, 88, 7, -4);
      hwIrisT(c, 28, 108, 0.78, 0.2);
      hwRibbonT(c, 28, 16, 70, 118, 15.5, 'cho', 10);
    } else {
      if (card.id === '5p1') {
        hwBlade(c, 20, 136, 12, 76, 10, 6); hwBlade(c, 32, 136, 26, 56, 11, -6); hwBlade(c, 44, 136, 46, 62, 10, 6);
        hwBlade(c, 58, 136, 66, 78, 10, -6); hwBlade(c, 74, 136, 86, 100, 9, 5); hwBlade(c, 86, 136, 92, 112, 8, 3);
        hwIrisT(c, 50, 96, 1.06, 0.12);
      } else {
        hwBlade(c, 14, 136, 10, 90, 9, 5); hwBlade(c, 26, 136, 18, 66, 10, -5); hwBlade(c, 38, 136, 34, 52, 11, 6);
        hwBlade(c, 54, 136, 58, 58, 11, -6); hwBlade(c, 68, 136, 76, 80, 10, 5); hwBlade(c, 82, 136, 90, 102, 9, 4);
        hwIrisT(c, 42, 94, 1.0, -0.18); hwIrisT(c, 70, 62, 0.74, 0.3);
      }
    }
  }

  function hwArt6(c, card) {
    if (card.t === 'yeol') {
      /* 모란 + 나비 두 마리 + 아래 붉은 띠 */
      hwLine(c, [[56, 44], [68, 30], [80, 22]], 4.6, HW.ink);
      hwLine(c, [[36, 64], [22, 74], [15, 88]], 4.6, HW.ink);
      hwLeafT(c, 26, 40, 10, 2.6, HW.ink); hwLeafT(c, 70, 52, 10, 0.8, HW.ink); hwLeafT(c, 44, 80, 10, 3.0, HW.ink); hwLeafT(c, 74, 78, 9, 0.4, HW.ink);
      hwPeonyT(c, 46, 52, 27);
      hwLine(c, [[46, 78], [46, 102], [42, 122]], 4.6, HW.ink);
      c.fillStyle = HW.red;
      c.beginPath(); c.moveTo(7, 135); c.lineTo(7, 124); c.quadraticCurveTo(20, 118, 32, 124); c.quadraticCurveTo(48, 118, 62, 124); c.quadraticCurveTo(78, 118, 93, 124); c.lineTo(93, 135); c.closePath(); c.fill();
      c.fillStyle = 'rgba(96,16,6,.35)';
      c.beginPath(); c.moveTo(7, 135); c.lineTo(7, 131); c.quadraticCurveTo(20, 126, 32, 131); c.quadraticCurveTo(48, 126, 62, 131); c.quadraticCurveTo(78, 126, 93, 131); c.lineTo(93, 135); c.closePath(); c.fill();
      hwButterflyT(c, 28, 102, 1.0, -0.2); hwButterflyT(c, 66, 106, 0.95, 0.25);
    } else if (card.t === 'tti') {
      hwLeafT(c, 24, 28, 10, 2.4, HW.ink); hwLeafT(c, 46, 22, 9, -0.7, HW.ink); hwLeafT(c, 72, 92, 10, 0.9, HW.ink); hwLeafT(c, 86, 80, 9, 0.2, HW.ink); hwLeafT(c, 30, 104, 9, 2.8, HW.ink);
      hwPeonyT(c, 32, 82, 24);
      hwPeonyT(c, 74, 114, 11);
      hwRibbonT(c, 54, 14, 62, 112, 15.5, 'cheong', -6);
    } else {
      if (card.id === '6p1') {
        hwLeafT(c, 22, 52, 11, 2.5, HW.ink); hwLeafT(c, 80, 48, 11, 0.7, HW.ink); hwLeafT(c, 24, 100, 10, 2.9, HW.ink); hwLeafT(c, 80, 98, 10, 0.4, HW.ink);
        hwLeafT(c, 50, 24, 10, -0.2, HW.ink);
        hwPeonyT(c, 50, 72, 28);
        hwLine(c, [[50, 100], [48, 122]], 4, HW.ink);
      } else {
        hwLeafT(c, 24, 46, 10, 2.4, HW.ink); hwLeafT(c, 72, 34, 10, 0.8, HW.ink); hwLeafT(c, 22, 96, 10, 2.8, HW.ink); hwLeafT(c, 82, 100, 10, 0.4, HW.ink);
        hwPeonyT(c, 38, 46, 20); hwPeonyT(c, 58, 98, 23);
        hwLine(c, [[38, 66], [44, 84]], 4, HW.ink);
      }
    }
  }

  function hwArt7(c, card) {
    if (card.t === 'yeol') {
      hwRedClover(c, [[14, 136], [16, 104], [12, 74], [16, 44]], 1.05);
      hwRedClover(c, [[86, 136], [84, 104], [88, 72], [84, 42]], 1.05);
      hwRedClover(c, [[50, 136], [36, 124], [24, 116]], 0.95);
      hwRedClover(c, [[50, 136], [66, 126], [80, 120]], 0.95);
      hwRedClover(c, [[20, 60], [38, 50], [54, 46]], 0.9);
      hwRedClover(c, [[80, 56], [64, 46], [50, 42]], 0.9);
      hwBoarT(c, 48, 90, 1.05, false);
    } else if (card.t === 'tti') {
      hwRedClover(c, [[16, 136], [14, 100], [18, 66], [14, 34]], 1.0);
      hwRedClover(c, [[86, 136], [88, 100], [84, 64], [88, 32]], 1.0);
      hwRedClover(c, [[54, 136], [58, 112], [52, 100]], 0.9);
      hwRibbonT(c, 52, 18, 48, 120, 15.5, 'cho', 3);
    } else {
      if (card.id === '7p1') {
        hwRedClover(c, [[32, 136], [24, 102], [26, 68], [20, 32]], 1.05);
        hwRedClover(c, [[52, 136], [48, 104], [58, 74], [66, 40]], 1.05);
        hwRedClover(c, [[72, 136], [80, 108], [86, 84]], 1.0);
        hwRedClover(c, [[48, 104], [34, 92], [20, 88]], 0.9);
      } else {
        hwRedClover(c, [[24, 136], [20, 110], [24, 86], [18, 58]], 1.05);
        hwRedClover(c, [[50, 136], [52, 102], [46, 68], [54, 32]], 1.05);
        hwRedClover(c, [[74, 136], [80, 108], [78, 76], [86, 46]], 1.05);
        hwRedClover(c, [[52, 104], [68, 96], [86, 98]], 0.9);
      }
    }
  }

  function hwArt8(c, card) {
    if (card.t === 'gwang') {
      /* 빨간 바탕 + 흰 보름달 + 검은 산 + 光(아래 왼쪽) */
      c.beginPath(); c.arc(50, 42, 27, 0, Math.PI * 2); c.fillStyle = HW.white; c.fill();
      c.strokeStyle = 'rgba(120,40,26,.35)'; c.lineWidth = 1.6; c.beginPath(); c.arc(50, 42, 27, 0, Math.PI * 2); c.stroke();
      hwDome(c, 72, 137);
      hwGwangMark(c, 24, 114, 11.5);
    } else if (card.t === 'yeol') {
      hwDome(c, 82, 137);
      hwGooseT(c, 44, 44, 1.05, -0.14, HW.yel);
      hwGooseT(c, 64, 26, 1.0, -0.2, '#d24a2a');
      hwGooseT(c, 68, 58, 0.98, -0.1, '#d8b83a');
    } else {
      hwDome(c, 66, 137);
    }
  }

  function hwArt9(c, card) {
    if (card.t === 'yeol') {
      /* 국진: 국화 + 붉은 술잔 壽 + 파란 바닥 띠 + 검은 잎 */
      hwLeafT(c, 26, 40, 10, 2.4, HW.ink); hwLeafT(c, 78, 34, 10, 0.6, HW.ink); hwLeafT(c, 80, 86, 10, 0.9, HW.ink); hwLeafT(c, 22, 92, 9, 2.7, HW.ink);
      hwChrysT(c, 56, 28, 15); hwChrysT(c, 30, 64, 12);
      hwLine(c, [[56, 42], [52, 56], [46, 64]], 3.4, HW.ink);
      /* 파란 바닥 띠 */
      c.fillStyle = HW.blu; c.fillRect(7, 108, 86, 27);
      c.fillStyle = 'rgba(6,40,66,.35)'; c.fillRect(7, 108, 86, 3);
      /* 붉은 술잔 壽 */
      hwCupT(c, 52, 84, 1.12, 0.32);
    } else if (card.t === 'tti') {
      hwLeafT(c, 30, 24, 10, 2.6, HW.ink); hwLeafT(c, 74, 30, 10, 0.7, HW.ink); hwLeafT(c, 76, 100, 10, 0.8, HW.ink); hwLeafT(c, 22, 108, 10, 2.7, HW.ink);
      hwChrysT(c, 32, 24, 13); hwChrysT(c, 30, 88, 15);
      hwLine(c, [[33, 36], [44, 56]], 4, HW.ink);
      hwRibbonT(c, 56, 14, 60, 116, 15.5, 'cheong', -8);
    } else {
      if (card.id === '9p1') {
        hwLeafT(c, 24, 40, 10, 2.4, HW.ink); hwLeafT(c, 76, 36, 10, 0.7, HW.ink); hwLeafT(c, 22, 84, 10, 2.8, HW.ink); hwLeafT(c, 78, 86, 10, 0.4, HW.ink);
        hwLeafT(c, 50, 30, 9, -0.2, HW.ink);
        hwChrysT(c, 46, 60, 23); hwChrysT(c, 76, 110, 12);
        hwLine(c, [[46, 84], [48, 106], [50, 126]], 5, HW.ink);
      } else {
        hwLeafT(c, 24, 26, 10, 2.5, HW.ink); hwLeafT(c, 72, 52, 10, 0.7, HW.ink); hwLeafT(c, 22, 94, 10, 2.8, HW.ink); hwLeafT(c, 78, 108, 10, 0.4, HW.ink);
        hwLeafT(c, 52, 20, 8, -0.3, HW.ink);
        hwChrysT(c, 36, 38, 16); hwChrysT(c, 58, 80, 19);
        hwLine(c, [[58, 100], [54, 118], [56, 130]], 5, HW.ink);
      }
    }
  }

  function hwArt10(c, card) {
    if (card.t === 'yeol') {
      /* 노란 사슴 + 붉은 단풍 + 검은 가지 + 초록 기둥 */
      c.fillStyle = '#8fae3a'; c.fillRect(84, 30, 9, 106);
      c.fillStyle = 'rgba(40,56,10,.45)'; c.fillRect(86, 30, 2.2, 106);
      hwLine(c, [[84, 32], [76, 20], [64, 14]], 5, HW.ink);
      hwLine(c, [[84, 54], [72, 46], [62, 44]], 4.4, HW.ink);
      hwMapleT(c, 62, 24, 14, 0.4, HW.fl); hwMapleT(c, 86, 44, 12, -0.4, HW.fl); hwMapleT(c, 82, 116, 13, 0.8, HW.fl);
      hwLeafT(c, 68, 36, 9, 1.2, HW.ink); hwLeafT(c, 78, 100, 8, 0.6, HW.ink);
      hwMapleT(c, 24, 20, 11, 0.2, HW.org); hwMapleT(c, 44, 30, 9, -0.5, HW.org);
      hwDeerT(c, 46, 92, 1.0);
    } else if (card.t === 'tti') {
      hwLeafT(c, 30, 30, 10, 2.5, HW.ink); hwLeafT(c, 78, 40, 10, 0.7, HW.ink); hwLeafT(c, 26, 100, 10, 2.8, HW.ink); hwLeafT(c, 82, 104, 10, 0.4, HW.ink);
      hwMapleT(c, 64, 36, 16, 0.3, HW.fl); hwMapleT(c, 28, 86, 15, -0.4, HW.fl); hwMapleT(c, 68, 106, 13, 0.7, HW.org);
      hwRibbonT(c, 44, 14, 52, 116, 15.5, 'cheong', 6);
    } else {
      if (card.id === '10p1') {
        hwLine(c, [[14, 136], [24, 108], [38, 84], [56, 60], [76, 36]], 5, HW.ink);
        hwMapleT(c, 26, 30, 15, 0.3, HW.fl); hwMapleT(c, 70, 50, 12, -0.4, HW.fl);
        hwMapleT(c, 46, 82, 17, 0.6, HW.ink); hwMapleT(c, 22, 108, 13, 0.2, HW.fl);
        hwMapleT(c, 72, 112, 13, 0.8, HW.fl); hwMapleT(c, 80, 24, 9, 0.1, HW.lime);
      } else {
        hwLine(c, [[88, 136], [74, 112], [60, 88], [42, 60], [24, 34]], 5, HW.ink);
        hwMapleT(c, 64, 26, 14, 0.4, HW.fl); hwMapleT(c, 38, 52, 15, -0.2, HW.ink);
        hwMapleT(c, 76, 64, 14, 0.5, HW.ink); hwMapleT(c, 28, 86, 12, 0.3, HW.lime);
        hwMapleT(c, 58, 104, 14, -0.5, HW.fl); hwMapleT(c, 46, 128, 10, 0.4, HW.fl);
      }
    }
  }

  function hwArt11(c, card) {
    if (card.t === 'gwang') {
      /* 봉황(위 왼쪽) + 검은 오동잎 + 파란 조각 + 아래 검은 먹 + 光(아래 오른쪽) */
      hwPaulLeaf(c, 40, 8, 58, 28, 0.66, HW.ink);
      hwPaulLeaf(c, 90, 10, 56, 27, 2.42, HW.ink);
      hwPaulLeaf(c, 93, 40, 34, 17, 2.9, HW.ink);
      hwPhoenixT(c, 34, 46, 0.9);
      c.fillStyle = HW.blu; c.fillRect(24, 70, 13, 10);
      hwPaulSprig(c, 42, 88, 66, 50, 6, 0.8);
      hwInkMass(c, [[7, 136], [7, 98], [20, 88], [38, 92], [60, 88], [80, 92], [93, 100], [93, 136]], 136);
      hwGwangMark(c, 78, 113, 11.5);
    } else if (card.id === '11b') {
      /* 오동 쌍피: 흰 위 + 새까만 잎 + 붉은 바탕 */
      hwPaulSprig(c, 34, 60, 66, 14, 8, 0.9);
      hwPaulLeaf(c, 10, 64, 66, 32, 0.50, HW.ink);
      c.fillStyle = '#e8522b';
      c.beginPath(); c.moveTo(7, 135); c.lineTo(7, 102); c.quadraticCurveTo(20, 92, 36, 98); c.quadraticCurveTo(52, 88, 68, 94); c.quadraticCurveTo(82, 88, 93, 94); c.lineTo(93, 135); c.closePath(); c.fill();
      c.fillStyle = '#c33d1c';
      c.beginPath(); c.moveTo(7, 135); c.lineTo(7, 127); c.quadraticCurveTo(20, 120, 36, 125); c.quadraticCurveTo(52, 118, 68, 122); c.quadraticCurveTo(82, 118, 93, 122); c.lineTo(93, 135); c.closePath(); c.fill();
      hwPaulLeaf(c, 10, 124, 44, 22, -0.5, HW.ink);
      c.strokeStyle = 'rgba(90,20,6,.6)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(7, 102); c.quadraticCurveTo(20, 92, 36, 98); c.quadraticCurveTo(52, 88, 68, 94); c.quadraticCurveTo(82, 88, 93, 94); c.stroke();
    } else {
      if (card.id === '11p1') {
        hwPaulLeaf(c, 12, 104, 72, 34, -0.95, HW.ink);
        hwPaulSprig(c, 60, 134, 78, 62, 6, 0.95);
        hwPaulLeaf(c, 10, 20, 26, 13, 0.55, HW.ink);
      } else {
        hwPaulLeaf(c, 88, 56, 68, 32, 2.5, HW.ink);
        hwPaulSprig(c, 20, 134, 36, 70, -6, 0.95);
        c.fillStyle = HW.red;
        c.beginPath(); c.moveTo(68, 7); c.lineTo(93, 7); c.lineTo(93, 28); c.quadraticCurveTo(82, 24, 68, 7); c.closePath(); c.fill();
      }
    }
  }

  function hwArt12(c, card) {
    if (card.t === 'gwang') {
      /* 비광: 검은 버들 위 + 선비·연둣빛 우산 + 파란 물 + 노란 개구리 + 光(위 왼쪽) */
      hwInkMass(c, [[46, 7], [58, 10], [70, 20], [82, 26], [93, 40], [93, 7]], 7);
      hwInkMass(c, [[7, 7], [7, 34], [16, 26], [26, 16], [34, 7]], 7);
      hwGwangMark(c, 32, 24, 10.5);
      hwRainT(c, [[64, 34, -6, 14], [78, 30, -6, 14], [86, 46, -6, 14], [14, 44, -5, 12], [26, 40, -5, 12], [88, 64, -6, 13]]);
      /* 파란 물길 */
      c.fillStyle = HW.blu;
      c.beginPath(); c.moveTo(7, 116); c.quadraticCurveTo(20, 106, 34, 114); c.quadraticCurveTo(48, 122, 62, 114); c.quadraticCurveTo(78, 106, 93, 114); c.lineTo(93, 133); c.lineTo(7, 133); c.closePath(); c.fill();
      c.strokeStyle = HW.ink; c.lineWidth = 1.6; c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1.3;
      c.beginPath(); c.moveTo(14, 120); c.quadraticCurveTo(24, 115, 34, 120); c.moveTo(56, 124); c.quadraticCurveTo(68, 119, 80, 124); c.stroke();
      hwRainPersonT(c, 46, 76, 0.95);
      hwFrogT(c, 22, 122, 0.95);
    } else if (card.t === 'yeol') {
      /* 제비 + 검은 버들 + 빗줄기 */
      hwInkMass(c, [[7, 7], [30, 7], [24, 22], [12, 34], [7, 40]], 7);
      hwInkMass(c, [[58, 7], [93, 7], [93, 44], [82, 30], [68, 16]], 7);
      hwRainT(c, [[60, 40, -6, 12], [78, 34, -6, 12], [86, 54, -6, 12], [16, 46, -5, 11], [30, 40, -5, 11], [84, 100, -6, 13], [22, 108, -5, 12]]);
      hwSwallowT(c, 46, 78, 1.35, -0.25);
      hwLine(c, [[14, 94], [26, 88], [36, 92]], 3.4, HW.ink);
    } else if (card.t === 'tti') {
      /* 비 띠 + 검은 버들잎 + 빗줄기 */
      hwInkMass(c, [[7, 100], [7, 40], [14, 56], [18, 84], [24, 110], [20, 136], [7, 136]], 136);
      hwInkMass(c, [[93, 96], [93, 38], [86, 56], [82, 84], [78, 110], [82, 136], [93, 136]], 136);
      hwBlade(c, 34, 136, 22, 70, 9, 5); hwBlade(c, 44, 136, 40, 76, 8, -4);
      hwBlade(c, 68, 136, 78, 72, 9, -5); hwBlade(c, 58, 136, 62, 80, 8, 4);
      hwRainT(c, [[30, 36, -5, 12], [42, 52, -5, 12], [70, 34, -5, 12], [58, 54, -5, 12], [50, 104, -5, 12]]);
      hwRibbonT(c, 48, 18, 54, 120, 15, 'cho', 3);
    } else {
      /* 비 쌍피: 붉은 바탕 + 검은 우산/버들 + 빗줄기 */
      c.fillStyle = '#a52a18';
      for (var i = 0; i < 8; i++) { c.fillRect(7, 12 + i * 16, 86, 2.4); }
      c.fillStyle = HW.ink;
      c.beginPath(); c.moveTo(50, 24); c.quadraticCurveTo(18, 26, 14, 56); c.quadraticCurveTo(32, 50, 50, 50); c.quadraticCurveTo(68, 50, 86, 56); c.quadraticCurveTo(82, 26, 50, 24); c.closePath(); c.fill();
      c.fillRect(47, 46, 6, 70);
      c.beginPath(); c.moveTo(16, 116); c.quadraticCurveTo(40, 96, 70, 102); c.quadraticCurveTo(86, 104, 93, 118); c.lineTo(93, 135); c.lineTo(7, 135); c.lineTo(7, 126); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(255,235,200,.55)'; c.lineWidth = 1.6;
      c.beginPath(); c.arc(50, 38, 30, 3.5, 5.9); c.stroke();
      hwRainT(c, [[24, 62, -5, 11], [80, 66, -5, 11], [30, 86, -5, 11], [72, 84, -5, 11]]);
    }
  }

  function hwArtBonus(c, card) {
    var n = card.pp || 2;
    /* 금빛 바탕 + 붉은 광선 */
    var g = c.createRadialGradient(50, 58, 4, 50, 70, 88);
    g.addColorStop(0, '#fff6c0'); g.addColorStop(0.5, '#ffd54a'); g.addColorStop(1, '#e89912');
    c.fillStyle = g; c.fillRect(7, 7, 86, 128);
    c.save();
    c.strokeStyle = 'rgba(226,74,53,.5)'; c.lineWidth = 4;
    for (var i = 0; i < 18; i++) {
      var a = i * Math.PI / 9 + 0.17;
      c.beginPath(); c.moveTo(50, 72); c.lineTo(50 + Math.cos(a) * 100, 72 + Math.sin(a) * 100); c.stroke();
    }
    c.restore();
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2.4;
    rr(c, 11, 11, 78, 120, 4); c.stroke();
    /* 위쪽 붉은 리본 '보너스' */
    c.save();
    c.fillStyle = HW.red; c.strokeStyle = '#7a1a0c'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(12, 16); c.lineTo(88, 16); c.lineTo(84, 27); c.lineTo(88, 38); c.lineTo(12, 38); c.lineTo(16, 27); c.closePath();
    c.fill(); c.stroke();
    c.fillStyle = '#fff6d0'; c.font = '900 13.5px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('보너스', 50, 27.5);
    c.restore();
    /* 큰 숫자 + 피 */
    c.save();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '900 38px ' + FONT;
    c.lineWidth = 8; c.strokeStyle = '#ffffff'; c.lineJoin = 'round';
    c.strokeText(n + '피', 50, 72);
    c.lineWidth = 2.4; c.strokeStyle = '#7a1a0c';
    c.strokeText(n + '피', 50, 72);
    c.fillStyle = '#d0251a'; c.fillText(n + '피', 50, 72);
    c.restore();
    /* 아래 피 동전 N개 */
    for (var k = 0; k < n; k++) {
      var cx = 50 + (k - (n - 1) / 2) * 22, cy = 112;
      c.beginPath(); c.arc(cx, cy, 10, 0, Math.PI * 2);
      c.fillStyle = '#ffffff'; c.fill(); c.strokeStyle = '#c9231a'; c.lineWidth = 2.6; c.stroke();
      c.fillStyle = '#c9231a'; c.font = '900 11px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('피', cx, cy + 0.6);
    }
  }

  function hwArt(c, card) {
    if (card.t === 'bonus' && card.service) { hwArtBonus(c, card); return; }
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

  /* ── 카드 테두리·그림 영역 ───────────────────────────────────────── */
  function hwPicBegin(c, bg) {
    rr(c, 0, 0, 100, 142, 7.2);
    c.fillStyle = HW.frame; c.fill();
    c.save();
    rr(c, 0.7, 0.7, 98.6, 140.6, 6.6);
    c.strokeStyle = 'rgba(126,28,12,.6)'; c.lineWidth = 1.4; c.stroke();
    c.restore();
    c.save();
    rr(c, 7, 7, 86, 128, 4.4); c.clip();
    c.fillStyle = bg || HW.white; c.fillRect(7, 7, 86, 128);
  }
  function hwPicEnd(c) {
    c.restore();
    rr(c, 7, 7, 86, 128, 4.4); c.strokeStyle = '#3b140c'; c.lineWidth = 1.7; c.stroke();
  }

  /* ── 모서리 배지 (월 숫자 · 광/쌍/국진 · 보너스) ─────────────────── */
  function hwMonthBadge(c, m) {
    if (!m) return;
    c.save();
    c.beginPath(); c.arc(15, 15, 9.8, 0, Math.PI * 2);
    c.fillStyle = '#fffdf4'; c.fill();
    c.strokeStyle = '#d8351f'; c.lineWidth = 2.4; c.stroke();
    c.fillStyle = '#c9291a'; c.font = '900 12.5px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(String(m), 15, 15.9);
    c.restore();
  }

  function hwTypeBadge(c, card) {
    var cx = 84.5, cy = 15, r = 10.6;
    if (card.t === 'bonus' && card.service) {
      c.save();
      c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fillStyle = '#ffd23d'; c.fill();
      c.strokeStyle = '#7a1a0c'; c.lineWidth = 2.4; c.stroke();
      c.fillStyle = '#b81f14'; c.font = '900 13px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(String(card.pp || 2), cx, cy + 0.8);
      c.restore();
      return;
    }
    if (card.t === 'bonus' || (card.t === 'pi' && (card.pp || 1) > 1)) {
      c.save();
      c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fillStyle = '#d8351f'; c.fill();
      c.strokeStyle = '#fffdf4'; c.lineWidth = 1.6; c.stroke();
      c.strokeStyle = '#7a1a0c'; c.lineWidth = 1.2; c.beginPath(); c.arc(cx, cy, r + 0.9, 0, Math.PI * 2); c.stroke();
      c.fillStyle = '#fffdf4'; c.font = '900 12px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('쌍', cx, cy + 0.8);
      c.restore();
      return;
    }
    if (card.t === 'gwang') {
      c.save();
      c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fillStyle = card.bi ? '#1d5fa8' : '#d8351f'; c.fill();
      c.strokeStyle = '#fffdf4'; c.lineWidth = 1.6; c.stroke();
      c.fillStyle = '#fffdf4'; c.font = '900 11px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(card.bi ? '비광' : '광', cx, cy + 0.8);
      c.restore();
      return;
    }
    if (card.kukjin) {
      c.save();
      c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fillStyle = '#7a2fb0'; c.fill();
      c.strokeStyle = '#fffdf4'; c.lineWidth = 1.6; c.stroke();
      c.fillStyle = '#fffdf4'; c.font = '900 9.5px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('국진', cx, cy + 0.6);
      c.restore();
    }
  }

  /* 쌍피·국진 강조 알약 (카드 아래쪽) */
  function hwSubPill(c, text, col) {
    c.save();
    c.font = '900 10px ' + FONT;
    var tw = c.measureText(text).width;
    var w = Math.ceil(tw + 14), h = 14;
    rr(c, 50 - w / 2, 117, w, h, 7);
    c.fillStyle = '#fffdf4'; c.fill();
    c.strokeStyle = col; c.lineWidth = 2; c.stroke();
    c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(text, 50, 124.4);
    c.restore();
  }

  /* ── 화투패 한 장 그리기 (도안은 카드별 2배 해상도 캐시 → 매 프레임 빠름) ── */
  var hwFaceCache = {};
  function hwRenderFace(c, card) {
    hwPicBegin(c, hwCardBg(card));
    hwArt(c, card);
    hwPicEnd(c);
    /* 모서리 배지 */
    hwMonthBadge(c, card.m);
    hwTypeBadge(c, card);
    /* 쌍피·국진 구분 알약 */
    if ((card.t === 'pi' && (card.pp || 1) > 1) || (card.t === 'bonus' && card.m > 0)) hwSubPill(c, '쌍피 ×2', '#c9291a');
    else if (card.kukjin) hwSubPill(c, '국진', '#7a2fb0');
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
    c.strokeStyle = 'rgba(90,20,10,.9)';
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
    /* 4개 그룹(광·열·띠·피)을 각각의 칸에 끼리끼리 — 그룹마다 배지 + 겹쳐 쌓은 카드 */
    var trayY = y - g.trayPadY, trayH = TAKEN_H + g.trayPadY * 2;
    for (var gi = 0; gi < g.groups.length; gi++) {
      var grp = g.groups[gi];
      var def = grp.def;
      var empty = grp.count === 0;
      c.save();
      if (empty) c.globalAlpha = 0.66;
      rr(c, grp.x, trayY, grp.w, trayH, g.trayR);
      c.fillStyle = def.tray; c.fill();
      c.strokeStyle = def.trayLine; c.lineWidth = WIDE ? 1.8 : 1.3; c.stroke();
      c.restore();
      c.save();
      if (empty) c.globalAlpha = 0.66;
      drawPill(c, grp.badgeText, grp.badge.x, grp.badge.y, grp.badge.h, g.badgeFs,
        { align: 'left', padX: g.badgePadX, bg: 'rgba(4,12,26,.94)', border: def.border, color: def.color, lw: WIDE ? 2.2 : 1.8, r: Math.round(grp.badge.h / 2) });
      c.restore();
      for (var k = 0; k < grp.cards.length; k++) {
        var cc = grp.cards[k];
        if (isFlying(cc.card.id)) continue;
        drawCard(c, cc.x, cc.y, cc.w, cc.h, cc.card, { noShadow: k > 0 });
      }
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
      var pw = Math.max(0, 1 - pdt / 480);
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
    /* 와이드에서는 선택 모달 바가 차례 안내 자리에 겹쳐 뜨므로 알약 글씨를 숨긴다(세로형은 위쪽에 남아 안내 역할) */
    if (WIDE && (S.phase === 'go' || S.phase === 'shake')) hintText = '';
    var hintFs = WIDE ? 25 : (narrow ? 15.5 : 17);
    var hintH = WIDE ? 44 : 36;
    var hintY = WIDE ? 150 : 446;
    var hotHint = S.phase === 'go' || S.phase === 'shake';
    if (hintText) {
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
    }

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
    /* 우승 세리머니 색종이 — 결과 오버레이 위 전용 캔버스에 그린다 */
    if (confCtx) {
      var cc = confCtx;
      if (ANIM.confetti.length || ANIM.confettiDrawn) {
        cc.clearRect(0, 0, CW, CH);
        ANIM.confettiDrawn = ANIM.confetti.length > 0;
      }
      if (ANIM.confetti.length) {
        var dtc = Math.min(0.05, Math.max(0.001, (t - (ANIM.confettiT || t)) / 1000));
        ANIM.confettiT = t;
        var conf = ANIM.confetti;
        for (var ci = conf.length - 1; ci >= 0; ci--) {
          var cf = conf[ci];
          cf.life += dtc;
          cf.x += (cf.vx + Math.sin(cf.ph + cf.life * 3) * 30 * cf.sway) * dtc;
          cf.y += cf.vy * dtc;
          cf.rot += cf.vr * dtc;
          if (cf.life > cf.max || cf.y > CH + 20) { conf.splice(ci, 1); continue; }
          cc.save();
          cc.translate(cf.x, cf.y); cc.rotate(cf.rot);
          cc.globalAlpha = cf.life > cf.max - 0.5 ? Math.max(0, (cf.max - cf.life) / 0.5) : 1;
          cc.fillStyle = cf.col;
          cc.fillRect(-cf.w / 2, -cf.h / 2, cf.w, cf.h * (0.55 + 0.45 * Math.abs(Math.cos(cf.life * 5 + cf.ph))));
          cc.restore();
        }
      }
    }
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
    syncTourUI(my, ai);
  }

  /* 토너먼트 스코어보드 · 현황 패널 — 내 머니 / 상대 머니 / 목표 딴돈 게이지 */
  function syncTourUI(my, ai) {
    if (!S.tour) return;
    var sig = S.tour.round + '|' + S.tour.myMoney + '|' + S.tour.oppMoney + '|' + S.tour.target + '|' + (S.tour.active ? 1 : 0) + '|' + S.starter + '|' + S.phase + '|' + my + '|' + ai + '|' + (S.rec.tourBest || 0) + '|' + (S.rec.tourChamp || 0);
    if (sbCache.tourSig === sig) return;
    sbCache.tourSig = sig;
    var cfg = tourCfg();
    var myM = Arcade.fmtNumber(S.tour.myMoney), oppM = Arcade.fmtNumber(S.tour.oppMoney);
    var won = tourWon();
    var wonS = (won > 0 ? '+' : '') + Arcade.fmtNumber(won);
    var tgt = Arcade.fmtNumber(S.tour.target), pt = Arcade.fmtNumber(cfg.point);
    var pct = tourGaugePct() + '%';
    var bestT = tourBestLabel();
    function put(key, id, val) { if (sbCache[key] !== val) { setText(id, val); sbCache[key] = val; } }
    put('tmy', 'mg-t-my', myM); put('tmy2', 'mg-sb-my', myM);
    put('topp', 'mg-t-opp', oppM); put('topp2', 'mg-sb-opp', oppM);
    put('twon', 'mg-t-won', wonS); put('twon2', 'mg-sb-won', wonS);
    put('ttgt', 'mg-t-target', tgt); put('ttgt2', 'mg-sb-target', tgt);
    put('tpt', 'mg-t-point', pt); put('tpt2', 'mg-sb-point', pt);
    put('tsc', 'mg-sb-score', my); put('taisc', 'mg-sb-aiscore', ai);
    put('tbest', 'mg-t-best', bestT);
    put('trnd', 'mg-t-round', '🏆 ' + cfg.name);
    put('toppn', 'mg-t-oppname', cfg.opp);
    put('ttag', 'mg-t-tag', cfg.tag);
    var tagDefs = [['mg-t-mytag', S.starter === 0], ['mg-t-aitag', S.starter === 1]];
    for (var k = 0; k < tagDefs.length; k++) {
      var te = $(tagDefs[k][0]);
      if (te) { var td = tagDefs[k][1] ? '' : 'none'; if (te.style.display !== td) te.style.display = td; }
    }
    var g1 = $('mg-t-gauge'), g2 = $('mg-sb-gauge');
    if (g1 && sbCache.tgw !== pct) { g1.style.width = pct; sbCache.tgw = pct; }
    if (g2 && sbCache.tgw2 !== pct) { g2.style.width = pct; sbCache.tgw2 = pct; }
    var ladder = $('mg-t-ladder');
    var ladKey = S.tour.round + '|' + (S.tour.active ? 1 : 0) + '|' + (S.rec.tourChamp || 0);
    if (ladder && sbCache.tlad !== ladKey) {
      sbCache.tlad = ladKey;
      Array.prototype.forEach.call(ladder.children, function (el) {
        var r = Number(el.getAttribute('data-r'));
        var done = r < S.tour.round || (!S.tour.active && r <= S.tour.round);
        el.classList.toggle('done', done);
        el.classList.toggle('now', S.tour.active && r === S.tour.round);
      });
    }
    var moneyCard = $('mg-sb-money');
    if (moneyCard) moneyCard.classList.toggle('is-danger', S.tour.active && S.tour.myMoney <= cfg.point * 2);
  }

  function updateModeUI() {
    var rootEl = document.querySelector('.mg-root');
    if (rootEl) rootEl.classList.toggle('mode-tour', S.mode === 'tour');
    var wrap = $('mg-mode');
    if (wrap) Array.prototype.forEach.call(wrap.querySelectorAll('.mg-mode-btn'), function (b) {
      var on = b.getAttribute('data-mode') === S.mode;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    setText('mg-new', S.mode === 'tour' ? '🔄 이 판 다시' : '🔄 새 판');
  }

  function updateDiffInfo() {
    var d = DIFFS[curAiKey()] || DIFFS.mid;
    setText('mg-diffinfo', d.label + ' · ' + d.desc);
  }

  function updateAll() {
    if (destroyed) return;
    updateModeUI();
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
    desc: '한게임 신맞고 스타일 정통 2인 맞고! 딴돈 기준 64강→32강→16강→8강→4강→결승 토너먼트(점당 1,000→50,000냥·초급→타짜 AI)와 자유 대전! 쪽·따닥·뻑·자뻑·쓸·폭탄·흔들기·고/스톱, 광박·피박·고박·멍따 정산까지.',
    bestKey: BEST_KEY,
    formatBest: function (v) {
      if (v === null || v === undefined) return '-';
      if (typeof v === 'object') {
        if (v.tourChamp > 0) return '전국 챔피언' + (v.tourChamp > 1 ? ' ×' + v.tourChamp : '');
        if (v.tourBest > 0) return '토너먼트 ' + TOUR_NAMES[Math.min(v.tourBest, TOUR_NAMES.length - 1)];
        if (v.best > 0) return '최고 ' + Arcade.fmtNumber(v.best) + '점';
        return '-';
      }
      return '최고 ' + Arcade.fmtNumber(v) + '점';
    },
    controls: '손패 카드 탭 → 내기 · 같은 달 3장은 흔들기 선택 · 7점부터 고/스톱 · 🏆 토너먼트/🎴 자유 대전 전환 · Esc 일시정지',
    mount: function (root) {
      S.rec = loadRecord();
      S.events = [];
      S.difficulty = 'mid';
      S.mode = 'tour'; S.tour = null; S.overAction = 'next';
      S.round = 0; S.carryMult = 1; S.starter = 0;

      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🎴 동구 맞고</h1>' +
              '<p class="sub">한게임 신맞고 스타일 — 🏆 딴돈 기준 토너먼트(64강→결승)와 🎴 자유 대전!</p>' +
            '</div>' +
          '</div>' +
          '<div class="mg-root">' +
            '<div class="mg-stage-wrap">' +
              '<canvas class="mg-canvas" id="mg-canvas" width="' + CW + '" height="' + CH + '" role="img" aria-label="동구 맞고 화투 게임판"></canvas>' +
              '<div class="ac-banner mg-banner" id="mg-banner" aria-live="polite"></div>' +
              '<div class="mg-result result-overlay" id="mg-overlay" role="dialog" aria-label="판 결과">' +
                '<div class="mg-trophy" id="mg-trophy" aria-hidden="true">🏆</div>' +
                '<h3 id="mg-ovtitle"></h3>' +
                '<p class="mg-ovscore" id="mg-ovscore"></p>' +
                '<div class="mg-break" id="mg-ovbreak"></div>' +
                '<p class="mg-ovmoney" id="mg-ovmoney"></p>' +
                '<div class="new-record" id="mg-newrec" hidden></div>' +
                '<div class="ov-actions"><button class="btn primary" type="button" id="mg-next">다음 판 ▶</button><button class="btn" type="button" id="mg-restart" hidden>🏁 64강부터</button></div>' +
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
              '<canvas class="mg-confetti" id="mg-confetti" aria-hidden="true"></canvas>' +
            '</div>' +
            '<div class="mg-side">' +
            '<div class="mg-scoreboard" id="mg-scoreboard" aria-label="점수판">' +
              '<div class="mg-sb-card mg-sb-me" id="mg-sb-me">' +
                '<div class="mg-free-only">' +
                  '<div class="mg-sb-head"><span>🙋 내 점수</span><span class="mg-sb-tag" id="mg-mytag" style="display:none">선</span></div>' +
                  '<div class="mg-sb-val" id="mg-score">0점</div>' +
                '</div>' +
                '<div class="mg-tour-only">' +
                  '<div class="mg-sb-head"><span>🙋 내 머니</span><span class="mg-sb-tag" id="mg-t-mytag" style="display:none">선</span></div>' +
                  '<div class="mg-sb-val" id="mg-sb-my">12,000</div>' +
                  '<div class="mg-sb-sub">이번 판 <b id="mg-sb-score">0점</b></div>' +
                '</div>' +
              '</div>' +
              '<div class="mg-sb-card mg-sb-ai" id="mg-sb-ai">' +
                '<div class="mg-free-only">' +
                  '<div class="mg-sb-head"><span>🤖 AI 점수</span><span class="mg-sb-tag" id="mg-aitag" style="display:none">선</span></div>' +
                  '<div class="mg-sb-val" id="mg-aiscore">0점</div>' +
                '</div>' +
                '<div class="mg-tour-only">' +
                  '<div class="mg-sb-head"><span>🤖 상대 머니</span><span class="mg-sb-tag" id="mg-t-aitag" style="display:none">선</span></div>' +
                  '<div class="mg-sb-val" id="mg-sb-opp">10,000</div>' +
                  '<div class="mg-sb-sub">이번 판 <b id="mg-sb-aiscore">0점</b></div>' +
                '</div>' +
              '</div>' +
              '<div class="mg-sb-card mg-sb-money" id="mg-sb-money">' +
                '<div class="mg-free-only">' +
                  '<div class="mg-sb-head"><span>💰 보유 머니</span></div>' +
                  '<div class="mg-sb-val" id="mg-money">100,000</div>' +
                  '<div class="mg-sb-sub">최고 <b id="mg-best">-</b></div>' +
                '</div>' +
                '<div class="mg-tour-only">' +
                  '<div class="mg-sb-head"><span>🎯 목표 딴돈</span></div>' +
                  '<div class="mg-sb-val" id="mg-sb-won">0</div>' +
                  '<div class="mg-sb-gauge"><i id="mg-sb-gauge"></i></div>' +
                  '<div class="mg-sb-sub">목표 <b id="mg-sb-target">8,000</b> · 점당 <span id="mg-sb-point">1,000</span></div>' +
                '</div>' +
              '</div>' +
              '<div class="mg-sb-meta"><span>남은 패 <b id="mg-left">36</b></span><span><b id="mg-round">1</b>판</span></div>' +
            '</div>' +
            '<div class="mg-tour" id="mg-tour" aria-label="토너먼트 현황">' +
              '<div class="mg-tour-top">' +
                '<span class="mg-tour-round" id="mg-t-round">🏆 64강</span>' +
                '<span class="mg-tour-opp" id="mg-t-oppname">효성동 아마추어</span>' +
                '<span class="mg-tour-tag" id="mg-t-tag">🌱 초급</span>' +
                '<span class="mg-tour-point">점당 <b id="mg-t-point">1,000</b>냥</span>' +
              '</div>' +
              '<div class="mg-tour-ladder" id="mg-t-ladder">' +
                '<span data-r="0">64강</span><span data-r="1">32강</span><span data-r="2">16강</span><span data-r="3">8강</span><span data-r="4">4강</span><span data-r="5">결승</span>' +
              '</div>' +
              '<div class="mg-tour-nums">' +
                '<div class="mg-tour-num"><em>🙋 내 머니</em><b id="mg-t-my">12,000</b></div>' +
                '<div class="mg-tour-num opp"><em>🤖 상대 머니</em><b id="mg-t-opp">10,000</b></div>' +
              '</div>' +
              '<div class="mg-tour-goal"><span>딴돈 <b id="mg-t-won">0</b> / 목표 <b id="mg-t-target">8,000</b>냥 · 최고 <b id="mg-t-best">-</b></span><button class="btn mg-tour-new" type="button" id="mg-t-new">🏁 새 도전</button></div>' +
              '<div class="mg-gauge"><i id="mg-t-gauge"></i></div>' +
            '</div>' +
            '<div class="mg-controls">' +
              '<div class="mg-group">' +
                '<span class="mg-lbl">게임 모드</span>' +
                '<div class="mg-diff" id="mg-mode">' +
                  '<button class="btn mg-mode-btn is-active" type="button" data-mode="tour">🏆 토너먼트</button>' +
                  '<button class="btn mg-mode-btn" type="button" data-mode="free">🎴 자유 대전</button>' +
                '</div>' +
              '</div>' +
              '<div class="mg-group mg-diffgroup">' +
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
                  '<b>토너먼트</b>: 64강→32강→16강→8강→4강→결승 · 점당 판돈 1,000→2,000→5,000→10,000→20,000→50,000냥 · 상대 머니를 다 따서 파산시키거나 <b>목표 딴돈</b>을 채우면 다음 강 진출 · 내 머니가 0이 되면 탈락(후 현재 라운드 재도전)<br>' +
                  '<b>7점</b>부터 <b>고/스톱</b> · 고마다 +1점, <b>3고부터 ×2</b> (4고 ×4)<br>' +
                  '<b>쪽·따닥·쓸·폭탄</b> → 상대 피 1장 · <b>자뻑</b> → 2장<br>' +
                  '<b>광박</b>(상대 광 0) · <b>피박</b>(상대 피 7장 이하) · <b>고박</b> · <b>멍따</b>(열끗 7장~) ×2<br>' +
                  '점수: 3광 3점(비광 2)·4광 4·5광 15 · 고도리 5 · 홍/청/초단 3 · 열끗·띠 5장~ 1점씩 · 피 10장~ 1점씩(오동·비 쌍피는 11·12월 일반 패로 피 2장, 보너스 2피 2장, 보너스 3피 3장)<br>' +
                  '<b>11월 오동 쌍피·12월 비 쌍피</b>는 다른 11월·12월 패와 짝을 맞춰 치고 먹는 일반 패 · <b>보너스 2피·3피</b>만 손패에서 내면 바로 피로 먹고 덱에서 한 장 더 받아 계속 칩니다' +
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
      confCanvas = root.querySelector('#mg-confetti');
      confCtx = confCanvas ? confCanvas.getContext('2d') : null;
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

      var modeWrap = root.querySelector('#mg-mode');
      if (modeWrap) modeWrap.addEventListener('click', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('.mg-mode-btn') : null;
        if (!btn) return;
        var m = btn.getAttribute('data-mode') || 'tour';
        if (btn.blur) btn.blur();
        SND.play('click');
        setMode(m);
      }, { signal: ac.signal });
      var tourNewBtn = root.querySelector('#mg-t-new');
      if (tourNewBtn) tourNewBtn.addEventListener('click', function () { if (tourNewBtn.blur) tourNewBtn.blur(); SND.play('click'); startTourRound(0); }, { signal: ac.signal });
      var restartBtn = root.querySelector('#mg-restart');
      if (restartBtn) restartBtn.addEventListener('click', guarded(function () { if (restartBtn.blur) restartBtn.blur(); SND.play('click'); startTourRound(0); }), { signal: ac.signal });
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

      startTourRound(0);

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
          confCanvas = null; confCtx = null;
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
      S.rec = patch.rec ? Object.assign({ money: START_MONEY, best: 0, w: 0, l: 0, tourBest: 0, tourChamp: 0 }, patch.rec) : S.rec;
      S.mode = patch.mode || 'free';
      if (patch.tour !== undefined) S.tour = patch.tour;
      else if (S.mode === 'free') { /* 자유 대전 테스트에서는 토너먼트 상태를 얹지 않는다 */ }
      S.overAction = patch.overAction || 'next';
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
      tourRounds: TOUR_ROUNDS,
      tourNames: TOUR_NAMES,
      startTourRound: startTourRound,
      setMode: setMode,
      tourCfg: tourCfg,
      spawnConfetti: spawnConfetti,
      confettiCount: function () { return ANIM.confetti.length; },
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
      faceData: function (id) { return hwFace(cardFromSpec(id)).toDataURL('image/png'); },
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
        var out = [];
        for (var gi = 0; gi < g.groups.length; gi++) {
          var grp = g.groups[gi];
          for (var k = 0; k < grp.cards.length; k++) {
            var cc = grp.cards[k];
            out.push({ id: cc.card.id, x: cc.x, y: cc.y, w: cc.w, h: cc.h, group: grp.key, g: gi });
          }
        }
        return out;
      },
      takenGroups: function (p) {
        var g = takenRowGeom(p);
        return {
          p: p, y: g.y, startX: g.startX, totalW: g.totalW, step: g.step, gap: g.gap, trayPadY: g.trayPadY,
          groups: g.groups.map(function (grp) {
            return {
              key: grp.key, label: grp.label, count: grp.count, badgeValue: grp.badgeValue, badgeText: grp.badgeText,
              x: grp.x, y: grp.y, w: grp.w, h: grp.h, badge: grp.badge, step: grp.step,
              cards: grp.cards.map(function (cc) { return { id: cc.card.id, x: cc.x, y: cc.y, w: cc.w, h: cc.h }; })
            };
          })
        };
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
