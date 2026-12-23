/* 동구 아케이드 — 게임 30: 💣 동구 포트리스 (눈 달린 궤도 장갑 탱크 6종 · 1:1~4:4 · 토너먼트 · 무기 업그레이드) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };

  /* ── 상수 ─────────────────────────────────────────── */
  /* 2026-12-20: 우측 패널을 없애고 전장을 가로로 넓힘 (960×540 → 1200×640, 1.25배 스케일) */
  var W = 1200, H = 640, CELL = 2, GW = 600, GH = 320;
  var SX = W / 960, SY = H / 540;      // 옛 맵 좌표(960×540 기준) → 새 전장 좌표
  var GRAVITY = 650, WIND_ACC = 13.75, BASE_MOVE = 108;
  /* 2026-12-20g: 포트리스식 사거리 밸런스 — 파워 55~75%면 화면 중앙~반대편 적에게 충분히 닿고,
     100%(MAX)로 쏘면 강한 역풍(-9)에도 전장 끝(1000~1150px)을 여유 있게 넘어간다.
     기존 (250 + 4.0·p)×1.25 → (180 + 6.6·p)×1.25 (100% 45° 무풍 비행거리 1015px → 1696px, 체공 1.77s → 2.28s) */
  var LAUNCH_BASE = 180, LAUNCH_SLOPE = 6.6;
  /* AI 실력 단계(0:1:1 → 1:2:2 → 2:3:3 → 3:4:4 결승)별 조준 오차 — 초반엔 크게 빗나가고 결승으로 갈수록 정교해진다 */
  var AI_ERR = [140, 115, 84, 58];         // 조준점 흔들림(px) — 탄착 거리 오차의 기준
  var AI_WILD = [0.20, 0.14, 0.08, 0.03]; // 가끔 크게 빗나가는 '삑사리' 확률(오차 ×2)
  var AI_PJIT = [3.5, 2.6, 1.8, 1.1];     // 파워 미세 흔들림(%p)
  var AI_AJIT = [2.2, 1.7, 1.2, 0.7];     // 각도 미세 흔들림(°)
  var AI_ELEV_MIN = 15, AI_ELEV_MAX = 80; // AI 정면 포격 고각 범위(지면 기준 15°~80°)
  /* 2026-12-20: AI 난이도(초급·중급·고급) — 단계(0:1:1 → 1:2:2 → 2:3:3 → 3:4:4 결승)별 조준 오차.
     err: 조준점 흔들림(px) · wild: 크게 빗나가는 '삑사리' 확률(오차 ×2) · ajit: 각도 흔들림(°) · pjit: 파워 흔들림(%p)
     windKnow: AI가 바람을 읽는 정확도(1=정확, 0.18=거의 못 읽음) · windNoise: 바람 눈금 오차(±)
     refine: false면 1차 격자 탐색만 하고 정밀 보정을 생략해 사람처럼 성기게 조준한다
     고급(hard)은 기존 난이도 그대로(정확한 바람 계산 + 좁은 오차), 중급·초급은 라운드가 올라가도 충분히 빗나가게 잡았다 */
  var AI_DIFF_ORDER = ['easy', 'normal', 'hard'];
  var AI_DIFFS = {
    easy:   { key: 'easy', name: '초급', icon: '🐣', tag: '입문', desc: '많이 빗나가고 바람도 잘 못 읽어요',
              err: [640, 620, 600, 580], wild: [0.50, 0.48, 0.45, 0.40],
              ajit: [5.2, 4.8, 4.4, 4.0], pjit: [7.2, 6.4, 5.6, 4.8],
              windKnow: 0.18, windNoise: 3.0, refine: false },
    normal: { key: 'normal', name: '중급', icon: '🎯', tag: '기본', desc: '적당히 맞추고 바람·장거리에서 자주 빗나가요',
              err: [280, 290, 300, 310], wild: [0.28, 0.26, 0.23, 0.20],
              ajit: [3.3, 2.8, 2.3, 1.8], pjit: [4.8, 4.1, 3.4, 2.7],
              windKnow: 0.50, windNoise: 1.6, refine: true },
    hard:   { key: 'hard', name: '고급', icon: '🔥', tag: '고수', desc: '바람까지 정확히 계산하는 강한 상대',
              err: AI_ERR, wild: AI_WILD, ajit: AI_AJIT, pjit: AI_PJIT,
              windKnow: 1.0, windNoise: 0, refine: true }
  };
  var CHARGE_RATE = 92;
  var BASE_ANGLE_SPEED = 52;

  var BEST_KEY = 'fortress_trophy';
  var UP_KEY = 'fortress_up';
  var SAVE_KEY = 'fortress_save';
  var TOUR_KEY = 'fortress_tour';
  var DIFF_KEY = 'fortress_ai_diff';

  /* ── 탱크 6종 ─────────────────────────────────────── */
  var TANK_ORDER = ['cannon', 'missile', 'multi', 'laser', 'super', 'rock'];
  var TANK_TYPES = {
    cannon: {
      name: '캐논', role: '밸런스', desc: '균형 잡힌 올라운더 포탄', hp: 105, r: 30,
      color: '#58c24a', dark: '#2c7a2a', light: '#a5e88f', accent: '#ffe27a',
      basic: { name: '일반탄', dmg: 28, blast: 46, speed: 1, gscale: 1, kind: 'normal' },
      special: { name: '강화특수탄', dmg: 46, blast: 66, speed: 1.02, gscale: 1, kind: 'heavy' }
    },
    missile: {
      name: '미사일', role: '유도', desc: '적을 스스로 쫓아가는 유도탄', hp: 94, r: 29,
      color: '#3ea6f5', dark: '#1c5fa8', light: '#a8dcff', accent: '#ff7043',
      basic: { name: '미니미사일', dmg: 22, blast: 34, speed: 1.06, gscale: 0.95, homing: 1.6, kind: 'missile' },
      special: { name: '유도미사일', dmg: 40, blast: 56, speed: 1.1, gscale: 0.95, homing: 3.4, kind: 'missile' }
    },
    multi: {
      name: '멀티', role: '확산', desc: '3연발 확산탄으로 범위 공격', hp: 98, r: 29,
      color: '#ffa53b', dark: '#b8600a', light: '#ffd9a0', accent: '#fff1c2',
      basic: { name: '소형탄', dmg: 18, blast: 28, speed: 1.04, gscale: 1, kind: 'pellet' },
      special: { name: '3연발 확산탄', dmg: 17, blast: 32, speed: 1.02, gscale: 1, multi: 3, spread: 9, kind: 'pellet' }
    },
    laser: {
      name: '레이저', role: '관통', desc: '빠르고 지형을 잘 파는 광선', hp: 90, r: 29,
      color: '#a867e8', dark: '#5b2d94', light: '#e0c4ff', accent: '#7df3ff',
      basic: { name: '고속 레이저', dmg: 20, blast: 26, speed: 1.5, gscale: 0.45, kind: 'laser' },
      special: { name: '관통 레이저', dmg: 34, blast: 34, speed: 2.1, gscale: 0.2, pierce: true, kind: 'laser' }
    },
    super: {
      name: '슈퍼', role: '폭발', desc: '강력한 폭발로 지형을 쓸어버림', hp: 114, r: 32,
      color: '#ef5350', dark: '#9e2424', light: '#ffb3ad', accent: '#ffd166',
      basic: { name: '중포탄', dmg: 34, blast: 58, speed: 0.95, gscale: 1.05, kind: 'heavy' },
      special: { name: '메가밤', dmg: 54, blast: 102, speed: 0.92, gscale: 1.05, kind: 'heavy' }
    },
    rock: {
      name: '메가록', role: '고각', desc: '고각 포격! 거대 바위를 떨군다', hp: 120, r: 32,
      color: '#a1887f', dark: '#5d4037', light: '#d7ccc8', accent: '#7cb342',
      basic: { name: '고각 돌탄', dmg: 30, blast: 50, speed: 0.98, gscale: 1.15, kind: 'rock' },
      special: { name: '거대 바위', dmg: 48, blast: 92, speed: 0.96, gscale: 1.22, kind: 'rock' }
    }
  };

  /* ── 업그레이드 창고 ───────────────────────────────── */
  var UPGRADES = [
    { key: 'atk', name: '포탄 공격력', icon: '💥', desc: '모든 포탄의 피해량 증가', effect: function (lv) { return '피해 +' + (lv * 8) + '%'; } },
    { key: 'blast', name: '폭발 · 지형파괴', icon: '🕳️', desc: '폭발·지형 파괴 범위 증가', effect: function (lv) { return '범위 +' + (lv * 7) + '%'; } },
    { key: 'arm', name: '장갑 체력', icon: '🛡️', desc: '내 모든 탱크 최대 체력 증가', effect: function (lv) { return '체력 +' + (lv * 14); } },
    { key: 'mob', name: '이동 · 각도', icon: '👟', desc: '이동 속도·연료, 각도 조절 속도 증가', effect: function (lv) { return '이동 +' + (lv * 15) + '% · 각도 +' + (lv * 10) + '%'; } },
    { key: 'slot', name: '특수탄 · 아이템', icon: '🎒', desc: '특수탄·더블샷·파워업·메가밤·수리킷 증가', effect: function (lv) { return '특수탄 ' + (2 + lv) + '발 · 아이템 +' + lv; } }
  ];
  var UP_COSTS = [60, 110, 180, 280, 420];
  var UP_MAX = 5;

  /* ── 토너먼트 4라운드 ──────────────────────────────── */
  var TOUR_ROUNDS = [
    { name: '1라운드', size: 1, reward: 70, map: 'hill' },
    { name: '2라운드', size: 2, reward: 120, map: 'bridge' },
    { name: '준결승', size: 3, reward: 180, map: 'valley' },
    { name: '결승', size: 4, reward: 300, map: 'islands' }
  ];

  /* ── 맵 4종 ───────────────────────────────────────── */
  var MAPS = {
    hill: {
      name: '초록 언덕', sky: ['#69c2ff', '#e2f5ff'], sun: '#fff6b0', far: '#8cc9a8', cloud: '#ffffff',
      pal: { grass: '#7ed957', grassHi: '#b6f27f', soil: '#9a6636', dirt: '#7a4d28', deep: '#55341b' },
      zones: { left: [105, 382], right: [818, 1095] }
    },
    bridge: {
      name: '무너지는 다리', sky: ['#ffb36b', '#ffedd0'], sun: '#fff2b8', far: '#c99a8a', cloud: '#fff4e4',
      pal: { grass: '#c7a14a', grassHi: '#e9cc79', soil: '#a06a3a', dirt: '#7e5029', deep: '#553218' },
      zones: { left: [80, 350], right: [850, 1120] }
    },
    islands: {
      name: '하늘 섬', sky: ['#4aa8f0', '#c8ecff'], sun: '#fff7c2', far: '#a9d4f2', cloud: '#ffffff', sea: true,
      pal: { grass: '#79d16b', grassHi: '#b8ef8f', soil: '#94703f', dirt: '#74542f', deep: '#4e3720' },
      zones: { left: [98, 422], right: [778, 1102] }
    },
    valley: {
      name: '메아리 계곡', sky: ['#8fd8d0', '#eafcf4'], sun: '#fff6c9', far: '#7dc4ac', cloud: '#ffffff',
      pal: { grass: '#6ecf7a', grassHi: '#acf08f', soil: '#8f6238', dirt: '#6e4926', deep: '#4b3019' },
      zones: { left: [80, 298], right: [902, 1120] }
    }
  };
  var MAP_KEYS = ['hill', 'bridge', 'valley', 'islands'];

  /* ── 저장 ─────────────────────────────────────────── */
  function loadSave() {
    var s = Arcade.storage.get(SAVE_KEY, null);
    if (!s || typeof s !== 'object') s = {};
    return { coins: Math.max(0, Number(s.coins) || 0), trophies: Math.max(0, Number(s.trophies) || 0), wins: Math.max(0, Number(s.wins) || 0) };
  }
  function writeSave() {
    Arcade.storage.set(SAVE_KEY, G.save);
    Arcade.storage.set(BEST_KEY, G.save.trophies);
  }
  function loadUp() {
    var u = Arcade.storage.get(UP_KEY, null) || {};
    var o = {};
    UPGRADES.forEach(function (up) {
      var lv = Math.floor(Number(u[up.key]) || 0);
      o[up.key] = Math.max(0, Math.min(UP_MAX, lv));
    });
    return o;
  }
  function writeUp() { Arcade.storage.set(UP_KEY, G.up); }
  function loadTour() {
    var t = Arcade.storage.get(TOUR_KEY, null) || {};
    var round = Math.floor(Number(t.round) || 0);
    if (round < 0 || round > 3) round = 0;
    return { active: !!t.active && round <= 3, round: round };
  }
  function writeTour() { Arcade.storage.set(TOUR_KEY, G.tour); }
  function loadDiff() {
    var d = Arcade.storage.get(DIFF_KEY, null);
    return (typeof d === 'string' && AI_DIFFS[d]) ? d : 'normal';
  }
  function writeDiff() { Arcade.storage.set(DIFF_KEY, G.aiDiff); }

  /* ── 전용 스타일 주입 ─────────────────────────────── */
  function injectStyle() {
    if (typeof document === 'undefined' || document.getElementById('ft-style')) return;
    var st = document.createElement('style');
    st.id = 'ft-style';
    st.textContent = [
      '.theme-fortress{background:radial-gradient(circle at 50% 35%, #5ec7ff 0%, #1d6fd1 46%, #0a2a66 100%)}',
      '.ft-root{width:100%;display:flex;flex-direction:column;gap:10px}',
      '.ft-view{width:100%}',
      '.ft-view[hidden]{display:none!important}',
      /* ── 로비·설정·상점 공통 카드 ── */
      '.ft-lobby,.ft-setup,.ft-shop{max-width:860px;margin:0 auto;background:linear-gradient(180deg,#16306e 0%,#0b1a44 100%);border:3px solid #ffd166;border-radius:18px;padding:14px 14px 16px;color:#eaf1ff;box-shadow:0 8px 0 rgba(4,10,30,.55),0 16px 32px rgba(0,0,0,.42)}',
      '.ft-lobby-title{font-size:clamp(22px,4vw,30px);font-weight:900;letter-spacing:-.02em;color:#ffe27a;text-shadow:0 2px 0 #5a3200,0 0 18px rgba(255,200,61,.45);margin:0 0 3px}',
      '.ft-lobby-sub{margin:0 0 12px;font-size:12.5px;color:#cfdcff;line-height:1.5;word-break:keep-all}',
      '.ft-lobby-grid{display:grid;grid-template-columns:1fr;gap:9px}',
      '.ft-bigbtn{display:flex;flex-direction:column;align-items:flex-start;gap:3px;width:100%;text-align:left;padding:12px 14px;border-radius:14px;border:2.5px solid #10174d;font-weight:900;font-size:16px;color:#1c2258;cursor:pointer;box-shadow:0 5px 0 rgba(6,12,40,.65);transition:transform .08s;font-family:inherit;line-height:1.25}',
      '.ft-bigbtn small{font-size:11.5px;font-weight:800;opacity:.82;line-height:1.35}',
      '.ft-bigbtn:active{transform:translateY(3px);box-shadow:0 2px 0 rgba(6,12,40,.65)}',
      '.ft-bigbtn.tour{background:linear-gradient(180deg,#fff3b0 0%,#ffc83d 55%,#ff9f1c 100%)}',
      '.ft-bigbtn.tour.active{outline:3px solid #fff;outline-offset:2px}',
      '.ft-bigbtn.free{background:linear-gradient(180deg,#c8f1ff 0%,#5ec7ff 55%,#2b8fe0 100%);color:#08214a}',
      '.ft-bigbtn.shop{background:linear-gradient(180deg,#eadcff 0%,#b48cff 55%,#7b4fe0 100%);color:#22104a}',
      '.ft-free-sizes{display:grid;grid-template-columns:repeat(4,1fr);gap:7px;margin-top:2px}',
      '.ft-free-sizes[hidden]{display:none!important}',
      '.ft-sizebtn{min-height:52px;border-radius:12px;border:2.5px solid #10174d;background:linear-gradient(180deg,#ffffff,#d8e6ff);color:#123;font-weight:900;font-size:16px;cursor:pointer;box-shadow:0 4px 0 rgba(6,12,40,.65);font-family:inherit}',
      '.ft-sizebtn small{display:block;font-size:10px;font-weight:800;color:#4a5a8a}',
      '.ft-sizebtn:active{transform:translateY(2px);box-shadow:0 2px 0 rgba(6,12,40,.65)}',
      '.ft-roster{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin-top:12px}',
      '.ft-roster-item{display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 2px 5px;border-radius:11px;background:rgba(255,255,255,.07);border:1.5px solid rgba(160,190,255,.25)}',
      '.ft-roster-item b{display:block;font-size:11px;color:#fff;letter-spacing:-.02em;text-align:center}',
      '.ft-roster-item small{display:block;font-size:9px;color:#b9c8f2;text-align:center;line-height:1.25;word-break:keep-all}',
      '.ft-roster-item svg{width:100%;max-width:44px;height:auto;display:block}',
      '.ft-lobby-note{margin:10px 0 0;font-size:11.5px;color:#c3d2f7;line-height:1.6;word-break:keep-all}',
      '.ft-lobby-note b{color:#ffe27a}',
      /* ── 설정 화면 ── */
      '.ft-setup-head{display:flex;flex-direction:column;gap:2px;margin-bottom:10px}',
      '.ft-setup-head h2{margin:0;font-size:clamp(18px,3.2vw,23px);font-weight:900;color:#ffe27a}',
      '.ft-setup-head p{margin:0;font-size:12px;color:#cfdcff;line-height:1.5}',
      '.ft-slots{display:flex;flex-direction:column;gap:7px}',
      '.ft-slot{display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:13px;background:rgba(255,255,255,.08);border:1.5px solid rgba(160,190,255,.3)}',
      '.ft-slot-num{flex:0 0 auto;font-size:11px;font-weight:900;color:#0f1d44;background:#ffd166;border-radius:999px;padding:3px 7px}',
      '.ft-slot svg{width:42px;height:42px;flex:0 0 auto}',
      '.ft-slot-info{flex:1 1 auto;min-width:0;display:flex;flex-direction:column}',
      '.ft-slot-info b{font-size:14px;color:#fff}',
      '.ft-slot-info small{font-size:10.5px;color:#b9c8f2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.ft-arrowbtn{width:38px;height:38px;border-radius:10px;border:2px solid #10174d;background:linear-gradient(180deg,#fff,#d8e6ff);color:#16224a;font-weight:900;font-size:15px;cursor:pointer;box-shadow:0 3px 0 rgba(6,12,40,.6);flex:0 0 auto;font-family:inherit}',
      '.ft-arrowbtn:active{transform:translateY(2px);box-shadow:0 1px 0 rgba(6,12,40,.6)}',
      '.ft-aiteam{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:10px;padding:7px 9px;border-radius:12px;background:rgba(255,90,90,.12);border:1.5px dashed rgba(255,140,140,.45);font-size:11.5px;color:#ffd6d6;font-weight:800}',
      '.ft-aiteam span.ai-item{display:inline-flex;align-items:center;gap:3px;background:rgba(0,0,0,.25);border-radius:999px;padding:2px 7px 2px 2px}',
      '.ft-aiteam svg{width:24px;height:24px}',
      '.ft-aiteam .ft-diffchip{display:inline-flex;align-items:center;gap:2px;background:#ffd166;color:#3a2000;border-radius:999px;padding:2px 8px;font-weight:900;font-size:11px}',
      /* ── AI 난이도 (초급·중급·고급) ── */
      '.ft-diff{margin-top:10px;padding:8px 9px 9px;border-radius:13px;background:rgba(255,255,255,.07);border:1.5px solid rgba(160,190,255,.3)}',
      '.ft-diff-head{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px}',
      '.ft-diff-head b{font-size:12.5px;color:#ffe27a;font-weight:900}',
      '.ft-diff-head span{font-size:11px;color:#cfdcff;font-weight:800;line-height:1.35}',
      '.ft-diff-btns{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}',
      '.ft-diffbtn{display:flex;align-items:center;justify-content:center;gap:5px;min-height:50px;padding:4px 5px;border-radius:12px;border:2px solid #10174d;background:linear-gradient(180deg,#ffffff,#d8e6ff);color:#16224a;font-weight:900;font-size:14px;cursor:pointer;box-shadow:0 3px 0 rgba(6,12,40,.6);font-family:inherit;line-height:1.1}',
      '.ft-diffbtn .ico{font-size:19px;line-height:1}',
      '.ft-diffbtn .txt{display:flex;flex-direction:column;align-items:flex-start}',
      '.ft-diffbtn b{font-weight:900;letter-spacing:-.02em}',
      '.ft-diffbtn small{font-size:9.5px;font-weight:800;color:#4a5a8a}',
      '.ft-diffbtn:active{transform:translateY(2px);box-shadow:0 1px 0 rgba(6,12,40,.6)}',
      '.ft-diffbtn.sel{outline:2.5px solid #fff;outline-offset:1px}',
      '.ft-diffbtn.sel small{color:inherit;opacity:.8}',
      '.ft-diffbtn.sel[data-diff="easy"]{background:linear-gradient(180deg,#e8ffd9 0%,#8fe36f 100%);border-color:#0f5a1a;box-shadow:0 3px 0 #0d4a18}',
      '.ft-diffbtn.sel[data-diff="normal"]{background:linear-gradient(180deg,#e0f2ff 0%,#6fb8ff 100%);border-color:#0d3f7a;box-shadow:0 3px 0 #0a2c58}',
      '.ft-diffbtn.sel[data-diff="hard"]{background:linear-gradient(180deg,#ffe2d6 0%,#ff8a6a 100%);border-color:#7a1c00;box-shadow:0 3px 0 #5a1200}',
      '.ft-lobby-diffnote{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:10px 0 0;font-size:11.5px;color:#cfdcff;font-weight:800}',
      '.ft-lobby-diffnote b{color:#ffe27a;background:rgba(0,0,0,.28);border:1px solid rgba(255,209,102,.45);border-radius:999px;padding:2px 8px;font-size:11.5px}',
      '.ft-lobby-diffnote small{font-size:10.5px;color:#a9bdf0;font-weight:700}',
      '.ft-setup-btns{display:flex;gap:7px;flex-wrap:wrap;margin-top:12px}',
      '.ft-setup-btns .btn{flex:1 1 auto;min-height:46px;font-size:14px;font-weight:900;border-radius:12px}',
      '.ft-setup-btns .btn.primary{flex:2 1 180px;font-size:16px}',
      /* ── 상점 ── */
      '.ft-shop-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;flex-wrap:wrap}',
      '.ft-shop-head h2{margin:0;font-size:clamp(18px,3.2vw,23px);font-weight:900;color:#ffe27a}',
      '.ft-shop-coins{font-family:var(--mono);font-weight:900;font-size:15px;color:#ffd166;background:rgba(0,0,0,.3);border:1.5px solid rgba(255,209,102,.5);border-radius:999px;padding:4px 12px}',
      '.ft-up-list{display:flex;flex-direction:column;gap:7px}',
      '.ft-up{display:flex;align-items:center;gap:8px;padding:8px;border-radius:13px;background:rgba(255,255,255,.08);border:1.5px solid rgba(160,190,255,.3)}',
      '.ft-up-ico{font-size:24px;width:36px;text-align:center;flex:0 0 auto}',
      '.ft-up-info{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:1px}',
      '.ft-up-info b{font-size:13.5px;color:#fff}',
      '.ft-up-info small{font-size:10.5px;color:#b9c8f2;line-height:1.35}',
      '.ft-up-pips{display:flex;gap:2px;margin-top:2px}',
      '.ft-up-pips i{width:13px;height:6px;border-radius:3px;background:rgba(255,255,255,.18)}',
      '.ft-up-pips i.on{background:#ffd166;box-shadow:0 0 5px rgba(255,209,102,.7)}',
      '.ft-buybtn{flex:0 0 auto;min-width:78px;min-height:42px;border-radius:11px;border:2px solid #10174d;background:linear-gradient(180deg,#b6ffb0 0%,#4fdc54 55%,#1f9e34 100%);color:#06280d;font-weight:900;font-size:12px;cursor:pointer;box-shadow:0 3px 0 #0d4a18;font-family:inherit;line-height:1.2;padding:4px 6px}',
      '.ft-buybtn small{display:block;font-size:10px;font-weight:900}',
      '.ft-buybtn.poor{filter:grayscale(.75) brightness(.85);cursor:default}',
      '.ft-buybtn.max{background:linear-gradient(180deg,#ffe88f,#ffc83d);color:#3a2000;box-shadow:0 3px 0 #7a5200;cursor:default}',
      '.ft-buybtn:active:not(.poor):not(.max){transform:translateY(2px);box-shadow:0 1px 0 #0d4a18}',
      '.ft-shop-back{margin-top:11px;width:100%;min-height:44px;font-size:14px;font-weight:900;border-radius:12px}',
      /* ── 전투 화면 (1단 와이드 · 캔버스 위 HUD 오버레이) ── */
      '.ft-battle{display:block;width:100%}',
      '.ft-battle[hidden]{display:none!important}',
      '.ft-stage-wrap{position:relative;width:100%;max-width:1200px;margin:0 auto;aspect-ratio:1200/640;border-radius:16px;overflow:hidden;border:4px solid #0c1240;background:#0a2a66;box-shadow:0 0 0 2px rgba(140,170,255,.35),0 14px 30px rgba(0,0,0,.5);touch-action:none}',
      '.ft-canvas-box{position:relative;width:100%;aspect-ratio:1200/640;overflow:hidden;background:#0a2a66}',
      '.ft-canvas{width:100%;height:100%;display:block;touch-action:none}',
      '.ft-result{position:absolute;inset:0;z-index:8;display:none;align-items:center;justify-content:center;padding:12px;border-radius:12px}',
      '.ft-result.show{display:flex;animation:fadeIn .18s ease}',
      '.ft-result-card{width:min(100%,420px);text-align:center;padding:4px 6px}',
      '.ft-result-card h3{margin:0 0 4px;font-size:clamp(24px,4.6vw,32px);font-weight:900;letter-spacing:-.02em}',
      '.ft-result-card p{margin:0 0 6px;font-size:13px;line-height:1.5;word-break:keep-all}',
      '.ft-result-card .big{font-size:clamp(22px,4vw,30px);margin-bottom:10px}',
      '.ft-result-card .ov-actions{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}',
      '.ft-result-card .btn{min-height:46px;font-size:14px;font-weight:900;border-radius:12px;padding:8px 14px}',
      /* ── 상단 HUD 오버레이: 좌상단 차례·체력·무기 / 중앙 바람 / 우상단 팀 체력 ── */
      '.ft-hud-top{position:absolute;left:0;right:0;top:0;z-index:4;display:flex;align-items:flex-start;justify-content:space-between;gap:6px;padding:8px 9px 0;pointer-events:none}',
      '.ft-hud-tl{position:relative;flex:1 1 auto;min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:5px;padding-right:150px;pointer-events:none}',
      '.ft-hud-tc{position:absolute;left:50%;top:8px;transform:translateX(-50%);display:flex;justify-content:center;pointer-events:none}',
      '.ft-hud-tr{flex:0 0 auto;display:flex;justify-content:flex-end;min-width:0;pointer-events:none}',
      '.ft-turn-badge{display:flex;align-items:center;gap:6px;padding:3px 10px 3px 3px;border-radius:999px;background:rgba(8,22,54,.76);border:1.5px solid rgba(125,255,161,.8);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);color:#fff;max-width:100%;box-shadow:0 2px 8px rgba(0,0,0,.28)}',
      '.ft-turn-badge.ai{border-color:rgba(255,140,140,.85);background:rgba(76,16,24,.80)}',
      '.ft-turn-ico{width:30px;height:30px;flex:0 0 auto;border-radius:50%;background:rgba(255,255,255,.14);display:flex;align-items:center;justify-content:center;overflow:hidden}',
      '.ft-turn-ico svg{width:28px;height:28px;display:block}',
      '.ft-turn-txt{display:flex;flex-direction:column;line-height:1.15;min-width:0;gap:1px}',
      '.ft-turn-txt b{font-size:12.5px;font-weight:900;color:#7dffa1;white-space:nowrap;letter-spacing:-.01em}',
      '.ft-turn-badge.ai .ft-turn-txt b{color:#ff9c9c}',
      '.ft-turn-sub{font-size:10.5px;font-weight:800;color:#e4ebff;white-space:nowrap}',
      '.ft-turn-hp{width:100%;min-width:106px;height:5px;border-radius:3px;background:rgba(0,0,0,.55);overflow:hidden;margin-top:1px}',
      '.ft-turn-hp i{display:block;height:100%;width:100%;border-radius:3px;background:linear-gradient(90deg,#34d399,#7dffa1);transition:width .18s}',
      '.ft-turn-badge.ai .ft-turn-hp i{background:linear-gradient(90deg,#f87171,#ffb3ad)}',
      '.ft-weapons{display:flex;flex-wrap:wrap;align-items:center;gap:4px;pointer-events:auto;max-width:100%}',
      '.ft-wbtn{display:inline-flex;align-items:center;gap:4px;height:26px;padding:0 7px 0 3px;border-radius:9px;border:1.5px solid rgba(150,180,255,.46);background:rgba(9,18,52,.70);color:#eef3ff;font-weight:800;font-size:11px;cursor:pointer;font-family:inherit;line-height:1;white-space:nowrap;box-shadow:0 2px 0 rgba(4,8,28,.5);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);transition:transform .06s,background .1s}',
      '.ft-wbtn .num{flex:0 0 auto;width:18px;height:18px;border-radius:50%;background:#2a3a8a;color:#ffe27a;font-size:10px;font-weight:900;display:inline-flex;align-items:center;justify-content:center}',
      '.ft-wbtn .wn{display:inline-block}',
      '.ft-wbtn .wc{flex:0 0 auto;font-family:var(--mono);font-size:10px;font-weight:900;color:#ffd166}',
      '.ft-wbtn.sel{background:linear-gradient(180deg,#fff3b0 0%,#ffc83d 55%,#ff9f1c 100%);border-color:#fff3c4;color:#2a1502;box-shadow:0 2px 0 #8a4a00}',
      '.ft-wbtn.sel .num{background:#7a2e00;color:#fff3b0}',
      '.ft-wbtn.sel .wc{color:#7a2e00}',
      '.ft-wbtn:disabled,.ft-wbtn.off{opacity:.42;filter:grayscale(.55);cursor:default}',
      '.ft-wbtn:active:not(:disabled):not(.off){transform:translateY(2px);box-shadow:0 0 0 rgba(0,0,0,0)}',
      '.ft-wind{display:flex;align-items:center;gap:9px;padding:6px 14px 6px 13px;border-radius:999px;background:rgba(8,16,48,.82);border:2px solid rgba(125,243,255,.78);box-shadow:0 3px 12px rgba(0,0,0,.35),inset 0 1px 0 rgba(200,245,255,.2);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);line-height:1.1;transition:border-color .18s,background-color .18s}',
      '.ft-wind span{font-size:12.5px;font-weight:900;color:#9fe9ff;letter-spacing:.06em}',
      '.ft-wind b{display:inline-flex;align-items:center;gap:4px;font-family:var(--mono);font-size:21px;font-weight:900;color:#f2fdff;white-space:nowrap;line-height:1}',
      '.ft-wind b .ar{display:inline-block;font-style:normal;font-family:var(--mono);font-size:23px;line-height:1;transform:translateY(-1px)}',
      '.ft-wind b em{font-style:normal;letter-spacing:-.02em}',
      '.ft-wind b em.calm{font-family:inherit;font-size:15px;font-weight:900;letter-spacing:.02em}',
      '.ft-wind-bar{position:relative;width:66px;height:9px;border-radius:5px;background:rgba(255,255,255,.18);box-shadow:inset 0 1px 2px rgba(0,0,0,.45);overflow:hidden}',
      '.ft-wind-bar::after{content:"";position:absolute;left:50%;top:0;bottom:0;width:2px;margin-left:-1px;background:rgba(255,255,255,.42)}',
      '.ft-wind-bar i{position:absolute;top:0;bottom:0;left:50%;width:0;border-radius:4px;transition:width .18s,left .18s,background-color .18s}',
      /* 바람 세기(약/중/강)에 따른 색 구분 — 화살표·숫자·테두리·게이지 */
      '.ft-wind.w-calm{border-color:rgba(180,200,230,.6);background:rgba(24,32,58,.82)}',
      '.ft-wind.w-calm b{color:#dbe4ff}',
      '.ft-wind.w-weak{border-color:rgba(125,243,255,.74)}',
      '.ft-wind.w-weak b{color:#d9f7ff}',
      '.ft-wind.w-mid{border-color:rgba(255,209,102,.88);background:rgba(40,28,6,.84)}',
      '.ft-wind.w-mid b{color:#ffe28a}',
      '.ft-wind.w-strong{border-color:rgba(255,120,120,.96);background:rgba(62,12,20,.88);box-shadow:0 0 0 1px rgba(255,120,120,.32),0 3px 12px rgba(0,0,0,.4)}',
      '.ft-wind.w-strong b{color:#ffd2cc}',
      '.ft-hp{display:flex;gap:5px;align-items:flex-start}',
      '.ft-hpteam{display:flex;flex-direction:column;gap:3px}',
      '.ft-hpchip{display:flex;align-items:center;gap:3px;font-size:9.5px;font-weight:800;color:#dbe4ff;background:rgba(8,16,48,.66);border-radius:6px;padding:2px 5px;backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);min-width:90px;line-height:1.2}',
      '.ft-hpchip.dead{opacity:.38;text-decoration:line-through}',
      '.ft-hpchip.cur{outline:1.5px solid #ffe27a;background:rgba(22,34,84,.84)}',
      '.ft-hpchip span.nm{flex:0 0 auto;max-width:46px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}',
      '.ft-hpbar{flex:1 1 auto;height:5px;border-radius:3px;background:rgba(0,0,0,.5);overflow:hidden}',
      '.ft-hpbar i{display:block;height:100%;border-radius:3px;transition:width .18s}',
      '.ft-hpchip.p .ft-hpbar i{background:linear-gradient(90deg,#34d399,#7dffa1)}',
      '.ft-hpchip.e .ft-hpbar i{background:linear-gradient(90deg,#f87171,#ffb3ad)}',
      '.ft-hpchip b{flex:0 0 auto;font-family:var(--mono);font-size:9.5px;font-weight:900}',
      /* ── 하단 HUD 오버레이: 이동·연료 / 포각 / 파워 게이지(이전 샷 마커) / 발사 / 턴 넘기기 ── */
      '.ft-hud-bot{position:absolute;left:0;right:0;bottom:0;z-index:4;display:flex;flex-direction:column;align-items:center;gap:4px;padding:0 8px 8px;pointer-events:none}',
      '.ft-status{margin:0;max-width:100%;padding:2px 11px;border-radius:999px;background:rgba(8,16,48,.70);color:#ffe27a;font-size:11px;font-weight:800;line-height:1.45;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px)}',
      '.ft-status:empty{display:none}',
      '.ft-botbar{width:100%;display:flex;align-items:stretch;gap:6px;padding:5px 8px;border-radius:14px;background:rgba(7,13,40,.82);border:1.5px solid rgba(140,170,255,.42);box-shadow:0 4px 14px rgba(0,0,0,.35),inset 0 1px 0 rgba(170,200,255,.18);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);pointer-events:auto}',
      '.ft-movegrp,.ft-anglegrp{display:flex;flex-direction:column;justify-content:center;gap:3px;flex:0 0 auto}',
      '.ft-fuel{display:flex;align-items:center;gap:4px;font-size:9.5px;font-weight:800;color:#9fb3e6;white-space:nowrap;line-height:1}',
      '.ft-fuel .ft-gbar{width:78px;height:6px}',
      '.ft-angleval{display:flex;align-items:center;justify-content:center;gap:4px;font-size:9.5px;font-weight:800;color:#9fb3e6;white-space:nowrap;line-height:1}',
      '.ft-angleval b{font-family:var(--mono);font-size:12.5px;color:#fff}',
      '.ft-gbar{height:8px;border-radius:4px;background:rgba(0,0,0,.55);border:1px solid rgba(160,190,255,.3);overflow:hidden}',
      '.ft-gbar i{display:block;height:100%;width:0%;border-radius:4px;background:linear-gradient(90deg,#38bdf8,#a5f3fc);transition:width .06s linear}',
      '.ft-btnrow{display:flex;gap:4px}',
      '.ft-padbtn{flex:1 1 0;min-width:40px;height:34px;border-radius:10px;border:2px solid #10174d;background:linear-gradient(180deg,#ffffff,#d8e6ff);color:#16224a;font-weight:900;font-size:15px;cursor:pointer;box-shadow:0 3px 0 rgba(6,12,40,.65);touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;font-family:inherit;padding:0;line-height:1}',
      '.ft-padbtn.down{transform:translateY(2px);box-shadow:0 1px 0 rgba(6,12,40,.65);background:linear-gradient(180deg,#ffe88f,#ffc83d)}',
      '.ft-powergrp{flex:1 1 170px;min-width:96px;display:flex;flex-direction:column;justify-content:center;gap:4px}',
      '.ft-powerlbl{display:flex;align-items:baseline;gap:6px;font-size:9.5px;font-weight:800;color:#9fb3e6;white-space:nowrap}',
      '.ft-powerlbl small{font-family:var(--mono);font-size:9.5px;color:#ffd166}',
      '.ft-powerlbl b{margin-left:auto;font-family:var(--mono);font-size:12.5px;color:#ffe27a}',
      '.ft-powerbar{position:relative;height:15px;border-radius:8px;background:rgba(0,0,0,.55);border:1.5px solid rgba(160,190,255,.34)}',
      '.ft-powerbar > i{position:absolute;left:0;top:0;bottom:0;width:0%;border-radius:7px;background:linear-gradient(90deg,#4ade80,#fde047 60%,#ff5c5c);transition:width .05s linear}',
      '.ft-powmark{position:absolute;top:-4px;bottom:-4px;width:2px;margin-left:-1px;background:#fff3b0;box-shadow:0 0 5px rgba(255,220,90,.9);display:none;border-radius:2px}',
      '.ft-powmark.on{display:block}',
      '.ft-powmark::after{content:"";position:absolute;left:50%;top:-5px;transform:translateX(-50%);border-left:4.5px solid transparent;border-right:4.5px solid transparent;border-top:5.5px solid #fff3b0}',
      '.ft-fire{flex:0 0 auto;min-width:98px;padding:4px 10px;border-radius:11px;border:2.5px solid #5a1200;background:linear-gradient(180deg,#ffd0a0 0%,#ff7b3a 48%,#e23a1e 100%);color:#fff;font-weight:900;font-size:13.5px;line-height:1.1;cursor:pointer;box-shadow:0 4px 0 #7a1c00;touch-action:none;user-select:none;-webkit-user-select:none;font-family:inherit;text-shadow:0 1px 0 rgba(90,10,0,.6)}',
      '.ft-fire small{display:block;font-size:8.5px;font-weight:800;opacity:.92}',
      '.ft-fire.down{transform:translateY(2px);box-shadow:0 1px 0 #7a1c00;filter:brightness(1.1)}',
      '.ft-fire:disabled{opacity:.45;filter:grayscale(.5);cursor:default}',
      '.ft-skip{flex:0 0 auto;padding:4px 9px;border-radius:11px;border:2px solid #10174d;background:linear-gradient(180deg,#ffffff,#d8e6ff);color:#16224a;font-weight:900;font-size:11.5px;cursor:pointer;box-shadow:0 3px 0 rgba(6,12,40,.65);touch-action:none;font-family:inherit;line-height:1.15}',
      '.ft-skip:active{transform:translateY(2px);box-shadow:0 1px 0 rgba(6,12,40,.65)}',
      /* ── 모바일 ── */
      '@media (max-width:680px){',
      '  .ft-lobby,.ft-setup,.ft-shop{padding:11px 10px 12px;border-radius:15px}',
      '  .ft-diff{padding:7px 7px 8px}',
      '  .ft-diffbtn{min-height:44px;font-size:12.5px;gap:3px}',
      '  .ft-diffbtn .ico{font-size:16px}',
      '  .ft-diff-head span{font-size:10px}',
      '  .ft-lobby-grid{gap:7px}',
      '  .ft-bigbtn{padding:10px 12px;font-size:15px}',
      '  .ft-roster{grid-template-columns:repeat(3,1fr)}',
      '  .ft-roster-item{flex-direction:row;justify-content:flex-start;text-align:left;padding:4px 6px;gap:5px}',
      '  .ft-roster-item svg{width:30px;flex:0 0 auto}',
      '  .ft-roster-item small{display:none}',
      '  .ft-roster-item b{text-align:left;font-size:12px}',
      '  .ft-roster-item>div{text-align:left}',
      '  .ft-stage-wrap{aspect-ratio:auto;border-width:3px;border-radius:14px}',
      '  .ft-hud-top{gap:4px;padding:5px 5px 0}',
      '  .ft-hud-tl{gap:3px;padding-right:84px}',
      '  .ft-hud-tc{left:auto;right:5px;top:5px;transform:none}',
      '  .ft-hud-tr{display:none}',
      '  .ft-turn-badge{padding:2px 8px 2px 2px;gap:4px}',
      '  .ft-turn-ico{width:24px;height:24px}',
      '  .ft-turn-ico svg{width:22px;height:22px}',
      '  .ft-turn-txt b{font-size:10px}',
      '  .ft-turn-sub{font-size:8.5px}',
      '  .ft-turn-hp{min-width:66px;height:4px}',
      '  .ft-weapons{gap:3px}',
      '  .ft-wbtn{height:22px;padding:0 5px 0 2px;gap:3px;font-size:9px;border-radius:7px;border-width:1px}',
      '  .ft-wbtn .num{width:14px;height:14px;font-size:8px}',
      '  .ft-wbtn .wc{font-size:8px}',
      '  .ft-wind{padding:5px 11px 5px 10px;gap:6px;border-width:1.5px}',
      '  .ft-wind span{font-size:11.5px}',
      '  .ft-wind b{font-size:17px;gap:3px}',
      '  .ft-wind b .ar{font-size:18px}',
      '  .ft-wind b em.calm{font-size:12.5px}',
      '  .ft-wind-bar{width:48px;height:8px;border-radius:4px}',
      '  .ft-hud-bot{position:relative;gap:2px;padding:3px 4px 4px;background:rgba(10,16,46,.97);border-top:1px solid rgba(140,170,255,.28)}',
      '  .ft-status{font-size:9px;padding:1px 8px;white-space:normal;border-radius:8px}',
      '  .ft-botbar{gap:3px;padding:4px;border-radius:10px;border-width:1px}',
      '  .ft-movegrp,.ft-anglegrp{gap:2px}',
      '  .ft-fuel{font-size:8px;gap:2px}',
      '  .ft-fuel .ft-gbar{width:56px;height:4px}',
      '  .ft-angleval{font-size:8px;gap:2px}',
      '  .ft-angleval b{font-size:10.5px}',
      '  .ft-btnrow{gap:2px}',
      '  .ft-padbtn{min-width:29px;height:30px;font-size:13px;border-radius:7px;border-width:1.5px;box-shadow:0 2px 0 rgba(6,12,40,.65)}',
      '  .ft-powergrp{min-width:60px;gap:2px}',
      '  .ft-powerlbl{font-size:8px;gap:3px}',
      '  .ft-powerlbl small{font-size:8px}',
      '  .ft-powerlbl b{font-size:10.5px}',
      '  .ft-powerbar{height:13px;border-width:1px}',
      '  .ft-fire{min-width:58px;padding:3px 5px;font-size:11px;border-width:2px;border-radius:9px}',
      '  .ft-fire small{display:none}',
      '  .ft-skip{font-size:9.5px;padding:3px 5px;border-width:1.5px;border-radius:9px}',
      '  body.in-game #game-view:has(.ft-root) .hud .pill{padding:3px 7px}',
      '  body.in-game #game-view:has(.ft-root) .hud .pill .val{font-size:14px}',
      '}',
      /* ── 넓은 화면: 1단 와이드 (우측 패널 없음) ── */
      '@media (min-width:860px){',
      '  .ft-lobby-grid{grid-template-columns:1fr 1fr;gap:8px}',
      '  .ft-lobby-grid .ft-bigbtn.tour{grid-column:1 / span 2}',
      '  .ft-lobby-grid .ft-free-wrap{display:flex;flex-direction:column;gap:7px}',
      '  body.in-game .ft-stage-wrap{max-width:min(100%,calc((100dvh - 236px) * 1.875))}',
      '  body.in-game .ft-root > #game-guide.one-line{width:100%;max-width:min(100%,calc((100dvh - 236px) * 1.875));margin:2px auto 0;padding:6px 12px;background:rgba(9,15,45,.55);border:1.5px dashed rgba(160,190,255,.42);border-radius:12px;box-shadow:none;color:#dbe4ff;font-size:11px;font-weight:800;line-height:1.5;justify-content:center;text-align:center}',
      '  body.in-game .ft-root:not(:has(.ft-battle:not([hidden]))) > #game-guide.one-line{display:none}',
      '}',
      'body.game-zoomed .ft-stage-wrap, #game-view:fullscreen .ft-stage-wrap{max-width:min(100%,calc((100dvh - 160px) * 1.875))}',
      'body.game-zoomed .ft-root > #game-guide.one-line, #game-view:fullscreen .ft-root > #game-guide.one-line{display:none!important}',
      '@keyframes ftPop{0%{transform:scale(.6);opacity:0}70%{transform:scale(1.08)}100%{transform:scale(1);opacity:1}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ── 미니 탱크 아이콘 SVG (로비·설정·HUD용 · 64×64 궤도 탱크) ─────────── */
  function tankIconSVG(type, opts) {
    var d = TANK_TYPES[type] || TANK_TYPES.cannon;
    var o = opts || {};
    var s = o.size || 44;
    var C = '#1b2238', col = d.color, dark = d.dark, light = d.light, acc = d.accent;
    function eyesAt(cy) {
      if (o.tired) return '<path d="M24.5 ' + (cy - 1) + ' q2.5 -2.6 5 0 M34.5 ' + (cy - 1) + ' q2.5 -2.6 5 0" stroke="' + C + '" stroke-width="2" fill="none" stroke-linecap="round"/>';
      return '<circle cx="27" cy="' + cy + '" r="4.5" fill="#fff" stroke="' + C + '" stroke-width="1.4"/>' +
        '<circle cx="37" cy="' + cy + '" r="4.5" fill="#fff" stroke="' + C + '" stroke-width="1.4"/>' +
        '<circle cx="28.3" cy="' + (cy + 0.6) + '" r="2.1" fill="' + C + '"/><circle cx="38.3" cy="' + (cy + 0.6) + '" r="2.1" fill="' + C + '"/>' +
        '<circle cx="27.5" cy="' + (cy - 0.5) + '" r=".85" fill="#fff"/><circle cx="37.5" cy="' + (cy - 0.5) + '" r=".85" fill="#fff"/>';
    }
    /* 공통 하부 무한궤도 (롤러 4개 + 트레드 홈) */
    var tracks = '<rect x="6.5" y="44" width="51" height="14" rx="6.6" fill="#252d42" stroke="#0b1020" stroke-width="2"/>' +
      '<rect x="7.5" y="48.6" width="49" height="8" rx="4" fill="#161b2b"/>' +
      '<path d="M11 46.2 h42" stroke="#fff" stroke-opacity=".2" stroke-width="2.2" stroke-dasharray="3 2.6"/>' +
      '<circle cx="16" cy="51" r="3.9" fill="#3d4a6a" stroke="#0b1020" stroke-width="1.4"/><circle cx="26.7" cy="51" r="3.9" fill="#3d4a6a" stroke="#0b1020" stroke-width="1.4"/><circle cx="37.3" cy="51" r="3.9" fill="#3d4a6a" stroke="#0b1020" stroke-width="1.4"/><circle cx="48" cy="51" r="3.9" fill="#3d4a6a" stroke="#0b1020" stroke-width="1.4"/>' +
      '<g fill="' + light + '"><circle cx="16" cy="51" r="1.35"/><circle cx="26.7" cy="51" r="1.35"/><circle cx="37.3" cy="51" r="1.35"/><circle cx="48" cy="51" r="1.35"/></g>';

    var hull = '', barrel = '', turret = '', extra = '';
    var faceBase = '<circle cx="32" cy="35.5" r="12.4" fill="' + col + '" stroke="' + C + '" stroke-width="2"/>' +
      '<ellipse cx="27" cy="31.4" rx="6.6" ry="3" fill="' + light + '" opacity=".38"/>';
    var mouth = '<path d="M29 42 Q32 44.8 35 42" stroke="' + C + '" stroke-width="1.8" fill="none" stroke-linecap="round"/>';
    var blush = '<circle cx="22.2" cy="40.8" r="1.9" fill="#ff7f8f" opacity=".55"/><circle cx="41.8" cy="40.8" r="1.9" fill="#ff7f8f" opacity=".55"/>';

    if (type === 'missile') {
      /* 미사일: 날렵한 웨지 차체 + 숄더 런처 + 등쪽 안테나 */
      hull = '<path d="M8.5 45 L7.5 39 L21 32 L45 32 L55 38.5 L54.5 45 Z" fill="' + col + '" stroke="' + C + '" stroke-width="2"/>' +
        '<path d="M10 40 L21 34 L44 34" stroke="' + light + '" stroke-width="2.2" fill="none" opacity=".75"/>' +
        '<path d="M8 39 L2.5 32 L10 34 Z" fill="' + dark + '" stroke="' + C + '" stroke-width="1.8"/>' +
        '<circle cx="13" cy="42.5" r="1.1" fill="' + light + '"/><circle cx="50.5" cy="42.5" r="1.1" fill="' + light + '"/>' +
        '<g transform="rotate(-18 16 27)"><rect x="8" y="19" width="13" height="15" rx="3" fill="' + dark + '" stroke="' + C + '" stroke-width="1.8"/>' +
        '<rect x="10.2" y="17" width="4" height="6" rx="1.6" fill="#fff" stroke="' + C + '" stroke-width="1.2"/><path d="M10.2 17 l2 -3 2 3 z" fill="#ef5350" stroke="' + C + '" stroke-width="1"/>' +
        '<rect x="14.8" y="17" width="4" height="6" rx="1.6" fill="#fff" stroke="' + C + '" stroke-width="1.2"/><path d="M14.8 17 l2 -3 2 3 z" fill="#ef5350" stroke="' + C + '" stroke-width="1"/></g>';
      barrel = '<g transform="rotate(-18 40 31)">' +
        '<rect x="37" y="24" width="22" height="14" rx="4" fill="' + dark + '" stroke="' + C + '" stroke-width="2"/>' +
        '<rect x="40" y="26.4" width="9" height="9.2" rx="2.6" fill="' + light + '" opacity=".32"/>' +
        '<rect x="48.5" y="26.4" width="8" height="9.2" fill="#fff" stroke="' + C + '" stroke-width="1.6"/>' +
        '<path d="M56.5 26.4 l4.4 4.6 -4.4 4.6 z" fill="#ef5350" stroke="' + C + '" stroke-width="1.4"/>' +
        '<circle cx="43" cy="31" r="2.6" fill="' + acc + '" stroke="' + C + '" stroke-width="1.2"/></g>';
      turret = '<path d="M20 37 Q21 22 32 20 Q43 22 44 37 Q42 45 32 45.5 Q22 45 20 37 Z" fill="' + col + '" stroke="' + C + '" stroke-width="2"/>' +
        '<ellipse cx="27" cy="29.5" rx="6.5" ry="2.8" fill="' + light + '" opacity=".4"/>' +
        eyesAt(36.2) + mouth + blush;
      extra = '<line x1="43" y1="23" x2="48.5" y2="12" stroke="' + C + '" stroke-width="2" stroke-linecap="round"/>' +
        '<circle cx="49" cy="11" r="2.5" fill="#ff7043" stroke="' + C + '" stroke-width="1.2"/>';
    } else if (type === 'multi') {
      /* 멀티: 양쪽 확산탄 포드 + 3열 포신 */
      hull = '<path d="M10 45 L8.5 38 L18 32.5 L46 32.5 L55.5 38 L54 45 Z" fill="' + col + '" stroke="' + C + '" stroke-width="2"/>' +
        '<path d="M12 39 L19 34.8 L45 34.8" stroke="' + light + '" stroke-width="2.2" fill="none" opacity=".75"/>' +
        '<circle cx="14" cy="42.5" r="1.1" fill="' + light + '"/><circle cx="50" cy="42.5" r="1.1" fill="' + light + '"/>' +
        '<rect x="3.5" y="27.5" width="12.5" height="16" rx="3.4" fill="' + dark + '" stroke="' + C + '" stroke-width="1.8"/>' +
        '<circle cx="7.6" cy="31.4" r="2.1" fill="' + acc + '" stroke="' + C + '" stroke-width="1.1"/><circle cx="12" cy="31.4" r="2.1" fill="' + acc + '" stroke="' + C + '" stroke-width="1.1"/>' +
        '<circle cx="7.6" cy="36" r="2.1" fill="' + col + '" stroke="' + C + '" stroke-width="1.1"/><circle cx="12" cy="36" r="2.1" fill="' + col + '" stroke="' + C + '" stroke-width="1.1"/>' +
        '<circle cx="7.6" cy="40.2" r="1.8" fill="' + col + '" stroke="' + C + '" stroke-width="1.1"/><circle cx="12" cy="40.2" r="1.8" fill="' + col + '" stroke="' + C + '" stroke-width="1.1"/>';
      barrel = '<g transform="rotate(-24 39 30)">' +
        '<rect x="36" y="21.2" width="21" height="5" rx="2.2" fill="' + dark + '" stroke="' + C + '" stroke-width="1.6"/>' +
        '<rect x="36" y="27.5" width="23" height="5" rx="2.2" fill="' + dark + '" stroke="' + C + '" stroke-width="1.6"/>' +
        '<rect x="36" y="33.8" width="21" height="5" rx="2.2" fill="' + dark + '" stroke="' + C + '" stroke-width="1.6"/>' +
        '<rect x="51" y="20.2" width="4.2" height="19.6" rx="1.8" fill="' + col + '" stroke="' + C + '" stroke-width="1.5"/>' +
        '<rect x="54.6" y="21.6" width="4.4" height="5.6" rx="1.8" fill="' + acc + '" stroke="' + C + '" stroke-width="1.3"/>' +
        '<rect x="54.6" y="27.4" width="4.4" height="5.6" rx="1.8" fill="' + acc + '" stroke="' + C + '" stroke-width="1.3"/>' +
        '<rect x="54.6" y="33.2" width="4.4" height="5.6" rx="1.8" fill="' + acc + '" stroke="' + C + '" stroke-width="1.3"/>' +
        '</g>';
      turret = '<circle cx="32" cy="35.5" r="12.2" fill="' + col + '" stroke="' + C + '" stroke-width="2"/>' +
        '<path d="M20.4 30 Q32 24 43.6 30" stroke="' + dark + '" stroke-width="4.2" fill="none" stroke-linecap="round"/>' +
        '<ellipse cx="27" cy="28" rx="5.5" ry="2" fill="' + light + '" opacity=".45"/>' +
        eyesAt(36.8) + mouth + blush;
      extra = '<circle cx="43.5" cy="23" r="2.2" fill="' + acc + '" stroke="' + C + '" stroke-width="1.2"/>';
    } else if (type === 'laser') {
      /* 레이저: 화살촉 차체 + 발광 코어 + 에너지 포신 */
      hull = '<path d="M9.5 45 L6.5 38.5 L23 33.5 L41 33.5 L57.5 38.5 L54.5 45 Z" fill="' + col + '" stroke="' + C + '" stroke-width="2"/>' +
        '<path d="M10.5 40 L24 36 L40 36" stroke="' + light + '" stroke-width="2" fill="none" opacity=".8"/>' +
        '<circle cx="32" cy="41.6" r="4.4" fill="#0f2a4a" stroke="' + C + '" stroke-width="1.5"/>' +
        '<circle cx="32" cy="41.6" r="3" fill="#7df3ff"/><circle cx="32" cy="41.6" r="1.2" fill="#fff"/>' +
        '<path d="M13 42.5 h6 M45 42.5 h6" stroke="#7df3ff" stroke-width="1.8" stroke-linecap="round" opacity=".85"/>';
      barrel = '<g transform="rotate(-22 39 30)">' +
        '<rect x="36" y="26.4" width="23" height="7.2" rx="3" fill="' + dark + '" stroke="' + C + '" stroke-width="1.8"/>' +
        '<path d="M43 30 h13" stroke="#7df3ff" stroke-width="2.4" stroke-linecap="round"/>' +
        '<circle cx="47" cy="30" r="5" fill="#7df3ff" stroke="' + C + '" stroke-width="1.4"/>' +
        '<circle cx="47" cy="30" r="2" fill="#e9fdff"/>' +
        '<circle cx="55.5" cy="30" r="4.4" fill="none" stroke="#7df3ff" stroke-width="2"/>' +
        '<circle cx="61" cy="30" r="3" fill="#e9fdff" stroke="' + C + '" stroke-width="1.2"/>' +
        '</g>';
      turret = '<circle cx="32" cy="35.5" r="12.4" fill="' + col + '" stroke="' + C + '" stroke-width="2"/>' +
        '<circle cx="32" cy="35.5" r="10.2" fill="none" stroke="#7df3ff" stroke-width="1.8" opacity=".9"/>' +
        '<ellipse cx="27" cy="30.6" rx="6" ry="2.6" fill="' + light + '" opacity=".45"/>' +
        eyesAt(36.2) + mouth + blush;
      extra = '<path d="M42.5 24.5 L49 12.5 L45.5 28.5 Z" fill="' + dark + '" stroke="' + C + '" stroke-width="1.5"/>' +
        '<circle cx="49.5" cy="11.5" r="2.4" fill="#7df3ff" stroke="' + C + '" stroke-width="1.2"/>';
    } else if (type === 'super') {
      /* 슈퍼: 중장갑 차체 + 전면 실드 + 쌍열포 + 배기관 */
      hull = '<rect x="9" y="30" width="46" height="15" rx="4.5" fill="' + col + '" stroke="' + C + '" stroke-width="2"/>' +
        '<path d="M12 33.5 h34" stroke="' + light + '" stroke-width="2.2" opacity=".7" stroke-linecap="round"/>' +
        '<rect x="5.5" y="43.5" width="53" height="5" rx="2.4" fill="' + dark + '" stroke="' + C + '" stroke-width="1.8"/>' +
        '<g fill="' + light + '"><circle cx="11" cy="46" r="1"/><circle cx="21" cy="46" r="1"/><circle cx="32" cy="46" r="1"/><circle cx="43" cy="46" r="1"/><circle cx="53" cy="46" r="1"/></g>' +
        '<path d="M49 23 L60 26.5 L60 45 L49 44 Z" fill="' + light + '" stroke="' + C + '" stroke-width="2"/>' +
        '<path d="M52 28 L57 30 M52 34 L57 36" stroke="' + C + '" stroke-width="1.4" stroke-linecap="round"/>' +
        '<circle cx="54.5" cy="40.5" r="1.8" fill="' + acc + '" stroke="' + C + '" stroke-width="1"/>' +
        '<rect x="3.5" y="22" width="5" height="13" rx="2.2" fill="#4b5563" stroke="' + C + '" stroke-width="1.6"/>' +
        '<rect x="9.5" y="25" width="5" height="10" rx="2.2" fill="#4b5563" stroke="' + C + '" stroke-width="1.6"/>';
      barrel = '<g transform="rotate(-22 39 30)">' +
        '<rect x="35" y="22.6" width="22" height="6.4" rx="2.6" fill="' + dark + '" stroke="' + C + '" stroke-width="1.8"/>' +
        '<rect x="35" y="31" width="22" height="6.4" rx="2.6" fill="' + dark + '" stroke="' + C + '" stroke-width="1.8"/>' +
        '<rect x="39.5" y="21" width="4.6" height="18" rx="1.8" fill="' + acc + '" stroke="' + C + '" stroke-width="1.4"/>' +
        '<rect x="54" y="20.8" width="6.5" height="9.8" rx="2.2" fill="' + col + '" stroke="' + C + '" stroke-width="1.6"/>' +
        '<rect x="54" y="29.2" width="6.5" height="9.8" rx="2.2" fill="' + col + '" stroke="' + C + '" stroke-width="1.6"/>' +
        '<path d="M56.5 23 v5 M56.5 32 v5" stroke="' + C + '" stroke-width="1.3"/>' +
        '</g>';
      turret = '<path d="M19 38 Q20 21 32 20 Q44 21 45 38 L45 43.5 Q32 47.5 19 43.5 Z" fill="' + col + '" stroke="' + C + '" stroke-width="2"/>' +
        '<path d="M19.5 29.5 Q32 23.5 44.5 29.5 L44.5 32.5 Q32 27 19.5 32.5 Z" fill="' + dark + '" stroke="' + C + '" stroke-width="1.5"/>' +
        '<ellipse cx="27" cy="25" rx="5.5" ry="2" fill="' + light + '" opacity=".5"/>' +
        eyesAt(36.8) +
        '<path d="M28.5 42.4 Q32 44.2 35.5 42.4" stroke="' + C + '" stroke-width="2" fill="none" stroke-linecap="round"/>';
      extra = '<path d="M23.5 31 l3.5 1.4 M40.5 31 l-3.5 1.4" stroke="' + C + '" stroke-width="2" stroke-linecap="round"/>';
    } else if (type === 'rock') {
      /* 메가록: 바위 덩어리 장갑 + 고각 박격포 + 이끼 */
      hull = '<path d="M9.5 45 Q7 36 13.5 33.5 Q17.5 28.5 25.5 31.5 Q32 27.5 39.5 31.5 Q47.5 28.5 52 34.5 Q56.5 37 54 45 Z" fill="' + col + '" stroke="' + C + '" stroke-width="2"/>' +
        '<circle cx="12.5" cy="35.5" r="3.6" fill="' + col + '" stroke="' + C + '" stroke-width="1.8"/>' +
        '<circle cx="52" cy="36" r="3.6" fill="' + col + '" stroke="' + C + '" stroke-width="1.8"/>' +
        '<path d="M16 39 q5 -2.5 9 0 M37 38.5 q5 -2.5 9 0" stroke="' + dark + '" stroke-width="2" fill="none" stroke-linecap="round"/>' +
        '<path d="M17 33 q4 -3 8 -1" stroke="#7cb342" stroke-width="2.5" fill="none" stroke-linecap="round"/>' +
        '<circle cx="28" cy="42" r="1.1" fill="' + light + '"/><circle cx="45" cy="41" r="1.1" fill="' + light + '"/>';
      barrel = '<g transform="rotate(-54 38 29)">' +
        '<rect x="32" y="21.5" width="22" height="15" rx="5.5" fill="' + dark + '" stroke="' + C + '" stroke-width="2"/>' +
        '<rect x="31" y="20.3" width="5.5" height="17.4" rx="2.2" fill="' + acc + '" stroke="' + C + '" stroke-width="1.6"/>' +
        '<rect x="49" y="19" width="8.5" height="20" rx="3" fill="' + col + '" stroke="' + C + '" stroke-width="1.8"/>' +
        '<path d="M51.5 22 v14" stroke="' + C + '" stroke-width="1.3"/>' +
        '<circle cx="56" cy="29" r="4.6" fill="#9b948c" stroke="' + C + '" stroke-width="1.6"/>' +
        '<circle cx="54.6" cy="27.6" r="1.4" fill="#fff" opacity=".45"/>' +
        '</g>';
      turret = '<path d="M19.5 38 Q17.5 26.5 27 22 Q32 17 38 22 Q46.5 25.5 44.5 38 Q44 45.5 32 46 Q20 45.5 19.5 38 Z" fill="' + col + '" stroke="' + C + '" stroke-width="2"/>' +
        '<circle cx="22" cy="27" r="4" fill="' + col + '" stroke="' + C + '" stroke-width="1.8"/>' +
        '<circle cx="42" cy="27.5" r="3.8" fill="' + col + '" stroke="' + C + '" stroke-width="1.8"/>' +
        '<ellipse cx="28" cy="29.5" rx="5.5" ry="2.2" fill="' + light + '" opacity=".4"/>' +
        eyesAt(36.4) + mouth + blush;
      extra = '<path d="M27 19.5 q3 -4 6 0 q2 -3 4 -1" stroke="#7cb342" stroke-width="2.2" fill="none" stroke-linecap="round"/>';
    } else {
      /* 캐논: 둥근 장갑 차체 + 강철 철모 + 묵직한 대포 */
      hull = '<path d="M10.5 45 L9 36.5 Q10.5 31 17 31 L47 31 Q53.5 31 55 36.5 L53.5 45 Z" fill="' + col + '" stroke="' + C + '" stroke-width="2"/>' +
        '<path d="M13 36 Q14.5 33.2 18 33.2 L46 33.2 Q49.5 33.2 51 36" stroke="' + light + '" stroke-width="2.2" fill="none" opacity=".8" stroke-linecap="round"/>' +
        '<g fill="' + light + '"><circle cx="13.5" cy="40.5" r="1.15"/><circle cx="13.5" cy="43.2" r="1.15"/><circle cx="50.5" cy="40.5" r="1.15"/><circle cx="50.5" cy="43.2" r="1.15"/></g>';
      barrel = '<g transform="rotate(-24 40 30)">' +
        '<rect x="37" y="25.4" width="21" height="9.2" rx="3.2" fill="' + dark + '" stroke="' + C + '" stroke-width="2"/>' +
        '<path d="M40 28.2 h13" stroke="' + light + '" stroke-width="1.9" opacity=".6" stroke-linecap="round"/>' +
        '<rect x="52.5" y="23.2" width="8" height="13.6" rx="2.8" fill="' + col + '" stroke="' + C + '" stroke-width="2"/>' +
        '<path d="M55.6 25 v10 M58.4 25 v10" stroke="' + C + '" stroke-width="1.4"/>' +
        '<circle cx="39.5" cy="30" r="5.6" fill="' + col + '" stroke="' + C + '" stroke-width="1.8"/>' +
        '</g>';
      turret = faceBase + eyesAt(36.2) + mouth + blush;
      extra = '<path d="M18.5 31 Q20 13.5 32 13.5 Q44 13.5 45.5 31 Z" fill="' + dark + '" stroke="' + C + '" stroke-width="2"/>' +
        '<path d="M22.5 24 Q24.5 16.5 32 16" stroke="' + light + '" stroke-width="2.3" fill="none" opacity=".55" stroke-linecap="round"/>' +
        '<rect x="16.5" y="27.6" width="31" height="5.2" rx="2.6" fill="' + col + '" stroke="' + C + '" stroke-width="1.8"/>' +
        '<g fill="' + light + '"><circle cx="20.5" cy="30.2" r="1"/><circle cx="43.5" cy="30.2" r="1"/></g>' +
        '<circle cx="32" cy="20" r="3.2" fill="' + acc + '" stroke="' + C + '" stroke-width="1.2"/><circle cx="32" cy="20" r="1.2" fill="' + light + '"/>';
    }
    return '<svg viewBox="0 0 64 64" width="' + s + '" height="' + s + '" aria-hidden="true">' +
      '<g stroke-linejoin="round" stroke-linecap="round">' +
      '<ellipse cx="32" cy="59" rx="25" ry="3" fill="rgba(0,0,0,.25)"/>' +
      tracks + hull + barrel + turret + extra +
      '</g></svg>';
  }

  /* ── 게임 상태 ─────────────────────────────────────── */
  var G = {
    destroyed: true, rafId: 0, lastTs: 0, time: 0,
    view: 'lobby',
    save: null, up: null, tour: null,
    setup: null, lastSetup: null, aiDiff: 'normal', diff: 'normal',
    mode: 'free', round: 0, size: 1, mapKey: 'hill', map: null,
    mask: null, terrainCanvas: null, terrainCtx: null,
    tanks: [], order: [], orderIdx: -1, current: null,
    battlePhase: 'none', wind: 0, charging: false, charge: 0, selectedWeapon: 'basic', lastPower: 0,
    projectiles: [], explosions: [], particles: [], floats: [],
    items: { 0: { double: 0, power: 0, mega: 0, repair: 0 }, 1: { double: 0, power: 0, mega: 0, repair: 0 } },
    ai: null, resolveTimer: 0, shake: 0, shakeX: 0, shakeY: 0,
    clouds: [], ui: null, keys: { left: false, right: false, up: false, down: false },
    resultInfo: null, txCache: {},
    onKeyDown: null, onKeyUp: null, onPointerUp: null
  };

  /* ── 지형: 격자 마스크 + 지형 캔버스 ─────────────────── */
  function fillRange(mask, x0, x1, topFn, bottomFn) {
    var c0 = Math.max(0, Math.floor(x0 / CELL));
    var c1 = Math.min(GW - 1, Math.ceil(x1 / CELL));
    for (var cx = c0; cx <= c1; cx++) {
      var px = cx * CELL + 0.5;
      if (px < x0 || px > x1) continue;
      var top = topFn(px);
      if (top === null || top === undefined) continue;
      var bot = bottomFn ? bottomFn(px) : H;
      var y0 = Math.max(0, Math.floor(top / CELL));
      var y1 = Math.min(GH - 1, Math.ceil(bot / CELL) - 1);
      for (var cy = y0; cy <= y1; cy++) mask[cy * GW + cx] = 1;
    }
  }

  function buildMap(key) {
    G.mapKey = key;
    G.map = MAPS[key] || MAPS.hill;
    var mask = new Uint8Array(GW * GH);
    G.mask = mask;
    // 옛 960×540 전장 기준 좌표를 새 1200×640 전장으로 스케일해 그대로 사용
    function X(v) { return v * SX; }
    function Y(v) { return v * SY; }
    if (key === 'bridge') {
      fillRange(mask, 0, X(322), function (px) { var ox = px / SX; return Y(356 + Math.sin(ox * 0.02) * 12); });
      fillRange(mask, X(638), W, function (px) { var ox = px / SX; return Y(356 + Math.sin((ox - 638) * 0.02 + 2) * 12); });
      // 무너질 수 있는 긴 다리
      fillRange(mask, X(314), X(646),
        function (px) { var u = (px / SX - 314) / 332; return Y(440 + Math.sin(u * Math.PI) * 6); },
        function (px) { var u = (px / SX - 314) / 332; return Y(454 + Math.sin(u * Math.PI) * 6); });
      // 양쪽 교각
      fillRange(mask, X(330), X(346), function () { return Y(450); });
      fillRange(mask, X(614), X(630), function () { return Y(450); });
    } else if (key === 'islands') {
      // 왼쪽 하늘 섬
      fillRange(mask, X(36), X(392),
        function (px) { var ox = px / SX; var u = (ox - 36) / 356; return Y(360 - 44 * Math.sin(u * Math.PI) + Math.sin(ox * 0.035) * 5); },
        function (px) { var ox = px / SX; var u = (ox - 36) / 356; return Y(360 - 44 * Math.sin(u * Math.PI) + 58 + 34 * Math.sin(u * Math.PI) + Math.sin(ox * 0.06) * 9); });
      // 오른쪽 하늘 섬
      fillRange(mask, X(568), X(924),
        function (px) { var ox = px / SX; var u = (ox - 568) / 356; return Y(360 - 44 * Math.sin(u * Math.PI) + Math.sin(ox * 0.035 + 1.3) * 5); },
        function (px) { var ox = px / SX; var u = (ox - 568) / 356; return Y(360 - 44 * Math.sin(u * Math.PI) + 58 + 34 * Math.sin(u * Math.PI) + Math.sin(ox * 0.06 + 1) * 9); });
      // 가운데 작은 섬 (위험한 교두보) — 하단 HUD에 묻히지 않게 살짝 위로
      fillRange(mask, X(444), X(516),
        function (px) { var ox = px / SX; var u = (ox - 444) / 72; return Y(430 - 8 * Math.sin(u * Math.PI)); },
        function (px) { var ox = px / SX; var u = (ox - 444) / 72; return Y(430 - 8 * Math.sin(u * Math.PI) + 30 + 10 * Math.sin(u * Math.PI)); });
    } else if (key === 'valley') {
      fillRange(mask, 0, W, function (px) {
        var ox = px / SX;
        var d = (ox - 480) / 150;
        return Y(326 + 128 * Math.exp(-d * d * 0.5) + Math.sin(ox * 0.012 + 0.5) * 10);
      });
      // 계곡 한가운데 바위 봉우리
      fillRange(mask, X(462), X(498), function (px) {
        var ox = px / SX;
        var u = Math.abs(ox - 480) / 18;
        return Y(400 + u * 20);
      });
    } else {
      // hill — 완만한 곡선 언덕
      fillRange(mask, 0, W, function (px) {
        var ox = px / SX;
        return Y(398 + Math.sin(ox * 0.006 + 1.1) * 40 + Math.sin(ox * 0.017 + 0.4) * 20 + Math.sin(ox * 0.033 + 2.0) * 8);
      });
    }
    buildTerrainCanvas(G.map.pal);
    initClouds();
  }

  function buildTerrainCanvas(pal) {
    var c = document.createElement('canvas');
    c.width = W; c.height = H;
    var g = c.getContext('2d');
    var topY = new Int16Array(W);
    var mask = G.mask;
    for (var px = 0; px < W; px++) {
      var cx = px >> 1, ty = -1;
      for (var cy = 0; cy < GH; cy++) { if (mask[cy * GW + cx]) { ty = cy * CELL; break; } }
      topY[px] = ty;
    }
    var img = g.createImageData(W, H);
    var data = img.data;
    function rgb(h) { return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)]; }
    var cGrass = rgb(pal.grass), cHi = rgb(pal.grassHi), cSoil = rgb(pal.soil), cDirt = rgb(pal.dirt), cDeep = rgb(pal.deep);
    function hash(a, b) { var n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); }
    for (var cy2 = 0; cy2 < GH; cy2++) {
      var yPix = cy2 * CELL;
      for (var cx2 = 0; cx2 < GW; cx2++) {
        if (!mask[cy2 * GW + cx2]) continue;
        var xPix = cx2 * CELL;
        var top = topY[xPix];
        var d = top < 0 ? 0 : yPix - top;
        var n = hash(cx2, cy2);
        var r, gg, b;
        if (d < 5) {
          if (d >= 2) { r = cGrass[0]; gg = cGrass[1]; b = cGrass[2]; }
          else { r = cHi[0]; gg = cHi[1]; b = cHi[2]; }
          if (n < 0.16) { r -= 12; gg -= 10; b -= 8; }
        } else if (d < 13) {
          var k = (d - 5) / 8;
          r = cSoil[0] + (cDirt[0] - cSoil[0]) * k;
          gg = cSoil[1] + (cDirt[1] - cSoil[1]) * k;
          b = cSoil[2] + (cDirt[2] - cSoil[2]) * k;
        } else {
          var depth = Math.min(1, (d - 13) / 210);
          r = cDirt[0] + (cDeep[0] - cDirt[0]) * depth;
          gg = cDirt[1] + (cDeep[1] - cDirt[1]) * depth;
          b = cDirt[2] + (cDeep[2] - cDirt[2]) * depth;
          if (n < 0.06) { r -= 13; gg -= 11; b -= 9; }
          else if (n > 0.955) { r += 15; gg += 13; b += 9; }
          var strata = Math.sin((yPix + Math.sin(cx2 * 0.045) * 8) * 0.22);
          if (strata > 0.965) { r -= 12; gg -= 10; b -= 8; }
        }
        r = Math.max(0, Math.min(255, Math.round(r)));
        gg = Math.max(0, Math.min(255, Math.round(gg)));
        b = Math.max(0, Math.min(255, Math.round(b)));
        for (var oy = 0; oy < 2; oy++) {
          var row = (yPix + oy) * W + xPix;
          for (var ox = 0; ox < 2; ox++) {
            var idx = (row + ox) * 4;
            data[idx] = r; data[idx + 1] = gg; data[idx + 2] = b; data[idx + 3] = 255;
          }
        }
      }
    }
    g.putImageData(img, 0, 0);
    G.terrainCanvas = c;
    G.terrainCtx = g;
  }

  function carveCircle(x, y, r) {
    if (r <= 0.5 || !G.mask) return 0;
    var removed = 0;
    var c0 = Math.max(0, Math.floor((x - r) / CELL)), c1 = Math.min(GW - 1, Math.ceil((x + r) / CELL));
    var r0 = Math.max(0, Math.floor((y - r) / CELL)), r1 = Math.min(GH - 1, Math.ceil((y + r) / CELL));
    var r2 = r * r;
    for (var cy = r0; cy <= r1; cy++) {
      var py = cy * CELL + 1;
      for (var cx = c0; cx <= c1; cx++) {
        var px = cx * CELL + 1;
        var dx = px - x, dy = py - y;
        if (dx * dx + dy * dy <= r2) {
          var i = cy * GW + cx;
          if (G.mask[i]) { G.mask[i] = 0; removed++; }
        }
      }
    }
    if (G.terrainCtx) {
      var g = G.terrainCtx;
      g.save();
      g.globalCompositeOperation = 'destination-out';
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      // 울퉁불퉁한 폭발 자국 가장자리
      for (var k = 0; k < 6; k++) {
        var ang = k * 1.047 + (x + y) * 0.013;
        g.beginPath();
        g.arc(x + Math.cos(ang) * r * 0.88, y + Math.sin(ang) * r * 0.88, r * 0.27, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }
    return removed;
  }

  function solidAtPoint(x, y) {
    if (x < 0 || x >= W || y < 0 || y >= H) return false;
    return G.mask[((y >> 1) * GW + (x >> 1))] === 1;
  }
  function topSolidAt(px) {
    var cx = px >> 1;
    if (cx < 0 || cx >= GW) return -1;
    for (var cy = 0; cy < GH; cy++) if (G.mask[cy * GW + cx]) return cy * CELL;
    return -1;
  }
  function groundBelow(px, fromY) {
    var cx = px >> 1;
    if (cx < 0 || cx >= GW) return -1;
    var cy0 = Math.max(0, Math.floor(fromY / CELL));
    for (var cy = cy0; cy < GH; cy++) if (G.mask[cy * GW + cx]) return cy * CELL;
    return -1;
  }

  function initClouds() {
    G.clouds = [];
    var seed = G.mapKey.charCodeAt(0) * 13.7;
    for (var i = 0; i < 6; i++) {
      G.clouds.push({
        x: ((i * 173 + seed * 7) % (W + 140)) - 70,
        y: 30 + ((i * 53 + seed) % 150),
        s: 0.6 + ((i * 37) % 10) / 14,
        sp: 4 + (i % 3) * 2.5
      });
    }
  }

  /* ── 전투 로직 ─────────────────────────────────────── */
  function launchSpeed(power, factor) { return (LAUNCH_BASE + power * LAUNCH_SLOPE) * SX * (factor || 1); }
  function muzzleDistOf(t) { return t.r * 1.42; }
  function projRadius(kind) { return kind === 'mega' ? 7 : (kind === 'pellet' ? 3.6 : (kind === 'rock' ? 7 : 4.5)); }
  /* AI 실력 단계: 토너먼트는 라운드(1:1→2:2→3:3→4:4 결승), 자유 대전은 팀 규모(1:1→4:4) */
  function aiTier() {
    var t = G.mode === 'tour' ? G.round : (G.size - 1);
    return Math.max(0, Math.min(3, t));
  }

  function upMult(team) {
    if (team !== 0 || !G.up) return { dmg: 1, blast: 1, move: 1, fuel: 1, angle: 1 };
    var u = G.up;
    return { dmg: 1 + u.atk * 0.08, blast: 1 + u.blast * 0.07, move: 1 + u.mob * 0.15, fuel: 1 + u.mob * 0.15, angle: 1 + u.mob * 0.10 };
  }
  function teamItemsForPlayer() {
    var lv = G.up.slot;
    var n = 1 + Math.ceil(lv / 2);
    return { double: n, power: n, mega: n, repair: 2 + lv };
  }
  function findTank(team, idx) {
    for (var i = 0; i < G.tanks.length; i++) if (G.tanks[i].team === team && G.tanks[i].idx === idx) return G.tanks[i];
    return null;
  }
  function spawnX(zone, idx, n) {
    if (n <= 1) return Math.round((zone[0] + zone[1]) / 2);
    return Math.round(zone[0] + (zone[1] - zone[0]) * idx / (n - 1));
  }
  function makeTank(team, idx, typeKey, x) {
    var def = TANK_TYPES[typeKey] || TANK_TYPES.cannon;
    var bonusHp = team === 0 ? G.up.arm * 14 : (G.mode === 'tour' ? [0, 8, 16, 24][G.round] : (G.size - 1) * 5);
    var maxHp = def.hp + bonusHp;
    var gy = groundBelow(Math.round(x), 0);
    if (gy < 0) gy = H - 60;
    var ammoMax = team === 0 ? (2 + G.up.slot) : (1 + Math.floor(G.size / 2) + (G.mode === 'tour' ? Math.floor(G.round / 2) : 0));
    return {
      id: (team === 0 ? 'P' : 'E') + idx, team: team, idx: idx, type: def === TANK_TYPES.cannon && !TANK_TYPES[typeKey] ? 'cannon' : typeKey,
      name: def.name, x: x, y: gy - def.r, r: def.r, hp: maxHp, maxHp: maxHp, alive: true,
      angle: team === 0 ? 55 : 125, fuel: 100, maxFuel: 100, ammo: { special: ammoMax },
      vy: 0, falling: false, recoil: 0, blink: 1 + Math.random() * 3, blinkT: 0,
      hurtT: 0, flash: 0, deathT: 0
    };
  }

  function startBattle(opts) {
    G.mode = opts.mode; G.round = opts.round || 0; G.size = opts.size;
    G.diff = (typeof opts.diff === 'string' && AI_DIFFS[opts.diff]) ? opts.diff : (AI_DIFFS[G.aiDiff] ? G.aiDiff : 'normal');
    G.lastSetup = { mode: G.mode, round: G.round, size: G.size, diff: G.diff, playerTypes: opts.playerTypes.slice(), aiTypes: opts.aiTypes.slice() };
    G.mapKey = opts.mode === 'tour' ? TOUR_ROUNDS[G.round].map : MAP_KEYS[Math.floor(Math.random() * MAP_KEYS.length)];
    buildMap(G.mapKey);
    G.tanks = []; G.order = [];
    var zones = G.map.zones, i;
    for (i = 0; i < G.size; i++) G.tanks.push(makeTank(0, i, opts.playerTypes[i] || TANK_ORDER[i % 6], spawnX(zones.left, i, G.size)));
    for (i = 0; i < G.size; i++) G.tanks.push(makeTank(1, i, opts.aiTypes[i] || TANK_ORDER[(i + 2) % 6], spawnX(zones.right, i, G.size)));
    for (i = 0; i < G.size; i++) { G.order.push(findTank(0, i)); G.order.push(findTank(1, i)); }
    G.items[0] = teamItemsForPlayer();
    G.items[1] = { double: 0, power: 0, mega: 0, repair: 0 };
    G.projectiles = []; G.explosions = []; G.particles = []; G.floats = [];
    G.orderIdx = -1; G.current = null; G.battlePhase = 'none';
    G.charging = false; G.charge = 0; G.chargeTick = 0; G.selectedWeapon = 'basic'; G.lastPower = 0;
    G.ai = null; G.resolveTimer = 0; G.shake = 0; G.time = 0; G.resultInfo = null;
    hideResult();
    showView('battle');
    refreshWeapons(); refreshHp(); updateStagePill(); refreshCoins();
    nextTurn();
    SND.play('start');
    updateStatus();
  }

  function rollWind() {
    var w = Math.round((Math.random() * 2 - 1) * 9);
    if (w === 0) w = Math.random() < 0.5 ? -1 : 1;
    return w;
  }
  function aliveCount(team) {
    var n = 0;
    for (var i = 0; i < G.tanks.length; i++) if (G.tanks[i].team === team && G.tanks[i].alive) n++;
    return n;
  }
  function checkRoundEnd() {
    var a0 = aliveCount(0), a1 = aliveCount(1);
    if (a0 > 0 && a1 > 0) return false;
    endRound(a1 === 0 && a0 > 0 ? 0 : (a0 === 0 && a1 > 0 ? 1 : 0));
    return true;
  }

  function nextTurn() {
    if (checkRoundEnd()) return;
    var n = G.order.length;
    for (var k = 0; k < n; k++) {
      G.orderIdx = (G.orderIdx + 1) % n;
      if (G.order[G.orderIdx] && G.order[G.orderIdx].alive) break;
    }
    G.current = G.order[G.orderIdx];
    G.wind = rollWind();
    G.current.fuel = G.current.maxFuel;
    G.charging = false; G.charge = 0; G.ai = null; G.resolveTimer = 0;
    G.selectedWeapon = 'basic';
    if (G.current.team === 0) {
      G.battlePhase = 'aim';
      SND.play('tick');
    } else {
      G.battlePhase = 'ai';
      planAI(G.current);
    }
    refreshWeapons(); refreshHp(); updateTurnUI(); updateStatus();
  }

  /* ── 무기 선택 ────────────────────────────────────── */
  function weaponDefs(tank) {
    var def = TANK_TYPES[tank.type];
    var it = G.items[tank.team] || { double: 0, power: 0, mega: 0, repair: 0 };
    return [
      { id: 'basic', num: 1, name: def.basic.name, count: Infinity },
      { id: 'special', num: 2, name: def.special.name, count: tank.ammo.special },
      { id: 'double', num: 3, name: '더블샷', count: it.double },
      { id: 'power', num: 4, name: '파워업 +40%', count: it.power },
      { id: 'mega', num: 5, name: '메가밤', count: it.mega },
      { id: 'repair', num: 6, name: '수리킷', count: it.repair }
    ];
  }
  function weaponUsable(id) {
    var t = G.current;
    if (!t) return false;
    if (id === 'basic') return true;
    var def = TANK_TYPES[t.type];
    if (id === 'special') return t.ammo.special > 0 && !!def.special;
    if (t.team !== 0) return false;
    var it = G.items[0];
    if (id === 'double') return it.double > 0;
    if (id === 'power') return it.power > 0;
    if (id === 'mega') return it.mega > 0;
    if (id === 'repair') return it.repair > 0 && t.hp < t.maxHp;
    return false;
  }
  function selectWeapon(id) {
    if (G.battlePhase !== 'aim' || !G.current || G.current.team !== 0) return;
    if (!weaponUsable(id)) { SND.play('wrong'); return; }
    if (G.selectedWeapon === id) return;
    G.selectedWeapon = id;
    G.charging = false; G.charge = 0;
    SND.play('tick');
    refreshWeapons();
    updateStatus();
  }

  /* ── 충전 & 발사 ──────────────────────────────────── */
  function startCharge() {
    if (G.battlePhase !== 'aim' || !G.current || G.current.team !== 0) return;
    if (!weaponUsable(G.selectedWeapon)) { SND.play('wrong'); return; }
    if (G.charging) return;
    G.charging = true; G.charge = 0; G.chargeTick = 0;
    SND.play('tick');
  }
  function releaseCharge() {
    if (!G.charging || G.battlePhase !== 'aim' || !G.current || G.current.team !== 0) return;
    G.charging = false;
    var power = Math.max(8, Math.min(100, G.charge));
    G.lastPower = power;   // 하단 파워 게이지의 '이전 샷 파워' 눈금 마커
    doFire(G.current, G.selectedWeapon, power);
  }
  function endPlayerTurn() {
    if (G.battlePhase !== 'aim' || !G.current || G.current.team !== 0) return;
    G.charging = false; G.charge = 0;
    G.battlePhase = 'resolving'; G.resolveTimer = 0.15;
    SND.play('click');
    updateStatus();
  }

  function doFire(tank, weaponId, power) {
    var def = TANK_TYPES[tank.type];
    var items = G.items[tank.team];
    var mult = upMult(tank.team);
    var specs = [];
    var fireKind = 'cannon';
    if (weaponId === 'repair') {
      var heal = Math.min(35, tank.maxHp - tank.hp);
      tank.hp += heal;
      items.repair = Math.max(0, items.repair - 1);
      addFloat(tank.x, tank.y - tank.r - 22, '+' + heal + ' 수리', '#7dffa1', 1.1, true);
      addBurst(tank.x, tank.y - 4, 12, '#7dffa1', 95);
      SND.play('shield');
      G.selectedWeapon = 'basic';
      refreshWeapons(); refreshHp();
      G.battlePhase = 'resolving'; G.resolveTimer = 0.4;
      updateStatus();
      return;
    }
    if (weaponId === 'basic') {
      specs.push(Object.assign({}, def.basic));
    } else if (weaponId === 'special') {
      tank.ammo.special = Math.max(0, tank.ammo.special - 1);
      var sp = def.special;
      if (sp.multi) {
        var n = sp.multi, half = (n - 1) / 2;
        for (var k = 0; k < n; k++) {
          var s = Object.assign({}, sp);
          s.dAngle = (k - half) * (sp.spread || 8);
          specs.push(s);
        }
      } else specs.push(Object.assign({}, sp));
      if (tank.team === 0) SND.play('special');
    } else if (weaponId === 'double') {
      items.double = Math.max(0, items.double - 1);
      specs.push(Object.assign({}, def.basic, { dAngle: -2.5 }));
      specs.push(Object.assign({}, def.basic, { dAngle: 2.5 }));
    } else if (weaponId === 'power') {
      items.power = Math.max(0, items.power - 1);
      specs.push(Object.assign({}, def.basic, { boost: 1.4, dmgMul: 1.25 }));
    } else if (weaponId === 'mega') {
      items.mega = Math.max(0, items.mega - 1);
      specs.push({ name: '메가밤', dmg: 60, blast: 106, carve: 100, speed: 0.92, gscale: 1.02, kind: 'mega' });
    }
    var muzzleDist = muzzleDistOf(tank);
    var maxBlast = 0;
    for (var i = 0; i < specs.length; i++) {
      var spec = specs[i];
      var ang = (tank.angle + (spec.dAngle || 0)) * Math.PI / 180;
      var speed = launchSpeed(power, (spec.speed || 1) * (spec.boost || 1));
      var mx = tank.x + Math.cos(ang) * muzzleDist;
      var my = tank.y - tank.r * 0.10 - Math.sin(ang) * muzzleDist;
      var dmg = (spec.dmg || 20) * mult.dmg * (spec.dmgMul || 1);
      var blast = (spec.blast || 40) * mult.blast;
      var carve = spec.carve != null ? spec.carve * mult.blast : blast * 0.9;
      var kind = spec.kind || 'normal';
      G.projectiles.push({
        x: mx, y: my, vx: Math.cos(ang) * speed, vy: -Math.sin(ang) * speed,
        r: projRadius(kind),
        kind: kind, team: tank.team, shooter: tank, dmg: dmg, blast: blast, carve: carve,
        gscale: spec.gscale || 1, homing: spec.homing || 0, pierce: !!spec.pierce,
        name: spec.name || '', t: 0, trail: [], rot: Math.random() * 6, hitIds: {}
      });
      if (blast > maxBlast) maxBlast = blast;
    }
    tank.recoil = 1;
    G.shake = Math.max(G.shake, Math.min(12, 3 + maxBlast * 0.04));
    if (fireKind === 'missile') SND.play('missile');
    else if (fireKind === 'laser') SND.play('laser');
    else if (G.projectiles.length > 1) SND.play('gun');
    else SND.play('cannon');
    G.charge = 0; G.charging = false;
    G.selectedWeapon = 'basic';
    G.battlePhase = 'flying';
    refreshWeapons();
    updateStatus();
  }

  /* ── AI 조준 ──────────────────────────────────────── */
  /* 실제 포탄(updateProjectiles)과 똑같은 서브스텝(3px 이하)·중력·바람·유도·충돌 판정으로 탄착점 예측 */
  function simulateShot(shooter, angleDeg, power, spec, windOpt) {
    var wind = (typeof windOpt === 'number') ? windOpt : G.wind;
    var ang = angleDeg * Math.PI / 180;
    var speed = launchSpeed(power, spec.speed || 1);
    var md = muzzleDistOf(shooter);
    var x = shooter.x + Math.cos(ang) * md;
    var y = shooter.y - shooter.r * 0.10 - Math.sin(ang) * md;
    var vx = Math.cos(ang) * speed, vy = -Math.sin(ang) * speed;
    var gs = spec.gscale || 1;
    var pr = projRadius(spec.kind || 'normal');
    var homing = spec.homing || 0;
    var frameDt = 1 / 60, tt = 0;
    for (var f = 0; f < 600; f++) {
      var sp = Math.sqrt(vx * vx + vy * vy);
      var steps = Math.max(1, Math.min(10, Math.ceil(sp * frameDt / 3)));
      var h = frameDt / steps;
      for (var s = 0; s < steps; s++) {
        tt += h;
        if (homing > 0 && tt > 0.12) {
          var tgt = null, bestD = Infinity;
          for (var q = 0; q < G.tanks.length; q++) {
            var tq = G.tanks[q];
            if (!tq.alive || tq.team === shooter.team) continue;
            var dd = Math.hypot(tq.x - x, tq.y - y);
            if (dd < bestD) { bestD = dd; tgt = tq; }
          }
          if (tgt) {
            var cur = Math.atan2(vy, vx);
            var des = Math.atan2(tgt.y - y, tgt.x - x);
            var diff = Math.atan2(Math.sin(des - cur), Math.cos(des - cur));
            if (Math.abs(diff) < 2.3) {
              var turn = Math.max(-homing * h, Math.min(homing * h, diff));
              var na = cur + turn;
              var sp2 = Math.sqrt(vx * vx + vy * vy);
              vx = Math.cos(na) * sp2; vy = Math.sin(na) * sp2;
            }
          }
        }
        vx += WIND_ACC * wind * h;
        vy += GRAVITY * gs * h;
        x += vx * h; y += vy * h;
        if (x < -120 || x > W + 120 || y > H + 40) return { x: x, y: Math.min(y, H + 30), hit: 'out' };
        if (y > 0 && solidAtPoint(x, y)) return { x: x, y: y, hit: 'terrain' };
        for (var k = 0; k < G.tanks.length; k++) {
          var t = G.tanks[k];
          if (!t.alive) continue;
          if (tt < 0.07 && t === shooter) continue;
          var dx = x - t.x, dy = y - t.y;
          var rr = t.r + pr;
          if (dx * dx + dy * dy <= rr * rr) return { x: x, y: y, hit: 'tank', tank: t };
        }
      }
    }
    return { x: x, y: y, hit: 'out' };
  }
  function shotScore(res, aim, blast) {
    /* 점수 = 탄착점과 조준점(흔들린 목표점)의 거리. 직접 명중 보정을 두지 않아야
       흔들린 조준점대로 빗나가기도 하는 현실적인 명중률이 나온다. 아군 피격만 강하게 감점. */
    var d = Math.hypot(res.x - aim.x, res.y - aim.y);
    if (res.hit === 'tank' && res.tank && res.tank.team === 1) d += 400;
    var pen = 0;
    for (var i = 0; i < G.tanks.length; i++) {
      var t = G.tanks[i];
      if (!t.alive || t.team !== 1) continue;
      if (Math.hypot(res.x - t.x, res.y - t.y) < blast + 16) pen += 700;
    }
    if (res.hit === 'out' && res.x > -110 && res.x < W + 110) pen += 200;
    return d + pen;
  }
  function planAI(tank) {
    var enemies = [];
    for (var i = 0; i < G.tanks.length; i++) if (G.tanks[i].team === 0 && G.tanks[i].alive) enemies.push(G.tanks[i]);
    if (!enemies.length) { G.ai = null; return; }
    var target = enemies[0];
    var pickWeak = Math.random() < 0.45;
    for (var j = 1; j < enemies.length; j++) {
      var e = enemies[j];
      var dNew = pickWeak ? e.hp : Math.hypot(e.x - tank.x, e.y - tank.y);
      var dOld = pickWeak ? target.hp : Math.hypot(target.x - tank.x, target.y - tank.y);
      if (dNew < dOld) target = e;
    }
    var def = TANK_TYPES[tank.type];
    var weapon = 'basic';
    if (tank.ammo.special > 0 && Math.random() < 0.32) weapon = 'special';
    var spec = weapon === 'special' ? def.special : def.basic;
    /* 단계(팀 규모)별 조준 오차를 난이도(초급·중급·고급) 프로필에서 가져온다 */
    var diff = AI_DIFFS[G.diff] || AI_DIFFS.normal;
    var tier = aiTier();
    var errPx = diff.err[tier];
    if (Math.random() < diff.wild[tier]) errPx *= 2.0;
    var aim = { x: target.x + (Math.random() * 2 - 1) * errPx, y: target.y + (Math.random() * 2 - 1) * errPx * 0.4 };
    /* AI가 읽은 바람: 고급은 정확히, 중급·초급은 바람 눈금을 잘못 읽어 그만큼 빗나간다 */
    var estWind = G.wind;
    if (diff.windKnow < 1 || diff.windNoise > 0) {
      estWind = Math.round(G.wind * diff.windKnow + (Math.random() * 2 - 1) * diff.windNoise);
    }
    /* 목표(플레이어) 쪽을 바라보는 정면 포격만 허용: 뒤를 보는(거꾸로) 각도·직선 각도 금지 */
    var toRight = target.x >= tank.x;
    var aLo = toRight ? AI_ELEV_MIN : (180 - AI_ELEV_MAX);   // 왼쪽 목표: 100°~165°
    var aHi = toRight ? AI_ELEV_MAX : (180 - AI_ELEV_MIN);
    var blast = (spec.blast || 40) * upMult(1).blast;
    /* 이번 샷의 선호 고각(28°~62°)을 사람처럼 매번 다르게 골라 궤적이 한쪽(수직 포물선)에 몰리지 않게 한다 */
    var prefE = 28 + Math.random() * 34;
    var elevs = [];
    for (var ee = AI_ELEV_MIN; ee <= AI_ELEV_MAX; ee += 3) elevs.push(ee);
    elevs.sort(function (x, y) { return Math.abs(x - prefE) - Math.abs(y - prefE); });
    var best = null, bestScore = 1e9;
    for (var ei = 0; ei < elevs.length; ei++) {
      var a = toRight ? elevs[ei] : (180 - elevs[ei]);
      for (var p = 25; p <= 100; p += 5) {
        var r1 = simulateShot(tank, a, p, spec, estWind);
        var sc = shotScore(r1, aim, blast);
        if (sc < bestScore) { bestScore = sc; best = { angle: a, power: p }; }
      }
    }
    if (best && diff.refine) {
      var a0 = best.angle, p0 = best.power;
      for (var a2 = Math.max(aLo, a0 - 3); a2 <= Math.min(aHi, a0 + 3); a2 += 1) {
        for (var p2 = Math.max(20, p0 - 5); p2 <= Math.min(100, p0 + 5); p2 += 1.25) {
          var r2 = simulateShot(tank, a2, p2, spec, estWind);
          var sc2 = shotScore(r2, aim, blast);
          if (sc2 < bestScore) { bestScore = sc2; best = { angle: a2, power: p2 }; }
        }
      }
    }
    if (!best) best = { angle: (aLo + aHi) / 2, power: 60 };
    /* 사람 같은 미세 흔들림: 각도·파워 노이즈 (라운드가 높을수록·고급일수록 작아짐) — 반드시 정면 각도 범위 안으로 클램프 */
    var jAng = (Math.random() * 2 - 1) * diff.ajit[tier];
    var jPow = (Math.random() * 2 - 1) * diff.pjit[tier];
    var fAng = Math.max(aLo, Math.min(aHi, best.angle + jAng));
    var fPow = Math.max(8, Math.min(100, best.power + jPow));
    G.ai = {
      tank: tank, angle: Math.round(fAng * 10) / 10, power: Math.round(fPow),
      weapon: weapon, stage: 'think', timer: 0, curPower: 0, target: target,
      diff: diff.key, estWind: estWind
    };
  }
  function updateAI(dt) {
    var ai = G.ai;
    if (!ai) return;
    ai.timer += dt;
    if (ai.stage === 'think') {
      if (ai.timer >= 0.45) { ai.stage = 'aim'; ai.timer = 0; updateStatus(); }
    } else if (ai.stage === 'aim') {
      var diff = ai.angle - ai.tank.angle;
      var spd = 150 * dt;
      if (Math.abs(diff) <= spd) {
        ai.tank.angle = ai.angle;
        ai.stage = 'charge'; ai.timer = 0; ai.curPower = 0;
      } else {
        ai.tank.angle += (diff > 0 ? 1 : -1) * spd;
      }
    } else if (ai.stage === 'charge') {
      ai.curPower = Math.min(ai.power, ai.curPower + 150 * dt);
      G.charge = ai.curPower;
      if (ai.curPower >= ai.power - 0.01) {
        var t = ai.tank, w = ai.weapon, p = ai.power;
        G.ai = null;
        doFire(t, w, p);
      }
    }
  }

  /* ── 탱크 이동·추락 ───────────────────────────────── */
  function moveTank(t, dir, dt, mult) {
    if (t.falling || t.fuel <= 0) return;
    var spd = BASE_MOVE * mult.move;
    var step = dir * spd * dt;
    var dist = Math.abs(step);
    var nx = Math.max(10, Math.min(W - 10, t.x + step));
    if (nx === t.x) return;
    var gy = topSolidAt(Math.round(nx));
    if (gy === -1) { t.x = nx; return; }
    var newY = gy - t.r;
    if (newY <= t.y + 0.5) {
      var climb = t.y - newY;
      if (climb > dist * 1.5 + 0.6) return;
      t.x = nx; t.y = newY;
    } else {
      var drop = newY - t.y;
      if (drop <= dist * 1.6 + 0.8) { t.x = nx; t.y = newY; }
      else { t.x = nx; }
    }
    t.fuel = Math.max(0, t.fuel - 46 * dt);
    if (Math.random() < dt * 10) addDust(t.x, t.y + t.r);
  }
  function updateTankFall(t, dt) {
    var gy = groundBelow(t.x, t.y);
    if (gy !== -1 && gy - t.r <= t.y + 1.5) {
      t.y = gy - t.r; t.vy = 0; t.falling = false;
      return;
    }
    t.falling = true;
    t.vy += GRAVITY * 0.82 * dt;
    var prevFeet = t.y + t.r;
    t.y += t.vy * dt;
    var gy2 = groundBelow(t.x, prevFeet - 1);
    if (gy2 !== -1 && gy2 <= t.y + t.r + 0.5) {
      t.y = gy2 - t.r; t.vy = 0; t.falling = false;
      return;
    }
    if (t.y - t.r > H + 24) eliminateTank(t, '번지!');
  }
  function updatePlayerAim(dt) {
    var t = G.current;
    if (!t || t.team !== 0) return;
    var mult = upMult(0);
    var dir = (G.keys.right ? 1 : 0) - (G.keys.left ? 1 : 0);
    if (dir !== 0 && !G.charging) moveTank(t, dir, dt, mult);
    var adir = (G.keys.up ? 1 : 0) - (G.keys.down ? 1 : 0);
    if (adir !== 0) t.angle = Math.max(5, Math.min(175, t.angle + adir * BASE_ANGLE_SPEED * mult.angle * dt));
    if (G.charging) {
      G.charge = Math.min(100, G.charge + CHARGE_RATE * dt);
      var bucket = Math.floor(G.charge / 10);
      if (bucket !== G.chargeTick && G.charge < 100) { G.chargeTick = bucket; SND.play('tick'); }
    }
  }

  /* ── 포탄 비행 & 폭발 ─────────────────────────────── */
  function updateProjectiles(dt) {
    var i, p;
    for (i = 0; i < G.projectiles.length; i++) {
      p = G.projectiles[i];
      if (p.dead) continue;
      p.t += dt;
      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > 12) p.trail.shift();
      var speed = Math.hypot(p.vx, p.vy);
      var steps = Math.max(1, Math.min(10, Math.ceil(speed * dt / 3)));
      var h = dt / steps;
      for (var s = 0; s < steps && !p.dead; s++) stepProjectile(p, h);
    }
    var alive = [];
    for (i = 0; i < G.projectiles.length; i++) if (!G.projectiles[i].dead) alive.push(G.projectiles[i]);
    G.projectiles = alive;
    if (G.projectiles.length === 0 && G.battlePhase === 'flying') {
      G.battlePhase = 'resolving';
      G.resolveTimer = 0;
      updateStatus();
    }
  }
  function stepProjectile(p, dt) {
    if (p.homing > 0 && p.t > 0.12) {
      var tgt = null, best = Infinity;
      for (var k = 0; k < G.tanks.length; k++) {
        var t = G.tanks[k];
        if (!t.alive || t.team === p.team) continue;
        var d = Math.hypot(t.x - p.x, t.y - p.y);
        if (d < best) { best = d; tgt = t; }
      }
      if (tgt) {
        var cur = Math.atan2(p.vy, p.vx);
        var des = Math.atan2(tgt.y - p.y, tgt.x - p.x);
        var diff = Math.atan2(Math.sin(des - cur), Math.cos(des - cur));
        if (Math.abs(diff) < 2.3) {
          var turn = Math.max(-p.homing * dt, Math.min(p.homing * dt, diff));
          var sp = Math.hypot(p.vx, p.vy);
          var na = cur + turn;
          p.vx = Math.cos(na) * sp; p.vy = Math.sin(na) * sp;
        }
      }
    }
    p.vx += WIND_ACC * G.wind * dt;
    p.vy += GRAVITY * p.gscale * dt;
    var nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
    for (var i = 0; i < G.tanks.length; i++) {
      var t2 = G.tanks[i];
      if (!t2.alive || p.hitIds[t2.id]) continue;
      if (p.t < 0.07 && t2 === p.shooter) continue;
      var dx = nx - t2.x, dy = ny - t2.y;
      var rr = t2.r + p.r;
      if (dx * dx + dy * dy <= rr * rr) {
        if (p.pierce) {
          p.hitIds[t2.id] = true;
          var pd = Math.max(3, Math.round(p.dmg));
          addBurst(t2.x, t2.y, 8, '#7df3ff', 120);
          damageTank(t2, pd, nx, ny);
        } else {
          p.x = nx; p.y = ny;
          explodeProjectile(p, nx, ny, t2);
          return;
        }
      }
    }
    if (ny >= 0 && solidAtPoint(nx, ny)) {
      p.x = nx; p.y = ny;
      explodeProjectile(p, nx, ny, null);
      return;
    }
    p.x = nx; p.y = ny;
    if (p.x < -170 || p.x > W + 170 || p.y > H + 60 || p.y < -900) {
      p.dead = true;
      if (p.y > H + 40) addFloat(Math.max(40, Math.min(W - 40, p.x)), H - 34, '허공!', '#9fd8ff');
    }
  }
  function explodeProjectile(p, x, y, directTank) {
    p.dead = true; p.x = x; p.y = y;
    carveCircle(x, y, p.carve);
    for (var i = 0; i < G.tanks.length; i++) {
      var t = G.tanks[i];
      if (!t.alive) continue;
      var d = Math.hypot(t.x - x, t.y - y) - t.r * 0.4;
      if (d <= p.blast) {
        var falloff = 1 - 0.62 * Math.max(0, Math.min(1, d / p.blast));
        var dmg = p.dmg * falloff;
        if (t === directTank) dmg = Math.max(dmg, p.dmg * 0.9);
        damageTank(t, Math.max(3, Math.round(dmg)), x, y);
      }
    }
    addExplosion(x, y, p.blast, p.kind);
    addBurst(x, y, Math.min(28, 10 + Math.round(p.blast / 5)), p.kind === 'laser' ? '#7df3ff' : (p.kind === 'mega' ? '#ff8f3a' : '#ffcf66'), 130 + p.blast);
    G.shake = Math.max(G.shake, Math.min(16, 3 + p.blast * 0.11));
    SND.play(p.blast > 80 ? 'boom' : 'explosion');
  }

  function damageTank(t, dmg, sx, sy) {
    if (!t.alive) return;
    t.hp = Math.max(0, t.hp - dmg);
    t.hurtT = 0.55; t.flash = 0.28;
    addFloat(t.x + (Math.random() * 10 - 5), t.y - t.r - 12, '-' + dmg, t.team === 0 ? '#ff9d9d' : '#ffe27a');
    addBurst(t.x, t.y, 6, t.team === 0 ? '#7dffa1' : '#ffb3ad', 70);
    SND.play('hurt');
    refreshHp();
    if (t.hp <= 0) eliminateTank(t, '격파!');
  }
  function eliminateTank(t, reason) {
    if (!t.alive) return;
    t.alive = false; t.deathT = 0; t.falling = false;
    addExplosion(t.x, t.y, 34, 'normal');
    addBurst(t.x, t.y, 14, '#ffcf66', 170);
    addFloat(t.x, t.y - t.r - 18, reason || '격파!', reason === '번지!' ? '#7df3ff' : '#ffd166', 1.6, true);
    G.shake = Math.max(G.shake, 7);
    SND.play('crash');
    refreshHp();
    if (G.current === t) { G.charging = false; G.charge = 0; G.ai = null; }
  }

  /* ── 효과 ─────────────────────────────────────────── */
  function addExplosion(x, y, r, kind) {
    G.explosions.push({ x: x, y: y, r: r, kind: kind || 'normal', t: 0, dur: Math.min(0.7, 0.34 + r * 0.0028) });
  }
  function addBurst(x, y, n, color, spd) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, v = spd * (0.25 + Math.random() * 0.85);
      G.particles.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: 0.35 + Math.random() * 0.5, t: 0, color: color, size: 2 + Math.random() * 3 });
    }
  }
  function addFloat(x, y, text, color, dur, big) {
    G.floats.push({ x: x, y: y, text: text, color: color || '#fff', t: 0, dur: dur || 0.95, big: !!big });
  }
  function addDust(x, y) {
    G.particles.push({ x: x + (Math.random() * 10 - 5), y: y, vx: (Math.random() * 2 - 1) * 18, vy: -12 - Math.random() * 22, life: 0.35, t: 0, color: '#e5d7b8', size: 2 + Math.random() * 2 });
  }
  function updateEffects(dt) {
    var i;
    for (i = G.explosions.length - 1; i >= 0; i--) { G.explosions[i].t += dt; if (G.explosions[i].t >= G.explosions[i].dur) G.explosions.splice(i, 1); }
    for (i = G.particles.length - 1; i >= 0; i--) {
      var pa = G.particles[i]; pa.t += dt;
      pa.vy += 480 * dt; pa.x += pa.vx * dt; pa.y += pa.vy * dt;
      if (pa.t >= pa.life) G.particles.splice(i, 1);
    }
    for (i = G.floats.length - 1; i >= 0; i--) { var fl = G.floats[i]; fl.t += dt; if (fl.t >= fl.dur) G.floats.splice(i, 1); }
  }

  /* ── 라운드 종료 & 보상 ───────────────────────────── */
  function endRound(winner) {
    G.battlePhase = 'over';
    G.charging = false; G.charge = 0; G.ai = null;
    var win = winner === 0;
    var coins = 0;
    var info = { win: win, mode: G.mode, round: G.round, size: G.size, champion: false };
    if (win) {
      G.save.wins = (G.save.wins || 0) + 1;
      if (G.mode === 'tour') {
        coins = TOUR_ROUNDS[G.round].reward;
        if (G.round >= TOUR_ROUNDS.length - 1) {
          G.save.trophies = (G.save.trophies || 0) + 1;
          G.tour = { active: false, round: 0 };
          info.champion = true;
        } else {
          G.tour = { active: true, round: G.round + 1 };
        }
      } else {
        coins = 40 + 15 * G.size;
      }
    } else {
      coins = 15;
      if (G.mode === 'tour') G.tour = { active: false, round: 0 };
    }
    G.save.coins += coins;
    info.coins = coins;
    G.resultInfo = info;
    writeSave(); writeTour();
    refreshCoins(); updateStagePill();
    SND.play(win ? 'fanfare' : 'wrong');
    showResult(info);
    updateStatus();
  }

  /* ── 메인 업데이트 ────────────────────────────────── */
  function update(dt) {
    G.time += dt;
    var windDrift = (G.wind || 0) * 1.4;
    for (var c = 0; c < G.clouds.length; c++) {
      var cl = G.clouds[c];
      cl.x += (cl.sp + windDrift) * dt * 0.45;
      if (cl.x > W + 95) cl.x = -95;
      if (cl.x < -100) cl.x = W + 90;
    }
    G.shake = Math.max(0, G.shake - dt * 26);
    if (G.shake > 0.2) {
      G.shakeX = (Math.random() * 2 - 1) * G.shake;
      G.shakeY = (Math.random() * 2 - 1) * G.shake;
    } else { G.shakeX = 0; G.shakeY = 0; }

    for (var i = 0; i < G.tanks.length; i++) {
      var t = G.tanks[i];
      if (!t.alive) { if (t.deathT < 1) t.deathT += dt * 2; continue; }
      t.recoil = Math.max(0, t.recoil - dt * 4.5);
      t.hurtT = Math.max(0, t.hurtT - dt);
      t.flash = Math.max(0, t.flash - dt * 4);
      t.blink -= dt;
      if (t.blink <= 0) { t.blinkT = 0.12; t.blink = 2.2 + Math.random() * 3.4; }
      if (t.blinkT > 0) t.blinkT -= dt;
      updateTankFall(t, dt);
    }
    updateEffects(dt);

    if (G.view !== 'battle' || G.battlePhase === 'over' || G.battlePhase === 'none') { syncBattleUI(); return; }

    if (G.current && !G.current.alive && (G.battlePhase === 'aim' || G.battlePhase === 'ai')) {
      G.charging = false; G.charge = 0; G.ai = null;
      G.battlePhase = 'resolving'; G.resolveTimer = 0.5;
      updateStatus();
    }

    if (G.battlePhase === 'aim') {
      updatePlayerAim(dt);
    } else if (G.battlePhase === 'ai') {
      updateAI(dt);
    } else if (G.battlePhase === 'flying') {
      updateProjectiles(dt);
    } else if (G.battlePhase === 'resolving') {
      G.resolveTimer += dt;
      var anyFalling = false;
      for (var j = 0; j < G.tanks.length; j++) if (G.tanks[j].alive && G.tanks[j].falling) { anyFalling = true; break; }
      if (!anyFalling && G.projectiles.length === 0 && G.resolveTimer > 0.5) {
        G.battlePhase = 'none';
        if (!checkRoundEnd()) nextTurn();
      }
    }
    syncBattleUI();
  }

  /* ── 렌더링 ───────────────────────────────────────── */
  function roundRectPath(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }
  function barrelShape(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.strokeStyle = '#1b2238';
    ctx.lineWidth = 2;
    roundRectPath(ctx, x, y, w, h, Math.min(h / 2, 4));
    ctx.fill(); ctx.stroke();
  }

  function currentShotSpec(t) {
    var def = TANK_TYPES[t.type];
    var w = G.selectedWeapon;
    if (w === 'special') return Object.assign({}, def.special);
    if (w === 'power') return Object.assign({}, def.basic, { boost: 1.4 });
    if (w === 'mega') return { dmg: 60, blast: 106, speed: 0.92, gscale: 1.02, kind: 'mega' };
    return Object.assign({}, def.basic);
  }

  function render() {
    if (G.view !== 'battle' || !G.ui || !G.ui.canvas) return;
    var cv = G.ui.canvas, ctx = G.ui.ctx;
    if (!ctx) return;
    var dpr = G.ui.dpr || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawBackground(ctx);
    ctx.save();
    ctx.translate(G.shakeX, G.shakeY);
    if (G.terrainCanvas) ctx.drawImage(G.terrainCanvas, 0, 0, W, H);
    var t, i;
    for (i = 0; i < G.tanks.length; i++) {
      t = G.tanks[i];
      if (t.alive) drawTank(ctx, t, G.current === t && G.battlePhase !== 'over');
    }
    /* 예상 궤적·착탄 조준 링은 탱크 위에 그려 적 탱크에 맞을 때도 조준 링이 가려지지 않게 한다 */
    for (i = 0; i < G.tanks.length; i++) {
      t = G.tanks[i];
      if (t.alive && G.current === t && (G.battlePhase === 'aim' || G.battlePhase === 'ai' || G.battlePhase === 'flying')) drawAimPreview(ctx, t);
    }
    drawProjectiles(ctx);
    drawEffects(ctx);
    ctx.restore();
  }

  function drawBackground(ctx) {
    var map = G.map || MAPS.hill;
    var sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, map.sky[0]);
    sky.addColorStop(1, map.sky[1]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    // 해
    var sunX = W * 0.84, sunY = 104;
    var sg = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 84);
    sg.addColorStop(0, 'rgba(255,250,210,.95)');
    sg.addColorStop(0.35, 'rgba(255,244,170,.55)');
    sg.addColorStop(1, 'rgba(255,244,170,0)');
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.arc(sunX, sunY, 84, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = map.sun;
    ctx.beginPath(); ctx.arc(sunX, sunY, 32, 0, Math.PI * 2); ctx.fill();
    // 구름
    for (var c = 0; c < G.clouds.length; c++) {
      var cl = G.clouds[c];
      ctx.save();
      ctx.translate(cl.x, cl.y);
      ctx.scale(cl.s, cl.s);
      ctx.fillStyle = map.cloud || '#fff';
      ctx.globalAlpha = 0.82;
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.arc(24, -8, 24, 0, Math.PI * 2);
      ctx.arc(52, 0, 19, 0, Math.PI * 2);
      ctx.arc(28, 8, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // 바람 줄무늬
    if (Math.abs(G.wind) >= 3) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,.22)';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      var dir = G.wind > 0 ? 1 : -1;
      for (var w = 0; w < 5; w++) {
        var wy = 40 + w * 26;
        var span = 60 + Math.abs(G.wind) * 10;
        var off = ((G.time * (60 + Math.abs(G.wind) * 14) * dir + w * 137) % (W + span * 2) + (W + span * 2)) % (W + span * 2) - span;
        ctx.beginPath();
        ctx.moveTo(off, wy);
        ctx.lineTo(off + span, wy);
        ctx.stroke();
      }
      ctx.restore();
    }
    // 바다 (하늘 섬)
    if (map.sea) {
      var seaY = 486;
      var sea = ctx.createLinearGradient(0, seaY, 0, H);
      sea.addColorStop(0, 'rgba(90,175,235,.65)');
      sea.addColorStop(1, 'rgba(26,90,170,.95)');
      ctx.fillStyle = sea;
      ctx.fillRect(0, seaY, W, H - seaY);
      ctx.strokeStyle = 'rgba(255,255,255,.35)';
      ctx.lineWidth = 2;
      for (var r = 0; r < 6; r++) {
        var yy = seaY + 26 + r * 26;
        ctx.beginPath();
        for (var x = 0; x <= W; x += 16) {
          var yv = yy + Math.sin(x * 0.03 + G.time * 1.6 + r * 1.3) * 2.4;
          if (x === 0) ctx.moveTo(x, yv); else ctx.lineTo(x, yv);
        }
        ctx.stroke();
      }
    }
    // 먼 산 실루엣
    ctx.fillStyle = map.far || '#8cc9a8';
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (var hx = 0; hx <= W; hx += 14) {
      var oxh = hx / SX;
      var hy = (350 - Math.sin(oxh * 0.006 + 1.2) * 46 - Math.sin(oxh * 0.015 + 0.3) * 22) * SY;
      ctx.lineTo(hx, hy);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (var hx2 = 0; hx2 <= W; hx2 += 14) {
      var oxh2 = hx2 / SX;
      var hy2 = (392 - Math.sin(oxh2 * 0.009 + 3.1) * 34 - Math.sin(oxh2 * 0.021) * 14) * SY;
      ctx.lineTo(hx2, hy2);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  /* ── 탱크 렌더링 (포트리스풍 입체 궤도 탱크 6종) ─────────── */
  function tankTilt(t) {
    if (t.falling) return 0;
    var half = t.r * 0.74;
    var gyL = topSolidAt(Math.round(t.x - half));
    var gyR = topSolidAt(Math.round(t.x + half));
    if (gyL < 0 || gyR < 0) return 0;
    return Math.max(-0.36, Math.min(0.36, Math.atan2(gyR - gyL, half * 2)));
  }
  function tankArmorGrad(ctx, R, d) {
    var g = ctx.createLinearGradient(0, -R * 1.05, 0, R * 0.95);
    g.addColorStop(0, d.light);
    g.addColorStop(0.42, d.color);
    g.addColorStop(1, d.dark);
    return g;
  }
  function polyPath(ctx, pts) {
    ctx.beginPath();
    for (var i = 0; i < pts.length; i++) {
      if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]); else ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.closePath();
  }
  function bolt(ctx, x, y, r, col) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = col; ctx.fill();
    ctx.strokeStyle = 'rgba(10,14,30,.75)'; ctx.lineWidth = 1; ctx.stroke();
  }

  /* 하부 무한궤도: 고무 벨트 + 스크롤 트레드 + 롤러 바퀴 */
  function drawTrackBelt(ctx, R, d, t, wheels, glow) {
    var tw = R * 2.02, th = R * 0.52, ty = R * 0.52, x0 = -tw / 2;
    // 벨트 외곽
    roundRectPath(ctx, x0, ty, tw, th, th * 0.46);
    ctx.fillStyle = '#222a40'; ctx.fill();
    ctx.strokeStyle = '#0a0f20'; ctx.lineWidth = 2.2; ctx.stroke();
    // 트레드(고무 홈) — 탱크가 움직이면 같이 흐르도록 x 위치로 스크롤
    ctx.save();
    roundRectPath(ctx, x0 + 1.6, ty + 2.4, tw - 3.2, th - 4.8, th * 0.4); ctx.clip();
    ctx.fillStyle = '#131a2b'; ctx.fillRect(x0, ty, tw, th);
    ctx.strokeStyle = 'rgba(255,255,255,.20)'; ctx.lineWidth = 2.4;
    var step = R * 0.27;
    var off = ((t.x * 0.5) % step + step) % step;
    for (var x = x0 - th + off; x < x0 + tw + th; x += step) {
      ctx.beginPath(); ctx.moveTo(x, ty); ctx.lineTo(x - th * 0.55, ty + th); ctx.stroke();
    }
    ctx.restore();
    // 궤도 위 장갑 커버
    roundRectPath(ctx, x0 + R * 0.05, ty - R * 0.09, tw - R * 0.10, R * 0.17, R * 0.08);
    ctx.fillStyle = d.dark; ctx.fill();
    ctx.strokeStyle = '#0a0f20'; ctx.lineWidth = 1.6; ctx.stroke();
    // 롤러 바퀴
    var n = wheels || 4;
    var wr = th * 0.31;
    var cy = ty + th * 0.55;
    var pad = th * 0.54;
    for (var i = 0; i < n; i++) {
      var cx = n === 1 ? 0 : (x0 + pad + (tw - pad * 2) * i / (n - 1));
      ctx.beginPath(); ctx.arc(cx, cy, wr, 0, Math.PI * 2);
      ctx.fillStyle = '#3b4866'; ctx.fill();
      ctx.strokeStyle = '#0a0f20'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, wr * 0.42, 0, Math.PI * 2);
      ctx.fillStyle = d.light; ctx.globalAlpha = 0.85; ctx.fill(); ctx.globalAlpha = 1;
    }
    if (glow) {
      // 레이저 전용: 궤도 아래로 새는 이온 광
      ctx.save();
      ctx.globalAlpha = 0.55 + 0.25 * Math.sin(G.time * 6);
      roundRectPath(ctx, x0 + R * 0.14, ty + th - R * 0.05, tw - R * 0.28, R * 0.07, R * 0.035);
      ctx.fillStyle = '#7df3ff'; ctx.fill();
      ctx.restore();
    }
  }

  /* 차체(장갑) — 탱크별 실루엣 */
  function drawHullShape(ctx, R, d, type, dir) {
    var g = tankArmorGrad(ctx, R, d);
    ctx.fillStyle = g;
    ctx.strokeStyle = '#1b2238';
    ctx.lineWidth = 2.4;
    if (type === 'missile') {
      ctx.beginPath();
      ctx.moveTo(-R * 0.98, R * 0.56); ctx.lineTo(-R * 1.04, R * 0.16);
      ctx.lineTo(-R * 0.30, -R * 0.32); ctx.lineTo(R * 0.42, -R * 0.32);
      ctx.lineTo(R * 1.02, R * 0.10); ctx.lineTo(R * 0.96, R * 0.56);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // 뒤쪽 꼬리 날개
      polyPath(ctx, [[-R * 0.98, R * 0.14], [-R * 1.38, -R * 0.26], [-R * 0.80, -R * 0.18]]);
      ctx.fillStyle = d.dark; ctx.fill(); ctx.stroke();
      // 상단 하이라이트
      ctx.strokeStyle = 'rgba(255,255,255,.42)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-R * 0.28, -R * 0.25); ctx.lineTo(R * 0.40, -R * 0.25); ctx.stroke();
      // 공기 흡입구
      ctx.fillStyle = 'rgba(8,14,32,.55)';
      roundRectPath(ctx, dir * R * 0.62 - R * 0.02, R * 0.28, R * 0.26, R * 0.11, R * 0.04); ctx.fill();
      bolt(ctx, -R * 0.86, R * 0.40, R * 0.045, d.light);
      bolt(ctx, R * 0.84, R * 0.42, R * 0.045, d.light);
    } else if (type === 'multi') {
      ctx.beginPath();
      ctx.moveTo(-R * 0.98, R * 0.56); ctx.lineTo(-R * 1.03, R * 0.06);
      ctx.lineTo(-R * 0.58, -R * 0.32); ctx.lineTo(R * 0.58, -R * 0.32);
      ctx.lineTo(R * 1.03, R * 0.06); ctx.lineTo(R * 0.98, R * 0.56);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // 경고 스트라이프
      ctx.save();
      ctx.strokeStyle = d.accent; ctx.lineWidth = R * 0.08; ctx.globalAlpha = 0.8;
      ctx.beginPath(); ctx.moveTo(-R * 0.34, R * 0.34); ctx.lineTo(-R * 0.18, R * 0.50); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-R * 0.20, R * 0.34); ctx.lineTo(-R * 0.04, R * 0.50); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(R * 0.18, R * 0.34); ctx.lineTo(R * 0.34, R * 0.50); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(R * 0.32, R * 0.34); ctx.lineTo(R * 0.48, R * 0.50); ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-R * 0.5, -R * 0.25); ctx.lineTo(R * 0.5, -R * 0.25); ctx.stroke();
      bolt(ctx, -R * 0.86, R * 0.34, R * 0.045, d.light);
      bolt(ctx, R * 0.86, R * 0.34, R * 0.045, d.light);
    } else if (type === 'laser') {
      ctx.beginPath();
      ctx.moveTo(-R * 0.95, R * 0.56); ctx.lineTo(-R * 1.12, R * 0.14);
      ctx.lineTo(-R * 0.40, -R * 0.32); ctx.lineTo(R * 0.40, -R * 0.32);
      ctx.lineTo(R * 1.12, R * 0.14); ctx.lineTo(R * 0.95, R * 0.56);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // 발광 벤트 슬릿
      var gl = 0.55 + 0.35 * Math.sin(G.time * 5);
      ctx.save();
      ctx.strokeStyle = 'rgba(125,243,255,' + gl.toFixed(2) + ')'; ctx.lineWidth = R * 0.055; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(dir * R * 0.36 - R * 0.10, R * 0.34); ctx.lineTo(dir * R * 0.36 - R * 0.02, R * 0.48); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(dir * R * 0.36 + R * 0.08, R * 0.34); ctx.lineTo(dir * R * 0.36 + R * 0.16, R * 0.48); ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-R * 0.36, -R * 0.24); ctx.lineTo(R * 0.36, -R * 0.24); ctx.stroke();
      bolt(ctx, -R * 0.82, R * 0.40, R * 0.045, d.light);
      bolt(ctx, R * 0.82, R * 0.40, R * 0.045, d.light);
    } else if (type === 'super') {
      roundRectPath(ctx, -R * 0.98, -R * 0.34, R * 1.96, R * 0.92, R * 0.15);
      ctx.fill(); ctx.stroke();
      // 하단 장갑 스커트
      ctx.fillStyle = d.dark;
      roundRectPath(ctx, -R * 1.0, R * 0.40, R * 2.0, R * 0.18, R * 0.06); ctx.fill(); ctx.stroke();
      for (var s = -3; s <= 3; s++) bolt(ctx, s * R * 0.28, R * 0.49, R * 0.034, d.light);
      ctx.strokeStyle = 'rgba(255,255,255,.42)'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(-R * 0.78, -R * 0.26); ctx.lineTo(R * 0.78, -R * 0.26); ctx.stroke();
      bolt(ctx, -R * 0.84, R * 0.10, R * 0.05, d.light);
      bolt(ctx, -R * 0.84, R * 0.28, R * 0.05, d.light);
    } else if (type === 'rock') {
      ctx.beginPath();
      ctx.moveTo(-R * 0.98, R * 0.58);
      ctx.quadraticCurveTo(-R * 1.08, R * 0.16, -R * 0.72, -R * 0.02);
      ctx.quadraticCurveTo(-R * 0.56, -R * 0.34, -R * 0.12, -R * 0.30);
      ctx.quadraticCurveTo(R * 0.28, -R * 0.42, R * 0.56, -R * 0.20);
      ctx.quadraticCurveTo(R * 1.02, -R * 0.08, R * 1.0, R * 0.34);
      ctx.lineTo(R * 0.96, R * 0.58);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // 굴러다니는 바위 덩어리
      ctx.fillStyle = d.color; ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2.2;
      var lumps = [[-R * 0.90, R * 0.10, R * 0.20], [R * 0.90, R * 0.02, R * 0.21], [-R * 0.68, R * 0.42, R * 0.16], [R * 0.70, R * 0.44, R * 0.16]];
      for (var li = 0; li < lumps.length; li++) {
        ctx.beginPath(); ctx.arc(lumps[li][0], lumps[li][1], lumps[li][2], 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      // 나무 판자 띠 + 못
      ctx.fillStyle = 'rgba(93,64,55,.85)';
      roundRectPath(ctx, -R * 0.82, R * 0.26, R * 1.64, R * 0.10, R * 0.04); ctx.fill();
      bolt(ctx, -R * 0.74, R * 0.31, R * 0.026, d.light); bolt(ctx, R * 0.74, R * 0.31, R * 0.026, d.light);
      // 이끼
      ctx.strokeStyle = d.accent; ctx.lineWidth = R * 0.075; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-R * 0.62, R * 0.02); ctx.quadraticCurveTo(-R * 0.46, -R * 0.06, -R * 0.30, R * 0.03); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(R * 0.36, R * 0.04); ctx.quadraticCurveTo(R * 0.48, -R * 0.02, R * 0.60, R * 0.04); ctx.stroke();
      // 균열
      ctx.strokeStyle = 'rgba(40,24,14,.65)'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(-R * 0.10, R * 0.08); ctx.lineTo(-R * 0.02, R * 0.18); ctx.lineTo(-R * 0.08, R * 0.24); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(R * 0.26, R * 0.46); ctx.lineTo(R * 0.34, R * 0.53); ctx.stroke();
    } else {
      // cannon — 둥근 아치 장갑 차체
      ctx.beginPath();
      ctx.moveTo(-R * 0.86, R * 0.58);
      ctx.lineTo(-R * 0.92, R * 0.02);
      ctx.quadraticCurveTo(-R * 0.86, -R * 0.30, -R * 0.46, -R * 0.32);
      ctx.lineTo(R * 0.46, -R * 0.32);
      ctx.quadraticCurveTo(R * 0.86, -R * 0.30, R * 0.92, R * 0.02);
      ctx.lineTo(R * 0.86, R * 0.58);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // 하단 장갑 밴드
      ctx.fillStyle = 'rgba(0,0,0,.16)';
      roundRectPath(ctx, -R * 0.80, R * 0.34, R * 1.60, R * 0.20, R * 0.07); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.40)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-R * 0.54, -R * 0.26); ctx.lineTo(R * 0.54, -R * 0.26); ctx.stroke();
      bolt(ctx, -R * 0.68, R * 0.10, R * 0.048, d.light); bolt(ctx, R * 0.68, R * 0.10, R * 0.048, d.light);
      bolt(ctx, -R * 0.62, R * 0.44, R * 0.048, d.light); bolt(ctx, R * 0.62, R * 0.44, R * 0.048, d.light);
    }
  }

  /* 차체 위 부가 장치 (숄더 포드 · 실드 · 배기관 · 코어) */
  function drawHullExtras(ctx, R, d, type, dir, t) {
    if (type === 'missile') {
      // 등 뒤 2연장 미사일 포드
      ctx.save();
      ctx.translate(-dir * R * 0.86, -R * 0.34);
      ctx.rotate(-dir * 0.22);
      roundRectPath(ctx, -R * 0.26, -R * 0.36, R * 0.52, R * 0.70, R * 0.10);
      ctx.fillStyle = d.dark; ctx.fill(); ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2.2; ctx.stroke();
      for (var i = 0; i < 2; i++) {
        var mx = -R * 0.14 + i * R * 0.28;
        roundRectPath(ctx, mx - R * 0.095, -R * 0.62, R * 0.19, R * 0.36, R * 0.085);
        ctx.fillStyle = '#f8fafc'; ctx.fill(); ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 1.6; ctx.stroke();
        polyPath(ctx, [[mx - R * 0.095, -R * 0.62], [mx, -R * 0.84], [mx + R * 0.095, -R * 0.62]]);
        ctx.fillStyle = '#ef5350'; ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    } else if (type === 'multi') {
      // 양옆 4연장 확산탄 포드
      var sides = [-1, 1];
      for (var s = 0; s < 2; s++) {
        var sx = sides[s] * R * 0.98;
        roundRectPath(ctx, sx - R * 0.24, -R * 0.30, R * 0.48, R * 0.74, R * 0.10);
        ctx.fillStyle = d.dark; ctx.fill(); ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2.2; ctx.stroke();
        for (var row = 0; row < 3; row++) {
          for (var col = 0; col < 2; col++) {
            var cx2 = sx - R * 0.11 + col * R * 0.22, cy2 = -R * 0.14 + row * R * 0.22;
            ctx.beginPath(); ctx.arc(cx2, cy2, R * 0.075, 0, Math.PI * 2);
            ctx.fillStyle = row === 0 ? d.accent : d.color; ctx.fill();
            ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 1.4; ctx.stroke();
          }
        }
      }
    } else if (type === 'laser') {
      // 발광 코어
      var cg = 0.65 + 0.35 * Math.sin(G.time * 6);
      var core = ctx.createRadialGradient(dir * R * 0.30, R * 0.36, R * 0.02, dir * R * 0.30, R * 0.36, R * 0.30);
      core.addColorStop(0, 'rgba(233,253,255,' + cg.toFixed(2) + ')');
      core.addColorStop(0.45, 'rgba(125,243,255,' + (cg * 0.8).toFixed(2) + ')');
      core.addColorStop(1, 'rgba(125,243,255,0)');
      ctx.fillStyle = core;
      ctx.beginPath(); ctx.arc(dir * R * 0.30, R * 0.36, R * 0.30, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(dir * R * 0.30, R * 0.36, R * 0.115, 0, Math.PI * 2);
      ctx.fillStyle = '#7df3ff'; ctx.fill(); ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 1.8; ctx.stroke();
    } else if (type === 'super') {
      // 후방 배기관 2개 + 연기
      for (var e = 0; e < 2; e++) {
        var ex = -dir * R * (0.66 + e * 0.22);
        roundRectPath(ctx, ex - R * 0.07, -R * 0.78 + e * R * 0.06, R * 0.14, R * 0.55, R * 0.05);
        ctx.fillStyle = '#4b5563'; ctx.fill(); ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#1f2937';
        roundRectPath(ctx, ex - R * 0.085, -R * 0.84 + e * R * 0.06, R * 0.17, R * 0.13, R * 0.04); ctx.fill();
        ctx.stroke();
        for (var p = 0; p < 2; p++) {
          var ph = (G.time * 0.9 + e * 0.5 + p * 0.5) % 1;
          ctx.globalAlpha = (1 - ph) * 0.35;
          ctx.fillStyle = '#e5e7eb';
          ctx.beginPath(); ctx.arc(ex + Math.sin(ph * 6 + e) * R * 0.05, -R * 0.88 - ph * R * 0.42 + e * R * 0.06, R * (0.08 + ph * 0.10), 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
      // 전면 대형 실드 장갑판
      var sd = dir;
      ctx.save();
      polyPath(ctx, [[sd * R * 0.60, -R * 0.52], [sd * R * 1.10, -R * 0.40], [sd * R * 1.08, R * 0.60], [sd * R * 0.62, R * 0.60]]);
      var sg = ctx.createLinearGradient(sd * R * 0.6, 0, sd * R * 1.1, 0);
      sg.addColorStop(0, d.light); sg.addColorStop(0.55, d.color); sg.addColorStop(1, d.dark);
      ctx.fillStyle = sg; ctx.fill(); ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2.4; ctx.stroke();
      // 실드 리벳 · 엠블럼 · 전투 흠집
      bolt(ctx, sd * R * 0.70, -R * 0.40, R * 0.045, d.light); bolt(ctx, sd * R * 1.00, -R * 0.32, R * 0.045, d.light);
      bolt(ctx, sd * R * 0.70, R * 0.50, R * 0.045, d.light); bolt(ctx, sd * R * 1.00, R * 0.50, R * 0.045, d.light);
      ctx.beginPath(); ctx.arc(sd * R * 0.86, R * 0.06, R * 0.15, 0, Math.PI * 2);
      ctx.fillStyle = d.accent; ctx.fill(); ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.beginPath(); ctx.arc(sd * R * 0.86, R * 0.06, R * 0.055, 0, Math.PI * 2); ctx.fillStyle = d.dark; ctx.fill();
      ctx.strokeStyle = 'rgba(90,10,10,.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(sd * R * 0.76, -R * 0.16); ctx.lineTo(sd * R * 0.88, -R * 0.08); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(sd * R * 0.80, R * 0.34); ctx.lineTo(sd * R * 0.94, R * 0.40); ctx.stroke();
      ctx.restore();
    }
  }

  /* 포신 — 로컬 좌표: +x가 포구 방향 */
  function drawBarrel(ctx, R, d, type, t) {
    var i, x, y;
    if (type === 'missile') {
      // 레일 + 유도 미사일
      roundRectPath(ctx, R * 0.34, -R * 0.18, R * 0.72, R * 0.40, R * 0.09);
      var rg = ctx.createLinearGradient(0, -R * 0.2, 0, R * 0.22);
      rg.addColorStop(0, d.color); rg.addColorStop(1, d.dark);
      ctx.fillStyle = rg; ctx.fill(); ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2.2; ctx.stroke();
      // 미사일 몸통
      roundRectPath(ctx, R * 0.52, -R * 0.30, R * 0.74, R * 0.22, R * 0.09);
      ctx.fillStyle = '#f8fafc'; ctx.fill(); ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2; ctx.stroke();
      // 빨간 탄두
      ctx.beginPath();
      ctx.moveTo(R * 1.26, -R * 0.30); ctx.quadraticCurveTo(R * 1.48, -R * 0.19, R * 1.26, -R * 0.08); ctx.closePath();
      ctx.fillStyle = '#ef5350'; ctx.fill(); ctx.stroke();
      // 꼬리 날개
      polyPath(ctx, [[R * 0.52, -R * 0.30], [R * 0.40, -R * 0.44], [R * 0.62, -R * 0.34]]);
      ctx.fillStyle = d.accent; ctx.fill(); ctx.stroke();
      // 옐로 밴드
      ctx.strokeStyle = d.accent; ctx.lineWidth = R * 0.06;
      ctx.beginPath(); ctx.moveTo(R * 1.08, -R * 0.28); ctx.lineTo(R * 1.08, -R * 0.10); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(R * 0.60, -R * 0.24); ctx.lineTo(R * 1.02, -R * 0.24); ctx.stroke();
      // 후방 추진 노즐
      roundRectPath(ctx, R * 0.20, -R * 0.14, R * 0.20, R * 0.32, R * 0.06);
      ctx.fillStyle = '#4b5563'; ctx.fill(); ctx.stroke();
    } else if (type === 'multi') {
      // 3열 포신 + 묶음 브래킷
      var ys = [-R * 0.23, 0, R * 0.23];
      var lens = [R * 1.04, R * 1.16, R * 1.04];
      for (i = 0; i < 3; i++) {
        y = ys[i];
        roundRectPath(ctx, R * 0.34, y - R * 0.085, lens[i], R * 0.17, R * 0.07);
        var gg = ctx.createLinearGradient(0, y - R * 0.09, 0, y + R * 0.09);
        gg.addColorStop(0, d.light); gg.addColorStop(0.5, d.dark); gg.addColorStop(1, '#1f1508');
        ctx.fillStyle = gg; ctx.fill(); ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 1.8; ctx.stroke();
        roundRectPath(ctx, R * 0.34 + lens[i] - R * 0.10, y - R * 0.115, R * 0.16, R * 0.23, R * 0.06);
        ctx.fillStyle = d.accent; ctx.fill(); ctx.stroke();
      }
      roundRectPath(ctx, R * 0.84, -R * 0.36, R * 0.12, R * 0.72, R * 0.05);
      ctx.fillStyle = d.color; ctx.fill(); ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2; ctx.stroke();
    } else if (type === 'laser') {
      // 에너지 포신 + 코일 링 + 발광 렌즈
      roundRectPath(ctx, R * 0.34, -R * 0.11, R * 0.86, R * 0.22, R * 0.08);
      var lg = ctx.createLinearGradient(0, -R * 0.12, 0, R * 0.12);
      lg.addColorStop(0, d.light); lg.addColorStop(0.5, d.dark); lg.addColorStop(1, '#1a0f33');
      ctx.fillStyle = lg; ctx.fill(); ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2; ctx.stroke();
      var pulse = 0.65 + 0.35 * Math.sin(G.time * 8);
      ctx.strokeStyle = 'rgba(125,243,255,' + pulse.toFixed(2) + ')'; ctx.lineWidth = R * 0.05;
      ctx.beginPath(); ctx.moveTo(R * 0.44, 0); ctx.lineTo(R * 1.06, 0); ctx.stroke();
      for (i = 0; i < 3; i++) {
        x = R * (0.52 + i * 0.18);
        roundRectPath(ctx, x - R * 0.045, -R * 0.16, R * 0.09, R * 0.32, R * 0.04);
        ctx.fillStyle = '#0f2a4a'; ctx.fill(); ctx.strokeStyle = '#7df3ff'; ctx.lineWidth = 1.6; ctx.stroke();
      }
      // 렌즈
      ctx.beginPath(); ctx.arc(R * 1.24, 0, R * 0.13, 0, Math.PI * 2);
      ctx.fillStyle = '#7df3ff'; ctx.fill(); ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.arc(R * 1.24, 0, R * 0.055, 0, Math.PI * 2); ctx.fillStyle = '#e9fdff'; ctx.fill();
      ctx.globalAlpha = pulse * 0.55;
      ctx.beginPath(); ctx.arc(R * 1.24, 0, R * 0.22, 0, Math.PI * 2); ctx.fillStyle = 'rgba(125,243,255,.55)'; ctx.fill();
      ctx.globalAlpha = 1;
    } else if (type === 'super') {
      // 쌍열 중포 + 포방패 + 총구 제동기
      roundRectPath(ctx, R * 0.22, -R * 0.34, R * 0.34, R * 0.68, R * 0.10);
      ctx.fillStyle = d.color; ctx.fill(); ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2.2; ctx.stroke();
      var ys2 = [-R * 0.17, R * 0.17];
      for (i = 0; i < 2; i++) {
        y = ys2[i];
        roundRectPath(ctx, R * 0.42, y - R * 0.10, R * 0.74, R * 0.20, R * 0.07);
        var tg = ctx.createLinearGradient(0, y - R * 0.10, 0, y + R * 0.10);
        tg.addColorStop(0, d.light); tg.addColorStop(0.5, d.color); tg.addColorStop(1, d.dark);
        ctx.fillStyle = tg; ctx.fill(); ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2; ctx.stroke();
        // 총구 제동기
        roundRectPath(ctx, R * 1.06, y - R * 0.16, R * 0.32, R * 0.32, R * 0.07);
        ctx.fillStyle = d.dark; ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#0b1020';
        roundRectPath(ctx, R * 1.13, y - R * 0.135, R * 0.05, R * 0.27, R * 0.02); ctx.fill();
        roundRectPath(ctx, R * 1.24, y - R * 0.135, R * 0.05, R * 0.27, R * 0.02); ctx.fill();
      }
      // 포신 사이 연결 브래킷
      roundRectPath(ctx, R * 0.72, -R * 0.30, R * 0.10, R * 0.60, R * 0.04);
      ctx.fillStyle = d.accent; ctx.fill(); ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 1.8; ctx.stroke();
    } else if (type === 'rock') {
      // 굵고 짧은 고각 박격포 + 돌덩이 (포탑 바위에 묻히지 않게 길게 뻗음)
      roundRectPath(ctx, R * 0.42, -R * 0.30, R * 0.07, R * 0.60, R * 0.03);
      ctx.fillStyle = '#5d4037'; ctx.fill(); ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2; ctx.stroke();
      var bg = ctx.createLinearGradient(0, -R * 0.30, 0, R * 0.30);
      bg.addColorStop(0, d.light); bg.addColorStop(0.45, d.color); bg.addColorStop(1, d.dark);
      roundRectPath(ctx, R * 0.48, -R * 0.29, R * 0.66, R * 0.58, R * 0.17);
      ctx.fillStyle = bg; ctx.fill(); ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2.4; ctx.stroke();
      // 나무 손잡이 밴드 + 균열
      ctx.strokeStyle = '#5d4037'; ctx.lineWidth = R * 0.07;
      ctx.beginPath(); ctx.moveTo(R * 0.62, -R * 0.26); ctx.lineTo(R * 0.62, R * 0.26); ctx.stroke();
      ctx.strokeStyle = 'rgba(40,24,14,.55)'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(R * 0.80, -R * 0.14); ctx.lineTo(R * 0.90, R * 0.02); ctx.lineTo(R * 0.82, R * 0.14); ctx.stroke();
      // 포구 테두리 + 돌덩이
      roundRectPath(ctx, R * 1.02, -R * 0.36, R * 0.22, R * 0.72, R * 0.10);
      ctx.fillStyle = d.accent; ctx.fill(); ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.beginPath(); ctx.arc(R * 1.30, 0, R * 0.21, 0, Math.PI * 2);
      ctx.fillStyle = '#9b948c'; ctx.fill(); ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      ctx.beginPath(); ctx.arc(R * 1.25, -R * 0.06, R * 0.06, 0, Math.PI * 2); ctx.fill();
    } else {
      // cannon — 묵직한 대포 + 총구 제동기
      roundRectPath(ctx, R * 0.30, -R * 0.19, R * 0.20, R * 0.38, R * 0.06);
      ctx.fillStyle = d.color; ctx.fill(); ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2.2; ctx.stroke();
      roundRectPath(ctx, R * 0.42, -R * 0.16, R * 0.76, R * 0.32, R * 0.09);
      var cg2 = ctx.createLinearGradient(0, -R * 0.16, 0, R * 0.16);
      cg2.addColorStop(0, d.light); cg2.addColorStop(0.45, d.dark); cg2.addColorStop(1, '#152015');
      ctx.fillStyle = cg2; ctx.fill(); ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(R * 0.50, -R * 0.08); ctx.lineTo(R * 1.06, -R * 0.08); ctx.stroke();
      // 총구 제동기
      roundRectPath(ctx, R * 1.10, -R * 0.24, R * 0.32, R * 0.48, R * 0.08);
      ctx.fillStyle = d.color; ctx.fill(); ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.fillStyle = '#0b1020';
      roundRectPath(ctx, R * 1.17, -R * 0.20, R * 0.045, R * 0.40, R * 0.02); ctx.fill();
      roundRectPath(ctx, R * 1.27, -R * 0.20, R * 0.045, R * 0.40, R * 0.02); ctx.fill();
      ctx.beginPath(); ctx.ellipse(R * 1.42, 0, R * 0.035, R * 0.12, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#0b1020'; ctx.fill();
    }
  }

  /* 눈·표정 (탱크 중심 로컬 좌표) */
  function drawFaceExpr(ctx, R, d, t, dir) {
    var er = R * 0.235, sep = R * 0.265, eyeY = R * 0.02;
    var a = t.angle * Math.PI / 180;
    var fx = dir * R * 0.10;
    var exL = fx - sep, exR = fx + sep;
    var lookX = Math.cos(a) * dir, lookY = -Math.sin(a);
    var hurt = t.hurtT > 0.25;
    var charging = (G.charging && t.team === 0 && G.current === t);
    if (hurt) {
      // 맞았을 때: ＞ ＜ 눈
      ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(exL - er * 0.55, eyeY - er * 0.5); ctx.lineTo(exL + er * 0.4, eyeY); ctx.lineTo(exL - er * 0.55, eyeY + er * 0.5);
      ctx.moveTo(exR + er * 0.55, eyeY - er * 0.5); ctx.lineTo(exR - er * 0.4, eyeY); ctx.lineTo(exR + er * 0.55, eyeY + er * 0.5);
      ctx.stroke();
    } else if (t.blinkT > 0) {
      ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(exL - er * 0.7, eyeY); ctx.lineTo(exL + er * 0.7, eyeY);
      ctx.moveTo(exR - er * 0.7, eyeY); ctx.lineTo(exR + er * 0.7, eyeY);
      ctx.stroke();
    } else {
      // 큰 흰 눈 + 눈동자(포각 따라 시선 이동) + 반짝임
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.ellipse(exL, eyeY, er * 0.94, er, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(exR, eyeY, er * 0.94, er, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      var px = lookX * er * 0.32, py = lookY * er * 0.32 + er * 0.06;
      ctx.fillStyle = '#1b2238';
      ctx.beginPath(); ctx.arc(exL + px, eyeY + py, er * 0.46, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(exR + px, eyeY + py, er * 0.46, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.95)';
      ctx.beginPath(); ctx.arc(exL + px - er * 0.16, eyeY + py - er * 0.18, er * 0.16, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(exR + px - er * 0.16, eyeY + py - er * 0.18, er * 0.16, 0, Math.PI * 2); ctx.fill();
      // 충전 중이거나 슈퍼 탱크: 부릅뜬 눈썹
      if (charging || t.type === 'super') {
        ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(exL - er * 0.72, eyeY - er * (charging ? 1.25 : 1.05)); ctx.lineTo(exL + er * 0.45, eyeY - er * 0.86);
        ctx.moveTo(exR + er * 0.72, eyeY - er * (charging ? 1.25 : 1.05)); ctx.lineTo(exR - er * 0.45, eyeY - er * 0.86);
        ctx.stroke();
      }
    }
    // 볼터치
    ctx.fillStyle = 'rgba(255,120,130,.48)';
    ctx.beginPath(); ctx.arc(exL - er * 0.72, eyeY + er * 0.95, er * 0.30, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(exR + er * 0.72, eyeY + er * 0.95, er * 0.30, 0, Math.PI * 2); ctx.fill();
    // 입
    ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    if (hurt) {
      ctx.fillStyle = '#1b2238';
      ctx.beginPath(); ctx.arc(fx, eyeY + er * 1.5, er * 0.32, 0, Math.PI * 2); ctx.fill();
    } else if (charging) {
      // 힘주는 표정: 꾹 다문 입
      ctx.beginPath(); ctx.moveTo(fx - er * 0.5, eyeY + er * 1.25); ctx.lineTo(fx + er * 0.5, eyeY + er * 1.25); ctx.stroke();
    } else if (t.hp < t.maxHp * 0.35) {
      ctx.beginPath();
      ctx.moveTo(fx - er * 0.5, eyeY + er * 1.42);
      ctx.quadraticCurveTo(fx - er * 0.25, eyeY + er * 1.18, fx, eyeY + er * 1.38);
      ctx.quadraticCurveTo(fx + er * 0.25, eyeY + er * 1.58, fx + er * 0.5, eyeY + er * 1.32);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(fx, eyeY + er * 0.98, er * 0.56, Math.PI * 0.16, Math.PI * 0.84);
      ctx.stroke();
    }
  }

  /* 포탑 + 개성 장식 — 로컬 좌표: 포탑 중심이 (0,0) */
  function drawTurret(ctx, R, d, type, dir, t) {
    var rt = R * 0.72;
    ctx.strokeStyle = '#1b2238';
    if (type === 'missile') {
      // 날렵한 캐노피
      ctx.beginPath();
      ctx.moveTo(-rt * 0.88, rt * 0.12);
      ctx.quadraticCurveTo(-rt * 0.82, -rt * 1.02, 0, -rt * 1.16);
      ctx.quadraticCurveTo(rt * 0.82, -rt * 1.02, rt * 0.88, rt * 0.12);
      ctx.quadraticCurveTo(rt * 0.72, rt * 0.96, 0, rt * 1.02);
      ctx.quadraticCurveTo(-rt * 0.72, rt * 0.96, -rt * 0.88, rt * 0.12);
      ctx.closePath();
      ctx.fillStyle = tankArmorGrad(ctx, R, d); ctx.fill(); ctx.lineWidth = 2.4; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(-rt * 0.66, -rt * 0.36); ctx.quadraticCurveTo(0, -rt * 0.78, rt * 0.66, -rt * 0.36); ctx.stroke();
      // 안테나 + 점멸등
      ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(dir * rt * 0.5, -rt * 0.86); ctx.lineTo(dir * rt * 0.98, -rt * 1.72); ctx.stroke();
      var blink = 0.55 + 0.45 * Math.sin(G.time * 7);
      ctx.globalAlpha = blink;
      ctx.beginPath(); ctx.arc(dir * rt * 1.0, -rt * 1.76, R * 0.085, 0, Math.PI * 2);
      ctx.fillStyle = d.accent; ctx.fill(); ctx.globalAlpha = 1;
      ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 1.6; ctx.stroke();
    } else if (type === 'multi') {
      ctx.beginPath(); ctx.arc(0, 0, rt, 0, Math.PI * 2);
      ctx.fillStyle = tankArmorGrad(ctx, R, d); ctx.fill(); ctx.lineWidth = 2.4; ctx.stroke();
      // 주황 안전 밴드 + 리벳
      ctx.strokeStyle = d.accent; ctx.lineWidth = rt * 0.22;
      ctx.beginPath(); ctx.arc(0, 0, rt * 0.76, Math.PI * 1.18, Math.PI * 1.82); ctx.stroke();
      ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(0, 0, rt * 0.88, Math.PI * 1.18, Math.PI * 1.82); ctx.stroke();
      bolt(ctx, -rt * 0.86, rt * 0.28, R * 0.04, d.light); bolt(ctx, rt * 0.86, rt * 0.28, R * 0.04, d.light);
    } else if (type === 'laser') {
      // 발광 헤일로 링 + 미래형 돔
      var gl = 0.6 + 0.35 * Math.sin(G.time * 6);
      ctx.save();
      ctx.strokeStyle = 'rgba(125,243,255,' + gl.toFixed(2) + ')'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.arc(0, 0, rt * 1.04, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(125,243,255,.35)'; ctx.lineWidth = 6.5;
      ctx.beginPath(); ctx.arc(0, 0, rt * 1.04, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      ctx.restore();
      ctx.beginPath(); ctx.arc(0, 0, rt * 0.94, 0, Math.PI * 2);
      ctx.fillStyle = tankArmorGrad(ctx, R, d); ctx.fill(); ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2.4; ctx.stroke();
      // 측면 안테나 핀
      ctx.fillStyle = d.dark; ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2;
      polyPath(ctx, [[dir * rt * 0.62, -rt * 0.62], [dir * rt * 1.26, -rt * 1.62], [dir * rt * 0.92, -rt * 0.32]]);
      ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(dir * rt * 1.28, -rt * 1.66, R * 0.075, 0, Math.PI * 2);
      ctx.fillStyle = '#7df3ff'; ctx.fill(); ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.strokeStyle = 'rgba(233,253,255,.7)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, rt * 0.78, Math.PI * 1.12, Math.PI * 1.68); ctx.stroke();
    } else if (type === 'super') {
      // 중장갑 돔 + 두꺼운 눈썹 장갑 + 볼트
      ctx.beginPath();
      ctx.moveTo(-rt * 1.12, rt * 0.78);
      ctx.lineTo(-rt * 1.10, -rt * 0.12);
      ctx.quadraticCurveTo(-rt * 0.94, -rt * 1.14, 0, -rt * 1.22);
      ctx.quadraticCurveTo(rt * 0.94, -rt * 1.14, rt * 1.10, -rt * 0.12);
      ctx.lineTo(rt * 1.12, rt * 0.78);
      ctx.quadraticCurveTo(0, rt * 1.08, -rt * 1.12, rt * 0.78);
      ctx.closePath();
      ctx.fillStyle = tankArmorGrad(ctx, R, d); ctx.fill(); ctx.lineWidth = 2.8; ctx.stroke();
      // 이마 장갑 띠
      ctx.beginPath();
      ctx.moveTo(-rt * 1.06, -rt * 0.24); ctx.quadraticCurveTo(0, -rt * 0.70, rt * 1.06, -rt * 0.24);
      ctx.lineTo(rt * 1.02, -rt * 0.54); ctx.quadraticCurveTo(0, -rt * 0.98, -rt * 1.02, -rt * 0.54);
      ctx.closePath();
      ctx.fillStyle = d.dark; ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
      for (var b = -2; b <= 2; b++) bolt(ctx, b * rt * 0.36, -rt * (0.56 + (2 - Math.abs(b)) * 0.085), R * 0.036, d.light);
      // 양쪽 볼 장갑
      roundRectPath(ctx, -rt * 1.16, rt * 0.12, rt * 0.32, rt * 0.62, rt * 0.12);
      ctx.fillStyle = d.dark; ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
      roundRectPath(ctx, rt * 0.84, rt * 0.12, rt * 0.32, rt * 0.62, rt * 0.12);
      ctx.fillStyle = d.dark; ctx.fill(); ctx.stroke();
    } else if (type === 'rock') {
      // 바위 투구: 울퉁불퉁한 돌 + 이끼
      ctx.beginPath(); ctx.arc(0, 0, rt, 0, Math.PI * 2);
      ctx.fillStyle = tankArmorGrad(ctx, R, d); ctx.fill(); ctx.lineWidth = 2.4; ctx.stroke();
      var stones = [[-rt * 0.84, -rt * 0.18, rt * 0.32], [rt * 0.84, -rt * 0.14, rt * 0.32], [-rt * 0.56, -rt * 0.64, rt * 0.23], [rt * 0.58, -rt * 0.58, rt * 0.22]];
      for (var si = 0; si < stones.length; si++) {
        ctx.beginPath(); ctx.arc(stones[si][0], stones[si][1], stones[si][2], 0, Math.PI * 2);
        ctx.fillStyle = si % 2 ? d.dark : d.color; ctx.fill(); ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2; ctx.stroke();
      }
      // 이끼 풀
      ctx.strokeStyle = d.accent; ctx.lineWidth = R * 0.085; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-rt * 0.52, -rt * 0.82); ctx.quadraticCurveTo(-rt * 0.34, -rt * 1.16, -rt * 0.14, -rt * 0.86); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(rt * 0.16, -rt * 0.84); ctx.quadraticCurveTo(rt * 0.34, -rt * 1.14, rt * 0.52, -rt * 0.78); ctx.stroke();
      // 균열
      ctx.strokeStyle = 'rgba(40,24,14,.6)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-rt * 0.86, rt * 0.30); ctx.lineTo(-rt * 0.68, rt * 0.44); ctx.lineTo(-rt * 0.74, rt * 0.62); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(rt * 0.78, rt * 0.24); ctx.lineTo(rt * 0.62, rt * 0.40); ctx.stroke();
    } else {
      // cannon — 둥근 철모 + 별 엠블럼
      ctx.beginPath(); ctx.arc(0, 0, rt, 0, Math.PI * 2);
      ctx.fillStyle = tankArmorGrad(ctx, R, d); ctx.fill(); ctx.lineWidth = 2.4; ctx.stroke();
      // 철모 돔
      ctx.beginPath();
      ctx.moveTo(-rt * 1.08, -rt * 0.20);
      ctx.quadraticCurveTo(-rt * 1.0, -rt * 1.56, 0, -rt * 1.60);
      ctx.quadraticCurveTo(rt * 1.0, -rt * 1.56, rt * 1.08, -rt * 0.20);
      ctx.closePath();
      ctx.fillStyle = d.dark; ctx.fill(); ctx.lineWidth = 2.4; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.42)'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(-rt * 0.12, -rt * 0.52, rt * 0.82, Math.PI * 1.08, Math.PI * 1.46); ctx.stroke();
      // 철모 챙
      roundRectPath(ctx, -rt * 1.20, -rt * 0.44, rt * 2.40, rt * 0.34, rt * 0.17);
      ctx.fillStyle = d.color; ctx.fill(); ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2.2; ctx.stroke();
      bolt(ctx, -rt * 0.86, -rt * 0.27, R * 0.035, d.light); bolt(ctx, rt * 0.86, -rt * 0.27, R * 0.035, d.light);
      // 별 엠블럼
      ctx.beginPath(); ctx.arc(0, -rt * 0.98, rt * 0.30, 0, Math.PI * 2);
      ctx.fillStyle = d.accent; ctx.fill(); ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath();
      for (var k = 0; k < 10; k++) {
        var ang2 = -Math.PI / 2 + k * Math.PI / 5;
        var rad2 = (k % 2 === 0) ? rt * 0.20 : rt * 0.09;
        var sx2 = Math.cos(ang2) * rad2, sy2 = -rt * 0.98 + Math.sin(ang2) * rad2;
        if (k === 0) ctx.moveTo(sx2, sy2); else ctx.lineTo(sx2, sy2);
      }
      ctx.closePath(); ctx.fillStyle = d.dark; ctx.fill();
    }
    // 눈·표정 (포탑 정면)
    var prevStroke = ctx.strokeStyle, prevWidth = ctx.lineWidth;
    drawFaceExpr(ctx, R, d, t, dir);
    ctx.strokeStyle = prevStroke; ctx.lineWidth = prevWidth;
  }

  function drawTank(ctx, t, active) {
    var R = t.r;
    var d = TANK_TYPES[t.type] || TANK_TYPES.cannon;
    var a = t.angle * Math.PI / 180;
    var dir = t.team === 0 ? 1 : -1;
    var rec = t.recoil * 4.5;
    var tx = t.x - Math.cos(a) * rec;
    var ty = t.y + Math.sin(a) * rec;
    var tilt = tankTilt(t);

    // 바닥 그림자
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.24)';
    ctx.beginPath();
    ctx.ellipse(t.x, t.y + R * 1.02, R * 1.12, R * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 활성 탱크 표시 링
    if (active) {
      var pulse = 0.5 + 0.3 * Math.sin(G.time * 6);
      ctx.save();
      ctx.strokeStyle = 'rgba(255,226,122,' + pulse.toFixed(2) + ')';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.ellipse(t.x, t.y + R * 0.88, R * 1.36, R * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(tx, ty);
    // 지형 경사에 맞춰 살짝 기울임 (궤도가 땅에 딛는 느낌)
    if (tilt) { ctx.translate(0, R * 0.86); ctx.rotate(tilt); ctx.translate(0, -R * 0.86); }

    // 1) 궤도
    drawTrackBelt(ctx, R, d, t, t.type === 'super' ? 5 : 4, t.type === 'laser');
    // 2) 장갑 차체
    drawHullShape(ctx, R, d, t.type, dir);
    // 3) 차체 부가 장치
    drawHullExtras(ctx, R, d, t.type, dir, t);
    // 4) 포신 (포탑 뒤에서 뻗어 나옴)
    ctx.save();
    ctx.translate(0, -R * 0.10);
    ctx.rotate(-a);
    drawBarrel(ctx, R, d, t.type, t);
    ctx.restore();
    // 5) 포탑 + 눈·표정
    ctx.save();
    ctx.translate(0, -R * 0.10);
    drawTurret(ctx, R, d, t.type, dir, t);
    ctx.restore();

    // 피격 백색 플래시
    if (t.flash > 0) {
      ctx.fillStyle = 'rgba(255,255,255,' + (t.flash * 0.7).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(0, -R * 0.15, R * 1.02, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // 발사 직후 포구 연기
    if (t.recoil > 0.18) {
      var md = muzzleDistOf(t);
      var px2 = tx + Math.cos(a) * md, py2 = ty - R * 0.10 - Math.sin(a) * md;
      ctx.save();
      for (var sp = 0; sp < 3; sp++) {
        var rr = R * (0.10 + sp * 0.05) + (1 - t.recoil) * R * 0.30;
        ctx.globalAlpha = Math.max(0, t.recoil - 0.15) * (0.55 - sp * 0.12);
        ctx.fillStyle = '#f1f5f9';
        ctx.beginPath();
        ctx.arc(px2 + Math.cos(a) * sp * R * 0.2, py2 - Math.sin(a) * sp * R * 0.2 - sp * R * 0.05, rr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // ── 이름 · 체력 바 ──
    var bw = Math.max(42, R * 2.4), bh = 5.5;
    var bx = t.x - bw / 2, by = t.y - R * 1.32 - 8;
    ctx.save();
    ctx.font = '900 11px system-ui, -apple-system, "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(10,16,40,.9)';
    ctx.strokeText(t.name + ' ' + (t.idx + 1), t.x, by - 5);
    ctx.fillStyle = t.team === 0 ? '#d6ffe3' : '#ffd6d6';
    ctx.fillText(t.name + ' ' + (t.idx + 1), t.x, by - 5);
    ctx.fillStyle = 'rgba(8,12,30,.82)';
    roundRectPath(ctx, bx - 1, by - 1, bw + 2, bh + 2, 3.5); ctx.fill();
    var ratio = Math.max(0, Math.min(1, t.hp / t.maxHp));
    ctx.fillStyle = t.team === 0 ? (ratio > 0.35 ? '#4ade80' : '#fbbf24') : (ratio > 0.35 ? '#f87171' : '#fb923c');
    roundRectPath(ctx, bx, by, Math.max(2, bw * ratio), bh, 2.5); ctx.fill();
    ctx.strokeStyle = active ? '#ffe27a' : 'rgba(255,255,255,.55)';
    ctx.lineWidth = active ? 1.6 : 1;
    roundRectPath(ctx, bx - 1, by - 1, bw + 2, bh + 2, 3.5); ctx.stroke();
    if (active) {
      var ay = by - 20 + Math.sin(G.time * 6) * 3;
      ctx.fillStyle = '#ffe27a';
      ctx.strokeStyle = '#5a3200';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(t.x - 7, ay - 7); ctx.lineTo(t.x + 7, ay - 7); ctx.lineTo(t.x, ay + 2);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  function drawAimPreview(ctx, t) {
    if (G.selectedWeapon === 'repair' || !t || !t.alive) return;
    if (G.battlePhase === 'ai' && G.current && G.current.team !== 0) {
      // AI 차례엔 점선 예고 없음
      return;
    }
    if (G.battlePhase !== 'aim' && G.battlePhase !== 'charging') return;
    var spec = currentShotSpec(t);
    var power = G.charging ? G.charge : 62;
    var ang = t.angle * Math.PI / 180;
    var speed = launchSpeed(power, spec.speed || 1);
    var md = muzzleDistOf(t);
    var x = t.x + Math.cos(ang) * md;
    var y = t.y - t.r * 0.10 - Math.sin(ang) * md;
    var vx = Math.cos(ang) * speed, vy = -Math.sin(ang) * speed;
    var gs = spec.gscale || 1, pr = projRadius(spec.kind || 'normal');
    var color = G.charging ? '255,230,122' : '255,255,255';
    /* 실제 포탄(updateProjectiles)과 똑같이 3px 이하 서브스텝으로 적분해 변경된 사거리 상수까지 그대로 반영 */
    var frameDt = 1 / 60, tt = 0, dots = 0, maxDots = 56, nextDot = 0, land = null;
    for (var f = 0; f < 540 && !land; f++) {
      var sp = Math.sqrt(vx * vx + vy * vy);
      var steps = Math.max(1, Math.min(10, Math.ceil(sp * frameDt / 3)));
      var h = frameDt / steps;
      for (var s = 0; s < steps && !land; s++) {
        vx += WIND_ACC * G.wind * h;
        vy += GRAVITY * gs * h;
        x += vx * h; y += vy * h; tt += h;
        if (x < -60 || x > W + 60 || y > H + 30) { land = { out: true }; break; }
        if (y > 0 && solidAtPoint(x, y)) { land = { x: x, y: y }; break; }
        for (var k = 0; k < G.tanks.length; k++) {
          var o = G.tanks[k];
          if (!o.alive || o === t) continue;
          var dx = x - o.x, dy = y - o.y;
          if (dx * dx + dy * dy <= (o.r + pr) * (o.r + pr)) { land = { x: x, y: y }; break; }
        }
        if (land) break;
        if (tt >= nextDot) {
          nextDot = tt + 0.05;
          if (dots < maxDots) {
            dots++;
            var alpha = Math.max(0.16, 0.85 - dots * 0.016);
            ctx.fillStyle = 'rgba(' + color + ',' + alpha.toFixed(2) + ')';
            ctx.beginPath(); ctx.arc(x, y, Math.max(1.5, 3.1 - dots * 0.03), 0, Math.PI * 2); ctx.fill();
          }
        }
      }
    }
    if (land && land.x != null) {
      ctx.save();
      ctx.strokeStyle = 'rgba(' + color + ',.85)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(land.x, land.y, 9, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(land.x - 13, land.y); ctx.lineTo(land.x - 5, land.y); ctx.moveTo(land.x + 5, land.y); ctx.lineTo(land.x + 13, land.y); ctx.moveTo(land.x, land.y - 13); ctx.lineTo(land.x, land.y - 5); ctx.moveTo(land.x, land.y + 5); ctx.lineTo(land.x, land.y + 13); ctx.stroke();
      ctx.restore();
    }
  }

  function drawProjectiles(ctx) {
    for (var i = 0; i < G.projectiles.length; i++) {
      var p = G.projectiles[i];
      if (p.dead) continue;
      var j, pt;
      // 꼬리
      if (p.kind === 'laser') {
        ctx.save();
        ctx.strokeStyle = 'rgba(125,243,255,.55)';
        ctx.lineWidth = p.pierce ? 8 : 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        for (j = p.trail.length - 1; j >= 0; j--) ctx.lineTo(p.trail[j].x, p.trail[j].y);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.95)';
        ctx.lineWidth = p.pierce ? 3.4 : 2.4;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        for (j = Math.max(0, p.trail.length - 5); j < p.trail.length; j++) ctx.lineTo(p.trail[j].x, p.trail[j].y);
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'missile') {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,160,70,.55)';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        for (j = p.trail.length - 1; j >= 0; j--) ctx.lineTo(p.trail[j].x, p.trail[j].y);
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.save();
        for (j = 0; j < p.trail.length; j += 2) {
          pt = p.trail[j];
          ctx.fillStyle = 'rgba(255,255,255,' + (0.06 + 0.24 * (j / p.trail.length)).toFixed(2) + ')';
          ctx.beginPath(); ctx.arc(pt.x, pt.y, p.r * 0.55, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
      // 탄체
      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.kind === 'missile') {
        var va = Math.atan2(p.vy, p.vx);
        ctx.rotate(va);
        // 불꽃
        var fl = 9 + Math.random() * 7;
        ctx.fillStyle = 'rgba(255,170,60,.9)';
        ctx.beginPath(); ctx.moveTo(-7, -3.4); ctx.lineTo(-7 - fl, 0); ctx.lineTo(-7, 3.4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#f8fafc'; ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 1.6;
        roundRectPath(ctx, -7, -4, 13, 8, 3.4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ef5350';
        ctx.beginPath(); ctx.moveTo(6, -4); ctx.lineTo(11, 0); ctx.lineTo(6, 4); ctx.closePath(); ctx.fill();
      } else if (p.kind === 'rock') {
        ctx.rotate(p.t * 4 + p.rot);
        ctx.fillStyle = '#9b948c'; ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2;
        ctx.beginPath();
        var rr = p.r + 1.6;
        var sides = 7;
        for (var s = 0; s < sides; s++) {
          var an = s / sides * Math.PI * 2;
          var rv = rr * (s % 2 === 0 ? 1 : 0.78);
          if (s === 0) ctx.moveTo(Math.cos(an) * rv, Math.sin(an) * rv); else ctx.lineTo(Math.cos(an) * rv, Math.sin(an) * rv);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.3)';
        ctx.beginPath(); ctx.arc(-2, -2, rr * 0.32, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'mega') {
        ctx.fillStyle = '#1f2937'; ctx.strokeStyle = '#0b1020'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, p.r + 1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.arc(0, 0, p.r * 0.52, 0, Math.PI * 2); ctx.fill();
        // 점화 스파크
        var sp = 4 + Math.sin(p.t * 30) * 2;
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(-p.r * 0.75, -p.r * 0.75, sp * 0.6, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(253,224,71,.7)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-p.r * 0.6, -p.r * 0.6); ctx.lineTo(-p.r * 0.9, -p.r * 0.95); ctx.stroke();
      } else {
        var col = p.kind === 'pellet' ? '#ffb347' : (p.kind === 'heavy' ? '#475569' : '#27324a');
        var gr = ctx.createRadialGradient(-p.r * 0.35, -p.r * 0.35, 0.6, 0, 0, p.r + 0.5);
        gr.addColorStop(0, '#cbd5e1'); gr.addColorStop(0.5, col); gr.addColorStop(1, '#0f172a');
        ctx.fillStyle = gr;
        ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawEffects(ctx) {
    var i, j;
    // 파편
    for (i = 0; i < G.particles.length; i++) {
      var pa = G.particles[i];
      var a = 1 - pa.t / pa.life;
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = pa.color;
      ctx.beginPath(); ctx.arc(pa.x, pa.y, pa.size * (0.5 + a * 0.5), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // 폭발
    for (i = 0; i < G.explosions.length; i++) {
      var e = G.explosions[i];
      var p = e.t / e.dur;
      var ease = 1 - Math.pow(1 - p, 2);
      var r = e.r * (0.3 + 0.7 * ease);
      var gr = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, r);
      var fade = Math.max(0, 1 - p);
      gr.addColorStop(0, 'rgba(255,255,235,' + (0.95 * fade).toFixed(2) + ')');
      gr.addColorStop(0.32, 'rgba(255,205,90,' + (0.85 * fade).toFixed(2) + ')');
      gr.addColorStop(0.72, 'rgba(255,110,45,' + (0.55 * fade).toFixed(2) + ')');
      gr.addColorStop(1, 'rgba(255,60,20,0)');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(e.x, e.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.65 * fade).toFixed(2) + ')';
      ctx.lineWidth = 3 * fade + 0.5;
      ctx.beginPath(); ctx.arc(e.x, e.y, r * 1.02, 0, Math.PI * 2); ctx.stroke();
    }
    // 떠오르는 글자
    ctx.save();
    ctx.textAlign = 'center';
    for (i = 0; i < G.floats.length; i++) {
      var f = G.floats[i];
      var fp = f.t / f.dur;
      var alpha = fp < 0.7 ? 1 : Math.max(0, 1 - (fp - 0.7) / 0.3);
      var fy = f.y - fp * 34;
      ctx.globalAlpha = alpha;
      ctx.font = '900 ' + (f.big ? 21 : 16) + 'px system-ui, -apple-system, "Malgun Gothic", sans-serif';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(10,16,40,.9)';
      ctx.strokeText(f.text, f.x, fy);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, fy);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  /* ── 화면 구성 · UI ───────────────────────────────── */
  function tankSizeCount() { return G.size; }

  function refreshCoins() {
    var u = G.ui; if (!u) return;
    if (u.coins) u.coins.textContent = Arcade.fmtNumber(G.save.coins);
    if (u.trophy) u.trophy.textContent = G.save.trophies + '회';
    if (u.shopCoins) u.shopCoins.textContent = '🪙 ' + Arcade.fmtNumber(G.save.coins) + ' 코인';
  }
  function updateStagePill() {
    var u = G.ui; if (!u) return;
    var txt = '로비';
    if (G.view === 'setup' && G.setup) txt = G.setup.mode === 'tour' ? (TOUR_ROUNDS[G.setup.round].name + ' ' + G.setup.size + ':' + G.setup.size) : ('자유 ' + G.setup.size + ':' + G.setup.size);
    else if (G.view === 'shop') txt = '창고';
    else if (G.view === 'battle') {
      var bd = AI_DIFFS[G.diff] || AI_DIFFS.normal;
      txt = (G.mode === 'tour' ? (TOUR_ROUNDS[G.round].name + ' ' + G.size + ':' + G.size) : ('자유 ' + G.size + ':' + G.size)) + ' · ' + bd.name;
    }
    u.stage.textContent = txt;
  }

  function showView(name) {
    var u = G.ui; if (!u) return;
    G.view = name;
    u.lobby.hidden = name !== 'lobby';
    u.setup.hidden = name !== 'setup';
    u.shop.hidden = name !== 'shop';
    u.battle.hidden = name !== 'battle';
    if (name === 'lobby') renderLobby();
    else if (name === 'setup') renderSetup();
    else if (name === 'shop') renderShop();
    updateStagePill();
  }

  function renderLobby() {
    refreshCoins();
    var u = G.ui;
    if (G.tour.active) {
      var r = TOUR_ROUNDS[G.tour.round];
      u.tourBtn.innerHTML = '🏆 토너먼트 이어하기 — ' + r.name + ' ' + r.size + ':' + r.size + '<small>우승까지 ' + (4 - G.tour.round) + '경기 · 우승 트로피에 도전!</small>';
      u.tourBtn.classList.add('active');
    } else {
      u.tourBtn.innerHTML = '🏆 토너먼트 도전' + (G.save.trophies > 0 ? ' <small style="display:inline;margin-left:4px">(우승 ' + G.save.trophies + '회)</small>' : '') + '<small>1라운드 1:1 → 2라운드 2:2 → 준결승 3:3 → 결승 4:4 우승 트로피!</small>';
      u.tourBtn.classList.remove('active');
    }
    var ros = '';
    for (var i = 0; i < TANK_ORDER.length; i++) {
      var k = TANK_ORDER[i], d = TANK_TYPES[k];
      ros += '<div class="ft-roster-item">' + tankIconSVG(k, { size: 44 }) + '<div><b>' + d.name + '</b><small>' + (d.role || '') + '</small></div></div>';
    }
    u.roster.innerHTML = ros;
    if (u.lobbyDiff) {
      var ld = AI_DIFFS[G.aiDiff] || AI_DIFFS.normal;
      u.lobbyDiff.textContent = ld.icon + ' ' + ld.name;
    }
    u.freeSizes.hidden = true;
    hideResult();
  }

  function randomAiTeam(size) {
    var pool = TANK_ORDER.slice();
    for (var i = pool.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
    }
    var out = [];
    for (var k = 0; k < size; k++) out.push(pool[k % pool.length]);
    return out;
  }
  function openSetup(mode, round, size) {
    if (mode === 'tour') {
      if (!(round >= 0 && round <= 3)) round = 0;
      G.tour = { active: true, round: round };
      writeTour();
    }
    var types = [];
    for (var i = 0; i < size; i++) types.push(TANK_ORDER[i % TANK_ORDER.length]);
    G.setup = { mode: mode, round: round || 0, size: size, types: types, aiTypes: randomAiTeam(size), diff: (AI_DIFFS[G.aiDiff] ? G.aiDiff : 'normal') };
    hideResult();
    clearKeys();
    showView('setup');
  }

  function renderSetup() {
    var s = G.setup; if (!s) return;
    var u = G.ui;
    var diff = AI_DIFFS[s.diff] || AI_DIFFS.normal;
    var title, sub;
    if (s.mode === 'tour') {
      var rd = TOUR_ROUNDS[s.round];
      title = '🏆 ' + rd.name + ' · ' + s.size + ':' + s.size;
      sub = '전장: ' + MAPS[rd.map].name + ' · 승리 보상 ' + rd.reward + '코인 · 우승까지 ' + (4 - s.round) + '경기! 내 탱크 ' + s.size + '대를 직접 조종합니다.';
      if (s.round === 3) sub = '🏆 결승전 · ' + MAPS[rd.map].name + ' · 승리 보상 ' + rd.reward + '코인 + 우승 트로피! AI 난이도 ' + diff.icon + ' ' + diff.name + '의 4대와 싸웁니다.';
    } else {
      title = '🎯 자유 대전 · ' + s.size + ':' + s.size;
      sub = '내 탱크 ' + s.size + '대와 AI ' + s.size + '대의 대전! 내 탱크 종류와 AI 난이도를 골라 보세요.';
    }
    u.setupTitle.textContent = title;
    u.setupSub.textContent = sub;
    var html = '';
    for (var i = 0; i < s.size; i++) {
      var d = TANK_TYPES[s.types[i]];
      html += '<div class="ft-slot">' +
        '<span class="ft-slot-num">' + (i + 1) + '번</span>' +
        tankIconSVG(s.types[i], { size: 42 }) +
        '<div class="ft-slot-info"><b>' + d.name + '</b><small>' + d.desc + '</small></div>' +
        '<button type="button" class="ft-arrowbtn" data-act="prev" data-i="' + i + '" aria-label="이전 탱크">◀</button>' +
        '<button type="button" class="ft-arrowbtn" data-act="next" data-i="' + i + '" aria-label="다음 탱크">▶</button>' +
        '</div>';
    }
    u.slots.innerHTML = html;
    var dh = '<div class="ft-diff-head"><b>🤖 AI 난이도</b><span>' + diff.icon + ' ' + diff.name + ' — ' + diff.desc + '</span></div>' +
      '<div class="ft-diff-btns" role="group" aria-label="AI 난이도 선택">';
    for (var di = 0; di < AI_DIFF_ORDER.length; di++) {
      var dk = AI_DIFF_ORDER[di], dd = AI_DIFFS[dk];
      var on = (diff.key === dk);
      dh += '<button type="button" class="ft-diffbtn' + (on ? ' sel' : '') + '" data-diff="' + dk + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
        '<span class="ico">' + dd.icon + '</span><span class="txt"><b>' + dd.name + '</b><small>' + dd.tag + '</small></span></button>';
    }
    dh += '</div>';
    if (u.diff) u.diff.innerHTML = dh;
    var ai = '<b>🤖 상대 AI 팀</b><span class="ft-diffchip">' + diff.icon + ' ' + diff.name + '</span>';
    for (var k = 0; k < s.aiTypes.length; k++) {
      ai += '<span class="ai-item">' + tankIconSVG(s.aiTypes[k], { size: 24, tired: true }) + TANK_TYPES[s.aiTypes[k]].name + '</span>';
    }
    u.aiteam.innerHTML = ai;
  }

  function renderShop() {
    var u = G.ui; if (!u) return;
    refreshCoins();
    var html = '';
    for (var i = 0; i < UPGRADES.length; i++) {
      var up = UPGRADES[i];
      var lv = G.up[up.key] || 0;
      var pips = '';
      for (var p = 0; p < UP_MAX; p++) pips += '<i class="' + (p < lv ? 'on' : '') + '"></i>';
      var btn;
      if (lv >= UP_MAX) btn = '<button type="button" class="ft-buybtn max" disabled>MAX</button>';
      else {
        var cost = UP_COSTS[lv];
        btn = '<button type="button" class="ft-buybtn' + (G.save.coins < cost ? ' poor' : '') + '" data-buy="' + up.key + '">' + cost + '<small>🪙 코인</small></button>';
      }
      html += '<div class="ft-up">' +
        '<span class="ft-up-ico">' + up.icon + '</span>' +
        '<div class="ft-up-info"><b>' + up.name + ' <span style="color:#ffd166">Lv.' + lv + '</span></b><small>' + up.desc + ' · 현재: ' + up.effect(lv) + (lv < UP_MAX ? ' → 다음: ' + up.effect(lv + 1) : ' (최대)') + '</small>' +
        '<span class="ft-up-pips">' + pips + '</span></div>' + btn + '</div>';
    }
    u.upList.innerHTML = html;
  }

  /* ── 전투 패널 ────────────────────────────────────── */
  function refreshHp() {
    var u = G.ui; if (!u || !u.hp || !G.tanks.length) return;
    var html = '';
    for (var team = 0; team < 2; team++) {
      html += '<div class="ft-hpteam">';
      for (var i = 0; i < G.size; i++) {
        var t = findTank(team, i); if (!t) continue;
        var cls = 'ft-hpchip ' + (team === 0 ? 'p' : 'e') + (t.alive ? '' : ' dead') + (G.current === t ? ' cur' : '');
        var pct = Math.max(0, Math.round(t.hp / t.maxHp * 100));
        html += '<div class="' + cls + '"><span class="nm">' + t.name + ' ' + (i + 1) + '</span><div class="ft-hpbar"><i style="width:' + pct + '%"></i></div><b>' + Math.max(0, t.hp) + '</b></div>';
      }
      html += '</div>';
    }
    u.hp.innerHTML = html;
  }
  function refreshWeapons() {
    var u = G.ui; if (!u || !u.weapons) return;
    var t = G.current;
    if (!t) { u.weapons.innerHTML = ''; return; }
    var list = weaponDefs(t);
    var canAct = G.battlePhase === 'aim' && t.team === 0;
    var html = '';
    for (var i = 0; i < list.length; i++) {
      var w = list[i];
      var usable = canAct && weaponUsable(w.id);
      var cnt = w.count === Infinity ? '∞' : '×' + w.count;
      var sel = G.selectedWeapon === w.id && canAct;
      html += '<button type="button" class="ft-wbtn' + (sel ? ' sel' : '') + (usable ? '' : ' off') + '" data-w="' + w.id + '"' + (usable ? '' : ' disabled') + ' title="' + w.name + ' (' + w.num + '번)">' +
        '<span class="num">' + w.num + '</span><span class="wn">' + w.name + '</span><span class="wc">' + cnt + '</span></button>';
    }
    u.weapons.innerHTML = html;
  }
  function updateTurnUI() {
    var u = G.ui; if (!u) return;
    var t = G.current; if (!t) return;
    var me = t.team === 0;
    u.turnIco.innerHTML = tankIconSVG(t.type, { size: 30 });
    var tdiff = AI_DIFFS[G.diff] || AI_DIFFS.normal;
    u.turnName.textContent = me ? '🟢 내 차례 — 직접 조종!' : ('🔴 AI 차례 · ' + tdiff.icon + ' ' + tdiff.name);
    if (u.turnBadge) u.turnBadge.classList.toggle('ai', !me);
    u.turnSub.textContent = t.name + ' ' + (t.idx + 1) + '번 · 체력 ' + Math.max(0, t.hp) + '/' + t.maxHp;
    if (u.turnHpFill) u.turnHpFill.style.width = Math.max(0, Math.min(100, Math.round(t.hp / t.maxHp * 100))) + '%';
    var w = G.wind;
    var aw = Math.abs(w);
    if (u.windVal) {
      u.windVal.innerHTML = w > 0 ? ('<i class="ar">→</i><em>' + aw + '</em>')
        : (w < 0 ? ('<i class="ar">←</i><em>' + aw + '</em>') : '<em class="calm">무풍</em>');
    }
    var wstr = aw >= 7 ? 'strong' : (aw >= 4 ? 'mid' : (aw > 0 ? 'weak' : 'calm'));
    if (u.wind) u.wind.className = 'ft-wind w-' + wstr + (w > 0 ? ' w-right' : (w < 0 ? ' w-left' : ''));
    if (u.windFill) {
      var ratio = Math.min(1, aw / 9);
      var wcol = aw === 0 ? 'transparent' : (wstr === 'strong' ? '#ff6b6b' : (wstr === 'mid' ? '#ffd166' : '#7df3ff'));
      if (w >= 0) { u.windFill.style.left = '50%'; u.windFill.style.width = (ratio * 50) + '%'; }
      else { u.windFill.style.left = (50 - ratio * 50) + '%'; u.windFill.style.width = (ratio * 50) + '%'; }
      u.windFill.style.background = wcol;
      u.windFill.style.boxShadow = aw === 0 ? 'none' : ('0 0 6px ' + wcol);
    }
  }
  function updateStatus() {
    var u = G.ui; if (!u || !u.status) return;
    var t = G.current;
    var txt = '';
    if (G.battlePhase === 'aim' && t) {
      txt = '🎯 ' + t.name + ' ' + (t.idx + 1) + '번 차례 — 이동·포각 조절 후 발사(또는 Space)를 길게 눌러 파워를 모으세요!';
    } else if (G.battlePhase === 'ai') {
      var sdiff = AI_DIFFS[G.diff] || AI_DIFFS.normal;
      txt = (G.ai && G.ai.stage === 'think') ? ('🤖 AI(' + sdiff.name + ')가 바람과 지형을 계산 중…') : ('🤖 AI(' + sdiff.name + ')가 포를 조준하고 있어요…');
    } else if (G.battlePhase === 'flying') {
      txt = '💥 포탄이 날아가는 중…';
    } else if (G.battlePhase === 'resolving') {
      txt = '⏳ 폭발 정산 중…';
    } else if (G.battlePhase === 'over') {
      txt = G.resultInfo && G.resultInfo.win ? '🏆 승리! 결과를 확인하세요.' : '아쉽게 졌어요. 다시 도전해 보세요!';
    }
    u.status.textContent = txt;
  }
  function syncBattleUI() {
    var u = G.ui; if (!u || G.view !== 'battle' || !u.powerFill) return;
    var t = G.current;
    var pct = 0;
    if (G.charging) pct = G.charge;
    else if (G.battlePhase === 'ai' && G.ai) pct = G.ai.curPower;
    u.powerFill.style.width = Math.round(pct) + '%';
    u.powerVal.textContent = Math.round(pct) + '%';
    if (t) {
      u.fuelFill.style.width = Math.max(0, Math.min(100, Math.round(t.fuel / t.maxFuel * 100))) + '%';
      u.angleVal.textContent = Math.round(t.angle) + '°';
      var sub = t.name + ' ' + (t.idx + 1) + '번 · 체력 ' + Math.max(0, t.hp) + '/' + t.maxHp;
      if (u.turnSub.textContent !== sub) u.turnSub.textContent = sub;
      if (u.turnHpFill) u.turnHpFill.style.width = Math.max(0, Math.min(100, Math.round(t.hp / t.maxHp * 100))) + '%';
    }
    if (u.powMark) {
      if (G.lastPower > 0) { u.powMark.classList.add('on'); u.powMark.style.left = Math.max(0, Math.min(100, G.lastPower)) + '%'; }
      else u.powMark.classList.remove('on');
    }
    if (u.prevLbl) u.prevLbl.textContent = G.lastPower > 0 ? ('이전 ' + Math.round(G.lastPower) + '%') : '';
    var canFire = G.battlePhase === 'aim' && t && t.team === 0 && weaponUsable(G.selectedWeapon);
    if (u.fireBtn) {
      u.fireBtn.disabled = !canFire;
      u.fireBtn.classList.toggle('down', !!G.charging);
    }
    if (G.charging && u.status) u.status.textContent = '⚡ 파워 ' + Math.round(G.charge) + '% — 손을 떼면 발사!';
  }

  function tweenStepUI() { /* placeholder */ }

  /* ── 결과 오버레이 ────────────────────────────────── */
  function showResult(info) {
    var u = G.ui; if (!u || !u.result) return;
    var win = info.win;
    var title, sub;
    if (info.champion) {
      title = '🏆 우승이다!!';
      sub = '토너먼트 4라운드(1:1 → 2:2 → 3:3 → 4:4)를 모두 정복했습니다! 우승 트로피 +1';
    } else if (info.mode === 'tour') {
      var nxt = TOUR_ROUNDS[Math.min(3, info.round + 1)];
      title = win ? ('승리! ' + TOUR_ROUNDS[info.round].name + ' 돌파!') : '아쉬운 패배…';
      sub = win ? ('다음은 ' + nxt.name + ' ' + nxt.size + ':' + nxt.size + '! 팀을 점검하고 도전하세요.') : '토너먼트가 여기서 끝났어요. 다시 도전해 볼까요?';
    } else {
      title = win ? '승리!!' : '패배…';
      sub = win ? '상대 팀을 모두 격파했습니다!' : '아쉽게 졌어요! 업그레이드 창고를 들러 강화하고 다시 도전하세요.';
    }
    u.resTitle.textContent = title;
    u.resSub.textContent = sub;
    u.resCoins.textContent = '+' + info.coins + ' 코인 🪙';
    var acts = '';
    if (info.mode === 'tour') {
      if (win && !info.champion) {
        var nr = TOUR_ROUNDS[info.round + 1];
        acts += '<button type="button" class="btn primary" data-act="next">다음 라운드 ▶ ' + nr.name + ' (' + nr.size + ':' + nr.size + ')</button>';
        acts += '<button type="button" class="btn" data-act="lobby">로비로</button>';
      } else if (win && info.champion) {
        acts += '<button type="button" class="btn primary" data-act="lobby">🏆 로비로 돌아가기</button>';
        acts += '<button type="button" class="btn" data-act="retry">한 번 더!</button>';
      } else {
        acts += '<button type="button" class="btn primary" data-act="retry">🔄 다시 도전</button>';
        acts += '<button type="button" class="btn" data-act="lobby">로비로</button>';
      }
    } else {
      acts += '<button type="button" class="btn primary" data-act="retry">🔄 다시 전투</button>';
      acts += '<button type="button" class="btn" data-act="lobby">로비로</button>';
    }
    u.resActions.innerHTML = acts;
    u.result.classList.add('show');
  }
  function hideResult() {
    if (G.ui && G.ui.result) G.ui.result.classList.remove('show');
  }

  /* ── 입력 ─────────────────────────────────────────── */
  function clearKeys() {
    G.keys.left = G.keys.right = G.keys.up = G.keys.down = false;
    if (G.ui && G.ui.padBtns) {
      for (var k in G.ui.padBtns) if (G.ui.padBtns[k]) G.ui.padBtns[k].classList.remove('down');
    }
  }
  function handleKeyDown(e) {
    if (G.destroyed || G.view !== 'battle') return;
    if (Arcade.isPaused && Arcade.isPaused()) return;
    var k = e.key;
    var mine = G.battlePhase === 'aim' && G.current && G.current.team === 0;
    if (k === ' ' || k === 'Spacebar' || k === 'Space') {
      if (mine) e.preventDefault();
      if (!e.repeat) startCharge();
      return;
    }
    if (k === 'ArrowLeft') { if (mine) { e.preventDefault(); G.keys.left = true; } return; }
    if (k === 'ArrowRight') { if (mine) { e.preventDefault(); G.keys.right = true; } return; }
    if (k === 'ArrowUp') { if (mine) { e.preventDefault(); G.keys.up = true; if (G.current) G.current.angle = Math.min(175, G.current.angle + 1.5); } return; }
    if (k === 'ArrowDown') { if (mine) { e.preventDefault(); G.keys.down = true; if (G.current) G.current.angle = Math.max(5, G.current.angle - 1.5); } return; }
    if (k >= '1' && k <= '6' && k.length === 1) {
      var ids = ['basic', 'special', 'double', 'power', 'mega', 'repair'];
      if (mine) { e.preventDefault(); selectWeapon(ids[Number(k) - 1]); }
      return;
    }
    if (k === 'Enter') { if (mine) { e.preventDefault(); endPlayerTurn(); } return; }
  }
  function handleKeyUp(e) {
    if (G.destroyed) return;
    var k = e.key;
    if (k === 'ArrowLeft') G.keys.left = false;
    else if (k === 'ArrowRight') G.keys.right = false;
    else if (k === 'ArrowUp') G.keys.up = false;
    else if (k === 'ArrowDown') G.keys.down = false;
    else if (k === ' ' || k === 'Spacebar' || k === 'Space') releaseCharge();
  }
  function handlePointerUp() {
    if (G.charging) releaseCharge();
  }
  function handleBlur() {
    clearKeys();
    if (G.charging) { G.charging = false; G.charge = 0; }
  }

  /* ── 마운트 ───────────────────────────────────────── */
  function mount(root) {
    injectStyle();
    G.destroyed = false;
    G.save = loadSave();
    G.up = loadUp();
    G.tour = loadTour();
    G.aiDiff = loadDiff(); G.diff = G.aiDiff;
    G.tanks = []; G.order = []; G.orderIdx = -1; G.current = null;
    G.projectiles = []; G.explosions = []; G.particles = []; G.floats = [];
    G.battlePhase = 'none'; G.wind = 0; G.charge = 0; G.charging = false; G.time = 0;
    G.lastTs = 0; G.resultInfo = null; G.ai = null;
    G.clouds = [];
    buildMap('hill');

    root.innerHTML =
      '<div class="game-shell">' +
        '<div class="game-head">' +
          '<div>' +
            '<h1>💣 동구 포트리스</h1>' +
            '<p class="sub">눈 달린 궤도 장갑 탱크 6종 · 1:1~4:4 대전 · 토너먼트 · 무기 업그레이드</p>' +
          '</div>' +
          '<div class="hud">' +
            '<div class="pill hot"><span class="lbl">코인</span><span class="val" id="ft-coins">0</span></div>' +
            '<div class="pill"><span class="lbl">🏆 우승</span><span class="val" id="ft-trophy">0회</span></div>' +
            '<div class="pill"><span class="lbl">단계</span><span class="val" id="ft-stage">로비</span></div>' +
          '</div>' +
        '</div>' +
        '<div class="ft-root">' +
          /* 로비 */
          '<div class="ft-view ft-lobby" id="ft-lobby">' +
            '<div class="ft-lobby-title">💣 동구 포트리스</div>' +
            '<p class="ft-lobby-sub">바람을 읽고 포물선을 그려 적 탱크를 격파하세요! 지형이 뚫리면 탱크가 아래로 떨어져 <b>번지</b> — 눈 달린 귀여운 궤도 탱크 6종을 내 마음대로 조종합니다.</p>' +
            '<div class="ft-lobby-grid">' +
              '<button type="button" class="ft-bigbtn tour" id="ft-btn-tour">🏆 토너먼트 도전<small>1라운드 1:1 → 2라운드 2:2 → 준결승 3:3 → 결승 4:4 우승 트로피!</small></button>' +
              '<div class="ft-free-wrap">' +
                '<button type="button" class="ft-bigbtn free" id="ft-btn-free">🎯 자유 대전<small>1:1 · 2:2 · 3:3 · 4:4 원하는 대로!</small></button>' +
                '<div class="ft-free-sizes" id="ft-free-sizes" hidden>' +
                  '<button type="button" class="ft-sizebtn" data-size="1">1:1<small>1대</small></button>' +
                  '<button type="button" class="ft-sizebtn" data-size="2">2:2<small>2대</small></button>' +
                  '<button type="button" class="ft-sizebtn" data-size="3">3:3<small>3대</small></button>' +
                  '<button type="button" class="ft-sizebtn" data-size="4">4:4<small>4대</small></button>' +
                '</div>' +
              '</div>' +
              '<button type="button" class="ft-bigbtn shop" id="ft-btn-shop">🔧 업그레이드 창고<small>코인으로 공격력 · 폭발 · 장갑 · 이동 · 특수탄 강화!</small></button>' +
            '</div>' +
            '<div class="ft-roster" id="ft-roster"></div>' +
            '<p class="ft-lobby-diffnote">🤖 AI 난이도: <b id="ft-lobby-diff">🎯 중급</b><small>팀 설정 화면에서 초급 · 중급 · 고급 선택</small></p>' +
            '<p class="ft-lobby-note"><b>조작:</b> 내 차례 탱크는 <b>←→</b> 이동 · <b>↑↓</b> 포각 · <b>1~6</b> 무기 선택 · <b>Space</b> 길게 눌러 파워를 모았다가 놓으면 발사! 턴마다 바람이 바뀌고, 포탄에 맞은 지형은 둥글게 파여 탱크가 바닥 아래로 떨어지면(<b>번지</b>) 즉시 탈락합니다.</p>' +
          '</div>' +
          /* 팀 설정 */
          '<div class="ft-view ft-setup" id="ft-setup" hidden>' +
            '<div class="ft-setup-head"><h2 id="ft-setup-title"></h2><p id="ft-setup-sub"></p></div>' +
            '<div class="ft-slots" id="ft-slots"></div>' +
            '<div class="ft-diff" id="ft-diff"></div>' +
            '<div class="ft-aiteam" id="ft-aiteam"></div>' +
            '<div class="ft-setup-btns">' +
              '<button type="button" class="btn" id="ft-btn-auto">🎲 자동 편성</button>' +
              '<button type="button" class="btn primary" id="ft-btn-start">⚔️ 전투 시작!</button>' +
              '<button type="button" class="btn" id="ft-btn-setup-back">← 로비로</button>' +
            '</div>' +
          '</div>' +
          /* 업그레이드 창고 */
          '<div class="ft-view ft-shop" id="ft-shop" hidden>' +
            '<div class="ft-shop-head"><h2>🔧 업그레이드 창고</h2><span class="ft-shop-coins" id="ft-shop-coins">🪙 0 코인</span></div>' +
            '<div class="ft-up-list" id="ft-up-list"></div>' +
            '<button type="button" class="btn ft-shop-back" id="ft-btn-shop-back">← 로비로</button>' +
          '</div>' +
          /* 전투 — 게임 화면(캔버스) 위에 상단/하단 HUD 오버레이를 얹은 1단 와이드 레이아웃 */
          '<div class="ft-view ft-battle" id="ft-battle" hidden>' +
            '<div class="ft-stage-wrap" id="ft-stage-wrap">' +
              '<div class="ft-canvas-box" id="ft-canvas-box">' +
                '<canvas class="ft-canvas" id="ft-canvas" width="1200" height="640" aria-label="동구 포트리스 전장"></canvas>' +
                /* 상단 HUD: 좌상단 차례·체력·무기 선택 / 중앙 바람 / 우상단 팀 체력 */
                '<div class="ft-hud-top">' +
                  '<div class="ft-hud-tl">' +
                    '<div class="ft-turn-badge" id="ft-turn-badge">' +
                      '<span class="ft-turn-ico" id="ft-turn-ico"></span>' +
                      '<div class="ft-turn-txt">' +
                        '<b id="ft-turn-name">내 차례</b>' +
                        '<span class="ft-turn-sub" id="ft-turn-sub"></span>' +
                        '<div class="ft-turn-hp"><i id="ft-turn-hp-fill"></i></div>' +
                      '</div>' +
                    '</div>' +
                    '<div class="ft-weapons" id="ft-weapons" role="group" aria-label="무기 선택 (1~6)"></div>' +
                  '</div>' +
                  '<div class="ft-hud-tc">' +
                    '<div class="ft-wind w-calm" id="ft-wind"><span>바람</span><b id="ft-wind-val"><em class="calm">무풍</em></b><div class="ft-wind-bar"><i id="ft-wind-fill"></i></div></div>' +
                  '</div>' +
                  '<div class="ft-hud-tr">' +
                    '<div class="ft-hp" id="ft-hp"></div>' +
                  '</div>' +
                '</div>' +
              '</div>' +
              /* 하단 HUD: 이동/각도/파워 게이지(이전 샷 마커)/발사/턴 넘기기 */
              '<div class="ft-hud-bot">' +
                '<p class="ft-status" id="ft-status"></p>' +
                '<div class="ft-botbar">' +
                  '<div class="ft-movegrp">' +
                    '<div class="ft-fuel"><span>이동</span><div class="ft-gbar fuel"><i id="ft-fuel-fill"></i></div></div>' +
                    '<div class="ft-btnrow">' +
                      '<button type="button" class="ft-padbtn" id="ft-btn-left" aria-label="왼쪽 이동">◀</button>' +
                      '<button type="button" class="ft-padbtn" id="ft-btn-right" aria-label="오른쪽 이동">▶</button>' +
                    '</div>' +
                  '</div>' +
                  '<div class="ft-anglegrp">' +
                    '<div class="ft-angleval"><span>포각</span><b id="ft-angle-val">55°</b></div>' +
                    '<div class="ft-btnrow">' +
                      '<button type="button" class="ft-padbtn" id="ft-btn-down" aria-label="각도 낮추기">▼</button>' +
                      '<button type="button" class="ft-padbtn" id="ft-btn-up" aria-label="각도 높이기">▲</button>' +
                    '</div>' +
                  '</div>' +
                  '<div class="ft-powergrp">' +
                    '<div class="ft-powerlbl"><span>파워</span><small id="ft-prev-lbl"></small><b id="ft-power-val">0%</b></div>' +
                    '<div class="ft-powerbar"><i id="ft-power-fill"></i><em class="ft-powmark" id="ft-pow-mark" title="이전 샷 파워"></em></div>' +
                  '</div>' +
                  '<button type="button" class="ft-fire" id="ft-btn-fire">💥 발사<small>길게 눌러 파워</small></button>' +
                  '<button type="button" class="ft-skip" id="ft-btn-skip">턴<br>넘기기</button>' +
                '</div>' +
              '</div>' +
              '<div class="ft-result result-overlay" id="ft-result">' +
                '<div class="ft-result-card">' +
                  '<h3 id="ft-res-title">승리!</h3>' +
                  '<p id="ft-res-sub"></p>' +
                  '<div class="big" id="ft-res-coins">+0 코인</div>' +
                  '<div class="ov-actions" id="ft-res-actions"></div>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    var $ = function (id) { return root.querySelector('#' + id); };
    var canvas = $('ft-canvas');
    var ctx = canvas.getContext('2d');
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    var padBtns = { left: $('ft-btn-left'), right: $('ft-btn-right'), up: $('ft-btn-up'), down: $('ft-btn-down') };

    G.ui = {
      root: root, canvas: canvas, ctx: ctx, dpr: dpr,
      coins: $('ft-coins'), trophy: $('ft-trophy'), stage: $('ft-stage'),
      lobby: $('ft-lobby'), setup: $('ft-setup'), shop: $('ft-shop'), battle: $('ft-battle'),
      tourBtn: $('ft-btn-tour'), freeBtn: $('ft-btn-free'), freeSizes: $('ft-free-sizes'), shopBtn: $('ft-btn-shop'),
      roster: $('ft-roster'),
      setupTitle: $('ft-setup-title'), setupSub: $('ft-setup-sub'), slots: $('ft-slots'), diff: $('ft-diff'), aiteam: $('ft-aiteam'), lobbyDiff: $('ft-lobby-diff'),
      autoBtn: $('ft-btn-auto'), startBtn: $('ft-btn-start'), setupBack: $('ft-btn-setup-back'),
      shopCoins: $('ft-shop-coins'), upList: $('ft-up-list'), shopBack: $('ft-btn-shop-back'),
      result: $('ft-result'), resTitle: $('ft-res-title'), resSub: $('ft-res-sub'), resCoins: $('ft-res-coins'), resActions: $('ft-res-actions'),
      turnBadge: $('ft-turn-badge'), turnIco: $('ft-turn-ico'), turnName: $('ft-turn-name'), turnSub: $('ft-turn-sub'), turnHpFill: $('ft-turn-hp-fill'),
      wind: $('ft-wind'), windVal: $('ft-wind-val'), windFill: $('ft-wind-fill'), prevLbl: $('ft-prev-lbl'), powMark: $('ft-pow-mark'),
      hp: $('ft-hp'), weapons: $('ft-weapons'),
      powerFill: $('ft-power-fill'), powerVal: $('ft-power-val'), fuelFill: $('ft-fuel-fill'), angleVal: $('ft-angle-val'),
      fireBtn: $('ft-btn-fire'), skipBtn: $('ft-btn-skip'), status: $('ft-status'), padBtns: padBtns
    };
    var u = G.ui;

    /* 이벤트 */
    u.tourBtn.addEventListener('click', function () {
      SND.play('click');
      if (G.tour.active) openSetup('tour', G.tour.round, TOUR_ROUNDS[G.tour.round].size);
      else openSetup('tour', 0, TOUR_ROUNDS[0].size);
    });
    u.freeBtn.addEventListener('click', function () {
      SND.play('click');
      u.freeSizes.hidden = !u.freeSizes.hidden;
    });
    u.freeSizes.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-size]') : null;
      if (!b) return;
      SND.play('click');
      openSetup('free', 0, Number(b.getAttribute('data-size')) || 1);
    });
    u.shopBtn.addEventListener('click', function () { SND.play('click'); showView('shop'); });
    u.setupBack.addEventListener('click', function () { SND.play('click'); clearKeys(); showView('lobby'); });
    u.shopBack.addEventListener('click', function () { SND.play('click'); showView('lobby'); });
    u.autoBtn.addEventListener('click', function () {
      SND.play('click');
      var s = G.setup; if (!s) return;
      var pool = TANK_ORDER.slice();
      for (var i = pool.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp; }
      for (var k = 0; k < s.size; k++) s.types[k] = pool[k % pool.length];
      s.aiTypes = randomAiTeam(s.size);
      renderSetup();
    });
    u.startBtn.addEventListener('click', function () {
      SND.play('click');
      var s = G.setup; if (!s) return;
      startBattle({ mode: s.mode, round: s.round, size: s.size, playerTypes: s.types.slice(), aiTypes: s.aiTypes.slice() });
    });
    u.slots.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
      if (!b) return;
      var i = Number(b.getAttribute('data-i'));
      var s = G.setup; if (!s || !(i >= 0) || i >= s.size) return;
      var cur = TANK_ORDER.indexOf(s.types[i]);
      var dir = b.getAttribute('data-act') === 'next' ? 1 : -1;
      s.types[i] = TANK_ORDER[(cur + dir + TANK_ORDER.length) % TANK_ORDER.length];
      SND.play('click');
      renderSetup();
    });
    if (u.diff) u.diff.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-diff]') : null;
      if (!b) return;
      var k = b.getAttribute('data-diff');
      var s = G.setup; if (!s || !AI_DIFFS[k]) return;
      s.diff = k; G.aiDiff = k; writeDiff();
      SND.play('click');
      renderSetup();
    });
    u.upList.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-buy]') : null;
      if (!b) return;
      var key = b.getAttribute('data-buy');
      var up = null;
      for (var i = 0; i < UPGRADES.length; i++) if (UPGRADES[i].key === key) up = UPGRADES[i];
      if (!up) return;
      var lv = G.up[key] || 0;
      if (lv >= UP_MAX) return;
      var cost = UP_COSTS[lv];
      if (G.save.coins < cost) { SND.play('wrong'); return; }
      G.save.coins -= cost;
      G.up[key] = lv + 1;
      writeUp(); writeSave();
      SND.play('upgrade');
      refreshCoins(); renderShop();
    });
    u.resActions.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
      if (!b) return;
      var act = b.getAttribute('data-act');
      var info = G.resultInfo || {};
      SND.play('click');
      hideResult(); clearKeys();
      if (act === 'next') {
        var nr = Math.min(3, (info.round || 0) + 1);
        openSetup('tour', nr, TOUR_ROUNDS[nr].size);
      } else if (act === 'retry') {
        if (info.mode === 'tour') openSetup('tour', info.round || 0, info.size || 1);
        else {
          var ls = G.lastSetup || { size: 1, playerTypes: ['cannon'] };
          startBattle({ mode: 'free', round: 0, size: ls.size, playerTypes: ls.playerTypes.slice(), aiTypes: randomAiTeam(ls.size), diff: ls.diff || G.aiDiff });
        }
      } else {
        showView('lobby');
      }
    });

    u.weapons.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-w]') : null;
      if (b) selectWeapon(b.getAttribute('data-w'));
    });
    u.fireBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); startCharge(); });
    u.fireBtn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    u.skipBtn.addEventListener('click', function () { endPlayerTurn(); });

    function bindHold(btn, key, isAngle) {
      if (!btn) return;
      btn.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        if (G.battlePhase !== 'aim' || !G.current || G.current.team !== 0) return;
        G.keys[key] = true;
        btn.classList.add('down');
        if (isAngle && G.current) {
          if (key === 'up') G.current.angle = Math.min(175, G.current.angle + 2);
          else G.current.angle = Math.max(5, G.current.angle - 2);
        }
      });
      var end = function () { G.keys[key] = false; btn.classList.remove('down'); };
      btn.addEventListener('pointerup', end);
      btn.addEventListener('pointercancel', end);
      btn.addEventListener('pointerleave', end);
      btn.addEventListener('lostpointercapture', end);
    }
    bindHold(padBtns.left, 'left', false);
    bindHold(padBtns.right, 'right', false);
    bindHold(padBtns.up, 'up', true);
    bindHold(padBtns.down, 'down', true);

    G.onKeyDown = handleKeyDown;
    G.onKeyUp = handleKeyUp;
    G.onPointerUp = handlePointerUp;
    G.onBlur = handleBlur;
    window.addEventListener('keydown', G.onKeyDown);
    window.addEventListener('keyup', G.onKeyUp);
    window.addEventListener('pointerup', G.onPointerUp);
    window.addEventListener('pointercancel', G.onPointerUp);
    window.addEventListener('blur', G.onBlur);

    // 초기 화면
    G.view = 'lobby';
    showView('lobby');

    // 루프
    G.lastTs = 0;
    G.rafId = requestAnimationFrame(loop);

    return { destroy: destroy };
  }

  function loop(ts) {
    if (G.destroyed) return;
    G.rafId = requestAnimationFrame(loop);
    var dt = 0;
    if (G.lastTs) dt = Math.min(0.05, (ts - G.lastTs) / 1000);
    G.lastTs = ts;
    if (!(dt > 0)) dt = 0;
    if (G.view === 'battle') {
      update(dt);
      render();
    }
  }

  function destroy() {
    G.destroyed = true;
    if (G.rafId) { try { cancelAnimationFrame(G.rafId); } catch (e) {} G.rafId = 0; }
    if (G.onKeyDown) window.removeEventListener('keydown', G.onKeyDown);
    if (G.onKeyUp) window.removeEventListener('keyup', G.onKeyUp);
    if (G.onPointerUp) {
      window.removeEventListener('pointerup', G.onPointerUp);
      window.removeEventListener('pointercancel', G.onPointerUp);
    }
    if (G.onBlur) window.removeEventListener('blur', G.onBlur);
    G.onKeyDown = G.onKeyUp = G.onPointerUp = G.onBlur = null;
    G.tanks = []; G.order = []; G.current = null;
    G.projectiles = []; G.explosions = []; G.particles = []; G.floats = [];
    G.ui = null;
  }

  /* ── 테스트 훅 ────────────────────────────────────── */
  window.__FS__ = {
    G: G,
    state: function () {
      return {
        view: G.view, phase: G.battlePhase, mode: G.mode, round: G.round, size: G.size, mapKey: G.mapKey, diff: G.diff, aiDiff: G.aiDiff,
        wind: G.wind, turnTeam: G.current ? G.current.team : -1, turnIdx: G.current ? G.current.idx : -1,
        turnType: G.current ? G.current.type : '', angle: G.current ? G.current.angle : 0,
        charge: G.charge, charging: G.charging, weapon: G.selectedWeapon, lastPower: G.lastPower,
        coins: G.save ? G.save.coins : 0, trophies: G.save ? G.save.trophies : 0,
        tour: G.tour ? { active: G.tour.active, round: G.tour.round } : null,
        up: G.up ? Object.assign({}, G.up) : null,
        items: G.items ? Object.assign({}, G.items[0]) : null,
        tanks: G.tanks.map(function (t) {
          return { id: t.id, team: t.team, idx: t.idx, type: t.type, x: Math.round(t.x), y: Math.round(t.y), hp: t.hp, maxHp: t.maxHp, alive: t.alive, falling: t.falling, angle: t.angle, fuel: t.fuel, special: t.ammo.special };
        }),
        projectiles: G.projectiles.length,
        order: G.order.map(function (t) { return t.id; }),
        result: G.resultInfo ? Object.assign({}, G.resultInfo) : null,
        setup: G.setup ? { mode: G.setup.mode, round: G.setup.round, size: G.setup.size, diff: G.setup.diff, types: G.setup.types.slice(), aiTypes: G.setup.aiTypes.slice() } : null
      };
    },
    setDiff: function (k) {
      if (!AI_DIFFS[k]) return false;
      G.aiDiff = k;
      if (G.setup) G.setup.diff = k;
      writeDiff();
      if (G.view === 'lobby') renderLobby();
      if (G.view === 'setup') renderSetup();
      if (G.view === 'battle') { G.diff = k; updateTurnUI(); updateStatus(); updateStagePill(); }
      return true;
    },
    addCoins: function (n) { G.save.coins += n; writeSave(); refreshCoins(); },
    setCoins: function (n) { G.save.coins = Math.max(0, n); writeSave(); refreshCoins(); },
    openSetup: openSetup,
    startBattle: startBattle,
    selectWeapon: selectWeapon,
    startCharge: startCharge,
    releaseCharge: releaseCharge,
    setAngle: function (a) { if (G.current) G.current.angle = a; },
    setCharge: function (p) { G.charge = p; },
    setWind: function (w) { G.wind = w; updateTurnUI(); },
    damage: function (id, dmg) {
      for (var i = 0; i < G.tanks.length; i++) if (G.tanks[i].id === id) { damageTank(G.tanks[i], dmg, G.tanks[i].x, G.tanks[i].y); return true; }
      return false;
    },
    kill: function (id) {
      for (var i = 0; i < G.tanks.length; i++) if (G.tanks[i].id === id) { eliminateTank(G.tanks[i], '격파!'); return true; }
      return false;
    },
    carve: function (x, y, r) { return carveCircle(x, y, r); },
    solid: function (x, y) { return solidAtPoint(x, y); },
    ground: function (x) { return topSolidAt(Math.round(x)); },
    maskCount: function () { var n = 0; for (var i = 0; i < G.mask.length; i++) if (G.mask[i]) n++; return n; },
    tick: function (dt) { update(dt || 0.016); render(); },
    sync: function () { refreshWeapons(); refreshHp(); updateTurnUI(); updateStatus(); syncBattleUI(); },
    skipTurn: endPlayerTurn,
    endRound: endRound,
    showView: showView
  };

  Arcade.register({
    id: 'fortress',
    title: '동구 포트리스',
    emoji: '💣',
    theme: 'fortress',
    tags: ['포격', '전략', '토너먼트'],
    desc: '눈 달린 궤도 장갑 탱크 6종으로 펼치는 포물선 포격 대전! 1:1~4:4 대전에서 내 탱크 1~4대를 직접 조종하고, 바람을 읽어 발사해 지형을 파고 번지 KO를 노리세요. 코인으로 포탄·폭발·장갑·이동·특수탄을 업그레이드하고 1:1→2:2→3:3→4:4 토너먼트 우승 트로피에 도전!',
    bestKey: BEST_KEY,
    formatBest: function (v) {
      if (v === null || v === undefined || !v) return '-';
      return '우승 ' + v + '회';
    },
    controls: '←→ 이동 · ↑↓ 각도 · 1~6 무기 선택 · Space 길게 눌러 파워 발사 · Enter 턴 넘기기 · Esc 일시정지',
    mount: function (root) {
      return mount(root);
    }
  });
})();
