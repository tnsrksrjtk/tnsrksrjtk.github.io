/* 동구 아케이드 — 게임 12: '공주를 구하세요!' (2026-12-23 대개편)
   자갈 물리 × 블록 깨기 구출 퍼즐.
   · 상단 통로: 둥글둥글한 성벽 통로 안에 작은 자갈(2D 원형 물리 입자)이 쌓여 있고,
     뒤에서 통로를 따라 위협(슬라임·바위·파도·유령·용…)이 공주 쪽으로 다가온다.
   · 하단 퍼즐판: 같은 색 블록 2개 이상을 눌러 팡! 터뜨리면(4개 이상은 폭탄 블록 생성)
     빈 칸이 열리며 위쪽 자갈이 아래로 쏟아져 맨 아래 탈출 문(EXIT)으로 빠져나간다.
   · 자갈을 목표 개수만큼 배출하면 탈출 문이 열리고 공주가 문으로 쏙! → 스테이지 클리어.
   · 이동 횟수(또는 모래시계 스테이지의 제한 시간)가 다하면 위협이 공주에게 닿아 실패.
   · 오리지널 아트·UI: 다른 상용 게임의 이름·캐릭터·UI·음성을 사용하지 않는다. */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };

  /* ── 논리 좌표 430×690 (기존 세로 비율 0.623 유지 → 공용 레이아웃 CSS 호환) ── */
  var W = 430, H = 690;
  var BY = 274;                         // 상단 통로와 퍼즐판의 경계 y (퍼즐판 7~9행이 들어가도록 통로를 살짝 컴팩트하게)
  var CX0 = 14, CX1 = 416, CY0 = 8;     // 상단 통로 외벽
  var BEST_KEY = 'best_rescue';
  var TAU = Math.PI * 2;
  var PHYS_DT = 1 / 120;
  var GRAV = 1500;
  var SURGE_TIME = 2.1;                 // 남은 횟수 0 → 위협이 덮치기까지의 유예(자갈이 쏟아지는 동안은 멈춤)
  var PLAT = { x0: 326, x1: 412, y: 110, px: 372 };

  /* 매치-3 애니메이션 시간(초) */
  var ANIM_SWAP = 0.15;                 // 인접 두 블록 자리 교환
  var ANIM_POP = 0.2;                   // 맞춰진 블록 팡!
  var ANIM_FALL = 0.2;                  // 위 블록 낙하 + 새 블록 보충
  var ANIM_SHUF = 0.34;                 // 자동 셔플

  /* 탈출 연출 타임라인(초) — 문이 먼저 활짝 열린 뒤 공주가 천천히 미끄러져 들어간다 */
  var WIN_DOOR_T = 0.65;                // 0 → 문짝이 활짝 열림
  var WIN_HOP_START = 0.9;              // 활짝 열린 문·황금빛을 보여 준 뒤(0.65~0.9) 출발
  var WIN_HOP_END = 1.25;               // 발판 → 통로 입구로 폴짝 (0.35초)
  var WIN_SLIDE_END = 3.25;             // 빈 칸 통로를 타고 천천히 미끄럼 (2.0초)
  var WIN_ENTER_END = 3.75;             // 열린 문 안으로 쏙 (0.5초)
  var WIN_CLEAR_T = 3.85;               // 클리어 오버레이

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function easeOut(t) { t = clamp(t, 0, 1); return 1 - (1 - t) * (1 - t); }
  function easeInOut(t) { t = clamp(t, 0, 1); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  var FONT = '"Pretendard","Apple SD Gothic Neo","Malgun Gothic",system-ui,-apple-system,sans-serif';
  function font(ctx, size, weight) { ctx.font = (weight || 800) + ' ' + size + 'px ' + FONT; }

  /* 시드 고정 난수 (스테이지 퍼즐판 재현용) */
  function seededRng(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ── 블록 색 팔레트 (노랑·빨강·파랑·초록·보라) ─────────────── */
  var BLOCK_COLORS = [
    { base: '#ffcf3f', hi: '#fff3a0', dark: '#e29500', stroke: '#a86800', shard: '#ffd95c', icon: 'star' },
    { base: '#ff5f72', hi: '#ffc2c9', dark: '#cb243d', stroke: '#8f1226', shard: '#ff7c8c', icon: 'heart' },
    { base: '#48a7f5', hi: '#bfe4ff', dark: '#1f66c6', stroke: '#10427e', shard: '#7cc4ff', icon: 'drop' },
    { base: '#45c96a', hi: '#c4f7c8', dark: '#1c8c3c', stroke: '#0d5f26', shard: '#7fe397', icon: 'leaf' },
    { base: '#9a6cf2', hi: '#dcc8ff', dark: '#6337c0', stroke: '#3f1f84', shard: '#b995ff', icon: 'diamond' }
  ];

  /* ── 10개 스테이지 ─────────────────────────────────────────
     shape: bowl | funnel | s | y | hourglass | stairs | spiral | ring | zigzag | combofinal
     chaser: slime | boulder | wave | ghosts | dragon | bees | snowball | sandstorm | gearcart | combo */
  var STAGES = [
    { name: '원형 성채', hint: '거대 슬라임을 피해 탈출!', chaser: 'slime', chaserName: '거대 슬라임',
      shape: 'bowl', track: [[56, 94], [326, 110]],
      cols: 7, rows: 7, cell: 43, colors: 5, moves: 11, goal: 31, pebbles: 150, seed: 1101, openCols: [0, 1, 2, 3, 4, 5, 6] },
    { name: '깔때기 회랑', hint: '데굴데굴 바위를 피해 탈출!', chaser: 'boulder', chaserName: '거대 바위',
      shape: 'funnel', track: [[56, 92], [140, 102], [230, 94], [326, 110]],
      cols: 8, rows: 8, cell: 38, colors: 5, moves: 12, goal: 34, pebbles: 160, seed: 1202, openCols: [2, 3, 4, 5] },
    { name: 'S자 미끄럼 성벽', hint: '밀려오는 파도를 피해 탈출!', chaser: 'wave', chaserName: '푸른 파도',
      shape: 's', track: [[56, 98], [130, 88], [210, 104], [290, 90], [326, 110]],
      cols: 8, rows: 8, cell: 38, colors: 5, moves: 12, goal: 34, pebbles: 150, seed: 1303, openCols: [0, 1, 2, 3, 4, 5, 6, 7] },
    { name: '쌍둥이 방', hint: '꼬마 유령 떼를 피해 탈출!', chaser: 'ghosts', chaserName: '꼬마 유령 떼',
      shape: 'y', track: [[56, 94], [150, 102], [250, 92], [326, 110]],
      cols: 8, rows: 8, cell: 38, colors: 5, moves: 14, goal: 39, pebbles: 132, seed: 1404, openCols: [0, 1, 6, 7] },
    { name: '모래시계의 방', hint: '꼬마 용을 피해 탈출!', chaser: 'dragon', chaserName: '심술쟁이 꼬마 용',
      shape: 'hourglass', track: [[56, 98], [140, 88], [230, 102], [310, 92], [326, 110]],
      cols: 8, rows: 8, cell: 38, colors: 5, moves: 0, timeLimit: 50, goal: 30, pebbles: 132, seed: 1505, openCols: [0, 1, 2, 3, 4, 5, 6, 7] },
    { name: '계단식 폭포', hint: '꿀벌 떼를 피해 탈출!', chaser: 'bees', chaserName: '꿀벌 떼',
      shape: 'stairs', track: [[56, 94], [140, 102], [230, 92], [300, 102], [326, 110]],
      cols: 8, rows: 8, cell: 38, colors: 5, moves: 13, goal: 37, pebbles: 150, seed: 1606, openCols: [0, 1, 2, 3, 4, 5, 6, 7] },
    { name: '성탑 나선 계단', hint: '거대 눈덩이를 피해 탈출!', chaser: 'snowball', chaserName: '거대 눈덩이',
      shape: 'spiral', track: [[56, 98], [140, 90], [240, 102], [326, 110]],
      cols: 9, rows: 8, cell: 38, colors: 5, moves: 14, goal: 39, pebbles: 165, seed: 1707, openCols: [0, 1, 2, 3, 4, 5, 6, 7, 8] },
    { name: '고리 섬', hint: '모래 폭풍을 피해 탈출!', chaser: 'sandstorm', chaserName: '모래 폭풍',
      shape: 'ring', track: [[56, 94], [150, 102], [260, 92], [326, 110]],
      cols: 9, rows: 9, cell: 34, colors: 5, moves: 13, goal: 37, pebbles: 150, seed: 1808, openCols: [0, 1, 2, 3, 4, 5, 6, 7, 8] },
    { name: '지그재그 성벽', hint: '톱니바퀴 수레를 피해 탈출!', chaser: 'gearcart', chaserName: '톱니바퀴 수레',
      shape: 'zigzag', track: [[56, 98], [130, 90], [220, 102], [300, 92], [326, 110]],
      cols: 9, rows: 8, cell: 38, colors: 5, moves: 15, goal: 42, pebbles: 155, seed: 1909, openCols: [0, 1, 2, 3, 4, 5, 6, 7, 8] },
    { name: '마왕의 성채', hint: '슬라임 파도를 피해 탈출!', chaser: 'combo', chaserName: '슬라임 파도',
      shape: 'combofinal', track: [[56, 94], [140, 102], [230, 90], [320, 102], [326, 110]],
      cols: 9, rows: 9, cell: 34, colors: 5, moves: 16, goal: 45, pebbles: 128, seed: 2010, openCols: [2, 3, 4, 5, 6] }
  ];

  /* ── 모듈 자체 스타일 (밝고 따뜻한 카툰 톤) ───────────────── */
  var CSS = [
    '.rs-root{position:relative;width:100%;display:flex;flex-direction:column;align-items:center;gap:8px}',
    '.rs-stage-wrap{position:relative;width:100%;max-width:430px;margin:0 auto;border-radius:18px;overflow:hidden;',
    'background:#ffe9c9;border:2px solid #9c6a39;box-shadow:0 0 0 1px rgba(255,214,140,.35),0 16px 34px rgba(0,0,0,.5)}',
    '.rs-canvas{display:block;width:100%;height:auto;border-radius:16px;touch-action:none;',
    '-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;cursor:pointer}',
    '.rs-banner{position:absolute;left:50%;top:27%;transform:translate(-50%,-50%) scale(.9);opacity:0;z-index:8;',
    'pointer-events:none;white-space:nowrap;font-weight:900;font-size:18px;letter-spacing:-.02em;color:#5a3210;',
    'padding:7px 16px;border-radius:999px;background:rgba(255,249,232,.96);border:2px solid #e0a04a;',
    'box-shadow:0 4px 0 #b8792f,0 8px 18px rgba(90,50,10,.25);transition:opacity .22s ease,transform .22s ease}',
    '.rs-banner.show{opacity:1;transform:translate(-50%,-50%) scale(1)}',
    '.rs-banner.clear{color:#17633a;border-color:#4fc47a;box-shadow:0 4px 0 #2f9456}',
    '.rs-banner.bad{color:#a11f33;border-color:#ff8a9a;box-shadow:0 4px 0 #c93a50}',
    '.rs-stage-wrap .result-overlay{border-radius:16px}',
    '.rs-stage-wrap .result-overlay h3{font-size:clamp(20px,5.4vw,26px)}',
    '.rs-stage-wrap .result-overlay .big{font-size:clamp(22px,6vw,30px);margin-bottom:10px}',
    '.rs-stage-wrap .result-overlay p{margin:0 0 10px;font-size:13px}',
    '.rs-hint{margin:0;font-size:12.5px;line-height:1.65;color:#ffe6c2;text-align:center}',
    '.rs-hint b{color:#ffd95c}',
    '@media (max-width:520px){',
    '.rs-banner{font-size:14px;padding:5px 12px}',
    '.rs-hint{font-size:11.5px}',
    '.rs-stage-wrap .result-overlay p{font-size:12px}',
    '.rs-stage-wrap .result-overlay .btn{padding:8px 12px;font-size:13px}',
    '}',
    '@media (prefers-reduced-motion:reduce){.rs-banner{transition:none}}'
  ].join('');

  function ensureStyle() {
    if (typeof document === 'undefined' || document.getElementById('rs-style')) return;
    var s = document.createElement('style');
    s.id = 'rs-style';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  /* ── 곡선 헬퍼 ─────────────────────────────────────────── */
  function qbez(p0, p1, p2, n) {
    var out = [];
    for (var i = 0; i <= n; i++) {
      var t = i / n, u = 1 - t;
      out.push([u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]);
    }
    return out;
  }

  /* ── 스테이지 기하(벽·통로 모양·자갈 스폰 영역) ───────────── */
  function buildGeom(st) {
    var cell = st.cell, cols = st.cols, rows = st.rows;
    var BW = cols * cell, BX = Math.round((W - BW) / 2);
    var BH = rows * cell, BB = BY + BH;
    var walls = [], circles = [], plugs = [];
    var spawnRects = [{ x0: 22, y0: 121, x1: 408, y1: 270 }];

    function seg(x1, y1, x2, y2, r) { walls.push({ x1: x1, y1: y1, x2: x2, y2: y2, r: r || 4 }); }
    function poly(pts, r) { for (var i = 0; i < pts.length - 1; i++) seg(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], r || 4); }
    function plugCells(c0, c1) {
      var s = { x1: BX + c0 * cell, y1: BY, x2: BX + (c1 + 1) * cell, y2: BY, r: 5 };
      walls.push(s); plugs.push(s);
    }

    /* 공통: 통로 외벽 · 바닥 턱 · 퍼즐판 옆벽 */
    seg(CX0, CY0, CX0, BY, 5);
    seg(CX1, CY0, CX1, BY, 5);
    seg(CX0, CY0, CX1, CY0, 5);
    seg(CX0, BY, BX, BY, 5);
    seg(BX + BW, BY, CX1, BY, 5);
    seg(BX, BY, BX, BB, 4);
    seg(BX + BW, BY, BX + BW, BB, 4);

    var shape = st.shape;
    if (shape === 'bowl') {
      /* 원형/고리형 기본 통로: 아래 모서리가 둥글게 모이며 */
      poly(qbez([CX0, 222], [CX0, 256], [BX, BY], 6), 5);
      poly(qbez([CX1, 222], [CX1, 256], [BX + BW, BY], 6), 5);
    } else if (shape === 'funnel') {
      /* 깔때기: 양쪽 벽이 가운데 4칸 위로 모임 */
      seg(CX0, 184, BX + 2 * cell, BY, 5);
      seg(CX1, 184, BX + (cols - 2) * cell, BY, 5);
      plugCells(0, 1); plugCells(cols - 2, cols - 1);
    } else if (shape === 's') {
      /* S자: 위 선반은 오른쪽으로, 아래 선반은 왼쪽으로 떨어짐 */
      seg(CX0, 144, 296, 176, 5);
      seg(CX1, 200, 132, 236, 5);
    } else if (shape === 'y') {
      /* Y자 양갈래: 가운데 V자 벽으로 좌·우 쌍둥이 방 분리 */
      seg(215, 150, BX + 2 * cell, BY, 5);
      seg(215, 150, BX + (cols - 2) * cell, BY, 5);
      plugCells(2, cols - 3);
      spawnRects = [{ x0: 20, y0: 121, x1: 204, y1: 270 }, { x0: 226, y0: 121, x1: 410, y1: 270 }];
    } else if (shape === 'hourglass') {
      /* 모래시계: 가운데 목이 좁아졌다 다시 벌어짐 */
      seg(CX0, 160, 152, 210, 5); seg(152, 210, BX, BY, 5);
      seg(CX1, 160, 278, 210, 5); seg(278, 210, BX + BW, BY, 5);
    } else if (shape === 'stairs') {
      /* 계단식 폭포: 왼쪽 위에서 오른쪽 아래로 단차를 탕탕 */
      seg(CX0, 144, 176, 148, 5);
      seg(176, 182, 262, 188, 5);
      seg(262, 218, 350, 224, 5);
    } else if (shape === 'spiral') {
      /* 성탑 나선 계단: 휘어진 큰 선반 두 개를 돌며 아래로 */
      poly(qbez([CX0, 140], [180, 140], [280, 174], 12), 5);
      poly(qbez([CX1, 204], [280, 208], [132, 238], 12), 5);
    } else if (shape === 'ring') {
      /* 고리형: 가운데 둥근 섬을 좌우로 돌아 합류 */
      circles.push({ x: 215, y: 194, r: 40 });
    } else if (shape === 'zigzag') {
      /* 지그재그: 기울어진 선반 세 개를 좌우로 꺾이며 낙하 */
      seg(CX0, 142, 290, 174, 5);
      seg(CX1, 210, 120, 240, 5);
    } else if (shape === 'combofinal') {
      /* 마왕의 성채: 둥근 섬 + 깔때기 */
      circles.push({ x: 215, y: 190, r: 30 });
      seg(CX0, 206, BX + 2 * cell, BY, 5);
      seg(CX1, 206, BX + (cols - 2) * cell, BY, 5);
      plugCells(0, 1); plugCells(cols - 2, cols - 1);
    }

    /* 위협이 다가오는 통로(산책로)와 공주 발판 */
    var track = st.track || [[56, 96], [326, 110]];
    poly(track, 4);
    seg(PLAT.x0, PLAT.y, PLAT.x1, PLAT.y, 5);

    return {
      cell: cell, cols: cols, rows: rows, BW: BW, BX: BX, BH: BH, BB: BB,
      walls: walls, circles: circles, plugs: plugs, track: track, spawnRects: spawnRects
    };
  }

  /* ── 직선 매치 판정: 가로 3개 이상 또는 세로 3개 이상 "직선"만 인정 ──
     (대각선·ㄱ자·덩어리 연결은 매치가 아니다) */
  function scanLines(g, cols, rows) {
    var marks = {}, runs = [], r, c, k;
    for (r = 0; r < rows; r++) {
      c = 0;
      while (c < cols) {
        var co = g[r][c];
        if (!co || co.c == null) { c++; continue; }
        var c2 = c + 1;
        while (c2 < cols && g[r][c2] && g[r][c2].c === co.c) c2++;
        if (c2 - c >= 3) {
          var cells = [];
          for (k = c; k < c2; k++) { cells.push([r, k]); marks[r * cols + k] = 1; }
          runs.push({ dir: 'h', cells: cells, c: co.c, len: c2 - c });
        }
        c = c2;
      }
    }
    for (c = 0; c < cols; c++) {
      r = 0;
      while (r < rows) {
        var v = g[r][c];
        if (!v || v.c == null) { r++; continue; }
        var r2 = r + 1;
        while (r2 < rows && g[r2][c] && g[r2][c].c === v.c) r2++;
        if (r2 - r >= 3) {
          var vc = [];
          for (k = r; k < r2; k++) { vc.push([k, c]); marks[k * cols + c] = 1; }
          runs.push({ dir: 'v', cells: vc, c: v.c, len: r2 - r });
        }
        r = r2;
      }
    }
    var keys = [];
    for (var key in marks) keys.push(Number(key));
    return { marks: marks, runs: runs, keys: keys };
  }

  /* 인접 두 블록을 맞바꿔 직선 3+ 매치가 생기는 "유효 수" 목록 */
  function findValidMoves(g, cols, rows) {
    var out = [], r, c;
    function tryPair(r1, c1, r2, c2) {
      var t = g[r1][c1]; g[r1][c1] = g[r2][c2]; g[r2][c2] = t;
      var ok = scanLines(g, cols, rows).keys.length > 0;
      t = g[r1][c1]; g[r1][c1] = g[r2][c2]; g[r2][c2] = t;
      if (ok) out.push([r1, c1, r2, c2]);
    }
    for (r = 0; r < rows; r++) {
      for (c = 0; c < cols; c++) {
        if (!g[r][c]) continue;
        if (c + 1 < cols && g[r][c + 1]) tryPair(r, c, r, c + 1);
        if (r + 1 < rows && g[r + 1][c]) tryPair(r, c, r + 1, c);
      }
    }
    return out;
  }
  function hasValidMove(g, cols, rows) { return findValidMoves(g, cols, rows).length > 0; }

  /* ── 퍼즐판 생성: 시작부터 가로·세로 3개 이상 붙은 블록 0건 + 유효 수 1개 이상 보장 ── */
  function makeBoard(cols, rows, colors, seed) {
    var rng = seededRng(seed);
    var g, r, c, attempt, tries, col;
    function build() {
      var out = [];
      for (r = 0; r < rows; r++) {
        out.push([]);
        for (c = 0; c < cols; c++) {
          tries = 0;
          do {
            col = (rng() * colors) | 0;
            tries++;
          } while (tries < 60 && (
            (c >= 2 && out[r][c - 1].c === col && out[r][c - 2].c === col) ||
            (r >= 2 && out[r - 1][c].c === col && out[r - 2][c].c === col)));
          if (tries >= 60) col = (col + 1 + ((rng() * (colors - 1)) | 0)) % colors;
          out[r].push({ t: 'block', c: col, born: 0 });
        }
      }
      return out;
    }
    for (attempt = 0; attempt < 80; attempt++) {
      g = build();
      if (scanLines(g, cols, rows).keys.length === 0 && hasValidMove(g, cols, rows)) return g;
    }
    /* 극히 드문 실패 대비: 프리매치가 있으면 규칙적으로 색을 흔들어 제거 */
    g = build();
    for (var fix = 0; fix < 200 && (scanLines(g, cols, rows).keys.length > 0 || !hasValidMove(g, cols, rows)); fix++) {
      var rr = (rng() * rows) | 0, cc = (rng() * cols) | 0;
      g[rr][cc].c = (g[rr][cc].c + 1 + ((rng() * (colors - 1)) | 0)) % colors;
    }
    return g;
  }

  /* ── 물리 입자(자갈) 생성: 통로에 꽉 차게 여러 줄로 빽빽이 ─────── */
  function makePebbles(st, geom) {
    var rng = seededRng(st.seed * 13 + 7);
    var out = [];
    var rects = geom.spawnRects;
    var total = st.pebbles;
    for (var i = 0; i < total; i++) {
      var rc, k;
      if (rects.length === 2) { rc = rects[i % 2]; k = (i / 2) | 0; }
      else { rc = rects[0]; k = i; }
      var cols = Math.max(1, Math.floor((rc.x1 - rc.x0) / 16.2));
      var row = Math.floor(k / cols), col = k % cols;
      var x = rc.x0 + 8 + col * 16.2 + (row % 2 ? 5.4 : 0) + (rng() - 0.5) * 2.0;
      var y = rc.y0 + 6 + row * 15.0 + (rng() - 0.5) * 2.0;
      if (x > rc.x1 - 7) x = rc.x1 - 7 - rng() * 5;
      var r = 7.9 + rng() * 1.2;
      out.push({
        x: x, y: y, vx: 0, vy: 0, px: x, py: y, r: r, ang: rng() * TAU,
        tone: (rng() * 5) | 0, alive: true, mode: 'pile', col: clamp(Math.floor((x - geom.BX) / geom.cell), 0, geom.cols - 1)
      });
    }
    return out;
  }

  /* ── 자갈 물리 (PBD: 중력·충돌·구르기·서로 밀기 + 매치로 열린 통로로 흘러내림) ── */
  var PEBBLE_BIN = 20;
  function physicsStep(state, dt) {
    var pebs = state.pebbles, geom = state.geom, grid = state.grid;
    var BX = geom.BX, BY0 = BY, cell = geom.cell, cols = geom.cols, rows = geom.rows, BB = geom.BB;
    var walls = geom.walls, circles = geom.circles;
    var i, j, p, q, k, it;

    /* 매치로 통로가 열려 "흘러내리는" 자갈(pour): 블록을 통과해 곧장 아래 배출구로 */
    for (i = 0; i < pebs.length; i++) {
      p = pebs[i];
      if (!p.alive) continue;
      if (p.mode === 'pour') {
        p.px = p.x; p.py = p.y;
        p.vy = Math.min(600, p.vy + 1350 * dt);
        var tcx = BX + (p.col + 0.5) * cell;
        p.vx += (tcx - p.x) * 22 * dt;
        p.vx *= 0.984;
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.ang += (p.vy * dt) / p.r * 0.75;
        if (p.y > BB + 8) {
          p.alive = false;
          drainPebble(state, p);
        }
        continue;
      }
      p.px = p.x; p.py = p.y;
      p.vy += GRAV * dt;
      p.vx *= 0.9992; p.vy *= 0.9998;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }

    for (it = 0; it < 3; it++) {
      /* 입자끼리 (균일 격자 해시로 이웃만 검사 — 꽉 찬 자갈 더미도 가볍게) */
      var bins = {};
      for (i = 0; i < pebs.length; i++) {
        p = pebs[i];
        if (!p.alive || p.mode === 'pour') continue;
        var bk = ((p.x / PEBBLE_BIN) | 0) + ',' + ((p.y / PEBBLE_BIN) | 0);
        if (!bins[bk]) bins[bk] = [];
        bins[bk].push(i);
      }
      for (var bkey in bins) {
        var arr = bins[bkey];
        var bx0 = parseInt(bkey.split(',')[0], 10), by0 = parseInt(bkey.split(',')[1], 10);
        for (var ai = 0; ai < arr.length; ai++) {
          i = arr[ai]; p = pebs[i];
          for (var gy = -1; gy <= 1; gy++) {
            for (var gx = -1; gx <= 1; gx++) {
              var nb = bins[(bx0 + gx) + ',' + (by0 + gy)];
              if (!nb) continue;
              for (var bi = 0; bi < nb.length; bi++) {
                j = nb[bi];
                if (j <= i) continue;
                q = pebs[j];
                var dx = q.x - p.x, dy = q.y - p.y;
                var minD = p.r + q.r;
                var d2 = dx * dx + dy * dy;
                if (d2 >= minD * minD) continue;
                var d = Math.sqrt(d2);
                if (d < 0.0001) { dx = ((i + j) % 2 ? 1 : -1) * 0.01; dy = -0.01; d = 0.014; }
                var nx = dx / d, ny = dy / d, pen = (minD - d) * 0.92;
                var mp = p.r * p.r, mq = q.r * q.r, mt = mp + mq;
                p.x -= nx * pen * (mq / mt); p.y -= ny * pen * (mq / mt);
                q.x += nx * pen * (mp / mt); q.y += ny * pen * (mp / mt);
              }
            }
          }
        }
      }
      /* 벽·선반 (캡슐) */
      for (i = 0; i < pebs.length; i++) {
        p = pebs[i];
        if (!p.alive || p.mode === 'pour') continue;
        for (j = 0; j < walls.length; j++) {
          var w = walls[j];
          var wx = w.x2 - w.x1, wy = w.y2 - w.y1;
          var l2 = wx * wx + wy * wy;
          var t = l2 > 0 ? ((p.x - w.x1) * wx + (p.y - w.y1) * wy) / l2 : 0;
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          var qx = w.x1 + wx * t, qy = w.y1 + wy * t;
          var ddx = p.x - qx, ddy = p.y - qy;
          var md = p.r + w.r;
          var dd2 = ddx * ddx + ddy * ddy;
          if (dd2 >= md * md) continue;
          if (dd2 < 1e-8) { ddx = 0; ddy = -1; dd2 = 1; }
          var dd = Math.sqrt(dd2);
          p.x += (ddx / dd) * (md - dd); p.y += (ddy / dd) * (md - dd);
        }
        /* 둥근 섬 */
        for (j = 0; j < circles.length; j++) {
          var cc = circles[j];
          var cdx = p.x - cc.x, cdy = p.y - cc.y, cmd = p.r + cc.r;
          var cd2 = cdx * cdx + cdy * cdy;
          if (cd2 >= cmd * cmd) continue;
          var cd = Math.sqrt(cd2) || 0.001;
          p.x += (cdx / cd) * (cmd - cd); p.y += (cdy / cd) * (cmd - cd);
        }
      }
      /* 퍼즐판 블록 (원-사각형) */
      for (i = 0; i < pebs.length; i++) {
        p = pebs[i];
        if (!p.alive || p.mode === 'pour') continue;
        var c0 = Math.floor((p.x - p.r - BX) / cell), c1 = Math.floor((p.x + p.r - BX) / cell);
        var r0 = Math.floor((p.y - p.r - BY0) / cell), r1 = Math.floor((p.y + p.r - BY0) / cell);
        if (c1 < 0 || c0 >= cols || r1 < 0 || r0 >= rows) continue;
        if (c0 < 0) c0 = 0; if (c1 >= cols) c1 = cols - 1;
        if (r0 < 0) r0 = 0; if (r1 >= rows) r1 = rows - 1;
        for (var rr0 = r0; rr0 <= r1; rr0++) {
          for (var cc0 = c0; cc0 <= c1; cc0++) {
            if (!grid[rr0][cc0]) continue;
            var L = BX + cc0 * cell, T0 = BY0 + rr0 * cell, R = L + cell, B = T0 + cell;
            var px = p.x < L ? L : p.x > R ? R : p.x;
            var py = p.y < T0 ? T0 : p.y > B ? B : p.y;
            var ex = p.x - px, ey = p.y - py;
            var e2 = ex * ex + ey * ey;
            if (e2 > 1e-9) {
              if (e2 < p.r * p.r) {
                var ed = Math.sqrt(e2), ep = p.r - ed;
                p.x += (ex / ed) * ep; p.y += (ey / ed) * ep;
              }
            } else {
              var pl = p.x - L, pr = R - p.x, pt = p.y - T0, pb = B - p.y;
              var mn = Math.min(pl, pr, pt, pb);
              if (mn === pl) p.x = L - p.r;
              else if (mn === pr) p.x = R + p.r;
              else if (mn === pt) p.y = T0 - p.r;
              else p.y = B + p.r;
            }
          }
        }
      }
    }

    /* 속도 갱신 · 구르는 회전 · 배출 */
    for (i = 0; i < pebs.length; i++) {
      p = pebs[i];
      if (!p.alive) continue;
      if (p.mode === 'pour') {
        var vxp = (p.x - p.px) / dt, vyp = (p.y - p.py) / dt;
        p.vx = vxp * 0.996; p.vy = vyp * 0.998;
        continue;
      }
      var vx = (p.x - p.px) / dt, vy = (p.y - p.py) / dt;
      var sp = Math.sqrt(vx * vx + vy * vy);
      if (sp > 1500) { vx *= 1500 / sp; vy *= 1500 / sp; }
      p.vx = vx * 0.998; p.vy = vy * 0.998;
      if (sp < 1.2) { p.vx *= 0.25; p.vy *= 0.25; }
      p.ang += (p.x - p.px) / p.r;
      if (p.y > BB + 10) {
        p.alive = false;
        if (state.status === 'playing' || state.status === 'win') drainPebble(state, p);
        else state.drainedFallback = (state.drainedFallback || 0) + 1;
      } else if (p.x < -12 || p.x > W + 12 || p.y > H + 20) {
        p.alive = false;
        if (state.status === 'playing' || state.status === 'win') drainPebble(state, p);
      }
    }
  }

  function drainPebble(state, p) {
    state.drained++;
    state.drainGlowT = 0.55;
    state.exited++;
    var col = clamp(Math.floor((p.x - state.geom.BX) / state.geom.cell), 0, state.geom.cols - 1);
    state.drainCols[col]++;
    /* 배출 연출: 반짝이 + 문 쪽으로 날아가는 자갈 점 */
    state.fx.push({
      type: 'exit', x: p.x, y: state.geom.BB + 4, tx: W / 2, ty: state.geom.doorCy || (H - 60),
      life: 0, max: 0.42, col: p.tone, r: p.r * 0.9
    });
    if (state.sfxCd <= 0) { SND.play('drop'); state.sfxCd = 0.09; }
  }

  /* ══════════════════════════════════════════════════════════
     그리기 (ctx는 mount 안에서 전달되는 모듈 변수)
     ══════════════════════════════════════════════════════════ */
  var ctx = null;

  var PEBBLE_TONES = [
    ['#ece5d8', '#bcb4a5', '#8d8578'],
    ['#dfd8cb', '#aaa295', '#7b7366'],
    ['#d4ccbf', '#a1998b', '#716a5e'],
    ['#efe8dc', '#c4bcae', '#958c7f'],
    ['#cdc5b7', '#999183', '#6c6459']
  ];

  function drawStar(cx, cy, R, r, col) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5;
      var rad = i % 2 ? r : R;
      var x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = col; ctx.fill();
  }

  function softCloud(cx, cy, r) {
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.arc(cx + r * 0.9, cy + r * 0.18, r * 0.72, 0, TAU);
    ctx.arc(cx - r * 0.9, cy + r * 0.22, r * 0.66, 0, TAU);
    ctx.fill();
  }

  function drawBackground(T) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#bfe8ff');
    g.addColorStop(0.32, '#e9f5ff');
    g.addColorStop(0.56, '#fff4dc');
    g.addColorStop(1, '#ffe5c0');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    softCloud(46, 30, 20);
    softCloud(388, 24, 16);
    /* 반짝이는 먼지 */
    for (var i = 0; i < 7; i++) {
      var x = 20 + ((i * 73 + 11) % 396);
      var y = 24 + ((i * 131 + 7) % 660);
      var a = 0.25 + 0.25 * Math.sin(T * 1.8 + i * 1.7);
      ctx.fillStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(x, y, 2.2, 0, TAU); ctx.fill();
    }
  }

  /* 상단 통로 내부(하늘) + 성벽 */
  function drawChamber(state, T) {
    var g = state.geom;
    /* 내부 하늘 */
    ctx.save();
    rr(ctx, CX0, CY0, CX1 - CX0, BY - CY0, 22); ctx.clip();
    var sg = ctx.createLinearGradient(0, CY0, 0, BY);
    sg.addColorStop(0, '#8fd2ff');
    sg.addColorStop(0.55, '#d9f1ff');
    sg.addColorStop(1, '#fff8e8');
    ctx.fillStyle = sg;
    ctx.fillRect(CX0, CY0, CX1 - CX0, BY - CY0);
    /* 해 */
    var sunG = ctx.createRadialGradient(62, 42, 4, 62, 42, 34);
    sunG.addColorStop(0, 'rgba(255,246,190,.95)');
    sunG.addColorStop(0.5, 'rgba(255,236,150,.65)');
    sunG.addColorStop(1, 'rgba(255,236,150,0)');
    ctx.fillStyle = sunG;
    ctx.beginPath(); ctx.arc(62, 42, 34, 0, TAU); ctx.fill();
    softCloud(132, 34, 15);
    softCloud(360, 56, 12);
    softCloud(250, 24, 10);
    /* 먼 성탑 실루엣 */
    ctx.fillStyle = 'rgba(140,180,220,.22)';
    ctx.fillRect(300, 92, 22, 34); ctx.fillRect(304, 82, 14, 12);
    ctx.fillRect(330, 100, 16, 26); ctx.fillRect(333, 92, 10, 10);
    ctx.fillRect(40, 104, 18, 22);
    ctx.restore();

    /* 성벽 캡슐 (외곽선 → 돌 → 하이라이트) */
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    var passes = [
      { w: 15, col: '#8f5a2a' },
      { w: 10, col: '#ecc48f' },
      { w: 4, col: '#fbe7c4' }
    ];
    for (var pi = 0; pi < passes.length; pi++) {
      ctx.strokeStyle = passes[pi].col;
      ctx.lineWidth = passes[pi].w;
      for (var i = 0; i < g.walls.length; i++) {
        var w = g.walls[i];
        ctx.beginPath();
        ctx.moveTo(w.x1, w.y1);
        ctx.lineTo(w.x2, w.y2);
        ctx.stroke();
      }
    }
    /* 둥근 섬 */
    for (var ci = 0; ci < g.circles.length; ci++) {
      var c = g.circles[ci];
      ctx.beginPath(); ctx.arc(c.x, c.y, c.r + 4, 0, TAU); ctx.fillStyle = '#8f5a2a'; ctx.fill();
      ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, TAU); ctx.fillStyle = '#ecc48f'; ctx.fill();
      ctx.beginPath(); ctx.arc(c.x - c.r * 0.12, c.y - c.r * 0.14, c.r * 0.72, 0, TAU); ctx.fillStyle = '#fbe7c4'; ctx.fill();
      /* 이끼 · 작은 돌 */
      ctx.fillStyle = '#8bcb62';
      ctx.beginPath(); ctx.ellipse(c.x - c.r * 0.25, c.y - c.r * 0.58, c.r * 0.34, c.r * 0.14, -0.3, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(150,105,55,.35)';
      ctx.beginPath(); ctx.arc(c.x + c.r * 0.34, c.y + c.r * 0.3, c.r * 0.12, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(c.x - c.r * 0.38, c.y + c.r * 0.42, c.r * 0.08, 0, TAU); ctx.fill();
    }
  }

  /* 위협이 다가오는 산책로 + 공주 발판 */
  function drawTrack(state, T) {
    var g = state.geom, tr = g.track;
    var passes = [
      { w: 13, col: '#8f5a2a' },
      { w: 8, col: '#f2cf9c' },
      { w: 3, col: '#fff0d2' }
    ];
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (var pi = 0; pi < passes.length; pi++) {
      ctx.strokeStyle = passes[pi].col; ctx.lineWidth = passes[pi].w;
      ctx.beginPath();
      ctx.moveTo(tr[0][0], tr[0][1]);
      for (var i = 1; i < tr.length; i++) ctx.lineTo(tr[i][0], tr[i][1]);
      ctx.stroke();
    }
    /* 발판 */
    rr(ctx, PLAT.x0 - 6, PLAT.y - 4, PLAT.x1 - PLAT.x0 + 12, 16, 8);
    ctx.fillStyle = '#ecc48f'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#8f5a2a'; ctx.stroke();
    rr(ctx, PLAT.x0, PLAT.y - 3, PLAT.x1 - PLAT.x0, 5, 2.5);
    ctx.fillStyle = '#ff9fc0'; ctx.fill();
    /* 작은 깃발 */
    var fx0 = PLAT.x1 - 6;
    ctx.strokeStyle = '#8f5a2a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(fx0, PLAT.y - 4); ctx.lineTo(fx0, PLAT.y - 40); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(fx0, PLAT.y - 40);
    ctx.lineTo(fx0 + 20 + Math.sin(T * 4) * 2, PLAT.y - 34);
    ctx.lineTo(fx0, PLAT.y - 27);
    ctx.closePath(); ctx.fillStyle = '#ff7aa8'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#c94878'; ctx.stroke();
  }

  /* ── 블록 아이콘 ─────────────────────────────────────────── */
  function drawBlockIcon(kind, cx, cy, r) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = '#4a2a00';
    if (kind === 'star') {
      drawStar(0, 0, r, r * 0.44, '#4a2a00');
    } else if (kind === 'heart') {
      ctx.beginPath();
      ctx.moveTo(0, r * 0.75);
      ctx.bezierCurveTo(-r * 1.35, -r * 0.1, -r * 0.62, -r * 1.05, 0, -r * 0.35);
      ctx.bezierCurveTo(r * 0.62, -r * 1.05, r * 1.35, -r * 0.1, 0, r * 0.75);
      ctx.fill();
    } else if (kind === 'drop') {
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.bezierCurveTo(r * 0.95, -r * 0.1, r * 0.85, r * 0.85, 0, r * 0.9);
      ctx.bezierCurveTo(-r * 0.85, r * 0.85, -r * 0.95, -r * 0.1, 0, -r);
      ctx.fill();
    } else if (kind === 'leaf') {
      ctx.save(); ctx.rotate(-0.55);
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.55, r, 0, 0, TAU); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = '#4a2a00'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, r * 0.95); ctx.lineTo(0, r * 0.25); ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(0, -r); ctx.lineTo(r * 0.78, 0); ctx.lineTo(0, r); ctx.lineTo(-r * 0.78, 0);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function drawBlockCell(x, y, size, cellObj, T) {
    var col = BLOCK_COLORS[cellObj.c % BLOCK_COLORS.length];
    var pad = Math.max(2.5, size * 0.06), s = size - pad * 2, r = size * 0.24;
    var grow = cellObj.born > 0 ? 1 + cellObj.born * 1.1 : 1;
    ctx.save();
    ctx.translate(x + size / 2, y + size / 2);
    ctx.scale(grow, grow);
    ctx.translate(-(x + size / 2), -(y + size / 2));
    var g = ctx.createLinearGradient(0, y + pad, 0, y + size - pad);
    g.addColorStop(0, col.hi);
    g.addColorStop(0.28, col.base);
    g.addColorStop(1, col.dark);
    rr(ctx, x + pad, y + pad, s, s, r);
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = col.stroke; ctx.stroke();
    /* 윗면 광택 */
    rr(ctx, x + pad + 4, y + pad + 4, s - 8, s * 0.34, r * 0.7);
    ctx.fillStyle = 'rgba(255,255,255,.34)'; ctx.fill();
    /* 아이콘 */
    drawBlockIcon(col.icon, x + size / 2, y + size / 2 + 1.5, s * 0.27);
    /* 아래 은은한 반사광 */
    ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(x + size / 2, y + size / 2, s * 0.32, 0.25 * Math.PI, 0.75 * Math.PI); ctx.stroke();
    ctx.restore();
  }

  function drawBombCell(x, y, size, T, cellObj) {
    var cx = x + size / 2, cy = y + size / 2;
    var grow = clamp(0.55 + (cellObj.born || 0) * 3.2, 0.55, 1);
    var pulse = 1 + 0.05 * Math.sin(T * 6.5);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(grow * pulse, grow * pulse);
    var R = size * 0.36;
    var g = ctx.createRadialGradient(-R * 0.3, -R * 0.35, 2, 0, 0, R * 1.15);
    g.addColorStop(0, '#a689f2');
    g.addColorStop(0.5, '#573aa8');
    g.addColorStop(1, '#2a1852');
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 2.8; ctx.strokeStyle = '#ffd23f'; ctx.stroke();
    drawStar(0, 0, R * 0.58, R * 0.25, '#ffe27a');
    /* 점화 불꽃 */
    var sp = 0.6 + 0.4 * Math.abs(Math.sin(T * 10));
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath(); ctx.arc(R * 0.62, -R * 0.78, 2.6 * sp, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ff9d3c';
    ctx.beginPath(); ctx.arc(R * 0.62, -R * 0.78, 1.5 * sp, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawBoard(state, T) {
    var g = state.geom, BX = g.BX, BW = g.BW, cell = g.cell, cols = g.cols, rows = g.rows, BB = g.BB;
    /* 나무 액자 */
    var fg = ctx.createLinearGradient(0, BY - 12, 0, BB + 12);
    fg.addColorStop(0, '#e8b072');
    fg.addColorStop(0.5, '#cf9253');
    fg.addColorStop(1, '#aa6a31');
    rr(ctx, BX - 10, BY - 8, BW + 20, g.BH + 20, 18);
    ctx.fillStyle = fg; ctx.fill();
    ctx.lineWidth = 3.5; ctx.strokeStyle = '#7a4a1e'; ctx.stroke();
    rr(ctx, BX - 3, BY - 3, BW + 6, g.BH + 6, 12);
    ctx.fillStyle = '#f7e4c3'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(122,74,30,.4)'; ctx.stroke();
    /* 모서리 나사 장식 */
    ctx.fillStyle = '#8a5a2a';
    var corners = [[BX - 6, BY - 5], [BX + BW + 6, BY - 5], [BX - 6, BB + 5], [BX + BW + 6, BB + 5]];
    for (var ci = 0; ci < corners.length; ci++) {
      ctx.beginPath(); ctx.arc(corners[ci][0], corners[ci][1], 2.4, 0, TAU); ctx.fill();
    }

    /* 애니메이션 상태 (교환·팡·낙하·셔플) */
    var an = state.anim;
    var swA = null, swB = null, swK = 0, popSet = null, popK = 0, fallDy = null, fallK = 0, shufA = 0;
    if (an) {
      if (an.kind === 'swap') {
        swA = an.a; swB = an.b;
        swK = easeInOut(clamp(an.t / an.dur, 0, 1));
      } else if (an.kind === 'pop') {
        popSet = an.keys; popK = clamp(an.t / an.dur, 0, 1);
      } else if (an.kind === 'fall') {
        fallDy = an.dy; fallK = easeOut(clamp(an.t / an.dur, 0, 1));
      } else if (an.kind === 'shuffle') {
        shufA = Math.sin(clamp(an.t / an.dur, 0, 1) * Math.PI);
      }
    }

    /* 칸 (블록 낙하 애니메이션은 액자 안쪽으로 클리핑) */
    ctx.save();
    ctx.beginPath();
    ctx.rect(BX - 2, BY - 2, BW + 4, g.BH + 4);
    ctx.clip();
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        var x = BX + c * cell, y = BY + r * cell;
        var co = state.grid[r][c];
        var key = r * cols + c;
        var ox = 0, oy = 0, sc = 1, al = 1;
        if (swA) {
          if (r === swA[0] && c === swA[1]) { ox = (swB[1] - swA[1]) * cell * swK; oy = (swB[0] - swA[0]) * cell * swK; }
          else if (r === swB[0] && c === swB[1]) { ox = (swA[1] - swB[1]) * cell * swK; oy = (swA[0] - swB[0]) * cell * swK; }
        }
        if (popSet && popSet.indexOf(key) >= 0) {
          sc = (1 + 0.22 * popK) * Math.max(0.15, 1 - popK * popK);
          al = clamp(1.25 - popK, 0, 1);
        }
        if (fallDy) {
          var fdy = fallDy[key] || 0;
          if (fdy) oy = -fdy * cell * (1 - fallK);
        }
        if (shufA > 0) { sc *= 1 - 0.14 * shufA; al *= 1 - 0.4 * shufA; }

        /* 선택된 칸 강조 테두리 */
        if (state.sel && state.sel[0] === r && state.sel[1] === c && state.status === 'playing') {
          var pul = 0.55 + 0.45 * Math.sin(T * 8);
          ctx.save();
          ctx.lineWidth = 4;
          ctx.strokeStyle = 'rgba(255,240,150,' + (0.55 + 0.35 * pul) + ')';
          rr(ctx, x + 1.5, y + 1.5, cell - 3, cell - 3, cell * 0.26);
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,246,190,' + (0.16 + 0.14 * pul) + ')';
          rr(ctx, x + 2, y + 2, cell - 4, cell - 4, cell * 0.24);
          ctx.fill();
          ctx.restore();
        }

        if (!co) {
          rr(ctx, x + 2, y + 2, cell - 4, cell - 4, 9);
          ctx.fillStyle = '#ead0a7'; ctx.fill();
          ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(150,100,50,.28)'; ctx.stroke();
          rr(ctx, x + 5, y + 4, cell - 10, (cell - 10) * 0.32, 6);
          ctx.fillStyle = 'rgba(160,110,60,.14)'; ctx.fill();
        } else {
          ctx.save();
          ctx.globalAlpha = al;
          ctx.translate(ox + x + cell / 2, oy + y + cell / 2);
          ctx.scale(sc, sc);
          ctx.translate(-(x + cell / 2), -(y + cell / 2));
          if (co.t === 'bomb') drawBombCell(x, y, cell, T, co);
          else drawBlockCell(x, y, cell, co, T);
          ctx.restore();
        }
      }
    }
    ctx.restore();
  }

  function drawPebbles(state) {
    var pebs = state.pebbles;
    for (var i = 0; i < pebs.length; i++) {
      var p = pebs[i];
      if (!p.alive) continue;
      var tone = PEBBLE_TONES[p.tone % 5];
      var g = ctx.createRadialGradient(p.x - p.r * 0.35, p.y - p.r * 0.42, p.r * 0.12, p.x, p.y, p.r * 1.08);
      g.addColorStop(0, tone[0]);
      g.addColorStop(0.55, tone[1]);
      g.addColorStop(1, tone[2]);
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU);
      ctx.fillStyle = g; ctx.fill();
      ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(72,58,42,.66)'; ctx.stroke();
      /* 굴러가는 무늬 점 2개 */
      ctx.fillStyle = 'rgba(70,56,42,.34)';
      ctx.beginPath(); ctx.arc(p.x + Math.cos(p.ang) * p.r * 0.42, p.y + Math.sin(p.ang) * p.r * 0.42, p.r * 0.2, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(p.x + Math.cos(p.ang + 2.5) * p.r * 0.44, p.y + Math.sin(p.ang + 2.5) * p.r * 0.44, p.r * 0.13, 0, TAU); ctx.fill();
      /* 하이라이트 */
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.beginPath(); ctx.ellipse(p.x - p.r * 0.3, p.y - p.r * 0.38, p.r * 0.3, p.r * 0.18, -0.6, 0, TAU); ctx.fill();
    }
  }


  /* 깔때기·나선 등에서 막힌 바닥 돌판을 눈에 보이게 */
  function drawPlugs(state) {
    var pl = state.geom.plugs || [];
    for (var i = 0; i < pl.length; i++) {
      var p = pl[i];
      var x = p.x1, w = p.x2 - p.x1;
      rr(ctx, x + 1, p.y1 - 5, w - 2, 10, 5);
      ctx.fillStyle = '#8f5a2a'; ctx.fill();
      rr(ctx, x + 3, p.y1 - 3.5, w - 6, 5, 2.5);
      ctx.fillStyle = '#ecc48f'; ctx.fill();
      ctx.fillStyle = 'rgba(120,75,30,.55)';
      for (var k = 1; k < 5; k++) {
        ctx.beginPath(); ctx.arc(x + (w * k / 5), p.y1 + 0.5, 1.5, 0, TAU); ctx.fill();
      }
    }
  }

  /* 문짝 한 쪽: 바깥 경첩을 축으로 안쪽으로 활짝 젖혀 열린다 */
  function drawLeaf(ix, iy, iw, ih, side, open) {
    /* side: -1 왼쪽 문짝, +1 오른쪽 문짝. open: 0 닫힘 → 1 활짝 */
    var half = iw / 2;
    var ang = clamp(open, 0, 1) * 1.40;                  // 문이 여는 각도(약 80°)
    var face = Math.max(0.14, Math.cos(ang));            // 정면으로 보이는 문짝 폭 비율
    var wLeaf = half * face;
    var x = side < 0 ? ix : ix + iw - wLeaf;
    /* 문짝 결(나뭇결·판자) */
    var lg = ctx.createLinearGradient(0, iy, 0, iy + ih);
    lg.addColorStop(0, '#f0ad6d');
    lg.addColorStop(0.5, '#c97e3a');
    lg.addColorStop(1, '#9a5822');
    ctx.fillStyle = lg;
    ctx.fillRect(x, iy, wLeaf, ih);
    if (open < 0.72) {
      ctx.save();
      ctx.globalAlpha = clamp((0.72 - open) / 0.3, 0, 1);
      ctx.strokeStyle = 'rgba(105,56,18,.5)'; ctx.lineWidth = 1.5;
      var planks = 3;
      for (var i = 1; i < planks; i++) {
        var px = x + (wLeaf * i) / planks;
        ctx.beginPath(); ctx.moveTo(px, iy); ctx.lineTo(px, iy + ih); ctx.stroke();
      }
      ctx.strokeStyle = '#6f3f16'; ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, iy + 1, wLeaf - 2, ih - 2);
      /* 금장 손잡이 */
      if (wLeaf > 16) {
        var hx = side < 0 ? x + wLeaf - 7 : x + 7;
        ctx.fillStyle = '#ffd866'; ctx.strokeStyle = '#8a5510'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(hx, iy + ih * 0.56, 3.6, 0, TAU); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }
    /* 열릴수록 두꺼운 모서리면이 밝게 드러난다 */
    if (open > 0.04) {
      var edgeW = Math.max(1.5, wLeaf * 0.42 + Math.sin(ang) * 2.2);
      var ex = side < 0 ? x + wLeaf - edgeW : x;
      var eg = ctx.createLinearGradient(0, iy, 0, iy + ih);
      eg.addColorStop(0, '#ffe2a8');
      eg.addColorStop(0.5, '#f0b467');
      eg.addColorStop(1, '#b87632');
      ctx.fillStyle = eg;
      ctx.fillRect(ex, iy, edgeW, ih);
      ctx.strokeStyle = 'rgba(96,54,18,.75)'; ctx.lineWidth = 1.4;
      ctx.strokeRect(x + 0.5, iy + 0.5, wLeaf - 1, ih - 1);
    }
  }

  function drawDoor(state, T) {
    var g = state.geom;
    var w = 96;
    var doorH = clamp(H - 12 - (g.BB + 14) - 10, 62, 96);
    var doorX = W / 2 - w / 2, doorBot = H - 12, doorTop = doorBot - doorH;
    var cx = W / 2;
    g.doorCy = doorTop + doorH * 0.56;
    var open = state.status === 'clear' ? 1 : clamp(state.doorOpen || 0, 0, 1);
    var gx = clamp(open / 0.75, 0, 1);                    // 문이 75% 이상 열리면 "활짝" 상태

    /* ── 활짝 열렸을 때: 양옆 벽으로 젖혀 붙은 문짝 ── */
    if (gx > 0.02) {
      var pw = 6 + gx * 3;
      var sides = [-1, 1];
      for (var si = 0; si < 2; si++) {
        var sd = sides[si];
        var px = sd < 0 ? doorX - pw : doorX + w;
        ctx.save();
        ctx.globalAlpha = gx;
        var pg = ctx.createLinearGradient(0, doorTop + 8, 0, doorBot);
        pg.addColorStop(0, '#eda968');
        pg.addColorStop(0.5, '#c97e3a');
        pg.addColorStop(1, '#9a5822');
        rr(ctx, px, doorTop + 10, pw, doorH - 14, 2.5);
        ctx.fillStyle = pg; ctx.fill();
        ctx.lineWidth = 1.8; ctx.strokeStyle = '#6f3f16'; ctx.stroke();
        /* 손잡이 */
        ctx.fillStyle = '#ffd866'; ctx.strokeStyle = '#8a5510'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(sd < 0 ? px + pw - 3.4 : px + 3.4, doorTop + doorH * 0.56, 2.6, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    }

    /* 금빛 아치 문틀 */
    ctx.beginPath();
    ctx.moveTo(doorX, doorBot);
    ctx.lineTo(doorX, doorTop + w / 2);
    ctx.arc(cx, doorTop + w / 2, w / 2, Math.PI, 0);
    ctx.lineTo(doorX + w, doorBot);
    ctx.closePath();
    var fg = ctx.createLinearGradient(0, doorTop, 0, doorBot);
    fg.addColorStop(0, '#ffe07a');
    fg.addColorStop(0.5, '#f4ac3c');
    fg.addColorStop(1, '#c97e1c');
    ctx.fillStyle = fg; ctx.fill();
    ctx.lineWidth = 3.5; ctx.strokeStyle = '#875310'; ctx.stroke();

    /* 문 안쪽 */
    var ix = doorX + 7, iy = doorTop + 7, iw = w - 14, ih = doorH - 9;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ix, doorBot - 2);
    ctx.lineTo(ix, iy + iw / 2);
    ctx.arc(cx, iy + iw / 2, iw / 2, Math.PI, 0);
    ctx.lineTo(ix + iw, doorBot - 2);
    ctx.closePath();
    ctx.clip();
    /* 어두운 실내 */
    ctx.fillStyle = '#2a1707';
    ctx.fillRect(ix, iy, iw, ih + 4);
    /* 열렸을 때 황금빛 문 너머 */
    if (open > 0.01) {
      var lg = ctx.createRadialGradient(cx, iy + ih * 0.55, 3, cx, iy + ih * 0.62, ih * 1.05);
      lg.addColorStop(0, '#fffdf0');
      lg.addColorStop(0.38, '#fff2a0');
      lg.addColorStop(0.75, '#ffcf4e');
      lg.addColorStop(1, '#e3921c');
      ctx.globalAlpha = open;
      ctx.fillStyle = lg;
      ctx.fillRect(ix, iy, iw, ih + 4);
      /* 쏟아지는 빛줄기 */
      ctx.fillStyle = 'rgba(255,252,222,.62)';
      for (var i = 0; i < 6; i++) {
        var ang = -Math.PI / 2 + (i - 2.5) * 0.34 + Math.sin(T * 2.6 + i * 1.3) * 0.06;
        ctx.beginPath();
        ctx.moveTo(cx, iy + ih * 0.86);
        ctx.lineTo(cx + Math.cos(ang - 0.05) * 170, iy + ih * 0.86 + Math.sin(ang - 0.05) * 170);
        ctx.lineTo(cx + Math.cos(ang + 0.05) * 170, iy + ih * 0.86 + Math.sin(ang + 0.05) * 170);
        ctx.closePath(); ctx.fill();
      }
      /* 반짝이는 티끌 */
      for (var s = 0; s < 4; s++) {
        var sx = cx + Math.sin(T * 1.7 + s * 2.1) * iw * 0.28;
        var sy = iy + ih * (0.32 + 0.14 * s) + Math.cos(T * 2.3 + s) * 4;
        ctx.globalAlpha = open * (0.45 + 0.4 * Math.sin(T * 4 + s * 1.9));
        drawStar(sx, sy, 4.2, 1.8, '#fffef2');
      }
      ctx.globalAlpha = 1;
    }
    /* 문짝 (닫힘 ↔ 활짝) */
    drawLeaf(ix, iy, iw, ih + 4, -1, open);
    drawLeaf(ix, iy, iw, ih + 4, 1, open);
    /* 닫힌 문 가운데 금빛 별 문장 */
    if (open < 0.45) {
      ctx.globalAlpha = clamp((0.45 - open) / 0.3, 0, 1);
      drawStar(cx, iy + ih * 0.36, 11, 4.6, '#ffd866');
      ctx.strokeStyle = '#8a5510'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(cx, iy + ih * 0.36, 13, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    /* 문 안쪽 테두리 (활짝 열리면 금빛으로 빛난다) */
    ctx.beginPath();
    ctx.moveTo(ix, doorBot - 2);
    ctx.lineTo(ix, iy + iw / 2);
    ctx.arc(cx, iy + iw / 2, iw / 2, Math.PI, 0);
    ctx.lineTo(ix + iw, doorBot - 2);
    ctx.strokeStyle = open > 0.5 ? '#fff6c4' : '#6f3f16';
    ctx.lineWidth = open > 0.5 ? 2.6 : 2;
    ctx.stroke();

    /* 활짝 열린 문 틀 주변 반짝임 */
    if (gx > 0.05) {
      for (var k = 0; k < 4; k++) {
        var tw = 0.5 + 0.5 * Math.sin(T * 5 + k * 1.7);
        var sx2 = k % 2 ? doorX + w + 6 : doorX - 6;
        var sy2 = doorTop + 16 + k * (doorH - 34) / 3;
        ctx.save();
        ctx.globalAlpha = gx * (0.35 + 0.55 * tw);
        drawStar(sx2, sy2, 5.5 + tw * 2, 2.2, '#fff8cc');
        ctx.restore();
      }
    }

    /* EXIT 표지판 — 플레이 중에는 문 열림 진행률(%)을 함께 보여 준다 (열릴수록 환하게 빛난다) */
    var showPct = state.status === 'playing';
    var pct = Math.round(clamp(state.drained / state.goal, 0, 1) * 100);
    var sw = showPct ? 78 : 58;
    rr(ctx, cx - sw / 2, doorTop - 6, sw, 20, 8);
    ctx.save();
    if (open > 0.1 || showPct) { ctx.shadowColor = 'rgba(255,236,130,' + (0.9 * Math.max(open, showPct ? 0.35 : 0)).toFixed(3) + ')'; ctx.shadowBlur = 14 * Math.max(open, showPct ? 0.4 : 0); }
    ctx.fillStyle = open > 0.5 ? '#49d98a' : (showPct ? '#2f8f5e' : '#2e9a62'); ctx.fill();
    ctx.restore();
    ctx.lineWidth = 2.2; ctx.strokeStyle = open > 0.5 ? '#0f5a31' : '#14522f'; ctx.stroke();
    /* 진행률 미니 게이지 (표지판 아래쪽 노란 채움) */
    if (showPct) {
      var bw = sw - 10;
      rr(ctx, cx - bw / 2, doorTop + 9, bw, 3.2, 1.6);
      ctx.fillStyle = 'rgba(12,50,28,.55)'; ctx.fill();
      if (pct > 0) { rr(ctx, cx - bw / 2, doorTop + 9, Math.max(3.2, bw * pct / 100), 3.2, 1.6); ctx.fillStyle = '#ffe27a'; ctx.fill(); }
    }
    ctx.fillStyle = '#f6ffe9'; font(ctx, showPct ? 11 : 12.5, 900);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(showPct ? ('EXIT ' + pct + '%') : 'EXIT', cx, doorTop + 1.5);

    /* 문 앞 화분/꽃 */
    drawFlower(doorX - 16, doorBot - 4, '#ff8fb8');
    drawFlower(doorX + w + 16, doorBot - 4, '#ffd23f');
    return { x: doorX, top: doorTop, w: w, h: doorH };
  }

  function drawFlower(x, y, col) {
    ctx.strokeStyle = '#4f8f3a'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 13); ctx.stroke();
    ctx.fillStyle = col;
    for (var i = 0; i < 5; i++) {
      var a = i * TAU / 5 - Math.PI / 2;
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * 4, y - 15 + Math.sin(a) * 4, 3.3, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath(); ctx.arc(x, y - 15, 2.6, 0, TAU); ctx.fill();
  }

  function drawBottom(state, T) {
    var g = state.geom, BB = g.BB, BX = g.BX, BW = g.BW;
    var gy = BB + 14;
    /* 잔디 언덕 */
    var gg = ctx.createLinearGradient(0, gy, 0, H);
    gg.addColorStop(0, '#c6e89f');
    gg.addColorStop(1, '#8fd06a');
    rr(ctx, 8, gy + 4, W - 16, H - gy - 8, 18);
    ctx.fillStyle = gg; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#5f9c43'; ctx.stroke();
    /* 풀숲 점 */
    ctx.fillStyle = 'rgba(95,156,67,.5)';
    for (var i = 0; i < 8; i++) {
      var gx = 24 + (i * 53) % 380;
      ctx.beginPath(); ctx.ellipse(gx, H - 22 - (i % 3) * 4, 9, 3, 0, 0, TAU); ctx.fill();
    }
    /* 퍼즐판 바로 아래 배출구(어두운 입) */
    rr(ctx, BX - 4, BB, BW + 8, 15, 7);
    ctx.fillStyle = '#40260f'; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#7a4a1e'; ctx.stroke();

    /* 문 위치 계산용 임시 doorTop */
    var DW = 96;
    var doorH = clamp(H - 12 - (BB + 14) - 10, 62, 96);
    var doorTop = H - 12 - doorH;
    var doorX = W / 2 - DW / 2;

    /* 배출구 → 탈출 문 깔때기 */
    if (doorTop > BB + 16) {
      ctx.beginPath();
      ctx.moveTo(BX - 4, BB + 15);
      ctx.lineTo(BX + BW + 4, BB + 15);
      ctx.lineTo(doorX + DW - 16, doorTop + 2);
      ctx.lineTo(doorX + 16, doorTop + 2);
      ctx.closePath();
      var gut = ctx.createLinearGradient(0, BB + 15, 0, doorTop);
      gut.addColorStop(0, '#d4ab74');
      gut.addColorStop(1, '#a8783f');
      ctx.fillStyle = gut; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = '#7a4a1e'; ctx.stroke();
      /* 흘러가는 화살표 */
      var lanes = 5, t0 = (T * 0.55) % 1;
      for (var l = 0; l < lanes; l++) {
        var u = (l / (lanes - 1)) * 2 - 1; // -1..1
        var k = (t0 + l * 0.2) % 1;
        var yy = lerp(BB + 22, doorTop - 4, k);
        var xx = W / 2 + u * lerp((BW / 2) * 0.9, 26, k);
        ctx.globalAlpha = 0.35 * (1 - Math.abs(k - 0.5) * 1.2);
        ctx.fillStyle = '#6f451c';
        ctx.beginPath();
        ctx.moveTo(xx - 5, yy - 3); ctx.lineTo(xx + 5, yy - 3); ctx.lineTo(xx, yy + 4);
        ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    /* 열린 문에서 퍼지는 황금빛 (문틀 바깥으로) */
    var dopen = state.status === 'clear' ? 1 : clamp(state.doorOpen || 0, 0, 1);
    if (dopen > 0.02) {
      var dg = dopen * dopen;
      ctx.save();
      var bg = ctx.createRadialGradient(W / 2, doorTop + doorH * 0.5, 8, W / 2, doorTop + doorH * 0.5, 128);
      bg.addColorStop(0, 'rgba(255,248,200,' + (0.9 * dg).toFixed(3) + ')');
      bg.addColorStop(0.5, 'rgba(255,226,130,' + (0.45 * dg).toFixed(3) + ')');
      bg.addColorStop(1, 'rgba(255,226,130,0)');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.arc(W / 2, doorTop + doorH * 0.5, 128, 0, TAU); ctx.fill();
      ctx.restore();
    }

    drawDoor(state, T);
  }

  /* ── 공주 ─────────────────────────────────────────────────── */
  function drawPrincess(cx, feetY, scale, mood, T) {
    ctx.save();
    ctx.translate(cx, feetY);
    ctx.scale(scale, scale);
    /* 그림자 */
    ctx.fillStyle = 'rgba(90,50,15,.2)';
    ctx.beginPath(); ctx.ellipse(0, 1.5, 15, 4.5, 0, 0, TAU); ctx.fill();
    var bob = mood === 'scared' ? Math.sin(T * 22) * 1.3 : Math.sin(T * 2.6) * 1.1;
    ctx.translate(0, bob);
    /* 팔 */
    ctx.fillStyle = '#ffe3c8'; ctx.strokeStyle = '#d9a67c'; ctx.lineWidth = 1.6;
    if (mood === 'happy') {
      ctx.beginPath(); ctx.arc(-19, -36, 5.4, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(19, -36, 5.4, 0, TAU); ctx.fill(); ctx.stroke();
    } else if (mood === 'scared') {
      ctx.beginPath(); ctx.arc(-17, -38, 5.2, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(17, -38, 5.2, 0, TAU); ctx.fill(); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(-15, -26, 5, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(15, -26, 5, 0, TAU); ctx.fill(); ctx.stroke();
    }
    /* 드레스 */
    var dg = ctx.createLinearGradient(0, -28, 0, 0);
    dg.addColorStop(0, '#ffd6e6');
    dg.addColorStop(0.5, '#ff9dc3');
    dg.addColorStop(1, '#ff6fa4');
    ctx.beginPath();
    ctx.moveTo(-8, -28); ctx.lineTo(8, -28);
    ctx.quadraticCurveTo(20, -12, 22, 0);
    ctx.lineTo(-22, 0);
    ctx.quadraticCurveTo(-20, -12, -8, -28);
    ctx.closePath();
    ctx.fillStyle = dg; ctx.fill();
    ctx.lineWidth = 2.2; ctx.strokeStyle = '#c94878'; ctx.stroke();
    /* 밑단 · 목장식 */
    ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-19, -2.6); ctx.quadraticCurveTo(0, 2.6, 19, -2.6); ctx.stroke();
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath(); ctx.ellipse(0, -27, 9, 4, 0, 0, TAU); ctx.fill();
    /* 뒷머리 */
    ctx.fillStyle = '#8a5a3a';
    ctx.beginPath(); ctx.ellipse(0, -44, 15.5, 15.5, 0, 0, TAU); ctx.fill();
    /* 얼굴 */
    var hg = ctx.createRadialGradient(-4, -46, 2, 0, -42, 16);
    hg.addColorStop(0, '#fff1df');
    hg.addColorStop(1, '#ffd9b8');
    ctx.beginPath(); ctx.arc(0, -41, 12.5, 0, TAU);
    ctx.fillStyle = hg; ctx.fill();
    ctx.lineWidth = 1.8; ctx.strokeStyle = '#d9a67c'; ctx.stroke();
    /* 앞머리 */
    ctx.fillStyle = '#8a5a3a';
    ctx.beginPath();
    ctx.arc(0, -45, 12.7, Math.PI * 1.05, Math.PI * 1.95);
    ctx.quadraticCurveTo(0, -49, -12.2, -44.5);
    ctx.closePath(); ctx.fill();
    /* 쪽머리 */
    ctx.beginPath(); ctx.arc(0, -57, 6, 0, TAU); ctx.fill();
    /* 왕관 */
    ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#b87a00'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-8, -54); ctx.lineTo(-8, -61); ctx.lineTo(-4, -57); ctx.lineTo(0, -64);
    ctx.lineTo(4, -57); ctx.lineTo(8, -61); ctx.lineTo(8, -54);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff6fa4';
    ctx.beginPath(); ctx.arc(0, -58.4, 1.6, 0, TAU); ctx.fill();
    /* 볼터치 */
    ctx.fillStyle = 'rgba(255,130,150,.45)';
    ctx.beginPath(); ctx.arc(-7.2, -37.5, 2.8, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(7.2, -37.5, 2.8, 0, TAU); ctx.fill();
    /* 표정 */
    if (mood === 'scared') {
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(-4.8, -42.2, 3.6, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(4.8, -42.2, 3.6, 0, TAU); ctx.fill();
      ctx.fillStyle = '#4a2c1c';
      ctx.beginPath(); ctx.arc(-4.8, -42.2, 1.7, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(4.8, -42.2, 1.7, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, -35.2, 2.4, 3, 0, 0, TAU); ctx.fill();
    } else if (mood === 'happy') {
      ctx.strokeStyle = '#4a2c1c'; ctx.lineWidth = 1.9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(-4.8, -41.4, 2.7, Math.PI, TAU); ctx.stroke();
      ctx.beginPath(); ctx.arc(4.8, -41.4, 2.7, Math.PI, TAU); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -36.4, 4.2, 0.12 * Math.PI, 0.88 * Math.PI); ctx.stroke();
    } else if (mood === 'dizzy') {
      ctx.strokeStyle = '#4a2c1c'; ctx.lineWidth = 1.9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-6.6, -44); ctx.lineTo(-3, -39.8); ctx.moveTo(-3, -44); ctx.lineTo(-6.6, -39.8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(3, -44); ctx.lineTo(6.6, -39.8); ctx.moveTo(6.6, -44); ctx.lineTo(3, -39.8); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, -35, 3, 2, 0, 0, TAU); ctx.fillStyle = '#4a2c1c'; ctx.fill();
    } else {
      ctx.fillStyle = '#4a2c1c';
      ctx.beginPath(); ctx.ellipse(-4.8, -42.2, 1.9, 2.7, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(4.8, -42.2, 1.9, 2.7, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(-4.2, -43.3, 0.8, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(5.4, -43.3, 0.8, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#4a2c1c'; ctx.lineWidth = 1.7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, -37, 3.4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    }
    ctx.restore();
  }

  /* ══════════════════════════════════════════════════════════
     스테이지별 추적자 (모두 둥글고 익살스러운 카툰 오리지널)
     기준점 (0,0) = 산책로 위 발 위치, 위쪽이 음수 y
     ══════════════════════════════════════════════════════════ */

  /* 1. 거대 젤리 슬라임 */
  function paintSlime(T, s) {
    var wob = Math.sin(T * 4.2);
    var sq = 1 + wob * 0.055;
    ctx.save();
    ctx.scale(s / sq, s * sq);
    var g = ctx.createRadialGradient(-10, -46, 6, 0, -32, 52);
    g.addColorStop(0, '#dcc5ff');
    g.addColorStop(0.45, '#9c70f5');
    g.addColorStop(1, '#5c33c2');
    ctx.beginPath();
    ctx.moveTo(-40, -2);
    ctx.bezierCurveTo(-47, -30, -34, -62, 0, -62);
    ctx.bezierCurveTo(34, -62, 47, -30, 40, -2);
    ctx.quadraticCurveTo(30, 7, 20, -2);
    ctx.quadraticCurveTo(10, 7, 0, -2);
    ctx.quadraticCurveTo(-10, 7, -20, -2);
    ctx.quadraticCurveTo(-30, 7, -40, -2);
    ctx.closePath();
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#43268f'; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    ctx.beginPath(); ctx.ellipse(-14, -48, 13, 7, -0.5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(-29, -33, 3.4, 0, TAU); ctx.fill();
    /* 눈 — 공주 쪽(오른쪽)을 봄 */
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(6, -34, 10, 11, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(27, -33, 9, 10, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2b1a55';
    ctx.beginPath(); ctx.arc(10.5, -33, 4.8, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(30.5, -32, 4.4, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(12.3, -35.2, 1.8, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(32, -34.2, 1.6, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#2b1a55'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(18, -22.5, 6, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    /* 젤리 방울 */
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.beginPath(); ctx.arc(-25, -18, 4 + wob * 1.2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(34, -48, 3, 0, TAU); ctx.fill();
    ctx.restore();
  }

  /* 2. 데굴데굴 거대 바위 */
  function paintBoulder(T, s, spin) {
    ctx.save();
    ctx.scale(s, s);
    var hop = Math.abs(Math.sin(T * 5.2)) * 4;
    ctx.translate(0, -hop);
    var cy = -35;
    ctx.save();
    ctx.translate(0, cy);
    ctx.rotate(spin);
    var g = ctx.createRadialGradient(-12, -14, 6, 0, 0, 42);
    g.addColorStop(0, '#e9e3d7');
    g.addColorStop(0.55, '#b6ad9e');
    g.addColorStop(1, '#7a7162');
    ctx.beginPath();
    for (var i = 0; i <= 12; i++) {
      var a = (i / 12) * TAU;
      var rad = 35 + Math.sin(i * 2.3 + 1) * 2.4;
      var x = Math.cos(a) * rad, y = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#554d3d'; ctx.stroke();
    /* 금 간 틈 */
    ctx.strokeStyle = 'rgba(70,62,50,.55)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-11, -22); ctx.lineTo(-3, -8); ctx.lineTo(-13, 5); ctx.lineTo(-5, 17); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(15, -19); ctx.lineTo(8, -5); ctx.lineTo(19, 8); ctx.stroke();
    /* 밝은 면 */
    ctx.fillStyle = 'rgba(255,255,255,.22)';
    ctx.beginPath(); ctx.ellipse(-13, -20, 12, 7, -0.5, 0, TAU); ctx.fill();
    /* 이끼 */
    ctx.fillStyle = '#7fc25c';
    ctx.beginPath(); ctx.ellipse(-10, -31, 14, 6.5, -0.25, 0, TAU); ctx.fill();
    ctx.fillStyle = '#5ea845';
    ctx.beginPath(); ctx.arc(-2, -33, 2.2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(-16, -28, 1.8, 0, TAU); ctx.fill();
    ctx.restore();
    /* 표정 (회전하지 않음) */
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(3, -40, 7.5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(20, -38, 6.8, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2b241a';
    ctx.beginPath(); ctx.arc(5.5, -39.5, 3.4, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(22, -37.5, 3.1, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#3d3527'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-5, -48); ctx.lineTo(7, -44.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(27, -46); ctx.lineTo(17, -43); ctx.stroke();
    ctx.beginPath(); ctx.arc(12, -27, 5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.restore();
  }

  /* 3. 푸른 물·파도 */
  function paintWave(T, s) {
    ctx.save();
    ctx.scale(s, s);
    var w = Math.sin(T * 3.4) * 3;
    var g = ctx.createLinearGradient(0, -62, 0, 4);
    g.addColorStop(0, '#c2efff');
    g.addColorStop(0.45, '#54b6f6');
    g.addColorStop(1, '#1d6bcc');
    ctx.beginPath();
    ctx.moveTo(-44, 2);
    ctx.bezierCurveTo(-54, -28, -44, -54, -20, -57);
    ctx.bezierCurveTo(-6, -58, 0, -49, 2, -40);
    ctx.bezierCurveTo(9, -53, 23, -59, 35, -50);
    ctx.bezierCurveTo(47, -41, 47, -18, 42, 2);
    ctx.closePath();
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#154f9c'; ctx.stroke();
    /* 하얀 거품 */
    ctx.fillStyle = '#ffffff';
    var foam = [[-20, -58, 11], [-6, -50, 9], [10, -59, 11], [27, -57, 10], [39, -46, 8], [2, -40, 6.5], [-34, -44, 6]];
    for (var i = 0; i < foam.length; i++) {
      ctx.beginPath(); ctx.arc(foam[i][0], foam[i][1] + (i % 2 ? w : -w) * 0.4, foam[i][2], 0, TAU); ctx.fill();
    }
    /* 물방울 */
    ctx.fillStyle = '#bfeaff';
    ctx.beginPath(); ctx.arc(-36, -60 + w, 3.4, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(48, -34 - w, 3, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(20, -68, 2.6, 0, TAU); ctx.fill();
    /* 눈 */
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(4, -26, 9, 10, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(24, -25, 8, 9, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#0e3d7a';
    ctx.beginPath(); ctx.arc(7.5, -25, 4.2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(27, -24, 3.8, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(9, -27, 1.5, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#0e3d7a'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(15, -15, 5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.restore();
  }

  /* 4. 꼬마 유령 떼 */
  function drawOneGhost(gx, gy, r, T, ph, tilt) {
    ctx.save();
    ctx.translate(gx, gy + Math.sin(T * 3 + ph) * 4);
    ctx.rotate(tilt + Math.sin(T * 4 + ph) * 0.07);
    var g = ctx.createLinearGradient(0, -r * 2.1, 0, r * 0.5);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.6, '#eee9ff');
    g.addColorStop(1, '#c5bbf5');
    ctx.beginPath();
    ctx.arc(0, -r * 0.25, r, Math.PI, 0);
    ctx.lineTo(r, r * 0.32);
    ctx.quadraticCurveTo(r * 0.66, r * 0.06, r * 0.33, r * 0.32);
    ctx.quadraticCurveTo(0, r * 0.06, -r * 0.33, r * 0.32);
    ctx.quadraticCurveTo(-r * 0.66, r * 0.06, -r, r * 0.32);
    ctx.closePath();
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 2.4; ctx.strokeStyle = '#9c8fe0'; ctx.stroke();
    /* 눈 · 입 */
    ctx.fillStyle = '#3a2f6b';
    ctx.beginPath(); ctx.ellipse(-r * 0.34, -r * 0.52, r * 0.17, r * 0.22, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(r * 0.34, -r * 0.52, r * 0.17, r * 0.22, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-r * 0.29, -r * 0.58, r * 0.06, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(r * 0.39, -r * 0.58, r * 0.06, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, -r * 0.16, r * 0.2, r * 0.26, 0, 0, TAU); ctx.fillStyle = '#3a2f6b'; ctx.fill();
    ctx.fillStyle = 'rgba(255,140,170,.45)';
    ctx.beginPath(); ctx.arc(-r * 0.56, -r * 0.28, r * 0.15, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(r * 0.56, -r * 0.28, r * 0.15, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function paintGhosts(T, s) {
    ctx.save();
    ctx.scale(s, s);
    drawOneGhost(-26, -2, 21, T, 0, 0.14);
    drawOneGhost(8, -14, 17, T, 1.5, -0.1);
    drawOneGhost(31, -1, 13.5, T, 3, 0.2);
    ctx.restore();
  }

  /* 5. 심술쟁이 꼬마 용 */
  function paintDragon(T, s) {
    ctx.save();
    ctx.scale(s, s);
    var bob = Math.sin(T * 3.6) * 2.2;
    /* 꼬리 */
    ctx.strokeStyle = '#e5672e'; ctx.lineWidth = 11; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-24, -10 + bob); ctx.quadraticCurveTo(-42, -12 + bob, -46, -24 + bob); ctx.stroke();
    /* 꼬리 불꽃 */
    var fl = 1 + 0.2 * Math.sin(T * 12);
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.ellipse(-48, -28 + bob, 5 * fl, 8 * fl, 0.4, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffe27a';
    ctx.beginPath(); ctx.ellipse(-47, -27 + bob, 2.4 * fl, 4 * fl, 0.4, 0, TAU); ctx.fill();
    /* 날개 */
    ctx.fillStyle = '#ffd166'; ctx.strokeStyle = '#c98a1e'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -42 + bob);
    ctx.quadraticCurveTo(-40, -66 + bob, -36, -34 + bob);
    ctx.quadraticCurveTo(-28, -26 + bob, -8, -30 + bob);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    /* 몸통 */
    var g = ctx.createRadialGradient(-8, -36 + bob, 6, 0, -26 + bob, 44);
    g.addColorStop(0, '#ffc38f');
    g.addColorStop(0.5, '#ff8e4c');
    g.addColorStop(1, '#dc5c26');
    ctx.beginPath(); ctx.ellipse(0, -27 + bob, 30, 28, 0, 0, TAU);
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#8f3a12'; ctx.stroke();
    /* 배 */
    ctx.fillStyle = '#ffe7c2';
    ctx.beginPath(); ctx.ellipse(2, -17 + bob, 19, 17, 0, 0, TAU); ctx.fill();
    /* 뿔 */
    ctx.fillStyle = '#fff0d0'; ctx.strokeStyle = '#b88a4a'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-8, -52 + bob); ctx.lineTo(-11, -64 + bob); ctx.lineTo(-2, -55 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(8, -53 + bob); ctx.lineTo(12, -64 + bob); ctx.lineTo(16, -52 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
    /* 주둥이 */
    ctx.beginPath(); ctx.ellipse(21, -22 + bob, 16, 12.5, 0, 0, TAU);
    ctx.fillStyle = '#ff9d55'; ctx.fill();
    ctx.lineWidth = 2.6; ctx.strokeStyle = '#8f3a12'; ctx.stroke();
    ctx.fillStyle = '#8f3a12';
    ctx.beginPath(); ctx.arc(24, -25 + bob, 1.8, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(31, -24 + bob, 1.8, 0, TAU); ctx.fill();
    /* 눈 */
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(3, -38 + bob, 8, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(17, -37 + bob, 6.8, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2b1a12';
    ctx.beginPath(); ctx.arc(5.5, -37.5 + bob, 3.6, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(19, -36.5 + bob, 3.2, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#5c260c'; ctx.lineWidth = 2.8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-6, -47 + bob); ctx.lineTo(6, -43 + bob); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(25, -45 + bob); ctx.lineTo(16, -42 + bob); ctx.stroke();
    /* 콧김 불씨 */
    var p = (T * 2.2) % 1;
    if (p < 0.6) {
      ctx.globalAlpha = 1 - p / 0.6;
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath(); ctx.arc(40 + p * 14, -22 + bob - p * 6, 4 - p * 2, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  /* 6. 꿀벌 떼 */
  function drawOneBee(bx, by, r, T, ph) {
    ctx.save();
    ctx.translate(bx, by + Math.sin(T * 7 + ph) * 3);
    var flap = 0.35 + 0.65 * Math.abs(Math.sin(T * 28 + ph));
    /* 날개 */
    ctx.fillStyle = 'rgba(255,255,255,.8)';
    ctx.beginPath(); ctx.ellipse(-r * 0.15, -r * 1.15, r * 0.5, r * 0.34 * flap, -0.5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(r * 0.25, -r * 1.15, r * 0.44, r * 0.3 * flap, 0.5, 0, TAU); ctx.fill();
    /* 몸통 */
    var g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, 1, 0, 0, r * 1.15);
    g.addColorStop(0, '#fff1a6');
    g.addColorStop(0.5, '#ffd23f');
    g.addColorStop(1, '#e09a12');
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU);
    ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = '#4a3410';
    ctx.fillRect(-r * 0.42, -r, r * 0.3, r * 2);
    ctx.fillRect(r * 0.12, -r, r * 0.28, r * 2);
    ctx.restore();
    ctx.lineWidth = 1.8; ctx.strokeStyle = '#6d4a08';
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
    /* 침 */
    ctx.fillStyle = '#6d4a08';
    ctx.beginPath(); ctx.moveTo(-r * 0.92, -r * 0.1); ctx.lineTo(-r * 1.4, 0); ctx.lineTo(-r * 0.92, r * 0.28); ctx.closePath(); ctx.fill();
    /* 눈 */
    ctx.fillStyle = '#2b1f08';
    ctx.beginPath(); ctx.arc(r * 0.42, -r * 0.18, r * 0.2, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(r * 0.48, -r * 0.26, r * 0.07, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function paintBees(T, s) {
    ctx.save();
    ctx.scale(s, s);
    drawOneBee(-24, -4, 13, T, 0);
    drawOneBee(0, -16, 15, T, 1.4);
    drawOneBee(18, -1, 12, T, 2.6);
    drawOneBee(33, -12, 11, T, 3.8);
    ctx.restore();
  }

  /* 7. 거대 눈덩이 */
  function paintSnowball(T, s, spin) {
    ctx.save();
    ctx.scale(s, s);
    var cy = -36;
    var g = ctx.createRadialGradient(-13, -50, 4, 0, cy, 42);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.55, '#d9f0ff');
    g.addColorStop(1, '#98c9f2');
    ctx.beginPath(); ctx.arc(0, cy, 36, 0, TAU);
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#6ba3d6'; ctx.stroke();
    /* 굴러가는 눈 결정 무늬 */
    ctx.save();
    ctx.translate(0, cy); ctx.rotate(spin);
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    for (var i = 0; i < 6; i++) {
      var a = i * TAU / 6;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 11, Math.sin(a) * 11); ctx.lineTo(Math.cos(a) * 22, Math.sin(a) * 22); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(140,190,235,.35)';
    ctx.beginPath(); ctx.arc(-16, 14, 6, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(14, -14, 4.5, 0, TAU); ctx.fill();
    ctx.restore();
    /* 얼굴 */
    ctx.fillStyle = '#2c4c6e';
    ctx.beginPath(); ctx.ellipse(6, -42, 3.4, 4.6, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(19, -40, 3.1, 4.2, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(7, -43.6, 1.3, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(20, -41.6, 1.2, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,150,170,.5)';
    ctx.beginPath(); ctx.arc(-3, -35, 4, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(25, -33, 3.6, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#2c4c6e'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(12, -32, 4.5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    /* 눈가루 */
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.arc(-34, -6 + Math.sin(T * 5) * 2, 4, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(-42, -16 + Math.cos(T * 4) * 2, 2.6, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(38, -4 + Math.sin(T * 5 + 1) * 2, 3.4, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  /* 8. 모래 폭풍 */
  function paintSandstorm(T, s) {
    ctx.save();
    ctx.scale(s * 1.1, s * 1.1);
    var bands = [
      { y: -8, rx: 16, col: '#c9822c' },
      { y: -21, rx: 25, col: '#dd9a3f' },
      { y: -35, rx: 34, col: '#eab658' },
      { y: -50, rx: 42, col: '#f6d27e' }
    ];
    for (var i = 0; i < bands.length; i++) {
      ctx.beginPath();
      ctx.ellipse(Math.sin(T * 5 + i * 1.1) * 4, bands[i].y, bands[i].rx, 9.5, 0, 0, TAU);
      ctx.fillStyle = bands[i].col; ctx.fill();
      if (i === 0 || i === bands.length - 1) {
        ctx.lineWidth = 2.4; ctx.strokeStyle = '#96601c'; ctx.stroke();
      }
    }
    /* 소용돌이 선 */
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    for (var k = 0; k < 3; k++) {
      var yy = -14 - k * 14, rr0 = 12 + k * 8;
      ctx.beginPath();
      ctx.ellipse(Math.sin(T * 5 + k) * 4, yy, rr0, 4, 0, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
    /* 눈썹 잔뜩 찌푸린 눈 */
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(4, -46, 8.5, 8, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(22, -44, 7.5, 7, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#3d2a10';
    ctx.beginPath(); ctx.arc(7, -45, 3.9, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(24, -43, 3.5, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#3d2a10'; ctx.lineWidth = 2.8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-5, -54); ctx.lineTo(8, -50); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(31, -52); ctx.lineTo(20, -49); ctx.stroke();
    ctx.beginPath(); ctx.arc(13, -35, 5, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
    /* 날리는 모래 알갱이 */
    ctx.fillStyle = '#f2cc86';
    for (var d = 0; d < 5; d++) {
      var ph = (T * 1.4 + d * 0.2) % 1;
      ctx.globalAlpha = 0.85 * (1 - ph);
      ctx.beginPath();
      ctx.arc(-44 * Math.sin(d * 2.1 + T) - 30 * Math.cos(d * 1.3), -8 - ph * 48, 2.2, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  /* 9. 톱니바퀴 수레 */
  function drawGear(cx2, cy2, r, rot) {
    ctx.save();
    ctx.translate(cx2, cy2);
    ctx.rotate(rot);
    ctx.fillStyle = '#98a1b0'; ctx.strokeStyle = '#4f5868'; ctx.lineWidth = 2.2;
    for (var i = 0; i < 8; i++) {
      var a = i * TAU / 8;
      ctx.save(); ctx.rotate(a);
      rr(ctx, -r * 0.26, -r * 1.22, r * 0.52, r * 0.42, 2.5);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU);
    ctx.fillStyle = '#b9c2d0'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.42, 0, TAU);
    ctx.fillStyle = '#ffd23f'; ctx.fill();
    ctx.strokeStyle = '#7a5a00'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.restore();
  }
  function paintGearcart(T, s, spin) {
    ctx.save();
    ctx.scale(s, s);
    var bump = Math.sin(T * 9) * 0.8;
    ctx.translate(0, bump - 6);
    /* 바퀴 2개 (톱니바퀴) */
    drawGear(-21, 8, 14, spin);
    drawGear(22, 8, 11, -spin * 1.2);
    /* 수레 몸통 */
    var g = ctx.createLinearGradient(0, -48, 0, 0);
    g.addColorStop(0, '#e6a862');
    g.addColorStop(0.5, '#c4813f');
    g.addColorStop(1, '#96571f');
    ctx.beginPath();
    ctx.moveTo(-36, -44); ctx.lineTo(36, -44);
    ctx.lineTo(29, -1); ctx.lineTo(-29, -1);
    ctx.closePath();
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#5f3712'; ctx.stroke();
    /* 철제 띠 */
    ctx.fillStyle = '#98a1b0';
    ctx.fillRect(-17, -43, 7, 41);
    ctx.fillRect(10, -43, 7, 41);
    ctx.strokeStyle = '#4f5868'; ctx.lineWidth = 1.5;
    ctx.strokeRect(-17, -43, 7, 41);
    ctx.strokeRect(10, -43, 7, 41);
    /* 금장 별 */
    drawStar(-5, -24, 9, 3.8, '#ffd23f');
    /* 리벳 */
    ctx.fillStyle = '#ffe9a6';
    ctx.beginPath(); ctx.arc(-30, -38, 2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(30, -38, 2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(-23, -6, 2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(23, -6, 2, 0, TAU); ctx.fill();
    /* 장난감 같은 눈 — 수레 앞쪽 */
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(8, -52, 7.5, 8.5, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(25, -50, 6.6, 7.4, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2b2318';
    ctx.beginPath(); ctx.arc(10.5, -51, 3.4, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(27, -49.4, 3, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#3d2c12'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-2, -60); ctx.lineTo(9, -56); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(34, -57); ctx.lineTo(24, -54); ctx.stroke();
    /* 굴러가는 먼지 */
    ctx.fillStyle = 'rgba(210,180,130,.7)';
    ctx.beginPath(); ctx.arc(-40, -2 + Math.sin(T * 8) * 2, 4.5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(-48, -8 + Math.cos(T * 7) * 2, 3, 0, TAU); ctx.fill();
    ctx.restore();
  }

  /* 10. 슬라임 + 파도 콤보 */
  function paintCombo(T, s) {
    ctx.save();
    ctx.scale(s, s);
    ctx.save();
    ctx.translate(0, 3);
    ctx.scale(1.04, 0.96);
    paintWave(T, 0.98);
    ctx.restore();
    ctx.save();
    ctx.translate(-4, -22 + Math.sin(T * 4.2) * 2);
    ctx.scale(0.78, 0.78);
    paintSlime(T, 1);
    ctx.restore();
    ctx.restore();
  }

  function paintChaser(type, T, spin) {
    if (type === 'slime') paintSlime(T, 1);
    else if (type === 'boulder') paintBoulder(T, 1, spin);
    else if (type === 'wave') paintWave(T, 1);
    else if (type === 'ghosts') paintGhosts(T, 1);
    else if (type === 'dragon') paintDragon(T, 1);
    else if (type === 'bees') paintBees(T, 1);
    else if (type === 'snowball') paintSnowball(T, 1, spin);
    else if (type === 'sandstorm') paintSandstorm(T, 1);
    else if (type === 'gearcart') paintGearcart(T, 1, spin);
    else paintCombo(T, 1);
  }

  function pointOnTrack(track, p) {
    p = clamp(p, 0, 1);
    var total = 0, i, segLens = [];
    for (i = 0; i < track.length - 1; i++) {
      var dx = track[i + 1][0] - track[i][0], dy = track[i + 1][1] - track[i][1];
      var L = Math.sqrt(dx * dx + dy * dy);
      segLens.push(L);
      total += L;
    }
    var target = total * p;
    for (i = 0; i < segLens.length; i++) {
      if (target <= segLens[i] || i === segLens.length - 1) {
        var t = segLens[i] > 0 ? clamp(target / segLens[i], 0, 1) : 0;
        return [lerp(track[i][0], track[i + 1][0], t), lerp(track[i][1], track[i + 1][1], t)];
      }
      target -= segLens[i];
    }
    return track[track.length - 1];
  }

  function drawChaser(state, T) {
    var st = state.st;
    var pt = pointOnTrack(state.geom.track, clamp(state.chaserShown, 0, 1));
    var danger = (state.timeLimit ? state.timeLeft <= 10 : state.movesLeft <= 2) && state.status === 'playing';
    var hop = Math.sin(clamp(state.chaserHop, 0, 1) * Math.PI) * 11;
    var lunge = state.status === 'caught' ? easeOut(clamp(state.caughtT / 0.28, 0, 1)) : 0;
    ctx.save();
    ctx.translate(pt[0], pt[1] - 3);
    /* 발밑 그림자 */
    ctx.fillStyle = 'rgba(70,40,10,.2)';
    ctx.beginPath(); ctx.ellipse(0, 2, 32, 6.5, 0, 0, TAU); ctx.fill();
    /* 위험 경고 고리 */
    if (danger) {
      var pl = 0.5 + 0.5 * Math.sin(T * 10);
      ctx.strokeStyle = 'rgba(255,70,90,' + (0.25 + pl * 0.45) + ')';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, -30, 46 + pl * 4, 42 + pl * 4, 0, 0, TAU); ctx.stroke();
    }
    ctx.translate(lunge * 12, -hop);
    var sc = 1 + lunge * 0.1;
    ctx.scale(sc, sc);
    /* 추적자마다 약간씩 다른 크기 */
    var type = st.chaser;
    if (type === 'bees' || type === 'ghosts') ctx.scale(1.02, 1.02);
    var spin = state.chaserShown * 15 + state.chaserHop * 1.2 + T * 0.25;
    paintChaser(type, T, spin);
    ctx.restore();
  }

  /* ── 공주 상태(대기/탈출/잡힘) ───────────────────────────── */
  function drawPrincessState(state, T) {
    if (state.status === 'win' || state.status === 'clear') {
      var w = state.status === 'clear' ? WIN_CLEAR_T : state.winT;
      var g = state.geom;
      var chuteX = g.BX + state.chuteCol * g.cell + g.cell / 2;
      var slideTop = BY - 24;
      if (w < WIN_HOP_START) {
        /* 문이 활짝 열리는 동안 발판에서 기대하며 콩콩 */
        var dk = clamp(w / WIN_DOOR_T, 0, 1);
        var hop0 = Math.abs(Math.sin(w * Math.PI * 3.1)) * 10 * dk;
        drawPrincess(PLAT.px, PLAT.y - hop0, 1, 'happy', T);
      } else if (w < WIN_HOP_END) {
        /* 활짝 열린 문을 향해 통로 입구 위로 폴짝 */
        var k = easeInOut((w - WIN_HOP_START) / (WIN_HOP_END - WIN_HOP_START));
        var x = lerp(PLAT.px, chuteX, k);
        var y = lerp(PLAT.y, slideTop, k) - Math.sin(k * Math.PI) * 26;
        drawPrincess(x, y, 1 - k * 0.15, 'happy', T);
      } else if (w < WIN_SLIDE_END) {
        /* 빈 칸 통로를 타고 천천히 미끄럼 (2.0초) */
        var k2 = clamp((w - WIN_HOP_END) / (WIN_SLIDE_END - WIN_HOP_END), 0, 1);
        var e2 = easeInOut(k2);
        var y2 = lerp(slideTop, g.BB - 6, e2);
        /* 통로 벽쪽 반짝이 흔적 */
        ctx.save();
        for (var si = 0; si < 2; si++) {
          var side = si ? 1 : -1;
          ctx.globalAlpha = 0.55 + 0.3 * Math.sin(T * 12 + si * 2);
          drawStar(chuteX + side * (g.cell * 0.34 + Math.sin(T * 14 + si) * 3), y2 - 34 - si * 12, 5, 2.2, '#fff3b0');
          ctx.globalAlpha = 0.35;
          drawStar(chuteX + side * (g.cell * 0.28), y2 - 70 - si * 26, 3.6, 1.6, '#fff8d8');
        }
        /* 살짝 기운 자세로 미끄러지는 치마·리본 흔들림 */
        ctx.globalAlpha = 1;
        ctx.translate(chuteX, y2);
        ctx.rotate(Math.sin(k2 * Math.PI * 5.5) * 0.07);
        ctx.translate(-chuteX, -y2);
        drawPrincess(chuteX, y2, 0.85, 'happy', T);
        ctx.restore();
      } else if (w < WIN_ENTER_END) {
        /* 활짝 열린 문 안으로 쏙 */
        var k3 = clamp((w - WIN_SLIDE_END) / (WIN_ENTER_END - WIN_SLIDE_END), 0, 1);
        var e3 = easeInOut(k3);
        var x3 = lerp(chuteX, W / 2, e3);
        var y3 = lerp(g.BB - 6, g.doorCy + 10, e3);
        drawPrincess(x3, y3, lerp(0.85, 0.14, e3 * e3), 'happy', T);
      } else {
        /* 문 안에 다 들어갔다: 문 속 반짝임만 */
        ctx.save();
        ctx.globalAlpha = 0.85;
        drawStar(W / 2 + Math.sin(T * 9) * 4, g.doorCy + 4 - Math.abs(Math.sin(T * 4)) * 5, 6.5, 2.8, '#fffbe0');
        ctx.restore();
      }
    } else if (state.status === 'caught') {
      var ct = clamp(state.caughtT / 0.3, 0, 1);
      drawPrincess(PLAT.px, PLAT.y + ct * 2, 1, 'scared', T);
    } else if (state.status === 'fail') {
      drawPrincess(PLAT.px, PLAT.y, 1, 'dizzy', T);
    } else {
      var mood = (state.timeLimit ? state.timeLeft <= 10 : state.movesLeft <= 2) ? 'scared' : 'idle';
      /* 위협이 아주 가까우면 공포 표정 */
      if (state.chaserShown > 0.8) mood = 'scared';
      drawPrincess(PLAT.px, PLAT.y, 1, mood, T);
    }
  }

  /* ── 파티클·효과 ─────────────────────────────────────────── */
  function drawFx(state) {
    var list = state.fx;
    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      var k = clamp(f.life / f.max, 0, 1);
      if (f.type === 'shard') {
        ctx.save();
        ctx.translate(f.x, f.y); ctx.rotate(f.rot);
        ctx.globalAlpha = clamp(1.15 - k, 0, 1);
        rr(ctx, -f.size / 2, -f.size / 2, f.size, f.size, f.size * 0.28);
        ctx.fillStyle = f.col; ctx.fill();
        ctx.restore();
      } else if (f.type === 'dot') {
        ctx.globalAlpha = clamp(1.15 - k, 0, 1);
        ctx.fillStyle = f.col;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.size * (1 - k * 0.4), 0, TAU); ctx.fill();
        ctx.globalAlpha = 1;
      } else if (f.type === 'ring') {
        ctx.globalAlpha = (1 - k) * 0.85;
        ctx.strokeStyle = f.col; ctx.lineWidth = 3.5 * (1 - k) + 1;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.size * (0.35 + easeOut(k) * 1.15), 0, TAU); ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (f.type === 'text') {
        ctx.globalAlpha = clamp(1 - k * k * k, 0, 1);
        font(ctx, f.size, 900);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(60,30,5,.9)';
        ctx.strokeText(f.text, f.x, f.y);
        ctx.fillStyle = f.col;
        ctx.fillText(f.text, f.x, f.y);
        ctx.globalAlpha = 1;
      } else if (f.type === 'star') {
        ctx.globalAlpha = clamp(1 - k, 0, 1);
        drawStar(f.x, f.y, f.size * (1 - k * 0.4), f.size * 0.44, f.col);
        ctx.globalAlpha = 1;
      } else if (f.type === 'exit') {
        var t = easeInOut(k);
        var ex = lerp(f.x, f.tx, t), ey = lerp(f.y, f.ty, t) - Math.sin(t * Math.PI) * 20;
        ctx.globalAlpha = clamp(1 - k * 0.35, 0, 1);
        var tone = PEBBLE_TONES[f.col % 5];
        ctx.beginPath(); ctx.arc(ex, ey, f.r * (1 - t * 0.5), 0, TAU);
        ctx.fillStyle = tone[1]; ctx.fill();
        ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(72,58,42,.6)'; ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (f.type === 'confetti') {
        ctx.save();
        ctx.translate(f.x, f.y); ctx.rotate(f.rot);
        ctx.globalAlpha = clamp(1.2 - k, 0, 1);
        ctx.fillStyle = f.col;
        ctx.fillRect(-f.size / 2, -f.size / 3, f.size, f.size * 0.62);
        ctx.restore();
      }
    }
  }

  function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }

  /* ─────────────────────────────────────────────── */
  Arcade.register({
    id: 'rescue',
    title: '공주를 구하세요!',
    emoji: '👸',
    theme: 'puzzle',
    tags: ['퍼즐', '매치3', '구출'],
    desc: '인접한 두 블록을 맞바꿔 가로·세로 3개 이상 맞추면 팡! 사라진 블록 수만큼 위쪽 자갈이 흘러내려 탈출 문이 조금씩 열리고, 뒤에서 다가오는 슬라임·바위·파도·유령 떼를 피해 공주를 탈출시키는 10단계 매치-3 구출 퍼즐!',
    bestKey: BEST_KEY,
    formatBest: function (v) { return v + '단계'; },
    controls: '인접한 두 블록을 클릭·드래그로 맞바꿔 가로·세로 3개 이상 맞추기 · 4개 이상·L/T자 매치는 폭탄 블록 생성',

    mount: function (root) {
      ensureStyle();

      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>👸 공주를 구하세요!</h1>' +
              '<p class="sub">인접한 두 블록을 맞바꿔 3개 이상 맞추면 자갈이 쏟아져 탈출 문이 조금씩 열려요! 위협을 피해 공주를 탈출시키세요!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">스테이지</span><span class="val" id="rs-hud-stage">1 / ' + STAGES.length + '</span></div>' +
              '<div class="pill"><span class="lbl">남은 자갈</span><span class="val" id="rs-hud-pebbles">0개</span></div>' +
              '<div class="pill"><span class="lbl" id="rs-hud-moves-lbl">남은 횟수</span><span class="val" id="rs-hud-moves">0회</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="rs-root">' +
          '<div class="rs-stage-wrap">' +
            '<canvas class="rs-canvas" id="rs-canvas" role="img" aria-label="공주를 구하세요! 매치-3 블록 퍼즐 게임 화면"></canvas>' +
            '<div class="rs-banner" id="rs-banner" aria-live="polite"></div>' +
            '<div class="result-overlay" id="rs-overlay" role="dialog" aria-label="게임 결과">' +
              '<h3 id="rs-ovtitle">STAGE CLEAR!</h3>' +
              '<p id="rs-ovsub"></p>' +
              '<div class="new-record" id="rs-newrec" hidden>🏆 최고 기록!</div>' +
              '<div class="big" id="rs-ovbig"></div>' +
              '<div class="ov-actions">' +
                '<button class="btn primary" type="button" id="rs-primary">다음 스테이지 →</button>' +
                '<button class="btn" type="button" id="rs-secondary">다시 하기</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<p class="rs-hint" id="rs-hint">인접한 두 블록을 <b>눌러 맞바꿔</b> 가로·세로 <b>3개 이상</b> 맞추면 사라진 만큼 위쪽 자갈이 아래로 쏟아져 <b>탈출 문</b>이 조금씩 열려요!</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var canvas = $('rs-canvas');
      ctx = canvas.getContext('2d');
      var overlay = $('rs-overlay');
      var ovTitle = $('rs-ovtitle');
      var ovSub = $('rs-ovsub');
      var ovBig = $('rs-ovbig');
      var ovNew = $('rs-newrec');
      var btnPrimary = $('rs-primary');
      var btnSecondary = $('rs-secondary');
      var bannerEl = $('rs-banner');
      var hudStageEl = $('rs-hud-stage');
      var hudPebblesEl = $('rs-hud-pebbles');
      var hudMovesLblEl = $('rs-hud-moves-lbl');
      var hudMovesEl = $('rs-hud-moves');

      var state = null;
      var T = 0, lastTs = 0, rafId = 0, destroyed = false, accum = 0;
      var bannerT = 0, bannerDur = 0;
      var storedBest = Number(Arcade.storage.get(BEST_KEY, 0)) || 0;
      var dpr = 1;
      var drag = null;

      var ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
      function listen(el, type, fn, opts) {
        if (!el) return;
        if (ac) el.addEventListener(type, fn, Object.assign({}, opts, { signal: ac.signal }));
        else el.addEventListener(type, fn, opts);
      }

      function updateHud() {
        if (!state) return;
        var st = state.st;
        hudStageEl.textContent = (state.stageIdx + 1) + ' / ' + STAGES.length;
        hudPebblesEl.textContent = Math.max(0, state.goal - state.drained) + '개';
        if (state.timeLimit) {
          hudMovesLblEl.textContent = '남은 시간';
          var secs = Math.max(0, Math.ceil(state.timeLeft));
          hudMovesEl.textContent = secs + '초';
          hudMovesEl.style.color = secs <= 10 ? '#dc2626' : '';
        } else {
          hudMovesLblEl.textContent = '남은 횟수';
          hudMovesEl.textContent = state.movesLeft + '회';
          hudMovesEl.style.color = state.movesLeft <= 2 ? '#dc2626' : '';
        }
        if (hudMovesEl.parentNode) {
          if ((state.timeLimit && state.timeLeft <= 10) || (!state.timeLimit && state.movesLeft <= 2)) hudMovesEl.parentNode.classList.add('hot');
          else hudMovesEl.parentNode.classList.remove('hot');
        }
      }

      function showBanner(text, sec, cls) {
        bannerEl.textContent = text;
        bannerEl.className = 'rs-banner show' + (cls ? ' ' + cls : '');
        bannerT = 0; bannerDur = sec || 2;
      }
      function hideBanner() { bannerEl.className = 'rs-banner'; bannerDur = 0; }

      function showOverlay(kind) {
        if (!state) return;
        var allClear = kind === 'clear' && state.stageIdx === STAGES.length - 1;
        overlay.classList.add('show');
        ovNew.hidden = !state.newRecord;
        if (kind === 'clear') {
          ovTitle.textContent = allClear ? 'ALL CLEAR!' : 'STAGE CLEAR!';
          ovSub.textContent = allClear
            ? '열 개의 성문을 모두 지났어요! 공주가 무사히 탈출했습니다 💖'
            : (state.stageIdx + 1) + '단계 · 자갈 ' + state.goal + '개가 탈출 문으로 빠져나갔어요!';
          ovBig.textContent = '공주 탈출 성공! 👸';
          btnPrimary.textContent = allClear ? '1단계부터 다시' : '다음 스테이지 →';
          btnSecondary.textContent = '다시 하기';
          btnSecondary.hidden = false;
        } else {
          ovTitle.textContent = 'GAME OVER';
          ovSub.textContent = state.st.chaserName + '에게 공주가 잡혔어요! · 남은 자갈 ' + Math.max(0, state.goal - state.drained) + '개';
          ovBig.textContent = '도전 ' + (state.stageIdx + 1) + '단계';
          btnPrimary.textContent = '다시 도전';
          btnSecondary.textContent = '1단계부터';
          btnSecondary.hidden = state.stageIdx === 0;
        }
      }
      function hideOverlay() { overlay.classList.remove('show'); }

      /* ── 파티클 ───────────────────────────────── */
      function addShard(x, y, col, s) {
        s.fx.push({ type: 'shard', x: x, y: y, vx: rand(-150, 150), vy: rand(-270, -70), life: 0, max: rand(0.42, 0.78), col: col, size: rand(5, 9), rot: rand(0, TAU), vr: rand(-9, 9), grav: 950 });
      }
      function addSpark(x, y, col, s) {
        s.fx.push({ type: 'dot', x: x, y: y, vx: rand(-90, 90), vy: rand(-170, -30), life: 0, max: rand(0.28, 0.52), col: col, size: rand(2, 3.6), grav: 320 });
      }
      function addRing(x, y, col, size, s) {
        s.fx.push({ type: 'ring', x: x, y: y, life: 0, max: 0.4, col: col, size: size });
      }
      function addText(x, y, text, col, size, s) {
        var half = (String(text).length * size * 0.62) / 2 + 6;
        x = clamp(x, Math.min(half, W / 2), Math.max(W - half, W / 2));
        s.fx.push({ type: 'text', x: x, y: clamp(y, 24, H - 24), life: 0, max: 0.95, text: text, col: col, size: size, vy: -46 });
      }
      function addConfetti(s, n) {
        var cols = ['#ffd23f', '#ff7aa8', '#6fd0ff', '#8fe08a', '#c59bff', '#ffa25c'];
        for (var i = 0; i < n; i++) {
          s.fx.push({ type: 'confetti', x: rand(20, W - 20), y: rand(-60, 120), vx: rand(-40, 40), vy: rand(80, 230), life: 0, max: rand(1.3, 2.3), col: pick(cols), size: rand(6, 11), rot: rand(0, TAU), vr: rand(-6, 6), grav: 110 });
        }
      }
      function updateFx(s, dt) {
        var list = s.fx;
        for (var i = list.length - 1; i >= 0; i--) {
          var f = list[i];
          f.life += dt;
          if (f.life >= f.max) { list.splice(i, 1); continue; }
          if (f.type === 'shard' || f.type === 'dot' || f.type === 'confetti') {
            f.vy += (f.grav || 600) * dt;
            f.x += f.vx * dt; f.y += f.vy * dt;
            if (f.vr) f.rot += f.vr * dt;
          } else if (f.type === 'text' || f.type === 'star') {
            f.y += (f.vy || 0) * dt;
          }
        }
        if (list.length > 420) list.splice(0, list.length - 420);
      }

      /* ── 스테이지 시작 ─────────────────────────── */
      function startStage(idx) {
        idx = clamp(idx, 0, STAGES.length - 1);
        var st = STAGES[idx];
        var geom = buildGeom(st);
        var grid = makeBoard(st.cols, st.rows, st.colors, st.seed);
        var pebbles = makePebbles(st, geom);
        var drainCols = [];
        for (var i = 0; i < st.cols; i++) drainCols.push(0);
        var s = {
          stageIdx: idx, st: st, geom: geom, grid: grid, pebbles: pebbles,
          status: 'playing', phase: 'idle', sel: null, anim: null, drag: null,
          chain: 0, shuffleCount: 0, badSwaps: 0, lastMove: null, popBombAt: null, popBombColor: 0,
          movesLeft: st.moves || 0, movesMax: st.moves || 0,
          timeLimit: st.timeLimit || 0, timeLeft: st.timeLimit || 0,
          goal: st.goal, drained: 0, exited: 0, drainCols: drainCols,
          chuteCol: Math.floor(st.cols / 2),
          chaserTarget: 0, chaserShown: 0, chaserHop: 0,
          surge: false, surgeT: 0, drainGlowT: 0,
          doorOpen: 0, winT: 0, caughtT: 0, confettiDone: false,
          shake: 0, fx: [], combo: 0, comboT: 0, sfxCd: 0, hudT: 0,
          best: storedBest, newRecord: false
        };
        state = s;
        accum = 0;
        drag = null;
        hideOverlay();
        /* 시작 전 자갈을 1.2초 미리 굴려 통로에 빽빽하게 쌓아 둔다 */
        for (var k = 0; k < 144; k++) physicsStep(s, PHYS_DT);
        hideBanner();
        updateHud();
        showBanner((idx + 1) + '단계 · ' + st.hint, 2.4, '');
      }

      /* ── 매치-3: 직선 판정 · 교환 · 제거 · 낙하 · 보충 · 셔플 ── */

      function cellCx(r, c) { var g = state.geom; return g.BX + c * g.cell + g.cell / 2; }
      function cellCy(r) { var g = state.geom; return BY + r * g.cell + g.cell / 2; }

      function swapGrid(s, a, b) {
        var g = s.grid;
        var t = g[a[0]][a[1]];
        g[a[0]][a[1]] = g[b[0]][b[1]];
        g[b[0]][b[1]] = t;
      }

      function registerCombo() {
        if (state.comboT > 0) state.combo++; else state.combo = 1;
        state.comboT = 4.5;
        if (state.combo >= 2) {
          addText(W / 2, BY + 22, '콤보 ×' + state.combo + '!', '#ffe27a', 19, state);
          SND.play('combo');
        }
      }

      function consumeMove() {
        if (!state || state.status !== 'playing') return;
        if (state.timeLimit) return;
        state.movesLeft = Math.max(0, state.movesLeft - 1);
        if (state.movesLeft <= 0 && !state.surge) {
          state.surge = true; state.surgeT = 0;
          showBanner('마지막 기회!', 1.4, 'bad');
          SND.play('alert');
        }
        updateHud();
      }

      function trySwap(r1, c1, r2, c2) {
        if (!state || state.status !== 'playing' || state.phase !== 'idle') return false;
        var st = state.st;
        if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return false;
        if (r1 < 0 || r2 < 0 || c1 < 0 || c2 < 0 || r1 >= st.rows || r2 >= st.rows || c1 >= st.cols || c2 >= st.cols) return false;
        if (!state.grid[r1][c1] || !state.grid[r2][c2]) return false;
        state.sel = null;
        state.phase = 'swapping';
        state.anim = { kind: 'swap', t: 0, dur: ANIM_SWAP, a: [r1, c1], b: [r2, c2], back: false };
        SND.play('ui');
        return true;
      }

      function advanceAnim(s, dt) {
        var an = s.anim;
        if (!an) return;
        an.t += dt;
        if (an.t < an.dur) return;
        s.anim = null;
        if (an.kind === 'swap') onSwapDone(s, an);
        else if (an.kind === 'pop') onPopDone(s, an);
        else if (an.kind === 'fall') onFallDone(s, an);
        else if (an.kind === 'shuffle') onShuffleDone(s, an);
      }

      function onSwapDone(s, an) {
        var cols = s.st.cols, rows = s.st.rows;
        swapGrid(s, an.a, an.b);
        if (an.back) {
          /* 되돌아오기 완료: 되돌아가는 애니 동안 뒤집혀 있던 그리드를 한 번 더 바꿔 원래 배치로 */
          s.phase = 'idle';
          return;
        }
        var m = scanLines(s.grid, cols, rows);
        if (!m.keys.length) {
          /* 3개 이상 직선이 안 되면 부드럽게 제자리로 되돌린다 (이동 횟수 차감 없음) */
          s.badSwaps++;
          s.phase = 'swapping';
          s.anim = { kind: 'swap', t: 0, dur: ANIM_SWAP * 0.95, a: an.a, b: an.b, back: true };
          s.shake = Math.min(1, s.shake + 0.16);
          SND.play('swapbad');
          addText(cellCx(0, an.b[1]), cellCy(an.b[0]) - s.geom.cell * 0.5, '3개 이상!', '#fff0c0', 13, s);
          s.lastMove = { type: 'swap', valid: false, from: an.a.slice(), to: an.b.slice(), removed: 0, cascades: 0, bomb: false };
          return;
        }
        s.lastMove = { type: 'swap', valid: true, from: an.a.slice(), to: an.b.slice(), removed: 0, cascades: 0, bomb: false };
        consumeMove();
        registerCombo();
        s.chain = 0;
        resolveBoard(s, an.b);
      }

      /* 보드에서 직선 매치를 찾아 제거 애니메이션 시작 (없으면 턴 종료) */
      function resolveBoard(s, swapCell) {
        var cols = s.st.cols, rows = s.st.rows, g = s.grid;
        var m = scanLines(g, cols, rows);
        if (!m.keys.length) { endTurn(s); return; }
        s.chain++;
        var i, k, key;
        var hm = {}, vm = {}, four = false;
        for (i = 0; i < m.runs.length; i++) {
          var rn = m.runs[i];
          if (rn.len >= 4) four = true;
          for (k = 0; k < rn.cells.length; k++) {
            key = rn.cells[k][0] * cols + rn.cells[k][1];
            if (rn.dir === 'h') hm[key] = 1; else vm[key] = 1;
          }
        }
        var crossKey = -1;
        for (var kk in hm) if (vm[kk]) { crossKey = Number(kk); break; }
        var bombAt = null, bombColor = m.runs[0].c;
        if (four || crossKey >= 0) {
          if (crossKey >= 0) bombAt = [Math.floor(crossKey / cols), crossKey % cols];
          else if (swapCell && m.marks[swapCell[0] * cols + swapCell[1]]) bombAt = swapCell;
          else {
            var best = m.runs[0];
            for (i = 1; i < m.runs.length; i++) if (m.runs[i].len > best.len) best = m.runs[i];
            bombAt = best.cells[(best.cells.length / 2) | 0];
          }
          bombColor = g[bombAt[0]][bombAt[1]] ? g[bombAt[0]][bombAt[1]].c : m.runs[0].c;
        }
        /* 매치에 들어간 폭탄은 3×3 폭발 (연쇄 폭탄 포함) */
        var clear = {};
        for (i = 0; i < m.keys.length; i++) clear[m.keys[i]] = 1;
        var changed = true;
        while (changed) {
          changed = false;
          for (var k2 in clear) {
            var kr = Math.floor(Number(k2) / cols), kc = Number(k2) % cols;
            var co = g[kr][kc];
            if (!co || co.t !== 'bomb' || co.__blasted) continue;
            co.__blasted = true; changed = true;
            for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) {
              var nr = kr + dr, nc = kc + dc;
              if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
              if (!g[nr][nc]) continue;
              if (!clear[nr * cols + nc]) { clear[nr * cols + nc] = 1; changed = true; }
            }
          }
        }
        var keys = [];
        for (var k3 in clear) {
          var kn = Number(k3);
          var q = g[Math.floor(kn / cols)][kn % cols];
          if (q) delete q.__blasted;
          keys.push(kn);
        }
        if (bombAt && !clear[bombAt[0] * cols + bombAt[1]]) bombAt = null;
        s.popBombAt = bombAt; s.popBombColor = bombColor;
        s.phase = 'popping';
        s.anim = { kind: 'pop', t: 0, dur: ANIM_POP, keys: keys };
        SND.play(s.chain >= 2 ? 'combo' : 'match');
      }

      /* 사라진 블록 칸 아래로 자갈 하나가 통로를 따라 흘러내린다 */
      function releasePebbleForCell(s, r, c) {
        var g = s.geom, bx = g.BX + c * g.cell, cx = bx + g.cell / 2;
        var best = -1, bestY = -1e9, i, p, k, cc = c;
        for (k = 0; k < 5; k++) {
          var lo, hi;
          if (k === 0) { lo = bx - 2; hi = bx + g.cell + 2; cc = c; }
          else {
            var off = Math.ceil(k / 2) * ((k % 2) ? 1 : -1);
            cc = c + off;
            if (cc < 0 || cc >= g.cols) continue;
            lo = g.BX + cc * g.cell + g.cell * 0.3;
            hi = g.BX + (cc + 1) * g.cell - g.cell * 0.3;
          }
          for (i = 0; i < s.pebbles.length; i++) {
            p = s.pebbles[i];
            if (!p.alive || p.mode === 'pour') continue;
            if (p.x < lo || p.x > hi) continue;
            if (p.y > bestY) { bestY = p.y; best = i; }
          }
          if (best >= 0) break;
        }
        if (best < 0) return false;
        p = s.pebbles[best];
        p.mode = 'pour';
        p.col = cc;
        p.vx = (cx - p.x) * 2.0 + rand(-26, 26);
        p.vy = 30 + rand(0, 70);
        addSpark(p.x, p.y, '#fff0cf', s);
        return true;
      }

      function popBlockAt(r, c) {
        if (!state) return;
        var co = state.grid[r][c];
        if (!co) return;
        var cx = state.geom.BX + c * state.geom.cell + state.geom.cell / 2;
        var cy = BY + r * state.geom.cell + state.geom.cell / 2;
        if (co.t === 'block') for (var k = 0; k < 4; k++) addShard(cx, cy, BLOCK_COLORS[co.c].shard, state);
        else for (var k2 = 0; k2 < 5; k2++) addShard(cx, cy, '#ffd23f', state);
        state.grid[r][c] = null;
        SND.play('brick');
      }

      function applyGravity(s) {
        var g = s.grid, cols = s.st.cols, rows = s.st.rows, dy = {};
        for (var c = 0; c < cols; c++) {
          var write = rows - 1, r;
          for (r = rows - 1; r >= 0; r--) {
            var co = g[r][c];
            if (!co) continue;
            if (write !== r) { g[write][c] = co; g[r][c] = null; dy[write * cols + c] = write - r; }
            write--;
          }
          var fresh = write + 1;
          for (r = write; r >= 0; r--) {
            g[r][c] = { t: 'block', c: (Math.random() * s.st.colors) | 0, born: 0 };
            dy[r * cols + c] = fresh;
          }
        }
        return dy;
      }

      function onPopDone(s, an) {
        var cols = s.st.cols, g = s.grid, gx = s.geom;
        var n = 0, i, key, r, c, co;
        for (i = 0; i < an.keys.length; i++) {
          key = an.keys[i]; r = Math.floor(key / cols); c = key % cols;
          co = g[r][c];
          if (!co) continue;
          var cx = gx.BX + c * gx.cell + gx.cell / 2, cy = BY + r * gx.cell + gx.cell / 2;
          if (co.t === 'bomb') {
            for (var k2 = 0; k2 < 6; k2++) addShard(cx, cy, '#ffd23f', s);
            addRing(cx, cy, '#ffe27a', gx.cell * 1.3, s);
          } else {
            for (var k = 0; k < 5; k++) addShard(cx, cy, BLOCK_COLORS[co.c].shard, s);
          }
          addSpark(cx, cy, '#fffbe6', s);
          g[r][c] = null;
          releasePebbleForCell(s, r, c);
          n++;
        }
        if (n) s.shake = Math.min(1, s.shake + 0.08 + Math.min(0.25, n * 0.018));
        if (s.lastMove && s.lastMove.valid) {
          s.lastMove.removed += n;
          if (s.chain >= 2) s.lastMove.cascades = Math.max(s.lastMove.cascades, s.chain - 1);
        }
        if (s.popBombAt) {
          var br = s.popBombAt[0], bc = s.popBombAt[1];
          g[br][bc] = { t: 'bomb', c: s.popBombColor, born: 0 };
          var bx2 = gx.BX + bc * gx.cell + gx.cell / 2, by2 = BY + br * gx.cell + gx.cell / 2;
          addRing(bx2, by2, '#ffe27a', gx.cell * 1.15, s);
          addText(bx2, by2 - gx.cell * 0.6, '폭탄!', '#ffe27a', 14, s);
          if (s.lastMove) s.lastMove.bomb = true;
          SND.play('pickup');
          s.popBombAt = null;
        }
        if (s.chain >= 2) addText(W / 2, BY + 24, '콤보 ×' + s.chain + '!', '#ffe27a', 19, s);
        var dy = applyGravity(s);
        s.phase = 'falling';
        s.anim = { kind: 'fall', t: 0, dur: ANIM_FALL, dy: dy };
      }

      function onFallDone(s) {
        s.phase = 'idle';
        resolveBoard(s, null);
      }

      function endTurn(s) {
        s.phase = 'idle';
        if (s.drained >= s.goal) { beginWin(s); return; }
        if (!hasValidMove(s.grid, s.st.cols, s.st.rows)) startShuffle(s);
      }

      function startShuffle(s) {
        s.phase = 'shuffling';
        s.shuffleCount++;
        showBanner('🔀 움직일 수 있는 블록이 없어요! 블록을 섞습니다…', 1.4, '');
        SND.play('alert');
        s.anim = { kind: 'shuffle', t: 0, dur: ANIM_SHUF };
      }

      function doShuffle(s) {
        var g = s.grid, cols = s.st.cols, rows = s.st.rows, colors = s.st.colors;
        var cellsArr = [], colorsArr = [], r, c, i, attempt;
        for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) { if (g[r][c]) { cellsArr.push(g[r][c]); colorsArr.push(g[r][c].c); } }
        for (attempt = 0; attempt < 300; attempt++) {
          for (i = colorsArr.length - 1; i > 0; i--) {
            var j = (Math.random() * (i + 1)) | 0;
            var t = colorsArr[i]; colorsArr[i] = colorsArr[j]; colorsArr[j] = t;
          }
          for (i = 0; i < cellsArr.length; i++) cellsArr[i].c = colorsArr[i];
          if (scanLines(g, cols, rows).keys.length === 0 && hasValidMove(g, cols, rows)) return;
        }
        for (attempt = 0; attempt < 80; attempt++) {
          for (i = 0; i < cellsArr.length; i++) cellsArr[i].c = (Math.random() * colors) | 0;
          if (scanLines(g, cols, rows).keys.length === 0 && hasValidMove(g, cols, rows)) return;
        }
      }

      function onShuffleDone(s) {
        doShuffle(s);
        s.phase = 'idle';
        showBanner('🔀 블록을 섞었어요!', 1.4, 'clear');
        addRing(W / 2, BY + s.geom.BH / 2, '#ffe27a', s.geom.BW * 0.5, s);
        addText(W / 2, BY + 26, '새로운 배치!', '#ffe27a', 17, s);
      }

      /* ── 입력: 클릭(선택→교환) · 드래그/스와이프 ── */
      function handleTap(r, c) {
        if (!state || state.status !== 'playing' || state.phase !== 'idle') return false;
        var st = state.st;
        if (r < 0 || r >= st.rows || c < 0 || c >= st.cols) return false;
        var co = state.grid[r][c];
        if (!co) return false;
        if (!state.sel) {
          state.sel = [r, c];
          SND.play('ui');
          return true;
        }
        var s0 = state.sel;
        if (s0[0] === r && s0[1] === c) {
          state.sel = null;
          SND.play('ui');
          return true;
        }
        if (Math.abs(s0[0] - r) + Math.abs(s0[1] - c) === 1) {
          return trySwap(s0[0], s0[1], r, c);
        }
        state.sel = [r, c];
        SND.play('ui');
        return true;
      }

      /* ── 승리 / 실패 전환 ──────────────────────── */
      function chaserTargetOf(s) {
        if (s.surge) return 1;
        if (s.timeLimit) return clamp(1 - s.timeLeft / s.timeLimit, 0, 1);
        if (s.movesMax <= 0) return 0;
        return clamp(1 - s.movesLeft / s.movesMax, 0, 1);
      }

      function beginWin(s) {
        if (s.status !== 'playing') return;
        s.status = 'win';
        s.winT = 0; s.surge = false; s.drainGlowT = 0;
        s.anim = null; s.phase = 'idle'; s.sel = null; s.drag = null;
        s.doorOpen = 1;
        var bestCol = 0, bestN = -1;
        for (var i = 0; i < s.drainCols.length; i++) {
          if (s.drainCols[i] > bestN) { bestN = s.drainCols[i]; bestCol = i; }
        }
        s.chuteCol = bestCol;
        var clearedNo = s.stageIdx + 1;
        if (clearedNo > storedBest) {
          storedBest = clearedNo;
          Arcade.storage.set(BEST_KEY, storedBest);
          s.newRecord = true;
        }
        s.best = storedBest;
        SND.play('win');
        showBanner('탈출 문이 활짝 열렸다!', 1.5, 'clear');
        updateHud();
      }

      function beginCaught(s) {
        if (s.status !== 'playing') return;
        s.status = 'caught'; s.caughtT = 0; s.surge = true;
        s.anim = null; s.phase = 'idle'; s.sel = null; s.drag = null;
        SND.play('lose');
        showBanner(s.st.chaserName + '에게 잡혔다!', 1.4, 'bad');
      }

      function pointFromEvent(ev) {
        var rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return null;
        return { x: (ev.clientX - rect.left) / rect.width * W, y: (ev.clientY - rect.top) / rect.height * H };
      }
      function cellFromPoint(p) {
        if (!p || !state) return null;
        var g = state.geom;
        var c = Math.floor((p.x - g.BX) / g.cell);
        var r = Math.floor((p.y - BY) / g.cell);
        if (r < 0 || r >= state.st.rows || c < 0 || c >= state.st.cols) return null;
        return { r: r, c: c };
      }
      listen(canvas, 'pointerdown', function (ev) {
        if (!state || state.status !== 'playing') return;
        if (ev.cancelable) ev.preventDefault();
        var p = pointFromEvent(ev);
        var cell = cellFromPoint(p);
        if (!cell) return;
        drag = { r: cell.r, c: cell.c, x: p.x, y: p.y, moved: false };
      }, { passive: false });
      listen(canvas, 'pointermove', function (ev) {
        if (!drag || drag.moved || !state || state.status !== 'playing') return;
        if (ev.cancelable) ev.preventDefault();
        var p = pointFromEvent(ev);
        if (!p) return;
        var g = state.geom;
        var dx = p.x - drag.x, dy = p.y - drag.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < g.cell * 0.42) return;
        var nr = drag.r, nc = drag.c;
        if (Math.abs(dx) > Math.abs(dy)) nc += dx > 0 ? 1 : -1; else nr += dy > 0 ? 1 : -1;
        drag.moved = true;
        if (state.phase !== 'idle') return;
        if (nr < 0 || nr >= state.st.rows || nc < 0 || nc >= state.st.cols) return;
        state.sel = null;
        trySwap(drag.r, drag.c, nr, nc);
      }, { passive: false });
      listen(canvas, 'pointerup', function () {
        if (!drag) return;
        var d = drag; drag = null;
        if (!d.moved) handleTap(d.r, d.c);
      }, { passive: false });
      listen(canvas, 'pointercancel', function () { drag = null; }, { passive: false });

      btnPrimary.addEventListener('click', function () {
        if (!state) return;
        SND.play('ui');
        if (state.status === 'clear') {
          if (state.stageIdx >= STAGES.length - 1) startStage(0);
          else startStage(state.stageIdx + 1);
        } else if (state.status === 'fail') {
          startStage(state.stageIdx);
        }
      });
      btnSecondary.addEventListener('click', function () {
        if (!state) return;
        SND.play('ui');
        if (state.status === 'clear') startStage(state.stageIdx);
        else startStage(0);
      });

      /* ── 캔버스 크기 ───────────────────────────── */
      function resize() {
        dpr = Math.min(2.5, Math.max(1, window.devicePixelRatio || 1));
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.imageSmoothingQuality = 'high';
        draw();
      }
      listen(window, 'resize', resize, { passive: true });
      listen(window, 'orientationchange', resize, { passive: true });

      /* ── 그리기 ───────────────────────────────── */
      function draw() {
        if (!ctx) return;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
        ctx.save();
        if (state && state.shake > 0) {
          var sh = state.shake * 5;
          ctx.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
        }
        drawBackground(T);
        if (state) {
          drawChamber(state, T);
          drawTrack(state, T);
          drawBoard(state, T);
          drawPlugs(state);
          drawPebbles(state);
          drawBottom(state, T);
          drawChaser(state, T);
          drawPrincessState(state, T);
          drawFx(state);
        }
        ctx.restore();
      }

      /* ── 메인 루프 ─────────────────────────────── */
      function frame(ts) {
        if (destroyed) return;
        if (!lastTs) lastTs = ts;
        var dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000) || 0);
        lastTs = ts;
        T += dt;

        if (state) {
          var s = state, st = s.st, g = s.geom;
          /* 물리 스텝 (고정 1/120초) */
          accum += dt;
          var steps = 0;
          while (accum >= PHYS_DT && steps < 8) { physicsStep(s, PHYS_DT); accum -= PHYS_DT; steps++; }
          if (accum > PHYS_DT) accum = 0;

          if (s.sfxCd > 0) s.sfxCd -= dt;
          if (s.drainGlowT > 0) s.drainGlowT -= dt;
          if (s.comboT > 0) { s.comboT -= dt; if (s.comboT <= 0) s.combo = 0; }
          s.shake = Math.max(0, s.shake - dt * 2.8);

          /* 폭탄 생성 등장 애니메이션 */
          for (var r = 0; r < st.rows; r++) {
            for (var c = 0; c < st.cols; c++) {
              var cellObj = s.grid[r][c];
              if (cellObj && cellObj.t === 'bomb') cellObj.born = Math.min(0.5, (cellObj.born || 0) + dt);
              else if (cellObj && cellObj.t === 'block' && cellObj.born > 0) cellObj.born = Math.max(0, cellObj.born - dt);
            }
          }

          if (s.status === 'playing') {
            /* 탈출 문은 자갈이 내려간 만큼(진행도 비율) 조금씩 서서히 열린다 */
            var dtgt = clamp(s.drained / s.goal, 0, 1);
            s.doorOpen += (dtgt - s.doorOpen) * Math.min(1, dt * 7);
            if (Math.abs(dtgt - s.doorOpen) < 0.003) s.doorOpen = dtgt;

            advanceAnim(s, dt);
          }

          if (s.status === 'playing') {
            if (s.timeLimit && !s.surge) {
              s.timeLeft = Math.max(0, s.timeLeft - dt);
              if (s.timeLeft <= 0) {
                s.surge = true; s.surgeT = 0;
                showBanner('시간이 다 됐다!', 1.4, 'bad');
                SND.play('alert');
                updateHud();
              } else {
                s.hudT -= dt;
                if (s.hudT <= 0) { s.hudT = 0.15; updateHud(); }
              }
            }
            if (s.surge && s.drainGlowT <= 0) {
              s.surgeT += dt;
              if (s.surgeT >= SURGE_TIME) beginCaught(s);
            }
            if (s.status === 'playing') {
              var tgt = chaserTargetOf(s);
              if (tgt > s.chaserTarget + 0.004) s.chaserHop = 1;
              s.chaserTarget = tgt;
              if (s.chaserShown < s.chaserTarget) {
                s.chaserShown = Math.min(s.chaserTarget, s.chaserShown + (s.chaserTarget - s.chaserShown) * Math.min(1, dt * 9) + dt * 0.14);
              } else {
                s.chaserShown += (s.chaserTarget - s.chaserShown) * Math.min(1, dt * 9);
              }
              if (s.chaserHop > 0) s.chaserHop = Math.max(0, s.chaserHop - dt * 3.4);
              if (s.status === 'playing' && s.drained >= s.goal) beginWin(s);
            }
          } else if (s.status === 'win') {
            s.winT += dt;
            var wt = s.winT;
            s.doorOpen = 1;
            /* 문이 활짝 열린 뒤 퍼즐판 chute 열 블록을 위에서부터 치워 길을 낸다 */
            if (wt >= WIN_DOOR_T) {
              var passK = clamp((wt - WIN_DOOR_T) / (WIN_HOP_END - WIN_DOOR_T), 0, 1);
              var passRow = Math.floor(passK * st.rows);
              for (var rr = 0; rr <= passRow && rr < st.rows; rr++) {
                if (s.grid[rr][s.chuteCol]) popBlockAt(rr, s.chuteCol);
              }
            }
            if (wt > 0.2 && !s.confettiDone) { s.confettiDone = true; addConfetti(s, 48); }
            /* 탈출이 시작되면 추적자는 그 자리에 멈춘다 (공주를 잡지 못한다) */
            if (wt >= WIN_CLEAR_T) {
              s.status = 'clear';
              s.doorOpen = 1;
              SND.play('fanfare');
              showOverlay('clear');
            }
          } else if (s.status === 'caught') {
            s.caughtT += dt;
            if (s.caughtT >= 0.9) {
              s.status = 'fail';
              SND.play('gameover');
              showOverlay('fail');
            }
          }

          updateFx(s, dt);
          if (bannerDur > 0) {
            bannerT += dt;
            if (bannerT > bannerDur) hideBanner();
          }
        }

        draw();
        rafId = window.requestAnimationFrame(frame);
      }

      /* ── 시작 ────────────────────────────────── */
      startStage(0);
      resize();
      rafId = window.requestAnimationFrame(function (ts) { lastTs = ts; frame(ts); });

      /* 테스트/디버그 훅 */
      var api = {
        state: function () {
          if (!state) return null;
          var g = state.geom, st = state.st;
          var board = [], alive = 0, pouring = 0, pebbles = [];
          for (var r = 0; r < st.rows; r++) {
            var row = [];
            for (var c = 0; c < st.cols; c++) {
              var co = state.grid[r][c];
              row.push(co ? { t: co.t, c: co.c == null ? -1 : co.c } : null);
            }
            board.push(row);
          }
          for (var i = 0; i < state.pebbles.length; i++) {
            var p = state.pebbles[i];
            if (p.alive) { alive++; if (p.mode === 'pour') pouring++; pebbles.push({ x: Math.round(p.x), y: Math.round(p.y), r: +p.r.toFixed(1), m: p.mode || 'pile', col: p.col == null ? -1 : p.col }); }
          }
          var lines = scanLines(state.grid, st.cols, st.rows);
          var vm = (state.status === 'playing') ? findValidMoves(state.grid, st.cols, st.rows) : [];
          return {
            stage: state.stageIdx, stageNo: state.stageIdx + 1, stageName: st.name, hint: st.hint,
            shape: st.shape, chaser: st.chaser, chaserName: st.chaserName, colors: st.colors,
            status: state.status, phase: state.phase, animKind: state.anim ? state.anim.kind : null,
            sel: state.sel ? state.sel.slice() : null,
            chain: state.chain, shuffleCount: state.shuffleCount, badSwaps: state.badSwaps,
            lastMove: state.lastMove, lineCells: lines.keys.length, lineRuns: lines.runs.length, validMoves: vm.length,
            validMoveList: vm.slice(0, 40),
            movesLeft: state.movesLeft, movesMax: state.movesMax,
            timeLimit: state.timeLimit, timeLeft: state.timeLeft,
            goal: state.goal, drained: state.drained, pebblesAlive: alive, pebblesPouring: pouring, pebblesTotal: st.pebbles,
            surge: state.surge, surgeT: +state.surgeT.toFixed(2),
            chaserShown: +state.chaserShown.toFixed(3), chaserTarget: +state.chaserTarget.toFixed(3),
            doorOpen: +state.doorOpen.toFixed(3), doorPct: Math.round(clamp(state.drained / state.goal, 0, 1) * 100),
            winT: +state.winT.toFixed(2), chuteCol: state.chuteCol,
            winPhase: state.status === 'win' ? (state.winT < WIN_DOOR_T ? 'door-opening' : state.winT < WIN_HOP_START ? 'door-open' : state.winT < WIN_HOP_END ? 'hop' : state.winT < WIN_SLIDE_END ? 'slide' : state.winT < WIN_ENTER_END ? 'enter' : 'inside') : state.status,
            best: storedBest, newRecord: !!state.newRecord,
            cols: st.cols, rows: st.rows, cell: g.cell, BX: g.BX, BY: BY, BB: g.BB, BW: g.BW,
            openCols: st.openCols.slice(), drainCols: state.drainCols.slice(),
            board: board, pebbles: pebbles,
            overlay: overlay.classList.contains('show'),
            ovTitle: ovTitle.textContent, ovSub: ovSub.textContent, ovBig: ovBig.textContent,
            primaryText: btnPrimary.textContent, secondaryText: btnSecondary.textContent,
            banner: bannerEl.textContent, bannerShown: bannerEl.classList.contains('show')
          };
        },
        tapCell: function (r, c) { return handleTap(r, c); },
        swapCells: function (r1, c1, r2, c2) { return trySwap(r1, c1, r2, c2); },
        validMoves: function () { return state ? findValidMoves(state.grid, state.st.cols, state.st.rows) : []; },
        scanLines: function () { return state ? scanLines(state.grid, state.st.cols, state.st.rows) : null; },
        forceStage: function (i) { startStage(i); },
        setGrid: function (rowsArr) {
          if (!state) return;
          var st = state.st;
          for (var r = 0; r < st.rows; r++) for (var c = 0; c < st.cols; c++) {
            var v = rowsArr[r] && rowsArr[r][c];
            if (v == null) state.grid[r][c] = null;
            else if (typeof v === 'object') state.grid[r][c] = { t: v.t || 'block', c: v.c, born: 0 };
            else state.grid[r][c] = { t: 'block', c: v, born: 0 };
          }
          state.sel = null; state.anim = null; state.phase = 'idle'; state.chain = 0;
        },
        checkBoard: function () { if (state && state.status === 'playing' && state.phase === 'idle') endTurn(state); },
        setMoves: function (n) { if (state && !state.timeLimit) { state.movesLeft = Math.max(0, n | 0); updateHud(); } },
        cellCenter: function (r, c) {
          var g = state.geom;
          return { x: g.BX + c * g.cell + g.cell / 2, y: BY + r * g.cell + g.cell / 2 };
        }
      };
      window.__RS__ = api;

      // __RS_TEST_HOOK__
      return {
        destroy: function () {
          destroyed = true;
          if (rafId) window.cancelAnimationFrame(rafId);
          try { if (ac) ac.abort(); } catch (e) {}
          if (window.__RS__ === api) window.__RS__ = null;
        }
      };
    }
  });
})();
