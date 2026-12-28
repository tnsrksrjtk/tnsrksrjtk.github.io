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

  /* ═══════════════════════════════════════════════════════════════
     ch8 밸런스·연출 상수 (2026-12-27)
     · ENEMY_SCALE : 적 기체 외형·피광 판정 0.80× (더 날렵하게, 회피 여유)
     · EB_SCALE    : 적탄·적 유도미사일 0.78× (선명한 크림슨/마젠타 + 어두운 외곽선 유지)
     · SPAWN_MUL   : 스테이지별 적 수 +25%
     · STAGE_LEN_MUL : ch11 스테이지 길이·웨이브 +40% (스크롤 거리 연장)
     · BOSS_DYING_MO / BOSS_DYING_SEC : 보스 격파 슬로모션(0.42× · 실제 3.0초)
     ═══════════════════════════════════════════════════════════════ */
  var ENEMY_SCALE = 0.80;
  var EB_SCALE = 0.78;
  var SPAWN_MUL = 1.25;
  /* ch11: 스테이지 스크롤 거리 +40% 연장에 맞춰 적 수도 같은 배율(+40%) 추가 — 여유 웨이브·경험 밀도 유지 */
  var STAGE_LEN_MUL = 1.4;
  var BOSS_DYING_MO = 0.42;
  var BOSS_DYING_SEC = 3.0;
  /* ch12: 전 15종 외계 전함 보스 외형·피격 판정 0.72× (28% 축소 — 너무 커서 피하기 힘들다는 피드백, 회피 공간 확보) */
  var BOSS_SIZE_MUL = 0.72;
  /* ch13: 적 유도 미사일 격추(플레이어 탄으로 요격) — 요격 HP(명중 횟수)와 점수 */
  var HOMING_INTERCEPT_HP = 2;
  var HOMING_INTERCEPT_SCORE = 25;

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
    /* ch13 최종 확정 배율 (초급 < 중급 < 고급 순서 유지): 초급 약간 ↑ · 중급 약간 ↓ · 고급 조정 */
    easy:   { key: 'easy',   name: '초급', icon: '🌱', col: '#43d67a', hpMul: 0.78, dmgMul: 0.65, atkInt: 1.32, bulletSpd: 0.88, homingSpd: 0.82, dropMul: 1.55, scoreMul: 1.00, desc: '적 HP 78% · 공격 느림 · 보급 넉넉 · 점수 ×1.0' },
    normal: { key: 'normal', name: '중급', icon: '⚔️', col: '#ffc83d', hpMul: 0.92, dmgMul: 1.00, atkInt: 1.08, bulletSpd: 0.96, homingSpd: 0.95, dropMul: 1.00, scoreMul: 1.25, desc: '적 HP 92% · 기본 밸런스 · 점수 ×1.25' },
    hard:   { key: 'hard',   name: '고급', icon: '🔥', col: '#ff5a5a', hpMul: 1.25, dmgMul: 1.35, atkInt: 0.82, bulletSpd: 1.12, homingSpd: 1.15, dropMul: 0.64, scoreMul: 1.60, desc: '적 HP 125% · 빠른 탄속·공격 · 보급 적음 · 점수 ×1.6' }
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
    { name: '인페르노 드레드노트', kind: 'wyvern', scale: 1.22, trait: 'none',
      col: { hull: '#d04a22', hull2: '#6e1e10', hi: '#ffd27a', accent: '#ffd04a', glass: '#ffe07a', glow: '#ff5a1e', dark: '#2e0c06' },
      hpMul: 1.22, patterns: [ { t: 'missiles', cd: 4.0, n: 4, spread: 0.36 }, { t: 'laser', cd: 4.8, dur: 0.6, dmg: 22 }, { t: 'bombs', cd: 3.8, n: 4 } ] },
    { name: '썬더 드레이크', kind: 'wyvern', scale: 1.28, trait: 'none',
      col: { hull: '#3a5a9a', hull2: '#18285a', hi: '#a8c8ff', accent: '#ffe04a', glass: '#c0e0ff', glow: '#ffe04a', dark: '#0c1430' },
      hpMul: 1.26, patterns: [ { t: 'emp', cd: 5.8 }, { t: 'laser', cd: 5.4, dur: 0.55, dmg: 22 }, { t: 'spread', cd: 1.45, n: 7, arc: 0.66 }, { t: 'adds', cd: 8.0, kinds: ['heli', 'drone'] } ] },
    { name: '옵시디언 리퍼', kind: 'dread', scale: 1.36, trait: 'shield', shield: 300, regen: 16,
      col: { hull: '#2c2a44', hull2: '#12101e', hi: '#8a7ae0', accent: '#b04aff', glass: '#c08aff', glow: '#a04aff', dark: '#08060e' },
      hpMul: 1.32, patterns: [ { t: 'charge', cd: 5.6, speed: 860 }, { t: 'turrets', cd: 2.0 }, { t: 'missiles', cd: 4.4, n: 3, spread: 0.3 }, { t: 'laser', cd: 6.0, dur: 0.55, dmg: 24 } ] },
    { name: '이클립스 아크노트', kind: 'fortress', scale: 1.48, trait: 'shield', shield: 420, regen: 18,
      col: { hull: '#5a1e28', hull2: '#26101a', hi: '#ffb07a', accent: '#ffd04a', glass: '#ff8a4a', glow: '#ff5a2e', dark: '#10060c' },
      hpMul: 1.85, patterns: [ { t: 'guns', cd: 1.3, n: 6, spread: 0.34 }, { t: 'missiles', cd: 4.8, n: 4, spread: 0.4 }, { t: 'laser', cd: 6.2, dur: 0.6, dmg: 24 }, { t: 'bombs', cd: 4.0, n: 4 }, { t: 'turrets', cd: 2.3 }, { t: 'adds', cd: 8.6, kinds: ['heli', 'drone'] }, { t: 'emp', cd: 8.2 }, { t: 'spiral', cd: 5.2, n: 11 } ] }
  ];
  /* ch7: 15인 외계 전함 전원에 회전 나선탄(radial spiral) 추가 — 1~15단계 모두 입체적 탄막 */
  (function () {
    for (var bi = 0; bi < BOSSES.length; bi++) {
      var hasSpiral = false;
      for (var pi = 0; pi < BOSSES[bi].patterns.length; pi++) if (BOSSES[bi].patterns[pi].t === 'spiral') hasSpiral = true;
      if (!hasSpiral) {
        BOSSES[bi].patterns.push({ t: 'spiral', cd: 5.9 - Math.min(1.7, bi * 0.10), n: 8 + Math.floor(bi / 3) });
      }
    }
  })();

  /* ═══════════════════════════════════════════════════════════════
     스테이지 15종 (바이옴 × 시간대/기상, 모두 다른 지형 시드·목표·보스)
     mix: 웨이브에 나오는 적 비중 (turret/tank/truck/radar/heli/drone/bunker/mech/hoverbot/walker)
     caves: [[x0, x1, kind], ...] — kind: 'down'(하강 지하 동굴) | 'up'(상승 상층 동굴) | 'flat'(수평 터널)
       ※ 2026-12-27 ch6 배치 불변식 (part2d_cave.js enforceCaveInvariants 가 강제):
          · 동굴과 동굴 사이는 최소 CAVE_MIN_GAP(750px) 의 개활 하늘 구간
          · 마지막 동굴은 보스 아레나 시작(stageLen - 1280) - 150px 이전에 끝난다
          · 길이: 수직 동굴(up/down) ≥ CAVE_RAMP*2+1400(2800px) / 수평(flat) ≥ 1480px
          · up/down 은 world 좌표로 ±0.88H/0.86H 실제 상승·하강 + 세로 카메라 camY
     ※ 2026-12-27 ch11: 전 스테이지 길이 +40% 연장 (보스 아레나 전 스크롤 거리 (length-1126) 기준 ≈ ×1.40)
        · 동굴 길이는 종전 그대로 유지하고 시작점만 약 ×1.4 뒤로 이동 → 동굴 앞뒤 개활 협곡 구간이 길어져 추가 웨이브가 들어간다
        · 불변식(동굴 간 ≥750px · 보스 아레나 150px 전 종료 · 최소 길이)은 sanitizeCaves 가 그대로 강제한다
     ═══════════════════════════════════════════════════════════════ */
  var STAGES = [
    { n: 1,  biome: 'canyon',  pal: 'canyon:dawn',     variant: '아침 햇살',  title: '붉은 협곡의 경계',   seed: 101, length: 6500, amp: 0.9, scroll: 92, boss: 0,
      mix: { turret: 3, tank: 2, truck: 1, drone: 2, mech: 2, hoverbot: 2 }, goal: '국경 초소 격파' ,
      caves: [[1060, 3860, 'down']] },
    { n: 2,  biome: 'canyon',  pal: 'canyon:noon',     variant: '한낮',      title: '메사 고원 돌파',     seed: 102, length: 6800, amp: 1.0, scroll: 94, boss: 1,
      mix: { turret: 3, tank: 2, truck: 2, heli: 1, drone: 2, mech: 2, hoverbot: 2 }, goal: '장갑 호위대 격파' ,
      caves: [[1150, 3950, 'up']] },
    { n: 3,  biome: 'canyon',  pal: 'canyon:sunset',   variant: '노을',      title: '핏빛 협곡',         seed: 103, length: 7100, amp: 1.15, scroll: 96, boss: 2,
      mix: { turret: 2, tank: 2, truck: 2, heli: 2, drone: 1, mech: 2, hoverbot: 2 }, goal: '습격 헬기 편대 격파' ,
      caves: [[1230, 4030, 'down']] },
    { n: 4,  biome: 'canyon',  pal: 'canyon:dusk',     variant: '황혼',      title: '그림자 계곡',       seed: 104, length: 7400, amp: 1.2, scroll: 98, boss: 3,
      mix: { turret: 3, tank: 1, truck: 2, radar: 1, heli: 1, drone: 2, mech: 2, hoverbot: 2 }, goal: '레이더 기지 무력화' ,
      caves: [[1150, 2630, 'flat']] },
    { n: 5,  biome: 'canyon',  pal: 'canyon:storm',    variant: '모래폭풍',  title: '모래폭풍의 요새',   seed: 105, length: 7700, amp: 1.1, scroll: 100, boss: 4,
      mix: { turret: 3, tank: 3, truck: 2, radar: 1, heli: 1, drone: 2, mech: 2, hoverbot: 2, walker: 1 }, goal: '사막 요새 돌파' ,
      caves: [[1150, 3950, 'down']] },
    { n: 6,  biome: 'alpine',  pal: 'alpine:morning',  variant: '맑은 아침', title: '눈빛 피오르드',     seed: 201, length: 7400, amp: 1.1, scroll: 96, boss: 5,
      mix: { turret: 2, truck: 2, radar: 1, heli: 2, drone: 3, mech: 2, hoverbot: 3 }, goal: '빙하 감시망 돌파' ,
      caves: [[1090, 3890, 'up']] },
    { n: 7,  biome: 'alpine',  pal: 'alpine:noon',     variant: '한낮',      title: '에메랄드 빙하',     seed: 202, length: 7700, amp: 1.2, scroll: 98, boss: 6,
      mix: { turret: 2, truck: 3, radar: 1, heli: 2, drone: 2, bunker: 1, mech: 2, hoverbot: 2, walker: 1 }, goal: '발사 진지 제거' ,
      caves: [[1200, 2680, 'flat']] },
    { n: 8,  biome: 'alpine',  pal: 'alpine:sunset',   variant: '노을',      title: '설원의 잔광',       seed: 203, length: 8000, amp: 1.25, scroll: 100, boss: 7,
      mix: { turret: 2, tank: 2, truck: 2, heli: 3, drone: 2, mech: 2, hoverbot: 2, walker: 1 }, goal: '고산 포격대 격파' ,
      caves: [[1150, 3950, 'down']] },
    { n: 9,  biome: 'alpine',  pal: 'alpine:aurora',   variant: '극광 황혼', title: '오로라 협곡',       seed: 204, length: 8200, amp: 1.15, scroll: 102, boss: 8,
      mix: { turret: 2, radar: 2, heli: 2, drone: 4, truck: 1, mech: 2, hoverbot: 3 }, goal: '전자전 기지 격파' ,
      caves: [[1060, 3860, 'up']] },
    { n: 10, biome: 'alpine',  pal: 'alpine:blizzard', variant: '눈보라',    title: '백색 지옥',         seed: 205, length: 8500, amp: 1.3, scroll: 104, boss: 9,
      mix: { turret: 3, tank: 2, bunker: 2, truck: 2, heli: 2, drone: 2, mech: 3, hoverbot: 2, walker: 2 }, goal: '폭풍 속 요새 돌파' ,
      caves: [[1180, 3980, 'down']] },
    { n: 11, biome: 'volcano', pal: 'volcano:ash',     variant: '재의 안개', title: '재의 해협',         seed: 301, length: 8000, amp: 1.1, scroll: 100, boss: 10,
      mix: { turret: 3, bunker: 2, truck: 2, tank: 2, heli: 1, drone: 2, mech: 2, hoverbot: 2, walker: 1 }, goal: '재의 초소 격파' ,
      caves: [[1120, 2600, 'flat']] },
    { n: 12, biome: 'volcano', pal: 'volcano:sunset',  variant: '노을',      title: '용암 노을',         seed: 302, length: 8200, amp: 1.2, scroll: 102, boss: 11,
      mix: { turret: 2, bunker: 2, truck: 3, tank: 2, heli: 2, drone: 2, mech: 2, hoverbot: 2, walker: 1 }, goal: '용암 포대 침묵' ,
      caves: [[1150, 3950, 'up']] },
    { n: 13, biome: 'volcano', pal: 'volcano:storm',   variant: '폭풍',      title: '번개 해협',         seed: 303, length: 8500, amp: 1.25, scroll: 104, boss: 12,
      mix: { turret: 3, tank: 2, truck: 2, radar: 1, heli: 3, drone: 3, mech: 2, hoverbot: 3, walker: 1 }, goal: '폭풍 진지 격파' ,
      caves: [[1090, 3890, 'down']] },
    { n: 14, biome: 'volcano', pal: 'volcano:midnight',variant: '자정',      title: '흑요석 심연',       seed: 304, length: 8800, amp: 1.3, scroll: 106, boss: 13,
      mix: { turret: 3, bunker: 3, tank: 2, truck: 3, heli: 2, drone: 3, mech: 3, hoverbot: 3, walker: 2 }, goal: '심연 수비대 격파' ,
      caves: [[1150, 3950, 'up']] },
    { n: 15, biome: 'volcano', pal: 'volcano:final',   variant: '최후의 불꽃', title: '최후의 항공요새', seed: 305, length: 9400, amp: 1.35, scroll: 108, boss: 14,
      mix: { turret: 3, bunker: 2, tank: 2, truck: 3, radar: 1, heli: 3, drone: 4, mech: 3, hoverbot: 3, walker: 2 }, goal: '최종 요새 격파' ,
      caves: [[1200, 4000, 'down']] }
  ];
  function stageDef(n) { return STAGES[clamp(n | 0, 1, 15) - 1]; }
  function stagePal(st) { return PALETTES[st.pal]; }

  /* ═══════════════════════════════════════════════════════════════
     자동 저장 (canyonhawk_save_v1)
     ═══════════════════════════════════════════════════════════════ */
  function blankProg() { return { unlocked: 1, stars: {}, best: {} }; }
  function blankSave() {
    return { v: 1, diff: 'normal', autoFire: true, lastStage: 1, weapon: 0, byDiff: { easy: blankProg(), normal: blankProg(), hard: blankProg() } };
  }
  function loadSave() {
    var s = null;
    try { s = Arcade.storage.get(SAVE_KEY, null); } catch (e) { s = null; }
    if (!s || typeof s !== 'object' || s.v !== 1) s = blankSave();
    if (DIFF_ORDER.indexOf(s.diff) < 0) s.diff = 'normal';
    if (typeof s.autoFire !== 'boolean') s.autoFire = true;
    s.lastStage = clamp(s.lastStage | 0 || 1, 1, 15);
    /* ch8: 자동 저장에 현재 장착 무기 티어(0~2) 포함 — 스테이지 연속 진행·이어하기에서 유지 */
    s.weapon = clamp(s.weapon | 0 || 0, 0, 2);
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
      /* ── ch10: 콤팩트 1줄 조작 키 알약 — 우측 PC 패널(.ch-side)이 숨겨질 때만. 터치 전용 모바일은 숨김. 캔버스 크기·위치는 0px도 바꾸지 않는다 ── */
      '.ch-keypill{display:none;position:absolute;left:9px;top:56px;z-index:5;padding:3px 11px;border-radius:999px;background:rgba(6,13,32,.6);border:1px solid rgba(150,210,255,.4);box-shadow:0 2px 10px rgba(0,0,0,.32);color:#e6f1ff;font-size:11px;font-weight:800;line-height:1.35;letter-spacing:.01em;white-space:nowrap;pointer-events:none;max-width:calc(100% - 18px);overflow:hidden;text-overflow:ellipsis;text-shadow:0 1px 2px rgba(0,0,0,.8);-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px)}',
      '.ch-keypill b{color:#ffe27a;font-weight:900;letter-spacing:.02em}',
      '.ch-keypill i{font-style:normal;color:rgba(170,205,255,.55);margin:0 1px}',
      'body:not(.fs-on):not(.game-zoomed) .ch-root:not(.ch-wide) .ch-stage-wrap:not(.ch-menu-mode):not(:has(.ch-overlay.show)) .ch-keypill{display:inline-block}',
      'body.game-paused .ch-keypill{display:none !important}',
      '@media (hover:none) and (pointer:coarse){.ch-keypill{display:none !important}}',
      /* 큰 화면(전체화면·줌): 캔버스 바깥 아래 한 줄을 알약으로 (줄 높이·상단 여백·글자 크기는 종전 그대로 → 캔버스 크기 변화 없음) */
      '#game-view:fullscreen:has(.ch-root) #game-guide.one-line,body.fs-on:has(.ch-root) #game-view:fullscreen #game-guide.one-line,body.game-zoomed:has(.ch-root:not(.ch-wide)) #game-view #game-guide.one-line{display:flex !important;width:fit-content !important;max-width:calc(100% - 12px) !important;margin-left:auto !important;margin-right:auto !important;padding-left:14px !important;padding-right:14px !important;border-style:solid !important;border-radius:999px !important;background:rgba(6,13,32,.6) !important;box-shadow:0 2px 10px rgba(0,0,0,.32) !important;color:#e6f1ff !important}',
      '#game-view:fullscreen:has(.ch-root) #game-guide.one-line .guide-line,body.fs-on:has(.ch-root) #game-view:fullscreen #game-guide.one-line .guide-line,body.game-zoomed:has(.ch-root:not(.ch-wide)) #game-view #game-guide.one-line .guide-line{display:inline-block !important;max-width:100% !important;min-width:0 !important;white-space:nowrap !important;overflow:hidden !important;text-overflow:ellipsis !important}',
      '#game-view:fullscreen:has(.ch-root) #game-guide.one-line b,body.fs-on:has(.ch-root) #game-view:fullscreen #game-guide.one-line b,body.game-zoomed:has(.ch-root:not(.ch-wide)) #game-view #game-guide.one-line b{color:#ffe27a !important;font-weight:900 !important}',
      /* 터치 전용 모바일: 알약 숨김 (큰 화면에서는 줄 자리 높이는 그대로 두고 투명 처리 → 캔버스 크기 변화 없음) */
      '@media (hover:none) and (pointer:coarse){#game-view:fullscreen:has(.ch-root) #game-guide.one-line,body.fs-on:has(.ch-root) #game-view:fullscreen #game-guide.one-line,body.game-zoomed:has(.ch-root:not(.ch-wide)) #game-view #game-guide.one-line{visibility:hidden !important;background:none !important;border-color:transparent !important;box-shadow:none !important}}',
      /* ── 화면 크기 대응 ── */
      'body.in-game .ch-stage-wrap{max-width:100%}',
      'body.game-zoomed .ch-root.ch-wide .ch-stage-wrap:not(.ch-menu-mode),#game-view:fullscreen .ch-root.ch-wide .ch-stage-wrap:not(.ch-menu-mode){width:100%;height:clamp(320px,calc(100dvh - 196px),880px);max-width:100%}',
      'body.in-game .ch-stage-wrap{scroll-margin-top:74px}',
      '@media (max-width:1023px){body.game-zoomed .ch-stage-wrap:not(.ch-menu-mode),#game-view:fullscreen .ch-stage-wrap:not(.ch-menu-mode){max-width:min(100%, max(240px, calc((100dvh - 240px) * 1.3333)))}}',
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

  /* ═══════════════════════════════════════════════════════════════
     적 유닛 ch6 — 아케이드급 멀티레이어 금속 장갑 · 리벳 · 판금 이음새
     · 발광 콕핏/바이저 · 추진 화염 · 회전/반동 포탑 · 궤도/관절 다리
     ═══════════════════════════════════════════════════════════════ */
  function mRivet(ctx, x, y, r, col) {
    r = r || 1.5;
    ctx.fillStyle = col || 'rgba(10,14,24,0.85)'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.42, 0, TAU); ctx.fill();
  }
  function mGrad(ctx, x0, y0, x1, y1, c0, c1, c2, c3) {
    var g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, c0); g.addColorStop(0.35, c1); g.addColorStop(0.75, c2 || c1); g.addColorStop(1, c3 || c2 || c1);
    return g;
  }
  function mHazard(ctx, x, y, w, h, c1, c2) {
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.fillStyle = c2 || '#141824'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = c1 || '#ffc23a';
    for (var i = -h - 4; i < w + h + 4; i += 8) { ctx.beginPath(); ctx.moveTo(x + i, y + h); ctx.lineTo(x + i + 4, y + h); ctx.lineTo(x + i + 4 + h, y); ctx.lineTo(x + i + h, y); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  }
  function mPlume(ctx, x, y, len, w, c0, c1, c2) {
    var g = ctx.createLinearGradient(x, y, x + len, y);
    g.addColorStop(0, c0 || 'rgba(255,255,255,0.95)'); g.addColorStop(0.35, c1 || 'rgba(255,170,60,0.85)'); g.addColorStop(1, c2 || 'rgba(255,60,20,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, y - w); ctx.lineTo(x + len, y); ctx.lineTo(x, y + w); ctx.closePath(); ctx.fill();
  }

  function drawGroundUnit(ctx, kind, x, yB, s, aim, t, flash, dead, facing) {
    ctx.save();
    ctx.translate(x, yB);
    ctx.scale(s, s);
    facing = facing || 1;
    var ST = { a: '#aab6cc', b: '#5c6884', c: '#2a3144', d: '#12161f', acc: '#ff6a3a', eye: '#ff3a2a', glowc: '#ffb03a' };
    if (kind === 'turret') {
      /* ── 대공포탑: 모래주머니 + 강철 회전 베이스 + 겹겹 포탑 돔 + 쌍열 포신 + 회전 레이더 ── */
      ctx.fillStyle = '#6c5f50'; ell(ctx, 0, -6, 52, 15); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.6; ctx.stroke();
      /* 모래주머니 4개 */
      [[-48, -15], [-26, -13], [24, -13], [46, -15]].forEach(function (b, i) {
        ctx.fillStyle = i % 2 ? '#8a7a62' : '#7a6c58'; rr(ctx, b[0], b[1], 23, 12, 6); ctx.fill();
        ctx.strokeStyle = OUT_C; ctx.lineWidth = 1.8; rr(ctx, b[0], b[1], 23, 12, 6); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,240,210,0.25)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(b[0] + 5, b[1] + 3); ctx.lineTo(b[0] + 18, b[1] + 3); ctx.stroke();
      });
      /* 강철 회전 베이스 */
      ctx.fillStyle = mGrad(ctx, 0, -24, 0, -4, '#e8f0ff', ST.a, ST.b, ST.c); rr(ctx, -36, -24, 72, 18, 8); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.8; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.4)'; rr(ctx, -32, -22, 64, 3, 1.5); ctx.fill();
      mHazard(ctx, -30, -13, 26, 5, '#ffc23a', '#1a1e2a'); mHazard(ctx, 6, -13, 26, 5, '#ffc23a', '#1a1e2a');
      for (var tb = -28; tb <= 28; tb += 14) mRivet(ctx, tb, -8.5, 1.6);
      /* 유압 지지대 2개 */
      ctx.strokeStyle = ST.c; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-30, -22); ctx.lineTo(-40, -34); ctx.moveTo(30, -22); ctx.lineTo(40, -34); ctx.stroke();
      ctx.strokeStyle = ST.a; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-30, -23); ctx.lineTo(-39, -34); ctx.moveTo(30, -23); ctx.lineTo(39, -34); ctx.stroke();
      /* 포탑 돔 (멀티레이어 장갑) */
      ctx.fillStyle = mGrad(ctx, -14, -58, 16, -18, '#ffffff', ST.a, ST.b, '#1d2434');
      ell(ctx, 0, -36, 30, 21); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 3.2; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.34)'; ell(ctx, -7, -46, 19, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(16,22,36,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, -36, 21, 13, 0, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-26, -28); ctx.quadraticCurveTo(0, -50, 26, -28); ctx.stroke();
      mRivet(ctx, -18, -36, 1.7); mRivet(ctx, 18, -36, 1.7); mRivet(ctx, -8, -22, 1.6); mRivet(ctx, 8, -22, 1.6);
      /* 측면 장갑 귀 */
      ctx.fillStyle = ST.c; rr(ctx, -34, -40, 9, 18, 3); ctx.fill(); rr(ctx, 25, -40, 9, 18, 3); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 2; rr(ctx, -34, -40, 9, 18, 3); ctx.stroke(); rr(ctx, 25, -40, 9, 18, 3); ctx.stroke();
      /* 후면 탄약 드럼 + 급탄 벨트 */
      ctx.fillStyle = ST.d; rr(ctx, -46, -34, 14, 18, 6); ctx.fill(); ctx.strokeStyle = OUT_C; ctx.lineWidth = 2; rr(ctx, -46, -34, 14, 18, 6); ctx.stroke();
      ctx.fillStyle = ST.acc; rr(ctx, -43, -31, 8, 4, 2); ctx.fill();
      /* 쌍열 포신 (반동: gunGlow 없이 aim 따라) */
      ctx.save(); ctx.translate(0, -38); ctx.rotate(clamp(aim, -2.9, -0.2) + Math.PI);
      ctx.fillStyle = ST.d; rr(ctx, 4, -12, 52, 8, 4); ctx.fill(); rr(ctx, 4, 4, 52, 8, 4); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 2; rr(ctx, 4, -12, 52, 8, 4); ctx.stroke(); rr(ctx, 4, 4, 52, 8, 4); ctx.stroke();
      ctx.fillStyle = ST.a; rr(ctx, 14, -11, 28, 2.2, 1); ctx.fill(); rr(ctx, 14, 5, 28, 2.2, 1); ctx.fill();
      ctx.fillStyle = ST.acc; rr(ctx, 46, -13.5, 11, 11, 3); ctx.fill(); rr(ctx, 46, 2.5, 11, 11, 3); ctx.fill();
      mRivet(ctx, 50, -11.5, 1.4); mRivet(ctx, 50, 4.5, 1.4);
      ctx.fillStyle = '#fff4c8'; rr(ctx, 53, -10.5, 3, 3.4, 1); ctx.fill(); rr(ctx, 53, 4.5, 3, 3.4, 1); ctx.fill();
      ctx.restore();
      /* 발광 붉은 센서 + 회전 소형 레이더 */
      glow(ctx, 0, -44, 16, ST.eye, 0.65 + 0.2 * Math.sin(t * 6));
      ctx.fillStyle = '#2a0a10'; rr(ctx, -10, -46, 20, 6.5, 3); ctx.fill();
      ctx.fillStyle = '#ffd8cc'; rr(ctx, -7, -45, 14, 4.4, 2); ctx.fill();
      ctx.save(); ctx.translate(14, -56); ctx.rotate(Math.sin(t * 2.4) * 0.9);
      ctx.strokeStyle = ST.b; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -14); ctx.stroke();
      ctx.fillStyle = '#c8d4ec'; ell(ctx, 0, -16, 9, 3.4); ctx.fill(); ctx.strokeStyle = OUT_C; ctx.lineWidth = 1.4; ell(ctx, 0, -16, 9, 3.4); ctx.stroke();
      ctx.restore();
      glow(ctx, 14, -72, 8, '#ff5a3a', 0.4 + 0.4 * Math.abs(Math.sin(t * 4)));
    } else if (kind === 'tank') {
      /* ── 중장갑 전차: 궤도·구동륜 회전 + 반응장갑 + 위장 스커트 + 포탑 · 포신 · 기총 ── */
      ctx.fillStyle = ST.d; rr(ctx, -62, -21, 124, 22, 11); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.8; ctx.stroke();
      ctx.fillStyle = ST.c; rr(ctx, -56, -17, 112, 13, 6.5); ctx.fill();
      for (var w = 0; w < 5; w++) {
        var wx0 = -44 + w * 22, wr = w === 2 ? 8.2 : 6.2, rot = t * 3.2;
        ctx.fillStyle = ST.b; ctx.beginPath(); ctx.arc(wx0, -9, wr, 0, TAU); ctx.fill();
        ctx.strokeStyle = OUT_C; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(wx0 + Math.cos(rot) * (wr - 2), -9 + Math.sin(rot) * (wr - 2)); ctx.lineTo(wx0 - Math.cos(rot) * (wr - 2), -9 - Math.sin(rot) * (wr - 2)); ctx.stroke();
        ctx.fillStyle = ST.d; ctx.beginPath(); ctx.arc(wx0, -9, wr * 0.4, 0, TAU); ctx.fill();
      }
      /* 궤도 링크 눈금 */
      ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1.6;
      for (var lk = -56; lk < 56; lk += 9) { var off = ((lk + t * 32) % 9 + 9) % 9 - 4.5; ctx.beginPath(); ctx.moveTo(lk + off, -21); ctx.lineTo(lk + off, -18); ctx.stroke(); }
      /* 차체 */
      ctx.fillStyle = mGrad(ctx, 0, -42, 0, -10, '#f2f7ff', ST.a, ST.b, '#1c2334'); rr(ctx, -54, -40, 108, 26, 8); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 3.2; ctx.stroke();
      /* 반응장갑 블록 + 볼트 */
      [[-48, -36, 18], [-27, -36, 18], [30, -36, 18]].forEach(function (b) {
        ctx.fillStyle = ST.c; rr(ctx, b[0], b[1], b[2], 13, 3); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.38)'; ctx.lineWidth = 1.4; rr(ctx, b[0], b[1], b[2], 13, 3); ctx.stroke();
        mRivet(ctx, b[0] + 4, b[1] + 4, 1.3); mRivet(ctx, b[0] + b[2] - 4, b[1] + 4, 1.3);
      });
      mHazard(ctx, -46, -23, 92, 5, '#ffc23a', '#161a24');
      ctx.fillStyle = ST.d; rr(ctx, 46, -38, 8, 5, 2); ctx.fill();
      glow(ctx, 50, -35.5, 9, '#fff2b0', 0.55);
      /* 배기 그릴 */
      ctx.fillStyle = 'rgba(10,12,18,0.8)'; for (var gv = 0; gv < 4; gv++) ctx.fillRect(-52, -32 + gv * 4, 6, 2.2);
      /* 포탑 */
      ctx.fillStyle = mGrad(ctx, -24, -56, 14, -28, '#ffffff', ST.a, ST.b, '#232b3e'); ell(ctx, -6, -47, 28, 16); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 3.2; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.3)'; ell(ctx, -12, -52, 16, 5); ctx.fill();
      ctx.strokeStyle = 'rgba(16,22,36,0.5)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.ellipse(-6, -47, 19, 10, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      mRivet(ctx, -22, -44, 1.5); mRivet(ctx, 8, -44, 1.5);
      ctx.fillStyle = ST.c; rr(ctx, -18, -56, 14, 6, 2.5); ctx.fill();   /* 해치 */
      ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1.2; rr(ctx, -18, -56, 14, 6, 2.5); ctx.stroke();
      ctx.fillStyle = ST.d; rr(ctx, -24, -60, 6, 4, 2); ctx.fill();       /* 연막 발사관 */
      ctx.save(); ctx.translate(-6, -47); ctx.rotate(clamp(aim, -2.9, -0.2) + Math.PI);
      ctx.fillStyle = ST.c; rr(ctx, 6, -5, 60, 10, 4.5); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.2; rr(ctx, 6, -5, 60, 10, 4.5); ctx.stroke();
      ctx.fillStyle = ST.a; rr(ctx, 12, -3.4, 44, 2.2, 1); ctx.fill();
      ctx.fillStyle = ST.d; rr(ctx, 56, -8, 11, 16, 3); ctx.fill(); ctx.strokeStyle = OUT_C; ctx.lineWidth = 1.6; rr(ctx, 56, -8, 11, 16, 3); ctx.stroke();
      ctx.fillStyle = ST.acc; rr(ctx, 65, -7, 4.5, 14, 2); ctx.fill();
      ctx.fillStyle = '#fff0c0'; rr(ctx, 68, -3, 3, 6, 1); ctx.fill();
      ctx.restore();
      /* 차체 기총 + 안테나 */
      ctx.fillStyle = ST.d; rr(ctx, 16, -56, 14, 6, 2.5); ctx.fill();
      ctx.fillStyle = ST.a; rr(ctx, 26, -54.5, 3, 3, 1); ctx.fill();
      ctx.strokeStyle = ST.c; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(34, -40); ctx.lineTo(41, -64); ctx.stroke();
      ctx.fillStyle = (Math.sin(t * 6) > 0) ? '#ff6a5a' : '#6a1c1c'; ctx.beginPath(); ctx.arc(41, -66, 3.2, 0, TAU); ctx.fill();
      glow(ctx, 8, -52, 12, ST.eye, 0.6); ctx.fillStyle = '#ffe0d0'; ctx.beginPath(); ctx.arc(10, -52, 3.2, 0, TAU); ctx.fill();
    } else if (kind === 'truck') {
      /* ── 미사일 트럭: 장갑 캡 + 2×2 대형 미사일 발사대 + 유압 받침 + 경광등 ── */
      ctx.fillStyle = ST.d; rr(ctx, -54, -23, 108, 15, 7.5); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.6; ctx.stroke();
      for (var w2 = 0; w2 < 4; w2++) {
        var wx2 = -38 + w2 * 25, rot2 = t * 3.6;
        ctx.fillStyle = ST.c; ctx.beginPath(); ctx.arc(wx2, -10, 9.5, 0, TAU); ctx.fill();
        ctx.strokeStyle = OUT_C; ctx.lineWidth = 2; ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(wx2 + Math.cos(rot2) * 6, -10 + Math.sin(rot2) * 6); ctx.lineTo(wx2 - Math.cos(rot2) * 6, -10 - Math.sin(rot2) * 6); ctx.stroke();
        ctx.fillStyle = ST.b; ctx.beginPath(); ctx.arc(wx2, -10, 3.4, 0, TAU); ctx.fill();
      }
      /* 장갑 캡 */
      ctx.fillStyle = mGrad(ctx, 0, -48, 0, -16, '#ffffff', ST.a, ST.b, '#232b3e'); rr(ctx, -56, -48, 42, 29, 9); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 3; ctx.stroke();
      /* 방탄 유리 + 틀 */
      ctx.fillStyle = '#8fe8ff'; ctx.globalAlpha = 0.92; rr(ctx, -51, -44, 22, 12, 4); ctx.fill(); ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(8,18,36,0.8)'; ctx.lineWidth = 1.8; rr(ctx, -51, -44, 22, 12, 4); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-47, -42); ctx.lineTo(-38, -42); ctx.stroke();
      mHazard(ctx, -55, -22, 42, 5, '#ffc23a', '#161a24');
      ctx.fillStyle = ST.acc; rr(ctx, -57, -33, 4, 9, 2); ctx.fill();
      glow(ctx, -55, -28, 8, '#ffe2a0', 0.6);
      /* 대형 미사일 발사대 (2×2) — 발사대 프레임 + 유압 스트럿 */
      ctx.strokeStyle = ST.c; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-4, -26); ctx.lineTo(-14, -44); ctx.moveTo(46, -24); ctx.lineTo(36, -40); ctx.stroke();
      ctx.strokeStyle = ST.a; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-3, -27); ctx.lineTo(-13, -44); ctx.stroke();
      ctx.save(); ctx.translate(10, -30); ctx.rotate(-0.42);
      ctx.fillStyle = ST.c; rr(ctx, -20, -30, 58, 36, 8); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 3; rr(ctx, -20, -30, 58, 36, 8); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; rr(ctx, -16, -27, 50, 3, 1.5); ctx.fill();
      for (var mj = 0; mj < 2; mj++) {
        var my = -21 + mj * 15;
        ctx.fillStyle = ST.b; rr(ctx, -15, my - 5.5, 48, 12, 5); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.42)'; ctx.lineWidth = 1.5; rr(ctx, -15, my - 5.5, 48, 12, 5); ctx.stroke();
        /* 미사일 탄두 (발광) + 몸통 */
        ctx.fillStyle = '#e8eef8'; rr(ctx, -10, my - 2.6, 34, 5.2, 2.6); ctx.fill();
        ctx.fillStyle = '#ff6a3a'; ctx.beginPath(); ctx.moveTo(-10, my - 3.6); ctx.lineTo(-20, my); ctx.lineTo(-10, my + 3.6); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fff6d8'; ctx.beginPath(); ctx.arc(-16, my, 1.8, 0, TAU); ctx.fill();
        glow(ctx, -15, my, 11, '#ff7a3a', 0.5 + 0.2 * Math.sin(t * 6 + mj));
      }
      ctx.restore();
      /* 경광등 바 + 안테나 */
      ctx.fillStyle = ST.d; rr(ctx, 46, -30, 8, 8, 2); ctx.fill();
      ctx.fillStyle = (Math.sin(t * 8) > 0) ? '#ff6a4a' : '#5a1c14'; ctx.beginPath(); ctx.arc(50, -33, 3.4, 0, TAU); ctx.fill();
      glow(ctx, 50, -33, 12, '#ff5a3a', Math.sin(t * 8) > 0 ? 0.6 : 0.15);
      glow(ctx, -36, -42, 10, ST.eye, 0.45);
    } else if (kind === 'radar') {
      /* ── 레이더 기지: 장갑 기단 + 회전 접시 + 발광 신호 링 + 안테나 ── */
      /* 기단 */
      ctx.fillStyle = mGrad(ctx, 0, -42, 0, 0, '#f4f8ff', ST.a, ST.b, '#1e2638'); rr(ctx, -48, -42, 96, 42, 12); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 3.2; ctx.stroke();
      ctx.fillStyle = ST.c; rr(ctx, -40, -6, 26, 6, 2); ctx.fill(); rr(ctx, 14, -6, 26, 6, 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.32)'; rr(ctx, -44, -39, 88, 3, 1.5); ctx.fill();
      /* 장갑 패널 + 환기구 + 케이블 */
      ctx.strokeStyle = 'rgba(14,20,34,0.5)'; ctx.lineWidth = 2; rr(ctx, -40, -36, 34, 26, 6); ctx.stroke(); rr(ctx, 6, -36, 34, 26, 6); ctx.stroke();
      mRivet(ctx, -36, -32, 1.4); mRivet(ctx, -10, -32, 1.4); mRivet(ctx, 10, -32, 1.4); mRivet(ctx, 36, -32, 1.4);
      ctx.fillStyle = ST.d; rr(ctx, -30, -31, 34, 13, 5); ctx.fill();
      ctx.fillStyle = '#5ae8ff'; ctx.globalAlpha = 0.8 + 0.2 * Math.sin(t * 5); rr(ctx, -27, -28, 15, 3.4, 1.7); ctx.fill(); ctx.globalAlpha = 1;
      ctx.fillStyle = '#ff8a3a'; rr(ctx, -27, -22.5, 25, 3, 1.5); ctx.fill();
      ctx.fillStyle = '#ffe27a'; for (var li2 = 0; li2 < 4; li2++) { ctx.beginPath(); ctx.arc(12 + li2 * 6, -22, 2, 0, TAU); ctx.fill(); }
      /* 케이블 */
      ctx.strokeStyle = ST.d; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(30, -40); ctx.bezierCurveTo(42, -46, 46, -30, 34, -22); ctx.stroke();
      /* 마스트 */
      ctx.fillStyle = mGrad(ctx, -6, -74, 6, -40, '#e8f0ff', ST.a, ST.c); rr(ctx, -6, -74, 12, 34, 3); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.fillStyle = ST.a; rr(ctx, -2.5, -70, 3, 26, 1.5); ctx.fill();
      mRivet(ctx, 0, -66, 1.5); mRivet(ctx, 0, -50, 1.5);
      /* 회전 접시 */
      ctx.save(); ctx.translate(0, -76); ctx.rotate(Math.sin(t * 1.5) * 0.6);
      ctx.fillStyle = mGrad(ctx, 0, -22, 0, 18, '#ffffff', '#c8d8f0', '#5c7094'); ell(ctx, 0, 0, 38, 13); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.fillStyle = 'rgba(14,24,44,0.68)'; ell(ctx, 0, 1.5, 27, 7.6); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.5;
      for (var rb = -2; rb <= 2; rb++) { ctx.beginPath(); ctx.moveTo(rb * 10, -9 + Math.abs(rb) * 2); ctx.lineTo(rb * 7, 8); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.ellipse(0, 0, 31, 9.5, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      ctx.fillStyle = ST.c; rr(ctx, -3.4, -26, 6.8, 26, 2.5); ctx.fill();
      ctx.fillStyle = '#ff6a4a'; ctx.beginPath(); ctx.arc(0, -28, 4, 0, TAU); ctx.fill();
      glow(ctx, 0, -28, 12, '#ff5a3a', 0.5 + 0.4 * Math.abs(Math.sin(t * 5)));
      ctx.restore();
      /* 신호 링 (퍼져나가는 호) */
      for (var sr2 = 0; sr2 < 2; sr2++) {
        var ph2 = ((t * 0.6 + sr2 * 0.5) % 1);
        ctx.save(); ctx.globalAlpha = (1 - ph2) * 0.6; ctx.strokeStyle = '#7fe8ff'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.ellipse(0, -78, 20 + ph2 * 46, 7 + ph2 * 16, 0, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); ctx.restore();
      }
      var blink = 0.4 + 0.6 * Math.abs(Math.sin(t * 4));
      glow(ctx, 0, -58, 16, '#ff4a3a', 0.5 * blink); ctx.fillStyle = 'rgba(255,130,110,' + blink + ')'; ctx.beginPath(); ctx.arc(0, -58, 3.4, 0, TAU); ctx.fill();
    } else if (kind === 'bunker') {
      /* ── 해안 포대: 철근 콘크리트 벙커 + 장갑 포탑 + 포신 반동 + 관측경 ── */
      ctx.fillStyle = mGrad(ctx, 0, -48, 0, 0, '#f4f8ff', ST.a, ST.b, '#1e2638');
      ctx.beginPath(); ctx.moveTo(-58, 0); ctx.lineTo(-50, -34); ctx.lineTo(-24, -48); ctx.lineTo(30, -48); ctx.lineTo(56, -32); ctx.lineTo(60, 0); ctx.closePath();
      ctx.fillStyle = ctx.fillStyle; ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 3.2; ctx.stroke();
      /* 장갑판 이음새·리벳 */
      ctx.strokeStyle = 'rgba(14,20,34,0.5)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-30, -46); ctx.lineTo(-34, 0); ctx.moveTo(28, -46); ctx.lineTo(32, 0); ctx.stroke();
      ctx.fillStyle = ST.c; rr(ctx, -40, -32, 32, 11, 3); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.32)'; ctx.lineWidth = 1.4; rr(ctx, -40, -32, 32, 11, 3); ctx.stroke();
      mHazard(ctx, -50, -8, 108, 6, '#ffc23a', '#161a24');
      for (var br = -40; br <= 40; br += 20) mRivet(ctx, br, -40 + Math.abs(br) * 0.12, 1.5);
      /* 사격 방열 슬릿(발광) */
      ctx.fillStyle = '#1a2234'; rr(ctx, 14, -32, 30, 8, 3); ctx.fill();
      ctx.fillStyle = 'rgba(255,150,80,' + (0.75 + 0.25 * Math.sin(t * 5)) + ')'; rr(ctx, 17, -30, 24, 3.4, 1.7); ctx.fill();
      glow(ctx, 29, -28, 16, '#ff8a4a', 0.55);
      /* 장갑 포탑 + 방패판 + 포신 */
      ctx.fillStyle = mGrad(ctx, -4, -46, 4, -22, '#ffffff', ST.a, ST.b); ell(ctx, 4, -36, 26, 15); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.8; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.3)'; ell(ctx, -2, -41, 14, 4.5); ctx.fill();
      ctx.save(); ctx.translate(6, -36); ctx.rotate(clamp(aim, -2.9, -0.2) + Math.PI);
      var rc = 0.5 * Math.max(0, Math.sin(t * 9)) * 0;   /* 정적 반동 오프셋 */
      ctx.fillStyle = ST.d; rr(ctx, 4 - rc, -7, 54, 14, 5); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.2; rr(ctx, 4 - rc, -7, 54, 14, 5); ctx.stroke();
      ctx.fillStyle = ST.a; rr(ctx, 10 - rc, -4.6, 40, 2.6, 1.3); ctx.fill();
      ctx.fillStyle = ST.c; rr(ctx, 50 - rc, -10, 14, 20, 4); ctx.fill(); ctx.strokeStyle = OUT_C; ctx.lineWidth = 1.8; rr(ctx, 50 - rc, -10, 14, 20, 4); ctx.stroke();
      ctx.fillStyle = ST.acc; rr(ctx, 60 - rc, -8, 6, 16, 2); ctx.fill();
      ctx.fillStyle = '#fff4c8'; rr(ctx, 63 - rc, -3, 3, 6, 1); ctx.fill();
      ctx.restore();
      /* 관측경 + 경계등 */
      ctx.fillStyle = '#1a2234'; rr(ctx, 28, -44, 16, 9, 3); ctx.fill();
      glow(ctx, 36, -40, 11, ST.eye, 0.7 + 0.25 * Math.sin(t * 7)); ctx.fillStyle = '#ffe0d0'; ctx.beginPath(); ctx.arc(36, -40, 3.2, 0, TAU); ctx.fill();
      ctx.strokeStyle = ST.c; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-20, -46); ctx.lineTo(-26, -68); ctx.stroke();
      ctx.fillStyle = (Math.sin(t * 5) > 0) ? '#ff6a5a' : '#5a1a1a'; ctx.beginPath(); ctx.arc(-26, -70, 3.2, 0, TAU); ctx.fill();
      /* 모래주머니 */
      ctx.fillStyle = '#8a7a62'; rr(ctx, -64, -13, 20, 12, 6); ctx.fill(); rr(ctx, 46, -13, 20, 12, 6); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 2; rr(ctx, -64, -13, 20, 12, 6); ctx.stroke(); rr(ctx, 46, -13, 20, 12, 6); ctx.stroke();
    } else if (kind === 'mech') {
      /* ── 보행 메카 로봇: 멀티레이어 토르소 + 유압 다리 + 어깨 미사일 포드 + 견부 캐논 + 발광 바이저 ── */
      ctx.save(); ctx.scale(facing, 1);
      var localAim = facing > 0 ? aim : (Math.PI - aim);
      var wa = t * 5.2;
      var hipY = -54;
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ell(ctx, 0, -2, 42, 8); ctx.fill();
      var drawLeg = function (hipX, footX, lift, near) {
        var kneeX = (hipX + footX) / 2 + 10, kneeY = hipY + 18 - lift * 0.5, footY = -5 - lift;
        var lw = near ? 1 : 0.82;
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.strokeStyle = OUT_C; ctx.lineWidth = 16 * lw; ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(kneeX, kneeY); ctx.stroke();
        ctx.strokeStyle = near ? mGrad(ctx, hipX, hipY, kneeX, kneeY, '#cfd9ee', '#7c8aa6', '#4a5370') : '#4a5370'; ctx.lineWidth = 10.5 * lw; ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(kneeX, kneeY); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2.4 * lw; ctx.beginPath(); ctx.moveTo(hipX - 2, hipY + 2); ctx.lineTo(kneeX - 2, kneeY - 2); ctx.stroke();
        /* 유압 피스톤 실린더 */
        ctx.strokeStyle = '#ffb03a'; ctx.lineWidth = 2.2 * lw; ctx.beginPath(); ctx.moveTo(hipX + 3, hipY + 4); ctx.lineTo(kneeX + 4, kneeY - 3); ctx.stroke();
        ctx.strokeStyle = OUT_C; ctx.lineWidth = 14.5 * lw; ctx.beginPath(); ctx.moveTo(kneeX, kneeY); ctx.lineTo(footX, footY); ctx.stroke();
        ctx.strokeStyle = near ? mGrad(ctx, kneeX, kneeY, footX, footY, '#e6eefc', '#a8b4cc', '#5c6684') : '#5c6684'; ctx.lineWidth = 9.4 * lw; ctx.beginPath(); ctx.moveTo(kneeX, kneeY); ctx.lineTo(footX, footY); ctx.stroke();
        ctx.strokeStyle = ST.acc; ctx.lineWidth = 2.4 * lw; ctx.beginPath(); ctx.moveTo(kneeX + 1, kneeY + 4); ctx.lineTo(footX, footY - 4); ctx.stroke();
        /* 무릎 장갑 코어 */
        ctx.fillStyle = near ? '#dfe8fa' : '#6a7692'; ell(ctx, kneeX, kneeY, 8.6 * lw, 7.4 * lw); ctx.fill();
        ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.2 * lw; ctx.stroke();
        ctx.fillStyle = '#ffb03a'; ctx.beginPath(); ctx.arc(kneeX, kneeY, 2.2 * lw, 0, TAU); ctx.fill();
        /* 발 (발가락 2개) */
        ctx.fillStyle = near ? '#2a3144' : '#1a2030'; rr(ctx, footX - 15, footY - 6, 34, 11, 4); ctx.fill();
        ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.2; ctx.stroke();
        ctx.fillStyle = ST.acc; ctx.globalAlpha = 0.85; rr(ctx, footX + 8, footY - 4, 9, 3, 1.5); ctx.fill(); ctx.globalAlpha = 1;
      };
      drawLeg(-10, -14 + Math.sin(wa + Math.PI) * 13, Math.max(0, Math.sin(wa + Math.PI + 1.2)) * 8, false);
      /* 몸통 (겹겹 장갑) */
      var gt2 = mGrad(ctx, -24, -100, 28, -46, '#ffffff', '#b4c0d8', '#55607c', '#161c2e');
      ctx.fillStyle = gt2; rr(ctx, -29, -99, 58, 48, 13); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 3.2; ctx.stroke();
      /* 가슴 장갑판 + 환기 그릴 + 리벳 */
      ctx.fillStyle = 'rgba(18,24,40,0.78)'; rr(ctx, -17, -91, 36, 23, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1.8; rr(ctx, -17, -91, 36, 23, 7); ctx.stroke();
      mRivet(ctx, -13, -87, 1.5); mRivet(ctx, 15, -87, 1.5); mRivet(ctx, -13, -72, 1.5); mRivet(ctx, 15, -72, 1.5);
      mHazard(ctx, -27, -56, 30, 4, '#ffc23a', '#141824');
      /* 에너지 코어 (회전 링) */
      var cp = 0.7 + 0.3 * Math.sin(t * 7);
      glow(ctx, 1, -79, 18, '#ff7a3a', 0.85 * cp);
      ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(1, -79, 9, t * 3, t * 3 + 2.2); ctx.stroke();
      ctx.fillStyle = '#fff2d0'; ctx.beginPath(); ctx.arc(1, -79, 5, 0, TAU); ctx.fill();
      /* 배기 벤트 (불꽃) */
      ctx.fillStyle = '#141824'; rr(ctx, -33, -74, 9, 18, 3); ctx.fill();
      glow(ctx, -36, -64, 11, '#ff9a3a', 0.6 + 0.2 * Math.sin(t * 9));
      ctx.fillStyle = '#ffd27a'; rr(ctx, -32, -68, 6, 3, 1); ctx.fill(); rr(ctx, -32, -61, 6, 3, 1); ctx.fill();
      /* 머리 + 붉은 바이저 + 안테나 */
      ctx.fillStyle = mGrad(ctx, 0, -114, 0, -96, '#e8f0ff', '#8c98b4', '#3c4660'); rr(ctx, 2, -113, 26, 16, 6); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.fillStyle = '#200a10'; rr(ctx, 8, -108, 18, 6, 2.5); ctx.fill();
      glow(ctx, 17, -105, 15, '#ff3a2a', 0.9);
      ctx.fillStyle = '#ffe0d6'; rr(ctx, 10, -107, 14, 3.8, 1.9); ctx.fill();
      ctx.strokeStyle = '#2a3144'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(6, -112); ctx.lineTo(2, -128); ctx.stroke();
      ctx.fillStyle = (Math.sin(t * 7) > 0) ? '#ff6a5a' : '#5a1a1a'; ctx.beginPath(); ctx.arc(2, -130, 2.8, 0, TAU); ctx.fill();
      /* 어깨 폴드론 + 미사일 포드 */
      ctx.fillStyle = gt2; rr(ctx, -38, -102, 22, 22, 8); ctx.fill(); ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.fillStyle = gt2; rr(ctx, 18, -104, 22, 22, 8); ctx.fill(); ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.fillStyle = ST.acc; rr(ctx, -36, -89, 18, 3.6, 1.8); ctx.fill(); rr(ctx, 20, -91, 18, 3.6, 1.8); ctx.fill();
      mRivet(ctx, -33, -99, 1.4); mRivet(ctx, 35, -101, 1.4);
      /* 어깨 미사일 포드 (3연장 튜브) */
      ctx.save(); ctx.translate(-42, -104); ctx.rotate(-0.25);
      ctx.fillStyle = ST.c; rr(ctx, -14, -7, 26, 12, 4); ctx.fill(); ctx.strokeStyle = OUT_C; ctx.lineWidth = 2; rr(ctx, -14, -7, 26, 12, 4); ctx.stroke();
      ctx.fillStyle = '#ff5a3a'; ctx.beginPath(); ctx.arc(-11, -2, 2.6, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(-4, -2, 2.6, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(3, -2, 2.6, 0, TAU); ctx.fill();
      ctx.restore();
      /* 쌍열 숄더 캐논 (조준 + 반동) */
      var rc2 = 3 * (1 - Math.min(1, (Math.sin(t * 11) + 1) * 0.5)) * 0.0;
      var drawBarrel = function (bx0, by0, len, w) {
        ctx.save(); ctx.translate(bx0, by0); ctx.rotate(localAim);
        ctx.fillStyle = mGrad(ctx, 0, -w / 2, 0, w / 2, '#8a94ac', '#2a3144', '#161b28'); rr(ctx, 0, -w / 2, len, w, w * 0.4); ctx.fill();
        ctx.strokeStyle = OUT_C; ctx.lineWidth = 2; rr(ctx, 0, -w / 2, len, w, w * 0.4); ctx.stroke();
        ctx.fillStyle = '#d8e2f4'; rr(ctx, 0, -w / 2 + 1.2, len * 0.62, 1.8, 1); ctx.fill();
        ctx.fillStyle = ST.acc; rr(ctx, len - 7, -w / 2 - 1.5, 8, w + 3, 2); ctx.fill();
        ctx.fillStyle = '#fff4c8'; rr(ctx, len - 1.5, -w * 0.22, 2.5, w * 0.44, 1); ctx.fill();
        ctx.restore();
      };
      drawBarrel(26, -97, 38, 8.5);
      drawBarrel(-32, -95, 36, 8.5);
      /* 팔 + 팔 캐논 */
      ctx.fillStyle = gt2; rr(ctx, 18, -84, 17, 23, 6); ctx.fill(); ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.4; ctx.stroke();
      drawBarrel(31, -70, 42, 9.5);
      if (flash > 0) { ctx.save(); ctx.globalAlpha = Math.min(0.55, flash * 0.55); ctx.fillStyle = '#ffffff'; rr(ctx, -29, -113, 72, 114, 14); ctx.fill(); ctx.restore(); }
      ctx.restore();
      if (flash > 0) glow(ctx, 0, -64, 78, '#ffffff', Math.min(0.55, flash * 0.6));
    } else if (kind === 'walker') {
      /* ── 4족 시즈 워커: 장갑 캐러페이스 + 거미 다리 4개(유압) + 상부 미사일 배터리 + 쌍열 캐논 + 회전 코어 ── */
      ctx.save(); ctx.scale(facing, 1);
      var localAim2 = facing > 0 ? aim : (Math.PI - aim);
      var wp = t * 3.4;
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ell(ctx, 0, -3, 64, 10); ctx.fill();
      var drawSpiderLeg = function (hipX, hipY, footX, footY, kneeX, kneeY, near) {
        var lw = near ? 1 : 0.84;
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.strokeStyle = OUT_C; ctx.lineWidth = 13.5 * lw; ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(kneeX, kneeY); ctx.lineTo(footX, footY); ctx.stroke();
        ctx.strokeStyle = near ? '#8c98b4' : '#4e5876'; ctx.lineWidth = 8.2 * lw; ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(kneeX, kneeY); ctx.lineTo(footX, footY); ctx.stroke();
        ctx.strokeStyle = ST.acc; ctx.globalAlpha = 0.9; ctx.lineWidth = 2.2 * lw; ctx.beginPath(); ctx.moveTo(kneeX, kneeY); ctx.lineTo(footX, footY - 2); ctx.stroke(); ctx.globalAlpha = 1;
        ctx.fillStyle = near ? '#dfe8fa' : '#6a7692'; ell(ctx, kneeX, kneeY, 7.4 * lw, 7.4 * lw); ctx.fill();
        ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.2 * lw; ctx.stroke();
        ctx.fillStyle = '#ffb03a'; ctx.beginPath(); ctx.arc(kneeX, kneeY, 2 * lw, 0, TAU); ctx.fill();
        ctx.fillStyle = '#1a2030'; ell(ctx, footX, footY, 8.6 * lw, 4.2 * lw); ctx.fill();
      };
      drawSpiderLeg(-24, -70, -64 + Math.sin(wp + Math.PI) * 8, -2 - Math.max(0, Math.sin(wp + Math.PI)) * 6, -56, -98, false);
      drawSpiderLeg(24, -70, 64 + Math.sin(wp) * 8, -2 - Math.max(0, Math.sin(wp)) * 6, 58, -100, false);
      drawSpiderLeg(-20, -64, -46 + Math.sin(wp) * 9, -2 - Math.max(0, Math.sin(wp)) * 7, -42, -92, true);
      drawSpiderLeg(20, -64, 46 + Math.sin(wp + Math.PI) * 9, -2 - Math.max(0, Math.sin(wp + Math.PI)) * 7, 44, -94, true);
      /* 장갑 캐러페이스 돔 */
      var gw2 = mGrad(ctx, -42, -108, 32, -50, '#ffffff', '#b4c0d8', '#55607c', '#141a2a');
      ell(ctx, 0, -80, 50, 29); ctx.fillStyle = gw2; ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 3.4; ctx.stroke();
      ctx.strokeStyle = 'rgba(18,24,40,0.62)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, -80, 36, 19, 0, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-44, -74); ctx.quadraticCurveTo(0, -60, 44, -74); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.32)'; ell(ctx, -13, -97, 22, 6); ctx.fill();
      mRivet(ctx, -34, -80, 1.6); mRivet(ctx, 34, -80, 1.6); mRivet(ctx, -20, -64, 1.5); mRivet(ctx, 20, -64, 1.5);
      mHazard(ctx, -24, -60, 48, 4, '#ffc23a', '#141824');
      /* 중앙 에너지 코어 (회전 링) */
      var cp2 = 0.65 + 0.35 * Math.sin(t * 6);
      glow(ctx, 0, -80, 32, '#ff6a2e', 0.85 * cp2);
      ctx.fillStyle = '#fff2d0'; ctx.beginPath(); ctx.arc(0, -80, 9, 0, TAU); ctx.fill();
      ctx.strokeStyle = ST.acc; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(0, -80, 15, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -80, 20, t * 2, t * 2 + 2.4); ctx.stroke();
      /* 상부 미사일 배터리 (4연장) */
      ctx.save(); ctx.translate(-34, -112); ctx.rotate(-0.3);
      ctx.fillStyle = ST.c; rr(ctx, -16, -9, 32, 14, 4); ctx.fill(); ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.2; rr(ctx, -16, -9, 32, 14, 4); ctx.stroke();
      ctx.fillStyle = '#ff5a3a'; for (var ms2 = 0; ms2 < 4; ms2++) { ctx.beginPath(); ctx.arc(-12 + ms2 * 8, -2, 2.6, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#fff2c0'; for (var ms3 = 0; ms3 < 4; ms3++) { ctx.beginPath(); ctx.arc(-12 + ms3 * 8, -2, 1, 0, TAU); ctx.fill(); }
      ctx.restore();
      /* 상부 포탑 + 쌍열 캐논 */
      ctx.fillStyle = mGrad(ctx, 0, -118, 0, -96, '#e8f0ff', '#8c98b4', '#3c4660'); rr(ctx, -24, -118, 50, 21, 8); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.8; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.32)'; rr(ctx, -20, -115, 42, 3, 1.5); ctx.fill();
      mRivet(ctx, -18, -104, 1.4); mRivet(ctx, 20, -104, 1.4);
      ctx.save(); ctx.translate(4, -108); ctx.rotate(localAim2);
      ctx.fillStyle = ST.d; rr(ctx, 0, -11, 48, 7.5, 3.5); ctx.fill(); rr(ctx, 0, 3.5, 48, 7.5, 3.5); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 2; rr(ctx, 0, -11, 48, 7.5, 3.5); ctx.stroke(); rr(ctx, 0, 3.5, 48, 7.5, 3.5); ctx.stroke();
      ctx.fillStyle = ST.a; rr(ctx, 6, -9.6, 30, 2, 1); ctx.fill(); rr(ctx, 6, 4.8, 30, 2, 1); ctx.fill();
      ctx.fillStyle = ST.acc; rr(ctx, 43, -12.5, 9, 10, 2.5); ctx.fill(); rr(ctx, 43, 2.5, 9, 10, 2.5); ctx.fill();
      ctx.fillStyle = '#fff4c8'; rr(ctx, 49, -10, 2.6, 4, 1); ctx.fill(); rr(ctx, 49, 5, 2.6, 4, 1); ctx.fill();
      ctx.restore();
      /* 앞쪽 발광 눈 클러스터 + 안테나 */
      glow(ctx, 38, -76, 15, '#ff3a2a', 0.85);
      ctx.fillStyle = '#ffe0d0'; ctx.beginPath(); ctx.arc(38, -76, 4.2, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffb0a0'; ctx.beginPath(); ctx.arc(30, -82, 2.4, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(30, -70, 2.4, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#2a3144'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-16, -114); ctx.lineTo(-24, -136); ctx.stroke();
      ctx.fillStyle = (Math.sin(t * 5) > 0) ? '#ff6a5a' : '#5a1a1a'; ctx.beginPath(); ctx.arc(-24, -138, 3.4, 0, TAU); ctx.fill();
      if (flash > 0) { ctx.save(); ctx.globalAlpha = Math.min(0.55, flash * 0.55); ctx.fillStyle = '#ffffff'; ell(ctx, 0, -78, 54, 36); ctx.fill(); ctx.restore(); }
      ctx.restore();
      if (flash > 0) glow(ctx, 0, -70, 96, '#ffffff', Math.min(0.55, flash * 0.6));
    }
    if (flash > 0) { glow(ctx, 0, -28, 70, '#ffffff', Math.min(0.6, flash * 0.7)); }
    ctx.restore();
  }

  /* ═══════════════════════════════════════════════════════════════
     정찰 드론 ch6 — 4중 덕티드 로터 + 각진 스텔스 장갑 + 진홍 바이저 + 추진 불꽃
     ═══════════════════════════════════════════════════════════════ */
  function drawDroneArt(ctx, o) {
    var p = PAL_DRONE, rot = o.rotor || 0, t = o.t || 0, fl = 0.8 + 0.2 * Math.sin(rot * 3.1);
    ctx.save(); ctx.translate(o.x, o.y); ctx.scale(o.s * (o.facing || -1), o.s);
    /* 뒤쪽 로터 2개 (작게·어둡게) */
    [[-14, -15], [-14, 15]].forEach(function (rp, i) {
      ctx.save(); ctx.globalAlpha = 0.28; ctx.fillStyle = '#d8b8e8'; ell(ctx, rp[0], rp[1], 12, 3.2); ctx.fill(); ctx.restore();
      ctx.strokeStyle = 'rgba(255,214,230,0.65)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(rp[0] - 11 * Math.cos(rot * 1.1 + i), rp[1]); ctx.lineTo(rp[0] + 11 * Math.cos(rot * 1.1 + i), rp[1]); ctx.stroke();
      ctx.fillStyle = '#1a1424'; rr(ctx, rp[0] - 2.6, rp[1] - 6, 5.2, 8, 2); ctx.fill();
    });
    /* 전방 덕트 링 2개 (좌우) + 회전 블레이드 */
    [[14, -17], [14, 17]].forEach(function (rp, i) {
      ctx.fillStyle = p.dark; ell(ctx, rp[0], rp[1], 15, 4.8); ctx.fill();
      ctx.strokeStyle = p.hull; ctx.lineWidth = 2.4; ell(ctx, rp[0], rp[1], 15, 4.8); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,230,240,0.85)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(rp[0] - 13 * Math.cos(rot * 1.4 + i * 2), rp[1] - 1); ctx.lineTo(rp[0] + 13 * Math.cos(rot * 1.4 + i * 2), rp[1] + 1); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,214,230,0.45)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(rp[0] - 12 * Math.sin(rot * 1.4 + i), rp[1] - 2); ctx.lineTo(rp[0] + 12 * Math.sin(rot * 1.4 + i), rp[1] + 2); ctx.stroke();
      ctx.fillStyle = '#241a30'; rr(ctx, rp[0] - 3, rp[1] - 3, 6, 6, 2); ctx.fill();
      glow(ctx, rp[0], rp[1] - 3, 8, '#ff7ab0', 0.35);
    });
    /* 후미 추진 불꽃 (점멸) */
    glow(ctx, -30, 0, 16, '#ff6a9a', 0.55 + 0.25 * Math.sin(rot * 3));
    mPlume(ctx, -26, 0, 15 + 4 * fl, 4.2, 'rgba(255,236,246,0.95)', 'rgba(255,120,170,0.85)', 'rgba(180,60,200,0)');
    /* 꼬리 날개 (V자 쌍미익) */
    ctx.fillStyle = mGrad(ctx, 0, -22, 0, 0, p.hi, p.hull, p.hull2);
    ctx.beginPath(); ctx.moveTo(-8, -10); ctx.lineTo(-28, -22); ctx.lineTo(-32, -20); ctx.lineTo(-18, -6); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = OUT_C; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-8, 10); ctx.lineTo(-28, 22); ctx.lineTo(-32, 20); ctx.lineTo(-18, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = p.accent; rr(ctx, -30, -21, 5, 3, 1); ctx.fill(); rr(ctx, -30, 18.5, 5, 3, 1); ctx.fill();
    /* 각진 스텔스 장갑 동체 (상·하 2겹) */
    var g = mGrad(ctx, 0, -14, 0, 14, '#fff0ff', p.hull, p.hull2, '#180e24');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(31, 1); ctx.lineTo(18, -9); ctx.lineTo(-6, -12.5); ctx.lineTo(-24, -7); ctx.lineTo(-30, 0); ctx.lineTo(-24, 7); ctx.lineTo(-6, 12.5); ctx.lineTo(18, 9); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.6; ctx.lineJoin = 'round'; ctx.stroke();
    /* 상단 베벨 하이라이트 + 판금 이음새 + 리벳 */
    ctx.fillStyle = 'rgba(255,255,255,0.32)';
    ctx.beginPath(); ctx.moveTo(22, -6.4); ctx.lineTo(16, -9.4); ctx.lineTo(-4, -11.6); ctx.lineTo(-20, -6.8); ctx.lineTo(-18, -4.6); ctx.lineTo(-4, -8.6); ctx.lineTo(15, -6.6); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(12,8,24,0.55)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(6, -11); ctx.lineTo(4, 11); ctx.moveTo(-10, -9); ctx.lineTo(-12, 9); ctx.stroke();
    mRivet(ctx, -2, -6, 1.2); mRivet(ctx, -2, 6, 1.2); mRivet(ctx, 13, -4, 1.2); mRivet(ctx, 13, 4, 1.2);
    ctx.fillStyle = p.accent; rr(ctx, -22, -1.4, 12, 2.8, 1.4); ctx.fill();
    /* 진홍 바이저 + 스캔 라인 */
    ctx.fillStyle = '#1a0814'; rr(ctx, 12, -4.6, 15, 9, 4); ctx.fill();
    glow(ctx, 22, 0, 14, '#ff3a5a', 0.85 + 0.15 * Math.sin(t * 9));
    ctx.fillStyle = '#ffd0d8'; rr(ctx, 15, -2.2, 10, 4.4, 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; var sx = 15 + ((t * 26) % 10); rr(ctx, sx, -2, 1.8, 4, 0.9); ctx.fill();
    /* 기수 센서 · 소형 미사일 2발 */
    ctx.fillStyle = p.dark; ell(ctx, 29, 0, 3.6, 2.6); ctx.fill();
    glow(ctx, 30, 0, 7, '#ff4a6a', 0.8);
    ctx.fillStyle = '#d8e0f0'; rr(ctx, -2, 8.6, 16, 3.2, 1.6); ctx.fill(); rr(ctx, -2, -11.8, 16, 3.2, 1.6); ctx.fill();
    ctx.fillStyle = p.accent; ctx.beginPath(); ctx.moveTo(14, 8.6); ctx.lineTo(18.5, 10.2); ctx.lineTo(14, 11.8); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(14, -11.8); ctx.lineTo(18.5, -10.2); ctx.lineTo(14, -8.6); ctx.closePath(); ctx.fill();
    /* 안테나 핀 */
    ctx.strokeStyle = p.dark; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-4, -12); ctx.lineTo(-9, -20); ctx.stroke();
    ctx.fillStyle = (Math.sin(t * 8) > 0) ? '#ff6a8a' : '#5a1a2a'; ctx.beginPath(); ctx.arc(-9, -21, 2.2, 0, TAU); ctx.fill();
    if (o.flash > 0) { ctx.globalAlpha = Math.min(0.8, o.flash); ctx.fillStyle = '#fff'; ell(ctx, 0, 0, 30, 15); ctx.fill(); ctx.globalAlpha = 1; }
    ctx.restore();
  }

  /* ═══════════════════════════════════════════════════════════════
     비행 전투 로봇 (호버 메카 · 배틀 드론봇) ch6 — 겹겹 장갑 + 회전 코어 +
     추진 화염 2줄 + 어깨 폴드론 + 이중 팔 블래스터(반동) + 바이저
     ═══════════════════════════════════════════════════════════════ */
  var PAL_HOVERBOT = { hull: '#7a86a8', hull2: '#333c5c', hi: '#dfe8ff', accent: '#b47aff', glass: '#ff8ab0', glow: '#b47aff', dark: '#10142a' };
  function drawHoverBotArt(ctx, o) {
    var p = PAL_HOVERBOT, rot = o.rotor || 0, t = o.t || 0, gg = o.gunGlow || 0;
    ctx.save(); ctx.translate(o.x, o.y); ctx.scale(o.s * (o.facing || -1), o.s);
    /* 아래 추진 불꽃 2줄 (길이 점멸 + 코어 글로우) */
    var fl = 0.75 + 0.25 * Math.sin(t * 26 + o.seed1);
    [-15, 15].forEach(function (tx, i) {
      var fg = ctx.createLinearGradient(0, 12, 0, 46);
      fg.addColorStop(0, 'rgba(255,255,255,0.95)'); fg.addColorStop(0.32, 'rgba(170,120,255,0.85)'); fg.addColorStop(1, 'rgba(90,60,220,0)');
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.moveTo(tx - 7.5, 12); ctx.lineTo(tx, 26 + 16 * fl + i * 3); ctx.lineTo(tx + 7.5, 12); ctx.closePath(); ctx.fill();
      glow(ctx, tx, 15, 17, '#b47aff', 0.6 * fl);
      ctx.fillStyle = p.dark; rr(ctx, tx - 8, 8, 16, 7, 3); ctx.fill();   /* 노즐 링 */
      ctx.fillStyle = p.hull; rr(ctx, tx - 6.5, 9, 13, 2.4, 1.2); ctx.fill();
    });
    /* 등쪽 안정 날개 (2장, 액센트 스트라이프 + 리벳) */
    var gw = mGrad(ctx, 0, -34, 0, 0, p.hi, p.hull, p.hull2);
    ctx.fillStyle = gw;
    ctx.beginPath(); ctx.moveTo(-10, -16); ctx.lineTo(-40, -34); ctx.lineTo(-32, -12); ctx.lineTo(-8, -4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-12, 12); ctx.lineTo(-38, 28); ctx.lineTo(-30, 8); ctx.lineTo(-8, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = p.accent; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-36, -30); ctx.lineTo(-13, -13); ctx.moveTo(-34, 24); ctx.lineTo(-13, 10); ctx.stroke();
    mRivet(ctx, -24, -20, 1.3); mRivet(ctx, -23, 16, 1.3);
    /* 어깨 폴드론 (양쪽 장갑 + 위험 표시) */
    ctx.fillStyle = mGrad(ctx, -28, -24, -10, 0, p.hi, p.hull, p.hull2);
    ctx.beginPath(); ctx.moveTo(-24, -15); ctx.lineTo(-12, -20); ctx.lineTo(-4, -15); ctx.lineTo(-14, -8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = OUT_C; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-24, 15); ctx.lineTo(-12, 20); ctx.lineTo(-4, 15); ctx.lineTo(-14, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = p.accent; rr(ctx, -22, -16.5, 8, 2.6, 1.3); ctx.fill(); rr(ctx, -22, 14, 8, 2.6, 1.3); ctx.fill();
    /* 각진 장갑 프레임 (상단 베벨 + 측면 판) */
    var gb = mGrad(ctx, 0, -26, 0, 20, '#ffffff', p.hull, p.hull2, p.dark);
    ctx.fillStyle = gb;
    ctx.beginPath(); ctx.moveTo(32, 0); ctx.lineTo(21, -16); ctx.lineTo(-2, -23); ctx.lineTo(-23, -16); ctx.lineTo(-30, 2); ctx.lineTo(-21, 16); ctx.lineTo(2, 19); ctx.lineTo(19, 13); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.8; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.32)';
    ctx.beginPath(); ctx.moveTo(19, -13.5); ctx.lineTo(-2, -20); ctx.lineTo(-21, -13.5); ctx.lineTo(-17, -9.5); ctx.lineTo(-2, -15); ctx.lineTo(17, -9.5); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(10,14,30,0.6)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(7, -21); ctx.lineTo(3, 18); ctx.moveTo(-17, -14); ctx.lineTo(-15, 15); ctx.moveTo(19, -8); ctx.lineTo(14, 12); ctx.stroke();
    mRivet(ctx, 10, -12, 1.4); mRivet(ctx, 10, 12, 1.4); mRivet(ctx, -8, -16, 1.3); mRivet(ctx, -8, 16, 1.3);
    /* 가슴 장갑판 + 환기구 (발광) */
    ctx.fillStyle = 'rgba(14,18,36,0.8)'; rr(ctx, -10, -9, 20, 18, 5); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1.4; rr(ctx, -10, -9, 20, 18, 5); ctx.stroke();
    ctx.fillStyle = 'rgba(255,140,80,' + (0.6 + 0.3 * Math.sin(t * 6)) + ')'; rr(ctx, -24, -5, 7, 3, 1.5); ctx.fill(); rr(ctx, -24, 2, 7, 3, 1.5); ctx.fill();
    /* 회전 에너지 코어 */
    var cp = 0.7 + 0.3 * Math.sin(t * 8);
    glow(ctx, 0, 0, 28, p.glow, 0.9 * cp);
    ctx.save(); ctx.translate(0, 0); ctx.rotate(rot);
    ctx.strokeStyle = '#f0e4ff'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    for (var k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(0, 0, 12.5, k * TAU / 3, k * TAU / 3 + 1.3); ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = '#b47aff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 17, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#fff6ff'; ctx.beginPath(); ctx.arc(0, 0, 5.6, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffd0ff'; ctx.beginPath(); ctx.arc(0, 0, 2.4, 0, TAU); ctx.fill();
    /* 머리: 장갑 투구 + 붉은 바이저 + 안테나 */
    ctx.fillStyle = mGrad(ctx, 10, -16, 26, 0, '#ffffff', p.hull, p.hull2); rr(ctx, 10, -13, 18, 12, 5); ctx.fill();
    ctx.strokeStyle = OUT_C; ctx.lineWidth = 2; rr(ctx, 10, -13, 18, 12, 5); ctx.stroke();
    ctx.fillStyle = '#180a18'; rr(ctx, 14, -10, 16, 5.6, 2.8); ctx.fill();
    glow(ctx, 23, -7, 14, '#ff4a6a', 0.85);
    ctx.fillStyle = '#ffe0e8'; rr(ctx, 16, -9, 12, 3.6, 1.8); ctx.fill();
    ctx.strokeStyle = p.dark; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(13, -13); ctx.lineTo(9, -24); ctx.stroke();
    ctx.fillStyle = (Math.sin(t * 7) > 0) ? '#ff6a8a' : '#5a1a2a'; ctx.beginPath(); ctx.arc(9, -25, 2.4, 0, TAU); ctx.fill();
    /* 이중 팔 블래스터 (반동 = gunGlow) */
    var rec = gg * 5;
    [[16, 7, 0], [2, 12.5, 1]].forEach(function (arm) {
      var ay = arm[0], ax = arm[1], rx = -rec * (arm[2] ? 0.8 : 1);
      ctx.fillStyle = p.dark; rr(ctx, ax + rx, ay, 26, 5.6, 2.8); ctx.fill(); ctx.strokeStyle = OUT_C; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = p.hull; rr(ctx, ax + rx + 3, ay + 1.2, 14, 1.8, 0.9); ctx.fill();
      ctx.fillStyle = p.accent; rr(ctx, ax + rx + 23, ay - 0.6, 6, 6.8, 2); ctx.fill();
      ctx.fillStyle = '#fff0ff'; rr(ctx, ax + rx + 27, ay + 1.4, 2.4, 2.8, 1); ctx.fill();
    });
    if (gg > 0) {
      var mg = ctx.createRadialGradient(43 - rec, 9.4, 0, 43 - rec, 9.4, 26 * gg);
      mg.addColorStop(0, 'rgba(255,246,255,0.95)'); mg.addColorStop(0.4, 'rgba(180,120,255,0.8)'); mg.addColorStop(1, 'rgba(120,60,220,0)');
      ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(43 - rec, 9.4, 26 * gg, 0, TAU); ctx.fill();
    }
    if (o.flash > 0) { ctx.globalAlpha = Math.min(0.8, o.flash); ctx.fillStyle = '#fff'; ell(ctx, 0, -2, 32, 24); ctx.fill(); ctx.globalAlpha = 1; }
    ctx.restore();
  }

  /* 적 건쉽 ch6 — 짙은 건메탈 멀티레이어 장갑 · 쌍발 터보 엔진 불꽃 · 주황 캐노피 ·
     2×3 로켓 포드 · 윙팁 유도탄 · 항법등 점멸 · 턱 기관포(반동) — 원점 중심, +x 가 기수 */
  function drawEnemyGunshipBody(ctx, rot, gunGlow, flash, t) {
    var p = PAL_ENEMY_HELI; t = t || 0;
    /* 메인 로터 블러 + 회전 블레이드 (4장) */
    ctx.save();
    var rg = ctx.createLinearGradient(-128, 0, 128, 0);
    rg.addColorStop(0, 'rgba(255,220,210,0)'); rg.addColorStop(0.25, 'rgba(255,190,170,0.55)'); rg.addColorStop(0.5, 'rgba(255,240,230,0.9)'); rg.addColorStop(0.75, 'rgba(255,190,170,0.55)'); rg.addColorStop(1, 'rgba(255,220,210,0)');
    ctx.globalAlpha = 0.3; ctx.fillStyle = rg; ell(ctx, -4, -42, 128, 8); ctx.fill();
    for (var b = 0; b < 4; b++) {
      var a = rot + b * Math.PI / 2, bx = Math.cos(a) * 122, by = Math.sin(a) * 6.5;
      ctx.globalAlpha = 0.55 - 0.28 * Math.abs(Math.cos(a));
      ctx.beginPath(); ctx.moveTo(-4, -43); ctx.lineTo(-4 + bx, -42 + by); ctx.strokeStyle = 'rgba(255,230,220,0.9)'; ctx.lineWidth = 3.2; ctx.lineCap = 'round'; ctx.stroke();
    }
    ctx.restore();
    /* 허브 + 마스트 + 로터 캡 */
    ctx.fillStyle = p.dark; rr(ctx, -8, -44, 8, 20, 3); ctx.fill();
    ctx.fillStyle = mGrad(ctx, 0, -52, 0, -38, p.hi, p.hull, p.hull2); ell(ctx, -4, -47, 11, 5.5); ctx.fill();
    ctx.strokeStyle = OUT_C; ctx.lineWidth = 1.8; ell(ctx, -4, -47, 11, 5.5); ctx.stroke();
    ctx.fillStyle = p.accent; ell(ctx, -4, -49.5, 4, 1.8); ctx.fill();
    /* 테일 붐 (분절 장갑 + 리벳) */
    ctx.fillStyle = mGrad(ctx, 0, -22, 0, 6, p.hull, p.hull2, p.dark);
    ctx.beginPath(); ctx.moveTo(-26, -12); ctx.lineTo(-96, -20); ctx.lineTo(-100, -10); ctx.lineTo(-28, 6); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.strokeStyle = 'rgba(10,8,12,0.55)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-46, -14); ctx.lineTo(-44, 2); ctx.moveTo(-68, -17); ctx.lineTo(-66, -2); ctx.stroke();
    mRivet(ctx, -56, -12, 1.5); mRivet(ctx, -56, -3, 1.5); mRivet(ctx, -78, -15, 1.4); mRivet(ctx, -78, -6, 1.4);
    ctx.fillStyle = p.accent; rr(ctx, -92, -17.5, 14, 3, 1.5); ctx.fill();
    /* 테일 핀 (장갑 + 액센트) */
    ctx.fillStyle = mGrad(ctx, -120, -42, -90, -10, p.hi, p.hull, p.hull2);
    ctx.beginPath(); ctx.moveTo(-92, -18); ctx.bezierCurveTo(-100, -30, -108, -38, -120, -42); ctx.bezierCurveTo(-123, -32, -119, -24, -112, -20); ctx.lineTo(-100, -10); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = OUT_C; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = p.accent; ctx.beginPath(); ctx.moveTo(-120, -42); ctx.lineTo(-105, -35); ctx.lineTo(-113, -27); ctx.closePath(); ctx.fill();
    /* 덕티드 테일 로터 (페네스트론) */
    ctx.fillStyle = p.dark; ell(ctx, -102, -5, 13, 13); ctx.fill();
    ctx.strokeStyle = p.hull; ctx.lineWidth = 2.4; ell(ctx, -102, -5, 13, 13); ctx.stroke();
    ctx.fillStyle = p.hull2; ell(ctx, -102, -5, 8.6, 8.6); ctx.fill();
    ctx.save(); ctx.translate(-102, -5); ctx.rotate(rot * 2.2);
    for (var fb = 0; fb < 4; fb++) { ctx.rotate(Math.PI / 2); ctx.fillStyle = 'rgba(255,220,210,0.6)'; ctx.beginPath(); ctx.moveTo(0, -1.3); ctx.lineTo(8, 0); ctx.lineTo(0, 1.3); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    ctx.strokeStyle = p.hi; ctx.globalAlpha = 0.55; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(-102, -5, 12, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
    /* 쌍발 터보 엔진 (발광 노즐 + 추진 불꽃) */
    [-16, 2].forEach(function (ey, i) {
      ctx.fillStyle = mGrad(ctx, -46, ey - 9, -24, ey + 4, p.hull, p.hull2, p.dark); rr(ctx, -46, ey - 9, 22, 12, 5); ctx.fill();
      ctx.strokeStyle = OUT_C; ctx.lineWidth = 2; rr(ctx, -46, ey - 9, 22, 12, 5); ctx.stroke();
      ctx.fillStyle = p.steel ? p.steel : '#6a6e7c'; rr(ctx, -44, ey - 7, 16, 2.4, 1.2); ctx.fill();
      var fl = 0.8 + 0.2 * Math.sin(rot * 5 + i * 2);
      glow(ctx, -49, ey - 2, 12, p.glow, 0.75 * fl);
      mPlume(ctx, -46, ey - 2, 16 + 8 * fl, 4.6, 'rgba(255,244,214,0.95)', 'rgba(255,150,70,0.85)', 'rgba(255,70,20,0)');
    });
    /* 주 기체 — 2겹 장갑 (하부 벨리 + 상부 스파인) */
    var bodyPath = function () {
      ctx.beginPath();
      ctx.moveTo(86, 6); ctx.lineTo(74, -6); ctx.lineTo(56, -14); ctx.lineTo(24, -24); ctx.lineTo(-6, -24); ctx.lineTo(-36, -13); ctx.lineTo(-42, 2); ctx.lineTo(-30, 13); ctx.lineTo(6, 18); ctx.lineTo(48, 17); ctx.lineTo(74, 12); ctx.closePath();
    };
    var gb = mGrad(ctx, 0, -26, 0, 20, p.hi, p.hull, p.hull2, p.dark);
    bodyPath(); ctx.fillStyle = gb; ctx.fill();
    ctx.strokeStyle = OUT_C; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke();
    /* 상부 스파인 장갑판 + 하이라이트 + 판금 이음새 + 리벳 */
    ctx.fillStyle = 'rgba(20,14,16,0.5)';
    ctx.beginPath(); ctx.moveTo(48, -15); ctx.lineTo(22, -22); ctx.lineTo(-4, -22); ctx.lineTo(-4, -18); ctx.lineTo(22, -18); ctx.lineTo(46, -11); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.26)';
    ctx.beginPath(); ctx.moveTo(58, -12); ctx.lineTo(26, -21); ctx.lineTo(-2, -21); ctx.lineTo(-2, -17.5); ctx.lineTo(26, -17.5); ctx.lineTo(56, -8.5); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(10,8,10,0.5)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(46, -12); ctx.lineTo(42, 16); ctx.moveTo(14, -22); ctx.lineTo(12, 17); ctx.moveTo(-14, -22); ctx.lineTo(-12, 12); ctx.stroke();
    mRivet(ctx, 30, -8, 1.5); mRivet(ctx, 30, 10, 1.5); mRivet(ctx, 2, -8, 1.5); mRivet(ctx, 2, 10, 1.5); mRivet(ctx, -22, -4, 1.4); mRivet(ctx, -22, 6, 1.4);
    mHazard(ctx, -30, 7, 26, 4, '#ffc23a', '#1a1012');
    /* 콕핏 캐노피 (주황 발광 + 프레임 + 반사) */
    var glassPath = function () { ctx.beginPath(); ctx.moveTo(60, -12); ctx.lineTo(48, -21); ctx.lineTo(28, -22.5); ctx.lineTo(21, -12); ctx.lineTo(23, -2); ctx.lineTo(54, -4); ctx.closePath(); };
    var gg = ctx.createLinearGradient(60, -24, 22, -4); gg.addColorStop(0, '#fff6e4'); gg.addColorStop(0.3, p.glass); gg.addColorStop(1, '#4a1006');
    glassPath(); ctx.fillStyle = gg; ctx.fill(); ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.strokeStyle = 'rgba(20,8,6,0.75)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(40, -21.5); ctx.lineTo(39, -3.5); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.moveTo(50, -18); ctx.lineTo(44, -19.5); ctx.lineTo(42, -16); ctx.lineTo(48, -14.5); ctx.closePath(); ctx.fill();
    glow(ctx, 40, -11, 18, p.glow, 0.5 + 0.15 * Math.sin(t * 5));
    /* 기수 센서 포드 + 발광 적외선 눈 + 지뢰탐지 안테나 */
    ctx.fillStyle = p.dark; ell(ctx, 76, 2, 10, 6.5); ctx.fill();
    ctx.strokeStyle = OUT_C; ctx.lineWidth = 1.6; ell(ctx, 76, 2, 10, 6.5); ctx.stroke();
    glow(ctx, 81, 2, 11, p.glow, 0.85); ctx.fillStyle = '#fff2d6'; ctx.beginPath(); ctx.arc(81, 2, 3, 0, TAU); ctx.fill();
    ctx.strokeStyle = p.dark; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(70, -4); ctx.lineTo(74, -13); ctx.stroke();
    ctx.fillStyle = (Math.sin(t * 8 + 1) > 0) ? '#ff5a4a' : '#5a140e'; ctx.beginPath(); ctx.arc(74, -14.5, 2.3, 0, TAU); ctx.fill();
    /* 스텁 윙 (위·아래) + 2×3 로켓 포드 + 윙팁 유도탄 */
    ctx.fillStyle = mGrad(ctx, 0, 2, 0, 22, p.hull, p.hull2); ctx.beginPath(); ctx.moveTo(-2, 2); ctx.lineTo(42, 10); ctx.lineTo(48, 19); ctx.lineTo(2, 15); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = OUT_C; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.fillStyle = p.dark; rr(ctx, 6, 12, 38, 12, 5); ctx.fill(); ctx.strokeStyle = OUT_C; ctx.lineWidth = 1.8; rr(ctx, 6, 12, 38, 12, 5); ctx.stroke();
    ctx.fillStyle = '#e8eef8'; for (var rt2 = 0; rt2 < 3; rt2++) { rr(ctx, 8, 13.5 + rt2 * 3.4, 22, 2.4, 1.2); ctx.fill(); }
    ctx.fillStyle = '#ffd27a'; for (var rm = 0; rm < 3; rm++) { ctx.beginPath(); ctx.arc(42, 14.8 + rm * 3.4, 1.9, 0, TAU); ctx.fill(); }
    glow(ctx, 42, 17, 10, '#ffb04a', gunGlow > 0 ? 0.95 : 0.35 + 0.15 * Math.sin(t * 6));
    /* 윙팁 유도탄 1발 */
    ctx.save(); ctx.translate(30, -20); ctx.rotate(-0.12);
    ctx.fillStyle = '#e8eef8'; rr(ctx, -16, -2.4, 30, 4.8, 2.4); ctx.fill();
    ctx.fillStyle = p.accent; ctx.beginPath(); ctx.moveTo(14, -2.4); ctx.lineTo(22, 0); ctx.lineTo(14, 2.4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = p.dark; ctx.beginPath(); ctx.moveTo(-16, -2.4); ctx.lineTo(-20, -5); ctx.lineTo(-16, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
    /* 항법등 (점멸) */
    var nb = 0.5 + 0.5 * Math.sin(t * 9);
    glow(ctx, 47, 19, 9, '#7dff9a', 0.3 + 0.5 * nb); ctx.fillStyle = nb > 0.5 ? '#d8ffe0' : '#2a6a3a'; ctx.beginPath(); ctx.arc(47, 19, 1.8, 0, TAU); ctx.fill();
    glow(ctx, -118, -40, 9, '#ff5a4a', 0.7 - 0.5 * nb); ctx.fillStyle = nb < 0.5 ? '#ffd0c8' : '#6a1a12'; ctx.beginPath(); ctx.arc(-118, -40, 1.8, 0, TAU); ctx.fill();
    /* 턱 기관포 (반동 + 총구 화염) */
    var grev = gunGlow > 0 ? gunGlow * 4 : 0;
    ctx.fillStyle = p.dark; ell(ctx, 52, 18, 8.5, 7.5); ctx.fill();
    ctx.fillStyle = mGrad(ctx, 0, 10, 0, 25, p.hull, p.hull2); ell(ctx, 52, 17, 5, 4.4); ctx.fill();
    ctx.fillStyle = p.dark; rr(ctx, 50 - grev, 15.6, 28, 5, 2.5); ctx.fill();
    ctx.fillStyle = p.accent; rr(ctx, 71 - grev, 15, 6.5, 6.2, 2); ctx.fill();
    ctx.fillStyle = '#fff4c8'; rr(ctx, 76 - grev, 17, 2.2, 2.4, 1); ctx.fill();
    /* 착륙 스키드 */
    ctx.strokeStyle = p.dark; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(22, 18); ctx.lineTo(19, 26); ctx.lineTo(50, 26); ctx.moveTo(46, 18); ctx.lineTo(49, 25); ctx.stroke();
    ctx.strokeStyle = p.hull; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(21, 25.4); ctx.lineTo(48, 25.4); ctx.stroke();
    /* 총구 화염 */
    if (gunGlow > 0) {
      var mg = ctx.createRadialGradient(82 - grev, 17.8, 0, 82 - grev, 17.8, 22 * gunGlow);
      mg.addColorStop(0, 'rgba(255,248,200,0.95)'); mg.addColorStop(0.4, 'rgba(255,180,60,0.75)'); mg.addColorStop(1, 'rgba(255,90,20,0)');
      ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(82 - grev, 17.8, 22 * gunGlow, 0, TAU); ctx.fill();
    }
    if (flash > 0) { ctx.save(); ctx.globalAlpha = Math.min(0.8, flash); ctx.fillStyle = '#fff'; bodyPath(); ctx.fill(); ctx.restore(); }
  }
  function drawEnemyHeliArt(ctx, o) {
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.scale(-(o.s || 1), (o.s || 1));
    ctx.rotate(o.tilt || 0);
    drawEnemyGunshipBody(ctx, o.rotor || 0, o.gunGlow || 0, o.flash || 0, o.t || 0);
    ctx.restore();
  }

  /* ═══════════════════════════════════════════════════════════════
     보스 아트 15종 (kind 별 고유 외형)
     ═══════════════════════════════════════════════════════════════ */
  var BOSS_HIT = {
    wasp: [110, 62], scorpion: [128, 64], falcon: [132, 70], specter: [142, 62], dread: [180, 98], wyvern: [190, 88], fortress: [300, 138]
  };
  function bossArtScale(kind, def) {
    /* ch7: 외계 전함 실루엣 — 종류별 로컬 도면 크기에 난이도·스테이지 scale 만 곱한다 */
    /* ch12: 보스 외형 0.72× 축소 (히트박스도 같은 BOSS_SIZE_MUL 적용) */
    return def.scale * 1.06 * BOSS_SIZE_MUL;
  }

  /* ── ch7 외계 드레드노트 전함 공용 헬퍼 ── */
  function bPoly(ctx, pts, fill, stroke, lw) {
    ctx.beginPath();
    for (var i = 0; i < pts.length; i++) { if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]); else ctx.lineTo(pts[i][0], pts[i][1]); }
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2.6; ctx.lineJoin = 'miter'; ctx.stroke(); }
  }
  function bLine(ctx, pts, col, lw, alpha, close) {
    ctx.save(); ctx.globalAlpha = alpha == null ? 1 : alpha; ctx.strokeStyle = col; ctx.lineWidth = lw || 2; ctx.lineCap = 'square'; ctx.lineJoin = 'miter';
    ctx.beginPath();
    for (var i = 0; i < pts.length; i++) { if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]); else ctx.lineTo(pts[i][0], pts[i][1]); }
    if (close) ctx.closePath();
    ctx.stroke(); ctx.restore();
  }
  function bPanel(ctx, x, y, w, h, c, alpha) {
    ctx.save(); ctx.globalAlpha = alpha == null ? 0.28 : alpha; ctx.fillStyle = '#060a14';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y + h * 0.15); ctx.lineTo(x + w * 0.88, y + h); ctx.lineTo(x - w * 0.12, y + h * 0.82); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function bRivets(ctx, x0, y0, x1, y1, n, col) {
    for (var i = 0; i < n; i++) { var u = n <= 1 ? 0 : i / (n - 1); mRivet(ctx, lerp(x0, x1, u), lerp(y0, y1, u), 1.45, col || 'rgba(6,10,20,0.9)'); }
  }
  function bEngine(ctx, c, t, phase2, x, y, w, h, idx) {
    var hh = h * 0.5, hw = w * 0.5;
    /* 장갑 엔진 포드 (뾰족한 육각) */
    bPoly(ctx, [[x - hw, y - hh], [x + hw * 0.42, y - hh * 0.82], [x + hw, y - hh * 0.46], [x + hw, y + hh * 0.46], [x + hw * 0.42, y + hh * 0.82], [x - hw, y + hh]],
      mGrad(ctx, 0, y - hh, 0, y + hh, c.hi, c.hull, c.hull2, c.dark), OUT_C, 2.4);
    /* 냉각 슬릿 */
    bLine(ctx, [[x - hw * 0.45, y - hh * 0.38], [x + hw * 0.35, y - hh * 0.28]], 'rgba(4,8,16,0.6)', 2.2, 1);
    bLine(ctx, [[x - hw * 0.45, y + hh * 0.38], [x + hw * 0.35, y + hh * 0.28]], 'rgba(4,8,16,0.6)', 2.2, 1);
    bLine(ctx, [[x - hw * 0.32, y - hh * 0.54], [x + hw * 0.45, y - hh * 0.42]], caveA ? caveA(c.hi, 0.45) : 'rgba(255,255,255,0.4)', 1.4, 0.75);
    /* 노즐 + 추진 화염 */
    var f = 0.74 + 0.26 * Math.sin(t * 21 + idx * 1.7);
    bPoly(ctx, [[x + hw - 2, y - hh * 0.48], [x + hw + 7, y - hh * 0.36], [x + hw + 7, y + hh * 0.36], [x + hw - 2, y + hh * 0.48]], '#0a0e18', c.accent, 1.8);
    glow(ctx, x + hw + 5, y, (phase2 ? 24 : 18) * f, c.glow, 0.86);
    mPlume(ctx, x + hw + 5, y, (24 + 12 * f) * (phase2 ? 1.28 : 1), hh * 0.34, 'rgba(255,250,230,0.95)', c.glow, 'rgba(255,60,18,0)');
  }
  function bGun(ctx, c, t, px, py, ang, sc, twin, glowAmt) {
    ctx.save(); ctx.translate(px, py); ctx.scale(sc || 1, sc || 1);
    /* 육각 장갑 포탑 기단 */
    bPoly(ctx, [[-17, -12], [0, -18], [17, -12], [19, 12], [0, 19], [-17, 12]], mGrad(ctx, 0, -18, 0, 19, c.hi, c.hull, c.hull2), OUT_C, 2.2);
    ctx.fillStyle = c.dark; bPoly(ctx, [[-9, -8], [7, -10], [11, 0], [7, 10], [-9, 8]], c.accent, null);
    ctx.rotate(ang || Math.PI);
    /* 굵은 포신 (쌍열 옵션) */
    var by = twin ? 4.5 : 0;
    for (var b = 0; b < (twin ? 2 : 1); b++) {
      var yy = twin ? (b === 0 ? -by : by) : 0;
      bPoly(ctx, [[3, yy - 3.4], [45, yy - 2.7], [54, yy - 1.5], [54, yy + 1.5], [45, yy + 2.7], [3, yy + 3.4]], mGrad(ctx, 3, yy - 3, 54, yy + 3, c.hi, c.hull, c.dark), OUT_C, 1.8);
      bLine(ctx, [[12, yy - 2.1], [44, yy - 1.6]], caveA(c.accent, 0.95), 1.5, 0.9);
      bPoly(ctx, [[46, yy - 3.6], [56, yy - 2.2], [56, yy + 2.2], [46, yy + 3.6]], c.accent, '#160a0a', 1.3);
    }
    if (glowAmt > 0) glow(ctx, 55, 0, 15, c.glow, 0.85 * glowAmt);
    ctx.restore();
  }
  function bCore(ctx, x, y, r, t, phase2, c) {
    var col = phase2 ? 'rgba(255,58,26,1)' : c.glow;
    var pl = phase2 ? (0.8 + 0.2 * Math.sin(t * 12)) : (0.58 + 0.2 * Math.sin(t * 5));
    glow(ctx, x, y, r * (phase2 ? 2.8 : 2.0), col, (phase2 ? 0.6 : 0.36) * pl);
    /* 육각 반응로 하우징 */
    bPoly(ctx, [[x - r * 0.95, y], [x - r * 0.45, y - r * 0.82], [x + r * 0.45, y - r * 0.82], [x + r * 0.95, y], [x + r * 0.45, y + r * 0.82], [x - r * 0.45, y + r * 0.82]], '#0a1220', c.accent, 2.2);
    ctx.save(); ctx.translate(x, y);
    ctx.strokeStyle = phase2 ? 'rgba(255,150,90,0.95)' : c.hi; ctx.lineWidth = phase2 ? 2.8 : 2.1; ctx.lineCap = 'round';
    for (var i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(0, 0, r * (0.62 + i * 0.18), t * (phase2 ? 3.0 : 1.4) * (i % 2 ? -1 : 1) + i * 1.9, t * (phase2 ? 3.0 : 1.4) * (i % 2 ? -1 : 1) + i * 1.9 + 1.25); ctx.stroke(); }
    ctx.fillStyle = phase2 ? '#ffe4cc' : '#f6fbff'; ctx.beginPath(); ctx.arc(0, 0, r * (0.30 + 0.05 * Math.sin(t * 10)), 0, TAU); ctx.fill();
    ctx.restore();
  }
  function bWingEdge(ctx, pts, c, alpha) { bLine(ctx, pts, c.accent, 2.1, alpha == null ? 0.9 : alpha); }
  function bThrusterBay(ctx, c, t, phase2, x, y, list, vertical) {
    for (var i = 0; i < list.length; i++) {
      var o = list[i];
      if (vertical) bEngine(ctx, c, t, phase2, x, y + o, 38, 25, i + (x * 0.01));
      else bEngine(ctx, c, t, phase2, x + o, y, 44, 26, i + (x * 0.01));
    }
  }

  /* ① 인터셉터급 (wasp / scorpion) — 단검처럼 뾰족한 돌격함 */
  function drawAlienDagger(ctx, c, t, phase2, kind) {
    var pulse = 0.6 + 0.4 * Math.sin(t * 6);
    /* 후방 추진부 */
    bEngine(ctx, c, t, phase2, 84, -23, 48, 28, 0);
    bEngine(ctx, c, t, phase2, 84, 23, 48, 28, 1);
    /* 쓸어올린 톱니 날개 */
    bPoly(ctx, [[10, -20], [56, -82], [128, -54], [88, -16], [48, -30]], mGrad(ctx, 0, -82, 0, -14, c.hi, c.hull, c.hull2, c.dark), OUT_C, 2.6);
    bPoly(ctx, [[10, 20], [56, 82], [128, 54], [88, 16], [48, 30]], mGrad(ctx, 0, 14, 0, 82, c.dark, c.hull2, c.hull, c.hi), OUT_C, 2.6);
    bWingEdge(ctx, [[24, -28], [62, -72], [122, -52]], c, 0.86);
    bWingEdge(ctx, [[24, 28], [62, 72], [122, 52]], c, 0.86);
    /* 날개 보조 톱니 */
    bPoly(ctx, [[84, -54], [147, -66], [126, -42], [94, -36]], c.hull2, OUT_C, 2);
    bPoly(ctx, [[84, 54], [147, 66], [126, 42], [94, 36]], c.hull2, OUT_C, 2);
    /* 단검 주선체 */
    bPoly(ctx, [[-154, 0], [-112, -22], [-30, -39], [28, -40], [86, -24], [126, 0], [86, 24], [28, 40], [-30, 39], [-112, 22]],
      mGrad(ctx, 0, -42, 0, 42, c.hi, c.hull, c.hull2, c.dark), OUT_C, 3.2);
    /* 장갑 패널·스파인 */
    bPanel(ctx, -84, -25, 58, 17, c, 0.26); bPanel(ctx, 8, 6, 64, 15, c, 0.24);
    bPoly(ctx, [[-70, -36], [-18, -46], [38, -36], [30, -28], [-24, -35], [-64, -27]], c.hi, OUT_C, 1.8);
    bPoly(ctx, [[-56, 34], [-8, 42], [42, 32], [34, 25], [-12, 33], [-50, 26]], c.hull2, OUT_C, 1.8);
    bRivets(ctx, -62, -31, 30, -32, 6, 'rgba(6,10,18,0.85)');
    bRivets(ctx, -44, 29, 32, 27, 5, 'rgba(6,10,18,0.85)');
    /* 전방 충각 블레이드 */
    bPoly(ctx, [[-146, -7], [-194, 0], [-154, 6], [-144, 0]], mGrad(ctx, -194, 0, -144, 0, c.hi, c.hull2), OUT_C, 2);
    bLine(ctx, [[-138, 0], [-188, 0]], c.accent, 2.6, 0.95);
    /* 에너지 도관 */
    bLine(ctx, [[-102, -8], [-25, -11], [44, -18], [96, -12]], c.glow, 3.2, 0.78 * pulse);
    bLine(ctx, [[-102, 8], [-25, 11], [44, 18], [96, 12]], c.accent, 2.4, 0.82);
    bLine(ctx, [[-32, -38], [-25, -12]], c.accent, 2.2, 0.8); bLine(ctx, [[-32, 38], [-25, 12]], c.accent, 2.2, 0.8);
    /* 전방 포탑 2기 + 상부 미사일 랙 */
    bGun(ctx, c, t, -46, -24, Math.PI + 0.12 + Math.sin(t * 1.6) * 0.08, 0.72, true, 0.4 + 0.4 * pulse);
    bGun(ctx, c, t, 44, 25, Math.PI - 0.10 + Math.sin(t * 1.3 + 1) * 0.08, 0.68, false, 0.3);
    if (kind === 'scorpion') {
      bPoly(ctx, [[24, -46], [92, -52], [110, -30], [48, -31]], c.dark, c.accent, 2);
      for (var mi = 0; mi < 3; mi++) { bPoly(ctx, [[32 + mi * 20, -44], [49 + mi * 20, -46], [53 + mi * 20, -35], [36 + mi * 20, -33]], c.accent, OUT_C, 1.3); }
    } else {
      bLine(ctx, [[18, -46], [82, -47]], c.hi, 2.2, 0.55);
      bPoly(ctx, [[52, -54], [80, -78], [90, -66], [66, -46]], c.hull2, OUT_C, 1.8);
    }
    bCore(ctx, -104, 0, 15, t, phase2, c);
    /* 꼬리 안정 날개 */
    bPoly(ctx, [[104, -14], [144, -30], [132, -10], [110, -6]], c.hull2, OUT_C, 1.8);
    bPoly(ctx, [[104, 14], [144, 30], [132, 10], [110, 6]], c.hull2, OUT_C, 1.8);
  }

  /* ② 탈론급 (falcon) — 앞으로 뻗은 낫날개와 쌍 플라즈마 창 */
  function drawAlienTalon(ctx, c, t, phase2) {
    var pulse = 0.6 + 0.4 * Math.sin(t * 5);
    bEngine(ctx, c, t, phase2, 104, -25, 48, 30, 0);
    bEngine(ctx, c, t, phase2, 104, 25, 48, 30, 1);
    /* 거대한 낫날개 */
    bPoly(ctx, [[-14, -24], [55, -116], [168, -60], [112, -12], [62, -34]], mGrad(ctx, 0, -116, 0, -12, c.hi, c.hull, c.hull2, c.dark), OUT_C, 2.7);
    bPoly(ctx, [[-14, 24], [55, 116], [168, 60], [112, 12], [62, 34]], mGrad(ctx, 0, 12, 0, 116, c.dark, c.hull2, c.hull, c.hi), OUT_C, 2.7);
    bWingEdge(ctx, [[4, -32], [62, -105], [160, -58]], c, 0.9);
    bWingEdge(ctx, [[4, 32], [62, 105], [160, 58]], c, 0.9);
    /* 위쪽 수직 꼬리 날개 */
    bPoly(ctx, [[18, -30], [68, -120], [112, -108], [86, -34]], c.hull2, OUT_C, 2);
    /* 갈라진 앞급강 */
    bPoly(ctx, [[-168, -8], [-132, 0], [-168, 8], [-110, 30], [-18, -42], [78, -32], [136, -10], [140, 0], [136, 10], [78, 32], [-18, 42], [-110, -30]],
      mGrad(ctx, 0, -44, 0, 44, c.hi, c.hull, c.hull2, c.dark), OUT_C, 3.2);
    bPoly(ctx, [[-174, -6], [-128, -1], [-156, 0]], c.hi, OUT_C, 1.8);
    bPoly(ctx, [[-174, 6], [-128, 1], [-156, 0]], c.hi, OUT_C, 1.8);
    /* 장갑 패널과 등뼈 */
    bPanel(ctx, -82, -25, 72, 20, c, 0.28); bPanel(ctx, 2, 4, 72, 18, c, 0.24);
    bPoly(ctx, [[-54, -40], [4, -47], [60, -33], [48, -26], [-4, -37], [-48, -31]], c.hi, OUT_C, 1.8);
    bRivets(ctx, -44, -35, 44, -30, 6);
    /* 쌍 플라즈마 창 — 앞으로 길게 뻗은 발사 레일 */
    [-1, 1].forEach(function (side, si) {
      var yy = side * 27;
      bPoly(ctx, [[-42, yy - 5], [-134, yy - 3], [-190, yy], [-134, yy + 3], [-42, yy + 5]], c.dark, OUT_C, 2);
      bLine(ctx, [[-54, yy - 2], [-166, yy]], c.accent, 2.4, 0.90);
      bLine(ctx, [[-160, yy], [-202, yy]], c.glow, 4.2, 0.55 + 0.30 * pulse);
      glow(ctx, -196, yy, 14 + 6 * pulse, c.glow, 0.55 + 0.25 * pulse);
    });
    /* 상·하 포탑 */
    bGun(ctx, c, t, 26, -29, Math.PI + Math.sin(t * 1.4) * 0.10, 0.74, true, 0.5 + 0.4 * pulse);
    bGun(ctx, c, t, 76, 31, Math.PI - 0.15, 0.66, false, 0.3);
    /* 도관 */
    bLine(ctx, [[-96, -13], [-22, -17], [46, -24], [108, -14]], c.glow, 3.3, 0.78 * pulse);
    bLine(ctx, [[-96, 13], [-22, 17], [46, 24], [108, 14]], c.accent, 2.5, 0.84);
    bCore(ctx, -50, 0, 16, t, phase2, c);
    /* 뒤쪽 지느러미 */
    bPoly(ctx, [[112, -10], [150, -22], [142, -4], [118, -2]], c.hull2, OUT_C, 1.6);
    bPoly(ctx, [[112, 10], [150, 22], [142, 4], [118, 2]], c.hull2, OUT_C, 1.6);
  }

  /* ③ 팬텀급 (specter) — 다이아몬드 스텔스 쐐기함 */
  function drawAlienPhantom(ctx, c, t, phase2) {
    var pulse = 0.6 + 0.4 * Math.sin(t * 5.5);
    bEngine(ctx, c, t, phase2, 118, -20, 44, 25, 0);
    bEngine(ctx, c, t, phase2, 118, 20, 44, 25, 1);
    /* 위·아래로 뻗은 톱니 블레이드 날개 */
    bPoly(ctx, [[-32, -27], [30, -94], [140, -55], [80, -17], [34, -35]], mGrad(ctx, 0, -94, 0, -15, c.hi, c.hull, c.hull2, c.dark), OUT_C, 2.6);
    bPoly(ctx, [[-32, 27], [30, 94], [140, 55], [80, 17], [34, 35]], mGrad(ctx, 0, 15, 0, 94, c.dark, c.hull2, c.hull, c.hi), OUT_C, 2.6);
    bPoly(ctx, [[80, -55], [146, -72], [126, -48], [94, -40]], c.hull2, OUT_C, 1.8);
    bPoly(ctx, [[80, 55], [146, 72], [126, 48], [94, 40]], c.hull2, OUT_C, 1.8);
    bWingEdge(ctx, [[-22, -32], [34, -86], [136, -54]], c, 0.86);
    bWingEdge(ctx, [[-22, 32], [34, 86], [136, 54]], c, 0.86);
    /* 다이아몬드 쐐기 주선체 */
    bPoly(ctx, [[-178, 0], [-102, -26], [-20, -47], [64, -43], [132, -16], [166, 0], [132, 16], [64, 43], [-20, 47], [-102, 26]],
      mGrad(ctx, 0, -47, 0, 47, c.hi, c.hull, c.hull2, c.dark), OUT_C, 3.2);
    /* 전방 스텔스 노즈 블레이드 */
    bPoly(ctx, [[-174, 0], [-114, -9], [-78, 0], [-114, 9]], c.hi, OUT_C, 1.8);
    bLine(ctx, [[-170, 0], [-82, 0]], c.accent, 2.4, 0.95);
    /* 각진 스텔스 패널 */
    bPanel(ctx, -64, -30, 62, 22, c, 0.3); bPanel(ctx, 10, 10, 70, 20, c, 0.24);
    bPoly(ctx, [[-24, -42], [20, -46], [58, -28], [42, -23], [8, -36], [-16, -33]], c.hi, OUT_C, 1.7);
    bRivets(ctx, -12, -35, 46, -25, 5);
    /* 꼬리 갈라진 쌍동 추진돌기 */
    bPoly(ctx, [[130, -13], [194, -24], [176, -8], [146, -4]], c.hull2, OUT_C, 1.8);
    bPoly(ctx, [[130, 13], [194, 24], [176, 8], [146, 4]], c.hull2, OUT_C, 1.8);
    /* 은은한 에너지 위상 도관 */
    bLine(ctx, [[-100, -12], [-20, -22], [58, -18], [126, -8]], c.glow, 3.0, 0.75 * pulse);
    bLine(ctx, [[-100, 12], [-20, 22], [58, 18], [126, 8]], c.accent, 2.2, 0.8);
    bLine(ctx, [[0, -44], [0, -20]], c.accent, 2.0, 0.7);
    bLine(ctx, [[0, 44], [0, 20]], c.accent, 2.0, 0.7);
    /* 소형 회전 포탑 2기 */
    bGun(ctx, c, t, -48, 23, Math.PI - 0.12 + Math.sin(t * 1.5) * 0.07, 0.64, false, 0.35);
    bGun(ctx, c, t, 52, -24, Math.PI + 0.10, 0.68, true, 0.4 + 0.3 * pulse);
    bCore(ctx, 2, 0, 17, t, phase2, c);
  }

  /* ④ 드레드노트급 (dread) — 두툼한 각진 장갑함 + 척추 레일 캐논 */
  function drawAlienDread(ctx, c, t, phase2) {
    var pulse = 0.58 + 0.42 * Math.sin(t * 5.2);
    bEngine(ctx, c, t, phase2, 190, -42, 52, 32, 0);
    bEngine(ctx, c, t, phase2, 208, 0, 58, 36, 1);
    bEngine(ctx, c, t, phase2, 190, 42, 52, 32, 2);
    /* 상·하로 뻗은 대형 톱니 블레이드 날개 */
    bPoly(ctx, [[-36, -64], [32, -144], [156, -118], [216, -58], [118, -52], [44, -74]], mGrad(ctx, 0, -144, 0, -50, c.hi, c.hull, c.hull2, c.dark), OUT_C, 2.8);
    bPoly(ctx, [[-36, 64], [32, 144], [156, 118], [216, 58], [118, 52], [44, 74]], mGrad(ctx, 0, 50, 0, 144, c.dark, c.hull2, c.hull, c.hi), OUT_C, 2.8);
    bWingEdge(ctx, [[-22, -72], [36, -134], [152, -112]], c, 0.9);
    bWingEdge(ctx, [[-22, 72], [36, 134], [152, 112]], c, 0.9);
    /* 측면 포드/미사일 랙 */
    bPoly(ctx, [[118, -54], [196, -72], [186, -44], [128, -34]], c.dark, OUT_C, 2);
    bPoly(ctx, [[118, 54], [196, 72], [186, 44], [128, 34]], c.dark, OUT_C, 2);
    /* 메인 장갑 선체 (각진 12각) */
    bPoly(ctx, [[-214, -8], [-168, -68], [-58, -88], [78, -78], [178, -46], [220, 0], [178, 46], [78, 78], [-58, 88], [-168, 68], [-214, 8]],
      mGrad(ctx, 0, -90, 0, 90, c.hi, c.hull, c.hull2, c.dark), OUT_C, 3.4);
    /* 상부 함교 장갑탑 */
    bPoly(ctx, [[-106, -86], [-46, -132], [58, -126], [104, -84], [62, -72], [-44, -76]], mGrad(ctx, 0, -132, 0, -72, c.hi, c.hull, c.hull2), OUT_C, 2.6);
    bPoly(ctx, [[-64, -116], [-20, -122], [40, -114], [24, -95], [-44, -98]], c.glass, '#07101c', 2);
    bLine(ctx, [[-58, -108], [-18, -113], [34, -106]], '#ffffff', 1.6, 0.55);
    /* 하부 용골·격납고 */
    bPoly(ctx, [[-124, 82], [-60, 124], [46, 126], [116, 84], [34, 72], [-48, 76]], mGrad(ctx, 0, 72, 0, 126, c.hull2, c.hull, c.dark), OUT_C, 2.6);
    bLine(ctx, [[-52, 104], [34, 109]], c.glow, 5, 0.65 + 0.25 * pulse);
    /* 장갑 스파인 판금 5겹 */
    for (var i = 0; i < 4; i++) {
      var sx = -108 + i * 58;
      bPoly(ctx, [[sx, -60], [sx + 38, -70], [sx + 56, -44], [sx + 12, -36]], i % 2 ? c.hi : c.hull, OUT_C, 1.8);
      bPoly(ctx, [[sx, 60], [sx + 38, 70], [sx + 56, 44], [sx + 12, 36]], i % 2 ? c.hull2 : c.dark, OUT_C, 1.8);
      mRivet(ctx, sx + 22, -55, 1.5); mRivet(ctx, sx + 36, 58, 1.5);
    }
    bPanel(ctx, -130, -30, 64, 52, c, 0.28); bPanel(ctx, 16, -40, 72, 50, c, 0.25);
    bPanel(ctx, 96, -26, 66, 42, c, 0.24);
    mHazard(ctx, -140, 24, 68, 9, c.accent, '#0a0e16'); mHazard(ctx, 56, -34, 74, 9, c.accent, '#0a0e16');
    /* 전방 척추 레일 캐논 — 두 갈래 레일 사이 발광 플라즈마 */
    bPoly(ctx, [[-146, -26], [-244, -16], [-262, -7], [-152, -8]], mGrad(ctx, 0, -26, 0, -6, c.hi, c.hull2, c.dark), OUT_C, 2.4);
    bPoly(ctx, [[-146, 26], [-244, 16], [-262, 7], [-152, 8]], mGrad(ctx, 0, 6, 0, 26, c.dark, c.hull2, c.hi), OUT_C, 2.4);
    bLine(ctx, [[-236, -6], [-226, -0], [-236, 6]], c.accent, 2.8, 0.95);
    glow(ctx, -190, 0, 20 + 6 * pulse, c.glow, 0.55 + 0.25 * pulse);
    bLine(ctx, [[-170, 0], [-256, 0]], c.glow, 4.2, 0.78 + 0.16 * pulse);
    /* 중장갑 포탑 3기 (쌍열) */
    bGun(ctx, c, t, -62, -42, Math.PI + Math.sin(t * 1.4) * 0.09, 0.95, true, 0.5 + 0.3 * pulse);
    bGun(ctx, c, t, 82, 32, Math.PI - 0.12 + Math.sin(t * 1.1 + 1) * 0.08, 0.90, true, 0.42);
    bGun(ctx, c, t, -118, 42, Math.PI - 0.06, 0.78, false, 0.3);
    /* 발광 도관 */
    bLine(ctx, [[-142, -13], [-66, -14], [20, -22], [116, -18], [170, -8]], c.glow, 3.4, 0.78 * pulse);
    bLine(ctx, [[-142, 13], [-66, 14], [20, 22], [116, 18], [170, 8]], c.accent, 2.7, 0.85);
    bCore(ctx, -22, -8, 20, t, phase2, c);
  }

  /* ⑤ 리버급 (wyvern) — 뾰족한 이중 충각과 톱니 날개의 중형 공격함 */
  function drawAlienReaver(ctx, c, t, phase2) {
    var pulse = 0.6 + 0.4 * Math.sin(t * 5.4);
    bEngine(ctx, c, t, phase2, 166, -44, 50, 31, 0);
    bEngine(ctx, c, t, phase2, 166, 44, 50, 31, 1);
    /* 거대한 위·아래 낫날개 */
    bPoly(ctx, [[4, -30], [72, -128], [184, -100], [216, -42], [122, -42], [54, -27]], mGrad(ctx, 0, -128, 0, -26, c.hi, c.hull, c.hull2, c.dark), OUT_C, 2.8);
    bPoly(ctx, [[4, 30], [72, 128], [184, 100], [216, 42], [122, 42], [54, 27]], mGrad(ctx, 0, 26, 0, 128, c.dark, c.hull2, c.hull, c.hi), OUT_C, 2.8);
    bWingEdge(ctx, [[14, -38], [76, -118], [178, -96]], c, 0.9);
    bWingEdge(ctx, [[14, 38], [76, 118], [178, 96]], c, 0.9);
    /* 메인 쐐기 선체 */
    bPoly(ctx, [[-208, 0], [-162, -30], [-58, -53], [48, -52], [134, -31], [204, 0], [134, 31], [48, 52], [-58, 53], [-162, 30]],
      mGrad(ctx, 0, -54, 0, 54, c.hi, c.hull, c.hull2, c.dark), OUT_C, 3.4);
    /* 이중 앞 충각 (뱀 머리가 아니라 뾰족한 집게 돌기) */
    bPoly(ctx, [[-202, -24], [-282, -64], [-204, -8], [-146, -18]], mGrad(ctx, 0, -64, 0, -8, c.hi, c.hull2, c.dark), OUT_C, 2.5);
    bPoly(ctx, [[-202, 24], [-282, 64], [-204, 8], [-146, 18]], mGrad(ctx, 0, 8, 0, 64, c.dark, c.hull2, c.hi), OUT_C, 2.5);
    bLine(ctx, [[-204, -12], [-274, -58]], c.accent, 2.8, 0.95);
    bLine(ctx, [[-204, 12], [-274, 58]], c.accent, 2.8, 0.95);
    bLine(ctx, [[-144, 0], [-226, 0]], c.glow, 4.4, 0.68 + 0.2 * pulse);
    /* 분절 척추 장갑판 4쌍 */
    for (var i = 0; i < 4; i++) {
      var sx = -118 + i * 57;
      bPoly(ctx, [[sx, -32 - i * 2], [sx + 38, -45 - i * 1.5], [sx + 58, -26], [sx + 14, -20]], i % 2 ? c.hi : c.hull, OUT_C, 1.9);
      bPoly(ctx, [[sx, 32 + i * 2], [sx + 38, 45 + i * 1.5], [sx + 58, 26], [sx + 14, 20]], i % 2 ? c.hull2 : c.dark, OUT_C, 1.9);
      bRivets(ctx, sx + 18, -30 - i * 2, sx + 40, -25, 2);
    }
    bPanel(ctx, -108, -20, 70, 38, c, 0.26); bPanel(ctx, 20, -26, 70, 50, c, 0.24);
    mHazard(ctx, 90, -22, 68, 9, c.accent, '#0a0e16');
    /* 포탑 3기 */
    bGun(ctx, c, t, -70, -38, Math.PI + Math.sin(t * 1.4) * 0.08, 0.86, true, 0.45 + 0.3 * pulse);
    bGun(ctx, c, t, 38, 39, Math.PI - 0.10, 0.82, true, 0.4);
    bGun(ctx, c, t, 118, -28, Math.PI + 0.12, 0.72, false, 0.3);
    /* 미사일 포드 (측면) */
    bPoly(ctx, [[70, 18], [138, 28], [128, 47], [62, 37]], c.dark, OUT_C, 2);
    for (var mj = 0; mj < 3; mj++) { bPoly(ctx, [[78 + mj * 17, 24 + mj * 2], [90 + mj * 17, 26 + mj * 2], [88 + mj * 17, 38 + mj * 2], [76 + mj * 17, 36 + mj * 2]], c.accent, OUT_C, 1.2); }
    /* 도관 */
    bLine(ctx, [[-150, -14], [-68, -13], [36, -18], [126, -12], [178, -4]], c.glow, 3.2, 0.78 * pulse);
    bLine(ctx, [[-150, 14], [-68, 13], [36, 18], [126, 12], [178, 4]], c.accent, 2.6, 0.84);
    bCore(ctx, -96, 0, 18, t, phase2, c);
    /* 꼬리 수직 블레이드 */
    bPoly(ctx, [[132, -17], [188, -40], [166, -12], [144, -7]], c.hull2, OUT_C, 1.8);
    bPoly(ctx, [[132, 17], [188, 40], [166, 12], [144, 7]], c.hull2, OUT_C, 1.8);
  }

  /* ⑥ 항공요새급 (fortress) — 거대 다층 외계 모함 */
  function drawAlienFortress(ctx, c, t, phase2) {
    var pulse = 0.58 + 0.42 * Math.sin(t * 4.8);
    /* 3기 메인 엔진 + 2기 보조 엔진 */
    bEngine(ctx, c, t, phase2, 344, -70, 58, 38, 0);
    bEngine(ctx, c, t, phase2, 370, 0, 66, 44, 1);
    bEngine(ctx, c, t, phase2, 344, 70, 58, 38, 2);
    bEngine(ctx, c, t, phase2, 286, -104, 42, 26, 3);
    bEngine(ctx, c, t, phase2, 286, 104, 42, 26, 4);
    /* 거대한 위·아래 쓸어올린 톱니 날개 */
    bPoly(ctx, [[-84, -92], [18, -222], [188, -206], [296, -118], [190, -84], [60, -96]], mGrad(ctx, 0, -222, 0, -82, c.hi, c.hull, c.hull2, c.dark), OUT_C, 3.1);
    bPoly(ctx, [[-84, 92], [18, 222], [188, 206], [296, 118], [190, 84], [60, 96]], mGrad(ctx, 0, 82, 0, 222, c.dark, c.hull2, c.hull, c.hi), OUT_C, 3.1);
    bWingEdge(ctx, [[-70, -104], [22, -210], [184, -198]], c, 0.92);
    bWingEdge(ctx, [[-70, 104], [22, 210], [184, 198]], c, 0.92);
    bPoly(ctx, [[168, -114], [280, -156], [250, -104], [196, -86]], c.hull2, OUT_C, 2.3);
    bPoly(ctx, [[168, 114], [280, 156], [250, 104], [196, 86]], c.hull2, OUT_C, 2.3);
    /* 다층 메인 선체 */
    bPoly(ctx, [[-332, -28], [-280, -106], [-86, -134], [64, -126], [244, -88], [330, -24], [362, 0], [330, 24], [244, 88], [64, 126], [-86, 134], [-280, 106], [-332, 28]],
      mGrad(ctx, 0, -136, 0, 136, c.hi, c.hull, c.hull2, c.dark), OUT_C, 3.8);
    /* 상부 사령탑 */
    bPoly(ctx, [[-146, -134], [-80, -208], [40, -214], [106, -162], [76, -126], [-44, -124]], mGrad(ctx, 0, -214, 0, -124, c.hi, c.hull, c.hull2), OUT_C, 2.8);
    bPoly(ctx, [[-96, -184], [-42, -194], [42, -182], [22, -154], [-68, -160]], c.glass, '#07101c', 2.2);
    bLine(ctx, [[-88, -174], [-40, -182], [34, -172]], '#ffffff', 1.8, 0.58);
    bLine(ctx, [[-4, -212], [-4, -248]], c.hi, 3.2, 0.9);
    glow(ctx, -4, -250, 12, c.accent, (Math.sin(t * 6) > 0 ? 0.9 : 0.3));
    /* 하부 격납고 용골 */
    bPoly(ctx, [[-164, 128], [-68, 204], [42, 216], [126, 176], [76, 128], [-32, 118]], mGrad(ctx, 0, 118, 0, 216, c.hull2, c.hull, c.dark), OUT_C, 2.8);
    bPoly(ctx, [[-62, 174], [26, 188], [74, 164], [30, 148], [-40, 152]], '#080c16', c.accent, 2.4);
    bLine(ctx, [[-42, 164], [30, 172]], c.glow, 8, 0.55 + 0.25 * pulse);
    /* 장갑 스파인 판금 6쌍 */
    for (var i = 0; i < 6; i++) {
      var sx = -210 + i * 62;
      bPoly(ctx, [[sx, -96 + Math.abs(i - 2.5) * 5], [sx + 42, -106 + Math.abs(i - 2.5) * 3], [sx + 64, -66], [sx + 16, -56]], i % 2 ? c.hi : c.hull, OUT_C, 2.0);
      bPoly(ctx, [[sx, 96 - Math.abs(i - 2.5) * 5], [sx + 42, 106 - Math.abs(i - 2.5) * 3], [sx + 64, 66], [sx + 16, 56]], i % 2 ? c.hull2 : c.dark, OUT_C, 2.0);
      mRivet(ctx, sx + 24, -84, 1.7); mRivet(ctx, sx + 24, 82, 1.7);
    }
    bPanel(ctx, -246, -48, 92, 88, c, 0.28); bPanel(ctx, -106, -54, 96, 92, c, 0.26); bPanel(ctx, 62, -46, 105, 82, c, 0.25);
    mHazard(ctx, -264, 38, 108, 12, c.accent, '#0a0e16'); mHazard(ctx, 146, -38, 108, 12, c.accent, '#0a0e16');
    /* 전방 레일 캐논 2문 — 거대한 집게 대포 */
    bPoly(ctx, [[-258, -34], [-390, -20], [-412, -8], [-264, -10]], mGrad(ctx, 0, -34, 0, -8, c.hi, c.hull2, c.dark), OUT_C, 2.7);
    bPoly(ctx, [[-258, 34], [-390, 20], [-412, 8], [-264, 10]], mGrad(ctx, 0, 8, 0, 34, c.dark, c.hull2, c.hi), OUT_C, 2.7);
    bLine(ctx, [[-376, -8], [-406, -4], [-376, 0]], c.accent, 3.0, 0.95);
    glow(ctx, -310, 0, 30 + 8 * pulse, c.glow, 0.55 + 0.25 * pulse);
    bLine(ctx, [[-270, 0], [-404, 0]], c.glow, 5.5, 0.76 + 0.16 * pulse);
    /* 중장갑 포탑 5기 */
    bGun(ctx, c, t, -196, -58, Math.PI + Math.sin(t * 1.3) * 0.08, 1.05, true, 0.5 + 0.3 * pulse);
    bGun(ctx, c, t, -36, -76, Math.PI + Math.sin(t * 1.1 + 0.6) * 0.08, 1.12, true, 0.55);
    bGun(ctx, c, t, 146, -46, Math.PI + 0.10, 0.98, true, 0.4);
    bGun(ctx, c, t, -138, 66, Math.PI - 0.08, 0.95, true, 0.42);
    bGun(ctx, c, t, 56, 62, Math.PI - 0.12 + Math.sin(t * 1.5) * 0.07, 1.0, true, 0.46 + 0.25 * pulse);
    /* 에너지 도관 네트워크 */
    bLine(ctx, [[-222, -16], [-120, -18], [-42, -26], [93, -22], [240, -12], [318, -6]], c.glow, 4.0, 0.78 * pulse);
    bLine(ctx, [[-222, 16], [-120, 18], [-42, 26], [93, 22], [240, 12], [318, 6]], c.accent, 3.0, 0.86);
    bLine(ctx, [[-120, -18], [-120, -104]], c.accent, 2.2, 0.75); bLine(ctx, [[-120, 18], [-120, 100]], c.accent, 2.2, 0.75);
    bLine(ctx, [[93, -22], [93, -92]], c.accent, 2.2, 0.75); bLine(ctx, [[93, 22], [93, 86]], c.accent, 2.2, 0.75);
    /* 실드 이미터 3기 (코어 반응로) */
    bCore(ctx, -24, -12, 24, t, phase2, c);
    bCore(ctx, -152, 0, 16, t, phase2, c);
    bCore(ctx, 128, -4, 17, t, phase2, c);
    /* 외부 디플렉터 아크 */
    ctx.save(); ctx.globalAlpha = 0.38 + 0.18 * pulse; ctx.strokeStyle = c.glow; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.ellipse(0, 0, 356, 168, 0, -2.5, -0.65); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, 0, 356, 168, 0, 0.65, 2.5); ctx.stroke();
    ctx.restore();
  }

  function drawBossArt(ctx, b, t) {
    var def = b.def, kind = def.kind, c = def.col, s = bossArtScale(kind, def);
    var flash = b.hitFlash || 0, phase2 = b.phase >= 2;
    var enrPulse = 0.72 + 0.28 * Math.sin(t * 9);
    ctx.save();
    ctx.translate(b.x, b.y);
    /* ch13: 피격 순간 미세한 프레임 펀치 — 맞는 느낌을 살린다 (스틸 레인저 sr8 참고) */
    if ((b.hitPulse || 0) > 0) ctx.translate(-b.hitPulse * 3.4, Math.sin(t * 120) * b.hitPulse * 1.5);
    if ((b.gunGlow || 0) > 0) ctx.translate((b.gunGlow || 0) * 4 * (1 + 0.4 * Math.sin(t * 70)), 0);
    /* 격노(2페이즈) 진홍/호박 오라 — 외계 전함 반응로가 타오른다 */
    if (phase2) {
      glow(ctx, 0, 0, Math.max(b.hitRx, b.hitRy) * 2.8, 'rgba(255,64,28,1)', 0.25 * enrPulse);
      glow(ctx, 0, 0, Math.max(b.hitRx, b.hitRy) * 1.8, 'rgba(255,170,60,1)', 0.20 * enrPulse);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (var ea = 0; ea < 3; ea++) {
        ctx.strokeStyle = 'rgba(255,' + (110 + ea * 40) + ',60,' + (0.30 + 0.22 * enrPulse) + ')'; ctx.lineWidth = 3.8 - ea * 0.6; ctx.lineCap = 'round';
        var dirA = ea % 2 ? 1 : -1;
        ctx.beginPath(); ctx.ellipse(0, 0, b.hitRx * (1.08 + 0.06 * ea) + Math.sin(t * 6 + ea) * 7, b.hitRy * (1.10 + 0.06 * ea) + Math.sin(t * 5 + ea) * 5, t * 0.5 * dirA + ea * 1.3, 0, 2.1); ctx.stroke();
      }
      ctx.restore();
    }
    ctx.save(); ctx.scale(s, s);
    if (kind === 'wasp' || kind === 'scorpion') drawAlienDagger(ctx, c, t, phase2, kind);
    else if (kind === 'falcon') drawAlienTalon(ctx, c, t, phase2);
    else if (kind === 'specter') drawAlienPhantom(ctx, c, t, phase2);
    else if (kind === 'dread') drawAlienDread(ctx, c, t, phase2);
    else if (kind === 'wyvern') drawAlienReaver(ctx, c, t, phase2);
    else drawAlienFortress(ctx, c, t, phase2);
    if (flash > 0) {
      /* 충격 순간: 자함 전체를 덮는 하얀 타원 대신 코어 주변 부드러운 섬광만 */
      glow(ctx, 0, 0, kind === 'fortress' ? 230 : (kind === 'dread' || kind === 'wyvern' ? 150 : 105), '#ffe4b8', Math.min(0.34, flash * 0.34));
    }
    ctx.restore();
    /* 손상 상태 (HP 50% 아래): 그을음 + 불티 + 연쇄 폭발 예고 */
    if (b.hp < b.maxHp * 0.5) {
      ctx.save(); ctx.globalAlpha = 0.24 + 0.10 * Math.sin(t * 13);
      ctx.fillStyle = '#1a0c08';
      ctx.beginPath(); ctx.ellipse(-b.hitRx * 0.35, b.hitRy * 0.30, b.hitRx * 0.42, b.hitRy * 0.34, 0.3, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(b.hitRx * 0.30, -b.hitRy * 0.32, b.hitRx * 0.30, b.hitRy * 0.24, -0.2, 0, TAU); ctx.fill();
      ctx.restore();
      for (var spk = 0; spk < 5; spk++) {
        var phs = (t * 3.1 + spk * 0.37) % 1, sa2 = spk * 2.3 + Math.floor(t * 0.13) * 2.7;
        var sx2 = Math.cos(sa2) * b.hitRx * 0.75 * phs, sy2 = Math.sin(sa2) * b.hitRy * 0.75 * phs;
        glow(ctx, sx2, sy2, 18 * (1 - phs) + 6, '#ffb060', (1 - phs) * 0.75);
      }
    }
    ctx.restore();
    /* ch13: 피격 실루엣 번쩍임 — 흰·금색 실루엣이 보스 외형 전체에 확 번진다 (큰 보스는 면적을 고려해 강도를 줄임) */
    if ((b.hitT || 0) > 0) bossHitSilhouette(ctx, b, t, Math.min(1, b.hitT / 0.075) * clamp(150 / Math.max(60, Math.max(b.hitRx, b.hitRy)), 0.42, 1));
  }

  /* ch13: 보스 피격 실루엣 플래시 (스틸 레인저 보스 피격 연출 참고)
     같은 보스 외형을 임시 캔버스에 그대로 그린 뒤 source-in 으로 전부 밝은 금백색으로 치환하고,
     본 캔버스에 가산 합성(lighter)으로 얹는다 → 보스 종류(7종)와 무관하게 실제 외형 실루엣이 번쩍인다.
     금색이 먼저 1.055배로 깔리고 그 위에 흰 실루엣이 올라가 금색 테두리처럼 보인다. */
  var _bossFlashCv = null;
  function bossHitSilhouette(ctx, b, t, alpha) {
    if (!(alpha > 0) || !ctx || !canvas) return;
    var pw = (VIEW.pw || canvas.width) | 0, ph = (VIEW.ph || canvas.height) | 0;
    if (!pw || !ph) return;
    var cv = _bossFlashCv || (_bossFlashCv = document.createElement('canvas'));
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    var sc = cv.getContext('2d');
    var tr = ctx.getTransform();
    sc.setTransform(1, 0, 0, 1, 0, 0); sc.clearRect(0, 0, pw, ph);
    sc.setTransform(tr.a, tr.b, tr.c, tr.d, tr.e, tr.f);
    var def = b.def, kind = def.kind, c = def.col, s = bossArtScale(kind, def), p2 = b.phase >= 2;
    sc.save();
    sc.translate(b.x, b.y);
    sc.scale(s, s);
    if (kind === 'wasp' || kind === 'scorpion') drawAlienDagger(sc, c, t, p2, kind);
    else if (kind === 'falcon') drawAlienTalon(sc, c, t, p2);
    else if (kind === 'specter') drawAlienPhantom(sc, c, t, p2);
    else if (kind === 'dread') drawAlienDread(sc, c, t, p2);
    else if (kind === 'wyvern') drawAlienReaver(sc, c, t, p2);
    else drawAlienFortress(sc, c, t, p2);
    sc.restore();
    /* 그려진 픽셀을 전부 밝은 금백색으로 치환 (모양은 그대로, 색만 실루엣으로) */
    sc.setTransform(1, 0, 0, 1, 0, 0);
    sc.globalCompositeOperation = 'source-in';
    sc.fillStyle = 'rgb(255,246,214)';
    sc.fillRect(0, 0, pw, ph);
    sc.globalCompositeOperation = 'source-over';
    /* 본 캔버스에 가산 합성으로 얹기 — 금색이 살짝 넓게 깔리고 그 위에 흰 실루엣 */
    var cxPx = b.x * tr.a + tr.e, cyPx = b.y * tr.d + tr.f;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    ctx.save();
    ctx.globalAlpha = Math.min(0.85, alpha * 0.85);
    ctx.translate(cxPx, cyPx); ctx.scale(1.055, 1.055); ctx.translate(-cxPx, -cyPx);
    ctx.drawImage(cv, 0, 0);
    ctx.restore();
    ctx.globalAlpha = Math.min(1, alpha * 0.95);
    ctx.drawImage(cv, 0, 0);
    ctx.restore();
  }

  /* ═══════════════════════════════════════════════════════════════
     보급 아이템 v2 — 발광 링 · 회전 링 · 굵은 아이콘 · 라벨 칩
     1up(추가 잔기) · pow(무기 강화) · msl(미사일) · shd(실드) · medal(보너스 점수)
     ═══════════════════════════════════════════════════════════════ */
  var PICK_STYLE = {
    '1up': { c1: '#ffd0e0', c2: '#e02058', ring: '#ff6a96', plate: 'rgba(48,6,24,0.92)', chip: '+1UP' },
    pow:   { c1: '#fff3a8', c2: '#ffb02e', ring: '#ffe27a', plate: 'rgba(46,26,4,0.9)', chip: 'PWR' },
    msl:   { c1: '#ffd0a0', c2: '#ff6a1a', ring: '#ff9a3a', plate: 'rgba(44,18,4,0.9)', chip: 'MSL' },
    shd:   { c1: '#d8fbff', c2: '#1a9ad8', ring: '#5ae8ff', plate: 'rgba(4,30,48,0.9)', chip: 'SHD' },
    medal: { c1: '#fff6c0', c2: '#e8a010', ring: '#ffe27a', plate: 'rgba(48,32,4,0.9)', chip: '+300' }
  };
  function drawPickup(ctx, p, t) {
    if (p.type === 'hp') p.type = '1up';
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
    if (p.type === '1up') {
      /* 선명한 하트 + 작은 상승 화살표 — 추가 잔기(+1 UP) */
      ctx.save();
      ctx.beginPath(); ctx.moveTo(0, 10.5); ctx.bezierCurveTo(-14, 1.5, -12.5, -11, -4.6, -11); ctx.bezierCurveTo(-1.2, -11, 0, -6.5, 0, -4.2); ctx.bezierCurveTo(0, -6.5, 1.2, -11, 4.6, -11); ctx.bezierCurveTo(12.5, -11, 14, 1.5, 0, 10.5); ctx.closePath();
      var hg2 = ctx.createLinearGradient(0, -11, 0, 11); hg2.addColorStop(0, '#ffffff'); hg2.addColorStop(0.5, '#ffd0dc'); hg2.addColorStop(1, '#ff7aa0');
      ctx.fillStyle = hg2; ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = '#b01038'; ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(-4, -1.5); ctx.lineTo(-1.6, -1.5); ctx.lineTo(-1.6, 4); ctx.lineTo(1.6, 4); ctx.lineTo(1.6, -1.5); ctx.lineTo(4, -1.5); ctx.closePath(); ctx.fill();
      ctx.restore();
    } else if (p.type === 'pow') {
      ctx.fillStyle = '#fffbe0';
      ctx.beginPath(); ctx.moveTo(2, -12); ctx.lineTo(-8, 2); ctx.lineTo(-1, 2); ctx.lineTo(-3, 12); ctx.lineTo(8, -2); ctx.lineTo(1, -2); ctx.closePath(); ctx.fill();
    } else if (p.type === 'msl') {
      ctx.save(); ctx.rotate(-0.55);
      ctx.fillStyle = '#fff2d0'; rr(ctx, -9, -3.6, 18, 7.2, 3.6); ctx.fill();
      ctx.fillStyle = '#ffd27a'; ctx.beginPath(); ctx.moveTo(9, -3.6); ctx.lineTo(14, 0); ctx.lineTo(9, 3.6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ff7a3a'; ctx.beginPath(); ctx.moveTo(-9, -3.6); ctx.lineTo(-13, -7); ctx.lineTo(-13, -1); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(-9, 3.6); ctx.lineTo(-13, 7); ctx.lineTo(-13, 1); ctx.closePath(); ctx.fill();
      ctx.restore();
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
  /* ch8: CSS 색(rgba/hex) 파싱·혼합 — 구름을 하늘색이 섞인 반투명 원경으로 낮추는 도우미 */
  function parseCssCol(s) {
    s = String(s || '').trim();
    var m = s.match(/^rgba?\(([^)]+)\)$/i);
    if (m) {
      var q = m[1].split(',').map(function (v) { return parseFloat(v); });
      return { r: q[0] || 0, g: q[1] || 0, b: q[2] || 0, a: q.length > 3 ? q[3] : 1 };
    }
    if (s.charAt(0) === '#') {
      var h = s.slice(1);
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      var n = parseInt(h.slice(0, 6), 16);
      if (!isNaN(n)) return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: 1 };
    }
    return { r: 255, g: 255, b: 255, a: 1 };
  }
  function mixCssCol(base, tint, t, alphaMul, alphaMax) {
    var a = parseCssCol(base), b = parseCssCol(tint);
    var r = Math.round(a.r + (b.r - a.r) * t), g = Math.round(a.g + (b.g - a.g) * t), bl = Math.round(a.b + (b.b - a.b) * t);
    var al = a.a * (alphaMul == null ? 1 : alphaMul);
    if (alphaMax != null) al = Math.min(alphaMax, al);
    return { r: r, g: g, b: bl, a: al, css: 'rgba(' + r + ',' + g + ',' + bl + ',' + al.toFixed(3) + ')' };
  }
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

  /* ── 구름 타일 (ch8: 원경 레이어 — 하늘색이 섞인 반투명 구름으로 낮춰 총알·기체와 분리) ── */
  function buildCloudTile(pal, seed) {
    var c = mkCanvas(TW, CT), x = c.getContext('2d');
    var rnd = mulberry32(seed * 17 + 9);
    /* 순백(#FFFFFF)을 pal.skyMid 쪽으로 30% 섞고 불투명도를 0.42~0.58 로 제한 */
    var bodyC = mixCssCol(pal.cloud, pal.skyMid, 0.30, 0.58, 0.58);
    var shadeC = mixCssCol(pal.cloudShade, pal.skyMid, 0.30, 0.85, 0.50);
    var hiC = mixCssCol(pal.cloud, pal.skyBot, 0.18, 0.34, 0.34);
    for (var i = 0; i < 10; i++) {
      var cx = 150 + i * (TW - 300) / 9 + (rnd() - 0.5) * 70;
      var cyy = 60 + rnd() * 130;
      var sc = 0.7 + rnd() * 0.95;
      /* 둥근 구름 뭉치 */
      var puffs = [[-58, 8, 34], [-24, -6, 42], [18, -12, 46], [56, 4, 36], [86, 12, 26], [0, 14, 40], [-40, 18, 28]];
      x.save();
      /* 아래쪽 그늘 베이스: 하늘색·따뜻한 회색이 섞인 부드러운 원경 음영 */
      x.fillStyle = shadeC.css;
      x.beginPath(); x.ellipse(cx + 8 * sc, cyy + 22 * sc, 86 * sc, 21 * sc, 0, 0, TAU); x.fill();
      /* 뭉게구름 본체: 한 개의 경로로 합쳐 겹침 구간의 알파가 누적되지 않게 한다 */
      x.fillStyle = bodyC.css;
      x.beginPath();
      for (var j = 0; j < puffs.length; j++) {
        x.moveTo(cx + (puffs[j][0] + puffs[j][2]) * sc, cyy + puffs[j][1] * sc);
        x.arc(cx + puffs[j][0] * sc, cyy + puffs[j][1] * sc, puffs[j][2] * sc, 0, TAU);
      }
      x.fill();
      /* 윗면 옅은 하늘빛 하이라이트 */
      x.fillStyle = hiC.css;
      x.beginPath(); x.ellipse(cx - 6 * sc, cyy - 20 * sc, 44 * sc, 16 * sc, -0.12, 0, TAU); x.fill();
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
    var camY = G.camY || 0;
    /* 세로 카메라: 상승하면 하늘이 깊어지고(위쪽 skyTop 확장), 하강하면 지평선 색이 위로 올라온다 */
    var sky = ctx.createLinearGradient(0, camY * 0.28, 0, H * 0.86 + camY * 0.12);
    sky.addColorStop(0, pal.skyTop); sky.addColorStop(0.56, pal.skyMid); sky.addColorStop(1, pal.skyBot);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    /* 별 */
    if (pal.stars > 0) {
      var rnd = mulberry32(G.stage.seed * 5 + 77);
      for (var i = 0; i < 90; i++) {
        var sx = rnd() * W, sy = rnd() * H * 0.52 + camY * 0.12, sr = 0.8 + rnd() * 1.8;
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
        var y0 = H * (0.12 + r * 0.07) + camY * 0.14, amp = H * 0.05, hgt = H * 0.16;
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
    var sx2 = pal.sunX * W, sy2 = pal.sunY * H + camY * 0.12, sr2 = pal.sunR * k;
    glow(ctx, sx2, sy2, sr2 * 4.2, pal.sunGlow, 0.9);
    var sg = ctx.createRadialGradient(sx2 - sr2 * 0.3, sy2 - sr2 * 0.3, sr2 * 0.1, sx2, sy2, sr2);
    sg.addColorStop(0, '#ffffff'); sg.addColorStop(0.55, pal.sun); sg.addColorStop(1, pal.sun);
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sx2, sy2, sr2, 0, TAU); ctx.fill();
    if (pal.stars > 0.5) { ctx.fillStyle = 'rgba(150,170,210,0.35)'; ctx.beginPath(); ctx.arc(sx2 - sr2 * 0.28, sy2 - sr2 * 0.2, sr2 * 0.18, 0, TAU); ctx.arc(sx2 + sr2 * 0.3, sy2 + sr2 * 0.22, sr2 * 0.13, 0, TAU); ctx.fill(); }
    /* 구름 */
    if (tiles && tiles.cloud) drawTileLayer(ctx, tiles.cloud, camX * 0.05, H * 0.50 - CT * k + camY * 0.10, CT * k);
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
    var camY = G.camY || 0, gBot = H - camY + 60;   /* world 좌표의 화면 바닥 아래까지 채운다 */
    var step = 28, x0 = Math.floor(camX / step) * step;
    ctx.save(); ctx.translate(0, camY);             /* 지면은 world 고정 — camY 와 함께 흐른다 */
    /* 지면 채우기 */
    ctx.beginPath(); ctx.moveTo(-20, gBot);
    for (var wx = x0; wx <= camX + W + step; wx += step) ctx.lineTo(wx - camX, groundY(wx));
    ctx.lineTo(W + 20, gBot); ctx.closePath();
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
    ctx.restore();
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
     입체 동굴 · 수직 상승/하강 동굴 (2026-12-27 ch6)
     세 가지 형태: 'down' 지하 동굴 · 'up' 상층 동굴 · 'flat' 수평 터널
     st.caves = [[x0, x1, kind], ...]

     ch6 핵심 — "진짜 수직 세계" + 세로 카메라(camY):
     · world 좌표에서 세로 이동량 shift(wx) 를 준다.
       - 'up'   : 접근 램프(1000px)를 따라 산비탈(cliff)이 world 위로 -0.88H 솟고,
                  동굴 통로는 world Y = [tunTop, tunBot] - 0.88H 에 놓인다.
                  카메라 camY(월드→화면: screenY = worldY + camY) 는 램프 진행에 따라
                  0 → +0.88H 로 올라간다. 화면상 통로 위치는 늘 [tunTop, tunBot] 이지만
                  협곡 바닥·강·나무·능선이 아래로 흘러내리며 사라진다 → 진짜로 올라간다.
       - 'down' : 지면이 갈라진 구덩이(pit)로 내려가고 지하 통로는 world Y = tun + 0.86H.
                  camY 는 0 → -0.86H 로 내려간다 → 지상 하늘이 위로 사라지고 암벽·수정·등불이 감싼다.
       - 'flat' : 기존 그대로 수평 지면 터널 (shift 0, camY 0).
     · 램프 구간은 '개활(open)' 이다 — up 은 천장 바위 없이 산비탈만, down 은 하늘 위로
       구덩이만 열린다. 천장·바닥 암벽이 있는 밀폐 통로는 d=1 인 안쪽 구간뿐.
     · 바위에 닿아도 즉사하지 않는다 — updatePlayer 가 통로 안으로 매끄럽게 튕겨낸다(불꽃만).
     · 입구/출구 안내: 개활 하늘의 큰 비콘 + 램프 위 쉐브론 + 절벽 입구 아치 표지.
     ═══════════════════════════════════════════════════════════════ */
  var CAVE_RAMP = 700;                     /* 수직 동굴 접근/탈출 대각 램프 폭 (px, ≥700) */
  var CAVE_RAMP_FLAT = 640;                /* 수평 터널 램프 폭 */
  var CAVE_MIN_GAP = 750;                  /* 동굴 사이 최소 개활 하늘 간격 */
  var CAVE_MIN_LEN = CAVE_RAMP * 2 + 1400; /* 2800 — 수직 동굴 최소 길이 (램프 2 + 통로 1400) */
  var CAVE_MIN_LEN_FLAT = CAVE_RAMP_FLAT * 2 + 200; /* 1480 */
  var CAVE_ARENA_PAD = 150;                /* 보스 아레나 화면(camMax) 왼쪽 150px 전에 동굴 종료 */
  var CAVE_UP_CEIL = 0.175;                /* 상층 동굴 천장 — 상단 HUD 슬림 스트립 아래 */
  var CAVE_UP_FLOOR = 0.785;               /* ch8: 상층 동굴 바닥 0.675 → 0.785 (통로 50% → 61%H, +22%) */
  var CAVE_DOWN_CEIL = 0.34;               /* ch8: 지하 동굴 천장 0.45 → 0.34 (통로 50.5% → 61.5%H, +22%) */
  var CAVE_DOWN_FLOOR = 0.955;             /* 지하 동굴 바닥 */
  var CAVE_FLAT_CEIL = 0.112;              /* ch8: 수평 터널 천장 0.225 → 0.112 (통로 +18~21%) */
  var CAVE_UP_LIFT = 0.88;                 /* ×H : 상층 동굴 world 상승량 (= camY 최대) */
  var CAVE_DOWN_DROP = 0.86;               /* ×H : 지하 동굴 world 하강량 (= |camY| 최대) */
  var CAVE_OPEN_TOP = 0.12;                /* 개활 하늘 상한 (화면 기준): H*0.12 + 26k — HUD 아래 */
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
  function caveRampOf(seg) { return caveKindOf(seg) === 'flat' ? CAVE_RAMP_FLAT : CAVE_RAMP; }
  function caveLiftOf(kind) { return kind === 'up' ? CAVE_UP_LIFT : (kind === 'down' ? CAVE_DOWN_DROP : 0); }
  /* 구간 안쪽 깊이 d (0 = 개활 경계, 1 = 밀폐 통로) */
  function caveDepthIn(seg, wx) {
    var R = caveRampOf(seg), x0 = seg[0], x1 = seg[1];
    var a = smoothstep(0, 1, (wx - x0) / R), b = smoothstep(0, 1, (x1 - wx) / R);
    return clamp(Math.min(a, b), 0, 1);
  }
  /* world y 이동량: up = -LIFT*H*d (위로), down = +DROP*H*d (아래로), flat = 0 */
  function caveShiftIn(seg, wx) {
    var kind = caveKindOf(seg);
    if (kind === 'flat') return 0;
    return (kind === 'up' ? -1 : 1) * caveLiftOf(kind) * VIEW.H * caveDepthIn(seg, wx);
  }
  /* 구간 하나 안에서의 기하 — 모두 world 좌표 (화면 y = world y + G.camY) */
  function caveGeomIn(seg, wx) {
    var kind = caveKindOf(seg), H = VIEW.H, k = VIEW.k;
    var d = caveDepthIn(seg, wx);
    var shift = (kind === 'flat') ? 0 : (kind === 'up' ? -1 : 1) * caveLiftOf(kind) * H * d;
    var tunTop, tunBot;
    if (kind === 'down') { tunTop = H * CAVE_DOWN_CEIL + caveWob(wx) * 0.5; tunBot = H * CAVE_DOWN_FLOOR; }
    else if (kind === 'up') { tunTop = H * CAVE_UP_CEIL + caveWob(wx) * 0.3; tunBot = H * CAVE_UP_FLOOR; }
    else { tunTop = H * CAVE_FLAT_CEIL + caveWob(wx); tunBot = groundY(wx); }
    var gy = groundY(wx), top, bot, ceil;
    if (kind === 'flat') {
      top = lerp(-24, tunTop, d); bot = gy; ceil = true;
    } else if (d >= 0.999) {
      /* 밀폐 통로: 천장·바닥 암벽 (world) */
      top = tunTop + shift; bot = tunBot + shift; ceil = true;
    } else {
      /* 개활 램프: 천장 바위 없음. 위쪽 한계는 화면 하늘 상한(openTop - camY) */
      ceil = false;
      top = H * CAVE_OPEN_TOP + 26 * k + shift;
      bot = lerp(gy, tunBot, d) + shift;
    }
    return { on: true, kind: kind, top: top, bot: bot, d: d, shift: shift, ceil: ceil, tunTop: tunTop, tunBot: tunBot };
  }
  /* 월드 x 의 동굴 기하 (구간 밖이면 on:false) */
  function caveGeomAt(wx) {
    var segs = caveSegs();
    for (var i = 0; i < segs.length; i++) {
      var s = segs[i];
      if (wx >= s[0] && wx <= s[1]) { var g = caveGeomIn(s, wx); g.si = i; g.seg = s; return g; }
    }
    return { on: false, kind: null, top: -999, bot: 99999, d: 0, shift: 0, ceil: false, si: -1, seg: null };
  }
  /* 월드 x 의 world 세로 이동량 (구간 밖 0) — camY 목표 = -shift */
  function caveShiftAt(wx) {
    var segs = caveSegs();
    for (var i = 0; i < segs.length; i++) { var s = segs[i]; if (wx >= s[0] && wx <= s[1]) return caveShiftIn(s, wx); }
    return 0;
  }
  function caveDepthAt(wx) { var g = caveGeomAt(wx); return g.on ? g.d : 0; }
  function caveKindAt(wx) { var g = caveGeomAt(wx); return g.on ? g.kind : null; }
  function caveTopY(wx) { var g = caveGeomAt(wx); return g.on ? g.top : -999; }
  function caveBotY(wx) { var g = caveGeomAt(wx); return g.on ? g.bot : 99999; }
  function caveCeilY(wx) { return caveTopY(wx); }
  function caveCeilFor(wx) { var y = caveTopY(wx); return y > 0 ? y : 0; }
  /* 지면: 동굴 안에서는 동굴 바닥(구간 밖은 지형 지면) */
  function floorYAt(wx) { var g = caveGeomAt(wx); return g.on ? g.bot : groundY(wx); }

  /* ── 표지 문구 ── */
  function caveEntryLabel(kind) {
    if (kind === 'down') return '▼ 아래로 하강 → 지하 동굴';
    if (kind === 'up') return '▲ 위로 상승 → 상층 동굴';
    return '수평 터널 진입';
  }
  function caveMouthLabel(kind, which) {
    if (which > 0) return kind === 'up' ? '출구 ▼ 아래로 하강' : (kind === 'down' ? '출구 ▲ 위로 상승' : '출구 ▶');
    return kind === 'up' ? '상층 동굴 진입' : (kind === 'down' ? '지하 동굴 진입' : '수평 터널');
  }
  function caveGuideX(seg) { return seg[0] - 220; }
  function caveMouthX(seg, which) {
    var kind = caveKindOf(seg);
    if (kind === 'flat') return which < 0 ? seg[0] + CAVE_RAMP_FLAT : seg[1] - CAVE_RAMP_FLAT;
    return which < 0 ? seg[0] + CAVE_RAMP : seg[1] - CAVE_RAMP;
  }

  /* ── 동굴 입구·출구 표지판 배치 정보 (검증용) ── */
  function caveSignsOf(segs) {
    var out = [];
    for (var i = 0; i < (segs || []).length; i++) {
      var s = segs[i], kd = caveKindOf(s);
      out.push({
        seg: s, kind: kd, guideX: caveGuideX(s), ramp: caveRampOf(s),
        entryX: caveMouthX(s, -1), exitX: caveMouthX(s, 1),
        entryLabel: caveMouthLabel(kd, -1), exitLabel: caveMouthLabel(kd, 1),
        guideLabel: caveEntryLabel(kd), lift: caveLiftOf(kd) * VIEW.H
      });
    }
    return out;
  }

  /* ── 공용 드로잉 헬퍼 ── */
  function chevron(ctx, x, y, dir, size, col, alpha) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = col; ctx.lineWidth = Math.max(3, size * 0.26); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x - size, y - dir * size * 0.5); ctx.lineTo(x, y + dir * size * 0.42); ctx.lineTo(x + size, y - dir * size * 0.5);
    ctx.stroke(); ctx.restore();
  }
  function chevronRight(ctx, x, y, size, col, alpha) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = col; ctx.lineWidth = Math.max(3, size * 0.26); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x - size * 0.5, y - size); ctx.lineTo(x + size * 0.42, y); ctx.lineTo(x - size * 0.5, y + size);
    ctx.stroke(); ctx.restore();
  }
  /* world y 에 고정된 지층 줄무늬 — camY 가 변해도 바위결이 함께 흐른다 */
  function strataLines(ctx, th, ax, bx, camX, cy, y0scr, y1scr, lw, alpha, sd, k) {
    var STEP = 46 * k;
    var i0 = Math.ceil((y0scr - cy) / STEP), i1 = Math.floor((y1scr - cy) / STEP);
    if (i1 < i0) return;
    ctx.save(); ctx.lineWidth = lw || 2.4; ctx.strokeStyle = th.strata; ctx.globalAlpha = alpha == null ? 1 : alpha;
    for (var li = i0; li <= i1; li++) {
      var sy = li * STEP + cy;
      ctx.beginPath();
      var first = true;
      for (var sx = ax - camX - 48; sx <= bx - camX + 48; sx += 48) {
        var wxs = sx + camX;
        var yy = sy + Math.sin(wxs * 0.011 + li * 1.7 + sd) * 5 * k + Math.sin(wxs * 0.027 + li) * 2 * k;
        if (first) { ctx.moveTo(sx, yy); first = false; } else ctx.lineTo(sx, yy);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ═══════════════════════════════════════════════════════════════
     입구 앞 안내 비콘 (개활 협곡 — 동굴이 화면에 들어오기 전부터)
     ═══════════════════════════════════════════════════════════════ */
  function drawCaveGuide(ctx, th, seg, camX, t) {
    var kind = caveKindOf(seg), x0 = seg[0];
    var gx = caveGuideX(seg);
    var sx = gx - camX;
    if (sx < -230 || sx > W + 230) return;
    var pf = G.player ? G.player.wx : 0;
    if (pf > x0 - 40) return;                       /* 입구에 도착하면 사라진다 */
    var H = VIEW.H, k = VIEW.k;
    var isDown = kind === 'down', isUp = kind === 'up';
    var col = isDown ? '#ff9a3a' : (isUp ? '#5ae0ff' : '#ffcf5a');
    var baseY = isUp ? H * 0.34 : H * 0.40;
    var pulse = 0.65 + 0.35 * Math.sin(t * 6);
    var kk = Math.max(0.8, k);
    ctx.save();
    glow(ctx, sx, baseY, 130 * kk, col, 0.30 * pulse);
    for (var i = 0; i < 3; i++) {
      var ph = ((t * 1.5 + i * 0.33) % 1);
      var off = (ph - 0.5) * 30 * kk;
      var al = clamp(1 - Math.abs(ph - 0.5) * 2.0, 0, 1);
      if (isUp) chevron(ctx, sx, baseY + (-1) * (56 * kk + off), -1, 15 * Math.max(0.85, k), col, 0.35 + 0.65 * al);
      else if (isDown) chevron(ctx, sx, baseY + (56 * kk + off), 1, 15 * Math.max(0.85, k), col, 0.35 + 0.65 * al);
      else chevronRight(ctx, sx + 58 * kk + off * 0.8, baseY, 14 * Math.max(0.85, k), col, 0.35 + 0.65 * al);
    }
    var label = caveEntryLabel(kind);
    var fs = Math.round(15 * Math.min(1.5, Math.max(0.95, k)));
    ctx.font = '900 ' + fs + 'px Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var tw = ctx.measureText(label).width + 28;
    var chipY = baseY - 26 * kk;
    ctx.fillStyle = 'rgba(8,12,24,0.88)'; rr(ctx, sx - tw / 2, chipY - fs * 0.85, tw, fs * 1.7, 10); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 2.5; rr(ctx, sx - tw / 2, chipY - fs * 0.85, tw, fs * 1.7, 10); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.fillText(label, sx, chipY + 1);
    ctx.setLineDash([10, 10]); ctx.lineDashOffset = -t * 60;
    ctx.strokeStyle = col; ctx.globalAlpha = 0.5; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(sx + tw / 2 + 6, chipY); ctx.lineTo(Math.min(sx + 200, x0 - camX - 6), chipY); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  /* ═══════════════════════════════════════════════════════════════
     램프 안내 — 산비탈/구덩이를 따라 움직이는 쉐브론 + 큰 표지판
     (world 에 고정 → camY 와 함께 화면을 흐른다. 입구에 닿으면 사라짐)
     ═══════════════════════════════════════════════════════════════ */
  function drawRampGuide(ctx, th, seg, camX, t) {
    var kind = caveKindOf(seg);
    if (kind === 'flat') return;
    var x0 = seg[0], R = CAVE_RAMP, camY = G.camY, k = VIEW.k, H = VIEW.H;
    var pf = G.player ? G.player.wx : 0;
    var isUp = kind === 'up', col = isUp ? '#5ae0ff' : '#ff9a3a';
    var mouthX = caveMouthX(seg, -1);
    var fade = clamp((mouthX + 20 - pf) / 140, 0, 1);
    if (fade <= 0.01) return;
    var kk = Math.max(0.9, k);
    /* 1) 램프 위 작은 쉐브론 5개 */
    for (var i = 0; i < 5; i++) {
      var u = 0.14 + i * 0.18;
      var wx = x0 + R * u;
      var sx = wx - camX;
      if (sx < -120 || sx > W + 120) continue;
      var gg = caveGeomIn(seg, wx);
      var by = gg.bot + camY;
      var ph = ((t * 1.25 + i * 0.22) % 1);
      var off = Math.sin(ph * Math.PI) * 16 * kk;
      var yy = isUp ? (by - 44 * kk - off) : (by - 40 * kk + off);
      var al = (0.5 + 0.5 * Math.sin(ph * Math.PI)) * fade;
      glow(ctx, sx, yy, 36 * kk, col, 0.22 * al);
      chevron(ctx, sx, yy, isUp ? -1 : 1, 18 * kk, col, al);
    }
    /* 2) 큰 안내 표지판 — 램프 중턱 위 개활 하늘에 */
    var swx = x0 + R * 0.30;
    var sg = caveGeomIn(seg, swx);
    var sx2 = swx - camX, sy2 = sg.bot + camY - 0.40 * H;
    if (sx2 > -280 && sx2 < W + 280) {
      var label = caveEntryLabel(kind);
      var pulse = 0.6 + 0.4 * Math.sin(t * 5);
      var fs = Math.round(17 * Math.min(1.6, Math.max(1.0, k)));
      ctx.save(); ctx.globalAlpha = fade;
      glow(ctx, sx2, sy2, 150 * Math.max(0.8, k), col, 0.26 * pulse);
      ctx.font = '900 ' + fs + 'px Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      var tw = ctx.measureText(label).width + 34;
      ctx.fillStyle = 'rgba(6,10,22,0.88)'; rr(ctx, sx2 - tw / 2, sy2 - fs * 0.95, tw, fs * 1.9, 12); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 3; rr(ctx, sx2 - tw / 2, sy2 - fs * 0.95, tw, fs * 1.9, 12); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.fillText(label, sx2, sy2 + 1);
      ctx.restore();
    }
  }

  /* ═══════════════════════════════════════════════════════════════
     밀폐 통로(천장·바닥 암벽 있음) — flat 전체 / 수직 동굴의 안쪽
     pts: 화면 좌표 {x, wx, top, bot, d}
     ═══════════════════════════════════════════════════════════════ */
  function drawTunnelRun(ctx, th, seg, pts, camX, t, camY, sd, kind) {
    var H = VIEW.H, k = VIEW.k, W_ = W;
    var nP = pts.length, i;
    var axW = pts[0].wx, bxW = pts[nP - 1].wx;
    var minTop = 1e9, maxBot = -1e9, sumTop = 0, sumBot = 0;
    for (i = 0; i < nP; i++) { minTop = Math.min(minTop, pts[i].top); maxBot = Math.max(maxBot, pts[i].bot); sumTop += pts[i].top; sumBot += pts[i].bot; }
    var avgTop = sumTop / nP, avgBot = sumBot / nP;
    var scrBot = H + 30;

    /* ① 내부를 지하 암벽으로 덮기 (천장 ~ 바닥) */
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].top);
    for (i = 1; i < nP; i++) ctx.lineTo(pts[i].x, pts[i].top);
    for (i = nP - 1; i >= 0; i--) ctx.lineTo(pts[i].x, pts[i].bot);
    ctx.closePath();
    ctx.save(); ctx.clip();
    var ig = ctx.createLinearGradient(0, minTop, 0, maxBot);
    ig.addColorStop(0, th.wallTop); ig.addColorStop(0.5, th.wallMid); ig.addColorStop(1, th.wallLow);
    ctx.fillStyle = ig; ctx.fillRect(pts[0].x - 10, minTop - 10, pts[nP - 1].x - pts[0].x + 40, maxBot - minTop + 40);
    /* 동굴 안쪽 원경 암벽 실루엣: 석순·기둥·종유석 */
    ctx.fillStyle = th.backRock;
    var rs = Math.floor(axW / 130) * 130;
    for (var rwx = rs; rwx <= bxW + 130; rwx += 130) {
      var rh = caveHash(rwx + 1.9, sd * 1.3);
      var rgm = caveGeomIn(seg, clamp(rwx, seg[0], seg[1]));
      var rpx = rwx - camX + rh * 70, rgy = rgm.bot + camY, rty = rgm.top + camY;
      if (rgm.d < 0.55) continue;
      if (rh < 0.38) {
        var rsz = (22 + rh * 56) * k + 8;
        ctx.beginPath(); ctx.moveTo(rpx - rsz * 0.34, rgy + 3); ctx.lineTo(rpx - rsz * 0.06, rgy - rsz); ctx.lineTo(rpx + rsz * 0.34, rgy + 3); ctx.closePath(); ctx.fill();
      } else if (rh < 0.62) {
        var colW = (14 + rh * 16) * k + 6;
        ctx.beginPath(); ctx.moveTo(rpx - colW * 0.5, rty); ctx.quadraticCurveTo(rpx - colW * 0.9, (rty + rgy) / 2, rpx - colW * 0.7, rgy + 3);
        ctx.lineTo(rpx + colW * 0.7, rgy + 3); ctx.quadraticCurveTo(rpx + colW * 0.85, (rty + rgy) / 2, rpx + colW * 0.5, rty); ctx.closePath(); ctx.fill();
      } else if (rh < 0.8) {
        var rsw = (18 + rh * 22) * k + 6, rDep = (26 + rh * 38) * k;
        ctx.beginPath(); ctx.moveTo(rpx - rsw, rty); ctx.lineTo(rpx + rsw, rty); ctx.lineTo(rpx + rsw * 0.2, rty + rDep); ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
    ctx.restore();

    /* ② 천장 바위 (불투명) + world 고정 지층·균열 */
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pts[0].x, -24);
    for (i = 0; i < nP; i++) ctx.lineTo(pts[i].x, Math.max(-24, pts[i].top));
    ctx.lineTo(pts[nP - 1].x, -24); ctx.closePath();
    var cg = ctx.createLinearGradient(0, -24, 0, Math.max(120, maxTopCap(pts) + 60));
    cg.addColorStop(0, th.rockLow); cg.addColorStop(0.55, th.rockMid); cg.addColorStop(1, th.rockTop);
    ctx.fillStyle = cg; ctx.fill();
    ctx.save(); ctx.clip();
    strataLines(ctx, th, axW, bxW, camX, camY, -24, maxTopCap(pts) + 20, 2.4, 1, sd, k);
    ctx.strokeStyle = th.strata; ctx.lineWidth = 1.8;
    var ks = Math.floor(axW / 150) * 150;
    for (var kx = ks; kx < bxW + 150; kx += 150) {
      var kh = caveHash(kx, sd);
      if (kh < 0.35) continue;
      var kpx = kx + kh * 80 - camX, ky0 = -20, ky1 = avgTop - 12 * k;
      if (ky1 <= ky0 + 6) continue;
      ctx.beginPath(); ctx.moveTo(kpx, ky0); ctx.lineTo(kpx + (kh - 0.5) * 24, (ky0 + ky1) / 2); ctx.lineTo(kpx + (kh - 0.5) * 10, ky1); ctx.stroke();
    }
    ctx.restore();
    ctx.restore();

    /* ③ 바닥 바위 (불투명) — 동굴 바닥 아래를 채운다 */
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].bot);
    for (i = 1; i < nP; i++) ctx.lineTo(pts[i].x, pts[i].bot);
    ctx.lineTo(pts[nP - 1].x, scrBot);
    ctx.lineTo(pts[0].x, scrBot);
    ctx.closePath();
    var fg = ctx.createLinearGradient(0, avgBot - 40 * k, 0, scrBot);
    fg.addColorStop(0, th.rockTop); fg.addColorStop(0.30, th.rockMid); fg.addColorStop(1, th.rockLow);
    ctx.fillStyle = fg; ctx.fill();
    ctx.save(); ctx.clip();
    strataLines(ctx, th, axW, bxW, camX, camY, avgBot, scrBot, 2.2, 1, sd + 1.7, k);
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
    var ss = Math.floor(axW / 58) * 58;
    for (var sxw = ss; sxw <= bxW; sxw += 58) {
      var sgm = caveGeomIn(seg, clamp(sxw, seg[0], seg[1]));
      if (sgm.d < 0.99) continue;
      var sh = caveHash(sxw + 3.3, sd);
      var spx = sxw - camX + sh * 26, sct = sgm.top + camY, sbt = sgm.bot + camY;
      if (sh >= 0.42) {
        var sw = (4 + sh * 6) * k, sdep = (8 + sh * 14) * k;
        ctx.beginPath(); ctx.moveTo(spx - sw, sct - 2); ctx.lineTo(spx + sw, sct - 2); ctx.lineTo(spx + sw * 0.15, sct + sdep); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.beginPath(); ctx.moveTo(spx - sw * 0.5, sct); ctx.lineTo(spx + sw * 0.15, sct + sdep); ctx.lineTo(spx - sw * 0.05, sct); ctx.closePath(); ctx.fill();
        ctx.fillStyle = th.spike;
      }
      var sh2 = caveHash(sxw + 9.1, sd);
      if (sh2 >= 0.5) {
        var sw2 = (4 + sh2 * 6) * k, sdep2 = (7 + sh2 * 12) * k;
        ctx.beginPath(); ctx.moveTo(spx + 14 - sw2, sbt + 2); ctx.lineTo(spx + 14 + sw2, sbt + 2); ctx.lineTo(spx + 14 + sw2 * 0.15, sbt - sdep2); ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();

    /* ⑥ 강철 보강 빔 · 천장 파이프 */
    ctx.save();
    var bs = Math.floor(axW / 250) * 250;
    for (var bxw = bs; bxw <= bxW + 250; bxw += 250) {
      if (bxw < seg[0] || bxw > seg[1]) continue;
      var bgm = caveGeomIn(seg, bxw);
      if (bgm.d < 0.99) continue;
      var bxx = bxw - camX, bcy = bgm.top + camY;
      if (bxx < -30 || bxx > W_ + 30) continue;
      ctx.strokeStyle = th.steel; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(bxx + 5, bcy + 5); ctx.lineTo(bxx + 28, bcy - 5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(bxx - 5, bcy + 5); ctx.lineTo(bxx - 28, bcy - 5); ctx.stroke();
      ctx.fillStyle = th.steelDk; rr(ctx, bxx - 7, bcy - 8, 14, 24 * k + 8, 4); ctx.fill();
      ctx.fillStyle = th.steel; rr(ctx, bxx - 4.5, bcy - 6, 9, 20 * k + 4, 3); ctx.fill();
      ctx.fillStyle = th.steelHi; rr(ctx, bxx - 4.5, bcy - 6, 9, 3, 1.5); ctx.fill();
      ctx.beginPath(); ctx.arc(bxx, bcy + 5, 2, 0, TAU); ctx.arc(bxx, bcy + 12 * k + 4, 2, 0, TAU); ctx.fill();
    }
    var pStart = Math.max(axW, seg[0] + CAVE_RAMP + 60), pEnd = Math.min(bxW, seg[1] - CAVE_RAMP - 60);
    if (pEnd > pStart) {
      var tracePipe = function () {
        ctx.beginPath();
        var pf = true;
        for (var wx2 = pStart; wx2 <= pEnd; wx2 += 16) {
          var pgm = caveGeomIn(seg, wx2);
          if (pgm.d < 0.99) { pf = true; continue; }
          var py2 = pgm.top + camY + 9 * k + Math.sin(wx2 * 0.02) * 2;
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
    var ls = Math.floor((axW - 120) / 300) * 300;
    for (var lwx = ls; lwx <= bxW + 300; lwx += 300) {
      if (lwx < seg[0] + CAVE_RAMP + 60 || lwx > seg[1] - CAVE_RAMP - 60) continue;
      var lgm = caveGeomIn(seg, lwx);
      if (lgm.d < 0.99) continue;
      var lpx = lwx - camX;
      if (lpx < -90 || lpx > W_ + 90) continue;
      var lcy = lgm.top + camY, lbt = lgm.bot + camY, drop = (kind === 'up' ? 42 : 22) * k + 4;
      var flick = 0.86 + 0.14 * Math.sin(t * 5 + lwx * 0.13);
      ctx.save();
      ctx.strokeStyle = th.steelDk; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(lpx, lcy + 4); ctx.lineTo(lpx, lcy + drop); ctx.stroke();
      ctx.fillStyle = th.steelDk; rr(ctx, lpx - 17 * k, lcy + drop - 4, 34 * k, 12, 5); ctx.fill();
      ctx.fillStyle = th.steel; rr(ctx, lpx - 15 * k, lcy + drop - 3, 30 * k, 5, 2.5); ctx.fill();
      glow(ctx, lpx, lcy + drop + 8, 88 * k, th.glow, 0.5 * flick);
      ctx.fillStyle = th.lampCore; ctx.beginPath(); ctx.ellipse(lpx, lcy + drop + 6, 8 * k + 2, 6 * k + 1.5, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = th.lamp; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.ellipse(lpx, lcy + drop + 7, 11 * k + 3, 4 * k + 1.5, 0, 0, Math.PI); ctx.fill(); ctx.globalAlpha = 1;
      var coneH = Math.min(150 * k, lbt - lcy - drop - 6);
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

    /* ⑧ 바닥 광물 · 지하 강/용암 발광 */
    ctx.save();
    var ms = Math.floor(axW / 104) * 104;
    for (var mxw = ms; mxw <= bxW + 104; mxw += 104) {
      if (mxw < seg[0] + CAVE_RAMP + 30 || mxw > seg[1] - CAVE_RAMP - 30) continue;
      var mgm = caveGeomIn(seg, mxw);
      if (mgm.d < 0.99) continue;
      var mh = caveHash(mxw + 7.7, sd);
      var mpx = mxw - camX + mh * 40;
      if (mpx < -50 || mpx > W_ + 50) continue;
      var mgy = mgm.bot + camY;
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
    var gx0 = Math.max(axW, seg[0] + CAVE_RAMP + 120), gx1 = Math.min(bxW, seg[1] - CAVE_RAMP - 120);
    if (gx1 > gx0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.beginPath();
      var gf = true;
      for (var wxg = gx0; wxg <= gx1; wxg += 24) {
        var rgm2 = caveGeomIn(seg, wxg);
        var ry = rgm2.bot + camY - 8 * k;
        if (rgm2.d < 0.99) continue;
        if (gf) { ctx.moveTo(wxg - camX, ry); gf = false; } else ctx.lineTo(wxg - camX, ry);
      }
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = th.riverGlow; ctx.globalAlpha = 0.30 + 0.14 * Math.sin(t * 2.2); ctx.lineWidth = 18 * k; ctx.stroke();
      ctx.globalAlpha = 0.5; ctx.strokeStyle = th.river; ctx.lineWidth = 5 * k; ctx.stroke();
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
  }
  function maxTopCap(pts) { var m = -1e9; for (var i = 0; i < pts.length; i++) m = Math.max(m, Math.min(pts[i].top, VIEW.H * 0.6)); return m; }

  /* ═══════════════════════════════════════════════════════════════
     ch7 — 지형 이음새 제거용 그리기 헬퍼
     · 외곽(entryStart / exitEnd)은 지상 지형선(groundY)과 정확히 만나고,
       암반 채움·지층·림 하이라이트를 240px 알파 그라데이션으로 열린 협곡에 녹인다.
     · down 출구는 상승 경사 '위'에 하늘을 다시 복원하고, 암반은 경사 '아래'에만 둔다.
     ═══════════════════════════════════════════════════════════════ */
  var CAVE_BLEND = 260;
  var _caveScratch = null;
  function caveA(col, a) {
    if (!col) return 'rgba(255,255,255,' + a + ')';
    var c = String(col);
    if (c.charAt(0) === '#') {
      var h = c.slice(1);
      if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
      if (h.length >= 6) {
        var rr = parseInt(h.slice(0, 2), 16), gg = parseInt(h.slice(2, 4), 16), bb = parseInt(h.slice(4, 6), 16);
        return 'rgba(' + rr + ',' + gg + ',' + bb + ',' + a + ')';
      }
    }
    var m = c.match(/rgba?\(([^)]+)\)/);
    if (m) { var p = m[1].split(','); return 'rgba(' + p[0].trim() + ',' + p[1].trim() + ',' + p[2].trim() + ',' + a + ')'; }
    return c;
  }
  /* 임시 레이어에 불투명하게 그린 뒤 destination-out 가로 그라데이션으로 알파를 지운다.
     외곽 끝에서 채움/지층/림이 한꺼번에 0%→100%로 매끄럽게 이어진다. */
  function caveScratchLayer(ctx, drawFn, maskFn) {
    var cv = _caveScratch;
    if (!cv) cv = _caveScratch = document.createElement('canvas');
    var pw = (canvas && canvas.width) || Math.round(W);
    var ph = (canvas && canvas.height) || Math.round(VIEW.H);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    var sc = cv.getContext('2d');
    var tr = ctx.getTransform();
    sc.setTransform(1, 0, 0, 1, 0, 0); sc.clearRect(0, 0, pw, ph);
    sc.setTransform(tr.a, tr.b, tr.c, tr.d, tr.e, tr.f);
    drawFn(sc);
    sc.globalCompositeOperation = 'destination-out';
    sc.setTransform(tr.a, tr.b, tr.c, tr.d, tr.e, tr.f);
    maskFn(sc);
    sc.globalCompositeOperation = 'source-over';
    sc.setTransform(1, 0, 0, 1, 0, 0);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(cv, 0, 0); ctx.restore();
  }
  function maskEraseX(sc, xa, xb, aAtXa, aAtXb) {
    if (xb <= xa) return;
    var lg = sc.createLinearGradient(xa, 0, xb, 0);
    lg.addColorStop(0, 'rgba(0,0,0,' + aAtXa + ')');
    lg.addColorStop(1, 'rgba(0,0,0,' + aAtXb + ')');
    sc.fillStyle = lg;
    sc.fillRect(xa - 1, -140, (xb - xa) + 2, VIEW.H + 360);
  }
  function caveSamplePts(seg, wa, wb, camX, camY) {
    var out = [], span = wb - wa, step = Math.max(10, span / 44), wx, g;
    for (wx = wa; wx < wb; wx += step) {
      g = caveGeomIn(seg, wx);
      out.push({ x: wx - camX, wx: wx, top: g.top + camY, bot: g.bot + camY, gy: groundY(wx) + camY, d: g.d, shift: g.shift });
    }
    g = caveGeomIn(seg, wb);
    out.push({ x: wb - camX, wx: wb, top: g.top + camY, bot: g.bot + camY, gy: groundY(wb) + camY, d: g.d, shift: g.shift });
    return out;
  }
  function strokeCurve(ctx2, pts, key, col, lw, alpha, dash) {
    if (pts.length < 2) return;
    ctx2.save(); ctx2.globalAlpha = alpha == null ? 1 : alpha; ctx2.strokeStyle = col; ctx2.lineWidth = lw; ctx2.lineCap = 'round'; ctx2.lineJoin = 'round';
    if (dash) ctx2.setLineDash(dash);
    ctx2.beginPath();
    for (var i = 0; i < pts.length; i++) { if (i === 0) ctx2.moveTo(pts[i].x, pts[i][key]); else ctx2.lineTo(pts[i].x, pts[i][key]); }
    ctx2.stroke(); ctx2.restore();
  }

  /* ═══════════════════════════════════════════════════════════════
     down 입구 램프 — 지면이 갈라진 구덩이. 개활 지면선 → 구덩이 바닥.
     입구 시작점 groundY 와 정확히 만나고 첫 260px 는 알파 0→1 로 녹는다.
     ═══════════════════════════════════════════════════════════════ */
  function drawDownEntryRamp(ctx, th, seg, camX, t, camY, sd, k) {
    var H = VIEW.H, x0 = seg[0], mx = caveMouthX(seg, -1);
    var wa = Math.max(x0, camX - 140), wb = Math.min(mx, camX + W + 140);
    if (wb <= wa) return;
    var pts = caveSamplePts(seg, wa, wb, camX, camY), n = pts.length, i;
    if (n < 2) return;
    var minY = 1e9, maxY = -1e9;
    for (i = 0; i < n; i++) { minY = Math.min(minY, pts[i].gy, pts[i].bot); maxY = Math.max(maxY, pts[i].gy, pts[i].bot); }
    caveScratchLayer(ctx, function (sc) {
      /* ① 구덩이 안쪽 (지상 지면선 ~ 구덩이 바닥) */
      sc.save(); sc.beginPath();
      sc.moveTo(pts[0].x, pts[0].gy);
      for (i = 1; i < n; i++) sc.lineTo(pts[i].x, pts[i].gy);
      for (i = n - 1; i >= 0; i--) sc.lineTo(pts[i].x, pts[i].bot);
      sc.closePath();
      var ig = sc.createLinearGradient(0, Math.max(-20, minY), 0, maxY + 40);
      ig.addColorStop(0, th.wallTop); ig.addColorStop(0.55, th.wallMid); ig.addColorStop(1, th.wallLow);
      sc.fillStyle = ig; sc.fill();
      sc.save(); sc.clip();
      strataLines(sc, th, pts[0].wx, pts[n - 1].wx, camX, camY, Math.max(-20, minY), maxY + 40, 2.6, 1, sd + 0.6, k);
      sc.strokeStyle = th.strata; sc.lineWidth = 2.2; sc.lineCap = 'round';
      var cs = Math.floor(pts[0].wx / 120) * 120;
      for (var cwx = cs; cwx <= pts[n - 1].wx + 120; cwx += 120) {
        var ch = caveHash(cwx + 5.1, sd);
        if (ch < 0.4) continue;
        var cgm = caveGeomIn(seg, clamp(cwx, seg[0], seg[1]));
        if (cgm.d >= 0.995) continue;
        var cpx = cwx - camX + ch * 50, cy0 = Math.max(-90, groundY(cwx) + camY) + 24, cy1 = cgm.bot + camY - 10;
        if (cy1 - cy0 < 30) continue;
        sc.beginPath(); sc.moveTo(cpx, cy0); sc.lineTo(cpx + (ch - 0.5) * 20, (cy0 + cy1) / 2); sc.lineTo(cpx + (ch - 0.5) * 8, cy1); sc.stroke();
      }
      sc.restore(); sc.restore();

      /* ② 구덩이 바닥 암반 — 바닥 곡선 아래만 채운다 */
      sc.save(); sc.beginPath();
      sc.moveTo(pts[0].x, pts[0].bot);
      for (i = 1; i < n; i++) sc.lineTo(pts[i].x, pts[i].bot);
      sc.lineTo(pts[n - 1].x, H + 70); sc.lineTo(pts[0].x, H + 70); sc.closePath();
      var fg = sc.createLinearGradient(0, maxY - 30 * k, 0, H + 70);
      fg.addColorStop(0, th.rockTop); fg.addColorStop(0.35, th.rockMid); fg.addColorStop(1, th.rockLow);
      sc.fillStyle = fg; sc.fill();
      sc.save(); sc.clip();
      strataLines(sc, th, pts[0].wx, pts[n - 1].wx, camX, camY, maxY, H + 70, 2.2, 1, sd + 2.3, k);
      sc.restore();
      strokeCurve(sc, pts, 'bot', th.rim, 8, 0.42);
      strokeCurve(sc, pts, 'bot', th.rimHi, 2.6, 0.95);
      sc.restore();
    }, function (sc) {
      maskEraseX(sc, x0 - camX, x0 - camX + CAVE_BLEND, 1, 0);   /* 0% → 100% */
    });
  }

  /* ═══════════════════════════════════════════════════════════════
     down 출구 램프 — 지하에서 지상으로 상승.
     · 경사 '위'에는 열린 하늘/원경을 다시 그린다 (검은 벽이 하늘을 덮지 않음)
     · 암반은 경사 '아래'에만. 외곽 x1 에서 groundY 와 만나고 260px 페이드아웃.
     ═══════════════════════════════════════════════════════════════ */
  function drawDownExitRamp(ctx, th, seg, camX, t, camY, sd, k) {
    var H = VIEW.H, x1 = seg[1], mx = caveMouthX(seg, 1);
    var wa = Math.max(mx, camX - 140), wb = Math.min(x1, camX + W + 140);
    if (wb <= wa) return;
    var pts = caveSamplePts(seg, wa, wb, camX, camY), n = pts.length, i;
    if (n < 2) return;
    /* ① 경사 위쪽은 원래의 하늘·구름·산 타일을 같은 좌표로 다시 그려 덮는다 */
    ctx.save(); ctx.beginPath();
    ctx.moveTo(pts[0].x, -40);
    for (i = 0; i < n; i++) ctx.lineTo(pts[i].x, pts[i].bot);
    ctx.lineTo(pts[n - 1].x, -40); ctx.closePath(); ctx.clip();
    drawWorldBackdrop(ctx, camX, t);
    ctx.restore();

    var minBot = 1e9; for (i = 0; i < n; i++) minBot = Math.min(minBot, pts[i].bot);
    caveScratchLayer(ctx, function (sc) {
      sc.save(); sc.beginPath();
      sc.moveTo(pts[0].x, pts[0].bot);
      for (i = 1; i < n; i++) sc.lineTo(pts[i].x, pts[i].bot);
      sc.lineTo(pts[n - 1].x, H + 70); sc.lineTo(pts[0].x, H + 70); sc.closePath();
      var fg = sc.createLinearGradient(0, Math.min(H - 20, minBot - 16), 0, H + 70);
      fg.addColorStop(0, th.rockTop); fg.addColorStop(0.35, th.rockMid); fg.addColorStop(1, th.rockLow);
      sc.fillStyle = fg; sc.fill();
      sc.save(); sc.clip();
      strataLines(sc, th, pts[0].wx, pts[n - 1].wx, camX, camY, minBot - 16, H + 70, 2.4, 1, sd + 2.3, k);
      sc.restore();
      strokeCurve(sc, pts, 'bot', th.rim, 8, 0.42);
      strokeCurve(sc, pts, 'bot', th.rimHi, 2.6, 0.95);
      sc.restore();
    }, function (sc) {
      maskEraseX(sc, x1 - camX - CAVE_BLEND, x1 - camX, 0, 1);   /* 100% → 0% */
    });
  }

  /* ═══════════════════════════════════════════════════════════════
     'up' 개활 램프 — 산비탈 절벽. 경사 위는 하늘, 아래만 암반.
     외곽 시작/끝은 groundY 와 만나고 260px 알파 페이드로 열린 지면에 녹는다.
     ═══════════════════════════════════════════════════════════════ */
  function drawUpRamp(ctx, th, seg, camX, t, camY, sd, k, which) {
    var H = VIEW.H, x0 = seg[0], x1 = seg[1], mx = caveMouthX(seg, which);
    var wa, wb, outerWx;
    if (which < 0) { wa = Math.max(x0, camX - 140); wb = Math.min(mx, camX + W + 140); outerWx = x0; }
    else { wa = Math.max(mx, camX - 140); wb = Math.min(x1, camX + W + 140); outerWx = x1; }
    if (wb <= wa) return;
    var pts = caveSamplePts(seg, wa, wb, camX, camY), n = pts.length, i;
    if (n < 2) return;
    var minBot = 1e9; for (i = 0; i < n; i++) minBot = Math.min(minBot, pts[i].bot);
    var axW = pts[0].wx, bxW = pts[n - 1].wx;
    caveScratchLayer(ctx, function (sc) {
      /* 산악 암반면 — 경사 곡선 아래만 */
      sc.save(); sc.beginPath();
      sc.moveTo(pts[0].x, pts[0].bot);
      for (i = 1; i < n; i++) sc.lineTo(pts[i].x, pts[i].bot);
      sc.lineTo(pts[n - 1].x, H + 70); sc.lineTo(pts[0].x, H + 70); sc.closePath();
      var g = sc.createLinearGradient(0, Math.min(H - 20, minBot - 16), 0, H + 70);
      g.addColorStop(0, th.rockTop); g.addColorStop(0.30, th.rockMid); g.addColorStop(1, th.rockLow);
      sc.fillStyle = g; sc.fill();
      sc.save(); sc.clip();
      strataLines(sc, th, axW, bxW, camX, camY, minBot - 16, H + 70, 3.0, 1, sd, k);
      /* 세로 균열 */
      sc.strokeStyle = th.strata; sc.lineWidth = 2.4; sc.lineCap = 'round';
      var cs = Math.floor(axW / 128) * 128;
      for (var cwx = cs; cwx <= bxW + 128; cwx += 128) {
        var ch = caveHash(cwx + 4.4, sd);
        if (ch < 0.32) continue;
        var cgm = caveGeomIn(seg, clamp(cwx, seg[0], seg[1]));
        var cpx = cwx - camX + ch * 60, cpy0 = cgm.bot + camY + 14 + ch * 30;
        var len = (0.16 + ch * 0.34) * H;
        sc.beginPath(); sc.moveTo(cpx, cpy0);
        sc.lineTo(cpx + (ch - 0.5) * 26, cpy0 + len * 0.45);
        sc.lineTo(cpx + (ch - 0.35) * 14, cpy0 + len);
        sc.stroke();
        sc.strokeStyle = 'rgba(255,255,255,0.10)'; sc.lineWidth = 1.6;
        sc.beginPath(); sc.moveTo(cpx + 2, cpy0 + 8); sc.lineTo(cpx + 2 + (ch - 0.5) * 26, cpy0 + len * 0.45); sc.stroke();
        sc.strokeStyle = th.strata; sc.lineWidth = 2.4;
      }
      /* 비탈 위 작은 바위 능선 */
      var ls = Math.floor(axW / 190) * 190;
      for (var lwx2 = ls; lwx2 <= bxW + 190; lwx2 += 190) {
        var lh = caveHash(lwx2 + 8.8, sd);
        if (lh < 0.4) continue;
        var lgm2 = caveGeomIn(seg, clamp(lwx2, seg[0], seg[1]));
        if (lgm2.d >= 0.995) continue;
        var lpx2 = lwx2 - camX + lh * 50, lpy2 = lgm2.bot + camY + 26 + lh * 40;
        sc.fillStyle = 'rgba(0,0,0,0.20)';
        sc.beginPath(); sc.ellipse(lpx2, lpy2, 30 + lh * 22, 7 * k + 3, 0, 0, TAU); sc.fill();
        sc.fillStyle = 'rgba(255,255,255,0.10)';
        sc.beginPath(); sc.ellipse(lpx2 - 3, lpy2 - 3, 24 + lh * 16, 4 * k + 1.5, 0, 0, TAU); sc.fill();
      }
      sc.restore();
      strokeCurve(sc, pts, 'bot', th.rim, 9, 0.42);
      strokeCurve(sc, pts, 'bot', th.rimHi, 2.8, 0.95);
      sc.restore();
    }, function (sc) {
      if (which < 0) maskEraseX(sc, outerWx - camX, outerWx - camX + CAVE_BLEND, 1, 0);
      else maskEraseX(sc, outerWx - camX - CAVE_BLEND, outerWx - camX, 0, 1);
    });
  }

  /* ═══════════════════════════════════════════════════════════════
     'flat' 수평 터널 입·출구 램프 — 천장 암반은 -24 에서 tunTop 으로,
     내부 암벽·바닥 암반은 외곽에서 알파 0 으로 시작해 260px 만에 완전히 닫힌다.
     ═══════════════════════════════════════════════════════════════ */
  function drawFlatRamp(ctx, th, seg, camX, t, camY, sd, k, which) {
    var H = VIEW.H, x0 = seg[0], x1 = seg[1], mx = caveMouthX(seg, which);
    var wa, wb, outerWx;
    if (which < 0) { wa = Math.max(x0, camX - 140); wb = Math.min(mx, camX + W + 140); outerWx = x0; }
    else { wa = Math.max(mx, camX - 140); wb = Math.min(x1, camX + W + 140); outerWx = x1; }
    if (wb <= wa) return;
    var pts = caveSamplePts(seg, wa, wb, camX, camY), n = pts.length, i;
    if (n < 2) return;
    var axW = pts[0].wx, bxW = pts[n - 1].wx;
    var minTop = 1e9, maxTop = -1e9, maxBot = -1e9;
    for (i = 0; i < n; i++) { minTop = Math.min(minTop, pts[i].top); maxTop = Math.max(maxTop, pts[i].top); maxBot = Math.max(maxBot, pts[i].gy); }
    caveScratchLayer(ctx, function (sc) {
      /* ① 내부 어둠 — 외곽에서 투명, 260px 뒤 완전한 동굴 벽 */
      sc.save(); sc.beginPath();
      sc.moveTo(pts[0].x, pts[0].top);
      for (i = 1; i < n; i++) sc.lineTo(pts[i].x, pts[i].top);
      for (i = n - 1; i >= 0; i--) sc.lineTo(pts[i].x, pts[i].gy);
      sc.closePath();
      var ig = sc.createLinearGradient(0, Math.max(-24, minTop), 0, maxBot);
      ig.addColorStop(0, th.wallTop); ig.addColorStop(0.5, th.wallMid); ig.addColorStop(1, th.wallLow);
      sc.fillStyle = ig; sc.fill();
      sc.save(); sc.clip();
      strataLines(sc, th, axW, bxW, camX, camY, Math.max(-24, minTop), maxBot, 2.4, 1, sd, k);
      sc.restore(); sc.restore();

      /* ② 천장 암반 — top 곡선 위쪽 */
      sc.save(); sc.beginPath();
      sc.moveTo(pts[0].x, -80); sc.lineTo(pts[0].x, pts[0].top);
      for (i = 1; i < n; i++) sc.lineTo(pts[i].x, pts[i].top);
      sc.lineTo(pts[n - 1].x, -80); sc.closePath();
      var cg = sc.createLinearGradient(0, -24, 0, Math.min(H * 0.6, maxTop + 60));
      cg.addColorStop(0, th.rockLow); cg.addColorStop(0.55, th.rockMid); cg.addColorStop(1, th.rockTop);
      sc.fillStyle = cg; sc.fill();
      sc.save(); sc.clip();
      strataLines(sc, th, axW, bxW, camX, camY, -24, maxTop + 24, 2.4, 1, sd, k);
      sc.restore();
      strokeCurve(sc, pts, 'top', th.rim, 7, 0.42);
      strokeCurve(sc, pts, 'top', th.rimHi, 2.4, 0.9);
      sc.restore();

      /* ③ 바닥 암반 — 지면 곡선 아래 */
      sc.save(); sc.beginPath();
      sc.moveTo(pts[0].x, pts[0].gy);
      for (i = 1; i < n; i++) sc.lineTo(pts[i].x, pts[i].gy);
      sc.lineTo(pts[n - 1].x, H + 70); sc.lineTo(pts[0].x, H + 70); sc.closePath();
      var fg = sc.createLinearGradient(0, Math.min(H - 20, maxBot - 30 * k), 0, H + 70);
      fg.addColorStop(0, th.rockTop); fg.addColorStop(0.35, th.rockMid); fg.addColorStop(1, th.rockLow);
      sc.fillStyle = fg; sc.fill();
      sc.save(); sc.clip();
      strataLines(sc, th, axW, bxW, camX, camY, maxBot - 10, H + 70, 2.2, 1, sd + 1.7, k);
      sc.restore();
      strokeCurve(sc, pts, 'gy', th.rim, 7, 0.36);
      strokeCurve(sc, pts, 'gy', th.rimHi, 2.2, 0.82);
      sc.restore();
    }, function (sc) {
      if (which < 0) maskEraseX(sc, outerWx - camX, outerWx - camX + CAVE_BLEND, 1, 0);
      else maskEraseX(sc, outerWx - camX - CAVE_BLEND, outerWx - camX, 0, 1);
    });
  }

  /* ═══════════════════════════════════════════════════════════════
     동굴 입구 빛 번짐 — 어두운 통로 안쪽 240px 에 열린 하늘빛 그라데이션
     ═══════════════════════════════════════════════════════════════ */
  function drawMouthSpill(ctx, th, seg, camX, camY, which) {
    var mx = caveMouthX(seg, which), sx = mx - camX;
    if (sx < -300 || sx > W + 300) return;
    var g = caveGeomIn(seg, clamp(mx, seg[0], seg[1]));
    var yT = g.top + camY, yB = g.bot + camY;
    if (yB < -180 || yT > VIEW.H + 80 || yB - yT < 24) return;
    var dir = which < 0 ? 1 : -1;                 /* 통로 안쪽 방향 */
    var L = 240, xa = sx, xb = sx + dir * L;
    var ya = Math.max(-40, yT + 6), yb = Math.min(VIEW.H + 40, yB - 8);
    if (yb <= ya) return;
    ctx.save();
    ctx.beginPath(); ctx.rect(Math.min(xa, xb), ya, L, yb - ya); ctx.clip();
    var lg = ctx.createLinearGradient(sx, 0, xb, 0);
    lg.addColorStop(0, caveA(th.sign, 0.34));
    lg.addColorStop(0.45, caveA(th.sign, 0.15));
    lg.addColorStop(1, caveA(th.sign, 0));
    ctx.fillStyle = lg;
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillRect(Math.min(xa, xb), ya, L, yb - ya);
    ctx.restore();
  }

  /* ═══════════════════════════════════════════════════════════════
     둥근 자연 암석 아치 포털 — 뾰족한 수직 절단면을 감싸는 두꺼운 베벨 림
     ═══════════════════════════════════════════════════════════════ */
  function drawCavePortal(ctx, th, seg, camX, t, which) {
    var mx = caveMouthX(seg, which), sx = mx - camX;
    if (sx < -170 || sx > W + 170) return;
    var camY = G.camY, k = VIEW.k, H = VIEW.H;
    var kk = Math.max(0.78, k);
    var g = caveGeomIn(seg, clamp(mx, seg[0], seg[1]));
    var yT = g.top + camY, yB = g.bot + camY;
    if (yB < -100 || yT > H + 100) return;
    var out = which < 0 ? -1 : 1;                /* 바깥(열린 협곡) 방향 */
    var midY = (yT + yB) / 2, hh = yB - yT;
    var bulge = Math.min(22 * kk, Math.max(8, hh * 0.09));
    var traceArch = function () {
      ctx.beginPath();
      ctx.moveTo(sx, yT - 2);
      ctx.quadraticCurveTo(sx + out * bulge * 2.0, midY, sx, yB + 2);
    };
    ctx.save();
    /* 0) 동굴 입구 바깥쪽 암반 절벽 어깨 — 위·아래 수직 절단면을 둥근 바위 능선으로 감싼다 */
    if (yT > -60) {
      var tsg = ctx.createLinearGradient(0, Math.min(yT - 170, -20), 0, yT + 14);
      tsg.addColorStop(0, th.rockLow); tsg.addColorStop(0.55, th.rockMid); tsg.addColorStop(1, th.rockTop);
      ctx.beginPath();
      ctx.moveTo(sx - out * 34, yT + 12);
      ctx.quadraticCurveTo(sx + out * 34 * kk, yT + 6, sx + out * 54 * kk, yT - 38 * kk);
      ctx.quadraticCurveTo(sx + out * 64 * kk, yT - 104 * kk, sx + out * 26 * kk, -60);
      ctx.lineTo(sx - out * 46, -60);
      ctx.lineTo(sx - out * 46, yT + 12);
      ctx.closePath(); ctx.fillStyle = tsg; ctx.fill();
      ctx.beginPath();
      ctx.moveTo(sx + out * 30 * kk, yT - 6);
      ctx.quadraticCurveTo(sx + out * 50 * kk, yT - 44 * kk, sx + out * 48 * kk, yT - 96 * kk);
      ctx.quadraticCurveTo(sx + out * 46 * kk, yT - 132 * kk, sx + out * 22 * kk, -50);
      ctx.strokeStyle = caveA(th.rim, 0.58); ctx.lineWidth = 6 * kk; ctx.lineCap = 'round'; ctx.stroke();
      ctx.strokeStyle = caveA(th.rimHi, 0.88); ctx.lineWidth = 2.2 * kk; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(sx + out * 18 * kk, yT - 28 * kk); ctx.lineTo(sx - out * 10, yT - 48 * kk);
      ctx.moveTo(sx + out * 28 * kk, yT - 88 * kk); ctx.lineTo(sx - out * 6, yT - 106 * kk);
      ctx.strokeStyle = th.strata; ctx.lineWidth = 2.2; ctx.globalAlpha = 0.6; ctx.stroke(); ctx.globalAlpha = 1;
    }
    if (yB < VIEW.H + 80) {
      var bsg = ctx.createLinearGradient(0, yB - 12, 0, Math.min(VIEW.H + 80, yB + 160));
      bsg.addColorStop(0, th.rockTop); bsg.addColorStop(0.5, th.rockMid); bsg.addColorStop(1, th.rockLow);
      ctx.beginPath();
      ctx.moveTo(sx - out * 34, yB - 10);
      ctx.quadraticCurveTo(sx + out * 32 * kk, yB - 4, sx + out * 50 * kk, yB + 34 * kk);
      ctx.quadraticCurveTo(sx + out * 58 * kk, yB + 96 * kk, sx + out * 22 * kk, VIEW.H + 90);
      ctx.lineTo(sx - out * 46, VIEW.H + 90);
      ctx.lineTo(sx - out * 46, yB - 10);
      ctx.closePath(); ctx.fillStyle = bsg; ctx.fill();
      ctx.beginPath();
      ctx.moveTo(sx + out * 28 * kk, yB + 8);
      ctx.quadraticCurveTo(sx + out * 48 * kk, yB + 42 * kk, sx + out * 40 * kk, yB + 96 * kk);
      ctx.strokeStyle = caveA(th.rim, 0.55); ctx.lineWidth = 5.5 * kk; ctx.lineCap = 'round'; ctx.stroke();
      ctx.strokeStyle = caveA(th.rimHi, 0.85); ctx.lineWidth = 2.1 * kk; ctx.stroke();
    }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    /* 1) 두꺼운 베벨 암석 테두리 (바깥 어두움 → 안쪽 밝은 림) */
    traceArch(); ctx.strokeStyle = th.rockLow; ctx.globalAlpha = 1; ctx.lineWidth = 44 * kk; ctx.stroke();
    traceArch(); ctx.strokeStyle = th.rockMid; ctx.lineWidth = 32 * kk; ctx.stroke();
    traceArch(); ctx.strokeStyle = th.rockTop; ctx.lineWidth = 20 * kk; ctx.stroke();
    traceArch(); ctx.strokeStyle = caveA(th.rim, 0.58); ctx.lineWidth = 12 * kk; ctx.stroke();
    traceArch(); ctx.strokeStyle = caveA(th.rimHi, 0.88); ctx.lineWidth = 3.2 * kk; ctx.stroke();

    /* 2) 위쪽 돌 출구(hood) — 동굴 천장에서 바깥쪽으로 둥글게 돌출 */
    var hx = sx + out * 4 * kk, hy = yT;
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.moveTo(sx - out * 10 * kk, hy - 16 * kk);
    ctx.quadraticCurveTo(sx + out * 30 * kk, hy - 30 * kk, sx + out * 48 * kk, hy - 6 * kk);
    ctx.quadraticCurveTo(sx + out * 54 * kk, hy + 9 * kk, sx + out * 24 * kk, hy + 16 * kk);
    ctx.lineTo(sx - out * 10 * kk, hy + 12 * kk);
    ctx.closePath();
    var hg = ctx.createLinearGradient(0, hy - 28 * kk, 0, hy + 18 * kk);
    hg.addColorStop(0, th.rockLow); hg.addColorStop(0.55, th.rockMid); hg.addColorStop(1, th.rockTop);
    ctx.fillStyle = hg; ctx.fill();
    ctx.strokeStyle = th.rim; ctx.globalAlpha = 0.5; ctx.lineWidth = 2.2 * kk; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx + out * 4 * kk, hy - 5 * kk);
    ctx.quadraticCurveTo(sx + out * 30 * kk, hy - 16 * kk, sx + out * 42 * kk, hy - 4 * kk);
    ctx.strokeStyle = th.rimHi; ctx.globalAlpha = 0.8; ctx.lineWidth = 2.6 * kk; ctx.stroke();

    /* 3) 바닥 문턱 둥근 바위 */
    var tx = sx + out * 14 * kk, ty = yB;
    ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.ellipse(tx, ty + 3 * kk, 42 * kk, 15 * kk, 0, 0, TAU);
    ctx.fillStyle = th.rockMid; ctx.fill();
    ctx.strokeStyle = th.rim; ctx.globalAlpha = 0.45; ctx.lineWidth = 2 * kk; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(tx - out * 4 * kk, ty - 4 * kk, 28 * kk, 8 * kk, 0, 0, TAU);
    ctx.fillStyle = caveA(th.rockTop, 0.9); ctx.fill();
    ctx.beginPath(); ctx.ellipse(tx - out * 8 * kk, ty - 6 * kk, 16 * kk, 3.5 * kk, 0, 0, TAU);
    ctx.fillStyle = caveA(th.rimHi, 0.45); ctx.fill();

    /* 4) 앞을 막는 둥근 바위 쐐기 2~3개 (해시 고정) */
    for (var i = 0; i < 3; i++) {
      var bh = caveHash(mx * 0.37 + i * 5.7, seg[1] * 0.01);
      var by = yT + hh * (0.24 + i * 0.25) + (bh - 0.5) * 16;
      var br = (8 + bh * 5) * kk, bx = sx + out * (12 + bh * 8) * kk;
      ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU);
      ctx.fillStyle = i % 2 ? th.rockMid : th.rockTop; ctx.fill();
      ctx.strokeStyle = th.rockLow; ctx.globalAlpha = 0.7; ctx.lineWidth = 2; ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(bx - br * 0.25, by - br * 0.3, br * 0.36, 0, TAU);
      ctx.fillStyle = caveA(th.rimHi, 0.35); ctx.fill();
    }
    ctx.restore();
  }

  /* ═══════════════════════════════════════════════════════════════
     수평 터널 입구 표지 — 포털 위 경고등 + 칩 (강철 아치선 제거, 자연 암석 포털로 대체)
     ═══════════════════════════════════════════════════════════════ */
  function drawFlatMouth(ctx, th, seg, camX, t, which) {
    var x0 = seg[0], x1 = seg[1], kind = 'flat';
    var mx = caveMouthX(seg, which);
    if (mx - camX < -170 || mx - camX > W + 170) return;
    var pf = G.player ? G.player.wx : 0;
    var signFade = which < 0
      ? clamp((x0 + CAVE_RAMP_FLAT + 160 - pf) / 160, 0, 1)
      : clamp((pf - (x1 - 900)) / 180, 0, 1) * clamp((x1 + 260 - pf) / 160, 0, 1);
    if (signFade <= 0.01) return;
    var camY = G.camY, k = VIEW.k, hb = hudBottomY();
    var g = caveGeomIn(seg, mx);
    var jy = g.top + camY, bx2 = mx - camX;
    var kk = Math.max(0.8, k);
    var aboveOk = (jy - 26 * kk - 14) > hb + 8;
    var ly = aboveOk ? (jy - 26 * kk) : Math.min(g.bot + camY - 26 * kk, Math.max(hb + 24, jy + 30 * kk));
    var bl = 0.55 + 0.45 * Math.sin(t * 7 + which * 1.7);
    ctx.save(); ctx.globalAlpha = signFade;
    glow(ctx, bx2, ly, 44, th.beacon, 0.42 + 0.34 * bl);
    ctx.fillStyle = th.steelDk; rr(ctx, bx2 - 14, ly - 8, 28, 15, 5); ctx.fill();
    ctx.fillStyle = th.steel; rr(ctx, bx2 - 12, ly - 6.5, 24, 4, 2); ctx.fill();
    ctx.fillStyle = bl > 0.5 ? '#fff2c8' : th.beacon; ctx.beginPath(); ctx.arc(bx2, ly, 5.2, 0, TAU); ctx.fill();
    var tip = caveMouthLabel(kind, which);
    ctx.font = '900 14px Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var tw = ctx.measureText(tip).width + 26;
    var chipY = aboveOk ? (ly - 34) : Math.min(g.bot + camY - 30 * kk, Math.max(hb + 26, Math.min(jy + 46 * kk, VIEW.H - 24)));
    ctx.fillStyle = 'rgba(10,12,20,0.88)'; rr(ctx, bx2 - tw / 2, chipY - 13, tw, 26, 9); ctx.fill();
    ctx.strokeStyle = th.beacon; ctx.lineWidth = 2.2; rr(ctx, bx2 - tw / 2, chipY - 13, tw, 26, 9); ctx.stroke();
    ctx.fillStyle = th.sign; ctx.fillText(tip, bx2, chipY + 0.5);
    ctx.restore();
  }

  /* ═══════════════════════════════════════════════════════════════
     수직 동굴 입구·출구 표지 — 포털 위 경고등 + 칩 (수직 절단선 제거)
     ═══════════════════════════════════════════════════════════════ */
  function drawVerticalMouth(ctx, th, seg, camX, t, which) {
    var kind = caveKindOf(seg), mx = caveMouthX(seg, which);
    var sx = mx - camX;
    if (sx < -170 || sx > W + 170) return;
    var pf = G.player ? G.player.wx : 0;
    var fade = which < 0
      ? clamp((mx + 80 - pf) / 150, 0, 1)
      : clamp((pf - (mx - 820)) / 180, 0, 1) * clamp((mx + 150 - pf) / 140, 0, 1);
    if (fade <= 0.01) return;
    var camY = G.camY, k = VIEW.k, H = VIEW.H, hb = hudBottomY();
    var g = caveGeomIn(seg, mx);
    var yT = g.top + camY, yB = g.bot + camY;
    var col = kind === 'up' ? '#5ae0ff' : '#ff9a3a';
    var blink = 0.55 + 0.45 * Math.sin(t * 7 + which * 1.7);
    ctx.save();
    ctx.globalAlpha = fade;
    /* 포털 안쪽 발광 */
    glow(ctx, sx, (yT + yB) / 2, Math.max(140, (yB - yT) * 0.85), th.beacon, 0.18 + 0.10 * blink);
    var kk = Math.max(0.8, k);
    if (yT > H + 10 || yB < hb) { ctx.restore(); return; }
    var aboveOk = (yT - 26 * kk - 14) > hb + 8;
    var ly = aboveOk ? (yT - 26 * kk) : Math.min(yB - 26 * kk, Math.max(hb + 24, yT + 30 * kk));
    glow(ctx, sx, ly, 44, th.beacon, 0.42 + 0.34 * blink);
    ctx.fillStyle = th.steelDk; rr(ctx, sx - 14, ly - 8, 28, 15, 5); ctx.fill();
    ctx.fillStyle = th.steel; rr(ctx, sx - 12, ly - 6.5, 24, 4, 2); ctx.fill();
    ctx.fillStyle = blink > 0.5 ? '#fff2c8' : th.beacon; ctx.beginPath(); ctx.arc(sx, ly, 5.2, 0, TAU); ctx.fill();
    var tip = caveMouthLabel(kind, which);
    ctx.font = '900 14px Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var tw = ctx.measureText(tip).width + 26;
    var chipY = aboveOk ? (ly - 34) : Math.min(yB - 30 * kk, Math.max(hb + 26, Math.min(yT + 46 * kk, H - 24)));
    ctx.fillStyle = 'rgba(10,12,20,0.88)'; rr(ctx, sx - tw / 2, chipY - 13, tw, 26, 9); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 2.2; rr(ctx, sx - tw / 2, chipY - 13, tw, 26, 9); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.fillText(tip, sx, chipY + 0.5);
    ctx.restore();
  }

  /* ═══════════════════════════════════════════════════════════════
     동굴 레이어 메인 (ch7 — 외곽 알파 페이드 + down 출구 하늘 복원 + 아치 포털)
     ═══════════════════════════════════════════════════════════════ */
  function drawCaveLayer(ctx, camX, t) {
    var st = G.stage;
    if (!st || !st.caves || !st.caves.length) return;
    var H = VIEW.H, k = VIEW.k, segs = st.caves, camY = G.camY || 0;
    var th = caveTheme(), sd = st.seed;
    for (var si = 0; si < segs.length; si++) {
      var seg = segs[si], x0 = seg[0], x1 = seg[1], kind = caveKindOf(seg);
      if (x1 < camX - 260 || x0 > camX + W + 260) continue;
      drawCaveGuide(ctx, th, seg, camX, t);
      drawRampGuide(ctx, th, seg, camX, t);

      var mxIn = caveMouthX(seg, -1), mxOut = caveMouthX(seg, 1);

      /* 1) 개활 램프 — 종류별로 외곽부터 260px 알파 페이드 */
      if (kind === 'flat') {
        drawFlatRamp(ctx, th, seg, camX, t, camY, sd, k, -1);
        drawFlatRamp(ctx, th, seg, camX, t, camY, sd, k, 1);
      } else if (kind === 'up') {
        drawUpRamp(ctx, th, seg, camX, t, camY, sd, k, -1);
        drawUpRamp(ctx, th, seg, camX, t, camY, sd, k, 1);
      } else {
        drawDownEntryRamp(ctx, th, seg, camX, t, camY, sd, k);
        drawDownExitRamp(ctx, th, seg, camX, t, camY, sd, k);
      }

      /* 2) 밀폐 통로 (mxIn ~ mxOut) */
      var wa = Math.max(mxIn, camX - 140), wb = Math.min(mxOut, camX + W + 140);
      if (wb > wa) {
        var tp = caveSamplePts(seg, wa, wb, camX, camY);
        if (tp.length >= 2) drawTunnelRun(ctx, th, seg, tp, camX, t, camY, sd, kind);
      }

      /* 3) 입구 안쪽 하늘빛 번짐 + 둥근 암석 포털 */
      drawMouthSpill(ctx, th, seg, camX, camY, -1);
      drawMouthSpill(ctx, th, seg, camX, camY, 1);
      drawCavePortal(ctx, th, seg, camX, t, -1);
      drawCavePortal(ctx, th, seg, camX, t, 1);

      /* 4) 경고등·표지 칩 */
      if (kind === 'flat') { drawFlatMouth(ctx, th, seg, camX, t, -1); drawFlatMouth(ctx, th, seg, camX, t, 1); }
      else { drawVerticalMouth(ctx, th, seg, camX, t, -1); drawVerticalMouth(ctx, th, seg, camX, t, 1); }
    }
  }

  /* ═══════════════════════════════════════════════════════════════
     바위 가장자리 위험 경고 — 은은한 호박색 안내 (즉사 아님, 튕김)
     ═══════════════════════════════════════════════════════════════ */
  function drawCaveDanger(ctx, camX, t) {
    var p = G.player;
    if (!p || G.status !== 'playing' || !G.stage || !G.stage.caves) return;
    var segs = G.stage.caves, R = playerHitR(), camY = G.camY;
    for (var si = 0; si < segs.length; si++) {
      var seg = segs[si];
      if (p.wx < seg[0] || p.wx > seg[1]) continue;
      var g = caveGeomIn(seg, p.wx);
      var dTop = g.ceil ? ((p.wy - R) - g.top) : 9999, dBot = g.bot - (p.wy + R);
      var minD = Math.min(dTop, dBot), NEAR = 34;
      if (minD > NEAR) continue;
      var inten = clamp(1 - Math.max(0, minD) / NEAR, 0, 1) * (0.55 + 0.45 * Math.sin(t * 22));
      var isTop = dTop <= dBot;
      var span = 300;
      var traceEdge = function () {
        ctx.beginPath();
        for (var wx = p.wx - span; wx <= p.wx + span; wx += 14) {
          var wxc = clamp(wx, seg[0], seg[1]);
          var gg = caveGeomIn(seg, wxc);
          var yy = (isTop ? Math.max(-24, gg.top) : gg.bot) + camY;
          if (wx === p.wx - span) ctx.moveTo(wx - camX, yy); else ctx.lineTo(wx - camX, yy);
        }
      };
      var gx0 = p.wx - span - camX, gx1 = p.wx + span - camX;
      var mkGrad = function (r, g2, b, a) {
        var lg = ctx.createLinearGradient(gx0, 0, gx1, 0);
        lg.addColorStop(0, 'rgba(' + r + ',' + g2 + ',' + b + ',0)');
        lg.addColorStop(0.08, 'rgba(' + r + ',' + g2 + ',' + b + ',' + a + ')');
        lg.addColorStop(0.92, 'rgba(' + r + ',' + g2 + ',' + b + ',' + a + ')');
        lg.addColorStop(1, 'rgba(' + r + ',' + g2 + ',' + b + ',0)');
        return lg;
      };
      ctx.save();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      traceEdge(); ctx.strokeStyle = mkGrad(255, 170, 70, 0.30 * inten); ctx.lineWidth = 26; ctx.stroke();
      traceEdge(); ctx.strokeStyle = mkGrad(255, 214, 130, 0.42 * inten); ctx.lineWidth = 10; ctx.stroke();
      ctx.globalCompositeOperation = 'lighter';
      traceEdge(); ctx.strokeStyle = mkGrad(255, 240, 190, 0.55 * inten); ctx.lineWidth = 3.5; ctx.stroke();
      ctx.restore();
    }
  }

  /* ═══════════════════════════════════════════════════════════════
     동굴 배치 하드 불변식 (ch6)
     · 모든 동굴은 앞 동굴 끝 + CAVE_MIN_GAP(750px) 이상 떨어져야 한다
     · 마지막 동굴은 보스 아레나 시작(stageLen - W) - CAVE_ARENA_PAD(150px) 이전에 끝난다
     · 길이: 수직 동굴 ≥ CAVE_MIN_LEN(2400) / 수평 ≥ CAVE_MIN_LEN_FLAT(1480)
     ═══════════════════════════════════════════════════════════════ */
  function sanitizeCaves(segs, stageLen) {
    var out = [], prevEnd = -1e9, i, lim = stageLen - W - CAVE_ARENA_PAD;
    if (!segs || !segs.length) return out;
    for (i = 0; i < segs.length; i++) {
      var s = segs[i];
      var kind = s[2] || 'flat';
      var minLen = kind === 'flat' ? CAVE_MIN_LEN_FLAT : CAVE_MIN_LEN;
      var x0 = Math.max(Math.round(s[0]), prevEnd + CAVE_MIN_GAP);
      var x1 = Math.min(Math.round(s[1]), lim);
      if (x1 - x0 < minLen) continue;
      out.push([x0, x1, kind]);
      prevEnd = x1;
    }
    return out;
  }
  (function enforceCaveInvariants() {
    for (var i = 0; i < STAGES.length; i++) STAGES[i].caves = sanitizeCaves(STAGES[i].caves, STAGES[i].length);
  })();

  /* ═══════════════════════════════════════════════════════════════
     게임 상태 · 로직
     ═══════════════════════════════════════════════════════════════ */
  var VIEW = { W: W, H: 720, k: 1, cw: 0, ch: 0, pw: 0, ph: 0, dpr: 1 };   /* ch9: cw/ch = layout() 가 잰 캔버스 CSS 크기(getBoundingClientRect) — HUD 배율도 같은 값으로 계산해 항상 일치
     ch13: pw/ph = 캔버스 비트맵 픽셀 크기(cw·dpr, ch·dpr) — render() 가 매 프레임 기준 변환을 강제 리셋할 때 사용 */
  /* ch9: 보스 탄막 인접 탄 최소 각도 간격 — 400px 거리에서 ≥ 50px 안전한 회피 틈
        (힐기 체고 지름 30px + 탄 지름 10px = 40px 보다 넓다) */
  var GUN_MIN_STEP = 0.13;    /* guns 연사 인접 탄 간격 (rad) ≈ 52px @400 */
  var FAN_MIN_STEP = 0.128;   /* spread·팬 부채꼴 인접 탄 간격 (rad) ≈ 51px @400 */
  var G = {
    status: 'menu', stageN: 1, diff: 'normal', autoFire: true, save: null,
    t: 0, time: 0, camX: 0, camY: 0, rockHits: 0, stageLen: 5000, pal: null, stage: null, tiles: null, tilesKey: '',
    player: null,
    enemies: [], bullets: [], ebullets: [], missiles: [], mines: [], pickups: [], parts: [], beams: [], rings: [], floats: [],
    boss: null, bossActive: false, bossDefeated: false, bossWarn: 0,
    waves: [], waveIdx: 0, totalToSpawn: 0, remaining: 0, kills: 0,
    score: 0, best: 0,
    lock: { target: null, t: 0 },
    shake: 0, hurtFlash: 0, flashA: 0, empT: 0, clearPhase: null, hitstop: 0, earlyDrops: 0,
    slowT: 0, slowScale: 1,   /* ch8: 보스 격파 슬로모션 잔여(실제 초) · 시간 배율 */
    banner: null, result: null, clearT: 0, resultShown: false,
    selectedStage: 1, menuStagePreview: 1,
    keys: { left: false, right: false, up: false, down: false, fire: false },
    joy: { x: 0, y: 0, active: false },
    uiHeld: { fire: false },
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
  }

  /* ═══════════════════════════════════════════════════════════════
     스테이지 준비
     ═══════════════════════════════════════════════════════════════ */
  /* ch8: ch7 실측 스테이지별 출격 적 수(동굴 맞춤 웨이브 2 제외) — 스테이지별 적 수 +25% 목표의 기준 */
  var SPAWN_BASE = [9, 13, 10, 13, 19, 13, 16, 17, 20, 23, 18, 25, 24, 33, 31];
  function buildWaves(st) {
    var rnd = mulberry32(st.seed * 977 + 13);
    var pool = [];
    var mix = st.mix || {};
    var keys = Object.keys(mix), i, k;
    /* ch8: 스테이지별 적 수 약 +25% — ch7 실측 출격 수 × SPAWN_MUL 목표로 mix 비율대로 배분 (전부 출격) */
    var mixSum = 0;
    for (i = 0; i < keys.length; i++) mixSum += mix[keys[i]];
    var caveAdd = 0;
    (st.caves || []).forEach(function (sg) { caveAdd += 2; });          /* 동굴 맞춤 웨이브 = 2마리 */
    var baseN = SPAWN_BASE[clamp(st.n - 1, 0, 14)];
    /* ch11: 스테이지 길이 +40% — 적 수도 같은 배율(STAGE_LEN_MUL)로 늘려 추가 웨이브가 더 길어진 협곡을 채운다 */
    var targetPool = Math.max(1, Math.round((baseN + caveAdd) * SPAWN_MUL * STAGE_LEN_MUL) - caveAdd);
    var scale = targetPool / Math.max(1, mixSum);
    var alloc = keys.map(function (kk) { return Math.floor(mix[kk] * scale); });
    var used = 0; alloc.forEach(function (v) { used += v; });
    var order = keys.map(function (kk, ii) { return { i: ii, frac: mix[kk] * scale - alloc[ii] - 1e-9 }; });
    if (used < targetPool) {
      order.sort(function (a, b) { return b.frac - a.frac || a.i - b.i; });
      for (var oi = 0; used < targetPool; oi++, used++) alloc[order[oi % order.length].i]++;
    } else if (used > targetPool) {
      order.sort(function (a, b) { return a.frac - b.frac || b.i - a.i; });
      for (var oj = 0; used > targetPool && oj < order.length * 8; oj++) { var idx2 = order[oj % order.length].i; if (alloc[idx2] > 0) { alloc[idx2]--; used--; } }
    }
    for (i = 0; i < keys.length; i++) for (k = 0; k < alloc[i]; k++) pool.push(keys[i]);
    /* 섞기 */
    for (var s = pool.length - 1; s > 0; s--) { var j = Math.floor(rnd() * (s + 1)); var tmp = pool[s]; pool[s] = pool[j]; pool[j] = tmp; }
    var waves = [];
    var nW = Math.max(1, Math.ceil(pool.length / 1.75));
    var span = Math.max(10, st.length - 1250);
    var idx = 0;
    /* ch8: 풀이 남지 않도록 idx 가 pool 을 다 쓸 때까지 웨이브 생성 (기존 nW 컷오버로 적이 버려지던 것 수정) */
    for (var w = 0; idx < pool.length; w++) {
      /* ch11: 한 웨이브 1~2마리로 나눠 — 늘어난 적 수(+40%)가 더 잦은 추가 웨이브로 들어오게 한다 */
      var size = 1 + Math.floor(rnd() * 2.0);
      var group = [];
      for (var g = 0; g < size && idx < pool.length; g++) group.push(pool[idx++]);
      /* 같은 웨이브에 지상+공중 섞기 */
      waves.push({ x: Math.round(860 + Math.min(1, w / Math.max(1, nW - 1)) * span + (rnd() - 0.5) * 120), types: group, done: false });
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
    /* ch8: 무기 계속 장착 — 다음 스테이지(keepScore)는 현재 장착 무기 그대로, 이어하기는 자동 저장된 무기,
       새 출격(Stage 1 새 게임 · 게임오버 후 재도전)은 LV1 리셋 */
    var carryWeapon = keepScore ? (G.player ? (G.player.weapon | 0) : (G.save.weapon | 0)) : (G.save.weapon | 0);
    if (!keepScore && (n === 1 || G.save.weapon == null)) carryWeapon = 0;
    if (keepScore && G.player && G.player.weapon != null) carryWeapon = Math.max(carryWeapon, G.save.weapon | 0);
    carryWeapon = clamp(carryWeapon | 0, 0, 2);
    G.save.weapon = carryWeapon;
    G.time = 0; G.camX = 0; G.camY = 0; G.rockHits = 0; G.stageLen = st.length;
    G.enemies = []; G.bullets = []; G.ebullets = []; G.missiles = []; G.mines = []; G.pickups = []; G.parts = []; G.floats = []; G.rings = [];
    G.boss = null; G.bossActive = false; G.bossDefeated = false; G.bossWarn = 0;
    G.kills = 0; G.empT = 0; G.shake = 0; G.hurtFlash = 0;
    G.homingDowned = 0;   /* ch13: 피격 격추한 적 유도 미사일 수 (검증·통계용) */
    var wv = buildWaves(st);
    G.waves = wv.waves; G.totalToSpawn = wv.total; G.remaining = wv.total; G.waveIdx = 0;
    if (!keepScore) G.score = 0;
    var H = VIEW.H;
    G.player = {
      wx: W * 0.24, wy: H * 0.42, lives: 5, maxLives: 7, missiles: 8, maxMissiles: 12,
      weapon: carryWeapon, fireCd: 0, missileCd: 0, invulnT: 1.2, spawnInvuln: 1.2,
      facing: 1, faceTarget: 1, faceX: 1, shieldT: 0, hitT: 0, rotor: 0, tilt: 0, muzzle: 0, boost: 0, trailT: 0,
      bumpY: 0, rockT: 0
    };
    G.clearPhase = null; G.hitstop = 0;
    G.slowT = 0; G.slowScale = 1;
    G.earlyDrops = n === 1 ? 3 : (n <= 3 ? 1 : 0);
    G.lifeDropT = 18; G.robotKills = 0; G.lifeDropCount = 0;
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
      dropPickup(G.camX + W * 0.70, H * 0.52, '1up');
    }
    G.save.lastStage = n; persist();
    syncHud(true);
  }

  /* ═══════════════════════════════════════════════════════════════
     ch11: 적 공기 통로 구속 — 비행 적이 지면·강·동굴 바닥·천장 바위 속으로 파고들지 않는다
     (5판 하강 램프 앞에서 호버봇이 강/지면 아래로 내려가던 버그 수정)
     · 바닥 enemyFloorAt(wx): 그 월드 x 에서 '화면에 실제로 보이는' 바닥면 (world y)
       - 개활 협곡: 지상 지면선 groundY(wx)
       - down 동굴 진입/출구 페이드 구간(CAVE_BLEND 260px): 구덩이가 드러나는 만큼만 지면→동굴 바닥으로 선형 블렌드
         (램프가 카메라보다 깊은 쪽이라도 화면에 아직 드러나지 않은 구덩이 속으로 적이 내려가지 않는다)
       - 그 외 동굴 내부: 동굴 바닥 cg.bot (밀폐 통로·상승 램프·수평 터널 포함)
     · 천장 enemyCeilAt(wx): ceil 통로 안이면 cg.top(하늘 한계선보다 위로는 못 올라감), 개활이면 하늘 한계선
     · 구속 규칙: y ≤ 바닥 - r - 12 / ceil 통로 안에서는 y ≥ 천장 + r + 10
     ═══════════════════════════════════════════════════════════════ */
  function enemyFloorAt(wx) {
    var cg = caveGeomAt(wx);
    if (!cg.on) return groundY(wx);
    if (cg.kind === 'down' && cg.seg) {
      var s = cg.seg, gy = groundY(wx);
      var f = Math.min(clamp((wx - s[0]) / CAVE_BLEND, 0, 1), clamp((s[1] - wx) / CAVE_BLEND, 0, 1));
      if (f < 1) return lerp(gy, cg.bot, f);
    }
    return cg.bot;
  }
  function enemyCeilAt(wx) {
    var cg = caveGeomAt(wx);
    /* 그 위치의 세계 깊이(shift) 기준 하늘 한계선 — 플레이어의 화면 고정 skyTop 을 그대로 쓰면
       카메라 깊이와 다른 x(깊은 동굴 속에서 본 바깥 등)에서 천장<바닥 모순이 생긴다 */
    var skyTop = VIEW.H * CAVE_OPEN_TOP + 26 * VIEW.k + caveShiftAt(wx);
    if (cg.on && cg.ceil) return Math.max(cg.top, skyTop);
    return skyTop;
  }
  /* 비행 적 1기 — 매 프레임 보이는 공기 통로 안으로 구속 (바닥 -r-12 / 천장 +r+10) */
  function containAir(e) {
    var lo = enemyCeilAt(e.wx) + e.r + 10;
    var hi = enemyFloorAt(e.wx) - e.r - 12;
    if (hi < lo) { lo = hi = (lo + hi) * 0.5; }
    if (e.cy < lo) e.cy = lo; else if (e.cy > hi) e.cy = hi;
  }

  /* ═══════════════════════════════════════════════════════════════
     적 소환
     ═══════════════════════════════════════════════════════════════ */
  function spawnGround(type, wx) {
    var def = ENEMY_DEFS[type], df = diff(), st = G.stage;
    var hp = Math.round(def.hp * df.hpMul * (1 + (st.n - 1) * 0.03));
    var e = {
      id: G.enemySeq++, type: type, air: false, wx: wx, cy: 0, r: def.r * ENEMY_SCALE, hp: hp, maxHp: hp, alive: true,
      t: Math.random() * 5, fireT: rand(0.7, 1.9) * df.atkInt, burst: 0, burstT: 0, flash: 0, phase: Math.random() * 6.28,
      add: false, dead: false, deadT: 0, aim: Math.PI, facing: -1, cannonT: rand(1.6, 3.0)
    };
    /* ch11: 지상 유닛은 보이는 바닥면(enemyFloorAt) 위에 나란히 선다 — 지면·램프 속에 묻히지 않는다 */
    e.cy = enemyFloorAt(wx) - def.off * ENEMY_SCALE;
    G.enemies.push(e);
    return e;
  }
  function spawnAir(type, wx, altY, isAdd) {
    var def = ENEMY_DEFS[type], df = diff(), st = G.stage;
    var hp = Math.round(def.hp * df.hpMul * (1 + (st.n - 1) * 0.03));
    var H = VIEW.H;
    var e = {
      id: G.enemySeq++, type: type, air: true, wx: wx, cy: (altY || H * 0.3), baseY: 0, r: def.r * ENEMY_SCALE, hp: hp, maxHp: hp, alive: true,
      t: 0, fireT: rand(0.9, 2.0) * df.atkInt, burst: 0, burstT: 0, flash: 0, phase: Math.random() * 6.28,
      add: !!isAdd, dead: false, deadT: 0, rotor: Math.random() * 6, tilt: 0, gunGlow: 0, spawnX: wx, aim: Math.PI, facing: -1, seed1: Math.random() * 6.28
    };
    /* ch11: 소환 즉시 보이는 공기 통로 안으로 보정 (지면·강·천장 바위 밖에서 등장) */
    containAir(e);
    e.baseY = e.cy;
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
    var p = G.player; if (!p) return;
    var lockCam = G.bossActive || G.bossDefeated || G.clearPhase;
    if (!lockCam) {
      var target = clamp(p.wx - W * 0.36, 0, camMaxX());
      G.camX += (target - G.camX) * Math.min(1, dt * 5.5);
      if (G.camX < 0) G.camX = 0;
      if (G.camX > camMaxX()) G.camX = camMaxX();
    }
    /* 세로 카메라 camY: 동굴 world 이동량의 반대 — 상층 동굴에서 솟고 지하 동굴에서 내려간다 */
    var tgtY = lockCam ? 0 : -caveShiftAt(p.wx);
    G.camY += (tgtY - G.camY) * Math.min(1, dt * 6.5);
    if (Math.abs(tgtY - G.camY) < 0.05) G.camY = tgtY;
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
    /* 월드 좌우 한계 [MIN_WX, stageLen-70] */
    var minW = MIN_WX, maxW = maxWx();
    if (p.wx < minW) p.wx = minW;
    if (p.wx > maxW) p.wx = maxW;
    /* 세로 한계: 화면 하늘 천장(하늘 상한은 화면 기준 → camY 보정) / 지면 / 동굴 통로 */
    var minY = H * CAVE_OPEN_TOP + 26 * k - G.camY;
    var maxY = groundY(p.wx) - 44 * k;
    var cg = caveGeomAt(p.wx);
    var R = playerHitR();
    if (cg.on) {
      if (cg.ceil) minY = Math.max(minY, cg.top + R);
      maxY = cg.bot - R;
      if (minY > maxY) { minY = maxY = cg.bot - R; }
    }
    /* 바위 벽(천장·바닥·비탈·절벽)에 닿아도 즉사하지 않는다 — 매끄럽게 튕기며 불꽃만 (0 피해) */
    if (cg.on) {
      if (cg.ceil && p.wy - R < cg.top) { p.wy = cg.top + R; rockBounce(p, 'top', cg.top); }
      if (p.wy + R > cg.bot) { p.wy = cg.bot - R; rockBounce(p, 'bottom', cg.bot); }
    }
    if (p.bumpY) { p.wy += p.bumpY * dt; p.bumpY *= Math.max(0, 1 - 8 * dt); if (Math.abs(p.bumpY) < 8 * k) p.bumpY = 0; }
    p.wy = clamp(p.wy, minY, maxY);
    /* 상승·하강 기울기 */
    var targetTilt = clamp(mvy * 0.26, -0.32, 0.32);
    p.tilt = lerp(p.tilt, targetTilt, Math.min(1, dt * 9));
    p.rotor += dt * 22;
    if (p.muzzle > 0) p.muzzle = Math.max(0, p.muzzle - dt * 9);
    if (p.boost > 0) p.boost = Math.max(0, p.boost - dt * 2.5);
    if (p.invulnT > 0) p.invulnT -= dt;
    if (p.spawnInvuln > 0) p.spawnInvuln -= dt;
    if (p.shieldT > 0) p.shieldT -= dt;
    if (p.hitT > 0) p.hitT -= dt;
    if (p.rockT > 0) p.rockT -= dt;
    if (p.fireCd > 0) p.fireCd -= dt;
    if (p.missileCd > 0) p.missileCd -= dt;
    if (G.empT > 0) G.empT -= dt;

    /* 기본 무기(기관포)는 항상 자동 발사 — 바라보는 방향으로.
       ch11: 보스 격파 순간(슬로모션 dying)부터 승리 활주(clearPhase)까지는 자동 사격 중지 —
       승리 세리머니 화면에 시안 탄이 줄줄이 남지 않도록 */
    if (p.fireCd <= 0 && !victoryCeaseFire()) shootGun();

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
    if (G.empT > 0 || G.debugNoLock) cand = null;
    if (cand !== lock.target) { lock.target = cand; lock.t = 0; }
    else if (cand) lock.t = Math.min(0.45, lock.t + dt);
  }
  function lockReady() { return G.lock.target && G.lock.t >= 0.45; }

  /* ch11: 보스 격파 직후(슬로모션 dying ~ clearPhase 승리 활주)에는 자동 사격·미사일을 멈춘다 */
  function victoryCeaseFire() {
    return !!(G.bossDefeated || G.clearPhase || (G.boss && G.boss.state === 'dying'));
  }

  function tryMissile() {
    var p = G.player, f = p.facing || 1;
    if (G.status !== 'playing') return false;
    if (victoryCeaseFire()) return false;   /* ch11: 보스 격파 후에는 미사일도 나가지 않는다 */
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
    if (!G.boss && !G.bossDefeated) {
      /* ch9: 동굴 안에서 적을 전멸시켜도 보스는 플레이어가 동굴 밖(개활 구역)에 나온 뒤에만 등장.
         동굴 안에서 보스가 뜨면 카메라가 잠기며 camY 가 0 으로 돌아가, 동굴 world 좌표와 화면이
         어긋나 탄이 벽으로 오인돼 사라지고 보스에게 닿지 않는 버그가 있었다. */
      var pW9 = G.player, cgW9 = pW9 ? caveGeomAt(pW9.wx) : null;
      var inCaveW9 = !!(cgW9 && cgW9.on && cgW9.d > 0);
      if ((G.waveIdx >= G.waves.length && G.remaining <= 0 && !inCaveW9) || G.camX >= camMaxX() - 1) spawnBoss();
    }
  }

  function enemyAimPoint(e) { return { x: e.wx + 20, y: e.cy - (e.air ? 0 : 12) }; }
  function aimAtPlayer(fromX, fromY) { var p = G.player; return Math.atan2(p.wy - fromY, p.wx - fromX); }

  function fireEnemyBullet(x, y, ang, spd, dmg, r, kind, col) {
    G.ebullets.push({ x: x, y: y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, dmg: dmg, r: (r || 6) * EB_SCALE, kind: kind || 'shot', life: 5.5, col: col || '#FF1F5A', t: 0 });
  }
  function fireHoming(x, y, ang, spd, dmg) {
    /* ch7: 한 바퀴 가까이 선회하며 추격 → 3.2~3.8초 연료 소진 → 엔진 꺼지고 낙하해 지면/동굴 바닥에 추락 */
    /* ch13: hp = 플레이어 탄으로 격추당하기까지 버틸 명중 횟수(발칸·트리플 1뎀 × 2발, 플라즈마는 2뎀 × 1발) */
    G.ebullets.push({ x: x, y: y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, spd: spd, dmg: dmg, r: 9 * EB_SCALE, kind: 'homing',
      life: 8.2, col: '#FF1F5A', t: 0, smokeT: 0, turn: 2.95, fuel: rand(3.2, 3.8), age: 0, burned: false,
      sputterT: 0, totalTurn: 0, startAng: ang, hp: HOMING_INTERCEPT_HP, hitT: 0 });
  }

  /* ch13: 적 유도 미사일 피격 격추 — 작은 폭발·연기 + 짧은 효과음 + 소량 점수 */
  function downHoming(he, idx) {
    var df = diff();
    boom(he.x, he.y, 24, '#ffe27a', '#ff7a2e');
    for (var sm = 0; sm < 4; sm++) addPart({ k: 'smoke', x: he.x + rand(-6, 6), y: he.y + rand(-6, 6), vx: rand(-26, 26), vy: rand(-42, -6), life: rand(0.45, 0.75), max: 0.75, size: rand(8, 12), col: 'rgba(70,66,76,0.72)' });
    G.rings.push({ x: he.x, y: he.y, t: 0, dur: 0.30, r0: 8, r1: 44, col: '#ffe9a8', w: 4 });
    var sc = Math.round(HOMING_INTERCEPT_SCORE * df.scoreMul);
    G.score += sc;
    addFloat(he.x, he.y - 14, '+' + sc, '#ffd34d');
    G.homingDowned = (G.homingDowned || 0) + 1;
    sfx('hit');
    if (idx != null) G.ebullets.splice(idx, 1);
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
      if (!e.air) {
        /* ch11: 지상 유닛은 보이는 바닥면(enemyFloorAt) 위에 선다 */
        e.cy = enemyFloorAt(e.wx) - def.off * ENEMY_SCALE;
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
          e.cy = enemyFloorAt(e.wx) - def.off * ENEMY_SCALE;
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
          e.cy = enemyFloorAt(e.wx) - def.off * ENEMY_SCALE;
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
        /* ch11: 매 프레임 보이는 공기 통로 안으로 — baseY 도 통로 안으로 보정하고 진폭도 틈에 맞춤 */
        var dLo = enemyCeilAt(e.wx) + e.r + 10, dHi = enemyFloorAt(e.wx) - e.r - 12;
        if (dHi < dLo) dLo = dHi = (dLo + dHi) * 0.5;
        e.baseY = clamp(e.baseY, dLo, dHi);
        e.cy = e.baseY + Math.sin(e.t * 3.1 + e.phase) * Math.min(34 * VIEW.k, (dHi - dLo) * 0.5);
        containAir(e);
        e.rotor = (e.rotor || 0) + dt * 30;
        if (onScreen) {
          e.fireT -= dt;
          if (e.fireT <= 0) { e.fireT = 2.8 * df.atkInt * rand(0.85, 1.2); e.gunGlow = 1; fireEnemyBullet(e.wx - 18, e.cy, aimAtPlayer(e.wx - 18, e.cy), 260 * df.bulletSpd, 7, 5, 'shot', '#ff9a5a'); }
        }
        if (e.wx < scrL) { e.alive = false; continue; }
      } else if (e.type === 'heli') {
        var tgtX = G.camX + W * 0.64 + Math.sin(e.t * 0.7 + e.phase) * 130;
        var tgtY = p.wy + Math.sin(e.t * 1.4 + e.phase) * 76 * VIEW.k;
        /* ch11: 목표 고도도 보이는 공기 통로(천장+r+10 ~ 바닥-r-12) 안으로 구속 */
        var hLo = enemyCeilAt(e.wx) + e.r + 10, hHi = enemyFloorAt(e.wx) - e.r - 12;
        if (hHi < hLo) hLo = hHi = (hLo + hHi) * 0.5;
        var dxh = tgtX - e.wx, dyh = clamp(tgtY, hLo, hHi) - e.cy;
        e.wx += clamp(dxh * 1.3, -150, 150) * dt;
        e.cy += clamp(dyh * 1.5, -140, 140) * dt;
        containAir(e);   /* ch11: 이동 후에도 지면·강·바위 밖으로 못 나감 */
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
        /* ch11: 목표 고도도 보이는 공기 통로 안으로 구속 — 하강 램프 앞에서 강/지면 아래로 내려가지 않는다 */
        var bLo = enemyCeilAt(e.wx) + e.r + 10, bHi = enemyFloorAt(e.wx) - e.r - 12;
        if (bHi < bLo) bLo = bHi = (bLo + bHi) * 0.5;
        var dxb = tgtX2 - e.wx, dyb = clamp(tgtY2, bLo, bHi) - e.cy;
        e.wx += clamp(dxb * 1.7, -210, 210) * dt;
        e.cy += clamp(dyb * 2.3, -200, 200) * dt;
        e.wx = clamp(e.wx, 40, maxWx());
        containAir(e);   /* ch11: 이동 후에도 지면·강·바위 밖으로 못 나감 */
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
      /* 손상 상태: 체력 50% 아래면 검은 연기·불티가 피어오른다 */
      if (e.hp < e.maxHp * 0.5 && onScreen) {
        e.smokeT = (e.smokeT == null ? 0 : e.smokeT) - dt;
        if (e.smokeT <= 0) {
          e.smokeT = 0.11 + Math.random() * 0.06;
          addPart({ k: 'smoke', x: e.wx + rand(-e.r * 0.4, e.r * 0.4), y: e.cy + rand(-e.r * 0.3, e.r * 0.3), vx: rand(-14, 14), vy: rand(-46, -18), life: rand(0.5, 0.9), max: 0.9, size: rand(6, 11), col: 'rgba(40,40,48,0.7)' });
          if (Math.random() < 0.45) addPart({ k: 'fire', x: e.wx + rand(-e.r * 0.3, e.r * 0.3), y: e.cy + rand(-10, 10), vx: rand(-20, 20), vy: rand(-40, -10), life: 0.18, max: 0.18, size: rand(5, 9), col: '#ff9a3a' });
        }
      }
      /* 비행 유닛 배기 꼬리 (옅은 추진 연기) */
      if (e.air && onScreen) {
        e.trailT = (e.trailT == null ? 0 : e.trailT) - dt;
        if (e.trailT <= 0) {
          e.trailT = 0.12;
          if (e.type === 'drone') addPart({ k: 'smoke', x: e.wx + 22, y: e.cy + rand(-3, 3), vx: 34, vy: rand(-8, 8), life: 0.34, max: 0.34, size: rand(4, 7), col: 'rgba(190,205,230,0.45)' });
          else if (e.type === 'heli') addPart({ k: 'smoke', x: e.wx + 30, y: e.cy + rand(-4, 4), vx: 40, vy: rand(-8, 8), life: 0.36, max: 0.36, size: rand(5, 8), col: 'rgba(205,215,235,0.5)' });
          else addPart({ k: 'smoke', x: e.wx + rand(-8, 8), y: e.cy + 26 * VIEW.k, vx: rand(-6, 6), vy: 40, life: 0.3, max: 0.3, size: rand(4, 7), col: 'rgba(190,170,240,0.45)' });
        }
      }
      /* 접촉 피해 */
      if (p && p.lives > 0 && Math.abs(e.wx - p.wx) < e.r * 0.62 + 16 && Math.abs(e.cy - p.wy) < e.r * 0.62 + 16) {
        if (e.air) { hurtPlayer(1); killEnemy(e, false); }
        else { hurtPlayer(1); }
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
    /* 드롭: 로봇은 확률이 높다 + 스테이지 1 초반 확정 드롭 + ch7 엘리트 격추 2기마다 1UP 확정 */
    var chance = (robot ? 0.85 : (e.add ? 0.12 : 0.32)) * df.dropMul;
    if (robot && byPlayer && !e.add) G.robotKills = (G.robotKills || 0) + 1;
    if (byPlayer && robot && !e.add && G.robotKills % 2 === 0) {
      dropPickup(e.wx, e.cy, '1up'); G.lifeDropCount = (G.lifeDropCount || 0) + 1;
    } else if (byPlayer && G.earlyDrops > 0 && !e.add) {
      var seq = ['pow', '1up', 'msl'];
      dropPickup(e.wx, e.cy, seq[(3 - G.earlyDrops) % 3]);
      G.earlyDrops--;
    } else if (Math.random() < chance) {
      dropPickup(e.wx, e.cy);
    }
  }

  /* 아이템이 놓일 수 있는 실제 플레이 가능 공기 구간 (world y) — ch7 */
  function pickupAirLimits(wx) {
    var H = VIEW.H, k = VIEW.k, g = caveGeomAt(wx), lo, hi;
    if (g.on) {
      lo = g.top + (g.ceil ? 40 : 36);
      hi = g.bot - 42;
    } else {
      lo = H * CAVE_OPEN_TOP + 26 * k + 36;
      hi = groundY(wx) - 42;
    }
    if (hi < lo + 10) { var mid = (lo + hi) / 2; lo = mid - 6; hi = mid + 6; }
    return { lo: lo, hi: hi };
  }
  function clampPickupAir(pk) {
    pk.x = clamp(pk.x, MIN_WX + 24, maxWx() - 24);
    var lim = pickupAirLimits(pk.x);
    if (pk.y < lim.lo) pk.y = lim.lo;
    if (pk.y > lim.hi) pk.y = lim.hi;
  }
  function dropPickup(x, y, forceType) {
    var p = G.player;
    var type = forceType;
    if (!type) {
      var r = Math.random();
      if (p.lives <= 2 && r < 0.36) type = '1up';
      else if (r < 0.22) type = 'pow';
      else if (r < 0.44) type = 'msl';
      else if (r < 0.68) type = 'shd';
      else type = '1up';
    }
    if (type === 'hp' || type === 'flr') type = type === 'hp' ? '1up' : 'msl';
    var pk = { x: x, y: y, type: type, seed: Math.random() * 6.28, t: 0 };
    clampPickupAir(pk);
    G.pickups.push(pk);
  }

  /* ═══════════════════════════════════════════════════════════════
     보스
     ═══════════════════════════════════════════════════════════════ */
  function spawnBoss() {
    if (G.boss || G.bossDefeated) return;
    var st = G.stage, def = BOSSES[st.boss], df = diff();
    /* ch7: 외계 드레드노트 전함 — ch6 대비 HP≈1.3× 추가 상향 + 실드 강화 */
    var hp = Math.round((1700 + st.n * 380) * def.hpMul * df.hpMul);
    var hr = BOSS_HIT[def.kind], sc = def.scale;
    var H = VIEW.H;
    var shMax = def.trait === 'shield' ? Math.round(def.shield * (1.55 + st.n * 0.07) * df.hpMul) : 0;
    var b = {
      def: def, kind: def.kind, name: def.name, col: def.col,
      x: G.camX + W + 300, y: H * 0.44, homeX: G.camX + W * (def.kind === 'fortress' ? 0.66 : 0.70), homeY: H * 0.44,
      hp: hp, maxHp: hp, shield: shMax, shieldMax: shMax, shieldRegenT: 0,
      phase: 1, t: 0, state: 'enter', hitFlash: 0, rotor: 0, gunGlow: 0,
      hitT: 0, hitPulse: 0, hpPulse: 0, hitFxT: 0,   /* ch13: 피격 실루엣·펀치·HP바 펄스용 타이머 */
      hitRx: hr[0] * sc * BOSS_SIZE_MUL, hitRy: hr[1] * sc * BOSS_SIZE_MUL,
      next: [], burst: null, mqueue: null, bqueue: null, laser: null, emp: null, spiral: null, spiralDir: 1,
      charge: null, deadT: 0, dyingT: 0, boomT: 0, phaseShown: false,
      enraged: false, escortT: 2.2, fanT: 2.8, smokeT: 0, corePulse: 0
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
    var enr = b.phase >= 2;
    if (pat.t === 'guns' || pat.t === 'aimed') {
      /* 조준 연사(aimed burst): ch7 더 촘촘하고 빠르게, 격노 시 2발 추가
         ch9: 무작위 지터 대신 좌우 번갈아 지그재그 — 인접 탄 각도 간격 ≥ GUN_MIN_STEP(0.13 rad ≈ 52px@400) 보장 */
      var gn = (pat.n || 3) + (enr ? 2 : 1);
      b.burst = { n: gn, i: 0, t: 0, every: enr ? 0.068 : 0.092, spread: Math.max((pat.spread || 0.12) * (enr ? 1.10 : 1), GUN_MIN_STEP * 0.5), spd: 315 * df.bulletSpd * (enr ? 1.10 : 1), dmg: 9, src: 'gun' };
      b.gunGlow = 1; sfx('gun');
    } else if (pat.t === 'spread') {
      var n = (pat.n || 5) + (enr ? 2 : 1);
      /* ch9: 부채꼴 호가 너무 좁으면 인접 탄이 포개지므로 최소 간격(FAN_MIN_STEP)만큼 호를 넓힌다 */
      var arc = Math.max((pat.arc || 0.5) * (enr ? 1.08 : 1), FAN_MIN_STEP * (n - 1)), base = bossAim(b);
      if (enr) {
        /* 격노(2페이즈): 위·아래 두 갈래 팬 탄막 (dual fan) */
        var n2 = Math.max(4, Math.ceil(n * 0.72)), arc2 = Math.max(arc * 0.88, FAN_MIN_STEP * (n2 - 1));
        for (var f2 = 0; f2 < 2; f2++) {
          var b2 = base + (f2 === 0 ? -0.25 : 0.25);
          for (var i2 = 0; i2 < n2; i2++) {
            var a3 = b2 + (i2 - (n2 - 1) / 2) * (arc2 / Math.max(1, n2 - 1));
            fireEnemyBullet(b.x - b.hitRx * 0.55, b.y + (f2 === 0 ? -b.hitRy * 0.2 : b.hitRy * 0.2), a3, 285 * df.bulletSpd, 10, 7, 'shot', b.col.accent);
          }
        }
      } else {
        for (var i = 0; i < n; i++) {
          var a = base + (i - (n - 1) / 2) * (arc / Math.max(1, n - 1));
          fireEnemyBullet(b.x - b.hitRx * 0.55, b.y + 6, a, 285 * df.bulletSpd, 10, 7, 'shot', b.col.accent);
        }
      }
      sfx('cannon');
    } else if (pat.t === 'spiral') {
      /* 방사형 회전 나선탄 — 연속 발사하며 각도가 회전 */
      b.spiral = { n: (pat.n || 9) + (enr ? 4 : 0), t: 0, every: enr ? 0.052 : 0.074,
        ang: bossAim(b), dir: (pat.dir || (b.spiralDir = -(b.spiralDir || 1))), arms: enr ? 4 : 2,
        step: 0.34, spd: 238 * df.bulletSpd * (enr ? 1.10 : 1), dmg: 9, r: 6.4, col: b.col.glow };
      b.gunGlow = 1; sfx('cannon');
    } else if (pat.t === 'missiles') {
      b.mqueue = { n: (pat.n || 2) + (enr ? 2 : 1), t: 0, every: enr ? 0.10 : 0.145, spd: 265 * df.homingSpd * (enr ? 1.14 : 1), dmg: 15, spread: pat.spread || 0.3 };
      sfx('arrow');
    } else if (pat.t === 'turrets') {
      var tn = enr ? 4 : 3;
      for (var k = 0; k < tn; k++) {
        var sp4 = k - (tn - 1) / 2;
        var a2 = bossAim(b) + sp4 * Math.max(0.19, FAN_MIN_STEP);
        fireEnemyBullet(b.x - b.hitRx * 0.2, b.y + sp4 * b.hitRy * 0.5, a2, 275 * df.bulletSpd, 8, 6, 'shot', b.col.glow);
      }
      b.gunGlow = 1; sfx('gun');
    } else if (pat.t === 'laser') {
      if (!b.laser) {
        var ys = [p.wy];
        if (enr) {
          /* 격노: 2단 레이저 — 위·아래 두 줄 (붉은 경고선이 먼저 그려진다) */
          var off2 = 104 * VIEW.k * (p.wy > VIEW.H * 0.5 ? -1 : 1);
          var y1 = clamp(p.wy + off2, VIEW.H * 0.20, groundY(p.wx) - 70 * VIEW.k);
          if (Math.abs(y1 - p.wy) > 36 * VIEW.k) ys.push(y1);
        }
        var baseYs = ys.slice();
        b.laser = { phase: 'tele', t: 0, tele: enr ? 0.54 : 0.82, dur: (pat.dur || 0.55) + (enr ? 0.10 : 0), dmg: pat.dmg || 22, ys: ys, baseYs: baseYs, hit: ys.map(function () { return false; }), sweeps: enr };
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
      b.bqueue = { n: (pat.n || 3) + (enr ? 3 : 1), t: 0, every: enr ? 0.11 : 0.135 };
    } else if (pat.t === 'adds') {
      var kinds = (pat.kinds || ['drone']).slice(); if (enr) { kinds.push('drone'); kinds.push('drone'); }
      for (var q = 0; q < kinds.length; q++) {
        var kd = kinds[q];
        spawnEnemyAt(kd, G.camX + W + 70 + q * 90, VIEW.H * (kd === 'heli' ? 0.26 : 0.4), true);
      }
      sfx('spawn');
    } else if (pat.t === 'charge') {
      var p2 = G.player;
      var toX = Math.max(G.camX + W * 0.34, p2.wx + 70);
      var toY = clamp(p2.wy, VIEW.H * 0.14, groundY(p2.wx) - 120);
      b.charge = { t: 0, dur: enr ? 1.25 : 1.5, out: enr ? 0.42 : 0.5, fromX: b.x, fromY: b.y, toX: toX, toY: toY, hit: false };
      b.state = 'charge'; sfx('whoosh');
    }
  }

  function updateBoss(dt) {
    var b = G.boss;
    if (!b) return;
    var p = G.player, df = diff(), H = VIEW.H;
    b.t += dt;
    if (b.hitFlash > 0) b.hitFlash -= dt * 9;
    /* ch13: 피격 표현 타이머 감쇠 (실루엣 0.09초 · 펀치 · HP바 펄스) */
    if (b.hitT > 0) b.hitT = Math.max(0, b.hitT - dt);
    if (b.hitPulse > 0) b.hitPulse = Math.max(0, b.hitPulse - dt * 7);
    if (b.hpPulse > 0) b.hpPulse = Math.max(0, b.hpPulse - dt * 4.5);
    if (b.hitFxT > 0) b.hitFxT -= dt;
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
      /* ch8: 슬로모션 보스 격파 연출 (0.42× · 실제 3.0초) — 장갑 곳곳에 단계별 연쇄 폭발 → 마지막 큰 화염 */
      b.dyingT += dt; b.boomT -= dt;
      var ddur = b.dyingDur || (BOSS_DYING_SEC * BOSS_DYING_MO);
      var du = clamp(b.dyingT / ddur, 0, 1);
      if (b.boomT <= 0) {
        b.boomT = lerp(0.075, 0.135, du);
        var bx = b.x + rand(-b.hitRx * 0.85, b.hitRx * 0.85), by = b.y + rand(-b.hitRy * 0.85, b.hitRy * 0.85);
        boom(bx, by, rand(26, 44) + du * 58, '#ffe27a', '#ff5a2e');
        addShake(3 + du * 7); sfx('explosion');
        for (var dbg = 0; dbg < 2; dbg++) addPart({ k: 'debris', x: bx, y: by, vx: rand(-170, 170), vy: rand(-210, -30), life: rand(0.7, 1.3), max: 1.3, size: rand(3, 6), col: '#3a3f4e' });
      }
      /* 단계별 연쇄 폭발: 35% → 62% → 84% 지점에서 큰 충격파 링 + 플래시 */
      var chainAt = [0.35, 0.62, 0.84];
      if (b.chain == null) b.chain = 0;
      while (b.chain < chainAt.length && du >= chainAt[b.chain]) {
        var cs = chainAt[b.chain]; b.chain++;
        G.rings.push({ x: b.x, y: b.y, t: 0, dur: 0.9, r0: 20, r1: Math.max(110, b.hitRx * 0.9) + cs * 130, col: cs > 0.7 ? '#ffb04a' : '#ffe27a', w: 8 + cs * 6 });
        boom(b.x + rand(-40, 40), b.y + rand(-30, 30), 72 + cs * 52, '#fff2c0', '#ff7a2e');
        addShake(6 + cs * 8); G.flashA = Math.max(G.flashA, 0.10 + cs * 0.12);
        sfx('explosion');
      }
      b.x += 7 * dt; b.y += Math.sin(b.t * 20) * 8 * dt;
      if (b.dyingT >= ddur) finishBoss();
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
      b.phase = 2; b.enraged = true; b.escortT = 1.5; b.fanT = 2.0;
      b.next = b.next.map(function (v, ii) { return Math.min(v, b.t + 0.35 + ii * 0.20); });
      showBanner('PHASE 2', b.name + ' 격노!', 1.4, 'warn'); sfx('alert'); sfx('special'); G.flashA = 0.55; addShake(16);
      G.rings.push({ x: b.x, y: b.y, t: 0, dur: 0.75, r0: 30, r1: 460 * VIEW.k + 130, col: '#ff4a2a', w: 11 });
      G.rings.push({ x: b.x, y: b.y, t: 0, dur: 0.5, r0: 12, r1: 300 * VIEW.k + 90, col: '#ffb04a', w: 5 });
      /* 격노 진입 노바 — 첫 회전 나선탄 한 줄 + 충격파 */
      b.spiral = { n: 12, t: 0.25, every: 0.055, ang: bossAim(b) + 0.6, dir: (b.spiralDir = -(b.spiralDir || 1)), arms: 4, step: 0.30, spd: 225 * df.bulletSpd, dmg: 9, r: 6.4, col: b.col.accent };
    }
    if (b.phase >= 2) {
      /* ── 격노 모드: ① 호위 드론 소환 (최대 4기) ② 양갈래 팬 탄막 ③ 손상 연기·불티 ── */
      b.escortT -= dt;
      if (b.escortT <= 0) {
        b.escortT = 7.0;
        var aliveAdds = 0;
        for (var q4 = 0; q4 < G.enemies.length; q4++) if (G.enemies[q4].alive && G.enemies[q4].add && G.enemies[q4].air) aliveAdds++;
        if (aliveAdds < 4) {
          spawnEnemyAt('drone', G.camX + W + 80, b.y + rand(-70, 40) * VIEW.k, true);
          spawnEnemyAt('drone', G.camX + W + 170, b.y + rand(-70, 40) * VIEW.k, true);
          sfx('spawn');
        }
      }
      b.fanT -= dt;
      if (b.fanT <= 0) {
        b.fanT = 3.5;
        var baseF = bossAim(b), nF = 5;
        for (var ff = 0; ff < 2; ff++) {
          var bf = baseF + (ff === 0 ? -0.28 : 0.28);
          for (var jf = 0; jf < nF; jf++) {
            var af = bf + (jf - (nF - 1) / 2) * FAN_MIN_STEP;
            fireEnemyBullet(b.x - b.hitRx * 0.4, b.y + (ff === 0 ? -b.hitRy * 0.25 : b.hitRy * 0.25), af, 280 * df.bulletSpd, 9, 6.5, 'shot', b.col.accent);
          }
        }
        b.gunGlow = 1; sfx('cannon');
      }
      b.smokeT -= dt;
      if (b.smokeT <= 0) {
        b.smokeT = 0.10 + Math.random() * 0.06;
        addPart({ k: 'smoke', x: b.x + rand(-b.hitRx * 0.7, b.hitRx * 0.7), y: b.y + rand(-b.hitRy * 0.6, b.hitRy * 0.6), vx: rand(-24, 24), vy: rand(-60, -20), life: rand(0.6, 1.1), max: 1.1, size: rand(10, 20), col: 'rgba(34,34,42,0.72)' });
        if (Math.random() < 0.4) addPart({ k: 'fire', x: b.x + rand(-b.hitRx * 0.6, b.hitRx * 0.6), y: b.y + rand(-b.hitRy * 0.5, b.hitRy * 0.5), vx: rand(-30, 30), vy: rand(-60, -10), life: 0.2, max: 0.2, size: rand(7, 12), col: '#ff9a3a' });
      }
    }
    var pMul = (b.phase >= 2 ? 0.44 : 0.78) * df.atkInt;
    for (var i = 0; i < b.def.patterns.length; i++) {
      if (b.t >= b.next[i]) {
        var pat = b.def.patterns[i];
        b.next[i] = b.t + pat.cd * pMul * rand(0.92, 1.1);
        execBossPattern(b, pat);
      }
    }
    /* 기관포 버스트 — ch9: 좌우 번갈아 지그재그 발사로 인접 탄 간격 ≥ GUN_MIN_STEP */
    if (b.burst) {
      b.burst.t -= dt;
      if (b.burst.t <= 0) {
        b.burst.t = b.burst.every; b.burst.n--;
        var bgi = b.burst.i++;
        var bgMag = b.burst.spread * (0.62 + 0.38 * (((bgi * 3) % 4) / 3));
        var a = bossAim(b) + ((bgi % 2 === 0) ? 1 : -1) * bgMag;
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
    /* 회전 나선탄 연사 */
    if (b.spiral) {
      b.spiral.t -= dt;
      if (b.spiral.t <= 0) {
        var spq = b.spiral;
        spq.t = spq.every; spq.n--;
        for (var sa = 0; sa < spq.arms; sa++) {
          var sar = spq.ang + sa * TAU / spq.arms;
          fireEnemyBullet(b.x - b.hitRx * 0.35, b.y, sar, spq.spd, spq.dmg, spq.r, 'shot', spq.col);
        }
        spq.ang += spq.step * spq.dir;
        if (spq.n <= 0) b.spiral = null;
      }
    }
    /* 폭탄 투하 */
    if (b.bqueue) {
      b.bqueue.t -= dt;
      if (b.bqueue.t <= 0 && b.bqueue.n > 0) {
        b.bqueue.t = b.bqueue.every; b.bqueue.n--;
        var bxp = b.x - rand(0, 160) + rand(-40, 40);
        G.ebullets.push({ x: bxp, y: b.y + b.hitRy * 0.5, vx: -70, vy: 60, dmg: 14, r: 10 * EB_SCALE, kind: 'bomb', life: 8, col: '#FF1F5A', t: 0, g: 520 });
        if (b.bqueue.n <= 0) b.bqueue = null;
      }
    }
    /* 레이저 */
    if (b.laser) {
      var ls = b.laser; ls.t += dt;
      /* ch7: 2페이즈 쌍 플라즈마 빔은 상하로 천천히 쓸어내린다 (경고선도 같은 궤적) */
      if (ls.sweeps && ls.baseYs) {
        for (var syi = 0; syi < ls.ys.length; syi++) {
          ls.ys[syi] = ls.baseYs[syi] + Math.sin(ls.t * 2.6 + syi * 1.7) * 26 * VIEW.k;
        }
      }
      if (ls.phase === 'tele' && ls.t >= ls.tele) { ls.phase = 'fire'; ls.t = 0; sfx('laser'); G.flashA = 0.25; }
      else if (ls.phase === 'fire') {
        for (var li = 0; li < ls.ys.length; li++) {
          if (!ls.hit[li] && Math.abs(p.wy - ls.ys[li]) < 27 * VIEW.k && p.wx < b.x) {
            ls.hit[li] = true; hurtPlayer(1);
          }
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
    if (d > 0) {
      b.hp -= d; b.hitFlash = Math.max(b.hitFlash, 0.6);
      /* ch13: 보스 피격 시각 표현 — 흰/금 실루엣 번쩍임(hitT) + 미세 프레임 펀치(hitPulse) + HP바 펄스(hpPulse)
         + 충격 지점 스파크·번짐·링 (스틸 레인저 sr8 보스 피격 느낌 참고). 연사에도 링·번짐만 0.05초 간격으로 제한 */
      if (hx == null) hx = b.x; if (hy == null) hy = b.y;
      b.hitPulse = 1; b.hpPulse = 1;
      /* 실루엣 번쩍임은 0.09초에 한 번씩만 다시 무장 — 연사 중에도 깜박이며 또렷하게 "맞고 있다" 표시 */
      if (!(b.hitT > 0)) b.hitT = 0.09;
      sparks(hx, hy, 6, '#fff2c0', 300);
      sparks(hx, hy, 4, '#ffd34d', 230);
      if (!(b.hitFxT > 0)) {
        b.hitFxT = 0.05;
        addPart({ k: 'fire', x: hx, y: hy, vx: 0, vy: 0, life: 0.16, max: 0.16, size: isMissile ? 22 : 14, col: '#fff6d8' });
        addPart({ k: 'ring', x: hx, y: hy, vx: 0, vy: 0, life: 0.24, max: 0.24, size: isMissile ? 36 : 22, col: '#ffe9a8' });
        addPart({ k: 'smoke', x: hx + rand(-5, 5), y: hy + rand(-5, 5), vx: rand(-20, 20), vy: rand(-28, -4), life: 0.32, max: 0.32, size: rand(5, 8), col: 'rgba(255,236,200,0.42)' });
      }
    }
    if (b.hp <= 0) {
      b.hp = 0; b.state = 'dying'; b.dyingT = 0; b.boomT = 0; b.chain = 0; b.dyingDur = BOSS_DYING_SEC * BOSS_DYING_MO;
      b.laser = null; b.emp = null; b.charge = null;
      b.burst = null; b.mqueue = null; b.bqueue = null; b.spiral = null;
      /* ch8: 보스 격파 슬로모션 시작 — 폭발·파편이 천천히, 실제 BOSS_DYING_SEC 초 동안 연쇄 폭발 */
      G.slowT = BOSS_DYING_SEC; G.slowScale = BOSS_DYING_MO;
      sfx('explosion'); addShake(16); G.flashA = 0.5;
    }
    return true;
  }

  function finishBoss() {
    var b = G.boss, p = G.player, st = G.stage, df = diff();
    /* ch8: 슬로모션 종료 → 마지막 대폭발(큰 화염·백색 섬광·충격파 2겹) */
    G.slowT = 0; G.slowScale = 1;
    boom(b.x, b.y, 150, '#fff2c0', '#ff5a2e'); boom(b.x - 60, b.y, 85); boom(b.x + 60, b.y + 20, 95);
    G.rings.push({ x: b.x, y: b.y, t: 0, dur: 0.95, r0: 24, r1: 460 * VIEW.k + 130, col: '#fff2c0', w: 13 });
    G.rings.push({ x: b.x, y: b.y, t: 0, dur: 0.62, r0: 12, r1: 280 * VIEW.k + 86, col: '#ffb04a', w: 7 });
    addShake(26); G.flashA = 1.0; sfx('explosion'); sfx('win');
    var sc = Math.round((1800 + st.n * 260) * df.scoreMul);
    G.score += sc;
    addFloat(b.x, b.y - 40, '+' + sc, '#ffe27a');
    /* 보상 샤워: 메달(점수) + 1UP + PWR + 미사일 + 실드 */
    var bx = b.x, by = b.y;
    dropPickup(bx - 60, by - 30, 'medal'); dropPickup(bx + 40, by - 40, 'medal'); dropPickup(bx - 10, by + 30, 'medal');
    dropPickup(bx + 90, by + 10, 'medal'); dropPickup(bx - 100, by + 20, 'medal'); dropPickup(bx + 20, by + 60, 'medal');
    dropPickup(bx - 40, by, '1up'); dropPickup(bx + 40, by - 10, 'pow'); dropPickup(bx, by + 20, 'msl');
    dropPickup(bx + 70, by - 30, 'msl'); dropPickup(bx - 70, by - 20, 'shd'); dropPickup(bx + 10, by - 60, 'shd');
    G.boss = null; G.bossActive = false; G.bossDefeated = true;
    G.kills++;
    /* 승리의 활주로: 남은 적탄·기뢰 제거, 남은 적 정리 */
    G.ebullets.length = 0; G.mines.length = 0;
    /* ch11: 남아 있던 플레이어 탄·미사일도 즉시 깨끗이 정리 (승리 활주 중 멈춘 청록 탄·잔상이 화면에 남지 않게) */
    for (var bci = 0; bci < G.bullets.length; bci++) {
      var pbC = G.bullets[bci];
      addPart({ k: 'spark', x: pbC.x, y: pbC.y, vx: rand(-70, 70), vy: rand(-70, 70), life: 0.18, max: 0.18, size: 2.2, col: '#8ff6ff' });
    }
    G.bullets.length = 0;
    for (var mci = 0; mci < G.missiles.length; mci++) {
      var pmC = G.missiles[mci];
      addPart({ k: 'fire', x: pmC.x, y: pmC.y, vx: 0, vy: 0, life: 0.2, max: 0.2, size: 10, col: '#4fd8ff' });
    }
    G.missiles.length = 0;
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
      /* ch8: 활주 속도·수집 시간 완화 — 보상을 천천히 자석으로 끌어모으며 승리를 음미 */
      var cruise = 105 + cp.t * 34;
      p.wx += cruise * dt;
      p.wy = lerp(p.wy, H * 0.40 + Math.sin(cp.t * 3) * 10 * k, Math.min(1, dt * 2.4));
      p.boost = Math.max(p.boost, 0.42 + 0.2 * Math.sin(cp.t * 12));
      if (cp.t >= 2.4) { cp.phase = 'exit'; cp.exitSpd = cruise; sfx('whoosh'); }
    } else {
      cp.exitSpd = Math.min(820, cp.exitSpd + 480 * dt);
      p.wx += cp.exitSpd * dt;
      p.wy = lerp(p.wy, H * 0.40, Math.min(1, dt * 2.4));
      p.boost = 1;
      if (Math.random() < 0.6) addPart({ k: 'fire', x: p.wx - 44, y: p.wy - 4 + rand(-4, 4), vx: rand(-160, -40), vy: rand(-20, 20), life: rand(0.16, 0.32), max: 0.32, size: rand(8, 14), col: '#ffb04a' });
    }
    p.tilt = lerp(p.tilt, -0.06, Math.min(1, dt * 4));
    if (p.wx > G.camX + W + 100 || cp.t > 6.4) cp.done = true;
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
    var df = diff();
    /* 플레이어 탄 */
    for (i = G.bullets.length - 1; i >= 0; i--) {
      b = G.bullets[i]; b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt;
      /* 동굴 천장·바닥 바위에 막힘 — ch9: 천장 바위는 밀폐 통로(ceil)에만 존재.
         개활 램프는 world 상단이 "하늘 한계선"일 뿐이라 탄을 소멸시키지 않는다(바닥은 항상 막힘). */
      var bCg = caveGeomAt(b.x);
      if (bCg.on && ((bCg.ceil && b.y < bCg.top + 2) || b.y > bCg.bot - 2)) {
        addPart({ k: 'spark', x: b.x, y: (bCg.ceil && b.y < bCg.top + 2) ? bCg.top + 3 : bCg.bot - 3, vx: rand(-90, 40), vy: rand(30, 130), life: 0.2, max: 0.2, size: 2.2, col: '#8ff6ff' });
        G.bullets.splice(i, 1); continue;
      }
      if (b.life <= 0 || b.x > G.camX + W + 160 || b.x < G.camX - 160 || (b.y + G.camY) < -40 || (b.y + G.camY) > VIEW.H + 40) { G.bullets.splice(i, 1); continue; }
      var hit = false;
      /* 보스 */
      if (G.boss && G.boss.state !== 'dying' && inEllipse(b.x, b.y, G.boss.x, G.boss.y, G.boss.hitRx, G.boss.hitRy)) {
        hitBoss(G.boss, b.dmg, b.x, b.y, false); hit = true;
        addPart({ k: 'spark', x: b.x, y: b.y, vx: b.vx * 0.1, vy: rand(-90, 90), life: 0.2, max: 0.2, size: 2.4, col: '#8ff6ff' });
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
      /* ch13: 적 유도 미사일 요격 — 플레이어 탄(발칸·3점사·플라즈마)으로 맞히면 격추된다.
         발칸·트리플은 1뎀(2발), 플라즈마는 2뎀(한 방)으로 파괴 */
      {
        for (j = G.ebullets.length - 1; j >= 0; j--) {
          var he = G.ebullets[j];
          if (he.kind !== 'homing') continue;
          var hr = he.r + b.r + 5;
          if (Math.abs(b.x - he.x) > hr || Math.abs(b.y - he.y) > hr) continue;
          if (Math.hypot(b.x - he.x, b.y - he.y) > hr) continue;
          if (he.hp == null) he.hp = HOMING_INTERCEPT_HP;
          he.hp -= (b.kind === 'plasma') ? 2 : 1;
          he.hitT = 0.14;
          hit = true;
          if (he.hp <= 0) downHoming(he, j);
          else { sparks(he.x, he.y, 4, '#ffe27a', 220); sfx('clack'); }
          if (b.pierce > 0) { b.pierce--; } else break;
        }
      }
      if (hit) { if (b.pierce > 0 && b.kind === 'plasma' && b.life > 0) { /* 관통 유지 */ if (b.pierce === 0) G.bullets.splice(i, 1); } else G.bullets.splice(i, 1); }
    }
    /* 적 탄 */
    var p = G.player;
    for (i = G.ebullets.length - 1; i >= 0; i--) {
      var eb = G.ebullets[i]; eb.t += dt; eb.life -= dt;
      if (eb.hitT > 0) eb.hitT -= dt;   /* ch13: 유도 미사일 피격 섬광 타이머 */
      if (eb.kind === 'homing') {
        if (eb.fuel == null) eb.fuel = 3.5;
        if (eb.age == null) eb.age = 0;
        if (!eb.burned && eb.fuel > 0) {
          /* ch7: 연료가 있는 동안 공격적으로 선회 추격 (약 한 바퀴) */
          eb.fuel -= dt; eb.age += dt;
          var want = Math.atan2(p.wy - eb.y, p.wx - eb.x);
          var cur = Math.atan2(eb.vy, eb.vx);
          var dAng = want - cur; while (dAng > Math.PI) dAng -= TAU; while (dAng < -Math.PI) dAng += TAU;
          var turn = clamp(dAng, -eb.turn * dt, eb.turn * dt);
          eb.totalTurn = (eb.totalTurn || 0) + Math.abs(turn);
          cur += turn;
          eb.vx = Math.cos(cur) * eb.spd; eb.vy = Math.sin(cur) * eb.spd;
          eb.x += eb.vx * dt; eb.y += eb.vy * dt;
          eb.smokeT -= dt;
          if (eb.smokeT <= 0) {
            eb.smokeT = 0.032;
            addPart({ k: 'smoke', x: eb.x, y: eb.y, vx: rand(-8, 8), vy: rand(-8, 8), life: 0.5, max: 0.5, size: rand(5, 9), col: 'rgba(238,232,225,0.62)' });
            addPart({ k: 'fire', x: eb.x - eb.vx * 0.012, y: eb.y - eb.vy * 0.012, vx: 0, vy: 0, life: 0.10, max: 0.10, size: rand(4, 7), col: '#ffb04a' });
          }
          if (eb.fuel <= 0) {
            /* 연료 소진: 엔진 꺼짐 → 두꺼운 연기·스퍼터 불꽃, 이후 중력 낙하 */
            eb.burned = true; eb.turn = 0; eb.sputterT = 0;
            boom(eb.x, eb.y, 20, '#ffe0a0', '#ff7a3a');
            addPart({ k: 'smoke', x: eb.x, y: eb.y, vx: rand(-16, 16), vy: rand(-18, 6), life: 0.9, max: 0.9, size: rand(11, 17), col: 'rgba(70,68,78,0.8)' });
            if (G.player && G.player.invulnT <= 0 && Math.hypot(eb.x - p.wx, eb.y - p.wy) < 20) { } /* no-op: fuel burn doesn't touch player */
          }
        } else {
          /* 연료 없음: 엔진 스퍼터링하며 기수가 아래로 꺾이고 중력 추락 → 지면/동굴 바닥 충돌 퍼프 */
          eb.burned = true;
          eb.vy += 560 * dt;
          eb.vx *= Math.max(0, 1 - 0.55 * dt);
          eb.x += eb.vx * dt; eb.y += eb.vy * dt;
          eb.smokeT -= dt;
          if (eb.smokeT <= 0) {
            eb.smokeT = 0.024;
            addPart({ k: 'smoke', x: eb.x, y: eb.y, vx: rand(-30, 20), vy: rand(-24, 10), life: 0.95, max: 0.95, size: rand(10, 16), col: 'rgba(58,56,66,0.78)' });
            if (Math.random() < 0.5) addPart({ k: 'fire', x: eb.x, y: eb.y, vx: rand(-70, 70), vy: rand(-80, 20), life: 0.14, max: 0.14, size: rand(4, 8), col: '#ff9a3a' });
            if (Math.random() < 0.4) addPart({ k: 'spark', x: eb.x, y: eb.y, vx: rand(-120, 120), vy: rand(-120, 40), life: rand(0.18, 0.35), max: 0.35, size: rand(1.4, 2.6), col: '#ffd08a' });
          }
          var flH = floorYAt(eb.x);
          if (eb.y >= flH - 6) {
            var fpx = eb.x, fpy = Math.min(flH - 6, eb.y);
            boom(fpx, fpy, 30, '#ffe0a0', '#ff8a4a');
            for (var pf2 = 0; pf2 < 5; pf2++) addPart({ k: 'smoke', x: fpx + rand(-14, 14), y: fpy - rand(0, 8), vx: rand(-36, 36), vy: rand(-50, -8), life: rand(0.5, 0.9), max: 0.9, size: rand(8, 14), col: 'rgba(72,68,76,0.7)' });
            G.ebullets.splice(i, 1); continue;
          }
        }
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
      if (ebCg.on && (eb.y < ebCg.top + 2 || eb.y > ebCg.bot - 2)) {
        if (eb.kind === 'homing' && eb.burned && eb.y >= ebCg.bot - 2) boom(eb.x, ebCg.bot - 6, 26, '#ffe0a0', '#ff8a4a');
        G.ebullets.splice(i, 1); continue;
      }
      if (eb.life <= 0 || eb.x < G.camX - 140 || eb.x > G.camX + W + 260 || (eb.y + G.camY) < -120 || (eb.y + G.camY) > VIEW.H + 120) {
        if (eb.kind === 'homing' && eb.burned) boom(eb.x, Math.min(eb.y, floorYAt(eb.x) - 6), 24, '#ffe0a0', '#ff8a4a');
        G.ebullets.splice(i, 1); continue;
      }
      /* 플레이어 피격 */
      if (p.lives > 0 && !G.god && Math.hypot(eb.x - p.wx, eb.y - (p.wy + 4)) < eb.r + 15) {
        hurtPlayer(1);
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
      if (ms.smokeT <= 0) { ms.smokeT = 0.028; addPart({ k: 'smoke', x: ms.x, y: ms.y, vx: rand(-10, 10), vy: rand(-10, 10), life: 0.55, max: 0.55, size: rand(6, 10), col: 'rgba(190,240,255,0.6)' }); addPart({ k: 'fire', x: ms.x - ms.vx * 0.01, y: ms.y - ms.vy * 0.01, vx: 0, vy: 0, life: 0.12, max: 0.12, size: rand(4, 7), col: '#4fd8ff' }); }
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
      /* ch9: 미사일도 천장 충돌은 밀폐 통로(ceil)에서만 */
      var mHitCave = mCg.on && ((mCg.ceil && ms.y < mCg.top + 4) || ms.y > mCg.bot - 4);
      if (hitM || ms.life <= 0 || ms.y > floorYAt(ms.x) - 6 || mHitCave || ms.x > G.camX + W + 260 || ms.x < G.camX - 260 || (ms.y + G.camY) < -60) {
        var ex2 = hitM ? hitM.x : ms.x, ey2 = hitM ? hitM.y : (mHitCave ? ((mCg.ceil && ms.y < mCg.top + 4) ? mCg.top + 10 : mCg.bot - 10) : Math.min(ms.y, floorYAt(ms.x) - 8));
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
    if (pk.type === '1up' || pk.type === 'hp') {
      if (p.lives < p.maxLives) { p.lives++; addFloat(p.wx, p.wy - 34, '+1UP  ×' + p.lives, '#7dff9a'); }
      else { var bonus = Math.round(500 * df.scoreMul); G.score += bonus; addFloat(p.wx, p.wy - 34, '1UP MAX +' + bonus, '#7dff9a'); }
      sfx('upgrade');
    } else if (pk.type === 'msl') {
      p.missiles = Math.min(p.maxMissiles, p.missiles + 3);
      addFloat(p.wx, p.wy - 34, '미사일 +3', '#ffd34d'); sfx('score');
    } else if (pk.type === 'shd') {
      p.shieldT = Math.max(p.shieldT || 0, 9);
      addFloat(p.wx, p.wy - 34, '실드!', '#8af0ff'); sfx('upgrade');
    } else if (pk.type === 'medal') {
      var msc = Math.round(300 * df.scoreMul); G.score += msc;
      addFloat(p.wx, p.wy - 34, '+' + msc, '#ffe27a'); sfx('score');
    } else { /* pow */
      if (p.weapon < 2) { p.weapon++; G.save.weapon = p.weapon; persist(); addFloat(p.wx, p.wy - 34, '무기 LV' + (p.weapon + 1) + '! ' + WEAPON_NAMES[p.weapon], '#7fe8ff'); sfx('upgrade'); }
      else { G.score += Math.round(300 * df.scoreMul); p.missiles = Math.min(p.maxMissiles, p.missiles + 2); addFloat(p.wx, p.wy - 34, '보너스!', '#7fe8ff'); sfx('score'); }
    }
  }

  function updatePickups(dt) {
    var p = G.player;
    var clearing = !!G.clearPhase;
    var MAGNET_R = 140;
    for (var i = G.pickups.length - 1; i >= 0; i--) {
      var pk = G.pickups[i]; pk.t += dt;
      var dx = p.wx - pk.x, dy = p.wy - pk.y, dist = Math.hypot(dx, dy);
      if (dist < 0.01) dist = 0.01;
      if (clearing) {
        /* 스테이지 클리어 세리머니: 보상 아이템을 부드럽게 끌어당긴다 (ch8: 완화된 자석 속도) */
        var csp = Math.max(380, Math.min(1100, dist * 6.2));
        pk.x += (dx / dist) * Math.min(dist, csp * dt); pk.y += (dy / dist) * Math.min(dist, csp * dt);
      } else if (dist < MAGNET_R) {
        /* ch7: 자석 반경 140px — 가까워지면 부드럽고 빠르게 끌려온다 */
        var pull = 1 - dist / MAGNET_R;
        var sp = 150 + pull * 430;
        pk.x += (dx / dist) * Math.min(dist, sp * dt); pk.y += (dy / dist) * Math.min(dist, sp * dt);
      } else {
        pk.y += Math.sin(pk.t * 2 + pk.seed) * 10 * dt;
      }
      /* 매 프레임 실제 플레이 가능 공기 구간으로 클램프 (땅·바위·동굴 벽 속에 절대 남지 않는다) */
      clampPickupAir(pk);
      /* 카메라 세로 이동 중 다른 구역(개활↔동굴)에 남은 아이템이 HUD/화면 밖으로 튀지 않게 정리 */
      if (!clearing) {
        var pksy = pk.y + (G.camY || 0), pkTop = hudBottomY() + 14;
        if (pksy < pkTop || pksy > VIEW.H - 12) { G.pickups.splice(i, 1); continue; }
      }
      dist = Math.hypot(p.wx - pk.x, p.wy - pk.y);
      if (dist < 36) {
        collectPickup(pk);
        G.pickups.splice(i, 1); syncHud(true); continue;
      }
      if (!clearing && pk.x < G.camX - 240) G.pickups.splice(i, 1);
    }
  }

  /* ═══════════════════════════════════════════════════════════════
     피해 · 클리어 · 게임오버 (ch7: HP 없음 — 5잔기 아케이드)
     ═══════════════════════════════════════════════════════════════ */
  function scrapePlayer() { /* ch7: 벽 스침 피해 없음 — rockBounce 가 0피해로 튕겨낸다 */ }

  function hurtPlayer() {
    var p = G.player;
    if (!p || G.status !== 'playing' || G.god || p.invulnT > 0) return;
    if (p.shieldT > 0) {
      /* 에너지 실드가 한 대 흡수 — 잔기 소모 없음 */
      p.shieldT = 0; p.invulnT = 1.0; G.flashA = 0.22;
      G.rings.push({ x: p.wx, y: p.wy, t: 0, dur: 0.4, r0: 20, r1: 120, col: '#5ae8ff', w: 5 });
      addFloat(p.wx, p.wy - 38, '실드 흡수!', '#8af0ff');
      sparks(p.wx, p.wy, 12, '#8af0ff', 220); sfx('hit');
      syncHud(true); return;
    }
    /* 한 대 = 잔기 1개. 1.8초 무적 깜빡임 + 폭발 버스트 + 화면 흔들림 */
    p.lives -= 1;
    p.invulnT = 1.8; p.hitT = 0.5; G.hurtFlash = 0.7; addShake(13);
    boom(p.wx, p.wy, 46, '#ffd0a0', '#ff6a3a');
    G.rings.push({ x: p.wx, y: p.wy, t: 0, dur: 0.45, r0: 16, r1: 112, col: '#ffd0a0', w: 6 });
    sparks(p.wx, p.wy, 16, '#ffd0a0', 260);
    addFloat(p.wx, p.wy - 40, p.lives > 0 ? '잔기 -1  ×' + p.lives : 'GAME OVER', '#ff9a8a');
    sfx('hurt');
    if (p.lives <= 0) { p.lives = 0; gameOver(); }
    syncHud(true);
  }

  /* 동굴 바위 벽(천장·바닥·비탈·절벽)에 닿았을 때 — ch6: 즉사 없음!
     부드럽게 튕겨 통로 안으로 돌아오고, 금속 불꽃 + 작은 흔들림 + '짤깍' 소리만 (0 피해) */
  function rockBounce(p, side, edgeY) {
    var k = VIEW.k;
    p.bumpY = (side === 'top' ? 1 : -1) * 170 * k;        /* 벽 반대쪽으로 부드럽게 튕김 */
    if (p.rockT > 0) return;
    p.rockT = 0.12;
    G.rockHits = (G.rockHits || 0) + 1;
    var ex = p.wx + (p.facing || 1) * 8;
    sparks(ex, edgeY + (side === 'top' ? 2 : -2), 7, '#ffe0a0', 200);
    sparks(ex, edgeY, 3, '#fff6d8', 90);
    addShake(1.8);
    sfx('clack');
  }

  function calcStars() {
    var p = G.player;
    return 1 + (p.lives >= 2 ? 1 : 0) + (p.lives >= 4 ? 1 : 0);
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
    /* ch8: 게임오버 → 장착 무기 리셋 (자동 저장에도 반영) */
    G.save.weapon = 0; if (p) p.weapon = 0; persist();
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
    /* ch8: 슬로모션 시간 배율 — 보스 격파 연출 동안 0.42× 로 게임 시간이 천천히 흘러간다 */
    var slowMul = 1;
    if (G.slowT > 0) { G.slowT = Math.max(0, G.slowT - dt); slowMul = G.slowScale || 1; }
    var sdt = dt * slowMul;
    if (G.status === 'playing') {
      G.time += dt;
      /* ch7: 18초 → 이후 22초마다 잔기가 최대가 아니면 보급 1UP 를 화면 앞쪽 공중에 투하 */
      G.lifeDropT = (G.lifeDropT == null ? 18 : G.lifeDropT) - sdt;
      if (G.lifeDropT <= 0) {
        G.lifeDropT = 22;
        if (G.player && G.player.lives < G.player.maxLives) {
          dropPickup(clamp(G.camX + W * 0.74, 90, maxWx() - 40), VIEW.H * 0.32, '1up');
          G.lifeDropCount = (G.lifeDropCount || 0) + 1;
        }
      }
      updatePlayer(sdt);
      if (G.status !== 'playing') return;   /* 추락으로 즉시 게임오버된 경우 */
      updateCamera(sdt);
      updateWaves(sdt);
      updateEnemies(sdt);
      updateBoss(sdt);
      updateBullets(sdt);
      updateMines(sdt);
      updatePickups(sdt);
      updateLock(sdt);
      updateParts(sdt);
      /* 동굴 진입 알림 */
      var pp = G.player;
      var cg = pp ? caveGeomAt(pp.wx) : null;
      var inCaveNow = !!(cg && cg.on && cg.d > 0.35);
      if (inCaveNow && !G.caveIn) {
        G.caveIn = true;
        var kd = cg.kind;
        showBanner(kd === 'down' ? '지하 동굴' : (kd === 'up' ? '상층 동굴' : '수평 터널'),
          (kd === 'down' ? '▼ 하강 구간' : (kd === 'up' ? '▲ 상승 구간' : '수평 구간')) + ' · 바위는 매끄럽게 튕겨냅니다', 1.4, 'warn');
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

  /* 하늘·구름·원경 타일 — drawCaveLayer 의 down 출구 하늘 복원(clip)에서도 재사용 */
  function drawWorldBackdrop(ctx, cx, t) {
    var H = VIEW.H, k = VIEW.k, tiles = G.tiles, camY = G.camY || 0;
    drawSky(ctx, cx, t);
    if (tiles) {
      /* 세로 패럴랙스: 상승(camY>0) 시 원경이 아래로 흘러내리며 살짝 작아진다(멀어짐) */
      var pUp = clamp(camY / (H * 0.88), 0, 1);
      drawTileLayer(ctx, tiles.far, cx * 0.15, H * 0.80 - FT * k + camY * 0.20, FT * k * (1 - 0.22 * pUp));
      drawTileLayer(ctx, tiles.mid, cx * 0.30, H * 0.90 - MT * k + camY * 0.36, MT * k * (1 - 0.17 * pUp));
      drawTileLayer(ctx, tiles.near, cx * 0.55, H * 1.0 - NT * k + camY * 0.55, NT * k * (1 - 0.10 * pUp));
    }
  }
  function drawScene(ctx) {
    var H = VIEW.H, k = VIEW.k, t = G.t, cx = G.camX, camY = G.camY || 0;
    drawWorldBackdrop(ctx, cx, t);
    drawGroundLayer(ctx, cx, t);
    drawCaveLayer(ctx, cx, t);
    drawCaveDanger(ctx, cx, t);
    /* 월드(엔티티·탄·파티클)는 세로 카메라 camY 만큼 이동해서 그린다 */
    ctx.save(); ctx.translate(0, camY);
    renderEntities(ctx);
    ctx.restore();
    drawWeather(ctx, t);
    drawBoundaryFX(ctx);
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
    var pkTopVis = hudBottomY() + 10, pkBotVis = VIEW.H - 8, pCamY = G.camY || 0;
    for (i = 0; i < G.pickups.length; i++) {
      var pk = G.pickups[i], pksy = pk.y + pCamY;
      if (pksy < pkTopVis || pksy > pkBotVis) continue;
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
      var egy = enemyFloorAt(e.wx);   /* ch11: 그리기 바닥도 보이는 바닥면과 일치 — 지면·램프 속에 묻히지 않는다 */
      if (!e.air) {
        drawGroundUnit(ctx, e.type, sx, egy, 1.08 * ENEMY_SCALE, e.aim, e.t, e.flash > 0 ? e.flash : 0, false, e.facing || 1);
      } else if (e.type === 'drone') {
        drawDroneArt(ctx, { x: sx, y: e.cy, s: 1.18 * ENEMY_SCALE, rotor: e.rotor || 0, facing: -1, flash: e.flash > 0 ? e.flash : 0, t: e.t });
      } else if (e.type === 'hoverbot') {
        ctx.save(); ctx.globalAlpha = 0.16; ctx.fillStyle = '#000';
        ctx.beginPath(); ctx.ellipse(sx, egy - 6, 34 * ENEMY_SCALE, 6, 0, 0, TAU); ctx.fill(); ctx.restore();
        drawHoverBotArt(ctx, { x: sx, y: e.cy, s: 1.14 * ENEMY_SCALE, rotor: e.rotor || 0, facing: e.facing || -1, flash: e.flash > 0 ? e.flash : 0, gunGlow: e.gunGlow > 0 ? e.gunGlow : 0, t: e.t, seed1: e.seed1 || 0 });
      } else {
        /* 적 건쉽 그림자 */
        ctx.save(); ctx.globalAlpha = 0.18; ctx.fillStyle = '#000';
        ctx.beginPath(); ctx.ellipse(sx, egy - 6, 46 * ENEMY_SCALE, 8, 0, 0, TAU); ctx.fill(); ctx.restore();
        drawEnemyHeliArt(ctx, { x: sx, y: e.cy, s: 0.78 * ENEMY_SCALE, rotor: e.rotor || 0, tilt: e.tilt || 0, flash: e.flash > 0 ? e.flash : 0, gunGlow: e.gunGlow > 0 ? e.gunGlow : 0, t: e.t });
      }
      /* ch8: 적 기체 축소(0.80×)에 맞춰 HP 바 위치·넓이도 함께 축소 */
      var barY = e.cy - (e.air ? 62 : (e.type === 'walker' ? 136 : (e.type === 'mech' ? 126 : 76))) * (e.type === 'drone' ? 0.52 : 1) * ENEMY_SCALE;
      if (e.hp < e.maxHp || edef.robot) {
        if (edef.robot) {
          /* 로봇은 항상 또렷한 HP 바 */
          ctx.fillStyle = 'rgba(8,12,24,0.75)'; rr(ctx, sx - 27, barY - 2, 54, 8, 4); ctx.fill();
          healthBar(ctx, sx - 25, barY, 50, e.hp / e.maxHp, e.type === 'walker' ? '#ffb03a' : '#ff6a5a');
        } else healthBar(ctx, sx - 21, barY, 42, e.hp / e.maxHp, '#ff6a5a');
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
      }
    }
    /* ── 플레이어 탄 (ch9: 전기 시안 — 노을·붉은 바위·크림슨 보스·흰 구름·어두운 동굴 모두에서 최고 대비) ──
       전기 청록 시안 코어(#E0FFFF→#00E5FF→#0099FF) + 칠흑 남색 외곽선(#071120).
       발광 글로우만 lighter 로 깔고 탄 알맹이는 source-over 로 또렷하게 그린다. */
    var P_OUT = '#071120';
    /* 1) 발광 글로우 (lighter) */
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < G.bullets.length; i++) {
      var pb0 = G.bullets[i], bx0 = pb0.x - cx;
      if (bx0 < -60 || bx0 > W + 60) continue;
      if (pb0.kind === 'plasma') { glow(ctx, bx0, pb0.y, 21, '#00c8ff', 0.34); }   /* ch11: 38→21, 후광 최소화 — 뭉개진 잔상 제거 */
      else { var ga0 = Math.atan2(pb0.vy, pb0.vx); glow(ctx, bx0 - Math.cos(ga0) * 10, pb0.y - Math.sin(ga0) * 10, 17, '#00b4ff', 0.50); }
    }
    for (i = 0; i < G.missiles.length; i++) {
      var ms0 = G.missiles[i], mx0 = ms0.x - cx, gm0 = Math.atan2(ms0.vy, ms0.vx);
      if (mx0 < -80 || mx0 > W + 80) continue;
      glow(ctx, mx0 - Math.cos(gm0) * 16, ms0.y - Math.sin(gm0) * 16, 34, '#0099ff', 0.62);
      glow(ctx, mx0, ms0.y, 20, '#7ff4ff', 0.55);
    }
    ctx.restore();
    /* 2) 플레이어 탄 알맹이 — source-over: 전기 시안 그라데이션 + #071120 외곽선 */
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (i = 0; i < G.bullets.length; i++) {
      var pb = G.bullets[i], bx2 = pb.x - cx;
      if (bx2 < -60 || bx2 > W + 60) continue;
      var gang = Math.atan2(pb.vy, pb.vx);
      if (pb.kind === 'plasma') {
        /* ch11: 파워(플라즈마) 탄 — 번진 후광·긴 페이드 꼬리(잔상)를 없애고 또렷한 시안 구체 + #071120 외곽선만.
           노을·흰 구름·어두운 동굴 어디서나 선명하게 읽힌다. */
        ctx.save(); ctx.translate(bx2, pb.y); ctx.rotate(gang);
        /* 짧고 또렷한 꼬리 핀 (외곽선 있는 16px 꼬리 — 긴 잔상 아님) */
        ctx.fillStyle = '#00BFFA'; ctx.strokeStyle = P_OUT; ctx.lineJoin = 'round';
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(-27, 0); ctx.lineTo(-9, -7.5); ctx.lineTo(-9, 7.5); ctx.closePath(); ctx.fill(); ctx.stroke();
        /* 본체 — 선명한 시안(#00E5FF) + 칠흑 남색 외곽선(#071120) */
        ctx.fillStyle = '#00E5FF'; ctx.strokeStyle = P_OUT; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, 14, 0, TAU); ctx.fill(); ctx.stroke();
        /* 또렷한 밝은 코어 + 하이라이트 (그라데이션 없이 깔끔한 2단계) */
        ctx.fillStyle = '#8FF6FF'; ctx.beginPath(); ctx.arc(0, 0, 8.2, 0, TAU); ctx.fill();
        ctx.fillStyle = '#F2FFFF'; ctx.beginPath(); ctx.arc(-2.6, -3, 3.4, 0, TAU); ctx.fill();
        ctx.restore();
      } else {
        /* 기관포(단발 vulcan · 3점사 triple): 굵은 전기 시안 알약 + 칠흑 남색 외곽선 */
        var th = pb.kind === 'triple' ? 10.5 : 11.5, blen = pb.kind === 'triple' ? 30 : 28;
        ctx.save(); ctx.translate(bx2, pb.y); ctx.rotate(gang);
        var pgrad = ctx.createLinearGradient(-blen, 0, 3, 0);
        pgrad.addColorStop(0, '#0099FF'); pgrad.addColorStop(0.5, '#00C8FF'); pgrad.addColorStop(1, '#00E5FF');
        ctx.fillStyle = pgrad; ctx.strokeStyle = P_OUT; ctx.lineWidth = 2.4;
        rr(ctx, -blen + 1, -th / 2, blen, th, th / 2); ctx.fill(); ctx.stroke();
        /* 탄 머리 쪽 밝은 시안 심지 + 끝단 하이라이트 */
        ctx.fillStyle = '#8FF6FF'; rr(ctx, -blen * 0.52, -th * 0.24, blen * 0.5, th * 0.48, th * 0.24); ctx.fill();
        ctx.fillStyle = '#E0FFFF'; ctx.beginPath(); ctx.arc(1, 0, th * 0.24, 0, TAU); ctx.fill();
        ctx.restore();
      }
    }
    /* 3) 적 탄 — 선명한 크림슨/마젠타(#FF1F5A) + 진한 외곽선: 플레이어 금색 탄과 즉시 구분 */
    var E_OUT = '#1A0310', E_HOT = '#FF1F5A';
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < G.ebullets.length; i++) {
      var eb0 = G.ebullets[i], ex0 = eb0.x - cx;
      if (ex0 < -60 || ex0 > W + 60) continue;
      if (eb0.kind === 'homing') glow(ctx, ex0, eb0.y, eb0.burned ? 12 : 20, eb0.burned ? '#ff8a5a' : '#ff2f6a', eb0.burned ? 0.4 : 0.7);
      else if (eb0.kind === 'bomb') glow(ctx, ex0, eb0.y, 18, '#ff1f5a', 0.55);
      else if (eb0.kind === 'ebolt') glow(ctx, ex0, eb0.y, eb0.r * 3.4, '#e0308a', 0.7);
      else glow(ctx, ex0, eb0.y, eb0.r * 3.4, '#ff1f5a', 0.62);
    }
    ctx.restore();
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (i = 0; i < G.ebullets.length; i++) {
      var eb = G.ebullets[i], ex2 = eb.x - cx, ey2 = eb.y;
      if (ex2 < -60 || ex2 > W + 60) continue;
      if (eb.kind === 'homing') {
        var ha = Math.atan2(eb.vy, eb.vx);
        /* ch8: 적 유도미사일 0.78× — 외곽선은 보정해 선명하게 유지 */
        ctx.save(); ctx.translate(ex2, ey2); ctx.rotate(ha); ctx.scale(EB_SCALE, EB_SCALE);
        if (!eb.burned) {
          var fl2 = 0.75 + 0.25 * Math.sin(t * 34 + eb.t * 10);
          ctx.fillStyle = '#FF5500'; ctx.strokeStyle = E_OUT; ctx.lineWidth = 2.3;
          ctx.beginPath(); ctx.moveTo(-12, -4); ctx.lineTo(-27 - 7 * fl2, 0); ctx.lineTo(-12, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#FFD24A'; ctx.beginPath(); ctx.moveTo(-13, -1.8); ctx.lineTo(-21 - 5 * fl2, 0); ctx.lineTo(-13, 1.8); ctx.closePath(); ctx.fill();
        } else {
          ctx.fillStyle = 'rgba(70,66,74,0.92)'; ctx.beginPath(); ctx.arc(-17, 0, 5 + 2 * Math.sin(t * 25 + ex2), 0, TAU); ctx.fill();
        }
        ctx.fillStyle = eb.burned ? '#8a8088' : E_HOT; ctx.strokeStyle = E_OUT; ctx.lineWidth = 2.6;
        rr(ctx, -12, -5, 22, 10, 5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = eb.burned ? '#5a5058' : '#FF8AB0'; rr(ctx, -6, -1.9, 10, 3.8, 1.9); ctx.fill();
        ctx.fillStyle = eb.burned ? '#6a4a42' : '#FF4A7C'; ctx.beginPath(); ctx.moveTo(10, -5); ctx.lineTo(19, 0); ctx.lineTo(10, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
        /* ch13: 유도 미사일 피격 섬광(요격 1타째) */
        if (eb.hitT > 0) glow(ctx, 0, 0, 30, '#fff2c0', Math.min(0.9, eb.hitT / 0.14));
        ctx.restore();
      } else if (eb.kind === 'bomb') {
        ctx.save(); ctx.translate(ex2, ey2); ctx.scale(EB_SCALE, EB_SCALE);
        ctx.fillStyle = '#24060f'; ctx.strokeStyle = E_OUT; ctx.lineWidth = 2.6;
        ell(ctx, 0, 0, 10, 13); ctx.fill(); ctx.stroke();
        ctx.fillStyle = E_HOT; ell(ctx, 0, 0, 6.5, 9); ctx.fill();
        ctx.fillStyle = '#FFD24A'; ctx.beginPath(); ctx.arc(0, -14, 3.4, 0, TAU); ctx.fill();
        ctx.strokeStyle = E_OUT; ctx.lineWidth = 3.0; ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(-5, -22); ctx.stroke();
        ctx.restore();
      } else if (eb.kind === 'ebolt') {
        var ang3 = Math.atan2(eb.vy, eb.vx);
        ctx.save(); ctx.translate(ex2, ey2); ctx.rotate(ang3); ctx.scale(EB_SCALE, EB_SCALE);
        ctx.fillStyle = '#E0308A'; ctx.strokeStyle = E_OUT; ctx.lineWidth = 3.0;
        ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(0, -8); ctx.lineTo(-13, 0); ctx.lineTo(0, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#FFB4E0'; ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(0, -3.6); ctx.lineTo(-6, 0); ctx.lineTo(0, 3.6); ctx.closePath(); ctx.fill();
        ctx.restore();
      } else {
        var r2 = eb.r;
        ctx.fillStyle = E_HOT; ctx.strokeStyle = E_OUT; ctx.lineWidth = 1.9;
        ctx.beginPath(); ctx.arc(ex2, ey2, r2, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#FF7AA4'; ctx.beginPath(); ctx.arc(ex2, ey2, r2 * 0.6, 0, TAU); ctx.fill();
        ctx.fillStyle = '#FFE0EA'; ctx.beginPath(); ctx.arc(ex2 - r2 * 0.2, ey2 - r2 * 0.2, r2 * 0.3, 0, TAU); ctx.fill();
      }
    }
    /* 4) 플레이어 미사일 — 전기 시안 동체 + #071120 외곽선 (ch9) */
    ctx.restore();   /* ch13: 적탄 본체 스타일용 save(위 ctx.save(); ctx.lineJoin='round'...)를 여기서 닫는다 — 누락 시 프레임마다 save 가 쌓여 변환이 드리프트했다 */
    for (i = 0; i < G.missiles.length; i++) {
      var ms = G.missiles[i], mx2 = ms.x - cx, angm = Math.atan2(ms.vy, ms.vx);
      if (mx2 < -80 || mx2 > W + 80) continue;
      ctx.save(); ctx.translate(mx2, ms.y); ctx.rotate(angm);
      var mfl = 0.85 + 0.15 * Math.sin(t * 42 + i);
      /* 꼬리 불꽃 */
      ctx.fillStyle = '#0099FF'; ctx.strokeStyle = P_OUT; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-13, -4.6); ctx.lineTo(-30 - 8 * mfl, 0); ctx.lineTo(-13, 4.6); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#B8FAFF'; ctx.beginPath(); ctx.moveTo(-14, -2.2); ctx.lineTo(-24 - 5 * mfl, 0); ctx.lineTo(-14, 2.2); ctx.closePath(); ctx.fill();
      /* 꼬리날개 */
      ctx.fillStyle = '#063A5E'; ctx.strokeStyle = P_OUT; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-15, -5.5); ctx.lineTo(-22, -10); ctx.lineTo(-22, 10); ctx.lineTo(-15, 5.5); ctx.closePath(); ctx.fill(); ctx.stroke();
      /* 동체 */
      var mbody = ctx.createLinearGradient(0, -6, 0, 6);
      mbody.addColorStop(0, '#8FF6FF'); mbody.addColorStop(0.5, '#00E5FF'); mbody.addColorStop(1, '#0099FF');
      ctx.fillStyle = mbody; ctx.strokeStyle = P_OUT; ctx.lineWidth = 2.2;
      rr(ctx, -15, -5.5, 26, 11, 5); ctx.fill(); ctx.stroke();
      /* 탄두 */
      ctx.fillStyle = '#E0FFFF'; ctx.beginPath(); ctx.moveTo(10, -5.5); ctx.lineTo(20, 0); ctx.lineTo(10, 5.5); ctx.closePath(); ctx.fill(); ctx.stroke();
      /* 하이라이트 */
      ctx.fillStyle = '#F0FFFF'; ctx.beginPath(); ctx.arc(2, -1.6, 2.2, 0, TAU); ctx.fill();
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
      var topD = (p.wy + (G.camY || 0)) - topLim;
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
    var ysd = (ls.ys && ls.ys.length) ? ls.ys : [ls.y];
    if (ls.phase === 'tele') {
      var a = 0.35 + 0.35 * Math.abs(Math.sin(t * 26));
      var enr = b.phase >= 2;
      ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = enr ? '#ff2a1e' : '#ff4a4a'; ctx.lineWidth = enr ? 4 : 3; ctx.setLineDash([18, 14]);
      for (var i = 0; i < ysd.length; i++) { ctx.beginPath(); ctx.moveTo(bx - b.hitRx * 0.5, ysd[i]); ctx.lineTo(-10, ysd[i]); ctx.stroke(); }
      ctx.setLineDash([]); ctx.restore();
    }
  }
  function drawLaserBeam(ctx, b, cx) {
    var ls = b.laser, k = VIEW.k, bx = b.x - cx;
    var ysd = (ls.ys && ls.ys.length) ? ls.ys : [ls.y];
    var enr = b.phase >= 2;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < ysd.length; i++) {
      var y0 = ysd[i], hh = 24 * k * (0.9 + 0.1 * Math.sin(G.t * 40)) * (enr ? 1.15 : 1);
      var g1 = ctx.createLinearGradient(0, y0 - hh, 0, y0 + hh);
      if (enr) { g1.addColorStop(0, 'rgba(255,40,30,0)'); g1.addColorStop(0.3, 'rgba(255,60,40,0.8)'); g1.addColorStop(0.5, 'rgba(255,236,200,1)'); g1.addColorStop(0.7, 'rgba(255,60,40,0.8)'); g1.addColorStop(1, 'rgba(255,40,30,0)'); }
      else { g1.addColorStop(0, 'rgba(255,80,60,0)'); g1.addColorStop(0.3, 'rgba(255,90,60,0.75)'); g1.addColorStop(0.5, 'rgba(255,246,220,1)'); g1.addColorStop(0.7, 'rgba(255,90,60,0.75)'); g1.addColorStop(1, 'rgba(255,80,60,0)'); }
      ctx.fillStyle = g1; ctx.fillRect(0, y0 - hh, bx - b.hitRx * 0.4, hh * 2);
      ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.9; ctx.fillRect(0, y0 - 5 * k, bx - b.hitRx * 0.4, 10 * k);
      glow(ctx, bx - b.hitRx * 0.45, y0, 54, enr ? '#ff7a4a' : '#ffb060', 0.9);
    }
    ctx.restore();
  }

  /* ── 인게임 HUD (캔버스) ── */
  /* HUD 배율: 모바일은 470-공간, 데스크톱은 캔버스 높이 비례(최소 0.8 CSS px/단위)
     ch9: canvas.clientWidth 대신 layout() 이 잰 VIEW.cw/ch 를 쓴다 — CSS zoom 등으로
     표시 크기와 레이아웃 크기가 달라도 HUD 그리기 좌표와 기본 변환이 항상 같은 기준을 쓴다. */
  function hudCanvasCss() {
    var cwCss = VIEW.cw || (canvas && canvas.clientWidth) || 1000;
    var chCss = VIEW.ch || (canvas && canvas.clientHeight) || 562;
    return { cw: cwCss, ch: chCss };
  }
  function hudScale() {
    var s = hudCanvasCss(), cwCss = s.cw, chCss = s.ch;
    return cwCss < 600 ? clamp(W / 470, 1.6, 3.0) : Math.max(chCss / 720, 0.80) * W / cwCss;
  }
  /* 1 HUD 단위 = 화면 CSS px (기본 변환 pw/W·ph/VIEW.H 와 스케일 hs 를 합친 실제 값) */
  function hudUnitCss() {
    var s = hudCanvasCss();
    return hudScale() * s.ch / Math.max(1, VIEW.H);
  }
  /* ch9: 화면 가장자리 최소 14 CSS px 안전 여백을 HUD 단위로 환산 (8~22 단위로 제한) */
  function hudPadU() {
    return clamp(14 / Math.max(0.2, hudUnitCss()), 8, 22);
  }
  /* 상단 HUD 슬림 스트립의 아래쪽 끝 (논리 px) — 동굴 표지판·천장 판정이 HUD 아래에 오도록 */
  function hudBottomY() {
    return hudScale() * (hudPadU() + 41);
  }
  /* ch7: 5잔기 HUD 아이콘 — 작고 또렷한 하트 (가득 찬 잔기 / 잃은 슬롯) */
  function drawLifeHeart(ctx, x, y, s, filled) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.88);
    ctx.bezierCurveTo(x - s * 1.18, y + s * 0.02, x - s * 1.02, y - s * 1.02, x - s * 0.38, y - s * 1.02);
    ctx.bezierCurveTo(x - s * 0.10, y - s * 1.02, x, y - s * 0.62, x, y - s * 0.42);
    ctx.bezierCurveTo(x, y - s * 0.62, x + s * 0.10, y - s * 1.02, x + s * 0.38, y - s * 1.02);
    ctx.bezierCurveTo(x + s * 1.02, y - s * 1.02, x + s * 1.18, y + s * 0.02, x, y + s * 0.88);
    ctx.closePath();
    if (filled) {
      var hg = ctx.createLinearGradient(0, y - s, 0, y + s);
      hg.addColorStop(0, '#ff9ab8'); hg.addColorStop(0.5, '#ff4a72'); hg.addColorStop(1, '#c8143e');
      ctx.fillStyle = hg; ctx.fill();
      ctx.strokeStyle = 'rgba(255,236,240,0.92)'; ctx.lineWidth = Math.max(1, s * 0.20); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.beginPath(); ctx.ellipse(x - s * 0.42, y - s * 0.42, s * 0.22, s * 0.13, -0.5, 0, TAU); ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,180,200,0.32)'; ctx.lineWidth = Math.max(1, s * 0.16); ctx.stroke();
    }
    ctx.restore();
  }

  function drawHud(ctx) {
    var H = VIEW.H, k = VIEW.k, t = G.t, p = G.player;
    if (!p) return;
    var cwCss = hudCanvasCss().cw;
    var compact = cwCss < 600;
    var hs = hudScale();
    var HW = W / hs, HH = H / hs;
    /* ch9: 상단 HUD 는 사방 최소 14 CSS px 안전 여백 안에 — 모든 화면·스크롤에서 절대 잘리지 않는다 */
    var padU = hudPadU();
    var bpadU = clamp(12 / Math.max(0.2, hudUnitCss()), 8, 20);

    /* ── 월드 좌표 기반 표시 (락온 · 레티클) ── */
    ctx.save();
    ctx.textBaseline = 'middle';
    var lk = G.lock, b = G.boss;
    if (lk.target && (lk.target === b ? !!G.boss : lk.target.alive)) {
      var tg = lk.target;
      var tx = (tg === b ? tg.x : tg.wx) - G.camX, ty = (tg === b ? tg.y : tg.cy) + (G.camY || 0);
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
      var rx = p.wx - G.camX + (p.facing || 1) * 190, ry = p.wy + 15 + (G.camY || 0);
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
    var narrow = HW < 1000;
    if (narrow) {
      /* 한 줄 스트립 (모바일 · 좁은 캔버스) — ch9: 사방 안전 여백 padU */
      var sy0 = padU, sh0 = 34, sx0 = padU, sw0 = HW - padU * 2, cy0 = sy0 + sh0 / 2;
      ctx.fillStyle = 'rgba(6,12,30,0.62)'; rr(ctx, sx0, sy0, sw0, sh0, 11); ctx.fill();
      ctx.strokeStyle = 'rgba(150,200,255,0.4)'; ctx.lineWidth = 1.5; rr(ctx, sx0, sy0, sw0, sh0, 11); ctx.stroke();
      var bx0 = sx0 + 8;
      var nslots = Math.max(5, p.lives);
      for (var h0 = 0; h0 < nslots; h0++) drawLifeHeart(ctx, bx0 + 5 + h0 * (compact ? 10.5 : 12.5), cy0, compact ? 4.6 : 5.4, h0 < p.lives);
      var tx = bx0 + 10 + nslots * (compact ? 10.5 : 12.5);
      ctx.textAlign = 'left'; ctx.font = '900 ' + (compact ? 10.5 : 11.5) + 'px Arial, sans-serif'; ctx.fillStyle = '#ffd0dc';
      ctx.fillText('×' + p.lives, tx, cy0);
      tx += (compact ? 22 : 28);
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
      /* 데스크톱: 좌·우 분리 슬림 스트립 — ch9: 좌·우·상 안전 여백 padU */
      var sy = padU, sh = 40, cy = sy + sh / 2;
      var lx = padU, lw = 518;
      ctx.fillStyle = 'rgba(6,12,30,0.56)'; rr(ctx, lx, sy, lw, sh, 12); ctx.fill();
      ctx.strokeStyle = 'rgba(150,200,255,0.4)'; ctx.lineWidth = 1.5; rr(ctx, lx, sy, lw, sh, 12); ctx.stroke();
      /* ch7: HP 바 없음 — 5잔기 하트 아이콘 + ×N */
      ctx.textAlign = 'left'; ctx.font = '900 13px Arial, sans-serif'; ctx.fillStyle = '#ffd0dc';
      ctx.fillText('잔기', lx + 12, cy);
      var hx0 = lx + 50, hslots = Math.max(5, p.lives);
      for (var hl = 0; hl < hslots; hl++) drawLifeHeart(ctx, hx0 + hl * 16.5, cy, 6.7, hl < p.lives);
      var hxEnd = hx0 + hslots * 16.5;
      ctx.font = '900 13.5px Arial, sans-serif'; ctx.fillStyle = p.lives <= 1 ? '#ff8a8a' : '#ffffff';
      ctx.fillText('×' + p.lives, hxEnd + 1, cy);
      ctx.fillStyle = 'rgba(150,200,255,0.3)'; ctx.fillRect(lx + 202, sy + 9, 1.5, sh - 18);
      ctx.font = '900 14px Arial, sans-serif'; ctx.fillStyle = WEAPON_COLS[p.weapon];
      ctx.fillText('▸ ' + WEAPON_NAMES[p.weapon], lx + 212, cy);
      for (var w = 0; w < 3; w++) { ctx.fillStyle = w <= p.weapon ? WEAPON_COLS[p.weapon] : 'rgba(255,255,255,0.2)'; ctx.beginPath(); ctx.arc(lx + 300 + w * 10, cy, 3.6, 0, TAU); ctx.fill(); }
      ctx.fillStyle = G.empT > 0 ? '#7a3a3a' : '#ffd34d'; ctx.font = '900 13px Arial, sans-serif';
      ctx.fillText('✦', lx + 346, cy);
      ctx.fillStyle = '#ffffff'; ctx.fillText('×' + p.missiles, lx + 360, cy);
      if (p.shieldT > 0) {
        ctx.fillStyle = 'rgba(90,232,255,0.18)'; rr(ctx, lx + 408, cy - 11, 78, 22, 8); ctx.fill();
        ctx.strokeStyle = 'rgba(90,232,255,0.75)'; ctx.lineWidth = 1.4; rr(ctx, lx + 408, cy - 11, 78, 22, 8); ctx.stroke();
        ctx.fillStyle = '#8af0ff'; ctx.font = '900 12px Arial, sans-serif'; ctx.fillText('SHD ' + Math.ceil(p.shieldT), lx + 417, cy + 0.5);
      }
      /* 우측 스트립 */
      var rw = 430, rx = HW - padU - rw;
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
      var bx = (HW - bw) / 2, by = HH - bpadU - bh - (b.shieldMax > 0 ? 7 : 0);
      /* ch13: 보스 피격 순간 HP 바 미세 펄스 — 살짝 부풀고 하얗게 번직인다 (스틸 레인저 sr8 참고) */
      var hpP = clamp(b.hpPulse || 0, 0, 1);
      var pg2 = 2.0 * hpP;
      var rbx = bx - pg2 * 0.5, rby = by - pg2 * 0.5, rbw = bw + pg2, rbh = bh + pg2;
      ctx.textBaseline = 'middle';
      if (hpP > 0) { ctx.save(); ctx.globalAlpha = 0.5 * hpP; glow(ctx, bx + bw / 2, by + bh / 2, bw * 0.62, '#ffe9b0', 0.45); ctx.restore(); }
      ctx.fillStyle = 'rgba(12,8,18,0.82)'; rr(ctx, rbx, rby, rbw, rbh, rbh / 2); ctx.fill();
      var br = clamp(b.hp / b.maxHp, 0, 1);
      var bgr = ctx.createLinearGradient(bx, 0, bx + bw, 0); bgr.addColorStop(0, '#ff4a3a'); bgr.addColorStop(0.6, '#ff8a3a'); bgr.addColorStop(1, '#ffd04a');
      ctx.save(); rr(ctx, rbx, rby, rbw, rbh, rbh / 2); ctx.clip();
      ctx.fillStyle = bgr; ctx.fillRect(rbx, rby, rbw * br, rbh);
      ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(rbx, rby + 2, rbw * br, rbh * 0.3);
      if (hpP > 0) {
        ctx.fillStyle = 'rgba(255,255,255,' + (0.34 * hpP).toFixed(3) + ')'; ctx.fillRect(rbx, rby, rbw, rbh);
        ctx.fillStyle = 'rgba(255,250,232,' + (0.72 * hpP).toFixed(3) + ')'; ctx.fillRect(rbx, rby, rbw * br, rbh);
      }
      ctx.restore();
      ctx.strokeStyle = hpP > 0 ? 'rgba(255,250,225,' + (0.45 + 0.55 * hpP).toFixed(3) + ')' : 'rgba(255,170,120,0.8)';
      ctx.lineWidth = hpP > 0 ? 1.5 + 2.0 * hpP : 1.5; rr(ctx, rbx, rby, rbw, rbh, rbh / 2); ctx.stroke();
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
    /* ch13 근본 수정: 이전 프레임의 변환·그리기 상태 누수(드리프트)가 쌓이지 않도록
       매 프레임 시작 시 기준 변환(비트맵 px / 논리 px)과 2D 컨텍스트 상태를 강제로 리셋하고
       캔버스를 통째로 비운다. (예전에는 renderEntities 의 ctx.restore 누락으로 screen shake 가
       프레임마다 누적돼 화면이 왼쪽·위로 밀리고 오른쪽·상단에 이전 동굴 화면 조각이 남았다) */
    if (VIEW.pw && VIEW.ph) {
      ctx.setTransform(VIEW.pw / W, 0, 0, VIEW.ph / VIEW.H, 0, 0);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      ctx.lineWidth = 1; ctx.lineCap = 'butt'; ctx.lineJoin = 'miter'; ctx.miterLimit = 10;
      ctx.setLineDash([]); ctx.lineDashOffset = 0; ctx.shadowBlur = 0; ctx.shadowColor = 'rgba(0,0,0,0)';
      ctx.imageSmoothingEnabled = true;
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.clearRect(-2, -2, W + 4, H + 4);
    }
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
    /* ch7: 마지막 1잔기 경고 비네트 */
    if (G.player && G.player.lives === 1 && G.status === 'playing') {
      ctx.save(); var va = 0.17 + 0.13 * Math.sin(t * 7);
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
    G.camY = 0;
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
    VIEW.cw = cw; VIEW.ch = ch;   /* ch9: HUD 배율 계산도 이 값만 사용 */
    VIEW.pw = pw; VIEW.ph = ph; VIEW.dpr = dpr;   /* ch13: render() 매 프레임 기준 변환 리셋용 비트맵 크기 */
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
          /* ch10: 콤팩트 1줄 조작 키 알약 — 우측 PC 패널(.ch-side)이 숨겨진 좁은 창(960×540 등)에서만 캔버스 모서리 안쪽에 반투명 표시 (오버레이 · 캔버스 크기 0px 변화 · 터치 전용 모바일은 CSS로 숨김) */
          '<div class="ch-keypill" id="ch-keypill" role="note" aria-label="PC 조작 키"><b>↑↓←→</b> 이동<i> · </i><b>E</b> 미사일<i> · </i><b>Esc</b> 일시정지</div>' +
          '<div class="ch-touch" id="ch-touch">' +
            '<div class="ch-joy" id="ch-joy"><span class="ch-joy-ring"></span><span class="ch-joy-knob" id="ch-joy-knob"></span>' +
              '<span class="ar u">▲</span><span class="ar d">▼</span><span class="ar l">◀</span><span class="ar r">▶</span></div>' +
            '<div class="ch-tbtns">' +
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
                    '<button type="button" class="ch-diff" data-diff="easy"><span class="ic">🌱</span><b>초급</b><small>적 HP 78% · ×1.0</small></button>' +
                    '<button type="button" class="ch-diff" data-diff="normal"><span class="ic">⚔️</span><b>중급</b><small>적 HP 92% · ×1.25</small></button>' +
                    '<button type="button" class="ch-diff" data-diff="hard"><span class="ic">🔥</span><b>고급</b><small>적 HP 125% · ×1.6</small></button>' +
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
            '<span class="ch-krow"><span class="kbd">AUTO</span> <em>기관포 자동 발사</em></span>' +
            '<span class="ch-krow"><span class="kbd">E</span> <em>미사일</em></span>' +
            '<span class="ch-krow"><span class="kbd">Esc</span> 일시정지</span>' +
          '</p>' +
          '<p class="ch-sidenote">♥ 잔기 5개 · 1발 맞으면 1잔기<br>🎯 15개 협곡 · 15척 외계 전함 · 자동 저장</p>' +
        '</aside>' +
      '</div>' +
    '</div>';

  function syncTouchUI() {
    if (!els.tmsl) return;
    var p = G.player;
    if (els.tmsl.textContent !== String(p ? p.missiles : 0)) els.tmsl.textContent = String(p ? p.missiles : 0);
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
      tmsl: root.querySelector('#ch-tmsl'), mslBtn: root.querySelector('.ch-tbtn.msl'),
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
          score: Math.round(G.score), lives: p ? p.lives : 0, maxLives: p ? p.maxLives : 0, missiles: p ? p.missiles : 0, weapon: p ? p.weapon : 0,
          invuln: p ? +p.invulnT.toFixed(2) : 0,
          wx: p ? Math.round(p.wx) : 0, wy: p ? Math.round(p.wy) : 0, camX: Math.round(G.camX), camY: +(G.camY || 0).toFixed(1),
          camYTarget: p ? +(-caveShiftAt(p.wx)).toFixed(1) : 0, rockHits: G.rockHits || 0, bumpY: p ? +(p.bumpY || 0).toFixed(1) : 0,
          screenY: p ? Math.round(p.wy + (G.camY || 0)) : 0, stageLen: G.stageLen,
          remaining: G.remaining, total: G.totalToSpawn, kills: G.kills, waveIdx: G.waveIdx, waves: G.waves.length,
          enemies: G.enemies.length, ebullets: G.ebullets.length, bullets: G.bullets.length, missilesFlying: G.missiles.length,
          pickups: G.pickups.length, mines: G.mines.length, empT: +G.empT.toFixed(2),
          lock: G.lock.target ? { t: +G.lock.t.toFixed(2), ready: G.lock.t >= 0.45, boss: G.lock.target === b } : null,
          boss: b ? { name: b.name, kind: b.kind, hp: Math.round(b.hp), maxHp: b.maxHp, shield: Math.round(b.shield), shieldMax: b.shieldMax, phase: b.phase, state: b.state, dyingT: b.dyingT == null ? null : +b.dyingT.toFixed(2), chain: b.chain || 0, x: Math.round(b.x), y: Math.round(b.y), hitRx: +b.hitRx.toFixed(1), hitRy: +b.hitRy.toFixed(1), artScale: +bossArtScale(b.kind, b.def).toFixed(3), sizeMul: BOSS_SIZE_MUL, hitFlash: +(b.hitFlash || 0).toFixed(2), hitT: +(b.hitT || 0).toFixed(3), hitPulse: +(b.hitPulse || 0).toFixed(2), hpPulse: +(b.hpPulse || 0).toFixed(2), hitFxT: +(b.hitFxT || 0).toFixed(2), laser: b.laser ? b.laser.phase : null, laserN: b.laser && b.laser.ys ? b.laser.ys.length : 0, laserYs: b.laser && b.laser.ys ? b.laser.ys.map(function (v) { return Math.round(v); }) : [], enraged: !!b.enraged, escortT: +(b.escortT || 0).toFixed(1), patterns: b.def.patterns.map(function (x) { return x.t; }) } : null,
          diffMul: (function () { var d = diff(); return { key: d.key, hpMul: d.hpMul, dmgMul: d.dmgMul, atkInt: d.atkInt, bulletSpd: d.bulletSpd, homingSpd: d.homingSpd, dropMul: d.dropMul, scoreMul: d.scoreMul, desc: d.desc }; })(),
          homingDowned: G.homingDowned || 0, homingInterceptHp: HOMING_INTERCEPT_HP, homingInterceptScore: HOMING_INTERCEPT_SCORE, parts: G.parts.length,
          flashA: +G.flashA.toFixed(2), hurtFlash: +G.hurtFlash.toFixed(2),
          slowT: +(G.slowT || 0).toFixed(2), slowScale: G.slowScale || 1,
          tuning: { enemyScale: ENEMY_SCALE, ebScale: EB_SCALE, spawnMul: SPAWN_MUL, bossMo: BOSS_DYING_MO, bossDyingSec: BOSS_DYING_SEC, bossSizeMul: BOSS_SIZE_MUL, flatCeil: CAVE_FLAT_CEIL },
          bossActive: G.bossActive, bossDefeated: G.bossDefeated, bossWarn: +G.bossWarn.toFixed(2),
          time: +G.time.toFixed(2), result: G.result, resultShown: G.resultShown,
          viewH: VIEW.H, viewK: +VIEW.k.toFixed(3),
          hudBottom: Math.round(hudBottomY()), openTopY: Math.round(VIEW.H * CAVE_OPEN_TOP + 26 * VIEW.k),
          hudPad: +hudPadU().toFixed(2), hudUnitCss: +hudUnitCss().toFixed(3),
          gunMinStep: GUN_MIN_STEP, fanMinStep: FAN_MIN_STEP,
          cavePolicy: { minGap: CAVE_MIN_GAP, minLen: CAVE_MIN_LEN, minLenFlat: CAVE_MIN_LEN_FLAT, arenaPad: CAVE_ARENA_PAD, ramp: CAVE_RAMP, rampFlat: CAVE_RAMP_FLAT,
            upCeil: CAVE_UP_CEIL, upFloor: CAVE_UP_FLOOR, downCeil: CAVE_DOWN_CEIL, downFloor: CAVE_DOWN_FLOOR, flatCeil: CAVE_FLAT_CEIL,
            upLift: CAVE_UP_LIFT, downDrop: CAVE_DOWN_DROP, openTop: CAVE_OPEN_TOP, blend: CAVE_BLEND },
          save: JSON.parse(JSON.stringify(G.save)),
          tileKey: G.tilesKey, pal: G.stage ? G.stage.pal : '',
          caveSegs: G.stage && G.stage.caves ? G.stage.caves : [],
          caveY: Math.round(caveCeilY(p ? p.wx : G.camX)), caveDepth: +(p ? caveDepthAt(p.wx) : 0).toFixed(2),
          caveIn: !!G.caveIn,
          facing: p ? p.facing : 1, faceX: p ? +p.faceX.toFixed(2) : 1, shieldT: p ? +(p.shieldT || 0).toFixed(2) : 0,
          spawnInvuln: p ? +(p.spawnInvuln || 0).toFixed(2) : 0, dashT: p ? +(p.dashT || 0).toFixed(2) : 0,
          lifeDropCount: G.lifeDropCount || 0, lifeDropT: G.lifeDropT == null ? 0 : +G.lifeDropT.toFixed(1),
          rings: G.rings.length, earlyDrops: G.earlyDrops || 0,
          hitstop: +G.hitstop.toFixed(2), camMax: Math.round(camMaxX()), maxWx: Math.round(maxWx()),
          caveKind: (function () { var g = caveGeomAt(p ? p.wx : G.camX); return g.on ? g.kind : null; })(),
          caveTop: Math.round(caveTopY(p ? p.wx : G.camX)), caveBot: Math.round(caveBotY(p ? p.wx : G.camX)),
          clearPhase: G.clearPhase ? { t: +G.clearPhase.t.toFixed(2), phase: G.clearPhase.phase, done: !!G.clearPhase.done } : null,
          pickupList: G.pickups.map(function (q) { return { type: q.type, x: Math.round(q.x), y: Math.round(q.y) }; }),
          enemyTypes: G.enemies.map(function (q) { return q.type; }),
          ebulletList: G.ebullets.map(function (q) { return { kind: q.kind, x: Math.round(q.x), y: Math.round(q.y), r: +q.r.toFixed(2), vx: q.vx ? +q.vx.toFixed(1) : 0, vy: q.vy ? +q.vy.toFixed(1) : 0, fuel: q.fuel == null ? null : +q.fuel.toFixed(2), age: q.age == null ? null : +q.age.toFixed(2), burned: !!q.burned, totalTurn: q.totalTurn == null ? 0 : +q.totalTurn.toFixed(2), turn: q.turn || 0, life: q.life == null ? null : +q.life.toFixed(2), hp: q.hp == null ? null : q.hp, hitT: q.hitT == null ? 0 : +q.hitT.toFixed(2) }; }),
          bulletList: G.bullets.map(function (b) { return { x: Math.round(b.x), y: Math.round(b.y), kind: b.kind }; }),
          missileList: G.missiles.map(function (m) { return { x: Math.round(m.x), y: Math.round(m.y) }; }),
          cpList: G.clearPhase ? { t: +G.clearPhase.t.toFixed(2), phase: G.clearPhase.phase, spd: +(G.clearPhase.exitSpd || 0).toFixed(1), done: !!G.clearPhase.done, wx: Math.round(G.player ? G.player.wx : 0), camX: Math.round(G.camX), W: W, exitX: Math.round(G.camX + W + 100) } : null,
          enemyList: G.enemies.map(function (e) { var dfn = ENEMY_DEFS[e.type] || {}; return { type: e.type, x: Math.round(e.wx), y: Math.round(e.cy), air: e.air, alive: e.alive, r: +e.r.toFixed(1), off: dfn.off || 0, floorY: Math.round(enemyFloorAt(e.wx)), ceilY: Math.round(enemyCeilAt(e.wx)) }; }),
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
      hurt: function () { hurtPlayer(1); return G.player.lives; },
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
      addPickup: function (type, wx, wy) { dropPickup(wx == null ? G.camX + W * 0.55 : wx, wy == null ? VIEW.H * 0.45 : wy, type || '1up'); return G.pickups.length; },
      spawnHoming: function (ang, spd, fuel) { if (!G.player) return 0; var p = G.player; fireHoming(p.wx + (p.facing || 1) * 120, p.wy - 60, ang == null ? Math.PI : ang, spd || 230, 14); if (G.ebullets.length) { var hb = G.ebullets[G.ebullets.length - 1]; if (fuel != null) hb.fuel = fuel; } return G.ebullets.length; },
      /* ch13: 지정한 월드 좌표에 적 유도 미사일을 띄우는 검증용 훅 (turn 적음 → 직진에 가깝게) */
      spawnHomingAt: function (wx, wy, ang, spd, fuel) { if (!G.player) return 0; fireHoming(wx == null ? G.player.wx + 220 : wx, wy == null ? G.player.wy + 12 : wy, ang == null ? Math.PI : ang, spd || 110, 14); if (G.ebullets.length) { var hb2 = G.ebullets[G.ebullets.length - 1]; if (fuel != null) hb2.fuel = fuel; hb2.turn = 0.6; } return G.ebullets.length; },
      groundYAt: function (wx) { return groundY(wx == null ? (G.player ? G.player.wx : G.camX) : wx); },
      pickupLimits: function (wx) { return pickupAirLimits(wx == null ? (G.player ? G.player.wx : G.camX) : wx); },
      pickupAudit: function () { var hb = hudBottomY(); return G.pickups.map(function (q) { var lim = pickupAirLimits(q.x), sy = q.y + (G.camY || 0); return { type: q.type, x: Math.round(q.x), y: Math.round(q.y), lo: Math.round(lim.lo), hi: Math.round(lim.hi), inside: q.y >= lim.lo - 0.5 && q.y <= lim.hi + 0.5, screenY: Math.round(sy), visible: sy >= hb + 8 && sy <= VIEW.H - 6 }; }); },
      teleport: function (wx, wy) { var p = G.player; if (!p) return null; if (wx != null) p.wx = wx; if (wy != null) p.wy = wy; G.camX = clamp(p.wx - W * 0.36, 0, camMaxX()); G.camY = -caveShiftAt(p.wx); if (p) { p.bumpY = 0; } return { wx: Math.round(p.wx), wy: Math.round(p.wy), camX: Math.round(G.camX), camY: +G.camY.toFixed(1) }; },
      setCamY: function (y) { G.camY = y || 0; return G.camY; },
      /* ch9: HUD 스트립이 캔버스 안 사방 안전 여백(>=12 CSS px) 안에 있는지 검증용 */
      hudRect: function () {
        var hs = hudScale(), u = hudUnitCss(), padU = hudPadU(), padCss = padU * u;
        var cw = VIEW.cw || (canvas && canvas.clientWidth) || 0, ch = VIEW.ch || (canvas && canvas.clientHeight) || 0;
        var HW = W / hs, narrow = HW < 1000;
        var strips;
        if (narrow) strips = [{ name: 'strip', x: padCss, y: padCss, w: cw - padCss * 2, h: 34 * hs * u }];
        else strips = [
          { name: 'left', x: padCss, y: padCss, w: 518 * hs * u, h: 40 * hs * u },
          { name: 'right', x: cw - padCss - 430 * hs * u, y: padCss, w: 430 * hs * u, h: 40 * hs * u }
        ];
        var minInset = 1e9, fits = true;
        for (var i = 0; i < strips.length; i++) {
          var s = strips[i];
          var ins = Math.min(s.x, s.y, cw - (s.x + s.w), ch - (s.y + s.h));
          if (ins < minInset) minInset = ins;
          s.inset = +ins.toFixed(1);
          if (s.x < 0 || s.y < 0 || s.x + s.w > cw + 0.5 || s.y + s.h > ch + 0.5) fits = false;
          if (i > 0 && strips[i].x < strips[i - 1].x + strips[i - 1].w - 0.5) fits = false;   /* 좌우 스트립 겹침 금지 */
        }
        return { cw: cw, ch: ch, hs: +hs.toFixed(3), unitCss: +u.toFixed(3), padU: +padU.toFixed(2), narrow: narrow,
          strips: strips, minInset: +minInset.toFixed(1), fits: fits, hudBottom: Math.round(hudBottomY()) };
      },
      /* ch9: 전 보스 guns·spread 패턴의 인접 탄 각도 간격 감사 (라디안·400px px값) */
      patternAudit: function () {
        var out = [];
        for (var bi = 0; bi < BOSSES.length; bi++) {
          var bd = BOSSES[bi];
          for (var pi = 0; pi < bd.patterns.length; pi++) {
            var pt = bd.patterns[pi];
            for (var e = 0; e < 2; e++) {
              var enr = e === 1;
              if (pt.t === 'guns' || pt.t === 'aimed') {
                var half = Math.max((pt.spread || 0.12) * (enr ? 1.10 : 1), GUN_MIN_STEP * 0.5);
                var step = 2 * 0.62 * half;
                out.push({ boss: bd.name, stage: bi + 1, pat: pt.t, phase: enr ? 2 : 1, step: +step.toFixed(4), px400: +(step * 400).toFixed(1), ok: step >= 0.12 });
              } else if (pt.t === 'spread') {
                var n = (pt.n || 5) + (enr ? 2 : 1);
                var arc = Math.max((pt.arc || 0.5) * (enr ? 1.08 : 1), FAN_MIN_STEP * (n - 1));
                var st2;
                if (enr) { var n2 = Math.max(4, Math.ceil(n * 0.72)), arc2 = Math.max(arc * 0.88, FAN_MIN_STEP * (n2 - 1)); st2 = arc2 / Math.max(1, n2 - 1); }
                else st2 = arc / Math.max(1, n - 1);
                out.push({ boss: bd.name, stage: bi + 1, pat: 'spread', phase: enr ? 2 : 1, step: +st2.toFixed(4), px400: +(st2 * 400).toFixed(1), ok: st2 >= 0.12 });
              }
            }
          }
        }
        var bad = out.filter(function (o) { return !o.ok; });
        return { total: out.length, bad: bad.length, badList: bad, rows: out };
      },
      caveInfo: function (wx) { var g = caveGeomAt(wx == null ? (G.player ? G.player.wx : G.camX) : wx);
        return { on: g.on, kind: g.kind, top: Math.round(g.top), bot: Math.round(g.bot), d: +g.d.toFixed(2), ceil: !!g.ceil, shift: Math.round(g.shift || 0),
          screenTop: Math.round(g.top + (G.camY || 0)), screenBot: Math.round(g.bot + (G.camY || 0)) }; },
      caveSigns: function () { return caveSignsOf(G.stage && G.stage.caves).map(function (o) { return { seg: o.seg, kind: o.kind, guideX: o.guideX, ramp: o.ramp, entryX: o.entryX, exitX: o.exitX, entryLabel: o.entryLabel, exitLabel: o.exitLabel, guideLabel: o.guideLabel, lift: Math.round(o.lift), hb: Math.round(hudBottomY()) }; }); },
      caveShiftAt: function (wx) { return Math.round(caveShiftAt(wx == null ? (G.player ? G.player.wx : G.camX) : wx)); },
      /* ch11: 비행 적 공기 통로 경계(월드 y·화면 y) — 검증용 */
      airBounds: function (wx) {
        var f = enemyFloorAt(wx), c = enemyCeilAt(wx), cy = G.camY || 0;
        return { wx: Math.round(wx), floor: Math.round(f), ceil: Math.round(c), floorScr: Math.round(f + cy), ceilScr: Math.round(c + cy) };
      },
      killBoss: function () { if (G.boss) { hitBoss(G.boss, 9999999, G.boss.x, G.boss.y, false); return true; } return false; },
      setAutoFire: function () { G.autoFire = true; G.save.autoFire = true; return true; },
      freeze: function (on) { G.debugFreeze = on !== false; return G.debugFreeze; },
      noLock: function (on) { G.debugNoLock = !!on; return G.debugNoLock; },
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
    desc: '스텔스 헬기로 레드 캐년·알파인 피오르드·볼케이노 해협 15개 협곡을 돌파! HP 없이 5잔기 아케이드, 한 대 맞으면 1잔기·1.8초 무적, +1UP 하트 보급, 락온 유도 미사일, 난이도 3단계, 15척 외계 드레드노트 보스, 자동 저장과 스테이지 선택까지.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    controls: '<b>↑↓←→</b> 이동 · <b>E</b> 미사일 · <b>Esc</b> 일시정지',   /* ch10: 큰 화면(전체화면·줌)에서는 캔버스 밖 아래 알약으로 표시 */
    mount: function (root) {
      injectStyle();
      return mountGame(root);
    }
  });
})();
