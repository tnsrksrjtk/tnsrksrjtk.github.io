/* 동구 아케이드 — 스틸 레인저 (Steel Ranger) : 코만도풍 횡스크롤 런앤건 액션 (2026-12-26)
   오리지널 타이틀·저작권 0% · 3바이옴 × 15스테이지 × 15보스 × 난이도 3단계 · 자동 저장
   (function(){ ... })() 로 감싸 전역 오염 없음. */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;

  function sfx(name) { try { if (window.DGSound && window.DGSound.play) window.DGSound.play(name); } catch (e) {} }

  var W = 1280;                       // 논리 화면 폭 (높이는 화면 비율에 따라 VIEW.H)
  var TAU = Math.PI * 2;
  var SAVE_KEY = 'steelranger_save_v1';
  var BEST_KEY = 'steelranger_best';
  var GROUND_H = 128;                 // 화면 아래 지면 두께 (최대)
  function groundOffset() { return Math.min(GROUND_H, Math.round(VIEW.H * 0.22)); }   // 와이드-숏 화면에서 지면 두께 비례 축소
  var GRAV = 2350;
  var JUMP_V = -860, DJUMP_V = -770;
  var RUN_SPD = 330, ROLL_SPD = 590, ROLL_T = 0.42, ROLL_CD = 0.78, INVULN_T = 1.25;
  /* 근접 자동 칼 베기 · 방패 내구도 */
  var MELEE_RANGE = 78, MELEE_CD = 0.34, MELEE_T = 0.2, MELEE_DMG = 86;
  var SHIELD_HITS = 4;
  /* sr7: 적 직사 탄속 완화 배율 (아주 조금만 느리게 — 18% 감속) */
  var EB_SPD_MUL = 0.82;

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function fmtNum(n) { try { return Math.round(n).toLocaleString('ko-KR'); } catch (e) { return String(Math.round(n)); } }
  function rr(c, x, y, w, h, r) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    c.beginPath();
    c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
  }

  /* ═══════════════════════════════════════════════════════════════
     난이도 3단계
     ═══════════════════════════════════════════════════════════════ */
  /* sr12: 초급·중급·고급 난이도 계단을 완만하게 균등화 (구 sr11: 0.70/0.65/1.35/0.84 · 1.00/1.00/1.00/1.00 · 1.45/1.35/0.74/1.18) */
  var DIFFS = {
    easy:   { key: 'easy',   name: '초급', icon: '🌱', col: '#43d67a', hpMul: 0.78, dmgMul: 0.75, fireInt: 1.25, bSpd: 0.88, dropMul: 1.55, scoreMul: 1.00, desc: '적 HP 78% · 탄속 느림 · 보급 넉넉 · 점수 ×1.0' },
    normal: { key: 'normal', name: '중급', icon: '⚔️', col: '#ffc83d', hpMul: 0.92, dmgMul: 0.95, fireInt: 1.05, bSpd: 0.97, dropMul: 1.00, scoreMul: 1.25, desc: '적 HP 92% · 기본 밸런스 · 점수 ×1.25' },
    hard:   { key: 'hard',   name: '고급', icon: '🔥', col: '#ff5a5a', hpMul: 1.25, dmgMul: 1.20, fireInt: 0.82, bSpd: 1.12, dropMul: 0.64, scoreMul: 1.60, desc: '적 HP 125% · 탄속 빠름 · 보급 적음 · 점수 ×1.6' }
  };
  var DIFF_ORDER = ['easy', 'normal', 'hard'];

  /* ═══════════════════════════════════════════════════════════════
     바이옴 × 시간대/기상 팔레트 — 15스테이지 모두 다른 분위기
     ═══════════════════════════════════════════════════════════════ */
  var STAGES = [
    /* ── ① 정글 · 계곡 기지 ── */
    { n: 1, biome: 0, bname: '정글 계곡 기지', tname: '열대 아침', name: '새벽의 밀림 계곡', deco: 'trees', weather: 'clear',
      pal: { skyTop: '#62c4ff', skyMid: '#b4e9ff', skyBot: '#eefbe2', sun: '#fff5b8', sunGlow: 'rgba(255,245,184,.55)', cloud: '#ffffff',
             hillFar: '#86bfa8', hillMid: '#3f9a66', hillNear: '#256b43', tree: '#1d5a38', tree2: '#2e7c4a',
             groundTop: '#5bb650', groundBody: '#2f7a36', groundBody2: '#1f5527', groundEdge: '#b0e684',
             platTop: '#cf9558', platBody: '#7a4a26', platEdge: '#f0c58a', accent: '#ffd45a', fog: 'rgba(215,255,225,.14)' } },
    { n: 2, biome: 0, bname: '정글 계곡 기지', tname: '한낮', name: '한낮의 계곡 요새', deco: 'trees', weather: 'clear',
      pal: { skyTop: '#3fb0ff', skyMid: '#9be0ff', skyBot: '#f6ffe0', sun: '#fffce0', sunGlow: 'rgba(255,250,200,.6)', cloud: '#ffffff',
             hillFar: '#93cdba', hillMid: '#36935a', hillNear: '#1d6a3a', tree: '#175432', tree2: '#278046',
             groundTop: '#66c858', groundBody: '#368836', groundBody2: '#225e2a', groundEdge: '#c6f08e',
             platTop: '#d29a5c', platBody: '#7e4c28', platEdge: '#f4cc92', accent: '#ffe04a', fog: 'rgba(220,255,225,.08)' } },
    { n: 3, biome: 0, bname: '정글 계곡 기지', tname: '노을', name: '노을빛 계곡 요새', deco: 'trees', weather: 'clear',
      pal: { skyTop: '#ff8f56', skyMid: '#ffbd76', skyBot: '#ffe9a8', sun: '#fff3ac', sunGlow: 'rgba(255,140,60,.55)', cloud: '#ffd9b0',
             hillFar: '#b0708a', hillMid: '#7a4a66', hillNear: '#4a2c46', tree: '#3a2a44', tree2: '#5e3c5c',
             groundTop: '#7e8e4c', groundBody: '#4a5230', groundBody2: '#303820', groundEdge: '#d2c878',
             platTop: '#b57a4a', platBody: '#6a3a24', platEdge: '#e8b07a', accent: '#ffd45a', fog: 'rgba(255,170,90,.14)' } },
    { n: 4, biome: 0, bname: '정글 계곡 기지', tname: '우림 폭우', name: '우림 폭우 속 기지', deco: 'trees', weather: 'rain',
      pal: { skyTop: '#35586a', skyMid: '#58848e', skyBot: '#93b7a8', sun: '#dfeee8', sunGlow: 'rgba(200,235,225,.25)', cloud: '#6e929e',
             hillFar: '#527f7c', hillMid: '#2f5c54', hillNear: '#1c3e3a', tree: '#163834', tree2: '#25524a',
             groundTop: '#3f7e4a', groundBody: '#264e36', groundBody2: '#183426', groundEdge: '#7fc090',
             platTop: '#8a6a4a', platBody: '#4f3a28', platEdge: '#b08e68', accent: '#9df6ff', fog: 'rgba(170,210,220,.2)' } },
    { n: 5, biome: 0, bname: '정글 계곡 기지', tname: '황혼', name: '자주빛 황혼 정글', deco: 'trees', weather: 'fireflies',
      pal: { skyTop: '#33246a', skyMid: '#763a8c', skyBot: '#e0708a', sun: '#ffd0a0', sunGlow: 'rgba(255,150,150,.45)', cloud: '#b06a9a',
             hillFar: '#5a3a7e', hillMid: '#3c2a5e', hillNear: '#241a3e', tree: '#1b1636', tree2: '#2e2452',
             groundTop: '#4f4f82', groundBody: '#2c2c50', groundBody2: '#1c1c36', groundEdge: '#a698d8',
             platTop: '#a06a8a', platBody: '#5a3a50', platEdge: '#d09ab8', accent: '#ffd45a', fog: 'rgba(200,130,220,.15)' } },
    /* ── ② 사막 · 항구 요새 ── */
    { n: 6, biome: 1, bname: '사막 항구 요새', tname: '황금 사막', name: '황금 사막 사원', deco: 'cacti', weather: 'clear',
      pal: { skyTop: '#4fb4ff', skyMid: '#9fe0ff', skyBot: '#fff2c4', sun: '#fff6c0', sunGlow: 'rgba(255,240,170,.6)', cloud: '#fff8e8',
             hillFar: '#ecd08f', hillMid: '#dcae5e', hillNear: '#ba8640', tree: '#7a9a4a', tree2: '#4e7a3a',
             groundTop: '#f2c76a', groundBody: '#d39b48', groundBody2: '#a87430', groundEdge: '#ffe9a8',
             platTop: '#e8b866', platBody: '#9a6a34', platEdge: '#ffe0a0', accent: '#ff8a3d', fog: 'rgba(255,235,190,.1)' } },
    { n: 7, biome: 1, bname: '사막 항구 요새', tname: '모래바람', name: '모래폭풍 국경', deco: 'cacti', weather: 'sand',
      pal: { skyTop: '#c98a42', skyMid: '#e2ad62', skyBot: '#f6d79a', sun: '#ffe9b0', sunGlow: 'rgba(255,220,150,.5)', cloud: '#e8c48a',
             hillFar: '#dcab6c', hillMid: '#c28c4c', hillNear: '#9c6c36', tree: '#8a7a3a', tree2: '#6a5a2a',
             groundTop: '#e8b55e', groundBody: '#c08a40', groundBody2: '#94642c', groundEdge: '#ffe2a0',
             platTop: '#d9a65a', platBody: '#8a602e', platEdge: '#f6d294', accent: '#ffb02e', fog: 'rgba(240,190,110,.3)' } },
    { n: 8, biome: 1, bname: '사막 항구 요새', tname: '노을 항구', name: '노을의 항구 요새', deco: 'port', weather: 'clear',
      pal: { skyTop: '#ff7488', skyMid: '#ffa466', skyBot: '#ffe0a0', sun: '#fff0b0', sunGlow: 'rgba(255,170,100,.55)', cloud: '#ffd0b8',
             hillFar: '#a65c7e', hillMid: '#7c4668', hillNear: '#523250', tree: '#4a2c48', tree2: '#6a4060',
             groundTop: '#8e7e6c', groundBody: '#5e5048', groundBody2: '#40362e', groundEdge: '#dcc6a4',
             platTop: '#c07a4a', platBody: '#7a4a2a', platEdge: '#f0ac76', accent: '#ffe04a', fog: 'rgba(255,150,110,.14)', sea: '#5a6a9a', sea2: '#8a7aa8' } },
    { n: 9, biome: 1, bname: '사막 항구 요새', tname: '야간 등대', name: '야간 등대 방파제', deco: 'port', weather: 'night',
      pal: { skyTop: '#08142f', skyMid: '#13275c', skyBot: '#2a447e', sun: '#eef8ff', sunGlow: 'rgba(200,230,255,.35)', cloud: '#2a3e6a',
             hillFar: '#22386a', hillMid: '#18284c', hillNear: '#0f1b36', tree: '#0c162c', tree2: '#16264a',
             groundTop: '#3e4e70', groundBody: '#22304e', groundBody2: '#141e34', groundEdge: '#93b8e4',
             platTop: '#6a7a9a', platBody: '#3a4660', platEdge: '#9ab0d0', accent: '#ffe15a', fog: 'rgba(120,160,230,.12)', sea: '#162a5a', sea2: '#2a4488', stars: true } },
    { n: 10, biome: 1, bname: '사막 항구 요새', tname: '폭풍', name: '폭풍의 항구', deco: 'port', weather: 'storm',
      pal: { skyTop: '#1a263a', skyMid: '#2a3e56', skyBot: '#48607a', sun: '#b8d0e0', sunGlow: 'rgba(160,200,230,.25)', cloud: '#3a4e66',
             hillFar: '#3a4e68', hillMid: '#283a52', hillNear: '#1a2838', tree: '#18263a', tree2: '#263a52',
             groundTop: '#4c5c6c', groundBody: '#2e3c4c', groundBody2: '#1e2834', groundEdge: '#8eaac0',
             platTop: '#6c7e90', platBody: '#3a4a5c', platEdge: '#9ab4c8', accent: '#ffd45a', fog: 'rgba(140,170,200,.22)', sea: '#283c58', sea2: '#3e5676' } },
    /* ── ③ 설산 · 화산 최종 기지 ── */
    { n: 11, biome: 2, bname: '설산 화산 최종 기지', tname: '설원 아침', name: '설원 아침 기지', deco: 'pines', weather: 'clear',
      pal: { skyTop: '#63b2f0', skyMid: '#b4e0ff', skyBot: '#f4fcff', sun: '#ffffff', sunGlow: 'rgba(255,255,255,.55)', cloud: '#ffffff',
             hillFar: '#bcdcf0', hillMid: '#90bade', hillNear: '#6a98c2', tree: '#2e5a72', tree2: '#4a7e96',
             groundTop: '#f4fbff', groundBody: '#bcd8ec', groundBody2: '#8eaed0', groundEdge: '#ffffff',
             platTop: '#a8d2f0', platBody: '#5f86ad', platEdge: '#e6f6ff', accent: '#ff7a5a', fog: 'rgba(230,245,255,.12)' } },
    { n: 12, biome: 2, bname: '설산 화산 최종 기지', tname: '블리자드', name: '블리자드 능선', deco: 'pines', weather: 'snow',
      pal: { skyTop: '#7e96b0', skyMid: '#a8bece', skyBot: '#dae6ef', sun: '#eef6ff', sunGlow: 'rgba(240,250,255,.35)', cloud: '#b8c8d8',
             hillFar: '#a6bccc', hillMid: '#7e98ae', hillNear: '#5c7890', tree: '#2e4a60', tree2: '#4a6a80',
             groundTop: '#e8f0f6', groundBody: '#a8bccd', groundBody2: '#7e96aa', groundEdge: '#ffffff',
             platTop: '#b8d2e6', platBody: '#6486a0', platEdge: '#f0f8ff', accent: '#7df3ff', fog: 'rgba(220,235,255,.28)' } },
    { n: 13, biome: 2, bname: '설산 화산 최종 기지', tname: '현무암 협곡', name: '현무암 협곡', deco: 'basalt', weather: 'embers',
      pal: { skyTop: '#262636', skyMid: '#463648', skyBot: '#8a4a3a', sun: '#ffb86a', sunGlow: 'rgba(255,150,80,.4)', cloud: '#5a4450',
             hillFar: '#4c3c48', hillMid: '#342a32', hillNear: '#1e181d', tree: '#2a2228', tree2: '#3e343c',
             groundTop: '#5e545c', groundBody: '#3a3238', groundBody2: '#262024', groundEdge: '#ff8a3d',
             platTop: '#6e5e64', platBody: '#3a3036', platEdge: '#c8a088', accent: '#ff7a2e', fog: 'rgba(255,120,60,.12)' } },
    { n: 14, biome: 2, bname: '설산 화산 최종 기지', tname: '용암 공장', name: '용암 공장', deco: 'factory', weather: 'embers',
      pal: { skyTop: '#28101e', skyMid: '#581a1a', skyBot: '#b03a1a', sun: '#ffb02e', sunGlow: 'rgba(255,120,40,.5)', cloud: '#6a2a20',
             hillFar: '#5c2622', hillMid: '#3c1614', hillNear: '#240c0c', tree: '#2a1210', tree2: '#42201c',
             groundTop: '#4e3e3e', groundBody: '#2e2222', groundBody2: '#1c1414', groundEdge: '#ff7a2e',
             platTop: '#7e5e4c', platBody: '#3e2a24', platEdge: '#ffb06a', accent: '#ffb02e', fog: 'rgba(255,90,40,.14)', lava: true } },
    { n: 15, biome: 2, bname: '설산 화산 최종 기지', tname: '최후의 요새', name: '최후의 요새', deco: 'fortress', weather: 'embers',
      pal: { skyTop: '#120a1c', skyMid: '#38102e', skyBot: '#8a1a2a', sun: '#ff4a5a', sunGlow: 'rgba(255,70,90,.45)', cloud: '#4a1a2c',
             hillFar: '#3c1a2e', hillMid: '#26101e', hillNear: '#160a12', tree: '#241020', tree2: '#3a1a30',
             groundTop: '#3e3844', groundBody: '#24202a', groundBody2: '#16141a', groundEdge: '#ffd45a',
             platTop: '#5e4e5e', platBody: '#2e2630', platEdge: '#b89a6a', accent: '#ffd45a', fog: 'rgba(255,60,80,.14)', stars: true } }
  ];

  /* ═══════════════════════════════════════════════════════════════
     지형 구역 (스테이지별) — 다리 위(bridge) · 산속(mountain) · 지하 벙커(cave)
     [종류, 시작 x, 끝 x] — 보스 아레나(arenaTrigger=length-1130) 앞에서 끝난다.
     스테이지 1~3에서 세 지형을 모두 보여 주고, 4~15는 조합을 바꿔가며 이어진다.
     ═══════════════════════════════════════════════════════════════ */
  var ZONE_NAMES = { bridge: '다리 위', mountain: '산속 협곡', cave: '지하 벙커' };
  var STAGE_ZONES = {
    1:  [['mountain', 820, 1370], ['bridge', 1410, 1950], ['cave', 1990, 2485]],
    2:  [['bridge', 820, 1370], ['cave', 1410, 1960], ['mountain', 2000, 2615]],
    3:  [['cave', 820, 1390], ['mountain', 1430, 2090], ['bridge', 2130, 2745]],
    4:  [['mountain', 820, 1480], ['bridge', 1520, 2180], ['cave', 2220, 2875]],
    5:  [['bridge', 820, 1510], ['cave', 1550, 2250], ['mountain', 2290, 3005]],
    6:  [['cave', 820, 1560], ['mountain', 1600, 2320], ['bridge', 2360, 3135]],
    7:  [['bridge', 820, 1590], ['mountain', 1630, 2400], ['cave', 2440, 3265]],
    8:  [['mountain', 820, 1630], ['cave', 1670, 2440], ['bridge', 2480, 3395]],
    9:  [['bridge', 820, 1650], ['cave', 1690, 2460], ['mountain', 2500, 3525]],
    10: [['cave', 820, 1650], ['bridge', 1690, 2460], ['mountain', 2500, 3200], ['cave', 3240, 3655]],
    11: [['mountain', 820, 1660], ['cave', 1700, 2480], ['bridge', 2520, 3340], ['mountain', 3380, 3785]],
    12: [['bridge', 820, 1680], ['mountain', 1720, 2500], ['cave', 2540, 3360], ['bridge', 3400, 3915]],
    13: [['cave', 820, 1690], ['bridge', 1730, 2510], ['mountain', 2550, 3380], ['cave', 3420, 4045]],
    14: [['mountain', 820, 1700], ['bridge', 1740, 2520], ['cave', 2560, 3400], ['bridge', 3440, 4175]],
    15: [['cave', 820, 1700], ['mountain', 1740, 2520], ['bridge', 2560, 3400], ['cave', 3440, 4305]]
  };

  /* ═══════════════════════════════════════════════════════════════
     무기 4종 — 기본 소총 → 헤비 머신건(H) → 샷건(S) → 플라즈마(L)
     ═══════════════════════════════════════════════════════════════ */
  var WEAPONS = [
    { key: 'R', name: '기본 소총', short: 'RIFLE', cd: 0.155, dmg: 13, spd: 1000, maxAmmo: Infinity, pellets: 1, spread: 0.015, life: 1.3, color: '#ffe27a', glow: 'rgba(255,226,122,.5)', bw: 20, bh: 5, pierce: 0 },
    { key: 'H', name: '헤비 머신건', short: 'MACHINE', cd: 0.066, dmg: 8, spd: 1180, maxAmmo: 240, pellets: 1, spread: 0.075, life: 1.1, color: '#7df3ff', glow: 'rgba(125,243,255,.5)', bw: 22, bh: 5, pierce: 0 },
    { key: 'S', name: '샷건', short: 'SHOTGUN', cd: 0.52, dmg: 11, spd: 880, maxAmmo: 48, pellets: 6, spread: 0.26, life: 0.4, color: '#ffb44d', glow: 'rgba(255,180,77,.5)', bw: 12, bh: 6, pierce: 0 },
    { key: 'L', name: '플라즈마 레이저', short: 'PLASMA', cd: 0.2, dmg: 32, spd: 1550, maxAmmo: 130, pellets: 1, spread: 0.0, life: 1.0, color: '#ff6cf0', glow: 'rgba(255,108,240,.55)', bw: 30, bh: 7, pierce: 3 }
  ];

  /* ═══════════════════════════════════════════════════════════════
     적 유닛 정의
     ═══════════════════════════════════════════════════════════════ */
  var ENEMY = {
    trooper: { hp: 32, w: 30, h: 54, score: 100, spd: 88, dmg: 9,  fly: false, fireCd: [1.5, 2.4], bspd: 400, sway: 0 },
    shield:  { hp: 78, w: 46, h: 58, score: 160, spd: 52, dmg: 10, fly: false, fireCd: [2.6, 3.6], bspd: 380, shieldHits: SHIELD_HITS },
    bazooka: { hp: 48, w: 42, h: 56, score: 170, spd: 0,  dmg: 20, fly: false, fireCd: [2.6, 3.4], bspd: 360 },
    drone:   { hp: 24, w: 40, h: 26, score: 120, spd: 150, dmg: 9, fly: true,  fireCd: [1.4, 2.2], bspd: 420 },
    jeep:    { hp: 118, w: 94, h: 56, score: 210, spd: 235, dmg: 16, fly: false, fireCd: [1.2, 1.8], bspd: 520 },
    tank:    { hp: 220, w: 122, h: 72, score: 320, spd: 46,  dmg: 20, fly: false, fireCd: [2.3, 2.9], bspd: 430 },
    turret:  { hp: 76, w: 56, h: 52, score: 210, spd: 0,   dmg: 10, fly: false, fireCd: [2.3, 2.9], bspd: 470 },
    bomber:  { hp: 70, w: 116, h: 40, score: 260, spd: 260, dmg: 18, fly: true,  fireCd: [0.55, 0.75], bspd: 0 },
    heli:    { hp: 150, w: 126, h: 66, score: 360, spd: 120, dmg: 12, fly: true,  fireCd: [1.3, 1.9], bspd: 480 }
  };
  var ENEMY_NAMES = { trooper: '보병', shield: '방패병', bazooka: '바주카병', drone: '드론', jeep: '장갑 지프', tank: '중전차', turret: '포대', bomber: '공중 폭격기', heli: '공격 헬기' };

  /* ═══════════════════════════════════════════════════════════════
     스테이지별 고유 보스 15종
     move: ground(지면) | hover(공중) | fly(상공 왕복)
     patterns: { t:종류, cd:쿨다운(초), ph:최소 페이즈, n:개수 }
     ═══════════════════════════════════════════════════════════════ */
  var BOSSES = [
    { stage: 1,  name: '그린 타이탄', kind: 'tank', move: 'ground', w: 190, h: 112, hp: 380, col: '#3f9a4e', col2: '#1c4a2c', trim: '#ffd45a',
      patterns: [{ t: 'shell', cd: 2.1, ph: 1, n: 1 }, { t: 'burst', cd: 3.0, ph: 1, n: 3 }, { t: 'charge', cd: 6.5, ph: 2 }] },
    { stage: 2,  name: '블리츠 레일', kind: 'train', move: 'ground', w: 260, h: 124, hp: 470, col: '#5b6f86', col2: '#263244', trim: '#e0443c',
      patterns: [{ t: 'burst', cd: 1.9, ph: 1, n: 4 }, { t: 'shell', cd: 2.8, ph: 1, n: 2 }, { t: 'sweep', cd: 4.0, ph: 2, n: 5 }] },
    { stage: 3,  name: '선셋 스팅어', kind: 'heli', move: 'hover', w: 196, h: 104, hp: 530, col: '#ff8c42', col2: '#2b2b3a', trim: '#ffe27a',
      patterns: [{ t: 'rocket', cd: 2.2, ph: 1, n: 2 }, { t: 'burst', cd: 2.6, ph: 1, n: 4 }, { t: 'bomb', cd: 4.2, ph: 2, n: 3 }] },
    { stage: 4,  name: '스톰 워커', kind: 'walker', move: 'ground', w: 200, h: 154, hp: 610, col: '#2e8f86', col2: '#173c42', trim: '#d9e4e8',
      patterns: [{ t: 'burst', cd: 1.8, ph: 1, n: 4 }, { t: 'rocket', cd: 3.0, ph: 1, n: 1 }, { t: 'spawn', cd: 7.0, ph: 2, minion: 'drone', n: 2 }, { t: 'sweep', cd: 4.4, ph: 2, n: 5 }] },
    { stage: 5,  name: '포대왕 모르타', kind: 'artillery', move: 'ground', w: 214, h: 126, hp: 690, col: '#6b4b8a', col2: '#2c1e44', trim: '#ffd45a',
      patterns: [{ t: 'shell', cd: 2.4, ph: 1, n: 3 }, { t: 'mine', cd: 5.2, ph: 1, n: 2 }, { t: 'sweep', cd: 3.8, ph: 2, n: 7 }, { t: 'spawn', cd: 8.0, ph: 2, minion: 'trooper', n: 2 }] },
    { stage: 6,  name: '골든 스콜피온', kind: 'tank', move: 'ground', w: 204, h: 114, hp: 770, col: '#e0a52e', col2: '#7a4a10', trim: '#fff1a8',
      patterns: [{ t: 'shell', cd: 2.0, ph: 1, n: 2 }, { t: 'burst', cd: 2.7, ph: 1, n: 4 }, { t: 'charge', cd: 5.6, ph: 2 }, { t: 'sweep', cd: 4.6, ph: 2, n: 6 }] },
    { stage: 7,  name: '사이렌 워커', kind: 'walker', move: 'ground', w: 204, h: 154, hp: 850, col: '#c9954a', col2: '#3a2a1a', trim: '#7df3ff',
      patterns: [{ t: 'sweep', cd: 3.4, ph: 1, n: 6 }, { t: 'spawn', cd: 7.2, ph: 1, minion: 'trooper', n: 2 }, { t: 'flame', cd: 3.8, ph: 2 }, { t: 'rocket', cd: 3.0, ph: 2, n: 2 }] },
    { stage: 8,  name: '포트 캐논', kind: 'artillery', move: 'ground', w: 224, h: 132, hp: 930, col: '#b0553a', col2: '#40201a', trim: '#ffd9a0',
      patterns: [{ t: 'shell', cd: 2.2, ph: 1, n: 2 }, { t: 'rocket', cd: 2.9, ph: 1, n: 2 }, { t: 'laser', cd: 5.0, ph: 2 }, { t: 'burst', cd: 2.4, ph: 2, n: 5 }] },
    { stage: 9,  name: '나이트 타이드', kind: 'sub', move: 'ground', w: 244, h: 112, hp: 1010, col: '#1f3a6e', col2: '#0c1830', trim: '#7df3ff',
      patterns: [{ t: 'missile', cd: 3.0, ph: 1, n: 3 }, { t: 'sweep', cd: 3.8, ph: 1, n: 6 }, { t: 'mine', cd: 4.8, ph: 2, n: 3 }, { t: 'burst', cd: 2.2, ph: 2, n: 4 }] },
    { stage: 10, name: '스톰 브링어', kind: 'bomber', move: 'fly', w: 280, h: 112, hp: 1090, col: '#4a3a7a', col2: '#1e1638', trim: '#ffd45a',
      patterns: [{ t: 'bomb', cd: 2.0, ph: 1, n: 4 }, { t: 'laser', cd: 5.2, ph: 1 }, { t: 'burst', cd: 2.2, ph: 2, n: 5 }, { t: 'sweep', cd: 4.2, ph: 2, n: 7 }] },
    { stage: 11, name: '프로스트 베헤몬', kind: 'tank', move: 'ground', w: 214, h: 122, hp: 1170, col: '#dbe9f5', col2: '#3a6a9a', trim: '#ff7a5a',
      patterns: [{ t: 'shell', cd: 2.0, ph: 1, n: 2 }, { t: 'burst', cd: 2.4, ph: 1, n: 5 }, { t: 'spawn', cd: 7.0, ph: 2, minion: 'trooper', n: 3 }, { t: 'charge', cd: 5.4, ph: 2 }] },
    { stage: 12, name: '아이스 클로', kind: 'heli', move: 'hover', w: 204, h: 108, hp: 1250, col: '#9fdcff', col2: '#1a3a5a', trim: '#ffffff',
      patterns: [{ t: 'rocket', cd: 2.0, ph: 1, n: 2 }, { t: 'bomb', cd: 3.6, ph: 1, n: 3 }, { t: 'laser', cd: 4.8, ph: 2 }, { t: 'sweep', cd: 3.8, ph: 2, n: 7 }] },
    { stage: 13, name: '바실리스크 Mk-2', kind: 'walker', move: 'ground', w: 214, h: 160, hp: 1330, col: '#3c3c48', col2: '#18181f', trim: '#ff7a2e',
      patterns: [{ t: 'burst', cd: 1.7, ph: 1, n: 5 }, { t: 'flame', cd: 3.4, ph: 1 }, { t: 'charge', cd: 4.8, ph: 2 }, { t: 'sweep', cd: 3.6, ph: 2, n: 7 }, { t: 'spawn', cd: 8.0, ph: 2, minion: 'drone', n: 2 }] },
    { stage: 14, name: '마그마 크러셔', kind: 'flame', move: 'ground', w: 214, h: 128, hp: 1410, col: '#a62a1a', col2: '#3a0e0a', trim: '#ffb02e',
      patterns: [{ t: 'flame', cd: 2.8, ph: 1 }, { t: 'shell', cd: 2.2, ph: 1, n: 2 }, { t: 'sweep', cd: 3.6, ph: 2, n: 7 }, { t: 'mine', cd: 4.8, ph: 2, n: 3 }] },
    { stage: 15, name: '아이언 콜로서스', kind: 'colossus', move: 'ground', w: 272, h: 212, hp: 1620, col: '#4a5568', col2: '#1c2230', trim: '#ffd45a',
      patterns: [{ t: 'shell', cd: 2.2, ph: 1, n: 2 }, { t: 'burst', cd: 2.0, ph: 1, n: 5 }, { t: 'missile', cd: 3.4, ph: 2, n: 4 }, { t: 'laser', cd: 4.6, ph: 2 }, { t: 'spawn', cd: 8.5, ph: 2, minion: 'drone', n: 2 }, { t: 'bomb', cd: 4.2, ph: 3, n: 4 }, { t: 'sweep', cd: 3.2, ph: 3, n: 9 }] }
  ];

  /* ═══════════════════════════════════════════════════════════════
     자동 저장 (steelranger_save_v1)
     ═══════════════════════════════════════════════════════════════ */
  function blankProg() { return { unlocked: 1, stars: {}, best: {} }; }
  function blankSave() {
    return { v: 1, diff: 'normal', autoFire: false, lastStage: 1, byDiff: { easy: blankProg(), normal: blankProg(), hard: blankProg() } };
  }
  function loadSave() {
    var s = null;
    try { s = Arcade.storage.get(SAVE_KEY, null); } catch (e) { s = null; }
    if (!s || typeof s !== 'object' || s.v !== 1) s = blankSave();
    if (DIFF_ORDER.indexOf(s.diff) < 0) s.diff = 'normal';
    s.autoFire = false;   /* 2026-12-26: 자동사격 제거 — 좌클릭(꾹)/Space 로 발사 */
    s.lastStage = clamp(s.lastStage | 0 || 1, 1, 15);
    if (!s.byDiff || typeof s.byDiff !== 'object') s.byDiff = {};
    for (var i = 0; i < DIFF_ORDER.length; i++) {
      var d = s.byDiff[DIFF_ORDER[i]];
      if (!d || typeof d !== 'object') d = s.byDiff[DIFF_ORDER[i]] = blankProg();
      d.unlocked = clamp(d.unlocked | 0 || 1, 1, 15);
      if (!d.stars || typeof d.stars !== 'object') d.stars = {};
      if (!d.best || typeof d.best !== 'object') d.best = {};
    }
    return s;
  }

  /* ═══════════════════════════════════════════════════════════════
     스타일 (게임 전용 · 기존 css/style.css는 건드리지 않는다)
     ═══════════════════════════════════════════════════════════════ */
  function injectStyle() {
    if (document.getElementById('sr-style')) return;
    var st = document.createElement('style');
    st.id = 'sr-style';
    st.textContent = [
      '.sr-root{width:100%;display:flex;flex-direction:column;align-items:center;gap:10px;position:relative}',
      '.sr-stage-wrap{position:relative;width:100%;max-width:1000px;aspect-ratio:16/9;border-radius:16px;overflow:hidden;border:4px solid #263450;box-shadow:0 0 0 2px rgba(255,200,110,.35),0 16px 34px rgba(0,10,40,.5);background:#0d1526;touch-action:none;user-select:none;-webkit-user-select:none}',
      '.sr-stage-wrap.sr-menu-mode{aspect-ratio:auto;min-height:470px}',
      '.sr-stage-wrap.sr-menu-mode .sr-canvas{position:absolute;inset:0;width:100%;height:100%}',
      '.sr-canvas{position:relative;z-index:1;width:100%;height:100%;display:block;touch-action:none}',
      '.sr-overlay{position:absolute;inset:0;z-index:8;display:none;flex-direction:column;align-items:center;justify-content:center;padding:clamp(8px,1.6vw,18px);color:#fff}',
      '.sr-overlay.show{display:flex;animation:srFade .2s ease}',
      '@keyframes srFade{from{opacity:0}to{opacity:1}}',
      '.sr-stage-wrap.sr-menu-mode .sr-overlay.sr-menu{position:relative;inset:auto;z-index:8;width:100%;background:none;padding:clamp(8px,1.5vw,16px)}',
      /* ── 타이틀/출격 화면 ── */
      '.sr-menu-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,0.8fr);gap:10px;width:100%;max-width:980px;align-items:start}',
      '.sr-menu-left{display:flex;flex-direction:column;gap:8px;min-width:0;text-align:left;padding:clamp(8px,1.4vw,14px) clamp(10px,1.6vw,18px);border-radius:18px;background:linear-gradient(180deg,rgba(10,20,44,.8),rgba(6,12,30,.88));border:2px solid rgba(255,196,110,.42);box-shadow:0 10px 28px rgba(0,6,30,.45),inset 0 1px 0 rgba(255,220,170,.2);backdrop-filter:blur(3px)}',
      '.sr-menu-right{min-height:40px}',
      '.sr-hero-space{display:none;width:100%;flex:0 0 auto}',
      '.sr-title-row{display:flex;align-items:center;gap:10px}',
      '.sr-logo{font-size:clamp(30px,4.6vw,52px);line-height:1;filter:drop-shadow(0 4px 8px rgba(0,10,40,.6))}',
      '.sr-h2{margin:0;font-size:clamp(26px,4.4vw,50px);font-weight:900;letter-spacing:-.02em;line-height:1;color:#fff;text-shadow:0 3px 0 #5a1414,0 0 22px rgba(255,90,70,.55);white-space:nowrap}',
      '.sr-h2 em{font-style:normal;color:#ffd34d}',
      '.sr-sub{margin:4px 0 0;font-size:clamp(10px,1.25vw,13px);font-weight:800;color:#ffd9a8;letter-spacing:.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.sr-sec{display:flex;flex-direction:column;gap:5px}',
      '.sr-seclbl{display:flex;align-items:center;justify-content:space-between;gap:8px;font-family:var(--mono);font-size:clamp(10px,1.1vw,11.5px);font-weight:900;letter-spacing:.04em;color:#ffe27a}',
      '.sr-seclbl small{font-family:var(--sans);font-weight:800;color:#d6c4a0;letter-spacing:0;font-size:clamp(9px,1.05vw,11px)}',
      '.sr-diffs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}',
      '.sr-diff{display:flex;flex-direction:column;align-items:center;gap:1px;padding:6px 4px 5px;border-radius:13px;border:2px solid rgba(255,200,130,.34);background:rgba(255,255,255,.08);color:#fff2e2;font:inherit;cursor:pointer;min-width:0;transition:transform .08s,border-color .12s,background .12s;min-height:48px}',
      '.sr-diff:hover{background:rgba(255,255,255,.16)}',
      '.sr-diff.sel{border-color:#fff3b0;background:linear-gradient(180deg,rgba(255,226,122,.34),rgba(255,120,40,.16));box-shadow:0 0 0 2px rgba(255,226,122,.28),0 4px 10px rgba(0,0,0,.3);transform:translateY(-1px)}',
      '.sr-diff b{font-size:clamp(13px,1.6vw,16px);font-weight:900;line-height:1.15;white-space:nowrap}',
      '.sr-diff small{font-size:clamp(8.5px,1vw,10px);color:#e2cfae;line-height:1.25;white-space:nowrap}',
      '.sr-diff .ic{font-size:clamp(13px,1.5vw,16px);line-height:1}',
      '.sr-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px}',
      '.sr-tile{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0;min-height:38px;padding:3px 2px 2px;border-radius:10px;border:2px solid rgba(255,210,150,.34);color:#fff;font:inherit;cursor:pointer;min-width:0;overflow:hidden;line-height:1.05}',
      '.sr-tile:hover{filter:brightness(1.12)}',
      '.sr-tile .n{font-family:var(--mono);font-size:clamp(12px,1.35vw,14px);font-weight:900;text-shadow:0 1px 2px rgba(0,0,0,.7)}',
      '.sr-tile .st{font-size:clamp(8px,0.95vw,10px);letter-spacing:-.05em;line-height:1.1;color:#ffe27a;text-shadow:0 1px 2px rgba(0,0,0,.7);white-space:nowrap}',
      '.sr-tile .bk{font-size:clamp(10px,1.1vw,12px);line-height:1}',
      '.sr-tile.t0{background:linear-gradient(160deg,#3f9a5e,#1a4a34)}',
      '.sr-tile.t1{background:linear-gradient(160deg,#d9a04a,#7a4a20)}',
      '.sr-tile.t2{background:linear-gradient(160deg,#5a86b8,#26364e)}',
      '.sr-tile.sel{border-color:#fff3b0;box-shadow:0 0 0 2px #ffd34d,0 0 14px rgba(255,200,60,.7);transform:scale(1.04);z-index:1}',
      '.sr-tile.locked{filter:grayscale(.75) brightness(.62);cursor:not-allowed}',
      '.sr-tile.cleared::after{content:\'\';position:absolute;right:3px;top:3px;width:7px;height:7px;border-radius:50%;background:#5dff9a;box-shadow:0 0 6px #5dff9a}',
      '.sr-actions{display:flex;gap:7px;flex-wrap:wrap;align-items:stretch}',
      '.sr-startbtn{flex:1 1 190px;min-height:48px;padding:8px 18px;border-radius:999px;font-size:clamp(14px,1.9vw,18px);font-weight:900;border:2px solid #fff3c4;background:linear-gradient(180deg,#ffe88f 0%,#ffc83d 48%,#ff9f1c 100%);color:#2a1602;box-shadow:0 4px 0 #94500a,0 8px 16px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.7);cursor:pointer;white-space:nowrap}',
      '.sr-startbtn:hover{filter:brightness(1.06)}',
      '.sr-startbtn:active{transform:translateY(3px);box-shadow:0 1px 0 #94500a}',
      '.sr-minibtn{min-height:48px;padding:8px 12px;border-radius:999px;font-size:clamp(11px,1.3vw,13px);font-weight:900;border:2px solid rgba(255,210,150,.5);background:rgba(255,255,255,.1);color:#fff2e2;cursor:pointer;white-space:nowrap}',
      '.sr-minibtn:hover{background:rgba(255,255,255,.2)}',
      '.sr-minibtn.on{border-color:#8dffc0;color:#c8ffe2;background:rgba(60,220,140,.18)}',
      '.sr-optrow{display:flex;gap:6px;flex-wrap:wrap;align-items:center;font-size:clamp(10px,1.2vw,12px);color:#f0dcc0;font-weight:800}',
      /* ── 결과 화면 ── */
      '.sr-overlay.sr-result{background:radial-gradient(ellipse at 50% 40%,rgba(30,14,10,.78),rgba(12,6,4,.92));justify-content:center;padding:12px}',
      '.sr-rescard{width:min(100%,560px);display:flex;flex-direction:column;align-items:center;gap:7px;padding:14px 16px 16px;border-radius:20px;background:linear-gradient(180deg,rgba(44,24,14,.94),rgba(22,12,8,.97));border:2px solid rgba(255,200,120,.5);box-shadow:0 14px 34px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,225,180,.25);text-align:center}',
      '.sr-restitle{margin:0;font-size:clamp(24px,4.4vw,44px);font-weight:900;line-height:1.05;letter-spacing:-.01em;color:#ffe27a;text-shadow:0 3px 0 #7a3c00,0 0 22px rgba(255,200,60,.65)}',
      '.sr-restitle.over{color:#ff8a9a;text-shadow:0 3px 0 #5a0c1a,0 0 22px rgba(255,70,100,.6)}',
      '.sr-restitle.all{color:#c8fff0;text-shadow:0 3px 0 #0c5a52,0 0 24px rgba(80,255,210,.7)}',
      '.sr-resstars{font-size:clamp(24px,4vw,40px);letter-spacing:.08em;line-height:1;color:#ffe27a;text-shadow:0 0 18px rgba(255,200,60,.7)}',
      '.sr-resstars .off{color:rgba(255,255,255,.18);text-shadow:none}',
      '.sr-resstats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;width:100%;margin-top:2px}',
      '.sr-resstat{padding:6px 4px;border-radius:12px;background:rgba(255,255,255,.08);border:2px solid rgba(255,200,130,.3)}',
      '.sr-resstat small{display:block;font-family:var(--mono);font-size:9.5px;font-weight:800;color:#e2c9a4;letter-spacing:.03em}',
      '.sr-resstat b{display:block;font-size:clamp(14px,2vw,20px);font-weight:900;color:#fff;line-height:1.25;white-space:nowrap}',
      '.sr-resstat b.newrec{color:#8dffc0}',
      '.sr-resbtns{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:5px}',
      '.sr-resbtns button{min-height:46px;padding:8px 18px;border-radius:999px;font-size:clamp(13px,1.6vw,16px);font-weight:900;cursor:pointer;white-space:nowrap}',
      '.sr-rbtn-p{background:linear-gradient(180deg,#ffe88f 0%,#ffc83d 48%,#ff9f1c 100%);border:2px solid #fff3c4;color:#2a1602;box-shadow:0 4px 0 #94500a}',
      '.sr-rbtn-p:hover{filter:brightness(1.06)}',
      '.sr-rbtn-s{background:rgba(255,255,255,.1);border:2px solid rgba(255,210,150,.5);color:#fff2e2}',
      '.sr-rbtn-s:hover{background:rgba(255,255,255,.2)}',
      /* ── 모바일 터치 조작 ── */
      '.sr-touch{display:none;z-index:6;align-items:center;justify-content:space-between;gap:6px;width:100%;padding:8px 10px;box-sizing:border-box;background:linear-gradient(180deg,rgba(14,20,42,.96),rgba(8,12,28,.99));border-top:2px solid rgba(255,180,110,.4);touch-action:none;user-select:none;-webkit-user-select:none}',
      '.sr-pad{display:grid;grid-template-columns:repeat(2,52px);grid-template-rows:repeat(2,52px);gap:6px;align-items:center;justify-items:center}',
      '.sr-dbtn{width:52px;height:52px;border-radius:50%;border:2.5px solid rgba(255,220,170,.65);background:radial-gradient(circle at 38% 30%,rgba(255,255,255,.28),rgba(60,80,120,.55));color:#fff;font:inherit;font-weight:900;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1;cursor:pointer;touch-action:none;padding:0;-webkit-tap-highlight-color:transparent}',
      '.sr-dbtn b{font-size:17px}',
      '.sr-dbtn i{font-style:normal;font-size:8.5px;font-weight:800;opacity:.85;margin-top:1px}',
      '.sr-dbtn.pn-down{grid-column:1;grid-row:1}.sr-dbtn.pn-jump{grid-column:2;grid-row:1}.sr-dbtn.pn-left{grid-column:1;grid-row:2}.sr-dbtn.pn-right{grid-column:2;grid-row:2}',
      '.sr-dbtn:active,.sr-dbtn.down{transform:translateY(2px);filter:brightness(1.25);border-color:#fff3b0}',
      '.sr-tbtns{display:flex;align-items:flex-end;gap:7px}',
      '.sr-tbtn{pointer-events:auto;touch-action:none;width:54px;height:54px;border-radius:50%;border:3px solid #fff6d0;display:flex;flex-direction:column;align-items:center;justify-content:center;font:inherit;font-weight:900;line-height:1;box-shadow:0 4px 0 rgba(0,0,0,.45),0 6px 12px rgba(0,0,0,.35);cursor:pointer;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;padding:0}',
      '.sr-tbtn:active,.sr-tbtn.down{transform:translateY(3px);box-shadow:0 1px 0 rgba(0,0,0,.45)}',
      '.sr-tbtn b{font-size:11.5px;letter-spacing:.02em}',
      '.sr-tbtn i{font-style:normal;font-size:9px;font-weight:800;opacity:.92;margin-top:1px}',
      '.sr-tbtn.fire{width:68px;height:68px;background:radial-gradient(circle at 35% 28%,#d8fbff,#33a8ff 60%,#1250b0);color:#04203e}',
      '.sr-tbtn.fire b{font-size:15px}',
      '.sr-tbtn.bomb{background:radial-gradient(circle at 35% 28%,#ffe9a0,#ffab24 60%,#b05a00);color:#3a1c00}',
      '.sr-tbtn.roll{background:radial-gradient(circle at 35% 28%,#ffd0d8,#ff5a7a 60%,#a01030);color:#fff}',
      '.sr-tbtn.cool{filter:grayscale(.8) brightness(.7)}',
      /* ── PC 우측 조작 안내 ── */
      '.sr-side{display:none;flex-direction:column;gap:7px;flex:0 0 186px;width:186px;padding:10px 11px;border-radius:14px;background:linear-gradient(180deg,rgba(44,24,14,.92),rgba(26,14,10,.95));border:2px solid rgba(255,200,120,.5);box-shadow:0 6px 16px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,220,170,.25);color:#fff2e2}',
      '.sr-root.sr-wide{flex-direction:row;align-items:flex-start;justify-content:center;gap:12px}',
      '.sr-root.sr-wide .sr-side{display:flex}',
      '.sr-root.sr-wide .sr-stage-wrap{flex:1 1 auto;width:auto;min-width:0;max-width:100%;height:clamp(340px,calc(100dvh - 218px),820px)}',
      '.sr-root.sr-wide .sr-stage-wrap.sr-menu-mode{height:auto;aspect-ratio:auto;min-height:470px}',
      '.sr-sideh{margin:0;font-size:12.5px;font-weight:900;color:#ffe27a;letter-spacing:.01em;text-shadow:0 0 10px rgba(255,200,61,.45);white-space:nowrap}',
      '.sr-hint{display:flex;flex-direction:column;align-items:stretch;gap:6px;margin:0;text-align:left;font-size:12px;color:#ffeede;line-height:1.35}',
      '.sr-krow{display:flex;align-items:center;flex-wrap:wrap;gap:4px}',
      '.sr-krow .kbd{font-size:11px;padding:1px 5px}',
      '.sr-krow em{font-style:normal;color:#fff;font-weight:900;margin-left:2px}',
      '.sr-sidenote{margin:2px 0 0;padding-top:6px;border-top:1px dashed rgba(255,200,150,.35);font-size:10.5px;line-height:1.5;color:#f0d6b8}',
      /* ── sr10: 콤팩트 1줄 조작 키 알약 — 우측 PC 패널(.sr-side)이 숨겨질 때만. 터치 전용 모바일은 숨김. 캔버스 크기·위치는 0px도 바꾸지 않는다 ── */
      '.sr-keypill{display:none;position:absolute;left:9px;top:56px;z-index:5;padding:3px 11px;border-radius:999px;background:rgba(24,12,6,.62);border:1px solid rgba(255,200,120,.42);box-shadow:0 2px 10px rgba(0,0,0,.32);color:#fff2e2;font-size:11px;font-weight:800;line-height:1.35;letter-spacing:.01em;white-space:nowrap;pointer-events:none;max-width:calc(100% - 18px);overflow:hidden;text-overflow:ellipsis;text-shadow:0 1px 2px rgba(0,0,0,.8);-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px)}',
      '.sr-keypill b{color:#ffe27a;font-weight:900;letter-spacing:.02em}',
      '.sr-keypill i{font-style:normal;color:rgba(255,215,170,.55);margin:0 1px}',
      'body:not(.fs-on):not(.game-zoomed) .sr-root:not(.sr-wide) .sr-stage-wrap:not(.sr-menu-mode):not(:has(.sr-overlay.show)) .sr-keypill{display:inline-block}',
      'body.game-paused .sr-keypill{display:none !important}',
      '@media (hover:none) and (pointer:coarse){.sr-keypill{display:none !important}}',
      /* 큰 화면(전체화면·줌): 캔버스 바깥 아래 한 줄을 알약으로 (줄 높이·상단 여백·글자 크기는 종전 그대로 → 캔버스 크기 변화 없음) */
      '#game-view:fullscreen:has(.sr-root) #game-guide.one-line,body.fs-on:has(.sr-root) #game-view:fullscreen #game-guide.one-line,body.game-zoomed:has(.sr-root:not(.sr-wide)) #game-view #game-guide.one-line{display:flex !important;width:fit-content !important;max-width:calc(100% - 12px) !important;margin-left:auto !important;margin-right:auto !important;padding-left:14px !important;padding-right:14px !important;border-style:solid !important;border-radius:999px !important;background:rgba(24,12,6,.62) !important;box-shadow:0 2px 10px rgba(0,0,0,.32) !important;color:#fff2e2 !important}',
      '#game-view:fullscreen:has(.sr-root) #game-guide.one-line .guide-line,body.fs-on:has(.sr-root) #game-view:fullscreen #game-guide.one-line .guide-line,body.game-zoomed:has(.sr-root:not(.sr-wide)) #game-view #game-guide.one-line .guide-line{display:inline-block !important;max-width:100% !important;min-width:0 !important;white-space:nowrap !important;overflow:hidden !important;text-overflow:ellipsis !important}',
      '#game-view:fullscreen:has(.sr-root) #game-guide.one-line b,body.fs-on:has(.sr-root) #game-view:fullscreen #game-guide.one-line b,body.game-zoomed:has(.sr-root:not(.sr-wide)) #game-view #game-guide.one-line b{color:#ffe27a !important;font-weight:900 !important}',
      /* 터치 전용 모바일: 알약 숨김 (큰 화면에서는 줄 자리 높이는 그대로 두고 투명 처리 → 캔버스 크기 변화 없음) */
      '@media (hover:none) and (pointer:coarse){#game-view:fullscreen:has(.sr-root) #game-guide.one-line,body.fs-on:has(.sr-root) #game-view:fullscreen #game-guide.one-line,body.game-zoomed:has(.sr-root:not(.sr-wide)) #game-view #game-guide.one-line{visibility:hidden !important;background:none !important;border-color:transparent !important;box-shadow:none !important}}',
      /* ── 화면 크기 대응 ── */
      'body.in-game .sr-stage-wrap{max-width:100%}',
      '#game-view:fullscreen .sr-root.sr-wide .sr-stage-wrap:not(.sr-menu-mode),body.game-zoomed .sr-root.sr-wide .sr-stage-wrap:not(.sr-menu-mode){width:100%;height:clamp(360px,calc(100dvh - 148px),900px);max-width:100%}',
      '#game-view:fullscreen .sr-side,body.game-zoomed .sr-side{display:none}',
      '#game-view:fullscreen .sr-root.sr-wide,body.game-zoomed .sr-root.sr-wide{flex-direction:column;align-items:center}',
      '#game-view:has(.sr-root) #game-guide{display:none}',
      /* 넓은 화면 + 터치 기기: 캔버스 위 오버레이 */
      '@media (hover:none) and (pointer:coarse) and (min-width:861px){',
      '  .sr-touch{display:flex;position:absolute;left:0;right:0;bottom:0;z-index:6;background:linear-gradient(180deg,rgba(10,16,34,0),rgba(8,12,28,.78));border-top:none;pointer-events:none;padding:6px 10px}',
      '  .sr-touch .sr-dbtn,.sr-touch .sr-tbtn{pointer-events:auto}',
      '}',
      '@media (max-width:860px){',
      '  .sr-root.sr-wide{flex-direction:column;align-items:center}',
      '  .sr-side{display:none !important}',
      '  .sr-stage-wrap{aspect-ratio:auto;max-width:100%;display:flex;flex-direction:column}',
      '  .sr-stage-wrap .sr-canvas{aspect-ratio:4/3;height:auto;width:100%;flex:0 0 auto}',
      '  .sr-stage-wrap.sr-menu-mode .sr-canvas{position:absolute;inset:0;width:100%;height:100%;aspect-ratio:auto}',
      '  .sr-stage-wrap.sr-menu-mode .sr-touch{display:none}',
      '  .sr-touch{display:flex;flex:0 0 auto}',
      '  body.in-game .sr-stage-wrap{max-width:100%}',
      '  #game-view:fullscreen .sr-stage-wrap,body.game-zoomed .sr-stage-wrap{max-width:100%}',
      '  .sr-menu-grid{grid-template-columns:minmax(0,1fr);gap:6px}',
      '  .sr-menu-right{display:none}',
      '  .sr-hero-space{display:block;height:42vw;min-height:130px;max-height:210px}',
      '  .sr-menu-left{padding:10px 11px 12px;gap:7px}',
      '  .sr-h2{font-size:clamp(24px,7.4vw,36px)}',
      '  .sr-sub{font-size:10px}',
      '  .sr-tile{min-height:40px}',
      '  .sr-tile .n{font-size:13px}',
      '  .sr-startbtn{min-height:50px;font-size:16px}',
      '  .sr-resstats{grid-template-columns:repeat(2,minmax(0,1fr))}',
      '  .sr-resstat b{font-size:16px}',
      '  .sr-restitle{font-size:clamp(24px,7.4vw,34px)}',
      '}',
      '@media (max-width:400px){',
      '  .sr-pad{grid-template-columns:repeat(2,48px);grid-template-rows:repeat(2,48px);gap:5px}',
      '  .sr-dbtn{width:48px;height:48px}',
      '  .sr-tbtn{width:50px;height:50px}',
      '  .sr-tbtn.fire{width:62px;height:62px}',
      '  .sr-tbtns{gap:5px}',
      '}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ═══════════════════════════════════════════════════════════════
     게임 상태 · 스테이지 생성
     ═══════════════════════════════════════════════════════════════ */
  var VIEW = { W: W, H: 720, k: 1, aspect: 16 / 9 };
  var G = {
    status: 'menu', stageN: 1, diff: 'normal', autoFire: false, save: null, best: 0,
    keys: {}, uiHeld: { fire: false }, god: false, debugFreeze: false, freezeWaves: false,
    t: 0, time: 0, score: 0, kills: 0, powRescued: 0, cratesBroken: 0,
    camX: 0, camY: 0, stageLen: 4000, groundY: 600, stage: null, pal: null, stageName: '',
    slopes: [], slashes: [], slashSeq: 0,
    blockPlat: 0, blockCover: 0, blockLog: [], terrainG: 0, terrainC: 0, terrainLog: [],
    player: null, enemies: [], ebullets: [], bullets: [], grenades: [], explosions: [], pickups: [], crates: [],
    platforms: [], solids: [], particles: [], texts: [], freed: [], waves: [], waveIdx: 0, pendingSpawns: [], zones: [],
    boss: null, bossActive: false, bossDefeated: false, bossWarn: 0, arenaLock: false, arenaTrigger: 0,
    result: null, resultShown: false, banner: null, shake: 0, hurtFlash: 0, flashA: 0,
    spawnedCount: 0, totalToSpawn: 0, enemySeq: 0, crateSeq: 0, pickSeq: 0,
    clearT: 0, overT: 0, selectedStage: 1
  };
  var MENU = { heroX: W * 0.8, heroY: 0, heroS: 1 };

  function prog() { return G.save.byDiff[G.diff]; }
  function persist() { try { Arcade.storage.set(SAVE_KEY, G.save); } catch (e) {} }
  /* ── 지형 구역 조회 (다리 위 · 산속 · 지하 벙커) ── */
  function zoneAt(wx) {
    var zs = G.zones || [];
    for (var i = 0; i < zs.length; i++) if (wx >= zs[i].x0 && wx < zs[i].x1) return zs[i];
    return null;
  }
  /* 지하 벙커 천장(슬래브 아래끝)의 화면 y — 상단 HUD 슬립 바로 아래 (구간 밖은 0) */
  function caveCeilH() { return clamp(Math.round(VIEW.H * 0.085), 34, 62); }
  function undergroundCeilAt(wx) { var z = zoneAt(wx); return (z && z.type === 'cave') ? caveCeilH() : 0; }

  /* ═══════════════════════════════════════════════════════════════
     경사 지형 (오르막·내리막) — 구간별 선형 보간 고도
     G.slopes = [{ x: 월드 x, e: 기준 지면(G.groundY) 대비 고도 오프셋(음수=높음) }]
     ═══════════════════════════════════════════════════════════════ */
  function evalElev(nodes, wx) {
    if (!nodes || !nodes.length) return 0;
    var n = nodes.length;
    if (wx <= nodes[0].x) return nodes[0].e;
    if (wx >= nodes[n - 1].x) return nodes[n - 1].e;
    var lo = 0, hi = n - 1;
    while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (nodes[mid].x <= wx) lo = mid; else hi = mid; }
    var a = nodes[lo], b = nodes[hi], span = b.x - a.x;
    return span <= 0.0001 ? b.e : a.e + (b.e - a.e) * ((wx - a.x) / span);
  }
  /* 이 월드 x에서의 기준 지면 대비 고도 변화 (0 = 평지) */
  function slopeElevAt(wx) { return evalElev(G.slopes, wx); }
  /* 이 월드 x에서의 실제 지면 y (발밑 기준) */
  function groundYAt(wx) { return (G.groundY || 0) + slopeElevAt(wx); }

  /* 스테이지별 경사 노드 생성: 시작 지점·보스 아레나는 평평하게, 그 사이에 오르막·내리막 반복 */
  function buildSlopes(n, length, arenaTrigger) {
    var sr = mulberry32(9137 + n * 271);
    var upMax = 92;
    var downMax = Math.min(72, Math.max(34, Math.round(groundOffset() * 0.6)));
    var startX = 560;
    var endX = arenaTrigger - 330;        /* 이 지점부터 보스 아레나 끝까지 평지 */
    var nodes = [{ x: 0, e: 0 }, { x: startX, e: 0 }];
    var x = startX, e = 0, dir = 1, guard = 0;
    while (x < endX - 200 && guard++ < 40) {
      var run = Math.round(350 + sr() * 190);       /* 경사로 길이 350~540px */
      if (x + run > endX - 320) break;              /* 평지로 돌아올 여유를 남긴다 */
      if (run < 170) break;
      var up = dir > 0;
      var amp = up ? upMax * (0.76 + sr() * 0.24) : downMax * (0.78 + sr() * 0.22);
      e = Math.round((up ? -1 : 1) * amp);
      x += run;
      nodes.push({ x: x, e: e });
      /* 봉우리·골짜기 짧은 평탄 구간 */
      var plat = Math.round(56 + sr() * 84);
      if (x + plat < endX - 110) { x += plat; nodes.push({ x: x, e: e }); }
      dir = -dir;
    }
    /* 평지로 복귀 */
    if (e !== 0) {
      var back = Math.round(clamp(Math.abs(e) * 4.4, 200, 430));
      x = Math.min(endX, x + back);
      nodes.push({ x: x, e: 0 });
    }
    nodes.push({ x: Math.max(x + 120, arenaTrigger - 40), e: 0 });
    nodes.push({ x: length + 600, e: 0 });
    return nodes;
  }
  function addScore(base) { G.score += base * DIFFS[G.diff].scoreMul; }
  function addText(x, y, text, col, big) {
    G.texts.push({ x: x, y: y, vy: -58, life: 0.95, max: 0.95, text: text, col: col || '#fff', big: !!big });
    if (G.texts.length > 40) G.texts.shift();
  }
  function ebullet(x, y, vx, vy, o) {
    o = o || {};
    var etype = o.type || 'orb';
    /* sr7: 적 직사 탄(보병·드론·지프·터렛·전차 버스트·헬기·바주카·보스 보통탄·로켓·미사일)을 일괄 18% 감속. (방패병은 sr6부터 총알 없이 근접 공격만 한다) / 포탄(shell)·폭탄(bomb)·지뢰(mine)는 포물선·고정 이동이라 그대로 */
    var sm = (etype === 'shell' || etype === 'bomb' || etype === 'mine') ? 1 : EB_SPD_MUL;
    /* sr11: 총구가 지면에 묻혀 발사 즉시 자기 발밑 지형에 박히지 않도록 최소 발사 높이 보장 (지뢰·낙하 폭탄 제외) */
    if (etype !== 'mine' && etype !== 'bomb') {
      var sgy = groundYAt(x);
      if (y > sgy - 10) y = sgy - 10;
    }
    G.ebullets.push({
      x: x, y: y, vx: vx * sm, vy: vy * sm, r: o.r || 7, dmg: o.dmg || 9, type: etype, life: o.life || 4.5,
      grav: o.grav || 0, homing: o.homing || 0, spd: (o.spd || 0) * sm, explode: o.explode || 0, col: o.col || '#ff7a3d',
      fuse: o.fuse || 0, armed: o.armed || 0, spin: 0, dead: false
    });
    return G.ebullets[G.ebullets.length - 1];
  }

  /* ── 스테이지 생성 (시드 고정: 난이도·재도전과 무관하게 같은 맵) ── */
  function buildStage(n) {
    var st = STAGES[clamp(n, 1, 15) - 1];
    var rng = mulberry32(7919 + n * 131);
    var gy = VIEW.H - groundOffset();
    var length = 3700 + n * 130;
    var arenaTrigger = length - W + 150;
    var platforms = [], solids = [], crates = [], waves = [], decoBg = [];
    /* 경사 지형 노드 (오르막·내리막) — 이후 발판·장애물·상자 배치가 이 고도를 따른다 */
    var slopes = buildSlopes(n, length, arenaTrigger);
    var gAt = function (wx) { return gy + evalElev(slopes, wx); };

    /* 발판 (원웨이) */
    var px = 520;
    while (px < length - 980) {
      var pw = Math.round(150 + rng() * 110);
      var phBase = [132, 196, 258][Math.floor(rng() * 3)];
      var vsp = clamp((gy - 116) / 258, 0.4, 1);   /* 짧은 화면: 발판 높이를 비례 축소해 HUD 아래로 유지 */
      var ph = Math.round(phBase * vsp);
      var kind = st.biome === 0 ? (rng() < 0.5 ? 'bridge' : 'ledge') : st.biome === 1 ? (rng() < 0.4 ? 'bridge' : 'ledge') : (rng() < 0.72 ? 'ledge' : 'metal');
      platforms.push({ x: Math.round(px), y: Math.round(gAt(px + pw / 2) - ph), w: pw, h: 16, type: kind });
      px += pw + Math.round(170 + rng() * 200);
    }
    /* 지면 장애물 (모래주머니·보급 상자 더미) — 점프해 넘어간다 */
    var sx = 760;
    while (sx < length - 1050) {
      if (rng() < 0.8) {
        var sw = Math.round(68 + rng() * 44), sh = Math.round(46 + rng() * 22);
        solids.push({ x: Math.round(sx), y: Math.round(gAt(sx + sw / 2) - sh), w: sw, h: sh, type: st.biome === 2 && rng() < 0.5 ? 'block' : 'sandbag' });
      }
      sx += Math.round(430 + rng() * 360);
    }
    /* 나무 상자 + 포로 상자 */
    var cxs = [];
    var cx = 560;
    while (cx < length - 760) {
      if (rng() < 0.86 && cxs.every(function (v) { return Math.abs(v - cx) > 150; })) cxs.push(Math.round(cx));
      cx += Math.round(300 + rng() * 190);
    }
    /* 발판 위 상자 1~2개 */
    for (var pi = 0; pi < platforms.length; pi++) {
      if (rng() < 0.26) cxs.push({ x: Math.round(platforms[pi].x + platforms[pi].w / 2), y: platforms[pi].y });
    }
    for (var ci = 0; ci < cxs.length; ci++) {
      var cxv = cxs[ci];
      var cxvx, cxvy;
      if (typeof cxv === 'object') { cxvx = cxv.x; cxvy = cxv.y; }
      else { cxvx = cxv; cxvy = Math.round(gAt(cxvx)); }
      var pow = rng() < 0.24;
      var r = rng(), content;
      if (pow) content = 'pow';
      else if (r < 0.26) content = 'med';
      else if (r < 0.44) content = 'gren';
      else if (r < 0.58) content = 'H';
      else if (r < 0.7) content = 'S';
      else if (r < 0.8) content = 'L';
      else content = 'medal';
      crates.push(makeCrate(cxvx, cxvy, content, pow));
    }

    /* 적 웨이브: x 도달 시 오른쪽에서 등장 */
    var waveCls = wavePool(n);
    var wCount = 9 + Math.floor(n / 2);
    var span = (arenaTrigger - 680) / wCount;
    for (var wi = 0; wi < wCount; wi++) {
      var wx = Math.round(680 + span * wi + rng() * span * 0.35);
      var units = 2 + Math.floor(rng() * 2) + (n >= 8 ? (rng() < 0.4 ? 1 : 0) : 0);
      var list = [];
      for (var ui = 0; ui < units; ui++) {
        var tot = 0, k;
        for (k = 0; k < waveCls.length; k++) tot += waveCls[k][1];
        var pick = rng() * tot, acc = 0, type = waveCls[0][0];
        for (k = 0; k < waveCls.length; k++) { acc += waveCls[k][1]; if (pick <= acc) { type = waveCls[k][0]; break; } }
        list.push({ type: type, dx: 40 + ui * 84 + Math.floor(rng() * 30) });
      }
      waves.push({ x: wx, units: list, done: false });
    }
    /* 배경 소품 위치 */
    for (var d = 0; d < 26; d++) decoBg.push({ x: Math.round(rng() * (length + 400)), s: 0.7 + rng() * 0.7, k: Math.floor(rng() * 4) });
    /* 지형 구역 (스테이지별 고정) */
    var zones = (STAGE_ZONES[n] || []).map(function (z) { return { type: z[0], x0: z[1], x1: z[2] }; });

    var total = 0;
    for (var w2 = 0; w2 < waves.length; w2++) total += waves[w2].units.length;

    return { st: st, length: length, arenaTrigger: arenaTrigger, groundY: gy, slopes: slopes, platforms: platforms, solids: solids, crates: crates, waves: waves, total: total, deco: decoBg, zones: zones };
  }

  function wavePool(n) {
    var p = [['trooper', 10]];
    p.push(['shield', n >= 4 ? 5 : 3]);
    if (n >= 2) p.push(['bazooka', 4]);
    if (n >= 3) p.push(['drone', 3]);
    if (n >= 4) p.push(['jeep', 3]);
    if (n >= 5) p.push(['turret', 3]);
    if (n >= 7) p.push(['tank', 2]);
    if (n >= 8) p.push(['bomber', 2]);
    if (n >= 10) p.push(['heli', 2]);
    return p;
  }

  function makeCrate(x, feetY, content, pow) {
    return { id: ++G.crateSeq, x: x, y: feetY, w: 46, h: 46, hp: 26, maxHp: 26, content: content, pow: !!pow, broken: false, hitFlash: 0, wob: 0 };
  }

  /* ── 플레이어 ── */
  function blankPlayer() {
    return {
      x: 120, y: 0, vx: 0, vy: 0, facing: 1, onGround: true, jumps: 2,
      crouch: false, rollT: 0, rollCd: 0, rollDir: 1, invulnT: 0, hurtT: 0,
      hp: 100, maxHp: 100, weapon: 0, ammo: [Infinity, 0, 0, 0], grenades: 6, maxGrenades: 14,
      fireCd: 0, grenCd: 0, aim: 'fwd', muzzleT: 0, muzzleX: 0, muzzleY: 0, muzzleA: 0, recoil: 0,
      meleeCd: 0, meleeT: 0, meleeDir: 1,
      animT: 0, landT: 0, dropT: 0, runT: 0
    };
  }
  function playerH(p) { return p.rollT > 0 ? 34 : (p.crouch ? 40 : 60); }

  /* ═══════════════════════════════════════════════════════════════
     스테이지 시작 · 메뉴 · 결과
     ═══════════════════════════════════════════════════════════════ */
  function startStage(n, keepScore) {
    n = clamp(n | 0 || 1, 1, 15);
    G.stageN = n;
    G.stage = buildStage(n);
    G.pal = G.stage.st.pal;
    G.stageName = G.stage.st.name;
    G.stageLen = G.stage.length;
    G.groundY = G.stage.groundY;
    G.slopes = G.stage.slopes || [];
    G.camY = 0; G.slashes.length = 0;
    G.arenaTrigger = G.stage.arenaTrigger;
    G.platforms = G.stage.platforms;
    G.solids = G.stage.solids;
    G.crates = G.stage.crates;
    G.waves = G.stage.waves;
    G.zones = G.stage.zones || [];
    G.totalToSpawn = G.stage.total;
    G.waveIdx = 0; G.spawnedCount = 0;
    G.enemies.length = 0; G.ebullets.length = 0; G.bullets.length = 0; G.grenades.length = 0;
    G.explosions.length = 0; G.pickups.length = 0; G.particles.length = 0; G.texts.length = 0;
    G.freed.length = 0; G.pendingSpawns.length = 0;
    G.boss = null; G.bossActive = false; G.bossDefeated = false; G.bossWarn = 0; G.arenaLock = false;
    G.enemySeq = 0; G.crateSeq = 0; G.pickSeq = 0;
    G.blockPlat = 0; G.blockCover = 0; G.blockLog.length = 0; G.terrainG = 0; G.terrainC = 0; G.terrainLog.length = 0;
    G.time = 0; G.kills = 0; G.powRescued = 0; G.cratesBroken = 0;
    if (!keepScore) G.score = 0;
    G.camX = 0; G.shake = 0; G.hurtFlash = 0; G.flashA = 0.6; G.zoneCur = '';
    G.result = null; G.resultShown = false; G.clearT = 0; G.overT = 0;
    G.banner = { t: 'stage', text: 'STAGE ' + n, sub: G.stage.st.name + ' · ' + G.stage.st.tname, life: 1.8 };
    G.player = blankPlayer();
    G.player.y = G.groundY;
    G.save.lastStage = n; persist();
    G.status = 'playing';
    G.t = G.t;
    sfx('start');
  }

  function showMenu() {
    G.status = 'menu';
    G.resultShown = false; G.result = null;
    G.boss = null; G.bossActive = false; G.arenaLock = false;
    G.enemies.length = 0; G.ebullets.length = 0; G.bullets.length = 0; G.grenades.length = 0;
    G.explosions.length = 0; G.pickups.length = 0; G.particles.length = 0; G.texts.length = 0; G.freed.length = 0;
    G.platforms = []; G.solids = []; G.crates = []; G.waves = []; G.zones = []; G.zoneCur = ''; G.slopes = []; G.camY = 0; G.slashes.length = 0;
    G.pal = STAGES[0].pal; G.stage = null; G.stageName = STAGES[0].name;
    G.groundY = VIEW.H - groundOffset();
    G.player = null;
    var pg = prog();
    G.selectedStage = clamp(pg.unlocked, 1, 15);
    if (typeof els !== 'undefined' && els) {
      if (els.menu) els.menu.classList.add('show');
      if (els.result) els.result.classList.remove('show');
      if (els.wrap) els.wrap.classList.add('sr-menu-mode');
    }
    renderMenu();
  }

  function hideOverlays() {
    if (typeof els !== 'undefined' && els) {
      if (els.menu) els.menu.classList.remove('show');
      if (els.result) els.result.classList.remove('show');
      if (els.wrap) els.wrap.classList.remove('sr-menu-mode');
    }
  }

  /* ═══════════════════════════════════════════════════════════════
     사격 · 수류탄 · 구르기 · 점프
     ═══════════════════════════════════════════════════════════════ */
  function aimVec(p) {
    var f = p.facing;
    if (p.aim === 'up') return { x: 0, y: -1, a: -Math.PI / 2 };
    if (p.aim === 'diag') { var dx = 0.76 * f, dy = -0.65; return { x: dx, y: dy, a: Math.atan2(dy, dx) }; }
    if (p.aim === 'down') return { x: 0, y: 1, a: Math.PI / 2 };
    /* sr8: 대각선 아래 사격은 정확히 45° — |vx| = vy = 0.7071 (←+↓ = ↙, →+↓ = ↘) */
    if (p.aim === 'ddown') { var k45 = Math.SQRT1_2; var ddx = k45 * f, ddy = k45; return { x: ddx, y: ddy, a: Math.atan2(ddy, ddx) }; }
    return { x: f, y: 0, a: f > 0 ? 0 : Math.PI };
  }
  function fireWeapon() {
    var p = G.player; if (!p) return;
    var wi = p.weapon; var w = WEAPONS[wi];
    if (!isFinite(w.maxAmmo) && p.ammo[wi] <= 0) { p.weapon = 0; wi = 0; w = WEAPONS[0]; }
    var v = aimVec(p);
    var sy = p.crouch ? 27 : 45;
    var sx = p.x + v.x * 16, syy = p.y - sy + v.y * 14;
    var mxx = sx + v.x * 24, myy = syy + v.y * 24;
    /* sr9: 45° 대각선 아래 사격은 총구를 가슴·어깨 높이(발밑 −37px, 앞 34px)로 올린다 — drawRanger 'ddown' 총끝(손 17,−54 + 총열 24×0.7071)과 동기화.
       평지에서도 탄이 45°로 ~58px(약 2.2프레임) 또렷하게 날아가 지면에 스파크와 함께 박힌다 (sr8은 발밑 −14.8px라 1프레임도 안 돼 사라졌음) */
    if (p.aim === 'ddown') { mxx = p.x + v.x * 48; myy = p.y - 37; }
    var n = w.pellets;
    for (var i = 0; i < n; i++) {
      var off = n === 1 ? (Math.random() - 0.5) * w.spread * 2 : ((i / (n - 1)) - 0.5) * w.spread * 2 + (Math.random() - 0.5) * 0.03;
      var ang = v.a + off;
      G.bullets.push({
        x: mxx, y: myy, vx: Math.cos(ang) * w.spd, vy: Math.sin(ang) * w.spd, dmg: w.dmg, life: w.life,
        color: w.color, glow: w.glow, bw: w.bw, bh: w.bh, pierce: w.pierce, wi: wi, ang: ang, hits: [], age: 0, dd: p.aim === 'ddown'
      });
    }
    p.fireCd = w.cd; p.muzzleT = 0.07; p.recoil = 1; p.muzzleX = mxx; p.muzzleY = myy; p.muzzleA = v.a;
    if (isFinite(w.maxAmmo)) {
      p.ammo[wi]--;
      if (p.ammo[wi] <= 0) { p.ammo[wi] = 0; p.weapon = 0; addText(p.x, p.y - 84, '탄약 소진', '#ffc0a0'); }
    }
    // 탄피
    G.particles.push({ x: mxx - v.x * 12, y: myy, vx: -v.x * 70 + rand(-25, 25), vy: -150, g: 980, life: 0.55, r: 2.4, col: '#ffd45a', type: 'spark' });
    sfx(wi === 2 ? 'shoot2' : wi === 1 ? 'shoot3' : wi === 3 ? 'laser' : 'shoot');
  }
  function tryGrenade() {
    var p = G.player;
    if (!p || G.status !== 'playing' || p.rollT > 0 || p.grenCd > 0 || p.grenades <= 0) return false;
    p.grenades--; p.grenCd = 0.42;
    G.grenades.push({ x: p.x + p.facing * 14, y: p.y - (p.crouch ? 22 : 44), vx: p.facing * 440, vy: -600, fuse: 1.25, spin: 0, r: 9, bounced: 0 });
    sfx('throw');
    return true;
  }
  function tryRoll() {
    var p = G.player;
    if (!p || G.status !== 'playing') return false;
    if (p.rollCd > 0 || p.rollT > 0 || p.hurtT > 0 || !p.onGround) return false;
    p.crouch = false; p.rollT = ROLL_T; p.rollCd = ROLL_CD; p.rollDir = p.facing; p.vx = p.rollDir * ROLL_SPD;
    p.invulnT = Math.max(p.invulnT, 0.36);
    sfx('roll');
    return true;
  }
  function tryJump() {
    var p = G.player;
    if (!p || G.status !== 'playing' || p.rollT > 0 || p.hurtT > 0) return false;
    // 발판 위에서 아래 키 + 점프 → 아래로 떨어지기
    if (p.onGround && p.y < groundYAt(p.x) - 2 && G.keys.down) { p.dropT = 0.2; p.onGround = false; p.vy = 80; p.y += 3; return true; }
    if (p.onGround && p.crouch) { p.crouch = false; }
    if (p.jumps <= 0) return false;
    p.vy = p.jumps >= 2 ? JUMP_V : DJUMP_V;
    p.jumps--; p.onGround = false;
    for (var i = 0; i < 5; i++) G.particles.push({ x: p.x + rand(-10, 10), y: p.y, vx: rand(-60, 60), vy: rand(-30, 10), g: 300, life: 0.3, r: 3, col: 'rgba(255,255,255,.7)', type: 'dust' });
    sfx('jump');
    return true;
  }

  /* ═══════════════════════════════════════════════════════════════
     플레이어 피격 · 사망
     ═══════════════════════════════════════════════════════════════ */
  function hurtPlayer(d) {
    var p = G.player;
    if (!p || G.status !== 'playing') return 0;
    if (G.god || p.invulnT > 0 || p.rollT > 0.0) return 0;
    var amt = Math.max(1, Math.round(d * DIFFS[G.diff].dmgMul));
    p.hp = Math.max(0, p.hp - amt);
    p.invulnT = INVULN_T; p.hurtT = 0.28; p.rollT = 0;
    p.vx = -p.facing * 190; p.vy = -260; p.onGround = false;
    G.hurtFlash = 0.9; G.shake = Math.max(G.shake, 10);
    addText(p.x, p.y - 72, '-' + amt, '#ff7060');
    sfx('hurt');
    for (var i = 0; i < 8; i++) G.particles.push({ x: p.x, y: p.y - 34, vx: rand(-160, 160), vy: rand(-200, 60), g: 700, life: 0.35, r: 3, col: '#ff5a5a', type: 'spark' });
    if (p.hp <= 0) {
      G.status = 'overWait'; G.overT = 1.15;
      G.shake = 20; sfx('die');
      for (var j = 0; j < 18; j++) G.particles.push({ x: p.x, y: p.y - 30, vx: rand(-220, 220), vy: rand(-320, 40), g: 700, life: 0.6, r: 4, col: '#ff9a5a', type: 'spark' });
    }
    return amt;
  }

  /* ═══════════════════════════════════════════════════════════════
     적 · 보스 생성
     ═══════════════════════════════════════════════════════════════ */
  function makeEnemy(type, wx, o) {
    o = o || {};
    var def = ENEMY[type];
    var d = DIFFS[G.diff];
    var hpMul = d.hpMul * (1 + (G.stageN - 1) * 0.055);
    var e = {
      id: ++G.enemySeq, type: type, def: def, x: wx, y: 0, vx: 0, vy: 0,
      hp: Math.round(def.hp * hpMul), maxHp: Math.round(def.hp * hpMul), w: def.w, h: def.h,
      facing: -1, onGround: !def.fly, alive: true, hitFlash: 0, anim: Math.random() * 9, t: 0,
      fireT: 0.7 + Math.random() * 0.9, burst: 0, burstT: 0, turnT: 0, alt: 0, state: 'idle', score: def.score,
      minion: !!o.minion, dir: -1, shellAlt: Math.random() < 0.5,
      shieldHp: def.shieldHits || 0, shieldMax: def.shieldHits || 0, shieldBroken: false, shieldFlash: 0, stunT: 0, kbVx: 0
    };
    if (def.fly) {
      e.baseY = o.y != null ? o.y : (type === 'bomber' ? G.groundY - 335 : type === 'heli' ? G.groundY - 250 : G.groundY - 230);
      /* 짧은 화면에서도 HUD 스트립 아래로 유지 */
      e.baseY = clamp(e.baseY, 74 + def.h / 2, Math.max(74 + def.h / 2, G.groundY - def.h / 2 - 8));
      /* 지하 벙커 구간이면 천장 아래로 */
      if (undergroundCeilAt(e.x)) e.baseY = Math.max(e.baseY, caveCeilH() + def.h / 2 + 12);
      e.y = e.baseY;
      e.dir = -1;
    } else {
      e.y = groundYAt(e.x) - def.h / 2;
    }
    G.enemies.push(e);
    return e;
  }

  function spawnWave(wave) {
    wave.done = true;
    for (var i = 0; i < wave.units.length; i++) {
      var u = wave.units[i];
      var def = ENEMY[u.type];
      var wx = Math.min(G.stageLen - 70, G.camX + W + 30 + u.dx);
      if (!def.fly && u.type !== 'bomber' && u.type !== 'heli') wx = Math.max(G.camX + 60, wx);
      var e = makeEnemy(u.type, wx, {});
      if (def.fly) e.dir = -1;
      G.spawnedCount++;
    }
  }

  function spawnMinion(type, wx) {
    var e = makeEnemy(type, clamp(wx, G.camX + 50, G.stageLen - 50), { minion: true, y: type === 'drone' ? G.groundY - 210 : undefined });
    if (type === 'drone') e.dir = -1;
    return e;
  }

  function spawnBoss() {
    if (G.boss || G.bossDefeated) return;
    var def = BOSSES[G.stageN - 1];
    var d = DIFFS[G.diff];
    var maxHp = Math.round(def.hp * d.hpMul);
    var arenaX = G.stageLen - W;
    var by;
    if (def.move === 'ground') by = G.groundY - def.h / 2;
    else if (def.move === 'hover') by = G.groundY - 250;
    else by = G.groundY - 320;
    /* 짧은 화면에서도 보스가 HUD 아래·화면 안에 머물도록 보정 */
    var byMin = 84 + def.h / 2, byMax = Math.max(byMin, G.groundY - def.h / 2);
    by = clamp(by, byMin, byMax);
    var bx = arenaX + W * 0.74;
    G.boss = {
      def: def, name: def.name, kind: def.kind, w: def.w, h: def.h, x: bx, y: by, baseY: by,
      hp: maxHp, maxHp: maxHp, phase: 1, alive: true, hitFlash: 0, t: 0, facing: -1, state: 'warn',
      hitT: 0, hitShake: 0, hpPulse: 0, dmgAcc: 0, tickT: 0, tickX: 0, tickY: 0, lastHit: null,
      pats: def.patterns.map(function (p) { return { t: p.t, cd: 0.9 + Math.random() * 0.7, base: p.cd, ph: p.ph || 1, n: p.n || 1, minion: p.minion }; }),
      chargeT: 0, chargeDir: -1, laser: null, flameT: 0, flameCd: 0, deadT: 0, anim: Math.random() * 9,
      homeX: bx, sweep: 1, sweepT: 0, entry: 0
    };
    G.bossActive = true; G.bossWarn = 1.8; G.arenaLock = true;
    G.pendingSpawns.length = 0;
    G.camX = arenaX;
    G.shake = 12;
    sfx('boss');
  }

  /* ═══════════════════════════════════════════════════════════════
     적 피격 · 격파 · 상자 · 픽업
     ═══════════════════════════════════════════════════════════════ */
  function damageEnemy(e, dmg) {
    if (!e.alive) return;
    e.hp -= dmg; e.hitFlash = 1;
    if (e.hp <= 0) killEnemy(e, false);
  }

  /* ── 방패 내구도 · 방패 파괴 ── */
  function chipShield(e, n) {
    if (e.type !== 'shield' || e.shieldBroken) return;
    e.shieldHp = Math.max(0, e.shieldHp - n);
    e.shieldFlash = 1;
    if (e.shieldHp <= 0) shatterShield(e);
  }
  function shatterShield(e) {
    if (e.shieldBroken) return;
    e.shieldBroken = true; e.shieldHp = 0; e.shieldFlash = 1; e.hitFlash = 1;
    var fx = e.x + e.facing * 18, fy = e.y - 10;
    addText(e.x, e.y - e.h / 2 - 26, '방패 파괴!', '#bfeaff', true);
    sfx('crash');
    G.shake = Math.max(G.shake, 6);
    for (var i = 0; i < 16; i++) {
      var a = rand(-Math.PI, Math.PI), sp = rand(150, 430);
      G.particles.push({ x: fx + rand(-6, 6), y: fy + rand(-26, 22), vx: Math.cos(a) * sp + e.facing * 80, vy: Math.sin(a) * sp - 170, g: 950,
        life: rand(0.45, 0.85), r: rand(3, 6.2), col: i % 3 === 0 ? '#eef6ff' : (i % 3 === 1 ? '#9ab4d0' : '#ffd45a'), type: 'shard', rot: rand(0, 6), vr: rand(-16, 16) });
    }
    G.particles.push({ x: fx, y: fy, vx: 0, vy: 0, g: 0, life: 0.16, r: 20, col: 'rgba(200,240,255,.9)', type: 'flash' });
  }

  /* ── 근접 자동 칼 베기 ── */
  function slashSpark(x, y, dir) {
    for (var i = 0; i < 7; i++) {
      var a = rand(-1.15, 1.15) + (dir > 0 ? 0 : Math.PI), sp = rand(170, 430);
      G.particles.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, g: 520, life: rand(0.18, 0.32), r: rand(2, 3.6), col: i % 2 ? '#e8fdff' : '#7df3ff', type: 'spark' });
    }
    G.particles.push({ x: x, y: y, vx: 0, vy: 0, g: 0, life: 0.15, r: 15, col: 'rgba(220,250,255,.9)', type: 'flash' });
  }
  function meleeHitEnemy(e, dir) {
    if (!e.alive) return;
    e.stunT = Math.max(e.stunT || 0, 0.42);
    e.kbVx = dir * 290;
    e.hitFlash = 1; e.burst = 0;
    slashSpark(e.x - dir * e.w * 0.22, e.y - e.h * 0.08, dir);
    /* 칼은 방패를 무시하고 그대로 벤다 (방패 내구도도 깎여 부서짐) */
    if (e.type === 'shield' && !e.shieldBroken) chipShield(e, 2);
    damageEnemy(e, MELEE_DMG);
  }
  function doSlash(p, dir) {
    p.meleeCd = MELEE_CD; p.meleeT = MELEE_T; p.meleeDir = dir;
    G.slashes.push({ x: p.x, y: p.y, dir: dir, t: 0, life: 0.22, id: ++G.slashSeq });
    if (G.slashes.length > 10) G.slashes.shift();
    sfx('slash');
    var hitAny = false, i;
    for (i = 0; i < G.enemies.length; i++) {
      var e = G.enemies[i]; if (!e.alive) continue;
      var dx = e.x - p.x;
      if (dx * dir < -18) continue;
      if (Math.abs(dx) > MELEE_RANGE + e.w * 0.5) continue;
      var et = e.y - e.h / 2, eb = e.y + e.h / 2;
      if (p.y < et - 36 || p.y - 62 > eb + 36) continue;
      meleeHitEnemy(e, dir); hitAny = true;
    }
    for (i = 0; i < G.crates.length; i++) {
      var c = G.crates[i]; if (c.broken) continue;
      var cdx = c.x - p.x;
      if (cdx * dir < -22) continue;
      if (Math.abs(cdx) > MELEE_RANGE + c.w * 0.5) continue;
      if (p.y < c.y - c.h - 42 || p.y - 62 > c.y + 14) continue;
      damageCrate(c, MELEE_DMG); slashSpark(c.x - dir * 8, c.y - c.h * 0.5, dir); hitAny = true;
    }
    /* sr8: 보스도 가까이서 칼로 벤다 — 닿으면 총과 같은 피격 피드백(번쩍임·스파크)이 터진다. 대미지는 총보다 약하게 */
    var mbs = G.boss;
    if (mbs && mbs.state === 'active') {
      var bdx = mbs.x - p.x;
      if (bdx * dir >= -18 && Math.abs(bdx) <= MELEE_RANGE + mbs.w * 0.5) {
        var bet = mbs.y - mbs.h / 2, beb = mbs.y + mbs.h / 2;
        if (!(p.y < bet - 36 || p.y - 62 > beb + 36)) {
          var mhx = clamp(p.x + dir * 62, mbs.x - mbs.w * 0.5, mbs.x + mbs.w * 0.5), mhy = clamp(p.y - 34, bet, beb);
          hitBoss(mbs, Math.round(MELEE_DMG * 0.35), mhx, mhy); slashSpark(mhx, mhy, dir); hitAny = true;
        }
      }
    }
    if (hitAny) G.shake = Math.max(G.shake, 4);
  }
  /* 근접 사거리 안에 적·상자가 있으면 자동으로 칼을 휘두른다 (앉아 숨을 때는 휘두르지 않음 — 엄폐 유지) */
  function updateMelee(p) {
    if (p.crouch || p.meleeCd > 0 || p.rollT > 0 || p.hurtT > 0 || G.status !== 'playing') return;
    var dir = p.facing, bestD = 1e9, found = false, i;
    for (i = 0; i < G.enemies.length; i++) {
      var e = G.enemies[i]; if (!e.alive) continue;
      var dx = e.x - p.x;
      if (dx * dir < -16) continue;
      var d = Math.abs(dx);
      if (d > MELEE_RANGE + e.w * 0.5) continue;
      var et = e.y - e.h / 2, eb = e.y + e.h / 2;
      if (p.y < et - 34 || p.y - 60 > eb + 34) continue;
      if (d < bestD) { bestD = d; found = true; }
    }
    if (!found) {
      var mbs2 = G.boss;
      if (mbs2 && mbs2.state === 'active') {
        var mbdx = mbs2.x - p.x;
        if (mbdx * dir >= -16 && Math.abs(mbdx) <= MELEE_RANGE + mbs2.w * 0.5) {
          var mbet = mbs2.y - mbs2.h / 2, mbeb = mbs2.y + mbs2.h / 2;
          if (!(p.y < mbet - 34 || p.y - 60 > mbeb + 34)) found = true;
        }
      }
    }
    if (!found) {
      for (i = 0; i < G.crates.length; i++) {
        var c = G.crates[i]; if (c.broken) continue;
        var cdx = c.x - p.x;
        if (cdx * dir < -20) continue;
        var cd = Math.abs(cdx);
        if (cd > MELEE_RANGE + c.w * 0.5) continue;
        if (p.y < c.y - c.h - 40 || p.y - 60 > c.y + 12) continue;
        if (cd < bestD) { bestD = cd; found = true; }
      }
    }
    if (found) doSlash(p, dir);
  }
  function killEnemy(e, silent) {
    if (!e.alive) return;
    if (e.type === 'shield' && !e.shieldBroken && !silent) shatterShield(e);
    e.alive = false; G.kills++;
    var pts = Math.round(e.score);
    addScore(pts);
    if (!silent) {
      addText(e.x, e.y - e.h / 2 - 8, '+' + Math.round(pts * DIFFS[G.diff].scoreMul), '#ffe27a');
      G.explosions.push({ x: e.x, y: e.y, r: 8, maxR: Math.min(90, e.w * 0.9), life: 0.32, t: 0, col: '#ffb24d' });
      sfx(e.def.fly || e.type === 'tank' || e.type === 'jeep' ? 'explode' : 'kill');
      for (var i = 0; i < 10; i++) G.particles.push({ x: e.x, y: e.y + rand(-e.h / 3, e.h / 3), vx: rand(-180, 180), vy: rand(-260, 40), g: 800, life: rand(0.3, 0.6), r: rand(2, 4), col: i % 2 ? '#ffd45a' : '#ff7a3d', type: 'spark' });
      G.shake = Math.max(G.shake, e.type === 'tank' || e.type === 'heli' ? 8 : 3);
      // 보급 드롭
      var dropChance = (e.type === 'tank' || e.type === 'heli' || e.type === 'bomber' || e.type === 'jeep' ? 0.42 : 0.14) * DIFFS[G.diff].dropMul;
      if (Math.random() < dropChance) spawnPickup(e.x, e.y, randomPickup());
    }
  }
  function randomPickup() {
    var r = Math.random();
    if (r < 0.3) return 'med';
    if (r < 0.5) return 'gren';
    if (r < 0.64) return 'H';
    if (r < 0.76) return 'S';
    if (r < 0.86) return 'L';
    return 'medal';
  }
  function spawnPickup(x, y, kind) {
    G.pickups.push({ id: ++G.pickSeq, x: x, y: y, vx: rand(-70, 70), vy: -320, kind: kind, t: 0, life: 16, landed: false });
  }
  function collectPickup(pk) {
    var p = G.player; if (!p) return;
    pk.dead = true;
    sfx('item');
    if (pk.kind === 'med') {
      var before = p.hp; p.hp = Math.min(p.maxHp, p.hp + 35);
      addText(p.x, p.y - 84, 'HP +' + Math.round(p.hp - before), '#7dff9a');
    } else if (pk.kind === 'gren') {
      p.grenades = Math.min(p.maxGrenades, p.grenades + 4);
      addText(p.x, p.y - 84, '수류탄 +4', '#ffd45a');
    } else if (pk.kind === 'H' || pk.kind === 'S' || pk.kind === 'L') {
      var wi = pk.kind === 'H' ? 1 : pk.kind === 'S' ? 2 : 3;
      p.weapon = wi; p.ammo[wi] = WEAPONS[wi].maxAmmo;
      addText(p.x, p.y - 84, WEAPONS[wi].name + '!', WEAPONS[wi].color, true);
      G.flashA = 0.35;
    } else if (pk.kind === 'medal') {
      addScore(250);
      addText(p.x, p.y - 84, '메달 +' + Math.round(250 * DIFFS[G.diff].scoreMul), '#ffe27a');
    }
  }
  function damageCrate(c, dmg) {
    if (c.broken) return;
    c.hp -= dmg; c.hitFlash = 1; c.wob = 0.18;
    if (c.hp <= 0) breakCrate(c);
  }
  function breakCrate(c) {
    if (c.broken) return;
    c.broken = true; G.cratesBroken++;
    addScore(50);
    sfx('crate');
    G.shake = Math.max(G.shake, 4);
    for (var i = 0; i < 12; i++) G.particles.push({ x: c.x + rand(-20, 20), y: c.y - rand(0, 44), vx: rand(-200, 200), vy: rand(-360, -60), g: 1100, life: rand(0.35, 0.7), r: rand(3, 6), col: i % 3 === 0 ? '#ffe0a0' : '#c98a4a', type: 'chip' });
    if (c.content === 'pow') {
      G.powRescued++;
      addScore(500);
      addText(c.x, c.y - 64, '포로 구출! +' + Math.round(500 * DIFFS[G.diff].scoreMul), '#7df3ff', true);
      G.freed.push({ x: c.x, y: c.y, t: 0 });
      sfx('rescue');
      spawnPickup(c.x, c.y - 20, Math.random() < 0.5 ? 'med' : 'gren');
    } else {
      spawnPickup(c.x, c.y - 20, c.content);
    }
  }

  /* ═══════════════════════════════════════════════════════════════
     폭발
     ═══════════════════════════════════════════════════════════════ */
  function explode(x, y, radius, dmg, fromPlayer) {
    G.explosions.push({ x: x, y: y, r: 10, maxR: radius, life: 0.4, t: 0, col: fromPlayer ? '#ffd45a' : '#ff7a3d' });
    G.shake = Math.max(G.shake, 8);
    sfx('explode');
    for (var i = 0; i < 14; i++) {
      var a = rand(0, TAU), sp = rand(120, 460);
      G.particles.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 90, g: 700, life: rand(0.3, 0.65), r: rand(2, 5), col: i % 3 === 0 ? '#fff3b0' : (i % 3 === 1 ? '#ffb24d' : '#ff6a3d'), type: 'spark' });
    }
    // 적
    for (var ei = 0; ei < G.enemies.length; ei++) {
      var e = G.enemies[ei]; if (!e.alive) continue;
      var dx = Math.max(0, Math.abs(e.x - x) - e.w * 0.5), dy = Math.max(0, Math.abs(e.y - y) - e.h * 0.5);
      var dd = Math.hypot(dx, dy);
      if (dd <= radius) damageEnemy(e, dmg * (dd < radius * 0.5 ? 1 : 0.7));
    }
    // 보스
    var b = G.boss;
    if (b && b.state === 'active') {
      var bx = Math.max(0, Math.abs(b.x - x) - b.w * 0.5), by = Math.max(0, Math.abs(b.y - y) - b.h * 0.5);
      if (Math.hypot(bx, by) <= radius + 10) hitBoss(b, dmg * 0.9, x, y);
    }
    // 상자
    for (var ci = 0; ci < G.crates.length; ci++) {
      var c = G.crates[ci]; if (c.broken) continue;
      if (Math.hypot(c.x - x, (c.y - 23) - y) <= radius + 20) damageCrate(c, dmg);
    }
    // 플레이어 (적 폭발만)
    if (!fromPlayer) {
      var p = G.player;
      if (p && Math.hypot(p.x - x, (p.y - 30) - y) <= radius * 0.8) hurtPlayer(dmg * 0.5);
    }
  }

  /* ═══════════════════════════════════════════════════════════════
     보스 피격 · 사망 · 패턴
     ═══════════════════════════════════════════════════════════════ */
  /* sr8: 보스 피격 — 눈에 확 띄게: 하얀 실루엣 번쩍임(0.085s) + 충돌 지점 스파크 폭발 + 프레임 흔들림 + HP바 펄스 + 누적 대미지 숫자.
     어느 부위에 맞았는지(hx, hy)를 받아 그 자리에 정확히 터뜨린다 (총탄·수류탄·칼 모두 이 함수로 모인다) */
  function hitBoss(b, dmg, hx, hy) {
    if (!b || b.state !== 'active') return 0;
    if (hx == null) hx = b.x; if (hy == null) hy = b.y;
    hx = clamp(hx, b.x - b.w * 0.5, b.x + b.w * 0.5); hy = clamp(hy, b.y - b.h * 0.5, b.y + b.h * 0.5);
    b.hp = Math.max(0, b.hp - dmg);
    b.hitFlash = 1; b.hitT = 0.085; b.hitShake = 1; b.hpPulse = 1;
    b.lastHit = { x: Math.round(hx), y: Math.round(hy) };
    /* 누적 대미지 숫자 — 연사로 쏟아져도 0.16초마다 한 번씩 또렷하게 */
    if (b.dmgAcc <= 0) { b.tickX = hx; b.tickY = hy - 12; }
    b.dmgAcc += dmg;
    if (b.tickT <= 0) b.tickT = 0.16;
    /* 충돌 지점 폭발형 피드백: 하얀 섬광 + 확산 충격 링 + 사방 스파크 + 연기 */
    G.particles.push({ x: hx, y: hy, vx: 0, vy: 0, g: 0, life: 0.18, r: 22, col: 'rgba(255,250,225,.98)', type: 'flash' });
    G.particles.push({ x: hx, y: hy, vx: 0, vy: 0, g: 0, life: 0.26, max: 0.26, r: 10, vr: 300, lw: 3.6, col: 'rgba(255,246,205,.95)', type: 'ring' });
    for (var hi = 0; hi < 12; hi++) {
      var ha = rand(0, TAU), hsp = rand(190, 520);
      G.particles.push({ x: hx, y: hy, vx: Math.cos(ha) * hsp, vy: Math.sin(ha) * hsp - 70, g: 480, life: rand(0.2, 0.42), r: rand(2.2, 4.4), col: hi % 3 === 0 ? '#ffffff' : (hi % 3 === 1 ? '#ffe27a' : '#ffb03d'), type: 'spark' });
    }
    G.particles.push({ x: hx, y: hy, vx: 0, vy: 0, g: 0, life: 0.3, r: 10, col: 'rgba(255,236,190,.6)', type: 'smoke' });
    if (b.hp <= 0) {
      b.state = 'dying'; b.deadT = 1.6; G.bossDefeated = true; G.shake = 22;
      addScore(1500 + G.stageN * 100);
      addText(b.x, b.y - b.h * 0.5 - 20, '+' + Math.round((1500 + G.stageN * 100) * DIFFS[G.diff].scoreMul), '#ffe27a', true);
      sfx('explode');
      // 보스가 소환한 잔당 정리
      for (var k = 0; k < G.enemies.length; k++) { var e = G.enemies[k]; if (e.alive) killEnemy(e, true); }
    }
    return b.hp;
  }

  function bossShotAngle(b, ox, oy) {
    var p = G.player;
    var tx = p ? p.x : b.x - 300, ty = p ? p.y - 34 : G.groundY - 30;
    return Math.atan2(ty - oy, tx - ox);
  }

  function bossPattern(b, pat) {
    var p = G.player; if (!p) return;
    var d = DIFFS[G.diff];
    var bs = d.bSpd;
    var ox = b.x - b.w * 0.34, oy = b.y - b.h * 0.08;
    var tx = p.x, ty = p.y - 34;
    var n = pat.n || 1, i, ang;
    switch (pat.t) {
      case 'shell': {
        for (i = 0; i < n; i++) {
          var T = 1.05 + i * 0.14 + Math.random() * 0.1;
          var landX = tx + (n > 1 ? (i - (n - 1) / 2) * 120 : 0) + rand(-30, 30);
          var vx = (landX - ox) / T;
          var vy = ((G.groundY - 20) - oy - 0.5 * 1300 * T * T) / T;
          ebullet(ox, oy, vx, vy * bs, { type: 'shell', r: 10, dmg: 18, grav: 1300, explode: 74, col: '#ff9a3d', life: 4 });
        }
        sfx('cannon');
        break;
      }
      case 'burst': {
        var base = bossShotAngle(b, ox, oy);
        for (i = 0; i < n; i++) {
          ang = base + (i - (n - 1) / 2) * 0.085 + rand(-0.02, 0.02);
          ebullet(ox, oy, Math.cos(ang) * 460 * bs, Math.sin(ang) * 460 * bs, { type: 'orb', r: 7, dmg: 9, col: '#ff5a4d', life: 4.5 });
        }
        sfx('shoot');
        break;
      }
      case 'sweep': {
        var sa = bossShotAngle(b, ox, oy);
        for (i = 0; i < n; i++) {
          ang = sa + (i - (n - 1) / 2) * 0.17;
          ebullet(ox, oy, Math.cos(ang) * 390 * bs, Math.sin(ang) * 390 * bs, { type: 'orb', r: 8, dmg: 9, col: '#ffb03d', life: 4.5 });
        }
        sfx('shoot');
        break;
      }
      case 'rocket': {
        for (i = 0; i < n; i++) {
          var ra = bossShotAngle(b, ox, oy) + (i - (n - 1) / 2) * 0.3;
          ebullet(ox, oy, Math.cos(ra) * 300 * bs, Math.sin(ra) * 300 * bs, { type: 'rocket', r: 10, dmg: 18, spd: 330 * bs, homing: 0.9, explode: 64, life: 5, col: '#ff8a3d' });
        }
        sfx('rocket');
        break;
      }
      case 'missile': {
        for (i = 0; i < n; i++) {
          var ma = -Math.PI / 2 + (i - (n - 1) / 2) * 0.42;
          ebullet(b.x + (i - (n - 1) / 2) * 34, b.y - b.h * 0.35, Math.cos(ma) * 250, Math.sin(ma) * 250, { type: 'missile', r: 10, dmg: 17, spd: 380 * bs, homing: 2.1, explode: 58, life: 5.5, col: '#7df3ff' });
        }
        sfx('rocket');
        break;
      }
      case 'bomb': {
        var arenaX = G.stageLen - W;
        for (i = 0; i < n; i++) {
          var bx = clamp(tx + (i - (n - 1) / 2) * 130 + rand(-30, 30), arenaX + 60, G.stageLen - 60);
          var fromBoss = (b.def.move !== 'ground');
          ebullet(fromBoss ? bx : clamp(b.x - 60, arenaX + 60, G.stageLen - 60), fromBoss ? b.y + b.h * 0.4 : -20, 0, 150, { type: 'bomb', r: 11, dmg: 20, grav: 820, explode: 80, col: '#ffb03d', life: 6 });
        }
        sfx('bomb');
        break;
      }
      case 'mine': {
        var ax = G.stageLen - W;
        for (i = 0; i < n; i++) {
          var mx = clamp(tx + (i - (n - 1) / 2) * 150 + rand(-40, 40), ax + 70, G.stageLen - 70);
          ebullet(mx, G.groundY - 12, 0, 0, { type: 'mine', r: 13, dmg: 18, explode: 74, col: '#ff5a4d', life: 9, armed: 0.9, grav: 0 });
        }
        sfx('bomb');
        break;
      }
      case 'laser': {
        var la = bossShotAngle(b, ox, oy);
        // 지면에 평행한 가로 빔(피하기 쉬움 — 점프/앉기)
        la = 0; if (tx > ox) la = 0; else la = Math.PI;
        b.laser = { ox: ox, oy: oy, ang: la, charge: 0.85, fire: 0.45, phase: 'charge' };
        sfx('charge');
        break;
      }
      case 'spawn': {
        for (i = 0; i < n; i++) {
          var sm = pat.minion || 'trooper';
          spawnMinion(sm, b.x - b.w * 0.6 - i * 70);
        }
        sfx('alert');
        break;
      }
      case 'flame': {
        b.flameT = 1.15; sfx('flame');
        break;
      }
      case 'charge': {
        if (b.def.move === 'ground' && b.chargeT <= 0) {
          b.chargeT = 0.95; b.chargeDir = p.x < b.x ? -1 : 1;
          sfx('boost');
        }
        break;
      }
    }
  }

  function updateBoss(dt) {
    var b = G.boss; if (!b) return;
    b.t += dt; b.anim += dt;
    if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt * 4.5);
    /* sr8: 보스 피격 피드백 타이머 — 하얀 번쩍임 0.085초 · 프레임 흔들림 · HP바 펄스 · 누적 대미지 숫자 */
    if (b.hitT > 0) b.hitT = Math.max(0, b.hitT - dt);
    if (b.hitShake > 0) b.hitShake = Math.max(0, b.hitShake - dt * 9);
    if (b.hpPulse > 0) b.hpPulse = Math.max(0, b.hpPulse - dt * 5);
    if (b.dmgAcc > 0) {
      b.tickT -= dt;
      if (b.tickT <= 0) { addText(b.tickX, b.tickY, String(Math.round(b.dmgAcc)), '#fff3c4'); b.dmgAcc = 0; b.tickT = 0; }
    }
    var p = G.player;

    if (b.state === 'warn') {
      G.bossWarn -= dt;
      b.x = clamp(b.x, G.stageLen - W * 0.92, G.stageLen - 70);
      if (G.bossWarn <= 0) {
        b.state = 'active';
        G.banner = { t: 'bossgo', text: b.name, sub: 'BOSS', life: 1.5 };
        sfx('alert');
      }
      return;
    }
    if (b.state === 'dying') {
      b.deadT -= dt;
      if (Math.random() < 0.5) {
        var ex = b.x + rand(-b.w * 0.45, b.w * 0.45), ey = b.y + rand(-b.h * 0.4, b.h * 0.4);
        G.explosions.push({ x: ex, y: ey, r: 6, maxR: rand(40, 80), life: 0.3, t: 0, col: '#ffb24d' });
        for (var q = 0; q < 5; q++) G.particles.push({ x: ex, y: ey, vx: rand(-220, 220), vy: rand(-260, 60), g: 700, life: 0.5, r: rand(2, 5), col: q % 2 ? '#ffd45a' : '#ff6a3d', type: 'spark' });
        sfx('explode');
      }
      G.shake = Math.max(G.shake, 10);
      if (b.deadT <= 0) { G.boss = null; showResult('clear'); }
      return;
    }

    var ratio = b.hp / b.maxHp;
    var wantPhase = ratio <= 0.28 ? 3 : (ratio <= 0.6 ? 2 : 1);
    if (wantPhase > b.phase) {
      b.phase = wantPhase;
      G.banner = { t: 'phase', text: 'PHASE ' + b.phase, sub: b.name, life: 1.2 };
      G.shake = 14; sfx('boss');
      G.ebullets.length = 0;
    }
    var cdMul = (b.phase === 3 ? 0.76 : b.phase === 2 ? 0.88 : 1) * DIFFS[G.diff].fireInt;

    /* 이동 */
    var arenaX = G.stageLen - W;
    var minX = arenaX + b.w * 0.6 + 30, maxX = G.stageLen - b.w * 0.5 - 20;
    if (b.chargeT > 0) {
      b.chargeT -= dt;
      b.x += b.chargeDir * 470 * dt;
      G.shake = Math.max(G.shake, 4);
      if (b.x <= minX) { b.x = minX; b.chargeT = 0; }
      if (b.x >= maxX) { b.x = maxX; b.chargeT = 0; }
    } else if (b.def.move === 'ground') {
      var spdG = 46 + b.phase * 10;
      b.homeX += (b.sweep * spdG) * dt;
      if (b.homeX < arenaX + W * 0.58) b.homeX = arenaX + W * 0.58;
      if (b.homeX > arenaX + W * 0.84) { b.homeX = arenaX + W * 0.84; b.sweep = -1; }
      if (b.homeX <= arenaX + W * 0.58 + 0.5) { b.sweep = 1; }
      b.x = b.homeX;
    } else if (b.def.move === 'hover') {
      b.homeX += (b.sweep * 70) * dt;
      if (b.homeX < arenaX + W * 0.5) b.sweep = 1;
      if (b.homeX > arenaX + W * 0.82) b.sweep = -1;
      b.x = b.homeX; b.y = b.baseY + Math.sin(b.t * 1.7) * 26;
    } else {
      b.homeX += (b.sweep * 110) * dt;
      if (b.homeX < arenaX + W * 0.42) b.sweep = 1;
      if (b.homeX > arenaX + W * 0.82) b.sweep = -1;
      b.x = b.homeX; b.y = b.baseY + Math.sin(b.t * 1.3) * 14;
    }
    b.facing = (p && p.x < b.x) ? -1 : 1;

    /* 패턴 */
    for (var i = 0; i < b.pats.length; i++) {
      var pat = b.pats[i];
      pat.cd -= dt;
      if (pat.cd <= 0) {
        if (pat.ph <= b.phase) bossPattern(b, pat);
        pat.cd = pat.base * cdMul * (0.85 + Math.random() * 0.3);
      }
    }

    /* 레이저 */
    if (b.laser) {
      var L = b.laser;
      if (L.phase === 'charge') {
        L.charge -= dt;
        if (L.charge <= 0) {
          L.phase = 'fire'; L.fire = 0.45;
          sfx('laserbeam');
          // 빔 판정 (가로 빔)
          if (p) {
            var pyc = p.y - playerH(p) * 0.5;
            if (Math.abs(pyc - L.oy) < 26 + (p.rollT > 0 ? 0 : 0) && ((L.ang === 0 && p.x > L.ox) || (L.ang === Math.PI && p.x < L.ox))) hurtPlayer(22);
          }
        }
      } else {
        L.fire -= dt;
        if (L.fire <= 0) b.laser = null;
      }
    }

    /* 화염 방사 */
    if (b.flameT > 0) {
      b.flameT -= dt;
      var fox = b.x - b.w * 0.42, foy = b.y + 4;
      for (var f = 0; f < 2; f++) {
        G.particles.push({ x: fox + rand(-8, 8), y: foy + rand(-10, 10), vx: -(300 + Math.random() * 260), vy: rand(-70, 70), g: 0, life: rand(0.34, 0.55), r: rand(10, 22), col: Math.random() < 0.5 ? 'rgba(255,170,50,.85)' : 'rgba(255,90,40,.8)', type: 'flame' });
      }
      if (p) {
        var pcy = p.y - playerH(p) * 0.5;
        if (p.x < fox && p.x > fox - 340 && Math.abs(pcy - foy) < 82) hurtPlayer(7);
      }
    }

    /* 접촉 피해 */
    if (p && b.state === 'active') {
      var hx = Math.abs(p.x - b.x) - (b.w * 0.5 + 10), hy = Math.abs((p.y - playerH(p) * 0.5) - b.y) - (b.h * 0.5 + playerH(p) * 0.4);
      if (hx < 0 && hy < 0) hurtPlayer(b.chargeT > 0 ? 22 : 14);
    }
  }

  /* ═══════════════════════════════════════════════════════════════
     적 AI
     ═══════════════════════════════════════════════════════════════ */
  function enemyAimShoot(e, spread, spd, o) {
    var p = G.player; if (!p) return;
    var ox = e.x + e.facing * e.w * 0.25, oy = e.y - e.h * 0.12;
    var ang = Math.atan2((p.y - Math.min(60, playerH(p)) * 0.5) - oy, p.x - ox) + rand(-spread, spread);
    ebullet(ox, oy, Math.cos(ang) * spd, Math.sin(ang) * spd, o || {});
  }

  function updateEnemy(e, dt) {
    var p = G.player; if (!p) return;
    var def = e.def;
    var d = DIFFS[G.diff];
    var bsp = def.bspd * d.bSpd;
    e.t += dt; e.anim += dt;
    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 5);
    if (e.shieldFlash > 0) e.shieldFlash = Math.max(0, e.shieldFlash - dt * 6);
    var dx = p.x - e.x, dy = (p.y - playerH(p) * 0.5) - e.y;
    var dist = Math.abs(dx);
    var pcy = p.y - playerH(p) * 0.5;

    if (e.burst > 0) {
      e.burstT -= dt;
      if (e.burstT <= 0) {
        e.burst--;
        e.burstT = 0.15;
        if (e.type === 'turret') enemyAimShoot(e, 0.05, bsp, { r: 7, dmg: def.dmg, col: '#ff5a4d' });
        else if (e.type === 'tank') enemyAimShoot(e, 0.04, bsp, { r: 7, dmg: def.dmg, col: '#ff5a4d' });
        else if (e.type === 'heli') enemyAimShoot(e, 0.05, bsp, { r: 7, dmg: def.dmg, col: '#ff5a4d' });
        else enemyAimShoot(e, 0.03, bsp, { r: 6.5, dmg: def.dmg, col: '#ff5a4d' });
        sfx('shoot');
        if (e.burst <= 0) e.fireT = rand(def.fireCd[0], def.fireCd[1]) * d.fireInt;
      }
    }

    switch (e.type) {
      case 'trooper': {
        e.facing = dx >= 0 ? 1 : -1;
        if (dist > 330) { e.vx = e.facing * def.spd; e.state = 'walk'; }
        else if (dist < 170) { e.vx = -e.facing * def.spd * 0.6; e.state = 'walk'; }
        else { e.vx = 0; e.state = 'idle'; }
        if (e.burst <= 0) {
          e.fireT -= dt;
          if (e.fireT <= 0 && dist < 780) { e.burst = 2; e.burstT = 0; }
        }
        break;
      }
      case 'shield': {
        e.turnT -= dt;
        if (e.turnT <= 0) { e.turnT = 1.15; e.facing = dx >= 0 ? 1 : -1; }
        var sspd = e.shieldBroken ? def.spd * 1.8 : def.spd;
        if (dist > 54) { e.vx = e.facing * sspd; e.state = 'walk'; }
        else { e.vx = 0; e.state = 'idle'; }
        e.fireT -= dt;
        if (e.fireT <= 0 && dist < 62) {
          e.fireT = 1.3 * d.fireInt;
          if (e.facing === (dx >= 0 ? 1 : -1)) hurtPlayer(def.dmg);
        }
        break;
      }
      case 'bazooka': {
        e.vx = 0; e.facing = dx >= 0 ? 1 : -1;
        if (e.burst <= 0) {
          e.fireT -= dt;
          if (e.fireT <= 0 && dist < 900) {
            e.fireT = rand(def.fireCd[0], def.fireCd[1]) * d.fireInt;
            var ang2 = Math.atan2(pcy - (e.y - 10), p.x - (e.x + e.facing * 18));
            ebullet(e.x + e.facing * 22, e.y - 10, Math.cos(ang2) * 310 * d.bSpd, Math.sin(ang2) * 310 * d.bSpd, { type: 'rocket', r: 9, dmg: def.dmg, spd: 310 * d.bSpd, homing: 0, explode: 56, life: 4.5, col: '#ff8a3d' });
            sfx('rocket');
          }
        }
        break;
      }
      case 'drone': {
        e.facing = dx >= 0 ? 1 : -1;
        if (dist > 300) e.vx = e.facing * def.spd;
        else if (dist < 190) e.vx = -e.facing * def.spd * 0.8;
        else e.vx = 0;
        e.y = e.baseY + Math.sin(e.t * 3.2 + e.id) * 16;
        if (e.burst <= 0) {
          e.fireT -= dt;
          if (e.fireT <= 0) {
            e.fireT = rand(def.fireCd[0], def.fireCd[1]) * d.fireInt;
            enemyAimShoot(e, 0.04, bsp, { r: 6.5, dmg: def.dmg, col: '#ff7ad0' });
          }
        }
        break;
      }
      case 'jeep': {
        e.facing = dx >= 0 ? 1 : -1;
        if (dist > 200) { e.vx = e.facing * def.spd; e.state = 'drive'; } else { e.vx = 0; e.state = 'idle'; }
        e.turnT -= dt;
        if (e.burst <= 0) {
          e.fireT -= dt;
          if (e.fireT <= 0 && dist < 820) { e.burst = 2; e.burstT = 0; }
        }
        if (Math.abs(p.x - e.x) < e.w * 0.45 && Math.abs(pcy - e.y) < e.h * 0.55) hurtPlayer(13);
        break;
      }
      case 'tank': {
        e.facing = dx >= 0 ? 1 : -1;
        if (dist > 460) e.vx = e.facing * def.spd; else e.vx = 0;
        if (e.burst <= 0) {
          e.fireT -= dt;
          if (e.fireT <= 0 && dist < 1050) {
            e.fireT = rand(def.fireCd[0], def.fireCd[1]) * d.fireInt;
            if (e.shellAlt) {
              // 포탄 (포물선)
              var ox = e.x + e.facing * e.w * 0.35, oy = e.y - e.h * 0.25;
              var T = 1.1; var vx = (p.x - ox) / T; var vy = ((G.groundY - 20) - oy - 0.5 * 1300 * T * T) / T;
              ebullet(ox, oy, vx, vy * d.bSpd, { type: 'shell', r: 9, dmg: def.dmg, grav: 1300, explode: 70, col: '#ff9a3d', life: 4 });
              sfx('cannon');
            } else { e.burst = 3; e.burstT = 0; }
            e.shellAlt = !e.shellAlt;
          }
        }
        if (Math.abs(p.x - e.x) < e.w * 0.45 && Math.abs(pcy - e.y) < e.h * 0.5) hurtPlayer(15);
        break;
      }
      case 'turret': {
        e.facing = dx >= 0 ? 1 : -1;
        if (e.burst <= 0) {
          e.fireT -= dt;
          if (e.fireT <= 0 && dist < 980) { e.burst = 4; e.burstT = 0; }
        }
        break;
      }
      case 'bomber': {
        e.vx = e.dir * def.spd;
        if (e.x < G.camX + 90) e.dir = 1;
        if (e.x > G.stageLen - 80) e.dir = -1;
        e.facing = e.dir;
        e.fireT -= dt;
        if (e.fireT <= 0) {
          e.fireT = rand(def.fireCd[0], def.fireCd[1]);
          ebullet(e.x, e.y + 16, 0, 140, { type: 'bomb', r: 10, dmg: def.dmg, grav: 780, explode: 72, col: '#ffb03d', life: 6 });
        }
        break;
      }
      case 'heli': {
        e.facing = dx >= 0 ? 1 : -1;
        if (dist > 440) e.vx = e.facing * def.spd;
        else if (dist < 300) e.vx = -e.facing * def.spd * 0.7;
        else e.vx = 0;
        e.y = e.baseY + Math.sin(e.t * 2.1 + e.id) * 22;
        if (e.burst <= 0) {
          e.fireT -= dt;
          if (e.fireT <= 0 && dist < 950) {
            e.fireT = rand(def.fireCd[0], def.fireCd[1]) * d.fireInt;
            if (e.shellAlt) {
              var ha = Math.atan2(pcy - (e.y + 14), p.x - e.x);
              ebullet(e.x, e.y + 14, Math.cos(ha) * 300 * d.bSpd, Math.sin(ha) * 300 * d.bSpd, { type: 'rocket', r: 9, dmg: def.dmg + 4, spd: 300 * d.bSpd, homing: 0, explode: 58, life: 4.5, col: '#ff8a3d' });
              sfx('rocket');
            } else { e.burst = 3; e.burstT = 0; }
            e.shellAlt = !e.shellAlt;
          }
        }
        break;
      }
    }

    /* 경직 (칼 베기·방패 파괴 등) — 잠시 멈춤 */
    if (e.stunT > 0) { e.stunT -= dt; e.vx = 0; e.burst = 0; e.state = 'idle'; if (e.fireT < 0.6) e.fireT = 0.6; }

    /* 적 탄 퍼짓기 (돌격/Contact) */
    if (e.state === 'walk' || e.state === 'drive') e.anim += dt * 2;
    /* 이동 */
    if (!def.fly) {
      e.x += (e.vx + (e.kbVx || 0)) * dt;
      if (e.kbVx) { e.kbVx *= Math.pow(0.015, dt); if (Math.abs(e.kbVx) < 8) e.kbVx = 0; }
      // 보스 아레나 밖으로는 못 나감
      var ax2 = G.stageLen - W;
      if (G.arenaLock) e.x = clamp(e.x, ax2 + 20, G.stageLen - 24);
      else e.x = clamp(e.x, G.camX + 20, G.stageLen - 24);
      /* 경사 지형: 지면 고도를 따라간다 */
      e.y = groundYAt(e.x) - e.h / 2;
    } else {
      e.x += e.vx * dt;
      e.x = clamp(e.x, G.camX + 40, G.stageLen - 44);
    }
  }

  /* ═══════════════════════════════════════════════════════════════
     플레이어 업데이트
     ═══════════════════════════════════════════════════════════════ */
  function updatePlayer(dt) {
    var p = G.player; if (!p) return;
    var k = G.keys;
    var move = (k.right ? 1 : 0) - (k.left ? 1 : 0);
    if (p.invulnT > 0) p.invulnT = Math.max(0, p.invulnT - dt);
    if (p.hurtT > 0) p.hurtT -= dt;
    if (p.rollCd > 0) p.rollCd = Math.max(0, p.rollCd - dt);
    if (p.fireCd > 0) p.fireCd -= dt;
    if (p.grenCd > 0) p.grenCd = Math.max(0, p.grenCd - dt);
    if (p.muzzleT > 0) p.muzzleT -= dt;
    if (p.dropT > 0) p.dropT -= dt;
    if (p.landT > 0) p.landT -= dt;
    if (p.meleeCd > 0) p.meleeCd = Math.max(0, p.meleeCd - dt);
    if (p.meleeT > 0) p.meleeT = Math.max(0, p.meleeT - dt);
    if (p.recoil > 0) p.recoil = Math.max(0, p.recoil - dt * 8);
    p.animT += dt;

    var rolling = p.rollT > 0;
    if (rolling) {
      p.rollT -= dt;
      p.crouch = false;
      p.vx = p.rollDir * ROLL_SPD;
      if (p.rollT <= 0) { p.rollT = 0; p.vx = p.rollDir * RUN_SPD * 0.4; }
    } else if (p.hurtT > 0) {
      // 피격 경직: 입력 무시
    } else {
      /* sr8: 옆(←/→)+↓ 를 함께 누르면 앉기 대신 45° 대각선 아래 조준 (지상·공중 공통) — ↓ 단독만 앉기 */
      p.crouch = !!k.down && p.onGround && move === 0;
      if (move !== 0) { p.facing = move; p.vx = move * RUN_SPD; p.runT += dt; }
      else p.vx = 0;
    }

    // 조준 (sr8: ←/→ + ↓ = ±45° 대각선 아래 사격 · 공중 ↓ 단독 = 수직 아래 사격)
    var up = !!k.up, dn = !!k.down;
    var side = move !== 0 || (!p.onGround && Math.abs(p.vx) > 40);
    if (dn && side) p.aim = 'ddown';
    else if (p.crouch) p.aim = 'fwd';
    else if (!p.onGround && dn) p.aim = 'down';
    else if (up) p.aim = side ? 'diag' : 'up';
    else p.aim = 'fwd';

    // 사격
    var wantFire = (k.fire || G.uiHeld.fire) && p.rollT <= 0 && p.hurtT <= 0;
    if (wantFire && p.fireCd <= 0) fireWeapon();

    // 근접 자동 칼 베기 (사격과 무관하게 작동 — 원거리 사격을 막지 않는다)
    updateMelee(p);

    // 이동 (수평)
    p.x += p.vx * dt;
    var minX = G.camX + 22, maxX = Math.min(G.camX + W - 26, G.stageLen - 28);
    p.x = clamp(p.x, minX, maxX);
    var curH = playerH(p);
    for (var si = 0; si < G.solids.length; si++) {
      var s = G.solids[si];
      if (p.x + 13 > s.x && p.x - 13 < s.x + s.w && p.y > s.y + 5 && p.y - curH < s.y + s.h - 2) {
        if (p.vx > 0) p.x = s.x - 13; else if (p.vx < 0) p.x = s.x + s.w + 13;
        /* 달려가다 장애물에 막히면 자동으로 뛰어넘는다 (멈춤 방지) */
        if (p.onGround && p.rollT <= 0 && p.hurtT <= 0 && move !== 0) { p.vy = JUMP_V * 0.94; p.onGround = false; p.jumps = 1; sfx('jump'); }
      }
    }

    // 중력 · 착지 (경사 지면: groundYAt(x) 를 따라간다)
    var prevY = p.y, wasGrounded = p.onGround;
    p.vy += GRAV * dt;
    if (p.vy > 1600) p.vy = 1600;
    p.y += p.vy * dt;
    var gndY = groundYAt(p.x);
    var landed = false;
    if (p.vy >= 0) {
      if (p.y >= gndY) { p.y = gndY; landed = true; }
      else {
        for (var s2 = 0; s2 < G.solids.length && !landed; s2++) {
          var so = G.solids[s2];
          if (p.x + 12 > so.x && p.x - 12 < so.x + so.w && prevY <= so.y + 3 && p.y >= so.y) { p.y = so.y; landed = true; }
        }
        if (!landed && p.dropT <= 0) {
          for (var pi2 = 0; pi2 < G.platforms.length; pi2++) {
            var pl = G.platforms[pi2];
            if (p.x + 10 > pl.x && p.x - 10 < pl.x + pl.w && prevY <= pl.y + 3 && p.y >= pl.y) { p.y = pl.y; landed = true; break; }
          }
        }
        /* 내리막을 달릴 때 지면에 붙어 미끄러지듯 따라간다 (공중으로 살짝 뜨지 않게) */
        if (!landed && wasGrounded && p.dropT <= 0 && p.vy < 820 && p.y >= gndY - 30) { p.y = gndY; landed = true; }
      }
    }
    if (landed) {
      if (!p.onGround && p.vy > 380) { p.landT = 0.14; for (var di = 0; di < 4; di++) G.particles.push({ x: p.x + rand(-12, 12), y: p.y, vx: rand(-70, 70), vy: rand(-40, 0), g: 300, life: 0.28, r: 3, col: 'rgba(255,255,255,.6)', type: 'dust' }); }
      p.vy = 0; p.onGround = true; p.jumps = 2;
    } else {
      p.onGround = false;
    }
    /* 지하 벙커: 천장 슬래브에 머리가 끼지 않게 막아 준다 */
    var uceil = undergroundCeilAt(p.x);
    if (uceil > 0) {
      var topLim = uceil + playerH(p);
      if (p.y < topLim) { p.y = topLim; if (p.vy < 0) p.vy = 0; }
    }
  }

  /* ═══════════════════════════════════════════════════════════════
     탄 · 수류탄 · 픽업 · 파티클 업데이트
     ═══════════════════════════════════════════════════════════════ */
  function rectHitCircle(rx, ry, rw, rh, cx, cy, cr) {
    var nx = clamp(cx, rx, rx + rw), ny = clamp(cy, ry, ry + rh);
    var dx = cx - nx, dy = cy - ny;
    return dx * dx + dy * dy <= cr * cr;
  }

  function updateBullets(dt) {
    var b;
    for (var i = G.bullets.length - 1; i >= 0; i--) {
      b = G.bullets[i];
      b.age += dt; b.life -= dt;
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.life <= 0 || b.y < -40 || b.y > VIEW.H + 40) { G.bullets.splice(i, 1); continue; }
      var dead = false;
      // 적
      for (var ei = 0; ei < G.enemies.length && !dead; ei++) {
        var e = G.enemies[ei]; if (!e.alive) continue;
        if (b.hits.indexOf(e.id) >= 0) continue;
        if (rectHitCircle(e.x - e.w / 2, e.y - e.h / 2, e.w, e.h, b.x, b.y, 5)) {
          /* 방패병: 정면 방패에 막히면 내구도가 깎이고(0이 되면 파편과 함께 파괴),
             위에서 내려꽂는 탄·뒤쪽·관통 레이저는 통과한다 */
          var blockedShield = false;
          if (e.type === 'shield' && !e.shieldBroken && b.pierce <= 0) {
            var fromFront = b.vx * e.facing < 0;
            var steepDown = b.vy > Math.abs(b.vx) * 0.55 + 60;
            if (fromFront && !steepDown) blockedShield = true;
          }
          if (blockedShield) {
            chipShield(e, 1);
            e.kbVx = (e.kbVx || 0) + b.vx * 0.05;
            if (e.stunT < 0.14) e.stunT = 0.14;
            for (var sp2 = 0; sp2 < 8; sp2++) {
              var a2 = rand(-1.1, 1.1) + (b.vx > 0 ? Math.PI : 0);
              G.particles.push({ x: b.x, y: b.y, vx: Math.cos(a2) * rand(120, 380), vy: Math.sin(a2) * rand(120, 320) - 80, g: 600, life: rand(0.18, 0.34), r: rand(2, 3.6), col: sp2 % 2 ? '#fff6d8' : '#bfeaff', type: 'spark' });
            }
            G.particles.push({ x: b.x, y: b.y, vx: 0, vy: 0, g: 0, life: 0.12, r: 11, col: 'rgba(220,245,255,.85)', type: 'flash' });
            sfx('shield');
            dead = true; break;
          }
          damageEnemy(e, b.dmg);
          b.hits.push(e.id);
          if (b.pierce > 0) b.pierce--; else dead = true;
        }
      }
      // 보스
      if (!dead) {
        var bs = G.boss;
        if (bs && (bs.state === 'active' || bs.state === 'warn')) {
          if (rectHitCircle(bs.x - bs.w / 2, bs.y - bs.h / 2, bs.w, bs.h, b.x, b.y, 5) && b.hits.indexOf(-1) < 0) {
            if (bs.state === 'active') { hitBoss(bs, b.dmg, b.x, b.y); b.hits.push(-1); if (b.pierce > 0) b.pierce--; else dead = true; }
          }
        }
      }
      // 상자
      if (!dead) {
        for (var ci = 0; ci < G.crates.length; ci++) {
          var c = G.crates[ci]; if (c.broken) continue;
          if (rectHitCircle(c.x - c.w / 2, c.y - c.h, c.w, c.h, b.x, b.y, 5)) {
            damageCrate(c, b.dmg);
            if (b.pierce > 0) b.pierce--; else dead = true;
            break;
          }
        }
      }
      if (dead) G.bullets.splice(i, 1);
      else if (b.vy > 0 && b.y > groundYAt(b.x) + 4) {
        var gyB = groundYAt(b.x);
        if (b.dd) {
          /* sr9: 45° 대각선 아래 탄이 지면·경사면에 닿으면 호박색·흰 리코셰 스파크 버스트 + 작은 먼지 퍼프 */
          groundHitFx(b.x, gyB, b.vx, b.vy);
        } else {
          /* 아래로 쏜 탄이 지면·경사면에 닿으면 먼지와 함께 소멸 */
          for (var gsp = 0; gsp < 3; gsp++) G.particles.push({ x: b.x + rand(-8, 8), y: gyB - 2, vx: rand(-95, 95), vy: rand(-170, -40), g: 700, life: rand(0.16, 0.3), r: rand(1.8, 3), col: '#ffe9b0', type: 'spark' });
        }
        G.bullets.splice(i, 1);
      }
    }
  }

  /* sr9: 45° 대각선 아래 탄의 지면 임팩트 — 밝은 호박색·흰 리코셰 스파크 버스트 + 작은 먼지 퍼프 */
  function groundHitFx(x, gy, bvx, bvy) {
    var ix = x, iy = gy - 2.5;
    /* 반사 방향: 들어온 45° 아래 각이 지면에 튕겨 위·앞으로 솟는 각 */
    var refA = Math.atan2(-Math.abs(bvy), bvx || 1);
    var i, sa, sv, slife;
    /* 톡 튀는 충격 링 + 밝은 섬광 */
    G.particles.push({ x: ix, y: iy, vx: 0, vy: 0, g: 0, life: 0.24, max: 0.24, r: 6, vr: 235, lw: 3.4, col: 'rgba(255,242,204,.96)', type: 'ring' });
    G.particles.push({ x: ix, y: iy, vx: 0, vy: 0, g: 0, life: 0.11, r: 11, col: 'rgba(255,236,170,.95)', type: 'flash' });
    /* 리코셰 불꽃 10줄기: 반사각 주변으로 흩어져 튀는 흰·호박색 스트리크 (rAF 한 프레임에도 길게 보임) + 둥근 잔불 4개 */
    for (i = 0; i < 14; i++) {
      if (i < 10) {
        sa = i < 7 ? refA + rand(-0.95, 0.95) : rand(-Math.PI * 0.95, -Math.PI * 0.05);
        sv = rand(270, 620); slife = rand(0.2, 0.38);
        G.particles.push({ x: ix + rand(-5, 5), y: iy, vx: Math.cos(sa) * sv, vy: Math.sin(sa) * sv - 55, g: 900, life: slife, max: slife, r: i === 0 ? 3.4 : rand(1.9, 3),
          col: i % 3 === 0 ? '#ffffff' : (i % 3 === 1 ? '#ffe27a' : '#ffb03d'), type: 'streak' });
      } else {
        sa = rand(-Math.PI * 0.9, -Math.PI * 0.1); sv = rand(120, 280);
        G.particles.push({ x: ix + rand(-6, 6), y: iy, vx: Math.cos(sa) * sv, vy: Math.sin(sa) * sv - 40, g: 780, life: rand(0.24, 0.44), r: rand(2, 3.2),
          col: i % 2 ? '#fff3c4' : '#ffcf6a', type: 'spark' });
      }
    }
    /* 작은 먼지 퍼프 */
    for (i = 0; i < 5; i++) G.particles.push({ x: ix + rand(-7, 7), y: gy - rand(2, 6), vx: rand(-70, 70), vy: rand(-78, -18), g: 0, life: rand(0.3, 0.54), r: rand(5, 11),
      col: i % 2 ? 'rgba(240,226,194,.6)' : 'rgba(214,196,160,.55)', type: 'smoke' });
  }

  /* ═══════════════════════════════════════════════════════════════
     엄폐·발판 막기 (sr7) — 적 탄이 나무판·강철 캣워크·모래주머니·콘크리트 블록·나무 상자에 막힌다
     ═══════════════════════════════════════════════════════════════ */
  function platBodyH(pl) { return pl.type === 'ledge' ? 26 : (pl.type === 'bridge' ? 16 : 20); }
  function coverBlockAt(o) {
    var i;
    /* ① 발판(나무판·다리·강철 캣워크) 몸체 — 위에 서 있는 플레이어 밑으로 올라오는 적 탄을 막는다 */
    for (i = 0; i < G.platforms.length; i++) {
      var pl = G.platforms[i];
      if (o.x < pl.x - 16 || o.x > pl.x + pl.w + 16) continue;
      if (rectHitCircle(pl.x, pl.y, pl.w, platBodyH(pl), o.x, o.y, o.r)) return { kind: 'plat', mat: pl.type === 'metal' ? 'metal' : 'wood' };
    }
    /* ② 지면 엄폐물 (모래주머니 · 콘크리트 블록) */
    for (i = 0; i < G.solids.length; i++) {
      var s = G.solids[i];
      if (o.x < s.x - 20 || o.x > s.x + s.w + 20) continue;
      if (rectHitCircle(s.x, s.y, s.w, s.h, o.x, o.y, o.r)) return { kind: 'cover', mat: s.type === 'block' ? 'concrete' : 'sand' };
    }
    /* ③ 나무 상자 */
    for (i = 0; i < G.crates.length; i++) {
      var c = G.crates[i]; if (c.broken) continue;
      if (o.x < c.x - 60 || o.x > c.x + 60) continue;
      if (rectHitCircle(c.x - c.w / 2, c.y - c.h, c.w, c.h, o.x, o.y, o.r)) return { kind: 'cover', mat: 'crate' };
    }
    return null;
  }
  /* 막힌 탄의 피드백: 재질별 스파크·나무 조각 · 미세 먼지 · 톡 튀는 링/섬광 (+ 작은 막힘 소리) */
  function blockFx(x, y, mat, bvx, bvy) {
    var sp = Math.hypot(bvx, bvy) || 1, nx = -bvx / sp, ny = -bvy / sp, ba = Math.atan2(ny, nx);
    var wood = mat === 'wood' || mat === 'crate', metal = mat === 'metal';
    var cols = wood ? ['#ffe2b0', '#e0a65a', '#b9783c', '#fff6df']
      : metal ? ['#f4fbff', '#9fe0ff', '#ffd45a', '#d6ecff']
      : mat === 'sand' ? ['#f6e2b0', '#d2b070', '#a98a50', '#fff3d0']
      : ['#eef2f8', '#a6b2c6', '#ffd45a', '#d7dee8'];
    var i, a, v;
    /* 톡 튀는 충격 링 + 밝은 섬광 */
    G.particles.push({ x: x, y: y, vx: 0, vy: 0, g: 0, life: 0.22, max: 0.22, r: 6, vr: 190, lw: 3, col: wood ? 'rgba(255,236,186,.95)' : (metal ? 'rgba(206,244,255,.95)' : 'rgba(250,240,210,.95)'), type: 'ring' });
    G.particles.push({ x: x, y: y, vx: 0, vy: 0, g: 0, life: 0.12, r: 13, col: wood ? 'rgba(255,236,190,.9)' : (metal ? 'rgba(210,244,255,.95)' : 'rgba(240,236,220,.9)'), type: 'flash' });
    for (i = 0; i < 8; i++) {
      a = ba + rand(-1.05, 1.05); v = rand(130, 360);
      if (wood && i < 4) G.particles.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: 700, life: rand(0.22, 0.4), r: rand(2.4, 4.2), col: cols[i], type: 'chip' });
      else G.particles.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50, g: 620, life: rand(0.16, 0.3), r: rand(2, 3.6), col: cols[i % 4], type: 'spark' });
    }
    for (i = 0; i < 4; i++) G.particles.push({ x: x + rand(-5, 5), y: y + rand(-3, 3), vx: nx * 46 + rand(-30, 30), vy: rand(-52, 4), g: 0, life: rand(0.26, 0.48), r: rand(6, 11),
      col: wood ? 'rgba(236,212,170,.55)' : (mat === 'sand' ? 'rgba(240,226,190,.55)' : 'rgba(220,228,240,.55)'), type: 'smoke' });
  }
  function blockSfx(mat) { sfx(mat === 'metal' || mat === 'concrete' ? 'shield' : mat === 'sand' ? 'rock' : 'brick'); }

  /* sr11: 적 탄 지형 착탄 — 땅·경사면·동굴 천장에 닿으면 짧은 불꽃·먼지 스파크와 함께 그 자리에서 소멸
     surf: 'ground'(지면·경사·언덕) | 'ceil'(지하 벙커 천장) */
  function terrainHitFx(x, y, surf, o) {
    var vx = o.vx || 0, vy = o.vy || 0;
    var sgn = vx >= 0 ? 1 : -1;
    /* 표면에 튕겨 나가는 방향: 지면은 위로, 천장은 아래로 */
    var base = surf === 'ceil' ? Math.atan2(Math.abs(vy), vx) : Math.atan2(-Math.abs(vy), vx);
    var i, a, v;
    /* 짧은 섬광 + 톡 튀는 작은 충격 링 */
    G.particles.push({ x: x, y: y, vx: 0, vy: 0, g: 0, life: 0.09, r: 7, col: 'rgba(255,236,180,.95)', type: 'flash' });
    G.particles.push({ x: x, y: y, vx: 0, vy: 0, g: 0, life: 0.17, max: 0.17, r: 4, vr: 150, lw: 2.4, col: 'rgba(255,240,205,.92)', type: 'ring' });
    /* 불꽃 스파크 6줄기 — 탄이 부딪힌 표면을 따라 반사각 주변으로 흩어진다 */
    for (i = 0; i < 6; i++) {
      a = base + rand(-0.85, 0.85); v = rand(130, 340);
      G.particles.push({ x: x + rand(-3, 3), y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (surf === 'ceil' ? 0 : 36), g: 640,
        life: rand(0.14, 0.26), r: rand(1.6, 2.8), col: i % 3 === 0 ? '#fff6e0' : (i % 3 === 1 ? '#ffe27a' : '#ffb04a'), type: 'spark' });
    }
    /* 작은 먼지 퍼프 3개 — 탄이 날아온 반대쪽으로 살짝 밀려난다 */
    for (i = 0; i < 3; i++) {
      G.particles.push({ x: x - sgn * rand(2, 9), y: y + (surf === 'ceil' ? rand(2, 5) : -rand(1, 4)),
        vx: -sgn * rand(24, 78), vy: surf === 'ceil' ? rand(10, 34) : rand(-42, -10), g: 0,
        life: rand(0.24, 0.42), r: rand(5, 9), col: i % 2 ? 'rgba(226,210,180,.5)' : 'rgba(200,184,152,.46)', type: 'smoke' });
    }
    sfx('rock');
  }

  function updateEBullets(dt) {
    var p = G.player;
    for (var i = G.ebullets.length - 1; i >= 0; i--) {
      var o = G.ebullets[i];
      o.life -= dt; o.spin = (o.spin || 0) + dt * 6;
      if (o.armed > 0) o.armed -= dt;
      if (o.type === 'mine') {
        // 근접 지뢰
        if (o.armed <= 0 && p && Math.hypot(p.x - o.x, (p.y - 16) - o.y) < 44) {
          explode(o.x, o.y, o.explode, o.dmg, false); G.ebullets.splice(i, 1); continue;
        }
        if (o.life <= 0) { G.ebullets.splice(i, 1); continue; }
        continue;
      }
      if (o.grav) o.vy += o.grav * dt;
      if (o.homing > 0 && o.spd > 0 && p) {
        var cur = Math.atan2(o.vy, o.vx);
        var want = Math.atan2((p.y - playerH(p) * 0.5) - o.y, p.x - o.x);
        var diff = want - cur;
        while (diff > Math.PI) diff -= TAU; while (diff < -Math.PI) diff += TAU;
        var turn = o.homing * dt;
        var na = cur + clamp(diff, -turn, turn);
        o.vx = Math.cos(na) * o.spd; o.vy = Math.sin(na) * o.spd;
        if (Math.random() < 0.5) G.particles.push({ x: o.x, y: o.y, vx: rand(-20, 20), vy: rand(-20, 20), g: 0, life: 0.35, r: 5, col: 'rgba(220,220,230,.5)', type: 'smoke' });
      }
      o.x += o.vx * dt; o.y += o.vy * dt;
      /* sr11: 지형(지면·경사·언덕 · 지하 벙커 천장) 충돌 — 적 탄도 땅속으로 뚫고 들어가지 못하고 표면에서 멈춘다.
         폭발형(shell·bomb·rocket·missile)은 기존 규칙대로 지형에 닿는 순간 폭발 */
      var eGy = groundYAt(o.x);
      var eBoom = (o.type === 'shell' || o.type === 'bomb' || o.type === 'rocket' || o.type === 'missile');
      if (o.y > eGy - 4) {
        if (eBoom) { explode(o.x, eGy - 14, o.explode || 60, o.dmg, false); }
        else terrainHitFx(o.x, eGy - 1, 'ground', o);
        G.terrainG++;
        if (G.terrainLog.length >= 30) G.terrainLog.shift();
        G.terrainLog.push({ x: Math.round(o.x), y: Math.round(eGy), surf: 'ground', type: o.type, boom: eBoom, t: +G.time.toFixed(2) });
        G.ebullets.splice(i, 1); continue;
      }
      var eCeil = undergroundCeilAt(o.x);
      if (eCeil > 0 && o.y < eCeil + 4) {
        if (eBoom) { explode(o.x, eCeil + 10, o.explode || 60, o.dmg, false); }
        else terrainHitFx(o.x, eCeil + 2, 'ceil', o);
        G.terrainC++;
        if (G.terrainLog.length >= 30) G.terrainLog.shift();
        G.terrainLog.push({ x: Math.round(o.x), y: eCeil, surf: 'ceil', type: o.type, boom: eBoom, t: +G.time.toFixed(2) });
        G.ebullets.splice(i, 1); continue;
      }
      if (o.life <= 0 || o.x < G.camX - 300 || o.x > G.camX + W + 300 || o.y > eGy + 40 || o.y < -500) { G.ebullets.splice(i, 1); continue; }
      // sr7: 발판·엄폐물 막기 — 플레이어 피격 판정보다 먼저 검사해, 숨어 있는 플레이어를 지킨다
      var blk = coverBlockAt(o);
      if (blk) {
        blockFx(o.x, o.y, blk.mat, o.vx, o.vy);
        if (blk.kind === 'plat') G.blockPlat++; else G.blockCover++;
        if (G.blockLog.length >= 30) G.blockLog.shift();
        G.blockLog.push({ x: Math.round(o.x), y: Math.round(o.y), kind: blk.kind, mat: blk.mat, type: o.type, t: +G.time.toFixed(2) });
        blockSfx(blk.mat);
        if (o.explode) explode(o.x, o.y, o.explode, o.dmg, false);
        G.ebullets.splice(i, 1); continue;
      }
      // 플레이어 충돌
      if (p) {
        var pcy = p.y - playerH(p) * 0.5;
        if (Math.hypot(p.x - o.x, pcy - o.y) < o.r + 13) {
          if (o.explode) { explode(o.x, o.y, o.explode, o.dmg, false); }
          else hurtPlayer(o.dmg);
          G.ebullets.splice(i, 1); continue;
        }
      }
      // 상대: 플레이어 총알이 적 탄을 지우지 않음(단순)
      // 상자 파괴(적 폭발만 물리)
      if (o.type === 'shell' || o.type === 'bomb') {
        for (var ci = 0; ci < G.crates.length; ci++) {
          var c = G.crates[ci]; if (c.broken) continue;
          if (rectHitCircle(c.x - c.w / 2, c.y - c.h, c.w, c.h, o.x, o.y, o.r)) {
            explode(o.x, o.y, o.explode || 60, o.dmg, false); G.ebullets.splice(i, 1); break;
          }
        }
      }
    }
  }

  function updateGrenades(dt) {
    for (var i = G.grenades.length - 1; i >= 0; i--) {
      var g = G.grenades[i];
      g.fuse -= dt; g.spin += dt * 12;
      g.vy += GRAV * 0.86 * dt;
      g.x += g.vx * dt; g.y += g.vy * dt;
      var gGy = groundYAt(g.x);
      if (g.y >= gGy - 5) {
        g.y = gGy - 5;
        if (g.vy > 180) { g.vy = -g.vy * 0.34; g.vx *= 0.62; g.bounced++; }
        else { g.vy = 0; g.vx *= 0.82; }
      }
      // 적·보스 직접 충돌 시 즉시 폭발
      var boom = g.fuse <= 0;
      if (!boom) {
        for (var ei = 0; ei < G.enemies.length; ei++) {
          var e = G.enemies[ei]; if (!e.alive) continue;
          if (rectHitCircle(e.x - e.w / 2, e.y - e.h / 2, e.w, e.h, g.x, g.y, g.r + 6)) { boom = true; break; }
        }
        var bs = G.boss;
        if (!boom && bs && bs.state === 'active' && rectHitCircle(bs.x - bs.w / 2, bs.y - bs.h / 2, bs.w, bs.h, g.x, g.y, g.r + 6)) boom = true;
      }
      if (boom) {
        explode(g.x, g.y, 118, 95, true);
        G.grenades.splice(i, 1);
      }
    }
  }

  function updatePickups(dt) {
    var p = G.player;
    for (var i = G.pickups.length - 1; i >= 0; i--) {
      var pk = G.pickups[i];
      pk.t += dt; pk.life -= dt;
      if (!pk.landed) {
        pk.vy += GRAV * 0.8 * dt;
        pk.x += pk.vx * dt; pk.y += pk.vy * dt;
        var restY = groundYAt(pk.x) - 16;
        for (var si = 0; si < G.solids.length; si++) { var s = G.solids[si]; if (pk.x > s.x - 10 && pk.x < s.x + s.w + 10 && pk.y >= s.y - 16 && pk.y < s.y + 20) restY = s.y - 16; }
        if (pk.y >= restY) { pk.y = restY; pk.landed = true; pk.vy = 0; }
      }
      if (pk.dead || pk.life <= 0) { G.pickups.splice(i, 1); continue; }
      if (p && Math.abs(p.x - pk.x) < 32 && Math.abs((p.y - playerH(p) * 0.5) - (pk.y - 4)) < 44) collectPickup(pk);
    }
  }

  function updateFx(dt) {
    var i;
    for (i = G.explosions.length - 1; i >= 0; i--) {
      var ex = G.explosions[i]; ex.t += dt;
      ex.r = ex.maxR * Math.min(1, ex.t / (ex.life * 0.55));
      if (ex.t >= ex.life) G.explosions.splice(i, 1);
    }
    for (i = G.particles.length - 1; i >= 0; i--) {
      var q = G.particles[i];
      q.life -= dt;
      if (q.type === 'flame') { q.x += q.vx * dt; q.y += q.vy * dt; q.r += dt * 16; }
      else if (q.type === 'flash') { q.r += dt * 70; }
      else if (q.type === 'ring') { q.r += (q.vr || 150) * dt; }
      else { if (q.g) q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; if (q.type === 'shard') q.rot = (q.rot || 0) + (q.vr || 0) * dt; }
      if (q.life <= 0) G.particles.splice(i, 1);
    }
    for (i = G.slashes.length - 1; i >= 0; i--) { var sl2 = G.slashes[i]; sl2.t += dt; if (sl2.t >= sl2.life) G.slashes.splice(i, 1); }
    if (G.particles.length > 260) G.particles.splice(0, G.particles.length - 260);
    for (i = G.texts.length - 1; i >= 0; i--) {
      var tx = G.texts[i]; tx.life -= dt; tx.y += tx.vy * dt; tx.vy *= 0.94;
      if (tx.life <= 0) G.texts.splice(i, 1);
    }
    for (i = G.freed.length - 1; i >= 0; i--) {
      var fr = G.freed[i]; fr.t += dt; fr.x += 300 * dt;
      if (fr.t > 3.2) G.freed.splice(i, 1);
    }
    for (i = G.crates.length - 1; i >= 0; i--) {
      var c = G.crates[i]; if (c.hitFlash > 0) c.hitFlash = Math.max(0, c.hitFlash - dt * 6);
      if (c.wob > 0) c.wob = Math.max(0, c.wob - dt);
    }
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 34);
    if (G.hurtFlash > 0) G.hurtFlash = Math.max(0, G.hurtFlash - dt * 2.2);
    if (G.flashA > 0) G.flashA = Math.max(0, G.flashA - dt * 1.6);
    if (G.banner) { G.banner.life -= dt; if (G.banner.life <= 0) G.banner = null; }
  }

  /* ═══════════════════════════════════════════════════════════════
     결과 계산
     ═══════════════════════════════════════════════════════════════ */
  function showResult(kind) {
    if (G.resultShown) return;
    G.resultShown = true;
    if (kind === 'clear') {
      var st = G.stageN, pg = prog();
      var hpRatio = G.player ? G.player.hp / G.player.maxHp : 0;
      var stars = 1 + (hpRatio >= 0.4 ? 1 : 0) + (hpRatio >= 0.75 ? 1 : 0);
      var clearBonus = Math.round((800 + st * 100 + G.player.hp * 8) * DIFFS[G.diff].scoreMul);
      G.score += clearBonus;
      var prevStars = pg.stars[st] || 0;
      var prevBest = pg.best[st] || 0;
      var newBest = G.score > prevBest;
      if (stars > prevStars) pg.stars[st] = stars;
      if (newBest) pg.best[st] = Math.round(G.score);
      pg.unlocked = Math.max(pg.unlocked, Math.min(15, st + 1));
      G.save.lastStage = Math.min(15, st + 1);
      persist();
      if (G.score > G.best) { G.best = Math.round(G.score); try { Arcade.storage.set(BEST_KEY, G.best); } catch (e) {} }
      G.result = { kind: 'clear', stage: st, score: Math.round(G.score), kills: G.kills, time: G.time, hp: Math.round(G.player.hp), stars: stars, bonus: clearBonus, newBest: newBest, all: st >= 15, next: Math.min(15, st + 1) };
      G.status = 'clear';
      sfx(st >= 15 ? 'allclear' : 'clear');
    } else {
      G.result = { kind: 'over', stage: G.stageN, score: Math.round(G.score), kills: G.kills, time: G.time, hp: 0, stars: 0, all: false, next: G.stageN };
      G.status = 'over';
      sfx('over');
    }
    renderResult();
  }

  /* ═══════════════════════════════════════════════════════════════
     메인 스텝
     ═══════════════════════════════════════════════════════════════ */
  function stepGame(dt) {
    if (G.status === 'menu') { G.t += dt; return; }
    G.t += dt;
    updateFx(dt);
    var p = G.player;

    if (G.status === 'clearWait') { G.clearT -= dt; if (G.clearT <= 0) showResult('clear'); return; }
    if (G.status === 'overWait') { G.overT -= dt; if (G.overT <= 0) showResult('over'); return; }
    if (G.status === 'clear' || G.status === 'over') return;

    G.time += dt;

    updatePlayer(dt);

    /* 웨이브 트리거 */
    if (p && !G.arenaLock && !G.freezeWaves) {
      while (G.waveIdx < G.waves.length && p.x >= G.waves[G.waveIdx].x) {
        spawnWave(G.waves[G.waveIdx]); G.waveIdx++;
      }
      if (p.x >= G.arenaTrigger && !G.bossDefeated) spawnBoss();
    }

    /* 카메라 */
    if (G.arenaLock) { G.camX = G.stageLen - W; }
    else if (p) { G.camX = clamp(p.x - W * 0.36, 0, G.stageLen - W); }
    /* 부드러운 상하 카메라 추적 (경사 오르내림에 따라 미세하게 따라간다 · 보스 아레나는 고정) */
    var camYT = 0;
    if (p && !G.arenaLock) camYT = clamp((p.y - G.groundY) * 0.46, -46, 40);
    G.camY += (camYT - G.camY) * Math.min(1, dt * 4.2);
    /* 지형 구역 진입 배너 (다리 위 · 산속 · 지하 벙커) */
    if (p) {
      var znow = zoneAt(p.x), zt = znow ? znow.type : '';
      if (zt !== G.zoneCur) {
        if (zt && !G.boss) G.banner = { t: 'zone', text: ZONE_NAMES[zt], sub: '지형 구역', life: 1.25 };
        G.zoneCur = zt;
      }
    }

    /* 적 */
    for (var i = 0; i < G.enemies.length; i++) { if (G.enemies[i].alive) updateEnemy(G.enemies[i], dt); }
    for (var r = G.enemies.length - 1; r >= 0; r--) { if (!G.enemies[r].alive) G.enemies.splice(r, 1); }

    if (G.boss) updateBoss(dt);

    updateBullets(dt);
    updateEBullets(dt);
    updateGrenades(dt);
    updatePickups(dt);
  }

  /* ═══════════════════════════════════════════════════════════════
     렌더링 — 배경 · 지형 · 적 · 보스
     ═══════════════════════════════════════════════════════════════ */
  var ctx = null, canvas = null, els = {};
  var hudT = 0, lastHud = {};

  function h1(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function ell(c, x, y, rx, ry) { c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU); }
  function glow(c, x, y, r, col, a) {
    if (r <= 0) return;
    var g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.save(); c.globalAlpha = clamp(a == null ? 1 : a, 0, 1); c.globalCompositeOperation = 'lighter';
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.restore();
  }
  function drawCloud(c, x, y, s, col) {
    c.save(); c.fillStyle = col; c.globalAlpha = 0.9;
    ell(c, x, y, 46 * s, 18 * s); c.fill();
    ell(c, x - 30 * s, y + 6 * s, 30 * s, 14 * s); c.fill();
    ell(c, x + 26 * s, y + 4 * s, 34 * s, 16 * s); c.fill();
    ell(c, x - 6 * s, y - 12 * s, 26 * s, 16 * s); c.fill();
    c.restore();
  }

  /* ── 하늘 · 원경 · 근경 ── */
  function drawHills(c, off, baseY, gy, col, seed, amp) {
    c.beginPath(); c.moveTo(0, gy + 80);
    for (var x = 0; x <= W; x += 20) {
      var wx = x + off;
      var y = baseY - (Math.sin(wx * 0.0042 + seed) * amp + Math.sin(wx * 0.0091 + seed * 1.7) * amp * 0.45 + Math.sin(wx * 0.0016 + seed * 0.6) * amp * 0.8);
      c.lineTo(x, y);
    }
    c.lineTo(W, gy + 80); c.closePath(); c.fillStyle = col; c.fill();
  }

  function drawBackdrop(c, pal, camX, gy, t, st) {
    var g = c.createLinearGradient(0, 0, 0, gy + 30);
    g.addColorStop(0, pal.skyTop); g.addColorStop(0.55, pal.skyMid); g.addColorStop(1, pal.skyBot);
    c.fillStyle = g; c.fillRect(0, 0, W, gy + 30);

    if (pal.stars) {
      for (var i = 0; i < 74; i++) {
        var sx = (h1(i * 1.7) * W + camX * 0.015) % W; if (sx < 0) sx += W;
        var sy = h1(i * 2.3 + 5) * gy * 0.62;
        var tw = 0.45 + 0.55 * Math.abs(Math.sin(t * (0.8 + h1(i) * 1.8) + i));
        c.fillStyle = 'rgba(235,242,255,' + (tw * 0.85) + ')';
        c.beginPath(); c.arc(sx, sy, 1.1 + h1(i + 3) * 1.5, 0, TAU); c.fill();
      }
    }
    /* 해 / 달 */
    var sunX = W * 0.77, sunY = gy * 0.28;
    glow(c, sunX, sunY, 190, pal.sunGlow || 'rgba(255,240,180,.4)', 0.9);
    c.fillStyle = pal.sun; c.beginPath(); c.arc(sunX, sunY, 46, 0, TAU); c.fill();
    if (pal.stars && st && st.weather === 'night') { c.fillStyle = pal.skyTop; c.globalAlpha = 0.35; c.beginPath(); c.arc(sunX + 16, sunY - 12, 38, 0, TAU); c.fill(); c.globalAlpha = 1; }

    /* 구름 */
    for (var ci = 0; ci < 7; ci++) {
      var span = 2000;
      var cx0 = ((h1(ci * 3.1 + 1) * span - camX * 0.1 - t * (4 + ci)) % span + span) % span - 300;
      var cy0 = gy * (0.1 + h1(ci * 1.9 + 4) * 0.3);
      drawCloud(c, cx0, cy0, 0.65 + h1(ci + 8) * 0.8, pal.cloud);
    }

    /* 먼 산 */
    drawHills(c, camX * 0.16, gy - gy * 0.1, gy, pal.hillFar, 1.3 + (st ? st.n : 1), gy * 0.12);

    /* 바다 (항구 스테이지) */
    if (pal.sea) {
      var seaTop = gy - gy * 0.2;
      var sg = c.createLinearGradient(0, seaTop, 0, gy);
      sg.addColorStop(0, pal.sea); sg.addColorStop(1, pal.sea2);
      c.fillStyle = sg; c.fillRect(0, seaTop, W, gy - seaTop + 4);
      c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 2.5; c.lineCap = 'round';
      for (var wv = 0; wv < 14; wv++) {
        var wy = seaTop + 8 + (wv % 7) * ((gy - seaTop) / 8) + h1(wv) * 6;
        var wxx = ((h1(wv * 5.3) * 1400 - camX * 0.22 + Math.sin(t * 1.2 + wv) * 10) % 1400 + 1400) % 1400 - 80;
        c.globalAlpha = 0.5; c.beginPath(); c.moveTo(wxx, wy); c.quadraticCurveTo(wxx + 22, wy - 4, wxx + 46, wy); c.stroke();
      }
      c.globalAlpha = 1;
    }

    /* 중간 산 */
    drawHills(c, camX * 0.34, gy - gy * 0.045, gy, pal.hillMid, 4.1 + (st ? st.n : 1), gy * 0.075);

    /* 근경 실루엣 (바이옴별) */
    var deco = (st && st.deco) || 'trees';
    var sp = 330;
    var startK = Math.floor((camX * 0.55 - 300) / sp), endK = Math.ceil((camX * 0.55 + W + 300) / sp);
    for (var k = startK; k <= endK; k++) {
      var sx2 = k * sp + h1(k * 2.7) * 130 - camX * 0.55;
      var sd = h1(k * 4.3 + 2);
      drawScenery(c, deco, sx2, gy + 8, sd, pal, t, k);
    }
  }

  function drawScenery(c, deco, x, baseY, sd, pal, t, k) {
    var i;
    if (deco === 'trees') {
      var th = 120 + sd * 90;
      c.fillStyle = '#3b2c1c';
      rr(c, x - 9, baseY - th, 18, th + 6, 8); c.fill();
      c.fillStyle = pal.tree;
      ell(c, x, baseY - th - 14, 58 + sd * 16, 44 + sd * 8); c.fill();
      ell(c, x - 40, baseY - th + 12, 38, 30); c.fill();
      ell(c, x + 42, baseY - th + 10, 40, 30); c.fill();
      c.fillStyle = pal.tree2;
      ell(c, x - 18, baseY - th - 30, 34, 24); c.fill();
      ell(c, x + 22, baseY - th - 16, 26, 20); c.fill();
      /* 덩굴 */
      c.strokeStyle = pal.tree2; c.lineWidth = 4; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x - 46, baseY - th + 6); c.quadraticCurveTo(x - 58, baseY - th + 40, x - 50, baseY - th + 70); c.stroke();
      c.beginPath(); c.moveTo(x + 48, baseY - th + 6); c.quadraticCurveTo(x + 60, baseY - th + 34, x + 54, baseY - th + 58); c.stroke();
    } else if (deco === 'cacti') {
      if (sd < 0.22) {
        /* 피라미드 실루엣 */
        c.fillStyle = pal.hillNear;
        c.beginPath(); c.moveTo(x - 110, baseY); c.lineTo(x, baseY - 150 - sd * 200); c.lineTo(x + 110, baseY); c.closePath(); c.fill();
        c.fillStyle = pal.hillMid; c.beginPath(); c.moveTo(x, baseY - 150 - sd * 200); c.lineTo(x + 110, baseY); c.lineTo(x + 30, baseY); c.closePath(); c.fill();
      } else {
        var ch = 74 + sd * 50;
        c.fillStyle = pal.tree;
        rr(c, x - 11, baseY - ch, 22, ch + 4, 11); c.fill();
        rr(c, x - 42, baseY - ch * 0.72, 15, ch * 0.42, 7); c.fill();
        rr(c, x - 42, baseY - ch * 0.72, 46, 15, 7); c.fill();
        rr(c, x + 28, baseY - ch * 0.86, 15, ch * 0.52, 7); c.fill();
        rr(c, x - 2, baseY - ch * 0.86, 46, 15, 7); c.fill();
        c.fillStyle = pal.tree2;
        rr(c, x - 6, baseY - ch + 6, 5, ch - 14, 2.5); c.fill();
      }
    } else if (deco === 'port') {
      if (sd < 0.28) {
        /* 등대 */
        var lh = 150 + sd * 60;
        c.fillStyle = '#e8e2d2'; c.beginPath(); c.moveTo(x - 20, baseY); c.lineTo(x - 12, baseY - lh); c.lineTo(x + 12, baseY - lh); c.lineTo(x + 20, baseY); c.closePath(); c.fill();
        c.fillStyle = '#c04a3a';
        c.beginPath(); c.moveTo(x - 17, baseY - lh * 0.33); c.lineTo(x - 15.5, baseY - lh * 0.56); c.lineTo(x + 15.5, baseY - lh * 0.56); c.lineTo(x + 17, baseY - lh * 0.33); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(x - 13, baseY - lh * 0.78); c.lineTo(x - 12, baseY - lh * 0.92); c.lineTo(x + 12, baseY - lh * 0.92); c.lineTo(x + 13, baseY - lh * 0.78); c.closePath(); c.fill();
        c.fillStyle = '#3a2a30'; rr(c, x - 15, baseY - lh - 10, 30, 12, 5); c.fill();
        c.fillStyle = '#ffe9a0'; rr(c, x - 9, baseY - lh + 2, 18, 12, 4); c.fill();
        if (pal.stars) {
          var beam = c.createLinearGradient(x, 0, x - 420, 0);
          beam.addColorStop(0, 'rgba(255,240,160,.4)'); beam.addColorStop(1, 'rgba(255,240,160,0)');
          c.fillStyle = beam; c.beginPath(); c.moveTo(x, baseY - lh + 6); c.lineTo(x - 460, baseY - lh - 70 + Math.sin(t * 0.5 + k) * 26); c.lineTo(x - 460, baseY - lh + 96 + Math.sin(t * 0.5 + k) * 26); c.closePath(); c.fill();
        }
      } else if (sd < 0.62) {
        /* 항만 크레인 */
        c.strokeStyle = pal.hillNear; c.lineWidth = 9; c.lineCap = 'round';
        c.beginPath(); c.moveTo(x - 34, baseY); c.lineTo(x - 34, baseY - 150); c.lineTo(x + 60, baseY - 150); c.moveTo(x + 26, baseY); c.lineTo(x + 26, baseY - 150); c.stroke();
        c.beginPath(); c.moveTo(x - 34, baseY - 150); c.lineTo(x + 26, baseY - 110); c.moveTo(x + 26, baseY - 150); c.lineTo(x - 34, baseY - 110); c.stroke();
        c.lineWidth = 3; c.beginPath(); c.moveTo(x + 48, baseY - 150); c.lineTo(x + 48, baseY - 96); c.stroke();
        c.fillStyle = '#c04a3a'; rr(c, x + 38, baseY - 98, 20, 16, 4); c.fill();
      } else {
        /* 컨테이너 더미 */
        var cols = ['#c0563a', '#3a6a8a', '#c99a3a', '#4a7a5a'];
        for (i = 0; i < 3; i++) {
          c.fillStyle = cols[(k + i) % 4];
          rr(c, x - 50, baseY - 30 - i * 30, 100, 28, 4); c.fill();
          c.fillStyle = 'rgba(0,0,0,.18)'; rr(c, x - 44, baseY - 24 - i * 30, 88, 3, 1.5); c.fill();
        }
      }
    } else if (deco === 'pines') {
      var ph2 = 100 + sd * 80;
      c.fillStyle = '#3a2a1c'; rr(c, x - 7, baseY - 30, 14, 34, 4); c.fill();
      for (i = 0; i < 3; i++) {
        var w2 = (48 - i * 10), yb = baseY - 24 - i * (ph2 / 4.2);
        c.fillStyle = pal.tree; c.beginPath();
        c.moveTo(x - w2, yb); c.quadraticCurveTo(x - w2 * 0.4, yb - 20, x, yb - ph2 / 2.6); c.quadraticCurveTo(x + w2 * 0.4, yb - 20, x + w2, yb); c.closePath(); c.fill();
        c.fillStyle = pal.tree2; c.beginPath();
        c.moveTo(x - w2 * 0.9, yb - 2); c.quadraticCurveTo(x - 4, yb - 20, x, yb - ph2 / 2.6); c.quadraticCurveTo(x + w2 * 0.25, yb - 18, x + w2 * 0.5, yb - 2); c.closePath(); c.fill();
        if (sd > 0.35) { c.fillStyle = 'rgba(255,255,255,.85)'; ell(c, x, yb - ph2 / 2.6 + 8, w2 * 0.34, 6); c.fill(); }
      }
    } else if (deco === 'basalt') {
      var bh = 90 + sd * 110;
      for (i = 0; i < 4; i++) {
        var bx = x - 54 + i * 32, hh = bh * (0.6 + h1(k * 3 + i) * 0.5);
        c.fillStyle = i % 2 ? pal.hillMid : pal.hillNear;
        rr(c, bx, baseY - hh, 26, hh + 4, 6); c.fill();
        c.fillStyle = 'rgba(255,255,255,.06)'; rr(c, bx + 3, baseY - hh + 3, 5, hh - 8, 2.5); c.fill();
      }
      c.strokeStyle = pal.accent; c.globalAlpha = 0.55 + 0.25 * Math.sin(t * 2 + k); c.lineWidth = 3; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x - 28, baseY); c.lineTo(x - 16, baseY - 32); c.lineTo(x - 24, baseY - 60); c.stroke();
      c.globalAlpha = 1;
    } else if (deco === 'factory') {
      var ch2 = 150 + sd * 90;
      c.fillStyle = pal.hillMid; rr(c, x - 26, baseY - ch2, 44, ch2 + 4, 6); c.fill();
      c.fillStyle = pal.hillNear; rr(c, x - 30, baseY - ch2 - 10, 52, 14, 6); c.fill();
      c.fillStyle = pal.hillNear; rr(c, x + 34, baseY - 84, 54, 88, 10); c.fill();
      c.fillStyle = pal.accent; rr(c, x - 22, baseY - ch2 + 16, 36, 8, 4); c.fill();
      glow(c, x - 4, baseY - ch2 - 20, 46, 'rgba(255,120,40,.55)', 0.7 + 0.2 * Math.sin(t * 3 + k));
      for (i = 0; i < 4; i++) { var py = baseY - ch2 - 26 - i * 24 - ((t * 22 + k * 13) % 24); var px2 = x + 8 + Math.sin(t + i + k) * 14; c.fillStyle = 'rgba(120,100,110,' + (0.4 - i * 0.08) + ')'; ell(c, px2, py, 16 + i * 6, 12 + i * 4); c.fill(); }
    } else { /* fortress */
      var tw = 110 + sd * 60;
      c.fillStyle = pal.hillMid; rr(c, x - 40, baseY - tw, 80, tw + 4, 6); c.fill();
      c.fillStyle = pal.hillNear; rr(c, x - 48, baseY - tw - 14, 22, 22, 5); c.fill(); rr(c, x - 11, baseY - tw - 14, 22, 22, 5); c.fill(); rr(c, x + 26, baseY - tw - 14, 22, 22, 5); c.fill();
      c.fillStyle = pal.accent; rr(c, x - 12, baseY - tw + 28, 24, 30, 6); c.fill();
      c.fillStyle = pal.hillNear; rr(c, x - 5, baseY - tw + 34, 10, 24, 3); c.fill();
      c.strokeStyle = pal.accent; c.lineWidth = 4; c.beginPath(); c.moveTo(x + 30, baseY - tw - 20); c.lineTo(x + 30, baseY - tw - 62); c.stroke();
      c.fillStyle = '#e0443c'; c.beginPath(); c.moveTo(x + 32, baseY - tw - 62); c.lineTo(x + 64, baseY - tw - 52); c.lineTo(x + 32, baseY - tw - 42); c.closePath(); c.fill();
    }
  }

  /* ── 지면 (경사 윤곽 groundYAt(x) 를 따라 그린다) ── */
  function drawGround(c, pal, camX, gy, t) {
    var BOT = VIEW.H + 260;
    c.fillStyle = pal.groundBody; fillBelowContour(c, camX, -12, W + 12, 0, BOT);
    c.fillStyle = pal.groundBody2; fillBelowContour(c, camX, -12, W + 12, 44, BOT);
    c.fillStyle = pal.groundTop; fillContourBand(c, camX, -12, W + 12, 0, 16);
    c.fillStyle = pal.groundEdge; fillContourBand(c, camX, -12, W + 12, 0, 4);
    /* 질감 */
    var step = 52;
    var k0 = Math.floor((camX - 60) / step), k1 = Math.ceil((camX + W + 60) / step);
    for (var k = k0; k <= k1; k++) {
      var wx = k * step + h1(k * 1.3) * 20;
      var x = wx - camX;
      if (x < -40 || x > W + 40) continue;
      var yy0 = gyAtWorld(wx, 0);
      var hh = h1(k * 2.9);
      if (hh < 0.45) {
        c.fillStyle = pal.groundBody2; ell(c, x, yy0 + 26 + hh * 30, 8 + hh * 8, 3.5); c.fill();
      } else {
        c.strokeStyle = pal.groundTop; c.lineWidth = 3; c.lineCap = 'round';
        c.beginPath(); c.moveTo(x, yy0 + 16); c.lineTo(x - 3, yy0 + 22); c.moveTo(x + 3, yy0 + 16); c.lineTo(x + 5, yy0 + 21); c.stroke();
      }
      if (pal.lava && hh > 0.6) {
        c.strokeStyle = pal.accent; c.globalAlpha = 0.5 + 0.3 * Math.sin(t * 2.4 + k); c.lineWidth = 3;
        c.beginPath(); c.moveTo(x - 18, yy0 + 22); c.lineTo(x - 6, yy0 + 30); c.lineTo(x + 8, yy0 + 26); c.lineTo(x + 20, yy0 + 36); c.stroke();
        c.globalAlpha = 1;
      }
    }
  }

  /* ── 발판 · 장애물 · 상자 ── */
  function drawPlatform(c, pl, pal) {
    var x = pl.x, y = pl.y, w = pl.w;
    if (pl.type === 'bridge') {
      c.fillStyle = pal.platBody; rr(c, x - 6, y - 2, w + 12, 16, 7); c.fill();
      c.fillStyle = pal.platTop; rr(c, x, y - 3, w, 10, 5); c.fill();
      c.strokeStyle = pal.platEdge; c.lineWidth = 2; c.lineCap = 'round';
      for (var i = 14; i < w; i += 26) { c.beginPath(); c.moveTo(x + i, y - 1); c.lineTo(x + i, y + 6); c.stroke(); }
      c.fillStyle = pal.platBody; rr(c, x + 6, y + 6, 9, 34, 4); c.fill(); rr(c, x + w - 15, y + 6, 9, 34, 4); c.fill();
      c.strokeStyle = pal.platEdge; c.lineWidth = 3; c.beginPath(); c.moveTo(x + 4, y + 2); c.lineTo(x + 4, y - 26); c.lineTo(x + 16, y - 26); c.moveTo(x + w - 4, y + 2); c.lineTo(x + w - 4, y - 26); c.lineTo(x + w - 16, y - 26); c.stroke();
    } else if (pl.type === 'ledge') {
      c.fillStyle = pal.platBody; rr(c, x, y, w, 26, 12); c.fill();
      c.fillStyle = pal.platTop; rr(c, x, y - 2, w, 12, 6); c.fill();
      c.fillStyle = pal.platEdge; rr(c, x + 6, y - 2, w - 12, 3.5, 1.7); c.fill();
      c.fillStyle = pal.platBody; ell(c, x + w * 0.25, y + 26, 14, 7); c.fill(); ell(c, x + w * 0.7, y + 26, 10, 6); c.fill();
    } else {
      c.fillStyle = '#2a3444'; rr(c, x - 4, y - 3, w + 8, 22, 4); c.fill();
      c.fillStyle = '#6a7a90'; rr(c, x, y - 2, w, 12, 3); c.fill();
      c.fillStyle = '#c6d4e8'; rr(c, x, y - 2, w, 3.5, 1.7); c.fill();
      c.fillStyle = pal.accent;
      for (var rv = 12; rv < w - 6; rv += 30) { c.beginPath(); c.arc(x + rv, y + 4, 2.2, 0, TAU); c.fill(); }
      c.fillStyle = '#2a3444'; rr(c, x + 8, y + 14, 8, 26, 3); c.fill(); rr(c, x + w - 16, y + 14, 8, 26, 3); c.fill();
    }
  }

  function drawSolid(c, s) {
    if (s.type === 'sandbag') {
      var bs = 23, gyb = s.y + s.h;
      for (var row = 0; row < 3; row++) {
        for (var i = 0; i < 3; i++) {
          var bx = s.x + 4 + i * (s.w - 8) / 3 + (row % 2 ? 6 : 0);
          if (row === 2 && i === 2) continue;
          if (bx + 14 > s.x + s.w) continue;
          var by = gyb - 12 - row * 15;
          c.fillStyle = '#b8935a'; ell(c, bx + 12, by, 15, 9.5); c.fill();
          c.fillStyle = '#d9b678'; ell(c, bx + 10, by - 2.5, 11, 6); c.fill();
          c.strokeStyle = '#8a6a3a'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(bx + 2, by + 1); c.lineTo(bx + 22, by + 1); c.stroke();
        }
      }
    } else {
      c.fillStyle = '#2e3646'; rr(c, s.x - 3, s.y - 3, s.w + 6, s.h + 6, 8); c.fill();
      c.fillStyle = '#6a768c'; rr(c, s.x, s.y, s.w, s.h, 6); c.fill();
      c.fillStyle = '#8e9cb4'; rr(c, s.x + 4, s.y + 4, s.w - 8, 8, 4); c.fill();
      c.strokeStyle = '#3a4458'; c.lineWidth = 4; c.beginPath(); c.moveTo(s.x + 8, s.y + 14); c.lineTo(s.x + s.w - 8, s.y + s.h - 6); c.stroke();
      c.fillStyle = '#ffd45a'; rr(c, s.x + 6, s.y + s.h - 12, s.w - 12, 5, 2.5); c.fill();
    }
  }

  function drawCrate(c, cr, t) {
    if (cr.broken) return;
    c.save();
    c.translate(cr.x, cr.y);
    if (cr.wob > 0) c.rotate(Math.sin(cr.wob * 60) * 0.035);
    c.translate(-cr.w / 2, -cr.h);
    var w = cr.w, h = cr.h;
    c.fillStyle = '#7a4a22'; rr(c, -2, -2, w + 4, h + 4, 8); c.fill();
    c.fillStyle = '#d39a54'; rr(c, 0, 0, w, h, 6); c.fill();
    c.fillStyle = '#eec27e'; rr(c, 3, 3, w - 6, 9, 4); c.fill();
    c.strokeStyle = '#9a642e'; c.lineWidth = 3; c.beginPath(); c.moveTo(4, 4); c.lineTo(w - 4, h - 4); c.moveTo(w - 4, 4); c.lineTo(4, h - 4); c.stroke();
    c.fillStyle = '#8a5626'; rr(c, 0, h / 2 - 4, w, 8, 3); c.fill();
    c.strokeStyle = '#7a4a22'; c.lineWidth = 3; rr(c, 1.5, 1.5, w - 3, h - 3, 6); c.stroke();
    if (cr.pow) {
      c.strokeStyle = '#5a8ad0'; c.lineWidth = 4; c.lineCap = 'round';
      c.beginPath(); c.moveTo(0, 6); c.lineTo(w, h - 6); c.stroke();
      c.fillStyle = '#2a2e3a'; rr(c, w / 2 - 11, 8, 22, 14, 4); c.fill();
      c.fillStyle = '#f2c79a'; rr(c, w / 2 - 8, 11, 16, 9, 3); c.fill();
      c.fillStyle = '#1c2230'; c.fillRect(w / 2 - 4, 11, 2.4, 9); c.fillRect(w / 2 + 2, 11, 2.4, 9);
      c.fillStyle = '#b81f2a'; rr(c, -3, -4, 14, 16, 3); c.fill();
    }
    if (cr.hitFlash > 0) { c.fillStyle = 'rgba(255,255,255,' + (cr.hitFlash * 0.7) + ')'; rr(c, 0, 0, w, h, 6); c.fill(); }
    /* 체력 표시 */
    if (cr.hp < cr.maxHp) {
      c.fillStyle = 'rgba(0,0,0,.5)'; rr(c, 6, -10, w - 12, 5, 2.5); c.fill();
      c.fillStyle = '#ffb24d'; rr(c, 6, -10, (w - 12) * (cr.hp / cr.maxHp), 5, 2.5); c.fill();
    }
    c.restore();
  }

  function drawPickup(c, pk, t) {
    var bob = pk.landed ? Math.sin(t * 4 + pk.id) * 3 : 0;
    var x = pk.x, y = pk.y - 12 + bob;
    glow(c, x, y, 30, pk.kind === 'med' ? 'rgba(120,255,150,.5)' : pk.kind === 'L' ? 'rgba(255,108,240,.5)' : pk.kind === 'medal' ? 'rgba(255,220,90,.5)' : 'rgba(255,200,120,.45)', 0.8);
    c.save(); c.translate(x, y);
    if (pk.kind === 'med') {
      c.fillStyle = '#fff'; rr(c, -13, -13, 26, 26, 6); c.fill();
      c.strokeStyle = '#d04848'; c.lineWidth = 2.5; rr(c, -13, -13, 26, 26, 6); c.stroke();
      c.fillStyle = '#e83a3a'; rr(c, -3.5, -9, 7, 18, 2); c.fill(); rr(c, -9, -3.5, 18, 7, 2); c.fill();
    } else if (pk.kind === 'gren') {
      c.fillStyle = '#3e5a3a'; ell(c, 0, 2, 10, 12); c.fill();
      c.strokeStyle = '#22331f'; c.lineWidth = 2; ell(c, 0, 2, 10, 12); c.stroke();
      c.fillStyle = '#ffd45a'; rr(c, -4, -14, 8, 6, 2); c.fill();
      c.strokeStyle = '#d9a030'; c.lineWidth = 2.5; c.beginPath(); c.arc(4, -10, 6, -1.4, 1.2); c.stroke();
    } else if (pk.kind === 'medal') {
      c.fillStyle = '#ffd34d'; c.beginPath();
      for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 6.5 : 14; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      c.closePath(); c.fill();
      c.strokeStyle = '#a06a00'; c.lineWidth = 2; c.stroke();
    } else {
      var col = pk.kind === 'H' ? '#31b7ff' : pk.kind === 'S' ? '#ff9a2e' : '#c95aff';
      c.fillStyle = 'rgba(10,16,30,.9)'; rr(c, -13, -13, 26, 26, 8); c.fill();
      c.strokeStyle = col; c.lineWidth = 3; rr(c, -13, -13, 26, 26, 8); c.stroke();
      c.fillStyle = col; c.font = '900 17px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(pk.kind, 0, 1);
    }
    c.restore();
  }

  /* ── 적 그리기 ── */
  function drawEnemy(c, e, sx, t) {
    var fy = e.y + e.h / 2;     // 발 밑 y (지면 적)
    c.save();
    c.translate(sx, 0);
    if (e.type === 'trooper') drawTrooperArt(c, e, fy, t);
    else if (e.type === 'shield') drawShieldArt(c, e, fy, t);
    else if (e.type === 'bazooka') drawBazookaArt(c, e, fy, t);
    else if (e.type === 'drone') drawDroneArt(c, e, t);
    else if (e.type === 'jeep') drawJeepArt(c, e, fy, t);
    else if (e.type === 'tank') drawTankArt(c, e, fy, t);
    else if (e.type === 'turret') drawTurretArt(c, e, fy, t);
    else if (e.type === 'bomber') drawBomberArt(c, e, t);
    else if (e.type === 'heli') drawEnemyHeliArt(c, e, t);
    c.restore();
    /* 체력 바 */
    if (e.hp < e.maxHp) {
      var bw = Math.min(64, Math.max(34, e.w * 0.7));
      var bx = sx - bw / 2, by = e.y - e.h / 2 - 12;
      c.fillStyle = 'rgba(6,10,20,.72)'; rr(c, bx - 1.5, by - 1.5, bw + 3, 8, 4); c.fill();
      c.fillStyle = '#ff6a5a'; rr(c, bx, by, bw * clamp(e.hp / e.maxHp, 0, 1), 5, 2.5); c.fill();
    }
    /* 방패 내구도 바 (방패가 살아있을 때만 표시) */
    if (e.type === 'shield' && !e.shieldBroken && e.shieldMax > 0) {
      var swb = Math.min(62, Math.max(38, e.w * 0.82));
      var sbx = sx - swb / 2 + 4, sby = e.y - e.h / 2 - (e.hp < e.maxHp ? 22 : 12);
      c.fillStyle = 'rgba(6,16,26,.78)'; rr(c, sbx - 1.5, sby - 1.5, swb + 3, 8, 4); c.fill();
      c.fillStyle = '#56d6ff'; rr(c, sbx, sby, swb * clamp(e.shieldHp / e.shieldMax, 0, 1), 5, 2.5); c.fill();
      c.fillStyle = '#e6f0fa'; c.beginPath(); c.moveTo(sbx - 9, sby - 1.5); c.lineTo(sbx - 4, sby - 3.5); c.lineTo(sbx - 4, sby + 4); c.lineTo(sbx - 6.5, sby + 6.5); c.lineTo(sbx - 9, sby + 4); c.closePath(); c.fill();
    }
  }

  function enemyLegs(c, x, hipY, phase, col, bootCol) {
    c.strokeStyle = col; c.lineWidth = 7; c.lineCap = 'round';
    for (var i = 0; i < 2; i++) {
      var sw = Math.sin(phase + i * Math.PI) * 9, lift = Math.max(0, Math.cos(phase + i * Math.PI)) * 6;
      c.beginPath(); c.moveTo(x, hipY); c.quadraticCurveTo(x + sw * 0.5 + 3, hipY + 12, x + sw, hipY + 22 - lift); c.stroke();
      c.fillStyle = bootCol; ell(c, x + sw + 3, hipY + 23 - lift, 6, 3.6); c.fill();
    }
  }

  function drawTrooperArt(c, e, fy, t) {
    var f = e.facing; var walking = e.state === 'walk';
    var ph = e.anim * 10;
    c.save(); c.translate(0, fy); c.scale(f, 1);
    /* 그림자 */
    c.fillStyle = 'rgba(0,0,0,.22)'; ell(c, 0, 0, 17, 4.5); c.fill();
    enemyLegs(c, 0, -22, walking ? ph : 0.4, '#3a2a2e', '#22181c');
    /* 몸통 */
    c.fillStyle = '#9a2f38'; rr(c, -9, -44, 19, 24, 8); c.fill();
    c.fillStyle = '#c04a52'; rr(c, -6, -42, 6, 18, 3); c.fill();
    c.fillStyle = '#3a2a2e'; rr(c, -9, -25, 19, 5, 2.5); c.fill();
    /* 총 */
    var ga = e.burst > 0 ? 0 : (Math.sin(t * 2 + e.id) * 0.06);
    c.save(); c.translate(6, -34); c.rotate(ga - 0.05);
    c.fillStyle = '#1c2230'; rr(c, -2, -3.5, 26, 7, 3.5); c.fill();
    c.fillStyle = '#ffc04d'; rr(c, 16, -2.5, 7, 5, 2); c.fill();
    c.restore();
    c.strokeStyle = '#7a242c'; c.lineWidth = 5.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(4, -38); c.lineTo(12, -33); c.stroke();
    /* 머리 */
    c.fillStyle = '#f2c79a'; c.beginPath(); c.arc(1, -51, 8, 0, TAU); c.fill();
    c.fillStyle = '#5a1a22'; c.beginPath(); c.arc(1, -53, 8.6, Math.PI * 0.95, Math.PI * 2.05); c.fill();
    rr(c, -8, -55, 18, 4, 2); c.fill();
    c.fillStyle = '#1c2230'; rr(c, 2, -52, 5, 3, 1.5); c.fill();
    if (e.hitFlash > 0) { c.fillStyle = 'rgba(255,255,255,' + (e.hitFlash * 0.75) + ')'; rr(c, -11, -60, 24, 60, 8); c.fill(); }
    c.restore();
  }

  function drawShieldArt(c, e, fy, t) {
    var f = e.facing; var ph = e.anim * 6;
    c.save(); c.translate(0, fy); c.scale(f, 1);
    c.fillStyle = 'rgba(0,0,0,.22)'; ell(c, 4, 0, 24, 5); c.fill();
    enemyLegs(c, 0, -22, e.state === 'walk' ? ph : 0.4, '#2a3242', '#151a24');
    /* 몸통 (방패 뒤) */
    c.fillStyle = '#33405a'; rr(c, -12, -46, 22, 26, 9); c.fill();
    c.fillStyle = '#4a5c80'; rr(c, -9, -44, 7, 20, 3.5); c.fill();
    /* 머리 — 방패 위로 살짝 */
    c.fillStyle = '#f2c79a'; c.beginPath(); c.arc(2, -52, 8, 0, TAU); c.fill();
    c.fillStyle = '#2a3444'; c.beginPath(); c.arc(2, -54, 8.8, Math.PI * 0.92, Math.PI * 2.08); c.fill();
    c.fillStyle = '#ff5a4d'; rr(c, 4, -53, 6, 3.6, 1.8); c.fill();
    if (e.shieldBroken) {
      /* 방패가 부서진 뒤: 빈손 대신 작은 권총을 든 보통 병사 */
      c.strokeStyle = '#2a3242'; c.lineWidth = 6; c.lineCap = 'round';
      c.beginPath(); c.moveTo(4, -37); c.lineTo(14, -30); c.stroke();
      c.fillStyle = '#1c2230'; rr(c, 11, -35, 20, 6.5, 3); c.fill();
      c.fillStyle = '#ffc04d'; rr(c, 26, -33.5, 5, 4, 2); c.fill();
      c.fillStyle = 'rgba(255,90,77,.85)'; rr(c, 13, -27, 4, 6, 1.5); c.fill();
      if (e.hitFlash > 0) { c.fillStyle = 'rgba(255,255,255,' + (e.hitFlash * 0.75) + ')'; rr(c, -13, -62, 30, 62, 8); c.fill(); }
      c.restore(); return;
    }
    /* 대형 방패 */
    var sg = c.createLinearGradient(10, 0, 32, 0); sg.addColorStop(0, '#8ea2bc'); sg.addColorStop(0.5, '#e6f0fa'); sg.addColorStop(1, '#5c7088');
    c.fillStyle = sg; rr(c, 10, -58, 16, 58, 7); c.fill();
    c.strokeStyle = '#2a3444'; c.lineWidth = 2.5; rr(c, 10, -58, 16, 58, 7); c.stroke();
    c.fillStyle = '#ffd45a'; ell(c, 18, -38, 4.5, 4.5); c.fill(); ell(c, 18, -18, 4.5, 4.5); c.fill();
    c.fillStyle = '#e0443c'; rr(c, 13, -52, 10, 5, 2); c.fill();
    /* 내구도가 깎일수록 균열이 간다 */
    var sdmg = e.shieldMax > 0 ? 1 - e.shieldHp / e.shieldMax : 0;
    if (sdmg > 0.05) {
      c.strokeStyle = '#1a2636'; c.lineWidth = 2; c.lineCap = 'round';
      c.beginPath(); c.moveTo(12, -46 - sdmg * 6); c.lineTo(19, -38); c.lineTo(14, -30); c.stroke();
      if (sdmg > 0.4) { c.beginPath(); c.moveTo(24, -22); c.lineTo(17, -14); c.lineTo(23, -6); c.stroke(); }
      if (sdmg > 0.7) { c.beginPath(); c.moveTo(11, -10); c.lineTo(18, -4); c.stroke(); }
    }
    /* 방패 피격 섬광 */
    if (e.shieldFlash > 0.05) {
      c.save(); c.globalAlpha = Math.min(1, e.shieldFlash) * 0.85;
      c.fillStyle = '#ffffff'; rr(c, 9, -59, 18, 60, 8); c.fill();
      c.strokeStyle = '#7df3ff'; c.lineWidth = 3; rr(c, 8, -60, 20, 62, 8); c.stroke();
      c.restore();
    }
    if (e.hitFlash > 0) { c.fillStyle = 'rgba(255,255,255,' + (e.hitFlash * 0.7) + ')'; rr(c, -13, -62, 42, 62, 8); c.fill(); }
    c.restore();
  }

  function drawBazookaArt(c, e, fy, t) {
    var f = e.facing;
    c.save(); c.translate(0, fy); c.scale(f, 1);
    c.fillStyle = 'rgba(0,0,0,.22)'; ell(c, 0, 0, 22, 5); c.fill();
    /* 앉은 다리 */
    c.strokeStyle = '#2e3c2e'; c.lineWidth = 8; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-6, -14); c.lineTo(8, -10); c.lineTo(14, -2); c.stroke();
    c.beginPath(); c.moveTo(6, -14); c.lineTo(18, -8); c.lineTo(20, -2); c.stroke();
    /* 몸통 */
    c.fillStyle = '#5a6a3a'; rr(c, -14, -42, 24, 28, 10); c.fill();
    c.fillStyle = '#7c8e52'; rr(c, -11, -40, 8, 20, 4); c.fill();
    /* 바주카 통 */
    c.save(); c.translate(-18, -38); c.rotate(-0.1);
    c.fillStyle = '#9aa4ae'; rr(c, -6, -8, 62, 16, 8); c.fill();
    c.strokeStyle = '#3a4450'; c.lineWidth = 2.5; rr(c, -6, -8, 62, 16, 8); c.stroke();
    c.fillStyle = '#c04a3a'; rr(c, 46, -9.5, 11, 19, 5); c.fill();
    c.fillStyle = '#1c2028'; ell(c, 57, 0, 4, 7); c.fill();
    c.fillStyle = '#ffd45a'; rr(c, 8, -8, 6, 16, 2); c.fill();
    c.restore();
    /* 머리 */
    c.fillStyle = '#f2c79a'; c.beginPath(); c.arc(2, -48, 8, 0, TAU); c.fill();
    c.fillStyle = '#2e3c2e'; c.beginPath(); c.arc(2, -50, 8.8, Math.PI * 0.92, Math.PI * 2.08); c.fill();
    c.fillStyle = '#1c2230'; rr(c, 3, -49, 5, 3, 1.5); c.fill();
    if (e.hitFlash > 0) { c.fillStyle = 'rgba(255,255,255,' + (e.hitFlash * 0.75) + ')'; rr(c, -20, -60, 66, 60, 8); c.fill(); }
    c.restore();
  }

  function drawDroneArt(c, e, t) {
    var f = e.facing; var bob = Math.sin(e.anim * 4 + e.id) * 2;
    c.save(); c.translate(0, e.y + bob);
    /* 로터 블러 */
    c.strokeStyle = 'rgba(200,230,255,.75)'; c.lineWidth = 3; c.lineCap = 'round';
    var rw = 14 + Math.sin(t * 40 + e.id) * 8;
    c.beginPath(); c.moveTo(-18 - rw, -16); c.lineTo(-18 + rw, -16); c.moveTo(18 - rw, -16); c.lineTo(18 + rw, -16); c.stroke();
    c.fillStyle = '#5a6478'; rr(c, -21, -17, 6, 8, 2); c.fill(); rr(c, 15, -17, 6, 8, 2); c.fill();
    /* 몸체 */
    c.fillStyle = '#3c4a68'; ell(c, 0, 0, 21, 13); c.fill();
    c.strokeStyle = '#9fb8d8'; c.lineWidth = 2.4; ell(c, 0, 0, 21, 13); c.stroke();
    c.fillStyle = '#56688e'; ell(c, -3, -4, 12, 5); c.fill();
    /* 눈 */
    var ex = f * 9;
    glow(c, ex, 2, 14, 'rgba(255,90,70,.8)', 0.85);
    c.fillStyle = '#ff4a3a'; c.beginPath(); c.arc(ex, 2, 4.6, 0, TAU); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(ex + 1.2, 1, 1.5, 0, TAU); c.fill();
    /* 안테나 */
    c.strokeStyle = '#9fb8d8'; c.lineWidth = 2; c.beginPath(); c.moveTo(4, -12); c.lineTo(8, -24); c.stroke();
    c.fillStyle = Math.sin(t * 9 + e.id) > 0 ? '#ffd45a' : '#a07020'; c.beginPath(); c.arc(8, -25, 2.6, 0, TAU); c.fill();
    /* 발톱 */
    c.fillStyle = '#2a3448'; rr(c, -9, 10, 6, 9, 2.5); c.fill(); rr(c, 3, 10, 6, 9, 2.5); c.fill();
    if (e.hitFlash > 0) { c.fillStyle = 'rgba(255,255,255,' + (e.hitFlash * 0.75) + ')'; ell(c, 0, 0, 22, 14); c.fill(); }
    c.restore();
  }

  function drawJeepArt(c, e, fy, t) {
    var f = e.facing; var rot = e.anim * (Math.abs(e.vx) > 5 ? 14 : 0);
    c.save(); c.translate(0, fy); c.scale(f, 1);
    c.fillStyle = 'rgba(0,0,0,.24)'; ell(c, 0, 0, 48, 6.5); c.fill();
    /* 바퀴 */
    for (var i = 0; i < 2; i++) {
      var wx = i ? 27 : -27;
      c.fillStyle = '#1c2028'; c.beginPath(); c.arc(wx, -13, 14, 0, TAU); c.fill();
      c.fillStyle = '#4a5466'; c.beginPath(); c.arc(wx, -13, 7, 0, TAU); c.fill();
      c.strokeStyle = '#8a96aa'; c.lineWidth = 2;
      for (var sp = 0; sp < 4; sp++) { var a = rot + sp * Math.PI / 4; c.beginPath(); c.moveTo(wx + Math.cos(a) * 5, -13 + Math.sin(a) * 5); c.lineTo(wx + Math.cos(a) * 11, -13 + Math.sin(a) * 11); c.stroke(); }
    }
    /* 차체 */
    c.fillStyle = '#4c5c36'; c.beginPath();
    c.moveTo(-44, -16); c.lineTo(-44, -34); c.quadraticCurveTo(-42, -40, -30, -41); c.lineTo(14, -44); c.quadraticCurveTo(20, -44, 24, -38); c.lineTo(40, -34); c.quadraticCurveTo(46, -32, 46, -24); c.lineTo(46, -16); c.closePath(); c.fill();
    c.fillStyle = '#6a8050'; rr(c, -40, -38, 50, 10, 4); c.fill();
    c.fillStyle = '#3a4a2c'; rr(c, -42, -20, 86, 6, 3); c.fill();
    /* 창 */
    c.fillStyle = '#8fd8f0'; c.beginPath(); c.moveTo(-4, -40); c.lineTo(12, -40); c.lineTo(16, -30); c.lineTo(-6, -30); c.closePath(); c.fill();
    c.strokeStyle = '#23301e'; c.lineWidth = 2.5; c.stroke();
    /* 기관총 */
    var ga = Math.sin(t * 1.5 + e.id) * 0.05;
    c.save(); c.translate(4, -48); c.rotate(ga);
    c.fillStyle = '#22283a'; rr(c, -6, -4, 34, 8, 3.5); c.fill();
    c.fillStyle = '#8a96aa'; rr(c, 22, -3, 8, 6, 2); c.fill();
    c.restore();
    c.fillStyle = '#22283a'; rr(c, -2, -48, 10, 8, 3); c.fill();
    /* 헤드라이트 */
    glow(c, 44, -26, 16, 'rgba(255,240,160,.7)', 0.8);
    c.fillStyle = '#fff3b0'; c.beginPath(); c.arc(44, -26, 4.5, 0, TAU); c.fill();
    /* 별 */
    c.fillStyle = '#e8e0c0'; c.beginPath(); for (var s = 0; s < 10; s++) { var sa = -Math.PI / 2 + s * Math.PI / 5, sr = s % 2 ? 3 : 6.5; c.lineTo(-24 + Math.cos(sa) * sr, -30 + Math.sin(sa) * sr); } c.closePath(); c.fill();
    if (e.hitFlash > 0) { c.fillStyle = 'rgba(255,255,255,' + (e.hitFlash * 0.7) + ')'; rr(c, -46, -50, 94, 50, 8); c.fill(); }
    c.restore();
  }

  function drawTankArt(c, e, fy, t) {
    var f = e.facing; var p = G.player;
    c.save(); c.translate(0, fy); c.scale(f, 1);
    c.fillStyle = 'rgba(0,0,0,.26)'; ell(c, 0, 0, 62, 8); c.fill();
    /* 궤도 */
    c.fillStyle = '#1a1e26'; rr(c, -62, -24, 124, 24, 12); c.fill();
    c.strokeStyle = '#4a5464'; c.lineWidth = 3; rr(c, -62, -24, 124, 24, 12); c.stroke();
    for (var i = 0; i < 5; i++) {
      var wx = -46 + i * 23;
      c.fillStyle = '#3a4454'; c.beginPath(); c.arc(wx, -12, 8.5, 0, TAU); c.fill();
      c.strokeStyle = '#8a96aa'; c.lineWidth = 2; var a = e.anim * 6 + i;
      c.beginPath(); c.moveTo(wx + Math.cos(a) * 6, -12 + Math.sin(a) * 6); c.lineTo(wx - Math.cos(a) * 6, -12 - Math.sin(a) * 6); c.stroke();
    }
    /* 차체 */
    c.fillStyle = '#55684e'; c.beginPath();
    c.moveTo(-58, -24); c.lineTo(-56, -44); c.lineTo(-30, -52); c.lineTo(34, -54); c.lineTo(58, -42); c.lineTo(58, -24); c.closePath(); c.fill();
    c.fillStyle = '#6e8462'; rr(c, -52, -50, 80, 10, 4); c.fill();
    c.fillStyle = '#3a4a36'; rr(c, -56, -30, 112, 6, 3); c.fill();
    /* 포탑 */
    c.fillStyle = '#4a5c44'; c.beginPath(); c.arc(-4, -58, 27, Math.PI, TAU); c.closePath(); c.fill();
    c.fillStyle = '#6a8060'; c.beginPath(); c.arc(-4, -58, 20, Math.PI, TAU); c.closePath(); c.fill();
    c.fillStyle = '#2a3428'; rr(c, -14, -70, 18, 8, 3); c.fill();
    /* 포신 — 플레이어 조준 */
    var aim = -0.18;
    if (p) aim = Math.atan2((p.y - 34) - (e.y - 30), (p.x - e.x) * f) ;
    aim = clamp(aim, -0.9, 0.35);
    c.save(); c.translate(-16, -62); c.rotate(aim);
    c.fillStyle = '#2e3a2c'; rr(c, -64, -6, 68, 12, 5); c.fill();
    c.fillStyle = '#4a5c44'; rr(c, -64, -6, 18, 12, 4); c.fill();
    c.fillStyle = '#1c221e'; rr(c, 2, -4, 8, 8, 2); c.fill();
    c.restore();
    /* 별 */
    c.fillStyle = '#e8dcc0'; c.beginPath(); for (var s = 0; s < 10; s++) { var sa = -Math.PI / 2 + s * Math.PI / 5, sr = s % 2 ? 5 : 11; c.lineTo(22 + Math.cos(sa) * sr, -44 + Math.sin(sa) * sr); } c.closePath(); c.fill();
    /* 안테나 */
    c.strokeStyle = '#2a3428'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(30, -66); c.lineTo(40, -90); c.stroke();
    if (e.hitFlash > 0) { c.fillStyle = 'rgba(255,255,255,' + (e.hitFlash * 0.65) + ')'; rr(c, -62, -92, 124, 92, 10); c.fill(); }
    c.restore();
  }

  function drawTurretArt(c, e, fy, t) {
    var f = e.facing; var p = G.player;
    c.save(); c.translate(0, fy);
    c.fillStyle = 'rgba(0,0,0,.24)'; ell(c, 0, 0, 30, 5.5); c.fill();
    /* 모래주머니 기단 */
    c.fillStyle = '#b8935a'; ell(c, -14, -10, 17, 10); c.fill(); ell(c, 14, -10, 17, 10); c.fill();
    c.fillStyle = '#d9b678'; ell(c, -12, -13, 12, 6); c.fill(); ell(c, 16, -13, 12, 6); c.fill();
    /* 돔 */
    c.fillStyle = '#4a5468'; c.beginPath(); c.arc(0, -22, 23, Math.PI, TAU); c.closePath(); c.fill();
    c.fillStyle = '#6a7890'; c.beginPath(); c.arc(0, -22, 17, Math.PI, TAU); c.closePath(); c.fill();
    c.fillStyle = '#2a3242'; rr(c, -8, -30, 16, 7, 3); c.fill();
    /* 쌍열 포신 */
    var aim = -0.1;
    if (p) aim = Math.atan2((p.y - 32) - (e.y - 4), (p.x - e.x) * f);
    aim = clamp(aim, -0.95, 0.3);
    c.save(); c.translate(f * 6, -26); c.scale(f, 1); c.rotate(aim);
    c.fillStyle = '#22283a'; rr(c, 0, -7, 44, 7, 3); c.fill(); rr(c, 0, 1, 44, 7, 3); c.fill();
    c.fillStyle = '#8a96aa'; rr(c, 36, -8, 8, 9, 2.5); c.fill(); rr(c, 36, 0, 8, 9, 2.5); c.fill();
    c.restore();
    if (e.burst > 0) glow(c, f * 46, -24, 18, 'rgba(255,220,120,.9)', 0.8);
    /* 작은 깃발 */
    c.strokeStyle = '#2a3242'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(12, -42); c.lineTo(12, -60); c.stroke();
    c.fillStyle = '#e0443c'; c.beginPath(); c.moveTo(13, -60); c.lineTo(28, -55); c.lineTo(13, -50); c.closePath(); c.fill();
    if (e.hitFlash > 0) { c.fillStyle = 'rgba(255,255,255,' + (e.hitFlash * 0.7) + ')'; rr(c, -26, -48, 52, 48, 8); c.fill(); }
    c.restore();
  }

  function drawBomberArt(c, e, t) {
    c.save(); c.translate(0, e.y); c.scale(-e.dir, 1);
    var rot = Math.sin(t * 22 + e.id) * 9;
    /* 날개 */
    c.fillStyle = '#2c3a58';
    c.beginPath(); c.moveTo(-10, -4); c.lineTo(-54, 14); c.lineTo(-36, 18); c.lineTo(-4, 8); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(-10, -4); c.lineTo(58, 2); c.lineTo(46, 10); c.lineTo(-6, 6); c.closePath(); c.fill();
    /* 동체 */
    c.fillStyle = '#3e4f74'; ell(c, 0, 0, 48, 15); c.fill();
    c.strokeStyle = '#9fb4d8'; c.lineWidth = 2.5; ell(c, 0, 0, 48, 15); c.stroke();
    c.fillStyle = '#5c7096'; ell(c, 0, -5, 36, 7); c.fill();
    /* 조종석 */
    c.fillStyle = '#8fe6ff'; ell(c, -30, -4, 12, 7); c.fill();
    c.fillStyle = '#ffe27a'; rr(c, -6, -2, 26, 5, 2.5); c.fill();
    /* 꼬리 */
    c.fillStyle = '#2c3a58'; c.beginPath(); c.moveTo(42, -4); c.lineTo(58, -26); c.lineTo(66, -24); c.lineTo(58, 4); c.closePath(); c.fill();
    /* 프로펠러 */
    c.strokeStyle = 'rgba(220,235,255,.8)'; c.lineWidth = 3; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-16, -11 - rot * 0.3); c.lineTo(-16, 9 + rot * 0.3); c.moveTo(26, -11 - rot * 0.3); c.lineTo(26, 9 + rot * 0.3); c.stroke();
    /* 폭탄창 불빛 */
    glow(c, -4, 14, 16, 'rgba(255,140,60,.8)', 0.6 + 0.3 * Math.sin(t * 6));
    /* 눈 */
    c.fillStyle = '#ff4a3a'; c.beginPath(); c.arc(-38, -4, 3.4, 0, TAU); c.fill();
    if (e.hitFlash > 0) { c.fillStyle = 'rgba(255,255,255,' + (e.hitFlash * 0.7) + ')'; ell(c, 0, 0, 50, 20); c.fill(); }
    c.restore();
  }

  function drawEnemyHeliArt(c, e, t) {
    c.save(); c.translate(0, e.y); c.scale(-e.facing, 1);
    var rot = Math.sin(t * 34 + e.id) * 26;
    /* 꼬리 로터 */
    c.strokeStyle = 'rgba(220,235,255,.75)'; c.lineWidth = 3; c.lineCap = 'round';
    c.beginPath(); c.moveTo(56, -14 - Math.abs(rot) * 0.2); c.lineTo(56, 6 + Math.abs(rot) * 0.2); c.stroke();
    /* 꼬리 */
    c.fillStyle = '#3a4658'; c.beginPath(); c.moveTo(30, -8); c.lineTo(70, -20); c.lineTo(74, -8); c.lineTo(42, 8); c.closePath(); c.fill();
    c.fillStyle = '#e0443c'; c.beginPath(); c.moveTo(58, -18); c.lineTo(72, -28); c.lineTo(70, -14); c.closePath(); c.fill();
    /* 동체 */
    c.fillStyle = '#46566c'; ell(c, -4, 0, 44, 22); c.fill();
    c.strokeStyle = '#a6bcd8'; c.lineWidth = 2.6; ell(c, -4, 0, 44, 22); c.stroke();
    c.fillStyle = '#5e7088'; ell(c, -8, -7, 30, 9); c.fill();
    /* 조종석 창 */
    c.fillStyle = '#8fe6ff'; c.beginPath(); c.ellipse(-30, -4, 15, 11, -0.2, 0, TAU); c.fill();
    c.strokeStyle = '#e8f4ff'; c.lineWidth = 2; c.stroke();
    /* 스텁 윙 · 로켓 포드 */
    c.fillStyle = '#2e3a4c'; rr(c, -20, 12, 40, 9, 4); c.fill();
    c.fillStyle = '#1c2430'; rr(c, -34, 16, 20, 8, 3); c.fill(); rr(c, 6, 16, 20, 8, 3); c.fill();
    c.fillStyle = '#ff9a3d'; c.beginPath(); c.arc(-34, 20, 2.5, 0, TAU); c.fill(); c.beginPath(); c.arc(6, 20, 2.5, 0, TAU); c.fill();
    /* 턱 기관포 */
    c.fillStyle = '#1c2430'; rr(c, -44, 12, 20, 7, 3); c.fill();
    /* 메인 로터 */
    c.strokeStyle = '#2e3a4c'; c.lineWidth = 4; c.beginPath(); c.moveTo(-4, -22); c.lineTo(-4, -30); c.stroke();
    c.strokeStyle = 'rgba(225,240,255,.85)'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(-4 - rot, -32); c.lineTo(-4 + rot, -32); c.stroke();
    c.strokeStyle = 'rgba(180,210,240,.5)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(-4 - rot * 0.5, -36); c.lineTo(-4 + rot * 0.5, -36); c.stroke();
    /* 스키드 */
    c.strokeStyle = '#2e3a4c'; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-24, 26); c.lineTo(18, 26); c.moveTo(-10, 20); c.lineTo(-10, 26); c.moveTo(4, 20); c.lineTo(4, 26); c.stroke();
    /* 눈 */
    c.fillStyle = e.burst > 0 ? '#ffd45a' : '#ff4a3a'; c.beginPath(); c.arc(-40, -6, 3.6, 0, TAU); c.fill();
    if (e.hitFlash > 0) { c.fillStyle = 'rgba(255,255,255,' + (e.hitFlash * 0.7) + ')'; ell(c, -4, 0, 46, 24); c.fill(); }
    c.restore();
  }

  /* ── 보스 그리기 ── */
  /* sr8: 보스 피격 번쩍임용 실루엣 — 각 보스의 주요 선체 모양을 그대로 따라 흰색으로 덧칠한다.
     drawBoss의 맨 마지막(모든 선체 레이어 위)에 그려지므로 어떤 색 기체든 피격이 또렷하게 보인다 */
  function bossHullSilhouette(c, b) {
    var w = b.w, h = b.h, k = b.kind, i;
    if (k === 'tank') {
      c.beginPath(); c.moveTo(-w * 0.46, h * 0.18); c.lineTo(-w * 0.44, -h * 0.06); c.lineTo(-w * 0.2, -h * 0.24); c.lineTo(w * 0.3, -h * 0.26); c.lineTo(w * 0.47, -h * 0.1); c.lineTo(w * 0.47, h * 0.18); c.closePath(); c.fill(); c.stroke();
      rr(c, -w * 0.5, h * 0.16, w, h * 0.34, 24); c.fill(); c.stroke();
      c.beginPath(); c.arc(w * 0.02, -h * 0.24, w * 0.2, Math.PI, TAU); c.closePath(); c.fill(); c.stroke();
      c.save(); c.translate(-w * 0.1, -h * 0.3); c.rotate(-0.12); rr(c, -w * 0.42, -12, w * 0.46, 24, 10); c.fill(); c.stroke(); c.restore();
    } else if (k === 'train') {
      for (i = 0; i < 5; i++) { c.beginPath(); c.arc(-w * 0.38 + i * w * 0.19, h * 0.34, h * 0.14, 0, TAU); c.fill(); c.stroke(); }
      rr(c, -w * 0.46, -h * 0.22, w * 0.94, h * 0.5, 16); c.fill(); c.stroke();
      rr(c, w * 0.2, -h * 0.5, 26, h * 0.3, 8); c.fill(); c.stroke();
      c.beginPath(); c.arc(-w * 0.16, -h * 0.22, w * 0.11, Math.PI, TAU); c.closePath(); c.fill(); c.stroke();
      c.save(); c.translate(-w * 0.22, -h * 0.34); c.rotate(-0.16); rr(c, -w * 0.3, -7, w * 0.32, 14, 6); c.fill(); c.stroke(); c.restore();
      c.beginPath(); c.arc(w * 0.3, -h * 0.24, w * 0.08, Math.PI, TAU); c.closePath(); c.fill(); c.stroke();
    } else if (k === 'heli') {
      /* 꼬리 · 동체 · 스텁 윙 · 턱 기관포 · 메인 로터 · 스키드 (3번 보스 '선셋 스팅어' 포함) */
      c.beginPath(); c.moveTo(w * 0.2, -h * 0.08); c.lineTo(w * 0.52, -h * 0.2); c.lineTo(w * 0.56, -h * 0.06); c.lineTo(w * 0.3, h * 0.1); c.closePath(); c.fill(); c.stroke();
      ell(c, -w * 0.04, 0, w * 0.36, h * 0.34); c.fill(); c.stroke();
      rr(c, -w * 0.16, h * 0.22, w * 0.34, 14, 6); c.fill(); c.stroke();
      rr(c, -w * 0.26, h * 0.3, w * 0.18, 14, 5); c.fill(); c.stroke();
      rr(c, 0, h * 0.3, w * 0.18, 14, 5); c.fill(); c.stroke();
      rr(c, -w * 0.46, h * 0.2, w * 0.2, 12, 5); c.fill(); c.stroke();
      ell(c, -w * 0.04, -h * 0.48, w * 0.32, 5); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(-w * 0.24, h * 0.46); c.lineTo(w * 0.14, h * 0.46); c.moveTo(-w * 0.1, h * 0.34); c.lineTo(-w * 0.1, h * 0.46); c.moveTo(w * 0.04, h * 0.34); c.lineTo(w * 0.04, h * 0.46); c.stroke();
    } else if (k === 'walker') {
      c.lineWidth = 20; c.lineCap = 'round';
      for (i = 0; i < 2; i++) {
        var wdir = i ? 1 : -1, wlx = wdir * w * 0.2, wsw = Math.sin(b.anim * 2.4 + (i ? 0 : Math.PI)) * 12;
        c.beginPath(); c.moveTo(wlx, h * 0.08); c.lineTo(wlx + wsw * 0.5 + wdir * 16, h * 0.3); c.lineTo(wlx + wdir * 12 + wsw, h * 0.5 - 8); c.stroke();
      }
      c.lineWidth = 5; c.lineCap = 'butt';
      rr(c, -w * 0.32, -h * 0.32, w * 0.62, h * 0.42, 26); c.fill(); c.stroke();
      rr(c, -w * 0.24, -h * 0.4, w * 0.34, h * 0.14, 12); c.fill(); c.stroke();
      rr(c, -w * 0.58, -h * 0.13, w * 0.22, 14, 6); c.fill(); c.stroke();
      rr(c, w * 0.26, -h * 0.28, w * 0.14, h * 0.2, 10); c.fill(); c.stroke();
    } else if (k === 'artillery') {
      c.beginPath(); c.moveTo(-w * 0.48, h * 0.5); c.lineTo(-w * 0.4, -h * 0.02); c.lineTo(w * 0.4, -h * 0.02); c.lineTo(w * 0.48, h * 0.5); c.closePath(); c.fill(); c.stroke();
      c.save(); c.translate(-w * 0.06, -h * 0.1); c.rotate(-0.62); rr(c, -w * 0.52, -20, w * 0.58, 40, 18); c.fill(); c.stroke(); c.restore();
      c.beginPath(); c.arc(-w * 0.06, -h * 0.08, w * 0.15, Math.PI, TAU); c.closePath(); c.fill(); c.stroke();
    } else if (k === 'sub') {
      ell(c, -w * 0.02, h * 0.1, w * 0.46, h * 0.32); c.fill(); c.stroke();
      rr(c, -w * 0.14, -h * 0.42, w * 0.26, h * 0.42, 16); c.fill(); c.stroke();
      rr(c, -w * 0.1, -h * 0.48, w * 0.06, h * 0.14, 4); c.fill(); c.stroke(); rr(c, -w * 0.02, -h * 0.5, w * 0.06, h * 0.14, 4); c.fill(); c.stroke(); rr(c, w * 0.06, -h * 0.48, w * 0.06, h * 0.14, 4); c.fill(); c.stroke();
    } else if (k === 'bomber') {
      c.beginPath(); c.moveTo(-w * 0.08, -h * 0.1); c.lineTo(-w * 0.46, h * 0.3); c.lineTo(-w * 0.28, h * 0.38); c.lineTo(0, h * 0.06); c.closePath(); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(-w * 0.08, -h * 0.1); c.lineTo(w * 0.46, -h * 0.02); c.lineTo(w * 0.36, h * 0.16); c.lineTo(-w * 0.04, h * 0.06); c.closePath(); c.fill(); c.stroke();
      ell(c, 0, 0, w * 0.36, h * 0.24); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(w * 0.3, -h * 0.08); c.lineTo(w * 0.44, -h * 0.36); c.lineTo(w * 0.5, -h * 0.3); c.lineTo(w * 0.42, h * 0.06); c.closePath(); c.fill(); c.stroke();
    } else if (k === 'flame') {
      rr(c, -w * 0.48, h * 0.16, w * 0.96, h * 0.32, 22); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(-w * 0.44, h * 0.18); c.lineTo(-w * 0.42, -h * 0.12); c.lineTo(w * 0.24, -h * 0.28); c.lineTo(w * 0.45, -h * 0.12); c.lineTo(w * 0.45, h * 0.18); c.closePath(); c.fill(); c.stroke();
      rr(c, w * 0.04, -h * 0.42, w * 0.14, h * 0.26, 16); c.fill(); c.stroke(); rr(c, w * 0.22, -h * 0.4, w * 0.14, h * 0.24, 16); c.fill(); c.stroke();
      c.save(); c.translate(-w * 0.4, -h * 0.06); c.rotate(-0.08); rr(c, -w * 0.24, -10, w * 0.26, 20, 9); c.fill(); c.stroke(); c.restore();
    } else { /* colossus */
      for (i = 0; i < 2; i++) {
        var cdir = i ? 1 : -1, clx = cdir * w * 0.18;
        rr(c, clx - 28, h * 0.14, 56, h * 0.3, 18); c.fill(); c.stroke();
        rr(c, clx - 34, h * 0.38, 68, 28, 12); c.fill(); c.stroke();
      }
      rr(c, -w * 0.34, -h * 0.26, w * 0.68, h * 0.44, 30); c.fill(); c.stroke();
      rr(c, -w * 0.18, -h * 0.44, w * 0.28, h * 0.18, 14); c.fill(); c.stroke();
      rr(c, -w * 0.5, -h * 0.36, w * 0.2, h * 0.24, 20); c.fill(); c.stroke();
      rr(c, w * 0.3, -h * 0.36, w * 0.2, h * 0.24, 20); c.fill(); c.stroke();
      rr(c, -w * 0.64, -h * 0.3, w * 0.2, 20, 8); c.fill(); c.stroke();
      rr(c, w * 0.3, -h * 0.48, w * 0.16, h * 0.14, 10); c.fill(); c.stroke();
      rr(c, -w * 0.56, 0, w * 0.22, h * 0.18, 16); c.fill(); c.stroke();
    }
  }
  function drawBoss(c, b, sx, t) {
    if (!b) return;
    var f = -1; // 보스는 왼쪽(플레이어 방향)을 향해 그림
    var w = b.w, h = b.h, col = b.def.col, col2 = b.def.col2, trim = b.def.trim;
    var fl = b.hitFlash || 0;
    c.save();
    c.translate(sx, b.y);
    /* sr8: 피격 순간 프레임이 살짝 뒤로 밀리며 미세하게 흔들린다 (타격감) */
    if (b.hitShake > 0) c.translate(b.hitShake * 3.2, Math.sin(t * 130) * b.hitShake * 1.8);
    if (b.state === 'warn') { c.globalAlpha = 0.75 + 0.25 * Math.sin(t * 22); }
    if (b.kind === 'tank') {
      c.fillStyle = 'rgba(0,0,0,.3)'; ell(c, 0, h / 2, w * 0.52, 12); c.fill();
      /* 궤도 */
      c.fillStyle = '#1c2028'; rr(c, -w * 0.5, h * 0.16, w, h * 0.34, 24); c.fill();
      c.strokeStyle = '#4c5666'; c.lineWidth = 5; rr(c, -w * 0.5, h * 0.16, w, h * 0.34, 24); c.stroke();
      for (var i = 0; i < 6; i++) {
        var wx = -w * 0.4 + i * (w * 0.8 / 5);
        c.fillStyle = '#37414f'; c.beginPath(); c.arc(wx, h * 0.34, h * 0.12, 0, TAU); c.fill();
        c.strokeStyle = trim; c.lineWidth = 3; var a = b.anim * 3 + i * 1.2;
        c.beginPath(); c.moveTo(wx + Math.cos(a) * h * 0.08, h * 0.34 + Math.sin(a) * h * 0.08); c.lineTo(wx - Math.cos(a) * h * 0.08, h * 0.34 - Math.sin(a) * h * 0.08); c.stroke();
      }
      /* 차체 */
      c.fillStyle = col; c.beginPath();
      c.moveTo(-w * 0.46, h * 0.18); c.lineTo(-w * 0.44, -h * 0.06); c.lineTo(-w * 0.2, -h * 0.24); c.lineTo(w * 0.3, -h * 0.26); c.lineTo(w * 0.47, -h * 0.1); c.lineTo(w * 0.47, h * 0.18); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,255,255,.14)'; rr(c, -w * 0.38, -h * 0.22, w * 0.6, 10, 5); c.fill();
      c.fillStyle = col2; rr(c, -w * 0.44, h * 0.02, w * 0.9, 10, 5); c.fill();
      /* 포탑 */
      c.fillStyle = col2; c.beginPath(); c.arc(w * 0.02, -h * 0.24, w * 0.2, Math.PI, TAU); c.closePath(); c.fill();
      c.fillStyle = col; c.beginPath(); c.arc(w * 0.02, -h * 0.24, w * 0.16, Math.PI, TAU); c.closePath(); c.fill();
      c.fillStyle = trim; rr(c, -w * 0.05, -h * 0.4, w * 0.14, 8, 4); c.fill();
      /* 주포 */
      c.save(); c.translate(-w * 0.1, -h * 0.3); c.rotate(-0.12);
      c.fillStyle = col2; rr(c, -w * 0.42, -12, w * 0.46, 24, 10); c.fill();
      c.fillStyle = col; rr(c, -w * 0.42, -12, w * 0.16, 24, 8); c.fill();
      c.fillStyle = '#14181f'; rr(c, -w * 0.44, -9, 12, 18, 4); c.fill();
      c.restore();
      /* 헤드라이트 */
      glow(c, -w * 0.44, -h * 0.02, 30, 'rgba(255,240,170,.7)', 0.8);
      c.fillStyle = '#fff3b0'; c.beginPath(); c.arc(-w * 0.44, -h * 0.02, 6, 0, TAU); c.fill();
    } else if (b.kind === 'train') {
      c.fillStyle = 'rgba(0,0,0,.3)'; ell(c, 0, h / 2, w * 0.52, 12); c.fill();
      /* 바퀴 */
      for (var wi = 0; wi < 5; wi++) {
        var wxx = -w * 0.38 + wi * w * 0.19;
        c.fillStyle = '#1c2028'; c.beginPath(); c.arc(wxx, h * 0.34, h * 0.14, 0, TAU); c.fill();
        c.fillStyle = '#4a5464'; c.beginPath(); c.arc(wxx, h * 0.34, h * 0.07, 0, TAU); c.fill();
        c.strokeStyle = trim; c.lineWidth = 2.5; var aa = b.anim * 4 + wi;
        c.beginPath(); c.moveTo(wxx + Math.cos(aa) * 7, h * 0.34 + Math.sin(aa) * 7); c.lineTo(wxx - Math.cos(aa) * 7, h * 0.34 - Math.sin(aa) * 7); c.stroke();
      }
      /* 장갑 열차 본체 */
      c.fillStyle = col; rr(c, -w * 0.46, -h * 0.22, w * 0.94, h * 0.5, 16); c.fill();
      c.fillStyle = col2; rr(c, -w * 0.4, -h * 0.1, w * 0.8, 14, 7); c.fill();
      /* 앞 충각 */
      c.fillStyle = col2; c.beginPath(); c.moveTo(-w * 0.46, h * 0.28); c.lineTo(-w * 0.58, h * 0.28); c.lineTo(-w * 0.46, -h * 0.04); c.closePath(); c.fill();
      /* 창·판금 */
      for (var pi = 0; pi < 4; pi++) { c.fillStyle = '#ffd45a'; rr(c, -w * 0.34 + pi * w * 0.2, -h * 0.04, w * 0.1, 10, 4); c.fill(); }
      /* 굴뚝 */
      c.fillStyle = col2; rr(c, w * 0.2, -h * 0.5, 26, h * 0.3, 8); c.fill();
      c.fillStyle = trim; rr(c, w * 0.2 - 3, -h * 0.52, 32, 10, 5); c.fill();
      /* 상부 포탑 (앞) */
      c.fillStyle = col2; c.beginPath(); c.arc(-w * 0.16, -h * 0.22, w * 0.11, Math.PI, TAU); c.closePath(); c.fill();
      c.save(); c.translate(-w * 0.22, -h * 0.34); c.rotate(-0.16);
      c.fillStyle = '#1c2230'; rr(c, -w * 0.3, -7, w * 0.32, 14, 6); c.fill();
      c.fillStyle = trim; rr(c, -w * 0.3, -7, 14, 14, 4); c.fill();
      c.restore();
      /* 꼬리 포탑 */
      c.fillStyle = col2; c.beginPath(); c.arc(w * 0.3, -h * 0.24, w * 0.08, Math.PI, TAU); c.closePath(); c.fill();
      c.save(); c.translate(w * 0.26, -h * 0.34); c.rotate(-0.5);
      c.fillStyle = '#1c2230'; rr(c, -w * 0.22, -6, w * 0.24, 12, 5); c.fill();
      c.restore();
      glow(c, -w * 0.44, h * 0.06, 26, 'rgba(255,240,170,.7)', 0.8);
      c.fillStyle = '#fff3b0'; c.beginPath(); c.arc(-w * 0.44, h * 0.06, 6, 0, TAU); c.fill();
      c.fillStyle = trim; rr(c, -w * 0.44, h * 0.12, w * 0.9, 6, 3); c.fill();
    } else if (b.kind === 'heli') {
      var rot = Math.sin(t * 30) * w * 0.34;
      /* 꼬리 로터 */
      c.strokeStyle = 'rgba(225,240,255,.8)'; c.lineWidth = 4; c.lineCap = 'round';
      c.beginPath(); c.moveTo(w * 0.46, -h * 0.24 - Math.abs(rot) * 0.16); c.lineTo(w * 0.46, -h * 0.24 + Math.abs(rot) * 0.16); c.stroke();
      /* 꼬리 */
      c.fillStyle = col2; c.beginPath(); c.moveTo(w * 0.2, -h * 0.08); c.lineTo(w * 0.52, -h * 0.2); c.lineTo(w * 0.56, -h * 0.06); c.lineTo(w * 0.3, h * 0.1); c.closePath(); c.fill();
      c.fillStyle = trim; c.beginPath(); c.moveTo(w * 0.44, -h * 0.18); c.lineTo(w * 0.56, -h * 0.3); c.lineTo(w * 0.54, -h * 0.12); c.closePath(); c.fill();
      /* 동체 */
      c.fillStyle = col; ell(c, -w * 0.04, 0, w * 0.36, h * 0.34); c.fill();
      c.strokeStyle = col2; c.lineWidth = 5; ell(c, -w * 0.04, 0, w * 0.36, h * 0.34); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.18)'; ell(c, -w * 0.08, -h * 0.14, w * 0.24, h * 0.1); c.fill();
      /* 조종석 */
      c.fillStyle = '#8fe6ff'; c.beginPath(); c.ellipse(-w * 0.28, -h * 0.06, w * 0.12, h * 0.16, -0.15, 0, TAU); c.fill();
      c.strokeStyle = '#f0faff'; c.lineWidth = 3; c.stroke();
      /* 스텁 윙 + 로켓 포드 */
      c.fillStyle = col2; rr(c, -w * 0.16, h * 0.22, w * 0.34, 14, 6); c.fill();
      c.fillStyle = '#1c2430'; rr(c, -w * 0.26, h * 0.3, w * 0.18, 14, 5); c.fill(); rr(c, 0, h * 0.3, w * 0.18, 14, 5); c.fill();
      c.fillStyle = trim; c.beginPath(); c.arc(-w * 0.24, h * 0.37, 4, 0, TAU); c.fill(); c.beginPath(); c.arc(w * 0.02, h * 0.37, 4, 0, TAU); c.fill();
      /* 턱 기관포 */
      c.fillStyle = '#1c2430'; rr(c, -w * 0.46, h * 0.2, w * 0.2, 12, 5); c.fill();
      /* 메인 로터 */
      c.strokeStyle = col2; c.lineWidth = 6; c.beginPath(); c.moveTo(-w * 0.04, -h * 0.34); c.lineTo(-w * 0.04, -h * 0.46); c.stroke();
      c.strokeStyle = 'rgba(230,242,255,.9)'; c.lineWidth = 5;
      c.beginPath(); c.moveTo(-w * 0.04 - rot, -h * 0.48); c.lineTo(-w * 0.04 + rot, -h * 0.48); c.stroke();
      c.strokeStyle = 'rgba(190,220,250,.55)'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(-w * 0.04 - rot * 0.6, -h * 0.54); c.lineTo(-w * 0.04 + rot * 0.6, -h * 0.54); c.stroke();
      /* 스키드 */
      c.strokeStyle = col2; c.lineWidth = 5; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-w * 0.24, h * 0.46); c.lineTo(w * 0.14, h * 0.46); c.moveTo(-w * 0.1, h * 0.34); c.lineTo(-w * 0.1, h * 0.46); c.moveTo(w * 0.04, h * 0.34); c.lineTo(w * 0.04, h * 0.46); c.stroke();
      /* 눈 */
      glow(c, -w * 0.38, -h * 0.02, 22, 'rgba(255,90,70,.8)', 0.8);
      c.fillStyle = '#ff4a3a'; c.beginPath(); c.arc(-w * 0.38, -h * 0.02, 6, 0, TAU); c.fill();
    } else if (b.kind === 'walker') {
      var step = Math.sin(b.anim * 2.4) * 0.5;
      c.fillStyle = 'rgba(0,0,0,.3)'; ell(c, 0, h / 2, w * 0.42, 12); c.fill();
      /* 다리 2개 */
      for (var li = 0; li < 2; li++) {
        var dir = li ? 1 : -1, lx = dir * w * 0.2, sw = Math.sin(b.anim * 2.4 + (li ? 0 : Math.PI)) * 12;
        c.strokeStyle = col2; c.lineWidth = 22; c.lineCap = 'round';
        c.beginPath(); c.moveTo(lx, h * 0.08); c.lineTo(lx + sw * 0.5 + dir * 16, h * 0.3); c.lineTo(lx + dir * 12 + sw, h * 0.5 - 8); c.stroke();
        c.strokeStyle = col; c.lineWidth = 14;
        c.beginPath(); c.moveTo(lx, h * 0.08); c.lineTo(lx + sw * 0.5 + dir * 16, h * 0.3); c.lineTo(lx + dir * 12 + sw, h * 0.5 - 8); c.stroke();
        c.fillStyle = col2; rr(c, lx + dir * 12 + sw - 26, h * 0.5 - 12, 52, 18, 8); c.fill();
        c.fillStyle = trim; rr(c, lx + dir * 12 + sw - 20, h * 0.5 - 9, 40, 5, 2.5); c.fill();
        /* 무릎 관절 */
        c.fillStyle = trim; c.beginPath(); c.arc(lx + sw * 0.5 + dir * 16, h * 0.3, 11, 0, TAU); c.fill();
        c.fillStyle = col2; c.beginPath(); c.arc(lx + sw * 0.5 + dir * 16, h * 0.3, 6, 0, TAU); c.fill();
      }
      /* 상체 */
      c.fillStyle = col; rr(c, -w * 0.32, -h * 0.32, w * 0.62, h * 0.42, 26); c.fill();
      c.strokeStyle = col2; c.lineWidth = 5; rr(c, -w * 0.32, -h * 0.32, w * 0.62, h * 0.42, 26); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.14)'; rr(c, -w * 0.26, -h * 0.28, w * 0.36, 12, 6); c.fill();
      /* 콕핏 바이저 */
      c.fillStyle = col2; rr(c, -w * 0.24, -h * 0.4, w * 0.34, h * 0.14, 12); c.fill();
      glow(c, -w * 0.12, -h * 0.33, 26, 'rgba(255,90,70,.75)', 0.7 + 0.2 * Math.sin(t * 5));
      c.fillStyle = '#ff5a4d'; rr(c, -w * 0.18, -h * 0.36, w * 0.22, 8, 4); c.fill();
      /* 어깨 포신 */
      c.fillStyle = col2; rr(c, -w * 0.42, -h * 0.16, w * 0.14, h * 0.16, 10); c.fill();
      c.fillStyle = '#1c2230'; rr(c, -w * 0.58, -h * 0.13, w * 0.22, 14, 6); c.fill();
      c.fillStyle = trim; rr(c, -w * 0.6, -h * 0.13, 10, 14, 4); c.fill();
      c.fillStyle = '#1c2230'; rr(c, -w * 0.58, -h * 0.04, w * 0.22, 12, 6); c.fill();
      /* 등 뒤 미사일 포드 */
      c.fillStyle = col2; rr(c, w * 0.26, -h * 0.28, w * 0.14, h * 0.2, 10); c.fill();
      c.fillStyle = trim; c.beginPath(); c.arc(w * 0.31, -h * 0.22, 4, 0, TAU); c.fill(); c.beginPath(); c.arc(w * 0.36, -h * 0.22, 4, 0, TAU); c.fill();
      c.beginPath(); c.arc(w * 0.31, -h * 0.14, 4, 0, TAU); c.fill(); c.beginPath(); c.arc(w * 0.36, -h * 0.14, 4, 0, TAU); c.fill();
      /* 안테나 */
      c.strokeStyle = trim; c.lineWidth = 4; c.beginPath(); c.moveTo(w * 0.14, -h * 0.38); c.lineTo(w * 0.2, -h * 0.52); c.stroke();
    } else if (b.kind === 'artillery') {
      c.fillStyle = 'rgba(0,0,0,.3)'; ell(c, 0, h / 2, w * 0.5, 12); c.fill();
      /* 벙커 기단 */
      c.fillStyle = col2; c.beginPath(); c.moveTo(-w * 0.48, h * 0.5); c.lineTo(-w * 0.4, -h * 0.02); c.lineTo(w * 0.4, -h * 0.02); c.lineTo(w * 0.48, h * 0.5); c.closePath(); c.fill();
      c.fillStyle = col; rr(c, -w * 0.34, h * 0.02, w * 0.68, h * 0.38, 14); c.fill();
      c.fillStyle = col2; rr(c, -w * 0.3, h * 0.16, w * 0.6, 10, 5); c.fill();
      for (var si = 0; si < 4; si++) { c.fillStyle = trim; rr(c, -w * 0.28 + si * w * 0.16, h * 0.3, w * 0.1, 8, 4); c.fill(); }
      /* 탄약 드럼 */
      c.fillStyle = '#4a5666'; c.beginPath(); c.arc(w * 0.34, h * 0.3, 14, 0, TAU); c.fill();
      /* 대형 곡사포 */
      var rec = Math.sin(b.anim * 9) * 0.04;
      c.save(); c.translate(-w * 0.06, -h * 0.1); c.rotate(-0.62 + rec);
      c.fillStyle = col2; rr(c, -w * 0.52, -20, w * 0.58, 40, 18); c.fill();
      c.fillStyle = col; rr(c, -w * 0.48, -13, w * 0.42, 16, 8); c.fill();
      c.fillStyle = trim; rr(c, -w * 0.54, -24, 16, 48, 8); c.fill();
      c.fillStyle = '#14181f'; rr(c, -w * 0.55, -16, 10, 32, 4); c.fill();
      c.restore();
      /* 포탑 받침 */
      c.fillStyle = col2; c.beginPath(); c.arc(-w * 0.06, -h * 0.08, w * 0.15, Math.PI, TAU); c.closePath(); c.fill();
      c.fillStyle = trim; c.beginPath(); c.arc(-w * 0.06, -h * 0.08, 8, 0, TAU); c.fill();
      /* 레이더 접시 */
      c.save(); c.translate(w * 0.28, -h * 0.12); c.rotate(Math.sin(t * 1.2) * 0.5);
      c.fillStyle = col2; rr(c, -3, -34, 6, 34, 3); c.fill();
      c.fillStyle = col; ell(c, 0, -34, 8, 18); c.fill();
      c.restore();
      /* 깃발 */
      c.strokeStyle = trim; c.lineWidth = 4; c.beginPath(); c.moveTo(w * 0.42, -h * 0.04); c.lineTo(w * 0.42, -h * 0.4); c.stroke();
      c.fillStyle = trim; c.beginPath(); c.moveTo(w * 0.42, -h * 0.4); c.lineTo(w * 0.56, -h * 0.34); c.lineTo(w * 0.42, -h * 0.28); c.closePath(); c.fill();
    } else if (b.kind === 'sub') {
      c.fillStyle = 'rgba(0,0,0,.3)'; ell(c, 0, h / 2 + 4, w * 0.5, 10); c.fill();
      /* 잠수함 선체 */
      c.fillStyle = col; ell(c, -w * 0.02, h * 0.1, w * 0.46, h * 0.32); c.fill();
      c.strokeStyle = col2; c.lineWidth = 6; ell(c, -w * 0.02, h * 0.1, w * 0.46, h * 0.32); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.14)'; ell(c, -w * 0.06, -h * 0.06, w * 0.36, h * 0.1); c.fill();
      /* 함교 */
      c.fillStyle = col2; rr(c, -w * 0.14, -h * 0.42, w * 0.26, h * 0.42, 16); c.fill();
      c.fillStyle = col; rr(c, -w * 0.1, -h * 0.36, w * 0.18, h * 0.2, 10); c.fill();
      /* 미사일 발사관 */
      c.fillStyle = '#1c2634'; rr(c, -w * 0.1, -h * 0.46, w * 0.06, h * 0.14, 4); c.fill(); rr(c, -w * 0.02, -h * 0.48, w * 0.06, h * 0.14, 4); c.fill(); rr(c, w * 0.06, -h * 0.46, w * 0.06, h * 0.14, 4); c.fill();
      c.fillStyle = trim; c.beginPath(); c.arc(-w * 0.07, -h * 0.46, 3.5, 0, TAU); c.fill(); c.beginPath(); c.arc(w * 0.01, -h * 0.48, 3.5, 0, TAU); c.fill(); c.beginPath(); c.arc(w * 0.09, -h * 0.46, 3.5, 0, TAU); c.fill();
      /* 잠망경 */
      c.strokeStyle = trim; c.lineWidth = 5; c.beginPath(); c.moveTo(w * 0.08, -h * 0.42); c.lineTo(w * 0.08, -h * 0.56); c.lineTo(w * 0.02, -h * 0.56); c.stroke();
      /* 창 */
      for (var pj = 0; pj < 4; pj++) { c.fillStyle = trim; c.beginPath(); c.arc(-w * 0.34 + pj * w * 0.16, h * 0.08, 5.5, 0, TAU); c.fill(); }
      /* 프로펠러 */
      c.fillStyle = col2; ell(c, w * 0.44, h * 0.1, 6, h * 0.16); c.fill();
      /* 앞 포 · 어뢰관 */
      c.fillStyle = '#1c2634'; rr(c, -w * 0.52, h * 0.06, w * 0.1, 12, 4); c.fill();
      /* 거품 */
      for (var bb = 0; bb < 4; bb++) { c.strokeStyle = 'rgba(125,243,255,.5)'; c.lineWidth = 2.5; c.beginPath(); c.arc(-w * 0.46 + bb * 6, h * 0.22 + ((t * 30 + bb * 17) % 30), 4 + bb * 2, 0, TAU); c.stroke(); }
    } else if (b.kind === 'bomber') {
      var rotb = Math.sin(t * 24) * 16;
      /* 날개 */
      c.fillStyle = col2; c.beginPath(); c.moveTo(-w * 0.08, -h * 0.1); c.lineTo(-w * 0.46, h * 0.3); c.lineTo(-w * 0.28, h * 0.38); c.lineTo(0, h * 0.06); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(-w * 0.08, -h * 0.1); c.lineTo(w * 0.46, -h * 0.02); c.lineTo(w * 0.36, h * 0.16); c.lineTo(-w * 0.04, h * 0.06); c.closePath(); c.fill();
      /* 동체 */
      c.fillStyle = col; ell(c, 0, 0, w * 0.36, h * 0.24); c.fill();
      c.strokeStyle = col2; c.lineWidth = 5; ell(c, 0, 0, w * 0.36, h * 0.24); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.16)'; ell(c, 0, -h * 0.08, w * 0.28, h * 0.08); c.fill();
      /* 조종석 */
      c.fillStyle = '#8fe6ff'; ell(c, -w * 0.24, -h * 0.06, w * 0.1, h * 0.12); c.fill();
      /* 꼬리 */
      c.fillStyle = col2; c.beginPath(); c.moveTo(w * 0.3, -h * 0.08); c.lineTo(w * 0.44, -h * 0.36); c.lineTo(w * 0.5, -h * 0.3); c.lineTo(w * 0.42, h * 0.06); c.closePath(); c.fill();
      /* 엔진 포드 + 프로펠러 */
      for (var en = 0; en < 2; en++) {
        var ex2 = -w * 0.16 + en * w * 0.26;
        c.fillStyle = col2; rr(c, ex2 - 16, h * 0.02, 34, 18, 8); c.fill();
        c.strokeStyle = 'rgba(225,240,255,.85)'; c.lineWidth = 4; c.lineCap = 'round';
        c.beginPath(); c.moveTo(ex2 - 20, h * 0.11 - rotb * 0.4); c.lineTo(ex2 - 20, h * 0.11 + rotb * 0.4); c.stroke();
      }
      /* 폭탄창 */
      glow(c, 0, h * 0.22, 30, 'rgba(255,150,60,.8)', 0.5 + 0.3 * Math.sin(t * 6));
      c.fillStyle = trim; rr(c, -w * 0.12, h * 0.18, w * 0.24, h * 0.08, 6); c.fill();
      /* 눈 */
      c.fillStyle = '#ff4a3a'; c.beginPath(); c.arc(-w * 0.32, -h * 0.02, 5.5, 0, TAU); c.fill();
    } else if (b.kind === 'flame') {
      c.fillStyle = 'rgba(0,0,0,.3)'; ell(c, 0, h / 2, w * 0.5, 12); c.fill();
      /* 궤도 */
      c.fillStyle = '#1c2028'; rr(c, -w * 0.48, h * 0.16, w * 0.96, h * 0.32, 22); c.fill();
      c.strokeStyle = '#4c5666'; c.lineWidth = 5; rr(c, -w * 0.48, h * 0.16, w * 0.96, h * 0.32, 22); c.stroke();
      for (var fi = 0; fi < 5; fi++) { var fwx = -w * 0.38 + fi * w * 0.19; c.fillStyle = '#37414f'; c.beginPath(); c.arc(fwx, h * 0.32, h * 0.11, 0, TAU); c.fill(); c.strokeStyle = trim; c.lineWidth = 3; var fa = b.anim * 3 + fi; c.beginPath(); c.moveTo(fwx + Math.cos(fa) * 8, h * 0.32 + Math.sin(fa) * 8); c.lineTo(fwx - Math.cos(fa) * 8, h * 0.32 - Math.sin(fa) * 8); c.stroke(); }
      /* 차체 */
      c.fillStyle = col; c.beginPath(); c.moveTo(-w * 0.44, h * 0.18); c.lineTo(-w * 0.42, -h * 0.12); c.lineTo(w * 0.24, -h * 0.28); c.lineTo(w * 0.45, -h * 0.12); c.lineTo(w * 0.45, h * 0.18); c.closePath(); c.fill();
      c.fillStyle = col2; rr(c, -w * 0.42, h * 0.0, w * 0.86, 10, 5); c.fill();
      /* 연료 탱크 2개 */
      c.fillStyle = '#6a3020'; rr(c, w * 0.04, -h * 0.42, w * 0.14, h * 0.26, 16); c.fill(); rr(c, w * 0.22, -h * 0.4, w * 0.14, h * 0.24, 16); c.fill();
      c.fillStyle = trim; rr(c, w * 0.04, -h * 0.34, w * 0.14, 6, 3); c.fill(); rr(c, w * 0.22, -h * 0.32, w * 0.14, 6, 3); c.fill();
      /* 화염 방사 노즐 */
      c.save(); c.translate(-w * 0.4, -h * 0.06); c.rotate(-0.08);
      c.fillStyle = col2; rr(c, -w * 0.24, -10, w * 0.26, 20, 9); c.fill();
      c.fillStyle = '#1c1410'; rr(c, -w * 0.26, -8, 12, 16, 5); c.fill();
      c.restore();
      /* 파일럿 불꽃 */
      var fp = 0.7 + 0.3 * Math.sin(t * 20);
      glow(c, -w * 0.66, -h * 0.06, 26 * fp, 'rgba(255,150,50,.8)', 0.75);
      c.fillStyle = '#ffd45a'; c.beginPath(); c.arc(-w * 0.64, -h * 0.06, 6 * fp, 0, TAU); c.fill();
      glow(c, -w * 0.2, h * 0.14, 40, 'rgba(255,90,30,.5)', 0.5 + 0.2 * Math.sin(t * 4));
    } else { /* colossus */
      var pulse = 0.6 + 0.4 * Math.sin(t * 4);
      c.fillStyle = 'rgba(0,0,0,.35)'; ell(c, 0, h / 2, w * 0.46, 16); c.fill();
      /* 다리 */
      for (var cl = 0; cl < 2; cl++) {
        var cdir = cl ? 1 : -1, clx = cdir * w * 0.18;
        c.fillStyle = col2; rr(c, clx - 28, h * 0.14, 56, h * 0.3, 18); c.fill();
        c.fillStyle = col; rr(c, clx - 22, h * 0.16, 44, h * 0.26, 14); c.fill();
        c.fillStyle = col2; rr(c, clx - 34, h * 0.38, 68, 28, 12); c.fill();
        c.fillStyle = trim; rr(c, clx - 28, h * 0.4, 56, 6, 3); c.fill();
        c.fillStyle = trim; c.beginPath(); c.arc(clx, h * 0.14, 10, 0, TAU); c.fill();
      }
      /* 몸통 */
      c.fillStyle = col; rr(c, -w * 0.34, -h * 0.26, w * 0.68, h * 0.44, 30); c.fill();
      c.strokeStyle = col2; c.lineWidth = 6; rr(c, -w * 0.34, -h * 0.26, w * 0.68, h * 0.44, 30); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.12)'; rr(c, -w * 0.28, -h * 0.22, w * 0.5, 12, 6); c.fill();
      /* 가슴 코어 */
      glow(c, -w * 0.04, 0, 54, 'rgba(255,212,90,.75)', 0.5 + 0.4 * pulse);
      c.fillStyle = trim; c.beginPath(); c.arc(-w * 0.04, 0, 24, 0, TAU); c.fill();
      c.fillStyle = '#fff8d8'; c.beginPath(); c.arc(-w * 0.04, 0, 12 + pulse * 3, 0, TAU); c.fill();
      c.strokeStyle = col2; c.lineWidth = 4; c.beginPath(); c.arc(-w * 0.04, 0, 24, 0, TAU); c.stroke();
      /* 어깨 장갑 + 주포 */
      c.fillStyle = col2; rr(c, -w * 0.5, -h * 0.36, w * 0.2, h * 0.24, 20); c.fill();
      c.fillStyle = col; rr(c, -w * 0.46, -h * 0.34, w * 0.14, h * 0.18, 14); c.fill();
      c.fillStyle = '#1c2230'; rr(c, -w * 0.64, -h * 0.3, w * 0.2, 20, 8); c.fill();
      c.fillStyle = trim; rr(c, -w * 0.66, -h * 0.3, 10, 20, 4); c.fill();
      c.fillStyle = col2; rr(c, w * 0.3, -h * 0.36, w * 0.2, h * 0.24, 20); c.fill();
      c.fillStyle = col; rr(c, w * 0.32, -h * 0.34, w * 0.14, h * 0.18, 14); c.fill();
      /* 미사일 포드 */
      c.fillStyle = '#1c2230'; rr(c, w * 0.3, -h * 0.48, w * 0.16, h * 0.14, 10); c.fill();
      for (var mp = 0; mp < 4; mp++) { c.fillStyle = trim; c.beginPath(); c.arc(w * 0.34 + (mp % 2) * 14, -h * 0.44 + Math.floor(mp / 2) * 12, 4, 0, TAU); c.fill(); }
      /* 머리 */
      c.fillStyle = col2; rr(c, -w * 0.18, -h * 0.44, w * 0.28, h * 0.18, 14); c.fill();
      c.fillStyle = col; rr(c, -w * 0.15, -h * 0.42, w * 0.22, h * 0.13, 10); c.fill();
      glow(c, -w * 0.08, -h * 0.36, 26, 'rgba(255,80,70,.8)', 0.7 + 0.3 * pulse);
      c.fillStyle = '#ff5a4d'; rr(c, -w * 0.12, -h * 0.38, w * 0.15, 8, 4); c.fill();
      /* 머리 뿔 */
      c.strokeStyle = trim; c.lineWidth = 6; c.beginPath(); c.moveTo(w * 0.02, -h * 0.44); c.lineTo(w * 0.08, -h * 0.54); c.moveTo(-w * 0.04, -h * 0.44); c.lineTo(-w * 0.1, -h * 0.54); c.stroke();
      /* 팔 (앞으로 뻗은 클로) */
      c.fillStyle = col2; rr(c, -w * 0.56, 0, w * 0.22, h * 0.18, 16); c.fill();
      c.fillStyle = trim; rr(c, -w * 0.6, h * 0.02, 12, 16, 5); c.fill(); rr(c, -w * 0.6, h * 0.1, 12, 16, 5); c.fill();
    }
    if (fl > 0) {
      /* 피격 번쩍임: 네모 상자 대신 부드러운 원형 광채 */
      var frr = Math.max(w, h) * 0.66;
      c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = clamp(fl, 0, 1) * 0.55;
      var fg = c.createRadialGradient(0, 0, frr * 0.1, 0, 0, frr);
      fg.addColorStop(0, 'rgba(255,250,225,.95)'); fg.addColorStop(0.55, 'rgba(255,225,150,.45)'); fg.addColorStop(1, 'rgba(255,200,120,0)');
      c.fillStyle = fg; c.beginPath(); c.arc(0, 0, frr, 0, TAU); c.fill(); c.restore();
    }
    /* sr8: 피격 순간(0.085초) — 모든 선체 레이어 위에 하얀 실루엣이 확 번쩍이고 금색 테두리가 감싼다.
       3번 보스 '선셋 스팅어' 같은 밝은 주황·노랑 기체에도 또렷하게 보이도록 실루엣 전체를 덧칠한다 */
    var hft = b.hitT ? clamp(b.hitT / 0.085, 0, 1) : 0;
    if (hft > 0) {
      var hfa = Math.min(1, hft * 1.25);
      c.save();
      c.fillStyle = 'rgba(255,253,244,' + (hfa * 0.9).toFixed(3) + ')';
      c.strokeStyle = 'rgba(255,196,64,' + Math.min(1, hfa + 0.05).toFixed(3) + ')';
      c.lineWidth = 5; c.lineJoin = 'round';
      bossHullSilhouette(c, b);
      c.restore();
    }
    if (b.chargeT > 0) { glow(c, -w * 0.3, 0, 70, 'rgba(255,180,60,.7)', 0.8); }
    c.restore();
  }

  function drawLaser(c, b) {
    var L = b.laser; if (!L) return;
    c.save();
    if (L.phase === 'charge') {
      var a = 0.35 + 0.4 * Math.abs(Math.sin(L.charge * 22));
      c.strokeStyle = 'rgba(255,90,70,' + a + ')'; c.lineWidth = 5; c.setLineDash([18, 14]);
      c.beginPath(); c.moveTo(L.ox, L.oy); c.lineTo(L.ox + Math.cos(L.ang) * 1500, L.oy + Math.sin(L.ang) * 1500); c.stroke();
      c.setLineDash([]);
      glow(c, L.ox, L.oy, 36, 'rgba(255,120,90,.8)', 0.8);
    } else {
      var x2 = L.ox + Math.cos(L.ang) * 1500;
      glow(c, (L.ox + x2) / 2, L.oy, 120, 'rgba(255,100,60,.55)', 0.9);
      c.strokeStyle = 'rgba(255,150,90,.9)'; c.lineWidth = 34; c.lineCap = 'round';
      c.beginPath(); c.moveTo(L.ox, L.oy); c.lineTo(x2, L.oy); c.stroke();
      c.strokeStyle = '#fff6e0'; c.lineWidth = 14;
      c.beginPath(); c.moveTo(L.ox, L.oy); c.lineTo(x2, L.oy); c.stroke();
    }
    c.restore();
  }

  /* ═══════════════════════════════════════════════════════════════
     경사 지형 렌더 헬퍼 — 월드 x의 지면 y(기준 G.groundY + 경사 고도)
     ═══════════════════════════════════════════════════════════════ */
  function gyAtWorld(wx, dyOff) { return (G.groundY || 0) + slopeElevAt(wx) + (dyOff || 0); }
  function contourPath(c, camX, x0, x1, dyOff, step) {
    step = step || 10;
    c.beginPath();
    c.moveTo(x0, gyAtWorld(camX + x0, dyOff));
    for (var sx = x0 + step; sx < x1; sx += step) c.lineTo(sx, gyAtWorld(camX + sx, dyOff));
    c.lineTo(x1, gyAtWorld(camX + x1, dyOff));
  }
  /* 윤곽선 아래(bottom 까지)를 현재 fillStyle로 채운다 */
  function fillBelowContour(c, camX, x0, x1, dyOff, bottom) {
    contourPath(c, camX, x0, x1, dyOff, 10);
    c.lineTo(x1, bottom); c.lineTo(x0, bottom); c.closePath(); c.fill();
  }
  /* 윤곽선을 따라 두께 dyTop~dyBot 띠를 채운다 */
  function fillContourBand(c, camX, x0, x1, dyTop, dyBot, step) {
    step = step || 10;
    c.beginPath();
    c.moveTo(x0, gyAtWorld(camX + x0, dyTop));
    var sx;
    for (sx = x0 + step; sx < x1; sx += step) c.lineTo(sx, gyAtWorld(camX + sx, dyTop));
    c.lineTo(x1, gyAtWorld(camX + x1, dyTop));
    for (sx = x1; sx > x0 + step; sx -= step) c.lineTo(sx, gyAtWorld(camX + sx, dyBot));
    c.lineTo(x0, gyAtWorld(camX + x0, dyBot));
    c.closePath(); c.fill();
  }
  /* 윤곽선을 따라 선을 긋는다 (현재 strokeStyle/lineWidth 사용) */
  function strokeContour(c, camX, x0, x1, dyOff, step) {
    contourPath(c, camX, x0, x1, dyOff, step || 14);
    c.stroke();
  }
  /* 구역 안 지면 고도의 최댓값(화면 아래쪽) — 강물·골자기 기준선 계산용 */
  function zoneContourMaxY(z) {
    var m = -1e9;
    for (var wx = z.x0; wx < z.x1; wx += 24) m = Math.max(m, gyAtWorld(wx, 0));
    return Math.max(m, gyAtWorld(z.x1, 0));
  }

  function zonePal(type, st) {
    var bi = st.biome;
    var lavaZone = (bi === 2 && st.n >= 13);
    if (type === 'bridge') {
      if (bi === 0) return {
        hazeTop: 'rgba(190,240,255,0.16)', hazeBot: 'rgba(255,240,200,0.10)', farRock: 'rgba(90,130,100,0.45)',
        tower: '#8aa0b8', tower2: '#3c4c60', cable: 'rgba(236,246,255,0.85)', lamp: '#ffd45a', lampGlow: 'rgba(255,210,110,1)',
        deck: '#a8b6c8', deck2: '#56657a', edge: '#e6f2ff', girder: '#333e4e', rail: '#e8f2ff',
        gorgeTop: '#5c7c54', gorgeMid: '#33502f', gorgeLow: '#16281c',
        waterA: '#5fe0ee', waterB: '#177aa6', waterHi: '#e8ffff', pier: '#6e7e8e', pierHi: '#a4b4c4', glowRiver: false
      };
      if (bi === 1) return {
        hazeTop: 'rgba(255,240,210,0.16)', hazeBot: 'rgba(255,220,170,0.10)', farRock: 'rgba(170,130,80,0.42)',
        tower: '#b09a7a', tower2: '#584634', cable: 'rgba(255,242,216,0.85)', lamp: '#ffd45a', lampGlow: 'rgba(255,210,110,1)',
        deck: '#c8b8a0', deck2: '#6c5c48', edge: '#fff0d0', girder: '#463828', rail: '#ffeecc',
        gorgeTop: '#c9a060', gorgeMid: '#8a6438', gorgeLow: '#4a3018',
        waterA: '#54d6ee', waterB: '#166f9c', waterHi: '#e8ffff', pier: '#8a6e50', pierHi: '#c8a47a', glowRiver: false
      };
      if (lavaZone) return {
        hazeTop: 'rgba(255,140,70,0.14)', hazeBot: 'rgba(255,90,40,0.10)', farRock: 'rgba(90,40,40,0.5)',
        tower: '#7a5a5a', tower2: '#301c1e', cable: 'rgba(255,206,170,0.8)', lamp: '#ffb04a', lampGlow: 'rgba(255,150,70,1)',
        deck: '#6e6472', deck2: '#322c38', edge: '#ffb47a', girder: '#221c26', rail: '#ffd8a0',
        gorgeTop: '#542c2c', gorgeMid: '#2e1618', gorgeLow: '#150a0c',
        waterA: '#ffb03a', waterB: '#d83a12', waterHi: '#fff2b0', pier: '#4a3438', pierHi: '#8a5a4a', glowRiver: true
      };
      return {
        hazeTop: 'rgba(230,246,255,0.18)', hazeBot: 'rgba(200,230,255,0.12)', farRock: 'rgba(130,165,200,0.5)',
        tower: '#9ab4cc', tower2: '#3a5470', cable: 'rgba(240,250,255,0.9)', lamp: '#ffd45a', lampGlow: 'rgba(255,210,110,1)',
        deck: '#b8cede', deck2: '#587490', edge: '#ffffff', girder: '#2e445c', rail: '#ffffff',
        gorgeTop: '#a6c6e0', gorgeMid: '#5c86ac', gorgeLow: '#2a4668',
        waterA: '#6fe6f6', waterB: '#1986b2', waterHi: '#f0ffff', pier: '#6e8aa6', pierHi: '#b4d2e8', glowRiver: false
      };
    }
    if (type === 'mountain') {
      if (bi === 0) return { peakFar: 'rgba(150,180,170,0.5)', peakMid: 'rgba(90,130,100,0.62)', wallHi: '#8fae7e', wall: '#56784c', wallDk: '#2c462e', ledge: '#7c9c64', strata: 'rgba(18,38,20,0.32)', crack: 'rgba(14,30,16,0.45)', pine: '#1c5436', pine2: '#2c7a48', archEdge: '#c8e6a8', snow: 0 };
      if (bi === 1) return { peakFar: 'rgba(228,200,150,0.5)', peakMid: 'rgba(190,140,80,0.62)', wallHi: '#e8c482', wall: '#c28e4a', wallDk: '#7a5428', ledge: '#d8a862', strata: 'rgba(70,40,10,0.32)', crack: 'rgba(60,34,8,0.45)', pine: '#7e8a44', pine2: '#5c6c30', archEdge: '#ffe8b8', snow: 0 };
      if (lavaZone) return { peakFar: 'rgba(120,70,60,0.5)', peakMid: 'rgba(80,40,36,0.62)', wallHi: '#7c4c40', wall: '#4c2e2a', wallDk: '#24141a', ledge: '#ff9a4a', strata: 'rgba(0,0,0,0.34)', crack: 'rgba(255,120,50,0.38)', pine: '#3a2420', pine2: '#4a2c26', archEdge: '#ffb070', snow: 0 };
      return { peakFar: 'rgba(196,220,240,0.55)', peakMid: 'rgba(120,156,190,0.66)', wallHi: '#f4fbff', wall: '#a2c4e0', wallDk: '#56789c', ledge: '#eaf6ff', strata: 'rgba(40,70,110,0.28)', crack: 'rgba(36,64,100,0.42)', pine: '#2e5a72', pine2: '#4a7e96', archEdge: '#ffffff', snow: 1 };
    }
    if (bi === 0) return { dark1: '#0a1216', dark2: '#16262a', rockDk: '#0c1416', rock: '#243230', rockTop: '#3e4c48', slabEdge: '#7a8c98', beam: '#4a5868', beamHi: '#9ab0c4', beamDk: '#1a222c', pipe: '#6a825e', pipeHi: '#a4c08a', lamp: '#ffd27a', lampCore: '#fff8d8', glow: 'rgba(255,196,104,1)', cone: 'rgba(255,210,130,0.22)', hazardA: '#ffd45a', hazardB: '#1c1e22', floorTop: '#4c5c62', floorMid: '#2a383a', floorEdge: '#9ab4b8', mineral: '#7df3ff', mineralGlow: 'rgba(110,240,255,1)', sign: '#ffe2a0', beacon: '#ffb03a' };
    if (bi === 1) return { dark1: '#14100c', dark2: '#241c14', rockDk: '#120e0a', rock: '#342a20', rockTop: '#584a3a', slabEdge: '#a49478', beam: '#5c5242', beamHi: '#b8a684', beamDk: '#221c14', pipe: '#8a7a52', pipeHi: '#d0bc88', lamp: '#ffd27a', lampCore: '#fff8d8', glow: 'rgba(255,196,104,1)', cone: 'rgba(255,210,130,0.22)', hazardA: '#ffc83d', hazardB: '#1e180e', floorTop: '#6a5c48', floorMid: '#3c3326', floorEdge: '#c8b48a', mineral: '#7df3ff', mineralGlow: 'rgba(110,240,255,1)', sign: '#ffe2a0', beacon: '#ffb03a' };
    if (lavaZone) return { dark1: '#12080c', dark2: '#241016', rockDk: '#0e0608', rock: '#281a1e', rockTop: '#463034', slabEdge: '#8a6a62', beam: '#4c4e5c', beamHi: '#a8b0c8', beamDk: '#1a1c24', pipe: '#6a4234', pipeHi: '#c87a50', lamp: '#ffb45a', lampCore: '#fff0c0', glow: 'rgba(255,150,70,1)', cone: 'rgba(255,160,90,0.24)', hazardA: '#ffb02e', hazardB: '#1a1216', floorTop: '#5c4c52', floorMid: '#34262c', floorEdge: '#c89070', mineral: '#ff9a3a', mineralGlow: 'rgba(255,140,60,1)', sign: '#ffd8a0', beacon: '#ff8a4a' };
    return { dark1: '#0a121e', dark2: '#1a2838', rockDk: '#0c1622', rock: '#2a3a4e', rockTop: '#4a5e78', slabEdge: '#8aa4c0', beam: '#4a5c72', beamHi: '#a8c4e0', beamDk: '#18222e', pipe: '#6a86a0', pipeHi: '#b4d4ec', lamp: '#ffe0a0', lampCore: '#fffbe8', glow: 'rgba(255,224,150,1)', cone: 'rgba(255,232,170,0.22)', hazardA: '#ffd45a', hazardB: '#161e2c', floorTop: '#566a80', floorMid: '#2c3c50', floorEdge: '#a8c8e4', mineral: '#8af6ff', mineralGlow: 'rgba(120,240,255,1)', sign: '#e8f6ff', beacon: '#ffb03a' };
  }

  function zonePine(c, x, baseY, h, zp) {
    c.fillStyle = '#3a2a1c'; rr(c, x - 3, baseY - h * 0.22, 6, h * 0.26, 2); c.fill();
    for (var i = 0; i < 3; i++) {
      var w = h * (0.36 - i * 0.075), yb = baseY - h * 0.16 - i * h * 0.24;
      c.fillStyle = zp.pine; c.beginPath();
      c.moveTo(x - w, yb); c.quadraticCurveTo(x - w * 0.4, yb - h * 0.12, x, yb - h * 0.40); c.quadraticCurveTo(x + w * 0.4, yb - h * 0.12, x + w, yb); c.closePath(); c.fill();
      c.fillStyle = zp.pine2; c.beginPath();
      c.moveTo(x - w * 0.86, yb - 2); c.quadraticCurveTo(x - w * 0.1, yb - h * 0.12, x, yb - h * 0.40); c.quadraticCurveTo(x + w * 0.2, yb - h * 0.1, x + w * 0.46, yb - 2); c.closePath(); c.fill();
      if (zp.snow) { c.fillStyle = 'rgba(255,255,255,0.92)'; ell(c, x, yb - h * 0.40 + 4, w * 0.34, 4); c.fill(); }
    }
  }

  function zoneHazard(c, x, y, w, h, zp, vertical) {
    c.save();
    c.beginPath(); c.rect(x, y, w, h); c.clip();
    c.fillStyle = zp.hazardB; c.fillRect(x, y, w, h);
    c.fillStyle = zp.hazardA;
    for (var i = -h; i < w + h; i += 16) {
      c.beginPath();
      if (vertical) { c.moveTo(x, y + i); c.lineTo(x + w, y + i + 10); c.lineTo(x + w, y + i + 18); c.lineTo(x, y + i + 8); }
      else { c.moveTo(x + i, y); c.lineTo(x + i + 8, y); c.lineTo(x + i + 8 - h, y + h); c.lineTo(x + i - h, y + h); }
      c.closePath(); c.fill();
    }
    c.restore();
  }

  function bridgeTowers(z) {
    var w = z.x1 - z.x0;
    var nT = Math.max(2, Math.round(w / 430) + 1);
    var arr = [];
    for (var i = 0; i < nT; i++) arr.push(z.x0 + 18 + (w - 36) * i / (nT - 1));
    return arr;
  }

  /* ── 구역 배경 (drawBackdrop 뒤 · drawGround 앞) ── */
  function drawZoneBackdrop(c, pal, camX, gy, t, st) {
    var zs = G.zones || [];
    if (!zs.length || !st) return;
    for (var i = 0; i < zs.length; i++) {
      var z = zs[i];
      var sx0 = z.x0 - camX, sx1 = z.x1 - camX;
      if (sx1 < -90 || sx0 > W + 90) continue;
      var L = Math.max(-12, sx0), R = Math.min(W + 12, sx1);
      if (R <= L + 1) continue;
      var zp = zonePal(z.type, st);
      c.save();
      c.beginPath(); c.rect(L, -120, R - L, VIEW.H + 360); c.clip();
      if (z.type === 'mountain') drawMountainBackdrop(c, z, zp, camX, gy, t, st);
      else if (z.type === 'cave') drawCaveBackdrop(c, z, zp, camX, gy, t, st);
      else drawBridgeBackdrop(c, z, zp, camX, gy, t, st);
      c.restore();
      continue;
    }
  }

  /* ── 다리 위: 골짜기 협곡 + 현수교 교탑·케이블 ── */
  function drawBridgeBackdrop(c, z, zp, camX, gy, t, st) {
    var H = VIEW.H;
    var hz = c.createLinearGradient(0, 0, 0, gy);
    hz.addColorStop(0, zp.hazeTop); hz.addColorStop(1, zp.hazeBot);
    c.fillStyle = hz; c.fillRect(-12, 0, W + 24, gy + 230);
    /* 건너편 먼 협곡 절벽 실루엣 */
    for (var k = Math.floor(z.x0 / 240) * 240; k < z.x1 + 240; k += 240) {
      var sx = k - camX + h1(k * 0.41) * 60;
      if (sx < -200 || sx > W + 200) continue;
      var hh = gy * (0.22 + h1(k * 0.93) * 0.2);
      c.fillStyle = zp.farRock;
      c.beginPath(); c.moveTo(sx - 130, gy + 230); c.lineTo(sx - 70, gy - hh * 0.72); c.lineTo(sx - 26, gy - hh); c.lineTo(sx + 34, gy - hh * 0.86); c.lineTo(sx + 110, gy + 230); c.closePath(); c.fill();
    }
    var towers = bridgeTowers(z);
    var topY = Math.max(56, gy * 0.20);
    /* 주 현수 케이블 + 수직 서스펜더 */
    c.save();
    for (var i = 0; i < towers.length - 1; i++) {
      var ax = towers[i] - camX, bx = towers[i + 1] - camX;
      if (bx < -90 || ax > W + 90) continue;
      var midX = (ax + bx) / 2, ctrlY = gy + 76;
      c.strokeStyle = zp.cable; c.lineWidth = 3.4; c.lineCap = 'round'; c.globalAlpha = 0.92;
      c.beginPath(); c.moveTo(ax, topY + 8); c.quadraticCurveTo(midX, ctrlY, bx, topY + 8); c.stroke();
      var nS = Math.max(2, Math.round((bx - ax) / 44));
      c.lineWidth = 1.6; c.globalAlpha = 0.62;
      for (var s = 1; s < nS; s++) {
        var u = s / nS;
        var px = (1 - u) * (1 - u) * ax + 2 * (1 - u) * u * midX + u * u * bx;
        var py = (1 - u) * (1 - u) * (topY + 8) + 2 * (1 - u) * u * ctrlY + u * u * (topY + 8);
        if (py > gy - 22) py = gy - 22;
        c.beginPath(); c.moveTo(px, py); c.lineTo(px, gy - 18); c.stroke();
      }
    }
    c.restore();
    /* 교탑 (H형 강철 파일런) */
    for (var ti = 0; ti < towers.length; ti++) {
      var tx = towers[ti] - camX;
      if (tx < -70 || tx > W + 70) continue;
      var legW = 11, gap = 12;
      c.fillStyle = zp.tower2;
      rr(c, tx - gap / 2 - legW, topY, legW, gy - topY + 230, 3); c.fill();
      rr(c, tx + gap / 2, topY, legW, gy - topY + 230, 3); c.fill();
      c.fillStyle = zp.tower;
      rr(c, tx - gap / 2 - legW + 2.5, topY + 2, legW - 5, gy - topY + 226, 2); c.fill();
      rr(c, tx + gap / 2 + 2.5, topY + 2, legW - 5, gy - topY + 226, 2); c.fill();
      var beams = [topY + 4, (topY + gy) * 0.5, gy - 52];
      for (var b = 0; b < beams.length; b++) {
        c.fillStyle = zp.tower2; rr(c, tx - gap / 2 - legW - 3, beams[b], legW * 2 + gap + 6, 9, 3); c.fill();
        c.fillStyle = zp.tower; rr(c, tx - gap / 2 - legW - 3, beams[b], legW * 2 + gap + 6, 3.6, 1.8); c.fill();
      }
      c.strokeStyle = zp.tower2; c.lineWidth = 3.2; c.lineCap = 'round';
      c.beginPath();
      c.moveTo(tx - gap / 2 - legW + 2, beams[0] + 9); c.lineTo(tx + gap / 2 + legW - 2, beams[1]);
      c.moveTo(tx + gap / 2 + legW - 2, beams[0] + 9); c.lineTo(tx - gap / 2 - legW + 2, beams[1]);
      c.moveTo(tx - gap / 2 - legW + 2, beams[1] + 9); c.lineTo(tx + gap / 2 + legW - 2, beams[2]);
      c.moveTo(tx + gap / 2 + legW - 2, beams[1] + 9); c.lineTo(tx - gap / 2 - legW + 2, beams[2]);
      c.stroke();
      /* 꼭대기 항공 경고등 */
      var bl = 0.5 + 0.5 * Math.sin(t * 4 + ti * 1.3);
      c.fillStyle = zp.tower2; rr(c, tx - 6, topY - 16, 12, 18, 4); c.fill();
      glow(c, tx, topY - 12, 24, zp.lampGlow, 0.35 + 0.4 * bl);
      c.fillStyle = bl > 0.5 ? '#fff3c0' : zp.lamp; c.beginPath(); c.arc(tx, topY - 12, 4.6, 0, TAU); c.fill();
    }
  }

  /* ── 산속: 층층 암벽 · 계단식 선반 · 소나무 · 아치형 바위 오버행 ── */
  function drawMountainBackdrop(c, z, zp, camX, gy, t, st) {
    var sd = st.n * 1.7 + 0.5;
    /* 1) 안개 낀 먼 봉우리 2겹 */
    for (var layer = 0; layer < 2; layer++) {
      c.fillStyle = layer === 0 ? zp.peakFar : zp.peakMid;
      c.beginPath(); c.moveTo(-12, gy + 230);
      for (var x = -12; x <= W + 12; x += 24) {
        var wx = x + camX + layer * 260;
        var pk = Math.pow(1 - Math.abs(Math.sin(wx * 0.0019 + layer * 1.9 + sd)), 1.5);
        var hgt = gy * ((layer === 0 ? 0.62 : 0.52) + (layer === 0 ? 0.24 : 0.20) * pk) + Math.sin(wx * 0.0043 + layer) * gy * 0.02;
        c.lineTo(x, gy - hgt);
      }
      c.lineTo(W + 12, gy + 230); c.closePath(); c.fill();
    }
    /* 2) 바위 절벽 벽면 */
    var topAt = function (wx) {
      return gy * 0.275 + Math.sin(wx * 0.0052 + sd) * gy * 0.035 + Math.sin(wx * 0.0131 + sd * 2.3) * gy * 0.02;
    };
    c.beginPath(); c.moveTo(-12, gy + 230);
    for (var x2 = -12; x2 <= W + 12; x2 += 14) c.lineTo(x2, topAt(x2 + camX));
    c.lineTo(W + 12, gy + 230); c.closePath();
    var wg = c.createLinearGradient(0, gy * 0.16, 0, gy);
    wg.addColorStop(0, zp.wallHi); wg.addColorStop(0.26, zp.wall); wg.addColorStop(1, zp.wallDk);
    c.fillStyle = wg; c.fill();
    c.save(); c.clip();
    /* 지층 띠 */
    for (var li = 0; li < 5; li++) {
      var yy0 = gy * (0.30 + li * 0.125);
      c.strokeStyle = zp.strata; c.lineWidth = 6; c.lineCap = 'round';
      c.beginPath();
      for (var x3 = -12; x3 <= W + 12; x3 += 22) {
        var wx3 = x3 + camX;
        var yy = yy0 + Math.sin(wx3 * 0.004 + li * 1.3 + sd) * 9 + Math.sin(wx3 * 0.011 + li) * 4;
        if (x3 === -12) c.moveTo(x3, yy); else c.lineTo(x3, yy);
      }
      c.stroke();
    }
    /* 세로 균열 */
    c.strokeStyle = zp.crack; c.lineWidth = 2.4; c.lineCap = 'round';
    for (var ck = Math.floor(z.x0 / 130) * 130; ck < z.x1 + 130; ck += 130) {
      var ch = h1(ck * 0.73 + sd);
      if (ch < 0.35) continue;
      var cx2 = ck - camX + ch * 60, cy0 = gy * 0.24, cy1 = gy * (0.42 + ch * 0.36);
      c.beginPath(); c.moveTo(cx2, cy0); c.lineTo(cx2 + (ch - 0.5) * 26, (cy0 + cy1) / 2); c.lineTo(cx2 + (ch - 0.5) * 12, cy1); c.stroke();
    }
    /* 꼭대기 눈/하이라이트 */
    c.strokeStyle = zp.archEdge; c.lineWidth = zp.snow ? 7 : 3.4; c.lineJoin = 'round'; c.globalAlpha = zp.snow ? 0.95 : 0.6;
    c.beginPath();
    for (var x4 = -12; x4 <= W + 12; x4 += 14) { if (x4 === -12) c.moveTo(x4, topAt(x4 + camX)); else c.lineTo(x4, topAt(x4 + camX)); }
    c.stroke(); c.globalAlpha = 1;
    c.restore();
    /* 3) 계단식 절벽 선반 + 소나무 */
    for (var tk = Math.floor(z.x0 / 205) * 205; tk < z.x1 + 205; tk += 205) {
      var th = h1(tk * 0.37 + sd);
      var sx = tk - camX + th * 70;
      if (sx < -130 || sx > W + 130) continue;
      var ly = gy * (0.42 + th * 0.34), lw = 74 + th * 46;
      c.fillStyle = zp.wallDk; rr(c, sx - lw / 2, ly, lw, 13, 5); c.fill();
      c.fillStyle = zp.ledge; rr(c, sx - lw / 2, ly - 2.5, lw, 6, 3); c.fill();
      zonePine(c, sx - lw * 0.22, ly - 2, 42 + th * 24, zp);
      zonePine(c, sx + lw * 0.16, ly - 2, 32 + th * 20, zp);
    }
    /* 4) 바닥 자갈·큰 바위 (배경 — 지면 그리기 전이라 아래가 가려짐) */
    for (var bk = Math.floor(z.x0 / 250) * 250; bk < z.x1 + 250; bk += 250) {
      var bh = h1(bk * 0.57 + sd);
      var bx = bk - camX + bh * 90;
      if (bx < -90 || bx > W + 90) continue;
      var bw = 46 + bh * 40, bhh = 26 + bh * 26;
      var bgy = gyAtWorld(bk + bh * 90, 8);
      c.fillStyle = zp.wallDk;
      c.beginPath(); c.moveTo(bx - bw / 2, bgy + 4); c.lineTo(bx - bw * 0.34, bgy - bhh * 0.78); c.quadraticCurveTo(bx, bgy - bhh * 1.06, bx + bw * 0.34, bgy - bhh * 0.74); c.lineTo(bx + bw / 2, bgy + 4); c.closePath(); c.fill();
      c.fillStyle = zp.wall; c.globalAlpha = 0.8;
      c.beginPath(); c.moveTo(bx - bw * 0.28, bgy + 4); c.lineTo(bx - bw * 0.2, bgy - bhh * 0.68); c.quadraticCurveTo(bx - bw * 0.02, bgy - bhh * 0.92, bx + bw * 0.12, bgy - bhh * 0.7); c.lineTo(bx + bw * 0.2, bgy + 4); c.closePath(); c.fill();
      c.globalAlpha = 1;
    }
    /* 5) 아치형 바위 오버행 / 고갯길 입구 (구간 안에 꽉 차게 — 경계에서 잘리지 않게) */
    var zw = z.x1 - z.x0;
    var overhangs = zw >= 760 ? [z.x0 + 116, (z.x0 + z.x1) / 2, z.x1 - 116] : [z.x0 + 108, z.x1 - 108];
    for (var oi = 0; oi < overhangs.length; oi++) {
      var ox = overhangs[oi] - camX;
      var span = 190;
      if (ox < -span || ox > W + span) continue;
      var apex = gy * 0.145, th2 = 40;
      c.beginPath();
      c.moveTo(ox - span / 2, -12);
      c.quadraticCurveTo(ox - span * 0.30, apex, ox, apex);
      c.quadraticCurveTo(ox + span * 0.30, apex, ox + span / 2, -12);
      c.lineTo(ox + span / 2 - 50, -12);
      c.quadraticCurveTo(ox + span * 0.20, apex + th2, ox, apex + th2);
      c.quadraticCurveTo(ox - span * 0.20, apex + th2, ox - span / 2 + 50, -12);
      c.closePath();
      var ag = c.createLinearGradient(0, 0, 0, apex + th2 + 6);
      ag.addColorStop(0, zp.wallHi); ag.addColorStop(0.5, zp.wall); ag.addColorStop(1, zp.wallDk);
      c.fillStyle = ag; c.fill();
      c.strokeStyle = zp.archEdge; c.lineWidth = zp.snow ? 5 : 2.6; c.lineJoin = 'round'; c.globalAlpha = zp.snow ? 0.95 : 0.7;
      c.beginPath(); c.moveTo(ox - span / 2, -12); c.quadraticCurveTo(ox - span * 0.30, apex, ox, apex); c.quadraticCurveTo(ox + span * 0.30, apex, ox + span / 2, -12); c.stroke();
      c.globalAlpha = 1;
      /* 아치 아래 그늘 */
      c.strokeStyle = zp.crack; c.lineWidth = 3;
      c.beginPath(); c.moveTo(ox - span / 2 + 50, -12); c.quadraticCurveTo(ox - span * 0.20, apex + th2, ox, apex + th2); c.quadraticCurveTo(ox + span * 0.20, apex + th2, ox + span / 2 - 50, -12); c.stroke();
    }
    /* 6) 구간 경계 바위 기둥 (좌우 이음새 가림) */
    var gates = [[z.x0, 1], [z.x1 - 30, -1]];
    for (var gi = 0; gi < gates.length; gi++) {
      var gx = gates[gi][0] - camX, gw = 30;
      if (gx + gw < -20 || gx > W + 20) continue;
      var gg2 = c.createLinearGradient(0, 0, 0, gy);
      gg2.addColorStop(0, zp.wallHi); gg2.addColorStop(0.4, zp.wall); gg2.addColorStop(1, zp.wallDk);
      c.fillStyle = gg2; rr(c, gx, -6, gw, gy + 236, 8); c.fill();
      c.fillStyle = zp.crack; c.fillRect(gx + 6, gy * 0.2, 3, gy * 0.5); c.fillRect(gx + 18, gy * 0.34, 3, gy * 0.42);
      c.strokeStyle = zp.archEdge; c.globalAlpha = 0.6; c.lineWidth = 2; c.beginPath(); c.moveTo(gates[gi][1] > 0 ? gx + 2 : gx + gw - 2, 8); c.lineTo(gates[gi][1] > 0 ? gx + 2 : gx + gw - 2, gy + 220); c.stroke(); c.globalAlpha = 1;
    }
  }

  /* ── 지하 벙커: 어두운 콘크리트·암반 배경 + 천장 슬래브 + 기둥·파이프·램프 ── */
  function drawCaveBackdrop(c, z, zp, camX, gy, t, st) {
    var ceilY = caveCeilH();
    /* 1) 지하 벙커 벽면 */
    var bg = c.createLinearGradient(0, ceilY, 0, gy);
    bg.addColorStop(0, zp.dark1); bg.addColorStop(0.55, zp.dark2); bg.addColorStop(1, zp.rockDk);
    c.fillStyle = bg; c.fillRect(-12, -140, W + 24, gy + 364);
    /* 콘크리트·암반 판 이음새 */
    c.save();
    for (var k = Math.floor(z.x0 / 160) * 160; k < z.x1 + 160; k += 160) {
      var sx = k - camX;
      c.strokeStyle = 'rgba(0,0,0,0.38)'; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(sx, ceilY); c.lineTo(sx, gy + 220); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.05)'; c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(sx + 2.4, ceilY); c.lineTo(sx + 2.4, gy + 220); c.stroke();
    }
    for (var row = 1; row < 5; row++) {
      var yy = ceilY + (gy - ceilY) * row / 5;
      c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 2.2;
      c.beginPath(); c.moveTo(-12, yy); c.lineTo(W + 12, yy); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.04)'; c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(-12, yy + 2); c.lineTo(W + 12, yy + 2); c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.07)';
      for (var rk = Math.floor(z.x0 / 160) * 160; rk < z.x1 + 160; rk += 160) {
        var rx = rk - camX; c.beginPath(); c.arc(rx + 22, yy + 16, 2.2, 0, TAU); c.arc(rx + 140, yy + 16, 2.2, 0, TAU); c.fill();
      }
    }
    /* 벽면 얼룩·물때 */
    for (var sk = Math.floor(z.x0 / 190) * 190; sk < z.x1 + 190; sk += 190) {
      var sh = h1(sk * 0.61 + st.n);
      var sxx = sk - camX + sh * 90, syy = ceilY + (gy - ceilY) * (0.25 + h1(sk * 1.3) * 0.55);
      c.fillStyle = 'rgba(0,0,0,0.22)'; ell(c, sxx, syy, 30 + sh * 34, 22 + sh * 26); c.fill();
    }
    /* 뒤쪽 벽의 수직 배수관 */
    for (var pk0 = Math.floor(z.x0 / 400) * 400; pk0 < z.x1 + 400; pk0 += 400) {
      var px0 = pk0 - camX; if (px0 < -30 || px0 > W + 30) continue;
      c.fillStyle = zp.beamDk; c.fillRect(px0 - 5, ceilY, 10, gy + 220 - ceilY);
      c.fillStyle = zp.pipe; c.fillRect(px0 - 2.5, ceilY, 5, gy + 220 - ceilY);
      c.fillStyle = zp.beamHi; c.fillRect(px0 - 2.5, ceilY, 1.6, gy + 220 - ceilY);
      for (var fp = ceilY + 60; fp < gy - 20; fp += 90) { c.fillStyle = zp.beam; c.fillRect(px0 - 8, fp, 16, 6); }
    }
    c.restore();
    /* 2) 철골 지지 기둥 */
    for (var gp = Math.floor(z.x0 / 330) * 330; gp < z.x1 + 330; gp += 330) {
      if (gp < z.x0 + 70 || gp > z.x1 - 70) continue;
      var gx = gp - camX; if (gx < -50 || gx > W + 50) continue;
      /* 상단 브래킷 */
      c.fillStyle = zp.beamDk;
      c.beginPath(); c.moveTo(gx - 10, ceilY); c.lineTo(gx - 36, ceilY); c.lineTo(gx - 10, ceilY + 30); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(gx + 10, ceilY); c.lineTo(gx + 36, ceilY); c.lineTo(gx + 10, ceilY + 30); c.closePath(); c.fill();
      /* 기둥 몸통 */
      c.fillStyle = zp.beamDk; rr(c, gx - 9, ceilY, 18, gy + 220 - ceilY, 4); c.fill();
      c.fillStyle = zp.beam; rr(c, gx - 6, ceilY, 12, gy + 220 - ceilY, 3); c.fill();
      c.fillStyle = zp.beamHi; rr(c, gx - 6, ceilY, 3, gy + 220 - ceilY, 1.5); c.fill();
      /* 기둥 하단 해저드 */
      zoneHazard(c, gx - 8, gy - 52, 16, 18, zp, true);
      c.fillStyle = zp.beamHi; c.globalAlpha = 0.8;
      c.beginPath(); c.arc(gx, gy - 76, 2.4, 0, TAU); c.arc(gx, gy - 96, 2.4, 0, TAU); c.fill(); c.globalAlpha = 1;
    }
    /* 3) 천장 슬래브 (암반 + 콘크리트) */
    var cg = c.createLinearGradient(0, 0, 0, ceilY + 6);
    cg.addColorStop(0, zp.rockDk); cg.addColorStop(0.45, zp.rock); cg.addColorStop(1, zp.rockTop);
    c.fillStyle = cg; c.fillRect(-12, -140, W + 24, ceilY + 148);
    c.fillStyle = zp.slabEdge; c.fillRect(-12, ceilY - 1.5, W + 24, 3);
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(-12, ceilY + 1.5, W + 24, 4);
    /* 슬래브 이음매 */
    for (var cs = Math.floor(z.x0 / 110) * 110; cs < z.x1 + 110; cs += 110) {
      var csx = cs - camX; c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(csx - 1.5, -140, 3, ceilY + 138);
    }
    /* 천장 I빔 (200px) */
    for (var bk = Math.floor(z.x0 / 200) * 200; bk < z.x1 + 200; bk += 200) {
      var bsx = bk - camX; if (bsx < -30 || bsx > W + 30) continue;
      c.fillStyle = zp.beamDk; rr(c, bsx - 12, -140, 24, ceilY + 140, 4); c.fill();
      c.fillStyle = zp.beam; rr(c, bsx - 8, -140, 16, ceilY + 137, 3); c.fill();
      c.fillStyle = zp.beamHi; rr(c, bsx - 8, ceilY - 9, 16, 4.5, 2); c.fill();
      c.fillStyle = zp.beamHi; c.globalAlpha = 0.85;
      c.beginPath(); c.arc(bsx - 4, 7, 2, 0, TAU); c.arc(bsx + 4, 7, 2, 0, TAU); c.arc(bsx - 4, ceilY - 16, 2, 0, TAU); c.arc(bsx + 4, ceilY - 16, 2, 0, TAU); c.fill(); c.globalAlpha = 1;
    }
    /* 천장 해저드 스트라이프 (이따금) */
    for (var hk = Math.floor(z.x0 / 320) * 320; hk < z.x1 + 320; hk += 320) {
      var hsx = hk - camX; if (hsx < -100 || hsx > W + 40) continue;
      zoneHazard(c, hsx, ceilY - 13, 92, 9, zp, false);
    }
    /* 4) 천장 아래 배관 (가로 파이프 2줄) */
    var py1 = ceilY + 12, py2 = ceilY + 21;
    c.fillStyle = zp.beamDk; c.fillRect(-12, py1 - 4.5, W + 24, 9); c.fillRect(-12, py2 - 4, W + 24, 8);
    c.fillStyle = zp.pipe; c.fillRect(-12, py1 - 2.5, W + 24, 5); c.fillRect(-12, py2 - 2, W + 24, 4);
    c.fillStyle = zp.pipeHi; c.globalAlpha = 0.6; c.fillRect(-12, py1 - 2.5, W + 24, 1.4); c.fillRect(-12, py2 - 2, W + 24, 1.2); c.globalAlpha = 1;
    for (var fl = Math.floor(z.x0 / 130) * 130; fl < z.x1 + 130; fl += 130) {
      var flx = fl - camX; c.fillStyle = zp.beam; c.fillRect(flx - 3, py1 - 6, 6, 12); c.fillRect(flx - 3, py2 - 5, 6, 10);
    }
    /* 5) 매다는 벙커 램프 (따뜻한 조명 + 빛기둥) */
    for (var lk = Math.floor(z.x0 / 280) * 280; lk < z.x1 + 280; lk += 280) {
      if (lk < z.x0 + 90 || lk > z.x1 - 90) continue;
      var lx = lk - camX; if (lx < -120 || lx > W + 120) continue;
      var flick = 0.86 + 0.14 * Math.sin(t * 5 + lk * 0.11);
      var ly0 = py2 + 4, drop = 14;
      c.strokeStyle = zp.beamDk; c.lineWidth = 2.5; c.beginPath(); c.moveTo(lx, ly0); c.lineTo(lx, ly0 + drop); c.stroke();
      c.fillStyle = zp.beamDk; rr(c, lx - 18, ly0 + drop - 4, 36, 12, 5); c.fill();
      c.fillStyle = zp.beam; rr(c, lx - 15, ly0 + drop - 3, 30, 4.5, 2.2); c.fill();
      glow(c, lx, ly0 + drop + 8, 92, zp.glow, 0.46 * flick);
      c.fillStyle = zp.lampCore; ell(c, lx, ly0 + drop + 6, 10, 6.5); c.fill();
      c.fillStyle = zp.lamp; c.globalAlpha = 0.85; c.beginPath(); c.ellipse(lx, ly0 + drop + 7, 13, 5, 0, 0, Math.PI); c.fill(); c.globalAlpha = 1;
      var cone = c.createLinearGradient(0, ly0 + drop + 8, 0, ly0 + drop + 150);
      cone.addColorStop(0, zp.cone); cone.addColorStop(1, 'rgba(0,0,0,0)');
      c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = cone;
      c.beginPath(); c.moveTo(lx - 13, ly0 + drop + 8); c.lineTo(lx + 13, ly0 + drop + 8); c.lineTo(lx + 78, ly0 + drop + 150); c.lineTo(lx - 78, ly0 + drop + 150); c.closePath(); c.fill();
      c.restore();
    }
    /* 6) 입구·출구 벙커 문틀 (강철 + 해저드 + 경고등 + 표지) */
    drawBunkerGate(c, z, zp, camX, gy, t, 1);
    drawBunkerGate(c, z, zp, camX, gy, t, -1);
  }

  function drawBunkerGate(c, z, zp, camX, gy, t, which) {
    var ceilY = caveCeilH();
    var gx = (which > 0 ? z.x0 : z.x1 - 28) - camX, gw = 28;
    if (gx + gw < -30 || gx > W + 30) return;
    /* 문틀 기둥 */
    c.fillStyle = zp.beamDk; rr(c, gx, -140, gw, gy + 364, 5); c.fill();
    c.fillStyle = zp.beam; rr(c, gx + 4, -140, gw - 8, gy + 360, 3); c.fill();
    c.fillStyle = zp.beamHi; rr(c, which > 0 ? gx + 4 : gx + gw - 8, -140, 4, gy + 360, 2); c.fill();
    /* 해저드 */
    zoneHazard(c, gx + 5, 12, gw - 10, 46, zp, true);
    zoneHazard(c, gx + 5, gy - 70, gw - 10, 58, zp, true);
    /* 경고등 */
    var bx = gx + gw / 2, by = ceilY - 6;
    var bl = 0.55 + 0.45 * Math.sin(t * 7 + which * 1.7);
    glow(c, bx, by, 34, zp.beacon, 0.4 + 0.35 * bl);
    c.fillStyle = zp.beamDk; rr(c, bx - 10, by - 9, 20, 15, 5); c.fill();
    c.fillStyle = bl > 0.5 ? '#fff2c8' : zp.beacon; c.beginPath(); c.arc(bx, by - 1.5, 4.6, 0, TAU); c.fill();
    /* 매다는 표지판 */
    var tx = (which > 0 ? z.x0 + 96 : z.x1 - 96) - camX, ty = ceilY + 27;
    if (tx > -70 && tx < W + 70) {
      c.fillStyle = 'rgba(8,10,16,0.86)'; rr(c, tx - 48, ty - 11, 96, 22, 7); c.fill();
      c.strokeStyle = zp.beacon; c.lineWidth = 2; rr(c, tx - 48, ty - 11, 96, 22, 7); c.stroke();
      c.fillStyle = zp.sign; c.font = '900 13px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(which > 0 ? '⬇ 지하 벙커' : '⬆ 벙커 출구', tx, ty + 0.5);
      c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    }
  }

  /* ── 구역 지면 (drawGround 뒤 · 월드 엔티티 앞) ── */
  function drawZoneGround(c, pal, camX, gy, t, st) {
    var zs = G.zones || [];
    if (!zs.length || !st) return;
    for (var i = 0; i < zs.length; i++) {
      var z = zs[i];
      var sx0 = z.x0 - camX, sx1 = z.x1 - camX;
      if (sx1 < -40 || sx0 > W + 40) continue;
      var L = Math.max(-8, sx0), R = Math.min(W + 8, sx1);
      if (R <= L + 1) continue;
      var zp = zonePal(z.type, st);
      c.save();
      c.beginPath(); c.rect(L, -120, R - L, VIEW.H + 360); c.clip();
      if (z.type === 'bridge') drawBridgeGround(c, z, zp, camX, gy, t);
      else if (z.type === 'mountain') drawMountainGround(c, z, zp, camX, gy, t);
      else drawCaveGround(c, z, zp, camX, gy, t);
      c.restore();
    }
  }

  function drawBridgeGround(c, z, zp, camX, gy, t) {
    var H = VIEW.H, BOT = H + 260, L = z.x0 - camX, R = z.x1 - camX;
    /* 1) 골짜기 (지면 윤곽 아래) */
    var zmax = zoneContourMaxY(z);
    var gg = c.createLinearGradient(0, gy - 90, 0, H);
    gg.addColorStop(0, zp.gorgeTop); gg.addColorStop(0.42, zp.gorgeMid); gg.addColorStop(1, zp.gorgeLow);
    c.fillStyle = gg; fillBelowContour(c, camX, L, R, 0, BOT);
    /* 골짜기 절벽 결 */
    for (var k = Math.floor(z.x0 / 42) * 42; k < z.x1 + 42; k += 42) {
      var sx = k - camX; if (sx < L - 30 || sx > R + 30) continue;
      var hh = h1(k * 0.77), yy = gyAtWorld(k, 0);
      c.strokeStyle = 'rgba(0,0,0,0.22)'; c.lineWidth = 3; c.lineCap = 'round';
      c.beginPath(); c.moveTo(sx, yy + 20 + hh * 18); c.lineTo(sx + (hh - 0.5) * 18, yy + 46 + hh * 30); c.stroke();
    }
    /* 2) 협곡 강물 / 용암 — 수면은 구역 안 가장 낮은 지면 아래에 깔린다 */
    var riverY = Math.min(H - 8, zmax + Math.max(26, (H - gy) * 0.30));
    var wg = c.createLinearGradient(0, riverY, 0, H);
    wg.addColorStop(0, zp.waterA); wg.addColorStop(1, zp.waterB);
    c.fillStyle = wg; c.fillRect(L, riverY, R - L, BOT - riverY);
    c.fillStyle = zp.waterHi; c.globalAlpha = 0.6; c.fillRect(L, riverY, R - L, 2.6); c.globalAlpha = 1;
    if (zp.glowRiver) glow(c, (L + R) / 2, riverY + 14, Math.max(R - L, 120) * 0.6, zp.waterA, 0.35);
    /* 흐르는 물결·반사 */
    c.save();
    for (var wk = Math.floor(z.x0 / 70) * 70; wk < z.x1 + 70; wk += 70) {
      var sx2 = wk - camX;
      var drift = ((t * 70 + wk * 0.4) % 90) - 45;
      var wy = riverY + 8 + h1(wk * 0.33) * Math.max(4, (H - riverY) - 16);
      c.fillStyle = zp.waterHi; c.globalAlpha = 0.32 + 0.3 * Math.sin(t * 3 + wk * 0.1);
      ell(c, sx2 + drift, wy, 20 + h1(wk) * 16, 2.4); c.fill();
    }
    c.restore();
    /* 3) 교각 (다리 받침 기둥) — 상판 아래에서 골짜기 바닥까지 */
    var towers = bridgeTowers(z);
    for (var i = 0; i < towers.length; i++) {
      var twx = towers[i], px = twx - camX;
      if (px < L - 50 || px > R + 50) continue;
      var pTop = gyAtWorld(twx, 22);
      c.fillStyle = zp.pier; rr(c, px - 17, pTop, 34, BOT - pTop, 6); c.fill();
      c.fillStyle = zp.pierHi; rr(c, px - 17, pTop, 9, BOT - pTop, 5); c.fill();
      c.fillStyle = 'rgba(0,0,0,0.22)'; rr(c, px + 6, pTop, 11, BOT - pTop, 5); c.fill();
      /* 물 부딪힘 포말 */
      c.fillStyle = zp.waterHi; c.globalAlpha = 0.55 + 0.25 * Math.sin(t * 4 + i);
      ell(c, px, riverY + 2, 24 + 5 * Math.sin(t * 5 + i), 4); c.fill(); c.globalAlpha = 1;
    }
    /* 4) 트러스 거더 (상판 아래) — 윤곽선을 따라 */
    var gTopOff = 15, gBotOff = 41;
    c.fillStyle = zp.girder; fillContourBand(c, camX, L, R, gTopOff, gBotOff + 5);
    c.strokeStyle = zp.deck2; c.lineWidth = 4;
    for (var tx = Math.floor(z.x0 / 62) * 62; tx < z.x1 + 62; tx += 62) {
      var sx3 = tx - camX, ty3 = gyAtWorld(tx, 0);
      c.beginPath(); c.moveTo(sx3, ty3 + gTopOff); c.lineTo(sx3, ty3 + gBotOff + 5); c.stroke();
    }
    c.strokeStyle = zp.deck; c.lineWidth = 2.6; c.globalAlpha = 0.55;
    for (var tx2 = Math.floor(z.x0 / 62) * 62; tx2 < z.x1 + 62; tx2 += 62) {
      var sx4 = tx2 - camX;
      var ya1 = gyAtWorld(tx2, gTopOff + 1), yb1 = gyAtWorld(tx2 + 62, gBotOff + 3);
      var ya2 = gyAtWorld(tx2, gBotOff + 3), yb2 = gyAtWorld(tx2 + 62, gTopOff + 1);
      c.beginPath(); c.moveTo(sx4, ya1); c.lineTo(sx4 + 62, yb1); c.moveTo(sx4, ya2); c.lineTo(sx4 + 62, yb2); c.stroke();
    }
    c.globalAlpha = 1;
    c.fillStyle = zp.deck2; fillContourBand(c, camX, L, R, gBotOff + 4, gBotOff + 10);
    c.fillStyle = zp.edge; c.globalAlpha = 0.5; fillContourBand(c, camX, L, R, gBotOff + 4, gBotOff + 5.6); c.globalAlpha = 1;
    /* 5) 강철 상판 (지면 윤곽) */
    c.fillStyle = zp.deck2; fillContourBand(c, camX, L, R, 0, 16);
    c.fillStyle = zp.deck; fillContourBand(c, camX, L, R, 0, 7);
    c.fillStyle = zp.edge; fillContourBand(c, camX, L, R, 0, 2.6);
    for (var dk = Math.floor(z.x0 / 46) * 46; dk < z.x1 + 46; dk += 46) {
      var sx5 = dk - camX, yd = gyAtWorld(dk, 0);
      c.fillStyle = zp.deck2; c.fillRect(sx5 - 1.2, yd + 2, 2.4, 14);
      c.fillStyle = zp.edge; c.beginPath(); c.arc(sx5 + 12, yd + 5.5, 1.8, 0, TAU); c.arc(sx5 + 34, gyAtWorld(dk + 24, 0) + 5.5, 1.8, 0, TAU); c.fill();
    }
    /* 6) 안전 난간 (뒤쪽 레일) — 윤곽선을 따라 */
    c.strokeStyle = zp.rail; c.globalAlpha = 0.85; c.lineWidth = 3; c.lineCap = 'round';
    strokeContour(c, camX, L, R, -21, 10);
    c.globalAlpha = 0.55; c.lineWidth = 2;
    strokeContour(c, camX, L, R, -11, 10);
    c.globalAlpha = 1; c.lineWidth = 4; c.strokeStyle = zp.deck2;
    for (var rk = Math.floor(z.x0 / 60) * 60; rk < z.x1 + 60; rk += 60) {
      var sx6 = rk - camX, yr = gyAtWorld(rk, 0); c.beginPath(); c.moveTo(sx6, yr); c.lineTo(sx6, yr - 23); c.stroke();
    }
  }

  function drawMountainGround(c, z, zp, camX, gy, t) {
    var H = VIEW.H, BOT = H + 260, L = z.x0 - camX, R = z.x1 - camX;
    var mg = c.createLinearGradient(0, gy - 110, 0, H);
    mg.addColorStop(0, zp.ledge); mg.addColorStop(0.30, zp.wall); mg.addColorStop(1, zp.wallDk);
    c.fillStyle = mg; fillBelowContour(c, camX, L, R, 0, BOT);
    c.fillStyle = zp.snow ? '#ffffff' : zp.wallHi; fillContourBand(c, camX, L, R, 0, zp.snow ? 7 : 5);
    /* 자갈·바위 텍스처 */
    for (var k = Math.floor(z.x0 / 34) * 34; k < z.x1 + 34; k += 34) {
      var sx = k - camX; if (sx < L - 30 || sx > R + 30) continue;
      var hh = h1(k * 1.37), yy = gyAtWorld(k + hh * 18, 0);
      if (hh < 0.45) { c.fillStyle = zp.wallDk; c.globalAlpha = 0.55; ell(c, sx + hh * 18, yy + 18 + hh * 26, 8 + hh * 9, 4.5 + hh * 2); c.fill(); c.globalAlpha = 1; }
      else if (hh < 0.75) { c.fillStyle = zp.wallHi; c.globalAlpha = 0.35; ell(c, sx, yy + 10 + hh * 14, 6 + hh * 5, 3); c.fill(); c.globalAlpha = 1; }
      else if (zp.snow) { c.fillStyle = 'rgba(255,255,255,0.8)'; ell(c, sx, yy + 3, 14, 4); c.fill(); }
    }
    /* 지층 띠 — 윤곽선을 따라 */
    c.strokeStyle = zp.strata; c.lineWidth = 3; c.globalAlpha = 0.7; c.lineCap = 'round';
    strokeContour(c, camX, L, R, 34, 16); strokeContour(c, camX, L, R, 62, 16); c.globalAlpha = 1;
    /* 가장자리 풀잎 */
    for (var pk = Math.floor(z.x0 / 90) * 90; pk < z.x1 + 90; pk += 90) {
      if (h1(pk * 0.7) < 0.5) continue;
      var wx2 = pk + h1(pk) * 30, sx2 = wx2 - camX, yg = gyAtWorld(wx2, 0);
      c.strokeStyle = zp.pine; c.lineWidth = 2.2; c.lineCap = 'round';
      c.beginPath(); c.moveTo(sx2 - 4, yg); c.lineTo(sx2 - 6, yg - 8); c.moveTo(sx2, yg); c.lineTo(sx2 + 1, yg - 10); c.moveTo(sx2 + 4, yg); c.lineTo(sx2 + 7, yg - 7); c.stroke();
    }
  }

  function drawCaveGround(c, z, zp, camX, gy, t) {
    var H = VIEW.H, BOT = H + 260, L = z.x0 - camX, R = z.x1 - camX;
    var fg = c.createLinearGradient(0, gy - 110, 0, H);
    fg.addColorStop(0, zp.floorTop); fg.addColorStop(0.17, zp.floorMid); fg.addColorStop(0.32, zp.rock); fg.addColorStop(1, zp.rockDk);
    c.fillStyle = fg; fillBelowContour(c, camX, L, R, 0, BOT);
    c.fillStyle = zp.floorEdge; fillContourBand(c, camX, L, R, 0, 2.8);
    /* 바닥판 이음매 + 리벳 */
    for (var k = Math.floor(z.x0 / 74) * 74; k < z.x1 + 74; k += 74) {
      var sx = k - camX, yy = gyAtWorld(k, 0);
      c.fillStyle = 'rgba(0,0,0,0.38)'; c.fillRect(sx - 1.4, yy + 2, 2.8, 16);
      c.fillStyle = zp.floorEdge; c.globalAlpha = 0.65;
      c.beginPath(); c.arc(sx + 14, yy + 9, 1.9, 0, TAU); c.arc(sx + 56, gyAtWorld(k + 42, 0) + 9, 1.9, 0, TAU); c.fill(); c.globalAlpha = 1;
    }
    /* 해저드 띠 */
    for (var hk = Math.floor(z.x0 / 300) * 300; hk < z.x1 + 300; hk += 300) {
      var hsx = hk - camX; if (hsx < L - 90 || hsx > R) continue;
      zoneHazard(c, hsx, gyAtWorld(hk, 19), 86, 8, zp, false);
    }
    /* 암반 결 + 광물 가닥 발광 */
    for (var rk = Math.floor(z.x0 / 150) * 150; rk < z.x1 + 150; rk += 150) {
      var rwx = rk + h1(rk * 0.51) * 60, rx = rwx - camX, rh = h1(rk * 1.1);
      if (rx < L - 40 || rx > R + 40) continue;
      var ry = gyAtWorld(rwx, 0);
      c.strokeStyle = zp.mineralGlow; c.globalAlpha = 0.32 + 0.14 * Math.sin(t * 2.2 + rk * 0.07); c.lineWidth = 2.6; c.lineCap = 'round';
      c.beginPath(); c.moveTo(rx, ry + 24 + rh * 10); c.lineTo(rx + 16, ry + 36 + rh * 16); c.lineTo(rx + 4, ry + 50 + rh * 20); c.stroke();
      c.globalAlpha = 1;
    }
    /* 발광 광석 점 */
    for (var mk = Math.floor(z.x0 / 170) * 170; mk < z.x1 + 170; mk += 170) {
      var mwx = mk + h1(mk * 0.29) * 80, mx = mwx - camX; if (mx < L - 20 || mx > R + 20) continue;
      var my = gyAtWorld(mwx, 0) + 30 + h1(mk * 0.9) * 44;
      glow(c, mx, my, 18, zp.mineralGlow, 0.36 + 0.16 * Math.sin(t * 2.6 + mk));
      c.fillStyle = zp.mineral; ell(c, mx, my, 4.5, 3); c.fill();
    }
  }

  /* ═══════════════════════════════════════════════════════════════
     렌더링 — 레인저 · 탄 · HUD · 메뉴/결과 · 레이아웃
     ═══════════════════════════════════════════════════════════════ */
  function drawRanger(c, x, feetY, o) {
    var t = o.t, s = o.s || 1;
    c.save();
    c.translate(x, feetY);
    c.scale(o.facing * s, s);
    if (o.state === 'roll') {
      c.save();
      c.translate(0, -19);
      c.rotate(-o.spin || 0);
      c.fillStyle = '#1d3058'; c.beginPath(); c.arc(0, 0, 19, 0, TAU); c.fill();
      c.fillStyle = '#2e4a7a'; c.beginPath(); c.arc(-3, -4, 13, 0, TAU); c.fill();
      c.strokeStyle = '#263e68'; c.lineWidth = 7; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-9, 4); c.quadraticCurveTo(-2, 14, 8, 8); c.stroke();
      c.beginPath(); c.moveTo(2, -10); c.quadraticCurveTo(12, -4, 9, 6); c.stroke();
      c.fillStyle = '#f2c79a'; c.beginPath(); c.arc(-7, -6, 7.5, 0, TAU); c.fill();
      c.fillStyle = '#ff3b4a'; c.beginPath(); c.arc(-7, -7, 8, Math.PI * 0.9, Math.PI * 2.1); c.fill();
      c.strokeStyle = '#ff3b4a'; c.lineWidth = 4.5; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-13, -8); c.quadraticCurveTo(-24, -12 + Math.sin(t * 20) * 4, -30, -4 + Math.sin(t * 24) * 5); c.stroke();
      c.restore();
      c.restore(); return;
    }
    var crouch = o.state === 'crouch';
    var air = o.state === 'jump' || o.state === 'fall';
    var run = o.state === 'run';
    var ph = o.phase || 0;
    var hipY = crouch ? -20 : -28;
    var bob = crouch ? 0 : (run ? Math.abs(Math.sin(ph)) * 2.2 : Math.sin(t * 2.6) * 0.9);
    var shY = (crouch ? -33 : -46) - bob;
    var headY = (crouch ? -42 : -56) - bob;
    var headX = 2;
    var lean = run ? 0.1 : (air ? 0.05 : 0);

    /* 다리 */
    function leg(sign) {
      var fx2, fy2, kx, ky;
      if (air) {
        fx2 = sign > 0 ? 11 : -10; fy2 = sign > 0 ? -10 : -4; kx = sign > 0 ? 15 : -3; ky = sign > 0 ? -20 : -16;
      } else if (crouch) {
        fx2 = sign * 12; fy2 = 0; kx = sign * 12 + 10; ky = -13;
      } else if (run) {
        var a = Math.sin(ph + (sign > 0 ? 0 : Math.PI));
        fx2 = a * 17; fy2 = -Math.max(0, Math.cos(ph + (sign > 0 ? 0 : Math.PI))) * 11;
        kx = fx2 * 0.5 + 8; ky = (hipY + fy2) * 0.5 - 2;
      } else {
        fx2 = sign * 6; fy2 = 0; kx = sign * 6 + 4; ky = -15;
      }
      c.strokeStyle = sign > 0 ? '#27406e' : '#1a2a4e'; c.lineWidth = 7; c.lineCap = 'round';
      c.beginPath(); c.moveTo(sign * 3, hipY); c.quadraticCurveTo(kx, ky, fx2, fy2 - 2); c.stroke();
      c.fillStyle = sign > 0 ? '#2c3240' : '#20242e';
      c.save(); c.translate(fx2 + 3, fy2 - 2.5); c.rotate(air ? -0.3 : 0); rr(c, -6, -3.5, 13, 7, 3.5); c.fill(); c.restore();
    }
    leg(-1);

    /* 백팩 */
    c.fillStyle = '#27402f'; rr(c, -15, shY + 5, 10, 19, 4); c.fill();
    c.fillStyle = '#3a5c42'; rr(c, -13, shY + 7, 6, 6, 2); c.fill();

    /* 몸통 — 매끈한 베지어 실루엣 */
    c.fillStyle = '#1d3058';
    c.beginPath();
    c.moveTo(-7, hipY + 6);
    c.quadraticCurveTo(-10, hipY - 8, -8 + lean * 8, shY + 3);
    c.quadraticCurveTo(-4 + lean * 10, shY - 4, 2 + lean * 12, shY - 3.5);
    c.quadraticCurveTo(9 + lean * 10, shY - 2, 9 + lean * 6, shY + 10);
    c.quadraticCurveTo(9, hipY - 4, 7, hipY + 6);
    c.closePath(); c.fill();
    /* 하이라이트 */
    c.fillStyle = 'rgba(100,155,235,.32)';
    c.beginPath(); c.ellipse(-2 + lean * 8, shY + 7, 4.2, 9, -0.18, 0, TAU); c.fill();
    /* 전술 조끼 */
    c.fillStyle = '#27878a'; rr(c, -4 + lean * 6, shY + 6, 12, 15, 4.5); c.fill();
    c.fillStyle = '#4cc4c0'; rr(c, -1 + lean * 6, shY + 8, 4, 10, 2); c.fill();
    c.fillStyle = '#1b5a5c'; rr(c, 2 + lean * 6, shY + 15, 5, 5, 2); c.fill();
    /* 벨트 */
    c.fillStyle = '#141c30'; rr(c, -7, hipY + 1, 15, 5, 2.5); c.fill();
    c.fillStyle = '#ffd45a'; rr(c, 1, hipY + 1.5, 4.5, 4, 1.5); c.fill();

    /* 붉은 헤어밴드/스카프 꼬리 (바람에 휘날림) */
    var wv = (run ? 1.25 : air ? 1.5 : 1) ;
    var lift = (run || air) ? -8 : 0;
    c.strokeStyle = '#ff3b4a'; c.lineWidth = 5.2; c.lineCap = 'round';
    c.beginPath(); c.moveTo(headX - 5, headY - 1);
    c.bezierCurveTo(headX - 16, headY - 9 * wv + lift + Math.sin(t * 11) * 5, headX - 28, headY - 1 * wv + lift + Math.sin(t * 13) * 7, headX - 40 * (run ? 1.15 : 1), headY + 4 + lift + Math.sin(t * 9 + 1) * 8);
    c.stroke();
    c.lineWidth = 3.2; c.strokeStyle = '#ff6672';
    c.beginPath(); c.moveTo(headX - 5, headY + 1);
    c.bezierCurveTo(headX - 15, headY + 4 + lift + Math.sin(t * 12 + 2) * 5, headX - 26, headY + 10 + lift + Math.sin(t * 14 + 1) * 6, headX - 34, headY + 13 + lift + Math.sin(t * 10 + 2) * 7);
    c.stroke();

    /* 머리 */
    c.fillStyle = '#f2c79a'; c.beginPath(); c.arc(headX, headY, 9.6, 0, TAU); c.fill();
    c.fillStyle = 'rgba(175,105,65,.22)'; c.beginPath(); c.arc(headX + 2.5, headY + 3, 6.6, 0, TAU); c.fill();
    c.fillStyle = '#232838';
    c.beginPath(); c.arc(headX - 1, headY - 2, 9.9, Math.PI * 0.84, Math.PI * 2.06);
    c.quadraticCurveTo(headX - 9, headY + 1, headX - 7, headY + 5); c.closePath(); c.fill();
    c.strokeStyle = '#ff3b4a'; c.lineWidth = 3.6;
    c.beginPath(); c.arc(headX + 0.5, headY - 2.6, 9.3, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
    c.fillStyle = '#1b2233'; c.beginPath(); c.ellipse(headX + 4.4, headY - 0.6, 1.5, 2.1, 0, 0, TAU); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(headX + 5, headY - 1.3, 0.65, 0, TAU); c.fill();
    c.fillStyle = '#e0b184'; c.beginPath(); c.arc(headX - 3.5, headY + 1.5, 2.2, 0, TAU); c.fill();

    /* 팔과 총 (공중 ↓ 사격: 곧장 아래 / 대각선 아래로) */
    /* sr8: 'ddown'(←/→+↓) 은 정확히 45°(Math.PI/4)로 총을 내려 잡는다
       sr9: ddown 자세는 총을 어깨·가슴 높이로 올려 든다 — 손 (17, −54) · 총끝 (33.97, −37.03) → 평지에서도 총구가 가슴 높이에서 45° 아래로 뻗는다 */
    var aimA = o.aim === 'up' ? -Math.PI / 2 : (o.aim === 'diag' ? -0.72 : (o.aim === 'down' ? Math.PI / 2 : (o.aim === 'ddown' ? Math.PI / 4 : -0.05)));
    var shx = 3 + lean * 8, shy = shY + 4;
    var rec = (o.recoil || 0) * 2.5;
    var handX = shx + Math.cos(aimA) * (13 - rec), handY = shy + Math.sin(aimA) * (13 - rec);
    if (o.aim === 'down') { handX += 6; handY += 2; }
    else if (o.aim === 'ddown') {
      /* sr9: 어깨 위로 총을 올려 든 45° 하향 자세 — 반동은 45° 축 뒤로 밀린다 */
      handX = shx + 14 - rec * Math.SQRT1_2;
      handY = shY - 8 - rec * Math.SQRT1_2;
    }
    c.strokeStyle = '#263d6a'; c.lineWidth = 6.5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(shx - 2, shy);
    /* sr9: ddown 은 팔꿈치를 앞·아래로 굽혀 어깨 위로 들린 손까지 팔을 뻗는다 */
    if (o.aim === 'ddown') c.quadraticCurveTo(shx + 12, shy + 6, handX, handY);
    else c.quadraticCurveTo(shx + 5, shy + 3, handX, handY);
    c.stroke();
    c.save(); c.translate(handX, handY); c.rotate(aimA);
    var wi = o.weapon || 0;
    c.fillStyle = '#161c28';
    if (wi === 1) { rr(c, -6, -4.5, 34, 9, 4); c.fill(); c.fillStyle = '#2a3444'; rr(c, 6, -8, 12, 5, 2); c.fill(); c.fillStyle = '#7df3ff'; rr(c, 22, -3, 10, 6, 3); c.fill(); }
    else if (wi === 2) { rr(c, -6, -5, 30, 10, 4); c.fill(); c.fillStyle = '#ffb44d'; rr(c, 20, -6, 8, 12, 3); c.fill(); c.fillStyle = '#2a3444'; rr(c, 2, -9, 12, 5, 2); c.fill(); }
    else if (wi === 3) { rr(c, -6, -5, 32, 10, 5); c.fill(); c.fillStyle = '#ff6cf0'; rr(c, 12, -3.5, 18, 7, 3.5); c.fill(); c.fillStyle = '#ffd0ff'; rr(c, 16, -1.5, 10, 3, 1.5); c.fill(); }
    else { rr(c, -6, -4, 30, 8, 3.5); c.fill(); c.fillStyle = '#ffd45a'; rr(c, 18, -3, 8, 6, 2.5); c.fill(); c.fillStyle = '#2a3444'; rr(c, 2, -8, 10, 5, 2); c.fill(); }
    c.restore();
    c.fillStyle = '#f2c79a'; c.beginPath(); c.arc(handX, handY, 3.6, 0, TAU); c.fill();

    /* 앞쪽 다리 */
    leg(1);
    c.restore();
  }

  function drawFreed(c, fr, t) {
    var x = fr.x, y = fr.y;
    var ph = t * 16;
    c.save(); c.translate(x, y); c.scale(1, 1);
    c.fillStyle = 'rgba(0,0,0,.2)'; ell(c, 0, 0, 14, 4); c.fill();
    c.strokeStyle = '#5a4a36'; c.lineWidth = 5.5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, -18); c.lineTo(Math.sin(ph) * 9, 0); c.moveTo(0, -18); c.lineTo(-Math.sin(ph) * 9, 0); c.stroke();
    c.fillStyle = '#e8c88a'; rr(c, -8, -36, 16, 20, 6); c.fill();
    c.fillStyle = '#ffd45a'; c.beginPath(); c.arc(0, -44, 7.5, 0, TAU); c.fill();
    c.strokeStyle = '#e8c88a'; c.lineWidth = 4.5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-5, -32); c.lineTo(-12, -46 + Math.sin(ph) * 3); c.moveTo(5, -32); c.lineTo(12, -46 - Math.sin(ph) * 3); c.stroke();
    c.restore();
  }

  /* ── 근접 칼 베기 궤적: 밝은 흰-시안-실버 초승달 참격 (어두운 외곽선) ── */
  function drawSlash(c, s, t) {
    var k = clamp(s.t / s.life, 0, 1);
    var alpha = 1 - k * k;
    c.save();
    c.translate(s.x + s.dir * 8, s.y - 34);
    c.scale(s.dir, 1);
    var grow = 0.84 + 0.3 * Math.sqrt(k);
    c.scale(grow, grow);
    c.globalAlpha = alpha;
    c.rotate(-0.3 + k * 0.46);
    c.lineJoin = 'round';
    /* 초승달 궤적 */
    c.beginPath();
    c.arc(0, 0, 54, -1.25, 0.85, false);
    c.arc(-6, -6, 40, 0.72, -1.1, true);
    c.closePath();
    c.strokeStyle = '#081522'; c.lineWidth = 9; c.stroke();
    c.fillStyle = '#bff4ff'; c.fill();
    c.strokeStyle = '#4fd8ff'; c.lineWidth = 4; c.stroke();
    /* 밝은 흰 심 */
    c.beginPath();
    c.arc(0, 0, 50, -1.02, 0.6, false);
    c.arc(-4, -5, 40, 0.5, -0.86, true);
    c.closePath();
    c.fillStyle = '#ffffff'; c.fill();
    c.restore();
  }

  function drawBullets(c, cx, t) {
    /* 참고: ctx는 translate(-camX) 상태 → 그리기 좌표는 월드(b.x), 화면 밖 컬링만 camX 기준 */
    for (var i = 0; i < G.bullets.length; i++) {
      var b = G.bullets[i], bx = b.x, by = b.y, sx = bx - cx;
      if (sx < -90 || sx > W + 90) continue;
      var ang = Math.atan2(b.vy, b.vx), ca = Math.cos(ang), sa = Math.sin(ang);
      var wi = b.wi;
      var w = (b.bh || 5) + 4;
      var len = wi === 3 ? 52 : (wi === 2 ? 28 : 38);
      var outer = wi === 3 ? '#ff6cf0' : (wi === 1 ? '#19c8ff' : (wi === 2 ? '#ff4a12' : '#ff8a1f'));
      var inner = wi === 3 ? '#ffe0ff' : (wi === 1 ? '#d8fbff' : '#ffe947');
      var halo = wi === 3 ? 'rgba(255,108,240,.6)' : (wi === 1 ? 'rgba(80,215,255,.55)' : (wi === 2 ? 'rgba(255,140,40,.55)' : 'rgba(255,200,80,.55)'));
      var tx = bx - ca * len, ty = by - sa * len;
      glow(c, bx - ca * len * 0.35, by - sa * len * 0.35, len * 0.7 + w * 2, halo, 0.55);
      c.lineCap = 'round';
      /* 두꺼운 어두운 외곽선 — 밝은 하늘·구름·초원 위에서도 또렷하게 */
      c.strokeStyle = '#1b0b04'; c.lineWidth = w + 7;
      c.beginPath(); c.moveTo(bx, by); c.lineTo(tx, ty); c.stroke();
      /* 진한 주황-빨강 몸통 */
      c.strokeStyle = outer; c.lineWidth = w + 2.5;
      c.beginPath(); c.moveTo(bx, by); c.lineTo(tx + ca * 3, ty + sa * 3); c.stroke();
      /* 노란-금색 심 */
      c.strokeStyle = inner; c.lineWidth = w * 0.55;
      c.beginPath(); c.moveTo(bx - ca * 2, by - sa * 2); c.lineTo(tx + ca * len * 0.42, ty + sa * len * 0.42); c.stroke();
      /* 탄두: 어두운 테두리 + 몸통색 + 금색 + 흰색 핫스팟 */
      c.fillStyle = '#1b0b04'; c.beginPath(); c.arc(bx, by, w * 0.72 + 2.4, 0, TAU); c.fill();
      c.fillStyle = outer; c.beginPath(); c.arc(bx, by, w * 0.72, 0, TAU); c.fill();
      c.fillStyle = inner; c.beginPath(); c.arc(bx, by, w * 0.48, 0, TAU); c.fill();
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(bx - ca * 1.2, by - sa * 1.2, w * 0.24, 0, TAU); c.fill();
    }
  }

  function drawEBullets(c, cx, t) {
    for (var i = 0; i < G.ebullets.length; i++) {
      var o = G.ebullets[i], x = o.x, y = o.y;
      if (x - cx < -80 || x - cx > W + 80) continue;
      if (o.type === 'rocket' || o.type === 'missile') {
        var ang = Math.atan2(o.vy, o.vx);
        glow(c, x, y, 22, o.type === 'missile' ? 'rgba(125,243,255,.8)' : 'rgba(255,140,60,.8)', 0.75);
        c.save(); c.translate(x, y); c.rotate(ang);
        c.fillStyle = o.type === 'missile' ? '#d8fbff' : '#ffe2c0'; rr(c, -13, -5, 22, 10, 5); c.fill();
        c.fillStyle = o.col; c.beginPath(); c.moveTo(9, -5); c.lineTo(19, 0); c.lineTo(9, 5); c.closePath(); c.fill();
        c.fillStyle = '#ffb04a'; c.beginPath(); c.moveTo(-13, -4); c.lineTo(-21 - (o.spin * 8 % 6), 0); c.lineTo(-13, 4); c.closePath(); c.fill();
        c.restore();
      } else if (o.type === 'shell') {
        glow(c, x, y, 20, 'rgba(255,150,60,.7)', 0.7);
        c.fillStyle = '#3a3038'; ell(c, x, y, o.r + 1, o.r + 3); c.fill();
        c.fillStyle = '#ffb24d'; ell(c, x - 2, y - 2, o.r * 0.5, o.r * 0.6); c.fill();
        c.strokeStyle = '#ffe0a0'; c.lineWidth = 2; ell(c, x, y, o.r + 1, o.r + 3); c.stroke();
      } else if (o.type === 'bomb') {
        glow(c, x, y, 20, 'rgba(255,140,60,.6)', 0.7);
        c.fillStyle = '#2a2e3a'; ell(c, x, y, o.r, o.r + 2); c.fill();
        c.fillStyle = '#ffb04a'; c.beginPath(); c.arc(x, y - o.r - 4, 3.4, 0, TAU); c.fill();
        c.strokeStyle = '#ffd27a'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(x, y - o.r - 4); c.lineTo(x + 5, y - o.r - 11); c.stroke();
        c.fillStyle = '#5a4048'; c.beginPath(); c.moveTo(x - 4, y - o.r + 1); c.lineTo(x + 4, y - o.r + 1); c.lineTo(x, y - o.r - 4); c.closePath(); c.fill();
      } else if (o.type === 'mine') {
        var bl = 0.5 + 0.5 * Math.sin(t * 9 + i);
        glow(c, x, y + 6, 22, 'rgba(255,90,60,.6)', 0.5 + 0.4 * bl);
        c.fillStyle = '#1c2028'; c.beginPath(); c.arc(x, y + 8, 13, Math.PI, TAU); c.closePath(); c.fill();
        c.fillStyle = '#3a404c'; c.beginPath(); c.arc(x, y + 8, 9, Math.PI, TAU); c.closePath(); c.fill();
        c.fillStyle = bl > 0.5 ? '#ffd0a0' : '#ff4a2a'; c.beginPath(); c.arc(x, y - 3, 3.2, 0, TAU); c.fill();
      } else {
        var col = o.col || '#ff5a4d';
        glow(c, x, y, o.r * 2.4, col, 0.7);
        c.fillStyle = '#fff2e0'; c.beginPath(); c.arc(x, y, o.r * 0.62, 0, TAU); c.fill();
        c.fillStyle = col; c.beginPath(); c.arc(x, y, o.r, 0, TAU); c.fill();
        c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(x - o.r * 0.28, y - o.r * 0.3, o.r * 0.34, 0, TAU); c.fill();
      }
    }
  }

  function drawWeather(c, pal, t, st) {
    var w = st ? st.weather : 'clear', i, H = VIEW.H;
    if (w === 'rain') {
      c.save(); c.strokeStyle = 'rgba(200,230,255,.55)'; c.lineWidth = 2; c.lineCap = 'round';
      for (i = 0; i < 110; i++) {
        var rx = (h1(i * 1.3) * (W + 200) - t * 360 * (0.8 + h1(i) * 0.4)) % (W + 200); if (rx < 0) rx += W + 200;
        var ry = ((h1(i * 2.1) * (H + 100) + t * 1250 * (0.8 + h1(i + 2) * 0.4)) % (H + 100)) - 50;
        c.globalAlpha = 0.35 + h1(i + 5) * 0.4;
        c.beginPath(); c.moveTo(rx, ry); c.lineTo(rx - 9, ry + 26); c.stroke();
      }
      c.restore();
    } else if (w === 'sand') {
      c.save();
      for (i = 0; i < 46; i++) {
        var sx = ((h1(i * 1.9) * (W + 300) - t * (260 + h1(i) * 260)) % (W + 300) + (W + 300)) % (W + 300) - 150;
        var sy = h1(i * 3.3) * H * 0.9 + Math.sin(t * 2 + i) * 12;
        c.strokeStyle = 'rgba(255,225,160,' + (0.16 + h1(i + 1) * 0.25) + ')'; c.lineWidth = 2 + h1(i) * 3; c.lineCap = 'round';
        c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + 70 + h1(i) * 80, sy + 6); c.stroke();
      }
      c.fillStyle = 'rgba(235,180,100,.16)'; c.fillRect(0, 0, W, H);
      c.restore();
    } else if (w === 'snow') {
      c.save();
      for (i = 0; i < 120; i++) {
        var nx = (h1(i * 1.7) * (W + 80) + Math.sin(t * 1.2 + i) * 30 - t * 60) % (W + 80); if (nx < 0) nx += W + 80;
        var ny = ((h1(i * 2.9) * (H + 40) + t * (90 + h1(i) * 90)) % (H + 40)) - 20;
        c.fillStyle = 'rgba(255,255,255,' + (0.5 + h1(i + 4) * 0.45) + ')';
        c.beginPath(); c.arc(nx, ny, 1.6 + h1(i + 7) * 2.4, 0, TAU); c.fill();
      }
      c.restore();
    } else if (w === 'embers') {
      c.save(); c.globalCompositeOperation = 'lighter';
      for (i = 0; i < 60; i++) {
        var ex = (h1(i * 2.3) * W + Math.sin(t * 1.4 + i) * 34) % W;
        var ey = H - ((h1(i * 1.1) * H + t * (60 + h1(i) * 120)) % (H + 60));
        var ea = 0.35 + 0.5 * Math.abs(Math.sin(t * 3 + i));
        c.fillStyle = i % 3 === 0 ? 'rgba(255,200,90,' + ea + ')' : 'rgba(255,120,50,' + ea + ')';
        c.beginPath(); c.arc(ex, ey, 1.6 + h1(i + 2) * 2.6, 0, TAU); c.fill();
      }
      c.restore();
    } else if (w === 'storm') {
      c.save();
      var ls = Math.pow(Math.max(0, Math.sin(t * 0.9 + Math.sin(t * 2.3) * 2)), 30);
      if (ls > 0.05) { c.fillStyle = 'rgba(230,240,255,' + (ls * 0.55) + ')'; c.fillRect(0, 0, W, H); }
      c.strokeStyle = 'rgba(200,230,255,.45)'; c.lineWidth = 2;
      for (i = 0; i < 60; i++) {
        var rx2 = (h1(i) * (W + 200) - t * 420) % (W + 200); if (rx2 < 0) rx2 += W + 200;
        var ry2 = ((h1(i * 1.9) * (H + 80) + t * 1300) % (H + 80)) - 40;
        c.globalAlpha = 0.3 + h1(i + 3) * 0.35;
        c.beginPath(); c.moveTo(rx2, ry2); c.lineTo(rx2 - 10, ry2 + 24); c.stroke();
      }
      c.restore();
    } else if (w === 'fireflies') {
      c.save(); c.globalCompositeOperation = 'lighter';
      for (i = 0; i < 26; i++) {
        var fx = (h1(i * 1.9) * W + Math.sin(t * 0.6 + i * 1.7) * 60 + W) % W;
        var fy = H * (0.35 + h1(i * 2.7) * 0.55) + Math.cos(t * 0.8 + i) * 24;
        var fa = 0.3 + 0.6 * Math.abs(Math.sin(t * 1.6 + i * 1.3));
        glow(c, fx, fy, 12, 'rgba(210,255,120,.8)', fa * 0.8);
        c.fillStyle = 'rgba(240,255,170,' + fa + ')'; c.beginPath(); c.arc(fx, fy, 2.4, 0, TAU); c.fill();
      }
      c.restore();
    }
  }

  /* ── HUD (캔버스): 상단 슬림 스트립 + 하단 중앙 보스바 ── */
  function drawHud(c) {
    var p = G.player; if (!p) return;
    var H = VIEW.H, t = G.t;
    var cwCss = (canvas && canvas.clientWidth) ? canvas.clientWidth : 1000;
    var chCss = (canvas && canvas.clientHeight) ? canvas.clientHeight : 562;
    var compact = cwCss < 600;
    var hk = compact ? clamp(W / 470, 1.6, 3.0) : Math.max(chCss / 720, 0.80) * W / cwCss;
    var VW = W / hk, VH = H / hk;
    var narrow = VW < 910;
    c.save();
    c.scale(hk, hk);
    c.textBaseline = 'middle';
    var ratio = clamp(p.hp / p.maxHp, 0, 1);
    var w = WEAPONS[p.weapon];
    var rc = p.rollCd > 0 ? 1 - p.rollCd / ROLL_CD : 1;
    var ammoTxt = isFinite(w.maxAmmo) ? String(p.ammo[p.weapon]) : '∞';
    if (narrow) {
      /* 한 줄 스트립 (모바일 · 좁은 캔버스) */
      var x0 = 8, y0 = 7, h0 = 34, w0 = VW - 16, cy0 = y0 + h0 / 2;
      c.fillStyle = 'rgba(8,12,24,.68)'; rr(c, x0, y0, w0, h0, 10); c.fill();
      c.strokeStyle = 'rgba(255,205,150,.35)'; c.lineWidth = 1.5; rr(c, x0, y0, w0, h0, 10); c.stroke();
      var hx0 = x0 + 7, bw0 = Math.max(64, Math.min(150, w0 * 0.2));
      c.fillStyle = '#ff5a6a'; rr(c, hx0, cy0 - 5.5, 11, 11, 3); c.fill();
      c.fillStyle = '#fff'; c.fillRect(hx0 + 4.5, cy0 - 3, 2, 6); c.fillRect(hx0 + 2.5, cy0 - 1, 6, 2);
      c.fillStyle = 'rgba(255,255,255,.16)'; rr(c, hx0 + 15, cy0 - 5, bw0, 10, 5); c.fill();
      var hpCol0 = ratio > 0.5 ? '#4de07a' : ratio > 0.25 ? '#ffc83d' : '#ff5a5a';
      c.fillStyle = hpCol0; rr(c, hx0 + 15, cy0 - 5, Math.max(2, bw0 * ratio), 10, 5); c.fill();
      var tx0 = hx0 + 15 + bw0 + 5;
      c.textAlign = 'left'; c.font = '900 11px system-ui, sans-serif'; c.fillStyle = '#fff';
      c.fillText(Math.ceil(p.hp) + '/' + p.maxHp, tx0, cy0);
      tx0 += (compact ? 50 : 56);
      c.fillStyle = w.color; rr(c, tx0, cy0 - 7, 14, 14, 3.5); c.fill();
      c.fillStyle = '#10141f'; c.font = '900 10px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(w.key, tx0 + 7, cy0 + 0.5);
      c.textAlign = 'left'; c.fillStyle = '#fff'; c.font = '900 11px system-ui, sans-serif'; c.fillText(w.name, tx0 + 18, cy0);
      c.fillStyle = w.color; c.fillText(ammoTxt, tx0 + (compact ? 72 : 80), cy0);
      tx0 += (compact ? 96 : 110);
      c.fillStyle = '#ffd45a'; c.beginPath(); c.arc(tx0 + 5, cy0 + 1, 3.6, 0, TAU); c.fill();
      c.fillStyle = '#fff'; c.fillText('×' + p.grenades, tx0 + 11, cy0);
      c.textAlign = 'right'; c.font = '900 12px system-ui, sans-serif'; c.fillStyle = '#ffe27a';
      c.fillText('STAGE ' + G.stageN + '/15', x0 + w0 - 10, cy0);
    } else {
      /* 데스크톱: 좌·우 분리 슬림 스트립 */
      var ya = 8, ha = 40, cy = ya + ha / 2;
      var lx = 12, lw = 560;
      c.fillStyle = 'rgba(8,12,24,.62)'; rr(c, lx, ya, lw, ha, 12); c.fill();
      c.strokeStyle = 'rgba(255,205,150,.38)'; c.lineWidth = 1.5; rr(c, lx, ya, lw, ha, 12); c.stroke();
      /* HP */
      var icx = lx + 23;
      c.fillStyle = '#ff5a6a'; rr(c, icx - 8, cy - 8, 16, 16, 4); c.fill();
      c.fillStyle = '#fff'; c.fillRect(icx - 2, cy - 5, 4, 10); c.fillRect(icx - 5, cy - 2, 10, 4);
      var barX = lx + 40, barW = 164, barY = cy - 7;
      c.fillStyle = 'rgba(255,255,255,.16)'; rr(c, barX, barY, barW, 14, 7); c.fill();
      var hpCol = ratio > 0.5 ? '#4de07a' : ratio > 0.25 ? '#ffc83d' : '#ff5a5a';
      c.fillStyle = hpCol; rr(c, barX, barY, Math.max(4, barW * ratio), 14, 7); c.fill();
      c.fillStyle = 'rgba(255,255,255,.28)'; rr(c, barX + 2, barY + 2, Math.max(2, barW * ratio - 4), 4, 2); c.fill();
      c.font = '900 13px system-ui, sans-serif'; c.textAlign = 'left'; c.fillStyle = '#fff';
      c.fillText('HP ' + Math.ceil(p.hp) + '/' + p.maxHp, lx + 222, cy);
      c.fillStyle = 'rgba(255,205,150,.3)'; c.fillRect(lx + 308, ya + 9, 1.5, ha - 18);
      /* 무기 · 수류탄 · 구르기 */
      var cur = lx + 320;
      c.fillStyle = w.color; rr(c, cur, cy - 10, 20, 20, 5); c.fill();
      c.fillStyle = '#10141f'; c.font = '900 13px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(w.key, cur + 10, cy + 0.5);
      cur += 26;
      c.textAlign = 'left'; c.fillStyle = '#fff'; c.font = '900 13.5px system-ui, sans-serif'; c.fillText(w.name, cur, cy);
      cur += c.measureText(w.name).width + 8;
      c.fillStyle = w.color; c.fillText(ammoTxt, cur, cy);
      cur += c.measureText(ammoTxt).width + 16;
      c.fillStyle = '#3e5a3a'; ell(c, cur, cy + 1, 7.5, 9); c.fill(); c.fillStyle = '#ffd45a'; rr(c, cur - 3.5, cy - 9, 7, 4, 2); c.fill();
      c.fillStyle = '#fff'; c.fillText('×' + p.grenades, cur + 11, cy);
      cur += 42;
      c.fillStyle = 'rgba(255,255,255,.16)'; rr(c, cur, cy - 3, 30, 6, 3); c.fill();
      c.fillStyle = rc >= 1 ? '#8dffc0' : '#ff9a6a'; rr(c, cur, cy - 3, Math.max(2, 30 * rc), 6, 3); c.fill();
      c.font = '800 8.5px system-ui, sans-serif'; c.fillStyle = '#cfe0ff'; c.fillText('ROLL', cur + 30, cy + 1);
      /* 우측: 스테이지 */
      var rw = 310, rx = VW - 12 - rw;
      c.fillStyle = 'rgba(8,12,24,.62)'; rr(c, rx, ya, rw, ha, 12); c.fill();
      c.strokeStyle = 'rgba(255,205,150,.38)'; c.lineWidth = 1.5; rr(c, rx, ya, rw, ha, 12); c.stroke();
      c.textAlign = 'left'; c.font = '900 14px system-ui, sans-serif'; c.fillStyle = '#ffe27a';
      c.fillText('STAGE ' + G.stageN + ' / 15', rx + 12, cy);
      c.font = '800 12.5px system-ui, sans-serif'; c.fillStyle = '#f0e6d2';
      c.fillText(G.stageName + ' · ' + DIFFS[G.diff].name, rx + 118, cy);
    }

    /* ── 하단 중앙: 얇은 보스 HP 바 ── */
    var b = G.boss;
    if (b && (b.state === 'active' || b.state === 'warn')) {
      var bw = narrow ? VW - 24 : Math.min(760, VW - 40);
      var bh = narrow ? 21 : 24;
      var bx = (VW - bw) / 2, by = VH - 10 - bh;
      c.fillStyle = 'rgba(12,8,14,.82)'; rr(c, bx, by, bw, bh, bh / 2); c.fill();
      var br = clamp(b.hp / b.maxHp, 0, 1);
      c.save(); rr(c, bx, by, bw, bh, bh / 2); c.clip();
      var bg = c.createLinearGradient(bx, 0, bx + bw, 0); bg.addColorStop(0, '#ff4a3a'); bg.addColorStop(1, '#ffb03d');
      c.fillStyle = bg; c.fillRect(bx, by, bw * br, bh);
      c.fillStyle = 'rgba(255,255,255,.24)'; c.fillRect(bx, by + 2, bw * br, bh * 0.3);
      /* sr8: 보스 피격 순간 HP 바가 하얗게 번쩍 (맞고 있다는 신호) */
      var hpP = clamp(b.hpPulse || 0, 0, 1);
      if (hpP > 0) {
        c.fillStyle = 'rgba(255,255,255,' + (0.42 * hpP).toFixed(3) + ')'; c.fillRect(bx, by, bw, bh);
        c.fillStyle = 'rgba(255,255,255,' + (0.82 * hpP).toFixed(3) + ')'; c.fillRect(bx, by, bw * br, bh);
      }
      /* 페이즈 경계선 */
      c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(bx + bw * 0.6, by, 2, bh); c.fillRect(bx + bw * 0.28, by, 2, bh);
      c.restore();
      c.strokeStyle = hpP > 0 ? 'rgba(255,255,255,' + (0.45 + 0.55 * hpP).toFixed(3) + ')' : 'rgba(255,170,110,.8)'; c.lineWidth = hpP > 0 ? 1.5 + 1.8 * hpP : 1.5; rr(c, bx, by, bw, bh, bh / 2); c.stroke();
      var bfs = narrow ? 12 : 14;
      c.font = '900 ' + bfs + 'px system-ui, sans-serif'; c.textAlign = 'left';
      var nm = '☠ ' + b.name + ' · PHASE ' + b.phase;
      c.lineWidth = 3.5; c.strokeStyle = 'rgba(16,8,6,.9)'; c.strokeText(nm, bx + 13, by + bh / 2 + 0.5);
      c.fillStyle = '#fff6e0'; c.fillText(nm, bx + 13, by + bh / 2 + 0.5);
      c.textAlign = 'right';
      var hpt = Math.ceil(b.hp) + ' / ' + b.maxHp;
      c.strokeText(hpt, bx + bw - 13, by + bh / 2 + 0.5);
      c.fillStyle = '#ffffff'; c.fillText(hpt, bx + bw - 13, by + bh / 2 + 0.5);
    }
    c.restore();
  }

  function bannerText(c, text, sub, col, subcol, big) {
    c.save();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '900 ' + (big || 62) + 'px system-ui, sans-serif';
    c.lineWidth = 10; c.strokeStyle = 'rgba(12,8,10,.82)'; c.strokeText(text, W / 2, VIEW.H * 0.3);
    c.fillStyle = col; c.fillText(text, W / 2, VIEW.H * 0.3);
    if (sub) {
      c.font = '900 24px system-ui, sans-serif';
      c.lineWidth = 6; c.strokeStyle = 'rgba(12,8,10,.82)'; c.strokeText(sub, W / 2, VIEW.H * 0.3 + (big || 62) * 0.72);
      c.fillStyle = subcol || '#fff'; c.fillText(sub, W / 2, VIEW.H * 0.3 + (big || 62) * 0.72);
    }
    c.restore();
  }

  function render() {
    if (!ctx) return;
    var H = VIEW.H, t = G.t;
    ctx.save();
    if (G.status === 'menu') {
      renderTitleScene(ctx);
      ctx.restore();
      return;
    }
    var sh = G.shake;
    if (sh > 0.4) ctx.translate(rand(-sh, sh) * 0.55, rand(-sh, sh) * 0.55);
    var camX = G.camX, camY = G.camY || 0, gy = G.groundY;
    var stg = G.stage ? G.stage.st : null;
    /* 하늘 바탕(세로 카메라 이동 시 빈틈 방지) */
    ctx.fillStyle = (G.pal && G.pal.skyTop) || '#8fd3ff'; ctx.fillRect(-20, -20, W + 40, H + 40);
    /* 배경(하늘·먼 산)은 화면 고정 — 기준 지면만 camY 만큼 보정 */
    drawBackdrop(ctx, G.pal, camX, gy - camY, t, stg);
    /* 월드(지형 구역 배경·지면·엔티티)는 세로 카메라 camY 를 따라 함께 움직인다 */
    ctx.save();
    ctx.translate(0, -camY);
    drawZoneBackdrop(ctx, G.pal, camX, gy, t, stg);
    drawGround(ctx, G.pal, camX, gy, t);
    drawZoneGround(ctx, G.pal, camX, gy, t, stg);

    ctx.save();
    ctx.translate(-camX, 0);
    var i;
    /* 발판 · 장애물 */
    for (i = 0; i < G.platforms.length; i++) {
      var pl = G.platforms[i];
      if (pl.x + pl.w < camX - 60 || pl.x > camX + W + 60) continue;
      drawPlatform(ctx, pl, G.pal);
    }
    for (i = 0; i < G.solids.length; i++) {
      var s = G.solids[i];
      if (s.x + s.w < camX - 60 || s.x > camX + W + 60) continue;
      drawSolid(ctx, s);
    }
    /* 상자 */
    for (i = 0; i < G.crates.length; i++) {
      var cr = G.crates[i]; if (cr.broken) continue;
      if (cr.x < camX - 70 || cr.x > camX + W + 70) continue;
      drawCrate(ctx, cr, t);
    }
    /* 픽업 */
    for (i = 0; i < G.pickups.length; i++) {
      var pk = G.pickups[i];
      if (pk.x < camX - 50 || pk.x > camX + W + 50) continue;
      drawPickup(ctx, pk, t);
    }
    /* 구출된 포로 */
    for (i = 0; i < G.freed.length; i++) drawFreed(ctx, G.freed[i], t);

    /* 보스 레이저 (뒤쪽) */
    var b = G.boss;
    if (b && b.laser) drawLaser(ctx, b);

    /* 적 */
    for (i = 0; i < G.enemies.length; i++) {
      var e = G.enemies[i];
      if (e.x < camX - 150 || e.x > camX + W + 150) continue;
      if (e.def.fly) {
        ctx.save(); ctx.globalAlpha = 0.16; ctx.fillStyle = '#000';
        ctx.beginPath(); ctx.ellipse(e.x, gy - 4, e.w * 0.36, 7, 0, 0, TAU); ctx.fill(); ctx.restore();
      }
      drawEnemy(ctx, e, e.x, t);
    }
    /* 보스 */
    if (b) {
      if (b.def.move !== 'ground') {
        ctx.save(); ctx.globalAlpha = 0.18; ctx.fillStyle = '#000';
        ctx.beginPath(); ctx.ellipse(b.x, gy - 6, b.w * 0.42, 10, 0, 0, TAU); ctx.fill(); ctx.restore();
      }
      drawBoss(ctx, b, b.x, t);
    }
    /* 수류탄 */
    for (i = 0; i < G.grenades.length; i++) {
      var g = G.grenades[i];
      if (g.x < camX - 40 || g.x > camX + W + 40) continue;
      ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(g.spin);
      ctx.fillStyle = '#3e5a3a'; ell(ctx, 0, 0, 8, 10); ctx.fill();
      ctx.strokeStyle = '#22331f'; ctx.lineWidth = 2; ell(ctx, 0, 0, 8, 10); ctx.stroke();
      ctx.fillStyle = '#ffd45a'; rr(ctx, -3.5, -14, 7, 6, 2); ctx.fill();
      ctx.restore();
      if (g.fuse < 0.4) glow(ctx, g.x, g.y, 18, 'rgba(255,120,60,.9)', 0.6 + 0.4 * Math.sin(t * 40));
    }
    /* 플레이어 */
    var p = G.player;
    if (p && G.status !== 'over') {
      var st = 'idle', spin = 0;
      if (p.rollT > 0) { st = 'roll'; spin = (1 - p.rollT / ROLL_T) * TAU * 1.6 * p.rollDir; }
      else if (!p.onGround) st = p.vy < 0 ? 'jump' : 'fall';
      else if (p.crouch) st = 'crouch';
      else if (Math.abs(p.vx) > 20) st = 'run';
      var blink = (p.invulnT > 0 && p.rollT <= 0) ? (0.45 + 0.55 * Math.abs(Math.sin(t * 34))) : 1;
      /* 그림자 */
      ctx.fillStyle = 'rgba(0,0,0,.24)'; ell(ctx, p.x, gy + 3, 20, 5); ctx.fill();
      ctx.save(); ctx.globalAlpha = blink;
      drawRanger(ctx, p.x, p.y, { facing: p.facing, state: st, t: t, phase: p.runT * 13, aim: p.aim, weapon: p.weapon, recoil: p.recoil, spin: spin, s: 1 });
      ctx.restore();
      /* 근접 칼 베기 궤적 (플레이어 앞에 밝게) */
      for (i = 0; i < G.slashes.length; i++) drawSlash(ctx, G.slashes[i], t);
      /* 총구 화염 */
      if (p.muzzleT > 0) {
        var ma = p.muzzleA; var mf = p.muzzleT / 0.07;
        var wcol = WEAPONS[p.weapon].color;
        glow(ctx, p.muzzleX + Math.cos(ma) * 8, p.muzzleY + Math.sin(ma) * 8, 46 * mf, WEAPONS[p.weapon].glow, 0.95);
        ctx.save(); ctx.translate(p.muzzleX, p.muzzleY); ctx.rotate(ma);
        ctx.lineJoin = 'round';
        ctx.fillStyle = '#1b0b04'; ctx.beginPath(); ctx.moveTo(-1, -8 * mf); ctx.lineTo(26 * mf, 0); ctx.lineTo(-1, 8 * mf); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fff8d0'; ctx.beginPath(); ctx.moveTo(0, -6 * mf); ctx.lineTo(21 * mf, 0); ctx.lineTo(0, 6 * mf); ctx.closePath(); ctx.fill();
        ctx.fillStyle = wcol; ctx.beginPath(); ctx.moveTo(3, -3.5 * mf); ctx.lineTo(13 * mf, 0); ctx.lineTo(3, 3.5 * mf); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(3, 0, 3.2 * mf, 0, TAU); ctx.fill();
        ctx.restore();
      }
    }
    /* 탄 — 월드 좌표 → 화면 좌표(camX) 기준으로 컬링해야 카메라가 넘어가도 보인다 */
    drawBullets(ctx, camX, t);
    drawEBullets(ctx, camX, t);
    /* 폭발 */
    for (i = 0; i < G.explosions.length; i++) {
      var ex = G.explosions[i], pr = ex.t / ex.life;
      var rr2 = ex.r;
      glow(ctx, ex.x, ex.y, rr2 * 1.5, 'rgba(255,180,70,.85)', (1 - pr) * 0.9);
      ctx.save(); ctx.globalAlpha = (1 - pr) * 0.95;
      var eg = ctx.createRadialGradient(ex.x, ex.y, rr2 * 0.1, ex.x, ex.y, rr2);
      eg.addColorStop(0, '#fffbe0'); eg.addColorStop(0.45, '#ffd45a'); eg.addColorStop(1, 'rgba(255,90,40,0)');
      ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(ex.x, ex.y, rr2, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,240,200,' + (1 - pr) + ')'; ctx.lineWidth = 3 + 4 * (1 - pr);
      ctx.beginPath(); ctx.arc(ex.x, ex.y, rr2 * (0.7 + 0.3 * pr), 0, TAU); ctx.stroke();
      ctx.restore();
    }
    /* 파티클 */
    for (i = 0; i < G.particles.length; i++) {
      var q = G.particles[i];
      if (q.type === 'flame') {
        ctx.save(); ctx.globalAlpha = clamp(q.life * 2, 0, 1) * 0.8;
        ctx.fillStyle = q.col; ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, TAU); ctx.fill(); ctx.restore();
      } else if (q.type === 'smoke') {
        ctx.save(); ctx.globalAlpha = clamp(q.life * 2.4, 0, 0.6); ctx.fillStyle = q.col; ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, TAU); ctx.fill(); ctx.restore();
      } else if (q.type === 'chip') {
        ctx.save(); ctx.globalAlpha = clamp(q.life * 2.5, 0, 1); ctx.fillStyle = q.col;
        ctx.translate(q.x, q.y); ctx.rotate(q.x * 0.1 + q.life * 10); rr(ctx, -q.r, -q.r * 0.6, q.r * 2, q.r * 1.2, 1.5); ctx.fill(); ctx.restore();
      } else if (q.type === 'flash') {
        var fla = clamp(q.life / 0.15, 0, 1);
        glow(ctx, q.x, q.y, q.r * 2.4, q.col, fla * 0.95);
        ctx.save(); ctx.globalAlpha = fla; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(q.x, q.y, q.r * 0.5, 0, TAU); ctx.fill(); ctx.restore();
      } else if (q.type === 'ring') {
        /* 막힌 탄이 톡 튀는 충격 링 (sr7) */
        ctx.save(); ctx.globalAlpha = clamp(q.life / (q.max || 0.2), 0, 1) * 0.95;
        ctx.strokeStyle = q.col; ctx.lineWidth = q.lw || 2.6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, TAU); ctx.stroke(); ctx.restore();
      } else if (q.type === 'shard') {
        ctx.save(); ctx.globalAlpha = clamp(q.life * 2.4, 0, 1);
        ctx.translate(q.x, q.y); ctx.rotate(q.rot || 0);
        ctx.fillStyle = '#081522'; ctx.beginPath(); ctx.moveTo(-q.r - 2.6, 0); ctx.lineTo(0, -q.r * 0.8 - 2.6); ctx.lineTo(q.r + 2.6, 0); ctx.lineTo(0, q.r * 0.8 + 2.6); ctx.closePath(); ctx.fill();
        ctx.fillStyle = q.col; ctx.beginPath(); ctx.moveTo(-q.r, 0); ctx.lineTo(0, -q.r * 0.62); ctx.lineTo(q.r, 0); ctx.lineTo(0, q.r * 0.62); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.moveTo(-q.r * 0.55, -q.r * 0.12); ctx.lineTo(0, -q.r * 0.42); ctx.lineTo(q.r * 0.2, -q.r * 0.05); ctx.closePath(); ctx.fill();
        ctx.restore();
      } else if (q.type === 'streak') {
        /* sr9: 지면에 튀는 리코셰 불꽃 — 진행 방향으로 짧게 뻗는 호박색·흰 꼬리 */
        var ska = clamp(q.life / (q.max || 0.26), 0, 1), skl = 0.036 * (1 - ska * 0.3);
        var skx = q.x - q.vx * skl, sky = q.y - q.vy * skl;
        ctx.save(); ctx.lineCap = 'round'; ctx.globalAlpha = clamp(ska * 1.6, 0, 1);
        ctx.strokeStyle = 'rgba(255,150,50,.5)'; ctx.lineWidth = q.r + 3.4;
        ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(skx, sky); ctx.stroke();
        ctx.strokeStyle = q.col; ctx.lineWidth = q.r;
        ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(skx, sky); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1, q.r * 0.42);
        ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x - q.vx * skl * 0.55, q.y - q.vy * skl * 0.55); ctx.stroke();
        ctx.restore();
      } else {
        ctx.save(); ctx.globalAlpha = clamp(q.life * 2.2, 0, 1); ctx.fillStyle = q.col;
        ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, TAU); ctx.fill(); ctx.restore();
      }
    }
    /* 떠오르는 점수 텍스트 */
    for (i = 0; i < G.texts.length; i++) {
      var tx = G.texts[i];
      ctx.save(); ctx.globalAlpha = clamp(tx.life / tx.max * 1.4, 0, 1);
      ctx.font = '900 ' + (tx.big ? 26 : 19) + 'px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(10,8,12,.85)'; ctx.strokeText(tx.text, tx.x, tx.y);
      ctx.fillStyle = tx.col; ctx.fillText(tx.text, tx.x, tx.y);
      ctx.restore();
    }
    ctx.restore();
    ctx.restore();

    /* 기상 오버레이 */
    drawWeather(ctx, G.pal, t, G.stage ? G.stage.st : null);
    if (G.pal && G.pal.fog) { ctx.fillStyle = G.pal.fog; ctx.fillRect(0, 0, W, H); }
    ctx.restore();

    /* 화면 플래시 */
    if (G.hurtFlash > 0) { ctx.save(); ctx.fillStyle = 'rgba(255,40,60,' + (0.3 * G.hurtFlash) + ')'; ctx.fillRect(0, 0, W, H); ctx.restore(); }
    if (G.flashA > 0) { ctx.save(); ctx.fillStyle = 'rgba(255,250,235,' + (0.5 * G.flashA) + ')'; ctx.fillRect(0, 0, W, H); ctx.restore(); }
    if (G.player && G.player.hp > 0 && G.player.hp / G.player.maxHp < 0.28 && G.status === 'playing') {
      ctx.save(); var va = 0.15 + 0.11 * Math.sin(t * 7);
      var vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.34, W / 2, H / 2, H * 0.85);
      vg.addColorStop(0, 'rgba(255,0,30,0)'); vg.addColorStop(1, 'rgba(255,0,30,' + va + ')');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H); ctx.restore();
    }
    /* 보스 경고 / 배너 */
    var bs = G.boss;
    if (bs && bs.state === 'warn') {
      var blink = Math.sin(t * 16) > 0 ? 1 : 0.35;
      ctx.save(); ctx.globalAlpha = blink;
      bannerText(ctx, '⚠ WARNING ⚠', bs.name, '#ff5a4a', '#ffe27a', 66);
      ctx.restore();
    } else if (G.banner) {
      var bn = G.banner;
      var al = clamp(bn.life / 0.35, 0, 1);
      ctx.save(); ctx.globalAlpha = al;
      if (bn.t === 'stage') bannerText(ctx, bn.text, bn.sub, '#ffe27a', '#ffffff', 66);
      else if (bn.t === 'zone') bannerText(ctx, bn.text, bn.sub, '#ffe27a', '#ffffff', 54);
      else if (bn.t === 'bossgo') bannerText(ctx, bn.text, 'BOSS', '#ff7a5a', '#ffe27a', 56);
      else if (bn.t === 'phase') bannerText(ctx, bn.text, bn.sub, '#ff9a5a', '#ffffff', 54);
      ctx.restore();
    }
    drawHud(ctx);
    /* FPS 계측용 타임스탬프 */
    G._lastFrame = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
  }

  /* ── 타이틀 화면 ── */
  function renderTitleScene(c) {
    var st = STAGES[0], pal = st.pal, t = G.t;
    var gy = Math.max(60, Math.min(VIEW.H - 40, MENU.heroY));
    var scroll = t * 34;
    drawBackdrop(c, pal, scroll, gy, t, st);
    drawGround(c, pal, scroll, gy, t);
    /* 뒤편으로 지나가는 적 실루엣 장식 */
    if (MENU.heroS > 1.6) {
      drawTrooperArt(c, { facing: -1, state: 'walk', anim: t * 1.1, burst: 0, hitFlash: 0, id: 3, x: 0, y: 0, w: 30, h: 54 }, gy, t);
      c.save(); c.translate(-260, 0); drawTrooperArt(c, { facing: -1, state: 'walk', anim: t * 0.9 + 2, burst: 0, hitFlash: 0, id: 5, x: 0, y: 0, w: 30, h: 54 }, gy, t); c.restore();
    }
    var hx = MENU.heroX, hs = MENU.heroS;
    glow(c, hx, gy - 60 * hs * 0.5, 130 * hs * 0.5, 'rgba(255,220,140,.35)', 0.8);
    c.fillStyle = 'rgba(0,0,0,.25)'; ell(c, hx, gy + 5, 32 * hs, 6.5 * hs); c.fill();
    drawRanger(c, hx, gy, { facing: 1, state: 'idle', t: t, aim: 'fwd', weapon: 0, s: hs, phase: 0 });
  }

  /* ═══════════════════════════════════════════════════════════════
     HTML 오버레이 (타이틀 · 결과) · HUD 필
     ═══════════════════════════════════════════════════════════════ */
  function syncHud(force) {
    if (!els.pStage) return;
    var alive = 0;
    for (var i = 0; i < G.enemies.length; i++) if (G.enemies[i].alive) alive++;
    var remain = Math.max(0, G.totalToSpawn - G.spawnedCount) + alive;
    var vals = {
      stage: G.stageN + '/15',
      score: fmtNum(G.score),
      best: fmtNum(Math.max(G.best || 0, G.score)),
      diff: DIFFS[G.diff].name,
      goal: G.boss ? 'BOSS' : (G.status === 'menu' ? G.stageName : '적 ' + remain)
    };
    if (force || lastHud.stage !== vals.stage) els.pStage.textContent = vals.stage;
    if (force || lastHud.score !== vals.score) els.pScore.textContent = vals.score;
    if (force || lastHud.best !== vals.best) els.pBest.textContent = vals.best;
    if (force || lastHud.diff !== vals.diff) els.pDiff.textContent = vals.diff;
    if (force || lastHud.goal !== vals.goal) els.pGoal.textContent = vals.goal;
    lastHud = vals;
  }

  function renderMenu() {
    if (!els.grid) return;
    var pg = prog();
    var db = els.diffs.querySelectorAll('.sr-diff');
    for (var i = 0; i < db.length; i++) db[i].classList.toggle('sel', db[i].getAttribute('data-diff') === G.diff);
    els.diffdesc.textContent = DIFFS[G.diff].desc;
    var tilesHtml = '', totalStars = 0;
    for (var n = 1; n <= 15; n++) {
      var st = STAGES[n - 1], locked = n > pg.unlocked, stars = pg.stars[n] || 0;
      totalStars += stars;
      var cls = 'sr-tile t' + st.biome + (n === G.selectedStage ? ' sel' : '') + (locked ? ' locked' : '') + (stars > 0 ? ' cleared' : '');
      var sub = locked ? '<span class="bk">🔒</span>' : (stars > 0 ? '<span class="st">' + '★'.repeat(stars) + '☆'.repeat(3 - stars) + '</span>' : '<span class="st">' + (st.biome === 0 ? '🌿' : st.biome === 1 ? '🏜️' : '❄️') + '</span>');
      tilesHtml += '<button type="button" class="' + cls + '" data-stage="' + n + '" title="STAGE ' + n + ' · ' + st.name + ' (' + st.tname + ')' + (locked ? ' 잠김' : '') + '">' +
        '<span class="n">' + n + '</span>' + sub + '</button>';
    }
    els.grid.innerHTML = tilesHtml;
    els.proginfo.textContent = '해금 ' + pg.unlocked + '/15 · ★ ' + totalStars + '/45';
    var sel = STAGES[G.selectedStage - 1];
    var boss = BOSSES[G.selectedStage - 1];
    var best = pg.best[G.selectedStage] || 0;
    els.optrow.innerHTML = '<span>🎯 <b>' + sel.name + '</b> · ' + sel.tname + '</span>' +
      '<span>☠ ' + boss.name + '</span>' +
      '<span>🏆 최고 ' + fmtNum(best) + '점</span>';
    var isCont = pg.unlocked > 1 && G.selectedStage === pg.unlocked && !(pg.stars[G.selectedStage] > 0);
    els.startbtn.textContent = (isCont ? '▶ 이어하기' : '▶ 출격') + ' (STAGE ' + G.selectedStage + ')';
    syncHud(true);
  }

  function renderResult() {
    if (!els.result || !G.result) return;
    var r = G.result, pg = prog();
    var title = r.kind === 'over' ? 'GAME OVER' : (r.all ? 'ALL CLEAR!' : 'STAGE CLEAR');
    var titleCls = r.kind === 'over' ? ' over' : (r.all ? ' all' : '');
    var starsHtml = '';
    if (r.kind !== 'over') for (var i = 1; i <= 3; i++) starsHtml += '<span class="' + (i <= r.stars ? '' : 'off') + '">★</span>';
    var best = pg.best[r.stage] || 0;
    var btns = '';
    if (r.kind === 'clear' && !r.all) btns += '<button type="button" class="sr-rbtn-p" data-act="next">▶ 다음 스테이지 (STAGE ' + r.next + ')</button>';
    if (r.all) btns += '<button type="button" class="sr-rbtn-p" data-act="retry">🔁 다시 도전</button>';
    if (!r.all) btns += '<button type="button" class="sr-rbtn-s" data-act="retry">' + (r.kind === 'over' ? '🔁 다시 도전' : '🔄 다시 도전') + '</button>';
    btns += '<button type="button" class="sr-rbtn-s" data-act="menu">🗺 스테이지 선택</button>';
    var mm = Math.floor(r.time / 60), ss = Math.floor(r.time % 60);
    els.result.innerHTML =
      '<div class="sr-rescard">' +
        '<h3 class="sr-restitle' + titleCls + '">' + title + '</h3>' +
        (starsHtml ? '<div class="sr-resstars">' + starsHtml + '</div>' : '') +
        '<div class="sr-resstats">' +
          '<div class="sr-resstat"><small>점수</small><b>' + fmtNum(r.score) + '</b></div>' +
          '<div class="sr-resstat"><small>최고 기록</small><b class="' + (r.newBest ? 'newrec' : '') + '">' + fmtNum(Math.max(best, r.score)) + (r.newBest ? ' NEW' : '') + '</b></div>' +
          '<div class="sr-resstat"><small>시간</small><b>' + mm + ':' + (ss < 10 ? '0' : '') + ss + '</b></div>' +
          '<div class="sr-resstat"><small>처치</small><b>' + r.kills + '</b></div>' +
        '</div>' +
        '<div class="sr-resbtns">' + btns + '</div>' +
      '</div>';
    els.result.classList.add('show');
    els.menu.classList.remove('show');
    els.wrap.classList.remove('sr-menu-mode');
    layout();
    syncHud(true);
  }

  /* ═══════════════════════════════════════════════════════════════
     레이아웃 · 캔버스 크기
     ═══════════════════════════════════════════════════════════════ */
  function layout() {
    if (!els.wrap || !canvas) return;
    var cr = canvas.getBoundingClientRect();
    var cw = Math.round(cr.width), ch = Math.round(cr.height);
    if (!cw || !ch) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var pw = Math.round(cw * dpr), ph = Math.round(ch * dpr);
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    VIEW.H = clamp(Math.round(W * ch / cw), 380, 2600);
    VIEW.k = VIEW.H / 720;
    VIEW.aspect = cw / ch;
    ctx.setTransform(pw / W, 0, 0, ph / VIEW.H, 0, 0);
    ctx.imageSmoothingEnabled = true;
    if (els.root) els.root.classList.toggle('sr-wide', window.innerWidth >= 1024);
    /* 타이틀 화면 레인저 배치 */
    if (cw / ch > 1.15) {
      MENU.heroX = W * 0.8; MENU.heroY = VIEW.H * 0.84; MENU.heroS = 2.35;
    } else {
      var cyPx = 96, hpx = 150;
      if (els.heroSpace && els.heroSpace.offsetHeight > 10) {
        var wr = els.wrap.getBoundingClientRect(), sr = els.heroSpace.getBoundingClientRect();
        cyPx = clamp((sr.top - wr.top) + sr.height / 2, 40, ch * 0.6);
        hpx = sr.height;
      }
      MENU.heroX = W * 0.5;
      MENU.heroY = VIEW.H * (cyPx / ch) + (hpx / ch) * VIEW.H * 0.22;
      MENU.heroS = clamp(((hpx / ch) * VIEW.H) * 0.68 / 62, 1.2, 3.4);
    }
    if (G.status !== 'menu' && G.stage) {
      /* 화면 비율이 바뀌면 지면 높이 재계산 */
      var gy = VIEW.H - groundOffset();
      if (G.groundY !== gy) {
        var dy = gy - G.groundY;
        G.groundY = gy;
        if (G.player) G.player.y += dy;
        for (var i = 0; i < G.platforms.length; i++) G.platforms[i].y += dy;
        for (var s = 0; s < G.solids.length; s++) G.solids[s].y += dy;
        for (var c2 = 0; c2 < G.crates.length; c2++) G.crates[c2].y += dy;
        for (var e = 0; e < G.enemies.length; e++) { G.enemies[e].y += dy; if (G.enemies[e].baseY != null) G.enemies[e].baseY += dy; }
        if (G.boss) { G.boss.y += dy; G.boss.baseY += dy; }
      }
    }
  }
  var lastCW = 0, lastCH = 0;
  function checkLayout() {
    if (!canvas) return;
    var cr = canvas.getBoundingClientRect();
    var cw = Math.round(cr.width), ch = Math.round(cr.height);
    if (cw && ch && (cw !== lastCW || ch !== lastCH)) { lastCW = cw; lastCH = ch; layout(); }
  }

  /* ═══════════════════════════════════════════════════════════════
     마운트 · 입력 · 루프 · 등록
     ═══════════════════════════════════════════════════════════════ */
  var SHELL_HTML =
    '<div class="game-shell">' +
      '<div class="game-head">' +
        '<div>' +
          '<h1>🪖 스틸 레인저</h1>' +
          '<p class="sub">STEEL RANGER · 코만도풍 횡스크롤 런앤건 · 15개 전선 · 15인 보스</p>' +
        '</div>' +
        '<div class="hud">' +
          '<div class="pill"><span class="lbl">스테이지</span><span class="val" id="sr-p-stage">1/15</span></div>' +
          '<div class="pill hot"><span class="lbl">점수</span><span class="val" id="sr-p-score">0</span></div>' +
          '<div class="pill"><span class="lbl">최고</span><span class="val" id="sr-p-best">0</span></div>' +
          '<div class="pill"><span class="lbl">난이도</span><span class="val" id="sr-p-diff">중급</span></div>' +
          '<div class="pill"><span class="lbl">목표</span><span class="val" id="sr-p-goal">-</span></div>' +
        '</div>' +
      '</div>' +
      '<div class="sr-root" id="sr-root">' +
        '<div class="sr-stage-wrap sr-menu-mode" id="sr-wrap">' +
          '<canvas class="sr-canvas" id="sr-canvas" role="img" aria-label="스틸 레인저 게임 화면"></canvas>' +
          /* sr10: 콤팩트 1줄 조작 키 알약 — 우측 PC 패널(.sr-side)이 숨겨진 좁은 창(960×540 등)에서만 캔버스 모서리 안쪽에 반투명 표시 (오버레이 · 캔버스 크기 0px 변화 · 터치 전용 모바일은 CSS로 숨김) */
          '<div class="sr-keypill" id="sr-keypill" role="note" aria-label="PC 조작 키"><b>←→</b> 이동<i> · </i><b>↑</b> 점프<i> · </i><b>↓</b> 앉기<i> · </i><b>←→+↓</b> 45°<i> · </i><b>좌클릭</b> 총<i> · </i><b>E</b> 수류탄<i> · </i><b>F</b> 구르기<i> · </i><b>Esc</b></div>' +
          '<div class="sr-touch" id="sr-touch">' +
            '<div class="sr-pad">' +
              '<button class="sr-dbtn pn-down" type="button" data-act="down" aria-label="앉기"><b>▼</b><i>앉기</i></button>' +
              '<button class="sr-dbtn pn-jump" type="button" data-act="jump" aria-label="점프"><b>▲</b><i>점프</i></button>' +
              '<button class="sr-dbtn pn-left" type="button" data-act="left" aria-label="왼쪽"><b>◀</b></button>' +
              '<button class="sr-dbtn pn-right" type="button" data-act="right" aria-label="오른쪽"><b>▶</b></button>' +
            '</div>' +
            '<div class="sr-tbtns">' +
              '<button class="sr-tbtn roll" type="button" data-act="roll" aria-label="구르기 회피"><b>ROLL</b><i>회피</i></button>' +
              '<button class="sr-tbtn bomb" type="button" data-act="bomb" aria-label="수류탄"><b>BOMB</b><i>×<span id="sr-tgren">6</span></i></button>' +
              '<button class="sr-tbtn fire" type="button" data-act="fire" aria-label="사격"><b>FIRE</b></button>' +
            '</div>' +
          '</div>' +
          '<div class="sr-overlay sr-menu show" id="sr-menu">' +
            '<div class="sr-hero-space" id="sr-hero-space" aria-hidden="true"></div>' +
            '<div class="sr-menu-grid">' +
              '<div class="sr-menu-left">' +
                '<div class="sr-title-row">' +
                  '<span class="sr-logo" aria-hidden="true">🪖</span>' +
                  '<div>' +
                    '<h2 class="sr-h2">스틸 <em>레인저</em></h2>' +
                    '<p class="sr-sub">STEEL RANGER · 코만도풍 횡스크롤 런앤건</p>' +
                  '</div>' +
                '</div>' +
                '<div class="sr-sec">' +
                  '<span class="sr-seclbl">난이도 <small id="sr-diffdesc"></small></span>' +
                  '<div class="sr-diffs" id="sr-diffs">' +
                    '<button type="button" class="sr-diff" data-diff="easy"><span class="ic">🌱</span><b>초급</b><small>HP 78% · ×1.0</small></button>' +
                    '<button type="button" class="sr-diff" data-diff="normal"><span class="ic">⚔️</span><b>중급</b><small>HP 92% · ×1.25</small></button>' +
                    '<button type="button" class="sr-diff" data-diff="hard"><span class="ic">🔥</span><b>고급</b><small>HP 125% · ×1.6</small></button>' +
                  '</div>' +
                '</div>' +
                '<div class="sr-sec">' +
                  '<span class="sr-seclbl">스테이지 1~15 <small id="sr-proginfo"></small></span>' +
                  '<div class="sr-grid" id="sr-grid"></div>' +
                '</div>' +
                '<div class="sr-actions">' +
                  '<button type="button" class="sr-startbtn" id="sr-startbtn">▶ 출격 (STAGE 1)</button>' +
                '</div>' +
                '<div class="sr-optrow" id="sr-optrow"></div>' +
              '</div>' +
              '<div class="sr-menu-right" aria-hidden="true"></div>' +
            '</div>' +
          '</div>' +
          '<div class="sr-overlay sr-result" id="sr-result" role="dialog" aria-label="결과"></div>' +
        '</div>' +
        '<aside class="sr-side" aria-label="PC 조작 키 안내">' +
          '<p class="sr-sideh">🎮 PC 조작 키</p>' +
          '<p class="sr-hint">' +
            '<span class="sr-krow"><span class="kbd">←</span><span class="kbd">→</span> <em>이동</em></span>' +
            '<span class="sr-krow"><span class="kbd">↑</span> <em>점프</em> · <span class="kbd">↓</span> <em>앉기·공중 하향사격</em></span>' +
            '<span class="sr-krow"><span class="kbd">←</span><span class="kbd">→</span>+<span class="kbd">↓</span> <em>45° 대각선 사격</em></span>' +
            '<span class="sr-krow"><span class="kbd">좌클릭(꾹)</span> <em>총 발사 · 근접 칼</em></span>' +
            '<span class="sr-krow"><span class="kbd">E</span> <em>수류탄</em></span>' +
            '<span class="sr-krow"><span class="kbd">F</span> <em>구르기</em></span>' +
            '<span class="sr-krow"><span class="kbd">Esc</span> 일시정지</span>' +
          '</p>' +
          '<p class="sr-sidenote">🎯 15개 전선 · 15인 보스 · 자동 저장</p>' +
        '</aside>' +
      '</div>' +
    '</div>';

  function syncTouchUI() {
    if (!els.tgren) return;
    var p = G.player;
    var gr = p ? p.grenades : 6;
    if (els.tgren.textContent !== String(gr)) els.tgren.textContent = String(gr);
    if (els.bombBtn) els.bombBtn.classList.toggle('cool', !p || p.grenades <= 0 || p.grenCd > 0);
    if (els.rollBtn) els.rollBtn.classList.toggle('cool', !p || p.rollCd > 0.02 || p.rollT > 0);
  }

  function mountGame(root) {
    G.save = loadSave();
    G.diff = G.save.diff; G.autoFire = false; G.save.autoFire = false;
    G.selectedStage = 1;
    try { G.best = Arcade.storage.get(BEST_KEY, 0) || 0; } catch (e) { G.best = 0; }
    root.innerHTML = SHELL_HTML;
    els = {
      root: root.querySelector('#sr-root'), wrap: root.querySelector('#sr-wrap'), canvas: root.querySelector('#sr-canvas'),
      menu: root.querySelector('#sr-menu'), result: root.querySelector('#sr-result'),
      diffs: root.querySelector('#sr-diffs'), grid: root.querySelector('#sr-grid'), diffdesc: root.querySelector('#sr-diffdesc'),
      proginfo: root.querySelector('#sr-proginfo'), optrow: root.querySelector('#sr-optrow'),
      startbtn: root.querySelector('#sr-startbtn'),
      touch: root.querySelector('#sr-touch'), heroSpace: root.querySelector('#sr-hero-space'),
      tgren: root.querySelector('#sr-tgren'), fireBtn: root.querySelector('.sr-tbtn.fire'),
      bombBtn: root.querySelector('.sr-tbtn.bomb'), rollBtn: root.querySelector('.sr-tbtn.roll'),
      pStage: root.querySelector('#sr-p-stage'), pScore: root.querySelector('#sr-p-score'), pBest: root.querySelector('#sr-p-best'),
      pDiff: root.querySelector('#sr-p-diff'), pGoal: root.querySelector('#sr-p-goal')
    };
    canvas = els.canvas;
    ctx = canvas.getContext('2d');
    injectStyle();
    G.keys = { left: false, right: false, up: false, down: false, fire: false };
    G.uiHeld.fire = false; G.god = false; G.debugFreeze = false; G.freezeWaves = false;

    /* ── 키보드 ── */
    function onKeyDown(e) {
      if (e.defaultPrevented) return;
      var code = e.code || '';
      var playing = G.status === 'playing';
      if (code === 'ArrowLeft') { if (playing) { G.keys.left = true; e.preventDefault(); } return; }
      if (code === 'ArrowRight') { if (playing) { G.keys.right = true; e.preventDefault(); } return; }
      if (code === 'ArrowDown') { if (playing) { G.keys.down = true; e.preventDefault(); } return; }
      if (code === 'ArrowUp') {
        if (playing) { if (!e.repeat) tryJump(); G.keys.up = true; e.preventDefault(); }
        return;
      }
      if (code === 'Space') { if (playing) { G.keys.fire = true; e.preventDefault(); } return; }
      if (code === 'KeyE') { if (playing && !e.repeat) { e.preventDefault(); tryGrenade(); } return; }
      if (code === 'KeyF') { if (playing && !e.repeat) { e.preventDefault(); tryRoll(); } return; }
      if (code === 'Enter' && !e.repeat) {
        if (G.status === 'menu') { e.preventDefault(); startStage(G.selectedStage); return; }
        if (G.resultShown && G.result) {
          e.preventDefault();
          if (G.result.kind === 'clear' && !G.result.all) startStage(Math.min(15, G.result.next), true);
          else startStage(G.result.stage, false);
          return;
        }
      }
    }
    function onKeyUp(e) {
      var code = e.code || '';
      if (code === 'ArrowLeft') G.keys.left = false;
      else if (code === 'ArrowRight') G.keys.right = false;
      else if (code === 'ArrowDown') G.keys.down = false;
      else if (code === 'ArrowUp') G.keys.up = false;
      else if (code === 'Space') G.keys.fire = false;
    }
    function onBlur() {
      G.keys.left = G.keys.right = G.keys.up = G.keys.down = G.keys.fire = false; G.uiHeld.fire = false;
    }
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    /* ── 마우스: 캔버스 아무 곳이나 좌클릭을 누르고 있으면 연사 (홀드) ── */
    function onPointerDown(e) {
      if (G.status !== 'playing') return;
      if (e.pointerType === 'touch') return;
      if (e.button === 0) {
        G.keys.fire = true;
        if (G.player && G.player.fireCd <= 0 && G.player.rollT <= 0 && G.player.hurtT <= 0) { fireWeapon(); updatePlayer(0); }
        e.preventDefault();
      } else if (e.button === 2) { e.preventDefault(); tryGrenade(); }
    }
    function onPointerUp(e) { if (e.button === 0) G.keys.fire = false; }
    function onPtrCancel() { G.keys.fire = false; }
    function onMouseUp(e) { if (e.button === 0) G.keys.fire = false; }
    function onCtx(e) { e.preventDefault(); }
    function onNoSelect(e) { e.preventDefault(); }
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPtrCancel);
    window.addEventListener('mouseup', onMouseUp);
    canvas.addEventListener('contextmenu', onCtx);
    canvas.addEventListener('dragstart', onNoSelect);
    canvas.addEventListener('selectstart', onNoSelect);
    canvas.addEventListener('mousedown', onNoSelect);   /* 텍스트 선택·드래그 방지 (pointerdown에서 처리) */

    /* ── 터치 버튼 ── */
    var tbtns = root.querySelectorAll('.sr-dbtn, .sr-tbtn');
    for (var b = 0; b < tbtns.length; b++) {
      (function (btn) {
        var act = btn.getAttribute('data-act');
        function down(e) {
          e.preventDefault(); e.stopPropagation();
          btn.classList.add('down');
          try { btn.setPointerCapture(e.pointerId); } catch (er) {}
          if (G.status !== 'playing') {
            /* 결과·메뉴에서는 무시 */
          }
          if (act === 'left') G.keys.left = true;
          else if (act === 'right') G.keys.right = true;
          else if (act === 'down') G.keys.down = true;
          else if (act === 'jump') { G.keys.up = true; tryJump(); }
          else if (act === 'fire') { G.uiHeld.fire = true; if (G.status === 'playing' && G.player && G.player.fireCd <= 0 && G.player.rollT <= 0 && G.player.hurtT <= 0) fireWeapon(); }
          else if (act === 'bomb') tryGrenade();
          else if (act === 'roll') tryRoll();
        }
        function up() {
          btn.classList.remove('down');
          if (act === 'left') G.keys.left = false;
          else if (act === 'right') G.keys.right = false;
          else if (act === 'down') G.keys.down = false;
          else if (act === 'jump') G.keys.up = false;
          else if (act === 'fire') G.uiHeld.fire = false;
        }
        btn.addEventListener('pointerdown', down);
        btn.addEventListener('pointerup', up);
        btn.addEventListener('pointercancel', up);
        btn.addEventListener('pointerleave', function () { if (act !== 'jump' && act !== 'bomb' && act !== 'roll') up(); });
        btn.addEventListener('contextmenu', onCtx);
      })(tbtns[b]);
    }

    /* ── 메뉴 · 결과 버튼 ── */
    els.menu.addEventListener('click', function (e) {
      var bt = e.target && e.target.closest ? e.target.closest('button') : null;
      if (!bt) return;
      if (bt.classList.contains('sr-diff')) {
        var k = bt.getAttribute('data-diff');
        if (!DIFFS[k]) return;
        G.diff = k; G.save.diff = k; persist(); sfx('ui');
        var pg = prog();
        if (G.selectedStage > pg.unlocked) G.selectedStage = pg.unlocked;
        renderMenu();
      } else if (bt.classList.contains('sr-tile')) {
        var n = bt.getAttribute('data-stage') | 0;
        if (n > prog().unlocked) { sfx('click'); return; }
        G.selectedStage = n; G.save.lastStage = n; persist(); sfx('select'); renderMenu();
      } else if (bt.id === 'sr-startbtn') {
        sfx('click'); hideOverlays(); startStage(G.selectedStage); layout();
      }
    });
    els.result.addEventListener('click', function (e) {
      var bt = e.target && e.target.closest ? e.target.closest('button') : null;
      if (!bt) return;
      var act = bt.getAttribute('data-act'), r = G.result;
      sfx('click');
      if (act === 'next') { hideOverlays(); startStage(Math.min(15, r ? r.next : G.stageN + 1), true); layout(); }
      else if (act === 'retry') { hideOverlays(); startStage(r ? r.stage : G.stageN, false); layout(); }
      else if (act === 'menu') { showMenu(); layout(); }
    });

    /* ── 크기 변화 감지 ── */
    var ro = null;
    if (window.ResizeObserver) { ro = new ResizeObserver(function () { checkLayout(); }); ro.observe(els.wrap); ro.observe(canvas); }
    window.addEventListener('resize', checkLayout);

    /* ── 디버그 API (테스트·검증용) ── */
    window.__SR__ = {
      state: function () {
        var p = G.player, b = G.boss;
        var alive = 0;
        for (var i = 0; i < G.enemies.length; i++) if (G.enemies[i].alive) alive++;
        return {
          status: G.status, stage: G.stageN, diff: G.diff, autoFire: G.autoFire,
          score: Math.round(G.score), hp: p ? +p.hp.toFixed(1) : 0, maxHp: p ? p.maxHp : 0,
          weapon: p ? p.weapon : 0, weaponKey: p ? WEAPONS[p.weapon].key : '', ammo: p ? (isFinite(WEAPONS[p.weapon].maxAmmo) ? p.ammo[p.weapon] : -1) : 0,
          grenades: p ? p.grenades : 0, rollT: p ? +p.rollT.toFixed(2) : 0, rollCd: p ? +p.rollCd.toFixed(2) : 0,
          invuln: p ? +p.invulnT.toFixed(2) : 0, crouch: p ? p.crouch : false, onGround: p ? p.onGround : false,
          aim: p ? p.aim : '', facing: p ? p.facing : 1, jumps: p ? p.jumps : 0,
          muzzle: p ? { x: Math.round(p.muzzleX), y: Math.round(p.muzzleY), a: +(p.muzzleA || 0).toFixed(3), t: +p.muzzleT.toFixed(3) } : null,
          meleeCd: p ? +p.meleeCd.toFixed(2) : 0, meleeT: p ? +p.meleeT.toFixed(2) : 0, slashes: G.slashes.length,
          camY: +(G.camY || 0).toFixed(1), groundAt: p ? Math.round(groundYAt(p.x)) : 0,
          slopes: (G.slopes || []).map(function (n) { return [Math.round(n.x), Math.round(n.e)]; }),
          x: p ? Math.round(p.x) : 0, y: p ? Math.round(p.y) : 0, vx: p ? Math.round(p.vx) : 0, vy: p ? Math.round(p.vy) : 0,
          camX: Math.round(G.camX), stageLen: G.stageLen, groundY: G.groundY, arenaTrigger: G.arenaTrigger, arenaLock: G.arenaLock,
          total: G.totalToSpawn, spawned: G.spawnedCount, remaining: Math.max(0, G.totalToSpawn - G.spawnedCount) + alive,
          kills: G.kills, powRescued: G.powRescued, cratesBroken: G.cratesBroken,
          enemies: alive, ebullets: G.ebullets.length, bullets: G.bullets.length, grenadesList: G.grenades.length,
          bulletList: G.bullets.map(function (b) { return { x: Math.round(b.x), y: Math.round(b.y), vx: Math.round(b.vx), vy: Math.round(b.vy), wi: b.wi, age: +b.age.toFixed(2), dd: !!b.dd }; }), ebList: G.ebullets.map(function (b) { return { x: Math.round(b.x), y: Math.round(b.y), vx: Math.round(b.vx), vy: Math.round(b.vy), spd: Math.round(b.spd || 0), r: b.r, type: b.type }; }),
          blocks: { plat: G.blockPlat || 0, cover: G.blockCover || 0, ground: G.terrainG || 0, ceil: G.terrainC || 0 }, terrainLog: G.terrainLog.slice(-10), blockLast: G.blockLog.length ? G.blockLog[G.blockLog.length - 1] : null, blockLog: G.blockLog.slice(-10),
          ebSpdMul: EB_SPD_MUL, platList: G.platforms.map(function (pl) { return { x: pl.x, y: pl.y, w: pl.w, h: platBodyH(pl), type: pl.type }; }), solidList: G.solids.map(function (s) { return { x: s.x, y: s.y, w: s.w, h: s.h, type: s.type }; }),
          particles: G.particles.length, explosions: G.explosions.length, fxList: G.particles.slice(-8).map(function (q) { return { x: Math.round(q.x), y: Math.round(q.y), type: q.type, col: q.col }; }),
          fxTypesAll: (function () { var m = {}; for (var pi = 0; pi < G.particles.length; pi++) { var ty = G.particles[pi].type || 'dot'; m[ty] = (m[ty] || 0) + 1; } return m; })(),
          pickups: G.pickups.length, cratesAlive: G.crates.filter(function (c) { return !c.broken; }).length,
          platforms: G.platforms.length, solids: G.solids.length, waves: G.waves.length, waveIdx: G.waveIdx, freed: G.freed.length,
          boss: b ? { name: b.name, kind: b.kind, state: b.state, hp: Math.round(b.hp), maxHp: b.maxHp, phase: b.phase, x: Math.round(b.x), y: Math.round(b.y), w: b.w, h: b.h, hitFlash: +b.hitFlash.toFixed(2), hitT: +(b.hitT || 0).toFixed(3), hitShake: +(b.hitShake || 0).toFixed(2), hpPulse: +(b.hpPulse || 0).toFixed(2), dmgAcc: Math.round(b.dmgAcc || 0), lastHit: b.lastHit || null, laser: b.laser ? b.laser.phase : null, patterns: b.def.patterns.map(function (x) { return x.t; }), pats: b.pats.map(function (x) { return x.t; }) } : null,
          bossActive: G.bossActive, bossDefeated: G.bossDefeated, bossWarn: +G.bossWarn.toFixed(2),
          time: +G.time.toFixed(2), result: G.result, resultShown: G.resultShown,
          viewH: VIEW.H, viewK: +VIEW.k.toFixed(3), aspect: +VIEW.aspect.toFixed(3),
          pal: G.stage ? G.stage.st.name : '', tname: G.stage ? G.stage.st.tname : '', biome: G.stage ? G.stage.st.biome : -1,
          zones: (G.zones || []).map(function (z) { return { type: z.type, x0: z.x0, x1: z.x1 }; }),
          banner: G.banner ? G.banner.text : '',
          zone: p ? (zoneAt(p.x) ? zoneAt(p.x).type : '') : '', camZone: zoneAt(G.camX + W / 2) ? zoneAt(G.camX + W / 2).type : '',
          caveCeil: caveCeilH(),
          save: JSON.parse(JSON.stringify(G.save)), selectedStage: G.selectedStage,
          crateList: G.crates.map(function (c) { return { id: c.id, x: Math.round(c.x), y: Math.round(c.y), content: c.content, pow: c.pow, broken: c.broken, hp: c.hp }; }),
          enemyList: G.enemies.map(function (e) { return { type: e.type, x: Math.round(e.x), y: Math.round(e.y), hp: Math.round(e.hp), maxHp: e.maxHp, alive: e.alive, minion: e.minion, shieldHp: e.shieldHp || 0, shieldMax: e.shieldMax || 0, shieldBroken: !!e.shieldBroken, stunT: e.stunT ? +e.stunT.toFixed(2) : 0 }; }),
          pickupList: G.pickups.map(function (pk) { return { kind: pk.kind, x: Math.round(pk.x), y: Math.round(pk.y), landed: pk.landed }; }),
          textLast: G.texts.length ? G.texts[G.texts.length - 1].text : ''
        };
      },
      info: function () {
        var pals = {}; STAGES.forEach(function (s) { pals[s.pal.skyTop + s.pal.groundBody + s.pal.skyBot] = 1; });
        return { stages: STAGES.length, distinctPalettes: Object.keys(pals).length, bosses: BOSSES.length, bossNames: BOSSES.map(function (b) { return b.name; }),
          bossKinds: BOSSES.map(function (b) { return b.kind; }), diffKeys: DIFF_ORDER, weapons: WEAPONS.map(function (w) { return w.key + ':' + w.name; }),
          saveKey: SAVE_KEY, names: STAGES.map(function (s) { return s.name; }), times: STAGES.map(function (s) { return s.tname; }) };
      },
      start: function (n, diffKey) {
        if (diffKey && DIFFS[diffKey]) { G.diff = diffKey; G.save.diff = diffKey; persist(); }
        hideOverlays(); startStage(n || 1); layout(); return true;
      },
      menu: function () { showMenu(); layout(); return true; },
      selectStage: function (n) { G.selectedStage = clamp(n | 0, 1, 15); renderMenu(); return G.selectedStage; },
      setDiff: function (k) { if (DIFFS[k]) { G.diff = k; G.save.diff = k; persist(); renderMenu(); } return G.diff; },
      startSelected: function () { hideOverlays(); startStage(G.selectedStage); layout(); return true; },
      press: function (k, down) { G.keys[k] = !!down; return true; },
      fire: function (on) { G.keys.fire = !!on; return true; },
      groundAt: function (wx) { return groundYAt(wx == null ? (G.player ? G.player.x : 0) : wx); },
      jump: function () { return tryJump(); },
      grenade: function () { return tryGrenade(); },
      roll: function () { return tryRoll(); },
      hurt: function (d) { hurtPlayer(d || 10); return G.player ? G.player.hp : 0; },
      spawnEBullet: function (x, y, vx, vy, o) { var b = ebullet(x, y, vx, vy, o || {}); return { x: b.x, y: b.y, vx: b.vx, vy: b.vy, spd: b.spd, type: b.type }; },
      clearInvuln: function () { if (G.player) { G.player.invulnT = 0; G.player.rollT = 0; G.player.hurtT = 0; } return true; },
      freezeWaves: function (on) { G.freezeWaves = !!on; return G.freezeWaves; },
      clearEnemies: function () { G.enemies.length = 0; G.ebullets.length = 0; return true; },
      god: function (on) { G.god = !!on; return G.god; },
      killAll: function () { G.enemies.slice().forEach(function (e) { if (e.alive) killEnemy(e, true); }); return G.kills; },
      damageEnemy: function (i, d) { var e = G.enemies[i | 0]; if (e) damageEnemy(e, d || 50); return e ? e.hp : 0; },
      spawnEnemy: function (type, wx, y) {
        var def = ENEMY[type]; if (!def) return null;
        var e = makeEnemy(type, wx == null ? G.camX + W * 0.7 : wx, { y: y });
        return { index: G.enemies.length - 1, id: e.id, x: e.x, y: e.y, hp: e.hp, maxHp: e.maxHp };
      },
      forceBoss: function () {
        G.camX = G.stageLen - W; G.arenaLock = true; if (G.player) G.player.x = clamp(G.player.x, G.stageLen - W + 40, G.stageLen - W + 200);
        spawnBoss(); return G.boss ? G.boss.name : null;
      },
      damageBoss: function (d) { if (G.boss) { hitBoss(G.boss, d || 100); return G.boss ? G.boss.hp : 0; } return -1; },
      setPlayer: function (o) { var p = G.player; if (!p) return; for (var k in o) if (k in p) p[k] = o[k]; return { x: p.x, y: p.y }; },
      setCamX: function (x) { G.camX = x; return G.camX; },
      setWeapon: function (w) { if (G.player) { w = clamp(w | 0, 0, 3); G.player.weapon = w; if (isFinite(WEAPONS[w].maxAmmo)) G.player.ammo[w] = WEAPONS[w].maxAmmo; } return G.player ? G.player.weapon : 0; },
      addGrenades: function (n) { if (G.player) G.player.grenades = clamp(G.player.grenades + (n | 0), 0, G.player.maxGrenades); return G.player ? G.player.grenades : 0; },
      setAutoFire: function () { G.autoFire = false; return false; },
      freeze: function (on) { G.debugFreeze = on !== false; return G.debugFreeze; },
      breakCrate: function (i) { var c = G.crates[i | 0]; if (c) { damageCrate(c, 9999); return true; } return false; },
      spawnCrate: function (content, wx, yFeet) {
        var c = makeCrate(wx == null ? (G.player ? G.player.x + 80 : 200) : wx, yFeet == null ? G.groundY : yFeet, content || 'med', content === 'pow');
        G.crates.push(c); return { index: G.crates.length - 1, id: c.id };
      },
      givePickup: function (kind) { if (G.player) spawnPickup(G.player.x + 30, G.player.y - 40, kind || 'med'); return G.pickups.length; },
      simulate: function (sec, dt) {
        dt = dt || 1 / 60; var n = Math.min(12000, Math.round(sec / dt));
        for (var i = 0; i < n; i++) { stepGame(dt); if (G.status !== 'playing' && G.status !== 'overWait') break; }
        if (G.status === 'clear' || G.status === 'over') { /* 결과 표시 후 */ }
        render();
        return G.status;
      },
      render: function () { render(); return true; },
      layout: function () { layout(); render(); return { W: W, H: VIEW.H, k: VIEW.k, aspect: VIEW.aspect }; },
      screenInfo: function () {
        var wr = els.wrap.getBoundingClientRect(), cv = canvas.getBoundingClientRect();
        var btns = [];
        var list = root.querySelectorAll('.sr-dbtn, .sr-tbtn');
        for (var i = 0; i < list.length; i++) {
          var r = list[i].getBoundingClientRect();
          btns.push({ act: list[i].getAttribute('data-act'), w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.left), y: Math.round(r.top), vis: r.width > 0 && r.height > 0 });
        }
        return { scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth, innerW: window.innerWidth,
          wrap: { x: Math.round(wr.left), y: Math.round(wr.top), w: Math.round(wr.width), h: Math.round(wr.height) },
          canvas: { x: Math.round(cv.left), y: Math.round(cv.top), w: Math.round(cv.width), h: Math.round(cv.height) },
          touchVisible: els.touch ? window.getComputedStyle(els.touch).display !== 'none' : false, btns: btns };
      }
    };

    layout();
    showMenu();
    (function () { var cr = canvas.getBoundingClientRect(); lastCW = Math.round(cr.width); lastCH = Math.round(cr.height); })();

    var destroyed = false, rafId = 0, lastTs = 0;
    function frame(ts) {
      if (destroyed) return;
      rafId = window.requestAnimationFrame(frame);
      var dt = lastTs ? Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000)) : 0.016;
      lastTs = ts;
      checkLayout();
      if (!G.debugFreeze) stepGame(dt);
      render();
      hudT -= dt;
      if (hudT <= 0) { hudT = 0.12; syncHud(false); syncTouchUI(); }
    }
    rafId = window.requestAnimationFrame(frame);

    return {
      destroy: function () {
        destroyed = true;
        if (rafId) window.cancelAnimationFrame(rafId);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('blur', onBlur);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPtrCancel);
        window.removeEventListener('mouseup', onMouseUp);
        window.removeEventListener('resize', checkLayout);
        try { if (ro) ro.disconnect(); } catch (e) {}
        if (window.__SR__) { try { delete window.__SR__; } catch (e2) { window.__SR__ = undefined; } }
        ctx = null; canvas = null;
      }
    };
  }

  /* ═══════════════════════════════════════════════════════════════
     등록
     ═══════════════════════════════════════════════════════════════ */
  Arcade.register({
    id: 'steelranger',
    title: '스틸 레인저',
    emoji: '🪖',
    theme: 'steelranger',
    tags: ['액션', '횡스크롤', '런앤건'],
    desc: '옛날 오락실 코만도·메탈슬러그 감성의 횡스크롤 런앤건! 밀림·사막 항구·설산 화산 15개 전선을 왼쪽에서 오른쪽으로 돌파. 기본 소총·헤비 머신건·샷건·플라즈마 4종 무기, 수류탄·2단 점프·구르기 회피, 15인 고유 보스, 난이도 3단계, 자동 저장과 스테이지 선택까지.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    controls: '<b>←→</b> 이동 · <b>↑</b> 점프 · <b>↓</b> 앉기 · <b>←→+↓</b> 45° · <b>좌클릭</b> 총 · <b>E</b> 수류탄 · <b>F</b> 구르기 · <b>Esc</b>',   /* sr10: 큰 화면(전체화면·줌)에서는 캔버스 밖 아래 알약으로 표시 */
    mount: function (root) {
      injectStyle();
      return mountGame(root);
    }
  });
})();
