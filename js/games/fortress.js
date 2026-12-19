/* 동구 아케이드 — 게임 30: 💣 동구 포트리스 (눈 달린 둥글 탱크 6종 · 1:1~4:4 · 토너먼트 · 무기 업그레이드) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };

  /* ── 상수 ─────────────────────────────────────────── */
  var W = 960, H = 540, CELL = 2, GW = 480, GH = 270;
  var GRAVITY = 520;
  var WIND_ACC = 11;
  var CHARGE_RATE = 92;
  var BASE_MOVE = 86;
  var BASE_ANGLE_SPEED = 52;

  var BEST_KEY = 'fortress_trophy';
  var UP_KEY = 'fortress_up';
  var SAVE_KEY = 'fortress_save';
  var TOUR_KEY = 'fortress_tour';

  /* ── 탱크 6종 ─────────────────────────────────────── */
  var TANK_ORDER = ['cannon', 'missile', 'multi', 'laser', 'super', 'rock'];
  var TANK_TYPES = {
    cannon: {
      name: '캐논', role: '밸런스', desc: '균형 잡힌 올라운더 포탄', hp: 105, r: 24,
      color: '#58c24a', dark: '#2c7a2a', light: '#a5e88f', accent: '#ffe27a',
      basic: { name: '일반탄', dmg: 28, blast: 46, speed: 1, gscale: 1, kind: 'normal' },
      special: { name: '강화특수탄', dmg: 46, blast: 66, speed: 1.02, gscale: 1, kind: 'heavy' }
    },
    missile: {
      name: '미사일', role: '유도', desc: '적을 스스로 쫓아가는 유도탄', hp: 94, r: 23,
      color: '#3ea6f5', dark: '#1c5fa8', light: '#a8dcff', accent: '#ff7043',
      basic: { name: '미니미사일', dmg: 22, blast: 34, speed: 1.06, gscale: 0.95, homing: 1.6, kind: 'missile' },
      special: { name: '유도미사일', dmg: 40, blast: 56, speed: 1.1, gscale: 0.95, homing: 3.4, kind: 'missile' }
    },
    multi: {
      name: '멀티', role: '확산', desc: '3연발 확산탄으로 범위 공격', hp: 98, r: 23,
      color: '#ffa53b', dark: '#b8600a', light: '#ffd9a0', accent: '#fff1c2',
      basic: { name: '소형탄', dmg: 18, blast: 28, speed: 1.04, gscale: 1, kind: 'pellet' },
      special: { name: '3연발 확산탄', dmg: 17, blast: 32, speed: 1.02, gscale: 1, multi: 3, spread: 9, kind: 'pellet' }
    },
    laser: {
      name: '레이저', role: '관통', desc: '빠르고 지형을 잘 파는 광선', hp: 90, r: 23,
      color: '#a867e8', dark: '#5b2d94', light: '#e0c4ff', accent: '#7df3ff',
      basic: { name: '고속 레이저', dmg: 20, blast: 26, speed: 1.5, gscale: 0.45, kind: 'laser' },
      special: { name: '관통 레이저', dmg: 34, blast: 34, speed: 2.1, gscale: 0.2, pierce: true, kind: 'laser' }
    },
    super: {
      name: '슈퍼', role: '폭발', desc: '강력한 폭발로 지형을 쓸어버림', hp: 114, r: 26,
      color: '#ef5350', dark: '#9e2424', light: '#ffb3ad', accent: '#ffd166',
      basic: { name: '중포탄', dmg: 34, blast: 58, speed: 0.95, gscale: 1.05, kind: 'heavy' },
      special: { name: '메가밤', dmg: 54, blast: 102, speed: 0.92, gscale: 1.05, kind: 'heavy' }
    },
    rock: {
      name: '메가록', role: '고각', desc: '고각 포격! 거대 바위를 떨군다', hp: 120, r: 26,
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
      zones: { left: [84, 306], right: [654, 876] }
    },
    bridge: {
      name: '무너지는 다리', sky: ['#ffb36b', '#ffedd0'], sun: '#fff2b8', far: '#c99a8a', cloud: '#fff4e4',
      pal: { grass: '#c7a14a', grassHi: '#e9cc79', soil: '#a06a3a', dirt: '#7e5029', deep: '#553218' },
      zones: { left: [64, 280], right: [680, 896] }
    },
    islands: {
      name: '하늘 섬', sky: ['#4aa8f0', '#c8ecff'], sun: '#fff7c2', far: '#a9d4f2', cloud: '#ffffff', sea: true,
      pal: { grass: '#79d16b', grassHi: '#b8ef8f', soil: '#94703f', dirt: '#74542f', deep: '#4e3720' },
      zones: { left: [78, 338], right: [622, 882] }
    },
    valley: {
      name: '메아리 계곡', sky: ['#8fd8d0', '#eafcf4'], sun: '#fff6c9', far: '#7dc4ac', cloud: '#ffffff',
      pal: { grass: '#6ecf7a', grassHi: '#acf08f', soil: '#8f6238', dirt: '#6e4926', deep: '#4b3019' },
      zones: { left: [64, 238], right: [722, 896] }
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
      /* ── 전투 화면 ── */
      '.ft-battle{display:flex;flex-direction:column;gap:10px;width:100%}',
      '.ft-battle[hidden]{display:none!important}',
      '.ft-stage-wrap{position:relative;width:100%;max-width:960px;margin:0 auto;aspect-ratio:960/540;border-radius:16px;overflow:hidden;border:4px solid #0c1240;background:#0a2a66;box-shadow:0 0 0 2px rgba(140,170,255,.35),0 14px 30px rgba(0,0,0,.5);touch-action:none}',
      '.ft-canvas{width:100%;height:100%;display:block;touch-action:none;cursor:crosshair}',
      '.ft-result{position:absolute;inset:0;z-index:6;display:none;align-items:center;justify-content:center;padding:12px;border-radius:12px}',
      '.ft-result.show{display:flex;animation:fadeIn .18s ease}',
      '.ft-result-card{width:min(100%,400px);text-align:center;padding:4px 6px}',
      '.ft-result-card h3{margin:0 0 4px;font-size:clamp(24px,4.6vw,32px);font-weight:900;letter-spacing:-.02em}',
      '.ft-result-card p{margin:0 0 6px;font-size:13px;line-height:1.5;word-break:keep-all}',
      '.ft-result-card .big{font-size:clamp(22px,4vw,30px);margin-bottom:10px}',
      '.ft-result-card .ov-actions{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}',
      '.ft-result-card .btn{min-height:46px;font-size:14px;font-weight:900;border-radius:12px;padding:8px 14px}',
      /* ── 우측 패널 ── */
      '.ft-panel{width:100%;max-width:960px;margin:0 auto;display:flex;flex-direction:column;gap:7px;background:rgba(9,15,45,.62);border:2px solid rgba(140,170,255,.32);border-radius:14px;padding:9px 10px;box-shadow:inset 0 1px 0 rgba(160,200,255,.16)}',
      '.ft-turnrow{display:flex;align-items:center;gap:8px}',
      '.ft-turn-ico{width:38px;height:38px;flex:0 0 auto;border-radius:50%;background:rgba(255,255,255,.12);display:flex;align-items:center;justify-content:center;overflow:hidden}',
      '.ft-turn-ico svg{width:34px;height:34px}',
      '.ft-turn-txt{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;line-height:1.2}',
      '.ft-turn-txt b{font-size:14.5px;font-weight:900;color:#fff}',
      '.ft-turn-txt b.me{color:#7dffa1}',
      '.ft-turn-txt b.ai{color:#ff9c9c}',
      '.ft-turn-txt small{font-size:11px;color:#b9c8f2;font-weight:700}',
      '.ft-wind{flex:0 0 auto;display:flex;flex-direction:column;align-items:center;line-height:1.15;padding:3px 9px;border-radius:10px;background:rgba(125,243,255,.12);border:1.5px solid rgba(125,243,255,.4);min-width:64px}',
      '.ft-wind span{font-size:9px;font-weight:800;color:#9fe9ff;letter-spacing:.06em}',
      '.ft-wind b{font-size:14px;font-weight:900;color:#e9fbff;white-space:nowrap}',
      '.ft-hp{display:grid;grid-template-columns:1fr 1fr;gap:5px}',
      '.ft-hpteam{display:flex;flex-direction:column;gap:3px}',
      '.ft-hpchip{display:flex;align-items:center;gap:4px;font-size:10px;font-weight:800;color:#dbe4ff;background:rgba(255,255,255,.06);border-radius:7px;padding:2px 5px}',
      '.ft-hpchip.dead{opacity:.35;text-decoration:line-through}',
      '.ft-hpchip.cur{outline:1.5px solid #ffe27a}',
      '.ft-hpchip span.nm{flex:0 0 auto;max-width:48px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}',
      '.ft-hpbar{flex:1 1 auto;height:6px;border-radius:3px;background:rgba(0,0,0,.45);overflow:hidden}',
      '.ft-hpbar i{display:block;height:100%;border-radius:3px;transition:width .18s}',
      '.ft-hpchip.p .ft-hpbar i{background:linear-gradient(90deg,#34d399,#7dffa1)}',
      '.ft-hpchip.e .ft-hpbar i{background:linear-gradient(90deg,#f87171,#ffb3ad)}',
      '.ft-hpchip b{flex:0 0 auto;font-family:var(--mono);font-size:10px;font-weight:900}',
      '.ft-weapons{display:grid;grid-template-columns:repeat(2,1fr);gap:5px}',
      '.ft-wbtn{display:flex;align-items:center;gap:5px;min-height:40px;padding:4px 7px;border-radius:10px;border:2px solid #10174d;background:linear-gradient(180deg,#ffffff,#dce7ff);color:#16224a;font-weight:800;font-size:11.5px;cursor:pointer;box-shadow:0 3px 0 rgba(6,12,40,.6);text-align:left;font-family:inherit;line-height:1.15;overflow:hidden}',
      '.ft-wbtn .num{flex:0 0 auto;width:19px;height:19px;border-radius:50%;background:#1c2258;color:#ffe27a;font-size:10.5px;font-weight:900;display:flex;align-items:center;justify-content:center}',
      '.ft-wbtn .wn{flex:1 1 auto;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.ft-wbtn .wc{flex:0 0 auto;font-family:var(--mono);font-size:11px;font-weight:900;color:#b0430c}',
      '.ft-wbtn.sel{background:linear-gradient(180deg,#fff3b0 0%,#ffc83d 55%,#ff9f1c 100%);border-color:#fff0c0;color:#2a1502;box-shadow:0 3px 0 #8a4a00}',
      '.ft-wbtn.sel .num{background:#7a2e00;color:#fff3b0}',
      '.ft-wbtn:disabled,.ft-wbtn.off{opacity:.4;filter:grayscale(.6);cursor:default}',
      '.ft-wbtn:active:not(:disabled):not(.off){transform:translateY(2px);box-shadow:0 1px 0 rgba(6,12,40,.6)}',
      '.ft-gauges{display:flex;flex-direction:column;gap:4px}',
      '.ft-grow{display:flex;align-items:center;gap:6px;font-size:11px;font-weight:800;color:#cfdcff}',
      '.ft-grow>span{flex:0 0 28px}',
      '.ft-gbar{flex:1 1 auto;height:10px;border-radius:6px;background:rgba(0,0,0,.5);border:1.5px solid rgba(160,190,255,.3);overflow:hidden}',
      '.ft-gbar i{display:block;height:100%;width:0%;border-radius:5px;background:linear-gradient(90deg,#4ade80,#fde047 60%,#ff5c5c);transition:width .05s linear}',
      '.ft-gbar.fuel i{background:linear-gradient(90deg,#38bdf8,#a5f3fc)}',
      '.ft-grow b{flex:0 0 54px;text-align:right;font-family:var(--mono);font-size:11.5px;color:#fff}',
      '.ft-pads{display:grid;grid-template-columns:1fr 1fr 1.25fr 1fr;gap:5px;align-items:stretch}',
      '.ft-padgrp{display:flex;flex-direction:column;gap:3px}',
      '.ft-padlbl{font-size:9px;font-weight:800;color:#9fb3e6;text-align:center;letter-spacing:.03em}',
      '.ft-padrow{display:flex;gap:4px}',
      '.ft-padbtn{flex:1 1 0;min-height:44px;border-radius:11px;border:2px solid #10174d;background:linear-gradient(180deg,#ffffff,#d8e6ff);color:#16224a;font-weight:900;font-size:17px;cursor:pointer;box-shadow:0 4px 0 rgba(6,12,40,.65);touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;font-family:inherit}',
      '.ft-padbtn.down{transform:translateY(3px);box-shadow:0 1px 0 rgba(6,12,40,.65);background:linear-gradient(180deg,#ffe88f,#ffc83d)}',
      '.ft-fire{border-radius:12px;border:2.5px solid #5a1200;background:linear-gradient(180deg,#ffd0a0 0%,#ff7b3a 48%,#e23a1e 100%);color:#fff;font-weight:900;font-size:15px;line-height:1.1;cursor:pointer;box-shadow:0 5px 0 #7a1c00;touch-action:none;user-select:none;-webkit-user-select:none;font-family:inherit;padding:4px 6px;text-shadow:0 1px 0 rgba(90,10,0,.6)}',
      '.ft-fire small{display:block;font-size:9.5px;font-weight:800;opacity:.92}',
      '.ft-fire.down{transform:translateY(3px);box-shadow:0 2px 0 #7a1c00;filter:brightness(1.1)}',
      '.ft-fire:disabled{opacity:.45;filter:grayscale(.5);cursor:default}',
      '.ft-skip{border-radius:12px;border:2px solid #10174d;background:linear-gradient(180deg,#ffffff,#d8e6ff);color:#16224a;font-weight:900;font-size:12px;cursor:pointer;box-shadow:0 4px 0 rgba(6,12,40,.65);touch-action:none;font-family:inherit;padding:4px;line-height:1.2}',
      '.ft-skip:active{transform:translateY(2px);box-shadow:0 2px 0 rgba(6,12,40,.65)}',
      '.ft-status{margin:0;font-size:11.5px;font-weight:800;color:#ffe27a;line-height:1.45;word-break:keep-all}',
      '.ft-keyhint{margin:0;font-size:10.5px;color:#b9c8f2;line-height:1.55}',
      '.ft-keyhint kbd{background:#eef1ff;border:1.5px solid #8f9dff;border-bottom-width:2.5px;color:#1c2258;border-radius:4px;padding:0 4px;font-family:var(--mono);font-size:9.5px;font-weight:800}',
      /* ── 모바일 ── */
      '@media (max-width:680px){',
      '  .ft-lobby,.ft-setup,.ft-shop{padding:11px 10px 12px;border-radius:15px}',
      '  .ft-lobby-grid{gap:7px}',
      '  .ft-bigbtn{padding:10px 12px;font-size:15px}',
      '  .ft-roster{grid-template-columns:repeat(3,1fr)}',
      '  .ft-roster-item{flex-direction:row;justify-content:flex-start;text-align:left;padding:4px 6px;gap:5px}',
      '  .ft-roster-item svg{width:30px;flex:0 0 auto}',
      '  .ft-roster-item small{display:none}',
      '  .ft-roster-item b{text-align:left;font-size:12px}',
      '  .ft-roster-item>div{text-align:left}',
      '  .ft-panel{padding:8px 8px;gap:6px;border-radius:12px}',
      '  .ft-weapons{grid-template-columns:repeat(2,1fr);gap:4px}',
      '  .ft-wbtn{min-height:38px;padding:3px 6px;font-size:11px}',
      '  .ft-pads{grid-template-columns:1fr 1fr;grid-template-rows:auto auto;gap:6px}',
      '  .ft-padbtn{min-height:48px;font-size:18px}',
      '  .ft-fire{min-height:52px;font-size:15px}',
      '  .ft-skip{min-height:52px;font-size:14px}',
      '  .ft-keyhint{display:none}',
      '  .ft-hp{font-size:9px}',
      '  .ft-hpchip{font-size:9px;padding:1px 4px}',
      '  body.in-game #game-view:has(.ft-root) .hud .pill{padding:3px 7px}',
      '  body.in-game #game-view:has(.ft-root) .hud .pill .val{font-size:14px}',
      '}',
      /* ── 넓은 화면: 게임판 왼쪽 · 패널 오른쪽 2단 ── */
      '@media (min-width:860px){',
      '  body.in-game .ft-root{display:grid;grid-template-columns:minmax(0,1fr) clamp(260px,22vw,336px);grid-template-rows:auto auto;align-content:start;align-items:start;gap:9px 14px;width:100%;max-width:none;margin:0}',
      '  body.in-game .ft-battle{display:contents}',
      '  body.in-game .ft-lobby,body.in-game .ft-setup,body.in-game .ft-shop{grid-column:1 / span 2;grid-row:1}',
      '  body.in-game .ft-stage-wrap{grid-column:1;grid-row:1;max-width:min(100%,calc((100dvh - 290px) * 1.7778));margin:0 auto}',
      '  body.in-game .ft-panel{grid-column:2;grid-row:1;width:100%;max-width:none;margin:0;max-height:calc(100dvh - 190px);overflow-y:auto}',
      '  body.in-game .ft-root > #game-guide.one-line{grid-column:2;grid-row:2;max-width:none;width:100%;margin:0;padding:7px 10px;background:rgba(9,15,45,.55);border:1.5px dashed rgba(160,190,255,.42);border-radius:12px;box-shadow:none;color:#dbe4ff;font-size:11px;font-weight:800;line-height:1.5;justify-content:flex-start;text-align:left}',
      '  body.in-game .ft-root:not(:has(.ft-battle:not([hidden]))) > #game-guide.one-line{display:none}',
      '  .ft-lobby-grid{grid-template-columns:1fr 1fr;gap:8px}',
      '  .ft-lobby-grid .ft-bigbtn.tour{grid-column:1 / span 2}',
      '  .ft-lobby-grid .ft-free-wrap{display:flex;flex-direction:column;gap:7px}',
      '  .ft-weapons{grid-template-columns:repeat(2,1fr)}',
      '  .ft-keyhint{display:block}',
      '}',
      'body.game-zoomed .ft-root, #game-view:fullscreen .ft-root{display:grid;grid-template-columns:minmax(0,1fr) clamp(250px,22vw,340px);grid-template-rows:auto;gap:10px 14px;align-content:start;align-items:start;width:100%;max-width:none;margin:0}',
      'body.game-zoomed .ft-battle, #game-view:fullscreen .ft-battle{display:contents}',
      'body.game-zoomed .ft-lobby, body.game-zoomed .ft-setup, body.game-zoomed .ft-shop, #game-view:fullscreen .ft-lobby, #game-view:fullscreen .ft-setup, #game-view:fullscreen .ft-shop{grid-column:1 / span 2}',
      'body.game-zoomed .ft-stage-wrap, #game-view:fullscreen .ft-stage-wrap{grid-column:1;grid-row:1;max-width:min(100%,calc((100dvh - 190px) * 1.7778));margin:0 auto}',
      'body.game-zoomed .ft-panel, #game-view:fullscreen .ft-panel{grid-column:2;grid-row:1;max-height:calc(100dvh - 130px);overflow-y:auto;margin:0;width:100%;max-width:none}',
      'body.game-zoomed .ft-root > #game-guide.one-line, #game-view:fullscreen .ft-root > #game-guide.one-line{display:none}',
      '@keyframes ftPop{0%{transform:scale(.6);opacity:0}70%{transform:scale(1.08)}100%{transform:scale(1);opacity:1}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ── 미니 탱크 아이콘 SVG (로비·설정·HUD용) ─────────── */
  function tankIconSVG(type, opts) {
    var d = TANK_TYPES[type] || TANK_TYPES.cannon;
    var o = opts || {};
    var s = o.size || 44;
    var eyes = o.tired ? '<path d="M16 24 q3 -3 6 0 M26 24 q3 -3 6 0" stroke="#1b2238" stroke-width="2" fill="none" stroke-linecap="round"/>' : '<circle cx="18.5" cy="24" r="5.4" fill="#fff" stroke="#1b2238" stroke-width="1.4"/><circle cx="29.5" cy="24" r="5.4" fill="#fff" stroke="#1b2238" stroke-width="1.4"/><circle cx="19.6" cy="24.6" r="2.5" fill="#1b2238"/><circle cx="30.6" cy="24.6" r="2.5" fill="#1b2238"/><circle cx="18.8" cy="23.4" r=".9" fill="#fff"/><circle cx="29.8" cy="23.4" r=".9" fill="#fff"/>';
    var extra = '';
    if (type === 'cannon') extra = '<path d="M12 15 a12 12 0 0 1 24 0 z" fill="' + d.dark + '" stroke="#1b2238" stroke-width="1.6"/><rect x="21" y="8" width="6" height="4" rx="2" fill="' + d.accent + '"/>';
    else if (type === 'missile') extra = '<path d="M12 13 l5 -7 4 6 z" fill="' + d.accent + '" stroke="#1b2238" stroke-width="1.4"/>';
    else if (type === 'multi') extra = '<circle cx="12" cy="15" r="4" fill="' + d.light + '" stroke="#1b2238" stroke-width="1.4"/><circle cx="36" cy="15" r="4" fill="' + d.light + '" stroke="#1b2238" stroke-width="1.4"/>';
    else if (type === 'laser') extra = '<line x1="24" y1="12" x2="24" y2="4" stroke="#1b2238" stroke-width="2"/><circle cx="24" cy="4" r="3" fill="' + d.accent + '" stroke="#1b2238" stroke-width="1.2"/>';
    else if (type === 'super') extra = '<path d="M11 19 a13 13 0 0 1 26 0" fill="none" stroke="' + d.dark + '" stroke-width="4" stroke-linecap="round"/>';
    else if (type === 'rock') extra = '<circle cx="11" cy="20" r="4.5" fill="' + d.color + '" stroke="#1b2238" stroke-width="1.5"/><circle cx="37" cy="20" r="4.5" fill="' + d.color + '" stroke="#1b2238" stroke-width="1.5"/><circle cx="14" cy="32" r="4" fill="' + d.color + '" stroke="#1b2238" stroke-width="1.5"/><circle cx="34" cy="32" r="4" fill="' + d.color + '" stroke="#1b2238" stroke-width="1.5"/><path d="M14 15 q4 -4 8 -1" stroke="' + d.accent + '" stroke-width="3" fill="none" stroke-linecap="round"/>';
    var wheels = '';
    if (type === 'laser') wheels = '<ellipse cx="24" cy="38" rx="12" ry="3.5" fill="#7df3ff" opacity=".6"/>';
    else if (type === 'rock') wheels = '<ellipse cx="16" cy="38" rx="4.5" ry="3" fill="' + d.dark + '"/><ellipse cx="32" cy="38" rx="4.5" ry="3" fill="' + d.dark + '"/>';
    else if (type === 'multi') wheels = '<circle cx="14" cy="37.5" r="3.4" fill="#1b2238"/><circle cx="24" cy="38" r="3.4" fill="#1b2238"/><circle cx="34" cy="37.5" r="3.4" fill="#1b2238"/>';
    else wheels = '<circle cx="14" cy="37" r="4.2" fill="#1b2238"/><circle cx="34" cy="37" r="4.2" fill="#1b2238"/><circle cx="14" cy="37" r="1.6" fill="' + d.light + '"/><circle cx="34" cy="37" r="1.6" fill="' + d.light + '"/>';
    return '<svg viewBox="0 0 48 48" width="' + s + '" height="' + s + '" aria-hidden="true">' +
      '<rect x="30" y="14" width="14" height="7" rx="3.5" fill="' + d.dark + '" stroke="#1b2238" stroke-width="1.6" transform="rotate(-28 30 17)"/>' +
      wheels +
      '<circle cx="24" cy="24" r="14" fill="' + d.color + '" stroke="#1b2238" stroke-width="2.2"/>' +
      '<ellipse cx="19" cy="16" rx="5.5" ry="3.2" fill="#ffffff" opacity=".35"/>' +
      extra + eyes +
      '<path d="M20 32 q4 4.5 8 0" stroke="#1b2238" stroke-width="2" fill="none" stroke-linecap="round"/>' +
      '</svg>';
  }

  /* ── 게임 상태 ─────────────────────────────────────── */
  var G = {
    destroyed: true, rafId: 0, lastTs: 0, time: 0,
    view: 'lobby',
    save: null, up: null, tour: null,
    setup: null, lastSetup: null,
    mode: 'free', round: 0, size: 1, mapKey: 'hill', map: null,
    mask: null, terrainCanvas: null, terrainCtx: null,
    tanks: [], order: [], orderIdx: -1, current: null,
    battlePhase: 'none', wind: 0, charging: false, charge: 0, selectedWeapon: 'basic',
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
    if (key === 'bridge') {
      fillRange(mask, 0, 322, function (px) { return 356 + Math.sin(px * 0.02) * 12; });
      fillRange(mask, 638, W, function (px) { return 356 + Math.sin((px - 638) * 0.02 + 2) * 12; });
      // 무너질 수 있는 긴 다리
      fillRange(mask, 314, 646,
        function (px) { var u = (px - 314) / 332; return 440 + Math.sin(u * Math.PI) * 6; },
        function (px) { var u = (px - 314) / 332; return 454 + Math.sin(u * Math.PI) * 6; });
      // 양쪽 교각
      fillRange(mask, 330, 346, function () { return 450; });
      fillRange(mask, 614, 630, function () { return 450; });
    } else if (key === 'islands') {
      // 왼쪽 하늘 섬
      fillRange(mask, 36, 392,
        function (px) { var u = (px - 36) / 356; return 360 - 44 * Math.sin(u * Math.PI) + Math.sin(px * 0.035) * 5; },
        function (px) { var u = (px - 36) / 356; return 360 - 44 * Math.sin(u * Math.PI) + 58 + 34 * Math.sin(u * Math.PI) + Math.sin(px * 0.06) * 9; });
      // 오른쪽 하늘 섬
      fillRange(mask, 568, 924,
        function (px) { var u = (px - 568) / 356; return 360 - 44 * Math.sin(u * Math.PI) + Math.sin(px * 0.035 + 1.3) * 5; },
        function (px) { var u = (px - 568) / 356; return 360 - 44 * Math.sin(u * Math.PI) + 58 + 34 * Math.sin(u * Math.PI) + Math.sin(px * 0.06 + 1) * 9; });
      // 가운데 작은 섬 (위험한 교두보)
      fillRange(mask, 444, 516,
        function (px) { var u = (px - 444) / 72; return 474 - 8 * Math.sin(u * Math.PI); },
        function (px) { var u = (px - 444) / 72; return 474 - 8 * Math.sin(u * Math.PI) + 30 + 10 * Math.sin(u * Math.PI); });
    } else if (key === 'valley') {
      fillRange(mask, 0, W, function (px) {
        var d = (px - 480) / 150;
        return 326 + 128 * Math.exp(-d * d * 0.5) + Math.sin(px * 0.012 + 0.5) * 10;
      });
      // 계곡 한가운데 바위 봉우리
      fillRange(mask, 462, 498, function (px) {
        var u = Math.abs(px - 480) / 18;
        return 400 + u * 20;
      });
    } else {
      // hill — 완만한 곡선 언덕
      fillRange(mask, 0, W, function (px) {
        return 398 + Math.sin(px * 0.006 + 1.1) * 40 + Math.sin(px * 0.017 + 0.4) * 20 + Math.sin(px * 0.033 + 2.0) * 8;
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
        x: ((i * 173 + seed * 7) % 1100) - 70,
        y: 34 + ((i * 53 + seed) % 130),
        s: 0.6 + ((i * 37) % 10) / 14,
        sp: 4 + (i % 3) * 2.5
      });
    }
  }

  /* ── 전투 로직 ─────────────────────────────────────── */
  function launchSpeed(power, factor) { return (250 + power * 4.0) * (factor || 1); }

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
    G.lastSetup = { mode: G.mode, round: G.round, size: G.size, playerTypes: opts.playerTypes.slice(), aiTypes: opts.aiTypes.slice() };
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
    G.charging = false; G.charge = 0; G.chargeTick = 0; G.selectedWeapon = 'basic';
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
    var muzzleDist = tank.r + 10;
    var maxBlast = 0;
    for (var i = 0; i < specs.length; i++) {
      var spec = specs[i];
      var ang = (tank.angle + (spec.dAngle || 0)) * Math.PI / 180;
      var speed = launchSpeed(power, (spec.speed || 1) * (spec.boost || 1));
      var mx = tank.x + Math.cos(ang) * muzzleDist;
      var my = tank.y - Math.sin(ang) * muzzleDist;
      var dmg = (spec.dmg || 20) * mult.dmg * (spec.dmgMul || 1);
      var blast = (spec.blast || 40) * mult.blast;
      var carve = spec.carve != null ? spec.carve * mult.blast : blast * 0.9;
      var kind = spec.kind || 'normal';
      G.projectiles.push({
        x: mx, y: my, vx: Math.cos(ang) * speed, vy: -Math.sin(ang) * speed,
        r: kind === 'mega' ? 7 : (kind === 'pellet' ? 3.6 : (kind === 'rock' ? 7 : 4.5)),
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
  function simulateShot(shooter, angleDeg, power, spec) {
    var ang = angleDeg * Math.PI / 180;
    var speed = launchSpeed(power, spec.speed || 1);
    var x = shooter.x + Math.cos(ang) * (shooter.r + 10);
    var y = shooter.y - Math.sin(ang) * (shooter.r + 10);
    var vx = Math.cos(ang) * speed, vy = -Math.sin(ang) * speed;
    var gs = spec.gscale || 1;
    var dt = 1 / 60;
    for (var i = 0; i < 480; i++) {
      vx += WIND_ACC * G.wind * dt;
      vy += GRAVITY * gs * dt;
      x += vx * dt; y += vy * dt;
      if (x < -120 || x > W + 120 || y > H + 40) return { x: x, y: Math.min(y, H + 30), hit: 'out' };
      if (y > 0 && solidAtPoint(x, y)) return { x: x, y: y, hit: 'terrain' };
      for (var k = 0; k < G.tanks.length; k++) {
        var t = G.tanks[k];
        if (!t.alive) continue;
        var dx = x - t.x, dy = y - t.y;
        var rr = t.r + 4;
        if (dx * dx + dy * dy <= rr * rr) return { x: x, y: y, hit: 'tank', tank: t };
      }
    }
    return { x: x, y: y, hit: 'out' };
  }
  function shotScore(res, aim, blast) {
    var d = Math.hypot(res.x - aim.x, res.y - aim.y);
    if (res.hit === 'tank' && res.tank && res.tank.team === 1) d = Math.min(d, 4);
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
    var errPx = G.mode === 'tour' ? [24, 17, 11, 5][G.round] : Math.max(7, 17 - G.size * 3);
    var aim = { x: target.x + (Math.random() * 2 - 1) * errPx, y: target.y + (Math.random() * 2 - 1) * errPx * 0.4 };
    var blast = (spec.blast || 40) * upMult(1).blast;
    var best = null, bestScore = 1e9;
    for (var a = 12; a <= 168; a += 4) {
      for (var p = 24; p <= 100; p += 5) {
        var r1 = simulateShot(tank, a, p, spec);
        var sc = shotScore(r1, aim, blast);
        if (sc < bestScore) { bestScore = sc; best = { angle: a, power: p }; }
      }
    }
    if (best) {
      var a0 = best.angle, p0 = best.power;
      for (var a2 = a0 - 4; a2 <= a0 + 4; a2 += 1) {
        if (a2 < 5 || a2 > 175) continue;
        for (var p2 = Math.max(10, p0 - 5); p2 <= Math.min(100, p0 + 5); p2 += 1.25) {
          var r2 = simulateShot(tank, a2, p2, spec);
          var sc2 = shotScore(r2, aim, blast);
          if (sc2 < bestScore) { bestScore = sc2; best = { angle: a2, power: p2 }; }
        }
      }
    }
    if (!best) best = { angle: 125, power: 60 };
    G.ai = {
      tank: tank, angle: Math.round(best.angle * 10) / 10, power: Math.round(best.power),
      weapon: weapon, stage: 'think', timer: 0, curPower: 0, target: target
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
      if (t.alive && G.current === t && (G.battlePhase === 'aim' || G.battlePhase === 'ai' || G.battlePhase === 'flying')) drawAimPreview(ctx, t);
    }
    for (i = 0; i < G.tanks.length; i++) {
      t = G.tanks[i];
      if (t.alive) drawTank(ctx, t, G.current === t && G.battlePhase !== 'over');
    }
    drawProjectiles(ctx);
    drawEffects(ctx);
    ctx.restore();
    drawCanvasHud(ctx);
  }

  function drawBackground(ctx) {
    var map = G.map || MAPS.hill;
    var sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, map.sky[0]);
    sky.addColorStop(1, map.sky[1]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    // 해
    var sg = ctx.createRadialGradient(806, 88, 6, 806, 88, 80);
    sg.addColorStop(0, 'rgba(255,250,210,.95)');
    sg.addColorStop(0.35, 'rgba(255,244,170,.55)');
    sg.addColorStop(1, 'rgba(255,244,170,0)');
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.arc(806, 88, 80, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = map.sun;
    ctx.beginPath(); ctx.arc(806, 88, 30, 0, Math.PI * 2); ctx.fill();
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
      var sea = ctx.createLinearGradient(0, 410, 0, H);
      sea.addColorStop(0, 'rgba(90,175,235,.65)');
      sea.addColorStop(1, 'rgba(26,90,170,.95)');
      ctx.fillStyle = sea;
      ctx.fillRect(0, 410, W, H - 410);
      ctx.strokeStyle = 'rgba(255,255,255,.35)';
      ctx.lineWidth = 2;
      for (var r = 0; r < 5; r++) {
        var yy = 436 + r * 24;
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
    for (var hx = 0; hx <= W; hx += 12) {
      var hy = 350 - Math.sin(hx * 0.006 + 1.2) * 46 - Math.sin(hx * 0.015 + 0.3) * 22;
      ctx.lineTo(hx, hy);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (var hx2 = 0; hx2 <= W; hx2 += 12) {
      var hy2 = 392 - Math.sin(hx2 * 0.009 + 3.1) * 34 - Math.sin(hx2 * 0.021) * 14;
      ctx.lineTo(hx2, hy2);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawTank(ctx, t, active) {
    var R = t.r;
    var d = TANK_TYPES[t.type] || TANK_TYPES.cannon;
    var a = t.angle * Math.PI / 180;
    var dir = t.team === 0 ? 1 : -1;
    var rec = t.recoil * 4.5;
    var tx = t.x - Math.cos(a) * rec;
    var ty = t.y + Math.sin(a) * rec;

    // 바닥 그림자
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.22)';
    ctx.beginPath();
    ctx.ellipse(t.x, t.y + R * 0.96, R * 1.02, R * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 활성 탱크 표시 링
    if (active) {
      var pulse = 0.5 + 0.3 * Math.sin(G.time * 6);
      ctx.save();
      ctx.strokeStyle = 'rgba(255,226,122,' + pulse.toFixed(2) + ')';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(t.x, t.y + R * 0.62, R * 1.42, R * 0.62, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(tx, ty);

    // ── 바퀴/발/부양 장치 (몸통 뒤) ──
    ctx.lineWidth = 1.8;
    if (t.type === 'laser') {
      ctx.fillStyle = 'rgba(125,243,255,.6)';
      ctx.beginPath(); ctx.ellipse(0, R * 0.94, R * 0.86, R * 0.2, 0, 0, Math.PI * 2); ctx.fill();
    } else if (t.type === 'rock') {
      ctx.fillStyle = d.dark; ctx.strokeStyle = '#1b2238';
      ctx.beginPath(); ctx.ellipse(-R * 0.5, R * 0.94, R * 0.32, R * 0.16, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(R * 0.5, R * 0.94, R * 0.32, R * 0.16, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (t.type === 'multi') {
      var wxs = [-R * 0.58, 0, R * 0.58];
      for (var wi = 0; wi < 3; wi++) {
        ctx.fillStyle = '#1b2238';
        ctx.beginPath(); ctx.arc(wxs[wi], R * 0.88, R * 0.24, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = d.light;
        ctx.beginPath(); ctx.arc(wxs[wi], R * 0.88, R * 0.09, 0, Math.PI * 2); ctx.fill();
      }
    } else if (t.type === 'missile') {
      ctx.fillStyle = '#26324a'; ctx.strokeStyle = '#111827';
      roundRectPath(ctx, -R * 0.82, R * 0.64, R * 1.64, R * 0.44, R * 0.2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = d.light;
      for (var mi = 0; mi < 3; mi++) { ctx.beginPath(); ctx.arc(-R * 0.45 + mi * R * 0.45, R * 0.86, R * 0.11, 0, Math.PI * 2); ctx.fill(); }
    } else {
      var wr = t.type === 'super' ? R * 0.34 : R * 0.3;
      var offs = [-R * 0.52, R * 0.52];
      for (var k = 0; k < 2; k++) {
        ctx.fillStyle = '#1b2238';
        ctx.beginPath(); ctx.arc(offs[k], R * 0.84, wr, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = d.light;
        ctx.beginPath(); ctx.arc(offs[k], R * 0.84, wr * 0.38, 0, Math.PI * 2); ctx.fill();
      }
    }

    // ── 포신 (몸통 뒤에 겹침) ──
    ctx.save();
    ctx.rotate(-a);
    if (t.type === 'multi') {
      var offs2 = [-0.17, 0, 0.17];
      for (var m = 0; m < 3; m++) {
        ctx.save(); ctx.rotate(offs2[m]);
        barrelShape(ctx, 2, -2.7, R + 8, 5.4, d.dark);
        ctx.restore();
      }
    } else if (t.type === 'laser') {
      barrelShape(ctx, 2, -3.2, R + 11, 6.4, d.dark);
      ctx.fillStyle = d.accent;
      roundRectPath(ctx, R + 4, -1.8, 9, 3.6, 1.6); ctx.fill();
      ctx.fillStyle = 'rgba(125,243,255,.35)';
      ctx.beginPath(); ctx.arc(R + 12, 0, 4.2, 0, Math.PI * 2); ctx.fill();
    } else if (t.type === 'rock') {
      barrelShape(ctx, 2, -5.4, R + 1, 10.8, d.dark);
      ctx.fillStyle = '#9b948c'; ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(R + 7, 0, R * 0.44, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.28)';
      ctx.beginPath(); ctx.arc(R + 5, -2, R * 0.16, 0, Math.PI * 2); ctx.fill();
    } else if (t.type === 'missile') {
      barrelShape(ctx, 2, -4.4, R + 9, 8.8, d.dark);
      ctx.fillStyle = d.accent; ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 1.6;
      roundRectPath(ctx, R + 5, -4.4, 6, 8.8, 2.4); ctx.fill(); ctx.stroke();
    } else if (t.type === 'super') {
      barrelShape(ctx, 2, -6, R + 10, 12, d.dark);
      ctx.fillStyle = d.light; ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2;
      roundRectPath(ctx, R + 8, -7, 5, 14, 2); ctx.fill(); ctx.stroke();
    } else {
      barrelShape(ctx, 2, -4.4, R + 9, 8.8, d.dark);
      ctx.fillStyle = d.light; ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2;
      roundRectPath(ctx, R + 7, -5.4, 4.6, 10.8, 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();

    // ── 몸통 ──
    var bg = ctx.createRadialGradient(-R * 0.36, -R * 0.42, R * 0.12, 0, 0, R * 1.12);
    bg.addColorStop(0, d.light);
    bg.addColorStop(0.48, d.color);
    bg.addColorStop(1, d.dark);
    ctx.fillStyle = bg;
    ctx.strokeStyle = '#1b2238';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // 윗면 하이라이트
    ctx.fillStyle = 'rgba(255,255,255,.28)';
    ctx.beginPath();
    ctx.ellipse(-R * 0.3, -R * 0.52, R * 0.42, R * 0.2, -0.5, 0, Math.PI * 2);
    ctx.fill();

    // ── 종류별 장식 ──
    if (t.type === 'cannon') {
      ctx.fillStyle = d.dark; ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, R + 0.6, Math.PI * 1.08, Math.PI * 1.92);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = d.accent;
      ctx.beginPath();
      var sx = 0, sy = -R * 0.58, sr = R * 0.2;
      ctx.moveTo(sx, sy - sr);
      for (var st = 0; st < 5; st++) {
        var ang1 = -Math.PI / 2 + st * 2.513;
        var ang2 = ang1 + 1.257;
        ctx.lineTo(sx + Math.cos(ang2) * sr * 0.5, sy + Math.sin(ang2) * sr * 0.5);
        ctx.lineTo(sx + Math.cos(ang1 + 2.513) * sr, sy + Math.sin(ang1 + 2.513) * sr);
      }
      ctx.closePath(); ctx.fill();
    } else if (t.type === 'missile') {
      ctx.fillStyle = d.accent; ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-R * 0.7, -R * 0.55);
      ctx.lineTo(-R * 0.25, -R * 1.18);
      ctx.lineTo(-R * 0.05, -R * 0.7);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (t.type === 'multi') {
      ctx.fillStyle = d.light; ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(-R * 0.72, -R * 0.62, R * 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(R * 0.72, -R * 0.62, R * 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (t.type === 'laser') {
      ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -R + 1); ctx.lineTo(0, -R - 9); ctx.stroke();
      var gl = 0.6 + 0.4 * Math.sin(G.time * 7);
      ctx.fillStyle = 'rgba(125,243,255,' + gl.toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(0, -R - 10, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e9fdff';
      ctx.beginPath(); ctx.arc(0, -R - 10, 2.4, 0, Math.PI * 2); ctx.fill();
    } else if (t.type === 'super') {
      ctx.strokeStyle = d.dark; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 0, R - 2, Math.PI * 1.16, Math.PI * 1.84); ctx.stroke();
      ctx.fillStyle = d.light; ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(-R * 0.66, R * 0.1, R * 0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (t.type === 'rock') {
      var lumps = [[-R * 0.95, -R * 0.06], [R * 0.95, -R * 0.06], [-R * 0.68, R * 0.72], [R * 0.68, R * 0.72]];
      ctx.fillStyle = d.color; ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2.2;
      for (var li = 0; li < lumps.length; li++) {
        ctx.beginPath(); ctx.arc(lumps[li][0], lumps[li][1], R * 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = d.color;
      ctx.beginPath(); ctx.arc(0, 0, R - 0.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = d.accent; ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.ellipse(-R * 0.28, -R * 0.76, R * 0.4, R * 0.16, -0.25, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }

    // ── 얼굴: 큰 눈 두 개 ──
    var eyeY = -R * 0.1;
    var sep = R * 0.36;
    var er = R * 0.37;
    var fx = dir * R * 0.16;
    var exL = fx - sep, exR = fx + sep;
    var lookX = Math.cos(a) * dir, lookY = -Math.sin(a);
    var hurt = t.hurtT > 0.25;
    if (hurt) {
      // 맞았을 때: ＞ ＜ 눈
      ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(exL - er * 0.55, eyeY - er * 0.5); ctx.lineTo(exL + er * 0.4, eyeY); ctx.lineTo(exL - er * 0.55, eyeY + er * 0.5);
      ctx.moveTo(exR + er * 0.55, eyeY - er * 0.5); ctx.lineTo(exR - er * 0.4, eyeY); ctx.lineTo(exR + er * 0.55, eyeY + er * 0.5);
      ctx.stroke();
    } else if (t.blinkT > 0) {
      ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(exL - er * 0.7, eyeY); ctx.lineTo(exL + er * 0.7, eyeY);
      ctx.moveTo(exR - er * 0.7, eyeY); ctx.lineTo(exR + er * 0.7, eyeY);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#1b2238';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(exL, eyeY, er * 0.94, er, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(exR, eyeY, er * 0.94, er, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      var px = lookX * er * 0.34, py = lookY * er * 0.34 + er * 0.08;
      ctx.fillStyle = '#1b2238';
      ctx.beginPath(); ctx.arc(exL + px, eyeY + py, er * 0.48, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(exR + px, eyeY + py, er * 0.48, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.92)';
      ctx.beginPath(); ctx.arc(exL + px - er * 0.16, eyeY + py - er * 0.18, er * 0.16, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(exR + px - er * 0.16, eyeY + py - er * 0.18, er * 0.16, 0, Math.PI * 2); ctx.fill();
      // 눈썹 (충전 중이거나 슈퍼는 부릅!)
      if (G.charging && t.team === 0 || t.type === 'super') {
        ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(exL - er * 0.7, eyeY - er * 1.18); ctx.lineTo(exL + er * 0.45, eyeY - er * 0.86);
        ctx.moveTo(exR + er * 0.7, eyeY - er * 1.18); ctx.lineTo(exR - er * 0.45, eyeY - er * 0.86);
        ctx.stroke();
      }
    }

    // 볼터치
    ctx.fillStyle = 'rgba(255,120,130,.45)';
    ctx.beginPath(); ctx.arc(exL - er * 0.72, eyeY + er * 0.98, er * 0.32, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(exR + er * 0.72, eyeY + er * 0.98, er * 0.32, 0, Math.PI * 2); ctx.fill();

    // 입
    ctx.strokeStyle = '#1b2238'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    if (hurt) {
      ctx.fillStyle = '#1b2238';
      ctx.beginPath(); ctx.arc(fx, eyeY + er * 1.55, er * 0.3, 0, Math.PI * 2); ctx.fill();
    } else if (t.hp < t.maxHp * 0.35) {
      ctx.beginPath();
      ctx.moveTo(fx - er * 0.5, eyeY + er * 1.5);
      ctx.quadraticCurveTo(fx - er * 0.25, eyeY + er * 1.25, fx, eyeY + er * 1.45);
      ctx.quadraticCurveTo(fx + er * 0.25, eyeY + er * 1.65, fx + er * 0.5, eyeY + er * 1.4);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(fx, eyeY + er * 1.02, er * 0.58, Math.PI * 0.16, Math.PI * 0.84);
      ctx.stroke();
    }

    // 피격 백색 플래시
    if (t.flash > 0) {
      ctx.fillStyle = 'rgba(255,255,255,' + (t.flash * 0.75).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(0, 0, R + 0.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // ── 이름 · 체력 바 ──
    var bw = Math.max(36, R * 2.5), bh = 5;
    var bx = t.x - bw / 2, by = t.y - R - 17;
    ctx.save();
    ctx.font = '900 10.5px system-ui, -apple-system, "Malgun Gothic", sans-serif';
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
    var x = t.x + Math.cos(ang) * (t.r + 10);
    var y = t.y - Math.sin(ang) * (t.r + 10);
    var vx = Math.cos(ang) * speed, vy = -Math.sin(ang) * speed;
    var dt = 1 / 60, gs = spec.gscale || 1;
    var dots = 0;
    var color = G.charging ? '255,230,122' : '255,255,255';
    for (var i = 0; i < 160; i++) {
      vx += WIND_ACC * G.wind * dt;
      vy += GRAVITY * gs * dt;
      x += vx * dt; y += vy * dt;
      if (x < -60 || x > W + 60 || y > H + 30) break;
      var landed = false;
      if (y > 0 && solidAtPoint(x, y)) landed = true;
      if (!landed) {
        for (var k = 0; k < G.tanks.length; k++) {
          var o = G.tanks[k];
          if (!o.alive || o === t) continue;
          var dx = x - o.x, dy = y - o.y;
          if (dx * dx + dy * dy <= (o.r + 4) * (o.r + 4)) { landed = true; break; }
        }
      }
      if (landed) {
        ctx.save();
        ctx.strokeStyle = 'rgba(' + color + ',.85)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x - 13, y); ctx.lineTo(x - 5, y); ctx.moveTo(x + 5, y); ctx.lineTo(x + 13, y); ctx.moveTo(x, y - 13); ctx.lineTo(x, y - 5); ctx.moveTo(x, y + 5); ctx.lineTo(x, y + 13); ctx.stroke();
        ctx.restore();
        break;
      }
      if (i % 6 === 3) {
        dots++;
        if (dots > 22) break;
        var alpha = Math.max(0.14, 0.8 - dots * 0.03);
        ctx.fillStyle = 'rgba(' + color + ',' + alpha.toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(x, y, Math.max(1.5, 3.1 - dots * 0.05), 0, Math.PI * 2); ctx.fill();
      }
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

  function drawCanvasHud(ctx) {
    // 상단 중앙: 바람 게이지
    var w = G.wind || 0;
    var label = '바람 ' + (w > 0 ? '→ ' + Math.abs(w) : (w < 0 ? '← ' + Math.abs(w) : '없음'));
    ctx.save();
    ctx.font = '900 15px system-ui, -apple-system, "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    var tw = ctx.measureText(label).width + 34;
    var bx = W / 2 - tw / 2; var by = 12;
    ctx.fillStyle = 'rgba(8,16,48,.72)';
    roundRectPath(ctx, bx, by, tw, 30, 15); ctx.fill();
    ctx.strokeStyle = 'rgba(125,243,255,.65)'; ctx.lineWidth = 1.6;
    roundRectPath(ctx, bx, by, tw, 30, 15); ctx.stroke();
    ctx.fillStyle = '#dff8ff';
    ctx.fillText(label, W / 2, by + 21);
    // 풍향 미니 게이지
    var gaugeW = 70;
    var gx = W / 2 - gaugeW / 2, gy = by + 35;
    ctx.fillStyle = 'rgba(8,16,48,.55)';
    roundRectPath(ctx, gx, gy, gaugeW, 6, 3); ctx.fill();
    var ratio = Math.abs(w) / 10;
    ctx.fillStyle = w >= 0 ? '#7df3ff' : '#ffd166';
    if (w >= 0) roundRectPath(ctx, gx + gaugeW / 2, gy, gaugeW / 2 * ratio, 6, 3);
    else roundRectPath(ctx, gx + gaugeW / 2 - gaugeW / 2 * ratio, gy, gaugeW / 2 * ratio, 6, 3);
    ctx.fill();
    // 좌측 상단: 차례 배지
    if (G.current && G.battlePhase !== 'over') {
      var me = G.current.team === 0;
      var txt = (me ? '🟢 내 차례 · ' : '🔴 AI 차례 · ') + G.current.name + ' ' + (G.current.idx + 1);
      ctx.font = '900 13px system-ui, -apple-system, "Malgun Gothic", sans-serif';
      ctx.textAlign = 'left';
      var tw2 = ctx.measureText(txt).width + 20;
      ctx.fillStyle = me ? 'rgba(12,70,40,.78)' : 'rgba(90,20,26,.78)';
      roundRectPath(ctx, 10, 12, tw2, 28, 14); ctx.fill();
      ctx.strokeStyle = me ? 'rgba(125,255,161,.7)' : 'rgba(255,156,156,.7)'; ctx.lineWidth = 1.5;
      roundRectPath(ctx, 10, 12, tw2, 28, 14); ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.fillText(txt, 20, 31);
    }
    ctx.restore();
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
    else if (G.view === 'battle') txt = G.mode === 'tour' ? (TOUR_ROUNDS[G.round].name + ' ' + G.size + ':' + G.size) : ('자유 ' + G.size + ':' + G.size);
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
    G.setup = { mode: mode, round: round || 0, size: size, types: types, aiTypes: randomAiTeam(size) };
    hideResult();
    clearKeys();
    showView('setup');
  }

  function renderSetup() {
    var s = G.setup; if (!s) return;
    var u = G.ui;
    var title, sub;
    if (s.mode === 'tour') {
      var rd = TOUR_ROUNDS[s.round];
      title = '🏆 ' + rd.name + ' · ' + s.size + ':' + s.size;
      sub = '전장: ' + MAPS[rd.map].name + ' · 승리 보상 ' + rd.reward + '코인 · 우승까지 ' + (4 - s.round) + '경기! 내 탱크 ' + s.size + '대를 직접 조종합니다.';
      if (s.round === 3) sub = '🏆 결승전 · ' + MAPS[rd.map].name + ' · 승리 보상 ' + rd.reward + '코인 + 우승 트로피! 최강의 AI 4대와 싸웁니다.';
    } else {
      title = '🎯 자유 대전 · ' + s.size + ':' + s.size;
      sub = '내 탱크 ' + s.size + '대와 AI ' + s.size + '대의 대전! 내 탱크 종류를 골라 보세요.';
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
    var ai = '<b>🤖 상대 AI 팀:</b>';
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
      var cnt = w.count === Infinity ? '∞' : 'x' + w.count;
      var sel = G.selectedWeapon === w.id && canAct;
      html += '<button type="button" class="ft-wbtn' + (sel ? ' sel' : '') + (usable ? '' : ' off') + '" data-w="' + w.id + '"' + (usable ? '' : ' disabled') + '>' +
        '<span class="num">' + w.num + '</span><span class="wn">' + w.name + '</span><span class="wc">' + cnt + '</span></button>';
    }
    u.weapons.innerHTML = html;
  }
  function updateTurnUI() {
    var u = G.ui; if (!u) return;
    var t = G.current; if (!t) return;
    u.turnIco.innerHTML = tankIconSVG(t.type, { size: 34 });
    u.turnName.textContent = t.team === 0 ? '🟢 내 차례 — 직접 조종!' : '🔴 AI 차례';
    u.turnName.className = t.team === 0 ? 'me' : 'ai';
    u.turnSub.textContent = t.name + ' ' + (t.idx + 1) + '번 · 체력 ' + t.hp + '/' + t.maxHp;
    var w = G.wind;
    u.windVal.textContent = w > 0 ? ('→ ' + Math.abs(w)) : (w < 0 ? ('← ' + Math.abs(w)) : '0');
  }
  function updateStatus() {
    var u = G.ui; if (!u || !u.status) return;
    var t = G.current;
    var txt = '';
    if (G.battlePhase === 'aim' && t) {
      txt = '🎯 ' + t.name + ' ' + (t.idx + 1) + '번 — ←→ 이동 · ↑↓ 각도 · 1~6 무기 · Space 길게 눌러 발사!';
    } else if (G.battlePhase === 'ai') {
      txt = (G.ai && G.ai.stage === 'think') ? '🤖 AI가 바람과 지형을 계산 중…' : '🤖 AI가 포를 조준하고 있어요…';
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
      u.fuelFill.style.width = Math.round(t.fuel / t.maxFuel * 100) + '%';
      u.angleVal.textContent = Math.round(t.angle) + '°';
      var sub = t.name + ' ' + (t.idx + 1) + '번 · 체력 ' + t.hp + '/' + t.maxHp;
      if (u.turnSub.textContent !== sub) u.turnSub.textContent = sub;
    }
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
            '<p class="sub">눈 달린 둥글 탱크 6종 · 1:1~4:4 대전 · 토너먼트 · 무기 업그레이드</p>' +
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
            '<p class="ft-lobby-sub">바람을 읽고 포물선을 그려 적 탱크를 격파하세요! 지형이 뚫리면 탱크가 아래로 떨어져 <b>번지</b> — 눈 달린 귀여운 탱크 6종을 내 마음대로 조종합니다.</p>' +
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
            '<p class="ft-lobby-note"><b>조작:</b> 내 차례 탱크는 <b>←→</b> 이동 · <b>↑↓</b> 포각 · <b>1~6</b> 무기 선택 · <b>Space</b> 길게 눌러 파워를 모았다가 놓으면 발사! 턴마다 바람이 바뀌고, 포탄에 맞은 지형은 둥글게 파여 탱크가 바닥 아래로 떨어지면(<b>번지</b>) 즉시 탈락합니다.</p>' +
          '</div>' +
          /* 팀 설정 */
          '<div class="ft-view ft-setup" id="ft-setup" hidden>' +
            '<div class="ft-setup-head"><h2 id="ft-setup-title"></h2><p id="ft-setup-sub"></p></div>' +
            '<div class="ft-slots" id="ft-slots"></div>' +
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
          /* 전투 */
          '<div class="ft-view ft-battle" id="ft-battle" hidden>' +
            '<div class="ft-stage-wrap" id="ft-stage-wrap">' +
              '<canvas class="ft-canvas" id="ft-canvas" width="960" height="540" aria-label="동구 포트리스 전장"></canvas>' +
              '<div class="ft-result result-overlay" id="ft-result">' +
                '<div class="ft-result-card">' +
                  '<h3 id="ft-res-title">승리!</h3>' +
                  '<p id="ft-res-sub"></p>' +
                  '<div class="big" id="ft-res-coins">+0 코인</div>' +
                  '<div class="ov-actions" id="ft-res-actions"></div>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div class="ft-panel" id="ft-panel">' +
              '<div class="ft-turnrow">' +
                '<span class="ft-turn-ico" id="ft-turn-ico"></span>' +
                '<div class="ft-turn-txt"><b id="ft-turn-name">내 차례</b><small id="ft-turn-sub"></small></div>' +
                '<div class="ft-wind"><span>바람</span><b id="ft-wind-val">→ 0</b></div>' +
              '</div>' +
              '<div class="ft-hp" id="ft-hp"></div>' +
              '<div class="ft-weapons" id="ft-weapons"></div>' +
              '<div class="ft-gauges">' +
                '<div class="ft-grow"><span>파워</span><div class="ft-gbar"><i id="ft-power-fill"></i></div><b id="ft-power-val">0%</b></div>' +
                '<div class="ft-grow"><span>이동</span><div class="ft-gbar fuel"><i id="ft-fuel-fill"></i></div><b id="ft-angle-val">55°</b></div>' +
              '</div>' +
              '<div class="ft-pads">' +
                '<div class="ft-padgrp"><span class="ft-padlbl">이동</span><div class="ft-padrow">' +
                  '<button type="button" class="ft-padbtn" id="ft-btn-left" aria-label="왼쪽 이동">◀</button>' +
                  '<button type="button" class="ft-padbtn" id="ft-btn-right" aria-label="오른쪽 이동">▶</button>' +
                '</div></div>' +
                '<div class="ft-padgrp"><span class="ft-padlbl">각도</span><div class="ft-padrow">' +
                  '<button type="button" class="ft-padbtn" id="ft-btn-down" aria-label="각도 낮추기">▼</button>' +
                  '<button type="button" class="ft-padbtn" id="ft-btn-up" aria-label="각도 높이기">▲</button>' +
                '</div></div>' +
                '<button type="button" class="ft-fire" id="ft-btn-fire">💥 발사<small>길게 눌러 파워</small></button>' +
                '<button type="button" class="ft-skip" id="ft-btn-skip">턴<br>넘기기</button>' +
              '</div>' +
              '<p class="ft-status" id="ft-status"></p>' +
              '<p class="ft-keyhint">키보드: <kbd>←→</kbd> 이동 · <kbd>↑↓</kbd> 각도 · <kbd>1~6</kbd> 무기 · <kbd>Space</kbd> 길게 눌러 발사 · <kbd>Enter</kbd> 턴 넘기기 · <kbd>Esc</kbd> 일시정지</p>' +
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
      setupTitle: $('ft-setup-title'), setupSub: $('ft-setup-sub'), slots: $('ft-slots'), aiteam: $('ft-aiteam'),
      autoBtn: $('ft-btn-auto'), startBtn: $('ft-btn-start'), setupBack: $('ft-btn-setup-back'),
      shopCoins: $('ft-shop-coins'), upList: $('ft-up-list'), shopBack: $('ft-btn-shop-back'),
      result: $('ft-result'), resTitle: $('ft-res-title'), resSub: $('ft-res-sub'), resCoins: $('ft-res-coins'), resActions: $('ft-res-actions'),
      turnIco: $('ft-turn-ico'), turnName: $('ft-turn-name'), turnSub: $('ft-turn-sub'), windVal: $('ft-wind-val'),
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
          startBattle({ mode: 'free', round: 0, size: ls.size, playerTypes: ls.playerTypes.slice(), aiTypes: randomAiTeam(ls.size) });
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
        view: G.view, phase: G.battlePhase, mode: G.mode, round: G.round, size: G.size, mapKey: G.mapKey,
        wind: G.wind, turnTeam: G.current ? G.current.team : -1, turnIdx: G.current ? G.current.idx : -1,
        turnType: G.current ? G.current.type : '', angle: G.current ? G.current.angle : 0,
        charge: G.charge, charging: G.charging, weapon: G.selectedWeapon,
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
        setup: G.setup ? { mode: G.setup.mode, round: G.setup.round, size: G.setup.size, types: G.setup.types.slice(), aiTypes: G.setup.aiTypes.slice() } : null
      };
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
    desc: '눈 달린 둥글 탱크 6종으로 펼치는 포물선 포격 대전! 1:1~4:4 대전에서 내 탱크 1~4대를 직접 조종하고, 바람을 읽어 발사해 지형을 파고 번지 KO를 노리세요. 코인으로 포탄·폭발·장갑·이동·특수탄을 업그레이드하고 1:1→2:2→3:3→4:4 토너먼트 우승 트로피에 도전!',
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
