/* 동구 아케이드 — 동구 스매시 탁구 (선수 눈높이 백뷰 3D 원근 · 스핀·드라이브·강스매시 AI 랠리) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };

  /* ── 무대 상수 (가상 좌표 680×920) ───────────────────────────── */
  var W = 680, H = 940;
  var TX0 = 92, TX1 = 588, TY0 = 78, TY1 = 842;     // 파란 탁구대 경계
  var NY = 460;                                      // 네트(y)
  var NET_H = 34;                                    // 네트 높이
  var PR_Y = 876, AIR_Y = 60;                        // 내 라켓 · AI 라켓 y
  var RACKET_HALF = 56;
  var BALL_R = 11;
  var GRAV = 900;                                    // 중력(px/s²)
  var SPIN_ACC = 340;                                // 좌우 스핀(마그누스) 가속도
  var BOUNCE_E = 0.76;                               // 테이블 바운드 탄성
  var DT = 1 / 120;                                  // 물리 고정 스텝
  var WIN_SCORE = 11;                                // 11점제(듀스 포함)
  var SETS_TO_WIN = 2;                               // 3판 2선승
  var BEST_KEY = 'best_pingpong';
  var FONT = 'system-ui, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

  /* ── 선수 눈높이 백뷰 3D 원근 카메라 ───────────────────────────────
     내 라켓(PR_Y) 뒤쪽, 탁구대 표면(z=0) 위 눈높이에서 먼 쪽(-y)을 바라본다.
     project(x,y,z)로 3D 월드 → 2D 화면(사다리꼴 원근)으로 투영한다. */
  var CAM = { x: 340, y: 1350, z: 330, f: 600, px: 340, py: 286 };
  var FLOOR_Z = -72;                          // 코트 바닥 높이(탁구대 표면 기준)
  var TABLE_TH = 16;                          // 탁구대 상판 두께
  var NET_VIS = NET_H;                        // 네트 시각 높이 = 물리 높이
  var RACKET_MIN = TX0, RACKET_MAX = TX1;     // 내 라켓 좌우 범위(탁구대 폭)

  var DIFFS = {
    easy: { label: '초급', desc: '느린 반응 · 잦은 실수', react: 0.34, move: 280, reach: 48, noise: 140, spinRead: 0.20, spinAmt: 0.14, smash: 0.02, speed: 600, err: 0.18 },
    mid:  { label: '중급', desc: '안정적인 랠리 · 가끔 스매시', react: 0.22, move: 420, reach: 52, noise: 98, spinRead: 0.55, spinAmt: 0.34, smash: 0.10, speed: 660, err: 0.08 },
    hard: { label: '고급', desc: '빠른 반응 · 강력한 스매시', react: 0.08, move: 600, reach: 56, noise: 76, spinRead: 0.85, spinAmt: 0.50, smash: 0.24, speed: 720, err: 0.02 }
  };

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rr(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }

  Arcade.register({
    id: 'pingpong',
    title: '동구 스매시 탁구',
    emoji: '🏓',
    theme: 'pingpong',
    tags: ['탁구', '스포츠'],
    desc: '선수 눈높이 3D 원근 시점에서 마우스 스윙으로 드라이브·커트 스핀을 걸고, 타이밍 맞춰 강스매시! 초급·중급·고급 AI와 11점제 3판 2선승 랠리 승부.',
    bestKey: BEST_KEY,
    formatBest: function (v) {
      if (v === null || v === undefined) return '-';
      return '랠리 ' + Arcade.fmtNumber(v) + '회';
    },
    controls: '마우스·터치 드래그/←→ 라켓 이동 · 좌우 스윙으로 스핀 · 클릭/Space 강스매시 · Esc 일시정지',
    mount: function (root) {
      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🏓 동구 스매시 탁구</h1>' +
              '<p class="sub">마우스 스윙으로 드라이브·커트 스핀을 걸고, 타이밍 맞춰 강스매시!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">내 점수</span><span class="val" id="pp-score">0</span></div>' +
              '<div class="pill"><span class="lbl">AI 점수</span><span class="val" id="pp-aiscore">0</span></div>' +
              '<div class="pill"><span class="lbl">세트</span><span class="val" id="pp-sets">0 : 0</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="pp-best">0</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="pp-root">' +
            '<div class="pp-stage-wrap">' +
              '<canvas class="pp-canvas" id="pp-canvas" width="' + W + '" height="' + H + '" role="img" aria-label="동구 스매시 탁구 게임 화면"></canvas>' +
              '<div class="ac-banner" id="pp-banner" aria-live="polite"></div>' +
              '<div class="result-overlay" id="pp-overlay" role="dialog" aria-label="경기 결과">' +
                '<h3 id="pp-ovtitle"></h3>' +
                '<p id="pp-ovsub"></p>' +
                '<div class="new-record" id="pp-newrec" hidden></div>' +
                '<div class="ov-actions"><button class="btn primary" type="button" id="pp-retry">다시 도전</button></div>' +
              '</div>' +
            '</div>' +
            '<div class="pp-controls">' +
              '<div class="pp-diffhead">' +
                '<span class="pp-lbl">AI 난이도</span>' +
                '<span class="pp-diffinfo" id="pp-diffinfo">중급 · 안정적인 랠리</span>' +
              '</div>' +
              '<div class="pp-diff" id="pp-diff">' +
                '<button class="btn pp-dif" type="button" data-diff="easy">초급</button>' +
                '<button class="btn pp-dif is-active" type="button" data-diff="mid">중급</button>' +
                '<button class="btn pp-dif" type="button" data-diff="hard">고급</button>' +
              '</div>' +
              '<div class="pp-pad">' +
                '<button class="btn pp-move" type="button" id="pp-left" aria-label="라켓 왼쪽으로">◀</button>' +
                '<button class="btn primary pp-smash" type="button" id="pp-smash">💥 강스매시</button>' +
                '<button class="btn pp-move" type="button" id="pp-right" aria-label="라켓 오른쪽으로">▶</button>' +
              '</div>' +
              '<div class="pp-rule" id="pp-rule">' +
                '<b>11점제</b>(10-10 이후 2점 차) · <b>3판 2선승</b> · 2점마다 서브 교대.<br />공이 내 코트에 한 번 바운드한 뒤 라켓 앞으로 오면, <b>좌우 스윙</b>으로 스핀을 걸고 <b>타이밍</b>에 클릭·Space로 <b>강스매시</b>!' +
              '</div>' +
              '<div class="pp-modes">' +
                '<button class="btn" type="button" id="pp-new">🔄 새 경기</button>' +
              '</div>' +
            '</div>' +
            '<p class="pp-hint">선수 눈높이 <b>3D 원근 시점</b>에서 마우스·터치 <b>드래그</b>(또는 <b>← →</b>)로 라켓을 움직이고, 공을 칠 때 <b>좌우로 휘두르면</b> 드라이브·커트 스핀이 걸려 공이 휘며 날아가요. 공이 바운드해 다가올 때 <b>클릭 · Space · 💥 강스매시</b>를 누르면 빠른 <b>강스매시</b>! 상대 코트를 벗어나면 <b>아웃</b>, 네트에 걸리면 <b>실점</b>입니다.</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var canvas = $('pp-canvas');
      var ctx = canvas.getContext('2d');
      var scoreEl = $('pp-score');
      var aiScoreEl = $('pp-aiscore');
      var setsEl = $('pp-sets');
      var bestEl = $('pp-best');
      var bannerEl = $('pp-banner');
      var overlay = $('pp-overlay');
      var ovTitle = $('pp-ovtitle');
      var ovSub = $('pp-ovsub');
      var newRecEl = $('pp-newrec');
      var retryBtn = $('pp-retry');
      var diffEl = $('pp-diff');
      var diffInfoEl = $('pp-diffinfo');
      var smashBtn = $('pp-smash');
      var leftBtn = $('pp-left');
      var rightBtn = $('pp-right');
      var newBtn = $('pp-new');

      var ac = new AbortController();
      var destroyed = false;
      var raf = 0, lastTs = 0, acc = 0;
      var bannerTimer = 0;
      var manual = false;          // 테스트 훅 전용(테스트 사본에서만 true로 전환)

      var storedBest = Arcade.storage.get(BEST_KEY, null);
      var bestInit = (storedBest === null || storedBest === undefined) ? 0 : Number(storedBest) || 0;

      var S = {
        time: 0,
        phase: 'serve',            // serve | rally | point | over
        diff: 'mid',
        scoreP: 0, scoreA: 0,
        setsP: 0, setsA: 0,
        setNum: 1,
        setFirstServer: 'player',
        server: 'player',
        matchOver: false, matchWinner: null, pendingSetWin: null,
        best: bestInit, bestBefore: bestInit,
        rally: 0,
        serveTimer: 0, pointTimer: 0,
        hitter: null,              // 마지막으로 공을 친 쪽 ('player' | 'ai')
        landedValid: false,        // 마지막 타구가 상대 코트에 유효하게 바운드했는지
        isServe: false, serveOwnBounced: false,
        ball: { x: 340, y: PR_Y - 26, z: 24, vx: 0, vy: 0, vz: 0, spin: 0 },
        racket: { x: 340, targetX: 340, vx: 0, armed: 0, swingAnim: 0, hitFlash: 0, swingDir: 1 },
        ai: { x: 340, targetX: 340, vx: 0, react: 0, reactDelay: 0, noise: 0, predTimer: 0, hitFlash: 0, swingDir: 1 },
        pointer: { keyL: false, keyR: false },
        trail: [], rings: [], sparks: [], pops: [],
        shake: 0, netShake: 0,
        lastPoint: null,
        events: []
      };

      function pushEvent(type, who, extra) {
        S.events.push({ t: Math.round(S.time * 1000) / 1000, type: type, who: who || null, extra: extra || '' });
        if (S.events.length > 60) S.events.shift();
      }

      /* ── 3D 원근 투영: 선수 눈높이 백뷰 ─────────────────────────────
         월드 좌표(x 좌우, y 앞뒤: 작을수록 먼 쪽, z 탁구대 표면 위 높이)를
         내 라켓 뒤쪽 낮은 카메라(CAM)가 먼 쪽(-y)을 바라보며 화면 2D로 찍는다.
         내 쪽 탁구대는 넓게, 네트·상대 코트로 갈수록 좁아지는 사다리꼴 원근. */
      function project(x, y, z) {
        var d = CAM.y - y;
        if (d < 16) d = 16;
        var s = CAM.f / d;
        return { x: CAM.px + (x - CAM.x) * s, y: CAM.py + (CAM.z - z) * s, s: s, d: d };
      }

      function polyPath(c, pts) {
        c.beginPath();
        c.moveTo(pts[0].x, pts[0].y);
        for (var i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y);
        c.closePath();
      }

      /* 화면 x → 내 라켓 평면(PR_Y)의 월드 x (라켓이 포인터를 정확히 따라오게) */
      function screenToRacketX(sx) {
        var s = CAM.f / (CAM.y - PR_Y);
        return clamp(CAM.x + (sx - CAM.px) / s, RACKET_MIN, RACKET_MAX);
      }

      function ballOnTable(b) {
        return b.x >= TX0 - 6 && b.x <= TX1 + 6 && b.y >= TY0 && b.y <= TY1;
      }
      /* 득점/아웃으로 멈춘 공이 코트 밖이면 바닥에 떨어진 것처럼 보이게 */
      function ballDrawZ(b) {
        if (!ballOnTable(b) && b.z <= 1 && (S.phase === 'point' || S.phase === 'over')) return FLOOR_Z;
        return b.z;
      }

      /* ── 정적 배경(아레나·관중·코트·탁구대 그림자) 1회 렌더 ── */
      function buildBackground() {
        var cv = document.createElement('canvas');
        cv.width = W; cv.height = H;
        var c = cv.getContext('2d');
        var i, j, x, y, p, q;

        // 무대 벽과 코트가 만나는 선(원근 투영으로 계산)
        var baseY = project(CAM.x, -460, FLOOR_Z).y;

        /* 1) 아레나 상공 */
        var sky = c.createLinearGradient(0, 0, 0, baseY + 4);
        sky.addColorStop(0, '#04081e'); sky.addColorStop(0.45, '#0a1541'); sky.addColorStop(1, '#12306a');
        c.fillStyle = sky; c.fillRect(0, 0, W, baseY + 8);

        // 천장 스포트라이트 빛망울 + 빛줄기
        c.save();
        c.globalCompositeOperation = 'lighter';
        var lamps = [[92, 14], [252, 8], [428, 8], [588, 14]];
        for (i = 0; i < lamps.length; i++) {
          var rg = c.createRadialGradient(lamps[i][0], lamps[i][1], 2, lamps[i][0], lamps[i][1], 130);
          rg.addColorStop(0, 'rgba(255,238,180,.42)'); rg.addColorStop(0.4, 'rgba(255,236,170,.10)'); rg.addColorStop(1, 'rgba(255,236,170,0)');
          c.fillStyle = rg; c.beginPath(); c.arc(lamps[i][0], lamps[i][1], 130, 0, Math.PI * 2); c.fill();
        }
        var beams = [[340, 8, 170, 510, 600, 'rgba(255,240,190,.16)'], [92, 14, 20, 300, 580, 'rgba(150,200,255,.10)'], [588, 14, 380, 660, 580, 'rgba(150,200,255,.10)']];
        for (i = 0; i < beams.length; i++) {
          var bm = beams[i];
          var lg = c.createLinearGradient(bm[0], bm[1], (bm[2] + bm[3]) / 2, bm[4]);
          lg.addColorStop(0, bm[5]); lg.addColorStop(1, 'rgba(255,255,255,0)');
          c.fillStyle = lg;
          c.beginPath(); c.moveTo(bm[0] - 7, bm[1]); c.lineTo(bm[0] + 7, bm[1]); c.lineTo(bm[3], bm[4]); c.lineTo(bm[2], bm[4]); c.closePath(); c.fill();
        }
        c.restore();
        // 천장 트러스
        c.fillStyle = '#060c26'; c.fillRect(0, 0, W, 20);
        c.fillStyle = 'rgba(130,170,255,.35)'; c.fillRect(0, 20, W, 2);
        for (i = 0; i < lamps.length; i++) {
          c.fillStyle = 'rgba(255,243,196,.45)'; rr(c, lamps[i][0] - 22, lamps[i][1] - 7, 44, 13, 6); c.fill();
          c.fillStyle = '#fff6cf'; rr(c, lamps[i][0] - 16, lamps[i][1] - 5, 32, 8, 4); c.fill();
        }

        /* 2) 백월 전광판 사인 */
        var sx = 340, sy = 112;
        c.save();
        c.shadowColor = 'rgba(120,220,255,.6)'; c.shadowBlur = 18;
        c.fillStyle = 'rgba(8,16,52,.92)';
        rr(c, sx - 190, sy - 38, 380, 76, 14); c.fill();
        c.restore();
        c.strokeStyle = 'rgba(120,226,255,.85)'; c.lineWidth = 2.5;
        rr(c, sx - 190, sy - 38, 380, 76, 14); c.stroke();
        c.strokeStyle = 'rgba(255,226,122,.5)'; c.lineWidth = 1.5;
        rr(c, sx - 180, sy - 30, 360, 60, 10); c.stroke();
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '900 25px ' + FONT;
        c.fillStyle = '#ffe27a';
        c.fillText('DONG-GU ARCADE', sx, sy - 8);
        c.font = '900 12px ' + FONT;
        c.fillStyle = '#9fe8ff';
        c.fillText('SMASH PING PONG · TABLE TENNIS', sx, sy + 18);

        /* 3) 관중석 (원근 밴드: 먼 줄은 작고 촘촘하게) */
        var bandTop = baseY - 168;
        c.fillStyle = 'rgba(6,12,40,.58)'; c.fillRect(0, bandTop, W, baseY - bandTop + 3);
        var seed = 20261219;
        var rnd = function () { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
        var ccols = ['#2a3a72', '#34498a', '#23315f', '#3b3168', '#2f4870', '#4a3d76', '#2c5a77'];
        for (i = 0; i < 6; i++) {
          var t = i / 5;
          var ry = bandTop + 16 + t * 140;
          var rr0 = 2.2 + t * 2.7;
          var rn = Math.round(34 - t * 14);
          var rgap = 20 + t * 15;
          for (j = 0; j < rn; j++) {
            x = 340 + (j - (rn - 1) / 2) * rgap + (rnd() - 0.5) * 8;
            y = ry + (rnd() - 0.5) * 5;
            c.fillStyle = 'rgba(7,12,36,.88)';
            c.beginPath(); c.ellipse(x, y + rr0 * 1.5, rr0 * 1.45, rr0 * 1.15, 0, 0, Math.PI * 2); c.fill();
            c.fillStyle = ccols[Math.floor(rnd() * ccols.length)];
            c.beginPath(); c.arc(x, y, rr0, 0, Math.PI * 2); c.fill();
          }
        }
        /* 관중석 레일 */
        c.strokeStyle = 'rgba(120,160,255,.22)'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(0, bandTop); c.lineTo(W, bandTop); c.stroke();
        c.beginPath(); c.moveTo(0, baseY); c.lineTo(W, baseY); c.stroke();

        /* 4) 사이드 광고판(관중 앞) */
        var boards = [
          { x: 14, y: bandTop + 8, w: 118, h: 42, t: '동구 아케이드', col: '#ffd166' },
          { x: W - 132, y: bandTop + 8, w: 118, h: 42, t: '탁구 챌린지', col: '#7ef0ff' }
        ];
        for (i = 0; i < boards.length; i++) {
          var bd = boards[i];
          var bg2 = c.createLinearGradient(bd.x, bd.y, bd.x, bd.y + bd.h);
          bg2.addColorStop(0, 'rgba(18,34,88,.96)'); bg2.addColorStop(1, 'rgba(8,16,48,.96)');
          c.fillStyle = bg2; rr(c, bd.x, bd.y, bd.w, bd.h, 8); c.fill();
          c.strokeStyle = bd.col; c.lineWidth = 2; rr(c, bd.x, bd.y, bd.w, bd.h, 8); c.stroke();
          c.font = '900 13px ' + FONT; c.fillStyle = bd.col; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText(bd.t, bd.x + bd.w / 2, bd.y + bd.h / 2 + 1);
        }

        /* 5) 코트 바닥 (원근 평면, z = FLOOR_Z) */
        var fl = c.createLinearGradient(0, baseY - 2, 0, H);
        fl.addColorStop(0, '#071233'); fl.addColorStop(0.2, '#0b1c45'); fl.addColorStop(1, '#0d1740');
        c.fillStyle = fl; c.fillRect(0, baseY - 2, W, H - baseY + 2);

        var cx0 = -150, cx1 = 830, cy0 = -420, cy1 = 1080;
        var ca = project(cx0, cy0, FLOOR_Z), cb = project(cx1, cy0, FLOOR_Z), cc = project(cx1, cy1, FLOOR_Z), cd = project(cx0, cy1, FLOOR_Z);
        var cg = c.createLinearGradient(0, ca.y, 0, H);
        cg.addColorStop(0, '#0f5548'); cg.addColorStop(0.35, '#15795c'); cg.addColorStop(0.72, '#199664'); cg.addColorStop(1, '#146f4c');
        c.fillStyle = cg;
        polyPath(c, [ca, cb, cc, cd]); c.fill();

        c.save();
        polyPath(c, [ca, cb, cc, cd]); c.clip();
        // 원근 격자
        c.strokeStyle = 'rgba(255,255,255,.055)'; c.lineWidth = 1.5;
        for (x = -100; x <= 800; x += 100) {
          p = project(x, cy0, FLOOR_Z); q = project(x, cy1, FLOOR_Z);
          c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.stroke();
        }
        for (y = -400; y <= 1060; y += 90) {
          p = project(cx0, y, FLOOR_Z); q = project(cx1, y, FLOOR_Z);
          c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.stroke();
        }
        // 코트 경계 흰 라인
        c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 3.5; c.lineJoin = 'round';
        polyPath(c, [project(30, -80, FLOOR_Z), project(650, -80, FLOOR_Z), project(650, 1000, FLOOR_Z), project(30, 1000, FLOOR_Z)]);
        c.stroke();
        // 탁구대 그림자
        c.save();
        c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 22;
        c.fillStyle = 'rgba(0,0,0,.32)';
        polyPath(c, [project(TX0 - 14, TY0 - 6, FLOOR_Z), project(TX1 + 14, TY0 - 6, FLOOR_Z), project(TX1 + 26, TY1 + 54, FLOOR_Z), project(TX0 - 26, TY1 + 54, FLOOR_Z)]);
        c.fill();
        c.restore();
        // 내 진영 기준선(점선) + 옅은 빛무리
        var bp0 = project(-200, PR_Y + 4, FLOOR_Z), bp1 = project(900, PR_Y + 4, FLOOR_Z);
        c.fillStyle = 'rgba(130,205,255,.09)';
        c.beginPath(); c.ellipse(340, bp0.y, 400, 44, 0, 0, Math.PI * 2); c.fill();
        c.setLineDash([16, 12]);
        c.strokeStyle = 'rgba(160,215,255,.22)'; c.lineWidth = 2.5;
        c.beginPath(); c.moveTo(bp0.x, bp0.y); c.lineTo(bp1.x, bp1.y); c.stroke();
        c.setLineDash([]);
        c.restore();

        // 하단·상단 비네트
        var vg = c.createLinearGradient(0, H - 210, 0, H);
        vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.44)');
        c.fillStyle = vg; c.fillRect(0, H - 210, W, 210);
        var vg2 = c.createLinearGradient(0, 0, 0, 90);
        vg2.addColorStop(0, 'rgba(0,0,0,.35)'); vg2.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = vg2; c.fillRect(0, 0, W, 90);
        return cv;
      }

      /* ── 그리기: 탁구대(다리·상판 두께·윗면·라인) ── */
      function drawTable(c) {
        var i;
        // 다리 4개
        var legs = [[TX0 + 40, TY1 - 26], [TX1 - 40, TY1 - 26], [TX0 + 40, TY0 + 30], [TX1 - 40, TY0 + 30]];
        for (i = 0; i < legs.length; i++) {
          var lx = legs[i][0], ly = legs[i][1];
          var lt = project(lx, ly, -TABLE_TH);
          var lb = project(lx, ly, FLOOR_Z);
          var wt = Math.max(3, 13 * lt.s), wb = Math.max(3, 13 * lb.s);
          c.fillStyle = '#071433';
          c.beginPath();
          c.moveTo(lt.x - wt / 2, lt.y); c.lineTo(lt.x + wt / 2, lt.y);
          c.lineTo(lb.x + wb / 2, lb.y); c.lineTo(lb.x - wb / 2, lb.y);
          c.closePath(); c.fill();
          c.fillStyle = 'rgba(120,160,240,.28)';
          c.fillRect(lt.x - wt * 0.18, lt.y, Math.max(1.5, wt * 0.30), lb.y - lt.y);
        }
        // 상판 앞면 두께(내 쪽 사이드)
        var aL = project(TX0, TY1, 0), aR = project(TX1, TY1, 0);
        var bL = project(TX0, TY1, -TABLE_TH), bR = project(TX1, TY1, -TABLE_TH);
        var sg = c.createLinearGradient(0, aL.y, 0, bL.y);
        sg.addColorStop(0, '#123a86'); sg.addColorStop(1, '#06173d');
        c.fillStyle = sg;
        polyPath(c, [aL, aR, bR, bL]); c.fill();
        c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1.8;
        c.beginPath(); c.moveTo(aL.x, aL.y); c.lineTo(aR.x, aR.y); c.stroke();

        // 윗면(사다리꼴)
        var fL = project(TX0, TY0, 0), fR = project(TX1, TY0, 0);
        var nR = project(TX1, TY1, 0), nL = project(TX0, TY1, 0);
        var tg = c.createLinearGradient(0, fL.y, 0, nL.y);
        tg.addColorStop(0, '#3b8cf5'); tg.addColorStop(0.45, '#2363d4'); tg.addColorStop(1, '#173f97');
        c.fillStyle = tg;
        polyPath(c, [fL, fR, nR, nL]); c.fill();

        // 광택(먼 쪽 하이라이트 + 대각선 반사)
        c.save();
        polyPath(c, [fL, fR, nR, nL]); c.clip();
        var hl = c.createLinearGradient(0, fL.y, 0, fL.y + 54);
        hl.addColorStop(0, 'rgba(255,255,255,.22)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = hl; c.fillRect(0, fL.y, W, 70);
        var sheen = c.createLinearGradient(120, fL.y, 560, nL.y);
        sheen.addColorStop(0.18, 'rgba(255,255,255,0)'); sheen.addColorStop(0.42, 'rgba(255,255,255,.11)'); sheen.addColorStop(0.58, 'rgba(255,255,255,0)');
        c.fillStyle = sheen; c.fillRect(0, fL.y, W, nL.y - fL.y + 4);
        c.restore();

        // 흰 라인: 외곽 테두리 · 센터라인 · 네트라인
        c.lineJoin = 'round'; c.lineCap = 'round';
        c.strokeStyle = 'rgba(255,255,255,.95)';
        c.lineWidth = 4.2;
        polyPath(c, [project(TX0 + 9, TY0 + 9, 0), project(TX1 - 9, TY0 + 9, 0), project(TX1 - 9, TY1 - 9, 0), project(TX0 + 9, TY1 - 9, 0)]);
        c.stroke();
        c.lineWidth = 3.2;
        var cl0 = project(340, TY0 + 12, 0), cl1 = project(340, TY1 - 12, 0);
        c.beginPath(); c.moveTo(cl0.x, cl0.y); c.lineTo(cl1.x, cl1.y); c.stroke();
        c.lineWidth = 3.0;
        var nl0 = project(TX0 + 12, NY, 0), nl1 = project(TX1 - 12, NY, 0);
        c.beginPath(); c.moveTo(nl0.x, nl0.y); c.lineTo(nl1.x, nl1.y); c.stroke();
        // 상판 각인
        var bp = project(340, TY1 - 58, 0);
        c.font = '900 ' + Math.max(8, Math.round(11 * bp.s)) + 'px ' + FONT;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = 'rgba(255,255,255,.30)';
        c.fillText('DONG-GU', bp.x, bp.y);
      }

      /* ── 그리기: 네트(3D 메시·흰 테이프·포스트) ── */
      function drawNet(c) {
        var xL = TX0 - 4, xR = TX1 + 4;
        var h = NET_VIS;
        var sh = S.netShake > 0 ? Math.sin(S.time * 46) * S.netShake * 10 : 0;
        var bl = project(xL + sh, NY, 0), br = project(xR + sh, NY, 0);
        var tl = project(xL + sh, NY, h), tr = project(xR + sh, NY, h);
        // 탁구대 위 옅은 그림자
        c.fillStyle = 'rgba(0,0,0,.20)';
        c.fillRect(bl.x - 2, bl.y - 1, (br.x - bl.x) + 4, 5);
        // 메시 바탕
        var mg = c.createLinearGradient(0, tl.y, 0, bl.y);
        mg.addColorStop(0, 'rgba(255,255,255,.34)'); mg.addColorStop(1, 'rgba(200,225,255,.14)');
        c.fillStyle = mg;
        c.fillRect(tl.x, tl.y, tr.x - tl.x, bl.y - tl.y);
        // 세로 실
        c.strokeStyle = 'rgba(255,255,255,.68)'; c.lineWidth = 1;
        var i, p0, p1;
        for (i = xL + 8; i <= xR - 4; i += 14) {
          p0 = project(i + sh, NY, 0); p1 = project(i + sh, NY, h);
          c.beginPath(); c.moveTo(p0.x, p0.y); c.lineTo(p1.x, p1.y); c.stroke();
        }
        // 가로 실
        for (i = 1; i <= 3; i++) {
          p0 = project(xL + sh, NY, h * i / 4); p1 = project(xR + sh, NY, h * i / 4);
          c.beginPath(); c.moveTo(p0.x, p0.y); c.lineTo(p1.x, p1.y); c.stroke();
        }
        // 상단 흰 테이프(네트 높이 꼭대기 = 물리 NET_H)
        c.fillStyle = '#f8fbff';
        c.fillRect(tl.x - 1, tl.y - 2, (tr.x - tl.x) + 2, 5.5);
        c.fillStyle = 'rgba(180,208,255,.8)';
        c.fillRect(tl.x - 1, tl.y + 3.5, (tr.x - tl.x) + 2, 1.5);
        // 포스트 2개
        var posts = [TX0 - 16, TX1 + 16];
        for (i = 0; i < 2; i++) {
          var pb = project(posts[i] + sh, NY, 0), pt = project(posts[i] + sh, NY, h + 12);
          var pw = Math.max(5, 9 * pb.s);
          c.fillStyle = '#e9effc';
          rr(c, pb.x - pw / 2, pt.y, pw, pb.y - pt.y + 2, pw / 2); c.fill();
          c.strokeStyle = 'rgba(10,36,86,.85)'; c.lineWidth = 1.6; c.stroke();
        }
      }

      /* ── 그리기: 상대 AI 선수(탁구대 반대편) ── */
      function drawAIFigure(c) {
        var a = S.ai;
        var feet = project(a.x, AIR_Y + 4, FLOOR_Z);
        var s = feet.s;
        var pxH = 232 * s * 1.18;
        var bx = feet.x + Math.sin(S.time * 5.2) * 2.2;
        var by = feet.y;
        var lean = clamp((a.vx || 0) / 700, -1, 1) * 5;
        var hx = bx + lean;
        var hipY = by - pxH * 0.46;
        var shoulderY = by - pxH * 0.78;
        var headY = by - pxH * 0.90;
        var headR = pxH * 0.125;

        // 바닥 그림자
        c.fillStyle = 'rgba(0,0,0,.32)';
        c.beginPath(); c.ellipse(feet.x, by + 1, pxH * 0.36, pxH * 0.085, 0, 0, Math.PI * 2); c.fill();
        // 다리
        c.strokeStyle = '#13254f'; c.lineWidth = Math.max(4, pxH * 0.085); c.lineCap = 'round';
        c.beginPath(); c.moveTo(hx - pxH * 0.07, hipY); c.lineTo(bx - pxH * 0.11, by - 2); c.stroke();
        c.beginPath(); c.moveTo(hx + pxH * 0.07, hipY); c.lineTo(bx + pxH * 0.11, by - 2); c.stroke();
        // 신발
        c.fillStyle = '#e9f2ff';
        c.beginPath(); c.ellipse(bx - pxH * 0.11, by - 1, pxH * 0.075, pxH * 0.032, 0, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.ellipse(bx + pxH * 0.11, by - 1, pxH * 0.075, pxH * 0.032, 0, 0, Math.PI * 2); c.fill();
        // 반바지
        c.fillStyle = '#0e1c44';
        rr(c, hx - pxH * 0.145, hipY - pxH * 0.08, pxH * 0.29, pxH * 0.16, pxH * 0.04); c.fill();
        // 셔츠(청록 유니폼)
        var jg = c.createLinearGradient(0, shoulderY, 0, hipY);
        jg.addColorStop(0, '#57e6f6'); jg.addColorStop(0.55, '#22a6c9'); jg.addColorStop(1, '#13748f');
        c.fillStyle = jg;
        rr(c, hx - pxH * 0.19, shoulderY, pxH * 0.38, pxH * 0.40, pxH * 0.07); c.fill();
        c.strokeStyle = 'rgba(235,250,255,.85)'; c.lineWidth = 1.6; c.stroke();
        // 등번호 'AI'
        c.font = '900 ' + Math.round(pxH * 0.17) + 'px ' + FONT;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = 'rgba(255,255,255,.92)';
        c.fillText('AI', hx, shoulderY + pxH * 0.19);
        // 목·머리
        c.fillStyle = '#f2c79a';
        c.fillRect(hx - pxH * 0.045, shoulderY - pxH * 0.06, pxH * 0.09, pxH * 0.08);
        c.beginPath(); c.arc(hx, headY, headR, 0, Math.PI * 2); c.fill();
        // 머리카락 + 머리띠
        c.fillStyle = '#1a2445';
        c.beginPath(); c.arc(hx, headY - headR * 0.18, headR, Math.PI * 1.03, Math.PI * 1.97); c.closePath(); c.fill();
        c.fillStyle = '#f4f8ff';
        c.fillRect(hx - headR, headY - headR * 0.42, headR * 2, Math.max(2, headR * 0.26));
        c.fillStyle = '#0e9ab5';
        c.fillRect(hx - headR, headY - headR * 0.30, headR * 2, Math.max(2, headR * 0.24));

        // 라켓(공 높이를 따라 올라간다)
        var rz = 46;
        if (S.phase === 'rally' && S.ball.vy < 0 && S.ball.y < NY + 170) rz = clamp(S.ball.z * 0.65 + 18, 28, 112);
        var rp = project(a.x, AIR_Y, rz);
        var atilt = clamp((a.vx || 0) / 900, -0.5, 0.5) * 0.55 + (a.hitFlash > 0 ? (a.swingDir || 1) * 0.35 * a.hitFlash : 0);
        var sx = hx + (rp.x >= hx ? 1 : -1) * pxH * 0.17;
        var sy = shoulderY + pxH * 0.10;
        c.strokeStyle = '#f2c79a'; c.lineWidth = Math.max(3, pxH * 0.07); c.lineCap = 'round';
        c.beginPath(); c.moveTo(sx, sy); c.lineTo(rp.x, rp.y + 4); c.stroke();

        // 라켓 본체(남색 러버)
        c.save();
        c.translate(rp.x, rp.y);
        c.rotate(atilt);
        var rhw = Math.max(20, 52 * rp.s * 1.75);
        var rhh = Math.max(9, rhw * 0.44);
        c.fillStyle = '#d9a55b'; c.strokeStyle = '#6b3d12'; c.lineWidth = 1.5;
        rr(c, -rhw * 0.14, rhh * 0.55, rhw * 0.28, rhh * 1.2, 3); c.fill(); c.stroke();
        var rg = c.createLinearGradient(0, -rhh, 0, rhh);
        rg.addColorStop(0, '#6a7cb8'); rg.addColorStop(0.55, '#33417a'); rg.addColorStop(1, '#1a2350');
        c.fillStyle = rg;
        c.beginPath(); c.ellipse(0, 0, rhw, rhh, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#c3d0ff'; c.lineWidth = 2; c.stroke();
        c.beginPath(); c.ellipse(0, 0, rhw * 0.82, rhh * 0.62, 0, 0, Math.PI * 2);
        c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 1.3; c.stroke();
        if (a.hitFlash > 0) {
          c.globalAlpha = Math.min(1, a.hitFlash);
          c.fillStyle = 'rgba(255,255,255,.85)';
          c.beginPath(); c.ellipse(0, 0, rhw, rhh, 0, 0, Math.PI * 2); c.fill();
          c.globalAlpha = 1;
        }
        c.restore();

        // 이름표
        c.font = '900 11px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.lineWidth = 3.5; c.strokeStyle = 'rgba(8,12,40,.78)';
        c.strokeText('AI', hx, headY - headR - 12);
        c.fillStyle = '#bfe9ff';
        c.fillText('AI', hx, headY - headR - 12);
      }

      /* ── 그리기: 내 라켓(반투명, 선수 시점) ── */
      function drawPlayerRacket(c) {
        var r = S.racket;
        var b = S.ball;
        var pz = 30;
        if (S.phase === 'rally' && b.vy > 0 && b.y > NY) pz = clamp(28 + (b.z - 30) * 0.30, 14, 66);
        var p = project(r.x, PR_Y, pz);
        var k = p.s / 1.293;
        var rx = RACKET_HALF * p.s * 1.02;     // ≈74px (물리 리치와 일치)
        var ry = rx * 0.50;
        var mv = clamp(r.vx / 1000, -1, 1);
        var tilt = mv * 0.34 + (r.swingAnim > 0 ? (r.swingDir || 1) * 0.34 * r.swingAnim : 0);
        var swingShift = (r.swingAnim > 0 ? (r.swingDir || 1) * 15 * r.swingAnim : 0);
        var pulse = 0.5 + 0.5 * Math.sin(S.time * 22);

        c.save();
        c.translate(p.x + swingShift, p.y + 8);
        c.rotate(tilt);

        // 강스매시 준비 오라
        if (r.armed > 0) {
          c.strokeStyle = 'rgba(255,216,90,' + (0.5 + 0.4 * pulse).toFixed(2) + ')';
          c.lineWidth = 5;
          c.beginPath(); c.ellipse(0, 0, rx + 16 + pulse * 5, ry + 13 + pulse * 3, 0, 0, Math.PI * 2); c.stroke();
          c.strokeStyle = 'rgba(255,240,180,' + (0.25 + 0.25 * pulse).toFixed(2) + ')';
          c.lineWidth = 2.5;
          c.beginPath(); c.ellipse(0, 0, rx + 28 + pulse * 8, ry + 21 + pulse * 4, 0, 0, Math.PI * 2); c.stroke();
        }
        // 옅은 그림자
        c.fillStyle = 'rgba(0,0,0,.20)';
        c.beginPath(); c.ellipse(2, 10, rx * 0.94, ry * 0.88, 0, 0, Math.PI * 2); c.fill();
        // 손잡이(플레이어 쪽 = 아래로)
        c.fillStyle = 'rgba(217,165,91,.80)'; c.strokeStyle = 'rgba(107,61,18,.9)'; c.lineWidth = 2.2;
        rr(c, -11 * k, ry * 0.55, 22 * k, ry * 1.55 + 16 * k, 7); c.fill(); c.stroke();
        // 블레이드(빨간 러버, 반투명)
        var rg = c.createLinearGradient(0, -ry, 0, ry);
        rg.addColorStop(0, 'rgba(255,107,120,.80)');
        rg.addColorStop(0.55, 'rgba(226,49,76,.68)');
        rg.addColorStop(1, 'rgba(179,24,48,.62)');
        c.fillStyle = rg;
        c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); c.fill();
        c.lineWidth = 3.2; c.strokeStyle = 'rgba(255,227,231,.92)'; c.stroke();
        // 러버 질감 링
        c.beginPath(); c.ellipse(0, 0, rx * 0.80, ry * 0.72, 0, 0, Math.PI * 2);
        c.strokeStyle = 'rgba(255,255,255,.24)'; c.lineWidth = 1.6; c.stroke();
        c.beginPath(); c.ellipse(0, 0, rx * 0.55, ry * 0.48, 0, 0, Math.PI * 2);
        c.strokeStyle = 'rgba(255,255,255,.13)'; c.lineWidth = 1.2; c.stroke();
        // 하이라이트
        c.beginPath(); c.ellipse(-rx * 0.28, -ry * 0.34, rx * 0.42, ry * 0.22, -0.35, 0, Math.PI * 2);
        c.fillStyle = 'rgba(255,255,255,.22)'; c.fill();
        // 타격 플래시
        if (r.hitFlash > 0) {
          c.globalAlpha = Math.min(1, r.hitFlash) * 0.9;
          c.fillStyle = 'rgba(255,255,255,.85)';
          c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); c.fill();
          c.globalAlpha = 1;
        }
        c.restore();

        // 이름표 '나'
        c.font = '900 13px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.lineWidth = 4; c.strokeStyle = 'rgba(8,12,40,.72)';
        var ly = p.y + ry + 84;
        c.strokeText('나', p.x, ly); c.fillStyle = '#ffe0e4'; c.fillText('나', p.x, ly);
      }

      /* ── 그리기: 공(입체 높이 + 바닥 그림자 + 궤적) — 네트 앞/뒤 레이어 분리 ── */
      function drawBall(c, layer) {
        var b = S.ball;
        var active = S.phase === 'rally' || S.phase === 'point' || S.phase === 'serve' || S.phase === 'over';
        if (!active) return;
        var isBack = b.y < NY;
        if ((layer === 'back') !== isBack) return;

        var zd = ballDrawZ(b);
        var onTable = ballOnTable(b);

        // 1) 그림자 (탁구대 표면 z=0 또는 코트 바닥 FLOOR_Z)
        var sz = onTable ? 0 : FLOOR_Z;
        var shp = project(b.x, b.y, sz);
        var height = Math.max(0, zd - sz);
        var shAlpha = clamp(0.42 - height * 0.0017, 0.08, 0.42);
        var shR = Math.max(3, BALL_R * 1.10 * shp.s * (1 + height * 0.0022));
        var flat = clamp((CAM.z - sz) / shp.d, 0.10, 1);
        c.fillStyle = 'rgba(0,0,0,' + shAlpha.toFixed(3) + ')';
        c.beginPath(); c.ellipse(shp.x, shp.y, shR, Math.max(1.4, shR * flat), 0, 0, Math.PI * 2); c.fill();

        // 2) 궤적(스핀 방향 색) — 월드 좌표를 원근 투영
        var i, t, pp, tr;
        for (i = 0; i < S.trail.length; i++) {
          t = S.trail[i];
          var ta = t.life * 0.46;
          if (ta <= 0.02) continue;
          pp = project(t.x, t.y, t.z);
          tr = clamp(BALL_R * 1.18 * pp.s * (0.35 + 0.55 * t.life), 1.4, 13);
          var tc = t.spin > 0.2 ? '120,226,255' : t.spin < -0.2 ? '255,150,180' : '255,240,200';
          c.fillStyle = 'rgba(' + tc + ',' + ta.toFixed(3) + ')';
          c.beginPath(); c.arc(pp.x, pp.y, tr, 0, Math.PI * 2); c.fill();
        }

        // 3) 공 본체
        var p = project(b.x, b.y, zd);
        var br = clamp(BALL_R * 1.32 * p.s, 5.4, 15);
        var g = c.createRadialGradient(p.x - br * 0.36, p.y - br * 0.4, br * 0.12, p.x, p.y, br * 1.08);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#fff6dc'); g.addColorStop(1, '#ffb340');
        c.beginPath(); c.arc(p.x, p.y, br, 0, Math.PI * 2);
        c.fillStyle = g; c.fill();
        c.lineWidth = Math.max(1.2, br * 0.14); c.strokeStyle = 'rgba(150,84,0,.55)'; c.stroke();

        // 스핀 회전 표시(공 둘레 곡선 화살표)
        if (S.phase === 'rally' && Math.abs(b.spin) > 0.22) {
          var dir = b.spin > 0 ? 1 : -1;
          var col = b.spin > 0 ? '120,226,255' : '255,150,180';
          c.strokeStyle = 'rgba(' + col + ',' + Math.min(0.95, 0.35 + Math.abs(b.spin) * 0.6).toFixed(2) + ')';
          c.lineWidth = 2.6; c.lineCap = 'round';
          var rr2 = br + 6;
          c.beginPath();
          c.arc(p.x, p.y, rr2, dir > 0 ? -Math.PI * 0.85 : Math.PI * 0.15, dir > 0 ? -Math.PI * 0.15 : Math.PI * 0.85, dir < 0);
          c.stroke();
          var ang = dir > 0 ? -Math.PI * 0.15 : Math.PI * 0.85;
          var ax = p.x + Math.cos(ang) * rr2, ay = p.y + Math.sin(ang) * rr2;
          c.beginPath();
          if (dir > 0) { c.moveTo(ax + 5, ay + 4); c.lineTo(ax - 3, ay + 5); c.lineTo(ax + 2, ay - 4); }
          else { c.moveTo(ax - 5, ay - 4); c.lineTo(ax + 3, ay - 5); c.lineTo(ax - 2, ay + 4); }
          c.closePath(); c.fillStyle = c.strokeStyle; c.fill();
          c.lineCap = 'butt';
        }
      }

      /* ── 그리기: 이펙트(링은 월드 좌표 → 원근, 스파크·팝업은 화면 좌표) ── */
      function drawEffects(c) {
        var i;
        for (i = 0; i < S.rings.length; i++) {
          var r = S.rings[i];
          var p = project(r.x, r.y, r.z);
          var rx = r.r * p.s;
          if (rx < 1) continue;
          var flat = clamp((CAM.z - r.z) / p.d, 0.08, 1);
          c.globalAlpha = clamp(r.life, 0, 1);
          c.strokeStyle = r.color; c.lineWidth = 3;
          c.beginPath(); c.ellipse(p.x, p.y, rx, Math.max(1.2, rx * flat), 0, 0, Math.PI * 2); c.stroke();
        }
        for (i = 0; i < S.sparks.length; i++) {
          var sp = S.sparks[i];
          c.globalAlpha = clamp(sp.life, 0, 1);
          c.fillStyle = sp.color;
          c.beginPath(); c.arc(sp.x, sp.y, sp.size * (0.4 + 0.6 * sp.life), 0, Math.PI * 2); c.fill();
        }
        c.globalAlpha = 1;
        for (i = 0; i < S.pops.length; i++) {
          var p2 = S.pops[i];
          var a = clamp(p2.life / p2.max, 0, 1);
          c.globalAlpha = a;
          c.font = '900 ' + p2.size + 'px ' + FONT;
          c.textAlign = 'center'; c.textBaseline = 'middle';
          c.lineWidth = 5; c.strokeStyle = 'rgba(8,12,40,.72)';
          c.strokeText(p2.text, p2.x, p2.y);
          c.fillStyle = p2.color;
          c.fillText(p2.text, p2.x, p2.y);
        }
        c.globalAlpha = 1;
      }

      function addRing(x, y, z, r0, maxR, color) {
        S.rings.push({ x: x, y: y, z: z || 0, r: r0, max: maxR, life: 1, color: color });
        if (S.rings.length > 24) S.rings.shift();
      }
      function addSparks(x, y, n, color) {
        for (var i = 0; i < n; i++) {
          var ang = Math.random() * Math.PI * 2, sp = 120 + Math.random() * 300;
          S.sparks.push({ x: x, y: y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 60, life: 1, size: 2 + Math.random() * 2.6, color: color });
        }
        if (S.sparks.length > 90) S.sparks.splice(0, S.sparks.length - 90);
      }
      function addPop(x, y, text, color, size) {
        S.pops.push({ x: clamp(x, 70, W - 70), y: y, text: text, color: color || '#fff', size: size || 18, life: 1, max: 1, vy: -38 });
        if (S.pops.length > 14) S.pops.shift();
      }

      /* ── HUD / 배너 / 오버레이 ── */
      function updateHud() {
        scoreEl.textContent = String(S.scoreP);
        aiScoreEl.textContent = String(S.scoreA);
        setsEl.textContent = S.setsP + ' : ' + S.setsA;
        bestEl.textContent = String(S.best);
        bestEl.title = '최고 랠리 ' + S.best + '회';
      }
      function updateDiffUi() {
        var btns = diffEl.querySelectorAll('.pp-dif');
        for (var i = 0; i < btns.length; i++) {
          btns[i].classList.toggle('is-active', btns[i].getAttribute('data-diff') === S.diff);
        }
        diffInfoEl.textContent = DIFFS[S.diff].label + ' · ' + DIFFS[S.diff].desc;
      }
      function showBanner(text, cls, ms) {
        clearTimeout(bannerTimer);
        bannerEl.textContent = text;
        bannerEl.className = 'ac-banner' + (cls ? ' ' + cls : '');
        if (text) {
          bannerEl.classList.add('show');
          bannerTimer = setTimeout(function () { if (!destroyed) bannerEl.classList.remove('show'); }, ms || 900);
        }
      }
      function hideBanner() {
        clearTimeout(bannerTimer);
        bannerEl.classList.remove('show');
      }
      function updateRallyBest() {
        if (S.rally > S.best) {
          S.best = S.rally;
          Arcade.storage.set(BEST_KEY, S.best);
          updateHud();
        }
      }

      /* ── 사운드 ── */
      function sfx(name) { try { SND.play(name); } catch (e) {} }

      /* ── 서브 ── */
      function computeServer() {
        var total = S.scoreP + S.scoreA;
        var deuce = S.scoreP >= 10 && S.scoreA >= 10;
        var flip = deuce ? (total % 2) : (Math.floor(total / 2) % 2);
        if (flip === 0) return S.setFirstServer;
        return S.setFirstServer === 'player' ? 'ai' : 'player';
      }

      function startServe() {
        S.phase = 'serve';
        S.server = computeServer();
        S.serveTimer = S.server === 'player' ? 1.15 : 0.95;
        S.hitter = null; S.landedValid = false; S.isServe = false; S.serveOwnBounced = false;
        S.racket.armed = 0;
        var b = S.ball;
        b.x = S.server === 'player' ? S.racket.x : S.ai.x;
        b.y = S.server === 'player' ? PR_Y - 26 : AIR_Y + 26;
        b.z = 24; b.vx = 0; b.vy = 0; b.vz = 0; b.spin = 0;
        S.trail.length = 0;
        acc = 0;
        pushEvent('serve-ready', S.server);
        showBanner(S.server === 'player' ? '내 서브!' : 'AI 서브', '', 800);
      }

      function launchServe(fast) {
        if (S.phase !== 'serve') return;
        var server = S.server;
        var cfg = DIFFS[S.diff];
        var x0 = server === 'player' ? S.racket.x : S.ai.x;
        var y0 = server === 'player' ? PR_Y - 6 : AIR_Y + 6;
        var yB = server === 'player' ? NY + 150 : NY - 150;   // 자기 코트 바운드 지점
        var t1 = 0.40;
        var xB = clamp(x0 + (Math.random() - 0.5) * 50, TX0 + 70, TX1 - 70);
        var spin;
        if (server === 'player') spin = clamp(S.racket.vx / 1100, -1, 1) * 0.8;
        else spin = (Math.random() < 0.5 ? -1 : 1) * cfg.spinAmt * 0.6;
        var z0 = 90;
        var b = S.ball;
        b.x = x0; b.y = y0; b.z = z0; b.spin = spin;
        b.vx = (xB - x0) / t1;
        b.vy = (yB - y0) / t1;
        b.vz = (0.5 * GRAV * t1 * t1 - z0) / t1;
        S.phase = 'rally';
        S.hitter = server; S.landedValid = false; S.isServe = true; S.serveOwnBounced = false;
        S.rally = 0;
        acc = 0;
        S.trail.length = 0;
        pushEvent('serve', server, fast ? 'fast' : '');
        sfx('shot');
        if (server === 'player') {
          S.racket.swingAnim = 1; S.racket.armed = 0;
          if (fast) { S.racket.hitFlash = 1; }
        } else {
          S.ai.hitFlash = 1;
        }
        hideBanner();
      }

      /* ── 라켓 타격 ── */
      function launchFrom(x0, y0, z0, tx, ty, speed, spin, who) {
        var b = S.ball;
        var dx = tx - x0, dy = ty - y0;
        var t = Math.max(0.16, Math.abs(dy) / speed);
        b.x = x0; b.y = y0; b.z = z0;
        b.vx = dx / t; b.vy = dy / t;
        b.vz = (0.5 * GRAV * t * t - z0) / t;
        b.spin = spin || 0;
        S.hitter = who;
        S.landedValid = false;
        S.isServe = false;
        S.serveOwnBounced = false;
        S.trail.length = 0;
        pushEvent('hit', who, 'v=' + Math.round(speed) + ' spin=' + Math.round((spin || 0) * 100) / 100);
      }

      function playerHit() {
        var b = S.ball, r = S.racket;
        var isSmash = r.armed > 0;
        r.armed = 0;
        r.hitFlash = 1; r.swingAnim = 1;
        var swing = clamp(r.vx / 950, -1, 1);
        r.swingDir = swing >= 0 ? 1 : -1;
        var spin = Math.abs(swing) < 0.10 ? 0 : clamp(swing, -1, 1);
        var off = clamp((b.x - r.x) / RACKET_HALF, -1, 1);
        var speed = isSmash ? 1040 : 720;
        var ty, tx;
        if (isSmash) {
          ty = TY0 + 70 + Math.random() * 60;            // 깊숙한 상대 코트
          tx = b.x + off * 42 + spin * 40;
          speed += Math.abs(spin) * 50;
        } else {
          ty = NY - 150 - Math.random() * 60;            // 상대 코트 중~깊숙
          tx = b.x + off * 45 + spin * 50;
        }
        tx = clamp(tx, TX0 + 46, TX1 - 46);
        launchFrom(b.x, PR_Y, 34, tx, ty, speed, spin, 'player');
        S.rally++;
        updateRallyBest();
        // AI 반응 준비(난이도별 반응 지연·예측 오차)
        var cfg = DIFFS[S.diff];
        S.ai.react = 0;
        S.ai.reactDelay = cfg.react + Math.random() * 0.05;
        S.ai.noise = (Math.random() * 2 - 1) * cfg.noise;
        S.ai.predTimer = 0;
        // 연출 (원근 투영한 타격 지점 기준)
        var hp = project(b.x, PR_Y, 34);
        sfx('clack');
        addRing(b.x, PR_Y, 30, 12, 52, 'rgba(255,222,120,.9)');
        if (isSmash) {
          sfx('special');
          S.shake = 9;
          addSparks(hp.x, hp.y, 18, '#ffe27a');
          addPop(hp.x, hp.y - 56, '강스매시!!', '#ffe27a', 27);
        } else if (spin > 0.28) {
          addPop(hp.x, hp.y - 46, '드라이브 →', '#8be9ff', 18);
        } else if (spin < -0.28) {
          addPop(hp.x, hp.y - 46, '← 커트', '#ffb3c7', 18);
        }
        pushEvent('player-smash', 'player', isSmash ? '1' : '0');
        updateHud();
      }

      function aiHit() {
        var b = S.ball, a = S.ai, cfg = DIFFS[S.diff];
        a.hitFlash = 1;
        var isSmash = Math.random() < cfg.smash;
        var spin = (Math.random() * 2 - 1) * cfg.spinAmt;
        a.swingDir = spin >= 0 ? 1 : -1;
        var off = clamp((b.x - a.x) / cfg.reach, -1, 1);
        // 자기 스핀으로 공이 휘는 양을 미리 보정해 아웃을 줄인다
        var tx = clamp(b.x + off * 105 + (Math.random() * 2 - 1) * cfg.noise * 0.3 - spin * 60, TX0 + 44, TX1 - 44);
        var ty = NY + 190 + Math.random() * 80;
        var speed = cfg.speed;
        if (isSmash) {
          ty = TY1 - 80 - Math.random() * 60;
          tx = clamp(b.x + off * 95 - spin * 42, TX0 + 44, TX1 - 44);
          speed = S.diff === 'hard' ? 1060 : 1000;
        }
        // 난이도별 실수: 가끔 아웃/폴트
        if (Math.random() < cfg.err) {
          var e = Math.random();
          isSmash = false;
          speed = cfg.speed;
          if (e < 0.45) {
            ty = TY1 + 80 + Math.random() * 40;            // 롱(뒤로 아웃)
          } else if (e < 0.8) {
            tx = Math.random() < 0.5 ? TX0 - 90 : TX1 + 90; // 사이드 아웃
            ty = NY + 160 + Math.random() * 80;
          } else {
            ty = NY - 30 - Math.random() * 40;             // 자기 코트에 떨어져 폴트
            tx = clamp(b.x + (Math.random() * 2 - 1) * 80, TX0 + 40, TX1 - 40);
          }
        }
        tx = clamp(tx, 24, W - 24);
        launchFrom(b.x, AIR_Y, 32, tx, ty, speed, spin, 'ai');
        S.rally++;
        updateRallyBest();
        var hp = project(b.x, AIR_Y, 44);
        sfx('clack');
        addRing(b.x, AIR_Y, 32, 10, 44, 'rgba(160,200,255,.85)');
        if (isSmash) {
          S.shake = Math.max(S.shake, 7);
          addSparks(hp.x, hp.y, 14, '#ff9fb2');
          addPop(hp.x, hp.y - 36, 'AI 강스매시!', '#ff9fb2', 21);
          sfx('shot');
        }
        updateHud();
        pushEvent('ai-smash', 'ai', isSmash ? '1' : '0');
      }

      /* ── 규칙 판정 ── */
      function sideOf(y) { return y < NY ? 'ai' : 'player'; }

      function tableBounce() {
        var b = S.ball;
        var side = sideOf(b.y);
        // 서브 첫 바운드: 자기 코트에 한 번 바운드해야 한다
        if (S.isServe && !S.serveOwnBounced) {
          var serverSide = S.server === 'player' ? 'player' : 'ai';
          if (side === serverSide) {
            S.serveOwnBounced = true;
            pushEvent('serve-bounce', S.server);
            return true;
          }
          pointTo(S.server === 'player' ? 'ai' : 'player', '서브 폴트');
          return false;
        }
        var hitterSide = S.hitter === 'player' ? 'player' : 'ai';
        var receiverSide = hitterSide === 'player' ? 'ai' : 'player';
        if (!S.landedValid) {
          if (side === receiverSide) {
            S.landedValid = true;
            pushEvent('bounce-valid', S.hitter);
            return true;
          }
          // 자기 코트에 바운드 → 폴트
          var fpp = project(b.x, b.y, 0);
          addPop(fpp.x, fpp.y - 26, '폴트!', '#ffd166', 19);
          pointTo(receiverSide, hitterSide === 'player' ? '내 코트에 바운드' : 'AI 코트에 바운드');
          return false;
        }
        // 이미 유효 바운드 후 두 번째 바운드 → 리시버가 놓침
        pointTo(hitterSide, '두 번째 바운드');
        return false;
      }

      function resolveMiss(side) {
        // side: 공이 라켓 라인을 넘어간 쪽 ('player' | 'ai')
        if (S.phase !== 'rally') return;
        if (S.landedValid) {
          // 유효 타구를 리시버가 놓침 → 친 쪽 득점
          pointTo(side === 'player' ? 'ai' : 'player', side === 'player' ? '내가 놓침' : 'AI가 놓침');
        } else {
          // 코트에 바운드하지 않고 아웃 → 친 쪽 실점
          var winner = side === 'player' ? 'player' : 'ai';
          var op = project(S.ball.x, S.ball.y, Math.max(0, S.ball.z));
          addPop(op.x, op.y - 44, '아웃!', '#ffd166', 21);
          pointTo(winner, side === 'player' ? 'AI 아웃' : '내 아웃');
        }
      }

      function pointTo(who, reason) {
        if (S.phase !== 'rally') return;
        S.phase = 'point';
        S.pointTimer = 1.3;
        acc = 0;
        S.lastPoint = { who: who, reason: reason || '' };
        if (who === 'player') S.scoreP++; else S.scoreA++;
        pushEvent('point', who, reason || '');
        updateHud();
        if (who === 'player') {
          sfx('score');
          addPop(340, 566, '득점!', '#ffe27a', 36);
          addSparks(340, 566, 10, '#ffe27a');
        } else {
          sfx('wrong');
          addPop(340, 566, '실점…', '#ff8fa3', 32);
        }
        if (reason) addPop(340, 612, reason, '#dbe4ff', 16);
        // 세트·매치 종료 판정
        var p = S.scoreP, a = S.scoreA, leader = null;
        if (p >= WIN_SCORE && p - a >= 2) leader = 'player';
        else if (a >= WIN_SCORE && a - p >= 2) leader = 'ai';
        if (leader) {
          if (leader === 'player') S.setsP++; else S.setsA++;
          S.pendingSetWin = leader;
          updateHud();
          if (S.setsP >= SETS_TO_WIN || S.setsA >= SETS_TO_WIN) {
            S.matchOver = true;
            S.matchWinner = S.setsP >= SETS_TO_WIN ? 'player' : 'ai';
            S.pointTimer = 1.9;
            showBanner(S.matchWinner === 'player' ? '🏆 경기 승리!' : '😢 경기 패배…', S.matchWinner === 'player' ? 'clear' : 'boss', 1700);
            sfx(S.matchWinner === 'player' ? 'fanfare' : 'lose');
            pushEvent('match-end', S.matchWinner, S.setsP + '-' + S.setsA);
          } else {
            showBanner(leader === 'player' ? '세트 획득!' : '세트 내줌…', leader === 'player' ? 'clear' : 'boss', 1400);
            sfx(leader === 'player' ? 'clear' : 'alert');
            pushEvent('set-end', leader, S.setsP + '-' + S.setsA);
          }
        }
        S.ball.vx = 0; S.ball.vy = 0; S.ball.spin = 0;
      }

      function showOverlay() {
        var won = S.matchWinner === 'player';
        ovTitle.textContent = won ? '🏆 경기 승리!' : '😢 경기 패배…';
        ovSub.textContent = '세트 ' + S.setsP + ' : ' + S.setsA + ' · ' + DIFFS[S.diff].label + ' AI · 최고 랠리 ' + S.best + '회';
        if (S.best > S.bestBefore && S.best > 0) {
          newRecEl.hidden = false;
          newRecEl.textContent = '🏆 최고 랠리 ' + S.best + '회!';
        } else {
          newRecEl.hidden = true;
          newRecEl.textContent = '';
        }
        overlay.classList.add('show');
        updateHud();
      }

      function afterPoint() {
        hideBanner();
        S.rally = 0;
        if (S.matchOver) {
          S.phase = 'over';
          pushEvent('over', S.matchWinner);
          showOverlay();
          return;
        }
        if (S.pendingSetWin) {
          S.setNum++;
          S.scoreP = 0; S.scoreA = 0;
          S.setFirstServer = S.setFirstServer === 'player' ? 'ai' : 'player';
          S.pendingSetWin = null;
          updateHud();
        }
        startServe();
      }

      function newMatch(diff) {
        if (diff && DIFFS[diff]) S.diff = diff;
        S.scoreP = 0; S.scoreA = 0;
        S.setsP = 0; S.setsA = 0;
        S.setNum = 1;
        S.setFirstServer = 'player';
        S.matchOver = false; S.matchWinner = null; S.pendingSetWin = null;
        S.rally = 0;
        S.bestBefore = S.best;
        S.lastPoint = null;
        S.racket.x = 340; S.racket.targetX = 340; S.racket.vx = 0; S.racket.armed = 0; S.racket.swingAnim = 0; S.racket.hitFlash = 0; S.racket.swingDir = 1;
        S.ai.x = 340; S.ai.targetX = 340; S.ai.vx = 0; S.ai.hitFlash = 0; S.ai.swingDir = 1;
        S.rings.length = 0; S.sparks.length = 0; S.pops.length = 0; S.trail.length = 0;
        S.shake = 0; S.netShake = 0;
        overlay.classList.remove('show');
        hideBanner();
        updateDiffUi();
        updateHud();
        pushEvent('new-match', null, S.diff);
        startServe();
      }

      /* ── AI 예측(도착 x) ── */
      function predictArrivalX() {
        var b = S.ball, cfg = DIFFS[S.diff];
        var x = b.x, y = b.y, z = b.z, vx = b.vx, vy = b.vy, vz = b.vz;
        var spin = b.spin * cfg.spinRead;
        var dt = 1 / 60;
        for (var i = 0; i < 220; i++) {
          var py = y;
          if (z > 0 || vz > 0) { vz -= GRAV * dt; z += vz * dt; }
          if (z > 0 && spin) { vx += spin * SPIN_ACC * dt; spin *= Math.exp(-0.42 * dt); }
          x += vx * dt; y += vy * dt;
          if (z <= 0 && vz < 0) {
            z = 0; vz = -vz * BOUNCE_E;
            if (Math.abs(spin) > 0.01) { vx += spin * 110; spin *= 0.78; }
          }
          if (py > AIR_Y && y <= AIR_Y) return x;
          if (y < -60 || x < -80 || x > W + 80) return x;
        }
        return x;
      }

      /* ── 플레이어 라켓 · AI 라켓 ── */
      function updatePlayerRacket(dt) {
        var r = S.racket;
        var px = r.x;
        if (S.pointer.keyL) r.targetX -= 680 * dt;
        if (S.pointer.keyR) r.targetX += 680 * dt;
        r.targetX = clamp(r.targetX, RACKET_MIN, RACKET_MAX);
        var k = 1 - Math.exp(-dt * 26);
        var nx = r.x + (r.targetX - r.x) * k;
        var v = (nx - px) / Math.max(dt, 0.0001);
        v = clamp(v, -1800, 1800);
        nx = clamp(px + v * dt, RACKET_MIN, RACKET_MAX);
        r.vx = r.vx * 0.70 + v * 0.30;
        r.x = nx;
        if (r.armed > 0) r.armed = Math.max(0, r.armed - dt);
        if (r.swingAnim > 0) r.swingAnim = Math.max(0, r.swingAnim - dt * 3.2);
        if (r.hitFlash > 0) r.hitFlash = Math.max(0, r.hitFlash - dt * 4);
      }

      function updateAI(dt) {
        var a = S.ai, cfg = DIFFS[S.diff];
        var px = a.x;
        var target;
        if (S.phase === 'rally' && S.hitter === 'player' && S.ball.vy < 0) {
          a.react += dt;
          if (a.react >= a.reactDelay) {
            a.predTimer -= dt;
            if (a.predTimer <= 0) {
              a.predTimer = 0.06;
              a.targetX = clamp(predictArrivalX() + a.noise, 36, W - 36);
            }
          }
          target = a.targetX;
        } else if (S.phase === 'serve' && S.server === 'ai') {
          target = 340 + Math.sin(S.time * 2.2) * 40;
        } else {
          // 공이 멀어지면 중앙으로 천천히 복귀
          target = 340;
        }
        var maxMove = (S.phase === 'rally' && S.hitter === 'player' ? cfg.move : cfg.move * 0.5) * dt;
        var d = target - a.x;
        if (Math.abs(d) <= maxMove) a.x = target;
        else a.x += d > 0 ? maxMove : -maxMove;
        a.x = clamp(a.x, 36, W - 36);
        a.vx = (a.x - px) / Math.max(dt, 0.0001);
        if (a.hitFlash > 0) a.hitFlash = Math.max(0, a.hitFlash - dt * 4);
      }

      function updateEffects(dt) {
        S.time += dt;
        var i;
        for (i = S.trail.length - 1; i >= 0; i--) {
          S.trail[i].life -= dt * 2.4;
          if (S.trail[i].life <= 0) S.trail.splice(i, 1);
        }
        for (i = S.rings.length - 1; i >= 0; i--) {
          var r = S.rings[i];
          r.r += (r.max - r.r) * Math.min(1, dt * 9);
          r.life -= dt * 2.6;
          if (r.life <= 0) S.rings.splice(i, 1);
        }
        for (i = S.sparks.length - 1; i >= 0; i--) {
          var sp = S.sparks[i];
          sp.vy += 520 * dt;
          sp.x += sp.vx * dt; sp.y += sp.vy * dt;
          sp.life -= dt * 2.2;
          if (sp.life <= 0) S.sparks.splice(i, 1);
        }
        for (i = S.pops.length - 1; i >= 0; i--) {
          var p = S.pops[i];
          p.y += p.vy * dt;
          p.vy *= Math.pow(0.15, dt);
          p.life -= dt * 1.35;
          if (p.life <= 0) S.pops.splice(i, 1);
        }
        if (S.shake > 0.2) S.shake *= Math.pow(0.0012, dt); else S.shake = 0;
        if (S.netShake > 0) S.netShake = Math.max(0, S.netShake - dt * 2.2);
        // 공 궤적 기록
        if (S.phase === 'rally') {
          var b = S.ball;
          S.trail.push({ x: b.x, y: b.y, z: b.z, life: 1, spin: b.spin });
          if (S.trail.length > 20) S.trail.shift();
        }
      }

      /* ── 물리 스텝 ── */
      function physicsStep(dt) {
        var b = S.ball, cfg = DIFFS[S.diff];
        var prevY = b.y;
        // 수직 운동(중력)
        if (b.z > 0 || b.vz > 0) {
          b.vz -= GRAV * dt;
          b.z += b.vz * dt;
          if (b.z < 0) b.z = 0;
        }
        // 좌우 스핀(마그누스 효과): 공중에서 좌우로 휜다
        if (b.z > 0 && Math.abs(b.spin) > 0.001) {
          b.vx += b.spin * SPIN_ACC * dt;
          b.spin *= Math.exp(-0.42 * dt);
        }
        b.x += b.vx * dt;
        b.y += b.vy * dt;

        // 1) 네트 걸림
        if ((prevY - NY) * (b.y - NY) < 0 && b.x > TX0 - 10 && b.x < TX1 + 10) {
          if (b.z < NET_H) {
            S.netShake = 1;
            sfx('cushion');
            addRing(b.x, NY, 16, 10, 44, 'rgba(255,255,255,.9)');
            if (S.hitter === 'player') { var np = project(b.x, NY, 40); addPop(np.x, np.y - 32, '네트!', '#ffd166', 21); }
            pushEvent('net', S.hitter);
            pointTo(S.hitter === 'player' ? 'ai' : 'player', S.hitter === 'player' ? '네트에 걸림' : 'AI 네트');
            return;
          }
        }
        // 2) 테이블/바닥 바운드
        if (b.z <= 0 && b.vz < 0) {
          b.z = 0;
          var onTable = (b.x >= TX0 && b.x <= TX1 && b.y >= TY0 && b.y <= TY1);
          if (onTable) {
            sfx('place');                       // 탁!
            addRing(b.x, b.y, 0, 8, 36, 'rgba(255,255,255,.88)');
            if (!tableBounce()) return;
            b.vz = Math.max(40, -b.vz * BOUNCE_E);
            if (Math.abs(b.spin) > 0.01) {
              b.vx += b.spin * 110;             // 스핀 킥
              b.spin *= 0.78;
            }
            b.vx *= 0.985; b.vy *= 0.985;
          } else {
            // 코트 밖 바닥 → 아웃/놓침
            sfx('cushion');
            addRing(b.x, b.y, FLOOR_Z, 8, 34, 'rgba(255,220,120,.8)');
            pushEvent('floor', S.hitter);
            if (S.phase === 'rally') resolveMiss(b.vy > 0 ? 'player' : 'ai');
            return;
          }
        }
        // 3) 라켓 라인 통과 판정
        if (b.vy > 0 && prevY < PR_Y && b.y >= PR_Y) {
          if (S.landedValid && S.hitter === 'ai' && Math.abs(b.x - S.racket.x) <= RACKET_HALF + BALL_R) {
            b.y = PR_Y;
            playerHit();
            return;
          }
          resolveMiss('player');
          return;
        }
        if (b.vy < 0 && prevY > AIR_Y && b.y <= AIR_Y) {
          if (S.landedValid && S.hitter === 'player' && Math.abs(b.x - S.ai.x) <= cfg.reach + BALL_R) {
            b.y = AIR_Y;
            aiHit();
            return;
          }
          resolveMiss('ai');
          return;
        }
        // 4) 화면 밖
        if (b.x < -20 || b.x > W + 20 || b.y < -40 || b.y > H + 40) {
          if (S.phase === 'rally') resolveMiss(b.vy > 0 ? 'player' : 'ai');
        }
      }

      /* ── 프레임 스텝 ── */
      function step(dt) {
        if (dt <= 0) return;
        if (S.phase !== 'over') updatePlayerRacket(dt);
        updateAI(dt);
        updateEffects(dt);
        if (S.phase === 'serve') {
          // 서브 대기 중 공은 서버 라켓 위에서 통통 튄다
          var b = S.ball;
          b.x = S.server === 'player' ? S.racket.x : S.ai.x;
          b.y = (S.server === 'player' ? PR_Y - 26 : AIR_Y + 26) - (S.server === 'player' ? 1 : -1) * Math.abs(Math.sin(S.time * 5.5)) * 10;
          b.z = 22 + Math.abs(Math.sin(S.time * 5.5)) * 16;
          S.serveTimer -= dt;
          if (S.serveTimer <= 0) launchServe(false);
        } else if (S.phase === 'rally') {
          acc += dt;
          var n = 0;
          while (acc >= DT && n < 24 && S.phase === 'rally') {
            physicsStep(DT);
            acc -= DT; n++;
          }
          if (n >= 24) acc = 0;
        } else if (S.phase === 'point') {
          S.pointTimer -= dt;
          if (S.pointTimer <= 0) afterPoint();
        }
      }

      /* ── 입력: 강스매시 ── */
      function triggerSmash() {
        if (S.phase === 'over') return;
        if (S.phase === 'serve') {
          if (S.server === 'player' && S.serveTimer < 0.9) launchServe(true);
          return;
        }
        if (S.phase !== 'rally') return;
        var r = S.racket, b = S.ball;
        r.swingAnim = 1;
        var rp = project(r.x, PR_Y, 30);
        if (r.armed > 0) return;
        if (b.vy > 0 && b.y > NY && b.y < PR_Y - 6 && S.hitter === 'ai') {
          var dist = PR_Y - b.y;
          if (dist <= 460) {
            // 공이 라켓에 닿을 때까지 스매시 준비 유지
            r.armed = Math.max(0.42, dist / Math.max(140, Math.abs(b.vy)) + 0.24);
            addPop(rp.x, rp.y - 64, '스매시 준비!', '#ffe27a', 17);
            sfx('select');
          } else {
            addPop(rp.x, rp.y - 64, '조금 더 기다려!', '#cfe0ff', 15);
          }
        } else if (S.hitter === 'player') {
          addPop(rp.x, rp.y - 64, '상대 공을 기다려!', '#cfe0ff', 15);
        }
      }

      /* ── 배경 캔버스 ── */
      var bgCanvas = buildBackground();

      function draw() {
        var c = ctx;
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.fillStyle = '#04081e';
        c.fillRect(0, 0, W, H);
        c.save();
        if (S.shake > 0.2) {
          c.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
        }
        c.drawImage(bgCanvas, 0, 0);
        // 먼 곳 → 가까운 곳: 상대 AI → 탁구대 → (네트 뒤 공) → 네트 → (네트 앞 공) → 내 라켓 → 이펙트
        drawAIFigure(c);
        drawTable(c);
        drawBall(c, 'back');
        drawNet(c);
        drawBall(c, 'front');
        drawPlayerRacket(c);
        drawEffects(c);
        // 서브 대기 안내
        if (S.phase === 'serve') {
          var msg = S.server === 'player' ? '내 서브! (Space/클릭)' : 'AI 서브…';
          var mw = 240, mx = 340 - mw / 2, my = 716;
          c.fillStyle = 'rgba(8,12,40,.62)';
          rr(c, mx, my - 17, mw, 34, 17); c.fill();
          c.strokeStyle = S.server === 'player' ? 'rgba(255,226,122,.75)' : 'rgba(170,200,255,.6)';
          c.lineWidth = 1.6;
          rr(c, mx, my - 17, mw, 34, 17); c.stroke();
          c.font = '900 15px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillStyle = S.server === 'player' ? 'rgba(255,226,122,.98)' : 'rgba(200,220,255,.95)';
          c.fillText(msg, 340, my + 1);
        }
        c.restore();
      }

      function frame(ts) {
        if (destroyed) return;
        if (!lastTs) lastTs = ts;
        var dt = Math.min(0.05, (ts - lastTs) / 1000);
        lastTs = ts;
        if (dt < 0) dt = 0;
        if (!manual && dt > 0) step(dt);
        draw();
        raf = window.requestAnimationFrame(frame);
      }

      /* ── 입력 연결 ── */
      function pointerToCanvasX(e) {
        var rect = canvas.getBoundingClientRect();
        if (!rect.width) return S.racket.targetX;
        return (e.clientX - rect.left) / rect.width * W;
      }
      canvas.addEventListener('pointermove', function (e) {
        if (e.pointerType === 'touch' && e.buttons === 0 && !e.pressure) return;
        var x = pointerToCanvasX(e);
        S.racket.targetX = screenToRacketX(x);
      }, { signal: ac.signal });
      canvas.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        var x = pointerToCanvasX(e);
        S.racket.targetX = screenToRacketX(x);
        triggerSmash();
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      }, { signal: ac.signal });
      canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); }, { signal: ac.signal });

      window.addEventListener('keydown', function (e) {
        if (!document.body.contains(canvas)) return;
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
          S.pointer.keyL = true; e.preventDefault();
        } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
          S.pointer.keyR = true; e.preventDefault();
        } else if (e.key === ' ' || e.key === 'Spacebar' || e.key === 'Enter') {
          if (!e.repeat) triggerSmash();
          e.preventDefault();
        }
      }, { signal: ac.signal });
      window.addEventListener('keyup', function (e) {
        if (!document.body.contains(canvas)) return;
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') S.pointer.keyL = false;
        else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') S.pointer.keyR = false;
      }, { signal: ac.signal });
      window.addEventListener('blur', function () {
        S.pointer.keyL = false; S.pointer.keyR = false;
      }, { signal: ac.signal });

      function bindHold(btn, side) {
        btn.addEventListener('pointerdown', function (e) {
          e.preventDefault();
          S.pointer[side] = true;
          try { btn.setPointerCapture(e.pointerId); } catch (err) {}
        }, { signal: ac.signal });
        var stop = function () { S.pointer[side] = false; };
        btn.addEventListener('pointerup', stop, { signal: ac.signal });
        btn.addEventListener('pointercancel', stop, { signal: ac.signal });
        btn.addEventListener('pointerleave', stop, { signal: ac.signal });
        btn.addEventListener('lostpointercapture', stop, { signal: ac.signal });
      }
      bindHold(leftBtn, 'keyL');
      bindHold(rightBtn, 'keyR');
      smashBtn.addEventListener('click', function () { triggerSmash(); smashBtn.blur(); }, { signal: ac.signal });

      diffEl.addEventListener('click', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('.pp-dif') : null;
        if (!btn || !diffEl.contains(btn)) return;
        var d = btn.getAttribute('data-diff');
        if (!DIFFS[d]) return;
        sfx('select');
        newMatch(d);
      }, { signal: ac.signal });
      newBtn.addEventListener('click', function () { sfx('select'); newMatch(); newBtn.blur(); }, { signal: ac.signal });
      retryBtn.addEventListener('click', function () { newMatch(); retryBtn.blur(); }, { signal: ac.signal });

      /* ── 시작 ── */
      updateDiffUi();
      updateHud();
      newMatch('mid');
      draw();
      raf = window.requestAnimationFrame(frame);

      return {
        destroy: function () {
          destroyed = true;
          clearTimeout(bannerTimer);
          if (raf) window.cancelAnimationFrame(raf);
          try { ac.abort(); } catch (e) {}
        }
      };
    }
  });
})();
