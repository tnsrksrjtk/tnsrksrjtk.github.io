/* 동구 아케이드 — 게임 22: ⚾ 동구 홈런 더비
   타자 홈런 더비 · 투수의 마구(직구·커브·슬라이더·포크볼·체인지업) 읽기 · 코스 조준 · 풀스윙 홈런
   - 투수가 와인드업 후 구종마다 실밥 회전 방향과 휘어짐/낙차가 다른 공을 던진다
   - 마우스·터치·방향키로 스트라이크 존 안 스윗스팟 원(배트 높이·코스)을 움직이고,
     클릭·Space·풀스윙 버튼으로 타이밍에 맞춰 풀스윙
   - 스윗스팟 중심 + 정확한 타이밍 = 홈런!! (비거리 연출 · 관중석 불꽃놀이)
     약간 빗맞으면 2루타·안타·파울·땅볼, 헛스윙·지켜본 스트라이크는 아웃
   - 10구 / 3아웃 안에 스테이지 목표 홈런을 넘으면 클리어 · 콤보 배율 보너스 */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };

  var W = 900, H = 560;
  var TAU = Math.PI * 2;
  var BEST_KEY = 'best_homerun';
  var BALLS_PER_STAGE = 10;
  var MAX_OUTS = 3;

  /* ── 구장 좌표 ─────────────────────────────────────────── */
  var WALL_Y = 186, WALL_B = 202;
  var ZONE = { x0: 368, x1: 532, y0: 322, y1: 504 };
  var ZCX = 450, ZCY = 413;
  var PLATE = { x: 450, y: 514 };
  var RELEASE = { x: 450, y: 258 };
  var MITT = { x: 464, y: 535 };
  var RET_R = 26;            // 스윗스팟 원 반지름
  var CONTACT_D = 64;        // 스윗스팟 중심과 공 중심의 최대 타격 거리
  var CONTACT_MS = 210;      // 타이밍 최대 오차(ms)

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function easeOut(k) { k = clamp(k, 0, 1); return 1 - Math.pow(1 - k, 3); }
  function qb(a, c, b, t) { var u = 1 - t; return u * u * a + 2 * u * t * c + t * t * b; }
  function fmtMult(m) { return 'x' + (Math.round(m * 100) / 100); }
  function rr(c, x, y, w, h, r) {
    var q = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + q, y);
    c.arcTo(x + w, y, x + w, y + h, q);
    c.arcTo(x + w, y + h, x, y + h, q);
    c.arcTo(x, y + h, x, y, q);
    c.arcTo(x, y, x + w, y, q);
    c.closePath();
  }

  var MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  var SANS = '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';

  /* ── 구종 (실밥 회전 방향 spinAng · 회전 속도 · 휘어짐/낙차) ─────────
     spinAng: drawSeams에서 실밥이 흘러가는 화면 방향(회전한 프레임의 +y)
       0     = 아래로 (톱스핀)
       PI    = 위로   (백스핀)
       -PI/2 = 오른쪽으로
       +0.85 = 왼쪽 아래로
     breakX/breakY: 타자 앞(플레이트)에서 늦게 꺾이는 양(px, +x 오른쪽 · +y 아래) */
  var PITCH_ORDER = ['fastball', 'curve', 'slider', 'fork', 'changeup'];
  var PITCHES = {
    fastball: { id: 'fastball', name: '직구', color: '#ff5f6d', kmh: [147, 155], breakX: 0, breakY: -10, pow: 2.3, spinAng: Math.PI, spinSpd: 2.6, seamGap: 1.12,
      seam: '백스핀 · 실밥이 위로', desc: '빠르고 곧게! 살짝 떠오르는 듯한 포심' },
    curve: { id: 'curve', name: '커브', color: '#5aa9ff', kmh: [120, 130], breakX: -6, breakY: 56, pow: 2.5, spinAng: 0, spinSpd: 2.1, seamGap: 1.0,
      seam: '톱스핀 · 실밥이 아래로', desc: '높게 오다가 아래로 크게 휘며 떨어져요' },
    slider: { id: 'slider', name: '슬라이더', color: '#ffb23d', kmh: [132, 141], breakX: 44, breakY: 12, pow: 2.4, spinAng: -Math.PI / 2, spinSpd: 2.8, seamGap: 0.9,
      seam: '가로 회전 · 실밥이 오른쪽으로', desc: '빠르게 오른쪽으로 미끄러지며 떨어져요' },
    fork: { id: 'fork', name: '포크볼', color: '#c48bff', kmh: [129, 138], breakX: -2, breakY: 68, pow: 3.1, spinAng: 0, spinSpd: 3.6, seamGap: 0.66,
      seam: '빠른 톱스핀 · 홈 앞에서 뚝', desc: '직구처럼 오다가 홈 앞에서 뚝 떨어져요' },
    changeup: { id: 'changeup', name: '체인지업', color: '#56d98a', kmh: [124, 134], breakX: -22, breakY: 24, pow: 2.2, spinAng: 0.85, spinSpd: 1.3, seamGap: 1.38,
      seam: '느린 회전 · 왼쪽 아래로', desc: '느려서 타이밍을 뺏고 왼쪽으로 흐르며 떨어져요' }
  };

  /* 스테이지별 목표 홈런 = 스테이지 번호, 볼 10개 · 아웃 3개, 스테이지가 오를수록 빠르고 변화가 커진다 */
  function stageCfg(n) {
    var pool;
    if (n <= 1) pool = ['fastball', 'fastball', 'changeup'];
    else if (n === 2) pool = ['fastball', 'fastball', 'changeup', 'curve'];
    else if (n === 3) pool = ['fastball', 'fastball', 'changeup', 'curve', 'slider'];
    else pool = ['fastball', 'fastball', 'changeup', 'curve', 'slider', 'slider', 'fork'];
    return { goal: n, balls: BALLS_PER_STAGE, outs: MAX_OUTS, pool: pool };
  }

  /* ── 타격 판정 ─────────────────────────────────────────────
     errMs: 스윙한 순간과 공이 플레이트를 통과하는 순간의 차(ms, +면 늦음)
     d: 스윗스팟 중심 ↔ 공 중심 거리(px) */
  function judgeSwing(errMs, d) {
    var absErr = Math.abs(errMs);
    if (d > CONTACT_D || absErr > CONTACT_MS) {
      return { kind: 'miss', contact: false, errMs: errMs, d: d };
    }
    var tScore = clamp(1 - absErr / 260, 0, 1);
    var pScore = clamp(1 - d / CONTACT_D, 0, 1);
    var q = tScore * 0.5 + pScore * 0.5;
    var perfect = (d <= 15 && absErr <= 65);
    if (perfect || q >= 0.78) {
      var dist = Math.round(clamp(118 + 28 * ((q - 0.78) / 0.20), 116, 148) + rand(-3, 3));
      if (perfect) dist = Math.max(dist, 132);
      return { kind: 'hr', contact: true, grade: perfect ? 'PERFECT' : 'GREAT', dist: clamp(dist, 112, 152), q: q, errMs: errMs, d: d };
    }
    if (q >= 0.64) return { kind: 'double', contact: true, grade: 'GOOD', q: q, errMs: errMs, d: d };
    if (q >= 0.50) return { kind: 'single', contact: true, grade: 'OK', q: q, errMs: errMs, d: d };
    if (q >= 0.34) {
      var foul = (absErr > 120) || (errMs < -90);
      return { kind: foul ? 'foul' : 'ground', contact: true, grade: 'WEAK', q: q, errMs: errMs, d: d };
    }
    return { kind: 'foul', contact: true, grade: 'MISS-HIT', q: q, errMs: errMs, d: d };
  }

  function hitBase(kind, dist) {
    if (kind === 'hr') return 1000 + Math.max(0, dist - 100) * 10;
    if (kind === 'double') return 520;
    if (kind === 'single') return 260;
    return 0;
  }
  /* 연속 안타 콤보 배율: 1연속 x1.0 → 2연속 x1.25 → … → 9연속 이상 x3.0 */
  function comboMult(count) { return Math.min(1 + Math.max(0, count - 1) * 0.25, 3); }

  /* ── 공 스프라이트 (실밥 회전 포함) ─────────────────────── */
  function ballSprite(c, x, y, r, def, phase) {
    c.save();
    c.beginPath(); c.arc(x, y, r, 0, TAU);
    var g = c.createRadialGradient(x - r * 0.35, y - r * 0.38, r * 0.12, x, y, r * 1.02);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.72, '#f7f5ee'); g.addColorStop(1, '#c9c2b0');
    c.fillStyle = g; c.fill();
    c.lineWidth = Math.max(1, r * 0.09); c.strokeStyle = 'rgba(18,24,60,.5)'; c.stroke();
    if (r < 4) { c.restore(); return; }
    /* 실밥: 회전 방향(def.spinAng)으로 흘러가는 붉은 실밥 */
    c.save();
    c.beginPath(); c.arc(x, y, r * 0.97, 0, TAU); c.clip();
    var ang = def ? def.spinAng : 0;
    c.translate(x, y); c.rotate(ang);
    c.strokeStyle = '#d62d40'; c.lineCap = 'round'; c.lineWidth = Math.max(1.1, r * 0.13);
    var spacing = r * 0.94 * (def && def.seamGap ? def.seamGap : 1);
    var off = ((phase * spacing) % spacing + spacing) % spacing;
    for (var yy = -r * 1.35 + off - spacing; yy < r * 1.4; yy += spacing) {
      c.beginPath();
      c.moveTo(-r * 1.05, yy);
      c.quadraticCurveTo(0, yy + r * 0.30, r * 1.05, yy);
      c.stroke();
      c.beginPath();
      c.moveTo(-r * 1.05, yy + spacing * 0.5);
      c.quadraticCurveTo(0, yy + spacing * 0.5 - r * 0.30, r * 1.05, yy + spacing * 0.5);
      c.stroke();
      if (r > 9) {
        c.strokeStyle = 'rgba(255,255,255,.42)'; c.lineWidth = Math.max(0.8, r * 0.05);
        c.beginPath(); c.moveTo(-r * 1.05, yy - 1.6); c.quadraticCurveTo(0, yy + r * 0.30 - 1.6, r * 1.05, yy - 1.6); c.stroke();
        c.strokeStyle = '#d62d40'; c.lineWidth = Math.max(1.1, r * 0.13);
      }
    }
    c.restore();
    /* 하이라이트 */
    c.beginPath(); c.ellipse(x - r * 0.34, y - r * 0.4, r * 0.26, r * 0.16, -0.6, 0, TAU);
    c.fillStyle = 'rgba(255,255,255,.75)'; c.fill();
    c.restore();
  }

  /* ── 관중 (미리 고정 배치) ─────────────────────────────── */
  var CROWD = (function () {
    var cols = ['#ffffff', '#ffe27a', '#ff7a8a', '#7cc4ea', '#c9a6ff', '#8fe5c0', '#ffb46b', '#e8ecff'];
    var arr = [], seed = 20261219;
    function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
    for (var row = 0; row < 7; row++) {
      var y = 76 + row * 15.5;
      var step = 13.5 + row * 0.9;
      for (var x = 6 + (row % 2) * 6; x < W - 4; x += step) {
        arr.push({ x: x + (rnd() - 0.5) * 5, y: y + (rnd() - 0.5) * 4 + row * 0.5, r: 2.5 + rnd() * 1.1, c: cols[Math.floor(rnd() * cols.length)], ph: rnd() * TAU });
      }
    }
    return arr;
  })();

  /* ── 스타일 (게임 전용 CSS 주입) ─────────────────────────── */
  var CSS = [
    '.theme-homerun{background:radial-gradient(circle at 50% 42%, #fff3c2 0%, #ffb13d 40%, #c2410c 100%)}',
    '.hr-root{width:100%;display:flex;flex-direction:column;align-items:center;gap:12px}',
    '.hr-stage-wrap{position:relative;width:100%;max-width:900px;aspect-ratio:900/560;border-radius:14px;overflow:hidden;border:4px solid #0c1240;box-shadow:0 0 0 2px rgba(140,170,255,.35),0 16px 32px rgba(0,0,0,.45);background:#070b16;touch-action:none}',
    '.hr-canvas{width:100%;height:100%;display:block;touch-action:none;cursor:crosshair;user-select:none;-webkit-user-select:none}',
    '.hr-stage-wrap .result-overlay{border-radius:12px}',
    '.hr-banner{position:absolute;left:0;right:0;top:15%;z-index:7;text-align:center;pointer-events:none;padding:0 8px;opacity:0;transition:opacity .14s ease}',
    '.hr-banner.show{opacity:1}',
    '.hr-banner .b1{display:block;font-family:var(--mono);font-weight:900;font-size:clamp(22px,4.2vw,40px);letter-spacing:.04em;line-height:1.15;color:#fff;text-shadow:0 0 18px rgba(34,227,255,.8),0 4px 0 rgba(8,12,40,.6)}',
    '.hr-banner .b2{display:inline-block;margin-top:5px;font-weight:900;font-size:clamp(12.5px,2.2vw,18px);line-height:1.3;color:#ffe27a;background:rgba(8,12,40,.78);border:2px solid rgba(255,226,122,.5);border-radius:999px;padding:3px 12px}',
    '.hr-banner.hit .b1{color:#d6ffe9;text-shadow:0 0 18px rgba(52,245,165,.85),0 4px 0 rgba(0,30,20,.55)}',
    '.hr-banner.hr .b1{color:#fff8c9;font-size:clamp(30px,6.4vw,60px);text-shadow:0 0 26px rgba(255,150,40,.95),0 0 55px rgba(255,60,90,.75),0 5px 0 rgba(70,12,0,.7);animation:hrPop .46s cubic-bezier(.2,1.7,.4,1)}',
    '.hr-banner.hr .b2{color:#fff;border-color:#ffb13d;background:linear-gradient(180deg,#ff9f1c,#e8365d)}',
    '.hr-banner.clear .b1{color:#a9ffdc;text-shadow:0 0 22px rgba(52,245,165,.9),0 4px 0 rgba(0,32,20,.55)}',
    '.hr-banner.miss .b1{color:#ffd7de;text-shadow:0 0 18px rgba(255,60,90,.8),0 4px 0 rgba(40,0,8,.6)}',
    '@keyframes hrPop{0%{transform:scale(.35);opacity:0}60%{transform:scale(1.14);opacity:1}100%{transform:scale(1)}}',
    '.hr-controls{width:100%;max-width:900px;display:flex;flex-direction:column;gap:8px;align-items:stretch}',
    '.hr-pitchbox{display:flex;flex-direction:column;gap:6px;background:rgba(255,255,255,.07);border:2px solid rgba(140,170,255,.32);border-radius:12px;padding:8px 10px}',
    '.hr-pitchhead{display:flex;align-items:center;gap:10px}',
    '.hr-hintball{width:52px;height:52px;flex:0 0 auto;border-radius:50%;background:#0c1240;box-shadow:0 0 0 2px rgba(160,190,255,.4),inset 0 0 12px rgba(0,0,0,.6)}',
    '.hr-pmeta{min-width:0;display:flex;flex-direction:column;line-height:1.25}',
    '.hr-plbl{font-size:10px;font-weight:800;letter-spacing:.06em;color:#9fb0e6;font-family:var(--mono)}',
    '.hr-pname{font-size:20px;font-weight:900;color:#ffe27a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.hr-pdesc{font-size:11.5px;font-weight:700;color:#c9d4ff;line-height:1.4}',
    '.hr-goalrow{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11.5px;font-weight:800;color:#b9c6f2}',
    '.hr-goalrow b{font-family:var(--mono);font-size:13px;color:#fff;white-space:nowrap}',
    '.hr-swing{min-height:54px;font-size:17px;font-weight:900;border-radius:999px;letter-spacing:.01em}',
    '.hr-swing .kbd{background:rgba(20,20,40,.22);border-color:rgba(30,20,0,.35);color:#2a1c00;font-size:11px}',
    '.hr-swing.ready{box-shadow:0 0 0 3px rgba(255,226,122,.75),0 4px 0 #9a5600,inset 0 1px 0 rgba(255,255,255,.6)}',
    '.hr-newbtn{min-height:44px;font-size:13px;border-radius:999px}',
    '.hr-legend{width:100%;max-width:900px;display:flex;flex-direction:column;gap:4px;background:rgba(9,15,45,.55);border:2px solid rgba(140,170,255,.3);border-radius:14px;padding:8px 10px;box-shadow:inset 0 1px 0 rgba(160,200,255,.16)}',
    '.hr-legend h4{margin:0 0 2px;font-size:12px;font-weight:900;color:#ffe27a;display:flex;align-items:center;justify-content:space-between;gap:6px}',
    '.hr-legend h4 small{font-size:9.5px;font-weight:800;color:#9fb0e6}',
    '.hr-legrow{display:flex;align-items:center;gap:7px;padding:3px 5px;border-radius:8px;border:1.5px solid transparent;background:rgba(255,255,255,.05);transition:background .12s ease,border-color .12s ease}',
    '.hr-legrow.on{background:rgba(255,226,122,.17);border-color:rgba(255,226,122,.65)}',
    '.hr-legseam{width:26px;height:26px;flex:0 0 auto;display:block;border-radius:50%}',
    '.hr-legrow b{flex:0 0 auto;min-width:54px;font-size:12px;font-weight:900;color:#fff;white-space:nowrap}',
    '.hr-legrow span{min-width:0;font-size:10.5px;font-weight:700;line-height:1.3;color:#c3cef5}',
    '.hr-hint{margin:0;font-size:12.5px;color:#d5defa;text-align:center;line-height:1.7;max-width:900px}',
    '.hr-hint b{color:#ffe27a}',
    '@media (max-width:859px){',
    '.hr-root{gap:8px}',
    '.hr-pname{font-size:17px}',
    '.hr-swing{min-height:52px;font-size:16px}',
    '.hr-legend{padding:7px 8px}',
    '.hr-legrow span{font-size:10px}',
    '.hr-banner{top:11%}',
    '}',
    '@media (min-width:860px){',
    'body.in-game #game-view:has(.hr-root){--game-w:calc((100dvh - 190px) * 1.6071 + clamp(250px,22vw,340px) + 14px)}',
    'body.in-game .hr-root{display:grid;grid-template-columns:minmax(0,1fr) clamp(250px,22vw,340px);grid-template-rows:auto auto auto auto auto auto;align-content:start;align-items:start;gap:9px 14px;width:100%;max-width:none;margin:0}',
    'body.in-game .hr-stage-wrap{grid-column:1;grid-row:1 / span 8;margin:0 auto;max-width:min(100%,calc((100dvh - 190px) * 1.6071))}',
    'body.in-game .hr-controls{grid-column:2;grid-row:1;max-width:none;width:100%;background:rgba(9,15,45,.55);border:2px solid rgba(140,170,255,.3);border-radius:14px;padding:9px 10px;box-shadow:inset 0 1px 0 rgba(160,200,255,.16);gap:7px}',
    'body.in-game .hr-legend{grid-column:2;grid-row:2;max-width:none;width:100%}',
    'body.in-game .hr-hint{grid-column:2;grid-row:3;max-width:none;width:100%;text-align:left;font-size:11.5px;line-height:1.55;background:rgba(255,255,255,.06);border:1px dashed rgba(160,190,255,.4);border-radius:12px;padding:7px 10px;margin:0}',
    'body.in-game .hr-root > #game-guide.one-line{grid-column:2;grid-row:4;max-width:none;width:100%;margin:0;padding:7px 10px;background:rgba(9,15,45,.55);border:1.5px dashed rgba(160,190,255,.42);border-radius:12px;box-shadow:none;color:#dbe4ff;font-size:11.5px;font-weight:800;line-height:1.5;display:flex;align-items:center;justify-content:flex-start;text-align:left;gap:6px}',
    'body.in-game .hr-pitchbox{padding:7px 8px}',
    '}',
    '#game-view:fullscreen .hr-stage-wrap,body.game-zoomed .hr-stage-wrap{max-width:min(100%,max(230px,calc((100dvh - 190px) * 1.6071)))}',
    '@media (max-width:859px) and (orientation:landscape){',
    '#game-view:fullscreen .hr-stage-wrap,body.game-zoomed .hr-stage-wrap{max-width:min(100%,max(220px,calc((100dvh - 150px) * 1.6071)))}',
    '}'
  ].join('');

  function ensureStyle() {
    if (typeof document === 'undefined' || document.getElementById('hr-style')) return;
    var s = document.createElement('style');
    s.id = 'hr-style';
    s.textContent = CSS;
    document.head.appendChild(s);
  }
  ensureStyle();

  /* ════════════════════════════════════════════════════════ */
  Arcade.register({
    id: 'homerun',
    title: '동구 홈런 더비',
    emoji: '⚾',
    theme: 'homerun',
    tags: ['스포츠', '타격', '타이밍'],
    desc: '직구·커브·슬라이더·포크볼·체인지업을 실밥 회전으로 읽고, 스윗스팟에 맞춰 풀스윙! 10구·3아웃 안에 목표 홈런을 넘겨라!',
    bestKey: BEST_KEY,
    formatBest: function (v) { return v === null || v === undefined ? '-' : Arcade.fmtNumber(v) + '점'; },
    controls: '마우스·터치·←→↑↓로 스윗스팟 조준 · 클릭·Space·풀스윙 버튼으로 타격',

    mount: function (root) {
      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>⚾ 동구 홈런 더비</h1>' +
              '<p class="sub">마구를 읽고 스윗스팟에 맞춰 풀스윙! 외야 담장을 넘겨 홈런을 터뜨려라!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">점수</span><span class="val" id="hr-score">0</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="hr-best">-</span></div>' +
              '<div class="pill"><span class="lbl">스테이지</span><span class="val" id="hr-stage">1</span></div>' +
              '<div class="pill"><span class="lbl">남은 볼</span><span class="val" id="hr-balls">10</span></div>' +
              '<div class="pill"><span class="lbl">아웃</span><span class="val" id="hr-outs">0/3</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="hr-root">' +
            '<div class="hr-stage-wrap">' +
              '<canvas class="hr-canvas" id="hr-canvas" width="900" height="560" role="img" aria-label="동구 홈런 더비 게임 화면 — 투수가 던진 공을 스윗스팟으로 겨냥해 풀스윙"></canvas>' +
              '<div class="hr-banner" id="hr-banner" aria-live="polite"></div>' +
              '<div class="result-overlay" id="hr-overlay" role="dialog" aria-label="게임 결과">' +
                '<h3 id="hr-ovtitle">게임 종료!</h3>' +
                '<p id="hr-ovsub"></p>' +
                '<div class="big" id="hr-ovscore">0점</div>' +
                '<div class="new-record" id="hr-newrec" hidden>🏆 신기록!</div>' +
                '<div class="ov-actions"><button class="btn primary" type="button" id="hr-retry">다시 도전</button></div>' +
              '</div>' +
            '</div>' +
            '<div class="hr-controls">' +
              '<div class="hr-pitchbox">' +
                '<div class="hr-pitchhead">' +
                  '<canvas class="hr-hintball" id="hr-hintball" width="104" height="104" aria-hidden="true"></canvas>' +
                  '<div class="hr-pmeta">' +
                    '<span class="hr-plbl">이번 공 · 구종</span>' +
                    '<b class="hr-pname" id="hr-pname">준비 중…</b>' +
                    '<small class="hr-pdesc" id="hr-pdesc">투수가 와인드업을 시작합니다</small>' +
                  '</div>' +
                '</div>' +
                '<div class="hr-goalrow"><span>🎯 스테이지 목표</span><b id="hr-goal">홈런 0 / 1</b></div>' +
                '<div class="hr-goalrow"><span>🔥 콤보 배율</span><b id="hr-combo">0연속 · 기본 x1</b></div>' +
              '</div>' +
              '<button class="btn primary hr-swing" type="button" id="hr-swing">⚾ 풀스윙! <span class="kbd">Space</span></button>' +
              '<button class="btn hr-newbtn" type="button" id="hr-new">🔄 처음부터 다시</button>' +
            '</div>' +
            '<div class="hr-legend" id="hr-legend" aria-label="구종 안내">' +
              '<h4>구종 읽기 <small>실밥 회전 방향으로 구질을 읽어요</small></h4>' +
            '</div>' +
            '<p class="hr-hint">🖱️ 마우스·터치·<span class="kbd">←→↑↓</span>로 <b>스윗스팟 원</b>을 움직여 공이 들어올 코스를 겨냥하고, 공이 원에 들어오는 순간 <b>클릭·<span class="kbd">Space</span></b>로 풀스윙! · 연속 안타로 <b>콤보 배율 UP</b> · <b>10구 / 3아웃</b> 안에 스테이지 목표 홈런을 넘기세요!</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var canvas = $('hr-canvas');
      var ctx = canvas.getContext('2d');
      var scoreEl = $('hr-score');
      var bestEl = $('hr-best');
      var stageEl = $('hr-stage');
      var ballsEl = $('hr-balls');
      var outsEl = $('hr-outs');
      var goalEl = $('hr-goal');
      var comboEl = $('hr-combo');
      var pNameEl = $('hr-pname');
      var pDescEl = $('hr-pdesc');
      var bannerEl = $('hr-banner');
      var overlay = $('hr-overlay');
      var ovTitle = $('hr-ovtitle');
      var ovSub = $('hr-ovsub');
      var ovScore = $('hr-ovscore');
      var newRecEl = $('hr-newrec');
      var retryBtn = $('hr-retry');
      var swingBtn = $('hr-swing');
      var newBtn = $('hr-new');
      var legendEl = $('hr-legend');
      var hintCv = $('hr-hintball');
      var hintCtx = hintCv.getContext('2d');

      var dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var HD = 2;
      hintCv.width = 52 * HD; hintCv.height = 52 * HD;
      hintCtx.setTransform(HD, 0, 0, HD, 0, 0);

      /* ── 구종 도감 (오른쪽 패널) ── */
      var legendRows = {};
      PITCH_ORDER.forEach(function (id) {
        var def = PITCHES[id];
        var row = document.createElement('div');
        row.className = 'hr-legrow';
        row.setAttribute('data-pitch', id);
        var cv = document.createElement('canvas');
        cv.className = 'hr-legseam';
        cv.width = 26 * HD; cv.height = 26 * HD;
        var cc = cv.getContext('2d');
        cc.setTransform(HD, 0, 0, HD, 0, 0);
        var bn = document.createElement('b');
        bn.textContent = def.name;
        bn.style.color = def.color;
        var sp = document.createElement('span');
        sp.textContent = def.seam + ' · ' + def.desc;
        row.appendChild(cv); row.appendChild(bn); row.appendChild(sp);
        legendEl.appendChild(row);
        legendRows[id] = { row: row, ctx: cc, def: def };
      });

      /* ── 상태 ─────────────────────────────────────────── */
      var storedBest = Arcade.storage.get(BEST_KEY, null);
      var best = (storedBest === null || storedBest === undefined) ? null : Number(storedBest) || 0;
      var bestBefore = best || 0;

      var phase = 'ready';         // ready | windup | flight | result | stagebreak | over
      var phaseT = 0;
      var time = 0;
      var stage = 1, score = 0, combo = 0, bestCombo = 0;
      var stageHr = 0, totalHr = 0, totalHits = 0;
      var ballsLeft = BALLS_PER_STAGE, outs = 0, pitchesStage = 0;
      var windupDur = 0.8;
      var pitch = null;
      var result = null;
      var reticle = { x: ZCX, y: ZCY };
      var swing = { active: false, t: 0 };
      var hitBall = null;
      var popups = [];
      var parts = [];
      var fireworks = [];
      var crowdJumpT = 0;
      var shake = 0;
      var flash = 0;
      var lastTs = 0;
      var raf = 0;
      var destroyed = false;
      var ac = new AbortController();

      /* ── HUD · 패널 ───────────────────────────────────── */
      function updateHud() {
        scoreEl.textContent = Arcade.fmtNumber(score);
        bestEl.textContent = (best === null || best === undefined) ? '-' : Arcade.fmtNumber(best);
        stageEl.textContent = String(stage);
        ballsEl.textContent = String(Math.max(0, ballsLeft));
        outsEl.textContent = outs + '/' + MAX_OUTS;
        outsEl.classList.toggle('low', outs >= MAX_OUTS - 1);
        goalEl.textContent = '홈런 ' + stageHr + ' / ' + stageCfg(stage).goal;
        var nextMult = comboMult(combo + 1);
        comboEl.textContent = combo + '연속 · ' + (combo > 0 ? '다음 ' + fmtMult(nextMult) : '기본 x1');
        swingBtn.classList.toggle('ready', phase === 'flight' && !!pitch && !pitch.swung);
      }

      function setPitchPanel(p) {
        if (p) {
          pNameEl.textContent = p.def.name;
          pNameEl.style.color = p.def.color;
          pDescEl.textContent = p.kmh + 'km/h · ' + p.def.desc;
        } else {
          pNameEl.textContent = '준비 중…';
          pNameEl.style.color = '';
          pDescEl.textContent = '투수가 와인드업을 시작합니다';
        }
        for (var id in legendRows) {
          legendRows[id].row.classList.toggle('on', !!(p && p.def.id === id));
        }
      }

      /* ── 배너 ─────────────────────────────────────────── */
      function showBanner(html, cls) {
        bannerEl.innerHTML = html;
        bannerEl.className = 'hr-banner show' + (cls ? ' ' + cls : '');
      }
      function hideBanner() {
        bannerEl.className = 'hr-banner';
        bannerEl.innerHTML = '';
      }

      /* ── 피치 생성 ────────────────────────────────────── */
      function makePitch() {
        var cfg = stageCfg(stage);
        var id = cfg.pool[Math.floor(Math.random() * cfg.pool.length)];
        var def = PITCHES[id];
        var kmh = Math.round(rand(def.kmh[0], def.kmh[1]) + (stage - 1) * 1.2);
        var T = Math.max(0.46, (0.92 - (kmh - 120) * 0.0072) * Math.pow(0.945, stage - 1));
        var bm = 1 + (stage - 1) * 0.10;
        var B = { x: def.breakX * bm * rand(0.9, 1.1), y: def.breakY * bm * rand(0.9, 1.1) };
        var P;
        var inZone = Math.random() < 0.86;
        if (inZone) {
          var bx0 = ZONE.x0 + 26, bx1 = ZONE.x1 - 26, by0 = ZONE.y0 + 28, by1 = ZONE.y1 - 28;
          var mx = (bx0 + bx1) / 2, my = (by0 + by1) / 2;
          if (id === 'fastball') P = { x: rand(bx0, bx1), y: rand(by0, my + 8) };
          else if (id === 'curve') P = { x: rand(bx0, bx1), y: rand(my - 6, by1) };
          else if (id === 'slider') P = { x: rand(mx + 4, bx1), y: rand(by0 + 10, by1) };
          else if (id === 'fork') P = { x: rand(bx0 + 8, bx1 - 8), y: rand(my, by1) };
          else P = { x: rand(bx0, mx), y: rand(by0 + 12, by1) };
        } else {
          var side = Math.floor(Math.random() * 3);
          if (side === 0) P = { x: ZONE.x0 - rand(8, 22), y: rand(ZONE.y0 + 30, ZONE.y1 - 30) };
          else if (side === 1) P = { x: ZONE.x1 + rand(8, 22), y: rand(ZONE.y0 + 30, ZONE.y1 - 30) };
          else P = { x: rand(ZONE.x0 + 36, ZONE.x1 - 36), y: ZONE.y1 + rand(10, 22) };
        }
        return { def: def, kmh: kmh, T: T, B: B, P: P, inZone: inZone, flightT: 0, swung: false, hit: false, spinPhase: Math.random() * 6 };
      }

      function pitchPos(p, ft) {
        var t = clamp(ft / p.T, 0, 1);
        var A = Math.pow(t, 1.35);
        var F = Math.pow(t, p.def.pow || 2.5);
        var x = RELEASE.x + (p.P.x - RELEASE.x - p.B.x) * A + p.B.x * F;
        var y = RELEASE.y + (p.P.y - RELEASE.y - p.B.y) * A + p.B.y * F;
        var r = 4.5 + 17.5 * Math.pow(t, 1.9);
        return { x: x, y: y, r: r, t: t };
      }
      function pitchDrawPos(p, ft) {
        if (ft <= p.T) return pitchPos(p, ft);
        var k = clamp((ft - p.T) / 0.12, 0, 1);
        return { x: lerp(p.P.x, MITT.x, k), y: lerp(p.P.y, MITT.y, k), r: 22 + 4 * k, t: 1 };
      }

      /* ── 게임 진행 ────────────────────────────────────── */
      function startGame() {
        overlay.classList.remove('show');
        hideBanner();
        score = 0; combo = 0; bestCombo = 0; totalHr = 0; totalHits = 0; stage = 1;
        bestBefore = (best === null || best === undefined) ? 0 : best;
        result = null; hitBall = null; pitch = null; swing.active = false; swing.t = 0;
        popups.length = 0; parts.length = 0; fireworks.length = 0;
        crowdJumpT = 0; shake = 0; flash = 0;
        reticle.x = ZCX; reticle.y = ZCY;
        startStage(1);
      }

      function startStage(n) {
        stage = n; stageHr = 0; outs = 0; ballsLeft = BALLS_PER_STAGE; pitchesStage = 0;
        phase = 'ready'; phaseT = 0;
        result = null; hitBall = null; pitch = null;
        hideBanner();
        updateHud();
        setPitchPanel(null);
        showBanner('<span class="b1">PLAY BALL!</span><span class="b2">스테이지 ' + n + ' · 10구 안에 목표 홈런 ' + stageCfg(n).goal + '개!</span>', '');
        SND.play('start');
      }

      function startWindup() {
        hideBanner();
        pitch = makePitch();
        result = null; hitBall = null;
        swing.active = false; swing.t = 0;
        ballsLeft = Math.max(0, ballsLeft - 1);
        pitchesStage++;
        windupDur = Math.max(0.5, 0.78 * Math.pow(0.95, stage - 1));
        phase = 'windup'; phaseT = 0;
        setPitchPanel(pitch);
        updateHud();
        SND.play('ui');
      }

      function ballInZone(P) {
        return P.x >= ZONE.x0 && P.x <= ZONE.x1 && P.y >= ZONE.y0 && P.y <= ZONE.y1;
      }

      function doSwing() {
        if (phase !== 'flight' || !pitch || pitch.swung) return;
        pitch.swung = true;
        swing.active = true; swing.t = 0;
        SND.play('slash');
        /* 타이밍: 공이 플레이트를 통과하는 순간(pitch.T)과의 차(ms)
           코스: 스윙하는 순간 스윗스팟 원의 중심과 날아오는 공 중심의 거리(px) */
        var errMs = (pitch.flightT - pitch.T) * 1000;
        var bp = pitchDrawPos(pitch, pitch.flightT);
        var d = Math.sqrt((reticle.x - bp.x) * (reticle.x - bp.x) + (reticle.y - bp.y) * (reticle.y - bp.y));
        var out = judgeSwing(errMs, d);
        resolveOutcome(out);
      }

      function resolveTaken() {
        var out = ballInZone(pitch.P)
          ? { kind: 'strike', contact: false, taken: true }
          : { kind: 'ball', contact: false, taken: true };
        resolveOutcome(out);
      }

      function startHitBall(out) {
        var x0 = reticle.x, y0 = reticle.y;
        if (out.kind === 'hr') {
          hitBall = { kind: 'hr', t: 0, dur: 1.25, x0: x0, y0: y0, cx: clamp(450 + (x0 - 450) * 1.5, 110, 790), cy: rand(6, 40), x1: clamp(450 + (x0 - 450) * 4 + rand(-70, 70), 120, 780), y1: -40, r0: 20, r1: 5, fw: false };
        } else if (out.kind === 'double') {
          hitBall = { kind: 'double', t: 0, dur: 0.95, x0: x0, y0: y0, cx: (x0 + (x0 < 450 ? 210 : 690)) / 2, cy: 150, x1: x0 < 450 ? rand(170, 250) : rand(650, 730), y1: 268, r0: 20, r1: 9 };
        } else if (out.kind === 'single') {
          hitBall = { kind: 'single', t: 0, dur: 0.7, x0: x0, y0: y0, cx: (x0 + (x0 < 450 ? 270 : 630)) / 2, cy: 250, x1: x0 < 450 ? rand(235, 305) : rand(595, 665), y1: 344, r0: 20, r1: 10 };
        } else if (out.kind === 'ground') {
          hitBall = { kind: 'ground', t: 0, dur: 0.55, x0: x0, y0: y0, cx: (x0 + (x0 < 450 ? 395 : 505)) / 2, cy: 430, x1: x0 < 450 ? rand(370, 420) : rand(480, 530), y1: 455, r0: 20, r1: 13 };
        } else {
          hitBall = { kind: 'foul', t: 0, dur: 0.8, x0: x0, y0: y0, cx: x0 < 450 ? 260 : 640, cy: 130, x1: x0 < 450 ? rand(40, 130) : rand(770, 860), y1: rand(270, 360), r0: 20, r1: 11 };
        }
      }

      function resolveOutcome(out) {
        result = out;
        result.shown = false;
        if (out.contact) {
          pitch.hit = true;
          startHitBall(out);
          var gain = 0, mult = 1;
          if (out.kind === 'hr' || out.kind === 'double' || out.kind === 'single') {
            combo++;
            if (combo > bestCombo) bestCombo = combo;
            mult = comboMult(combo);
            gain = Math.round(hitBase(out.kind, out.dist) * mult);
            score += gain;
            totalHits++;
            if (out.kind === 'hr') { stageHr++; totalHr++; }
          } else {
            combo = 0;
            if (out.kind === 'ground') outs++;
          }
          out.points = gain; out.mult = mult;
          out.dur = out.kind === 'hr' ? 2.4 : out.kind === 'double' ? 1.35 : 1.2;
          out.showAt = 0;
          contactFx(out);
          result.shown = true;
          applyBanner();
          playResultSound(out);
        } else if (out.kind === 'miss') {
          combo = 0; outs++;
          out.showAt = 0.16; out.dur = 1.05;
        } else if (out.kind === 'strike') {
          combo = 0; outs++;
          out.showAt = 0.16; out.dur = 1.05;
        } else {
          out.showAt = 0.12; out.dur = 0.95;
        }
        if (score > (best === null ? 0 : best)) {
          best = score;
          Arcade.storage.set(BEST_KEY, best);
        }
        phase = 'result'; phaseT = 0;
        updateHud();
      }

      function applyBanner() {
        var r = result;
        if (!r) return;
        if (r.kind === 'hr') {
          showBanner('<span class="b1">홈런!!</span><span class="b2">비거리 ' + r.dist + 'm! · ' + (r.mult > 1 ? '콤보 ' + fmtMult(r.mult) + ' → ' : '') + '+' + Arcade.fmtNumber(r.points) + '점</span>', 'hr');
        } else if (r.kind === 'double') {
          showBanner('<span class="b1">2루타!</span><span class="b2">' + (r.mult > 1 ? '콤보 ' + fmtMult(r.mult) + ' → ' : '') + '+' + Arcade.fmtNumber(r.points) + '점</span>', 'hit');
        } else if (r.kind === 'single') {
          showBanner('<span class="b1">안타!</span><span class="b2">' + (r.mult > 1 ? '콤보 ' + fmtMult(r.mult) + ' → ' : '') + '+' + Arcade.fmtNumber(r.points) + '점</span>', 'hit');
        } else if (r.kind === 'ground') {
          showBanner('<span class="b1">땅볼 아웃</span><span class="b2">아웃 +1</span>', 'miss');
        } else if (r.kind === 'foul') {
          showBanner('<span class="b1">파울!</span><span class="b2">아웃 카운트는 그대로</span>', '');
        } else if (r.kind === 'miss') {
          showBanner('<span class="b1">헛스윙!</span><span class="b2">스트라이크 아웃 +1</span>', 'miss');
        } else if (r.kind === 'strike') {
          showBanner('<span class="b1">스트라이크!</span><span class="b2">지켜봤어요 · 아웃 +1</span>', 'miss');
        } else if (r.kind === 'ball') {
          showBanner('<span class="b1">볼!</span><span class="b2">존을 벗어났어요</span>', '');
        }
      }

      function playResultSound(r) {
        if (r.kind === 'hr') { SND.play('clack'); SND.play('fanfare'); }
        else if (r.kind === 'double' || r.kind === 'single') { SND.play('clack'); SND.play('correct'); }
        else if (r.kind === 'ground') { SND.play('bounce'); SND.play('wrong'); }
        else if (r.kind === 'foul') { SND.play('clack'); SND.play('bounce'); }
        else if (r.kind === 'miss' || r.kind === 'strike') { SND.play('wrong'); }
        else if (r.kind === 'ball') { SND.play('pickup'); }
      }

      function contactFx(out) {
        var px = reticle.x, py = reticle.y;
        shake = out.kind === 'hr' ? 0.34 : 0.2;
        flash = out.kind === 'hr' ? 0.32 : 0.14;
        var cols = out.kind === 'hr' ? ['#fff', '#ffe27a', '#ffb13d', '#ff6a3d'] : ['#fff', '#ffe27a', '#bfe6ff'];
        addBurst(px, py, out.kind === 'hr' ? 28 : 14, cols, 90, out.kind === 'hr' ? 420 : 240, 0.55, 260);
        if (out.grade === 'PERFECT') addPopup(px, py - 36, 'PERFECT!', '#ffe27a', 30);
        else if (out.kind === 'hr') addPopup(px, py - 36, 'GREAT!', '#ffe27a', 26);
        if (out.points > 0) {
          addPopup(px, py - 72, '+' + Arcade.fmtNumber(out.points) + '점', '#fff3c4', 25);
          if (out.mult > 1) addPopup(px, py - 104, '콤보 ' + fmtMult(out.mult) + '!', '#7dffb0', 21);
        }
      }

      function afterResult() {
        hideBanner();
        var goal = stageCfg(stage).goal;
        if (stageHr >= goal) { stageClear(); return; }
        if (outs >= MAX_OUTS || ballsLeft <= 0) { gameOver(); return; }
        startWindup();
      }

      function stageClear() {
        var bonus = Math.max(0, ballsLeft) * 100 + Math.max(0, MAX_OUTS - outs) * 100;
        score += bonus;
        if (score > (best === null ? 0 : best)) { best = score; Arcade.storage.set(BEST_KEY, best); }
        updateHud();
        phase = 'stagebreak'; phaseT = 0;
        result = null; hitBall = null;
        showBanner('<span class="b1">STAGE ' + stage + ' CLEAR!</span><span class="b2">보너스 +' + Arcade.fmtNumber(bonus) + '점 · 다음 스테이지 목표 홈런 ' + (stage + 1) + '개</span>', 'clear');
        SND.play('evolve');
      }

      function gameOver() {
        phase = 'over'; phaseT = 0;
        hideBanner();
        swingBtn.classList.remove('ready');
        var rec = score > bestBefore;
        ovTitle.textContent = '게임 종료!';
        ovSub.textContent = '스테이지 ' + stage + ' · 홈런 ' + totalHr + '개 · 최고 콤보 ' + bestCombo + '연속';
        ovScore.textContent = Arcade.fmtNumber(score) + '점';
        newRecEl.hidden = !rec;
        if (rec) newRecEl.textContent = '🏆 신기록! 이전 최고 ' + Arcade.fmtNumber(bestBefore) + '점';
        overlay.classList.add('show');
        setPitchPanel(null);
        SND.play('gameover');
      }

      /* ── 입자 · 팝업 · 불꽃놀이 ───────────────────────── */
      function addPopup(x, y, text, color, size) {
        popups.push({ x: x, y: y, text: text, color: color || '#fff', size: size || 22, life: 0, dur: 1.05 });
      }
      function addBurst(x, y, n, colors, spMin, spMax, life, gravity) {
        for (var i = 0; i < n; i++) {
          var a = Math.random() * TAU, sp = rand(spMin, spMax);
          parts.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: life * rand(0.6, 1), max: life, color: colors[Math.floor(Math.random() * colors.length)], r: rand(1.6, 3.4), g: gravity });
        }
      }
      function spawnFirework(x, y, color, delay) {
        var sparks = [];
        for (var i = 0; i < 24; i++) {
          sparks.push({ a: (i / 24) * TAU + rand(-0.12, 0.12), sp: rand(28, 80), r: rand(1.5, 2.8) });
        }
        fireworks.push({ x: x, y: y, t: -(delay || 0), dur: rand(0.95, 1.35), color: color, sparks: sparks, core: rand(9, 15) });
      }
      function spawnHomeRunFireworks() {
        crowdJumpT = 2.4; flash = Math.max(flash, 0.45); shake = Math.max(shake, 0.28);
        var cols = ['#ffd23d', '#ff5c6d', '#67e8f9', '#c084fc', '#7dff9a', '#fff6c4'];
        for (var i = 0; i < 4; i++) {
          spawnFirework(rand(110, 790), rand(24, 150), cols[Math.floor(Math.random() * cols.length)], i * 0.13);
        }
        SND.play('boom');
      }

      /* ── 그리기 ───────────────────────────────────────── */
      function drawSky() {
        var g = ctx.createLinearGradient(0, 0, 0, WALL_B);
        g.addColorStop(0, '#0a1033'); g.addColorStop(0.55, '#22357e'); g.addColorStop(1, '#5d64c4');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        for (var i = 0; i < 26; i++) {
          var sx = (i * 173.3 + 31) % W, sy = 5 + (i * 67.7) % 58;
          var tw = 0.5 + 0.5 * Math.sin(time * 2 + i * 1.7);
          ctx.globalAlpha = 0.18 + 0.5 * tw * (1 - sy / 120);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(sx, sy, 2, 2);
        }
        ctx.globalAlpha = 1;
      }

      function drawLightTower(x, y) {
        ctx.strokeStyle = '#2b3670'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(x, 84); ctx.lineTo(x, y + 16); ctx.stroke();
        ctx.fillStyle = '#1a2352'; rr(ctx, x - 26, y - 4, 52, 24, 5); ctx.fill();
        for (var c = 0; c < 3; c++) {
          for (var r = 0; r < 2; r++) {
            var lx = x - 16 + c * 16, ly = y + 3 + r * 10;
            var glow = 0.75 + 0.25 * Math.sin(time * 3 + c + r);
            var gg = ctx.createRadialGradient(lx, ly, 1, lx, ly, 13);
            gg.addColorStop(0, 'rgba(255,250,210,' + (0.85 * glow) + ')');
            gg.addColorStop(1, 'rgba(255,240,180,0)');
            ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(lx, ly, 13, 0, TAU); ctx.fill();
            ctx.fillStyle = '#fffbe0'; ctx.beginPath(); ctx.arc(lx, ly, 3.2, 0, TAU); ctx.fill();
          }
        }
      }

      function drawScoreboard() {
        var x = 340, y = 6, w = 220, h = 55;
        ctx.fillStyle = '#070c26'; rr(ctx, x, y, w, h, 8); ctx.fill();
        ctx.strokeStyle = '#ffcf3d'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffe27a'; ctx.font = '900 17px ' + MONO;
        ctx.fillText('DONG-GU PARK', x + w / 2, y + 15);
        ctx.fillStyle = '#8fc7ff'; ctx.font = '800 9px ' + MONO;
        ctx.fillText('HOME RUN DERBY', x + w / 2, y + 29);
        ctx.fillStyle = '#fff'; ctx.font = '900 12px ' + MONO;
        ctx.fillText('STAGE ' + stage + '  ·  HR ' + stageHr + '/' + stageCfg(stage).goal, x + w / 2, y + 43);
      }

      function drawStadium() {
        /* 스탠드 */
        ctx.fillStyle = '#0d1340'; ctx.fillRect(0, 62, W, WALL_Y - 62);
        var sg = ctx.createLinearGradient(0, 62, 0, WALL_Y);
        sg.addColorStop(0, 'rgba(70,92,200,.55)'); sg.addColorStop(1, 'rgba(18,24,78,.08)');
        ctx.fillStyle = sg; ctx.fillRect(0, 62, W, WALL_Y - 62);
        /* 관중 */
        for (var i = 0; i < CROWD.length; i++) {
          var c = CROWD[i];
          var jy = crowdJumpT > 0 ? Math.abs(Math.sin(time * 11 + c.ph)) * 5.5 : 0;
          ctx.fillStyle = c.c;
          ctx.globalAlpha = 0.88;
          ctx.beginPath(); ctx.arc(c.x, c.y - jy, c.r, 0, TAU); ctx.fill();
        }
        ctx.globalAlpha = 1;
        /* 난간 */
        ctx.fillStyle = '#3f56b8'; ctx.fillRect(0, 58, W, 4);
        /* 스코어보드 · 조명탑 */
        drawScoreboard();
        drawLightTower(92, 26);
        drawLightTower(W - 92, 26);
        /* 외야 담장 */
        var wg = ctx.createLinearGradient(0, WALL_Y, 0, WALL_B);
        wg.addColorStop(0, '#155a3e'); wg.addColorStop(1, '#0d3f2c');
        ctx.fillStyle = wg; ctx.fillRect(0, WALL_Y, W, WALL_B - WALL_Y);
        ctx.fillStyle = '#ffe27a'; ctx.fillRect(0, WALL_Y, W, 3);
        ctx.fillStyle = 'rgba(255,255,255,.82)'; ctx.font = '900 10px ' + MONO; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('DONG-GU PARK  ★  HOME RUN DERBY  ★  DONG-GU PARK', W / 2, WALL_Y + 10);
        ctx.fillStyle = '#8fe5c0'; ctx.font = '800 9px ' + MONO;
        ctx.fillText('95m', 86, WALL_Y + 10); ctx.fillText('120m', W - 86, WALL_Y + 10);
        /* 파울 폴 */
        ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(30, WALL_Y); ctx.lineTo(30, 120); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(W - 30, WALL_Y); ctx.lineTo(W - 30, 120); ctx.stroke();
      }

      function drawField() {
        /* 외야 잔디 */
        var g = ctx.createLinearGradient(0, WALL_B, 0, 400);
        g.addColorStop(0, '#1c7a43'); g.addColorStop(1, '#2fa65b');
        ctx.fillStyle = g; ctx.fillRect(0, WALL_B, W, H - WALL_B);
        /* 잔디 줄무늬(원근) */
        for (var i = 0; i < 7; i++) {
          if (i % 2 !== 0) continue;
          var y0 = WALL_B + Math.pow(i / 7, 1.7) * 200;
          var y1 = WALL_B + Math.pow((i + 1) / 7, 1.7) * 200;
          ctx.fillStyle = 'rgba(255,255,255,.055)';
          ctx.fillRect(0, y0, W, Math.max(2, y1 - y0));
        }
        /* 내야 흙 */
        var dg = ctx.createLinearGradient(0, 360, 0, H);
        dg.addColorStop(0, '#c98f58'); dg.addColorStop(1, '#a4663a');
        ctx.fillStyle = dg;
        ctx.beginPath();
        ctx.moveTo(48, H);
        ctx.quadraticCurveTo(84, 392, 300, 372);
        ctx.quadraticCurveTo(450, 360, 600, 372);
        ctx.quadraticCurveTo(816, 392, 852, H);
        ctx.closePath(); ctx.fill();
        /* 베이스 패스 (홈 → 1루 / 3루) */
        ctx.strokeStyle = 'rgba(255,240,220,.35)'; ctx.lineWidth = 12;
        ctx.beginPath(); ctx.moveTo(PLATE.x, PLATE.y); ctx.lineTo(735, 428); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(PLATE.x, PLATE.y); ctx.lineTo(165, 428); ctx.stroke();
        /* 베이스 */
        drawBase(735, 428); drawBase(165, 428);
        /* 페어 라인 */
        ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(PLATE.x, PLATE.y - 4); ctx.lineTo(46, WALL_B); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(PLATE.x, PLATE.y - 4); ctx.lineTo(W - 46, WALL_B); ctx.stroke();
        /* 타자 박스 */
        ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 2;
        ctx.strokeRect(290, 474, 72, 68);
        ctx.strokeRect(538, 474, 72, 68);
        /* 홈 플레이트 */
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(PLATE.x - 13, PLATE.y - 3); ctx.lineTo(PLATE.x + 13, PLATE.y - 3);
        ctx.lineTo(PLATE.x + 13, PLATE.y + 4); ctx.lineTo(PLATE.x, PLATE.y + 12); ctx.lineTo(PLATE.x - 13, PLATE.y + 4);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(20,26,60,.4)'; ctx.lineWidth = 1.5; ctx.stroke();
        /* 마운드 */
        ctx.fillStyle = '#cf9558';
        ctx.beginPath(); ctx.ellipse(450, 306, 66, 19, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#d9a368';
        ctx.beginPath(); ctx.ellipse(450, 301, 52, 13, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.fillRect(438, 296, 24, 4);
      }
      function drawBase(x, y) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#fff'; ctx.fillRect(-7, -7, 14, 14);
        ctx.strokeStyle = 'rgba(20,26,60,.35)'; ctx.lineWidth = 1.5; ctx.strokeRect(-7, -7, 14, 14);
        ctx.restore();
      }

      function drawCatcher() {
        var x = 452, y = 538;
        ctx.save();
        /* 몸통 */
        ctx.fillStyle = '#1c2f6b';
        rr(ctx, x - 30, y - 22, 60, 46, 16); ctx.fill();
        /* 가슴 보호대 줄 */
        ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x - 18, y - 12); ctx.lineTo(x + 18, y - 12); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x - 18, y - 2); ctx.lineTo(x + 18, y - 2); ctx.stroke();
        /* 미트 */
        ctx.fillStyle = '#b45309';
        ctx.beginPath(); ctx.arc(x + 26, y - 24, 15, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#7a3a06'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.fillStyle = '#f7d9a8'; ctx.beginPath(); ctx.arc(x + 26, y - 24, 7, 0, TAU); ctx.fill();
        ctx.restore();
      }

      function pitcherHand(w, follow, lift) {
        var chest = { x: 446, y: 252 };
        var back = { x: 476 + lift * 4, y: 222 };
        var rel = { x: RELEASE.x, y: RELEASE.y };
        if (follow) return { x: 452, y: 292 };
        if (w < 0.45) return chest;
        if (w < 0.8) { var k = (w - 0.45) / 0.35; return { x: lerp(chest.x, back.x, easeOut(k)), y: lerp(chest.y, back.y, easeOut(k)) }; }
        var k2 = (w - 0.8) / 0.2;
        return { x: lerp(back.x, rel.x, k2 * k2), y: lerp(back.y, rel.y, k2 * k2) };
      }

      function drawPitcher() {
        var cx = 450, feet = 320;
        var w = 1, follow = false;
        if (phase === 'windup') { w = clamp(phaseT / windupDur, 0, 1); }
        else if (phase === 'flight' || phase === 'result' || phase === 'stagebreak') { follow = true; }
        else if (phase === 'ready') { w = 0; }
        if (phase === 'over') { w = 0; }

        /* 그림자 */
        ctx.fillStyle = 'rgba(0,0,0,.28)';
        ctx.beginPath(); ctx.ellipse(cx + 2, feet + 4, 34, 9, 0, 0, TAU); ctx.fill();

        /* 다리 */
        var lift = (!follow && phase === 'windup') ? Math.sin(clamp(w / 0.62, 0, 1) * Math.PI) : 0;
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#e8edff'; ctx.lineWidth = 12;
        /* 축발(왼쪽) */
        ctx.beginPath(); ctx.moveTo(cx - 9, feet - 46); ctx.lineTo(cx - 15, feet - 3); ctx.stroke();
        /* 앞다리(오른쪽) — 와인드업 레그킥 */
        if (lift > 0.05) {
          var kx = cx + 14 + lift * 13, ky = feet - 30 - lift * 16;
          ctx.beginPath(); ctx.moveTo(cx + 9, feet - 46); ctx.lineTo(kx, ky); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(kx + lift * 8, ky + 16 + (1 - lift) * 10); ctx.stroke();
        } else {
          ctx.beginPath(); ctx.moveTo(cx + 9, feet - 46); ctx.lineTo(cx + 17, feet - 3); ctx.stroke();
        }
        /* 스파이크 */
        ctx.fillStyle = '#182052';
        ctx.beginPath(); ctx.ellipse(cx - 15, feet - 1, 10, 5, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(lift > 0.05 ? cx + 20 + lift * 18 : cx + 17, lift > 0.05 ? feet - 30 - lift * 14 : feet - 1, 10, 5, 0, 0, TAU); ctx.fill();

        /* 몸통 (파란 유니폼) */
        var lean = (!follow && phase === 'windup') ? (w < 0.5 ? -w * 4 : (w - 0.5) * 10) : 2;
        ctx.fillStyle = '#2f52c8';
        rr(ctx, cx - 17 + lean * 0.4, feet - 96, 34, 54, 13); ctx.fill();
        ctx.strokeStyle = 'rgba(10,16,60,.4)'; ctx.lineWidth = 2; ctx.stroke();
        /* 등번호 */
        ctx.fillStyle = '#ffffff'; ctx.font = '900 15px ' + MONO; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('1', cx + lean * 0.4, feet - 68);
        /* 벨트 */
        ctx.fillStyle = '#182052'; ctx.fillRect(cx - 17 + lean * 0.4, feet - 47, 34, 5);

        /* 글러브 팔 (카메라 오른쪽) */
        ctx.strokeStyle = '#2f52c8'; ctx.lineWidth = 10; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(cx + 15, feet - 86); ctx.lineTo(cx + 30, feet - 72); ctx.stroke();
        ctx.fillStyle = '#b45309';
        ctx.beginPath(); ctx.arc(cx + 33, feet - 68, 10, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#7a3a06'; ctx.lineWidth = 2; ctx.stroke();

        /* 던지는 팔 */
        var hand = pitcherHand(w, follow, lift);
        ctx.strokeStyle = '#2f52c8'; ctx.lineWidth = 10;
        ctx.beginPath(); ctx.moveTo(cx - 15 + lean * 0.4, feet - 86); ctx.lineTo(hand.x, hand.y); ctx.stroke();
        /* 손 */
        ctx.fillStyle = '#f1c59b';
        ctx.beginPath(); ctx.arc(hand.x, hand.y, 6.5, 0, TAU); ctx.fill();

        /* 머리 + 모자 */
        var hx = cx + lean * 0.5, hy = feet - 108;
        ctx.fillStyle = '#f1c59b';
        ctx.beginPath(); ctx.arc(hx, hy, 12, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(20,26,60,.35)'; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.fillStyle = '#1c2f8a';
        ctx.beginPath(); ctx.arc(hx, hy - 1, 12.5, Math.PI, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(hx, hy - 3, 15, 4.5, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#182052';
        ctx.beginPath(); ctx.arc(hx - 4, hy + 3, 1.7, 0, TAU); ctx.arc(hx + 4, hy + 3, 1.7, 0, TAU); ctx.fill();

        /* 와인드업 중 손에 든 공 (실밥 회전 힌트) */
        if (phase === 'windup' && w > 0.12 && pitch) {
          ballSprite(ctx, hand.x, hand.y - 8, 7.5, pitch.def, time * pitch.def.spinSpd);
        }
      }

      function drawStrikeZone() {
        ctx.save();
        ctx.fillStyle = 'rgba(10,20,60,.24)';
        ctx.fillRect(ZONE.x0, ZONE.y0, ZONE.x1 - ZONE.x0, ZONE.y1 - ZONE.y0);
        ctx.strokeStyle = 'rgba(160,200,255,.22)'; ctx.lineWidth = 1.5;
        for (var i = 1; i < 3; i++) {
          var gx = ZONE.x0 + i * (ZONE.x1 - ZONE.x0) / 3;
          ctx.beginPath(); ctx.moveTo(gx, ZONE.y0); ctx.lineTo(gx, ZONE.y1); ctx.stroke();
          var gy = ZONE.y0 + i * (ZONE.y1 - ZONE.y0) / 3;
          ctx.beginPath(); ctx.moveTo(ZONE.x0, gy); ctx.lineTo(ZONE.x1, gy); ctx.stroke();
        }
        ctx.shadowColor = 'rgba(90,200,255,.9)'; ctx.shadowBlur = 12;
        ctx.strokeStyle = '#c4e9ff'; ctx.lineWidth = 3.5;
        ctx.strokeRect(ZONE.x0, ZONE.y0, ZONE.x1 - ZONE.x0, ZONE.y1 - ZONE.y0);
        ctx.shadowBlur = 0;
        /* 모서리 금장 브래킷 */
        ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
        var c = 16;
        var corners = [[ZONE.x0, ZONE.y0, 1, 1], [ZONE.x1, ZONE.y0, -1, 1], [ZONE.x0, ZONE.y1, 1, -1], [ZONE.x1, ZONE.y1, -1, -1]];
        for (var k = 0; k < corners.length; k++) {
          var q = corners[k];
          ctx.beginPath(); ctx.moveTo(q[0] + q[2] * c, q[1]); ctx.lineTo(q[0], q[1]); ctx.lineTo(q[0], q[1] + q[3] * c); ctx.stroke();
        }
        ctx.font = '800 11.5px ' + MONO; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(6,10,34,.9)'; ctx.lineJoin = 'round';
        ctx.strokeText('STRIKE ZONE', ZONE.x0 + 3, ZONE.y0 - 8);
        ctx.fillStyle = '#d7f1ff';
        ctx.fillText('STRIKE ZONE', ZONE.x0 + 3, ZONE.y0 - 8);
        ctx.restore();
      }

      function drawBatter() {
        var rdx = reticle.x - ZCX, rdy = reticle.y - ZCY;
        var bx = 330 + rdx * 0.09;
        var by = 540;
        var batH = rdy * 0.10;

        /* 그림자 */
        ctx.fillStyle = 'rgba(0,0,0,.3)';
        ctx.beginPath(); ctx.ellipse(bx + 10, by + 2, 40, 11, 0, 0, TAU); ctx.fill();

        /* 다리 */
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#f1eee6'; ctx.lineWidth = 13;
        ctx.beginPath(); ctx.moveTo(bx - 6, by - 52); ctx.lineTo(bx - 14, by - 4); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(bx + 12, by - 52); ctx.lineTo(bx + 24, by - 3); ctx.stroke();
        ctx.fillStyle = '#1c2258';
        ctx.beginPath(); ctx.ellipse(bx - 14, by, 11, 5.5, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(bx + 24, by + 1, 11, 5.5, 0, 0, TAU); ctx.fill();

        /* 몸통 (흰 유니폼 + 붉은 핀스트라이프) */
        ctx.fillStyle = '#fbfaf4';
        rr(ctx, bx - 20, by - 108, 46, 60, 15); ctx.fill();
        ctx.save(); rr(ctx, bx - 20, by - 108, 46, 60, 15); ctx.clip();
        ctx.strokeStyle = 'rgba(216,45,64,.72)'; ctx.lineWidth = 2;
        for (var v = 0; v < 6; v++) {
          ctx.beginPath(); ctx.moveTo(bx - 22 + v * 9, by - 110); ctx.lineTo(bx - 14 + v * 9, by - 46); ctx.stroke();
        }
        ctx.restore();
        ctx.strokeStyle = 'rgba(20,26,60,.45)'; ctx.lineWidth = 2.2;
        rr(ctx, bx - 20, by - 108, 46, 60, 15); ctx.stroke();
        /* 벨트 */
        ctx.fillStyle = '#1c2258'; ctx.fillRect(bx - 20, by - 52, 46, 6);

        /* 머리 + 헬멧 */
        var hx = bx + 6, hy = by - 122;
        ctx.fillStyle = '#f1c59b';
        ctx.beginPath(); ctx.arc(hx, hy, 13.5, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(20,26,60,.35)'; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.fillStyle = '#1d3a9e';
        ctx.beginPath(); ctx.arc(hx, hy - 1, 14.5, Math.PI * 0.98, TAU * 0.52); ctx.fill();
        ctx.beginPath(); ctx.ellipse(hx + 10, hy - 2, 10, 4.2, 0.15, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.35)';
        ctx.beginPath(); ctx.ellipse(hx - 4, hy - 8, 5, 2.2, -0.5, 0, TAU); ctx.fill();
        ctx.fillStyle = '#182052';
        ctx.beginPath(); ctx.arc(hx - 3, hy + 4, 1.8, 0, TAU); ctx.fill();

        /* 배트 · 팔 */
        var pivot = { x: bx + 24, y: by - 98 - batH };
        var batLen = 92;
        var ang;
        var st = clamp(swing.t, 0, 1);
        if (swing.active || (result && result.contact && st > 0)) {
          ang = lerp(-2.35, 0.62, easeOut(st));
        } else {
          ang = -1.02 + batH * 0.012;
        }
        /* 팔 */
        ctx.strokeStyle = '#fbfaf4'; ctx.lineWidth = 10;
        ctx.beginPath(); ctx.moveTo(bx + 12, by - 88); ctx.lineTo(pivot.x, pivot.y); ctx.stroke();
        ctx.strokeStyle = 'rgba(20,26,60,.35)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(bx + 12, by - 88); ctx.lineTo(pivot.x, pivot.y); ctx.stroke();

        /* 스윙 궤적 */
        if (swing.active && st > 0.05) {
          ctx.save();
          ctx.strokeStyle = 'rgba(255,240,170,.34)'; ctx.lineWidth = 16; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(pivot.x, pivot.y, batLen - 12, -2.35, ang); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 6;
          ctx.beginPath(); ctx.arc(pivot.x, pivot.y, batLen - 12, -2.35, ang); ctx.stroke();
          ctx.restore();
        }

        /* 배트 */
        var bxTip = pivot.x + Math.cos(ang) * batLen;
        var byTip = pivot.y + Math.sin(ang) * batLen;
        /* 손잡이 */
        ctx.strokeStyle = '#2a2f52'; ctx.lineWidth = 6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(pivot.x, pivot.y); ctx.lineTo(pivot.x + Math.cos(ang) * batLen * 0.3, pivot.y + Math.sin(ang) * batLen * 0.3); ctx.stroke();
        /* 배럴 */
        ctx.strokeStyle = '#e2b166'; ctx.lineWidth = 10;
        ctx.beginPath(); ctx.moveTo(pivot.x + Math.cos(ang) * batLen * 0.28, pivot.y + Math.sin(ang) * batLen * 0.28); ctx.lineTo(bxTip, byTip); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,246,210,.7)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(pivot.x + Math.cos(ang) * batLen * 0.36, pivot.y + Math.sin(ang) * batLen * 0.36 - 2); ctx.lineTo(bxTip, byTip - 2); ctx.stroke();
        /* 손 */
        ctx.fillStyle = '#f1c59b';
        ctx.beginPath(); ctx.arc(pivot.x, pivot.y, 7, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(20,26,60,.4)'; ctx.lineWidth = 1.6; ctx.stroke();
      }

      function drawReticle() {
        if (phase === 'over') return;
        var x = reticle.x, y = reticle.y;
        var pulse = 0.5 + 0.5 * Math.sin(time * 6);
        ctx.save();
        ctx.shadowColor = 'rgba(255,220,90,.95)'; ctx.shadowBlur = 10 + pulse * 8;
        ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.arc(x, y, RET_R, 0, TAU); ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 5]); ctx.lineDashOffset = -time * 24;
        ctx.beginPath(); ctx.arc(x, y, RET_R - 6, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
        /* 십자선 */
        ctx.strokeStyle = 'rgba(255,244,190,.95)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x - RET_R + 8, y); ctx.lineTo(x + RET_R - 8, y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x, y - RET_R + 8); ctx.lineTo(x, y + RET_R - 8); ctx.stroke();
        ctx.fillStyle = '#fff7c9';
        ctx.beginPath(); ctx.arc(x, y, 2.6, 0, TAU); ctx.fill();
        /* 라벨 */
        ctx.fillStyle = '#ffe27a'; ctx.font = '800 10.5px ' + MONO; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
        ctx.fillText('SWEET SPOT', x, y - RET_R - 7);
        ctx.restore();
      }

      function drawPitchBall() {
        if (!pitch || pitch.hit) return;
        if (phase !== 'flight' && phase !== 'result') return;
        var ft = pitch.flightT;
        if (ft <= pitch.T) {
          for (var k = 4; k >= 1; k--) {
            var tt = ft - k * 0.035;
            if (tt <= 0) continue;
            var pp = pitchPos(pitch, tt);
            ctx.globalAlpha = 0.22 * (1 - k / 5);
            ctx.fillStyle = pitch.def.color;
            ctx.beginPath(); ctx.arc(pp.x, pp.y, pp.r * (0.72 + 0.05 * k), 0, TAU); ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
        var pos = pitchDrawPos(pitch, ft);
        ballSprite(ctx, pos.x, pos.y, pos.r, pitch.def, pitch.spinPhase);
      }

      function drawHitBall() {
        if (!hitBall) return;
        var t = clamp(hitBall.t / hitBall.dur, 0, 1);
        if (hitBall.kind === 'hr' && t >= 1) return;
        var e = hitBall.kind === 'hr' ? t : easeOut(t);
        var x = qb(hitBall.x0, hitBall.cx, hitBall.x1, e);
        var y = qb(hitBall.y0, hitBall.cy, hitBall.y1, e);
        var r = lerp(hitBall.r0, hitBall.r1, e);
        if (hitBall.kind === 'hr' || hitBall.kind === 'double' || hitBall.kind === 'single') {
          for (var k = 1; k <= 5; k++) {
            var e2 = clamp(e - k * 0.035, 0, 1);
            var tx = qb(hitBall.x0, hitBall.cx, hitBall.x1, e2), ty = qb(hitBall.y0, hitBall.cy, hitBall.y1, e2);
            var tr = lerp(hitBall.r0, hitBall.r1, e2) * (1 - k * 0.12);
            ctx.globalAlpha = 0.34 - k * 0.055;
            ctx.fillStyle = hitBall.kind === 'hr' ? '#ffe27a' : '#ffffff';
            ctx.beginPath(); ctx.arc(tx, ty, Math.max(1, tr), 0, TAU); ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
        ballSprite(ctx, x, y, r, PITCHES.fastball, time * 4);
        if (hitBall.kind === 'hr') {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          var gg = ctx.createRadialGradient(x, y, 1, x, y, r * 2.6);
          gg.addColorStop(0, 'rgba(255,230,150,.55)'); gg.addColorStop(1, 'rgba(255,180,60,0)');
          ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(x, y, r * 2.6, 0, TAU); ctx.fill();
          ctx.restore();
        }
      }

      function drawHintChip() {
        if (!pitch) return;
        var k = 0;
        if (phase === 'windup') k = 1;
        else if (phase === 'flight' && phaseT < 0.22) k = 1 - phaseT / 0.22;
        if (k <= 0) return;
        var def = pitch.def;
        var x = 590, y = 214;
        ctx.save();
        ctx.globalAlpha = clamp(k, 0, 1);
        ctx.fillStyle = 'rgba(8,12,40,.86)';
        rr(ctx, x - 72, y - 23, 148, 46, 14); ctx.fill();
        ctx.strokeStyle = def.color; ctx.lineWidth = 2.5; ctx.stroke();
        /* 말풍선 꼬리 */
        ctx.beginPath(); ctx.moveTo(x - 72, y - 4); ctx.lineTo(x - 88, y + 6); ctx.lineTo(x - 72, y + 10); ctx.closePath();
        ctx.fillStyle = 'rgba(8,12,40,.86)'; ctx.fill();
        ballSprite(ctx, x - 48, y, 15, def, time * def.spinSpd);
        ctx.fillStyle = def.color; ctx.font = '900 21px ' + SANS; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(def.name, x - 26, y + 1);
        ctx.fillStyle = 'rgba(220,232,255,.75)'; ctx.font = '800 10px ' + MONO;
        ctx.fillText('구종 힌트', x + 30, y - 11);
        ctx.restore();
      }

      function drawFireworks() {
        for (var i = 0; i < fireworks.length; i++) {
          var f = fireworks[i];
          if (f.t < 0) continue;
          var k = clamp(f.t / f.dur, 0, 1);
          var R = 1 - Math.pow(1 - k, 2.2);
          var alpha = k < 0.72 ? 1 : (1 - k) / 0.28;
          ctx.save();
          ctx.globalAlpha = clamp(alpha, 0, 1);
          if (k < 0.3) {
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.arc(f.x, f.y, Math.max(0.5, f.core * (1 - k * 2.6)), 0, TAU); ctx.fill();
          }
          ctx.shadowColor = f.color; ctx.shadowBlur = 10;
          ctx.strokeStyle = f.color; ctx.lineCap = 'round';
          for (var j = 0; j < f.sparks.length; j++) {
            var s = f.sparks[j];
            var d = s.sp * R;
            var px = f.x + Math.cos(s.a) * d, py = f.y + Math.sin(s.a) * d + 26 * k * k;
            var px2 = f.x + Math.cos(s.a) * d * 0.84, py2 = f.y + Math.sin(s.a) * d * 0.84 + 26 * k * k;
            ctx.lineWidth = s.r;
            ctx.beginPath(); ctx.moveTo(px2, py2); ctx.lineTo(px, py); ctx.stroke();
          }
          ctx.restore();
        }
      }

      function drawParts() {
        for (var i = 0; i < parts.length; i++) {
          var p = parts[i];
          var a = clamp(1 - p.life / p.max, 0, 1);
          ctx.globalAlpha = a;
          ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.5 + a * 0.5), 0, TAU); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      function drawPopups() {
        for (var i = 0; i < popups.length; i++) {
          var p = popups[i];
          var k = p.life / p.dur;
          var a = k < 0.2 ? k / 0.2 : 1 - Math.pow(clamp((k - 0.55) / 0.45, 0, 1), 2);
          ctx.save();
          ctx.globalAlpha = clamp(a, 0, 1);
          ctx.font = '900 ' + p.size + 'px ' + SANS;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(8,12,40,.85)';
          ctx.strokeText(p.text, p.x, p.y - k * 34);
          ctx.fillStyle = p.color;
          ctx.fillText(p.text, p.x, p.y - k * 34);
          ctx.restore();
        }
      }

      function drawCanvasInfo() {
        /* 왼쪽 위: 스테이지 목표 진행 */
        ctx.save();
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(8,12,40,.72)';
        rr(ctx, 12, 10, 196, 32, 10); ctx.fill();
        ctx.strokeStyle = 'rgba(255,226,122,.5)'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = '#ffe27a'; ctx.font = '900 14px ' + MONO;
        ctx.fillText('⚾ 홈런 ' + stageHr + ' / ' + stageCfg(stage).goal, 24, 27);
        ctx.fillStyle = '#c9d4ff'; ctx.font = '800 11px ' + MONO;
        ctx.textAlign = 'right';
        ctx.fillText('STAGE ' + stage, 198, 27);
        /* 콤보 */
        if (combo >= 2 && phase !== 'over') {
          ctx.textAlign = 'left';
          ctx.fillStyle = 'rgba(8,12,40,.72)';
          rr(ctx, 12, 48, 150, 28, 9); ctx.fill();
          ctx.strokeStyle = 'rgba(125,255,176,.55)'; ctx.lineWidth = 1.5; ctx.stroke();
          ctx.fillStyle = '#7dffb0'; ctx.font = '900 13px ' + MONO;
          ctx.fillText('🔥 COMBO ' + combo + ' · ' + fmtMult(comboMult(combo)), 24, 63);
        }
        ctx.restore();
      }

      function draw() {
        ctx.save();
        if (shake > 0) {
          var s = shake;
          ctx.translate((Math.random() - 0.5) * s * 22, (Math.random() - 0.5) * s * 22);
        }
        drawSky();
        drawStadium();
        drawFireworks();
        drawField();
        drawPitcher();
        drawCatcher();
        drawStrikeZone();
        drawBatter();
        drawPitchBall();
        drawHitBall();
        drawReticle();
        drawHintChip();
        drawParts();
        drawPopups();
        drawCanvasInfo();
        /* 타격 순간 번쩍임 */
        if (flash > 0) {
          ctx.fillStyle = 'rgba(255,250,220,' + (flash * 0.9) + ')';
          ctx.fillRect(0, 0, W, H);
        }
        ctx.restore();
      }

      /* ── 미니 공 캔버스 (구종 힌트 · 도감 실밥 애니메이션) ── */
      function drawMiniBalls() {
        hintCtx.clearRect(0, 0, 52, 52);
        var def = (pitch && phase !== 'over') ? (phase === 'ready' || phase === 'stagebreak' ? null : pitch.def) : null;
        if (def) ballSprite(hintCtx, 26, 26, 21, def, time * def.spinSpd);
        else { hintCtx.globalAlpha = 0.5; ballSprite(hintCtx, 26, 26, 21, PITCHES.fastball, time * 0.7); hintCtx.globalAlpha = 1; }
        for (var id in legendRows) {
          var L = legendRows[id];
          L.ctx.clearRect(0, 0, 26, 26);
          ballSprite(L.ctx, 13, 13, 11.5, L.def, time * L.def.spinSpd);
        }
      }

      /* ── 시간 진행 ────────────────────────────────────── */
      function step(dt) {
        time += dt;
        if (crowdJumpT > 0) crowdJumpT = Math.max(0, crowdJumpT - dt);
        if (shake > 0) shake = Math.max(0, shake - dt);
        if (flash > 0) flash = Math.max(0, flash - dt);
        if (swing.active) {
          swing.t = Math.min(1, swing.t + dt / 0.22);
          if (swing.t >= 1) swing.active = false;
        }
        var i;
        for (i = popups.length - 1; i >= 0; i--) {
          popups[i].life += dt;
          if (popups[i].life >= popups[i].dur) popups.splice(i, 1);
        }
        for (i = parts.length - 1; i >= 0; i--) {
          var p = parts[i];
          p.life += dt;
          if (p.life >= p.max) { parts.splice(i, 1); continue; }
          p.vy += p.g * dt;
          p.x += p.vx * dt; p.y += p.vy * dt;
        }
        for (i = fireworks.length - 1; i >= 0; i--) {
          fireworks[i].t += dt;
          if (fireworks[i].t >= fireworks[i].dur) fireworks.splice(i, 1);
        }

        if (phase === 'ready') {
          phaseT += dt;
          if (phaseT >= 0.95) startWindup();
        } else if (phase === 'windup') {
          phaseT += dt;
          if (phaseT >= windupDur) {
            phase = 'flight'; phaseT = 0;
            pitch.flightT = 0;
            setPitchPanel(pitch);
            SND.play('whoosh');
            updateHud();
          }
        } else if (phase === 'flight') {
          phaseT += dt;
          pitch.flightT += dt;
          pitch.spinPhase += dt * pitch.def.spinSpd;
          if (!pitch.swung && pitch.flightT >= pitch.T + 0.05) resolveTaken();
        } else if (phase === 'result') {
          phaseT += dt;
          if (pitch && !pitch.hit) pitch.flightT += dt;
          if (hitBall) {
            hitBall.t += dt;
            if (hitBall.kind === 'hr' && !hitBall.fw && hitBall.t >= hitBall.dur * 0.42) {
              hitBall.fw = true;
              spawnHomeRunFireworks();
            }
          }
          if (result && !result.shown && phaseT >= result.showAt) {
            result.shown = true;
            applyBanner();
            playResultSound(result);
            SND.play('ui');
          }
          if (phaseT >= result.dur) afterResult();
        } else if (phase === 'stagebreak') {
          phaseT += dt;
          if (phaseT >= 2.0) startStage(stage + 1);
        }
      }

      function frame(ts) {
        if (destroyed) return;
        if (!lastTs) lastTs = ts;
        var dt = Math.min(0.05, (ts - lastTs) / 1000);
        lastTs = ts;
        step(dt);
        draw();
        drawMiniBalls();
        raf = window.requestAnimationFrame(frame);
      }

      /* ── 입력 ─────────────────────────────────────────── */
      function canvasPoint(e) {
        var rect = canvas.getBoundingClientRect();
        return { x: (e.clientX - rect.left) * (W / rect.width), y: (e.clientY - rect.top) * (H / rect.height) };
      }
      function moveReticleTo(x, y) {
        reticle.x = clamp(x, ZONE.x0, ZONE.x1);
        reticle.y = clamp(y, ZONE.y0, ZONE.y1);
      }

      canvas.addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'mouse' && !(e.buttons & 1)) return;
        var p = canvasPoint(e);
        moveReticleTo(p.x, p.y);
      }, { signal: ac.signal });

      canvas.addEventListener('pointerdown', function (e) {
        var p = canvasPoint(e);
        if (e.pointerType === 'mouse') {
          if (e.button === 0) { e.preventDefault(); doSwing(); }
        } else {
          e.preventDefault();
          moveReticleTo(p.x, p.y);
          try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
        }
      }, { signal: ac.signal });

      canvas.addEventListener('pointerup', function (e) {
        if (e.pointerType !== 'mouse') {
          try { canvas.releasePointerCapture(e.pointerId); } catch (err) {}
        }
      }, { signal: ac.signal });

      canvas.addEventListener('touchstart', function (e) { e.preventDefault(); }, { passive: false, signal: ac.signal });

      swingBtn.addEventListener('click', function () {
        doSwing();
        if (swingBtn.blur) swingBtn.blur();
      }, { signal: ac.signal });

      newBtn.addEventListener('click', function () {
        startGame();
        if (newBtn.blur) newBtn.blur();
      }, { signal: ac.signal });

      retryBtn.addEventListener('click', function () {
        startGame();
        if (retryBtn.blur) retryBtn.blur();
      }, { signal: ac.signal });

      window.addEventListener('keydown', function (e) {
        if (!document.body.contains(canvas)) return;
        var k = e.key;
        if (k === 'ArrowLeft' || k === 'a' || k === 'A') { reticle.x = clamp(reticle.x - 12, ZONE.x0, ZONE.x1); e.preventDefault(); }
        else if (k === 'ArrowRight' || k === 'd' || k === 'D') { reticle.x = clamp(reticle.x + 12, ZONE.x0, ZONE.x1); e.preventDefault(); }
        else if (k === 'ArrowUp' || k === 'w' || k === 'W') { reticle.y = clamp(reticle.y - 12, ZONE.y0, ZONE.y1); e.preventDefault(); }
        else if (k === 'ArrowDown' || k === 's' || k === 'S') { reticle.y = clamp(reticle.y + 12, ZONE.y0, ZONE.y1); e.preventDefault(); }
        else if (k === ' ' || k === 'Enter') { doSwing(); e.preventDefault(); }
      }, { signal: ac.signal });

      /* ── 시작 ─────────────────────────────────────────── */
      updateHud();
      setPitchPanel(null);
      startGame();
      raf = window.requestAnimationFrame(frame);

      return {
        destroy: function () {
          destroyed = true;
          if (raf) window.cancelAnimationFrame(raf);
          try { ac.abort(); } catch (e) {}
        }
      };
    }
  });
})();
