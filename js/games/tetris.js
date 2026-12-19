/* 동구 아케이드 — 게임 31: 🧱 동구 테트리스
   (표준 10×20 보드 · 7종 테트로미노 · 7-Bag · 고스트 · 홀드 · NEXT 3 · SRS 벽킥 · DAS/ARR · 콤보/B2B/레벨업) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };

  /* ── 상수 ─────────────────────────────────────────── */
  var COLS = 10, ROWS = 20, HIDDEN = 2, TROWS = ROWS + HIDDEN;
  var CELL = 30, W = COLS * CELL, H = ROWS * CELL; /* 300 × 600 */
  var LOCK_DELAY = 0.5, MAX_LOCK_RESETS = 15;
  var DAS = 0.16, ARR = 0.036, SOFT_INTERVAL = 0.03;
  var BEST_KEY = 'best_tetris', LINES_KEY = 'best_tetris_lines';
  var TYPES = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];

  var COLORS = {
    I: { light: '#a5f3fc', main: '#22d3ee', dark: '#0e7490' },
    O: { light: '#fef08a', main: '#facc15', dark: '#a16207' },
    T: { light: '#e9d5ff', main: '#a855f7', dark: '#6b21a8' },
    S: { light: '#bbf7d0', main: '#4ade80', dark: '#15803d' },
    Z: { light: '#fecdd3', main: '#f43f5e', dark: '#9f1239' },
    J: { light: '#bfdbfe', main: '#3b82f6', dark: '#1d4ed8' },
    L: { light: '#fed7aa', main: '#fb923c', dark: '#c2410c' }
  };

  /* ── 7종 테트로미노 기본형 (SRS) ───────────────────── */
  var BASE = {
    I: { n: 4, cells: [[0, 1], [1, 1], [2, 1], [3, 1]] },
    O: { n: 3, cells: [[1, 0], [2, 0], [1, 1], [2, 1]] },
    T: { n: 3, cells: [[1, 0], [0, 1], [1, 1], [2, 1]] },
    S: { n: 3, cells: [[1, 0], [2, 0], [0, 1], [1, 1]] },
    Z: { n: 3, cells: [[0, 0], [1, 0], [1, 1], [2, 1]] },
    J: { n: 3, cells: [[0, 0], [0, 1], [1, 1], [2, 1]] },
    L: { n: 3, cells: [[2, 0], [0, 1], [1, 1], [2, 1]] }
  };

  /* 4개 회전 상태 미리 계산 (시계 방향: (x,y) → (n-1-y, x)) */
  var ROT = {};
  TYPES.forEach(function (t) {
    var n = BASE[t].n;
    var cells = BASE[t].cells.map(function (c) { return [c[0], c[1]]; });
    var states = [];
    for (var r = 0; r < 4; r++) {
      states.push(cells.map(function (c) { return [c[0], c[1]]; }));
      if (t !== 'O') cells = cells.map(function (c) { return [n - 1 - c[1], c[0]]; });
    }
    ROT[t] = states;
  });

  /* ── SRS 벽 킥 테이블 (y+ = 아래쪽) ────────────────── */
  var KICKS_JLSTZ = {
    '01': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
    '10': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
    '12': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
    '21': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
    '23': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
    '32': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
    '30': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
    '03': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]]
  };
  var KICKS_I = {
    '01': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
    '10': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
    '12': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
    '21': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
    '23': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
    '32': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
    '30': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
    '03': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]]
  };

  /* ── 공용 그리기 헬퍼 ─────────────────────────────── */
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

  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  function rand(a, b) { return a + Math.random() * (b - a); }

  /* ── 전용 스타일 주입 ─────────────────────────────── */
  function injectStyle() {
    if (typeof document === 'undefined' || document.getElementById('tt-style')) return;
    var st = document.createElement('style');
    st.id = 'tt-style';
    st.textContent = [
      '.theme-tetris{background:radial-gradient(circle at 50% 30%, #4b3cff 0%, #1d1466 48%, #080c2c 100%)}',
      '.tt-root{width:100%;display:flex;flex-direction:column;align-items:center;gap:8px}',
      '.tt-side{display:contents}',
      '.tt-previews{order:-1;display:flex;gap:6px;width:100%;justify-content:center;align-items:stretch}',
      '.tt-box{background:linear-gradient(180deg,rgba(30,44,104,.92),rgba(10,16,44,.94));border:2px solid rgba(125,163,255,.42);border-radius:11px;padding:4px 6px 5px;display:flex;flex-direction:column;gap:2px;box-shadow:inset 0 1px 0 rgba(170,200,255,.18),0 3px 0 rgba(4,8,26,.6)}',
      '.tt-boxtitle{display:flex;align-items:center;justify-content:space-between;gap:6px;font-family:var(--mono,monospace);font-size:9.5px;font-weight:900;letter-spacing:.08em;color:#9fb7ff;line-height:1.2}',
      '.tt-boxtitle kbd{background:#eef1ff;border:1.5px solid #8f9dff;border-bottom-width:2px;color:#1c2258;border-radius:4px;padding:0 3px;font-size:8.5px;font-weight:800;font-family:var(--mono,monospace)}',
      '.tt-holdbox{flex:0 0 auto}',
      '.tt-nextbox{flex:1 1 auto;min-width:0}',
      '.tt-nextlist{display:flex;gap:3px;align-items:center;justify-content:space-between}',
      '.tt-mini{display:block;border-radius:7px;background:rgba(6,10,30,.78);border:1px solid rgba(120,150,255,.22)}',
      '.tt-holdcv{width:72px;height:auto;aspect-ratio:88/48}',
      '.tt-nextlist .tt-mini{flex:1 1 0;min-width:0;max-width:48px;width:auto;aspect-ratio:72/40}',
      '.tt-stage-wrap{order:0;box-sizing:border-box;position:relative;width:100%;max-width:300px;aspect-ratio:1/2;border-radius:14px;overflow:hidden;border:3px solid #2a3a68;background:#080d20;box-shadow:0 0 0 1px rgba(34,227,255,.4),0 0 24px rgba(34,227,255,.22),0 12px 28px rgba(0,0,0,.6),inset 0 0 0 2px #050814;touch-action:none}',
      '.tt-canvas{width:100%;height:100%;display:block;touch-action:none}',
      '.tt-stage-wrap.tt-danger{border-color:#ff5c7a;box-shadow:0 0 0 1px rgba(255,92,122,.6),0 0 26px rgba(255,92,122,.45),0 12px 28px rgba(0,0,0,.6);animation:ttDanger .7s ease-in-out infinite alternate}',
      '@keyframes ttDanger{from{filter:brightness(1)}to{filter:brightness(1.13)}}',
      '.tt-root .ac-banner{z-index:8;font-size:clamp(20px,4.4vw,34px);line-height:1.1}',
      '.tt-root .ac-banner small{display:block;margin-top:5px;font-size:.42em;letter-spacing:.02em;opacity:.95}',
      '.tt-root .ac-banner.tt-tetris{color:#fff3b0;text-shadow:0 0 22px rgba(255,200,61,.95),0 4px 0 rgba(80,30,0,.65),0 0 38px rgba(255,90,180,.55)}',
      '.tt-root .ac-banner.tt-combo{color:#a9ffdc;text-shadow:0 0 22px rgba(52,245,165,.9),0 4px 0 rgba(0,32,20,.55)}',
      '.tt-root .ac-banner.tt-level{color:#c8e4ff;text-shadow:0 0 20px rgba(80,170,255,.95),0 4px 0 rgba(0,20,70,.6)}',
      '.tt-root .result-overlay{padding:14px 12px}',
      '.tt-root .result-overlay h3{font-size:clamp(20px,3.2vw,26px);margin-bottom:5px}',
      '.tt-root .result-overlay p{font-size:12.5px;margin-bottom:9px;line-height:1.5}',
      '.tt-root .result-overlay .big{font-size:clamp(26px,5vw,34px);margin-bottom:6px}',
      '.tt-root .result-overlay .ov-actions{margin-top:4px}',
      '.tt-root .result-overlay .btn{min-height:44px;font-size:14px;font-weight:900;border-radius:12px;padding:8px 16px}',
      '.tt-ovstats{font-size:11.5px;font-weight:800;color:#c8d2ee;line-height:1.55;margin:2px 0 8px;word-break:keep-all}',
      '.tt-ovkeys{list-style:none;margin:2px 0 10px;padding:0;display:flex;flex-direction:column;gap:4px;font-size:10.5px;font-weight:700;color:#cfd9ff;line-height:1.5;text-align:left}',
      '.tt-ovkeys b{display:inline-block;font-family:var(--mono,monospace);font-size:9.5px;font-weight:900;background:#eef1ff;border:1.5px solid #8f9dff;border-bottom-width:2px;color:#1c2258;border-radius:4px;padding:0 4px;margin:0 1px}',
      '.tt-ovkeys[hidden]{display:none!important}',
      '.tt-pad{order:1;width:100%;max-width:300px;display:flex;flex-direction:column;gap:5px;align-items:stretch}',
      '.tt-status{min-height:16px;margin:0;text-align:center;font-size:11.5px;font-weight:800;color:#ffe27a;line-height:1.4;word-break:keep-all}',
      '.tt-controls{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}',
      '.tt-btn{min-height:46px;padding:4px 5px;border-radius:11px;font-size:13px;font-weight:900;line-height:1.15;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;white-space:normal}',
      '.tt-btn.tt-move{font-size:18px;min-height:50px}',
      '.tt-btn.tt-hard{background:linear-gradient(180deg,#ffe88f 0%,#ffc83d 48%,#ff9f1c 100%);color:#1c1226;border-color:#fff0c0;box-shadow:0 4px 0 #9a5600}',
      '.tt-btn.down{filter:brightness(1.08);transform:translateY(2px)}',
      '.tt-hint{margin:0;font-size:10.5px;line-height:1.55;color:#b9c8f2;text-align:center;word-break:keep-all}',
      '.tt-hint kbd{background:#eef1ff;border:1.5px solid #8f9dff;border-bottom-width:2.5px;color:#1c2258;border-radius:4px;padding:0 4px;font-family:var(--mono,monospace);font-size:9.5px;font-weight:800}',
      /* ── 모바일: 세로 배치 + 화면 높이에 맞춘 보드 ── */
      '@media (max-width:680px){',
      '  body.in-game .tt-root{gap:7px}',
      '  body.in-game .tt-stage-wrap{width:min(100%, max(190px, calc((100dvh - 365px) * .5)));max-width:320px}',
      '  body.in-game .tt-pad{max-width:min(100%, 330px)}',
      '  body.in-game .tt-hint{display:none}',
      '  body.in-game .tt-btn{min-height:46px}',
      '  body.in-game #game-view:has(.tt-root) .hud .pill{padding:3px 7px}',
      '  body.in-game #game-view:has(.tt-root) .hud .pill .val{font-size:15px}',
      '}',
      /* ── 넓은 화면: 게임판 왼쪽 · HOLD/NEXT·패드·조작안내 오른쪽(컴팩트 중앙 정렬) ── */
      '@media (min-width:860px){',
      '  body.in-game .tt-root{display:grid;grid-template-columns:minmax(0,400px) 248px;grid-template-rows:auto auto;justify-content:center;align-content:start;align-items:start;gap:8px 14px;width:100%;max-width:none;margin:0}',
      '  body.in-game .tt-side{display:flex;flex-direction:column;gap:6px;min-width:0;width:100%;grid-column:2;grid-row:1}',
      '  body.in-game .tt-stage-wrap{grid-column:1;grid-row:1;width:100%;max-width:min(100%, calc((100dvh - 300px) * .5));margin:0 auto}',
      '  body.in-game .tt-previews{flex-direction:column;align-items:stretch;gap:6px;max-width:none;width:100%}',
      '  body.in-game .tt-holdcv{width:116px;margin:0 auto}',
      '  body.in-game .tt-nextlist .tt-mini{max-width:none;width:auto;height:40px;flex:1 1 0}',
      '  body.in-game .tt-pad{max-width:none;width:100%}',
      '  body.in-game .tt-controls{gap:5px}',
      '  body.in-game .tt-btn{min-height:42px;font-size:11.5px;padding:4px 3px}',
      '  body.in-game .tt-btn.tt-move{min-height:44px;font-size:17px}',
      '  body.in-game .tt-status{font-size:11px}',
      '  body.in-game .tt-hint{display:none}',
      '  body.in-game .tt-root > #game-guide.one-line{grid-column:1 / -1;grid-row:2;max-width:none;width:100%;margin:0;padding:5px 10px;font-size:11px;justify-content:center;text-align:center}',
      '}',
      'body.game-zoomed .tt-root, #game-view:fullscreen .tt-root{display:grid;grid-template-columns:minmax(0,400px) 248px;grid-template-rows:auto auto;justify-content:center;align-content:start;align-items:start;gap:8px 14px;width:100%;max-width:none;margin:0}',
      'body.game-zoomed .tt-side, #game-view:fullscreen .tt-side{display:flex;flex-direction:column;gap:6px;min-width:0;width:100%;grid-column:2;grid-row:1}',
      'body.game-zoomed .tt-stage-wrap, #game-view:fullscreen .tt-stage-wrap{grid-column:1;grid-row:1;width:100%;max-width:min(100%, calc((100dvh - 190px) * .5));margin:0 auto}',
      'body.game-zoomed .tt-previews, #game-view:fullscreen .tt-previews{flex-direction:column;align-items:stretch;gap:6px;width:100%;max-width:none}',
      'body.game-zoomed .tt-pad, #game-view:fullscreen .tt-pad{max-width:none;width:100%}',
      'body.game-zoomed .tt-root > #game-guide.one-line, #game-view:fullscreen .tt-root > #game-guide.one-line{grid-column:1 / -1;grid-row:2;max-width:none;width:100%;margin:0;padding:5px 8px;font-size:10px;justify-content:center;text-align:center}',
      'body.game-zoomed .tt-hint, #game-view:fullscreen .tt-hint{display:none}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ── 블록 스프라이트 (광택·그라데이션·입체 그림자) ── */
  var SPRITE_CACHE = {};
  function paintBlock(g, s, c) {
    var pad = s * 0.045;
    var x = pad, y = pad, w = s - pad * 2, h = s - pad * 2, r = s * 0.17;
    rr(g, x, y, w, h, r);
    var grd = g.createLinearGradient(0, y, 0, y + h);
    grd.addColorStop(0, c.light); grd.addColorStop(0.46, c.main); grd.addColorStop(1, c.dark);
    g.fillStyle = grd; g.fill();
    g.save();
    rr(g, x, y, w, h, r); g.clip();
    var sh = g.createLinearGradient(0, y + h * 0.55, 0, y + h);
    sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.34)');
    g.fillStyle = sh; g.fillRect(x, y, w, h);
    var gl = g.createLinearGradient(0, y + h * 0.06, 0, y + h * 0.48);
    gl.addColorStop(0, 'rgba(255,255,255,.8)'); gl.addColorStop(1, 'rgba(255,255,255,.04)');
    rr(g, x + w * 0.1, y + h * 0.08, w * 0.8, h * 0.36, r * 0.62); g.fillStyle = gl; g.fill();
    g.restore();
    rr(g, x + s * 0.022, y + s * 0.022, w - s * 0.044, h - s * 0.044, r * 0.9);
    g.lineWidth = Math.max(0.8, s * 0.035); g.strokeStyle = 'rgba(255,255,255,.4)'; g.stroke();
    rr(g, x, y, w, h, r);
    g.lineWidth = Math.max(1, s * 0.05); g.strokeStyle = 'rgba(6,8,24,.62)'; g.stroke();
    g.beginPath(); g.arc(x + w * 0.27, y + h * 0.24, Math.max(0.8, s * 0.045), 0, Math.PI * 2);
    g.fillStyle = 'rgba(255,255,255,.85)'; g.fill();
  }
  function spriteFor(type) {
    if (SPRITE_CACHE[type]) return SPRITE_CACHE[type];
    var scale = 2, size = CELL;
    var cv = document.createElement('canvas');
    cv.width = size * scale; cv.height = size * scale;
    var g = cv.getContext('2d');
    g.scale(scale, scale);
    paintBlock(g, size, COLORS[type]);
    SPRITE_CACHE[type] = cv;
    return cv;
  }
  function drawBlockAt(g, x, y, s, type, opts) {
    opts = opts || {};
    var c = COLORS[type];
    if (opts.ghost) {
      g.save();
      g.globalAlpha = 0.26;
      rr(g, x + s * 0.07, y + s * 0.07, s * 0.86, s * 0.86, s * 0.16);
      g.fillStyle = c.main; g.fill();
      g.globalAlpha = 0.88;
      g.lineWidth = Math.max(1.2, s * 0.055);
      g.setLineDash([s * 0.2, s * 0.16]);
      g.strokeStyle = c.light; g.stroke();
      g.restore();
      return;
    }
    g.save();
    if (opts.dim) g.globalAlpha = 0.32;
    if (opts.glow) { g.shadowColor = c.main; g.shadowBlur = s * 0.34; }
    g.drawImage(spriteFor(type), x, y, s, s);
    g.restore();
  }

  /* ── 등록 ─────────────────────────────────────────── */
  Arcade.register({
    id: 'tetris',
    title: '동구 테트리스',
    emoji: '🧱',
    theme: 'tetris',
    tags: ['퍼즐', '클래식', '아케이드'],
    desc: '7-Bag 공정 블록과 고스트·홀드·NEXT 3로 즐기는 정통 테트리스! SRS 벽킥 회전, 콤보·백투백 보너스, 10줄마다 레벨 업으로 최고 점수에 도전하세요.',
    bestKey: 'best_tetris',
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    controls: '←→ 이동 · ↓ 소프트 드롭 · Space 하드 드롭 · ↑/X 시계 회전 · Z 반시계 회전 · C/Shift 홀드 · Esc 일시정지',
    mount: function (root) {
      injectStyle();
      return mountGame(root);
    }
  });

  function mountGame(root) {
    root.innerHTML =
      '<div class="game-shell">' +
        '<div class="game-head">' +
          '<div>' +
            '<h1>🧱 동구 테트리스</h1>' +
            '<p class="sub">7-Bag 공정 블록 · 고스트 · 홀드 · NEXT 3 · SRS 벽킥!</p>' +
          '</div>' +
          '<div class="hud">' +
            '<div class="pill hot"><span class="lbl">점수</span><span class="val" id="tt-score">0</span></div>' +
            '<div class="pill"><span class="lbl">줄</span><span class="val" id="tt-lines">0</span></div>' +
            '<div class="pill"><span class="lbl">레벨</span><span class="val" id="tt-level">1</span></div>' +
            '<div class="pill"><span class="lbl">최고</span><span class="val" id="tt-best">-</span></div>' +
          '</div>' +
        '</div>' +
        '<div class="tt-root">' +
          '<div class="tt-side">' +
            '<div class="tt-previews">' +
              '<div class="tt-box tt-holdbox">' +
                '<div class="tt-boxtitle"><span>HOLD</span><kbd>C</kbd></div>' +
                '<canvas class="tt-mini tt-holdcv" id="tt-holdcv" role="img" aria-label="홀드 블록"></canvas>' +
              '</div>' +
              '<div class="tt-box tt-nextbox">' +
                '<div class="tt-boxtitle"><span>NEXT</span><span>3</span></div>' +
                '<div class="tt-nextlist">' +
                  '<canvas class="tt-mini" id="tt-next0" role="img" aria-label="다음 블록 1"></canvas>' +
                  '<canvas class="tt-mini" id="tt-next1" role="img" aria-label="다음 블록 2"></canvas>' +
                  '<canvas class="tt-mini" id="tt-next2" role="img" aria-label="다음 블록 3"></canvas>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div class="tt-pad">' +
              '<div class="tt-status" id="tt-status">시작 버튼을 눌러 게임을 시작하세요</div>' +
              '<div class="tt-controls">' +
                '<button class="btn tt-btn tt-move" type="button" id="tt-left" aria-label="왼쪽 이동">◀</button>' +
                '<button class="btn tt-btn tt-move" type="button" id="tt-down" aria-label="소프트 드롭">▼</button>' +
                '<button class="btn tt-btn tt-move" type="button" id="tt-right" aria-label="오른쪽 이동">▶</button>' +
                '<button class="btn tt-btn" type="button" id="tt-rot" aria-label="시계 방향 회전">↻ 회전</button>' +
                '<button class="btn tt-btn tt-hard" type="button" id="tt-hard" aria-label="하드 드롭">⤓ 하드드롭</button>' +
                '<button class="btn tt-btn" type="button" id="tt-holdbtn" aria-label="홀드">HOLD</button>' +
              '</div>' +
              '<p class="tt-hint">PC: <kbd>←</kbd><kbd>→</kbd> 이동 · <kbd>↓</kbd> 소프트 드롭 · <kbd>Space</kbd> 하드 드롭 · <kbd>↑</kbd>/<kbd>X</kbd> 시계 회전 · <kbd>Z</kbd> 반시계 회전 · <kbd>C</kbd>/<kbd>Shift</kbd> 홀드 · <kbd>Esc</kbd> 일시정지</p>' +
            '</div>' +
          '</div>' +
          '<div class="tt-stage-wrap" id="tt-stage">' +
            '<canvas class="tt-canvas" id="tt-canvas" role="img" aria-label="동구 테트리스 게임 화면"></canvas>' +
            '<div class="ac-banner" id="tt-banner" aria-live="polite"></div>' +
            '<div class="result-overlay show" id="tt-overlay" role="dialog" aria-label="테트리스 시작">' +
              '<h3 id="tt-ovtitle">🧱 동구 테트리스</h3>' +
              '<p id="tt-ovsub">7-Bag 공정 블록 · 고스트 · 홀드 · NEXT 3</p>' +
              '<div class="big" id="tt-ovscore" hidden>0</div>' +
              '<div class="new-record" id="tt-newrec" hidden>🏆 새 기록!</div>' +
              '<div class="tt-ovstats" id="tt-ovstats"></div>' +
              '<ul class="tt-ovkeys" id="tt-ovkeys">' +
                '<li><b>← →</b> 이동 · <b>↓</b> 소프트 드롭 · <b>Space</b> 하드 드롭</li>' +
                '<li><b>↑ / X</b> 시계 회전 · <b>Z</b> 반시계 회전 · <b>C / Shift</b> 홀드</li>' +
                '<li><b>7-Bag</b> 공정 순서 · <b>고스트</b> 착지점 미리보기 · <b>Esc</b> 일시정지</li>' +
              '</ul>' +
              '<div class="ov-actions">' +
                '<button class="btn primary" type="button" id="tt-startbtn">▶ 시작하기</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    var $ = function (id) { return root.querySelector('#' + id); };
    var canvas = $('tt-canvas');
    var ctx = canvas.getContext('2d');
    var stageWrap = $('tt-stage');
    var bannerEl = $('tt-banner');
    var overlay = $('tt-overlay');
    var ovTitle = $('tt-ovtitle');
    var ovSub = $('tt-ovsub');
    var ovScore = $('tt-ovscore');
    var ovStats = $('tt-ovstats');
    var ovNewRec = $('tt-newrec');
    var ovKeys = $('tt-ovkeys');
    var startBtn = $('tt-startbtn');
    var scoreEl = $('tt-score');
    var linesEl = $('tt-lines');
    var levelEl = $('tt-level');
    var bestEl = $('tt-best');
    var statusEl = $('tt-status');
    var holdCv = $('tt-holdcv');
    var nextCvs = [$('tt-next0'), $('tt-next1'), $('tt-next2')];
    var leftBtn = $('tt-left'), downBtn = $('tt-down'), rightBtn = $('tt-right');
    var rotBtn = $('tt-rot'), hardBtn = $('tt-hard'), holdBtn = $('tt-holdbtn');

    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var HOLD_W = 88, HOLD_H = 48, NEXT_W = 72, NEXT_H = 40;
    function setupMini(cv, w, h) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      var g = cv.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      return g;
    }
    var holdCtx = setupMini(holdCv, HOLD_W, HOLD_H);
    var nextCtx = nextCvs.map(function (cv) { return setupMini(cv, NEXT_W, NEXT_H); });

    /* ── 게임 상태 ──────────────────────────────────── */
    var G = {
      state: 'ready',
      board: makeBoard(),
      cur: null,
      hold: null,
      canHold: true,
      queue: [],
      score: 0, lines: 0, level: 1, chain: 0, b2b: false,
      dropTimer: 0, lockTimer: 0, lockResets: 0, softTimer: 0,
      keys: { left: false, right: false, down: false },
      dasDir: 0, dasTimer: 0,
      particles: [], flashes: [], shakeT: 0, shakeMag: 0,
      bannerT: 0,
      best: null, bestLines: 0, startBest: null,
      time: 0,
      rafId: 0, lastTs: 0, destroyed: false
    };
    var ac = new AbortController();

    function makeBoard() {
      var b = [];
      for (var r = 0; r < TROWS; r++) {
        var row = [];
        for (var c = 0; c < COLS; c++) row.push(null);
        b.push(row);
      }
      return b;
    }
    function emptyRow() {
      var row = [];
      for (var c = 0; c < COLS; c++) row.push(null);
      return row;
    }
    function boardEmpty() {
      for (var r = 0; r < TROWS; r++) for (var c = 0; c < COLS; c++) if (G.board[r][c]) return false;
      return true;
    }

    /* ── 7-Bag 랜덤 ─────────────────────────────────── */
    function refill() {
      while (G.queue.length < 14) {
        var bag = TYPES.slice();
        for (var i = bag.length - 1; i > 0; i--) {
          var j = Math.floor(Math.random() * (i + 1));
          var tmp = bag[i]; bag[i] = bag[j]; bag[j] = tmp;
        }
        G.queue = G.queue.concat(bag);
      }
    }

    /* ── 충돌·회전·이동 ─────────────────────────────── */
    function canPlace(type, rot, px, py) {
      var cells = ROT[type][rot];
      for (var i = 0; i < cells.length; i++) {
        var gx = px + cells[i][0], gy = py + cells[i][1];
        if (gx < 0 || gx >= COLS || gy < 0 || gy >= TROWS) return false;
        if (G.board[gy][gx]) return false;
      }
      return true;
    }
    function ghostYOf(cur) {
      var gy = cur.y;
      while (canPlace(cur.type, cur.rot, cur.x, gy + 1)) gy++;
      return gy;
    }
    function grounded() {
      return !!(G.cur && !canPlace(G.cur.type, G.cur.rot, G.cur.x, G.cur.y + 1));
    }
    function onPieceMoved() {
      if (grounded() && G.lockResets < MAX_LOCK_RESETS) {
        G.lockTimer = 0;
        G.lockResets++;
      }
    }

    function tryMove(dx) {
      if (G.state !== 'playing' || !G.cur) return false;
      if (canPlace(G.cur.type, G.cur.rot, G.cur.x + dx, G.cur.y)) {
        G.cur.x += dx;
        onPieceMoved();
        SND.play('click');
        return true;
      }
      return false;
    }

    function tryRotate(dir) {
      if (G.state !== 'playing' || !G.cur) return false;
      var cur = G.cur;
      if (cur.type === 'O') return true;
      var from = cur.rot;
      var to = (from + (dir > 0 ? 1 : 3)) % 4;
      var table = cur.type === 'I' ? KICKS_I : KICKS_JLSTZ;
      var kicks = table['' + from + to] || [[0, 0]];
      for (var i = 0; i < kicks.length; i++) {
        var nx = cur.x + kicks[i][0], ny = cur.y + kicks[i][1];
        if (canPlace(cur.type, to, nx, ny)) {
          cur.rot = to; cur.x = nx; cur.y = ny;
          onPieceMoved();
          SND.play('select');
          return true;
        }
      }
      return false;
    }

    function stepDown(isSoft) {
      if (!G.cur) return false;
      if (canPlace(G.cur.type, G.cur.rot, G.cur.x, G.cur.y + 1)) {
        G.cur.y++;
        if (isSoft) addScore(1);
        G.lockTimer = 0; G.lockResets = 0;
        return true;
      }
      return false;
    }

    function hardDrop() {
      if (G.state !== 'playing' || !G.cur) return 0;
      var dist = 0;
      while (canPlace(G.cur.type, G.cur.rot, G.cur.x, G.cur.y + 1)) { G.cur.y++; dist++; }
      if (dist > 0) addScore(dist * 2);
      lockPiece(true, dist);
      return dist;
    }

    function doHold() {
      if (G.state !== 'playing' || !G.cur || !G.canHold) return false;
      var curType = G.cur.type;
      var held = G.hold;
      G.hold = curType;
      SND.play('swap');
      if (held) {
        G.cur = { type: held, rot: 0, x: 3, y: 1 };
        G.dropTimer = 0; G.lockTimer = 0; G.lockResets = 0; G.softTimer = 0;
        G.canHold = false;
        if (!canPlace(held, 0, G.cur.x, G.cur.y)) { gameOver(); return true; }
      } else {
        spawnNext();
        G.canHold = false;
      }
      drawMinis(); updateHoldBox(); syncStatus();
      return true;
    }

    function spawnNext() {
      refill();
      var type = G.queue.shift();
      refill();
      G.cur = { type: type, rot: 0, x: 3, y: 1 };
      G.canHold = true;
      G.dropTimer = 0; G.lockTimer = 0; G.lockResets = 0; G.softTimer = 0;
      if (!canPlace(type, 0, G.cur.x, G.cur.y)) {
        gameOver();
        return;
      }
      drawMinis(); updateHoldBox(); syncStatus();
    }

    /* ── 낙하 속도 (레벨업마다 빨라짐) ──────────────── */
    function dropInterval() {
      var lv = Math.max(1, G.level);
      return Math.max(0.03, Math.pow(0.8 - (lv - 1) * 0.007, lv - 1));
    }

    /* ── 줄 제거 · 점수 · 콤보 · B2B ─────────────────── */
    function lockPiece(isHard, dropDist) {
      var cur = G.cur;
      if (!cur) return;
      var cells = ROT[cur.type][cur.rot];
      var placed = [];
      for (var i = 0; i < cells.length; i++) {
        var gx = cur.x + cells[i][0], gy = cur.y + cells[i][1];
        if (gy >= 0 && gy < TROWS && gx >= 0 && gx < COLS) {
          G.board[gy][gx] = cur.type;
          placed.push({ x: gx, y: gy });
        }
      }
      if (isHard) {
        SND.play('drop'); SND.play('place');
        G.shakeT = 0.16; G.shakeMag = Math.min(5.5, 2 + (dropDist || 0) * 0.32);
        spawnLandingDust(placed, cur.type);
      } else {
        SND.play('place');
      }
      G.cur = null;

      var full = [];
      for (var r = 0; r < TROWS; r++) {
        var ok = true;
        for (var c = 0; c < COLS; c++) if (!G.board[r][c]) { ok = false; break; }
        if (ok) full.push(r);
      }
      if (full.length) resolveClear(full);
      else { G.chain = 0; }

      spawnNext();
      syncHud(); updateDanger();
    }

    function resolveClear(full) {
      var n = full.length;
      var lv = G.level;
      var base = n === 4 ? 800 : n === 3 ? 500 : n === 2 ? 300 : 100;
      var gain = base * lv;
      var isB2B = (n === 4 && G.b2b);
      if (isB2B) gain = Math.floor(gain * 1.5);
      G.chain += 1;
      if (G.chain >= 2) gain += 50 * (G.chain - 1) * lv;

      /* 플래시·파티클 (제거 전 색으로) */
      for (var fi = 0; fi < full.length; fi++) {
        var rr0 = full[fi];
        G.flashes.push({ row: rr0, t: 0, max: n === 4 ? 0.55 : 0.42, n: n });
        for (var cc = 0; cc < COLS; cc++) {
          var tp = G.board[rr0][cc] || 'I';
          spawnClearParticles(rr0, cc, tp, n === 4 ? 5 : 3);
        }
      }

      /* 보드에서 가득 찬 줄 제거 후 위에 빈 줄 추가 */
      var remaining = [];
      for (var r = 0; r < TROWS; r++) {
        var isFull = false;
        for (var k = 0; k < full.length; k++) if (full[k] === r) { isFull = true; break; }
        if (!isFull) remaining.push(G.board[r]);
      }
      while (remaining.length < TROWS) remaining.unshift(emptyRow());
      G.board = remaining;

      G.lines += n;
      if (G.lines > G.bestLines) {
        G.bestLines = G.lines;
        Arcade.storage.set(LINES_KEY, G.bestLines);
      }
      var newLevel = Math.floor(G.lines / 10) + 1;
      var leveled = newLevel > G.level;
      if (leveled) G.level = newLevel;

      G.b2b = (n === 4);
      var perfect = boardEmpty();
      if (perfect) gain += 1000 * lv;
      addScore(gain);

      /* 효과음 */
      if (n === 4) { SND.play('boom'); SND.play('fanfare'); }
      else if (n === 3) { SND.play('match3'); SND.play('clear'); }
      else if (n === 2) { SND.play('match2'); SND.play('clear'); }
      else { SND.play('clear'); }
      if (leveled) SND.play('upgrade');

      /* 배너 */
      var main = n === 4 ? '테트리스!' : n === 3 ? '트리플!' : n === 2 ? '더블!' : '싱글';
      var cls = n === 4 ? 'tt-tetris' : 'clear';
      var subs = [];
      if (isB2B) subs.push('B2B 백투백 ×1.5');
      if (G.chain >= 2) subs.push('콤보 ×' + G.chain + '!');
      if (perfect) subs.push('퍼펙트 클리어!');
      if (leveled) subs.push('⬆ 레벨 업! Lv.' + G.level);
      var html = main;
      for (var si = 0; si < subs.length; si++) html += '<small>' + subs[si] + '</small>';
      showBanner(html, cls, leveled ? 2.1 : (n === 4 ? 1.9 : 1.35), true);
    }

    /* ── 점수·기록 ──────────────────────────────────── */
    function loadBest() {
      var b = Arcade.storage.get(BEST_KEY, null);
      var bn = (b === null || b === undefined || b === '') ? NaN : Number(b);
      G.best = isFinite(bn) ? bn : null;
      var l = Arcade.storage.get(LINES_KEY, null);
      var ln = (l === null || l === undefined || l === '') ? 0 : Number(l);
      G.bestLines = isFinite(ln) ? Math.max(0, Math.floor(ln)) : 0;
    }
    function addScore(n) {
      if (!n || n <= 0) return;
      G.score += n;
      if (G.best === null || G.score > G.best) {
        G.best = G.score;
        Arcade.storage.set(BEST_KEY, G.best);
      }
      scoreEl.textContent = Arcade.fmtNumber(G.score);
      bestEl.textContent = G.best === null ? '-' : Arcade.fmtNumber(G.best);
    }

    /* ── 파티클·플래시·배너 ─────────────────────────── */
    function spawnClearParticles(row, col, type, count) {
      var c = COLORS[type] || COLORS.I;
      var cx = col * CELL + CELL / 2;
      var cy = (row - HIDDEN) * CELL + CELL / 2;
      if (cy < -CELL || cy > H + CELL) return;
      for (var i = 0; i < count; i++) {
        var life = rand(0.35, 0.72);
        var colPick = Math.random() < 0.3 ? '#ffffff' : (Math.random() < 0.5 ? c.light : c.main);
        G.particles.push({
          x: cx + rand(-CELL * 0.4, CELL * 0.4), y: cy + rand(-CELL * 0.4, CELL * 0.4),
          vx: rand(-130, 130), vy: rand(-270, -30),
          g: 680, life: life, max: life, size: rand(3, 6.5), color: colPick
        });
      }
    }
    function spawnLandingDust(placed, type) {
      var c = COLORS[type] || COLORS.I;
      /* 같은 열에서 가장 아래 칸만 먼지 발생 */
      var bottom = {};
      for (var i = 0; i < placed.length; i++) {
        var p = placed[i];
        if (!bottom[p.x] || p.y > bottom[p.x].y) bottom[p.x] = p;
      }
      Object.keys(bottom).forEach(function (k) {
        var p = bottom[k];
        var cx = p.x * CELL + CELL / 2;
        var cy = (p.y - HIDDEN + 1) * CELL;
        if (cy < 0) return;
        for (var j = 0; j < 3; j++) {
          var life = rand(0.22, 0.42);
          G.particles.push({
            x: cx + rand(-CELL * 0.35, CELL * 0.35), y: cy - 1,
            vx: rand(-95, 95), vy: rand(-95, -10),
            g: 190, life: life, max: life, size: rand(2, 4), color: Math.random() < 0.5 ? c.light : '#ffffff'
          });
        }
      });
    }
    function showBanner(html, cls, dur, isHtml) {
      if (isHtml) bannerEl.innerHTML = html; else bannerEl.textContent = html;
      bannerEl.className = 'ac-banner show' + (cls ? ' ' + cls : '');
      G.bannerT = dur || 1.3;
    }

    /* ── HUD·상태·미니 캔버스 ───────────────────────── */
    function syncHud() {
      scoreEl.textContent = Arcade.fmtNumber(G.score);
      linesEl.textContent = String(G.lines);
      levelEl.textContent = String(G.level);
      bestEl.textContent = G.best === null ? '-' : Arcade.fmtNumber(G.best);
      syncStatus();
    }
    function syncStatus() {
      if (G.state === 'ready') { statusEl.textContent = '시작 버튼을 눌러 게임을 시작하세요'; return; }
      if (G.state === 'over') { statusEl.textContent = 'GAME OVER · 다시 도전 버튼으로 재시작!'; return; }
      var parts = [];
      if (G.chain >= 2) parts.push('🔥 콤보 ×' + G.chain);
      if (G.b2b) parts.push('✨ B2B 준비!');
      if (!G.canHold) parts.push('HOLD 사용됨');
      if (!parts.length) {
        var toNext = 10 - (G.lines % 10);
        parts.push('다음 레벨까지 ' + toNext + '줄');
      }
      statusEl.textContent = parts.join(' · ');
    }
    function updateDanger() {
      var danger = false;
      if (G.state === 'playing') {
        for (var r = HIDDEN; r < HIDDEN + 3 && !danger; r++) {
          for (var c = 0; c < COLS; c++) if (G.board[r][c]) { danger = true; break; }
        }
      }
      stageWrap.classList.toggle('tt-danger', danger);
    }

    function drawMini(g, w, h, type, dim) {
      g.clearRect(0, 0, w, h);
      if (!type) {
        g.save();
        g.setLineDash([3, 3]);
        g.strokeStyle = 'rgba(150,175,255,.28)';
        g.lineWidth = 1.2;
        rr(g, 6, 6, w - 12, h - 12, 6);
        g.stroke();
        g.restore();
        return;
      }
      var cells = ROT[type][0];
      var minx = 99, maxx = -1, miny = 99, maxy = -1;
      for (var i = 0; i < cells.length; i++) {
        if (cells[i][0] < minx) minx = cells[i][0];
        if (cells[i][0] > maxx) maxx = cells[i][0];
        if (cells[i][1] < miny) miny = cells[i][1];
        if (cells[i][1] > maxy) maxy = cells[i][1];
      }
      var bw = maxx - minx + 1, bh = maxy - miny + 1;
      var s = Math.min((w - 12) / bw, (h - 8) / bh, 22);
      var ox = (w - bw * s) / 2, oy = (h - bh * s) / 2;
      for (var k = 0; k < cells.length; k++) {
        drawBlockAt(g, ox + (cells[k][0] - minx) * s, oy + (cells[k][1] - miny) * s, s, type, { dim: dim });
      }
    }
    function drawMinis() {
      refill();
      for (var i = 0; i < 3; i++) drawMini(nextCtx[i], NEXT_W, NEXT_H, G.queue[i] || null, false);
    }
    function updateHoldBox() {
      drawMini(holdCtx, HOLD_W, HOLD_H, G.hold, G.state === 'playing' && !G.canHold);
    }

    /* ── 게임 시작·종료 ─────────────────────────────── */
    function clearInput() {
      G.keys.left = false; G.keys.right = false; G.keys.down = false;
      G.dasDir = 0; G.dasTimer = 0; G.softTimer = 0;
      [leftBtn, rightBtn, downBtn].forEach(function (b) { b.classList.remove('down'); });
    }

    function startGame() {
      G.state = 'playing';
      G.board = makeBoard();
      G.cur = null; G.hold = null; G.canHold = true;
      G.score = 0; G.lines = 0; G.level = 1; G.chain = 0; G.b2b = false;
      G.dropTimer = 0; G.lockTimer = 0; G.lockResets = 0; G.softTimer = 0;
      G.particles.length = 0; G.flashes.length = 0;
      G.shakeT = 0; G.shakeMag = 0; G.bannerT = 0;
      clearInput();
      bannerEl.classList.remove('show');
      bannerEl.innerHTML = '';
      loadBest();
      G.startBest = G.best;
      overlay.classList.remove('show');
      if (document.activeElement && document.activeElement.blur) { try { document.activeElement.blur(); } catch (e) {} }
      SND.play('start');
      refill();
      spawnNext();
      syncHud(); drawMinis(); updateHoldBox(); updateDanger();
    }

    function gameOver() {
      G.state = 'over';
      clearInput();
      SND.play('gameover');
      var isNew = (G.startBest === null || G.score > G.startBest) && G.score > 0;
      if (G.best === null || G.score > G.best) { G.best = G.score; Arcade.storage.set(BEST_KEY, G.best); }
      if (G.lines > G.bestLines) { G.bestLines = G.lines; Arcade.storage.set(LINES_KEY, G.bestLines); }
      syncHud();
      ovTitle.textContent = 'GAME OVER';
      ovSub.textContent = '블록이 위까지 쌓였어요! 다시 도전해 보세요.';
      ovScore.hidden = false;
      ovScore.textContent = Arcade.fmtNumber(G.score) + '점';
      ovStats.textContent = '줄 ' + G.lines + ' · 레벨 ' + G.level + ' · 최고 ' + (G.best === null ? '-' : Arcade.fmtNumber(G.best)) + '점 / 최다 ' + G.bestLines + '줄';
      ovNewRec.hidden = !isNew;
      ovKeys.hidden = true;
      startBtn.textContent = '↻ 다시 도전';
      overlay.classList.add('show');
      updateDanger();
      drawMinis(); updateHoldBox(); syncStatus();
    }

    /* ── 업데이트 ───────────────────────────────────── */
    function updateFx(dt) {
      if (G.bannerT > 0) {
        G.bannerT -= dt;
        if (G.bannerT <= 0) bannerEl.classList.remove('show');
      }
      if (G.shakeT > 0) G.shakeT = Math.max(0, G.shakeT - dt);
      for (var i = G.flashes.length - 1; i >= 0; i--) {
        var f = G.flashes[i];
        f.t += dt;
        if (f.t >= f.max) G.flashes.splice(i, 1);
      }
      for (var j = G.particles.length - 1; j >= 0; j--) {
        var p = G.particles[j];
        p.life -= dt;
        if (p.life <= 0) { G.particles.splice(j, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g || 600) * dt;
      }
    }

    function update(dt) {
      if (G.state !== 'playing') return;
      /* DAS / ARR 수평 자동 반복 */
      if (G.dasDir !== 0) {
        G.dasTimer -= dt;
        var guardH = 0;
        while (G.dasTimer <= 0 && guardH++ < 12) {
          if (tryMove(G.dasDir)) G.dasTimer += ARR;
          else { G.dasTimer = 0; break; }
        }
      }
      /* 소프트 드롭 (↓ 홀드) */
      if (G.keys.down) {
        G.softTimer += dt;
        var guardS = 0;
        while (G.softTimer >= SOFT_INTERVAL && guardS++ < 30) {
          G.softTimer -= SOFT_INTERVAL;
          if (!stepDown(true)) { G.softTimer = 0; break; }
        }
      } else {
        G.softTimer = 0;
      }
      /* 중력 낙하 */
      var iv = dropInterval();
      G.dropTimer += dt;
      var guardG = 0;
      while (G.dropTimer >= iv && guardG++ < 40) {
        G.dropTimer -= iv;
        if (!stepDown(false)) { G.dropTimer = 0; break; }
      }
      /* 락 딜레이 */
      if (G.cur && grounded()) {
        G.lockTimer += dt;
        if (G.lockTimer >= LOCK_DELAY) lockPiece(false, 0);
      } else {
        G.lockTimer = 0;
      }
      updateFx(dt);
    }

    /* ── 렌더 ───────────────────────────────────────── */
    function render() {
      ctx.save();
      /* 배경 */
      var bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#0c1434'); bg.addColorStop(0.55, '#0a1028'); bg.addColorStop(1, '#070a18');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      /* 옅은 그리드 */
      ctx.strokeStyle = 'rgba(120,160,255,.075)'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (var gx = 1; gx < COLS; gx++) { ctx.moveTo(gx * CELL + 0.5, 0); ctx.lineTo(gx * CELL + 0.5, H); }
      for (var gy = 1; gy < ROWS; gy++) { ctx.moveTo(0, gy * CELL + 0.5); ctx.lineTo(W, gy * CELL + 0.5); }
      ctx.stroke();
      /* 좌우 은은한 네온 글로우 */
      var lgL = ctx.createLinearGradient(0, 0, 26, 0);
      lgL.addColorStop(0, 'rgba(80,120,255,.16)'); lgL.addColorStop(1, 'rgba(80,120,255,0)');
      ctx.fillStyle = lgL; ctx.fillRect(0, 0, 26, H);
      var lgR = ctx.createLinearGradient(W, 0, W - 26, 0);
      lgR.addColorStop(0, 'rgba(255,90,200,.13)'); lgR.addColorStop(1, 'rgba(255,90,200,0)');
      ctx.fillStyle = lgR; ctx.fillRect(W - 26, 0, 26, H);

      /* 화면 흔들림 (하드 드롭) */
      if (G.shakeT > 0) {
        var k = G.shakeT / 0.16;
        ctx.translate((Math.random() * 2 - 1) * G.shakeMag * k, (Math.random() * 2 - 1) * G.shakeMag * k);
      }

      /* 고정 블록 */
      for (var r = HIDDEN; r < TROWS; r++) {
        for (var c = 0; c < COLS; c++) {
          var t = G.board[r][c];
          if (t) drawBlockAt(ctx, c * CELL, (r - HIDDEN) * CELL, CELL, t, {});
        }
      }

      /* 고스트 + 현재 블록 */
      if (G.cur && G.state !== 'over') {
        var cur = G.cur, cells = ROT[cur.type][cur.rot];
        var gy = ghostYOf(cur);
        if (gy !== cur.y) {
          for (var gi = 0; gi < cells.length; gi++) {
            var gr = gy + cells[gi][1];
            if (gr < HIDDEN) continue;
            drawBlockAt(ctx, (cur.x + cells[gi][0]) * CELL, (gr - HIDDEN) * CELL, CELL, cur.type, { ghost: true });
          }
        }
        for (var ci = 0; ci < cells.length; ci++) {
          var cr = cur.y + cells[ci][1];
          if (cr < HIDDEN) continue;
          drawBlockAt(ctx, (cur.x + cells[ci][0]) * CELL, (cr - HIDDEN) * CELL, CELL, cur.type, { glow: true });
        }
      }

      /* 줄 제거 라인 플래시 */
      for (var fi = 0; fi < G.flashes.length; fi++) {
        var f = G.flashes[fi];
        var p = Math.min(1, f.t / f.max);
        var yy = (f.row - HIDDEN) * CELL;
        var a = (1 - p) * 0.95;
        var expand = p * 7;
        ctx.fillStyle = 'rgba(125,243,255,' + (a * 0.34).toFixed(3) + ')';
        ctx.fillRect(0, yy - expand, W, CELL + expand * 2);
        var fg = ctx.createLinearGradient(0, yy - expand, 0, yy + CELL + expand);
        fg.addColorStop(0, 'rgba(255,255,255,0)');
        fg.addColorStop(0.5, 'rgba(255,255,255,' + (a * 0.95).toFixed(3) + ')');
        fg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = fg;
        ctx.fillRect(0, yy - expand, W, CELL + expand * 2);
        if (f.n === 4) {
          ctx.fillStyle = 'rgba(255,220,110,' + (a * 0.35).toFixed(3) + ')';
          ctx.fillRect(0, yy - expand - 3, W, CELL + expand * 2 + 6);
        }
      }

      /* 파티클 */
      for (var pi = 0; pi < G.particles.length; pi++) {
        var pt = G.particles[pi];
        ctx.globalAlpha = Math.max(0, Math.min(1, pt.life / pt.max));
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    /* ── 메인 루프 ──────────────────────────────────── */
    function frame(ts) {
      if (G.destroyed) return;
      if (!G.lastTs) G.lastTs = ts;
      var dt = Math.min(0.05, (ts - G.lastTs) / 1000);
      G.lastTs = ts;
      G.time += dt;
      if (G.state === 'playing') update(dt); else updateFx(dt);
      render();
      G.rafId = window.requestAnimationFrame(frame);
    }

    /* ── 입력 (키보드) ──────────────────────────────── */
    function pressHorizontal(dir) {
      if (G.state !== 'playing') return;
      G.dasDir = dir;
      G.dasTimer = DAS;
      if (dir < 0) G.keys.left = true; else G.keys.right = true;
      tryMove(dir);
    }
    function releaseHorizontal(dir) {
      if (dir < 0) {
        G.keys.left = false;
        if (G.dasDir === -1) { G.dasDir = G.keys.right ? 1 : 0; if (G.dasDir) G.dasTimer = DAS; }
      } else {
        G.keys.right = false;
        if (G.dasDir === 1) { G.dasDir = G.keys.left ? -1 : 0; if (G.dasDir) G.dasTimer = DAS; }
      }
    }

    function onKeyDown(e) {
      var k = e.key;
      if (k === 'Escape') return;
      if (G.state === 'ready') {
        if (k === 'Enter' || k === ' ' || k === 'Spacebar') { e.preventDefault(); if (!e.repeat) startGame(); }
        return;
      }
      if (G.state === 'over') {
        if (k === 'Enter' || k === ' ' || k === 'Spacebar') { e.preventDefault(); if (!e.repeat) startGame(); }
        return;
      }
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') { e.preventDefault(); if (!e.repeat) pressHorizontal(-1); }
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') { e.preventDefault(); if (!e.repeat) pressHorizontal(1); }
      else if (k === 'ArrowDown' || k === 's' || k === 'S') { e.preventDefault(); if (!e.repeat) G.keys.down = true; }
      else if (k === 'ArrowUp' || k === 'x' || k === 'X') { e.preventDefault(); if (!e.repeat) tryRotate(1); }
      else if (k === 'z' || k === 'Z') { e.preventDefault(); if (!e.repeat) tryRotate(-1); }
      else if (k === ' ' || k === 'Spacebar') { e.preventDefault(); if (!e.repeat) hardDrop(); }
      else if (k === 'c' || k === 'C' || k === 'Shift') { e.preventDefault(); if (!e.repeat) doHold(); }
    }
    function onKeyUp(e) {
      var k = e.key;
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') releaseHorizontal(-1);
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') releaseHorizontal(1);
      else if (k === 'ArrowDown' || k === 's' || k === 'S') G.keys.down = false;
    }

    window.addEventListener('keydown', onKeyDown, { signal: ac.signal });
    window.addEventListener('keyup', onKeyUp, { signal: ac.signal });
    window.addEventListener('blur', clearInput, { signal: ac.signal });
    document.addEventListener('visibilitychange', function () { if (document.hidden) clearInput(); }, { signal: ac.signal });

    /* 일시정지 중에는 키가 묶여 있지 않도록 주기적으로 입력 초기화 */
    var watchdog = window.setInterval(function () {
      if (Arcade.isPaused && Arcade.isPaused()) clearInput();
    }, 80);

    /* ── 터치 버튼 ──────────────────────────────────── */
    function holdPress(btn, onDown, onUp) {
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
    }
    holdPress(leftBtn, function () { pressHorizontal(-1); }, function () { releaseHorizontal(-1); });
    holdPress(rightBtn, function () { pressHorizontal(1); }, function () { releaseHorizontal(1); });
    holdPress(downBtn, function () { if (G.state === 'playing') G.keys.down = true; }, function () { G.keys.down = false; });
    holdPress(rotBtn, function () { tryRotate(1); });
    holdPress(hardBtn, function () { hardDrop(); });
    holdPress(holdBtn, function () { doHold(); });

    startBtn.addEventListener('click', function () { startGame(); startBtn.blur(); }, { signal: ac.signal });

    /* ── 준비 화면 ──────────────────────────────────── */
    loadBest();
    refill();
    syncHud();
    drawMinis();
    updateHoldBox();
    G.rafId = window.requestAnimationFrame(frame);

    /* ── 테스트 훅 ──────────────────────────────────── */
    var hook = window.__TT__ = {
      state: function () {
        refill();
        var cur = G.cur;
        var gh = null;
        if (cur) gh = ghostYOf(cur);
        return {
          state: G.state, score: G.score, lines: G.lines, level: G.level,
          chain: G.chain, b2b: G.b2b, combo: G.chain,
          hold: G.hold, canHold: G.canHold, holdUsed: !G.canHold,
          next: G.queue.slice(0, 3),
          queue: G.queue.slice(0, 28),
          board: G.board.slice(HIDDEN).map(function (row) { return row.map(function (v) { return v || 0; }); }),
          boardAll: G.board.map(function (row) { return row.map(function (v) { return v || 0; }); }),
          cur: cur ? {
            type: cur.type, rot: cur.rot, x: cur.x, y: cur.y,
            cells: ROT[cur.type][cur.rot].map(function (c) { return [cur.x + c[0], cur.y + c[1]]; })
          } : null,
          ghostY: gh,
          dropInterval: dropInterval(),
          lockTimer: G.lockTimer,
          lockResets: G.lockResets,
          particles: G.particles.length,
          flashes: G.flashes.length,
          banner: bannerEl.textContent,
          best: G.best, bestLines: G.bestLines,
          overlay: overlay.classList.contains('show'),
          overlayTitle: ovTitle.textContent,
          paused: !!(Arcade.isPaused && Arcade.isPaused()),
          danger: stageWrap.classList.contains('tt-danger')
        };
      },
      start: startGame,
      setBoard: function (rows) {
        var nb = makeBoard();
        for (var i = 0; i < ROWS; i++) {
          var row = rows[i] || '';
          for (var c = 0; c < COLS; c++) {
            var ch = typeof row === 'string' ? row.charAt(c) : row[c];
            if (ch && ch !== '.' && ch !== '0' && ch !== ' ') nb[HIDDEN + i][c] = String(ch).toUpperCase();
          }
        }
        G.board = nb;
        G.cur = null;
        if (G.state === 'ready') { G.state = 'playing'; }
        overlay.classList.remove('show');
        syncHud(); drawMinis(); updateHoldBox(); updateDanger();
      },
      setCurrent: function (type, x, y, rot) {
        G.cur = { type: type, rot: rot || 0, x: x == null ? 3 : x, y: y == null ? 1 : y };
        G.canHold = true; G.dropTimer = 0; G.lockTimer = 0; G.lockResets = 0;
        overlay.classList.remove('show');
        if (G.state !== 'playing') G.state = 'playing';
        syncStatus();
      },
      setNext: function (arr) { G.queue = arr.slice(); refill(); drawMinis(); },
      setHold: function (t) { G.hold = t || null; G.canHold = true; updateHoldBox(); syncStatus(); },
      setScore: function (n) { G.score = Math.max(0, Number(n) || 0); syncHud(); },
      setLines: function (n) { G.lines = Math.max(0, Math.floor(Number(n) || 0)); G.level = Math.floor(G.lines / 10) + 1; syncHud(); },
      resetStats: function (o) {
        o = o || {};
        G.score = 0; G.lines = 0; G.level = 1; G.chain = 0; G.b2b = false;
        if (o.lines != null) { G.lines = Math.max(0, Math.floor(Number(o.lines) || 0)); G.level = Math.floor(G.lines / 10) + 1; }
        G.particles.length = 0; G.flashes.length = 0;
        syncHud();
      },
      drawNext: function () { refill(); var t = G.queue.shift(); refill(); drawMinis(); return t; },
      hold: doHold,
      rotateCW: function () { return tryRotate(1); },
      rotateCCW: function () { return tryRotate(-1); },
      hardDrop: hardDrop,
      move: tryMove,
      softStep: function () { return stepDown(true); },
      clearInput: clearInput,
      tick: function (dt) { if (G.state === 'playing') update(dt || 0.016); else updateFx(dt || 0.016); render(); },
      render: render
    };

    return {
      destroy: function () {
        G.destroyed = true;
        if (G.rafId) window.cancelAnimationFrame(G.rafId);
        window.clearInterval(watchdog);
        try { ac.abort(); } catch (e) {}
        if (window.__TT__ === hook) { try { delete window.__TT__; } catch (e2) {} }
      }
    };
  }
})();
