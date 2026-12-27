/* 동구 아케이드 — 캐년 호크 (Canyon Hawk) : 횡스크롤 스텔스 헬기 슈팅 (2026-12-26)
   오리지널 타이틀·저작권 0% · 3바이옴 × 15스테이지 × 15보스 × 난이도 3단계 · 자동 저장
   (function(){ ... })() 로 감싸 전역 오염 없음. */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;

  function sfx(name) { try { if (window.DGSound && window.DGSound.play) window.DGSound.play(name); } catch (e) {} }

  var W = 1280;                       // 논리 화면 폭 (높이는 화면 비율에 따라 VIEW.H)
  var TAU = Math.PI * 2;
  var SAVE_KEY = 'canyonhawk_save_v1';
  var BEST_KEY = 'canyonhawk_best';
  var TW = 1600;                      // 패럴랙스 타일 폭

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smoothstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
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
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }

  /* ═══════════════════════════════════════════════════════════════
     난이도 3단계
     ═══════════════════════════════════════════════════════════════ */
  var DIFFS = {
    easy:   { key: 'easy',   name: '초급', icon: '🌱', col: '#43d67a', hpMul: 0.70, dmgMul: 0.65, atkInt: 1.45, bulletSpd: 0.82, homingSpd: 0.74, dropMul: 1.55, scoreMul: 1.00, desc: '적 HP 70% · 공격 느림 · 보급 넉넉 · 점수 ×1.0' },
    normal: { key: 'normal', name: '중급', icon: '⚔️', col: '#ffc83d', hpMul: 1.00, dmgMul: 1.00, atkInt: 1.00, bulletSpd: 1.00, homingSpd: 1.00, dropMul: 1.00, scoreMul: 1.25, desc: '적 HP 100% · 기본 밸런스 · 점수 ×1.25' },
    hard:   { key: 'hard',   name: '고급', icon: '🔥', col: '#ff5a5a', hpMul: 1.45, dmgMul: 1.35, atkInt: 0.72, bulletSpd: 1.18, homingSpd: 1.24, dropMul: 0.64, scoreMul: 1.60, desc: '적 HP 145% · 빠른 탄속·공격 · 보급 적음 · 점수 ×1.6' }
  };
  var DIFF_ORDER = ['easy', 'normal', 'hard'];

  /* ═══════════════════════════════════════════════════════════════
     바이옴 × 시간대 팔레트 (15판 모두 다른 하늘·안개·지형 색)
     ═══════════════════════════════════════════════════════════════ */
  var PALETTES = {
    /* ── 레드 캐년 ── */
    'canyon:dawn': {
      skyTop: '#22386e', skyMid: '#e88a6a', skyBot: '#ffe0a8', sun: '#fff6d0', sunGlow: 'rgba(255,214,150,0.75)', sunX: 0.78, sunY: 0.24, sunR: 44,
      cloud: 'rgba(255,236,214,0.9)', cloudShade: 'rgba(205,120,110,0.5)', haze: 'rgba(255,190,140,0.62)',
      farTop: '#b8604e', farBot: '#e8a06e', farHi: '#ffd0a0',
      midTop: '#9c4230', midBot: '#c66a48', midHi: '#f09a6a',
      nearTop: '#7a2c22', nearBot: '#993a2a', nearHi: '#d06a48',
      groundTop: '#c2683f', groundMid: '#94422a', groundLow: '#5c241b', groundLine: '#f0a06a',
      riverA: '#2fb6c8', riverB: '#0f6f96', riverHi: '#c8fbff', riverKind: 'water',
      weather: 'none', stars: 0.15, aurora: false
    },
    'canyon:noon': {
      skyTop: '#2a78d4', skyMid: '#8fd2ff', skyBot: '#e6f7ff', sun: '#ffffff', sunGlow: 'rgba(255,246,200,0.7)', sunX: 0.72, sunY: 0.16, sunR: 38,
      cloud: 'rgba(255,255,255,0.95)', cloudShade: 'rgba(150,190,230,0.55)', haze: 'rgba(255,226,190,0.5)',
      farTop: '#d4885a', farBot: '#f2b888', farHi: '#ffe2b8',
      midTop: '#c0623a', midBot: '#e08a58', midHi: '#ffc08a',
      nearTop: '#9a3f28', nearBot: '#b85232', nearHi: '#ea8a5a',
      groundTop: '#d47a48', groundMid: '#a24c2c', groundLow: '#6a2a1c', groundLine: '#ffc488',
      riverA: '#2fd2e8', riverB: '#0f8fb8', riverHi: '#e0ffff', riverKind: 'water',
      weather: 'none', stars: 0, aurora: false
    },
    'canyon:sunset': {
      skyTop: '#4a2668', skyMid: '#ff7a5c', skyBot: '#ffd46a', sun: '#ffd27a', sunGlow: 'rgba(255,150,70,0.85)', sunX: 0.74, sunY: 0.34, sunR: 58,
      cloud: 'rgba(255,190,150,0.9)', cloudShade: 'rgba(140,60,90,0.55)', haze: 'rgba(255,150,100,0.66)',
      farTop: '#8a3a5e', farBot: '#d8705a', farHi: '#ffb07a',
      midTop: '#7a2c3e', midBot: '#b04a42', midHi: '#f08a5a',
      nearTop: '#5c1e2f', nearBot: '#7c2a34', nearHi: '#c85a48',
      groundTop: '#a04834', groundMid: '#76302a', groundLow: '#451822', groundLine: '#ff9a6a',
      riverA: '#ff9a5c', riverB: '#8a3c58', riverHi: '#ffe0a0', riverKind: 'water',
      weather: 'none', stars: 0.1, aurora: false
    },
    'canyon:dusk': {
      skyTop: '#141a46', skyMid: '#5c3278', skyBot: '#ff8a62', sun: '#ffb070', sunGlow: 'rgba(255,130,90,0.65)', sunX: 0.76, sunY: 0.42, sunR: 40,
      cloud: 'rgba(220,150,180,0.75)', cloudShade: 'rgba(70,40,100,0.6)', haze: 'rgba(255,130,110,0.5)',
      farTop: '#3c2a5a', farBot: '#7a3a5c', farHi: '#c86a78',
      midTop: '#40284a', midBot: '#6a3248', midHi: '#a85a62',
      nearTop: '#2c1a38', nearBot: '#44243c', nearHi: '#7a3c50',
      groundTop: '#6c2c3c', groundMid: '#4a2034', groundLow: '#2a1226', groundLine: '#b85a66',
      riverA: '#3a6a9a', riverB: '#1a3466', riverHi: '#9ad0ff', riverKind: 'water',
      weather: 'none', stars: 0.75, aurora: false
    },
    'canyon:storm': {
      skyTop: '#8a5a2e', skyMid: '#d99a52', skyBot: '#ffe2a8', sun: '#fff0c0', sunGlow: 'rgba(255,200,120,0.5)', sunX: 0.66, sunY: 0.26, sunR: 36,
      cloud: 'rgba(255,214,160,0.6)', cloudShade: 'rgba(160,90,40,0.5)', haze: 'rgba(240,170,90,0.7)',
      farTop: '#b47a4a', farBot: '#e0a868', farHi: '#ffd29a',
      midTop: '#a05e36', midBot: '#c6844a', midHi: '#f0b070',
      nearTop: '#7a4426', nearBot: '#96562e', nearHi: '#cf8a50',
      groundTop: '#c8864a', groundMid: '#945a30', groundLow: '#5e361e', groundLine: '#ffcc8a',
      riverA: '#4a9a9a', riverB: '#1f5f6a', riverHi: '#c0f0e8', riverKind: 'water',
      weather: 'dust', stars: 0, aurora: false
    },
    /* ── 알파인 피오르드 ── */
    'alpine:morning': {
      skyTop: '#2a6cc8', skyMid: '#8fd0ff', skyBot: '#eefaff', sun: '#ffffff', sunGlow: 'rgba(255,250,220,0.7)', sunX: 0.76, sunY: 0.18, sunR: 40,
      cloud: 'rgba(255,255,255,0.95)', cloudShade: 'rgba(160,200,235,0.55)', haze: 'rgba(210,236,255,0.66)',
      farTop: '#9ab4d4', farBot: '#d8e8f6', farHi: '#ffffff', farSnow: '#ffffff',
      midTop: '#5c7a9e', midBot: '#8fa8c4', midHi: '#dceaf8',
      nearTop: '#2a4a52', nearBot: '#1f3e3c', nearHi: '#5a9a7a',
      groundTop: '#f2f9ff', groundMid: '#c6dcf0', groundLow: '#8aa8c8', groundLine: '#ffffff',
      riverA: '#3fe0c0', riverB: '#178f9a', riverHi: '#e0fff8', riverKind: 'water',
      weather: 'none', stars: 0, aurora: false
    },
    'alpine:noon': {
      skyTop: '#1e70e0', skyMid: '#7cc8ff', skyBot: '#e0f6ff', sun: '#ffffff', sunGlow: 'rgba(255,255,230,0.75)', sunX: 0.68, sunY: 0.14, sunR: 42,
      cloud: 'rgba(255,255,255,1)', cloudShade: 'rgba(150,195,240,0.6)', haze: 'rgba(214,240,255,0.6)',
      farTop: '#86a6cc', farBot: '#cfe2f4', farHi: '#ffffff', farSnow: '#ffffff',
      midTop: '#4a6c94', midBot: '#7e9cbe', midHi: '#d4e6f8',
      nearTop: '#1c4a46', nearBot: '#14382e', nearHi: '#3f8a6a',
      groundTop: '#ffffff', groundMid: '#d2e6f8', groundLow: '#94b2d0', groundLine: '#ffffff',
      riverA: '#25e0d0', riverB: '#0f8fb0', riverHi: '#e8ffff', riverKind: 'water',
      weather: 'none', stars: 0, aurora: false
    },
    'alpine:sunset': {
      skyTop: '#4a2f78', skyMid: '#ff8f72', skyBot: '#ffe2a8', sun: '#ffd890', sunGlow: 'rgba(255,160,90,0.85)', sunX: 0.74, sunY: 0.32, sunR: 54,
      cloud: 'rgba(255,200,170,0.9)', cloudShade: 'rgba(140,70,110,0.55)', haze: 'rgba(255,170,130,0.62)',
      farTop: '#9a6a9a', farBot: '#e09a9a', farHi: '#ffe0c0', farSnow: '#fff0e0',
      midTop: '#6a4a7c', midBot: '#9a5a70', midHi: '#e89a8a',
      nearTop: '#3a2c4c', nearBot: '#2c2038', nearHi: '#8a5a6a',
      groundTop: '#ffe8e0', groundMid: '#d8b0c0', groundLow: '#94789c', groundLine: '#fff4ea',
      riverA: '#ffb07a', riverB: '#8a4470', riverHi: '#ffe8b8', riverKind: 'water',
      weather: 'none', stars: 0.15, aurora: false
    },
    'alpine:aurora': {
      skyTop: '#060e30', skyMid: '#142a58', skyBot: '#2a6a80', sun: '#dff0ff', sunGlow: 'rgba(140,200,255,0.45)', sunX: 0.80, sunY: 0.16, sunR: 30,
      cloud: 'rgba(120,170,210,0.4)', cloudShade: 'rgba(30,50,90,0.5)', haze: 'rgba(90,200,180,0.45)',
      farTop: '#253c68', farBot: '#3f6a8c', farHi: '#8ad0e0', farSnow: '#c8f0ff',
      midTop: '#1c3050', midBot: '#2a4a62', midHi: '#4a9a9a',
      nearTop: '#0e2236', nearBot: '#0a1a28', nearHi: '#2a7a6a',
      groundTop: '#cfeaff', groundMid: '#8ab2d4', groundLow: '#445f8c', groundLine: '#e8fbff',
      riverA: '#40ffd0', riverB: '#1a8fa0', riverHi: '#c8fff0', riverKind: 'water',
      weather: 'none', stars: 1, aurora: true
    },
    'alpine:blizzard': {
      skyTop: '#5c7a9c', skyMid: '#a8c4dc', skyBot: '#e6f2fb', sun: '#ffffff', sunGlow: 'rgba(230,244,255,0.5)', sunX: 0.7, sunY: 0.2, sunR: 30,
      cloud: 'rgba(235,244,252,0.75)', cloudShade: 'rgba(140,165,195,0.5)', haze: 'rgba(226,240,252,0.8)',
      farTop: '#8fa6c0', farBot: '#c8daea', farHi: '#f4fbff', farSnow: '#ffffff',
      midTop: '#6884a2', midBot: '#98b2c8', midHi: '#e0eefa',
      nearTop: '#3a5568', nearBot: '#2c4454', nearHi: '#7a9cac',
      groundTop: '#ffffff', groundMid: '#d4e6f4', groundLow: '#9cb6cc', groundLine: '#ffffff',
      riverA: '#7ae0e0', riverB: '#4a94ac', riverHi: '#e8ffff', riverKind: 'water',
      weather: 'snow', stars: 0, aurora: false
    },
    /* ── 볼케이노 해협 ── */
    'volcano:ash': {
      skyTop: '#32323c', skyMid: '#7a6a66', skyBot: '#d4a88a', sun: '#ffd2a0', sunGlow: 'rgba(255,140,70,0.45)', sunX: 0.7, sunY: 0.3, sunR: 36,
      cloud: 'rgba(150,140,140,0.55)', cloudShade: 'rgba(60,54,58,0.55)', haze: 'rgba(190,150,130,0.62)',
      farTop: '#4a4248', farBot: '#7a6660', farHi: '#c8946a',
      midTop: '#2e2a30', midBot: '#4a4044', midHi: '#a05a3a',
      nearTop: '#1a181e', nearBot: '#262228', nearHi: '#8a3a22',
      groundTop: '#3a343a', groundMid: '#282228', groundLow: '#16131a', groundLine: '#ff8a4a',
      riverA: '#ff9a3a', riverB: '#c83a14', riverHi: '#fff0a0', riverKind: 'lava',
      weather: 'ash', stars: 0.1, aurora: false
    },
    'volcano:sunset': {
      skyTop: '#38163e', skyMid: '#ff5c3a', skyBot: '#ffc05c', sun: '#ffe08a', sunGlow: 'rgba(255,120,50,0.85)', sunX: 0.75, sunY: 0.36, sunR: 58,
      cloud: 'rgba(255,160,120,0.85)', cloudShade: 'rgba(110,40,70,0.55)', haze: 'rgba(255,130,80,0.66)',
      farTop: '#5a2648', farBot: '#a8443a', farHi: '#ff9a5a',
      midTop: '#301a32', midBot: '#5a2634', midHi: '#e0622c',
      nearTop: '#180e1c', nearBot: '#28141e', nearHi: '#c8481c',
      groundTop: '#3c2028', groundMid: '#2a1620', groundLow: '#170b14', groundLine: '#ff7a3a',
      riverA: '#ffd04a', riverB: '#ff5a1a', riverHi: '#fff6c0', riverKind: 'lava',
      weather: 'ember', stars: 0, aurora: false
    },
    'volcano:storm': {
      skyTop: '#10172c', skyMid: '#2e4266', skyBot: '#7a94b8', sun: '#c8dcff', sunGlow: 'rgba(120,170,255,0.35)', sunX: 0.68, sunY: 0.22, sunR: 30,
      cloud: 'rgba(80,96,130,0.75)', cloudShade: 'rgba(20,26,44,0.7)', haze: 'rgba(110,130,170,0.5)',
      farTop: '#1e2a44', farBot: '#3e5474', farHi: '#7a9ac0',
      midTop: '#121a2e', midBot: '#233048', midHi: '#c04a2a',
      nearTop: '#0a0e1c', nearBot: '#121828', nearHi: '#e0501e',
      groundTop: '#1c2234', groundMid: '#12172a', groundLow: '#080b18', groundLine: '#ff6a3a',
      riverA: '#ff7a2e', riverB: '#c02a14', riverHi: '#ffe0a0', riverKind: 'lava',
      weather: 'rain', stars: 0.25, aurora: false
    },
    'volcano:midnight': {
      skyTop: '#04081c', skyMid: '#0e1838', skyBot: '#2a2a5e', sun: '#e8eeff', sunGlow: 'rgba(160,180,255,0.4)', sunX: 0.8, sunY: 0.14, sunR: 28,
      cloud: 'rgba(60,70,110,0.5)', cloudShade: 'rgba(10,14,34,0.6)', haze: 'rgba(90,70,120,0.45)',
      farTop: '#121a3a', farBot: '#2a2a52', farHi: '#e0502a',
      midTop: '#0c1026', midBot: '#1a1a36', midHi: '#ff5a22',
      nearTop: '#060812', nearBot: '#0c0e1c', nearHi: '#ff5a1e',
      groundTop: '#141828', groundMid: '#0c0e1c', groundLow: '#06070f', groundLine: '#ff5a2a',
      riverA: '#ff6a2a', riverB: '#b8240e', riverHi: '#ffd27a', riverKind: 'lava',
      weather: 'ember', stars: 1, aurora: false
    },
    'volcano:final': {
      skyTop: '#1c0a1e', skyMid: '#6e1a2a', skyBot: '#ff6a3a', sun: '#ffd27a', sunGlow: 'rgba(255,90,40,0.9)', sunX: 0.72, sunY: 0.38, sunR: 64,
      cloud: 'rgba(255,120,80,0.8)', cloudShade: 'rgba(80,20,40,0.6)', haze: 'rgba(255,100,60,0.7)',
      farTop: '#4a1430', farBot: '#8a2a30', farHi: '#ff8a4a',
      midTop: '#26101e', midBot: '#4a1a26', midHi: '#ff5a22',
      nearTop: '#12080e', nearBot: '#22101a', nearHi: '#ff4a18',
      groundTop: '#2e141c', groundMid: '#1e0e16', groundLow: '#10060c', groundLine: '#ff6a2a',
      riverA: '#ffb03a', riverB: '#ff3a14', riverHi: '#fff0b0', riverKind: 'lava',
      weather: 'ember', stars: 0.4, aurora: false
    }
  };

  var BIOME_INFO = {
    canyon:  { name: '레드 캐년',     icon: '🏜️', tint: '#c96a3e' },
    alpine:  { name: '알파인 피오르드', icon: '🏔️', tint: '#4a9ad0' },
    volcano: { name: '볼케이노 해협',   icon: '🌋', tint: '#c8462a' }
  };

  /* ═══════════════════════════════════════════════════════════════
     보스 15종 (스테이지별 고유 이름·외형·패턴)
     kind: wasp | scorpion | falcon | dread | specter | wyvern | fortress
     patterns: guns / spread / missiles / charge / laser / mines / emp / bombs / adds / sweep
     ═══════════════════════════════════════════════════════════════ */
  var BOSSES = [
    { name: '스팅 와스프', kind: 'wasp', scale: 0.92, trait: 'none',
      col: { hull: '#4a6a86', hull2: '#26384c', hi: '#a8d4f0', accent: '#ff8a2e', glass: '#ffe07a', glow: '#ff7a2e', dark: '#16202e' },
      hpMul: 0.92, patterns: [ { t: 'guns', cd: 1.45, n: 3, spread: 0.12 }, { t: 'missiles', cd: 6.4, n: 2 } ] },
    { name: '스콜피온 러너', kind: 'scorpion', scale: 1.00, trait: 'none',
      col: { hull: '#a08a4a', hull2: '#5a4a24', hi: '#ffe2a0', accent: '#e04a2a', glass: '#ffcf5a', glow: '#ff5a2e', dark: '#2e2612' },
      hpMul: 1.00, patterns: [ { t: 'missiles', cd: 4.4, n: 3, spread: 0.22 }, { t: 'guns', cd: 1.8, n: 4, spread: 0.16 } ] },
    { name: '크림슨 팔콘', kind: 'falcon', scale: 1.02, trait: 'none',
      col: { hull: '#b8303a', hull2: '#5e1620', hi: '#ffb0a0', accent: '#ffd04a', glass: '#ffd870', glow: '#ff3a2e', dark: '#2c0c12' },
      hpMul: 1.00, patterns: [ { t: 'charge', cd: 5.4, speed: 780 }, { t: 'spread', cd: 1.6, n: 5, arc: 0.5 } ] },
    { name: '섀도우 마울러', kind: 'dread', scale: 1.00, trait: 'shield', shield: 180, regen: 14,
      col: { hull: '#4a3a68', hull2: '#241a3a', hi: '#b4a0e8', accent: '#ff4ad0', glass: '#ff7ae0', glow: '#d04aff', dark: '#140e24' },
      hpMul: 1.10, patterns: [ { t: 'guns', cd: 1.5, n: 5, spread: 0.3 }, { t: 'turrets', cd: 2.3 }, { t: 'missiles', cd: 5.8, n: 2 } ] },
    { name: '듄 타이탄', kind: 'dread', scale: 1.22, trait: 'none',
      col: { hull: '#c08a50', hull2: '#6e4a26', hi: '#ffe6b8', accent: '#ff7a2e', glass: '#ffd070', glow: '#ff8a2e', dark: '#3a2612' },
      hpMul: 1.16, patterns: [ { t: 'mines', cd: 4.0, n: 4 }, { t: 'guns', cd: 1.6, n: 4, spread: 0.24 }, { t: 'bombs', cd: 3.4, n: 3 } ] },
    { name: '프로스트 스팅어', kind: 'specter', scale: 1.00, trait: 'none',
      col: { hull: '#6ab0d8', hull2: '#2a5878', hi: '#e0f6ff', accent: '#ff5a4a', glass: '#c8f4ff', glow: '#6ae0ff', dark: '#102838' },
      hpMul: 1.04, patterns: [ { t: 'missiles', cd: 4.8, n: 2, spread: 0.3 }, { t: 'guns', cd: 1.4, n: 4, spread: 0.14 } ] },
    { name: '글레이서 워든', kind: 'scorpion', scale: 1.14, trait: 'shield', shield: 220, regen: 16,
      col: { hull: '#7ab8d4', hull2: '#2e5e7e', hi: '#f0fbff', accent: '#2e8aff', glass: '#a8ecff', glow: '#4ad8ff', dark: '#12283c' },
      hpMul: 1.12, patterns: [ { t: 'missiles', cd: 4.2, n: 4, spread: 0.34 }, { t: 'turrets', cd: 2.4 }, { t: 'spread', cd: 1.7, n: 5, arc: 0.46 } ] },
    { name: '선셋 그리폰', kind: 'falcon', scale: 1.12, trait: 'none',
      col: { hull: '#e0903a', hull2: '#7a4420', hi: '#ffe8b0', accent: '#ff4a6a', glass: '#ffd27a', glow: '#ff9a2e', dark: '#3a2010' },
      hpMul: 1.14, patterns: [ { t: 'laser', cd: 5.0, dur: 0.55, dmg: 20 }, { t: 'spread', cd: 1.5, n: 6, arc: 0.56 }, { t: 'charge', cd: 7.0, speed: 760 } ] },
    { name: '오로라 와이번', kind: 'wyvern', scale: 1.00, trait: 'none',
      col: { hull: '#3a9a8a', hull2: '#1a4a54', hi: '#b0ffe8', accent: '#c86aff', glass: '#8affd8', glow: '#5affc8', dark: '#0c2830' },
      hpMul: 1.10, patterns: [ { t: 'emp', cd: 6.2 }, { t: 'missiles', cd: 4.6, n: 3, spread: 0.3 }, { t: 'adds', cd: 7.2, kinds: ['drone', 'drone'] } ] },
    { name: '블리자드 모나크', kind: 'dread', scale: 1.28, trait: 'shield', shield: 200, regen: 12,
      col: { hull: '#b8d4e8', hull2: '#5c7c98', hi: '#ffffff', accent: '#3a8aff', glass: '#e0f8ff', glow: '#8ae4ff', dark: '#243848' },
      hpMul: 1.18, patterns: [ { t: 'bombs', cd: 3.0, n: 4 }, { t: 'turrets', cd: 2.0 }, { t: 'spread', cd: 1.5, n: 6, arc: 0.6 } ] },
    { name: '애쉬 스펙터', kind: 'specter', scale: 1.10, trait: 'none',
      col: { hull: '#6a666e', hull2: '#34323c', hi: '#c8c4d0', accent: '#ff6a2e', glass: '#ffb06a', glow: '#ff7a2e', dark: '#18161e' },
      hpMul: 1.12, patterns: [ { t: 'guns', cd: 1.4, n: 5, spread: 0.26 }, { t: 'mines', cd: 3.8, n: 4 }, { t: 'missiles', cd: 5.4, n: 2 } ] },
    { name: '마그마 리바이어던', kind: 'wyvern', scale: 1.22, trait: 'none',
      col: { hull: '#d04a22', hull2: '#6e1e10', hi: '#ffd27a', accent: '#ffd04a', glass: '#ffe07a', glow: '#ff5a1e', dark: '#2e0c06' },
      hpMul: 1.22, patterns: [ { t: 'missiles', cd: 4.0, n: 4, spread: 0.36 }, { t: 'laser', cd: 4.8, dur: 0.6, dmg: 22 }, { t: 'bombs', cd: 3.8, n: 4 } ] },
    { name: '썬더 드레이크', kind: 'wyvern', scale: 1.28, trait: 'none',
      col: { hull: '#3a5a9a', hull2: '#18285a', hi: '#a8c8ff', accent: '#ffe04a', glass: '#c0e0ff', glow: '#ffe04a', dark: '#0c1430' },
      hpMul: 1.26, patterns: [ { t: 'emp', cd: 5.8 }, { t: 'laser', cd: 5.4, dur: 0.55, dmg: 22 }, { t: 'spread', cd: 1.45, n: 7, arc: 0.66 }, { t: 'adds', cd: 8.0, kinds: ['heli', 'drone'] } ] },
    { name: '옵시디언 리퍼', kind: 'dread', scale: 1.36, trait: 'shield', shield: 300, regen: 16,
      col: { hull: '#2c2a44', hull2: '#12101e', hi: '#8a7ae0', accent: '#b04aff', glass: '#c08aff', glow: '#a04aff', dark: '#08060e' },
      hpMul: 1.32, patterns: [ { t: 'charge', cd: 5.6, speed: 860 }, { t: 'turrets', cd: 2.0 }, { t: 'missiles', cd: 4.4, n: 3, spread: 0.3 }, { t: 'laser', cd: 6.0, dur: 0.55, dmg: 24 } ] },
    { name: '레비아탄 항공요새', kind: 'fortress', scale: 1.48, trait: 'shield', shield: 420, regen: 18,
      col: { hull: '#5a1e28', hull2: '#26101a', hi: '#ffb07a', accent: '#ffd04a', glass: '#ff8a4a', glow: '#ff5a2e', dark: '#10060c' },
      hpMul: 1.85, patterns: [ { t: 'guns', cd: 1.3, n: 6, spread: 0.34 }, { t: 'missiles', cd: 4.8, n: 4, spread: 0.4 }, { t: 'laser', cd: 6.2, dur: 0.6, dmg: 24 }, { t: 'bombs', cd: 4.0, n: 4 }, { t: 'turrets', cd: 2.3 }, { t: 'adds', cd: 8.6, kinds: ['heli', 'drone'] }, { t: 'emp', cd: 8.2 } ] }
  ];

  /* ═══════════════════════════════════════════════════════════════
     스테이지 15종 (바이옴 × 시간대/기상, 모두 다른 지형 시드·목표·보스)
     mix: 웨이브에 나오는 적 비중 (turret/tank/truck/radar/heli/drone/bunker/mech/hoverbot/walker)
     caves: [[x0, x1, kind], ...] — kind: 'down'(하강 지하 동굴) | 'up'(상승 상층 동굴) | 'flat'(수평 터널)
       ※ 2026-12-27 ch5 배치 불변식 (part2d_cave.js enforceCaveInvariants 가 강제):
          · 동굴과 동굴 사이는 최소 CAVE_MIN_GAP(750px) 의 개활 하늘 구간
          · 마지막 동굴은 보스 아레나 시작(stageLen - 1280) - 450px 이전에 끝난다
          · 동굴 길이는 최소 CAVE_RAMP*2 + 200(1480px)
     ═══════════════════════════════════════════════════════════════ */
  var STAGES = [
    { n: 1,  biome: 'canyon',  pal: 'canyon:dawn',     variant: '아침 햇살',  title: '붉은 협곡의 경계',   seed: 101, length: 5000, amp: 0.9, scroll: 92, boss: 0,
      mix: { turret: 3, tank: 2, truck: 1, drone: 2, mech: 2, hoverbot: 2 }, goal: '국경 초소 격파' ,
      caves: [[820, 2540, 'down']] },
    { n: 2,  biome: 'canyon',  pal: 'canyon:noon',     variant: '한낮',      title: '메사 고원 돌파',     seed: 102, length: 5200, amp: 1.0, scroll: 94, boss: 1,
      mix: { turret: 3, tank: 2, truck: 2, heli: 1, drone: 2, mech: 2, hoverbot: 2 }, goal: '장갑 호위대 격파' ,
      caves: [[820, 2520, 'up']] },
    { n: 3,  biome: 'canyon',  pal: 'canyon:sunset',   variant: '노을',      title: '핏빛 협곡',         seed: 103, length: 5400, amp: 1.15, scroll: 96, boss: 2,
      mix: { turret: 2, tank: 2, truck: 2, heli: 2, drone: 1, mech: 2, hoverbot: 2 }, goal: '습격 헬기 편대 격파' ,
      caves: [[820, 2620, 'down']] },
    { n: 4,  biome: 'canyon',  pal: 'canyon:dusk',     variant: '황혼',      title: '그림자 계곡',       seed: 104, length: 5600, amp: 1.2, scroll: 98, boss: 3,
      mix: { turret: 3, tank: 1, truck: 2, radar: 1, heli: 1, drone: 2, mech: 2, hoverbot: 2 }, goal: '레이더 기지 무력화' ,
      caves: [[820, 2620, 'flat']] },
    { n: 5,  biome: 'canyon',  pal: 'canyon:storm',    variant: '모래폭풍',  title: '모래폭풍의 요새',   seed: 105, length: 5800, amp: 1.1, scroll: 100, boss: 4,
      mix: { turret: 3, tank: 3, truck: 2, radar: 1, heli: 1, drone: 2, mech: 2, hoverbot: 2, walker: 1 }, goal: '사막 요새 돌파' ,
      caves: [[820, 2620, 'down']] },
    { n: 6,  biome: 'alpine',  pal: 'alpine:morning',  variant: '맑은 아침', title: '눈빛 피오르드',     seed: 201, length: 5600, amp: 1.1, scroll: 96, boss: 5,
      mix: { turret: 2, truck: 2, radar: 1, heli: 2, drone: 3, mech: 2, hoverbot: 3 }, goal: '빙하 감시망 돌파' ,
      caves: [[820, 2620, 'up']] },
    { n: 7,  biome: 'alpine',  pal: 'alpine:noon',     variant: '한낮',      title: '에메랄드 빙하',     seed: 202, length: 5800, amp: 1.2, scroll: 98, boss: 6,
      mix: { turret: 2, truck: 3, radar: 1, heli: 2, drone: 2, bunker: 1, mech: 2, hoverbot: 2, walker: 1 }, goal: '발사 진지 제거' ,
      caves: [[820, 2660, 'flat']] },
    { n: 8,  biome: 'alpine',  pal: 'alpine:sunset',   variant: '노을',      title: '설원의 잔광',       seed: 203, length: 6000, amp: 1.25, scroll: 100, boss: 7,
      mix: { turret: 2, tank: 2, truck: 2, heli: 3, drone: 2, mech: 2, hoverbot: 2, walker: 1 }, goal: '고산 포격대 격파' ,
      caves: [[820, 2660, 'down']] },
    { n: 9,  biome: 'alpine',  pal: 'alpine:aurora',   variant: '극광 황혼', title: '오로라 협곡',       seed: 204, length: 6200, amp: 1.15, scroll: 102, boss: 8,
      mix: { turret: 2, radar: 2, heli: 2, drone: 4, truck: 1, mech: 2, hoverbot: 3 }, goal: '전자전 기지 격파' ,
      caves: [[760, 2240, 'up'], [2990, 4470, 'down']] },
    { n: 10, biome: 'alpine',  pal: 'alpine:blizzard', variant: '눈보라',    title: '백색 지옥',         seed: 205, length: 6400, amp: 1.3, scroll: 104, boss: 9,
      mix: { turret: 3, tank: 2, bunker: 2, truck: 2, heli: 2, drone: 2, mech: 3, hoverbot: 2, walker: 2 }, goal: '폭풍 속 요새 돌파' ,
      caves: [[760, 2280, 'down'], [3040, 4670, 'up']] },
    { n: 11, biome: 'volcano', pal: 'volcano:ash',     variant: '재의 안개', title: '재의 해협',         seed: 301, length: 6000, amp: 1.1, scroll: 100, boss: 10,
      mix: { turret: 3, bunker: 2, truck: 2, tank: 2, heli: 1, drone: 2, mech: 2, hoverbot: 2, walker: 1 }, goal: '재의 초소 격파' ,
      caves: [[820, 2660, 'flat']] },
    { n: 12, biome: 'volcano', pal: 'volcano:sunset',  variant: '노을',      title: '용암 노을',         seed: 302, length: 6200, amp: 1.2, scroll: 102, boss: 11,
      mix: { turret: 2, bunker: 2, truck: 3, tank: 2, heli: 2, drone: 2, mech: 2, hoverbot: 2, walker: 1 }, goal: '용암 포대 침묵' ,
      caves: [[760, 2240, 'up'], [2990, 4470, 'down']] },
    { n: 13, biome: 'volcano', pal: 'volcano:storm',   variant: '폭풍',      title: '번개 해협',         seed: 303, length: 6400, amp: 1.25, scroll: 104, boss: 12,
      mix: { turret: 3, tank: 2, truck: 2, radar: 1, heli: 3, drone: 3, mech: 2, hoverbot: 3, walker: 1 }, goal: '폭풍 진지 격파' ,
      caves: [[760, 2280, 'down'], [3040, 4670, 'up']] },
    { n: 14, biome: 'volcano', pal: 'volcano:midnight',variant: '자정',      title: '흑요석 심연',       seed: 304, length: 6600, amp: 1.3, scroll: 106, boss: 13,
      mix: { turret: 3, bunker: 3, tank: 2, truck: 3, heli: 2, drone: 3, mech: 3, hoverbot: 3, walker: 2 }, goal: '심연 수비대 격파' ,
      caves: [[760, 2300, 'flat'], [3060, 4870, 'up']] },
    { n: 15, biome: 'volcano', pal: 'volcano:final',   variant: '최후의 불꽃', title: '최후의 항공요새', seed: 305, length: 7000, amp: 1.35, scroll: 108, boss: 14,
      mix: { turret: 3, bunker: 2, tank: 2, truck: 3, radar: 1, heli: 3, drone: 4, mech: 3, hoverbot: 3, walker: 2 }, goal: '최종 요새 격파' ,
      caves: [[780, 2400, 'down'], [3180, 5270, 'flat']] }
  ];
  function stageDef(n) { return STAGES[clamp(n | 0, 1, 15) - 1]; }
  function stagePal(st) { return PALETTES[st.pal]; }

  /* ═══════════════════════════════════════════════════════════════
     자동 저장 (canyonhawk_save_v1)
     ═══════════════════════════════════════════════════════════════ */
  function blankProg() { return { unlocked: 1, stars: {}, best: {} }; }
  function blankSave() {
    return { v: 1, diff: 'normal', autoFire: true, lastStage: 1, byDiff: { easy: blankProg(), normal: blankProg(), hard: blankProg() } };
  }
  function loadSave() {
    var s = null;
    try { s = Arcade.storage.get(SAVE_KEY, null); } catch (e) { s = null; }
    if (!s || typeof s !== 'object' || s.v !== 1) s = blankSave();
    if (DIFF_ORDER.indexOf(s.diff) < 0) s.diff = 'normal';
    if (typeof s.autoFire !== 'boolean') s.autoFire = true;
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
  function persist() {
    try { Arcade.storage.set(SAVE_KEY, G.save); } catch (e) {}
  }

  /* ═══════════════════════════════════════════════════════════════
     스타일 (게임 전용 · 기존 css/style.css는 건드리지 않는다)
     ═══════════════════════════════════════════════════════════════ */
  function injectStyle() {
    if (document.getElementById('ch-style')) return;
    var st = document.createElement('style');
    st.id = 'ch-style';
    st.textContent = [
      '.ch-root{width:100%;display:flex;flex-direction:column;align-items:center;gap:10px;position:relative}',
      '.ch-stage-wrap{position:relative;width:100%;max-width:1000px;aspect-ratio:16/9;border-radius:16px;overflow:hidden;border:4px solid #16264f;box-shadow:0 0 0 2px rgba(140,190,255,.45),0 16px 34px rgba(0,10,40,.5);background:#0b1226;touch-action:none;user-select:none;-webkit-user-select:none}',
      '.ch-stage-wrap.ch-menu-mode{aspect-ratio:auto;min-height:470px}',
      '.ch-stage-wrap.ch-menu-mode .ch-canvas{position:absolute;inset:0;width:100%;height:100%}',
      '.ch-canvas{position:relative;z-index:1;width:100%;height:100%;display:block;touch-action:none}',
      '.ch-overlay{position:absolute;inset:0;z-index:8;display:none;flex-direction:column;align-items:center;justify-content:center;padding:clamp(8px,1.6vw,18px);color:#fff}',
      '.ch-overlay.show{display:flex;animation:chFade .2s ease}',
      '@keyframes chFade{from{opacity:0}to{opacity:1}}',
      '.ch-stage-wrap.ch-menu-mode .ch-overlay.ch-menu{position:relative;inset:auto;z-index:8;width:100%;background:none;padding:clamp(8px,1.5vw,16px)}',
      /* ── 타이틀/출격 화면 ── */
      '.ch-menu-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,0.86fr);gap:10px;width:100%;max-width:980px;align-items:start}',
      '.ch-menu-left{display:flex;flex-direction:column;gap:8px;min-width:0;text-align:left;padding:clamp(8px,1.4vw,14px) clamp(10px,1.6vw,18px);border-radius:18px;background:linear-gradient(180deg,rgba(8,18,52,.78),rgba(6,14,40,.86));border:2px solid rgba(150,200,255,.4);box-shadow:0 10px 28px rgba(0,6,30,.45),inset 0 1px 0 rgba(180,220,255,.2);backdrop-filter:blur(3px)}',
      '.ch-menu-right{min-height:40px}',
      '.ch-hero-space{display:none;width:100%;flex:0 0 auto}',
      '.ch-title-row{display:flex;align-items:center;gap:10px}',
      '.ch-logo{font-size:clamp(30px,4.6vw,52px);line-height:1;filter:drop-shadow(0 4px 8px rgba(0,10,40,.6))}',
      '.ch-h2{margin:0;font-size:clamp(26px,4.4vw,50px);font-weight:900;letter-spacing:-.02em;line-height:1;color:#fff;text-shadow:0 3px 0 #10204c,0 0 22px rgba(255,170,60,.5);white-space:nowrap}',
      '.ch-h2 em{font-style:normal;color:#ffd34d}',
      '.ch-sub{margin:4px 0 0;font-size:clamp(10px,1.25vw,13px);font-weight:800;color:#bcd8ff;letter-spacing:.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.ch-sec{display:flex;flex-direction:column;gap:5px}',
      '.ch-seclbl{display:flex;align-items:center;justify-content:space-between;gap:8px;font-family:var(--mono);font-size:clamp(10px,1.1vw,11.5px);font-weight:900;letter-spacing:.04em;color:#ffe27a}',
      '.ch-seclbl small{font-family:var(--sans);font-weight:800;color:#a9c4f0;letter-spacing:0;font-size:clamp(9px,1.05vw,11px)}',
      '.ch-diffs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}',
      '.ch-diff{display:flex;flex-direction:column;align-items:center;gap:1px;padding:6px 4px 5px;border-radius:13px;border:2px solid rgba(150,190,255,.36);background:rgba(255,255,255,.08);color:#e8f2ff;font:inherit;cursor:pointer;min-width:0;transition:transform .08s,border-color .12s,background .12s;min-height:48px}',
      '.ch-diff:hover{background:rgba(255,255,255,.16)}',
      '.ch-diff.sel{border-color:#fff3b0;background:linear-gradient(180deg,rgba(255,226,122,.34),rgba(255,180,40,.12));box-shadow:0 0 0 2px rgba(255,226,122,.28),0 4px 10px rgba(0,0,0,.3);transform:translateY(-1px)}',
      '.ch-diff b{font-size:clamp(13px,1.6vw,16px);font-weight:900;line-height:1.15;white-space:nowrap}',
      '.ch-diff small{font-size:clamp(8.5px,1vw,10px);color:#b8d0f4;line-height:1.25;white-space:nowrap}',
      '.ch-diff .ic{font-size:clamp(13px,1.5vw,16px);line-height:1}',
      '.ch-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px}',
      '.ch-tile{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0;min-height:38px;padding:3px 2px 2px;border-radius:10px;border:2px solid rgba(150,190,255,.32);color:#fff;font:inherit;cursor:pointer;min-width:0;overflow:hidden;line-height:1.05}',
      '.ch-tile:hover{filter:brightness(1.12)}',
      '.ch-tile .n{font-family:var(--mono);font-size:clamp(12px,1.35vw,14px);font-weight:900;text-shadow:0 1px 2px rgba(0,0,0,.7)}',
      '.ch-tile .st{font-size:clamp(8px,0.95vw,10px);letter-spacing:-.05em;line-height:1.1;color:#ffe27a;text-shadow:0 1px 2px rgba(0,0,0,.7);white-space:nowrap}',
      '.ch-tile .bk{font-size:clamp(10px,1.1vw,12px);line-height:1}',
      '.ch-tile.t-canyon{background:linear-gradient(160deg,#c8623a,#7a2a1e)}',
      '.ch-tile.t-alpine{background:linear-gradient(160deg,#4a8ac0,#1f3e6a)}',
      '.ch-tile.t-volcano{background:linear-gradient(160deg,#7a2a2a,#2a0c14)}',
      '.ch-tile.sel{border-color:#fff3b0;box-shadow:0 0 0 2px #ffd34d,0 0 14px rgba(255,200,60,.7);transform:scale(1.04);z-index:1}',
      '.ch-tile.locked{filter:grayscale(.75) brightness(.62);cursor:not-allowed}',
      '.ch-tile.cleared::after{content:\'\';position:absolute;right:3px;top:3px;width:7px;height:7px;border-radius:50%;background:#5dff9a;box-shadow:0 0 6px #5dff9a}',
      '.ch-actions{display:flex;gap:7px;flex-wrap:wrap;align-items:stretch}',
      '.ch-startbtn{flex:1 1 190px;min-height:48px;padding:8px 18px;border-radius:999px;font-size:clamp(14px,1.9vw,18px);font-weight:900;border:2px solid #fff3c4;background:linear-gradient(180deg,#ffe88f 0%,#ffc83d 48%,#ff9f1c 100%);color:#2a1602;box-shadow:0 4px 0 #94500a,0 8px 16px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.7);cursor:pointer;white-space:nowrap}',
      '.ch-startbtn:hover{filter:brightness(1.06)}',
      '.ch-startbtn:active{transform:translateY(3px);box-shadow:0 1px 0 #94500a}',
      '.ch-minibtn{min-height:48px;padding:8px 12px;border-radius:999px;font-size:clamp(11px,1.3vw,13px);font-weight:900;border:2px solid rgba(190,220,255,.5);background:rgba(255,255,255,.1);color:#eaf4ff;cursor:pointer;white-space:nowrap}',
      '.ch-minibtn:hover{background:rgba(255,255,255,.2)}',
      '.ch-minibtn.on{border-color:#8dffc0;color:#c8ffe2;background:rgba(60,220,140,.18)}',
      '.ch-optrow{display:flex;gap:6px;flex-wrap:wrap;align-items:center;font-size:clamp(10px,1.2vw,12px);color:#cfe2fa;font-weight:800}',
      '.ch-chipbtn{min-height:34px;padding:4px 10px;border-radius:999px;border:2px solid rgba(150,200,255,.4);background:rgba(255,255,255,.08);color:#e6f2ff;font:inherit;font-size:clamp(10px,1.15vw,12px);font-weight:900;cursor:pointer;white-space:nowrap}',
      '.ch-chipbtn.on{background:linear-gradient(180deg,#9df6ff,#31b7ff);border-color:#e6fcff;color:#062040}',
      /* ── 결과 화면 ── */
      '.ch-overlay.ch-result{background:radial-gradient(ellipse at 50% 40%,rgba(10,22,64,.78),rgba(4,10,30,.92));justify-content:center;padding:12px}',
      '.ch-rescard{width:min(100%,560px);display:flex;flex-direction:column;align-items:center;gap:7px;padding:14px 16px 16px;border-radius:20px;background:linear-gradient(180deg,rgba(16,32,86,.92),rgba(8,18,54,.96));border:2px solid rgba(150,200,255,.5);box-shadow:0 14px 34px rgba(0,0,0,.5),inset 0 1px 0 rgba(190,225,255,.25);text-align:center}',
      '.ch-restitle{margin:0;font-size:clamp(24px,4.4vw,44px);font-weight:900;line-height:1.05;letter-spacing:-.01em;color:#ffe27a;text-shadow:0 3px 0 #7a3c00,0 0 22px rgba(255,200,60,.65)}',
      '.ch-restitle.over{color:#ff8a9a;text-shadow:0 3px 0 #5a0c1a,0 0 22px rgba(255,70,100,.6)}',
      '.ch-restitle.all{color:#c8fff0;text-shadow:0 3px 0 #0c5a52,0 0 24px rgba(80,255,210,.7)}',
      '.ch-resstars{font-size:clamp(24px,4vw,40px);letter-spacing:.08em;line-height:1;color:#ffe27a;text-shadow:0 0 18px rgba(255,200,60,.7)}',
      '.ch-resstars .off{color:rgba(255,255,255,.18);text-shadow:none}',
      '.ch-resstats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;width:100%;margin-top:2px}',
      '.ch-resstat{padding:6px 4px;border-radius:12px;background:rgba(255,255,255,.08);border:2px solid rgba(150,190,255,.3)}',
      '.ch-resstat small{display:block;font-family:var(--mono);font-size:9.5px;font-weight:800;color:#a9c4f0;letter-spacing:.03em}',
      '.ch-resstat b{display:block;font-size:clamp(14px,2vw,20px);font-weight:900;color:#fff;line-height:1.25;white-space:nowrap}',
      '.ch-resstat b.newrec{color:#8dffc0}',
      '.ch-resbtns{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:5px}',
      '.ch-resbtns button{min-height:46px;padding:8px 18px;border-radius:999px;font-size:clamp(13px,1.6vw,16px);font-weight:900;cursor:pointer;white-space:nowrap}',
      '.ch-rbtn-p{background:linear-gradient(180deg,#ffe88f 0%,#ffc83d 48%,#ff9f1c 100%);border:2px solid #fff3c4;color:#2a1602;box-shadow:0 4px 0 #94500a}',
      '.ch-rbtn-p:hover{filter:brightness(1.06)}',
      '.ch-rbtn-s{background:rgba(255,255,255,.1);border:2px solid rgba(190,220,255,.5);color:#eaf4ff}',
      '.ch-rbtn-s:hover{background:rgba(255,255,255,.2)}',
      /* ── 모바일 터치 조작 ── */
      '.ch-touch{display:none;position:absolute;inset:0;z-index:6;pointer-events:none}',
      '.ch-joy{position:absolute;left:14px;bottom:14px;width:112px;height:112px;border-radius:50%;background:radial-gradient(circle at 50% 45%,rgba(255,255,255,.16),rgba(10,20,50,.44));border:2.5px solid rgba(180,215,255,.55);box-shadow:0 4px 12px rgba(0,0,0,.35),inset 0 0 18px rgba(90,150,255,.25);pointer-events:auto;touch-action:none}',
      '.ch-joy-ring{position:absolute;inset:16px;border-radius:50%;border:1.5px dashed rgba(200,225,255,.35);pointer-events:none}',
      '.ch-joy-knob{position:absolute;left:50%;top:50%;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:radial-gradient(circle at 38% 32%,#eaf6ff,#7fb8ff 55%,#2a5fd0 100%);border:2.5px solid #f2fbff;box-shadow:0 3px 8px rgba(0,10,40,.5);pointer-events:none;will-change:transform}',
      '.ch-joy .ar{position:absolute;font-size:11px;font-weight:900;color:rgba(230,242,255,.8);pointer-events:none}',
      '.ch-joy .ar.u{left:50%;top:4px;transform:translateX(-50%)}',
      '.ch-joy .ar.d{left:50%;bottom:4px;transform:translateX(-50%)}',
      '.ch-joy .ar.l{left:5px;top:50%;transform:translateY(-50%)}',
      '.ch-joy .ar.r{right:5px;top:50%;transform:translateY(-50%)}',
      '.ch-tbtns{position:absolute;right:10px;bottom:12px;display:flex;align-items:flex-end;gap:8px;pointer-events:none}',
      '.ch-tbtn{position:relative;pointer-events:auto;touch-action:none;width:62px;height:62px;border-radius:50%;border:3px solid #fff6d0;display:flex;flex-direction:column;align-items:center;justify-content:center;font:inherit;font-weight:900;line-height:1;box-shadow:0 4px 0 rgba(0,0,0,.45),0 6px 12px rgba(0,0,0,.35);cursor:pointer;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}',
      '.ch-tbtn:active,.ch-tbtn.down{transform:translateY(3px);box-shadow:0 1px 0 rgba(0,0,0,.45)}',
      '.ch-tbtn b{font-size:14px;letter-spacing:.02em}',
      '.ch-tbtn i{font-style:normal;font-size:9.5px;font-weight:800;opacity:.9;margin-top:1px}',
      '.ch-tbtn.gun{width:72px;height:72px;background:radial-gradient(circle at 35% 28%,#b8f6ff,#2ea6ff 60%,#1250b0);color:#04203e}',
      '.ch-tbtn.gun b{font-size:16px}',
      '.ch-tbtn.msl{background:radial-gradient(circle at 35% 28%,#ffe9a0,#ffab24 60%,#b05a00);color:#3a1c00}',
      '.ch-tbtn.flr{background:radial-gradient(circle at 35% 28%,#ffd0d8,#ff5a7a 60%,#a01030);color:#fff}',
      '.ch-tbtn.cool{filter:grayscale(.8) brightness(.7)}',
      /* ── PC 우측 조작 안내 ── */
      '.ch-side{display:none;flex-direction:column;gap:7px;flex:0 0 182px;width:182px;padding:10px 11px;border-radius:14px;background:linear-gradient(180deg,rgba(14,28,86,.92),rgba(8,18,60,.95));border:2px solid rgba(150,210,255,.5);box-shadow:0 6px 16px rgba(0,0,0,.35),inset 0 1px 0 rgba(160,210,255,.25);color:#eaf4ff}',
      '.ch-root.ch-wide{flex-direction:row;align-items:flex-start;justify-content:center;gap:12px}',
      '.ch-root.ch-wide .ch-side{display:flex}',
      '.ch-root.ch-wide .ch-stage-wrap{flex:1 1 auto;width:auto;min-width:0;max-width:100%;height:clamp(340px,calc(100dvh - 218px),820px)}',
      '.ch-root.ch-wide .ch-stage-wrap.ch-menu-mode{height:auto;aspect-ratio:auto;min-height:470px}',
      '.ch-sideh{margin:0;font-size:12.5px;font-weight:900;color:#ffe27a;letter-spacing:.01em;text-shadow:0 0 10px rgba(255,200,61,.45);white-space:nowrap}',
      '.ch-hint{display:flex;flex-direction:column;align-items:stretch;gap:6px;margin:0;text-align:left;font-size:12px;color:#dcecff;line-height:1.35}',
      '.ch-krow{display:flex;align-items:center;flex-wrap:wrap;gap:4px}',
      '.ch-krow .kbd{font-size:11px;padding:1px 5px}',
      '.ch-krow em{font-style:normal;color:#fff;font-weight:900;margin-left:2px}',
      '.ch-sidenote{margin:2px 0 0;padding-top:6px;border-top:1px dashed rgba(160,200,255,.35);font-size:10.5px;line-height:1.5;color:#bcd8f8}',
      /* ── 화면 크기 대응 ── */
      'body.in-game .ch-stage-wrap{max-width:100%}',
      '#game-view:fullscreen .ch-root.ch-wide .ch-stage-wrap:not(.ch-menu-mode),body.game-zoomed .ch-root.ch-wide .ch-stage-wrap:not(.ch-menu-mode){width:100%;height:clamp(360px,calc(100dvh - 148px),900px);max-width:100%}',
      '#game-view:fullscreen .ch-side,body.game-zoomed .ch-side{display:none}',
      '#game-view:fullscreen .ch-root.ch-wide,body.game-zoomed .ch-root.ch-wide{flex-direction:column;align-items:center}',
      '#game-view:has(.ch-root) #game-guide{display:none}',
      '@media (hover:none) and (pointer:coarse){.ch-touch{display:block}}',
      '@media (max-width:860px){',
      '  .ch-root.ch-wide{flex-direction:column;align-items:center}',
      '  .ch-side{display:none !important}',
      '  .ch-touch{display:block}',
      '  .ch-stage-wrap{aspect-ratio:auto;max-width:100%;display:flex;flex-direction:column}',
      '  .ch-stage-wrap .ch-canvas{aspect-ratio:4/3;height:auto;width:100%;flex:0 0 auto}',
      '  .ch-stage-wrap.ch-menu-mode .ch-canvas{position:absolute;inset:0;width:100%;height:100%;aspect-ratio:auto}',
      '  .ch-stage-wrap.ch-menu-mode .ch-touch{display:none}',
      '  .ch-touch{position:relative;inset:auto;display:block;flex:0 0 auto;height:116px;width:100%;pointer-events:auto;background:linear-gradient(180deg,rgba(10,20,52,.94),rgba(6,12,34,.98));border-top:2px solid rgba(120,170,255,.4);box-shadow:inset 0 1px 0 rgba(180,220,255,.18)}',
      '  .ch-touch .ch-joy{left:14px;top:8px;bottom:auto;width:98px;height:98px}',
      '  .ch-touch .ch-tbtns{right:12px;top:50%;bottom:auto;transform:translateY(-50%)}',
      '  body.in-game .ch-stage-wrap{max-width:100%}',
      '  #game-view:fullscreen .ch-stage-wrap,body.game-zoomed .ch-stage-wrap{max-width:100%}',
      '  .ch-menu-grid{grid-template-columns:minmax(0,1fr);gap:6px}',
      '  .ch-menu-right{display:none}',
      '  .ch-hero-space{display:block;height:42vw;min-height:130px;max-height:210px}',
      '  .ch-menu-left{padding:10px 11px 12px;gap:7px}',
      '  .ch-h2{font-size:clamp(24px,7.4vw,36px)}',
      '  .ch-sub{font-size:10px}',
      '  .ch-tile{min-height:40px}',
      '  .ch-tile .n{font-size:13px}',
      '  .ch-startbtn{min-height:50px;font-size:16px}',
      '  .ch-resstats{grid-template-columns:repeat(2,minmax(0,1fr))}',
      '  .ch-resstat b{font-size:16px}',
      '  .ch-restitle{font-size:clamp(24px,7.4vw,34px)}',
      '  .ch-joy{width:104px;height:104px;left:10px;bottom:10px}',
      '  .ch-tbtns{right:8px;bottom:10px;gap:6px}',
      '  .ch-tbtn{width:56px;height:56px}',
      '  .ch-tbtn b{font-size:12.5px}',
      '  .ch-tbtn.gun{width:66px;height:66px}',
      '  .ch-tbtn.gun b{font-size:14px}',
      '}',
      '@media (max-width:480px){',
      '  .ch-tbtn{width:52px;height:52px}',
      '  .ch-tbtn.gun{width:60px;height:60px}',
      '  .ch-joy{width:96px;height:96px}',
      '}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ═══════════════════════════════════════════════════════════════
     드로잉 헬퍼 · 유선형 스텔스 헬기 (코만치 감성 · 각진 부분 없이 곡선 위주)
     ═══════════════════════════════════════════════════════════════ */
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function ell(ctx, x, y, rx, ry) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); }
  function glow(ctx, x, y, r, color, alpha) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save(); ctx.globalAlpha = alpha == null ? 1 : alpha; ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.restore();
  }

  var PAL_PLAYER = { hull: '#3e5870', hull2: '#182434', hi: '#a8d0e8', accent: '#ffb02e', glass: '#8fe6ff', glow: '#ff9a2e', dark: '#0a121e', rotor: 'rgba(236,246,255,0.9)' };
  var PAL_ENEMY_HELI = { hull: '#8a3232', hull2: '#3a1618', hi: '#ffb0a0', accent: '#ffd04a', glass: '#ff9a5a', glow: '#ff5a2e', dark: '#1c0a0c', rotor: 'rgba(255,224,210,0.85)' };
  var PAL_DRONE = { hull: '#7c5a7a', hull2: '#2e2036', hi: '#e0c0e8', accent: '#ff4a4a', glass: '#ffb0a0', glow: '#ff4a3a', dark: '#140c1a', rotor: 'rgba(255,220,230,0.8)' };

  /* 유선형 헬기 본체 — 원점 중심·오른쪽(+x)이 기수. ctx 변환은 호출자가 설정 */
  function drawHeliBody(ctx, o) {
    var p = o.pal || PAL_PLAYER, rot = o.rotor || 0;
    var rotorCol = p.rotor || 'rgba(240,244,255,0.9)';
    var hubX = -2, hubY = -38;
    /* 메인 로터 블러 */
    ctx.save();
    var rg = ctx.createLinearGradient(hubX - 124, 0, hubX + 124, 0);
    rg.addColorStop(0, 'rgba(235,245,255,0)'); rg.addColorStop(0.25, rotorCol); rg.addColorStop(0.5, 'rgba(255,255,255,0.95)'); rg.addColorStop(0.75, rotorCol); rg.addColorStop(1, 'rgba(235,245,255,0)');
    ctx.globalAlpha = 0.3; ctx.fillStyle = rg; ell(ctx, hubX, hubY, 124, 8); ctx.fill();
    /* 회전 블레이드 */
    for (var b = 0; b < 2; b++) {
      var a = rot + b * Math.PI;
      var bx = Math.cos(a) * 118, by = Math.sin(a) * 6.5;
      ctx.globalAlpha = 0.62 - 0.25 * Math.abs(Math.cos(a));
      ctx.beginPath(); ctx.moveTo(hubX, hubY - 1); ctx.lineTo(hubX + bx, hubY + by);
      ctx.strokeStyle = 'rgba(232,246,255,0.9)'; ctx.lineWidth = 3.4; ctx.lineCap = 'round'; ctx.stroke();
    }
    ctx.restore();
    /* 마스트·허브 */
    ctx.fillStyle = p.dark; rr(ctx, hubX - 3.5, hubY - 2, 7, 18, 3); ctx.fill();
    ctx.fillStyle = p.hull; ell(ctx, hubX, hubY - 2, 9, 4.5); ctx.fill();
    ctx.fillStyle = p.hi; ell(ctx, hubX - 2, hubY - 3, 3, 1.5); ctx.fill();

    /* 테일 붐 */
    var g1 = ctx.createLinearGradient(0, -18, 0, 8);
    g1.addColorStop(0, p.hull); g1.addColorStop(1, p.hull2);
    ctx.fillStyle = g1;
    ctx.beginPath();
    ctx.moveTo(-28, -10);
    ctx.bezierCurveTo(-52, -10, -76, -16, -98, -19);
    ctx.lineTo(-100, -9);
    ctx.bezierCurveTo(-78, -5, -52, 2, -28, 8);
    ctx.closePath(); ctx.fill();
    /* 수평 안정판 */
    ctx.fillStyle = p.hull2; rr(ctx, -86, -13, 20, 5, 2.5); ctx.fill();
    /* 꼬리 핀 */
    ctx.fillStyle = p.hull;
    ctx.beginPath();
    ctx.moveTo(-92, -15); ctx.bezierCurveTo(-98, -27, -106, -35, -117, -37);
    ctx.bezierCurveTo(-120, -31, -117, -24, -111, -20); ctx.bezierCurveTo(-104, -15, -100, -9, -98, -7);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = p.accent;
    ctx.beginPath(); ctx.moveTo(-117, -37); ctx.lineTo(-104, -32); ctx.lineTo(-112, -24); ctx.closePath(); ctx.fill();
    /* 덕티드 테일 로터 (페네스트론) */
    ctx.fillStyle = p.dark; ell(ctx, -103, -3, 12, 12); ctx.fill();
    ctx.fillStyle = p.hull2; ell(ctx, -103, -3, 8, 8); ctx.fill();
    ctx.save(); ctx.translate(-103, -3); ctx.rotate(rot * 2.2);
    for (var fb = 0; fb < 4; fb++) {
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = 'rgba(220,240,255,0.55)';
      ctx.beginPath(); ctx.moveTo(0, -1.2); ctx.lineTo(7.5, 0); ctx.lineTo(0, 1.2); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = p.hi; ctx.globalAlpha = 0.55; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(-103, -3, 11, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;

    /* 엔진 배기 */
    ctx.fillStyle = p.dark; rr(ctx, -42, -9, 12, 9, 3.5); ctx.fill();
    var ex = ctx.createRadialGradient(-37, -4, 0, -37, -4, 6);
    ex.addColorStop(0, 'rgba(255,220,150,0.95)'); ex.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = ex; ell(ctx, -37, -4, 6, 5); ctx.fill();

    /* 기체 (물방울형 유선 실루엣) */
    var bodyPath = function () {
      ctx.beginPath();
      ctx.moveTo(82, 4);
      ctx.bezierCurveTo(80, -5, 70, -12, 56, -15);
      ctx.bezierCurveTo(40, -23, 16, -25, -4, -21);
      ctx.bezierCurveTo(-18, -18, -30, -12, -38, -6);
      ctx.lineTo(-38, 7);
      ctx.bezierCurveTo(-26, 13, -2, 17, 22, 17);
      ctx.bezierCurveTo(44, 17, 62, 15, 72, 11);
      ctx.bezierCurveTo(78, 9, 82, 7, 82, 4);
      ctx.closePath();
    };
    var gb = ctx.createLinearGradient(0, -26, 0, 18);
    gb.addColorStop(0, p.hi); gb.addColorStop(0.34, p.hull); gb.addColorStop(1, p.hull2);
    bodyPath(); ctx.fillStyle = gb; ctx.fill();
    /* 상단 하이라이트 */
    ctx.save(); ctx.globalAlpha = 0.45; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(70, -11); ctx.bezierCurveTo(48, -20, 18, -23, -4, -19); ctx.stroke(); ctx.restore();

    /* 콕핏 캐노피 (유리 반사) */
    var glassPath = function () {
      ctx.beginPath();
      ctx.moveTo(61, -13);
      ctx.bezierCurveTo(48, -22, 26, -24, 12, -20);
      ctx.bezierCurveTo(8, -12, 11, -6, 18, -4);
      ctx.lineTo(56, -4);
      ctx.bezierCurveTo(60, -6, 63, -9, 61, -13);
      ctx.closePath();
    };
    var gg = ctx.createLinearGradient(58, -24, 18, -4);
    gg.addColorStop(0, '#ffffff'); gg.addColorStop(0.22, p.glass); gg.addColorStop(1, 'rgba(8,38,74,0.96)');
    glassPath(); ctx.fillStyle = gg; ctx.fill();
    ctx.strokeStyle = 'rgba(6,16,30,0.8)'; ctx.lineWidth = 1.6; glassPath(); ctx.stroke();
    ctx.save(); ctx.globalAlpha = 0.85; ctx.fillStyle = '#ffffff';
    ctx.translate(32, -15); ctx.rotate(-0.28); ell(ctx, 0, 0, 10, 2.2); ctx.fill();
    ctx.globalAlpha = 0.6; ell(ctx, 18, -1.5, 3.4, 1.2); ctx.fill();
    ctx.restore();
    /* 조종석 실루엣 */
    ctx.save(); ctx.globalAlpha = 0.55; ctx.fillStyle = '#0c2238';
    ell(ctx, 46, -11, 6, 4.5); ctx.fill(); ctx.restore();

    /* 엔진 흡기구 */
    ctx.fillStyle = p.dark; ctx.globalAlpha = 0.8; rr(ctx, -4, -17, 18, 5.5, 2.7); ctx.fill(); ctx.globalAlpha = 1;

    /* 스터브 윙 + 미사일 포드 */
    var gw = ctx.createLinearGradient(0, 0, 0, 17);
    gw.addColorStop(0, p.hull); gw.addColorStop(1, p.hull2);
    ctx.fillStyle = gw;
    ctx.beginPath();
    ctx.moveTo(2, 0); ctx.bezierCurveTo(14, 2, 28, 8, 42, 10);
    ctx.bezierCurveTo(48, 11, 48, 17, 40, 17); ctx.bezierCurveTo(24, 16, 8, 12, -6, 9);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = p.accent; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.globalAlpha = 0.95;
    ctx.beginPath(); ctx.moveTo(5, 3); ctx.bezierCurveTo(16, 5, 28, 9, 38, 11); ctx.stroke(); ctx.globalAlpha = 1;
    /* 포드 */
    ctx.fillStyle = p.dark; rr(ctx, 12, 9, 30, 9.5, 4.7); ctx.fill();
    ctx.fillStyle = p.hull; rr(ctx, 14, 10, 24, 3, 1.5); ctx.fill();
    ctx.fillStyle = '#ffd27a'; ell(ctx, 43, 12, 3.2, 2.2); ctx.fill(); ell(ctx, 43, 16, 3.2, 2.2); ctx.fill();

    /* 기수 센서 */
    ctx.fillStyle = p.dark; ell(ctx, 72, 0, 8, 5); ctx.fill();
    ctx.fillStyle = p.glass; ell(ctx, 75, 0, 3, 2); ctx.fill();

    /* 착륙 스키드 */
    ctx.strokeStyle = p.dark; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(24, 17); ctx.lineTo(21, 25); ctx.lineTo(50, 25); ctx.moveTo(46, 17); ctx.lineTo(49, 24); ctx.stroke();

    /* 기관포 터렛 */
    ctx.fillStyle = p.dark; ell(ctx, 56, 16, 8, 7); ctx.fill();
    ctx.fillStyle = p.hull; ell(ctx, 56, 15, 4.5, 4); ctx.fill();
    ctx.fillStyle = p.dark; rr(ctx, 60, 13.5, 26, 4.8, 2.4); ctx.fill();
    ctx.fillStyle = p.accent; rr(ctx, 82, 13, 6, 5.8, 2); ctx.fill();

    /* 액센트 스트라이프 + 엠블럼 */
    ctx.strokeStyle = p.accent; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.globalAlpha = 0.92;
    ctx.beginPath(); ctx.moveTo(-24, 8); ctx.bezierCurveTo(6, 12, 40, 12, 68, 6); ctx.stroke(); ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,255,255,0.88)'; ctx.beginPath(); ctx.arc(-6, 1, 6, 0, TAU); ctx.fill();
    ctx.fillStyle = p.hull2; ctx.beginPath(); ctx.moveTo(-6, -3.4); ctx.lineTo(-2.6, 2.8); ctx.lineTo(-6, 1.2); ctx.lineTo(-9.4, 2.8); ctx.closePath(); ctx.fill();

    /* 총구 화염 */
    if (o.gunGlow > 0) {
      var mg = ctx.createRadialGradient(90, 15.5, 0, 90, 15.5, 22 * o.gunGlow);
      mg.addColorStop(0, 'rgba(255,248,200,0.95)'); mg.addColorStop(0.4, 'rgba(255,180,60,0.75)'); mg.addColorStop(1, 'rgba(255,90,20,0)');
      ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(90, 15.5, 22 * o.gunGlow, 0, TAU); ctx.fill();
    }
    /* 부스트 화염 */
    if (o.boost > 0) {
      var bl = 46 * o.boost + Math.sin(rot * 7) * 5;
      var fg = ctx.createLinearGradient(-44, 0, -44 - bl, 0);
      fg.addColorStop(0, 'rgba(255,255,220,0.95)'); fg.addColorStop(0.4, 'rgba(255,170,60,0.85)'); fg.addColorStop(1, 'rgba(255,60,20,0)');
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.moveTo(-42, -8); ctx.lineTo(-42 - bl, -4); ctx.lineTo(-42, 0); ctx.closePath(); ctx.fill();
    }
    /* 피격 플래시 */
    if (o.flash > 0) {
      ctx.save(); ctx.globalAlpha = Math.min(0.85, o.flash); ctx.fillStyle = '#ffffff';
      bodyPath(); ctx.fill(); ctx.restore();
    }
  }

  function drawPlayerHeli(ctx, o) {
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.scale(o.s * (o.facing || 1), o.s);
    ctx.rotate(o.tilt || 0);
    drawHeliBody(ctx, o);
    ctx.restore();
  }

  /* ═══════════════════════════════════════════════════════════════
     적 유닛 v2 — 겹겹 장갑 · 금속 하이라이트 · 발광 센서 · 로봇 메카
     ═══════════════════════════════════════════════════════════════ */
  var OUT_C = 'rgba(8,10,18,0.92)';

  function drawGroundUnit(ctx, kind, x, yB, s, aim, t, flash, dead, facing) {
    ctx.save();
    ctx.translate(x, yB);
    ctx.scale(s, s);
    facing = facing || 1;
    var ST = { a: '#aab6cc', b: '#5c6884', c: '#2a3144', d: '#12161f', acc: '#ff6a3a', eye: '#ff3a2a', glowc: '#ffb03a' };
    if (kind === 'turret') {
      /* 장갑 기초 + 모래주머니 */
      ctx.fillStyle = '#6c5f50'; ell(ctx, 0, -6, 50, 14); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = '#8a7a62'; rr(ctx, -44, -14, 22, 12, 6); ctx.fill(); rr(ctx, 22, -14, 22, 12, 6); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 2; rr(ctx, -44, -14, 22, 12, 6); ctx.stroke(); rr(ctx, 22, -14, 22, 12, 6); ctx.stroke();
      /* 강철 회전 베이스 */
      var gb = ctx.createLinearGradient(0, -22, 0, -4); gb.addColorStop(0, ST.a); gb.addColorStop(0.5, ST.b); gb.addColorStop(1, ST.c);
      ctx.fillStyle = gb; rr(ctx, -34, -22, 68, 16, 7); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; rr(ctx, -30, -20, 60, 3, 1.5); ctx.fill();
      ctx.fillStyle = ST.acc; ctx.globalAlpha = 0.85; rr(ctx, -24, -13, 12, 4, 2); ctx.fill(); rr(ctx, 12, -13, 12, 4, 2); ctx.fill(); ctx.globalAlpha = 1;
      /* 포탑 돔 (겹겹 장갑) */
      var gd = ctx.createLinearGradient(-10, -56, 12, -18); gd.addColorStop(0, '#eef4ff'); gd.addColorStop(0.3, ST.a); gd.addColorStop(0.75, ST.b); gd.addColorStop(1, '#232a3c');
      ctx.fillStyle = gd; ell(ctx, 0, -34, 28, 20); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.30)'; ell(ctx, -6, -43, 18, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(20,26,40,0.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, -34, 19, 12, 0, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      ctx.fillStyle = ST.c; rr(ctx, -30, -36, 8, 16, 3); ctx.fill(); rr(ctx, 22, -36, 8, 16, 3); ctx.fill();
      /* 쌍열 포신 */
      ctx.save(); ctx.translate(0, -36); ctx.rotate(clamp(aim, -2.9, -0.2) + Math.PI);
      ctx.fillStyle = ST.d; rr(ctx, 4, -11, 50, 7, 3.5); ctx.fill(); rr(ctx, 4, 3, 50, 7, 3.5); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = ST.a; rr(ctx, 14, -10, 26, 2, 1); ctx.fill(); rr(ctx, 14, 4, 26, 2, 1); ctx.fill();
      ctx.fillStyle = ST.acc; rr(ctx, 46, -12, 10, 9, 2.5); ctx.fill(); rr(ctx, 46, 2, 10, 9, 2.5); ctx.fill();
      ctx.fillStyle = '#fff0c0'; rr(ctx, 52, -9, 3, 3, 1); ctx.fill(); rr(ctx, 52, 5, 3, 3, 1); ctx.fill();
      ctx.restore();
      /* 발광 붉은 센서 */
      glow(ctx, 0, -42, 14, ST.eye, 0.6);
      ctx.fillStyle = '#2a0a10'; rr(ctx, -9, -44, 18, 6, 3); ctx.fill();
      ctx.fillStyle = '#ffd0c0'; rr(ctx, -6, -43, 12, 4, 2); ctx.fill();
    } else if (kind === 'tank') {
      /* 무한궤도 */
      ctx.fillStyle = ST.d; rr(ctx, -60, -20, 120, 20, 10); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.fillStyle = ST.c; rr(ctx, -54, -16, 108, 12, 6); ctx.fill();
      for (var w = 0; w < 5; w++) {
        var wx0 = -42 + w * 21, wr = w === 2 ? 7.5 : 6;
        ctx.fillStyle = ST.b; ctx.beginPath(); ctx.arc(wx0, -9, wr, 0, TAU); ctx.fill();
        ctx.strokeStyle = OUT_C; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = ST.d; ctx.beginPath(); ctx.arc(wx0, -9, wr * 0.42, 0, TAU); ctx.fill();
      }
      /* 차체 */
      var gh = ctx.createLinearGradient(0, -42, 0, -10); gh.addColorStop(0, '#e6eefc'); gh.addColorStop(0.3, ST.a); gh.addColorStop(0.7, ST.b); gh.addColorStop(1, '#1f2534');
      ctx.fillStyle = gh; rr(ctx, -52, -38, 104, 24, 8); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 3; ctx.stroke();
      /* 반응장갑 블록 */
      ctx.fillStyle = ST.c; rr(ctx, -46, -34, 18, 12, 3); ctx.fill(); rr(ctx, -24, -34, 18, 12, 3); ctx.fill(); rr(ctx, 30, -34, 18, 12, 3); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.4; rr(ctx, -46, -34, 18, 12, 3); ctx.stroke(); rr(ctx, -24, -34, 18, 12, 3); ctx.stroke(); rr(ctx, 30, -34, 18, 12, 3); ctx.stroke();
      ctx.fillStyle = ST.acc; ctx.globalAlpha = 0.9; rr(ctx, -44, -22, 88, 4, 2); ctx.fill(); ctx.globalAlpha = 1;
      /* 포탑 */
      var gt = ctx.createLinearGradient(-20, -54, 10, -28); gt.addColorStop(0, '#f2f7ff'); gt.addColorStop(0.4, ST.a); gt.addColorStop(1, '#2a3348');
      ctx.fillStyle = gt; ell(ctx, -6, -46, 27, 15); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = ST.d; ell(ctx, -10, -49, 10, 5); ctx.fill();
      ctx.save(); ctx.translate(-6, -46); ctx.rotate(clamp(aim, -2.9, -0.2) + Math.PI);
      ctx.fillStyle = ST.c; rr(ctx, 6, -4.5, 58, 9, 4); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = ST.a; rr(ctx, 12, -3, 44, 2, 1); ctx.fill();
      ctx.fillStyle = ST.d; rr(ctx, 56, -7, 10, 14, 3); ctx.fill();
      ctx.fillStyle = ST.acc; rr(ctx, 64, -6, 4, 12, 2); ctx.fill();
      ctx.restore();
      ctx.fillStyle = ST.d; rr(ctx, 18, -54, 12, 6, 2); ctx.fill();
      ctx.strokeStyle = ST.c; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(34, -38); ctx.lineTo(40, -60); ctx.stroke();
      ctx.fillStyle = (Math.sin(t * 6) > 0) ? '#ff6a5a' : '#6a1c1c'; ctx.beginPath(); ctx.arc(40, -62, 3, 0, TAU); ctx.fill();
      glow(ctx, 8, -50, 12, ST.eye, 0.6); ctx.fillStyle = '#ffe0d0'; ctx.beginPath(); ctx.arc(10, -50, 3.2, 0, TAU); ctx.fill();
    } else if (kind === 'truck') {
      ctx.fillStyle = ST.d; rr(ctx, -52, -22, 104, 14, 7); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.6; ctx.stroke();
      for (var w2 = 0; w2 < 4; w2++) {
        ctx.fillStyle = ST.c; ctx.beginPath(); ctx.arc(-36 + w2 * 24, -10, 9, 0, TAU); ctx.fill();
        ctx.strokeStyle = OUT_C; ctx.lineWidth = 1.8; ctx.stroke();
        ctx.fillStyle = ST.b; ctx.beginPath(); ctx.arc(-36 + w2 * 24, -10, 3.6, 0, TAU); ctx.fill();
      }
      /* 장갑 캡 */
      var gc = ctx.createLinearGradient(0, -46, 0, -16); gc.addColorStop(0, '#e6eefc'); gc.addColorStop(0.35, ST.a); gc.addColorStop(1, '#2a3348');
      ctx.fillStyle = gc; rr(ctx, -54, -46, 40, 28, 9); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#7fe0ff'; ctx.globalAlpha = 0.9; rr(ctx, -49, -42, 22, 11, 4); ctx.fill(); ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(10,20,40,0.7)'; ctx.lineWidth = 1.6; rr(ctx, -49, -42, 22, 11, 4); ctx.stroke();
      ctx.fillStyle = ST.acc; rr(ctx, -52, -20, 38, 4, 2); ctx.fill();
      /* 대형 미사일 발사대 (2×2) */
      ctx.save(); ctx.translate(10, -26); ctx.rotate(-0.42);
      ctx.fillStyle = ST.c; rr(ctx, -18, -28, 54, 32, 7); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = ST.b; rr(ctx, -13, -24, 44, 11, 4); ctx.fill(); rr(ctx, -13, -10, 44, 11, 4); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5; rr(ctx, -13, -24, 44, 11, 4); ctx.stroke(); rr(ctx, -13, -10, 44, 11, 4); ctx.stroke();
      for (var mj = 0; mj < 2; mj++) {
        var my = -18.5 + mj * 14;
        ctx.fillStyle = '#ff6a3a'; ctx.beginPath(); ctx.arc(-14, my, 4.4, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff0c0'; ctx.beginPath(); ctx.arc(-14, my, 1.8, 0, TAU); ctx.fill();
        glow(ctx, -14, my, 10, '#ff7a3a', 0.5);
      }
      ctx.restore();
      glow(ctx, -34, -40, 10, ST.eye, 0.45);
    } else if (kind === 'radar') {
      var gr = ctx.createLinearGradient(0, -42, 0, 0); gr.addColorStop(0, '#e6eefc'); gr.addColorStop(0.3, ST.a); gr.addColorStop(1, '#20283a');
      rr(ctx, -46, -40, 92, 40, 12); ctx.fillStyle = gr; ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = ST.d; rr(ctx, -32, -30, 36, 13, 5); ctx.fill();
      ctx.fillStyle = '#5ae8ff'; ctx.globalAlpha = 0.85 + 0.15 * Math.sin(t * 5); rr(ctx, -29, -27, 14, 3, 1.5); ctx.fill(); ctx.globalAlpha = 1;
      ctx.fillStyle = ST.acc; rr(ctx, -29, -21, 24, 3, 1.5); ctx.fill(); rr(ctx, 14, -32, 22, 6, 3); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.3)'; rr(ctx, -42, -37, 84, 3, 1.5); ctx.fill();
      ctx.fillStyle = ST.c; rr(ctx, -5, -70, 10, 32, 3); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = ST.a; rr(ctx, -2.5, -68, 3, 28, 1.5); ctx.fill();
      ctx.save(); ctx.translate(0, -72); ctx.rotate(Math.sin(t * 1.4) * 0.55);
      var gd2 = ctx.createLinearGradient(0, -20, 0, 18); gd2.addColorStop(0, '#ffffff'); gd2.addColorStop(0.5, '#bcd0ec'); gd2.addColorStop(1, '#5c7094');
      ctx.fillStyle = gd2; ell(ctx, 0, 0, 36, 12); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.fillStyle = 'rgba(16,26,46,0.65)'; ell(ctx, 0, 1, 25, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(0, 0, 30, 9, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      ctx.fillStyle = ST.c; rr(ctx, -3, -24, 6, 24, 2.5); ctx.fill();
      ctx.fillStyle = '#ff6a4a'; ctx.beginPath(); ctx.arc(0, -26, 3.8, 0, TAU); ctx.fill();
      ctx.restore();
      var blink = 0.4 + 0.6 * Math.abs(Math.sin(t * 4));
      glow(ctx, 0, -60, 16, '#ff4a3a', 0.55 * blink); ctx.fillStyle = 'rgba(255,120,100,' + blink + ')'; ctx.beginPath(); ctx.arc(0, -60, 3.4, 0, TAU); ctx.fill();
    } else if (kind === 'bunker') {
      var gb2 = ctx.createLinearGradient(0, -46, 0, 0); gb2.addColorStop(0, '#f0f4ff'); gb2.addColorStop(0.3, ST.a); gb2.addColorStop(1, '#20283a');
      ctx.beginPath(); ctx.moveTo(-56, 0); ctx.lineTo(-48, -34); ctx.lineTo(-22, -46); ctx.lineTo(30, -46); ctx.lineTo(54, -30); ctx.lineTo(58, 0); ctx.closePath();
      ctx.fillStyle = gb2; ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = ST.c; rr(ctx, -38, -30, 30, 10, 3); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = ST.acc; ctx.globalAlpha = 0.9; rr(ctx, -48, -8, 104, 5, 2.5); ctx.fill(); ctx.globalAlpha = 1;
      ctx.save(); ctx.translate(6, -34); ctx.rotate(clamp(aim, -2.9, -0.2) + Math.PI);
      ctx.fillStyle = ST.d; rr(ctx, 4, -7, 54, 14, 5); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.fillStyle = ST.a; rr(ctx, 10, -5, 40, 3, 1.5); ctx.fill();
      ctx.fillStyle = ST.c; rr(ctx, 50, -10, 14, 20, 4); ctx.fill();
      ctx.fillStyle = ST.acc; rr(ctx, 60, -8, 6, 16, 2); ctx.fill();
      ctx.restore();
      ctx.fillStyle = gb2; ell(ctx, 0, -34, 26, 15); ctx.fill(); ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.8; ctx.stroke();
      ctx.fillStyle = '#1a2234'; rr(ctx, 26, -42, 16, 9, 3); ctx.fill();
      glow(ctx, 34, -37, 10, ST.eye, 0.65); ctx.fillStyle = '#ffe0d0'; ctx.beginPath(); ctx.arc(34, -37, 3.2, 0, TAU); ctx.fill();
      ctx.fillStyle = '#8a7a62'; rr(ctx, -62, -12, 18, 11, 5); ctx.fill(); rr(ctx, 46, -12, 18, 11, 5); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 2; rr(ctx, -62, -12, 18, 11, 5); ctx.stroke(); rr(ctx, 46, -12, 18, 11, 5); ctx.stroke();
    } else if (kind === 'mech') {
      /* ── 보행 메카 로봇: 중장갑 토르소 + 관절 다리 + 붉은 바이저 + 쌍열 숄더 캐논 + 팔 캐논 ── */
      ctx.save(); ctx.scale(facing, 1);
      var localAim = facing > 0 ? aim : (Math.PI - aim);
      var wa = t * 5.2;
      var hipY = -54;
      /* 그림자 */
      ctx.fillStyle = 'rgba(0,0,0,0.28)'; ell(ctx, 0, -2, 40, 8); ctx.fill();
      /* 다리 그리기 함수 */
      var drawLeg = function (hipX, footX, lift, near) {
        var kneeX = (hipX + footX) / 2 + 10, kneeY = hipY + 18 - lift * 0.5, footY = -5 - lift;
        var lw = near ? 1 : 0.82;
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.strokeStyle = OUT_C; ctx.lineWidth = 15 * lw; ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(kneeX, kneeY); ctx.stroke();
        ctx.strokeStyle = near ? '#7c8aa6' : '#4a5370'; ctx.lineWidth = 10 * lw; ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(kneeX, kneeY); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2.6 * lw; ctx.beginPath(); ctx.moveTo(hipX - 2, hipY + 2); ctx.lineTo(kneeX - 2, kneeY - 2); ctx.stroke();
        ctx.strokeStyle = OUT_C; ctx.lineWidth = 14 * lw; ctx.beginPath(); ctx.moveTo(kneeX, kneeY); ctx.lineTo(footX, footY); ctx.stroke();
        ctx.strokeStyle = near ? '#a8b4cc' : '#5c6684'; ctx.lineWidth = 9 * lw; ctx.beginPath(); ctx.moveTo(kneeX, kneeY); ctx.lineTo(footX, footY); ctx.stroke();
        ctx.strokeStyle = ST.acc; ctx.lineWidth = 2.4 * lw; ctx.beginPath(); ctx.moveTo(kneeX + 1, kneeY + 4); ctx.lineTo(footX, footY - 4); ctx.stroke();
        /* 무릎 장갑 */
        ctx.fillStyle = near ? '#c8d2e8' : '#6a7692'; ell(ctx, kneeX, kneeY, 8 * lw, 7 * lw); ctx.fill();
        ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.2 * lw; ctx.stroke();
        /* 발 */
        ctx.fillStyle = near ? '#2a3144' : '#1a2030'; rr(ctx, footX - 14, footY - 6, 30, 11, 4); ctx.fill();
        ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.2; ctx.stroke();
        ctx.fillStyle = ST.acc; ctx.globalAlpha = 0.8; rr(ctx, footX + 6, footY - 4, 8, 3, 1.5); ctx.fill(); ctx.globalAlpha = 1;
      };
      /* 뒷다리 → 몸통 → 앞다리 */
      drawLeg(-10, -14 + Math.sin(wa + Math.PI) * 13, Math.max(0, Math.sin(wa + Math.PI + 1.2)) * 8, false);
      /* 몸통 (겹겹 장갑) */
      var gt2 = ctx.createLinearGradient(-20, -100, 24, -46); gt2.addColorStop(0, '#f4f8ff'); gt2.addColorStop(0.28, '#b4c0d8'); gt2.addColorStop(0.68, '#55607c'); gt2.addColorStop(1, '#1a2032');
      ctx.fillStyle = gt2; rr(ctx, -28, -98, 56, 46, 13); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 3.2; ctx.stroke();
      /* 가슴 장갑판 */
      ctx.fillStyle = 'rgba(20,26,42,0.75)'; rr(ctx, -16, -90, 34, 22, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1.8; rr(ctx, -16, -90, 34, 22, 7); ctx.stroke();
      /* 에너지 코어 */
      var cp = 0.7 + 0.3 * Math.sin(t * 7);
      glow(ctx, 1, -79, 16, '#ff7a3a', 0.8 * cp); ctx.fillStyle = '#fff0d0'; ctx.beginPath(); ctx.arc(1, -79, 5, 0, TAU); ctx.fill();
      /* 배기 벤트 */
      ctx.fillStyle = '#141824'; rr(ctx, -30, -72, 8, 16, 3); ctx.fill();
      glow(ctx, -33, -64, 10, '#ff9a3a', 0.6); ctx.fillStyle = '#ffd27a'; rr(ctx, -30, -66, 5, 3, 1); ctx.fill(); rr(ctx, -30, -60, 5, 3, 1); ctx.fill();
      /* 머리 + 붉은 바이저 */
      ctx.fillStyle = '#8c98b4'; rr(ctx, 2, -112, 24, 15, 6); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.fillStyle = '#200a10'; rr(ctx, 8, -107, 17, 5.5, 2.5); ctx.fill();
      glow(ctx, 16, -104, 14, '#ff3a2a', 0.85);
      ctx.fillStyle = '#ffd8cc'; rr(ctx, 10, -106, 13, 3.6, 1.8); ctx.fill();
      /* 어깨 폴드론 */
      ctx.fillStyle = gt2; rr(ctx, -36, -100, 20, 20, 7); ctx.fill(); ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.fillStyle = gt2; rr(ctx, 18, -102, 20, 20, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = ST.acc; rr(ctx, -34, -88, 16, 3.4, 1.7); ctx.fill(); rr(ctx, 20, -90, 16, 3.4, 1.7); ctx.fill();
      /* 쌍열 숄더 캐논 */
      var drawBarrel = function (bx0, by0, len, w, glowV) {
        ctx.save(); ctx.translate(bx0, by0); ctx.rotate(localAim);
        ctx.fillStyle = '#161b28'; rr(ctx, 0, -w / 2, len, w, w * 0.4); ctx.fill();
        ctx.strokeStyle = OUT_C; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#c8d2e8'; rr(ctx, 0, -w / 2 + 1, len * 0.6, 1.8, 1); ctx.fill();
        ctx.fillStyle = ST.acc; rr(ctx, len - 7, -w / 2 - 1.5, 8, w + 3, 2); ctx.fill();
        if (glowV > 0) { var mg2 = ctx.createRadialGradient(len + 4, 0, 0, len + 4, 0, 22 * glowV); mg2.addColorStop(0, 'rgba(255,248,200,0.95)'); mg2.addColorStop(0.4, 'rgba(255,170,60,0.75)'); mg2.addColorStop(1, 'rgba(255,90,20,0)'); ctx.fillStyle = mg2; ctx.beginPath(); ctx.arc(len + 4, 0, 22 * glowV, 0, TAU); ctx.fill(); }
        ctx.restore();
      };
      drawBarrel(26, -96, 36, 8, 0);
      drawBarrel(-32, -94, 34, 8, 0);
      /* 팔 + 팔 캐논 (조준 회전) */
      ctx.fillStyle = gt2; rr(ctx, 18, -84, 16, 22, 6); ctx.fill(); ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.4; ctx.stroke();
      drawBarrel(30, -70, 40, 9, 0);
      if (flash > 0) { ctx.save(); ctx.globalAlpha = Math.min(0.55, flash * 0.55); ctx.fillStyle = '#ffffff'; rr(ctx, -28, -112, 70, 112, 14); ctx.fill(); ctx.restore(); }
      ctx.restore();
      if (flash > 0) glow(ctx, 0, -64, 78, '#ffffff', Math.min(0.55, flash * 0.6));
    } else if (kind === 'walker') {
      /* ── 4족 시즈 워커: 장갑 돔 + 거미 다리 4개 + 쌍열 포탑 + 발광 코어 ── */
      ctx.save(); ctx.scale(facing, 1);
      var localAim2 = facing > 0 ? aim : (Math.PI - aim);
      var wp = t * 3.4;
      ctx.fillStyle = 'rgba(0,0,0,0.28)'; ell(ctx, 0, -3, 62, 10); ctx.fill();
      var drawSpiderLeg = function (hipX, hipY, footX, footY, kneeX, kneeY, near) {
        var lw = near ? 1 : 0.84;
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.strokeStyle = OUT_C; ctx.lineWidth = 13 * lw; ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(kneeX, kneeY); ctx.lineTo(footX, footY); ctx.stroke();
        ctx.strokeStyle = near ? '#8c98b4' : '#4e5876'; ctx.lineWidth = 8 * lw; ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(kneeX, kneeY); ctx.lineTo(footX, footY); ctx.stroke();
        ctx.strokeStyle = ST.acc; ctx.globalAlpha = 0.9; ctx.lineWidth = 2.2 * lw; ctx.beginPath(); ctx.moveTo(kneeX, kneeY); ctx.lineTo(footX, footY - 2); ctx.stroke(); ctx.globalAlpha = 1;
        ctx.fillStyle = near ? '#d0d8ec' : '#6a7692'; ell(ctx, kneeX, kneeY, 7 * lw, 7 * lw); ctx.fill(); ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.2 * lw; ctx.stroke();
        ctx.fillStyle = '#1a2030'; ell(ctx, footX, footY, 8 * lw, 4 * lw); ctx.fill();
      };
      /* 먼 다리 (뒤쪽) */
      drawSpiderLeg(-24, -70, -64 + Math.sin(wp + Math.PI) * 8, -2 - Math.max(0, Math.sin(wp + Math.PI)) * 6, -56, -98, false);
      drawSpiderLeg(24, -70, 64 + Math.sin(wp) * 8, -2 - Math.max(0, Math.sin(wp)) * 6, 58, -100, false);
      /* 다리 (가까운 쪽) */
      drawSpiderLeg(-20, -64, -46 + Math.sin(wp) * 9, -2 - Math.max(0, Math.sin(wp)) * 7, -42, -92, true);
      drawSpiderLeg(20, -64, 46 + Math.sin(wp + Math.PI) * 9, -2 - Math.max(0, Math.sin(wp + Math.PI)) * 7, 44, -94, true);
      /* 장갑 돔 몸통 */
      var gw2 = ctx.createLinearGradient(-40, -106, 30, -50); gw2.addColorStop(0, '#f4f8ff'); gw2.addColorStop(0.28, '#b4c0d8'); gw2.addColorStop(0.66, '#55607c'); gw2.addColorStop(1, '#161c2c');
      ell(ctx, 0, -80, 48, 28); ctx.fillStyle = gw2; ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 3.4; ctx.stroke();
      ctx.strokeStyle = 'rgba(20,26,42,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, -80, 34, 18, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.3)'; ell(ctx, -12, -96, 22, 6); ctx.fill();
      /* 중앙 에너지 코어 */
      var cp2 = 0.65 + 0.35 * Math.sin(t * 6);
      glow(ctx, 0, -78, 30, '#ff6a2e', 0.85 * cp2);
      ctx.fillStyle = '#fff2d0'; ctx.beginPath(); ctx.arc(0, -78, 9, 0, TAU); ctx.fill();
      ctx.strokeStyle = ST.acc; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(0, -78, 15, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -78, 20, t * 2, t * 2 + 2.4); ctx.stroke();
      /* 상부 포탑 + 쌍열 캐논 */
      ctx.fillStyle = '#8c98b4'; rr(ctx, -24, -116, 48, 20, 8); ctx.fill(); ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.8; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.3)'; rr(ctx, -20, -113, 40, 3, 1.5); ctx.fill();
      ctx.save(); ctx.translate(4, -106); ctx.rotate(localAim2);
      ctx.fillStyle = '#161b28'; rr(ctx, 0, -10, 46, 7, 3); ctx.fill(); rr(ctx, 0, 3, 46, 7, 3); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = ST.acc; rr(ctx, 42, -11.5, 8, 9, 2.5); ctx.fill(); rr(ctx, 42, 1.5, 8, 9, 2.5); ctx.fill();
      if (flash > 0) { /* noop */ }
      ctx.restore();
      /* 앞쪽 발광 눈 + 안테나 */
      glow(ctx, 36, -74, 14, '#ff3a2a', 0.8);
      ctx.fillStyle = '#ffe0d0'; ctx.beginPath(); ctx.arc(36, -74, 4, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#2a3144'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-16, -112); ctx.lineTo(-22, -132); ctx.stroke();
      ctx.fillStyle = (Math.sin(t * 5) > 0) ? '#ff6a5a' : '#5a1a1a'; ctx.beginPath(); ctx.arc(-22, -134, 3.4, 0, TAU); ctx.fill();
      if (flash > 0) { ctx.save(); ctx.globalAlpha = Math.min(0.55, flash * 0.55); ctx.fillStyle = '#ffffff'; ell(ctx, 0, -78, 52, 34); ctx.fill(); ctx.restore(); }
      ctx.restore();
      if (flash > 0) glow(ctx, 0, -70, 96, '#ffffff', Math.min(0.55, flash * 0.6));
    }
    if (flash > 0) { glow(ctx, 0, -28, 70, '#ffffff', Math.min(0.6, flash * 0.7)); }
    ctx.restore();
  }

  function drawDroneArt(ctx, o) {
    var p = PAL_DRONE, rot = o.rotor || 0;
    ctx.save(); ctx.translate(o.x, o.y); ctx.scale(o.s * (o.facing || -1), o.s);
    /* 로터 덕트 링 */
    ctx.save(); ctx.globalAlpha = 0.30; ctx.fillStyle = p.rotor; ell(ctx, 0, -13, 30, 5); ctx.fill();
    ctx.globalAlpha = 0.75; ctx.strokeStyle = 'rgba(255,214,230,.9)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-25 * Math.cos(rot), -13); ctx.lineTo(25 * Math.cos(rot), -13); ctx.stroke(); ctx.restore();
    ctx.fillStyle = '#12141f'; rr(ctx, -22, -17, 44, 4, 2); ctx.fill();
    ctx.fillStyle = p.dark; rr(ctx, -3, -15, 6, 8, 2); ctx.fill();
    /* 각진 장갑 몸체 */
    var g = ctx.createLinearGradient(0, -14, 0, 14); g.addColorStop(0, '#f2e4fa'); g.addColorStop(0.3, p.hull); g.addColorStop(0.8, p.hull2); g.addColorStop(1, '#1a1024');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(30, 1); ctx.lineTo(17, -9); ctx.lineTo(-8, -12); ctx.lineTo(-26, -6); ctx.lineTo(-30, 0); ctx.lineTo(-26, 6); ctx.lineTo(-8, 12); ctx.lineTo(17, 9); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.stroke();
    /* 날개 핀 + 스러스터 */
    ctx.fillStyle = p.hull2; ctx.beginPath(); ctx.moveTo(-6, -10); ctx.lineTo(-22, -20); ctx.lineTo(-2, -12); ctx.closePath(); ctx.fill(); ctx.strokeStyle = OUT_C; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-6, 10); ctx.lineTo(-22, 20); ctx.lineTo(-2, 12); ctx.closePath(); ctx.fill(); ctx.stroke();
    /* 캐노피 + 붉은 눈 */
    ctx.fillStyle = 'rgba(255,240,230,0.35)'; ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(14, -6); ctx.lineTo(8, -2); ctx.lineTo(16, 3); ctx.closePath(); ctx.fill();
    glow(ctx, 13, -1, 14, p.glow, 0.8); ctx.fillStyle = '#ffe0d0'; ctx.beginPath(); ctx.arc(14, -1, 3, 0, TAU); ctx.fill();
    /* 추진 불꽃 */
    glow(ctx, -28, 0, 12, '#ff6a9a', 0.6 + 0.3 * Math.sin(rot * 3)); ctx.fillStyle = 'rgba(255,200,220,.85)'; ctx.beginPath(); ctx.moveTo(-26, -3); ctx.lineTo(-36 - Math.sin(rot) * 2, 0); ctx.lineTo(-26, 3); ctx.closePath(); ctx.fill();
    if (o.flash > 0) { ctx.globalAlpha = Math.min(0.8, o.flash); ctx.fillStyle = '#fff'; ell(ctx, 0, 0, 26, 12); ctx.fill(); ctx.globalAlpha = 1; }
    ctx.restore();
  }

  /* 비행 전투 로봇 (호버 메카 · 배틀 드론봇) — 각진 장갑 + 회전 에너지 코어 + 추진 불꽃 */
  var PAL_HOVERBOT = { hull: '#7a86a8', hull2: '#333c5c', hi: '#dfe8ff', accent: '#b47aff', glass: '#ff8ab0', glow: '#b47aff', dark: '#10142a' };
  function drawHoverBotArt(ctx, o) {
    var p = PAL_HOVERBOT, rot = o.rotor || 0, t = o.t || 0;
    ctx.save(); ctx.translate(o.x, o.y); ctx.scale(o.s * (o.facing || -1), o.s);
    /* 아래 추진 불꽃 2줄 */
    var fl = 0.75 + 0.25 * Math.sin(t * 26 + o.seed1);
    [-14, 14].forEach(function (tx, i) {
      var fg = ctx.createLinearGradient(0, 10, 0, 40);
      fg.addColorStop(0, 'rgba(255,255,255,0.95)'); fg.addColorStop(0.35, 'rgba(170,120,255,0.85)'); fg.addColorStop(1, 'rgba(90,60,220,0)');
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.moveTo(tx - 7, 10); ctx.lineTo(tx, 26 + 14 * fl + i * 3); ctx.lineTo(tx + 7, 10); ctx.closePath(); ctx.fill();
      glow(ctx, tx, 14, 16, '#b47aff', 0.6 * fl);
    });
    /* 등쪽 안정 날개 */
    var gw = ctx.createLinearGradient(0, -30, 0, 0); gw.addColorStop(0, p.hi); gw.addColorStop(1, p.hull2);
    ctx.fillStyle = gw;
    ctx.beginPath(); ctx.moveTo(-10, -16); ctx.lineTo(-38, -32); ctx.lineTo(-30, -12); ctx.lineTo(-8, -4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-12, 12); ctx.lineTo(-36, 26); ctx.lineTo(-28, 8); ctx.lineTo(-8, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    /* 각진 장갑 프레임 */
    var gb = ctx.createLinearGradient(0, -24, 0, 18); gb.addColorStop(0, '#f4f8ff'); gb.addColorStop(0.25, p.hull); gb.addColorStop(0.75, p.hull2); gb.addColorStop(1, p.dark);
    ctx.fillStyle = gb;
    ctx.beginPath(); ctx.moveTo(30, 0); ctx.lineTo(20, -15); ctx.lineTo(-2, -22); ctx.lineTo(-22, -15); ctx.lineTo(-28, 2); ctx.lineTo(-20, 15); ctx.lineTo(2, 18); ctx.lineTo(18, 12); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.8; ctx.stroke();
    /* 장갑판 하이라이트 · 어깨 베벨 */
    ctx.fillStyle = 'rgba(255,255,255,0.30)'; ctx.beginPath(); ctx.moveTo(18, -13); ctx.lineTo(-2, -19); ctx.lineTo(-20, -13); ctx.lineTo(-16, -9); ctx.lineTo(-2, -14); ctx.lineTo(16, -9); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(10,14,30,0.55)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(6, -20); ctx.lineTo(2, 17); ctx.moveTo(-16, -13); ctx.lineTo(-14, 14); ctx.stroke();
    /* 회전 에너지 코어 */
    var cp = 0.7 + 0.3 * Math.sin(t * 8);
    glow(ctx, 0, 0, 26, p.glow, 0.9 * cp);
    ctx.save(); ctx.translate(0, 0); ctx.rotate(rot);
    ctx.strokeStyle = '#e8d8ff'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    for (var k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(0, 0, 12, k * TAU / 3, k * TAU / 3 + 1.3); ctx.stroke(); }
    ctx.restore();
    ctx.fillStyle = '#fff6ff'; ctx.beginPath(); ctx.arc(0, 0, 5.2, 0, TAU); ctx.fill();
    /* 붉은 바이저 */
    ctx.fillStyle = '#180a18'; rr(ctx, 12, -12, 16, 6, 3); ctx.fill();
    glow(ctx, 20, -9, 13, '#ff4a6a', 0.85); ctx.fillStyle = '#ffe0e8'; rr(ctx, 14, -11, 12, 3.8, 1.9); ctx.fill();
    /* 쌍열 블래스터 */
    ctx.fillStyle = p.dark; rr(ctx, 14, 6, 24, 5, 2.5); ctx.fill(); ctx.strokeStyle = OUT_C; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = p.dark; rr(ctx, 2, 12, 22, 5, 2.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = p.accent; rr(ctx, 35, 5.4, 6, 6.2, 2); ctx.fill(); rr(ctx, 21, 11.4, 6, 6.2, 2); ctx.fill();
    if (o.gunGlow > 0) {
      var mg = ctx.createRadialGradient(40, 8, 0, 40, 8, 24 * o.gunGlow);
      mg.addColorStop(0, 'rgba(255,246,255,0.95)'); mg.addColorStop(0.4, 'rgba(180,120,255,0.8)'); mg.addColorStop(1, 'rgba(120,60,220,0)');
      ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(40, 8, 24 * o.gunGlow, 0, TAU); ctx.fill();
    }
    /* 상단 안테나 핀 */
    ctx.strokeStyle = p.dark; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-8, -21); ctx.lineTo(-16, -34); ctx.stroke();
    ctx.fillStyle = (Math.sin(t * 7) > 0) ? '#ff6a8a' : '#5a1a2a'; ctx.beginPath(); ctx.arc(-16, -35, 3, 0, TAU); ctx.fill();
    if (o.flash > 0) { ctx.globalAlpha = Math.min(0.8, o.flash); ctx.fillStyle = '#fff'; ell(ctx, 0, -2, 30, 22); ctx.fill(); ctx.globalAlpha = 1; }
    ctx.restore();
  }

  /* 적 건쉽 (v2 — 짙은 건메탈 장갑 · 주황 캐노피 · 로켓 포드 · 엔진 불꽃) — 원점 중심, 오른쪽(+x)이 기수 */
  function drawEnemyGunshipBody(ctx, rot, gunGlow, flash) {
    var p = PAL_ENEMY_HELI;
    /* 메인 로터 블러 */
    ctx.save();
    var rg = ctx.createLinearGradient(-124, 0, 124, 0);
    rg.addColorStop(0, 'rgba(255,220,210,0)'); rg.addColorStop(0.25, 'rgba(255,190,170,0.55)'); rg.addColorStop(0.5, 'rgba(255,240,230,0.9)'); rg.addColorStop(0.75, 'rgba(255,190,170,0.55)'); rg.addColorStop(1, 'rgba(255,220,210,0)');
    ctx.globalAlpha = 0.3; ctx.fillStyle = rg; ell(ctx, -4, -40, 126, 8); ctx.fill();
    for (var b = 0; b < 2; b++) {
      var a = rot + b * Math.PI, bx = Math.cos(a) * 120, by = Math.sin(a) * 6.5;
      ctx.globalAlpha = 0.6 - 0.25 * Math.abs(Math.cos(a));
      ctx.beginPath(); ctx.moveTo(-4, -41); ctx.lineTo(-4 + bx, -40 + by); ctx.strokeStyle = 'rgba(255,230,220,0.9)'; ctx.lineWidth = 3.4; ctx.lineCap = 'round'; ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = p.dark; rr(ctx, -7.5, -42, 7, 18, 3); ctx.fill();
    ctx.fillStyle = p.hull; ell(ctx, -4, -44, 9, 4.5); ctx.fill();
    /* 테일 붐 */
    var g1 = ctx.createLinearGradient(0, -22, 0, 6); g1.addColorStop(0, p.hull); g1.addColorStop(0.5, p.hull2); g1.addColorStop(1, p.dark);
    ctx.fillStyle = g1;
    ctx.beginPath(); ctx.moveTo(-26, -12); ctx.lineTo(-96, -20); ctx.lineTo(-100, -10); ctx.lineTo(-28, 6); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.stroke();
    /* 테일 핀 */
    ctx.fillStyle = p.hull; ctx.beginPath(); ctx.moveTo(-92, -18); ctx.bezierCurveTo(-100, -30, -108, -38, -118, -40); ctx.bezierCurveTo(-121, -32, -118, -24, -112, -20); ctx.lineTo(-100, -10); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = OUT_C; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = p.accent; ctx.beginPath(); ctx.moveTo(-118, -40); ctx.lineTo(-104, -34); ctx.lineTo(-112, -26); ctx.closePath(); ctx.fill();
    /* 덕티드 테일 로터 */
    ctx.fillStyle = p.dark; ell(ctx, -102, -5, 12, 12); ctx.fill();
    ctx.fillStyle = p.hull2; ell(ctx, -102, -5, 8, 8); ctx.fill();
    ctx.save(); ctx.translate(-102, -5); ctx.rotate(rot * 2.2);
    for (var fb = 0; fb < 4; fb++) { ctx.rotate(Math.PI / 2); ctx.fillStyle = 'rgba(255,220,210,0.55)'; ctx.beginPath(); ctx.moveTo(0, -1.2); ctx.lineTo(7.5, 0); ctx.lineTo(0, 1.2); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    ctx.strokeStyle = p.hi; ctx.globalAlpha = 0.5; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(-102, -5, 11, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
    /* 엔진 추진구 + 배기 불꽃 */
    ctx.fillStyle = p.dark; rr(ctx, -44, -10, 14, 11, 4); ctx.fill();
    var ex = ctx.createRadialGradient(-34, -4, 0, -34, -4, 10);
    ex.addColorStop(0, 'rgba(255,240,200,0.95)'); ex.addColorStop(0.4, 'rgba(255,140,60,0.85)'); ex.addColorStop(1, 'rgba(255,80,20,0)');
    ctx.fillStyle = ex; ell(ctx, -33, -4, 10 + 2 * Math.sin(rot * 3), 7); ctx.fill();
    /* 주 기체 (각진 장갑) */
    var bodyPath = function () {
      ctx.beginPath();
      ctx.moveTo(86, 6); ctx.lineTo(74, -6); ctx.lineTo(56, -14); ctx.lineTo(24, -22); ctx.lineTo(-6, -22); ctx.lineTo(-34, -12); ctx.lineTo(-40, 2); ctx.lineTo(-30, 12); ctx.lineTo(6, 17); ctx.lineTo(48, 16); ctx.lineTo(74, 12); ctx.closePath();
    };
    var gb = ctx.createLinearGradient(0, -24, 0, 18); gb.addColorStop(0, p.hi); gb.addColorStop(0.22, p.hull); gb.addColorStop(0.7, p.hull2); gb.addColorStop(1, p.dark);
    bodyPath(); ctx.fillStyle = gb; ctx.fill();
    ctx.strokeStyle = OUT_C; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.strokeStyle = 'rgba(10,8,10,0.45)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(44, -13); ctx.lineTo(40, 15); ctx.moveTo(4, -21); ctx.lineTo(2, 16); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.beginPath(); ctx.moveTo(58, -12); ctx.lineTo(26, -19); ctx.lineTo(-2, -19); ctx.lineTo(-2, -16); ctx.lineTo(26, -16); ctx.lineTo(56, -9); ctx.closePath(); ctx.fill();
    /* 콕핏 캐노피 (주황 발광) */
    var glassPath = function () { ctx.beginPath(); ctx.moveTo(58, -12); ctx.lineTo(46, -20); ctx.lineTo(28, -21); ctx.lineTo(22, -12); ctx.lineTo(24, -2); ctx.lineTo(52, -4); ctx.closePath(); };
    var gg = ctx.createLinearGradient(58, -22, 22, -4); gg.addColorStop(0, '#fff4e0'); gg.addColorStop(0.3, p.glass); gg.addColorStop(1, '#5a1408');
    glassPath(); ctx.fillStyle = gg; ctx.fill(); ctx.strokeStyle = OUT_C; ctx.lineWidth = 2; ctx.stroke();
    glow(ctx, 40, -11, 16, p.glow, 0.45);
    /* 스텁 윙 + 로켓 포드 */
    var gw = ctx.createLinearGradient(0, 0, 0, 20); gw.addColorStop(0, p.hull); gw.addColorStop(1, p.hull2);
    ctx.fillStyle = gw; ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(40, 10); ctx.lineTo(46, 18); ctx.lineTo(2, 14); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = OUT_C; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = p.dark; rr(ctx, 8, 12, 34, 10, 5); ctx.fill();
    ctx.fillStyle = '#ffd27a'; ell(ctx, 40, 15, 3.2, 2.2); ctx.fill(); ell(ctx, 40, 19, 3.2, 2.2); ctx.fill();
    glow(ctx, 41, 17, 9, '#ffb04a', gunGlow > 0 ? 0.9 : 0.35);
    /* 기수 센서 + 턱 기관포 */
    ctx.fillStyle = p.dark; ell(ctx, 76, 2, 9, 6); ctx.fill();
    glow(ctx, 80, 2, 10, p.glow, 0.8); ctx.fillStyle = '#fff0d0'; ctx.beginPath(); ctx.arc(80, 2, 2.8, 0, TAU); ctx.fill();
    ctx.fillStyle = p.dark; ell(ctx, 52, 17, 8, 7); ctx.fill();
    ctx.fillStyle = p.hull; ell(ctx, 52, 16, 4.5, 4); ctx.fill();
    ctx.fillStyle = p.dark; rr(ctx, 52, 15, 26, 4.8, 2.4); ctx.fill();
    ctx.fillStyle = p.accent; rr(ctx, 72, 14.5, 6, 5.8, 2); ctx.fill();
    /* 착륙 스키드 */
    ctx.strokeStyle = p.dark; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(22, 17); ctx.lineTo(19, 25); ctx.lineTo(50, 25); ctx.moveTo(46, 17); ctx.lineTo(49, 24); ctx.stroke();
    /* 총구 화염 */
    if (gunGlow > 0) {
      var mg = ctx.createRadialGradient(80, 17.5, 0, 80, 17.5, 20 * gunGlow);
      mg.addColorStop(0, 'rgba(255,248,200,0.95)'); mg.addColorStop(0.4, 'rgba(255,180,60,0.75)'); mg.addColorStop(1, 'rgba(255,90,20,0)');
      ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(80, 17.5, 20 * gunGlow, 0, TAU); ctx.fill();
    }
    if (flash > 0) { ctx.save(); ctx.globalAlpha = Math.min(0.8, flash); ctx.fillStyle = '#fff'; bodyPath(); ctx.fill(); ctx.restore(); }
  }
  function drawEnemyHeliArt(ctx, o) {
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.scale(-(o.s || 1), (o.s || 1));
    ctx.rotate(o.tilt || 0);
    drawEnemyGunshipBody(ctx, o.rotor || 0, o.gunGlow || 0, o.flash || 0);
    ctx.restore();
  }

  /* ═══════════════════════════════════════════════════════════════
     보스 아트 15종 (kind 별 고유 외형)
     ═══════════════════════════════════════════════════════════════ */
  var BOSS_HIT = {
    wasp: [110, 62], scorpion: [128, 64], falcon: [132, 70], specter: [142, 62], dread: [180, 98], wyvern: [190, 88], fortress: [300, 138]
  };
  function bossArtScale(kind, def) {
    if (kind === 'wasp') return 1.55 * def.scale;
    if (kind === 'scorpion') return 1.72 * def.scale;
    if (kind === 'falcon') return 1.68 * def.scale;
    if (kind === 'specter') return 1.0 * def.scale;
    if (kind === 'dread') return 1.0 * def.scale;
    if (kind === 'wyvern') return 1.0 * def.scale;
    return 1.0 * def.scale;
  }

  function drawBossArt(ctx, b, t) {
    var def = b.def, kind = def.kind, c = def.col, s = bossArtScale(kind, def);
    var flash = b.hitFlash || 0, phase2 = b.phase >= 2;
    ctx.save();
    ctx.translate(b.x, b.y);
    if (kind === 'wasp' || kind === 'scorpion' || kind === 'falcon') {
      /* 유선형 보스 헬기 (좌향) */
      ctx.save(); ctx.scale(-s, s);
      drawHeliBody(ctx, { pal: c, rotor: b.rotor || 0, flash: 0, gunGlow: b.gunGlow || 0, boost: 0 });
      if (kind === 'wasp') {
        /* 전갈 침 테일 */
        ctx.strokeStyle = c.accent; ctx.lineWidth = 6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-98, -14); ctx.bezierCurveTo(-124, -20, -140, -36, -134, -62); ctx.stroke();
        glow(ctx, -134, -64, 22, c.glow, 0.8); ctx.fillStyle = '#fff2c8'; ctx.beginPath(); ctx.arc(-134, -64, 5, 0, TAU); ctx.fill();
      } else if (kind === 'scorpion') {
        /* 집게발 + 대형 미사일 포드 */
        ctx.strokeStyle = c.hull; ctx.lineWidth = 10; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(74, 10); ctx.bezierCurveTo(98, 12, 112, 28, 102, 46); ctx.stroke();
        ctx.strokeStyle = c.accent; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(76, 12); ctx.bezierCurveTo(98, 14, 110, 28, 102, 44); ctx.stroke();
        ctx.fillStyle = c.dark; rr(ctx, 2, 8, 54, 16, 8); ctx.fill();
        ctx.fillStyle = c.accent; rr(ctx, 6, 11, 36, 4, 2); ctx.fill(); rr(ctx, 6, 17, 36, 4, 2); ctx.fill();
        ctx.fillStyle = '#ffe0a0'; ell(ctx, 58, 12, 3.6, 2.6); ctx.fill(); ell(ctx, 58, 20, 3.6, 2.6); ctx.fill();
      } else if (kind === 'falcon') {
        /* 매 날개 (뒤로 쓸어올린 큰 곡선 날개) */
        var gwf = ctx.createLinearGradient(0, -70, 0, -10); gwf.addColorStop(0, c.hi); gwf.addColorStop(0.5, c.hull); gwf.addColorStop(1, c.hull2);
        ctx.fillStyle = gwf;
        ctx.beginPath(); ctx.moveTo(24, -16); ctx.bezierCurveTo(44, -44, 82, -66, 126, -74);
        ctx.bezierCurveTo(128, -60, 114, -46, 92, -36); ctx.bezierCurveTo(72, -27, 48, -18, 28, -8); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = c.accent; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(28, -18); ctx.bezierCurveTo(50, -44, 86, -64, 124, -72); ctx.stroke();
        ctx.fillStyle = c.hull2;
        ctx.beginPath(); ctx.moveTo(72, 6); ctx.bezierCurveTo(92, 24, 122, 36, 148, 36); ctx.bezierCurveTo(130, 20, 104, 8, 78, 0); ctx.closePath(); ctx.fill();
        /* 금빛 부리 */
        ctx.fillStyle = '#ffd34d'; ctx.beginPath(); ctx.moveTo(82, 2); ctx.lineTo(100, 8); ctx.lineTo(82, 12); ctx.closePath(); ctx.fill();
      }
      if (flash > 0) { ctx.globalAlpha = Math.min(0.3, flash); ctx.fillStyle = '#fff'; ell(ctx, 0, 0, 96, 36); ctx.fill(); ctx.globalAlpha = 1; }
      ctx.restore();
    } else if (kind === 'specter') {
      /* 유령 날개형 제트기 (로터 없음) */
      var gs = ctx.createLinearGradient(0, -56, 0, 56); gs.addColorStop(0, c.hi); gs.addColorStop(0.4, c.hull); gs.addColorStop(1, c.hull2);
      ctx.fillStyle = gs;
      ctx.beginPath(); ctx.moveTo(122, 0); ctx.bezierCurveTo(84, -40, 22, -58, -34, -52); ctx.bezierCurveTo(-88, -46, -122, -22, -134, -2);
      ctx.bezierCurveTo(-122, 20, -88, 44, -34, 50); ctx.bezierCurveTo(22, 56, 84, 38, 122, 0); ctx.closePath(); ctx.fill();
      /* 꼬리 핀 */
      ctx.fillStyle = c.hull2;
      ctx.beginPath(); ctx.moveTo(56, -28); ctx.bezierCurveTo(90, -46, 118, -52, 136, -48); ctx.bezierCurveTo(122, -36, 102, -26, 84, -20); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(56, 28); ctx.bezierCurveTo(90, 46, 118, 52, 136, 48); ctx.bezierCurveTo(122, 36, 102, 26, 84, 20); ctx.closePath(); ctx.fill();
      /* 제트 배기 */
      glow(ctx, 128, 0, 34, c.glow, 0.75);
      ctx.fillStyle = 'rgba(160,240,255,0.85)'; ell(ctx, 124, 0, 12, 6); ctx.fill();
      /* 캐노피 + 코어 */
      ctx.fillStyle = c.glass; ell(ctx, -66, -10, 24, 9); ctx.fill();
      ctx.save(); ctx.globalAlpha = 0.8; ctx.fillStyle = '#fff'; ell(ctx, -72, -13, 12, 2.6); ctx.fill(); ctx.restore();
      glow(ctx, 10, 2, 34, c.glow, 0.8); ctx.fillStyle = '#fff6e0'; ctx.beginPath(); ctx.arc(10, 2, 9, 0, TAU); ctx.fill();
      ctx.strokeStyle = c.accent; ctx.lineWidth = 3; ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.moveTo(-120, 0); ctx.bezierCurveTo(-60, 18, 40, 20, 104, 6); ctx.stroke(); ctx.globalAlpha = 1;
      if (flash > 0) { ctx.globalAlpha = Math.min(0.3, flash); ctx.fillStyle = '#fff'; ell(ctx, 0, 0, 128, 50); ctx.fill(); ctx.globalAlpha = 1; }
    } else if (kind === 'dread') {
      /* 호버링 장갑 건쉽 플랫폼 */
      /* 추진 포드 */
      var gpod = ctx.createLinearGradient(0, 46, 0, 96); gpod.addColorStop(0, c.hull); gpod.addColorStop(1, c.hull2);
      [-74, 34].forEach(function (px) {
        ctx.fillStyle = gpod; rr(ctx, px, 40, 72, 52, 22); ctx.fill();
        var gl = ctx.createRadialGradient(px + 36, 96, 0, px + 36, 96, 34);
        gl.addColorStop(0, 'rgba(255,240,200,0.95)'); gl.addColorStop(0.4, c.glow); gl.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.save(); ctx.globalAlpha = 0.85 + 0.15 * Math.sin(t * 9 + px); ctx.fillStyle = gl; ell(ctx, px + 36, 98, 34, 14); ctx.fill(); ctx.restore();
      });
      /* 하부 그림자 글로우 */
      glow(ctx, 0, 86, 150, c.glow, 0.22 + 0.08 * Math.sin(t * 5));
      /* 메인 장갑 선체 */
      var gh = ctx.createLinearGradient(0, -64, 0, 52); gh.addColorStop(0, c.hi); gh.addColorStop(0.32, c.hull); gh.addColorStop(1, c.hull2);
      ctx.fillStyle = gh; rr(ctx, -166, -62, 332, 114, 48); ctx.fill();
      /* 선체 패널 */
      ctx.strokeStyle = 'rgba(10,14,26,0.35)'; ctx.lineWidth = 2.5;
      rr(ctx, -138, -46, 96, 82, 26); ctx.stroke(); rr(ctx, 16, -46, 110, 82, 26); ctx.stroke();
      ctx.strokeStyle = c.accent; ctx.globalAlpha = 0.85; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-150, 30); ctx.lineTo(150, 30); ctx.stroke(); ctx.globalAlpha = 1;
      ctx.save(); ctx.globalAlpha = 0.4; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-140, -50); ctx.bezierCurveTo(-60, -62, 80, -62, 140, -48); ctx.stroke(); ctx.restore();
      /* 충각 노즈 */
      ctx.fillStyle = c.hull2;
      ctx.beginPath(); ctx.moveTo(-164, -14); ctx.bezierCurveTo(-198, -10, -210, 4, -198, 18); ctx.bezierCurveTo(-184, 28, -172, 26, -162, 22); ctx.closePath(); ctx.fill();
      ctx.fillStyle = c.accent; ctx.beginPath(); ctx.moveTo(-206, 4); ctx.lineTo(-186, 10); ctx.lineTo(-206, 16); ctx.closePath(); ctx.fill();
      /* 함교 캐노피 */
      var gb3 = ctx.createLinearGradient(-60, -84, -10, -44); gb3.addColorStop(0, '#ffffff'); gb3.addColorStop(0.3, c.glass); gb3.addColorStop(1, 'rgba(10,30,60,.9)');
      ctx.fillStyle = gb3; ell(ctx, -36, -60, 46, 20); ctx.fill();
      ctx.strokeStyle = 'rgba(6,14,26,.8)'; ctx.lineWidth = 2; ell(ctx, -36, -60, 46, 20); ctx.stroke();
      /* 포탑 2기 (좌향 조준) */
      [-98, 54].forEach(function (tx, i) {
        var ty = i === 0 ? -34 : -30;
        var gtur = ctx.createLinearGradient(0, ty - 20, 0, ty + 14); gtur.addColorStop(0, c.hi); gtur.addColorStop(1, c.hull);
        ctx.fillStyle = gtur; ell(ctx, tx, ty, 24, 17); ctx.fill();
        ctx.fillStyle = c.dark; ell(ctx, tx, ty - 2, 11, 7); ctx.fill();
        ctx.save(); ctx.translate(tx, ty); ctx.rotate(Math.PI + 0.25 + Math.sin(t * 1.7 + i * 2) * 0.12);
        ctx.fillStyle = c.dark; rr(ctx, 4, -12, 52, 7, 3.5); ctx.fill(); rr(ctx, 4, 3, 52, 7, 3.5); ctx.fill();
        ctx.fillStyle = c.accent; rr(ctx, 50, -13, 9, 9, 2.5); ctx.fill(); rr(ctx, 50, 2, 9, 9, 2.5); ctx.fill();
        ctx.restore();
      });
      /* 레이더 접시 */
      ctx.save(); ctx.translate(120, -66); ctx.rotate(Math.sin(t * 1.3) * 0.5);
      ctx.fillStyle = '#e8f0ff'; ell(ctx, 0, 0, 26, 9); ctx.fill(); ctx.fillStyle = c.dark; ell(ctx, 0, 1, 18, 5); ctx.fill();
      ctx.restore();
      ctx.fillStyle = c.hull2; rr(ctx, 112, -68, 16, 14, 5); ctx.fill();
      if (flash > 0) { ctx.globalAlpha = Math.min(0.26, flash); ctx.fillStyle = '#fff'; rr(ctx, -166, -62, 332, 114, 48); ctx.fill(); ctx.globalAlpha = 1; }
    } else if (kind === 'wyvern') {
      /* 뱀처럼 굽이치는 비행 기계 (머리 + 마디 + 날개) */
      var ph = t * 2.3, arr = [];
      for (var i = 0; i < 5; i++) arr.push({ x: 58 + i * 54, y: Math.sin(ph - i * 0.85) * 16, r: 40 - i * 3.2 });
      /* 꼬리 */
      var last = arr[arr.length - 1];
      ctx.strokeStyle = c.hull; ctx.lineWidth = 16; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.quadraticCurveTo(last.x + 46, last.y - 34, last.x + 86, last.y - 8); ctx.stroke();
      ctx.fillStyle = c.accent; ctx.beginPath(); ctx.moveTo(last.x + 84, last.y - 18); ctx.lineTo(last.x + 116, last.y - 8); ctx.lineTo(last.x + 82, last.y + 4); ctx.closePath(); ctx.fill();
      /* 날개 */
      var gwv = ctx.createLinearGradient(0, -100, 0, -10); gwv.addColorStop(0, c.hi); gwv.addColorStop(0.45, c.hull); gwv.addColorStop(1, c.hull2);
      ctx.fillStyle = gwv;
      ctx.beginPath(); ctx.moveTo(30, -14); ctx.bezierCurveTo(6, -58, 26, -98, 70, -112); ctx.bezierCurveTo(88, -88, 92, -52, 76, -18); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = c.accent; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(28, -16); ctx.bezierCurveTo(8, -58, 28, -96, 68, -110); ctx.stroke();
      ctx.fillStyle = c.hull2;
      ctx.beginPath(); ctx.moveTo(22, 20); ctx.bezierCurveTo(8, 50, 26, 76, 58, 84); ctx.bezierCurveTo(70, 64, 70, 40, 58, 22); ctx.closePath(); ctx.fill();
      /* 몸통 마디 (뒤→앞) */
      for (var j = arr.length - 1; j >= 0; j--) {
        var sg = arr[j];
        var gseg = ctx.createLinearGradient(0, sg.y - sg.r, 0, sg.y + sg.r); gseg.addColorStop(0, c.hi); gseg.addColorStop(0.4, c.hull); gseg.addColorStop(1, c.hull2);
        ctx.fillStyle = gseg; ell(ctx, sg.x, sg.y, sg.r + 8, sg.r - 4); ctx.fill();
        ctx.fillStyle = c.hull2; ell(ctx, sg.x - 6, sg.y - sg.r + 4, 12, 7); ctx.fill();
      }
      /* 머리 (좌향) */
      var hy = Math.sin(ph + 0.9) * 8;
      var ghd = ctx.createLinearGradient(0, hy - 40, 0, hy + 40); ghd.addColorStop(0, c.hi); ghd.addColorStop(0.4, c.hull); ghd.addColorStop(1, c.hull2);
      ctx.fillStyle = ghd;
      ctx.beginPath(); ctx.moveTo(-176, hy); ctx.bezierCurveTo(-162, hy - 30, -126, hy - 38, -94, hy - 28);
      ctx.bezierCurveTo(-78, hy - 22, -70, hy - 10, -70, hy); ctx.bezierCurveTo(-70, hy + 10, -78, hy + 22, -94, hy + 28);
      ctx.bezierCurveTo(-126, hy + 38, -162, hy + 30, -176, hy); ctx.closePath(); ctx.fill();
      /* 뿔 + 턱 */
      ctx.fillStyle = c.hull2; ctx.beginPath(); ctx.moveTo(-116, hy - 30); ctx.lineTo(-96, hy - 62); ctx.lineTo(-84, hy - 28); ctx.closePath(); ctx.fill();
      ctx.fillStyle = c.accent; ctx.beginPath(); ctx.moveTo(-176, hy); ctx.lineTo(-150, hy - 6); ctx.lineTo(-150, hy + 8); ctx.closePath(); ctx.fill();
      /* 눈 (발광 레이저 아이) */
      glow(ctx, -132, hy - 6, 28 + 4 * Math.sin(t * 6), c.glow, 0.85);
      ctx.fillStyle = '#fff6d8'; ell(ctx, -132, hy - 6, 9, 6); ctx.fill(); ctx.fillStyle = c.dark; ell(ctx, -134, hy - 6, 3, 5); ctx.fill();
      if (flash > 0) { ctx.globalAlpha = Math.min(0.24, flash); ctx.fillStyle = '#fff'; ell(ctx, 30, 0, 180, 70); ctx.fill(); ctx.globalAlpha = 1; }
    } else if (kind === 'fortress') {
      /* 최종 거대 항공요새 */
      /* 뒤쪽 엔진 3기 */
      [0, 1, 2].forEach(function (k) {
        var ey = -52 + k * 46;
        ctx.fillStyle = c.hull2; rr(ctx, 286, ey, 46, 34, 12); ctx.fill();
        var fg = ctx.createRadialGradient(334, ey + 17, 0, 334, ey + 17, 40);
        fg.addColorStop(0, 'rgba(255,246,200,0.95)'); fg.addColorStop(0.35, c.glow); fg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.save(); ctx.globalAlpha = 0.8 + 0.15 * Math.sin(t * 10 + k); ctx.fillStyle = fg; ell(ctx, 336, ey + 17, 26 + 4 * Math.sin(t * 12 + k), 13); ctx.fill(); ctx.restore();
      });
      /* 하부 추진 글로우 */
      glow(ctx, 0, 110, 280, c.glow, 0.2 + 0.06 * Math.sin(t * 4));
      /* 메인 선체 */
      var gft = ctx.createLinearGradient(0, -80, 0, 76); gft.addColorStop(0, c.hi); gft.addColorStop(0.3, c.hull); gft.addColorStop(1, c.hull2);
      ctx.fillStyle = gft; rr(ctx, -302, -78, 600, 154, 72); ctx.fill();
      /* 상부 데크 */
      ctx.fillStyle = c.hull2; rr(ctx, -216, -124, 396, 74, 36); ctx.fill();
      ctx.fillStyle = gft; rr(ctx, -210, -128, 384, 58, 28); ctx.fill();
      /* 함교 타워 */
      ctx.fillStyle = c.hull; rr(ctx, -78, -168, 132, 66, 26); ctx.fill();
      var gwin = ctx.createLinearGradient(-70, -158, 40, -120); gwin.addColorStop(0, '#fff'); gwin.addColorStop(0.4, c.glass); gwin.addColorStop(1, '#2a1408');
      ctx.fillStyle = gwin; rr(ctx, -64, -156, 104, 26, 12); ctx.fill();
      ctx.strokeStyle = c.hi; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-18, -168); ctx.lineTo(-18, -204); ctx.stroke();
      ctx.fillStyle = (Math.sin(t * 5) > 0) ? '#ff5a3a' : '#7a1c10'; ctx.beginPath(); ctx.arc(-18, -208, 6, 0, TAU); ctx.fill();
      /* 장갑 패널·금장 라인 */
      ctx.strokeStyle = 'rgba(8,6,12,0.4)'; ctx.lineWidth = 3;
      rr(ctx, -270, -58, 150, 118, 40); ctx.stroke(); rr(ctx, 70, -58, 180, 118, 40); ctx.stroke(); rr(ctx, -100, -58, 150, 118, 30); ctx.stroke();
      ctx.strokeStyle = c.accent; ctx.globalAlpha = 0.9; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-280, 40); ctx.lineTo(280, 40); ctx.moveTo(-260, -50); ctx.lineTo(260, -50); ctx.stroke(); ctx.globalAlpha = 1;
      ctx.save(); ctx.globalAlpha = 0.4; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-280, -64); ctx.bezierCurveTo(-120, -84, 120, -84, 280, -62); ctx.stroke(); ctx.restore();
      /* 코어 3기 (실드 제너레이터) */
      [-190, -6, 170].forEach(function (cx, i) {
        var cy = i === 1 ? -22 : -10, pulse = 0.75 + 0.25 * Math.sin(t * 5 + i * 1.7);
        glow(ctx, cx, cy, 52 * pulse, c.glow, 0.85);
        ctx.fillStyle = '#fff2d0'; ctx.beginPath(); ctx.arc(cx, cy, 16, 0, TAU); ctx.fill();
        ctx.strokeStyle = c.accent; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, 25, 0, TAU); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, 33, t * 1.5, t * 1.5 + 2.2); ctx.stroke();
      });
      /* 포탑 4기 */
      [-236, 236].forEach(function (px, i) {
        var py = i === 0 ? -92 : -88;
        ctx.fillStyle = c.hull; ell(ctx, px, py, 26, 18); ctx.fill(); ctx.fillStyle = c.dark; ell(ctx, px, py - 2, 12, 7); ctx.fill();
        ctx.save(); ctx.translate(px, py); ctx.rotate(Math.PI + 0.3);
        ctx.fillStyle = c.dark; rr(ctx, 4, -6, 46, 10, 4); ctx.fill(); ctx.fillStyle = c.accent; rr(ctx, 44, -8, 9, 14, 3); ctx.fill(); ctx.restore();
      });
      [-150, -30, 90].forEach(function (px, i) {
        var py = 66 + (i % 2) * 6;
        ctx.fillStyle = c.hull; ell(ctx, px, py, 22, 16); ctx.fill(); ctx.fillStyle = c.dark; ell(ctx, px, py - 2, 10, 6); ctx.fill();
        ctx.save(); ctx.translate(px, py); ctx.rotate(Math.PI - 0.35);
        ctx.fillStyle = c.dark; rr(ctx, 4, -5, 42, 9, 4); ctx.fill(); ctx.fillStyle = c.accent; rr(ctx, 40, -7, 8, 13, 3); ctx.fill(); ctx.restore();
      });
      /* 격납고 입구 */
      ctx.fillStyle = '#160a10'; rr(ctx, 40, 52, 96, 36, 16); ctx.fill();
      ctx.fillStyle = 'rgba(255,160,80,' + (0.5 + 0.3 * Math.sin(t * 4)) + ')'; rr(ctx, 50, 62, 76, 12, 6); ctx.fill();
      /* 앞 충각 */
      ctx.fillStyle = c.hull2; ctx.beginPath(); ctx.moveTo(-300, -30); ctx.bezierCurveTo(-344, -20, -356, 4, -338, 26); ctx.bezierCurveTo(-318, 40, -304, 36, -296, 30); ctx.closePath(); ctx.fill();
      ctx.fillStyle = c.accent; ctx.beginPath(); ctx.moveTo(-350, 4); ctx.lineTo(-320, 12); ctx.lineTo(-350, 22); ctx.closePath(); ctx.fill();
      if (flash > 0) { ctx.globalAlpha = Math.min(0.22, flash); ctx.fillStyle = '#fff'; rr(ctx, -302, -128, 600, 210, 60); ctx.fill(); ctx.globalAlpha = 1; }
    }
    ctx.restore();
  }

  /* ═══════════════════════════════════════════════════════════════
     보급 아이템 v2 — 발광 링 · 회전 링 · 굵은 아이콘 · 라벨 칩
     hp(수리) · pow(무기 강화) · msl(미사일) · flr(플레어) · shd(실드) · medal(보너스 점수)
     ═══════════════════════════════════════════════════════════════ */
  var PICK_STYLE = {
    hp:    { c1: '#8dffb0', c2: '#16a34a', ring: '#39ff88', plate: 'rgba(8,36,20,0.9)', chip: '+HP' },
    pow:   { c1: '#fff3a8', c2: '#ffb02e', ring: '#ffe27a', plate: 'rgba(46,26,4,0.9)', chip: 'PWR' },
    msl:   { c1: '#ffd0a0', c2: '#ff6a1a', ring: '#ff9a3a', plate: 'rgba(44,18,4,0.9)', chip: 'MSL' },
    flr:   { c1: '#ffd0e8', c2: '#ff4a8a', ring: '#ff7ab0', plate: 'rgba(48,8,26,0.9)', chip: 'FLR' },
    shd:   { c1: '#d8fbff', c2: '#1a9ad8', ring: '#5ae8ff', plate: 'rgba(4,30,48,0.9)', chip: 'SHD' },
    medal: { c1: '#fff6c0', c2: '#e8a010', ring: '#ffe27a', plate: 'rgba(48,32,4,0.9)', chip: '+300' }
  };
  function drawPickup(ctx, p, t) {
    var st = PICK_STYLE[p.type] || PICK_STYLE.pow;
    var bob = Math.sin(t * 3.6 + p.seed) * 5, x = p.x, y = p.y + bob;
    var pulse = 0.55 + 0.45 * Math.sin(t * 6 + p.seed);
    ctx.save(); ctx.translate(x, y);
    /* 바깥 광휘 + 회전 점선 링 */
    glow(ctx, 0, 0, 46, st.ring, 0.42 + 0.3 * pulse);
    ctx.save(); ctx.rotate(t * 1.6 + p.seed); ctx.setLineDash([7, 6]);
    ctx.strokeStyle = st.ring; ctx.globalAlpha = 0.75 + 0.25 * pulse; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, 22, 0, TAU); ctx.stroke(); ctx.restore();
    /* 둥근 다이아몬드 판 */
    ctx.save(); ctx.rotate(Math.PI / 4);
    var g = ctx.createLinearGradient(-15, -15, 15, 15); g.addColorStop(0, st.c1); g.addColorStop(1, st.c2);
    ctx.fillStyle = st.plate; rr(ctx, -15, -15, 30, 30, 8); ctx.fill();
    ctx.strokeStyle = st.ring; ctx.lineWidth = 3.2; rr(ctx, -15, -15, 30, 30, 8); ctx.stroke();
    ctx.restore();
    /* 아이콘 */
    if (p.type === 'hp') {
      ctx.fillStyle = '#ffffff'; rr(ctx, -3.6, -10, 7.2, 20, 2); ctx.fill(); rr(ctx, -10, -3.6, 20, 7.2, 2); ctx.fill();
    } else if (p.type === 'pow') {
      ctx.fillStyle = '#fffbe0';
      ctx.beginPath(); ctx.moveTo(2, -12); ctx.lineTo(-8, 2); ctx.lineTo(-1, 2); ctx.lineTo(-3, 12); ctx.lineTo(8, -2); ctx.lineTo(1, -2); ctx.closePath(); ctx.fill();
    } else if (p.type === 'msl') {
      ctx.save(); ctx.rotate(-0.55);
      ctx.fillStyle = '#fff2d0'; rr(ctx, -9, -3.6, 18, 7.2, 3.6); ctx.fill();
      ctx.fillStyle = '#ffd27a'; ctx.beginPath(); ctx.moveTo(9, -3.6); ctx.lineTo(14, 0); ctx.lineTo(9, 3.6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ff7a3a'; ctx.beginPath(); ctx.moveTo(-9, -3.6); ctx.lineTo(-13, -7); ctx.lineTo(-13, -1); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(-9, 3.6); ctx.lineTo(-13, 7); ctx.lineTo(-13, 1); ctx.closePath(); ctx.fill();
      ctx.restore();
    } else if (p.type === 'flr') {
      ctx.fillStyle = '#fff8e0';
      ctx.beginPath(); for (var k = 0; k < 8; k++) { var a = k * Math.PI / 4, rr2 = k % 2 ? 4.6 : 11.5; ctx.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); } ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd0e0'; ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, TAU); ctx.fill();
    } else if (p.type === 'shd') {
      ctx.fillStyle = '#e8fdff'; ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(10, -6.5); ctx.lineTo(10, 2); ctx.quadraticCurveTo(8, 9, 0, 12); ctx.quadraticCurveTo(-8, 9, -10, 2); ctx.lineTo(-10, -6.5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#1a9ad8'; ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(5, -3.6); ctx.lineTo(5, 1.4); ctx.quadraticCurveTo(4, 5.4, 0, 7); ctx.quadraticCurveTo(-4, 5.4, -5, 1.4); ctx.lineTo(-5, -3.6); ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = '#fffbe0';
      ctx.beginPath(); for (var k2 = 0; k2 < 10; k2++) { var a2 = -Math.PI / 2 + k2 * Math.PI / 5, r2 = k2 % 2 ? 5 : 11.5; ctx.lineTo(Math.cos(a2) * r2, Math.sin(a2) * r2); } ctx.closePath(); ctx.fill();
    }
    /* 라벨 칩 */
    ctx.font = '900 12px Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var tw = ctx.measureText(st.chip).width + 12;
    ctx.fillStyle = 'rgba(6,10,20,0.88)'; rr(ctx, -tw / 2, 22, tw, 16, 6); ctx.fill();
    ctx.strokeStyle = st.ring; ctx.lineWidth = 1.6; rr(ctx, -tw / 2, 22, tw, 16, 6); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.fillText(st.chip, 0, 30.5);
    ctx.restore();
  }

  /* ═══════════════════════════════════════════════════════════════
     패럴랙스 배경 타일 (하늘 구름 · 먼 능선 · 중경 · 근경) — 스테이지 시작 때 1회 렌더
     ═══════════════════════════════════════════════════════════════ */
  var CT = 280, FT = 440, MT = 380, NT = 320;
  function mkCanvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function cycDist(u, c) { var d = Math.abs(u - c); return d > TW / 2 ? TW - d : d; }

  /* ── 먼 능선 높이 함수 (주기적) ── */
  function makeFarFn(biome, seed) {
    var rnd = mulberry32(seed * 7 + 1);
    var p1 = rnd() * TAU, p2 = rnd() * TAU, p3 = rnd() * TAU, p4 = rnd() * TAU;
    var cones = [];
    if (biome === 'volcano') {
      var n = 3 + (seed % 2);
      for (var i = 0; i < n; i++) cones.push({ u: ((i + 0.25 + rnd() * 0.5) / n) * TW, w: 180 + rnd() * 130, h: 200 + rnd() * 150 });
    }
    var fn = function (u) {
      var t = u / TW * TAU;
      if (biome === 'canyon') {
        var m = Math.sin(t * 2 + p1) * 0.45 + Math.sin(t * 3 + p2) * 0.3 + Math.sin(t * 5 + p3) * 0.18 + Math.sin(t * 1 + p4) * 0.3;
        var pp = smoothstep(0.02, 0.36, m);
        return 110 + pp * 195 + Math.sin(t * 7 + p1) * 10 + Math.sin(t * 13 + p2) * 5;
      }
      if (biome === 'alpine') {
        var k1 = Math.pow(1 - Math.abs(Math.sin(t * 2 + p1)), 1.5);
        var k2 = Math.pow(1 - Math.abs(Math.sin(t * 3 + p2)), 1.7);
        var k3 = Math.pow(1 - Math.abs(Math.sin(t * 5 + p3)), 1.8);
        return 78 + 240 * (0.56 * k1 + 0.30 * k2 + 0.14 * k3) + Math.sin(t * 9 + p4) * 6;
      }
      var base = 66 + Math.sin(t * 2 + p1) * 22 + Math.sin(t * 3 + p2) * 14 + Math.pow(1 - Math.abs(Math.sin(t * 4 + p3)), 1.6) * 40;
      var best = 0;
      for (var j = 0; j < cones.length; j++) {
        var c = cones[j], du = cycDist(u, c.u), a = Math.max(0, 1 - du / c.w);
        var hh = c.h * Math.pow(a, 1.3);
        if (hh > best) best = hh;
      }
      return base + best;
    };
    fn.cones = cones;
    return fn;
  }

  /* ── 중경 능선 높이 함수 ── */
  function makeMidFn(biome, seed) {
    var rnd = mulberry32(seed * 13 + 5);
    var p1 = rnd() * TAU, p2 = rnd() * TAU, p3 = rnd() * TAU, p4 = rnd() * TAU;
    return function (u) {
      var t = u / TW * TAU;
      if (biome === 'canyon') {
        var m = Math.sin(t * 3 + p1) * 0.4 + Math.sin(t * 5 + p2) * 0.3 + Math.sin(t * 2 + p3) * 0.34 + Math.sin(t * 8 + p4) * 0.12;
        return 40 + smoothstep(0.1, 0.5, m) * 150 + Math.sin(t * 11 + p1) * 8;
      }
      if (biome === 'alpine') {
        var k1 = Math.pow(1 - Math.abs(Math.sin(t * 3 + p1)), 1.6);
        var k2 = Math.pow(1 - Math.abs(Math.sin(t * 5 + p2)), 1.8);
        return 50 + 130 * (0.6 * k1 + 0.4 * k2) + Math.sin(t * 9 + p3) * 8;
      }
      var base = 40 + Math.sin(t * 3 + p1) * 26 + Math.sin(t * 5 + p2) * 16;
      var colH = Math.pow(Math.max(0, Math.sin(t * 9 + p3) + Math.sin(t * 4 + p4) * 0.6), 1.2) * 46;
      return base + colH;
    };
  }

  /* ── 구름 타일 ── */
  function buildCloudTile(pal, seed) {
    var c = mkCanvas(TW, CT), x = c.getContext('2d');
    var rnd = mulberry32(seed * 17 + 9);
    for (var i = 0; i < 10; i++) {
      var cx = 150 + i * (TW - 300) / 9 + (rnd() - 0.5) * 70;
      var cyy = 60 + rnd() * 130;
      var sc = 0.7 + rnd() * 0.95;
      /* 둥근 구름 뭉치 */
      var puffs = [[-58, 8, 34], [-24, -6, 42], [18, -12, 46], [56, 4, 36], [86, 12, 26], [0, 14, 40], [-40, 18, 28]];
      x.save(); x.globalAlpha = 0.92;
      x.fillStyle = pal.cloudShade;
      x.beginPath(); x.ellipse(cx + 8 * sc, cyy + 20 * sc, 82 * sc, 20 * sc, 0, 0, TAU); x.fill();
      x.fillStyle = pal.cloud;
      for (var j = 0; j < puffs.length; j++) {
        x.beginPath(); x.arc(cx + puffs[j][0] * sc, cyy + puffs[j][1] * sc, puffs[j][2] * sc, 0, TAU); x.fill();
      }
      x.restore();
    }
    return c;
  }

  /* ── 먼 능선 타일 ── */
  function buildFarTile(pal, biome, seed) {
    var c = mkCanvas(TW, FT), x = c.getContext('2d');
    var fn = makeFarFn(biome, seed);
    var rnd = mulberry32(seed * 19 + 11);
    var us = [], hs = [];
    for (var u = 0; u <= TW; u += 8) { us.push(u); hs.push(fn(u)); }
    var trace = function () {
      x.beginPath(); x.moveTo(0, FT);
      for (var i = 0; i < us.length; i++) x.lineTo(us[i], FT - hs[i]);
      x.lineTo(TW, FT); x.closePath();
    };
    trace();
    var g = x.createLinearGradient(0, FT - 330, 0, FT);
    g.addColorStop(0, pal.farTop); g.addColorStop(1, pal.farBot);
    x.fillStyle = g; x.fill();
    x.save(); trace(); x.clip();
    if (biome === 'alpine') {
      /* 눈 덮인 봉우리 (눈선 위 흰색) */
      var snowLine = FT - 168;
      x.beginPath(); x.moveTo(0, 0); x.lineTo(TW, 0);
      for (var u2 = TW; u2 >= 0; u2 -= 16) {
        var sy = snowLine + Math.sin(u2 / TW * TAU * 9 + seed) * 16 + Math.sin(u2 / TW * TAU * 4) * 12;
        x.lineTo(u2, sy);
      }
      x.closePath(); x.fillStyle = pal.farSnow || '#ffffff'; x.globalAlpha = 0.94; x.fill(); x.globalAlpha = 1;
      /* 암벽 결 */
      x.strokeStyle = 'rgba(40,70,110,0.18)'; x.lineWidth = 3;
      for (var s = 0; s < 26; s++) {
        var su = rnd() * TW, sh = fn(su), sl = 26 + rnd() * 50;
        x.beginPath(); x.moveTo(su, FT - sh + 10); x.lineTo(su + (rnd() - 0.5) * 24, FT - sh + 10 + sl); x.stroke();
      }
    } else if (biome === 'canyon') {
      /* 지층 줄무늬 */
      for (var k = 0; k < 7; k++) {
        var yy = FT - 34 - k * 42;
        x.fillStyle = 'rgba(60,20,20,0.13)'; x.fillRect(0, yy, TW, 6);
        x.fillStyle = 'rgba(255,220,180,0.10)'; x.fillRect(0, yy - 3, TW, 2.5);
      }
    } else {
      /* 화산 분화구 빛 · 용암 줄기 */
      var cones = fn.cones || [];
      for (var ci = 0; ci < cones.length; ci++) {
        var cc = cones[ci], cy0 = FT - fn(cc.u);
        var cgl = x.createRadialGradient(cc.u, cy0 + 6, 0, cc.u, cy0 + 6, 46);
        cgl.addColorStop(0, 'rgba(255,240,180,0.95)'); cgl.addColorStop(0.4, pal.riverA); cgl.addColorStop(1, 'rgba(255,80,20,0)');
        x.fillStyle = cgl; x.beginPath(); x.arc(cc.u, cy0 + 6, 46, 0, TAU); x.fill();
        x.strokeStyle = pal.riverA; x.globalAlpha = 0.75; x.lineWidth = 5; x.lineCap = 'round';
        x.beginPath(); x.moveTo(cc.u - 4, cy0 + 14); x.bezierCurveTo(cc.u - 16, cy0 + 46, cc.u + 18, cy0 + 70, cc.u + 4, cy0 + 118); x.stroke();
        x.beginPath(); x.moveTo(cc.u + 8, cy0 + 20); x.bezierCurveTo(cc.u + 26, cy0 + 60, cc.u - 10, cy0 + 90, cc.u + 14, cy0 + 140); x.stroke();
        x.globalAlpha = 1;
      }
      for (var s2 = 0; s2 < 10; s2++) {
        var su2 = rnd() * TW, hh2 = fn(su2);
        if (hh2 < 150) continue;
        x.fillStyle = 'rgba(255,120,50,0.25)'; x.fillRect(su2, FT - hh2 + 8, 4, 40 + rnd() * 60);
      }
    }
    x.restore();
    /* 능선 하이라이트 */
    x.beginPath();
    for (var i3 = 0; i3 < us.length; i3++) { if (i3 === 0) x.moveTo(us[i3], FT - hs[i3]); else x.lineTo(us[i3], FT - hs[i3]); }
    x.strokeStyle = pal.farHi; x.globalAlpha = 0.5; x.lineWidth = 2.6; x.lineJoin = 'round'; x.stroke(); x.globalAlpha = 1;
    /* 산 아래 옅은 안개 */
    var hz = x.createLinearGradient(0, FT - 150, 0, FT);
    hz.addColorStop(0, 'rgba(0,0,0,0)'); hz.addColorStop(1, pal.haze);
    x.fillStyle = hz; x.fillRect(0, FT - 150, TW, 150);
    return c;
  }

  /* ── 중경 타일 ── */
  function buildMidTile(pal, biome, seed) {
    var c = mkCanvas(TW, MT), x = c.getContext('2d');
    var fn = makeMidFn(biome, seed);
    var rnd = mulberry32(seed * 23 + 13);
    var us = [], hs = [];
    for (var u = 0; u <= TW; u += 8) { us.push(u); hs.push(fn(u)); }
    var trace = function () {
      x.beginPath(); x.moveTo(0, MT);
      for (var i = 0; i < us.length; i++) x.lineTo(us[i], MT - hs[i]);
      x.lineTo(TW, MT); x.closePath();
    };
    trace();
    var g = x.createLinearGradient(0, MT - 220, 0, MT);
    g.addColorStop(0, pal.midTop); g.addColorStop(1, pal.midBot);
    x.fillStyle = g; x.fill();
    x.save(); trace(); x.clip();
    if (biome === 'alpine') {
      /* 눈선 */
      x.beginPath(); x.moveTo(0, 0); x.lineTo(TW, 0);
      for (var u2 = TW; u2 >= 0; u2 -= 16) x.lineTo(u2, MT - 78 + Math.sin(u2 / TW * TAU * 8 + seed * 2) * 12);
      x.closePath(); x.fillStyle = pal.midHi; x.globalAlpha = 0.9; x.fill(); x.globalAlpha = 1;
    } else if (biome === 'canyon') {
      for (var k = 0; k < 5; k++) { x.fillStyle = 'rgba(40,12,12,0.16)'; x.fillRect(0, MT - 26 - k * 34, TW, 5); }
    } else {
      for (var s = 0; s < 6; s++) { var su = 120 + s * 250 + rnd() * 60; x.fillStyle = 'rgba(255,110,40,0.22)'; x.fillRect(su, MT - 120, 5, 120); }
    }
    x.restore();
    /* 능선 윤곽 */
    x.beginPath();
    for (var i3 = 0; i3 < us.length; i3++) { if (i3 === 0) x.moveTo(us[i3], MT - hs[i3]); else x.lineTo(us[i3], MT - hs[i3]); }
    x.strokeStyle = pal.midHi; x.globalAlpha = 0.45; x.lineWidth = 2.2; x.lineJoin = 'round'; x.stroke(); x.globalAlpha = 1;

    if (biome === 'alpine') {
      /* 능선 위 소나무 숲 (둥글둥글) */
      for (var p = 0; p < 34; p++) {
        var pu = (p / 34) * TW + (rnd() - 0.5) * 30, ph = fn(pu);
        var baseY = MT - ph + 5, hgt = 17 + rnd() * 17;
        drawPineShape(x, pu, baseY, hgt, ['#1b4640', '#1f5248', '#173c3a', '#245a4c'], 0.35);
      }
      /* 폭포 2곳 */
      [360, 1180].forEach(function (wu) {
        var wh = fn(wu), topY = MT - wh + 6;
        var wg = x.createLinearGradient(0, topY, 0, MT);
        wg.addColorStop(0, '#ffffff'); wg.addColorStop(0.5, '#c8f0ff'); wg.addColorStop(1, '#7fd0e8');
        x.fillStyle = wg; x.globalAlpha = 0.9;
        x.beginPath(); x.moveTo(wu - 9, topY); x.lineTo(wu + 9, topY); x.lineTo(wu + 15, MT); x.lineTo(wu - 15, MT); x.closePath(); x.fill();
        x.globalAlpha = 1; x.strokeStyle = 'rgba(255,255,255,0.8)'; x.lineWidth = 2.5;
        for (var wl = 0; wl < 4; wl++) { x.beginPath(); x.moveTo(wu - 6 + wl * 4, topY + 8); x.lineTo(wu - 8 + wl * 5, MT - 6); x.stroke(); }
        x.fillStyle = 'rgba(255,255,255,0.75)'; x.beginPath(); x.ellipse(wu, MT - 4, 26, 9, 0, 0, TAU); x.fill();
      });
    } else if (biome === 'volcano') {
      /* 현무암 주상절리 기둥 + 용암 폭포 */
      for (var col = 0; col < 22; col++) {
        var cu = rnd() * TW, cw = 16 + rnd() * 22, ch = 40 + rnd() * 86;
        x.fillStyle = ['#141018', '#1c161e', '#100c14'][col % 3];
        rr(x, cu, MT - ch, cw, ch + 6, 6); x.fill();
        x.fillStyle = 'rgba(255,110,50,0.35)'; x.fillRect(cu + 2, MT - ch + 6, 2.5, ch * 0.5);
      }
      [520, 1320].forEach(function (wu) {
        var wh = fn(wu), topY = MT - wh + 8;
        var lg = x.createLinearGradient(0, topY, 0, MT);
        lg.addColorStop(0, '#fff0a0'); lg.addColorStop(0.4, pal.riverA); lg.addColorStop(1, pal.riverB);
        x.fillStyle = lg; x.globalAlpha = 0.92;
        x.beginPath(); x.moveTo(wu - 8, topY); x.lineTo(wu + 8, topY); x.lineTo(wu + 13, MT); x.lineTo(wu - 13, MT); x.closePath(); x.fill();
        x.globalAlpha = 1;
        var gl = x.createRadialGradient(wu, MT - 8, 0, wu, MT - 8, 56);
        gl.addColorStop(0, 'rgba(255,230,150,0.8)'); gl.addColorStop(1, 'rgba(255,90,30,0)');
        x.fillStyle = gl; x.beginPath(); x.arc(wu, MT - 8, 56, 0, TAU); x.fill();
      });
    } else {
      /* 협곡 아치 바위 */
      [480, 1120].forEach(function (au) {
        var ah = fn(au) + 60;
        x.fillStyle = 'rgba(40,10,10,0.35)';
        x.beginPath(); x.moveTo(au - 40, MT); x.quadraticCurveTo(au - 44, MT - ah, au, MT - ah - 16); x.quadraticCurveTo(au + 44, MT - ah, au + 40, MT); x.lineTo(au + 20, MT); x.quadraticCurveTo(au + 20, MT - ah + 20, au, MT - ah + 6); x.quadraticCurveTo(au - 20, MT - ah + 20, au - 20, MT); x.closePath(); x.fill();
      });
    }
    /* 아래쪽 옅은 안개 */
    var hz = x.createLinearGradient(0, MT - 110, 0, MT);
    hz.addColorStop(0, 'rgba(0,0,0,0)'); hz.addColorStop(1, pal.haze);
    x.fillStyle = hz; x.fillRect(0, MT - 110, TW, 110);
    return c;
  }


  /* 둥글둥글한 겹겹 소나무 실루엣 (snow 0~1 = 꼭대기 눈 덮임 비율) */
  function drawPineShape(c, px, baseY, hgt, cols, snow) {
    c.fillStyle = '#2a1c14'; c.fillRect(px - hgt * 0.03, baseY - hgt * 0.14, hgt * 0.06, hgt * 0.16);
    var tiers = 5;
    for (var lv = 0; lv < tiers; lv++) {
      var f0 = lv / tiers;
      var cy = baseY - hgt * 0.10 - f0 * hgt * 0.70;
      var hw = hgt * 0.235 * (1 - f0 * 0.64);
      var th = hgt * 0.24;
      c.fillStyle = cols[lv % cols.length];
      c.beginPath();
      c.moveTo(px, cy - th * 1.1);
      c.bezierCurveTo(px + hw * 0.42, cy - th * 0.66, px + hw, cy - th * 0.1, px + hw, cy + th * 0.06);
      c.quadraticCurveTo(px + hw * 0.55, cy + th * 0.24, px, cy + th * 0.1);
      c.quadraticCurveTo(px - hw * 0.55, cy + th * 0.24, px - hw, cy + th * 0.06);
      c.bezierCurveTo(px - hw, cy - th * 0.1, px - hw * 0.42, cy - th * 0.66, px, cy - th * 1.1);
      c.fill();
    }
    if (snow > 0) {
      var ty = baseY - hgt * 0.80, sw = hgt * 0.085;
      c.fillStyle = 'rgba(255,255,255,' + (0.7 + 0.25 * snow) + ')';
      c.beginPath(); c.moveTo(px, ty);
      c.bezierCurveTo(px + sw * 0.5, ty + hgt * 0.08, px + sw, ty + hgt * 0.15, px + sw, ty + hgt * 0.19);
      c.quadraticCurveTo(px, ty + hgt * 0.25, px - sw, ty + hgt * 0.19);
      c.bezierCurveTo(px - sw, ty + hgt * 0.15, px - sw * 0.5, ty + hgt * 0.08, px, ty);
      c.fill();
    }
  }

  /* ── 근경 타일 (큰 바위·소나무·현무암 기둥·오두막) ── */
  function buildNearTile(pal, biome, seed) {
    var c = mkCanvas(TW, NT), x = c.getContext('2d');
    var rnd = mulberry32(seed * 29 + 17);
    function pine(px, baseY, hgt) {
      drawPineShape(x, px, baseY, hgt, ['#153a36', '#1a4840', '#205446', '#27604e'], 0.9);
    }
    if (biome === 'canyon') {
      for (var i = 0; i < 5; i++) {
        var cx = 140 + i * 330 + rnd() * 70, w = 110 + rnd() * 110, h = 150 + rnd() * 110;
        var g = x.createLinearGradient(0, NT - h, 0, NT);
        g.addColorStop(0, pal.nearHi); g.addColorStop(0.25, pal.nearTop); g.addColorStop(1, pal.nearBot);
        x.fillStyle = g;
        x.beginPath(); x.moveTo(cx - w / 2, NT + 6); x.lineTo(cx - w / 2 + 8, NT - h + 22);
        x.quadraticCurveTo(cx - w / 2 + 14, NT - h, cx - w / 4, NT - h); x.lineTo(cx + w / 4, NT - h);
        x.quadraticCurveTo(cx + w / 2 - 14, NT - h, cx + w / 2 - 8, NT - h + 22); x.lineTo(cx + w / 2, NT + 6); x.closePath(); x.fill();
        x.strokeStyle = 'rgba(30,10,10,0.25)'; x.lineWidth = 3;
        for (var s = 1; s < 5; s++) { var yy = NT - h + 22 + s * (h * 0.18); x.beginPath(); x.moveTo(cx - w / 2 + 8, yy); x.lineTo(cx + w / 2 - 6, yy); x.stroke(); }
        x.strokeStyle = pal.nearHi; x.globalAlpha = 0.55; x.lineWidth = 3; x.beginPath(); x.moveTo(cx - w / 4, NT - h + 3); x.lineTo(cx + w / 4, NT - h + 3); x.stroke(); x.globalAlpha = 1;
        /* 작은 선인장·바위 */
        x.fillStyle = 'rgba(0,0,0,0.18)'; x.beginPath(); x.ellipse(cx + w / 2 + 26, NT - 6, 30, 9, 0, 0, TAU); x.fill();
      }
    } else if (biome === 'alpine') {
      for (var p = 0; p < 14; p++) {
        var px = 80 + p * 110 + rnd() * 50, hgt = 130 + rnd() * 120;
        pine(px, NT - 6, hgt);
      }
      /* 오두막 (눈 지붕 + 따뜻한 창문) */
      [600, 1360].forEach(function (hx) {
        x.fillStyle = '#4a3428'; rr(x, hx - 34, NT - 54, 68, 50, 6); x.fill();
        x.fillStyle = '#f4fbff'; x.beginPath(); x.moveTo(hx - 44, NT - 52); x.lineTo(hx, NT - 86); x.lineTo(hx + 44, NT - 52); x.quadraticCurveTo(hx, NT - 58, hx - 44, NT - 52); x.fill();
        x.fillStyle = 'rgba(255,214,110,0.95)'; rr(x, hx - 16, NT - 40, 16, 14, 3); x.fill(); rr(x, hx + 8, NT - 40, 14, 14, 3); x.fill();
        x.fillStyle = '#2a1c14'; rr(x, hx - 5, NT - 26, 12, 22, 3); x.fill();
        glow(x, hx, NT - 34, 34, 'rgba(255,210,110,0.55)', 0.6);
      });
    } else {
      for (var cl = 0; cl < 4; cl++) {
        var bx = 160 + cl * 400 + rnd() * 60;
        for (var col = 0; col < 6; col++) {
          var cw = 26 + rnd() * 24, ch = 70 + rnd() * 150, cx2 = bx + (col - 2.5) * 30;
          x.fillStyle = ['#0e0a10', '#17121a', '#1e1620'][col % 3];
          rr(x, cx2, NT - ch, cw, ch + 8, 7); x.fill();
          x.fillStyle = 'rgba(255,110,50,0.5)'; x.fillRect(cx2 + 5, NT - ch + 10, 3, ch * 0.45);
        }
        var gl2 = x.createRadialGradient(bx, NT - 10, 0, bx, NT - 10, 90);
        gl2.addColorStop(0, 'rgba(255,160,70,0.55)'); gl2.addColorStop(1, 'rgba(255,80,20,0)');
        x.fillStyle = gl2; x.beginPath(); x.ellipse(bx, NT - 8, 90, 30, 0, 0, TAU); x.fill();
      }
    }
    return c;
  }

  function buildTiles(pal, biome, seed) {
    return {
      cloud: buildCloudTile(pal, seed),
      far: buildFarTile(pal, biome, seed),
      mid: buildMidTile(pal, biome, seed),
      near: buildNearTile(pal, biome, seed)
    };
  }

  function drawTileLayer(ctx, tile, scrollPx, topY, destH) {
    var off = ((scrollPx % TW) + TW) % TW;
    ctx.drawImage(tile, -off, topY, TW, destH);
    ctx.drawImage(tile, TW - off, topY, TW, destH);
  }

  /* ── 하늘 (별·극광·해·구름) ── */
  function drawSky(ctx, camX, t) {
    var pal = G.pal, k = VIEW.k, H = VIEW.H, tiles = G.tiles;
    var sky = ctx.createLinearGradient(0, 0, 0, H * 0.86);
    sky.addColorStop(0, pal.skyTop); sky.addColorStop(0.56, pal.skyMid); sky.addColorStop(1, pal.skyBot);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    /* 별 */
    if (pal.stars > 0) {
      var rnd = mulberry32(G.stage.seed * 5 + 77);
      for (var i = 0; i < 90; i++) {
        var sx = rnd() * W, sy = rnd() * H * 0.52, sr = 0.8 + rnd() * 1.8;
        var tw = 0.45 + 0.55 * Math.abs(Math.sin(t * (1 + rnd() * 2) + i));
        ctx.globalAlpha = pal.stars * tw; ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(sx, sy, sr, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    /* 오로라 (알파인 극광) */
    if (pal.aurora) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (var r = 0; r < 3; r++) {
        var y0 = H * (0.12 + r * 0.07), amp = H * 0.05, hgt = H * 0.16;
        var grd = ctx.createLinearGradient(0, y0 - amp, 0, y0 + hgt);
        grd.addColorStop(0, 'rgba(120,255,190,0)'); grd.addColorStop(0.35, 'rgba(90,255,170,0.34)'); grd.addColorStop(0.7, 'rgba(120,200,255,0.22)'); grd.addColorStop(1, 'rgba(190,110,255,0)');
        ctx.fillStyle = grd; ctx.beginPath();
        for (var x = 0; x <= W; x += 32) { var yy = y0 + Math.sin(x * 0.004 + t * 0.45 + r * 1.9) * amp + Math.sin(x * 0.011 - t * 0.3 + r) * amp * 0.4; if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy); }
        for (var x2 = W; x2 >= 0; x2 -= 32) { var yy2 = y0 + hgt + Math.sin(x2 * 0.004 + t * 0.45 + r * 1.9) * amp; ctx.lineTo(x2, yy2); }
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    /* 해 / 달 */
    var sx2 = pal.sunX * W, sy2 = pal.sunY * H, sr2 = pal.sunR * k;
    glow(ctx, sx2, sy2, sr2 * 4.2, pal.sunGlow, 0.9);
    var sg = ctx.createRadialGradient(sx2 - sr2 * 0.3, sy2 - sr2 * 0.3, sr2 * 0.1, sx2, sy2, sr2);
    sg.addColorStop(0, '#ffffff'); sg.addColorStop(0.55, pal.sun); sg.addColorStop(1, pal.sun);
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sx2, sy2, sr2, 0, TAU); ctx.fill();
    if (pal.stars > 0.5) { ctx.fillStyle = 'rgba(150,170,210,0.35)'; ctx.beginPath(); ctx.arc(sx2 - sr2 * 0.28, sy2 - sr2 * 0.2, sr2 * 0.18, 0, TAU); ctx.arc(sx2 + sr2 * 0.3, sy2 + sr2 * 0.22, sr2 * 0.13, 0, TAU); ctx.fill(); }
    /* 구름 */
    if (tiles && tiles.cloud) drawTileLayer(ctx, tiles.cloud, camX * 0.05, H * 0.50 - CT * k, CT * k);
  }

  /* ── 지형선 (월드 x → 화면 y) ── */
  function groundY(wx) {
    var st = G.stage, k = VIEW.k, H = VIEW.H;
    var u = wx * 0.0015, sd = st.seed * 0.37;
    var hill = Math.sin(u + sd) * 0.5 + Math.sin(u * 2.1 + sd * 1.7) * 0.26 + Math.sin(u * 0.47 + sd * 0.6) * 0.5;
    return H - (128 + 10 * Math.sin(wx * 0.006 + sd)) * k - hill * 42 * k * (st.amp || 1);
  }

  /* ── 지면 (모래·눈·현무암 + 강/용암 + 자갈) ── */
  function drawGroundLayer(ctx, camX, t) {
    var pal = G.pal, st = G.stage, k = VIEW.k, H = VIEW.H, biome = st.biome;
    var step = 28, x0 = Math.floor(camX / step) * step;
    /* 지면 채우기 */
    ctx.beginPath(); ctx.moveTo(-20, H + 20);
    for (var wx = x0; wx <= camX + W + step; wx += step) ctx.lineTo(wx - camX, groundY(wx));
    ctx.lineTo(W + 20, H + 20); ctx.closePath();
    var g = ctx.createLinearGradient(0, H - 230 * k, 0, H);
    g.addColorStop(0, pal.groundTop); g.addColorStop(0.42, pal.groundMid); g.addColorStop(1, pal.groundLow);
    ctx.fillStyle = g; ctx.fill();
    /* 지형선 하이라이트 */
    ctx.beginPath();
    for (var wx2 = x0; wx2 <= camX + W + step; wx2 += step) { var yy = groundY(wx2) ; if (wx2 === x0) ctx.moveTo(wx2 - camX, yy); else ctx.lineTo(wx2 - camX, yy); }
    ctx.strokeStyle = pal.groundLine; ctx.globalAlpha = 0.85; ctx.lineWidth = 2.6; ctx.lineJoin = 'round'; ctx.stroke(); ctx.globalAlpha = 1;
    /* 지층선 */
    ctx.save(); ctx.globalAlpha = 0.16; ctx.strokeStyle = '#000'; ctx.lineWidth = 3;
    [30, 66].forEach(function (d, di) {
      ctx.beginPath();
      for (var wx3 = x0; wx3 <= camX + W + step; wx3 += step) { var y3 = groundY(wx3) + d * k + Math.sin(wx3 * 0.01 + di) * 5; if (wx3 === x0) ctx.moveTo(wx3 - camX, y3); else ctx.lineTo(wx3 - camX, y3); }
      ctx.stroke();
    });
    ctx.restore();
    /* 강 / 용암 줄기 */
    var rl = pal.riverKind === 'lava' ? 58 : 46;
    ctx.beginPath();
    for (var wx4 = x0; wx4 <= camX + W + step; wx4 += step) { var y4 = groundY(wx4) + 18 * k; if (wx4 === x0) ctx.moveTo(wx4 - camX, y4); else ctx.lineTo(wx4 - camX, y4); }
    for (var wx5 = camX + W + step; wx5 >= x0; wx5 -= step) ctx.lineTo(wx5 - camX, groundY(wx5) + rl * k);
    ctx.closePath();
    var rg = ctx.createLinearGradient(0, H - 120 * k, 0, H);
    rg.addColorStop(0, pal.riverA); rg.addColorStop(1, pal.riverB);
    ctx.fillStyle = rg; ctx.fill();
    /* 물결 / 용암 하이라이트 */
    var seg = 76, hs = Math.floor((camX - 80) / seg) * seg;
    ctx.save();
    for (var wx6 = hs; wx6 < camX + W + seg; wx6 += seg) {
      var sx = wx6 - camX + ((wx6 / seg) % 2) * 24;
      var sy = groundY(wx6) + (26 + ((wx6 / seg) % 3) * 9) * k;
      var ph = (t * 1.6 + (wx6 / seg) * 0.7) % 1;
      ctx.globalAlpha = 0.25 + 0.35 * Math.sin(ph * Math.PI);
      ctx.fillStyle = pal.riverHi;
      ctx.beginPath(); ctx.ellipse(sx + 20, sy, 22 * (0.5 + 0.5 * Math.sin(ph * Math.PI)), 2.6 * k, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
    if (pal.riverKind === 'lava') {
      ctx.save(); ctx.globalAlpha = 0.28 + 0.08 * Math.sin(t * 3); ctx.fillStyle = pal.riverA; ctx.fillRect(0, H - 76 * k, W, 46 * k); ctx.globalCompositeOperation = 'lighter';
      ctx.restore();
    }
    /* 작은 돌·풀 (월드 해시) */
    var pstep = 118, ps = Math.floor((camX - 120) / pstep) * pstep;
    for (var wx7 = ps; wx7 < camX + W + 120; wx7 += pstep) {
      var hsh = Math.abs(Math.sin(wx7 * 12.9898 + st.seed) * 43758.5453) % 1;
      var px = wx7 - camX + hsh * 60, py = groundY(wx7) + 5 * k;
      if (biome === 'alpine') {
        ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.ellipse(px, py, 20 + hsh * 16, 5 * k, 0, 0, TAU); ctx.fill();
      } else if (biome === 'volcano') {
        ctx.fillStyle = 'rgba(20,16,24,0.85)'; ctx.beginPath(); ctx.ellipse(px, py, 10 + hsh * 12, 6 * k, 0, 0, TAU); ctx.fill();
        if (hsh > 0.5) { ctx.fillStyle = 'rgba(255,120,50,0.55)'; ctx.beginPath(); ctx.ellipse(px + 4, py - 2, 4, 2, 0, 0, TAU); ctx.fill(); }
      } else {
        ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(px, py + 3, 13 + hsh * 10, 5 * k, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,220,170,0.18)'; ctx.beginPath(); ctx.ellipse(px - 2, py, 9 + hsh * 8, 3.5 * k, 0, 0, TAU); ctx.fill();
      }
    }
  }

  /* ── 날씨 오버레이 (모래폭풍·눈보라·폭우·재·불티) ── */
  function drawWeather(ctx, t) {
    var w = G.pal.weather, H = VIEW.H;
    if (!w || w === 'none') return;
    var i, sd;
    if (w === 'dust') {
      ctx.save();
      var dg = ctx.createLinearGradient(0, 0, W, 0); dg.addColorStop(0, 'rgba(255,200,130,0.26)'); dg.addColorStop(1, 'rgba(255,180,100,0.08)');
      ctx.fillStyle = dg; ctx.fillRect(0, 0, W, H);
      for (i = 0; i < 46; i++) {
        sd = (Math.sin(i * 91.7) * 43758.5) % 1; sd = Math.abs(sd);
        var x = ((i * 173.3 + t * (380 + sd * 520)) % (W + 240)) - 120;
        var y = (sd * H * 0.95 + Math.sin(t * 2 + i) * 18 + H * 0.05);
        ctx.globalAlpha = 0.16 + 0.2 * sd; ctx.strokeStyle = '#ffe8c0'; ctx.lineWidth = 1.6 + sd * 2;
        ctx.beginPath(); ctx.moveTo(W - x, y); ctx.lineTo(W - x + 70 + sd * 90, y + 5); ctx.stroke();
      }
      ctx.restore();
    } else if (w === 'snow') {
      ctx.save();
      for (i = 0; i < 70; i++) {
        sd = Math.abs(Math.sin(i * 37.3) * 43758.5) % 1;
        var sx = ((i * 129.7 + t * -(60 + sd * 120)) % (W + 40) + W + 40) % (W + 40) - 20;
        var sy = ((sd * H + t * (70 + sd * 110) + Math.sin(t * 1.5 + i) * 26) % (H + 30) + H + 30) % (H + 30) - 15;
        ctx.globalAlpha = 0.55 + 0.4 * sd; ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(sx, sy, 1.6 + sd * 3.2, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = 'rgba(235,245,255,0.14)'; ctx.fillRect(0, 0, W, H);
      ctx.restore();
    } else if (w === 'rain') {
      ctx.save();
      for (i = 0; i < 80; i++) {
        sd = Math.abs(Math.sin(i * 57.1) * 43758.5) % 1;
        var rx = ((i * 167.9 - t * 260 * (0.8 + sd)) % (W + 80) + W + 80) % (W + 80) - 40;
        var ry = ((sd * H + t * (820 + sd * 500)) % (H + 60) + H + 60) % (H + 60) - 30;
        ctx.globalAlpha = 0.2 + 0.26 * sd; ctx.strokeStyle = '#cfe0ff'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 7, ry + 24 + sd * 12); ctx.stroke();
      }
      var fl = Math.pow(Math.max(0, Math.sin(t * 1.9) * Math.sin(t * 0.73 + 1.3)), 24);
      if (fl > 0.02) { ctx.fillStyle = 'rgba(220,235,255,' + (0.5 * fl) + ')'; ctx.fillRect(0, 0, W, H); }
      ctx.restore();
    } else if (w === 'ash') {
      ctx.save();
      ctx.fillStyle = 'rgba(120,110,110,0.12)'; ctx.fillRect(0, 0, W, H);
      for (i = 0; i < 54; i++) {
        sd = Math.abs(Math.sin(i * 43.7) * 43758.5) % 1;
        var ax = ((i * 141.3 - t * (40 + sd * 80)) % (W + 40) + W + 40) % (W + 40) - 20;
        var ay = ((sd * H + t * (36 + sd * 62) + Math.sin(t + i) * 20) % (H + 30) + H + 30) % (H + 30) - 15;
        ctx.globalAlpha = 0.3 + 0.4 * sd; ctx.fillStyle = (i % 7 === 0) ? '#ffb070' : '#c8c0c0';
        ctx.beginPath(); ctx.arc(ax, ay, 1.4 + sd * 2.6, 0, TAU); ctx.fill();
      }
      ctx.restore();
    } else if (w === 'ember') {
      ctx.save();
      for (i = 0; i < 52; i++) {
        sd = Math.abs(Math.sin(i * 53.3) * 43758.5) % 1;
        var ex = ((i * 151.1 - t * (60 + sd * 100)) % (W + 40) + W + 40) % (W + 40) - 20;
        var ey = H - ((sd * H + t * (110 + sd * 150)) % (H + 40)) - 10;
        var ea = 0.35 + 0.55 * Math.abs(Math.sin(t * 2.4 + i * 1.7));
        ctx.globalAlpha = ea; ctx.fillStyle = (i % 3 === 0) ? '#fff0b0' : '#ff8a3a';
        ctx.beginPath(); ctx.arc(ex + Math.sin(t * 1.8 + i) * 14, ey, 1.4 + sd * 2.2, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
  }
  /* ═══════════════════════════════════════════════════════════════
     입체 동굴 · 터널 구간 (2026-12-26 v2)
     세 가지 형태: 'down' 하강 지하 동굴 · 'up' 상승 상층 동굴 · 'flat' 수평 터널
     st.caves = [[x0, x1, kind], ...]
     · 동굴 안에서는 천장(top)·바닥(bot) 바위에 닿으면 즉사 추락
     · 입구 램프(CAVE_RAMP)로 천장·바닥이 완만하게 갈라져 들어간다
     · 입구 앞 안내 화살표(▼/▲)와 바위 가장자리 위험 접근 발광
     ═══════════════════════════════════════════════════════════════ */
  var CAVE_RAMP = 640;
  var CAVE_MIN_GAP = 750;                 /* 동굴 사이 최소 개활 하늘 간격 (px) */
  var CAVE_MIN_LEN = CAVE_RAMP * 2 + 200; /* 램프 2개 + 최소 통로 200px */
  var CAVE_ARENA_PAD = 450;               /* 보스 아레나 시작(stageLen - W) 전 종료 여유 */
  var CAVE_UP_CEIL = 0.175;               /* 상층 동굴 천장 — 상단 HUD 슬림 스트립 아래 (≥ 16%H) */
  var CAVE_UP_FLOOR = 0.675;              /* 상층 동굴 바닥 → 통로 높이 50%H */
  var CAVE_OPEN_TOP = 0.12;               /* 개활 하늘 상한: H*0.12 + 26k (≈15.6%H) — HUD 아래 */
  var CAVE_THEMES = {
    canyon: {
      rockTop: '#8a4f34', rockMid: '#55291c', rockLow: '#2a120e', strata: 'rgba(16,5,5,0.45)',
      rim: '#c88252', rimHi: '#ffcf9a', spike: '#3c1c14',
      steel: '#6a6e7c', steelHi: '#b4c0d4', steelDk: '#22262e',
      pipe: '#9a6038', pipeHi: '#e0a870',
      lamp: '#ffd27a', lampCore: '#fff8d8', glow: 'rgba(255,196,104,1)', cone: 'rgba(255,210,130,0.22)',
      mineral: '#4ff2e0', mineralGlow: 'rgba(80,242,224,1)',
      river: '#5fe8f4', riverGlow: 'rgba(70,220,240,1)',
      dark: 'rgba(12,8,14,0.58)', floorDark: 'rgba(10,6,10,0.52)',
      wallTop: 'rgba(30,18,16,0.92)', wallMid: 'rgba(44,26,22,0.86)', wallLow: 'rgba(20,12,12,0.9)',
      backRock: 'rgba(8,4,5,0.34)',
      beacon: '#ffb03a', sign: '#ffe0a0'
    },
    alpine: {
      rockTop: '#c8e6fa', rockMid: '#6f9ac4', rockLow: '#2c4a6c', strata: 'rgba(20,44,78,0.42)',
      rim: '#bfe2ff', rimHi: '#ffffff', spike: '#c4eaff',
      steel: '#8ea4bc', steelHi: '#e0f0ff', steelDk: '#26364a',
      pipe: '#6a8aa8', pipeHi: '#c0dcf4',
      lamp: '#ffe2a0', lampCore: '#fffbe8', glow: 'rgba(255,224,150,1)', cone: 'rgba(255,232,170,0.22)',
      mineral: '#8af6ff', mineralGlow: 'rgba(120,240,255,1)',
      river: '#9af2ff', riverGlow: 'rgba(120,240,255,1)',
      dark: 'rgba(8,18,38,0.58)', floorDark: 'rgba(8,14,30,0.54)',
      wallTop: 'rgba(20,34,58,0.92)', wallMid: 'rgba(36,56,86,0.86)', wallLow: 'rgba(12,22,40,0.9)',
      backRock: 'rgba(4,10,22,0.36)',
      beacon: '#ffb03a', sign: '#e8f6ff'
    },
    volcano: {
      rockTop: '#5a3a3a', rockMid: '#2e1a1e', rockLow: '#140a10', strata: 'rgba(0,0,0,0.48)',
      rim: '#a0522e', rimHi: '#ffa060', spike: '#1c1014',
      steel: '#565a6a', steelHi: '#a8b0c8', steelDk: '#1c1e26',
      pipe: '#74483a', pipeHi: '#d88a5a',
      lamp: '#ffb45a', lampCore: '#fff0c0', glow: 'rgba(255,150,70,1)', cone: 'rgba(255,160,90,0.24)',
      mineral: '#ff9a3a', mineralGlow: 'rgba(255,140,60,1)',
      river: '#ffc04a', riverGlow: 'rgba(255,110,40,1)',
      dark: 'rgba(14,6,10,0.62)', floorDark: 'rgba(12,4,8,0.56)',
      wallTop: 'rgba(36,20,22,0.93)', wallMid: 'rgba(52,28,26,0.88)', wallLow: 'rgba(22,10,12,0.92)',
      backRock: 'rgba(6,2,4,0.4)',
      beacon: '#ff8a4a', sign: '#ffd8a0'
    }
  };
  function caveTheme() { return CAVE_THEMES[(G.stage && G.stage.biome) || 'canyon'] || CAVE_THEMES.canyon; }
  function caveSegs() { return (G.stage && G.stage.caves) ? G.stage.caves : []; }
  function caveHash(wx, sd) { var v = Math.sin(wx * 12.9898 + sd * 78.233) * 43758.5453; return v - Math.floor(v); }
  function caveKindOf(seg) { return (seg && seg[2]) ? seg[2] : 'flat'; }
  function caveWob(wx) {
    var st = G.stage, k = VIEW.k, sd = st ? st.seed * 0.61 : 1;
    return (Math.sin(wx * 0.0062 + sd) * 7 + Math.sin(wx * 0.0165 + sd * 1.9) * 3.5) * k;
  }
  /* 구간 하나 안에서의 기하(천장 top · 바닥 bot · 깊이 d) */
  function caveGeomIn(seg, wx) {
    var kind = caveKindOf(seg), H = VIEW.H, k = VIEW.k;
    var a = smoothstep(0, 1, (wx - seg[0]) / CAVE_RAMP);
    var b = smoothstep(0, 1, (seg[1] - wx) / CAVE_RAMP);
    var d = clamp(Math.min(a, b), 0, 1);
    var tunTop, tunBot;
    if (kind === 'down') { tunTop = H * 0.53 + caveWob(wx) * 0.6; tunBot = H * 0.965; }
    else if (kind === 'up') { tunTop = H * CAVE_UP_CEIL + caveWob(wx) * 0.3; tunBot = H * CAVE_UP_FLOOR; }
    else { tunTop = H * 0.225 + caveWob(wx); tunBot = groundY(wx); }
    var top = lerp(-24, tunTop, d);
    var gy = groundY(wx);
    var bot = (kind === 'flat') ? gy : lerp(gy, tunBot, d);
    return { on: true, kind: kind, top: top, bot: bot, d: d };
  }
  /* 월드 x 의 동굴 기하 (구간 밖이면 on:false) */
  function caveGeomAt(wx) {
    var segs = caveSegs();
    for (var i = 0; i < segs.length; i++) {
      var s = segs[i];
      if (wx >= s[0] && wx <= s[1]) { var g = caveGeomIn(s, wx); g.si = i; g.seg = s; return g; }
    }
    return { on: false, kind: null, top: -999, bot: 99999, d: 0, si: -1, seg: null };
  }
  function caveDepthAt(wx) { var g = caveGeomAt(wx); return g.on ? g.d : 0; }
  function caveKindAt(wx) { var g = caveGeomAt(wx); return g.on ? g.kind : null; }
  /* 동굴 천장 y (구간 밖 -999) — 기존 이름 유지 */
  function caveTopY(wx) { var g = caveGeomAt(wx); return g.on ? g.top : -999; }
  function caveBotY(wx) { var g = caveGeomAt(wx); return g.on ? g.bot : 99999; }
  function caveCeilY(wx) { return caveTopY(wx); }
  /* 충돌 · 적 위치 보정용: 구간 안쪽 천장 y, 구간 밖은 0 */
  function caveCeilFor(wx) { var y = caveTopY(wx); return y > 0 ? y : 0; }
  /* 지면: 동굴 안에서는 동굴 바닥(구간 밖은 지형 지면) */
  function floorYAt(wx) { var g = caveGeomAt(wx); return g.on ? g.bot : groundY(wx); }

  function caveLabel(kind, which) {
    if (which > 0) return '출구 ▶';
    if (kind === 'down') return '▼ 지하 동굴';
    if (kind === 'up') return '▲ 상층 동굴';
    return '▼ 지하 터널';
  }
  function caveGuideLabel(kind) {
    if (kind === 'down') return '▼ 지하 동굴 진입';
    if (kind === 'up') return '▲ 상층 동굴 진입';
    return '▼ 수평 터널 진입';
  }

  /* 동굴 아치 표지판 위치: 아치가 터널 천장과 만나는 지점(jx) 기준 — 항상 HUD 아래·천장 옆에 깔끔하게 */
  function caveSignPos(seg, which) {
    var x0 = seg[0], x1 = seg[1];
    var jx = which < 0 ? x0 + CAVE_RAMP : x1 - CAVE_RAMP;
    var jy = caveGeomIn(seg, clamp(jx, x0, x1)).top;
    var hb = hudBottomY();
    var above = jy >= hb + 92;                       /* 천장 위 바위에 표지판 자리가 있으면 위쪽에 */
    return { x: jx, y: jy, above: above, hb: hb,
      lampY: above ? jy - 26 : jy + 26 * Math.max(0.8, VIEW.k),
      chipY: above ? jy - 62 : jy + 62, chipHalf: 13 };
  }
  function caveGuideX(seg) { return seg[0] - 220; }

  /* 입구·출구 강철 아치 + 경고등 + 표지판 */
  function drawCaveMouth(ctx, th, seg, camX, t, which) {
    var x0 = seg[0], x1 = seg[1], kind = caveKindOf(seg);
    var a = which < 0 ? x0 : x1 - CAVE_RAMP;
    var b = which < 0 ? x0 + CAVE_RAMP : x1;
    if (b - camX < -80 || a - camX > W + 80) return;
    /* 표지판 페이드 — 입구: 진입하며 사라짐 / 출구: 출구에 가까워질 때 나타나 빠져나가면 사라짐 */
    var pf = G.player ? G.player.wx : 0;
    var signFade = which < 0
      ? clamp((x0 + CAVE_RAMP + 160 - pf) / 160, 0, 1)
      : clamp((pf - (x1 - 900)) / 180, 0, 1) * clamp((x1 + 260 - pf) / 160, 0, 1);
    var k = VIEW.k, H = VIEW.H;
    var pts = [], i, wx;
    for (i = 0; i <= 14; i++) { wx = a + (b - a) * i / 14; pts.push([wx - camX, caveGeomIn(seg, wx).top]); }
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    var trace = function () { ctx.beginPath(); for (var j = 0; j < pts.length; j++) { if (j === 0) ctx.moveTo(pts[j][0], pts[j][1]); else ctx.lineTo(pts[j][0], pts[j][1]); } };
    /* 강철 보강 아치 밴드 */
    trace(); ctx.strokeStyle = th.steelDk; ctx.lineWidth = 19; ctx.stroke();
    trace(); ctx.strokeStyle = th.steel; ctx.lineWidth = 12; ctx.stroke();
    trace(); ctx.strokeStyle = th.steelHi; ctx.lineWidth = 3; ctx.globalAlpha = 0.85; ctx.stroke(); ctx.globalAlpha = 1;
    /* 리벳 */
    ctx.fillStyle = th.steelDk;
    for (i = 2; i < pts.length - 1; i += 3) { ctx.beginPath(); ctx.arc(pts[i][0], pts[i][1], 2.4, 0, TAU); ctx.fill(); }
    /* 경고등·표지판: 아치가 터널 천장과 만나는 지점에 단다 (HUD 밑으로 깔리지 않는다) */
    var sp = caveSignPos(seg, which);
    var bx2 = sp.x - camX, by2 = sp.lampY;
    var bl = 0.55 + 0.45 * Math.sin(t * 7 + which * 1.7);
    if (signFade > 0.01) {
      ctx.globalAlpha = signFade;
      glow(ctx, bx2, by2, 46, th.beacon, 0.42 + 0.34 * bl);
      ctx.fillStyle = th.steelDk; rr(ctx, bx2 - 14, by2 - 17, 28, 15, 5); ctx.fill();
      ctx.fillStyle = th.steel; rr(ctx, bx2 - 12, by2 - 15.5, 24, 4, 2); ctx.fill();
      ctx.fillStyle = bl > 0.5 ? '#fff2c8' : th.beacon; ctx.beginPath(); ctx.arc(bx2, by2 - 8, 5.2, 0, TAU); ctx.fill();
      /* 안내 표지판 */
      var tip = caveLabel(kind, which);
      var sx2 = bx2, sy2 = sp.chipY;
      ctx.font = '900 14px Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      var tw = ctx.measureText(tip).width + 26;
      ctx.fillStyle = 'rgba(10,12,20,0.86)'; rr(ctx, sx2 - tw / 2, sy2 - 13, tw, 26, 9); ctx.fill();
      ctx.strokeStyle = th.beacon; ctx.lineWidth = 2; rr(ctx, sx2 - tw / 2, sy2 - 13, tw, 26, 9); ctx.stroke();
      ctx.fillStyle = th.sign; ctx.fillText(tip, sx2, sy2 + 0.5);
    }
    ctx.restore();
  }

  /* 입구 앞 안내 화살표 비콘 (동굴이 화면에 들어오기 전부터 미리 보인다) */
  function chevron(ctx, x, y, dir, size, col, alpha) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = col; ctx.lineWidth = Math.max(3, size * 0.26); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x - size, y - dir * size * 0.5); ctx.lineTo(x, y + dir * size * 0.42); ctx.lineTo(x + size, y - dir * size * 0.5);
    ctx.stroke(); ctx.restore();
  }
  function drawCaveGuide(ctx, th, seg, camX, t) {
    var kind = caveKindOf(seg), x0 = seg[0];
    var gx = caveGuideX(seg);          /* 개활 하늘 간격 안, 동굴 입구보다 충분히 앞 */
    var sx = gx - camX;
    if (sx < -200 || sx > W + 200) return;
    var H = VIEW.H, k = VIEW.k;
    var isDown = kind === 'down', isUp = kind === 'up';
    var col = isDown ? '#ff9a3a' : (isUp ? '#5ae0ff' : '#ffcf5a');
    var baseY = isDown ? H * 0.40 : (isUp ? H * 0.36 : H * 0.40);
    var pulse = 0.65 + 0.35 * Math.sin(t * 6);
    ctx.save();
    glow(ctx, sx, baseY, 130 * Math.max(0.8, k), col, 0.30 * pulse);
    /* 움직이는 쉐브론 3개 — down 이면 아래로, up 이면 위로 */
    for (var i = 0; i < 3; i++) {
      var ph = ((t * 1.5 + i * 0.33) % 1);
      var off = (ph - 0.5) * 30 * Math.max(0.8, k);
      var dir = isUp ? -1 : 1;
      var cy = baseY + dir * (58 * Math.max(0.8, k) + off);
      var al = clamp(1 - Math.abs(ph - 0.5) * 2.0, 0, 1);
      chevron(ctx, sx, cy, dir, 15 * Math.max(0.85, k), col, 0.35 + 0.65 * al);
    }
    /* 라벨 칩 */
    var label = caveGuideLabel(kind);
    var fs = Math.round(15 * Math.min(1.5, Math.max(0.95, k)));
    ctx.font = '900 ' + fs + 'px Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var tw = ctx.measureText(label).width + 28;
    var chipY = baseY - 26 * Math.max(0.8, k);
    ctx.fillStyle = 'rgba(8,12,24,0.88)'; rr(ctx, sx - tw / 2, chipY - fs * 0.85, tw, fs * 1.7, 10); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 2.5; rr(ctx, sx - tw / 2, chipY - fs * 0.85, tw, fs * 1.7, 10); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.fillText(label, sx, chipY + 1);
    /* 입구까지 이어지는 점선 유도선 */
    ctx.setLineDash([10, 10]); ctx.lineDashOffset = -t * 60;
    ctx.strokeStyle = col; ctx.globalAlpha = 0.5; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(sx + 26, chipY); ctx.lineTo(sx + Math.min(150, x0 - gx), chipY); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  function drawCaveLayer(ctx, camX, t) {
    var st = G.stage;
    if (!st || !st.caves || !st.caves.length) return;
    var H = VIEW.H, k = VIEW.k, segs = st.caves;
    var th = caveTheme(), sd = st.seed;
    for (var si = 0; si < segs.length; si++) {
      var seg = segs[si], x0 = seg[0], x1 = seg[1], kind = caveKindOf(seg);
      if (x1 < camX - 120 || x0 > camX + W + 120) continue;
      /* 입구 안내 비콘 (동굴 밖 구간) */
      drawCaveGuide(ctx, th, seg, camX, t);

      var ax = Math.max(x0, camX - 40), bx = Math.min(x1, camX + W + 40);
      if (bx <= ax) continue;
      var step = Math.max(12, (bx - ax) / 56);
      var pts = [], wx, g;
      for (wx = ax; wx < bx; wx += step) { g = caveGeomIn(seg, wx); pts.push({ x: wx - camX, wx: wx, top: g.top, bot: g.bot, d: g.d }); }
      g = caveGeomIn(seg, bx); pts.push({ x: bx - camX, wx: bx, top: g.top, bot: g.bot, d: g.d });
      var nP = pts.length, i;

      /* ① 내부를 지하 암벽으로 덮기 (천장 ~ 바닥) */
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].top);
      for (i = 1; i < nP; i++) ctx.lineTo(pts[i].x, pts[i].top);
      for (i = nP - 1; i >= 0; i--) ctx.lineTo(pts[i].x, pts[i].bot);
      ctx.closePath();
      ctx.save(); ctx.clip();
      var ig = ctx.createLinearGradient(0, H * 0.08, 0, H * 0.95);
      ig.addColorStop(0, th.wallTop); ig.addColorStop(0.5, th.wallMid); ig.addColorStop(1, th.wallLow);
      ctx.fillStyle = ig; ctx.fillRect(ax - camX - 10, -20, bx - ax + 40, H + 60);
      /* 동굴 안쪽 원경 암벽 실루엣: 석순·기둥·돌출부 */
      ctx.fillStyle = th.backRock;
      var rs = Math.floor(ax / 130) * 130;
      for (var rwx = rs; rwx <= bx + 130; rwx += 130) {
        var rh = caveHash(rwx + 1.9, sd * 1.3);
        var rgm = caveGeomIn(seg, clamp(rwx, x0, x1));
        var rpx = rwx - camX + rh * 70, rgy = rgm.bot, rty = rgm.top;
        if (rgm.d < 0.55) continue;
        if (rh < 0.38) {
          /* 바닥에서 솟은 석순 */
          var rsz = (22 + rh * 56) * k + 8;
          ctx.beginPath(); ctx.moveTo(rpx - rsz * 0.34, rgy + 3); ctx.lineTo(rpx - rsz * 0.06, rgy - rsz); ctx.lineTo(rpx + rsz * 0.34, rgy + 3); ctx.closePath(); ctx.fill();
        } else if (rh < 0.62) {
          /* 천장~바닥을 잇는 굵은 동굴 기둥 (통로 가운데는 비워 둔다) */
          var colW = (14 + rh * 16) * k + 6;
          ctx.beginPath(); ctx.moveTo(rpx - colW * 0.5, rty); ctx.quadraticCurveTo(rpx - colW * 0.9, (rty + rgy) / 2, rpx - colW * 0.7, rgy + 3);
          ctx.lineTo(rpx + colW * 0.7, rgy + 3); ctx.quadraticCurveTo(rpx + colW * 0.85, (rty + rgy) / 2, rpx + colW * 0.5, rty); ctx.closePath(); ctx.fill();
        } else if (rh < 0.8) {
          /* 천장에서 내려온 굵은 석종 */
          var rsw = (18 + rh * 22) * k + 6, rDep = (26 + rh * 38) * k;
          ctx.beginPath(); ctx.moveTo(rpx - rsw, rty); ctx.lineTo(rpx + rsw, rty); ctx.lineTo(rpx + rsw * 0.2, rty + rDep); ctx.closePath(); ctx.fill();
        }
      }
      ctx.restore();
      ctx.restore();

      /* ② 천장 바위 (불투명) + 지층·균열 */
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(pts[0].x, -24);
      for (i = 0; i < nP; i++) ctx.lineTo(pts[i].x, Math.max(-24, pts[i].top));
      ctx.lineTo(pts[nP - 1].x, -24); ctx.closePath();
      var cg = ctx.createLinearGradient(0, 0, 0, H * 0.56);
      cg.addColorStop(0, th.rockLow); cg.addColorStop(0.52, th.rockMid); cg.addColorStop(1, th.rockTop);
      ctx.fillStyle = cg; ctx.fill();
      ctx.save(); ctx.clip();
      ctx.lineWidth = 2.4;
      for (var li = 0; li < 11; li++) {
        ctx.strokeStyle = th.strata;
        ctx.beginPath();
        var ly0 = H * 0.03 + li * H * 0.05;
        var first = true;
        for (var lx = ax - 48; lx <= bx + 48; lx += 48) {
          var yy = ly0 + Math.sin(lx * 0.011 + li * 1.7 + sd) * 5 * k + Math.sin(lx * 0.027 + li) * 2 * k;
          if (first) { ctx.moveTo(lx - camX, yy); first = false; } else ctx.lineTo(lx - camX, yy);
        }
        ctx.stroke();
      }
      ctx.strokeStyle = th.strata; ctx.lineWidth = 1.8;
      var ks = Math.floor(ax / 150) * 150;
      for (var kx = ks; kx < bx + 150; kx += 150) {
        var kh = caveHash(kx, sd);
        if (kh < 0.35) continue;
        var kpx = kx + kh * 80 - camX, ky0 = H * 0.015, ky1 = (0.08 + kh * 0.22) * H;
        ctx.beginPath(); ctx.moveTo(kpx, ky0); ctx.lineTo(kpx + (kh - 0.5) * 24, (ky0 + ky1) / 2); ctx.lineTo(kpx + (kh - 0.5) * 10, ky1); ctx.stroke();
      }
      ctx.restore();
      ctx.restore();

      /* ③ 바닥 바위 (불투명) — 동굴 바닥 아래를 채운다 */
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].bot);
      for (i = 1; i < nP; i++) ctx.lineTo(pts[i].x, pts[i].bot);
      ctx.lineTo(pts[nP - 1].x, H + 30);
      ctx.lineTo(pts[0].x, H + 30);
      ctx.closePath();
      var fg = ctx.createLinearGradient(0, H * 0.55, 0, H);
      fg.addColorStop(0, th.rockTop); fg.addColorStop(0.35, th.rockMid); fg.addColorStop(1, th.rockLow);
      ctx.fillStyle = fg; ctx.fill();
      ctx.save(); ctx.clip();
      ctx.lineWidth = 2.2;
      for (var fj = 0; fj < 6; fj++) {
        ctx.strokeStyle = th.strata;
        ctx.beginPath();
        var fy0 = H * 0.60 + fj * H * 0.055;
        var first2 = true;
        for (var fx = ax - 48; fx <= bx + 48; fx += 48) {
          var fyy = fy0 + Math.sin(fx * 0.012 + fj * 1.3 + sd) * 4 * k;
          if (first2) { ctx.moveTo(fx - camX, fyy); first2 = false; } else ctx.lineTo(fx - camX, fyy);
        }
        ctx.stroke();
      }
      ctx.restore();
      ctx.restore();

      /* ④ 천장·바닥 가장자리 림 하이라이트 */
      ctx.save();
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.beginPath();
      for (i = 0; i < nP; i++) { var cty = Math.max(-24, pts[i].top); if (i === 0) ctx.moveTo(pts[i].x, cty); else ctx.lineTo(pts[i].x, cty); }
      ctx.strokeStyle = th.rim; ctx.globalAlpha = 0.42; ctx.lineWidth = 7; ctx.stroke();
      ctx.globalAlpha = 0.9; ctx.strokeStyle = th.rimHi; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.beginPath();
      for (i = 0; i < nP; i++) { if (i === 0) ctx.moveTo(pts[i].x, pts[i].bot); else ctx.lineTo(pts[i].x, pts[i].bot); }
      ctx.strokeStyle = th.rim; ctx.globalAlpha = 0.42; ctx.lineWidth = 7; ctx.stroke();
      ctx.globalAlpha = 0.9; ctx.strokeStyle = th.rimHi; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.restore();

      /* ⑤ 종유석(천장) / 석순(바닥) */
      ctx.save(); ctx.fillStyle = th.spike;
      var ss = Math.floor(ax / 58) * 58;
      for (var sxw = ss; sxw <= bx; sxw += 58) {
        var sgm = caveGeomIn(seg, clamp(sxw, x0, x1));
        if (sgm.d < 0.9) continue;
        var sh = caveHash(sxw + 3.3, sd);
        var spx = sxw - camX + sh * 26;
        if (sh >= 0.42) {
          var sc = sgm.top, sw = (4 + sh * 6) * k, sdep = (8 + sh * 14) * k;
          ctx.beginPath(); ctx.moveTo(spx - sw, sc - 2); ctx.lineTo(spx + sw, sc - 2); ctx.lineTo(spx + sw * 0.15, sc + sdep); ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.22)';
          ctx.beginPath(); ctx.moveTo(spx - sw * 0.5, sc); ctx.lineTo(spx + sw * 0.15, sc + sdep); ctx.lineTo(spx - sw * 0.05, sc); ctx.closePath(); ctx.fill();
          ctx.fillStyle = th.spike;
        }
        var sh2 = caveHash(sxw + 9.1, sd);
        if (sh2 >= 0.5) {
          var sb = sgm.bot, sw2 = (4 + sh2 * 6) * k, sdep2 = (7 + sh2 * 12) * k;
          ctx.beginPath(); ctx.moveTo(spx + 14 - sw2, sb + 2); ctx.lineTo(spx + 14 + sw2, sb + 2); ctx.lineTo(spx + 14 + sw2 * 0.15, sb - sdep2); ctx.closePath(); ctx.fill();
        }
      }
      ctx.restore();

      /* ⑥ 강철 보강 빔 · 천장 파이프 */
      ctx.save();
      var bs = Math.floor(ax / 250) * 250;
      for (var bxw = bs; bxw <= bx + 250; bxw += 250) {
        if (bxw < x0 || bxw > x1) continue;
        var bgm = caveGeomIn(seg, bxw);
        if (bgm.d < 0.93) continue;
        var bxx = bxw - camX, bcy = bgm.top;
        if (bxx < -30 || bxx > W + 30) continue;
        ctx.strokeStyle = th.steel; ctx.lineWidth = 4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(bxx + 5, bcy + 5); ctx.lineTo(bxx + 28, bcy - 5); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(bxx - 5, bcy + 5); ctx.lineTo(bxx - 28, bcy - 5); ctx.stroke();
        ctx.fillStyle = th.steelDk; rr(ctx, bxx - 7, bcy - 8, 14, 24 * k + 8, 4); ctx.fill();
        ctx.fillStyle = th.steel; rr(ctx, bxx - 4.5, bcy - 6, 9, 20 * k + 4, 3); ctx.fill();
        ctx.fillStyle = th.steelHi; rr(ctx, bxx - 4.5, bcy - 6, 9, 3, 1.5); ctx.fill();
        ctx.beginPath(); ctx.arc(bxx, bcy + 5, 2, 0, TAU); ctx.arc(bxx, bcy + 12 * k + 4, 2, 0, TAU); ctx.fill();
      }
      var pStart = Math.max(ax, x0 + 120), pEnd = Math.min(bx, x1 - 120);
      if (pEnd > pStart) {
        var tracePipe = function () {
          ctx.beginPath();
          var pf = true;
          for (var wx2 = pStart; wx2 <= pEnd; wx2 += 16) {
            var pgm = caveGeomIn(seg, wx2);
            if (pgm.d < 0.9) { pf = true; continue; }
            var py2 = pgm.top + 9 * k + Math.sin(wx2 * 0.02) * 2;
            if (pf) { ctx.moveTo(wx2 - camX, py2); pf = false; } else ctx.lineTo(wx2 - camX, py2);
          }
        };
        ctx.lineCap = 'round';
        tracePipe(); ctx.strokeStyle = th.steelDk; ctx.lineWidth = 7 * k + 2.5; ctx.stroke();
        tracePipe(); ctx.strokeStyle = th.pipe; ctx.lineWidth = 4.5 * k; ctx.stroke();
        tracePipe(); ctx.strokeStyle = th.pipeHi; ctx.globalAlpha = 0.7; ctx.lineWidth = 1.6 * k; ctx.stroke(); ctx.globalAlpha = 1;
      }
      ctx.restore();

      /* ⑦ 매다는 터널 램프 (따뜻한 조명 + 빛기둥) */
      var ls = Math.floor((ax - 120) / 300) * 300;
      for (var lwx = ls; lwx <= bx + 300; lwx += 300) {
        if (lwx < x0 + 140 || lwx > x1 - 140) continue;
        var lgm = caveGeomIn(seg, lwx);
        if (lgm.d < 0.95) continue;
        var lpx = lwx - camX;
        if (lpx < -90 || lpx > W + 90) continue;
        var lcy = lgm.top, drop = (kind === 'up' ? 42 : 22) * k + 4;
        var flick = 0.86 + 0.14 * Math.sin(t * 5 + lwx * 0.13);
        ctx.save();
        ctx.strokeStyle = th.steelDk; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(lpx, lcy + 4); ctx.lineTo(lpx, lcy + drop); ctx.stroke();
        ctx.fillStyle = th.steelDk; rr(ctx, lpx - 17 * k, lcy + drop - 4, 34 * k, 12, 5); ctx.fill();
        ctx.fillStyle = th.steel; rr(ctx, lpx - 15 * k, lcy + drop - 3, 30 * k, 5, 2.5); ctx.fill();
        glow(ctx, lpx, lcy + drop + 8, 88 * k, th.glow, 0.5 * flick);
        ctx.fillStyle = th.lampCore; ctx.beginPath(); ctx.ellipse(lpx, lcy + drop + 6, 8 * k + 2, 6 * k + 1.5, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = th.lamp; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.ellipse(lpx, lcy + drop + 7, 11 * k + 3, 4 * k + 1.5, 0, 0, Math.PI); ctx.fill(); ctx.globalAlpha = 1;
        var coneH = Math.min(150 * k, lgm.bot - lcy - drop - 6);
        if (coneH > 20) {
          var cone = ctx.createLinearGradient(0, lcy + drop + 8, 0, lcy + drop + 8 + coneH);
          cone.addColorStop(0, th.cone); cone.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = cone;
          ctx.beginPath(); ctx.moveTo(lpx - 12 * k, lcy + drop + 8); ctx.lineTo(lpx + 12 * k, lcy + drop + 8);
          ctx.lineTo(lpx + 72 * k, lcy + drop + 8 + coneH); ctx.lineTo(lpx - 72 * k, lcy + drop + 8 + coneH); ctx.closePath();
          ctx.globalCompositeOperation = 'lighter'; ctx.fill(); ctx.globalCompositeOperation = 'source-over';
        }
        ctx.restore();
      }

      /* ⑧ 바닥 광물 · 지하 강/용암 발광 (동굴 바닥선을 따라) */
      ctx.save();
      var ms = Math.floor(ax / 104) * 104;
      for (var mxw = ms; mxw <= bx + 104; mxw += 104) {
        if (mxw < x0 + 60 || mxw > x1 - 60) continue;
        var mgm = caveGeomIn(seg, mxw);
        if (mgm.d < 0.92) continue;
        var mh = caveHash(mxw + 7.7, sd);
        var mpx = mxw - camX + mh * 40;
        if (mpx < -50 || mpx > W + 50) continue;
        var mgy = mgm.bot;
        if (mh < 0.34) {
          var csz = (7 + mh * 12) * k + 3;
          glow(ctx, mpx, mgy - csz * 0.6, csz * 3.4, th.mineralGlow, 0.38 + 0.16 * Math.sin(t * 2.4 + mxw));
          ctx.fillStyle = th.mineral;
          ctx.beginPath(); ctx.moveTo(mpx - csz * 0.55, mgy + 2); ctx.lineTo(mpx - csz * 0.2, mgy - csz * 1.5); ctx.lineTo(mpx + csz * 0.2, mgy + 2); ctx.closePath(); ctx.fill();
          ctx.beginPath(); ctx.moveTo(mpx - csz * 0.05, mgy + 2); ctx.lineTo(mpx + csz * 0.45, mgy - csz * 1.05); ctx.lineTo(mpx + csz * 0.8, mgy + 2); ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.7)';
          ctx.beginPath(); ctx.moveTo(mpx - csz * 0.2, mgy - csz * 1.5); ctx.lineTo(mpx - csz * 0.05, mgy + 2); ctx.lineTo(mpx - csz * 0.28, mgy + 2); ctx.closePath(); ctx.fill();
        }
      }
      var gx0 = Math.max(ax, x0 + 200), gx1 = Math.min(bx, x1 - 200);
      if (gx1 > gx0) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.beginPath();
        var gf = true;
        for (wx = gx0; wx <= gx1; wx += 24) {
          var rgm2 = caveGeomIn(seg, wx);
          var ry = rgm2.bot - 8 * k;
          if (gf) { ctx.moveTo(wx - camX, ry); gf = false; } else ctx.lineTo(wx - camX, ry);
        }
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.strokeStyle = th.riverGlow; ctx.globalAlpha = 0.30 + 0.14 * Math.sin(t * 2.2); ctx.lineWidth = 18 * k; ctx.stroke();
        ctx.globalAlpha = 0.5; ctx.strokeStyle = th.river; ctx.lineWidth = 5 * k; ctx.stroke();
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      }
      ctx.restore();

      /* ⑨ 입구·출구 터널 아치 */
      drawCaveMouth(ctx, th, seg, camX, t, -1);
      drawCaveMouth(ctx, th, seg, camX, t, 1);
    }
  }

  /* 동굴 천장·바닥에 가까워지면 바위 가장자리가 붉게 타오르는 위험 경고 */
  function drawCaveDanger(ctx, camX, t) {
    var p = G.player;
    if (!p || G.status !== 'playing' || !G.stage || !G.stage.caves) return;
    var segs = G.stage.caves, R = playerHitR();
    for (var si = 0; si < segs.length; si++) {
      var seg = segs[si];
      if (p.wx < seg[0] || p.wx > seg[1]) continue;
      var g = caveGeomIn(seg, p.wx);
      var dTop = (p.wy - R) - g.top, dBot = g.bot - (p.wy + R);
      var minD = Math.min(dTop, dBot), NEAR = 30;
      if (minD > NEAR) continue;
      var inten = clamp(1 - Math.max(0, minD) / NEAR, 0, 1) * (0.62 + 0.38 * Math.sin(t * 26));
      var isTop = dTop <= dBot;
      var span = 300;
      var traceEdge = function () {
        ctx.beginPath();
        for (var wx = p.wx - span; wx <= p.wx + span; wx += 14) {
          var wxc = clamp(wx, seg[0], seg[1]);
          var gg = caveGeomIn(seg, wxc);
          var yy = isTop ? Math.max(-24, gg.top) : gg.bot;
          if (wx === p.wx - span) ctx.moveTo(wx - camX, yy); else ctx.lineTo(wx - camX, yy);
        }
      };
      var gx0 = p.wx - span - camX, gx1 = p.wx + span - camX;
      var mkGrad = function (r, g, b, a) {
        var lg = ctx.createLinearGradient(gx0, 0, gx1, 0);
        lg.addColorStop(0, 'rgba(' + r + ',' + g + ',' + b + ',0)');
        lg.addColorStop(0.08, 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')');
        lg.addColorStop(0.92, 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')');
        lg.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',0)');
        return lg;
      };
      ctx.save();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      /* 붉은 경고 띠 (바위 가장자리가 달아오른다) */
      traceEdge(); ctx.strokeStyle = mkGrad(255, 38, 18, 0.62 * inten); ctx.lineWidth = 34; ctx.stroke();
      traceEdge(); ctx.strokeStyle = mkGrad(255, 110, 44, 0.72 * inten); ctx.lineWidth = 16; ctx.stroke();
      /* 심지 불꽃 하이라이트 */
      ctx.globalCompositeOperation = 'lighter';
      traceEdge(); ctx.strokeStyle = mkGrad(255, 214, 140, 0.95 * inten); ctx.lineWidth = 5; ctx.stroke();
      glow(ctx, p.wx - camX, isTop ? Math.max(-24, g.top) + 8 : g.bot - 8, 130, 'rgba(255,90,40,1)', 0.42 * inten);
      ctx.restore();
    }
  }

  /* ═══════════════════════════════════════════════════════════════
     동굴 배치 하드 불변식 (2026-12-27 ch5)
     · 모든 동굴은 앞 동굴 끝 + CAVE_MIN_GAP(750px) 이상 떨어져야 한다 (겹침·하늘 틈 금지)
     · 마지막 동굴은 보스 아레나 시작(stageLen - W) - CAVE_ARENA_PAD(450px) 이전에 끝난다
     · 동굴 길이는 CAVE_MIN_LEN(1480px) 이상 — 모자라면 줄이거나 버린다
     ═══════════════════════════════════════════════════════════════ */
  function sanitizeCaves(segs, stageLen) {
    var out = [], prevEnd = -1e9, i, lim = stageLen - W - CAVE_ARENA_PAD;
    if (!segs || !segs.length) return out;
    for (i = 0; i < segs.length; i++) {
      var s = segs[i];
      var kind = s[2] || 'flat';
      var x0 = Math.max(Math.round(s[0]), prevEnd + CAVE_MIN_GAP);
      var x1 = Math.min(Math.round(s[1]), lim);
      if (x1 - x0 < CAVE_MIN_LEN) continue;      /* 자리가 없으면 버린다 */
      out.push([x0, x1, kind]);
      prevEnd = x1;
    }
    return out;
  }
  (function enforceCaveInvariants() {
    for (var i = 0; i < STAGES.length; i++) STAGES[i].caves = sanitizeCaves(STAGES[i].caves, STAGES[i].length);
  })();
  /* 동굴 표지판·안내 비콘 실제 배치 (검증용) */
  function caveSignsOf(segs) {
    var out = [];
    for (var i = 0; i < (segs || []).length; i++) {
      var s = segs[i], e = caveSignPos(s, -1), x = caveSignPos(s, 1);
      out.push({ seg: s, guideX: caveGuideX(s), entry: e, exit: x });
    }
    return out;
  }

  /* ═══════════════════════════════════════════════════════════════
     게임 상태 · 로직
     ═══════════════════════════════════════════════════════════════ */
  var VIEW = { W: W, H: 720, k: 1 };
  var G = {
    status: 'menu', stageN: 1, diff: 'normal', autoFire: true, save: null,
    t: 0, time: 0, camX: 0, stageLen: 5000, pal: null, stage: null, tiles: null, tilesKey: '',
    player: null,
    enemies: [], bullets: [], ebullets: [], missiles: [], mines: [], pickups: [], parts: [], beams: [], rings: [], floats: [],
    boss: null, bossActive: false, bossDefeated: false, bossWarn: 0,
    waves: [], waveIdx: 0, totalToSpawn: 0, remaining: 0, kills: 0,
    score: 0, best: 0,
    lock: { target: null, t: 0 },
    shake: 0, hurtFlash: 0, flashA: 0, empT: 0, flareCloud: null, decoys: [], clearPhase: null, hitstop: 0, earlyDrops: 0, flareFlash: 0,
    banner: null, result: null, clearT: 0, resultShown: false,
    selectedStage: 1, menuStagePreview: 1,
    keys: { left: false, right: false, up: false, down: false, fire: false },
    joy: { x: 0, y: 0, active: false },
    uiHeld: { fire: false }, uiPulse: { msl: 0, flr: 0 },
    enemySeq: 1, dynTilesKey: ''
  };

  var ENEMY_DEFS = {
    turret: { hp: 46,  score: 120, r: 34, off: 42, air: false, name: '대공포' },
    tank:   { hp: 72,  score: 160, r: 44, off: 40, air: false, name: '장갑차' },
    truck:  { hp: 62,  score: 150, r: 42, off: 46, air: false, name: '미사일 트럭' },
    radar:  { hp: 86,  score: 210, r: 42, off: 54, air: false, name: '레이더 기지' },
    bunker: { hp: 96,  score: 170, r: 46, off: 36, air: false, name: '해안 포대' },
    heli:   { hp: 72,  score: 190, r: 42, off: 0,  air: true,  name: '적 헬기' },
    drone:  { hp: 18,  score: 60,  r: 22, off: 0,  air: true,  name: '드론' },
    mech:   { hp: 150, score: 320, r: 36, off: 54, air: false, name: '보행 메카', robot: true },
    hoverbot: { hp: 66, score: 230, r: 30, off: 0, air: true, name: '비행 전투봇', robot: true },
    walker: { hp: 280, score: 520, r: 54, off: 70, air: false, name: '4족 시즈 워커', robot: true }
  };
  var WEAPON_NAMES = ['발칸', '트리플', '플라즈마'];
  var WEAPON_COLS = ['#ffe27a', '#7fe8ff', '#d09aff'];

  function diff() { return DIFFS[G.diff || 'normal']; }
  function prog() { return G.save.byDiff[G.diff || 'normal']; }

  /* ── 메시지 배너 ── */
  function showBanner(text, sub, dur, kind) {
    G.banner = { text: text, sub: sub || '', t: 0, dur: dur || 1.8, kind: kind || 'info' };
  }
  function addFloat(x, y, text, col) {
    G.floats.push({ x: x, y: y, text: text, col: col || '#fff', t: 0, dur: 0.9 });
    if (G.floats.length > 24) G.floats.shift();
  }
  function addShake(v) { G.shake = Math.min(26, Math.max(G.shake, v)); }

  /* ── 파티클 ── */
  function addPart(o) { if (G.parts.length > 520) G.parts.shift(); G.parts.push(o); }
  function boom(x, y, size, colA, colB) {
    var n = Math.min(26, 6 + Math.floor(size * 0.5));
    for (var i = 0; i < n; i++) {
      var a = Math.random() * TAU, sp = rand(40, 60 + size * 5);
      addPart({ k: 'fire', x: x + rand(-size * 0.3, size * 0.3), y: y + rand(-size * 0.3, size * 0.3), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20, life: rand(0.25, 0.55), max: 0.55, size: rand(size * 0.22, size * 0.5), col: Math.random() < 0.5 ? (colA || '#ffd36a') : (colB || '#ff7a2e') });
    }
    for (var j = 0; j < Math.min(12, 3 + size * 0.2); j++) {
      addPart({ k: 'smoke', x: x + rand(-size * 0.4, size * 0.4), y: y + rand(-size * 0.4, size * 0.4), vx: rand(-30, 30), vy: rand(-50, -10), life: rand(0.5, 1.1), max: 1.1, size: rand(size * 0.3, size * 0.62), col: '#3a3a44' });
    }
    addPart({ k: 'ring', x: x, y: y, vx: 0, vy: 0, life: 0.32, max: 0.32, size: size * 1.4, col: '#fff2c0' });
    for (var d = 0; d < Math.min(10, 3 + size * 0.15); d++) {
      var da = Math.random() * TAU, ds = rand(80, 240);
      addPart({ k: 'spark', x: x, y: y, vx: Math.cos(da) * ds, vy: Math.sin(da) * ds, life: rand(0.2, 0.5), max: 0.5, size: rand(1.4, 3), col: '#fff0b0' });
    }
  }
  function sparks(x, y, n, col, spd) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * TAU, sp = rand(40, spd || 180);
      addPart({ k: 'spark', x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(0.15, 0.38), max: 0.38, size: rand(1.2, 2.6), col: col || '#fff0b0' });
    }
  }
  function updateParts(dt) {
    for (var i = G.parts.length - 1; i >= 0; i--) {
      var p = G.parts[i]; p.life -= dt;
      if (p.life <= 0) { G.parts.splice(i, 1); continue; }
      if (p.k !== 'shell') p.x += (p.vx || 0) * dt; else { p.x += p.vx * dt; p.vy += 520 * dt; }
      p.y += (p.vy || 0) * dt;
      if (p.k === 'smoke') { p.vx *= (1 - 1.6 * dt); p.vy *= (1 - 1.2 * dt); p.size += 22 * dt; }
      else if (p.k === 'fire') { p.vx *= (1 - 2.4 * dt); p.vy *= (1 - 2.4 * dt); p.vy -= 30 * dt; }
      else if (p.k === 'spark') { p.vx *= (1 - 2.6 * dt); p.vy *= (1 - 2.6 * dt); p.vy += 120 * dt; }
      else if (p.k === 'debris') { p.vy += 420 * dt; p.vx *= (1 - 0.6 * dt); }
    }
    for (var j = G.floats.length - 1; j >= 0; j--) { G.floats[j].t += dt; G.floats[j].y -= 44 * dt; if (G.floats[j].t >= G.floats[j].dur) G.floats.splice(j, 1); }
    for (var k = G.rings.length - 1; k >= 0; k--) { G.rings[k].t += dt; if (G.rings[k].t >= G.rings[k].dur) G.rings.splice(k, 1); }
    if (G.flareCloud) { G.flareCloud.t -= dt; if (G.flareCloud.t <= 0) G.flareCloud = null; }
    /* 플레어 미끼 구체: 포물선 + 연기·불꽃 꼬리 */
    for (var d = G.decoys.length - 1; d >= 0; d--) {
      var dc = G.decoys[d]; dc.life -= dt;
      if (dc.life <= 0) { G.decoys.splice(d, 1); continue; }
      dc.x += dc.vx * dt; dc.y += dc.vy * dt;
      dc.vy += 210 * dt; dc.vx *= (1 - 0.9 * dt); dc.vy *= (1 - 0.2 * dt);
      dc.trailT -= dt;
      if (dc.trailT <= 0) {
        dc.trailT = 0.03;
        addPart({ k: 'smoke', x: dc.x, y: dc.y, vx: rand(-14, 14), vy: rand(-20, 2), life: rand(0.55, 0.95), max: 0.95, size: rand(6, 10), col: 'rgba(255,236,190,0.72)' });
        addPart({ k: 'fire', x: dc.x, y: dc.y, vx: rand(-20, 20), vy: rand(-20, 10), life: 0.14, max: 0.14, size: rand(4, 8), col: '#ffe27a' });
      }
    }
    if (G.uiPulse.flr > 0) G.uiPulse.flr = Math.max(0, G.uiPulse.flr - dt * 2.2);
    if (G.flareFlash > 0) G.flareFlash = Math.max(0, G.flareFlash - dt * 3.5);
  }

  /* ═══════════════════════════════════════════════════════════════
     스테이지 준비
     ═══════════════════════════════════════════════════════════════ */
  function buildWaves(st) {
    var rnd = mulberry32(st.seed * 977 + 13);
    var pool = [];
    var mix = st.mix || {};
    Object.keys(mix).forEach(function (tp) {
      for (var i = 0; i < mix[tp]; i++) pool.push(tp);
    });
    var extra = Math.floor((st.n - 1) * 0.7);
    var mixKeys = Object.keys(mix);
    for (var e = 0; e < extra; e++) pool.push(mixKeys[Math.floor(rnd() * mixKeys.length)]);
    /* 섞기 */
    for (var s = pool.length - 1; s > 0; s--) { var j = Math.floor(rnd() * (s + 1)); var tmp = pool[s]; pool[s] = pool[j]; pool[j] = tmp; }
    var waves = [];
    var perWave = 2;
    var nW = Math.max(1, Math.ceil(pool.length / perWave));
    var span = Math.max(10, st.length - 1250);
    var idx = 0;
    for (var w = 0; w < nW && idx < pool.length; w++) {
      var size = 1 + Math.floor(rnd() * 2.4);
      var group = [];
      for (var g = 0; g < size && idx < pool.length; g++) group.push(pool[idx++]);
      /* 같은 웨이브에 지상+공중 섞기 */
      waves.push({ x: Math.round(860 + (w / Math.max(1, nW - 1)) * span + (rnd() - 0.5) * 120), types: group, done: false });
    }
    /* 지하 터널 구간에는 동굴 맞춤 웨이브(드론·터렛/해안포대)를 한 무리씩 배치 */
    (st.caves || []).forEach(function (sg) {
      var mid = Math.round((sg[0] + sg[1]) / 2);
      var kd = sg[2] || 'flat';
      var ctypes;
      if (kd === 'down') ctypes = ['hoverbot', 'mech'];
      else if (kd === 'up') ctypes = ['drone', 'hoverbot'];
      else ctypes = st.biome === 'volcano' ? ['drone', 'bunker'] : (st.biome === 'alpine' ? ['drone', 'mech'] : ['drone', 'turret']);
      waves.push({ x: mid, types: ctypes, done: false });
    });
    waves.sort(function (a, b) { return a.x - b.x; });
    var total = 0;
    for (var ti = 0; ti < waves.length; ti++) total += waves[ti].types.length;
    return { waves: waves, total: total };
  }

  function rebuildTiles() {
    var st = G.stage;
    var key = st.pal + '|' + st.seed;
    if (G.tilesKey === key && G.tiles) return;
    G.tiles = buildTiles(G.pal, st.biome, st.seed);
    G.tilesKey = key;
  }

  function startStage(n, keepScore) {
    n = clamp(n | 0, 1, 15);
    G.stageN = n;
    G.stage = stageDef(n);
    G.pal = stagePal(G.stage);
    G.tilesKey = '';
    rebuildTiles();
    var st = G.stage, df = diff();
    G.time = 0; G.camX = 0; G.stageLen = st.length;
    G.enemies = []; G.bullets = []; G.ebullets = []; G.missiles = []; G.mines = []; G.pickups = []; G.parts = []; G.floats = []; G.rings = [];
    G.boss = null; G.bossActive = false; G.bossDefeated = false; G.bossWarn = 0;
    G.kills = 0; G.empT = 0; G.flareCloud = null; G.shake = 0; G.hurtFlash = 0;
    var wv = buildWaves(st);
    G.waves = wv.waves; G.totalToSpawn = wv.total; G.remaining = wv.total; G.waveIdx = 0;
    if (!keepScore) G.score = 0;
    var H = VIEW.H;
    G.player = {
      wx: W * 0.24, wy: H * 0.42, hp: 100, maxHp: 100, missiles: 8, maxMissiles: 12,
      weapon: 0, fireCd: 0, missileCd: 0, flareCd: 0, flareCdMax: 2.2, invulnT: 1.2, spawnInvuln: 1.2, dashT: 0, dashV: 0,
      facing: 1, faceTarget: 1, faceX: 1, shieldT: 0, hitT: 0, rotor: 0, tilt: 0, muzzle: 0, boost: 0, trailT: 0
    };
    G.decoys = []; G.clearPhase = null; G.hitstop = 0; G.flareFlash = 0; G.uiPulse.flr = 0;
    G.earlyDrops = n === 1 ? 3 : (n <= 3 ? 1 : 0);
    G.lock = { target: null, t: 0 };
    G.freezeWaves = false; G.caveIn = false;
    G.result = null; G.resultShown = false; G.clearT = 0;
    G.status = 'playing';
    hideOverlays();
    showBanner('STAGE ' + n, st.title + ' · ' + BIOME_INFO[st.biome].name + ' ' + st.variant, 2.2, 'stage');
    /* 스테이지 1 시작 직후 바로 줍는 맛을 위해 보급 아이템 3개를 미리 뿌려 둔다 */
    if (n === 1) {
      dropPickup(G.camX + W * 0.60, H * 0.34, 'pow');
      dropPickup(G.camX + W * 0.78, H * 0.22, 'msl');
      dropPickup(G.camX + W * 0.70, H * 0.52, 'hp');
    }
    G.save.lastStage = n; persist();
    syncHud(true);
  }

  function spawnGround(type, wx) {
    var def = ENEMY_DEFS[type], df = diff(), st = G.stage;
    var hp = Math.round(def.hp * df.hpMul * (1 + (st.n - 1) * 0.03));
    var e = {
      id: G.enemySeq++, type: type, air: false, wx: wx, cy: 0, r: def.r, hp: hp, maxHp: hp, alive: true,
      t: Math.random() * 5, fireT: rand(0.7, 1.9) * df.atkInt, burst: 0, burstT: 0, flash: 0, phase: Math.random() * 6.28,
      add: false, dead: false, deadT: 0, aim: Math.PI, facing: -1, cannonT: rand(1.6, 3.0)
    };
    e.cy = floorYAt(wx) - def.off;
    G.enemies.push(e);
    return e;
  }
  function spawnAir(type, wx, altY, isAdd) {
    var def = ENEMY_DEFS[type], df = diff(), st = G.stage;
    var hp = Math.round(def.hp * df.hpMul * (1 + (st.n - 1) * 0.03));
    var H = VIEW.H;
    var e = {
      id: G.enemySeq++, type: type, air: true, wx: wx, cy: clamp(altY || H * 0.3, H * 0.12, floorYAt(wx) - 120), baseY: 0, r: def.r, hp: hp, maxHp: hp, alive: true,
      t: 0, fireT: rand(0.9, 2.0) * df.atkInt, burst: 0, burstT: 0, flash: 0, phase: Math.random() * 6.28,
      add: !!isAdd, dead: false, deadT: 0, rotor: Math.random() * 6, tilt: 0, gunGlow: 0, spawnX: wx, aim: Math.PI, facing: -1, seed1: Math.random() * 6.28
    };
    e.baseY = e.cy;
    /* 동굴 안이면 천장과 바닥 사이로 들어오도록 보정 */
    var cg = caveGeomAt(wx);
    if (cg.on && cg.d > 0.25) {
      var cLo = cg.top + def.r + 26 * VIEW.k;
      var cHi = cg.bot - def.r - 18 * VIEW.k;
      if (cHi > cLo) { if (e.cy < cLo) e.cy = cLo; if (e.cy > cHi) e.cy = cHi; }
      else e.cy = (cg.top + cg.bot) / 2;
      e.baseY = e.cy;
    }
    G.enemies.push(e);
    return e;
  }

  /* ═══════════════════════════════════════════════════════════════
     플레이어
     ═══════════════════════════════════════════════════════════════ */
  var MIN_WX = 70;
  function maxWx() { return Math.max(MIN_WX + 40, G.stageLen - 70); }
  function camMaxX() { return Math.max(0, G.stageLen - W); }
  function playerHitR() { return 15; }

  function updateCamera(dt) {
    if (G.bossActive || G.bossDefeated || G.clearPhase) return;
    var p = G.player; if (!p) return;
    var target = clamp(p.wx - W * 0.36, 0, camMaxX());
    G.camX += (target - G.camX) * Math.min(1, dt * 5.5);
    if (G.camX < 0) G.camX = 0;
    if (G.camX > camMaxX()) G.camX = camMaxX();
  }

  function updatePlayer(dt) {
    var p = G.player, H = VIEW.H, k = VIEW.k;
    var mvx = (G.keys.right ? 1 : 0) - (G.keys.left ? 1 : 0) + (G.joy.active ? G.joy.x : 0);
    var mvy = (G.keys.down ? 1 : 0) - (G.keys.up ? 1 : 0) + (G.joy.active ? G.joy.y : 0);
    mvx = clamp(mvx, -1, 1); mvy = clamp(mvy, -1, 1);
    /* 전방향(←→↑↓) 자유 이동 */
    p.wx += mvx * 290 * dt;
    p.wy += mvy * 232 * k * dt;
    /* 좌우 방향 전환: 왼쪽으로 조종하면 기수가 왼쪽으로, 오른쪽이면 오른쪽으로 부드럽게 플립 */
    if (mvx < -0.12) p.faceTarget = -1; else if (mvx > 0.12) p.faceTarget = 1;
    if (!p.faceTarget) p.faceTarget = 1;
    p.facing = p.faceTarget;
    p.faceX = lerp(p.faceX, p.facing, Math.min(1, dt * 13));
    if (Math.abs(p.faceX) < 0.12) p.faceX = p.facing * 0.12;
    /* 플레어 대시 (바라보는 방향으로) */
    if (p.dashT > 0) {
      p.dashT -= dt;
      p.wx += p.facing * p.dashV * (Math.max(0, p.dashT) / 0.4) * dt;
      p.invulnT = Math.max(p.invulnT, 0.05);
    }
    /* 월드 좌우 한계 [MIN_WX, stageLen-70] */
    var minW = MIN_WX, maxW = maxWx();
    if (p.wx < minW) p.wx = minW;
    if (p.wx > maxW) p.wx = maxW;
    /* 세로 한계: 하늘 천장 / 지면 */
    var minY = H * CAVE_OPEN_TOP + 26 * k;
    var maxY = groundY(p.wx) - 44 * k;
    /* 동굴 구간: 천장·바닥 바위에 닿으면 즉사 추락 */
    var cg = caveGeomAt(p.wx);
    if (cg.on) {
      var R = playerHitR();
      if (p.spawnInvuln > 0 || p.dashT > 0 || G.god) {
        /* 스테이지 시작 무적 / 플레어 대시 / god 모드 중에는 바위에 튕겨 안전하게 머문다 */
        if (cg.top > -900) minY = Math.max(minY, cg.top + R + 1);
        maxY = cg.bot - R - 1;
        if (minY > maxY) { minY = maxY = (cg.top + cg.bot) / 2; }
      } else {
        if (p.wy - R <= cg.top + 0.5) { p.wy = cg.top + R + 1; crashPlayer('top'); return; }
        if (p.wy + R >= cg.bot - 0.5) { p.wy = cg.bot - R - 1; crashPlayer('bottom'); return; }
        minY = Math.max(minY, cg.top + R + 1);
        maxY = cg.bot - R - 1;
      }
    }
    p.wy = clamp(p.wy, minY, maxY);
    /* 상승·하강 기울기 */
    var targetTilt = clamp(mvy * 0.26, -0.32, 0.32);
    p.tilt = lerp(p.tilt, targetTilt, Math.min(1, dt * 9));
    p.rotor += dt * (22 + (p.dashT > 0 ? 26 : 0));
    if (p.muzzle > 0) p.muzzle = Math.max(0, p.muzzle - dt * 9);
    if (p.boost > 0) p.boost = Math.max(0, p.boost - dt * 2.5);
    if (p.invulnT > 0) p.invulnT -= dt;
    if (p.spawnInvuln > 0) p.spawnInvuln -= dt;
    if (p.shieldT > 0) p.shieldT -= dt;
    if (p.hitT > 0) p.hitT -= dt;
    if (p.fireCd > 0) p.fireCd -= dt;
    if (p.missileCd > 0) p.missileCd -= dt;
    if (p.flareCd > 0) p.flareCd -= dt;
    if (G.empT > 0) G.empT -= dt;

    /* 기본 무기(기관포)는 항상 자동 발사 — 바라보는 방향으로 */
    if (p.fireCd <= 0) shootGun();

    /* 엔진 연기 미세 효과 */
    p.trailT -= dt;
    if (p.trailT <= 0) {
      p.trailT = 0.07;
      addPart({ k: 'smoke', x: p.wx - p.facing * 46, y: p.wy - 4 + rand(-3, 3), vx: -p.facing * 30, vy: rand(-8, 6), life: 0.5, max: 0.5, size: rand(4, 7), col: 'rgba(200,215,235,0.5)' });
    }
  }

  function shootGun() {
    var p = G.player, f = p.facing || 1;
    var offX = p.wx + f * 88, offY = p.wy + 15;
    if (p.weapon === 0) {
      G.bullets.push({ x: offX, y: offY, vx: f * 1500, vy: rand(-14, 14), dmg: 6, r: 6, kind: 'vulcan', life: 1.1, pierce: 0 });
      p.fireCd = 0.085; p.muzzle = 1;
    } else if (p.weapon === 1) {
      for (var i = -1; i <= 1; i++) G.bullets.push({ x: offX, y: offY + i * 3, vx: f * 1500, vy: i * 105 + rand(-12, 12), dmg: 7, r: 6, kind: 'triple', life: 1.1, pierce: 0 });
      p.fireCd = 0.09; p.muzzle = 1;
    } else {
      G.bullets.push({ x: offX, y: offY, vx: f * 1120, vy: 0, dmg: 26, r: 15, kind: 'plasma', life: 1.25, pierce: 2 });
      p.fireCd = 0.14; p.muzzle = 0.85;
    }
    sfx(p.weapon === 2 ? 'laser' : 'gun');
    /* 탄피 배출 */
    if (Math.random() < 0.7) addPart({ k: 'shell', x: p.wx + f * 52, y: p.wy + 16, vx: f * rand(-120, -60), vy: rand(-160, -90), life: 0.7, max: 0.7, size: 3, col: '#ffd36a' });
  }

  function updateLock(dt) {
    var p = G.player, lock = G.lock;
    var cand = null, bestD = 1e9;
    var px0 = p.wx, py0 = p.wy, f = p.facing || 1;
    function consider(ox, oy, rr, obj) {
      var dx = ox - px0, dy = oy - py0;
      var d = Math.hypot(dx, dy);
      if (d > 980) return;
      if (ox < G.camX - 40 || ox > G.camX + W + 40) return;
      /* 바라보는 방향의 위협 우선, 뒤쪽도 범위 안이면 락온 */
      var sc = d + (dx * f >= 0 ? 0 : d * 0.55) + Math.abs(dy) * 0.22;
      if (sc < bestD) { bestD = sc; cand = obj; }
    }
    for (var i = 0; i < G.enemies.length; i++) { var e = G.enemies[i]; if (e.alive) consider(e.wx, e.cy, e.r, e); }
    if (G.boss && (G.boss.state === 'fight' || G.boss.state === 'enter' || G.boss.state === 'charge')) consider(G.boss.x, G.boss.y, G.boss.hitRx, G.boss);
    if (G.empT > 0) cand = null;
    if (cand !== lock.target) { lock.target = cand; lock.t = 0; }
    else if (cand) lock.t = Math.min(0.45, lock.t + dt);
  }
  function lockReady() { return G.lock.target && G.lock.t >= 0.45; }

  function tryMissile() {
    var p = G.player, f = p.facing || 1;
    if (G.status !== 'playing') return false;
    if (p.missileCd > 0) return false;
    if (G.empT > 0) { sfx('click'); addFloat(p.wx + 20, p.wy - 30, 'EMP!', '#8ad0ff'); return false; }
    if (p.missiles <= 0) { sfx('click'); addFloat(p.wx + 20, p.wy - 30, '미사일 없음', '#ff9a9a'); return false; }
    p.missiles--; p.missileCd = 0.5;
    var tgt = lockReady() ? G.lock.target : (G.lock.target || null);
    G.missiles.push({ x: p.wx + f * 44, y: p.wy + 12, vx: f * 560, vy: 0, spd: 560, target: tgt, life: 4.4, smokeT: 0, dmg: 72, r: 95 });
    sfx('missile'); sparks(p.wx + f * 44, p.wy + 12, 6, '#ffe0a0', 120);
    syncHud(true);
    return true;
  }

  function tryFlare() {
    var p = G.player;
    if (G.status !== 'playing') return false;
    if (p.flareCd > 0) {
      /* 쿨다운 중 눌렀을 때: HUD FLR 바 펄스 + 작은 비프 + 남은 시간 안내 */
      G.uiPulse.flr = 1.3; sfx('click');
      addFloat(p.wx, p.wy - 42, '플레어 ' + p.flareCd.toFixed(1) + 's', '#ff9ab0');
      return false;
    }
    p.flareCd = p.flareCdMax; p.dashT = 0.4; p.dashV = 780; p.invulnT = Math.max(p.invulnT, 1.0); p.boost = 1;
    G.uiPulse.flr = 2.2; G.flareFlash = 1;
    var f = p.facing || 1;
    var fx = p.wx - f * 24, fy = p.wy;
    G.flareCloud = { x: fx, y: fy, t: 2.2, r: 130 };
    /* 타오르는 금백색 미끼 섬광 구체 8발 — 뒤·아래로 포물선 */
    G.decoys = [];
    var baseA = f > 0 ? Math.PI : 0;
    for (var i = 0; i < 8; i++) {
      var a = baseA + rand(-0.62, 0.62) + 0.26;
      var sp = rand(190, 540);
      G.decoys.push({ x: fx, y: fy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - rand(0, 70), life: rand(1.4, 2.1), max: 2.1, trailT: 0, seed: i * 1.7, r: rand(9, 14) });
    }
    /* 무적 충격파 링 */
    G.rings.push({ x: p.wx, y: p.wy, t: 0, dur: 0.6, r0: 22, r1: 320, col: '#fff2c0', w: 9 });
    G.rings.push({ x: p.wx, y: p.wy, t: 0, dur: 0.42, r0: 10, r1: 200, col: '#ffd36a', w: 4 });
    addPart({ k: 'ring', x: fx, y: fy, vx: 0, vy: 0, life: 0.5, max: 0.5, size: 220, col: '#fff0b0' });
    /* 반경 안의 적탄 소거 */
    var rad = 250 * Math.max(0.8, VIEW.k), cleared = 0;
    for (var j = G.ebullets.length - 1; j >= 0; j--) {
      var eb = G.ebullets[j];
      if (Math.hypot(eb.x - p.wx, eb.y - p.wy) < rad) { boom(eb.x, eb.y, 18, '#ffe0a0', '#ff8a4a'); G.ebullets.splice(j, 1); cleared++; }
    }
    G.lastFlareCleared = cleared;
    for (var d = 0; d < 30; d++) addPart({ k: 'spark', x: fx, y: fy, vx: rand(-460, 460), vy: rand(-380, 380), life: rand(0.28, 0.7), max: 0.7, size: rand(2.2, 4.6), col: d % 2 ? '#fff2c0' : '#ffb04a' });
    addFloat(p.wx, p.wy - 48, 'FLARE!', '#ffe27a');
    sfx('whoosh'); sfx('special');
    return true;
  }

  /* ═══════════════════════════════════════════════════════════════
     웨이브 · 적
     ═══════════════════════════════════════════════════════════════ */
  function spawnEnemyAt(type, wx, altY, isAdd) {
    var def = ENEMY_DEFS[type];
    if (!def) return null;
    if (def.air) return spawnAir(type, wx, altY, isAdd);
    return spawnGround(type, wx);
  }

  function updateWaves(dt) {
    if (!G.freezeWaves) while (G.waveIdx < G.waves.length && G.camX + W + 90 >= G.waves[G.waveIdx].x) {
      var w = G.waves[G.waveIdx++];
      var H = VIEW.H;
      for (var i = 0; i < w.types.length; i++) {
        var type = w.types[i], def = ENEMY_DEFS[type];
        if (def.air) spawnAir(type, w.x + i * 110 + rand(0, 30), H * (0.16 + (((i * 37 + w.x) % 34) / 100) + (type === 'heli' ? 0.06 : 0)));
        else spawnGround(type, w.x + i * 118 + rand(-10, 20));
      }
    }
    if (!G.boss && !G.bossDefeated && ((G.waveIdx >= G.waves.length && G.remaining <= 0) || G.camX >= camMaxX() - 1)) spawnBoss();
  }

  function enemyAimPoint(e) { return { x: e.wx + 20, y: e.cy - (e.air ? 0 : 12) }; }
  function aimAtPlayer(fromX, fromY) { var p = G.player; return Math.atan2(p.wy - fromY, p.wx - fromX); }

  function fireEnemyBullet(x, y, ang, spd, dmg, r, kind, col) {
    G.ebullets.push({ x: x, y: y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, dmg: dmg, r: r || 6, kind: kind || 'shot', life: 5.5, col: col || '#ffb04a', t: 0 });
  }
  function fireHoming(x, y, ang, spd, dmg) {
    G.ebullets.push({ x: x, y: y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, spd: spd, dmg: dmg, r: 9, kind: 'homing', life: 6.5, col: '#ff6a4a', t: 0, smokeT: 0, turn: 1.9 });
  }

  function updateEnemies(dt) {
    var p = G.player, df = diff(), H = VIEW.H;
    var scrL = G.camX - 140;
    for (var i = G.enemies.length - 1; i >= 0; i--) {
      var e = G.enemies[i];
      if (!e.alive) { G.enemies.splice(i, 1); continue; }
      var def = ENEMY_DEFS[e.type];
      e.t += dt; if (e.flash > 0) e.flash -= dt * 5; if (e.gunGlow > 0) e.gunGlow -= dt * 8;
      var onScreen = e.wx > G.camX - 60 && e.wx < G.camX + W + 60;
      var cg = caveGeomAt(e.wx);
      if (!e.air) {
        e.cy = floorYAt(e.wx) - def.off;
        var ax = e.wx + 24, ay = e.cy - 16;
        e.aim = Math.atan2(p.wy - ay, p.wx - ax);
        if (e.type === 'turret' || e.type === 'bunker') {
          if (onScreen && e.wx < p.wx + 500) {
            e.fireT -= dt;
            if (e.fireT <= 0 && e.burst <= 0) { e.burst = e.type === 'bunker' ? 2 : 3; e.burstT = 0; e.fireT = (e.type === 'bunker' ? 2.7 : 2.3) * df.atkInt * rand(0.9, 1.15); }
          }
          if (e.burst > 0) {
            e.burstT -= dt;
            if (e.burstT <= 0) {
              e.burstT = 0.13; e.burst--; e.gunGlow = 1;
              var a0 = aimAtPlayer(ax, ay) + rand(-0.06, 0.06);
              var bs = 250 * df.bulletSpd;
              fireEnemyBullet(ax + 30, ay - 2, a0, bs, 9, 6, 'shot', '#ffb04a');
              if (e.type === 'bunker') fireEnemyBullet(ax + 30, ay - 2, a0 + 0.16, bs, 8, 5, 'shot', '#ffb04a');
            }
          }
        } else if (e.type === 'tank') {
          e.wx -= (16 + G.stage.n * 0.6) * dt;
          if (onScreen) {
            e.fireT -= dt;
            if (e.fireT <= 0) {
              e.fireT = 2.9 * df.atkInt * rand(0.9, 1.15); e.gunGlow = 1;
              var at = aimAtPlayer(ax, ay);
              fireEnemyBullet(ax + 36, ay - 4, at, 235 * df.bulletSpd, 13, 8.5, 'shell', '#ff8a4a');
            }
          }
        } else if (e.type === 'truck') {
          if (onScreen) {
            e.fireT -= dt;
            if (e.fireT <= 0) {
              e.fireT = 4.9 * df.atkInt * rand(0.9, 1.15); e.gunGlow = 1;
              var a2 = aimAtPlayer(e.wx, e.cy - 30);
              fireHoming(e.wx - 8, e.cy - 34, a2, 235 * df.homingSpd, 14);
              sfx('arrow');
            }
          }
        } else if (e.type === 'radar') {
          e.fireT -= dt;
          if (onScreen && e.fireT <= 0) {
            e.fireT = 5.6 * df.atkInt;
            var aliveAir = 0;
            for (var q = 0; q < G.enemies.length; q++) if (G.enemies[q].alive && G.enemies[q].add && G.enemies[q].air) aliveAir++;
            if (aliveAir < 4) { spawnAir('drone', G.camX + W + 50, H * rand(0.2, 0.5), true); }
          }
        } else if (e.type === 'mech') {
          /* 보행 메카 로봇: 플레이어 쪽으로 걸어오며 쌍열 숄더 캐논 + 팔 캐논 포격 */
          e.facing = p.wx < e.wx ? -1 : 1;
          e.wx += e.facing * (30 + G.stage.n * 0.7) * dt;
          e.cy = floorYAt(e.wx) - def.off;
          ax = e.wx + e.facing * 30; ay = e.cy - 40;
          e.aim = Math.atan2(p.wy - ay, p.wx - ax);
          if (onScreen) {
            e.fireT -= dt;
            if (e.fireT <= 0 && e.burst <= 0) { e.burst = 3; e.burstT = 0; e.fireT = 2.5 * df.atkInt * rand(0.9, 1.15); }
            if (e.burst > 0) {
              e.burstT -= dt;
              if (e.burstT <= 0) {
                e.burstT = 0.16; e.burst--; e.gunGlow = 1;
                var am0 = aimAtPlayer(e.wx + e.facing * 34, e.cy - 38) + rand(-0.07, 0.07);
                fireEnemyBullet(e.wx + e.facing * 40, e.cy - 38, am0, 290 * df.bulletSpd, 8, 6, 'shot', '#ff7a4a');
              }
            }
            e.cannonT -= dt;
            if (e.cannonT <= 0) {
              e.cannonT = 3.9 * df.atkInt * rand(0.9, 1.1); e.gunGlow = 1;
              var am1 = aimAtPlayer(e.wx + e.facing * 36, e.cy - 16);
              fireEnemyBullet(e.wx + e.facing * 42, e.cy - 16, am1, 240 * df.bulletSpd, 13, 9, 'shell', '#ffb04a');
              sfx('cannon');
            }
          }
          if (e.wx < scrL) { e.alive = false; continue; }
        } else if (e.type === 'walker') {
          /* 4족 시즈 워커: 느리게 진격하며 쌍열 캐논 부채꼴 포격 */
          e.facing = p.wx < e.wx ? -1 : 1;
          e.wx -= (11 + G.stage.n * 0.4) * dt;
          e.cy = floorYAt(e.wx) - def.off;
          e.aim = Math.atan2(p.wy - (e.cy - 26), p.wx - e.wx);
          if (onScreen) {
            e.fireT -= dt;
            if (e.fireT <= 0 && e.burst <= 0) { e.burst = 3; e.burstT = 0; e.fireT = 3.5 * df.atkInt * rand(0.9, 1.1); }
            if (e.burst > 0) {
              e.burstT -= dt;
              if (e.burstT <= 0) {
                e.burstT = 0.22; e.burst--; e.gunGlow = 1;
                var aw = aimAtPlayer(e.wx + e.facing * 40, e.cy - 28);
                for (var q2 = -1; q2 <= 1; q2++) fireEnemyBullet(e.wx + e.facing * 44, e.cy - 28, aw + q2 * 0.17, 280 * df.bulletSpd, 10, 8, 'shell', '#ff8a5a');
                sfx('cannon');
              }
            }
          }
          if (e.wx < scrL) { e.alive = false; continue; }
        }
      } else if (e.type === 'drone') {
        e.wx -= (150 + G.stage.n * 3.5) * dt;
        e.cy = e.baseY + Math.sin(e.t * 3.1 + e.phase) * 34 * VIEW.k;
        if (cg.on) { var dcl = cg.top + 18, dch = cg.bot - 18; if (dch > dcl) { if (e.cy < dcl) e.cy = dcl; if (e.cy > dch) e.cy = dch; } else e.cy = (cg.top + cg.bot) / 2; }
        e.rotor = (e.rotor || 0) + dt * 30;
        if (onScreen) {
          e.fireT -= dt;
          if (e.fireT <= 0) { e.fireT = 2.8 * df.atkInt * rand(0.85, 1.2); e.gunGlow = 1; fireEnemyBullet(e.wx - 18, e.cy, aimAtPlayer(e.wx - 18, e.cy), 260 * df.bulletSpd, 7, 5, 'shot', '#ff9a5a'); }
        }
        if (e.wx < scrL) { e.alive = false; continue; }
      } else if (e.type === 'heli') {
        var tgtX = G.camX + W * 0.64 + Math.sin(e.t * 0.7 + e.phase) * 130;
        var tgtY = p.wy + Math.sin(e.t * 1.4 + e.phase) * 76 * VIEW.k;
        var hLo = H * 0.12, hHi = floorYAt(e.wx) - 90 * VIEW.k;
        if (cg.on) { hLo = Math.max(hLo, cg.top + 52 * VIEW.k); hHi = Math.min(hHi, cg.bot - 46 * VIEW.k); }
        if (hHi < hLo) hHi = hLo;
        var dxh = tgtX - e.wx, dyh = clamp(tgtY, hLo, hHi) - e.cy;
        e.wx += clamp(dxh * 1.3, -150, 150) * dt;
        e.cy += clamp(dyh * 1.5, -140, 140) * dt;
        e.tilt = lerp(e.tilt, clamp(dyh * 0.004, -0.22, 0.22), Math.min(1, dt * 5));
        e.rotor += dt * 26;
        if (onScreen) {
          e.fireT -= dt;
          if (e.fireT <= 0 && e.burst <= 0) { e.burst = 3; e.burstT = 0; e.fireT = 2.15 * df.atkInt * rand(0.9, 1.15); }
          if (e.burst > 0) {
            e.burstT -= dt;
            if (e.burstT <= 0) {
              e.burstT = 0.14; e.burst--; e.gunGlow = 1;
              fireEnemyBullet(e.wx - 28, e.cy + 12, aimAtPlayer(e.wx - 28, e.cy + 12) + rand(-0.05, 0.05), 290 * df.bulletSpd, 9, 6.5, 'shot', '#ff9a5a');
            }
          }
        }
        if (e.wx < scrL) { e.alive = false; continue; }
      } else if (e.type === 'hoverbot') {
        /* 비행 전투봇: 플레이어 고도를 따라붙으며 3갈래 에너지 볼트 */
        e.facing = p.wx < e.wx ? -1 : 1;
        var side = e.spawnX >= p.wx ? 1 : -1;
        var tgtX2 = p.wx + side * 250 + Math.sin(e.t * 0.9 + e.phase) * 70;
        var tgtY2 = p.wy + Math.sin(e.t * 1.6 + e.phase) * 46 * VIEW.k - 14;
        var bLo = H * 0.10, bHi = floorYAt(e.wx) - 70 * VIEW.k;
        if (cg.on) { bLo = Math.max(bLo, cg.top + 40 * VIEW.k); bHi = Math.min(bHi, cg.bot - 40 * VIEW.k); }
        if (bHi < bLo) bHi = bLo;
        var dxb = tgtX2 - e.wx, dyb = clamp(tgtY2, bLo, bHi) - e.cy;
        e.wx += clamp(dxb * 1.7, -210, 210) * dt;
        e.cy += clamp(dyb * 2.3, -200, 200) * dt;
        e.wx = clamp(e.wx, 40, maxWx());
        e.rotor = (e.rotor || 0) + dt * 26;
        if (onScreen) {
          e.fireT -= dt;
          if (e.fireT <= 0) {
            e.fireT = 2.7 * df.atkInt * rand(0.85, 1.15); e.gunGlow = 1;
            var ab3 = aimAtPlayer(e.wx + e.facing * 24, e.cy + 4);
            for (var q3 = -1; q3 <= 1; q3++) fireEnemyBullet(e.wx + e.facing * 30, e.cy + 6, ab3 + q3 * 0.15, 290 * df.bulletSpd, 7, 6, 'ebolt', '#c08aff');
            sfx('plasma');
          }
        }
        if (e.wx < scrL - 400) { e.alive = false; continue; }
      }
      /* 접촉 피해 */
      if (p && p.hp > 0 && Math.abs(e.wx - p.wx) < e.r * 0.62 + 16 && Math.abs(e.cy - p.wy) < e.r * 0.62 + 16) {
        if (e.air) { hurtPlayer(e.type === 'heli' ? 15 : 10); killEnemy(e, false); }
        else { hurtPlayer(e.type === 'walker' || e.type === 'mech' ? 12 : 8); }
      }
    }
  }

  function damageEnemy(e, dmg, hx, hy) {
    if (!e || !e.alive) return;
    e.hp -= dmg; e.flash = 1;
    if (hx != null) sparks(hx, hy, 3, '#ffe0a0', 140);
    if (e.hp <= 0) killEnemy(e, true);
  }

  function killEnemy(e, byPlayer) {
    if (!e.alive) return;
    e.alive = false;
    var def = ENEMY_DEFS[e.type];
    var df = diff();
    var robot = !!def.robot;
    boom(e.wx, e.cy, robot ? 66 : (e.air ? 46 : 56), robot ? '#e8f2ff' : '#ffd36a', robot ? '#ff9a3a' : '#ff7a2e');
    if (robot) {
      /* 금속 파편 + 전기 스파크 */
      for (var m = 0; m < 12; m++) addPart({ k: 'debris', x: e.wx + rand(-14, 14), y: e.cy + rand(-14, 14), vx: rand(-250, 250), vy: rand(-330, -60), life: rand(0.6, 1.1), max: 1.1, size: rand(3, 7), col: (m % 3 === 0) ? '#d8e2f4' : ((m % 3 === 1) ? '#8a94a8' : '#ff8a4a') });
      for (var s2 = 0; s2 < 8; s2++) addPart({ k: 'spark', x: e.wx, y: e.cy, vx: rand(-300, 300), vy: rand(-300, 300), life: rand(0.2, 0.45), max: 0.45, size: rand(1.6, 3.2), col: '#b8f0ff' });
    } else {
      for (var i = 0; i < 6; i++) addPart({ k: 'debris', x: e.wx, y: e.cy, vx: rand(-150, 150), vy: rand(-260, -60), life: rand(0.5, 0.9), max: 0.9, size: rand(3, 6), col: '#3a3f4e' });
    }
    addShake(robot ? 10 : (e.air ? 5 : 7));
    sfx('explosion');
    G.kills++;
    if (!e.add) G.remaining = Math.max(0, G.remaining - 1);
    var sc = Math.round(def.score * df.scoreMul);
    G.score += sc;
    addFloat(e.wx, e.cy - 30, '+' + sc, '#ffe27a');
    /* 드롭: 로봇은 확률이 높다 + 스테이지 1 초반 확정 드롭 */
    var chance = (robot ? 0.85 : (e.add ? 0.12 : 0.32)) * df.dropMul;
    if (byPlayer && G.earlyDrops > 0 && !e.add) {
      var seq = ['pow', 'hp', 'msl'];
      dropPickup(e.wx, e.cy, seq[(3 - G.earlyDrops) % 3]);
      G.earlyDrops--;
    } else if (Math.random() < chance) {
      dropPickup(e.wx, e.cy);
    }
  }

  function dropPickup(x, y, forceType) {
    var p = G.player;
    var type = forceType;
    if (!type) {
      var r = Math.random();
      if (p.hp < 55 && r < 0.42) type = 'hp';
      else if (r < 0.20) type = 'pow';
      else if (r < 0.42) type = 'msl';
      else if (r < 0.58) type = 'flr';
      else if (r < 0.76) type = 'shd';
      else type = 'hp';
    }
    G.pickups.push({ x: x, y: y, type: type, seed: Math.random() * 6.28, t: 0 });
  }

  /* ═══════════════════════════════════════════════════════════════
     보스
     ═══════════════════════════════════════════════════════════════ */
  function spawnBoss() {
    if (G.boss || G.bossDefeated) return;
    var st = G.stage, def = BOSSES[st.boss], df = diff();
    var hp = Math.round((520 + st.n * 120) * def.hpMul * df.hpMul);
    var hr = BOSS_HIT[def.kind], sc = def.scale;
    var H = VIEW.H;
    var shMax = def.trait === 'shield' ? Math.round(def.shield * (0.75 + st.n * 0.03) * df.hpMul) : 0;
    var b = {
      def: def, kind: def.kind, name: def.name, col: def.col,
      x: G.camX + W + 300, y: H * 0.44, homeX: G.camX + W * (def.kind === 'fortress' ? 0.66 : 0.70), homeY: H * 0.44,
      hp: hp, maxHp: hp, shield: shMax, shieldMax: shMax, shieldRegenT: 0,
      phase: 1, t: 0, state: 'enter', hitFlash: 0, rotor: 0, gunGlow: 0,
      hitRx: hr[0] * sc, hitRy: hr[1] * sc,
      next: [], burst: null, mqueue: null, bqueue: null, laser: null, emp: null,
      charge: null, deadT: 0, dyingT: 0, boomT: 0, phaseShown: false
    };
    for (var i = 0; i < def.patterns.length; i++) b.next.push(1.4 + i * 1.05);
    G.boss = b; G.bossActive = true; G.bossWarn = 2.2;
    sfx('alert'); sfx('wave');
    showBanner('⚠ WARNING', def.name + ' 접근!', 2.2, 'warn');
    syncHud(true);
  }

  function bossAim(b) { var p = G.player; return Math.atan2(p.wy - b.y, p.wx - b.x); }

  function execBossPattern(b, pat) {
    var p = G.player, df = diff(), t = b.t;
    if (pat.t === 'guns') {
      b.burst = { n: pat.n || 3, t: 0, every: 0.11, spread: pat.spread || 0.12, spd: 280 * df.bulletSpd, dmg: 9, src: 'gun' };
      b.gunGlow = 1; sfx('gun');
    } else if (pat.t === 'spread') {
      var n = pat.n || 5, arc = pat.arc || 0.5, base = bossAim(b);
      for (var i = 0; i < n; i++) {
        var a = base + (i - (n - 1) / 2) * (arc / Math.max(1, n - 1));
        fireEnemyBullet(b.x - b.hitRx * 0.55, b.y + 6, a, 265 * df.bulletSpd, 10, 7, 'shot', b.col.accent);
      }
      sfx('cannon');
    } else if (pat.t === 'missiles') {
      b.mqueue = { n: pat.n || 2, t: 0, every: 0.16, spd: 250 * df.homingSpd, dmg: 15, spread: pat.spread || 0.3 };
      sfx('arrow');
    } else if (pat.t === 'turrets') {
      for (var k = 0; k < 2; k++) {
        var a2 = bossAim(b) + (k === 0 ? -0.2 : 0.2);
        fireEnemyBullet(b.x - b.hitRx * 0.2, b.y + (k === 0 ? -b.hitRy * 0.55 : b.hitRy * 0.55), a2, 250 * df.bulletSpd, 8, 6, 'shot', b.col.glow);
      }
      b.gunGlow = 1; sfx('gun');
    } else if (pat.t === 'laser') {
      if (!b.laser) {
        b.laser = { phase: 'tele', t: 0, tele: 0.85, dur: pat.dur || 0.55, dmg: pat.dmg || 20, y: p.wy, hit: false };
        sfx('alert');
      }
    } else if (pat.t === 'mines') {
      for (var m = 0; m < (pat.n || 3); m++) {
        G.mines.push({ x: b.x - b.hitRx * 0.4 + rand(-30, 30), y: b.y + rand(20, 70), vx: rand(-90, -50), vy: rand(-10, 20), life: 7.5, hp: 12, r: 14, t: 0, arm: 0.5, col: b.col.glow });
      }
      sfx('spawn');
    } else if (pat.t === 'emp') {
      b.emp = { t: 0, r: 0, maxR: 680 * VIEW.k + 200, hit: false };
      sfx('special');
    } else if (pat.t === 'bombs') {
      b.bqueue = { n: pat.n || 3, t: 0, every: 0.16 };
    } else if (pat.t === 'adds') {
      var kinds = pat.kinds || ['drone'];
      for (var q = 0; q < kinds.length; q++) {
        var kd = kinds[q];
        spawnEnemyAt(kd, G.camX + W + 70 + q * 90, VIEW.H * (kd === 'heli' ? 0.26 : 0.4), true);
      }
      sfx('spawn');
    } else if (pat.t === 'charge') {
      var p2 = G.player;
      var toX = Math.max(G.camX + W * 0.34, p2.wx + 70);
      var toY = clamp(p2.wy, VIEW.H * 0.14, groundY(p2.wx) - 120);
      b.charge = { t: 0, dur: 1.5, out: 0.5, fromX: b.x, fromY: b.y, toX: toX, toY: toY, hit: false };
      b.state = 'charge'; sfx('whoosh');
    }
  }

  function updateBoss(dt) {
    var b = G.boss;
    if (!b) return;
    var p = G.player, df = diff(), H = VIEW.H;
    b.t += dt;
    if (b.hitFlash > 0) b.hitFlash -= dt * 9;
    if (b.gunGlow > 0) b.gunGlow -= dt * 8;
    b.rotor = (b.rotor || 0) + dt * 24;
    /* 실드 재생 */
    if (b.shieldMax > 0) {
      if (b.shieldRegenT > 0) b.shieldRegenT -= dt;
      else if (b.shield < b.shieldMax) b.shield = Math.min(b.shieldMax, b.shield + (b.def.regen || 12) * dt);
    }
    if (b.state === 'enter') {
      b.x += (b.homeX - b.x) * Math.min(1, dt * 2.4) - 0;
      if (b.x > b.homeX + 30) b.x = lerp(b.x, b.homeX, Math.min(1, dt * 3));
      b.y = lerp(b.y, b.homeY, Math.min(1, dt * 3));
      if (Math.abs(b.x - b.homeX) < 14) { b.state = 'fight'; b.t = 0; showBanner(b.name, 'BOSS', 1.6, 'boss'); sfx('alert'); }
      return;
    }
    if (b.state === 'dying') {
      b.dyingT += dt; b.boomT -= dt;
      if (b.boomT <= 0) {
        b.boomT = 0.09;
        var bx = b.x + rand(-b.hitRx * 0.8, b.hitRx * 0.8), by = b.y + rand(-b.hitRy * 0.8, b.hitRy * 0.8);
        boom(bx, by, rand(36, 70), '#ffe27a', '#ff5a2e'); addShake(6); sfx('explosion');
      }
      b.x += 12 * dt; b.y += Math.sin(b.t * 20) * 12 * dt;
      if (b.dyingT >= 1.7) finishBoss();
      return;
    }
    if (b.state === 'charge') {
      var ch = b.charge;
      ch.t += dt;
      if (ch.t < ch.out) {
        var u = ch.t / ch.out, e2 = u * u * (3 - 2 * u);
        b.x = lerp(ch.fromX, ch.toX, e2); b.y = lerp(ch.fromY, ch.toY, e2);
      } else {
        var u2 = clamp((ch.t - ch.out) / (ch.dur - ch.out), 0, 1), e3 = u2 * u2 * (3 - 2 * u2);
        b.x = lerp(ch.toX, b.homeX, e3); b.y = lerp(ch.toY, b.homeY, e3);
      }
      /* 돌진 중 접촉 피해 */
      if (!ch.hit && Math.abs(b.x - p.wx) < b.hitRx * 0.55 && Math.abs(b.y - p.wy) < b.hitRy * 0.7) { ch.hit = true; hurtPlayer(22); }
      if (Math.random() < 0.6) addPart({ k: 'smoke', x: b.x + rand(-b.hitRx * 0.5, b.hitRx * 0.5), y: b.y + rand(-20, 20), vx: 40, vy: rand(-20, 20), life: 0.5, max: 0.5, size: rand(14, 24), col: 'rgba(220,225,235,0.55)' });
      if (ch.t >= ch.dur) { b.charge = null; b.state = 'fight'; }
      return;
    }
    /* fight: 상하 호버 + 패턴 */
    var hov = Math.sin(b.t * 0.9) * H * 0.07;
    var hovX = Math.sin(b.t * 0.55) * 26;
    b.x = b.homeX + hovX; b.y = b.homeY + hov;
    /* 페이즈 2 */
    if (b.phase === 1 && b.hp <= b.maxHp * 0.5) {
      b.phase = 2; showBanner('PHASE 2', b.name + ' 격노!', 1.4, 'warn'); sfx('alert'); G.flashA = 0.5; addShake(12);
    }
    var pMul = (b.phase >= 2 ? 0.74 : 1) * df.atkInt;
    for (var i = 0; i < b.def.patterns.length; i++) {
      if (b.t >= b.next[i]) {
        var pat = b.def.patterns[i];
        b.next[i] = b.t + pat.cd * pMul * rand(0.92, 1.1);
        execBossPattern(b, pat);
      }
    }
    /* 기관포 버스트 */
    if (b.burst) {
      b.burst.t -= dt;
      if (b.burst.t <= 0) {
        b.burst.t = b.burst.every; b.burst.n--;
        var a = bossAim(b) + rand(-b.burst.spread, b.burst.spread);
        fireEnemyBullet(b.x - b.hitRx * 0.6, b.y + 10, a, b.burst.spd, b.burst.dmg, 7, 'shot', b.col.accent);
        if (b.burst.n <= 0) b.burst = null;
      }
    }
    /* 미사일 연사 */
    if (b.mqueue) {
      b.mqueue.t -= dt;
      if (b.mqueue.t <= 0) {
        b.mqueue.t = b.mqueue.every; b.mqueue.n--;
        var am = bossAim(b) + rand(-b.mqueue.spread, b.mqueue.spread);
        fireHoming(b.x - b.hitRx * 0.5, b.y + rand(-b.hitRy * 0.4, b.hitRy * 0.4), am, b.mqueue.spd, b.mqueue.dmg);
        if (b.mqueue.n <= 0) b.mqueue = null;
      }
    }
    /* 폭탄 투하 */
    if (b.bqueue) {
      b.bqueue.t -= dt;
      if (b.bqueue.t <= 0 && b.bqueue.n > 0) {
        b.bqueue.t = b.bqueue.every; b.bqueue.n--;
        var bxp = b.x - rand(0, 160) + rand(-40, 40);
        G.ebullets.push({ x: bxp, y: b.y + b.hitRy * 0.5, vx: -70, vy: 60, dmg: 14, r: 10, kind: 'bomb', life: 8, col: '#ff9a3a', t: 0, g: 520 });
        if (b.bqueue.n <= 0) b.bqueue = null;
      }
    }
    /* 레이저 */
    if (b.laser) {
      var ls = b.laser; ls.t += dt;
      if (ls.phase === 'tele' && ls.t >= ls.tele) { ls.phase = 'fire'; ls.t = 0; sfx('laser'); G.flashA = 0.25; }
      else if (ls.phase === 'fire') {
        if (!ls.hit && Math.abs(p.wy - ls.y) < 26 * VIEW.k && p.wx < b.x) {
          ls.hit = true; hurtPlayer(ls.dmg);
        }
        if (ls.t >= ls.dur) b.laser = null;
      }
    }
    /* EMP 링 */
    if (b.emp) {
      var em = b.emp; em.t += dt; em.r = (em.maxR) * Math.min(1, em.t / 1.25);
      if (!em.hit) {
        var dx = p.wx - b.x, dy = p.wy - b.y, dd = Math.sqrt(dx * dx + dy * dy);
        if (Math.abs(dd - em.r) < 46 * VIEW.k) {
          em.hit = true; G.empT = 4.0; hurtPlayer(6); addFloat(p.wx + 20, p.wy - 40, 'EMP!', '#8ad0ff'); G.flashA = 0.3;
        }
      }
      if (em.t >= 1.35) b.emp = null;
    }
  }

  function hitBoss(b, dmg, hx, hy, isMissile) {
    if (!b || b.state === 'dying') return false;
    var d = dmg;
    if (b.shield > 0) {
      var ab = Math.min(b.shield, d * 0.78);
      b.shield -= ab; d -= ab; b.shieldRegenT = 3.2;
      sparks(hx, hy, 4, '#8ae8ff', 180);
    }
    if (d > 0) { b.hp -= d; b.hitFlash = Math.max(b.hitFlash, 0.6); }
    if (b.hp <= 0) {
      b.hp = 0; b.state = 'dying'; b.dyingT = 0; b.boomT = 0; b.laser = null; b.emp = null; b.charge = null;
      b.burst = null; b.mqueue = null; b.bqueue = null;
      sfx('explosion'); addShake(16); G.flashA = 0.5;
    }
    return true;
  }

  function finishBoss() {
    var b = G.boss, p = G.player, st = G.stage, df = diff();
    boom(b.x, b.y, 130, '#fff2c0', '#ff5a2e'); boom(b.x - 60, b.y, 80); boom(b.x + 60, b.y + 20, 90);
    addShake(22); G.flashA = 0.8; sfx('explosion'); sfx('win');
    var sc = Math.round((1800 + st.n * 260) * df.scoreMul);
    G.score += sc;
    addFloat(b.x, b.y - 40, '+' + sc, '#ffe27a');
    /* 보상 샤워: 메달(점수) + HP + PWR + 미사일 + 플레어 + 실드 */
    var bx = b.x, by = b.y;
    dropPickup(bx - 60, by - 30, 'medal'); dropPickup(bx + 40, by - 40, 'medal'); dropPickup(bx - 10, by + 30, 'medal');
    dropPickup(bx + 90, by + 10, 'medal'); dropPickup(bx - 100, by + 20, 'medal'); dropPickup(bx + 20, by + 60, 'medal');
    dropPickup(bx - 40, by, 'hp'); dropPickup(bx + 40, by - 10, 'pow'); dropPickup(bx, by + 20, 'msl');
    dropPickup(bx + 70, by - 30, 'msl'); dropPickup(bx - 70, by - 20, 'flr'); dropPickup(bx + 10, by - 60, 'shd');
    G.boss = null; G.bossActive = false; G.bossDefeated = true;
    G.kills++;
    /* 승리의 활주로: 남은 적탄·기뢰 제거, 남은 적 정리 */
    G.ebullets.length = 0; G.mines.length = 0;
    for (var i = 0; i < G.enemies.length; i++) { var e = G.enemies[i]; if (e.alive) boom(e.wx, e.cy, 40); }
    G.enemies.length = 0;
    /* 스테이지 클리어 세리머니 진입 — 결과 창은 비행기가 화면 밖으로 나간 뒤에 */
    if (p) { p.spawnInvuln = 0; p.dashT = 0; p.invulnT = 0; }
    G.clearPhase = { t: 0, phase: 'collect', exitSpd: 0, done: false };
    G.waveIdx = G.waves.length;
    G.status = 'clearWait'; G.clearT = 999; G.resultShown = false;
    G.camX = clamp(G.camX, 0, camMaxX());
    showBanner('STAGE CLEAR', st.title, 1.7, 'clear');
    sfx('clear');
    syncHud(true);
  }

  /* 스테이지 클리어 세리머니: 보상 아이템 흡수 → 에프터버너로 화면 오른쪽 밖 비행 */
  function updateClearPhase(dt) {
    var cp = G.clearPhase; if (!cp) return;
    var p = G.player, H = VIEW.H, k = VIEW.k;
    cp.t += dt;
    if (!p) { cp.done = true; return; }
    p.facing = 1; p.faceTarget = 1;
    p.faceX = lerp(p.faceX || 1, 1, Math.min(1, dt * 10)); if (p.faceX < 0.12) p.faceX = 1;
    p.rotor += dt * 30; p.muzzle = 0;
    if (cp.phase === 'collect') {
      var cruise = 230 + cp.t * 60;
      p.wx += cruise * dt;
      p.wy = lerp(p.wy, H * 0.40 + Math.sin(cp.t * 3) * 10 * k, Math.min(1, dt * 2.4));
      p.boost = Math.max(p.boost, 0.55 + 0.25 * Math.sin(cp.t * 12));
      if (cp.t >= 1.5) { cp.phase = 'exit'; cp.exitSpd = cruise; sfx('whoosh'); }
    } else {
      cp.exitSpd = Math.min(1700, cp.exitSpd + 1100 * dt);
      p.wx += cp.exitSpd * dt;
      p.wy = lerp(p.wy, H * 0.40, Math.min(1, dt * 2.4));
      p.boost = 1;
      if (Math.random() < 0.6) addPart({ k: 'fire', x: p.wx - 44, y: p.wy - 4 + rand(-4, 4), vx: rand(-160, -40), vy: rand(-20, 20), life: rand(0.16, 0.32), max: 0.32, size: rand(8, 14), col: '#ffb04a' });
    }
    p.tilt = lerp(p.tilt, -0.06, Math.min(1, dt * 4));
    if (p.wx > G.camX + W + 100 || cp.t > 3.6) cp.done = true;
  }

  /* 세리머니 종료 후: 최종 점수·별·저장 반영하고 결과 창 표시 */
  function finalizeStageClear() {
    var st = G.stage, pg = prog(), p = G.player;
    G.clearPhase = null;
    var stars = calcStars();
    var prevStars = pg.stars[st.n] || 0, prevBest = pg.best[st.n] || 0;
    var newBest = G.score > prevBest;
    pg.stars[st.n] = Math.max(prevStars, stars);
    pg.best[st.n] = Math.max(prevBest, G.score);
    if (st.n < 15) pg.unlocked = Math.max(pg.unlocked, st.n + 1);
    persist();
    var rec = saveBestOverall();
    G.result = { kind: st.n >= 15 ? 'all' : 'clear', stage: st.n, stars: stars, score: G.score, time: G.time, kills: G.kills, newBest: newBest, record: rec, next: Math.min(15, st.n + 1) };
    G.resultShown = true;
    showResult();
  }

  /* ═══════════════════════════════════════════════════════════════
     탄 · 미사일 · 기뢰 · 아이템
     ═══════════════════════════════════════════════════════════════ */
  function inEllipse(px, py, cx, cy, rx, ry) { var dx = (px - cx) / rx, dy = (py - cy) / ry; return dx * dx + dy * dy <= 1; }

  function updateBullets(dt) {
    var b, i, j, e;
    /* 플레이어 탄 */
    for (i = G.bullets.length - 1; i >= 0; i--) {
      b = G.bullets[i]; b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt;
      /* 동굴 천장·바닥 바위에 막힘 */
      var bCg = caveGeomAt(b.x);
      if (bCg.on && (b.y < bCg.top + 2 || b.y > bCg.bot - 2)) {
        addPart({ k: 'spark', x: b.x, y: b.y < bCg.top + 2 ? bCg.top + 3 : bCg.bot - 3, vx: rand(-90, 40), vy: rand(30, 130), life: 0.2, max: 0.2, size: 2.2, col: '#ffe9a0' });
        G.bullets.splice(i, 1); continue;
      }
      if (b.life <= 0 || b.x > G.camX + W + 160 || b.x < G.camX - 160 || b.y < -40 || b.y > VIEW.H + 40) { G.bullets.splice(i, 1); continue; }
      var hit = false;
      /* 보스 */
      if (G.boss && G.boss.state !== 'dying' && inEllipse(b.x, b.y, G.boss.x, G.boss.y, G.boss.hitRx, G.boss.hitRy)) {
        hitBoss(G.boss, b.dmg, b.x, b.y, false); hit = true;
        addPart({ k: 'spark', x: b.x, y: b.y, vx: b.vx * 0.1, vy: rand(-90, 90), life: 0.2, max: 0.2, size: 2.4, col: '#ffe9a0' });
      }
      /* 적 */
      if (!hit || b.pierce > 0) {
        for (j = 0; j < G.enemies.length; j++) {
          e = G.enemies[j]; if (!e.alive) continue;
          var rr2 = e.r * 1.05;
          if (Math.abs(b.x - e.wx) < rr2 && Math.abs(b.y - e.cy) < rr2) {
            damageEnemy(e, b.dmg, b.x, b.y); hit = true;
            if (b.pierce > 0) { b.pierce--; } else break;
          }
        }
      }
      /* 기뢰 */
      for (j = G.mines.length - 1; j >= 0; j--) {
        var mn = G.mines[j];
        if (Math.abs(b.x - mn.x) < mn.r + 8 && Math.abs(b.y - mn.y) < mn.r + 8) {
          mn.hp -= b.dmg; hit = true;
          if (mn.hp <= 0) { explodeMine(mn, false); G.mines.splice(j, 1); }
          break;
        }
      }
      if (hit) { if (b.pierce > 0 && b.kind === 'plasma' && b.life > 0) { /* 관통 유지 */ if (b.pierce === 0) G.bullets.splice(i, 1); } else G.bullets.splice(i, 1); }
    }
    /* 적 탄 */
    var p = G.player;
    for (i = G.ebullets.length - 1; i >= 0; i--) {
      var eb = G.ebullets[i]; eb.t += dt; eb.life -= dt;
      if (eb.kind === 'homing') {
        var tx = p.wx, ty = p.wy;
        if (G.flareCloud) { tx = G.flareCloud.x; ty = G.flareCloud.y; }
        var want = Math.atan2(ty - eb.y, tx - eb.x);
        var cur = Math.atan2(eb.vy, eb.vx);
        var dAng = want - cur; while (dAng > Math.PI) dAng -= TAU; while (dAng < -Math.PI) dAng += TAU;
        var turn = clamp(dAng, -eb.turn * dt, eb.turn * dt);
        cur += turn;
        eb.vx = Math.cos(cur) * eb.spd; eb.vy = Math.sin(cur) * eb.spd;
        eb.x += eb.vx * dt; eb.y += eb.vy * dt;
        eb.smokeT -= dt;
        if (eb.smokeT <= 0) { eb.smokeT = 0.035; addPart({ k: 'smoke', x: eb.x, y: eb.y, vx: rand(-8, 8), vy: rand(-8, 8), life: 0.45, max: 0.45, size: rand(5, 8), col: 'rgba(230,230,235,0.6)' }); }
        /* 플레어 섬광/미끼 구체에 유인되어 폭발 */
        if (G.flareCloud && Math.hypot(eb.x - G.flareCloud.x, eb.y - G.flareCloud.y) < 125) { boom(eb.x, eb.y, 26, '#ffe0a0', '#ff8a4a'); addFloat(eb.x, eb.y - 14, '교란!', '#ffd27a'); G.ebullets.splice(i, 1); continue; }
        var fooled = false;
        for (var dy2 = 0; dy2 < G.decoys.length; dy2++) { if (Math.hypot(eb.x - G.decoys[dy2].x, eb.y - G.decoys[dy2].y) < 70) { fooled = true; break; } }
        if (fooled) { boom(eb.x, eb.y, 26, '#ffe0a0', '#ff8a4a'); addFloat(eb.x, eb.y - 14, '교란!', '#ffd27a'); G.ebullets.splice(i, 1); continue; }
      } else if (eb.kind === 'bomb') {
        eb.vy += eb.g * dt; eb.x += eb.vx * dt; eb.y += eb.vy * dt;
        var gy = floorYAt(eb.x);
        if (eb.y >= gy - 8) {
          boom(eb.x, gy - 10, 58, '#ffe27a', '#ff5a2e'); addShake(6); sfx('explosion');
          if (Math.hypot(p.wx - eb.x, p.wy - (gy - 10)) < 95 * VIEW.k) hurtPlayer(eb.dmg);
          G.ebullets.splice(i, 1); continue;
        }
      } else {
        eb.x += eb.vx * dt; eb.y += eb.vy * dt;
      }
      var ebCg = caveGeomAt(eb.x);
      if (ebCg.on && (eb.y < ebCg.top + 2 || eb.y > ebCg.bot - 2)) { G.ebullets.splice(i, 1); continue; }
      if (eb.life <= 0 || eb.x < G.camX - 140 || eb.x > G.camX + W + 260 || eb.y < -120 || eb.y > VIEW.H + 120) { G.ebullets.splice(i, 1); continue; }
      /* 플레이어 피격 */
      if (p.hp > 0 && Math.hypot(eb.x - p.wx, eb.y - (p.wy + 4)) < eb.r + 15) {
        hurtPlayer(eb.dmg);
        sparks(eb.x, eb.y, 5, '#ffd0a0', 160);
        if (eb.kind !== 'homing') { G.ebullets.splice(i, 1); }
        else { boom(eb.x, eb.y, 24, '#ffd0a0', '#ff7a3a'); G.ebullets.splice(i, 1); }
      }
    }
    /* 플레이어 미사일 */
    for (i = G.missiles.length - 1; i >= 0; i--) {
      var ms = G.missiles[i]; ms.life -= dt;
      if (ms.spd < 760) ms.spd += 700 * dt;
      var tgt = ms.target;
      if (tgt && ((tgt.hp !== undefined && tgt.hp <= 0) || (tgt.alive === false) || (tgt === G.boss && G.boss === null) || (tgt.maxHp === undefined && !G.enemies.includes(tgt) && tgt !== G.boss))) tgt = ms.target = null;
      if (tgt && tgt === G.boss && G.boss && G.boss.state === 'dying') tgt = ms.target = null;
      var desired = Math.atan2(ms.vy, ms.vx);
      if (tgt) {
        var txm = tgt === G.boss ? tgt.x : tgt.wx, tym = tgt === G.boss ? tgt.y : tgt.cy;
        desired = Math.atan2(tym - ms.y, txm - ms.x);
        var curA = Math.atan2(ms.vy, ms.vx), diffA = desired - curA;
        while (diffA > Math.PI) diffA -= TAU; while (diffA < -Math.PI) diffA += TAU;
        curA += clamp(diffA, -5.2 * dt, 5.2 * dt);
        ms.vx = Math.cos(curA) * ms.spd; ms.vy = Math.sin(curA) * ms.spd;
      } else { ms.vx = Math.cos(desired) * ms.spd; ms.vy = Math.sin(desired) * ms.spd; }
      ms.x += ms.vx * dt; ms.y += ms.vy * dt;
      ms.smokeT -= dt;
      if (ms.smokeT <= 0) { ms.smokeT = 0.028; addPart({ k: 'smoke', x: ms.x, y: ms.y, vx: rand(-10, 10), vy: rand(-10, 10), life: 0.55, max: 0.55, size: rand(6, 10), col: 'rgba(240,240,245,0.65)' }); addPart({ k: 'fire', x: ms.x - ms.vx * 0.01, y: ms.y - ms.vy * 0.01, vx: 0, vy: 0, life: 0.12, max: 0.12, size: rand(4, 7), col: '#ffd36a' }); }
      /* 명중 판정 */
      var hitM = null;
      if (G.boss && G.boss.state !== 'dying' && Math.abs(ms.x - G.boss.x) < G.boss.hitRx + 10 && Math.abs(ms.y - G.boss.y) < G.boss.hitRy + 10) hitM = { x: G.boss.x, y: G.boss.y, boss: true };
      if (!hitM) {
        for (j = 0; j < G.enemies.length; j++) {
          e = G.enemies[j]; if (!e.alive) continue;
          if (Math.abs(ms.x - e.wx) < e.r + 14 && Math.abs(ms.y - e.cy) < e.r + 14) { hitM = { x: e.wx, y: e.cy }; break; }
        }
      }
      var mCg = caveGeomAt(ms.x);
      var mHitCave = mCg.on && (ms.y < mCg.top + 4 || ms.y > mCg.bot - 4);
      if (hitM || ms.life <= 0 || ms.y > floorYAt(ms.x) - 6 || mHitCave || ms.x > G.camX + W + 260 || ms.x < G.camX - 260 || ms.y < -60) {
        var ex2 = hitM ? hitM.x : ms.x, ey2 = hitM ? hitM.y : (mHitCave ? (ms.y < mCg.top + 4 ? mCg.top + 10 : mCg.bot - 10) : Math.min(ms.y, floorYAt(ms.x) - 8));
        boom(ex2, ey2, 72, '#fff2c0', '#ff7a2e'); addShake(9); sfx('explosion');
        /* 범위 피해 */
        var R = ms.r, DM = ms.dmg;
        if (G.boss && G.boss.state !== 'dying' && Math.hypot(G.boss.x - ex2, G.boss.y - ey2) < R + G.boss.hitRx * 0.8) hitBoss(G.boss, DM, ex2, ey2, true);
        for (j = 0; j < G.enemies.length; j++) {
          e = G.enemies[j]; if (!e.alive) continue;
          var dd2 = Math.hypot(e.wx - ex2, e.cy - ey2);
          if (dd2 < R + e.r) damageEnemy(e, DM * clamp(1 - dd2 / (R + e.r + 40), 0.35, 1), e.wx, e.cy);
        }
        for (j = G.mines.length - 1; j >= 0; j--) {
          var mn2 = G.mines[j];
          if (Math.hypot(mn2.x - ex2, mn2.y - ey2) < R + 20) { explodeMine(mn2, false); G.mines.splice(j, 1); }
        }
        G.missiles.splice(i, 1);
      }
    }
  }

  function explodeMine(mn, hurtOnly) {
    boom(mn.x, mn.y, 54, '#ffe27a', '#ff5a2e'); addShake(5); sfx('explosion');
    var p = G.player;
    if (Math.hypot(p.wx - mn.x, p.wy - mn.y) < 70 * VIEW.k) hurtPlayer(16);
  }

  function updateMines(dt) {
    var p = G.player;
    for (var i = G.mines.length - 1; i >= 0; i--) {
      var m = G.mines[i]; m.t += dt; m.life -= dt; m.arm -= dt;
      m.x += m.vx * dt; m.y += m.vy * dt + Math.sin(m.t * 3) * 0.4;
      m.vy += 12 * dt;
      if (m.y > groundY(m.x) - 30) { m.y = groundY(m.x) - 30; m.vy = 0; }
      if (m.arm <= 0 && (Math.hypot(m.x - p.wx, m.y - p.wy) < 62 * VIEW.k || m.life <= 0)) { explodeMine(m); G.mines.splice(i, 1); continue; }
      if (!m.arm && !m.armFired) { m.armFired = true; }
    }
  }

  function collectPickup(pk) {
    var p = G.player, df = diff();
    sparks(pk.x, pk.y, 8, '#fff6c0', 200);
    if (pk.type === 'hp') {
      var heal = Math.min(30, p.maxHp - p.hp);
      p.hp += heal;
      addFloat(p.wx, p.wy - 34, heal > 0 ? '+HP ' + Math.round(heal) : 'HP MAX', '#7dff9a'); sfx('score');
    } else if (pk.type === 'msl') {
      p.missiles = Math.min(p.maxMissiles, p.missiles + 3);
      addFloat(p.wx, p.wy - 34, '미사일 +3', '#ffd34d'); sfx('score');
    } else if (pk.type === 'flr') {
      p.flareCd = 0;
      addFloat(p.wx, p.wy - 34, '플레어 충전!', '#ff9ac0'); sfx('upgrade');
    } else if (pk.type === 'shd') {
      p.shieldT = Math.max(p.shieldT || 0, 9);
      addFloat(p.wx, p.wy - 34, '실드!', '#8af0ff'); sfx('upgrade');
    } else if (pk.type === 'medal') {
      var msc = Math.round(300 * df.scoreMul); G.score += msc;
      addFloat(p.wx, p.wy - 34, '+' + msc, '#ffe27a'); sfx('score');
    } else { /* pow */
      if (p.weapon < 2) { p.weapon++; addFloat(p.wx, p.wy - 34, '무기 LV' + (p.weapon + 1) + '! ' + WEAPON_NAMES[p.weapon], '#7fe8ff'); sfx('upgrade'); }
      else { G.score += Math.round(300 * df.scoreMul); p.missiles = Math.min(p.maxMissiles, p.missiles + 2); addFloat(p.wx, p.wy - 34, '보너스!', '#7fe8ff'); sfx('score'); }
    }
  }

  function updatePickups(dt) {
    var p = G.player;
    var clearing = !!G.clearPhase;
    for (var i = G.pickups.length - 1; i >= 0; i--) {
      var pk = G.pickups[i]; pk.t += dt;
      var dx = p.wx - pk.x, dy = p.wy - pk.y, dist = Math.hypot(dx, dy);
      if (dist < 0.01) dist = 0.01;
      if (clearing) {
        /* 스테이지 클리어 세리머니: 보상 아이템을 강력하게 끌어당긴다 */
        var csp = Math.max(560, Math.min(1600, dist * 9));
        pk.x += (dx / dist) * Math.min(dist, csp * dt); pk.y += (dy / dist) * Math.min(dist, csp * dt);
      } else if (dist < 100) {
        /* 자석 끌어오기 (가까이 오면 부드럽게) */
        var sp = 150 + (100 - dist) * 5.2;
        pk.x += (dx / dist) * sp * dt; pk.y += (dy / dist) * sp * dt;
      } else {
        pk.y += Math.sin(pk.t * 2 + pk.seed) * 10 * dt;
      }
      if (!clearing) {
        var cg = caveGeomAt(pk.x);
        if (cg.on) { var cl = cg.top + 24, ch = cg.bot - 24; if (ch > cl) { if (pk.y < cl) pk.y = cl; if (pk.y > ch) pk.y = ch; } }
      }
      if (dist < 34) {
        collectPickup(pk);
        G.pickups.splice(i, 1); syncHud(true); continue;
      }
      if (!clearing && pk.x < G.camX - 220) G.pickups.splice(i, 1);
    }
  }

  /* ═══════════════════════════════════════════════════════════════
     피해 · 클리어 · 게임오버
     ═══════════════════════════════════════════════════════════════ */
  /* 천장 바위에 스칠 때 — 무적·넉백 없이 소량 피해만 */
  function scrapePlayer(dmg) {
    var p = G.player;
    if (!p || G.status !== 'playing' || p.dashT > 0) return;
    var d = dmg * diff().dmgMul;
    p.hp -= d; p.hitT = Math.max(p.hitT, 0.22); addShake(4); G.hurtFlash = Math.max(G.hurtFlash, 0.22);
    sparks(p.wx - 4, p.wy - 26, 6, '#ffd0a0', 150);
    sfx('click');
    if (p.hp <= 0) { p.hp = 0; gameOver(); }
    syncHud(true);
  }

  function hurtPlayer(dmg) {
    var p = G.player;
    if (!p || G.status !== 'playing' || G.god || p.invulnT > 0 || p.dashT > 0) return;
    if (p.shieldT > 0) {
      /* 에너지 실드가 한 대 흡수 */
      p.shieldT = 0; p.invulnT = 0.7; G.flashA = 0.22;
      G.rings.push({ x: p.wx, y: p.wy, t: 0, dur: 0.4, r0: 20, r1: 120, col: '#5ae8ff', w: 5 });
      addFloat(p.wx, p.wy - 38, '실드 흡수!', '#8af0ff');
      sparks(p.wx, p.wy, 12, '#8af0ff', 220); sfx('hit');
      return;
    }
    var d = dmg * diff().dmgMul;
    p.hp -= d; p.invulnT = 1.0; p.hitT = 0.45; G.hurtFlash = 0.6; addShake(10);
    sparks(p.wx, p.wy, 10, '#ffb0a0', 220);
    sfx('hurt');
    if (p.hp <= 0) { p.hp = 0; gameOver(); }
    syncHud(true);
  }

  /* 동굴 천장·바닥 바위에 충돌 — 즉사 추락 */
  function crashPlayer(side) {
    var p = G.player;
    if (!p || G.status !== 'playing' || p.hp <= 0) return;
    p.hp = 0; p.hitT = 1; p.invulnT = 0; p.dashT = 0;
    G.hurtFlash = 1; G.flashA = 0.9; G.hitstop = 0.14;
    var oy = side === 'top' ? -18 : 18;
    boom(p.wx, p.wy + oy * 0.4, 120, '#fff2c0', '#ff7a2e'); boom(p.wx - 24, p.wy - oy, 76, '#ffd36a', '#ff5a2e'); boom(p.wx + 26, p.wy, 60);
    for (var i = 0; i < 14; i++) addPart({ k: 'debris', x: p.wx, y: p.wy, vx: rand(-260, 260), vy: rand(-320, 60), life: rand(0.6, 1.1), max: 1.1, size: rand(3, 7), col: i % 3 ? '#8a94a8' : '#d8e2f4' });
    addShake(26); sfx('explosion'); sfx('gameover');
    addFloat(p.wx, p.wy - 48, '추락!', '#ff8a8a');
    gameOver();
  }

  function calcStars() {
    var p = G.player, r = p.hp / p.maxHp;
    return 1 + (r >= 0.5 ? 1 : 0) + (r >= 0.8 ? 1 : 0);
  }

  function saveBestOverall() {
    try {
      var cur = Arcade.storage.get(BEST_KEY, 0) || 0;
      if (G.score > cur) { Arcade.storage.set(BEST_KEY, G.score); G.best = G.score; return true; }
      G.best = cur;
    } catch (e) {}
    return false;
  }

  function stageClear() { if (G.clearPhase) finalizeStageClear(); }

  function gameOver() {
    var p = G.player;
    if (G.status === 'clearWait') return;
    boom(p.wx, p.wy, 110, '#fff2c0', '#ff5a2e'); boom(p.wx - 30, p.wy + 10, 70); addShake(24); G.flashA = 0.7; sfx('gameover');
    saveBestOverall();
    G.clearPhase = null;
    G.result = { kind: 'over', stage: G.stageN, stars: 0, score: G.score, time: G.time, kills: G.kills, newBest: false, next: G.stageN };
    G.status = 'clearWait'; G.clearT = 1.1; G.resultShown = false;
    syncHud(true);
  }

  /* ═══════════════════════════════════════════════════════════════
     메인 스텝
     ═══════════════════════════════════════════════════════════════ */
  function stepGame(dt) {
    G.t += dt;
    if (G.hitstop > 0) {
      /* 충돌 히트스톱: 짧게 멈칫 */
      G.hitstop -= dt;
      if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 30);
      if (G.hurtFlash > 0) G.hurtFlash = Math.max(0, G.hurtFlash - dt * 1.2);
      return;
    }
    if (G.status === 'playing') {
      G.time += dt;
      updatePlayer(dt);
      if (G.status !== 'playing') return;   /* 추락으로 즉시 게임오버된 경우 */
      updateCamera(dt);
      updateWaves(dt);
      updateEnemies(dt);
      updateBoss(dt);
      updateBullets(dt);
      updateMines(dt);
      updatePickups(dt);
      updateLock(dt);
      updateParts(dt);
      /* 동굴 진입 알림 */
      var pp = G.player;
      var cg = pp ? caveGeomAt(pp.wx) : null;
      var inCaveNow = !!(cg && cg.on && cg.d > 0.35);
      if (inCaveNow && !G.caveIn) {
        G.caveIn = true;
        var kd = cg.kind;
        showBanner(kd === 'down' ? '지하 동굴' : (kd === 'up' ? '상층 동굴' : '지하 터널'),
          (kd === 'down' ? '하강 구간' : (kd === 'up' ? '상승 구간' : '수평 구간')) + ' · 천장·바닥 바위 충돌 즉사!', 1.4, 'warn');
      } else if (!inCaveNow && G.caveIn) G.caveIn = false;
      if (G.bossWarn > 0) G.bossWarn -= dt;
      if (G.banner) { G.banner.t += dt; if (G.banner.t >= G.banner.dur) G.banner = null; }
    } else if (G.status === 'clearWait') {
      if (G.clearPhase) {
        updateClearPhase(dt);
        updatePickups(dt);
        updateParts(dt);
        if (G.clearPhase && G.clearPhase.done) finalizeStageClear();
      } else {
        G.clearT -= dt;
        updateParts(dt);
        updateBullets(dt);
        updatePickups(dt);
        if (G.clearT <= 0 && !G.resultShown) { G.resultShown = true; showResult(); }
      }
      if (G.banner) { G.banner.t += dt; if (G.banner.t >= G.banner.dur) G.banner = null; }
    } else if (G.status === 'over' || G.status === 'clear') {
      updateParts(dt);
    }
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 46);
    if (G.hurtFlash > 0) G.hurtFlash = Math.max(0, G.hurtFlash - dt * 2.2);
    if (G.flashA > 0) G.flashA = Math.max(0, G.flashA - dt * 2.2);
  }

  /* ═══════════════════════════════════════════════════════════════
     렌더링
     ═══════════════════════════════════════════════════════════════ */
  var ctx = null, canvas = null, els = {};
  var MENU = { heliX: 960, heliY: 300, heliS: 2.35 };
  var hudT = 0, lastHud = {};

  function drawScene(ctx) {
    var H = VIEW.H, k = VIEW.k, t = G.t, cx = G.camX, tiles = G.tiles;
    drawSky(ctx, cx, t);
    if (tiles) {
      drawTileLayer(ctx, tiles.far, cx * 0.15, H * 0.80 - FT * k, FT * k);
      drawTileLayer(ctx, tiles.mid, cx * 0.30, H * 0.90 - MT * k, MT * k);
      drawTileLayer(ctx, tiles.near, cx * 0.55, H * 1.0 - NT * k, NT * k);
    }
    drawGroundLayer(ctx, cx, t);
    drawCaveLayer(ctx, cx, t);
    drawCaveDanger(ctx, cx, t);
    renderEntities(ctx);
    drawWeather(ctx, t);
  }

  function healthBar(ctx, x, y, w, ratio, col) {
    ctx.fillStyle = 'rgba(6,10,22,0.72)'; rr(ctx, x - 1, y - 1, w + 2, 7, 3.5); ctx.fill();
    ctx.fillStyle = col; rr(ctx, x, y, w * clamp(ratio, 0, 1), 5, 2.5); ctx.fill();
  }

  function renderEntities(ctx) {
    var cx = G.camX, t = G.t, k = VIEW.k, i;
    var p = G.player;
    /* 보스 뒤쪽 레이저 텔레그래프 */
    var b = G.boss;
    if (b && b.laser) drawLaser(ctx, b, cx, t);
    /* 아이템 */
    for (i = 0; i < G.pickups.length; i++) {
      var pk = G.pickups[i];
      drawPickup(ctx, { x: pk.x - cx, y: pk.y, type: pk.type, seed: pk.seed }, t);
    }
    /* 적 기뢰 */
    for (i = 0; i < G.mines.length; i++) {
      var mn = G.mines[i], mx = mn.x - cx, my = mn.y;
      if (mx < -40 || mx > W + 40) continue;
      var bl = 0.5 + 0.5 * Math.sin(t * 9 + i);
      glow(ctx, mx, my, 22, mn.col || '#ff6a3a', 0.6 * bl);
      ctx.fillStyle = '#1c2028'; ctx.beginPath(); ctx.arc(mx, my, 11, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#ff8a4a'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(mx, my, 11, 0, TAU); ctx.stroke();
      for (var sp = 0; sp < 6; sp++) { var sa = sp * TAU / 6 + mn.t; ctx.strokeStyle = '#59606e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(mx + Math.cos(sa) * 9, my + Math.sin(sa) * 9); ctx.lineTo(mx + Math.cos(sa) * 16, my + Math.sin(sa) * 16); ctx.stroke(); }
      ctx.fillStyle = bl > 0.5 ? '#ffd0a0' : '#ff4a2a'; ctx.beginPath(); ctx.arc(mx, my, 3.4, 0, TAU); ctx.fill();
    }
    /* 적 */
    for (i = 0; i < G.enemies.length; i++) {
      var e = G.enemies[i];
      var sx = e.wx - cx;
      if (sx < -170 || sx > W + 170) continue;
      var edef = ENEMY_DEFS[e.type] || {};
      var egy = floorYAt(e.wx);
      if (!e.air) {
        drawGroundUnit(ctx, e.type, sx, egy, 1, e.aim, e.t, e.flash > 0 ? e.flash : 0, false, e.facing || 1);
      } else if (e.type === 'drone') {
        drawDroneArt(ctx, { x: sx, y: e.cy, s: 1.0, rotor: e.rotor || 0, facing: -1, flash: e.flash > 0 ? e.flash : 0 });
      } else if (e.type === 'hoverbot') {
        ctx.save(); ctx.globalAlpha = 0.16; ctx.fillStyle = '#000';
        ctx.beginPath(); ctx.ellipse(sx, egy - 6, 34, 6, 0, 0, TAU); ctx.fill(); ctx.restore();
        drawHoverBotArt(ctx, { x: sx, y: e.cy, s: 1.0, rotor: e.rotor || 0, facing: e.facing || -1, flash: e.flash > 0 ? e.flash : 0, gunGlow: e.gunGlow > 0 ? e.gunGlow : 0, t: e.t, seed1: e.seed1 || 0 });
      } else {
        /* 적 건쉽 그림자 */
        ctx.save(); ctx.globalAlpha = 0.18; ctx.fillStyle = '#000';
        ctx.beginPath(); ctx.ellipse(sx, egy - 6, 46, 8, 0, 0, TAU); ctx.fill(); ctx.restore();
        drawEnemyHeliArt(ctx, { x: sx, y: e.cy, s: 0.6, rotor: e.rotor || 0, tilt: e.tilt || 0, flash: e.flash > 0 ? e.flash : 0, gunGlow: e.gunGlow > 0 ? e.gunGlow : 0 });
      }
      var barY = e.cy - (e.air ? 58 : (e.type === 'walker' ? 132 : (e.type === 'mech' ? 122 : 72))) * (e.type === 'drone' ? 0.5 : 1);
      if (e.hp < e.maxHp || edef.robot) {
        if (edef.robot) {
          /* 로봇은 항상 또렷한 HP 바 */
          ctx.fillStyle = 'rgba(8,12,24,0.75)'; rr(ctx, sx - 33, barY - 2, 66, 9, 4.5); ctx.fill();
          healthBar(ctx, sx - 31, barY, 62, e.hp / e.maxHp, e.type === 'walker' ? '#ffb03a' : '#ff6a5a');
        } else healthBar(ctx, sx - 26, barY, 52, e.hp / e.maxHp, '#ff6a5a');
      }
    }
    /* 보스 */
    if (b) {
      ctx.save(); ctx.translate(-cx, 0);
      drawBossArt(ctx, b, b.t);
      ctx.restore();
      /* 실드 링 */
      if (b.shieldMax > 0 && b.shield > 0 && b.state !== 'dying') {
        var sr = b.shield / b.shieldMax, bx = b.x - cx;
        ctx.save();
        ctx.strokeStyle = 'rgba(120,230,255,' + (0.35 + 0.3 * sr + 0.15 * Math.sin(t * 6)) + ')'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.ellipse(bx, b.y, b.hitRx + 22, b.hitRy + 22, 0, 0, TAU); ctx.stroke();
        ctx.strokeStyle = 'rgba(200,250,255,0.85)'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.ellipse(bx, b.y, b.hitRx + 22, b.hitRy + 22, 0, -Math.PI / 2, -Math.PI / 2 + TAU * sr); ctx.stroke();
        ctx.restore();
      }
      /* EMP 링 */
      if (b.emp) {
        var em = b.emp, ex = b.x - cx;
        ctx.save(); ctx.globalAlpha = Math.max(0, 1 - em.t / 1.35);
        ctx.strokeStyle = '#7fe0ff'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(ex, b.y, Math.max(1, em.r), 0, TAU); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(ex, b.y, Math.max(1, em.r), 0, TAU); ctx.stroke();
        ctx.restore();
      }
      /* 레이저 파이어 빔 */
      if (b.laser && b.laser.phase === 'fire') drawLaserBeam(ctx, b, cx);
    }
    /* 플레이어 */
    if (p && (G.status === 'playing' || G.status === 'clearWait' || G.status === 'clear' || G.status === 'over')) {
      var px = p.wx - cx;
      if (G.status !== 'over') {
        var blink = (p.invulnT > 0 && G.status === 'playing') ? (0.55 + 0.45 * Math.sin(t * 36)) : 1;
        var pfx = p.faceX == null ? 1 : p.faceX;
        if (p.dashT > 0) {
          glow(ctx, px - p.facing * 34, p.wy, 96, '#ffb060', 0.5);
          /* 플레어 대시 잔상 */
          for (var gh = 1; gh <= 2; gh++) {
            ctx.save(); ctx.globalAlpha = 0.16 / gh;
            drawPlayerHeli(ctx, { x: px - p.facing * gh * 28, y: p.wy, s: 0.72, tilt: p.tilt, rotor: p.rotor, pal: PAL_PLAYER, facing: pfx, flash: 0, gunGlow: 0, boost: 0.6 });
            ctx.restore();
          }
        }
        ctx.save(); ctx.globalAlpha = blink;
        drawPlayerHeli(ctx, { x: px, y: p.wy, s: 0.72, tilt: p.tilt, rotor: p.rotor, pal: PAL_PLAYER, facing: pfx, flash: p.hitT > 0 ? p.hitT * 0.9 : 0, gunGlow: p.muzzle, boost: p.boost });
        ctx.restore();
        /* 에너지 실드 링 */
        if (p.shieldT > 0) {
          var sa = 0.55 + 0.3 * Math.sin(t * 9);
          ctx.save();
          glow(ctx, px, p.wy, 74, 'rgba(90,232,255,1)', 0.16 + 0.08 * Math.sin(t * 7));
          ctx.strokeStyle = 'rgba(90,232,255,' + sa + ')'; ctx.lineWidth = 3.5;
          ctx.beginPath(); ctx.ellipse(px, p.wy, 52, 40, 0, 0, TAU); ctx.stroke();
          ctx.strokeStyle = 'rgba(220,250,255,0.7)'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.ellipse(px, p.wy, 58, 46, 0, t * 2, t * 2 + 2.2); ctx.stroke();
          ctx.restore();
        }
        /* 저고도 지면 그림자 */
        ctx.save(); ctx.globalAlpha = 0.16; ctx.fillStyle = '#000';
        ctx.beginPath(); ctx.ellipse(px, floorYAt(p.wx) - 4, 62, 9, 0, 0, TAU); ctx.fill(); ctx.restore();
        /* 플레어 잔광 + 미끼 섬광 구체 */
        if (G.flareCloud) { var fl = G.flareCloud; glow(ctx, fl.x - cx, fl.y, 90, '#ffd27a', 0.5 * (fl.t / 2.2)); }
        for (i = 0; i < G.decoys.length; i++) {
          var dcy = G.decoys[i], dcx = dcy.x - cx;
          if (dcx < -60 || dcx > W + 60) continue;
          var dalpha = clamp(dcy.life / 0.5, 0, 1);
          glow(ctx, dcx, dcy.y, 44 + 8 * Math.sin(t * 30 + dcy.seed), '#ffcf5a', 0.95 * dalpha);
          glow(ctx, dcx, dcy.y, 20, '#fffbe8', dalpha);
          ctx.save(); ctx.globalAlpha = dalpha;
          ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(dcx, dcy.y, dcy.r, 0, TAU); ctx.fill();
          ctx.strokeStyle = 'rgba(255,196,84,0.95)'; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(dcx, dcy.y, dcy.r + 4 + 2 * Math.sin(t * 20 + dcy.seed), 0, TAU); ctx.stroke();
          ctx.restore();
        }
        /* 플레어 화면 섬광 */
        if (G.flareFlash > 0) { ctx.save(); ctx.fillStyle = 'rgba(255,232,170,' + (0.20 * G.flareFlash) + ')'; ctx.fillRect(0, 0, W, VIEW.H); ctx.restore(); }
      }
    }
    /* 플레이어 탄 */
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < G.bullets.length; i++) {
      var pb = G.bullets[i], bx2 = pb.x - cx;
      if (pb.kind === 'plasma') {
        glow(ctx, bx2, pb.y, 26, '#d09aff', 0.85); glow(ctx, bx2, pb.y, 14, '#ffffff', 0.9);
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(bx2, pb.y, 5.5, 0, TAU); ctx.fill();
      } else {
        var len = 26, ang = Math.atan2(pb.vy, pb.vx);
        ctx.strokeStyle = pb.kind === 'triple' ? '#9af0ff' : '#ffe27a'; ctx.lineWidth = 5.5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(bx2, pb.y); ctx.lineTo(bx2 - Math.cos(ang) * len, pb.y - Math.sin(ang) * len); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(bx2, pb.y); ctx.lineTo(bx2 - Math.cos(ang) * len * 0.6, pb.y - Math.sin(ang) * len * 0.6); ctx.stroke();
      }
    }
    /* 적 탄 */
    for (i = 0; i < G.ebullets.length; i++) {
      var eb = G.ebullets[i], ex2 = eb.x - cx, ey2 = eb.y;
      if (ex2 < -60 || ex2 > W + 60) continue;
      if (eb.kind === 'homing') {
        var ha = Math.atan2(eb.vy, eb.vx);
        glow(ctx, ex2, ey2, 20, '#ff6a4a', 0.7);
        ctx.save(); ctx.translate(ex2, ey2); ctx.rotate(ha);
        ctx.fillStyle = '#ffe8d0'; rr(ctx, -11, -4, 20, 8, 4); ctx.fill();
        ctx.fillStyle = '#ff5a3a'; ctx.beginPath(); ctx.moveTo(9, -4); ctx.lineTo(16, 0); ctx.lineTo(9, 4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffb04a'; ctx.beginPath(); ctx.moveTo(-11, -4); ctx.lineTo(-16, -7); ctx.lineTo(-16, 7); ctx.lineTo(-11, 4); ctx.closePath(); ctx.fill();
        ctx.restore();
      } else if (eb.kind === 'bomb') {
        glow(ctx, ex2, ey2, 20, '#ff8a3a', 0.6);
        ctx.fillStyle = '#2a2e3a'; ell(ctx, ex2, ey2, 9, 12); ctx.fill();
        ctx.fillStyle = '#ffb04a'; ctx.beginPath(); ctx.arc(ex2, ey2 - 12, 3.4, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ex2, ey2 - 12); ctx.lineTo(ex2 - 4, ey2 - 20); ctx.stroke();
      } else if (eb.kind === 'ebolt') {
        var ang3 = Math.atan2(eb.vy, eb.vx);
        glow(ctx, ex2, ey2, eb.r * 3.2, '#c08aff', 0.8);
        ctx.save(); ctx.translate(ex2, ey2); ctx.rotate(ang3);
        ctx.fillStyle = '#f6ecff'; ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(0, -6.5); ctx.lineTo(-11, 0); ctx.lineTo(0, 6.5); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#b47aff'; ctx.lineWidth = 2; ctx.stroke();
        ctx.restore();
      } else {
        var r2 = eb.r;
        glow(ctx, ex2, ey2, r2 * 2.8, eb.col || '#ff9a4a', 0.75);
        ctx.fillStyle = '#fff6e0'; ctx.beginPath(); ctx.arc(ex2, ey2, r2 * 0.62, 0, TAU); ctx.fill();
        ctx.fillStyle = eb.col || '#ffb04a'; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.arc(ex2, ey2, r2, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(ex2, ey2, r2 * 0.4, 0, TAU); ctx.fill();
      }
    }
    ctx.restore();
    /* 플레이어 미사일 */
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < G.missiles.length; i++) {
      var ms = G.missiles[i], mx2 = ms.x - cx, angm = Math.atan2(ms.vy, ms.vx);
      glow(ctx, mx2, ms.y, 22, '#ffd27a', 0.85);
      ctx.save(); ctx.translate(mx2, ms.y); ctx.rotate(angm);
      ctx.fillStyle = '#f2f6ff'; rr(ctx, -14, -4, 24, 8, 4); ctx.fill();
      ctx.fillStyle = '#ff7a2e'; ctx.beginPath(); ctx.moveTo(10, -4); ctx.lineTo(18, 0); ctx.lineTo(10, 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffb02e'; ctx.beginPath(); ctx.moveTo(-14, -4); ctx.lineTo(-20, -8); ctx.lineTo(-20, 8); ctx.lineTo(-14, 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,240,180,0.95)'; ctx.beginPath(); ctx.moveTo(-16, -2.5); ctx.lineTo(-30, 0); ctx.lineTo(-16, 2.5); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    /* 파티클 */
    for (i = 0; i < G.parts.length; i++) {
      var pt = G.parts[i], a = clamp(pt.life / pt.max, 0, 1);
      if (pt.k === 'smoke') { ctx.globalAlpha = a * 0.55; ctx.fillStyle = pt.col; ctx.beginPath(); ctx.arc(pt.x - cx, pt.y, pt.size * (1.4 - a * 0.4), 0, TAU); ctx.fill(); }
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < G.parts.length; i++) {
      var pf = G.parts[i];
      if (pf.k === 'fire') { ctx.globalAlpha = a2(pf); glow(ctx, pf.x - cx, pf.y, pf.size * 2.4, pf.col, clamp(pf.life / pf.max, 0, 1) * 0.9); }
      else if (pf.k === 'spark') { ctx.globalAlpha = clamp(pf.life / pf.max, 0, 1); ctx.strokeStyle = pf.col; ctx.lineWidth = pf.size; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(pf.x - cx, pf.y); ctx.lineTo(pf.x - cx - pf.vx * 0.03, pf.y - pf.vy * 0.03); ctx.stroke(); }
      else if (pf.k === 'ring') { var u = 1 - pf.life / pf.max; ctx.globalAlpha = (1 - u) * 0.9; ctx.strokeStyle = pf.col; ctx.lineWidth = 5 * (1 - u) + 1.5; ctx.beginPath(); ctx.arc(pf.x - cx, pf.y, pf.size * (0.25 + u * 0.95), 0, TAU); ctx.stroke(); }
    }
    ctx.restore();
    ctx.save();
    for (i = 0; i < G.parts.length; i++) {
      var pd = G.parts[i]; if (pd.k !== 'shell' && pd.k !== 'debris') continue;
      ctx.globalAlpha = clamp(pd.life / pd.max, 0, 1); ctx.fillStyle = pd.col;
      ctx.save(); ctx.translate(pd.x - cx, pd.y); ctx.rotate(pd.x * 0.05 + pd.life * 8); ctx.fillRect(-pd.size, -pd.size * 0.4, pd.size * 2, pd.size * 0.8); ctx.restore();
    }
    ctx.restore();
    /* 점수 플로팅 */
    for (i = 0; i < G.floats.length; i++) {
      var flt = G.floats[i], fa = 1 - flt.t / flt.dur;
      ctx.save(); ctx.globalAlpha = clamp(fa * 1.4, 0, 1); ctx.font = '900 22px Arial, sans-serif'; ctx.textAlign = 'center';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(10,16,34,0.85)'; ctx.strokeText(flt.text, flt.x - cx, flt.y);
      ctx.fillStyle = flt.col; ctx.fillText(flt.text, flt.x - cx, flt.y); ctx.restore();
    }
    /* 충격파 링 (플레어·실드) */
    if (G.rings.length) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (i = 0; i < G.rings.length; i++) {
        var rg = G.rings[i], ru = clamp(rg.t / rg.dur, 0, 1), rr3 = rg.r0 + (rg.r1 - rg.r0) * (1 - Math.pow(1 - ru, 2.2));
        ctx.globalAlpha = (1 - ru) * 0.9;
        ctx.strokeStyle = rg.col || '#fff2c0'; ctx.lineWidth = (rg.w || 6) * (1 - ru) + 1.5;
        ctx.beginPath(); ctx.arc(rg.x - cx, rg.y, Math.max(1, rr3), 0, TAU); ctx.stroke();
      }
      ctx.restore();
    }
    drawBoundaryFX(ctx);
  }
  function a2(pf) { return clamp(pf.life / pf.max, 0, 1); }

  /* 경기장 경계(좌우 월드 한계 · 하늘 천장) 근접 경고 물결 */
  function edgeShimmer(ctx, H, side, a, label) {
    if (G.bossActive || G.bossDefeated) a *= 0.4;
    var w = 26 + 14 * a;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var g = ctx.createLinearGradient(side === 'left' ? 0 : W, 0, side === 'left' ? w : W - w, 0);
    g.addColorStop(0, 'rgba(255,170,80,' + (0.55 * a) + ')'); g.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = g; ctx.fillRect(side === 'left' ? 0 : W - w, 0, w, H);
    ctx.strokeStyle = 'rgba(255,220,150,' + (0.9 * a) + ')'; ctx.lineWidth = 4; ctx.setLineDash([16, 12]); ctx.lineDashOffset = (side === 'left' ? 1 : -1) * G.t * 80;
    ctx.beginPath(); ctx.moveTo(side === 'left' ? 2 : W - 2, 0); ctx.lineTo(side === 'left' ? 2 : W - 2, H); ctx.stroke(); ctx.setLineDash([]);
    var dir = side === 'left' ? -1 : 1;
    for (var i = 0; i < 3; i++) {
      var yy = H * 0.5 + (i - 1) * 46;
      var xx = side === 'left' ? 30 + 10 * Math.sin(G.t * 8 + i) : W - 30 - 10 * Math.sin(G.t * 8 + i);
      ctx.strokeStyle = 'rgba(255,236,170,' + a + ')'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(xx + dir * 8, yy - 12); ctx.lineTo(xx - dir * 4, yy); ctx.lineTo(xx + dir * 8, yy + 12); ctx.stroke();
    }
    ctx.restore();
    ctx.save(); ctx.font = '900 13px Arial, sans-serif'; ctx.textAlign = side === 'left' ? 'left' : 'right'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,236,180,' + Math.min(1, a + 0.25) + ')'; ctx.fillText(label, side === 'left' ? 14 : W - 14, 70);
    ctx.restore();
  }
  function drawBoundaryFX(ctx) {
    var p = G.player; if (!p || G.status !== 'playing') return;
    var H = VIEW.H, k = VIEW.k, t = G.t;
    var pulse = 0.5 + 0.5 * Math.sin(t * 10);
    var leftD = p.wx - MIN_WX, rightD = maxWx() - p.wx;
    if (leftD < 150) edgeShimmer(ctx, H, 'left', clamp(1 - leftD / 150, 0, 1) * (0.55 + 0.45 * pulse), '좌측 한계');
    if (rightD < 150) edgeShimmer(ctx, H, 'right', clamp(1 - rightD / 150, 0, 1) * (0.55 + 0.45 * pulse), '우측 한계');
    var cg = caveGeomAt(p.wx);
    if (!(cg.on && cg.d > 0.35)) {
      var topLim = H * CAVE_OPEN_TOP + 26 * k + 15;
      var topD = p.wy - topLim;
      if (topD < 46) {
        var aT = clamp(1 - topD / 46, 0, 1) * (0.5 + 0.5 * pulse);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        var tg = ctx.createLinearGradient(0, topLim - 22, 0, topLim + 30);
        tg.addColorStop(0, 'rgba(255,220,120,' + (0.38 * aT) + ')'); tg.addColorStop(1, 'rgba(255,220,120,0)');
        ctx.fillStyle = tg; ctx.fillRect(0, topLim - 22, W, 52);
        ctx.strokeStyle = 'rgba(255,236,170,' + (0.85 * aT) + ')'; ctx.lineWidth = 3; ctx.setLineDash([18, 12]); ctx.lineDashOffset = -t * 90;
        ctx.beginPath(); ctx.moveTo(0, topLim); ctx.lineTo(W, topLim); ctx.stroke(); ctx.setLineDash([]);
        ctx.restore();
      }
    }
  }

  function drawLaser(ctx, b, cx, t) {
    var ls = b.laser, H = VIEW.H, k = VIEW.k, bx = b.x - cx;
    if (ls.phase === 'tele') {
      var a = 0.35 + 0.35 * Math.abs(Math.sin(t * 26));
      ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = '#ff4a4a'; ctx.lineWidth = 3; ctx.setLineDash([18, 14]);
      ctx.beginPath(); ctx.moveTo(bx - b.hitRx * 0.5, ls.y); ctx.lineTo(-10, ls.y); ctx.stroke();
      ctx.setLineDash([]); ctx.restore();
    }
  }
  function drawLaserBeam(ctx, b, cx) {
    var ls = b.laser, k = VIEW.k, bx = b.x - cx, y0 = ls.y, hh = 24 * k * (0.9 + 0.1 * Math.sin(G.t * 40));
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var g1 = ctx.createLinearGradient(0, y0 - hh, 0, y0 + hh);
    g1.addColorStop(0, 'rgba(255,80,60,0)'); g1.addColorStop(0.3, 'rgba(255,90,60,0.75)'); g1.addColorStop(0.5, 'rgba(255,246,220,1)'); g1.addColorStop(0.7, 'rgba(255,90,60,0.75)'); g1.addColorStop(1, 'rgba(255,80,60,0)');
    ctx.fillStyle = g1; ctx.fillRect(0, y0 - hh, bx - b.hitRx * 0.4, hh * 2);
    ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.9; ctx.fillRect(0, y0 - 5 * k, bx - b.hitRx * 0.4, 10 * k);
    glow(ctx, bx - b.hitRx * 0.45, y0, 54, '#ffb060', 0.9);
    ctx.restore();
  }

  /* ── 인게임 HUD (캔버스) ── */
  /* HUD 배율: 모바일은 470-공간, 데스크톱은 캔버스 높이 비례(최소 0.8 CSS px/단위) */
  function hudScale() {
    var cwCss = (canvas && canvas.clientWidth) ? canvas.clientWidth : 1000;
    var chCss = (canvas && canvas.clientHeight) ? canvas.clientHeight : 562;
    return cwCss < 600 ? clamp(W / 470, 1.6, 3.0) : Math.max(chCss / 720, 0.80) * W / cwCss;
  }
  /* 상단 HUD 슬림 스트립의 아래쪽 끝 (논리 px) — 동굴 표지판·천장 판정이 HUD 아래에 오도록 */
  function hudBottomY() {
    var cwCss = (canvas && canvas.clientWidth) ? canvas.clientWidth : 1000;
    return hudScale() * (cwCss < 600 ? 41 : 48);
  }
  function drawHud(ctx) {
    var H = VIEW.H, k = VIEW.k, t = G.t, p = G.player;
    if (!p) return;
    var cwCss = (canvas && canvas.clientWidth) ? canvas.clientWidth : 1000;
    var chCss = (canvas && canvas.clientHeight) ? canvas.clientHeight : 562;
    var compact = cwCss < 600;
    var hs = hudScale();
    var HW = W / hs, HH = H / hs;

    /* ── 월드 좌표 기반 표시 (락온 · 레티클) ── */
    ctx.save();
    ctx.textBaseline = 'middle';
    var lk = G.lock, b = G.boss;
    if (lk.target && (lk.target === b ? !!G.boss : lk.target.alive)) {
      var tg = lk.target;
      var tx = (tg === b ? tg.x : tg.wx) - G.camX, ty = tg === b ? tg.y : tg.cy;
      var rr0 = ((tg === b ? Math.min(tg.hitRx, 120) : Math.max(tg.r, 24)) + 16) * (compact ? 1.25 : 1);
      var ready = lk.t >= 0.45;
      var lc = ready ? '#ff4a3a' : '#ffe27a';
      ctx.save(); ctx.translate(tx, ty); ctx.rotate(Math.PI / 4);
      var sz = rr0 * 0.72;
      ctx.strokeStyle = lc; ctx.lineWidth = compact ? 3 : 4; ctx.shadowColor = lc; ctx.shadowBlur = 10;
      ctx.strokeRect(-sz, -sz, sz * 2, sz * 2);
      if (!ready) {
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
        var a3 = lk.t / 0.45 * TAU;
        ctx.beginPath(); ctx.moveTo(-sz, -sz); ctx.arc(-sz, -sz, sz * 2, 0, a3); ctx.closePath(); ctx.stroke();
      }
      ctx.restore();
      var fnt = compact ? 20 : 14;
      ctx.font = '900 ' + fnt + 'px Arial, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = lc;
      var distM = Math.round(Math.hypot((tg === b ? tg.x : tg.wx) - p.wx, ty - p.wy) / 6);
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(8,12,24,0.8)';
      var ltxt = (ready ? 'LOCK ' : '... ') + distM + 'm';
      ctx.strokeText(ltxt, tx, ty + rr0 + (compact ? 20 : 16));
      ctx.fillText(ltxt, tx, ty + rr0 + (compact ? 20 : 16));
    }
    if (G.status === 'playing') {
      var rx = p.wx - G.camX + (p.facing || 1) * 190, ry = p.wy + 15;
      ctx.save(); ctx.globalAlpha = 0.55; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(rx, ry, 9, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(rx - 15, ry); ctx.lineTo(rx - 5, ry); ctx.moveTo(rx + 5, ry); ctx.lineTo(rx + 15, ry); ctx.moveTo(rx, ry - 15); ctx.lineTo(rx, ry - 5); ctx.moveTo(rx, ry + 5); ctx.lineTo(rx, ry + 15); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    /* ── HUD: 상단 슬림 스트립 + 하단 중앙 보스바 ── */
    ctx.save();
    ctx.scale(hs, hs);
    ctx.textBaseline = 'middle';
    var hpR = p.hp / p.maxHp;
    var narrow = HW < 1000;
    if (narrow) {
      /* 한 줄 스트립 (모바일 · 좁은 캔버스) */
      var sy0 = 7, sh0 = 34, sx0 = 8, sw0 = HW - 16, cy0 = sy0 + sh0 / 2;
      ctx.fillStyle = 'rgba(6,12,30,0.62)'; rr(ctx, sx0, sy0, sw0, sh0, 11); ctx.fill();
      ctx.strokeStyle = 'rgba(150,200,255,0.4)'; ctx.lineWidth = 1.5; rr(ctx, sx0, sy0, sw0, sh0, 11); ctx.stroke();
      var bx0 = sx0 + 8, bw0 = Math.max(70, Math.min(150, sw0 * 0.22));
      ctx.fillStyle = 'rgba(255,255,255,0.16)'; rr(ctx, bx0, cy0 - 5, bw0, 10, 5); ctx.fill();
      var hc0 = hpR > 0.5 ? '#4be07a' : (hpR > 0.25 ? '#ffc83d' : '#ff5a5a');
      ctx.fillStyle = hc0; rr(ctx, bx0, cy0 - 5, Math.max(2, bw0 * hpR), 10, 5); ctx.fill();
      var tx = bx0 + bw0 + 6;
      ctx.textAlign = 'left'; ctx.font = '900 11px Arial, sans-serif'; ctx.fillStyle = '#ffffff';
      ctx.fillText(Math.ceil(p.hp) + '/' + p.maxHp, tx, cy0);
      tx += (compact ? 46 : 52);
      ctx.fillStyle = WEAPON_COLS[p.weapon]; ctx.font = '900 12px Arial, sans-serif';
      ctx.fillText('▸' + WEAPON_NAMES[p.weapon], tx, cy0);
      tx += (compact ? 44 : 66);
      if (!compact) { for (var w0 = 0; w0 < 3; w0++) { ctx.fillStyle = w0 <= p.weapon ? WEAPON_COLS[p.weapon] : 'rgba(255,255,255,0.2)'; ctx.beginPath(); ctx.arc(tx + w0 * 10, cy0, 3.4, 0, TAU); ctx.fill(); } tx += 32; }
      ctx.fillStyle = '#ffd34d'; ctx.font = '900 11px Arial, sans-serif'; ctx.fillText('✦', tx, cy0);
      ctx.fillStyle = '#ffffff'; ctx.fillText('×' + p.missiles, tx + 12, cy0);
      ctx.textAlign = 'right'; ctx.font = '900 12px Arial, sans-serif'; ctx.fillStyle = '#cfe2ff';
      var sc0 = '점수 ' + fmtNum(G.score);
      ctx.fillText(sc0, sx0 + sw0 - 10, cy0);
      var scW = ctx.measureText(sc0).width;
      ctx.fillStyle = '#ffe27a'; ctx.fillText('STAGE ' + G.stageN + '/15', sx0 + sw0 - 10 - scW - 12, cy0);
      if (!compact && HW > 1400) {
        var stW0 = ctx.measureText('STAGE ' + G.stageN + '/15').width;
        var pr0 = clamp(G.camX / Math.max(1, camMaxX()), 0, 1);
        var px0 = sx0 + sw0 - 10 - scW - 12 - stW0 - 14 - 110;
        ctx.fillStyle = 'rgba(255,255,255,0.16)'; rr(ctx, px0, cy0 - 3, 110, 6, 3); ctx.fill();
        ctx.fillStyle = '#7fe8ff'; rr(ctx, px0, cy0 - 3, 110 * pr0, 6, 3); ctx.fill();
      }
    } else {
      /* 데스크톱: 좌·우 분리 슬림 스트립 */
      var sy = 8, sh = 40, cy = sy + sh / 2;
      var lx = 12, lw = 518;
      ctx.fillStyle = 'rgba(6,12,30,0.56)'; rr(ctx, lx, sy, lw, sh, 12); ctx.fill();
      ctx.strokeStyle = 'rgba(150,200,255,0.4)'; ctx.lineWidth = 1.5; rr(ctx, lx, sy, lw, sh, 12); ctx.stroke();
      ctx.textAlign = 'left'; ctx.font = '900 14px Arial, sans-serif'; ctx.fillStyle = '#cfe2ff';
      ctx.fillText('HP', lx + 12, cy);
      var barX = lx + 38, barW = 168, barY = cy - 7;
      ctx.fillStyle = 'rgba(255,255,255,0.16)'; rr(ctx, barX, barY, barW, 14, 7); ctx.fill();
      var hpCol = hpR > 0.5 ? '#4be07a' : (hpR > 0.25 ? '#ffc83d' : '#ff5a5a');
      var hg = ctx.createLinearGradient(barX, 0, barX + barW, 0); hg.addColorStop(0, hpCol); hg.addColorStop(1, hpR > 0.25 ? '#c8ff9a' : '#ff9a8a');
      ctx.fillStyle = hg; rr(ctx, barX, barY, Math.max(0, barW * hpR), 14, 7); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.font = '900 13px Arial, sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(Math.ceil(p.hp) + '/100', barX + barW + 7, cy);
      ctx.fillStyle = 'rgba(150,200,255,0.3)'; ctx.fillRect(lx + 272, sy + 9, 1.5, sh - 18);
      ctx.font = '900 14px Arial, sans-serif'; ctx.fillStyle = WEAPON_COLS[p.weapon];
      ctx.fillText('▸ ' + WEAPON_NAMES[p.weapon], lx + 282, cy);
      for (var w = 0; w < 3; w++) { ctx.fillStyle = w <= p.weapon ? WEAPON_COLS[p.weapon] : 'rgba(255,255,255,0.2)'; ctx.beginPath(); ctx.arc(lx + 356 + w * 11, cy, 3.8, 0, TAU); ctx.fill(); }
      ctx.fillStyle = G.empT > 0 ? '#7a3a3a' : '#ffd34d'; ctx.font = '900 13px Arial, sans-serif';
      ctx.fillText('✦', lx + 398, cy);
      ctx.fillStyle = '#ffffff'; ctx.fillText('×' + p.missiles, lx + 414, cy);
      var fr = p.flareCd > 0 ? 1 - p.flareCd / p.flareCdMax : 1;
      var flrPulse = G.uiPulse.flr > 0 ? Math.min(1, G.uiPulse.flr) : 0;
      if (flrPulse > 0) {
        ctx.save(); ctx.globalAlpha = 0.55 * flrPulse; ctx.fillStyle = p.flareCd > 0 ? '#ff4a6a' : '#ffe27a';
        rr(ctx, lx + 446, sy + 3, 64, sh - 6, 9); ctx.fill(); ctx.restore();
        ctx.save(); ctx.strokeStyle = '#fff2c0'; ctx.lineWidth = 1.5 + 1.5 * flrPulse; rr(ctx, lx + 446, sy + 3, 64, sh - 6, 9); ctx.stroke(); ctx.restore();
      }
      ctx.fillStyle = fr >= 1 ? '#ff9aac' : '#ffd0d8'; ctx.font = '900 11px Arial, sans-serif'; ctx.fillText('FLR', lx + 452, cy);
      ctx.fillStyle = 'rgba(255,255,255,0.16)'; rr(ctx, lx + 478, cy - 4.5, 24, 9, 4.5); ctx.fill();
      ctx.fillStyle = fr >= 1 ? '#ff7a8a' : '#ffd0d8'; rr(ctx, lx + 478, cy - 4.5, 24 * fr, 9, 4.5); ctx.fill();
      if (p.shieldT > 0) { ctx.fillStyle = '#8af0ff'; ctx.font = '900 11px Arial, sans-serif'; ctx.fillText('SHD ' + Math.ceil(p.shieldT), lx + 448, cy + 15); }
      /* 우측 스트립 */
      var rw = 430, rx = HW - 12 - rw;
      ctx.fillStyle = 'rgba(6,12,30,0.56)'; rr(ctx, rx, sy, rw, sh, 12); ctx.fill();
      ctx.strokeStyle = 'rgba(150,200,255,0.4)'; ctx.lineWidth = 1.5; rr(ctx, rx, sy, rw, sh, 12); ctx.stroke();
      ctx.textAlign = 'left'; ctx.font = '900 14px Arial, sans-serif'; ctx.fillStyle = '#ffe27a';
      ctx.fillText('STAGE ' + G.stageN + '/15', rx + 12, cy);
      var pr = clamp(G.camX / Math.max(1, camMaxX()), 0, 1);
      ctx.fillStyle = 'rgba(255,255,255,0.16)'; rr(ctx, rx + 106, cy - 3, 96, 6, 3); ctx.fill();
      ctx.fillStyle = '#7fe8ff'; rr(ctx, rx + 106, cy - 3, 96 * pr, 6, 3); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(rx + 106 + 96 * pr, cy, 4.5, 0, TAU); ctx.fill();
      ctx.font = '800 12.5px Arial, sans-serif'; ctx.fillStyle = '#ffd0a0';
      ctx.fillText(G.boss || G.bossDefeated ? 'BOSS' : ('목표 ' + G.remaining), rx + 212, cy);
      ctx.textAlign = 'right'; ctx.font = '900 13.5px Arial, sans-serif'; ctx.fillStyle = '#cfe2ff';
      ctx.fillText('점수 ' + fmtNum(G.score), rx + rw - 12, cy);
    }

    /* ── 하단 중앙: 얇은 보스 HP 바 (게임 영역 가림 없음) ── */
    if (b) {
      var bw = narrow ? HW - 24 : Math.min(760, HW - 40);
      var bh = narrow ? 21 : 24;
      var bx = (HW - bw) / 2, by = HH - 10 - bh - (b.shieldMax > 0 ? 7 : 0);
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(12,8,18,0.82)'; rr(ctx, bx, by, bw, bh, bh / 2); ctx.fill();
      var br = clamp(b.hp / b.maxHp, 0, 1);
      var bgr = ctx.createLinearGradient(bx, 0, bx + bw, 0); bgr.addColorStop(0, '#ff4a3a'); bgr.addColorStop(0.6, '#ff8a3a'); bgr.addColorStop(1, '#ffd04a');
      ctx.save(); rr(ctx, bx, by, bw, bh, bh / 2); ctx.clip();
      ctx.fillStyle = bgr; ctx.fillRect(bx, by, bw * br, bh);
      ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(bx, by + 2, bw * br, bh * 0.3);
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,170,120,0.8)'; ctx.lineWidth = 1.5; rr(ctx, bx, by, bw, bh, bh / 2); ctx.stroke();
      if (b.shieldMax > 0) {
        ctx.fillStyle = 'rgba(10,20,34,0.7)'; rr(ctx, bx + 8, by + bh + 2, bw - 16, 4, 2); ctx.fill();
        ctx.fillStyle = '#7fe8ff'; rr(ctx, bx + 8, by + bh + 2, (bw - 16) * clamp(b.shield / b.shieldMax, 0, 1), 4, 2); ctx.fill();
      }
      var bfs = narrow ? 12 : 14;
      ctx.font = '900 ' + bfs + 'px Arial, sans-serif'; ctx.textAlign = 'left';
      var btitle = '☠ ' + b.name + (b.phase >= 2 ? ' · PHASE 2' : '');
      ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(16,8,6,0.9)'; ctx.strokeText(btitle, bx + 13, by + bh / 2 + 0.5);
      ctx.fillStyle = '#fff6e6'; ctx.fillText(btitle, bx + 13, by + bh / 2 + 0.5);
      ctx.textAlign = 'right';
      var bhp = Math.ceil(b.hp) + ' / ' + b.maxHp;
      ctx.strokeText(bhp, bx + bw - 13, by + bh / 2 + 0.5);
      ctx.fillStyle = '#ffffff'; ctx.fillText(bhp, bx + bw - 13, by + bh / 2 + 0.5);
    }
    ctx.restore();

    /* ── 배너 · EMP 문구 (월드 좌표) ── */
    if (G.empT > 0) {
      ctx.textAlign = 'center'; ctx.font = '900 ' + (compact ? 26 : 18) + 'px Arial, sans-serif'; ctx.fillStyle = (Math.sin(t * 18) > 0) ? '#7fe8ff' : '#ff8a8a';
      ctx.fillText('⚡ EMP 간섭 ' + G.empT.toFixed(1) + 's — 미사일 락온 불가', W / 2, H * (compact ? 0.34 : 0.14));
    }
    if (G.banner) {
      var bn = G.banner, u = bn.t / bn.dur;
      var al = u < 0.12 ? u / 0.12 : (u > 0.82 ? (1 - u) / 0.18 : 1);
      var sc = (1 + (1 - Math.min(1, u / 0.12)) * 0.25) * (compact ? 0.72 : 1);
      ctx.save(); ctx.globalAlpha = clamp(al, 0, 1);
      ctx.translate(W / 2, H * 0.30); ctx.scale(sc, sc);
      var col = bn.kind === 'warn' ? '#ff6a6a' : bn.kind === 'clear' ? '#7dffb8' : bn.kind === 'boss' ? '#ffd34d' : '#ffffff';
      var fs = bn.kind === 'warn' ? 62 : 54;
      ctx.font = '900 ' + fs + 'px Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(8,10,24,0.85)';
      var blink2 = bn.kind === 'warn' ? (Math.sin(t * 16) > -0.2 ? 1 : 0.35) : 1;
      ctx.globalAlpha *= blink2;
      ctx.strokeText(bn.text, 0, 0); ctx.fillStyle = col; ctx.fillText(bn.text, 0, 0);
      if (bn.sub) {
        ctx.font = '900 22px Arial, sans-serif'; ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(8,10,24,0.85)';
        ctx.strokeText(bn.sub, 0, 48); ctx.fillStyle = '#eaf4ff'; ctx.fillText(bn.sub, 0, 48);
      }
      ctx.restore();
    }
  }

  function render() {
    if (!ctx) return;
    var H = VIEW.H, t = G.t;
    ctx.save();
    if (G.status === 'menu') {
      renderMenuBackdrop(ctx);
      ctx.restore();
      return;
    }
    var sh = G.shake;
    if (sh > 0.4) ctx.translate(rand(-sh, sh) * 0.55, rand(-sh, sh) * 0.55);
    drawScene(ctx);
    ctx.restore();
    /* 피격·폭발 플래시 (화면 전체) */
    if (G.hurtFlash > 0) { ctx.save(); ctx.fillStyle = 'rgba(255,40,60,' + (0.3 * G.hurtFlash) + ')'; ctx.fillRect(0, 0, W, H); ctx.restore(); }
    if (G.flashA > 0) { ctx.save(); ctx.fillStyle = 'rgba(255,250,235,' + (0.6 * G.flashA) + ')'; ctx.fillRect(0, 0, W, H); ctx.restore(); }
    /* 저체력 경고 비네트 */
    if (G.player && G.player.hp > 0 && G.player.hp / G.player.maxHp < 0.28 && G.status === 'playing') {
      ctx.save(); var va = 0.16 + 0.12 * Math.sin(t * 7);
      var vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.85);
      vg.addColorStop(0, 'rgba(255,0,30,0)'); vg.addColorStop(1, 'rgba(255,0,30,' + va + ')');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H); ctx.restore();
    }
    drawHud(ctx);
  }

  /* ── 타이틀 화면 배경 (선택한 스테이지 팔레트 + 유선형 헬기 대형) ── */
  function renderMenuBackdrop(ctx) {
    var st = stageDef(G.selectedStage || 1), pal = stagePal(st);
    if (G.stage !== st || G.pal !== pal || !G.tiles) {
      G.stage = st; G.pal = pal; rebuildTiles();
    }
    var H = VIEW.H, k = VIEW.k, t = G.t, scroll = t * 46;
    drawSky(ctx, scroll, t);
    if (G.tiles) {
      drawTileLayer(ctx, G.tiles.far, scroll * 0.15, H * 0.80 - FT * k, FT * k);
      drawTileLayer(ctx, G.tiles.mid, scroll * 0.30, H * 0.90 - MT * k, MT * k);
      drawTileLayer(ctx, G.tiles.near, scroll * 0.55, H * 1.0 - NT * k, NT * k);
    }
    drawGroundLayer(ctx, scroll, t);
    /* 뒤편 속도감 라인 */
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < 7; i++) {
      var lx = ((i * 233 + t * 180) % (W + 400)) - 200, ly = H * (0.16 + i * 0.085);
      ctx.globalAlpha = 0.1 + 0.05 * (i % 3); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + 150, ly); ctx.stroke();
    }
    ctx.restore();
    /* 대형 유선형 헬기 */
    var hx = MENU.heliX, hy = MENU.heliY + Math.sin(t * 1.5) * 7, hs = MENU.heliS;
    glow(ctx, hx, hy, 210 * hs / 2.4, 'rgba(140,210,255,0.4)', 0.75);
    /* 바닥 그림자 */
    ctx.save(); ctx.globalAlpha = 0.25; ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(hx, hy + 34 * hs * 0.5, 100 * hs * 0.52, 10 * hs * 0.5, 0, 0, TAU); ctx.fill(); ctx.restore();
    drawPlayerHeli(ctx, { x: hx, y: hy, s: hs, tilt: -0.035 + Math.sin(t * 0.9) * 0.025, rotor: t * 15, pal: PAL_PLAYER, facing: 1, boost: 0.35 + 0.15 * Math.sin(t * 3), gunGlow: 0 });
  }

  /* ═══════════════════════════════════════════════════════════════
     HTML 오버레이 (타이틀 · 결과) · HUD 필
     ═══════════════════════════════════════════════════════════════ */
  function syncHud(force) {
    if (!els.pStage) return;
    var st = G.stage || stageDef(G.stageN);
    var vals = {
      stage: G.stageN + '/15',
      score: fmtNum(G.score),
      best: fmtNum(Math.max(G.best || 0, G.score)),
      diff: DIFFS[G.diff].name,
      goal: G.boss ? 'BOSS' : (G.status === 'menu' ? BIOME_INFO[st.biome].name : '남은 목표 ' + G.remaining)
    };
    if (force || lastHud.stage !== vals.stage) els.pStage.textContent = vals.stage;
    if (force || lastHud.score !== vals.score) els.pScore.textContent = vals.score;
    if (force || lastHud.best !== vals.best) els.pBest.textContent = vals.best;
    if (force || lastHud.diff !== vals.diff) els.pDiff.textContent = vals.diff;
    if (force || lastHud.goal !== vals.goal) els.pGoal.textContent = vals.goal;
    lastHud = vals;
  }

  function renderMenu() {
    var pg = prog();
    /* 난이도 버튼 */
    var db = els.diffs.querySelectorAll('.ch-diff');
    for (var i = 0; i < db.length; i++) {
      var k = db[i].getAttribute('data-diff');
      db[i].classList.toggle('sel', k === G.diff);
    }
    els.diffdesc.textContent = DIFFS[G.diff].desc;
    /* 스테이지 타일 */
    var tilesHtml = '';
    var totalStars = 0;
    for (var n = 1; n <= 15; n++) {
      var st = STAGES[n - 1], locked = n > pg.unlocked, stars = pg.stars[n] || 0;
      totalStars += stars;
      var cls = 'ch-tile t-' + st.biome + (n === G.selectedStage ? ' sel' : '') + (locked ? ' locked' : '') + (stars > 0 ? ' cleared' : '');
      tilesHtml += '<button type="button" class="' + cls + '" data-stage="' + n + '" title="STAGE ' + n + ' · ' + st.title + (locked ? ' (잠김)' : '') + '">' +
        '<span class="n">' + n + '</span>' +
        (locked ? '<span class="bk">🔒</span>' : (stars > 0 ? '<span class="st">' + '★'.repeat(stars) + '☆'.repeat(3 - stars) + '</span>' : '<span class="st">' + BIOME_INFO[st.biome].icon + '</span>')) +
        '</button>';
    }
    els.grid.innerHTML = tilesHtml;
    els.proginfo.textContent = '해금 ' + pg.unlocked + '/15 · ⭐ ' + totalStars + '/45';
    /* 선택 스테이지 요약 */
    var sel = stageDef(G.selectedStage);
    var best = pg.best[G.selectedStage] || 0;
    els.optrow.innerHTML = '<span>🎯 <b>' + sel.title + '</b> · ' + sel.goal + '</span>' +
      '<span>☠ BOSS ' + BOSSES[sel.boss].name + '</span>' +
      '<span>🏆 최고 ' + fmtNum(best) + '점</span>';
    /* 시작 버튼 */
    var isCont = pg.unlocked > 1 && G.selectedStage === pg.unlocked && !(pg.stars[G.selectedStage] > 0);
    els.startbtn.textContent = (isCont ? '▶ 이어하기' : '▶ 출격') + ' (STAGE ' + G.selectedStage + ')';
    syncHud(true);
  }

  function showMenu() {
    G.status = 'menu';
    G.boss = null; G.bossActive = false; G.bossDefeated = false;
    var pg = prog();
    G.selectedStage = clamp(pg.unlocked, 1, 15);
    els.result.classList.remove('show');
    els.menu.classList.add('show');
    els.wrap.classList.add('ch-menu-mode');
    layout();
    renderMenu();
  }

  function hideOverlays() {
    els.menu.classList.remove('show');
    els.result.classList.remove('show');
    els.wrap.classList.remove('ch-menu-mode');
    layout();
  }

  function showResult() {
    G.status = G.result.kind === 'over' ? 'over' : 'clear';
    var r = G.result, pg = prog();
    var title = r.kind === 'all' ? 'ALL CLEAR!' : (r.kind === 'over' ? 'GAME OVER' : 'STAGE CLEAR');
    var titleCls = r.kind === 'all' ? ' all' : (r.kind === 'over' ? ' over' : '');
    var starsHtml = '';
    if (r.kind !== 'over') {
      for (var i = 1; i <= 3; i++) starsHtml += '<span class="' + (i <= r.stars ? '' : 'off') + '">★</span>';
    }
    var best = pg.best[r.stage] || 0;
    var btns = '';
    if (r.kind === 'clear') btns += '<button type="button" class="ch-rbtn-p" data-act="next">▶ 다음 작전 (STAGE ' + r.next + ')</button>';
    if (r.kind === 'all') btns += '<button type="button" class="ch-rbtn-p" data-act="retry">🔁 다시 도전</button>';
    if (r.kind !== 'all') btns += '<button type="button" class="ch-rbtn-s" data-act="retry">' + (r.kind === 'over' ? '🔁 다시 도전' : '🔄 다시 도전') + '</button>';
    btns += '<button type="button" class="ch-rbtn-s" data-act="menu">🗺 작전 선택</button>';
    var mm = Math.floor(r.time / 60), ss = Math.floor(r.time % 60);
    els.result.innerHTML =
      '<div class="ch-rescard">' +
        '<h3 class="ch-restitle' + titleCls + '">' + title + '</h3>' +
        (starsHtml ? '<div class="ch-resstars">' + starsHtml + '</div>' : '') +
        '<div class="ch-resstats">' +
          '<div class="ch-resstat"><small>점수</small><b>' + fmtNum(r.score) + '</b></div>' +
          '<div class="ch-resstat"><small>최고 기록</small><b class="' + (r.newBest ? 'newrec' : '') + '">' + fmtNum(best) + (r.newBest ? ' NEW' : '') + '</b></div>' +
          '<div class="ch-resstat"><small>시간</small><b>' + mm + ':' + pad2(ss) + '</b></div>' +
          '<div class="ch-resstat"><small>격추</small><b>' + r.kills + '</b></div>' +
        '</div>' +
        '<div class="ch-resbtns">' + btns + '</div>' +
      '</div>';
    els.result.classList.add('show');
    els.menu.classList.remove('show');
    els.wrap.classList.remove('ch-menu-mode');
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
    VIEW.H = clamp(Math.round(W * ch / cw), 380, 2200);
    VIEW.k = VIEW.H / 720;
    VIEW.aspect = cw / ch;
    ctx.setTransform(pw / W, 0, 0, ph / VIEW.H, 0, 0);
    ctx.imageSmoothingEnabled = true;
    /* 넓은 화면: 오른쪽 조작 안내 패널 */
    if (els.root) els.root.classList.toggle('ch-wide', window.innerWidth >= 1024);
    /* 타이틀 화면 헬기 배치 */
    if (cw / ch > 1.15) { MENU.heliX = W * 0.78; MENU.heliY = VIEW.H * 0.50; MENU.heliS = 2.18; }
    else {
      var cyPx = 92;
      if (els.heroSpace && els.heroSpace.offsetHeight > 10) {
        var wr = els.wrap.getBoundingClientRect(), sr = els.heroSpace.getBoundingClientRect();
        cyPx = clamp((sr.top - wr.top) + sr.height / 2, 40, ch * 0.6);
      }
      MENU.heliX = W * 0.5; MENU.heliY = VIEW.H * (cyPx / ch); MENU.heliS = Math.min(5.0, (0.86 * W) / 220);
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
          '<h1>🚁 캐년 호크</h1>' +
          '<p class="sub">CANYON HAWK · 스텔스 헬기 횡스크롤 슈팅 · 15개 협곡 · 15인 보스</p>' +
        '</div>' +
        '<div class="hud">' +
          '<div class="pill"><span class="lbl">스테이지</span><span class="val" id="ch-p-stage">1/15</span></div>' +
          '<div class="pill hot"><span class="lbl">점수</span><span class="val" id="ch-p-score">0</span></div>' +
          '<div class="pill"><span class="lbl">최고</span><span class="val" id="ch-p-best">0</span></div>' +
          '<div class="pill"><span class="lbl">난이도</span><span class="val" id="ch-p-diff">중급</span></div>' +
          '<div class="pill"><span class="lbl">목표</span><span class="val" id="ch-p-goal">-</span></div>' +
        '</div>' +
      '</div>' +
      '<div class="ch-root" id="ch-root">' +
        '<div class="ch-stage-wrap ch-menu-mode" id="ch-wrap">' +
          '<canvas class="ch-canvas" id="ch-canvas" role="img" aria-label="캐년 호크 게임 화면"></canvas>' +
          '<div class="ch-touch" id="ch-touch">' +
            '<div class="ch-joy" id="ch-joy"><span class="ch-joy-ring"></span><span class="ch-joy-knob" id="ch-joy-knob"></span>' +
              '<span class="ar u">▲</span><span class="ar d">▼</span><span class="ar l">◀</span><span class="ar r">▶</span></div>' +
            '<div class="ch-tbtns">' +
              '<button class="ch-tbtn flr" type="button" data-act="flr" aria-label="플레어 회피"><b>FLR</b><i id="ch-tcd">대시</i></button>' +
              '<button class="ch-tbtn msl" type="button" data-act="msl" aria-label="유도 미사일"><b>MSL</b><i>×<span id="ch-tmsl">8</span></i></button>' +
              '<button class="ch-tbtn gun" type="button" data-act="gun" aria-label="기관포"><b>GUN</b></button>' +
            '</div>' +
          '</div>' +
          '<div class="ch-overlay ch-menu show" id="ch-menu">' +
            '<div class="ch-hero-space" id="ch-hero-space" aria-hidden="true"></div>' +
            '<div class="ch-menu-grid">' +
              '<div class="ch-menu-left">' +
                '<div class="ch-title-row">' +
                  '<span class="ch-logo" aria-hidden="true">🚁</span>' +
                  '<div>' +
                    '<h2 class="ch-h2">캐년 <em>호크</em></h2>' +
                    '<p class="ch-sub">CANYON HAWK · 스텔스 헬기 횡스크롤 슈팅</p>' +
                  '</div>' +
                '</div>' +
                '<div class="ch-sec">' +
                  '<span class="ch-seclbl">난이도 <small id="ch-diffdesc"></small></span>' +
                  '<div class="ch-diffs" id="ch-diffs">' +
                    '<button type="button" class="ch-diff" data-diff="easy"><span class="ic">🌱</span><b>초급</b><small>HP 70% · ×1.0</small></button>' +
                    '<button type="button" class="ch-diff" data-diff="normal"><span class="ic">⚔️</span><b>중급</b><small>HP 100% · ×1.25</small></button>' +
                    '<button type="button" class="ch-diff" data-diff="hard"><span class="ic">🔥</span><b>고급</b><small>HP 145% · ×1.6</small></button>' +
                  '</div>' +
                '</div>' +
                '<div class="ch-sec">' +
                  '<span class="ch-seclbl">스테이지 1~15 <small id="ch-proginfo"></small></span>' +
                  '<div class="ch-grid" id="ch-grid"></div>' +
                '</div>' +
                '<div class="ch-actions">' +
                  '<button type="button" class="ch-startbtn" id="ch-startbtn">▶ 출격 (STAGE 1)</button>' +
                '</div>' +
                '<div class="ch-optrow" id="ch-optrow"></div>' +
              '</div>' +
              '<div class="ch-menu-right" aria-hidden="true"></div>' +
            '</div>' +
          '</div>' +
          '<div class="ch-overlay ch-result" id="ch-result" role="dialog" aria-label="결과"></div>' +
        '</div>' +
        '<aside class="ch-side" aria-label="PC 조작 키 안내">' +
          '<p class="ch-sideh">🎮 PC 조작 키</p>' +
          '<p class="ch-hint">' +
            '<span class="ch-krow"><span class="kbd">↑</span><span class="kbd">↓</span><span class="kbd">←</span><span class="kbd">→</span> <em>이동</em></span>' +
            '<span class="ch-krow"><span class="kbd">E</span> <em>미사일</em></span>' +
            '<span class="ch-krow"><span class="kbd">F</span> <em>플레어</em></span>' +
            '<span class="ch-krow"><span class="kbd">Esc</span> 일시정지</span>' +
          '</p>' +
          '<p class="ch-sidenote">💥 기본 무기 자동 발사<br>🎯 15개 협곡 · 15인 보스 · 자동 저장</p>' +
        '</aside>' +
      '</div>' +
    '</div>';

  function syncTouchUI() {
    if (!els.tmsl) return;
    var p = G.player;
    if (els.tmsl.textContent !== String(p ? p.missiles : 0)) els.tmsl.textContent = String(p ? p.missiles : 0);
    var cd = p ? p.flareCd : 0;
    var txt = cd > 0 ? cd.toFixed(1) : '대시';
    if (els.tcd.textContent !== txt) els.tcd.textContent = txt;
    if (els.flrBtn) els.flrBtn.classList.toggle('cool', cd > 0);
    if (els.mslBtn) els.mslBtn.classList.toggle('cool', !p || p.missiles <= 0 || G.empT > 0);
  }

  function mountGame(root) {
    G.save = loadSave();
    G.diff = G.save.diff; G.autoFire = true; G.save.autoFire = true;
    try { G.best = Arcade.storage.get(BEST_KEY, 0) || 0; } catch (e) { G.best = 0; }
    root.innerHTML = SHELL_HTML;
    els = {
      root: root.querySelector('#ch-root'), wrap: root.querySelector('#ch-wrap'), canvas: root.querySelector('#ch-canvas'),
      menu: root.querySelector('#ch-menu'), result: root.querySelector('#ch-result'),
      diffs: root.querySelector('#ch-diffs'), grid: root.querySelector('#ch-grid'), diffdesc: root.querySelector('#ch-diffdesc'),
      proginfo: root.querySelector('#ch-proginfo'), optrow: root.querySelector('#ch-optrow'),
      startbtn: root.querySelector('#ch-startbtn'),
      touch: root.querySelector('#ch-touch'), joy: root.querySelector('#ch-joy'), knob: root.querySelector('#ch-joy-knob'),
      heroSpace: root.querySelector('#ch-hero-space'),
      tmsl: root.querySelector('#ch-tmsl'), tcd: root.querySelector('#ch-tcd'),
      flrBtn: root.querySelector('.ch-tbtn.flr'), mslBtn: root.querySelector('.ch-tbtn.msl'),
      pStage: root.querySelector('#ch-p-stage'), pScore: root.querySelector('#ch-p-score'), pBest: root.querySelector('#ch-p-best'),
      pDiff: root.querySelector('#ch-p-diff'), pGoal: root.querySelector('#ch-p-goal')
    };
    canvas = els.canvas;
    ctx = canvas.getContext('2d');
    injectStyle();

    /* ── 키보드 ── */
    var KEYMAP = {
      ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down'
    };
    function onKeyDown(e) {
      if (e.defaultPrevented) return;
      var code = e.code || '';
      var playing = G.status === 'playing' || G.status === 'clearWait';
      if (KEYMAP[code]) {
        if (playing) { G.keys[KEYMAP[code]] = true; e.preventDefault(); }
        return;
      }
      var key = (e.key || '').toLowerCase();
      if (code === 'KeyE' || key === 'e') { if (playing && !e.repeat) { e.preventDefault(); tryMissile(); } return; }
      if (code === 'KeyF' || key === 'f') { if (playing && !e.repeat) { e.preventDefault(); tryFlare(); } return; }
      if (code === 'Enter' && G.status === 'menu' && !e.repeat) { e.preventDefault(); startStage(G.selectedStage); return; }
      if (code === 'Enter' && G.resultShown && G.result && !e.repeat) {
        e.preventDefault();
        if (G.result.kind === 'clear') startStage(Math.min(15, G.result.next), true);
        else startStage(G.result.stage, false);
        return;
      }
    }
    function onKeyUp(e) {
      var code = e.code || '';
      if (KEYMAP[code]) { G.keys[KEYMAP[code]] = false; return; }
    }
    function onBlur() { G.keys.left = G.keys.right = G.keys.up = G.keys.down = G.keys.fire = false; G.uiHeld.fire = false; G.joy.active = false; G.joy.x = 0; G.joy.y = 0; if (els.knob) els.knob.style.transform = 'translate(0px,0px)'; }
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    /* ── 마우스 (캔버스) ── */
    function onPointerDown(e) {
      if (G.status !== 'playing') return;
      if (e.pointerType === 'mouse' && e.button === 2) { e.preventDefault(); tryMissile(); }
    }
    function onPointerUp(e) { /* 기관포는 항상 자동 발사 */ }
    function onCtx(e) { e.preventDefault(); }
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('contextmenu', onCtx);

    /* ── 가상 조이스틱 ── */
    var joyId = null, jcx = 0, jcy = 0, jr = 40;
    function moveJoy(cx, cy) {
      var dx = cx - jcx, dy = cy - jcy, d = Math.hypot(dx, dy);
      if (d > jr) { dx = dx / d * jr; dy = dy / d * jr; }
      G.joy.x = dx / jr; G.joy.y = dy / jr; G.joy.active = true;
      if (els.knob) els.knob.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';
    }
    function endJoy(e) {
      if (e.pointerId !== joyId) return;
      joyId = null; G.joy.x = 0; G.joy.y = 0; G.joy.active = false;
      if (els.knob) els.knob.style.transform = 'translate(0px,0px)';
    }
    els.joy.addEventListener('pointerdown', function (e) {
      e.preventDefault(); e.stopPropagation();
      joyId = e.pointerId;
      try { els.joy.setPointerCapture(e.pointerId); } catch (er) {}
      var r = els.joy.getBoundingClientRect();
      jcx = r.left + r.width / 2; jcy = r.top + r.height / 2; jr = r.width * 0.33;
      moveJoy(e.clientX, e.clientY);
    });
    els.joy.addEventListener('pointermove', function (e) { if (e.pointerId !== joyId) return; e.preventDefault(); moveJoy(e.clientX, e.clientY); });
    els.joy.addEventListener('pointerup', endJoy);
    els.joy.addEventListener('pointercancel', endJoy);
    els.joy.addEventListener('pointerleave', endJoy);

    /* ── 모바일 버튼 ── */
    var tbtns = root.querySelectorAll('.ch-tbtn');
    for (var b = 0; b < tbtns.length; b++) {
      (function (btn) {
        var act = btn.getAttribute('data-act');
        btn.addEventListener('pointerdown', function (e) {
          e.preventDefault(); e.stopPropagation();
          btn.classList.add('down');
          try { btn.setPointerCapture(e.pointerId); } catch (er) {}
          if (act === 'gun') G.uiHeld.fire = true;
          else if (act === 'msl') tryMissile();
          else if (act === 'flr') tryFlare();
        });
        var up = function () { btn.classList.remove('down'); if (act === 'gun') G.uiHeld.fire = false; };
        btn.addEventListener('pointerup', up);
        btn.addEventListener('pointercancel', up);
        btn.addEventListener('pointerleave', function () { if (act === 'gun') { btn.classList.remove('down'); G.uiHeld.fire = false; } });
        btn.addEventListener('contextmenu', onCtx);
      })(tbtns[b]);
    }

    /* ── 메뉴 · 결과 버튼 ── */
    els.menu.addEventListener('click', function (e) {
      var bt = e.target && e.target.closest ? e.target.closest('button') : null;
      if (!bt) return;
      if (bt.classList.contains('ch-diff')) {
        var k = bt.getAttribute('data-diff');
        if (!DIFFS[k]) return;
        G.diff = k; G.save.diff = k; persist(); sfx('ui');
        var pg = prog();
        if (G.selectedStage > pg.unlocked) G.selectedStage = pg.unlocked;
        renderMenu();
      } else if (bt.classList.contains('ch-tile')) {
        var n = bt.getAttribute('data-stage') | 0;
        if (n > prog().unlocked) { sfx('click'); return; }
        G.selectedStage = n; G.save.lastStage = n; persist(); sfx('select'); renderMenu();
      } else if (bt.id === 'ch-startbtn') {
        sfx('click'); startStage(G.selectedStage);
      }
    });
    els.result.addEventListener('click', function (e) {
      var bt = e.target && e.target.closest ? e.target.closest('button') : null;
      if (!bt) return;
      var act = bt.getAttribute('data-act'), r = G.result;
      sfx('click');
      if (act === 'next') startStage(Math.min(15, r ? r.next : G.stageN + 1), true);
      else if (act === 'retry') startStage(r ? r.stage : G.stageN, false);
      else if (act === 'menu') showMenu();
    });

    /* ── 크기 변화 감지 ── */
    var ro = null;
    if (window.ResizeObserver) { ro = new ResizeObserver(function () { checkLayout(); }); ro.observe(els.wrap); ro.observe(canvas); }
    window.addEventListener('resize', checkLayout);

    /* ── 디버그 API (테스트·검증용) ── */
    window.__CH__ = {
      state: function () {
        var p = G.player, b = G.boss;
        return {
          status: G.status, stage: G.stageN, diff: G.diff, autoFire: G.autoFire,
          score: Math.round(G.score), hp: p ? +p.hp.toFixed(1) : 0, missiles: p ? p.missiles : 0, weapon: p ? p.weapon : 0,
          flareCd: p ? +p.flareCd.toFixed(2) : 0, invuln: p ? +p.invulnT.toFixed(2) : 0,
          wx: p ? Math.round(p.wx) : 0, wy: p ? Math.round(p.wy) : 0, camX: Math.round(G.camX), stageLen: G.stageLen,
          remaining: G.remaining, total: G.totalToSpawn, kills: G.kills, waveIdx: G.waveIdx, waves: G.waves.length,
          enemies: G.enemies.length, ebullets: G.ebullets.length, bullets: G.bullets.length, missilesFlying: G.missiles.length,
          pickups: G.pickups.length, mines: G.mines.length, empT: +G.empT.toFixed(2),
          lock: G.lock.target ? { t: +G.lock.t.toFixed(2), ready: G.lock.t >= 0.45, boss: G.lock.target === b } : null,
          boss: b ? { name: b.name, kind: b.kind, hp: Math.round(b.hp), maxHp: b.maxHp, shield: Math.round(b.shield), shieldMax: b.shieldMax, phase: b.phase, state: b.state, x: Math.round(b.x), y: Math.round(b.y), hitFlash: +(b.hitFlash || 0).toFixed(2), laser: b.laser ? b.laser.phase : null, patterns: b.def.patterns.map(function (x) { return x.t; }) } : null,
          flashA: +G.flashA.toFixed(2), hurtFlash: +G.hurtFlash.toFixed(2),
          bossActive: G.bossActive, bossDefeated: G.bossDefeated, bossWarn: +G.bossWarn.toFixed(2),
          time: +G.time.toFixed(2), result: G.result, resultShown: G.resultShown,
          viewH: VIEW.H, viewK: +VIEW.k.toFixed(3),
          hudBottom: Math.round(hudBottomY()), openTopY: Math.round(VIEW.H * CAVE_OPEN_TOP + 26 * VIEW.k),
          cavePolicy: { minGap: CAVE_MIN_GAP, minLen: CAVE_MIN_LEN, arenaPad: CAVE_ARENA_PAD, ramp: CAVE_RAMP,
            upCeil: CAVE_UP_CEIL, upFloor: CAVE_UP_FLOOR, openTop: CAVE_OPEN_TOP },
          save: JSON.parse(JSON.stringify(G.save)),
          tileKey: G.tilesKey, pal: G.stage ? G.stage.pal : '',
          caveSegs: G.stage && G.stage.caves ? G.stage.caves : [],
          caveY: Math.round(caveCeilY(p ? p.wx : G.camX)), caveDepth: +(p ? caveDepthAt(p.wx) : 0).toFixed(2),
          caveIn: !!G.caveIn,
          facing: p ? p.facing : 1, faceX: p ? +p.faceX.toFixed(2) : 1, shieldT: p ? +(p.shieldT || 0).toFixed(2) : 0,
          spawnInvuln: p ? +(p.spawnInvuln || 0).toFixed(2) : 0, dashT: p ? +(p.dashT || 0).toFixed(2) : 0,
          flareCdMax: p ? p.flareCdMax : 0, uiPulseFlr: +G.uiPulse.flr.toFixed(2), decoys: G.decoys.length, lastFlareCleared: G.lastFlareCleared || 0,
          rings: G.rings.length, earlyDrops: G.earlyDrops || 0,
          hitstop: +G.hitstop.toFixed(2), camMax: Math.round(camMaxX()), maxWx: Math.round(maxWx()),
          caveKind: (function () { var g = caveGeomAt(p ? p.wx : G.camX); return g.on ? g.kind : null; })(),
          caveTop: Math.round(caveTopY(p ? p.wx : G.camX)), caveBot: Math.round(caveBotY(p ? p.wx : G.camX)),
          clearPhase: G.clearPhase ? { t: +G.clearPhase.t.toFixed(2), phase: G.clearPhase.phase, done: !!G.clearPhase.done } : null,
          flareCloud: G.flareCloud ? { x: Math.round(G.flareCloud.x), y: Math.round(G.flareCloud.y), t: +G.flareCloud.t.toFixed(2) } : null,
          pickupList: G.pickups.map(function (q) { return { type: q.type, x: Math.round(q.x), y: Math.round(q.y) }; }),
          enemyTypes: G.enemies.map(function (q) { return q.type; }),
          ebulletList: G.ebullets.map(function (q) { return { kind: q.kind, x: Math.round(q.x), y: Math.round(q.y) }; }),
          bulletList: G.bullets.map(function (b) { return { x: Math.round(b.x), y: Math.round(b.y), kind: b.kind }; }),
          missileList: G.missiles.map(function (m) { return { x: Math.round(m.x), y: Math.round(m.y) }; }),
          enemyList: G.enemies.map(function (e) { return { type: e.type, x: Math.round(e.wx), y: Math.round(e.cy), air: e.air, alive: e.alive }; }),
          spawnDebug: G.debugSpawn
        };
      },
      start: function (n, diffKey) {
        if (diffKey && DIFFS[diffKey]) { G.diff = diffKey; G.save.diff = diffKey; persist(); }
        hideOverlays(); startStage(n || 1); return true;
      },
      menu: function () { showMenu(); return true; },
      selectStage: function (n) { G.selectedStage = clamp(n | 0, 1, 15); renderMenu(); return G.selectedStage; },
      setDiff: function (k) { if (DIFFS[k]) { G.diff = k; G.save.diff = k; persist(); renderMenu(); } return G.diff; },
      startSelected: function () { startStage(G.selectedStage); return true; },
      press: function (k, down) { G.keys[k] = !!down; return true; },
      missile: function () { return tryMissile(); },
      flare: function () { return tryFlare(); },
      hurt: function (d) { hurtPlayer(d || 10); return G.player.hp; },
      clearInvuln: function () { if (G.player) { G.player.invulnT = 0; G.player.dashT = 0; } return true; },
      freezeWaves: function (on) { G.freezeWaves = !!on; return G.freezeWaves; },
      clearEnemies: function () { G.enemies.length = 0; return true; },
      killType: function (type) { for (var i = 0; i < G.enemies.length; i++) { if (G.enemies[i].alive && G.enemies[i].type === type) { killEnemy(G.enemies[i], true); return true; } } return false; },
      god: function (on) { G.god = !!on; return G.god; },
      killAll: function () { G.enemies.slice().forEach(function (e) { if (e.alive) killEnemy(e, true); }); return G.remaining; },
      damageEnemy: function (i, d) { var e = G.enemies[i | 0]; if (e) damageEnemy(e, d || 50); return e ? e.hp : 0; },
      spawnEnemy: function (type, wx, altY, isAdd) { var e = spawnEnemyAt(type, wx == null ? G.camX + W * 0.7 : wx, altY, isAdd !== false); G.debugSpawn = (G.debugSpawn || 0) + 1; return e ? e.id : 0; },
      forceBoss: function () { G.camX = camMaxX(); spawnBoss(); return G.boss ? G.boss.name : null; },
      damageBoss: function (d) { if (G.boss) { hitBoss(G.boss, d || 100, G.boss.x, G.boss.y, false); return G.boss ? G.boss.hp : 0; } return -1; },
      setPlayer: function (o) { var p = G.player; if (!p) return; for (var k in o) if (k in p) p[k] = o[k]; return { wx: p.wx, wy: p.wy }; },
      setCamX: function (x) { G.camX = x; return G.camX; },
      setWeapon: function (w) { if (G.player) G.player.weapon = clamp(w | 0, 0, 2); return G.player ? G.player.weapon : 0; },
      addMissiles: function (n) { if (G.player) G.player.missiles = clamp(G.player.missiles + (n | 0), 0, G.player.maxMissiles); return G.player ? G.player.missiles : 0; },
      addPickup: function (type, wx, wy) { dropPickup(wx == null ? G.camX + W * 0.55 : wx, wy == null ? VIEW.H * 0.45 : wy, type || 'hp'); return G.pickups.length; },
      teleport: function (wx, wy) { var p = G.player; if (!p) return null; if (wx != null) p.wx = wx; if (wy != null) p.wy = wy; G.camX = clamp(p.wx - W * 0.36, 0, camMaxX()); return { wx: Math.round(p.wx), wy: Math.round(p.wy), camX: Math.round(G.camX) }; },
      caveInfo: function (wx) { var g = caveGeomAt(wx == null ? (G.player ? G.player.wx : G.camX) : wx); return { on: g.on, kind: g.kind, top: Math.round(g.top), bot: Math.round(g.bot), d: +g.d.toFixed(2) }; },
      caveSigns: function () { return caveSignsOf(G.stage && G.stage.caves).map(function (o) { return { seg: o.seg, guideX: o.guideX, entryX: o.entry.x, entryChipY: Math.round(o.entry.chipY), entryLampY: Math.round(o.entry.lampY), entryAbove: o.entry.above, exitX: o.exit.x, exitChipY: Math.round(o.exit.chipY), exitLampY: Math.round(o.exit.lampY), exitAbove: o.exit.above, hb: Math.round(o.entry.hb) }; }); },
      killBoss: function () { if (G.boss) { hitBoss(G.boss, 9999999, G.boss.x, G.boss.y, false); return true; } return false; },
      setAutoFire: function () { G.autoFire = true; G.save.autoFire = true; return true; },
      freeze: function (on) { G.debugFreeze = on !== false; return G.debugFreeze; },
      simulate: function (sec, dt) {
        dt = dt || 1 / 60; var n = Math.min(9000, Math.round(sec / dt));
        for (var i = 0; i < n; i++) { stepGame(dt); if (G.status !== 'playing' && G.status !== 'clearWait') break; }
        render();
        return G.status;
      },
      render: function () { render(); return true; },
      layout: function () { layout(); render(); return { W: W, H: VIEW.H, k: VIEW.k, aspect: VIEW.aspect }; }
    };

    layout();
    showMenu();
    (function(){ var cr = canvas.getBoundingClientRect(); lastCW = Math.round(cr.width); lastCH = Math.round(cr.height); })();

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
        window.removeEventListener('resize', checkLayout);
        try { if (ro) ro.disconnect(); } catch (e) {}
        if (window.__CH__) { try { delete window.__CH__; } catch (e2) { window.__CH__ = undefined; } }
        ctx = null; canvas = null;
      }
    };
  }

  /* ═══════════════════════════════════════════════════════════════
     등록
     ═══════════════════════════════════════════════════════════════ */
  Arcade.register({
    id: 'canyonhawk',
    title: '캐년 호크',
    emoji: '🚁',
    theme: 'canyonhawk',
    tags: ['슈팅', '횡스크롤', '보스전'],
    desc: '코만치 감성의 유선형 스텔스 헬기로 레드 캐년·알파인 피오르드·볼케이노 해협 15개 협곡을 왼쪽에서 오른쪽으로 돌파! 기관포·락온 유도 미사일·플레어 대시, 난이도 3단계, 15인 고유 보스, 자동 저장과 스테이지 선택까지.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    controls: '↑↓←→ 이동 · E 미사일 · F 플레어 · Esc 일시정지 · 기본 무기 자동 발사 (모바일: 조이스틱 + MSL/FLR)',
    mount: function (root) {
      injectStyle();
      return mountGame(root);
    }
  });
})();
