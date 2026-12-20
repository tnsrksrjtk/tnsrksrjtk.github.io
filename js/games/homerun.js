/* 동구 아케이드 — 게임 22: ⚾ 동구 홈런 더비 (64강 토너먼트 · 1·2·3·10점 20점제)
   타자 홈런 더비 · 투수의 마구(직구·커브·슬라이더·포크볼·체인지업) 읽기 · 코스 조준 · 풀스윙
   - 타격 결과별 점수: 1루타 +1점 · 2루타 +2점 · 3루타 +3점 · 홈런 +10점
   - 한 라운드 10구 / 3아웃 안에 총 20점을 채우면 즉시 라운드 승리 → 승리 세리머니(배트 플립·양팔 환호·점프·컨페티)
   - 64강 → 32강 → 16강 → 8강 → 4강 → 결승 토너먼트, 라운드가 오를수록 상대 투수 구속·변화구가 강해진다
   - 결승 승리 시 트로피 우승 축하 화면, 패배 시 아쉬움 모션과 재도전 버튼 */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };

  var W = 900, H = 560;
  var TAU = Math.PI * 2;
  var BEST_KEY = 'best_homerun';
  var TARGET_SCORE = 20;        // 라운드 승리 목표 점수
  var BALLS_PER_ROUND = 10;     // 라운드당 투구 기회
  var MAX_OUTS = 3;

  /* ── 64강 토너먼트 라운드 ─────────────────────────────
     6라운드: 64강 → 32강 → 16강 → 8강 → 4강 → 결승.
     라운드가 오를수록 상대 투수의 구속이 오르고, 변화구 종류(구종 풀)가 늘어난다. */
  var ROUND_NAMES = ['64강', '32강', '16강', '8강', '4강', '결승'];
  var ROUND_TAGS = ['R64', 'R32', 'R16', 'R8', 'R4', 'FINAL'];
  var ROUNDS = [
    { opp: '상록 유니콘스', pitcher: '강민재', style: '신인 투수 · 직구 위주', pool: ['fastball', 'fastball', 'fastball', 'changeup'] },
    { opp: '청솔 타이거즈', pitcher: '박태윤', style: '2년차 · 커브를 장착', pool: ['fastball', 'fastball', 'fastball', 'changeup', 'curve'] },
    { opp: '은하 스톰', pitcher: '이도현', style: '중견 투수 · 슬라이더 장착', pool: ['fastball', 'fastball', 'changeup', 'curve', 'slider', 'slider'] },
    { opp: '화강 바이퍼스', pitcher: '최시우', style: '관록 · 포크볼과 슬라이더', pool: ['fastball', 'fastball', 'changeup', 'curve', 'slider', 'slider', 'fork'] },
    { opp: '흑룡 이글스', pitcher: '정우찬', style: '구속 155km 에이스', pool: ['fastball', 'fastball', 'fastball', 'changeup', 'curve', 'slider', 'slider', 'fork', 'fork'] },
    { opp: '전설 드래곤즈', pitcher: '강현우', style: '모든 구종을 다루는 최강 투수', pool: ['fastball', 'fastball', 'changeup', 'curve', 'slider', 'slider', 'fork', 'fork', 'changeup'] }
  ];
  function roundCfg(r) {
    var idx = clamp(r, 0, ROUNDS.length - 1);
    var def = ROUNDS[idx];
    return {
      round: idx, name: ROUND_NAMES[idx], tag: ROUND_TAGS[idx], opp: def.opp, pitcher: def.pitcher, style: def.style, pool: def.pool,
      kmhBonus: idx * 2.2,
      speedK: Math.max(0.44, Math.pow(0.955, idx)),
      breakMult: 1 + idx * 0.11,
      windup: Math.max(0.5, 0.8 - idx * 0.045),
      inZone: Math.min(0.96, 0.84 + idx * 0.02),
      final: idx >= ROUNDS.length - 1
    };
  }

  /* ── 구장 좌표 (포수 눈높이 시점) ───────────
     카메라가 포수 눈높이에 앉는다 — 마운드(450, 297) 너머의 투수와 날아오는 공,
     바로 앞 타자의 호쾌한 스윙이 한눈에 들어온다. 포수 뒷모습은 물러나고 홈플레이트(450, 502)는 눈 앞 */
  var WALL_Y = 150, WALL_B = 164;
  var WARN_Y = 181;                                    // 워닝트랙(담장 앞 흙 길) 경계 흰 선
  var ZONE = { x0: 412, x1: 488, y0: 332, y1: 426 };   // 76×94 — 더 아담하고 콤팩트한 스트라이크 존
  var ZCX = 450, ZCY = 379;
  var PLATE = { x: 450, y: 502 };
  var RELEASE = { x: 450, y: 254 };
  var MITT = { x: 508, y: 536 };                      // 화면 아래 오른쪽에 아주 낮게 물러난 포수 미트
  var MOUND = { x: 450, y: 297, rx: 50, ry: 12 };
  /* 내야 베이스 — 1·3루는 파울라인 위, 2루는 마운드 뒤 */
  var B1 = { x: 618, y: 362 }, B3 = { x: 282, y: 362 }, B2 = { x: 450, y: 252 };
  var HOME_DIRT = { x: 450, y: 524, rx: 198, ry: 60 };  // 홈 주변 흙 원(타석·포수석 포함)
  var ONDECK = { x: 168, y: 436, rx: 58, ry: 17 };      // 온덱 서클(3루 쪽 파울 지역)
  var BAT_S = 1.44;            // 타자 크기 배율 (키 ~148 → ~213px — 근육질 파워 히터)
  var PITCHER_S = 0.72;       // 먼 마운드 위 투수 크기 배율
  var RET_R = 11;            // 스윗스팟 원 반지름 (존 축소에 비례)
  var CONTACT_D = 29;        // 스윗스팟 중심과 공 중심의 최대 타격 거리
  var CONTACT_MS = 210;      // 타이밍 최대 오차(ms)
  var PERFECT_D = 7;         // PERFECT 판정 반경(px)
  var HR_Q = 0.66;           // 홈런 판정 q 임계값 (스윗스팟 원 안 + 타이밍이면 10점 홈런이 시원하게 터지도록 조정)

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

  /* ── 타격 판정 ─────────────────────────────────────────────
     errMs: 스윙한 순간과 공이 플레이트를 통과하는 순간의 차(ms, +면 늦음)
     d: 스윗스팟 중심 ↔ 공 중심 거리(px)
     q(0..1) = 타이밍 점수 50% + 코스 점수 50%.
       PERFECT 또는 q ≥ 0.66 → 홈런(+10점)
       q ≥ 0.58 → 3루타(+3점) · q ≥ 0.46 → 2루타(+2점) · q ≥ 0.34 → 1루타(+1점)
       q ≥ 0.24 → 약한 타구(땅볼 아웃 또는 파울) · 그 아래 → 빗맞은 파울, 접촉 자체를 못하면 헛스윙 */
  function judgeSwing(errMs, d) {
    var absErr = Math.abs(errMs);
    if (d > CONTACT_D || absErr > CONTACT_MS) {
      return { kind: 'miss', contact: false, errMs: errMs, d: d };
    }
    var tScore = clamp(1 - absErr / 260, 0, 1);
    var pScore = clamp(1 - d / CONTACT_D, 0, 1);
    var q = tScore * 0.5 + pScore * 0.5;
    var perfect = (d <= PERFECT_D && absErr <= 65);
    if (perfect || q >= HR_Q) {
      var dist = Math.round(clamp(118 + 28 * ((q - HR_Q) / (1 - HR_Q)), 116, 148) + rand(-3, 3));
      if (perfect) dist = Math.max(dist, 132);
      return { kind: 'hr', contact: true, grade: perfect ? 'PERFECT' : 'GREAT', dist: clamp(dist, 112, 152), q: q, errMs: errMs, d: d };
    }
    if (q >= 0.58) return { kind: 'triple', contact: true, grade: 'GREAT', q: q, errMs: errMs, d: d };
    if (q >= 0.46) return { kind: 'double', contact: true, grade: 'GOOD', q: q, errMs: errMs, d: d };
    if (q >= 0.34) return { kind: 'single', contact: true, grade: 'OK', q: q, errMs: errMs, d: d };
    if (q >= 0.24) {
      var foul = (absErr > 120) || (errMs < -90);
      return { kind: foul ? 'foul' : 'ground', contact: true, grade: 'WEAK', q: q, errMs: errMs, d: d };
    }
    return { kind: 'foul', contact: true, grade: 'MISS-HIT', q: q, errMs: errMs, d: d };
  }

  /* 타격 결과별 점수: 1루타 +1점 · 2루타 +2점 · 3루타 +3점 · 홈런 +10점 */
  var HIT_POINTS = { single: 1, double: 2, triple: 3, hr: 10 };
  var HIT_LABEL = { single: '1루타', double: '2루타', triple: '3루타', hr: '홈런' };
  var CONF_COLS = ['#ffd23d', '#ff5c6d', '#67e8f9', '#c084fc', '#7dff9a', '#fff6c4', '#ff9f1c', '#5aa9ff'];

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
    '.hr-banner.triple .b1{color:#ffe0a8;text-shadow:0 0 22px rgba(255,150,40,.92),0 4px 0 rgba(60,24,0,.62);animation:hrPop .4s cubic-bezier(.2,1.7,.4,1)}',
    '.hr-banner.triple .b2{color:#fff;border-color:#ffb13d;background:linear-gradient(180deg,#ff9f1c,#c2410c)}',
    '.hr-banner.double .b1{color:#c9ffd9;text-shadow:0 0 20px rgba(52,245,165,.9),0 4px 0 rgba(0,30,20,.55);animation:hrPop .4s cubic-bezier(.2,1.7,.4,1)}',
    '.hr-banner.double .b2{color:#d6ffe9;border-color:#34f5a5;background:rgba(8,40,28,.82)}',
    '.hr-banner.single .b1{color:#d6f1ff;text-shadow:0 0 18px rgba(90,190,255,.88),0 4px 0 rgba(0,24,50,.55);animation:hrPop .36s cubic-bezier(.2,1.7,.4,1)}',
    '.hr-banner.win .b1{color:#fff2a8;font-size:clamp(28px,5.6vw,52px);text-shadow:0 0 26px rgba(255,190,50,.95),0 0 52px rgba(255,90,60,.7),0 5px 0 rgba(60,20,0,.7);animation:hrPop .5s cubic-bezier(.2,1.7,.4,1)}',
    '.hr-banner.win .b2{color:#1c1226;border-color:#fff0c0;background:linear-gradient(180deg,#ffe88f,#ffc83d)}',
    '.hr-prog{height:10px;border-radius:999px;background:rgba(8,12,40,.72);overflow:hidden;border:1.5px solid rgba(255,226,122,.4)}',
    '.hr-prog i{display:block;height:100%;width:0;border-radius:999px;background:linear-gradient(90deg,#ffe27a,#ff9f1c);transition:width .28s ease}',
    '.result-overlay.hr-cele{background:rgba(14,20,66,.72)}',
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
    '.hr-goalrow span{flex:0 0 auto;white-space:nowrap}',
    '.hr-goalrow b{font-family:var(--mono);font-size:13px;color:#fff;white-space:nowrap}',
    '.hr-goalrow b.hr-wrap{font-family:inherit;font-size:12px;white-space:normal;text-align:right;line-height:1.3;overflow-wrap:anywhere}',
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
    desc: '1루타 +1점·2루타 +2점·3루타 +3점·홈런 +10점! 10구·3아웃 안에 20점을 채워 64강→32강→16강→8강→4강→결승 우승까지!',
    bestKey: BEST_KEY,
    formatBest: function (v) { return v === null || v === undefined ? '-' : Arcade.fmtNumber(v) + '점'; },
    controls: '마우스·터치·←→↑↓로 스윗스팟 조준 · 클릭·Space·풀스윙 버튼으로 타격',

    mount: function (root) {
      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>⚾ 동구 홈런 더비</h1>' +
              '<p class="sub">마구를 읽고 스윗스팟에 맞춰 풀스윙! 1루타 1점·2루타 2점·3루타 3점·홈런 10점으로 20점을 먼저 채워 64강부터 결승 우승까지!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">라운드 점수</span><span class="val" id="hr-score">0/20</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="hr-best">-</span></div>' +
              '<div class="pill"><span class="lbl">라운드</span><span class="val" id="hr-stage">🏆 64강</span></div>' +
              '<div class="pill"><span class="lbl">남은 기회</span><span class="val" id="hr-balls">10</span></div>' +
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
                '<div class="ov-actions">' +
                  '<button class="btn primary" type="button" id="hr-retry">다시 도전</button>' +
                  '<button class="btn hr-newbtn" type="button" id="hr-over2" hidden>64강부터 다시</button>' +
                '</div>' +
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
                '<div class="hr-goalrow"><span>🎯 20점 목표</span><b id="hr-goal">0 / 20점</b></div>' +
                '<div class="hr-prog"><i id="hr-progbar"></i></div>' +
                '<div class="hr-goalrow"><span>🆚 상대</span><b id="hr-opp" class="hr-wrap">상록 유니콘스</b></div>' +
                '<div class="hr-goalrow"><span>💰 누적 점수</span><b id="hr-total">0점</b></div>' +
              '</div>' +
              '<button class="btn primary hr-swing" type="button" id="hr-swing">⚾ 풀스윙! <span class="kbd">Space</span></button>' +
              '<button class="btn hr-newbtn" type="button" id="hr-new">🔄 처음부터 다시</button>' +
            '</div>' +
            '<div class="hr-legend" id="hr-legend" aria-label="구종 안내">' +
              '<h4>구종 읽기 <small>실밥 회전 방향으로 구질을 읽어요</small></h4>' +
            '</div>' +
            '<p class="hr-hint">🖱️ 마우스·터치·<span class="kbd">←→↑↓</span>로 <b>스윗스팟 원</b>을 움직여 코스를 겨냥하고, 공이 원에 들어오는 순간 <b>클릭·<span class="kbd">Space</span></b>로 풀스윙! · <b>1루타 +1점 · 2루타 +2점 · 3루타 +3점 · 홈런 +10점</b> · 10구 / 3아웃 안에 <b>20점</b>을 채우면 라운드 승리! 🏆 64강 → 32강 → 16강 → 8강 → 4강 → 결승</p>' +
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
      var progBar = $('hr-progbar');
      var oppEl = $('hr-opp');
      var totalEl = $('hr-total');
      var pNameEl = $('hr-pname');
      var pDescEl = $('hr-pdesc');
      var bannerEl = $('hr-banner');
      var overlay = $('hr-overlay');
      var ovTitle = $('hr-ovtitle');
      var ovSub = $('hr-ovsub');
      var ovScore = $('hr-ovscore');
      var newRecEl = $('hr-newrec');
      var retryBtn = $('hr-retry');
      var over2Btn = $('hr-over2');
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

      var phase = 'ready';         // ready | windup | flight | result | ceremony | roundbreak | lose | over | win
      var phaseT = 0;
      var time = 0;
      var round = 0, roundScore = 0, totalScore = 0, totalHr = 0, totalHits = 0;
      var ballsLeft = BALLS_PER_ROUND, outs = 0, pitchesRound = 0;
      var windupDur = 0.8;
      var pitch = null;
      var result = null;
      var reticle = { x: ZCX, y: ZCY };
      var swing = { active: false, t: 0 };
      var hitBall = null;
      var popups = [];
      var parts = [];
      var fireworks = [];
      var confetti = [];           // 라운드 승리 세리머니 컨페티
      var batFlip = null;          // 세리머니 배트 플립(공중으로 던진 배트)
      var celebT = 0, sadT = 0, celebFwN = 0, fwTimer = 0;
      var overlayAction = 'retry';
      var crowdJumpT = 0;
      var shake = 0;
      var flash = 0;
      var slowT = 0;             // 홈런 타구 순간의 짧은 슬로모션(손맛)
      var punch = 0;             // 타격 순간 줌 펀치 (0..1, 빠르게 감쇠)
      var punchX = 450, punchY = 379;
      var shock = null;          // 타격 충격파 링
      var lastTs = 0;
      var raf = 0;
      var destroyed = false;
      var ac = new AbortController();

      /* ── HUD · 패널 ───────────────────────────────────── */
      function updateHud() {
        var cfg = roundCfg(round);
        scoreEl.textContent = roundScore + '/' + TARGET_SCORE;
        bestEl.textContent = (best === null || best === undefined) ? '-' : Arcade.fmtNumber(best);
        stageEl.textContent = '🏆 ' + cfg.name;
        ballsEl.textContent = String(Math.max(0, ballsLeft));
        outsEl.textContent = outs + '/' + MAX_OUTS;
        outsEl.classList.toggle('low', outs >= MAX_OUTS - 1);
        goalEl.textContent = roundScore + ' / ' + TARGET_SCORE + '점';
        goalEl.style.color = roundScore >= TARGET_SCORE ? '#7dffb0' : '';
        progBar.style.width = Math.min(100, roundScore / TARGET_SCORE * 100) + '%';
        oppEl.textContent = cfg.opp + ' · ' + cfg.pitcher;
        totalEl.textContent = Arcade.fmtNumber(totalScore) + '점';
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
        var cfg = roundCfg(round);
        var id = cfg.pool[Math.floor(Math.random() * cfg.pool.length)];
        var def = PITCHES[id];
        var kmh = Math.round(rand(def.kmh[0], def.kmh[1]) + cfg.kmhBonus);
        var T = Math.max(0.45, (0.93 - (kmh - 120) * 0.0072) * cfg.speedK);
        var bm = cfg.breakMult;
        var B = { x: def.breakX * bm * rand(0.9, 1.1), y: def.breakY * bm * rand(0.9, 1.1) };
        var P;
        var inZone = Math.random() < cfg.inZone;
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
      /* 포수 미트(포수 눈높이 카메라): 화면 아래 오른쪽 끝에 아주 낮게 물러나,
         들어오는 공의 코스를 따라 살짝 움직이며 공을 받아 준다 */
      function catcherMitt(p) {
        var px = p && p.P ? p.P.x : 450, py = p && p.P ? p.P.y : 379;
        return {
          x: clamp(MITT.x + (px - 450) * 0.42, 488, 532),
          y: clamp(MITT.y + (py - 379) * 0.14, 526, 544)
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
        overlay.classList.remove('hr-cele');
        hideBanner();
        round = 0; roundScore = 0; totalScore = 0; totalHr = 0; totalHits = 0;
        bestBefore = (best === null || best === undefined) ? 0 : best;
        result = null; hitBall = null; pitch = null; swing.active = false; swing.t = 0; batFlip = null;
        popups.length = 0; parts.length = 0; fireworks.length = 0; confetti.length = 0;
        crowdJumpT = 0; shake = 0; flash = 0; slowT = 0; punch = 0; shock = null; celebT = 0; sadT = 0;
        reticle.x = ZCX; reticle.y = ZCY;
        startRound(0);
      }

      function startRound(n) {
        round = n; roundScore = 0; outs = 0; ballsLeft = BALLS_PER_ROUND; pitchesRound = 0;
        phase = 'ready'; phaseT = 0; celebT = 0; sadT = 0; celebFwN = 0;
        result = null; hitBall = null; pitch = null; batFlip = null;
        popups.length = 0; parts.length = 0; fireworks.length = 0; confetti.length = 0;
        overlay.classList.remove('show');
        overlay.classList.remove('hr-cele');
        hideBanner();
        updateHud();
        setPitchPanel(null);
        var cfg = roundCfg(n);
        showBanner('<span class="b1">🏆 ' + cfg.name + ' 시작!</span><span class="b2">상대 ' + cfg.opp + ' · ' + cfg.pitcher + ' — 20점을 먼저 채워라!</span>', '');
        SND.play('start');
      }

      function startWindup() {
        hideBanner();
        pitch = makePitch();
        result = null; hitBall = null;
        swing.active = false; swing.t = 0;
        ballsLeft = Math.max(0, ballsLeft - 1);
        pitchesRound++;
        windupDur = roundCfg(round).windup;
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
          hitBall = { kind: 'hr', t: 0, dur: 1.4, x0: x0, y0: y0, cx: clamp(450 + (x0 - 450) * 1.15, 110, 790), cy: -34, x1: clamp(450 + (x0 - 450) * 2.3 + rand(-46, 46), 120, 780), y1: -90, r0: 10.5, r1: 4.0, fw: false };
        } else if (out.kind === 'triple') {
          /* 3루타: 좌·우 중견수 키를 넘기는 라인드라이브 → 펜스까지 굴러간다 */
          var goLeft = x0 < 450;
          hitBall = { kind: 'triple', t: 0, dur: 1.05, x0: x0, y0: y0, cx: (x0 + (goLeft ? 260 : 640)) / 2, cy: 190, x1: goLeft ? rand(120, 170) : rand(730, 780), y1: 236, r0: 9.6, r1: 5.8 };
        } else if (out.kind === 'double') {
          hitBall = { kind: 'double', t: 0, dur: 0.95, x0: x0, y0: y0, cx: (x0 + (x0 < 450 ? 210 : 690)) / 2, cy: 140, x1: x0 < 450 ? rand(190, 260) : rand(640, 710), y1: 255, r0: 9.6, r1: 6.5 };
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
          var gain = HIT_POINTS[out.kind] || 0;
          if (gain > 0) {
            roundScore += gain;
            totalScore += gain;
            totalHits++;
            if (out.kind === 'hr') totalHr++;
          } else if (out.kind === 'ground') {
            outs++;
          }
          out.points = gain;
          out.dur = out.kind === 'hr' ? 2.4 : out.kind === 'triple' ? 1.55 : out.kind === 'double' ? 1.35 : 1.2;
          out.showAt = 0;
          contactFx(out);
          result.shown = true;
          applyBanner();
          playResultSound(out);
        } else if (out.kind === 'miss') {
          outs++;
          out.showAt = 0.16; out.dur = 1.05;
        } else if (out.kind === 'strike') {
          outs++;
          out.showAt = 0.16; out.dur = 1.05;
        } else {
          out.showAt = 0.12; out.dur = 0.95;
        }
        if (totalScore > (best === null ? 0 : best)) {
          best = totalScore;
          Arcade.storage.set(BEST_KEY, best);
        }
        phase = 'result'; phaseT = 0;
        updateHud();
      }

      function applyBanner() {
        var r = result;
        if (!r) return;
        var sub = roundScore >= TARGET_SCORE ? '🎯 20점 달성! 라운드 승리!' : roundScore + ' / ' + TARGET_SCORE + '점';
        if (r.kind === 'hr') {
          showBanner('<span class="b1">+10점 홈런!!</span><span class="b2">비거리 ' + r.dist + 'm! · ' + sub + '</span>', 'hr');
        } else if (r.kind === 'triple') {
          showBanner('<span class="b1">+3점 3루타!</span><span class="b2">' + sub + '</span>', 'triple');
        } else if (r.kind === 'double') {
          showBanner('<span class="b1">+2점 2루타!</span><span class="b2">' + sub + '</span>', 'double');
        } else if (r.kind === 'single') {
          showBanner('<span class="b1">+1점 1루타!</span><span class="b2">' + sub + '</span>', 'single');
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
        else if (r.kind === 'triple' || r.kind === 'double' || r.kind === 'single') { SND.play('clack'); SND.play('correct'); }
        else if (r.kind === 'ground') { SND.play('bounce'); SND.play('wrong'); }
        else if (r.kind === 'foul') { SND.play('clack'); SND.play('bounce'); }
        else if (r.kind === 'miss' || r.kind === 'strike') { SND.play('wrong'); }
        else if (r.kind === 'ball') { SND.play('pickup'); }
      }

      function contactFx(out) {
        var px = reticle.x, py = reticle.y;
        var isHr = out.kind === 'hr';
        shake = isHr ? 0.40 : out.kind === 'triple' ? 0.32 : 0.22;
        flash = isHr ? 0.36 : out.kind === 'triple' ? 0.26 : 0.14;
        punch = isHr ? 1 : out.kind === 'triple' ? 0.8 : 0.55; punchX = px; punchY = py;
        shock = { x: px, y: py, t: 0, dur: isHr ? 0.42 : 0.28, hr: isHr };
        if (isHr) slowT = 0.11;
        var cols = isHr ? ['#fff', '#ffe27a', '#ffb13d', '#ff6a3d'] : out.kind === 'triple' ? ['#fff', '#ffd08a', '#ffb13d', '#fff3c4'] : ['#fff', '#ffe27a', '#bfe6ff'];
        addBurst(px, py, isHr ? 28 : out.kind === 'triple' ? 22 : 14, cols, 90, isHr ? 420 : out.kind === 'triple' ? 340 : 240, 0.55, 260);
        if (out.grade === 'PERFECT') addPopup(px, py - 40, 'PERFECT!', '#ffe27a', 30, false);
        else if (isHr) addPopup(px, py - 40, 'GREAT!', '#ffe27a', 26, false);
        if (out.points > 0) {
          /* 타격 순간 캔버스에 크게 뜨는 점수 이펙트: +1점 1루타! / +2점 2루타! / +3점 3루타! / +10점 홈런!! */
          var col = isHr ? '#fff3c4' : out.kind === 'triple' ? '#ffd08a' : out.kind === 'double' ? '#a9ffcf' : '#d6f1ff';
          var label = '+' + out.points + '점 ' + HIT_LABEL[out.kind] + (isHr ? '!!' : '!');
          addPopup(px, py - 96, label, col, isHr ? 48 : out.kind === 'triple' ? 40 : 34, true);
        }
      }

      function afterResult() {
        hideBanner();
        if (roundScore >= TARGET_SCORE) { roundClear(); return; }
        if (outs >= MAX_OUTS || ballsLeft <= 0) { roundLose(); return; }
        startWindup();
      }

      /* ── 라운드 승리 → 세리머니 ───────────────────────── */
      function roundClear() {
        phase = 'ceremony'; phaseT = 0; celebT = 0; celebFwN = 0; fwTimer = 0.9;
        result = null; hitBall = null; pitch = null; swing.active = false; swing.t = 0;
        setPitchPanel(null);
        pNameEl.textContent = '🏆 라운드 승리!'; pNameEl.style.color = '#ffe27a';
        pDescEl.textContent = '세리머니 타임! 배트 플립과 함께 양팔을 번쩍!';
        celebrateStart();
        var cfg = roundCfg(round);
        if (cfg.final) {
          showBanner('<span class="b1">🏆 결승 승리!!</span><span class="b2">' + roundScore + ' / ' + TARGET_SCORE + '점 — 우승까지 한 걸음도 안 남았다!</span>', 'win');
        } else {
          showBanner('<span class="b1">🏆 ' + cfg.name + ' 승리!</span><span class="b2">' + roundScore + ' / ' + TARGET_SCORE + '점 달성! 승리 세리머니!</span>', 'win');
        }
        SND.play('fanfare');
        SND.play('evolve');
        updateHud();
      }

      function makeConfetti(x, y, vx, vy, color) {
        return { x: x, y: y, vx: vx, vy: vy, rot: rand(0, TAU), vr: rand(-9, 9), w: rand(5, 10), h: rand(8, 15),
          color: color || CONF_COLS[Math.floor(Math.random() * CONF_COLS.length)], life: 0, max: rand(2.8, 4.4), sway: rand(1.4, 3.2), ph: rand(0, TAU) };
      }
      function spawnConfettiPiece() {
        confetti.push(makeConfetti(rand(0, W), -14, rand(-30, 30), rand(20, 70)));
      }
      function celebrateStart() {
        crowdJumpT = 5.0; flash = Math.max(flash, 0.4); shake = Math.max(shake, 0.25);
        for (var i = 0; i < 150; i++) {
          confetti.push(makeConfetti(rand(0, W), rand(-H * 0.7, 80), rand(-150, 150), rand(10, 100)));
        }
        /* 손에서 공중으로 높이 띄우는 배트 플립 */
        batFlip = { t: 0, x: 368, y: 352, vx: rand(-30, 30), vy: -350, rot: rand(-0.4, 0.4), vr: rand(9, 13) };
        spawnFirework(rand(120, 780), rand(40, 150), CONF_COLS[Math.floor(Math.random() * CONF_COLS.length)], 0);
        spawnFirework(rand(120, 780), rand(40, 150), CONF_COLS[Math.floor(Math.random() * CONF_COLS.length)], 0.22);
        SND.play('boom');
      }

      function showRoundOverlay() {
        var cfg = roundCfg(round);
        overlay.classList.add('show');
        overlay.classList.add('hr-cele');
        over2Btn.hidden = true;
        if (cfg.final) {
          phase = 'win'; phaseT = 0; fwTimer = 0.5;
          var rec = totalScore > bestBefore;
          ovTitle.textContent = '🏆 우승!! 전설을 꺾었다!';
          ovSub.textContent = '64강 → 32강 → 16강 → 8강 → 4강 → 결승 제패! · ' + cfg.opp + ' ' + cfg.pitcher + ' 격파 · 홈런 ' + totalHr + '개';
          ovScore.textContent = '누적 ' + Arcade.fmtNumber(totalScore) + '점';
          newRecEl.hidden = !rec;
          if (rec) newRecEl.textContent = '🏆 신기록! 이전 최고 ' + Arcade.fmtNumber(bestBefore) + '점';
          retryBtn.textContent = '🔄 64강부터 다시 도전';
          overlayAction = 'restart';
          SND.play('fanfare');
        } else {
          phase = 'roundbreak'; phaseT = 0; fwTimer = 1.2;
          var next = roundCfg(round + 1);
          ovTitle.textContent = '🏆 ' + cfg.name + ' 승리!';
          ovSub.textContent = roundScore + ' / ' + TARGET_SCORE + '점 달성! 다음 상대는 ' + next.name + ' · ' + next.opp + '(' + next.pitcher + ' — ' + next.style + ')';
          ovScore.textContent = (round + 1) + ' / ' + ROUND_NAMES.length + ' 라운드 돌파';
          newRecEl.hidden = true;
          retryBtn.textContent = '▶ 다음 라운드 · ' + next.name;
          overlayAction = 'next';
        }
      }

      /* ── 라운드 패배 → 아쉬움 모션 + 재도전 ───────────── */
      function roundLose() {
        phase = 'lose'; phaseT = 0; sadT = 0;
        result = null; hitBall = null; pitch = null; swing.active = false; swing.t = 0;
        hideBanner();
        swingBtn.classList.remove('ready');
        SND.play('gameover');
        updateHud();
      }

      function showLoseOverlay() {
        phase = 'over'; phaseT = 0;
        var cfg = roundCfg(round);
        overlay.classList.add('show');
        overlay.classList.remove('hr-cele');
        ovTitle.textContent = '😢 ' + cfg.name + ' 탈락…';
        ovSub.textContent = '아깝다! ' + roundScore + ' / ' + TARGET_SCORE + '점 · 아웃 ' + outs + '/' + MAX_OUTS + ' · ' + cfg.opp + ' ' + cfg.pitcher + '에게 막혔다';
        ovScore.textContent = Arcade.fmtNumber(roundScore) + ' / ' + TARGET_SCORE + '점';
        newRecEl.hidden = true;
        retryBtn.textContent = '🔄 ' + cfg.name + ' 재도전';
        over2Btn.hidden = false;
        over2Btn.textContent = '⏮ 64강부터 다시';
        overlayAction = 'retry';
        setPitchPanel(null);
      }

      /* ── 입자 · 팝업 · 불꽃놀이 ───────────────────────── */
      function addPopup(x, y, text, color, size, big) {
        popups.push({ x: x, y: y, text: text, color: color || '#fff', size: size || 22, life: 0, dur: big ? 1.5 : 1.05, big: !!big });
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
        ctx.fillText(roundCfg(round).tag + '  ·  ' + roundScore + '/' + TARGET_SCORE + ' PTS', x + w / 2, y + 38);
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

      /* ── 흙길·분필선 도우미 ── */
      function dirtStrip(x1, y1, x2, y2, w1, w2) {
        var dx = x2 - x1, dy = y2 - y1, L = Math.sqrt(dx * dx + dy * dy) || 1;
        var nx = -dy / L, ny = dx / L;
        ctx.beginPath();
        ctx.moveTo(x1 + nx * w1, y1 + ny * w1);
        ctx.lineTo(x2 + nx * w2, y2 + ny * w2);
        ctx.lineTo(x2 - nx * w2, y2 - ny * w2);
        ctx.lineTo(x1 - nx * w1, y1 - ny * w1);
        ctx.closePath(); ctx.fill();
      }
      function chalkLine(x1, y1, x2, y2, w1, w2, alpha) {
        /* 흰 석회선: 홈 쪽은 굵고 먼 쪽은 가늘어지는 원근 사다리꼴 */
        var dx = x2 - x1, dy = y2 - y1, L = Math.sqrt(dx * dx + dy * dy) || 1;
        var nx = -dy / L, ny = dx / L;
        ctx.beginPath();
        ctx.moveTo(x1 + nx * w1, y1 + ny * w1);
        ctx.lineTo(x2 + nx * w2, y2 + ny * w2);
        ctx.lineTo(x2 - nx * w2, y2 - ny * w2);
        ctx.lineTo(x1 - nx * w1, y1 - ny * w1);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255,255,255,' + (alpha == null ? 0.92 : alpha) + ')';
        ctx.fill();
      }
      function fieldFanStripes(vpx, vpy, nFan, lightA, darkA) {
        /* 소실점에서 부채꼴로 뻗는 잔디 깎기 줄무늬 (이미 clip 된 상태에서 호출) */
        for (var i = 0; i < nFan; i++) {
          var a0 = -0.10 + (i / nFan) * (Math.PI + 0.20);
          var a1 = -0.10 + ((i + 1) / nFan) * (Math.PI + 0.20);
          ctx.beginPath(); ctx.moveTo(vpx, vpy); ctx.arc(vpx, vpy, 840, a0, a1); ctx.closePath();
          ctx.fillStyle = (i % 2 === 0) ? 'rgba(255,255,255,' + lightA + ')' : 'rgba(0,34,16,' + darkA + ')';
          ctx.fill();
        }
      }

      function drawField() {
        var i;
        /* ── 잔디 밑판 ── */
        var g = ctx.createLinearGradient(0, WALL_B, 0, H);
        g.addColorStop(0, '#1c7c46'); g.addColorStop(0.45, '#279955'); g.addColorStop(1, '#2ea25c');
        ctx.fillStyle = g; ctx.fillRect(0, WALL_B, W, H - WALL_B);
        /* 파울 지역은 살짝 어둡게 → 페어 지역이 또렷하게 */
        ctx.fillStyle = 'rgba(6,26,20,.17)';
        ctx.beginPath();
        ctx.moveTo(0, WALL_B); ctx.lineTo(30, WALL_Y); ctx.lineTo(PLATE.x, PLATE.y);
        ctx.lineTo(W - 30, WALL_Y); ctx.lineTo(W, WALL_B); ctx.lineTo(W, H); ctx.lineTo(0, H);
        ctx.closePath(); ctx.fill();

        /* ── 잔디 깎기 줄무늬: 소실점(450, 118)에서 홈 쪽으로 부채꼴로 뻗는 사선 잔디결 ── */
        var vpx = 450, vpy = 118, nFan = 14;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(30, WALL_Y); ctx.lineTo(W - 30, WALL_Y);
        ctx.lineTo(PLATE.x + 3, PLATE.y - 2); ctx.lineTo(PLATE.x - 3, PLATE.y - 2);
        ctx.closePath(); ctx.clip();
        fieldFanStripes(vpx, vpy, nFan, 0.085, 0.11);
        ctx.restore();

        /* ── 워닝트랙: 담장 앞 흙 길 + 경계 흰 선 ── */
        var wt = ctx.createLinearGradient(0, WALL_B, 0, WARN_Y);
        wt.addColorStop(0, '#a87a4e'); wt.addColorStop(1, '#c69463');
        ctx.fillStyle = wt; ctx.fillRect(0, WALL_B, W, WARN_Y - WALL_B);
        ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.fillRect(0, WARN_Y - 1, W, 2.3);
        ctx.fillStyle = 'rgba(50,28,10,.30)'; ctx.fillRect(0, WARN_Y + 1.3, W, 2.2);

        /* ── 내야 잔디 다이아몬드 (홈–1루–2루–3루) ── */
        var ig = ctx.createLinearGradient(0, B2.y, 0, PLATE.y);
        ig.addColorStop(0, '#319f5d'); ig.addColorStop(1, '#3aae69');
        ctx.fillStyle = ig;
        ctx.beginPath(); ctx.moveTo(PLATE.x, PLATE.y - 4); ctx.lineTo(B1.x, B1.y); ctx.lineTo(B2.x, B2.y); ctx.lineTo(B3.x, B3.y); ctx.closePath(); ctx.fill();
        ctx.save();
        ctx.beginPath(); ctx.moveTo(PLATE.x, PLATE.y - 4); ctx.lineTo(B1.x, B1.y); ctx.lineTo(B2.x, B2.y); ctx.lineTo(B3.x, B3.y); ctx.closePath(); ctx.clip();
        fieldFanStripes(vpx, vpy, nFan, 0.075, 0.10);
        ctx.restore();

        /* ── 베이스패스 흙길 (홈→1루·3루, 1·3루→2루) + 베이스 흙 자리 ── */
        var dg = ctx.createLinearGradient(0, B2.y, 0, H);
        dg.addColorStop(0, '#cf9a62'); dg.addColorStop(0.45, '#bd8149'); dg.addColorStop(1, '#a76b39');
        ctx.fillStyle = dg;
        dirtStrip(452, 505, B1.x, B1.y, 15, 7.5);
        dirtStrip(448, 505, B3.x, B3.y, 15, 7.5);
        dirtStrip(B1.x, B1.y, B2.x, B2.y, 7.5, 4.2);
        dirtStrip(B3.x, B3.y, B2.x, B2.y, 7.5, 4.2);
        ctx.beginPath(); ctx.ellipse(B1.x, B1.y, 31, 9.5, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(B3.x, B3.y, 31, 9.5, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(B2.x, B2.y, 15, 5, 0, 0, TAU); ctx.fill();

        /* ── 홈 주변 흙 원 (타석·포수석을 감싸는 큰 타원) + 흙 경계선 ── */
        var hg = ctx.createRadialGradient(HOME_DIRT.x, HOME_DIRT.y - 14, 20, HOME_DIRT.x, HOME_DIRT.y, HOME_DIRT.rx);
        hg.addColorStop(0, '#d39b61'); hg.addColorStop(0.55, '#bd8049'); hg.addColorStop(1, '#9c6234');
        ctx.fillStyle = hg;
        ctx.beginPath(); ctx.ellipse(HOME_DIRT.x, HOME_DIRT.y, HOME_DIRT.rx, HOME_DIRT.ry, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(255,234,200,.42)'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.ellipse(HOME_DIRT.x, HOME_DIRT.y - 0.8, HOME_DIRT.rx - 1.4, HOME_DIRT.ry - 1.4, 0, 0, TAU); ctx.stroke();
        ctx.strokeStyle = 'rgba(86,48,16,.58)'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.ellipse(HOME_DIRT.x, HOME_DIRT.y, HOME_DIRT.rx, HOME_DIRT.ry, 0, 0, TAU); ctx.stroke();
        ctx.strokeStyle = 'rgba(120,70,30,.16)'; ctx.lineWidth = 2;
        for (i = 0; i < 3; i++) {
          ctx.beginPath(); ctx.ellipse(HOME_DIRT.x, HOME_DIRT.y + 8, 70 + i * 44, 20 + i * 13, 0, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
        }

        /* ── 베이스(흰 베이스 백) ── */
        drawBase(B1.x, B1.y, 7); drawBase(B3.x, B3.y, 7); drawBase(B2.x, B2.y, 4.4);

        /* ── 1·3루 파울라인: 선명한 흰 석회선 (홈 → 파울 폴) ── */
        chalkLine(PLATE.x - 3, PLATE.y - 6, 32, WALL_Y + 1, 3.6, 1.9, 0.30);
        chalkLine(PLATE.x + 3, PLATE.y - 6, W - 32, WALL_Y + 1, 3.6, 1.9, 0.30);
        chalkLine(PLATE.x - 3, PLATE.y - 6, 31, WALL_Y + 1, 2.5, 1.25, 0.95);
        chalkLine(PLATE.x + 3, PLATE.y - 6, W - 31, WALL_Y + 1, 2.5, 1.25, 0.95);

        /* ── 온덱 서클 (3루 쪽 파울 지역) ── */
        ctx.save();
        var og = ctx.createRadialGradient(ONDECK.x - 12, ONDECK.y - 4, 4, ONDECK.x, ONDECK.y, ONDECK.rx);
        og.addColorStop(0, '#d49c63'); og.addColorStop(1, '#a56b3a');
        ctx.fillStyle = og;
        ctx.beginPath(); ctx.ellipse(ONDECK.x, ONDECK.y, ONDECK.rx, ONDECK.ry, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.ellipse(ONDECK.x, ONDECK.y, ONDECK.rx, ONDECK.ry, 0, 0, TAU); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.ellipse(ONDECK.x, ONDECK.y, ONDECK.rx - 11, ONDECK.ry - 4, 0, 0, TAU); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.72)'; ctx.font = '900 8px ' + MONO; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('ON DECK', ONDECK.x, ONDECK.y + 0.5);
        ctx.restore();

        /* ── 타석 박스(좌·우) · 포수석 박스: 흰 분필 라인 ── */
        ctx.save();
        ctx.lineJoin = 'round';
        var boxes = [
          [[320, 458], [424, 452], [430, 526], [298, 530]],      // 우타자 박스(화면 왼쪽)
          [[476, 452], [580, 458], [602, 530], [470, 526]],      // 좌타자 박스(화면 오른쪽)
          [[398, 534], [502, 534], [516, 558], [384, 558]]       // 포수석 박스(홈 뒤)
        ];
        for (i = 0; i < boxes.length; i++) {
          var bx3 = boxes[i];
          ctx.beginPath(); ctx.moveTo(bx3[0][0], bx3[0][1]);
          for (var k = 1; k < 4; k++) ctx.lineTo(bx3[k][0], bx3[k][1]);
          ctx.closePath();
          ctx.strokeStyle = 'rgba(50,28,10,.35)'; ctx.lineWidth = 4.4; ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,.93)'; ctx.lineWidth = 2.2; ctx.stroke();
        }
        ctx.restore();

        /* ── 홈 플레이트 ── */
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(PLATE.x - 16, PLATE.y - 6); ctx.lineTo(PLATE.x + 16, PLATE.y - 6);
        ctx.lineTo(PLATE.x + 16, PLATE.y + 2); ctx.lineTo(PLATE.x, PLATE.y + 12); ctx.lineTo(PLATE.x - 16, PLATE.y + 2);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(20,26,60,.55)'; ctx.lineWidth = 1.6; ctx.stroke();

        /* ── 마운드 (멀리 — 흙 경계선 또렷하게) ── */
        ctx.fillStyle = 'rgba(0,0,0,.20)';
        ctx.beginPath(); ctx.ellipse(MOUND.x, MOUND.y + 3, MOUND.rx + 3, MOUND.ry + 2, 0, 0, TAU); ctx.fill();
        var mg2 = ctx.createRadialGradient(MOUND.x, MOUND.y - 4, 4, MOUND.x, MOUND.y, MOUND.rx);
        mg2.addColorStop(0, '#e0ad74'); mg2.addColorStop(1, '#b97c46');
        ctx.fillStyle = mg2;
        ctx.beginPath(); ctx.ellipse(MOUND.x, MOUND.y, MOUND.rx, MOUND.ry, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(255,234,200,.42)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(MOUND.x, MOUND.y - 0.8, MOUND.rx - 1.4, MOUND.ry - 1.2, 0, 0, TAU); ctx.stroke();
        ctx.strokeStyle = 'rgba(86,48,16,.58)'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.ellipse(MOUND.x, MOUND.y, MOUND.rx, MOUND.ry, 0, 0, TAU); ctx.stroke();
        ctx.fillStyle = '#ffffff'; ctx.fillRect(438, MOUND.y - 5, 24, 3);
        ctx.fillStyle = 'rgba(120,70,30,.55)'; ctx.fillRect(438, MOUND.y - 2.2, 24, 1.2);
      }
      function drawBase(x, y, s) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#fff'; ctx.fillRect(-s, -s * 0.55, s * 2, s * 1.1);
        ctx.strokeStyle = 'rgba(20,26,60,.35)'; ctx.lineWidth = 1.3; ctx.strokeRect(-s, -s * 0.55, s * 2, s * 1.1);
        ctx.restore();
      }

      /* ── 인체 그리기 도우미: 매끄러운 가변 두께 팔·다리 (연속 곡선 + 원통 명암) ── */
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
      function hrLimbPath(pts, rad, steps) {
        steps = steps || 10;
        var n = pts.length, P = [], R = [], i, j;
        for (i = 0; i < n - 1; i++) {
          var p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
          for (j = 0; j < steps; j++) {
            var t = j / steps, t2 = t * t, t3 = t2 * t;
            P.push({
              x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
              y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3)
            });
            R.push(rad[i] + (rad[i + 1] - rad[i]) * t);
          }
        }
        P.push({ x: pts[n - 1].x, y: pts[n - 1].y }); R.push(rad[n - 1]);
        var Lp = [], Rp = [];
        for (i = 0; i < P.length; i++) {
          var a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
          var dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
          var nx = -dy / d, ny = dx / d;
          Lp.push({ x: P[i].x + nx * R[i], y: P[i].y + ny * R[i] });
          Rp.push({ x: P[i].x - nx * R[i], y: P[i].y - ny * R[i] });
        }
        var e = P.length - 1;
        var aL0 = Math.atan2(Lp[0].y - P[0].y, Lp[0].x - P[0].x);
        var aR0 = Math.atan2(Rp[0].y - P[0].y, Rp[0].x - P[0].x);
        var aLe = Math.atan2(Lp[e].y - P[e].y, Lp[e].x - P[e].x);
        var aRe = Math.atan2(Rp[e].y - P[e].y, Rp[e].x - P[e].x);
        ctx.beginPath();
        ctx.moveTo(Lp[0].x, Lp[0].y);
        for (i = 1; i <= e; i++) ctx.lineTo(Lp[i].x, Lp[i].y);
        ctx.arc(P[e].x, P[e].y, R[e], aLe, aRe, true);
        for (i = e - 1; i >= 0; i--) ctx.lineTo(Rp[i].x, Rp[i].y);
        ctx.arc(P[0].x, P[0].y, R[0], aR0, aL0, true);
        ctx.closePath();
      }
      function hrLimb(pts, rad, light, base, dark, outline, ow, steps) {
        hrLimbPath(pts, rad, steps);
        var p0 = pts[0], p1 = pts[pts.length - 1];
        var dx = p1.x - p0.x, dy = p1.y - p0.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        var nx = -dy / d, ny = dx / d;
        if (ny > 0.15) { nx = -nx; ny = -ny; }
        var mx = (p0.x + p1.x) / 2, my = (p0.y + p1.y) / 2;
        var rmax = 0;
        for (var q = 0; q < rad.length; q++) rmax = Math.max(rmax, rad[q]);
        var g = ctx.createLinearGradient(mx + nx * rmax, my + ny * rmax, mx - nx * rmax, my - ny * rmax);
        g.addColorStop(0, light); g.addColorStop(0.45, base); g.addColorStop(1, dark);
        ctx.fillStyle = g; ctx.fill();
        if (outline) { ctx.strokeStyle = outline; ctx.lineWidth = ow || 1.5; ctx.stroke(); }
      }

      /* ── 포수 눈높이 카메라: 하단 중앙을 가리던 포수 뒷모습은 사라지고,
         화면 아래 오른쪽 끝에 아주 낮고 반투명하게 물러난 포수 미트만 공을 받아 준다 ── */
      function drawCatcherMitt() {
        var m = (pitch && (phase === 'flight' || phase === 'result')) ? catcherMitt(pitch) : catcherMitt(null);
        var bob = Math.sin(time * 1.9) * 1.5;
        var my = m.y + bob;
        ctx.save();
        ctx.globalAlpha = 0.60;
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        /* 아래 화면 밖에서 올라오는 소매 끝 */
        hrLimb([{ x: m.x + 52, y: H + 40 }, { x: m.x + 34, y: my + 30 }, { x: m.x + 20, y: my + 14 }],
          [30, 25, 19], '#314db4', '#22398f', '#101a4e', 'rgba(8,14,48,.5)', 2, 6);
        /* 손목 보호대 */
        hrLimb([{ x: m.x + 25, y: my + 19 }, { x: m.x + 13, y: my + 9 }], [16.5, 14.5], '#ffffff', '#dfe6ff', '#9aa6cc', 'rgba(30,40,90,.4)', 1.4, 4);
        /* 미트 (가죽 · 포켓 · 웰팅) */
        var mg = ctx.createRadialGradient(m.x - 12, my - 12, 4, m.x, my, 46);
        mg.addColorStop(0, '#cf8a4a'); mg.addColorStop(0.62, '#9a622e'); mg.addColorStop(1, '#5f3512');
        ctx.fillStyle = mg;
        ctx.beginPath(); ctx.ellipse(m.x, my, 34, 30, -0.28, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(40,22,6,.85)'; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = 'rgba(52,28,10,.85)';
        ctx.beginPath(); ctx.ellipse(m.x + 1, my + 2, 18, 14, -0.28, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(255,220,170,.75)'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(m.x, my - 2, 25, Math.PI * 1.12, Math.PI * 1.9); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(m.x + 6, my - 27); ctx.lineTo(m.x + 18, my - 33); ctx.stroke();
        ctx.strokeStyle = 'rgba(63,34,8,.55)'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(m.x - 20, my + 4); ctx.lineTo(m.x - 6, my + 14); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(m.x - 12, my + 15); ctx.lineTo(m.x + 2, my + 23); ctx.stroke();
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
        else if (phase === 'flight' || phase === 'result' || phase === 'ceremony' || phase === 'roundbreak' || phase === 'win' || phase === 'lose') { follow = true; }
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

      /* ── 타석 타자: 근육질 파워 히터 (오른손 타자 · 왼쪽 타석 · 뒷모습 3/4 시점) ──
         포수 눈높이 카메라 바로 앞, 큰 키(~213px). 어깨·이두·전완·허벅지가 벌어진 파워 체형.
         준비: 배트를 뒤어깨 위로 크게 코킹 → 스윙: 아래에서 위로 걷어올리는 어퍼컷 풀스윙
         (허리·몸통 회전 + 앞발 디딤 + 뒷발 피벗 + 큰 배트 블러) */
      function drawBatter() {
        var rdx = reticle.x - ZCX, rdy = reticle.y - ZCY;
        var celeb = (phase === 'ceremony' || phase === 'roundbreak' || phase === 'win');
        var sad = (phase === 'lose' || phase === 'over');
        var st = clamp(swing.t, 0, 1);
        var swinging = !celeb && !sad && (swing.active || (result && result.contact && st > 0));
        var e = swinging ? 1 - Math.pow(1 - st, 2.2) : 0;   // 스윙 진행(빠르게 휘두름)
        var bx = 338 + rdx * 0.035, by = 530;
        var idle = Math.sin(time * 2.3) * 1.0;
        var wag = Math.sin(time * 3.1) * 0.05;
        var jump = 0;
        if (celeb) {
          /* 승리 세리머니: 신나게 제자리 점프 */
          idle = 0; wag = 0;
          jump = Math.abs(Math.sin(celebT * 8.2)) * 20 * clamp(celebT / 0.2, 0, 1);
        } else if (sad) {
          idle = 0; wag = 0;
        }

        var SKIN = '#f2bd8a', SKIN_L = '#ffd8ab', SKIN_D = '#c98753';
        var UNI_D = '#b9bcc9', PSTRIPE = 'rgba(200,32,52,.72)';
        var RED = '#c8283c', NAVY = '#141c4a';

        ctx.save();
        ctx.translate(bx, by - jump);
        ctx.scale(BAT_S, BAT_S);
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';

        /* 그림자 (점프해도 땅에 그대로) */
        var shK = clamp(1 - jump / 80, 0.55, 1);
        ctx.fillStyle = 'rgba(0,0,0,.30)';
        ctx.beginPath(); ctx.ellipse(2 + e * 4, 2 + jump / BAT_S, 44 * shK, 9 * shK, 0, 0, TAU); ctx.fill();

        /* ── 클리트 ── */
        function cleat(cx0, cy0, ang) {
          ctx.save(); ctx.translate(cx0, cy0); ctx.rotate(ang);
          ctx.fillStyle = '#141b48';
          ctx.beginPath();
          ctx.moveTo(-13, -2); ctx.quadraticCurveTo(-15, -11, -4, -12);
          ctx.lineTo(13, -10); ctx.quadraticCurveTo(18, -6, 13, -1);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#0b1030'; ctx.fillRect(-12.5, -2.6, 26, 3.4);
          ctx.fillStyle = '#e9eeff';
          for (var q = 0; q < 3; q++) ctx.fillRect(-6.5 + q * 6.8, -6.6, 3.2, 1.6);
          ctx.strokeStyle = 'rgba(255,255,255,.72)'; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(-4, -10.6); ctx.quadraticCurveTo(1, -6.2, 10, -7.2); ctx.stroke();
          ctx.restore();
        }

        /* ── 다리: 굵은 허벅지(쿼드) → 무릎 → 종아리(긴 파란 양말) ── */
        var stride = e * 11;                       // 앞발 디딤
        var hipB = { x: -13, y: -64 }, hipF = { x: 13, y: -64 };
        var kneeB = { x: -21 - e * 4, y: -34 + e * 1 };
        var anklB = { x: -27 - e * 4, y: -7 };
        var kneeF = { x: 20 + stride * 0.55, y: -34 };
        var anklF = { x: 22 + stride, y: -7 };
        /* 뒷다리(화면 왼쪽 — 살짝 그늘): 굵은 허벅지 + 무릎 아래까지 오는 니커 바지 */
        hrLimb([{ x: hipB.x - 4, y: hipB.y - 2 }, { x: (hipB.x + kneeB.x) / 2 - 2.6, y: -49 }, kneeB],
          [11.6, 12.8, 8.8], '#e6eaf4', '#eef1f8', '#aab1c8', 'rgba(28,36,86,.55)', 1.5, 8);
        hrLimb([kneeB, { x: kneeB.x - 2.4, y: -30 }], [8.4, 7.6], '#e2e7f4', '#dfe4f0', '#a9b0c6', 'rgba(28,36,86,.5)', 1.4, 5);
        hrLimb([{ x: kneeB.x - 2.4, y: -29 }, { x: (kneeB.x + anklB.x) / 2 - 1.6, y: -19 }, anklB],
          [6.4, 7.4, 4.4], '#3548b4', '#243698', '#131d5e', 'rgba(8,12,44,.6)', 1.3, 8);
        hrLimb([{ x: kneeB.x - 2.4, y: -24.5 }, { x: (kneeB.x + anklB.x) / 2 - 2.0, y: -23 }], [6.3, 6.9], '#eef1ff', '#d8def4', '#98a3c8', null, 0, 5);
        /* 앞다리(밝은 쪽 — 굵은 허벅지) */
        hrLimb([{ x: hipF.x + 4, y: hipF.y - 2 }, { x: (hipF.x + kneeF.x) / 2 + 2.8, y: -49 }, kneeF],
          [12.0, 13.2, 9.0], '#ffffff', '#f6f5f0', '#c2c6d4', 'rgba(28,36,86,.55)', 1.5, 8);
        hrLimb([kneeF, { x: kneeF.x + 2.4, y: -30 }], [8.6, 7.8], '#f4f4ef', '#f0f0ea', '#bcc2d0', 'rgba(28,36,86,.5)', 1.4, 5);
        hrLimb([{ x: kneeF.x + 2.4, y: -29 }, { x: (kneeF.x + anklF.x) / 2 + 1.6, y: -19 }, anklF],
          [6.6, 7.6, 4.4], '#3f55c6', '#2c41ad', '#141e62', 'rgba(8,12,44,.6)', 1.3, 8);
        hrLimb([{ x: kneeF.x + 2.4, y: -24.5 }, { x: (kneeF.x + anklF.x) / 2 + 2.0, y: -23 }], [6.5, 7.1], '#eef1ff', '#d8def4', '#98a3c8', null, 0, 5);
        /* 핀스트라이프(바지 옆선) */
        taper(hipB.x - 8.5, hipB.y + 6, kneeB.x - 6.0, kneeB.y - 5, 1.5, 1.2, PSTRIPE);
        taper(hipF.x + 8.5, hipF.y + 6, kneeF.x + 6.0, kneeF.y - 5, 1.6, 1.3, PSTRIPE);
        /* 무릎 보호대 힌트 */
        ctx.fillStyle = 'rgba(18,24,64,.16)';
        ctx.beginPath(); ctx.ellipse(kneeF.x, kneeF.y + 1, 7.0, 5.0, 0.08, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(kneeB.x, kneeB.y + 1, 6.6, 4.6, -0.08, 0, TAU); ctx.fill();
        /* 클리트 */
        cleat(anklB.x - 1, -2.5, -0.06 - e * 0.42);
        cleat(anklF.x + e * 2, -2.5, 0.04);

        /* ── 몸통 회전 변환 (허리 기준): 가로 수축(몸이 돌아섬) + 기울기 + 앞쪽 이동 ── */
        var tx = e * 10, ty = e * 0.8 + idle * 0.15;
        var kx = 1 - e * 0.40, sk = -e * 0.14, rot = e * 0.11;
        var cosR = Math.cos(rot), sinR = Math.sin(rot);
        function B(px, py) {
          var u = kx * px + sk * py, v = py + 64;
          return { x: tx + u * cosR - v * sinR, y: ty - 64 + u * sinR + v * cosR };
        }

        ctx.save();
        ctx.translate(tx, ty - 64);
        ctx.rotate(rot);
        ctx.translate(0, 64);
        ctx.transform(kx, 0, sk, 1, 0, 0);

        /* ── 골반·허리 (바지 허리 + 벨트) ── */
        ctx.fillStyle = '#f7f5ef';
        rr(ctx, -17, -72, 34, 22, 8); ctx.fill();
        ctx.fillStyle = UNI_D; rr(ctx, 4, -71, 13, 20, 6); ctx.fill();
        ctx.fillStyle = NAVY; ctx.fillRect(-17.5, -75, 35, 6);
        ctx.fillStyle = '#ffd24d'; ctx.fillRect(-3.4, -75.4, 7, 6.6);
        ctx.fillStyle = '#141b48'; ctx.fillRect(-1.6, -73.6, 3.4, 3);
        ctx.strokeStyle = 'rgba(30,38,92,.25)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(-11, -66); ctx.quadraticCurveTo(-12, -56, -11, -51); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(11, -66); ctx.quadraticCurveTo(13, -56, 12, -51); ctx.stroke();

        /* ── 저지 몸판: 역삼각형 파워 체형 (어깨 ±26 → 허리 ±15) ── */
        var jg = ctx.createLinearGradient(-26, -112, 26, -60);
        jg.addColorStop(0, '#ecebe4'); jg.addColorStop(0.42, '#ffffff'); jg.addColorStop(1, '#dcdad2');
        ctx.fillStyle = jg;
        ctx.beginPath();
        ctx.moveTo(-15, -70);
        ctx.quadraticCurveTo(-19, -88, -25.5, -103);
        ctx.quadraticCurveTo(-28.5, -113, -13, -117.5);
        ctx.quadraticCurveTo(0, -121, 13, -117.5);
        ctx.quadraticCurveTo(28.5, -113, 25.5, -103);
        ctx.quadraticCurveTo(19, -88, 15, -70);
        ctx.closePath(); ctx.fill();
        /* 핀스트라이프 */
        ctx.save(); ctx.clip();
        ctx.strokeStyle = PSTRIPE; ctx.lineWidth = 1.6;
        for (var v = -5; v <= 5; v++) {
          ctx.beginPath();
          ctx.moveTo(v * 4.8, -121);
          ctx.quadraticCurveTo(v * 4.4, -94, v * 3.6, -68);
          ctx.stroke();
        }
        /* 등 근육 음영: 척추 홈 + 광배 + 승모근 */
        ctx.fillStyle = 'rgba(24,34,90,.16)';
        ctx.beginPath(); ctx.moveTo(-3, -112); ctx.quadraticCurveTo(-1, -90, -2, -72); ctx.lineTo(2, -72); ctx.quadraticCurveTo(1, -90, 3, -112); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(24,34,90,.13)';
        ctx.beginPath(); ctx.moveTo(14, -114); ctx.quadraticCurveTo(24, -104, 17, -82); ctx.quadraticCurveTo(12, -94, 10, -112); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-14, -114); ctx.quadraticCurveTo(-24, -104, -17, -82); ctx.quadraticCurveTo(-12, -94, -10, -112); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.7)';
        ctx.beginPath(); ctx.ellipse(-16, -110, 9, 4.2, -0.35, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(16, -110, 9, 4.2, 0.35, 0, TAU); ctx.fill();
        ctx.restore();
        /* 외곽선 */
        ctx.strokeStyle = 'rgba(24,32,80,.42)'; ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-15, -70); ctx.quadraticCurveTo(-19, -88, -25.5, -103); ctx.quadraticCurveTo(-28.5, -113, -13, -117.5);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(15, -70); ctx.quadraticCurveTo(19, -88, 25.5, -103); ctx.quadraticCurveTo(28.5, -113, 13, -117.5);
        ctx.stroke();
        /* 칼라 (V넥 뒷목) */
        ctx.fillStyle = RED;
        ctx.beginPath(); ctx.ellipse(0, -117.5, 9.5, 3.8, 0, 0, Math.PI); ctx.fill();
        /* 등번호 7 + 이름 라인 (팔 아래 등판 중앙) */
        ctx.fillStyle = RED; ctx.font = '900 25px ' + MONO; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.strokeStyle = 'rgba(255,255,255,.88)'; ctx.lineWidth = 2.6; ctx.strokeText('7', 0.5, -83);
        ctx.fillText('7', 0.5, -83);
        ctx.fillStyle = 'rgba(30,40,100,.32)'; ctx.fillRect(-11, -114, 22, 2.4);
        ctx.fillStyle = 'rgba(200,32,52,.75)'; ctx.fillRect(-11, -114, 22, 0.9);

        /* ── 어깨(삼각근·소매) ── */
        var shoulders = [{ x: -23, y: -106.5 }, { x: 23, y: -106.5 }];
        for (var sd = 0; sd < 2; sd++) {
          var sx0 = shoulders[sd].x, sy0 = shoulders[sd].y;
          var sg = ctx.createRadialGradient(sx0 - 3, sy0 - 4, 1, sx0, sy0, 12);
          sg.addColorStop(0, '#ffffff'); sg.addColorStop(0.55, '#eeece6'); sg.addColorStop(1, '#b6bac9');
          ctx.fillStyle = sg;
          ctx.beginPath(); ctx.ellipse(sx0, sy0, 10.2, 9.4, sd ? 0.3 : -0.3, 0, TAU); ctx.fill();
          ctx.strokeStyle = 'rgba(24,32,80,.45)'; ctx.lineWidth = 1.4; ctx.stroke();
          ctx.strokeStyle = RED; ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.arc(sx0, sy0, 7.4, sd ? 0.35 : Math.PI - 0.9, sd ? Math.PI - 0.35 : 0.9); ctx.stroke();
        }
        ctx.restore();   // 몸통 변환 끝 — 팔·배트·머리는 로컬 좌표로 직접 그린다

        /* ── 손·배트 궤적: 코킹(뒤어깨 위) → 아래에서 위로 걷어올리는 어퍼컷 풀스윙 ──
           세리머니: 배트를 던지고 양팔을 번쩍 드는 환호 자세 / 패배: 어깨·손을 늘어뜨린 아쉬운 자세 */
        var shB = B(-23, -106.5), shF = B(23, -106.5);         // 뒷어깨(화면 왼) · 앞어깨(화면 오)
        var hand0 = { x: 12 + idle * 0.25 + rdx * 0.01, y: -104 + rdy * 0.015 + wag * 8 };
        var handC = { x: 40, y: -112 };                         // 컨택 부근: 앞으로 내민 손
        var handF = { x: 24, y: -132 + wag * 6 };               // 피니시: 어깨 위로 높이 치켜올린 손
        var ANG0 = -2.12;                                       // 코킹: 배트가 뒤어깨 위로 (위-뒤)
        var ANGF = -7.30;                                       // 풀스윙 피니시(반시계로 크게 휘돌아 위-앞)
        var hand, ang, elB, elF;
        if (celeb) {
          hand = hand0;
          ang = ANG0;
          elB = { x: shB.x - 13, y: shB.y - 20 };
          elF = { x: shF.x + 13, y: shF.y - 20 };
        } else if (sad) {
          hand = { x: 16, y: -72 + Math.sin(sadT * 2.2) * 1.2 };
          ang = 1.1 + Math.sin(sadT * 2.2) * 0.03;
          elB = { x: shB.x + 1, y: shB.y + 24 };
          elF = { x: shF.x + 10, y: shF.y + 20 };
        } else if (!swinging) {
          hand = hand0;
          ang = ANG0 + wag * 1.6 + rdy * 0.002;
          elB = { x: shB.x + 2 + idle * 0.2, y: shB.y + 22 };
          elF = { x: shF.x + 11 + idle * 0.2, y: shF.y + 15 };
        } else {
          if (e < 0.66) { var u1 = e / 0.66; hand = { x: lerp(hand0.x, handC.x, u1), y: lerp(hand0.y, handC.y, u1) }; }
          else { var u2 = (e - 0.66) / 0.34; hand = { x: lerp(handC.x, handF.x, u2), y: lerp(handC.y, handF.y, u2) }; }
          ang = lerp(ANG0, ANGF, e);
          elB = { x: shB.x + lerp(2, 14, e), y: shB.y + lerp(22, 12, e) };
          elF = { x: shF.x + lerp(11, 15, e), y: shF.y + lerp(15, 6, e) };
        }
        /* 세리머니 양팔 번쩍(주먹 불끈): 점프 박자에 맞춰 팔을 위아래로 펌핑 */
        var pump = Math.abs(Math.sin(celebT * 8.2)) * 8;
        var wave = Math.sin(celebT * 4.1) * 5;
        var handL = { x: shB.x - 18 - wave, y: shB.y - 46 - pump };
        var handR = { x: shF.x + 18 + wave, y: shF.y - 46 - pump };

        /* 스윙 배트 블러 — 아래에서 위로 쓸고 올라가는 큰 잔상 아크 */
        if (swinging && st > 0.02) {
          ctx.save();
          var blurSpan = Math.min(2.9, Math.max(0.5, (ANG0 - ang) * 0.86));
          for (var g2 = 0; g2 < 6; g2++) {
            var ga = ang + blurSpan * (g2 / 6);
            var gb = ang + blurSpan * ((g2 + 1) / 6);
            ctx.fillStyle = 'rgba(255,242,180,' + (0.30 - g2 * 0.045) + ')';
            ctx.beginPath();
            ctx.moveTo(hand.x, hand.y);
            ctx.arc(hand.x, hand.y, 84, ga, gb);
            ctx.closePath(); ctx.fill();
          }
          ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 4.2; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(hand.x, hand.y, 80, ang + 0.1, ang + Math.min(1.6, blurSpan)); ctx.stroke();
          ctx.restore();
        }

        /* ── 두 팔: 이두·전완이 벌어진 근육질 팔 (어깨 → 팔꿈치 → 손) ── */
        function arm(sh, el, hd, dark) {
          var mx1 = (sh.x + el.x) / 2, my1 = (sh.y + el.y) / 2;
          var ux = el.x - sh.x, uy = el.y - sh.y, ul = Math.sqrt(ux * ux + uy * uy) || 1;
          var px1 = -uy / ul, py1 = ux / ul;
          hrLimb([sh, { x: mx1 + px1 * 2.4, y: my1 + py1 * 2.4 }, el],
            [7.6, 9.0, 6.3], dark ? '#e7b27e' : SKIN_L, dark ? SKIN : '#f4c493', dark ? '#b3743f' : SKIN_D, 'rgba(104,54,20,.62)', 1.5, 8);
          var vx = hd.x - el.x, vy = hd.y - el.y, vl = Math.sqrt(vx * vx + vy * vy) || 1;
          var px2 = -vy / vl, py2 = vx / vl;
          hrLimb([el, { x: (el.x + hd.x) / 2 + px2 * 1.9, y: (el.y + hd.y) / 2 + py2 * 1.9 }, { x: hd.x - vx / vl * 3, y: hd.y - vy / vl * 3 }],
            [6.1, 8.3, 5.2], dark ? '#e7b27e' : SKIN_L, dark ? SKIN : '#f2bf8e', dark ? '#a86a36' : SKIN_D, 'rgba(104,54,20,.62)', 1.5, 8);
          ctx.strokeStyle = dark ? 'rgba(255,225,190,.35)' : 'rgba(255,238,214,.7)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(mx1 + px1 * 2 - ux / ul * 3, my1 + py1 * 2 - uy / ul * 3); ctx.lineTo(mx1 + px1 * 2 + ux / ul * 2, my1 + py1 * 2 + uy / ul * 2); ctx.stroke();
        }
        arm(shB, elB, hand, true);
        arm(shF, elF, hand, false);

        function fist(hd, dark) {
          ctx.fillStyle = dark ? '#e7b27e' : '#f7ca9a';
          ctx.beginPath(); ctx.arc(hd.x, hd.y, 7.8, 0, TAU); ctx.fill();
          ctx.strokeStyle = 'rgba(104,54,20,.62)'; ctx.lineWidth = 1.5; ctx.stroke();
          ctx.strokeStyle = 'rgba(104,54,20,.45)'; ctx.lineWidth = 1.1;
          ctx.beginPath(); ctx.arc(hd.x, hd.y - 1.6, 4.4, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(hd.x - 2.6, hd.y - 0.4); ctx.lineTo(hd.x + 2.6, hd.y - 0.4); ctx.stroke();
        }

        if (celeb) {
          /* 두 팔을 하늘로 번쩍 든 주먹 환호 */
          arm(shB, elB, handL, true);
          arm(shF, elF, handR, false);
          fist(handL, true);
          fist(handR, false);
          /* 반짝임 별: 양 주먹 주변 */
          for (var st2 = 0; st2 < 2; st2++) {
            var fh = st2 ? handR : handL;
            var tw2 = 0.5 + 0.5 * Math.sin(celebT * 11 + st2 * 2.1);
            ctx.save();
            ctx.globalAlpha = 0.45 + 0.55 * tw2;
            ctx.fillStyle = '#fff6c4';
            ctx.translate(fh.x + (st2 ? 12 : -12), fh.y - 12 - tw2 * 4);
            for (var q2 = 0; q2 < 8; q2++) {
              var a2 = (q2 / 8) * TAU, rd2 = q2 % 2 === 0 ? 8 * tw2 + 3 : 2.6;
              if (q2 === 0) ctx.moveTo(Math.cos(a2) * rd2, Math.sin(a2) * rd2);
              else ctx.lineTo(Math.cos(a2) * rd2, Math.sin(a2) * rd2);
            }
            ctx.closePath(); ctx.fill();
            ctx.restore();
          }
        } else {
          /* 손목 밴드 + 타격 장갑 (두 손 겹쳐 쥔 모습) */
          ctx.fillStyle = RED;
          ctx.beginPath(); ctx.arc(hand.x - Math.cos(ang) * 6.4, hand.y - Math.sin(ang) * 6.4, 5.4, 0, TAU); ctx.fill();
          ctx.fillStyle = '#f6f3ec';
          ctx.beginPath(); ctx.arc(hand.x, hand.y, 6.0, 0, TAU); ctx.fill();
          ctx.strokeStyle = RED; ctx.lineWidth = 1.8; ctx.stroke();
          ctx.fillStyle = 'rgba(30,36,80,.30)';
          ctx.beginPath(); ctx.arc(hand.x + 2, hand.y + 2.2, 2.2, 0, TAU); ctx.fill();
          ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(hand.x - 2.4, hand.y + 1.6, 2.1, 0, TAU); ctx.fill();
          ctx.strokeStyle = 'rgba(30,36,80,.35)'; ctx.lineWidth = 1.1;
          ctx.beginPath(); ctx.moveTo(hand.x + 1.5, hand.y - 4.6); ctx.lineTo(hand.x + 4.2, hand.y - 2.4); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(hand.x + 3.4, hand.y + 0.4); ctx.lineTo(hand.x + 5.6, hand.y + 1.4); ctx.stroke();

          /* ── 배트 (나무 배럴 — 손잡이 → 테이퍼 → 굵은 배럴 → 끝동) ── */
          var batLen = 92;
          function cat(k) { return { x: hand.x + Math.cos(ang) * batLen * k, y: hand.y + Math.sin(ang) * batLen * k }; }
          var k1 = cat(0.30), k2 = cat(0.42), k3 = cat(0.92), k4 = cat(1.0);
          ctx.strokeStyle = '#1d234c'; ctx.lineWidth = 6.2; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(hand.x, hand.y); ctx.lineTo(k1.x, k1.y); ctx.stroke();
          ctx.fillStyle = '#11162f'; ctx.beginPath(); ctx.arc(hand.x - Math.cos(ang) * 4.6, hand.y - Math.sin(ang) * 4.6, 4.4, 0, TAU); ctx.fill();
          hrLimb([k2, { x: (k2.x + k3.x) / 2, y: (k2.y + k3.y) / 2 }, k3], [4.4, 5.9, 6.8], '#f0c47c', '#d29a52', '#9a6428', 'rgba(70,38,10,.55)', 1.4, 6);
          ctx.strokeStyle = 'rgba(255,248,220,.7)'; ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(k2.x + Math.cos(ang) * 10 - Math.sin(ang) * 2.6, k2.y + Math.sin(ang) * 10 + Math.cos(ang) * 2.6 - 1.2);
          ctx.lineTo(k3.x - Math.cos(ang) * 4 - Math.sin(ang) * 2.8, k3.y - Math.sin(ang) * 4 + Math.cos(ang) * 2.8 - 1.4);
          ctx.stroke();
          ctx.fillStyle = '#7c4c1c'; ctx.beginPath(); ctx.arc(k4.x, k4.y, 5.4, 0, TAU); ctx.fill();
          ctx.strokeStyle = 'rgba(255,220,170,.45)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(k4.x, k4.y, 5.4, -2.2, -0.4); ctx.stroke();
          /* 배트 스윙 속도선(컨택 부근) */
          if (swinging && st > 0.05 && st < 0.85) {
            ctx.save(); ctx.globalAlpha = 0.35;
            ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6;
            for (var sl = 0; sl < 3; sl++) {
              var off = -0.16 - sl * 0.13;
              ctx.beginPath();
              ctx.moveTo(hand.x + Math.cos(ang + off) * batLen * 0.5, hand.y + Math.sin(ang + off) * batLen * 0.5);
              ctx.lineTo(hand.x + Math.cos(ang + off) * batLen * 1.02, hand.y + Math.sin(ang + off) * batLen * 1.02);
              ctx.stroke();
            }
            ctx.restore();
          }
        }

        /* ── 목 + 머리 + 헬멧 (투수 쪽(오른쪽)을 바라보는 뒷모습 3/4) ── */
        var hp = B(1.5, -126);
        var hx = hp.x + e * 3, hy = hp.y + idle * 0.3 + (sad ? 5 : 0);
        hrLimb([{ x: hx - 1.5, y: hy + 5 }, { x: hx - 1.5, y: hy + 17 }], [6.2, 7.0], '#f5c391', '#e5ae79', '#b97a45', 'rgba(104,54,20,.5)', 1.3, 6);
        ctx.save(); ctx.translate(hx, hy);
        ctx.rotate(-e * 0.10 + (celeb ? -0.16 + Math.sin(celebT * 8.2) * 0.06 : 0) + (sad ? 0.34 : 0));
        /* 얼굴 옆선 (오른쪽 프로필) */
        ctx.fillStyle = SKIN;
        ctx.beginPath();
        ctx.moveTo(1, -12.5);
        ctx.quadraticCurveTo(10.5, -11, 11.8, -2.6);
        ctx.quadraticCurveTo(13.4, 1.2, 12.2, 3.8);
        ctx.quadraticCurveTo(11.5, 5.6, 10.2, 6.9);
        ctx.quadraticCurveTo(10.6, 10.2, 8.0, 12.6);
        ctx.quadraticCurveTo(2.2, 14.6, -4.6, 12.2);
        ctx.quadraticCurveTo(-12.2, 8.8, -11.6, -1.2);
        ctx.quadraticCurveTo(-11, -12, 1, -12.5);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(104,54,20,.45)'; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.fillStyle = 'rgba(150,84,40,.30)';
        ctx.beginPath(); ctx.moveTo(-4.5, 12.2); ctx.quadraticCurveTo(3.4, 14.4, 8.0, 12.6); ctx.quadraticCurveTo(4.2, 10, -4.5, 10.4); ctx.closePath(); ctx.fill();
        /* 눈·눈썹·입 */
        ctx.fillStyle = '#1c2444';
        if (celeb) { ctx.beginPath(); ctx.arc(8.0, 0.6, 1.6, Math.PI, 0); ctx.fill(); }
        else { ctx.beginPath(); ctx.ellipse(8.0, 0.6, 1.35, sad ? 0.6 : 1.0, 0, 0, TAU); ctx.fill(); }
        ctx.strokeStyle = '#2f2a1e'; ctx.lineWidth = 1.7;
        ctx.beginPath(); ctx.moveTo(10.6, -2.6 + (celeb ? -1.2 : sad ? 1.4 : 0)); ctx.lineTo(5.8, -3.0 - (celeb ? 0.8 : 0)); ctx.stroke();
        if (celeb) {
          /* 환호하는 활짝 웃는 입 */
          ctx.fillStyle = '#5a1f22';
          ctx.beginPath(); ctx.ellipse(8.2, 8.2, 3.0, 2.4, 0, 0, TAU); ctx.fill();
          ctx.strokeStyle = '#7a4032'; ctx.lineWidth = 1.2; ctx.stroke();
          ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.ellipse(8.2, 7.2, 2.2, 0.7, 0, 0, TAU); ctx.fill();
        } else if (sad) {
          ctx.strokeStyle = '#7a4032'; ctx.lineWidth = 1.3;
          ctx.beginPath(); ctx.moveTo(10.0, 9.0); ctx.quadraticCurveTo(7.6, 7.4, 5.4, 8.6); ctx.stroke();
        } else {
          ctx.strokeStyle = '#7a4032'; ctx.lineWidth = 1.3;
          ctx.beginPath(); ctx.moveTo(9.8, 7.6); ctx.quadraticCurveTo(7.4, 8.4, 5.6, 7.4); ctx.stroke();
        }
        /* 헬멧 (뒤통수 돔 + 귀덮개 + 챙) */
        var hd = ctx.createLinearGradient(-14, -17, 10, 5);
        hd.addColorStop(0, '#3f66e4'); hd.addColorStop(0.55, '#2745b4'); hd.addColorStop(1, '#14297a');
        ctx.fillStyle = hd;
        ctx.beginPath();
        ctx.moveTo(-12.4, 2.6);
        ctx.quadraticCurveTo(-14.8, -13.2, -1.6, -17.0);
        ctx.quadraticCurveTo(11.4, -18.6, 14.6, -7.2);
        ctx.quadraticCurveTo(15.8, -1.4, 11.8, -0.4);
        ctx.lineTo(9.6, -5.6);
        ctx.quadraticCurveTo(3.8, -11.4, -3.6, -7.4);
        ctx.quadraticCurveTo(-7.2, -0.2, -6.4, 10.4);
        ctx.quadraticCurveTo(-10.2, 9.4, -12.4, 2.6);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(8,12,44,.55)'; ctx.lineWidth = 1.4; ctx.stroke();
        /* 귀(헬멧 귀덮개 아래) + 귀덮개 통풍 구멍 */
        ctx.fillStyle = '#e2a878'; ctx.strokeStyle = 'rgba(104,54,20,.5)'; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.ellipse(-7.4, 2.6, 2.3, 3.4, 0.12, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(8,12,44,.55)';
        ctx.beginPath(); ctx.ellipse(-7.6, 2.4, 1.05, 1.7, 0.12, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(8,12,44,.42)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(-1.2, -16.4); ctx.quadraticCurveTo(-5.4, -8.8, -5.0, 0.4); ctx.stroke();
        var bg3 = ctx.createLinearGradient(8, -7, 26, -2);
        bg3.addColorStop(0, '#1d3396'); bg3.addColorStop(1, '#0d1a56');
        ctx.fillStyle = bg3;
        ctx.beginPath();
        ctx.moveTo(9.6, -7.8);
        ctx.quadraticCurveTo(21.6, -8.0, 26, -2.6);
        ctx.quadraticCurveTo(20.6, -3.9, 13, -2.6);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.34)';
        ctx.beginPath(); ctx.ellipse(-2.8, -12.6, 6.8, 2.5, -0.42, 0, TAU); ctx.fill();
        ctx.restore();

        ctx.restore();
      }

      function drawReticle() {
        if (phase === 'over' || phase === 'lose' || phase === 'ceremony' || phase === 'roundbreak' || phase === 'win') return;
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
          var a = k < 0.10 ? k / 0.10 : 1 - Math.pow(clamp((k - 0.58) / 0.42, 0, 1), 2);
          var sc = 1;
          if (p.big) {
            /* 크게 튀어오르는 팝 효과: 0.3 → 1.22 → 1.0 */
            sc = p.life < 0.18 ? 0.3 + 0.92 * easeOut(p.life / 0.18) : 1.22 - 0.22 * clamp((p.life - 0.18) / 0.14, 0, 1);
          }
          ctx.save();
          ctx.globalAlpha = clamp(a, 0, 1);
          ctx.translate(p.x, p.y - k * (p.big ? 26 : 34));
          ctx.scale(sc, sc);
          ctx.font = '900 ' + p.size + 'px ' + SANS;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.lineJoin = 'round';
          ctx.lineWidth = p.big ? 9 : 5; ctx.strokeStyle = 'rgba(8,12,40,.9)';
          if (p.big) { ctx.shadowColor = p.color; ctx.shadowBlur = 20; }
          ctx.strokeText(p.text, 0, 0);
          ctx.shadowBlur = 0;
          ctx.fillStyle = p.color;
          ctx.fillText(p.text, 0, 0);
          ctx.restore();
        }
      }

      function drawCanvasInfo() {
        /* 왼쪽 위: 현재 라운드 배지 + 20점 진행 바 + 아웃(기회) 표시 */
        ctx.save();
        var cfg = roundCfg(round);
        ctx.fillStyle = 'rgba(8,12,40,.80)';
        rr(ctx, 12, 10, 250, 38, 11); ctx.fill();
        ctx.strokeStyle = 'rgba(255,226,122,.65)'; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffe27a'; ctx.font = '900 16px ' + SANS;
        ctx.fillText('🏆 ' + cfg.name, 22, 26);
        ctx.fillStyle = roundScore >= TARGET_SCORE ? '#7dffb0' : '#ffffff'; ctx.font = '900 15px ' + MONO;
        ctx.textAlign = 'right';
        ctx.fillText(roundScore + ' / ' + TARGET_SCORE + '점', 254, 26);
        /* 20점 진행 바 */
        ctx.fillStyle = 'rgba(255,255,255,.18)'; rr(ctx, 22, 38, 230, 5, 2.5); ctx.fill();
        var pk = clamp(roundScore / TARGET_SCORE, 0, 1);
        if (pk > 0) {
          var pg = ctx.createLinearGradient(22, 0, 22 + 230 * pk, 0);
          pg.addColorStop(0, '#ffe27a'); pg.addColorStop(1, pk >= 1 ? '#7dffb0' : '#ff9f1c');
          ctx.fillStyle = pg; rr(ctx, 22, 38, Math.max(4, 230 * pk), 5, 2.5); ctx.fill();
        }
        /* 아웃(기회) 표시: 3개 중 몇 아웃인지 */
        if (phase !== 'win' && phase !== 'roundbreak' && phase !== 'ceremony') {
          ctx.fillStyle = 'rgba(8,12,40,.80)';
          rr(ctx, 12, 56, 128, 28, 9); ctx.fill();
          ctx.strokeStyle = outs >= MAX_OUTS - 1 ? 'rgba(255,90,110,.8)' : 'rgba(160,190,255,.5)'; ctx.lineWidth = 1.5; ctx.stroke();
          for (var o = 0; o < MAX_OUTS; o++) {
            ctx.fillStyle = o < outs ? '#ff5c6d' : 'rgba(255,255,255,.22)';
            ctx.beginPath(); ctx.arc(28 + o * 19, 70, 6.5, 0, TAU); ctx.fill();
          }
          ctx.fillStyle = '#dbe4ff'; ctx.font = '900 12px ' + SANS; ctx.textAlign = 'left';
          ctx.fillText('아웃', 86, 70);
        }
        ctx.restore();
      }

      /* ── 세리머니 컨페티 · 배트 플립 · 결승 트로피 ────────── */
      function drawConfetti() {
        for (var i = 0; i < confetti.length; i++) {
          var c = confetti[i];
          var a = c.life > c.max - 0.5 ? clamp((c.max - c.life) / 0.5, 0, 1) : 1;
          ctx.save();
          ctx.globalAlpha = a * 0.95;
          ctx.translate(c.x, c.y);
          ctx.rotate(c.rot);
          ctx.fillStyle = c.color;
          ctx.fillRect(-c.w / 2, -c.h / 2, c.w, Math.max(2, c.h * Math.abs(Math.cos(c.rot * 1.7 + c.ph))));
          ctx.restore();
        }
      }
      function drawBatFlip() {
        if (!batFlip) return;
        var b = batFlip;
        var alpha = b.t > 1.25 ? clamp((1.9 - b.t) / 0.65, 0, 1) : 1;
        if (alpha <= 0) return;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(b.x, b.y);
        ctx.rotate(b.rot);
        /* 공중으로 높이 띄운 나무 배트 (손잡이 −46 → 배럴 +52) */
        ctx.fillStyle = '#1d234c';
        rr(ctx, -46, -4.5, 40, 9, 4.5); ctx.fill();
        var g = ctx.createLinearGradient(0, -9, 0, 9);
        g.addColorStop(0, '#f0c47c'); g.addColorStop(0.5, '#d29a52'); g.addColorStop(1, '#9a6428');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(-10, -5.5); ctx.quadraticCurveTo(22, -10, 50, -9); ctx.quadraticCurveTo(58, 0, 50, 9); ctx.quadraticCurveTo(22, 10, -10, 5.5); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(70,38,10,.55)'; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.fillStyle = 'rgba(255,248,220,.7)'; rr(ctx, 8, -6.5, 30, 2.4, 1.2); ctx.fill();
        ctx.fillStyle = '#7c4c1c'; ctx.beginPath(); ctx.arc(52, 0, 4.2, 0, TAU); ctx.fill();
        /* 회전 잔상 */
        ctx.strokeStyle = 'rgba(255,240,190,.32)'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0, 0, 58, b.rot + 2.0, b.rot + 2.9); ctx.stroke();
        ctx.restore();
      }
      function drawTrophy() {
        /* 결승 승리: 황금 트로피 + 반짝임 (세리머니 중 결승이면 잠시 뒤 등장) */
        var isFinal = round >= ROUND_NAMES.length - 1;
        if (!isFinal) return;
        var showT = phase === 'win' ? 1 : (phase === 'ceremony' || phase === 'roundbreak') ? clamp((celebT - 0.5) / 0.4, 0, 1) : 0;
        if (showT <= 0) return;
        var tx = 520, ty = 222 - Math.sin(time * 2.4) * 6, sc = 1.3 * showT;
        ctx.save();
        ctx.translate(tx, ty); ctx.scale(sc, sc);
        ctx.shadowColor = 'rgba(255,210,80,.95)'; ctx.shadowBlur = 26;
        var tg = ctx.createLinearGradient(-34, -60, 34, 60);
        tg.addColorStop(0, '#fff3a8'); tg.addColorStop(0.45, '#ffd23d'); tg.addColorStop(1, '#c9860a');
        /* 컵 */
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.moveTo(-30, -54); ctx.lineTo(30, -54);
        ctx.quadraticCurveTo(30, -6, 8, 4); ctx.lineTo(-8, 4);
        ctx.quadraticCurveTo(-30, -6, -30, -54); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(120,70,0,.55)'; ctx.lineWidth = 2; ctx.stroke();
        /* 양쪽 손잡이 */
        ctx.strokeStyle = '#ffd23d'; ctx.lineWidth = 6.5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(-30, -36, 16, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
        ctx.beginPath(); ctx.arc(30, -36, 16, -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke();
        /* 기둥·받침 */
        ctx.fillStyle = tg;
        rr(ctx, -7, 4, 14, 16, 3); ctx.fill();
        rr(ctx, -17, 18, 34, 8, 3); ctx.fill();
        rr(ctx, -25, 26, 50, 10, 4); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#7a4a00'; ctx.font = '900 27px ' + SANS; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('1', 0, -28);
        /* 별 반짝임 */
        for (var i = 0; i < 5; i++) {
          var a = time * 2.2 + i * 1.256, rr2 = 60 + 8 * Math.sin(time * 3 + i);
          var sx = Math.cos(a) * rr2, sy = Math.sin(a * 1.3) * 46 - 22;
          var tw = 0.5 + 0.5 * Math.sin(time * 7 + i * 2);
          ctx.globalAlpha = showT * (0.4 + 0.6 * tw);
          ctx.fillStyle = '#fff6c4';
          ctx.beginPath();
          for (var q = 0; q < 8; q++) {
            var ang2 = (q / 8) * TAU, rad = q % 2 === 0 ? 6 * tw + 2.5 : 2;
            if (q === 0) ctx.moveTo(sx + Math.cos(ang2) * rad, sy + Math.sin(ang2) * rad);
            else ctx.lineTo(sx + Math.cos(ang2) * rad, sy + Math.sin(ang2) * rad);
          }
          ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }

      function drawShock() {
        if (!shock) return;
        var k = clamp(shock.t / shock.dur, 0, 1);
        var R = 14 + k * (shock.hr ? 120 : 72);
        ctx.save();
        ctx.globalAlpha = (1 - k) * (shock.hr ? 0.9 : 0.6);
        ctx.strokeStyle = shock.hr ? '#fff4c4' : '#ffffff'; ctx.lineWidth = (shock.hr ? 6.5 : 4) * (1 - k * 0.7);
        ctx.beginPath(); ctx.arc(shock.x, shock.y, R, 0, TAU); ctx.stroke();
        if (shock.hr) {
          ctx.strokeStyle = 'rgba(255,170,60,.9)'; ctx.lineWidth = 3.4 * (1 - k);
          ctx.beginPath(); ctx.arc(shock.x, shock.y, R * 0.72, 0, TAU); ctx.stroke();
          /* 별 모양 섬광 */
          ctx.fillStyle = 'rgba(255,250,220,' + (0.85 * (1 - k)) + ')';
          var spikes = 10, r1 = 26 * (0.5 + k), r0 = 9 * (0.5 + k * 0.4);
          ctx.beginPath();
          for (var q = 0; q < spikes * 2; q++) {
            var a = (q / (spikes * 2)) * TAU + 0.2, rr2 = (q % 2 === 0) ? r1 : r0;
            if (q === 0) ctx.moveTo(shock.x + Math.cos(a) * rr2, shock.y + Math.sin(a) * rr2);
            else ctx.lineTo(shock.x + Math.cos(a) * rr2, shock.y + Math.sin(a) * rr2);
          }
          ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }

      function draw() {
        ctx.save();
        if (punch > 0) {
          var z = 1 + 0.055 * punch * punch;
          ctx.translate(punchX, punchY); ctx.scale(z, z); ctx.translate(-punchX, -punchY);
        }
        if (shake > 0) {
          var s = shake;
          ctx.translate((Math.random() - 0.5) * s * 22, (Math.random() - 0.5) * s * 22);
        }
        drawSky();
        drawStadium();
        drawFireworks();
        drawField();
        drawPitcher();
        drawStrikeZone();
        drawBatter();
        drawBatFlip();
        drawTrophy();
        drawPitchBall();
        drawHitBall();
        drawShock();
        drawCatcherMitt();
        drawReticle();
        drawHintChip();
        drawConfetti();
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
        var def = (pitch && phase !== 'over' && phase !== 'lose' && phase !== 'ceremony' && phase !== 'roundbreak' && phase !== 'win') ? (phase === 'ready' ? null : pitch.def) : null;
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
        if (punch > 0) punch = Math.max(0, punch - dt / 0.22);
        if (shock) { shock.t += dt; if (shock.t >= shock.dur) shock = null; }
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
        for (i = confetti.length - 1; i >= 0; i--) {
          var cf = confetti[i];
          cf.life += dt;
          if (cf.life >= cf.max || cf.y > H + 30) { confetti.splice(i, 1); continue; }
          cf.vy += 95 * dt; cf.vx *= (1 - 0.6 * dt);
          cf.x += (cf.vx + Math.sin(cf.life * cf.sway + cf.ph) * 34) * dt;
          cf.y += cf.vy * dt;
          cf.rot += cf.vr * dt;
        }
        if (batFlip) {
          batFlip.t += dt; batFlip.vy += 560 * dt;
          batFlip.x += batFlip.vx * dt; batFlip.y += batFlip.vy * dt; batFlip.rot += batFlip.vr * dt;
          if (batFlip.t > 1.9) batFlip = null;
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
          var slowK = slowT > 0 ? 0.28 : 1;
          if (slowT > 0) slowT = Math.max(0, slowT - dt);
          var dtR = dt * slowK;
          phaseT += dtR;
          if (pitch && !pitch.hit) pitch.flightT += dtR;
          if (hitBall) {
            hitBall.t += dtR;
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
        } else if (phase === 'ceremony') {
          /* 라운드 승리 세리머니: 배트 플립 → 양팔 번쩍 환호·점프 → 컨페티·불꽃놀이 */
          phaseT += dt; celebT += dt;
          if (Math.random() < dt * 16) spawnConfettiPiece();
          if (celebFwN === 0 && phaseT >= 0.85) {
            celebFwN = 1;
            spawnFirework(rand(120, 780), rand(40, 150), CONF_COLS[Math.floor(Math.random() * CONF_COLS.length)], 0);
            spawnFirework(rand(120, 780), rand(40, 150), CONF_COLS[Math.floor(Math.random() * CONF_COLS.length)], 0.12);
            SND.play('boom');
          }
          if (celebFwN === 1 && phaseT >= 1.75) {
            celebFwN = 2;
            spawnFirework(rand(120, 780), rand(40, 150), CONF_COLS[Math.floor(Math.random() * CONF_COLS.length)], 0);
            spawnFirework(rand(120, 780), rand(40, 150), CONF_COLS[Math.floor(Math.random() * CONF_COLS.length)], 0.14);
          }
          if (phaseT >= 2.6) showRoundOverlay();
        } else if (phase === 'roundbreak' || phase === 'win') {
          /* 오버레이 뒤로도 환호·컨페티·불꽃놀이가 계속된다 */
          phaseT += dt; celebT += dt;
          if (Math.random() < dt * 9) spawnConfettiPiece();
          fwTimer -= dt;
          if (fwTimer <= 0) {
            fwTimer = 0.9;
            spawnFirework(rand(120, 780), rand(40, 150), CONF_COLS[Math.floor(Math.random() * CONF_COLS.length)], 0);
          }
        } else if (phase === 'lose') {
          phaseT += dt; sadT += dt;
          if (phaseT >= 1.1) showLoseOverlay();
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
        if (overlayAction === 'next') {
          startRound(round + 1);
        } else if (overlayAction === 'restart') {
          startGame();
        } else {
          /* 패배: 같은 라운드 재도전 (누적 점수는 유지) */
          var keepTotal = totalScore;
          startRound(round);
          totalScore = keepTotal;
          updateHud();
        }
        if (retryBtn.blur) retryBtn.blur();
      }, { signal: ac.signal });

      over2Btn.addEventListener('click', function () {
        startGame();
        if (over2Btn.blur) over2Btn.blur();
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
