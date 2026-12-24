/* 동구 아케이드 — 게임 32: 🫧 동구 버블 팝
   (오리지널 아케이드 버블 액션 · 물방울 가두기 · 밟아 터뜨리기 · 방울 타고 오르기 · 연쇄 콤보 · 과일/보석 보너스 · 7스테이지 · 추격 몬스터)
   80~90년대 오락실풍의 둥글둥글하고 아기자기한 레트로 그래픽 (각진 도트 금지) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };

  /* ── 상수 ─────────────────────────────────────────── */
  var W = 480, H = 640;
  var WALL = 14, FLOOR_Y = 604, CEIL = 8;
  var BEST_KEY = 'best_bubblepop';
  var SAVE_KEY = 'save_bubblepop';
  var TAU = Math.PI * 2;
  var FONT = '"Jua","BM JUA","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';

  /* ── 주인공(뽀글이) 크기·피격 판정 ─────────────────
     그림 원본 높이 58 → 0.92배(약 53px)로 줄여 위 발판과 여백을 둔다.
     피격 판정은 몸통 + 머리 두 원으로 나눠, 위 칸으로 점프한 머리가
     몬스터에 닿아도 똑같이 생명이 깎이게 한다. */
  var P_SCALE = 0.92;
  var P_BODY_CY = 20;     /* 몸통 중심 높이 (발 기준) */
  var P_HEAD_CY = 39;     /* 머리 중심 높이 (발 기준) */
  var P_HURT_R = 12.5;    /* 몸통·머리 피격 반지름 */

  var STAGES = [
    {
      name: '딸기 우유 언덕', hurry: 42, startX: 70,
      sky: ['#fff1f7', '#ffd7ea', '#ffbddc'], hill1: '#ffd3e6', hill2: '#ffb8d6', sun: '#fff9cf',
      plat: '#ff86b6', platHi: '#ffd6e8', platEdge: '#c45288',
      floor: '#ff9cc6', floorHi: '#ffe3ef', floorEdge: '#c45288',
      wall: '#ff8ab8', wallHi: '#ffd0e4',
      plats: [[14, 505, 150], [316, 505, 150], [120, 410, 240], [14, 315, 130], [336, 315, 130], [150, 220, 180]],
      monsters: [['jelly', 90, 505], ['jelly', 390, 505], ['hop', 240, 410]]
    },
    {
      name: '레몬 푸딩 동산', hurry: 40, startX: 70,
      sky: ['#fffce9', '#fff2b8', '#ffe58c'], hill1: '#ffeaa2', hill2: '#ffd66a', sun: '#fffef2',
      plat: '#ffc247', platHi: '#fff1bd', platEdge: '#b87e0c',
      floor: '#ffd166', floorHi: '#fff7d4', floorEdge: '#b87e0c',
      wall: '#ffc95a', wallHi: '#fff0ba',
      plats: [[14, 510, 120], [180, 510, 120], [346, 510, 120], [80, 415, 140], [270, 415, 130], [14, 320, 110], [200, 320, 90], [356, 320, 110], [120, 228, 110], [270, 228, 100]],
      monsters: [['jelly', 60, 510], ['hop', 150, 415], ['zip', 405, 510], ['hop', 245, 320]]
    },
    {
      name: '민트 소다 동굴', hurry: 38, startX: 64,
      sky: ['#e9fcf8', '#c9f5ff', '#a8e9ff'], hill1: '#b9f1e6', hill2: '#8fe0e2', sun: '#ffffff',
      plat: '#4fd6c4', platHi: '#cbfff5', platEdge: '#1c8b84',
      floor: '#63dccb', floorHi: '#d8fff9', floorEdge: '#1c8b84',
      wall: '#57d8c8', wallHi: '#c9fff4',
      plats: [[14, 520, 100], [190, 520, 100], [366, 520, 100], [60, 425, 360], [14, 330, 120], [180, 330, 120], [346, 330, 120], [90, 235, 110], [280, 235, 110], [170, 145, 140]],
      monsters: [['jelly', 100, 425], ['hop', 330, 425], ['zip', 70, 330], ['spike', 240, 330], ['hop', 120, 235]]
    },
    {
      name: '보라 포도 밭', hurry: 40, startX: 70,
      sky: ['#f2e8ff', '#dcc8ff', '#c5a9ff'], hill1: '#d8beff', hill2: '#bb97ff', sun: '#fff4cc',
      plat: '#9b6bf0', platHi: '#decbff', platEdge: '#5a32a6',
      floor: '#a982f5', floorHi: '#e9ddff', floorEdge: '#5a32a6',
      wall: '#a67cf5', wallHi: '#e0d0ff',
      plats: [[14, 512, 140], [328, 512, 138], [90, 418, 100], [290, 418, 100], [14, 324, 200], [266, 324, 200], [110, 230, 120], [250, 230, 120], [190, 140, 100]],
      monsters: [['zip', 80, 512], ['jelly', 390, 512], ['hop', 140, 418], ['hop', 340, 418], ['spike', 100, 324], ['jelly', 380, 324], ['hop', 240, 140]]
    },
    {
      name: '하늘 구름 성', hurry: 38, startX: 70,
      sky: ['#e8f6ff', '#c9e8ff', '#aadbff'], hill1: '#d7edff', hill2: '#b4dbff', sun: '#fffce4',
      plat: '#5aaef2', platHi: '#d1ecff', platEdge: '#1e65a4',
      floor: '#79c0f7', floorHi: '#e5f5ff', floorEdge: '#1e65a4',
      wall: '#6cb8f5', wallHi: '#d0ecff',
      plats: [[14, 515, 120], [180, 515, 120], [346, 515, 120], [70, 420, 120], [290, 420, 120], [110, 325, 260], [14, 232, 120], [346, 232, 120], [140, 140, 200]],
      monsters: [['jelly', 70, 515], ['hop', 240, 515], ['zip', 400, 515], ['hop', 340, 420], ['spike', 200, 325], ['zip', 400, 232]]
    },
    {
      name: '복숭아 노을', hurry: 40, startX: 70,
      sky: ['#fff1e2', '#ffd3b2', '#ffb18a'], hill1: '#ffd0a0', hill2: '#ffb27c', sun: '#fff7c8',
      plat: '#ff8a5c', platHi: '#ffd8c4', platEdge: '#ad461d',
      floor: '#ffa070', floorHi: '#ffe6d4', floorEdge: '#ad461d',
      wall: '#ff9468', wallHi: '#ffd7c2',
      plats: [[14, 518, 150], [316, 518, 150], [110, 424, 100], [270, 424, 100], [14, 330, 130], [170, 330, 140], [336, 330, 130], [70, 236, 100], [310, 236, 100], [190, 144, 100]],
      monsters: [['zip', 80, 518], ['spike', 390, 518], ['hop', 140, 424], ['hop', 320, 424], ['jelly', 70, 330], ['zip', 235, 330], ['spike', 370, 330], ['hop', 240, 144]]
    },
    {
      name: '무지개 별나라', hurry: 36, startX: 64,
      sky: ['#e6e2ff', '#f7dbff', '#d1e9ff'], hill1: '#e7d3ff', hill2: '#c7d9ff', sun: '#fff7c2',
      plat: '#f06fb5', platHi: '#ffd6eb', platEdge: '#96306c',
      floor: '#b58cf5', floorHi: '#f0e5ff', floorEdge: '#5c38a6',
      wall: '#c27cf2', wallHi: '#ffd9f2',
      plats: [[14, 516, 110], [185, 516, 110], [356, 516, 110], [70, 422, 110], [300, 422, 110], [14, 328, 130], [170, 328, 140], [336, 328, 130], [80, 234, 90], [310, 234, 90], [170, 142, 140]],
      monsters: [['zip', 60, 516], ['jelly', 240, 516], ['hop', 410, 516], ['hop', 120, 422], ['spike', 355, 422], ['zip', 80, 328], ['hop', 235, 328], ['spike', 240, 142]]
    }
  ];

  var ITEMS = [
    { id: 'apple', name: '빨간 사과', pts: 500, col: '#ff4d67' },
    { id: 'peach', name: '복숭아', pts: 800, col: '#ff9e8a' },
    { id: 'grape', name: '포도 송이', pts: 1000, col: '#a06bf2' },
    { id: 'melon', name: '수박', pts: 1500, col: '#4fd06a' },
    { id: 'star', name: '별 보석', pts: 2000, col: '#ffd23d' },
    { id: 'ruby', name: '루비', pts: 3000, col: '#ff3f6e' },
    { id: 'diamond', name: '다이아', pts: 5000, col: '#4fd8ff' }
  ];
  var ITEM_POOL = [0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 4, 4, 5, 6];

  var M_DEF = {
    jelly: { r: 16, speed: 58, col: '#ff7fb0', colD: '#c94a80', belly: '#ffe0ec' },
    hop: { r: 15, speed: 42, col: '#ffcf4b', colD: '#c98a12', belly: '#fff3c4' },
    zip: { r: 15, speed: 100, col: '#5cb8ff', colD: '#2268b0', belly: '#d6efff' },
    spike: { r: 17, speed: 70, col: '#7fd96b', colD: '#3a8a3a', belly: '#dcffd0' }
  };

  /* ── 공용 헬퍼 ────────────────────────────────────── */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function randi(a, b) { return Math.floor(rand(a, b + 1)); }
  function rr(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
  function circle(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, TAU); }
  function ellipse(g, x, y, rx, ry, rot) { g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, TAU); }
  function rrTri(g, ax, ay, bx, by, cx, cy, r) {
    /* 둥근 삼각형 (꼭짓점 라운딩) */
    g.beginPath();
    var pts = [[ax, ay], [bx, by], [cx, cy]];
    for (var i = 0; i < 3; i++) {
      var p0 = pts[(i + 2) % 3], p1 = pts[i], p2 = pts[(i + 1) % 3];
      var v1x = p0[0] - p1[0], v1y = p0[1] - p1[1], v2x = p2[0] - p1[0], v2y = p2[1] - p1[1];
      var l1 = Math.hypot(v1x, v1y) || 1, l2 = Math.hypot(v2x, v2y) || 1;
      var q1x = p1[0] + v1x / l1 * r, q1y = p1[1] + v1y / l1 * r;
      var q2x = p1[0] + v2x / l2 * r, q2y = p1[1] + v2y / l2 * r;
      if (i === 0) g.moveTo(q1x, q1y); else g.lineTo(q1x, q1y);
      g.quadraticCurveTo(p1[0], p1[1], q2x, q2y);
    }
    g.closePath();
  }
  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  /* ── 전용 스타일 ──────────────────────────────────── */
  function injectStyle() {
    if (document.getElementById('bp-style')) return;
    var st = document.createElement('style');
    st.id = 'bp-style';
    st.textContent = [
      '.theme-bubblepop{background:radial-gradient(circle at 50% 38%,#fff3fa 0%,#ff9fd0 44%,#6f7ff0 100%)}',
      '.bp-root{width:100%;display:flex;flex-direction:column;align-items:center;gap:10px}',
      '.bp-stage-wrap{position:relative;width:100%;max-width:520px;aspect-ratio:480/640;border-radius:16px;overflow:hidden;border:4px solid #47265f;background:#ffe7f1;box-shadow:0 0 0 2px rgba(255,180,220,.55),0 14px 30px rgba(30,10,50,.45);touch-action:none}',
      '.bp-canvas{display:block;width:100%;height:100%;touch-action:none}',
      '.bp-stage-wrap .result-overlay{border-radius:12px;background:rgba(40,18,60,.9);box-shadow:inset 0 0 0 2px rgba(255,170,220,.5);padding:14px 12px}',
      '.bp-stage-wrap .ac-banner{left:50%;right:auto;top:28%;transform:translateX(-50%);width:max-content;max-width:92%;padding:7px 18px;border-radius:999px;background:rgba(46,18,72,.84);border:2px solid rgba(255,210,240,.55);box-shadow:0 4px 0 rgba(30,8,50,.45);color:#fff;text-shadow:none;font-family:' + FONT + ';font-size:clamp(17px,3.3vw,23px);line-height:1.3;letter-spacing:.01em;white-space:pre-line}',
      '.bp-stage-wrap .ac-banner.show{opacity:1}',
      '.bp-stage-wrap .ac-banner.boss{color:#ffd2de;border-color:#ff7d9c}',
      '.bp-stage-wrap .ac-banner.clear{color:#a8ffe0;border-color:#5ef0c0}',
      '.bp-stage-wrap .result-overlay h3{font-family:' + FONT + ';font-size:clamp(22px,3.6vw,30px);line-height:1.12;margin-bottom:5px;text-shadow:0 0 18px rgba(255,140,210,.8),0 3px 0 rgba(60,10,60,.6)}',
      '.bp-stage-wrap .result-overlay p{font-size:12.5px;margin-bottom:9px;line-height:1.5;color:#ffe6f6}',
      '.bp-stage-wrap .result-overlay .big{font-size:clamp(28px,5vw,36px);margin-bottom:6px;font-family:' + FONT + '}',
      '.bp-stage-wrap .result-overlay .btn{min-height:46px;font-size:14.5px;font-weight:900;border-radius:12px;padding:8px 18px}',
      '.bp-ovkeys{list-style:none;margin:2px 0 10px;padding:0;display:flex;flex-direction:column;gap:4px;font-size:11px;font-weight:800;color:#f3e2ff;line-height:1.5;text-align:left;word-break:keep-all}',
      '.bp-ovkeys b{display:inline-block;font-family:var(--mono,monospace);font-size:9.5px;font-weight:900;background:#fff2fb;border:1.5px solid #ff8fd0;border-bottom-width:2px;color:#3a1450;border-radius:5px;padding:0 4px;margin:0 1px}',
      '.bp-ovkeys[hidden]{display:none!important}',
      '.bp-controls{width:100%;max-width:520px;display:grid;grid-template-columns:1fr 1fr;gap:8px}',
      '.bp-pad{grid-column:1 / span 2;display:grid;grid-template-columns:1fr 1fr;gap:8px}',
      '.bp-btn{min-height:54px;padding:6px 8px;border-radius:14px;font-family:' + FONT + ';font-weight:900;font-size:15.5px;line-height:1.15;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;white-space:nowrap}',
      '.bp-arrow{font-size:23px}',
      '.bp-shoot{background:linear-gradient(180deg,#c6f5ff 0%,#5fd0f7 52%,#1f95dc 100%);border-color:#0e3b68;color:#062642;box-shadow:0 4px 0 #0e3b68}',
      '.bp-jump{min-height:54px}',
      '.bp-btn.down{transform:translateY(2px);filter:brightness(1.08);box-shadow:0 1px 0 #0e3b68}',
      '.bp-hint{margin:0;font-size:12px;color:#f0e6ff;text-align:center;line-height:1.65;max-width:520px;word-break:keep-all}',
      '.bp-hint kbd{display:inline-block;font-family:var(--mono,monospace);font-size:10.5px;font-weight:900;background:#fff2fb;border:1.5px solid #ff8fd0;border-bottom-width:2px;color:#3a1450;border-radius:5px;padding:0 4px}',
      /* ── PC 와이드: 게임판 왼쪽 + 슬림 조작 패널 오른쪽(248px 이하) ── */
      '@media (min-width:860px){',
      '  body.in-game .bp-root{display:grid!important;grid-template-columns:minmax(0,1fr) var(--aside-w,248px)!important;grid-template-rows:auto auto auto;gap:8px 10px!important;align-items:start;width:100%;max-width:none;margin:0}',
      '  body.in-game .bp-stage-wrap{grid-column:1;grid-row:1 / span 3;margin:0 auto;max-width:min(100%,calc((100dvh - 190px) * 0.75))}',
      '  body.in-game .bp-stage-wrap .result-overlay{padding:12px 10px}',
      '  body.in-game .bp-stage-wrap .result-overlay h3{font-size:23px}',
      '  body.in-game .bp-stage-wrap .result-overlay p{font-size:11.5px;margin-bottom:7px}',
      '  body.in-game .bp-ovkeys{font-size:10px;gap:3px;margin-bottom:8px}',
      '  body.in-game .bp-controls{grid-column:2;grid-row:1;max-width:none;width:100%;padding:8px 9px;background:rgba(9,15,45,.55);border:2px solid rgba(255,190,230,.34);border-radius:14px;gap:7px;box-shadow:inset 0 1px 0 rgba(255,220,245,.16)}',
      '  body.in-game .bp-btn{min-height:46px;font-size:13.5px;border-radius:12px}',
      '  body.in-game .bp-arrow{min-height:48px;font-size:21px}',
      '  body.in-game .bp-jump{min-height:50px}',
      '  body.in-game .bp-shoot{min-height:50px}',
      '  body.in-game .bp-hint{grid-column:2;grid-row:2;max-width:none;width:100%;text-align:left;font-size:11.5px;line-height:1.6;color:#f0e6ff;background:rgba(255,255,255,.06);border:1px dashed rgba(255,190,230,.42);border-radius:12px;padding:7px 9px}',
      '  body.in-game .bp-root > #game-guide.one-line{grid-column:2;grid-row:3;max-width:none;width:100%;margin:0;padding:7px 9px;justify-content:flex-start;text-align:left;font-size:11px;line-height:1.5}',
      '  body.in-game #game-view:has(.bp-root){--game-w:calc((100dvh - 190px) * 0.75 + var(--aside-w,248px) + 10px)!important}',
      '}',
      '@media (min-width:860px) and (max-height:620px){',
      '  body.in-game .bp-stage-wrap{max-width:min(100%,calc((100dvh - 150px) * 0.75))}',
      '}',
      /* ── 모바일(세로) ── */
      '@media (max-width:859px) and (orientation:portrait){',
      '  body.in-game .bp-stage-wrap{max-width:min(100%,calc((100dvh - 350px) * 0.75))}',
      '}',
      /* ── 큰 화면(전체화면·줌) ── */
      'body.game-zoomed .bp-stage-wrap,#game-view:fullscreen .bp-stage-wrap{max-width:min(100%,calc((100dvh - 118px) * 0.75))!important}',
      'body.game-zoomed .bp-hint,body.game-zoomed .bp-root > #game-guide.one-line,#game-view:fullscreen .bp-hint,#game-view:fullscreen .bp-root > #game-guide.one-line{display:none!important}',
      '@media (min-width:860px){',
      '  body.game-zoomed .bp-root,#game-view:fullscreen .bp-root{grid-template-columns:minmax(0,1fr) 190px!important;grid-template-rows:auto!important}',
      '  body.game-zoomed .bp-stage-wrap,#game-view:fullscreen .bp-stage-wrap{grid-row:1!important}',
      '  body.game-zoomed .bp-controls,#game-view:fullscreen .bp-controls{grid-row:1!important}',
      '}',
      '@media (max-width:859px) and (orientation:portrait){',
      '  body.game-zoomed .bp-stage-wrap,#game-view:fullscreen .bp-stage-wrap{max-width:min(100%,calc((100dvh - 320px) * 0.75))!important}',
      '}',
      /* ── 모바일 가로(폰을 눕힌 화면): 게임판 왼쪽 + 조작 패널 오른쪽 2단 ──
         세로용 높이 계산((100dvh - 350px) 등)이 가로에서는 0에 가까워져 게임판이
         쪼그라들고 발사·점프 버튼이 화면 밖으로 잘리던 문제 수정 */
      '@media (orientation:landscape) and (max-width:859px){',
      '  body.in-game .bp-root{display:grid!important;grid-template-columns:minmax(0,1fr) clamp(148px,26vw,210px)!important;grid-template-rows:auto auto auto!important;gap:6px 8px!important;align-items:start;width:100%;max-width:none;margin:0}',
      '  body.in-game .bp-stage-wrap{grid-column:1;grid-row:1 / span 3;margin:0 auto;max-width:min(100%,calc((100dvh - 150px) * 0.75))}',
      '  body.in-game .bp-controls{grid-column:2;grid-row:1;max-width:none;width:100%;padding:7px 8px;background:rgba(9,15,45,.55);border:2px solid rgba(255,190,230,.34);border-radius:13px;gap:6px}',
      '  body.in-game .bp-pad{gap:6px}',
      '  body.in-game .bp-btn{min-height:42px;font-size:13px;border-radius:11px}',
      '  body.in-game .bp-arrow{min-height:44px;font-size:20px}',
      '  body.in-game .bp-jump,body.in-game .bp-shoot{min-height:46px}',
      '  body.in-game .bp-hint{grid-column:2;grid-row:2;max-width:none;width:100%;text-align:left;font-size:10.5px;line-height:1.5;padding:6px 8px;background:rgba(255,255,255,.06);border:1px dashed rgba(255,190,230,.42);border-radius:11px}',
      '  body.in-game .bp-root > #game-guide.one-line{grid-column:2;grid-row:3;max-width:none;width:100%;margin:0;padding:6px 8px;justify-content:flex-start;text-align:left;font-size:10.5px;line-height:1.45}',
      /* 가로 큰 화면(전체화면·줌): 2단 유지 + 게임판을 남은 높이에 꽉 맞춘다 */
      '  body.game-zoomed .bp-root,body.fs-on #game-view .bp-root{grid-template-columns:minmax(0,1fr) clamp(148px,26vw,210px)!important;grid-template-rows:auto!important;gap:6px 8px!important}',
      '  body.game-zoomed .bp-controls,#game-view:fullscreen .bp-controls{grid-row:1!important}',
      '  body.game-zoomed .bp-stage-wrap,#game-view:fullscreen .bp-stage-wrap{grid-row:1 / span 3!important;max-width:min(100%,calc((100dvh - 92px) * 0.75))!important}',
      '  body.fs-on #game-view .game-shell > .game-head{display:none!important}',
      '  body.fs-on #game-view #game-mount .bp-hint{display:none!important}',
      '}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ── 등록 ─────────────────────────────────────────── */
  Arcade.register({
    id: 'bubblepop',
    title: '동구 버블 팝',
    emoji: '🫧',
    theme: 'bubblepop',
    tags: ['아케이드', '액션', '클래식'],
    desc: '동글동글 아기공룡 뽀글이가 비눗방울로 몬스터를 가두고 밟아서 연쇄 콤보! 방울을 타고 하늘로 올라 과일·보석 보너스를 모으고, 제한 시간이 지나면 나타나는 추격 몬스터를 피해 7개 스테이지를 클리어하세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    controls: '←→/AD 이동 · Space/↑/W/X 점프(길게 누르면 방울 타고 상승) · Z 물방울 발사 · ↓+점프 발판 아래로 · Esc 일시정지',
    mount: function (root) {
      injectStyle();
      return mountGame(root);
    }
  });

  /* ══════════════════════════════════════════════════ */
  function mountGame(root) {
    root.innerHTML =
      '<div class="game-shell">' +
        '<div class="game-head">' +
          '<div>' +
            '<h1>🫧 동구 버블 팝</h1>' +
            '<p class="sub">물방울로 몬스터를 가두고 밟아서 연쇄 콤보!</p>' +
          '</div>' +
          '<div class="hud">' +
            '<div class="pill hot"><span class="lbl">점수</span><span class="val" id="bp-score">0</span></div>' +
            '<div class="pill"><span class="lbl">최고</span><span class="val" id="bp-best">-</span></div>' +
            '<div class="pill"><span class="lbl">스테이지</span><span class="val" id="bp-stage">1/7</span></div>' +
            '<div class="pill"><span class="lbl">하트</span><span class="val bp-hearts" id="bp-lives">♥♥♥</span></div>' +
            '<div class="pill" id="bp-timepill"><span class="lbl" id="bp-timelbl">추격까지</span><span class="val" id="bp-time">42초</span></div>' +
          '</div>' +
        '</div>' +
        '<div class="bp-root">' +
          '<div class="bp-stage-wrap" id="bp-stagew">' +
            '<canvas class="bp-canvas" id="bp-canvas" role="img" aria-label="동구 버블 팝 게임 화면"></canvas>' +
            '<div class="ac-banner" id="bp-banner" aria-live="polite"></div>' +
            '<div class="result-overlay show" id="bp-overlay" role="dialog" aria-label="동구 버블 팝 시작">' +
              '<h3 id="bp-ovtitle">🫧 동구 버블 팝</h3>' +
              '<p id="bp-ovsub">방울로 몬스터를 가두고, 밟거나 터뜨려 연쇄 콤보!<br>추격 몬스터가 오기 전에 모두 물리치세요.</p>' +
              '<div class="new-record" id="bp-newrec" hidden>🏆 새 기록!</div>' +
              '<div class="big" id="bp-ovscore" hidden>0</div>' +
              '<ul class="bp-ovkeys" id="bp-ovkeys">' +
                '<li><b>← →</b> / <b>A D</b> 이동 · <b>Space</b>·<b>↑</b>·<b>X</b> 점프</li>' +
                '<li><b>Z</b> 물방울 발사 · <b>↓</b>+점프 로 발판 아래로 통과</li>' +
                '<li>가둔 방울 <b>위에서 점프 키를 길게</b> 누르면 타고 올라가요!</li>' +
              '</ul>' +
              '<p class="ov-resume-sum" id="bp-resumesum" hidden></p>' +
              '<div class="ov-actions" id="bp-ovactions"><button class="btn primary" type="button" id="bp-resumebtn" hidden>💾 이어하기</button><button class="btn primary" type="button" id="bp-startbtn">▶ 시작하기</button></div>' +
            '</div>' +
          '</div>' +
          '<div class="bp-controls">' +
            '<div class="bp-pad">' +
              '<button class="btn bp-btn bp-arrow" type="button" id="bp-left" aria-label="왼쪽 이동">◀</button>' +
              '<button class="btn bp-btn bp-arrow" type="button" id="bp-right" aria-label="오른쪽 이동">▶</button>' +
            '</div>' +
            '<button class="btn bp-btn bp-shoot" type="button" id="bp-shoot" aria-label="물방울 발사">🫧 발사</button>' +
            '<button class="btn primary bp-btn bp-jump" type="button" id="bp-jump" aria-label="점프">⤒ 점프</button>' +
          '</div>' +
          '<p class="bp-hint">PC: <kbd>←</kbd><kbd>→</kbd> 이동 · <kbd>Space</kbd>/<kbd>X</kbd> 점프(방울 위에서 길게 = 타고 오르기) · <kbd>Z</kbd> 물방울 · <kbd>↓</kbd>+점프 아래로 · <kbd>Esc</kbd> 일시정지</p>' +
        '</div>' +
      '</div>';

    var $ = function (id) { return root.querySelector('#' + id); };
    var canvas = $('bp-canvas');
    var ctx = canvas.getContext('2d');
    var stageWrap = $('bp-stagew');
    var overlay = $('bp-overlay');
    var ovTitle = $('bp-ovtitle');
    var ovSub = $('bp-ovsub');
    var ovScore = $('bp-ovscore');
    var ovNewRec = $('bp-newrec');
    var ovKeys = $('bp-ovkeys');
    var startBtn = $('bp-startbtn');
    var resumeBtn = $('bp-resumebtn');
    var resumeSum = $('bp-resumesum');
    var ovActions = $('bp-ovactions');
    var scoreEl = $('bp-score');
    var bestEl = $('bp-best');
    var stageEl = $('bp-stage');
    var livesEl = $('bp-lives');
    var timePill = $('bp-timepill');
    var timeLbl = $('bp-timelbl');
    var timeVal = $('bp-time');
    var bannerEl = $('bp-banner');
    var leftBtn = $('bp-left'), rightBtn = $('bp-right'), shootBtn = $('bp-shoot'), jumpBtn = $('bp-jump');

    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var ac = new AbortController();

    /* 표시 크기에 맞춰 캔버스 백버퍼 해상도를 조정한다.
       큰 화면(전체화면·가로 폰)에서 게임판이 커져도 물방울·스프라이트가
       흐리지 않고 또렷하게 보이게 한다. 좌표계는 항상 480×640 그대로다. */
    function fitCanvas() {
      var cr = canvas.getBoundingClientRect();
      var dw = Math.round((cr.width > 4 ? cr.width : W) * dpr);
      var dh = Math.round((cr.height > 4 ? cr.height : H) * dpr);
      if (dw > 1440) { dh = Math.round(dh * 1440 / dw); dw = 1440; }
      if (dh > 1920) { dw = Math.round(dw * 1920 / dh); dh = 1920; }
      dw = Math.max(240, dw); dh = Math.max(320, dh);
      if (canvas.width !== dw || canvas.height !== dh) {
        canvas.width = dw; canvas.height = dh;
      }
      ctx.setTransform(dw / W, 0, 0, dh / H, 0, 0);
    }
    fitCanvas();
    var ro = null;
    if (window.ResizeObserver) {
      ro = new ResizeObserver(function () { fitCanvas(); });
      try { ro.observe(stageWrap); } catch (e0) { ro = null; }
    }
    window.addEventListener('resize', function () { fitCanvas(); }, { signal: ac.signal });

    /* ── 상태 ─────────────────────────────────────── */
    var G = {
      state: 'ready',          // ready | playing | clear | over
      win: false,
      stageIdx: 0,
      stage: null,
      plats: [],
      monsters: [],
      bubbles: [],
      items: [],
      particles: [],
      texts: [],
      chaserOn: false,
      chaser: null,
      stageTime: 0,
      score: 0,
      lives: 3,
      chain: 0,
      chainTimer: 0,
      shootCd: 0,
      clearT: 0,
      ambT: 0,
      bannerT: 0,
      hurtFlash: 0,
      invulnT: 0,
      timeWarned: false,
      best: null,
      startBest: null,
      newRec: false,
      player: null,
      keys: { left: false, right: false, down: false, jumpHeld: false },
      jumpQueued: false,
      shootQueued: false,
      hudCache: {},
      lastTs: 0,
      rafId: 0,
      destroyed: false
    };

    var storedBest = Arcade.storage.get(BEST_KEY, null);
    G.best = (storedBest === null || storedBest === undefined) ? null : Number(storedBest);
    G.startBest = G.best;

    function newPlayer(x) {
      return {
        px: x, py: FLOOR_Y, prevPy: FLOOR_Y, vx: 0, vy: 0, dir: 1,
        grounded: true, ground: null, riding: null,
        invuln: 1.2, shootAnim: 0, walkT: 0, jumpBuf: 0, dropT: 0,
        blinkT: 0, squash: 0, knockT: 0
      };
    }

    /* ── HUD ──────────────────────────────────────── */
    function setHudText(el, key, val) {
      if (G.hudCache[key] === val) return;
      G.hudCache[key] = val;
      el.textContent = val;
    }
    function syncHud() {
      setHudText(scoreEl, 'score', Arcade.fmtNumber(G.score));
      setHudText(bestEl, 'best', G.best === null ? '-' : Arcade.fmtNumber(G.best) + '점');
      setHudText(stageEl, 'stage', Math.min(G.stageIdx + 1, STAGES.length) + '/' + STAGES.length);
      var h = '';
      for (var i = 0; i < Math.max(0, G.lives); i++) h += '♥';
      setHudText(livesEl, 'lives', h || '-');
      var lbl, val, warn = false;
      if (G.chaserOn) {
        lbl = '추격 몬스터'; val = '등장!'; warn = true;
      } else {
        var remain = G.stage ? Math.max(0, G.stage.hurry - G.stageTime) : 0;
        lbl = '추격까지'; val = Math.ceil(remain) + '초';
        warn = remain <= 10;
      }
      setHudText(timeLbl, 'timelbl', lbl);
      setHudText(timeVal, 'timeval', val);
      if (G.hudCache.tcolor !== (warn ? '1' : '0')) {
        G.hudCache.tcolor = warn ? '1' : '0';
        timeVal.style.color = warn ? '#dc2626' : '';
      }
      if (G.hudCache.tpill !== (warn ? '1' : '0')) {
        G.hudCache.tpill = warn ? '1' : '0';
        timePill.classList.toggle('hot', warn);
      }
    }

    function showBanner(text, ms, cls) {
      bannerEl.textContent = text;
      bannerEl.className = 'ac-banner show' + (cls ? ' ' + cls : '');
      G.bannerT = (ms || 1300) / 1000;
      /* 배너가 두 줄일 수 있게 줄바꿈 허용 */
      bannerEl.style.whiteSpace = 'pre-line';
      bannerEl.style.fontFamily = FONT;
      bannerEl.style.fontSize = '';
    }
    function hideBanner() {
      bannerEl.className = 'ac-banner';
    }

    function overlayShow(title, sub, scoreShown, btnText, showKeys) {
      ovTitle.textContent = title;
      ovSub.innerHTML = sub;
      ovKeys.hidden = !showKeys;
      if (scoreShown === null) {
        ovScore.hidden = true;
      } else {
        ovScore.hidden = false;
        ovScore.textContent = Arcade.fmtNumber(scoreShown) + '점';
      }
      var isNew = G.newRec && scoreShown !== null;
      ovNewRec.hidden = !isNew;
      ovNewRec.textContent = '🏆 새 기록!';
      /* 결과(게임 오버·올클리어) 오버레이에서는 이어하기 버튼을 보이지 않는다 */
      if (resumeBtn) resumeBtn.hidden = true;
      if (resumeSum) { resumeSum.hidden = true; resumeSum.textContent = ''; }
      if (ovActions) ovActions.classList.remove('has-resume');
      startBtn.classList.add('primary');
      startBtn.textContent = btnText;
      overlay.classList.add('show');
    }
    function overlayHide() { overlay.classList.remove('show'); }

    /* ── 진행 저장 · 이어하기 ─────────────────────────
       나가기 전에 저장한 진행을 타이틀 화면의 '이어하기'로 그대로 복원한다.
       최고 점수(BEST_KEY)와는 별도 키(SAVE_KEY)에 저장한다. */
    function clearSave() { Arcade.storage.remove(SAVE_KEY); }
    function savedSnapshot() {
      var sv = Arcade.storage.get(SAVE_KEY, null);
      return (sv && typeof sv === 'object' && sv.stage !== undefined) ? sv : null;
    }
    function getSaveState() {
      var p = G.player;
      if (!p) return null;
      if (G.state === 'clear') {
        /* 스테이지 클리어 연출 중이면 다음 스테이지 시작 지점으로 저장한다 */
        if (G.stageIdx + 1 >= STAGES.length) return null;
        var ns = G.stageIdx + 1;
        return {
          v: 1, freshStage: true, savedAt: Date.now(), stage: ns, score: G.score, lives: G.lives,
          stageTime: 0, chain: 0, chainTimer: 0, chaserOn: false, chaser: null,
          player: { x: STAGES[ns].startX || 70, y: FLOOR_Y, vx: 0, vy: 0, dir: 1, invuln: 1.2 },
          monsters: [], bubbles: [], items: []
        };
      }
      return {
        v: 1, savedAt: Date.now(), stage: G.stageIdx, score: G.score, lives: G.lives, stageTime: G.stageTime,
        chain: G.chain, chainTimer: G.chainTimer, chaserOn: !!G.chaserOn,
        chaser: G.chaser ? { x: G.chaser.x, y: G.chaser.y, t: G.chaser.t } : null,
        player: { x: p.px, y: p.py, vx: p.vx, vy: p.vy, dir: p.dir, invuln: Math.max(0.8, p.invuln) },
        monsters: G.monsters.map(function (m) {
          return { type: m.type, x: m.x, y: m.y, vy: m.vy, dir: m.dir, onGround: !!m.onGround, hopT: m.hopT, trapped: !!m.trapped };
        }),
        bubbles: G.bubbles.map(function (b) {
          return {
            x: b.x, y: b.y, vx: b.vx, vy: b.vy, r: b.r, age: b.age, life: b.life, trapped: !!b.trapped,
            burstT: b.burstT, wob: b.wob, mIdx: (b.monster ? G.monsters.indexOf(b.monster) : -1)
          };
        }),
        items: G.items.map(function (it) {
          return { type: it.type.id, x: it.x, y: it.y, vx: it.vx, vy: it.vy, bounces: it.bounces, landed: !!it.landed, life: it.life, anim: it.anim };
        })
      };
    }
    function saveSummary(sv) {
      if (!sv) return '';
      var st = Math.min(Math.max((Number(sv.stage) | 0) + 1, 1), STAGES.length);
      var out = '스테이지 ' + st + '/' + STAGES.length;
      if (sv.lives != null && !sv.freshStage) out += ' · ♥' + sv.lives;
      out += ' · ' + Arcade.fmtNumber(Number(sv.score) || 0) + '점';
      if (sv.chaserOn && !sv.freshStage) out += ' · 추격 등장';
      return out;
    }
    function loadSaveState(sv) {
      if (!sv || typeof sv !== 'object') return false;
      var si = clamp(Number(sv.stage) | 0, 0, STAGES.length - 1);
      G.score = Number(sv.score) || 0;
      G.lives = Math.max(1, Number(sv.lives) || 3);
      G.win = false;
      G.newRec = false;
      G.best = G.startBest;
      loadStage(si);
      if (!sv.freshStage) {
        G.stageTime = Math.max(0, Number(sv.stageTime) || 0);
        G.chain = Number(sv.chain) || 0;
        G.chainTimer = Number(sv.chainTimer) || 0;
        var ms = Array.isArray(sv.monsters) ? sv.monsters : [];
        G.monsters = [];
        for (var i = 0; i < ms.length; i++) {
          var s = ms[i], def = M_DEF[s.type] || M_DEF.jelly;
          G.monsters.push({
            type: M_DEF[s.type] ? s.type : 'jelly', x: Number(s.x) || 70, y: Number(s.y) || FLOOR_Y,
            vx: 0, vy: Number(s.vy) || 0, dir: s.dir < 0 ? -1 : 1, r: def.r, speed: def.speed,
            onGround: s.onGround !== false, hopT: Number(s.hopT) || 0.8, anim: 0,
            trapped: false, bubble: null, dead: false, hitT: 0
          });
        }
        G.bubbles = [];
        var bs = Array.isArray(sv.bubbles) ? sv.bubbles : [];
        for (var j = 0; j < bs.length; j++) {
          var sb = bs[j];
          var nb = {
            x: Number(sb.x) || 0, y: Number(sb.y) || 0, vx: Number(sb.vx) || 0, vy: Number(sb.vy) || 0,
            r: Number(sb.r) || 18, age: Number(sb.age) || 0, life: Number(sb.life) || 5.2,
            trapped: false, monster: null, burstT: Number(sb.burstT) || 0, rideT: 0, riding: false,
            dead: false, wob: Number(sb.wob) || 0
          };
          G.bubbles.push(nb);
          var mi = Number(sb.mIdx);
          if (sb.trapped && mi >= 0 && mi < G.monsters.length && G.monsters[mi] && !G.monsters[mi].trapped) {
            nb.trapped = true;
            nb.monster = G.monsters[mi];
            nb.burstT = Number(sb.burstT) || 6.6;
            G.monsters[mi].trapped = true;
            G.monsters[mi].bubble = nb;
          }
        }
        G.items = [];
        var its = Array.isArray(sv.items) ? sv.items : [];
        for (var k = 0; k < its.length; k++) {
          var si2 = its[k], itype = null;
          for (var t = 0; t < ITEMS.length; t++) if (ITEMS[t].id === si2.type) { itype = ITEMS[t]; break; }
          if (!itype) continue;
          G.items.push({
            type: itype, x: Number(si2.x) || 0, y: Number(si2.y) || 0, vx: Number(si2.vx) || 0, vy: Number(si2.vy) || 0,
            bounces: Number(si2.bounces) || 0, landed: !!si2.landed, life: Math.max(1, Number(si2.life) || 6), maxLife: 9.5,
            dead: false, anim: Number(si2.anim) || 0
          });
        }
        G.particles = [];
        G.texts = [];
        G.chaserOn = !!sv.chaserOn;
        G.chaser = G.chaserOn ? { x: (sv.chaser && Number(sv.chaser.x)) || W / 2, y: (sv.chaser && Number(sv.chaser.y)) || 44, t: (sv.chaser && Number(sv.chaser.t)) || 0, bob: 0 } : null;
        var pl = sv.player || {};
        var p = G.player;
        p.px = clamp(Number(pl.x) || (G.stage.startX || 70), WALL + 14, W - WALL - 14);
        p.py = Math.min(FLOOR_Y, Number(pl.y) || FLOOR_Y);
        p.prevPy = p.py;
        p.vx = 0; p.vy = 0;
        p.dir = pl.dir < 0 ? -1 : 1;
        p.grounded = false; p.ground = null; p.riding = null;
        p.invuln = Math.max(0.8, Number(pl.invuln) || 1.0);
        p.knockT = 0; p.dropT = 0; p.jumpBuf = 0; p.shootAnim = 0; p.walkT = 0; p.squash = 0;
        G.clearT = 0;
      }
      G.state = 'playing';
      overlayHide();
      showBanner('💾 이어서 계속! · STAGE ' + (si + 1) + ' · ' + G.stage.name, 1500, '');
      syncHud();
      return true;
    }
    function updateTitleResumeUi() {
      var sv = savedSnapshot();
      var ok = !!sv;
      if (resumeBtn) resumeBtn.hidden = !ok;
      if (resumeSum) { resumeSum.hidden = !ok; resumeSum.textContent = ok ? '저장된 진행 · ' + saveSummary(sv) : ''; }
      if (ovActions) ovActions.classList.toggle('has-resume', ok);
      if (ok) { startBtn.textContent = '🔄 처음부터'; startBtn.classList.remove('primary'); }
      else { startBtn.textContent = '▶ 시작하기'; startBtn.classList.add('primary'); }
    }

    function saveBest() {
      if (G.best === null || G.score > G.best) {
        G.best = G.score;
        G.newRec = G.score > 0;
        Arcade.storage.set(BEST_KEY, G.best);
      } else {
        G.newRec = false;
      }
    }

    /* ── 스테이지 로드 ────────────────────────────── */
    function loadStage(i) {
      G.stageIdx = i;
      var s = STAGES[i];
      G.stage = s;
      G.plats = s.plats.map(function (p, idx) { return { x: p[0], y: p[1], w: p[2], h: 16, idx: idx }; });
      G.monsters = s.monsters.map(function (m) {
        var def = M_DEF[m[0]];
        return {
          type: m[0], x: m[1], y: m[2], vy: 0, dir: (Math.random() < 0.5 ? -1 : 1),
          r: def.r, speed: def.speed, onGround: true, hopT: rand(0.5, 1.3), anim: rand(0, 6),
          trapped: false, bubble: null, dead: false, hitT: 0
        };
      });
      G.bubbles = [];
      G.items = [];
      G.particles = [];
      G.texts = [];
      G.chaserOn = false;
      G.chaser = null;
      G.stageTime = 0;
      G.chain = 0;
      G.chainTimer = 0;
      G.shootCd = 0;
      G.clearT = 0;
      G.timeWarned = false;
      G.hurtFlash = 0;
      G.player = newPlayer(s.startX || 70);
      G.keys.left = G.keys.right = G.keys.down = G.keys.jumpHeld = false;
      G.jumpQueued = false;
      G.shootQueued = false;
      G.state = 'playing';
      overlayHide();
      showBanner('STAGE ' + (i + 1) + ' · ' + s.name, 1500, '');
      SND.play('start');
      syncHud();
    }

    function startGame() {
      clearSave();
      G.score = 0;
      G.lives = 3;
      G.win = false;
      G.newRec = false;
      G.best = G.startBest;
      loadStage(0);
    }

    /* ── 점수 · 효과 ──────────────────────────────── */
    function addScore(n) { G.score += n; syncHud(); }

    function floatText(x, y, text, col, size) {
      G.texts.push({ x: x, y: y, text: text, col: col || '#fff', life: 0.95, max: 0.95, size: size || 17 });
    }
    function spawnParticles(x, y, col, n, spd) {
      for (var i = 0; i < n; i++) {
        var a = rand(0, TAU), sp = rand(0.35, 1) * (spd || 150);
        G.particles.push({
          x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
          life: rand(0.35, 0.7), max: 0.7, col: col, size: rand(2.2, 5), grav: 380, star: Math.random() < 0.28
        });
      }
    }
    function spawnPopFx(x, y, col, n) {
      /* 둥근 물방울 터짐 링 */
      G.particles.push({ ring: true, x: x, y: y, r: 8, vr: 110, life: 0.32, max: 0.32, col: col || '#bff0ff', size: 0 });
      spawnParticles(x, y, col || '#aee9ff', n, 170);
      for (var i = 0; i < 4; i++) {
        var a = rand(0, TAU), sp = rand(40, 120);
        G.particles.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, life: 0.55, max: 0.55, col: '#ffffff', size: rand(2.5, 4.5), grav: 520, star: false });
      }
    }

    /* ── 충돌 헬퍼 ────────────────────────────────── */
    function surfaceUnder(prevFeet, feet, x, pad) {
      /* prevFeet→feet 사이에 x 위치에서 착지할 가장 높은(작은 y) 표면 */
      var land = null;
      for (var i = 0; i < G.plats.length; i++) {
        var p = G.plats[i];
        if (prevFeet <= p.y + 1.5 && feet >= p.y && x >= p.x - (pad || 4) && x <= p.x + p.w + (pad || 4)) {
          if (!land || p.y < land.y) land = p;
        }
      }
      if (feet >= FLOOR_Y && prevFeet <= FLOOR_Y + 1.5) {
        if (!land || FLOOR_Y < land.y) land = { y: FLOOR_Y, floor: true };
      }
      return land;
    }
    function supportAt(x, feetY) {
      if (feetY >= FLOOR_Y - 0.6) return true;
      for (var i = 0; i < G.plats.length; i++) {
        var p = G.plats[i];
        if (Math.abs(feetY - p.y) < 1.6 && x >= p.x - 4 && x <= p.x + p.w + 4) return true;
      }
      return false;
    }

    /* ── 방울 ─────────────────────────────────────── */
    function bubblesAlive() {
      var n = 0;
      for (var i = 0; i < G.bubbles.length; i++) if (!G.bubbles[i].dead) n++;
      return n;
    }

    function spawnBubble() {
      var p = G.player;
      var b = {
        x: p.px + p.dir * 15, y: p.py - 23, vx: p.dir * 440, vy: -12, r: 18,
        age: 0, life: 5.2, trapped: false, monster: null, burstT: 0, rideT: 0,
        riding: false, dead: false, wob: rand(0, 6)
      };
      G.bubbles.push(b);
      p.shootAnim = 0.24;
      G.shootCd = 0.3;
      SND.play('plasma');
    }

    function captureMonster(b, m) {
      if (m.dead || m.trapped || b.dead || b.trapped) return;
      b.trapped = true;
      b.monster = m;
      b.burstT = 6.6;
      b.vx *= 0.42;
      b.vy = -30;
      m.trapped = true;
      m.bubble = b;
      m.vx = 0;
      spawnParticles(b.x, b.y, '#d8f6ff', 6, 110);
      SND.play('capture');
    }

    function releaseMonster(b) {
      var m = b.monster;
      if (!m) return;
      b.monster = null;
      if (m.dead) return;
      m.trapped = false;
      m.bubble = null;
      m.x = clamp(b.x, WALL + m.r + 2, W - WALL - m.r - 2);
      m.y = b.y + 12;
      m.vy = -80;
      m.dir = (G.player.px >= m.x) ? 1 : -1;
      m.dir = -m.dir;
      m.onGround = false;
      m.hitT = 0.4;
    }

    function pickItem() {
      var idx = ITEM_POOL[randi(0, ITEM_POOL.length - 1)];
      return ITEMS[idx];
    }

    function popBubble(b, byTouch) {
      if (b.dead) return;
      b.dead = true;
      var p = G.player;
      if (p && p.riding === b) p.riding = null;
      if (b.trapped && b.monster && !b.monster.dead) {
        var m = b.monster;
        m.dead = true;
        b.monster = null;
        /* 연쇄 콤보 */
        if (G.chainTimer > 0) G.chain++; else G.chain = 1;
        G.chainTimer = 2.6;
        var mult = Math.pow(2, Math.min(G.chain - 1, 5));
        var pts = 200 * mult;
        addScore(pts);
        floatText(b.x, b.y - 10, '+' + Arcade.fmtNumber(pts), G.chain > 1 ? '#ffe27a' : '#ffffff', G.chain > 1 ? 20 : 17);
        if (G.chain >= 2) {
          showBanner('콤보 ×' + G.chain + '!', 900, 'clear');
          SND.play('combo');
          floatText(b.x, b.y - 34, '×' + G.chain + ' 콤보', '#9ff7ff', 16);
        } else {
          SND.play('special');
        }
        spawnPopFx(b.x, b.y, '#aee9ff', 12);
        /* 과일·보석 드랍 */
        var it = pickItem();
        G.items.push({
          type: it, x: b.x, y: b.y, vx: rand(-70, 70), vy: -190, bounces: 0,
          landed: false, life: 9.5, maxLife: 9.5, dead: false, anim: rand(0, 6)
        });
        SND.play('drop');
        /* 몬스터 배열 정리 */
        var idx = G.monsters.indexOf(m);
        if (idx >= 0) G.monsters.splice(idx, 1);
      } else {
        spawnPopFx(b.x, b.y, '#c8f2ff', 5);
        SND.play('bounce');
      }
    }

    /* ── 플레이어 피격 ────────────────────────────── */
    function hitPlayer(srcX) {
      var p = G.player;
      if (G.state !== 'playing' || p.invuln > 0) return;
      G.lives--;
      p.invuln = 1.9;
      G.hurtFlash = 0.35;
      p.riding = null;
      p.vy = -300;
      p.vx = (p.px >= srcX ? 1 : -1) * 200;
      p.grounded = false;
      p.ground = null;
      p.knockT = 0.22;
      SND.play('hurt');
      syncHud();
      if (G.lives <= 0) gameOver();
    }

    function gameOver() {
      G.state = 'over';
      G.win = false;
      clearSave();
      saveBest();
      syncHud();
      overlayShow('GAME OVER 💔', '스테이지 ' + (G.stageIdx + 1) + '에서 쓰러졌어요.<br>다음엔 더 높은 콤보에 도전해 보세요!', G.score, '🔄 다시 도전', true);
      SND.play('gameover');
    }

    function stageClear() {
      if (G.state !== 'playing') return;
      G.state = 'clear';
      G.clearT = 2.0;
      G.chaserOn = false;
      G.chaser = null;
      var p = G.player;
      p.riding = null;
      /* 남은 과일·보석 자동 획득 */
      for (var i = 0; i < G.items.length; i++) {
        var it = G.items[i];
        if (it.dead) continue;
        it.dead = true;
        addScore(it.type.pts);
        floatText(it.x, it.y - 12, '+' + Arcade.fmtNumber(it.type.pts), '#ffe27a', 16);
      }
      G.bubbles = [];
      var bonus = 500 + (G.stageIdx + 1) * 150;
      addScore(bonus);
      floatText(p.px, p.py - 70, '클리어 보너스 +' + bonus, '#9ff7ff', 17);
      showBanner('STAGE ' + (G.stageIdx + 1) + ' CLEAR! ✨\n보너스 +' + bonus, 1700, 'clear');
      SND.play('clear');
      spawnParticles(p.px, p.py - 30, '#ffe27a', 18, 220);
      syncHud();
    }

    function winGame() {
      G.state = 'over';
      G.win = true;
      clearSave();
      saveBest();
      syncHud();
      overlayShow('🎉 ALL CLEAR!', '7개 스테이지 완주! 버블 마스터 뽀글이! 🎊<br>최고 점수에 다시 도전해 보세요.', G.score, '🔄 다시 도전', true);
      SND.play('win');
    }

    /* ── 업데이트 ─────────────────────────────────── */
    function update(dt) {
      var p = G.player;
      if (G.bannerT > 0) { G.bannerT -= dt; if (G.bannerT <= 0) hideBanner(); }
      if (G.hurtFlash > 0) G.hurtFlash -= dt;
      if (G.chainTimer > 0) { G.chainTimer -= dt; if (G.chainTimer <= 0) G.chain = 0; }
      if (G.shootCd > 0) G.shootCd -= dt;
      if (p.invuln > 0) p.invuln -= dt;
      if (p.shootAnim > 0) p.shootAnim -= dt;
      if (p.dropT > 0) p.dropT -= dt;
      if (p.jumpBuf > 0) p.jumpBuf -= dt;
      if (p.knockT > 0) p.knockT -= dt;
      if (p.squash > 0) p.squash -= dt;
      p.blinkT -= dt;
      G.stageTime += dt;

      updatePlayer(dt);
      updateBubbles(dt);
      updateMonsters(dt);
      updateItems(dt);
      updateChaser(dt);
      collide(dt);
      updateFx(dt);

      /* 추격 몬스터 등장 */
      if (!G.chaserOn && G.stage && G.stageTime >= G.stage.hurry) {
        G.chaserOn = true;
        G.chaser = { x: W / 2, y: 44, t: 0, bob: 0 };
        showBanner('⏰ 서둘러! 추격 몬스터 등장!', 1700, 'boss');
        SND.play('alert');
        SND.play('wave');
      }
      /* 시간 경고 틱 */
      if (!G.chaserOn && G.stage) {
        var remain = G.stage.hurry - G.stageTime;
        var sec = Math.ceil(remain);
        if (remain <= 10 && sec !== G.lastTickSec && sec > 0) {
          G.lastTickSec = sec;
          SND.play('tick');
        }
      }
      syncHud();

      /* 클리어 판정 */
      if (G.monsters.length === 0) stageClear();
    }

    function updatePlayer(dt) {
      var p = G.player, keys = G.keys;

      /* 방울 타기 */
      if (p.riding) {
        var b = p.riding;
        if (b.dead) { p.riding = null; p.grounded = false; return; }
        p.px = b.x;
        p.py = b.y - b.r;
        p.vx = 0; p.vy = 0;
        p.grounded = false; p.ground = null;
        b.rideT += dt;
        var rising = keys.jumpHeld && b.rideT < 1.6 && (b.y - b.r > 14);
        if (rising) {
          b.vy = -112;
          b.vx *= Math.pow(0.02, dt);
          if (Math.random() < dt * 14) {
            G.particles.push({ x: b.x + rand(-10, 10), y: b.y + b.r * 0.6, vx: rand(-14, 14), vy: rand(20, 50), life: 0.4, max: 0.4, col: '#ffffff', size: rand(2, 4), grav: 0, star: true });
          }
        } else {
          b.vy = 0;
        }
        if (!keys.jumpHeld || b.rideT >= 1.6 || !rising) {
          /* 놓으면 방울이 터지며 위로 폴짝! */
          p.riding = null;
          p.vy = -380;
          p.vx = 0;
          p.grounded = false; p.ground = null;
          if (!b.dead) popBubble(b, true);
          SND.play('jump');
        }
        return;
      }

      /* 좌우 이동 */
      var mv = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      if (p.knockT > 0) {
        p.vx *= Math.pow(0.05, dt);
      } else {
        p.vx = mv * 192;
      }
      if (mv !== 0 && p.knockT <= 0) { p.dir = mv; p.walkT += dt; } else { p.walkT = 0; }

      /* 점프 입력 */
      if (G.jumpQueued) {
        G.jumpQueued = false;
        if (p.grounded) {
          if (keys.down && p.ground) {
            /* ↓+점프: 발판 아래로 통과 */
            p.dropT = 0.24;
            p.py += 4;
            p.grounded = false;
            p.ground = null;
            SND.play('drop');
          } else {
            doJump(p);
          }
        } else {
          p.jumpBuf = 0.1;
        }
      }
      if (p.grounded && p.jumpBuf > 0) {
        p.jumpBuf = 0;
        doJump(p);
      }

      /* 물방울 발사 */
      if (G.shootQueued) {
        G.shootQueued = false;
        if (G.shootCd <= 0 && bubblesAlive() < 4) spawnBubble();
      }

      /* 지지 확인 */
      if (p.grounded && p.ground) {
        if (p.px < p.ground.x - 4 || p.px > p.ground.x + p.ground.w + 4) {
          p.grounded = false; p.ground = null;
        }
      }

      var prevFeet = p.py;
      p.prevPy = prevFeet;

      if (p.grounded) {
        p.vy = 0;
        p.py = p.ground ? p.ground.y : FLOOR_Y;
        p.px += p.vx * dt;
      } else {
        p.vy = Math.min(920, p.vy + 1500 * dt);
        if (!keys.jumpHeld && p.vy < -235 && p.knockT <= 0) p.vy = -235;
        p.px += p.vx * dt;
        p.py += p.vy * dt;
        if (p.vy >= 0) {
          var land = null;
          if (p.dropT <= 0) land = surfaceUnder(prevFeet, p.py, p.px, 5);
          else {
            /* 통과 중에는 바닥만 */
            if (p.py >= FLOOR_Y) land = { y: FLOOR_Y, floor: true };
          }
          if (land) {
            p.py = land.y;
            if (p.vy > 460) SND.play('drop');
            p.vy = 0;
            p.grounded = true;
            p.ground = land.floor ? null : land;
            p.squash = 0.12;
            if (p.jumpBuf > 0) { p.jumpBuf = 0; doJump(p); }
          }
        }
      }
      p.px = clamp(p.px, WALL + 14, W - WALL - 14);

      if (p.blinkT <= 0) p.blinkT = rand(1.6, 4.2);
    }

    function doJump(p) {
      p.vy = -565;
      p.grounded = false;
      p.ground = null;
      p.squash = -0.14;
      SND.play('jump');
    }

    function updateBubbles(dt) {
      for (var i = 0; i < G.bubbles.length; i++) {
        var b = G.bubbles[i];
        if (b.dead) continue;
        b.age += dt;
        b.wob += dt;
        if (G.player.riding === b) {
          b.x = clamp(b.x, WALL + b.r, W - WALL - b.r);
          b.y = Math.max(14 + b.r, b.y + b.vy * dt);
          if (b.trapped) b.burstT = Math.max(b.burstT, 2.0);
          continue;
        }
        var damp = b.trapped ? 1.5 : 2.6;
        b.vx += (0 - b.vx) * Math.min(1, dt * damp);
        var floatV = b.trapped ? -30 : -24;
        b.vy += (floatV - b.vy) * Math.min(1, dt * 2.2);
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.x - b.r < WALL) { b.x = WALL + b.r; b.vx = Math.abs(b.vx) * 0.86; SND.play('bounce'); }
        if (b.x + b.r > W - WALL) { b.x = W - WALL - b.r; b.vx = -Math.abs(b.vx) * 0.86; SND.play('bounce'); }
        if (b.y - b.r < CEIL) { b.y = CEIL + b.r; b.vy = Math.abs(b.vy) * 0.4; }
        if (b.y + b.r > FLOOR_Y - 1) { b.y = FLOOR_Y - 1 - b.r; b.vy = -24; }
        if (b.trapped) {
          b.burstT -= dt;
          if (b.burstT <= 0) {
            releaseMonster(b);
            b.dead = true;
            spawnPopFx(b.x, b.y, '#d0b0ff', 8);
            SND.play('swapbad');
          }
        } else if (b.age > b.life) {
          b.dead = true;
          spawnPopFx(b.x, b.y, '#c8f2ff', 5);
        }
      }
      /* 정리 */
      for (var j = G.bubbles.length - 1; j >= 0; j--) if (G.bubbles[j].dead) G.bubbles.splice(j, 1);
    }

    function updateMonsters(dt) {
      for (var i = 0; i < G.monsters.length; i++) {
        var m = G.monsters[i];
        if (m.dead || m.trapped) continue;
        m.anim += dt;
        if (m.hitT > 0) m.hitT -= dt;
        /* hop 몬스터 점프 */
        if (m.type === 'hop') {
          m.hopT -= dt;
          if (m.onGround && m.hopT <= 0) {
            m.vy = -385;
            m.onGround = false;
            m.hopT = rand(0.95, 1.5);
          }
        }
        /* 방향 전환: 벽·발판 끝 */
        if (m.onGround) {
          var nx = m.x + m.dir * (m.r + 5);
          if (nx < WALL + m.r * 0.4 || nx > W - WALL - m.r * 0.4) {
            m.dir *= -1;
          } else if (!supportAt(nx, m.y)) {
            m.dir *= -1;
          }
        }
        m.x += m.dir * m.speed * dt;
        m.x = clamp(m.x, WALL + m.r, W - WALL - m.r);
        if (!m.onGround) {
          var prevFeet = m.y;
          m.vy = Math.min(760, m.vy + 1400 * dt);
          m.y += m.vy * dt;
          if (m.vy >= 0) {
            var land = surfaceUnder(prevFeet, m.y, m.x, 6);
            if (land) { m.y = land.y; m.vy = 0; m.onGround = true; }
          }
        } else {
          if (!supportAt(m.x, m.y)) m.onGround = false;
        }
      }
    }

    function updateItems(dt) {
      for (var i = 0; i < G.items.length; i++) {
        var it = G.items[i];
        if (it.dead) continue;
        it.anim += dt;
        it.life -= dt;
        if (it.life <= 0) { it.dead = true; continue; }
        if (!it.landed) {
          it.vy = Math.min(700, it.vy + 720 * dt);
          it.x += it.vx * dt;
          it.x = clamp(it.x, WALL + 16, W - WALL - 16);
          var prevFeet = it.y + 13;
          it.y += it.vy * dt;
          if (it.vy >= 0) {
            var land = surfaceUnder(prevFeet, it.y + 13, it.x, 8);
            if (land) {
              if (it.bounces < 1 && it.vy > 240) {
                it.y = land.y - 13; it.vy = -210; it.bounces++;
              } else {
                it.y = land.y - 13; it.vy = 0; it.vx = 0; it.landed = true;
              }
            }
          }
        }
      }
      for (var j = G.items.length - 1; j >= 0; j--) if (G.items[j].dead) G.items.splice(j, 1);
    }

    function updateChaser(dt) {
      if (!G.chaserOn || !G.chaser) return;
      var c = G.chaser, p = G.player;
      c.t += dt;
      var tx = p.px, ty = p.py - 22;
      var dx = tx - c.x, dy = ty - c.y, d = Math.hypot(dx, dy) || 1;
      var sp = Math.min(112, 60 + c.t * 1.15);
      c.x += (dx / d) * sp * dt + Math.sin(c.t * 3.2) * 0.6;
      c.y += (dy / d) * sp * dt;
      c.x = clamp(c.x, WALL + 18, W - WALL - 18);
      c.y = clamp(c.y, 24, FLOOR_Y - 16);
      if (Math.random() < dt * 20) {
        G.particles.push({ x: c.x + rand(-10, 10), y: c.y + rand(-8, 10), vx: rand(-12, 12), vy: rand(-26, -6), life: 0.5, max: 0.5, col: '#c88bff', size: rand(3, 5.5), grav: -30, star: false });
      }
      if (Math.hypot(tx - c.x, ty - c.y) < 34) hitPlayer(c.x);
    }

    function collide(dt) {
      var p = G.player;
      var pcx = p.px, pcy = p.py - 20;
      var i, j;

      /* 1) 새로 쏜 방울 ↔ 가둔 방울 */
      for (i = 0; i < G.bubbles.length; i++) {
        var a = G.bubbles[i];
        if (a.dead || a.trapped || a.age > 1.3) continue;
        for (j = 0; j < G.bubbles.length; j++) {
          var b = G.bubbles[j];
          if (b.dead || !b.trapped || b === a) continue;
          var ddx = a.x - b.x, ddy = a.y - b.y;
          if (ddx * ddx + ddy * ddy < 34 * 34) {
            a.vx = -a.vx * 0.45;
            a.vy = -70;
            popBubble(b, true);
            break;
          }
        }
      }

      /* 2) 빈 방울 ↔ 자유 몬스터 (가두기) */
      for (i = 0; i < G.bubbles.length; i++) {
        var bb = G.bubbles[i];
        if (bb.dead || bb.trapped) continue;
        for (j = 0; j < G.monsters.length; j++) {
          var m = G.monsters[j];
          if (m.dead || m.trapped) continue;
          var mdx = bb.x - m.x, mdy = bb.y - (m.y - m.r);
          if (mdx * mdx + mdy * mdy < (bb.r + m.r - 3) * (bb.r + m.r - 3)) {
            captureMonster(bb, m);
            break;
          }
        }
      }

      /* 3) 플레이어 ↔ 몬스터(자유) — 몸통 + 머리 두 원 판정
            (위 칸으로 점프해 머리가 닿아도 기존 무적시간·피격 연출과 함께 생명이 깎인다) */
      if (p.invuln <= 0) {
        for (j = 0; j < G.monsters.length; j++) {
          var mm = G.monsters[j];
          if (mm.dead || mm.trapped) continue;
          var mcx = mm.x, mcy = mm.y - mm.r, mrr = (P_HURT_R + mm.r - 2) * (P_HURT_R + mm.r - 2);
          var pdx = p.px - mcx, bdy = (p.py - P_BODY_CY) - mcy;
          var hdy = (p.py - P_HEAD_CY) - mcy;
          if (pdx * pdx + bdy * bdy < mrr || pdx * pdx + hdy * hdy < mrr) {
            hitPlayer(mm.x);
            break;
          }
        }
      }

      /* 4) 플레이어 ↔ 방울 (밟기/타기/터뜨리기) */
      if (!p.riding) {
        for (i = 0; i < G.bubbles.length; i++) {
          var bu = G.bubbles[i];
          if (bu.dead) continue;
          var top = bu.y - bu.r;
          /* 위에서 떨어져 밟기 */
          if (!p.grounded && p.vy > 0 && p.py >= top - 2 && p.py <= top + 20 && Math.abs(p.px - bu.x) <= bu.r + 5 && p.prevPy <= top + 12) {
            if (bu.trapped) {
              if (G.keys.jumpHeld) {
                /* 점프 키를 누르고 있으면 방울 타고 상승 */
                bu.riding = true;
                bu.rideT = 0; bu.vx = 0; bu.vy = 0;
                p.riding = bu;
                p.px = bu.x; p.py = top;
                p.vx = 0; p.vy = 0;
                p.grounded = false; p.ground = null;
                SND.play('shield');
              } else {
                p.vy = -330; p.grounded = false; p.ground = null;
                popBubble(bu, true);
                SND.play('jump');
              }
            } else {
              p.vy = -250;
              popBubble(bu, true);
            }
            break;
          }
          /* 옆·아래에서 닿으면 터뜨리기 (막 발사된 방울은 플레이어를 빠져나간 뒤에만) */
          var qdx = pcx - bu.x, qdy = pcy - bu.y;
          if (bu.age > 0.22) {
            if (bu.trapped) {
              if (qdx * qdx + qdy * qdy < (bu.r + 11) * (bu.r + 11)) { popBubble(bu, true); break; }
            } else {
              if (qdx * qdx + qdy * qdy < (bu.r + 8) * (bu.r + 8)) { popBubble(bu, true); break; }
            }
          }
        }
      }

      /* 5) 플레이어 ↔ 아이템 */
      for (i = 0; i < G.items.length; i++) {
        var it = G.items[i];
        if (it.dead) continue;
        if (Math.abs(p.px - it.x) < 24 && Math.abs((p.py - 20) - it.y) < 28) {
          it.dead = true;
          addScore(it.type.pts);
          floatText(it.x, it.y - 14, '+' + Arcade.fmtNumber(it.type.pts), '#ffe27a', 17);
          spawnParticles(it.x, it.y, it.type.col, 8, 140);
          SND.play('pickup');
        }
      }
    }

    function updateFx(dt) {
      var i;
      for (i = G.particles.length - 1; i >= 0; i--) {
        var pt = G.particles[i];
        pt.life -= dt;
        if (pt.life <= 0) { G.particles.splice(i, 1); continue; }
        if (pt.ring) { pt.r += pt.vr * dt; continue; }
        pt.vy += (pt.grav || 0) * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
      }
      for (i = G.texts.length - 1; i >= 0; i--) {
        var tx = G.texts[i];
        tx.life -= dt;
        if (tx.life <= 0) { G.texts.splice(i, 1); continue; }
        tx.y -= 34 * dt;
      }
    }

    function updateClear(dt) {
      if (G.bannerT > 0) { G.bannerT -= dt; if (G.bannerT <= 0) hideBanner(); }
      if (G.hurtFlash > 0) G.hurtFlash -= dt;
      updateFx(dt);
      G.clearT -= dt;
      if (G.clearT <= 0) {
        if (G.stageIdx + 1 < STAGES.length) {
          /* 클리어 보상: 하트 1개 회복(최대 3) */
          if (G.lives < 3) G.lives++;
          loadStage(G.stageIdx + 1);
        } else {
          winGame();
        }
      }
    }

    /* ══════════════════════ 렌더링 ══════════════════════ */
    function render() {
      var g = ctx;
      var s = G.stage || STAGES[0];
      drawBackground(g, s, G.ambT);
      drawWalls(g, s);
      drawPlatforms(g, s);
      drawFloor(g, s, G.ambT);
      drawItems(g);
      drawMonsters(g);
      drawBubbles(g);
      drawChaser(g);
      drawPlayer(g);
      drawParticles(g);
      drawTexts(g);
      /* 피격 붉은 비네트 */
      if (G.hurtFlash > 0) {
        g.save();
        g.fillStyle = 'rgba(255,40,90,' + (0.32 * Math.max(0, G.hurtFlash / 0.35)) + ')';
        g.fillRect(0, 0, W, H);
        g.restore();
      }
      if (G.state === 'ready') {
        /* 준비 화면 뒤로 살짝 어둡게 (오버레이 가독성) */
        g.fillStyle = 'rgba(40,18,60,.25)';
        g.fillRect(0, 0, W, H);
      }
    }

    function drawBackground(g, s, t) {
      var grd = g.createLinearGradient(0, 0, 0, H);
      grd.addColorStop(0, s.sky[0]);
      grd.addColorStop(0.52, s.sky[1]);
      grd.addColorStop(1, s.sky[2]);
      g.fillStyle = grd;
      g.fillRect(0, 0, W, H);

      /* 해/달 (둥글둥글 + 은은한 광채) */
      g.save();
      var sunX = 388, sunY = 86;
      var glow = g.createRadialGradient(sunX, sunY, 8, sunX, sunY, 78);
      glow.addColorStop(0, hexA(s.sun, 0.95));
      glow.addColorStop(0.35, hexA(s.sun, 0.5));
      glow.addColorStop(1, hexA(s.sun, 0));
      g.fillStyle = glow;
      circle(g, sunX, sunY, 78); g.fill();
      g.fillStyle = s.sun;
      circle(g, sunX, sunY, 30); g.fill();
      g.fillStyle = 'rgba(255,255,255,.55)';
      ellipse(g, sunX - 9, sunY - 10, 10, 6, -0.5); g.fill();
      g.restore();

      /* 별·반짝이 (둥근 4각 별) */
      for (var i = 0; i < 14; i++) {
        var sx = (i * 97 + 31) % (W - 60) + 30;
        var sy = (i * 53 + 17) % 300 + 26;
        var tw = 0.45 + 0.4 * Math.sin(t * 2 + i * 1.7);
        g.fillStyle = 'rgba(255,255,255,' + (0.35 + tw * 0.45) + ')';
        drawSparkle(g, sx, sy, 4 + tw * 2.5);
      }

      /* 굴러가는 파스텔 구름 (놀이 영역 위쪽에만 둥실둥실) */
      for (var c = 0; c < 5; c++) {
        var cw = 68 + (c % 3) * 26;
        var cx = ((c * 128 + 24 + t * (8 + c * 2.4)) % (W + cw * 2)) - cw;
        var cy = 52 + (c % 3) * 44 + (c % 2) * 16;
        drawCloud(g, cx, cy, cw, 'rgba(255,255,255,.66)');
      }

      /* 둥근 언덕 두 겹 */
      g.fillStyle = s.hill1;
      g.beginPath();
      g.moveTo(0, FLOOR_Y);
      g.lineTo(0, 430);
      for (var x = 0; x <= W; x += 24) {
        var y = 438 + Math.sin(x * 0.011 + 1.2) * 42 + Math.sin(x * 0.027 + 0.4) * 14;
        g.lineTo(x, y);
      }
      g.lineTo(W, FLOOR_Y);
      g.closePath(); g.fill();
      g.fillStyle = s.hill2;
      g.beginPath();
      g.moveTo(0, FLOOR_Y);
      g.lineTo(0, 505);
      for (var x2 = 0; x2 <= W; x2 += 24) {
        var y2 = 508 + Math.sin(x2 * 0.016 + 3.1) * 30 + Math.sin(x2 * 0.04) * 9;
        g.lineTo(x2, y2);
      }
      g.lineTo(W, FLOOR_Y);
      g.closePath(); g.fill();

      /* 언덕 위 아기자기한 점박이 */
      g.fillStyle = 'rgba(255,255,255,.34)';
      for (var d = 0; d < 9; d++) {
        var dx = (d * 71 + 26) % (W - 40) + 20;
        var dy = 462 + Math.sin(dx * 0.011 + 1.2) * 40 + (d % 3) * 14;
        circle(g, dx, dy, 4 + (d % 3) * 1.6); g.fill();
      }
    }

    function drawSparkle(g, x, y, r) {
      g.beginPath();
      g.moveTo(x, y - r);
      g.quadraticCurveTo(x, y, x + r, y);
      g.quadraticCurveTo(x, y, x, y + r);
      g.quadraticCurveTo(x, y, x - r, y);
      g.quadraticCurveTo(x, y, x, y - r);
      g.fill();
    }

    function drawCloud(g, x, y, w, col) {
      g.save();
      g.fillStyle = col;
      var h = w * 0.34;
      circle(g, x + w * 0.28, y, h * 0.72); g.fill();
      circle(g, x + w * 0.52, y - h * 0.34, h * 0.86); g.fill();
      circle(g, x + w * 0.76, y, h * 0.66); g.fill();
      rr(g, x + w * 0.12, y - h * 0.1, w * 0.78, h * 0.72, h * 0.36); g.fill();
      g.restore();
    }

    function drawWalls(g, s) {
      /* 좌우 기둥: 둥근 기둥 + 세로 광택 + 진한 테두리 */
      [0, W - WALL].forEach(function (wx) {
        g.save();
        var grd = g.createLinearGradient(wx, 0, wx + WALL, 0);
        grd.addColorStop(0, s.platEdge);
        grd.addColorStop(0.35, s.wall);
        grd.addColorStop(0.65, s.wallHi);
        grd.addColorStop(1, s.wall);
        g.fillStyle = grd;
        rr(g, wx, 0, WALL, H, 6); g.fill();
        g.strokeStyle = 'rgba(70,30,80,.55)'; g.lineWidth = 2;
        rr(g, wx + 1, 1, WALL - 2, H - 2, 6); g.stroke();
        /* 띠 장식 */
        for (var y = 20; y < H; y += 52) {
          g.fillStyle = 'rgba(255,255,255,.42)';
          rr(g, wx + 3, y, WALL - 6, 14, 7); g.fill();
        }
        g.restore();
      });
    }

    function drawPlatforms(g, s) {
      for (var i = 0; i < G.plats.length; i++) {
        var p = G.plats[i];
        g.save();
        /* 부드러운 그림자 */
        g.fillStyle = 'rgba(60,24,80,.2)';
        rr(g, p.x + 3, p.y + 9, p.w - 6, p.h, 8); g.fill();
        /* 몸통 */
        var grd = g.createLinearGradient(0, p.y, 0, p.y + p.h);
        grd.addColorStop(0, s.platHi);
        grd.addColorStop(0.36, s.plat);
        grd.addColorStop(1, s.platEdge);
        g.fillStyle = grd;
        rr(g, p.x, p.y, p.w, p.h, 8); g.fill();
        /* 진한 테두리로 배경과 또렷하게 구분 */
        g.strokeStyle = 'rgba(70,28,80,.72)'; g.lineWidth = 2.4;
        rr(g, p.x + 0.6, p.y + 0.6, p.w - 1.2, p.h - 1.2, 8); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.9)';
        g.lineWidth = 1.8;
        rr(g, p.x + 3, p.y + 3, p.w - 6, p.h - 6, 6.5); g.stroke();
        /* 윗면 광택 */
        g.fillStyle = 'rgba(255,255,255,.62)';
        rr(g, p.x + 9, p.y + 4, Math.max(10, p.w - 18), 3, 1.5); g.fill();
        /* 점박이 무늬 */
        g.fillStyle = 'rgba(255,255,255,.4)';
        for (var d = 16; d < p.w - 12; d += 34) { circle(g, p.x + d, p.y + 10.5, 2.1); g.fill(); }
        g.restore();
      }
    }

    function drawFloor(g, s, t) {
      g.save();
      var grd = g.createLinearGradient(0, FLOOR_Y, 0, H);
      grd.addColorStop(0, s.floorHi);
      grd.addColorStop(0.28, s.floor);
      grd.addColorStop(1, s.floorEdge);
      g.fillStyle = grd;
      rr(g, 0, FLOOR_Y, W, H - FLOOR_Y + 10, 14); g.fill();
      g.strokeStyle = 'rgba(70,28,80,.6)'; g.lineWidth = 2.4;
      g.beginPath(); g.moveTo(WALL, FLOOR_Y + 1); g.lineTo(W - WALL, FLOOR_Y + 1); g.stroke();
      /* 물결 윗면 */
      g.strokeStyle = 'rgba(255,255,255,.75)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(WALL, FLOOR_Y + 4);
      for (var x = WALL; x <= W - WALL; x += 20) {
        g.lineTo(x, FLOOR_Y + 4 + Math.sin(x * 0.09 + t * 1.4) * 2);
      }
      g.stroke();
      /* 과자 점박이 */
      g.fillStyle = 'rgba(255,255,255,.32)';
      for (var i = 0; i < 12; i++) {
        circle(g, 36 + i * 38, FLOOR_Y + 20 + (i % 3) * 6, 3 + (i % 2)); g.fill();
      }
      g.restore();
    }

    /* ── 플레이어: 아기공룡 뽀글이 ─────────────────── */
    function drawPlayer(g) {
      var p = G.player;
      if (!p) return;
      if (p.invuln > 0 && G.state === 'playing' && Math.floor(p.invuln * 14) % 2 === 0) return;
      g.save();
      g.translate(p.px, p.py);
      g.scale(p.dir * P_SCALE, P_SCALE);
      if (p.riding) g.translate(0, -p.riding.r * 0 + 2);
      var moving = Math.abs(p.vx) > 20 && p.grounded;
      var step = moving ? Math.sin(p.walkT * 15) : 0;
      var bob = moving ? Math.abs(Math.sin(p.walkT * 15)) * -1.6 : Math.sin(G.ambT * 3) * 0.8;
      var sq = p.squash > 0 ? 1 + p.squash * 0.5 : 1 + Math.min(0, p.squash) * 0.6;
      var sy = p.grounded ? (p.squash > 0 ? 1 - p.squash * 0.5 : 1 + Math.max(0, p.squash) * 0.4) : 1;
      if (p.riding) { bob = 0; step = 0; }
      g.translate(0, bob);

      /* 발 그림자 */
      g.fillStyle = 'rgba(70,30,90,.18)';
      ellipse(g, 0, 2, 16, 4.5, 0); g.fill();

      /* 꼬리 (뒤쪽으로 동글하게) */
      g.fillStyle = '#6fd88a';
      g.strokeStyle = '#2f6b4d'; g.lineWidth = 2.2; g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(-8, -14);
      g.quadraticCurveTo(-27, -16, -27, -30);
      g.quadraticCurveTo(-18, -22, -6, -24);
      g.closePath(); g.fill(); g.stroke();

      /* 등 가시 3개 (둥근 노랑) */
      g.fillStyle = '#ffe27a'; g.strokeStyle = '#c98a12'; g.lineWidth = 1.8;
      rrTri(g, -12, -30, -18, -40, -4, -35, 3); g.fill(); g.stroke();
      rrTri(g, -3, -42, 0, -52, 7, -42, 3); g.fill(); g.stroke();

      /* 몸통 (동그란 타원) */
      var bodyG = g.createLinearGradient(0, -44, 0, -4);
      bodyG.addColorStop(0, '#a6f5b8');
      bodyG.addColorStop(0.55, '#7be495');
      bodyG.addColorStop(1, '#58c77a');
      g.fillStyle = bodyG;
      g.strokeStyle = '#2f6b4d'; g.lineWidth = 2.4;
      ellipse(g, 0, -22, 15.5 * (1 / Math.sqrt(sq * sy)), 21 * sy / Math.sqrt(sq), 0); g.fill(); g.stroke();

      /* 배 (크림색) */
      g.fillStyle = '#e9ffe9';
      ellipse(g, 2, -18, 9.5, 13, 0.08); g.fill();

      /* 아기 턱받이 (하늘색 점박이) */
      g.fillStyle = '#7fd8ff'; g.strokeStyle = '#2b7fb8'; g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(-10, -33);
      g.quadraticCurveTo(2, -25, 12, -33);
      g.quadraticCurveTo(11, -21, 1, -19);
      g.quadraticCurveTo(-10, -21, -10, -33);
      g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#ffffff';
      circle(g, -3, -28, 1.7); g.fill(); circle(g, 3, -25, 1.7); g.fill(); circle(g, 7, -29, 1.4); g.fill();

      /* 발 2개 (통통) */
      g.fillStyle = '#ffe27a'; g.strokeStyle = '#c98a12'; g.lineWidth = 2;
      ellipse(g, -7 + step * 4, -2, 8, 5.2, 0); g.fill(); g.stroke();
      ellipse(g, 8 - step * 4, -2, 8, 5.2, 0); g.fill(); g.stroke();

      /* 머리 (큰 동그라미) */
      var headG = g.createLinearGradient(0, -58, 0, -30);
      headG.addColorStop(0, '#b4ffc4');
      headG.addColorStop(0.6, '#83eca0');
      headG.addColorStop(1, '#5fcf82');
      g.fillStyle = headG;
      g.strokeStyle = '#2f6b4d'; g.lineWidth = 2.4;
      circle(g, 1, -42, 16.5); g.fill(); g.stroke();

      /* 머리 광택 */
      g.fillStyle = 'rgba(255,255,255,.55)';
      ellipse(g, -4, -51, 6.5, 3.4, -0.5); g.fill();

      /* 볼터치 */
      g.fillStyle = 'rgba(255,150,185,.75)';
      circle(g, -7, -37, 3.6); g.fill();
      circle(g, 13, -37, 3.2); g.fill();

      var shooting = p.shootAnim > 0;
      /* 눈 (크고 반짝) */
      var blinking = p.blinkT < 0.12 || shooting;
      if (blinking) {
        g.strokeStyle = '#1c4034'; g.lineWidth = 2.4; g.lineCap = 'round';
        g.beginPath(); g.moveTo(4, -45); g.lineTo(11, -43); g.stroke();
      } else if (p.invuln > 0.3) {
        g.strokeStyle = '#1c4034'; g.lineWidth = 2.4; g.lineCap = 'round';
        g.beginPath(); g.moveTo(4, -47); g.lineTo(9, -43); g.lineTo(4, -39); g.stroke();
        g.beginPath(); g.moveTo(15, -47); g.lineTo(10, -43); g.lineTo(15, -39); g.stroke();
      } else {
        g.fillStyle = '#ffffff'; g.strokeStyle = '#1c4034'; g.lineWidth = 2;
        ellipse(g, 8, -43.5, 5.4, 6.4, 0); g.fill(); g.stroke();
        ellipse(g, 16.5, -43.5, 4.6, 6, 0); g.fill(); g.stroke();
        g.fillStyle = '#1c4034';
        circle(g, 9.6, -42.6, 2.9); g.fill();
        circle(g, 17.6, -42.6, 2.6); g.fill();
        g.fillStyle = '#ffffff';
        circle(g, 10.6, -44.2, 1.15); g.fill();
        circle(g, 18.4, -44.2, 1.0); g.fill();
      }
      /* 콧구멍 & 입 */
      g.fillStyle = '#2f6b4d';
      if (shooting) {
        g.fillStyle = '#ff9fbd';
        ellipse(g, 16, -32.5, 4.2, 4.6, 0); g.fill();
        g.strokeStyle = '#8a2f52'; g.lineWidth = 2;
        ellipse(g, 16, -32.5, 4.2, 4.6, 0); g.stroke();
      } else {
        g.strokeStyle = '#1c4034'; g.lineWidth = 2; g.lineCap = 'round';
        g.beginPath(); g.moveTo(9, -33); g.quadraticCurveTo(14, -29.5, 18.5, -33); g.stroke();
      }
      /* 작은 팔 */
      g.fillStyle = '#8ff0a8'; g.strokeStyle = '#2f6b4d'; g.lineWidth = 2;
      if (shooting) {
        ellipse(g, 15, -25, 6, 4.4, -0.35); g.fill(); g.stroke();
      } else {
        ellipse(g, 10 + step * 2, -24, 5.2, 4, 0.4); g.fill(); g.stroke();
      }
      g.restore();
    }

    /* ── 몬스터 ───────────────────────────────────── */
    function drawMonsterBody(g, type, r, anim, flash) {
      /* 원점(0,0) = 몬스터 중심, r 기준 크기로 그림 */
      var def = M_DEF[type] || M_DEF.jelly;
      var k = r / 16;
      var bob = Math.sin(anim * 6) * 1.4 * k;
      g.save();
      g.translate(0, bob);
      g.lineJoin = 'round';

      if (type === 'jelly') {
        /* 분홍 젤리: 동글동글한 푸딩 + 꼭지 */
        g.fillStyle = def.colD;
        g.beginPath(); g.moveTo(0, -17 * k); g.quadraticCurveTo(3 * k, -25 * k, 8 * k, -23 * k); g.quadraticCurveTo(4 * k, -21 * k, 4 * k, -16 * k); g.closePath(); g.fill();
        circle(g, 8 * k, -23 * k, 3 * k); g.fill();
        var gr = g.createRadialGradient(-5 * k, -7 * k, 2 * k, 0, 0, 19 * k);
        gr.addColorStop(0, '#ffd0e3'); gr.addColorStop(0.45, def.col); gr.addColorStop(1, def.colD);
        g.fillStyle = gr; g.strokeStyle = '#9c3a68'; g.lineWidth = 2.2;
        ellipse(g, 0, 0, 16 * k, 14.5 * k, 0); g.fill(); g.stroke();
        g.fillStyle = def.belly; ellipse(g, 0, 6 * k, 9.5 * k, 6.5 * k, 0); g.fill();
        g.fillStyle = 'rgba(255,255,255,.6)'; ellipse(g, -6 * k, -7 * k, 4.5 * k, 2.8 * k, -0.5); g.fill();
      } else if (type === 'hop') {
        /* 노랑 통통이: 토끼 귀 둥근 것 */
        g.fillStyle = def.col; g.strokeStyle = '#9c6a0a'; g.lineWidth = 2.2;
        ellipse(g, -7 * k, -18 * k, 4.4 * k, 8.4 * k, -0.28); g.fill(); g.stroke();
        ellipse(g, 7 * k, -18 * k, 4.4 * k, 8.4 * k, 0.28); g.fill(); g.stroke();
        g.fillStyle = '#ffc0d0';
        ellipse(g, -7 * k, -18 * k, 2 * k, 4.6 * k, -0.28); g.fill();
        ellipse(g, 7 * k, -18 * k, 2 * k, 4.6 * k, 0.28); g.fill();
        var gr2 = g.createRadialGradient(-5 * k, -7 * k, 2 * k, 0, 0, 18 * k);
        gr2.addColorStop(0, '#fff2b0'); gr2.addColorStop(0.5, def.col); gr2.addColorStop(1, def.colD);
        g.fillStyle = gr2; g.strokeStyle = '#9c6a0a'; g.lineWidth = 2.2;
        ellipse(g, 0, 0, 15.5 * k, 14 * k, 0); g.fill(); g.stroke();
        g.fillStyle = def.belly; ellipse(g, 0, 6 * k, 9 * k, 6 * k, 0); g.fill();
        g.fillStyle = 'rgba(255,255,255,.6)'; ellipse(g, -5 * k, -7 * k, 4 * k, 2.5 * k, -0.5); g.fill();
      } else if (type === 'zip') {
        /* 파랑 삐리: 날렵한 물방울 + 꼬리 지느러미 */
        g.fillStyle = def.colD;
        rrTri(g, 10 * k, 2 * k, 24 * k, -4 * k + Math.sin(anim * 14) * 2 * k, 18 * k, 10 * k, 2.5 * k); g.fill();
        var gr3 = g.createRadialGradient(-5 * k, -7 * k, 2 * k, 0, 0, 18 * k);
        gr3.addColorStop(0, '#d6f1ff'); gr3.addColorStop(0.5, def.col); gr3.addColorStop(1, def.colD);
        g.fillStyle = gr3; g.strokeStyle = '#1c5a94'; g.lineWidth = 2.2;
        g.beginPath();
        g.moveTo(0, -17 * k);
        g.quadraticCurveTo(16 * k, -8 * k, 14 * k, 4 * k);
        g.quadraticCurveTo(9 * k, 15 * k, 0, 15 * k);
        g.quadraticCurveTo(-9 * k, 15 * k, -14 * k, 4 * k);
        g.quadraticCurveTo(-16 * k, -8 * k, 0, -17 * k);
        g.closePath(); g.fill(); g.stroke();
        g.fillStyle = def.belly; ellipse(g, 0, 6 * k, 8.5 * k, 5.8 * k, 0); g.fill();
        g.fillStyle = 'rgba(255,255,255,.65)'; ellipse(g, -5 * k, -7 * k, 4 * k, 2.5 * k, -0.5); g.fill();
      } else {
        /* 초록 몽실: 둥글둥글 밤송이 가시 */
        g.fillStyle = def.colD; g.strokeStyle = '#2c6a2c'; g.lineWidth = 2;
        for (var a = 0; a < 8; a++) {
          var ang = a / 8 * TAU - 0.3;
          var bx = Math.cos(ang) * 15 * k, by = Math.sin(ang) * 15 * k;
          g.save(); g.translate(bx, by); g.rotate(ang + 0.35);
          rrTri(g, -3.4 * k, 0, 0, -7.4 * k, 3.4 * k, 0, 2 * k);
          g.fill(); g.stroke(); g.restore();
        }
        var gr4 = g.createRadialGradient(-5 * k, -7 * k, 2 * k, 0, 0, 18 * k);
        gr4.addColorStop(0, '#d2ffc2'); gr4.addColorStop(0.5, def.col); gr4.addColorStop(1, def.colD);
        g.fillStyle = gr4; g.strokeStyle = '#2c6a2c'; g.lineWidth = 2.2;
        ellipse(g, 0, 0, 15.5 * k, 14.5 * k, 0); g.fill(); g.stroke();
        g.fillStyle = def.belly; ellipse(g, 0, 6 * k, 9 * k, 6 * k, 0); g.fill();
      }

      /* 얼굴 (공통: 큰 눈 + 볼 + 미소) */
      g.fillStyle = '#ffffff'; g.strokeStyle = '#3a2440'; g.lineWidth = 1.8;
      ellipse(g, -5 * k, -3 * k, 4.4 * k, 5.2 * k, 0); g.fill(); g.stroke();
      ellipse(g, 5 * k, -3 * k, 4.4 * k, 5.2 * k, 0); g.fill(); g.stroke();
      g.fillStyle = '#2b1a30';
      circle(g, -4.2 * k, -2.2 * k, 2.3 * k); g.fill();
      circle(g, 5.8 * k, -2.2 * k, 2.3 * k); g.fill();
      g.fillStyle = '#ffffff';
      circle(g, -5.1 * k, -3.3 * k, 0.95 * k); g.fill();
      circle(g, 4.9 * k, -3.3 * k, 0.95 * k); g.fill();
      g.fillStyle = 'rgba(255,130,160,.6)';
      ellipse(g, -11 * k, 2.5 * k, 2.8 * k, 1.9 * k, 0); g.fill();
      ellipse(g, 11 * k, 2.5 * k, 2.8 * k, 1.9 * k, 0); g.fill();
      g.strokeStyle = '#3a2440'; g.lineWidth = 1.8; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-2.4 * k, 4.2 * k); g.quadraticCurveTo(0, 7 * k, 2.4 * k, 4.2 * k); g.stroke();

      if (flash) {
        g.globalCompositeOperation = 'source-atop';
        g.fillStyle = 'rgba(255,255,255,.55)';
        g.fillRect(-26 * k, -26 * k, 52 * k, 52 * k);
      }
      g.restore();
    }

    function drawMonsters(g) {
      for (var i = 0; i < G.monsters.length; i++) {
        var m = G.monsters[i];
        if (m.dead || m.trapped) continue;
        var r = m.r;
        /* 그림자 */
        g.save();
        g.fillStyle = 'rgba(70,30,90,.16)';
        ellipse(g, m.x, m.y + 1, r * 0.95, r * 0.3, 0); g.fill();
        g.translate(m.x, m.y - r);
        g.scale(m.dir, 1);
        if (m.hitT > 0 && Math.floor(m.hitT * 20) % 2 === 0) g.globalAlpha = 0.55;
        drawMonsterBody(g, m.type, r, m.anim, false);
        g.restore();
      }
    }

    /* ── 방울 (윤기 흐르는 둥근 비눗방울) ─────────── */
    function drawBubbleShape(g, x, y, r, t, flash) {
      g.save();
      /* 바닥 그림자 */
      g.fillStyle = 'rgba(70,30,90,.14)';
      ellipse(g, x, y + r * 0.92, r * 0.7, r * 0.2, 0); g.fill();

      var pink = flash && (Math.floor(t * 12) % 2 === 0);
      /* 바깥 은은한 빛무리 — 밝은 하늘·발판 위에서도 방울이 또렷이 구분된다 */
      var halo = g.createRadialGradient(x, y, r * 0.78, x, y, r * 1.34);
      halo.addColorStop(0, pink ? 'rgba(255,110,175,.36)' : 'rgba(70,170,255,.36)');
      halo.addColorStop(1, 'rgba(70,170,255,0)');
      g.fillStyle = halo;
      circle(g, x, y, r * 1.34); g.fill();

      var gr = g.createRadialGradient(x - r * 0.36, y - r * 0.4, r * 0.08, x, y, r);
      if (pink) {
        gr.addColorStop(0, 'rgba(255,246,251,.97)');
        gr.addColorStop(0.4, 'rgba(255,165,210,.66)');
        gr.addColorStop(0.84, 'rgba(255,88,152,.52)');
        gr.addColorStop(1, 'rgba(214,54,116,.78)');
      } else {
        gr.addColorStop(0, 'rgba(255,255,255,.97)');
        gr.addColorStop(0.36, 'rgba(196,242,255,.66)');
        gr.addColorStop(0.8, 'rgba(104,200,255,.5)');
        gr.addColorStop(1, 'rgba(54,146,244,.78)');
      }
      g.fillStyle = gr;
      circle(g, x, y, r); g.fill();
      /* 테두리: 진한 물색 림 + 흰 광택 링 */
      g.strokeStyle = pink ? 'rgba(214,60,120,.82)' : 'rgba(40,128,228,.78)';
      g.lineWidth = 2.6; circle(g, x, y, r - 0.6); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.97)';
      g.lineWidth = 2; circle(g, x, y, r - 3.4); g.stroke();
      /* 하이라이트 원호 (윤기) */
      g.strokeStyle = 'rgba(255,255,255,.98)';
      g.lineWidth = 3; g.lineCap = 'round';
      g.beginPath(); g.arc(x, y, r - 5.5, Math.PI * 1.08, Math.PI * 1.48); g.stroke();
      g.lineWidth = 2.2;
      g.beginPath(); g.arc(x, y, r - 5.5, Math.PI * 0.16, Math.PI * 0.42); g.stroke();
      /* 스페큘러 점 */
      g.fillStyle = 'rgba(255,255,255,.95)';
      ellipse(g, x - r * 0.38, y - r * 0.44, r * 0.18, r * 0.11, -0.6); g.fill();
      /* 작은 반짝 별 */
      g.fillStyle = 'rgba(255,255,255,.9)';
      drawSparkle(g, x + r * 0.42, y - r * 0.46, r * 0.16);
      g.restore();
    }

    function drawBubbles(g) {
      for (var i = 0; i < G.bubbles.length; i++) {
        var b = G.bubbles[i];
        if (b.dead) continue;
        var wob = Math.sin(b.wob * 5) * 1.2;
        if (b.trapped && b.monster) {
          var m = b.monster;
          g.save();
          g.translate(b.x + wob * 0.5, b.y + wob);
          g.scale(0.84, 0.84);
          drawMonsterBody(g, m.type, m.r, m.anim, false);
          g.restore();
        }
        drawBubbleShape(g, b.x + wob * 0.5, b.y + wob, b.r, G.ambT, b.trapped && b.burstT < 2.4);
        if (b.trapped && b.burstT < 2.4) {
          /* 남은 시간 게이지 링 */
          g.save();
          g.strokeStyle = '#ff5c9a'; g.lineWidth = 3; g.lineCap = 'round';
          g.beginPath();
          g.arc(b.x + wob * 0.5, b.y + wob, b.r + 3, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0, b.burstT / 2.4));
          g.stroke();
          g.restore();
        }
      }
    }

    /* ── 과일·보석 아이템 ─────────────────────────── */
    function drawItems(g) {
      for (var i = 0; i < G.items.length; i++) {
        var it = G.items[i];
        if (it.dead) continue;
        var blink = it.life < 2.4 && Math.floor(it.life * 10) % 2 === 0;
        if (blink) continue;
        var bob = it.landed ? Math.sin(G.ambT * 4 + it.anim) * 2 : 0;
        g.save();
        g.translate(it.x, it.y + bob);
        if (it.landed) {
          g.fillStyle = 'rgba(70,30,90,.18)';
          ellipse(g, 0, 13, 11, 3.5, 0); g.fill();
        }
        g.scale(1.15, 1.15);
        drawItemIcon(g, it.type.id, it.anim);
        g.restore();
      }
    }

    function drawItemIcon(g, id, anim) {
      g.lineJoin = 'round';
      if (id === 'apple') {
        g.strokeStyle = '#7a4a1e'; g.lineWidth = 2.4; g.lineCap = 'round';
        g.beginPath(); g.moveTo(0, -8); g.quadraticCurveTo(2, -13, 5, -14); g.stroke();
        g.fillStyle = '#5fcf6a'; g.strokeStyle = '#2f8a3a'; g.lineWidth = 1.6;
        ellipse(g, 7, -13, 5.5, 3, -0.5); g.fill(); g.stroke();
        var gr = g.createRadialGradient(-4, -4, 2, 0, 0, 14);
        gr.addColorStop(0, '#ff9fb0'); gr.addColorStop(0.5, '#ff4d67'); gr.addColorStop(1, '#b81f3c');
        g.fillStyle = gr; g.strokeStyle = '#8a1430'; g.lineWidth = 2;
        g.beginPath();
        g.moveTo(0, -8); g.bezierCurveTo(8, -13, 15, -6, 13, 2); g.bezierCurveTo(11, 10, 4, 13, 0, 12);
        g.bezierCurveTo(-4, 13, -11, 10, -13, 2); g.bezierCurveTo(-15, -6, -8, -13, 0, -8); g.closePath();
        g.fill(); g.stroke();
        g.fillStyle = 'rgba(255,255,255,.65)'; ellipse(g, -5, -3, 3.6, 2.2, -0.5); g.fill();
      } else if (id === 'peach') {
        g.strokeStyle = '#7a4a1e'; g.lineWidth = 2.2; g.lineCap = 'round';
        g.beginPath(); g.moveTo(0, -9); g.lineTo(2, -14); g.stroke();
        g.fillStyle = '#5fcf6a'; ellipse(g, 7, -13, 5, 2.8, -0.4); g.fill();
        var gr2 = g.createRadialGradient(-4, -4, 2, 0, 0, 14);
        gr2.addColorStop(0, '#fff0e0'); gr2.addColorStop(0.45, '#ffb09a'); gr2.addColorStop(1, '#ff7a7a');
        g.fillStyle = gr2; g.strokeStyle = '#b8463c'; g.lineWidth = 2;
        ellipse(g, -2, 1, 11.5, 12.5, -0.15); g.fill(); g.stroke();
        g.beginPath(); g.moveTo(2, -8); g.quadraticCurveTo(9, 0, 3, 11); g.strokeStyle = 'rgba(190,70,60,.55)'; g.lineWidth = 1.8; g.stroke();
        g.fillStyle = 'rgba(255,255,255,.6)'; ellipse(g, -6, -4, 3.4, 2.2, -0.5); g.fill();
      } else if (id === 'grape') {
        g.strokeStyle = '#7a4a1e'; g.lineWidth = 2.2; g.lineCap = 'round';
        g.beginPath(); g.moveTo(0, -9); g.lineTo(2, -15); g.stroke();
        g.fillStyle = '#5fcf6a'; ellipse(g, 7, -14, 5.5, 3, -0.4); g.fill();
        var pts = [[-7, -5], [0, -6], [7, -5], [-4, 1], [4, 1], [-8, 4], [0, 6], [8, 4], [0, 11]];
        for (var i = 0; i < pts.length; i++) {
          var grg = g.createRadialGradient(pts[i][0] - 2, pts[i][1] - 2, 1, pts[i][0], pts[i][1], 7);
          grg.addColorStop(0, '#dcc6ff'); grg.addColorStop(0.5, '#9c6bf2'); grg.addColorStop(1, '#5a2fb0');
          g.fillStyle = grg; g.strokeStyle = '#44228a'; g.lineWidth = 1.6;
          circle(g, pts[i][0], pts[i][1], 5.4); g.fill(); g.stroke();
          g.fillStyle = 'rgba(255,255,255,.55)'; circle(g, pts[i][0] - 1.8, pts[i][1] - 2, 1.3); g.fill();
        }
      } else if (id === 'melon') {
        /* 수박 조각 (반달) */
        g.fillStyle = '#3a9a4a'; g.strokeStyle = '#1f6a2c'; g.lineWidth = 2;
        g.beginPath(); g.arc(0, 6, 15, Math.PI, TAU); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#e9ffe0'; g.beginPath(); g.arc(0, 6, 12.2, Math.PI, TAU); g.closePath(); g.fill();
        var grm = g.createRadialGradient(-4, -2, 2, 0, 4, 14);
        grm.addColorStop(0, '#ff8a9a'); grm.addColorStop(0.6, '#ff4d67'); grm.addColorStop(1, '#c9243f');
        g.fillStyle = grm; g.beginPath(); g.arc(0, 6, 10.2, Math.PI, TAU); g.closePath(); g.fill();
        g.fillStyle = '#3a1a20';
        [[-5, 1], [0, -2], [5, 1], [-2.5, 3], [2.5, 3]].forEach(function (s) { ellipse(g, s[0], s[1], 1.3, 1.9, 0); g.fill(); });
        g.fillStyle = 'rgba(255,255,255,.5)'; ellipse(g, -6, -1, 2.6, 1.4, 0.5); g.fill();
      } else if (id === 'star') {
        /* 별 보석: 둥근 5각 별 */
        drawRoundStar(g, 0, 0, 15, 7.2, 5, -Math.PI / 2);
        var grs = g.createRadialGradient(-4, -5, 2, 0, 0, 16);
        grs.addColorStop(0, '#fffbe0'); grs.addColorStop(0.5, '#ffd23d'); grs.addColorStop(1, '#e08a00');
        g.fillStyle = grs; g.fill();
        g.strokeStyle = '#a85f00'; g.lineWidth = 2; g.stroke();
        g.fillStyle = 'rgba(255,255,255,.8)'; ellipse(g, -4, -4, 3, 2, -0.5); g.fill();
        g.fillStyle = 'rgba(255,255,255,.9)'; drawSparkle(g, 6, -6, 3); g.fillStyle = 'rgba(255,255,255,.8)'; drawSparkle(g, -7, 4, 2);
      } else if (id === 'ruby') {
        /* 둥근 루비 원석 */
        var grr = g.createRadialGradient(-4, -5, 2, 0, 0, 15);
        grr.addColorStop(0, '#ffc4d2'); grr.addColorStop(0.4, '#ff3f6e'); grr.addColorStop(1, '#a0103a');
        g.fillStyle = grr; g.strokeStyle = '#7a0c2c'; g.lineWidth = 2;
        g.beginPath();
        g.moveTo(-8, -12); g.quadraticCurveTo(0, -15, 8, -12); g.lineTo(14, -2); g.quadraticCurveTo(15, 2, 12, 6);
        g.lineTo(4, 13); g.quadraticCurveTo(0, 15, -4, 13); g.lineTo(-12, 6); g.quadraticCurveTo(-15, 2, -14, -2); g.closePath();
        g.fill(); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(-8, -12); g.lineTo(-3, -2); g.lineTo(-12, 6); g.moveTo(-3, -2); g.lineTo(4, -2); g.lineTo(14, -2); g.moveTo(4, -2); g.lineTo(4, 13); g.stroke();
        g.fillStyle = 'rgba(255,255,255,.75)'; drawSparkle(g, -1, -5, 4);
      } else {
        /* 다이아몬드 */
        var grd2 = g.createRadialGradient(-4, -5, 2, 0, 0, 15);
        grd2.addColorStop(0, '#ffffff'); grd2.addColorStop(0.45, '#6fe0ff'); grd2.addColorStop(1, '#1b8fd6');
        g.fillStyle = grd2; g.strokeStyle = '#0f5f94'; g.lineWidth = 2;
        g.beginPath();
        g.moveTo(-9, -11); g.quadraticCurveTo(0, -14, 9, -11); g.lineTo(15, -2); g.quadraticCurveTo(8, 10, 0, 14);
        g.quadraticCurveTo(-8, 10, -15, -2); g.closePath(); g.fill(); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(-9, -11); g.lineTo(-5, -2); g.lineTo(0, -12); g.lineTo(5, -2); g.lineTo(9, -11); g.moveTo(-15, -2); g.lineTo(15, -2); g.lineTo(0, 14); g.moveTo(-5, -2); g.lineTo(0, 14); g.lineTo(5, -2); g.stroke();
        g.fillStyle = 'rgba(255,255,255,.85)'; drawSparkle(g, -1, -6, 4);
      }
    }

    function drawRoundStar(g, cx, cy, R, r, n, rot) {
      g.beginPath();
      for (var i = 0; i < n * 2; i++) {
        var ang = rot + i * Math.PI / n;
        var rad = i % 2 === 0 ? R : r;
        var px = cx + Math.cos(ang) * rad, py = cy + Math.sin(ang) * rad;
        if (i === 0) g.moveTo(px, py);
        else {
          var prev = rot + (i - 1) * Math.PI / n;
          var prad = (i - 1) % 2 === 0 ? R : r;
          var mx = cx + Math.cos((ang + prev) / 2) * ((rad + prad) / 2 + 1.5);
          var my = cy + Math.sin((ang + prev) / 2) * ((rad + prad) / 2 + 1.5);
          g.quadraticCurveTo(mx, my, px, py);
        }
      }
      g.closePath();
    }

    /* ── 추격 몬스터 (뾰족 보라 유령) ─────────────── */
    function drawChaser(g) {
      if (!G.chaserOn || !G.chaser) return;
      var c = G.chaser;
      g.save();
      g.translate(c.x, c.y + Math.sin(c.t * 5) * 3);
      var aura = g.createRadialGradient(0, 0, 6, 0, 0, 44);
      aura.addColorStop(0, 'rgba(190,110,255,.55)');
      aura.addColorStop(1, 'rgba(190,110,255,0)');
      g.fillStyle = aura; circle(g, 0, 0, 44); g.fill();
      /* 꼬리 물결 (둥근 유령) */
      var wob = Math.sin(c.t * 8) * 3;
      var gr = g.createLinearGradient(0, -24, 0, 26);
      gr.addColorStop(0, '#c99bff'); gr.addColorStop(0.55, '#8a4de0'); gr.addColorStop(1, '#5a2aa8');
      g.fillStyle = gr; g.strokeStyle = '#3c1a78'; g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(-20, 2);
      g.quadraticCurveTo(-22, -22, 0, -24);
      g.quadraticCurveTo(22, -22, 20, 2);
      g.quadraticCurveTo(20, 14, 14 + wob, 20);
      g.quadraticCurveTo(8, 12, 3, 20);
      g.quadraticCurveTo(-3 + wob, 26, -8, 18);
      g.quadraticCurveTo(-14, 12, -20, 20);
      g.closePath(); g.fill(); g.stroke();
      /* 뾰족 왕관 가시 3개 */
      g.fillStyle = '#ffcf4b'; g.strokeStyle = '#a06a00'; g.lineWidth = 1.8;
      rrTri(g, -12, -20, -15, -32, -4, -22, 2.6); g.fill(); g.stroke();
      rrTri(g, 0, -23, 0, -37, 8, -22, 2.8); g.fill(); g.stroke();
      rrTri(g, 11, -21, 16, -32, 17, -17, 2.6); g.fill(); g.stroke();
      /* 화난 눈 */
      g.fillStyle = '#fff3b0'; g.strokeStyle = '#2a0e55'; g.lineWidth = 2;
      ellipse(g, -8, -3, 5.4, 4.6, 0.25); g.fill(); g.stroke();
      ellipse(g, 8, -3, 5.4, 4.6, -0.25); g.fill(); g.stroke();
      g.fillStyle = '#c81e4a';
      circle(g, -6.5, -2.4, 2.5); g.fill(); circle(g, 6.5, -2.4, 2.5); g.fill();
      g.strokeStyle = '#2a0e55'; g.lineWidth = 2.4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-14, -11); g.lineTo(-3, -6); g.moveTo(14, -11); g.lineTo(3, -6); g.stroke();
      /* 이빨 보인 미소 */
      g.fillStyle = '#3c1048';
      g.beginPath(); g.moveTo(-8, 7); g.quadraticCurveTo(0, 15, 8, 7); g.quadraticCurveTo(0, 10, -8, 7); g.fill();
      g.fillStyle = '#ffffff';
      rrTri(g, -5, 8, -3, 12, -1, 8.6, 0.8); g.fill();
      rrTri(g, 1, 8.6, 3, 12, 5, 8, 0.8); g.fill();
      g.restore();
    }

    /* ── 파티클·텍스트 ────────────────────────────── */
    function drawParticles(g) {
      for (var i = 0; i < G.particles.length; i++) {
        var p = G.particles[i];
        var a = Math.max(0, p.life / p.max);
        g.save();
        g.globalAlpha = a;
        if (p.ring) {
          g.strokeStyle = p.col; g.lineWidth = 4 * a + 1;
          circle(g, p.x, p.y, p.r); g.stroke();
        } else if (p.star) {
          g.fillStyle = p.col;
          drawSparkle(g, p.x, p.y, p.size * 1.5 * (0.6 + a * 0.6));
        } else {
          g.fillStyle = p.col;
          circle(g, p.x, p.y, p.size * (0.5 + a * 0.6)); g.fill();
        }
        g.restore();
      }
    }
    function drawTexts(g) {
      for (var i = 0; i < G.texts.length; i++) {
        var t = G.texts[i];
        var a = Math.min(1, t.life / 0.35);
        g.save();
        g.globalAlpha = a;
        g.font = '900 ' + t.size + 'px ' + FONT;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineWidth = 5;
        g.strokeStyle = 'rgba(50,20,70,.85)';
        g.lineJoin = 'round';
        g.strokeText(t.text, t.x, t.y);
        g.fillStyle = t.col;
        g.fillText(t.text, t.x, t.y);
        g.restore();
      }
    }

    /* ══════════════════════ 메인 루프 ══════════════════════ */
    function frame(ts) {
      if (G.destroyed) return;
      if (!G.lastTs) G.lastTs = ts;
      var dt = Math.min(0.05, Math.max(0, (ts - G.lastTs) / 1000));
      G.lastTs = ts;
      G.ambT += dt;
      if (G.state === 'playing') update(dt);
      else if (G.state === 'clear') updateClear(dt);
      else if (G.state === 'over') { if (G.bannerT > 0) { G.bannerT -= dt; if (G.bannerT <= 0) hideBanner(); } updateFx(dt); }
      render();
      G.rafId = window.requestAnimationFrame(frame);
    }

    /* ══════════════════════ 입력 ══════════════════════ */
    function tapJump() {
      if (G.state !== 'playing') return;
      G.jumpQueued = true;
    }
    function setJumpHold(v) {
      G.keys.jumpHeld = v;
    }
    function bindHold(btn, onDown, onUp) {
      btn.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        try { btn.setPointerCapture(e.pointerId); } catch (err) {}
        btn.classList.add('down');
        onDown();
      }, { signal: ac.signal });
      var up = function () { btn.classList.remove('down'); if (onUp) onUp(); };
      btn.addEventListener('pointerup', up, { signal: ac.signal });
      btn.addEventListener('pointercancel', up, { signal: ac.signal });
      btn.addEventListener('lostpointercapture', up, { signal: ac.signal });
      btn.addEventListener('contextmenu', function (e) { e.preventDefault(); }, { signal: ac.signal });
    }
    bindHold(leftBtn, function () { G.keys.left = true; }, function () { G.keys.left = false; });
    bindHold(rightBtn, function () { G.keys.right = true; }, function () { G.keys.right = false; });
    bindHold(shootBtn, function () { if (G.state === 'playing') G.shootQueued = true; });
    bindHold(jumpBtn, function () { setJumpHold(true); tapJump(); }, function () { setJumpHold(false); });

    startBtn.addEventListener('click', function () { startGame(); startBtn.blur(); }, { signal: ac.signal });
    resumeBtn.addEventListener('click', function () {
      var sv = savedSnapshot();
      if (sv && loadSaveState(sv)) { resumeBtn.blur(); return; }
      updateTitleResumeUi();
      resumeBtn.blur();
    }, { signal: ac.signal });

    function onKeyDown(e) {
      var c = e.code;
      if (G.state === 'ready' || G.state === 'over') {
        if (c === 'Enter' || c === 'Space' || c === 'NumpadEnter') {
          e.preventDefault();
          startGame();
        }
        return;
      }
      if (G.state !== 'playing') return;
      if (c === 'ArrowLeft' || c === 'KeyA') { G.keys.left = true; e.preventDefault(); }
      else if (c === 'ArrowRight' || c === 'KeyD') { G.keys.right = true; e.preventDefault(); }
      else if (c === 'ArrowDown' || c === 'KeyS') { G.keys.down = true; e.preventDefault(); }
      else if (c === 'Space' || c === 'ArrowUp' || c === 'KeyW' || c === 'KeyX') {
        e.preventDefault();
        if (!G.keys.jumpHeld) { setJumpHold(true); tapJump(); }
      } else if (c === 'KeyZ') {
        e.preventDefault();
        if (!e.repeat) G.shootQueued = true;
      }
    }
    function onKeyUp(e) {
      var c = e.code;
      if (c === 'ArrowLeft' || c === 'KeyA') G.keys.left = false;
      else if (c === 'ArrowRight' || c === 'KeyD') G.keys.right = false;
      else if (c === 'ArrowDown' || c === 'KeyS') G.keys.down = false;
      else if (c === 'Space' || c === 'ArrowUp' || c === 'KeyW' || c === 'KeyX') setJumpHold(false);
    }
    window.addEventListener('keydown', onKeyDown, { signal: ac.signal });
    window.addEventListener('keyup', onKeyUp, { signal: ac.signal });
    window.addEventListener('blur', function () {
      G.keys.left = G.keys.right = G.keys.down = G.keys.jumpHeld = false;
    }, { signal: ac.signal });

    /* ── 준비 화면용 배경 스테이지 ───────────────── */
    G.stage = STAGES[0];
    G.plats = STAGES[0].plats.map(function (p, idx) { return { x: p[0], y: p[1], w: p[2], h: 16, idx: idx }; });
    G.player = newPlayer(STAGES[0].startX);
    syncHud();
    updateTitleResumeUi();
    G.lastTs = 0;
    G.rafId = window.requestAnimationFrame(frame);

    /* ── 테스트 훅 ────────────────────────────────── */
    window.__BP__ = {
      state: function () {
        var p = G.player;
        var trapped = 0, free = 0;
        for (var i = 0; i < G.monsters.length; i++) (G.monsters[i].trapped ? trapped++ : free++);
        return {
          state: G.state, win: G.win, score: G.score, stage: G.stageIdx + 1, lives: G.lives,
          chain: G.chain, chainTimer: G.chainTimer, monstersFree: free, monstersTrapped: trapped,
          bubbles: G.bubbles.length, trappedBubbles: G.bubbles.filter(function (b) { return b.trapped; }).length,
          items: G.items.length, chaser: G.chaserOn, chaserPos: G.chaser ? { x: Math.round(G.chaser.x), y: Math.round(G.chaser.y) } : null, timeLeft: G.stage ? Math.max(0, G.stage.hurry - G.stageTime) : 0,
          hurry: G.stage ? G.stage.hurry : 0,
          player: p ? { x: Math.round(p.px), y: Math.round(p.py), vy: Math.round(p.vy), dir: p.dir, grounded: p.grounded, riding: !!p.riding, invuln: p.invuln > 0 } : null,
          overlay: overlay.classList.contains('show'), overlayTitle: ovTitle.textContent,
          banner: bannerEl.textContent, best: G.best, totalStages: STAGES.length
        };
      },
      start: startGame,
      setPlayer: function (x, y) { var p = G.player; p.riding = null; p.px = x; p.py = y; p.vx = 0; p.vy = 0; p.grounded = false; p.ground = null; },
      trapAll: function () {
        var list = G.monsters.slice();
        for (var i = 0; i < list.length; i++) {
          var m = list[i];
          if (m.dead || m.trapped) continue;
          var b = { x: m.x, y: m.y - m.r - 4, vx: 0, vy: -20, r: 18, age: 0.5, life: 5.2, trapped: false, monster: null, burstT: 0, rideT: 0, riding: false, dead: false, wob: 0 };
          G.bubbles.push(b);
          captureMonster(b, m);
        }
      },
      items: function () { return G.items.map(function (it) { return { id: it.type.id, x: Math.round(it.x), y: Math.round(it.y), pts: it.type.pts, landed: it.landed }; }); },
      setStage: function (i) { if (G.state === 'playing') loadStage(clamp(i | 0, 0, STAGES.length - 1)); },
      hurryNow: function () { if (G.stage) G.stageTime = G.stage.hurry + 0.01; },
      setTime: function (t) { G.stageTime = Math.max(0, Number(t) || 0); },
      monsters: function () { return G.monsters.map(function (m) { return { type: m.type, x: Math.round(m.x), y: Math.round(m.y), trapped: m.trapped, dir: m.dir }; }); },
      bubbles: function () { return G.bubbles.map(function (b) { return { x: Math.round(b.x), y: Math.round(b.y), trapped: b.trapped, burstT: b.burstT, age: b.age }; }); },
      clearStage: function () {
        var copy = G.monsters.slice();
        for (var i = 0; i < copy.length; i++) {
          var m = copy[i];
          if (m.trapped && m.bubble) popBubble(m.bubble, true);
          else { m.dead = true; var idx = G.monsters.indexOf(m); if (idx >= 0) G.monsters.splice(idx, 1); }
        }
        if (G.monsters.length === 0) stageClear();
      },
      nextStage: function () { if (G.state === 'clear') { G.clearT = 0; } },
      addLife: function () { G.lives = Math.min(5, G.lives + 1); syncHud(); },
      kill: function () { var p = G.player; if (!p) return; p.invuln = 0; G.lives = 1; syncHud(); hitPlayer(0); },
      metrics: function () {
        return {
          scale: P_SCALE, bodyCy: P_BODY_CY, headCy: P_HEAD_CY, hurtR: P_HURT_R,
          canvasW: canvas.width, canvasH: canvas.height,
          canvasCssW: Math.round(canvas.getBoundingClientRect().width), canvasCssH: Math.round(canvas.getBoundingClientRect().height),
          stageW: Math.round(stageWrap.getBoundingClientRect().width), stageH: Math.round(stageWrap.getBoundingClientRect().height)
        };
      }
    };

    return {
      destroy: function () {
        G.destroyed = true;
        if (G.rafId) window.cancelAnimationFrame(G.rafId);
        if (ro) { try { ro.disconnect(); } catch (e1) {} }
        try { ac.abort(); } catch (e) {}
        if (window.__BP__) { try { delete window.__BP__; } catch (e2) { window.__BP__ = undefined; } }
      },
      save: {
        key: SAVE_KEY,
        hasProgress: function () { return G.state === 'playing' || G.state === 'clear'; },
        getState: getSaveState,
        summary: saveSummary,
        load: function (sv) { return loadSaveState(sv); },
        clear: clearSave,
        saved: savedSnapshot,
        wantsEntryPrompt: function () { return false; }
      }
    };
  }
})();
