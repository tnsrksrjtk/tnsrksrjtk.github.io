/* 동구 아케이드 — 동구 스매시 탁구 (선수 눈높이 백뷰 3D 원근 · 스윙 세기 강약 · 빗겨치기 바운드 꺾임 · AI 랠리 · 🏆 토너먼트 8강→4강→결승) */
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
  var RACKET_HALF = 56;                              // 타구 판정 리치(물리) — 시각 크기는 RACKET_VIS로 따로 줄인다
  var BALL_R = 11;
  var GRAV = 900;                                    // 중력(px/s²)
  var SPIN_AIR = 150;                                // 좌우 스핀(마그누스): 공중에서 살짝 호를 그리는 정도
  var BOUNCE_KICK = 780;                             // 탁구대 바운드 순간 스핀 방향으로 팍 꺾이는 양(px/s)
  var BOUNCE_KICK_LOSS = 0.82;                       // 바운드 후 남는 스핀 비율
  var BOUNCE_E = 0.76;                               // 테이블 바운드 탄성
  var RACKET_VIS = 0.60;                             // 내 라켓 시각 크기(기존 대비 60% — 아담하게)
  var RACKET_POSE = -0.82;                           // 기본 자세(rad): 손잡이가 오른쪽 아래로 — 옆으로 눕혀 들기
  var SWING_SLOW = 220, SWING_FAST = 1250;           // 마우스 휘두름 속도(px/s) → 약(0)~강(1)
  var DT = 1 / 120;                                  // 물리 고정 스텝
  var WIN_SCORE = 11;                                // 11점제(듀스 포함)
  var SETS_TO_WIN = 2;                               // 3판 2선승
  var BEST_KEY = 'best_pingpong';
  var TOUR_WIN_KEY = 'tour_wins_pingpong';        // 🏆 토너먼트 우승 횟수(localStorage)
  var FONT = 'system-ui, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

  /* ── 선수 눈높이 백뷰 3D 원근 카메라 ───────────────────────────────
     내 라켓(PR_Y) 뒤쪽, 탁구대 표면(z=0) 위 눈높이에서 먼 쪽(-y)을 바라본다.
     project(x,y,z)로 3D 월드 → 2D 화면(사다리꼴 원근)으로 투영한다. */
  /* 탁구대가 화면 위쪽(y≈264)까지 길게 뻗도록: 카메라를 더 높이(z 480→793)·뒤로(y 1448→1532), 시야를 위로(py 186→-216) 밀어 내려다본다.
     투영 결과: 먼 쪽 끝 y≈264 · 내 쪽 끝 y≈795 (세로 340→532px), 먼 폭 300 · 내 폭 632px. */
  var CAM = { x: 340, y: 1532, z: 793, f: 880, px: 340, py: -216 };
  var BACK_Y = -300;                          // 백월(관중석·전광판 벽) 위치 — 상단 빈 공간을 줄이려 가까이
  var FLOOR_Z = -72;                          // 코트 바닥 높이(탁구대 표면 기준)
  var TABLE_TH = 16;                          // 탁구대 상판 두께
  var NET_VIS = NET_H;                        // 네트 시각 높이 = 물리 높이
  var RACKET_MIN = TX0, RACKET_MAX = TX1;     // 내 라켓 좌우 범위(탁구대 폭)

  var DIFFS = {
    easy: { label: '초급', desc: '느린 반응 · 잦은 실수', react: 0.34, move: 280, reach: 48, noise: 140, spinRead: 0.20, spinAmt: 0.14, smash: 0.02, speed: 600, smashSpeed: 1000, err: 0.18 },
    mid:  { label: '중급', desc: '안정적인 랠리 · 가끔 스매시', react: 0.22, move: 420, reach: 52, noise: 98, spinRead: 0.55, spinAmt: 0.34, smash: 0.10, speed: 660, smashSpeed: 1000, err: 0.08 },
    hard: { label: '고급', desc: '빠른 반응 · 강력한 스매시', react: 0.08, move: 600, reach: 56, noise: 76, spinRead: 0.85, spinAmt: 0.50, smash: 0.24, speed: 720, smashSpeed: 1060, err: 0.02 }
  };

  /* ── 🏆 토너먼트 대진 (8강 → 4강 → 결승) — 라운드가 올라갈수록 상대 AI가 강해진다 ── */
  var TOUR = [
    { key: 'r8',    name: '8강전', opp: '신입 도전자',     tag: '초급+', desc: '리턴율·구속 적당 · 스핀 약함',                 color: '#7ef0ff',
      cfg: { label: '초급+', desc: '신입 도전자',     react: 0.30, move: 315, reach: 50, noise: 122, spinRead: 0.30, spinAmt: 0.20, smash: 0.04, speed: 615, smashSpeed: 1010, err: 0.15 } },
    { key: 'r4',    name: '4강전', opp: '동네 고수',       tag: '중급+', desc: '빠른 랠리 · 스핀 구사',                        color: '#ffd166',
      cfg: { label: '중급+', desc: '동네 고수',       react: 0.17, move: 470, reach: 54, noise: 86,  spinRead: 0.68, spinAmt: 0.42, smash: 0.15, speed: 690, smashSpeed: 1040, err: 0.06 } },
    { key: 'final', name: '결승전', opp: '국가대표 챔피언', tag: '고급+', desc: '빠른 반응 · 강력한 강스매시 · 날카로운 빗겨치기', color: '#ff8fa8',
      cfg: { label: '고급+', desc: '국가대표 챔피언', react: 0.05, move: 665, reach: 58, noise: 60,  spinRead: 0.95, spinAmt: 0.62, smash: 0.32, speed: 765, smashSpeed: 1100, err: 0.012 } }
  ];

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
    desc: '선수 눈높이 3D 원근 시점에서 마우스 휘두르는 힘으로 강약을 조절하고, 빗겨치면 바운드 후 반대로 꺾이는 회전 탁구! 🏆 토너먼트(8강→4강→결승)에서 점점 강해지는 상대를 꺾고 우승에 도전! 초급·중급·고급 AI 자유 대전도 11점제 3판 2선승.',
    bestKey: BEST_KEY,
    formatBest: function (v) {
      if (v === null || v === undefined) return '-';
      return '랠리 ' + Arcade.fmtNumber(v) + '회';
    },
    controls: '마우스 조준·모바일 드래그로 라켓 이동 · 빠르게 휘두르면 강스매시(천천히는 드롭샷) · 빗겨치면 반대로 꺾임 · 클릭/Space 강스매시',
    mount: function (root) {
      root.innerHTML =
        '<style>' +
          /* 토너먼트 UI — pingpong.js 단독 배포용으로 범위를 .pp-로 한정해 주입 */
          '.pp-mode{display:flex;gap:6px}' +
          '.pp-mode .pp-modebtn{flex:1 1 0;min-height:42px;font-size:12.5px;font-weight:900;padding:6px 8px}' +
          '.pp-mode .pp-modebtn.is-active{background:linear-gradient(180deg,#ffe88f 0%,#ffc83d 48%,#ff9f1c 100%);border-color:#fff0c0;color:#1c1226;box-shadow:0 4px 0 #9a5600,inset 0 1px 0 rgba(255,255,255,.6)}' +
          '.pp-tour{display:flex;flex-direction:column;gap:6px;padding:8px 9px;border-radius:11px;background:rgba(10,18,54,.82);border:1.5px solid rgba(255,214,110,.42)}' +
          '.pp-tour-rounds{display:flex;gap:5px;align-items:stretch}' +
          '.pp-rchip{flex:1 1 0;text-align:center;font-size:11px;font-weight:900;padding:5px 2px;border-radius:8px;border:1.5px solid rgba(140,170,255,.3);background:rgba(12,20,56,.72);color:#93a6da;letter-spacing:-.01em;white-space:nowrap}' +
          '.pp-rchip.is-cur{border-color:#ffe27a;color:#1c1226;background:linear-gradient(180deg,#ffe88f,#ffc83d);box-shadow:0 0 10px rgba(255,200,61,.5)}' +
          '.pp-rchip.is-done{border-color:#5ee6a8;color:#00311f;background:linear-gradient(180deg,#9bf7cf,#39d99a)}' +
          '.pp-rchip.is-lost{border-color:#ff8fa3;color:#40030f;background:linear-gradient(180deg,#ffb9c4,#ff6a86)}' +
          '.pp-tour-opp{display:flex;align-items:center;justify-content:space-between;gap:6px}' +
          '.pp-tour-name{font-size:13px;font-weight:900;color:#fff;letter-spacing:-.01em}' +
          '.pp-tour-tag{flex:none;font-size:10.5px;font-weight:900;color:#1c1226;padding:2px 7px;border-radius:99px;background:linear-gradient(180deg,#bff4ff,#7dd8ff);font-family:var(--mono)}' +
          '.pp-tour-desc{font-size:10.5px;font-weight:800;color:#bfd0ff;line-height:1.4;word-break:keep-all}' +
          '.pp-tour-wins{font-size:11px;font-weight:900;color:#ffe27a;text-align:right;font-family:var(--mono)}' +
          '.pp-trophy{font-size:60px;line-height:1;margin:0 0 4px;filter:drop-shadow(0 0 18px rgba(255,214,90,.85));animation:ppTrophyBounce 1s ease-in-out infinite}' +
          '@keyframes ppTrophyBounce{0%,100%{transform:translateY(0) scale(1)}50%{transform:translateY(-8px) scale(1.06)}}' +
          '@media (prefers-reduced-motion:reduce){.pp-trophy{animation:none}}' +
          '.pp-stage-wrap .result-overlay.pp-round-win{background:radial-gradient(circle at 50% 36%,rgba(10,54,42,.93),rgba(6,9,26,.92) 72%);box-shadow:inset 0 0 0 2px rgba(94,230,168,.62)}' +
          '.pp-stage-wrap .result-overlay.pp-tour-win{background:radial-gradient(circle at 50% 36%,rgba(70,50,6,.95),rgba(8,10,34,.93) 72%);box-shadow:inset 0 0 0 2px rgba(255,214,110,.85)}' +
          '.pp-stage-wrap .result-overlay.pp-tour-win h3{color:#ffe88f;text-shadow:0 0 20px rgba(255,200,61,.9),0 2px 0 rgba(60,36,0,.7)}' +
          '.pp-stage-wrap .result-overlay.pp-tour-win p{color:#ffeec2}' +
          /* 2026-12-21: 모바일 한 손 조작 개선 — 조작 버튼을 캔버스 바로 아래로 · 대진 설명축소 · 화면 높이에 맞춘 스테이지 */
          '@media (max-width:859px){' +
            'body.in-game .pp-root .pp-controls .pp-pad{order:-1}' +
            'body.in-game .pp-root .pp-tour-desc,body.in-game .pp-root .pp-tour-wins{display:none}' +
            'body.in-game .pp-root .pp-rule{font-size:11px;line-height:1.5;padding:6px 8px}' +
            'body.in-game .pp-root .pp-stage-wrap{max-width:min(100%, max(230px, calc((100dvh - 420px) * 0.7234)))}' +
          '}' +
          '@media (max-width:859px) and (orientation:landscape){' +
            'body.in-game .pp-root .pp-stage-wrap{max-width:100%}' +
          '}' +
        '</style>' +
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🏓 동구 스매시 탁구</h1>' +
              '<p class="sub">마우스 휘두르는 힘으로 강약 조절, 빗겨치면 바운드 후 반대로 꺾이는 회전 탁구!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">내 점수</span><span class="val" id="pp-score">0</span></div>' +
              '<div class="pill"><span class="lbl">AI 점수</span><span class="val" id="pp-aiscore">0</span></div>' +
              '<div class="pill"><span class="lbl">세트</span><span class="val" id="pp-sets">0 : 0</span></div>' +
              '<div class="pill" id="pp-roundpill" style="display:none"><span class="lbl">🏆 라운드</span><span class="val" id="pp-round">8강전</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="pp-best">0</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="pp-root">' +
            '<div class="pp-stage-wrap">' +
              '<canvas class="pp-canvas" id="pp-canvas" width="' + W + '" height="' + H + '" role="img" aria-label="동구 스매시 탁구 게임 화면"></canvas>' +
              '<div class="ac-banner" id="pp-banner" aria-live="polite"></div>' +
              '<div class="result-overlay" id="pp-overlay" role="dialog" aria-label="경기 결과">' +
                '<div class="pp-trophy" id="pp-trophy" aria-hidden="true" hidden>🏆</div>' +
                '<h3 id="pp-ovtitle"></h3>' +
                '<p id="pp-ovsub"></p>' +
                '<div class="new-record" id="pp-newrec" hidden></div>' +
                '<div class="ov-actions">' +
                  '<button class="btn primary" type="button" id="pp-retry">다시 도전</button>' +
                  '<button class="btn" type="button" id="pp-alt" hidden>↩ 8강부터 새 토너먼트</button>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div class="pp-controls">' +
              '<div class="pp-diffhead">' +
                '<span class="pp-lbl" id="pp-modelbl">토너먼트 대진</span>' +
                '<span class="pp-diffinfo" id="pp-diffinfo">8강전 · 신입 도전자</span>' +
              '</div>' +
              '<div class="pp-mode" id="pp-mode">' +
                '<button class="btn pp-modebtn is-active" type="button" data-mode="tournament" id="pp-mode-tour" title="새 토너먼트 시작 (8강부터)">🏆 토너먼트</button>' +
                '<button class="btn pp-modebtn" type="button" data-mode="free" id="pp-mode-free" title="자유 대전 (초급·중급·고급)">🎯 자유 대전</button>' +
              '</div>' +
              '<div class="pp-tour" id="pp-tour">' +
                '<div class="pp-tour-rounds" id="pp-rounds">' +
                  '<span class="pp-rchip is-cur" data-r="0">8강</span>' +
                  '<span class="pp-rchip" data-r="1">4강</span>' +
                  '<span class="pp-rchip" data-r="2">결승</span>' +
                '</div>' +
                '<div class="pp-tour-opp"><span class="pp-tour-name" id="pp-oppname">신입 도전자</span><span class="pp-tour-tag" id="pp-opptag">초급+</span></div>' +
                '<div class="pp-tour-desc" id="pp-oppdesc">리턴율·구속 적당 · 스핀 약함</div>' +
                '<div class="pp-tour-wins" id="pp-tourwins">🏆 우승 0회</div>' +
              '</div>' +
              '<div class="pp-diff" id="pp-diff" style="display:none">' +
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
                '🏆 <b>토너먼트</b> 8강(초급+)→4강(중급+)→결승(고급+) · <b>11점제·3판 2선승</b> · 2점마다 서브 교대.<br />빠르게 휘두르면 <b>강스매시</b>, 천천히는 <b>드롭샷</b> · 오른쪽으로 빗겨치면 <b>←</b>, 왼쪽으로 빗겨치면 <b>→</b>로 꺾임!' +
              '</div>' +
              '<div class="pp-modes">' +
                '<button class="btn" type="button" id="pp-new">🔄 새 경기</button>' +
              '</div>' +
            '</div>' +
            '<p class="pp-hint">마우스: 좌우로 움직여 라켓 조준, <b>빠르게 휘두르면 강스매시</b>(천천히는 드롭샷), 클릭·Space로 스매시 예약. 모바일: <b>화면을 좌우로 드래그</b>하면 라켓이 손가락을 따라 1:1로 움직이고(라켓을 가리지 않아요), 위로 빠르게 쓸면 강스매시! 상대 코트를 벗어나면 <b>아웃</b>, 네트에 걸리면 <b>실점</b>입니다.</p>' +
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
      bannerEl.style.top = '36%';   // 상단 빈 공간 축소로 AI와 겹치지 않게 배너를 상대 코트 위쪽으로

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
      var roundPillEl = $('pp-roundpill');
      var roundEl = $('pp-round');
      var modeEl = $('pp-mode');
      var tourEl = $('pp-tour');
      var roundsEl = $('pp-rounds');
      var oppNameEl = $('pp-oppname');
      var oppTagEl = $('pp-opptag');
      var oppDescEl = $('pp-oppdesc');
      var tourWinsEl = $('pp-tourwins');
      var modelblEl = $('pp-modelbl');
      var altBtn = $('pp-alt');
      var trophyEl = $('pp-trophy');

      var ac = new AbortController();
      var destroyed = false;
      var raf = 0, lastTs = 0, acc = 0;
      var bannerTimer = 0;
      var manual = false;          // 테스트 훅 전용(테스트 사본에서만 true로 전환)

      var storedBest = Arcade.storage.get(BEST_KEY, null);
      var bestInit = (storedBest === null || storedBest === undefined) ? 0 : Number(storedBest) || 0;
      var storedWins = Arcade.storage.get(TOUR_WIN_KEY, null);
      var tourWinsInit = (storedWins === null || storedWins === undefined) ? 0 : Number(storedWins) || 0;

      var S = {
        time: 0,
        lastHitPower: 0,
        phase: 'serve',            // serve | rally | point | over
        diff: 'mid',
        mode: 'tournament',        // tournament | free — 🏆 토너먼트가 기본 모드
        round: 0,                  // 토너먼트 라운드 (0=8강, 1=4강, 2=결승)
        tourWins: tourWinsInit,    // 누적 우승 횟수(localStorage 저장)
        roundIntro: false,         // 라운드 시작 배너 표시 대기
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
        ball: { x: 340, y: PR_Y - 26, z: 24, vx: 0, vy: 0, vz: 0, spin: 0, kickPow: 1 },
        racket: { x: 340, targetX: 340, vx: 0, armed: 0, swingAnim: 0, hitFlash: 0, swingDir: 1, vy: 0, mvx: 0 },
        ai: { x: 340, targetX: 340, vx: 0, react: 0, reactDelay: 0, noise: 0, predTimer: 0, hitFlash: 0, swingDir: 1 },
        pointer: { keyL: false, keyR: false },
        trail: [], rings: [], sparks: [], pops: [], kicks: [],
        shake: 0, netShake: 0,
        lastPoint: null,
        events: []
      };

      function pushEvent(type, who, extra) {
        S.events.push({ t: Math.round(S.time * 1000) / 1000, type: type, who: who || null, extra: extra || '' });
        if (S.events.length > 60) S.events.shift();
      }

      /* 현재 모드의 AI 설정: 자유 대전은 DIFFS[S.diff], 토너먼트는 라운드별 TOUR[S.round].cfg */
      function curCfg() {
        return S.mode === 'tournament' ? TOUR[S.round].cfg : DIFFS[S.diff];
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
        var baseY = project(CAM.x, BACK_Y, FLOOR_Z).y;

        /* 1) 아레나 상공 */
        var sky = c.createLinearGradient(0, 0, 0, baseY + 4);
        sky.addColorStop(0, '#04081e'); sky.addColorStop(0.45, '#0a1541'); sky.addColorStop(1, '#12306a');
        c.fillStyle = sky; c.fillRect(0, 0, W, baseY + 8);

        // 천장 스포트라이트 빛망울 + 빛줄기
        c.save();
        c.globalCompositeOperation = 'lighter';
        var lamps = [[70, 9], [252, 6], [428, 6], [610, 9]];
        for (i = 0; i < lamps.length; i++) {
          var rg = c.createRadialGradient(lamps[i][0], lamps[i][1], 2, lamps[i][0], lamps[i][1], 78);
          rg.addColorStop(0, 'rgba(255,238,180,.42)'); rg.addColorStop(0.4, 'rgba(255,236,170,.10)'); rg.addColorStop(1, 'rgba(255,236,170,0)');
          c.fillStyle = rg; c.beginPath(); c.arc(lamps[i][0], lamps[i][1], 78, 0, Math.PI * 2); c.fill();
        }
        var beams = [[340, 6, 190, 490, 250, 'rgba(255,240,190,.16)'], [70, 9, 10, 240, 240, 'rgba(150,200,255,.10)'], [610, 9, 440, 670, 240, 'rgba(150,200,255,.10)']];
        for (i = 0; i < beams.length; i++) {
          var bm = beams[i];
          var lg = c.createLinearGradient(bm[0], bm[1], (bm[2] + bm[3]) / 2, bm[4]);
          lg.addColorStop(0, bm[5]); lg.addColorStop(1, 'rgba(255,255,255,0)');
          c.fillStyle = lg;
          c.beginPath(); c.moveTo(bm[0] - 7, bm[1]); c.lineTo(bm[0] + 7, bm[1]); c.lineTo(bm[3], bm[4]); c.lineTo(bm[2], bm[4]); c.closePath(); c.fill();
        }
        c.restore();
        // 천장 트러스(상단 빈 공간 축소: 20→13px)
        c.fillStyle = '#060c26'; c.fillRect(0, 0, W, 13);
        c.fillStyle = 'rgba(130,170,255,.35)'; c.fillRect(0, 13, W, 2);
        for (i = 0; i < lamps.length; i++) {
          c.fillStyle = 'rgba(255,243,196,.45)'; rr(c, lamps[i][0] - 18, lamps[i][1] - 6, 36, 11, 5); c.fill();
          c.fillStyle = '#fff6cf'; rr(c, lamps[i][0] - 13, lamps[i][1] - 4, 26, 7, 3.5); c.fill();
        }

        /* 2) 백월 전광판 사인 — 위쪽으로 올리고 컴팩트하게(16~80px), 오른쪽 스윙 게이지와 겹치지 않게 폭 320 */
        var sx = 340, sy = 48;
        c.save();
        c.shadowColor = 'rgba(120,220,255,.6)'; c.shadowBlur = 14;
        c.fillStyle = 'rgba(8,16,52,.92)';
        rr(c, sx - 160, sy - 32, 320, 64, 12); c.fill();
        c.restore();
        c.strokeStyle = 'rgba(120,226,255,.85)'; c.lineWidth = 2.4;
        rr(c, sx - 160, sy - 32, 320, 64, 12); c.stroke();
        c.strokeStyle = 'rgba(255,226,122,.5)'; c.lineWidth = 1.4;
        rr(c, sx - 151, sy - 26, 302, 52, 9); c.stroke();
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '900 22px ' + FONT;
        c.fillStyle = '#ffe27a';
        c.fillText('DONG-GU ARCADE', sx, sy - 8);
        c.font = '900 10.5px ' + FONT;
        c.fillStyle = '#9fe8ff';
        c.fillText('SMASH PING PONG · TABLE TENNIS', sx, sy + 14);

        /* 3) 관중석 (원근 밴드: 먼 줄은 작고 촘촘하게) — 상단 빈 공간 축소로 밴드 높이 168→104px */
        var bandTop = baseY - 104;
        c.fillStyle = 'rgba(6,12,40,.58)'; c.fillRect(0, bandTop, W, baseY - bandTop + 3);
        var seed = 20261219;
        var rnd = function () { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
        var ccols = ['#2a3a72', '#34498a', '#23315f', '#3b3168', '#2f4870', '#4a3d76', '#2c5a77'];
        for (i = 0; i < 5; i++) {
          var t = i / 4;
          var ry = bandTop + 12 + t * 78;
          var rr0 = 1.9 + t * 2.3;
          var rn = Math.round(32 - t * 11);
          var rgap = 20.5 + t * 15;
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
          { x: 12, y: bandTop + 9, w: 112, h: 34, t: '동구 아케이드', col: '#ffd166' },
          { x: W - 124, y: bandTop + 9, w: 112, h: 34, t: '탁구 챌린지', col: '#7ef0ff' }
        ];
        for (i = 0; i < boards.length; i++) {
          var bd = boards[i];
          var bg2 = c.createLinearGradient(bd.x, bd.y, bd.x, bd.y + bd.h);
          bg2.addColorStop(0, 'rgba(18,34,88,.96)'); bg2.addColorStop(1, 'rgba(8,16,48,.96)');
          c.fillStyle = bg2; rr(c, bd.x, bd.y, bd.w, bd.h, 8); c.fill();
          c.strokeStyle = bd.col; c.lineWidth = 2; rr(c, bd.x, bd.y, bd.w, bd.h, 8); c.stroke();
          c.font = '900 12px ' + FONT; c.fillStyle = bd.col; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText(bd.t, bd.x + bd.w / 2, bd.y + bd.h / 2 + 1);
        }

        /* 5) 코트 바닥 (원근 평면, z = FLOOR_Z) */
        var fl = c.createLinearGradient(0, baseY - 2, 0, H);
        fl.addColorStop(0, '#071233'); fl.addColorStop(0.2, '#0b1c45'); fl.addColorStop(1, '#0d1740');
        c.fillStyle = fl; c.fillRect(0, baseY - 2, W, H - baseY + 2);

        var cx0 = -150, cx1 = 830, cy0 = BACK_Y + 24, cy1 = 1080;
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
        var vg2 = c.createLinearGradient(0, 0, 0, 40);
        vg2.addColorStop(0, 'rgba(0,0,0,.35)'); vg2.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = vg2; c.fillRect(0, 0, W, 40);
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
        var atilt = -0.52 + clamp((a.vx || 0) / 900, -0.5, 0.5) * 0.5 - (a.hitFlash > 0 ? (a.swingDir || 1) * 0.30 * a.hitFlash : 0);
        var sx = hx + (rp.x >= hx ? 1 : -1) * pxH * 0.17;
        var sy = shoulderY + pxH * 0.10;
        c.strokeStyle = '#f2c79a'; c.lineWidth = Math.max(3, pxH * 0.07); c.lineCap = 'round';
        c.beginPath(); c.moveTo(sx, sy); c.lineTo(rp.x, rp.y + 4); c.stroke();

        // 라켓 본체(남색 러버)
        c.save();
        c.translate(rp.x, rp.y);
        c.rotate(atilt);
        var rhw = Math.max(16, 42 * rp.s * 1.90);
        var rhh = Math.max(8, rhw * 0.46);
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

        // 이름표 (토너먼트에서는 라운드 상대 이름)
        var tagName = S.mode === 'tournament' ? TOUR[S.round].opp : 'AI';
        c.font = '900 ' + (S.mode === 'tournament' ? 17 : 14) + 'px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.lineWidth = 3.8; c.strokeStyle = 'rgba(8,12,40,.82)';
        c.strokeText(tagName, hx, headY - headR - 12);
        c.fillStyle = S.mode === 'tournament' ? TOUR[S.round].color : '#bfe9ff';
        c.fillText(tagName, hx, headY - headR - 12);
      }

      /* ── 그리기: 내 라켓(옆으로 눕힌 셰이크핸드 자세 · 아담한 크기 · 반투명) ── */
      function racketPower() {
        var r = S.racket;
        var sx = Math.abs(r.mvx) > Math.abs(r.vx) ? r.mvx : r.vx;
        var spd = Math.sqrt(sx * sx + r.vy * r.vy * 1.10);
        return clamp((spd - SWING_SLOW) / (SWING_FAST - SWING_SLOW), 0, 1);
      }
      function kickColorOf(spin) {
        return spin >= 0 ? '120,226,255' : '255,150,180';   // +spin = 오른쪽(+x) 꺾임(하늘), -spin = 왼쪽(-x) 꺾임(분홍)
      }

      function drawPlayerRacket(c) {
        var r = S.racket;
        var b = S.ball;
        var pz = 30;
        if (S.phase === 'rally' && b.vy > 0 && b.y > NY) pz = clamp(28 + (b.z - 30) * 0.30, 14, 66);
        var p = project(r.x, PR_Y, pz);
        var rx = RACKET_HALF * p.s * RACKET_VIS;      // 블레이드 긴 반지름 ≈ 45px (기존 72px → 아담)
        var ry = rx * 0.62;
        var mv = clamp(r.vx / 950, -1, 1);
        var fwd = clamp(r.vy / 1300, -1, 1);
        var pose = RACKET_POSE - mv * 0.34 + fwd * 0.10 - (r.swingAnim > 0 ? (r.swingDir || 1) * 0.40 * r.swingAnim : 0);
        var swingShift = (r.swingAnim > 0 ? (r.swingDir || 1) * 10 * r.swingAnim : 0);
        var lunge = clamp(r.vy / 1400, -1, 1) * 12;
        var pulse = 0.5 + 0.5 * Math.sin(S.time * 22);
        var pw = racketPower();

        c.save();
        c.translate(p.x + swingShift, p.y + 6 - lunge);
        c.rotate(pose);

        // 강스매시 준비 오라 (Space/버튼)
        if (r.armed > 0) {
          c.save();
          c.rotate(-pose * 0.55);
          c.strokeStyle = 'rgba(255,216,90,' + (0.5 + 0.4 * pulse).toFixed(2) + ')';
          c.lineWidth = 5;
          c.beginPath(); c.ellipse(0, 0, rx + 20 + pulse * 5, ry + 17 + pulse * 3, 0, 0, Math.PI * 2); c.stroke();
          c.strokeStyle = 'rgba(255,240,180,' + (0.25 + 0.25 * pulse).toFixed(2) + ')';
          c.lineWidth = 2.5;
          c.beginPath(); c.ellipse(0, 0, rx + 33 + pulse * 8, ry + 27 + pulse * 4, 0, 0, Math.PI * 2); c.stroke();
          c.restore();
        }

        // 옅은 그림자
        c.fillStyle = 'rgba(0,0,0,.20)';
        c.beginPath(); c.ellipse(3, 9, rx * 0.95, ry * 0.85, 0, 0, Math.PI * 2); c.fill();

        // 팔(오른손 — 화면 오른쪽 아래에서 옆으로 눕힌 라켓을 쥐고 있음)
        var hl = ry * 0.55 + rx * 1.02;               // 손잡이 끝(로컬 y)
        var armLen = rx * 2.6;
        var armG = c.createLinearGradient(0, hl, 0, hl + armLen);
        armG.addColorStop(0, 'rgba(244,203,160,.96)'); armG.addColorStop(0.55, 'rgba(226,170,118,.92)'); armG.addColorStop(1, 'rgba(180,120,76,.85)');
        c.fillStyle = armG; c.strokeStyle = 'rgba(90,50,20,.65)'; c.lineWidth = 2;
        rr(c, -rx * 0.30, hl + rx * 0.30, rx * 0.60, armLen, rx * 0.24); c.fill(); c.stroke();
        // 손목 밴드
        c.fillStyle = 'rgba(245,248,255,.95)';
        rr(c, -rx * 0.34, hl + rx * 0.34, rx * 0.68, rx * 0.24, rx * 0.10); c.fill();
        c.fillStyle = 'rgba(226,49,76,.92)';
        rr(c, -rx * 0.34, hl + rx * 0.40, rx * 0.68, rx * 0.07, rx * 0.03); c.fill();

        // 손잡이(우드)
        var hg = c.createLinearGradient(-rx * 0.2, 0, rx * 0.2, 0);
        hg.addColorStop(0, 'rgba(226,180,110,.95)'); hg.addColorStop(0.5, 'rgba(205,150,82,.95)'); hg.addColorStop(1, 'rgba(160,104,48,.95)');
        c.fillStyle = hg; c.strokeStyle = 'rgba(107,61,18,.92)'; c.lineWidth = 2;
        rr(c, -rx * 0.20, ry * 0.55, rx * 0.40, rx * 1.05, rx * 0.12); c.fill(); c.stroke();

        // 손(그립을 감싼 손가락)
        c.fillStyle = 'rgba(243,200,155,.96)'; c.strokeStyle = 'rgba(120,70,30,.6)'; c.lineWidth = 1.5;
        rr(c, -rx * 0.30, ry * 0.60, rx * 0.60, rx * 0.52, rx * 0.20); c.fill(); c.stroke();

        // 블레이드(빨간 러버, 반투명)
        var rg = c.createLinearGradient(0, -ry, 0, ry);
        rg.addColorStop(0, 'rgba(255,107,120,.82)');
        rg.addColorStop(0.55, 'rgba(226,49,76,.70)');
        rg.addColorStop(1, 'rgba(179,24,48,.64)');
        c.fillStyle = rg;
        c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); c.fill();
        c.lineWidth = 3.0; c.strokeStyle = 'rgba(255,227,231,.94)'; c.stroke();
        // 러버 질감 링
        c.beginPath(); c.ellipse(0, 0, rx * 0.80, ry * 0.72, 0, 0, Math.PI * 2);
        c.strokeStyle = 'rgba(255,255,255,.24)'; c.lineWidth = 1.6; c.stroke();
        c.beginPath(); c.ellipse(0, 0, rx * 0.55, ry * 0.48, 0, 0, Math.PI * 2);
        c.strokeStyle = 'rgba(255,255,255,.13)'; c.lineWidth = 1.2; c.stroke();
        // 하이라이트
        c.beginPath(); c.ellipse(-rx * 0.28, -ry * 0.34, rx * 0.42, ry * 0.22, -0.35, 0, Math.PI * 2);
        c.fillStyle = 'rgba(255,255,255,.22)'; c.fill();
        // 스윙 세기 오라(빠르게 휘두를수록 뜨거워짐)
        if (pw > 0.12 && S.phase === 'rally') {
          c.save();
          c.strokeStyle = pw >= 0.78 ? 'rgba(255,190,80,' + (0.35 + 0.5 * pw).toFixed(2) + ')' : 'rgba(255,236,150,' + (0.16 + 0.42 * pw).toFixed(2) + ')';
          c.lineWidth = 2 + pw * 4;
          c.beginPath(); c.ellipse(0, 0, rx + 8 + pw * 12, ry + 7 + pw * 9, 0, 0, Math.PI * 2); c.stroke();
          c.restore();
        }
        // 타격 플래시
        if (r.hitFlash > 0) {
          c.globalAlpha = Math.min(1, r.hitFlash) * 0.9;
          c.fillStyle = 'rgba(255,255,255,.85)';
          c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); c.fill();
          c.globalAlpha = 1;
        }
        c.restore();

        // 빗겨치기 방향 미리보기(스윙 중): 오른쪽 스윙 → 바운드 후 왼쪽 꺾임 / 왼쪽 스윙 → 오른쪽 꺾임
        var sw = Math.abs(r.mvx) > Math.abs(r.vx) ? r.mvx : r.vx;
        sw = clamp(sw / 950, -1, 1);
        if (Math.abs(sw) > 0.22 && S.phase === 'rally' && r.hitFlash <= 0.12) {
          var kd = -sw >= 0 ? 1 : -1;
          var kcol = kd > 0 ? '#9fe8ff' : '#ffb3c7';
          var kx = clamp(p.x + kd * (rx + 58), 70, W - 70), ky = clamp(p.y - ry - 40, 40, H - 40);
          c.save();
          c.globalAlpha = Math.min(1, Math.abs(sw) * 1.4);
          c.font = '900 13px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.lineWidth = 4; c.strokeStyle = 'rgba(8,12,40,.75)';
          var lbl = kd > 0 ? '바운드 후 →' : '← 바운드 후';
          c.strokeText(lbl, kx, ky); c.fillStyle = kcol; c.fillText(lbl, kx, ky);
          c.restore();
        }

        // 이름표 '나'
        c.font = '900 17px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.lineWidth = 4; c.strokeStyle = 'rgba(8,12,40,.72)';
        var lx = clamp(p.x - rx - 22, 16, W - 16), ly = clamp(p.y + 34, 20, H - 16);
        c.strokeText('나', lx, ly); c.fillStyle = '#ffe0e4'; c.fillText('나', lx, ly);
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
          var tc = t.spin > 0.2 ? '120,226,255' : t.spin < -0.2 ? '255,150,180' : '255,240,200';   // +스핀=오른쪽 꺾임(하늘), -스핀=왼쪽 꺾임(분홍)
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
        // 빗겨치기 바운드 꺾임 화살표(탁구대 위 곡선 화살표 — 공이 꺾여 나가는 방향)
        for (i = 0; i < S.kicks.length; i++) {
          var k = S.kicks[i];
          var ka = clamp(k.life, 0, 1);
          if (ka <= 0.02) continue;
          var ydir = k.who === 'ai' ? 1 : -1;
          var len = 150 * k.str;
          var q0 = project(k.x, k.y, 0);
          var qc = project(k.x + k.dir * len * 0.10, k.y + ydir * len * 0.62, 0);
          var q1 = project(k.x + k.dir * len, k.y + ydir * len * 0.80, 0);
          var kc = k.dir > 0 ? '120,226,255' : '255,150,180';
          c.save();
          c.globalAlpha = ka * 0.92;
          c.strokeStyle = 'rgba(' + kc + ',1)';
          c.lineWidth = 6 + 4 * k.str; c.lineCap = 'round';
          c.beginPath(); c.moveTo(q0.x, q0.y); c.quadraticCurveTo(qc.x, qc.y, q1.x, q1.y); c.stroke();
          var kang = Math.atan2(q1.y - qc.y, q1.x - qc.x);
          var hw = 12 + 6 * k.str;
          c.fillStyle = 'rgba(' + kc + ',1)';
          c.beginPath();
          c.moveTo(q1.x + Math.cos(kang) * hw, q1.y + Math.sin(kang) * hw);
          c.lineTo(q1.x + Math.cos(kang + 2.5) * hw * 0.85, q1.y + Math.sin(kang + 2.5) * hw * 0.85);
          c.lineTo(q1.x + Math.cos(kang - 2.5) * hw * 0.85, q1.y + Math.sin(kang - 2.5) * hw * 0.85);
          c.closePath(); c.fill();
          c.restore();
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
      /* 바운드 순간 탁구대 마찰로 공이 스핀 방향으로 팍 꺾일 때의 연출 */
      function bounceKickFx(x, y, impulse) {
        var dir = impulse >= 0 ? 1 : -1;
        var str = clamp(Math.abs(impulse) / 560, 0.35, 1.3);
        var col = dir > 0 ? 'rgba(120,226,255,.95)' : 'rgba(255,150,180,.95)';
        S.kicks.push({ x: x, y: y, dir: dir, str: str, who: S.hitter, life: 1 });
        if (S.kicks.length > 6) S.kicks.shift();
        addRing(x, y, 0, 10, 46 + 36 * str, col);
        var p = project(x, y, 0);
        addPop(clamp(p.x + dir * 54, 78, W - 78), p.y - 30, dir > 0 ? '꺾임! →' : '← 꺾임!', dir > 0 ? '#9fe8ff' : '#ffb3c7', Math.round(18 + 5 * str));
        addSparks(p.x, p.y, 8, dir > 0 ? '#9fe8ff' : '#ffb3c7');
        sfx('cushion');
        pushEvent('bounce-kick', S.hitter, (dir > 0 ? 'R' : 'L') + ' ' + Math.round(Math.abs(impulse)));
      }

      /* ── HUD / 배너 / 오버레이 ── */
      function updateHud() {
        scoreEl.textContent = String(S.scoreP);
        aiScoreEl.textContent = String(S.scoreA);
        setsEl.textContent = S.setsP + ' : ' + S.setsA;
        bestEl.textContent = String(S.best);
        bestEl.title = '최고 랠리 ' + S.best + '회';
        if (S.mode === 'tournament') roundEl.textContent = TOUR[S.round].name;
      }
      function updateModeUi() {
        var isTour = S.mode === 'tournament';
        var i;
        var mbtns = modeEl.querySelectorAll('.pp-modebtn');
        for (i = 0; i < mbtns.length; i++) {
          mbtns[i].classList.toggle('is-active', mbtns[i].getAttribute('data-mode') === S.mode);
        }
        var btns = diffEl.querySelectorAll('.pp-dif');
        for (i = 0; i < btns.length; i++) {
          btns[i].classList.toggle('is-active', btns[i].getAttribute('data-diff') === S.diff);
        }
        diffEl.style.display = isTour ? 'none' : '';
        tourEl.style.display = isTour ? '' : 'none';
        roundPillEl.style.display = isTour ? '' : 'none';
        if (isTour) {
          var t = TOUR[S.round];
          modelblEl.textContent = '토너먼트 대진';
          diffInfoEl.textContent = t.name + ' · ' + t.opp;
          oppNameEl.textContent = t.opp;
          oppTagEl.textContent = t.tag;
          oppDescEl.textContent = t.desc;
          tourWinsEl.textContent = '🏆 우승 ' + S.tourWins + '회';
          roundEl.textContent = t.name;
          var chips = roundsEl.querySelectorAll('.pp-rchip');
          var names = ['8강', '4강', '결승'];
          for (i = 0; i < chips.length; i++) {
            var won = S.matchOver && S.matchWinner === 'player' && i === S.round;
            var lost = S.matchOver && S.matchWinner === 'ai' && i === S.round;
            var done = i < S.round || won;
            var cur = i === S.round && !done && !lost;
            chips[i].classList.toggle('is-done', done);
            chips[i].classList.toggle('is-cur', cur);
            chips[i].classList.toggle('is-lost', lost);
            chips[i].textContent = (done ? '✓ ' : lost ? '✕ ' : '') + names[i];
          }
        } else {
          modelblEl.textContent = 'AI 난이도';
          diffInfoEl.textContent = DIFFS[S.diff].label + ' · ' + DIFFS[S.diff].desc;
        }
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
        b.z = 24; b.vx = 0; b.vy = 0; b.vz = 0; b.spin = 0; b.kickPow = 1;
        S.trail.length = 0;
        acc = 0;
        pushEvent('serve-ready', S.server);
        if (S.roundIntro) {
          S.roundIntro = false;
          var tr0 = TOUR[S.round];
          showBanner('🏆 ' + tr0.name + ' · ' + tr0.opp, 'clear', 1400);
        } else {
          showBanner(S.server === 'player' ? '내 서브!' : 'AI 서브', '', 800);
        }
      }

      function launchServe(fast) {
        if (S.phase !== 'serve') return;
        var server = S.server;
        var cfg = curCfg();
        var x0 = server === 'player' ? S.racket.x : S.ai.x;
        var y0 = server === 'player' ? PR_Y - 6 : AIR_Y + 6;
        var yB = server === 'player' ? NY + 150 : NY - 150;   // 자기 코트 바운드 지점
        var t1 = 0.40;
        var spin;
        if (server === 'player') {
          var svx = Math.abs(S.racket.mvx) > Math.abs(S.racket.vx) ? S.racket.mvx : S.racket.vx;
          spin = -clamp(svx / 1100, -1, 1) * 0.30;              // 오른쪽 스윙 서브 → 바운드 후 왼쪽으로 꺾임
        } else spin = (Math.random() < 0.5 ? -1 : 1) * cfg.spinAmt * 0.6;
        var xB = clamp(x0 + (Math.random() - 0.5) * 50 - spin * 95, TX0 + 85, TX1 - 85);
        var z0 = 90;
        var b = S.ball;
        b.x = x0; b.y = y0; b.z = z0; b.spin = spin; b.kickPow = 0.45;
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
      function launchFrom(x0, y0, z0, tx, ty, speed, spin, who, kickPow) {
        var b = S.ball;
        var dx = tx - x0, dy = ty - y0;
        var t = Math.max(0.16, Math.abs(dy) / speed);
        b.x = x0; b.y = y0; b.z = z0;
        b.vx = dx / t; b.vy = dy / t;
        b.vz = (0.5 * GRAV * t * t - z0) / t;
        b.spin = spin || 0;
        b.kickPow = kickPow === undefined ? 1 : kickPow;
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
        // 좌우 빗겨치기: + = 오른쪽으로 빗겨치기. 바운드 꺾임(spin)은 그 반대 방향!
        var swx = Math.abs(r.mvx) > Math.abs(r.vx) ? r.mvx : r.vx;
        var swing = clamp(swx / 950, -1, 1);
        r.swingDir = swing >= 0 ? 1 : -1;
        var spin = Math.abs(swing) < 0.12 ? 0 : -swing;       // +spin = 바운드 후 +x(오른쪽)으로 꺾임
        // 마우스·터치를 휘두른 속도(앞뒤 vy + 좌우 vx)로 강약 자동 조절
        var power = racketPower();
        if (isSmash) power = Math.max(power, 0.95);
        S.lastHitPower = power;
        var off = clamp((b.x - r.x) / RACKET_HALF, -1, 1);
        var speed = 450 + power * 630;                         // 450(약) ~ 1080(강)
        if (isSmash) speed = Math.max(speed, 1060);
        // 깊이: 약한 스윙은 네트 앞 드롭샷, 강한 스윙은 상대 코트 깊숙이
        var ty = (NY - 66) - power * 165 - Math.random() * (16 + power * 44);
        // 빗겨치기: 바운드 전에는 꺾일 반대쪽에 살짝 겨냥 → 바운드 순간 spin 방향으로 팍 꺾인다
        var tx = b.x + off * 42 - spin * (58 + 34 * power);
        tx = clamp(tx, TX0 + 46, TX1 - 46);
        launchFrom(b.x, PR_Y, 34, tx, ty, speed, spin, 'player', 1);
        S.rally++;
        updateRallyBest();
        // AI 반응 준비(난이도별 반응 지연·예측 오차)
        var cfg = curCfg();
        S.ai.react = 0;
        S.ai.reactDelay = cfg.react + Math.random() * 0.05;
        S.ai.noise = (Math.random() * 2 - 1) * cfg.noise;
        S.ai.predTimer = 0;
        // 연출 (원근 투영한 타격 지점 기준)
        var hp = project(b.x, PR_Y, 34);
        sfx('clack');
        addRing(b.x, PR_Y, 30, 12, 52, 'rgba(255,222,120,.9)');
        if (power >= 0.78) {
          sfx('special');
          S.shake = 8 + 4 * power;
          addSparks(hp.x, hp.y, 22, '#ffe27a');
          addPop(hp.x, hp.y - 58, isSmash ? '강스매시!!' : '자동 강스매시!!', '#ffe27a', 27);
          pushEvent('player-smash', 'player', isSmash ? '1' : 'auto');
        } else if (power >= 0.45) {
          S.shake = Math.max(S.shake, 2.5);
          addSparks(hp.x, hp.y, 8, '#ffe27a');
          addPop(hp.x, hp.y - 48, '강타!', '#ffe27a', 21);
          pushEvent('player-smash', 'player', '0');
        } else if (power >= 0.18) {
          addPop(hp.x, hp.y - 46, '리턴', '#cfe0ff', 22);
          pushEvent('player-smash', 'player', '0');
        } else {
          addPop(hp.x, hp.y - 46, '드롭샷!', '#a8ffcf', 22);
          pushEvent('player-smash', 'player', '0');
        }
        // 빗겨치기 방향 안내(방향이 뚜렷할 때)
        if (Math.abs(spin) >= 0.28) {
          var kd = spin >= 0 ? 1 : -1;
          addPop(hp.x + kd * 30, hp.y - 26, kd > 0 ? '빗겨치기! → 꺾임' : '빗겨치기! ← 꺾임', kd > 0 ? '#9fe8ff' : '#ffb3c7', 20);
        }
        pushEvent('hit-power', 'player', 'p=' + Math.round(power * 100) + ' spin=' + Math.round(spin * 100) / 100 + ' v=' + Math.round(speed));
        updateHud();
      }

      function aiHit() {
        var b = S.ball, a = S.ai, cfg = curCfg();
        a.hitFlash = 1;
        var isSmash = Math.random() < cfg.smash;
        var spin = (Math.random() * 2 - 1) * cfg.spinAmt;
        a.swingDir = spin >= 0 ? 1 : -1;
        var off = clamp((b.x - a.x) / cfg.reach, -1, 1);
        // 자기 스핀으로 공이 휘는 양을 미리 보정해 아웃을 줄인다
        var tx = clamp(b.x + off * 105 + (Math.random() * 2 - 1) * cfg.noise * 0.3 - spin * 96, TX0 + 50, TX1 - 50);
        var ty = NY + 190 + Math.random() * 80;
        var speed = cfg.speed;
        if (isSmash) {
          ty = TY1 - 80 - Math.random() * 60;
          tx = clamp(b.x + off * 95 - spin * 84, TX0 + 50, TX1 - 50);
          speed = cfg.smashSpeed || 1000;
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
        launchFrom(b.x, AIR_Y, 32, tx, ty, speed, spin, 'ai', 1);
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
          addPop(fpp.x, fpp.y - 26, '폴트!', '#ffd166', 23);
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
          addPop(340, 474, '득점!', '#ffe27a', 36);
          addSparks(340, 474, 10, '#ffe27a');
        } else {
          sfx('wrong');
          addPop(340, 474, '실점…', '#ff8fa3', 32);
        }
        if (reason) addPop(340, 520, reason, '#dbe4ff', 21);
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
            if (S.mode === 'tournament') {
              var trm = TOUR[S.round];
              if (S.matchWinner === 'player') {
                if (S.round < TOUR.length - 1) {
                  showBanner('🎉 ' + trm.name + ' 승리! → ' + TOUR[S.round + 1].name + ' 진출!', 'clear', 1750);
                } else {
                  S.tourWins++;
                  Arcade.storage.set(TOUR_WIN_KEY, S.tourWins);
                  showBanner('🏆 토너먼트 우승!!', 'clear', 1900);
                  pushEvent('tour-champion', 'player', String(S.tourWins));
                }
                sfx('fanfare');
              } else {
                showBanner('😢 ' + trm.name + ' 탈락…', 'boss', 1750);
                sfx('lose');
              }
            } else {
              showBanner(S.matchWinner === 'player' ? '🏆 경기 승리!' : '😢 경기 패배…', S.matchWinner === 'player' ? 'clear' : 'boss', 1700);
              sfx(S.matchWinner === 'player' ? 'fanfare' : 'lose');
            }
            updateModeUi();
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
        var isTour = S.mode === 'tournament';
        var tr = isTour ? TOUR[S.round] : null;
        overlay.classList.remove('pp-round-win', 'pp-tour-win');
        trophyEl.hidden = true;
        altBtn.hidden = true;
        altBtn.textContent = '↩ 8강부터 새 토너먼트';
        if (!isTour) {
          ovTitle.textContent = won ? '🏆 경기 승리!' : '😢 경기 패배…';
          ovSub.textContent = '세트 ' + S.setsP + ' : ' + S.setsA + ' · ' + DIFFS[S.diff].label + ' AI · 최고 랠리 ' + S.best + '회';
          retryBtn.textContent = '다시 도전';
        } else if (won) {
          if (S.round < TOUR.length - 1) {
            var next = TOUR[S.round + 1];
            ovTitle.textContent = '🎉 ' + tr.name + ' 승리! → ' + next.name + ' 진출!';
            ovSub.textContent = '세트 ' + S.setsP + ' : ' + S.setsA + ' · ' + tr.opp + ' 격파! 다음 상대: ' + next.opp + ' (' + next.tag + ') · 최고 랠리 ' + S.best + '회';
            retryBtn.textContent = '▶ ' + next.name + ' 도전!';
            overlay.classList.add('pp-round-win');
          } else {
            ovTitle.textContent = '🏆 토너먼트 우승!!';
            ovSub.textContent = '8강 → 4강 → 결승 전승! · 세트 ' + S.setsP + ' : ' + S.setsA + ' · ' + tr.opp + ' 격파 · 최고 랠리 ' + S.best + '회';
            retryBtn.textContent = '🏆 새 토너먼트 도전';
            trophyEl.hidden = false;
            overlay.classList.add('pp-tour-win');
          }
        } else {
          ovTitle.textContent = '😢 ' + tr.name + ' 탈락…';
          ovSub.textContent = '세트 ' + S.setsP + ' : ' + S.setsA + ' · ' + tr.opp + ' (' + tr.tag + ')에게 패배 · 최고 랠리 ' + S.best + '회';
          retryBtn.textContent = '🔄 ' + tr.name + ' 재도전';
          if (S.round > 0) altBtn.hidden = false;
        }
        if (isTour && won && S.round === TOUR.length - 1) {
          newRecEl.hidden = false;
          var rec = '🏆 우승 ' + S.tourWins + '회 달성!';
          if (S.best > S.bestBefore && S.best > 0) rec += ' · 🔥 최고 랠리 ' + S.best + '회';
          newRecEl.textContent = rec;
        } else if (S.best > S.bestBefore && S.best > 0) {
          newRecEl.hidden = false;
          newRecEl.textContent = '🏆 최고 랠리 ' + S.best + '회!';
        } else {
          newRecEl.hidden = true;
          newRecEl.textContent = '';
        }
        overlay.classList.add('show');
        updateHud();
        updateModeUi();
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

      function resetMatchCore() {
        S.scoreP = 0; S.scoreA = 0;
        S.setsP = 0; S.setsA = 0;
        S.setNum = 1;
        S.setFirstServer = 'player';
        S.matchOver = false; S.matchWinner = null; S.pendingSetWin = null;
        S.rally = 0;
        S.bestBefore = S.best;
        S.lastPoint = null;
        S.racket.x = 340; S.racket.targetX = 340; S.racket.vx = 0; S.racket.armed = 0; S.racket.swingAnim = 0; S.racket.hitFlash = 0; S.racket.swingDir = 1; S.racket.vy = 0; S.racket.mvx = 0;
        S.ai.x = 340; S.ai.targetX = 340; S.ai.vx = 0; S.ai.hitFlash = 0; S.ai.swingDir = 1;
        S.rings.length = 0; S.sparks.length = 0; S.pops.length = 0; S.trail.length = 0; S.kicks.length = 0;
        S.ball.kickPow = 1; S.lastHitPower = 0;
        S.shake = 0; S.netShake = 0;
        overlay.classList.remove('show');
        overlay.classList.remove('pp-round-win', 'pp-tour-win');
        hideBanner();
      }

      function newMatch(diff) {
        if (diff && DIFFS[diff]) { S.diff = diff; S.mode = 'free'; }
        S.roundIntro = false;
        resetMatchCore();
        updateModeUi();
        updateHud();
        pushEvent('new-match', null, S.mode === 'tournament' ? ('tournament:' + TOUR[S.round].key) : S.diff);
        startServe();
      }

      /* 🏆 토너먼트 라운드 시작: 0=8강, 1=4강, 2=결승 */
      function startRound(round) {
        S.mode = 'tournament';
        S.round = clamp(round === undefined ? 0 : round, 0, TOUR.length - 1);
        S.roundIntro = true;
        resetMatchCore();
        updateModeUi();
        updateHud();
        pushEvent('new-round', null, TOUR[S.round].key);
        startServe();
      }
      function startTournament() { startRound(0); }

      /* ── AI 예측(도착 x) ── */
      function predictArrivalX() {
        var b = S.ball, cfg = curCfg();
        var x = b.x, y = b.y, z = b.z, vx = b.vx, vy = b.vy, vz = b.vz;
        var spin = b.spin * cfg.spinRead;
        var kp = b.kickPow === undefined ? 1 : b.kickPow;
        var dt = 1 / 120;
        for (var i = 0; i < 460; i++) {
          var py = y;
          if (z > 0 || vz > 0) { vz -= GRAV * dt; z += vz * dt; if (z < 0) z = 0; }
          if (z > 0 && spin) { vx += spin * SPIN_AIR * dt; spin *= Math.exp(-0.30 * dt); }
          x += vx * dt; y += vy * dt;
          if (z <= 0 && vz < 0) {
            z = 0; vz = Math.max(40, -vz * BOUNCE_E);
            if (Math.abs(spin) > 0.01) { vx += spin * BOUNCE_KICK * kp; spin *= BOUNCE_KICK_LOSS; }
            vx *= 0.985; vy *= 0.985;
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
        // 마우스·터치 휘두름(앞뒤 vy · 좌우 mvx)은 잠깐 기억했다 서서히 식는다
        var dk = Math.exp(-dt * 2.4);
        r.vy *= dk; r.mvx *= dk;
        if (r.vy < 3 && r.vy > -3) r.vy = 0;
        if (r.mvx < 3 && r.mvx > -3) r.mvx = 0;
        if (r.armed > 0) r.armed = Math.max(0, r.armed - dt);
        if (r.swingAnim > 0) r.swingAnim = Math.max(0, r.swingAnim - dt * 3.2);
        if (r.hitFlash > 0) r.hitFlash = Math.max(0, r.hitFlash - dt * 4);
      }

      function updateAI(dt) {
        var a = S.ai, cfg = curCfg();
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
        for (i = S.kicks.length - 1; i >= 0; i--) {
          S.kicks[i].life -= dt * 1.45;
          if (S.kicks[i].life <= 0) S.kicks.splice(i, 1);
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
        var b = S.ball, cfg = curCfg();
        var prevY = b.y;
        // 수직 운동(중력)
        if (b.z > 0 || b.vz > 0) {
          b.vz -= GRAV * dt;
          b.z += b.vz * dt;
          if (b.z < 0) b.z = 0;
        }
        // 좌우 스핀(마그누스): 공중에서 바운드 후 꺾일 방향으로 살짝 호를 그린다
        if (b.z > 0 && Math.abs(b.spin) > 0.001) {
          b.vx += b.spin * SPIN_AIR * dt;
          b.spin *= Math.exp(-0.30 * dt);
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
              var kp = b.kickPow === undefined ? 1 : b.kickPow;
              var impulse = b.spin * BOUNCE_KICK * kp;   // 탁구대 마찰: 바운드 순간 스핀 방향으로 팍!
              b.vx += impulse;
              b.spin *= BOUNCE_KICK_LOSS;
              if (Math.abs(impulse) > 150 && S.phase === 'rally') bounceKickFx(b.x, b.y, impulse);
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
            addPop(rp.x, rp.y - 64, '스매시 준비!', '#ffe27a', 22);
            sfx('select');
          } else {
            addPop(rp.x, rp.y - 64, '조금 더 기다려!', '#cfe0ff', 20);
          }
        } else if (S.hitter === 'player') {
          addPop(rp.x, rp.y - 64, '상대 공을 기다려!', '#cfe0ff', 20);
        }
      }

      /* ── 🏆 토너먼트 라운드 배지(화면 왼쪽 위 — 전광판·스윙 게이지와 겹치지 않게) ── */
      function drawTrophyIcon(c, cx, cy, s) {
        c.save();
        c.translate(cx, cy); c.scale(s, s);
        var g = c.createLinearGradient(0, -14, 0, 12);
        g.addColorStop(0, '#fff6c2'); g.addColorStop(0.5, '#ffd24a'); g.addColorStop(1, '#e09612');
        c.fillStyle = g; c.strokeStyle = '#6e4204'; c.lineWidth = 1.7;
        c.beginPath();
        c.moveTo(-8, -12); c.lineTo(8, -12);
        c.quadraticCurveTo(8, 0, 3, 2); c.lineTo(-3, 2); c.quadraticCurveTo(-8, 0, -8, -12);
        c.closePath(); c.fill(); c.stroke();
        c.beginPath(); c.arc(-8, -7, 4.6, Math.PI * 0.5, Math.PI * 1.5); c.stroke();
        c.beginPath(); c.arc(8, -7, 4.6, -Math.PI * 0.5, Math.PI * 0.5); c.stroke();
        c.fillRect(-2, 2, 4, 5); c.strokeRect(-2, 2, 4, 5);
        c.fillRect(-6.5, 7, 13, 4); c.strokeRect(-6.5, 7, 13, 4);
        c.restore();
      }

      function drawTourBadge(c) {
        if (S.mode !== 'tournament') return;
        var t = TOUR[S.round];
        // 2026-12-21: 모바일에서도 읽히도록 배지·글씨 확대
        var x = 10, y = 12, w = 214, h = 94;
        c.save();
        c.fillStyle = 'rgba(6,12,38,.92)';
        rr(c, x, y, w, h, 14); c.fill();
        c.strokeStyle = t.color; c.lineWidth = 2.8;
        rr(c, x, y, w, h, 14); c.stroke();
        drawTrophyIcon(c, x + 24, y + 22, 0.96);
        c.textAlign = 'left'; c.textBaseline = 'middle';
        c.font = '900 20px ' + FONT;
        c.fillStyle = t.color;
        c.fillText(t.name, x + 44, y + 22);
        c.textAlign = 'right';
        c.font = '800 14px ' + FONT;
        c.fillStyle = '#b6c9f5';
        c.fillText((S.round + 1) + ' / ' + TOUR.length, x + w - 11, y + 22);
        c.textAlign = 'left';
        c.font = '900 17px ' + FONT;
        c.fillStyle = '#f2f7ff';
        c.fillText(t.opp, x + 14, y + 51);
        // 라운드 진행 핍 3개 (완료=금색 · 현재=하늘색 펄스 · 탈락=분홍 · 예정=어두움)
        var pipW = 58, pipGap = 6, pipX = x + 14, pipY = y + 79;
        for (var i = 0; i < TOUR.length; i++) {
          var done = i < S.round || (S.matchOver && S.matchWinner === 'player' && i === S.round);
          var lost = S.matchOver && S.matchWinner === 'ai' && i === S.round;
          var cur = i === S.round && !done && !lost;
          var px = pipX + i * (pipW + pipGap);
          c.fillStyle = done ? '#ffd24a' : lost ? '#ff6a86' : 'rgba(140,170,255,.22)';
          rr(c, px, pipY - 5, pipW, 10, 5); c.fill();
          if (cur) {
            var pulse = 0.5 + 0.5 * Math.sin(S.time * 6);
            c.fillStyle = 'rgba(126,240,255,' + (0.45 + 0.4 * pulse).toFixed(2) + ')';
            rr(c, px, pipY - 5, pipW * (0.45 + 0.25 * pulse), 10, 5); c.fill();
            c.strokeStyle = 'rgba(126,240,255,.85)'; c.lineWidth = 1.6;
            rr(c, px, pipY - 5, pipW, 10, 5); c.stroke();
          }
        }
        c.restore();
      }

      /* ── 스윙 힘 게이지(화면 오른쪽 위) ── */
      function drawPowerGauge(c) {
        var pw = racketPower();
        var gw = 190, gh = 30, gx = W - gw - 12, gy = 12;
        c.save();
        c.fillStyle = 'rgba(8,14,42,.78)';
        rr(c, gx, gy, gw, gh, 16); c.fill();
        c.strokeStyle = 'rgba(140,180,255,.55)'; c.lineWidth = 1.8; rr(c, gx, gy, gw, gh, 16); c.stroke();
        c.font = '900 15px ' + FONT; c.textAlign = 'left'; c.textBaseline = 'middle';
        c.fillStyle = 'rgba(230,240,255,.98)';
        c.fillText('스윙 힘', gx + 10, gy + gh / 2 + 1);
        var bx = gx + 76, bw = gw - 88, bh = 14, by = gy + (gh - bh) / 2;
        c.fillStyle = 'rgba(255,255,255,.16)'; rr(c, bx, by, bw, bh, 7); c.fill();
        var g = c.createLinearGradient(bx, 0, bx + bw, 0);
        g.addColorStop(0, '#7ef0ff'); g.addColorStop(0.55, '#ffe27a'); g.addColorStop(1, '#ff7a5c');
        c.fillStyle = g;
        if (pw > 0.02) { rr(c, bx, by, Math.max(8, bw * pw), bh, 7); c.fill(); }
        c.restore();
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
        drawPowerGauge(c);
        drawTourBadge(c);
        // 서브 대기 안내
        if (S.phase === 'serve') {
          var msg = S.server === 'player' ? '내 서브! (Space/클릭)' : 'AI 서브…';
          var mw = 360, mx = 340 - mw / 2, my = 866;
          c.fillStyle = 'rgba(8,12,40,.72)';
          rr(c, mx, my - 24, mw, 48, 24); c.fill();
          c.strokeStyle = S.server === 'player' ? 'rgba(255,226,122,.85)' : 'rgba(170,200,255,.7)';
          c.lineWidth = 2.2;
          rr(c, mx, my - 24, mw, 48, 24); c.stroke();
          c.font = '900 24px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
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
      function pointerToCanvasPos(e) {
        var rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return { x: CAM.px, y: H / 2 };
        return { x: (e.clientX - rect.left) / rect.width * W, y: (e.clientY - rect.top) / rect.height * H };
      }
      var ptrTrace = { t: 0, x: 0, y: 0, has: false };
      var touchDrag = null;   // 2026-12-21: 모바일은 손가락 위치로 점프하지 않고 '상대 이동(드래그)' — 라켓을 가리지 않는다
      function tracePointer(e, pos) {
        var now = (window.performance && performance.now) ? performance.now() : Date.now();
        var dtp = (now - ptrTrace.t) / 1000;
        if (ptrTrace.has && dtp > 0.003 && dtp < 0.30) {
          var sR = CAM.f / (CAM.y - PR_Y);
          var wvx = clamp((pos.x - ptrTrace.x) / sR / dtp, -2200, 2200);
          var wvy = clamp(-(pos.y - ptrTrace.y) / sR / dtp, -2200, 2200);   // 위로(탁구대 쪽) 밀면 +
          S.racket.mvx = S.racket.mvx * 0.30 + wvx * 0.70;
          S.racket.vy = S.racket.vy * 0.30 + wvy * 0.70;
        }
        ptrTrace.t = now; ptrTrace.x = pos.x; ptrTrace.y = pos.y; ptrTrace.has = true;
      }
      canvas.addEventListener('pointermove', function (e) {
        if (e.pointerType === 'touch') {
          if (!touchDrag || touchDrag.id !== e.pointerId) return;
          var tpos = pointerToCanvasPos(e);
          var sRk = CAM.f / (CAM.y - PR_Y);
          var tdx = (tpos.x - touchDrag.lastX) / sRk;   // 화면에서 움직인 만큼 라켓도 똑같이(1:1) 이동
          S.racket.targetX = clamp(S.racket.targetX + tdx, RACKET_MIN, RACKET_MAX);
          touchDrag.lastX = tpos.x; touchDrag.lastY = tpos.y;
          tracePointer(e, tpos);
          return;
        }
        var pos = pointerToCanvasPos(e);
        S.racket.targetX = screenToRacketX(pos.x);
        tracePointer(e, pos);
      }, { signal: ac.signal });
      canvas.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        var pos = pointerToCanvasPos(e);
        if (e.pointerType === 'touch') {
          // 2026-12-21: 터치를 내려놓는 순간 라켓이 손가락 밑으로 튀지 않게 — 상대 드래그 시작 · 서브 때만 서브 시작
          touchDrag = { id: e.pointerId, lastX: pos.x, lastY: pos.y };
          ptrTrace.has = false;
          tracePointer(e, pos);
          if (S.phase === 'serve' && S.server === 'player') triggerSmash();
          try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
          return;
        }
        S.racket.targetX = screenToRacketX(pos.x);
        ptrTrace.has = false;
        tracePointer(e, pos);
        triggerSmash();
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      }, { signal: ac.signal });
      ['pointerup', 'pointercancel'].forEach(function (t) {
        canvas.addEventListener(t, function (e) {
          if (touchDrag && touchDrag.id === e.pointerId) touchDrag = null;
        }, { signal: ac.signal });
      });
      canvas.addEventListener('pointerleave', function () { ptrTrace.has = false; }, { signal: ac.signal });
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
      modeEl.addEventListener('click', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('.pp-modebtn') : null;
        if (!btn || !modeEl.contains(btn)) return;
        var m = btn.getAttribute('data-mode');
        sfx('select');
        btn.blur();
        if (m === 'tournament') {
          startTournament();          // 클릭할 때마다 8강부터 새 토너먼트
        } else if (m === 'free') {
          S.mode = 'free';
          newMatch();
        }
      }, { signal: ac.signal });
      newBtn.addEventListener('click', function () {
        sfx('select'); newBtn.blur();
        if (S.mode === 'tournament') {
          if (S.matchOver && S.matchWinner === 'player' && S.round < TOUR.length - 1) startRound(S.round + 1);
          else if (S.matchOver && S.matchWinner === 'player') startTournament();
          else startRound(S.round);
        } else newMatch();
      }, { signal: ac.signal });
      retryBtn.addEventListener('click', function () {
        sfx('select'); retryBtn.blur();
        if (S.mode === 'tournament') {
          if (S.matchOver && S.matchWinner === 'player') {
            if (S.round < TOUR.length - 1) startRound(S.round + 1);
            else startTournament();
          } else {
            startRound(S.round);
          }
        } else newMatch();
      }, { signal: ac.signal });
      altBtn.addEventListener('click', function () {
        sfx('select'); altBtn.blur();
        if (S.mode === 'tournament') startTournament(); else newMatch();
      }, { signal: ac.signal });

      /* ── 시작: 기본 모드 = 🏆 토너먼트 8강전 (자유 대전은 🎯 자유 대전 버튼) ── */
      updateModeUi();
      updateHud();
      startTournament();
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
