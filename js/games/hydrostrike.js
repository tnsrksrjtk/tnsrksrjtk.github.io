/* 동구 아케이드 — 게임 34: 🚤 하이드로 스트라이크 v3 (2026-12-25 hs4)
   (Three.js 3D 제트스키 전투 레이싱 · 기종 3종 · 트랙 6종 · 6척 3바퀴
    · 스키 강화 Lv.1~10 · 무기 10종(각 Lv.1~5) · 급류 가속 존 · 장애물 기뢰 · 무빙 게이트 · 연속 램프
    · 관중석·환호 군중·깃발·가이드 레일 · 🪙 실시간 코인 배지 · 🏆 토너먼트 컵 3종(3트랙 컵 2종 + 6트랙 월드컵)
    · 신규 트랙 🌸 벚꽃 수로 · 🧊 빙하 피오르드 · 🌋 골드 볼케이노 · 트랙별 최고 기록)
   모든 모델·트랙·UI·사운드는 이 파일에서 100% 오리지널로 만든다. */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };
  var THREE = window.THREE;
  var K = window.Kit3D;

  var W = 960, H = 600;
  var TAU = Math.PI * 2;
  var LAPS = 3;
  var BEST_KEY = 'best_hydrostrike';
  var SAVE_KEY = 'hydrostrike_save';

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function fmtTime(t) {
    if (!(t >= 0)) return '-';
    var cs = Math.round(t * 100);
    var m = Math.floor(cs / 6000), rem = cs - m * 6000;
    return m + ':' + pad2(Math.floor(rem / 100)) + '.' + pad2(rem % 100);
  }
  function hexCss(n) { return '#' + ('000000' + (n >>> 0).toString(16)).slice(-6); }
  function coinStr(n) { return Arcade.fmtNumber ? Arcade.fmtNumber(n) : String(n); }

  /* ══════════════════════════════════════════════════
     기종 3종 · 스키 강화 Lv.1~10
     ══════════════════════════════════════════════════ */
  var CRAFTS = {
    kestrel: {
      id: 'kestrel', name: 'KESTREL 제트스키', short: 'KESTREL', icon: '🛥️', price: 0,
      top: 45, accel: 21, steer: 14.6, hp: 3,
      desc: '민첩·선회 최고', tags: ['선회 ★★★★★', '속도 ★★★☆☆'],
      rgb: 0x18c8e8, trim: 0xffffff, jacket: 0xffe14a
    },
    hydroplane: {
      id: 'hydroplane', name: '하이드로플레인', short: '하이드로플레인', icon: '🚀', price: 300,
      top: 51, accel: 17, steer: 11.2, hp: 3,
      desc: '직선 최고속', tags: ['속도 ★★★★★', '선회 ★★★☆☆'],
      rgb: 0xffb020, trim: 0xffffff, jacket: 0x22e3ff
    },
    offshore: {
      id: 'offshore', name: '오프쇼어 전투 보트', short: '전투 보트', icon: '🛡️', price: 600,
      top: 44, accel: 19, steer: 12.6, hp: 4,
      desc: '체력·장갑·화력 최강', tags: ['장갑 ★★★★★', '연사 ★★★★★'],
      rgb: 0x3f57c8, trim: 0xff4d5d, jacket: 0xff7a3d
    }
  };
  var CRAFT_ORDER = ['kestrel', 'hydroplane', 'offshore'];
  var SKI_MAX = 10;
  /* 스키 강화: Lv.1 → Lv.10 (비용 배열 index = 도달 레벨) */
  var SKI_COST = [0, 0, 100, 180, 280, 420, 600, 820, 1100, 1450, 1900];

  function craftStats(c, lv) {
    lv = clamp(Math.round(Number(lv) || 1), 1, SKI_MAX);
    var g = lv - 1;
    var hp = c.hp + (lv >= 4 ? 1 : 0) + (lv >= 7 ? 1 : 0) + (lv >= 10 ? 1 : 0);
    return {
      lv: lv,
      top: +(c.top * (1 + 0.022 * g)).toFixed(1),
      accel: +(c.accel * (1 + 0.030 * g)).toFixed(1),
      steer: +(c.steer * (1 + 0.028 * g)).toFixed(1),
      boostPow: +(1 + 0.030 * g).toFixed(2),
      boostEff: +(1 + 0.050 * g).toFixed(2),
      hp: hp
    };
  }

  /* ══════════════════════════════════════════════════
     무기 10종 (각 Lv.1~5)
     ══════════════════════════════════════════════════ */
  var WEAPONS = [
    { id: 'missile', idx: 0, name: '유도 미사일', icon: '🎯', price: 0, snd: 'missile', color: 0x7df3ff,
      desc: '앞차를 추적하는 기본 유도탄 · 명중 시 스핀', kind: '유도' },
    { id: 'cannon', idx: 1, name: '연발 워터 캐논', icon: '💦', price: 140, snd: 'cannon', color: 0x3fe6ff,
      desc: '빠른 연사 물대포 · 맞으면 계속 감속', kind: '연사' },
    { id: 'mine', idx: 2, name: '후방 수뢰', icon: '💣', price: 220, snd: 'drop', color: 0xff5d6d,
      desc: '뒤에 기뢰를 떨어뜨려 추격자를 스핀', kind: '함정' },
    { id: 'triple', idx: 3, name: '트리플 미사일', icon: '🚀', price: 320, snd: 'missile', color: 0xffa63d,
      desc: '3발(최대 5발) 유도 미사일 동시 발사', kind: '다연장' },
    { id: 'shock', idx: 4, name: '전기 쇼크 웨이브', icon: '⚡', price: 440, snd: 'wave', color: 0xffe14a,
      desc: '주변 라이벌 전원을 감전시켜 감속', kind: '광역' },
    { id: 'flame', idx: 5, name: '화염 어뢰', icon: '🔥', price: 560, snd: 'plasma', color: 0xff7a1c,
      desc: '강한 스핀 + 화염 폭발', kind: '어뢰' },
    { id: 'freeze', idx: 6, name: '빙결탄', icon: '❄️', price: 680, snd: 'arrow', color: 0x9ff3ff,
      desc: '맞으면 1.5초 이상 얼어붙어 감속', kind: '빙결' },
    { id: 'pulse', idx: 7, name: '충격파 펄스', icon: '💥', price: 820, snd: 'boom', color: 0xffffff,
      desc: '360° 주변을 밀쳐내고 감속', kind: '밀치기' },
    { id: 'rail', idx: 8, name: '레일 레이저 빔', icon: '🔴', price: 1000, snd: 'laser', color: 0xff4fd8,
      desc: '전방 직선 관통 레이저', kind: '관통' },
    { id: 'plasma', idx: 9, name: '메가 플라즈마 폭뢰', icon: '🟣', price: 1300, snd: 'plasma', color: 0xc06bff,
      desc: '대형 폭발로 주변을 휩쓰는 궁극 무기', kind: '궁극' }
  ];
  var WMAP = {};
  WEAPONS.forEach(function (w) { WMAP[w.id] = w; });
  var W_MAX = 5;
  /* 무기 강화 비용: 목표 레벨 2..5 기본값 [0,0,80,140,220,340] × 무기 등급 계수 */
  var W_UP_BASE = [0, 0, 80, 140, 220, 340];
  function weaponUpCost(w, targetLv) {
    var base = W_UP_BASE[clamp(targetLv | 0, 1, W_MAX)] || 0;
    return Math.round(base * (1 + w.idx * 0.18) / 10) * 10;
  }
  function wStat(id, lv) {
    lv = clamp(Math.round(Number(lv) || 1), 1, W_MAX);
    var g = lv - 1;
    switch (id) {
      case 'cannon':
        return { dmg: +(0.34 + 0.04 * g).toFixed(2), cd: +(0.26 - 0.015 * g).toFixed(2), speed: 118 + 6 * g, slowT: +(0.5 + 0.08 * g).toFixed(2), slowF: +(0.80 - 0.02 * g).toFixed(2), spin: 0, count: 1 };
      case 'mine':
        return { dmg: +(1 + 0.15 * g).toFixed(2), cd: +(1.35 - 0.06 * g).toFixed(2), spin: +(1.4 + 0.1 * g).toFixed(2), count: 1 + Math.floor(g / 2), speed: 0 };
      case 'triple':
        return { dmg: +(0.85 + 0.1 * g).toFixed(2), cd: +(2.0 - 0.08 * g).toFixed(2), speed: 82 + 7 * g, spin: +(1.1 + 0.08 * g).toFixed(2), count: 3 + Math.floor(g / 2), homing: true };
      case 'shock':
        return { dmg: +(0.5 + 0.1 * g).toFixed(2), cd: +(3.4 - 0.15 * g).toFixed(2), radius: 22 + 3 * g, slowT: +(1.5 + 0.25 * g).toFixed(2), slowF: 0.55, spin: 0.3, count: 0 };
      case 'flame':
        return { dmg: +(1.5 + 0.2 * g).toFixed(2), cd: +(2.8 - 0.1 * g).toFixed(2), speed: 78 + 6 * g, spin: +(1.9 + 0.15 * g).toFixed(2), radius: 6 + 1.2 * g, blast: 0.5, count: 1 };
      case 'freeze':
        return { dmg: +(0.5 + 0.08 * g).toFixed(2), cd: +(2.2 - 0.08 * g).toFixed(2), speed: 108 + 8 * g, slowT: +(1.5 + 0.25 * g).toFixed(2), slowF: 0.35, spin: 0.25, count: 1 + Math.floor(g / 2) };
      case 'pulse':
        return { dmg: +(0.4 + 0.08 * g).toFixed(2), cd: +(3.6 - 0.15 * g).toFixed(2), radius: 14 + 2 * g, push: +(4.2 + 0.7 * g).toFixed(1), slowT: +(1.2 + 0.1 * g).toFixed(2), slowF: 0.7, spin: 0.4, count: 0 };
      case 'rail':
        return { dmg: +(1.2 + 0.22 * g).toFixed(2), cd: +(3.2 - 0.14 * g).toFixed(2), range: 68 + 12 * g, width: +(4.6 + 0.4 * g).toFixed(1), spin: +(0.8 + 0.06 * g).toFixed(2), count: 0 };
      case 'plasma':
        return { dmg: +(1.8 + 0.2 * g).toFixed(2), cd: +(5.0 - 0.2 * g).toFixed(2), speed: 62 + 4 * g, radius: +(11 + 1.3 * g).toFixed(1), spin: +(1.9 + 0.1 * g).toFixed(2), slowT: 1.0, slowF: 0.8, count: 1 };
      default:
        return { dmg: +(1 + 0.15 * g).toFixed(2), cd: +(1.25 - 0.05 * g).toFixed(2), speed: 86 + 8 * g, spin: +(1.32 + 0.10 * g).toFixed(2), count: 1, homing: true };
    }
  }
  function wChips(id, lv) {
    var s = wStat(id, lv), out = [];
    if (s.dmg) out.push('위력 ' + s.dmg);
    out.push('쿨 ' + s.cd + '초');
    if (s.count) out.push('탄수 ' + s.count);
    if (s.radius) out.push('범위 ' + s.radius + 'm');
    if (s.range) out.push('사거리 ' + s.range + 'm');
    if (s.slowT) out.push('감속 ' + s.slowT + '초');
    if (s.spin) out.push('스핀 ' + s.spin + '초');
    return out;
  }

  /* ══════════════════════════════════════════════════
     트랙 3종 (2026-12-24: 밝고 화려한 팔레트 + 중간 기믹)
     ══════════════════════════════════════════════════ */
  var TRACKS = [
    {
      id: 'oasis', name: '오아시스 만', icon: '🏝️', sub: '쨍한 에메랄드 바다 · 황금 피라미드·야자수', themeCls: 'tr-oasis',
      halfW: 12.5, seed: 101,
      pts: [[0, -150], [95, -130], [150, -60], [135, 30], [170, 100], [100, 155], [10, 130], [-60, 150], [-140, 110], [-165, 20], [-120, -70], [-70, -130]],
      rings: [[0.09, 0], [0.29, -4.5], [0.46, 4.5], [0.62, 0], [0.78, -4], [0.93, 4]],
      boxes: [0.15, 0.35, 0.52, 0.68, 0.86],
      ramps: [[0.40, 0], [0.446, 0], [0.70, 2.5], [0.746, 2.5]],
      currents: [[0.04, 0], [0.555, -4.2], [0.815, 4.2]],
      gates: [[0.24, 0.62, 1.45], [0.60, 0.62, 1.8], [0.955, 0.62, 1.6]],
      hazards: [[0.195, 3.6], [0.33, -3.4], [0.565, 3.6], [0.825, -3.2], [0.905, 3.2]],
      theme: {
        sky: [[0, '#2ea8ff'], [0.42, '#79daff'], [0.76, '#d7f7ff'], [1, '#fff8e0']],
        fog: 0xcdf3ff, fogNear: 200, fogFar: 680,
        hemi: [0xffffff, 0x3ec6b8, 1.28], sunCol: 0xfff7d6, sunInt: 1.4, sunDir: [-0.35, 0.42, -0.85],
        sunColor: 0xfff3a0, stars: false, clouds: 0xffffff, neonBuoy: false,
        water: 0x0a5fa2, inner: 0x14e0c4, innerGlow: 0x9ffff0, waveCol: 0xd9ffff, waveOp: 0.42,
        buoyL: 0xff5d6d, buoyR: 0xffffff, ring: 0x2ef0ff, ramp: 0xffd23d, horizon: 0x6cb8d8,
        rails: [0xff4d6d, 0xffffff, 0xffd23d, 0x2ef0ff],
        stand: { roof: 0xff6f61, body: 0x1691b8, trim: 0xffe27a, flags: [0xff4d6d, 0xffd23d, 0x2ef0ff, 0x7dff7a, 0xff8fdf], spot: false }
      }
    },
    {
      id: 'gorge', name: '노을 협곡', icon: '🌅', sub: '화사한 코랄·골드 석양 · 반짝이는 바다·아치 조명', themeCls: 'tr-sunset',
      halfW: 9.5, seed: 207,
      pts: [[-50, -140], [60, -128], [128, -64], [96, 6], [148, 66], [98, 140], [16, 106], [-52, 148], [-130, 112], [-166, 30], [-124, -34], [-150, -98]],
      rings: [[0.12, 0], [0.30, -3.6], [0.46, 3.6], [0.62, 0], [0.80, -3.2], [0.93, 3.2]],
      boxes: [0.19, 0.44, 0.56, 0.735, 0.87],
      ramps: [[0.35, 0], [0.396, 0], [0.665, -2], [0.711, -2]],
      currents: [[0.045, 0], [0.515, 3.2], [0.835, -3.2]],
      gates: [[0.26, 0.62, 1.6], [0.595, 0.62, 1.9], [0.955, 0.62, 1.7]],
      hazards: [[0.155, 3.4], [0.325, -3.2], [0.535, 3.4], [0.755, 3.0], [0.905, -3.0]],
      theme: {
        sky: [[0, '#6a7bff'], [0.34, '#ff8fb0'], [0.60, '#ffb37a'], [0.82, '#ffd98f'], [1, '#fff6d0']],
        fog: 0xffd2b0, fogNear: 180, fogFar: 620,
        hemi: [0xfff0d8, 0x9a7a6a, 1.18], sunCol: 0xffd9a0, sunInt: 1.35, sunDir: [-0.5, 0.28, -0.78],
        sunColor: 0xffe08a, stars: false, clouds: 0xffe4cc, neonBuoy: false,
        water: 0x4f327f, inner: 0xff8f52, innerGlow: 0xffe0a0, waveCol: 0xffe4c0, waveOp: 0.42,
        buoyL: 0xff6a7a, buoyR: 0xfff3d6, ring: 0xffe066, ramp: 0xffc83d, horizon: 0xc06a8a,
        rails: [0xffffff, 0xff5d7a, 0xffd23d, 0x7df3ff],
        stand: { roof: 0xff7a5c, body: 0xd0558a, trim: 0xffe27a, flags: [0xff5d7a, 0xffd23d, 0xffffff, 0xff9f1c, 0x7df3ff], spot: false }
      }
    },
    {
      id: 'harbor', name: '네온 야경 항구', icon: '🌃', sub: '트와일라잇 블루 · 화려한 네온 아치·관중석 서치라이트', themeCls: 'tr-neon',
      halfW: 11.5, seed: 311,
      pts: [[-150, -80], [-60, -140], [60, -135], [148, -85], [164, 8], [112, 88], [14, 98], [-36, 40], [-108, 68], [-170, 22], [-178, -38]],
      rings: [[0.11, 0], [0.28, -4], [0.45, 4], [0.62, 0], [0.80, -3.8], [0.94, 3.8]],
      boxes: [0.19, 0.41, 0.54, 0.735, 0.88],
      ramps: [[0.325, 0], [0.371, 0], [0.655, 2.5], [0.701, 2.5]],
      currents: [[0.05, 0], [0.48, -4.2], [0.815, 4.2]],
      gates: [[0.25, 0.62, 1.6], [0.585, 0.62, 2.0], [0.91, 0.62, 1.8]],
      hazards: [[0.155, 4.0], [0.515, 4.0], [0.765, 3.4], [0.86, -3.4], [0.965, -3.2]],
      theme: {
        sky: [[0, '#1a2a86'], [0.38, '#3f5cd0'], [0.70, '#6f93f5'], [1, '#b3a6ff']],
        fog: 0x4a66d0, fogNear: 210, fogFar: 720,
        hemi: [0xe8f0ff, 0x40508a, 1.55], sunCol: 0xe8f0ff, sunInt: 1.35, sunDir: [0.4, 0.42, -0.82],
        sunColor: 0xf4f8ff, stars: true, clouds: 0, neonBuoy: true,
        water: 0x2150a8, inner: 0x24d6ff, innerGlow: 0xff6fe8, waveCol: 0xc8f6ff, waveOp: 0.5,
        buoyL: 0xff4fd8, buoyR: 0x22e3ff, ring: 0x7df3ff, ramp: 0xffc83d, horizon: 0x30409a,
        rails: [0x22e3ff, 0xff4fd8, 0xffe27a, 0x7dff9a],
        stand: { roof: 0x3b4bd8, body: 0x1b2f7a, trim: 0x22e3ff, flags: [0x22e3ff, 0xff4fd8, 0xffe27a, 0x7dff9a, 0xffffff], spot: true }
      }
    },
    {
      id: 'cherry', name: '벚꽃 수로', icon: '🌸', sub: '분홍 벚꽃 수로 · 붉은 아치 다리·등불', themeCls: 'tr-cherry',
      halfW: 11.5, seed: 419,
      pts: [[-165, -45], [-120, -110], [-30, -140], [65, -135], [140, -85], [168, -8], [138, 62], [72, 108], [8, 96], [-40, 128], [-110, 118], [-165, 78], [-178, 15]],
      rings: [[0.085, 0], [0.265, -3.8], [0.44, 3.8], [0.615, 0], [0.79, -3.6], [0.935, 3.6]],
      boxes: [0.165, 0.355, 0.53, 0.70, 0.875],
      ramps: [[0.335, 0], [0.381, 0], [0.675, 2.2], [0.721, 2.2]],
      currents: [[0.045, 0], [0.50, 3.8], [0.845, -3.8]],
      gates: [[0.225, 0.62, 1.5], [0.575, 0.62, 1.8], [0.915, 0.62, 1.6]],
      hazards: [[0.195, 3.4], [0.405, -3.2], [0.555, 3.4], [0.765, -3.0], [0.895, 3.0]],
      crowd: [0xff6fb5, 0xffffff, 0xffd6ea, 0x7df3ff, 0xffe27a, 0xb388ff, 0xff9fd0, 0x8fe8ff],
      banners: ['🌸 CHERRY CUP', '🚤 GO! GO!', '🌸 SAKURA STREAM', '🏮 FESTIVAL'],
      theme: {
        sky: [[0, '#4aa8ff'], [0.36, '#a6dcff'], [0.64, '#ffcfe8'], [0.84, '#ffe3ef'], [1, '#fff8fb']],
        fog: 0xffe6f2, fogNear: 200, fogFar: 680,
        hemi: [0xffffff, 0xffb8d8, 1.3], sunCol: 0xfff2f8, sunInt: 1.35, sunDir: [-0.35, 0.44, -0.82],
        sunColor: 0xfff0f4, stars: false, clouds: 0xffffff, neonBuoy: false,
        water: 0x2a79c8, inner: 0x37cfe8, innerGlow: 0xff9fd0, waveCol: 0xffffff, waveOp: 0.46,
        buoyL: 0xff6fb5, buoyR: 0xffffff, ring: 0xff8fd0, ramp: 0xffd23d, horizon: 0xd88fbc,
        rails: [0xff6fb5, 0xffffff, 0x7df3ff, 0xffe27a],
        stand: { roof: 0xff8fbf, body: 0xc84a8c, trim: 0xfff0f8, flags: [0xff6fb5, 0xffffff, 0x7df3ff, 0xffe27a, 0xb388ff], spot: false }
      }
    },
    {
      id: 'glacier', name: '빙하 피오르드', icon: '🧊', sub: '눈부신 얼음 협곡 · 빙산·얼음 아치', themeCls: 'tr-glacier',
      halfW: 10.2, seed: 523,
      pts: [[0, -150], [88, -136], [158, -72], [152, 18], [112, 94], [34, 142], [-50, 112], [-118, 138], [-170, 68], [-150, -22], [-96, -94], [-58, -142]],
      rings: [[0.10, 0], [0.275, -3.4], [0.45, 3.4], [0.62, 0], [0.79, -3.4], [0.93, 3.4]],
      boxes: [0.175, 0.36, 0.535, 0.705, 0.87],
      ramps: [[0.345, 0], [0.391, 0], [0.665, -2], [0.711, -2]],
      currents: [[0.05, 0], [0.505, -3.4], [0.835, 3.4]],
      gates: [[0.235, 0.62, 1.55], [0.585, 0.62, 1.9], [0.915, 0.62, 1.7]],
      hazards: [[0.155, 3.2], [0.405, 3.0], [0.555, -3.2], [0.76, 3.0], [0.895, -3.0]],
      crowd: [0x3a9bff, 0xffffff, 0x9ff6ff, 0xa8c8ff, 0xffe27a, 0x7dffd8, 0xd6f3ff, 0x8f8fff],
      banners: ['🧊 FROST CUP', '🚤 GO! GO!', '❄️ GLACIER FJORD', '🧊 ICE SPEED'],
      theme: {
        sky: [[0, '#2f9bff'], [0.38, '#7fd0ff'], [0.72, '#d6f3ff'], [1, '#ffffff']],
        fog: 0xdff4ff, fogNear: 200, fogFar: 700,
        hemi: [0xffffff, 0x8fd8f0, 1.32], sunCol: 0xeaf8ff, sunInt: 1.35, sunDir: [0.35, 0.42, -0.84],
        sunColor: 0xffffff, stars: false, clouds: 0xffffff, neonBuoy: false,
        water: 0x1c63b0, inner: 0x55dcff, innerGlow: 0xffffff, waveCol: 0xffffff, waveOp: 0.5,
        buoyL: 0x3a9bff, buoyR: 0xffffff, ring: 0x9ff6ff, ramp: 0xffe066, horizon: 0x9fd4f0,
        rails: [0x3a9bff, 0xffffff, 0x9ff6ff, 0xffe27a],
        stand: { roof: 0x4f9bff, body: 0x2a58b8, trim: 0xd8f6ff, flags: [0x3a9bff, 0xffffff, 0x9ff6ff, 0xb388ff, 0xffe27a], spot: false }
      }
    },
    {
      id: 'volcano', name: '골드 볼케이노', icon: '🌋', sub: '황금 용암 화산섬 · 금빛 폭포·보물 기둥', themeCls: 'tr-volcano',
      halfW: 12.0, seed: 631,
      pts: [[10, -150], [100, -122], [154, -55], [132, 14], [166, 80], [100, 136], [20, 116], [-45, 146], [-120, 106], [-166, 36], [-140, -44], [-80, -120]],
      rings: [[0.09, 0], [0.27, -4.2], [0.445, 4.2], [0.62, 0], [0.795, -4.0], [0.935, 4.0]],
      boxes: [0.17, 0.35, 0.53, 0.70, 0.875],
      ramps: [[0.325, 0], [0.371, 0], [0.675, 2.4], [0.721, 2.4]],
      currents: [[0.045, 0], [0.50, 4.2], [0.845, -4.2]],
      gates: [[0.23, 0.62, 1.5], [0.58, 0.62, 1.95], [0.915, 0.62, 1.65]],
      hazards: [[0.155, 3.8], [0.405, 3.6], [0.555, -3.8], [0.765, 3.4], [0.895, -3.4]],
      crowd: [0xffd23d, 0xff5d2e, 0xffffff, 0xffe27a, 0xff8f3d, 0x7dff9a, 0xffb347, 0xfff0a0],
      banners: ['🌋 GOLD CUP', '🚤 GO! GO!', '🔥 GOLD VOLCANO', '🌋 LAVA RUSH'],
      theme: {
        sky: [[0, '#1f7dff'], [0.30, '#4fa8ff'], [0.46, '#7fc8ff'], [0.486, '#a8dcff'], [0.4995, '#ffd98a'], [0.56, '#ff9a3d'], [0.72, '#b8482a'], [1, '#3a1a2a']],
        fog: 0xffd58a, fogNear: 190, fogFar: 660,
        hemi: [0xfff4d0, 0x7a4a5a, 1.26], sunCol: 0xffe0a0, sunInt: 1.4, sunDir: [0.42, 0.36, -0.82],
        sunColor: 0xffe066, stars: false, clouds: 0xffe6c0, neonBuoy: false,
        water: 0x4a2a52, inner: 0xffb42e, innerGlow: 0xfff7b0, waveCol: 0xfff3c0, waveOp: 0.5,
        buoyL: 0xff5d2e, buoyR: 0xffe27a, ring: 0xffd23d, ramp: 0xffd23d, horizon: 0xb86a5a,
        rails: [0xffd23d, 0xff5d2e, 0xffffff, 0xffe27a],
        stand: { roof: 0xffb02e, body: 0xb8451f, trim: 0xfff0a0, flags: [0xffd23d, 0xff5d2e, 0xffffff, 0xff8f3d, 0xffe27a], spot: false }
      }
    }
  ];

  /* 🏆 토너먼트 — 3트랙 컵 2종(클래식 · 축제) + 6트랙 통합 월드컵 */
  var CUPS = [
    { id: 'classic', name: '클래식 3트랙 컵', icon: '🏝️', tracks: ['oasis', 'gorge', 'harbor'], bonus: [300, 150, 80], desc: '오아시스 만 → 노을 협곡 → 네온 야경 항구' },
    { id: 'festival', name: '축제 3트랙 컵', icon: '🌸', tracks: ['cherry', 'glacier', 'volcano'], bonus: [300, 150, 80], desc: '벚꽃 수로 → 빙하 피오르드 → 골드 볼케이노' },
    { id: 'world', name: '6트랙 월드컵', icon: '🌍', tracks: ['oasis', 'cherry', 'gorge', 'glacier', 'harbor', 'volcano'], bonus: [600, 300, 150], desc: '전 6트랙 통합 6연전' }
  ];
  function cupById(id) { for (var ci = 0; ci < CUPS.length; ci++) if (CUPS[ci].id === id) return CUPS[ci]; return CUPS[0]; }
  var CUP_TRACKS = ['oasis', 'gorge', 'harbor'];
  var CUP_POINTS = [10, 6, 4, 2, 1, 0];
  var CUP_BONUS = [300, 150, 80];

  var AI_CRAFT = ['hydroplane', 'kestrel', 'offshore', 'hydroplane', 'kestrel'];
  var AI_LABEL = ['썬더', '타이푼', '블레이즈', '네온', '프로스트'];
  var AI_COL = [0xff5d5d, 0x34d399, 0xb388ff, 0xff9f1c, 0xff6fb5];
  var AI_JACKET = [0xffe14a, 0x22e3ff, 0xff9f1c, 0xb388ff, 0x34d399];
  var AI_SKILL = [0.96, 0.93, 0.905, 0.885, 0.86];
  var AI_WEAPON = ['missile', 'cannon', 'triple', 'freeze', 'shock'];
  var AI_WLV = [2, 2, 1, 2, 1];
  var HSAudio = (function () {
    var AC = window.AudioContext || window.webkitAudioContext;
    var BPM = 152, STEP = 60 / BPM / 4, LOOP = 64;
    var ctx = null, bus = null, energyBus = null, leadDelay = null, delayFb = null, delayWet = null;
    var timer = 0, nextTime = 0, stepIdx = 0;
    var unlocked = false, want = false, failed = false;
    var energy = 0, energyTarget = 0;
    var counts = { steps: 0, notes: 0, kicks: 0, snares: 0, hats: 0, bass: 0, leads: 0 };
    var eng = null, engWant = false, engRatio = 0, engBoost = 0;

    var BASS_ROOT = [50, 47, 43, 45];
    var BASS_PAT = [0, 12, 0, 12, 0, 7, 12, 7];
    var KICK_PAT = [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0];
    var SNARE_PAT = [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0];
    var LEAD_SEQ = [
      [74, 0, 76, 78, 81, 0, 78, 76, 74, 0, 69, 0, 74, 0, 78, 0],
      [71, 0, 74, 76, 78, 0, 76, 74, 71, 0, 66, 0, 71, 0, 74, 0],
      [67, 0, 71, 74, 79, 0, 78, 76, 74, 0, 71, 0, 74, 0, 79, 0],
      [69, 0, 73, 76, 81, 0, 79, 76, 73, 0, 69, 0, 76, 0, 81, 0]
    ];
    var CHORDS = [[62, 66, 69], [59, 62, 66], [55, 59, 62], [57, 61, 64]];
    var ARP_SEQ = [
      [74, 78, 81, 86, 81, 78, 74, 78, 81, 86, 90, 86, 81, 78, 74, 78],
      [71, 74, 78, 83, 78, 74, 71, 74, 78, 83, 86, 83, 78, 74, 71, 74],
      [67, 71, 74, 79, 74, 71, 67, 71, 74, 79, 83, 79, 74, 71, 67, 71],
      [69, 73, 76, 81, 76, 73, 69, 73, 76, 81, 85, 81, 76, 73, 69, 73]
    ];

    function midiHz(n) { return 440 * Math.pow(2, (n - 69) / 12); }
    function readCfg() {
      try {
        if (window.DGSound && window.DGSound.getSettings) {
          var s = window.DGSound.getSettings();
          var muted = window.DGSound.isMuted ? window.DGSound.isMuted() : !!s.mute;
          return { mute: !!muted, vol: Number(s.vol) };
        }
      } catch (e) {}
      return { mute: false, vol: 0.7 };
    }
    function startEngine() {
      if (eng || !ctx) return;
      try {
        eng = {};
        eng.osc1 = ctx.createOscillator(); eng.osc1.type = 'sawtooth';
        eng.osc2 = ctx.createOscillator(); eng.osc2.type = 'triangle';
        eng.filt = ctx.createBiquadFilter(); eng.filt.type = 'lowpass'; eng.filt.frequency.value = 420; eng.filt.Q.value = 1.1;
        eng.gain = ctx.createGain(); eng.gain.gain.value = 0.0001;
        eng.osc1.connect(eng.filt); eng.osc2.connect(eng.filt); eng.filt.connect(eng.gain); eng.gain.connect(ctx.destination);
        eng.osc1.frequency.value = 70; eng.osc2.frequency.value = 35;
        eng.osc1.start(); eng.osc2.start();
        var len = Math.floor(ctx.sampleRate * 1.0);
        var buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.5;
        eng.noise = ctx.createBufferSource(); eng.noise.buffer = buf; eng.noise.loop = true;
        eng.nfilt = ctx.createBiquadFilter(); eng.nfilt.type = 'bandpass'; eng.nfilt.frequency.value = 950; eng.nfilt.Q.value = 0.7;
        eng.ngain = ctx.createGain(); eng.ngain.gain.value = 0.0001;
        eng.noise.connect(eng.nfilt); eng.nfilt.connect(eng.ngain); eng.ngain.connect(ctx.destination);
        eng.noise.start();
      } catch (e) { eng = null; }
    }
    function ensure() {
      if (ctx) {
        if (ctx.state === 'suspended' && unlocked) { try { ctx.resume(); } catch (e) {} }
        return ctx;
      }
      if (failed || !AC) { failed = true; return null; }
      try {
        ctx = new AC();
        bus = ctx.createGain(); bus.gain.value = 0.0001; bus.connect(ctx.destination);
        energyBus = ctx.createGain(); energyBus.gain.value = 0.0001; energyBus.connect(bus);
        leadDelay = ctx.createDelay(0.8); leadDelay.delayTime.value = STEP * 3;
        delayFb = ctx.createGain(); delayFb.gain.value = 0.24;
        delayWet = ctx.createGain(); delayWet.gain.value = 0.14;
        leadDelay.connect(delayFb); delayFb.connect(leadDelay);
        leadDelay.connect(delayWet); delayWet.connect(bus);
        startEngine();
      } catch (e) { failed = true; ctx = null; bus = null; }
      return ctx;
    }
    function tone(dest, t, type, f0, f1, dur, peak, att) {
      try {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(f0, t);
        if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
        var a = att == null ? 0.006 : att;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
        g.gain.exponentialRampToValueAtTime(0.0001, t + a + dur);
        o.connect(g); g.connect(dest);
        o.start(t); o.stop(t + a + dur + 0.03);
        counts.notes++;
      } catch (e) {}
    }
    function noise(dest, t, dur, type, freq, q, peak, att) {
      try {
        var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
        var buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.2);
        var src = ctx.createBufferSource(); src.buffer = buf;
        var f = ctx.createBiquadFilter(); f.type = type || 'highpass'; f.frequency.value = freq || 7000; if (q) f.Q.value = q;
        var g = ctx.createGain();
        var a = att == null ? 0.003 : att;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
        g.gain.exponentialRampToValueAtTime(0.0001, t + a + dur);
        src.connect(f); f.connect(g); g.connect(dest);
        src.start(t); src.stop(t + a + dur + 0.02);
      } catch (e) {}
    }
    function kick(t, v) {
      counts.kicks++;
      try {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(158, t);
        o.frequency.exponentialRampToValueAtTime(44, t + 0.12);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.6 * v, t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.19);
        o.connect(g); g.connect(bus);
        o.start(t); o.stop(t + 0.22);
        counts.notes++;
      } catch (e) {}
    }
    function snare(t) {
      counts.snares++;
      noise(bus, t, 0.13, 'bandpass', 1900, 0.9, 0.28);
      tone(bus, t, 'triangle', 224, 150, 0.09, 0.13, 0.004);
    }
    function hat(t, open) {
      counts.hats++;
      noise(bus, t, open ? 0.15 : 0.035, 'highpass', 7200, 0.7, 0.07, 0.002);
    }
    function bass(t, hz, dur) {
      counts.bass++;
      try {
        var o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(hz, t);
        f.type = 'lowpass'; f.Q.value = 4.5;
        var cut = 400 + energy * 900;
        f.frequency.setValueAtTime(cut * 1.9, t);
        f.frequency.exponentialRampToValueAtTime(Math.max(120, cut * 0.55), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.23, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(f); f.connect(g); g.connect(bus);
        o.start(t); o.stop(t + dur + 0.02);
        var o2 = ctx.createOscillator(), g2 = ctx.createGain();
        o2.type = 'sine'; o2.frequency.setValueAtTime(hz, t);
        g2.gain.setValueAtTime(0.0001, t);
        g2.gain.exponentialRampToValueAtTime(0.15, t + 0.006);
        g2.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o2.connect(g2); g2.connect(bus);
        o2.start(t); o2.stop(t + dur + 0.02);
        counts.notes += 2;
      } catch (e) {}
    }
    function lead(t, hz, dur) {
      counts.leads++;
      try {
        var o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
        o.type = 'square'; o.frequency.setValueAtTime(hz, t);
        o2.type = 'triangle'; o2.frequency.setValueAtTime(hz, t);
        f.type = 'lowpass'; f.frequency.setValueAtTime(2500 + energy * 1400, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.08, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(f); o2.connect(f); f.connect(g);
        g.connect(bus); g.connect(leadDelay);
        o.start(t); o2.start(t); o.stop(t + dur + 0.03); o2.stop(t + dur + 0.03);
        counts.notes += 2;
      } catch (e) {}
    }
    function stab(t, notes) {
      for (var i = 0; i < notes.length; i++) tone(bus, t, 'triangle', midiHz(notes[i]), 0, 0.085, 0.04, 0.006);
    }
    function energyHit(t, hz) { tone(energyBus, t, 'square', hz, 0, 0.06, 0.07, 0.004); }

    function scheduleStep(idx, t) {
      var s = idx % LOOP, bar = Math.floor(s / 16), b = s % 16;
      counts.steps++;
      if (KICK_PAT[b]) kick(t, b === 0 ? 1 : 0.86);
      if (SNARE_PAT[b]) snare(t);
      if (b % 2 === 0) hat(t, false);
      else if (energy > 0.35) noise(energyBus, t, 0.03, 'highpass', 8200, 0.7, 0.07, 0.002);
      if (b === 14 && bar % 2 === 1) hat(t, true);
      if (b % 2 === 0) {
        var bp = BASS_PAT[b >> 1];
        bass(t, midiHz(BASS_ROOT[bar] + bp), b === 0 ? 0.2 : 0.15);
      }
      var ln = LEAD_SEQ[bar][b];
      if (ln) lead(t, midiHz(ln), 0.13);
      if (b === 3 || b === 11) stab(t, CHORDS[bar]);
      var an = ARP_SEQ[bar][b];
      if (an) energyHit(t, midiHz(an));
    }

    function tick() {
      if (!ctx) return;
      var cfg = readCfg();
      var muted = cfg.mute || cfg.vol <= 0;
      var now = ctx.currentTime;
      try {
        var vf = Math.pow(cfg.vol, 1.5);
        bus.gain.setTargetAtTime(muted ? 0 : vf * 1.06 * (1 + energy * 0.14), now, 0.025);
        energyBus.gain.setTargetAtTime(muted ? 0 : Math.max(0, energy) * 0.85 * vf * 0.68, now, 0.05);
      } catch (e) { var vf = 1; }
      var paused = (window.Arcade && Arcade.isPaused && Arcade.isPaused()) || (typeof document !== 'undefined' && document.hidden);
      if (eng) {
        try {
          var sr = clamp(engRatio, 0, 1.35);
          var f = 56 + sr * 118 + engBoost * 26;
          eng.osc1.frequency.setTargetAtTime(f, now, 0.05);
          eng.osc2.frequency.setTargetAtTime(f * 0.5, now, 0.05);
          eng.filt.frequency.setTargetAtTime(240 + sr * 760 + engBoost * 520, now, 0.06);
          var vv = Math.pow(Math.max(0, cfg.vol), 1.5);
          var eg = (muted || paused || !engWant) ? 0.0001 : Math.max(0.0001, (0.028 + 0.055 * sr + engBoost * 0.035) * vv);
          eng.gain.gain.setTargetAtTime(eg, now, 0.07);
          var ng = (muted || paused || !engWant) ? 0.0001 : Math.max(0.0001, (0.012 + 0.05 * sr + engBoost * 0.035) * vv);
          eng.ngain.gain.setTargetAtTime(ng, now, 0.08);
        } catch (e) {}
      }
      if (paused) { nextTime = 0; return; }
      if (!want || muted) { nextTime = 0; return; }
      if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
      if (!nextTime || nextTime < now - 0.25) nextTime = now + 0.06;
      var guard = 0;
      while (nextTime < now + 0.17 && guard++ < 6) {
        scheduleStep(stepIdx, Math.max(now + 0.01, nextTime));
        stepIdx++; nextTime += STEP;
      }
    }
    function startTimer() { if (!timer) timer = setInterval(tick, 32); }
    function stopTimer() { if (timer) { clearInterval(timer); timer = 0; } }

    function unlockAudio() {
      unlocked = true;
      ensure();
      try { if (ctx && ctx.state === 'suspended') { var pr = ctx.resume(); if (pr && pr.catch) pr.catch(function () {}); } } catch (e) {}
      if (want) startTimer();
    }
    function update(active, eTarget) {
      energyTarget = clamp(eTarget || 0, 0, 1);
      energy += (energyTarget - energy) * 0.10;
      if (!unlocked || failed) return;
      want = !!active;
      if (want) { ensure(); startTimer(); }
      else {
        if (timer) stopTimer();
        nextTime = 0;
        try { if (bus && ctx) bus.gain.setTargetAtTime(0, ctx.currentTime, 0.06); } catch (e) {}
      }
    }
    function setEngine(on, ratio, boost) {
      engWant = !!on; engRatio = ratio || 0; engBoost = boost || 0;
    }
    function destroy() {
      stopTimer();
      want = false; unlocked = false; nextTime = 0; energy = 0; energyTarget = 0;
      engWant = false;
      if (ctx) { try { ctx.close(); } catch (e) {} }
      ctx = null; bus = null; energyBus = null; leadDelay = null; delayFb = null; delayWet = null; eng = null;
    }
    function state() {
      var cfg = readCfg();
      return {
        unlocked: unlocked, failed: failed, timer: !!timer, want: want, energy: +energy.toFixed(2),
        ctxState: ctx ? ctx.state : 'none', busGain: bus ? +bus.gain.value.toFixed(4) : 0,
        mute: cfg.mute, vol: cfg.vol, steps: counts.steps, notes: counts.notes,
        kicks: counts.kicks, snares: counts.snares, hats: counts.hats, bass: counts.bass, leads: counts.leads, bpm: BPM,
        eng: !!eng, engWant: engWant, engRatio: +engRatio.toFixed(2), engBoost: +engBoost.toFixed(2)
      };
    }
    return { unlock: unlockAudio, update: update, setEngine: setEngine, destroy: destroy, state: state };
  })();


  /* ══════════════════════════════════════════════════
     스타일 (게임 전용 · 기존 css/style.css는 건드리지 않는다)
     ══════════════════════════════════════════════════ */
  function injectStyle() {
    if (document.getElementById('hs-style')) return;
    var st = document.createElement('style');
    st.id = 'hs-style';
    st.textContent = [
      '.hs-root{width:100%;display:flex;flex-direction:column;align-items:center;gap:10px}',
      '.hs-stage-wrap{position:relative;width:100%;max-width:960px;aspect-ratio:960/600;border-radius:14px;overflow:hidden;border:4px solid #10206a;box-shadow:0 0 0 2px rgba(140,190,255,.5),0 16px 32px rgba(0,0,0,.45);background:#071228;touch-action:none}',
      '.hs-stage-wrap.hs-overlay-mode{aspect-ratio:auto;min-height:0}',
      '.hs-stage-wrap.hs-overlay-mode .hs-canvas{position:absolute;inset:0;width:100%;height:100%}',
      '.hs-canvas{width:100%;height:100%;display:block;touch-action:none}',
      '.hs-banner{position:absolute;left:50%;top:30%;transform:translate(-50%,-50%) scale(.86);opacity:0;pointer-events:none;font-weight:900;font-size:clamp(20px,4.2vw,38px);letter-spacing:-.01em;color:#fff;text-align:center;text-shadow:0 0 18px rgba(34,227,255,.9),0 4px 0 rgba(0,20,40,.6);transition:opacity .14s ease,transform .14s ease;white-space:nowrap;z-index:4;max-width:94%}',
      '.hs-banner.show{opacity:1;transform:translate(-50%,-50%) scale(1)}',
      '.hs-banner.count{top:42%;font-size:clamp(54px,12vw,104px);color:#ffe27a;text-shadow:0 0 28px rgba(255,190,60,.95),0 6px 0 rgba(60,30,0,.55)}',
      '.hs-banner.go{top:42%;color:#a9ffdc;text-shadow:0 0 24px rgba(52,245,165,.95),0 4px 0 rgba(0,32,20,.55)}',
      '.hs-banner.warn{color:#ffd0d8;text-shadow:0 0 18px rgba(255,77,109,.95),0 4px 0 rgba(60,0,20,.55)}',
      '.hs-banner.pick{color:#e3fff5;font-size:clamp(16px,3vw,24px)}',
      '.hs-minimap{position:absolute;right:8px;top:8px;width:clamp(76px,13%,124px);aspect-ratio:1/1;border-radius:12px;background:rgba(6,14,44,.62);border:2px solid rgba(150,210,255,.6);box-shadow:0 4px 10px rgba(0,0,0,.35);pointer-events:none;z-index:3}',
      /* 🎯⚡ 하늘 HUD (hs5) — 무기 쿨다운·부스트 게이지를 캔버스 안 하늘 상단(왼쪽) 반투명 바에 표시. 미니맵(오른쪽 위)과 겹치지 않게 그 왼쪽까지만 사용 */
      '.hs-skyhud{position:absolute;left:8px;top:8px;z-index:4;display:flex;align-items:stretch;gap:6px;max-width:calc(100% - 8px - clamp(76px,13%,124px) - 22px);pointer-events:none;font-family:var(--mono);--hs-sk-fs:12.5px;--hs-sk-bar-h:10px;--hs-sk-bar-max:170px;--hs-sk-bar-min:46px}',
      '.hs-skyitem{display:flex;align-items:center;gap:5px;min-width:0;flex:0 1 auto;padding:4px 10px;border-radius:999px;background:linear-gradient(180deg,rgba(16,34,96,.80) 0%,rgba(8,20,62,.74) 100%);border:1.5px solid rgba(170,220,255,.80);box-shadow:0 2px 8px rgba(4,10,40,.42),inset 0 1px 0 rgba(255,255,255,.22);color:#fff}',
      '.hs-skylbl{flex:none;font-weight:900;font-size:var(--hs-sk-fs);line-height:1.15;letter-spacing:.01em;color:#ffe27a;white-space:nowrap;text-shadow:0 1px 2px rgba(0,10,30,.85)}',
      '.hs-skyval{flex:none;font-weight:900;font-size:var(--hs-sk-fs);line-height:1.15;color:#fff;white-space:nowrap;text-shadow:0 1px 2px rgba(0,10,30,.85);font-variant-numeric:tabular-nums}',
      '.hs-skybar{flex:1 1 auto;min-width:var(--hs-sk-bar-min);max-width:var(--hs-sk-bar-max);width:clamp(46px,9vw,170px);height:var(--hs-sk-bar-h);border-radius:999px;background:rgba(255,255,255,.24);box-shadow:inset 0 1px 2px rgba(0,10,40,.5);overflow:hidden}',
      '.hs-skyfill{display:block;height:100%;width:100%;border-radius:999px}',
      '.hs-skyweapon .hs-skyfill{background:linear-gradient(90deg,#7dff9a,#22e3ff)}',
      '.hs-skyboost .hs-skyfill{width:30%;background:linear-gradient(90deg,#38bdf8,#22c55e 52%,#fbbf24)}',
      '.hs-stage-wrap.hs-overlay-mode .hs-skyhud,.hs-stage-wrap.hs-sky-off .hs-skyhud{display:none}',
      '.hs-stage-wrap.hs-cw-xs .hs-skyhud{left:6px;top:6px;width:calc(100% - 6px - 76px - 16px);max-width:calc(100% - 6px - 76px - 16px);flex-direction:column;align-items:stretch;gap:3px;--hs-sk-fs:10.5px;--hs-sk-bar-h:8px;--hs-sk-bar-min:40px}',
      '.hs-stage-wrap.hs-cw-xs .hs-skyitem{padding:3px 9px;gap:4px}',
      '.hs-stage-wrap.hs-cw-xs .hs-skybar{width:auto}',
      '.hs-stage-wrap.hs-cw-sm .hs-skyhud{--hs-sk-fs:10.5px;--hs-sk-bar-h:8px;--hs-sk-bar-max:110px}',
      '.hs-stage-wrap.hs-cw-sm .hs-skyitem{padding:3px 8px;gap:4px}',
      '.hs-stage-wrap.hs-cw-md .hs-skyhud{--hs-sk-fs:12.5px;--hs-sk-bar-h:10px;--hs-sk-bar-max:170px}',
      /* 좁은 화면(≤680px)에서 HUD 필이 두 줄로 접힐 때 코인 필 혼자 길게 늘어나지 않게 가운데 컴팩트하게 */
      '@media (max-width:680px){.game-shell > .hud.game-hudbar .pill.hs-coinpill,body.in-game .game-shell > .hud.game-hudbar .pill.hs-coinpill{flex:0 1 auto}}',
      '.hs-stage-wrap.hs-overlay-mode .hs-minimap{display:none}',
      '.hs-stage-wrap.hs-overlay-mode ~ .hs-controls{display:none}',
      '.hs-stage-wrap.hs-overlay-mode .hs-banner{display:none}',
      '.hs-overlay{position:absolute;inset:0;z-index:6;display:none;flex-direction:column;align-items:center;justify-content:flex-start;gap:5px;padding:clamp(7px,1.1vw,12px) clamp(8px,1.4vw,14px);background:linear-gradient(180deg,rgba(12,24,74,.86),rgba(8,20,64,.94));color:#fff;text-align:center}',
      '.hs-overlay.show{display:flex;animation:fadeIn .18s ease}',
      '.hs-stage-wrap.hs-overlay-mode .hs-overlay{position:relative;inset:auto;width:100%}',
      '.hs-overlay.result{justify-content:center;gap:6px}',
      '.hs-ovtitle{margin:0;font-size:clamp(18px,3vw,28px);font-weight:900;line-height:1.15;color:#fff;text-shadow:0 0 14px rgba(34,227,255,.6)}',
      '.hs-ovsub{margin:0;font-size:clamp(11px,1.45vw,13px);color:#cfeaff;line-height:1.4}',
      '.hs-coins{color:#ffe27a}',
      /* ── 🪙 코인 배지 (상단 HUD 실시간 + 선택화면 큰 배지) ── */
      '.hs-coinpill{position:relative;overflow:visible}',
      '.game-shell > .hud.game-hudbar .pill.hs-coinpill,body.in-game .game-shell > .hud.game-hudbar .pill.hs-coinpill{background:linear-gradient(180deg,#fff6c8 0%,#ffd85a 46%,#ffab24 100%);border-color:#7a3c00;box-shadow:0 2px 0 #7a3c00,0 0 16px rgba(255,196,60,.6)}',
      '.game-shell > .hud.game-hudbar .pill.hs-coinpill .lbl,body.in-game .game-shell > .hud.game-hudbar .pill.hs-coinpill .lbl{color:#6d3500}',
      '.game-shell > .hud.game-hudbar .pill.hs-coinpill .val,body.in-game .game-shell > .hud.game-hudbar .pill.hs-coinpill .val{color:#341700;text-shadow:0 1px 0 rgba(255,255,255,.65)}',
      '.pill.hs-coinpill.bump{animation:hsCoinBump .5s ease}',
      '@keyframes hsCoinBump{0%{transform:scale(1)}28%{transform:scale(1.14);filter:brightness(1.25)}100%{transform:scale(1)}}',
      '.hs-coinpop{position:absolute;right:4px;top:-15px;font-family:var(--mono);font-size:15px;font-weight:900;color:#fff7c2;text-shadow:0 0 8px rgba(255,170,40,.95),0 2px 0 #7a3c00;opacity:0;pointer-events:none;white-space:nowrap;z-index:5}',
      '.hs-coinpop.show{animation:hsCoinPop .8s ease-out forwards}',
      '@keyframes hsCoinPop{0%{opacity:0;transform:translateY(8px) scale(.8)}18%{opacity:1;transform:translateY(0) scale(1.15)}70%{opacity:1}100%{opacity:0;transform:translateY(-14px) scale(1)}}',
      '.hs-coinbanner{display:flex;align-items:center;justify-content:center;gap:10px;margin:2px auto 2px;padding:7px 22px 7px 16px;border-radius:999px;background:linear-gradient(180deg,#fff8cf 0%,#ffe066 40%,#ffb52e 100%);border:3px solid #7a3c00;box-shadow:0 4px 0 #7a3c00,0 8px 18px rgba(255,170,40,.4),inset 0 2px 0 rgba(255,255,255,.75);color:#341700;line-height:1;max-width:100%;flex:0 0 auto}',
      '.hs-coinbanner .hs-coinic{font-size:clamp(24px,3.6vw,36px);line-height:1}',
      '.hs-coinbanner .hs-coinlbl{font-size:clamp(13px,1.9vw,18px);font-weight:900;letter-spacing:-.01em;color:#5a2a00;white-space:nowrap}',
      '.hs-coinbanner .hs-coinval{font-family:var(--mono);font-size:clamp(26px,4.4vw,44px);font-weight:900;color:#2a1200;text-shadow:0 1px 0 rgba(255,255,255,.7);font-variant-numeric:tabular-nums;line-height:1.05}',
      '.hs-coinbanner .hs-coinunit{font-size:clamp(12px,1.6vw,15px);font-weight:900;color:#5a2a00}',
      '.hs-coinbanner.pulse{animation:hsCoinBump .55s ease}',
      /* ── 토너먼트 컵 선택 ── */
      '.hs-cupsel{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;width:100%;max-width:900px}',
      '.hs-cupbtn{display:flex;flex-direction:column;align-items:center;gap:1px;padding:6px 8px;border-radius:12px;border:2px solid rgba(150,190,255,.34);background:rgba(255,255,255,.09);color:#fff;font:inherit;cursor:pointer;min-width:0;text-align:center}',
      '.hs-cupbtn:hover{background:rgba(255,255,255,.17)}',
      '.hs-cupbtn.sel{border-color:#ffe27a;background:linear-gradient(180deg,rgba(255,226,122,.3),rgba(255,200,61,.1));box-shadow:0 0 0 2px rgba(255,226,122,.3)}',
      '.hs-cupbtn .ci{font-size:clamp(18px,2.6vw,24px);line-height:1.1}',
      '.hs-cupbtn b{font-size:clamp(11px,1.45vw,13.5px);font-weight:900;line-height:1.2;white-space:nowrap}',
      '.hs-cupbtn small{font-size:clamp(9px,1.1vw,10.5px);color:#cfe2fa;line-height:1.3;white-space:nowrap}',
      '.hs-tabs{display:flex;gap:6px;justify-content:center;flex-wrap:wrap;width:100%;max-width:900px}',
      '.hs-tab{padding:7px 16px;min-height:38px;border-radius:999px;border:2px solid rgba(150,200,255,.4);background:rgba(255,255,255,.09);color:#dcecff;font:inherit;font-weight:900;font-size:clamp(12px,1.5vw,14px);cursor:pointer;white-space:nowrap}',
      '.hs-tab:hover{background:rgba(255,255,255,.18)}',
      '.hs-tab.sel{background:linear-gradient(180deg,#ffe88f,#ffb52e);border-color:#fff3c4;color:#2a1602;box-shadow:0 3px 0 #94500a}',
      '.hs-tab b{font-weight:900}',
      '.hs-sec{width:100%;max-width:900px;display:flex;flex-direction:column;gap:4px}',
      '.hs-seclbl{margin:0;font-size:clamp(11px,1.45vw,12.5px);font-weight:900;color:#ffe27a;text-align:left;font-family:var(--mono);letter-spacing:.01em}',
      '.hs-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}',
      '.hs-card{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;padding:6px 9px;border-radius:12px;background:rgba(255,255,255,.09);border:2px solid rgba(150,190,255,.34);color:#fff;cursor:pointer;font:inherit;transition:transform .1s,border-color .1s,background .1s;min-width:0}',
      '.hs-card:hover{background:rgba(255,255,255,.17)}',
      '.hs-card.sel{border-color:#ffe27a;background:linear-gradient(180deg,rgba(255,226,122,.26),rgba(255,200,61,.08));box-shadow:0 0 0 2px rgba(255,226,122,.28)}',
      '.hs-card.locked{opacity:.95}',
      '.hs-card.tr-oasis{background-image:linear-gradient(150deg,rgba(24,214,196,.55),rgba(8,64,120,.5))}',
      '.hs-card.tr-sunset{background-image:linear-gradient(150deg,rgba(255,132,92,.6),rgba(120,40,120,.5))}',
      '.hs-card.tr-neon{background-image:linear-gradient(150deg,rgba(80,110,250,.65),rgba(16,18,84,.6))}',
      '.hs-card.tr-cherry{background-image:linear-gradient(150deg,rgba(255,150,200,.66),rgba(140,70,180,.48))}',
      '.hs-card.tr-glacier{background-image:linear-gradient(150deg,rgba(110,215,255,.66),rgba(40,90,190,.5))}',
      '.hs-card.tr-volcano{background-image:linear-gradient(150deg,rgba(255,180,60,.68),rgba(190,60,30,.55))}',
      '.hs-card .hs-ci{font-size:clamp(17px,2.6vw,24px);line-height:1.1}',
      '.hs-card b{font-size:clamp(11.5px,1.5vw,14px);font-weight:900;line-height:1.2;word-break:keep-all}',
      '.hs-card small{font-size:clamp(9.5px,1.2vw,11px);color:#cfe2fa;line-height:1.3}',
      '.hs-card .hs-bars{display:flex;gap:3px;flex-wrap:wrap;margin-top:2px}',
      '.hs-pill{font-size:clamp(8.5px,1.1vw,10px);font-weight:800;padding:1.5px 5px;border-radius:999px;background:rgba(0,0,0,.38);border:1px solid rgba(170,210,255,.4);color:#e7f5ff;white-space:nowrap}',
      '.hs-pill.gold{color:#ffe27a;border-color:rgba(255,226,122,.6)}',
      '.hs-pill.lock{color:#ffc0c0;border-color:rgba(255,140,140,.6)}',
      '.hs-pill.green{color:#a8ffc8;border-color:rgba(120,255,160,.55)}',
      '.hs-modebar{display:flex;gap:6px;justify-content:center;width:100%;flex-wrap:wrap}',
      '.hs-modebtn{flex:1 1 0;max-width:320px;min-height:42px;padding:7px 12px;border-radius:12px;border:2px solid rgba(150,200,255,.38);background:rgba(255,255,255,.08);color:#e6f2ff;font:inherit;font-weight:900;font-size:clamp(12px,1.5vw,14px);cursor:pointer;white-space:nowrap}',
      '.hs-modebtn:hover{background:rgba(255,255,255,.16)}',
      '.hs-modebtn.sel{background:linear-gradient(180deg,#9df6ff,#31b7ff);border-color:#e6fcff;color:#062040;box-shadow:0 3px 0 #0d5aa0}',
      '.hs-modebtn.cup.sel{background:linear-gradient(180deg,#ffe88f,#ffab24);border-color:#fff3c4;color:#2a1602;box-shadow:0 3px 0 #94500a}',
      '.hs-cup{display:flex;flex-direction:column;gap:5px;width:100%;max-width:900px}',
      '.hs-cuptrk{display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:12px;border:2px solid rgba(150,200,255,.32);background:rgba(255,255,255,.08);font-size:clamp(11px,1.4vw,13px);font-weight:800;color:#e8f4ff;text-align:left}',
      '.hs-cuptrk .n{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:50%;background:#ffe27a;color:#2a1602;font-weight:900;flex:none}',
      '.hs-cuptrk small{margin-left:auto;color:#bcd8f8;font-weight:700}',
      '.hs-cupinfo{display:flex;flex-wrap:wrap;gap:5px;justify-content:center;font-size:clamp(10.5px,1.3vw,12px);color:#ffe27a;font-weight:800}',
      '.hs-startbtn{margin-top:3px;padding:10px 30px;font-size:clamp(14px,2.1vw,18px);min-height:46px;border-radius:999px}',
      '.hs-ovfoot{margin:0;font-size:clamp(9.5px,1.2vw,11.5px);color:#b9d2f2;line-height:1.45}',
      '.hs-overlay .btn{border-color:rgba(255,255,255,.35);background:rgba(255,255,255,.12);color:#fff;box-shadow:0 4px 0 rgba(0,0,0,.5)}',
      '.hs-overlay .btn:hover{background:rgba(255,255,255,.22);filter:none}',
      '.hs-overlay .btn.primary{background:linear-gradient(180deg,#ffe88f 0%,#ffc83d 48%,#ff9f1c 100%);border-color:#fff0c0;color:#1c1226;box-shadow:0 4px 0 #9a5600,inset 0 1px 0 rgba(255,255,255,.6)}',
      '.hs-overlay .btn.primary:hover{filter:brightness(1.06)}',
      '.hs-overlay .btn:disabled{opacity:.45;cursor:not-allowed;filter:grayscale(.5)}',
      /* ── 정비소(스키 강화) ── */
      '.hs-gsel{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;width:100%;max-width:900px}',
      '.hs-gbtn{display:flex;align-items:center;gap:7px;text-align:left;padding:6px 9px;border-radius:12px;border:2px solid rgba(150,190,255,.34);background:rgba(255,255,255,.09);color:#fff;font:inherit;cursor:pointer;min-width:0}',
      '.hs-gbtn:hover{background:rgba(255,255,255,.16)}',
      '.hs-gbtn.sel{border-color:#ffe27a;background:linear-gradient(180deg,rgba(255,226,122,.25),rgba(255,200,61,.07))}',
      '.hs-gbtn .ic{font-size:20px;flex:none}',
      '.hs-gbtn b{display:block;font-size:clamp(11px,1.4vw,13px);line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.hs-gbtn small{display:block;font-size:10px;color:#cfe2fa}',
      '.hs-upgbox{width:100%;max-width:900px;display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:8px;padding:8px 10px;border-radius:14px;border:2px solid rgba(255,226,122,.4);background:linear-gradient(150deg,rgba(40,90,190,.5),rgba(16,26,86,.65));text-align:left}',
      '.hs-upgl{display:flex;flex-direction:column;gap:4px;min-width:0}',
      '.hs-lvrow{display:flex;align-items:center;gap:6px;flex-wrap:wrap}',
      '.hs-lvbadge{font-size:clamp(14px,2vw,20px);font-weight:900;color:#ffe27a;font-family:var(--mono);text-shadow:0 0 10px rgba(255,200,61,.6)}',
      '.hs-pips{display:flex;gap:3px;flex-wrap:wrap}',
      '.hs-pip{width:12px;height:12px;border-radius:50%;background:rgba(255,255,255,.16);border:1.5px solid rgba(180,215,255,.4)}',
      '.hs-pip.on{background:linear-gradient(180deg,#9df6ff,#22c8ff);border-color:#e6fcff;box-shadow:0 0 6px rgba(52,220,255,.8)}',
      '.hs-pip.next{background:rgba(255,226,122,.3);border-color:#ffe27a}',
      '.hs-statgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}',
      '.hs-statrow{display:flex;align-items:center;justify-content:space-between;gap:4px;padding:3px 7px;border-radius:8px;background:rgba(0,0,0,.28);font-size:clamp(10.5px,1.3vw,12px);font-weight:800;color:#dcecff}',
      '.hs-statrow .v{color:#ffe27a;font-family:var(--mono);white-space:nowrap}',
      '.hs-statrow .up{color:#9dffc4;font-size:10px;margin-left:3px}',
      '.hs-upgr{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;min-width:0;text-align:center}',
      '.hs-upgr p{margin:0;font-size:clamp(10px,1.25vw,11.5px);color:#d4e6ff;line-height:1.4}',
      '.hs-upgr .hs-btn-sm{font-size:clamp(12px,1.55vw,14px);padding:8px 14px;min-height:42px}',
      '.hs-maxed{font-size:clamp(12px,1.6vw,14px);font-weight:900;color:#ffe27a;text-shadow:0 0 10px rgba(255,200,61,.7)}',
      /* ── 무기고 ── */
      '.hs-wgrid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;width:100%;max-width:900px}',
      '.hs-wcard{display:flex;flex-direction:column;gap:3px;padding:6px 7px;border-radius:12px;border:2px solid rgba(150,190,255,.32);background:rgba(255,255,255,.08);color:#fff;text-align:left;min-width:0}',
      '.hs-wcard.sel{border-color:#ffe27a;background:linear-gradient(180deg,rgba(255,226,122,.22),rgba(255,200,61,.05));box-shadow:0 0 0 2px rgba(255,226,122,.25)}',
      '.hs-wcard.locked{opacity:.92}',
      '.hs-whead{display:flex;align-items:center;gap:4px;min-width:0}',
      '.hs-wicon{font-size:17px;line-height:1;flex:none}',
      '.hs-wname{font-size:clamp(10.5px,1.25vw,12px);font-weight:900;line-height:1.15;word-break:keep-all}',
      '.hs-wlv{margin-left:auto;font-size:9.5px;font-family:var(--mono);font-weight:900;color:#ffe27a;flex:none}',
      '.hs-wdesc{margin:0;font-size:clamp(9px,1.05vw,10.5px);color:#c9dffa;line-height:1.3;word-break:keep-all;min-height:2.5em}',
      '.hs-wchips{display:flex;flex-wrap:wrap;gap:2px}',
      '.hs-wbtns{display:flex;gap:4px;margin-top:auto;flex-wrap:wrap}',
      '.hs-btn-sm{flex:1 1 auto;min-height:30px;padding:4px 6px;border-radius:9px;border:2px solid rgba(255,255,255,.4);background:rgba(255,255,255,.14);color:#fff;font:inherit;font-size:clamp(9.5px,1.1vw,11px);font-weight:900;cursor:pointer;white-space:nowrap}',
      '.hs-btn-sm:hover{background:rgba(255,255,255,.24)}',
      '.hs-btn-sm:disabled{opacity:.45;cursor:not-allowed}',
      '.hs-btn-sm.gold{background:linear-gradient(180deg,#ffe88f,#ffb52e);border-color:#fff3c4;color:#2a1602;box-shadow:0 2px 0 #94500a}',
      '.hs-btn-sm.cyan{background:linear-gradient(180deg,#9df6ff,#2bb7ff);border-color:#e6fcff;color:#062040;box-shadow:0 2px 0 #0d5aa0}',
      '.hs-btn-sm.pink{background:linear-gradient(180deg,#ffb0e6,#ff5dc8);border-color:#ffe2f7;color:#3a0630;box-shadow:0 2px 0 #8a1468}',
      /* ── HUD / 결과 ── */
      '.hs-rankbig{margin:2px 0 0;font-size:clamp(32px,6.2vw,56px);font-weight:900;color:#ffe27a;text-shadow:0 0 24px rgba(255,200,61,.65);line-height:1.05}',
      '.hs-rankbig.top{color:#fff3b0}',
      '.hs-newrec{font-size:clamp(11px,1.6vw,14px);font-weight:900;color:#a9ffdc;text-shadow:0 0 12px rgba(52,245,165,.7)}',
      '.hs-stats{display:flex;gap:6px;flex-wrap:wrap;justify-content:center;margin:2px 0}',
      '.hs-stat{background:rgba(255,255,255,.09);border:2px solid rgba(150,190,255,.32);border-radius:12px;padding:5px 12px;min-width:78px}',
      '.hs-stat .lbl{display:block;font-size:9.5px;color:#b9d2f2;font-family:var(--mono);font-weight:800;letter-spacing:.02em}',
      '.hs-stat .val{display:block;font-size:clamp(14px,2vw,19px);font-weight:900;color:#fff;line-height:1.25}',
      '.hs-btnrow{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:4px}',
      '.hs-hp{letter-spacing:0}',
      '.hs-canvas:focus{outline:none}',
      '.hs-table{width:100%;max-width:640px;border-collapse:collapse;font-size:clamp(11px,1.5vw,14px);margin:3px auto 0}',
      '.hs-table th{font-size:clamp(9.5px,1.2vw,11px);color:#ffe27a;font-family:var(--mono);font-weight:900;padding:4px 6px;border-bottom:2px solid rgba(255,226,122,.4);text-align:center}',
      '.hs-table td{padding:4px 6px;border-bottom:1px solid rgba(160,200,255,.2);text-align:center;font-weight:800}',
      '.hs-table tr.me td{background:rgba(255,226,122,.16);color:#fff3b0}',
      '.hs-table td.nm{text-align:left;white-space:nowrap}',
      '.hs-trophy{font-size:clamp(34px,7vw,58px);line-height:1.05;filter:drop-shadow(0 0 14px rgba(255,210,80,.9))}',
      '.hs-cupw{color:#ffe27a;font-weight:900}',
      '.hs-cupbonus{font-size:clamp(12px,1.7vw,15px);font-weight:900;color:#a9ffdc}',
      '.hs-controls{display:flex;width:100%;max-width:960px;gap:8px;justify-content:center;align-items:center;flex-wrap:wrap}',
      '.hs-ctl{display:flex;gap:8px;align-items:center;justify-content:center}',
      /* ── PC 슬림 사이드 패널 (일반 화면: 조작키 안내를 게임 옆으로, 캔버스는 하늘색 바닥까지 확대) ── */
      '.hs-side{display:none;flex-direction:column;gap:7px;flex:0 0 178px;width:178px;padding:10px 11px;border-radius:14px;background:linear-gradient(180deg,rgba(14,28,86,.92),rgba(8,18,60,.95));border:2px solid rgba(150,210,255,.5);box-shadow:0 6px 16px rgba(0,0,0,.35),inset 0 1px 0 rgba(160,210,255,.25);color:#eaf4ff}',
      '.hs-root.hs-wide{flex-direction:row;align-items:flex-start;justify-content:center;gap:12px}',
      '.hs-root.hs-wide .hs-side{display:flex}',
      '.hs-sideh{margin:0;font-size:12.5px;font-weight:900;color:#ffe27a;letter-spacing:.01em;text-shadow:0 0 10px rgba(255,200,61,.45);white-space:nowrap}',
      '.hs-side .hs-hint{display:flex;flex-direction:column;align-items:stretch;gap:6px;max-width:none;margin:0;text-align:left;font-size:12.5px;color:#dcecff;line-height:1.35}',
      '.hs-krow{display:flex;align-items:center;flex-wrap:wrap;gap:4px}',
      '.hs-krow .kbd{font-size:11px;padding:1px 5px}',
      '.hs-krow em{font-style:normal;color:#fff;font-weight:900;margin-left:2px}',
      '.hs-sidenote{margin:2px 0 0;padding-top:6px;border-top:1px dashed rgba(160,200,255,.35);font-size:10.5px;line-height:1.45;color:#bcd8f8}',
      '#game-view:fullscreen .hs-side,body.game-zoomed .hs-side{display:none}',
      '#game-view:fullscreen .hs-root.hs-wide,body.game-zoomed .hs-root.hs-wide{flex-direction:column;align-items:center}',
      '.hs-cbtn{min-height:54px;padding:9px 14px;font-size:14px;border-radius:16px}',
      '.hs-cbtn-steer{width:82px;height:58px;font-size:23px;border-radius:16px;padding:0}',
      '.hs-cbtn-fire{background:linear-gradient(180deg,#9af6ff,#2b9bff);border-color:#e0fbff;color:#06213f;font-weight:900;min-width:104px}',
      '.hs-cbtn-boost{background:linear-gradient(180deg,#ffe88f,#ff9f1c);border-color:#fff0c0;color:#2a1502;font-weight:900}',
      /* ── ⌨️ 발사·부스트 버튼 안 키캡 표시 (발사 SPACE · 부스트 SHIFT) ── */
      '.hs-cbtn-fire,.hs-cbtn-boost{flex-direction:column;gap:2px;line-height:1.05}',
      '.hs-cbtn-lbl{display:inline-flex;align-items:center;justify-content:center;gap:4px;white-space:nowrap;line-height:1.05}',
      '.hs-keycap{display:inline-flex;align-items:center;justify-content:center;font-family:var(--mono);font-weight:800;font-size:9.5px;line-height:1;letter-spacing:.06em;padding:2px 4px 2px 6px;border-radius:5px;background:rgba(8,20,52,.84);color:#eef8ff;border:1px solid rgba(255,255,255,.34);border-bottom:2px solid rgba(0,0,0,.55);box-shadow:0 1px 0 rgba(0,0,0,.28),inset 0 1px 0 rgba(255,255,255,.18);white-space:nowrap;pointer-events:none;text-shadow:none}',
      '#game-view:fullscreen .hs-keycap,body.game-zoomed .hs-keycap{font-size:10px}',
      '.hs-hint{margin:0;font-size:12px;color:#dbe6ff;text-align:center;line-height:1.5;max-width:960px}',
      /* ── 🧭 심플 한 화면 로비 (2026-12-27: 스크롤 없이 한 화면에) ── */
      '#hs-menu{gap:5px}',
      '#hs-menu .hs-ovtitle{font-size:clamp(14px,1.55vw,18px);white-space:nowrap}',
      '#hs-menu .hs-ovtitle .hs-vtag{margin-left:2px;font-family:var(--mono);font-size:.7em;color:#ffe27a;vertical-align:1px}',
      '.hs-lobby{display:flex;flex-direction:column;align-items:center;gap:5px;width:100%;max-width:900px;margin:0 auto}',
      '.hs-topbar{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;flex-wrap:wrap}',
      '.hs-navrow{display:flex;align-items:center;justify-content:space-between;gap:6px;width:100%;flex-wrap:wrap}',
      '.hs-lobby .hs-tabs{display:flex;gap:5px;justify-content:flex-start;flex-wrap:wrap;width:auto;max-width:100%}',
      '.hs-lobby .hs-tab{padding:3px 11px;min-height:28px;border-radius:999px;border:2px solid rgba(150,200,255,.4);font-size:clamp(10.5px,1.15vw,12.5px);font-weight:900;line-height:1.1}',
      '.hs-lobby .hs-modebar{display:flex;gap:5px;justify-content:flex-end;width:auto;margin-left:auto;flex-wrap:nowrap}',
      '.hs-lobby .hs-modebtn{flex:0 0 auto;max-width:none;min-height:28px;padding:3px 11px;border-radius:999px;border:2px solid rgba(150,200,255,.38);font-size:clamp(10.5px,1.15vw,12.5px);font-weight:900;line-height:1.1}',
      '.hs-tabbody{display:flex;flex-direction:column;align-items:center;gap:4px;width:100%}',
      '.hs-lobby .hs-coinbanner{gap:4px;margin:0;padding:3px 10px 3px 8px;border-width:2px;border-radius:999px;box-shadow:0 2px 0 #7a3c00,0 0 10px rgba(255,170,40,.35),inset 0 1px 0 rgba(255,255,255,.7)}',
      '.hs-lobby .hs-coinbanner .hs-coinic{font-size:14px;line-height:1}',
      '.hs-lobby .hs-coinbanner .hs-coinval{font-size:clamp(13px,1.6vw,16px);font-weight:900;line-height:1.15}',
      '.hs-lobby .hs-coinbanner .hs-coinunit{font-size:10px;font-weight:900;color:#5a2a00}',
      '.hs-lobby .hs-sec{gap:3px;max-width:900px}',
      '.hs-lobby .hs-seclbl{font-size:clamp(10px,1.15vw,12px);line-height:1.2}',
      '.hs-lobby .hs-seclbl span{color:#bcd8f8;font-weight:700}',
      /* 트랙 6종 — 아이콘·이름·기록만 남긴 한 줄 카드 */
      '.hs-lobby .hs-cards{gap:5px}',
      '.hs-lobby .hs-tgrid{grid-template-columns:repeat(6,minmax(0,1fr))}',
      '.hs-lobby .hs-tcard{flex-direction:column;align-items:stretch;justify-content:space-between;gap:2px;padding:4px 5px;border-radius:10px;min-height:0}',
      '.hs-tc-top{display:flex;align-items:center;gap:3px;min-width:0}',
      '.hs-lobby .hs-tcard .hs-ci{font-size:14px;line-height:1;flex:none}',
      '.hs-lobby .hs-tcard b{font-size:clamp(9.5px,1.05vw,11.5px);font-weight:900;line-height:1.15;word-break:keep-all}',
      '.hs-lobby .hs-tcard .hs-bars{margin-top:0;gap:2px;flex-wrap:nowrap;min-width:0}',
      '.hs-lobby .hs-tcard .hs-pill{font-size:clamp(8px,.95vw,10px);padding:1px 4px;overflow:hidden;text-overflow:ellipsis;flex:0 1 auto;min-width:0}',
      /* 기종 3종 — 가로 3열 스트립 (이름 + Lv/상태 + 스탯 미니 바) */
      '.hs-lobby .hs-cgrid{grid-template-columns:repeat(3,minmax(0,1fr))}',
      '.hs-lobby .hs-ccard{flex-direction:row;align-items:center;gap:5px;padding:4px 6px;border-radius:10px;min-height:0}',
      '.hs-lobby .hs-ccard .hs-ci{font-size:19px;line-height:1;flex:none}',
      '.hs-cc-body{display:flex;flex-direction:column;gap:3px;min-width:0;flex:1 1 auto}',
      '.hs-cc-top{display:flex;align-items:center;justify-content:space-between;gap:4px;min-width:0}',
      '.hs-cc-top b{font-size:clamp(9.5px,1.05vw,12px);font-weight:900;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}',
      '.hs-cc-top .hs-pill{flex:none;font-size:clamp(8px,.9vw,10px);padding:1px 4px}',
      '.hs-cc-stats{display:flex;gap:5px;width:100%;min-width:0}',
      '.hs-cc-stats .hs-mb{display:flex;align-items:center;gap:2px;flex:1 1 0;min-width:0}',
      '.hs-mb i{font-style:normal;font-size:8px;font-weight:800;color:#bcd8f8;line-height:1;flex:none}',
      '.hs-mb em{display:block;flex:1 1 auto;height:5px;min-width:8px;border-radius:999px;background:rgba(255,255,255,.18);overflow:hidden}',
      '.hs-mb em b{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,#22e3ff,#9df6ff)}',
      '.hs-lobby .hs-ccard.locked .hs-cc-stats{opacity:.5}',
      '.hs-lobby .hs-ccard.locked .hs-cc-top b{color:#cfe2fa}',
      '.hs-lobby .hs-startbtn{margin-top:1px;padding:5px 32px;min-height:38px;font-size:clamp(13px,1.55vw,17px);font-weight:900;border-radius:999px}',
      /* 토너먼트 — 컵 3종 + 트랙 칩 한 줄 */
      '.hs-lobby .hs-cupsel{gap:5px}',
      '.hs-lobby .hs-cupbtn{flex-direction:row;align-items:center;justify-content:center;gap:6px;padding:4px 8px;border-radius:10px;text-align:left}',
      '.hs-lobby .hs-cupbtn .ci{font-size:16px;line-height:1}',
      '.hs-cupb{display:flex;flex-direction:column;align-items:flex-start;min-width:0}',
      '.hs-lobby .hs-cupbtn b{font-size:clamp(10.5px,1.2vw,12.5px);line-height:1.15}',
      '.hs-lobby .hs-cupbtn small{font-size:clamp(8.5px,1vw,10px);line-height:1.2}',
      '.hs-lobby .hs-cup{flex-direction:row;flex-wrap:wrap;justify-content:center;align-items:center;gap:3px 4px}',
      '.hs-lobby .hs-cuptrk{display:inline-flex;gap:3px;padding:2px 7px 2px 2px;border-radius:999px;border-width:1.5px;font-size:clamp(9px,1vw,10.5px);font-weight:800;line-height:1.2}',
      '.hs-lobby .hs-cuptrk .n{width:16px;height:16px;font-size:9px}',
      '.hs-lobby .hs-cuptrk small{display:none}',
      '.hs-lobby .hs-cupinfo{gap:2px 10px;font-size:clamp(9.5px,1.05vw,11px);line-height:1.3}',
      /* 정비소 압축 */
      '.hs-lobby .hs-gsel{gap:5px}',
      '.hs-lobby .hs-gbtn{gap:6px;padding:4px 8px;border-radius:10px}',
      '.hs-lobby .hs-gbtn .ic{font-size:17px}',
      '.hs-lobby .hs-gbtn b{font-size:clamp(10.5px,1.25vw,12.5px)}',
      '.hs-lobby .hs-upgbox{gap:6px;padding:6px 9px;border-radius:12px}',
      '.hs-lobby .hs-lvrow{gap:4px}',
      '.hs-lobby .hs-lvbadge{font-size:clamp(13px,1.7vw,17px)}',
      '.hs-lobby .hs-statgrid{gap:3px}',
      '.hs-lobby .hs-statrow{padding:2px 6px;font-size:clamp(9.5px,1.08vw,11px);flex-wrap:wrap;gap:0 3px}',
      '.hs-lobby .hs-statrow em{font-style:normal;font-size:.82em;color:#9fc2ee;margin-left:2px}',
      '.hs-lobby .hs-statrow .up{margin-left:2px}',
      '.hs-lobby .hs-upgr{gap:4px}',
      '.hs-lobby .hs-upgr p{line-height:1.35}',
      /* 무기고 압축 */
      '.hs-lobby .hs-wgrid{gap:5px}',
      '.hs-lobby .hs-wcard{gap:1px;padding:3px 5px;border-radius:10px}',
      '.hs-lobby .hs-whead{gap:3px}',
      '.hs-lobby .hs-wicon{font-size:14px}',
      '.hs-lobby .hs-wname{font-size:clamp(9.5px,1.05vw,11.5px);line-height:1.1}',
      '.hs-lobby .hs-wlv{font-size:8.5px}',
      '.hs-lobby .hs-wdesc{font-size:clamp(8.5px,.95vw,10px);line-height:1.2;min-height:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.hs-lobby .hs-wchips{flex-wrap:nowrap;overflow:hidden;gap:2px}',
      '.hs-lobby .hs-wchips .hs-pill{font-size:clamp(8px,.9vw,9.5px);padding:0 4px;flex:0 0 auto}',
      '.hs-lobby .hs-wbtns{gap:3px;flex-wrap:nowrap}',
      '.hs-lobby .hs-wbtns .hs-btn-sm{min-height:24px;padding:2px 5px;border-radius:7px;border-width:1.5px;font-size:clamp(9px,1vw,10.5px);flex:1 1 0;min-width:0;overflow:hidden;text-overflow:ellipsis}',
      '.hs-lobby .hs-wbtns .hs-pill{font-size:clamp(8.5px,1vw,10px);padding:2px 5px;flex:none}',
      '.hs-lobby .hs-ovfoot{font-size:clamp(9px,1.05vw,10.5px);line-height:1.3}',
      '@media (min-width:861px){.hs-controls{display:none}}',
      /* ── 🖥️ PC 와이드 일반 화면: 로비·FINISH 화면도 인게임 캔버스와 같은 960×600 상자를 채운다 (hs4) ── */
      '@media (min-width:860px){',
      '  .hs-root.hs-wide > .hs-stage-wrap.hs-overlay-mode{aspect-ratio:960/600}',
      '  .hs-root.hs-wide > .hs-stage-wrap.hs-overlay-mode .hs-overlay{height:100%;min-height:0}',
      '  .hs-root.hs-wide > .hs-stage-wrap.hs-overlay-mode #hs-menu{justify-content:center}',
      '  .hs-root.hs-wide > .hs-stage-wrap.hs-overlay-mode.hs-ov-tall{aspect-ratio:auto}',
      '  .hs-root.hs-wide > .hs-stage-wrap.hs-overlay-mode.hs-ov-tall .hs-overlay{height:auto}',
      '}',
      'body.in-game .hs-stage-wrap{max-width:min(100%, calc((100dvh - 300px) * 1.6))}',
      '#game-view:fullscreen .hs-stage-wrap,body.game-zoomed .hs-stage-wrap{max-width:min(100%, max(380px, calc((100dvh - 210px) * 1.6)))}',
      '#game-view:fullscreen .hs-hint,body.game-zoomed .hs-hint{display:none}',
      '#game-view:has(.hs-root) #game-guide{display:none}',
      '@media (max-width:860px){',
      '  .hs-cards{grid-template-columns:repeat(3,minmax(0,1fr))}',
      '  .hs-lobby .hs-cgrid{grid-template-columns:minmax(0,1fr)}',
      '  .hs-lobby .hs-cupbtn{flex-direction:column;gap:1px;text-align:center}',
      '  .hs-cupb{align-items:center}',
      '  .hs-lobby .hs-cupbtn b{white-space:normal;word-break:keep-all}',
      '  .hs-lobby .hs-cupbtn small{display:none}',
      '  .hs-lobby .hs-tgrid{grid-template-columns:repeat(3,minmax(0,1fr))}',
      '  .hs-lobby .hs-tcard{padding:5px 6px}',
      '  .hs-lobby .hs-tcard .hs-ci{font-size:16px}',
      '  .hs-lobby .hs-tcard b{font-size:11.5px}',
      '  .hs-lobby .hs-tcard .hs-pill{font-size:9.5px;padding:1px 5px}',
      '  .hs-lobby .hs-tab,.hs-lobby .hs-modebtn{min-height:34px;padding:5px 12px}',
      '  .hs-card{padding:5px 6px}',
      '  .hs-stage-wrap{aspect-ratio:4/3}',
      '  .hs-controls{gap:6px}',
      '  .hs-ctl{gap:6px}',
      '  .hs-cbtn{min-height:50px;padding:8px 11px;font-size:13.5px}',
      '  .hs-cbtn-steer{width:72px;height:52px;font-size:21px}',
      '  .hs-upgbox{grid-template-columns:minmax(0,1fr)}',
      '  .hs-wgrid{grid-template-columns:repeat(2,minmax(0,1fr))}',
      '  .hs-wname{font-size:11px}',
      '  .hs-wdesc{min-height:0}',
      '  .hs-cupbtn b{white-space:normal;word-break:keep-all}',
      '  .hs-cupbtn small{display:none}',
      '  .hs-side{display:none !important}',
      '  .hs-root.hs-wide{flex-direction:column;align-items:center}',
      '  .hs-coinbanner{padding:6px 16px 6px 12px;gap:7px}',
      '  .hs-tab{padding:6px 11px;min-height:36px}',
      '  body.in-game .hs-stage-wrap{max-width:min(100%, calc((100dvh - 330px) * 1.3333))}',
      '  #game-view:fullscreen .hs-stage-wrap,body.game-zoomed .hs-stage-wrap{max-width:min(100%, calc((100dvh - 280px) * 1.3333))}',
      '  .hs-hint{display:none}',
      '}',
      '/* ── 🖥️ 전체화면(가로): 조작 키 버튼을 캔버스 좌우 여백에, 캔버스는 가운데 ── */',
      '@media (orientation:landscape){',
      '  #game-view:fullscreen .hs-root,body.game-zoomed .hs-root{flex-direction:row;align-items:center;justify-content:center;gap:14px}',
      '  #game-view:fullscreen .hs-controls,body.game-zoomed .hs-controls{display:contents}',
      '  #game-view:fullscreen .hs-stage-wrap,body.game-zoomed .hs-stage-wrap{order:2;flex:0 1 auto;min-width:0}',
      '  body.fs-on #game-view .game-shell > .hs-root > .hs-stage-wrap{flex-shrink:1 !important}',
      '  #game-view:fullscreen .hs-root .hs-ctl,body.game-zoomed .hs-root .hs-ctl{display:flex;flex-direction:column;align-items:stretch;gap:10px;width:104px;flex:0 0 104px}',
      '  #game-view:fullscreen .hs-ctl-steer,body.game-zoomed .hs-ctl-steer{order:1}',
      '  #game-view:fullscreen .hs-ctl-act,body.game-zoomed .hs-ctl-act{order:3}',
      '  #game-view:fullscreen .hs-root .hs-cbtn,body.game-zoomed .hs-root .hs-cbtn{width:100%;min-width:0;margin:0;padding:0 4px}',
      '  #game-view:fullscreen .hs-cbtn-steer,body.game-zoomed .hs-cbtn-steer{height:62px;font-size:26px}',
      '  #game-view:fullscreen .hs-cbtn-fire,body.game-zoomed .hs-cbtn-fire{min-height:60px;font-size:14.5px}',
      '  #game-view:fullscreen .hs-cbtn-boost,body.game-zoomed .hs-cbtn-boost{min-height:60px;font-size:14.5px}',
      '  #game-view:fullscreen .hs-stage-wrap.hs-overlay-mode ~ .hs-controls,body.game-zoomed .hs-stage-wrap.hs-overlay-mode ~ .hs-controls{display:none !important}',
      '}',
      '@media (orientation:landscape) and (max-width:860px){',
      '  #game-view:fullscreen .hs-root,body.game-zoomed .hs-root{gap:10px}',
      '  #game-view:fullscreen .hs-root .hs-ctl,body.game-zoomed .hs-root .hs-ctl{width:78px;flex:0 0 78px;gap:8px}',
      '  #game-view:fullscreen .hs-cbtn-steer,body.game-zoomed .hs-cbtn-steer{height:58px;font-size:24px}',
      '  #game-view:fullscreen .hs-cbtn-fire,body.game-zoomed .hs-cbtn-fire{min-height:56px;font-size:12.5px}',
      '  #game-view:fullscreen .hs-cbtn-boost,body.game-zoomed .hs-cbtn-boost{min-height:56px;font-size:12.5px}',
      '  #game-view:fullscreen .hs-stage-wrap,body.game-zoomed .hs-stage-wrap{max-width:min(calc(100% - 176px), calc((100dvh - 172px) * 1.3333))}',
      '}'
    ].join('\n');
    document.head.appendChild(st);
  }
  /* ══════════════════════════════════════════════════
     트랙 곡선 샘플링
     ══════════════════════════════════════════════════ */
  function makeTrack(def) {
    var v3 = def.pts.map(function (p) { return new THREE.Vector3(p[0], 0, p[1]); });
    var curve = new THREE.CatmullRomCurve3(v3, true, 'catmullrom', 0.5);
    var N = 360;
    var raw = curve.getSpacedPoints(N);
    var pts = [], i;
    for (i = 0; i < N; i++) pts.push({ x: raw[i].x, z: raw[i].z });
    var cum = [0];
    for (i = 0; i < N; i++) {
      var a = pts[i], b = pts[(i + 1) % N];
      cum.push(cum[i] + Math.hypot(b.x - a.x, b.z - a.z));
    }
    var L = cum[N];
    var tan = [];
    for (i = 0; i < N; i++) {
      var pv = pts[(i - 1 + N) % N], nx = pts[(i + 1) % N];
      var dx = nx.x - pv.x, dz = nx.z - pv.z, dl = Math.hypot(dx, dz) || 1;
      tan.push({ tx: dx / dl, tz: dz / dl });
    }
    var minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    for (i = 0; i < N; i++) {
      minX = Math.min(minX, pts[i].x); maxX = Math.max(maxX, pts[i].x);
      minZ = Math.min(minZ, pts[i].z); maxZ = Math.max(maxZ, pts[i].z);
    }
    // 자기 교차 여부(비인접 구간 최소 거리) 진단
    var minSelf = 1e9;
    for (i = 0; i < N; i += 4) {
      for (var j = i + 30; j < N - 6; j += 4) {
        if (i === 0 && j > N - 30) continue;
        var dd = Math.hypot(pts[i].x - pts[j].x, pts[i].z - pts[j].z);
        if (dd < minSelf) minSelf = dd;
      }
    }
    return { def: def, pts: pts, cum: cum, L: L, N: N, tan: tan, halfW: def.halfW, minX: minX, maxX: maxX, minZ: minZ, maxZ: maxZ, minSelf: minSelf };
  }

  function trackAt(tr, s) {
    var L = tr.L;
    var d = s % L; if (d < 0) d += L;
    var lo = 0, hi = tr.N;
    while (lo + 1 < hi) { var mid = (lo + hi) >> 1; if (tr.cum[mid] <= d) lo = mid; else hi = mid; }
    var i = lo, i2 = (i + 1) % tr.N;
    var seg = tr.cum[i + 1] - tr.cum[i] || 1;
    var f = clamp((d - tr.cum[i]) / seg, 0, 1);
    var a = tr.pts[i], b = tr.pts[i2], ta = tr.tan[i], tb = tr.tan[i2];
    var tx = ta.tx + (tb.tx - ta.tx) * f, tz = ta.tz + (tb.tz - ta.tz) * f;
    var tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
    return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, tx: tx, tz: tz, rx: -tz, rz: tx, heading: Math.atan2(-tx, -tz) };
  }
  function trackXZ(tr, s, lat) {
    var p = trackAt(tr, s);
    return { x: p.x + p.rx * lat, z: p.z + p.rz * lat, p: p };
  }
  function wrapDelta(a, b, L) {
    var d = (a - b) % L;
    if (d > L / 2) d -= L;
    if (d < -L / 2) d += L;
    return d;
  }
  function gapAhead(a, b, L) { return ((a - b) % L + L) % L; }
  function distToTrack(tr, x, z) {
    var best = 1e9;
    for (var i = 0; i < tr.N; i += 3) {
      var dx = tr.pts[i].x - x, dz = tr.pts[i].z - z;
      var d = dx * dx + dz * dz;
      if (d < best) best = d;
    }
    return Math.sqrt(best);
  }
  /* ══════════════════════════════════════════════════
     텍스처 · 메시 도우미
     ══════════════════════════════════════════════════ */
  function makeWaveTexture(colHex) {
    var css = hexCss(colHex);
    return K.canvasTex(128, 128, function (g) {
      g.clearRect(0, 0, 128, 128);
      g.strokeStyle = css;
      g.lineCap = 'round';
      for (var gy = 0; gy < 4; gy++) {
        for (var gx = 0; gx < 4; gx++) {
          var cx = gx * 32 + 16 + (Math.random() - 0.5) * 6, cy = gy * 32 + 16 + (Math.random() - 0.5) * 6;
          var len = 8 + Math.random() * 10;
          g.globalAlpha = 0.35 + Math.random() * 0.35;
          g.lineWidth = 1.4 + Math.random() * 1.4;
          g.beginPath();
          g.moveTo(cx - len / 2, cy);
          g.quadraticCurveTo(cx, cy - 5 - Math.random() * 3, cx + len / 2, cy);
          g.stroke();
          if (Math.random() < 0.5) {
            g.beginPath();
            g.moveTo(cx - len / 3, cy + 6);
            g.quadraticCurveTo(cx + 2, cy + 2, cx + len / 2 + 3, cy + 6);
            g.stroke();
          }
        }
      }
      g.globalAlpha = 1;
    });
  }
  function makeFoamTexture() {
    return K.canvasTex(64, 64, function (g) {
      var gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
      gr.addColorStop(0, 'rgba(255,255,255,0.95)');
      gr.addColorStop(0.42, 'rgba(255,255,255,0.6)');
      gr.addColorStop(0.8, 'rgba(255,255,255,0.16)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 64, 64);
    });
  }
  function makeGateTexture() {
    return K.canvasTex(512, 96, function (g) {
      g.fillStyle = '#12204a'; g.fillRect(0, 0, 512, 96);
      var s = 12;
      for (var y = 0; y < 96; y += s) {
        for (var x = 0; x < 512; x += s) {
          g.fillStyle = ((x / s + y / s) % 2 === 0) ? '#ffffff' : '#16244f';
          g.fillRect(x, y, s, s);
        }
      }
      g.fillStyle = '#12204a'; g.fillRect(70, 12, 372, 72);
      g.strokeStyle = '#ffe27a'; g.lineWidth = 4; g.strokeRect(70, 12, 372, 72);
      g.fillStyle = '#ffe27a';
      g.font = '900 40px "Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('🚤 START · FINISH 🚤', 256, 51);
    });
  }
  function makeCheckerTexture() {
    return K.canvasTex(128, 32, function (g) {
      for (var y = 0; y < 32; y += 16) {
        for (var x = 0; x < 128; x += 16) {
          g.fillStyle = ((x / 16 + y / 16) % 2 === 0) ? '#ffffff' : '#1a2246';
          g.fillRect(x, y, 16, 16);
        }
      }
    });
  }
  function makeBoxTexture() {
    return K.canvasTex(128, 128, function (g) {
      var gr = g.createLinearGradient(0, 0, 128, 128);
      gr.addColorStop(0, '#ffe27a'); gr.addColorStop(0.5, '#ff9f1c'); gr.addColorStop(1, '#ff4f9a');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      g.strokeStyle = '#ffffff'; g.lineWidth = 8; g.strokeRect(6, 6, 116, 116);
      g.fillStyle = '#12204a'; g.beginPath(); g.arc(64, 64, 40, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#7df3ff'; g.lineWidth = 5; g.stroke();
      g.fillStyle = '#fff3b0';
      g.font = '900 64px ui-monospace, monospace';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('?', 64, 68);
    });
  }
  function makeWindowTexture(hueA, hueB, seed) {
    var rng = K.mulberry(seed || 7);
    return K.canvasTex(64, 128, function (g) {
      g.fillStyle = '#0a1230'; g.fillRect(0, 0, 64, 128);
      var cols = 8, rows = 20, cw = 64 / cols, ch = 128 / rows;
      for (var y = 0; y < rows; y++) {
        for (var x = 0; x < cols; x++) {
          var roll = rng();
          if (roll < 0.3) {
            g.fillStyle = roll < 0.12 ? hueA : (roll < 0.22 ? hueB : '#ffe9a8');
          } else if (roll < 0.55) {
            g.fillStyle = '#1a2a5c';
          } else {
            g.fillStyle = '#12204a';
          }
          g.fillRect(x * cw + 1.2, y * ch + 1.4, cw - 2.4, ch - 2.8);
        }
      }
    });
  }


  /* ── v2 추가 텍스처 (급류 화살표 · 무빙 게이트 · 깃발/배너) ── */
  function makeArrowTex(colHex, hotHex) {
    var c1 = hexCss(colHex), c2 = hexCss(hotHex || colHex);
    return K.canvasTex(128, 128, function (g) {
      g.clearRect(0, 0, 128, 128);
      for (var k = 0; k < 2; k++) {
        var oy = k * 64;
        g.lineCap = 'round'; g.lineJoin = 'round';
        g.strokeStyle = c1; g.lineWidth = 15; g.globalAlpha = 0.95;
        g.beginPath(); g.moveTo(22, oy + 52); g.lineTo(64, oy + 16); g.lineTo(106, oy + 52); g.stroke();
        g.strokeStyle = c2; g.lineWidth = 6; g.globalAlpha = 0.95;
        g.beginPath(); g.moveTo(22, oy + 52); g.lineTo(64, oy + 16); g.lineTo(106, oy + 52); g.stroke();
      }
      g.globalAlpha = 1;
    });
  }
  function makeStripeTex(aCol, bCol) {
    var a = hexCss(aCol), b = hexCss(bCol);
    return K.canvasTex(256, 64, function (g) {
      g.fillStyle = a; g.fillRect(0, 0, 256, 64);
      g.fillStyle = b;
      for (var x = -64; x < 260; x += 36) {
        g.beginPath(); g.moveTo(x, 64); g.lineTo(x + 18, 64); g.lineTo(x + 44, 0); g.lineTo(x + 26, 0); g.closePath(); g.fill();
      }
      g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 4; g.strokeRect(2, 2, 252, 60);
    });
  }
  function makeBannerTex(text, bgCol, fgCol) {
    var bg = hexCss(bgCol), fg = hexCss(fgCol || 0xffffff);
    return K.canvasTex(256, 80, function (g) {
      g.fillStyle = bg; g.fillRect(0, 0, 256, 80);
      g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 6; g.strokeRect(4, 4, 248, 72);
      g.fillStyle = fg;
      g.font = '900 34px "Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, 128, 43, 232);
    });
  }
  function makePennantTex(colHex) {
    var c = hexCss(colHex);
    return K.canvasTex(64, 96, function (g) {
      g.clearRect(0, 0, 64, 96);
      g.fillStyle = c;
      g.beginPath(); g.moveTo(3, 4); g.lineTo(61, 4); g.lineTo(32, 92); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 4; g.stroke();
    });
  }

  /* ══════════════════════════════════════════════════
     v2 제트스키 · 라이더 3D 모델 (부드러운 유선형 · 스포츠 라이딩 포즈)
     ══════════════════════════════════════════════════ */
  function part(parent, geo, mat, x, y, z, rx, ry, rz, sx, sy, sz) {
    var m = new THREE.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (rx) m.rotation.x = rx;
    if (ry) m.rotation.y = ry;
    if (rz) m.rotation.z = rz;
    if (sx !== undefined) m.scale.set(sx, sy, sz);
    parent.add(m);
    return m;
  }

  /* 둥근 선체: 위에서 본 보트 외곽선(앞코 뾰족·뒤 트랜섬)을 베벨 압출 */
  function hullGeo(key, w, len, h, bowW) {
    return K.geo('hull2_' + key, function () {
      var hw = w / 2, hl = len / 2, bw = bowW || 0.62;
      var sh = new THREE.Shape();
      sh.moveTo(0, hl);
      sh.quadraticCurveTo(hw * bw, hl * 0.70, hw * 0.94, hl * 0.10);
      sh.quadraticCurveTo(hw * 1.02, -hl * 0.38, hw * 0.80, -hl * 0.90);
      sh.quadraticCurveTo(hw * 0.44, -hl, 0, -hl);
      sh.quadraticCurveTo(-hw * 0.44, -hl, -hw * 0.80, -hl * 0.90);
      sh.quadraticCurveTo(-hw * 1.02, -hl * 0.38, -hw * 0.94, hl * 0.10);
      sh.quadraticCurveTo(-hw * bw, hl * 0.70, 0, hl);
      var g = new THREE.ExtrudeGeometry(sh, {
        depth: h * 0.70, bevelEnabled: true, bevelThickness: h * 0.15, bevelSize: w * 0.055,
        bevelSegments: 2, steps: 1, curveSegments: 7
      });
      g.rotateX(-Math.PI / 2);
      g.translate(0, h * 0.15, 0);
      return g;
    });
  }
  function capGeo(r, len, seg) {
    return K.geo('cap2_' + r + '_' + len + '_' + (seg || 8), function () { return new THREE.CapsuleGeometry(r, len, 4, seg || 10); });
  }
  function bone(parent, mat, r, ax, ay, az, bx, by, bz) {
    var a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz);
    var d = new THREE.Vector3().subVectors(b, a);
    var len = Math.max(0.01, d.length());
    var m = new THREE.Mesh(K.geo('hsUnitCyl', function () { return new THREE.CylinderGeometry(1, 1, 1, 8); }), mat);
    m.scale.set(r, len, r);
    m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    parent.add(m);
    return m;
  }

  function addRider(g, dy, z, col, hbY, hbZ) {
    var jacket = K.mat(col.jacket, { rough: 0.68, metal: 0.06 });
    var suit = K.mat(0x1c2744, { rough: 0.78 });
    var skin = K.mat(0xf2c49a, { rough: 0.75 });
    var helm = K.mat(col.helmet == null ? 0xffffff : col.helmet, { metal: 0.4, rough: 0.2 });
    var stripe = K.mat(col.jacket, { rough: 0.45 });
    var visor = K.mat(0x0c1a34, { metal: 0.85, rough: 0.05, emissive: 0x2a9ad8, emi: 0.95 });
    var white = K.mat(0xffffff, { rough: 0.55 });
    var glove = K.mat(0x17203a, { rough: 0.7 });
    /* 골반 · 몸통 (앞으로 구부린 스포츠 포즈) */
    part(g, capGeo(0.19, 0.16), suit, 0, dy + 0.08, z + 0.2, Math.PI / 2, 0, 0, 1, 1, 1);
    bone(g, jacket, 0.185, 0, dy + 0.14, z + 0.18, 0, dy + 0.62, z - 0.1);
    /* 구명조끼 반사 스트라이프 2줄 */
    bone(g, white, 0.192, 0, dy + 0.27, z + 0.105, 0, dy + 0.34, z + 0.06);
    bone(g, white, 0.192, 0, dy + 0.44, z - 0.01, 0, dy + 0.51, z - 0.06);
    part(g, K.sphereGeo(0.2, 10), jacket, 0, dy + 0.63, z - 0.1, 0, 0, 0, 1.42, 0.72, 0.95);
    /* 목 · 머리 · 헬멧(반사 바이저) */
    part(g, K.cylGeo(0.075, 0.09, 0.12, 8), skin, 0, dy + 0.74, z - 0.12);
    part(g, K.sphereGeo(0.13, 10), skin, 0, dy + 0.84, z - 0.15);
    part(g, K.sphereGeo(0.235, 14), helm, 0, dy + 0.89, z - 0.13, 0, 0, 0, 1, 0.95, 1.06);
    part(g, K.boxGeo(0.075, 0.1, 0.46), stripe, 0, dy + 1.06, z - 0.13, 0.08);
    var vz = part(g, K.sphereGeo(0.2, 12), visor, 0, dy + 0.875, z - 0.31, -0.18, 0, 0, 0.95, 0.52, 0.42);
    /* 팔: 어깨 → 팔꿈치 → 핸들바 그립 */
    [-1, 1].forEach(function (s) {
      var sx = s * 0.22, ex = s * 0.37;
      bone(g, jacket, 0.085, sx, dy + 0.6, z - 0.09, ex, dy + 0.45, z - 0.27);
      bone(g, suit, 0.072, ex, dy + 0.45, z - 0.27, s * 0.31, hbY - 0.02, hbZ + 0.02);
      part(g, K.sphereGeo(0.09, 8), glove, s * 0.31, hbY, hbZ + 0.01);
      part(g, K.sphereGeo(0.09, 8), jacket, ex, dy + 0.45, z - 0.27);
    });
    /* 다리: 엉덩이 → 무릎 → 발판 (구부린 자세) */
    [-1, 1].forEach(function (s) {
      bone(g, suit, 0.105, s * 0.17, dy + 0.1, z + 0.16, s * 0.35, dy + 0.16, z - 0.2);
      bone(g, suit, 0.09, s * 0.35, dy + 0.16, z - 0.2, s * 0.31, dy - 0.1, z + 0.02);
      part(g, K.boxGeo(0.17, 0.12, 0.32), glove, s * 0.31, dy - 0.13, z - 0.02);
      part(g, K.sphereGeo(0.1, 8), suit, s * 0.35, dy + 0.16, z - 0.2);
    });
    return vz;
  }

  function addFlames(g, xs, y, z, big) {
    var arr = [];
    for (var i = 0; i < xs.length; i++) {
      var fl = new THREE.Mesh(K.coneGeo(big ? 0.22 : 0.17, big ? 1.5 : 1.05, 8),
        new THREE.MeshBasicMaterial({ color: 0x7df3ff, transparent: true, opacity: 0.92, depthWrite: false }));
      fl.rotation.x = Math.PI / 2;
      fl.position.set(xs[i], y, z);
      fl.visible = false;
      g.add(fl);
      arr.push(fl);
    }
    return arr;
  }

  function addShield(g) {
    var s = new THREE.Mesh(K.sphereGeo(2.1, 14),
      new THREE.MeshBasicMaterial({ color: 0x7df3ff, transparent: true, opacity: 0.2, depthWrite: false }));
    s.scale.set(1, 0.72, 1.22);
    s.position.y = 0.75;
    s.visible = false;
    g.add(s);
    return s;
  }
  function addIce(g) {
    var s = new THREE.Mesh(K.geo('hsIce', function () { return new THREE.IcosahedronGeometry(1.35, 0); }),
      new THREE.MeshBasicMaterial({ color: 0xaef6ff, transparent: true, opacity: 0.48, depthWrite: false, wireframe: false }));
    s.scale.set(1.35, 0.95, 2.2);
    s.position.y = 0.78;
    s.visible = false;
    g.add(s);
    return s;
  }

  /* 부드러운 물보라 리본 (보우 스프레이 + 로스터 테일) */
  function addSpray(g, foamTex) {
    var mats = [], meshes = [];
    function ribbon(x, y, z, w, l, rz, rx, baseOp) {
      var m = new THREE.MeshBasicMaterial({ map: foamTex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
      var mesh = new THREE.Mesh(K.geo('hsSprayPlane', function () { return new THREE.PlaneGeometry(1, 1); }), m);
      mesh.position.set(x, y, z);
      mesh.rotation.set(rx || -Math.PI / 2, 0, rz || 0);
      mesh.scale.set(w, l, 1);
      mesh.renderOrder = 2;
      g.add(mesh);
      mats.push({ mat: m, base: baseOp || 0.5 });
      meshes.push(mesh);
      return mesh;
    }
    /* 좌우 보우 스프레이: 앞으로 갈수록 넓어지는 물보라 */
    ribbon(-0.62, 0.22, -0.7, 0.9, 2.6, 0.5, -Math.PI / 2 + 0.12, 0.52);
    ribbon(0.62, 0.22, -0.7, 0.9, 2.6, -0.5, -Math.PI / 2 + 0.12, 0.52);
    /* 후미 로스터 테일(물기둥) */
    ribbon(0, 0.28, 2.7, 1.15, 3.4, 0, -Math.PI / 2 - 0.2, 0.5);
    return { mats: mats, meshes: meshes };
  }

  function lvAccent(lv) {
    if (lv >= 10) return 0xfff3b0;
    if (lv >= 9) return 0xffe27a;
    if (lv >= 7) return 0xff8fdf;
    if (lv >= 5) return 0xffe27a;
    if (lv >= 3) return 0x7dff9a;
    return 0x7df3ff;
  }

  function buildCraft(typeId, col, lv, foamTex) {
    lv = clamp(Math.round(Number(lv) || 1), 1, SKI_MAX);
    var g = new THREE.Group();
    var gloss = clamp(0.22 - lv * 0.012, 0.06, 0.24);
    var metalM = clamp(0.42 + lv * 0.022, 0.4, 0.7);
    var main = K.mat(col.main, { metal: metalM, rough: gloss });
    var trim = K.mat(col.trim, { metal: 0.4, rough: clamp(0.3 - lv * 0.01, 0.12, 0.3) });
    var dark = K.mat(0x1a233c, { metal: 0.45, rough: 0.36 });
    var seat = K.mat(0x121829, { rough: 0.82 });
    var chrome = K.mat(0xe4ecf6, { metal: 0.92, rough: 0.14 });
    var glass = K.mat(0xaef0ff, { metal: 0.45, rough: 0.06, emissive: 0x2f9ac8, emi: 0.55 });
    var accentCol = lvAccent(lv);
    var accentMat = new THREE.MeshBasicMaterial({ color: accentCol });
    var lightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    var flames, shield, ice, radar = null, spray = null;
    var xsFl = [];

    if (typeId === 'kestrel') {
      /* KESTREL — 날렵한 개인용 유선형 제트스키 */
      part(g, hullGeo('kestrel', 1.22, 3.55, 0.62, 0.52), main, 0, 0, 0.05);
      part(g, K.boxGeo(0.15, 0.15, 2.35), trim, 0.53, 0.49, 0.22);
      part(g, K.boxGeo(0.15, 0.15, 2.35), trim, -0.53, 0.49, 0.22);
      part(g, hullGeo('kestrelDeck', 0.84, 2.45, 0.24, 0.55), trim, 0, 0.46, 0.16);
      part(g, K.sphereGeo(0.34, 12), trim, 0, 0.56, -1.14, 0, 0, 0, 1.02, 0.42, 1.5);
      /* 에어 스쿱 */
      part(g, K.boxGeo(0.34, 0.16, 0.5), dark, 0, 0.73, -0.95, 0.3);
      part(g, K.boxGeo(0.2, 0.05, 0.42), accentMat, 0, 0.8, -0.95, 0.3);
      /* 시트 */
      part(g, K.sphereGeo(0.3, 12), seat, 0, 0.7, 0.52, 0, 0, 0, 1.0, 0.36, 2.4);
      /* 핸들바 */
      part(g, K.cylGeo(0.05, 0.06, 0.42, 8), dark, 0, 0.88, -0.3);
      part(g, K.boxGeo(0.78, 0.07, 0.07), dark, 0, 1.08, -0.32);
      part(g, K.boxGeo(0.13, 0.1, 0.1), seat, 0.36, 1.08, -0.32);
      part(g, K.boxGeo(0.13, 0.1, 0.1), seat, -0.36, 1.08, -0.32);
      part(g, K.boxGeo(0.22, 0.05, 0.04), accentMat, 0, 1.13, -0.33);
      /* 리어 스포일러 */
      part(g, K.boxGeo(0.06, 0.3, 0.12), dark, 0.36, 0.88, 1.36);
      part(g, K.boxGeo(0.06, 0.3, 0.12), dark, -0.36, 0.88, 1.36);
      part(g, K.boxGeo(1.02, 0.06, 0.34), trim, 0, 1.04, 1.4, -0.12);
      part(g, K.boxGeo(0.05, 0.2, 0.36), main, 0.52, 1.02, 1.4);
      part(g, K.boxGeo(0.05, 0.2, 0.36), main, -0.52, 1.02, 1.4);
      part(g, K.boxGeo(0.86, 0.04, 0.05), accentMat, 0, 1.07, 1.56);
      /* 측면 핀 */
      part(g, K.boxGeo(0.07, 0.3, 0.72), trim, 0.63, 0.24, 0.78, 0, 0, 0.16);
      part(g, K.boxGeo(0.07, 0.3, 0.72), trim, -0.63, 0.24, 0.78, 0, 0, -0.16);
      /* 헤드라이트 · LED 스트립 */
      part(g, K.sphereGeo(0.09, 8), lightMat, 0, 0.43, -1.68);
      part(g, K.boxGeo(0.36, 0.05, 0.06), accentMat, 0, 0.51, -1.56);
      part(g, K.boxGeo(0.05, 0.06, 1.55), accentMat, 0.6, 0.33, 0.1);
      part(g, K.boxGeo(0.05, 0.06, 1.55), accentMat, -0.6, 0.33, 0.1);
      /* 워터 제트 노즐 */
      part(g, K.cylGeo(0.13, 0.18, 0.4, 10), chrome, 0, 0.28, 1.8, Math.PI / 2);
      part(g, K.cylGeo(0.09, 0.09, 0.1, 8), dark, 0, 0.28, 2.02, Math.PI / 2);
      addRider(g, 0.77, 0.52, col, 1.09, -0.31);
      xsFl = [-0.17, 0.17];
      flames = addFlames(g, xsFl, 0.28, 2.1, false);

    } else if (typeId === 'hydroplane') {
      /* 하이드로플레인 — 긴 선체 + 양옆 스폰손 + 대형 리어 윙 */
      part(g, hullGeo('hp', 0.98, 4.45, 0.56, 0.48), main, 0, 0, 0.05);
      part(g, hullGeo('hpDeck', 0.7, 2.3, 0.24, 0.55), trim, 0, 0.42, 0.18);
      part(g, K.sphereGeo(0.34, 12), glass, 0, 0.72, -0.62, 0, 0, 0, 1.0, 0.72, 1.85);
      part(g, K.cylGeo(0.06, 0.09, 0.3, 8), chrome, 0, 0.44, -2.12, Math.PI / 2);
      /* 스폰손 2기 */
      part(g, hullGeo('hpSpon', 0.46, 2.4, 0.36, 0.46), main, 1.27, 0, 0.3);
      part(g, hullGeo('hpSpon', 0.46, 2.4, 0.36, 0.46), main, -1.27, 0, 0.3);
      part(g, K.sphereGeo(0.2, 10), trim, 1.27, 0.22, -0.74, 0, 0, 0, 0.95, 0.5, 1.6);
      part(g, K.sphereGeo(0.2, 10), trim, -1.27, 0.22, -0.74, 0, 0, 0, 0.95, 0.5, 1.6);
      /* 스트럿 */
      part(g, K.boxGeo(0.66, 0.12, 0.24), dark, 0.82, 0.25, -0.34);
      part(g, K.boxGeo(0.66, 0.12, 0.24), dark, -0.82, 0.25, -0.34);
      part(g, K.boxGeo(0.66, 0.12, 0.24), dark, 0.82, 0.25, 0.9);
      part(g, K.boxGeo(0.66, 0.12, 0.24), dark, -0.82, 0.25, 0.9);
      /* 리어 윙 */
      part(g, K.boxGeo(0.07, 0.56, 0.12), dark, 0.45, 1.0, 1.86);
      part(g, K.boxGeo(0.07, 0.56, 0.12), dark, -0.45, 1.0, 1.86);
      part(g, K.boxGeo(2.72, 0.08, 0.62), trim, 0, 1.3, 1.94, -0.12);
      part(g, K.boxGeo(0.06, 0.34, 0.66), main, 1.37, 1.26, 1.94);
      part(g, K.boxGeo(0.06, 0.34, 0.66), main, -1.37, 1.26, 1.94);
      part(g, K.boxGeo(2.5, 0.05, 0.06), accentMat, 0, 1.33, 2.2);
      /* 핸들바 · 시트 */
      part(g, K.cylGeo(0.05, 0.06, 0.4, 8), dark, 0, 0.84, -0.26);
      part(g, K.boxGeo(0.76, 0.07, 0.07), dark, 0, 1.04, -0.28);
      part(g, K.boxGeo(0.13, 0.1, 0.1), seat, 0.35, 1.04, -0.28);
      part(g, K.boxGeo(0.13, 0.1, 0.1), seat, -0.35, 1.04, -0.28);
      part(g, K.sphereGeo(0.29, 12), seat, 0, 0.66, 0.36, 0, 0, 0, 1.0, 0.38, 2.5);
      /* 핀 · 헤드라이트 · LED */
      part(g, K.boxGeo(0.06, 0.42, 0.62), trim, 1.27, 0.46, 1.24);
      part(g, K.boxGeo(0.06, 0.42, 0.62), trim, -1.27, 0.46, 1.24);
      part(g, K.sphereGeo(0.085, 8), lightMat, 0, 0.36, -2.24);
      part(g, K.boxGeo(0.3, 0.05, 0.05), accentMat, 0, 0.44, -2.1);
      part(g, K.boxGeo(0.05, 0.06, 1.6), accentMat, 1.51, 0.2, 0.3);
      part(g, K.boxGeo(0.05, 0.06, 1.6), accentMat, -1.51, 0.2, 0.3);
      /* 트윈 제트 노즐 */
      part(g, K.cylGeo(0.11, 0.15, 0.36, 10), chrome, 0.24, 0.28, 2.08, Math.PI / 2);
      part(g, K.cylGeo(0.11, 0.15, 0.36, 10), chrome, -0.24, 0.28, 2.08, Math.PI / 2);
      addRider(g, 0.73, 0.36, col, 1.06, -0.28);
      xsFl = [-0.24, 0.24];
      flames = addFlames(g, xsFl, 0.28, 2.36, true);

    } else {
      /* 오프쇼어 전투 보트 — 장갑 선체 + 미사일 포드 + 레이더 */
      part(g, hullGeo('off', 1.86, 3.95, 0.86, 0.7), main, 0, 0, 0.05);
      part(g, K.boxGeo(0.18, 0.24, 3.0), dark, 0.9, 0.78, 0.1);
      part(g, K.boxGeo(0.18, 0.24, 3.0), dark, -0.9, 0.78, 0.1);
      part(g, hullGeo('offDeck', 1.36, 2.95, 0.3, 0.62), trim, 0, 0.6, 0.08);
      /* 함교 · 캐빈 */
      part(g, K.boxGeo(1.06, 0.64, 1.12), trim, 0, 1.14, -0.45);
      part(g, K.boxGeo(1.2, 0.08, 1.26), main, 0, 1.48, -0.45);
      part(g, K.boxGeo(0.94, 0.36, 0.07), glass, 0, 1.22, -1.03, -0.3);
      part(g, K.boxGeo(0.1, 0.07, 1.1), accentMat, 0.55, 1.44, -0.45);
      /* 미사일 포드 2기 */
      part(g, K.boxGeo(0.38, 0.38, 0.95), dark, 0.8, 1.05, 0.55);
      part(g, K.boxGeo(0.38, 0.38, 0.95), dark, -0.8, 1.05, 0.55);
      part(g, K.cylGeo(0.085, 0.085, 0.56, 8), K.mat(0xff4d5d, { rough: 0.4 }), 0.8, 1.19, 0.03, Math.PI / 2);
      part(g, K.cylGeo(0.085, 0.085, 0.56, 8), K.mat(0xff4d5d, { rough: 0.4 }), 0.8, 0.93, 0.03, Math.PI / 2);
      part(g, K.cylGeo(0.085, 0.085, 0.56, 8), K.mat(0xff4d5d, { rough: 0.4 }), -0.8, 1.19, 0.03, Math.PI / 2);
      part(g, K.cylGeo(0.085, 0.085, 0.56, 8), K.mat(0xff4d5d, { rough: 0.4 }), -0.8, 0.93, 0.03, Math.PI / 2);
      /* 레이더 마스트 */
      part(g, K.cylGeo(0.05, 0.05, 0.62, 6), dark, 0, 1.82, -0.45);
      radar = part(g, K.boxGeo(0.64, 0.1, 0.16), accentMat, 0, 2.15, -0.45);
      /* 핸들바 · 시트 */
      part(g, K.cylGeo(0.06, 0.07, 0.36, 8), dark, 0, 1.05, 0.04);
      part(g, K.boxGeo(0.8, 0.07, 0.07), dark, 0, 1.24, 0.02);
      part(g, K.boxGeo(0.14, 0.1, 0.1), seat, 0.36, 1.24, 0.02);
      part(g, K.boxGeo(0.14, 0.1, 0.1), seat, -0.36, 1.24, 0.02);
      part(g, K.sphereGeo(0.32, 12), seat, 0, 0.96, 0.7, 0, 0, 0, 1.05, 0.36, 2.1);
      /* 뱃머리 범퍼 · 헤드라이트 */
      part(g, K.boxGeo(1.05, 0.11, 0.12), chrome, 0, 0.62, -1.92);
      part(g, K.sphereGeo(0.1, 8), lightMat, 0.52, 0.55, -1.88);
      part(g, K.sphereGeo(0.1, 8), lightMat, -0.52, 0.55, -1.88);
      part(g, K.boxGeo(0.72, 0.06, 0.06), accentMat, 0, 0.66, -1.84);
      part(g, K.boxGeo(0.05, 0.07, 2.0), accentMat, 0.95, 0.54, 0.1);
      part(g, K.boxGeo(0.05, 0.07, 2.0), accentMat, -0.95, 0.54, 0.1);
      /* 트윈 아웃보드 엔진 */
      part(g, K.boxGeo(0.42, 0.56, 0.46), dark, 0.48, 0.5, 1.96);
      part(g, K.boxGeo(0.42, 0.56, 0.46), dark, -0.48, 0.5, 1.96);
      part(g, K.cylGeo(0.12, 0.16, 0.36, 10), chrome, 0.48, 0.44, 2.24, Math.PI / 2);
      part(g, K.cylGeo(0.12, 0.16, 0.36, 10), chrome, -0.48, 0.44, 2.24, Math.PI / 2);
      addRider(g, 0.99, 0.66, col, 1.26, 0.03);
      xsFl = [-0.48, 0.48];
      flames = addFlames(g, xsFl, 0.44, 2.52, true);
    }

    /* ── 스키 강화 레벨 비주얼 (광택·데칼·네온·할로) ── */
    var halos = [];
    if (lv >= 3) {
      /* 수면 네온 언더글로우 */
      part(g, K.boxGeo(0.07, 0.05, typeId === 'offshore' ? 3.0 : 2.7), accentMat, typeId === 'offshore' ? 1.0 : 0.66, 0.09, 0.15);
      part(g, K.boxGeo(0.07, 0.05, typeId === 'offshore' ? 3.0 : 2.7), accentMat, typeId === 'offshore' ? -1.0 : -0.66, 0.09, 0.15);
    }
    if (lv >= 5) {
      /* 데크 데칼 스트라이프 */
      var dyT = typeId === 'offshore' ? 0.93 : typeId === 'hydroplane' ? 0.69 : 0.73;
      part(g, K.boxGeo(0.5, 0.02, 0.12), lightMat, 0, dyT, -1.5 + (typeId === 'hydroplane' ? 0.25 : 0), 0, 0.5, 0);
      part(g, K.boxGeo(0.34, 0.02, 0.1), accentMat, 0, dyT, -1.32 + (typeId === 'hydroplane' ? 0.25 : 0), 0, 0.5, 0);
      part(g, K.boxGeo(0.5, 0.02, 0.12), lightMat, 0, dyT, 1.55, 0, -0.5, 0);
    }
    if (lv >= 7) {
      /* 스포일러 라이트 바 확대 · 핀 팁 */
      part(g, K.boxGeo(0.3, 0.07, 0.07), accentMat, typeId === 'kestrel' ? 0.52 : 1.37, typeId === 'offshore' ? 1.0 : 1.26, typeId === 'kestrel' ? 1.54 : 2.18);
      part(g, K.boxGeo(0.3, 0.07, 0.07), accentMat, typeId === 'kestrel' ? -0.52 : -1.37, typeId === 'offshore' ? 1.0 : 1.26, typeId === 'kestrel' ? 1.54 : 2.18);
      part(g, K.boxGeo(0.08, 0.1, 0.4), accentMat, 0, typeId === 'offshore' ? 1.54 : 0.9, typeId === 'offshore' ? -0.85 : -1.5);
    }
    if (lv >= 9) {
      /* 골드 에너지 할로 링 */
      var hr = new THREE.Mesh(K.geo('hsHalo', function () { return new THREE.TorusGeometry(1, 0.04, 6, 30); }), accentMat);
      hr.rotation.x = Math.PI / 2;
      hr.scale.set(typeId === 'offshore' ? 1.55 : typeId === 'hydroplane' ? 1.75 : 1.05, typeId === 'offshore' ? 2.6 : 2.1, 1);
      hr.position.set(0, 0.13, 0.15);
      g.add(hr); halos.push(hr);
      var hr2 = new THREE.Mesh(K.geo('hsHalo2', function () { return new THREE.TorusGeometry(1, 0.06, 6, 18); }), accentMat);
      hr2.rotation.x = Math.PI / 2;
      hr2.scale.set(0.5, 0.5, 1);
      hr2.position.set(0, 0.18, typeId === 'offshore' ? 2.65 : typeId === 'hydroplane' ? 2.5 : 2.25);
      g.add(hr2); halos.push(hr2);
    }

    shield = addShield(g);
    ice = addIce(g);
    spray = addSpray(g, foamTex);
    g.userData = { flames: flames, shield: shield, ice: ice, radar: radar, spray: spray, halos: halos, accentMat: accentMat, accentCol: accentCol, lv: lv, type: typeId };
    return g;
  }

  function makeShadow() {
    var m = new THREE.Mesh(K.geo('hsShadow', function () { return new THREE.CircleGeometry(1, 14); }),
      new THREE.MeshBasicMaterial({ color: 0x031c2c, transparent: true, opacity: 0.3, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    return m;
  }

  /* ══════════════════════════════════════════════════
     v2 월드 빌더 — 밝고 화려한 바다 · 선명한 코스 리본 · 가이드 레일
     · 관중석 & 환호 군중(InstancedMesh) · 깃발 · 중간 기믹
     ══════════════════════════════════════════════════ */
  var CROWD_DAY = [0xff5d5d, 0xffd23d, 0x22e3ff, 0x7dff7a, 0xff8fdf, 0xffffff, 0xff9f1c, 0xb388ff, 0x3ddc97, 0xff6f61];
  var CROWD_NEON = [0x22e3ff, 0xff4fd8, 0xffe27a, 0xffffff, 0x7dff9a, 0x7df3ff, 0xff8fdf, 0xffb347];
  var CROWD_PINK = [0xff6fb5, 0xffffff, 0xffd6ea, 0x7df3ff, 0xffe27a, 0xb388ff, 0xff9fd0, 0x8fe8ff];
  var CROWD_ICE = [0x3a9bff, 0xffffff, 0x9ff6ff, 0xa8c8ff, 0xffe27a, 0x7dffd8, 0xd6f3ff, 0x8f8fff];
  var CROWD_GOLD = [0xffd23d, 0xff5d2e, 0xffffff, 0xffe27a, 0xff8f3d, 0x7dff9a, 0xffb347, 0xfff0a0];
  var SKIN_TONES = [0xf2c49a, 0xe0a878, 0xc98a5a, 0xffd9b8, 0xa86d48];

  function ribbonMesh(tr, latA, latB, y, mat, M) {
    M = M || 130;
    var pos = new Float32Array((M + 1) * 6), nor = new Float32Array((M + 1) * 9), idx = [];
    var i;
    for (i = 0; i <= M; i++) {
      var at = trackAt(tr, i / M * tr.L);
      pos[i * 6] = at.x + at.rx * latA; pos[i * 6 + 1] = y; pos[i * 6 + 2] = at.z + at.rz * latA;
      pos[i * 6 + 3] = at.x + at.rx * latB; pos[i * 6 + 4] = y; pos[i * 6 + 5] = at.z + at.rz * latB;
      for (var nn = 0; nn < 6; nn++) { nor[i * 9 + nn * 3] = 0; nor[i * 9 + nn * 3 + 1] = 1; nor[i * 9 + nn * 3 + 2] = 0; }
    }
    for (i = 0; i < M; i++) { var a = i * 2, b = a + 1, c = a + 2, d = a + 3; idx.push(a, c, b, b, c, d); }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setIndex(idx);
    return new THREE.Mesh(g, mat);
  }

  function buildWorld(tr, G) {
    var def = tr.def, th = def.theme, rng = K.mulberry(def.seed || 7);
    var grp = new THREE.Group();
    var L = tr.L, hw = tr.halfW;
    var crowdPal = def.crowd || (def.id === 'harbor' ? CROWD_NEON : CROWD_DAY);
    G.flags = []; G.spots = []; G.crowd = null;

    /* ── 바다: 바깥은 깊은 바다, 코스 안은 밝은 에메랄드/코랄/시안 리본 ── */
    var waterGeo = K.geo('hsWater', function () { return new THREE.PlaneGeometry(3600, 3600); });
    var water = new THREE.Mesh(waterGeo, K.mat(th.water, { rough: 0.3, metal: 0.2 }));
    water.rotation.x = -Math.PI / 2; water.position.y = 0; grp.add(water);
    var waveTex = makeWaveTexture(th.waveCol);
    waveTex.wrapS = THREE.RepeatWrapping; waveTex.wrapT = THREE.RepeatWrapping;
    waveTex.repeat.set(54, 54);
    var waves = new THREE.Mesh(waterGeo, new THREE.MeshBasicMaterial({ map: waveTex, transparent: true, opacity: (th.waveOp || 0.42), depthWrite: false }));
    waves.rotation.x = -Math.PI / 2; waves.position.y = 0.09; grp.add(waves);

    /* 코스 내부 밝은 물결 리본 */
    var innerMat = new THREE.MeshStandardMaterial({
      color: th.inner, roughness: 0.22, metalness: 0.18, emissive: th.inner, emissiveIntensity: 0.5,
      side: THREE.DoubleSide, transparent: true, opacity: 0.96
    });
    var ribbon = ribbonMesh(tr, -(hw + 0.2), hw + 0.2, 0.045, innerMat);
    ribbon.renderOrder = 0; grp.add(ribbon);
    /* 코스 안쪽 밝은 거품/물결 시트(살짝 위) */
    /* 가장자리 발광 레인 라인 (선명한 경계) */
    var edgeMat = new THREE.MeshBasicMaterial({ color: th.innerGlow, side: THREE.DoubleSide });
    grp.add(ribbonMesh(tr, hw - 0.75, hw - 0.12, 0.1, edgeMat));
    grp.add(ribbonMesh(tr, -hw + 0.12, -hw + 0.75, 0.1, edgeMat));
    var edgeMat2 = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.85 });
    grp.add(ribbonMesh(tr, hw - 1.05, hw - 0.92, 0.1, edgeMat2));
    grp.add(ribbonMesh(tr, -hw + 0.92, -hw + 1.05, 0.1, edgeMat2));

    /* ── 연속 가이드 부표 (InstancedMesh · 화려한 교차색) ── */
    var railStep = 3.4, railN = Math.floor(L / railStep);
    var railGeo = K.geo('hsRailBuoy', function () { return new THREE.CylinderGeometry(0.17, 0.34, 1.05, 8); });
    var railMesh = new THREE.InstancedMesh(railGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), railN * 2);
    var railCols = (th.rails || [0xff4d6d, 0xffffff, 0xffd23d, 0x2ef0ff]).map(function (c) { return new THREE.Color(c); });
    var tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpP = new THREE.Vector3(), tmpS = new THREE.Vector3(1, 1, 1);
    var ri = 0;
    for (var rd = 0; rd < railN; rd++) {
      var rs = rd * railStep + 0.8;
      for (var sideR = -1; sideR <= 1; sideR += 2) {
        var rp = trackXZ(tr, rs, sideR * (hw + 0.55));
        tmpP.set(rp.x, 0.55, rp.z);
        tmpM.compose(tmpP, tmpQ, tmpS);
        railMesh.setMatrixAt(ri, tmpM);
        railMesh.setColorAt(ri, railCols[(rd + (sideR > 0 ? 1 : 0)) % railCols.length]);
        ri++;
      }
    }
    railMesh.instanceMatrix.needsUpdate = true;
    if (railMesh.instanceColor) railMesh.instanceColor.needsUpdate = true;
    grp.add(railMesh);

    /* ── 스카이 돔 ── */
    var skyMat = new THREE.MeshBasicMaterial({ map: K.skyTexture(th.sky), side: THREE.BackSide, fog: false, depthWrite: false });
    var sky = new THREE.Mesh(K.geo('hsSkyDome', function () { return new THREE.SphereGeometry(900, 24, 12); }), skyMat);
    sky.renderOrder = -10; grp.add(sky);
    var sunDisc = new THREE.Mesh(K.geo('hsSunDisc', function () { return new THREE.SphereGeometry(26, 16, 12); }), new THREE.MeshBasicMaterial({ color: th.sunColor, fog: false }));
    grp.add(sunDisc);
    var stars = new THREE.Group();
    if (th.stars) {
      var sg = K.boxGeo(2.2, 2.2, 2.2);
      for (var si = 0; si < 90; si++) {
        var sa = rng() * TAU, se = 0.16 + rng() * 1.3;
        var stm = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ color: si % 3 === 0 ? 0xfff1b8 : 0xdfeeff, fog: false }));
        stm.position.set(Math.cos(sa) * Math.cos(se) * 820, Math.sin(se) * 820, Math.sin(sa) * Math.cos(se) * 820);
        stm.scale.setScalar(0.5 + rng() * 1.3);
        stars.add(stm);
      }
    }
    grp.add(stars);
    var clouds = new THREE.Group();
    if (th.clouds) {
      var cm = new THREE.MeshBasicMaterial({ color: th.clouds, transparent: true, opacity: 0.85, fog: false, depthWrite: false });
      for (var ci = 0; ci < 14; ci++) {
        var cg = new THREE.Group();
        var pn = 3 + Math.floor(rng() * 3);
        for (var pk = 0; pk < pn; pk++) {
          var puff = new THREE.Mesh(K.sphereGeo(1, 10), cm);
          puff.scale.set(16 + rng() * 16, 6 + rng() * 5, 12 + rng() * 10);
          puff.position.set((pk - pn / 2) * 17 + rng() * 6, rng() * 4, rng() * 8);
          cg.add(puff);
        }
        var ca = rng() * TAU, cr = 260 + rng() * 260;
        cg.position.set(Math.cos(ca) * cr, 95 + rng() * 70, Math.sin(ca) * cr);
        clouds.add(cg);
      }
    }
    grp.add(clouds);

    /* ── 관중석 + 환호 군중 + 깃발 ── */
    var placed = [];
    var standCols = th.stand;
    var standTexts = def.banners || ['🏁 DONG-GU CUP', '🚤 GO! GO!', '⚡ HYDRO STRIKE', '🏝️ SPEED UP'];
    var bannerTexs = standTexts.map(function (t, i) { return makeBannerTex(t, [standCols.roof, standCols.body, standCols.roof, standCols.body][i], 0xffffff); });
    var pennantTexs = (standCols.flags || [0xff4d6d, 0xffd23d, 0x2ef0ff]).map(makePennantTex);
    var trimMatS = new THREE.MeshBasicMaterial({ color: standCols.trim });
    var postMat = K.mat(0xeef3fb, { rough: 0.45, metal: 0.2 });
    var bodyMatS = K.mat(standCols.body, { rough: 0.5, metal: 0.12 });
    var roofMatS = K.mat(standCols.roof, { rough: 0.45, metal: 0.12 });
    var tierMat = K.mat(0xf2f6ff, { rough: 0.55 });
    var bannerMat = bannerTexs.map(function (t) { return new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide }); });
    var standN = Math.max(8, Math.round(L / 56));
    var seats = [];
    for (var si2 = 0; si2 < standN; si2++) {
      var frac = (si2 + 0.32) / standN;
      var side = si2 % 2 === 0 ? 1 : -1;
      var sSt = frac * L;
      var at = trackAt(tr, sSt);
      var bp = trackXZ(tr, sSt, side * (hw + 2.0));
      var sg2 = new THREE.Group();
      sg2.position.set(bp.x, 0, bp.z);
      sg2.rotation.y = at.heading;
      var slen = 22, sdep = 5.4, cx = side * sdep / 2;
      part(sg2, K.boxGeo(sdep, 1.25, slen), bodyMatS, cx, 0.62, 0);
      part(sg2, K.boxGeo(sdep * 0.46, 0.55, slen * 0.96), tierMat, side * 1.55, 1.52, 0);
      part(sg2, K.boxGeo(sdep * 0.46, 0.55, slen * 0.96), tierMat, side * 3.6, 1.85, 0);
      part(sg2, K.boxGeo(sdep + 0.7, 0.24, slen + 1.4), roofMatS, cx, 5.05, 0);
      part(sg2, K.boxGeo(0.16, 0.24, slen + 1.4), trimMatS, cx - side * (sdep / 2 + 0.36), 5.02, 0);
      /* 기둥 4개 */
      [[0.45, -1], [0.45, 1], [sdep - 0.45, -1], [sdep - 0.45, 1]].forEach(function (pp) {
        part(sg2, K.boxGeo(0.17, 3.9, 0.17), postMat, side * pp[0], 3.05, pp[1] * (slen / 2 - 0.4));
      });
      /* 배너 (코스 쪽을 바라봄) */
      var bn = new THREE.Mesh(K.geo('hsBannerPlane', function () { return new THREE.PlaneGeometry(1, 1); }), bannerMat[si2 % bannerMat.length]);
      bn.position.set(-side * 0.28, 4.25, 0);
      bn.rotation.y = -side * Math.PI / 2;
      bn.scale.set(11, 1.55, 1);
      sg2.add(bn);
      /* 지붕 위 깃발 장식 */
      for (var fi = -1; fi <= 1; fi++) {
        var fpv = new THREE.Group();
        fpv.position.set(cx, 5.2, fi * (slen / 2 - 2.2));
        part(fpv, K.cylGeo(0.05, 0.05, 1.9, 6), postMat, 0, 0.95, 0);
        var flg = new THREE.Mesh(K.geo('hsFlagPlane', function () { return new THREE.PlaneGeometry(1.7, 1.0); }), new THREE.MeshBasicMaterial({ map: pennantTexs[(si2 + fi + 9) % pennantTexs.length], transparent: true, side: THREE.DoubleSide }));
        flg.position.set(0.88, 1.5, 0);
        fpv.add(flg);
        fpv.rotation.y = side > 0 ? 0 : Math.PI;
        sg2.add(fpv);
        G.flags.push({ pivot: fpv, flag: flg, phase: si2 * 1.7 + fi * 0.9, base: fpv.rotation.y, kind: 'roof' });
      }
      grp.add(sg2);
      placed.push({ x: bp.x, z: bp.z, r: 17 });
      /* 좌석: 2줄 × 10명 */
      var c = Math.cos(at.heading), s1 = Math.sin(at.heading);
      for (var row = 0; row < 2; row++) {
        var lx = side * (row === 0 ? 1.55 : 3.6), ly = row === 0 ? 1.8 : 2.13;
        for (var col = 0; col < 10; col++) {
          var lz = -slen / 2 + 1.6 + col * (slen - 3.2) / 9;
          var wx = bp.x + lx * c + lz * s1, wz = bp.z - lx * s1 + lz * c;
          seats.push({ x: wx, y: ly, z: wz, ax: c, az: -s1, row: row, k: seats.length });
        }
      }
    }
    /* 군중 InstancedMesh: 몸통 · 머리 · 양팔(흔들림 애니메이션) */
    var nSeat = seats.length;
    var bodyGeo = K.geo('hsCrowdBody', function () { return new THREE.CapsuleGeometry(0.22, 0.5, 3, 8); });
    var headGeo = K.geo('hsCrowdHead', function () { return new THREE.SphereGeometry(0.21, 8, 6); });
    var armGeo = K.geo('hsCrowdArm', function () { var g = new THREE.BoxGeometry(0.12, 0.64, 0.12); g.translate(0, 0.32, 0); return g; });
    var cBody = new THREE.InstancedMesh(bodyGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), nSeat);
    var cHead = new THREE.InstancedMesh(headGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), nSeat);
    var cArm = new THREE.InstancedMesh(armGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), nSeat * 2);
    var colTmp = new THREE.Color();
    var arms = [];
    for (var k = 0; k < nSeat; k++) {
      var st = seats[k];
      var shirt = crowdPal[(k * 7 + (st.row * 3)) % crowdPal.length];
      var skin = SKIN_TONES[(k * 5 + 2) % SKIN_TONES.length];
      tmpQ.identity();
      tmpP.set(st.x, st.y + 0.5, st.z); tmpS.set(1, 1, 1);
      tmpM.compose(tmpP, tmpQ, tmpS); cBody.setMatrixAt(k, tmpM);
      cBody.setColorAt(k, colTmp.setHex(shirt));
      tmpP.set(st.x, st.y + 1.14, st.z);
      tmpM.compose(tmpP, tmpQ, tmpS); cHead.setMatrixAt(k, tmpM);
      cHead.setColorAt(k, colTmp.setHex(skin));
      for (var ar = 0; ar < 2; ar++) {
        var sideSign = ar === 0 ? -1 : 1;
        var wx2 = st.x + st.az * sideSign * 0.3, wz2 = st.z + st.ax * sideSign * 0.3;
        arms.push({ i: k * 2 + ar, x: wx2, y: st.y + 0.95, z: wz2, ax: st.ax, az: st.az, phase: (k % 17) * 0.37 + (st.row * 0.5), amp: 0.5 + (k % 5) * 0.06 });
        cArm.setColorAt(k * 2 + ar, colTmp.setHex(shirt));
      }
    }
    cBody.instanceMatrix.needsUpdate = true; cHead.instanceMatrix.needsUpdate = true;
    if (cBody.instanceColor) cBody.instanceColor.needsUpdate = true;
    if (cHead.instanceColor) cHead.instanceColor.needsUpdate = true;
    if (cArm.instanceColor) cArm.instanceColor.needsUpdate = true;
    grp.add(cBody); grp.add(cHead); grp.add(cArm);
    G.crowd = { body: cBody, head: cHead, arm: cArm, arms: arms, n: nSeat };

    /* ── 코스 가장자리 깃발(펄럭임) ── */
    var flagN = Math.round(L / 24);
    for (var fgi = 0; fgi < flagN; fgi++) {
      var fs = (fgi + 0.5) / flagN * L;
      var fside = fgi % 2 === 0 ? 1 : -1;
      var fat = trackAt(tr, fs);
      var fpos = trackXZ(tr, fs, fside * (hw + 1.45));
      var fgrp = new THREE.Group();
      fgrp.position.set(fpos.x, 0, fpos.z);
      fgrp.rotation.y = fat.heading;
      part(fgrp, K.cylGeo(0.06, 0.08, 4.4, 6), postMat, 0, 2.2, 0);
      var pivot = new THREE.Group();
      pivot.position.set(0, 3.75, 0);
      var fp = new THREE.Mesh(K.geo('hsSideFlag', function () { return new THREE.PlaneGeometry(1.25, 1.7); }), new THREE.MeshBasicMaterial({ map: pennantTexs[fgi % pennantTexs.length], transparent: true, side: THREE.DoubleSide }));
      fp.position.set(0.66, -0.2, 0);
      fp.rotation.z = Math.PI / 2;
      pivot.add(fp);
      fgrp.add(pivot);
      grp.add(fgrp);
      G.flags.push({ pivot: pivot, flag: fp, phase: fgi * 0.9, base: 0, kind: 'side' });
    }

    /* ── 스타트·피니시 게이트 ── */
    var gate = new THREE.Group();
    var gx = hw + 1.6;
    var pillarMat = K.mat(0xf4f8ff, { rough: 0.45 });
    [-gx, gx].forEach(function (x) {
      part(gate, K.boxGeo(0.85, 8.2, 0.85), pillarMat, x, 4.1, 0);
      part(gate, K.boxGeo(0.95, 1.1, 0.95), K.mat(th.stand.roof, { rough: 0.45 }), x, 3.0, 0);
      part(gate, K.boxGeo(0.95, 0.5, 0.95), trimMatS, x, 6.4, 0);
    });
    part(gate, K.boxGeo(gx * 2 + 0.9, 1.05, 1.15), pillarMat, 0, 8.2, 0);
    part(gate, K.boxGeo(gx * 2 + 0.5, 0.2, 1.2), trimMatS, 0, 8.85, 0);
    var ban = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, 1.9), new THREE.MeshBasicMaterial({ map: makeGateTexture(), transparent: true, side: THREE.DoubleSide }));
    ban.position.set(0, 6.7, 0.62); gate.add(ban);
    var lineTex = makeCheckerTexture();
    lineTex.wrapS = THREE.RepeatWrapping; lineTex.wrapT = THREE.RepeatWrapping;
    lineTex.repeat.set(Math.max(2, Math.round(hw / 2)), 1);
    var line = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, 1.9), new THREE.MeshBasicMaterial({ map: lineTex }));
    line.rotation.x = -Math.PI / 2; line.position.set(0, 0.12, 0); gate.add(line);
    var g0 = trackAt(tr, 0);
    gate.position.set(g0.x, 0, g0.z);
    gate.rotation.y = g0.heading;
    grp.add(gate);

    /* ── 부스터 링 ── */
    (def.rings || []).forEach(function (rf, ringIdx) {
      var rs = rf[0] * L, rl = rf[1] || 0;
      var pos = trackAt(tr, rs);
      var lp = trackXZ(tr, rs, rl);
      var rg = new THREE.Group();
      rg.position.set(lp.x, 0, lp.z);
      rg.rotation.y = Math.atan2(pos.tx, pos.tz);
      var ringMat = new THREE.MeshBasicMaterial({ color: th.ring, transparent: true, opacity: 1 });
      var torus = new THREE.Mesh(K.geo('hsRingTorus', function () { return new THREE.TorusGeometry(2.6, 0.32, 8, 26); }), ringMat);
      torus.position.y = 2.6; rg.add(torus);
      var torus2 = new THREE.Mesh(K.geo('hsRingTorus2', function () { return new THREE.TorusGeometry(2.6, 0.1, 6, 26); }), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      torus2.position.y = 2.6; rg.add(torus2);
      var discMat = new THREE.MeshBasicMaterial({ color: th.ring, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });
      var disc = new THREE.Mesh(K.geo('hsRingDisc', function () { return new THREE.CircleGeometry(2.45, 24); }), discMat);
      disc.position.y = 2.6; rg.add(disc);
      grp.add(rg);
      G.rings.push({ s: rs, lat: rl, mesh: rg, torus: torus, torus2: torus2, disc: disc, ringMat: ringMat, discMat: discMat, cd: 0, cds: [0, 0, 0, 0, 0, 0], col: th.ring });
    });

    /* ── 아이템 상자 ── */
    var boxMat = new THREE.MeshBasicMaterial({ map: makeBoxTexture() });
    var boxGlowMat = new THREE.MeshBasicMaterial({ color: 0xfff3a0, transparent: true, opacity: 0.22, depthWrite: false });
    (def.boxes || []).forEach(function (bf) {
      var bs = bf * L;
      var pos = trackAt(tr, bs);
      [-3.4, 0, 3.4].forEach(function (bl) {
        var lp = trackXZ(tr, bs, bl);
        var bg = new THREE.Group();
        bg.position.set(lp.x, 0, lp.z);
        bg.rotation.y = Math.atan2(pos.tx, pos.tz);
        var cube = new THREE.Mesh(K.boxGeo(1.55, 1.55, 1.55), boxMat);
        cube.position.y = 1.55; bg.add(cube);
        var glow = new THREE.Mesh(K.geo('hsBoxGlow', function () { return new THREE.SphereGeometry(1.25, 10, 8); }), boxGlowMat);
        glow.position.y = 1.55; bg.add(glow);
        grp.add(bg);
        G.boxes.push({ s: bs, lat: bl, mesh: bg, cube: cube, glow: glow, cd: 0 });
      });
    });

    /* ── 점프 램프 (연속 램프 포함) ── */
    (def.ramps || []).forEach(function (rp, rpi) {
      var rs = rp[0] * L, rl = rp[1] || 0;
      var pos = trackAt(tr, rs);
      var lp = trackXZ(tr, rs, rl);
      var rg = new THREE.Group();
      rg.position.set(lp.x, 0, lp.z);
      rg.rotation.y = pos.heading;
      var deck = new THREE.Mesh(K.boxGeo(5.8, 0.45, 6.6), K.mat(th.ramp || 0xffd23d, { rough: 0.5 }));
      deck.position.set(0, 0.98, 0); deck.rotation.x = 0.34; rg.add(deck);
      for (var st = -1; st <= 1; st++) {
        var stripe = new THREE.Mesh(K.boxGeo(1.05, 0.07, 6.62), K.mat(0x1c2238, { rough: 0.6 }));
        stripe.position.set(st * 1.75, 0.26, 0); deck.add(stripe);
      }
      part(rg, K.boxGeo(6.0, 0.5, 7.0), K.mat(0x7a869c, { rough: 0.65 }), 0, 0.15, 0);
      part(rg, K.boxGeo(0.3, 1.6, 5.6), K.mat(0xff7a3d, { rough: 0.55 }), -2.92, 0.95, 0.6);
      part(rg, K.boxGeo(0.3, 1.6, 5.6), K.mat(0xff7a3d, { rough: 0.55 }), 2.92, 0.95, 0.6);
      part(rg, K.boxGeo(5.6, 0.08, 0.3), trimMatS, 0, 0.42, -3.3);
      grp.add(rg);
      G.ramps.push({ s: rs, lat: rl, mesh: rg });
    });

    /* ── 중간 기믹: 급류 가속 존 · 장애물 기뢰 · 무빙 게이트 ── */
    buildGimmicks(tr, G, grp, th, hw, L);

    /* ── 풍경 소품 (밝고 화사한 팔레트) ── */
    function tryPlace(count, minOff, maxOff, radius, makeFn) {
      var tries = 0, n = 0;
      while (n < count && tries < count * 10) {
        tries++;
        var s = rng() * L;
        var side = rng() < 0.5 ? -1 : 1;
        var off = hw + minOff + rng() * (maxOff - minOff);
        var pp = trackXZ(tr, s, side * off);
        if (distToTrack(tr, pp.x, pp.z) < hw + minOff * 0.8) continue;
        var ok = true;
        for (var q = 0; q < placed.length; q++) {
          var dx = placed[q].x - pp.x, dz = placed[q].z - pp.z;
          if (dx * dx + dz * dz < (placed[q].r + radius) * (placed[q].r + radius) * 0.4) { ok = false; break; }
        }
        if (!ok) continue;
        var obj = makeFn(rng);
        obj.position.set(pp.x, 0, pp.z);
        obj.rotation.y = rng() * TAU;
        grp.add(obj);
        placed.push({ x: pp.x, z: pp.z, r: radius });
        n++;
      }
    }
    function makePalm() {
      var pg = new THREE.Group();
      part(pg, K.cylGeo(0.24, 0.42, 5.0, 6), K.mat(0xb48a52, { rough: 0.9 }), 0, 2.5, 0, 0, 0, 0.08);
      for (var li = 0; li < 7; li++) {
        var leaf = new THREE.Mesh(K.boxGeo(3.4, 0.14, 0.9), K.mat(li % 2 ? 0x3fd47a : 0x2fc068, { rough: 0.85, flat: true }));
        var la = li / 7 * TAU;
        leaf.position.set(Math.cos(la) * 1.45, 5.25, Math.sin(la) * 1.45);
        leaf.rotation.y = -la; leaf.rotation.z = -0.35;
        pg.add(leaf);
      }
      part(pg, K.sphereGeo(0.3, 8), K.mat(0xffd23d, { basic: true }), 0.18, 5.0, 0);
      return pg;
    }
    if (def.id === 'oasis') {
      tryPlace(5, 24, 52, 26, function (r) {
        var pg = new THREE.Group();
        var h = 18 + r() * 18, rad = 11 + r() * 9;
        var m = new THREE.Mesh(K.geo('hsPyr', function () { return new THREE.ConeGeometry(1, 1, 4); }), K.mat(0xffd98a, { flat: true, rough: 0.85 }));
        m.scale.set(rad, h, rad); m.position.y = h / 2; m.rotation.y = Math.PI / 4; pg.add(m);
        var cap = new THREE.Mesh(K.geo('hsPyr', function () { return new THREE.ConeGeometry(1, 1, 4); }), K.mat(0xfff0c0, { flat: true, rough: 0.8 }));
        cap.scale.set(rad * 0.2, h * 0.2, rad * 0.2); cap.position.y = h - h * 0.1; cap.rotation.y = Math.PI / 4; pg.add(cap);
        var base = new THREE.Mesh(K.cylGeo(rad * 1.5, rad * 1.62, 1.4, 8), K.mat(0xf2dc9e, { rough: 0.9 }));
        base.position.y = 0.3; pg.add(base);
        return pg;
      });
      tryPlace(12, 9, 34, 10, function (r) {
        var pg = new THREE.Group();
        var rad = 5 + r() * 4;
        var sand = new THREE.Mesh(K.cylGeo(rad, rad * 1.25, 1.5, 10), K.mat(0xffe8ac, { rough: 0.9 })); sand.position.y = 0.4; pg.add(sand);
        var grass = new THREE.Mesh(K.cylGeo(rad * 0.72, rad * 0.85, 0.5, 10), K.mat(0x86e07e, { rough: 0.85 })); grass.position.y = 1.25; pg.add(grass);
        var pn = 1 + Math.floor(r() * 3);
        for (var pi = 0; pi < pn; pi++) {
          var pm = makePalm(); pm.position.set((r() - 0.5) * rad, 1.4, (r() - 0.5) * rad); pm.scale.setScalar(0.85 + r() * 0.5); pg.add(pm);
        }
        return pg;
      });
      tryPlace(8, 12, 40, 12, function (r) {
        var pg = new THREE.Group();
        var rad = 3 + r() * 4;
        var rock = new THREE.Mesh(K.sphereGeo(1, 10), K.mat(0xd8c6a8, { flat: true, rough: 0.9 }));
        rock.scale.set(rad, rad * 0.7, rad * 0.85); rock.position.y = rad * 0.25; pg.add(rock);
        return pg;
      });
    } else if (def.id === 'gorge') {
      tryPlace(9, 14, 40, 18, function (r) {
        var pg = new THREE.Group();
        var col = [0xf58a62, 0xe86f4c, 0xffab6e][Math.floor(r() * 3)];
        var h = 16 + r() * 24, rad = 7 + r() * 8;
        var m = new THREE.Mesh(K.geo('hsMesa', function () { return new THREE.ConeGeometry(0.8, 1, 6); }), K.mat(col, { flat: true, rough: 0.9 }));
        m.scale.set(rad, h, rad); m.position.y = h / 2 - 0.4; m.rotation.y = r() * TAU; pg.add(m);
        var top = new THREE.Mesh(K.cylGeo(rad * 0.5, rad * 0.62, 1.6, 6), K.mat(0xffc48a, { flat: true, rough: 0.9 }));
        top.position.y = h * 0.82; top.rotation.y = m.rotation.y; pg.add(top);
        return pg;
      });
      tryPlace(6, 11, 30, 15, function (r) {
        var pg = new THREE.Group();
        var R = 7 + r() * 4, T = 1.7 + r() * 0.7;
        var col = [0xf58a62, 0xe86f4c][Math.floor(r() * 2)];
        var m = new THREE.Mesh(K.geo('hsArch', function () { return new THREE.TorusGeometry(1, 0.2, 8, 18, Math.PI); }), K.mat(col, { flat: true, rough: 0.9 }));
        m.scale.set(R, R, T * 5); m.position.y = R * 0.92; pg.add(m);
        [-1, 1].forEach(function (sx) {
          var leg = new THREE.Mesh(K.cylGeo(T, T * 1.3, R * 0.8, 7), K.mat(col, { flat: true, rough: 0.9 }));
          leg.position.set(sx * R, R * 0.4, 0); leg.scale.z = 1.6; pg.add(leg);
        });
        /* 아치 조명 불빛 */
        for (var li2 = 0; li2 < 5; li2++) {
          var la2 = li2 / 4 * Math.PI;
          var lb = new THREE.Mesh(K.sphereGeo(0.32, 8), new THREE.MeshBasicMaterial({ color: li2 % 2 ? 0xfff3a0 : 0xff8fd0 }));
          lb.position.set(Math.cos(la2) * R, R * 0.92 + Math.sin(la2) * R, 0);
          pg.add(lb);
        }
        pg.scale.setScalar(1 + r() * 0.4);
        return pg;
      });
      tryPlace(8, 10, 36, 10, function (r) {
        var pg = new THREE.Group();
        var col = [0xe8785a, 0xd2654a, 0xff9a6a][Math.floor(r() * 3)];
        var h = 22 + r() * 26;
        var a = new THREE.Mesh(K.coneGeo(1, 1, 5), K.mat(col, { flat: true, rough: 0.9 }));
        a.scale.set(6 + r() * 4, h, 6 + r() * 3); a.position.y = h / 2 - 0.5; pg.add(a);
        var b = new THREE.Mesh(K.coneGeo(1, 1, 5), K.mat(col, { flat: true, rough: 0.9 }));
        b.scale.set(3.5, h * 0.55, 3.5); b.position.set(5, h * 0.27, 2); pg.add(b);
        return pg;
      });
    } else if (def.id === 'harbor') {
      var bldTexs = [makeWindowTexture('#9ff6ff', '#ff8fe8', 11), makeWindowTexture('#ffe27a', '#9ff6ff', 23), makeWindowTexture('#ff8fe8', '#ffc06b', 37), makeWindowTexture('#b6c8ff', '#fff3a0', 53)];
      tryPlace(16, 16, 46, 20, function (r) {
        var pg = new THREE.Group();
        var w = 9 + r() * 9, d = 9 + r() * 9, h = 16 + r() * 46;
        var t2 = bldTexs[Math.floor(r() * bldTexs.length)].clone();
        t2.needsUpdate = true;
        t2.wrapS = t2.wrapT = THREE.RepeatWrapping;
        t2.repeat.set(Math.max(1, Math.round(w / 8)), Math.max(1, Math.round(h / 14)));
        var m = new THREE.Mesh(K.boxGeo(1, 1, 1), new THREE.MeshBasicMaterial({ map: t2 }));
        m.scale.set(w, h, d); m.position.y = h / 2; pg.add(m);
        var roof = new THREE.Mesh(K.boxGeo(1, 1, 1), K.mat(0x1a2a5a, { rough: 0.8 }));
        roof.scale.set(w * 1.04, 0.8, d * 1.04); roof.position.y = h + 0.4; pg.add(roof);
        if (r() < 0.75) {
          var neon = new THREE.Mesh(K.boxGeo(1, 1, 1), new THREE.MeshBasicMaterial({ color: r() < 0.5 ? 0x22e3ff : 0xff4fd8 }));
          neon.scale.set(w * 1.03, 0.6, 0.6); neon.position.y = h * 0.87; pg.add(neon);
        }
        return pg;
      });
      tryPlace(6, 13, 38, 14, function (r) {
        var pg = new THREE.Group();
        var yM = K.mat(r() < 0.5 ? 0xff8a4d : 0xffd24d, { rough: 0.55 }), dM = K.mat(0x2c3a5e, { rough: 0.65 });
        part(pg, K.boxGeo(1.6, 26, 1.6), yM, 0, 13, 0);
        part(pg, K.boxGeo(1.6, 1.2, 1.6), K.mat(0xffffff, { basic: true }), 0, 26.2, 0);
        part(pg, K.boxGeo(22, 1.2, 1.4), yM, 7, 25, 0);
        part(pg, K.boxGeo(0.3, 6, 0.3), dM, 14, 21.5, 0);
        part(pg, K.boxGeo(2.2, 1.6, 1.6), dM, 14, 17.8, 0);
        part(pg, K.boxGeo(9, 0.5, 0.5), yM, 4.2, 27.2, 0, 0, 0, -0.32);
        part(pg, K.sphereGeo(0.55, 8), new THREE.MeshBasicMaterial({ color: 0xff5d7a }), 18, 24.6, 0);
        return pg;
      });
      tryPlace(2, 12, 24, 14, function () {
        var pg = new THREE.Group();
        var white = K.mat(0xf4f8ff, { rough: 0.65 }), red = K.mat(0xff5d7a, { rough: 0.55 });
        part(pg, K.cylGeo(3.2, 4.0, 2.0, 12), K.mat(0x9aa8cc, { rough: 0.8 }), 0, 0.8, 0);
        part(pg, K.cylGeo(1.9, 2.6, 7, 12), white, 0, 5.4, 0);
        part(pg, K.cylGeo(2.05, 2.2, 2.0, 12), red, 0, 5.6, 0);
        part(pg, K.cylGeo(1.5, 1.9, 7, 12), white, 0, 12.2, 0);
        part(pg, K.cylGeo(2.0, 1.7, 0.7, 12), red, 0, 16.0, 0);
        part(pg, K.cylGeo(1.25, 1.25, 2.2, 10), new THREE.MeshBasicMaterial({ color: 0xfff3b0 }), 0, 17.4, 0);
        part(pg, K.coneGeo(1.7, 2.0, 10), red, 0, 19.4, 0);
        return pg;
      });
      /* 네온 서치라이트 빔 (회전) */
      for (var spi = 0; spi < 4; spi++) {
        var spS = (spi + 0.2) / 4 * L;
        var spSide = spi % 2 === 0 ? 1 : -1;
        var spPos = trackXZ(tr, spS, spSide * (hw + 12));
        var beamMat = new THREE.MeshBasicMaterial({ color: spi % 2 ? 0x9ff6ff : 0xff9fe8, transparent: true, opacity: 0.11, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
        var beam = new THREE.Mesh(K.geo('hsBeamCone', function () { return new THREE.ConeGeometry(2.4, 34, 12, 1, true); }), beamMat);
        var spGrp = new THREE.Group();
        spGrp.position.set(spPos.x, 16, spPos.z);
        beam.position.set(0, 0, 0);
        beam.rotation.x = Math.PI;
        beam.position.y = 17;
        spGrp.add(beam);
        grp.add(spGrp);
        G.spots.push({ grp: spGrp, beam: beam, phase: spi * 1.6, speed: 0.5 + spi * 0.13 });
      }
    } else if (def.id === 'cherry') {
      /* ── 🌸 벚꽃 수로: 벚꽃 나무·분홍 꽃섬·붉은 아치 다리·수면 등불 ── */
      var pinkTones = [0xff8fc6, 0xffa8d4, 0xffc4e2, 0xffd9ee];
      var makeBlossom = function (r, big) {
        var pg = new THREE.Group();
        var sc = big ? 1.5 : 1;
        var bark = K.mat(0x7a4a3a, { rough: 0.9 });
        part(pg, K.cylGeo(0.26 * sc, 0.42 * sc, 4.6 * sc, 6), bark, 0, 2.3 * sc, 0, 0, 0, 0.06);
        part(pg, K.cylGeo(0.14 * sc, 0.2 * sc, 2.6 * sc, 5), bark, 0.7 * sc, 4.3 * sc, 0.2, 0, 0, -0.7);
        part(pg, K.cylGeo(0.14 * sc, 0.2 * sc, 2.4 * sc, 5), bark, -0.65 * sc, 4.2 * sc, -0.1, 0.5, 0, 0.75);
        for (var bi = 0; bi < 6; bi++) {
          var ba = bi / 6 * TAU + r() * 0.5, br = (bi % 2 ? 1.7 : 2.5) * sc;
          var bloom = new THREE.Mesh(K.sphereGeo(1, 10), K.mat(pinkTones[bi % pinkTones.length], { rough: 0.85 }));
          bloom.scale.set((1.5 + r() * 0.9) * sc, (1.05 + r() * 0.45) * sc, (1.5 + r() * 0.9) * sc);
          bloom.position.set(Math.cos(ba) * br, (5.2 + r() * 1.2) * sc, Math.sin(ba) * br);
          pg.add(bloom);
        }
        var topBloom = new THREE.Mesh(K.sphereGeo(1, 10), K.mat(0xffe2f2, { rough: 0.85 }));
        topBloom.scale.set(2.1 * sc, 1.35 * sc, 2.1 * sc); topBloom.position.y = 6.1 * sc; pg.add(topBloom);
        return pg;
      };
      /* 분홍 꽃섬 (작은 섬 + 벚꽃 나무) */
      tryPlace(15, 9, 34, 10, function (r) {
        var pg = new THREE.Group();
        var rad = 4 + r() * 3.6;
        var bank = new THREE.Mesh(K.cylGeo(rad, rad * 1.22, 1.3, 10), K.mat(0xffd0e2, { rough: 0.9 })); bank.position.y = 0.4; pg.add(bank);
        var top = new THREE.Mesh(K.cylGeo(rad * 0.74, rad * 0.86, 0.5, 10), K.mat(0x9fe8b4, { rough: 0.85 })); top.position.y = 1.2; pg.add(top);
        var tn = 1 + Math.floor(r() * 3);
        for (var ti = 0; ti < tn; ti++) { var tr2 = makeBlossom(r, false); tr2.position.set((r() - 0.5) * rad, 1.35, (r() - 0.5) * rad); tr2.scale.setScalar(0.8 + r() * 0.45); pg.add(tr2); }
        return pg;
      });
      /* 큰 벚꽃 나무 군락 */
      tryPlace(7, 12, 34, 14, function (r) {
        var pg = new THREE.Group();
        var n2 = 2 + Math.floor(r() * 2);
        for (var qi = 0; qi < n2; qi++) { var tr3 = makeBlossom(r, true); tr3.position.set((r() - 0.5) * 7, 0, (r() - 0.5) * 7); tr3.scale.setScalar(1.1 + r() * 0.6); pg.add(tr3); }
        return pg;
      });
      /* 붉은 아치 다리 (토리이풍) + 등불 */
      tryPlace(6, 11, 30, 13, function (r) {
        var pg = new THREE.Group();
        var R = 6.5 + r() * 2.5, T = 1.1 + r() * 0.4;
        var red = K.mat(0xe8455a, { rough: 0.55 });
        var arch = new THREE.Mesh(K.geo('hsSakuraArch', function () { return new THREE.TorusGeometry(1, 0.2, 8, 18, Math.PI); }), red);
        arch.scale.set(R, R * 0.8, T * 4); arch.position.y = 2.2; pg.add(arch);
        [-1, 1].forEach(function (sx) {
          part(pg, K.cylGeo(0.55, 0.7, 5.2, 8), red, sx * R, 2.5, 0);
          part(pg, K.boxGeo(1.8, 0.4, 1.8), K.mat(0xffd23d, { rough: 0.5 }), sx * R, 5.2, 0);
        });
        part(pg, K.boxGeo(R * 2 + 1.6, 0.5, 1.1), red, 0, R * 0.8 + 2.4, 0);
        for (var li = -1; li <= 1; li++) {
          var lamp = new THREE.Mesh(K.sphereGeo(0.52, 10), new THREE.MeshBasicMaterial({ color: li === 0 ? 0xfff3a0 : 0xffb0d8 }));
          lamp.position.set(li * R * 0.62, R * 0.8 + 1.5, 0); pg.add(lamp);
        }
        return pg;
      });
      /* 수면 등불 (분홍·금빛 발광 구) */
      tryPlace(8, 7, 22, 7, function (r) {
        var pg = new THREE.Group();
        var lc = [0xffd27a, 0xff9fd0, 0xfff0b0][Math.floor(r() * 3)];
        var ball = new THREE.Mesh(K.sphereGeo(0.9 + r() * 0.5, 10), new THREE.MeshBasicMaterial({ color: lc }));
        ball.position.y = 1.1; pg.add(ball);
        var base = new THREE.Mesh(K.cylGeo(1.1, 1.3, 0.35, 10), K.mat(0x8a5a4a, { rough: 0.8 })); base.position.y = 0.2; pg.add(base);
        return pg;
      });
    } else if (def.id === 'glacier') {
      /* ── 🧊 빙하 피오르드: 빙산·얼음 수정·얼음 아치·고드름·설빙 기둥 ── */
      var iceTones = [0xffffff, 0xd6f6ff, 0x9ff0ff, 0x6fd8ff, 0xbfe8ff];
      var makeIceberg = function (r, hMin, hMax) {
        var pg = new THREE.Group();
        var h = hMin + r() * (hMax - hMin), rad = 5 + r() * 6;
        var m = new THREE.Mesh(K.coneGeo(1, 1, 5), K.mat(iceTones[Math.floor(r() * iceTones.length)], { flat: true, rough: 0.35, metal: 0.1, emissive: 0x6fd8ff, emi: 0.12 }));
        m.scale.set(rad, h, rad); m.position.y = h / 2 - 0.4; m.rotation.y = r() * TAU; pg.add(m);
        var cap = new THREE.Mesh(K.coneGeo(1, 1, 5), K.mat(0xffffff, { flat: true, rough: 0.25 }));
        cap.scale.set(rad * 0.5, h * 0.46, rad * 0.5); cap.position.y = h * 0.78; cap.rotation.y = m.rotation.y + 0.4; pg.add(cap);
        return pg;
      };
      tryPlace(14, 13, 42, 16, function (r) { return makeIceberg(r, 14, 34); });
      /* 얼음 수정 군락 */
      tryPlace(10, 9, 30, 9, function (r) {
        var pg = new THREE.Group();
        var rad = 3.5 + r() * 3;
        var fl = new THREE.Mesh(K.cylGeo(rad, rad * 1.25, 0.6, 8), K.mat(0xeafcff, { flat: true, rough: 0.5 }));
        fl.position.y = 0.3; fl.scale.z = 0.75; pg.add(fl);
        var cn = 2 + Math.floor(r() * 3);
        for (var ci2 = 0; ci2 < cn; ci2++) {
          var ch = 4 + r() * 8;
          var cr = new THREE.Mesh(K.geo('hsIceCrystal', function () { return new THREE.OctahedronGeometry(1, 0); }), K.mat(ci2 % 2 ? 0x9ff6ff : 0xd6fbff, { flat: true, rough: 0.2, emissive: 0x8fe8ff, emi: 0.25 }));
          cr.scale.set(1.1 + r() * 0.7, ch * 0.6, 1.1 + r() * 0.7); cr.position.set((r() - 0.5) * rad, ch * 0.55, (r() - 0.5) * rad); cr.rotation.y = r() * TAU; pg.add(cr);
        }
        return pg;
      });
      /* 얼음 아치 + 고드름 */
      tryPlace(6, 11, 30, 13, function (r) {
        var pg = new THREE.Group();
        var R = 6.5 + r() * 2.5, T = 1.0 + r() * 0.4;
        var ice = K.mat(0xc8f6ff, { rough: 0.2, metal: 0.15, emissive: 0x7fe3ff, emi: 0.25 });
        var arch = new THREE.Mesh(K.geo('hsIceArch', function () { return new THREE.TorusGeometry(1, 0.22, 8, 18, Math.PI); }), ice);
        arch.scale.set(R, R * 0.85, T * 4); arch.position.y = 1.8; pg.add(arch);
        [-1, 1].forEach(function (sx) { part(pg, K.cylGeo(0.7, 0.95, 4.4, 7), ice, sx * R, 2.2, 0); });
        var icMat = new THREE.MeshBasicMaterial({ color: 0xeafcff });
        for (var ii = 0; ii < 5; ii++) {
          var ia = (ii + 0.5) / 5 * Math.PI;
          part(pg, K.coneGeo(0.3, 1.7, 6), icMat, Math.cos(ia) * R, 1.8 + Math.sin(ia) * R * 0.85 - 0.9, 0, Math.PI);
        }
        return pg;
      });
      /* 눈 덮인 얼음 기둥 (니들) */
      tryPlace(8, 10, 34, 10, function (r) {
        var pg = new THREE.Group();
        var h = 18 + r() * 24;
        var m = new THREE.Mesh(K.coneGeo(1, 1, 6), K.mat(r() < 0.5 ? 0xdff6ff : 0xa8ecff, { flat: true, rough: 0.3 }));
        m.scale.set(4 + r() * 3, h, 4 + r() * 2); m.position.y = h / 2 - 0.5; pg.add(m);
        return pg;
      });
    } else {
      /* ── 🌋 골드 볼케이노: 황금 화산·보물 기둥·금괴 바위·용암 분출 ── */
      var goldRock = [0xffc63d, 0xffa62e, 0xffd86b, 0xe8822a];
      tryPlace(8, 14, 42, 18, function (r) {
        var pg = new THREE.Group();
        var h = 20 + r() * 26, rad = 9 + r() * 8;
        var m = new THREE.Mesh(K.geo('hsVolcano', function () { return new THREE.ConeGeometry(1, 1, 7); }), K.mat(r() < 0.5 ? 0x9a4220 : 0xb8532a, { flat: true, rough: 0.9 }));
        m.scale.set(rad, h, rad); m.position.y = h / 2 - 0.4; m.rotation.y = r() * TAU; pg.add(m);
        var crater = new THREE.Mesh(K.cylGeo(rad * 0.26, rad * 0.34, 1.4, 8), K.mat(0xffe066, { basic: true })); crater.position.y = h * 0.93; pg.add(crater);
        var glow = new THREE.Mesh(K.sphereGeo(rad * 0.24, 8), new THREE.MeshBasicMaterial({ color: 0xfff3a0 }));
        glow.position.y = h * 0.97; glow.scale.y = 0.55; pg.add(glow);
        for (var li2 = 0; li2 < 3; li2++) {
          var la = r() * TAU;
          var flow = new THREE.Mesh(K.boxGeo(rad * 0.16, h * 0.62, 0.5), new THREE.MeshBasicMaterial({ color: 0xffb02e }));
          flow.position.set(Math.cos(la) * rad * 0.42, h * 0.48, Math.sin(la) * rad * 0.42); flow.rotation.y = -la; flow.rotation.z = Math.cos(la) * 0.34; pg.add(flow);
        }
        return pg;
      });
      /* 금빛 보물 기둥 (오벨리스크) */
      tryPlace(7, 11, 30, 12, function (r) {
        var pg = new THREE.Group();
        var h = 10 + r() * 12;
        var gold = K.mat(0xffd23d, { rough: 0.3, metal: 0.45, emissive: 0xffa62e, emi: 0.2 });
        part(pg, K.boxGeo(2.2, h, 2.2), gold, 0, h / 2, 0);
        part(pg, K.boxGeo(3.0, 0.8, 3.0), K.mat(0x8a3a1f, { rough: 0.7 }), 0, 0.4, 0);
        var tip = new THREE.Mesh(K.coneGeo(1.4, 2.6, 4), K.mat(0xfff0a0, { basic: true })); tip.position.y = h + 1.2; tip.rotation.y = Math.PI / 4; pg.add(tip);
        var orb = new THREE.Mesh(K.sphereGeo(0.8, 10), new THREE.MeshBasicMaterial({ color: 0xfff6c0 })); orb.position.y = h + 3.0; pg.add(orb);
        return pg;
      });
      /* 금빛 바위 / 금괴 언덕 */
      tryPlace(12, 8, 30, 9, function (r) {
        var pg = new THREE.Group();
        var rad = 3 + r() * 3.6;
        var rock = new THREE.Mesh(K.sphereGeo(1, 8), K.mat(goldRock[Math.floor(r() * goldRock.length)], { flat: true, rough: 0.4, metal: 0.25 })); rock.position.y = rad * 0.35; rock.scale.set(rad, rad * 0.7, rad * 0.85); pg.add(rock);
        var n2 = 1 + Math.floor(r() * 3);
        for (var bi2 = 0; bi2 <= n2; bi2++) {
          var nug = new THREE.Mesh(K.boxGeo(1.2 + r(), 0.9 + r() * 0.5, 1.1 + r()), K.mat(0xffe680, { rough: 0.3, metal: 0.4 })); nug.position.set((r() - 0.5) * rad * 1.2, rad * 0.72 + r() * 0.4, (r() - 0.5) * rad); nug.rotation.y = r() * TAU; pg.add(nug);
        }
        return pg;
      });
      /* 용암 분출 기둥 (발광) */
      tryPlace(6, 12, 32, 11, function (r) {
        var pg = new THREE.Group();
        var h = 9 + r() * 8;
        var jet = new THREE.Mesh(K.cylGeo(0.9, 1.5, h, 8), new THREE.MeshBasicMaterial({ color: 0xff8f3d })); jet.position.y = h / 2; pg.add(jet);
        var core = new THREE.Mesh(K.cylGeo(0.45, 0.7, h * 1.12, 8), new THREE.MeshBasicMaterial({ color: 0xffe27a })); core.position.y = h * 0.56; pg.add(core);
        var crown = new THREE.Mesh(K.sphereGeo(1.5, 10), new THREE.MeshBasicMaterial({ color: 0xfff3b0 })); crown.position.y = h + 0.4; crown.scale.y = 0.7; pg.add(crown);
        return pg;
      });
    }

    /* 먼 지평선 능선 */
    var hz = new THREE.Group();
    var cx2 = (tr.minX + tr.maxX) / 2, cz2 = (tr.minZ + tr.maxZ) / 2;
    for (var hi = 0; hi < 22; hi++) {
      var ang = hi / 22 * TAU + rng() * 0.12;
      var rad = 400 + rng() * 120;
      var hh = 34 + rng() * 60;
      var hm = new THREE.Mesh(K.geo('hsHz', function () { return new THREE.ConeGeometry(1, 1, 5); }), K.mat(th.horizon, { flat: true, rough: 1 }));
      hm.scale.set(44 + rng() * 30, hh, 40 + rng() * 26);
      hm.position.set(cx2 + Math.cos(ang) * rad, hh / 2 - 3, cz2 + Math.sin(ang) * rad);
      hm.rotation.y = rng() * TAU;
      hz.add(hm);
    }
    hz.position.y = 0;
    grp.add(hz);

    grp.userData = { sky: sky, sunDisc: sunDisc, stars: stars, clouds: clouds, waveTex: waveTex, sunDir: new THREE.Vector3(-0.35, 0.4, -0.85) };
    return grp;
  }

  /* ── 중간 기믹: ① 급류 가속 존 ② 장애물 폭탄 기뢰 ③ 좌우 무빙 게이트 ── */
  function buildGimmicks(tr, G, grp, th, hw, L) {
    var def = tr.def;
    /* ① 급류 가속 존 — 화살표 패드 + 좌우 발광 레일 */
    (def.currents || []).forEach(function (cf, ci) {
      var s = cf[0] * L, lat = cf[1] || 0;
      var pos = trackAt(tr, s);
      var lp = trackXZ(tr, s, lat);
      var g = new THREE.Group();
      g.position.set(lp.x, 0, lp.z);
      g.rotation.y = pos.heading;
      var tex = makeArrowTex(th.innerGlow, 0xffffff);
      tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(1, 8);
      var padMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide });
      var pad = new THREE.Mesh(K.geo('hsArrowPlane', function () { return new THREE.PlaneGeometry(4.6, 24); }), padMat);
      pad.rotation.x = -Math.PI / 2;
      pad.position.y = 0.14;
      g.add(pad);
      var glowMat = new THREE.MeshBasicMaterial({ color: th.innerGlow });
      part(g, K.boxGeo(0.22, 0.1, 24.2), glowMat, -2.5, 0.16, 0);
      part(g, K.boxGeo(0.22, 0.1, 24.2), glowMat, 2.5, 0.16, 0);
      var hotMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      for (var q = -1; q <= 1; q++) part(g, K.boxGeo(4.9, 0.06, 0.18), hotMat, 0, 0.17, q * 10.2);
      grp.add(g);
      G.currents.push({ s: s, lat: lat, halfLen: 12, halfW: 2.5, mesh: g, tex: tex, glowMat: glowMat, col: th.innerGlow, colC: new THREE.Color(th.innerGlow) });
    });

    /* ② 떠다니는 장애물 폭탄 기뢰 */
    (def.hazards || []).forEach(function (hf, hi) {
      var s = hf[0] * L, lat = hf[1] || 0;
      var lp = trackXZ(tr, s, lat);
      var g = new THREE.Group();
      g.position.set(lp.x, 0, lp.z);
      var ball = new THREE.Mesh(K.sphereGeo(0.72, 12), K.mat(0x3a2330, { metal: 0.55, rough: 0.3 }));
      ball.position.y = 0.62; g.add(ball);
      var band = new THREE.Mesh(K.geo('hsHazBand', function () { return new THREE.TorusGeometry(0.76, 0.1, 6, 18); }), new THREE.MeshBasicMaterial({ color: 0xff4d5d }));
      band.rotation.x = Math.PI / 2; band.position.y = 0.62; g.add(band);
      var spMat = K.mat(0xffd23d, { metal: 0.4, rough: 0.35 });
      for (var k = 0; k < 6; k++) {
        var a = k / 6 * TAU;
        var sp = new THREE.Mesh(K.coneGeo(0.14, 0.5, 6), spMat);
        sp.position.set(Math.cos(a) * 0.88, 0.62, Math.sin(a) * 0.88);
        sp.rotation.z = -Math.PI / 2; sp.rotation.y = -a;
        g.add(sp);
      }
      var topSp = new THREE.Mesh(K.coneGeo(0.14, 0.5, 6), spMat); topSp.position.y = 1.5; g.add(topSp);
      var lightMat = new THREE.MeshBasicMaterial({ color: 0xff3b4e });
      var light = new THREE.Mesh(K.sphereGeo(0.2, 8), lightMat);
      light.position.y = 1.95; g.add(light);
      var ring = new THREE.Mesh(K.geo('hsHazRing', function () { return new THREE.TorusGeometry(1.15, 0.07, 6, 20); }), new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.85 }));
      ring.rotation.x = Math.PI / 2; ring.position.y = 0.12; g.add(ring);
      var base = new THREE.Mesh(K.cylGeo(1.05, 1.25, 0.22, 12), K.mat(0xff5d6d, { rough: 0.5 }));
      base.position.y = 0.11; g.add(base);
      grp.add(g);
      G.hazards.push({ s: s, lat: lat, mesh: g, light: light, lightMat: lightMat, ring: ring, ball: ball, phase: hi * 1.7, hitT: 0, spin: 0 });
    });

    /* ③ 좌우로 움직이는 무빙 게이트/바리케이드 */
    (def.gates || []).forEach(function (gf, gi) {
      var s = gf[0] * L;
      var ampFrac = gf[1] || 0.62, spd = gf[2] || 1.6;
      var pos = trackAt(tr, s);
      var width = hw * 0.98;
      var g = new THREE.Group();
      g.rotation.y = Math.atan2(pos.tx, pos.tz);
      var base = new THREE.Mesh(K.boxGeo(width + 0.5, 0.7, 1.2), K.mat(0x1b2748, { rough: 0.6 }));
      base.position.y = 0.35; g.add(base);
      var stripeTex = makeStripeTex(0xffd23d, 0x1c2238);
      var wallMat = new THREE.MeshBasicMaterial({ map: stripeTex });
      var wall = new THREE.Mesh(K.boxGeo(width, 1.5, 0.75), wallMat);
      wall.position.y = 1.3; g.add(wall);
      var wall2Mat = new THREE.MeshBasicMaterial({ map: makeStripeTex(0x1c2238, 0xffd23d) });
      var wall2 = new THREE.Mesh(K.boxGeo(width, 1.5, 0.06), wall2Mat);
      wall2.position.set(0, 1.3, 0.42); g.add(wall2);
      var trimS = new THREE.MeshBasicMaterial({ color: th.stand.trim });
      part(g, K.boxGeo(width + 0.3, 0.16, 0.9), trimS, 0, 2.12, 0);
      var lightMat = new THREE.MeshBasicMaterial({ color: 0xffd23d });
      [-width / 2, width / 2].forEach(function (px) {
        part(g, K.cylGeo(0.22, 0.4, 1.4, 8), K.mat(0xff5d6d, { rough: 0.5 }), px, 0.7, 0);
        var lt = new THREE.Mesh(K.sphereGeo(0.24, 8), lightMat);
        lt.position.set(px, 2.4, 0); g.add(lt);
      });
      /* 경고 배너 */
      var sign = new THREE.Mesh(K.geo('hsGateSign', function () { return new THREE.PlaneGeometry(1, 1); }),
        new THREE.MeshBasicMaterial({ map: makeBannerTex('⛔ 통과 금지', 0xe8365d, 0xffffff), transparent: true, side: THREE.DoubleSide }));
      sign.scale.set(5.2, 1.1, 1);
      sign.position.set(0, 3.2, -0.5);
      sign.rotation.y = Math.PI;
      g.add(sign);
      grp.add(g);
      G.gates.push({ s: s, amp: hw * ampFrac, speed: spd, phase: gi * 1.9, halfW: width / 2, lat: 0, mesh: g, lightMat: lightMat, pos: pos });
    });
  }

  /* ══════════════════════════════════════════════════
     등록
     ══════════════════════════════════════════════════ */
  Arcade.register({
    id: 'hydrostrike',
    title: '하이드로 스트라이크',
    emoji: '🚤',
    theme: 'hydrostrike',
    tags: ['레이싱', '액션', '3D'],
    desc: '3D 수상 제트스키 전투 레이싱 v3! 기종 3종·트랙 6종(벚꽃 수로·빙하 피오르드·골드 볼케이노 추가), 스키 강화 Lv.1~10, 무기 10종(각 Lv.1~5), 관중석 환호 군중과 급류·무빙 게이트 기믹, 🪙 실시간 코인 적립, 🏆 토너먼트(3트랙 컵 2종 + 6트랙 월드컵)!',
    bestKey: BEST_KEY,
    formatBest: function (v) { return fmtTime(v); },
    controls: '←→ 조향 · ↑가속 ↓감속 · Space/F 무기 발사 · Shift/B 부스트 · Esc 일시정지',
    mount: function (root) {
      if (!THREE || !K) {
        root.innerHTML = '<div class="doc"><h1>그래픽을 불러오지 못했어요</h1><p>페이지를 새로고침해 주세요.</p></div>';
        return null;
      }
      injectStyle();
      return mountGame(root);
    }
  });

  /* ══════════════════════════════════════════════════
     게임 본체
     ══════════════════════════════════════════════════ */
  function mountGame(root) {
    root.innerHTML =
      '<div class="game-shell">' +
        '<div class="game-head">' +
          '<div>' +
            '<h1>🚤 하이드로 스트라이크</h1>' +
            '<p class="sub">3D 제트스키 전투 레이싱 v3 · 기종 3종 · 트랙 6종 · 무기 10종 · 스키 강화 · 🏆 토너먼트</p>' +
          '</div>' +
          '<div class="hud">' +
            '<div class="pill hot"><span class="lbl">순위</span><span class="val" id="hs-rank">-/6</span></div>' +
            '<div class="pill"><span class="lbl">바퀴</span><span class="val" id="hs-lap">1/3</span></div>' +
            '<div class="pill" id="hs-cuppill" hidden><span class="lbl">컵</span><span class="val" id="hs-cupround">1/3</span></div>' +
            '<div class="pill"><span class="lbl">속도 km/h</span><span class="val" id="hs-speed">0</span></div>' +
            '<div class="pill"><span class="lbl">체력</span><span class="val hs-hp" id="hs-hp">♥♥♥</span></div>' +
            '<div class="pill hs-coinpill" id="hs-coinpill"><span class="lbl">🪙 코인</span><span class="val" id="hs-hudcoin">0</span><span class="hs-coinpop" id="hs-coinpop" aria-hidden="true"></span></div>' +
          '</div>' +
        '</div>' +
        '<div class="hs-root">' +
          '<div class="hs-stage-wrap" id="hs-wrap">' +
            '<canvas class="hs-canvas" id="hs-canvas" role="img" aria-label="하이드로 스트라이크 게임 화면"></canvas>' +
            '<div class="hs-skyhud" id="hs-skyhud" aria-label="무기 · 부스트 게이지">' +
              '<div class="hs-skyitem hs-skyweapon" id="hs-skyweapon"><span class="hs-skylbl">무기</span><span class="hs-skyval" id="hs-ammo">🎯</span><span class="hs-skybar"><span class="hs-skyfill" id="hs-cdfill"></span></span></div>' +
              '<div class="hs-skyitem hs-skyboost" id="hs-boostwrap"><span class="hs-skylbl">⚡ 부스트</span><span class="hs-skybar"><span class="hs-skyfill" id="hs-boostfill"></span></span></div>' +
            '</div>' +
            '<div class="hs-banner" id="hs-banner" aria-live="polite"></div>' +
            '<canvas class="hs-minimap" id="hs-minimap" width="208" height="208" aria-hidden="true"></canvas>' +
            '<div class="hs-overlay" id="hs-menu" role="dialog" aria-label="하이드로 스트라이크 메뉴"></div>' +
            '<div class="hs-overlay result" id="hs-result" role="dialog" aria-label="레이스 결과"><div id="hs-rbody"></div></div>' +
          '</div>' +
          '<div class="hs-controls" id="hs-controls">' +
            '<div class="hs-ctl hs-ctl-steer">' +
              '<button class="btn hs-cbtn hs-cbtn-steer" type="button" data-k="left" aria-label="왼쪽 조향">◀</button>' +
              '<button class="btn hs-cbtn hs-cbtn-steer" type="button" data-k="right" aria-label="오른쪽 조향">▶</button>' +
            '</div>' +
            '<div class="hs-ctl hs-ctl-act">' +
              '<button class="btn hs-cbtn hs-cbtn-fire" type="button" data-k="fire" id="hs-firebtn" aria-label="무기 발사 (Space)"><span class="hs-cbtn-lbl">🎯 발사</span><span class="hs-keycap" aria-hidden="true">SPACE</span></button>' +
              '<button class="btn hs-cbtn hs-cbtn-boost" type="button" data-k="boost" aria-label="부스트 (Shift)"><span class="hs-cbtn-lbl">🔥 부스트</span><span class="hs-keycap" aria-hidden="true">SHIFT</span></button>' +
            '</div>' +
          '</div>' +
          '<aside class="hs-side" id="hs-side" aria-label="PC 조작 키 안내">' +
            '<p class="hs-sideh">🎮 PC 조작 키</p>' +
            '<p class="hs-hint" id="hs-hint">' +
              '<span class="hs-krow"><span class="kbd">←</span><span class="kbd">→</span><em>조향</em></span>' +
              '<span class="hs-krow"><span class="kbd">↑</span> 가속 · <span class="kbd">↓</span> 감속</span>' +
              '<span class="hs-krow"><span class="kbd">Space</span> / <span class="kbd">F</span> 무기 발사</span>' +
              '<span class="hs-krow"><span class="kbd">Shift</span> / <span class="kbd">B</span> 부스트</span>' +
              '<span class="hs-krow"><span class="kbd">Esc</span> 일시정지</span>' +
            '</p>' +
            '<p class="hs-sidenote">🪙 코인은 부스터 링·급류·점프·상자·명중·완주로 경기 중 실시간 적립됩니다.</p>' +
          '</aside>' +
        '</div>' +
      '</div>';

    var $ = function (id) { return root.querySelector('#' + id); };
    var wrap = $('hs-wrap');
    var canvas = $('hs-canvas');
    var bannerEl = $('hs-banner');
    var mmCanvas = $('hs-minimap');
    var mmCtx = mmCanvas.getContext('2d');
    var boostFill = $('hs-boostfill');
    var cdfill = $('hs-cdfill');
    var menuEl = $('hs-menu');
    var resultEl = $('hs-result');
    var rbody = $('hs-rbody');
    var rankEl = $('hs-rank'), lapEl = $('hs-lap'), speedEl = $('hs-speed'), hpEl = $('hs-hp'), ammoEl = $('hs-ammo');
    var cupPill = $('hs-cuppill'), cupRoundEl = $('hs-cupround');
    var hudCoinEl = $('hs-hudcoin'), coinPopEl = $('hs-coinpop'), coinPillEl = $('hs-coinpill');
    var hsRoot = root.querySelector('.hs-root'), hsSide = $('hs-side');
    /* 메뉴·결과 오버레이에서는 부스트 게이지를 HUD 바에서 숨긴다 */
    function setOverlayMode(on) {
      wrap.classList.toggle('hs-overlay-mode', !!on);
      wrap.classList.toggle('hs-sky-off', !!on);
    }

    /* ── 🎮 포커스 고정 (hs5): iframe(itch.io·Newgrounds) 안에서도 클릭·키 입력 직후 캔버스가 키보드 포커스를 받는다 ── */
    function focusGame() {
      try { window.focus(); } catch (e1) {}
      try {
        if (canvas.tabIndex !== 0) canvas.tabIndex = 0;
        if (document.activeElement !== canvas) canvas.focus({ preventScroll: true });
      } catch (e2) { try { canvas.focus(); } catch (e3) {} }
    }
    try { canvas.tabIndex = 0; } catch (e0) {}

    /* ── 렌더러 · 씬 ───────────────────────────── */
    var renderer = K.makeRenderer(canvas, { maxDpr: 1.6 });
    renderer.setSize(W, H, false);
    var scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0e2a4a);
    scene.fog = new THREE.Fog(0xc4f0ff, 190, 620);
    var camera = new THREE.PerspectiveCamera(64, W / H, 0.4, 1500);
    camera.position.set(0, 5, 12);
    camera.lookAt(0, 1, 0);

    var hemi = new THREE.HemisphereLight(0xffffff, 0x2a8a8a, 0.98);
    scene.add(hemi);
    var sun = new THREE.DirectionalLight(0xfff6dc, 1.2);
    sun.position.set(-30, 60, -70);
    scene.add(sun);

    /* ── 상태 ─────────────────────────────────── */
    var G = {
      status: 'menu', time: 0, raceTime: 0, countT: 0, lastCount: 3, raceCoins: 0,
      selCraft: 'kestrel', selTrack: 'oasis', mode: 'single', cupSel: 'classic', menuTab: 'race',
      save: null, racers: [], player: null,
      tr: null, trDef: null, world: null,
      shots: [], mines: [], beams: [], waves: [],
      rings: [], boxes: [], ramps: [], currents: [], hazards: [], gates: [], flags: [], spots: [], crowd: null,
      keys: { left: false, right: false, up: false, down: false, boost: false, fire: false },
      camAngle: 0.8, camSnap: true, look: new THREE.Vector3(),
      banner: null, resultT: 0, resultShown: false, hits: 0, result: null,
      rankT: 0, bumpCd: 0, map: null, scene: scene, autoThrottle: false, frozen: false,
      cup: { active: false, cupId: 'classic', tracks: CUP_TRACKS.slice(), round: 0, points: [0, 0, 0, 0, 0, 0], rounds: [], finished: false },
      stats: { pFire: 0, aiFire: 0, pMine: 0, pRings: 0, pBoxes: 0, pJumps: 0, pCur: 0, pHaz: 0, pGate: 0, pWeapons: {} }
    };

    var entRoot = new THREE.Group();
    scene.add(entRoot);
    var fx = K.makeParticles(scene, { max: 260, geo: K.sphereGeo(1, 6) });
    var foamTex = makeFoamTexture();

    /* ── 🪙 코인 적립 (경기 중 실시간 수치 + 짧은 +N 팜 · HUD 금색 배지) ── */
    function totalCoins() { return Math.max(0, G.save.coins) + Math.max(0, G.raceCoins || 0); }
    function syncCoinHud() {
      if (hudCoinEl) hudCoinEl.textContent = coinStr(totalCoins());
    }
    function addRaceCoins(n, allowAfterFinish) {
      n = Math.round(Number(n) || 0);
      if (!(n > 0)) return 0;
      /* 경기 중(racing)이 아닐 때의 획득은 무시(완주 후 주운 코인이 저장되지 않는 불일치 방지) */
      if (G.status !== 'racing' && !allowAfterFinish) return 0;
      G.raceCoins = (G.raceCoins || 0) + n;
      syncCoinHud();
      if (coinPopEl) {
        coinPopEl.textContent = '+' + n;
        coinPopEl.classList.remove('show');
        void coinPopEl.offsetWidth;
        coinPopEl.classList.add('show');
      }
      if (coinPillEl) {
        coinPillEl.classList.remove('bump');
        void coinPillEl.offsetWidth;
        coinPillEl.classList.add('bump');
      }
      SND.play('score');
      if (G.player && fx) {
        var cp = trackXZ(G.tr, G.player.s, G.player.lat);
        fx.burst(cp.x, 2.0, cp.z, 0xffe27a, 5, 4, { gravity: 6, life: 0.6, min: 0.12, max: 0.3 });
      }
      return G.raceCoins;
    }

    /* 웨이크(물보라 거품) 풀 */
    var wakePool = (function () {
      var pool = [], geo = K.geo('hsWake', function () { return new THREE.PlaneGeometry(1, 1); });
      for (var i = 0; i < 70; i++) {
        var mat = new THREE.MeshBasicMaterial({ map: foamTex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
        var mesh = new THREE.Mesh(geo, mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.visible = false;
        scene.add(mesh);
        pool.push({ mesh: mesh, mat: mat, age: 0, life: 0.9, size: 2, active: false });
      }
      return { pool: pool, next: 0 };
    })();
    /* 물기둥 폭발 풀 */
    var pillarPool = (function () {
      var pool = [];
      var geo = new THREE.CylinderGeometry(0.75, 1.15, 1, 12, 1, true);
      for (var i = 0; i < 8; i++) {
        var mat = new THREE.MeshBasicMaterial({ color: 0xdff8ff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
        var mesh = new THREE.Mesh(geo, mat);
        mesh.visible = false;
        scene.add(mesh);
        pool.push({ mesh: mesh, mat: mat, age: 0, life: 0.62, active: false, height: 10, scale: 1 });
      }
      return { pool: pool, next: 0 };
    })();
    G.wakes = wakePool; G.pillars = pillarPool;

    var overallBest = Number(Arcade.storage.get(BEST_KEY, 0)) || 0;

    /* ── 저장 ─────────────────────────────────── */
    function defaultSave() {
      return {
        coins: 0, unlocked: ['kestrel'], best: {}, upg: {},
        weapons: { missile: { owned: true, lv: 1 } }, weapon: 'missile',
        cups: { wins: 0, bestPoints: 0, bestRank: 0, played: 0, byCup: {} }
      };
    }
    function defaultCupRec() { return { wins: 0, bestPoints: 0, bestRank: 0, played: 0 }; }
    function cupRec(cupId) {
      if (!G.save.cups.byCup) G.save.cups.byCup = {};
      if (!G.save.cups.byCup[cupId]) G.save.cups.byCup[cupId] = defaultCupRec();
      return G.save.cups.byCup[cupId];
    }
    function loadSave() {
      var s = null;
      try { s = Arcade.storage.get(SAVE_KEY, null); } catch (e) { s = null; }
      var out = defaultSave();
      if (s && typeof s === 'object') {
        out.coins = Math.max(0, Math.floor(Number(s.coins) || 0));
        if (Object.prototype.toString.call(s.unlocked) === '[object Array]') {
          s.unlocked.forEach(function (id) { if (CRAFTS[id] && out.unlocked.indexOf(id) < 0) out.unlocked.push(id); });
        }
        if (s.best && typeof s.best === 'object') {
          Object.keys(s.best).forEach(function (k) {
            var b = s.best[k];
            if (b && isFinite(b.time) && b.time > 0) out.best[k] = { time: Number(b.time), rank: Math.max(1, Math.floor(Number(b.rank) || 6)) };
          });
        }
        if (s.upg && typeof s.upg === 'object') {
          CRAFT_ORDER.forEach(function (id) {
            if (s.upg[id] != null) out.upg[id] = clamp(Math.round(Number(s.upg[id]) || 1), 1, SKI_MAX);
          });
        }
        if (s.weapons && typeof s.weapons === 'object') {
          WEAPONS.forEach(function (w) {
            var ww = s.weapons[w.id];
            if (ww && ww.owned) out.weapons[w.id] = { owned: true, lv: clamp(Math.round(Number(ww.lv) || 1), 1, W_MAX) };
          });
        }
        out.weapons.missile = { owned: true, lv: (out.weapons.missile && out.weapons.missile.lv) || 1 };
        if (s.weapon && WMAP[s.weapon] && out.weapons[s.weapon] && out.weapons[s.weapon].owned) out.weapon = s.weapon;
        if (s.cups && typeof s.cups === 'object') {
          out.cups.wins = Math.max(0, Math.floor(Number(s.cups.wins) || 0));
          out.cups.bestPoints = Math.max(0, Math.floor(Number(s.cups.bestPoints) || 0));
          out.cups.bestRank = Math.max(0, Math.floor(Number(s.cups.bestRank) || 0));
          out.cups.played = Math.max(0, Math.floor(Number(s.cups.played) || 0));
          if (s.cups.byCup && typeof s.cups.byCup === 'object') {
            CUPS.forEach(function (c) {
              var r0 = s.cups.byCup[c.id];
              if (r0 && typeof r0 === 'object') {
                out.cups.byCup[c.id] = {
                  wins: Math.max(0, Math.floor(Number(r0.wins) || 0)),
                  bestPoints: Math.max(0, Math.floor(Number(r0.bestPoints) || 0)),
                  bestRank: Math.max(0, Math.floor(Number(r0.bestRank) || 0)),
                  played: Math.max(0, Math.floor(Number(r0.played) || 0))
                };
              }
            });
          }
          /* 기존(v2) 우승 기록은 클래식 3트랙 컵 기록으로 이어받는다 */
          if (!out.cups.byCup.classic && (out.cups.wins || out.cups.played || out.cups.bestPoints)) {
            out.cups.byCup.classic = { wins: out.cups.wins, bestPoints: out.cups.bestPoints, bestRank: out.cups.bestRank, played: out.cups.played };
          }
        }
      }
      if (out.unlocked.indexOf('kestrel') < 0) out.unlocked.unshift('kestrel');
      return out;
    }
    function persist() { try { Arcade.storage.set(SAVE_KEY, G.save); } catch (e) {} }
    function skiLv(craftId) { return clamp(Math.round(Number(G.save.upg[craftId]) || 1), 1, SKI_MAX); }
    function wpnInfo(id) { return G.save.weapons[id] || { owned: false, lv: 1 }; }

    G.save = loadSave();
    G.selCraft = G.save.unlocked.indexOf('kestrel') >= 0 ? 'kestrel' : G.save.unlocked[0];

    /* ── 트랙 · 월드 ───────────────────────────── */
    function applyTheme(tr) {
      var th = tr.def.theme;
      scene.fog = new THREE.Fog(th.fog, th.fogNear, th.fogFar);
      scene.background.setHex(th.fog);
      hemi.color.setHex(th.hemi[0]); hemi.groundColor.setHex(th.hemi[1]); hemi.intensity = th.hemi[2];
      sun.color.setHex(th.sunCol); sun.intensity = th.sunInt;
      var ud = G.world.userData;
      var nt = K.skyTexture(th.sky);
      ud.sky.material.map = nt;
      ud.sky.material.needsUpdate = true;
      ud.sunDisc.material.color.setHex(th.sunColor);
      ud.sunDir.set(th.sunDir[0], th.sunDir[1], th.sunDir[2]).normalize();
      ud.stars.visible = !!th.stars;
      ud.clouds.visible = !!th.clouds;
      ud.sunDisc.visible = true;
    }

    function rebuildWorld() {
      if (G.world) scene.remove(G.world);
      G.rings = []; G.boxes = []; G.ramps = []; G.currents = []; G.hazards = []; G.gates = []; G.flags = []; G.spots = []; G.crowd = null;
      var grp = buildWorld(G.tr, G);
      G.world = grp;
      scene.add(grp);
      applyTheme(G.tr);
      computeMinimapPath();
    }

    function setTrack(id) {
      var def = null;
      for (var i = 0; i < TRACKS.length; i++) if (TRACKS[i].id === id) def = TRACKS[i];
      if (!def) def = TRACKS[0];
      G.selTrack = def.id;
      G.trDef = def;
      G.tr = makeTrack(def);
      rebuildWorld();
      resetRacersForRace();
    }

    function craftLoadout(craftId) {
      var c = CRAFTS[craftId];
      return { craft: c, stats: craftStats(c, skiLv(craftId)), lv: skiLv(craftId) };
    }

    function rebuildPlayerMesh() {
      var pl = G.player;
      if (!pl) return;
      var old = pl.mesh;
      var lo = craftLoadout(pl.craftId);
      pl.stats = lo.stats; pl.lv = lo.lv;
      var c = lo.craft;
      pl.mesh = buildCraft(pl.craftId, { main: c.rgb, trim: c.trim, jacket: c.jacket, helmet: 0xffffff }, lo.lv, foamTex);
      scene.add(pl.mesh);
      if (old) scene.remove(old);
      pl.meshLv = lo.lv;
      pl.meshCraft = pl.craftId;
    }

    function setCraft(id) {
      if (!CRAFTS[id]) return;
      G.selCraft = id;
      var pl = G.player;
      if (!pl) return;
      pl.craftId = id; pl.craft = CRAFTS[id];
      var lo = craftLoadout(id);
      pl.stats = lo.stats; pl.lv = lo.lv;
      pl.maxHp = lo.stats.hp; pl.hp = pl.maxHp;
      rebuildPlayerMesh();
    }

    /* ── 레이서 구성 ───────────────────────────── */
    function buildRacers() {
      G.racers.forEach(function (r) { if (r.mesh) scene.remove(r.mesh); if (r.shadow) scene.remove(r.shadow); });
      G.racers = [];
      var defs = [];
      for (var i = 0; i < 5; i++) {
        defs.push({ craftId: AI_CRAFT[i], isPlayer: false, main: AI_COL[i], jacket: AI_JACKET[i], helmet: 0xffffff, label: AI_LABEL[i], dot: hexCss(AI_COL[i]), weapon: AI_WEAPON[i], weaponLv: AI_WLV[i] });
      }
      var pc = CRAFTS[G.selCraft];
      defs.push({ craftId: pc.id, isPlayer: true, main: pc.rgb, jacket: pc.jacket, helmet: 0xffffff, label: '나', dot: '#ffe27a', weapon: G.save.weapon, weaponLv: wpnInfo(G.save.weapon).lv || 1 });
      defs.forEach(function (d, idx) {
        var craft = CRAFTS[d.craftId];
        var lv = d.isPlayer ? skiLv(d.craftId) : 1;
        var stats = craftStats(craft, lv);
        var mesh = buildCraft(d.craftId, { main: d.main, trim: 0xffffff, jacket: d.jacket, helmet: d.helmet }, lv, foamTex);
        scene.add(mesh);
        var shadow = makeShadow();
        scene.add(shadow);
        var r = {
          idx: idx, isPlayer: !!d.isPlayer, craftId: d.craftId, craft: craft, label: d.label, dot: d.dot,
          mesh: mesh, shadow: shadow, meshLv: lv, meshCraft: d.craftId, stats: stats, lv: lv,
          weapon: d.weapon, weaponLv: d.weaponLv,
          s: 0, lat: 0, speed: 0, steer: 0, bank: 0, crossings: 0, total: 0, rank: idx + 1,
          hp: stats.hp, maxHp: stats.hp, shield: 0, boost: 35, boosting: false,
          spinT: 0, spinAngle: 0, jumpY: 0, vy: 0, airborne: false, finished: false, finishTime: 0,
          fireCd: 0, slowT: 0, slowF: 1, freezeT: 0, curT: 0, overT: 0, hazCd: 0, gateCd: 0, inCur: false,
          bobPhase: idx * 1.37, wakeT: idx * 0.011, sprayT: idx * 0.013,
          ai: {
            skill: AI_SKILL[idx] * (0.985 + Math.random() * 0.03), phase: idx * 2.1 + Math.random() * 1.5,
            target: 0, throttle: 1, speedMul: 1, boostT: 0, boost: false,
            actT: 1.2 + idx * 0.5
          }
        };
        G.racers.push(r);
        if (r.isPlayer) G.player = r;
      });
    }

    function gridPos(idx, L, halfW) {
      var row = idx >> 1, col = idx & 1;
      var off = Math.min(3.8, halfW * 0.36);
      return { s: L - 9 - row * 6.8, lat: col ? off : -off };
    }

    function resetRacersForRace() {
      if (!G.tr) return;
      var L = G.tr.L, hw = G.tr.halfW;
      G.racers.forEach(function (r, idx) {
        var gp = gridPos(idx, L, hw);
        r.s = gp.s; r.lat = gp.lat; r.speed = 0; r.steer = 0; r.bank = 0; r.crossings = 0; r.total = r.s; r.rank = idx + 1;
        if (r.isPlayer) {
          r.craftId = G.selCraft; r.craft = CRAFTS[G.selCraft];
          r.stats = craftStats(r.craft, skiLv(r.craftId)); r.lv = skiLv(r.craftId);
          r.weapon = G.save.weapon; r.weaponLv = wpnInfo(r.weapon).lv || 1;
          if (r.meshCraft !== r.craftId || r.meshLv !== r.lv) rebuildPlayerMesh();
        }
        r.maxHp = r.stats.hp; r.hp = r.maxHp; r.shield = 0;
        r.boost = r.isPlayer ? 55 : 35; r.boosting = false;
        r.spinT = 0; r.spinAngle = 0; r.jumpY = 0; r.vy = 0; r.airborne = false; r.finished = false; r.finishTime = 0;
        r.fireCd = 0; r.slowT = 0; r.slowF = 1; r.freezeT = 0; r.curT = 0; r.overT = 0; r.hazCd = 0; r.gateCd = 0; r.inCur = false;
        r.wakeT = 0; r.sprayT = 0;
        if (!r.isPlayer) {
          r.ai.target = gp.lat; r.ai.throttle = 1; r.ai.speedMul = r.ai.skill; r.ai.boostT = 0; r.ai.boost = false;
          r.ai.actT = 1.2 + idx * 0.5;
        }
      });
    }

    function clearEntities() {
      for (var s = 0; s < G.shots.length; s++) entRoot.remove(G.shots[s].mesh);
      for (var m = 0; m < G.mines.length; m++) entRoot.remove(G.mines[m].mesh);
      for (var b = 0; b < G.beams.length; b++) entRoot.remove(G.beams[b].mesh);
      for (var w = 0; w < G.waves.length; w++) entRoot.remove(G.waves[w].mesh);
      G.shots = []; G.mines = []; G.beams = []; G.waves = [];
      for (var i = 0; i < pillarPool.pool.length; i++) { pillarPool.pool[i].active = false; pillarPool.pool[i].mesh.visible = false; }
      for (var j = 0; j < wakePool.pool.length; j++) { wakePool.pool[j].active = false; wakePool.pool[j].mesh.visible = false; }
      fx.clear();
    }

    /* ── 미니맵 ────────────────────────────────── */
    function computeMinimapPath() {
      var tr = G.tr, N = tr.N, w = 208, pad = 24;
      var sc = Math.min((w - pad * 2) / Math.max(1, tr.maxX - tr.minX), (w - pad * 2) / Math.max(1, tr.maxZ - tr.minZ));
      var ox = (w - (tr.maxX - tr.minX) * sc) / 2, oz = (w - (tr.maxZ - tr.minZ) * sc) / 2;
      G.map = { sc: sc, ox: ox, oz: oz, pts: [] };
      for (var i = 0; i < N; i += 3) G.map.pts.push([(tr.pts[i].x - tr.minX) * sc + ox, (tr.pts[i].z - tr.minZ) * sc + oz]);
    }
    function mapXY(s, lat) {
      var at = trackAt(G.tr, s), M = G.map;
      var x = at.x + at.rx * lat, z = at.z + at.rz * lat;
      return [(x - G.tr.minX) * M.sc + M.ox, (z - G.tr.minZ) * M.sc + M.oz];
    }
    function drawMinimap() {
      if (!G.map) return;
      var g = mmCtx, M = G.map, i;
      g.clearRect(0, 0, 208, 208);
      g.lineJoin = 'round'; g.lineCap = 'round';
      g.beginPath();
      for (i = 0; i < M.pts.length; i++) { var p2 = M.pts[i]; if (i === 0) g.moveTo(p2[0], p2[1]); else g.lineTo(p2[0], p2[1]); }
      g.closePath();
      g.strokeStyle = 'rgba(6,14,44,.94)'; g.lineWidth = 15; g.stroke();
      g.strokeStyle = '#7fe3ff'; g.lineWidth = 7; g.stroke();
      var sp = G.tr.pts[0];
      g.fillStyle = '#ffe27a';
      g.beginPath(); g.arc((sp.x - G.tr.minX) * M.sc + M.ox, (sp.z - G.tr.minZ) * M.sc + M.oz, 4.5, 0, TAU); g.fill();
      for (i = 0; i < G.mines.length; i++) {
        var mp = mapXY(G.mines[i].s, G.mines[i].lat);
        g.fillStyle = '#ff4d5d'; g.beginPath(); g.arc(mp[0], mp[1], 4, 0, TAU); g.fill();
      }
      for (i = 0; i < G.gates.length; i++) {
        var gp = mapXY(G.gates[i].s, G.gates[i].lat);
        g.fillStyle = '#ffd23d'; g.fillRect(gp[0] - 4, gp[1] - 4, 8, 8);
      }
      for (i = 0; i < G.racers.length; i++) {
        var r = G.racers[i];
        if (r.isPlayer) continue;
        var q = mapXY(r.s, r.lat);
        g.fillStyle = r.dot; g.strokeStyle = 'rgba(6,12,36,.9)'; g.lineWidth = 2;
        g.beginPath(); g.arc(q[0], q[1], 5, 0, TAU); g.fill(); g.stroke();
      }
      var pq = mapXY(G.player.s, G.player.lat);
      g.fillStyle = '#fff3b0'; g.strokeStyle = '#0c1240'; g.lineWidth = 3;
      g.beginPath(); g.arc(pq[0], pq[1], 7.5, 0, TAU); g.fill(); g.stroke();
    }

    /* ── 배너 ─────────────────────────────────── */
    function banner(text, kind, dur) {
      bannerEl.textContent = text;
      bannerEl.className = 'hs-banner show ' + (kind || '');
      G.banner = { until: G.time + (dur || 1.2) };
    }
    function updateBanner() {
      if (G.banner && G.time > G.banner.until) {
        G.banner = null;
        bannerEl.className = 'hs-banner';
      }
    }

    /* ── 효과 ─────────────────────────────────── */
    function spawnWake(x, z, size) {
      var w = wakePool.pool[wakePool.next];
      wakePool.next = (wakePool.next + 1) % wakePool.pool.length;
      w.mesh.visible = true;
      w.mesh.position.set(x, 0.075, z);
      w.mesh.rotation.z = Math.random() * TAU;
      w.size = size; w.age = 0; w.life = 0.9; w.active = true;
      w.mat.opacity = 0.46;
    }
    function spawnPillar(x, z, color, scale) {
      var p = pillarPool.pool[pillarPool.next];
      pillarPool.next = (pillarPool.next + 1) % pillarPool.pool.length;
      p.mesh.visible = true;
      p.mesh.position.set(x, 0, z);
      p.mesh.rotation.y = Math.random() * TAU;
      p.mat.color.setHex(color);
      p.mat.opacity = 0.62;
      p.age = 0; p.life = 0.62; p.active = true; p.scale = scale || 1;
      p.height = 8 + (scale || 1) * 3.2;
    }
    function spawnWave(x, z, color, r1, life, y, vertical) {
      var m = new THREE.Mesh(
        vertical ? K.geo('hsWaveTorus', function () { return new THREE.TorusGeometry(1, 0.06, 6, 36); })
                 : K.geo('hsWaveRing', function () { return new THREE.RingGeometry(0.8, 1, 40); }),
        new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide })
      );
      if (vertical) { m.position.set(x, y || 2.4, z); }
      else { m.rotation.x = -Math.PI / 2; m.position.set(x, y || 0.16, z); }
      m.scale.setScalar(0.6);
      entRoot.add(m);
      G.waves.push({ mesh: m, age: 0, life: life || 0.45, r1: r1 || 10, vertical: !!vertical });
      return m;
    }
    function updateWaves(dt) {
      for (var i = G.waves.length - 1; i >= 0; i--) {
        var w = G.waves[i];
        w.age += dt;
        var f = w.age / w.life;
        if (f >= 1) { entRoot.remove(w.mesh); w.mesh.material.dispose(); G.waves.splice(i, 1); continue; }
        var s = 0.6 + (1 - Math.pow(1 - f, 2.2)) * w.r1;
        w.mesh.scale.setScalar(s);
        w.mesh.material.opacity = 0.9 * Math.pow(1 - f, 1.2);
      }
    }
    function updateFx(dt) {
      fx.update(dt);
      var i, w, p, f, s;
      for (i = 0; i < wakePool.pool.length; i++) {
        w = wakePool.pool[i];
        if (!w.active) continue;
        w.age += dt;
        f = w.age / w.life;
        if (f >= 1) { w.active = false; w.mesh.visible = false; continue; }
        s = w.size * (0.7 + f * 2.4);
        w.mesh.scale.set(s, s * 0.78, 1);
        w.mat.opacity = 0.46 * Math.pow(1 - f, 1.5);
      }
      for (i = 0; i < pillarPool.pool.length; i++) {
        p = pillarPool.pool[i];
        if (!p.active) continue;
        p.age += dt;
        f = p.age / p.life;
        if (f >= 1) { p.active = false; p.mesh.visible = false; continue; }
        s = p.scale * (1.1 + f * 1.7);
        var h = p.height * Math.sin(Math.min(1, f * 1.4) * Math.PI * 0.5) * (1 - f * f * 0.25);
        p.mesh.scale.set(s, Math.max(0.2, h), s);
        p.mesh.position.y = h / 2;
        p.mat.opacity = 0.62 * Math.pow(1 - f, 1.3);
      }
    }

    /* ══════════════════════════════════════════════
       무기 10종 — 투사체 · 발사 · 명중 · 피해
       ══════════════════════════════════════════════ */
    function makeMissileMesh(col) {
      var g = new THREE.Group();
      var body = new THREE.Mesh(K.cylGeo(0.16, 0.16, 1.5, 8), K.mat(0xf4f8ff, { rough: 0.3, metal: 0.5, emissive: 0x2a6a9a, emi: 0.5 }));
      body.rotation.x = Math.PI / 2; g.add(body);
      var nose = new THREE.Mesh(K.coneGeo(0.17, 0.55, 8), new THREE.MeshBasicMaterial({ color: col || 0xff4d5d }));
      nose.rotation.x = -Math.PI / 2; nose.position.z = -1.0; g.add(nose);
      var glow = new THREE.Mesh(K.sphereGeo(0.32, 8), new THREE.MeshBasicMaterial({ color: 0x7df3ff, transparent: true, opacity: 0.8, depthWrite: false }));
      glow.position.z = 0.85; g.add(glow);
      var fin1 = new THREE.Mesh(K.boxGeo(0.56, 0.06, 0.3), new THREE.MeshBasicMaterial({ color: 0xffc83d }));
      fin1.position.z = 0.55; g.add(fin1);
      var fin2 = fin1.clone(); fin2.rotation.z = Math.PI / 2; g.add(fin2);
      return g;
    }
    function makeCannonMesh() {
      var g = new THREE.Group();
      var shell = new THREE.Mesh(K.sphereGeo(0.4, 10), new THREE.MeshBasicMaterial({ color: 0x3fe6ff, transparent: true, opacity: 0.72, depthWrite: false }));
      shell.scale.set(1, 0.8, 1.9); g.add(shell);
      var core = new THREE.Mesh(K.sphereGeo(0.2, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      core.scale.set(1, 0.9, 1.7); g.add(core);
      var ring = new THREE.Mesh(K.geo('hsShotRing', function () { return new THREE.TorusGeometry(0.45, 0.06, 6, 16); }), new THREE.MeshBasicMaterial({ color: 0x9ff6ff }));
      ring.position.z = 0.7; g.add(ring);
      return g;
    }
    function makeFlameMesh() {
      var g = new THREE.Group();
      var body = new THREE.Mesh(K.cylGeo(0.28, 0.22, 1.5, 10), new THREE.MeshBasicMaterial({ color: 0xff7a1c }));
      body.rotation.x = Math.PI / 2; g.add(body);
      var core = new THREE.Mesh(K.cylGeo(0.14, 0.1, 1.6, 8), new THREE.MeshBasicMaterial({ color: 0xffe27a }));
      core.rotation.x = Math.PI / 2; g.add(core);
      var halo = new THREE.Mesh(K.sphereGeo(0.62, 10), new THREE.MeshBasicMaterial({ color: 0xff5d2e, transparent: true, opacity: 0.55, depthWrite: false }));
      halo.scale.set(1, 0.85, 1.9); g.add(halo);
      return g;
    }
    function makeFreezeMesh() {
      var g = new THREE.Group();
      var crystal = new THREE.Mesh(K.geo('hsIceShot', function () { return new THREE.OctahedronGeometry(0.52, 0); }), new THREE.MeshBasicMaterial({ color: 0xd6fbff }));
      crystal.scale.set(1, 1, 1.7); g.add(crystal);
      var halo = new THREE.Mesh(K.geo('hsIceHalo', function () { return new THREE.TorusGeometry(0.62, 0.08, 6, 18); }), new THREE.MeshBasicMaterial({ color: 0x6fe8ff, transparent: true, opacity: 0.85 }));
      halo.rotation.x = Math.PI / 2; g.add(halo);
      return g;
    }
    function makePlasmaMesh() {
      var g = new THREE.Group();
      var orb = new THREE.Mesh(K.sphereGeo(0.88, 14), new THREE.MeshBasicMaterial({ color: 0xc06bff, transparent: true, opacity: 0.72, depthWrite: false }));
      g.add(orb);
      var core = new THREE.Mesh(K.sphereGeo(0.46, 10), new THREE.MeshBasicMaterial({ color: 0xffe1ff }));
      g.add(core);
      var ring = new THREE.Mesh(K.geo('hsPlasmaRing', function () { return new THREE.TorusGeometry(1.15, 0.09, 6, 22); }), new THREE.MeshBasicMaterial({ color: 0x7df3ff }));
      g.add(ring);
      var ring2 = ring.clone(); ring2.rotation.y = Math.PI / 2; g.add(ring2);
      g.userData = { orb: orb, core: core, ring: ring, ring2: ring2 };
      return g;
    }
    function makeMineMesh() {
      var g = new THREE.Group();
      var ball = new THREE.Mesh(K.sphereGeo(0.62, 12), K.mat(0x28324a, { metal: 0.6, rough: 0.3 }));
      ball.position.y = 0.45; g.add(ball);
      var spMat = K.mat(0x9aa8c0, { metal: 0.5, rough: 0.35 });
      part(g, K.coneGeo(0.13, 0.5, 6), spMat, 0.76, 0.45, 0, 0, 0, -Math.PI / 2);
      part(g, K.coneGeo(0.13, 0.5, 6), spMat, -0.76, 0.45, 0, 0, 0, Math.PI / 2);
      part(g, K.coneGeo(0.13, 0.5, 6), spMat, 0, 0.45, 0.76, Math.PI / 2);
      part(g, K.coneGeo(0.13, 0.5, 6), spMat, 0, 0.45, -0.76, -Math.PI / 2);
      part(g, K.coneGeo(0.13, 0.5, 6), spMat, 0.54, 0.8, 0.54, 0, 0, -Math.PI / 4);
      part(g, K.coneGeo(0.13, 0.5, 6), spMat, -0.54, 0.8, -0.54, 0, 0, Math.PI * 0.75);
      var light = new THREE.Mesh(K.sphereGeo(0.2, 8), new THREE.MeshBasicMaterial({ color: 0xff3b4e }));
      light.position.y = 1.15; g.add(light);
      var ring = new THREE.Mesh(K.geo('hsMineRing', function () { return new THREE.TorusGeometry(0.95, 0.07, 6, 18); }), new THREE.MeshBasicMaterial({ color: 0xff5d6d }));
      ring.rotation.x = Math.PI / 2; ring.position.y = 0.08; g.add(ring);
      g.userData = { light: light, ring: ring };
      return g;
    }

    function sndAt(owner, name) {
      if (owner && owner.isPlayer) { SND.play(name); return; }
      if (owner && G.player) {
        var dd = Math.abs(wrapDelta(owner.s, G.player.s, G.tr.L));
        if (dd < 90) SND.play(name);
      }
    }

    function clampLat(v) { return clamp(v, -(G.tr.halfW - 0.8), G.tr.halfW - 0.8); }

    function addShot(o) {
      o.age = 0; o.trailT = 0; o.y = o.y == null ? 1.15 : o.y;
      entRoot.add(o.mesh);
      placeShot(o);
      G.shots.push(o);
      return o;
    }
    function placeShot(m) {
      var at = trackAt(G.tr, m.s);
      var bob = m.kind === 'missile' ? Math.sin(G.time * 20 + m.age * 9) * 0.06 : 0;
      m.mesh.position.set(at.x + at.rx * m.lat, m.y + bob, at.z + at.rz * m.lat);
      m.mesh.rotation.set(0, at.heading, 0);
      if (m.kind === 'freeze' || m.kind === 'plasma') m.mesh.rotation.z += G.time * 4;
      if (m.kind === 'plasma') m.mesh.rotation.x = G.time * 2.2;
    }

    function findMissileTarget(owner, maxAhead) {
      var L = G.tr.L, best = null, bestGap = 1e9;
      for (var i = 0; i < G.racers.length; i++) {
        var r = G.racers[i];
        if (r === owner || r.finished) continue;
        var gap = gapAhead(r.s, owner.s, L);
        if (gap < 0.8 || gap > maxAhead) continue;
        if (Math.abs(r.lat - owner.lat) > 13) continue;
        if (gap < bestGap) { bestGap = gap; best = r; }
      }
      return best;
    }
    function aheadTargets(owner, maxAhead) {
      var L = G.tr.L, arr = [];
      for (var i = 0; i < G.racers.length; i++) {
        var r = G.racers[i];
        if (r === owner || r.finished) continue;
        var gap = gapAhead(r.s, owner.s, L);
        if (gap < 0.8 || gap > maxAhead) continue;
        if (Math.abs(r.lat - owner.lat) > 13) continue;
        arr.push({ r: r, gap: gap });
      }
      arr.sort(function (a, b) { return a.gap - b.gap; });
      return arr;
    }
    function worldDist(a, b) {
      var qa = trackXZ(G.tr, a.s, a.lat), qb = trackXZ(G.tr, b.s, b.lat);
      return Math.hypot(qa.x - qb.x, qa.z - qb.z);
    }

    /* 발사 총괄 — owner.weapon / weaponLv 에 따라 10종 */
    function fireWeapon(owner) {
      if (!owner || owner.finished) return false;
      if (G.status !== 'racing') return false;
      if (owner.spinT > 0 || owner.fireCd > 0) return false;
      var id = owner.weapon, lv = owner.weaponLv || 1;
      var w = WMAP[id] || WMAP.missile;
      var s = wStat(w.id, lv);
      var L = G.tr.L, hw = G.tr.halfW;
      owner.fireCd = s.cd * (owner.overT > 0 ? 0.6 : 1);
      var col = w.color;
      var mz = trackXZ(G.tr, owner.s + 3.0, owner.lat);
      var fwd = trackAt(G.tr, owner.s + 3.0);
      if (owner.isPlayer) { G.stats.pFire++; G.stats.pWeapons[w.id] = (G.stats.pWeapons[w.id] || 0) + 1; }
      else G.stats.aiFire++;

      if (w.id === 'missile') {
        var tg = findMissileTarget(owner, owner.isPlayer ? 100 : 48);
        addShot({ kind: 'missile', owner: owner, s: owner.s + 3.4, lat: owner.lat, speed: s.speed + owner.speed * 0.45, target: tg || null, life: 2.9, mesh: makeMissileMesh(0xff4d5d), dmg: s.dmg, spin: s.spin, color: 0x7df3ff, homing: true, hitLen: 2.6, hitLat: 2.3 });
        fx.burst(mz.x, 1.1, mz.z, 0x9ff6ff, 6, 5, { gravity: 2 });
        sndAt(owner, 'missile');
      } else if (w.id === 'cannon') {
        addShot({ kind: 'cannon', owner: owner, s: owner.s + 3.2, lat: owner.lat, speed: s.speed + owner.speed * 0.2, life: 0.8, mesh: makeCannonMesh(), dmg: s.dmg, slowT: s.slowT, slowF: s.slowF, speedCut: 0.9, spin: 0, color: 0x3fe6ff, hitLen: 2.2, hitLat: 1.9 });
        fx.burst(mz.x, 1.0, mz.z, 0x9ff6ff, 5, 4, { gravity: 3 });
        sndAt(owner, 'cannon');
      } else if (w.id === 'mine') {
        var cnt = s.count;
        for (var mi = 0; mi < cnt; mi++) {
          var ms = owner.s - 4.8 - mi * 2.2; if (ms < 0) ms += L;
          var mlat = clampLat(owner.lat + (cnt > 1 ? (mi - (cnt - 1) / 2) * 2.4 : 0));
          var mine = { owner: owner, s: ms, lat: mlat, arm: 0.18, life: 22, mesh: makeMineMesh(), dmg: s.dmg, spin: s.spin, kind: 'mine' };
          entRoot.add(mine.mesh);
          placeMine(mine);
          G.mines.push(mine);
        }
        if (owner.isPlayer) G.stats.pMine++;
        sndAt(owner, 'drop');
      } else if (w.id === 'triple') {
        var cnt3 = s.count;
        var tgs = aheadTargets(owner, owner.isPlayer ? 100 : 52);
        for (var ti = 0; ti < cnt3; ti++) {
          var off3 = (ti - (cnt3 - 1) / 2) * 1.7;
          var trg = tgs.length ? (tgs[Math.min(ti, tgs.length - 1)].r) : null;
          addShot({ kind: 'missile', owner: owner, s: owner.s + 3.2 - Math.abs(off3) * 0.4, lat: clampLat(owner.lat + off3), speed: s.speed + owner.speed * 0.45, target: trg, life: 2.9, mesh: makeMissileMesh(0xffa63d), dmg: s.dmg, spin: s.spin, color: 0xffa63d, homing: true, hitLen: 2.5, hitLat: 2.1 });
        }
        fx.burst(mz.x, 1.1, mz.z, 0xffc06b, 9, 6, { gravity: 2 });
        sndAt(owner, 'missile');
      } else if (w.id === 'shock') {
        var hitN = 0;
        var oq = trackXZ(G.tr, owner.s, owner.lat);
        for (var ri = 0; ri < G.racers.length; ri++) {
          var rr = G.racers[ri];
          if (rr === owner || rr.finished) continue;
          var rq = trackXZ(G.tr, rr.s, rr.lat);
          if (Math.hypot(rq.x - oq.x, rq.z - oq.z) <= s.radius) {
            applyHit(rr, owner, { dmg: s.dmg, spin: s.spin, slowT: s.slowT, slowF: s.slowF, color: 0xffe14a, speedCut: 0.86, label: '⚡ 감전!' });
            hitN++;
            fx.burst(rq.x, 1.5, rq.z, 0xffe14a, 10, 8, { gravity: 6 });
          }
        }
        spawnWave(oq.x, oq.z, 0xffe14a, s.radius, 0.42, 2.4, true);
        spawnWave(oq.x, oq.z, 0x9ff6ff, s.radius * 0.7, 0.36, 0.16, false);
        fx.burst(oq.x, 2.0, oq.z, 0xffe14a, 16, 10, { gravity: 4 });
        if (owner.isPlayer && hitN > 0) banner('⚡ 쇼크 웨이브! ' + hitN + '명 감전!', 'pick', 0.9);
        sndAt(owner, 'wave');
      } else if (w.id === 'flame') {
        addShot({ kind: 'flame', owner: owner, s: owner.s + 3.4, lat: owner.lat, speed: s.speed + owner.speed * 0.4, life: 2.3, mesh: makeFlameMesh(), dmg: s.dmg, spin: s.spin, color: 0xff7a1c, radius: s.radius, blast: s.blast, hitLen: 2.9, hitLat: 2.6, y: 1.0 });
        fx.burst(mz.x, 1.1, mz.z, 0xff9f1c, 10, 6, { gravity: 1 });
        sndAt(owner, 'plasma');
      } else if (w.id === 'freeze') {
        var cntF = s.count;
        for (var fi = 0; fi < cntF; fi++) {
          var offF = cntF > 1 ? (fi - (cntF - 1) / 2) * 2.0 : 0;
          addShot({ kind: 'freeze', owner: owner, s: owner.s + 3.2, lat: clampLat(owner.lat + offF), speed: s.speed + owner.speed * 0.3, life: 1.7, mesh: makeFreezeMesh(), dmg: s.dmg, freezeT: s.slowT, slowF: s.slowF, spin: s.spin, color: 0x9ff3ff, hitLen: 2.4, hitLat: 2.0 });
        }
        fx.burst(mz.x, 1.1, mz.z, 0xd6fbff, 8, 5, { gravity: 1 });
        sndAt(owner, 'arrow');
      } else if (w.id === 'pulse') {
        var hitP = 0;
        var oq2 = trackXZ(G.tr, owner.s, owner.lat);
        for (var rj = 0; rj < G.racers.length; rj++) {
          var r2 = G.racers[rj];
          if (r2 === owner || r2.finished) continue;
          var rq2 = trackXZ(G.tr, r2.s, r2.lat);
          if (Math.hypot(rq2.x - oq2.x, rq2.z - oq2.z) <= s.radius) {
            applyHit(r2, owner, { dmg: s.dmg, spin: s.spin, slowT: s.slowT, slowF: s.slowF, push: s.push, color: 0xffffff, speedCut: 0.8, label: '💥 밀려남!' });
            hitP++;
          }
        }
        spawnWave(oq2.x, oq2.z, 0xffffff, s.radius, 0.4, 0.2, false);
        spawnWave(oq2.x, oq2.z, 0x9ff6ff, s.radius * 0.75, 0.3, 1.6, true);
        fx.burst(oq2.x, 1.6, oq2.z, 0xffffff, 18, 12, { gravity: 2, spreadZ: 1 });
        if (owner.isPlayer && hitP > 0) banner('💥 충격파 펄스! ' + hitP + '명 밀쳐냄!', 'pick', 0.9);
        sndAt(owner, 'boom');
      } else if (w.id === 'rail') {
        var hitR = 0;
        for (var rk = 0; rk < G.racers.length; rk++) {
          var r3 = G.racers[rk];
          if (r3 === owner || r3.finished) continue;
          var g3 = gapAhead(r3.s, owner.s, L);
          if (g3 > 0.5 && g3 <= s.range && Math.abs(r3.lat - owner.lat) <= s.width / 2 + 0.8) {
            applyHit(r3, owner, { dmg: s.dmg, spin: s.spin, color: 0xff4fd8, speedCut: 0.55 });
            hitR++;
            var hq = trackXZ(G.tr, r3.s, r3.lat);
            fx.burst(hq.x, 1.4, hq.z, 0xff8fe6, 14, 9, { gravity: 6 });
          }
        }
        /* 레이저 빔 비주얼 */
        var bg = new THREE.Group();
        var vor = trackAt(G.tr, owner.s);
        var oqR = trackXZ(G.tr, owner.s, owner.lat);
        bg.position.set(oqR.x, 0, oqR.z);
        bg.rotation.y = vor.heading;
        var bMat = new THREE.MeshBasicMaterial({ color: 0xff7fe6, transparent: true, opacity: 0.9, depthWrite: false });
        var bCore = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false });
        var beam = new THREE.Mesh(K.geo('hsBeamUnit', function () { return new THREE.BoxGeometry(1, 1, 1); }), bMat);
        beam.scale.set(s.width, 0.5, s.range);
        beam.position.set(0, 1.25, -(s.range / 2 + 2.2));
        bg.add(beam);
        var beamC = new THREE.Mesh(K.geo('hsBeamUnit', function () { return new THREE.BoxGeometry(1, 1, 1); }), bCore);
        beamC.scale.set(s.width * 0.32, 0.22, s.range);
        beamC.position.set(0, 1.25, -(s.range / 2 + 2.2));
        bg.add(beamC);
        var gl1 = new THREE.Mesh(K.geo('hsBeamUnit', function () { return new THREE.BoxGeometry(1, 1, 1); }), new THREE.MeshBasicMaterial({ color: 0xff4fd8, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
        gl1.scale.set(s.width * 1.8, 1.2, s.range);
        gl1.position.set(0, 1.25, -(s.range / 2 + 2.2));
        bg.add(gl1);
        entRoot.add(bg);
        G.beams.push({ mesh: bg, age: 0, life: 0.3, mats: [bMat, bCore, gl1.material] });
        fx.burst(mz.x, 1.2, mz.z, 0xff9fe6, 12, 8, { gravity: 0 });
        if (owner.isPlayer && hitR > 0) banner('🔴 레일 레이저! ' + hitR + '명 관통!', 'pick', 0.9);
        sndAt(owner, 'laser');
      } else if (w.id === 'plasma') {
        addShot({ kind: 'plasma', owner: owner, s: owner.s + 3.8, lat: owner.lat, speed: s.speed + owner.speed * 0.25, life: 2.4, mesh: makePlasmaMesh(), dmg: s.dmg, spin: s.spin, radius: s.radius, slowT: s.slowT, slowF: s.slowF, color: 0xc06bff, hitLen: 3.0, hitLat: 2.8, y: 1.35 });
        fx.burst(mz.x, 1.3, mz.z, 0xd08bff, 12, 7, { gravity: 1 });
        sndAt(owner, 'plasma');
      }
      return true;
    }

    /* 피해 적용 (쉴드 · 스핀 · 감속 · 빙결 · 밀치기 · 침수) */
    function applyHit(target, owner, o) {
      if (!target || target.finished) return false;
      o = o || {};
      var dmg = o.dmg == null ? 1 : o.dmg;
      var lp = trackXZ(G.tr, target.s, target.lat);
      var col = o.color || 0xc8f4ff;
      if (target.shield > 0) {
        target.shield = 0;
        spawnPillar(lp.x, lp.z, 0x7df3ff, 0.62);
        fx.burst(lp.x, 1.3, lp.z, 0x9ff3ff, 14, 8, { gravity: 8 });
        if (target.isPlayer) { banner('🛡 쉴드 방어!', 'pick', 1.0); SND.play('shield'); }
        else if (owner && owner.isPlayer) { banner('🛡 ' + target.label + ' 쉴드에 막혔다!', 'warn', 0.9); SND.play('bounce'); }
        return false;
      }
      if (o.slowT) { target.slowT = Math.max(target.slowT, o.slowT); target.slowF = Math.min(target.slowF || 1, o.slowF || 0.65); }
      if (o.freezeT) { target.freezeT = Math.max(target.freezeT, o.freezeT); target.slowT = Math.max(target.slowT, o.freezeT); target.slowF = Math.min(target.slowF || 1, o.slowF || 0.4); }
      if (o.push && owner) {
        var dir = target.lat >= owner.lat ? 1 : -1;
        if (Math.abs(target.lat - owner.lat) < 0.4) dir = target.idx % 2 ? 1 : -1;
        target.lat = clampLat(target.lat + dir * o.push);
      }
      var spin = o.spin == null ? 1.3 : o.spin;
      if (spin > 0) target.spinT = Math.max(target.spinT, spin);
      target.speed *= (o.speedCut == null ? 0.55 : o.speedCut);
      target.hp -= dmg;
      spawnPillar(lp.x, lp.z, col, o.big ? 1.25 : 0.95);
      fx.burst(lp.x, 1.5, lp.z, col, 20, 10, { gravity: 14, life: 1.0 });
      fx.burst(lp.x, 1.5, lp.z, 0xffffff, 10, 7, { gravity: 9, life: 0.8 });
      SND.play('explosion');
      if (target.hp <= 0) {
        target.hp = target.maxHp;
        target.spinT = Math.max(target.spinT, 1.9);
        target.speed *= 0.72;
        spawnPillar(lp.x, lp.z, 0xffffff, 1.45);
        if (target.isPlayer) banner('💥 침수! 긴급 수리 완료', 'warn', 1.4);
        else if (owner && owner.isPlayer) addRaceCoins(2);
      } else if (target.isPlayer) {
        banner((o.label || '💥 피격!') + ' 스핀!', 'warn', 1.0);
        SND.play('crash');
      }
      if (owner && owner.isPlayer && target !== owner) {
        G.hits++;
        addRaceCoins(3);
        banner('💥 명중! ' + target.label + ' +3🪙', 'pick', 1.0);
        SND.play('hit');
      }
      return true;
    }

    /* 범위 폭발 (화염 어뢰 스플래시 · 플라즈마 폭뢰) */
    function blast(centerS, centerLat, owner, o) {
      var cq = trackXZ(G.tr, centerS, centerLat);
      var hitN = 0;
      for (var i = 0; i < G.racers.length; i++) {
        var r = G.racers[i];
        if (r === owner || r.finished) continue;
        if (o.skip && r === o.skip) continue;
        var rq = trackXZ(G.tr, r.s, r.lat);
        if (Math.hypot(rq.x - cq.x, rq.z - cq.z) <= o.radius) {
          applyHit(r, owner, o.hit);
          hitN++;
        }
      }
      var col = (o.hit && o.hit.color) || 0xffb060;
      spawnPillar(cq.x, cq.z, col, o.scale || 1.15);
      fx.burst(cq.x, 1.5, cq.z, col, 24, 13, { gravity: 12, life: 1.2 });
      fx.burst(cq.x, 1.3, cq.z, 0xfff3c0, 14, 9, { gravity: 8, life: 0.9 });
      spawnWave(cq.x, cq.z, col, o.radius, 0.45, 1.6, false);
      spawnWave(cq.x, cq.z, 0xffffff, o.radius * 0.65, 0.32, 0.18, false);
      SND.play('explosion');
      return hitN;
    }

    function placeMine(m) {
      var lp = trackXZ(G.tr, m.s, m.lat);
      var bob = Math.sin(G.time * 4 + m.s * 0.3) * 0.06;
      m.mesh.position.set(lp.x, 0.05 + bob, lp.z);
      m.mesh.rotation.y += 0.02;
      var cd = Math.hypot(lp.x - camera.position.x, lp.z - camera.position.z);
      var sc = clamp((cd - 2.6) / 4.0, 0.0001, 1);
      m.mesh.scale.setScalar(sc);
      m.mesh.visible = m.life > 0 && sc > 0.02;
    }

    function updateShots(dt) {
      var L = G.tr.L;
      for (var i = G.shots.length - 1; i >= 0; i--) {
        var m = G.shots[i];
        m.age += dt;
        m.life -= dt;
        m.s += m.speed * dt;
        if (m.s >= L) m.s -= L;
        if (m.homing && m.target && !m.target.finished) {
          var tgap = gapAhead(m.target.s, m.s, L);
          if (tgap > L / 2) { m.target = null; }
          else {
            var dl = m.target.lat - m.lat;
            var tti = Math.max(0.06, tgap / Math.max(15, m.speed - 30));
            var hrate = clamp(Math.abs(dl) / tti * 1.15, 6, 44);
            m.lat += clamp(dl, -1, 1) * hrate * dt;
          }
        }
        /* 트레일 */
        m.trailT -= dt;
        if (m.trailT <= 0) {
          m.trailT = m.kind === 'cannon' ? 0.05 : 0.045;
          var mp = trackXZ(G.tr, m.s, m.lat);
          var tcol = m.kind === 'flame' ? 0xff9f1c : m.kind === 'freeze' ? 0xbef6ff : m.kind === 'plasma' ? 0xc06bff : m.kind === 'cannon' ? 0x3fe6ff : 0xbff2ff;
          fx.burst(mp.x, m.y, mp.z, tcol, 1, 3, { gravity: 5, life: 0.5, min: 0.12, max: 0.26 });
        }
        var hit = null;
        for (var k = 0; k < G.racers.length; k++) {
          var r = G.racers[k];
          if (r === m.owner || r.finished) continue;
          if (Math.abs(wrapDelta(m.s, r.s, L)) < (m.hitLen || 2.6) && Math.abs(m.lat - r.lat) < (m.hitLat || 2.3) && r.jumpY < (m.kind === 'plasma' ? 2.5 : 1.4)) { hit = r; break; }
        }
        var dead = false;
        if (hit) {
          var ep = trackXZ(G.tr, m.s, m.lat);
          if (m.kind === 'plasma') {
            var pn = blast(m.s, m.lat, m.owner, { radius: m.radius, scale: 1.45, hit: { dmg: m.dmg, spin: m.spin, slowT: m.slowT, slowF: m.slowF, color: 0xc06bff, label: '🟣 플라즈마!', big: true } });
            if (m.owner.isPlayer && pn > 0) banner('🟣 메가 플라즈마 폭발! ' + pn + '명 명중!', 'pick', 1.0);
            dead = true;
          } else if (m.kind === 'flame') {
            applyHit(hit, m.owner, { dmg: m.dmg, spin: m.spin, color: 0xff7a1c, label: '🔥 화염 어뢰!', big: true });
            blast(m.s, m.lat, m.owner, { radius: m.radius, scale: 1.1, skip: hit, hit: { dmg: m.blast, spin: m.spin * 0.6, color: 0xff9f1c, speedCut: 0.7, label: '🔥 폭발!' } });
            dead = true;
          } else if (m.kind === 'freeze') {
            applyHit(hit, m.owner, { dmg: m.dmg, spin: m.spin, freezeT: m.freezeT, slowF: m.slowF, color: 0x9ff3ff, label: '❄️ 빙결!', speedCut: 0.8 });
            dead = true;
          } else if (m.kind === 'cannon') {
            applyHit(hit, m.owner, { dmg: m.dmg, spin: 0, slowT: m.slowT, slowF: m.slowF, speedCut: m.speedCut, color: 0x3fe6ff, label: '💦 워터 캐논!' });
            dead = true;
          } else {
            applyHit(hit, m.owner, { dmg: m.dmg, spin: m.spin, color: m.color || 0xbff2ff });
            dead = true;
          }
          if (dead) { fx.burst(ep.x, m.y, ep.z, m.color || 0xbff2ff, 8, 6, { gravity: 8 }); }
        }
        if (!dead && m.life <= 0) {
          if (m.kind === 'plasma') {
            var pn2 = blast(m.s, m.lat, m.owner, { radius: m.radius, scale: 1.45, hit: { dmg: m.dmg, spin: m.spin, slowT: m.slowT, slowF: m.slowF, color: 0xc06bff, label: '🟣 플라즈마!', big: true } });
            if (m.owner.isPlayer && pn2 > 0) banner('🟣 메가 플라즈마 폭발! ' + pn2 + '명 명중!', 'pick', 1.0);
          } else if (m.kind === 'flame') {
            blast(m.s, m.lat, m.owner, { radius: m.radius, scale: 1.0, hit: { dmg: m.blast, spin: m.spin * 0.6, color: 0xff9f1c, speedCut: 0.7 } });
          } else {
            var endP = trackXZ(G.tr, m.s, m.lat);
            fx.burst(endP.x, m.y, endP.z, m.color || 0xbff2ff, 6, 5, { gravity: 9 });
          }
          dead = true;
        }
        if (dead) {
          entRoot.remove(m.mesh);
          G.shots.splice(i, 1);
        }
      }
    }

    function updateMines(dt) {
      var L = G.tr.L;
      for (var i = G.mines.length - 1; i >= 0; i--) {
        var m = G.mines[i];
        m.arm -= dt;
        m.life -= dt;
        if (m.arm <= 0) {
          var hit = false;
          for (var k = 0; k < G.racers.length; k++) {
            var r = G.racers[k];
            if (r === m.owner || r.finished) continue;
            if (Math.abs(wrapDelta(m.s, r.s, L)) < 2.0 && Math.abs(m.lat - r.lat) < 1.9 && r.jumpY < 0.9) {
              applyHit(r, m.owner, { dmg: m.dmg, spin: m.spin, color: 0xff5d6d, label: '💣 기뢰!' });
              hit = true;
              break;
            }
          }
          if (hit) m.life = -1;
        }
        if (m.life <= 0) {
          entRoot.remove(m.mesh);
          G.mines.splice(i, 1);
        }
      }
    }

    function updateBeams(dt) {
      for (var i = G.beams.length - 1; i >= 0; i--) {
        var b = G.beams[i];
        b.age += dt;
        var f = b.age / b.life;
        if (f >= 1) { entRoot.remove(b.mesh); for (var j = 0; j < b.mats.length; j++) b.mats[j].dispose(); G.beams.splice(i, 1); continue; }
        for (var k = 0; k < b.mats.length; k++) b.mats[k].opacity = (k === 0 ? 0.9 : k === 1 ? 0.95 : 0.35) * (1 - f);
      }
    }

    /* AI 가 상황에 맞게 무기 사용 */
    function aiTryFire(r) {
      if (r.fireCd > 0 || r.finished) return;
      var id = r.weapon, s = wStat(id, r.weaponLv || 1), L = G.tr.L;
      var want = false;
      if (id === 'mine') {
        want = rivalBehind(r, 18) && Math.random() < 0.8;
      } else if (id === 'shock' || id === 'pulse') {
        var oq = trackXZ(G.tr, r.s, r.lat), n = 0;
        for (var i = 0; i < G.racers.length; i++) {
          var o = G.racers[i];
          if (o === r || o.finished) continue;
          var q = trackXZ(G.tr, o.s, o.lat);
          if (Math.hypot(q.x - oq.x, q.z - oq.z) <= s.radius * 0.85) n++;
        }
        want = n > 0 && Math.random() < 0.85;
      } else {
        var tg = findMissileTarget(r, id === 'cannon' ? 42 : 52);
        if (id === 'cannon') {
          var tg2 = null, best = 999;
          for (var k = 0; k < G.racers.length; k++) {
            var o2 = G.racers[k];
            if (o2 === r || o2.finished) continue;
            var g2 = gapAhead(o2.s, r.s, L);
            if (g2 > 2 && g2 < 46 && Math.abs(o2.lat - r.lat) < 2.4 && g2 < best) { best = g2; tg2 = o2; }
          }
          want = !!tg2 && Math.random() < 0.6;
        } else {
          want = !!tg && Math.random() < 0.8;
        }
      }
      if (want) fireWeapon(r);
    }

    function straightness(r) {
      var tr = G.tr;
      var a = trackAt(tr, r.s), b = trackAt(tr, r.s + 32);
      return a.tx * b.tx + a.tz * b.tz;
    }
    function rivalBehind(r, range) {
      var L = G.tr.L;
      for (var i = 0; i < G.racers.length; i++) {
        var o = G.racers[i];
        if (o === r || o.finished) continue;
        var d = wrapDelta(o.s, r.s, L);
        if (d < -1 && d > -range && Math.abs(o.lat - r.lat) < 3.4) return true;
      }
      return false;
    }

    /* ── AI 판단 ───────────────────────────────── */
    function aiThink(r, dt) {
      var tr = G.tr, L = tr.L, a = r.ai, i;
      a.actT -= dt;
      var target = Math.sin(r.s * 0.011 + a.phase) * tr.halfW * 0.42;
      /* 부스터 링을 노린다 */
      for (i = 0; i < G.rings.length; i++) {
        var rg = G.rings[i];
        if (rg.cds[r.idx] > 0) continue;
        var dg = gapAhead(rg.s, r.s, L);
        if (dg > 1 && dg < 34 && Math.abs(rg.lat - r.lat) < tr.halfW * 0.8) { target = rg.lat; break; }
      }
      /* 급류 가속 존을 노린다 */
      for (i = 0; i < G.currents.length; i++) {
        var cu = G.currents[i];
        var dc = gapAhead(cu.s, r.s, L);
        if (dc > 2 && dc < 30 && Math.abs(cu.lat - r.lat) < tr.halfW * 0.9) { target = cu.lat; break; }
      }
      /* 앞선 라이벌 추월 회피 */
      for (i = 0; i < G.racers.length; i++) {
        var o = G.racers[i];
        if (o === r) continue;
        var d = gapAhead(o.s, r.s, L);
        if (d > 0 && d < 9.5 && Math.abs(o.lat - r.lat) < 3.1) {
          target = clamp(r.lat + (o.lat >= r.lat ? -1 : 1) * 3.6, -(tr.halfW - 1.8), tr.halfW - 1.8);
        }
      }
      /* 기뢰 회피 */
      for (i = 0; i < G.mines.length; i++) {
        var mn = G.mines[i];
        var dm = gapAhead(mn.s, r.s, L);
        if (dm > 0.5 && dm < 24 && Math.abs(mn.lat - r.lat) < 2.9) {
          target = clamp(mn.lat >= r.lat ? mn.lat - 3.6 : mn.lat + 3.6, -(tr.halfW - 1.8), tr.halfW - 1.8);
        }
      }
      /* 장애물 폭탄 기뢰 회피 */
      for (i = 0; i < G.hazards.length; i++) {
        var hz = G.hazards[i];
        var dh = gapAhead(hz.s, r.s, L);
        if (dh > 0.5 && dh < 26 && Math.abs(hz.lat - r.lat) < 3.4) {
          target = clamp(hz.lat >= r.lat ? hz.lat - 4.0 : hz.lat + 4.0, -(tr.halfW - 1.8), tr.halfW - 1.8);
        }
      }
      /* 무빙 게이트 예측 회피 */
      for (i = 0; i < G.gates.length; i++) {
        var gt = G.gates[i];
        var dgate = gapAhead(gt.s, r.s, L);
        if (dgate > 1 && dgate < 44) {
          var tt = dgate / Math.max(18, r.speed);
          var glat = Math.sin((G.time + tt) * gt.speed + gt.phase) * gt.amp;
          var sideG = glat >= 0 ? -1 : 1;
          target = clamp(glat + sideG * (gt.halfW + 2.7), -(tr.halfW - 1.8), tr.halfW - 1.8);
        }
      }
      a.target = clamp(target, -(tr.halfW - 1.8), tr.halfW - 1.8);
      /* 실력 + 러버밴드 */
      var lead = r.total - G.player.total;
      var rubber = 0;
      if (lead < -50) rubber = 0.06;
      else if (lead > 140) rubber = -0.09;
      else if (lead > 70) rubber = -0.04;
      a.speedMul = clamp(a.skill * (1 + rubber), 0.75, 1.08);
      /* 부스트 */
      if (a.boostT > 0) { a.boostT -= dt; a.boost = true; }
      else a.boost = false;
      /* 행동 */
      if (a.actT <= 0) {
        a.actT = rand(1.0, 2.4);
        aiTryFire(r);
        if (!a.boost && r.boost > 55 && straightness(r) > 0.86 && Math.random() < 0.75) a.boostT = rand(1.3, 2.4);
      }
      return { steerIn: clamp((a.target - r.lat) * 0.55, -1, 1), throttle: 1, wantBoost: a.boost };
    }

    /* ── 레이서 업데이트 ───────────────────────── */
    function updateRacer(r, dt) {
      var tr = G.tr, L = tr.L, st = r.stats;
      r.fireCd = Math.max(0, r.fireCd - dt);
      r.hazCd = Math.max(0, (r.hazCd || 0) - dt);
      r.gateCd = Math.max(0, (r.gateCd || 0) - dt);
      if (r.overT > 0) r.overT -= dt;
      if (r.slowT > 0) { r.slowT -= dt; if (r.slowT <= 0) { r.slowT = 0; r.slowF = 1; } }
      if (r.freezeT > 0) r.freezeT -= dt;
      if (r.curT > 0) r.curT -= dt;
      if (r.spinT > 0) {
        r.spinT -= dt;
        r.spinAngle += dt * 15;
        if (r.spinT <= 0) { r.spinT = 0; r.spinAngle = 0; }
      }
      var racing = G.status === 'racing' && !r.finished;
      var steerIn = 0, throttle = 0.84, wantBoost = false;
      if (r.isPlayer) {
        if (racing) {
          steerIn = (G.keys.right ? 1 : 0) - (G.keys.left ? 1 : 0);
          throttle = G.keys.down ? 0.5 : ((G.keys.up || G.autoThrottle) ? 1.0 : 0.84);
          wantBoost = !!G.keys.boost && !G.keys.down;
          if (G.keys.fire && r.fireCd <= 0) fireWeapon(r);
        } else {
          steerIn = clamp((0 - r.lat) * 0.2, -0.6, 0.6);
          throttle = 0.8;
        }
      } else if (racing) {
        var ai = aiThink(r, dt);
        steerIn = ai.steerIn; throttle = ai.throttle; wantBoost = ai.wantBoost;
      } else {
        steerIn = clamp((0 - r.lat) * 0.2, -0.6, 0.6);
        throttle = 0.78;
      }

      /* 부스트 (스키 강화: boostPow·boostEff) */
      if (wantBoost && r.boost > 0.5 && r.spinT <= 0 && r.freezeT <= 0) {
        if (!r.boosting) {
          r.boosting = true;
          if (r.isPlayer) SND.play('boost');
        }
        r.boost -= (26 / (st.boostEff || 1)) * dt;
        if (r.boost <= 0) { r.boost = 0; r.boosting = false; }
      } else r.boosting = false;
      if (!r.boosting) r.boost = Math.min(100, r.boost + 4.5 * dt);

      /* 속도 */
      var spinF = r.spinT > 0 ? 0.4 : 1;
      var slowF = r.slowT > 0 ? (r.slowF || 0.7) : 1;
      var curF = r.curT > 0 ? 1.2 : 1;
      var base = st.top * throttle * (r.boosting ? (1 + 0.3 * (st.boostPow || 1)) : 1) * spinF * slowF * curF * (r.isPlayer ? 1 : r.ai.speedMul);
      if (r.airborne) base *= 1.04;
      if (r.speed < base) {
        var acc = st.accel * (r.boosting ? 1.9 : 1) * (r.speed < base * 0.4 ? 1.7 : 1);
        r.speed = Math.min(base, r.speed + acc * dt);
      } else {
        r.speed = Math.max(base, r.speed - 30 * dt);
      }

      /* 조향 · 옆 이동 */
      r.steer += (steerIn - r.steer) * (1 - Math.exp(-9 * dt));
      r.bank += (steerIn - r.bank) * (1 - Math.exp(-8 * dt));
      var latSpeed = st.steer * clamp(r.speed / 32, 0.45, 1.2) * (r.spinT > 0 ? 0.25 : 1);
      r.lat += r.steer * latSpeed * dt;
      var lim = tr.halfW - 0.9;
      if (r.lat > lim) { r.lat = lim; r.speed = Math.max(8, r.speed - 14 * dt); if (r.isPlayer) bumpFx(r, dt); }
      else if (r.lat < -lim) { r.lat = -lim; r.speed = Math.max(8, r.speed - 14 * dt); if (r.isPlayer) bumpFx(r, dt); }

      /* 급류 가속 존 */
      var inCur = false;
      for (var ci = 0; ci < G.currents.length; ci++) {
        var cu = G.currents[ci];
        if (Math.abs(wrapDelta(r.s, cu.s, L)) < cu.halfLen && Math.abs(r.lat - cu.lat) < cu.halfW && r.jumpY < 1.2) {
          inCur = true;
          r.curT = 0.55;
          r.boost = Math.min(100, r.boost + 18 * dt);
          break;
        }
      }
      if (inCur && !r.inCur) {
        if (r.isPlayer) { G.stats.pCur++; SND.play('boost'); addRaceCoins(1); banner('🌊 급류 가속 존! +1🪙', 'pick', 0.8); }
        var cp = trackXZ(tr, r.s, r.lat);
        fx.burst(cp.x, 0.4, cp.z, 0xbff6ff, 8, 6, { gravity: 8, spreadZ: 0.8 });
      }
      r.inCur = inCur;

      /* 점프 램프 */
      if (!r.airborne && r.jumpY <= 0) {
        for (var ri = 0; ri < G.ramps.length; ri++) {
          var rp = G.ramps[ri];
          var dR = wrapDelta(r.s, rp.s, L);
          if (dR >= -0.1 && dR < r.speed * dt + 1.2 && Math.abs(r.lat - rp.lat) < 3.1 && r.speed > 16) {
            r.airborne = true;
            r.vy = 8.4 + r.speed * 0.03;
            r.jumpY = 0.02;
            if (r.isPlayer) { G.stats.pJumps++; SND.play('jump'); }
            var jp = trackXZ(tr, r.s, r.lat);
            fx.burst(jp.x, 0.4, jp.z, 0xdff8ff, 8, 6, { gravity: 10 });
            break;
          }
        }
      }
      if (r.airborne) {
        r.jumpY += r.vy * dt;
        r.vy -= 21 * dt;
        if (r.jumpY <= 0 && r.vy < 0) {
          r.jumpY = 0; r.vy = 0; r.airborne = false;
          r.speed *= 1.03;
          r.boost = Math.min(100, r.boost + 8);
          var lpp = trackXZ(tr, r.s, r.lat);
          spawnPillar(lpp.x, lpp.z, 0xe6fbff, 0.55);
          fx.burst(lpp.x, 0.4, lpp.z, 0xc8f4ff, 10, 7, { gravity: 12 });
          if (r.isPlayer) SND.play('splash');
          if (r.isPlayer) addRaceCoins(2);
        }
      }

      /* 전진 · 랩 */
      var ds = r.speed * dt;
      r.s += ds;
      if (r.s >= L) {
        r.s -= L;
        r.crossings++;
        onCrossLine(r);
      }
      r.total = r.crossings * L + r.s;

      /* 장애물 폭탄 기뢰 충돌 → 튕겨남 + 감속 */
      if (r.hazCd <= 0 && !r.airborne) {
        for (var hi = 0; hi < G.hazards.length; hi++) {
          var hz = G.hazards[hi];
          if (Math.abs(wrapDelta(r.s, hz.s, L)) < 2.0 && Math.abs(r.lat - hz.lat) < 2.1) {
            var dirH = r.lat >= hz.lat ? 1 : -1;
            r.lat = clampLat(r.lat + dirH * 2.8);
            r.speed *= 0.58;
            r.spinT = Math.max(r.spinT, 0.5);
            r.hazCd = 0.9;
            hz.hitT = 0.4;
            var hp2 = trackXZ(tr, r.s, r.lat);
            spawnPillar(hp2.x, hp2.z, 0xff9f1c, 0.8);
            fx.burst(hp2.x, 1.2, hp2.z, 0xffb060, 18, 11, { gravity: 12 });
            SND.play('explosion');
            if (r.isPlayer) { G.stats.pHaz++; banner('💥 장애물 기뢰! 튕겨남!', 'warn', 0.9); SND.play('crash'); }
            break;
          }
        }
      }

      /* 무빙 게이트 충돌 → 막힘 + 감속 */
      if (r.gateCd <= 0 && r.jumpY < 1.6) {
        for (var gi = 0; gi < G.gates.length; gi++) {
          var gt = G.gates[gi];
          if (Math.abs(wrapDelta(r.s, gt.s, L)) < 1.5 && Math.abs(r.lat - gt.lat) < gt.halfW + 0.8) {
            var dirG = r.lat >= gt.lat ? 1 : -1;
            r.lat = clampLat(gt.lat + dirG * (gt.halfW + 1.4));
            r.speed *= 0.6;
            r.spinT = Math.max(r.spinT, 0.45);
            r.gateCd = 0.8;
            var gp2 = trackXZ(tr, r.s, r.lat);
            fx.burst(gp2.x, 0.9, gp2.z, 0xffd23d, 12, 8, { gravity: 8 });
            SND.play('bounce');
            if (r.isPlayer) { G.stats.pGate++; banner('🚧 바리케이드 충돌!', 'warn', 0.9); SND.play('crash'); }
            break;
          }
        }
      }

      /* 부스터 링 */
      for (var i = 0; i < G.rings.length; i++) {
        var rg = G.rings[i];
        if (rg.cds[r.idx] > 0) continue;
        if (Math.abs(wrapDelta(r.s, rg.s, L)) < 2.0 && Math.abs(r.lat - rg.lat) < 2.3 && r.jumpY < 1.2) {
          rg.cds[r.idx] = 5;
          rg.cd = rg.cds[5];
          r.boost = Math.min(100, r.boost + 35);
          r.speed = Math.max(r.speed, st.top * 1.06);
          if (r.isPlayer) { G.stats.pRings++; SND.play('boost'); addRaceCoins(2); banner('⚡ 부스터 링! +2🪙', 'pick', 0.8); }
          var pp = trackXZ(tr, rg.s, rg.lat);
          fx.burst(pp.x, 2.4, pp.z, rg.col, 10, 7, { gravity: 2 });
        }
      }
      /* 아이템 상자 */
      for (var b = 0; b < G.boxes.length; b++) {
        var bx = G.boxes[b];
        if (bx.cd > 0) continue;
        if (Math.abs(wrapDelta(r.s, bx.s, L)) < 2.3 && Math.abs(r.lat - bx.lat) < 1.95) {
          bx.cd = 4.5;
          var msg = giveItem(r);
          if (r.isPlayer) { G.stats.pBoxes++; SND.play('pickup'); addRaceCoins(2); banner(msg, 'pick', 0.9); }
          var bp = trackXZ(tr, bx.s, bx.lat);
          fx.burst(bp.x, 1.8, bp.z, 0xffe27a, 10, 6, { gravity: 4 });
        }
      }
    }

    function giveItem(r) {
      var roll = Math.random();
      if (roll < 0.28) { r.boost = Math.min(100, r.boost + 25); return '⚡ 부스터 +25'; }
      if (roll < 0.52) {
        if (r.shield < 1) { r.shield = 1; return '🛡 쉴드 장착!'; }
        r.boost = Math.min(100, r.boost + 25); return '⚡ 부스터 +25';
      }
      if (roll < 0.74) {
        if (r.hp < r.maxHp) { r.hp = Math.min(r.maxHp, r.hp + 1); return '❤️ 선체 수리 +1'; }
        r.boost = Math.min(100, r.boost + 30); return '⚡ 부스터 +30';
      }
      if (roll < 0.88) { r.fireCd = 0; r.overT = 6; return '⭐ 무기 과충전 6초!'; }
      r.boost = Math.min(100, r.boost + 45); return '⚡ 부스터 +45';
    }

    function bumpFx(r, dt) {
      G.bumpCd = (G.bumpCd || 0) - dt;
      if (G.bumpCd <= 0) {
        G.bumpCd = 0.35;
        SND.play('bounce');
        var lp = trackXZ(G.tr, r.s, r.lat);
        fx.burst(lp.x, 0.6, lp.z, 0xdff8ff, 6, 5, { gravity: 8 });
      }
    }

    function collideRacers(dt) {
      var L = G.tr.L, lim = G.tr.halfW - 0.9;
      for (var i = 0; i < G.racers.length; i++) {
        var a = G.racers[i];
        for (var j = i + 1; j < G.racers.length; j++) {
          var b = G.racers[j];
          if (a.airborne || b.airborne) continue;
          var dS = wrapDelta(a.s, b.s, L);
          if (Math.abs(dS) > 2.6) continue;
          var dL = a.lat - b.lat;
          if (Math.abs(dL) > 1.85) continue;
          var overlap = 1.85 - Math.abs(dL);
          var dir = dL >= 0 ? 1 : -1;
          a.lat = clamp(a.lat + dir * overlap * 0.5, -lim, lim);
          b.lat = clamp(b.lat - dir * overlap * 0.5, -lim, lim);
          a.speed *= (1 - 0.22 * dt);
          b.speed *= (1 - 0.22 * dt);
          if (a.boosting && !b.boosting) {
            b.lat = clamp(b.lat - dir * overlap * 1.4, -lim, lim);
            b.speed *= (1 - 0.9 * dt);
            if (a.isPlayer || b.isPlayer) { G.bumpCd = 0.25; if (a.isPlayer) SND.play('hit'); }
          } else if (b.boosting && !a.boosting) {
            a.lat = clamp(a.lat + dir * overlap * 1.4, -lim, lim);
            a.speed *= (1 - 0.9 * dt);
            if (b.isPlayer || a.isPlayer) { G.bumpCd = 0.25; if (b.isPlayer) SND.play('hit'); }
          }
        }
      }
    }

    function onCrossLine(r) {
      if (r.isPlayer && G.mode !== 'tournament') {
        if (r.crossings === 2) banner('2바퀴째! 2/3', 'pick', 1.2);
        else if (r.crossings === 3) banner('마지막 바퀴! 🏁', 'pick', 1.4);
      } else if (r.isPlayer) {
        if (r.crossings === 3) banner('마지막 바퀴! 🏁', 'pick', 1.4);
      }
      if (r.crossings >= LAPS + 1 && !r.finished) finishRacer(r);
    }

    function finishRacer(r) {
      r.finished = true;
      r.finishTime = G.status === 'finished' ? (1e6 + r.idx) : G.raceTime;
      r.boosting = false;
      if (r.isPlayer) endRace();
    }

    function computeRanks() {
      if (G.status === 'finished' && G.result) return;
      var arr = G.racers.slice().sort(function (a, b) {
        if (a.finished && b.finished) return a.finishTime - b.finishTime;
        if (a.finished) return -1;
        if (b.finished) return 1;
        return b.total - a.total;
      });
      for (var i = 0; i < arr.length; i++) arr[i].rank = i + 1;
    }

    /* ══════════════════════════════════════════════
       결과 · 토너먼트 · 메뉴
       ══════════════════════════════════════════════ */
    function statBox(lbl, val) {
      return '<div class="hs-stat"><span class="lbl">' + lbl + '</span><span class="val">' + val + '</span></div>';
    }
    function cupStandings() {
      var arr = G.racers.map(function (r) {
        var sum = 0, best = 9;
        G.cup.rounds.forEach(function (rr) { var rk = rr.ranks[r.idx]; sum += rk; if (rk < best) best = rk; });
        return { idx: r.idx, label: r.label, isPlayer: r.isPlayer, dot: r.dot, points: G.cup.points[r.idx], rankSum: sum, bestRank: best };
      });
      arr.sort(function (a, b) { return b.points - a.points || a.rankSum - b.rankSum || a.idx - b.idx; });
      arr.forEach(function (x, i) { x.pos = i + 1; });
      return arr;
    }
    function standingsTable(arr) {
      var h = '<table class="hs-table"><thead><tr><th>순위</th><th style="text-align:left">선수</th><th>포인트</th><th>최고·합계</th></tr></thead><tbody>';
      arr.forEach(function (x, i) {
        h += '<tr class="' + (x.isPlayer ? 'me' : '') + '"><td>' + (i + 1) + '위' + (i === 0 ? ' 🏆' : '') + '</td><td class="nm">' + x.label + '</td><td>' + x.points + '점</td><td>' + x.bestRank + '위 / ' + x.rankSum + '</td></tr>';
      });
      return h + '</tbody></table>';
    }
    function trackById(id) { for (var i = 0; i < TRACKS.length; i++) if (TRACKS[i].id === id) return TRACKS[i]; return TRACKS[0]; }

    function endRace() {
      G.status = 'finished';
      G.resultT = 0; G.resultShown = false;
      var pl = G.player;
      computeRanks();
      var rank = pl.rank;
      var finishBonus = [150, 100, 70, 50, 30, 20][Math.min(5, rank - 1)];
      /* 🪙 완주 보너스도 HUD 코인 배지에 +N 팝으로 반영한 뒤 저장한다 */
      if (finishBonus > 0) addRaceCoins(finishBonus, true);
      var coins = Math.max(0, G.raceCoins || 0);
      var raceEarned = Math.max(0, coins - finishBonus);
      var time = pl.finishTime;
      var i;
      if (G.mode === 'tournament' && G.cup.active) {
        var cup = cupById(G.cup.cupId);
        var totalRounds = G.cup.tracks.length;
        var ranks = [];
        for (i = 0; i < G.racers.length; i++) ranks[G.racers[i].idx] = G.racers[i].rank;
        for (i = 0; i < G.racers.length; i++) {
          var rr = G.racers[i];
          G.cup.points[rr.idx] += CUP_POINTS[Math.min(5, rr.rank - 1)];
        }
        var pts = CUP_POINTS[Math.min(5, rank - 1)];
        G.cup.round++;
        var rec = { track: G.selTrack, trackName: G.trDef.name, icon: G.trDef.icon, rank: rank, time: time, points: pts, hits: G.hits, coins: coins, raceEarned: raceEarned, finishBonus: finishBonus, ranks: ranks };
        G.cup.rounds.push(rec);
        G.save.coins += coins;
        G.raceCoins = 0;
        if (G.cup.round >= totalRounds) {
          var st = cupStandings();
          var myPos = 1;
          for (i = 0; i < st.length; i++) if (st[i].isPlayer) myPos = st[i].pos;
          var bonus = cup.bonus[Math.min(2, myPos - 1)] || 0;
          G.save.coins += bonus;
          var cr = cupRec(cup.id);
          cr.played = (cr.played || 0) + 1;
          if (myPos === 1) cr.wins = (cr.wins || 0) + 1;
          if (G.cup.points[pl.idx] > (cr.bestPoints || 0)) cr.bestPoints = G.cup.points[pl.idx];
          if (!cr.bestRank || myPos < cr.bestRank) cr.bestRank = myPos;
          if (cup.id === 'classic') {
            G.save.cups.wins = cr.wins; G.save.cups.bestPoints = cr.bestPoints;
            G.save.cups.bestRank = cr.bestRank; G.save.cups.played = cr.played;
          }
          G.cup.finished = true;
          persist();
          G.result = {
            mode: 'cup-final', rank: rank, cupRank: myPos, points: G.cup.points[pl.idx], bonus: bonus,
            coins: coins + bonus, roundCoins: coins, raceEarned: raceEarned, hits: G.hits, time: time,
            standings: st, rounds: G.cup.rounds.slice(), totalRounds: totalRounds,
            cupId: cup.id, cupName: cup.name, cupIcon: cup.icon,
            cups: { wins: cr.wins, bestPoints: cr.bestPoints, bestRank: cr.bestRank }
          };
          banner('🏆 ' + cup.name + ' 종료!', 'go', 1.6);
          SND.play(myPos <= 3 ? 'win' : 'lose');
          if (myPos === 1) SND.play('fanfare');
        } else {
          persist();
          var st2 = cupStandings();
          var nt = trackById(G.cup.tracks[G.cup.round]);
          G.result = {
            mode: 'cup-round', rank: rank, roundNo: G.cup.round, totalRounds: totalRounds, track: G.selTrack, trackName: G.trDef.name,
            icon: G.trDef.icon, time: time, points: pts, coins: coins, raceEarned: raceEarned, finishBonus: finishBonus, hits: G.hits,
            cupId: cup.id, cupName: cup.name, cupIcon: cup.icon,
            standings: st2, nextTrack: nt.id, nextName: nt.name, nextIcon: nt.icon
          };
          banner('🏁 라운드 ' + G.cup.round + '/' + totalRounds + ' 완료!', 'go', 1.2);
          SND.play(rank <= 3 ? 'win' : 'lose');
        }
        return;
      }
      /* 단일 레이스 */
      var prev = G.save.best[G.selTrack];
      var newBest = !prev || time < prev.time;
      if (newBest) G.save.best[G.selTrack] = { time: Math.round(time * 100) / 100, rank: rank };
      else if (rank < prev.rank) prev.rank = rank;
      G.save.coins += coins;
      G.raceCoins = 0;
      persist();
      if (!overallBest || time < overallBest) {
        overallBest = Math.round(time * 100) / 100;
        try { Arcade.storage.set(BEST_KEY, overallBest); } catch (e) {}
      }
      var bs = G.save.best[G.selTrack];
      G.result = { mode: 'single', rank: rank, time: time, coins: coins, raceEarned: raceEarned, finishBonus: finishBonus, hits: G.hits, newBest: newBest, bestTime: bs.time, bestRank: bs.rank };
      banner('🏁 FINISH!', 'go', 1.2);
      SND.play(rank <= 3 ? 'win' : 'lose');
    }

    function showResult() {
      G.resultShown = true;
      var res = G.result;
      if (!res) return;
      var medal = ['🥇 1위!', '🥈 2위!', '🥉 3위!', '4위', '5위', '6위'];
      var html = '';
      if (res.mode === 'cup-round') {
        var myPts = 0;
        for (var i = 0; i < res.standings.length; i++) if (res.standings[i].isPlayer) myPts = res.standings[i].points;
        var tot1 = res.totalRounds || 3;
        html += '<h3 class="hs-ovtitle">🏆 ' + (res.cupIcon || '') + ' ' + (res.cupName || '토너먼트') + ' ' + res.roundNo + '/' + tot1 + ' · ' + res.icon + ' ' + res.trackName + '</h3>';
        html += '<div class="hs-rankbig' + (res.rank <= 3 ? ' top' : '') + '">' + (medal[res.rank - 1] || (res.rank + '위')) + '</div>';
        html += '<div class="hs-stats">' + statBox('기록', fmtTime(res.time)) + statBox('라운드 포인트', '+' + res.points + '점') + statBox('누적 포인트', myPts + '점') + statBox('획득 코인', '+' + res.coins) + '</div>';
        html += '<p class="hs-ovsub">코인 적립: 경기 +' + (res.raceEarned || 0) + ' · 완주 보너스 +' + (res.finishBonus || 0) + '</p>';
        html += standingsTable(res.standings);
        html += '<p class="hs-ovsub">다음 라운드: <b>' + res.nextIcon + ' ' + res.nextName + '</b> · 남은 라운드 ' + (tot1 - res.roundNo) + '개</p>';
        html += '<div class="hs-btnrow"><button class="btn primary" type="button" id="hs-nextround">▶ 다음 라운드 (' + (res.roundNo + 1) + '/' + tot1 + ')</button><button class="btn" type="button" id="hs-cupstop">토너먼트 중단</button></div>';
      } else if (res.mode === 'cup-final') {
        html += '<h3 class="hs-ovtitle">🏆 ' + (res.cupIcon || '') + ' ' + (res.cupName || '토너먼트') + ' 최종 결과</h3>';
        html += '<div class="hs-trophy">' + (res.cupRank === 1 ? '🏆' : res.cupRank === 2 ? '🥈' : res.cupRank === 3 ? '🥉' : '🏁') + '</div>';
        html += '<div class="hs-rankbig' + (res.cupRank <= 3 ? ' top' : '') + '">' + (res.cupRank === 1 ? '우승! 종합 1위 🎉' : '종합 ' + res.cupRank + '위') + '</div>';
        html += '<p class="hs-cupbonus">보너스 +' + res.bonus + ' 코인' + (res.cupRank === 1 ? ' · 우승 트로피 획득!' : res.cupRank === 2 ? ' · 준우승!' : res.cupRank === 3 ? ' · 시상대 3위!' : '') + '</p>';
        html += '<div class="hs-stats">' + statBox('최종 점수', res.points + '점') + statBox('라운드 코인', '+' + res.roundCoins) + statBox('보너스', '+' + res.bonus) + statBox('총 획득', '+' + res.coins) + '</div>';
        html += standingsTable(res.standings);
        html += '<p class="hs-ovsub">최고 우승 기록: <b class="hs-cupw">' + res.cups.wins + '회 우승</b> · 최고 점수 ' + res.cups.bestPoints + '점 · 최고 순위 ' + (res.cups.bestRank || '-') + '위</p>';
        html += '<div class="hs-btnrow"><button class="btn primary" type="button" id="hs-cupretry">🔄 토너먼트 다시 도전</button><button class="btn" type="button" id="hs-tomenu">🏁 메뉴로</button></div>';
      } else {
        html += '<h3 class="hs-ovtitle">🏁 FINISH!</h3>';
        html += '<div class="hs-rankbig' + (res.rank <= 3 ? ' top' : '') + '">' + (medal[res.rank - 1] || (res.rank + '위')) + '</div>';
        html += '<div class="hs-newrec"' + (res.newBest ? '' : ' hidden') + '>🏆 트랙 최고 기록!</div>';
        html += '<div class="hs-stats">' + statBox('기록', fmtTime(res.time)) + statBox('최고 기록', fmtTime(res.bestTime) + (res.newBest ? ' 🏆' : '')) + statBox('명중', res.hits + '회') + statBox('획득 코인', '+' + res.coins) + '</div>';
        html += '<p class="hs-ovsub">코인 적립: 경기 +' + (res.raceEarned || 0) + ' · 완주 보너스 +' + (res.finishBonus || 0) + '</p>';
        html += '<p class="hs-ovsub">' + (res.rank === 1 ? '1위 완주! 트랙 최고 기록을 세웠어요! 🎉' : res.rank <= 3 ? '시상대에 올랐습니다! 더 높은 순위에 도전해 보세요!' : '코인을 모아 스키·무기를 강화해 보세요!') + '</p>';
        html += '<div class="hs-btnrow"><button class="btn primary" type="button" id="hs-retry">🔄 다시 도전</button><button class="btn" type="button" id="hs-tomenu">🏁 기종·트랙 변경</button></div>';
      }
      rbody.innerHTML = html;
      setOverlayMode(true);
      menuEl.classList.remove('show');
      resultEl.classList.add('show');
      G.status = 'finished';
      renderMenu();
    }

    /* ── 메뉴 ─────────────────────────────────── */
    function pipsHtml(lv) {
      var s = '';
      for (var i = 1; i <= SKI_MAX; i++) s += '<span class="hs-pip' + (i <= lv ? ' on' : (i === lv + 1 ? ' next' : '')) + '"></span>';
      return s;
    }
    function craftCardHtml(id) {
      var c = CRAFTS[id], s = G.save;
      var unlocked = s.unlocked.indexOf(id) >= 0, sel = G.selCraft === id;
      var lv = skiLv(id);
      var state;
      if (unlocked) state = sel ? '<span class="hs-pill gold">✓ Lv.' + lv + '</span>' : '<span class="hs-pill">Lv.' + lv + '</span>';
      else state = s.coins >= c.price ? '<span class="hs-pill gold">🔓 ' + coinStr(c.price) + '</span>' : '<span class="hs-pill lock">🔒 ' + coinStr(c.price) + '</span>';
      var st = craftStats(c, lv);
      function mbar(lbl, pct, tip) {
        return '<span class="hs-mb" title="' + tip + '"><i>' + lbl + '</i><em><b style="width:' + Math.max(8, Math.min(100, Math.round(pct * 100))) + '%"></b></em></span>';
      }
      var bars = mbar('속', st.top / 62, '속도 ' + Math.round(st.top * 3.6) + ' km/h') +
        mbar('가', st.accel / 27, '가속 ' + st.accel.toFixed(1)) +
        mbar('선', st.steer / 19, '선회 ' + st.steer.toFixed(1));
      return '<button class="hs-card craft hs-ccard' + (sel ? ' sel' : '') + (unlocked ? '' : ' locked') + '" type="button" data-act="craft" data-id="' + id + '" title="' + c.name + ' · ' + c.desc + '">' +
        '<span class="hs-ci">' + c.icon + '</span>' +
        '<span class="hs-cc-body">' +
          '<span class="hs-cc-top"><b>' + c.short + '</b>' + state + '</span>' +
          '<span class="hs-cc-stats">' + bars + '</span>' +
        '</span>' +
        '</button>';
    }
    function trackCardHtml(t) {
      var sel = G.selTrack === t.id;
      var b = G.save.best[t.id];
      var rec = b ? ('<span class="hs-pill gold">' + fmtTime(b.time) + ' · ' + b.rank + '위</span>') : '<span class="hs-pill">기록 없음</span>';
      return '<button class="hs-card hs-tcard tr ' + t.themeCls + (sel ? ' sel' : '') + '" type="button" data-act="track" data-id="' + t.id + '" title="' + t.sub + '">' +
        '<span class="hs-tc-top"><span class="hs-ci">' + t.icon + '</span><b>' + t.name + '</b></span>' +
        '<span class="hs-bars">' + rec + '</span>' +
        '</button>';
    }
    function cupRecOf(cup) {
      if (G.save.cups && G.save.cups.byCup && G.save.cups.byCup[cup.id]) return G.save.cups.byCup[cup.id];
      if (cup.id === 'classic') return { wins: G.save.cups.wins || 0, bestPoints: G.save.cups.bestPoints || 0, bestRank: G.save.cups.bestRank || 0, played: G.save.cups.played || 0 };
      return { wins: 0, bestPoints: 0, bestRank: 0, played: 0 };
    }
    function modeBarHtml() {
      return '<div class="hs-modebar">' +
        '<button class="hs-modebtn' + (G.mode === 'single' ? ' sel' : '') + '" type="button" data-act="mode" data-id="single">🏁 단일</button>' +
        '<button class="hs-modebtn cup' + (G.mode === 'tournament' ? ' sel' : '') + '" type="button" data-act="mode" data-id="tournament">🏆 토너먼트</button>' +
        '</div>';
    }
    function renderRaceTab() {
      var h = '';
      /* 2026-12-25 요청: 트랙 선택을 기종 선택보다 위로 배치 */
      var craftSec = '<div class="hs-sec"><p class="hs-seclbl">🛥️ 기종 선택 <span>· 정비소에서 Lv.1~10 강화</span></p><div class="hs-cards hs-cgrid">' + CRAFT_ORDER.map(craftCardHtml).join('') + '</div></div>';
      if (G.mode === 'tournament') {
        var cup = cupById(G.cupSel);
        var cr = cupRecOf(cup);
        h += '<div class="hs-sec"><p class="hs-seclbl">🏆 토너먼트 컵 <span>· 3트랙 컵 2종 + 6트랙 월드컵</span></p>' +
          '<div class="hs-cupsel">' + CUPS.map(function (c) {
            return '<button class="hs-cupbtn' + (G.cupSel === c.id ? ' sel' : '') + '" type="button" data-act="cup" data-id="' + c.id + '">' +
              '<span class="ci">' + c.icon + '</span><span class="hs-cupb"><b>' + c.name + '</b><small>' + c.tracks.length + '트랙 · 우승 +' + coinStr(c.bonus[0]) + ' 코인</small></span></button>';
          }).join('') + '</div>' +
          '<div class="hs-cup">' +
          cup.tracks.map(function (id, i) { var t = trackById(id); return '<div class="hs-cuptrk"><span class="n">' + (i + 1) + '</span>' + t.icon + ' <b>' + t.name + '</b></div>'; }).join('') +
          '</div>' +
          '<div class="hs-cupinfo"><span>🏆 우승 +' + coinStr(cup.bonus[0]) + ' · 2위 +' + coinStr(cup.bonus[1]) + ' · 3위 +' + coinStr(cup.bonus[2]) + '</span><span>1위 10점 ~ 6위 0점</span><span>최고 기록 ' + (cr.wins || 0) + '회 우승 · ' + (cr.bestPoints || 0) + '점</span></div>' +
          '</div>';
        h += craftSec;
        h += '<button class="btn primary hs-startbtn" type="button" data-act="startcup">🏆 ' + cup.name + ' 시작</button>';
      } else {
        h += '<div class="hs-sec"><p class="hs-seclbl">🏁 트랙 선택 <span>· 6트랙</span></p><div class="hs-cards hs-tgrid">' + TRACKS.map(trackCardHtml).join('') + '</div></div>';
        h += craftSec;
        h += '<button class="btn primary hs-startbtn" type="button" data-act="start">▶ 출발!</button>';
      }
      return h;
    }
    function renderGarageTab() {
      var id = G.selCraft, c = CRAFTS[id], lv = skiLv(id), unlocked = G.save.unlocked.indexOf(id) >= 0;
      var h = '<div class="hs-gsel">' + CRAFT_ORDER.map(function (cid) {
        var cc = CRAFTS[cid], cl = skiLv(cid), lock = G.save.unlocked.indexOf(cid) < 0;
        return '<button class="hs-gbtn' + (cid === id ? ' sel' : '') + '" type="button" data-act="gcraft" data-id="' + cid + '"><span class="ic">' + cc.icon + '</span><span style="min-width:0"><b>' + cc.short + '</b><small>Lv.' + cl + ' / ' + SKI_MAX + (lock ? ' · 🔒' : '') + '</small></span></button>';
      }).join('') + '</div>';
      if (!unlocked) {
        var can = G.save.coins >= c.price;
        h += '<div class="hs-upgbox"><div class="hs-upgl"><div class="hs-lvrow"><span class="hs-lvbadge">🔒 미해금 기종</span></div><p class="hs-ovsub">' + c.name + ' — ' + c.desc + '</p></div><div class="hs-upgr"><p>해금 가격 🪙 ' + coinStr(c.price) + ' 코인</p><button class="btn primary hs-btn-sm" type="button" data-act="craft" data-id="' + id + '"' + (can ? '' : ' disabled') + '>🔓 해금하기</button></div></div>';
        return h;
      }
      var cur = craftStats(c, lv), nx = lv < SKI_MAX ? craftStats(c, lv + 1) : null;
      var cost = lv < SKI_MAX ? SKI_COST[lv + 1] : 0;
      var canUp = lv < SKI_MAX && G.save.coins >= cost;
      function row(lbl, a, b) { return '<div class="hs-statrow"><span>' + lbl + '</span><span class="v">' + a + (b ? '<span class="up">→ ' + b + '</span>' : '') + '</span></div>'; }
      h += '<div class="hs-upgbox">' +
        '<div class="hs-upgl">' +
          '<div class="hs-lvrow"><span class="hs-lvbadge">🛠 ' + c.short + ' Lv.' + lv + ' / ' + SKI_MAX + '</span><span class="hs-pips">' + pipsHtml(lv) + '</span></div>' +
          '<div class="hs-statgrid">' +
            row('최고속도<em>km/h</em>', String(Math.round(cur.top * 3.6)), nx ? String(Math.round(nx.top * 3.6)) : '') +
            row('가속', cur.accel.toFixed(1), nx ? nx.accel.toFixed(1) : '') +
            row('조향/선회', cur.steer.toFixed(1), nx ? nx.steer.toFixed(1) : '') +
            row('부스터 위력', '+' + Math.round((cur.boostPow - 1) * 100) + '%', nx ? '+' + Math.round((nx.boostPow - 1) * 100) + '%' : '') +
            row('선체 장갑(체력)', '♥×' + cur.hp, nx && nx.hp !== cur.hp ? '♥×' + nx.hp : '') +
            row('부스트 효율', '+' + Math.round((cur.boostEff - 1) * 100) + '%', nx ? '+' + Math.round((nx.boostEff - 1) * 100) + '%' : '') +
          '</div>' +
        '</div>' +
        '<div class="hs-upgr">' +
          (lv >= SKI_MAX
            ? '<span class="hs-maxed">✨ 최대 강화 Lv.10 완성!</span><p>골드 할로 · 네온 데칼이 모두 켜진 최강 스키입니다.</p>'
            : '<p><b>다음 레벨 Lv.' + (lv + 1) + '</b> 강화 비용<br><b style="color:#ffe27a">🪙 ' + coinStr(cost) + ' 코인</b>' + (canUp ? '' : ' <span style="color:#ffb3b3">(코인 부족)</span>') + '</p>' +
              '<button class="btn primary hs-btn-sm" type="button" data-act="upgrade" data-id="' + id + '"' + (canUp ? '' : ' disabled') + '>⬆ 스키 강화 Lv.' + (lv + 1) + '</button>') +
          '<p>레벨이 오를수록 선체 광택 · 데칼 · 네온 언더글로우 · 골드 할로가 화려해집니다.</p>' +
        '</div>' +
      '</div>';
      return h;
    }
    function weaponCardHtml(w) {
      var info = wpnInfo(w.id), owned = !!info.owned, lv = owned ? info.lv : 1, sel = G.save.weapon === w.id;
      var chips = wChips(w.id, lv).map(function (c) { return '<span class="hs-pill">' + c + '</span>'; }).join('');
      var btns = '';
      if (!owned) {
        var can = G.save.coins >= w.price;
        btns += '<button class="hs-btn-sm gold" type="button" data-act="wbuy" data-id="' + w.id + '"' + (can ? '' : ' disabled') + '>🔓 ' + coinStr(w.price) + ' 코인</button>';
      } else {
        if (!sel) btns += '<button class="hs-btn-sm cyan" type="button" data-act="wequip" data-id="' + w.id + '">장착</button>';
        else btns += '<span class="hs-pill gold">✓ 장착 중</span>';
        if (lv < W_MAX) {
          var uc = weaponUpCost(w, lv + 1), canU = G.save.coins >= uc;
          btns += '<button class="hs-btn-sm pink" type="button" data-act="wup" data-id="' + w.id + '" title="Lv.' + (lv + 1) + '로 강화"' + (canU ? '' : ' disabled') + '>⬆ ' + coinStr(uc) + '</button>';
        } else btns += '<span class="hs-pill green">MAX</span>';
      }
      return '<div class="hs-wcard' + (sel ? ' sel' : '') + (owned ? '' : ' locked') + '" data-w="' + w.id + '" title="' + w.name + ' · ' + w.desc + '">' +
        '<div class="hs-whead"><span class="hs-wicon">' + w.icon + '</span><span class="hs-wname">' + w.name + '</span><span class="hs-wlv">' + (owned ? 'Lv.' + lv + '/' + W_MAX : '🔒') + '</span></div>' +
        '<p class="hs-wdesc">' + w.desc + '</p>' +
        '<div class="hs-wchips">' + chips + '</div>' +
        '<div class="hs-wbtns">' + btns + '</div>' +
        '</div>';
    }
    function renderWeaponTab() {
      var ownedN = WEAPONS.filter(function (w) { return wpnInfo(w.id).owned; }).length;
      var curW = WMAP[G.save.weapon] || WMAP.missile;
      return '<p class="hs-ovsub">🔫 장착: <b class="hs-coins">' + curW.icon + ' ' + curW.name + ' Lv.' + (wpnInfo(curW.id).lv || 1) + '</b> · 보유 ' + ownedN + '/10</p>' +
        '<div class="hs-wgrid">' + WEAPONS.map(weaponCardHtml).join('') + '</div>' +
        '<p class="hs-ovfoot">Space/F (모바일 🎯) 발사 · 강화할수록 위력·속도·탄수가 올라갑니다.</p>';
    }
    function renderMenu() {
      var tabs = [['race', '🏁 레이스'], ['garage', '🛠️ 정비소'], ['weapon', '🔫 무기고']];
      menuEl.innerHTML =
        '<div class="hs-lobby">' +
          '<div class="hs-topbar">' +
            '<h2 class="hs-ovtitle">🚤 하이드로 스트라이크 <span class="hs-vtag">v3</span></h2>' +
            '<div class="hs-coinbanner" id="hs-coinbanner" aria-label="보유 코인" title="보유 코인"><span class="hs-coinic">🪙</span><b class="hs-coinval" id="hs-menu-coins">' + coinStr(G.save.coins) + '</b></div>' +
          '</div>' +
          '<div class="hs-navrow">' +
            '<div class="hs-tabs">' + tabs.map(function (t) { return '<button class="hs-tab' + (G.menuTab === t[0] ? ' sel' : '') + '" type="button" data-act="tab" data-id="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>' +
            (G.menuTab === 'race' ? modeBarHtml() : '') +
          '</div>' +
          '<div class="hs-tabbody">' + (G.menuTab === 'garage' ? renderGarageTab() : G.menuTab === 'weapon' ? renderWeaponTab() : renderRaceTab()) + '</div>' +
        '</div>';
      syncCoinHud();
      fitOverlayZoom(isWideNormal());
    }

    function showMenu() {
      G.status = 'menu';
      G.raceCoins = 0;
      clearEntities();
      resetRacersForRace();
      G.camAngle = 0.8;
      G.banner = null;
      bannerEl.className = 'hs-banner';
      setOverlayMode(true);
      resultEl.classList.remove('show');
      renderMenu();
      menuEl.classList.add('show');
      updateCupPill();
      fitStage();
    }

    function updateCupPill() {
      if (!cupPill) return;
      var on = G.mode === 'tournament' && G.cup.active;
      cupPill.hidden = !on;
      if (on) {
        var tot = (G.cup.tracks && G.cup.tracks.length) || 3;
        cupRoundEl.textContent = Math.min(tot, G.cup.round + 1) + '/' + tot;
      }
    }

    function beginRace() {
      menuEl.classList.remove('show');
      resultEl.classList.remove('show');
      setOverlayMode(false);
      clearEntities();
      resetRacersForRace();
      G.status = 'countdown';
      G.countT = 3.0; G.lastCount = 3;
      G.raceTime = 0; G.hits = 0; G.raceCoins = 0; G.resultT = 0; G.resultShown = false; G.result = null; G.rankT = 0;
      G.stats = { pFire: 0, aiFire: 0, pMine: 0, pRings: 0, pBoxes: 0, pJumps: 0, pCur: 0, pHaz: 0, pGate: 0, pWeapons: {} };
      G.camSnap = true;
      banner('3', 'count', 0.95);
      SND.play('tick');
      HSAudio.unlock();
      focusGame();
      renderMenu();
      updateCupPill();
      fitStage();
    }
    function beginSingle() {
      G.mode = 'single';
      G.cup = { active: false, cupId: G.cupSel, tracks: cupById(G.cupSel).tracks.slice(), round: 0, points: [0, 0, 0, 0, 0, 0], rounds: [], finished: false };
      beginRace();
    }
    function beginTournament(cupId) {
      var cup = cupById(cupId || G.cupSel);
      G.cupSel = cup.id;
      G.mode = 'tournament';
      G.cup = { active: true, cupId: cup.id, tracks: cup.tracks.slice(), round: 0, points: [0, 0, 0, 0, 0, 0], rounds: [], finished: false };
      setTrack(G.cup.tracks[0]);
      beginRace();
    }
    function nextCupRound() {
      if (!G.cup.active || G.cup.round >= G.cup.tracks.length) return false;
      setTrack(G.cup.tracks[G.cup.round]);
      beginRace();
      return true;
    }

    function syncPlayerWeapon() {
      if (!G.player) return;
      G.player.weapon = G.save.weapon;
      G.player.weaponLv = wpnInfo(G.save.weapon).lv || 1;
      updateHud();
    }

    /* 메뉴 액션 (클릭 · 테스트 공용) */
    function menuAct(act, id) {
      var c, lv, cost, w0, wi, wu;
      if (act === 'tab') { G.menuTab = id; SND.play('select'); renderMenu(); return true; }
      if (act === 'mode') { G.mode = id === 'tournament' ? 'tournament' : 'single'; SND.play('select'); renderMenu(); return true; }
      if (act === 'cup') { G.cupSel = cupById(id).id; SND.play('select'); renderMenu(); return true; }
      if (act === 'start') { beginSingle(); return true; }
      if (act === 'startcup') { beginTournament(G.cupSel); return true; }
      if (act === 'craft' || act === 'gcraft') {
        c = CRAFTS[id]; if (!c) return false;
        if (G.save.unlocked.indexOf(id) < 0) {
          if (G.save.coins >= c.price) { G.save.coins -= c.price; G.save.unlocked.push(id); persist(); setCraft(id); SND.play('pickup'); renderMenu(); return true; }
          SND.play('wrong'); return false;
        }
        if (G.selCraft !== id) { setCraft(id); SND.play('select'); }
        renderMenu(); return true;
      }
      if (act === 'track') { if (G.selTrack !== id) { setTrack(id); SND.play('select'); } renderMenu(); return true; }
      if (act === 'upgrade') {
        var cid = id || G.selCraft; lv = skiLv(cid);
        if (lv >= SKI_MAX) return false;
        cost = SKI_COST[lv + 1];
        if (G.save.coins < cost) { SND.play('wrong'); return false; }
        G.save.coins -= cost; G.save.upg[cid] = lv + 1; persist();
        if (cid === G.selCraft) rebuildPlayerMesh();
        SND.play('upgrade'); renderMenu(); return true;
      }
      if (act === 'wbuy') {
        w0 = WMAP[id]; if (!w0) return false;
        if (G.save.coins < w0.price) { SND.play('wrong'); return false; }
        G.save.coins -= w0.price; G.save.weapons[id] = { owned: true, lv: 1 }; G.save.weapon = id; persist();
        syncPlayerWeapon(); SND.play('pickup'); renderMenu(); return true;
      }
      if (act === 'wequip') {
        wi = wpnInfo(id);
        if (!wi.owned) return false;
        G.save.weapon = id; persist(); syncPlayerWeapon(); SND.play('select'); renderMenu(); return true;
      }
      if (act === 'wup') {
        wi = wpnInfo(id);
        if (!wi.owned || wi.lv >= W_MAX) return false;
        wu = weaponUpCost(WMAP[id], wi.lv + 1);
        if (G.save.coins < wu) { SND.play('wrong'); return false; }
        G.save.coins -= wu; G.save.weapons[id] = { owned: true, lv: wi.lv + 1 }; persist();
        syncPlayerWeapon(); SND.play('upgrade'); renderMenu(); return true;
      }
      return false;
    }

    /* ── 입력 ─────────────────────────────────── */
    var KEYMAP = {
      ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
      ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
      ShiftLeft: 'boost', ShiftRight: 'boost', KeyB: 'boost'
    };
    var ac = new AbortController();
    function onKeyDown(e) {
      if (document.activeElement !== canvas) focusGame();
      if (e.code === 'Space' || e.code === 'KeyF') {
        if (G.status === 'racing') {
          e.preventDefault();
          G.keys.fire = true;
          if (!e.repeat) fireWeapon(G.player);
        }
        return;
      }
      if (e.code === 'Enter') {
        if (G.status === 'menu' && !e.repeat) { e.preventDefault(); if (G.mode === 'tournament') beginTournament(G.cupSel); else beginSingle(); }
        else if (G.resultShown && !e.repeat) {
          e.preventDefault();
          var rm = G.result && G.result.mode;
          if (rm === 'cup-round') nextCupRound();
          else if (rm === 'cup-final') beginTournament(G.cupSel);
          else beginSingle();
        }
        return;
      }
      var k = KEYMAP[e.code];
      if (k) {
        if (G.status === 'racing' || G.status === 'countdown' || G.status === 'menu') e.preventDefault();
        G.keys[k] = true;
      }
    }
    function onKeyUp(e) {
      if (e.code === 'Space' || e.code === 'KeyF') G.keys.fire = false;
      var k = KEYMAP[e.code];
      if (k) G.keys[k] = false;
    }
    function clearKeys() { G.keys.left = G.keys.right = G.keys.up = G.keys.down = G.keys.boost = G.keys.fire = false; }
    window.addEventListener('keydown', onKeyDown, { signal: ac.signal });
    window.addEventListener('keyup', onKeyUp, { signal: ac.signal });
    window.addEventListener('blur', clearKeys, { signal: ac.signal });

    var onFirstGesture = function () { HSAudio.unlock(); focusGame(); };
    window.addEventListener('pointerdown', onFirstGesture, { signal: ac.signal });
    window.addEventListener('mousedown', onFirstGesture, { signal: ac.signal });
    window.addEventListener('touchstart', onFirstGesture, { signal: ac.signal, passive: true });
    window.addEventListener('click', onFirstGesture, { signal: ac.signal });
    root.addEventListener('pointerdown', focusGame, { signal: ac.signal });

    /* 모바일 버튼 */
    root.querySelectorAll('[data-k]').forEach(function (btn) {
      var k = btn.getAttribute('data-k');
      btn.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        if (k === 'fire') { G.keys.fire = true; if (G.status === 'racing') fireWeapon(G.player); return; }
        G.keys[k] = true;
      }, { signal: ac.signal });
      var off = function () { G.keys[k] = false; };
      btn.addEventListener('pointerup', off, { signal: ac.signal });
      btn.addEventListener('pointerleave', off, { signal: ac.signal });
      btn.addEventListener('pointercancel', off, { signal: ac.signal });
      btn.addEventListener('contextmenu', function (e) { e.preventDefault(); }, { signal: ac.signal });
    });

    /* 메뉴 클릭 */
    menuEl.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
      if (!btn) return;
      menuAct(btn.getAttribute('data-act'), btn.getAttribute('data-id'));
      try { btn.blur(); } catch (e2) {}
    }, { signal: ac.signal });

    /* 결과 버튼 */
    resultEl.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('button') : null;
      if (!btn) return;
      var id = btn.id;
      if (id === 'hs-retry') beginSingle();
      else if (id === 'hs-tomenu') { G.mode = 'single'; G.cup.active = false; SND.play('ui'); showMenu(); }
      else if (id === 'hs-nextround') nextCupRound();
      else if (id === 'hs-cupstop') { G.cup.active = false; G.mode = 'single'; SND.play('ui'); showMenu(); }
      else if (id === 'hs-cupretry') beginTournament(G.cupSel);
      try { btn.blur(); } catch (e3) {}
    }, { signal: ac.signal });

    /* ── 크기 ─────────────────────────────────── */
    function resize() {
      var w = Math.max(80, wrap.clientWidth || W);
      var h = Math.max(60, wrap.clientHeight || H);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      /* 하늘 HUD 반응형 3단계 (캔버스 실제 폭 기준): xs<420 → 세로 2줄, sm<560 → 한 줄 컴팩트, md≥560 → 한 줄 기본 */
      wrap.classList.toggle('hs-cw-xs', w < 420);
      wrap.classList.toggle('hs-cw-sm', w >= 420 && w < 560);
      wrap.classList.toggle('hs-cw-md', w >= 560);
      G.autoThrottle = !!(window.matchMedia && window.matchMedia('(max-width: 860px)').matches);
      fitStage();
    }
    /* PC 일반 화면(비전체화면·860px 이상): 조작키 패널을 게임 옆으로 두고,
       캔버스를 mame-screen 하늘색 바닥까지 꽉 차게 확대한다. 좁은 화면·전체화면에서는 기존 배치 유지. */
    function isWideNormal() {
      return !!(window.matchMedia && window.matchMedia('(min-width: 860px)').matches) &&
        !document.body.classList.contains('game-zoomed') && !document.fullscreenElement;
    }
    function fitStage() {
      var wide = isWideNormal();
      if (hsRoot) hsRoot.classList.toggle('hs-wide', wide);
      if (!wide) { wrap.style.maxWidth = ''; wrap.classList.remove('hs-ov-tall'); fitOverlayZoom(false); return; }
      var bottomChrome = 36;
      var ms = root.closest ? root.closest('.mame-screen') : null;
      if (!ms) bottomChrome = 8; /* itch.io/Newgrounds 단독판: 캐비닛 크롬 없음 → 아래 여백 8px만 (hs5) */
      if (ms) {
        var scs = getComputedStyle(ms);
        bottomChrome = (parseFloat(scs.paddingBottom) || 0) + (parseFloat(scs.borderBottomWidth) || 0);
        var cab = ms.parentNode && ms.parentNode.classList && ms.parentNode.classList.contains('mame-cab') ? ms.parentNode : (root.closest ? root.closest('.mame-cab') : null);
        if (cab) {
          var ccs = getComputedStyle(cab);
          bottomChrome += (parseFloat(ccs.paddingBottom) || 0) + (parseFloat(ccs.borderBottomWidth) || 0);
        }
        bottomChrome += 14; /* 캐비닛 아래 그림자 + 페이지 여유(스크롤 0 유지) */
      }
      var top = hsRoot ? hsRoot.getBoundingClientRect().top : 0;
      var availH = window.innerHeight - top - bottomChrome;
      var rootW = hsRoot ? hsRoot.clientWidth : wrap.clientWidth;
      var availW = Math.max(240, rootW - 190); /* 사이드 패널 178 + 간격 12 */
      var w = Math.min(availH * (960 / 600), availW);
      if (!(w > 0)) return;
      w = Math.floor(clamp(w, 280, 2400));
      wrap.style.maxWidth = w + 'px';
      fitOverlayZoom(true);
    }
    /* ── 🖥️ PC 와이드 일반 화면: 로비·FINISH 오버레이 내용을 캔버스(960×600) 높이에 맞춰 균등 확대 ──
       캔버스 상자는 인게임과 같은 960×600 비율을 유지해 아래 빈 바닥을 없애고, 안쪽 내용만 zoom으로 키운다.
       zoom은 레이아웃 폭도 함께 줄어들므로, 로비는 로컬 폭 488px 이상을 유지해 960×540 임베드와 같은 배치를 보장한다. */
    function fitOverlayZoom(wide) {
      var mInner = menuEl.firstElementChild;
      var overlayEl = null, inner = null, isMenu = false;
      if (wide && wrap.classList.contains('hs-overlay-mode')) {
        if (menuEl.classList.contains('show') && mInner) { overlayEl = menuEl; inner = mInner; isMenu = true; }
        else if (resultEl.classList.contains('show') && rbody) { overlayEl = resultEl; inner = rbody; }
      }
      if (mInner && mInner !== inner && mInner.style.zoom) mInner.style.zoom = '';
      if (rbody !== inner && rbody.style.zoom) rbody.style.zoom = '';
      if (!inner) { wrap.classList.remove('hs-ov-tall'); return; }
      var scs = getComputedStyle(overlayEl);
      var padX = (parseFloat(scs.paddingLeft) || 0) + (parseFloat(scs.paddingRight) || 0);
      var padY = (parseFloat(scs.paddingTop) || 0) + (parseFloat(scs.paddingBottom) || 0);
      /* 기준 상자: 인게임과 같은 960×600 비율의 캔버스 안쪽 크기 (현재 높이와 무관하게 계산해야 tall 전환 시 진동이 없다) */
      var boxH = wrap.offsetWidth * 600 / 960 - 8;
      var availW = wrap.clientWidth - padX;
      var availH = boxH - padY - 8;
      if (!(availW > 140) || !(availH > 60)) { inner.style.zoom = ''; wrap.classList.remove('hs-ov-tall'); return; }
      inner.style.zoom = '';
      var base = inner.getBoundingClientRect();
      if (!(base.height > 0) || !(base.width > 0)) return;
      /* zoom으로도 기준 상자에 안 들어가는 긴 결과(토너먼트 라운드·최종)는 예전처럼 상자가 내용만큼 늘어나게 둔다 */
      if (base.height > boxH - padY + 1.5 || base.width > availW + 1.5) { wrap.classList.add('hs-ov-tall'); return; }
      wrap.classList.remove('hs-ov-tall');
      var ZMAX = 2.8;
      /* 내용이 캔버스 안에 꽉 차는 가장 큰 zoom을 이분탐색으로 찾는다 (로비는 로컬 폭 488px 이상 유지) */
      function fitsAt(z) {
        inner.style.zoom = z <= 1.001 ? '' : String(Math.round(z * 1000) / 1000);
        var r = inner.getBoundingClientRect();
        return r.height > 0 && r.height <= availH + 0.5 && r.width <= availW + 0.5;
      }
      var lo = 1, hi = ZMAX, i;
      if (isMenu) hi = Math.min(hi, availW / (G.menuTab === 'weapon' ? 560 : 488)); /* 무기고는 카드 안 버튼 글자가 잘리지 않게 로컬 폭 560px 이상 */
      if (!(hi > 1.001)) hi = 1;
      if (fitsAt(hi)) { lo = hi; }
      else {
        for (i = 0; i < 8; i++) {
          var mid = (lo + hi) / 2;
          if (fitsAt(mid)) lo = mid; else hi = mid;
        }
      }
      inner.style.zoom = lo <= 1.001 ? '' : String(Math.round(lo * 1000) / 1000);
    }
    var ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();
    focusGame();
    window.addEventListener('resize', resize, { signal: ac.signal });
    document.addEventListener('fullscreenchange', fitStage, { signal: ac.signal });
    try {
      var mo = new MutationObserver(function () { fitStage(); });
      mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    } catch (e) {}

    /* ── 렌더 ─────────────────────────────────── */
    var _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _ax = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1);
    function updateWorldAnim(dt) {
      var t = G.time, i, f;
      if (G.crowd) {
        var arms = G.crowd.arms, im = G.crowd.arm;
        for (i = 0; i < arms.length; i++) {
          var a = arms[i];
          var ang = Math.sin(t * 6.2 + a.phase) * a.amp + 0.12 * Math.sin(t * 3.0 + a.phase * 2);
          _ax.set(a.ax, 0, a.az);
          _q.setFromAxisAngle(_ax, ang);
          _p.set(a.x, a.y, a.z);
          _m.compose(_p, _q, _one);
          im.setMatrixAt(a.i, _m);
        }
        im.instanceMatrix.needsUpdate = true;
      }
      for (i = 0; i < G.flags.length; i++) {
        f = G.flags[i];
        f.pivot.rotation.y = (f.base || 0) + Math.sin(t * 3.4 + f.phase) * 0.45;
        if (f.kind !== 'side') f.flag.scale.x = 0.82 + 0.18 * Math.sin(t * 5.5 + f.phase * 1.7);
      }
      for (i = 0; i < G.currents.length; i++) {
        var cu = G.currents[i];
        cu.tex.offset.y -= dt * 1.7;
        var pulse = 0.8 + 0.35 * (0.5 + 0.5 * Math.sin(t * 4 + i));
        cu.glowMat.color.copy(cu.colC).multiplyScalar(pulse);
      }
      for (i = 0; i < G.hazards.length; i++) {
        var hz = G.hazards[i];
        hz.mesh.position.y = Math.sin(t * 2.4 + hz.phase) * 0.14;
        hz.mesh.rotation.y += dt * 1.6;
        hz.lightMat.color.setHex(Math.sin(t * 9 + hz.phase) > 0 ? 0xff4d5d : 0x5a1020);
        if (hz.hitT > 0) hz.hitT -= dt;
        hz.mesh.scale.setScalar(1 + (hz.hitT > 0 ? hz.hitT * 0.5 : 0) + Math.sin(t * 5 + hz.phase) * 0.04);
        hz.ring.rotation.z += dt * 2.2;
      }
      for (i = 0; i < G.gates.length; i++) {
        var g = G.gates[i];
        var q = trackAt(G.tr, g.s);
        g.mesh.position.set(q.x + q.rx * g.lat, Math.sin(t * 2 + g.phase) * 0.08, q.z + q.rz * g.lat);
        g.lightMat.color.setHex(Math.sin(t * 10 + g.phase) > 0 ? 0xffd23d : 0xff4d5d);
      }
      for (i = 0; i < G.spots.length; i++) {
        var sp = G.spots[i];
        sp.grp.rotation.y = t * sp.speed + sp.phase;
        sp.grp.rotation.z = Math.sin(t * 0.9 + sp.phase) * 0.4;
      }
    }

    function renderScene(dt) {
      var i, r, pl = G.player, tr = G.tr;
      var camMode = G.status;
      updateWorldAnim(dt);
      for (i = 0; i < G.racers.length; i++) {
        r = G.racers[i];
        var at = trackAt(tr, r.s);
        var bob = r.airborne ? 0 : Math.sin(G.time * 3.2 + r.bobPhase) * 0.06;
        var y = r.jumpY + bob;
        var x = at.x + at.rx * r.lat, z = at.z + at.rz * r.lat;
        r.mesh.position.set(x, y, z);
        var yaw = at.heading + r.steer * 0.18 + (r.spinT > 0 ? r.spinAngle : 0);
        var pitch;
        if (r.airborne) pitch = clamp(-r.vy * 0.045, -0.4, 0.35);
        else pitch = -0.02 * (r.speed / r.stats.top) + Math.abs(r.bank) * 0.04;
        r.mesh.rotation.set(pitch, yaw, -r.bank * 0.42 - (r.spinT > 0 ? 0.22 : 0) + Math.sin(G.time * 2.1 + r.bobPhase) * 0.02);
        var ud = r.mesh.userData;
        for (var f = 0; f < ud.flames.length; f++) {
          var fl = ud.flames[f];
          fl.visible = r.boosting;
          if (r.boosting) {
            fl.scale.set(1, 1 + Math.random() * 0.6, 1);
            fl.material.color.setHex(Math.random() > 0.4 ? 0x7df3ff : 0xffe27a);
          }
        }
        ud.shield.visible = r.shield > 0;
        if (ud.shield.visible) {
          var sp2 = 1 + Math.sin(G.time * 5 + r.idx) * 0.05;
          ud.shield.scale.set(sp2, 0.72 * sp2, 1.22 * sp2);
          ud.shield.material.opacity = 0.16 + 0.08 * Math.sin(G.time * 6);
        }
        if (ud.ice) {
          ud.ice.visible = r.freezeT > 0;
          if (ud.ice.visible) {
            ud.ice.rotation.y += dt * 1.5;
            ud.ice.material.opacity = 0.38 + 0.12 * Math.sin(G.time * 8);
          }
        }
        if (ud.halos) {
          for (var hh = 0; hh < ud.halos.length; hh++) ud.halos[hh].rotation.z += dt * (0.8 + hh * 0.5);
        }
        if (ud.radar) ud.radar.rotation.y += dt * 2.6;
        if (ud.spray) {
          var spTarget = (G.status !== 'menu' && r.speed > 12 && !r.airborne) ? clamp((r.speed - 10) / 30, 0, 1) * (r.boosting ? 1.25 : 1) : 0;
          for (var sm = 0; sm < ud.spray.mats.length; sm++) {
            var smm = ud.spray.mats[sm];
            var to = smm.base * clamp(spTarget, 0, 1.15);
            smm.mat.opacity += (to - smm.mat.opacity) * (1 - Math.exp(-8 * dt));
          }
        }
        r.shadow.position.set(x, 0.085, z);
        var shs = r.airborne ? Math.max(0.55, 1 - r.jumpY * 0.07) : 1;
        var tw = r.mesh.userData.type === 'offshore' ? 2.35 : r.mesh.userData.type === 'hydroplane' ? 2.15 : 1.75;
        r.shadow.scale.set(tw * shs, tw * 0.65 * shs, 1);

        if (G.status === 'menu' || G.status === 'countdown') continue;
        /* 거품 웨이크 */
        r.wakeT -= dt;
        if (r.speed > 12 && !r.airborne && r.wakeT <= 0) {
          r.wakeT = 0.05;
          var bx = x + Math.sin(yaw) * 2.3, bz = z + Math.cos(yaw) * 2.3;
          spawnWake(bx, bz, 1.1 + r.speed * 0.022);
        }
        /* 물보라 */
        r.sprayT -= dt;
        if (r.sprayT <= 0 && r.speed > 24 && !r.airborne) {
          var near = r.isPlayer;
          if (!near) {
            var ddx = x - camera.position.x, ddz = z - camera.position.z;
            near = (ddx * ddx + ddz * ddz) < 75 * 75;
          }
          if (near) {
            r.sprayT = r.boosting ? 0.045 : 0.1;
            var sx2 = x + Math.sin(yaw) * 1.9, sz2 = z + Math.cos(yaw) * 1.9;
            fx.burst(sx2, 0.35, sz2, r.boosting ? 0xbff6ff : 0xdff8ff, r.boosting ? 2 : 1, r.boosting ? 5 : 3.4, { gravity: 11, life: 0.55, min: 0.1, max: 0.28, spreadX: 0.5, spreadZ: 0.5 });
          }
        }
      }

      /* 미사일 · 기뢰 · 빔 */
      for (i = 0; i < G.shots.length; i++) placeShot(G.shots[i]);
      for (i = 0; i < G.mines.length; i++) {
        var mn = G.mines[i];
        placeMine(mn);
        mn.mesh.userData.light.visible = (Math.floor(G.time * 9 + i) % 2 === 0);
        mn.mesh.userData.ring.rotation.z += dt * 2;
      }

      /* 링 · 상자 애니메이션 */
      for (i = 0; i < G.rings.length; i++) {
        var rg = G.rings[i];
        var ready = rg.cds[5] <= 0;
        rg.torus.rotation.z += dt * (ready ? 1.6 : 0.3);
        rg.torus2.rotation.z -= dt * 2.2;
        var ps = (ready ? 1 : 0.86) + Math.sin(G.time * 4 + i) * 0.04;
        rg.torus.scale.setScalar(ps);
        rg.discMat.opacity = ready ? (0.14 + 0.07 * Math.sin(G.time * 5 + i)) : 0.04;
        rg.ringMat.color.setHex(ready ? rg.col : 0x50607a);
        rg.ringMat.opacity = ready ? 1 : 0.2;
        rg.torus2.visible = ready;
      }
      for (i = 0; i < G.boxes.length; i++) {
        var bx2 = G.boxes[i];
        var on = bx2.cd <= 0;
        bx2.mesh.visible = on;
        if (on) {
          bx2.cube.rotation.y += dt * 1.7;
          bx2.cube.rotation.x = Math.sin(G.time * 1.6 + i) * 0.18;
          bx2.mesh.position.y = Math.sin(G.time * 3 + i * 0.8) * 0.16;
          bx2.glow.scale.setScalar(1 + Math.sin(G.time * 5 + i) * 0.08);
        }
      }

      /* 스카이 · 물결 */
      var ud2 = G.world.userData;
      ud2.sky.position.copy(camera.position);
      ud2.stars.position.copy(camera.position);
      ud2.sunDisc.position.copy(camera.position).addScaledVector(ud2.sunDir, 760);
      ud2.waveTex.offset.x += dt * 0.011;
      ud2.waveTex.offset.y += dt * 0.006;

      /* 카메라 */
      if (camMode === 'menu') {
        G.camAngle += dt * 0.42;
        var pc = pl.mesh.position;
        var rad = 9.6, hgt = 3.5 + Math.sin(G.time * 0.5) * 0.4;
        camera.position.set(pc.x + Math.cos(G.camAngle) * rad, pc.y + hgt, pc.z + Math.sin(G.camAngle) * rad);
        camera.lookAt(pc.x, pc.y + 1.05, pc.z);
        camera.fov += (52 - camera.fov) * (1 - Math.exp(-4 * dt));
        camera.updateProjectionMatrix();
        G.look.set(pc.x, pc.y + 1.05, pc.z);
      } else {
        var pat = trackAt(tr, pl.s);
        var px = pat.x + pat.rx * pl.lat, pz = pat.z + pat.rz * pl.lat;
        var py = pl.jumpY;
        var back = 10.2 + (pl.boosting ? 1.5 : 0);
        var ch = 4.2 + pl.speed * 0.012;
        var tx = px - pat.tx * back, tz = pz - pat.tz * back, ty = py + ch;
        if (G.camSnap) {
          camera.position.set(tx, ty, tz);
          G.look.set(px + pat.tx * 7.5, py + 1.0, pz + pat.tz * 7.5);
          G.camSnap = false;
        } else {
          var k1 = 1 - Math.exp(-30 * dt);
          camera.position.x += (tx - camera.position.x) * k1;
          camera.position.y += (ty - camera.position.y) * k1;
          camera.position.z += (tz - camera.position.z) * k1;
          var k2 = 1 - Math.exp(-30 * dt);
          G.look.x += (px + pat.tx * 7.5 - G.look.x) * k2;
          G.look.y += (py + 1.0 - G.look.y) * k2;
          G.look.z += (pz + pat.tz * 7.5 - G.look.z) * k2;
        }
        if (camera.position.y < 1.4) camera.position.y = 1.4;
        camera.lookAt(G.look);
        var fovT = 64 + (pl.boosting ? 8 : 0) + clamp((pl.speed - 30) * 0.16, 0, 5);
        camera.fov += (fovT - camera.fov) * (1 - Math.exp(-4 * dt));
        camera.updateProjectionMatrix();
      }
      renderer.render(scene, camera);
    }

    function updateHud() {
      var pl = G.player;
      if (!pl) return;
      rankEl.textContent = pl.rank + '/' + G.racers.length;
      lapEl.textContent = Math.min(LAPS, Math.max(1, pl.crossings)) + '/' + LAPS;
      speedEl.textContent = String(Math.round(pl.speed * 3.6));
      var hearts = '';
      var hn = Math.max(1, Math.ceil(pl.hp));
      for (var i = 0; i < pl.maxHp; i++) hearts += i < hn ? '♥' : '♡';
      hpEl.textContent = hearts + (pl.shield > 0 ? ' 🛡' : '') + (pl.freezeT > 0 ? ' ❄️' : '');
      var w = WMAP[pl.weapon] || WMAP.missile;
      var ws = wStat(w.id, pl.weaponLv || 1);
      var cdLeft = Math.max(0, pl.fireCd);
      ammoEl.textContent = w.icon + (cdLeft > 0 ? ' ' + cdLeft.toFixed(1) + 's' : ' ✓');
      if (cdfill) cdfill.style.width = clamp((1 - cdLeft / Math.max(0.05, ws.cd)) * 100, 0, 100) + '%';
      boostFill.style.width = clamp(pl.boost, 0, 100) + '%';
      syncCoinHud();
      updateCupPill();
    }

    /* ── 진행 ─────────────────────────────────── */
    function stepLogic(dt) {
      G.time += dt;
      var i;
      /* 무빙 게이트 위치 갱신 (시뮬레이션·렌더 공용) */
      for (i = 0; i < G.gates.length; i++) {
        var gt = G.gates[i];
        if (!gt.pinned) gt.lat = Math.sin(G.time * gt.speed + gt.phase) * gt.amp;
      }
      if (G.status === 'menu') {
        updateFx(dt); updateWaves(dt);
        return;
      }
      if (G.status === 'countdown') {
        G.countT -= dt;
        var c = Math.ceil(G.countT);
        if (c !== G.lastCount && c >= 1) {
          G.lastCount = c;
          banner(String(c), 'count', 0.95);
          SND.play('tick');
        }
        if (G.countT <= 0) {
          G.status = 'racing';
          G.raceTime = 0;
          banner('GO!', 'go', 1.0);
          SND.play('start');
        }
        updateFx(dt); updateWaves(dt);
        return;
      }
      if (G.status === 'racing') G.raceTime += dt;
      for (i = 0; i < G.racers.length; i++) updateRacer(G.racers[i], dt);
      collideRacers(dt);
      updateShots(dt);
      updateMines(dt);
      updateBeams(dt);
      updateWaves(dt);
      for (i = 0; i < G.rings.length; i++) {
        var rgc = G.rings[i].cds;
        for (var qi = 0; qi < rgc.length; qi++) if (rgc[qi] > 0) rgc[qi] = Math.max(0, rgc[qi] - dt);
        G.rings[i].cd = rgc[5];
      }
      for (i = 0; i < G.boxes.length; i++) if (G.boxes[i].cd > 0) G.boxes[i].cd = Math.max(0, G.boxes[i].cd - dt);
      G.rankT -= dt;
      if (G.rankT <= 0) { G.rankT = 0.2; computeRanks(); }
      updateFx(dt);
      if (G.status === 'finished') {
        G.resultT += dt;
        if (!G.resultShown && G.resultT > 0.85) showResult();
      }
    }

    /* ── 시작 ─────────────────────────────────── */
    setTrack(G.selTrack);
    buildRacers();
    resetRacersForRace();
    showMenu();

    var destroyed = false, rafId = 0, lastTs = 0;
    function frame(ts) {
      if (destroyed) return;
      var dt = Math.min(0.05, (ts - lastTs) / 1000 || 0);
      lastTs = ts;
      if (!G.frozen) stepLogic(dt);
      renderScene(dt);
      updateHud();
      drawMinimap();
      updateBanner();
      var pl = G.player;
      var bgmOn = G.status === 'countdown' || G.status === 'racing' || (G.status === 'finished' && G.resultT < 0.8) || G.status === 'menu';
      HSAudio.update(bgmOn, pl.boosting ? 1 : clamp((pl.speed - pl.stats.top * 0.8) / 20, 0, 0.6));
      HSAudio.setEngine(G.status === 'racing', clamp(pl.speed / pl.stats.top, 0, 1.35), pl.boosting ? 1 : 0);
      rafId = window.requestAnimationFrame(frame);
    }
    rafId = window.requestAnimationFrame(function (ts) { lastTs = ts; frame(ts); });

    /* ── 테스트 · 진단 훅 ───────────────────────── */
    window.__HS__ = {
      state: function () {
        var pl = G.player;
        return {
          status: G.status, mode: G.mode, menuTab: G.menuTab, track: G.selTrack, craft: G.selCraft, coins: G.save.coins,
          raceCoins: G.raceCoins || 0, totalCoins: totalCoins(), cupSel: G.cupSel, cupId: G.cup.cupId, cupTotal: (G.cup.tracks || []).length, cupTracks: (G.cup.tracks || []).slice(),
          cupsByCup: JSON.parse(JSON.stringify(G.save.cups.byCup || {})),
          unlocked: G.save.unlocked.slice(), best: G.save.best, overallBest: overallBest, hits: G.hits,
          upg: (function () { var o = {}; CRAFT_ORDER.forEach(function (id) { o[id] = skiLv(id); }); return o; })(),
          skiLv: skiLv(pl.craftId), weapon: pl.weapon, weaponLv: pl.weaponLv,
          weapons: JSON.parse(JSON.stringify(G.save.weapons)), savedWeapon: G.save.weapon, cups: JSON.parse(JSON.stringify(G.save.cups)),
          cup: { active: G.cup.active, cupId: G.cup.cupId, round: G.cup.round, total: (G.cup.tracks || []).length, points: G.cup.points.slice(), rounds: G.cup.rounds.map(function (r) { return { track: r.track, rank: r.rank, points: r.points, time: +r.time.toFixed(2) }; }), finished: G.cup.finished },
          lap: Math.min(LAPS, Math.max(1, pl.crossings)), crossings: pl.crossings, rank: pl.rank,
          speed: +pl.speed.toFixed(1), kmh: Math.round(pl.speed * 3.6), hp: pl.hp, maxHp: pl.maxHp, shield: pl.shield,
          boost: +pl.boost.toFixed(1), boosting: pl.boosting, spinT: +pl.spinT.toFixed(2), slowT: +pl.slowT.toFixed(2), slowF: pl.slowF,
          freezeT: +pl.freezeT.toFixed(2), fireCd: +pl.fireCd.toFixed(2), curT: +pl.curT.toFixed(2), overT: +pl.overT.toFixed(2),
          jumpY: +pl.jumpY.toFixed(2), airborne: pl.airborne, lat: +pl.lat.toFixed(2), s: +pl.s.toFixed(2),
          ppos: (function () { var q = trackXZ(G.tr, pl.s, pl.lat); return [+q.x.toFixed(2), +q.z.toFixed(2), +q.p.tx.toFixed(3), +q.p.tz.toFixed(3)]; })(),
          camBack: +(function () { var q = trackXZ(G.tr, pl.s, pl.lat); return ((camera.position.x - q.x) * q.p.tx + (camera.position.z - q.z) * q.p.tz); })().toFixed(2),
          raceTime: +G.raceTime.toFixed(2), countT: +G.countT.toFixed(2), time: +G.time.toFixed(2),
          menuShown: menuEl.classList.contains('show'), resultShown: resultEl.classList.contains('show'),
          overlayMode: wrap.classList.contains('hs-overlay-mode'),
          result: G.result || null,
          racers: G.racers.map(function (r) {
            return {
              label: r.label, craft: r.craftId, lv: r.lv, isPlayer: r.isPlayer, s: +r.s.toFixed(1), lat: +r.lat.toFixed(1),
              lap: Math.min(LAPS, Math.max(1, r.crossings)), crossings: r.crossings, speed: +r.speed.toFixed(1), hp: r.hp, maxHp: r.maxHp,
              shield: r.shield, spinT: +r.spinT.toFixed(2), slowT: +r.slowT.toFixed(2), slowF: r.slowF, freezeT: +r.freezeT.toFixed(2), fireCd: +r.fireCd.toFixed(2),
              finished: r.finished, rank: r.rank, total: +r.total.toFixed(1), weapon: r.weapon, weaponLv: r.weaponLv, boosting: r.boosting
            };
          }),
          shotList: G.shots.map(function (m) { return { kind: m.kind, owner: m.owner.label, s: +m.s.toFixed(1), lat: +m.lat.toFixed(1), speed: +m.speed.toFixed(1), dmg: m.dmg, life: +m.life.toFixed(2), target: m.target ? m.target.label : null }; }),
          mineList: G.mines.map(function (m) { return { s: +m.s.toFixed(1), lat: +m.lat.toFixed(1), owner: m.owner.label, arm: +m.arm.toFixed(2), life: +m.life.toFixed(1) }; }),
          beamList: G.beams.map(function (b) { return { age: +b.age.toFixed(2), life: b.life }; }),
          waveList: G.waves.map(function (w) { return { age: +w.age.toFixed(2), life: w.life, r1: w.r1, vertical: w.vertical }; }),
          rings: G.rings.map(function (r) { return { s: +r.s.toFixed(1), lat: r.lat, cd: +r.cd.toFixed(1) }; }),
          boxes: G.boxes.length, boxesOn: G.boxes.filter(function (b) { return b.cd <= 0; }).length, ramps: G.ramps.length,
          currents: G.currents.map(function (c) { return { s: +c.s.toFixed(1), lat: c.lat, halfLen: c.halfLen, halfW: c.halfW }; }),
          hazards: G.hazards.map(function (h) { return { s: +h.s.toFixed(1), lat: h.lat }; }),
          gates: G.gates.map(function (g) { return { s: +g.s.toFixed(1), lat: +g.lat.toFixed(2), halfW: +g.halfW.toFixed(2), amp: +g.amp.toFixed(2), speed: g.speed, phase: g.phase, pinned: !!g.pinned }; }),
          flagsN: G.flags.length, crowd: G.crowd ? { n: G.crowd.n, arms: G.crowd.arms.length } : null, spots: G.spots.length,
          audio: HSAudio.state(), dgsound: (window.DGSound && window.DGSound.getSettings) ? window.DGSound.getSettings() : null,
          stats: { pFire: G.stats.pFire, aiFire: G.stats.aiFire, pMine: G.stats.pMine, pRings: G.stats.pRings, pBoxes: G.stats.pBoxes, pJumps: G.stats.pJumps, pCur: G.stats.pCur, pHaz: G.stats.pHaz, pGate: G.stats.pGate, pWeapons: G.stats.pWeapons },
          fps: G.fps || 0
        };
      },
      start: function (trackId, craftId, skipCountdown) {
        G.mode = 'single';
        G.cup = { active: false, cupId: G.cupSel, tracks: cupById(G.cupSel).tracks.slice(), round: 0, points: [0, 0, 0, 0, 0, 0], rounds: [], finished: false };
        if (trackId && TRACKS.some(function (t) { return t.id === trackId; })) {
          if (G.selTrack !== trackId) setTrack(trackId);
        }
        if (craftId && CRAFTS[craftId] && G.save.unlocked.indexOf(craftId) >= 0 && G.selCraft !== craftId) setCraft(craftId);
        beginRace();
        if (skipCountdown) {
          G.countT = 0.001;
          stepLogic(0.01);
        }
        return true;
      },
      startCup: function (skipCountdown, cupId) {
        if (cupId && cupById(cupId).id === cupId) G.cupSel = cupId;
        beginTournament(G.cupSel);
        if (skipCountdown) { G.countT = 0.001; stepLogic(0.01); }
        return true;
      },
      selectCup: function (id) { G.cupSel = cupById(id).id; if (G.status === 'menu') renderMenu(); return G.cupSel; },
      nextRound: function (skipCountdown) {
        if (!nextCupRound()) return false;
        if (skipCountdown) { G.countT = 0.001; stepLogic(0.01); }
        return true;
      },
      menu: showMenu,
      tab: function (t) { G.menuTab = t; renderMenu(); return true; },
      menuAction: menuAct,
      skipCountdown: function () { if (G.status === 'countdown') { G.countT = 0.001; stepLogic(0.01); } },
      setKeys: function (o) { if (o) for (var k in o) if (k in G.keys) G.keys[k] = !!o[k]; },
      fire: function () { return fireWeapon(G.player); },
      simulate: function (sec) {
        var n = Math.max(1, Math.min(30000, Math.round((Number(sec) || 0) * 30)));
        for (var i = 0; i < n; i++) stepLogic(1 / 30);
        computeRanks();
        updateHud();
        G.camSnap = true;
        return G.status;
      },
      snap: function () { G.camSnap = true; },
      giveCoins: function (n) { G.save.coins = Math.max(0, G.save.coins + Math.round(Number(n) || 0)); persist(); if (G.status === 'menu') renderMenu(); return G.save.coins; },
      unlockAll: function () {
        CRAFT_ORDER.forEach(function (id) { if (G.save.unlocked.indexOf(id) < 0) G.save.unlocked.push(id); });
        WEAPONS.forEach(function (w) { if (!G.save.weapons[w.id]) G.save.weapons[w.id] = { owned: true, lv: 1 }; });
        persist(); if (G.status === 'menu') renderMenu(); return G.save.unlocked.slice();
      },
      resetSave: function () {
        G.save = defaultSave(); overallBest = 0;
        G.selCraft = 'kestrel'; G.mode = 'single';
        G.cup = { active: false, cupId: G.cupSel, tracks: cupById(G.cupSel).tracks.slice(), round: 0, points: [0, 0, 0, 0, 0, 0], rounds: [], finished: false };
        if (G.player) { G.player.craftId = 'kestrel'; G.player.craft = CRAFTS.kestrel; rebuildPlayerMesh(); }
        persist(); try { Arcade.storage.set(BEST_KEY, 0); } catch (e) {}
        if (G.status === 'menu') renderMenu();
        return true;
      },
      trackInfo: function () {
        return {
          id: G.selTrack, L: +G.tr.L.toFixed(1), halfW: G.tr.halfW, minSelf: +G.tr.minSelf.toFixed(1),
          rings: G.rings.length, boxRows: G.boxes.length / 3, boxes: G.boxes.length, ramps: G.ramps.length,
          currents: G.currents.length, hazards: G.hazards.length, gates: G.gates.length, flags: G.flags.length,
          crowd: G.crowd ? G.crowd.n : 0,
          minX: G.tr.minX, maxX: G.tr.maxX, minZ: G.tr.minZ, maxZ: G.tr.maxZ,
          rampPos: G.ramps.map(function (r) { return { s: +r.s.toFixed(1), lat: r.lat }; }),
          currentPos: G.currents.map(function (c) { return { s: +c.s.toFixed(1), lat: c.lat, halfLen: c.halfLen, halfW: c.halfW }; }),
          hazardPos: G.hazards.map(function (h) { return { s: +h.s.toFixed(1), lat: h.lat }; }),
          gatePos: G.gates.map(function (g) { return { s: +g.s.toFixed(1), halfW: +g.halfW.toFixed(2), amp: +g.amp.toFixed(2), speed: g.speed, phase: g.phase }; })
        };
      },
      info: function () {
        return {
          calls: renderer.info.render.calls, tris: renderer.info.render.triangles,
          cam: camera.position.toArray().map(function (v) { return +v.toFixed(2); }),
          fov: +camera.fov.toFixed(1), aspect: +camera.aspect.toFixed(2),
          canvasW: canvas.width, canvasH: canvas.height, cssW: canvas.clientWidth, cssH: canvas.clientHeight,
          wrapW: wrap.clientWidth, wrapH: wrap.clientHeight,
          lost: renderer.getContext() ? renderer.getContext().isContextLost() : null
        };
      },
      debug: {
        freeze: function (v) { G.frozen = !!v; return G.frozen; },
        giveItem: function () { return giveItem(G.player); },
        hit: function (i, kind) { return applyHit(G.racers[i | 0], G.player, { dmg: 1, spin: 1.3, color: 0xc8f4ff, label: kind || '💥 피격!' }); },
        setPlayer: function (o) { if (o && G.player) { var p = G.player; if (o.s !== undefined) p.s = o.s; if (o.lat !== undefined) p.lat = o.lat; if (o.speed !== undefined) p.speed = o.speed; if (o.crossings !== undefined) p.crossings = o.crossings; if (o.boost !== undefined) p.boost = o.boost; if (o.hp !== undefined) p.hp = o.hp; if (o.shield !== undefined) p.shield = o.shield; if (o.spinT !== undefined) p.spinT = o.spinT; if (o.slowT !== undefined) p.slowT = o.slowT; if (o.freezeT !== undefined) p.freezeT = o.freezeT; if (o.fireCd !== undefined) p.fireCd = o.fireCd; if (o.curT !== undefined) p.curT = o.curT; if (o.jumpY !== undefined) p.jumpY = o.jumpY; } return true; },
        setRacer: function (i, o) {
          var r = G.racers[i | 0]; if (!r || !o) return false;
          if (o.s !== undefined) r.s = o.s; if (o.lat !== undefined) r.lat = o.lat; if (o.speed !== undefined) r.speed = o.speed;
          if (o.crossings !== undefined) r.crossings = o.crossings; if (o.hp !== undefined) r.hp = o.hp; if (o.maxHp !== undefined) r.maxHp = o.maxHp;
          if (o.shield !== undefined) r.shield = o.shield; if (o.spinT !== undefined) r.spinT = o.spinT; if (o.slowT !== undefined) r.slowT = o.slowT;
          if (o.freezeT !== undefined) r.freezeT = o.freezeT; if (o.fireCd !== undefined) r.fireCd = o.fireCd; if (o.hazCd !== undefined) r.hazCd = o.hazCd;
          if (o.gateCd !== undefined) r.gateCd = o.gateCd; if (o.finished !== undefined) r.finished = o.finished; if (o.boostT !== undefined) r.ai.boostT = o.boostT;
          if (o.boost !== undefined) r.boost = o.boost; if (o.jumpY !== undefined) r.jumpY = o.jumpY;
          r.total = r.crossings * G.tr.L + r.s; return true;
        },
        clearHazards: function () {
          for (var i = G.shots.length - 1; i >= 0; i--) { entRoot.remove(G.shots[i].mesh); G.shots.splice(i, 1); }
          for (var j = G.mines.length - 1; j >= 0; j--) { entRoot.remove(G.mines[j].mesh); G.mines.splice(j, 1); }
          for (var b = G.beams.length - 1; b >= 0; b--) { entRoot.remove(G.beams[b].mesh); G.beams.splice(b, 1); }
          return true;
        },
        resetCd: function () {
          G.racers.forEach(function (r) { r.fireCd = 0; r.hazCd = 0; r.gateCd = 0; if (!r.isPlayer) { r.ai.actT = 999; r.ai.boostT = 0; r.ai.boost = false; } });
          return true;
        },
        resetStatus: function () {
          G.racers.forEach(function (r) { r.spinT = 0; r.spinAngle = 0; r.slowT = 0; r.slowF = 1; r.freezeT = 0; r.curT = 0; r.overT = 0; r.inCur = false; r.boosting = false; });
          return true;
        },
        setRingCd: function (i, cd) { var rg = G.rings[i | 0]; if (rg) { for (var q = 0; q < rg.cds.length; q++) rg.cds[q] = cd; rg.cd = cd; } return true; },
        setBoxCd: function (i, cd) { if (G.boxes[i | 0]) G.boxes[i | 0].cd = cd; return true; },
        forceLap: function (n) { G.player.crossings = n | 0; G.player.total = G.player.crossings * G.tr.L + G.player.s; return true; },
        pinGate: function (i, lat) {
          var g = G.gates[i | 0]; if (!g) return false;
          if (lat === null || lat === undefined) { g.pinned = false; return true; }
          g.pinned = true; g.lat = Number(lat); return true;
        },
        setSki: function (craftId, lv) {
          if (!CRAFTS[craftId]) return false;
          G.save.upg[craftId] = clamp(Math.round(Number(lv) || 1), 1, SKI_MAX);
          persist();
          if (G.player && G.player.craftId === craftId) {
            rebuildPlayerMesh();
            G.player.stats = craftStats(CRAFTS[craftId], skiLv(craftId));
            G.player.maxHp = G.player.stats.hp; G.player.hp = G.player.maxHp;
          }
          if (G.status === 'menu') renderMenu();
          return true;
        },
        setWeapon: function (id, lv, equip) {
          if (!WMAP[id]) return false;
          G.save.weapons[id] = { owned: true, lv: clamp(Math.round(Number(lv) || 1), 1, W_MAX) };
          if (equip !== false) G.save.weapon = id;
          persist(); syncPlayerWeapon();
          if (G.status === 'menu') renderMenu();
          return true;
        },
        setCoins: function (n) { G.save.coins = Math.max(0, Math.round(Number(n) || 0)); persist(); if (G.status === 'menu') renderMenu(); return G.save.coins; },
        setTime: function (t) { G.time = Number(t) || 0; return G.time; }
      }
    };

    return {
      destroy: function () {
        destroyed = true;
        if (rafId) window.cancelAnimationFrame(rafId);
        try { ro.disconnect(); } catch (e) {}
        try { ac.abort(); } catch (e) {}
        HSAudio.destroy();
        if (window.__HS__) { try { delete window.__HS__; } catch (e2) { window.__HS__ = undefined; } }
        try { renderer.dispose(); } catch (e3) {}
      }
    };
  }
})();
