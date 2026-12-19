/* 동구 아케이드 — 게임 12: '공주를 구하세요!'
   2.5D 구출 씬(상단) + 매치-3 퍼즐 보드(하단)가 실시간으로 이어지는 물리 구출 퍼즐.
   · 카드 아트는 js/app.js의 ART.rescue, 게임 스타일은 이 모듈이 직접 주입한다. */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;

  /* ── 레이아웃 상수 (논리 좌표 430×690) ─────────── */
  var W = 430, H = 690;
  var COLS = 8, ROWS = 7, CELL = 48;
  var BX = 23, BY = 274;                 // 보드 좌상단
  var BF = { x: 17, y: 268, w: 396, h: 348 };  // 보드 프레임
  var SC = { x: 12, y: 56, w: 406, h: 208 };   // 구출 씬
  var BEST_KEY = 'best_rescue';
  var TAU = Math.PI * 2;

  /* 씬 내부 좌표 */
  var CH = {
    top: 10, floorY: 178, kingX: 118,
    cham0: 10, cham1: 226, pill0: 226, pill1: 242,
    bay0: 242, bay1: 392, bayFloor: 190
  };

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }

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

  /* ── 스테이지 ─────────────────────────────────── */
  var STAGES = [
    {
      name: '돌무더기 길을 뚫으세요', hazard: 'rocks', moves: 22, colors: 4,
      gates: [{ r: 0, c: 4, hp: 2 }, { r: 0, c: 6, hp: 2 }],
      hint: '쏟아지는 바위 더미 — 마개 블록을 터뜨려 아래로 빼내세요!'
    },
    {
      name: '용암에서 탈출하세요', hazard: 'lava', moves: 21, colors: 4,
      gates: [{ r: 6, c: 2, hp: 2 }, { r: 6, c: 4, hp: 1 }, { r: 6, c: 6, hp: 2 }],
      hint: '차오르는 용암 — 바닥 마개를 깨서 용암을 빼내세요!'
    },
    {
      name: '거대 뱀의 습격', hazard: 'snake', moves: 21, colors: 4,
      gates: [{ r: 2, c: 3, hp: 2 }, { r: 2, c: 5, hp: 2 }, { r: 1, c: 7, hp: 2 }],
      hint: '다가오는 거대 뱀 — 발밑 블록을 부숴 함정으로 떨어뜨리세요!'
    },
    {
      name: '떨어지는 바위 막기', hazard: 'falling', moves: 22, colors: 4,
      gates: [{ r: 3, c: 2, hp: 3 }, { r: 3, c: 5, hp: 2 }, { r: 4, c: 7, hp: 2 }],
      hint: '천장에서 바위가 쏟아져요 — 길목 블록을 치워 탈출로를 여세요!'
    },
    {
      name: '가시 벽 + 용암', hazard: 'both', moves: 24, colors: 4,
      gates: [{ r: 6, c: 2, hp: 3 }, { r: 6, c: 5, hp: 2 }, { r: 0, c: 3, hp: 3 }, { r: 1, c: 6, hp: 2 }],
      hint: '가시 벽과 용암이 동시에! 네 개의 마개를 모두 여세요'
    },
    {
      name: '드래곤 화염 방어', hazard: 'dragon', moves: 26, colors: 4,
      gates: [{ r: 2, c: 4, hp: 4 }, { r: 3, c: 6, hp: 4 }, { r: 5, c: 3, hp: 4 }],
      hint: '드래곤의 화염! 단단한 마개는 두 번 때려야 부서져요'
    }
  ];

  function hazardColor(def) {
    var k = def ? def.hazard : 'rocks';
    if (k === 'lava' || k === 'both') return '#ff7a18';
    if (k === 'snake') return '#57c46a';
    if (k === 'dragon') return '#ffb020';
    return '#cbb79a';
  }

  /* ── 모듈 자체 스타일 ─────────────────────────── */
  var CSS = [
    '.rs-root{position:relative;width:100%;display:flex;flex-direction:column;align-items:center;gap:8px}',
    '.rs-stage-wrap{position:relative;width:100%;max-width:430px;margin:0 auto;border-radius:16px;overflow:hidden;',
    'background:#07060f;border:2px solid #2a1f38;box-shadow:0 0 0 1px rgba(255,200,61,.10),0 16px 34px rgba(0,0,0,.55)}',
    '.rs-canvas{display:block;width:100%;height:auto;border-radius:14px;touch-action:none;',
    '-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}',
    '.rs-banner{position:absolute;left:50%;top:16%;transform:translate(-50%,-50%) scale(.9);opacity:0;z-index:8;',
    'pointer-events:none;white-space:nowrap;font-weight:900;font-size:19px;letter-spacing:-.02em;color:#fff;',
    'padding:6px 16px;border-radius:999px;background:rgba(12,8,20,.62);border:1px solid rgba(255,200,61,.4);',
    'text-shadow:0 0 16px rgba(255,190,60,.85),0 3px 0 rgba(0,0,0,.45);transition:opacity .22s ease,transform .22s ease}',
    '.rs-banner.show{opacity:1;transform:translate(-50%,-50%) scale(1)}',
    '.rs-banner.clear{color:#b6ffdd;border-color:rgba(52,245,165,.55);text-shadow:0 0 18px rgba(52,245,165,.9),0 3px 0 rgba(0,0,0,.45)}',
    '.rs-banner.bad{color:#ffc0c8;border-color:rgba(255,90,110,.55);text-shadow:0 0 18px rgba(255,70,90,.9),0 3px 0 rgba(0,0,0,.45)}',
    '.rs-stage-wrap .result-overlay{border-radius:14px}',
    '.rs-stage-wrap .result-overlay h3{font-size:clamp(20px,5.4vw,26px)}',
    '.rs-stage-wrap .result-overlay .big{font-size:clamp(22px,6vw,30px);margin-bottom:10px}',
    '.rs-stage-wrap .result-overlay p{margin:0 0 10px;font-size:13px}',
    '.rs-hint{margin:0;font-size:12px;line-height:1.65;color:#bfaec9;text-align:center}',
    '.rs-hint b{color:#ffe27a}',
    '@media (max-width:520px){',
    '.rs-banner{font-size:15px;padding:5px 12px}',
    '.rs-hint{font-size:11px}',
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

  /* ── 보석 스프라이트 (색 4종) ────────────────── */
  function buildGemSprite(color) {
    var S = 96, cv = document.createElement('canvas');
    cv.width = S; cv.height = S;
    var g = cv.getContext('2d');
    var cx = S / 2, cy = S / 2;
    g.save();
    g.translate(cx, cy);

    // 바닥 그림자
    g.fillStyle = 'rgba(0,0,0,.38)';
    g.beginPath(); g.ellipse(0, 26, 26, 7, 0, 0, TAU); g.fill();

    if (color === 0) {           /* 루비 — 붉은 보석 */
      var grad = g.createLinearGradient(-26, -30, 22, 30);
      grad.addColorStop(0, '#ffb3bd');
      grad.addColorStop(0.35, '#ff4d63');
      grad.addColorStop(0.72, '#c30f37');
      grad.addColorStop(1, '#7a0620');
      g.beginPath();
      for (var i = 0; i < 8; i++) {
        var a = -Math.PI / 2 + i * TAU / 8;
        var x = Math.cos(a) * 33, y = Math.sin(a) * 33;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.closePath();
      g.fillStyle = grad; g.fill();
      g.lineWidth = 2.5; g.strokeStyle = 'rgba(255,225,230,.75)'; g.stroke();
      // 면
      g.strokeStyle = 'rgba(255,255,255,.34)'; g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(0, -30); g.lineTo(-14, 0); g.lineTo(0, 30); g.lineTo(14, 0); g.closePath(); g.stroke();
      g.beginPath(); g.moveTo(-31, -8); g.lineTo(31, -8); g.stroke();
      // 하이라이트
      g.fillStyle = 'rgba(255,255,255,.6)';
      g.beginPath(); g.ellipse(-11, -14, 9, 5.5, -0.6, 0, TAU); g.fill();

    } else if (color === 1) {    /* 방패 — 푸른 방패 */
      var g2 = g.createLinearGradient(-26, -30, 24, 32);
      g2.addColorStop(0, '#bfe8ff');
      g2.addColorStop(0.4, '#4fa8f0');
      g2.addColorStop(0.8, '#1d5cc0');
      g2.addColorStop(1, '#0f3575');
      g.beginPath();
      g.moveTo(0, -33);
      g.quadraticCurveTo(20, -25, 30, -22);
      g.quadraticCurveTo(29, 12, 0, 33);
      g.quadraticCurveTo(-29, 12, -30, -22);
      g.quadraticCurveTo(-20, -25, 0, -33);
      g.closePath();
      g.fillStyle = g2; g.fill();
      g.lineWidth = 3; g.strokeStyle = '#dff2ff'; g.stroke();
      // 안쪽 방패
      g.beginPath();
      g.moveTo(0, -25);
      g.quadraticCurveTo(14, -19, 21, -17);
      g.quadraticCurveTo(20, 9, 0, 24);
      g.quadraticCurveTo(-20, 9, -21, -17);
      g.quadraticCurveTo(-14, -19, 0, -25);
      g.closePath();
      g.fillStyle = 'rgba(255,255,255,.22)'; g.fill();
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.5; g.stroke();
      // 십자 문양
      g.fillStyle = '#ffe27a';
      g.fillRect(-3, -18, 6, 30);
      g.fillRect(-13, -8, 26, 6);
      g.fillStyle = 'rgba(255,255,255,.55)';
      g.beginPath(); g.ellipse(-12, -18, 8, 5, -0.5, 0, TAU); g.fill();

    } else if (color === 2) {    /* 클로버 — 초록 네잎 */
      var g3 = g.createRadialGradient(-10, -14, 4, 0, 0, 34);
      g3.addColorStop(0, '#c8ffb0');
      g3.addColorStop(0.45, '#43cf6a');
      g3.addColorStop(1, '#14772f');
      g.strokeStyle = '#0e5c24'; g.lineWidth = 5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(1, 4); g.quadraticCurveTo(4, 20, 12, 30); g.stroke();
      var petals = [[-1, -15], [15, -1], [-1, 13], [-17, -1]];
      for (var p = 0; p < 4; p++) {
        g.beginPath();
        g.arc(petals[p][0], petals[p][1], 13, 0, TAU);
        g.fillStyle = g3; g.fill();
        g.strokeStyle = 'rgba(230,255,225,.65)'; g.lineWidth = 2; g.stroke();
      }
      g.fillStyle = 'rgba(255,255,255,.55)';
      g.beginPath(); g.ellipse(-6, -18, 6, 3.6, -0.7, 0, TAU); g.fill();
      g.fillStyle = '#ffe27a';
      g.beginPath(); g.arc(0, 0, 4, 0, TAU); g.fill();

    } else {                     /* 티아라 코인 — 노란 금화 */
      var g4 = g.createRadialGradient(-10, -12, 6, 0, 0, 34);
      g4.addColorStop(0, '#fff8c8');
      g4.addColorStop(0.4, '#ffd24d');
      g4.addColorStop(0.8, '#e09a0a');
      g4.addColorStop(1, '#a86800');
      g.beginPath(); g.arc(0, 0, 33, 0, TAU);
      g.fillStyle = g4; g.fill();
      g.lineWidth = 3; g.strokeStyle = '#fff0ad'; g.stroke();
      g.beginPath(); g.arc(0, 0, 25, 0, TAU);
      g.strokeStyle = 'rgba(150,90,0,.5)'; g.lineWidth = 2; g.stroke();
      // 티아라 마크
      g.fillStyle = '#8a5200';
      g.beginPath();
      g.moveTo(-15, 9); g.lineTo(-15, -3); g.lineTo(-8, 3); g.lineTo(0, -11);
      g.lineTo(8, 3); g.lineTo(15, -3); g.lineTo(15, 9);
      g.closePath(); g.fill();
      g.fillStyle = '#ffe98a';
      g.fillRect(-22, 11, 44, 5);
      g.fillStyle = 'rgba(255,255,255,.6)';
      g.beginPath(); g.ellipse(-13, -14, 9, 5, -0.6, 0, TAU); g.fill();
    }
    g.restore();
    return cv;
  }

  /* ── 돌·자갈 배치용 고정 난수 ─────────────────── */
  var PILE_STONES = (function () {
    var arr = [], seed = 20261216;
    function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
    for (var i = 0; i < 84; i++) arr.push({ u: rnd(), v: rnd(), s: 2.6 + rnd() * 4.8, t: rnd() });
    return arr;
  })();
  var PILE_BOULDERS = (function () {
    var arr = [], seed = 77712;
    function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
    for (var i = 0; i < 13; i++) arr.push({ u: rnd(), v: rnd(), s: 7 + rnd() * 6, t: rnd() * 0.6 });
    return arr;
  })();

  /* ─────────────────────────────────────────────── */
  Arcade.register({
    id: 'rescue',
    title: '공주를 구하세요!',
    emoji: '👸',
    theme: 'puzzle',
    tags: ['퍼즐', '매치3', '구출'],
    desc: '보석 3개를 맞춰 위기를 빼내고 갇힌 공주를 구하세요! 돌무더기·용암·거대 뱀·드래곤과 싸우는 6단계 물리 구출 퍼즐.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return v + '단계'; },
    guide:
      '<h2>게임 방법</h2>' +
      '<ul>' +
        '<li>아래 보드에서 <strong>같은 보석 3개 이상</strong>을 가로·세로로 맞추면 사라져요. 보석을 <strong>끌어서 바꾸거나</strong>, 한 번 눌러 선택한 뒤 <strong>이웃 칸을 누르면</strong> 자리가 바뀝니다.</li>' +
        '<li>위쪽 구출 씬의 돌무더기·용암·뱀·드래곤은 보드와 실시간으로 이어져 있어요. 보드에서 <strong>금테가 빛나는 마개 블록</strong>이 보이죠? 그 칸의 보석을 매치나 특수 블록으로 <strong>직접 터뜨리면</strong> 마개가 깨지고, 위기가 아래로 빠져나가며 공주가 구출됩니다.</li>' +
        '<li>마개를 모두 열면 <strong>스테이지 클리어!</strong> 이동 횟수(위쪽 <strong>이동</strong> 표시)를 다 쓰면 실패예요. 남은 이동을 보며 플레이하세요.</li>' +
        '<li><strong>4개 매치 → 🚀 로켓</strong>(한 줄 제거), <strong>5개 매치 → 💣 다이너마이트</strong>(주변 3×3 제거), <strong>가로·세로가 교차하면 ⚡ 번개구슬</strong>(같은 색 모두 제거)이 생겨요. 특수 블록을 다시 터뜨리면 크게 정리됩니다.</li>' +
        '<li>전체 6단계: 돌무더기 → 용암 → 거대 뱀 → 떨어지는 바위 → 가시 벽+용암 → 드래곤. 클리어한 <strong>최고 단계</strong>는 내 브라우저에 저장돼요.</li>' +
        '<li>PC에서는 <strong>방향키</strong>로 보드 칸에 커서를 옮기고 <strong>Space</strong>/<strong>Enter</strong>로 선택한 뒤 옆 칸에서 한 번 더 눌러 자리를 바꿀 수 있어요(마우스 드래그·클릭도 그대로).</li>' +
        '<li>남은 이동이 줄어들수록 공주가 갇힌 방의 벽이 점점 좁아지며 공주가 식은땀을 흘리고 <strong>"빨리빨리!!"</strong>를 외칩니다. 서두르세요!</li>' +
      '</ul>' +
      '<p>PC에서는 보석을 마우스로 끌어 바꿀 수 있고, 모바일에서는 손가락으로 밀면 됩니다.</p>',

    mount: function (root) {
      ensureStyle();

      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>👸 공주를 구하세요!</h1>' +
              '<p class="sub">보석을 3개 맞춰 금테 마개를 깨고 공주를 구해내세요!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">스테이지</span><span class="val" id="rs-hud-stage">1 / ' + STAGES.length + '</span></div>' +
              '<div class="pill"><span class="lbl">남은 이동</span><span class="val" id="rs-hud-moves">0회</span></div>' +
              '<div class="pill"><span class="lbl">구출</span><span class="val" id="rs-hud-progress">0%</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="rs-hud-best">0단계</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="rs-root">' +
          '<div class="rs-stage-wrap">' +
            '<canvas class="rs-canvas" id="rs-canvas" role="img" aria-label="공주를 구하세요! 구출 퍼즐 게임 화면"></canvas>' +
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
          '<p class="rs-hint" id="rs-hint">보석을 <b>끌거나 눌러서</b> 3개를 맞추세요 · PC: <b>방향키</b>로 칸 이동 + <b>Space</b>로 교체 · <b>금테 마개</b>의 보석을 터뜨리면 위기가 빠져나가요</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var canvas = $('rs-canvas');
      var ctx = canvas.getContext('2d');
      var overlay = $('rs-overlay');
      var ovTitle = $('rs-ovtitle');
      var ovSub = $('rs-ovsub');
      var ovBig = $('rs-ovbig');
      var ovNew = $('rs-newrec');
      var btnPrimary = $('rs-primary');
      var btnSecondary = $('rs-secondary');
      var bannerEl = $('rs-banner');
      var hintEl = $('rs-hint');
      var hudStageEl = $('rs-hud-stage');
      var hudMovesEl = $('rs-hud-moves');
      var hudProgressEl = $('rs-hud-progress');
      var hudBestEl = $('rs-hud-best');
      var hudCache = { stage: '', moves: '', progress: '', best: '' };

      var gemSprites = [buildGemSprite(0), buildGemSprite(1), buildGemSprite(2), buildGemSprite(3)];

      /* ── 상태 ─────────────────────────────────── */
      var state = null, grid = null, scene = null;
      var T = 0, lastTs = 0, rafId = 0, destroyed = false, busy = false;
      var fastMode = false;
      var selected = null, dragStart = null, dragged = false;
      var timers = [], fx = [];
      var sceneBg = null, boardBg = null;
      var storedBest = Number(Arcade.storage.get(BEST_KEY, 0)) || 0;

      var ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
      function listen(el, type, fn, opts) {
        if (!el) return;
        if (ac) el.addEventListener(type, fn, Object.assign({}, opts, { signal: ac.signal }));
        else el.addEventListener(type, fn, opts);
      }

      function after(sec, fn) { timers.push({ t: fastMode ? Math.min(0.012, sec) : sec, fn: fn }); }

      /* ── 그리드 ───────────────────────────────── */
      function makeCell(color, sp) { return { c: color, sp: sp || null, fall: 0, pop: 0 }; }

      function findMatches(g) {
        var groups = [], r, c, k, end, cells, i;
        for (r = 0; r < ROWS; r++) {
          c = 0;
          while (c < COLS) {
            if (!g[r][c]) { c++; continue; }
            k = g[r][c].c;
            end = c + 1;
            while (end < COLS && g[r][end] && g[r][end].c === k) end++;
            if (end - c >= 3) {
              cells = [];
              for (i = c; i < end; i++) cells.push([r, i]);
              groups.push({ cells: cells, dir: 'h', len: end - c, color: k });
            }
            c = end;
          }
        }
        for (c = 0; c < COLS; c++) {
          r = 0;
          while (r < ROWS) {
            if (!g[r][c]) { r++; continue; }
            k = g[r][c].c;
            end = r + 1;
            while (end < ROWS && g[end][c] && g[end][c].c === k) end++;
            if (end - r >= 3) {
              cells = [];
              for (i = r; i < end; i++) cells.push([i, c]);
              groups.push({ cells: cells, dir: 'v', len: end - r, color: k });
            }
            r = end;
          }
        }
        return groups;
      }

      function randomColor(colors) { return (Math.random() * colors) | 0; }

      function genGrid(colors) {
        var g, guard = 0;
        do {
          g = [];
          for (var r = 0; r < ROWS; r++) {
            var row = [];
            for (var c = 0; c < COLS; c++) {
              var opts = [];
              for (var k = 0; k < colors; k++) {
                if (c >= 2 && row[c - 1].c === k && row[c - 2].c === k) continue;
                if (r >= 2 && g[r - 1][c].c === k && g[r - 2][c].c === k) continue;
                opts.push(k);
              }
              row.push(makeCell(opts.length ? pick(opts) : randomColor(colors)));
            }
            g.push(row);
          }
        } while (!findMove(g) && guard++ < 40);
        return g;
      }

      function findMove(g) {
        var r, c;
        for (r = 0; r < ROWS; r++) {
          for (c = 0; c < COLS; c++) {
            if (c + 1 < COLS) {
              swapCells(g, r, c, r, c + 1);
              if (findMatches(g).length) { swapCells(g, r, c, r, c + 1); return { r1: r, c1: c, r2: r, c2: c + 1 }; }
              swapCells(g, r, c, r, c + 1);
            }
            if (r + 1 < ROWS) {
              swapCells(g, r, c, r + 1, c);
              if (findMatches(g).length) { swapCells(g, r, c, r + 1, c); return { r1: r, c1: c, r2: r + 1, c2: c }; }
              swapCells(g, r, c, r + 1, c);
            }
          }
        }
        return null;
      }

      function swapCells(g, r1, c1, r2, c2) {
        var t = g[r1][c1]; g[r1][c1] = g[r2][c2]; g[r2][c2] = t;
      }

      function allGatesOpen() {
        return state.opened >= state.gates.length;
      }

      function dangerLevel() {
        if (state.status === 'clear') return 0;
        var byMoves = 1 - Math.max(0, state.moves) / state.totalMoves;
        var relief = (state.progress / 100) * 0.62;
        var d = byMoves * (1 - relief) + (state.status === 'fail' ? 0.3 : 0);
        return clamp(d, 0, 1);
      }

      /* ── 스테이지 시작/초기화 ─────────────────── */
      function startStage(n) {
        n = clamp(n, 1, STAGES.length);
        var def = STAGES[n - 1];
        state = {
          stage: n, def: def,
          totalMoves: def.moves, moves: def.moves,
          colors: def.colors,
          gates: def.gates.map(function (g) {
            return { r: g.r, c: g.c, hp: g.hp, maxHp: g.hp, opened: false };
          }),
          opened: 0, progress: 0, progressShown: 0,
          status: 'playing', best: storedBest,
          cursor: { r: Math.floor(ROWS / 2), c: Math.floor(COLS / 2) },
          lastCleared: 0, turnHit: {}
        };
        grid = genGrid(def.colors);
        scene = {
          drain: 0, drainTarget: 0, shake: 0, burst: 0, wall: 0,
          parts: [], bubbles: [], embers: [], drops: [], useT: 0
        };
        selected = null; dragStart = null; dragged = false;
        busy = false;
        timers = [];
        fx = [];
        overlay.classList.remove('show');
        ovNew.hidden = true;
        hideBanner();
        sceneBg = buildSceneBg(def);
        boardBg = buildBoardBg();
        hintEl.innerHTML = '보석을 <b>끌거나 눌러서</b> 3개를 맞추세요 · PC: <b>방향키</b> 이동 + <b>Space</b> 교체 · <b>금테 마개</b>를 터뜨리면 위기가 빠져나가요';
        showBanner(n + '단계 · ' + def.name, 2.1, '');
      }

      /* ── 배너/오버레이 ────────────────────────── */
      var bannerT = 0, bannerDur = 0;
      function showBanner(text, dur, cls) {
        bannerEl.textContent = text;
        bannerEl.className = 'rs-banner' + (cls ? ' ' + cls : '');
        // 강제 리플로우로 애니메이션 재시작
        void bannerEl.offsetWidth;
        bannerEl.classList.add('show');
        bannerT = 0; bannerDur = dur || 1.6;
      }
      function hideBanner() { bannerEl.classList.remove('show'); bannerDur = 0; bannerT = 0; }

      function showOverlay(kind, isNew) {
        var allClear = (kind === 'clear' && state.stage >= STAGES.length);
        if (kind === 'clear') {
          ovTitle.textContent = allClear ? 'ALL CLEAR!' : 'STAGE CLEAR!';
          ovSub.textContent = allClear
            ? '여섯 공주를 모두 구했습니다! 당신은 진정한 구출 영웅 💖'
            : state.stage + '단계 · ' + state.def.name + ' — 공주를 구했습니다!';
          ovBig.textContent = '구출 ' + state.progress + '%';
          btnPrimary.textContent = allClear ? '1단계부터 다시' : '다음 스테이지 →';
          btnSecondary.textContent = allClear ? '마지막 단계 다시' : '다시 하기';
          btnPrimary.onclick = function () { startStage(allClear ? 1 : state.stage + 1); };
          btnSecondary.onclick = function () { startStage(allClear ? STAGES.length : state.stage); };
        } else {
          ovTitle.textContent = 'GAME OVER';
          ovSub.textContent = '이동 횟수를 다 썼어요 · 구출 ' + state.progress + '%';
          ovBig.textContent = state.stage + '단계 도전';
          btnPrimary.textContent = '다시 도전';
          btnSecondary.textContent = '1단계부터';
          btnPrimary.onclick = function () { startStage(state.stage); };
          btnSecondary.onclick = function () { startStage(1); };
        }
        ovNew.hidden = !isNew || kind !== 'clear';
        overlay.classList.add('show');
      }

      /* ── 해석(턴) 로직 ─────────────────────────── */
      function planFromGroups(groups, swapped) {
        var count = {}, i, j;
        groups.forEach(function (g) {
          g.cells.forEach(function (rc) {
            var k = rc[0] + ',' + rc[1];
            count[k] = (count[k] || 0) + 1;
          });
        });
        var spawns = {}, clear = {};
        var rank = { lightning: 3, dynamite: 2, rocketH: 1, rocketV: 1 };
        groups.forEach(function (g) {
          g.cells.forEach(function (rc) { clear[rc[0] + ',' + rc[1]] = true; });
          var cross = g.cells.some(function (rc) { return count[rc[0] + ',' + rc[1]] > 1; });
          var kind = null;
          if (cross) kind = 'lightning';
          else if (g.len >= 5) kind = 'dynamite';
          else if (g.len === 4) kind = (g.dir === 'h' ? 'rocketH' : 'rocketV');
          if (!kind) return;
          var pos = null;
          if (swapped) {
            for (i = 0; i < g.cells.length; i++) {
              if (g.cells[i][0] === swapped.r && g.cells[i][1] === swapped.c) { pos = g.cells[i]; break; }
            }
          }
          if (!pos) pos = g.cells[Math.floor(g.cells.length / 2)];
          var key = pos[0] + ',' + pos[1];
          if (!spawns[key] || rank[kind] > rank[spawns[key]]) spawns[key] = kind;
        });
        return { clear: clear, spawns: spawns };
      }

      function expandClears(startKeys) {
        var set = {}, queue = [], k;
        for (k = 0; k < startKeys.length; k++) {
          if (!set[startKeys[k]]) { set[startKeys[k]] = true; queue.push(startKeys[k]); }
        }
        var guard = 0;
        while (queue.length && guard++ < 800) {
          var key = queue.shift();
          var parts = key.split(',');
          var r = +parts[0], c = +parts[1];
          var cell = grid[r] && grid[r][c];
          if (!cell || !cell.sp) continue;
          var add = [], i, rr2, cc2;
          if (cell.sp === 'rocketH') {
            for (i = 0; i < COLS; i++) add.push([r, i]);
          } else if (cell.sp === 'rocketV') {
            for (i = 0; i < ROWS; i++) add.push([i, c]);
          } else if (cell.sp === 'dynamite') {
            for (rr2 = r - 1; rr2 <= r + 1; rr2++) {
              for (cc2 = c - 1; cc2 <= c + 1; cc2++) {
                if (rr2 >= 0 && rr2 < ROWS && cc2 >= 0 && cc2 < COLS) add.push([rr2, cc2]);
              }
            }
          } else if (cell.sp === 'lightning') {
            var target = cell.c;
            for (rr2 = 0; rr2 < ROWS; rr2++) {
              for (cc2 = 0; cc2 < COLS; cc2++) {
                if (grid[rr2][cc2] && grid[rr2][cc2].c === target) add.push([rr2, cc2]);
              }
            }
          }
          for (i = 0; i < add.length; i++) {
            var kk = add[i][0] + ',' + add[i][1];
            if (!set[kk]) { set[kk] = true; queue.push(kk); }
          }
        }
        return set;
      }

      function cellCenter(r, c) {
        return { x: BX + c * CELL + CELL / 2, y: BY + r * CELL + CELL / 2 };
      }

      function sparkAt(r, c, color, special) {
        var p = cellCenter(r, c);
        var palettes = ['#ff6b7f', '#6cc4ff', '#63dd8a', '#ffd74d'];
        var base = palettes[color] || '#fff';
        var n = special ? 14 : 8;
        for (var i = 0; i < n; i++) {
          var a = rand(0, TAU), sp = rand(40, 190);
          fx.push({
            kind: special ? 'star' : 'dot',
            x: p.x, y: p.y,
            vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
            life: rand(0.32, 0.6), max: 0.6,
            r: rand(1.6, 3.6),
            color: i % 3 === 0 ? '#fff6c8' : base
          });
        }
        if (special) {
          fx.push({ kind: 'ring', x: p.x, y: p.y, life: 0.42, max: 0.42, r: CELL * 0.35, color: base });
        }
      }

      function updateProgress() {
        var tot = 0, left = 0;
        state.gates.forEach(function (g) { tot += g.maxHp; left += g.opened ? 0 : g.hp; });
        state.progress = tot ? Math.round((tot - left) / tot * 100) : 0;
      }

      function damageGates(clearSet) {
        var hitAny = false;
        if (!state.turnHit) state.turnHit = {};
        state.gates.forEach(function (g) {
          if (g.opened) return;
          var gk = g.r + ':' + g.c;
          if (state.turnHit[gk]) return;   // 한 턴에 마개 하나는 한 번만 피해
          var hit = false;
          for (var k in clearSet) {
            var p = k.split(',');
            // 빛나는 마개 블록을 직접 터뜨려야 충격이 전달된다
            if (+p[0] === g.r && +p[1] === g.c) { hit = true; break; }
          }
          if (!hit) return;
          state.turnHit[gk] = true;
          g.hp--;
          hitAny = true;
          g.flash = 1;
          if (g.hp <= 0) openGate(g);
        });
        if (hitAny) {
          scene.shake = Math.min(1, scene.shake + 0.34);
          updateProgress();
        }
      }

      function openGate(g) {
        g.opened = true;
        g.hp = 0;
        state.opened++;
        updateProgress();
        scene.drainTarget = state.progress / 100;
        scene.burst = 1;
        boardBg = buildBoardBg();
        var p = cellCenter(g.r, g.c);
        for (var i = 0; i < 16; i++) {
          var a = rand(0, TAU), sp = rand(50, 220);
          fx.push({
            kind: 'dot', x: p.x, y: p.y,
            vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
            life: rand(0.4, 0.8), max: 0.8, r: rand(2, 4.2),
            color: i % 2 ? hazardColor(state.def) : '#fff2c4'
          });
        }
        fx.push({ kind: 'ring', x: p.x, y: p.y, life: 0.5, max: 0.5, r: CELL * 0.4, color: hazardColor(state.def) });
        // 씬 바닥 파편
        for (i = 0; i < 10; i++) {
          scene.parts.push({
            x: rand(CH.bay0 + 10, CH.bay1 - 10), y: CH.bayFloor - 4,
            vx: rand(-60, 90), vy: rand(-150, -40), r: rand(2, 4),
            color: i % 3 ? hazardColor(state.def) : '#e6d3ae',
            life: rand(0.4, 0.9), max: 0.9
          });
        }
        showBanner('마개 ' + state.opened + '/' + state.gates.length + ' 열림!', 1.1, 'clear');
      }

      function applyClear(clearSet) {
        var n = 0;
        Object.keys(clearSet).forEach(function (k) {
          var p = k.split(',');
          var r = +p[0], c = +p[1];
          var cell = grid[r] && grid[r][c];
          if (!cell) return;
          sparkAt(r, c, cell.c, !!cell.sp);
          grid[r][c] = null;
          n++;
        });
        state.lastCleared += n;
        if (n) scene.shake = Math.min(1, scene.shake + 0.12);
        damageGates(clearSet);
        return n;
      }

      function collapseAndRefill() {
        for (var c = 0; c < COLS; c++) {
          var write = ROWS - 1;
          for (var r = ROWS - 1; r >= 0; r--) {
            if (grid[r][c]) {
              if (write !== r) {
                grid[write][c] = grid[r][c];
                grid[r][c] = null;
                grid[write][c].fall = (write - r) * CELL;
              }
              write--;
            }
          }
          for (r = write; r >= 0; r--) {
            grid[r][c] = makeCell(randomColor(state.colors));
            grid[r][c].fall = (write - r + 1) * CELL;
            grid[r][c].pop = 0.5;
          }
        }
      }

      function runSequence(seedClear, seedSpawns) {
        busy = true;
        state.lastCleared = 0;
        state.turnHit = {};
        var steps = 0;
        var curClear = seedClear, curSpawns = seedSpawns || {};

        function step() {
          if (destroyed) return;
          var expanded = expandClears(Object.keys(curClear));
          Object.keys(curSpawns).forEach(function (k) { delete expanded[k]; });
          applyClear(expanded);
          Object.keys(curSpawns).forEach(function (k) {
            var p = k.split(',');
            var cell = grid[+p[0]][+p[1]];
            if (cell) { cell.sp = curSpawns[k]; cell.pop = 1.2; }
          });
          after(0.2, function () {
            if (destroyed) return;
            collapseAndRefill();
            after(0.18, function () {
              if (destroyed) return;
              var groups = findMatches(grid);
              if (groups.length && steps++ < 24) {
                var plan = planFromGroups(groups, null);
                curClear = plan.clear;
                curSpawns = plan.spawns;
                step();
              } else {
                finishTurn();
              }
            });
          });
        }
        step();
      }

      function finishTurn() {
        busy = false;
        if (destroyed) return;
        if (allGatesOpen()) {
          if (state.status === 'playing') clearStage();
          return;
        }
        if (state.moves <= 0 && state.status === 'playing') failStage();
      }

      function clearStage() {
        state.status = 'clear';
        var best = storedBest;
        var isNew = state.stage > best;
        if (isNew) { storedBest = state.stage; Arcade.storage.set(BEST_KEY, storedBest); }
        state.best = storedBest;
        showBanner('STAGE CLEAR!', 2.2, 'clear');
        after(0.9, function () { if (!destroyed) showOverlay('clear', isNew); });
      }

      function failStage() {
        state.status = 'fail';
        showBanner('GAME OVER', 1.8, 'bad');
        scene.shake = 1;
        after(0.7, function () { if (!destroyed) showOverlay('fail', false); });
      }

      function trySwap(r1, c1, r2, c2) {
        if (destroyed || busy || !state || state.status !== 'playing') return false;
        if (r1 === r2 && c1 === c2) return false;
        if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return false;
        if (r1 < 0 || r1 >= ROWS || c1 < 0 || c1 >= COLS) return false;
        if (r2 < 0 || r2 >= ROWS || c2 < 0 || c2 >= COLS) return false;
        var a = grid[r1][c1], b = grid[r2][c2];
        if (!a || !b) return false;

        swapCells(grid, r1, c1, r2, c2);
        var groups = findMatches(grid);
        var spHere = grid[r2][c2].sp;   // a가 옮겨간 자리
        var spThere = grid[r1][c1].sp;  // b가 옮겨간 자리

        if (!groups.length) {
          if (!spHere && !spThere) {
            swapCells(grid, r1, c1, r2, c2);
            selected = null;
            scene.shake = Math.min(1, scene.shake + 0.22);
            var p1 = cellCenter(r1, c1);
            fx.push({ kind: 'ring', x: p1.x, y: p1.y, life: 0.28, max: 0.28, r: CELL * 0.24, color: '#ff8f9c' });
            return false;
          }
          // 특수 블록끼리 맞부딪힘 → 발동
          state.moves--;
          var seeds = {};
          if (spHere) seeds[r2 + ',' + c2] = true;
          if (spThere) seeds[r1 + ',' + c1] = true;
          runSequence(seeds, {});
          return true;
        }

        state.moves--;
        var plan = planFromGroups(groups, { r: r2, c: c2 });
        // 양쪽에 특수 블록이 있었다면 함께 발동
        if (spHere) plan.clear[r2 + ',' + c2] = true;
        if (spThere) plan.clear[r1 + ',' + c1] = true;
        selected = null;
        runSequence(plan.clear, plan.spawns);
        return true;
      }

      /* ── 씬 배경(스테이지별 1회 캐시) ─────────── */
      function buildSceneBg(def) {
        var S = 2, cv = document.createElement('canvas');
        cv.width = SC.w * S; cv.height = SC.h * S;
        var g = cv.getContext('2d');
        g.scale(S, S);
        var w = SC.w, h = SC.h;

        g.save();
        rr(g, 0, 0, w, h, 10);
        g.clip();

        // 벽
        var wall = g.createLinearGradient(0, 0, 0, h);
        wall.addColorStop(0, '#4d2536');
        wall.addColorStop(0.55, '#391b29');
        wall.addColorStop(1, '#22101c');
        g.fillStyle = wall;
        g.fillRect(0, 0, w, h);

        // 벽돌
        g.strokeStyle = 'rgba(0,0,0,.26)';
        g.lineWidth = 1;
        for (var row = 0; row < 15; row++) {
          var yy = row * 15;
          g.beginPath(); g.moveTo(0, yy); g.lineTo(w, yy); g.stroke();
          var off = (row % 2) * 26;
          for (var xx = off; xx < w; xx += 52) {
            g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx, yy + 15); g.stroke();
          }
        }
        // 벽 상단 하이라이트
        g.strokeStyle = 'rgba(255,190,130,.10)';
        g.lineWidth = 2;
        for (row = 1; row < 15; row += 2) {
          g.beginPath(); g.moveTo(0, row * 15 + 1); g.lineTo(w, row * 15 + 1); g.stroke();
        }

        // 따뜻한 횃불 광
        var glow = g.createRadialGradient(CH.kingX, 100, 8, CH.kingX, 100, 190);
        glow.addColorStop(0, 'rgba(255,190,110,.24)');
        glow.addColorStop(1, 'rgba(255,190,110,0)');
        g.fillStyle = glow;
        g.fillRect(0, 0, w, h);

        // 공주 뒤의 보랏빛 휘장
        var bx = CH.kingX - 52, by = 14, bw = 104, bh = 88;
        var bg2 = g.createLinearGradient(bx, by, bx, by + bh);
        bg2.addColorStop(0, '#7c2a8e');
        bg2.addColorStop(1, '#4a145e');
        g.fillStyle = bg2;
        g.beginPath();
        g.moveTo(bx, by);
        g.lineTo(bx + bw, by);
        g.lineTo(bx + bw, by + bh);
        g.lineTo(bx + bw - 10, by + bh - 9);
        g.lineTo(bx + bw - 22, by + bh);
        g.lineTo(bx + bm0(bw), by + bh - 9);
        g.lineTo(bx, by + bh);
        g.closePath();
        g.fill();
        g.strokeStyle = 'rgba(255,200,61,.75)';
        g.lineWidth = 2;
        g.stroke();
        // 휘장 금장식 (티아라 문양)
        g.fillStyle = 'rgba(255,214,120,.9)';
        g.beginPath();
        g.moveTo(CH.kingX - 15, by + 44);
        g.lineTo(CH.kingX - 14.5, by + 34);
        g.quadraticCurveTo(CH.kingX - 10, by + 38, CH.kingX - 7, by + 35);
        g.lineTo(CH.kingX - 3.5, by + 26);
        g.quadraticCurveTo(CH.kingX - 1.5, by + 30, CH.kingX, by + 23);
        g.quadraticCurveTo(CH.kingX + 1.5, by + 30, CH.kingX + 3.5, by + 26);
        g.lineTo(CH.kingX + 7, by + 35);
        g.quadraticCurveTo(CH.kingX + 10, by + 38, CH.kingX + 14.5, by + 34);
        g.lineTo(CH.kingX + 15, by + 44);
        g.closePath();
        g.fill();
        g.fillRect(CH.kingX - 15, by + 44, 30, 4);
        g.fillStyle = 'rgba(255,120,180,.95)';
        g.beginPath(); g.arc(CH.kingX, by + 39, 2.8, 0, TAU); g.fill();
        g.fillStyle = 'rgba(140,205,255,.95)';
        g.beginPath(); g.arc(CH.kingX - 8, by + 41, 1.9, 0, TAU); g.fill();
        g.beginPath(); g.arc(CH.kingX + 8, by + 41, 1.9, 0, TAU); g.fill();

        // 공주가 갇힌 방 바닥
        var flr = g.createLinearGradient(0, CH.floorY, 0, CH.floorY + 20);
        flr.addColorStop(0, '#7a6350');
        flr.addColorStop(1, '#3a2b22');
        g.fillStyle = flr;
        g.fillRect(CH.cham0, CH.floorY, CH.cham1 - CH.cham0, h - CH.floorY);
        g.strokeStyle = 'rgba(0,0,0,.35)';
        g.lineWidth = 1;
        for (var fx2 = CH.cham0 + 18; fx2 < CH.cham1; fx2 += 34) {
          g.beginPath(); g.moveTo(fx2, CH.floorY + 2); g.lineTo(fx2, h); g.stroke();
        }
        // 분홍 카펫
        var cg = g.createLinearGradient(0, CH.floorY, 0, h);
        cg.addColorStop(0, '#c13a97');
        cg.addColorStop(1, '#57105a');
        g.fillStyle = cg;
        g.beginPath();
        g.moveTo(CH.kingX - 30, CH.floorY + 1);
        g.lineTo(CH.kingX + 30, CH.floorY + 1);
        g.lineTo(CH.kingX + 44, h);
        g.lineTo(CH.kingX - 44, h);
        g.closePath();
        g.fill();
        g.strokeStyle = 'rgba(255,200,61,.55)';
        g.lineWidth = 1.6;
        g.stroke();

        // 기둥(공주가 갇힌 방과 위기 구덩이 사이)
        var pg = g.createLinearGradient(CH.pill0, 0, CH.pill1, 0);
        pg.addColorStop(0, '#8a7562');
        pg.addColorStop(0.5, '#6b5745');
        pg.addColorStop(1, '#3f3127');
        g.fillStyle = pg;
        g.fillRect(CH.pill0, 0, CH.pill1 - CH.pill0, h);
        g.strokeStyle = 'rgba(0,0,0,.4)';
        g.lineWidth = 1;
        for (var py = 0; py < h; py += 20) {
          g.beginPath(); g.moveTo(CH.pill0, py); g.lineTo(CH.pill1, py); g.stroke();
        }
        g.fillStyle = 'rgba(255,235,190,.16)';
        g.fillRect(CH.pill0 + 2, 0, 3, h);

        // 위기 구덩이
        var pit = g.createLinearGradient(0, CH.top, 0, CH.bayFloor);
        pit.addColorStop(0, '#1c1018');
        pit.addColorStop(1, '#0c060c');
        g.fillStyle = pit;
        g.fillRect(CH.bay0, CH.top, CH.bay1 - CH.bay0, CH.bayFloor - CH.top);
        // 구덩이 벽 돌
        g.strokeStyle = 'rgba(255,255,255,.045)';
        g.lineWidth = 1;
        for (row = 0; row < 12; row++) {
          g.beginPath(); g.moveTo(CH.bay0, CH.top + row * 15); g.lineTo(CH.bay1, CH.top + row * 15); g.stroke();
        }
        // 구덩이 안쪽 그림자
        var vsh = g.createLinearGradient(CH.bay0, 0, CH.bay0 + 26, 0);
        vsh.addColorStop(0, 'rgba(0,0,0,.55)');
        vsh.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = vsh;
        g.fillRect(CH.bay0, CH.top, 26, CH.bayFloor - CH.top);

        // 구덩이 바닥(마개 자리)
        var bgf = g.createLinearGradient(0, CH.bayFloor - 6, 0, CH.bayFloor + 6);
        bgf.addColorStop(0, '#5c4a3a');
        bgf.addColorStop(1, '#241a14');
        g.fillStyle = bgf;
        g.fillRect(CH.bay0, CH.bayFloor - 4, CH.bay1 - CH.bay0, 12);

        // 횃불 받침
        [24, 210].forEach(function (tx) {
          g.fillStyle = '#4b3a2c';
          g.fillRect(tx - 3, 74, 6, 20);
          g.fillStyle = '#2b2018';
          g.fillRect(tx - 6, 92, 12, 4);
        });

        // 무대 비네트 (입체감)
        var vg = g.createRadialGradient(w * 0.42, h * 0.42, h * 0.3, w * 0.42, h * 0.42, h * 0.95);
        vg.addColorStop(0, 'rgba(0,0,0,0)');
        vg.addColorStop(1, 'rgba(0,0,0,.42)');
        g.fillStyle = vg;
        g.fillRect(0, 0, w, h);

        // 바깥 프레임
        var fg = g.createLinearGradient(0, 0, 0, h);
        fg.addColorStop(0, '#c9a468');
        fg.addColorStop(0.5, '#8a6b3e');
        fg.addColorStop(1, '#5a4224');
        g.strokeStyle = fg;
        g.lineWidth = 6;
        rr(g, 3, 3, w - 6, h - 6, 9);
        g.stroke();
        g.strokeStyle = 'rgba(0,0,0,.45)';
        g.lineWidth = 1.4;
        rr(g, 6.5, 6.5, w - 13, h - 13, 7);
        g.stroke();

        // 구덩이 테두리 돌 (입체감)
        var rim = g.createLinearGradient(0, CH.top - 4, 0, CH.top + 6);
        rim.addColorStop(0, '#b39a76');
        rim.addColorStop(1, '#4c3a29');
        g.fillStyle = rim;
        g.beginPath();
        g.moveTo(CH.bay0, CH.top);
        g.lineTo(CH.bay1, CH.top);
        g.lineTo(CH.bay1 - 5, CH.top + 7);
        g.lineTo(CH.bay0 + 5, CH.top + 7);
        g.closePath();
        g.fill();
        g.strokeStyle = 'rgba(0,0,0,.5)';
        g.lineWidth = 1;
        g.stroke();
        // 구덩이 좌우 기둥
        var side = g.createLinearGradient(CH.bay0 - 4, 0, CH.bay0 + 5, 0);
        side.addColorStop(0, '#8d7658');
        side.addColorStop(1, '#2b1f16');
        g.fillStyle = side;
        g.fillRect(CH.bay0 - 4, CH.top, 8, CH.bayFloor - CH.top);
        var side2 = g.createLinearGradient(CH.bay1 - 5, 0, CH.bay1 + 4, 0);
        side2.addColorStop(0, '#241a12');
        side2.addColorStop(1, '#8d7658');
        g.fillStyle = side2;
        g.fillRect(CH.bay1 - 4, CH.top, 8, CH.bayFloor - CH.top);

        g.restore();
        return cv;
      }
      // 휘장 아래 요철용 보조
      function bm0(bw) { return bw - 44; }

      /* ── 보드 배경(게이트 상태 캐시) ──────────── */
      function buildBoardBg() {
        var S = 2, cv = document.createElement('canvas');
        cv.width = BF.w * S; cv.height = BF.h * S;
        var g = cv.getContext('2d');
        g.scale(S, S);
        var w = BF.w, h = BF.h;
        var ox = BF.x, oy = BF.y;

        g.save();
        rr(g, 0, 0, w, h, 14);
        var frame = g.createLinearGradient(0, 0, 0, h);
        frame.addColorStop(0, '#3b2b46');
        frame.addColorStop(0.5, '#241a30');
        frame.addColorStop(1, '#150e1e');
        g.fillStyle = frame;
        g.fill();
        g.strokeStyle = 'rgba(255,214,122,.4)';
        g.lineWidth = 2;
        g.stroke();

        // 안쪽 판
        rr(g, 5, 5, w - 10, h - 10, 11);
        var inner = g.createLinearGradient(0, 8, 0, h - 8);
        inner.addColorStop(0, '#1b1226');
        inner.addColorStop(1, '#100a17');
        g.fillStyle = inner;
        g.fill();
        g.strokeStyle = 'rgba(0,0,0,.6)';
        g.lineWidth = 1.5;
        g.stroke();

        // 소켓
        for (var r = 0; r < ROWS; r++) {
          for (var c = 0; c < COLS; c++) {
            var x = BX - ox + c * CELL, y = BY - oy + r * CELL;
            rr(g, x + 2, y + 2, CELL - 4, CELL - 4, 10);
            var sg = g.createLinearGradient(0, y, 0, y + CELL);
            sg.addColorStop(0, '#2c2038');
            sg.addColorStop(1, '#1c1327');
            g.fillStyle = sg;
            g.fill();
            g.strokeStyle = 'rgba(0,0,0,.45)';
            g.lineWidth = 1;
            g.stroke();
            g.fillStyle = 'rgba(255,255,255,.045)';
            rr(g, x + 4, y + 4, CELL - 8, 6, 3);
            g.fill();
          }
        }

        // 게이트 마개
        var hz = hazardColor(state.def);
        state.gates.forEach(function (gt) {
          var x = BX - ox + gt.c * CELL, y = BY - oy + gt.r * CELL;
          if (gt.opened) {
            // 뚫린 구멍
            var hg = g.createRadialGradient(x + CELL / 2, y + CELL / 2, 3, x + CELL / 2, y + CELL / 2, CELL * 0.55);
            hg.addColorStop(0, '#000000');
            hg.addColorStop(0.7, 'rgba(0,0,0,.85)');
            hg.addColorStop(1, 'rgba(0,0,0,0)');
            g.fillStyle = hg;
            g.beginPath(); g.arc(x + CELL / 2, y + CELL / 2, CELL * 0.58, 0, TAU); g.fill();
            g.strokeStyle = hz;
            g.lineWidth = 2;
            g.globalAlpha = 0.75;
            rr(g, x + 5, y + 5, CELL - 10, CELL - 10, 8);
            g.stroke();
            g.globalAlpha = 1;
          } else {
            // 돌 마개
            rr(g, x + 4, y + 4, CELL - 8, CELL - 8, 8);
            var mg = g.createLinearGradient(x, y, x + CELL, y + CELL);
            mg.addColorStop(0, '#a9967c');
            mg.addColorStop(0.5, '#7d6a55');
            mg.addColorStop(1, '#4a3b2c');
            g.fillStyle = mg;
            g.fill();
            g.strokeStyle = 'rgba(20,10,4,.75)';
            g.lineWidth = 2;
            g.stroke();
            // 균열
            g.strokeStyle = hz;
            g.lineWidth = 2;
            g.globalAlpha = 0.9;
            g.beginPath();
            g.moveTo(x + 14, y + CELL - 12);
            g.lineTo(x + 21, y + 24);
            g.lineTo(x + 18, y + 18);
            g.stroke();
            g.beginPath();
            g.moveTo(x + CELL - 14, y + CELL - 12);
            g.lineTo(x + CELL - 22, y + 22);
            g.stroke();
            g.globalAlpha = 1;
            // 볼트
            g.fillStyle = '#d9c6a4';
            [[9, 9], [CELL - 9, 9], [9, CELL - 9], [CELL - 9, CELL - 9]].forEach(function (p) {
              g.beginPath(); g.arc(x + p[0], y + p[1], 2, 0, TAU); g.fill();
            });
            // 내구도 점
            if (gt.maxHp > 1) {
              for (var i = 0; i < gt.maxHp; i++) {
                g.fillStyle = i < gt.hp ? '#ff5c7a' : 'rgba(255,92,122,.25)';
                g.beginPath(); g.arc(x + CELL / 2 - 5 + i * 10, y + 7.5, 2.2, 0, TAU); g.fill();
              }
            }
          }
        });

        // 오른쪽 배출 통로
        var chx = BX - ox + COLS * CELL + 4;
        var chg = g.createLinearGradient(chx, 0, chx + 6, 0);
        chg.addColorStop(0, '#241a30');
        chg.addColorStop(0.5, '#0c0812');
        chg.addColorStop(1, '#241a30');
        g.fillStyle = chg;
        rr(g, chx, 6, 6, h - 12, 3);
        g.fill();

        g.restore();
        return cv;
      }

      /* ── 그리기: 상단 HUD ─────────────────────── */
      function chip(x, y, w, h, label, value, color) {
        rr(ctx, x, y, w, h, 9);
        var gr = ctx.createLinearGradient(0, y, 0, y + h);
        gr.addColorStop(0, 'rgba(52,36,70,.98)');
        gr.addColorStop(1, 'rgba(24,16,36,.98)');
        ctx.fillStyle = gr;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.13)';
        ctx.lineWidth = 1;
        ctx.stroke();
        font(ctx, 8.5, 900);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#a290bb';
        ctx.fillText(label, x + 9, y + h / 2 + 0.5);
        font(ctx, 12.5, 900);
        ctx.textAlign = 'right';
        ctx.fillStyle = color;
        ctx.fillText(value, x + w - 9, y + h / 2 + 0.5);
      }

      function drawHud() {
        // 핵심 상태(스테이지·남은 이동·구출·최고)는 게임 화면 위 DOM HUD 바로 표시
        var stTxt = state.stage + ' / ' + STAGES.length;
        var mvTxt = Math.max(0, state.moves) + '회';
        var pgTxt = Math.round(state.progressShown) + '%';
        var bsTxt = (state.best || 0) + '단계';
        if (hudStageEl && hudCache.stage !== stTxt) { hudStageEl.textContent = stTxt; hudCache.stage = stTxt; }
        if (hudMovesEl && hudCache.moves !== mvTxt) {
          hudMovesEl.textContent = mvTxt; hudCache.moves = mvTxt;
          if (state.moves <= 5) hudMovesEl.classList.add('low'); else hudMovesEl.classList.remove('low');
        }
        if (hudProgressEl && hudCache.progress !== pgTxt) { hudProgressEl.textContent = pgTxt; hudCache.progress = pgTxt; }
        if (hudBestEl && hudCache.best !== bsTxt) { hudBestEl.textContent = bsTxt; hudCache.best = bsTxt; }

        // 구출 진행률 게이지는 보드 위 가는 진행 바만 남김
        var x = 14, y = 10, w = 402, h = 12;
        rr(ctx, x, y, w, h, 7);
        ctx.fillStyle = '#22182f';
        ctx.fill();
        var p = clamp(state.progressShown / 100, 0, 1);
        if (p > 0.005) {
          ctx.save();
          rr(ctx, x, y, Math.max(12, w * p), h, 7);
          ctx.clip();
          var gr = ctx.createLinearGradient(x, y, x + w, y);
          gr.addColorStop(0, '#ffb020');
          gr.addColorStop(1, '#3ce0a0');
          ctx.fillStyle = gr;
          ctx.fillRect(x, y, w, h);
          ctx.fillStyle = 'rgba(255,255,255,.28)';
          ctx.fillRect(x, y, w, h / 2);
          ctx.restore();
          // 끝 반짝임
          ctx.fillStyle = 'rgba(255,255,255,.85)';
          ctx.beginPath();
          ctx.arc(x + Math.max(12, w * p) - 6, y + h / 2, 2, 0, TAU);
          ctx.fill();
        }
        rr(ctx, x, y, w, h, 7);
        ctx.strokeStyle = 'rgba(255,255,255,.16)';
        ctx.lineWidth = 1;
        ctx.stroke();
        font(ctx, 9.5, 900);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(255,255,255,.92)';
        ctx.fillText('구출', x + 9, y + h / 2 + 0.5);
        ctx.textAlign = 'right';
        ctx.fillText(Math.round(state.progressShown) + '%', x + w - 9, y + h / 2 + 0.5);
      }

      /* ── 그리기: 씬 ───────────────────────────── */
      function drawTorch(x, t) {
        var fy = 74;
        ctx.save();
        var f = 1 + Math.sin(t * 9 + x) * 0.14;
        // 벽 받침
        ctx.fillStyle = '#3d2c1f';
        rr(ctx, x - 5, fy + 8, 10, 20, 3);
        ctx.fill();
        ctx.strokeStyle = '#8a6b3e';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = '#5a4224';
        rr(ctx, x - 9, fy + 4, 18, 6, 3);
        ctx.fill();
        // 광
        var glow = ctx.createRadialGradient(x, fy, 2, x, fy, 46 * f);
        glow.addColorStop(0, 'rgba(255,205,100,.6)');
        glow.addColorStop(0.35, 'rgba(255,140,50,.26)');
        glow.addColorStop(1, 'rgba(255,120,30,0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(x, fy, 46 * f, 0, TAU); ctx.fill();
        // 불꽃
        ctx.fillStyle = '#ff8a1c';
        ctx.beginPath();
        ctx.moveTo(x, fy - 24 * f);
        ctx.quadraticCurveTo(x + 8, fy - 6, x, fy + 3);
        ctx.quadraticCurveTo(x - 8, fy - 6, x, fy - 24 * f);
        ctx.fill();
        ctx.fillStyle = '#ffc83d';
        ctx.beginPath();
        ctx.moveTo(x, fy - 15 * f);
        ctx.quadraticCurveTo(x + 5, fy - 4, x, fy + 2);
        ctx.quadraticCurveTo(x - 5, fy - 4, x, fy - 15 * f);
        ctx.fill();
        ctx.fillStyle = '#fff6c8';
        ctx.beginPath();
        ctx.ellipse(x, fy - 2, 2.6, 6 * f, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }

      function drawStone(x, y, r, tint) {
        var g1 = ctx.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.2, x, y, r);
        var a = tint > 0.66 ? '#e6d8bc' : tint > 0.33 ? '#c2b193' : '#9a8a70';
        g1.addColorStop(0, a);
        g1.addColorStop(0.55, '#6d5d47');
        g1.addColorStop(1, '#2e251a');
        ctx.fillStyle = g1;
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * 0.82, tint * 1.2, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = 'rgba(30,20,12,.5)';
        ctx.lineWidth = 0.9;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.22)';
        ctx.beginPath();
        ctx.ellipse(x - r * 0.3, y - r * 0.35, r * 0.34, r * 0.2, -0.5, 0, TAU);
        ctx.fill();
      }

      function drawPile(t, drain, danger) {
        var x0 = CH.bay0 + 4, x1 = CH.bay1 - 4, floor = CH.bayFloor;
        var hgt = 150 * (1 - drain * 0.95);
        var cx = (x0 + x1) / 2;

        // 천장 구멍 (자갈이 쏟아지는 곳)
        ctx.save();
        var hole = ctx.createRadialGradient(cx + 8, CH.top + 4, 2, cx + 8, CH.top + 4, 40);
        hole.addColorStop(0, '#000000');
        hole.addColorStop(0.6, 'rgba(10,6,10,.75)');
        hole.addColorStop(1, 'rgba(10,6,10,0)');
        ctx.fillStyle = hole;
        ctx.beginPath();
        ctx.ellipse(cx + 8, CH.top + 2, 44, 15, 0, 0, TAU);
        ctx.fill();
        ctx.restore();

        if (hgt > 3) {
          // 자갈 더미 실루엣(삐죽삐죽)
          var n = 11, i, u, x, y, bump;
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(x0, floor);
          for (i = 0; i <= n; i++) {
            u = i / n;
            x = x0 + (x1 - x0) * u;
            bump = Math.sin(u * Math.PI);
            y = floor - hgt * (0.55 + 0.45 * bump) - (i % 3 === 0 ? 6 : i % 3 === 1 ? 1 : 3);
            ctx.lineTo(x, y);
          }
          ctx.lineTo(x1, floor);
          ctx.closePath();
          ctx.clip();

          // 바탕(어두운 자갈)
          var gr = ctx.createLinearGradient(0, floor - hgt, 0, floor);
          gr.addColorStop(0, '#4c3f2e');
          gr.addColorStop(0.45, '#33291d');
          gr.addColorStop(1, '#15100b');
          ctx.fillStyle = gr;
          ctx.fillRect(x0, floor - hgt - 10, x1 - x0, hgt + 12);

          // 큰 바위 → 작은 자갈 순으로
          for (i = 0; i < PILE_BOULDERS.length; i++) {
            var b = PILE_BOULDERS[i];
            drawStone(x0 + 6 + b.u * (x1 - x0 - 12), floor - b.v * hgt, b.s, b.t);
          }
          for (i = 0; i < PILE_STONES.length; i++) {
            var s = PILE_STONES[i];
            var sx = x0 + 4 + s.u * (x1 - x0 - 8);
            var sy = floor - s.v * hgt;
            drawStone(sx, sy, s.s, s.t);
          }
          // 바닥 쪽 그림자
          var shg = ctx.createLinearGradient(0, floor - 26, 0, floor);
          shg.addColorStop(0, 'rgba(0,0,0,0)');
          shg.addColorStop(1, 'rgba(0,0,0,.55)');
          ctx.fillStyle = shg;
          ctx.fillRect(x0, floor - 26, x1 - x0, 26);
          ctx.restore();

          // 더미 위쪽 하이라이트 (돌 표면 반사)
          ctx.save();
          ctx.globalAlpha = 0.35;
          ctx.fillStyle = 'rgba(255,235,200,.5)';
          ctx.beginPath();
          ctx.ellipse(cx - 6, floor - hgt * 0.92, 26, 4, -0.1, 0, TAU);
          ctx.fill();
          ctx.restore();
        }

        // 위험할 때 삐져나오는 돌
        if (danger > 0.5 && hgt > 8) {
          var nn = Math.floor((danger - 0.5) * 8);
          for (var k = 0; k < nn; k++) {
            var ph = t * 1.6 + k * 2.1;
            var jx = CH.pill0 - 8 - (k % 3) * 11 - Math.abs(Math.sin(ph)) * 8;
            var jy = 118 + ((k * 37 + Math.sin(ph) * 12) % 56);
            drawStone(jx, jy, 5 + (k % 3) * 1.8, (k % 3) / 3);
          }
        }

        // 떨어지는 자갈
        for (var q = 0; q < scene.drops.length; q++) {
          var d = scene.drops[q];
          ctx.fillStyle = 'rgba(214,196,166,' + (0.5 + d.life) + ')';
          ctx.beginPath();
          ctx.ellipse(d.x, d.y, d.r, d.r * 0.9, d.rot, 0, TAU);
          ctx.fill();
        }
      }

      function drawLava(t, drain, danger) {
        var lvl = 184 - (1 - drain) * 62 - danger * 34;
        lvl = clamp(lvl, CH.top + 10, CH.bayFloor - 4);
        var x0 = CH.bay0, x1 = CH.bay1;

        ctx.save();
        // 액체 본체
        var gr = ctx.createLinearGradient(0, lvl, 0, CH.bayFloor);
        gr.addColorStop(0, '#ffe066');
        gr.addColorStop(0.35, '#ff8a1c');
        gr.addColorStop(1, '#a32200');
        ctx.beginPath();
        ctx.moveTo(x0, lvl);
        for (var x = x0; x <= x1; x += 4) {
          var yy = lvl + Math.sin(x * 0.085 + t * 2.6) * 3.6 + Math.sin(x * 0.041 - t * 1.7) * 2.6;
          ctx.lineTo(x, yy);
        }
        ctx.lineTo(x1, CH.bayFloor);
        ctx.lineTo(x0, CH.bayFloor);
        ctx.closePath();
        ctx.fillStyle = gr;
        ctx.fill();

        // 표면 하이라이트
        ctx.beginPath();
        for (x = x0; x <= x1; x += 4) {
          var y2 = lvl + Math.sin(x * 0.085 + t * 2.6) * 3.6 + Math.sin(x * 0.041 - t * 1.7) * 2.6;
          if (x === x0) ctx.moveTo(x, y2); else ctx.lineTo(x, y2);
        }
        ctx.strokeStyle = 'rgba(255,246,190,.85)';
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // 용암 광
        var lg = ctx.createRadialGradient((x0 + x1) / 2, lvl, 4, (x0 + x1) / 2, lvl, 120);
        lg.addColorStop(0, 'rgba(255,160,40,.34)');
        lg.addColorStop(1, 'rgba(255,120,20,0)');
        ctx.fillStyle = lg;
        ctx.fillRect(x0, CH.top, x1 - x0, CH.bayFloor - CH.top);

        // 거품
        for (var i = 0; i < scene.bubbles.length; i++) {
          var b = scene.bubbles[i];
          ctx.fillStyle = 'rgba(255,236,150,' + (0.35 + b.life * 0.4) + ')';
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r, 0, TAU);
          ctx.fill();
        }
        // 불티
        for (i = 0; i < scene.embers.length; i++) {
          var e = scene.embers[i];
          ctx.fillStyle = 'rgba(255,' + (150 + Math.floor(e.life * 60)) + ',60,' + e.life + ')';
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.r, 0, TAU);
          ctx.fill();
        }
        ctx.restore();

        // 공주 쪽으로 넘치는 용암 혀
        if (danger > 0.45) {
          var len = (danger - 0.45) / 0.55 * 100;
          var wy = lvl + 2;
          ctx.save();
          var tg = ctx.createLinearGradient(CH.bay0, 0, CH.bay0 - len, 0);
          tg.addColorStop(0, 'rgba(255,140,30,.95)');
          tg.addColorStop(1, 'rgba(255,90,10,.15)');
          ctx.fillStyle = tg;
          ctx.beginPath();
          ctx.moveTo(CH.bay0, wy - 8);
          ctx.quadraticCurveTo(CH.bay0 - len * 0.6, wy - 12, CH.bay0 - len, wy + 2);
          ctx.quadraticCurveTo(CH.bay0 - len * 0.55, wy + 10, CH.bay0, wy + 10);
          ctx.closePath();
          ctx.fill();
          // 불똥
          for (var s = 0; s < 5; s++) {
            var px = CH.bay0 - len * (s / 5) - 4;
            var py = wy - 8 - Math.abs(Math.sin(t * 4 + s)) * 10;
            ctx.fillStyle = 'rgba(255,210,110,.8)';
            ctx.beginPath();
            ctx.arc(px, py, 1.8 + (s % 2), 0, TAU);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      function drawSpikes(t, drain, danger) {
        var wx = lerp(CH.bay1 - 30, CH.bay0 + 6, clamp(danger, 0, 1));
        var top = CH.top + 22, bot = CH.bayFloor - 2;
        ctx.save();
        // 가시 벽 본체
        var wg = ctx.createLinearGradient(wx, 0, wx + 30, 0);
        wg.addColorStop(0, '#6c5b7c');
        wg.addColorStop(0.5, '#463755');
        wg.addColorStop(1, '#241a2e');
        ctx.fillStyle = wg;
        rr(ctx, wx, top, 30, bot - top, 7);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,.5)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        // 가시 (왼쪽 방향)
        var n = 6, band = (bot - top) / n;
        for (var i = 0; i < n; i++) {
          var cy = top + band * (i + 0.5);
          var sg = ctx.createLinearGradient(wx - 18, cy - 6, wx + 2, cy + 6);
          sg.addColorStop(0, '#ffffff');
          sg.addColorStop(0.55, '#bcc8de');
          sg.addColorStop(1, '#4e5a76');
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.moveTo(wx + 2, cy - band * 0.36);
          ctx.lineTo(wx - 19, cy);
          ctx.lineTo(wx + 2, cy + band * 0.36);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,.45)';
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
        // 리벳
        ctx.fillStyle = '#cbb7e0';
        for (i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.arc(wx + 22, top + 18 + i * (bot - top - 30) / 3, 2, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }

      function cubic(p0, p1, p2, p3, u) {
        var v = 1 - u;
        return v * v * v * p0 + 3 * v * v * u * p1 + 3 * v * u * u * p2 + u * u * u * p3;
      }

      function drawSnake(t, drain, danger) {
        var headX = lerp(CH.bay1 - 60, CH.pill0 - 24, clamp(danger, 0, 1));
        var headY = 80 + Math.sin(t * 1.4) * 4 + drain * 18;
        var segs = 84;
        var p0x = CH.bay1 - 8, p0y = CH.bayFloor - 6;
        var p1x = CH.bay1 - 4, p1y = CH.top + 46;
        var p2x = CH.bay0 + 8, p2y = CH.top + 12;
        var p3x = headX, p3y = headY;
        var pts = [], i, u;
        for (i = 0; i <= segs; i++) {
          u = i / segs;
          pts.push({ x: cubic(p0x, p1x, p2x, p3x, u), y: cubic(p0y, p1y, p2y, p3y, u), u: u });
        }
        ctx.save();
        // 몸통 — 튜브 형태로 한 번에 채워 이음매 없이
        var left = [], right = [];
        for (i = 0; i < pts.length; i++) {
          var a = pts[Math.max(0, i - 1)];
          var b2 = pts[Math.min(pts.length - 1, i + 1)];
          var tx = b2.x - a.x, ty = b2.y - a.y;
          var tl = Math.sqrt(tx * tx + ty * ty) || 1;
          var nx = -ty / tl, ny = tx / tl;
          var rr2 = lerp(6.5, 15.5, pts[i].u);
          left.push({ x: pts[i].x + nx * rr2, y: pts[i].y + ny * rr2 });
          right.push({ x: pts[i].x - nx * rr2, y: pts[i].y - ny * rr2 });
        }
        ctx.beginPath();
        ctx.moveTo(left[0].x, left[0].y);
        for (i = 1; i < left.length; i++) ctx.lineTo(left[i].x, left[i].y);
        for (i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i].x, right[i].y);
        ctx.closePath();
        var bodyG = ctx.createLinearGradient(pts[0].x, pts[0].y, pts[pts.length - 1].x, pts[pts.length - 1].y);
        bodyG.addColorStop(0, '#175c25');
        bodyG.addColorStop(0.45, '#4cbb57');
        bodyG.addColorStop(1, '#93ea6c');
        ctx.fillStyle = bodyG;
        ctx.fill();
        ctx.strokeStyle = 'rgba(10,44,18,.7)';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        // 몸통 안쪽 밝은 면
        ctx.save();
        ctx.clip();
        var sheen = ctx.createLinearGradient(pts[pts.length - 1].x - 40, pts[pts.length - 1].y - 40, pts[pts.length - 1].x + 10, pts[pts.length - 1].y + 30);
        sheen.addColorStop(0, 'rgba(210,255,170,.5)');
        sheen.addColorStop(0.55, 'rgba(210,255,170,0)');
        ctx.fillStyle = sheen;
        ctx.fillRect(CH.bay0, CH.top, CH.bay1 - CH.bay0, CH.bayFloor - CH.top);
        ctx.restore();
        // 비늘 무늬
        ctx.fillStyle = 'rgba(12,60,24,.32)';
        for (i = 6; i < pts.length - 2; i += 6) {
          var sp = pts[i];
          ctx.beginPath();
          ctx.ellipse(sp.x, sp.y + 3, 3.4, 2.2, 0, 0, TAU);
          ctx.fill();
        }

        // 머리
        var hx = p3x, hy = p3y;
        ctx.save();
        ctx.translate(hx, hy);
        ctx.rotate(0.12 + Math.sin(t * 1.2) * 0.04);
        // 주둥이가 뾰족한 머리
        ctx.beginPath();
        ctx.moveTo(-24, -1);
        ctx.quadraticCurveTo(-21, -13, -3, -14);
        ctx.quadraticCurveTo(16, -15, 18, -2);
        ctx.quadraticCurveTo(20, 12, 2, 14);
        ctx.quadraticCurveTo(-18, 15, -24, -1);
        ctx.closePath();
        var hg = ctx.createRadialGradient(-6, -8, 4, 0, 0, 26);
        hg.addColorStop(0, '#d4ffab');
        hg.addColorStop(0.4, '#63d06a');
        hg.addColorStop(1, '#1c6a2b');
        ctx.fillStyle = hg;
        ctx.fill();
        ctx.strokeStyle = 'rgba(10,44,18,.7)';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        // 콧구멍
        ctx.fillStyle = 'rgba(12,48,18,.8)';
        ctx.beginPath(); ctx.arc(-18, -2, 1.5, 0, TAU); ctx.fill();
        // 입
        ctx.strokeStyle = 'rgba(10,40,16,.9)';
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-23, 4);
        ctx.quadraticCurveTo(-8, 11, 8, 5);
        ctx.stroke();
        // 송곳니
        ctx.fillStyle = '#fffdf0';
        ctx.beginPath();
        ctx.moveTo(-16, 4.2); ctx.lineTo(-13.5, 10.5); ctx.lineTo(-10.5, 5.4);
        ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-8.5, 6); ctx.lineTo(-6, 11); ctx.lineTo(-3.2, 6.4);
        ctx.closePath(); ctx.fill();
        // 눈
        ctx.fillStyle = '#fff9c0';
        ctx.beginPath(); ctx.ellipse(-6, -5, 5.6, 4.8, 0.06, 0, TAU); ctx.fill();
        ctx.fillStyle = '#151016';
        ctx.beginPath(); ctx.ellipse(-5.2, -5, 1.9, 3.9, 0, 0, TAU); ctx.fill();
        // 사나운 눈매
        ctx.strokeStyle = '#175c25';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-14, -10.5); ctx.lineTo(-1, -8);
        ctx.stroke();
        // 혀
        var flick = Math.sin(t * 6) > 0.35 ? 1 : 0.45;
        ctx.strokeStyle = '#ff5d7a';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-22, 5);
        ctx.quadraticCurveTo(-28, 5, -32 * flick, 2.5);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-30 * flick, 3);
        ctx.lineTo(-35 * flick, -1);
        ctx.moveTo(-30 * flick, 3);
        ctx.lineTo(-34 * flick, 7);
        ctx.stroke();
        ctx.restore();
        ctx.restore();
      }

      function drawDragon(t, drain, danger) {
        var hx = CH.bay1 - 52, hy = 70 + Math.sin(t * 1.1) * 3 + drain * 10;
        var open = 0.2 + danger * 0.8;
        ctx.save();
        // 목
        var neck = ctx.createLinearGradient(hx, hy, hx + 44, CH.bayFloor);
        neck.addColorStop(0, '#9252b8');
        neck.addColorStop(0.6, '#5b2a7a');
        neck.addColorStop(1, '#2c1240');
        ctx.fillStyle = neck;
        ctx.beginPath();
        ctx.moveTo(hx + 4, hy + 6);
        ctx.quadraticCurveTo(hx + 40, hy + 56, hx + 28, CH.bayFloor);
        ctx.lineTo(hx + 66, CH.bayFloor);
        ctx.quadraticCurveTo(hx + 70, hy + 44, hx + 30, hy - 10);
        ctx.closePath();
        ctx.fill();
        // 등 가시
        ctx.fillStyle = '#e8dcbc';
        for (var s = 0; s < 3; s++) {
          var sx = hx + 26 + s * 5, sy = hy + 26 + s * 16;
          ctx.beginPath();
          ctx.moveTo(sx, sy - 8); ctx.lineTo(sx + 5, sy - 1); ctx.lineTo(sx - 3, sy + 1);
          ctx.closePath(); ctx.fill();
        }
        // 머리
        var hg = ctx.createRadialGradient(hx - 8, hy - 10, 6, hx, hy, 40);
        hg.addColorStop(0, '#c58ae8');
        hg.addColorStop(0.5, '#8a45b0');
        hg.addColorStop(1, '#3a1754');
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.moveTo(hx - 36, hy + 4);
        ctx.quadraticCurveTo(hx - 26, hy - 14, hx - 2, hy - 13);
        ctx.quadraticCurveTo(hx + 22, hy - 12, hx + 26, hy + 4);
        ctx.quadraticCurveTo(hx + 22, hy + 22, hx - 4, hy + 22);
        ctx.quadraticCurveTo(hx - 28, hy + 20, hx - 36, hy + 4);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(30,8,44,.6)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        // 뿔
        ctx.fillStyle = '#f2e7c6';
        ctx.beginPath();
        ctx.moveTo(hx + 2, hy - 12); ctx.lineTo(hx + 8, hy - 34); ctx.lineTo(hx + 15, hy - 11);
        ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(hx + 17, hy - 10); ctx.lineTo(hx + 25, hy - 26); ctx.lineTo(hx + 28, hy - 7);
        ctx.closePath(); ctx.fill();
        // 눈 (발광)
        var eg = ctx.createRadialGradient(hx - 4, hy - 4, 1, hx - 4, hy - 4, 9);
        eg.addColorStop(0, '#fff2a8');
        eg.addColorStop(0.4, '#ff6a2a');
        eg.addColorStop(1, 'rgba(255,60,20,0)');
        ctx.fillStyle = eg;
        ctx.beginPath(); ctx.arc(hx - 4, hy - 4, 9, 0, TAU); ctx.fill();
        ctx.fillStyle = '#5a0b0b';
        ctx.beginPath(); ctx.ellipse(hx - 5, hy - 4, 2.2, 4, 0.2, 0, TAU); ctx.fill();
        // 입
        ctx.fillStyle = '#28061c';
        ctx.beginPath();
        ctx.moveTo(hx - 35, hy + 4);
        ctx.quadraticCurveTo(hx - 22, hy + 8 + open * 10, hx - 4, hy + 8);
        ctx.quadraticCurveTo(hx - 20, hy + 2, hx - 35, hy + 4);
        ctx.fill();
        // 이빨
        ctx.fillStyle = '#fffdf0';
        for (var d = 0; d < 3; d++) {
          var tx = hx - 30 + d * 7, ty = hy + 4.5;
          ctx.beginPath();
          ctx.moveTo(tx, ty); ctx.lineTo(tx + 3, ty + 4.5); ctx.lineTo(tx + 5.5, ty);
          ctx.closePath(); ctx.fill();
        }
        // 화염
        var len = 24 + danger * 92;
        var fy = hy + 3;
        var fg = ctx.createLinearGradient(hx - 34, 0, hx - 34 - len, 0);
        fg.addColorStop(0, 'rgba(255,248,190,.95)');
        fg.addColorStop(0.35, 'rgba(255,150,40,.8)');
        fg.addColorStop(1, 'rgba(255,70,20,0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(hx - 34, fy - 5);
        ctx.quadraticCurveTo(hx - 34 - len * 0.55, fy - 12 - Math.sin(t * 6) * 5, hx - 34 - len, fy + 4);
        ctx.quadraticCurveTo(hx - 34 - len * 0.5, fy + 13, hx - 34, fy + 8);
        ctx.closePath();
        ctx.fill();
        for (var e = 0; e < 7; e++) {
          var ph = t * 2.6 + e;
          var px2 = hx - 38 - (e * len) / 8 - Math.sin(ph) * 4;
          var py2 = fy + Math.cos(ph * 1.5) * 7;
          ctx.fillStyle = 'rgba(255,' + (170 + (e % 3) * 25) + ',70,' + (0.45 + Math.sin(ph) * 0.3) + ')';
          ctx.beginPath();
          ctx.arc(px2, py2, 1.6 + (e % 3), 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }

      function drawDrainStream(t, drain) {
        if (drain < 0.03) return;
        var x = CH.bay1 - 5, y0 = CH.bayFloor - 6, y1 = SC.h - 2;
        ctx.save();
        ctx.globalAlpha = clamp(drain * 1.5, 0, 0.95);
        ctx.strokeStyle = hazardColor(state.def);
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (var y = y0; y <= y1; y += 4) {
          var xx = x + Math.sin(y * 0.24 + t * 9) * 1.8;
          if (y === y0) ctx.moveTo(xx, y); else ctx.lineTo(xx, y);
        }
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.5)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      }

      /* ── 다가오는 위기: 방 벽이 점점 좁아진다 ────────── */
      function drawClosingWalls(t) {
        var d = clamp(scene.wall || 0, 0, 1);
        if (d < 0.02 || !state) return;
        var w = 2 + 52 * d;
        var top = CH.top;
        var bot = CH.floorY + 12;
        var jit = d > 0.5 ? Math.sin(t * 30) * (d - 0.5) * 2.2 : 0;
        drawWallSide(CH.cham0, w + jit, top, bot, true, d, t);
        drawWallSide(CH.cham1 - w - jit, w + jit, top, bot, false, d, t);
      }

      function drawWallSide(x0, w, top, bot, leftSide, d, t) {
        if (w <= 1) return;
        var x1 = x0 + w;
        ctx.save();
        var g = ctx.createLinearGradient(x0, 0, x1, 0);
        g.addColorStop(0, '#8f7a5c');
        g.addColorStop(0.55, '#63503a');
        g.addColorStop(1, '#33261a');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x0, top);
        ctx.lineTo(x1, top);
        var n = 9, step = (bot - top) / n;
        for (var i = 1; i <= n; i++) {
          var yy = top + i * step;
          var jag = (i % 2 ? 3.4 : -2.6) * (leftSide ? 1 : -1);
          ctx.lineTo(x1 + jag, yy - step * 0.5);
          ctx.lineTo(x1, yy);
        }
        ctx.lineTo(x0, bot);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(20,12,6,.75)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.clip();
        ctx.strokeStyle = 'rgba(0,0,0,.3)';
        ctx.lineWidth = 1;
        for (var yy2 = top + 7; yy2 < bot; yy2 += 13) {
          ctx.beginPath(); ctx.moveTo(x0, yy2); ctx.lineTo(x1 + 6, yy2); ctx.stroke();
          var off = (Math.round(yy2 / 13) % 2) ? 9 : 0;
          for (var xx = x0 + off; xx < x1 + 6; xx += 18) {
            ctx.beginPath(); ctx.moveTo(xx, yy2); ctx.lineTo(xx, yy2 + 13); ctx.stroke();
          }
        }
        var sh = ctx.createLinearGradient(x1, 0, x1 + (leftSide ? 24 : -24), 0);
        sh.addColorStop(0, 'rgba(0,0,0,.42)');
        sh.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = sh;
        ctx.fillRect(leftSide ? x1 : x1 - 24, top, 24, bot - top);
        ctx.restore();
        if (d > 0.62) {
          var p = (Math.sin(t * 5) + 1) * 0.5;
          var ed = clamp((d - 0.62) / 0.38, 0, 1);
          ctx.save();
          ctx.strokeStyle = 'rgba(255,120,60,' + (0.18 + p * 0.4) * ed + ')';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x1 - (leftSide ? 4 : -4), top + 18);
          ctx.lineTo(x1 - (leftSide ? 8 : -8), top + 52);
          ctx.lineTo(x1 - (leftSide ? 3 : -3), top + 74);
          ctx.stroke();
          ctx.restore();
        }
      }

      /* ── 공주 다급한 외침 말풍선 ─────────────────────── */
      function drawShout(t, danger) {
        if (!state || state.status !== 'playing' || danger < 0.3) return;
        var a = clamp((danger - 0.3) / 0.22, 0, 1);
        var urgent = clamp((danger - 0.55) / 0.45, 0, 1);
        var cx = CH.kingX + Math.sin(t * 16) * (0.6 + urgent * 1.6);
        var cy = CH.floorY - 122 - Math.sin(t * 3.2) * 1.5;
        var sc = 0.94 + urgent * 0.1 + Math.sin(t * (7 + urgent * 11)) * (0.012 + urgent * 0.03);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(cx, cy);
        ctx.scale(sc, sc);
        var bw = 100, bh = 30;
        ctx.fillStyle = 'rgba(255,249,236,.98)';
        ctx.strokeStyle = '#8f2a1c';
        ctx.lineWidth = 2;
        rr(ctx, -bw / 2, -bh / 2, bw, bh, 11);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-11, bh / 2 - 2);
        ctx.lineTo(-2, bh / 2 + 13);
        ctx.lineTo(7, bh / 2 - 2);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255,249,236,.98)';
        ctx.fill();
        ctx.strokeStyle = '#8f2a1c';
        ctx.lineWidth = 2;
        ctx.stroke();
        font(ctx, 14, 900);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#a8281a';
        ctx.fillText('빨리빨리!!', 0, 1);
        ctx.restore();
      }

      function drawTiara(x, y, t, mood) {
        ctx.save();
        ctx.translate(x, y);
        var g = ctx.createLinearGradient(0, -14, 0, 3);
        g.addColorStop(0, '#fff8cc');
        g.addColorStop(0.45, '#ffc83d');
        g.addColorStop(1, '#bf7f08');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(-11, 2);
        ctx.lineTo(-10.5, -4.5);
        ctx.quadraticCurveTo(-8, -2.2, -6.2, -4.2);
        ctx.lineTo(-3.4, -10.5);
        ctx.quadraticCurveTo(-1.4, -6.8, 0, -13.5);
        ctx.quadraticCurveTo(1.4, -6.8, 3.4, -10.5);
        ctx.lineTo(6.2, -4.2);
        ctx.quadraticCurveTo(8, -2.2, 10.5, -4.5);
        ctx.lineTo(11, 2);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(120,70,0,.55)';
        ctx.lineWidth = 1;
        ctx.stroke();
        // 티아라 밴드
        ctx.fillStyle = '#ffe98a';
        rr(ctx, -11.5, -2.6, 23, 4.8, 2.4);
        ctx.fill();
        ctx.strokeStyle = 'rgba(120,70,0,.4)';
        ctx.beginPath();
        ctx.moveTo(-10.5, 2.1); ctx.lineTo(10.5, 2.1);
        ctx.stroke();
        // 보석: 가운데 분홍 다이아, 양쪽 하늘색, 꼭대기 진주
        ctx.fillStyle = '#ff5fa2';
        ctx.beginPath();
        ctx.moveTo(0, -3.6); ctx.lineTo(2.4, -0.2); ctx.lineTo(0, 2.4); ctx.lineTo(-2.4, -0.2);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#69c8ff';
        ctx.beginPath(); ctx.arc(-6.8, 0, 1.5, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(6.8, 0, 1.5, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fffbe6';
        ctx.beginPath(); ctx.arc(0, -12.8, 1.5, 0, TAU); ctx.fill();
        if (mood === 'cheer') {
          var tw = 0.6 + Math.sin(t * 8) * 0.4;
          ctx.strokeStyle = 'rgba(255,255,220,' + tw + ')';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-18, -11); ctx.lineTo(-13, -11);
          ctx.moveTo(-15.5, -13.5); ctx.lineTo(-15.5, -8.5);
          ctx.moveTo(13, -12); ctx.lineTo(18, -12);
          ctx.moveTo(15.5, -14.5); ctx.lineTo(15.5, -9.5);
          ctx.stroke();
        }
        ctx.restore();
      }

      function drawPrincess(t, mood, danger) {
        danger = danger || 0;
        var x = CH.kingX, y = CH.floorY;
        var bob = mood === 'cheer' ? Math.abs(Math.sin(t * 7)) * 7 : Math.sin(t * 2.4) * 1.2;
        ctx.save();
        ctx.translate(x, y - bob);
        if (mood === 'worry') ctx.translate(Math.sin(t * 26) * 0.8, 0);

        // 그림자
        ctx.fillStyle = 'rgba(0,0,0,.32)';
        ctx.beginPath();
        ctx.ellipse(0, 1.5, 20, 5, 0, 0, TAU);
        ctx.fill();

        var sway = Math.sin(t * 2.2) * 1.6;
        var hairBack = ctx.createLinearGradient(0, -78, 0, -14);
        hairBack.addColorStop(0, '#8a4a2e');
        hairBack.addColorStop(0.5, '#6a3522');
        hairBack.addColorStop(1, '#43200f');

        // 뒤로 흐르는 긴 머리
        ctx.fillStyle = hairBack;
        ctx.beginPath();
        ctx.moveTo(-13.5, -73);
        ctx.quadraticCurveTo(-22, -56, -20 + sway, -31);
        ctx.quadraticCurveTo(-18.5 + sway, -20, -11 + sway, -14);
        ctx.lineTo(11 + sway, -14);
        ctx.quadraticCurveTo(18.5 + sway, -20, 20 + sway, -31);
        ctx.quadraticCurveTo(22, -56, 13.5, -73);
        ctx.closePath();
        ctx.fill();
        // 머리 윤기
        ctx.strokeStyle = 'rgba(255,185,130,.35)';
        ctx.lineWidth = 1.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-16, -48); ctx.quadraticCurveTo(-18.5, -34, -15 + sway, -20);
        ctx.moveTo(16, -48); ctx.quadraticCurveTo(18.5, -34, 15 + sway, -20);
        ctx.stroke();

        // 드레스 (분홍 → 보라)
        var dress = ctx.createLinearGradient(0, -51, 0, -1);
        dress.addColorStop(0, '#ffa6dc');
        dress.addColorStop(0.5, '#d977e2');
        dress.addColorStop(1, '#7b46cf');
        ctx.fillStyle = dress;
        ctx.beginPath();
        ctx.moveTo(-9.5, -50);
        ctx.lineTo(9.5, -50);
        ctx.quadraticCurveTo(13, -42, 10.5, -34);
        ctx.quadraticCurveTo(21, -22, 24.5, -4);
        ctx.quadraticCurveTo(13, 1.5, 0, -0.5);
        ctx.quadraticCurveTo(-13, 1.5, -24.5, -4);
        ctx.quadraticCurveTo(-21, -22, -10.5, -34);
        ctx.quadraticCurveTo(-13, -42, -9.5, -50);
        ctx.closePath();
        ctx.fill();
        // 스커트 주름
        ctx.strokeStyle = 'rgba(255,255,255,.28)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(-5, -32); ctx.quadraticCurveTo(-9, -18, -12, -3);
        ctx.moveTo(5, -32); ctx.quadraticCurveTo(9, -18, 12, -3);
        ctx.moveTo(0, -32); ctx.lineTo(0, -1.5);
        ctx.stroke();
        // 스커트 밑단 흰 레이스
        ctx.strokeStyle = 'rgba(255,240,250,.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-23.5, -5);
        ctx.quadraticCurveTo(-12, 0.5, 0, -1.5);
        ctx.quadraticCurveTo(12, 0.5, 23.5, -5);
        ctx.stroke();
        // 허리 금장 띠 + 리본
        ctx.fillStyle = '#ffd24d';
        rr(ctx, -11.5, -36.5, 23, 5, 2.4);
        ctx.fill();
        ctx.fillStyle = '#ff7fbf';
        ctx.beginPath();
        ctx.moveTo(0, -34); ctx.lineTo(-5, -38.5); ctx.lineTo(-5, -30); ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(0, -34); ctx.lineTo(5, -38.5); ctx.lineTo(5, -30); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffe98a';
        ctx.beginPath(); ctx.arc(0, -34, 2, 0, TAU); ctx.fill();
        // 목선 레이스
        ctx.fillStyle = '#fff0fa';
        ctx.beginPath();
        ctx.moveTo(-9.5, -50);
        ctx.quadraticCurveTo(0, -45, 9.5, -50);
        ctx.lineTo(8, -46.5);
        ctx.quadraticCurveTo(0, -42, -8, -46.5);
        ctx.closePath();
        ctx.fill();

        // 퍼프 소매
        ctx.fillStyle = '#ff9ad6';
        ctx.strokeStyle = 'rgba(255,255,255,.6)';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(-11.5, -46.5, 6, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(11.5, -46.5, 6, 0, TAU); ctx.fill(); ctx.stroke();

        // 팔
        ctx.strokeStyle = '#f9d3b4';
        ctx.lineWidth = 4.8;
        ctx.lineCap = 'round';
        if (mood === 'cheer') {
          var wave = Math.sin(t * 9) * 2.4;
          ctx.beginPath(); ctx.moveTo(-12, -45); ctx.lineTo(-20, -64 + wave); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(12, -45); ctx.lineTo(20, -64 - wave); ctx.stroke();
          ctx.fillStyle = '#f9d3b4';
          ctx.beginPath(); ctx.arc(-20.5, -66 + wave, 3.6, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.arc(20.5, -66 - wave, 3.6, 0, TAU); ctx.fill();
        } else if (mood === 'sad') {
          ctx.beginPath(); ctx.moveTo(-12, -45); ctx.lineTo(-15, -30); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(12, -45); ctx.lineTo(15, -30); ctx.stroke();
          ctx.fillStyle = '#f9d3b4';
          ctx.beginPath(); ctx.arc(-15.5, -28.5, 3.3, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.arc(15.5, -28.5, 3.3, 0, TAU); ctx.fill();
        } else {
          // 겁먹고 두 손을 가슴 앞에 모은 모습
          var jit = Math.sin(t * 20) * 0.6;
          ctx.beginPath(); ctx.moveTo(-12, -45); ctx.lineTo(-3.5, -37 + jit); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(12, -45); ctx.lineTo(3.5, -37 - jit); ctx.stroke();
          ctx.fillStyle = '#f9d3b4';
          ctx.beginPath(); ctx.arc(-2.6, -36, 3.2, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.arc(2.6, -36, 3.2, 0, TAU); ctx.fill();
        }

        // 머리
        var hy = -63;
        ctx.fillStyle = '#f9d3b4';
        ctx.beginPath(); ctx.arc(0, hy, 13, 0, TAU); ctx.fill();
        // 볼
        ctx.fillStyle = 'rgba(255,130,150,.38)';
        ctx.beginPath(); ctx.arc(-7.4, hy + 4.2, 3.2, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(7.4, hy + 4.2, 3.2, 0, TAU); ctx.fill();
        // 앞머리 (가르마 스타일) + 옆 머리카락
        var hairFront = ctx.createLinearGradient(0, hy - 15, 0, hy + 16);
        hairFront.addColorStop(0, '#8a4a2e');
        hairFront.addColorStop(1, '#5b2c1a');
        ctx.fillStyle = hairFront;
        ctx.beginPath();
        ctx.arc(0, hy - 1.5, 13.7, Math.PI * 1.0, Math.PI * 2.0);
        ctx.quadraticCurveTo(9.5, hy - 5.5, 5.5, hy - 2);
        ctx.quadraticCurveTo(3.5, hy - 6.5, -0.5, hy - 3.6);
        ctx.quadraticCurveTo(-4.5, hy - 6.5, -8, hy - 2.4);
        ctx.quadraticCurveTo(-12, hy - 5, -13.7, hy - 1);
        ctx.closePath();
        ctx.fill();
        // 양옆으로 흘러내리는 앞머리 가닥
        ctx.beginPath();
        ctx.moveTo(-13.4, hy - 3);
        ctx.quadraticCurveTo(-16.5, hy + 8, -12.5, hy + 19);
        ctx.quadraticCurveTo(-10, hy + 8, -10, hy - 1);
        ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(13.4, hy - 3);
        ctx.quadraticCurveTo(16.5, hy + 8, 12.5, hy + 19);
        ctx.quadraticCurveTo(10, hy + 8, 10, hy - 1);
        ctx.closePath(); ctx.fill();
        // 앞머리 윤기
        ctx.strokeStyle = 'rgba(255,190,140,.42)';
        ctx.lineWidth = 1.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-8, hy - 9.5);
        ctx.quadraticCurveTo(-3, hy - 12.5, 2, hy - 11.5);
        ctx.stroke();
        // 작은 귀고리
        ctx.fillStyle = '#ffd24d';
        ctx.beginPath(); ctx.arc(-12.8, hy + 6, 1.5, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(12.8, hy + 6, 1.5, 0, TAU); ctx.fill();

        // 눈썹
        ctx.strokeStyle = '#5a2f1c';
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        if (mood === 'worry') {
          // 겁먹은 눈썹 (안쪽이 올라감)
          ctx.beginPath(); ctx.moveTo(-8, hy - 4.4); ctx.lineTo(-3.2, hy - 6.6); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(8, hy - 4.4); ctx.lineTo(3.2, hy - 6.6); ctx.stroke();
        } else if (mood === 'cheer') {
          // 환한 웃음 눈썹 (둥글게 활처럼)
          ctx.beginPath(); ctx.moveTo(-8.2, hy - 5.8); ctx.quadraticCurveTo(-5.6, hy - 8, -3, hy - 6.4); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(8.2, hy - 5.8); ctx.quadraticCurveTo(5.6, hy - 8, 3, hy - 6.4); ctx.stroke();
        } else {
          ctx.beginPath(); ctx.moveTo(-8, hy - 5); ctx.lineTo(-3.4, hy - 6.4); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(8, hy - 5); ctx.lineTo(3.4, hy - 6.4); ctx.stroke();
        }

        // 눈
        if (mood === 'cheer') {
          // 웃는 눈 (∩ ∩)
          ctx.strokeStyle = '#2a1220';
          ctx.lineWidth = 1.9;
          ctx.beginPath(); ctx.arc(-5.4, hy + 0.4, 3.1, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
          ctx.beginPath(); ctx.arc(5.4, hy + 0.4, 3.1, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
        } else if (mood === 'sad') {
          // 시무룩한 감은 눈 + 눈물
          ctx.strokeStyle = '#2a1220';
          ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.arc(-5.4, hy + 1.2, 3, Math.PI * 0.12, Math.PI * 0.88); ctx.stroke();
          ctx.beginPath(); ctx.arc(5.4, hy + 1.2, 3, Math.PI * 0.12, Math.PI * 0.88); ctx.stroke();
          ctx.fillStyle = 'rgba(150,220,255,.85)';
          ctx.beginPath(); ctx.arc(8.2, hy + 5.5 + Math.sin(t * 4) * 0.6, 1.8, 0, TAU); ctx.fill();
        } else {
          // 동그랗게 놀란 큰 눈
          var blink = Math.sin(t * 1.7) > 0.97;
          if (blink) {
            ctx.strokeStyle = '#2a1220';
            ctx.lineWidth = 1.7;
            ctx.beginPath(); ctx.moveTo(-8, hy - 0.5); ctx.lineTo(-3, hy - 0.5); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(3, hy - 0.5); ctx.lineTo(8, hy - 0.5); ctx.stroke();
          } else {
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.ellipse(-5.4, hy - 0.6, 3.5, 3.9, 0, 0, TAU); ctx.fill();
            ctx.beginPath(); ctx.ellipse(5.4, hy - 0.6, 3.5, 3.9, 0, 0, TAU); ctx.fill();
            ctx.fillStyle = '#7b3fa8';
            ctx.beginPath(); ctx.arc(-5.4, hy - 0.2, 2.3, 0, TAU); ctx.fill();
            ctx.beginPath(); ctx.arc(5.4, hy - 0.2, 2.3, 0, TAU); ctx.fill();
            ctx.fillStyle = '#2a1220';
            ctx.beginPath(); ctx.arc(-5.4, hy - 0.2, 1.35, 0, TAU); ctx.fill();
            ctx.beginPath(); ctx.arc(5.4, hy - 0.2, 1.35, 0, TAU); ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,.95)';
            ctx.beginPath(); ctx.arc(-6.2, hy - 1.2, 0.85, 0, TAU); ctx.fill();
            ctx.beginPath(); ctx.arc(4.6, hy - 1.2, 0.85, 0, TAU); ctx.fill();
          }
        }

        // 입
        if (mood === 'cheer') {
          ctx.fillStyle = '#a32848';
          ctx.beginPath();
          ctx.arc(0, hy + 5.2, 4.2, 0.12 * Math.PI, 0.88 * Math.PI);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ff8fa8';
          ctx.beginPath();
          ctx.ellipse(0, hy + 7.4, 2.4, 1.5, 0, 0, TAU);
          ctx.fill();
        } else if (mood === 'sad') {
          ctx.strokeStyle = '#8a4a4a';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, hy + 12, 4, 1.15 * Math.PI, 1.85 * Math.PI);
          ctx.stroke();
        } else {
          // 겁먹고 작게 벌린 입
          ctx.fillStyle = '#8a3040';
          ctx.beginPath();
          ctx.ellipse(0, hy + 7.4, 2.2, 2.9, 0, 0, TAU);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,.35)';
          ctx.beginPath();
          ctx.ellipse(0, hy + 6.3, 1.2, 0.8, 0, 0, TAU);
          ctx.fill();
        }

        // 식은땀 — 위기가 다가올수록
        if (mood === 'worry' && danger > 0.26) {
          var sa = clamp((danger - 0.26) / 0.3, 0, 1);
          for (var si = 0; si < 3; si++) {
            var ph = (T * 1.35 + si * 0.33) % 1;
            var side = si === 1 ? 1 : -1;
            var dx0 = side * (14 + si * 1.5) + ph * side * 5;
            var dy0 = -70 + ph * 26;
            var al = (1 - ph) * sa;
            ctx.fillStyle = 'rgba(150,225,255,' + (0.9 * al) + ')';
            ctx.beginPath();
            ctx.ellipse(dx0, dy0, 1.9, 2.9, side * 0.5, 0, TAU);
            ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,' + (0.8 * al) + ')';
            ctx.beginPath();
            ctx.ellipse(dx0 - 0.5 * side, dy0 - 0.9, 0.7, 1.0, 0, 0, TAU);
            ctx.fill();
          }
        }

        // 티아라 + 반짝이
        drawTiara(0, hy - 12.6, t, mood);
        ctx.restore();
      }

      function princessMood() {
        if (state.status === 'clear') return 'cheer';
        if (state.status === 'fail') return 'sad';
        return 'worry';
      }

      function drawScene() {
        var t = T;
        var drain = scene.drain;
        var danger = dangerLevel();
        var wall = clamp(scene.wall || 0, 0, 1);
        ctx.save();
        if (scene.shake > 0.001) {
          ctx.translate((Math.random() - 0.5) * 7 * scene.shake, (Math.random() - 0.5) * 7 * scene.shake);
        }
        ctx.translate(SC.x, SC.y);
        if (sceneBg) ctx.drawImage(sceneBg, 0, 0, SC.w, SC.h);

        // 횃식 횃불
        drawTorch(24, t);
        drawTorch(210, t);

        // 다가오는 위기에 따라 방 벽이 좁아진다
        drawClosingWalls(t);

        var kind = state.def.hazard;
        ctx.save();
        rr(ctx, CH.bay0, CH.top, CH.bay1 - CH.bay0, CH.bayFloor - CH.top, 5);
        ctx.clip();
        if (kind === 'lava' || kind === 'both') drawLava(t, drain, danger);
        if (kind === 'rocks' || kind === 'falling') drawPile(t, drain, danger);
        if (kind === 'snake') drawSnake(t, drain, danger);
        if (kind === 'dragon') drawDragon(t, drain, danger);
        if (kind === 'both') drawSpikes(t, drain, danger);
        ctx.restore();

        drawDrainStream(t, drain);
        drawPrincess(t, princessMood(), wall);
        drawShout(t, wall);

        // 구조 반짝임
        if (state.status === 'clear') {
          for (var i = 0; i < 8; i++) {
            var ph = t * 2.2 + i * 0.9;
            var sx = CH.kingX + Math.cos(ph) * (30 + (i % 3) * 12);
            var sy = 96 + Math.sin(ph * 1.3) * 26;
            star(sx, sy, 3 + (i % 3) * 1.4, 'rgba(255,240,160,' + (0.5 + 0.4 * Math.sin(ph * 3)) + ')');
          }
        }

        // 위험 경고
        if (danger > 0.62 && state.status === 'playing') {
          var pulse = (danger - 0.62) / 0.38;
          ctx.strokeStyle = 'rgba(255,60,70,' + (0.25 + 0.35 * Math.abs(Math.sin(t * 4))) * pulse + ')';
          ctx.lineWidth = 3;
          rr(ctx, 3, 3, SC.w - 6, SC.h - 6, 9);
          ctx.stroke();
        }
        ctx.restore();
      }

      function star(x, y, r, color) {
        ctx.save();
        ctx.fillStyle = color;
        ctx.beginPath();
        for (var i = 0; i < 8; i++) {
          var a = -Math.PI / 2 + i * Math.PI / 4;
          var rad = i % 2 === 0 ? r : r * 0.42;
          var px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      /* ── 그리기: 보드 ─────────────────────────── */
      function drawSpecial(x, y, kind, t) {
        ctx.save();
        ctx.translate(x, y);
        var wob = Math.sin(t * 5 + x * 0.1) * 0.06;
        if (kind === 'rocketH' || kind === 'rocketV') {
          if (kind === 'rocketV') ctx.rotate(Math.PI / 2);
          ctx.rotate(wob);
          // 몸통
          ctx.fillStyle = '#e9f2ff';
          rr(ctx, -15, -6, 24, 12, 5);
          ctx.fill();
          ctx.fillStyle = '#ff4d5d';
          rr(ctx, -15, -6, 7, 12, 3.5);
          ctx.fill();
          ctx.fillStyle = '#2b3f7a';
          ctx.beginPath();
          ctx.moveTo(9, -6); ctx.lineTo(17, 0); ctx.lineTo(9, 6);
          ctx.closePath();
          ctx.fill();
          // 날개
          ctx.fillStyle = '#ffc83d';
          ctx.beginPath(); ctx.moveTo(-6, 6); ctx.lineTo(-2, 12); ctx.lineTo(2, 6); ctx.closePath(); ctx.fill();
          ctx.beginPath(); ctx.moveTo(-6, -6); ctx.lineTo(-2, -12); ctx.lineTo(2, -6); ctx.closePath(); ctx.fill();
          // 불꽃
          ctx.fillStyle = 'rgba(255,170,40,.9)';
          ctx.beginPath();
          ctx.moveTo(-14, -4); ctx.lineTo(-14 - 8 - Math.abs(Math.sin(t * 20)) * 3, 0); ctx.lineTo(-14, 4);
          ctx.closePath(); ctx.fill();
        } else if (kind === 'dynamite') {
          ctx.rotate(wob);
          ctx.fillStyle = '#241a2c';
          ctx.beginPath(); ctx.arc(0, 1, 11, 0, TAU); ctx.fill();
          ctx.strokeStyle = '#6b5b7a';
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.fillStyle = '#ff4d5d';
          ctx.fillRect(-11, -3, 22, 5);
          ctx.strokeStyle = '#d9c6a4';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(3, -9);
          ctx.quadraticCurveTo(10, -14, 7, -18);
          ctx.stroke();
          var sp = 1 + Math.abs(Math.sin(t * 12)) * 1.6;
          ctx.fillStyle = 'rgba(255,220,120,.95)';
          ctx.beginPath(); ctx.arc(7, -19, 2.2 * sp, 0, TAU); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,.85)';
          ctx.beginPath(); ctx.arc(2, -3, 2.4, 0, TAU); ctx.fill();
        } else if (kind === 'lightning') {
          ctx.rotate(wob);
          var lg = ctx.createRadialGradient(-3, -4, 2, 0, 0, 15);
          lg.addColorStop(0, '#ffffff');
          lg.addColorStop(0.45, '#c39bff');
          lg.addColorStop(1, 'rgba(90,40,180,.25)');
          ctx.fillStyle = lg;
          ctx.beginPath(); ctx.arc(0, 0, 14, 0, TAU); ctx.fill();
          ctx.strokeStyle = 'rgba(230,210,255,.9)';
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.fillStyle = '#3a1170';
          ctx.beginPath();
          ctx.moveTo(1, -10); ctx.lineTo(-6, 1); ctx.lineTo(-1, 1); ctx.lineTo(-3, 11);
          ctx.lineTo(6, -2); ctx.lineTo(1, -2); ctx.lineTo(3, -10);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      function drawGateMarks() {
        var hz = '#ffd24d';
        for (var i = 0; i < state.gates.length; i++) {
          var g = state.gates[i];
          var x = BX + g.c * CELL, y = BY + g.r * CELL;
          var cx = x + CELL / 2, cy = y + CELL / 2;
          if (g.opened) {
            // 뚫린 구멍의 잔불
            var og = ctx.createRadialGradient(cx, cy, 2, cx, cy, CELL * 0.5);
            og.addColorStop(0, 'rgba(0,0,0,.6)');
            og.addColorStop(0.75, 'rgba(0,0,0,0)');
            ctx.fillStyle = og;
            ctx.beginPath(); ctx.arc(cx, cy, CELL * 0.52, 0, TAU); ctx.fill();
            var hzc = hazardColor(state.def);
            var op = 0.35 + Math.sin(T * 2.2 + i) * 0.2;
            ctx.save();
            ctx.strokeStyle = hexA(hzc, op);
            ctx.lineWidth = 1.6;
            ctx.shadowColor = hzc;
            ctx.shadowBlur = 8;
            rr(ctx, x + 4, y + 4, CELL - 8, CELL - 8, 8);
            ctx.stroke();
            ctx.restore();
            continue;
          }
          var pulse = 0.55 + Math.sin(T * 4 + i * 1.7) * 0.28;
          ctx.save();
          // 바깥 광콤
          var gl = ctx.createRadialGradient(cx, cy, 6, cx, cy, CELL * 0.72);
          gl.addColorStop(0, 'rgba(255,255,255,0)');
          gl.addColorStop(0.62, hexA(hz, 0.22 * pulse));
          gl.addColorStop(1, hexA(hz, 0));
          ctx.fillStyle = gl;
          ctx.beginPath(); ctx.arc(cx, cy, CELL * 0.72, 0, TAU); ctx.fill();
          // 테두리 링
          ctx.shadowColor = hz;
          ctx.shadowBlur = 10 * pulse;
          ctx.strokeStyle = hexA(hz, 0.55 + 0.35 * pulse);
          ctx.lineWidth = 2.2;
          rr(ctx, x + 2, y + 2, CELL - 4, CELL - 4, 9);
          ctx.stroke();
          // 균열 표시
          ctx.shadowBlur = 0;
          ctx.strokeStyle = hexA('#ffffff', 0.55 + 0.3 * pulse);
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(x + 13, y + CELL - 9);
          ctx.lineTo(x + 18, y + 25);
          ctx.lineTo(x + 15.5, y + 19);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(x + CELL - 13, y + CELL - 10);
          ctx.lineTo(x + CELL - 19, y + 23);
          ctx.stroke();
          // 남은 내구도 표시
          if (g.maxHp > 1) {
            for (var k = 0; k < g.maxHp; k++) {
              var px = cx - (g.maxHp - 1) * 4.5 + k * 9;
              ctx.fillStyle = k < g.hp ? '#ffe27a' : 'rgba(255,226,122,.28)';
              ctx.beginPath();
              ctx.arc(px, y + 1.5, 2, 0, TAU);
              ctx.fill();
            }
          }
          ctx.restore();
        }
      }

      function hexA(hex, a) {
        var h = hex.replace('#', '');
        var n = parseInt(h.length === 3 ? h.replace(/(.)/g, '$1$1') : h, 16);
        return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
      }

      function drawBoard() {
        if (boardBg) ctx.drawImage(boardBg, BF.x, BF.y, BF.w, BF.h);

        // 선택 칸
        if (selected) {
          var sx = BX + selected.c * CELL, sy = BY + selected.r * CELL;
          ctx.save();
          ctx.strokeStyle = 'rgba(255,226,122,.95)';
          ctx.lineWidth = 2.6;
          rr(ctx, sx + 1.5, sy + 1.5, CELL - 3, CELL - 3, 10);
          ctx.stroke();
          ctx.restore();
        }

        // 키보드 커서 (PC 방향키 조작)
        if (state.kb && state.cursor) {
          var kx = BX + state.cursor.c * CELL, ky = BY + state.cursor.r * CELL;
          var pu = 0.5 + Math.sin(T * 6) * 0.3;
          ctx.save();
          ctx.strokeStyle = 'rgba(125,243,255,' + (0.45 + 0.45 * pu) + ')';
          ctx.lineWidth = 2.6;
          rr(ctx, kx + 2, ky + 2, CELL - 4, CELL - 4, 9);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,' + (0.6 + 0.4 * pu) + ')';
          ctx.lineWidth = 2.2;
          var L = 9;
          var corners = [[kx + 3, ky + 3, 1, 1], [kx + CELL - 3, ky + 3, -1, 1], [kx + 3, ky + CELL - 3, 1, -1], [kx + CELL - 3, ky + CELL - 3, -1, -1]];
          for (var ci = 0; ci < corners.length; ci++) {
            var cr = corners[ci];
            ctx.beginPath();
            ctx.moveTo(cr[0] + cr[2] * L, cr[1]);
            ctx.lineTo(cr[0], cr[1]);
            ctx.lineTo(cr[0], cr[1] + cr[3] * L);
            ctx.stroke();
          }
          ctx.restore();
        }

        // 보석
        for (var r = 0; r < ROWS; r++) {
          for (var c = 0; c < COLS; c++) {
            var cell = grid[r][c];
            if (!cell) continue;
            var cx = BX + c * CELL + CELL / 2;
            var cy = BY + r * CELL + CELL / 2 - (cell.fall || 0);
            var size = CELL - 6;
            if (cell.pop > 0) size *= 1 + cell.pop * 0.28;
            ctx.drawImage(gemSprites[cell.c], cx - size / 2, cy - size / 2, size, size);
            if (cell.sp) drawSpecial(cx, cy, cell.sp, T);
          }
        }

        // 마개 하이라이트 (보석 위에 그려 눈에 띄게)
        drawGateMarks();

        // 배출 통로 흐름
        var chx = BX + COLS * CELL + 4;
        if (scene.drain > 0.03) {
          ctx.save();
          ctx.globalAlpha = clamp(scene.drain * 1.4, 0, 0.95);
          ctx.strokeStyle = hazardColor(state.def);
          ctx.lineWidth = 4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          for (var yy = BY; yy <= BY + ROWS * CELL; yy += 5) {
            var xx2 = chx + 3 + Math.sin(yy * 0.2 + T * 10) * 1.4;
            if (yy === BY) ctx.moveTo(xx2, yy); else ctx.lineTo(xx2, yy);
          }
          ctx.stroke();
          ctx.restore();
        }

        // 파티클
        for (var i = 0; i < fx.length; i++) {
          var f = fx[i];
          var a = clamp(f.life / f.max, 0, 1);
          if (f.kind === 'ring') {
            ctx.save();
            ctx.globalAlpha = a * 0.8;
            ctx.strokeStyle = f.color;
            ctx.lineWidth = 2.6 * a + 0.6;
            ctx.beginPath();
            ctx.arc(f.x, f.y, f.r + (1 - a) * CELL * 0.75, 0, TAU);
            ctx.stroke();
            ctx.restore();
          } else if (f.kind === 'star') {
            ctx.save();
            ctx.globalAlpha = a;
            star(f.x, f.y, f.r * 1.8, f.color);
            ctx.restore();
          } else {
            ctx.save();
            ctx.globalAlpha = a;
            ctx.fillStyle = f.color;
            ctx.beginPath();
            ctx.arc(f.x, f.y, f.r * a + 0.6, 0, TAU);
            ctx.fill();
            ctx.restore();
          }
        }
      }

      /* ── 그리기: 하단 안내 ───────────────────── */
      function drawFooter() {
        ctx.save();
        font(ctx, 12.5, 900);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffe27a';
        ctx.fillText(state.stage + '단계 · ' + state.def.name, W / 2, 627);
        font(ctx, 10.5, 700);
        ctx.fillStyle = '#b9a8c4';
        ctx.fillText(state.def.hint, W / 2, 645);
        font(ctx, 9.8, 800);
        ctx.fillStyle = '#8f80a3';
        ctx.fillText('4개 매치 = 로켓 · 5개 매치 = 다이너마이트 · 교차 = 번개구슬', W / 2, 664);
        ctx.restore();
      }

      /* ── 파티클 갱신 ──────────────────────────── */
      function updateParticles(dt) {
        var i;
        for (i = fx.length - 1; i >= 0; i--) {
          var f = fx[i];
          f.life -= dt;
          if (f.life <= 0) { fx.splice(i, 1); continue; }
          if (f.kind !== 'ring') {
            f.x += f.vx * dt;
            f.y += f.vy * dt;
            f.vy += 620 * dt;
            f.vx *= 0.985;
          }
        }
        // 게이트 파편(씬)
        for (i = scene.parts.length - 1; i >= 0; i--) {
          var p = scene.parts[i];
          p.life -= dt;
          if (p.life <= 0) { scene.parts.splice(i, 1); continue; }
          p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 520 * dt;
        }
        // 낙하 자갈
        if (scene.drain > 0.04 || state.status === 'clear') {
          if (Math.random() < dt * 22) {
            scene.drops.push({
              x: rand(CH.bay0 + 12, CH.bay1 - 14), y: rand(CH.top + 8, CH.bayFloor - 30),
              vx: rand(-14, 24), vy: rand(50, 140), r: rand(1.6, 3.6), rot: rand(0, TAU), life: 1
            });
          }
        }
        for (i = scene.drops.length - 1; i >= 0; i--) {
          var d = scene.drops[i];
          d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 320 * dt; d.rot += dt * 3;
          d.life -= dt * 0.9;
          if (d.life <= 0 || d.y > CH.bayFloor) scene.drops.splice(i, 1);
        }
        // 용암 거품/불티
        if (state.def.hazard === 'lava' || state.def.hazard === 'both') {
          if (Math.random() < dt * 8) scene.bubbles.push({ x: rand(CH.bay0 + 8, CH.bay1 - 8), y: CH.bayFloor - 6, r: rand(1.5, 3.2), life: 1 });
          if (Math.random() < dt * 14) scene.embers.push({ x: rand(CH.bay0 + 6, CH.bay1 - 6), y: CH.bayFloor - 10, r: rand(1, 2.2), life: 1 });
        }
        for (i = scene.bubbles.length - 1; i >= 0; i--) {
          var b = scene.bubbles[i];
          b.y -= 26 * dt; b.life -= dt * 0.8;
          if (b.life <= 0) scene.bubbles.splice(i, 1);
        }
        for (i = scene.embers.length - 1; i >= 0; i--) {
          var e = scene.embers[i];
          e.y -= 46 * dt; e.life -= dt * 0.7;
          e.x += Math.sin(T * 2 + i) * 8 * dt;
          if (e.life <= 0) scene.embers.splice(i, 1);
        }
        // 보석 낙하/팝
        for (var r = 0; r < ROWS; r++) {
          for (var c = 0; c < COLS; c++) {
            var cell = grid[r][c];
            if (!cell) continue;
            if (cell.fall > 0) cell.fall = Math.max(0, cell.fall - 1400 * dt);
            if (cell.pop > 0) cell.pop = Math.max(0, cell.pop - 4.2 * dt);
          }
        }
      }

      /* ── 프레임 ──────────────────────────────── */
      function draw() {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
        var bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0d0917');
        bg.addColorStop(1, '#080510');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        drawHud();
        drawScene();
        drawBoard();
        drawFooter();
      }

      function frame(ts) {
        if (destroyed) return;
        var dt = Math.min(0.05, (ts - lastTs) / 1000 || 0);
        lastTs = ts;
        T += dt;

        if (timers.length) {
          var snapshotTimers = timers.slice();
          timers = [];
          for (var i = 0; i < snapshotTimers.length; i++) {
            var tm = snapshotTimers[i];
            tm.t -= dt;
            if (tm.t <= 0) tm.fn();
            else timers.push(tm);
          }
        }

        if (state) {
          state.progressShown = lerp(state.progressShown, state.progress, Math.min(1, dt * 4.5));
          scene.drain = lerp(scene.drain, scene.drainTarget, Math.min(1, dt * 2.6));
          if (state.status === 'clear') scene.drain = lerp(scene.drain, 1, Math.min(1, dt * 2));
          scene.wall = Math.max(scene.wall || 0, dangerLevel());
          scene.shake = Math.max(0, scene.shake - dt * 2.6);
          if (bannerDur > 0) {
            bannerT += dt;
            if (bannerT > bannerDur) hideBanner();
          }
          updateParticles(dt);
        }

        draw();
        rafId = window.requestAnimationFrame(frame);
      }

      /* ── 입력 ────────────────────────────────── */
      function pointFromEvent(ev) {
        var rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return null;
        return {
          x: (ev.clientX - rect.left) / rect.width * W,
          y: (ev.clientY - rect.top) / rect.height * H
        };
      }
      function cellFromPoint(p) {
        if (!p) return null;
        var c = Math.floor((p.x - BX) / CELL);
        var r = Math.floor((p.y - BY) / CELL);
        if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return null;
        return { r: r, c: c };
      }

      listen(canvas, 'pointerdown', function (ev) {
        if (!state || state.status !== 'playing' || busy) return;
        var p = pointFromEvent(ev);
        var cell = cellFromPoint(p);
        if (!cell) return;
        if (ev.cancelable) ev.preventDefault();
        state.kb = false;
        state.cursor.r = cell.r; state.cursor.c = cell.c;
        dragStart = { r: cell.r, c: cell.c, x: p.x, y: p.y };
        dragged = false;
        try { canvas.setPointerCapture(ev.pointerId); } catch (e) {}
      }, { passive: false });

      listen(canvas, 'pointermove', function (ev) {
        if (!dragStart || dragged) return;
        var p = pointFromEvent(ev);
        if (!p) return;
        var dx = p.x - dragStart.x, dy = p.y - dragStart.y;
        if (Math.sqrt(dx * dx + dy * dy) < CELL * 0.42) return;
        var tr = dragStart.r, tc = dragStart.c;
        if (Math.abs(dx) > Math.abs(dy)) tc += dx > 0 ? 1 : -1;
        else tr += dy > 0 ? 1 : -1;
        dragged = true;
        var from = dragStart;
        dragStart = null;
        selected = null;
        trySwap(from.r, from.c, tr, tc);
      }, { passive: true });

      listen(window, 'pointerup', function (ev) {
        if (!dragStart) { dragged = false; return; }
        var from = dragStart;
        dragStart = null;
        if (dragged) { dragged = false; return; }
        var p = pointFromEvent(ev);
        var cell = cellFromPoint(p) || { r: from.r, c: from.c };
        if (!state || state.status !== 'playing' || busy) return;
        state.cursor.r = cell.r; state.cursor.c = cell.c;
        if (selected && Math.abs(selected.r - cell.r) + Math.abs(selected.c - cell.c) === 1) {
          var s = selected;
          selected = null;
          trySwap(s.r, s.c, cell.r, cell.c);
        } else if (selected && selected.r === cell.r && selected.c === cell.c) {
          selected = null;
        } else {
          selected = { r: cell.r, c: cell.c };
        }
      }, { passive: true });

      listen(window, 'pointercancel', function () {
        dragStart = null; dragged = false;
      }, { passive: true });

      /* ── PC 키보드: 방향키 커서 이동 · Space/Enter 스왑 ─────── */
      function cursorMove(dr, dc) {
        if (!state || state.status !== 'playing') return false;
        state.kb = true;
        var nr = clamp(state.cursor.r + dr, 0, ROWS - 1);
        var nc = clamp(state.cursor.c + dc, 0, COLS - 1);
        if (nr === state.cursor.r && nc === state.cursor.c) return false;
        state.cursor.r = nr; state.cursor.c = nc;
        return true;
      }
      function cursorAction() {
        if (!state || busy || state.status !== 'playing') return false;
        state.kb = true;
        var cur = state.cursor;
        if (selected) {
          if (selected.r === cur.r && selected.c === cur.c) { selected = null; return true; }
          if (Math.abs(selected.r - cur.r) + Math.abs(selected.c - cur.c) === 1) {
            var s = selected;
            selected = null;
            return trySwap(s.r, s.c, cur.r, cur.c);
          }
        }
        selected = { r: cur.r, c: cur.c };
        return true;
      }
      listen(window, 'keydown', function (ev) {
        if (!state || state.status !== 'playing') return;
        if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
        var k = ev.key;
        if (k === 'ArrowLeft' || k === 'a' || k === 'A') { ev.preventDefault(); cursorMove(0, -1); }
        else if (k === 'ArrowRight' || k === 'd' || k === 'D') { ev.preventDefault(); cursorMove(0, 1); }
        else if (k === 'ArrowUp' || k === 'w' || k === 'W') { ev.preventDefault(); cursorMove(-1, 0); }
        else if (k === 'ArrowDown' || k === 's' || k === 'S') { ev.preventDefault(); cursorMove(1, 0); }
        else if (k === ' ' || k === 'Spacebar' || k === 'Enter') { ev.preventDefault(); cursorAction(); }
        else if (k === 'Escape') { selected = null; }
      }, { passive: false });

      /* ── 캔버스 크기 ─────────────────────────── */
      var dpr = 1;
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

      /* ── 시작 ────────────────────────────────── */
      startStage(1);
      resize();
      rafId = window.requestAnimationFrame(function (ts) { lastTs = ts; frame(ts); });

      /* ── 검증용 훅 (내부 QA) ─────────────────── */
      function snapshot() {
        var sp = [], r, c;
        for (r = 0; r < ROWS; r++) {
          for (c = 0; c < COLS; c++) {
            if (grid[r][c] && grid[r][c].sp) {
              sp.push({ r: r, c: c, sp: grid[r][c].sp, color: grid[r][c].c });
            }
          }
        }
        return {
          stage: state.stage,
          stageName: state.def.name,
          hazard: state.def.hazard,
          moves: state.moves,
          totalMoves: state.totalMoves,
          status: state.status,
          busy: busy,
          progress: state.progress,
          progressShown: Math.round(state.progressShown),
          opened: state.opened,
          gates: state.gates.map(function (g) {
            return { r: g.r, c: g.c, hp: g.hp, maxHp: g.maxHp, opened: !!g.opened };
          }),
          grid: grid.map(function (row) {
            return row.map(function (cell) { return cell ? cell.c : -1; });
          }),
          specials: sp,
          lastCleared: state.lastCleared,
          selected: selected ? { r: selected.r, c: selected.c } : null,
          cursor: state.cursor ? { r: state.cursor.r, c: state.cursor.c } : null,
          kb: !!state.kb,
          best: state.best,
          scene: {
            drain: +scene.drain.toFixed(3),
            drainTarget: +scene.drainTarget.toFixed(3),
            danger: +dangerLevel().toFixed(3),
            wall: +(scene.wall || 0).toFixed(3),
            particles: scene.parts.length + scene.drops.length
          },
          overlay: overlay.classList.contains('show'),
          banner: bannerEl.classList.contains('show') ? bannerEl.textContent : ''
        };
      }

      window.__rs = snapshot;
      window.__rsSwap = function (r1, c1, r2, c2) { return trySwap(r1 | 0, c1 | 0, r2 | 0, c2 | 0); };
      window.__rsSet = function (patch) {
        if (!state || !patch) return false;
        Object.keys(patch).forEach(function (k) {
          if (k === 'moves') state.moves = patch[k];
          else if (k === 'status') state.status = patch[k];
          else if (k === 'busy') busy = !!patch[k];
          else state[k] = patch[k];
        });
        return true;
      };
      window.__rsClear = function (r, c) {
        if (!state || busy || state.status !== 'playing') return false;
        r = r | 0; c = c | 0;
        if (!grid[r] || !grid[r][c]) return false;
        var seeds = {};
        seeds[r + ',' + c] = true;
        runSequence(seeds, {});
        return true;
      };
      window.__rsLoadGrid = function (rows) {
        if (!state || busy) return false;
        if (!rows || rows.length !== ROWS) return false;
        for (var r = 0; r < ROWS; r++) {
          if (!rows[r] || rows[r].length !== COLS) return false;
          for (var c = 0; c < COLS; c++) {
            var v = rows[r][c];
            if (v < 0 || v >= state.colors) return false;
            grid[r][c] = makeCell(v, null);
          }
        }
        return true;
      };
      window.__rsFindMove = function () {
        var m = findMove(grid);
        return m || null;
      };
      window.__rsCellRect = function (r, c) {
        var rect = canvas.getBoundingClientRect();
        var sx = rect.width / W, sy = rect.height / H;
        return {
          x: rect.left + (BX + c * CELL + CELL / 2) * sx,
          y: rect.top + (BY + r * CELL + CELL / 2) * sy,
          size: CELL * sx
        };
      };
      window.__rsRestart = function (n) { startStage(n || 1); return true; };
      window.__rsFast = function (on) { fastMode = !!on; return true; };
      window.__rsAutoMove = function () {
        if (!state || busy || state.status !== 'playing') return false;
        var m = findMove(grid);
        if (!m) return false;
        return trySwap(m.r1, m.c1, m.r2, m.c2);
      };
      window.__rsOpenAll = function () {
        if (!state || busy) return false;
        state.gates.forEach(function (g) {
          if (!g.opened) {
            g.hp = 1;
            state.turnHit = {};
            var padded = {};
            padded[g.r + ',' + g.c] = true;
            damageGates(padded);
          }
        });
        if (allGatesOpen() && state.status === 'playing') clearStage();
        return true;
      };

      return {
        destroy: function () {
          destroyed = true;
          if (rafId) window.cancelAnimationFrame(rafId);
          timers = [];
          try { if (ac) ac.abort(); } catch (e) {}
        }
      };
    }
  });
})();
