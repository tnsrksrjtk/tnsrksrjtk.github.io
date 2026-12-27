/* 동구 아케이드 — 동구 퍼즐 버블 (정통 퍼즐 버블 · 버블 슈터)
   (동구 후르츠 머지를 대체한 신작 · 2026-12-27)
   · 동글동글 오락실 감성: 광택 거품 6색(하트·별·잎·물방울·보석·달) + 폭탄·무지개 거품
   · 벽에 튕기는 점선 조준선(뱅크샷 미리보기) · 귀여운 포탑 · 다음 거품 교체
   · 같은 색 3개 이상 매치 → 팡! · 공중에 뜬 거품 연쇄 낙하 · 콤보 점수
   · 천장이 서서히 내려오는 긴장감(위험선 + 경고 떨림) · 15개 수제 스테이지 · 난이도 3단계 ·
     자동 저장(localStorage) · DGSound 효과음 · Esc 일시정지 · 큰 화면 맞춤 */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };

  var W = 480, H = 640;
  var COLS = 12;                 /* 짝수 행 12칸 · 홀수 행 11칸 (엇갈린 육각 배열) */
  var R = 20;                    /* 거품 반지름 */
  var D = R * 2;                 /* 같은 행 칸 간격 */
  var ROW_H = Math.sqrt(3) * R;  /* 행 간격 ≈ 34.64 */
  var MAX_ROWS = 16;
  var CEIL_BASE = 16;            /* 천장 표면 기본 y */
  var SHOOTER_X = W / 2;
  var SHOOTER_Y = H - 54;
  var MUZZLE_LEN = 34;
  var DANGER_Y = 470;            /* 위험선 y — 거품 아래끝이 닿으면 게임 오버 */
  var SHOT_SPEED = 980;          /* 발사 속도 px/s */
  var MAX_AIM = 1.30;            /* ±74.5° */
  var AIM_KEY_SPEED = 1.9;       /* ←→ 키 조준 회전 rad/s */

  var BEST_KEY = 'best_puzzlebubble';
  var SAVE_KEY = 'save_puzzlebubble';
  var PROG_KEY = 'progress_puzzlebubble';

  var TAU = Math.PI * 2;
  var FONT = '"Jua","BM JUA","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';

  /* ── 거품 6색 (색 + 안쪽 아이콘으로 색약·작은 화면에서도 한눈에 구분) ── */
  var COLORS = [
    { key: 'heart',   name: '하트',   col: '#ff4d6d', hi: '#ffb3c1', lo: '#c41d46', ink: '#7a0d2a', glow: '#ff8fa6' },
    { key: 'star',    name: '별',     col: '#ffc531', hi: '#fff0a6', lo: '#d68a00', ink: '#7d5200', glow: '#ffe27a' },
    { key: 'leaf',    name: '잎',     col: '#3fd06a', hi: '#aef4c2', lo: '#178a3f', ink: '#0b5526', glow: '#8ff0ad' },
    { key: 'drop',    name: '물방울', col: '#2fa8ff', hi: '#b0e0ff', lo: '#0d5fc4', ink: '#073a80', glow: '#8fd4ff' },
    { key: 'diamond', name: '보석',   col: '#9f5bff', hi: '#d8bcff', lo: '#6425c7', ink: '#3c1284', glow: '#c9a6ff' },
    { key: 'moon',    name: '달',     col: '#ff8a3d', hi: '#ffd0a6', lo: '#c74f00', ink: '#7f3000', glow: '#ffbd8c' }
  ];
  var BOMB_DEF = { key: 'bomb', name: '폭탄', col: '#525b74', hi: '#a7b1cb', lo: '#1b2033', ink: '#0a0d1a', glow: '#ffb347' };
  var RAINBOW_DEF = { key: 'rainbow', name: '무지개', col: '#ff7ad1', hi: '#ffffff', lo: '#7a5cff', ink: '#3c2580', glow: '#ffffff' };

  /* ── 난이도 3단계: 천장 하강 속도(몇 샷마다 한 칸) · 사용 색 수(최대) ── */
  var DIFFS = {
    easy:   { id: 'easy',   label: '쉬움',  dropBase: 9, dropMin: 5, maxColors: 4, bomb: 0.07, rainbow: 0.07, icon: '🌱' },
    normal: { id: 'normal', label: '보통',  dropBase: 7, dropMin: 4, maxColors: 5, bomb: 0.055, rainbow: 0.055, icon: '⭐' },
    hard:   { id: 'hard',   label: '어려움', dropBase: 5, dropMin: 2, maxColors: 6, bomb: 0.045, rainbow: 0.045, icon: '🔥' }
  };
  var DIFF_ORDER = ['easy', 'normal', 'hard'];

  /* ── 15개 수제 스테이지 (짝수 행 12칸 · 홀수 행 11칸, 1~6 = 거품 색, . = 빈칸) ── */
  var STAGES = [
    { name: '첫걸음 아치', rows: [
      '...112233...',
      '..11222233.',
      '....1223....'
    ] },
    { name: '사탕 구름', rows: [
      '1111....2222',
      '11114442222',
      '..3333444...',
      '....333....'
    ] },
    { name: '무지개 다리', rows: [
      '....1122....',
      '...11122...',
      '...332211...',
      '....3322...'
    ] },
    { name: '체크 벽', rows: [
      '121212121212',
      '21212121212',
      '343434343434',
      '43434343434',
      '..12121212..'
    ] },
    { name: '반짝 별', rows: [
      '...223322...',
      '..11222211.',
      '....3344....',
      '...11331...',
      '....22......'
    ] },
    { name: '지그재그 계단', rows: [
      '1111........',
      '1111222....',
      '..2223333...',
      '....3334...',
      '....34455...'
    ] },
    { name: '하트 문', rows: [
      '.1111..1111.',
      '11111111111',
      '122222222221',
      '.122222221.',
      '..12333321..',
      '....3443...'
    ] },
    { name: '쌍둥이 탑', rows: [
      '1111....3333',
      '1111....333',
      '2222....4444',
      '2222....444',
      '555555555555'
    ] },
    { name: '피라미드', rows: [
      '....1111....',
      '...122221..',
      '...1233321..',
      '..12344321.',
      '..123454321.',
      '.1234554321'
    ] },
    { name: '눈사람', rows: [
      '...111111...',
      '..1111111..',
      '..12222221..',
      '..12333321.',
      '..12222221..',
      '...12221...',
      '....4554....'
    ] },
    { name: '물결 파도', rows: [
      '.1122334455.',
      '11223344556',
      '.1223344556.',
      '22334455661',
      '.2334455661.',
      '..344556611'
    ] },
    { name: '리본 나선', rows: [
      '112233445566',
      '.1223344556',
      '..233445566.',
      '...3445566.',
      '....455661..',
      '.....5661..',
      '......6612..'
    ] },
    { name: '왕관 성', rows: [
      '.11..22..33.',
      '.11..22..33',
      '112233445566',
      '.1234561234',
      '.1234554321.',
      '..234555432',
      '..123444321.',
      '...2344432.'
    ] },
    { name: '별자리 미로', rows: [
      '1.2.3.4.5.6.',
      '1.2.3.4.5.1',
      '6.1.2.3.4.5.',
      '5.6.1.2.3.4',
      '4.5.6.1.2.3.',
      '3.4.5.6.1.2',
      '2.3.4.5.6.1.',
      '1.2.3.4.5.6'
    ] },
    { name: '최종 보스 탑', rows: [
      '..12345612..',
      '.123456123.',
      '.1234561234.',
      '.1234561234',
      '123456123456',
      '1.3.5.2.4.6',
      '.6554433221.',
      '...23456...'
    ] }
  ];

  /* ── 헬퍼 ─────────────────────────────────────────── */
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
  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function rowCols(r) { return (r % 2 === 0) ? COLS : COLS - 1; }
  function cellX(r, c) { return R + c * D + ((r % 2) ? R : 0); }
  function cellY(r, ceilShift) { return CEIL_BASE + R + r * ROW_H + (ceilShift || 0); }

  /* ── 전용 스타일 ──────────────────────────────────── */
  function injectStyle() {
    if (document.getElementById('pb-style')) return;
    var st = document.createElement('style');
    st.id = 'pb-style';
    st.textContent = [
      '.theme-puzzlebubble{background:radial-gradient(circle at 50% 38%,#e0fbff 0%,#6fd6ff 44%,#6a7df0 100%)}',
      '.pb-root{width:100%;display:flex;flex-direction:column;align-items:center;gap:10px}',
      '.pb-stage-wrap{position:relative;width:100%;max-width:520px;aspect-ratio:480/640;border-radius:16px;overflow:hidden;border:4px solid #1f4c7a;background:#d9f4ff;box-shadow:0 0 0 2px rgba(140,220,255,.6),0 14px 30px rgba(8,30,70,.45);touch-action:none;user-select:none;-webkit-user-select:none}',
      '.pb-canvas{display:block;width:100%;height:100%;touch-action:none;cursor:crosshair}',
      '.pb-stage-wrap .result-overlay{border-radius:12px;background:rgba(14,42,84,.92);box-shadow:inset 0 0 0 2px rgba(140,220,255,.5);padding:12px 10px;overflow:auto}',
      '.pb-stage-wrap .ac-banner{left:50%;right:auto;top:26%;transform:translateX(-50%);width:max-content;max-width:92%;padding:7px 18px;border-radius:999px;background:rgba(18,52,102,.86);border:2px solid rgba(190,235,255,.6);box-shadow:0 4px 0 rgba(8,24,60,.45);color:#fff;text-shadow:none;font-family:' + FONT + ';font-size:clamp(17px,3.3vw,23px);line-height:1.3;letter-spacing:.01em;white-space:pre-line}',
      '.pb-stage-wrap .ac-banner.show{opacity:1}',
      '.pb-stage-wrap .ac-banner.clear{color:#b9ffe2;border-color:#5ef0c0}',
      '.pb-stage-wrap .ac-banner.warn{color:#ffd2a8;border-color:#ff9a5c}',
      '.pb-stage-wrap .result-overlay h3{font-family:' + FONT + ';font-size:clamp(22px,3.6vw,30px);line-height:1.12;margin-bottom:4px;text-shadow:0 0 18px rgba(120,220,255,.8),0 3px 0 rgba(8,24,60,.6)}',
      '.pb-stage-wrap .result-overlay p{font-size:12px;margin-bottom:6px;line-height:1.45;color:#e2f4ff}',
      '.pb-stage-wrap .result-overlay .big{font-size:clamp(28px,5vw,36px);margin-bottom:4px;font-family:' + FONT + ';color:#fff3b0;text-shadow:0 2px 0 rgba(8,24,60,.6)}',
      '.pb-stage-wrap .result-overlay .btn{min-height:44px;font-size:14px;font-weight:900;border-radius:12px;padding:7px 16px}',
      '.pb-stage-wrap .result-overlay .big[hidden],.pb-stage-wrap .result-overlay .new-record[hidden],.pb-ovresume[hidden],.pb-ovstage[hidden],.pb-diff[hidden],.pb-stages[hidden]{display:none!important}',
      '.pb-diff{display:flex;gap:6px;justify-content:center;margin:2px 0 7px}',
      '.pb-diff button{flex:1;max-width:112px;min-height:38px;border-radius:11px;border:2px solid rgba(160,225,255,.5);background:rgba(255,255,255,.1);color:#d7f1ff;font-family:' + FONT + ';font-weight:900;font-size:13px;cursor:pointer;padding:4px 6px}',
      '.pb-diff button.on{background:linear-gradient(180deg,#fff7c9,#ffd23d);color:#3a2a00;border-color:#fff;box-shadow:0 3px 0 #b37d00}',
      '.pb-stages{display:grid;grid-template-columns:repeat(5,1fr);gap:5px;width:100%;max-width:296px;margin:0 auto 7px}',
      '.pb-stages button{min-height:34px;border-radius:10px;border:2px solid rgba(160,225,255,.45);background:rgba(255,255,255,.1);color:#e8f7ff;font-family:' + FONT + ';font-weight:900;font-size:13px;cursor:pointer;padding:2px 0;line-height:1.05}',
      '.pb-stages button small{display:block;font-size:8.5px;font-weight:700;opacity:.85;letter-spacing:-.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 2px}',
      '.pb-stages button.on{background:linear-gradient(180deg,#c8f7ff,#5fd0f7);color:#062a45;border-color:#fff;box-shadow:0 3px 0 #1b6fa8}',
      '.pb-stages button.lock{opacity:.42;cursor:not-allowed}',
      '.pb-ovstage{margin:0 0 4px!important;font-weight:900;color:#fff2a8!important;font-size:12.5px!important}',
      '.pb-ovresume{margin:0 0 6px!important;font-size:11.5px!important;color:#b9ffe2!important;font-weight:800}',
      '.pb-stage-wrap .ov-actions{display:flex;flex-wrap:wrap;gap:6px;justify-content:center}',
      '.pb-controls{width:100%;max-width:520px;display:grid;grid-template-columns:1fr 1fr;gap:8px}',
      '.pb-ctl-row{grid-column:1 / span 2;display:grid;grid-template-columns:1fr 1.2fr 1fr;gap:8px}',
      '.pb-btn{min-height:52px;padding:6px 8px;border-radius:14px;font-family:' + FONT + ';font-weight:900;font-size:15px;line-height:1.15;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;white-space:nowrap}',
      '.pb-arrow{font-size:22px}',
      '.pb-swap{background:linear-gradient(180deg,#ffe8b0 0%,#ffc35a 55%,#e88a1a 100%);border-color:#7a4400;color:#3a2100;box-shadow:0 4px 0 #7a4400}',
      '.pb-fire{min-height:54px}',
      '.pb-menu{min-height:54px}',
      '.pb-btn.down{transform:translateY(2px);filter:brightness(1.08);box-shadow:0 1px 0 #0e3b68}',
      '.pb-hint{margin:0;font-size:12px;color:#e8f4ff;text-align:center;line-height:1.65;max-width:520px;word-break:keep-all}',
      '.pb-hint kbd{display:inline-block;font-family:var(--mono,monospace);font-size:10.5px;font-weight:900;background:#fff7d6;border:1.5px solid #ffc35a;border-bottom-width:2px;color:#3a2100;border-radius:5px;padding:0 4px}',
      /* ── PC 와이드: 게임판 왼쪽 + 슬림 조작 패널 오른쪽(248px 이하) ── */
      '@media (min-width:860px){',
      '  body.in-game .pb-root{display:grid!important;grid-template-columns:minmax(0,1fr) var(--aside-w,248px)!important;grid-template-rows:auto auto auto;gap:8px 10px!important;align-items:start;width:100%;max-width:none;margin:0}',
      '  body.in-game .pb-stage-wrap{grid-column:1;grid-row:1 / span 3;margin:0 auto;max-width:min(100%,calc((100dvh - 190px) * 0.75))}',
      '  body.in-game .pb-stage-wrap .result-overlay{padding:10px 8px}',
      '  body.in-game .pb-stage-wrap .result-overlay h3{font-size:22px}',
      '  body.in-game .pb-controls{grid-column:2;grid-row:1;max-width:none;width:100%;padding:8px 9px;background:rgba(8,30,70,.55);border:2px solid rgba(150,220,255,.34);border-radius:14px;gap:7px;box-shadow:inset 0 1px 0 rgba(210,240,255,.16)}',
      '  body.in-game .pb-btn{min-height:46px;font-size:13.5px;border-radius:12px}',
      '  body.in-game .pb-arrow{min-height:48px;font-size:21px}',
      '  body.in-game .pb-fire,body.in-game .pb-menu{min-height:50px}',
      '  body.in-game .pb-hint{grid-column:2;grid-row:2;max-width:none;width:100%;text-align:left;font-size:11.5px;line-height:1.6;color:#e8f4ff;background:rgba(255,255,255,.06);border:1px dashed rgba(150,220,255,.42);border-radius:12px;padding:7px 9px}',
      '  body.in-game .pb-root > #game-guide.one-line{grid-column:2;grid-row:3;max-width:none;width:100%;margin:0;padding:7px 9px;justify-content:flex-start;text-align:left;font-size:11px;line-height:1.5}',
      '  body.in-game #game-view:has(.pb-root){--game-w:calc((100dvh - 190px) * 0.75 + var(--aside-w,248px) + 10px)!important}',
      '}',
      '@media (min-width:860px) and (max-height:620px){',
      '  body.in-game .pb-stage-wrap{max-width:min(100%,calc((100dvh - 150px) * 0.75))}',
      '}',
      /* ── 모바일(세로) ── */
      '@media (max-width:859px) and (orientation:portrait){',
      '  body.in-game .pb-stage-wrap{max-width:min(100%,calc((100dvh - 350px) * 0.75))}',
      '}',
      /* ── 큰 화면(전체화면·줌) ── */
      'body.game-zoomed .pb-stage-wrap,#game-view:fullscreen .pb-stage-wrap{max-width:min(100%,calc((100dvh - 118px) * 0.75))!important}',
      'body.game-zoomed .pb-hint,body.game-zoomed .pb-root > #game-guide.one-line,#game-view:fullscreen .pb-hint,#game-view:fullscreen .pb-root > #game-guide.one-line{display:none!important}',
      '@media (min-width:860px){',
      '  body.game-zoomed .pb-root,#game-view:fullscreen .pb-root{grid-template-columns:minmax(0,1fr) 190px!important;grid-template-rows:auto!important}',
      '  body.game-zoomed .pb-stage-wrap,#game-view:fullscreen .pb-stage-wrap{grid-row:1!important}',
      '  body.game-zoomed .pb-controls,#game-view:fullscreen .pb-controls{grid-row:1!important}',
      '}',
      '@media (max-width:859px) and (orientation:portrait){',
      '  body.game-zoomed .pb-stage-wrap,#game-view:fullscreen .pb-stage-wrap{max-width:min(100%,calc((100dvh - 320px) * 0.75))!important}',
      '}',
      /* ── 모바일 가로(폰을 눕힌 화면): 게임판 왼쪽 + 조작 패널 오른쪽 2단 ── */
      '@media (orientation:landscape) and (max-width:859px){',
      '  body.in-game .pb-root{display:grid!important;grid-template-columns:minmax(0,1fr) clamp(148px,26vw,210px)!important;grid-template-rows:auto auto auto!important;gap:6px 8px!important;align-items:start;width:100%;max-width:none;margin:0}',
      '  body.in-game .pb-stage-wrap{grid-column:1;grid-row:1 / span 3;margin:0 auto;max-width:min(100%,calc((100dvh - 150px) * 0.75))}',
      '  body.in-game .pb-controls{grid-column:2;grid-row:1;max-width:none;width:100%;padding:7px 8px;background:rgba(8,30,70,.55);border:2px solid rgba(150,220,255,.34);border-radius:13px;gap:6px}',
      '  body.in-game .pb-ctl-row{gap:6px}',
      '  body.in-game .pb-btn{min-height:42px;font-size:13px;border-radius:11px}',
      '  body.in-game .pb-arrow{min-height:44px;font-size:20px}',
      '  body.in-game .pb-fire,body.in-game .pb-menu{min-height:46px}',
      '  body.in-game .pb-hint{grid-column:2;grid-row:2;max-width:none;width:100%;text-align:left;font-size:10.5px;line-height:1.5;padding:6px 8px;background:rgba(255,255,255,.06);border:1px dashed rgba(150,220,255,.42);border-radius:11px}',
      '  body.in-game .pb-root > #game-guide.one-line{grid-column:2;grid-row:3;max-width:none;width:100%;margin:0;padding:6px 8px;justify-content:flex-start;text-align:left;font-size:10.5px;line-height:1.45}',
      '  body.game-zoomed .pb-root,body.fs-on #game-view .pb-root{grid-template-columns:minmax(0,1fr) clamp(148px,26vw,210px)!important;grid-template-rows:auto!important;gap:6px 8px!important}',
      '  body.game-zoomed .pb-controls,#game-view:fullscreen .pb-controls{grid-row:1!important}',
      '  body.game-zoomed .pb-stage-wrap,#game-view:fullscreen .pb-stage-wrap{grid-row:1 / span 3!important;max-width:min(100%,calc((100dvh - 92px) * 0.75))!important}',
      '  body.fs-on #game-view .game-shell > .game-head{display:none!important}',
      '  body.fs-on #game-view #game-mount .pb-hint{display:none!important}',
      '}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ══════════════════════════════════════════════════ */
  /*  게임 상태 · 규칙                                  */
  /* ══════════════════════════════════════════════════ */
  var G = null;            /* mountGame 이 채우는 DOM·콜백 묶음 */
  var state = 'title';     /* title | playing | clear | over */
  var diff = 'normal';
  var stageIdx = 0;
  var score = 0, combo = 0, shotsTotal = 0, shotsSinceDrop = 0, pity = 0;
  var bestOverall = null;
  var progress = { unlocked: 1, best: {}, cleared: [] };
  var grid = [];
  var ceilShift = 0, ceilTarget = 0, dropRows = 0;
  var cur = null, next = null;
  var shot = null;
  var aim = 0;
  var recoil = 0, swapT = 0;
  var time = 0, timeSince = 0;
  var particles = [], popups = [], falling = [], rings = [], popAnims = [];
  var shakeT = 0, shakeMag = 0;
  var dangerLevel = 0, tickT = 0;
  var newRecord = false;
  var keys = { left: false, right: false };
  var bannerT = 0;
  var destroyed = false;

  /* HUD 갱신은 mountGame 쪽 함수로 위임 */
  function updateHud() { if (G && G.updateHud) G.updateHud(); }

  /* ── 진행도·기록 ── */
  function loadProgress() {
    var p = Arcade.storage.get(PROG_KEY, null);
    if (!p || typeof p !== 'object') p = {};
    p.unlocked = Math.max(1, Math.min(STAGES.length, Number(p.unlocked) || 1));
    if (!p.best || typeof p.best !== 'object') p.best = {};
    if (!Array.isArray(p.cleared)) p.cleared = [];
    progress = p;
    var sb = Arcade.storage.get(BEST_KEY, null);
    bestOverall = (sb === null || sb === undefined) ? null : Number(sb);
  }
  function saveProgress() { Arcade.storage.set(PROG_KEY, progress); }
  function bestForHud() {
    var b = bestOverall || 0;
    return b > 0 ? b : null;
  }

  /* ── 난이도별 천장 하강 간격(몇 샷마다 한 칸) ── */
  function dropEvery() {
    var d = DIFFS[diff] || DIFFS.normal;
    var v = d.dropBase - Math.floor(stageIdx / 4);
    return Math.max(d.dropMin, v);
  }

  /* ── 격자 ── */
  function makeEmptyGrid() {
    var g = [];
    for (var r = 0; r < MAX_ROWS; r++) {
      var row = new Array(rowCols(r));
      for (var c = 0; c < row.length; c++) row[c] = null;
      g.push(row);
    }
    return g;
  }
  function neighbors(r, c) {
    var out = [];
    var cols = rowCols(r);
    if (c > 0) out.push([r, c - 1]);
    if (c < cols - 1) out.push([r, c + 1]);
    for (var k = 0; k < 2; k++) {
      var rr = r + (k ? 1 : -1);
      if (rr < 0 || rr >= MAX_ROWS) continue;
      if (r % 2 === 0) {
        if (c - 1 >= 0 && c - 1 < rowCols(rr)) out.push([rr, c - 1]);
        if (c < rowCols(rr)) out.push([rr, c]);
      } else {
        if (c < rowCols(rr)) out.push([rr, c]);
        if (c + 1 < rowCols(rr)) out.push([rr, c + 1]);
      }
    }
    return out;
  }
  function gridCount() {
    var n = 0;
    for (var r = 0; r < MAX_ROWS; r++) for (var c = 0; c < grid[r].length; c++) if (grid[r][c]) n++;
    return n;
  }
  function paletteFor(b) {
    if (!b) return COLORS[0];
    if (b.k === 'bomb') return BOMB_DEF;
    if (b.k === 'rainbow') return RAINBOW_DEF;
    return COLORS[b.c] || COLORS[0];
  }

  /* ── 스테이지 시작/초기화 ── */
  function initStage(idx, d, noSave) {
    stageIdx = clamp(Math.floor(idx), 0, STAGES.length - 1);
    diff = DIFFS[d] ? d : 'normal';
    score = 0; combo = 0; shotsTotal = 0; shotsSinceDrop = 0; pity = 0;
    ceilShift = 0; ceilTarget = 0; dropRows = 0;
    grid = makeEmptyGrid();
    var def = STAGES[stageIdx];
    var cap = DIFFS[diff].maxColors;
    for (var r = 0; r < def.rows.length && r < MAX_ROWS; r++) {
      var s = def.rows[r];
      for (var c = 0; c < rowCols(r) && c < s.length; c++) {
        var ch = s.charAt(c);
        if (ch >= '1' && ch <= '6') {
          var col = (Number(ch) - 1);
          if (col >= cap) col = col % cap;   /* 난이도가 쉬우면 색 수를 줄여 색을 합친다 */
          grid[r][c] = { k: 'n', c: col, pop: 1, wob: 0 };
        }
      }
    }
    /* 안전장치: 천장과 끊어진 거품은 정리 */
    removeFloatingCells(true);
    shot = null; falling = []; particles = []; popups = []; rings = []; popAnims = [];
    aim = 0; recoil = 0; swapT = 0; time = 0; newRecord = false;
    shakeT = 0; dangerLevel = 0; tickT = 0;
    cur = pickQueueBubble(false);
    next = pickQueueBubble(true);
    state = 'playing';
    updateHud();
    if (!noSave) saveState();
  }

  /* ── 발사 대기 거품 뽑기 ── */
  function pickColor() {
    var seen = [0, 0, 0, 0, 0, 0], any = false, i;
    for (var r = 0; r < MAX_ROWS; r++) for (var c = 0; c < grid[r].length; c++) {
      var b = grid[r][c];
      if (b && b.k === 'n') { seen[b.c]++; any = true; }
    }
    var pool = [];
    if (any) { for (i = 0; i < COLORS.length; i++) if (seen[i] > 0) pool.push(i); }
    else { var cap = DIFFS[diff].maxColors; for (i = 0; i < cap; i++) pool.push(i); }
    return pool[randi(0, pool.length - 1)];
  }
  function pickQueueBubble(allowSpecial) {
    var d = DIFFS[diff] || DIFFS.normal;
    if (allowSpecial) {
      if (pity >= 10) {   /* 11번에 한 번은 꼭 특수 거품 */
        pity = 0;
        return Math.random() < 0.5 ? { k: 'bomb', c: -1 } : { k: 'rainbow', c: -1 };
      }
      var roll = Math.random();
      if (roll < d.bomb) { pity = 0; return { k: 'bomb', c: -1 }; }
      if (roll < d.bomb + d.rainbow) { pity = 0; return { k: 'rainbow', c: -1 }; }
      pity++;
    }
    return { k: 'n', c: pickColor() };
  }
  function parseQ(s) {
    if (!s || typeof s !== 'string') return null;
    var p = s.split(':');
    var kind = p[0] === 'bomb' ? 'bomb' : p[0] === 'rainbow' ? 'rainbow' : 'n';
    var c = Number(p[1]);
    if (kind === 'n') { if (!(c >= 0 && c < COLORS.length)) return null; return { k: 'n', c: c }; }
    return { k: kind, c: -1 };
  }

  /* ── 조준 거리 계산 ── */
  function aimDir() { return { dx: Math.sin(aim), dy: -Math.cos(aim) }; }
  function setAimFromPoint(px, py) {
    var dx = px - SHOOTER_X, dy = py - SHOOTER_Y;
    if (dy > -6) { aim = dx >= 0 ? MAX_AIM : -MAX_AIM; return; }
    aim = clamp(Math.atan2(dx, -dy), -MAX_AIM, MAX_AIM);
  }
  function swapBubbles() {
    if (state !== 'playing' || shot || !cur || !next) return;
    var tmp = cur; cur = next; next = tmp;
    swapT = 0.25;
    SND.play('swap');
  }

  /* ── 발사 ── */
  function fire() {
    if (state !== 'playing' || shot || !cur) return;
    var d = aimDir();
    var mx = SHOOTER_X + d.dx * MUZZLE_LEN, my = SHOOTER_Y + d.dy * MUZZLE_LEN;
    shot = { x: mx, y: my, dx: d.dx, dy: d.dy, k: cur.k, c: cur.c, bounces: 0, trail: [] };
    cur = next;
    next = pickQueueBubble(true);
    recoil = 1;
    SND.play('shot');
    /* 총구 불꽃 */
    for (var i = 0; i < 6; i++) {
      var a = Math.atan2(d.dy, d.dx) + rand(-0.5, 0.5), sp = rand(60, 180);
      particles.push({ x: mx, y: my, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(0.12, 0.25), max: 0.25, size: rand(2, 4.5), col: '#ffffff' });
    }
    updateHud();
  }

  function collideGridAt(x, y) {
    var r0 = Math.floor((y - CEIL_BASE - R - ceilShift) / ROW_H);
    var lim = (2 * R - 2) * (2 * R - 2);
    for (var r = Math.max(0, r0 - 1); r <= Math.min(MAX_ROWS - 1, r0 + 2); r++) {
      var row = grid[r];
      for (var c = 0; c < row.length; c++) {
        if (!row[c]) continue;
        var dx = x - cellX(r, c), dy = y - cellY(r, ceilShift);
        if (dx * dx + dy * dy < lim) return { r: r, c: c };
      }
    }
    return null;
  }

  /* 착탄 지점에서 가장 가까운 '붙을 수 있는' 빈 칸 찾기 */
  function findLandCell(x, y) {
    var best = null, bestD = 1e12;
    for (var r = 0; r < MAX_ROWS; r++) {
      var row = grid[r], cols = rowCols(r);
      var cy = cellY(r, ceilShift);
      if (Math.abs(cy - y) > ROW_H * 2.2) continue;
      for (var c = 0; c < cols; c++) {
        if (row[c]) continue;
        var attach = (r === 0);
        if (!attach) {
          var nb = neighbors(r, c);
          for (var k = 0; k < nb.length; k++) { if (grid[nb[k][0]][nb[k][1]]) { attach = true; break; } }
        }
        if (!attach) continue;
        var dx = cellX(r, c) - x, dy = cy - y;
        var d2 = dx * dx + dy * dy;
        if (d2 < bestD) { bestD = d2; best = { r: r, c: c }; }
      }
    }
    if (best) return best;
    /* 드물게 위 조건에 맞는 칸이 없으면 전체 빈 칸 중 가장 가까운 곳 */
    for (var r2 = 0; r2 < MAX_ROWS; r2++) {
      var row2 = grid[r2], cols2 = rowCols(r2), cy2 = cellY(r2, ceilShift);
      if (Math.abs(cy2 - y) > ROW_H * 2.2) continue;
      for (var c2 = 0; c2 < cols2; c2++) {
        if (row2[c2]) continue;
        var dx2 = cellX(r2, c2) - x, dy2 = cy2 - y, d22 = dx2 * dx2 + dy2 * dy2;
        if (d22 < bestD) { bestD = d22; best = { r: r2, c: c2 }; }
      }
    }
    return best;
  }

  /* ── 궤적 미리보기 (벽 튕김 포함) ── */
  function computePreview() {
    var d = aimDir();
    var x = SHOOTER_X + d.dx * MUZZLE_LEN, y = SHOOTER_Y + d.dy * MUZZLE_LEN;
    var dx = d.dx, dy = d.dy;
    var pts = [{ x: x, y: y }];
    var bounces = [];
    var step = 5, travelled = 0;
    var end = null, hitBubble = null;
    while (travelled < 1500) {
      x += dx * step; y += dy * step; travelled += step;
      if (x < R) { x = R + (R - x); dx = -dx; bounces.push({ x: R, y: y }); }
      else if (x > W - R) { x = (W - R) - (x - (W - R)); dx = -dx; bounces.push({ x: W - R, y: y }); }
      pts.push({ x: x, y: y });
      if (bounces.length > 4) break;
      var ceilY = CEIL_BASE + ceilShift;
      if (y - R <= ceilY) { end = { x: x, y: ceilY + R }; break; }
      var hit = collideGridAt(x, y);
      if (hit) { hitBubble = hit; end = { x: x, y: y }; break; }
      if (y > H + 20) break;
    }
    var cell = null;
    if (end) {
      var lc = findLandCell(end.x, end.y);
      if (lc) cell = { r: lc.r, c: lc.c, x: cellX(lc.r, lc.c), y: cellY(lc.r, ceilShift) };
    }
    return { pts: pts, bounces: bounces, end: end, cell: cell, hit: hitBubble };
  }

  /* ── 같은 색 무리 찾기 (무지개는 어떤 색과도 맞음) ── */
  function floodGroup(sr, sc, color) {
    if (!grid[sr][sc]) return [];
    var seen = {}, out = [], stack = [[sr, sc]];
    seen[sr + ',' + sc] = 1;
    while (stack.length) {
      var p = stack.pop();
      var b = grid[p[0]][p[1]];
      if (!b) continue;
      out.push({ r: p[0], c: p[1], b: b });
      var nb = neighbors(p[0], p[1]);
      for (var i = 0; i < nb.length; i++) {
        var key = nb[i][0] + ',' + nb[i][1];
        if (seen[key]) continue;
        var n = grid[nb[i][0]][nb[i][1]];
        if (!n) continue;
        if (n.k === 'rainbow' || (n.k === 'n' && n.c === color)) { seen[key] = 1; stack.push(nb[i]); }
      }
    }
    return out;
  }

  /* 천장과 끊긴(공중에 뜬) 거품 수집 */
  function collectFloating() {
    var attached = {};
    var stack = [];
    var c;
    for (c = 0; c < grid[0].length; c++) if (grid[0][c]) { attached['0,' + c] = 1; stack.push([0, c]); }
    while (stack.length) {
      var p = stack.pop();
      var nb = neighbors(p[0], p[1]);
      for (var i = 0; i < nb.length; i++) {
        var key = nb[i][0] + ',' + nb[i][1];
        if (attached[key]) continue;
        if (!grid[nb[i][0]][nb[i][1]]) continue;
        attached[key] = 1; stack.push(nb[i]);
      }
    }
    var rest = [];
    for (var r = 0; r < MAX_ROWS; r++) for (c = 0; c < grid[r].length; c++) {
      if (grid[r][c] && !attached[r + ',' + c]) rest.push({ r: r, c: c, b: grid[r][c] });
    }
    return rest;
  }
  function removeFloatingCells(silent) {
    var rest = collectFloating();
    for (var i = 0; i < rest.length; i++) grid[rest[i].r][rest[i].c] = null;
    return rest;
  }

  /* ── 효과 만들기 ── */
  function addPopup(x, y, text, color, life, size) {
    popups.push({ x: x, y: y, text: text, color: color || '#fff3b0', t: 0, life: life || 0.95, size: size || 20 });
  }
  function burst(x, y, col, n, power) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * TAU, sp = rand(40, power || 240);
      particles.push({
        x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
        life: rand(0.28, 0.62), max: 0.62, size: rand(2.5, 6), col: col || '#ffffff'
      });
    }
  }
  function addRing(x, y, r0, r1, col, life) {
    rings.push({ x: x, y: y, r0: r0, r1: r1, col: col || '#ffffff', t: 0, life: life || 0.35 });
  }
  function addShake(mag, t) { shakeMag = Math.max(shakeMag, mag); shakeT = Math.max(shakeT, t); }
  function showBanner(text, cls, dur) {
    if (!G || !G.banner) return;
    G.banner.textContent = text;
    G.banner.className = 'ac-banner show' + (cls ? ' ' + cls : '');
    bannerT = dur || 1.2;
  }

  /* ── 착탄 처리 ── */
  function landShot(x, y) {
    if (!shot) return;
    var sb = shot;
    shot = null;
    var cell = findLandCell(x, y);
    if (!cell) { doGameOver(); return; }
    var bub = { k: sb.k, c: sb.c, pop: 1, wob: 1 };
    grid[cell.r][cell.c] = bub;
    SND.play('place');
    shotsTotal++;
    var res = resolveLanding(cell.r, cell.c, bub);
    if (isDangerOver()) { doGameOver(); return; }
    if (gridCount() === 0) { doStageClear(); return; }
    if (!res.scored) {
      shotsSinceDrop++;
      if (shotsSinceDrop >= dropEvery()) {
        shotsSinceDrop = 0;
        dropCeiling();
        if (isDangerOver()) { doGameOver(); return; }
      }
    }
    updateHud();
    saveState();
  }

  function popGroupCells(cells, kindLabel) {
    if (!cells.length) return 0;
    var cx = 0, cy = 0, gain = 0, i;
    for (i = 0; i < cells.length; i++) {
      var o = cells[i];
      var px = cellX(o.r, o.c), py = cellY(o.r, ceilShift);
      cx += px; cy += py;
      grid[o.r][o.c] = null;
      var def = paletteFor(o.b);
      popAnims.push({ x: px, y: py, def: def, k: o.b.k, c: o.b.c, t: 0, life: 0.26 });
      burst(px, py, def.glow, o.b.k === 'n' ? 10 : 18, o.b.k === 'n' ? 230 : 320);
      var base = (o.b.k === 'n') ? 10 : 30;
      gain += base * combo;
    }
    cx /= cells.length; cy /= cells.length;
    score += gain;
    addPopup(cx, cy, '+' + gain, '#fff3b0', 0.95, 21);
    if (kindLabel) addPopup(cx, cy - 22, kindLabel, '#8ff0ff', 1.1, 16);
    if (combo >= 2) addPopup(cx, cy - 44, '콤보 x' + combo + '!', '#ffd23d', 1.15, 17);
    addRing(cx, cy, 8, 64, '#ffffff', 0.32);
    return gain;
  }

  function resolveLanding(r, c, bub) {
    var popped = [];
    if (bub.k === 'bomb') {
      /* 폭탄: 자기 자신 + 바로 둘레 6칸(반지름 3R)을 통째로 폭발 */
      var cx = cellX(r, c), cy = cellY(r, ceilShift);
      var lim = (3 * R + 2) * (3 * R + 2);
      for (var rr = Math.max(0, r - 2); rr <= Math.min(MAX_ROWS - 1, r + 2); rr++) {
        for (var cc = 0; cc < grid[rr].length; cc++) {
          if (!grid[rr][cc]) continue;
          var dx = cellX(rr, cc) - cx, dy = cellY(rr, ceilShift) - cy;
          if (dx * dx + dy * dy <= lim) popped.push({ r: rr, c: cc, b: grid[rr][cc] });
        }
      }
      SND.play('explosion');
      addShake(9, 0.32);
      addRing(cx, cy, 12, 92, '#ffb347', 0.4);
      burst(cx, cy, '#ffcf5a', 26, 380);
      burst(cx, cy, '#ff7a3d', 16, 300);
    } else if (bub.k === 'rainbow') {
      /* 무지개: 맞닿은 색 중 가장 많이 터지는 색으로 변신 */
      var cand = {};
      var nb = neighbors(r, c);
      for (var i = 0; i < nb.length; i++) {
        var n = grid[nb[i][0]][nb[i][1]];
        if (n && n.k === 'n') cand[n.c] = true;
      }
      var bestGrp = null;
      Object.keys(cand).forEach(function (k) {
        var grp = floodGroup(r, c, Number(k));
        if (!bestGrp || grp.length > bestGrp.length) bestGrp = grp;
      });
      if (bestGrp && bestGrp.length >= 3) popped = bestGrp;
    } else {
      var grp2 = floodGroup(r, c, bub.c);
      if (grp2.length >= 3) popped = grp2;
    }

    var scored = false, nPopped = 0, nDropped = 0;
    if (popped.length) {
      combo++;
      scored = true;
      nPopped = popped.length;
      var label = (bub.k === 'bomb') ? '💥 폭발!' : (bub.k === 'rainbow') ? '🌈 무지개!' : '';
      popGroupCells(popped, label);
      /* 매치 후 공중에 뜬 거품 연쇄 낙하 */
      var rest = removeFloatingCells(false);
      if (rest.length) {
        nDropped = rest.length;
        SND.play('drop');
        if (rest.length >= 3) SND.play('combo');
        var sx = 0, sy = 0, bonus = 0;
        for (var j = 0; j < rest.length; j++) {
          var o = rest[j];
          var fx = cellX(o.r, o.c), fy = cellY(o.r, ceilShift);
          sx += fx; sy += fy;
          var def2 = paletteFor(o.b);
          bonus += ((o.b.k === 'n') ? 20 : 30) * combo;
          falling.push({
            x: fx, y: fy, vx: rand(-70, 70), vy: rand(-150, -30),
            rot: 0, vr: rand(-7, 7), def: def2, k: o.b.k, c: o.b.c, delay: j * 0.03
          });
          burst(fx, fy, def2.glow, 4, 120);
        }
        sx /= rest.length; sy /= rest.length;
        score += bonus;
        addPopup(sx, Math.max(70, sy), '연쇄 낙하! +' + bonus, '#8ff0ff', 1.35, 20);
      }
      addShake(4, 0.16);
    } else {
      combo = 0;
    }
    updateHud();
    return { scored: scored, popped: nPopped, dropped: nDropped };
  }

  /* ── 천장 하강 ── */
  function dropCeiling() {
    if (dropRows >= MAX_ROWS - 8) return;
    dropRows++;
    ceilTarget += ROW_H;
    SND.play('drop');
    addShake(3, 0.18);
    addPopup(W / 2, Math.min(H - 140, ceilTarget + 74), '천장이 내려와요!', '#ffbd8c', 1.0, 17);
  }

  /* 위험선에 닿았는지 (논리 위치 = ceilTarget 기준) */
  function isDangerOver() {
    for (var r = 0; r < MAX_ROWS; r++) {
      var y = cellY(r, ceilTarget);
      if (y - R > DANGER_Y + 40) break;
      if (y + R >= DANGER_Y) {
        for (var c = 0; c < grid[r].length; c++) if (grid[r][c]) return true;
      }
    }
    return false;
  }
  function computeDangerLevel() {
    var lowest = 0;
    for (var r = MAX_ROWS - 1; r >= 0; r--) {
      var found = false;
      for (var c = 0; c < grid[r].length; c++) if (grid[r][c]) { found = true; break; }
      if (found) { lowest = cellY(r, ceilShift) + R; break; }
    }
    var gap = DANGER_Y - lowest;
    if (gap <= 0) return 1;
    return clamp(1 - gap / (ROW_H * 2.4), 0, 1);
  }

  /* ── 스테이지 클리어 / 게임 오버 ── */
  function updateBest() {
    var prevBest = (bestOverall === null || bestOverall === undefined) ? 0 : Number(bestOverall);
    newRecord = score > prevBest && score > 0;
    var bd = Number(progress.best[diff] || 0);
    if (score > bd) progress.best[diff] = score;
    if (score > prevBest) {
      bestOverall = score;
      Arcade.storage.set(BEST_KEY, score);
    }
    saveProgress();
  }
  function doStageClear() {
    if (state !== 'playing') return;
    state = 'clear';
    var bonus = 300 + (stageIdx + 1) * 30;
    score += bonus;
    updateBest();
    if (progress.unlocked < stageIdx + 2) progress.unlocked = Math.min(STAGES.length, stageIdx + 2);
    if (progress.cleared.indexOf(stageIdx) < 0) progress.cleared.push(stageIdx);
    saveProgress();
    Arcade.storage.remove(SAVE_KEY);
    SND.play('clear');
    window.setTimeout(function () { if (!destroyed) SND.play('win'); }, 160);
    addShake(5, 0.2);
    for (var i = 0; i < 16; i++) {
      burst(rand(60, W - 60), rand(120, 380), ['#ff4d6d', '#ffc531', '#3fd06a', '#2fa8ff', '#9f5bff', '#ff8a3d'][i % 6], 6, 300);
    }
    updateHud();
    if (G) G.showResult('clear', bonus);
  }
  function doGameOver() {
    if (state !== 'playing') return;
    state = 'over';
    updateBest();
    Arcade.storage.remove(SAVE_KEY);
    SND.play('gameover');
    addShake(10, 0.4);
    for (var r = 0; r < MAX_ROWS; r++) for (var c = 0; c < grid[r].length; c++) {
      if (grid[r][c]) burst(cellX(r, c), cellY(r, ceilShift), paletteFor(grid[r][c]).col, 2, 160);
    }
    updateHud();
    if (G) G.showResult('over');
  }

  /* ── 저장 ── */
  function saveState() {
    if (state !== 'playing') return;
    var st = getSaveState();
    if (st) Arcade.storage.set(SAVE_KEY, st);
  }
  function getSaveState() {
    if (state !== 'playing') return null;
    var last = -1;
    for (var r = 0; r < MAX_ROWS; r++) for (var c = 0; c < grid[r].length; c++) if (grid[r][c]) last = r;
    var g = [];
    for (r = 0; r <= last; r++) {
      var row = [];
      for (c = 0; c < grid[r].length; c++) {
        var b = grid[r][c];
        if (!b) { row.push(''); continue; }
        var kind = b.k === 'bomb' ? 1 : b.k === 'rainbow' ? 2 : 0;
        row.push(kind + ':' + b.c);
      }
      g.push(row.join(','));
    }
    function qs(q) { return q ? (q.k === 'n' ? 'n' : q.k) + ':' + q.c : ''; }
    return {
      v: 1, stage: stageIdx + 1, diff: diff, score: score, combo: combo, shots: shotsTotal,
      drop: shotsSinceDrop, pity: pity, ceilRow: dropRows, cur: qs(cur), next: qs(next), grid: g, ts: Date.now()
    };
  }
  function loadSaveState(sv) {
    if (!sv || !sv.stage) return false;
    initStage(Number(sv.stage) - 1, sv.diff || 'normal', true);
    grid = makeEmptyGrid();
    (sv.grid || []).forEach(function (line, r) {
      if (r >= MAX_ROWS || typeof line !== 'string') return;
      var parts = line.split(',');
      for (var c = 0; c < rowCols(r) && c < parts.length; c++) {
        var t = parts[c];
        if (!t) continue;
        var ab = t.split(':');
        var kind = ab[0] === '1' ? 'bomb' : ab[0] === '2' ? 'rainbow' : 'n';
        var col = kind === 'n' ? Number(ab[1]) : -1;
        if (kind === 'n' && !(col >= 0 && col < COLORS.length)) continue;
        grid[r][c] = { k: kind, c: col, pop: 0, wob: 0 };
      }
    });
    if (gridCount() === 0) return false;
    score = Number(sv.score) || 0;
    combo = Number(sv.combo) || 0;
    shotsTotal = Number(sv.shots) || 0;
    shotsSinceDrop = Number(sv.drop) || 0;
    pity = Number(sv.pity) || 0;
    dropRows = Number(sv.ceilRow) || 0;
    ceilShift = dropRows * ROW_H; ceilTarget = ceilShift;
    cur = parseQ(sv.cur) || pickQueueBubble(false);
    next = parseQ(sv.next) || pickQueueBubble(true);
    state = 'playing';
    shot = null; falling = []; particles = []; popups = []; rings = []; popAnims = [];
    aim = 0; recoil = 0; swapT = 0; newRecord = false;
    updateHud();
    saveState();
    return true;
  }

  /* ── 매 프레임 갱신 ── */
  function update(dt) {
    time += dt;
    timeSince += dt;
    if (swapT > 0) swapT = Math.max(0, swapT - dt);
    if (recoil > 0) recoil = Math.max(0, recoil - dt * 6);
    if (shakeT > 0) { shakeT = Math.max(0, shakeT - dt); if (shakeT <= 0) shakeMag = 0; }
    if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0 && G && G.banner) G.banner.classList.remove('show'); }

    /* 천장 미끄러짐 */
    if (ceilShift < ceilTarget) ceilShift = Math.min(ceilTarget, ceilShift + 240 * dt);

    if (state === 'playing') {
      /* 키보드 좌우 조준 */
      if (keys.left) aim = clamp(aim - AIM_KEY_SPEED * dt, -MAX_AIM, MAX_AIM);
      if (keys.right) aim = clamp(aim + AIM_KEY_SPEED * dt, -MAX_AIM, MAX_AIM);
      /* 날아가는 거품 */
      if (shot) stepShot(dt);
      /* 위험 경고 떨림 + 삐 소리 */
      dangerLevel = computeDangerLevel();
      if (dangerLevel > 0.55) {
        tickT -= dt;
        if (tickT <= 0) { SND.play('tick'); tickT = 0.42; }
      } else tickT = 0;
    } else {
      dangerLevel = state === 'over' ? 1 : computeDangerLevel();
    }

    /* 거품 등장 팝 애니메이션 */
    for (var r = 0; r < MAX_ROWS; r++) for (var c = 0; c < grid[r].length; c++) {
      var b = grid[r][c];
      if (b && b.pop > 0) b.pop = Math.max(0, b.pop - dt * 5);
      if (b && b.wob > 0) b.wob = Math.max(0, b.wob - dt * 3.2);
    }

    /* 떨어지는 거품 */
    for (var i = falling.length - 1; i >= 0; i--) {
      var f = falling[i];
      if (f.delay > 0) { f.delay -= dt; continue; }
      f.vy += 1500 * dt;
      f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.vr * dt;
      if (f.x < R) { f.x = R; f.vx = Math.abs(f.vx) * 0.6; }
      if (f.x > W - R) { f.x = W - R; f.vx = -Math.abs(f.vx) * 0.6; }
      if (f.y > H + 50) falling.splice(i, 1);
    }
    /* 파티클 */
    for (i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.vy += 380 * dt; p.vx *= (1 - 1.6 * dt);
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    /* 팝 애니메이션 */
    for (i = popAnims.length - 1; i >= 0; i--) {
      popAnims[i].t += dt;
      if (popAnims[i].t >= popAnims[i].life) popAnims.splice(i, 1);
    }
    /* 링 */
    for (i = rings.length - 1; i >= 0; i--) {
      rings[i].t += dt;
      if (rings[i].t >= rings[i].life) rings.splice(i, 1);
    }
    /* 점수 팝업 */
    for (i = popups.length - 1; i >= 0; i--) {
      var pp = popups[i];
      pp.t += dt; pp.y -= 34 * dt;
      if (pp.t >= pp.life) popups.splice(i, 1);
    }
  }

  function stepShot(dt) {
    var remain = SHOT_SPEED * dt;
    while (remain > 0 && shot) {
      var mv = Math.min(4, remain); remain -= mv;
      shot.x += shot.dx * mv; shot.y += shot.dy * mv;
      if (shot.x < R) { shot.x = R + (R - shot.x); shot.dx = -shot.dx; onBounce(); }
      else if (shot.x > W - R) { shot.x = (W - R) - (shot.x - (W - R)); shot.dx = -shot.dx; onBounce(); }
      var ceilY = CEIL_BASE + ceilShift;
      if (shot.y - R <= ceilY) { shot.y = ceilY + R; landShot(shot.x, shot.y); return; }
      if (collideGridAt(shot.x, shot.y)) { landShot(shot.x, shot.y); return; }
      if (shot.y > H + 60) { shot = null; return; }
    }
  }
  function onBounce() {
    if (!shot) return;
    shot.bounces++;
    SND.play('bounce');
    burst(shot.dx > 0 ? R : W - R, shot.y, '#ffffff', 3, 110);
  }

  /* ══════════════════════════════════════════════════ */
  /*  그리기                                            */
  /* ══════════════════════════════════════════════════ */
  var CFONT = '"Jua","BM JUA","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';

  function drawIcon(g, def, s, kind, shadow) {
    g.save();
    if (shadow) { g.translate(0, s * 0.12); }
    if (kind === 'bomb') {
      /* 폭탄 아이콘: 동그란 폭탄 + 심지 + 불꽃 */
      g.fillStyle = shadow ? 'rgba(0,0,0,.3)' : '#fff4cf';
      circle(g, 0, s * 0.16, s * 0.56); g.fill();
      if (!shadow) {
        g.fillStyle = 'rgba(255,255,255,.55)';
        g.beginPath(); g.ellipse(-s * 0.2, s * 0.0, s * 0.16, s * 0.1, -0.6, 0, TAU); g.fill();
        g.strokeStyle = '#6b4a1a'; g.lineWidth = Math.max(1.6, s * 0.14); g.lineCap = 'round';
        g.beginPath(); g.moveTo(s * 0.2, -s * 0.32); g.quadraticCurveTo(s * 0.5, -s * 0.55, s * 0.56, -s * 0.86); g.stroke();
        g.fillStyle = '#ffb347';
        for (var i = 0; i < 8; i++) {
          var a = i * Math.PI / 4 + time * 4, rr2 = i % 2 === 0 ? s * 0.34 : s * 0.14;
          g.beginPath(); g.arc(s * 0.58 + Math.cos(a) * rr2, -s * 0.9 + Math.sin(a) * rr2, s * (i % 2 === 0 ? 0.13 : 0.09), 0, TAU); g.fill();
        }
        g.fillStyle = '#fff3b0'; circle(g, s * 0.58, -s * 0.9, s * 0.15); g.fill();
      }
      g.restore(); return;
    }
    if (kind === 'rainbow') {
      g.fillStyle = shadow ? 'rgba(0,0,0,.28)' : '#ffffff';
      /* 반짝 별 + 작은 무지개 점 */
      g.beginPath();
      for (var k = 0; k < 10; k++) {
        var an = -Math.PI / 2 + k * Math.PI / 5, rad = k % 2 === 0 ? s * 0.95 : s * 0.42;
        var px = Math.cos(an) * rad, py = Math.sin(an) * rad;
        if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.closePath(); g.fill();
      if (!shadow) {
        g.fillStyle = 'rgba(255,255,255,.9)';
        circle(g, -s * 0.72, s * 0.72, s * 0.14); g.fill();
        circle(g, s * 0.74, s * 0.68, s * 0.12); g.fill();
      }
      g.restore(); return;
    }
    g.fillStyle = shadow ? 'rgba(0,0,0,.28)' : 'rgba(255,255,255,.96)';
    switch (def.key) {
      case 'heart':
        g.beginPath();
        g.moveTo(0, s * 0.86);
        g.bezierCurveTo(-s * 1.12, s * 0.14, -s * 1.02, -s * 0.78, -s * 0.44, -s * 0.74);
        g.bezierCurveTo(-s * 0.16, -s * 0.72, 0, -s * 0.48, 0, -s * 0.3);
        g.bezierCurveTo(0, -s * 0.48, s * 0.16, -s * 0.72, s * 0.44, -s * 0.74);
        g.bezierCurveTo(s * 1.02, -s * 0.78, s * 1.12, s * 0.14, 0, s * 0.86);
        g.closePath(); g.fill();
        break;
      case 'star':
        g.beginPath();
        for (var i2 = 0; i2 < 10; i2++) {
          var a2 = -Math.PI / 2 + i2 * Math.PI / 5, r2 = i2 % 2 === 0 ? s : s * 0.46;
          var x2 = Math.cos(a2) * r2, y2 = Math.sin(a2) * r2 + s * 0.06;
          if (i2 === 0) g.moveTo(x2, y2); else g.lineTo(x2, y2);
        }
        g.closePath(); g.fill();
        break;
      case 'leaf':
        g.beginPath();
        g.moveTo(0, -s * 0.96);
        g.bezierCurveTo(s * 0.82, -s * 0.5, s * 0.94, s * 0.32, 0, s * 0.96);
        g.bezierCurveTo(-s * 0.94, s * 0.32, -s * 0.82, -s * 0.5, 0, -s * 0.96);
        g.closePath(); g.fill();
        if (!shadow) {
          g.strokeStyle = 'rgba(20,110,55,.55)'; g.lineWidth = Math.max(1.4, s * 0.12); g.lineCap = 'round';
          g.beginPath(); g.moveTo(0, -s * 0.62); g.lineTo(0, s * 0.72); g.stroke();
          g.beginPath(); g.moveTo(0, -s * 0.1); g.lineTo(s * 0.36, -s * 0.42); g.stroke();
          g.beginPath(); g.moveTo(0, s * 0.22); g.lineTo(-s * 0.36, -s * 0.08); g.stroke();
        }
        break;
      case 'drop':
        g.beginPath();
        g.moveTo(0, -s * 0.98);
        g.bezierCurveTo(s * 0.5, -s * 0.3, s * 0.86, s * 0.06, s * 0.86, s * 0.32);
        g.arc(0, s * 0.32, s * 0.86, 0, Math.PI, false);
        g.bezierCurveTo(-s * 0.86, s * 0.06, -s * 0.5, -s * 0.3, 0, -s * 0.98);
        g.closePath(); g.fill();
        break;
      case 'diamond':
        g.beginPath();
        g.moveTo(0, -s * 0.95); g.lineTo(s * 0.82, -s * 0.2); g.lineTo(0, s * 0.95); g.lineTo(-s * 0.82, -s * 0.2);
        g.closePath(); g.fill();
        if (!shadow) {
          g.strokeStyle = 'rgba(70,30,140,.45)'; g.lineWidth = Math.max(1.2, s * 0.1); g.lineJoin = 'round';
          g.beginPath(); g.moveTo(-s * 0.82, -s * 0.2); g.lineTo(s * 0.82, -s * 0.2); g.moveTo(-s * 0.36, -s * 0.2); g.lineTo(0, -s * 0.95); g.lineTo(s * 0.36, -s * 0.2); g.lineTo(0, s * 0.95); g.stroke();
        }
        break;
      case 'moon':
        g.beginPath();
        g.arc(0, 0, s * 0.94, Math.PI * 0.28, Math.PI * 1.72, false);
        g.arc(s * 0.52, 0, s * 0.76, Math.PI * 1.56, Math.PI * 0.44, true);
        g.closePath(); g.fill();
        break;
      default:
        circle(g, 0, 0, s * 0.7); g.fill();
    }
    g.restore();
  }

  function rainbowFill(g, x, y, r) {
    var stops = ['#ff5f8a', '#ffc531', '#3fd06a', '#2fa8ff', '#9f5bff', '#ff8a3d', '#ff5f8a'];
    var i;
    if (g.createConicGradient) {
      var cg = g.createConicGradient(time * 1.8, x, y);
      for (i = 0; i < stops.length; i++) cg.addColorStop(i / (stops.length - 1), stops[i]);
      return cg;
    }
    var lg = g.createLinearGradient(x - r, y - r, x + r, y + r);
    for (i = 0; i < stops.length; i++) lg.addColorStop(i / (stops.length - 1), stops[i]);
    return lg;
  }

  function drawBubble(g, x, y, r, def, opt) {
    opt = opt || {};
    var kind = opt.k || 'n';
    var alpha = opt.alpha == null ? 1 : opt.alpha;
    g.save();
    g.globalAlpha = alpha;
    if (opt.scale && opt.scale !== 1) { g.translate(x, y); g.scale(opt.scale, opt.scale); g.translate(-x, -y); }
    if (opt.rot) { g.translate(x, y); g.rotate(opt.rot); g.translate(-x, -y); }

    if (kind === 'rainbow') {
      g.save();
      g.shadowColor = 'rgba(255,255,255,.95)'; g.shadowBlur = r * 0.55;
      circle(g, x, y, r); g.fillStyle = rainbowFill(g, x, y, r); g.fill();
      g.restore();
    } else {
      var grad = g.createRadialGradient(x - r * 0.36, y - r * 0.42, r * 0.1, x, y, r * 1.05);
      grad.addColorStop(0, def.hi); grad.addColorStop(0.46, def.col); grad.addColorStop(1, def.lo);
      circle(g, x, y, r); g.fillStyle = grad; g.fill();
    }
    /* 테두리 */
    circle(g, x, y, r - 1.4);
    g.lineWidth = Math.max(1.6, r * 0.11);
    g.strokeStyle = kind === 'rainbow' ? 'rgba(255,255,255,.95)' : def.ink;
    g.globalAlpha = alpha * 0.92; g.stroke();
    g.globalAlpha = alpha;
    /* 안쪽 베벨 링 */
    circle(g, x, y, r * 0.8);
    g.lineWidth = Math.max(1, r * 0.05); g.strokeStyle = 'rgba(255,255,255,.3)'; g.stroke();
    /* 유리 광택 */
    g.save();
    g.beginPath(); g.ellipse(x - r * 0.34, y - r * 0.42, r * 0.34, r * 0.19, -0.62, 0, TAU);
    g.fillStyle = 'rgba(255,255,255,.75)'; g.fill();
    g.beginPath(); g.arc(x + r * 0.38, y + r * 0.4, r * 0.11, 0, TAU);
    g.fillStyle = 'rgba(255,255,255,.42)'; g.fill();
    g.restore();
    /* 아이콘 */
    g.save();
    g.translate(x, y);
    drawIcon(g, def, r * 0.5, kind === 'rainbow' ? 'rainbow' : kind, true);
    drawIcon(g, def, r * 0.5, kind === 'rainbow' ? 'rainbow' : kind, false);
    g.restore();
    g.restore();
  }

  function drawBackground(g) {
    var bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#e9fbff'); bg.addColorStop(0.42, '#c9efff'); bg.addColorStop(1, '#a5dcff');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    var rg = g.createRadialGradient(W - 46, 74, 8, W - 46, 74, 190);
    rg.addColorStop(0, 'rgba(255,250,205,.7)'); rg.addColorStop(1, 'rgba(255,250,205,0)');
    g.fillStyle = rg; g.fillRect(0, 0, W, H);
    /* 폴카 도트 */
    g.fillStyle = 'rgba(255,255,255,.4)';
    for (var y = 30; y < H; y += 46) {
      var startX = ((Math.round(y / 46)) % 2) ? 20 : 43;
      for (var x = startX; x < W; x += 46) { g.beginPath(); g.arc(x, y, 4.2, 0, TAU); g.fill(); }
    }
    /* 천천히 떠다니는 반투명 큰 방울들 */
    for (var i = 0; i < 7; i++) {
      var bx = (i * 83 + 36) % W;
      var by = H - (((i * 131 + time * (10 + i * 2.5)) % (H + 90)) - 45);
      var br = 15 + (i % 3) * 9;
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2.4;
      g.beginPath(); g.arc(bx, by, br, 0, TAU); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.13)'; g.fill();
      g.beginPath(); g.arc(bx - br * 0.35, by - br * 0.38, br * 0.22, 0, TAU);
      g.fillStyle = 'rgba(255,255,255,.5)'; g.fill();
    }
    /* 바닥 구름 언덕 */
    g.fillStyle = 'rgba(255,255,255,.42)';
    g.beginPath(); g.ellipse(W / 2, H + 34, W * 0.82, 92, 0, 0, TAU); g.fill();
  }

  function drawWalls(g) {
    var wg = g.createLinearGradient(0, 0, 7, 0);
    wg.addColorStop(0, '#3a8fd8'); wg.addColorStop(0.5, '#9fdcff'); wg.addColorStop(1, '#3a8fd8');
    g.fillStyle = wg; g.fillRect(0, 0, 6, H); g.fillRect(W - 6, 0, 6, H);
    g.fillStyle = 'rgba(20,70,130,.5)';
    g.fillRect(6, 0, 1.5, H); g.fillRect(W - 7.5, 0, 1.5, H);
  }

  function drawCeiling(g) {
    var y0 = CEIL_BASE + ceilShift;
    var h = 40;
    var grd = g.createLinearGradient(0, y0 - h, 0, y0);
    grd.addColorStop(0, '#ffd36b'); grd.addColorStop(0.55, '#ff9a3d'); grd.addColorStop(1, '#e2701a');
    g.fillStyle = grd; g.fillRect(0, y0 - h, W, h);
    /* 사탕 줄무늬 */
    g.fillStyle = 'rgba(255,255,255,.22)';
    for (var x = 0; x < W; x += 40) g.fillRect(x + 14, y0 - h, 12, h - 4);
    /* 밑면 하이라이트 + 그림자 선 */
    g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(0, y0 - h + 2, W, 3);
    g.fillStyle = '#b4520a'; g.fillRect(0, y0 - 3, W, 3);
    /* 리벳 */
    for (var rx = 20; rx < W; rx += 40) {
      g.beginPath(); g.arc(rx, y0 - 15, 4.2, 0, TAU);
      g.fillStyle = '#fff3c9'; g.fill();
      g.lineWidth = 1.6; g.strokeStyle = 'rgba(140,60,0,.55)'; g.stroke();
    }
  }

  function drawDanger(g) {
    var y = DANGER_Y;
    var a = 0.55 + 0.32 * dangerLevel + 0.06 * Math.sin(time * 6);
    g.save();
    /* 흰 바탕 위 빨강-주황 경고 테이프 */
    g.fillStyle = 'rgba(255,255,255,.82)';
    g.fillRect(0, y - 4.5, W, 9);
    for (var x = 0, i = 0; x < W; x += 26, i++) {
      g.fillStyle = (i % 2 === 0) ? 'rgba(255,78,78,' + a + ')' : 'rgba(255,196,80,' + (a * 0.85) + ')';
      g.fillRect(x, y - 4.5, 26, 9);
    }
    g.strokeStyle = 'rgba(170,34,34,' + (0.55 + 0.35 * dangerLevel) + ')';
    g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(0, y - 4.5); g.lineTo(W, y - 4.5); g.moveTo(0, y + 4.5); g.lineTo(W, y + 4.5); g.stroke();
    if (dangerLevel > 0.2) {
      g.shadowColor = '#ff4d4d'; g.shadowBlur = 18 * dangerLevel;
      g.strokeStyle = 'rgba(255,80,80,' + (0.35 + 0.6 * dangerLevel) + ')';
      g.lineWidth = 3.5; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
      g.shadowBlur = 0;
    }
    /* 오른쪽 위험선 라벨 (작은 알약) */
    var lw = 66, lh = 19, lx = W - lw - 8, ly = y - lh - 6;
    g.fillStyle = 'rgba(255,248,240,.92)';
    rr(g, lx, ly, lw, lh, 9.5); g.fill();
    g.strokeStyle = 'rgba(200,50,50,.85)'; g.lineWidth = 1.6; rr(g, lx, ly, lw, lh, 9.5); g.stroke();
    g.font = '900 11.5px ' + CFONT;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(190,38,38,' + (0.8 + 0.2 * dangerLevel) + ')';
    g.fillText('⚠ 위험선', lx + lw / 2, ly + lh / 2 + 0.5);
    g.restore();
  }

  function drawGridBubbles(g) {
    var warnBand = DANGER_Y - ROW_H * 2.3;
    for (var r = 0; r < MAX_ROWS; r++) {
      var y = cellY(r, ceilShift);
      if (y - R > H + 10) break;
      for (var c = 0; c < grid[r].length; c++) {
        var b = grid[r][c];
        if (!b) continue;
        var x = cellX(r, c);
        var jx = 0;
        if (dangerLevel > 0.05 && y + R > warnBand) {
          jx = Math.sin(time * 36 + r * 1.3 + c * 0.7) * 1.9 * dangerLevel;
        }
        var def = paletteFor(b);
        var sc = 1;
        if (b.pop > 0) sc = 1 - 0.18 * Math.sin(b.pop * Math.PI);
        drawBubble(g, x + jx, y, R - 0.5, def, { k: b.k, scale: sc });
        if (dangerLevel > 0.4 && y + R > warnBand) {
          /* 위험 신호: 살짝 붉은 링 */
          circle(g, x + jx, y, R + 2.5);
          g.strokeStyle = 'rgba(255,70,70,' + (0.25 + 0.45 * dangerLevel * (0.6 + 0.4 * Math.sin(time * 10))) + ')';
          g.lineWidth = 2.4; g.stroke();
        }
      }
    }
  }

  function drawPopAnims(g) {
    for (var i = 0; i < popAnims.length; i++) {
      var o = popAnims[i];
      var p = o.t / o.life;
      var sc = 1 + p * 0.55;
      drawBubble(g, o.x, o.y, R - 0.5, o.def, { k: o.k, scale: sc, alpha: Math.max(0, 1 - p * p) });
      /* 하얀 섬광 */
      g.save(); g.globalAlpha = Math.max(0, 1 - p*1.6) * 0.7; g.fillStyle = '#ffffff';
      circle(g, o.x, o.y, R * (0.5 + p * 0.7)); g.fill(); g.restore();
    }
  }

  function drawFalling(g) {
    for (var i = 0; i < falling.length; i++) {
      var f = falling[i];
      if (f.delay > 0) continue;
      drawBubble(g, f.x, f.y, R - 0.5, f.def, { k: f.k, rot: f.rot, alpha: f.y > H - 40 ? clamp((H + 30 - f.y) / 70, 0, 1) : 1 });
    }
  }

  function drawRings(g) {
    for (var i = 0; i < rings.length; i++) {
      var o = rings[i], p = o.t / o.life;
      g.save();
      g.globalAlpha = Math.max(0, 1 - p) * 0.85;
      g.strokeStyle = o.col; g.lineWidth = 4 * (1 - p) + 1.5;
      g.beginPath(); g.arc(o.x, o.y, o.r0 + (o.r1 - o.r0) * (1 - Math.pow(1 - p, 2)), 0, TAU); g.stroke();
      g.restore();
    }
  }

  function drawParticles(g) {
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      var a = clamp(p.life / p.max, 0, 1);
      g.globalAlpha = a;
      g.fillStyle = p.col;
      g.beginPath(); g.arc(p.x, p.y, p.size * (0.5 + a * 0.5), 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
  }

  function drawTrajectory(g) {
    if (shot || state !== 'playing' || !cur) return;
    var pv = computePreview();
    var pts = pv.pts;
    var pal = paletteFor(cur);
    g.save();
    /* 점선 궤적 */
    g.shadowColor = cur.k === 'n' ? pal.col : '#ffffff'; g.shadowBlur = 7;
    for (var i = 2; i < pts.length; i += 3) {
      var f = i / pts.length;
      g.globalAlpha = 0.92 - f * 0.5;
      g.fillStyle = (i % 6 === 2) ? (cur.k === 'n' ? pal.hi : '#ffffff') : '#ffffff';
      g.beginPath(); g.arc(pts[i].x, pts[i].y, 3.1 - f * 1.3, 0, TAU); g.fill();
    }
    g.shadowBlur = 0;
    /* 조준 화살표 (총구 앞 45px 지점) */
    var ai = Math.min(pts.length - 2, 9);
    if (ai >= 1) {
      var ax = pts[ai].x, ay = pts[ai].y;
      var p0 = pts[Math.max(0, ai - 2)], p1 = pts[Math.min(pts.length - 1, ai + 1)];
      var ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);
      g.save();
      g.translate(ax, ay); g.rotate(ang);
      g.globalAlpha = 0.95; g.fillStyle = '#ffffff';
      g.shadowColor = pal.glow; g.shadowBlur = 8;
      g.beginPath(); g.moveTo(9, 0); g.lineTo(-6, -7); g.lineTo(-2, 0); g.lineTo(-6, 7); g.closePath(); g.fill();
      g.restore();
    }
    /* 벽 튕김 반짝이 */
    for (var b = 0; b < pv.bounces.length; b++) {
      var bp = pv.bounces[b];
      g.globalAlpha = 0.95; g.fillStyle = '#fff7b0';
      g.beginPath();
      for (var k = 0; k < 8; k++) {
        var a2 = k * Math.PI / 4, rr2 = k % 2 === 0 ? 8 : 3.2;
        var px = bp.x + Math.cos(a2) * rr2, py = bp.y + Math.sin(a2) * rr2;
        if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.closePath(); g.fill();
    }
    /* 착탄 예상 위치 고스트 */
    if (pv.cell) {
      g.globalAlpha = 0.92;
      circle(g, pv.cell.x, pv.cell.y, R - 1.5);
      g.fillStyle = cur.k === 'n' ? hexA(pal.col, 0.2) : 'rgba(255,255,255,.22)';
      g.fill();
      g.setLineDash([5, 4]);
      g.lineWidth = 2.4; g.strokeStyle = '#ffffff'; g.stroke();
      g.setLineDash([]);
      circle(g, pv.cell.x, pv.cell.y, R * 0.35);
      g.lineWidth = 1.6; g.strokeStyle = 'rgba(255,255,255,.8)'; g.stroke();
    }
    g.restore();
  }

  function drawShooter(g) {
    var sx = SHOOTER_X, sy = SHOOTER_Y;
    var d = aimDir();
    var mx = sx + d.dx * MUZZLE_LEN, my = sy + d.dy * MUZZLE_LEN;

    /* 받침 구름 */
    g.save();
    g.fillStyle = 'rgba(20,70,120,.18)';
    g.beginPath(); g.ellipse(sx, H - 10, 92, 14, 0, 0, TAU); g.fill();
    var cg = g.createLinearGradient(0, H - 52, 0, H - 8);
    cg.addColorStop(0, '#ffffff'); cg.addColorStop(1, '#c6e8ff');
    g.fillStyle = cg; g.strokeStyle = '#245a8c'; g.lineWidth = 3;
    rr(g, sx - 80, H - 46, 160, 40, 20); g.fill(); g.stroke();
    g.beginPath(); g.arc(sx - 58, H - 40, 17, 0, TAU); g.fill(); g.stroke();
    g.beginPath(); g.arc(sx + 58, H - 40, 17, 0, TAU); g.fill(); g.stroke();
    g.restore();

    /* 포신 (조준 각도로 회전, 반동 살짝 뒤로) */
    g.save();
    g.translate(sx, sy);
    g.rotate(aim);
    g.translate(0, recoil * 6);
    var bg = g.createLinearGradient(0, -MUZZLE_LEN - 12, 0, 4);
    bg.addColorStop(0, '#ffe08a'); bg.addColorStop(0.55, '#ff9a3d'); bg.addColorStop(1, '#e2701a');
    rr(g, -15, -MUZZLE_LEN - 6, 30, MUZZLE_LEN + 16, 13);
    g.fillStyle = bg; g.fill();
    g.lineWidth = 3; g.strokeStyle = '#7a3a00'; g.stroke();
    g.fillStyle = 'rgba(255,255,255,.4)';
    rr(g, -9, -MUZZLE_LEN, 5, MUZZLE_LEN, 2.5); g.fill();
    g.fillStyle = '#ffd36b';
    rr(g, -15, -MUZZLE_LEN - 6, 30, 10, 5); g.fill();
    g.strokeStyle = '#7a3a00'; g.lineWidth = 2.4; rr(g, -15, -MUZZLE_LEN - 6, 30, 10, 5); g.stroke();
    g.restore();

    /* 포신 끝의 현재 거품 */
    if (cur) {
      var pal = paletteFor(cur);
      var sc = 1 + (swapT > 0 ? -0.12 * Math.sin(swapT * Math.PI * 4) : 0);
      drawBubble(g, mx, my, R - 1, pal, { k: cur.k, scale: sc });
    }

    /* 귀여운 포탑 캐릭터 몸통 */
    g.save();
    g.translate(sx, sy + 12);
    var bodySq = 1 - recoil * 0.08;
    g.scale(1 + recoil * 0.05, bodySq);
    /* 발/손 */
    g.fillStyle = '#3fc4ad'; g.strokeStyle = '#14535e'; g.lineWidth = 2.6;
    circle(g, -30, 12, 9); g.fill(); g.stroke();
    circle(g, 30, 12, 9); g.fill(); g.stroke();
    /* 몸통 */
    var bodyG = g.createRadialGradient(-9, -12, 4, 0, 0, 34);
    bodyG.addColorStop(0, '#c6f9ec'); bodyG.addColorStop(0.5, '#5ad6bd'); bodyG.addColorStop(1, '#1f9d8c');
    circle(g, 0, 0, 30); g.fillStyle = bodyG; g.fill();
    g.lineWidth = 3; g.strokeStyle = '#14535e'; g.stroke();
    /* 머리 위 싹 */
    g.fillStyle = '#3fd06a'; g.strokeStyle = '#0b5526'; g.lineWidth = 2;
    g.beginPath(); g.ellipse(-5, -33, 7, 4.5, -0.6, 0, TAU); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(5, -34, 7, 4.5, 0.6, 0, TAU); g.fill(); g.stroke();
    /* 볼터치 */
    g.fillStyle = 'rgba(255,120,150,.55)';
    circle(g, -17, 5, 5); g.fill(); circle(g, 17, 5, 5); g.fill();
    /* 눈 (조준 방향을 바라봄) */
    var lookX = d.dx * 2.6, lookY = d.dy * 2.2;
    [-10, 10].forEach(function (ex) {
      g.fillStyle = '#ffffff'; circle(g, ex, -4, 7.5); g.fill();
      g.lineWidth = 2; g.strokeStyle = '#14535e'; g.stroke();
      g.fillStyle = '#12303a'; circle(g, ex + lookX, -4 + lookY, 3.6); g.fill();
      g.fillStyle = '#ffffff'; circle(g, ex + lookX - 1.2, -4 + lookY - 1.4, 1.2); g.fill();
    });
    /* 입 */
    g.strokeStyle = '#14535e'; g.lineWidth = 2.2; g.lineCap = 'round';
    g.beginPath(); g.arc(0, 7, 5, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
    g.restore();

    /* 다음 거품 도크 (탭하면 교체) */
    g.save();
    g.fillStyle = 'rgba(255,255,255,.78)';
    g.strokeStyle = '#2a6fa8'; g.lineWidth = 2.6;
    rr(g, 12, H - 78, 94, 66, 18); g.fill(); g.stroke();
    g.fillStyle = '#1f4c7a'; g.font = '900 11px ' + CFONT; g.textAlign = 'center'; g.textBaseline = 'top';
    g.fillText('다음 ⇄', 59, H - 72);
    if (next) drawBubble(g, 59, H - 36, 17, paletteFor(next), { k: next.k });
    g.restore();
  }

  function drawPopups(g) {
    for (var i = 0; i < popups.length; i++) {
      var p = popups[i], f = p.t / p.life;
      var a = f < 0.75 ? 1 : Math.max(0, 1 - (f - 0.75) / 0.25);
      var sc = f < 0.16 ? 0.6 + (f / 0.16) * 0.5 : 1.1 - Math.min(0.1, (f - 0.16));
      g.save();
      g.globalAlpha = a;
      g.translate(p.x, p.y); g.scale(sc, sc);
      g.font = '900 ' + p.size + 'px ' + CFONT;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 5; g.strokeStyle = 'rgba(15,40,80,.85)'; g.lineJoin = 'round';
      g.strokeText(p.text, 0, 0);
      g.fillStyle = p.color; g.fillText(p.text, 0, 0);
      g.restore();
    }
  }

  function drawDangerVignette(g) {
    if (dangerLevel <= 0.35) return;
    var a = (dangerLevel - 0.35) * 0.55 * (0.75 + 0.25 * Math.sin(time * 8));
    var vg = g.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.72);
    vg.addColorStop(0, 'rgba(255,60,60,0)'); vg.addColorStop(1, 'rgba(255,50,50,' + a + ')');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
  }

  function draw(g) {
    g.save();
    if (shakeT > 0 && shakeMag > 0) {
      g.translate(rand(-1, 1) * shakeMag, rand(-1, 1) * shakeMag);
    }
    drawBackground(g);
    drawCeiling(g);
    drawGridBubbles(g);
    drawPopAnims(g);
    drawFalling(g);
    drawRings(g);
    drawParticles(g);
    drawWalls(g);
    drawDanger(g);
    drawTrajectory(g);
    drawShooter(g);
    /* 날아가는 거품 + 꼬리 */
    if (shot) {
      var pal = paletteFor(shot);
      for (var i = 1; i <= 4; i++) {
        var tx = shot.x - shot.dx * i * 11, ty = shot.y - shot.dy * i * 11;
        g.save(); g.globalAlpha = 0.22 - i * 0.045;
        g.fillStyle = shot.k === 'n' ? pal.hi : '#ffffff';
        circle(g, tx, ty, R * (1 - i * 0.12)); g.fill(); g.restore();
      }
      drawBubble(g, shot.x, shot.y, R - 0.5, pal, { k: shot.k });
    }
    drawPopups(g);
    drawDangerVignette(g);
    g.restore();
  }

  /* ══════════════════════════════════════════════════ */
  /*  등록 & 화면 부착                                   */
  /* ══════════════════════════════════════════════════ */
  Arcade.register({
    id: 'puzzlebubble',
    title: '동구 퍼즐 버블',
    emoji: '🫧',
    theme: 'puzzlebubble',
    tags: ['퍼즐', '아케이드', '클래식'],
    desc: '동글동글한 거품을 쏘아 같은 색 3개 이상 맞추면 팡! 벽에 튕기는 조준선으로 천장의 거품을 떼어내고, 공중에 뜬 거품을 연쇄 낙하시키세요. 폭탄·무지개 거품과 15개 스테이지, 난이도 3단계, 자동 저장까지!',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    controls: '마우스 조준·클릭 발사 · ←→ 조준 · Space/↑ 발사 · 우클릭/S 교체 · Esc 일시정지',
    mount: function (root) {
      injectStyle();
      return mountGame(root);
    }
  });

  function lowestY() {
    var low = 0;
    for (var r = 0; r < MAX_ROWS; r++) for (var c = 0; c < grid[r].length; c++) {
      if (grid[r][c]) low = Math.max(low, cellY(r, ceilShift) + R);
    }
    return low;
  }

  function mountGame(root) {
    root.innerHTML =
      '<div class="game-shell">' +
        '<div class="game-head">' +
          '<div>' +
            '<h1>🫧 동구 퍼즐 버블</h1>' +
            '<p class="sub">같은 색 거품 3개를 맞추면 팡! 벽을 튕겨 천장 거품을 떼어내세요.</p>' +
          '</div>' +
          '<div class="hud">' +
            '<div class="pill hot"><span class="lbl">점수</span><span class="val" id="pb-score">0</span></div>' +
            '<div class="pill"><span class="lbl">최고</span><span class="val" id="pb-best">-</span></div>' +
            '<div class="pill"><span class="lbl">스테이지</span><span class="val" id="pb-stage">1/15</span></div>' +
            '<div class="pill"><span class="lbl">천장까지</span><span class="val" id="pb-drop">-</span></div>' +
          '</div>' +
        '</div>' +
        '<div class="pb-root">' +
          '<div class="pb-stage-wrap" id="pb-stagew">' +
            '<canvas class="pb-canvas" id="pb-canvas" role="img" aria-label="동구 퍼즐 버블 게임 화면"></canvas>' +
            '<div class="ac-banner" id="pb-banner" aria-live="polite"></div>' +
            '<div class="result-overlay show" id="pb-overlay" role="dialog" aria-label="동구 퍼즐 버블">' +
              '<h3 id="pb-ovtitle">🫧 동구 퍼즐 버블</h3>' +
              '<p id="pb-ovsub"></p>' +
              '<div class="pb-diff" id="pb-diff" role="group" aria-label="난이도"></div>' +
              '<div class="pb-stages" id="pb-stages" role="group" aria-label="스테이지 선택"></div>' +
              '<p class="pb-ovstage" id="pb-ovstage"></p>' +
              '<p class="pb-ovresume" id="pb-ovresume" hidden></p>' +
              '<div class="new-record" id="pb-newrec" hidden>🏆 새 기록!</div>' +
              '<div class="big" id="pb-ovscore" hidden>0</div>' +
              '<div class="ov-actions" id="pb-ovactions"></div>' +
            '</div>' +
          '</div>' +
          '<div class="pb-controls">' +
            '<div class="pb-ctl-row">' +
              '<button class="btn pb-btn pb-arrow" type="button" id="pb-left" aria-label="왼쪽으로 조준">◀</button>' +
              '<button class="btn pb-btn pb-swap" type="button" id="pb-swap" aria-label="다음 거품과 교체">⇄ 교체</button>' +
              '<button class="btn pb-btn pb-arrow" type="button" id="pb-right" aria-label="오른쪽으로 조준">▶</button>' +
            '</div>' +
            '<button class="btn primary pb-btn pb-fire" type="button" id="pb-fire" aria-label="거품 발사">💥 발사</button>' +
            '<button class="btn pb-btn pb-menu" type="button" id="pb-menu" aria-label="스테이지 선택">☰ 단계</button>' +
          '</div>' +
          '<p class="pb-hint">PC: 마우스 조준·클릭 발사 · <kbd>←</kbd><kbd>→</kbd> 조준 · <kbd>Space</kbd>/<kbd>↑</kbd> 발사 · 우클릭/<kbd>S</kbd> 교체 · <kbd>Esc</kbd> 일시정지 · 모바일: 화면을 끌어 조준하고 떼면 발사</p>' +
        '</div>' +
      '</div>';

    var $ = function (id) { return root.querySelector('#' + id); };
    var canvas = $('pb-canvas');
    var ctx = canvas.getContext('2d');
    var overlay = $('pb-overlay');
    var ovTitle = $('pb-ovtitle');
    var ovSub = $('pb-ovsub');
    var ovDiff = $('pb-diff');
    var ovStages = $('pb-stages');
    var ovStage = $('pb-ovstage');
    var ovResume = $('pb-ovresume');
    var ovNewRec = $('pb-newrec');
    var ovScore = $('pb-ovscore');
    var ovActions = $('pb-ovactions');
    var bannerEl = $('pb-banner');
    var scoreEl = $('pb-score');
    var bestEl = $('pb-best');
    var stageEl = $('pb-stage');
    var dropEl = $('pb-drop');
    var leftBtn = $('pb-left'), rightBtn = $('pb-right'), swapBtn = $('pb-swap'), fireBtn = $('pb-fire'), menuBtn = $('pb-menu');

    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var ac = new AbortController();
    var rafId = 0, lastTs = 0;
    var readySave = null;
    var savedState = null;
    var selDiff = 'normal';
    var selStage = 0;
    var pointerActive = false;

    destroyed = false;
    G = { banner: bannerEl, showResult: showResult, updateHud: updateHud };

    /* ── HUD ── */
    function updateHud() {
      if (!scoreEl) return;
      scoreEl.textContent = Arcade.fmtNumber(state === 'title' ? 0 : score);
      var b = bestForHud();
      bestEl.textContent = b === null ? '-' : Arcade.fmtNumber(b);
      stageEl.textContent = (state === 'title' ? selStage + 1 : stageIdx + 1) + '/' + STAGES.length;
      if (state === 'playing') {
        var left = Math.max(0, dropEvery() - shotsSinceDrop);
        dropEl.textContent = left + '샷';
      } else {
        dropEl.textContent = '-';
      }
    }

    /* ── 오버레이: 난이도·스테이지 버튼 ── */
    function renderDiffButtons() {
      ovDiff.innerHTML = DIFF_ORDER.map(function (id) {
        var d = DIFFS[id];
        return '<button type="button" data-diff="' + id + '" class="' + (id === selDiff ? 'on' : '') + '" aria-pressed="' + (id === selDiff) + '">' + d.icon + ' ' + d.label + '</button>';
      }).join('');
    }
    function renderStageButtons() {
      var html = '';
      for (var i = 0; i < STAGES.length; i++) {
        var locked = (i + 1) > progress.unlocked;
        var cleared = progress.cleared.indexOf(i) >= 0;
        html += '<button type="button" data-stage="' + i + '" class="' + (i === selStage ? 'on ' : '') + (locked ? 'lock' : '') + '"' + (locked ? ' disabled aria-disabled="true"' : '') + '>' +
          (locked ? '🔒' : (i + 1) + (cleared ? '✓' : '')) +
          '<small>' + STAGES[i].name + '</small></button>';
      }
      ovStages.innerHTML = html;
    }
    function updateOvStage() {
      var d = DIFFS[selDiff];
      ovStage.textContent = '스테이지 ' + (selStage + 1) + ' · ' + STAGES[selStage].name + ' · ' + d.label +
        ' (천장 ' + dropEveryFor(selStage, selDiff) + '샷 · ' + d.maxColors + '색)';
    }
    function dropEveryFor(idx, dId) {
      var d = DIFFS[dId] || DIFFS.normal;
      return Math.max(d.dropMin, d.dropBase - Math.floor(idx / 4));
    }

    /* ── 오버레이: 타이틀 ── */
    function showTitleOverlay() {
      state = 'title';
      var sv = Arcade.storage.get(SAVE_KEY, null);
      savedState = (sv && sv.stage && sv.grid && sv.grid.length) ? sv : null;
      ovTitle.textContent = '🫧 동구 퍼즐 버블';
      ovSub.innerHTML = '같은 색 거품 3개를 맞추면 팡!<br>벽에 튕기는 조준선으로 천장 거품을 떼어내세요.';
      ovDiff.hidden = false; ovStages.hidden = false;
      ovStage.hidden = false; ovResume.hidden = true;
      ovScore.hidden = true; ovNewRec.hidden = true;
      renderDiffButtons(); renderStageButtons(); updateOvStage();
      var html = '<button class="btn primary" type="button" data-act="start">▶ 시작하기</button>';
      if (savedState) {
        var sd = DIFFS[savedState.diff] || DIFFS.normal;
        ovResume.hidden = false;
        ovResume.textContent = '💾 저장된 게임: 스테이지 ' + savedState.stage + ' · ' + Arcade.fmtNumber(savedState.score || 0) + '점 (' + sd.label + ')';
        html += '<button class="btn" type="button" data-act="resume">💾 이어하기</button>';
      }
      ovActions.innerHTML = html;
      overlay.classList.add('show');
      updateHud();
    }
    function hideOverlay() {
      overlay.classList.remove('show');
    }

    /* ── 오버레이: 결과(클리어/게임오버) ── */
    function showResult(kind, bonus) {
      if (kind === 'clear') {
        ovTitle.textContent = '🎉 STAGE CLEAR!';
        ovSub.innerHTML = '스테이지 ' + (stageIdx + 1) + ' · ' + STAGES[stageIdx].name +
          (stageIdx >= STAGES.length - 1 ? '<br>🏆 모든 스테이지를 클리어했습니다!' : '') +
          '<br>클리어 보너스 +' + Arcade.fmtNumber(bonus || 0) + '점';
      } else {
        ovTitle.textContent = '💥 GAME OVER';
        ovSub.innerHTML = '위험선까지 거품이 내려왔어요!<br>스테이지 ' + (stageIdx + 1) + ' · ' + STAGES[stageIdx].name + ' (' + DIFFS[diff].label + ')';
      }
      ovDiff.hidden = true; ovStages.hidden = true; ovStage.hidden = true; ovResume.hidden = true;
      ovScore.hidden = false; ovScore.textContent = Arcade.fmtNumber(score) + '점';
      ovNewRec.hidden = !newRecord;
      var html = '';
      if (kind === 'clear' && stageIdx < STAGES.length - 1) html += '<button class="btn primary" type="button" data-act="next">▶ 다음 스테이지</button>';
      html += '<button class="btn' + (kind === 'over' ? ' primary' : '') + '" type="button" data-act="retry">🔄 다시 도전</button>';
      html += '<button class="btn" type="button" data-act="menustages">☰ 단계 선택</button>';
      ovActions.innerHTML = html;
      overlay.classList.add('show');
      updateHud();
    }

    function startSelected() {
      savedState = null;
      initStage(selStage, selDiff);
      hideOverlay();
    }

    /* ── 오버레이 클릭 위임 ── */
    overlay.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('button') : null;
      if (!t || !overlay.contains(t)) return;
      if (t.hasAttribute('data-diff')) {
        selDiff = t.getAttribute('data-diff');
        SND.play('click');
        renderDiffButtons(); updateOvStage();
        return;
      }
      if (t.hasAttribute('data-stage')) {
        if (t.disabled) return;
        selStage = clamp(Number(t.getAttribute('data-stage')) || 0, 0, STAGES.length - 1);
        SND.play('click');
        renderStageButtons(); updateOvStage();
        return;
      }
      var act = t.getAttribute('data-act');
      if (!act) return;
      SND.play('click');
      if (act === 'start') { startSelected(); return; }
      if (act === 'resume' && savedState) {
        if (loadSaveState(savedState)) { readySave = savedState; hideOverlay(); renderDiffButtons(); renderStageButtons(); updateHud(); }
        else showTitleOverlay();
        return;
      }
      if (act === 'next') { selStage = Math.min(STAGES.length - 1, stageIdx + 1); initStage(stageIdx + 1, diff); hideOverlay(); return; }
      if (act === 'retry') { initStage(stageIdx, diff); hideOverlay(); return; }
      if (act === 'menustages') {
        if (state === 'playing') { saveState(); }
        selDiff = diff; selStage = stageIdx;
        showTitleOverlay();
        return;
      }
    });

    /* ── 입력 ── */
    function canvasPoint(e) {
      var r = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - r.left) / r.width * W,
        y: (e.clientY - r.top) / r.height * H
      };
    }
    function inDock(p) { return p.x >= 6 && p.x <= 112 && p.y >= H - 86 && p.y <= H - 6; }

    canvas.addEventListener('pointerdown', function (e) {
      if (state !== 'playing') return;
      e.preventDefault();
      var p = canvasPoint(e);
      if (inDock(p)) { swapBubbles(); return; }
      pointerActive = true;
      setAimFromPoint(p.x, p.y);
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      if (e.pointerType === 'mouse') {
        fire();
        pointerActive = false;
      }
    }, { signal: ac.signal });

    canvas.addEventListener('pointermove', function (e) {
      if (state !== 'playing') return;
      var p = canvasPoint(e);
      if (e.pointerType === 'mouse' || pointerActive) setAimFromPoint(p.x, p.y);
    }, { signal: ac.signal });

    canvas.addEventListener('pointerup', function (e) {
      if (state !== 'playing' || !pointerActive) return;
      pointerActive = false;
      var p = canvasPoint(e);
      if (!inDock(p)) { setAimFromPoint(p.x, p.y); fire(); }
    }, { signal: ac.signal });

    canvas.addEventListener('pointercancel', function () { pointerActive = false; }, { signal: ac.signal });
    canvas.addEventListener('contextmenu', function (e) {
      e.preventDefault();
      if (state === 'playing') swapBubbles();
    }, { signal: ac.signal });

    function holdButton(btn, key) {
      btn.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        keys[key] = true;
        try { btn.setPointerCapture(e.pointerId); } catch (err) {}
      }, { signal: ac.signal });
      var stop = function () { keys[key] = false; };
      btn.addEventListener('pointerup', stop, { signal: ac.signal });
      btn.addEventListener('pointercancel', stop, { signal: ac.signal });
      btn.addEventListener('lostpointercapture', stop, { signal: ac.signal });
    }
    holdButton(leftBtn, 'left');
    holdButton(rightBtn, 'right');

    swapBtn.addEventListener('click', function () { swapBubbles(); swapBtn.blur(); }, { signal: ac.signal });
    fireBtn.addEventListener('click', function () { fire(); fireBtn.blur(); }, { signal: ac.signal });
    menuBtn.addEventListener('click', function () {
      if (state === 'playing') { saveState(); }
      selDiff = diff; selStage = stageIdx;
      showTitleOverlay();
      menuBtn.blur();
    }, { signal: ac.signal });

    window.addEventListener('keydown', function (e) {
      if (state !== 'playing') return;
      var k = e.key;
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') { keys.left = true; e.preventDefault(); }
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') { keys.right = true; e.preventDefault(); }
      else if (k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W' || k === 'Enter') {
        if (document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return;
        e.preventDefault(); if (!e.repeat) fire();
      } else if (k === 's' || k === 'S' || k === 'ArrowDown' || k === 'Shift' || k === 'x' || k === 'X') {
        e.preventDefault(); if (!e.repeat) swapBubbles();
      }
    }, { signal: ac.signal });
    window.addEventListener('keyup', function (e) {
      var k = e.key;
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') keys.left = false;
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') keys.right = false;
    }, { signal: ac.signal });

    /* ── 시작 상태 ── */
    loadProgress();
    selDiff = 'normal';
    selStage = Math.min(STAGES.length - 1, Math.max(0, progress.unlocked - 1));
    grid = makeEmptyGrid();
    cur = null; next = null; state = 'title';
    showTitleOverlay();

    function frame(ts) {
      if (destroyed) return;
      rafId = window.requestAnimationFrame(frame);
      if (!lastTs) lastTs = ts;
      var dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
      lastTs = ts;
      if (dt <= 0) dt = 1 / 60;
      update(dt);
      draw(ctx);
    }
    rafId = window.requestAnimationFrame(frame);

    /* ── 디버그/검증 API ── */
    window.__PB__ = {
      version: '20261227pb1',
      constants: { W: W, H: H, R: R, D: D, ROW_H: ROW_H, COLS: COLS, MAX_ROWS: MAX_ROWS, CEIL_BASE: CEIL_BASE, SHOOTER_X: SHOOTER_X, SHOOTER_Y: SHOOTER_Y, MUZZLE_LEN: MUZZLE_LEN, DANGER_Y: DANGER_Y, MAX_AIM: MAX_AIM, SHOT_SPEED: SHOT_SPEED },
      state: function () {
        return {
          state: state, stage: stageIdx + 1, stageName: STAGES[stageIdx].name, diff: diff, score: score, combo: combo,
          best: bestOverall, cur: cur ? { k: cur.k, c: cur.c } : null, next: next ? { k: next.k, c: next.c } : null,
          aim: aim, shots: shotsTotal, shotsSinceDrop: shotsSinceDrop, dropEvery: dropEvery(),
          dropRows: dropRows, ceilShift: ceilShift, ceilTarget: ceilTarget, bubbles: gridCount(),
          flying: !!shot, falling: falling.length, popups: popups.length, particles: particles.length,
          dangerLevel: dangerLevel, dangerY: DANGER_Y, lowestY: lowestY(), newRecord: newRecord,
          unlocked: progress.unlocked, time: time, overlayShown: overlay.classList.contains('show')
        };
      },
      start: function (stage, d) { initStage((stage || 1) - 1, d || 'normal'); hideOverlay(); draw(ctx); return true; },
      title: function () { showTitleOverlay(); draw(ctx); return true; },
      setAim: function (a) { aim = clamp(a, -MAX_AIM, MAX_AIM); draw(ctx); return aim; },
      aimDeg: function (deg) { aim = clamp(deg * Math.PI / 180, -MAX_AIM, MAX_AIM); draw(ctx); return aim; },
      aimAtPoint: function (x, y) { setAimFromPoint(x, y); return aim; },
      fire: function () { fire(); return !!shot; },
      swap: function () { swapBubbles(); return { cur: cur, next: next }; },
      simulate: function (sec) {
        var n = Math.max(1, Math.ceil((sec || 0.016) / (1 / 60)));
        for (var i = 0; i < n; i++) update(1 / 60);
        draw(ctx);
        return state;
      },
      render: function () { draw(ctx); },
      preview: function () {
        var pv = computePreview();
        return { points: pv.pts.length, bounces: pv.bounces, cell: pv.cell, end: pv.end };
      },
      setGrid: function (rows) {
        grid = makeEmptyGrid();
        for (var r = 0; r < rows.length && r < MAX_ROWS; r++) {
          var s = rows[r];
          for (var c = 0; c < rowCols(r) && c < s.length; c++) {
            var ch = s.charAt(c);
            if (ch >= '1' && ch <= '6') grid[r][c] = { k: 'n', c: Number(ch) - 1, pop: 0, wob: 0 };
            else if (ch === 'B' || ch === 'b') grid[r][c] = { k: 'bomb', c: -1, pop: 0, wob: 0 };
            else if (ch === 'R' || ch === 'r') grid[r][c] = { k: 'rainbow', c: -1, pop: 0, wob: 0 };
          }
        }
        return gridCount();
      },
      setQueue: function (c, n) {
        cur = c ? parseQ(c) : null;
        next = n ? parseQ(n) : null;
        return { cur: cur, next: next };
      },
      setCeil: function (rowsDown) {
        dropRows = Math.max(0, Number(rowsDown) || 0);
        ceilShift = dropRows * ROW_H; ceilTarget = ceilShift;
        return ceilShift;
      },
      forceDrop: function () { dropCeiling(); return ceilTarget; },
      resetDrop: function () { shotsSinceDrop = 0; return true; },
      grant: function (stage) { progress.unlocked = Math.max(progress.unlocked, Math.min(STAGES.length, stage || 1)); saveProgress(); renderStageButtons(); updateHud(); return progress.unlocked; },
      resetProgress: function () { Arcade.storage.remove(PROG_KEY); Arcade.storage.remove(SAVE_KEY); loadProgress(); selStage = 0; showTitleOverlay(); return true; },
      gridInfo: function () {
        var out = [];
        for (var r = 0; r < MAX_ROWS; r++) for (var c = 0; c < grid[r].length; c++) {
          var b = grid[r][c];
          if (b) out.push({ r: r, c: c, k: b.k, color: b.c, x: cellX(r, c), y: cellY(r, ceilShift) });
        }
        return out;
      },
      saveNow: function () { saveState(); return Arcade.storage.get(SAVE_KEY, null); },
      saved: function () { return Arcade.storage.get(SAVE_KEY, null); },
      progress: function () { return progress; },
      simulateUntilLanded: function (maxSec) {
        var t = 0, lim = maxSec || 3;
        while (shot && t < lim) { update(1 / 60); t += 1 / 60; }
        draw(ctx);
        return { t: +t.toFixed(3), state: state, flying: !!shot };
      }
    };

    return {
      destroy: function () {
        destroyed = true;
        if (rafId) window.cancelAnimationFrame(rafId);
        try { ac.abort(); } catch (e) {}
        if (window.__PB__) { try { delete window.__PB__; } catch (e2) { window.__PB__ = undefined; } }
        G = null;
      },
      save: {
        key: SAVE_KEY,
        hasProgress: function () { return state === 'playing' && gridCount() > 2; },
        getState: getSaveState,
        summary: function (sv) { return sv ? ('스테이지 ' + sv.stage + ' · ' + Arcade.fmtNumber(sv.score || 0) + '점') : ''; },
        load: function (sv) { var ok = loadSaveState(sv); if (ok) hideOverlay(); return ok; },
        clear: function () { Arcade.storage.remove(SAVE_KEY); savedState = null; },
        saved: function () { var sv = Arcade.storage.get(SAVE_KEY, null); return (sv && sv.stage && sv.grid && sv.grid.length) ? sv : null; },
        wantsEntryPrompt: function () { return false; }
      }
    };
  }
})();
