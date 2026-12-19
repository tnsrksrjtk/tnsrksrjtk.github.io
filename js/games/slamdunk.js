/* 동구 아케이드 — 게임 23: 🏀 동구 슬램 덩크 (묵직한 횡스크롤 2on2 코트 농구)
   슈퍼패미컴 슬램덩크 스타일 — 느긋하고 묵직한 드리블, 슛 파워 게이지(초록 구간),
   골밑 슬램 덩크, 패스·대시·스틸·블록 점프, 90초 쿼터제 스테이지 */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };

  /* ── 무대 상수 (가상 좌표 960×600) ───────────────────────────── */
  var W = 960, H = 600;
  var GROUND = 506;                      // 선수 발이 닿는 지면 y
  var COURT_L = 54, COURT_R = 906;
  var P_MIN = 78, P_MAX = 882;           // 선수 좌우 한계
  var G = 1500;                          // 공 중력(px/s²)
  var BALL_R = 12;
  var THREE_DIST = 330;                  // 3점 라인: 림에서 이 거리 밖
  var DUNK_RANGE = 132;                  // 덩크 가능 범위(페인트존)
  var LONG_DUNK_RANGE = 225;             // 롱 덩크 가능 범위(자유투 라인~3점 라인 안쪽)
  var REBOUND_V = 560;                   // R 리바운드 점프 초속(높이 점프)
  var REBOUND_LEAP = 300;                // 리바운드 점프 가로 추격 속도(px/s)
  var REBOUND_REACH_X = 46;              // 리바운드 캐치 좌우 범위(px)
  var PUTBACK_TIME = 1.0;                // 공격 리바운드 후 풋백 덩크 가능 시간(초)
  var INBOUND_TIME = 0.85;               // 인바운드 자리 잡은 뒤 패스까지 대기(초)
  var INBOUND_L = 36, INBOUND_R = 924;   // 엔드라인 인바운드 자리(코트 바닥 선 밖)
  var STAGE_TIME = 90;                   // 쿼터 제한 시간(초)
  var EXTRA_TIME = 15;                   // 동점일 때 연장 시간
  var BEST_KEY = 'best_slamdunk';
  var JUMP_V = 430;                      // 블록 점프 초속
  var SHOT_HOP_V = 300;                  // 점프 슛 살짝 뜨는 높이
  var GRAV_J = 1250;
  var MOVE_SPEED = 172;                  // 묵직하고 느긋한 이동 속도
  var DASH_SPEED = 430;
  var DASH_TIME = 0.2;
  var DASH_CD = 1.0;
  var CHARGE_TIME = 1.4;                 // 게이지 0 → 1.0 까지 (기존 0.8 → 약 57% 속도로 여유롭게)
  var OVER_CHARGE = 1.16;                // 이 이상이면 과충전 자동 슛
  var FAKE_MIN = 0.18;                   // 이보다 짧게 놓으면 페이크(약 0.25초 톡)
  var GREEN_LO = 0.72, GREEN_HI = 0.96;  // 초록 스윗스팟(최고 성공률) — 약 0.34초 창
  var HOLD_H = 146;                      // 머리 위로 든 손(공) 높이
  var BLOCK_H = 146;                     // 블록 점프 손 높이
  var JUMP_CHARGE = 0.42;                // 차지 중 이 지점에서 점프 슛 도약
  var CHARGE_JUMP_V = 350;               // 차지 점프슛 초속(묵직하고 느린 도약)
  var GRAV_SHOT = 850;                   // 점프슛 전용 중력(기존 1250 → 체공 약 0.82초로 여유롭게)
  var DEPTH_Y = 44;                      // 2.5D 코트 깊이: z=±1일 때 화면 세로 이동(px) — 위(-1)·아래(+1)
  var Z_WORLD = 173;                     // z=±1의 월드 거리(px) — 3점 라인 타원(330×84) 비율과 일치
  var Z_SCALE = 0.14;                    // 원근 크기 보정(위 0.86 ↔ 아래 1.14)
  var Z_MIN = -1, Z_MAX = 1;             // 코트 위(골대 쪽·안쪽 레인) ↔ 아래(사이드라인·외곽)
  var Z_SPEED = 1.0;                     // 위·아래 이동 속도(z/초 ≈ 월드 173px/s, 좌우 이동과 같은 페이스)
  var JUMPPASS_T = 0.17;                 // 점프 패스 공중 릴리스까지
  var JUMPPASS_V = 360;                  // 점프 패스 도약 초속
  var OPEN_TIME = 1.6;                   // 점프 패스 후 노마크 찬스 지속 시간

  var HOOP_R = { side: 'R', rimX: 846, rimY: 246, rimHalf: 26, bbX: 884, bbTop: 132, bbBot: 262, poleX: 902 };
  var HOOP_L = { side: 'L', rimX: 114, rimY: 246, rimHalf: 26, bbX: 76, bbTop: 132, bbBot: 262, poleX: 58 };

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rnd(n) { var x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); }
  function rr(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }

  /* ── 2.5D 코트 깊이(z: 위 -1 ↔ 아래 +1) 도우미 ─────────────── */
  function floorY(z) { return GROUND + (z || 0) * DEPTH_Y; }
  function scaleAt(z) { return 1 + (z || 0) * Z_SCALE; }
  function hoopDist(p, hoop) {
    var dx = p.x - hoop.rimX, dz = (p.z || 0) * Z_WORLD;
    return Math.sqrt(dx * dx + dz * dz);
  }

  /* ── 스테이지별 AI 난이도 ──────────────────────────────────────── */
  function stageCfg(stage) {
    var s = Math.max(0, stage - 1);
    return {
      aiSpeed: Math.min(196, 124 + s * 11),
      aiShot: Math.min(0.80, 0.38 + s * 0.075),
      aiReact: Math.max(0.26, 0.78 - s * 0.085),
      aiSteal: Math.min(0.46, 0.06 + s * 0.05),
      aiStealCd: Math.max(1.2, 2.6 - s * 0.22),
      aiDash: Math.min(0.8, 0.18 + s * 0.11),
      aiDunk: Math.min(0.7, 0.18 + s * 0.1),
      aiWindup: Math.max(0.34, 0.62 - s * 0.05)
    };
  }

  Arcade.register({
    id: 'slamdunk',
    title: '동구 슬램 덩크',
    emoji: '🏀',
    theme: 'slamdunk',
    tags: ['농구', '스포츠'],
    desc: '↑↓←→로 코트 위·아래까지 누비는 2.5D 2on2 코트 농구! 느긋해진 슛 게이지를 초록 스윗스팟에서 놓아 3점슛을 꽂고, 골밑·자유투 라인 안쪽에서는 롱 에어 슬램 덩크! R 리바운드·리바운드 덩크, 엔드라인 인바운드까지. 블록·스틸·패스로 AI를 꺾고 90초 승부를 가져오세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) {
      if (v === null || v === undefined) return '-';
      return Arcade.fmtNumber(v) + '점';
    },
    controls: '←→↑↓ / WASD 이동(코트 위·아래·좌·우!) · Space: 슛 게이지(길게, 초록 구간!)·골밑/롱 슬램 덩크·수비 블록 점프 · E: 🤲 패스/스틸, 차지·점프 중엔 ⚡ 점프 패스! · R: 🖐 리바운드(공격 리바운드 후 Space = 🔥 리바운드 덩크!) · Shift: 대시',
    mount: function (root) {
      root.innerHTML =
        '<div class="game-shell sd-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🏀 동구 슬램 덩크</h1>' +
              '<p class="sub">묵직한 2.5D 코트 농구 — 위·아래로 누비며, 느긋한 게이지를 초록 스윗스팟에서 놓고 골밑에선 호쾌한 슬램 덩크!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">내 점수</span><span class="val" id="sd-my">0</span></div>' +
              '<div class="pill"><span class="lbl">AI 점수</span><span class="val" id="sd-ai">0</span></div>' +
              '<div class="pill"><span class="lbl">남은 시간</span><span class="val" id="sd-time">1:30</span></div>' +
              '<div class="pill"><span class="lbl">스테이지</span><span class="val" id="sd-stage">1</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="sd-root">' +
            '<div class="sd-stage-wrap">' +
              '<canvas class="sd-canvas" id="sd-canvas" width="960" height="600" role="img" aria-label="동구 슬램 덩크 게임 화면"></canvas>' +
              '<div class="ac-banner" id="sd-banner" aria-live="polite"></div>' +
              '<div class="result-overlay" id="sd-overlay" role="dialog" aria-label="게임 결과">' +
                '<h3 id="sd-ovtitle"></h3>' +
                '<p id="sd-ovsub"></p>' +
                '<div class="new-record" id="sd-newrec" hidden>🏆 새 기록!</div>' +
                '<div class="ov-actions"><button class="btn primary" type="button" id="sd-retry">다시 도전</button></div>' +
              '</div>' +
            '</div>' +
            '<div class="sd-controls">' +
              '<div class="sd-legend">' +
                '<span class="sd-legrow"><b>🏃 이동 (←→↑↓ / WASD)</b> 코트 <b>위(골대 쪽)·아래(사이드라인)·좌·우</b> 자유롭게! · <b>⚡ 대시 (Shift)</b> 스핀 돌파</span>' +
                '<span class="sd-legrow"><b>🏀 슛 (Space)</b> <b>길게</b> 눌러 게이지 → <b>초록 스윗스팟</b>에서 놓기! · <b>골밑 Space</b> = <b>SLAM DUNK!</b> · 자유투 라인 안쪽 <b>Space</b> = <b>🔥 롱 덩크!</b></span>' +
                '<span class="sd-legrow"><b>🤲 패스·스틸 (E)</b> 공격 <b>E</b> = 팀원 패스 · <b>차지 중·점프 중 E</b> = <b>⚡ 점프 패스!</b>(받은 팀원 노마크 찬스) · 수비 <b>E</b> = 스틸</span>' +
                '<span class="sd-legrow"><b>🖐 리바운드 (R)</b> 슛이 튕기면 <b>R</b>로 가장 가까운 내 선수가 높이 점프해 <b>리바운드!</b> · 공격 리바운드 직후 <b>Space</b> = <b>🔥 리바운드 덩크!!</b></span>' +
                '<span class="sd-legrow"><b>🛡 수비 (Space)</b> 블록 점프(타이밍!) · 득점·스틸 뒤 <b>엔드라인 인바운드</b>로 다시 시작 · 2점·3점 라인 밖 3점 · 90초 승부!</span>' +
              '</div>' +
              '<div class="sd-padrow">' +
                '<div class="sd-dpad" role="group" aria-label="이동 방향">' +
                  '<button class="pad-btn sd-mv" type="button" data-k="up" id="sd-btn-up" aria-label="코트 위쪽(골대 쪽) 이동" style="grid-column:2;grid-row:1">▲</button>' +
                  '<button class="pad-btn sd-mv" type="button" data-k="left" id="sd-btn-left" aria-label="왼쪽 이동" style="grid-column:1;grid-row:2">◀</button>' +
                  '<button class="pad-btn sd-mv" type="button" data-k="down" id="sd-btn-down" aria-label="코트 아래쪽(사이드라인) 이동" style="grid-column:2;grid-row:2">▼</button>' +
                  '<button class="pad-btn sd-mv" type="button" data-k="right" id="sd-btn-right" aria-label="오른쪽 이동" style="grid-column:3;grid-row:2">▶</button>' +
                '</div>' +
                '<div class="sd-btns">' +
                  '<button class="btn primary sd-shoot" type="button" id="sd-btn-shoot">🏀 슛 <b style="font-size:1.08em;color:#ffe27a;font-weight:900">(Space)</b> <small>길게: 파워</small></button>' +
                  '<div class="sd-btns-row">' +
                    '<button class="btn sd-sec" type="button" id="sd-btn-sec">🤲 패스 <b style="font-size:1.16em;color:#ffe27a;font-weight:900">(E)</b></button>' +
                    '<button class="btn sd-sec" type="button" id="sd-btn-dash">⚡ 대시 <b style="font-size:1.16em;color:#ffe27a;font-weight:900">(Shift)</b></button>' +
                  '</div>' +
                  '<button class="btn sd-reb" type="button" id="sd-btn-reb" style="min-height:42px;font-size:12.5px;border-radius:12px;width:100%">🖐 리바운드 <b style="font-size:1.16em;color:#ffe27a;font-weight:900">(R)</b> <small style="font-size:10.5px;font-weight:800;opacity:.85">높이 점프!</small></button>' +
                '</div>' +
              '</div>' +
              '<div class="sd-modes"><button class="btn" type="button" id="sd-new">🔄 새 게임</button></div>' +
            '</div>' +
            '<p class="sd-hint">공격 때는 <b>공을 가진 내 선수</b>, 수비 때는 <b>공에 가까운 내 선수</b>를 조종해요. <b>←→↑↓ / WASD</b>로 코트 <b>위(골대 쪽·안쪽 레인)·아래(사이드라인·외곽)</b>까지 자유롭게 누빌 수 있어요. <b>Space</b>를 누르고 있으면 선수가 <b>느긋한 점프슛</b> 자세로 떠오르며 <b>게이지와 포물선</b>이 천천히 자라고, <b>커진 게이지의 초록 스윗스팟</b>에서 놓으면 <b>PERFECT</b>! 아주 짧게 톡 눌렀다 놓으면 <b>페이크</b>로 수비수를 띄워요. 골밑에서 <b>Space</b>는 <b>SLAM DUNK!</b>, 자유투 라인 안쪽(림에서 225px)에서도 <b>Space</b>로 <b>🔥 롱 덩크!</b> — <b>패스/스틸 키는 E</b>, 게이지를 모으거나 점프한 공중에서 <b>E</b>를 누르면 슛을 취소하고 팀원에게 <b>⚡ 점프 패스!</b> 받은 팀원은 <b>노마크 찬스</b>예요. 슛이 림에 맞고 튕기면 <b>R</b>로 가장 가까운 내 선수가 높이 점프해 <b>🙌 리바운드!</b> 공격 리바운드 직후 골대 근처에서 <b>Space</b> = <b>🔥 리바운드 덩크!!</b> 공격권이 넘어가면 공격 팀이 <b>엔드라인에서 인바운드 패스</b>로 다시 시작하고, 수비 팀은 먼저 자기 진영에 자리 잡아요.</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var canvas = $('sd-canvas');
      var ctx = canvas.getContext('2d');
      var myEl = $('sd-my'), aiEl = $('sd-ai'), timeEl = $('sd-time'), stageEl = $('sd-stage');
      var bannerEl = $('sd-banner');
      var overlay = $('sd-overlay'), ovTitle = $('sd-ovtitle'), ovSub = $('sd-ovsub'), newRecEl = $('sd-newrec');
      var retryBtn = $('sd-retry');
      var shootBtn = $('sd-btn-shoot'), secBtn = $('sd-btn-sec'), dashBtn = $('sd-btn-dash'), rebBtn = $('sd-btn-reb');
      var leftBtn = $('sd-btn-left'), rightBtn = $('sd-btn-right'), newBtn = $('sd-new');
      var upBtn = $('sd-btn-up'), downBtn = $('sd-btn-down'), dpadEl = root.querySelector('.sd-dpad');

      var ac = new AbortController();
      var destroyed = false;
      var raf = 0, lastTs = 0;
      var DPR = 1;

      var storedBest = Arcade.storage.get(BEST_KEY, null);
      var TEST_FREEZE = false;               // 테스트 훅 전용(일반 플레이 영향 없음)

      /* ── 게임 상태 ─────────────────────────────────────────── */
      var S = {
        t: 0, phase: 'play', introT: 0,
        stage: 1, myScore: 0, aiScore: 0, total: 0,
        best: (storedBest === null || storedBest === undefined) ? 0 : Number(storedBest) || 0,
        bestBefore: 0,
        timeLeft: STAGE_TIME, lastTick: -1,
        cfg: stageCfg(1),
        celebrate: 0, nextPoss: 'red', lastScorer: null,
        inbound: null, lastPossTeam: 'blue',
        ctrl: null,
        charging: false, chargeHold: false, charge: 0,
        bannerT: 0, fanfareT: 0,
        shake: 0,
        rimShake: { R: 0, L: 0 }, netWiggle: { R: 0, L: 0 }, bbFlash: { R: 0, L: 0 },
        confetti: [], pops: [],
        overlayMode: 'retry'
      };

      var input = { left: false, right: false, up: false, down: false, space: false, shootPtr: false, touchLeft: false, touchRight: false, touchUp: false, touchDown: false };

      function makePlayer(team, idx, x, num) {
        return {
          team: team, idx: idx, num: num, x: x, vx: 0, z: 0, vz: 0,
          airY: 0, vy: 0, onGround: true, airT: 0,
          facing: team === 'blue' ? 1 : -1,
          anim: 0, dribPh: idx * 1.3,
          charging: false, charge: 0, chargeJumped: false,
          shotAnim: 0, fakeT: 0,
          stealT: 0, stealCd: 0,
          dashT: 0, dashCd: 0, dashDir: 0, spin: 0,
          blockArms: 0, blockCd: 0, jumpKind: '', planJumpT: 0, contestT: 0, passCd: 0,
          dunkT: 0, dunkDur: 0.68, dunkFrom: 0, dunkFromZ: 0, dunkTo: 0, dunkDir: 1, dunkSide: 'R', dunkSlamDone: false,
          dunkKind: '', dunkPeak: 0, putbackT: 0,
          aiCharge: 0, aiWindup: 0.5,
          stunT: 0, openT: 0, jumpPassT: 0, ghosts: [], ghostT: 0
        };
      }
      var blue = [makePlayer('blue', 0, 560, 7), makePlayer('blue', 1, 450, 11)];
      var red = [makePlayer('red', 0, 400, 4), makePlayer('red', 1, 300, 8)];
      var all = [blue[0], blue[1], red[0], red[1]];

      var ball = { mode: 'held', owner: null, x: 560, y: GROUND - 60, z: 0, vx: 0, vy: 0, spin: 0, spinV: 0, shot: null, pass: null, noPick: null, noPickT: 0, rimHit: false };

      /* ── HUD / 배너 / 효과 ─────────────────────────────────── */
      function updateHud() {
        myEl.textContent = String(S.myScore);
        aiEl.textContent = String(S.aiScore);
        timeEl.textContent = Arcade.fmtTime(Math.max(0, Math.ceil(S.timeLeft)));
        stageEl.textContent = String(S.stage);
      }
      function updateLabels() {
        var offense = !!(ball.mode === 'held' && ball.owner && ball.owner.team === 'blue');
        var keyE = '<b style="font-size:1.16em;color:#ffe27a;font-weight:900">(E)</b>';
        var keySp = '<b style="font-size:1.08em;color:#ffe27a;font-weight:900">(Space)</b>';
        shootBtn.innerHTML = offense ? ('🏀 슛 ' + keySp + ' <small>길게: 파워</small>') : ('🛡 블록 점프 ' + keySp);
        secBtn.innerHTML = offense ? ('🤲 패스 ' + keyE) : ('🤲 스틸 ' + keyE);
      }
      function showBanner(text, cls, dur) {
        bannerEl.textContent = text;
        bannerEl.className = 'ac-banner show' + (cls ? ' ' + cls : '');
        S.bannerT = dur || 1.0;
      }
      function netWiggle(hoop, v) { S.netWiggle[hoop.side] = Math.max(S.netWiggle[hoop.side] || 0, v); }
      function rimShakeOf(hoop, v) { S.rimShake[hoop.side] = Math.max(S.rimShake[hoop.side] || 0, v); }
      function addPop(x, y, text, color) {
        if (!text) return;
        S.pops.push({ x: x, y: y, text: text, color: color || '#fff', life: 0.95, max: 0.95 });
      }
      function burstConfetti(x, y, n, gold) {
        var cols = gold ? ['#ffe27a', '#ffc83d', '#fff3b0', '#ffffff', '#ff9f43'] :
          ['#ff6b6b', '#ffd166', '#7df3ff', '#c08bff', '#7dff9a', '#ffffff', '#ff9f5a'];
        for (var i = 0; i < n; i++) {
          var a = Math.random() * Math.PI * 2, sp = 110 + Math.random() * 330;
          S.confetti.push({
            x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 130,
            rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 14,
            w: 5 + Math.random() * 6, h: 3 + Math.random() * 4,
            col: cols[(Math.random() * cols.length) | 0], life: 1.05 + Math.random() * 0.55
          });
        }
      }
      function updateFx(dt) {
        var i;
        for (i = S.confetti.length - 1; i >= 0; i--) {
          var p = S.confetti[i];
          p.vy += 420 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.life -= dt;
          if (p.life <= 0 || p.y > H + 30) S.confetti.splice(i, 1);
        }
        for (i = S.pops.length - 1; i >= 0; i--) {
          var q = S.pops[i]; q.y -= 30 * dt; q.life -= dt;
          if (q.life <= 0) S.pops.splice(i, 1);
        }
      }

      /* ── 소유권 / 컨트롤 전환 ──────────────────────────────── */
      function nearestBlue(x, z) {
        var zz = z || 0;
        var d0 = Math.sqrt(Math.pow(blue[0].x - x, 2) + Math.pow((blue[0].z - zz) * Z_WORLD, 2));
        var d1 = Math.sqrt(Math.pow(blue[1].x - x, 2) + Math.pow((blue[1].z - zz) * Z_WORLD, 2));
        return d0 <= d1 ? blue[0] : blue[1];
      }
      function afterPossessionChange() {
        var o = ball.owner;
        if (o) S.ctrl = (o.team === 'blue') ? o : nearestBlue(o.x, o.z);
        else S.ctrl = nearestBlue(ball.x, ball.z);
        S.charging = false; S.chargeHold = false; S.charge = 0;
        for (var i = 0; i < all.length; i++) {
          all[i].charging = false; all[i].charge = 0; all[i].aiCharge = 0; all[i].chargeJumped = false;
        }
        updateLabels();
      }
      function inDunkRange(p) {
        var hoop = p.team === 'blue' ? HOOP_R : HOOP_L;
        return hoopDist(p, hoop) <= DUNK_RANGE;
      }
      function inLongDunkRange(p) {
        var hoop = p.team === 'blue' ? HOOP_R : HOOP_L;
        return hoopDist(p, hoop) <= LONG_DUNK_RANGE;
      }
      // 슛이 림·백보드에 맞고 튕겨 나온 순간부터 리바운드(R) 가능
      function canReboundNow() {
        if (S.phase !== 'play' || S.introT > 0 || S.celebrate > 0 || S.inbound) return false;
        if (ball.mode === 'loose') return true;
        if (ball.mode === 'flight' && ball.shot && ball.rimHit && !ball.shot.scored) return true;
        return false;
      }

      /* ── 슛 / 덩크 / 패스 / 스틸 / 점프 / 대시 ─────────────── */
      function doReleaseShot(p, charge) {
        if (!p || ball.mode !== 'held' || ball.owner !== p) return;
        var hoop = p.team === 'blue' ? HOOP_R : HOOP_L;
        p.facing = hoop.rimX >= p.x ? 1 : -1;
        var dist = hoopDist(p, hoop);
        var three = dist > THREE_DIST;
        var isUserShot = charge >= 0;
        var acc;
        var openShot = p.openT > 0 && p.team === 'blue';
        if (isUserShot) {
          if (charge > GREEN_HI) acc = 0.22;                 // 과충전
          else if (charge >= GREEN_LO) acc = 0.92;            // 초록 구간 PERFECT
          else if (charge >= 0.55) acc = 0.68;
          else acc = 0.40;
          if (three) acc -= 0.06;
          if (Math.abs(p.vx) > 45) acc -= 0.08;
          if (openShot) acc += 0.08;                          // 점프 패스 → 노마크 찬스 보너스
        } else {
          acc = S.cfg.aiShot - (three ? 0.06 : 0);
        }
        var contested = false;
        for (var i = 0; i < all.length; i++) {
          var o = all[i];
          if (o.team === p.team) continue;
          if (!o.onGround && o.airY > 14 && Math.abs(o.x - p.x) < 98 && Math.abs(o.z - p.z) * Z_WORLD < 86) contested = true;
        }
        if (contested && !openShot) acc -= (p.team === 'blue' ? 0.30 : 0.20);
        acc = clamp(acc, 0.03, 0.96);
        var made = Math.random() < acc;

        p.charging = false; p.charge = 0; p.aiCharge = 0; p.fakeT = 0; p.openT = 0;
        if (p === S.ctrl) { S.charging = false; S.chargeHold = false; S.charge = 0; }

        var hx = p.x + p.facing * 14;
        var hy = floorY(p.z) - p.airY - HOLD_H;
        var T = 0.62 + dist / 1300;
        var tx, ty;
        if (made) { tx = hoop.rimX; ty = hoop.rimY + 3; }
        else {
          var dir = hoop.rimX >= p.x ? 1 : -1;
          if (Math.random() < 0.55) { tx = hoop.rimX - dir * (46 + Math.random() * 30); ty = hoop.rimY - 8; }
          else { tx = hoop.rimX + dir * (36 + Math.random() * 16); ty = hoop.rimY - 4; }
        }
        var vx = (tx - hx) / T;
        var vy = (ty - hy - 0.5 * G * T * T) / T;
        ball.mode = 'flight'; ball.owner = null; ball.x = hx; ball.y = hy; ball.z = p.z || 0; ball.vx = vx; ball.vy = vy;
        ball.spin = 0; ball.spinV = (vx >= 0 ? 1 : -1) * 7;
        ball.shot = { by: p, team: p.team, three: three, made: made, hoopSide: hoop.side, t: 0, scored: false, acc: acc };
        ball.rimHit = false;
        ball.noPick = p; ball.noPickT = 0.45;
        // 점프 슛: 살짝 뜨는 동작
        if (p.onGround) {
          p.onGround = false; p.airY = 0.01; p.vy = SHOT_HOP_V; p.airT = 0; p.jumpKind = 'shot'; p.blockArms = 0;
          SND.play('jump');
        }
        p.shotAnim = 0.4;
        SND.play('shot');
        if (isUserShot) {
          if (charge >= GREEN_LO && charge <= GREEN_HI) addPop(hx, hy - 12, 'PERFECT!', '#7dffa8');
          else if (charge > GREEN_HI) addPop(hx, hy - 12, '과충전…', '#ff9fb0');
        }
        if (openShot) addPop(hx, hy - 32, '노마크 슛!', '#7dffa8');
        afterPossessionChange();
      }

      function startDunk(p, kind) {
        if (!p || p.dunkT > 0) return;
        if (ball.mode !== 'held' || ball.owner !== p) return;
        var hoop = p.team === 'blue' ? HOOP_R : HOOP_L;
        var dist = hoopDist(p, hoop);
        var isPut = kind === 'putback';                      // 리바운드 직후 공중 풋백 덩크
        var isLong = !isPut && dist > DUNK_RANGE;            // 자유투 라인~3점 라인 안쪽 롱 덩크
        if (!isPut && !p.onGround) return;
        if (isPut && p.airY > 190) return;
        var dir = hoop.rimX >= p.x ? 1 : -1;
        p.facing = dir;
        p.dunkKind = isPut ? 'putback' : (isLong ? 'long' : 'normal');
        p.dunkDur = isPut ? 0.5 : (isLong ? 0.68 + (dist - DUNK_RANGE) / 900 : 0.68);
        p.dunkPeak = isPut ? 126 : (isLong ? Math.min(156, 120 + (dist - DUNK_RANGE) * 0.34) : 116);
        p.dunkT = 0.0001;
        p.dunkFrom = p.x; p.dunkFromZ = p.z || 0; p.dunkTo = clamp(hoop.rimX - dir * 30, P_MIN, P_MAX);
        p.dunkDir = dir; p.dunkSide = hoop.side; p.dunkSlamDone = false;
        p.putbackT = 0;
        p.onGround = false; if (!isPut) p.airY = 0.01; p.vy = 0; p.charging = false; p.charge = 0; p.aiCharge = 0; p.fakeT = 0;
        if (p === S.ctrl) { S.charging = false; S.chargeHold = false; S.charge = 0; }
        SND.play('jump');
        // 가까운 상대 수비수는 반응해 블록 점프를 준비한다
        for (var i = 0; i < all.length; i++) {
          var o = all[i];
          if (o.team === p.team || o === S.ctrl) continue;
          if (Math.abs(o.x - hoop.rimX) < 150 && Math.abs(o.z) * Z_WORLD < 110 && o.onGround && o.blockCd <= 0) {
            if (Math.random() < 0.85) o.planJumpT = Math.max(0.05, S.cfg.aiReact * 0.45);
          }
        }
      }

      function slamAttempt(p) {
        if (!(ball.mode === 'held' && ball.owner === p)) { p.dunkSlamDone = true; return; }
        var hoop = p.dunkSide === 'R' ? HOOP_R : HOOP_L;
        var blocker = null;
        for (var i = 0; i < all.length; i++) {
          var o = all[i];
          if (o.team === p.team) continue;
          if (o.onGround || o.blockArms <= 0) continue;
          if (Math.abs(o.x - hoop.rimX) < 104 && Math.abs(o.z) * Z_WORLD < 90 && o.airY > 20) {
            var ch = (o === S.ctrl) ? 0.82 : 0.42;
            if (Math.random() < ch) { blocker = o; break; }
          }
        }
        if (blocker) {
          ball.mode = 'loose'; ball.owner = null; ball.x = hoop.rimX - p.dunkDir * 8; ball.y = hoop.rimY - 20;
          ball.vx = -p.dunkDir * 230; ball.vy = -170; ball.shot = null; ball.pass = null; ball.spinV = 8;
          ball.noPick = blocker; ball.noPickT = 0.3;
          blocker.blockArms = 0;
          showBanner('🖐 블록!!', 'sd-block', 0.95);
          SND.play('hit'); SND.play('cushion');
          S.shake = 9;
          addPop(hoop.rimX, hoop.rimY - 44, 'BLOCK!', '#7df3ff');
          rimShakeOf(hoop, 0.5);
          afterPossessionChange();
          return;
        }
        // SLAM DUNK!
        ball.mode = 'loose'; ball.owner = null; ball.shot = null; ball.pass = null;
        ball.x = hoop.rimX; ball.y = hoop.rimY + 4; ball.vx = 0; ball.vy = 150; ball.spinV = 4;
        ball.noPick = p; ball.noPickT = 9;
        netWiggle(hoop, 1); rimShakeOf(hoop, 1); S.bbFlash[hoop.side] = 1;
        burstConfetti(hoop.rimX, hoop.rimY - 6, 44, true);
        if (p.dunkKind === 'putback') addScore(p.team, 2, 'putback');
        else if (p.dunkKind === 'long') addScore(p.team, 2, 'longdunk');
        else addScore(p.team, 2, 'dunk');
        afterPossessionChange();
      }

      function updateDunk(p, dt) {
        if (!p.dunkSlamDone && !(ball.mode === 'held' && ball.owner === p)) p.dunkSlamDone = true;   // 공을 뺏기면 덩크 취소
        p.dunkT += dt;
        var t = clamp(p.dunkT / p.dunkDur, 0, 1);
        var s = t < 0.62 ? 1 - Math.pow(1 - t / 0.62, p.dunkKind === 'long' ? 1.6 : 2) : 1;
        p.x = clamp(lerp(p.dunkFrom, p.dunkTo, s), P_MIN, P_MAX);
        p.z = lerp(p.dunkFromZ || 0, 0, s);                          // 덩크하며 골대 정면 깊이(z=0)로 날아든다
        var t0 = p.dunkKind === 'putback' ? 0.34 : 0;                 // 공중에서 잡아 바로 찍어 내리는 풋백
        p.airY = Math.sin((t0 + (1 - t0) * t) * Math.PI) * (p.dunkPeak || 116);
        p.anim += dt * 10;
        if (!p.dunkSlamDone && t >= 0.5) { p.dunkSlamDone = true; slamAttempt(p); }
        if (ball.mode === 'held' && ball.owner === p) {
          if (!p.dunkSlamDone) {
            ball.x = p.x + p.dunkDir * 14;
            ball.z = p.z;
            ball.y = floorY(p.z) - p.airY - HOLD_H - 4;
            ball.spin += 8 * dt;
          }
        }
        if (t >= 1) { p.dunkT = 0; p.airY = 0; p.onGround = true; p.vy = 0; p.z = 0; p.vz = 0; p.dunkKind = ''; p.dunkPeak = 0; }
      }

      function addScore(team, pts, kind) {
        if (team === 'blue') S.myScore += pts; else S.aiScore += pts;
        updateHud();
        S.celebrate = 1.05;
        S.nextPoss = team === 'blue' ? 'red' : 'blue';
        S.lastScorer = team;
        var hoop = team === 'blue' ? HOOP_R : HOOP_L;
        if (kind === 'putback') {
          showBanner('🔥 리바운드 덩크!!', 'sd-slam', 1.25);
          SND.play('combo');
          S.fanfareT = 0.22;
          addPop(hoop.rimX, hoop.rimY - 58, '+2', '#ffe27a');
          addPop(hoop.rimX, hoop.rimY - 86, '🔥 리바운드 덩크!!', '#ffb347');
          S.shake = 14;
        } else if (kind === 'longdunk') {
          showBanner('SLAM DUNK!!', 'sd-slam', 1.2);
          SND.play('combo');
          S.fanfareT = 0.22;
          addPop(hoop.rimX, hoop.rimY - 58, '+2', '#ffe27a');
          addPop(hoop.rimX, hoop.rimY - 86, '🔥 롱 덩크!!', '#ffb347');
          S.shake = 13;
        } else if (kind === 'dunk') {
          showBanner('SLAM DUNK!!', 'sd-slam', 1.15);
          SND.play('combo');
          S.fanfareT = 0.22;
          addPop(hoop.rimX, hoop.rimY - 58, '+2', '#ffe27a');
          S.shake = 12;
        } else if (pts === 3) {
          showBanner('3점슛!! +3', 'clear', 1.05);
          SND.play('score');
          S.fanfareT = 0.16;
          burstConfetti(hoop.rimX, hoop.rimY - 10, 24, false);
          addPop(hoop.rimX, hoop.rimY - 55, '+3', '#7dffa8');
          S.shake = 5;
        } else {
          showBanner('득점! +2', '', 0.95);
          SND.play('score');
          addPop(hoop.rimX, hoop.rimY - 55, '+2', '#ffffff');
          S.shake = 2.5;
        }
      }

      function startPass(from, mate, air) {
        if (!from || !mate) return;
        if (from.charging) { from.charging = false; from.charge = 0; }
        if (from === S.ctrl) { S.charging = false; S.chargeHold = false; S.charge = 0; }
        // 패스 길목에 상대가 있으면 가로채기 확률 (공중 패스는 높게 날아 확률 대폭 감소)
        var x0 = from.x, x1 = mate.x;
        var lo = Math.min(x0, x1), hi = Math.max(x0, x1);
        var opps = from.team === 'blue' ? red : blue;
        var picker = null;
        for (var i = 0; i < opps.length; i++) {
          var r = opps[i];
          if (r.x > lo + 12 && r.x < hi - 12 && r.onGround && r.dunkT <= 0 && Math.abs(r.z - (from.z + mate.z) / 2) * Z_WORLD < 62) {
            var chance = from.team === 'blue' ? (0.28 + (S.stage - 1) * 0.03) : 0.22;
            if (air) chance *= 0.35;
            if (Math.random() < chance) { picker = r; break; }
          }
        }
        if (picker) {
          picker.stealT = 0.28;
          picker.facing = x0 >= picker.x ? 1 : -1;
          ball.owner = picker; ball.mode = 'held'; ball.shot = null; ball.pass = null; ball.vx = 0; ball.vy = 0;
          picker.dribPh = 0;
          showBanner('🚫 가로채기!', 'sd-block', 0.85);
          SND.play('pickup');
          addPop(picker.x, floorY(picker.z) - picker.airY - 150, 'STEAL!', '#7df3ff');
          S.lastPossTeam = picker.team;
          if (S.phase === 'play') { beginInbound(picker.team); return; }
          afterPossessionChange();
          return;
        }
        ball.mode = 'pass'; ball.owner = null; ball.shot = null;
        ball.x = from.x + from.facing * 16;
        ball.z = from.z || 0;
        ball.y = air ? (floorY(from.z) - from.airY - HOLD_H + 4) : (floorY(from.z) - 92);
        var dist = Math.sqrt(Math.pow(mate.x - from.x, 2) + Math.pow((mate.z - from.z) * Z_WORLD, 2));
        var dur = air ? clamp(dist / 900, 0.15, 0.34) : clamp(dist / 640, 0.18, 0.42);
        ball.pass = { from: from, to: mate, t: 0, dur: dur, x0: ball.x, y0: ball.y, z0: from.z || 0, air: !!air };
        from.passCd = 0.5;
        SND.play('whoosh');
        updateLabels();
      }

      /* ── 점프 패스: 차지/공중에서 E → 슛 취소하고 공중에서 팀원에게 패스! ── */
      function startJumpPass(from) {
        if (!from || ball.mode !== 'held' || ball.owner !== from) return;
        if (from.jumpPassT > 0 || from.dunkT > 0 || from.stunT > 0) return;
        var mate = (from === blue[0]) ? blue[1] : blue[0];
        if (from.charging) { from.charging = false; from.charge = 0; from.aiCharge = 0; }
        if (from === S.ctrl) { S.charging = false; S.chargeHold = false; S.charge = 0; }
        from.fakeT = 0;
        from.facing = mate.x >= from.x ? 1 : -1;
        from.jumpPassT = JUMPPASS_T;
        from.passCd = 0.55;
        if (from.onGround) {
          from.onGround = false; from.airY = 0.01; from.vy = JUMPPASS_V; from.airT = 0;
        } else {
          from.vy = Math.max(from.vy, JUMPPASS_V * 0.65);   // 이미 공중이면 살짝 더 뜬다
        }
        from.jumpKind = 'pass'; from.blockArms = 0;
        SND.play('jump');
        showBanner('⚡ 점프 패스!', 'sd-jumppass', 0.95);
        addPop(from.x, floorY(from.z) - from.airY - 164, '⚡ 점프 패스!', '#ffe27a');
        updateLabels();
      }

      function stealBall(newOwner, oldOwner) {
        if (!newOwner || !oldOwner) return;
        if (oldOwner.charging) { oldOwner.charging = false; oldOwner.charge = 0; oldOwner.aiCharge = 0; }
        oldOwner.stunT = 0.28;
        newOwner.stealT = 0.3; newOwner.stealCd = Math.max(newOwner.stealCd, 0.5);
        newOwner.facing = oldOwner.x >= newOwner.x ? 1 : -1;
        ball.owner = newOwner; ball.mode = 'held'; ball.shot = null; ball.pass = null; ball.vx = 0; ball.vy = 0;
        ball.noPick = null; ball.noPickT = 0;
        newOwner.dribPh = 0;
        SND.play('pickup');
        showBanner('🤲 스틸!', '', 0.8);
        addPop(newOwner.x, floorY(newOwner.z) - newOwner.airY - 150, 'STEAL!', '#7df3ff');
        S.lastPossTeam = newOwner.team;
        if (S.phase === 'play') { beginInbound(newOwner.team); return; }
        afterPossessionChange();
      }

      function doJump(p, kind) {
        if (!p.onGround || p.dunkT > 0 || p.stunT > 0) return;
        p.onGround = false; p.airY = 0.01; p.vy = kind === 'block' ? JUMP_V : SHOT_HOP_V; p.airT = 0;
        p.blockArms = kind === 'block' ? 0.6 : 0;
        p.jumpKind = kind;
        if (kind === 'block') p.blockCd = 0.95;
        SND.play('jump');
      }

      function doDash(p, dir) {
        if (!p || p.dashCd > 0 || p.dunkT > 0 || p.stunT > 0 || !p.onGround || p.charging) return;
        if (!dir) dir = p.facing || 1;
        p.dashT = DASH_TIME; p.dashCd = DASH_CD; p.dashDir = dir; p.facing = dir; p.spin = 0;
        SND.play('whoosh');
      }

      function blockBall(def) {
        var sh = ball.shot;
        var out = sh && sh.hoopSide === 'R' ? -1 : 1;
        ball.shot = null; ball.pass = null; ball.mode = 'loose';
        ball.vx = out * 200 + (Math.random() * 120 - 60);
        ball.vy = -240; ball.spinV = 10;
        ball.noPick = def; ball.noPickT = 0.25;
        def.blockArms = 0;
        SND.play('hit'); SND.play('cushion');
        showBanner('🖐 블록!!', 'sd-block', 0.9);
        S.shake = 7;
        addPop(ball.x, ball.y - 22, 'BLOCK!', '#7df3ff');
        afterPossessionChange();
      }

      function pickupBall(p) {
        var prev = S.lastPossTeam;
        ball.owner = p; ball.mode = 'held'; ball.shot = null; ball.pass = null;
        ball.vx = 0; ball.vy = 0; ball.noPick = null; ball.noPickT = 0; ball.rimHit = false;
        p.dribPh = 0;
        SND.play('pickup');
        S.lastPossTeam = p.team;
        if (prev && prev !== p.team && S.phase === 'play' && S.celebrate <= 0) {
          // 수비 리바운드·루즈볼 획득 → 공격권 전환: 엔드라인 인바운드로 새 공격 시작
          beginInbound(p.team);
          return;
        }
        afterPossessionChange();
      }

      /* ── 리바운드(R) · 리바운드 풋백 덩크 ──────────────────── */
      function onRebound() {
        if (!canReboundNow()) return;
        var best = null, bd = 1e9;
        for (var i = 0; i < blue.length; i++) {
          var p = blue[i];
          if (p.dunkT > 0 || p.stunT > 0 || !p.onGround) continue;
          var d = Math.sqrt(Math.pow(p.x - ball.x, 2) + Math.pow((p.z - (ball.z || 0)) * Z_WORLD, 2));
          if (d < bd) { bd = d; best = p; }
        }
        if (!best) return;
        if (best.charging) {
          best.charging = false; best.charge = 0;
          if (best === S.ctrl) { S.charging = false; S.chargeHold = false; S.charge = 0; }
        }
        best.onGround = false; best.airY = 0.01; best.vy = REBOUND_V; best.airT = 0; best.vz = 0;
        best.jumpKind = 'rebound'; best.blockArms = 0; best.vx = 0; best.facing = ball.x >= best.x ? 1 : -1;
        SND.play('jump');
      }
      function grabRebound(p) {
        var wasOffense = (S.lastPossTeam === p.team);
        ball.owner = p; ball.mode = 'held'; ball.shot = null; ball.pass = null;
        ball.vx = 0; ball.vy = 0; ball.noPick = null; ball.noPickT = 0; ball.rimHit = false;
        p.dribPh = 0; p.jumpKind = ''; p.blockArms = 0; p.vx = 0;
        SND.play('pickup');
        addPop(p.x, Math.min(floorY(p.z) - 120, floorY(p.z) - p.airY - 176), '🙌 리바운드!', '#ffe27a');
        S.lastPossTeam = p.team;
        if (!wasOffense) {                       // 수비 리바운드 → 공격권 전환 인바운드
          beginInbound(p.team);
          return;
        }
        p.putbackT = PUTBACK_TIME;               // 공격 리바운드 → 골대 근처 Space = 🔥 리바운드 덩크!!
        afterPossessionChange();
      }
      function tryReboundCatch() {
        if (!canReboundNow()) return false;
        for (var i = 0; i < all.length; i++) {
          var p = all[i];
          if (p.onGround || p.jumpKind !== 'rebound') continue;
          var top = floorY(p.z) - p.airY - HOLD_H;
          var dx = Math.abs(p.x - ball.x);
          var dzc = Math.abs(p.z - (ball.z || 0)) * Z_WORLD;
          if (dx <= REBOUND_REACH_X && dzc <= REBOUND_REACH_X && ball.y >= top - 26 && ball.y <= floorY(p.z) - p.airY + 46) { grabRebound(p); return true; }
        }
        return false;
      }

      /* ── 사용자 입력 처리 ──────────────────────────────────── */
      function onShootDown() {
        if (S.phase !== 'play' || S.introT > 0 || S.celebrate > 0 || S.inbound) return;
        var p = S.ctrl; if (!p) return;
        if (ball.mode === 'held' && ball.owner && ball.owner.team === 'blue') {
          p = ball.owner;
          if (p.dunkT > 0 || p.stunT > 0) return;
          // 공격 리바운드 직후 골대 근처(공중 포함) → 🔥 리바운드 덩크!!
          if (p.putbackT > 0 && hoopDist(p, HOOP_R) <= LONG_DUNK_RANGE && !S.charging) { startDunk(p, 'putback'); return; }
          if (p.onGround && inDunkRange(p)) { startDunk(p); return; }
          if (p.onGround && inLongDunkRange(p)) { startDunk(p, 'long'); return; }   // 🔥 롱 에어 덩크
          if (p.onGround && !S.charging) {
            S.charging = true; S.chargeHold = true; S.charge = 0;
            p.charging = true; p.charge = 0; p.chargeJumped = false;
            p.facing = HOOP_R.rimX >= p.x ? 1 : -1;
            SND.play('select');
          }
        } else {
          if (p.onGround && p.blockCd <= 0 && p.dunkT <= 0 && p.stunT <= 0) doJump(p, 'block');
        }
      }
      function releaseCharged() {
        if (!S.charging) return;
        var p = ball.owner;
        var charge = S.charge;
        S.charging = false; S.chargeHold = false; S.charge = 0;
        if (!p) return;
        p.charging = false; p.charge = 0;
        if (charge < FAKE_MIN) {
          // 페이크: 가까운 수비수를 띄운다
          p.fakeT = 0.32;
          SND.play('whoosh');
          for (var i = 0; i < red.length; i++) {
            var d = red[i];
            if (Math.abs(d.x - p.x) < 115 && d.onGround && d.blockCd <= 0 && d.dunkT <= 0) {
              if (Math.random() < 0.8) d.planJumpT = 0.08;
            }
          }
          return;
        }
        doReleaseShot(p, charge);
      }
      function onPassSteal() {
        if (S.phase !== 'play' || S.introT > 0 || S.celebrate > 0 || S.inbound) return;
        var o = ball.owner;
        if (o && o.team === 'blue') {
          if (o.dunkT > 0 || o.stunT > 0 || o.jumpPassT > 0) return;
          // 슛 게이지를 모으는 중이거나 이미 점프해 공중이면 → 슛 취소하고 ⚡ 점프 패스!
          if (S.charging || !o.onGround) { startJumpPass(o); return; }
          if (o.passCd > 0) return;
          var mate = (o === blue[0]) ? blue[1] : blue[0];
          startPass(o, mate);
          return;
        }
        var p = S.ctrl; if (!p) return;
        if (p.stealCd > 0 || p.dunkT > 0 || p.stunT > 0) return;
        p.stealT = 0.28; p.stealCd = 0.8;
        if (p.onGround) p.facing = ball.x >= p.x ? 1 : -1;
        if (o && o.team === 'red' && o.dashT <= 0 && o.dunkT <= 0 && Math.abs(p.x - o.x) < 74) {
          p.facing = o.x >= p.x ? 1 : -1;
          if (Math.random() < 0.8) { stealBall(p, o); return; }
        }
        SND.play('whoosh');
      }
      function onDash() {
        if (S.phase !== 'play' || S.introT > 0 || S.celebrate > 0 || S.inbound) return;
        var p = S.ctrl; if (!p) return;
        var dir = p.facing;
        if (input.left || input.touchLeft) dir = -1;
        else if (input.right || input.touchRight) dir = 1;
        doDash(p, dir);
      }

      function updateUser(dt) {
        var p = S.ctrl; if (!p) return;
        if (p.dunkT > 0 || p.stunT > 0) { p.vz = 0; return; }
        if (!p.onGround && p.jumpKind === 'rebound') { p.vx = 0; p.vz = 0; return; }
        if (p.jumpPassT > 0) { p.vx = 0; p.vz = 0; return; }
        if (S.charging && S.chargeHold) { p.vx = 0; p.vz = 0; return; }
        if (p.dashT > 0) { p.vz = 0; return; }
        var l = input.left || input.touchLeft;
        var r = input.right || input.touchRight;
        var up = input.up || input.touchUp;
        var dn = input.down || input.touchDown;
        var dir = (r ? 1 : 0) - (l ? 1 : 0);
        var dz = (dn ? 1 : 0) - (up ? 1 : 0);
        var norm = (dir !== 0 && dz !== 0) ? 0.72 : 1;        // 대각선 이동은 살짝 느리게
        if (dir !== 0) { p.vx = dir * MOVE_SPEED * norm; p.facing = dir; }
        else {
          p.vx = 0;
          var o = ball.owner;
          if (o && o.team !== 'blue') p.facing = o.x >= p.x ? 1 : -1;
          else if (o && o.team === 'blue') p.facing = HOOP_R.rimX >= p.x ? 1 : -1;
          else p.facing = ball.x >= p.x ? 1 : -1;
        }
        p.vz = dz * Z_SPEED * norm;                            // 위로(-z, 골대 쪽) / 아래로(+z, 사이드라인)
      }

      /* ── AI ─────────────────────────────────────────────────── */
      function moveTo(p, tx, speed, tz) {
        var d = tx - p.x;
        if (Math.abs(d) < 5) p.vx = 0;
        else { p.vx = (d > 0 ? 1 : -1) * Math.min(speed, Math.abs(d) * 8); p.facing = d > 0 ? 1 : -1; }
        if (tz === undefined || tz === null) { p.vz = 0; return; }
        var dzz = clamp(tz, Z_MIN, Z_MAX) - p.z;
        if (Math.abs(dzz) < 0.03) p.vz = 0;
        else p.vz = (dzz > 0 ? 1 : -1) * Math.min(Z_SPEED * (speed / MOVE_SPEED), Math.abs(dzz) * 8);
      }
      function chaseBall(p, dt, speed) {
        moveTo(p, clamp(ball.x, P_MIN, P_MAX), speed, clamp(ball.z || 0, Z_MIN, Z_MAX));
        if (p.vx === 0) p.facing = ball.x >= p.x ? 1 : -1;
      }
      function aiRedHandler(p, dt) {
        var cfg = S.cfg, h = HOOP_L;
        var dist = hoopDist(p, h);
        var zd = 0 - (p.z || 0);                               // 공격 시 골대 정면 깊이(z=0)로 슬슬 이동
        p.vz = Math.abs(zd) < 0.02 ? 0 : (zd > 0 ? 1 : -1) * Math.min(Z_SPEED * 0.7, Math.abs(zd) * 3);
        var near = 999;
        for (var i = 0; i < blue.length; i++) near = Math.min(near, Math.sqrt(Math.pow(blue[i].x - p.x, 2) + Math.pow((blue[i].z - p.z) * Z_WORLD, 2)));
        // 골밑이면 덩크 시도
        if (dist < DUNK_RANGE - 14 && near > 44 && p.onGround) {
          if (Math.random() < cfg.aiDunk * dt * 2.2) { startDunk(p); return; }
        }
        // 미드레인지 점프슛
        if (dist < 300 && dist > 96 && p.onGround && p.aiCharge <= 0) {
          var want = (near > 40 ? 1.15 : 0.25) * (0.5 + (300 - dist) / 420);
          if (Math.random() < want * dt) {
            p.aiCharge = 0.001; p.aiWindup = cfg.aiWindup; p.charging = true; p.charge = 0.85;
            p.vx = 0; p.vz = 0; p.facing = -1;
            return;
          }
        }
        // 압박받으면 패스
        if (near < 58 && p.passCd <= 0) {
          if (Math.random() < dt * 1.7) {
            var mate = (p === red[0]) ? red[1] : red[0];
            startPass(p, mate);
            return;
          }
        }
        // 수비수를 스핀 대시로 제치기
        if (near < 54 && p.dashCd <= 0 && p.onGround) {
          if (Math.random() < cfg.aiDash * dt * 3.0) { doDash(p, p.facing); return; }
        }
        var dir = h.rimX < p.x ? -1 : 1;
        p.facing = dir;
        if (near < 46 && dist > 190) {
          p.vx = -dir * cfg.aiSpeed * 0.45;
        } else {
          p.vx = dir * cfg.aiSpeed * (dist < 90 ? 0.5 : 1);
        }
      }
      function aiRedOffBall(p, dt) {
        var o = ball.owner;
        var spot = 450;
        if (o && o.x > 420) spot = 300;
        else if (o && o.x < 380) spot = 450;
        moveTo(p, clamp(spot + (p.idx ? 24 : -18), P_MIN, P_MAX), S.cfg.aiSpeed * 0.85, p.idx ? 0.36 : -0.34);
        if (p.vx === 0 && o) p.facing = o.x >= p.x ? 1 : -1;
      }
      function aiRedDefend(p, dt) {
        var o = ball.owner; if (!o) return;
        var cfg = S.cfg;
        var r0 = red[0], r1 = red[1];
        var d0 = Math.sqrt(Math.pow(r0.x - o.x, 2) + Math.pow((r0.z - o.z) * Z_WORLD, 2));
        var d1 = Math.sqrt(Math.pow(r1.x - o.x, 2) + Math.pow((r1.z - o.z) * Z_WORLD, 2));
        var onBall = (d0 <= d1) ? r0 : r1;
        if (p === onBall) {
          var target = o.x + 34;
          // 슛 차지를 보고 반응 시간 뒤 블록 점프
          if (o.dunkT <= 0 && (o.charging || o.aiCharge > 0)) {
            if (Math.abs(p.x - o.x) < 104 && Math.abs(p.z - o.z) * Z_WORLD < 70 && p.onGround && p.blockCd <= 0 && p.planJumpT <= 0) {
              p.contestT = (p.contestT || 0) + dt;
              if (p.contestT >= cfg.aiReact * (CHARGE_TIME / 0.8)) {   // 느려진 게이지에 맞춰 반응 시점도 같은 비율로
                p.contestT = 0;
                if (o.charge > 0.3 || o.aiCharge > 0.15) doJump(p, 'block');
              }
            }
          } else {
            p.contestT = 0;
          }
          // 스틸 시도
          if (Math.abs(p.x - o.x) < 58 && Math.abs(p.z - o.z) * Z_WORLD < 44 && p.stealCd <= 0 && o.dashT <= 0 && o.dunkT <= 0) {
            if (Math.random() < dt * 1.4) {
              p.stealT = 0.26; p.stealCd = cfg.aiStealCd;
              p.facing = o.x >= p.x ? 1 : -1;
              if (Math.random() < cfg.aiSteal) stealBall(p, o);
              else SND.play('whoosh');
            }
          }
          moveTo(p, clamp(target, P_MIN, P_MAX), cfg.aiSpeed, o.z);
          if (p.vx === 0) p.facing = o.x >= p.x ? 1 : -1;
        } else {
          var mate = (o === blue[0]) ? blue[1] : blue[0];
          moveTo(p, clamp(mate.x + 30, P_MIN, P_MAX), cfg.aiSpeed * 0.92, mate.z);
          if (p.vx === 0) p.facing = o.x >= p.x ? 1 : -1;
        }
      }
      function aiBlueMateOff(p, dt) {
        var o = ball.owner;
        var spot = 760;
        if (o) {
          if (o.x > 640) spot = 480;
          else spot = 760;
          if (Math.abs(o.x - spot) < 70) spot = (spot === 760) ? 640 : 550;
        }
        moveTo(p, clamp(spot, P_MIN, P_MAX), S.cfg.aiSpeed * 0.9, p.idx ? 0.42 : -0.3);
        if (p.vx === 0 && o) p.facing = o.x >= p.x ? 1 : -1;
      }
      function aiBlueMateDef(p, dt) {
        var o = ball.owner; if (!o) return;
        var mate = (o === red[0]) ? red[1] : red[0];
        moveTo(p, clamp(mate.x - 30, P_MIN, P_MAX), S.cfg.aiSpeed * 0.95, mate.z);
        if (p.vx === 0) p.facing = o.x >= p.x ? 1 : -1;
      }
      function updateAI(p, dt) {
        if (p === S.ctrl) return;
        if (p.stunT > 0) { p.vx = 0; p.vz = 0; return; }
        if (p.dunkT > 0) return;
        if (!p.onGround && p.jumpKind === 'rebound') { p.vx = 0; p.vz = 0; return; }
        var cfg = S.cfg;
        var o = ball.owner;
        p.vz = 0;

        if (p.planJumpT > 0) {
          p.planJumpT -= dt;
          if (p.planJumpT <= 0) {
            p.planJumpT = 0;
            if (p.onGround && p.blockCd <= 0 && (ball.mode === 'flight' || (o && o.team !== p.team))) doJump(p, 'block');
          }
        }
        if (p.aiCharge > 0) {
          p.aiCharge += dt;
          p.vx = 0; p.vz = 0;
          var hoopW = p.team === 'blue' ? HOOP_R : HOOP_L;
          p.facing = hoopW.rimX >= p.x ? 1 : -1;
          p.charging = true; p.charge = 0.85;
          if (p.aiCharge >= p.aiWindup) {
            var w = p.aiWindup;
            p.aiCharge = 0; p.charging = false; p.charge = 0;
            if (w > 0) doReleaseShot(p, -1);
          }
          return;
        }
        p.charging = false;

        if (p.team === 'red') {
          if (o && o.team === 'red') {
            if (o === p) aiRedHandler(p, dt);
            else aiRedOffBall(p, dt);
          } else if (o && o.team === 'blue') {
            aiRedDefend(p, dt);
          } else {
            chaseBall(p, dt, cfg.aiSpeed);
          }
        } else {
          if (o && o.team === 'blue') aiBlueMateOff(p, dt);
          else if (o && o.team === 'red') aiBlueMateDef(p, dt);
          else chaseBall(p, dt, cfg.aiSpeed * 0.92);
        }
      }

      /* ── 선수 물리 / 이동 ──────────────────────────────────── */
      function stepPlayers(dt) {
        for (var i = 0; i < all.length; i++) {
          var p = all[i];
          if (p.stealCd > 0) p.stealCd -= dt;
          if (p.dashCd > 0) p.dashCd -= dt;
          if (p.blockCd > 0) p.blockCd -= dt;
          if (p.passCd > 0) p.passCd -= dt;
          if (p.stealT > 0) p.stealT -= dt;
          if (p.fakeT > 0) p.fakeT -= dt;
          if (p.putbackT > 0) p.putbackT -= dt;
          if (p.shotAnim > 0) p.shotAnim -= dt;
          if (p.openT > 0) p.openT -= dt;
          if (p.jumpPassT > 0) {
            p.jumpPassT -= dt;
            if (p.jumpPassT <= 0) {
              p.jumpPassT = 0;
              if (ball.mode === 'held' && ball.owner === p) {
                var jpMate = (p === blue[0]) ? blue[1] : blue[0];
                startPass(p, jpMate, true);                // 공중 릴리스!
              }
            }
          }
          if (p.stunT > 0) { p.stunT -= dt; p.vx = 0; }
          if (p.dunkT > 0) { updateDunk(p, dt); p.dribPh += dt * 8; continue; }

          if (p.dashT > 0) {
            p.dashT -= dt;
            p.spin += dt * 24;
            p.vx = p.dashDir * DASH_SPEED * (0.55 + 0.45 * Math.max(0, p.dashT / DASH_TIME));
            if (p.dashT <= 0) { p.dashT = 0; p.spin = 1; }
          }
          var cl = P_MIN, cr = P_MAX;
          if (S.inbound && p === S.inbound.passer) { cl = 20; cr = W - 20; }
          if (!p.charging && p.stunT <= 0 && p.dashT <= 0) {
            p.x = clamp(p.x + p.vx * dt, cl, cr);
            p.z = clamp(p.z + (p.vz || 0) * dt, Z_MIN, Z_MAX);       // 코트 위·아래(깊이) 이동
          } else if (p.dashT > 0) {
            p.x = clamp(p.x + p.vx * dt, P_MIN, P_MAX);
          }
          // 리바운드 점프: 공 쪽으로 날아가 잡는다 (위·아래 깊이도 따라간다)
          if (!p.onGround && p.jumpKind === 'rebound' && (ball.mode === 'loose' || (ball.mode === 'flight' && ball.shot && ball.rimHit))) {
            var rdx = ball.x - p.x, rstep = REBOUND_LEAP * dt;
            p.x = clamp(Math.abs(rdx) <= rstep ? ball.x : p.x + (rdx >= 0 ? rstep : -rstep), P_MIN, P_MAX);
            var rdz = (ball.z || 0) - p.z, rstepZ = (REBOUND_LEAP / Z_WORLD) * dt;
            p.z = clamp(Math.abs(rdz) <= rstepZ ? (ball.z || 0) : p.z + (rdz >= 0 ? rstepZ : -rstepZ), Z_MIN, Z_MAX);
            p.facing = rdx >= 0 ? 1 : -1;
          }
          if (!p.onGround) {
            p.airT += dt;
            var grv = p.jumpKind === 'shotjump' ? GRAV_SHOT : GRAV_J;    // 점프슛은 더 느긋하게(체공 길게)
            p.airY += p.vy * dt - 0.5 * grv * dt * dt;
            p.vy -= grv * dt;
            if (p.airY <= 0) { p.airY = 0; p.vy = 0; p.onGround = true; p.airT = 0; p.blockArms = 0; p.jumpKind = ''; }
          }
          if (p.blockArms > 0) p.blockArms -= dt;
          var moving = Math.abs(p.vx) > 20 && p.onGround && !p.charging;
          if (moving) p.anim += dt * (6.5 + Math.abs(p.vx) / 42);
          p.dribPh += dt * (moving ? 9.2 : 6.4);
          // 모션 잔상(대시·점프·덩크·점프 패스·빠른 돌파)
          for (var gi = p.ghosts.length - 1; gi >= 0; gi--) {
            p.ghosts[gi].life -= dt;
            if (p.ghosts[gi].life <= 0) p.ghosts.splice(gi, 1);
          }
          var fastMove = p.dashT > 0 || p.dunkT > 0 || p.jumpPassT > 0 ||
            (!p.onGround && (p.jumpKind === 'shot' || p.jumpKind === 'shotjump' || p.jumpKind === 'pass' || p.jumpKind === 'block' || p.jumpKind === 'rebound')) ||
            Math.abs(p.vx) > 250;
          p.ghostT -= dt;
          if (fastMove && p.ghostT <= 0) {
            p.ghostT = 0.04;
            p.ghosts.push({ x: p.x, z: p.z, airY: p.airY, facing: p.facing, life: 0.18, max: 0.18, kind: p.jumpKind || 'run', armUp: p.blockArms > 0 || p.dunkT > 0 || p.jumpPassT > 0 || (!p.onGround && (p.jumpKind === 'shot' || p.jumpKind === 'shotjump' || p.jumpKind === 'pass' || p.jumpKind === 'block' || p.jumpKind === 'rebound')) });
            if (p.ghosts.length > 7) p.ghosts.shift();
          }
        }
      }

      /* ── 공 물리 ───────────────────────────────────────────── */
      function updateHeldBall(dt) {
        var o = ball.owner;
        if (!o) { ball.mode = 'loose'; return; }
        if (o.dunkT > 0) return;                      // 덩크 중 공은 updateDunk가 배치
        ball.z = o.z || 0;                            // 공은 선수와 같은 깊이(위·아래 코트 위치)
        var fy = floorY(o.z);
        var ibHeld = S.inbound && !S.inbound.thrown && S.inbound.passer === o;
        if (ibHeld) {
          // 엔드라인 인바운더: 머리 위로 공을 들어 인바운드 준비
          ball.x = o.x + o.facing * 10;
          ball.y = fy - o.airY - HOLD_H;
        } else if (o.charging) {
          ball.x = o.x + o.facing * 10;
          ball.y = fy - o.airY - HOLD_H;
        } else if (o.jumpPassT > 0) {
          ball.x = o.x + o.facing * 12;
          ball.y = fy - o.airY - HOLD_H;
        } else if (o.fakeT > 0) {
          ball.x = o.x + o.facing * 15;
          ball.y = fy - o.airY - 100;
        } else if (!o.onGround) {
          ball.x = o.x + o.facing * 12;
          ball.y = fy - o.airY - HOLD_H;
        } else {
          var dir = o.facing;
          var handX = o.x + dir * 27;
          var topY = fy - o.airY - 86;
          var botY = fy - BALL_R;
          var b = Math.abs(Math.sin(o.dribPh));
          var bs = b * b * (3 - 2 * b);
          ball.x = handX;
          ball.y = botY - (botY - topY) * bs;
          ball.spinV = dir * 6;
        }
        ball.spin += ball.spinV * dt * 4;
      }

      function checkBackboard(hoop) {
        if (!ball || ball.mode === 'held' || ball.mode === 'pass') return;
        if (hoop.side === 'R') {
          if (ball.x + BALL_R > hoop.bbX && ball.x < hoop.bbX + 20 && ball.y > hoop.bbTop && ball.y < hoop.bbBot && ball.vx > 0) {
            ball.x = hoop.bbX - BALL_R; ball.vx = -ball.vx * 0.55; S.bbFlash.R = 1; SND.play('cushion'); ball.rimHit = true;
          }
        } else {
          if (ball.x - BALL_R < hoop.bbX && ball.x > hoop.bbX - 20 && ball.y > hoop.bbTop && ball.y < hoop.bbBot && ball.vx < 0) {
            ball.x = hoop.bbX + BALL_R; ball.vx = -ball.vx * 0.55; S.bbFlash.L = 1; SND.play('cushion'); ball.rimHit = true;
          }
        }
      }
      function collideRim(hoop) {
        var ends = [hoop.rimX - hoop.rimHalf, hoop.rimX + hoop.rimHalf];
        for (var i = 0; i < 2; i++) {
          var cx = ends[i], cy = hoop.rimY;
          var dx = ball.x - cx, dy = ball.y - cy;
          var d = Math.sqrt(dx * dx + dy * dy), minD = BALL_R + 5;
          if (d < minD && d > 0.001) {
            var nx = dx / d, ny = dy / d;
            ball.x = cx + nx * minD; ball.y = cy + ny * minD;
            var vn = ball.vx * nx + ball.vy * ny;
            if (vn < 0) {
              ball.vx -= 1.55 * vn * nx; ball.vy -= 1.55 * vn * ny;
              ball.vx *= 0.82; ball.vy *= 0.82;
              ball.rimHit = true;
              rimShakeOf(hoop, 0.55);
              SND.play('cushion');
            }
          }
        }
      }
      function tryPickups(dt) {
        if (S.celebrate > 0 || S.phase !== 'play' || S.introT > 0) return;
        if (ball.noPickT > 0) ball.noPickT -= dt;
        if (ball.y < floorY(ball.z) - 132) return;
        var best = null, bestD = 1e9;
        for (var i = 0; i < all.length; i++) {
          var p = all[i];
          if (p.dunkT > 0 || p.stunT > 0) continue;
          if (p.jumpKind === 'rebound' && !p.onGround) continue;    // 리바운드 점프 중엔 R 캐치(tryReboundCatch)가 우선
          if (ball.noPick === p && ball.noPickT > 0) continue;
          var d = Math.abs(p.x - ball.x), dzb = Math.abs(p.z - (ball.z || 0)) * Z_WORLD;
          if (d < 36 && dzb < 44 && p.airY < 84 && d + dzb < bestD) { best = p; bestD = d + dzb; }
        }
        if (best) pickupBall(best);
      }
      function updateBall(dt) {
        if (ball.mode === 'held') { updateHeldBall(dt); return; }
        if (ball.mode === 'pass') {
          var ps = ball.pass;
          if (!ps || !ps.to) { ball.mode = 'loose'; ball.pass = null; return; }
          ps.t += dt;
          var k = clamp(ps.t / ps.dur, 0, 1);
          var to = ps.to;
          var tx = to.x + to.facing * 8, ty = floorY(to.z) - 92;
          var pz0 = ps.z0 || 0;
          ball.z = lerp(pz0, to.z || 0, k);
          ball.x = lerp(ps.x0, tx, k);
          ball.y = lerp(ps.y0, ty, k) - Math.sin(k * Math.PI) * (ps.air ? 58 : 26);
          ball.spin += dt * (ps.air ? 20 : 14);
          if (k >= 1) {
            var wasInbound = !!ps.inbound;
            ball.owner = to; ball.mode = 'held'; ball.pass = null; to.dribPh = 0;
            S.lastPossTeam = to.team;
            if (wasInbound) {                            // 엔드라인 인바운드 패스 완료 → 공격 시작!
              S.inbound = null;
              SND.play('pickup');
              afterPossessionChange();
              return;
            }
            if (ps.air && to.team === 'blue') {          // 점프 패스 → 받자마자 노마크 찬스!
              to.openT = OPEN_TIME;
              addPop(to.x, floorY(to.z) - to.airY - 168, '노마크 찬스!', '#7dffa8');
              SND.play('select');
            }
            SND.play('pickup');
            afterPossessionChange();
          }
          return;
        }
        if (ball.mode === 'flight' || ball.mode === 'loose') {
          // 프레임이 느려도 포물선이 어긋나지 않게 고정 소스텝(<=1/120s)으로 나눠 정확 적분
          var steps = Math.max(1, Math.min(10, Math.ceil(dt / (1 / 120))));
          var h = dt / steps;
          for (var s = 0; s < steps; s++) {
            if (ball.mode !== 'flight' && ball.mode !== 'loose') break;
            stepBall(h);
          }
          if (tryReboundCatch()) return;
          if (ball.mode === 'loose' || ball.mode === 'flight') tryPickups(dt);
        }
      }

      function stepBall(h) {
        var prevY = ball.y;
        ball.x += ball.vx * h;
        ball.y += ball.vy * h + 0.5 * G * h * h;
        ball.vy += G * h;
        ball.spin += ball.spinV * h * 3;
        if (ball.x < COURT_L + 22) { ball.x = COURT_L + 22; ball.vx = Math.abs(ball.vx) * 0.55; }
        if (ball.x > COURT_R - 22) { ball.x = COURT_R - 22; ball.vx = -Math.abs(ball.vx) * 0.55; }
        checkBackboard(HOOP_R); checkBackboard(HOOP_L);
        if (ball.mode === 'flight' && ball.shot) {
          ball.shot.t += h;
          if (!ball.shot.scored && ball.shot.t < 0.4) {
            for (var i = 0; i < all.length; i++) {
              var def = all[i];
              if (def.team === ball.shot.team) continue;
              if (def.onGround || def.blockArms <= 0) continue;
              var hx = def.x + def.facing * 6, hy = floorY(def.z) - def.airY - BLOCK_H;
              if (Math.abs(ball.x - hx) < 46 && Math.abs(ball.y - hy) < 48 && Math.abs((def.z || 0) - (ball.z || 0)) * Z_WORLD < 60) { blockBall(def); return; }
            }
          }
          if (!ball.shot.scored && ball.vy > 0) {
            var hoop = ball.shot.hoopSide === 'R' ? HOOP_R : HOOP_L;
            if (prevY <= hoop.rimY && ball.y > hoop.rimY && Math.abs(ball.x - hoop.rimX) <= hoop.rimHalf - 3) {
              ball.shot.scored = true;
              netWiggle(hoop, 1);
              rimShakeOf(hoop, 0.7);
              addScore(ball.shot.team, ball.shot.three ? 3 : 2, 'shot');
            }
          }
        }
        if (!(ball.shot && ball.shot.scored)) {
          collideRim(HOOP_R); collideRim(HOOP_L);
        }
        var bfy = floorY(ball.z);
        if (ball.y + BALL_R >= bfy) {
          ball.y = bfy - BALL_R;
          if (ball.vy > 0) {
            ball.vy = -ball.vy * 0.58; ball.vx *= 0.88;
            if (Math.abs(ball.vy) < 100) ball.vy = 0;
            if (ball.mode === 'flight') {
              ball.mode = 'loose'; ball.shot = null; ball.spinV *= 0.6;
              afterPossessionChange();
            }
          }
          if (ball.vy === 0) { ball.vx *= Math.pow(0.12, h); if (Math.abs(ball.vx) < 5) ball.vx = 0; }
        }
      }

      /* ── 포제션 리셋 / 엔드라인 인바운드 / 스테이지 진행 ───── */
      function clearForReset() {
        ball.mode = 'held'; ball.shot = null; ball.pass = null; ball.noPick = null; ball.noPickT = 0; ball.vx = 0; ball.vy = 0; ball.rimHit = false;
        for (var i = 0; i < all.length; i++) {
          var p = all[i];
          p.vx = 0; p.vz = 0; p.z = 0; p.airY = 0; p.vy = 0; p.onGround = true; p.charging = false; p.charge = 0; p.aiCharge = 0;
          p.dunkFromZ = 0;
          p.dunkT = 0; p.stunT = 0; p.stealT = 0; p.fakeT = 0; p.dashT = 0; p.blockArms = 0; p.planJumpT = 0;
          p.contestT = 0; p.shotAnim = 0; p.dunkSlamDone = false; p.dunkKind = ''; p.dunkPeak = 0; p.putbackT = 0; p.jumpKind = ''; p.stealCd = 0; p.blockCd = 0; p.passCd = 0; p.chargeJumped = false;
          p.openT = 0; p.jumpPassT = 0; p.ghosts.length = 0; p.ghostT = 0;
        }
        S.charging = false; S.chargeHold = false; S.charge = 0;
      }
      function resetForPossession(team, opening) {
        S.celebrate = 0;
        S.inbound = null;
        clearForReset();
        if (!opening) { beginInbound(team); return; }     // 공격권 전환 → 엔드라인 인바운드로 시작
        blue[0].x = 560; blue[1].x = 450; red[0].x = 400; red[1].x = 300;
        blue[0].facing = 1; blue[1].facing = 1; red[0].facing = -1; red[1].facing = -1;
        var owner = team === 'blue' ? blue[0] : red[0];
        ball.owner = owner; owner.dribPh = 0;
        ball.x = owner.x + owner.facing * 20; ball.z = owner.z || 0; ball.y = floorY(owner.z) - 60;
        S.lastPossTeam = team;
        afterPossessionChange();
      }
      // 공격권 전환: 공격 팀 1명은 자기 골대 아래 엔드라인 밖에서 인바운드, 수비 2명은 먼저 자기 수비 진영(하프라인 안쪽)에 자리 잡는다
      function beginInbound(team) {
        S.celebrate = 0;
        S.inbound = null;
        clearForReset();
        var off = team === 'blue' ? blue : red;
        var def = team === 'blue' ? red : blue;
        var passer = off[0], receiver = off[1];
        if (team === 'blue') {
          // 블루는 왼쪽 골대 아래 엔드라인 밖 → 왼쪽 코트 안으로 인바운드 · 레드 수비진은 오른쪽 수비 코트
          passer.x = INBOUND_L; receiver.x = 190;
          def[0].x = 590; def[1].x = 690;
          passer.facing = 1; receiver.facing = 1; def[0].facing = -1; def[1].facing = -1;
        } else {
          // 레드는 오른쪽 골대 아래 엔드라인 밖 → 오른쪽 코트 안으로 인바운드 · 블루 수비진은 왼쪽 수비 코트
          passer.x = INBOUND_R; receiver.x = 770;
          def[0].x = 390; def[1].x = 290;
          passer.facing = -1; receiver.facing = -1; def[0].facing = 1; def[1].facing = 1;
        }
        ball.owner = passer; passer.dribPh = 0;
        ball.x = passer.x + passer.facing * 10; ball.z = passer.z || 0; ball.y = floorY(passer.z) - HOLD_H;
        S.lastPossTeam = team;
        S.inbound = { team: team, passer: passer, receiver: receiver, t: 0, thrown: false };
        S.ctrl = team === 'blue' ? receiver : nearestBlue(receiver.x, receiver.z);
        updateLabels();
        addPop(clamp(passer.x, 70, W - 70), floorY(passer.z) - 182, '🏀 인바운드!', '#ffe27a');
        SND.play('select');
      }
      function throwInbound() {
        var ib = S.inbound;
        if (!ib || ib.thrown) return;
        var from = ib.passer, to = ib.receiver;
        from.x = clamp(from.x, P_MIN, P_MAX);
        from.facing = ib.team === 'blue' ? 1 : -1;
        ball.mode = 'pass'; ball.owner = null; ball.shot = null;
        ball.x = from.x + from.facing * 14;
        ball.z = from.z || 0;
        ball.y = floorY(from.z) - 108;
        var dist = Math.sqrt(Math.pow(to.x - ball.x, 2) + Math.pow((to.z - from.z) * Z_WORLD, 2));
        var dur = clamp(dist / 640, 0.22, 0.42);
        ball.pass = { from: from, to: to, t: 0, dur: dur, x0: ball.x, y0: ball.y, z0: from.z || 0, air: false, inbound: true };
        from.passCd = 0.5;
        ib.thrown = true;
        SND.play('whoosh');
        addPop((from.x + to.x) / 2, floorY(from.z) - 156, '🏀 인바운드 패스!', '#ffe27a');
        updateLabels();
      }
      function updateInbound(dt) {
        var ib = S.inbound;
        if (!ib) return;
        ib.t += dt;
        for (var i = 0; i < all.length; i++) { all[i].vx = 0; all[i].vz = 0; }
        stepPlayers(dt);
        updateBall(dt);
        if (!ib.thrown && ib.t >= INBOUND_TIME) throwInbound();
      }

      function startRun() {
        S.stage = 1; S.total = 0; S.bestBefore = S.best;
        startStage(1);
      }
      function startStage(n) {
        S.stage = n; S.cfg = stageCfg(n);
        S.myScore = 0; S.aiScore = 0; S.timeLeft = STAGE_TIME; S.lastTick = -1;
        S.phase = 'play'; S.introT = 1.15; S.celebrate = 0;
        S.charging = false; S.chargeHold = false; S.charge = 0;
        S.confetti.length = 0; S.pops.length = 0; S.shake = 0; S.fanfareT = 0;
        S.rimShake.R = S.rimShake.L = 0; S.netWiggle.R = S.netWiggle.L = 0; S.bbFlash.R = S.bbFlash.L = 0;
        overlay.classList.remove('show');
        resetForPossession('blue', true);
        showBanner('STAGE ' + n + ' · TIP OFF!', '', 1.5);
        SND.play('start');
        updateHud();
      }
      function endStage(win) {
        S.phase = 'over';
        S.charging = false; S.chargeHold = false; S.charge = 0;
        S.total += S.myScore;
        var newRec = S.total > S.bestBefore && S.total > 0;
        if (S.total > S.best) {
          S.best = S.total;
          try { Arcade.storage.set(BEST_KEY, S.best); } catch (e) {}
        }
        if (win) {
          SND.play('clear');
          ovTitle.textContent = '🏆 스테이지 클리어!';
          ovSub.textContent = '동구 ' + S.myScore + ' : ' + S.aiScore + ' AI · 누적 ' + S.total + '점 — 다음 스테이지에서 AI가 더 강해져요!';
          retryBtn.textContent = '다음 스테이지 ▶';
          S.overlayMode = 'next';
          burstConfetti(W / 2, 160, 60, true);
        } else {
          SND.play('gameover');
          ovTitle.textContent = '😢 게임 오버';
          ovSub.textContent = '동구 ' + S.myScore + ' : ' + S.aiScore + ' AI · 누적 ' + S.total + '점 · 도달 스테이지 ' + S.stage;
          retryBtn.textContent = '다시 도전';
          S.overlayMode = 'retry';
        }
        newRecEl.hidden = !newRec;
        overlay.classList.add('show');
      }

      /* ── 프레임 업데이트 ───────────────────────────────────── */
      function update(dt) {
        if (TEST_FREEZE) return;
        S.t += dt;
        updateFx(dt);
        if (S.shake > 0.2) S.shake *= Math.pow(0.0015, dt); else S.shake = 0;
        S.rimShake.R = Math.max(0, S.rimShake.R - dt * 2.6);
        S.rimShake.L = Math.max(0, S.rimShake.L - dt * 2.6);
        S.netWiggle.R = Math.max(0, S.netWiggle.R - dt * 2.4);
        S.netWiggle.L = Math.max(0, S.netWiggle.L - dt * 2.4);
        S.bbFlash.R = Math.max(0, S.bbFlash.R - dt * 3.2);
        S.bbFlash.L = Math.max(0, S.bbFlash.L - dt * 3.2);
        if (S.bannerT > 0) { S.bannerT -= dt; if (S.bannerT <= 0) bannerEl.classList.remove('show'); }
        if (S.fanfareT > 0) { S.fanfareT -= dt; if (S.fanfareT <= 0) SND.play('fanfare'); }
        if (S.phase !== 'play') return;
        if (S.introT > 0) S.introT -= dt;

        if (S.celebrate > 0) {
          S.celebrate -= dt;
          for (var c = 0; c < all.length; c++) { all[c].vx = 0; all[c].vz = 0; }
          stepPlayers(dt);
          updateBall(dt);
          if (S.celebrate <= 0) resetForPossession(S.nextPoss);
          return;
        }

        // 엔드라인 인바운드(공격권 전환): 자리 잡은 뒤 인바운드 패스 → 공격 시작
        if (S.inbound) { updateInbound(dt); return; }

        if (S.introT <= 0) {
          S.timeLeft -= dt;
          var sec = Math.max(0, Math.ceil(S.timeLeft));
          if (sec !== S.lastTick) {
            S.lastTick = sec;
            if (sec <= 10 && sec > 0) SND.play('tick');
            updateHud();
          }
          if (S.timeLeft <= 0) {
            if (S.myScore === S.aiScore) {
              S.timeLeft = EXTRA_TIME; S.lastTick = -1;
              showBanner('⏱ 연장전!', 'clear', 1.5);
              SND.play('alert');
              updateHud();
            } else {
              endStage(S.myScore > S.aiScore);
              return;
            }
          }
        }

        // 슛 게이지 진행 / 손을 떼면 발사
        if (S.charging && S.chargeHold && !input.space && !input.shootPtr) releaseCharged();
        if (S.charging && S.chargeHold) {
          S.charge += dt / CHARGE_TIME;
          var o = ball.owner;
          if (o) {
            o.charging = true; o.charge = S.charge; o.facing = HOOP_R.rimX >= o.x ? 1 : -1;
            // 슛 점프: 차지가 일정 지점을 넘으면 몸이 떠오른다 (공중에서 E = 점프 패스)
            if (o.onGround && S.charge >= JUMP_CHARGE && o.dunkT <= 0 && !o.chargeJumped) {
              o.onGround = false; o.airY = 0.01; o.vy = CHARGE_JUMP_V; o.airT = 0;
              o.jumpKind = 'shotjump'; o.blockArms = 0; o.chargeJumped = true;
              SND.play('jump');
            }
          }
          if (S.charge >= OVER_CHARGE) {
            var ch = S.charge;
            S.charging = false; S.chargeHold = false; S.charge = 0;
            if (o) doReleaseShot(o, ch);
          }
        }

        if (S.introT <= 0) {
          updateUser(dt);
          for (var i = 0; i < all.length; i++) updateAI(all[i], dt);
        } else {
          for (var j = 0; j < all.length; j++) { all[j].vx = 0; all[j].vz = 0; }
        }
        stepPlayers(dt);
        updateBall(dt);
      }

      /* ── 배경(정적) 렌더 ───────────────────────────────────── */
      var bgCanvas = (function buildBackground() {
        var cv = document.createElement('canvas');
        cv.width = W * 2; cv.height = H * 2;
        var c = cv.getContext('2d');
        c.scale(2, 2);
        // 벽
        var wall = c.createLinearGradient(0, 0, 0, 372);
        wall.addColorStop(0, '#131b52'); wall.addColorStop(0.55, '#243184'); wall.addColorStop(1, '#35449e');
        c.fillStyle = wall; c.fillRect(0, 0, W, 372);
        // 조명
        for (var i = 0; i < 5; i++) {
          var lx = 90 + i * 195;
          var lg = c.createRadialGradient(lx, -10, 10, lx, -10, 260);
          lg.addColorStop(0, 'rgba(255,246,210,.55)'); lg.addColorStop(0.4, 'rgba(255,240,190,.16)'); lg.addColorStop(1, 'rgba(255,240,190,0)');
          c.fillStyle = lg; c.beginPath(); c.arc(lx, -10, 260, 0, Math.PI * 2); c.fill();
        }
        c.font = '900 44px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = 'rgba(255,255,255,.07)';
        c.fillText('DONG-GU ARCADE · SLAM DUNK', W / 2, 56);
        // 관중석
        var cols = ['#ff6b6b', '#ffd166', '#7df3ff', '#c08bff', '#7dff9a', '#ffffff', '#ff9f5a', '#5fa8ff', '#ff8ad1'];
        function crowdRow(y, n, r, alpha) {
          for (var j = 0; j < n; j++) {
            var x = (j + 0.5) * (W / n) + (rnd(j * 7 + y) - 0.5) * 10;
            var col = cols[Math.floor(rnd(j * 3 + y * 0.3) * cols.length)];
            var rad = r + rnd(j + y) * 2;
            c.globalAlpha = alpha;
            c.fillStyle = col;
            rr(c, x - rad * 0.9, y - rad * 0.2, rad * 1.8, rad * 1.9, rad * 0.6); c.fill();
            c.fillStyle = '#f7d6b0';
            c.beginPath(); c.arc(x, y - rad * 0.9, rad * 0.62, 0, Math.PI * 2); c.fill();
          }
        }
        crowdRow(122, 54, 5.5, 0.78);
        crowdRow(150, 54, 6.5, 0.85);
        crowdRow(196, 42, 7.5, 0.9);
        crowdRow(236, 42, 8.5, 0.94);
        c.globalAlpha = 1;
        // 전광 레일
        c.fillStyle = '#0c1340'; c.fillRect(0, 268, W, 30);
        c.fillStyle = '#7df3ff'; c.font = '900 13px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
        var led = ['동구 아케이드', '★ SLAM DUNK ★', '2 ON 2', '🏀 동구 슬램 덩크 🏀', 'DONG-GU ARCADE', 'FREE PLAY'];
        for (var k = 0; k < 6; k++) c.fillText(led[k], (k + 0.5) * W / 6, 284);
        // 광고판
        var boards = ['#ff5c7a', '#2f6fe0', '#ffc83d', '#22b573', '#8f6bff', '#ff8a3d'];
        var labels = ['동구 슬램 덩크', 'DONG-GU', 'SLAM DUNK!', '2on2', 'BASKETBALL', '동구 아케이드'];
        var bw = W / 6;
        c.font = '900 12px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
        for (k = 0; k < 6; k++) {
          c.fillStyle = boards[k]; c.fillRect(k * bw + 3, 300, bw - 6, 62);
          c.fillStyle = 'rgba(0,0,0,.15)'; c.fillRect(k * bw + 3, 348, bw - 6, 14);
          c.fillStyle = 'rgba(255,255,255,.95)'; c.fillText(labels[k], k * bw + bw / 2, 328);
        }
        // 마루
        var fl = c.createLinearGradient(0, 372, 0, H);
        fl.addColorStop(0, '#f3d49b'); fl.addColorStop(0.4, '#e8b66c'); fl.addColorStop(1, '#cf9149');
        c.fillStyle = fl; c.fillRect(0, 372, W, H - 372);
        c.strokeStyle = 'rgba(120,70,20,.16)'; c.lineWidth = 1;
        for (var py = 384; py < H; py += 14) { c.beginPath(); c.moveTo(0, py); c.lineTo(W, py); c.stroke(); }
        for (var q = 0; q < 26; q++) {
          var jx = rnd(q * 5 + 3) * W, jy = 386 + Math.floor(rnd(q * 11 + 7) * 15) * 14;
          c.beginPath(); c.moveTo(jx, jy - 14); c.lineTo(jx, jy); c.stroke();
        }
        var gl = c.createLinearGradient(0, 372, 0, 520);
        gl.addColorStop(0, 'rgba(255,255,255,.22)'); gl.addColorStop(0.5, 'rgba(255,255,255,0)');
        c.fillStyle = gl; c.fillRect(0, 372, W, 150);
        // 코트 라인
        c.strokeStyle = 'rgba(255,255,255,.72)'; c.lineWidth = 3;
        c.strokeRect(40, 392, W - 80, 186);
        c.beginPath(); c.moveTo(W / 2, 392); c.lineTo(W / 2, 578); c.stroke();
        c.beginPath(); c.ellipse(W / 2, 486, 62, 20, 0, 0, Math.PI * 2); c.stroke();
        // 3점 라인
        c.strokeStyle = 'rgba(255,255,255,.82)'; c.lineWidth = 3.5;
        c.beginPath(); c.ellipse(HOOP_R.rimX, 506, THREE_DIST, 84, 0, Math.PI * 0.5, Math.PI * 1.5); c.stroke();
        c.beginPath(); c.ellipse(HOOP_L.rimX, 506, THREE_DIST, 84, 0, -Math.PI * 0.5, Math.PI * 0.5); c.stroke();
        // 페인트존
        c.fillStyle = 'rgba(47,107,255,.15)'; c.fillRect(HOOP_R.rimX - 150, 404, 150, 168);
        c.fillStyle = 'rgba(255,74,92,.15)'; c.fillRect(HOOP_L.rimX, 404, 150, 168);
        c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 2.5;
        c.strokeRect(HOOP_R.rimX - 150, 404, 150, 168);
        c.strokeRect(HOOP_L.rimX, 404, 150, 168);
        c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2;
        c.beginPath(); c.ellipse(HOOP_R.rimX, 506, 46, 12, 0, 0, Math.PI * 2); c.stroke();
        c.beginPath(); c.ellipse(HOOP_L.rimX, 506, 46, 12, 0, 0, Math.PI * 2); c.stroke();
        return cv;
      })();

      /* ── 그리기: 골대 ──────────────────────────────────────── */
      function drawNet(c, hoop) {
        var k = hoop.side;
        var wig = S.netWiggle[k] || 0;
        var sway = Math.sin(S.t * 26) * 8 * wig;
        var tx0 = hoop.rimX - hoop.rimHalf + 3, tx1 = hoop.rimX + hoop.rimHalf - 3, ty = hoop.rimY + 4;
        var by = hoop.rimY + 42, bx0 = hoop.rimX - 15, bx1 = hoop.rimX + 15;
        c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 1.6; c.lineCap = 'round';
        var n = 5, i, r;
        for (i = 0; i <= n; i++) {
          var u = i / n;
          var x0 = tx0 + (tx1 - tx0) * u, x1 = bx0 + (bx1 - bx0) * u + sway;
          c.beginPath(); c.moveTo(x0, ty);
          c.quadraticCurveTo((x0 + x1) / 2 + sway * 0.4, (ty + by) / 2, x1, by); c.stroke();
        }
        for (r = 1; r <= 3; r++) {
          var v = r / 4;
          var y = ty + (by - ty) * v;
          var lx = tx0 + (bx0 - tx0) * v + sway * v, rx = tx1 + (bx1 - tx1) * v + sway * v;
          c.beginPath(); c.moveTo(lx, y); c.quadraticCurveTo((lx + rx) / 2, y + 3 + wig * 2, rx, y); c.stroke();
        }
      }
      function drawHoop(c, hoop) {
        var k = hoop.side;
        var sh = S.rimShake[k] || 0;
        var wob = sh > 0 ? Math.sin(S.t * 46) * 5 * sh : 0;
        var px = hoop.poleX;
        var pg = c.createLinearGradient(px - 6, 0, px + 6, 0);
        pg.addColorStop(0, '#273150'); pg.addColorStop(0.5, '#5a6690'); pg.addColorStop(1, '#202844');
        c.fillStyle = pg;
        rr(c, px - 6, 108, 12, GROUND - 100, 5); c.fill();
        c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 1.5; c.stroke();
        c.fillStyle = '#ffc83d'; rr(c, px - 15, GROUND - 44, 30, 54, 8); c.fill();
        c.strokeStyle = '#b47a00'; c.lineWidth = 3; c.stroke();
        c.fillStyle = '#b47a00'; c.fillRect(px - 15, GROUND - 26, 30, 5);
        c.strokeStyle = '#3d4769'; c.lineWidth = 9; c.lineCap = 'round';
        c.beginPath(); c.moveTo(px, 126); c.lineTo(hoop.bbX + (hoop.side === 'R' ? 5 : -5), 146); c.stroke();

        c.save();
        c.translate(0, wob * 0.6);
        var bx = hoop.bbX;
        var flash = S.bbFlash[k] || 0;
        var bX0 = hoop.side === 'R' ? bx : bx - 14;
        c.fillStyle = flash > 0 ? 'rgba(255,255,255,' + (0.75 + 0.25 * flash) + ')' : 'rgba(240,246,255,.95)';
        rr(c, bX0, hoop.bbTop, 14, hoop.bbBot - hoop.bbTop, 4); c.fill();
        c.strokeStyle = '#ff4d5e'; c.lineWidth = 3.5; c.stroke();
        if (flash > 0) { c.fillStyle = 'rgba(255,226,122,' + (flash * 0.8).toFixed(3) + ')'; rr(c, bX0, hoop.bbTop, 14, hoop.bbBot - hoop.bbTop, 4); c.fill(); }
        c.strokeStyle = 'rgba(255,77,94,.9)'; c.lineWidth = 2.5;
        c.strokeRect(hoop.side === 'R' ? bx + 2 : bx - 12, hoop.rimY - 54, 10, 40);
        c.save();
        c.translate(0, wob);
        c.strokeStyle = '#d95c0a'; c.lineWidth = 7; c.lineCap = 'round';
        c.beginPath(); c.moveTo(hoop.rimX + (hoop.side === 'R' ? hoop.rimHalf : -hoop.rimHalf), hoop.rimY); c.lineTo(bx, hoop.rimY); c.stroke();
        c.strokeStyle = '#ff7b1c'; c.lineWidth = 8;
        c.beginPath(); c.moveTo(hoop.rimX - hoop.rimHalf, hoop.rimY); c.lineTo(hoop.rimX + hoop.rimHalf, hoop.rimY); c.stroke();
        c.strokeStyle = 'rgba(255,220,160,.75)'; c.lineWidth = 2.5;
        c.beginPath(); c.moveTo(hoop.rimX - hoop.rimHalf + 2, hoop.rimY - 3); c.lineTo(hoop.rimX + hoop.rimHalf - 2, hoop.rimY - 3); c.stroke();
        drawNet(c, hoop);
        c.restore();
        c.restore();
      }

      /* ── 그리기: 선수 (90년대 슬램덩크 만화풍 캐릭터) ─────────── */
      var LOOKS = {
        'blue:0': {   // 7번 — 빨간 반삭·리젠트, 파랑/흰 유니폼
          style: 'buzz', skin: '#f8cfa4', skinSh: '#dba273', skinHi: '#ffe3bf',
          hair: '#e63a2b', hairHi: '#ff8f6e', hairSh: '#9c1f18', brow: '#5e1a12', eye: '#2a1810',
          band: null, bandHi: null, wrist: '#ffffff', wristSh: '#c9d3ee',
          jersey: '#2556e4', jerseyHi: '#618fff', jerseySh: '#15349c', trim: '#ffffff', number: '#ffffff', numberEdge: '#0d2168',
          shorts: '#15349c', shortsTrim: '#ffffff', shortsEdge: '#0b1e60',
          sock: '#ffffff', sockSh: '#c9d3ee', shoe: '#ffffff', shoeSh: '#c3cde8', shoeAccent: '#2556e4',
          mood: 'fierce', bandTails: false
        },
        'blue:1': {   // 11번 — 흑발 쿨 헤어, 파랑/흰 유니폼
          style: 'swoop', skin: '#f2c79c', skinSh: '#d09b6b', skinHi: '#ffe0bd',
          hair: '#15151f', hairHi: '#5b70b8', hairSh: '#07070d', brow: '#111118', eye: '#14141c',
          band: null, bandHi: null, wrist: '#eef2ff', wristSh: '#c4cfee',
          jersey: '#2556e4', jerseyHi: '#618fff', jerseySh: '#15349c', trim: '#ffffff', number: '#ffffff', numberEdge: '#0d2168',
          shorts: '#15349c', shortsTrim: '#ffffff', shortsEdge: '#0b1e60',
          sock: '#ffffff', sockSh: '#c9d3ee', shoe: '#ffffff', shoeSh: '#c3cde8', shoeAccent: '#2556e4',
          mood: 'cool', bandTails: false
        },
        'red:0': {    // 4번 — 갈색 스파이크 + 검은 헤어밴드, 빨강/검정 유니폼
          style: 'spike', skin: '#e8b98c', skinSh: '#c48f61', skinHi: '#ffd9b3',
          hair: '#2b1c1a', hairHi: '#6a4a40', hairSh: '#120a09', brow: '#1c1210', eye: '#20120e',
          band: '#15161d', bandHi: '#ffffff', wrist: '#15161d', wristSh: '#3a3d4c',
          jersey: '#d92b3f', jerseyHi: '#ff6b7a', jerseySh: '#8e1626', trim: '#15161d', number: '#ffffff', numberEdge: '#3a0810',
          shorts: '#15161d', shortsTrim: '#ff3b4e', shortsEdge: '#07080c',
          sock: '#15161d', sockSh: '#2d3040', shoe: '#1d2030', shoeSh: '#0d0f18', shoeAccent: '#ff3b4e',
          mood: 'fierce', bandTails: true
        },
        'red:1': {    // 8번 — 금발 플랫탑 + 빨간 헤어밴드, 빨강/검정 유니폼
          style: 'flat', skin: '#f3cba2', skinSh: '#d3a072', skinHi: '#ffe2c1',
          hair: '#f2c84e', hairHi: '#fff2a6', hairSh: '#b8861e', brow: '#8a5a14', eye: '#3a2a12',
          band: '#e3253c', bandHi: '#ffffff', wrist: '#e3253c', wristSh: '#9c1426',
          jersey: '#d92b3f', jerseyHi: '#ff6b7a', jerseySh: '#8e1626', trim: '#15161d', number: '#ffffff', numberEdge: '#3a0810',
          shorts: '#15161d', shortsTrim: '#ff3b4e', shortsEdge: '#07080c',
          sock: '#e3253c', sockSh: '#9c1426', shoe: '#1d2030', shoeSh: '#0d0f18', shoeAccent: '#f2c84e',
          mood: 'cocky', bandTails: true
        }
      };
      function lookOf(p) { return LOOKS[p.team + ':' + p.idx] || LOOKS['blue:0']; }

      function drawSneaker(c, fx, fy, look, far) {
        // 발뒤꿈치가 fx, 앞꿈치(+x)로 뻗은 농구화
        c.save();
        c.fillStyle = far ? look.shoeSh : look.shoe;
        c.beginPath();
        c.moveTo(fx - 8, fy - 10);
        c.quadraticCurveTo(fx + 1, fy - 12.5, fx + 8.5, fy - 7.5);
        c.quadraticCurveTo(fx + 16, fy - 4.5, fx + 19, fy - 1.5);
        c.lineTo(fx + 19, fy + 1.4);
        c.lineTo(fx - 8.5, fy + 1.4);
        c.lineTo(fx - 8, fy - 10);
        c.closePath(); c.fill();
        c.strokeStyle = 'rgba(8,12,34,.62)'; c.lineWidth = 1.5; c.lineJoin = 'round'; c.stroke();
        // 팀 컬러 사이드 스트라이프
        c.fillStyle = far ? look.shoeSh : look.shoeAccent;
        c.beginPath();
        c.moveTo(fx - 1.5, fy - 8);
        c.quadraticCurveTo(fx + 7, fy - 6.5, fx + 13, fy - 2.6);
        c.lineTo(fx + 7, fy - 1.6);
        c.closePath(); c.fill();
        // 발목 칼라
        c.fillStyle = 'rgba(255,255,255,.75)';
        c.beginPath(); c.ellipse(fx - 3.5, fy - 9.4, 4.2, 2, -0.1, 0, Math.PI * 2); c.fill();
        // 밑창
        c.fillStyle = '#161b36'; c.fillRect(fx - 8.8, fy + 0.4, 28.2, 2.8);
        c.fillStyle = far ? '#8d93ad' : '#ffffff'; c.fillRect(fx - 6.5, fy + 2.0, 23, 1.2);
        c.restore();
      }

      function drawLegLimb(c, hipX, hipY, kneeX, kneeY, footX, footY, look, far) {
        var skin = far ? look.skinSh : look.skin;
        c.lineCap = 'round'; c.lineJoin = 'round';
        // 허벅지 (허벅지 근육 라인)
        c.strokeStyle = skin; c.lineWidth = far ? 12.5 : 14;
        c.beginPath(); c.moveTo(hipX, hipY); c.lineTo(kneeX, kneeY); c.stroke();
        if (!far) {
          c.strokeStyle = 'rgba(255,255,255,.20)'; c.lineWidth = 3.6;
          c.beginPath();
          c.moveTo(lerp(hipX, kneeX, 0.25) + 1.5, lerp(hipY, kneeY, 0.25));
          c.lineTo(lerp(hipX, kneeX, 0.72) + 1.5, lerp(hipY, kneeY, 0.72)); c.stroke();
        }
        // 무릎 관절 하이라이트
        c.fillStyle = far ? look.skinSh : look.skinHi;
        c.beginPath(); c.arc(kneeX, kneeY, far ? 5.6 : 6.4, 0, Math.PI * 2); c.fill();
        // 종아리
        c.strokeStyle = skin; c.lineWidth = far ? 9.6 : 11;
        var ax = lerp(kneeX, footX, 0.62), ay = lerp(kneeY, footY - 5, 0.62);
        var bx = lerp(kneeX, footX, 0.97), by = lerp(kneeY, footY - 5, 0.97);
        c.beginPath(); c.moveTo(kneeX, kneeY); c.lineTo(footX, footY - 5); c.stroke();
        // 스포츠 양말
        c.strokeStyle = far ? look.sockSh : look.sock;
        c.lineWidth = far ? 9.4 : 10.8; c.lineCap = 'butt';
        c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
        c.lineCap = 'round';
        drawSneaker(c, footX, footY, look, far);
      }

      function drawArmLimb(c, sx, sy, ex, ey, hx, hy, look, far, wrist) {
        var skin = far ? look.skinSh : look.skin;
        c.lineCap = 'round'; c.lineJoin = 'round';
        // 어깨(델토이드) → 팔꿈치
        c.strokeStyle = skin; c.lineWidth = far ? 11 : 12.5;
        c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex, ey); c.stroke();
        // 팔꿈치 → 손목·주먹
        c.lineWidth = far ? 9 : 10.5;
        c.beginPath(); c.moveTo(ex, ey); c.lineTo(hx, hy); c.stroke();
        // 이두근 라인
        if (!far) {
          c.strokeStyle = 'rgba(255,255,255,.24)'; c.lineWidth = 3.2;
          c.beginPath();
          c.moveTo(lerp(sx, ex, 0.22) + 1.5, lerp(sy, ey, 0.22));
          c.lineTo(lerp(sx, ex, 0.7) + 1.5, lerp(sy, ey, 0.7)); c.stroke();
          c.strokeStyle = 'rgba(90,45,20,.28)'; c.lineWidth = 1.3;
          c.beginPath(); c.arc(ex, ey, 5.4, 0, Math.PI * 2); c.stroke();
        }
        // 손목밴드
        if (wrist && look.wrist) {
          c.strokeStyle = far ? look.wristSh : look.wrist;
          c.lineWidth = far ? 9.4 : 11; c.lineCap = 'butt';
          c.beginPath();
          c.moveTo(lerp(ex, hx, 0.70), lerp(ey, hy, 0.70));
          c.lineTo(lerp(ex, hx, 0.93), lerp(ey, hy, 0.93)); c.stroke();
          c.lineCap = 'round';
        }
        // 주먹
        c.fillStyle = far ? look.skinSh : look.skin;
        c.beginPath(); c.arc(hx, hy, far ? 4.4 : 5.2, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(90,45,20,.4)'; c.lineWidth = 1.2; c.stroke();
        c.fillStyle = far ? look.skinSh : look.skinHi;
        c.beginPath(); c.arc(hx - 1.2, hy - 1.4, far ? 1.4 : 1.8, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(90,45,20,.45)'; c.lineWidth = 1.1;
        c.beginPath(); c.moveTo(hx - 2.4, hy + 1.6); c.lineTo(hx + 2.2, hy + 1.2); c.stroke();
      }

      function drawShorts(c, look, hipY) {
        var ty = hipY - 4, by = hipY + 21;
        c.beginPath();
        c.moveTo(-17, ty); c.lineTo(17, ty);
        c.quadraticCurveTo(20.5, ty + 8, 19.5, by);
        c.lineTo(5.5, by); c.lineTo(2, by - 7.5); c.lineTo(-1.5, by); c.lineTo(-19.5, by);
        c.quadraticCurveTo(-20.5, ty + 8, -17, ty);
        c.closePath();
        c.fillStyle = look.shorts; c.fill();
        c.strokeStyle = 'rgba(6,10,30,.6)'; c.lineWidth = 1.8; c.stroke();
        // 허리 밴드
        c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(-17, ty, 34, 5.2);
        c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(-17, ty + 5.2, 34, 1.2);
        // 옆 스트라이프
        c.fillStyle = look.shortsTrim;
        c.beginPath(); c.moveTo(14.2, ty + 5); c.quadraticCurveTo(16.4, ty + 13, 15.4, by); c.lineTo(19, by); c.quadraticCurveTo(19.8, ty + 12, 17, ty + 5); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(-14.2, ty + 5); c.quadraticCurveTo(-16.4, ty + 13, -15.4, by); c.lineTo(-19, by); c.quadraticCurveTo(-19.8, ty + 12, -17, ty + 5); c.closePath(); c.fill();
        // 주름
        c.strokeStyle = 'rgba(0,0,0,.24)'; c.lineWidth = 1.3; c.lineCap = 'round';
        c.beginPath(); c.moveTo(-6, ty + 9); c.quadraticCurveTo(-2, ty + 13, -1, ty + 18); c.stroke();
        c.beginPath(); c.moveTo(8, ty + 8); c.quadraticCurveTo(6, ty + 13, 7, ty + 17); c.stroke();
      }

      function drawJersey(c, p, look, f, shY, hipY) {
        var top = shY + 2, bot = hipY + 1;
        // 넓은 어깨 · 허리로 좁아지는 몸통
        c.beginPath();
        c.moveTo(-8, top - 4);
        c.quadraticCurveTo(-18, top - 4, -22.5, top + 3);
        c.quadraticCurveTo(-28, top + 11, -21.5, top + 22);
        c.quadraticCurveTo(-17.5, top + 30, -16, bot);
        c.lineTo(16, bot);
        c.quadraticCurveTo(17.5, top + 30, 21.5, top + 22);
        c.quadraticCurveTo(28, top + 11, 24.5, top + 3);
        c.quadraticCurveTo(18, top - 4, 9, top - 4);
        c.closePath();
        var g = c.createLinearGradient(-24, top, 24, bot);
        g.addColorStop(0, look.jerseySh); g.addColorStop(0.42, look.jersey); g.addColorStop(1, look.jerseyHi);
        c.fillStyle = g; c.fill();
        c.strokeStyle = 'rgba(6,10,30,.62)'; c.lineWidth = 1.8; c.lineJoin = 'round'; c.stroke();

        // 옆면 패널(어두운 색) + 팀 컬러 스트라이프
        c.save();
        c.beginPath();
        c.moveTo(-8, top - 4); c.quadraticCurveTo(-18, top - 4, -22.5, top + 3);
        c.quadraticCurveTo(-28, top + 11, -21.5, top + 22); c.quadraticCurveTo(-17.5, top + 30, -16, bot);
        c.lineTo(16, bot); c.quadraticCurveTo(17.5, top + 30, 21.5, top + 22);
        c.quadraticCurveTo(28, top + 11, 24.5, top + 3); c.quadraticCurveTo(18, top - 4, 9, top - 4);
        c.closePath(); c.clip();
        c.fillStyle = 'rgba(0,0,0,.20)';
        c.beginPath(); c.moveTo(-23, top); c.lineTo(-17, top); c.lineTo(-13, bot); c.lineTo(-18, bot); c.closePath(); c.fill();
        c.fillStyle = look.trim;
        c.beginPath(); c.moveTo(-19.5, top + 2); c.lineTo(-17, top + 2); c.lineTo(-13.5, bot); c.lineTo(-16.4, bot); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(20, top + 2); c.lineTo(22.4, top + 2); c.lineTo(16.4, bot); c.lineTo(13.6, bot); c.closePath(); c.fill();
        // 유니폼 주름 (사선 3줄)
        c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 1.5; c.lineCap = 'round';
        c.beginPath(); c.moveTo(-8, top + 18); c.quadraticCurveTo(0, top + 24, 6, top + 34); c.stroke();
        c.beginPath(); c.moveTo(11, top + 13); c.quadraticCurveTo(6, top + 20, 8, top + 30); c.stroke();
        c.beginPath(); c.moveTo(-12, bot - 6); c.quadraticCurveTo(-4, bot - 12, 4, bot - 5); c.stroke();
        // 가슴 하이라이트 (근육 입체감)
        c.fillStyle = 'rgba(255,255,255,.13)';
        c.beginPath(); c.ellipse(6, top + 21, 10, 6, -0.35, 0, Math.PI * 2); c.fill();
        c.restore();

        // 어깨 트림 (흰 줄)
        c.strokeStyle = look.trim; c.lineWidth = 3.0; c.lineCap = 'round';
        c.beginPath(); c.moveTo(-20.5, top + 3.5); c.quadraticCurveTo(-15, top - 1.5, -8, top - 2); c.stroke();
        c.beginPath(); c.moveTo(22.5, top + 3.5); c.quadraticCurveTo(16, top - 1.5, 9, top - 2); c.stroke();
        // 암홀 라인
        c.strokeStyle = 'rgba(6,10,30,.45)'; c.lineWidth = 1.6;
        c.beginPath(); c.moveTo(-18.5, top + 12); c.quadraticCurveTo(-15.5, top + 16, -17.5, top + 24); c.stroke();
        c.beginPath(); c.moveTo(18.5, top + 12); c.quadraticCurveTo(15.5, top + 16, 17.5, top + 24); c.stroke();

        // V넥 칼라
        c.fillStyle = 'rgba(6,10,30,.85)';
        c.beginPath(); c.moveTo(-3.5, top - 3.5); c.lineTo(4.5, top + 9); c.lineTo(5.5, top - 3.5); c.closePath(); c.fill();
        c.strokeStyle = look.trim; c.lineWidth = 2.2; c.lineCap = 'round'; c.lineJoin = 'round';
        c.beginPath(); c.moveTo(-5, top - 2); c.lineTo(4.5, top + 11); c.lineTo(7, top - 2); c.stroke();

        // 등번호 (좌우 반전 보정)
        c.save();
        c.translate(1.5, top + 25);
        c.scale(f, 1);
        c.font = '900 21px "Arial Black", system-ui, -apple-system, sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.lineJoin = 'round';
        c.strokeStyle = look.numberEdge; c.lineWidth = 3.6; c.strokeText(String(p.num), 0, 0);
        c.fillStyle = look.number; c.fillText(String(p.num), 0, 0);
        c.restore();
      }

      function drawEye(c, x, y, w, h, look, cool) {
        // 눈흰자 (날카로운 눈매)
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.moveTo(x - w / 2, y + 0.5);
        c.quadraticCurveTo(x - 0.2, y - h, x + w / 2, y - 0.4);
        c.quadraticCurveTo(x + 0.3, y + h * 0.8, x - w / 2, y + 0.5);
        c.closePath(); c.fill();
        // 눈동자 + 반짝임
        c.fillStyle = look.eye;
        c.beginPath(); c.arc(x + w * 0.12, y + 0.2, h * (cool ? 0.56 : 0.68), 0, Math.PI * 2); c.fill();
        c.fillStyle = '#ffffff';
        c.beginPath(); c.arc(x + w * 0.24, y - h * 0.22, Math.max(0.6, h * 0.2), 0, Math.PI * 2); c.fill();
        // 위 눈꺼풀 라인 (진지한 눈빛 — 쿨한 캐릭터는 반쯤 덮음)
        c.strokeStyle = '#150f1e'; c.lineWidth = cool ? 1.9 : 2.1; c.lineCap = 'round';
        c.beginPath();
        if (cool) { c.moveTo(x - w / 2 - 0.5, y - h * 0.15); c.quadraticCurveTo(x, y - h * 0.7, x + w / 2 + 0.7, y - 0.4); }
        else { c.moveTo(x - w / 2 - 0.5, y - 0.1); c.quadraticCurveTo(x - 0.1, y - h - 0.7, x + w / 2 + 0.7, y - 0.6); }
        c.stroke();
      }

      function drawHead(c, p, look, f, hy, mood, shouting, grit) {
        // 목 (굵고 각진 목)
        c.fillStyle = look.skinSh;
        rr(c, -4, hy + 8, 11, 13, 3.5); c.fill();
        c.fillStyle = 'rgba(80,40,20,.25)'; c.beginPath(); c.ellipse(1.5, hy + 12, 6, 3, 0, 0, Math.PI * 2); c.fill();

        // 얼굴 (각진 턱선 · 광대가 살아있는 3/4 측면)
        c.beginPath();
        c.moveTo(-7.5, hy - 8);
        c.quadraticCurveTo(-11.5, hy - 1, -8.5, hy + 6);
        c.quadraticCurveTo(-5.5, hy + 11, 0.5, hy + 13.5);
        c.quadraticCurveTo(8, hy + 15, 11.8, hy + 9.6);
        c.quadraticCurveTo(15, hy + 5, 14, hy - 2);
        c.quadraticCurveTo(13.4, hy - 9, 6, hy - 12.5);
        c.quadraticCurveTo(-2, hy - 14.5, -7.5, hy - 8);
        c.closePath();
        var fg = c.createLinearGradient(-8, hy - 10, 12, hy + 12);
        fg.addColorStop(0, look.skin); fg.addColorStop(0.6, look.skin); fg.addColorStop(1, look.skinHi);
        c.fillStyle = fg; c.fill();
        c.strokeStyle = 'rgba(80,40,20,.6)'; c.lineWidth = 1.5; c.lineJoin = 'round'; c.stroke();

        // 볼 그늘 (뒤쪽 광대·턱 아래 입체감)
        c.fillStyle = 'rgba(120,60,30,.16)';
        c.beginPath();
        c.moveTo(-7.5, hy - 4); c.quadraticCurveTo(-5, hy + 7, 2, hy + 12.5);
        c.quadraticCurveTo(-1.5, hy + 8, -3.5, hy + 1); c.closePath(); c.fill();
        c.strokeStyle = 'rgba(110,55,25,.5)'; c.lineWidth = 1.4; c.lineCap = 'round';
        c.beginPath(); c.moveTo(3.5, hy + 4.5); c.quadraticCurveTo(6, hy + 7, 5.2, hy + 10); c.stroke(); // 볼 라인

        // 귀
        c.fillStyle = look.skin;
        c.beginPath(); c.ellipse(-6.2, hy + 1.2, 3.2, 4.6, -0.15, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(80,40,20,.55)'; c.lineWidth = 1.2;
        c.beginPath(); c.moveTo(-6.4, hy - 0.8); c.quadraticCurveTo(-8.2, hy + 1.2, -6.2, hy + 3.2); c.stroke();

        // 눈썹 (사나운 각도)
        var ey = hy - 1.2;
        c.strokeStyle = look.brow; c.lineCap = 'round';
        if (mood === 'cool') {
          c.lineWidth = 2.5;
          c.beginPath(); c.moveTo(4.8, ey - 2.6); c.lineTo(12.2, ey - 4.5); c.stroke();
          c.beginPath(); c.moveTo(3.4, ey - 2.9); c.lineTo(-2.2, ey - 4.4); c.stroke();
        } else if (mood === 'cocky') {
          c.lineWidth = 2.7;
          c.beginPath(); c.moveTo(4.8, ey - 3.4); c.lineTo(12.4, ey - 5.8); c.stroke();
          c.beginPath(); c.moveTo(3.4, ey - 2.4); c.lineTo(-2.2, ey - 3.4); c.stroke();
        } else {
          c.lineWidth = 2.9;
          c.beginPath(); c.moveTo(4.6, ey - 2.0); c.lineTo(12.4, ey - 5.4); c.stroke();
          c.beginPath(); c.moveTo(3.4, ey - 2.2); c.lineTo(-2.4, ey - 5.0); c.stroke();
        }

        // 두 눈 (원근감: 먼 쪽은 작게)
        drawEye(c, 8.4, ey + 0.4, 5.2, mood === 'cool' ? 2.45 : 2.9, look, mood === 'cool');
        drawEye(c, 1.4, ey + 0.3, 3.6, 2.3, look, mood === 'cool');

        // 코
        c.strokeStyle = 'rgba(90,45,20,.75)'; c.lineWidth = 1.5; c.lineCap = 'round'; c.lineJoin = 'round';
        c.beginPath(); c.moveTo(10.0, hy + 1.2); c.lineTo(11.6, hy + 4.4); c.lineTo(9.2, hy + 5.0); c.stroke();

        // 입 (상황별 표정)
        if (shouting) {
          c.fillStyle = '#5a1620';
          c.beginPath(); c.moveTo(4.6, hy + 7.4); c.quadraticCurveTo(8.5, hy + 6.6, 11.8, hy + 7.6);
          c.quadraticCurveTo(11.4, hy + 13.2, 7.6, hy + 13.0); c.quadraticCurveTo(4.8, hy + 12.2, 4.6, hy + 7.4); c.closePath(); c.fill();
          c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(5.4, hy + 7.6); c.lineTo(11.2, hy + 7.9); c.lineTo(10.8, hy + 9.0); c.lineTo(5.6, hy + 8.8); c.closePath(); c.fill();
          c.fillStyle = '#d0575e'; c.beginPath(); c.ellipse(8.2, hy + 11.4, 2.4, 1.4, 0, 0, Math.PI * 2); c.fill();
        } else if (grit) {
          c.fillStyle = '#ffffff';
          rr(c, 5.0, hy + 8.0, 6.4, 3.2, 1.4); c.fill();
          c.strokeStyle = '#3a1a18'; c.lineWidth = 1.3; c.stroke();
          c.beginPath(); c.moveTo(7.2, hy + 8.1); c.lineTo(7.2, hy + 11.1); c.stroke();
          c.beginPath(); c.moveTo(9.4, hy + 8.1); c.lineTo(9.4, hy + 11.1); c.stroke();
        } else if (mood === 'cocky') {
          c.strokeStyle = '#5a2a1c'; c.lineWidth = 1.8; c.lineCap = 'round';
          c.beginPath(); c.moveTo(5.2, hy + 9.6); c.quadraticCurveTo(8.4, hy + 11.2, 11.2, hy + 8.4); c.stroke();
        } else {
          c.strokeStyle = '#5a2a1c'; c.lineWidth = 1.9; c.lineCap = 'round';
          c.beginPath(); c.moveTo(5.4, hy + 9.6); c.quadraticCurveTo(8.2, hy + 8.8, 10.8, hy + 9.0); c.stroke();
        }

        // ── 머리카락 · 헤어밴드 ──
        drawHair(c, p, look, hy);
      }

      function drawHair(c, p, look, hy) {
        var style = look.style;
        var t = S.t;
        c.save();
        if (style === 'buzz') {
          // 빨간 반삭 + 짧게 선 리젠트 앞머리
          c.fillStyle = look.hair;
          c.beginPath();
          c.moveTo(-9, hy + 2.5);
          c.quadraticCurveTo(-14.5, hy - 5, -9, hy - 13.5);
          c.quadraticCurveTo(0, hy - 18.5, 10, hy - 13.5);
          c.quadraticCurveTo(15.5, hy - 10, 13.8, hy - 5.0);
          c.quadraticCurveTo(8, hy - 7.6, 2, hy - 6.6);
          c.quadraticCurveTo(-4, hy - 5.4, -9, hy + 2.5);
          c.closePath(); c.fill();
          // 짧게 삐죽 솟은 머리카락
          c.beginPath();
          c.moveTo(-5, hy - 13.5); c.lineTo(-3.2, hy - 18.6); c.lineTo(-0.4, hy - 14.4);
          c.lineTo(2.4, hy - 19.4); c.lineTo(4.6, hy - 14.4); c.lineTo(8.2, hy - 18.2); c.lineTo(9.6, hy - 13.2);
          c.lineTo(12.8, hy - 15.8); c.lineTo(12.6, hy - 11.2);
          c.closePath(); c.fill();
          // 앞머리 라인 짧은 가닥
          c.beginPath(); c.moveTo(13.8, hy - 5.0); c.lineTo(15.6, hy - 3.2); c.lineTo(12.4, hy - 4.0); c.closePath(); c.fill();
          c.beginPath(); c.moveTo(11.2, hy - 5.4); c.lineTo(12.6, hy - 2.6); c.lineTo(10.0, hy - 4.8); c.closePath(); c.fill();
          // 밝은 결
          c.strokeStyle = look.hairHi; c.globalAlpha = 0.8; c.lineWidth = 1.8; c.lineCap = 'round';
          c.beginPath(); c.moveTo(-4, hy - 9.6); c.quadraticCurveTo(2, hy - 12.6, 9.4, hy - 10.6); c.stroke();
          c.globalAlpha = 1;
          // 구렛나루
          c.fillStyle = look.hairSh;
          c.beginPath(); c.moveTo(-6.4, hy - 2); c.lineTo(-3.4, hy - 1.6); c.lineTo(-4.8, hy + 3.4); c.closePath(); c.fill();
        } else if (style === 'swoop') {
          // 흑발 쿨 헤어 — 옆으로 흘러내리는 앞머리 + 뒤통수 결
          c.fillStyle = look.hair;
          c.beginPath();
          c.moveTo(-9.5, hy + 5.5);
          c.quadraticCurveTo(-16.5, hy - 1.5, -14.6, hy - 10);
          c.quadraticCurveTo(-12.4, hy - 18.5, -3, hy - 20.5);
          c.quadraticCurveTo(8, hy - 22.5, 15.2, hy - 14);
          c.quadraticCurveTo(18.2, hy - 9.4, 17.2, hy - 5.2);
          c.quadraticCurveTo(13, hy - 8.4, 7.8, hy - 8.2);
          c.lineTo(8.6, hy - 2.2);                          // 한 가닥 앞머리
          c.lineTo(4.8, hy - 8.2);
          c.lineTo(2.2, hy - 3.4);                          // 이마 위 짧은 가닥
          c.lineTo(0.4, hy - 8.8);
          c.quadraticCurveTo(-3.4, hy - 7.6, -4.6, hy - 2.6);
          c.lineTo(-5.6, hy + 4.6);                         // 구렛나루
          c.closePath(); c.fill();
          // 뒤통수 삐침
          c.beginPath(); c.moveTo(-11.4, hy - 8.4); c.lineTo(-18.2, hy - 3.6); c.lineTo(-12.2, hy - 1.6); c.closePath(); c.fill();
          c.beginPath(); c.moveTo(-12.6, hy - 2.4); c.lineTo(-17.4, hy + 1.8); c.lineTo(-11, hy + 1.8); c.closePath(); c.fill();
          // 쿨한 푸른빛 하이라이트
          c.strokeStyle = look.hairHi; c.globalAlpha = 0.85; c.lineWidth = 2.2; c.lineCap = 'round';
          c.beginPath(); c.moveTo(-0.5, hy - 16.6); c.quadraticCurveTo(6, hy - 18.6, 12.8, hy - 13.4); c.stroke();
          c.lineWidth = 1.5;
          c.beginPath(); c.moveTo(9.4, hy - 10.6); c.quadraticCurveTo(12.6, hy - 8.8, 14.6, hy - 6.2); c.stroke();
          c.globalAlpha = 1;
        } else if (style === 'spike') {
          // 갈색 스파이크 + 검은 헤어밴드
          c.fillStyle = look.hair;
          c.beginPath();
          c.moveTo(-9.4, hy + 3.4);
          c.quadraticCurveTo(-14.6, hy - 4, -12.2, hy - 11);
          c.lineTo(-13.6, hy - 17.6); c.lineTo(-8.8, hy - 13.4);
          c.lineTo(-6.6, hy - 21.8); c.lineTo(-2.8, hy - 14.6);
          c.lineTo(1.2, hy - 22.6); c.lineTo(4.4, hy - 14.8);
          c.lineTo(8.8, hy - 20.4); c.lineTo(10.2, hy - 12.6);
          c.quadraticCurveTo(14.8, hy - 9.4, 13.8, hy - 4.4);
          c.quadraticCurveTo(6, hy - 6.6, 0, hy - 5.6);
          c.quadraticCurveTo(-4.4, hy - 4.6, -9.4, hy + 3.4);
          c.closePath(); c.fill();
          c.strokeStyle = look.hairHi; c.globalAlpha = 0.6; c.lineWidth = 1.6; c.lineCap = 'round';
          c.beginPath(); c.moveTo(-2.4, hy - 12.8); c.lineTo(0.8, hy - 18.4); c.stroke();
          c.beginPath(); c.moveTo(4.2, hy - 12.8); c.lineTo(5.8, hy - 17.4); c.stroke();
          c.globalAlpha = 1;
          drawHeadband(c, p, look, hy, t);
        } else if (style === 'flat') {
          // 금발 플랫탑 + 빨간 헤어밴드
          c.fillStyle = look.hair;
          c.beginPath();
          c.moveTo(-10, hy - 1.6);
          c.quadraticCurveTo(-13.4, hy - 9, -9.4, hy - 13.4);
          c.lineTo(-9.2, hy - 20.6); c.lineTo(-5.2, hy - 18.8);
          c.lineTo(-4.2, hy - 22.6); c.lineTo(0, hy - 19.6);
          c.lineTo(2.4, hy - 23.2); c.lineTo(5.8, hy - 19.6);
          c.lineTo(8.6, hy - 21.8); c.lineTo(10.8, hy - 14.4);
          c.quadraticCurveTo(14.4, hy - 10.6, 13.4, hy - 4.6);
          c.quadraticCurveTo(7.4, hy - 7.4, 1.4, hy - 6.6);
          c.quadraticCurveTo(-4.4, hy - 5.6, -10, hy - 1.6);
          c.closePath(); c.fill();
          // 옆머리 짧게
          c.beginPath(); c.moveTo(-9.4, hy - 3); c.lineTo(-12.4, hy + 2.4); c.lineTo(-8.2, hy + 1.4); c.closePath(); c.fill();
          c.strokeStyle = look.hairHi; c.globalAlpha = 0.75; c.lineWidth = 1.7; c.lineCap = 'round';
          c.beginPath(); c.moveTo(-4.4, hy - 14.6); c.lineTo(6.4, hy - 15.2); c.stroke();
          c.globalAlpha = 1;
          drawHeadband(c, p, look, hy, t);
          // 턱 끝 짧은 수염
          c.fillStyle = look.hairSh;
          c.beginPath(); c.moveTo(7.2, hy + 12.6); c.lineTo(10.4, hy + 11.2); c.lineTo(8.4, hy + 15.4); c.closePath(); c.fill();
        }
        c.restore();
      }

      function drawHeadband(c, p, look, hy, t) {
        if (!look.band) return;
        // 이마를 두른 헤어밴드
        c.save();
        c.strokeStyle = look.band; c.lineWidth = 4.4; c.lineCap = 'round';
        c.beginPath(); c.moveTo(-11.4, hy - 8.4); c.quadraticCurveTo(1, hy - 11.2, 14.2, hy - 8.0); c.stroke();
        c.strokeStyle = look.bandHi; c.lineWidth = 1.5; c.globalAlpha = 0.9;
        c.beginPath(); c.moveTo(-9.4, hy - 8.7); c.quadraticCurveTo(1, hy - 10.8, 12.2, hy - 8.2); c.stroke();
        c.globalAlpha = 1;
        if (look.bandTails) {
          // 뒤로 나부끼는 헤어밴드 꼬리
          var w1 = Math.sin(t * 9 + p.idx * 1.7) * 3.4;
          var w2 = Math.sin(t * 9 + p.idx * 1.7 + 1.1) * 4.2;
          c.strokeStyle = look.band; c.lineWidth = 3.2;
          c.beginPath(); c.moveTo(-11.2, hy - 8.4); c.quadraticCurveTo(-18, hy - 6.8 + w1, -25.5, hy - 3.4 + w2); c.stroke();
          c.beginPath(); c.moveTo(-11.2, hy - 7.6); c.quadraticCurveTo(-16.5, hy - 3.6 + w2 * 0.7, -22.5, hy + 0.8 + w1); c.stroke();
        }
        c.restore();
      }

      function drawPlayer(c, p) {
        var pz = p.z || 0, psz = scaleAt(pz), pfy = floorY(pz);
        var feetY = pfy - p.airY;
        var f = p.facing || 1;
        var look = lookOf(p);
        var isBlue = p.team === 'blue';
        var teamCol = isBlue ? '#3f78ff' : '#ff4a5c';

        // 바닥 그림자 (깊이에 맞는 위치·크기)
        var sc = clamp(1 - p.airY / 300, 0.3, 1);
        c.save();
        c.globalAlpha = 0.32 * sc;
        c.fillStyle = '#3a1d06';
        c.beginPath(); c.ellipse(p.x, pfy + 9 * psz, (30 + p.airY * 0.035) * sc * psz, 8 * sc * psz, 0, 0, Math.PI * 2); c.fill();
        c.restore();

        // 대시 스피드 라인 (지면)
        if (p.dashT > 0) {
          c.save();
          c.strokeStyle = 'rgba(255,240,170,.85)'; c.lineCap = 'round';
          for (var di = 0; di < 4; di++) {
            var dy = feetY - 20 - di * 15;
            var dx0 = p.x - f * (24 + di * 5 + ((S.t * 320) % 12));
            c.lineWidth = 2.8 - di * 0.4; c.globalAlpha = 0.82 - di * 0.17;
            c.beginPath(); c.moveTo(dx0, dy); c.lineTo(dx0 - f * (20 + di * 8), dy); c.stroke();
          }
          c.restore();
        }

        c.save();
        c.translate(p.x, feetY);
        var spinScale = 1;
        if (p.dashT > 0) spinScale = Math.abs(Math.cos(p.spin)) * 0.68 + 0.32;
        c.scale(f * spinScale * psz, psz);            // 깊이(z)에 따른 원근 크기

        var run = Math.abs(p.vx) > 20 && p.onGround && !p.charging;
        var air = !p.onGround && p.dunkT <= 0;
        var dunking = p.dunkT > 0;
        var chargingNow = !!p.charging;
        var faking = p.fakeT > 0;
        var jpWind = p.jumpPassT > 0;
        var holding = (ball.mode === 'held' && ball.owner === p);
        var bob = dunking ? 0 : (run ? Math.abs(Math.sin(p.anim)) * 3 : (chargingNow || faking ? 5 : Math.sin(S.t * 2.2 + p.idx * 1.7) * 1.2));
        var bodyDy = bob;
        var hipY = -52 + bodyDy;
        var shY = -94 + bodyDy;
        var hy = -116 + bodyDy;
        var sw = run ? Math.sin(p.anim) : 0;
        var sw2 = run ? Math.sin(p.anim + Math.PI) : 0;

        // ── 다리 포즈 (관절 각도) ──
        var nk = { kx: 7, ky: -24, fx: 4, fy: -3 };
        var fk = { kx: -4, ky: -24, fx: -7, fy: -3 };
        if (dunking) {
          var dtk = clamp(p.dunkT / p.dunkDur, 0, 1);
          nk = { kx: 19, ky: -34, fx: 15, fy: -19 - Math.sin(dtk * Math.PI) * 4 };
          fk = { kx: -8, ky: -30, fx: -21, fy: -13 };
        } else if (air) {
          if (p.jumpKind === 'block' || p.jumpKind === 'rebound') {
            nk = { kx: 9, ky: -26, fx: 5, fy: -9 };
            fk = { kx: -6, ky: -25, fx: -12, fy: -7 };
          } else if (p.jumpKind === 'pass') {
            nk = { kx: 15, ky: -32, fx: 17, fy: -15 };
            fk = { kx: -9, ky: -30, fx: -15, fy: -17 };
          } else {
            nk = { kx: 13, ky: -30, fx: 11, fy: -12 };
            fk = { kx: -3, ky: -27, fx: -9, fy: -4 };
          }
        } else if (chargingNow || faking) {
          nk = { kx: 13, ky: -21, fx: 9, fy: -3 };
          fk = { kx: -3, ky: -21, fx: -9, fy: -3 };
        } else if (p.stealT > 0) {
          nk = { kx: 15, ky: -22, fx: 17, fy: -3 };
          fk = { kx: -4, ky: -22, fx: -9, fy: -3 };
        } else if (run) {
          var liftN = Math.max(0, Math.cos(p.anim)), liftF = Math.max(0, Math.cos(p.anim + Math.PI));
          nk = { kx: 5 + sw * 9 + liftN * 5, ky: -24 - liftN * 3, fx: 3 + sw * 18, fy: -3 - liftN * 12 };
          fk = { kx: -1 + sw2 * 9 + liftF * 5, ky: -24 - liftF * 3, fx: -3 + sw2 * 18, fy: -3 - liftF * 12 };
        }

        // ── 팔 포즈 ──
        var nSh = { x: 7, y: shY + 4 };
        var fSh = { x: -10, y: shY + 4 };
        var nArm = { ex: 11, ey: shY + 15, hx: 14, hy: shY + 29 };
        var fArm = { ex: -8, ey: shY + 15, hx: -12, hy: shY + 28 };
        var inboundHold = !!(S.inbound && !S.inbound.thrown && S.inbound.passer === p);
        var highHold = holding && (chargingNow || faking || jpWind || dunking || inboundHold || !p.onGround);
        var bhx = (ball.x - p.x) * f / ((spinScale || 1) * psz);
        var bhy = (ball.y - feetY) / psz + 2;
        if (highHold) {
          // 머리 위로 공을 든 자세 (점프슛·차지·페이크·덩크·점프 패스 준비)
          nArm = { ex: 18, ey: shY - 13, hx: bhx, hy: bhy };
          fArm = { ex: -2, ey: shY - 14, hx: bhx - 5, hy: bhy + 2 };
        } else if (holding) {
          // 드리블: 손은 공 위에서 리듬 타며 바닥을 친다
          nArm = { ex: 15, ey: shY + 18, hx: bhx, hy: Math.min(bhy - 9, shY + 30) };
          fArm = { ex: -9 - sw * 5, ey: shY + 15, hx: -15 - sw * 11, hy: shY + 25 - Math.abs(sw) * 4 };
        } else if (dunking) {
          nArm = { ex: 14, ey: shY - 22, hx: 19, hy: shY - 46 };
          fArm = { ex: -12, ey: shY + 10, hx: -22, hy: shY + 20 };
        } else if (air && (p.jumpKind === 'block' || p.jumpKind === 'rebound')) {
          nArm = { ex: 15, ey: shY - 25, hx: 11, hy: shY - 57 };
          fArm = { ex: -4, ey: shY - 25, hx: -8, hy: shY - 55 };
        } else if (air && p.jumpKind === 'pass') {
          // 공중 패스 팔로스루 — 앞으로 뻗은 두 팔
          nArm = { ex: 18, ey: shY + 8, hx: 31, hy: shY + 2 };
          fArm = { ex: 5, ey: shY + 11, hx: 18, hy: shY + 8 };
        } else if (air && (p.jumpKind === 'shot' || p.jumpKind === 'shotjump')) {
          nArm = { ex: 16, ey: shY - 22, hx: 16, hy: shY - 51 };
          fArm = { ex: 2, ey: shY - 20, hx: 8, hy: shY - 47 };
        } else if (p.stealT > 0) {
          nArm = { ex: 21, ey: shY + 12, hx: 38, hy: shY + 15 };
          fArm = { ex: -2, ey: shY + 14, hx: 8, hy: shY + 18 };
        } else if (!holding && p === S.ctrl && ball.mode === 'held' && ball.owner && ball.owner.team !== p.team) {
          // 수비 스탠스(내가 조종하는 수비수): 양팔을 벌려 길을 막는다
          nArm = { ex: 15, ey: shY + 13, hx: 22, hy: shY + 23 };
          fArm = { ex: -13, ey: shY + 13, hx: -20, hy: shY + 23 };
        } else if (run) {
          nArm = { ex: 8 + sw2 * 6, ey: shY + 15, hx: 10 + sw2 * 16, hy: shY + 28 - Math.abs(sw2) * 5 };
          fArm = { ex: -8 + sw * 6, ey: shY + 15, hx: -12 + sw * 16, hy: shY + 27 - Math.abs(sw) * 5 };
        }

        // 멀리 있는 팔 (몸통 뒤)
        drawArmLimb(c, fSh.x, fSh.y, fArm.ex, fArm.ey, fArm.hx, fArm.hy, look, true, true);
        // 다리 (먼 쪽 → 가까운 쪽)
        drawLegLimb(c, -4, hipY + 3, fk.kx, fk.ky, fk.fx, fk.fy, look, true);
        drawLegLimb(c, 3, hipY + 3, nk.kx, nk.ky, nk.fx, nk.fy, look, false);
        // 반바지 · 유니폼
        drawShorts(c, look, hipY);
        drawJersey(c, p, look, f, shY, hipY);

        // 머리 · 표정
        var shouting = dunking || jpWind || (air && (p.jumpKind === 'pass' || p.jumpKind === 'rebound'));
        var grit = chargingNow || p.stealT > 0 || p.dashT > 0 || faking;
        drawHead(c, p, look, f, hy, look.mood, shouting, grit);

        // 가까운 팔 (맨 앞)
        drawArmLimb(c, nSh.x, nSh.y, nArm.ex, nArm.ey, nArm.hx, nArm.hy, look, false, true);

        // 차지 집중 링
        if (chargingNow || faking) {
          var cr = 24 + ((p.charge || 0) * 15);
          c.strokeStyle = 'rgba(255,226,122,' + (0.45 + 0.25 * Math.sin(S.t * 14)).toFixed(3) + ')';
          c.lineWidth = 2.2;
          c.beginPath(); c.ellipse(0, 1, cr, cr * 0.3, 0, 0, Math.PI * 2); c.stroke();
        }

        // 땀방울 (대시 · 덩크 · 점프 패스 · 고차지 · 리바운드)
        if (p.dashT > 0 || dunking || jpWind || p.jumpKind === 'rebound' || (chargingNow && p.charge > 0.55)) {
          for (var sidx = 0; sidx < 3; sidx++) {
            var ph = (S.t * 2.4 + sidx * 0.37 + p.idx * 0.21) % 1;
            var sdx = -16 - ph * 26 + sidx * 9 - p.idx * 3;
            var sdy = hy - 10 - Math.sin(ph * Math.PI) * 14 + sidx * 7 + ph * 24;
            c.fillStyle = 'rgba(200,245,255,' + (0.9 * (1 - ph)).toFixed(3) + ')';
            c.beginPath(); c.ellipse(sdx, sdy, 2.1, 3.5, -0.5 + sidx * 0.4, 0, Math.PI * 2); c.fill();
          }
        }
        c.restore();
      }

      /* 모션 잔상 실루엣 */
      function drawGhost(c, teamCol, g) {
        var a = clamp(g.life / g.max, 0, 1) * 0.30;
        var gs = scaleAt(g.z || 0);
        c.save();
        c.globalAlpha = a;
        c.translate(g.x, floorY(g.z || 0) - g.airY);
        c.scale((g.facing || 1) * gs, gs);
        c.fillStyle = teamCol;
        rr(c, -18, -104, 36, 52, 12); c.fill();
        c.beginPath(); c.arc(3, -120, 15, 0, Math.PI * 2); c.fill();
        c.strokeStyle = teamCol; c.lineWidth = 12; c.lineCap = 'round';
        c.beginPath(); c.moveTo(-4, -54); c.lineTo(-8, -24); c.lineTo(-5, -2); c.stroke();
        c.beginPath(); c.moveTo(4, -54); c.lineTo(9, -26); c.lineTo(g.armUp ? 15 : 4, g.armUp ? -14 : -2); c.stroke();
        if (g.armUp) {
          c.beginPath(); c.moveTo(8, -94); c.lineTo(13, -124); c.lineTo(12, -146); c.stroke();
        } else {
          c.beginPath(); c.moveTo(8, -94); c.lineTo(14, -72); c.lineTo(14, -58); c.stroke();
        }
        c.restore();
      }

      /* ── 그리기: 공 ────────────────────────────────────────── */
      function drawBall(c) {
        var x = ball.x, y = ball.y;
        var bz = ball.z || 0, bsz = scaleAt(bz), bfy = floorY(bz);
        var hgt = clamp((bfy - BALL_R - y) / 380, 0, 1);
        c.save();
        c.globalAlpha = 0.32 * (1 - hgt * 0.7);
        c.fillStyle = '#3a1d06';
        c.beginPath(); c.ellipse(x, bfy + 8 * bsz, BALL_R * (1.25 - hgt * 0.5) * bsz, BALL_R * 0.42 * bsz, 0, 0, Math.PI * 2); c.fill();
        c.restore();
        c.save();
        c.translate(x, y);
        c.rotate(ball.spin);
        c.scale(bsz, bsz);
        var g = c.createRadialGradient(-BALL_R * 0.35, -BALL_R * 0.4, BALL_R * 0.15, 0, 0, BALL_R * 1.1);
        g.addColorStop(0, '#ffd694'); g.addColorStop(0.45, '#ff9436'); g.addColorStop(1, '#c05610');
        c.beginPath(); c.arc(0, 0, BALL_R, 0, Math.PI * 2); c.fillStyle = g; c.fill();
        c.strokeStyle = 'rgba(70,26,4,.85)'; c.lineWidth = 1.8;
        c.beginPath(); c.arc(0, 0, BALL_R - 0.9, 0, Math.PI * 2); c.stroke();
        c.beginPath(); c.moveTo(-BALL_R, 0); c.lineTo(BALL_R, 0); c.stroke();
        c.beginPath(); c.moveTo(0, -BALL_R); c.lineTo(0, BALL_R); c.stroke();
        c.beginPath(); c.ellipse(0, 0, BALL_R * 0.52, BALL_R, 0, 0, Math.PI * 2); c.stroke();
        c.beginPath(); c.ellipse(0, 0, BALL_R, BALL_R * 0.52, 0, 0, Math.PI * 2); c.stroke();
        c.beginPath(); c.arc(-BALL_R * 0.34, -BALL_R * 0.4, BALL_R * 0.2, 0, Math.PI * 2); c.fillStyle = 'rgba(255,255,255,.6)'; c.fill();
        c.restore();
      }

      /* ── 그리기: 게이지 · 포물선 미리보기 ─────────────────── */
      function drawGauge(c, p) {
        var hoop = p.team === 'blue' ? HOOP_R : HOOP_L;
        var fy = floorY(p.z);
        var gx = p.x, gy = fy - p.airY - 204;
        var w = 176, h = 24;
        var x0 = clamp(gx - w / 2, 12, W - w - 12), y0 = gy;
        var cx = x0 + w / 2;
        var maxC = OVER_CHARGE;
        var inGreen = S.charge >= GREEN_LO && S.charge <= GREEN_HI;
        var over = S.charge > GREEN_HI;
        var soon = !inGreen && !over && S.charge >= GREEN_LO - 0.1;
        var pulse = 0.5 + 0.5 * Math.sin(S.t * 18);

        // 바깥 프레임 — 크고 굵게, 스윗스팟에 들어오면 초록빛으로 번쩍
        c.save();
        c.shadowColor = inGreen ? 'rgba(92,255,157,' + (0.75 + 0.25 * pulse).toFixed(3) + ')' : 'rgba(0,0,0,.55)';
        c.shadowBlur = inGreen ? 22 : 8;
        rr(c, x0 - 7, y0 - 7, w + 14, h + 14, 13);
        c.fillStyle = 'rgba(6,10,30,.94)';
        c.fill();
        c.restore();
        c.save();
        c.lineWidth = inGreen ? 4.5 : 3;
        c.strokeStyle = inGreen ? 'rgba(170,255,205,' + (0.85 + 0.15 * pulse).toFixed(3) + ')' : 'rgba(255,255,255,.6)';
        rr(c, x0 - 7, y0 - 7, w + 14, h + 14, 13);
        c.stroke();
        c.restore();

        // 구간 색 — 페이크 / 2점 / 3점 / 초록 스윗스팟 / 과충전
        var zones = [[0, FAKE_MIN, '#4a5378'], [FAKE_MIN, 0.55, '#ff9f43'], [0.55, GREEN_LO, '#ffd23d'], [GREEN_LO, GREEN_HI, '#2fe07a'], [GREEN_HI, maxC, '#ff5c7a']];
        for (var i = 0; i < zones.length; i++) {
          var z = zones[i];
          var zx = x0 + w * z[0] / maxC, zw = w * (z[1] - z[0]) / maxC;
          rr(c, zx + 1.5, y0 + 1.5, Math.max(1, zw - 3), h - 3, 4); c.fillStyle = z[2]; c.globalAlpha = 0.95; c.fill(); c.globalAlpha = 1;
        }

        // 초록 스윗스팟 — 빛나는 밴드 + 흰 테두리
        var gx0 = x0 + w * GREEN_LO / maxC, gw = w * (GREEN_HI - GREEN_LO) / maxC;
        c.save();
        c.shadowColor = '#5cff9d'; c.shadowBlur = inGreen ? 26 : 14;
        c.fillStyle = 'rgba(190,255,215,' + (inGreen ? (0.35 + 0.55 * pulse) : 0.22).toFixed(3) + ')';
        rr(c, gx0 - 2, y0 - 3, gw + 4, h + 6, 5); c.fill();
        c.strokeStyle = inGreen ? '#ffffff' : 'rgba(255,255,255,.9)';
        c.lineWidth = inGreen ? 3.4 : 2.6;
        rr(c, gx0 - 2, y0 - 3, gw + 4, h + 6, 5); c.stroke();
        c.restore();
        // 스윗스팟을 가리키는 화살표
        var gcx = gx0 + gw / 2;
        var ay = y0 - 12 - (inGreen ? Math.sin(S.t * 22) * 1.5 : 0);
        c.fillStyle = inGreen ? '#c9ffdd' : '#7dffa8';
        c.strokeStyle = 'rgba(4,26,14,.9)'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(gcx - 8, ay - 9); c.lineTo(gcx + 8, ay - 9); c.lineTo(gcx, ay); c.closePath();
        c.stroke(); c.fill();

        // 굵은 니들(마커)
        var cw = clamp(S.charge / maxC, 0, 1);
        var nx = x0 + w * cw;
        c.save();
        c.shadowColor = inGreen ? '#fff59a' : 'rgba(0,0,0,.7)';
        c.shadowBlur = inGreen ? 14 : 5;
        c.fillStyle = inGreen ? '#fffbd0' : '#ffffff';
        c.strokeStyle = 'rgba(6,10,30,.9)'; c.lineWidth = 2;
        rr(c, nx - 3.2, y0 - 9, 6.4, h + 18, 3); c.fill(); c.stroke();
        c.beginPath(); c.moveTo(nx - 10, y0 - 22); c.lineTo(nx + 10, y0 - 22); c.lineTo(nx, y0 - 9); c.closePath();
        c.fill(); c.stroke();
        c.restore();

        // 안내 문구 — 스윗스팟일 때 큼직하게 '지금!'
        c.textAlign = 'center'; c.textBaseline = 'alphabetic';
        c.lineJoin = 'round';
        if (inGreen) {
          var big = '지금! Space 놓기!';
          var tcx = clamp(cx, 130, W - 130);
          c.font = '900 26px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
          c.lineWidth = 7; c.strokeStyle = 'rgba(4,30,16,.95)';
          c.strokeText(big, tcx, y0 - 34);
          c.save();
          c.shadowColor = '#5cff9d'; c.shadowBlur = 16;
          c.fillStyle = pulse > 0.5 ? '#eafff2' : '#8dffb6';
          c.fillText(big, tcx, y0 - 34);
          c.restore();
        } else {
          var label = over ? '과충전! 빨리 놓기' : (soon ? '곧 그린존! 준비…' : '초록 구간에서 놓기');
          var tcx2 = clamp(cx, 100, W - 100);
          c.font = '900 16px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
          c.lineWidth = 5; c.strokeStyle = 'rgba(6,10,30,.9)';
          c.strokeText(label, tcx2, y0 - 34);
          c.fillStyle = over ? '#ff7f96' : (soon ? '#fff08a' : '#ffe27a');
          c.fillText(label, tcx2, y0 - 34);
        }
        // 공중 점프 패스 안내
        c.font = '900 12px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
        c.lineWidth = 4; c.strokeStyle = 'rgba(6,10,30,.88)';
        c.strokeText('E = ⚡ 점프 패스!', cx, y0 + h + 18);
        c.fillStyle = '#ffd27a';
        c.fillText('E = ⚡ 점프 패스!', cx, y0 + h + 18);

        // 포물선 미리보기 — 게이지가 차오르는 만큼 골대 쪽으로 자란다
        var hx = p.x + p.facing * 12, hy = fy - p.airY - HOLD_H;
        var dist = hoopDist(p, hoop);
        var T = 0.62 + dist / 1300;
        var tx = hoop.rimX, ty = hoop.rimY;
        var vx = (tx - hx) / T;
        var vy = (ty - hy - 0.5 * G * T * T) / T;
        var kMax = clamp(cw / 1.0, 0.1, 1);
        var steps = 26;
        for (var s = 1; s <= steps; s++) {
          var k = s / steps;
          if (k > kMax) break;
          var t = T * k;
          var px = hx + vx * t, py = hy + vy * t + 0.5 * G * t * t;
          c.beginPath(); c.arc(px, py, inGreen ? 3.6 : 2.6, 0, Math.PI * 2);
          c.fillStyle = inGreen ? 'rgba(125,255,168,.95)' : 'rgba(255,255,255,.62)';
          c.fill();
        }
        if (inGreen) {
          c.strokeStyle = 'rgba(125,255,168,.95)'; c.lineWidth = 3;
          c.beginPath(); c.arc(hoop.rimX, hoop.rimY, 18, 0, Math.PI * 2); c.stroke();
        }
      }

      function drawKeyBadge(c, x, y, key, label, accent) {
        c.save();
        c.font = '900 12.5px system-ui, -apple-system, sans-serif';
        var kw = Math.max(19, Math.ceil(c.measureText(key).width) + 11);
        c.font = '900 12px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
        var tw = c.measureText(label).width;
        var gap = 5, padX = 6, h = 22;
        var total = kw + gap + tw + padX * 2;
        var bx = clamp(x - total / 2, 6, W - total - 6);
        var by = y;
        rr(c, bx, by, total, h, 8); c.fillStyle = 'rgba(8,12,36,.88)'; c.fill();
        c.strokeStyle = accent; c.lineWidth = 2; c.stroke();
        rr(c, bx + padX, by + 3, kw, h - 6, 5); c.fillStyle = accent; c.fill();
        c.fillStyle = '#101538'; c.font = '900 12.5px system-ui, -apple-system, sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(key, bx + padX + kw / 2, by + h / 2 + 0.6);
        c.fillStyle = '#ffffff'; c.font = '900 12px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
        c.textAlign = 'left';
        c.fillText(label, bx + padX + kw + gap, by + h / 2 + 0.6);
        c.restore();
      }

      function drawIndicators(c) {
        if (S.phase !== 'play') return;
        var p = S.ctrl;
        if (!p) return;
        c.save();
        var rs = clamp(1 - p.airY / 420, 0.4, 1);
        var pfyI = floorY(p.z), pszI = scaleAt(p.z);
        c.strokeStyle = '#ffe27a'; c.lineWidth = 3.2; c.globalAlpha = 0.9;
        c.setLineDash([8, 7]); c.lineDashOffset = -S.t * 26;
        c.beginPath(); c.ellipse(p.x, pfyI + 8 * pszI, 32 * rs * pszI, 9 * rs * pszI, 0, 0, Math.PI * 2); c.stroke();
        c.restore();
        // 인바운드 중: 인바운더·리시버 안내
        if (S.inbound) {
          var ib = S.inbound;
          if (!ib.thrown) {
            drawKeyBadge(c, ib.passer.x, floorY(ib.passer.z) + 19, '🏀', '인바운드', '#ffe27a');
            drawKeyBadge(c, ib.receiver.x, floorY(ib.receiver.z) + 19, '✋', '패스 받기', '#7df3ff');
          }
          return;
        }
        // 공을 가진 선수(또는 수비 중 내 선수) 발밑에 E 키 안내
        var heldBlue = (ball.mode === 'held' && ball.owner && ball.owner.team === 'blue');
        if (heldBlue) {
          var bh = ball.owner;
          var putReady = bh.putbackT > 0 && bh.dunkT <= 0 && hoopDist(bh, HOOP_R) <= LONG_DUNK_RANGE;
          var jpReady = (S.charging && S.chargeHold) || (!bh.onGround && bh.dunkT <= 0 && bh.jumpKind !== 'rebound');
          if (putReady) drawKeyBadge(c, bh.x, floorY(bh.z) + 19, 'Space', '🔥 리바운드 덩크!', '#ffb347');
          else drawKeyBadge(c, bh.x, floorY(bh.z) + 19, 'E', jpReady ? '⚡ 점프 패스!' : '패스', jpReady ? '#ffb84d' : '#ffe27a');
        } else if (ball.mode === 'held' && ball.owner && ball.owner.team === 'red') {
          drawKeyBadge(c, p.x, floorY(p.z) + 19, 'E', '스틸', '#7df3ff');
        } else if (canReboundNow()) {
          var rb = nearestBlue(ball.x, ball.z);
          drawKeyBadge(c, rb.x, floorY(rb.z) + 19, 'R', '리바운드!', '#ffe27a');
        }
        // 점프 패스로 노마크 찬스가 열린 선수 표시
        for (var bi = 0; bi < blue.length; bi++) {
          var bp = blue[bi];
          if (bp.openT > 0) {
            var pulse = 0.5 + 0.5 * Math.sin(S.t * 13);
            c.save();
            c.strokeStyle = 'rgba(125,255,168,' + (0.55 + 0.4 * pulse).toFixed(3) + ')';
            c.lineWidth = 3.4; c.setLineDash([6, 5]); c.lineDashOffset = S.t * 30;
            var bps = scaleAt(bp.z), bpf = floorY(bp.z);
            c.beginPath(); c.ellipse(bp.x, bpf + 8 * bps, (35 + pulse * 5) * bps, (10 + pulse * 2) * bps, 0, 0, Math.PI * 2); c.stroke();
            c.setLineDash([]);
            var oy = bpf - bp.airY - 168 + Math.sin(S.t * 8) * 2;
            var ox = Math.min(W - 62, Math.max(62, bp.x));
            c.font = '900 13px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
            c.textAlign = 'center'; c.textBaseline = 'alphabetic';
            c.lineWidth = 4.5; c.strokeStyle = 'rgba(5,26,16,.92)';
            c.strokeText('✦ 노마크 찬스!', ox, oy);
            c.fillStyle = '#9dffbe'; c.fillText('✦ 노마크 찬스!', ox, oy);
            c.restore();
          }
        }
        var chargingNow = S.charging && S.chargeHold && ball.owner === p;
        if (!chargingNow) {
          var cy = floorY(p.z) - p.airY - 156 + Math.sin(S.t * 6) * 3;
          c.fillStyle = '#ffe27a'; c.strokeStyle = '#1c2258'; c.lineWidth = 2.5;
          c.beginPath(); c.moveTo(p.x - 9, cy); c.lineTo(p.x + 9, cy); c.lineTo(p.x, cy + 11); c.closePath(); c.fill(); c.stroke();
        }
        if (ball.mode === 'held' && ball.owner === p && !chargingNow && p.dunkT <= 0 && p.onGround &&
            inLongDunkRange(p) && S.introT <= 0 && S.celebrate <= 0) {
          var nearD = hoopDist(p, HOOP_R) <= DUNK_RANGE;
          var slamTxt = nearD ? 'SLAM DUNK! Space' : '🔥 LONG DUNK! Space';
          var dy = floorY(p.z) - p.airY - 174 + Math.sin(S.t * 9) * 3;
          c.font = '900 15px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
          c.textAlign = 'center'; c.textBaseline = 'alphabetic';
          c.lineWidth = 5; c.strokeStyle = 'rgba(8,12,36,.9)';
          c.strokeText(slamTxt, Math.min(W - 118, Math.max(118, p.x)), dy);
          c.fillStyle = nearD ? '#ffe27a' : '#ffb347';
          c.fillText(slamTxt, Math.min(W - 118, Math.max(118, p.x)), dy);
        }
        if (chargingNow) drawGauge(c, p);
      }

      function drawFx(c) {
        var i;
        for (i = 0; i < S.confetti.length; i++) {
          var p = S.confetti[i];
          c.save();
          c.translate(p.x, p.y); c.rotate(p.rot);
          c.globalAlpha = clamp(p.life * 2, 0, 1);
          c.fillStyle = p.col; c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          c.restore();
        }
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '900 22px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
        for (i = 0; i < S.pops.length; i++) {
          var q = S.pops[i];
          var a = clamp(q.life / q.max, 0, 1);
          c.save();
          c.globalAlpha = a;
          c.lineWidth = 5; c.strokeStyle = 'rgba(8,12,36,.85)';
          c.strokeText(q.text, q.x, q.y);
          c.fillStyle = q.color;
          c.fillText(q.text, q.x, q.y);
          c.restore();
        }
      }

      /* ── 그리기: 전체 ──────────────────────────────────────── */
      function draw() {
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
        ctx.clearRect(0, 0, W, H);
        var shx = 0, shy = 0;
        if (S.shake > 0.2) { shx = (Math.random() * 2 - 1) * S.shake; shy = (Math.random() * 2 - 1) * S.shake * 0.7; }
        ctx.save();
        ctx.translate(shx, shy);
        ctx.drawImage(bgCanvas, 0, 0, W, H);
        drawHoop(ctx, HOOP_L);
        drawHoop(ctx, HOOP_R);
        // 그리는 순서: 위(먼 쪽 z=-1) → 아래(가까운 쪽 z=+1), 같은 깊이면 컨트롤 선수를 위로
        var order = all.slice().sort(function (a, b) {
          var dz = (a.z || 0) - (b.z || 0);
          if (Math.abs(dz) > 0.001) return dz;
          return (a === S.ctrl ? 1 : 0) - (b === S.ctrl ? 1 : 0);
        });
        for (var i = 0; i < order.length; i++) {
          var gp = order[i], gcol = gp.team === 'blue' ? '#5b92ff' : '#ff5c6e';
          for (var gk = 0; gk < gp.ghosts.length; gk++) drawGhost(ctx, gcol, gp.ghosts[gk]);
        }
        for (i = 0; i < order.length; i++) drawPlayer(ctx, order[i]);
        drawBall(ctx);
        drawIndicators(ctx);
        drawFx(ctx);
        ctx.restore();
      }

      /* ── 입력 이벤트 ───────────────────────────────────────── */
      function onKeyDown(e) {
        if (Arcade.isPaused && Arcade.isPaused()) return;
        var k = e.key;
        if (k === 'ArrowLeft' || k === 'a' || k === 'A') { input.left = true; e.preventDefault(); }
        else if (k === 'ArrowRight' || k === 'd' || k === 'D') { input.right = true; e.preventDefault(); }
        else if (k === 'ArrowUp' || k === 'w' || k === 'W') { input.up = true; e.preventDefault(); }
        else if (k === 'ArrowDown' || k === 's' || k === 'S') { input.down = true; e.preventDefault(); }
        else if (k === ' ' || k === 'Spacebar') { e.preventDefault(); input.space = true; if (!e.repeat) onShootDown(); }
        else if (k === 'e' || k === 'E') { e.preventDefault(); if (!e.repeat) onPassSteal(); }
        else if (k === 'r' || k === 'R') { e.preventDefault(); if (!e.repeat) onRebound(); }
        else if (k === 'Shift' || k === 'x' || k === 'X') { e.preventDefault(); if (!e.repeat) onDash(); }
      }
      function onKeyUp(e) {
        var k = e.key;
        if (k === 'ArrowLeft' || k === 'a' || k === 'A') input.left = false;
        else if (k === 'ArrowRight' || k === 'd' || k === 'D') input.right = false;
        else if (k === 'ArrowUp' || k === 'w' || k === 'W') input.up = false;
        else if (k === 'ArrowDown' || k === 's' || k === 'S') input.down = false;
        else if (k === ' ' || k === 'Spacebar') { input.space = false; if (!input.shootPtr) releaseCharged(); }
      }
      window.addEventListener('keydown', onKeyDown, { signal: ac.signal });
      window.addEventListener('keyup', onKeyUp, { signal: ac.signal });

      function holdBtn(btn, on, off) {
        btn.addEventListener('pointerdown', function (e) {
          e.preventDefault();
          if (btn.setPointerCapture) { try { btn.setPointerCapture(e.pointerId); } catch (err) {} }
          on();
        }, { signal: ac.signal });
        var up = function (e) { if (off) off(); };
        btn.addEventListener('pointerup', up, { signal: ac.signal });
        btn.addEventListener('pointercancel', up, { signal: ac.signal });
        btn.addEventListener('lostpointercapture', up, { signal: ac.signal });
        btn.addEventListener('contextmenu', function (e) { e.preventDefault(); }, { signal: ac.signal });
      }
      holdBtn(leftBtn, function () { input.touchLeft = true; }, function () { input.touchLeft = false; });
      holdBtn(rightBtn, function () { input.touchRight = true; }, function () { input.touchRight = false; });
      holdBtn(upBtn, function () { input.touchUp = true; }, function () { input.touchUp = false; });
      holdBtn(downBtn, function () { input.touchDown = true; }, function () { input.touchDown = false; });
      holdBtn(shootBtn, function () { input.shootPtr = true; onShootDown(); }, function () { input.shootPtr = false; if (!input.space) releaseCharged(); });
      holdBtn(secBtn, function () { onPassSteal(); }, function () {});
      holdBtn(dashBtn, function () { onDash(); }, function () {});
      holdBtn(rebBtn, function () { onRebound(); }, function () {});
      newBtn.addEventListener('click', function () { SND.play('select'); startRun(); newBtn.blur(); }, { signal: ac.signal });
      retryBtn.addEventListener('click', function () {
        SND.play('select');
        if (S.overlayMode === 'next') startStage(S.stage + 1); else startRun();
        retryBtn.blur();
      }, { signal: ac.signal });

      function applyCanvasSize() {
        DPR = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = Math.round(W * DPR);
        canvas.height = Math.round(H * DPR);
      }
      // 위·아래 버튼이 들어간 4방향 패드 레이아웃 (PC 우측 패널은 폭 가득 3열, 모바일은 컴팩트 3열)
      function layoutDpad() {
        if (!dpadEl) return;
        var wide = !!(window.matchMedia && window.matchMedia('(min-width:860px)').matches);
        dpadEl.style.cssText = wide
          ? 'display:grid !important;grid-template-columns:repeat(3,minmax(0,1fr)) !important;grid-template-rows:repeat(2,36px) !important;gap:5px !important;width:100% !important;align-content:center !important'
          : 'display:grid !important;grid-template-columns:repeat(3,46px) !important;grid-template-rows:repeat(2,44px) !important;gap:4px !important;width:auto !important;align-content:center !important';
      }
      function onResize() { applyCanvasSize(); layoutDpad(); }
      applyCanvasSize();
      layoutDpad();
      window.addEventListener('resize', onResize, { signal: ac.signal });

      /* ── 프레임 루프 ───────────────────────────────────────── */
      function frame(ts) {
        if (destroyed) return;
        if (!lastTs) lastTs = ts;
        var dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
        lastTs = ts;
        update(dt);
        draw();
        raf = window.requestAnimationFrame(frame);
      }

      startRun();
      raf = window.requestAnimationFrame(frame);

      /* ── 테스트 훅 (테스트 페이지에서만 window.__SD_TEST=true로 활성) ── */
      if (window.__SD_TEST) {
        window.__sd = {
          state: function () {
            return {
              phase: S.phase, introT: S.introT, celebrate: S.celebrate, stage: S.stage,
              my: S.myScore, ai: S.aiScore, total: S.total, timeLeft: S.timeLeft,
              cfg: S.cfg, charging: S.charging, charge: S.charge, chargeHold: S.chargeHold,
              ctrl: S.ctrl ? { team: S.ctrl.team, idx: S.ctrl.idx, x: S.ctrl.x, z: S.ctrl.z, airY: S.ctrl.airY } : null,
              ball: {
                mode: ball.mode, x: ball.x, y: ball.y, z: ball.z, vx: ball.vx, vy: ball.vy,
                owner: ball.owner ? { team: ball.owner.team, idx: ball.owner.idx, x: ball.owner.x } : null,
                shot: ball.shot ? { team: ball.shot.team, three: ball.shot.three, made: ball.shot.made, scored: ball.shot.scored, acc: ball.shot.acc } : null
              },
              players: all.map(function (p) {
                return { team: p.team, idx: p.idx, x: Math.round(p.x), z: Math.round((p.z || 0) * 100) / 100, vz: Math.round((p.vz || 0) * 100) / 100, airY: Math.round(p.airY), onGround: p.onGround, charging: p.charging, dunkT: p.dunkT, stealT: p.stealT, dashT: p.dashT, stunT: p.stunT, blockArms: p.blockArms, aiCharge: p.aiCharge, jumpKind: p.jumpKind, jumpPassT: p.jumpPassT, openT: p.openT, vy: Math.round(p.vy), putbackT: p.putbackT, dunkKind: p.dunkKind };
              }),
              pass: ball.pass ? { air: !!ball.pass.air, inbound: !!ball.pass.inbound, from: ball.pass.from ? ball.pass.from.idx : -1, to: ball.pass.to ? ball.pass.to.idx : -1, t: ball.pass.t, dur: ball.pass.dur } : null,
              inbound: S.inbound ? { team: S.inbound.team, t: S.inbound.t, thrown: S.inbound.thrown, passer: S.inbound.passer.idx, receiver: S.inbound.receiver.idx, passerX: Math.round(S.inbound.passer.x), receiverX: Math.round(S.inbound.receiver.x) } : null,
              lastPossTeam: S.lastPossTeam, rimHit: !!ball.rimHit,
              banner: bannerEl.textContent, bannerCls: bannerEl.className,
              overlay: overlay.classList.contains('show'), ovTitle: ovTitle.textContent, ovSub: ovSub.textContent,
              hud: { my: myEl.textContent, ai: aiEl.textContent, time: timeEl.textContent, stage: stageEl.textContent },
              confetti: S.confetti.length, pops: S.pops.length, popTexts: S.pops.map(function (q) { return q.text; }),
              labels: { shoot: shootBtn.textContent, sec: secBtn.textContent }
            };
          },
          hoops: { R: HOOP_R, L: HOOP_L },
          consts: { GROUND: GROUND, THREE_DIST: THREE_DIST, DUNK_RANGE: DUNK_RANGE, LONG_DUNK_RANGE: LONG_DUNK_RANGE, PUTBACK_TIME: PUTBACK_TIME, INBOUND_TIME: INBOUND_TIME, P_MIN: P_MIN, P_MAX: P_MAX, GREEN_LO: GREEN_LO, GREEN_HI: GREEN_HI, CHARGE_TIME: CHARGE_TIME, JUMP_CHARGE: JUMP_CHARGE, CHARGE_JUMP_V: CHARGE_JUMP_V, GRAV_SHOT: GRAV_SHOT, FAKE_MIN: FAKE_MIN, OVER_CHARGE: OVER_CHARGE, DEPTH_Y: DEPTH_Y, Z_WORLD: Z_WORLD, Z_SCALE: Z_SCALE, Z_MIN: Z_MIN, Z_MAX: Z_MAX, Z_SPEED: Z_SPEED },
          startStage: startStage, startRun: startRun, endStage: endStage,
          freeze: function (v) { TEST_FREEZE = !!v; },
          setTime: function (v) { S.timeLeft = v; updateHud(); },
          setCharge: function (v) { S.charge = v; if (ball.owner) ball.owner.charge = v; },
          pressShoot: onShootDown, releaseShoot: releaseCharged, passSteal: onPassSteal, dash: onDash,
          releaseShot: function (ch) { if (ball.owner) doReleaseShot(ball.owner, ch == null ? -1 : ch); },
          startDunk: function () { if (ball.owner) startDunk(ball.owner); },
          rebound: onRebound, beginInbound: beginInbound, throwInbound: throwInbound,
          looseBall: function (x, y, vx, vy, z) {
            ball.mode = 'loose'; ball.owner = null; ball.shot = null; ball.pass = null; ball.rimHit = false;
            ball.x = x; ball.y = y; ball.vx = vx || 0; ball.vy = vy || 0; ball.noPick = null; ball.noPickT = 0; if (z !== undefined && z !== null) ball.z = z;
            afterPossessionChange();
          },
          setLastPoss: function (t) { S.lastPossTeam = t; },
          clearInbound: function () { S.inbound = null; },
          steal: function () { if (ball.owner) stealBall(S.ctrl, ball.owner); },
          pass: function () { if (ball.owner) startPass(ball.owner, ball.owner === blue[0] ? blue[1] : blue[0]); },
          jumpPass: function () { if (ball.owner) startJumpPass(ball.owner); },
          grant: function (team) {
            var p = team === 'blue' ? blue[0] : red[0];
            ball.owner = p; ball.mode = 'held'; ball.shot = null; ball.pass = null; ball.vx = 0; ball.vy = 0;
            S.lastPossTeam = team; S.inbound = null;
            afterPossessionChange();
          },
          place: function (team, idx, x, z) { var p = (team === 'blue' ? blue[idx] : red[idx]); p.x = x; if (z !== undefined && z !== null) p.z = z; },
          placeCtrl: function (x, z) { if (S.ctrl) { S.ctrl.x = x; if (z !== undefined && z !== null) S.ctrl.z = z; } },
          setBallZ: function (z) { ball.z = z; },
          setPlayer: function (team, idx, o) { var p = team === 'blue' ? blue[idx] : red[idx]; for (var k in o) p[k] = o[k]; },
          resetPossession: resetForPossession,
          skipIntro: function () { S.introT = 0; },
          skipCelebrate: function () { S.celebrate = 0.0001; },
          setAiCharge: function (v) { if (red[0]) red[0].aiCharge = v; },
          setDunk: function (team, idx) { var p = team === 'blue' ? blue[idx] : red[idx]; p.dunkT = 0.0001; p.dunkDur = 0.68; p.dunkFrom = p.x; var hoop = team === 'blue' ? HOOP_R : HOOP_L; var dir = hoop.rimX >= p.x ? 1 : -1; p.dunkDir = dir; p.dunkTo = hoop.rimX - dir * 30; p.dunkSide = hoop.side; p.dunkSlamDone = false; p.onGround = false; p.airY = 0.01; }
        };
      }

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
