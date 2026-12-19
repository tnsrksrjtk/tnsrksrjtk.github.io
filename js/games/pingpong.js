/* 동구 아케이드 — 동구 스매시 탁구 (스핀·드라이브·강스매시 AI 랠리) */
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
    desc: '마우스 스윙으로 드라이브·커트 스핀을 걸고, 타이밍 맞춰 강스매시! 초급·중급·고급 AI와 11점제 3판 2선승 랠리 승부.',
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
            '<p class="pp-hint">마우스·터치 <b>드래그</b>(또는 <b>← →</b>)로 라켓을 움직이고, 공을 칠 때 <b>좌우로 휘두르면</b> 드라이브·커트 스핀이 걸려 공이 휘며 날아가요. 공이 바운드해 다가올 때 <b>클릭 · Space · 💥 강스매시</b>를 누르면 빠른 <b>강스매시</b>! 상대 코트를 벗어나면 <b>아웃</b>, 네트에 걸리면 <b>실점</b>입니다.</p>' +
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
        racket: { x: 340, targetX: 340, vx: 0, armed: 0, swingAnim: 0, hitFlash: 0 },
        ai: { x: 340, targetX: 340, vx: 0, react: 0, reactDelay: 0, noise: 0, predTimer: 0, hitFlash: 0 },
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

      /* ── 정적 배경(코트·탁구대) 1회 렌더 ── */
      function buildBackground() {
        var cv = document.createElement('canvas');
        cv.width = W; cv.height = H;
        var c = cv.getContext('2d');
        // 초록 코트 바닥
        var g = c.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#12804d'); g.addColorStop(0.5, '#1b9c61'); g.addColorStop(1, '#0d6840');
        c.fillStyle = g; c.fillRect(0, 0, W, H);
        // 바닥 격자 무늬
        c.strokeStyle = 'rgba(255,255,255,.045)'; c.lineWidth = 2;
        for (var i = 0; i <= W; i += 68) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, H); c.stroke(); }
        for (var j = 0; j <= H; j += 68) { c.beginPath(); c.moveTo(0, j); c.lineTo(W, j); c.stroke(); }
        // 구석 문구
        c.font = '900 13px ' + FONT; c.fillStyle = 'rgba(255,255,255,.34)'; c.textBaseline = 'middle';
        c.textAlign = 'left'; c.fillText('DONG-GU ARCADE · TABLE TENNIS', 22, 30);
        c.textAlign = 'right'; c.fillText('SMASH PING PONG', W - 22, 30);
        // 탁구대 그림자
        c.fillStyle = 'rgba(0,0,0,.30)';
        rr(c, TX0 - 12, TY0 + 8, (TX1 - TX0) + 24, (TY1 - TY0) + 30, 22); c.fill();
        // 외곽 프레임(짙은 남색)
        var fg = c.createLinearGradient(TX0 - 18, 0, TX1 + 18, 0);
        fg.addColorStop(0, '#081d47'); fg.addColorStop(0.5, '#16418e'); fg.addColorStop(1, '#081d47');
        c.fillStyle = fg;
        rr(c, TX0 - 18, TY0 - 18, (TX1 - TX0) + 36, (TY1 - TY0) + 36, 20); c.fill();
        // 파란 테이블
        var tg = c.createLinearGradient(0, TY0, 0, TY1);
        tg.addColorStop(0, '#2c74ea'); tg.addColorStop(0.5, '#2060cf'); tg.addColorStop(1, '#1848a6');
        c.fillStyle = tg;
        rr(c, TX0, TY0, TX1 - TX0, TY1 - TY0, 9); c.fill();
        // 유리 같은 하이라이트
        var hl = c.createLinearGradient(0, TY0, 0, TY0 + 120);
        hl.addColorStop(0, 'rgba(255,255,255,.16)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = hl; c.fillRect(TX0 + 3, TY0 + 3, TX1 - TX0 - 6, 120);
        // 흰 라인(테두리 · 센터라인 · 네트라인)
        c.strokeStyle = 'rgba(255,255,255,.94)'; c.lineWidth = 4; c.lineJoin = 'round';
        c.strokeRect(TX0 + 5, TY0 + 5, TX1 - TX0 - 10, TY1 - TY0 - 10);
        c.lineWidth = 3;
        c.beginPath(); c.moveTo((TX0 + TX1) / 2, TY0 + 7); c.lineTo((TX0 + TX1) / 2, TY1 - 7); c.stroke();
        c.beginPath(); c.moveTo(TX0 + 7, NY); c.lineTo(TX1 - 7, NY); c.stroke();
        // 네트 옆 포스트 설치면
        c.fillStyle = 'rgba(0,0,0,.18)';
        c.beginPath(); c.arc(TX0 - 18, NY, 11, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.arc(TX1 + 18, NY, 11, 0, Math.PI * 2); c.fill();
        return cv;
      }

      /* ── 그리기: 네트 ── */
      function drawNet(c) {
        var sh = S.netShake > 0 ? Math.sin(S.time * 46) * S.netShake * 4 : 0;
        // 네트 그림자
        c.fillStyle = 'rgba(0,0,0,.24)';
        c.fillRect(TX0 - 14, NY + 5, TX1 - TX0 + 28, 10);
        c.save();
        c.translate(sh, 0);
        // 메시
        c.fillStyle = 'rgba(255,255,255,.26)';
        c.fillRect(TX0 - 14, NY - 9, TX1 - TX0 + 28, 18);
        c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.1;
        var x, y;
        for (x = TX0 - 14; x <= TX1 + 14; x += 9) {
          c.beginPath(); c.moveTo(x, NY - 9); c.lineTo(x, NY + 9); c.stroke();
        }
        for (y = -9; y <= 9; y += 6) {
          c.beginPath(); c.moveTo(TX0 - 14, NY + y); c.lineTo(TX1 + 14, NY + y); c.stroke();
        }
        // 상단 흰 테이프
        c.fillStyle = '#f8fbff';
        c.fillRect(TX0 - 14, NY - 12, TX1 - TX0 + 28, 4.5);
        // 포스트
        c.fillStyle = '#e9effc'; c.strokeStyle = '#0a2456'; c.lineWidth = 2;
        rr(c, TX0 - 26, NY - 15, 14, 30, 6); c.fill(); c.stroke();
        rr(c, TX1 + 12, NY - 15, 14, 30, 6); c.fill(); c.stroke();
        c.restore();
      }

      /* ── 그리기: 라켓 ── */
      function drawRacket(c, x, y, isPlayer, tilt, flash, armed) {
        var pulse = 0.5 + 0.5 * Math.sin(S.time * 22);
        c.save();
        c.translate(x, y);
        // 그림자
        c.fillStyle = 'rgba(0,0,0,.30)';
        c.beginPath(); c.ellipse(0, 9, isPlayer ? 56 : 52, 15, 0, 0, Math.PI * 2); c.fill();
        // 강스매시 준비 오라
        if (armed && isPlayer) {
          c.strokeStyle = 'rgba(255,216,90,' + (0.5 + 0.4 * pulse).toFixed(2) + ')';
          c.lineWidth = 5;
          c.beginPath(); c.ellipse(0, 0, 65 + pulse * 5, 25 + pulse * 3, 0, 0, Math.PI * 2); c.stroke();
        }
        if (armed && !isPlayer) {
          c.strokeStyle = 'rgba(255,110,130,' + (0.35 + 0.3 * pulse).toFixed(2) + ')';
          c.lineWidth = 4;
          c.beginPath(); c.ellipse(0, 0, 62 + pulse * 4, 23 + pulse * 3, 0, 0, Math.PI * 2); c.stroke();
        }
        c.rotate(tilt);
        var half = isPlayer ? 56 : 52;
        // 손잡이(나무)
        c.fillStyle = '#d9a55b'; c.strokeStyle = '#6b3d12'; c.lineWidth = 2;
        rr(c, -9, isPlayer ? 15 : -47, 18, 32, 6); c.fill(); c.stroke();
        // 러버(블레이드)
        var rg = c.createLinearGradient(0, -18, 0, 18);
        if (isPlayer) { rg.addColorStop(0, '#ff6b78'); rg.addColorStop(0.55, '#e2314c'); rg.addColorStop(1, '#b31830'); }
        else { rg.addColorStop(0, '#5a6898'); rg.addColorStop(0.55, '#333e66'); rg.addColorStop(1, '#1a2140'); }
        c.fillStyle = rg;
        c.beginPath(); c.ellipse(0, 0, half, 18, 0, 0, Math.PI * 2); c.fill();
        c.lineWidth = 2.5; c.strokeStyle = isPlayer ? '#ffe3e7' : '#c3d0ff'; c.stroke();
        // 안쪽 링
        c.beginPath(); c.ellipse(0, 0, half - 8, 11, 0, 0, Math.PI * 2);
        c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 1.5; c.stroke();
        if (flash > 0) {
          c.globalAlpha = Math.min(1, flash);
          c.fillStyle = 'rgba(255,255,255,.85)';
          c.beginPath(); c.ellipse(0, 0, half, 18, 0, 0, Math.PI * 2); c.fill();
          c.globalAlpha = 1;
        }
        c.restore();
        // 이름표(손잡이 옆)
        c.font = '900 12px ' + FONT; c.textAlign = 'left'; c.textBaseline = 'middle';
        c.fillStyle = isPlayer ? '#ffe0e4' : '#cdd9ff';
        var lx = x + 68 > W - 16 ? x - 72 : x + 18;
        c.fillText(isPlayer ? '나' : 'AI', lx, isPlayer ? y + 30 : y - 30);
        c.textAlign = 'center';
      }

      /* ── 그리기: 공 + 그림자 + 궤적 ── */
      function drawBall(c) {
        var b = S.ball;
        var active = S.phase === 'rally' || S.phase === 'point' || S.phase === 'serve' || S.phase === 'over';
        if (!active) return;
        // 그림자 (높이에 따라 흐려지고 살짝 밀림)
        var shAlpha = clamp(0.34 - b.z * 0.0012, 0.10, 0.34);
        var shX = b.x + b.z * 0.05;
        var shY = b.y + 8 + b.z * 0.05;
        c.fillStyle = 'rgba(0,0,0,' + shAlpha.toFixed(3) + ')';
        c.beginPath();
        c.ellipse(shX, shY, BALL_R * (1 + b.z * 0.0018), BALL_R * 0.55 * (1 + b.z * 0.001), 0, 0, Math.PI * 2);
        c.fill();
        // 궤적(스핀 방향 색)
        var i;
        for (i = 0; i < S.trail.length; i++) {
          var t = S.trail[i];
          var a = t.life * 0.42;
          if (a <= 0.02) continue;
          var tc = t.spin > 0.2 ? '120,226,255' : t.spin < -0.2 ? '255,150,180' : '255,240,200';
          c.fillStyle = 'rgba(' + tc + ',' + a.toFixed(3) + ')';
          c.beginPath();
          c.arc(t.x, t.y, BALL_R * (0.35 + 0.55 * t.life), 0, Math.PI * 2);
          c.fill();
        }
        // 공 본체
        var by = b.y - b.z * 0.30;
        var br = BALL_R * (1 + b.z * 0.0012);
        var g = c.createRadialGradient(b.x - br * 0.36, by - br * 0.4, br * 0.12, b.x, by, br * 1.08);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#fff6dc'); g.addColorStop(1, '#ffb340');
        c.beginPath(); c.arc(b.x, by, br, 0, Math.PI * 2);
        c.fillStyle = g; c.fill();
        c.lineWidth = 1.6; c.strokeStyle = 'rgba(150,84,0,.55)'; c.stroke();
        // 스핀 회전 표시(공 둘레 곡선 화살표)
        if (S.phase === 'rally' && Math.abs(b.spin) > 0.22) {
          var dir = b.spin > 0 ? 1 : -1;
          c.strokeStyle = b.spin > 0 ? 'rgba(120,226,255,' + Math.min(0.95, 0.35 + Math.abs(b.spin) * 0.6).toFixed(2) + ')' : 'rgba(255,150,180,' + Math.min(0.95, 0.35 + Math.abs(b.spin) * 0.6).toFixed(2) + ')';
          c.lineWidth = 3; c.lineCap = 'round';
          c.beginPath();
          c.arc(b.x, by, br + 7, dir > 0 ? -Math.PI * 0.85 : Math.PI * 0.15, dir > 0 ? -Math.PI * 0.15 : Math.PI * 0.85, dir < 0);
          c.stroke();
          // 화살촉
          var ang = dir > 0 ? -Math.PI * 0.15 : Math.PI * 0.85;
          var ax = b.x + Math.cos(ang) * (br + 7), ay = by + Math.sin(ang) * (br + 7);
          c.beginPath();
          if (dir > 0) { c.moveTo(ax + 5, ay + 4); c.lineTo(ax - 3, ay + 5); c.lineTo(ax + 2, ay - 4); }
          else { c.moveTo(ax - 5, ay - 4); c.lineTo(ax + 3, ay - 5); c.lineTo(ax - 2, ay + 4); }
          c.closePath(); c.fillStyle = c.strokeStyle; c.fill();
          c.lineCap = 'butt';
        }
      }

      /* ── 그리기: 이펙트 ── */
      function drawEffects(c) {
        var i;
        for (i = 0; i < S.rings.length; i++) {
          var r = S.rings[i];
          c.globalAlpha = clamp(r.life, 0, 1);
          c.strokeStyle = r.color; c.lineWidth = 3;
          c.beginPath(); c.ellipse(r.x, r.y, r.r, r.r * 0.62, 0, 0, Math.PI * 2); c.stroke();
        }
        for (i = 0; i < S.sparks.length; i++) {
          var sp = S.sparks[i];
          c.globalAlpha = clamp(sp.life, 0, 1);
          c.fillStyle = sp.color;
          c.beginPath(); c.arc(sp.x, sp.y, sp.size * (0.4 + 0.6 * sp.life), 0, Math.PI * 2); c.fill();
        }
        c.globalAlpha = 1;
        for (i = 0; i < S.pops.length; i++) {
          var p = S.pops[i];
          var a = clamp(p.life / p.max, 0, 1);
          c.globalAlpha = a;
          c.font = '900 ' + p.size + 'px ' + FONT;
          c.textAlign = 'center'; c.textBaseline = 'middle';
          c.lineWidth = 5; c.strokeStyle = 'rgba(8,12,40,.72)';
          c.strokeText(p.text, p.x, p.y);
          c.fillStyle = p.color;
          c.fillText(p.text, p.x, p.y);
        }
        c.globalAlpha = 1;
      }

      function addRing(x, y, r0, maxR, color) {
        S.rings.push({ x: x, y: y, r: r0, max: maxR, life: 1, color: color });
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
        // 연출
        sfx('clack');
        addRing(b.x, PR_Y, 12, 48, 'rgba(255,222,120,.9)');
        if (isSmash) {
          sfx('special');
          S.shake = 9;
          addSparks(b.x, PR_Y, 18, '#ffe27a');
          addPop(b.x, PR_Y - 56, '강스매시!!', '#ffe27a', 27);
        } else if (spin > 0.28) {
          addPop(b.x, PR_Y - 46, '드라이브 →', '#8be9ff', 18);
        } else if (spin < -0.28) {
          addPop(b.x, PR_Y - 46, '← 커트', '#ffb3c7', 18);
        }
        pushEvent('player-smash', 'player', isSmash ? '1' : '0');
        updateHud();
      }

      function aiHit() {
        var b = S.ball, a = S.ai, cfg = DIFFS[S.diff];
        a.hitFlash = 1;
        var isSmash = Math.random() < cfg.smash;
        var spin = (Math.random() * 2 - 1) * cfg.spinAmt;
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
        sfx('clack');
        addRing(b.x, AIR_Y, 10, 42, 'rgba(160,200,255,.85)');
        if (isSmash) {
          S.shake = Math.max(S.shake, 7);
          addSparks(b.x, AIR_Y, 14, '#ff9fb2');
          addPop(b.x, AIR_Y + 52, 'AI 강스매시!', '#ff9fb2', 21);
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
          addPop(b.x, b.y - 26, '폴트!', '#ffd166', 19);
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
          addPop(clamp(S.ball.x, 90, W - 90), side === 'player' ? PR_Y - 60 : AIR_Y + 74, '아웃!', '#ffd166', 21);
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
          addPop(340, 420, '득점!', '#ffe27a', 36);
          addSparks(340, 430, 10, '#ffe27a');
        } else {
          sfx('wrong');
          addPop(340, 420, '실점…', '#ff8fa3', 32);
        }
        if (reason) addPop(340, 472, reason, '#dbe4ff', 16);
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
        S.racket.x = 340; S.racket.targetX = 340; S.racket.vx = 0; S.racket.armed = 0; S.racket.swingAnim = 0; S.racket.hitFlash = 0;
        S.ai.x = 340; S.ai.targetX = 340; S.ai.vx = 0; S.ai.hitFlash = 0;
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
        r.targetX = clamp(r.targetX, 36, W - 36);
        var k = 1 - Math.exp(-dt * 26);
        var nx = r.x + (r.targetX - r.x) * k;
        var v = (nx - px) / Math.max(dt, 0.0001);
        v = clamp(v, -1800, 1800);
        nx = clamp(px + v * dt, 36, W - 36);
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
          S.trail.push({ x: b.x, y: b.y - b.z * 0.30, life: 1, spin: b.spin });
          if (S.trail.length > 16) S.trail.shift();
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
            addRing(b.x, NY, 10, 42, 'rgba(255,255,255,.9)');
            if (S.hitter === 'player') addPop(b.x, NY - 28, '네트!', '#ffd166', 21);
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
            addRing(b.x, b.y, 8, 36, 'rgba(255,255,255,.88)');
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
            addRing(b.x, b.y, 8, 30, 'rgba(255,220,120,.8)');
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
        if (r.armed > 0) return;
        if (b.vy > 0 && b.y > NY && b.y < PR_Y - 6 && S.hitter === 'ai') {
          var dist = PR_Y - b.y;
          if (dist <= 460) {
            // 공이 라켓에 닿을 때까지 스매시 준비 유지
            r.armed = Math.max(0.42, dist / Math.max(140, Math.abs(b.vy)) + 0.24);
            addPop(r.x, PR_Y - 44, '스매시 준비!', '#ffe27a', 17);
            sfx('select');
          } else {
            addPop(r.x, PR_Y - 44, '조금 더 기다려!', '#cfe0ff', 15);
          }
        } else if (S.hitter === 'player') {
          addPop(r.x, PR_Y - 44, '상대 공을 기다려!', '#cfe0ff', 15);
        }
      }

      /* ── 배경 캔버스 ── */
      var bgCanvas = buildBackground();

      function draw() {
        var c = ctx;
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.clearRect(0, 0, W, H);
        c.save();
        if (S.shake > 0.2) {
          c.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
        }
        c.drawImage(bgCanvas, 0, 0);
        // 공이 코트에 있을 때 공의 그림자가 먼저(배경 위) 그려지도록 공은 나중에
        drawNet(c);
        drawBall(c);
        var rtilt = clamp(S.racket.vx / 2400, -0.4, 0.4) + (S.racket.swingAnim > 0 ? -0.28 * S.racket.swingAnim : 0);
        var atilt = clamp(S.ai.vx / 2400, -0.35, 0.35);
        drawRacket(c, S.ai.x, AIR_Y, false, atilt, S.ai.hitFlash, false);
        drawRacket(c, S.racket.x, PR_Y, true, rtilt, S.racket.hitFlash, S.racket.armed > 0);
        drawEffects(c);
        // 서브 대기 안내(작게)
        if (S.phase === 'serve') {
          c.font = '900 15px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillStyle = S.server === 'player' ? 'rgba(255,226,122,.95)' : 'rgba(200,220,255,.9)';
          c.lineWidth = 4; c.strokeStyle = 'rgba(8,12,40,.6)';
          var msg = S.server === 'player' ? '내 서브! (Space/클릭)' : 'AI 서브…';
          c.strokeText(msg, 340, 500); c.fillText(msg, 340, 500);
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
        S.racket.targetX = clamp(x, 36, W - 36);
      }, { signal: ac.signal });
      canvas.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        var x = pointerToCanvasX(e);
        S.racket.targetX = clamp(x, 36, W - 36);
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
