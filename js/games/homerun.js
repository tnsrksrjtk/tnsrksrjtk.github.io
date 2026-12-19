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

  /* ── 구장 좌표 (포수 뒤·심판 눈높이의 낮은 다이나믹 시점) ───────────
     마운드(450, 296)는 멀리, 홈플레이트(450, 502)는 눈 앞에 — 원근감 있는 구도 */
  var WALL_Y = 150, WALL_B = 164;
  var ZONE = { x0: 412, x1: 488, y0: 332, y1: 426 };   // 76×94 — 더 아담하고 콤팩트한 스트라이크 존
  var ZCX = 450, ZCY = 379;
  var PLATE = { x: 450, y: 502 };
  var RELEASE = { x: 450, y: 254 };
  var MITT = { x: 458, y: 478 };
  var MOUND = { x: 450, y: 297, rx: 46, ry: 11 };
  var PITCHER_S = 0.72;       // 먼 마운드 위 투수 크기 배율
  var RET_R = 11;            // 스윗스팟 원 반지름 (존 축소에 비례)
  var CONTACT_D = 29;        // 스윗스팟 중심과 공 중심의 최대 타격 거리
  var CONTACT_MS = 210;      // 타이밍 최대 오차(ms)
  var PERFECT_D = 7;         // PERFECT 판정 반경(px)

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
    fastball: { id: 'fastball', name: '직구', color: '#ff5f6d', kmh: [147, 155], breakX: 0, breakY: -4.5, pow: 2.3, spinAng: Math.PI, spinSpd: 2.6, seamGap: 1.12,
      seam: '백스핀 · 실밥이 위로', desc: '빠르고 곧게! 살짝 떠오르는 듯한 포심' },
    curve: { id: 'curve', name: '커브', color: '#5aa9ff', kmh: [120, 130], breakX: -3, breakY: 27, pow: 2.5, spinAng: 0, spinSpd: 2.1, seamGap: 1.0,
      seam: '톱스핀 · 실밥이 아래로', desc: '높게 오다가 아래로 크게 휘며 떨어져요' },
    slider: { id: 'slider', name: '슬라이더', color: '#ffb23d', kmh: [132, 141], breakX: 22, breakY: 6, pow: 2.4, spinAng: -Math.PI / 2, spinSpd: 2.8, seamGap: 0.9,
      seam: '가로 회전 · 실밥이 오른쪽으로', desc: '빠르게 오른쪽으로 미끄러지며 떨어져요' },
    fork: { id: 'fork', name: '포크볼', color: '#c48bff', kmh: [129, 138], breakX: -1, breakY: 33, pow: 3.1, spinAng: 0, spinSpd: 3.6, seamGap: 0.66,
      seam: '빠른 톱스핀 · 홈 앞에서 뚝', desc: '직구처럼 오다가 홈 앞에서 뚝 떨어져요' },
    changeup: { id: 'changeup', name: '체인지업', color: '#56d98a', kmh: [124, 134], breakX: -11, breakY: 11.5, pow: 2.2, spinAng: 0.85, spinSpd: 1.3, seamGap: 1.38,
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
    var perfect = (d <= PERFECT_D && absErr <= 65);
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
    for (var row = 0; row < 6; row++) {
      var y = 66 + row * 14.2;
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
          /* 존 76×94 비율에 맞춘 코스 배분 (가장자리 여유 12·14px) */
          var bx0 = ZONE.x0 + 12, bx1 = ZONE.x1 - 12, by0 = ZONE.y0 + 14, by1 = ZONE.y1 - 14;
          var mx = (bx0 + bx1) / 2, my = (by0 + by1) / 2;
          if (id === 'fastball') P = { x: rand(bx0, bx1), y: rand(by0, my + 4) };
          else if (id === 'curve') P = { x: rand(bx0, bx1), y: rand(my - 3, by1) };
          else if (id === 'slider') P = { x: rand(mx + 2, bx1), y: rand(by0 + 5, by1) };
          else if (id === 'fork') P = { x: rand(bx0 + 4, bx1 - 4), y: rand(my, by1) };
          else P = { x: rand(bx0, mx), y: rand(by0 + 6, by1) };
        } else {
          var side = Math.floor(Math.random() * 3);
          if (side === 0) P = { x: ZONE.x0 - rand(4, 11), y: rand(ZONE.y0 + 15, ZONE.y1 - 15) };
          else if (side === 1) P = { x: ZONE.x1 + rand(4, 11), y: rand(ZONE.y0 + 15, ZONE.y1 - 15) };
          else P = { x: rand(ZONE.x0 + 18, ZONE.x1 - 18), y: ZONE.y1 + rand(5, 11) };
        }
        return { def: def, kmh: kmh, T: T, B: B, P: P, inZone: inZone, flightT: 0, swung: false, hit: false, spinPhase: Math.random() * 6 };
      }

      function pitchPos(p, ft) {
        var t = clamp(ft / p.T, 0, 1);
        var A = Math.pow(t, 1.15);
        var F = Math.pow(t, p.def.pow || 2.5);
        var x = RELEASE.x + (p.P.x - RELEASE.x - p.B.x) * A + p.B.x * F;
        var y = RELEASE.y + (p.P.y - RELEASE.y - p.B.y) * A + p.B.y * F;
        /* 원근: 먼 마운드에서 작게 출발 → 홈플레이트 앞에서 묵직하게 커진다 */
        var r = 3.4 + 6.2 * Math.pow(t, 1.5);
        return { x: x, y: y, r: r, t: t };
      }
      /* 포수의 미트: 들어오는 공의 코스에 맞춰 살짝 따라간다 (홈 앞 눈 가까이) */
      function catcherMitt(p) {
        var px = p && p.P ? p.P.x : 450, py = p && p.P ? p.P.y : 379;
        return {
          x: clamp(486 + (px - 450) * 0.36, 468, 512),
          y: clamp(462 + (py - 379) * 0.16, 450, 482)
        };
      }
      function pitchDrawPos(p, ft) {
        if (ft <= p.T) return pitchPos(p, ft);
        var k = clamp((ft - p.T) / 0.14, 0, 1);
        var m = catcherMitt(p);
        return { x: lerp(p.P.x, m.x, k), y: lerp(p.P.y, m.y, k), r: 9.6 + 2.0 * k, t: 1 };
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
          hitBall = { kind: 'hr', t: 0, dur: 1.25, x0: x0, y0: y0, cx: clamp(450 + (x0 - 450) * 1.5, 110, 790), cy: rand(6, 40), x1: clamp(450 + (x0 - 450) * 4 + rand(-70, 70), 120, 780), y1: -40, r0: 9.6, r1: 4.4, fw: false };
        } else if (out.kind === 'double') {
          hitBall = { kind: 'double', t: 0, dur: 0.95, x0: x0, y0: y0, cx: (x0 + (x0 < 450 ? 210 : 690)) / 2, cy: 120, x1: x0 < 450 ? rand(170, 250) : rand(650, 730), y1: 240, r0: 9.6, r1: 6.5 };
        } else if (out.kind === 'single') {
          hitBall = { kind: 'single', t: 0, dur: 0.7, x0: x0, y0: y0, cx: (x0 + (x0 < 450 ? 270 : 630)) / 2, cy: 220, x1: x0 < 450 ? rand(235, 305) : rand(595, 665), y1: 312, r0: 9.6, r1: 7.5 };
        } else if (out.kind === 'ground') {
          hitBall = { kind: 'ground', t: 0, dur: 0.55, x0: x0, y0: y0, cx: (x0 + (x0 < 450 ? 395 : 505)) / 2, cy: 430, x1: x0 < 450 ? rand(372, 420) : rand(480, 528), y1: 468, r0: 9.6, r1: 10 };
        } else {
          hitBall = { kind: 'foul', t: 0, dur: 0.8, x0: x0, y0: y0, cx: x0 < 450 ? 260 : 640, cy: 110, x1: x0 < 450 ? rand(40, 130) : rand(770, 860), y1: rand(230, 320), r0: 9.6, r1: 8 };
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
        var g = ctx.createLinearGradient(0, 0, 0, WALL_Y);
        g.addColorStop(0, '#070d2c'); g.addColorStop(0.55, '#22357e'); g.addColorStop(1, '#5d64c4');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        for (var i = 0; i < 26; i++) {
          var sx = (i * 173.3 + 31) % W, sy = 4 + (i * 37.7) % 44;
          var tw = 0.5 + 0.5 * Math.sin(time * 2 + i * 1.7);
          ctx.globalAlpha = 0.18 + 0.5 * tw * (1 - sy / 90);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(sx, sy, 2, 2);
        }
        ctx.globalAlpha = 1;
      }

      function drawLightTower(x, y) {
        ctx.strokeStyle = '#2b3670'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(x, 60); ctx.lineTo(x, y + 16); ctx.stroke();
        ctx.fillStyle = '#1a2352'; rr(ctx, x - 24, y - 4, 48, 22, 5); ctx.fill();
        for (var c = 0; c < 3; c++) {
          for (var r = 0; r < 2; r++) {
            var lx = x - 15 + c * 15, ly = y + 2 + r * 9;
            var glow = 0.75 + 0.25 * Math.sin(time * 3 + c + r);
            var gg = ctx.createRadialGradient(lx, ly, 1, lx, ly, 12);
            gg.addColorStop(0, 'rgba(255,250,210,' + (0.85 * glow) + ')');
            gg.addColorStop(1, 'rgba(255,240,180,0)');
            ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(lx, ly, 12, 0, TAU); ctx.fill();
            ctx.fillStyle = '#fffbe0'; ctx.beginPath(); ctx.arc(lx, ly, 2.8, 0, TAU); ctx.fill();
          }
        }
      }

      function drawScoreboard() {
        var x = 344, y = 4, w = 212, h = 49;
        ctx.fillStyle = '#070c26'; rr(ctx, x, y, w, h, 7); ctx.fill();
        ctx.strokeStyle = '#ffcf3d'; ctx.lineWidth = 2.2; ctx.stroke();
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffe27a'; ctx.font = '900 15px ' + MONO;
        ctx.fillText('DONG-GU PARK', x + w / 2, y + 13);
        ctx.fillStyle = '#8fc7ff'; ctx.font = '800 8px ' + MONO;
        ctx.fillText('HOME RUN DERBY', x + w / 2, y + 25);
        ctx.fillStyle = '#fff'; ctx.font = '900 11px ' + MONO;
        ctx.fillText('STAGE ' + stage + '  ·  HR ' + stageHr + '/' + stageCfg(stage).goal, x + w / 2, y + 38);
      }

      function drawStadium() {
        /* 스탠드 (낮은 카메라 — 담장 위로 관중석이 낮게 깔린다) */
        ctx.fillStyle = '#0d1340'; ctx.fillRect(0, 56, W, WALL_Y - 56);
        var sg = ctx.createLinearGradient(0, 56, 0, WALL_Y);
        sg.addColorStop(0, 'rgba(70,92,200,.55)'); sg.addColorStop(1, 'rgba(18,24,78,.08)');
        ctx.fillStyle = sg; ctx.fillRect(0, 56, W, WALL_Y - 56);
        /* 관중 */
        for (var i = 0; i < CROWD.length; i++) {
          var c = CROWD[i];
          var jy = crowdJumpT > 0 ? Math.abs(Math.sin(time * 11 + c.ph)) * 5.0 : 0;
          ctx.fillStyle = c.c;
          ctx.globalAlpha = 0.88;
          ctx.beginPath(); ctx.arc(c.x, c.y - jy, c.r, 0, TAU); ctx.fill();
        }
        ctx.globalAlpha = 1;
        /* 난간 */
        ctx.fillStyle = '#3f56b8'; ctx.fillRect(0, 52, W, 4);
        /* 스코어보드 · 조명탑 */
        drawScoreboard();
        drawLightTower(92, 16);
        drawLightTower(W - 92, 16);
        /* 외야 담장 */
        var wg = ctx.createLinearGradient(0, WALL_Y, 0, WALL_B);
        wg.addColorStop(0, '#155a3e'); wg.addColorStop(1, '#0d3f2c');
        ctx.fillStyle = wg; ctx.fillRect(0, WALL_Y, W, WALL_B - WALL_Y);
        ctx.fillStyle = '#ffe27a'; ctx.fillRect(0, WALL_Y, W, 2.5);
        ctx.fillStyle = 'rgba(255,255,255,.82)'; ctx.font = '900 9px ' + MONO; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('DONG-GU PARK  ★  HOME RUN DERBY  ★  DONG-GU PARK  ★  HOME RUN DERBY', W / 2, WALL_Y + 8);
        ctx.fillStyle = '#8fe5c0'; ctx.font = '800 8px ' + MONO;
        ctx.fillText('95m', 86, WALL_Y + 8); ctx.fillText('120m', W - 86, WALL_Y + 8);
        /* 파울 폴 */
        ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(30, WALL_Y); ctx.lineTo(30, 88); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(W - 30, WALL_Y); ctx.lineTo(W - 30, 88); ctx.stroke();
      }

      function drawField() {
        /* 외야 잔디 */
        var g = ctx.createLinearGradient(0, WALL_B, 0, 300);
        g.addColorStop(0, '#1f8047'); g.addColorStop(0.55, '#2aa158'); g.addColorStop(1, '#2d9f57');
        ctx.fillStyle = g; ctx.fillRect(0, WALL_B, W, H - WALL_B);
        /* 잔디 줄무늬 — 멀수록 촘촘하고 앞으로 올수록 넓어지는 원근 */
        for (var i = 0; i < 9; i++) {
          if (i % 2 !== 0) continue;
          var y0 = WALL_B + (Math.pow(i / 9, 1.9)) * (330 - WALL_B);
          var y1 = WALL_B + (Math.pow((i + 1) / 9, 1.9)) * (330 - WALL_B);
          ctx.fillStyle = 'rgba(255,255,255,.06)';
          ctx.fillRect(0, y0, W, Math.max(1.5, y1 - y0));
        }
        /* 내야 흙 (홈플레이트를 감싸는 부채꼴) */
        var dg = ctx.createLinearGradient(0, 262, 0, H);
        dg.addColorStop(0, '#c9915b'); dg.addColorStop(0.5, '#b97c46'); dg.addColorStop(1, '#96592f');
        ctx.fillStyle = dg;
        ctx.beginPath();
        ctx.moveTo(22, H);
        ctx.quadraticCurveTo(74, 300, 286, 278);
        ctx.quadraticCurveTo(450, 264, 614, 278);
        ctx.quadraticCurveTo(826, 300, 878, H);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(90,50,18,.35)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(22, H); ctx.quadraticCurveTo(74, 300, 286, 278); ctx.quadraticCurveTo(450, 264, 614, 278); ctx.quadraticCurveTo(826, 300, 878, H); ctx.stroke();
        /* 베이스 패스 (홈 → 1루 / 3루) — 원근으로 좁아지는 사선 */
        var B1 = { x: 712, y: 362 }, B3 = { x: 188, y: 362 };
        ctx.strokeStyle = 'rgba(255,238,214,.30)'; ctx.lineWidth = 9;
        ctx.beginPath(); ctx.moveTo(PLATE.x + 8, PLATE.y - 4); ctx.lineTo(B1.x, B1.y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(PLATE.x - 8, PLATE.y - 4); ctx.lineTo(B3.x, B3.y); ctx.stroke();
        /* 베이스 */
        drawBase(B1.x, B1.y, 6); drawBase(B3.x, B3.y, 6);
        /* 페어 라인 — 홈에서 외야 담장까지 원근 수렴 */
        ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(PLATE.x - 2, PLATE.y - 6); ctx.lineTo(44, WALL_B); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(PLATE.x + 2, PLATE.y - 6); ctx.lineTo(W - 44, WALL_B); ctx.stroke();
        /* 타자 박스 (원근 사다리꼴) */
        ctx.strokeStyle = 'rgba(255,255,255,.30)'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(282, 462); ctx.lineTo(340, 458); ctx.lineTo(348, 522); ctx.lineTo(272, 526); ctx.closePath(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(618, 462); ctx.lineTo(560, 458); ctx.lineTo(552, 522); ctx.lineTo(628, 526); ctx.closePath(); ctx.stroke();
        /* 홈 플레이트 */
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(PLATE.x - 16, PLATE.y - 6); ctx.lineTo(PLATE.x + 16, PLATE.y - 6);
        ctx.lineTo(PLATE.x + 16, PLATE.y + 2); ctx.lineTo(PLATE.x, PLATE.y + 12); ctx.lineTo(PLATE.x - 16, PLATE.y + 2);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(20,26,60,.45)'; ctx.lineWidth = 1.5; ctx.stroke();
        /* 마운드 (멀리 — 작고 낮게) */
        ctx.fillStyle = 'rgba(0,0,0,.18)';
        ctx.beginPath(); ctx.ellipse(450, 301, 48, 11, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#cf9558';
        ctx.beginPath(); ctx.ellipse(MOUND.x, MOUND.y, MOUND.rx, MOUND.ry, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#dcaa70';
        ctx.beginPath(); ctx.ellipse(MOUND.x, MOUND.y - 3, MOUND.rx - 12, MOUND.ry - 5, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.fillRect(440, MOUND.y - 5, 20, 2.6);
        ctx.fillStyle = 'rgba(120,70,30,.55)'; ctx.fillRect(440, MOUND.y - 2.8, 20, 1.1);
      }
      function drawBase(x, y, s) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#fff'; ctx.fillRect(-s, -s * 0.55, s * 2, s * 1.1);
        ctx.strokeStyle = 'rgba(20,26,60,.35)'; ctx.lineWidth = 1.3; ctx.strokeRect(-s, -s * 0.55, s * 2, s * 1.1);
        ctx.restore();
      }

      /* ── 인체 그리기 도우미: 원통형으로 좁아지는 팔다리(캡슐) ── */
      function taper(x1, y1, x2, y2, r1, r2, fill) {
        var dx = x2 - x1, dy = y2 - y1, L = Math.sqrt(dx * dx + dy * dy);
        var steps = Math.max(2, Math.min(14, Math.ceil(L / Math.max(1, Math.min(r1, r2) * 0.8))));
        ctx.fillStyle = fill;
        for (var i = 0; i <= steps; i++) {
          var t = i / steps;
          ctx.beginPath();
          ctx.arc(x1 + dx * t, y1 + dy * t, r1 + (r2 - r1) * t, 0, TAU);
          ctx.fill();
        }
      }

      /* ── 포수 뒷모습 (심판 바로 앞 — 화면 아래 중앙을 크게 차지) ──
         헬멧 뒤통수·통풍구멍·넥가드·마스크 스트랩, 어깨 패드, 빨간 가슴 프로텍터 등판,
         공 코스를 따라 올라가는 미트 팔까지 디테일하게 그린다 */
      function drawCatcher() {
        var m = (pitch && (phase === 'flight' || phase === 'result')) ? catcherMitt(pitch) : catcherMitt(null);
        var bob = Math.sin(time * 1.9) * 1.1;
        var x = 452, bottom = H + 8;
        ctx.save();
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';

        /* ── 어깨·등 (남색 유니폼 + 핀스트라이프) ── */
        var bg = ctx.createLinearGradient(x - 70, 500, x + 70, bottom);
        bg.addColorStop(0, '#22398f'); bg.addColorStop(0.5, '#1a2c74'); bg.addColorStop(1, '#0e1848');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.moveTo(x - 76, bottom);
        ctx.quadraticCurveTo(x - 74, 524 + bob, x - 44, 509 + bob);
        ctx.quadraticCurveTo(x - 18, 498 + bob, x, 498 + bob);
        ctx.quadraticCurveTo(x + 18, 498 + bob, x + 44, 509 + bob);
        ctx.quadraticCurveTo(x + 74, 524 + bob, x + 76, bottom);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(140,170,255,.30)'; ctx.lineWidth = 1.6; ctx.stroke();
        /* 핀스트라이프 */
        ctx.save(); ctx.clip();
        ctx.strokeStyle = 'rgba(225,235,255,.16)'; ctx.lineWidth = 1.6;
        for (var v = -6; v <= 6; v++) { ctx.beginPath(); ctx.moveTo(x + v * 11, 496); ctx.lineTo(x + v * 13, 572); ctx.stroke(); }
        ctx.restore();

        /* 어깨 패드 (양쪽) */
        for (var sd = -1; sd <= 1; sd += 2) {
          var pg = ctx.createLinearGradient(x + sd * 26, 504, x + sd * 60, 536);
          pg.addColorStop(0, '#314db4'); pg.addColorStop(1, '#16256b');
          ctx.fillStyle = pg;
          ctx.beginPath(); ctx.ellipse(x + sd * 47, 519 + bob, 23, 15.5, sd * 0.35, 0, TAU); ctx.fill();
          ctx.strokeStyle = 'rgba(255,210,77,.45)'; ctx.lineWidth = 1.5; ctx.stroke();
          ctx.strokeStyle = 'rgba(8,14,48,.5)'; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(x + sd * 32, 514 + bob); ctx.quadraticCurveTo(x + sd * 47, 508 + bob, x + sd * 62, 521 + bob); ctx.stroke();
        }

        /* ── 가슴 프로텍터 등판 (빨간 보호대 · 가로 리브 · 중심선) ── */
        var tg = ctx.createLinearGradient(x - 26, 504, x + 26, 568);
        tg.addColorStop(0, '#d63a4e'); tg.addColorStop(0.5, '#b62a3d'); tg.addColorStop(1, '#8c1c2e');
        ctx.fillStyle = tg;
        rr(ctx, x - 25, 505 + bob, 50, 68, 12); ctx.fill();
        ctx.strokeStyle = 'rgba(20,10,24,.55)'; ctx.lineWidth = 1.8; ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.24)'; ctx.lineWidth = 1.7;
        for (var r = 0; r < 4; r++) {
          ctx.beginPath(); ctx.moveTo(x - 20, 518 + bob + r * 11.5); ctx.lineTo(x + 20, 518 + bob + r * 11.5); ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(20,10,24,.5)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(x, 506 + bob); ctx.lineTo(x, 571); ctx.stroke();
        /* 어깨 스트랩 */
        ctx.strokeStyle = '#7c1626'; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(x - 22, 510 + bob); ctx.lineTo(x - 41, 513 + bob); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + 22, 510 + bob); ctx.lineTo(x + 41, 513 + bob); ctx.stroke();

        /* ── 머리: 헬멧 뒤통수 + 통풍구멍 + 넥가드 + 마스크 스트랩 ── */
        var hy = 470 + bob;
        /* 목덜미 */
        ctx.fillStyle = '#e2b184';
        rr(ctx, x - 12, hy + 19, 24, 13, 7); ctx.fill();
        /* 헬멧 뒤통수 */
        var hg = ctx.createRadialGradient(x - 8, hy - 10, 4, x, hy, 30);
        hg.addColorStop(0, '#3552bd'); hg.addColorStop(0.6, '#1b2f80'); hg.addColorStop(1, '#101d55');
        ctx.fillStyle = hg;
        ctx.beginPath(); ctx.ellipse(x - 1, hy, 24, 25, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(6,10,38,.65)'; ctx.lineWidth = 2; ctx.stroke();
        /* 패널 이음선 */
        ctx.strokeStyle = 'rgba(8,14,50,.5)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x - 1, hy - 24); ctx.quadraticCurveTo(x - 8, hy, x - 2, hy + 24); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x - 1, hy - 24); ctx.quadraticCurveTo(x + 9, hy, x + 4, hy + 24); ctx.stroke();
        /* 통풍 구멍 */
        ctx.fillStyle = 'rgba(6,10,34,.75)';
        for (var v2 = 0; v2 < 3; v2++) { ctx.beginPath(); ctx.ellipse(x - 12 + v2 * 9, hy + 2, 2.1, 3.5, 0, 0, TAU); ctx.fill(); }
        ctx.beginPath(); ctx.ellipse(x - 2, hy + 11.5, 2.6, 1.8, 0, 0, TAU); ctx.fill();
        /* 헬멧 광택 */
        ctx.fillStyle = 'rgba(150,180,255,.34)';
        ctx.beginPath(); ctx.ellipse(x - 10, hy - 13, 11, 5, -0.4, 0, TAU); ctx.fill();
        /* 넥가드 (헬멧 뒤 보호대) */
        ctx.fillStyle = '#c8283c';
        ctx.beginPath(); ctx.moveTo(x - 12, hy + 20); ctx.quadraticCurveTo(x, hy + 27, x + 12, hy + 20); ctx.lineTo(x + 9, hy + 27); ctx.quadraticCurveTo(x, hy + 32, x - 9, hy + 27); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(20,10,24,.5)'; ctx.lineWidth = 1.2; ctx.stroke();
        /* 마스크 스트랩 (헬멧 옆으로) */
        ctx.strokeStyle = '#cfd8ff'; ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.moveTo(x - 24, hy + 3); ctx.lineTo(x - 34, hy + 14); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + 22, hy + 3); ctx.lineTo(x + 32, hy + 14); ctx.stroke();
        ctx.fillStyle = '#eef2ff';
        ctx.beginPath(); ctx.arc(x - 24, hy + 3, 3.1, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(x + 22, hy + 3, 3.1, 0, TAU); ctx.fill();
        /* 귀덮개 */
        ctx.fillStyle = '#1b2f80';
        ctx.beginPath(); ctx.ellipse(x - 25, hy + 4, 4.2, 7.4, -0.1, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(x + 24, hy + 4, 4.2, 7.4, 0.1, 0, TAU); ctx.fill();

        /* ── 미트 팔 (오른쪽 어깨 → 미트) ── */
        var shx = x + 46, shy = 521 + bob;
        taper(shx, shy, lerp(shx, m.x, 0.45) + 8, lerp(shy, m.y + 8, 0.45), 13, 10.5, '#22398f');
        taper(shx + 5, shy, lerp(shx, m.x, 0.4) + 9, lerp(shy, m.y + 8, 0.4), 5, 4, 'rgba(8,14,48,.5)');
        /* 팔뚝(피부) */
        taper(lerp(shx, m.x, 0.42) + 8, lerp(shy, m.y + 8, 0.42), m.x - 2, m.y + 9, 8.6, 6.8, '#eab584');
        taper(lerp(shx, m.x, 0.42) + 12, lerp(shy, m.y + 8, 0.42), m.x + 1, m.y + 10, 3.4, 2.8, 'rgba(150,84,40,.3)');
        /* 손목 보호대 */
        taper(lerp(shx, m.x, 0.80), lerp(shy, m.y + 9, 0.80), lerp(shx, m.x, 0.94), lerp(shy, m.y + 9, 0.94), 7.2, 6.8, '#dfe6ff');
        /* 미트 (공 코스를 따라 움직인다) */
        var mg = ctx.createRadialGradient(m.x - 6, m.y - 7, 2, m.x, m.y, 22);
        mg.addColorStop(0, '#c98548'); mg.addColorStop(0.65, '#9a622e'); mg.addColorStop(1, '#6a3c16');
        ctx.fillStyle = mg;
        ctx.beginPath(); ctx.ellipse(m.x, m.y, 21, 19, -0.25, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#3f2208'; ctx.lineWidth = 2.2; ctx.stroke();
        ctx.fillStyle = '#4a280c';
        ctx.beginPath(); ctx.ellipse(m.x + 1, m.y + 1.5, 11.5, 9, -0.25, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(255,220,170,.8)'; ctx.lineWidth = 1.7;
        ctx.beginPath(); ctx.arc(m.x, m.y - 2.5, 15.5, Math.PI * 1.12, Math.PI * 1.9); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(m.x + 4, m.y - 17); ctx.lineTo(m.x + 12, m.y - 20.5); ctx.lineTo(m.x + 16, m.y - 10); ctx.stroke();
        ctx.strokeStyle = 'rgba(63,34,8,.55)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(m.x - 13, m.y - 8); ctx.lineTo(m.x - 5, m.y + 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(m.x - 15, m.y + 1); ctx.lineTo(m.x - 6, m.y + 9); ctx.stroke();

        ctx.restore();
      }

      /* ── 먼 마운드 위 투수: 진짜 야구 선수 비율(7.5등신)·유니폼·와인드업 → 팔로우 스루 ── */
      function pitcherArmHand(w, follow) {
        /* 화면 좌표 기준 손 위치. 오른손잡이 투수 — 던지는 팔은 보는 쪽 왼편 */
        if (follow) {
          var kf = easeOut(clamp(phaseT / 0.32, 0, 1));
          return { x: lerp(RELEASE.x, 468, kf), y: lerp(RELEASE.y + 2, 292, kf) };
        }
        if (w < 0.22) return { x: 445, y: 243 };                                                                  // 세트 포즈 (글러브 앞쪽)
        if (w < 0.5) { var k1 = easeOut((w - 0.22) / 0.28); return { x: lerp(445, 437, k1), y: lerp(243, 255, k1) }; }   // 레그킥: 팔 내리며 뒤로
        if (w < 0.78) { var k2 = easeOut((w - 0.5) / 0.28); return { x: lerp(437, 435, k2), y: lerp(255, 218, k2) }; }  // 팔을 위로 크게 들며 코킹
        var k3 = (w - 0.78) / 0.22;
        return { x: lerp(435, RELEASE.x, k3 * k3), y: lerp(218, RELEASE.y + 2, k3 * k3) };                        // 앞으로 채며 릴리스
      }

      function drawPitcher() {
        var cx = MOUND.x, feet = MOUND.y + 1, s = PITCHER_S;
        var w = 1, follow = false;
        if (phase === 'windup') { w = clamp(phaseT / windupDur, 0, 1); }
        else if (phase === 'flight' || phase === 'result' || phase === 'stagebreak') { follow = true; }
        else { w = 0; }
        if (phase === 'over') { w = 0; }

        function X(lx) { return cx + lx * s; }
        function Y(ly) { return feet + ly * s; }

        var SKIN = '#f0c193', SKIN_D = 'rgba(150,84,40,.30)', SKIN_H = 'rgba(255,234,204,.55)';
        var JER = '#3154cc', JER_D = 'rgba(8,14,60,.45)';
        var PANTS = '#eef1f8', PANTS_D = 'rgba(40,52,110,.30)';

        /* 그림자 */
        ctx.fillStyle = 'rgba(0,0,0,.28)';
        ctx.beginPath(); ctx.ellipse(cx + 1, feet + 1, 29 * s, 7 * s, 0, 0, TAU); ctx.fill();

        var kicking = (!follow && phase === 'windup');
        var lift = kicking ? Math.sin(clamp(w / 0.58, 0, 1) * Math.PI) : 0;         // 레그킥(다리 들어올림)
        var strideK = kicking ? clamp((w - 0.5) / 0.42, 0, 1) : (follow ? 1 : 0);   // 스트라이드(앞다리 착지)
        var lean = follow ? clamp(phaseT / 0.3, 0, 1) * 5 : (kicking ? (w < 0.45 ? -w * 5 : (w - 0.45) * 10) : 0);
        var bodyDx = (lean * 0.35) * s;
        var idle = Math.sin(time * 1.9) * 0.5 * s;

        ctx.save();
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';

        /* ── 뒷다리 (축발, 보는 쪽 왼쪽) ── */
        var bhx = -5.5, bhy = -50, bkx = -7.5, bky = -26, bfx = -8.5, bfy = -3;
        taper(X(bhx) + bodyDx * 0.4, Y(bhy), X(bkx), Y(bky) + idle, 6.2 * s, 5.0 * s, PANTS);
        taper(X(bkx), Y(bky) + idle, X(bfx), Y(bfy), 4.9 * s, 4.1 * s, '#e6eaf4');
        taper(X(bkx) + 2.6 * s, Y(bky) + idle, X(bfx) + 2.2 * s, Y(bfy), 2.8 * s, 2.3 * s, PANTS_D);
        /* 파란 양말 + 흰 줄 */
        taper(X(bfx), Y(-15), X(bfx), Y(-4.5), 3.5 * s, 3.2 * s, '#22378f');
        taper(X(bfx), Y(-12.6), X(bfx), Y(-11.2), 3.6 * s, 3.6 * s, '#f2f5ff');
        /* 클리트 */
        ctx.fillStyle = '#161e4c';
        ctx.beginPath(); ctx.ellipse(X(bfx) - 1.2 * s, Y(-1.8), 7.4 * s, 3.3 * s, -0.06, 0, TAU); ctx.fill();
        ctx.fillStyle = '#e9eeff';
        ctx.fillRect(X(bfx) - 6.8 * s, Y(-3.3), 10 * s, 1.3 * s);
        ctx.fillStyle = 'rgba(255,255,255,.20)';
        ctx.beginPath(); ctx.ellipse(X(bfx) - 3.2 * s, Y(-2.6), 3.0 * s, 1.0 * s, -0.1, 0, TAU); ctx.fill();

        /* ── 앞다리 (보는 쪽 오른쪽) — 레그킥 → 스트라이드 착지 ── */
        var fhx = 5.5, fhy = -50;
        if (lift > 0.04 && strideK < 0.15) {
          var kx2 = 8 + lift * 15, ky2 = -34 - lift * 16;
          taper(X(fhx), Y(fhy), X(kx2), Y(ky2), 6.3 * s, 5.2 * s, '#f5f7fc');
          taper(X(kx2), Y(ky2), X(kx2 + lift * 5), Y(ky2 + 16 + (1 - lift) * 7), 5.0 * s, 4.0 * s, PANTS);
          taper(X(kx2), Y(ky2 + 8), X(kx2 + lift * 5), Y(ky2 + 15 + (1 - lift) * 6), 3.4 * s, 3.1 * s, '#22378f');
          ctx.fillStyle = '#161e4c';
          ctx.beginPath(); ctx.ellipse(X(kx2 + lift * 6), Y(ky2 + 19 + (1 - lift) * 7), 7.2 * s, 3.2 * s, 0.25, 0, TAU); ctx.fill();
        } else {
          var fprog = easeOut(strideK);
          var fx2 = lerp(9, 21, fprog), fkx = lerp(6.5, 15.5, fprog);
          taper(X(fhx), Y(fhy), X(fkx), Y(-26), 6.3 * s, 5.1 * s, '#f5f7fc');
          taper(X(fkx), Y(-26), X(fx2), Y(-3), 5.0 * s, 4.1 * s, PANTS);
          taper(X(fkx) + 2.6 * s, Y(-26), X(fx2) + 2.2 * s, Y(-3), 2.8 * s, 2.3 * s, PANTS_D);
          taper(X(fx2), Y(-15), X(fx2), Y(-4.5), 3.5 * s, 3.2 * s, '#22378f');
          taper(X(fx2), Y(-12.6), X(fx2), Y(-11.2), 3.6 * s, 3.6 * s, '#f2f5ff');
          ctx.fillStyle = '#161e4c';
          ctx.beginPath(); ctx.ellipse(X(fx2) + 1.4 * s, Y(-1.8), 7.6 * s, 3.4 * s, 0.05, 0, TAU); ctx.fill();
          ctx.fillStyle = '#e9eeff';
          ctx.fillRect(X(fx2) - 4 * s, Y(-3.3), 10 * s, 1.3 * s);
        }

        /* ── 몸통: 파란 유니폼 + 핀스트라이프 + 가슴 마크 (허리 기준으로 회전) ── */
        ctx.save();
        ctx.translate(cx + bodyDx, feet);
        ctx.rotate((lean * 0.9 + (kicking && w < 0.5 ? -w * 3 : 0)) * 0.012);
        ctx.translate(0, -52 * s + idle * 0.5);

        /* 바지 허리·엉덩이 */
        ctx.fillStyle = '#f0f3fa';
        rr(ctx, -11.5 * s, -3 * s, 23 * s, 13 * s, 5 * s); ctx.fill();
        ctx.fillStyle = PANTS_D;
        rr(ctx, 5.2 * s, -3 * s, 6.3 * s, 13 * s, 4 * s); ctx.fill();
        /* 벨트 */
        ctx.fillStyle = '#141b48'; ctx.fillRect(-11.5 * s, -5.5 * s, 23 * s, 3.6 * s);
        ctx.fillStyle = '#ffd24d'; ctx.fillRect(-1.8 * s, -5.5 * s, 3.6 * s, 3.6 * s);

        /* 저지 상체 (어깨 → 허리로 좁아지는 핏) */
        var jg = ctx.createLinearGradient(-15 * s, 0, 15 * s, 0);
        jg.addColorStop(0, '#223fa8'); jg.addColorStop(0.42, '#3a62e0'); jg.addColorStop(1, '#1d368f');
        ctx.fillStyle = jg;
        ctx.beginPath();
        ctx.moveTo(-10.2 * s, -5 * s);
        ctx.quadraticCurveTo(-12 * s, -22 * s, -15.6 * s, -33 * s);
        ctx.quadraticCurveTo(-16.5 * s, -40 * s, -11 * s, -41.5 * s);
        ctx.quadraticCurveTo(0, -44 * s, 11 * s, -41.5 * s);
        ctx.quadraticCurveTo(16.5 * s, -40 * s, 15.6 * s, -33 * s);
        ctx.quadraticCurveTo(12 * s, -22 * s, 10.2 * s, -5 * s);
        ctx.closePath(); ctx.fill();
        /* 핀스트라이프 */
        ctx.save(); ctx.clip();
        ctx.strokeStyle = 'rgba(235,242,255,.42)'; ctx.lineWidth = Math.max(0.7, 0.85 * s);
        for (var v = -4; v <= 4; v++) {
          ctx.beginPath(); ctx.moveTo(v * 3.4 * s, -44 * s); ctx.lineTo(v * 2.7 * s, -3 * s); ctx.stroke();
        }
        /* 옆구리 음영 · 가슴 광택 */
        ctx.fillStyle = 'rgba(8,14,60,.28)';
        ctx.beginPath(); ctx.moveTo(8 * s, -40 * s); ctx.lineTo(17 * s, -33 * s); ctx.lineTo(11 * s, -4 * s); ctx.lineTo(6 * s, -4 * s); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(150,180,255,.20)';
        ctx.beginPath(); ctx.moveTo(-9 * s, -38 * s); ctx.lineTo(-3 * s, -42 * s); ctx.lineTo(-2 * s, -6 * s); ctx.lineTo(-8 * s, -6 * s); ctx.closePath(); ctx.fill();
        ctx.restore();
        /* 칼라 + 단추 라인 */
        ctx.strokeStyle = '#ffd24d'; ctx.lineWidth = Math.max(1, 1.2 * s);
        ctx.beginPath(); ctx.moveTo(-5.5 * s, -42 * s); ctx.quadraticCurveTo(0, -36 * s, 5.5 * s, -42 * s); ctx.stroke();
        ctx.strokeStyle = 'rgba(10,16,60,.45)'; ctx.lineWidth = Math.max(0.7, 0.6 * s);
        ctx.beginPath(); ctx.moveTo(0, -37 * s); ctx.lineTo(0, -5 * s); ctx.stroke();
        /* 가슴 팀 마크 · 등번호 */
        ctx.fillStyle = 'rgba(255,255,255,.92)';
        ctx.font = '900 ' + (8.6 * s).toFixed(1) + 'px ' + MONO;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('DG', 0, -21 * s);
        ctx.fillStyle = '#ffd24d'; ctx.fillRect(-4.2 * s, -17.6 * s, 8.4 * s, 1.5 * s);
        ctx.restore();

        /* ── 글러브 팔 (보는 쪽 오른편) — 가슴 앞쪽으로 접어 글러브를 낀다 ── */
        var gSh = { x: X(12.5) + bodyDx, y: Y(-88) };
        var gEl = { x: X(19.5) + bodyDx + lift * 3, y: Y(-72) - lift * 2 };
        var gHd = { x: X(16) + bodyDx + lift * 4, y: Y(-63) - lift * 3 };
        if (follow) { gHd.x = X(13) + bodyDx; gHd.y = Y(-58); gEl.x = X(20) + bodyDx; gEl.y = Y(-70); }
        taper(gSh.x, gSh.y, gEl.x, gEl.y, 4.4 * s, 3.7 * s, JER);
        taper(gEl.x, gEl.y, gHd.x, gHd.y, 3.2 * s, 2.8 * s, SKIN);
        taper(gEl.x + 1.6 * s, gEl.y, gHd.x + 1.4 * s, gHd.y, 1.6 * s, 1.3 * s, SKIN_D);
        taper(lerp(gEl.x, gHd.x, 0.82), lerp(gEl.y, gHd.y, 0.82), lerp(gEl.x, gHd.x, 0.95), lerp(gEl.y, gHd.y, 0.95), 3.0 * s, 3.0 * s, '#e8edff');
        /* 글러브 (가죽 미트 + 손가락 칸 + 웰팅) */
        var gg = ctx.createRadialGradient(gHd.x - 1 * s, gHd.y - 2 * s, 0.5, gHd.x, gHd.y, 8.5 * s);
        gg.addColorStop(0, '#c98749'); gg.addColorStop(1, '#75411a');
        ctx.fillStyle = gg;
        ctx.beginPath(); ctx.ellipse(gHd.x + 1.5 * s, gHd.y + 1 * s, 7.4 * s, 8.8 * s, 0.16, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#3f2208'; ctx.lineWidth = Math.max(0.8, 1.2 * s); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,224,174,.78)'; ctx.lineWidth = Math.max(0.6, 0.8 * s);
        ctx.beginPath(); ctx.moveTo(gHd.x - 1.5 * s, gHd.y - 4 * s); ctx.lineTo(gHd.x + 5 * s, gHd.y - 2.5 * s); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(gHd.x - 1 * s, gHd.y + 0.5 * s); ctx.lineTo(gHd.x + 6 * s, gHd.y + 1.5 * s); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(gHd.x - 0.5 * s, gHd.y + 5 * s); ctx.lineTo(gHd.x + 5 * s, gHd.y + 5.5 * s); ctx.stroke();

        /* ── 던지는 팔 (보는 쪽 왼편) ── */
        var hand = pitcherArmHand(w, follow);
        var tSh = { x: X(-12.5) + bodyDx, y: Y(-88) };
        var mxp = (tSh.x + hand.x) / 2, myp = (tSh.y + hand.y) / 2;
        var dxa = hand.x - tSh.x, dya = hand.y - tSh.y, dlen = Math.sqrt(dxa * dxa + dya * dya) || 1;
        var nx = -dya / dlen, ny = dxa / dlen;
        var bend = (follow ? 5 : 8) * s * (w > 0.5 && w < 0.82 && !follow ? -1 : 1);
        var elbow = { x: mxp + nx * bend, y: myp + ny * bend };
        taper(tSh.x, tSh.y, elbow.x, elbow.y, 4.5 * s, 3.8 * s, JER);       // 소매
        taper(elbow.x, elbow.y, hand.x, hand.y, 3.2 * s, 2.6 * s, SKIN);    // 팔뚝
        taper(elbow.x - 1.5 * s, elbow.y, hand.x - 1.2 * s, hand.y, 1.5 * s, 1.2 * s, SKIN_D);
        /* 소매 띠 */
        taper(lerp(elbow.x, tSh.x, 0.10), lerp(elbow.y, tSh.y, 0.10), lerp(elbow.x, tSh.x, 0.22), lerp(elbow.y, tSh.y, 0.22), 4.1 * s, 4.1 * s, '#ffd24d');
        /* 손 */
        ctx.fillStyle = SKIN;
        ctx.beginPath(); ctx.arc(hand.x, hand.y, 3.6 * s, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(20,26,60,.4)'; ctx.lineWidth = Math.max(0.6, 0.8 * s); ctx.stroke();

        /* ── 머리 + 모자 (7.5등신 비율: 머리를 살짝 작고 각지게) ── */
        var hdx = X(0) + bodyDx + lean * 0.15 * s, hdy = Y(-108) + idle;
        /* 목 (몸통 위로 살짝 길게 그어 머리와 칼라를 잇는다) */
        taper(hdx, hdy + 4, hdx, Y(-84), 3.2 * s, 4.3 * s, '#dcaa78');
        ctx.save();
        ctx.translate(hdx, hdy);
        ctx.scale(0.8, 0.8);
        /* 목(안쪽) */
        taper(0, 9 * s, 0, 4 * s, 3.6 * s, 3.9 * s, '#e0ae7e');
        /* 귀 */
        ctx.fillStyle = '#eab582';
        ctx.beginPath(); ctx.ellipse(-7.2 * s, 1.5 * s, 1.8 * s, 2.8 * s, 0.1, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(7.2 * s, 1.5 * s, 1.8 * s, 2.8 * s, -0.1, 0, TAU); ctx.fill();
        /* 얼굴 (턱선 있는 형태 + 명암) */
        var fg = ctx.createLinearGradient(-7 * s, -6 * s, 6 * s, 8 * s);
        fg.addColorStop(0, '#f6cfa4'); fg.addColorStop(0.55, '#eec091'); fg.addColorStop(1, '#d9a273');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(-6.6 * s, -3 * s);
        ctx.quadraticCurveTo(-6.9 * s, 4 * s, -3.6 * s, 7.2 * s);
        ctx.quadraticCurveTo(0, 9.2 * s, 3.6 * s, 7.2 * s);
        ctx.quadraticCurveTo(6.9 * s, 4 * s, 6.6 * s, -3 * s);
        ctx.quadraticCurveTo(6.6 * s, -8.4 * s, 0, -8.6 * s);
        ctx.quadraticCurveTo(-6.6 * s, -8.4 * s, -6.6 * s, -3 * s);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(60,36,20,.35)'; ctx.lineWidth = Math.max(0.5, 0.5 * s); ctx.stroke();
        /* 눈·눈썹·코·입 */
        ctx.fillStyle = '#1c2444';
        ctx.beginPath(); ctx.ellipse(-2.7 * s, 0.6 * s, 1.05 * s, 0.8 * s, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(2.7 * s, 0.6 * s, 1.05 * s, 0.8 * s, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#3a2a1c'; ctx.lineWidth = Math.max(0.6, 0.7 * s);
        ctx.beginPath(); ctx.moveTo(-4.2 * s, -1.6 * s); ctx.lineTo(-1.4 * s, -2.1 * s); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(4.2 * s, -1.6 * s); ctx.lineTo(1.4 * s, -2.1 * s); ctx.stroke();
        ctx.strokeStyle = 'rgba(120,72,40,.6)'; ctx.lineWidth = Math.max(0.5, 0.55 * s);
        ctx.beginPath(); ctx.moveTo(0, 1.3 * s); ctx.lineTo(-0.5 * s, 4 * s); ctx.lineTo(0.8 * s, 4.2 * s); ctx.stroke();
        ctx.strokeStyle = '#7a4032'; ctx.lineWidth = Math.max(0.6, 0.7 * s);
        ctx.beginPath(); ctx.moveTo(-2 * s, 6.3 * s); ctx.quadraticCurveTo(0, 7.1 * s, 2 * s, 6.3 * s); ctx.stroke();
        /* 옆머리·구레나룻 */
        ctx.fillStyle = '#2a2016';
        ctx.beginPath(); ctx.moveTo(-6.4 * s, -4.5 * s); ctx.quadraticCurveTo(-5.6 * s, -1 * s, -6.2 * s, 0.8 * s); ctx.lineTo(-7 * s, -3 * s); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(6.4 * s, -4.5 * s); ctx.quadraticCurveTo(5.6 * s, -1 * s, 6.2 * s, 0.8 * s); ctx.lineTo(7 * s, -3 * s); ctx.closePath(); ctx.fill();
        /* 모자 (크라운 + 패널 + 챙 + 로고) */
        var cg2 = ctx.createLinearGradient(-8 * s, -14 * s, 5 * s, 0);
        cg2.addColorStop(0, '#3f66e4'); cg2.addColorStop(1, '#16296f');
        ctx.fillStyle = cg2;
        ctx.beginPath();
        ctx.moveTo(-7.4 * s, -3.6 * s);
        ctx.quadraticCurveTo(-8.4 * s, -12.6 * s, 0, -13.4 * s);
        ctx.quadraticCurveTo(8.4 * s, -12.6 * s, 7.4 * s, -3.6 * s);
        ctx.quadraticCurveTo(0, -5.8 * s, -7.4 * s, -3.6 * s);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(8,12,44,.5)'; ctx.lineWidth = Math.max(0.6, 0.6 * s); ctx.stroke();
        ctx.strokeStyle = 'rgba(8,12,44,.4)';
        ctx.beginPath(); ctx.moveTo(0, -13.2 * s); ctx.lineTo(0, -5 * s); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -13.2 * s); ctx.quadraticCurveTo(-3.6 * s, -10 * s, -4.4 * s, -4.8 * s); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -13.2 * s); ctx.quadraticCurveTo(3.6 * s, -10 * s, 4.4 * s, -4.8 * s); ctx.stroke();
        /* 챙 (정면으로 살짝 내려온 곡선) */
        var bg2 = ctx.createLinearGradient(0, -5.5 * s, 0, 0.5 * s);
        bg2.addColorStop(0, '#22389e'); bg2.addColorStop(1, '#0e1850');
        ctx.fillStyle = bg2;
        ctx.beginPath();
        ctx.moveTo(-8.4 * s, -4.8 * s);
        ctx.quadraticCurveTo(0, 0.8 * s, 8.4 * s, -4.8 * s);
        ctx.quadraticCurveTo(0, -2.4 * s, -8.4 * s, -4.8 * s);
        ctx.closePath(); ctx.fill();
        /* 로고 */
        ctx.fillStyle = '#ffd24d';
        ctx.beginPath(); ctx.arc(0, -8.4 * s, 1.7 * s, 0, TAU); ctx.fill();
        /* 광택 */
        ctx.fillStyle = 'rgba(255,255,255,.28)';
        ctx.beginPath(); ctx.ellipse(-3.4 * s, -9.6 * s, 2.6 * s, 0.9 * s, -0.45, 0, TAU); ctx.fill();
        ctx.restore();

        /* 와인드업 중 손에 든 공 (실밥 회전 힌트) */
        if (phase === 'windup' && w > 0.12 && pitch) {
          ballSprite(ctx, hand.x - 2 * s, hand.y - 4 * s, 4.2 * s, pitch.def, time * pitch.def.spinSpd);
        }
        ctx.restore();
      }

      function drawStrikeZone() {
        ctx.save();
        var zw = ZONE.x1 - ZONE.x0, zh = ZONE.y1 - ZONE.y0;
        var zg = ctx.createLinearGradient(0, ZONE.y0, 0, ZONE.y1);
        zg.addColorStop(0, 'rgba(10,20,60,.10)'); zg.addColorStop(1, 'rgba(10,20,60,.30)');
        ctx.fillStyle = zg;
        ctx.fillRect(ZONE.x0, ZONE.y0, zw, zh);
        ctx.strokeStyle = 'rgba(160,200,255,.20)'; ctx.lineWidth = 1.2;
        for (var i = 1; i < 3; i++) {
          var gx = ZONE.x0 + i * zw / 3;
          ctx.beginPath(); ctx.moveTo(gx, ZONE.y0); ctx.lineTo(gx, ZONE.y1); ctx.stroke();
          var gy = ZONE.y0 + i * zh / 3;
          ctx.beginPath(); ctx.moveTo(ZONE.x0, gy); ctx.lineTo(ZONE.x1, gy); ctx.stroke();
        }
        ctx.shadowColor = 'rgba(90,200,255,.9)'; ctx.shadowBlur = 9;
        ctx.strokeStyle = '#c4e9ff'; ctx.lineWidth = 2.4;
        ctx.strokeRect(ZONE.x0, ZONE.y0, zw, zh);
        ctx.shadowBlur = 0;
        /* 모서리 금장 브래킷 */
        ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 2.8; ctx.lineCap = 'round';
        var c = 11;
        var corners = [[ZONE.x0, ZONE.y0, 1, 1], [ZONE.x1, ZONE.y0, -1, 1], [ZONE.x0, ZONE.y1, 1, -1], [ZONE.x1, ZONE.y1, -1, -1]];
        for (var k = 0; k < corners.length; k++) {
          var q = corners[k];
          ctx.beginPath(); ctx.moveTo(q[0] + q[2] * c, q[1]); ctx.lineTo(q[0], q[1]); ctx.lineTo(q[0], q[1] + q[3] * c); ctx.stroke();
        }
        ctx.font = '800 9px ' + MONO; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(6,10,34,.9)'; ctx.lineJoin = 'round';
        ctx.strokeText('STRIKE ZONE', ZONE.x0 + 2, ZONE.y0 - 5);
        ctx.fillStyle = '#d7f1ff';
        ctx.fillText('STRIKE ZONE', ZONE.x0 + 2, ZONE.y0 - 5);
        ctx.restore();
      }

      /* ── 타석 타자 (오른손 타자 · 왼쪽 타석 · 뒷모습 3/4 시점) — 7.5등신 야구 선수 비율 ── */
      function drawBatter() {
        var rdx = reticle.x - ZCX, rdy = reticle.y - ZCY;
        var st = clamp(swing.t, 0, 1);
        var swinging = swing.active || (result && result.contact && st > 0);
        var e = swinging ? easeOut(st) : 0;
        var bx = 316 + rdx * 0.05 + e * 8;
        var by = 532;
        var idle = Math.sin(time * 2.3) * 1.1;
        var wag = Math.sin(time * 3.1) * 0.05;

        var SKIN = '#f2c79a', SKIN_D = 'rgba(150,84,40,.30)', SKIN_L = '#d9a97c';
        var U = '#f7f5ef', U_D = 'rgba(40,52,110,.24)', STRIPE = 'rgba(206,36,56,.72)';

        ctx.save();
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';

        /* 그림자 */
        ctx.fillStyle = 'rgba(0,0,0,.30)';
        ctx.beginPath(); ctx.ellipse(bx + 6, by + 1, 40, 9, 0, 0, TAU); ctx.fill();

        /* ── 클리트 (뒷발은 고정, 앞발은 스윙 때 플레이트 쪽으로 디딤) ── */
        var backFootX = bx - 17, frontFootX = bx + 15 + e * 10;
        function cleat(fx) {
          ctx.fillStyle = '#1a2258';
          ctx.beginPath();
          ctx.moveTo(fx - 11, by - 2); ctx.quadraticCurveTo(fx - 12.5, by - 9.5, fx - 4, by - 10);
          ctx.lineTo(fx + 12, by - 9.5); ctx.quadraticCurveTo(fx + 15.5, by - 6, fx + 12, by - 2);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#0d1238'; ctx.fillRect(fx - 10.5, by - 3, 22.5, 2.8);
          ctx.fillStyle = '#e9eeff';
          for (var q = 0; q < 3; q++) ctx.fillRect(fx - 7 + q * 6.6, by - 5.6, 3.4, 1.7);
          ctx.strokeStyle = 'rgba(255,255,255,.78)'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(fx - 3, by - 8.8); ctx.quadraticCurveTo(fx + 2, by - 5.2, fx + 8.5, by - 6.2); ctx.stroke();
        }
        cleat(backFootX); cleat(frontFootX);

        /* ── 다리: 허벅지 → 무릎 → 정강이 (핀스트라이프·음영 포함) ── */
        var hipX = bx + 1, hipY = 469;
        var bknee = { x: bx - 11 - e * 2, y: 499 }, bfoot = { x: backFootX + 1, y: 520 };
        var fknee = { x: bx + 15 + e * 5, y: 498 }, ffoot = { x: frontFootX - 1, y: 520 };
        /* 뒷다리(왼쪽 · 살짝 그늘) */
        taper(hipX - 7, hipY + 2, bknee.x, bknee.y, 8.4, 6.6, '#e7eaf3');
        taper(bknee.x, bknee.y, bfoot.x, bfoot.y, 6.4, 4.6, '#e2e6f1');
        taper(bknee.x + 4, bknee.y, bfoot.x + 3, bfoot.y, 3.3, 2.4, U_D);
        taper(hipX - 7, hipY + 9, bknee.x, bknee.y - 2, 1.5, 1.2, 'rgba(206,36,56,.5)');
        taper(bknee.x, bknee.y + 3, bfoot.x, bfoot.y - 2, 1.4, 1.1, 'rgba(206,36,56,.5)');
        /* 앞다리(오른쪽 · 밝은 쪽) */
        taper(hipX + 8, hipY + 2, fknee.x, fknee.y, 8.8, 6.8, '#fbfaf6');
        taper(fknee.x, fknee.y, ffoot.x, ffoot.y, 6.6, 4.7, '#f4f4f0');
        taper(fknee.x + 4.5, fknee.y, ffoot.x + 3.4, ffoot.y, 3.4, 2.4, U_D);
        taper(hipX + 8, hipY + 9, fknee.x, fknee.y - 2, 1.6, 1.2, STRIPE);
        taper(fknee.x, fknee.y + 3, ffoot.x, ffoot.y - 2, 1.5, 1.1, STRIPE);
        /* 발목·양말 */
        taper(bfoot.x, 514, bfoot.x + 1, 524, 4.6, 4.2, '#dfe4f0');
        taper(ffoot.x, 514, ffoot.x + 1, 524, 4.8, 4.3, '#eef1f8');
        /* 무릎 패드(보호대) 힌트 */
        ctx.fillStyle = 'rgba(20,26,60,.14)';
        ctx.beginPath(); ctx.ellipse(fknee.x, fknee.y, 6.6, 4.8, 0.1, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(bknee.x, bknee.y, 6.2, 4.4, -0.08, 0, TAU); ctx.fill();

        /* ── 몸통: 스윙 때 허리 회전 ── */
        ctx.save();
        ctx.translate(bx, hipY + idle * 0.15);
        ctx.transform(1 - e * 0.16, 0, -e * 0.26, 1, e * 6, 0);

        /* 바지 허리·엉덩이 */
        ctx.fillStyle = '#f7f5ef';
        rr(ctx, -15, -10, 31, 19, 7); ctx.fill();
        ctx.fillStyle = U_D; rr(ctx, 4, -9, 11, 17, 5); ctx.fill();
        /* 벨트 */
        ctx.save(); ctx.rotate(-e * 0.14);
        ctx.fillStyle = '#1b2258'; ctx.fillRect(-15.5, -7.5, 32, 5.2);
        ctx.fillStyle = '#ffd24d'; ctx.fillRect(-2.2, -7.5, 5, 5.2);
        ctx.restore();

        /* 저지 뒷면 (어깨 → 허리로 자연스럽게 좁아지는 핏) */
        var jg = ctx.createLinearGradient(-20, 0, 20, 0);
        jg.addColorStop(0, '#f0eee8'); jg.addColorStop(0.45, '#ffffff'); jg.addColorStop(1, '#e3e1db');
        ctx.fillStyle = jg;
        ctx.beginPath();
        ctx.moveTo(-14, -6);
        ctx.quadraticCurveTo(-16, -24, -20.5, -37);
        ctx.quadraticCurveTo(-21.5, -46, -13, -48);
        ctx.quadraticCurveTo(0, -51.5, 13, -48);
        ctx.quadraticCurveTo(21.5, -46, 20.5, -37);
        ctx.quadraticCurveTo(16, -24, 14, -6);
        ctx.closePath(); ctx.fill();
        /* 핀스트라이프 */
        ctx.save(); ctx.clip();
        ctx.strokeStyle = STRIPE; ctx.lineWidth = 1.5;
        for (var v = -4; v <= 4; v++) {
          ctx.beginPath();
          ctx.moveTo(v * 4.6 - e * 2, -51);
          ctx.quadraticCurveTo(v * 4.2 + 2, -28, v * 3.8 + e * 5, -5);
          ctx.stroke();
        }
        /* 옆구리·겨드랑이 음영 + 등 광택 */
        ctx.fillStyle = 'rgba(40,52,110,.20)';
        ctx.beginPath(); ctx.moveTo(11, -46); ctx.lineTo(22, -37); ctx.lineTo(15, -5); ctx.lineTo(8, -5); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.58)';
        ctx.beginPath(); ctx.moveTo(-12, -42); ctx.lineTo(-3, -47); ctx.lineTo(-2, -10); ctx.lineTo(-11, -10); ctx.closePath(); ctx.fill();
        ctx.restore();
        ctx.strokeStyle = 'rgba(20,26,60,.32)'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(-14, -6); ctx.quadraticCurveTo(-16, -24, -20.5, -37); ctx.quadraticCurveTo(-21.5, -46, -13, -48); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(14, -6); ctx.quadraticCurveTo(16, -24, 20.5, -37); ctx.quadraticCurveTo(21.5, -46, 13, -48); ctx.stroke();
        /* 칼라 (목 뒤) */
        ctx.fillStyle = '#c8283c';
        ctx.beginPath(); ctx.ellipse(0, -48.5, 8.5, 3.2, 0, 0, Math.PI); ctx.fill();
        /* 등번호 7 */
        ctx.fillStyle = '#c8283c';
        ctx.font = '900 19px ' + MONO; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('7', 1.5, -26);
        /* 등판 이름 라인 (장식) */
        ctx.fillStyle = 'rgba(40,52,110,.30)';
        ctx.fillRect(-9, -42, 19, 2.2);
        ctx.restore();

        /* ── 머리 + 헬멧 (투수 쪽 오른쪽을 바라보는 뒷모습 + 옆얼굴) ── */
        var hx = bx + 8 + e * 10, hy = 397 + idle * 0.35;
        /* 목 */
        taper(hx - 2, hy + 10, hx - 2, hy + 25, 5.2, 5.8, '#dba97c');
        taper(hx + 1.4, hy + 11, hx + 1.4, hy + 24, 2.4, 2.6, SKIN_D);
        /* 얼굴 옆선 (오른쪽 프로필) */
        ctx.fillStyle = SKIN;
        ctx.beginPath();
        ctx.moveTo(hx + 1, hy - 12);
        ctx.quadraticCurveTo(hx + 9.5, hy - 10, hx + 10.5, hy - 2);
        ctx.quadraticCurveTo(hx + 12, hy + 1.5, hx + 11, hy + 3.4);
        ctx.quadraticCurveTo(hx + 10.4, hy + 5, hx + 9.2, hy + 6.2);
        ctx.quadraticCurveTo(hx + 9.6, hy + 9.2, hx + 7.2, hy + 11.4);
        ctx.quadraticCurveTo(hx + 2, hy + 13, hx - 4, hy + 11);
        ctx.quadraticCurveTo(hx - 11, hy + 8, hx - 10.5, hy - 1);
        ctx.quadraticCurveTo(hx - 10, hy - 11, hx + 1, hy - 12);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = SKIN_D;
        ctx.beginPath(); ctx.moveTo(hx - 4, hy + 11); ctx.quadraticCurveTo(hx + 3, hy + 13, hx + 7.2, hy + 11.4); ctx.quadraticCurveTo(hx + 4, hy + 9, hx - 4, hy + 9.5); ctx.closePath(); ctx.fill();
        /* 눈·눈썹·입 */
        ctx.fillStyle = '#1c2444';
        ctx.beginPath(); ctx.ellipse(hx + 7.2, hy + 0.6, 1.25, 0.95, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#2f2a1e'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(hx + 9.4, hy - 2.2); ctx.lineTo(hx + 5.2, hy - 2.6); ctx.stroke();
        ctx.strokeStyle = '#7a4032'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(hx + 8.8, hy + 7.2); ctx.quadraticCurveTo(hx + 6.6, hy + 7.8, hx + 5, hy + 7); ctx.stroke();
        /* 헬멧 (뒤통수 돔 + 귀덮개 + 챙) */
        var hg = ctx.createLinearGradient(hx - 13, hy - 16, hx + 9, hy + 4);
        hg.addColorStop(0, '#3f66e4'); hg.addColorStop(0.55, '#2745b4'); hg.addColorStop(1, '#14297a');
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.moveTo(hx - 11.4, hy + 2.5);
        ctx.quadraticCurveTo(hx - 13.6, hy - 12, hx - 1.5, hy - 15.5);
        ctx.quadraticCurveTo(hx + 10.5, hy - 17, hx + 13.4, hy - 6.5);
        ctx.quadraticCurveTo(hx + 14.4, hy - 1.4, hx + 10.8, hy - 0.6);
        ctx.lineTo(hx + 8.8, hy - 5.2);
        ctx.quadraticCurveTo(hx + 3.4, hy - 10.4, hx - 3.4, hy - 6.8);
        ctx.quadraticCurveTo(hx - 6.6, hy - 0.2, hx - 6, hy + 9.5);
        ctx.quadraticCurveTo(hx - 9.4, hy + 8.6, hx - 11.4, hy + 2.5);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(8,12,44,.5)'; ctx.lineWidth = 1.3; ctx.stroke();
        /* 귀덮개 구멍·이음선 */
        ctx.fillStyle = 'rgba(8,12,44,.55)';
        ctx.beginPath(); ctx.ellipse(hx - 1.5, hy + 1.5, 2.2, 3.4, 0.15, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(8,12,44,.4)'; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.moveTo(hx - 1, hy - 15); ctx.quadraticCurveTo(hx - 5, hy - 8, hx - 4.6, hy + 0.4); ctx.stroke();
        /* 챙 (오른쪽 = 투수 방향) */
        var bg2 = ctx.createLinearGradient(hx + 8, hy - 6, hx + 24, hy - 2);
        bg2.addColorStop(0, '#1d3396'); bg2.addColorStop(1, '#0d1a56');
        ctx.fillStyle = bg2;
        ctx.beginPath();
        ctx.moveTo(hx + 9, hy - 7.2);
        ctx.quadraticCurveTo(hx + 20, hy - 7.4, hx + 24, hy - 2.4);
        ctx.quadraticCurveTo(hx + 19, hy - 3.6, hx + 12, hy - 2.4);
        ctx.closePath(); ctx.fill();
        /* 광택 */
        ctx.fillStyle = 'rgba(255,255,255,.34)';
        ctx.beginPath(); ctx.ellipse(hx - 2.5, hy - 11.4, 6.2, 2.3, -0.42, 0, TAU); ctx.fill();

        /* ── 팔·배트: 준비 자세 → 허리 회전 풀 스윙 ── */
        var pivot, ang;
        if (swinging) {
          pivot = { x: lerp(bx + 9, bx + 32, e), y: lerp(420, 436, e) };
          ang = lerp(-2.35, 1.02, easeOut(st));
        } else {
          pivot = { x: bx + 9 + idle * 0.3, y: 420 + rdy * 0.03 };
          ang = -1.02 + wag + rdy * 0.0025;
        }
        var batLen = 92;
        /* 스윙 궤적 (배트 블러) */
        if (swinging && st > 0.03) {
          ctx.save();
          var a0 = -2.35;
          for (var g = 0; g < 5; g++) {
            var ga = ang - (ang - a0) * (g / 5) * 0.72;
            var gb = ang - (ang - a0) * ((g + 1) / 5) * 0.72;
            if (gb <= ga) continue;
            ctx.fillStyle = 'rgba(255,244,190,' + (0.26 - g * 0.042) + ')';
            ctx.beginPath();
            ctx.moveTo(pivot.x, pivot.y);
            ctx.arc(pivot.x, pivot.y, batLen - 4, ga, gb);
            ctx.closePath(); ctx.fill();
          }
          ctx.strokeStyle = 'rgba(255,255,255,.42)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(pivot.x, pivot.y, batLen - 12, Math.max(a0, ang - 0.9), ang); ctx.stroke();
          ctx.restore();
        }

        /* 어깨 → 팔꿈치 → 손 (두 팔) */
        var shBack = { x: bx - 13, y: 425 }, shFront = { x: bx + 13.5, y: 424 };
        var elBack, elFront;
        if (swinging) {
          elBack = { x: lerp(bx - 17, bx - 2, e), y: lerp(438, 434, e) };
          elFront = { x: lerp(bx + 19, bx + 26, e), y: lerp(439, 440, e) };
        } else {
          elBack = { x: bx - 17 + idle * 0.2, y: 438 };
          elFront = { x: bx + 19 + idle * 0.2, y: 439 + rdy * 0.02 };
        }
        /* 먼 팔 (앞어깨 → 손) */
        taper(shFront.x, shFront.y, elFront.x, elFront.y, 5.8, 4.6, '#eeebe5');
        taper(shFront.x + 2, shFront.y + 1, elFront.x + 2, elFront.y + 1, 2.3, 1.8, U_D);
        /* 소매 띠 */
        taper(lerp(elFront.x, shFront.x, 0.16), lerp(elFront.y, shFront.y, 0.16), lerp(elFront.x, shFront.x, 0.28), lerp(elFront.y, shFront.y, 0.28), 4.7, 4.6, '#c8283c');
        taper(elFront.x, elFront.y, pivot.x, pivot.y, 3.9, 3.0, SKIN_L);
        /* 가까운 팔 (뒷어깨 → 손) */
        taper(shBack.x, shBack.y, elBack.x, elBack.y, 5.9, 4.7, '#f7f5ef');
        taper(shBack.x - 2, shBack.y + 1, elBack.x - 2, elBack.y + 1, 2.3, 1.8, U_D);
        taper(lerp(elBack.x, shBack.x, 0.16), lerp(elBack.y, shBack.y, 0.16), lerp(elBack.x, shBack.x, 0.28), lerp(elBack.y, shBack.y, 0.28), 4.8, 4.7, '#c8283c');
        taper(elBack.x, elBack.y, pivot.x, pivot.y, 4.0, 3.0, SKIN);
        taper(elBack.x - 1.4, elBack.y + 0.6, pivot.x - 1, pivot.y + 0.6, 1.6, 1.2, SKIN_D);

        /* 배트 */
        var bxTip = pivot.x + Math.cos(ang) * batLen;
        var byTip = pivot.y + Math.sin(ang) * batLen;
        /* 손잡이 (검은 테이프 + 손잡이 끝 동그라미) */
        ctx.strokeStyle = '#22284e'; ctx.lineWidth = 5.6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(pivot.x, pivot.y); ctx.lineTo(pivot.x + Math.cos(ang) * batLen * 0.32, pivot.y + Math.sin(ang) * batLen * 0.32); ctx.stroke();
        ctx.fillStyle = '#141833';
        ctx.beginPath(); ctx.arc(pivot.x - Math.cos(ang) * 4, pivot.y - Math.sin(ang) * 4, 4.1, 0, TAU); ctx.fill();
        /* 배럴 (나무 결 + 테이퍼) */
        taper(pivot.x + Math.cos(ang) * batLen * 0.28, pivot.y + Math.sin(ang) * batLen * 0.28, bxTip, byTip, 4.2, 5.6, '#c98a44');
        taper(pivot.x + Math.cos(ang) * batLen * 0.32, pivot.y + Math.sin(ang) * batLen * 0.32, bxTip - Math.cos(ang) * 2, byTip - Math.sin(ang) * 2, 4.0, 5.4, '#e8bb6f');
        /* 배럴 하이라이트 */
        ctx.strokeStyle = 'rgba(255,248,220,.72)'; ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(pivot.x + Math.cos(ang) * batLen * 0.44 - Math.sin(ang) * 2.2, pivot.y + Math.sin(ang) * batLen * 0.44 + Math.cos(ang) * 2.2 - 1.4);
        ctx.lineTo(bxTip - Math.cos(ang) * 5 - Math.sin(ang) * 2.2, byTip - Math.sin(ang) * 5 + Math.cos(ang) * 2.2 - 1.4);
        ctx.stroke();
        /* 끝동 */
        ctx.fillStyle = '#8a5a24';
        ctx.beginPath(); ctx.arc(bxTip, byTip, 4.6, 0, TAU); ctx.fill();

        /* 타격 장갑 (흰 장갑 + 빨간 손목 밴드) — 두 손 겹쳐 쥔 모습 */
        ctx.fillStyle = '#c8283c';
        ctx.beginPath(); ctx.arc(pivot.x - Math.cos(ang) * 6, pivot.y - Math.sin(ang) * 6, 4.6, 0, TAU); ctx.fill();
        ctx.fillStyle = '#f4f1ea';
        ctx.beginPath(); ctx.arc(pivot.x, pivot.y, 5.0, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#c8283c'; ctx.lineWidth = 1.7; ctx.stroke();
        ctx.fillStyle = '#c8283c';
        ctx.beginPath(); ctx.arc(pivot.x - 2.0, pivot.y + 1.4, 1.9, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(20,26,60,.35)';
        ctx.beginPath(); ctx.arc(pivot.x + 1.6, pivot.y - 1.8, 1.5, 0, TAU); ctx.fill();

        ctx.restore();
      }

      function drawReticle() {
        if (phase === 'over') return;
        var x = reticle.x, y = reticle.y;
        var pulse = 0.5 + 0.5 * Math.sin(time * 6);
        ctx.save();
        ctx.shadowColor = 'rgba(255,220,90,.95)'; ctx.shadowBlur = 7 + pulse * 5;
        ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(x, y, RET_R, 0, TAU); ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(255,255,255,.78)'; ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 3]); ctx.lineDashOffset = -time * 20;
        ctx.beginPath(); ctx.arc(x, y, RET_R - 4, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
        /* 십자선 */
        ctx.strokeStyle = 'rgba(255,244,190,.95)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x - RET_R + 5, y); ctx.lineTo(x + RET_R - 5, y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x, y - RET_R + 5); ctx.lineTo(x, y + RET_R - 5); ctx.stroke();
        ctx.fillStyle = '#fff7c9';
        ctx.beginPath(); ctx.arc(x, y, 2.0, 0, TAU); ctx.fill();
        /* 라벨 */
        ctx.fillStyle = '#ffe27a'; ctx.font = '800 8.5px ' + MONO; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
        ctx.fillText('SWEET SPOT', x, y - RET_R - 5);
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
        var x = 566, y = 202;
        ctx.save();
        ctx.globalAlpha = clamp(k, 0, 1);
        ctx.fillStyle = 'rgba(8,12,40,.86)';
        rr(ctx, x - 72, y - 23, 148, 46, 14); ctx.fill();
        ctx.strokeStyle = def.color; ctx.lineWidth = 2.5; ctx.stroke();
        /* 말풍선 꼬리 (먼 마운드 위 투수를 가리킨다) */
        ctx.beginPath(); ctx.moveTo(x - 72, y - 4); ctx.lineTo(x - 90, y + 4); ctx.lineTo(x - 72, y + 10); ctx.closePath();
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
        if (k === 'ArrowLeft' || k === 'a' || k === 'A') { reticle.x = clamp(reticle.x - 8, ZONE.x0, ZONE.x1); e.preventDefault(); }
        else if (k === 'ArrowRight' || k === 'd' || k === 'D') { reticle.x = clamp(reticle.x + 8, ZONE.x0, ZONE.x1); e.preventDefault(); }
        else if (k === 'ArrowUp' || k === 'w' || k === 'W') { reticle.y = clamp(reticle.y - 8, ZONE.y0, ZONE.y1); e.preventDefault(); }
        else if (k === 'ArrowDown' || k === 's' || k === 'S') { reticle.y = clamp(reticle.y + 8, ZONE.y0, ZONE.y1); e.preventDefault(); }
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
