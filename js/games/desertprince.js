/* 동구 아케이드 — 게임 33: 🗡️ 동구 사막의 왕자
   (오리지널 액션 플랫포머 · 5층 수직 미로 15스테이지 · 달리기·도약 점프·난간 매달리기/오르기·사다리·무너지는 다리·움직이는 석판·
    가시 함정·발판 스위치 철창 문·화살 발사기·천장 낙석·화염구·철창문 잠긴 탈출구(보스 5·10·15 격파 후 개방)·체력 물약·경비병 막기/찌르기 칼싸움 · 제한 시간)
   80~90년대 오락실·도스풍의 둥글둥글하고 아기자기한 레트로 그래픽 (각진 도트 금지) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };

  /* ── 상수 ─────────────────────────────────────────── */
  var W = 960, H = 720;            /* dp4: 5층이 한 화면에 모두 보이도록 세로 720 */
  var BEST_KEY = 'best_desertprince';
  var SAVE_KEY = 'save_desertprince';
  var TAU = Math.PI * 2;
  var FONT = '"Jua","BM JUA","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
  var MONO = 'ui-monospace,SFMono-Regular,Menlo,Consolas,monospace';

  var GRAV = 1700, RUN = 215, ACC = 2900, FRIC = 3400, JUMP_V = 640, MAX_FALL = 980;
  var PW = 11, PH = 54;            /* 플레이어 반폭 · 키 */
  var FLOOR_Y = 650;               /* 1층(지하·바닥) */
  var F2 = 522, F3 = 394, F4 = 266, F5 = 138;   /* 2~5층 복층 회랑 (층간 128) */
  var FLOOR_H = 18;                /* 복층 바닥 두께 */
  var LADDER_UP = 132, LADDER_DOWN = 178;
  var MAX_HP = 5, MAX_HP_CAP = 7, START_HP = 4;
  var GROUND_SPIKE_Y = 666, GROUND_SPIKE_H = 54;
  var GUARD_ALERT = 0.22, GUARD_WINDUP = 0.42;
  var DART_WARN = 0.5, ROCK_WARN = 0.55;         /* dp4: 화살·낙석 예고 시간 */

  /* ── 스테이지 데이터 (dp4: 5층 수직 미로 × 15스테이지) ──────────────
     grounds: 1층 바닥 구간 [x1,x2] · floors: 2~5층 바닥 {y, segs:[[x1,x2],..]}
     plats: 무너지는 발판(type:'crumble', chain:'id' 면 연쇄 붕괴 다리)
     ladders: {x, top, bottom} 사다리 · springs: {x, y, power} 도약 발판(2칸 상승)
     movers: {x, y, w, axis:'h'|'v', dist, spd, phase} 움직이는 석판/리프트
     blades: {type:'saw', x, y, range, spd, phase} | {type:'chopper', x, y, len, amp, spd, phase}
     darts: {x, y, dir, interval, phase, spd, range} 타이밍 화살 발사기
     rocks: {x, y, floorY, trig, delay, cd} 천장 낙석 · fireballs: {x, y, dir, interval, phase, spd, dist} 주기적 화염구
     gates/switches: 발판 스위치로 여는 철창 문(양쪽 스위치) · exit.locked: 보스 격파 전 잠긴 탈출구
     gems: 보너스 보석 · elixirs: 황금 물약(최대 체력 +1)  */
  var STAGES = [
    /* ── 1. 사막 성문 앞 🏜️ ───────────────────────────── */
    {
      name: '사막 성문 앞', icon: '🏜️', theme: 0, w: 2960, time: 125,
      start: { x: 70, y: FLOOR_Y },
      grounds: [[0, 511], [808, 1111], [1267, 1731], [1916, 2960]],
      floors: [
        { y: F2, segs: [[0, 437], [604, 929], [1196, 1623], [1797, 2960]] },
        { y: F3, segs: [[0, 507], [669, 1142], [1297, 1735], [1920, 2960]] },
        { y: F4, segs: [[0, 444], [610, 1049], [1230, 1615], [1785, 2102], [2285, 2960]] },
        { y: F5, segs: [[0, 512], [763, 1107], [1278, 1631], [1724, 2960]] }
      ],
      plats: [
        { x: 437, y: F2, w: 52, type: 'crumble', chain: 'b1' },
        { x: 489, y: F2, w: 52, type: 'crumble', chain: 'b1' },
        { x: 541, y: F2, w: 63, type: 'crumble', chain: 'b1' },
        { x: 1623, y: F2, w: 52, type: 'crumble', chain: 'b3' },
        { x: 1675, y: F2, w: 52, type: 'crumble', chain: 'b3' },
        { x: 1727, y: F2, w: 70, type: 'crumble', chain: 'b3' },
        { x: 1142, y: F3, w: 52, type: 'crumble', chain: 'c2' },
        { x: 1194, y: F3, w: 52, type: 'crumble', chain: 'c2' },
        { x: 1246, y: F3, w: 51, type: 'crumble', chain: 'c2' },
        { x: 1735, y: F3, w: 52, type: 'crumble', chain: 'c3' },
        { x: 1787, y: F3, w: 52, type: 'crumble', chain: 'c3' },
        { x: 1839, y: F3, w: 52, type: 'crumble', chain: 'c3' },
        { x: 1891, y: F3, w: 29, type: 'crumble', chain: 'c3' },
        { x: 1049, y: F4, w: 52, type: 'crumble', chain: 'd2' },
        { x: 1101, y: F4, w: 52, type: 'crumble', chain: 'd2' },
        { x: 1153, y: F4, w: 52, type: 'crumble', chain: 'd2' },
        { x: 1205, y: F4, w: 25, type: 'crumble', chain: 'd2' },
        { x: 1107, y: F5, w: 52, type: 'crumble', chain: 'e2' },
        { x: 1159, y: F5, w: 52, type: 'crumble', chain: 'e2' },
        { x: 1211, y: F5, w: 67, type: 'crumble', chain: 'e2' }
      ],
      ladders: [
        { x: 170, top: F2, bottom: FLOOR_Y },
        { x: 842, top: F2, bottom: FLOOR_Y },
        { x: 1310, top: F2, bottom: FLOOR_Y },
        { x: 2678, top: F3, bottom: F2 },
        { x: 1334, top: F4, bottom: F3 },
        { x: 290, top: F5, bottom: F4 },
        { x: 2450, top: F5, bottom: F4 }
      ],
      springs: [],
      movers: [{ x: 1145, y: FLOOR_Y, w: 88, axis: 'h', dist: 46, spd: 1.15, phase: 0.21 }, { x: 1780, y: FLOOR_Y, w: 88, axis: 'h', dist: 60, spd: 1.27, phase: 2.21 }, { x: 544, y: F3, w: 88, axis: 'h', dist: 49, spd: 1.31, phase: 2.9 }, { x: 483, y: F4, w: 88, axis: 'h', dist: 51, spd: 1.24, phase: 1.65 }, { x: 1656, y: F4, w: 88, axis: 'h', dist: 53, spd: 1.37, phase: 2.3 }, { x: 2150, y: F4, w: 88, axis: 'h', dist: 60, spd: 1.3, phase: 1.35 }],
      blades: [
        { type: 'saw', x: 1991, y: F2, range: 48, spd: 1.76, phase: 0.51 },
        { type: 'saw', x: 2030, y: FLOOR_Y, range: 50, spd: 1.7, phase: 0.7 },
        { type: 'chopper', x: 1489, y: 414, len: 88, amp: 1.5, spd: 1.65, phase: 2.12 }
      ],
      spikes: [
        { x: 511, w: 297, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 1111, w: 156, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 1731, w: 185, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 1806, w: 56, y: F4 - 14, h: 14, type: 'pulse', phase: 1.63 },
        { x: 673, w: 56, y: F2 - 14, h: 14, type: 'pulse', phase: 1.04 }
      ],
      gates: [],
      switches: [],
      darts: [],
      rocks: [],
      fireballs: [],
      potions: [{ x: 426, y: FLOOR_Y - 22 }, { x: 50, y: F2 - 22 }, { x: 67, y: F3 - 22 }, { x: 2313, y: F4 - 22 }, { x: 170, y: F5 - 22 }],
      elixirs: [{ x: 1786, y: F5 - 22 }],
      gems: [{ x: 315, y: F2 - 22 }, { x: 359, y: F2 - 22 }, { x: 403, y: F2 - 22 }, { x: 2321, y: F2 - 22 }, { x: 2365, y: F2 - 22 }, { x: 2409, y: F2 - 22 }, { x: 2596, y: F5 - 22 }, { x: 2640, y: F5 - 22 }, { x: 2684, y: F5 - 22 }],
      guards: [
        { x: 2908, y: F2, minX: 2861, maxX: 2949, hp: 2, dir: 1 },
        { x: 2617, y: FLOOR_Y, minX: 2584, maxX: 2672, hp: 2, dir: 1 },
        { x: 2543, y: F2, minX: 2513, maxX: 2601, hp: 2, dir: -1 },
        { x: 105, y: F4, minX: 80, maxX: 168, hp: 2, dir: -1 }
      ],
      exit: { x: 2868, y: F3, w: 64, h: 92 },
      torches: [130, 386, 713, 1019, 1282, 1594, 1879, 2207, 2511, 2831]
    },

    /* ── 2. 횃불 회랑 🕯️ ───────────────────────────── */
    {
      name: '횃불 회랑', icon: '🕯️', theme: 1, w: 3040, time: 155,
      start: { x: 70, y: FLOOR_Y },
      grounds: [[0, 481], [644, 1072], [1269, 1688], [2023, 3040]],
      floors: [
        { y: F2, segs: [[0, 459], [651, 976], [1160, 1532], [1699, 2189], [2381, 3040]] },
        { y: F3, segs: [[0, 999], [1197, 1635], [1832, 3040]] },
        { y: F4, segs: [[0, 517], [874, 1183], [1378, 1821], [2011, 3040]] },
        { y: F5, segs: [[0, 515], [609, 1024], [1196, 1609], [1767, 2119], [2285, 3040]] }
      ],
      plats: [
        { x: 481, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a1' },
        { x: 533, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a1' },
        { x: 585, y: FLOOR_Y, w: 59, type: 'crumble', chain: 'a1' },
        { x: 459, y: F2, w: 52, type: 'crumble', chain: 'b1' },
        { x: 511, y: F2, w: 52, type: 'crumble', chain: 'b1' },
        { x: 563, y: F2, w: 52, type: 'crumble', chain: 'b1' },
        { x: 615, y: F2, w: 36, type: 'crumble', chain: 'b1' },
        { x: 976, y: F2, w: 52, type: 'crumble', chain: 'b2' },
        { x: 1028, y: F2, w: 52, type: 'crumble', chain: 'b2' },
        { x: 1080, y: F2, w: 52, type: 'crumble', chain: 'b2' },
        { x: 1132, y: F2, w: 28, type: 'crumble', chain: 'b2' },
        { x: 1532, y: F2, w: 52, type: 'crumble', chain: 'b3' },
        { x: 1584, y: F2, w: 52, type: 'crumble', chain: 'b3' },
        { x: 1636, y: F2, w: 63, type: 'crumble', chain: 'b3' },
        { x: 1635, y: F3, w: 52, type: 'crumble', chain: 'c2' },
        { x: 1687, y: F3, w: 52, type: 'crumble', chain: 'c2' },
        { x: 1739, y: F3, w: 52, type: 'crumble', chain: 'c2' },
        { x: 1791, y: F3, w: 41, type: 'crumble', chain: 'c2' },
        { x: 1183, y: F4, w: 52, type: 'crumble', chain: 'd2' },
        { x: 1235, y: F4, w: 52, type: 'crumble', chain: 'd2' },
        { x: 1287, y: F4, w: 52, type: 'crumble', chain: 'd2' },
        { x: 1339, y: F4, w: 39, type: 'crumble', chain: 'd2' },
        { x: 1821, y: F4, w: 52, type: 'crumble', chain: 'd3' },
        { x: 1873, y: F4, w: 52, type: 'crumble', chain: 'd3' },
        { x: 1925, y: F4, w: 52, type: 'crumble', chain: 'd3' },
        { x: 1977, y: F4, w: 34, type: 'crumble', chain: 'd3' },
        { x: 2119, y: F5, w: 52, type: 'crumble', chain: 'e4' },
        { x: 2171, y: F5, w: 52, type: 'crumble', chain: 'e4' },
        { x: 2223, y: F5, w: 62, type: 'crumble', chain: 'e4' }
      ],
      ladders: [
        { x: 290, top: F2, bottom: FLOOR_Y },
        { x: 2426, top: F2, bottom: FLOOR_Y },
        { x: 1874, top: F3, bottom: F2 },
        { x: 410, top: F4, bottom: F3 },
        { x: 170, top: F5, bottom: F4 },
        { x: 2690, top: F5, bottom: F4 }
      ],
      springs: [],
      movers: [{ x: 1126, y: FLOOR_Y, w: 88, axis: 'h', dist: 66, spd: 1.35, phase: 1.67 }, { x: 2241, y: F2, w: 88, axis: 'h', dist: 64, spd: 1.38, phase: 1.46 }, { x: 1054, y: F3, w: 88, axis: 'h', dist: 67, spd: 1.25, phase: 1.02 }, { x: 1066, y: F5, w: 88, axis: 'h', dist: 54, spd: 1.2, phase: 1.3 }, { x: 1644, y: F5, w: 88, axis: 'h', dist: 47, spd: 1.16, phase: 1.29 }],
      blades: [
        { type: 'saw', x: 2211, y: FLOOR_Y, range: 52, spd: 1.78, phase: 1.8 },
        { type: 'saw', x: 2816, y: F2, range: 44, spd: 1.75, phase: 1.64 },
        { type: 'chopper', x: 884, y: 542, len: 88, amp: 1.5, spd: 1.81, phase: 0.15 }
      ],
      spikes: [
        { x: 481, w: 163, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 1072, w: 197, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 1688, w: 335, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 2080, w: 56, y: F2 - 14, h: 14, type: 'pulse', phase: 1.95 },
        { x: 1615, w: 56, y: F4 - 14, h: 14, type: 'pulse', phase: 0.51 }
      ],
      gates: [],
      switches: [],
      darts: [],
      rocks: [],
      fireballs: [],
      potions: [{ x: 2654, y: FLOOR_Y - 22 }, { x: 1241, y: F2 - 22 }, { x: 66, y: F3 - 22 }, { x: 2366, y: F4 - 22 }, { x: 2074, y: F5 - 22 }],
      elixirs: [{ x: 2805, y: F5 - 22 }],
      gems: [{ x: 949, y: F4 - 22 }, { x: 993, y: F4 - 22 }, { x: 1037, y: F4 - 22 }, { x: 2549, y: F2 - 22 }, { x: 2593, y: F2 - 22 }, { x: 2637, y: F2 - 22 }, { x: 2864, y: F5 - 22 }, { x: 2908, y: F5 - 22 }, { x: 2952, y: F5 - 22 }],
      guards: [
        { x: 39, y: F4, minX: 11, maxX: 99, hp: 2, dir: 1 },
        { x: 2803, y: F4, minX: 2766, maxX: 2854, hp: 2, dir: 1 },
        { x: 2534, y: F4, minX: 2471, maxX: 2559, hp: 2, dir: 1 },
        { x: 2581, y: FLOOR_Y, minX: 2525, maxX: 2613, hp: 2, dir: 1 }
      ],
      exit: { x: 2948, y: F4, w: 64, h: 92 },
      torches: [130, 436, 725, 1008, 1300, 1558, 1847, 2174, 2430, 2744]
    },

    /* ── 3. 아치 홀 🕌 ───────────────────────────── */
    {
      name: '아치 홀', icon: '🕌', theme: 2, w: 3120, time: 130,
      start: { x: 70, y: FLOOR_Y },
      grounds: [[0, 440], [724, 1081], [1239, 1737], [1911, 3120]],
      floors: [
        { y: F2, segs: [[0, 470], [559, 904], [1055, 1467], [1620, 2002], [2168, 3120]] },
        { y: F3, segs: [[0, 431], [722, 1095], [1271, 1620], [1817, 2145], [2304, 3120]] },
        { y: F4, segs: [[0, 435], [598, 1117], [1305, 1662], [2018, 3120]] },
        { y: F5, segs: [[0, 445], [603, 1023], [1201, 1683], [1982, 3120]] }
      ],
      plats: [
        { x: 1081, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a2' },
        { x: 1133, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a2' },
        { x: 1185, y: FLOOR_Y, w: 54, type: 'crumble', chain: 'a2' },
        { x: 1467, y: F2, w: 52, type: 'crumble', chain: 'b3' },
        { x: 1519, y: F2, w: 52, type: 'crumble', chain: 'b3' },
        { x: 1571, y: F2, w: 49, type: 'crumble', chain: 'b3' },
        { x: 2002, y: F2, w: 52, type: 'crumble', chain: 'b4' },
        { x: 2054, y: F2, w: 52, type: 'crumble', chain: 'b4' },
        { x: 2106, y: F2, w: 62, type: 'crumble', chain: 'b4' },
        { x: 1620, y: F3, w: 52, type: 'crumble', chain: 'c3' },
        { x: 1672, y: F3, w: 52, type: 'crumble', chain: 'c3' },
        { x: 1724, y: F3, w: 52, type: 'crumble', chain: 'c3' },
        { x: 1776, y: F3, w: 41, type: 'crumble', chain: 'c3' },
        { x: 2145, y: F3, w: 52, type: 'crumble', chain: 'c4' },
        { x: 2197, y: F3, w: 52, type: 'crumble', chain: 'c4' },
        { x: 2249, y: F3, w: 55, type: 'crumble', chain: 'c4' },
        { x: 435, y: F4, w: 52, type: 'crumble', chain: 'd1' },
        { x: 487, y: F4, w: 52, type: 'crumble', chain: 'd1' },
        { x: 539, y: F4, w: 59, type: 'crumble', chain: 'd1' },
        { x: 1117, y: F4, w: 52, type: 'crumble', chain: 'd2' },
        { x: 1169, y: F4, w: 52, type: 'crumble', chain: 'd2' },
        { x: 1221, y: F4, w: 52, type: 'crumble', chain: 'd2' },
        { x: 1273, y: F4, w: 32, type: 'crumble', chain: 'd2' },
        { x: 445, y: F5, w: 52, type: 'crumble', chain: 'e1' },
        { x: 497, y: F5, w: 52, type: 'crumble', chain: 'e1' },
        { x: 549, y: F5, w: 54, type: 'crumble', chain: 'e1' },
        { x: 1023, y: F5, w: 52, type: 'crumble', chain: 'e2' },
        { x: 1075, y: F5, w: 52, type: 'crumble', chain: 'e2' },
        { x: 1127, y: F5, w: 74, type: 'crumble', chain: 'e2' }
      ],
      ladders: [
        { x: 290, top: F2, bottom: FLOOR_Y },
        { x: 1946, top: F2, bottom: FLOOR_Y },
        { x: 1310, top: F3, bottom: F2 },
        { x: 290, top: F4, bottom: F3 },
        { x: 758, top: F4, bottom: F3 },
        { x: 2462, top: F4, bottom: F3 },
        { x: 1466, top: F5, bottom: F4 },
        { x: 2174, top: F5, bottom: F4 }
      ],
      springs: [],
      movers: [{ x: 1780, y: FLOOR_Y, w: 88, axis: 'h', dist: 55, spd: 1.27, phase: 1 }, { x: 936, y: F2, w: 88, axis: 'h', dist: 44, spd: 1.34, phase: 2.33 }, { x: 1139, y: F3, w: 88, axis: 'h', dist: 56, spd: 1.16, phase: 2.9 }],
      blades: [
        { type: 'saw', x: 718, y: F5, range: 50, spd: 1.94, phase: 2.57 },
        { type: 'saw', x: 1399, y: FLOOR_Y, range: 54, spd: 1.74, phase: 2.21 },
        { type: 'chopper', x: 935, y: 286, len: 88, amp: 1.5, spd: 1.98, phase: 2.87 }
      ],
      spikes: [
        { x: 440, w: 284, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 1081, w: 158, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 1737, w: 174, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 613, w: 56, y: F4 - 14, h: 14, type: 'pulse', phase: 1.61 },
        { x: 99, w: 56, y: F4 - 14, h: 14, type: 'pulse', phase: 0.11 }
      ],
      gates: [],
      switches: [],
      darts: [],
      rocks: [],
      fireballs: [],
      potions: [{ x: 936, y: FLOOR_Y - 22 }, { x: 2213, y: F2 - 22 }, { x: 2081, y: F3 - 22 }, { x: 973, y: F4 - 22 }, { x: 984, y: F5 - 22 }],
      elixirs: [{ x: 1368, y: F4 - 22 }],
      gems: [{ x: 1574, y: FLOOR_Y - 22 }, { x: 1618, y: FLOOR_Y - 22 }, { x: 1662, y: FLOOR_Y - 22 }, { x: 2969, y: F3 - 22 }, { x: 3013, y: F3 - 22 }, { x: 3057, y: F3 - 22 }, { x: 714, y: F2 - 22 }, { x: 758, y: F2 - 22 }, { x: 802, y: F2 - 22 }],
      guards: [
        { x: 873, y: FLOOR_Y, minX: 814, maxX: 902, hp: 2, dir: 1 },
        { x: 2525, y: FLOOR_Y, minX: 2481, maxX: 2569, hp: 2, dir: 1 },
        { x: 1022, y: FLOOR_Y, minX: 979, maxX: 1067, hp: 2, dir: 1 },
        { x: 1500, y: F3, minX: 1458, maxX: 1546, hp: 2, dir: 1 }
      ],
      exit: { x: 3028, y: F5, w: 64, h: 92 },
      torches: [130, 445, 736, 1045, 1372, 1698, 2011, 2333, 2663, 2967]
    },

    /* ── 4. 지하 감옥 🗝️ ───────────────────────────── */
    {
      name: '지하 감옥', icon: '🗝️', theme: 3, w: 3200, time: 150,
      start: { x: 70, y: FLOOR_Y },
      grounds: [[0, 480], [665, 1148], [1241, 1708], [1879, 2236], [2545, 3200]],
      floors: [
        { y: F2, segs: [[0, 495], [649, 1013], [1292, 1644], [1804, 2143], [2329, 3200]] },
        { y: F3, segs: [[0, 497], [691, 1135], [1304, 1615], [1804, 2276], [2573, 3200]] },
        { y: F4, segs: [[0, 520], [704, 1200], [1537, 1895], [2065, 3200]] },
        { y: F5, segs: [[0, 422], [519, 921], [1019, 1457], [1657, 2101], [2298, 3200]] }
      ],
      plats: [
        { x: 480, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a1' },
        { x: 532, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a1' },
        { x: 584, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a1' },
        { x: 636, y: FLOOR_Y, w: 29, type: 'crumble', chain: 'a1' },
        { x: 1708, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a3' },
        { x: 1760, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a3' },
        { x: 1812, y: FLOOR_Y, w: 67, type: 'crumble', chain: 'a3' },
        { x: 1644, y: F2, w: 52, type: 'crumble', chain: 'b3' },
        { x: 1696, y: F2, w: 52, type: 'crumble', chain: 'b3' },
        { x: 1748, y: F2, w: 56, type: 'crumble', chain: 'b3' },
        { x: 2143, y: F2, w: 52, type: 'crumble', chain: 'b4' },
        { x: 2195, y: F2, w: 52, type: 'crumble', chain: 'b4' },
        { x: 2247, y: F2, w: 52, type: 'crumble', chain: 'b4' },
        { x: 2299, y: F2, w: 30, type: 'crumble', chain: 'b4' }
      ],
      ladders: [
        { x: 950, top: F2, bottom: FLOOR_Y },
        { x: 2582, top: F2, bottom: FLOOR_Y },
        { x: 290, top: F3, bottom: F2 },
        { x: 2978, top: F3, bottom: F2 },
        { x: 866, top: F4, bottom: F3 },
        { x: 2738, top: F4, bottom: F3 },
        { x: 1058, top: F5, bottom: F4 },
        { x: 2942, top: F5, bottom: F4 }
      ],
      springs: [],
      movers: [{ x: 528, y: F2, w: 88, axis: 'h', dist: 45, spd: 1.45, phase: 1.58 }, { x: 550, y: F3, w: 88, axis: 'h', dist: 65, spd: 1.21, phase: 0.55 }, { x: 1176, y: F3, w: 88, axis: 'h', dist: 52, spd: 1.07, phase: 1.64 }, { x: 1666, y: F3, w: 88, axis: 'h', dist: 62, spd: 1.38, phase: 2.98 }, { x: 568, y: F4, w: 88, axis: 'h', dist: 60, spd: 1.33, phase: 2.66 }, { x: 1936, y: F4, w: 88, axis: 'h', dist: 53, spd: 1.19, phase: 0.76 }, { x: 1513, y: F5, w: 88, axis: 'h', dist: 68, spd: 1.36, phase: 1.52 }, { x: 2156, y: F5, w: 88, axis: 'h', dist: 66, spd: 1.28, phase: 1.55 }],
      blades: [
        { type: 'saw', x: 1721, y: F4, range: 45, spd: 2.04, phase: 1.08 },
        { type: 'saw', x: 2804, y: F2, range: 51, spd: 2, phase: 0.04 },
        { type: 'saw', x: 729, y: F5, range: 53, spd: 1.74, phase: 1.68 },
        { type: 'chopper', x: 380, y: 158, len: 88, amp: 1.5, spd: 1.89, phase: 0.91 },
        { type: 'chopper', x: 1034, y: 286, len: 88, amp: 1.5, spd: 1.68, phase: 2.06 }
      ],
      spikes: [
        { x: 480, w: 185, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 1148, w: 93, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 1708, w: 171, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 2236, w: 309, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 1875, w: 56, y: F2 - 14, h: 14, type: 'pulse', phase: 2.2 },
        { x: 1342, w: 56, y: F2 - 14, h: 14, type: 'pulse', phase: 2.31 },
        { x: 2391, w: 56, y: F2 - 14, h: 14, type: 'pulse', phase: 2.22 }
      ],
      gates: [{ id: 'g1', x: 1834, y: F5 - 86, w: 24, h: 86 }],
      switches: [{ x: 1696, y: F5, gate: 'g1', hold: 6 }, { x: 1990, y: F5, gate: 'g1', hold: 6 }],
      darts: [{ x: 2834, y: FLOOR_Y, dir: 1, interval: 2.6, phase: 0.14, spd: 380, range: 170 }],
      rocks: [],
      fireballs: [],
      potions: [{ x: 2162, y: FLOOR_Y - 22 }, { x: 2352, y: F2 - 22 }, { x: 2872, y: F3 - 22 }, { x: 1571, y: F4 - 22 }, { x: 1234, y: F5 - 22 }],
      elixirs: [{ x: 380, y: F3 - 22 }],
      gems: [{ x: 2567, y: F5 - 22 }, { x: 2611, y: F5 - 22 }, { x: 2655, y: F5 - 22 }, { x: 126, y: F5 - 22 }, { x: 170, y: F5 - 22 }, { x: 214, y: F5 - 22 }, { x: 234, y: FLOOR_Y - 22 }, { x: 278, y: FLOOR_Y - 22 }, { x: 322, y: FLOOR_Y - 22 }],
      guards: [
        { x: 1396, y: F3, minX: 1355, maxX: 1443, hp: 3, dir: 1 },
        { x: 1539, y: F3, minX: 1508, maxX: 1596, hp: 3, dir: -1 },
        { x: 2035, y: FLOOR_Y, minX: 1993, maxX: 2081, hp: 3, dir: -1 },
        { x: 67, y: F3, minX: 35, maxX: 123, hp: 3, dir: -1 },
        { x: 2017, y: F3, minX: 1989, maxX: 2077, hp: 3, dir: -1 }
      ],
      exit: { x: 3108, y: F2, w: 64, h: 92 },
      torches: [130, 389, 668, 970, 1283, 1585, 1838, 2093, 2344, 2662, 2940]
    },

    /* ── 5. 왕좌의 탑 👑 ───────────────────────────── */
    {
      name: '왕좌의 탑', icon: '👑', theme: 4, w: 3320, time: 155,
      start: { x: 70, y: FLOOR_Y },
      grounds: [[0, 476], [658, 991], [1163, 1485], [1648, 1984], [2140, 3320]],
      floors: [
        { y: F2, segs: [[0, 483], [656, 998], [1278, 1613], [1773, 2206], [2404, 3320]] },
        { y: F3, segs: [[0, 517], [713, 3320]] },
        { y: F4, segs: [[0, 508], [707, 1015], [1298, 1554], [1845, 2133], [2399, 3320]] },
        { y: F5, segs: [[0, 512], [704, 1111], [1202, 1659], [1739, 2223], [2309, 3320]] }
      ],
      plats: [
        { x: 1485, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a3' },
        { x: 1537, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a3' },
        { x: 1589, y: FLOOR_Y, w: 59, type: 'crumble', chain: 'a3' }
      ],
      ladders: [
        { x: 818, top: F2, bottom: FLOOR_Y },
        { x: 170, top: F3, bottom: F2 },
        { x: 1934, top: F3, bottom: F2 },
        { x: 878, top: F4, bottom: F3 },
        { x: 410, top: F5, bottom: F4 },
        { x: 1454, top: F5, bottom: F4 },
        { x: 2006, top: F5, bottom: F4 },
        { x: 2558, top: F5, bottom: F4 }
      ],
      springs: [{ x: 1156, y: F3, power: 1020 }],
      movers: [{ x: 523, y: FLOOR_Y, w: 88, axis: 'h', dist: 59, spd: 1.48, phase: 0.98 }, { x: 1033, y: FLOOR_Y, w: 88, axis: 'h', dist: 54, spd: 1.3, phase: 0.35 }, { x: 2018, y: FLOOR_Y, w: 88, axis: 'h', dist: 46, spd: 1.44, phase: 1.42 }, { x: 526, y: F2, w: 88, axis: 'h', dist: 54, spd: 1.15, phase: 0.58 }, { x: 1649, y: F2, w: 88, axis: 'h', dist: 48, spd: 1.24, phase: 1.78 }, { x: 2261, y: F2, w: 88, axis: 'h', dist: 67, spd: 1.21, phase: 2.31 }, { x: 571, y: F3, w: 88, axis: 'h', dist: 66, spd: 1.46, phase: 1.92 }, { x: 564, y: F4, w: 88, axis: 'h', dist: 68, spd: 1.24, phase: 1.77 }, { x: 564, y: F5, w: 88, axis: 'h', dist: 64, spd: 1.47, phase: 1.33 }],
      blades: [
        { type: 'saw', x: 201, y: F4, range: 56, spd: 1.98, phase: 0.04 },
        { type: 'saw', x: 378, y: F3, range: 54, spd: 2.04, phase: 0.84 },
        { type: 'saw', x: 913, y: F5, range: 49, spd: 1.69, phase: 2.72 },
        { type: 'chopper', x: 2764, y: 158, len: 88, amp: 1.5, spd: 1.66, phase: 2.39 },
        { type: 'chopper', x: 1394, y: 414, len: 88, amp: 1.5, spd: 1.9, phase: 0.29 }
      ],
      spikes: [
        { x: 476, w: 182, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 991, w: 172, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 1485, w: 163, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 1984, w: 156, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 2352, w: 56, y: F5 - 14, h: 14, type: 'pulse', phase: 0.69 },
        { x: 1859, w: 56, y: F4 - 14, h: 14, type: 'pulse', phase: 0.5 },
        { x: 901, w: 56, y: FLOOR_Y - 14, h: 14, type: 'pulse', phase: 0.55 }
      ],
      gates: [{ id: 'g1', x: 272, y: FLOOR_Y - 86, w: 24, h: 86 }],
      switches: [{ x: 166, y: FLOOR_Y, gate: 'g1', hold: 6 }, { x: 430, y: FLOOR_Y, gate: 'g1', hold: 6 }],
      darts: [{ x: 275, y: F5, dir: -1, interval: 2.6, phase: 0.37, spd: 380, range: 170 }],
      rocks: [],
      fireballs: [],
      potions: [{ x: 1772, y: FLOOR_Y - 22 }, { x: 3253, y: F2 - 22 }, { x: 2153, y: F3 - 22 }, { x: 747, y: F4 - 22 }, { x: 1821, y: F5 - 22 }],
      elixirs: [{ x: 2468, y: F4 - 22 }],
      gems: [{ x: 1259, y: FLOOR_Y - 22 }, { x: 1303, y: FLOOR_Y - 22 }, { x: 1347, y: FLOOR_Y - 22 }, { x: 1669, y: F3 - 22 }, { x: 1713, y: F3 - 22 }, { x: 1757, y: F3 - 22 }, { x: 3141, y: F5 - 22 }, { x: 3185, y: F5 - 22 }, { x: 3229, y: F5 - 22 }],
      guards: [
        { x: 68, y: F3, minX: 10, maxX: 98, hp: 3, dir: -1 },
        { x: 3123, y: F4, minX: 3068, maxX: 3156, hp: 3, dir: -1 },
        { x: 361, y: F2, minX: 298, maxX: 386, hp: 3, dir: -1 },
        { x: 1877, y: FLOOR_Y, minX: 1813, maxX: 1901, hp: 3, dir: -1 },
        { x: 992, y: F3, minX: 967, maxX: 1055, hp: 3, dir: -1 }
      ],
      boss: { type: 'captain', name: '근위대장', title: '왕좌의 문지기', x: 3206, y: FLOOR_Y, minX: 2210, maxX: 3276, hp: 12, cd: 1.25 },
      exit: { x: 3228, y: F4, w: 64, h: 92, locked: true },
      torches: [130, 449, 720, 1022, 1332, 1662, 1956, 2248, 2551, 2841, 3141]
    },

    /* ── 6. 불타는 회랑 🔥 ───────────────────────────── */
    {
      name: '불타는 회랑', icon: '🔥', theme: 1, w: 3380, time: 165,
      start: { x: 70, y: FLOOR_Y },
      grounds: [[0, 1106], [1288, 1610], [1776, 2097], [2297, 3380]],
      floors: [
        { y: F2, segs: [[0, 358], [669, 1074], [1245, 1567], [1764, 2166], [2344, 3380]] },
        { y: F3, segs: [[0, 466], [561, 1005], [1181, 2151], [2435, 3380]] },
        { y: F4, segs: [[0, 422], [697, 1171], [1347, 1619], [1925, 2344], [2515, 3380]] },
        { y: F5, segs: [[0, 518], [705, 1216], [1413, 1724], [1820, 2206], [2360, 3380]] }
      ],
      plats: [
        { x: 1106, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a1' },
        { x: 1158, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a1' },
        { x: 1210, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a1' },
        { x: 1262, y: FLOOR_Y, w: 26, type: 'crumble', chain: 'a1' },
        { x: 1610, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a2' },
        { x: 1662, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a2' },
        { x: 1714, y: FLOOR_Y, w: 62, type: 'crumble', chain: 'a2' },
        { x: 2097, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a3' },
        { x: 2149, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a3' },
        { x: 2201, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a3' },
        { x: 2253, y: FLOOR_Y, w: 44, type: 'crumble', chain: 'a3' },
        { x: 1074, y: F2, w: 52, type: 'crumble', chain: 'b2' },
        { x: 1126, y: F2, w: 52, type: 'crumble', chain: 'b2' },
        { x: 1178, y: F2, w: 67, type: 'crumble', chain: 'b2' },
        { x: 1567, y: F2, w: 52, type: 'crumble', chain: 'b3' },
        { x: 1619, y: F2, w: 52, type: 'crumble', chain: 'b3' },
        { x: 1671, y: F2, w: 52, type: 'crumble', chain: 'b3' },
        { x: 1723, y: F2, w: 41, type: 'crumble', chain: 'b3' },
        { x: 2166, y: F2, w: 52, type: 'crumble', chain: 'b4' },
        { x: 2218, y: F2, w: 52, type: 'crumble', chain: 'b4' },
        { x: 2270, y: F2, w: 74, type: 'crumble', chain: 'b4' },
        { x: 1171, y: F4, w: 52, type: 'crumble', chain: 'd2' },
        { x: 1223, y: F4, w: 52, type: 'crumble', chain: 'd2' },
        { x: 1275, y: F4, w: 72, type: 'crumble', chain: 'd2' },
        { x: 2344, y: F4, w: 52, type: 'crumble', chain: 'd4' },
        { x: 2396, y: F4, w: 52, type: 'crumble', chain: 'd4' },
        { x: 2448, y: F4, w: 67, type: 'crumble', chain: 'd4' },
        { x: 518, y: F5, w: 52, type: 'crumble', chain: 'e1' },
        { x: 570, y: F5, w: 52, type: 'crumble', chain: 'e1' },
        { x: 622, y: F5, w: 52, type: 'crumble', chain: 'e1' },
        { x: 674, y: F5, w: 31, type: 'crumble', chain: 'e1' },
        { x: 1216, y: F5, w: 52, type: 'crumble', chain: 'e2' },
        { x: 1268, y: F5, w: 52, type: 'crumble', chain: 'e2' },
        { x: 1320, y: F5, w: 52, type: 'crumble', chain: 'e2' },
        { x: 1372, y: F5, w: 41, type: 'crumble', chain: 'e2' },
        { x: 2206, y: F5, w: 52, type: 'crumble', chain: 'e4' },
        { x: 2258, y: F5, w: 52, type: 'crumble', chain: 'e4' },
        { x: 2310, y: F5, w: 50, type: 'crumble', chain: 'e4' }
      ],
      ladders: [
        { x: 1934, top: F2, bottom: FLOOR_Y },
        { x: 290, top: F3, bottom: F2 },
        { x: 3074, top: F3, bottom: F2 },
        { x: 1382, top: F4, bottom: F3 },
        { x: 2090, top: F4, bottom: F3 },
        { x: 2558, top: F4, bottom: F3 },
        { x: 290, top: F5, bottom: F4 },
        { x: 1574, top: F5, bottom: F4 }
      ],
      springs: [],
      movers: [{ x: 1049, y: F3, w: 88, axis: 'h', dist: 56, spd: 1.18, phase: 2.33 }],
      blades: [
        { type: 'saw', x: 1478, y: FLOOR_Y, range: 45, spd: 1.65, phase: 1.16 },
        { type: 'saw', x: 2722, y: F3, range: 50, spd: 2.02, phase: 1.53 },
        { type: 'saw', x: 2740, y: F4, range: 56, spd: 1.68, phase: 2.37 },
        { type: 'chopper', x: 3033, y: 542, len: 88, amp: 1.5, spd: 1.86, phase: 2.59 },
        { type: 'chopper', x: 3274, y: 414, len: 88, amp: 1.5, spd: 1.85, phase: 0.82 }
      ],
      spikes: [
        { x: 1106, w: 182, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 1610, w: 166, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 2097, w: 200, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 94, w: 56, y: F5 - 14, h: 14, type: 'pulse', phase: 1.56 },
        { x: 2684, w: 56, y: FLOOR_Y - 14, h: 14, type: 'pulse', phase: 0.97 },
        { x: 145, w: 56, y: F3 - 14, h: 14, type: 'pulse', phase: 1.18 }
      ],
      gates: [{ id: 'g1', x: 2718, y: F2 - 86, w: 24, h: 86 }],
      switches: [{ x: 2450, y: F2, gate: 'g1', hold: 6 }, { x: 3018, y: F2, gate: 'g1', hold: 6 }],
      darts: [{ x: 742, y: F4, dir: 1, interval: 2.3, phase: 0.21, spd: 380, range: 170 }],
      rocks: [],
      fireballs: [],
      potions: [{ x: 232, y: FLOOR_Y - 22 }, { x: 2947, y: F2 - 22 }, { x: 1729, y: F3 - 22 }, { x: 1116, y: F4 - 22 }, { x: 1025, y: F5 - 22 }],
      elixirs: [{ x: 1665, y: F3 - 22 }],
      gems: [{ x: 3249, y: FLOOR_Y - 22 }, { x: 3293, y: FLOOR_Y - 22 }, { x: 3337, y: FLOOR_Y - 22 }, { x: 3217, y: F4 - 22 }, { x: 3261, y: F4 - 22 }, { x: 3305, y: F4 - 22 }, { x: 1478, y: F3 - 22 }, { x: 1522, y: F3 - 22 }, { x: 1566, y: F3 - 22 }],
      guards: [
        { x: 2101, y: F2, minX: 2054, maxX: 2142, hp: 3, dir: -1 },
        { x: 442, y: F5, minX: 392, maxX: 480, hp: 3, dir: 1 },
        { x: 2868, y: F2, minX: 2825, maxX: 2913, hp: 3, dir: -1 },
        { x: 2287, y: F4, minX: 2235, maxX: 2323, hp: 3, dir: -1 },
        { x: 1043, y: F4, minX: 983, maxX: 1071, hp: 3, dir: 1 }
      ],
      exit: { x: 3288, y: F5, w: 64, h: 92 },
      torches: [130, 421, 734, 1005, 1308, 1579, 1849, 2122, 2440, 2751, 3002, 3317]
    },

    /* ── 7. 모래 폭풍의 광장 🌪️ ───────────────────────────── */
    {
      name: '모래 폭풍의 광장', icon: '🌪️', theme: 5, w: 3440, time: 180,
      start: { x: 70, y: FLOOR_Y },
      grounds: [[0, 441], [629, 1134], [1308, 1752], [1948, 2441], [2633, 3440]],
      floors: [
        { y: F2, segs: [[0, 499], [650, 964], [1287, 1777], [1955, 2357], [2540, 3440]] },
        { y: F3, segs: [[0, 514], [677, 1703], [1863, 2307], [2596, 3440]] },
        { y: F4, segs: [[0, 427], [583, 1034], [1347, 1828], [1996, 2336], [2486, 3440]] },
        { y: F5, segs: [[0, 479], [683, 1149], [1231, 1558], [1745, 2047], [2231, 3440]] }
      ],
      plats: [
        { x: 2441, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a4' },
        { x: 2493, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a4' },
        { x: 2545, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a4' },
        { x: 2597, y: FLOOR_Y, w: 36, type: 'crumble', chain: 'a4' },
        { x: 499, y: F2, w: 52, type: 'crumble', chain: 'b1' },
        { x: 551, y: F2, w: 52, type: 'crumble', chain: 'b1' },
        { x: 603, y: F2, w: 47, type: 'crumble', chain: 'b1' },
        { x: 1777, y: F2, w: 52, type: 'crumble', chain: 'b3' },
        { x: 1829, y: F2, w: 52, type: 'crumble', chain: 'b3' },
        { x: 1881, y: F2, w: 74, type: 'crumble', chain: 'b3' },
        { x: 2357, y: F2, w: 52, type: 'crumble', chain: 'b4' },
        { x: 2409, y: F2, w: 52, type: 'crumble', chain: 'b4' },
        { x: 2461, y: F2, w: 52, type: 'crumble', chain: 'b4' },
        { x: 2513, y: F2, w: 27, type: 'crumble', chain: 'b4' },
        { x: 514, y: F3, w: 52, type: 'crumble', chain: 'c1' },
        { x: 566, y: F3, w: 52, type: 'crumble', chain: 'c1' },
        { x: 618, y: F3, w: 59, type: 'crumble', chain: 'c1' },
        { x: 479, y: F5, w: 52, type: 'crumble', chain: 'e1' },
        { x: 531, y: F5, w: 52, type: 'crumble', chain: 'e1' },
        { x: 583, y: F5, w: 52, type: 'crumble', chain: 'e1' },
        { x: 635, y: F5, w: 48, type: 'crumble', chain: 'e1' },
        { x: 1558, y: F5, w: 52, type: 'crumble', chain: 'e3' },
        { x: 1610, y: F5, w: 52, type: 'crumble', chain: 'e3' },
        { x: 1662, y: F5, w: 52, type: 'crumble', chain: 'e3' },
        { x: 1714, y: F5, w: 31, type: 'crumble', chain: 'e3' },
        { x: 2047, y: F5, w: 52, type: 'crumble', chain: 'e4' },
        { x: 2099, y: F5, w: 52, type: 'crumble', chain: 'e4' },
        { x: 2151, y: F5, w: 52, type: 'crumble', chain: 'e4' },
        { x: 2203, y: F5, w: 28, type: 'crumble', chain: 'e4' }
      ],
      ladders: [
        { x: 290, top: F2, bottom: FLOOR_Y },
        { x: 1994, top: F2, bottom: FLOOR_Y },
        { x: 2234, top: F3, bottom: F2 },
        { x: 722, top: F4, bottom: F3 },
        { x: 3230, top: F4, bottom: F3 },
        { x: 170, top: F5, bottom: F4 },
        { x: 1502, top: F5, bottom: F4 }
      ],
      springs: [],
      movers: [{ x: 491, y: FLOOR_Y, w: 88, axis: 'h', dist: 62, spd: 1.26, phase: 1.75 }, { x: 1177, y: FLOOR_Y, w: 88, axis: 'h', dist: 55, spd: 1.19, phase: 1.74 }, { x: 1806, y: FLOOR_Y, w: 88, axis: 'h', dist: 66, spd: 1.19, phase: 0.99 }, { x: 1739, y: F3, w: 88, axis: 'h', dist: 48, spd: 1.25, phase: 0.22 }, { x: 461, y: F4, w: 88, axis: 'h', dist: 46, spd: 1.27, phase: 2.53 }, { x: 1868, y: F4, w: 88, axis: 'h', dist: 52, spd: 1.26, phase: 0.14 }, { x: 2367, y: F4, w: 88, axis: 'h', dist: 43, spd: 1.17, phase: 2.28 }],
      blades: [
        { type: 'saw', x: 904, y: F4, range: 53, spd: 1.69, phase: 2.41 },
        { type: 'saw', x: 1438, y: FLOOR_Y, range: 47, spd: 1.88, phase: 0.58 },
        { type: 'saw', x: 1540, y: F3, range: 54, spd: 1.9, phase: 0.32 },
        { type: 'saw', x: 2191, y: FLOOR_Y, range: 55, spd: 1.79, phase: 2.13 },
        { type: 'chopper', x: 1643, y: 542, len: 88, amp: 1.5, spd: 1.68, phase: 2.34 },
        { type: 'chopper', x: 799, y: 414, len: 88, amp: 1.5, spd: 1.95, phase: 1.07 },
        { type: 'chopper', x: 1647, y: 414, len: 88, amp: 1.5, spd: 1.93, phase: 0.47 }
      ],
      spikes: [
        { x: 441, w: 188, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 1134, w: 174, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 1752, w: 196, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 2441, w: 192, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 3315, w: 56, y: FLOOR_Y - 14, h: 14, type: 'pulse', phase: 0.13 },
        { x: 2506, w: 56, y: F5 - 14, h: 14, type: 'pulse', phase: 0.12 },
        { x: 1148, w: 56, y: F3 - 14, h: 14, type: 'pulse', phase: 1.46 },
        { x: 3104, w: 56, y: F2 - 14, h: 14, type: 'pulse', phase: 0.49 }
      ],
      gates: [{ id: 'g1', x: 870, y: FLOOR_Y - 86, w: 24, h: 86 }, { id: 'g2', x: 2690, y: F4 - 86, w: 24, h: 86 }],
      switches: [{ x: 730, y: FLOOR_Y, gate: 'g1', hold: 6 }, { x: 1030, y: FLOOR_Y, gate: 'g1', hold: 6 }, { x: 2571, y: F4, gate: 'g2', hold: 6 }, { x: 2962, y: F4, gate: 'g2', hold: 6 }],
      darts: [{ x: 1973, y: F5, dir: -1, interval: 2.4, phase: 0.25, spd: 380, range: 170 }, { x: 2686, y: F2, dir: 1, interval: 2.3, phase: 0.35, spd: 380, range: 170 }],
      rocks: [{ x: 2855, y: F4 - 128 + FLOOR_H, floorY: F4, trig: 44, delay: 0.55, cd: 2.6 }],
      fireballs: [],
      potions: [{ x: 803, y: FLOOR_Y - 22 }, { x: 3067, y: F2 - 22 }, { x: 1670, y: F3 - 22 }, { x: 1391, y: F4 - 22 }, { x: 448, y: F5 - 22 }],
      elixirs: [{ x: 2076, y: F3 - 22 }],
      gems: [{ x: 3318, y: F2 - 22 }, { x: 3362, y: F2 - 22 }, { x: 3406, y: F2 - 22 }, { x: 47, y: F2 - 22 }, { x: 91, y: F2 - 22 }, { x: 135, y: F2 - 22 }],
      guards: [
        { x: 1469, y: F2, minX: 1442, maxX: 1530, hp: 3, dir: -1 },
        { x: 73, y: F4, minX: 11, maxX: 99, hp: 3, dir: -1 },
        { x: 1357, y: F2, minX: 1317, maxX: 1405, hp: 3, dir: -1 },
        { x: 3388, y: F4, minX: 3341, maxX: 3429, hp: 3, dir: -1 },
        { x: 298, y: F4, minX: 256, maxX: 344, hp: 3, dir: 1 },
        { x: 2199, y: F4, minX: 2151, maxX: 2239, hp: 3, dir: 1 }
      ],
      exit: { x: 3348, y: F3, w: 64, h: 92 },
      torches: [130, 430, 698, 970, 1290, 1612, 1906, 2189, 2444, 2744, 3052, 3351]
    },

    /* ── 8. 오아시스 달빛 길 🌙 ───────────────────────────── */
    {
      name: '오아시스 달빛 길', icon: '🌙', theme: 6, w: 3500, time: 160,
      start: { x: 70, y: FLOOR_Y },
      grounds: [[0, 511], [863, 1249], [1412, 1735], [1907, 2338], [2510, 3500]],
      floors: [
        { y: F2, segs: [[0, 488], [638, 1128], [1283, 1651], [1941, 2317], [2515, 3500]] },
        { y: F3, segs: [[0, 465], [631, 1124], [1408, 1870], [2038, 2402], [2587, 3500]] },
        { y: F4, segs: [[0, 515], [699, 1132], [1282, 1592], [1747, 2095], [2400, 3500]] },
        { y: F5, segs: [[0, 427], [578, 905], [989, 1370], [1545, 2041], [2137, 2471], [2561, 3500]] }
      ],
      plats: [
        { x: 1735, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a3' },
        { x: 1787, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a3' },
        { x: 1839, y: FLOOR_Y, w: 68, type: 'crumble', chain: 'a3' },
        { x: 2338, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a4' },
        { x: 2390, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a4' },
        { x: 2442, y: FLOOR_Y, w: 68, type: 'crumble', chain: 'a4' },
        { x: 1128, y: F2, w: 52, type: 'crumble', chain: 'b2' },
        { x: 1180, y: F2, w: 52, type: 'crumble', chain: 'b2' },
        { x: 1232, y: F2, w: 51, type: 'crumble', chain: 'b2' },
        { x: 2317, y: F2, w: 52, type: 'crumble', chain: 'b4' },
        { x: 2369, y: F2, w: 52, type: 'crumble', chain: 'b4' },
        { x: 2421, y: F2, w: 52, type: 'crumble', chain: 'b4' },
        { x: 2473, y: F2, w: 42, type: 'crumble', chain: 'b4' },
        { x: 515, y: F4, w: 52, type: 'crumble', chain: 'd1' },
        { x: 567, y: F4, w: 52, type: 'crumble', chain: 'd1' },
        { x: 619, y: F4, w: 52, type: 'crumble', chain: 'd1' },
        { x: 671, y: F4, w: 28, type: 'crumble', chain: 'd1' },
        { x: 1132, y: F4, w: 52, type: 'crumble', chain: 'd2' },
        { x: 1184, y: F4, w: 52, type: 'crumble', chain: 'd2' },
        { x: 1236, y: F4, w: 46, type: 'crumble', chain: 'd2' },
        { x: 1592, y: F4, w: 52, type: 'crumble', chain: 'd3' },
        { x: 1644, y: F4, w: 52, type: 'crumble', chain: 'd3' },
        { x: 1696, y: F4, w: 51, type: 'crumble', chain: 'd3' }
      ],
      ladders: [
        { x: 410, top: F2, bottom: FLOOR_Y },
        { x: 1454, top: F2, bottom: FLOOR_Y },
        { x: 674, top: F3, bottom: F2 },
        { x: 2750, top: F3, bottom: F2 },
        { x: 170, top: F4, bottom: F3 },
        { x: 2990, top: F4, bottom: F3 },
        { x: 1034, top: F5, bottom: F4 },
        { x: 2726, top: F5, bottom: F4 }
      ],
      springs: [],
      movers: [{ x: 1286, y: FLOOR_Y, w: 88, axis: 'h', dist: 50, spd: 1.26, phase: 0.84 }, { x: 519, y: F2, w: 88, axis: 'h', dist: 43, spd: 1.42, phase: 0.55 }, { x: 504, y: F3, w: 88, axis: 'h', dist: 51, spd: 1.15, phase: 0.74 }, { x: 1910, y: F3, w: 88, axis: 'h', dist: 52, spd: 1.41, phase: 2.4 }, { x: 2450, y: F3, w: 88, axis: 'h', dist: 60, spd: 1.41, phase: 0.62 }, { x: 458, y: F5, w: 88, axis: 'h', dist: 44, spd: 1.27, phase: 0.63 }, { x: 1414, y: F5, w: 88, axis: 'h', dist: 56, spd: 1.15, phase: 2.14 }],
      blades: [
        { type: 'saw', x: 2131, y: F2, range: 44, spd: 2.04, phase: 1.49 },
        { type: 'saw', x: 1404, y: F4, range: 54, spd: 1.83, phase: 0.38 },
        { type: 'saw', x: 357, y: F3, range: 54, spd: 1.95, phase: 0.18 },
        { type: 'saw', x: 172, y: F2, range: 52, spd: 2.04, phase: 0.48 },
        { type: 'chopper', x: 1021, y: 414, len: 88, amp: 1.5, spd: 1.89, phase: 0.64 },
        { type: 'chopper', x: 3173, y: 414, len: 88, amp: 1.5, spd: 1.83, phase: 0.38 },
        { type: 'chopper', x: 2237, y: 542, len: 88, amp: 1.5, spd: 1.67, phase: 2.35 }
      ],
      spikes: [
        { x: 511, w: 352, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 1249, w: 163, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 1735, w: 172, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 2338, w: 172, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 1561, w: 56, y: FLOOR_Y - 14, h: 14, type: 'pulse', phase: 2.42 },
        { x: 3306, w: 56, y: F4 - 14, h: 14, type: 'pulse', phase: 2.53 },
        { x: 824, w: 56, y: F2 - 14, h: 14, type: 'pulse', phase: 1.01 },
        { x: 1558, w: 56, y: F2 - 14, h: 14, type: 'pulse', phase: 2.17 }
      ],
      gates: [{ id: 'g1', x: 150, y: FLOOR_Y - 86, w: 24, h: 86 }, { id: 'g2', x: 908, y: F4 - 86, w: 24, h: 86 }],
      switches: [{ x: 46, y: FLOOR_Y, gate: 'g1', hold: 6 }, { x: 324, y: FLOOR_Y, gate: 'g1', hold: 6 }, { x: 795, y: F4, gate: 'g2', hold: 6 }, { x: 1090, y: F4, gate: 'g2', hold: 6 }],
      darts: [{ x: 267, y: F4, dir: 1, interval: 2.9, phase: 0.69, spd: 380, range: 170 }, { x: 2335, y: F3, dir: -1, interval: 2.7, phase: 0.44, spd: 380, range: 170 }],
      rocks: [{ x: 2935, y: F2 - 128 + FLOOR_H, floorY: F2, trig: 44, delay: 0.55, cd: 2.62 }],
      fireballs: [],
      potions: [{ x: 2029, y: FLOOR_Y - 22 }, { x: 3047, y: F2 - 22 }, { x: 2075, y: F3 - 22 }, { x: 3418, y: F4 - 22 }, { x: 1142, y: F5 - 22 }],
      elixirs: [{ x: 814, y: F5 - 22 }],
      gems: [{ x: 985, y: F3 - 22 }, { x: 1029, y: F3 - 22 }, { x: 1073, y: F3 - 22 }, { x: 2555, y: F2 - 22 }, { x: 2599, y: F2 - 22 }, { x: 2643, y: F2 - 22 }],
      guards: [
        { x: 57, y: F3, minX: 12, maxX: 100, hp: 3, dir: -1 },
        { x: 2360, y: F5, minX: 2327, maxX: 2415, hp: 3, dir: -1 },
        { x: 974, y: FLOOR_Y, minX: 931, maxX: 1019, hp: 3, dir: -1 },
        { x: 71, y: F4, minX: 12, maxX: 100, hp: 3, dir: -1 },
        { x: 1700, y: F5, minX: 1667, maxX: 1755, hp: 3, dir: 1 },
        { x: 3174, y: F5, minX: 3126, maxX: 3214, hp: 3, dir: -1 }
      ],
      exit: { x: 3408, y: F2, w: 64, h: 92 },
      torches: [130, 451, 775, 1100, 1384, 1704, 1977, 2274, 2534, 2808, 3130, 3422]
    },

    /* ── 9. 유령의 지하 신전 💀 ───────────────────────────── */
    {
      name: '유령의 지하 신전', icon: '💀', theme: 3, w: 3560, time: 165,
      start: { x: 70, y: FLOOR_Y },
      grounds: [[0, 431], [596, 1040], [1242, 2248], [2405, 3560]],
      floors: [
        { y: F2, segs: [[0, 439], [771, 1690], [2014, 2464], [2665, 3560]] },
        { y: F3, segs: [[0, 459], [648, 1040], [1317, 1807], [1896, 2213], [2374, 2730], [2920, 3560]] },
        { y: F4, segs: [[0, 466], [632, 1133], [1225, 1612], [1968, 2297], [2595, 3560]] },
        { y: F5, segs: [[0, 514], [676, 1072], [1348, 1715], [1920, 2402], [2490, 3560]] }
      ],
      plats: [
        { x: 431, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a1' },
        { x: 483, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a1' },
        { x: 535, y: FLOOR_Y, w: 61, type: 'crumble', chain: 'a1' },
        { x: 2464, y: F2, w: 52, type: 'crumble', chain: 'b3' },
        { x: 2516, y: F2, w: 52, type: 'crumble', chain: 'b3' },
        { x: 2568, y: F2, w: 52, type: 'crumble', chain: 'b3' },
        { x: 2620, y: F2, w: 45, type: 'crumble', chain: 'b3' },
        { x: 459, y: F3, w: 52, type: 'crumble', chain: 'c1' },
        { x: 511, y: F3, w: 52, type: 'crumble', chain: 'c1' },
        { x: 563, y: F3, w: 52, type: 'crumble', chain: 'c1' },
        { x: 615, y: F3, w: 33, type: 'crumble', chain: 'c1' },
        { x: 2213, y: F3, w: 52, type: 'crumble', chain: 'c4' },
        { x: 2265, y: F3, w: 52, type: 'crumble', chain: 'c4' },
        { x: 2317, y: F3, w: 57, type: 'crumble', chain: 'c4' },
        { x: 466, y: F4, w: 52, type: 'crumble', chain: 'd1' },
        { x: 518, y: F4, w: 52, type: 'crumble', chain: 'd1' },
        { x: 570, y: F4, w: 62, type: 'crumble', chain: 'd1' },
        { x: 514, y: F5, w: 52, type: 'crumble', chain: 'e1' },
        { x: 566, y: F5, w: 52, type: 'crumble', chain: 'e1' },
        { x: 618, y: F5, w: 58, type: 'crumble', chain: 'e1' },
        { x: 1715, y: F5, w: 52, type: 'crumble', chain: 'e3' },
        { x: 1767, y: F5, w: 52, type: 'crumble', chain: 'e3' },
        { x: 1819, y: F5, w: 52, type: 'crumble', chain: 'e3' },
        { x: 1871, y: F5, w: 49, type: 'crumble', chain: 'e3' }
      ],
      ladders: [
        { x: 170, top: F2, bottom: FLOOR_Y },
        { x: 1286, top: F2, bottom: FLOOR_Y },
        { x: 926, top: F3, bottom: F2 },
        { x: 2414, top: F3, bottom: F2 },
        { x: 170, top: F4, bottom: F3 },
        { x: 1358, top: F4, bottom: F3 },
        { x: 2006, top: F4, bottom: F3 },
        { x: 950, top: F5, bottom: F4 },
        { x: 2246, top: F5, bottom: F4 },
        { x: 3350, top: F5, bottom: F4 }
      ],
      springs: [{ x: 1852, y: FLOOR_Y, power: 1020 }],
      movers: [{ x: 1097, y: FLOOR_Y, w: 88, axis: 'h', dist: 69, spd: 1.35, phase: 2.06 }, { x: 2282, y: FLOOR_Y, w: 88, axis: 'h', dist: 46, spd: 1.16, phase: 1.24 }, { x: 2781, y: F3, w: 88, axis: 'h', dist: 63, spd: 1.42, phase: 2.39 }],
      blades: [
        { type: 'saw', x: 353, y: F3, range: 53, spd: 2.01, phase: 2.75 },
        { type: 'saw', x: 760, y: F3, range: 45, spd: 1.84, phase: 1.91 },
        { type: 'saw', x: 2062, y: F5, range: 54, spd: 1.89, phase: 0.41 },
        { type: 'saw', x: 248, y: F5, range: 47, spd: 1.83, phase: 0.24 },
        { type: 'chopper', x: 3091, y: 542, len: 88, amp: 1.5, spd: 1.78, phase: 1.91 },
        { type: 'chopper', x: 1453, y: 542, len: 88, amp: 1.5, spd: 1.99, phase: 0.48 },
        { type: 'chopper', x: 3444, y: 542, len: 88, amp: 1.5, spd: 1.88, phase: 2.5 }
      ],
      spikes: [
        { x: 431, w: 165, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 1040, w: 202, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 2248, w: 157, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 2177, w: 56, y: F2 - 14, h: 14, type: 'pulse', phase: 2.26 },
        { x: 2028, w: 56, y: F2 - 14, h: 14, type: 'pulse', phase: 0.93 },
        { x: 26, w: 56, y: F2 - 14, h: 14, type: 'pulse', phase: 1.72 },
        { x: 388, w: 56, y: F5 - 14, h: 14, type: 'pulse', phase: 0.51 }
      ],
      gates: [{ id: 'g1', x: 260, y: F4 - 86, w: 24, h: 86 }, { id: 'g2', x: 1025, y: F2 - 86, w: 24, h: 86 }],
      switches: [{ x: 39, y: F4, gate: 'g1', hold: 6 }, { x: 423, y: F4, gate: 'g1', hold: 6 }, { x: 852, y: F2, gate: 'g2', hold: 6 }, { x: 1238, y: F2, gate: 'g2', hold: 6 }],
      darts: [{ x: 1469, y: F3, dir: 1, interval: 2.9, phase: 0.96, spd: 380, range: 170 }, { x: 1448, y: F5, dir: 1, interval: 2.3, phase: 0.03, spd: 380, range: 170 }],
      rocks: [{ x: 3487, y: F3 - 128 + FLOOR_H, floorY: F3, trig: 44, delay: 0.55, cd: 2.81 }],
      fireballs: [],
      potions: [{ x: 2915, y: FLOOR_Y - 22 }, { x: 2136, y: F2 - 22 }, { x: 26, y: F3 - 22 }, { x: 1253, y: F4 - 22 }, { x: 2347, y: F5 - 22 }],
      elixirs: [{ x: 2957, y: F4 - 22 }],
      gems: [{ x: 1655, y: FLOOR_Y - 22 }, { x: 1699, y: FLOOR_Y - 22 }, { x: 1743, y: FLOOR_Y - 22 }, { x: 753, y: F4 - 22 }, { x: 797, y: F4 - 22 }, { x: 841, y: F4 - 22 }, { x: 628, y: FLOOR_Y - 22 }, { x: 672, y: FLOOR_Y - 22 }, { x: 716, y: FLOOR_Y - 22 }],
      guards: [
        { x: 290, y: F2, minX: 246, maxX: 334, hp: 3, dir: 1 },
        { x: 3225, y: F2, minX: 3184, maxX: 3272, hp: 3, dir: 1 },
        { x: 3466, y: F2, minX: 3406, maxX: 3494, hp: 3, dir: 1 },
        { x: 2613, y: F3, minX: 2549, maxX: 2637, hp: 3, dir: -1 },
        { x: 1491, y: F2, minX: 1443, maxX: 1531, hp: 3, dir: -1 },
        { x: 797, y: FLOOR_Y, minX: 758, maxX: 846, hp: 3, dir: 1 }
      ],
      exit: { x: 3468, y: F4, w: 64, h: 92 },
      torches: [130, 406, 703, 1011, 1295, 1549, 1865, 2187, 2446, 2721, 3031, 3288]
    },

    /* ── 10. 사막 화염 제단 🔥 ───────────────────────────── */
    {
      name: '사막 화염 제단', icon: '🔥', theme: 2, w: 3620, time: 165,
      start: { x: 70, y: FLOOR_Y },
      grounds: [[0, 493], [682, 1086], [1286, 1785], [1950, 2284], [2475, 3620]],
      floors: [
        { y: F2, segs: [[0, 482], [686, 1129], [1305, 1668], [1827, 2347], [2543, 3620]] },
        { y: F3, segs: [[0, 2388], [2719, 3620]] },
        { y: F4, segs: [[0, 403], [691, 986], [1296, 1604], [1889, 2361], [2541, 3620]] },
        { y: F5, segs: [[0, 502], [592, 1097], [1186, 1702], [1791, 2228], [2415, 3620]] }
      ],
      plats: [
        { x: 493, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a1' },
        { x: 545, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a1' },
        { x: 597, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a1' },
        { x: 649, y: FLOOR_Y, w: 33, type: 'crumble', chain: 'a1' },
        { x: 1086, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a2' },
        { x: 1138, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a2' },
        { x: 1190, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a2' },
        { x: 1242, y: FLOOR_Y, w: 44, type: 'crumble', chain: 'a2' },
        { x: 1668, y: F2, w: 52, type: 'crumble', chain: 'b3' },
        { x: 1720, y: F2, w: 52, type: 'crumble', chain: 'b3' },
        { x: 1772, y: F2, w: 55, type: 'crumble', chain: 'b3' },
        { x: 2347, y: F2, w: 52, type: 'crumble', chain: 'b4' },
        { x: 2399, y: F2, w: 52, type: 'crumble', chain: 'b4' },
        { x: 2451, y: F2, w: 52, type: 'crumble', chain: 'b4' },
        { x: 2503, y: F2, w: 40, type: 'crumble', chain: 'b4' },
        { x: 2361, y: F4, w: 52, type: 'crumble', chain: 'd4' },
        { x: 2413, y: F4, w: 52, type: 'crumble', chain: 'd4' },
        { x: 2465, y: F4, w: 52, type: 'crumble', chain: 'd4' },
        { x: 2517, y: F4, w: 24, type: 'crumble', chain: 'd4' },
        { x: 2228, y: F5, w: 52, type: 'crumble', chain: 'e4' },
        { x: 2280, y: F5, w: 52, type: 'crumble', chain: 'e4' },
        { x: 2332, y: F5, w: 52, type: 'crumble', chain: 'e4' },
        { x: 2384, y: F5, w: 31, type: 'crumble', chain: 'e4' }
      ],
      ladders: [
        { x: 2822, top: F2, bottom: FLOOR_Y },
        { x: 2102, top: F3, bottom: F2 },
        { x: 3362, top: F3, bottom: F2 },
        { x: 854, top: F4, bottom: F3 },
        { x: 1334, top: F4, bottom: F3 },
        { x: 2294, top: F4, bottom: F3 },
        { x: 170, top: F5, bottom: F4 },
        { x: 3062, top: F5, bottom: F4 }
      ],
      springs: [{ x: 1746, y: F3, power: 1020 }, { x: 547, y: F3, power: 1020 }],
      movers: [{ x: 1824, y: FLOOR_Y, w: 88, axis: 'h', dist: 50, spd: 1.23, phase: 0.87 }, { x: 2336, y: FLOOR_Y, w: 88, axis: 'h', dist: 64, spd: 1.21, phase: 0.57 }, { x: 540, y: F2, w: 88, axis: 'h', dist: 70, spd: 1.5, phase: 1.17 }, { x: 1173, y: F2, w: 88, axis: 'h', dist: 56, spd: 1.27, phase: 2.27 }],
      blades: [
        { type: 'saw', x: 1931, y: F2, range: 48, spd: 1.95, phase: 0.63 },
        { type: 'saw', x: 2994, y: F3, range: 50, spd: 2.01, phase: 0.01 },
        { type: 'saw', x: 1163, y: F3, range: 56, spd: 1.94, phase: 2.66 },
        { type: 'saw', x: 2653, y: F2, range: 52, spd: 1.92, phase: 1.86 },
        { type: 'saw', x: 829, y: FLOOR_Y, range: 44, spd: 1.98, phase: 0.19 },
        { type: 'chopper', x: 1496, y: 158, len: 88, amp: 1.5, spd: 1.91, phase: 2.8 },
        { type: 'chopper', x: 3200, y: 286, len: 88, amp: 1.5, spd: 1.81, phase: 1.74 },
        { type: 'chopper', x: 1439, y: 414, len: 88, amp: 1.5, spd: 1.67, phase: 2.43 },
        { type: 'chopper', x: 995, y: 414, len: 88, amp: 1.5, spd: 1.93, phase: 1.8 }
      ],
      spikes: [
        { x: 493, w: 189, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 1086, w: 200, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 1785, w: 165, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 2284, w: 191, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 715, w: 56, y: F2 - 14, h: 14, type: 'pulse', phase: 1.11 },
        { x: 2132, w: 56, y: F4 - 14, h: 14, type: 'pulse', phase: 2.32 },
        { x: 2191, w: 56, y: FLOOR_Y - 14, h: 14, type: 'pulse', phase: 0.13 },
        { x: 3326, w: 56, y: F4 - 14, h: 14, type: 'pulse', phase: 2.54 },
        { x: 692, w: 56, y: F5 - 14, h: 14, type: 'pulse', phase: 0.92 },
        { x: 25, w: 56, y: F4 - 14, h: 14, type: 'pulse', phase: 0.03 }
      ],
      gates: [{ id: 'g1', x: 3202, y: F5 - 86, w: 24, h: 86 }, { id: 'g2', x: 2883, y: F4 - 86, w: 24, h: 86 }, { id: 'g3', x: 264, y: FLOOR_Y - 86, w: 24, h: 86 }],
      switches: [{ x: 2997, y: F5, gate: 'g1', hold: 6 }, { x: 3387, y: F5, gate: 'g1', hold: 6 }, { x: 2614, y: F4, gate: 'g2', hold: 6 }, { x: 3183, y: F4, gate: 'g2', hold: 6 }, { x: 109, y: FLOOR_Y, gate: 'g3', hold: 6 }, { x: 418, y: FLOOR_Y, gate: 'g3', hold: 6 }],
      darts: [{ x: 2709, y: F5, dir: 1, interval: 2.9, phase: 0.68, spd: 380, range: 170 }, { x: 375, y: F2, dir: -1, interval: 2.5, phase: 0.3, spd: 380, range: 170 }, { x: 1564, y: FLOOR_Y, dir: -1, interval: 2.4, phase: 0.34, spd: 380, range: 170 }],
      rocks: [{ x: 1606, y: F2 - 128 + FLOOR_H, floorY: F2, trig: 44, delay: 0.55, cd: 2.91 }, { x: 3490, y: F2 - 128 + FLOOR_H, floorY: F2, trig: 44, delay: 0.55, cd: 2.72 }],
      fireballs: [{ x: 1501, y: F5, dir: -1, interval: 3.1, phase: 0.85, spd: 282, dist: 160 }],
      potions: [{ x: 1624, y: FLOOR_Y - 22 }, { x: 3582, y: F2 - 22 }, { x: 311, y: F3 - 22 }, { x: 943, y: F4 - 22 }, { x: 3455, y: F5 - 22 }],
      elixirs: [{ x: 462, y: F5 - 22 }],
      gems: [{ x: 2711, y: F4 - 22 }, { x: 2755, y: F4 - 22 }, { x: 2799, y: F4 - 22 }, { x: 963, y: FLOOR_Y - 22 }, { x: 1007, y: FLOOR_Y - 22 }, { x: 1051, y: FLOOR_Y - 22 }, { x: 2553, y: F5 - 22 }, { x: 2597, y: F5 - 22 }, { x: 2641, y: F5 - 22 }],
      guards: [
        { x: 2004, y: F4, minX: 1968, maxX: 2056, hp: 4, dir: 1 },
        { x: 838, y: F5, minX: 794, maxX: 882, hp: 4, dir: -1 },
        { x: 990, y: F5, minX: 948, maxX: 1036, hp: 4, dir: -1 },
        { x: 285, y: F4, minX: 250, maxX: 338, hp: 4, dir: 1 },
        { x: 1919, y: F5, minX: 1891, maxX: 1979, hp: 4, dir: -1 },
        { x: 2068, y: FLOOR_Y, minX: 2039, maxX: 2127, hp: 4, dir: 1 },
        { x: 2258, y: F2, minX: 2201, maxX: 2289, hp: 4, dir: 1 }
      ],
      boss: { type: 'mage', name: '사막 화염술사', title: '제단의 불꽃 마법사', x: 3506, y: FLOOR_Y, minX: 2545, maxX: 3576, hp: 16, cd: 1.5 },
      exit: { x: 3528, y: F5, w: 64, h: 92, locked: true },
      torches: [130, 414, 665, 976, 1288, 1613, 1869, 2145, 2458, 2744, 3045, 3296, 3548]
    },

    /* ── 11. 불의 다리 🌋 ───────────────────────────── */
    {
      name: '불의 다리', icon: '🌋', theme: 1, w: 3680, time: 170,
      start: { x: 70, y: FLOOR_Y },
      grounds: [[0, 474], [638, 944], [1097, 1586], [1872, 2342], [2496, 2814], [2978, 3680]],
      floors: [
        { y: F2, segs: [[0, 500], [870, 1337], [1514, 1926], [2286, 2780], [2871, 3680]] },
        { y: F3, segs: [[0, 449], [653, 1032], [1194, 2650], [2910, 3680]] },
        { y: F4, segs: [[0, 427], [587, 1031], [1200, 1672], [1941, 2158], [2526, 2833], [2996, 3680]] },
        { y: F5, segs: [[0, 461], [664, 999], [1354, 1760], [1854, 2262], [2355, 3680]] }
      ],
      plats: [
        { x: 474, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a1' },
        { x: 526, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a1' },
        { x: 578, y: FLOOR_Y, w: 60, type: 'crumble', chain: 'a1' },
        { x: 2814, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a5' },
        { x: 2866, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a5' },
        { x: 2918, y: FLOOR_Y, w: 60, type: 'crumble', chain: 'a5' },
        { x: 1337, y: F2, w: 52, type: 'crumble', chain: 'b2' },
        { x: 1389, y: F2, w: 52, type: 'crumble', chain: 'b2' },
        { x: 1441, y: F2, w: 73, type: 'crumble', chain: 'b2' },
        { x: 1032, y: F3, w: 52, type: 'crumble', chain: 'c2' },
        { x: 1084, y: F3, w: 52, type: 'crumble', chain: 'c2' },
        { x: 1136, y: F3, w: 58, type: 'crumble', chain: 'c2' },
        { x: 1031, y: F4, w: 52, type: 'crumble', chain: 'd2' },
        { x: 1083, y: F4, w: 52, type: 'crumble', chain: 'd2' },
        { x: 1135, y: F4, w: 65, type: 'crumble', chain: 'd2' }
      ],
      ladders: [
        { x: 410, top: F2, bottom: FLOOR_Y },
        { x: 1142, top: F2, bottom: FLOOR_Y },
        { x: 3134, top: F2, bottom: FLOOR_Y },
        { x: 1670, top: F3, bottom: F2 },
        { x: 2450, top: F3, bottom: F2 },
        { x: 818, top: F4, bottom: F3 },
        { x: 1982, top: F4, bottom: F3 },
        { x: 3278, top: F4, bottom: F3 },
        { x: 170, top: F5, bottom: F4 },
        { x: 1514, top: F5, bottom: F4 },
        { x: 2570, top: F5, bottom: F4 }
      ],
      springs: [{ x: 2308, y: F3, power: 1020 }, { x: 1807, y: F3, power: 1020 }],
      movers: [{ x: 976, y: FLOOR_Y, w: 88, axis: 'h', dist: 44, spd: 1.08, phase: 2.75 }, { x: 2375, y: FLOOR_Y, w: 88, axis: 'h', dist: 45, spd: 1.07, phase: 2.43 }, { x: 507, y: F3, w: 88, axis: 'h', dist: 70, spd: 1.09, phase: 0.67 }, { x: 463, y: F4, w: 88, axis: 'h', dist: 48, spd: 1.18, phase: 1.12 }, { x: 2870, y: F4, w: 88, axis: 'h', dist: 50, spd: 1.3, phase: 0.22 }, { x: 518, y: F5, w: 88, axis: 'h', dist: 70, spd: 1.11, phase: 1.95 }],
      blades: [
        { type: 'saw', x: 785, y: FLOOR_Y, range: 56, spd: 1.93, phase: 0.75 },
        { type: 'saw', x: 149, y: F2, range: 51, spd: 1.93, phase: 1.95 },
        { type: 'saw', x: 3096, y: F3, range: 55, spd: 1.88, phase: 2.56 },
        { type: 'saw', x: 3542, y: F5, range: 52, spd: 2.05, phase: 1.45 },
        { type: 'saw', x: 3475, y: F4, range: 46, spd: 1.91, phase: 2.22 },
        { type: 'chopper', x: 1420, y: 286, len: 88, amp: 1.5, spd: 1.97, phase: 2.71 },
        { type: 'chopper', x: 140, y: 286, len: 88, amp: 1.5, spd: 1.69, phase: 0.38 },
        { type: 'chopper', x: 345, y: 286, len: 88, amp: 1.5, spd: 1.79, phase: 0.34 },
        { type: 'chopper', x: 3414, y: 542, len: 88, amp: 1.5, spd: 1.79, phase: 0.39 }
      ],
      spikes: [
        { x: 474, w: 164, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 944, w: 153, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 1586, w: 286, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 2342, w: 154, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 2814, w: 164, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 903, w: 56, y: F4 - 14, h: 14, type: 'pulse', phase: 1.55 },
        { x: 16, w: 56, y: F5 - 14, h: 14, type: 'pulse', phase: 1.29 },
        { x: 1786, w: 56, y: F2 - 14, h: 14, type: 'pulse', phase: 2.37 },
        { x: 2932, w: 56, y: F2 - 14, h: 14, type: 'pulse', phase: 0.75 },
        { x: 1588, w: 56, y: F4 - 14, h: 14, type: 'pulse', phase: 1.26 },
        { x: 2646, w: 56, y: F2 - 14, h: 14, type: 'pulse', phase: 0.61 }
      ],
      gates: [{ id: 'g1', x: 3484, y: F3 - 86, w: 24, h: 86 }],
      switches: [{ x: 3380, y: F3, gate: 'g1', hold: 6 }, { x: 3634, y: F3, gate: 'g1', hold: 6 }],
      darts: [{ x: 2120, y: FLOOR_Y, dir: -1, interval: 3, phase: 0.73, spd: 380, range: 170 }, { x: 2004, y: F5, dir: 1, interval: 2.8, phase: 0.65, spd: 380, range: 170 }, { x: 914, y: F5, dir: -1, interval: 2.5, phase: 0.33, spd: 380, range: 170 }],
      rocks: [{ x: 1257, y: F3 - 128 + FLOOR_H, floorY: F3, trig: 44, delay: 0.55, cd: 2.75 }, { x: 943, y: F3 - 128 + FLOOR_H, floorY: F3, trig: 44, delay: 0.55, cd: 2.52 }],
      fireballs: [{ x: 3330, y: F2, dir: 1, interval: 3.1, phase: 0.49, spd: 240, dist: 160 }],
      potions: [{ x: 1250, y: FLOOR_Y - 22 }, { x: 3242, y: F2 - 22 }, { x: 1888, y: F3 - 22 }, { x: 3634, y: F4 - 22 }, { x: 1412, y: F5 - 22 }],
      elixirs: [{ x: 1545, y: F3 - 22 }],
      gems: [{ x: 941, y: F2 - 22 }, { x: 985, y: F2 - 22 }, { x: 1029, y: F2 - 22 }, { x: 2385, y: F5 - 22 }, { x: 2429, y: F5 - 22 }, { x: 2473, y: F5 - 22 }],
      guards: [
        { x: 3043, y: F4, minX: 3010, maxX: 3098, hp: 4, dir: 1 },
        { x: 1247, y: F4, minX: 1212, maxX: 1300, hp: 4, dir: -1 },
        { x: 1394, y: FLOOR_Y, minX: 1355, maxX: 1443, hp: 4, dir: -1 },
        { x: 1261, y: F2, minX: 1235, maxX: 1323, hp: 4, dir: 1 },
        { x: 389, y: F5, minX: 337, maxX: 425, hp: 4, dir: 1 },
        { x: 2598, y: F3, minX: 2538, maxX: 2626, hp: 4, dir: 1 },
        { x: 71, y: F4, minX: 10, maxX: 98, hp: 4, dir: 1 }
      ],
      exit: { x: 3588, y: F3, w: 64, h: 92 },
      torches: [130, 422, 727, 1048, 1377, 1642, 1936, 2193, 2477, 2786, 3086, 3400]
    },

    /* ── 12. 모래 성채의 회랑 🕌 ───────────────────────────── */
    {
      name: '모래 성채의 회랑', icon: '🕌', theme: 2, w: 3740, time: 185,
      start: { x: 70, y: FLOOR_Y },
      grounds: [[0, 496], [827, 1220], [1405, 1708], [1877, 2308], [2488, 2864], [3017, 3740]],
      floors: [
        { y: F2, segs: [[0, 483], [670, 1189], [1392, 1692], [1944, 2302], [2461, 3740]] },
        { y: F3, segs: [[0, 1110], [1308, 1721], [1899, 2333], [2531, 3740]] },
        { y: F4, segs: [[0, 352], [618, 820], [970, 1368], [1629, 2015], [2203, 2550], [2752, 3740]] },
        { y: F5, segs: [[0, 439], [530, 925], [1014, 1409], [1584, 1903], [1997, 2453], [2623, 3740]] }
      ],
      plats: [
        { x: 1220, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a2' },
        { x: 1272, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a2' },
        { x: 1324, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a2' },
        { x: 1376, y: FLOOR_Y, w: 29, type: 'crumble', chain: 'a2' },
        { x: 2308, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a4' },
        { x: 2360, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a4' },
        { x: 2412, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a4' },
        { x: 2464, y: FLOOR_Y, w: 24, type: 'crumble', chain: 'a4' },
        { x: 2864, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a5' },
        { x: 2916, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a5' },
        { x: 2968, y: FLOOR_Y, w: 49, type: 'crumble', chain: 'a5' },
        { x: 1189, y: F2, w: 52, type: 'crumble', chain: 'b2' },
        { x: 1241, y: F2, w: 52, type: 'crumble', chain: 'b2' },
        { x: 1293, y: F2, w: 52, type: 'crumble', chain: 'b2' },
        { x: 1345, y: F2, w: 47, type: 'crumble', chain: 'b2' },
        { x: 1110, y: F3, w: 52, type: 'crumble', chain: 'c1' },
        { x: 1162, y: F3, w: 52, type: 'crumble', chain: 'c1' },
        { x: 1214, y: F3, w: 52, type: 'crumble', chain: 'c1' },
        { x: 1266, y: F3, w: 42, type: 'crumble', chain: 'c1' },
        { x: 2333, y: F3, w: 52, type: 'crumble', chain: 'c3' },
        { x: 2385, y: F3, w: 52, type: 'crumble', chain: 'c3' },
        { x: 2437, y: F3, w: 52, type: 'crumble', chain: 'c3' },
        { x: 2489, y: F3, w: 42, type: 'crumble', chain: 'c3' },
        { x: 820, y: F4, w: 52, type: 'crumble', chain: 'd2' },
        { x: 872, y: F4, w: 52, type: 'crumble', chain: 'd2' },
        { x: 924, y: F4, w: 46, type: 'crumble', chain: 'd2' },
        { x: 2015, y: F4, w: 52, type: 'crumble', chain: 'd4' },
        { x: 2067, y: F4, w: 52, type: 'crumble', chain: 'd4' },
        { x: 2119, y: F4, w: 52, type: 'crumble', chain: 'd4' },
        { x: 2171, y: F4, w: 32, type: 'crumble', chain: 'd4' },
        { x: 2550, y: F4, w: 52, type: 'crumble', chain: 'd5' },
        { x: 2602, y: F4, w: 52, type: 'crumble', chain: 'd5' },
        { x: 2654, y: F4, w: 52, type: 'crumble', chain: 'd5' },
        { x: 2706, y: F4, w: 46, type: 'crumble', chain: 'd5' }
      ],
      ladders: [
        { x: 170, top: F2, bottom: FLOOR_Y },
        { x: 1562, top: F2, bottom: FLOOR_Y },
        { x: 3182, top: F2, bottom: FLOOR_Y },
        { x: 1982, top: F3, bottom: F2 },
        { x: 3506, top: F4, bottom: F3 },
        { x: 170, top: F5, bottom: F4 },
        { x: 782, top: F5, bottom: F4 },
        { x: 3026, top: F5, bottom: F4 }
      ],
      springs: [{ x: 484, y: F3, power: 1020 }],
      movers: [{ x: 1748, y: FLOOR_Y, w: 88, axis: 'h', dist: 52, spd: 1.38, phase: 2.25 }, { x: 532, y: F2, w: 88, axis: 'h', dist: 62, spd: 1.27, phase: 2.68 }, { x: 2338, y: F2, w: 88, axis: 'h', dist: 48, spd: 1.25, phase: 1.39 }, { x: 1766, y: F3, w: 88, axis: 'h', dist: 57, spd: 1.13, phase: 1.9 }, { x: 1452, y: F5, w: 88, axis: 'h', dist: 56, spd: 1.21, phase: 0.93 }, { x: 2494, y: F5, w: 88, axis: 'h', dist: 53, spd: 1.43, phase: 1.21 }],
      blades: [
        { type: 'saw', x: 877, y: F3, range: 46, spd: 2, phase: 1.77 },
        { type: 'saw', x: 2215, y: F3, range: 45, spd: 1.95, phase: 0.72 },
        { type: 'saw', x: 2137, y: F5, range: 54, spd: 1.79, phase: 0.78 },
        { type: 'saw', x: 2155, y: FLOOR_Y, range: 54, spd: 2.03, phase: 0.39 },
        { type: 'saw', x: 2150, y: F2, range: 51, spd: 1.94, phase: 2.96 },
        { type: 'chopper', x: 342, y: 542, len: 88, amp: 1.5, spd: 1.8, phase: 1.58 },
        { type: 'chopper', x: 3370, y: 542, len: 88, amp: 1.5, spd: 1.75, phase: 1.45 },
        { type: 'chopper', x: 1078, y: 158, len: 88, amp: 1.5, spd: 1.75, phase: 0.43 },
        { type: 'chopper', x: 240, y: 286, len: 88, amp: 1.5, spd: 1.71, phase: 1.41 }
      ],
      spikes: [
        { x: 496, w: 331, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 1220, w: 185, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 1708, w: 169, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 2308, w: 180, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 2864, w: 153, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 3038, w: 56, y: FLOOR_Y - 14, h: 14, type: 'pulse', phase: 0.52 },
        { x: 620, w: 56, y: F5 - 14, h: 14, type: 'pulse', phase: 0.98 },
        { x: 273, w: 56, y: F2 - 14, h: 14, type: 'pulse', phase: 1.85 },
        { x: 1486, w: 56, y: F3 - 14, h: 14, type: 'pulse', phase: 1.88 },
        { x: 3281, w: 56, y: F4 - 14, h: 14, type: 'pulse', phase: 1.22 },
        { x: 1929, w: 56, y: FLOOR_Y - 14, h: 14, type: 'pulse', phase: 1.88 }
      ],
      gates: [{ id: 'g1', x: 2651, y: FLOOR_Y - 86, w: 24, h: 86 }, { id: 'g2', x: 901, y: F2 - 86, w: 24, h: 86 }, { id: 'g3', x: 3132, y: F4 - 86, w: 24, h: 86 }],
      switches: [{ x: 2540, y: FLOOR_Y, gate: 'g1', hold: 6 }, { x: 2824, y: FLOOR_Y, gate: 'g1', hold: 6 }, { x: 719, y: F2, gate: 'g2', hold: 6 }, { x: 1116, y: F2, gate: 'g2', hold: 6 }, { x: 2953, y: F4, gate: 'g3', hold: 6 }, { x: 3424, y: F4, gate: 'g3', hold: 6 }],
      darts: [{ x: 2710, y: F2, dir: 1, interval: 2.5, phase: 0.96, spd: 380, range: 170 }, { x: 3561, y: F2, dir: -1, interval: 2.3, phase: 0.99, spd: 380, range: 170 }, { x: 3015, y: F3, dir: 1, interval: 2.9, phase: 0.81, spd: 380, range: 170 }],
      rocks: [{ x: 2836, y: F4 - 128 + FLOOR_H, floorY: F4, trig: 44, delay: 0.55, cd: 2.66 }, { x: 1043, y: F3 - 128 + FLOOR_H, floorY: F3, trig: 44, delay: 0.55, cd: 2.56 }],
      fireballs: [{ x: 2924, y: F3, dir: -1, interval: 3.3, phase: 0.84, spd: 283, dist: 160 }],
      potions: [{ x: 1453, y: FLOOR_Y - 22 }, { x: 1664, y: F2 - 22 }, { x: 3353, y: F3 - 22 }, { x: 1863, y: F4 - 22 }, { x: 2413, y: F5 - 22 }],
      elixirs: [{ x: 3233, y: F4 - 22 }],
      gems: [{ x: 3619, y: F4 - 22 }, { x: 3663, y: F4 - 22 }, { x: 3707, y: F4 - 22 }, { x: 3607, y: FLOOR_Y - 22 }, { x: 3651, y: FLOOR_Y - 22 }, { x: 3695, y: FLOOR_Y - 22 }, { x: 2234, y: F4 - 22 }, { x: 2278, y: F4 - 22 }, { x: 2322, y: F4 - 22 }],
      guards: [
        { x: 1765, y: F5, minX: 1722, maxX: 1810, hp: 4, dir: 1 },
        { x: 62, y: F2, minX: 10, maxX: 98, hp: 4, dir: -1 },
        { x: 384, y: F5, minX: 323, maxX: 411, hp: 4, dir: -1 },
        { x: 703, y: F3, minX: 661, maxX: 749, hp: 4, dir: 1 },
        { x: 2330, y: F5, minX: 2292, maxX: 2380, hp: 4, dir: 1 },
        { x: 1673, y: F5, minX: 1611, maxX: 1699, hp: 4, dir: -1 },
        { x: 2705, y: F5, minX: 2667, maxX: 2755, hp: 4, dir: -1 }
      ],
      exit: { x: 3648, y: F5, w: 64, h: 92 },
      torches: [130, 438, 735, 1000, 1314, 1588, 1840, 2140, 2394, 2667, 2988, 3248, 3578]
    },

    /* ── 13. 달빛 지하 미궁 🌌 ───────────────────────────── */
    {
      name: '달빛 지하 미궁', icon: '🌌', theme: 3, w: 3800, time: 160,
      start: { x: 70, y: FLOOR_Y },
      grounds: [[0, 470], [649, 1112], [1286, 1700], [2039, 2471], [2798, 3800]],
      floors: [
        { y: F2, segs: [[0, 506], [817, 1314], [1513, 1977], [2253, 2553], [2723, 3800]] },
        { y: F3, segs: [[0, 468], [650, 1112], [1401, 1842], [2043, 2558], [2724, 3800]] },
        { y: F4, segs: [[0, 465], [648, 1120], [1424, 1737], [2036, 2442], [2593, 2950], [3103, 3800]] },
        { y: F5, segs: [[0, 473], [627, 951], [1042, 1483], [1765, 2078], [2161, 2537], [2692, 3800]] }
      ],
      plats: [
        { x: 1112, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a2' },
        { x: 1164, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a2' },
        { x: 1216, y: FLOOR_Y, w: 70, type: 'crumble', chain: 'a2' },
        { x: 1314, y: F2, w: 52, type: 'crumble', chain: 'b2' },
        { x: 1366, y: F2, w: 52, type: 'crumble', chain: 'b2' },
        { x: 1418, y: F2, w: 52, type: 'crumble', chain: 'b2' },
        { x: 1470, y: F2, w: 43, type: 'crumble', chain: 'b2' },
        { x: 468, y: F3, w: 52, type: 'crumble', chain: 'c1' },
        { x: 520, y: F3, w: 52, type: 'crumble', chain: 'c1' },
        { x: 572, y: F3, w: 52, type: 'crumble', chain: 'c1' },
        { x: 624, y: F3, w: 26, type: 'crumble', chain: 'c1' },
        { x: 1842, y: F3, w: 52, type: 'crumble', chain: 'c3' },
        { x: 1894, y: F3, w: 52, type: 'crumble', chain: 'c3' },
        { x: 1946, y: F3, w: 52, type: 'crumble', chain: 'c3' },
        { x: 1998, y: F3, w: 45, type: 'crumble', chain: 'c3' },
        { x: 2558, y: F3, w: 52, type: 'crumble', chain: 'c4' },
        { x: 2610, y: F3, w: 52, type: 'crumble', chain: 'c4' },
        { x: 2662, y: F3, w: 62, type: 'crumble', chain: 'c4' },
        { x: 2442, y: F4, w: 52, type: 'crumble', chain: 'd4' },
        { x: 2494, y: F4, w: 52, type: 'crumble', chain: 'd4' },
        { x: 2546, y: F4, w: 47, type: 'crumble', chain: 'd4' },
        { x: 2950, y: F4, w: 52, type: 'crumble', chain: 'd5' },
        { x: 3002, y: F4, w: 52, type: 'crumble', chain: 'd5' },
        { x: 3054, y: F4, w: 49, type: 'crumble', chain: 'd5' },
        { x: 2537, y: F5, w: 52, type: 'crumble', chain: 'e5' },
        { x: 2589, y: F5, w: 52, type: 'crumble', chain: 'e5' },
        { x: 2641, y: F5, w: 51, type: 'crumble', chain: 'e5' }
      ],
      ladders: [
        { x: 170, top: F2, bottom: FLOOR_Y },
        { x: 2414, top: F2, bottom: FLOOR_Y },
        { x: 3194, top: F2, bottom: FLOOR_Y },
        { x: 410, top: F3, bottom: F2 },
        { x: 974, top: F3, bottom: F2 },
        { x: 1670, top: F3, bottom: F2 },
        { x: 2882, top: F3, bottom: F2 },
        { x: 170, top: F4, bottom: F3 },
        { x: 1466, top: F4, bottom: F3 },
        { x: 2198, top: F4, bottom: F3 },
        { x: 1082, top: F5, bottom: F4 },
        { x: 3386, top: F5, bottom: F4 }
      ],
      springs: [],
      movers: [{ x: 516, y: FLOOR_Y, w: 88, axis: 'h', dist: 58, spd: 1.31, phase: 2.49 }, { x: 2594, y: F2, w: 88, axis: 'h', dist: 53, spd: 1.31, phase: 0.47 }, { x: 512, y: F4, w: 88, axis: 'h', dist: 60, spd: 1.12, phase: 0.76 }, { x: 506, y: F5, w: 88, axis: 'h', dist: 45, spd: 1.31, phase: 1.94 }],
      blades: [
        { type: 'saw', x: 3212, y: F4, range: 49, spd: 1.98, phase: 1.14 },
        { type: 'saw', x: 3488, y: F3, range: 48, spd: 1.81, phase: 2.17 },
        { type: 'saw', x: 1969, y: F5, range: 55, spd: 1.9, phase: 0.71 },
        { type: 'saw', x: 862, y: F4, range: 53, spd: 1.81, phase: 2.65 },
        { type: 'saw', x: 2179, y: FLOOR_Y, range: 46, spd: 1.97, phase: 0.3 },
        { type: 'saw', x: 805, y: F5, range: 56, spd: 2.03, phase: 2.85 },
        { type: 'chopper', x: 3696, y: 286, len: 88, amp: 1.5, spd: 1.69, phase: 0.79 },
        { type: 'chopper', x: 3603, y: 158, len: 88, amp: 1.5, spd: 1.66, phase: 0.68 },
        { type: 'chopper', x: 331, y: 158, len: 88, amp: 1.5, spd: 1.73, phase: 0.92 },
        { type: 'chopper', x: 3149, y: 286, len: 88, amp: 1.5, spd: 1.76, phase: 0.09 },
        { type: 'chopper', x: 3032, y: 542, len: 88, amp: 1.5, spd: 2, phase: 1.37 }
      ],
      spikes: [
        { x: 470, w: 179, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 1112, w: 174, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 1700, w: 339, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 2471, w: 327, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 684, w: 56, y: FLOOR_Y - 14, h: 14, type: 'pulse', phase: 2.7 },
        { x: 341, w: 56, y: FLOOR_Y - 14, h: 14, type: 'pulse', phase: 0.28 },
        { x: 3566, w: 56, y: F2 - 14, h: 14, type: 'pulse', phase: 1.3 },
        { x: 1604, w: 56, y: FLOOR_Y - 14, h: 14, type: 'pulse', phase: 1.33 },
        { x: 978, w: 56, y: FLOOR_Y - 14, h: 14, type: 'pulse', phase: 1.86 },
        { x: 2418, w: 56, y: F3 - 14, h: 14, type: 'pulse', phase: 0.94 },
        { x: 3460, w: 56, y: F2 - 14, h: 14, type: 'pulse', phase: 1.38 }
      ],
      gates: [{ id: 'g1', x: 811, y: F3 - 86, w: 24, h: 86 }, { id: 'g2', x: 1116, y: F2 - 86, w: 24, h: 86 }],
      switches: [{ x: 694, y: F3, gate: 'g1', hold: 6 }, { x: 1032, y: F3, gate: 'g1', hold: 6 }, { x: 896, y: F2, gate: 'g2', hold: 6 }, { x: 1278, y: F2, gate: 'g2', hold: 6 }],
      darts: [{ x: 1552, y: FLOOR_Y, dir: -1, interval: 3, phase: 0.65, spd: 380, range: 170 }, { x: 2944, y: F5, dir: -1, interval: 2.5, phase: 0.17, spd: 380, range: 170 }, { x: 3538, y: F5, dir: 1, interval: 2.4, phase: 0.59, spd: 380, range: 170 }, { x: 2293, y: F5, dir: 1, interval: 2.6, phase: 0.27, spd: 380, range: 170 }],
      rocks: [{ x: 3549, y: FLOOR_Y - 128 + FLOOR_H, floorY: FLOOR_Y, trig: 44, delay: 0.55, cd: 2.97 }, { x: 3723, y: FLOOR_Y - 128 + FLOOR_H, floorY: FLOOR_Y, trig: 44, delay: 0.55, cd: 2.48 }, { x: 3315, y: F3 - 128 + FLOOR_H, floorY: F3, trig: 44, delay: 0.55, cd: 2.66 }],
      fireballs: [{ x: 3220, y: F5, dir: -1, interval: 2.7, phase: 0.85, spd: 265, dist: 160 }, { x: 1208, y: F5, dir: 1, interval: 3.4, phase: 0.19, spd: 282, dist: 160 }],
      potions: [{ x: 841, y: FLOOR_Y - 22 }, { x: 2298, y: F2 - 22 }, { x: 71, y: F3 - 22 }, { x: 3774, y: F4 - 22 }, { x: 30, y: F5 - 22 }],
      elixirs: [{ x: 998, y: F4 - 22 }],
      gems: [{ x: 3309, y: FLOOR_Y - 22 }, { x: 3353, y: FLOOR_Y - 22 }, { x: 3397, y: FLOOR_Y - 22 }, { x: 3312, y: F2 - 22 }, { x: 3356, y: F2 - 22 }, { x: 3400, y: F2 - 22 }],
      guards: [
        { x: 2786, y: F4, minX: 2736, maxX: 2824, hp: 4, dir: 1 },
        { x: 236, y: F5, minX: 206, maxX: 294, hp: 4, dir: -1 },
        { x: 3060, y: F2, minX: 3007, maxX: 3095, hp: 4, dir: 1 },
        { x: 279, y: F2, minX: 250, maxX: 338, hp: 4, dir: -1 },
        { x: 49, y: F2, minX: 10, maxX: 98, hp: 4, dir: 1 },
        { x: 2391, y: F4, minX: 2340, maxX: 2428, hp: 4, dir: 1 },
        { x: 385, y: F5, minX: 354, maxX: 442, hp: 4, dir: 1 },
        { x: 2856, y: FLOOR_Y, minX: 2827, maxX: 2915, hp: 4, dir: 1 }
      ],
      exit: { x: 3708, y: F2, w: 64, h: 92 },
      torches: [130, 434, 759, 1038, 1328, 1658, 1947, 2252, 2515, 2821, 3142, 3438, 3723]
    },

    /* ── 14. 폭풍의 왕좌 ⛈️ ───────────────────────────── */
    {
      name: '폭풍의 왕좌', icon: '⛈️', theme: 5, w: 3860, time: 165,
      start: { x: 70, y: FLOOR_Y },
      grounds: [[0, 507], [707, 1109], [1288, 1642], [1811, 2184], [2351, 2745], [3028, 3860]],
      floors: [
        { y: F2, segs: [[0, 490], [662, 1122], [1304, 1728], [2006, 2492], [2642, 2989], [3145, 3860]] },
        { y: F3, segs: [[0, 926], [1094, 1543], [1730, 2104], [2293, 2721], [3075, 3860]] },
        { y: F4, segs: [[0, 391], [677, 996], [1360, 1670], [1863, 2366], [2520, 2961], [3146, 3860]] },
        { y: F5, segs: [[0, 489], [579, 964], [1136, 1472], [1781, 2100], [2264, 2776], [2873, 3860]] }
      ],
      plats: [
        { x: 507, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a1' },
        { x: 559, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a1' },
        { x: 611, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a1' },
        { x: 663, y: FLOOR_Y, w: 44, type: 'crumble', chain: 'a1' },
        { x: 1109, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a2' },
        { x: 1161, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a2' },
        { x: 1213, y: FLOOR_Y, w: 75, type: 'crumble', chain: 'a2' },
        { x: 1642, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a3' },
        { x: 1694, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a3' },
        { x: 1746, y: FLOOR_Y, w: 65, type: 'crumble', chain: 'a3' },
        { x: 1122, y: F2, w: 52, type: 'crumble', chain: 'b2' },
        { x: 1174, y: F2, w: 52, type: 'crumble', chain: 'b2' },
        { x: 1226, y: F2, w: 52, type: 'crumble', chain: 'b2' },
        { x: 1278, y: F2, w: 26, type: 'crumble', chain: 'b2' },
        { x: 2492, y: F2, w: 52, type: 'crumble', chain: 'b4' },
        { x: 2544, y: F2, w: 52, type: 'crumble', chain: 'b4' },
        { x: 2596, y: F2, w: 46, type: 'crumble', chain: 'b4' },
        { x: 1670, y: F4, w: 52, type: 'crumble', chain: 'd3' },
        { x: 1722, y: F4, w: 52, type: 'crumble', chain: 'd3' },
        { x: 1774, y: F4, w: 52, type: 'crumble', chain: 'd3' },
        { x: 1826, y: F4, w: 37, type: 'crumble', chain: 'd3' },
        { x: 2100, y: F5, w: 52, type: 'crumble', chain: 'e4' },
        { x: 2152, y: F5, w: 52, type: 'crumble', chain: 'e4' },
        { x: 2204, y: F5, w: 60, type: 'crumble', chain: 'e4' }
      ],
      ladders: [
        { x: 170, top: F2, bottom: FLOOR_Y },
        { x: 3302, top: F2, bottom: FLOOR_Y },
        { x: 698, top: F3, bottom: F2 },
        { x: 2678, top: F3, bottom: F2 },
        { x: 3662, top: F3, bottom: F2 },
        { x: 170, top: F4, bottom: F3 },
        { x: 3302, top: F4, bottom: F3 },
        { x: 842, top: F5, bottom: F4 },
        { x: 1394, top: F5, bottom: F4 },
        { x: 3662, top: F5, bottom: F4 }
      ],
      springs: [{ x: 534, y: F3, power: 1020 }],
      movers: [{ x: 2224, y: FLOOR_Y, w: 88, axis: 'h', dist: 52, spd: 1.45, phase: 2.27 }, { x: 532, y: F2, w: 88, axis: 'h', dist: 54, spd: 1.09, phase: 0.12 }, { x: 3023, y: F2, w: 88, axis: 'h', dist: 46, spd: 1.41, phase: 1.05 }, { x: 966, y: F3, w: 88, axis: 'h', dist: 52, spd: 1.12, phase: 2.22 }, { x: 1592, y: F3, w: 88, axis: 'h', dist: 62, spd: 1.2, phase: 2.75 }, { x: 2154, y: F3, w: 88, axis: 'h', dist: 62, spd: 1.23, phase: 2.56 }, { x: 2399, y: F4, w: 88, axis: 'h', dist: 45, spd: 1.12, phase: 1.96 }, { x: 3010, y: F4, w: 88, axis: 'h', dist: 60, spd: 1.35, phase: 2.44 }, { x: 1006, y: F5, w: 88, axis: 'h', dist: 54, spd: 1.15, phase: 0.78 }],
      blades: [
        { type: 'saw', x: 1404, y: FLOOR_Y, range: 47, spd: 1.67, phase: 1.04 },
        { type: 'saw', x: 372, y: F2, range: 46, spd: 1.66, phase: 1.23 },
        { type: 'saw', x: 3497, y: F4, range: 54, spd: 1.77, phase: 2.85 },
        { type: 'saw', x: 2677, y: F4, range: 44, spd: 1.82, phase: 1.38 },
        { type: 'saw', x: 2003, y: F4, range: 49, spd: 2.01, phase: 1.44 },
        { type: 'saw', x: 1566, y: F2, range: 52, spd: 1.92, phase: 0.16 },
        { type: 'chopper', x: 373, y: 542, len: 88, amp: 1.5, spd: 1.87, phase: 2.73 },
        { type: 'chopper', x: 3723, y: 542, len: 88, amp: 1.5, spd: 1.89, phase: 1.89 },
        { type: 'chopper', x: 845, y: 542, len: 88, amp: 1.5, spd: 1.81, phase: 0.81 },
        { type: 'chopper', x: 3477, y: 286, len: 88, amp: 1.5, spd: 1.87, phase: 0.74 },
        { type: 'chopper', x: 3518, y: 542, len: 88, amp: 1.5, spd: 1.88, phase: 0.06 }
      ],
      spikes: [
        { x: 507, w: 200, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 1109, w: 179, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 1642, w: 169, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 2184, w: 167, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 2745, w: 283, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 2244, w: 56, y: F4 - 14, h: 14, type: 'pulse', phase: 1.63 },
        { x: 117, w: 56, y: F5 - 14, h: 14, type: 'pulse', phase: 2.17 },
        { x: 696, w: 56, y: F4 - 14, h: 14, type: 'pulse', phase: 1.51 },
        { x: 1940, w: 56, y: F5 - 14, h: 14, type: 'pulse', phase: 0.09 },
        { x: 833, w: 56, y: F2 - 14, h: 14, type: 'pulse', phase: 1.73 },
        { x: 14, w: 56, y: F5 - 14, h: 14, type: 'pulse', phase: 0.59 },
        { x: 2839, w: 56, y: F4 - 14, h: 14, type: 'pulse', phase: 0.2 }
      ],
      gates: [{ id: 'g1', x: 1280, y: F3 - 86, w: 24, h: 86 }, { id: 'g2', x: 3541, y: F2 - 86, w: 24, h: 86 }],
      switches: [{ x: 1141, y: F3, gate: 'g1', hold: 6 }, { x: 1501, y: F3, gate: 'g1', hold: 6 }, { x: 3351, y: F2, gate: 'g2', hold: 6 }, { x: 3800, y: F2, gate: 'g2', hold: 6 }],
      darts: [{ x: 264, y: F3, dir: 1, interval: 2.5, phase: 0.79, spd: 380, range: 170 }, { x: 3320, y: F5, dir: 1, interval: 2.8, phase: 0.57, spd: 380, range: 170 }, { x: 2950, y: F5, dir: 1, interval: 2.4, phase: 0.93, spd: 380, range: 170 }, { x: 258, y: F5, dir: 1, interval: 2.4, phase: 0.68, spd: 380, range: 170 }],
      rocks: [{ x: 1384, y: F2 - 128 + FLOOR_H, floorY: F2, trig: 44, delay: 0.55, cd: 2.44 }, { x: 3785, y: F3 - 128 + FLOOR_H, floorY: F3, trig: 44, delay: 0.55, cd: 2.65 }, { x: 844, y: F3 - 128 + FLOOR_H, floorY: F3, trig: 44, delay: 0.55, cd: 2.7 }],
      fireballs: [],
      potions: [{ x: 3088, y: FLOOR_Y - 22 }, { x: 2434, y: F2 - 22 }, { x: 1858, y: F3 - 22 }, { x: 3199, y: F4 - 22 }, { x: 2436, y: F5 - 22 }],
      elixirs: [{ x: 3246, y: F5 - 22 }],
      gems: [{ x: 2218, y: F2 - 22 }, { x: 2262, y: F2 - 22 }, { x: 2306, y: F2 - 22 }, { x: 1968, y: F3 - 22 }, { x: 2012, y: F3 - 22 }, { x: 2056, y: F3 - 22 }, { x: 2573, y: FLOOR_Y - 22 }, { x: 2617, y: FLOOR_Y - 22 }, { x: 2661, y: FLOOR_Y - 22 }],
      guards: [
        { x: 965, y: F2, minX: 935, maxX: 1023, hp: 4, dir: 1 },
        { x: 266, y: F4, minX: 242, maxX: 330, hp: 4, dir: 1 },
        { x: 3795, y: F5, minX: 3751, maxX: 3839, hp: 4, dir: 1 },
        { x: 2862, y: F2, minX: 2836, maxX: 2924, hp: 4, dir: -1 },
        { x: 1029, y: FLOOR_Y, minX: 971, maxX: 1059, hp: 4, dir: -1 },
        { x: 2533, y: F5, minX: 2503, maxX: 2591, hp: 4, dir: -1 },
        { x: 74, y: F4, minX: 12, maxX: 100, hp: 4, dir: 1 },
        { x: 1540, y: F4, minX: 1514, maxX: 1602, hp: 4, dir: 1 }
      ],
      exit: { x: 3768, y: F4, w: 64, h: 92 },
      torches: [130, 413, 677, 937, 1193, 1469, 1740, 2058, 2346, 2666, 2951, 3267, 3566]
    },

    /* ── 15. 대재상의 궁전 👑 ───────────────────────────── */
    {
      name: '대재상의 궁전', icon: '👑', theme: 4, w: 3920, time: 220,
      start: { x: 70, y: FLOOR_Y },
      grounds: [[0, 497], [680, 1152], [1243, 1702], [2020, 2370], [2452, 2848], [3037, 3920]],
      floors: [
        { y: F2, segs: [[0, 444], [646, 1082], [1353, 1693], [1895, 2304], [2612, 3920]] },
        { y: F3, segs: [[0, 440], [632, 1101], [1275, 1658], [1830, 2270], [2441, 2945], [3206, 3920]] },
        { y: F4, segs: [[0, 495], [671, 1178], [1380, 1898], [2254, 2661], [2823, 3920]] },
        { y: F5, segs: [[0, 438], [521, 838], [1165, 1587], [1770, 2251], [2336, 2775], [2949, 3920]] }
      ],
      plats: [
        { x: 497, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a1' },
        { x: 549, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a1' },
        { x: 601, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a1' },
        { x: 653, y: FLOOR_Y, w: 27, type: 'crumble', chain: 'a1' },
        { x: 2848, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a5' },
        { x: 2900, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a5' },
        { x: 2952, y: FLOOR_Y, w: 52, type: 'crumble', chain: 'a5' },
        { x: 3004, y: FLOOR_Y, w: 33, type: 'crumble', chain: 'a5' },
        { x: 444, y: F2, w: 52, type: 'crumble', chain: 'b1' },
        { x: 496, y: F2, w: 52, type: 'crumble', chain: 'b1' },
        { x: 548, y: F2, w: 52, type: 'crumble', chain: 'b1' },
        { x: 600, y: F2, w: 46, type: 'crumble', chain: 'b1' },
        { x: 1693, y: F2, w: 52, type: 'crumble', chain: 'b3' },
        { x: 1745, y: F2, w: 52, type: 'crumble', chain: 'b3' },
        { x: 1797, y: F2, w: 52, type: 'crumble', chain: 'b3' },
        { x: 1849, y: F2, w: 46, type: 'crumble', chain: 'b3' },
        { x: 1101, y: F3, w: 52, type: 'crumble', chain: 'c2' },
        { x: 1153, y: F3, w: 52, type: 'crumble', chain: 'c2' },
        { x: 1205, y: F3, w: 70, type: 'crumble', chain: 'c2' },
        { x: 2270, y: F3, w: 52, type: 'crumble', chain: 'c4' },
        { x: 2322, y: F3, w: 52, type: 'crumble', chain: 'c4' },
        { x: 2374, y: F3, w: 67, type: 'crumble', chain: 'c4' },
        { x: 1178, y: F4, w: 52, type: 'crumble', chain: 'd2' },
        { x: 1230, y: F4, w: 52, type: 'crumble', chain: 'd2' },
        { x: 1282, y: F4, w: 52, type: 'crumble', chain: 'd2' },
        { x: 1334, y: F4, w: 46, type: 'crumble', chain: 'd2' },
        { x: 2661, y: F4, w: 52, type: 'crumble', chain: 'd4' },
        { x: 2713, y: F4, w: 52, type: 'crumble', chain: 'd4' },
        { x: 2765, y: F4, w: 58, type: 'crumble', chain: 'd4' },
        { x: 1587, y: F5, w: 52, type: 'crumble', chain: 'e3' },
        { x: 1639, y: F5, w: 52, type: 'crumble', chain: 'e3' },
        { x: 1691, y: F5, w: 52, type: 'crumble', chain: 'e3' },
        { x: 1743, y: F5, w: 27, type: 'crumble', chain: 'e3' },
        { x: 2775, y: F5, w: 52, type: 'crumble', chain: 'e5' },
        { x: 2827, y: F5, w: 52, type: 'crumble', chain: 'e5' },
        { x: 2879, y: F5, w: 70, type: 'crumble', chain: 'e5' }
      ],
      ladders: [
        { x: 290, top: F2, bottom: FLOOR_Y },
        { x: 1634, top: F2, bottom: FLOOR_Y },
        { x: 2054, top: F2, bottom: FLOOR_Y },
        { x: 2774, top: F2, bottom: FLOOR_Y },
        { x: 3242, top: F3, bottom: F2 },
        { x: 710, top: F4, bottom: F3 },
        { x: 2486, top: F4, bottom: F3 },
        { x: 3722, top: F4, bottom: F3 },
        { x: 290, top: F5, bottom: F4 },
        { x: 1538, top: F5, bottom: F4 }
      ],
      springs: [],
      movers: [{ x: 492, y: F3, w: 88, axis: 'h', dist: 64, spd: 1.22, phase: 0.54 }, { x: 1700, y: F3, w: 88, axis: 'h', dist: 54, spd: 1.09, phase: 2.07 }, { x: 539, y: F4, w: 88, axis: 'h', dist: 56, spd: 1.37, phase: 1.18 }],
      blades: [
        { type: 'saw', x: 1926, y: F5, range: 47, spd: 1.72, phase: 1.36 },
        { type: 'saw', x: 3523, y: F2, range: 53, spd: 1.94, phase: 0.7 },
        { type: 'saw', x: 3148, y: F4, range: 45, spd: 1.98, phase: 2.39 },
        { type: 'saw', x: 2145, y: F5, range: 56, spd: 1.74, phase: 2.23 },
        { type: 'saw', x: 3774, y: F2, range: 50, spd: 2.03, phase: 1.33 },
        { type: 'saw', x: 1990, y: F3, range: 44, spd: 1.86, phase: 2.69 },
        { type: 'chopper', x: 127, y: 158, len: 88, amp: 1.5, spd: 1.97, phase: 0.05 },
        { type: 'chopper', x: 313, y: 286, len: 88, amp: 1.5, spd: 1.86, phase: 2.8 },
        { type: 'chopper', x: 912, y: 542, len: 88, amp: 1.5, spd: 1.61, phase: 0.86 },
        { type: 'chopper', x: 3424, y: 158, len: 88, amp: 1.5, spd: 1.85, phase: 2.55 },
        { type: 'chopper', x: 1455, y: 414, len: 88, amp: 1.5, spd: 1.66, phase: 0.98 }
      ],
      spikes: [
        { x: 497, w: 183, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 1152, w: 91, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 1702, w: 318, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 2370, w: 82, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 2848, w: 189, y: GROUND_SPIKE_Y, h: GROUND_SPIKE_H },
        { x: 2818, w: 56, y: F3 - 14, h: 14, type: 'pulse', phase: 1.69 },
        { x: 1048, w: 56, y: FLOOR_Y - 14, h: 14, type: 'pulse', phase: 2.74 },
        { x: 372, w: 56, y: F4 - 14, h: 14, type: 'pulse', phase: 2.62 },
        { x: 3558, w: 56, y: F4 - 14, h: 14, type: 'pulse', phase: 0.59 },
        { x: 3316, w: 56, y: F3 - 14, h: 14, type: 'pulse', phase: 1.09 },
        { x: 962, w: 56, y: F2 - 14, h: 14, type: 'pulse', phase: 2.55 },
        { x: 2163, w: 56, y: F2 - 14, h: 14, type: 'pulse', phase: 1.71 }
      ],
      gates: [{ id: 'g1', x: 954, y: F4 - 86, w: 24, h: 86 }, { id: 'g2', x: 3614, y: F3 - 86, w: 24, h: 86 }, { id: 'g3', x: 3148, y: F2 - 86, w: 24, h: 86 }],
      switches: [{ x: 821, y: F4, gate: 'g1', hold: 6 }, { x: 1122, y: F4, gate: 'g1', hold: 6 }, { x: 3483, y: F3, gate: 'g2', hold: 6 }, { x: 3859, y: F3, gate: 'g2', hold: 6 }, { x: 2850, y: F2, gate: 'g3', hold: 6 }, { x: 3372, y: F2, gate: 'g3', hold: 6 }],
      darts: [{ x: 1418, y: F5, dir: -1, interval: 2.6, phase: 0.74, spd: 380, range: 170 }, { x: 1561, y: F3, dir: -1, interval: 2.9, phase: 0.62, spd: 380, range: 170 }, { x: 2387, y: F5, dir: 1, interval: 2.5, phase: 0.93, spd: 380, range: 170 }, { x: 3605, y: F5, dir: -1, interval: 3, phase: 0.42, spd: 380, range: 170 }],
      rocks: [{ x: 757, y: F2 - 128 + FLOOR_H, floorY: F2, trig: 44, delay: 0.55, cd: 2.8 }, { x: 3846, y: F4 - 128 + FLOOR_H, floorY: F4, trig: 44, delay: 0.55, cd: 2.69 }, { x: 74, y: F3 - 128 + FLOOR_H, floorY: F3, trig: 44, delay: 0.55, cd: 2.61 }],
      fireballs: [{ x: 855, y: F3, dir: 1, interval: 3, phase: 0.37, spd: 252, dist: 160 }, { x: 3258, y: F5, dir: -1, interval: 3.3, phase: 0.77, spd: 259, dist: 160 }],
      potions: [{ x: 2687, y: FLOOR_Y - 22 }, { x: 1924, y: F2 - 22 }, { x: 1860, y: F3 - 22 }, { x: 2860, y: F4 - 22 }, { x: 3751, y: F5 - 22 }],
      elixirs: [{ x: 159, y: F3 - 22 }],
      gems: [{ x: 2920, y: F4 - 22 }, { x: 2964, y: F4 - 22 }, { x: 3008, y: F4 - 22 }],
      guards: [
        { x: 2603, y: F3, minX: 2565, maxX: 2653, hp: 4, dir: 1 },
        { x: 2594, y: F4, minX: 2562, maxX: 2650, hp: 4, dir: -1 },
        { x: 740, y: FLOOR_Y, minX: 690, maxX: 778, hp: 4, dir: -1 },
        { x: 574, y: F5, minX: 537, maxX: 625, hp: 4, dir: -1 },
        { x: 869, y: F2, minX: 834, maxX: 922, hp: 4, dir: -1 },
        { x: 2276, y: FLOOR_Y, minX: 2241, maxX: 2329, hp: 4, dir: -1 },
        { x: 1438, y: FLOOR_Y, minX: 1382, maxX: 1470, hp: 4, dir: -1 },
        { x: 183, y: F2, minX: 125, maxX: 213, hp: 4, dir: 1 }
      ],
      boss: { type: 'vizier', name: '대재상', title: '궁전의 지배자', x: 3806, y: FLOOR_Y, minX: 3107, maxX: 3876, hp: 22, cd: 1.4, phases: 3 },
      exit: { x: 3828, y: F5, w: 64, h: 92, locked: true },
      torches: [130, 423, 706, 985, 1303, 1597, 1886, 2170, 2458, 2765, 3084, 3383, 3670]
    }
  ];

  /* ── 헬퍼 ─────────────────────────────────────────── */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function circle(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, TAU); }
  function ellipse(g, x, y, rx, ry, rot) { g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, TAU); }
  function rr(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
  function roundRectPath(g, x, y, w, h, r) { rr(g, x, y, w, h, r); }
  function easeOut(t) { return 1 - (1 - t) * (1 - t); }
  function overlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  /* ── 전용 스타일 ──────────────────────────────────── */
  function injectStyle() {
    if (document.getElementById('dp-style')) return;
    var st = document.createElement('style');
    st.id = 'dp-style';
    st.textContent = [
      '.theme-desertprince{background:radial-gradient(circle at 50% 38%,#ffe2a8 0%,#ff9e6b 46%,#6b3f86 100%)}',
      '.dp-root{width:100%;display:flex;flex-direction:column;align-items:center;gap:10px}',
      '.dp-stage-wrap{position:relative;width:100%;max-width:960px;aspect-ratio:960/720;border-radius:16px;overflow:hidden;border:4px solid #3a2014;background:#2a1620;box-shadow:0 0 0 2px rgba(255,210,150,.5),0 14px 30px rgba(20,8,30,.5);touch-action:none}',
      '.dp-canvas{display:block;width:100%;height:100%;touch-action:none}',
      '.dp-stage-wrap .result-overlay{border-radius:12px;background:rgba(32,16,42,.9);box-shadow:inset 0 0 0 2px rgba(255,200,130,.5);padding:14px 12px}',
      '.dp-stage-wrap .result-overlay h3{font-family:' + FONT + ';font-size:clamp(21px,3.4vw,30px);line-height:1.12;margin-bottom:5px;text-shadow:0 0 18px rgba(255,180,90,.8),0 3px 0 rgba(40,14,6,.65)}',
      '.dp-stage-wrap .result-overlay p{font-size:12.5px;margin-bottom:9px;line-height:1.5;color:#ffe6c8}',
      '.dp-stage-wrap .result-overlay .big{font-size:clamp(27px,4.8vw,36px);margin-bottom:6px;font-family:' + MONO + '}',
      '.dp-stage-wrap .result-overlay .btn{min-height:46px;font-size:14.5px;font-weight:900;border-radius:12px;padding:8px 18px}',
      '.dp-stage-wrap .ac-banner{left:50%;right:auto;top:26%;transform:translateX(-50%);width:max-content;max-width:92%;padding:7px 18px;border-radius:999px;background:rgba(42,18,30,.86);border:2px solid rgba(255,214,140,.6);box-shadow:0 4px 0 rgba(24,8,10,.5);color:#fff4d8;text-shadow:none;font-family:' + FONT + ';font-size:clamp(16px,3.1vw,23px);line-height:1.3;letter-spacing:.01em;white-space:pre-line}',
      '.dp-stage-wrap .ac-banner.show{opacity:1}',
      '.dp-stage-wrap .ac-banner.boss{color:#ffd2de;border-color:#ff7d9c}',
      '.dp-stage-wrap .ac-banner.clear{color:#b8ffd8;border-color:#5ef0a0}',
      '.dp-ovkeys{list-style:none;margin:2px 0 10px;padding:0;display:flex;flex-direction:column;gap:4px;font-size:11px;font-weight:800;color:#ffe9cf;line-height:1.5;text-align:left;word-break:keep-all}',
      '.dp-ovkeys b{display:inline-block;font-family:' + MONO + ';font-size:9.5px;font-weight:900;background:#fff4dc;border:1.5px solid #e0a25c;border-bottom-width:2px;color:#3a1c10;border-radius:5px;padding:0 4px;margin:0 1px}',
      '.dp-ovkeys[hidden]{display:none!important}',
      '.dp-controls{width:100%;max-width:960px;display:grid;grid-template-columns:1fr 1fr 1fr;gap:7px}',
      '.dp-movepad{grid-column:1 / span 3;display:grid;grid-template-columns:1fr 1fr 0.78fr;gap:7px}',
      '.dp-btn{min-height:52px;padding:6px 6px;border-radius:14px;font-family:' + FONT + ';font-weight:900;font-size:15px;line-height:1.15;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;white-space:nowrap}',
      '.dp-arrow{font-size:22px}',
      '.dp-jump{background:linear-gradient(180deg,#ffe88f 0%,#ffc83d 50%,#ff9f1c 100%);border-color:#fff0c0;color:#2a1502;box-shadow:0 4px 0 #8a4a00}',
      '.dp-atk{background:linear-gradient(180deg,#ffd0c4 0%,#ff8a72 52%,#d94a3a 100%);border-color:#5a1c14;color:#fff;box-shadow:0 4px 0 #5a1c14}',
      '.dp-blk{background:linear-gradient(180deg,#d6ecff 0%,#86bdf2 52%,#3a7fcc 100%);border-color:#173a66;color:#08203a;box-shadow:0 4px 0 #173a66}',
      '.dp-btn.down{transform:translateY(2px);filter:brightness(1.08)}',
      '.dp-hint{margin:0;font-size:12px;color:#ffeedd;text-align:center;line-height:1.65;max-width:960px;word-break:keep-all}',
      '.dp-hint kbd{display:inline-block;font-family:' + MONO + ';font-size:10.5px;font-weight:900;background:#fff4dc;border:1.5px solid #e0a25c;border-bottom-width:2px;color:#3a1c10;border-radius:5px;padding:0 4px}',
      '.dp-hearts{color:#e8365d !important;letter-spacing:.04em}',
      /* ── PC 와이드: 게임판 왼쪽 + 슬림 조작 패널(248px 이하) 오른쪽 ── */
      '@media (min-width:860px){',
      '  body.in-game .dp-root{display:grid!important;grid-template-columns:minmax(0,1fr) var(--aside-w,248px)!important;grid-template-rows:auto auto auto;gap:8px 10px!important;align-items:start;width:100%;max-width:none;margin:0}',
      '  body.in-game .dp-stage-wrap{grid-column:1;grid-row:1 / span 3;margin:0 auto;max-width:min(100%,calc((100dvh - 190px) * 1.3333));width:100%}',
      '  body.in-game .dp-stage-wrap .result-overlay{padding:12px 10px}',
      '  body.in-game .dp-stage-wrap .result-overlay h3{font-size:23px}',
      '  body.in-game .dp-stage-wrap .result-overlay p{font-size:11.5px;margin-bottom:7px}',
      '  body.in-game .dp-ovkeys{font-size:10px;gap:3px;margin-bottom:8px}',
      '  body.in-game .dp-controls{grid-column:2;grid-row:1;max-width:none;width:100%;padding:8px 9px;background:rgba(30,14,40,.6);border:2px solid rgba(255,200,130,.34);border-radius:14px;gap:6px;box-shadow:inset 0 1px 0 rgba(255,220,180,.16)}',
      '  body.in-game .dp-btn{min-height:44px;font-size:13px;border-radius:12px}',
      '  body.in-game .dp-arrow{min-height:46px;font-size:20px}',
      '  body.in-game .dp-jump{min-height:48px}',
      '  body.in-game .dp-hint{grid-column:2;grid-row:2;max-width:none;width:100%;text-align:left;font-size:11.5px;line-height:1.6;color:#ffeedd;background:rgba(255,255,255,.06);border:1px dashed rgba(255,200,130,.42);border-radius:12px;padding:7px 9px}',
      '  body.in-game .dp-root > #game-guide.one-line{grid-column:2;grid-row:3;max-width:none;width:100%;margin:0;padding:7px 9px;justify-content:flex-start;text-align:left;font-size:10.5px;line-height:1.5}',
      '  body.in-game #game-view:has(.dp-root){--game-w:calc((100dvh - 190px) * 1.3333 + var(--aside-w,248px) + 10px)!important}',
      '}',
      /* ── 모바일 ── */
      '@media (max-width:859px){',
      '  body.in-game .dp-stage-wrap{max-width:min(100%,calc((100dvh - 330px) * 1.3333))}',
      '}',
      /* ── 큰 화면(전체화면·줌) ── */
      'body.game-zoomed .dp-stage-wrap,#game-view:fullscreen .dp-stage-wrap{max-width:min(100%,calc((100dvh - 118px) * 1.3333))!important}',
      'body.game-zoomed .dp-hint,body.game-zoomed .dp-root > #game-guide.one-line,#game-view:fullscreen .dp-hint,#game-view:fullscreen .dp-root > #game-guide.one-line{display:none!important}',
      '@media (min-width:860px){',
      '  body.game-zoomed .dp-root,#game-view:fullscreen .dp-root{grid-template-columns:minmax(0,1fr) 190px!important;grid-template-rows:auto!important}',
      '  body.game-zoomed .dp-stage-wrap,#game-view:fullscreen .dp-stage-wrap{grid-row:1!important}',
      '  body.game-zoomed .dp-controls,#game-view:fullscreen .dp-controls{grid-row:1!important}',
      '}',
      '@media (max-width:859px){',
      '  body.game-zoomed .dp-stage-wrap,#game-view:fullscreen .dp-stage-wrap{max-width:min(100%,calc((100dvh - 300px) * 1.3333))!important}',
      '}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ── 등록 ─────────────────────────────────────────── */
  Arcade.register({
    id: 'desertprince',
    title: '동구 사막의 왕자',
    emoji: '🗡️',
    theme: 'desertprince',
    tags: ['액션', '플랫포머', '클래식'],
    desc: '터번과 망토의 사막 왕자가 5층 수직 미로 성채(1~5층)를 탈출! 사다리·난간 매달리기로 위아래를 오르내리며 2·3·4·5층에 있는 탈출구를 찾아가세요. 스프링 도약·움직이는 석판 리프트·연쇄 무너짐 다리·왕복 초퍼와 톱날·발판 스위치 철창 문·타이밍 화살 발사기·천장 낙석·주기적 화염구를 뚫고, 15개 스테이지와 보스 3종(5·10·15)을 격파하면 잠긴 철문 탈출구가 열립니다.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    controls: '←→/AD 달리기 · Space·↑ 도약 점프(난간에선 오르기) · ↑↓ 사다리 오르내리기 · Z 곡도 찌르기 · X 막기 · ↓ 난간 놓기 · Esc 일시정지',
    mount: function (root) {
      injectStyle();
      return mountGame(root);
    }
  });

  /* ══════════════════════════════════════════════════ */
  function mountGame(root) {
    root.innerHTML =
      '<div class="game-shell">' +
        '<div class="game-head">' +
          '<div>' +
            '<h1>🗡️ 동구 사막의 왕자</h1>' +
            '<p class="sub">제한 시간 안에 던전 성채를 탈출하라!</p>' +
          '</div>' +
          '<div class="hud">' +
            '<div class="pill hot"><span class="lbl">점수</span><span class="val" id="dp-score">0</span></div>' +
            '<div class="pill"><span class="lbl">최고</span><span class="val" id="dp-best">-</span></div>' +
            '<div class="pill"><span class="lbl">스테이지</span><span class="val" id="dp-stage">1/15</span></div>' +
            '<div class="pill"><span class="lbl">체력</span><span class="val dp-hearts" id="dp-lives">♥♥♥♥</span></div>' +
            '<div class="pill" id="dp-timepill"><span class="lbl">남은 시간</span><span class="val" id="dp-time">1:50</span></div>' +
          '</div>' +
        '</div>' +
        '<div class="dp-root">' +
          '<div class="dp-stage-wrap" id="dp-stagew">' +
            '<canvas class="dp-canvas" id="dp-canvas" role="img" aria-label="동구 사막의 왕자 게임 화면"></canvas>' +
            '<div class="ac-banner" id="dp-banner" aria-live="polite"></div>' +
            '<div class="result-overlay show" id="dp-overlay" role="dialog" aria-label="동구 사막의 왕자 시작">' +
              '<h3 id="dp-ovtitle">🗡️ 동구 사막의 왕자</h3>' +
              '<p id="dp-ovsub">제한 시간 안에 5층 미로 성채를 탈출하세요!<br>탈출구는 2~5층에 있고, 보스 스테이지는 보스를 이겨야 철문이 열려요.<br>사다리는 ↑↓, 난간은 점프(↑)로 올라가고, X로 막고 Z로 찌릅니다.</p>' +
              '<div class="new-record" id="dp-newrec" hidden>🏆 새 기록!</div>' +
              '<div class="big" id="dp-ovscore" hidden>0</div>' +
              '<ul class="dp-ovkeys" id="dp-ovkeys">' +
                '<li><b>← →</b> / <b>A D</b> 달리기 · <b>Space</b>·<b>↑</b> 도약 점프</li>' +
                '<li><b>↑ ↓</b> 사다리 오르기·내려가기 · <b>↓</b> 난간 놓기</li>' +
                '<li><b>Z</b> 곡도 찌르기 · <b>X</b>(누르고 있기) 막기</li>' +
                '<li>난간에 매달리면 <b>Space</b>·<b>↑</b> 로 올라가요! 스프링은 2층 위로!</li>' +
              '</ul>' +
              '<p class="ov-resume-sum" id="dp-resumesum" hidden></p>' +
              '<div class="ov-actions" id="dp-ovactions"><button class="btn primary" type="button" id="dp-resumebtn" hidden>💾 이어하기</button><button class="btn primary" type="button" id="dp-startbtn">▶ 시작하기</button></div>' +
            '</div>' +
          '</div>' +
          '<div class="dp-controls">' +
            '<div class="dp-movepad">' +
              '<button class="btn dp-btn dp-arrow" type="button" id="dp-left" aria-label="왼쪽으로 달리기">◀</button>' +
              '<button class="btn dp-btn dp-arrow" type="button" id="dp-right" aria-label="오른쪽으로 달리기">▶</button>' +
              '<button class="btn dp-btn dp-arrow" type="button" id="dp-down" aria-label="아래로 내려가기 · 사다리 내려가기">⬇</button>' +
            '</div>' +
            '<button class="btn dp-btn dp-jump" type="button" id="dp-jump" aria-label="점프 · 난간 오르기">⤒ 점프</button>' +
            '<button class="btn dp-btn dp-atk" type="button" id="dp-atk" aria-label="곡도 찌르기">🗡️ 찌르기</button>' +
            '<button class="btn dp-btn dp-blk" type="button" id="dp-blk" aria-label="막기">🛡️ 막기</button>' +
          '</div>' +
          '<p class="dp-hint">PC: <kbd>←</kbd><kbd>→</kbd> 달리기 · <kbd>Space</kbd> 점프(난간에선 오르기) · <kbd>↑</kbd><kbd>↓</kbd> 사다리 오르내리기 · <kbd>Z</kbd> 찌르기 · <kbd>X</kbd> 막기 · <kbd>Esc</kbd> 일시정지</p>' +
        '</div>' +
      '</div>';

    var $ = function (id) { return root.querySelector('#' + id); };
    var canvas = $('dp-canvas');
    var ctx = canvas.getContext('2d');
    var overlay = $('dp-overlay');
    var ovTitle = $('dp-ovtitle');
    var ovSub = $('dp-ovsub');
    var ovScore = $('dp-ovscore');
    var ovNewRec = $('dp-newrec');
    var ovKeys = $('dp-ovkeys');
    var startBtn = $('dp-startbtn');
    var resumeBtn = $('dp-resumebtn');
    var resumeSum = $('dp-resumesum');
    var ovActions = $('dp-ovactions');
    var scoreEl = $('dp-score');
    var bestEl = $('dp-best');
    var stageEl = $('dp-stage');
    var livesEl = $('dp-lives');
    var timePill = $('dp-timepill');
    var timeVal = $('dp-time');
    var bannerEl = $('dp-banner');
    var leftBtn = $('dp-left'), rightBtn = $('dp-right'), downBtn = $('dp-down'), jumpBtn = $('dp-jump'), atkBtn = $('dp-atk'), blkBtn = $('dp-blk');

    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var ac = new AbortController();

    /* ── 상태 ─────────────────────────────────────── */
    var G = {
      state: 'ready',                 /* ready | playing | clear | over */
      win: false,
      failed: false,
      stageIdx: 0,
      level: null,
      solids: [],                     /* 충돌 사각형 (바닥 · 복층 바닥 · 돌 · 블록 · 무너지는 발판 · 철창 · 리프트) */
      spikes: [],
      gates: [],
      switches: [],
      potions: [],
      elixirs: [],                    /* 황금 물약 (최대 체력 +1) */
      gems: [],                       /* 보너스 보석 */
      ladders: [],                    /* 사다리 */
      springs: [],                    /* 스프링 도약 발판 */
      movers: [],                     /* 움직이는 석판(충돌체는 solids 안의 type:'mover') */
      blades: [],                     /* 왕복 톱날 · 초퍼 */
      guards: [],
      boss: null,                      /* 대장 보스 (5·10·15) */
      bossShots: [],                   /* 보스 투사체(화염탄·충격파·화염 기둥) */
      darts: [],                       /* dp4: 타이밍 화살 발사기 */
      rocks: [],                       /* dp4: 천장 낙석 */
      fireballs: [],                   /* dp4: 주기적 화염구 굴리기 */
      trapShots: [],                   /* dp4: 화살·화염구 투사체 */
      chains: {},
      exitLocked: false,               /* dp4: 보스 스테이지 탈출구 잠김 */
      exitAnim: 0,                     /* dp4: 철문 열림 애니메이션 0→1 */
      exitHintT: 0,
      particles: [],
      texts: [],
      camX: 0,
      ambT: 0,
      score: 0, stageStartScore: 0,
      hp: START_HP, maxHp: MAX_HP,
      timeLeft: 0,
      lastTickSec: -1,
      bannerT: 0,
      hurtFlash: 0,
      clearT: 0,
      best: null, startBest: null, newRec: false,
      player: null,
      keys: { left: false, right: false, down: false, jumpHeld: false, block: false, up: false },
      jumpQueued: false, attackQueued: false,
      hudCache: {},
      lastTs: 0, rafId: 0, destroyed: false
    };

    var storedBest = Arcade.storage.get(BEST_KEY, null);
    G.best = (storedBest === null || storedBest === undefined) ? null : Number(storedBest);
    G.startBest = G.best;

    /* ── HUD ──────────────────────────────────────── */
    function setHud(key, el, val) {
      if (G.hudCache[key] === val) return;
      G.hudCache[key] = val;
      el.textContent = val;
    }
    function heartsStr() {
      var s = '';
      for (var i = 0; i < G.maxHp; i++) s += i < G.hp ? '♥' : '♡';
      return s;
    }
    function syncHud() {
      setHud('score', scoreEl, Arcade.fmtNumber(G.score));
      setHud('best', bestEl, G.best === null ? '-' : Arcade.fmtNumber(G.best) + '점');
      setHud('stage', stageEl, (G.stageIdx + 1) + '/' + STAGES.length);
      setHud('lives', livesEl, heartsStr());
      var t = Math.max(0, Math.ceil(G.timeLeft));
      var mm = Math.floor(t / 60), ss = t % 60;
      setHud('time', timeVal, mm + ':' + (ss < 10 ? '0' : '') + ss);
      var warn = G.state === 'playing' && G.timeLeft <= 15;
      if (G.hudCache.warn !== (warn ? '1' : '0')) {
        G.hudCache.warn = warn ? '1' : '0';
        timeVal.style.color = warn ? '#dc2626' : '';
        timePill.classList.toggle('hot', warn);
      }
    }

    function showBanner(text, ms, cls) {
      bannerEl.textContent = text;
      bannerEl.className = 'ac-banner show' + (cls ? ' ' + cls : '');
      G.bannerT = (ms || 1300) / 1000;
    }
    function hideBanner() { bannerEl.className = 'ac-banner'; }

    function overlayShow(title, sub, scoreShown, btnText, showKeys) {
      ovTitle.textContent = title;
      ovSub.innerHTML = sub;
      ovKeys.hidden = !showKeys;
      if (scoreShown === null) ovScore.hidden = true;
      else { ovScore.hidden = false; ovScore.textContent = Arcade.fmtNumber(scoreShown) + '점'; }
      ovNewRec.hidden = !(G.newRec && scoreShown !== null);
      /* 실패·클리어 오버레이에서는 이어하기 버튼을 보이지 않는다 */
      if (resumeBtn) resumeBtn.hidden = true;
      if (resumeSum) { resumeSum.hidden = true; resumeSum.textContent = ''; }
      if (ovActions) ovActions.classList.remove('has-resume');
      startBtn.classList.add('primary');
      startBtn.textContent = btnText;
      overlay.classList.add('show');
    }
    function overlayHide() { overlay.classList.remove('show'); }

    /* ── 진행 저장 · 이어하기 ─────────────────────────
       나가기 전에 저장한 진행을 타이틀 화면의 '이어하기'로 복원한다.
       최고 점수(BEST_KEY)와는 별도 키(SAVE_KEY)에 저장한다. */
    function clearSave() { Arcade.storage.remove(SAVE_KEY); }
    function savedSnapshot() {
      var sv = Arcade.storage.get(SAVE_KEY, null);
      return (sv && typeof sv === 'object' && sv.stage !== undefined) ? sv : null;
    }
    function getSaveState() {
      var p = G.player;
      if (!p) return null;
      if (G.state === 'clear') {
        if (G.stageIdx + 1 >= STAGES.length) return null;
        var ns = G.stageIdx + 1;
        return {
          v: 3, freshStage: true, savedAt: Date.now(), stage: ns, score: G.score, stageStartScore: G.score, hp: START_HP, maxHp: G.maxHp,
          timeLeft: STAGES[ns].time, ambT: 0, camX: 0, exitLocked: !!(STAGES[ns].exit && STAGES[ns].exit.locked),
          player: { x: STAGES[ns].start.x, y: STAGES[ns].start.y, vx: 0, vy: 0, dir: 1, safeX: STAGES[ns].start.x, safeY: STAGES[ns].start.y, invuln: 1.2 },
          potions: [], elixirs: [], gems: [], guards: [], gates: [], crumbles: []
        };
      }
      return {
        v: 3, savedAt: Date.now(), stage: G.stageIdx, score: G.score, stageStartScore: G.stageStartScore, hp: G.hp, maxHp: G.maxHp,
        timeLeft: Math.max(0, G.timeLeft), ambT: G.ambT, camX: G.camX,
        exitLocked: !!G.exitLocked,
        player: { x: p.px, y: p.py, vx: p.vx, vy: p.vy, dir: p.dir, safeX: p.safe.x, safeY: p.safe.y, invuln: Math.max(0.8, p.invuln) },
        potions: G.potions.map(function (po) { return po.taken ? 1 : 0; }),
        elixirs: G.elixirs.map(function (el) { return el.taken ? 1 : 0; }),
        gems: G.gems.map(function (gm) { return gm.taken ? 1 : 0; }),
        guards: G.guards.map(function (gd) { return { x: gd.x, dir: gd.dir, face: gd.face, hp: gd.hp, dead: !!gd.dead }; }),
        gates: G.gates.map(function (gt) { return { open: !!gt.open, timer: Math.max(0, gt.timer), closedT: Math.max(0, gt.closedT), anim: gt.anim }; }),
        crumbles: G.solids.filter(function (s) { return s.type === 'crumble'; }).map(function (s) { return { active: s.active !== false, shake: s.shake || 0, respawnT: s.respawnT || 0 }; }),
        boss: G.boss ? { hp: G.boss.hp, x: Math.round(G.boss.x), phase: G.boss.phase, dead: !!G.boss.dead } : null
      };
    }
    function saveSummary(sv) {
      if (!sv) return '';
      var st = Math.min(Math.max((Number(sv.stage) | 0) + 1, 1), STAGES.length);
      var out = '스테이지 ' + st + '/' + STAGES.length;
      if (sv.hp != null && !sv.freshStage) out += ' · ♥' + sv.hp;
      out += ' · ' + Arcade.fmtNumber(Number(sv.score) || 0) + '점';
      return out;
    }
    /* 저장 위치가 지금 맵에서 설 수 있는 자리인지 확인 (구버전·변경된 맵 세이브 대비) */
    function resumePosOk(x, y) {
      if (!isFinite(x) || !isFinite(y) || !G.level) return false;
      if (x < 16 + PW || x > G.level.w - 16 - PW || y < PH + 6 || y > H - 12) return false;
      var i;
      for (i = 0; i < G.solids.length; i++) {
        var s = G.solids[i];
        if (!isSolidActive(s)) continue;
        if (x + PW > s.x + 1 && x - PW < s.x + s.w - 1 && y > s.y + 1 && y - PH < s.y + s.h - 1) return false;
      }
      for (i = 0; i < G.solids.length; i++) {
        var s2 = G.solids[i];
        if (!isSolidActive(s2)) continue;
        if (s2.y >= y - 2 && s2.y - y < 130 && x + PW - 2 > s2.x && x - PW + 2 < s2.x + s2.w) return true;
      }
      for (i = 0; i < G.ladders.length; i++) {
        var ld = G.ladders[i];
        if (Math.abs(x - ld.x) <= 16 && y >= ld.top - 2 && y <= ld.bottom + 6) return true;
      }
      return false;
    }
    function loadSaveState(sv) {
      if (!sv || typeof sv !== 'object') return false;
      var si = clamp(Number(sv.stage) | 0, 0, STAGES.length - 1);
      var isV2 = Number(sv.v) >= 3;   /* dp4: 5층 미로 개편(v3) 이전 세이브는 점수·체력만 이어서 새 시작점에서 출발 */
      G.score = Number(sv.score) || 0;
      G.stageStartScore = Number(sv.stageStartScore) || 0;
      G.newRec = false;
      G.win = false;
      G.best = G.startBest;
      G.maxHp = MAX_HP;
      loadStage(si);
      if (!sv.freshStage) {
        var def = STAGES[si];
        G.maxHp = isV2 ? clamp(Number(sv.maxHp) || MAX_HP, MAX_HP, MAX_HP_CAP) : MAX_HP;
        G.hp = clamp(Number(sv.hp) || START_HP, 1, G.maxHp);
        G.timeLeft = Math.max(1, Number(sv.timeLeft) || G.level.time);
        G.ambT = Number(sv.ambT) || 0;
        G.camX = Number(sv.camX) || 0;
        var p = G.player;
        if (isV2) {
          var pts = Array.isArray(sv.potions) ? sv.potions : [];
          for (var i = 0; i < G.potions.length; i++) G.potions[i].taken = !!pts[i];
          var els = Array.isArray(sv.elixirs) ? sv.elixirs : [];
          for (var e = 0; e < G.elixirs.length; e++) G.elixirs[e].taken = !!els[e];
          var gms = Array.isArray(sv.gems) ? sv.gems : [];
          for (var m = 0; m < G.gems.length; m++) G.gems[m].taken = !!gms[m];
          var gs = Array.isArray(sv.guards) ? sv.guards : [];
          for (var g = 0; g < G.guards.length && g < gs.length; g++) {
            var sg = gs[g], gd = G.guards[g];
            gd.x = clamp(Number(sg.x) || gd.x, gd.minX, gd.maxX);
            gd.dir = sg.dir < 0 ? -1 : 1;
            gd.face = sg.face < 0 ? -1 : 1;
            gd.hp = Math.max(0, Number(sg.hp) || 0) || gd.hp;
            if (sg.dead) { gd.dead = true; gd.state = 'dead'; gd.deadT = 0; gd.x = Number(sg.x) || gd.x; }
            else { gd.dead = false; gd.state = 'patrol'; gd.t = 0; gd.alertT = 0; }
          }
          var gts = Array.isArray(sv.gates) ? sv.gates : [];
          for (var k = 0; k < G.gates.length && k < gts.length; k++) {
            var st = gts[k], gt = G.gates[k];
            if (!st) continue;
            if (gt.inverted) { gt.closedT = Math.max(0, Number(st.closedT) || 0); }
            else { gt.open = !!st.open; gt.timer = Math.max(0, Number(st.timer) || 0); }
            gt.anim = Number(st.anim);
            if (!isFinite(gt.anim)) gt.anim = gt.inverted ? 1 : 0;
          }
          var crs = Array.isArray(sv.crumbles) ? sv.crumbles : [];
          var ci = 0;
          for (var s = 0; s < G.solids.length; s++) {
            if (G.solids[s].type !== 'crumble') continue;
            var sc = crs[ci++];
            if (sc) {
              G.solids[s].active = sc.active !== false;
              G.solids[s].shake = Number(sc.shake) || 0;
              G.solids[s].respawnT = Number(sc.respawnT) || 0;
              G.solids[s].chainDelay = -1;
            } else {
              G.solids[s].active = true;
              G.solids[s].chainDelay = -1;
            }
          }
          var pl = sv.player || {};
          var px = Number(pl.x), py = Number(pl.y);
          if (resumePosOk(px, py)) {
            p.px = px; p.py = py;
            p.safe.x = resumePosOk(Number(pl.safeX), Number(pl.safeY)) ? Number(pl.safeX) : px;
            p.safe.y = p.safe.x === Number(pl.safeX) ? Number(pl.safeY) : py;
          } else {
            p.px = def.start.x; p.py = def.start.y;
            p.safe.x = def.start.x; p.safe.y = def.start.y;
          }
          p.vx = 0; p.vy = 0;
          p.dir = pl.dir < 0 ? -1 : 1;
          p.invuln = Math.max(0.8, Number(pl.invuln) || 1.0);
        } else {
          /* v1(복층 개편 전) 세이브: 점수·체력·시간만 살리고 위치/기믹은 새 스테이지 시작 지점에서 안전하게 시작 */
          p.px = def.start.x; p.py = def.start.y;
          p.safe.x = def.start.x; p.safe.y = def.start.y;
          G.camX = 0;
        }
        if (G.boss && sv.boss && typeof sv.boss === 'object') {
          var sbs = sv.boss;
          if (typeof sbs.hp === 'number' && isFinite(sbs.hp)) G.boss.hp = clamp(Math.round(sbs.hp), 1, G.boss.maxHp);
          if (typeof sbs.x === 'number' && isFinite(sbs.x)) G.boss.x = clamp(sbs.x, G.boss.minX, G.boss.maxX);
          if (G.boss.maxPhase > 1) G.boss.phase = G.boss.hp > (G.boss.maxHp * 2 / 3) ? 1 : (G.boss.hp > (G.boss.maxHp / 3) ? 2 : 3);
          G.boss.state = 'sleep'; G.boss.dead = false; G.boss.clearDone = false; G.boss.deadT = 0; G.boss.flash = 0; G.boss.hitCd = 0; G.boss.invuln = 0;
          if (sbs.dead) { G.boss.hp = 0; G.boss.dead = true; G.boss.clearDone = true; G.boss.state = 'dead'; G.boss.deadT = 2; }
        }
        if (typeof sv.exitLocked === 'boolean' && G.level.exit) { G.exitLocked = !!sv.exitLocked; G.exitAnim = G.exitLocked ? 0 : 1; }
        p.onGround = false; p.ground = null; p.hanging = false; p.hang = null; p.climb = null;
        p.onLadder = null;
        p.hurtT = 0; p.attackT = 0; p.attackCd = 0; p.block = false; p.jumpBuf = 0; p.coyote = 0; p.onSpike = false;
      }
      G.state = 'playing';
      overlayHide();
      showBanner('💾 이어서 계속! · STAGE ' + (si + 1) + ' · ' + G.level.name, 1500, '');
      syncHud();
      return true;
    }
    function updateTitleResumeUi() {
      var sv = savedSnapshot();
      var ok = !!sv;
      if (resumeBtn) resumeBtn.hidden = !ok;
      if (resumeSum) { resumeSum.hidden = !ok; resumeSum.textContent = ok ? '저장된 진행 · ' + saveSummary(sv) : ''; }
      if (ovActions) ovActions.classList.toggle('has-resume', ok);
      if (ok) { startBtn.textContent = '🔄 처음부터'; startBtn.classList.remove('primary'); }
      else { startBtn.textContent = '▶ 시작하기'; startBtn.classList.add('primary'); }
    }

    function saveBest() {
      if (G.best === null || G.score > G.best) {
        G.best = G.score;
        G.newRec = G.score > 0;
        Arcade.storage.set(BEST_KEY, G.best);
      } else G.newRec = false;
    }

    /* ── 스테이지 로드 ────────────────────────────── */
    function loadStage(i) {
      G.stageIdx = i;
      var def = STAGES[i];
      var L = {
        name: def.name, icon: def.icon, theme: def.theme, w: def.w, time: def.time,
        palms: def.palms || [], torches: def.torches || [], exit: def.exit
      };
      G.level = L;
      G.solids = [];
      G.gates = [];
      G.switches = [];
      G.potions = [];
      G.elixirs = [];
      G.gems = [];
      G.ladders = [];
      G.springs = [];
      G.movers = [];
      G.blades = [];
      G.chains = {};
      G.darts = (def.darts || []).map(function (d) {
        var iv = d.interval || 2.4;
        return { x: d.x, y: d.y, dir: d.dir || 1, interval: iv, spd: d.spd || 380, range: d.range || 240, timer: iv * (0.2 + (d.phase || 0)), tele: 0, anim: 0 };
      });
      G.rocks = (def.rocks || []).map(function (r) {
        return { x: r.x, y: r.y, floorY: r.floorY, trig: r.trig || 44, delay: r.delay || ROCK_WARN, cd: r.cd || 2.6, state: 'idle', t: 0, vy: 0, ry: r.y, shake: 0 };
      });
      G.fireballs = (def.fireballs || []).map(function (f) {
        var iv = f.interval || 2.8;
        return { x: f.x, y: f.y, dir: f.dir || 1, interval: iv, spd: f.spd || 250, dist: f.dist || 220, timer: iv * (0.25 + (f.phase || 0)), tele: 0, anim: 0 };
      });
      G.trapShots = [];
      G.exitLocked = !!(def.exit && def.exit.locked);
      G.exitAnim = G.exitLocked ? 0 : 1;
      G.exitHintT = 0;
      G.messageT = 0;
      /* 1층 바닥 구간 */
      for (var gi = 0; gi < def.grounds.length; gi++) {
        var gseg = def.grounds[gi];
        G.solids.push({ x: gseg[0], y: FLOOR_Y, w: gseg[1] - gseg[0], h: 60, type: 'ground' });
      }
      /* 2층~5층 복층 바닥 */
      var floors = def.floors || [];
      for (var fi = 0; fi < floors.length; fi++) {
        var fl = floors[fi];
        for (var si2 = 0; si2 < fl.segs.length; si2++) {
          var fs = fl.segs[si2];
          G.solids.push({ x: fs[0], y: fl.y, w: fs[1] - fs[0], h: FLOOR_H, type: 'floor' });
        }
      }
      /* 발판·블록·무너지는 타일 */
      var pdef = def.plats || [];
      for (var pi = 0; pi < pdef.length; pi++) {
        var pd = pdef[pi];
        var isBlock = pd.type === 'block';
        var order = 0;
        if (pd.chain) {
          G.chains[pd.chain] = G.chains[pd.chain] || { order: 0, triggered: false };
          order = G.chains[pd.chain].order++;
        }
        G.solids.push({
          x: pd.x, y: pd.y, w: pd.w, h: isBlock ? (pd.h || 130) : 16,
          type: isBlock ? 'block' : pd.type, active: true, shake: 0, respawnT: 0, standing: false, hx: 0,
          chain: pd.chain || null, order: order, chainDelay: -1
        });
      }
      /* 사다리 */
      for (var li = 0; li < (def.ladders || []).length; li++) {
        var ld = def.ladders[li];
        G.ladders.push({ x: ld.x, top: ld.top, bottom: ld.bottom, w: 30 });
      }
      /* 스프링 도약 발판 */
      for (var spi = 0; spi < (def.springs || []).length; spi++) {
        var spd0 = def.springs[spi];
        G.springs.push({ x: spd0.x, y: spd0.y, power: spd0.power || 1020, anim: 0 });
      }
      /* 움직이는 석판 · 리프트 */
      for (var mi = 0; mi < (def.movers || []).length; mi++) {
        var md = def.movers[mi];
        var mvSolid = { x: md.x, y: md.y, w: md.w, h: 16, type: 'mover', active: true, baseX: md.x, baseY: md.y, dist: md.dist || 0, spd: md.spd || 1, phase: md.phase || 0, axis: md.axis || 'h', dwell: !!md.dwell };
        G.solids.push(mvSolid);
        G.movers.push(mvSolid);
      }
      /* 철창 문 (충돌체) */
      var gateMap = {};
      for (var g2 = 0; g2 < (def.gates || []).length; g2++) {
        var gd = def.gates[g2];
        var inv = !!gd.inverted;
        var gate = { id: gd.id, x: gd.x, y: gd.y, w: gd.w, h: gd.h, inverted: inv, open: !inv, timer: 0, closedT: 0, hold: 9, mode: 'open', anim: inv ? 1 : 0 };
        G.gates.push(gate);
        var solidGate = { x: gd.x, y: gd.y, w: gd.w, h: gd.h, type: 'gate', gate: gate, active: true };
        gate.solid = solidGate;
        gateMap[gd.id] = gate;
        G.solids.push(solidGate);
      }
      /* 가시 */
      G.spikes = (def.spikes || []).map(function (sd) {
        return { x: sd.x, y: sd.y, w: sd.w, h: sd.h, type: sd.type || 'static', phase: sd.phase || 0, up: true, anim: 1 };
      });
      /* 발판 스위치 */
      G.switches = (def.switches || []).map(function (sw) {
        var gate = gateMap[sw.gate];
        var mode = sw.mode || 'open';
        if (gate) { gate.hold = sw.hold || 9; gate.mode = mode; }
        return { x: sw.x, y: sw.y, gate: gate, hold: sw.hold || 9, mode: mode, flash: 0, wasOn: false };
      });
      /* 물약 · 황금 물약 · 보석 */
      G.potions = (def.potions || []).map(function (po) { return { x: po.x, y: po.y, taken: false, bob: rand(0, 6) }; });
      G.elixirs = (def.elixirs || []).map(function (el) { return { x: el.x, y: el.y, taken: false, bob: rand(0, 6) }; });
      G.gems = (def.gems || []).map(function (gm) { return { x: gm.x, y: gm.y, taken: false, bob: rand(0, 6) }; });
      /* 왕복 칼날 함정 (톱날 · 초퍼) */
      G.blades = (def.blades || []).map(function (bd) {
        return { type: bd.type || 'saw', x: bd.x, y: bd.y, range: bd.range || 0, len: bd.len || 100, amp: bd.amp || 0.8, spd: bd.spd || 1.8, phase: bd.phase || 0, bx: bd.x, by: bd.y, ang: 0 };
      });
      /* 경비병 */
      G.guards = (def.guards || []).map(function (gd2) {
        return {
          x: gd2.x, y: gd2.y, minX: gd2.minX, maxX: gd2.maxX, dir: gd2.dir || 1, face: gd2.dir || 1,
          hp: gd2.hp, maxHp: gd2.hp, state: 'patrol', t: 0, anim: rand(0, 5), flash: 0, hitDone: false,
          hurtVx: 0, dead: false, alertT: 0, deadT: 0
        };
      });
      /* 스테이지 끝 대장 보스 (5·10·15) */
      loadBoss(def.boss || null);
      G.particles = [];
      G.texts = [];
      G.camX = 0;
      G.ambT = 0;
      G.timeLeft = def.time;
      G.lastTickSec = -1;
      G.clearT = 0;
      G.hurtFlash = 0;
      G.hp = START_HP;
      G.player = {
        px: def.start.x, py: def.start.y, vx: 0, vy: 0, dir: 1,
        onGround: true, ground: null, coyote: 0, jumpBuf: 0, jumping: false,
        hang: null, hanging: false, hangCd: 0, climb: null, onLadder: null,
        attackT: 0, attackCd: 0, attackHit: false, block: false,
        invuln: 1.0, hurtT: 0, runT: 0, blinkT: 2, squash: 0,
        safe: { x: def.start.x, y: def.start.y }, onSpike: false
      };
      G.keys.left = G.keys.right = G.keys.down = G.keys.jumpHeld = G.keys.block = G.keys.up = false;
      G.jumpQueued = false; G.attackQueued = false;
      G.failed = false;
      G.state = 'playing';
      overlayHide();
      showBanner(def.icon + ' STAGE ' + (i + 1) + ' · ' + def.name, 1500, '');
      SND.play('start');
      syncHud();
    }

    function startGame() {
      clearSave();
      G.score = 0;
      G.stageStartScore = 0;
      G.newRec = false;
      G.best = G.startBest;
      G.win = false;
      G.maxHp = MAX_HP;
      loadStage(0);
    }

    /* ── 점수 · 효과 ──────────────────────────────── */
    function addScore(n) { G.score += n; syncHud(); }
    function floatText(x, y, text, col, size) {
      G.texts.push({ x: x, y: y, text: text, col: col || '#fff', life: 1.0, max: 1.0, size: size || 17 });
    }
    function spawnParticles(x, y, col, n, spd, grav) {
      for (var i = 0; i < n; i++) {
        var a = rand(0, TAU), sp = rand(0.3, 1) * (spd || 150);
        G.particles.push({
          x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
          life: rand(0.3, 0.65), max: 0.65, col: col, size: rand(2.2, 5), grav: grav == null ? 420 : grav, star: Math.random() < 0.3
        });
      }
    }

    /* ── 충돌 판정 ────────────────────────────────── */
    function gateIsOpen(gt) { return gt.inverted ? gt.closedT <= 0 : (gt.open && gt.timer > 0); }
    function isSolidActive(s) {
      if (s.type === 'gate') return !gateIsOpen(s.gate);
      if (s.type === 'crumble') return s.active;
      return true;
    }
    function ladderAt(p, dir) {
      for (var i = 0; i < G.ladders.length; i++) {
        var L = G.ladders[i];
        if (Math.abs(p.px - L.x) > 16) continue;
        if (dir === 'up' && p.py > L.top + 4 && p.py <= L.bottom + 6) return L;
        if (dir === 'down' && p.py >= L.top - 2 && p.py < L.bottom - 2) return L;
      }
      return null;
    }
    function collideX(p) {
      for (var i = 0; i < G.solids.length; i++) {
        var s = G.solids[i];
        if (!isSolidActive(s)) continue;
        if (p.px + PW > s.x + 0.01 && p.px - PW < s.x + s.w - 0.01 && p.py > s.y + 0.01 && p.py - PH < s.y + s.h - 0.01) {
          if (p.vx > 0) p.px = s.x - PW;
          else if (p.vx < 0) p.px = s.x + s.w + PW;
          else {
            /* 끼임 보정 */
            var dl = Math.abs(p.px + PW - s.x), dr = Math.abs(s.x + s.w - (p.px - PW));
            if (dl < dr) p.px = s.x - PW; else p.px = s.x + s.w + PW;
          }
          p.vx = 0;
        }
      }
    }
    function collideY(p) {
      var hitDown = null, hitUp = null;
      for (var i = 0; i < G.solids.length; i++) {
        var s = G.solids[i];
        if (!isSolidActive(s)) continue;
        if (p.px + PW > s.x + 0.01 && p.px - PW < s.x + s.w - 0.01 && p.py > s.y + 0.01 && p.py - PH < s.y + s.h - 0.01) {
          if (p.vy >= 0) {
            if (!hitDown || s.y < hitDown.y) hitDown = s;
          } else {
            if (!hitUp || s.y + s.h > hitUp.y + hitUp.h) hitUp = s;
          }
        }
      }
      if (hitDown && p.vy >= 0) {
        p.py = hitDown.y;
        if (p.vy > 520) SND.play('drop');
        p.vy = 0;
        p.onGround = true;
        p.ground = hitDown;
      } else if (hitUp && p.vy < 0) {
        p.py = hitUp.y + hitUp.h + PH;
        p.vy = 0;
      }
    }
    function playerOverlapsSolid(s) {
      var p = G.player;
      return p.px + PW > s.x + 1 && p.px - PW < s.x + s.w - 1 && p.py > s.y + 1 && p.py - PH < s.y + s.h - 1;
    }

    /* ── 난간 매달리기 · 오르기 ──────────────────── */
    function tryCatchLedge(p) {
      var head = p.py - PH;
      for (var i = 0; i < G.solids.length; i++) {
        var s = G.solids[i];
        if (!isSolidActive(s)) continue;
        if (s.type === 'gate') continue;
        if (head <= s.y + 6 && head >= s.y - 30) {
          if (p.px <= s.x && p.px >= s.x - 18) {
            startHang(p, s, 'L');
            return true;
          }
          if (p.px >= s.x + s.w && p.px <= s.x + s.w + 18) {
            startHang(p, s, 'R');
            return true;
          }
        }
      }
      return false;
    }
    function startHang(p, solid, side) {
      p.hang = { solid: solid, side: side };
      p.hanging = true;
      p.hangCd = 0.25;
      p.px = side === 'L' ? solid.x - 10 : solid.x + solid.w + 10;
      p.py = solid.y + 50;
      p.vx = 0; p.vy = 0;
      p.onGround = false;
      p.ground = null;
      p.jumping = false;
      p.attackT = 0;
      p.dir = side === 'L' ? 1 : -1;
      p.squash = 0.18;
      SND.play('click');
      spawnParticles(side === 'L' ? solid.x : solid.x + solid.w, solid.y + 2, '#ffe2b0', 5, 90);
    }
    function releaseHang(p, push) {
      p.hanging = false;
      p.hang = null;
      p.hangCd = 0.28;
      p.py += 4;
      p.vy = push || 80;
      p.onGround = false;
    }
    function startClimb(p) {
      var hg = p.hang;
      if (!hg) return;
      var s = hg.solid;
      var toX = hg.side === 'L' ? s.x + 16 : s.x + s.w - 16;
      p.climb = { t: 0, dur: 0.28, solid: s, fromX: p.px, fromY: p.py, toX: toX, toY: s.y };
      p.hanging = false;
      p.hang = null;
      p.vx = 0; p.vy = 0;
      G.jumpQueued = false;
      G.attackQueued = false;
      G.keys.up = false;
      SND.play('jump');
    }

    /* ── 피격 · 실패 ──────────────────────────────── */
    function damagePlayer(srcX) {
      var p = G.player;
      if (G.state !== 'playing' || p.invuln > 0) return;
      G.hp--;
      p.invuln = 1.5;
      p.hurtT = 0.32;
      G.hurtFlash = 0.32;
      p.hanging = false; p.hang = null; p.climb = null; p.attackT = 0; p.onLadder = null;
      p.vx = (p.px >= srcX ? 1 : -1) * 210;
      p.vy = -280;
      p.onGround = false; p.ground = null;
      SND.play('hurt');
      spawnParticles(p.px, p.py - 30, '#ff7a8a', 8, 150);
      syncHud();
      if (G.hp <= 0) stageFail('hp');
    }
    function pitFall() {
      var p = G.player;
      if (G.state !== 'playing') return;
      if (p.invuln <= 0) {
        G.hp--;
        p.invuln = 1.5;
        G.hurtFlash = 0.32;
        SND.play('hurt');
        syncHud();
        if (G.hp <= 0) { stageFail('hp'); return; }
      }
      p.hanging = false; p.hang = null; p.climb = null; p.attackT = 0; p.onLadder = null;
      p.px = p.safe.x; p.py = p.safe.y; p.vx = 0; p.vy = 0;
      p.onGround = true; p.ground = null; p.hurtT = 0.2;
      floatText(p.px, p.py - 64, '함정!', '#ff8a9a', 16);
    }
    function stageFail(reason) {
      if (G.state !== 'playing') return;
      G.state = 'over';
      G.win = false;
      G.failed = true;
      clearSave();
      saveBest();
      syncHud();
      if (reason === 'time') {
        overlayShow('⏰ 시간 초과!', '제한 시간 안에 성채를 탈출하지 못했어요.<br>이 스테이지에서 다시 도전해 보세요!', G.score, '🔄 이 스테이지 다시 도전', true);
      } else {
        overlayShow('💥 쓰러졌어요!', '경비병과 함정을 조심하세요.<br>이 스테이지에서 다시 도전해 보세요!', G.score, '🔄 이 스테이지 다시 도전', true);
      }
      SND.play('gameover');
    }
    function retryStage() {
      var keepScore = G.stageStartScore;
      G.hp = START_HP;
      G.score = keepScore;
      G.newRec = false;
      G.failed = false;
      loadStage(G.stageIdx);
    }
    function stageClear() {
      if (G.state !== 'playing') return;
      G.state = 'clear';
      G.clearT = 1.8;
      var bonus = 500 + Math.floor(Math.max(0, G.timeLeft)) * 10;
      addScore(bonus);
      floatText(G.player.px, G.player.py - 70, '보너스 +' + bonus, '#ffe27a', 18);
      showBanner('STAGE ' + (G.stageIdx + 1) + ' CLEAR! ✨\n탈출 보너스 +' + bonus, 1600, 'clear');
      SND.play('clear');
      spawnParticles(G.player.px, G.player.py - 30, '#ffe27a', 16, 220);
      syncHud();
    }
    function winGame() {
      G.state = 'over';
      G.win = true;
      G.failed = false;
      clearSave();
      saveBest();
      syncHud();
      overlayShow('👑 탈출 성공!', '사막의 왕자가 15개 스테이지를 모두 탈출하고 대재상까지 격파했어요! 🎉<br>더 높은 점수에 다시 도전해 보세요.', G.score, '🔄 다시 도전', true);
      SND.play('win');
    }

    /* ── 업데이트 ─────────────────────────────────── */
    function update(dt) {
      var p = G.player;
      if (G.bannerT > 0) { G.bannerT -= dt; if (G.bannerT <= 0) hideBanner(); }
      if (G.hurtFlash > 0) G.hurtFlash -= dt;
      G.timeLeft -= dt;
      if (G.timeLeft <= 0) { G.timeLeft = 0; syncHud(); stageFail('time'); return; }
      var sec = Math.ceil(G.timeLeft);
      if (G.timeLeft <= 10 && sec !== G.lastTickSec) { G.lastTickSec = sec; SND.play('tick'); }

      updatePlayer(dt);
      updateMovers(dt);
      updateSolids(dt);
      updateGates(dt);
      updateSwitches(dt);
      updateSprings(dt);
      updateBlades(dt);
      updateTraps(dt);
      updateTrapShots(dt);
      updateSpikes(dt);
      updatePotions(dt);
      updateGems(dt);
      updateElixirs(dt);
      updateGuards(dt);
      updateBoss(dt);
      updateBossShots(dt);
      updateExit();
      updateFx(dt);

      /* 카메라: 진행 방향·속도만큼 앞을 미리 보여줘 위층/아래층과 다음 장애물이 한눈에 들어오게 */
      var look = clamp(p.vx * 0.55, -150, 150) + p.dir * 95;
      var target = clamp(p.px - W * 0.44 + look, 0, Math.max(0, G.level.w - W));
      G.camX += (target - G.camX) * Math.min(1, dt * (Math.abs(p.vx) > 40 || p.onLadder ? 8 : 5.5));
      if (Math.abs(target - G.camX) < 0.3) G.camX = target;
      syncHud();
    }

    function jumpNow(p) {
      p.vy = -JUMP_V;
      p.onGround = false;
      p.ground = null;
      p.coyote = 0;
      p.jumping = true;
      p.squash = -0.14;
      if (Math.abs(p.vx) > 110) p.vx *= 1.08;
      SND.play('jump');
    }

    function updatePlayer(dt) {
      var p = G.player, keys = G.keys;

      /* 오르기 애니메이션 */
      if (p.climb) {
        var c = p.climb;
        c.t += dt;
        var k = clamp(c.t / c.dur, 0, 1);
        var ek = easeOut(k);
        p.px = c.fromX + (c.toX - c.fromX) * ek;
        p.py = c.fromY + (c.toY - c.fromY) * ek - Math.sin(k * Math.PI) * 10;
        if (k >= 1) {
          p.px = c.toX; p.py = c.toY;
          p.climb = null;
          p.onGround = true;
          p.ground = c.solid;
          p.vy = 0; p.vx = 0;
          p.squash = 0.16;
        }
        return;
      }
      /* 사다리 타기 (↑ 오르기 · ↓ 내려가기) */
      if (p.onLadder) {
        var lad = p.onLadder;
        if (p.invuln > 0) p.invuln -= dt;
        if (p.hurtT > 0) p.hurtT -= dt;
        if (p.squash > 0) p.squash -= dt;
        p.blinkT -= dt; if (p.blinkT <= 0) p.blinkT = rand(1.8, 4.5);
        p.hanging = false; p.hang = null;
        p.vx = 0; p.vy = 0; p.onGround = false; p.ground = null;
        G.attackQueued = false;
        if (G.jumpQueued) { G.jumpQueued = false; p.onLadder = null; jumpNow(p); return; }
        var lspd = keys.up ? -LADDER_UP : (keys.down ? LADDER_DOWN : 0);
        if (lspd !== 0) { p.py += lspd * dt; p.runT += dt * 3.4; p.dir = 1; }
        if (p.py <= lad.top) {
          p.py = lad.top; p.onLadder = null; p.onGround = true; p.ground = null; p.vx = 0; p.vy = 0; p.squash = 0.14;
        } else if (p.py >= lad.bottom) {
          p.py = lad.bottom; p.onLadder = null; p.onGround = true; p.ground = null; p.vx = 0; p.vy = 0;
        }
        return;
      }
      if (p.invuln > 0) p.invuln -= dt;
      if (p.hurtT > 0) p.hurtT -= dt;
      if (p.hangCd > 0) p.hangCd -= dt;
      if (p.attackCd > 0) p.attackCd -= dt;
      if (p.squash > 0) p.squash -= dt;
      if (p.hurtT <= 0 && p.jumpBuf > 0) p.jumpBuf -= dt;
      p.blinkT -= dt;
      if (p.blinkT <= 0) p.blinkT = rand(1.8, 4.5);

      /* 난간 매달리기 */
      if (p.hanging) {
        var hg = p.hang;
        if (!hg) { p.hanging = false; return; }
        var sol = hg.solid;
        if (!isSolidActive(sol)) { releaseHang(p, 60); return; }
        p.vx = 0; p.vy = 0;
        p.onGround = false; p.ground = null;
        G.attackQueued = false;
        if (G.jumpQueued || keys.up) {
          G.jumpQueued = false; keys.up = false;
          startClimb(p);
          return;
        }
        if (keys.down) { releaseHang(p, 140); return; }
        if ((hg.side === 'L' && keys.left) || (hg.side === 'R' && keys.right)) { releaseHang(p, 40); return; }
        return;
      }

      /* 사다리 잡기: 위층에서 ↓ / 아래에서 ↑ */
      if (keys.down && p.onGround) {
        var dl = ladderAt(p, 'down');
        if (dl) { p.onLadder = dl; p.onGround = false; p.ground = null; p.vx = 0; p.vy = 0; p.py += 2; SND.play('click'); return; }
      }
      if (keys.up) {
        var ul = ladderAt(p, 'up');
        if (ul) { p.onLadder = ul; p.onGround = false; p.ground = null; p.vx = 0; p.vy = 0; SND.play('click'); return; }
      }

      var mv = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);

      /* 공격 */
      if (p.attackT > 0) p.attackT -= dt;
      p.block = !!keys.block && p.attackT <= 0 && p.onGround && p.hurtT <= 0 && !p.climb;
      if (G.attackQueued) {
        G.attackQueued = false;
        if (p.attackCd <= 0 && p.hurtT <= 0) {
          p.attackT = 0.26;
          p.attackCd = 0.42;
          p.attackHit = false;
          p.block = false;
          SND.play('slash');
        }
      }
      /* 공격 판정 */
      if (p.attackT > 0 && p.attackT < 0.2 && !p.attackHit) {
        var ax1 = p.dir > 0 ? p.px + 4 : p.px - 68;
        var ay1 = p.py - 54, ay2 = p.py - 10;
        for (var gi = 0; gi < G.guards.length; gi++) {
          var gd = G.guards[gi];
          if (gd.dead) continue;
          if (overlap(ax1, ay1, 64, ay2 - ay1, gd.x - 14, gd.y - 54, 28, 54)) {
            p.attackHit = true;
            hitGuard(gd, p.dir);
            break;
          }
        }
        if (!p.attackHit && G.boss && !G.boss.dead) {
          var bb = G.boss;
          if (overlap(ax1, ay1, 64, ay2 - ay1, bb.x - 26, bb.y - 78, 52, 78)) {
            p.attackHit = true;
            hitBoss();
          }
        }
      }

      /* 좌우 이동 */
      var maxSp = p.block ? 58 : (p.attackT > 0 ? 82 : RUN);
      if (p.hurtT > 0) {
        p.vx *= Math.pow(0.02, dt);
      } else if (p.attackT > 0) {
        p.vx = p.dir * 78;
      } else if (mv !== 0) {
        p.dir = mv;
        p.vx += mv * ACC * dt;
        if (Math.abs(p.vx) > maxSp) p.vx = mv * maxSp;
        if (p.onGround) p.runT += dt * (Math.abs(p.vx) / RUN);
      } else {
        var dec = (p.onGround ? FRIC : 1300) * dt;
        if (Math.abs(p.vx) <= dec) p.vx = 0; else p.vx -= Math.sign(p.vx) * dec;
      }

      /* 점프 */
      if (G.jumpQueued) {
        G.jumpQueued = false;
        if (p.onGround || p.coyote > 0) { jumpNow(p); }
        else p.jumpBuf = 0.11;
      }
      if (p.onGround && p.jumpBuf > 0 && p.hurtT <= 0) { p.jumpBuf = 0; jumpNow(p); }
      if (!p.onGround) {
        if (!keys.jumpHeld && p.jumping && p.vy < -260) { p.vy = -260; p.jumping = false; }
        if (p.vy > 0) p.jumping = false;
      }
      if (p.coyote > 0 && !p.onGround) p.coyote -= dt;

      var wasGround = p.onGround;
      /* X 이동 */
      p.px += p.vx * dt;
      collideX(p);
      /* Y 이동 */
      p.vy = Math.min(MAX_FALL, p.vy + GRAV * dt);
      p.py += p.vy * dt;
      p.onGround = false;
      var prevGround = p.ground;
      collideY(p);
      if (wasGround && !p.onGround && p.vy >= 0 && !prevGround) {
        /* 발밑이 사라졌을 때(무너진 발판 등)가 아니라 경사 아님: 코요테 없음 */
      }
      if (wasGround && !p.onGround && p.vy > 0 && p.vy < 60) p.coyote = 0.09;
      p.px = clamp(p.px, 16 + PW, G.level.w - 16 - PW);
      if (p.py > H - 8) { pitFall(); return; }

      /* 난간 잡기 */
      if (!p.onGround && p.hangCd <= 0 && p.hurtT <= 0 && p.vy > -60) {
        tryCatchLedge(p);
      }

      /* 스프링쿨러 같은 체크: 안전 지점 기록 */
      p.onSpike = false;
      if (p.onGround && p.ground && p.ground.type !== 'crumble' && p.ground.type !== 'mover' && p.ground.type !== 'gate' && p.invuln <= 0 && p.hurtT <= 0) {
        p.safe.x = p.px; p.safe.y = p.py;
      }
    }

    function updateSolids(dt) {
      var p = G.player;
      var i, s;
      /* 연쇄 붕괴 다리: 한 타일이라도 밟으면 순서대로 우르르 무너져 내림 */
      for (i = 0; i < G.solids.length; i++) {
        s = G.solids[i];
        if (s.type !== 'crumble' || !s.active || !s.chain) continue;
        if (p.onGround && p.ground === s && G.chains[s.chain] && !G.chains[s.chain].triggered) {
          G.chains[s.chain].triggered = true;
          SND.play('rock');
          showBanner('💥 다리가 무너져 내려요! 달려!', 1100, 'boss');
          for (var j = 0; j < G.solids.length; j++) {
            var t = G.solids[j];
            if (t.type === 'crumble' && t.active && t.chain === s.chain) {
              /* dp4: 어느 쪽에서 밟아도 '발밑에서 뒤로' 차례로 무너지도록 거리 순서로 지연 */
              t.chainDelay = 0.34 + 0.30 * Math.abs(t.order - s.order);
              spawnParticles(t.x + t.w / 2, t.y + 4, '#c98a52', 4, 70);
            }
          }
        }
      }
      for (i = 0; i < G.solids.length; i++) {
        s = G.solids[i];
        if (s.type !== 'crumble') continue;
        if (s.active) {
          if (s.chain) {
            if (s.chainDelay >= 0) {
              s.chainDelay -= dt;
              s.shake = clamp(1 - s.chainDelay / 0.55, 0.2, 1);
              if (s.chainDelay <= 0) {
                s.active = false; s.chainDelay = -1; s.shake = 0; s.respawnT = 4.6; s.standing = false;
                SND.play('rock');
                spawnParticles(s.x + s.w / 2, s.y + 6, '#c98a52', 10, 140);
                for (var k2 = 0; k2 < 3; k2++) G.particles.push({ x: s.x + rand(6, s.w - 6), y: s.y + 8, vx: rand(-30, 30), vy: rand(60, 180), life: 0.8, max: 0.8, col: '#b07646', size: rand(4, 7), grav: 700, star: false });
              }
            }
          } else {
            s.standing = !!(p.onGround && p.ground === s);
            if (s.standing) {
              s.shake += dt;
              if (s.shake >= 0.5) {
                s.active = false;
                s.shake = 0;
                s.respawnT = 4.6;
                s.standing = false;
                SND.play('rock');
                spawnParticles(s.x + s.w / 2, s.y + 6, '#c98a52', 12, 150);
                for (var k = 0; k < 3; k++) G.particles.push({ x: s.x + rand(6, s.w - 6), y: s.y + 8, vx: rand(-30, 30), vy: rand(60, 180), life: 0.8, max: 0.8, col: '#b07646', size: rand(4, 7), grav: 700, star: false });
              }
            } else s.shake = Math.max(0, s.shake - dt * 2);
          }
        } else {
          s.respawnT -= dt;
          if (s.respawnT <= 0 && !playerOverlapsSolid(s)) {
            s.active = true;
            s.shake = 0;
            s.chainDelay = -1;
            if (s.chain && G.chains[s.chain]) {
              var allBack = true;
              for (var q = 0; q < G.solids.length; q++) {
                var t2 = G.solids[q];
                if (t2.type === 'crumble' && t2.chain === s.chain && !t2.active) { allBack = false; break; }
              }
              if (allBack) G.chains[s.chain].triggered = false;
            }
            SND.play('spawn');
            spawnParticles(s.x + s.w / 2, s.y + 4, '#ffe2b0', 6, 90);
          }
        }
      }
    }

    function updateGates(dt) {
      var p = G.player;
      for (var i = 0; i < G.gates.length; i++) {
        var gt = G.gates[i];
        var touching = overlap(p.px - PW + 2, p.py - PH, PW * 2 - 4, PH, gt.x + 3, gt.y, gt.w - 6, gt.h);
        if (gt.inverted) {
          if (gt.closedT > 0) {
            gt.closedT -= dt;
            if (gt.closedT <= 0) {
              if (touching) gt.closedT = 0.12;
              else { gt.closedT = 0; SND.play('open'); }
            }
          }
        } else if (gt.open) {
          gt.timer -= dt;
          if (gt.timer <= 0) {
            /* 플레이어가 문틈에 끼어 있으면 조금 더 열어 둠 */
            if (touching) gt.timer = 0.12;
            else { gt.open = false; gt.timer = 0; SND.play('tick'); }
          }
        }
        gt.anim += ((gateIsOpen(gt) ? 1 : 0) - gt.anim) * Math.min(1, dt * 12);
      }
    }

    function updateSwitches(dt) {
      var p = G.player;
      for (var i = 0; i < G.switches.length; i++) {
        var sw = G.switches[i];
        if (sw.flash > 0) sw.flash -= dt;
        if (!sw.gate) continue;
        var on = p.onGround && Math.abs(p.px - sw.x) < 26 && Math.abs(p.py - sw.y) < 6;
        if (sw.mode === 'close') {
          if (on && sw.gate.closedT <= 0) {
            sw.gate.closedT = sw.hold;
            sw.flash = 0.5;
            SND.play('open'); SND.play('flag');
            floatText(sw.x, sw.y - 46, '철커덕! 문 닫힘 (' + sw.hold + '초)', '#ffb36b', 16);
            showBanner('🔒 발판을 밟아 철창 문이 닫혔어요! (' + sw.hold + '초 뒤 열림)', 1300, 'boss');
            spawnParticles(sw.x, sw.y - 8, '#ffb36b', 10, 130);
          }
        } else if (on && !gateIsOpen(sw.gate)) {
          sw.gate.open = true;
          sw.gate.timer = sw.hold;
          sw.flash = 0.5;
          SND.play('open'); SND.play('flag');
          floatText(sw.x, sw.y - 46, sw.hold <= 6 ? '철창 문 열림! 빨리!' : '철창 문 열림!', '#ffe27a', 17);
          showBanner((sw.hold <= 6 ? '⚡ ' : '🔓 ') + '철창 문이 열렸어요! (' + sw.hold + '초)', 1300, '');
          spawnParticles(sw.x, sw.y - 8, '#ffe27a', 10, 130);
        }
      }
    }

    /* ── 움직이는 석판 · 리프트 ───────────────────── */
    function updateMovers(dt) {
      var p = G.player;
      for (var i = 0; i < G.movers.length; i++) {
        var s = G.movers[i];
        var ph = G.ambT * s.spd + s.phase;
        var off;
        if (s.dwell) {
          /* 도착 지점에서 잠시 머무는 엘리베이터식 왕복 */
          var p2 = ((ph / TAU) % 1 + 1) % 1, u;
          if (p2 < 0.10) u = 0;
          else if (p2 < 0.40) { var dk = (p2 - 0.10) / 0.30; u = dk * dk * (3 - 2 * dk); }
          else if (p2 < 0.58) u = 1;
          else if (p2 < 0.88) { var dk2 = (p2 - 0.58) / 0.30; u = 1 - dk2 * dk2 * (3 - 2 * dk2); }
          else u = 0;
          off = (u * 2 - 1) * s.dist;
        } else {
          off = Math.sin(ph) * s.dist;
        }
        var nx = s.baseX + (s.axis === 'h' ? off : 0);
        var ny = s.baseY + (s.axis === 'v' ? off : 0);
        var dx = nx - s.x, dy = ny - s.y;
        s.x = nx; s.y = ny;
        if (p.onGround && p.ground === s) { p.px += dx; p.py += dy; }
      }
    }

    /* ── 스프링 도약 발판 ─────────────────────────── */
    function updateSprings(dt) {
      var p = G.player;
      for (var i = 0; i < G.springs.length; i++) {
        var sp = G.springs[i];
        if (sp.anim > 0) sp.anim = Math.max(0, sp.anim - dt * 3.0);
        if (p.onGround && p.hurtT <= 0 && Math.abs(p.px - sp.x) < 22 && Math.abs(p.py - sp.y) < 6) {
          p.vy = -sp.power;
          p.onGround = false; p.ground = null; p.coyote = 0; p.jumping = false;
          p.squash = -0.22;
          sp.anim = 1;
          SND.play('jump'); SND.play('bounce');
          spawnParticles(sp.x, sp.y - 6, '#ffe27a', 10, 170, 200);
        }
      }
    }

    /* ── 왕복 칼날 함정 (톱날 · 초퍼) ─────────────── */
    function bladePos(b) {
      if (b.type === 'saw') {
        b.bx = b.x + Math.sin(G.ambT * b.spd + b.phase) * b.range;
        b.by = b.y - 22;
        b.ang = G.ambT * 9;
      } else {
        b.ang = Math.sin(G.ambT * b.spd + b.phase) * b.amp;
        b.bx = b.x + Math.sin(b.ang) * b.len;
        b.by = b.y + Math.cos(b.ang) * b.len;
      }
    }
    function updateBlades(dt) {
      var p = G.player;
      for (var i = 0; i < G.blades.length; i++) {
        var b = G.blades[i];
        bladePos(b);
        if (G.state !== 'playing' || p.invuln > 0) continue;
        var cx = clamp(b.bx, p.px - PW, p.px + PW), cy = clamp(b.by, p.py - PH, p.py);
        var ddx = b.bx - cx, ddy = b.by - cy;
        var rad = b.type === 'saw' ? 19 : 20;
        if (ddx * ddx + ddy * ddy < rad * rad) {
          damagePlayer(b.bx);
          if (G.state !== 'playing') return;
        }
      }
    }

    function updateGems(dt) {
      var p = G.player;
      for (var i = 0; i < G.gems.length; i++) {
        var gm = G.gems[i];
        if (gm.taken) continue;
        gm.bob += dt;
        if (Math.abs(p.px - gm.x) < 24 && Math.abs((p.py - 28) - gm.y) < 34) {
          gm.taken = true;
          addScore(500);
          floatText(gm.x, gm.y - 24, '보석 +500', '#8ff0ff', 17);
          spawnParticles(gm.x, gm.y, '#8ff0ff', 12, 170);
          SND.play('pickup');
        }
      }
    }
    function updateElixirs(dt) {
      var p = G.player;
      for (var i = 0; i < G.elixirs.length; i++) {
        var el = G.elixirs[i];
        if (el.taken) continue;
        el.bob += dt;
        if (Math.abs(p.px - el.x) < 24 && Math.abs((p.py - 28) - el.y) < 34) {
          el.taken = true;
          if (G.maxHp < MAX_HP_CAP) G.maxHp++;
          G.hp = G.maxHp;
          addScore(300);
          floatText(el.x, el.y - 26, '황금 물약! 최대 체력 +1 ♥', '#ffe27a', 18);
          showBanner('✨ 황금 물약! 최대 체력이 늘었어요 ♥' + G.maxHp, 1400, 'clear');
          spawnParticles(el.x, el.y, '#ffe27a', 16, 200);
          SND.play('score');
          syncHud();
        }
      }
    }

    function updateSpikes(dt) {
      var p = G.player;
      var bx = p.px - PW + 3, by = p.py - 14, bw = PW * 2 - 6, bh = 14;
      for (var i = 0; i < G.spikes.length; i++) {
        var sp = G.spikes[i];
        if (sp.type === 'pulse') {
          var cyc = 2.8, ph = ((G.ambT + sp.phase) % cyc);
          var up = ph < 1.0;
          sp.up = up;
          sp.anim += ((up ? 1 : 0) - sp.anim) * Math.min(1, dt * 14);
          if (!up) continue;
        }
        if (G.state === 'playing' && p.invuln <= 0 && overlap(bx, by, bw, bh, sp.x + 4, sp.y + 4, sp.w - 8, sp.h - 4)) {
          damagePlayer(p.px + (p.px < sp.x + sp.w / 2 ? -1 : 1) * 2);
          if (G.state !== 'playing') return;
        }
      }
    }

    function updatePotions(dt) {
      var p = G.player;
      for (var i = 0; i < G.potions.length; i++) {
        var po = G.potions[i];
        if (po.taken) continue;
        po.bob += dt;
        if (Math.abs(p.px - po.x) < 24 && Math.abs((p.py - 28) - po.y) < 32) {
          po.taken = true;
          if (G.hp < G.maxHp) {
            G.hp++;
            floatText(po.x, po.y - 26, '체력 +1 ♥', '#7bffb0', 18);
          } else {
            addScore(300);
            floatText(po.x, po.y - 26, '체력 가득! +300', '#ffe27a', 17);
          }
          spawnParticles(po.x, po.y, '#ff6a7a', 10, 140);
          SND.play('pickup');
          syncHud();
        }
      }
    }

    function hitGuard(gd, dirFromPlayer) {
      gd.hp--;
      gd.flash = 0.2;
      gd.hurtVx = (dirFromPlayer >= 0 ? 1 : -1) * 150;
      SND.play('hit');
      spawnParticles(gd.x, gd.y - 30, '#ffd66b', 8, 150);
      if (gd.hp <= 0) {
        gd.dead = true;
        gd.state = 'dead';
        gd.deadT = 0;
        addScore(gd.maxHp >= 3 ? 400 : 300);
        floatText(gd.x, gd.y - 58, '+' + (gd.maxHp >= 3 ? 400 : 300), '#ffe27a', 17);
        SND.play('score');
      } else {
        gd.state = 'stagger';
        gd.t = 0.62;
        gd.x = clamp(gd.x + gd.hurtVx * 0.09, gd.minX, gd.maxX);
        floatText(gd.x, gd.y - 58, '명중!', '#fff', 15);
      }
    }

    function updateGuards(dt) {
      var p = G.player;
      for (var i = 0; i < G.guards.length; i++) {
        var gd = G.guards[i];
        gd.anim += dt;
        if (gd.flash > 0) gd.flash -= dt;
        if (gd.dead) { gd.deadT += dt; continue; }
        var dx = p.px - gd.x, adx = Math.abs(dx), ady = Math.abs(p.py - gd.y);
        var alive = G.state === 'playing';
        if (gd.state === 'patrol') {
          gd.x += gd.dir * 40 * dt;
          if (gd.x <= gd.minX) { gd.x = gd.minX; gd.dir = 1; }
          if (gd.x >= gd.maxX) { gd.x = gd.maxX; gd.dir = -1; }
          gd.face = gd.dir;
          if (alive && adx < 240 && ady < 80) {
            gd.state = 'alert'; gd.t = GUARD_ALERT;
            gd.face = dx >= 0 ? 1 : -1;
            SND.play('ui');
          }
        } else if (gd.state === 'alert') {
          gd.t -= dt;
          gd.face = dx >= 0 ? 1 : -1;
          if (gd.t <= 0) gd.state = 'chase';
        } else if (gd.state === 'chase') {
          gd.face = dx >= 0 ? 1 : -1;
          if (!alive) { gd.state = 'patrol'; continue; }
          if (adx > 60) {
            gd.x = clamp(gd.x + gd.face * 78 * dt, gd.minX, gd.maxX);
          }
          if (adx < 60 && ady < 60) {
            gd.state = 'windup'; gd.t = GUARD_WINDUP; gd.hitDone = false;
          }
          if (adx > 310) gd.state = 'patrol';
        } else if (gd.state === 'windup') {
          gd.t -= dt;
          if (gd.t <= 0) { gd.state = 'thrust'; gd.t = 0.22; gd.hitDone = false; SND.play('slash'); }
        } else if (gd.state === 'thrust') {
          gd.t -= dt;
          if (!gd.hitDone && alive) {
            var hx = gd.face > 0 ? gd.x + 4 : gd.x - 62;
            if (overlap(hx, gd.y - 56, 58, 48, p.px - PW, p.py - PH, PW * 2, PH)) {
              var blocking = p.block && (p.dir === -gd.face) && p.attackT <= 0;
              if (blocking) {
                gd.hitDone = true;
                gd.state = 'stagger'; gd.t = 0.95;
                SND.play('clack');
                spawnParticles(gd.face > 0 ? gd.x + 42 : gd.x - 42, gd.y - 34, '#bfe8ff', 8, 160);
                floatText(p.px, p.py - 66, '막았다!', '#aee9ff', 16);
                p.vx = -gd.face * 90;
              } else if (p.invuln <= 0) {
                gd.hitDone = true;
                damagePlayer(gd.x);
                if (G.state !== 'playing') return;
              }
            }
          }
          if (gd.t <= 0) { gd.state = 'recover'; gd.t = 0.55; }
        } else if (gd.state === 'recover') {
          gd.t -= dt;
          if (gd.t <= 0) gd.state = adx < 280 ? 'chase' : 'patrol';
        } else if (gd.state === 'stagger') {
          gd.t -= dt;
          gd.x = clamp(gd.x - gd.face * 26 * dt, gd.minX, gd.maxX);
          if (gd.t <= 0) gd.state = 'chase';
        }
        gd.x = clamp(gd.x, gd.minX, gd.maxX);
        gd.y = gd.y; /* 고정 */
      }
    }

    /* ══════════════════ 보스 (5 · 10 · 15 스테이지 대장) ══════════════════ */
    function loadBoss(def) {
      G.bossShots = [];
      if (!def) { G.boss = null; return; }
      G.boss = {
        type: def.type, name: def.name || '보스', title: def.title || '',
        x: def.x, y: def.y, minX: def.minX, maxX: def.maxX,
        hp: def.hp, maxHp: def.hp, baseCd: def.cd || 1.3,
        face: -1, state: 'sleep', t: 0, cd: def.cd || 1.3,
        phase: 1, maxPhase: def.phases || 1,
        flash: 0, hitCd: 0, dead: false, deadT: 0, clearDone: false, deadStep: 0,
        anim: rand(0, 5), invuln: 0, spd: def.spd || (def.type === 'captain' ? 86 : 60),
        pattern: '', seq: 0, hitDone: false, vx: 0, comboN: 0, comboAt: 0, ringDone: false
      };
    }

    function bossNextCd(b) {
      if (b.type === 'captain') return b.phase >= 2 ? 0.95 : 1.25;
      if (b.type === 'mage') return b.phase >= 2 ? 1.02 : 1.45;
      return [1.5, 1.15, 0.92][clamp(b.phase - 1, 0, 2)];
    }

    function bossStartTele(b, pattern, tele) {
      b.pattern = pattern; b.state = 'tele'; b.t = tele; b.hitDone = false;
    }

    function pickBossPattern(b, adx, ady) {
      b.seq++;
      if (b.type === 'captain') {
        /* 근위대장: 가까우면 연속베기·베기, 멀면 돌진 */
        if (b.seq % 3 === 0) {
          bossStartTele(b, 'dash', 0.58);          /* 3번에 한 번은 반드시 돌진 */
        } else if (adx < 108 && ady < 74) {
          bossStartTele(b, (b.seq % 2 === 0) ? 'slash' : 'combo', 0.4);
        } else {
          bossStartTele(b, 'dash', 0.58);
        }
        SND.play('ui');
      } else if (b.type === 'mage') {
        var ml = (b.phase >= 2) ? ['fire', 'shock', 'ring', 'fire', 'shock'] : ['fire', 'shock', 'ring', 'fire'];
        if (adx < 132 && ady < 84) { bossStartTele(b, 'ring', 0.52); }
        else { var mp = ml[b.seq % ml.length]; bossStartTele(b, mp, mp === 'ring' ? 0.52 : 0.5); }
        SND.play('cast');
      } else {
        /* 대재상: 페이즈마다 패턴이 늘어난다 */
        var vl;
        if (b.phase <= 1) vl = ['fire', 'shock', 'dash', 'slash'];
        else if (b.phase === 2) vl = ['fire', 'shock', 'pillar', 'dash', 'slash'];
        else vl = ['fire', 'shock', 'pillar', 'dash', 'pillar', 'shock'];
        var vp = vl[b.seq % vl.length];
        if (adx < 118 && ady < 78 && (vp === 'fire' || vp === 'pillar')) vp = 'slash';
        var teles = { fire: 0.42, shock: 0.48, pillar: 0.5, dash: 0.5, slash: 0.3 };
        bossStartTele(b, vp, teles[vp] || 0.45);
        SND.play(vp === 'fire' || vp === 'pillar' ? 'cast' : 'ui');
      }
    }

    function bossExecute(b) {
      var p = G.player, i;
      b.state = 'act'; b.hitDone = false;
      if (b.pattern === 'dash') {
        b.t = 0.52; b.vx = b.face * (b.type === 'captain' ? 560 : 520); SND.play('slash');
      } else if (b.pattern === 'slash') {
        b.t = 0.24; b.vx = 0; SND.play('slash');
      } else if (b.pattern === 'combo') {
        b.t = 0.86; b.vx = 0; b.comboN = 0; b.comboAt = 0.2; SND.play('slash');
      } else if (b.pattern === 'fire') {
        b.t = 0.32; b.vx = 0;
        var n = (b.type === 'vizier' && b.phase >= 3) ? 3 : (b.phase >= 2 ? 2 : 1);
        var spd = (b.type === 'vizier' ? 300 : 280) + (b.phase >= 3 ? 80 : (b.phase >= 2 ? 45 : 0));
        for (i = 0; i < n; i++) {
          var dyv = n > 1 ? (i - (n - 1) / 2) * 26 : 0;
          G.bossShots.push({ type: 'fire', x: b.x + b.face * 26, y: b.y - 46 + dyv, vx: b.face * spd, vy: 0, r: 15, life: 3.2, t: 0 });
        }
        SND.play('cast');
      } else if (b.pattern === 'shock') {
        b.t = 0.3; b.vx = 0;
        var dirs = (b.phase >= 2 && b.type === 'vizier') ? [-1, 1] : [b.face];
        for (i = 0; i < dirs.length; i++) {
          G.bossShots.push({ type: 'wave', x: b.x + dirs[i] * 26, y: b.y, vx: dirs[i] * (b.phase >= 3 ? 370 : 325), vy: 0, w: 40, h: 30, life: 2.4, t: 0 });
        }
        SND.play('rock');
      } else if (b.pattern === 'ring') {
        b.t = 0.3; b.vx = 0; b.ringDone = false; SND.play('cast');
      } else if (b.pattern === 'pillar') {
        b.t = 0.4; b.vx = 0;
        var cnt = b.phase >= 3 ? 3 : 2;
        for (i = 0; i < cnt; i++) {
          var px = p.px + (i === 0 ? 0 : (i === 1 ? 86 : -86));
          px = clamp(px, b.minX - 260, b.maxX + 90);
          G.bossShots.push({ type: 'pillar', x: px, y: b.y, w: 46, h: 132, vx: 0, vy: 0, life: 1.1, t: 0, warn: 0.64, hitDone: false });
        }
        SND.play('cast');
      }
    }

    function bossAct(b, dt) {
      var p = G.player;
      b.t -= dt;
      if (b.pattern === 'dash') {
        b.x = clamp(b.x + b.vx * dt, b.minX, b.maxX);
        if (!b.hitDone && Math.abs(p.px - b.x) < 42 && Math.abs(p.py - b.y) < 70) {
          b.hitDone = true;
          bossActorHit(b.x + (b.vx > 0 ? -30 : 30));
          if (G.state !== 'playing' || b.state === 'stagger') return;
        }
        if (b.t <= 0 || b.x <= b.minX + 0.5 || b.x >= b.maxX - 0.5) { b.state = 'recover'; b.t = 0.86; b.vx = 0; }
      } else if (b.pattern === 'slash') {
        if (!b.hitDone && b.t <= 0.16) {
          b.hitDone = true;
          var hx = b.face > 0 ? b.x + 2 : b.x - 66;
          if (overlap(hx, b.y - 68, 64, 62, p.px - PW, p.py - PH, PW * 2, PH)) {
            bossActorHit(b.x);
            if (G.state !== 'playing' || b.state === 'stagger') return;
          }
        }
        if (b.t <= 0) { b.state = 'recover'; b.t = 0.62; }
      } else if (b.pattern === 'combo') {
        b.comboAt -= dt;
        if (b.comboAt <= 0 && b.comboN < 3) {
          b.comboN++; b.comboAt += 0.22;
          SND.play('slash');
          b.x = clamp(b.x + b.face * 18, b.minX, b.maxX);
          var hx2 = b.face > 0 ? b.x + 2 : b.x - 66;
          if (overlap(hx2, b.y - 68, 64, 62, p.px - PW, p.py - PH, PW * 2, PH)) {
            bossActorHit(b.x);
            if (G.state !== 'playing' || b.state === 'stagger') return;
          }
        }
        if (b.t <= 0) { b.state = 'recover'; b.t = 0.8; }
      } else if (b.pattern === 'ring') {
        if (!b.ringDone && b.t <= 0.12) {
          b.ringDone = true;
          G.bossShots.push({ type: 'ringfx', x: b.x, y: b.y - 30, r: 0, maxR: 112, life: 0.34, t: 0, vx: 0, vy: 0 });
          SND.play('boom');
          if (Math.abs(p.px - b.x) < 120 && Math.abs(p.py - b.y) < 84) {
            bossActorHit(b.x);
            if (G.state !== 'playing' || b.state === 'stagger') return;
          }
        }
        if (b.t <= 0) { b.state = 'recover'; b.t = 0.72; }
      } else {
        if (b.t <= 0) { b.state = 'recover'; b.t = 0.72; }
      }
    }

    function bossActorHit(srcX) {
      var p = G.player, b = G.boss;
      if (!b || G.state !== 'playing') return;
      var facingBoss = p.dir === (b.x >= p.px ? 1 : -1);
      if (p.block && facingBoss) {
        /* 막기 성공 → 보스가 휘청(반격 기회) */
        if (b.pattern !== 'ring' || true) { b.state = 'stagger'; b.t = (b.type === 'captain' ? 1.0 : 0.72); b.vx = 0; }
        SND.play('clack');
        spawnParticles(b.x + b.face * 30, p.py - 34, '#bfe8ff', 10, 180);
        floatText(p.px, p.py - 64, '막았다!', '#aee9ff', 16);
        p.vx = (p.px >= b.x ? 1 : -1) * 70;
        return;
      }
      damagePlayer(srcX == null ? b.x : srcX);
    }

    function hitBoss() {
      var b = G.boss, p = G.player;
      if (!b || b.dead || b.hitCd > 0 || b.invuln > 0) return;
      b.hp--; b.flash = 0.18; b.hitCd = 0.22;
      SND.play('hit');
      spawnParticles(b.x + (p.px < b.x ? -22 : 22), b.y - 38, '#ffd66b', 8, 170);
      floatText(b.x, b.y - 84, '명중!', '#fff', 15);
      if (b.hp <= 0) {
        b.hp = 0; b.dead = true; b.deadT = 0; b.deadStep = 0; b.state = 'dead'; b.vx = 0;
        G.bossShots.length = 0;
        var pts = b.type === 'vizier' ? 5000 : (b.type === 'mage' ? 3000 : 2500);
        addScore(pts);
        floatText(b.x, b.y - 96, '격파 +' + pts, '#ffe27a', 19);
        SND.play('explosion');
        G.hurtFlash = 0.22;
        return;
      }
      if (b.type === 'vizier' && b.maxPhase > 1) {
        var np = b.hp > (b.maxHp * 2 / 3) ? 1 : (b.hp > (b.maxHp / 3) ? 2 : 3);
        if (np > b.phase) {
          b.phase = np;
          b.state = 'phase'; b.t = 1.0; b.invuln = 1.0; b.vx = 0;
          showBanner(np === 2 ? '🔥 대재상 각성 — 2단계!' : '💀 대재상 최후의 3단계!', 1500, 'boss');
          spawnParticles(b.x, b.y - 40, np === 2 ? '#ff9f4a' : '#c59bff', 26, 260);
          G.bossShots.push({ type: 'wave', x: b.x - 26, y: b.y, vx: -360, vy: 0, w: 40, h: 30, life: 2.2, t: 0 });
          G.bossShots.push({ type: 'wave', x: b.x + 26, y: b.y, vx: 360, vy: 0, w: 40, h: 30, life: 2.2, t: 0 });
          G.bossShots.push({ type: 'ringfx', x: b.x, y: b.y - 30, r: 0, maxR: 150, life: 0.4, t: 0, vx: 0, vy: 0 });
          SND.play('boom');
          return;
        }
      }
      if (b.type === 'mage' && b.phase === 1 && b.hp <= Math.ceil(b.maxHp / 2)) {
        b.phase = 2;
        showBanner('🔥 화염술사 폭주!', 1200, 'boss');
        spawnParticles(b.x, b.y - 40, '#ff8a4a', 16, 220);
      }
    }

    function updateBoss(dt) {
      var b = G.boss, p = G.player;
      if (!b) return;
      b.anim += dt;
      if (b.flash > 0) b.flash -= dt;
      if (b.hitCd > 0) b.hitCd -= dt;
      if (b.invuln > 0) b.invuln -= dt;
      if (b.dead) {
        b.deadT += dt;
        if (!b.clearDone) {
          var marks = b.type === 'vizier' ? [0.16, 0.4, 0.64, 0.9, 1.16] : [0.2, 0.55, 0.9];
          for (var mi = 0; mi < marks.length; mi++) {
            if (b.deadStep <= mi && b.deadT >= marks[mi]) {
              b.deadStep = mi + 1;
              spawnParticles(b.x + rand(-28, 28), b.y - rand(20, 76), mi % 2 ? '#ffe27a' : '#ff8a4a', 16, 250);
              spawnParticles(b.x + rand(-20, 20), b.y - rand(20, 60), '#fff3c0', 8, 190);
              SND.play('rock');
            }
          }
          var doneT = b.type === 'vizier' ? 1.62 : 1.08;
          if (b.deadT >= doneT) {
            b.clearDone = true;
            if (G.exitLocked) { showBanner('💥 ' + b.name + ' 격파!', 1500, 'clear'); unlockExit(b.name); }
            else { showBanner('💥 ' + b.name + ' 격파!', 1500, 'clear'); stageClear(); }
          }
        }
        return;
      }
      if (G.state !== 'playing') return;
      if (b.state === 'sleep') {
        if (Math.abs(p.px - b.x) < 480 && Math.abs(p.py - b.y) < 120) {
          b.state = 'idle'; b.cd = 0.85;
          showBanner('⚔️ ' + b.name + ' 등장!', 1400, 'boss');
          SND.play('alert');
          spawnParticles(b.x, b.y - 40, '#ffe27a', 14, 220);
        }
        return;
      }
      var dx = p.px - b.x, adx = Math.abs(dx), ady = Math.abs(p.py - b.y);
      if (b.state !== 'act' && b.state !== 'stagger' && b.state !== 'phase') b.face = dx >= 0 ? 1 : -1;
      if (b.state === 'idle') {
        if (b.type === 'captain') {
          if (adx > 94 && ady < 84) b.x = clamp(b.x + b.face * b.spd * dt, b.minX, b.maxX);
        } else {
          if (adx < 150 && ady < 90) b.x = clamp(b.x - b.face * b.spd * dt, b.minX, b.maxX);
          else if (adx > 340) b.x = clamp(b.x + b.face * b.spd * 0.8 * dt, b.minX, b.maxX);
        }
        b.cd -= dt;
        if (b.cd <= 0) pickBossPattern(b, adx, ady);
      } else if (b.state === 'tele') {
        b.t -= dt;
        if (b.t <= 0) bossExecute(b);
      } else if (b.state === 'act') {
        bossAct(b, dt);
      } else if (b.state === 'recover') {
        b.t -= dt;
        if (b.t <= 0) { b.state = 'idle'; b.cd = bossNextCd(b); }
      } else if (b.state === 'stagger') {
        b.t -= dt;
        if (b.t <= 0) { b.state = 'idle'; b.cd = Math.min(0.7, bossNextCd(b)); }
      } else if (b.state === 'phase') {
        b.t -= dt;
        if (b.t <= 0) { b.state = 'idle'; b.cd = 0.9; }
      }
      b.x = clamp(b.x, b.minX, b.maxX);
    }

    function updateBossShots(dt) {
      var p = G.player;
      for (var i = G.bossShots.length - 1; i >= 0; i--) {
        var s = G.bossShots[i];
        s.t += dt; s.life -= dt;
        if (s.life <= 0) { G.bossShots.splice(i, 1); continue; }
        if (s.type === 'fire') {
          s.x += s.vx * dt;
          if (G.state === 'playing' && p.invuln <= 0) {
            var cx = clamp(s.x, p.px - PW, p.px + PW), cy = clamp(s.y, p.py - PH, p.py);
            var ddx = s.x - cx, ddy = s.y - cy;
            if (ddx * ddx + ddy * ddy < (s.r + 4) * (s.r + 4)) {
              if (p.block && p.dir === (s.vx > 0 ? -1 : 1)) {
                spawnParticles(s.x, s.y, '#bfe8ff', 8, 160);
                SND.play('clack');
                floatText(p.px, p.py - 64, '막았다!', '#aee9ff', 16);
              } else {
                damagePlayer(s.x - s.vx * 0.08);
              }
              G.bossShots.splice(i, 1);
              if (G.state !== 'playing') return;
              continue;
            }
          }
          if (s.x < -60 || s.x > G.level.w + 60) G.bossShots.splice(i, 1);
        } else if (s.type === 'wave') {
          s.x += s.vx * dt;
          if (G.state === 'playing' && p.invuln <= 0) {
            if (overlap(p.px - PW + 2, p.py - 26, PW * 2 - 4, 26, s.x - s.w / 2, s.y - s.h, s.w, s.h)) {
              damagePlayer(p.px + (s.vx > 0 ? 30 : -30));
              if (G.state !== 'playing') return;
            }
          }
          if (s.x < -90 || s.x > G.level.w + 90) G.bossShots.splice(i, 1);
        } else if (s.type === 'pillar') {
          if (!s.hitDone && s.t >= s.warn) {
            s.hitDone = true;
            SND.play('rock');
            spawnParticles(s.x, s.y - 24, '#ffb347', 16, 220);
            if (G.state === 'playing' && p.invuln <= 0 && Math.abs(p.px - s.x) < s.w / 2 + PW && p.py > s.y - s.h) {
              var fb = G.boss && (p.dir === (G.boss.x >= p.px ? 1 : -1));
              if (p.block && fb) { floatText(p.px, p.py - 64, '막았다!', '#aee9ff', 16); SND.play('clack'); spawnParticles(p.px, p.py - 30, '#bfe8ff', 8, 160); }
              else damagePlayer(s.x);
              if (G.state !== 'playing') return;
            }
          }
        }
      }
    }

    /* ── 보스 그리기 ── */
    function drawBossShots(g, t) {
      for (var i = 0; i < G.bossShots.length; i++) {
        var s = G.bossShots[i];
        if (s.type === 'fire') {
          var fr = s.r;
          var fg = g.createRadialGradient(s.x, s.y, 2, s.x, s.y, fr * 1.9);
          fg.addColorStop(0, 'rgba(255,250,220,.95)'); fg.addColorStop(0.35, 'rgba(255,190,60,.9)'); fg.addColorStop(0.7, 'rgba(255,110,40,.55)'); fg.addColorStop(1, 'rgba(255,90,30,0)');
          g.fillStyle = fg; circle(g, s.x, s.y, fr * 1.9); g.fill();
          g.fillStyle = 'rgba(255,150,60,.45)';
          ellipse(g, s.x - (s.vx > 0 ? 1 : -1) * fr * 1.2, s.y, fr * 1.25, fr * 0.55, 0); g.fill();
          g.fillStyle = '#fff6c8'; circle(g, s.x, s.y, fr * 0.42); g.fill();
        } else if (s.type === 'wave') {
          for (var k = 0; k < 5; k++) {
            var wx = s.x + (s.vx > 0 ? -1 : 1) * k * 9;
            var hh = s.h * (1 - k * 0.16) * (0.85 + 0.15 * Math.sin(t * 22 + k * 1.4 + s.t * 10));
            var wg = g.createLinearGradient(0, s.y - hh, 0, s.y);
            wg.addColorStop(0, 'rgba(255,230,120,.9)'); wg.addColorStop(0.5, 'rgba(255,140,50,.85)'); wg.addColorStop(1, 'rgba(200,60,30,.75)');
            g.fillStyle = wg;
            g.beginPath();
            g.moveTo(wx - s.w * 0.42, s.y);
            g.quadraticCurveTo(wx - s.w * 0.25, s.y - hh, wx, s.y - hh * 1.05);
            g.quadraticCurveTo(wx + s.w * 0.25, s.y - hh, wx + s.w * 0.42, s.y);
            g.closePath(); g.fill();
          }
        } else if (s.type === 'pillar') {
          var pk = clamp(s.t / s.warn, 0, 1);
          if (!s.hitDone) {
            g.save();
            g.globalAlpha = 0.55 + 0.35 * Math.sin(t * 26);
            g.strokeStyle = '#ffb347'; g.lineWidth = 3;
            ellipse(g, s.x, s.y - 4, s.w * 0.62, 12, 0); g.stroke();
            var pgd = g.createLinearGradient(0, s.y - s.h, 0, s.y);
            pgd.addColorStop(0, 'rgba(255,150,60,0)'); pgd.addColorStop(1, 'rgba(255,150,60,' + (0.18 + 0.3 * pk) + ')');
            g.fillStyle = pgd; rr(g, s.x - s.w * 0.3, s.y - s.h, s.w * 0.6, s.h, 10); g.fill();
            g.restore();
          } else {
            var bk = clamp((s.t - s.warn) / 0.3, 0, 1);
            var bg2 = g.createLinearGradient(0, s.y - s.h, 0, s.y);
            bg2.addColorStop(0, 'rgba(255,240,170,.2)'); bg2.addColorStop(0.5, 'rgba(255,170,60,.9)'); bg2.addColorStop(1, 'rgba(255,110,40,.95)');
            g.fillStyle = bg2;
            rr(g, s.x - s.w / 2 * (1 - bk * 0.4), s.y - s.h, s.w * (1 - bk * 0.4), s.h, 16); g.fill();
            g.fillStyle = 'rgba(255,250,220,.85)';
            rr(g, s.x - s.w * 0.16, s.y - s.h * 0.75, s.w * 0.32, s.h * 0.7, 10); g.fill();
          }
        } else if (s.type === 'ringfx') {
          var rk = clamp(s.t / s.life, 0, 1);
          g.save();
          g.globalAlpha = (1 - rk) * 0.85;
          g.strokeStyle = '#ffd07a'; g.lineWidth = 8 * (1 - rk) + 2;
          circle(g, s.x, s.y, s.maxR * (0.25 + rk * 0.9)); g.stroke();
          g.restore();
        }
      }
    }

    function drawBoss(g, t) {
      var b = G.boss;
      if (!b) return;
      if (b.dead && b.deadT > 1.5) return;
      var deadFade = b.dead ? Math.max(0, 1 - b.deadT / 1.45) : 1;
      g.save();
      g.translate(b.x, b.y);
      /* 그림자 */
      g.fillStyle = 'rgba(20,8,20,.32)';
      ellipse(g, 0, 2, b.type === 'vizier' ? 30 : 24, 7, 0); g.fill();
      g.globalAlpha = deadFade;
      if (b.flash > 0 && Math.floor(b.flash * 30) % 2 === 0) g.globalAlpha *= 0.55;
      if (b.state === 'tele') g.translate(Math.sin(t * 70) * 1.6, 0);
      if (b.dead) { g.translate(0, Math.sin(b.deadT * 40) * 3); g.rotate(Math.sin(b.deadT * 30) * 0.06); }

      if (b.type === 'captain') {
        /* 근위대장: 붉은 갑옷 · 망토 · 큰 곡도 · 투구 깃털 */
        g.save();
        g.scale(b.face * 1.34, 1.34);
        var OL = '#3a1414';
        var step = (b.state === 'idle') ? Math.sin(b.anim * 10) * 0.5 : 0;
        var bob = Math.sin(t * 3 + 1) * 0.8;
        g.translate(0, bob);
        /* 망토 */
        g.fillStyle = '#8f1f3a'; g.strokeStyle = OL; g.lineWidth = 2.2;
        g.beginPath(); g.moveTo(-12, -44); g.quadraticCurveTo(-26 - Math.abs(step) * 4, -26, -20, -6); g.lineTo(-6, -14); g.lineTo(-4, -44); g.closePath(); g.fill(); g.stroke();
        /* 다리 */
        drawLimb(g, -4, -24, -8 - step * 7, -2, 8.5, '#3a2440', OL);
        drawLimb(g, 4, -24, 7 + step * 7, -2, 8.5, '#3a2440', OL);
        g.fillStyle = '#4a2c18'; ellipse(g, -8 - step * 7, -2, 7.5, 4.2, 0); g.fill(); g.strokeStyle = OL; g.lineWidth = 2; g.stroke();
        ellipse(g, 7 + step * 7, -2, 7.5, 4.2, 0); g.fill(); g.stroke();
        /* 몸통 갑옷 */
        var cg = g.createLinearGradient(0, -52, 0, -20);
        cg.addColorStop(0, '#d85a4a'); cg.addColorStop(1, '#8e2233');
        g.fillStyle = cg; g.strokeStyle = OL; g.lineWidth = 2.4;
        rr(g, -11, -52, 22, 30, 10); g.fill(); g.stroke();
        g.fillStyle = '#ffd66b'; rr(g, -11, -32, 22, 6, 3); g.fill();
        g.fillStyle = '#ffe9a0'; drawStarShape(g, 0, -41, 5.5, 2.4, 5); g.fill();
        /* 머리 + 투구 */
        g.fillStyle = '#e8b184'; g.strokeStyle = OL; g.lineWidth = 2.4;
        circle(g, 1, -60, 10.5); g.fill(); g.stroke();
        g.fillStyle = '#c9a23c'; g.strokeStyle = '#6a4a10'; g.lineWidth = 2.2;
        g.beginPath(); g.arc(1, -62, 11, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
        rr(g, -9, -63, 20, 4.5, 2); g.fillStyle = '#ffe07a'; g.fill();
        /* 깃털 */
        g.fillStyle = '#ff5a6a'; g.strokeStyle = '#7a1c2a'; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(-1, -72); g.quadraticCurveTo(-6 - Math.sin(t * 5) * 1.5, -84, -12, -80); g.quadraticCurveTo(-6, -76, 2, -71); g.closePath(); g.fill(); g.stroke();
        /* 눈빛 */
        g.fillStyle = '#2a1212'; circle(g, 5, -59, 2); g.fill();
        g.strokeStyle = '#3a1414'; g.lineWidth = 2.2; g.lineCap = 'round';
        g.beginPath(); g.moveTo(1, -64); g.lineTo(9, -62); g.stroke();
        /* 팔 + 큰 곡도 */
        var armX = 11, armY = -44, sw = 1.1;
        if (b.state === 'tele') { sw = 0.2; armX = 2; armY = -56; }
        else if (b.state === 'act' || b.state === 'recover') { sw = (b.pattern === 'dash') ? 0.0 : 0.15; armX = 16; armY = -40; }
        else if (b.state === 'stagger') { sw = 1.7; armX = 6; armY = -36; }
        drawLimb(g, 5, -47, armX, armY, 7.5, '#e8b184', OL);
        drawScimitar(g, armX, armY, sw, 1.25, b.state === 'tele' ? '#fff3b0' : null);
        g.restore();
      } else if (b.type === 'mage') {
        /* 사막 화염술사: 떠다니는 로브 · 불꽃 지팡이 */
        var fl = Math.sin(t * 3.2) * 4;
        g.save();
        g.translate(0, -10 + fl);
        g.scale(b.face * 1.22, 1.22);
        var OL2 = '#3a1a10';
        /* 로브 */
        var rg = g.createLinearGradient(0, -52, 0, 4);
        rg.addColorStop(0, '#ff9f3c'); rg.addColorStop(0.5, '#d84a2a'); rg.addColorStop(1, '#6a1f2a');
        g.fillStyle = rg; g.strokeStyle = OL2; g.lineWidth = 2.4;
        g.beginPath(); g.moveTo(-14, 4); g.quadraticCurveTo(-18, -30, -9, -48); g.lineTo(9, -48); g.quadraticCurveTo(18, -30, 14, 4); g.quadraticCurveTo(0, 12, -14, 4); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#ffd66b'; rr(g, -11, -26, 22, 5, 2.5); g.fill();
        /* 두건 + 얼굴 */
        g.fillStyle = '#8a2a2a'; g.strokeStyle = OL2; g.lineWidth = 2.2;
        ellipse(g, 0, -56, 13, 12, 0); g.fill(); g.stroke();
        g.fillStyle = '#1a0c14'; ellipse(g, 2, -55, 8.5, 8, 0); g.fill();
        g.fillStyle = '#ffe27a'; circle(g, 4, -56, 2.2); g.fill(); circle(g, -2, -56, 2.2); g.fill();
        /* 지팡이 + 불꽃 구슬 */
        var orbGlow = (b.state === 'tele' || b.state === 'act') ? 1 : 0.5;
        g.strokeStyle = '#5a3a1a'; g.lineWidth = 4.5; g.lineCap = 'round';
        g.beginPath(); g.moveTo(14, 2); g.lineTo(18, -58); g.stroke();
        var og = g.createRadialGradient(18, -64, 2, 18, -64, 22 + orbGlow * 8);
        og.addColorStop(0, 'rgba(255,250,210,.95)'); og.addColorStop(0.4, 'rgba(255,180,60,.8)'); og.addColorStop(1, 'rgba(255,110,40,0)');
        g.fillStyle = og; circle(g, 18, -64, 22 + orbGlow * 8); g.fill();
        g.fillStyle = '#ffe27a'; circle(g, 18, -64, 6 + orbGlow * 2); g.fill();
        g.restore();
        g.globalAlpha = deadFade;
      } else {
        /* 대재상: 보랏빛 예복 · 황금 관 · 양손의 마법 구슬 · 페이즈 오라 */
        var fl2 = Math.sin(t * 2.6) * 3;
        g.save();
        g.translate(0, -8 + fl2);
        /* 페이즈 오라 */
        var auraR = 56 + b.phase * 8 + Math.sin(t * 5) * 4;
        var ag = g.createRadialGradient(0, -40, 10, 0, -40, auraR);
        if (b.phase === 1) { ag.addColorStop(0, 'rgba(160,110,255,.30)'); ag.addColorStop(1, 'rgba(120,80,220,0)'); }
        else if (b.phase === 2) { ag.addColorStop(0, 'rgba(255,150,70,.34)'); ag.addColorStop(1, 'rgba(255,110,50,0)'); }
        else { ag.addColorStop(0, 'rgba(255,90,200,.38)'); ag.addColorStop(1, 'rgba(200,60,220,0)'); }
        g.fillStyle = ag; circle(g, 0, -40, auraR); g.fill();
        g.scale(b.face * 1.2, 1.2);
        var OL3 = '#1c0e28';
        /* 망토 */
        g.fillStyle = '#3a1f6a'; g.strokeStyle = OL3; g.lineWidth = 2.2;
        g.beginPath(); g.moveTo(-12, -48); g.quadraticCurveTo(-30, -20, -22, 6); g.lineTo(-8, -8); g.lineTo(-4, -48); g.closePath(); g.fill(); g.stroke();
        /* 로브 */
        var vg = g.createLinearGradient(0, -54, 0, 8);
        vg.addColorStop(0, '#8a4ee0'); vg.addColorStop(0.55, '#5a2aa8'); vg.addColorStop(1, '#2a1450');
        g.fillStyle = vg; g.strokeStyle = OL3; g.lineWidth = 2.4;
        g.beginPath(); g.moveTo(-15, 8); g.quadraticCurveTo(-20, -30, -9, -52); g.lineTo(9, -52); g.quadraticCurveTo(20, -30, 15, 8); g.quadraticCurveTo(0, 15, -15, 8); g.closePath(); g.fill(); g.stroke();
        /* 금장 띠 */
        g.fillStyle = '#ffd66b'; rr(g, -12, -30, 24, 5.5, 2.7); g.fill();
        rr(g, -2.5, -52, 5, 40, 2.5); g.fill();
        /* 머리 · 수염 · 왕관 */
        g.fillStyle = '#e8c0a0'; g.strokeStyle = OL3; g.lineWidth = 2.2;
        circle(g, 1, -62, 10.5); g.fill(); g.stroke();
        g.fillStyle = '#e8e8f0'; g.beginPath(); g.moveTo(-6, -56); g.quadraticCurveTo(1, -40, 9, -56); g.closePath(); g.fill();
        g.fillStyle = '#ffd66b'; g.strokeStyle = '#7a5410'; g.lineWidth = 1.8;
        g.beginPath(); g.moveTo(-10, -68); g.lineTo(-10, -78); g.lineTo(-5, -72); g.lineTo(1, -82); g.lineTo(7, -72); g.lineTo(12, -78); g.lineTo(12, -68); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = b.phase >= 3 ? '#ff7ad0' : (b.phase === 2 ? '#ffb347' : '#7be0ff'); circle(g, 1, -72, 2.6); g.fill();
        /* 눈 */
        g.fillStyle = b.phase >= 2 ? '#ff5a4a' : '#7be0ff'; circle(g, 5, -62, 2); g.fill();
        /* 양손 마법 구슬 */
        var orbC = b.phase >= 3 ? '#ff7ad0' : (b.phase === 2 ? '#ffb347' : '#b49bff');
        var ogl = (b.state === 'tele' || b.state === 'act') ? 1 : 0.45;
        for (var hd = 0; hd < 2; hd++) {
          var hx3 = hd ? 19 : -17, hy3 = -44;
          drawLimb(g, hd ? 7 : -6, -48, hx3, hy3, 6, '#8a4ee0', OL3);
          var og3 = g.createRadialGradient(hx3, hy3, 1, hx3, hy3, 13 + ogl * 7);
          og3.addColorStop(0, 'rgba(255,250,230,.95)'); og3.addColorStop(0.5, orbC); og3.addColorStop(1, 'rgba(120,90,220,0)');
          g.fillStyle = og3; circle(g, hx3, hy3, 13 + ogl * 7); g.fill();
          g.fillStyle = '#fff6d8'; circle(g, hx3, hy3, 3.5 + ogl * 1.5); g.fill();
        }
        g.restore();
        g.globalAlpha = deadFade;
      }
      g.restore();

      /* 머리 위 상태 표시 (월드 좌표) */
      if (!b.dead) {
        g.save();
        g.translate(b.x, b.y);
        if (b.state === 'tele') {
          g.font = '900 26px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.lineWidth = 6; g.strokeStyle = '#2a0c10'; g.lineJoin = 'round';
          g.strokeText('!', 0, -112); g.fillStyle = '#ffd23d'; g.fillText('!', 0, -112);
        } else if (b.state === 'stagger') {
          g.font = '900 20px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.lineWidth = 4.5; g.strokeStyle = '#101a30'; g.lineJoin = 'round';
          g.strokeText('★', 0, -110); g.fillStyle = '#bfe8ff'; g.fillText('★', 0, -110);
        }
        g.restore();
      }
    }

    function drawBossBar(g, t) {
      var b = G.boss;
      if (!b || G.state === 'ready') return;
      if (b.state === 'sleep' && !b.dead) return;
      if (b.dead && b.clearDone) return;
      var viz = b.type === 'vizier';
      var bw = viz ? 470 : 390, bh = viz ? 20 : 16;
      var bx = W / 2 - bw / 2, by = 12;
      var ratio = clamp(b.hp / b.maxHp, 0, 1);
      var shk = (b.state === 'tele' || b.dead) ? Math.sin(t * 80) * 1.2 : 0;
      g.save();
      g.translate(shk, 0);
      /* 뒤 배너 */
      rr(g, bx - 22, by - 10, bw + 44, bh + 40, 16);
      g.fillStyle = viz ? 'rgba(30,10,44,.72)' : 'rgba(24,10,18,.66)'; g.fill();
      /* 프레임 */
      rr(g, bx - 5, by - 5, bw + 10, bh + 10, (bh + 10) / 2);
      g.fillStyle = 'rgba(20,8,20,.9)'; g.fill();
      g.lineWidth = viz ? 3.4 : 2.8; g.strokeStyle = viz ? '#ffd66b' : (b.type === 'mage' ? '#ffab5a' : '#d99a62'); g.stroke();
      /* 체력 채움 */
      if (ratio > 0) {
        var grd = g.createLinearGradient(bx, 0, bx + bw, 0);
        if (viz) { grd.addColorStop(0, '#6a3fe0'); grd.addColorStop(0.5, '#d84aa8'); grd.addColorStop(1, '#ffd66b'); }
        else if (b.type === 'mage') { grd.addColorStop(0, '#ff7a2e'); grd.addColorStop(1, '#ffd05a'); }
        else { grd.addColorStop(0, '#c8304a'); grd.addColorStop(1, '#ff8a5a'); }
        g.fillStyle = grd;
        var fw = Math.max(bh, bw * ratio);
        rr(g, bx, by, fw, bh, bh / 2); g.fill();
        g.fillStyle = 'rgba(255,255,255,.28)';
        rr(g, bx + 4, by + 3, Math.max(4, fw - 8), bh * 0.3, bh * 0.15); g.fill();
        /* 현재 체력 지점 반짝임 */
        g.fillStyle = 'rgba(255,255,255,' + (0.5 + 0.4 * Math.sin(t * 7)) + ')';
        circle(g, bx + fw - bh * 0.4, by + bh / 2, 3.2); g.fill();
        if (b.flash > 0) {
          g.fillStyle = 'rgba(255,255,255,' + (0.6 * Math.min(1, b.flash / 0.18)) + ')';
          rr(g, bx, by, fw, bh, bh / 2); g.fill();
        }
      }
      /* 다중 페이즈 구분선 (대재상) */
      if (b.maxPhase > 1) {
        for (var pi = 1; pi < b.maxPhase; pi++) {
          var px2 = bx + bw * pi / b.maxPhase;
          g.strokeStyle = 'rgba(16,6,26,.9)'; g.lineWidth = 3.5;
          g.beginPath(); g.moveTo(px2, by); g.lineTo(px2, by + bh); g.stroke();
          drawStarShape(g, px2, by + bh / 2, 7, 3, 4);
          g.fillStyle = b.phase > pi ? '#ff8a5a' : '#fff3c4'; g.fill();
        }
        /* 장식 별 (양 끝) */
        drawStarShape(g, bx - 14, by + bh / 2, 9, 4, 4); g.fillStyle = '#ffd66b'; g.fill();
        drawStarShape(g, bx + bw + 14, by + bh / 2, 9, 4, 4); g.fill();
      }
      /* 이름 */
      g.font = '900 ' + (viz ? 18 : 15) + 'px ' + FONT;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 5; g.strokeStyle = 'rgba(22,6,18,.92)'; g.lineJoin = 'round';
      var nm = (b.title ? b.title + ' · ' : '') + b.name + (b.maxPhase > 1 ? '  ' + b.phase + '단계' : '');
      g.strokeText(nm, W / 2, by + bh + 15);
      g.fillStyle = viz ? '#ffe27a' : '#ffeccc'; g.fillText(nm, W / 2, by + bh + 15);
      g.restore();
    }

    function unlockExit(bossName) {
      if (!G.exitLocked) return;
      G.exitLocked = false;
      var ex = G.level.exit;
      if (ex) {
        var cx = ex.x + ex.w / 2, cy = ex.y - ex.h / 2;
        spawnParticles(cx, cy, '#ffe27a', 26, 260);
        spawnParticles(cx, cy, '#fff6c8', 14, 190);
      }
      SND.play('rock'); SND.play('open'); SND.play('flag');
      showBanner('🔓 ' + (bossName || '보스') + ' 격파!\n철문 탈출구가 열렸어요!', 2100, 'clear');
      G.hurtFlash = 0;
    }

    function updateExit() {
      var p = G.player, ex = G.level.exit;
      if (!ex) return;
      var dx = Math.abs(p.px - (ex.x + ex.w / 2));
      if (G.exitLocked) {
        if (p.onGround && Math.abs(p.py - ex.y) < 8 && dx < ex.w / 2 + 22 && G.exitHintT <= 0) {
          G.exitHintT = 2.4;
          showBanner('🔒 철문이 잠겨 있어요!\n보스를 처치하면 열립니다', 1500, 'boss');
          SND.play('tick');
        }
        return;
      }
      if (p.onGround && Math.abs(p.py - ex.y) < 8 && dx < ex.w / 2 + 6) {
        stageClear();
      }
    }

    /* ── dp4 기믹: 화살 발사기 · 천장 낙석 · 화염구 ─────── */
    function updateTraps(dt) {
      var p = G.player, i;
      if (G.exitHintT > 0) G.exitHintT -= dt;
      /* 타이밍 화살 발사기 */
      for (i = 0; i < G.darts.length; i++) {
        var da = G.darts[i];
        da.timer -= dt;
        da.anim = Math.max(0, da.anim - dt * 5);
        da.tele = da.timer < DART_WARN ? 1 : 0;
        if (da.timer <= 0) {
          da.timer += da.interval;
          da.anim = 1;
          G.trapShots.push({ type: 'arrow', x: da.x + da.dir * 22, y: da.y - 34, vx: da.dir * da.spd, vy: 0, life: da.range / da.spd, r: 6, t: 0 });
          SND.play('arrow');
        }
      }
      /* 천장 낙석 */
      for (i = 0; i < G.rocks.length; i++) {
        var rk = G.rocks[i];
        if (rk.state === 'idle') {
          if (G.state === 'playing' && Math.abs(p.px - rk.x) < rk.trig && p.py > rk.y + 24 && p.py <= rk.floorY + 6) {
            rk.state = 'warn'; rk.t = rk.delay; rk.shake = 0;
            SND.play('click');
          }
        } else if (rk.state === 'warn') {
          rk.t -= dt; rk.shake += dt;
          if (rk.t <= 0) {
            rk.state = 'fall'; rk.vy = 60; rk.ry = rk.y;
            SND.play('rock');
          }
        } else if (rk.state === 'fall') {
          rk.vy += 1500 * dt;
          rk.ry += rk.vy * dt;
          if (G.state === 'playing' && p.invuln <= 0) {
            var rcy = rk.ry + 14;
            var rcx = clamp(rk.x, p.px - PW, p.px + PW), rccy = clamp(rcy, p.py - PH, p.py);
            var rdx = rk.x - rcx, rdy = rcy - rccy;
            if (rdx * rdx + rdy * rdy < 18 * 18) {
              damagePlayer(rk.x);
            }
          }
          if (rk.ry + 28 >= rk.floorY) {
            rk.state = 'broken'; rk.t = rk.cd; rk.ry = rk.floorY;
            spawnParticles(rk.x, rk.floorY - 8, '#b07646', 12, 170);
            spawnParticles(rk.x, rk.floorY - 8, '#e0b088', 8, 130);
            SND.play('rock');
          }
        } else if (rk.state === 'broken') {
          rk.t -= dt;
          if (rk.t <= 0) { rk.state = 'idle'; rk.t = 0; }
        }
      }
      /* 주기적 화염구 굴리기 */
      for (i = 0; i < G.fireballs.length; i++) {
        var fb = G.fireballs[i];
        fb.timer -= dt;
        fb.anim = Math.max(0, fb.anim - dt * 5);
        fb.tele = fb.timer < 0.55 ? 1 : 0;
        if (fb.timer <= 0) {
          fb.timer += fb.interval;
          fb.anim = 1;
          G.trapShots.push({ type: 'fireball', x: fb.x + fb.dir * 20, y: fb.y - 18, vx: fb.dir * fb.spd, vy: 0, life: fb.dist / fb.spd, r: 15, t: 0 });
          SND.play('cannon');
        }
      }
    }

    function updateTrapShots(dt) {
      var p = G.player, i;
      for (i = G.trapShots.length - 1; i >= 0; i--) {
        var s = G.trapShots[i];
        s.t += dt; s.life -= dt;
        s.x += s.vx * dt;
        if (s.type === 'arrow') {
          if (G.state === 'playing' && p.invuln <= 0 && overlap(s.x - 10, s.y - 5, 20, 10, p.px - PW, p.py - PH, PW * 2, PH)) {
            if (p.block && p.dir === (s.vx > 0 ? -1 : 1)) {
              spawnParticles(s.x, s.y, '#bfe8ff', 8, 160);
              SND.play('clack');
              floatText(p.px, p.py - 64, '막았다!', '#aee9ff', 16);
            } else {
              damagePlayer(s.x - s.vx * 0.05);
            }
            G.trapShots.splice(i, 1);
            if (G.state !== 'playing') return;
            continue;
          }
        } else if (s.type === 'fireball') {
          if (Math.random() < dt * 30) spawnParticles(s.x - Math.sign(s.vx) * 8, s.y + rand(-6, 6), '#ff9f4a', 1, 60, -60);
          if (G.state === 'playing' && p.invuln <= 0) {
            var cx = clamp(s.x, p.px - PW, p.px + PW), cy = clamp(s.y, p.py - PH, p.py);
            var ddx = s.x - cx, ddy = s.y - cy;
            if (ddx * ddx + ddy * ddy < (s.r + 3) * (s.r + 3)) {
              if (p.block && p.dir === (s.vx > 0 ? -1 : 1)) {
                spawnParticles(s.x, s.y, '#bfe8ff', 10, 180);
                spawnParticles(s.x, s.y, '#ffb347', 8, 130);
                SND.play('clack');
                floatText(p.px, p.py - 64, '막았다!', '#aee9ff', 16);
              } else {
                damagePlayer(s.x - s.vx * 0.05);
              }
              G.trapShots.splice(i, 1);
              if (G.state !== 'playing') return;
              continue;
            }
          }
        }
        if (s.life <= 0 || s.x < -60 || s.x > G.level.w + 60) {
          if (s.type === 'fireball') spawnParticles(s.x, s.y, '#ff9f4a', 6, 110, 120);
          G.trapShots.splice(i, 1);
        }
      }
    }

    function updateClear(dt) {
      if (G.bannerT > 0) { G.bannerT -= dt; if (G.bannerT <= 0) hideBanner(); }
      if (G.hurtFlash > 0) G.hurtFlash -= dt;
      updateFx(dt);
      G.clearT -= dt;
      if (G.clearT <= 0) {
        if (G.stageIdx + 1 < STAGES.length) {
          G.stageStartScore = G.score;
          loadStage(G.stageIdx + 1);
        } else winGame();
      }
    }

    function updateFx(dt) {
      var i;
      for (i = G.particles.length - 1; i >= 0; i--) {
        var pt = G.particles[i];
        pt.life -= dt;
        if (pt.life <= 0) { G.particles.splice(i, 1); continue; }
        pt.vy += (pt.grav || 0) * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
      }
      for (i = G.texts.length - 1; i >= 0; i--) {
        var tx = G.texts[i];
        tx.life -= dt;
        if (tx.life <= 0) { G.texts.splice(i, 1); continue; }
        tx.y -= 32 * dt;
      }
    }

    /* ══════════════════════ 렌더링 ══════════════════════ */
    function render() {
      var g = ctx;
      var theme = G.level ? G.level.theme : 0;
      drawBackground(g, theme, G.camX, G.ambT);
      g.save();
      g.translate(-Math.round(G.camX), 0);
      drawWorldDecor(g, theme, G.ambT);
      drawSolids(g, theme, G.ambT);
      drawLadders(g, G.ambT);
      drawSprings(g, G.ambT);
      drawSpikes(g, G.ambT);
      drawGates(g, G.ambT);
      drawSwitches(g, G.ambT);
      drawGems(g, G.ambT);
      drawPotion(g, theme, G.ambT);
      drawBlades(g, theme, G.ambT);
      drawTraps(g, G.ambT);
      drawExit(g, G.ambT);
      drawGuards(g, G.ambT);
      drawBossShots(g, G.ambT);
      drawBoss(g, G.ambT);
      drawPrince(g, G.ambT);
      drawParticles(g);
      drawTexts(g);
      g.restore();

      /* 가장자리 부드러운 비네트 */
      var vg = g.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 0.95);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(16,6,26,.42)');
      g.fillStyle = vg; g.fillRect(0, 0, W, H);
      if (G.hurtFlash > 0) {
        g.fillStyle = 'rgba(255,50,80,' + (0.3 * Math.max(0, G.hurtFlash / 0.32)) + ')';
        g.fillRect(0, 0, W, H);
      }
      if (G.state === 'ready') {
        g.fillStyle = 'rgba(28,12,38,.3)';
        g.fillRect(0, 0, W, H);
      }
      drawBossBar(g, G.ambT);
    }

    /* ── 배경 ─────────────────────────────────────── */
    function drawStars(g, t, n, maxY) {
      for (var i = 0; i < n; i++) {
        var sx = (i * 131 + 23) % W;
        var sy = (i * 53 + 9) % (maxY || 170);
        var tw = 0.5 + 0.45 * Math.sin(t * 2.1 + i * 1.3);
        g.fillStyle = 'rgba(255,246,220,' + (0.3 + tw * 0.45) + ')';
        circle(g, sx, sy, 1.1 + tw * 1.2); g.fill();
      }
    }
    function drawDunes(g, offset, baseY, col, amp, freq, phase) {
      g.save();
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(0, H);
      g.lineTo(0, baseY + Math.sin(offset * freq + phase) * amp);
      for (var x = 0; x <= W; x += 16) {
        var y = baseY + Math.sin((x + offset) * freq + phase) * amp + Math.sin((x + offset) * freq * 2.3 + 1.2) * amp * 0.28;
        g.lineTo(x, y);
      }
      g.lineTo(W, H); g.closePath(); g.fill();
      g.restore();
    }
    function drawPalaceSil(g, offset, t) {
      var step = 380;
      var off = -(offset % step);
      for (var x = off - step; x < W + step; x += step) {
        g.save();
        g.fillStyle = 'rgba(91,53,102,.72)';
        /* 큰 돔 탑 */
        rr(g, x + 96, 250, 74, 210, 8); g.fill();
        ellipse(g, x + 133, 250, 44, 46, 0); g.fill();
        g.beginPath(); g.moveTo(x + 131, 208); g.lineTo(x + 133, 172); g.lineTo(x + 136, 208); g.closePath(); g.fill();
        circle(g, x + 133, 172, 5); g.fill();
        /* 작은 탑 */
        rr(g, x + 190, 300, 40, 160, 8); g.fill();
        ellipse(g, x + 210, 300, 24, 26, 0); g.fill();
        g.beginPath(); g.moveTo(x + 209, 276); g.lineTo(x + 210, 252); g.lineTo(x + 212, 276); g.closePath(); g.fill();
        /* 초승달 */
        g.fillStyle = 'rgba(255,238,180,.82)';
        circle(g, x + 134, 244, 12); g.fill();
        g.fillStyle = 'rgba(91,53,102,.92)';
        circle(g, x + 139, 241, 11); g.fill();
        /* 창문 불빛 */
        g.fillStyle = 'rgba(255,214,110,.8)';
        rr(g, x + 120, 330, 10, 20, 5); g.fill();
        rr(g, x + 138, 330, 10, 20, 5); g.fill();
        rr(g, x + 204, 350, 8, 16, 4); g.fill();
        g.restore();
      }
    }
    function roundedBricks(g, offset, col, alpha, rowH, bw, gap, r) {
      g.save();
      g.fillStyle = col; g.globalAlpha = alpha;
      var rh = rowH + gap, step = bw + gap;
      var row = 0;
      for (var y = -gap + 130; y < H; y += rh, row++) {
        var off = ((row % 2) ? step / 2 : 0) - (offset % step);
        for (var x = off - step; x < W + step; x += step) {
          rr(g, x, y, bw, rowH, r); g.fill();
        }
      }
      g.restore();
    }
    function archPath(g, x, y, w, h) {
      var r = w / 2;
      g.beginPath();
      g.moveTo(x, y + h);
      g.lineTo(x, y + r);
      g.arc(x + r, y + r, r, Math.PI, TAU);
      g.lineTo(x + w, y + h);
      g.closePath();
    }
    function drawArchWindow(g, x, y, w, h, t, frameCol, skyTop, skyBot) {
      g.save();
      /* 프레임 */
      g.fillStyle = frameCol;
      archPath(g, x - 9, y - 9, w + 18, h + 12); g.fill();
      /* 밤하늘 */
      var gr = g.createLinearGradient(0, y, 0, y + h);
      gr.addColorStop(0, skyTop); gr.addColorStop(1, skyBot);
      g.fillStyle = gr;
      archPath(g, x, y, w, h); g.fill();
      /* 별 & 달 */
      g.fillStyle = 'rgba(255,246,210,.9)';
      for (var i = 0; i < 5; i++) {
        circle(g, x + 16 + ((i * 29 + 7) % (w - 28)), y + 24 + ((i * 23) % (h * 0.5)), 1.6 + (i % 2)); g.fill();
      }
      if (w >= 90) {
        g.fillStyle = '#fff3c4';
        circle(g, x + w * 0.62, y + h * 0.34, 14); g.fill();
        g.fillStyle = skyTop;
        circle(g, x + w * 0.62 + 6, y + h * 0.34 - 4, 12); g.fill();
      }
      /* 창살 */
      g.strokeStyle = frameCol; g.lineWidth = 4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x + w / 2, y + 4); g.lineTo(x + w / 2, y + h); g.stroke();
      g.beginPath(); g.moveTo(x, y + h * 0.55); g.lineTo(x + w, y + h * 0.55); g.stroke();
      g.restore();
    }

    function drawBackground(g, theme, cam, t) {
      var gr;
      if (theme === 0) {
        /* ── 사막 성문 앞 (노을) ── */
        gr = g.createLinearGradient(0, 0, 0, H);
        gr.addColorStop(0, '#ffd58e'); gr.addColorStop(0.5, '#ff9e6b'); gr.addColorStop(1, '#6b3f86');
        g.fillStyle = gr; g.fillRect(0, 0, W, H);
        drawStars(g, t, 20, 130);
        var sunX = 700 - cam * 0.05, sunY = 160;
        var sg = g.createRadialGradient(sunX, sunY, 10, sunX, sunY, 190);
        sg.addColorStop(0, 'rgba(255,248,208,.98)'); sg.addColorStop(0.35, 'rgba(255,226,122,.55)'); sg.addColorStop(1, 'rgba(255,200,90,0)');
        g.fillStyle = sg; circle(g, sunX, sunY, 190); g.fill();
        g.fillStyle = '#fff3b8'; circle(g, sunX, sunY, 54); g.fill();
        g.fillStyle = 'rgba(255,255,255,.55)'; ellipse(g, sunX - 16, sunY - 18, 18, 10, -0.5); g.fill();
        drawDunes(g, cam * 0.16, 330, '#e8a25e', 44, 0.0072, 0.5);
        drawPalaceSil(g, cam * 0.3, t);
        drawDunes(g, cam * 0.38, 430, '#c97a4b', 32, 0.011, 2.1);
        /* 흰 구름 몇 점 */
        g.fillStyle = 'rgba(255,236,214,.5)';
        for (var c = 0; c < 3; c++) {
          var cx = ((c * 380 + 140 - cam * 0.1) % (W + 200)) - 100;
          var cy = 80 + c * 34;
          circle(g, cx, cy, 16); g.fill(); circle(g, cx + 22, cy - 6, 20); g.fill(); circle(g, cx + 46, cy, 15); g.fill(); rr(g, cx - 12, cy, 70, 16, 8); g.fill();
        }
      } else if (theme === 1) {
        /* ── 횃불 회랑 ── */
        gr = g.createLinearGradient(0, 0, 0, H);
        gr.addColorStop(0, '#2a1b3d'); gr.addColorStop(0.55, '#3a2850'); gr.addColorStop(1, '#241532');
        g.fillStyle = gr; g.fillRect(0, 0, W, H);
        roundedBricks(g, cam * 0.45, '#ffd9a8', 0.06, 24, 66, 8, 8);
        roundedBricks(g, cam * 0.45 + 37, '#000000', 0.08, 24, 66, 8, 8);
        /* 아치 창 */
        var step1 = 310, off1 = -((cam * 0.5) % step1);
        for (var x1 = off1 - step1; x1 < W + step1; x1 += step1) {
          drawArchWindow(g, x1 + 100, 132, 110, 190, t, '#4a335f', '#1b2350', '#3a2b6a');
        }
        /* 바닥 근처 어둠 그라데이션 */
        var fg1 = g.createLinearGradient(0, 400, 0, 560);
        fg1.addColorStop(0, 'rgba(20,10,30,0)'); fg1.addColorStop(1, 'rgba(20,10,30,.55)');
        g.fillStyle = fg1; g.fillRect(0, 400, W, 160);
      } else if (theme === 2) {
        /* ── 아치 홀 ── */
        gr = g.createLinearGradient(0, 0, 0, H);
        gr.addColorStop(0, '#331d4e'); gr.addColorStop(0.55, '#4a2b66'); gr.addColorStop(1, '#2a1740');
        g.fillStyle = gr; g.fillRect(0, 0, W, H);
        roundedBricks(g, cam * 0.4, '#e2b8ff', 0.05, 22, 70, 8, 8);
        var step2 = 330, off2 = -((cam * 0.5) % step2);
        for (var x2 = off2 - step2; x2 < W + step2; x2 += step2) {
          /* 기둥 + 아치 */
          g.fillStyle = '#5b3a80';
          rr(g, x2 + 60, 96, 46, 460, 10); g.fill();
          g.fillStyle = '#744ca0';
          rr(g, x2 + 66, 100, 12, 450, 6); g.fill();
          g.fillStyle = '#ffd66b';
          rr(g, x2 + 52, 104, 62, 16, 8); g.fill();
          rr(g, x2 + 52, 528, 62, 14, 7); g.fill();
          g.fillStyle = 'rgba(255,214,107,.28)';
          rr(g, x2 + 76, 120, 14, 408, 7); g.fill();
          /* 아치 연결 */
          g.strokeStyle = '#5b3a80'; g.lineWidth = 16; g.lineCap = 'round';
          g.beginPath(); g.arc(x2 + 248, 150, 142, Math.PI * 1.06, Math.PI * 1.94); g.stroke();
          g.strokeStyle = '#ffd66b'; g.lineWidth = 3; g.globalAlpha = 0.6;
          g.beginPath(); g.arc(x2 + 248, 150, 150, Math.PI * 1.06, Math.PI * 1.94); g.stroke();
          g.globalAlpha = 1;
          /* 둥근 장미창 */
          var rx = x2 + 248, ry = 190;
          g.fillStyle = 'rgba(255,220,150,.2)'; circle(g, rx, ry, 52); g.fill();
          g.fillStyle = '#4a2f6a'; circle(g, rx, ry, 40); g.fill();
          var cols = ['#ff9fb0', '#ffd66b', '#8fe6ff', '#b6ffb0', '#d2a8ff', '#ffb680'];
          for (var p2 = 0; p2 < 6; p2++) {
            var a2 = p2 / 6 * TAU;
            g.fillStyle = cols[p2];
            ellipse(g, rx + Math.cos(a2) * 22, ry + Math.sin(a2) * 22, 11, 8, a2); g.fill();
          }
          g.fillStyle = '#ffe9b0'; circle(g, rx, ry, 8); g.fill();
        }
        /* 걸린 현수막 (살짝 흔들리게) */
        var step2b = 330, off2b = -((cam * 0.7) % step2b);
        for (var x3 = off2b - step2b; x3 < W + step2b; x3 += step2b) {
          var sway = Math.sin(t * 1.4 + x3 * 0.01) * 3;
          g.save(); g.translate(x3 + 150, 110); g.rotate(sway * 0.01);
          g.fillStyle = '#8f2d4f'; g.strokeStyle = '#ffd66b'; g.lineWidth = 3;
          g.beginPath(); g.moveTo(-22, 0); g.lineTo(22, 0); g.lineTo(22, 86); g.quadraticCurveTo(0, 112, -22, 86); g.closePath();
          g.fill(); g.stroke();
          g.fillStyle = '#ffd66b';
          circle(g, 0, 44, 9); g.fill();
          g.restore();
        }
      } else if (theme === 3) {
        /* ── 지하 감옥 ── */
        gr = g.createLinearGradient(0, 0, 0, H);
        gr.addColorStop(0, '#171a38'); gr.addColorStop(0.55, '#26224e'); gr.addColorStop(1, '#12122a');
        g.fillStyle = gr; g.fillRect(0, 0, W, H);
        roundedBricks(g, cam * 0.45, '#9fb4ff', 0.05, 26, 70, 9, 9);
        roundedBricks(g, cam * 0.45 + 40, '#000', 0.1, 26, 70, 9, 9);
        var step3 = 360, off3 = -((cam * 0.45) % step3);
        for (var x4 = off3 - step3; x4 < W + step3; x4 += step3) {
          drawArchWindow(g, x4 + 96, 110, 122, 196, t, '#3a3566', '#141a44', '#2c2a6a');
          /* 달빛 줄기 */
          g.save();
          g.fillStyle = 'rgba(180,210,255,.07)';
          g.beginPath();
          g.moveTo(x4 + 100, 130); g.lineTo(x4 + 214, 130);
          g.lineTo(x4 + 340, 540); g.lineTo(x4 + 150, 540); g.closePath(); g.fill();
          g.restore();
        }
        /* 늘어진 사슬 */
        var step3b = 360, off3b = -((cam * 0.65) % step3b);
        for (var x5 = off3b - step3b; x5 < W + step3b; x5 += step3b) {
          g.strokeStyle = 'rgba(160,180,230,.35)'; g.lineWidth = 3; g.lineCap = 'round';
          var sw2 = Math.sin(t * 1.2 + x5 * 0.01) * 6;
          g.beginPath(); g.moveTo(x5 + 280, 60); g.quadraticCurveTo(x5 + 284 + sw2 * 0.4, 130, x5 + 286 + sw2, 196); g.stroke();
          g.fillStyle = 'rgba(160,180,230,.4)';
          circle(g, x5 + 286 + sw2, 202, 7); g.fill();
        }
      } else if (theme === 4) {
        /* ── 왕좌의 탑 (보랏빛 밤) ── */
        gr = g.createLinearGradient(0, 0, 0, H);
        gr.addColorStop(0, '#1d1340'); gr.addColorStop(0.5, '#4a2060'); gr.addColorStop(1, '#8a2f6e');
        g.fillStyle = gr; g.fillRect(0, 0, W, H);
        drawStars(g, t, 34, 220);
        /* 큰 달 */
        var mx = 760 - cam * 0.06, my = 130;
        var mg = g.createRadialGradient(mx, my, 20, mx, my, 190);
        mg.addColorStop(0, 'rgba(255,240,210,.9)'); mg.addColorStop(0.4, 'rgba(255,210,200,.35)'); mg.addColorStop(1, 'rgba(255,190,210,0)');
        g.fillStyle = mg; circle(g, mx, my, 190); g.fill();
        g.fillStyle = '#fff0d4'; circle(g, mx, my, 58); g.fill();
        g.fillStyle = 'rgba(230,190,170,.5)'; circle(g, mx - 18, my - 10, 12); g.fill(); circle(g, mx + 20, my + 14, 16); g.fill(); circle(g, mx + 4, my - 26, 8); g.fill();
        /* 황금 거대 아치 */
        var step4 = 360, off4 = -((cam * 0.48) % step4);
        for (var x6 = off4 - step4; x6 < W + step4; x6 += step4) {
          g.fillStyle = 'rgba(90,44,110,.85)';
          rr(g, x6 + 40, 60, 58, 500, 12); g.fill();
          g.fillStyle = '#ffd66b'; g.globalAlpha = 0.85;
          rr(g, x6 + 34, 70, 70, 16, 8); g.fill();
          rr(g, x6 + 34, 524, 70, 14, 7); g.fill();
          g.globalAlpha = 0.45;
          rr(g, x6 + 58, 100, 12, 410, 6); g.fill();
          g.globalAlpha = 1;
          g.strokeStyle = 'rgba(255,206,110,.7)'; g.lineWidth = 12; g.lineCap = 'round';
          g.beginPath(); g.arc(x6 + 230, 130, 160, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
          /* 매달린 랜턴 */
          var lsw = Math.sin(t * 1.5 + x6 * 0.02) * 4;
          g.strokeStyle = 'rgba(255,214,140,.6)'; g.lineWidth = 3;
          g.beginPath(); g.moveTo(x6 + 230, 64); g.lineTo(x6 + 230 + lsw, 108); g.stroke();
          var lx = x6 + 230 + lsw, ly = 122;
          var lg = g.createRadialGradient(lx, ly, 4, lx, ly, 46);
          lg.addColorStop(0, 'rgba(255,226,140,.8)'); lg.addColorStop(1, 'rgba(255,190,90,0)');
          g.fillStyle = lg; circle(g, lx, ly, 46); g.fill();
          g.fillStyle = '#ffd66b'; rr(g, lx - 10, ly - 12, 20, 26, 8); g.fill();
          g.fillStyle = '#fff6c8'; rr(g, lx - 4, ly - 6, 8, 14, 4); g.fill();
        }
        /* 떠오르는 불티 */
        g.fillStyle = 'rgba(255,206,120,.6)';
        for (var e = 0; e < 18; e++) {
          var ex = (e * 127 + 40) % W;
          var ey = (H - ((t * (18 + e * 2.2) + e * 91) % (H + 60)));
          circle(g, ex, ey, 1.4 + (e % 3) * 0.8); g.fill();
        }
      } else if (theme === 5) {
        /* ── 모래 폭풍의 광장 (황금빛 바람) ── */
        gr = g.createLinearGradient(0, 0, 0, H);
        gr.addColorStop(0, '#f6c878'); gr.addColorStop(0.45, '#e08a48'); gr.addColorStop(1, '#7a3f34');
        g.fillStyle = gr; g.fillRect(0, 0, W, H);
        /* 흐릿한 해 */
        var sx5 = 300 - cam * 0.04, sy5 = 150;
        var sg5 = g.createRadialGradient(sx5, sy5, 8, sx5, sy5, 170);
        sg5.addColorStop(0, 'rgba(255,246,200,.85)'); sg5.addColorStop(0.4, 'rgba(255,214,120,.4)'); sg5.addColorStop(1, 'rgba(255,190,90,0)');
        g.fillStyle = sg5; circle(g, sx5, sy5, 170); g.fill();
        g.fillStyle = 'rgba(255,240,190,.75)'; circle(g, sx5, sy5, 44); g.fill();
        /* 바람에 날리는 모래 줄기 */
        for (var b5 = 0; b5 < 9; b5++) {
          var by5 = 110 + b5 * 46 + Math.sin(t * 0.8 + b5) * 10;
          g.strokeStyle = 'rgba(255,236,196,' + (0.10 + (b5 % 3) * 0.05) + ')';
          g.lineWidth = 8 + (b5 % 3) * 5; g.lineCap = 'round';
          g.beginPath();
          for (var bx5 = -40; bx5 <= W + 40; bx5 += 26) {
            var yy5 = by5 + Math.sin((bx5 + cam * (0.3 + b5 * 0.03) + t * 130) * 0.008 + b5 * 1.7) * 15;
            if (bx5 === -40) g.moveTo(bx5, yy5); else g.lineTo(bx5, yy5);
          }
          g.stroke();
        }
        drawDunes(g, cam * 0.16, 340, '#e9a864', 40, 0.0075, 0.4);
        /* 먼 사원 기둥 실루엣 */
        var step5 = 420, off5 = -((cam * 0.3) % step5);
        for (var x55 = off5 - step5; x55 < W + step5; x55 += step5) {
          g.fillStyle = 'rgba(120,62,52,.55)';
          rr(g, x55 + 120, 220, 46, 260, 10); g.fill();
          rr(g, x55 + 190, 260, 34, 220, 9); g.fill();
          rr(g, x55 + 104, 210, 78, 16, 8); g.fill();
          rr(g, x55 + 178, 250, 58, 14, 7); g.fill();
        }
        drawDunes(g, cam * 0.4, 452, '#c0723f', 26, 0.011, 1.9);
        /* 날아다니는 모래 알갱이 */
        for (var e5 = 0; e5 < 26; e5++) {
          var ex5 = ((e5 * 97 + t * (60 + e5 * 5) - cam * 0.5) % (W + 40) + (W + 40)) % (W + 40) - 20;
          var ey5 = 150 + ((e5 * 53) % 380) + Math.sin(t * 2 + e5) * 8;
          g.fillStyle = 'rgba(255,238,200,' + (0.25 + (e5 % 4) * 0.1) + ')';
          circle(g, ex5, ey5, 1.4 + (e5 % 3) * 0.9); g.fill();
        }
      } else {
        /* ── 오아시스 달빛 길 (푸른 달밤) ── */
        gr = g.createLinearGradient(0, 0, 0, H);
        gr.addColorStop(0, '#0c2148'); gr.addColorStop(0.5, '#174a6a'); gr.addColorStop(1, '#1f6a6a');
        g.fillStyle = gr; g.fillRect(0, 0, W, H);
        drawStars(g, t, 46, 260);
        /* 푸른 달 */
        var mx6 = 780 - cam * 0.05, my6 = 120;
        var mg6 = g.createRadialGradient(mx6, my6, 16, mx6, my6, 180);
        mg6.addColorStop(0, 'rgba(220,245,255,.9)'); mg6.addColorStop(0.4, 'rgba(150,220,235,.32)'); mg6.addColorStop(1, 'rgba(120,200,220,0)');
        g.fillStyle = mg6; circle(g, mx6, my6, 180); g.fill();
        g.fillStyle = '#e8fbff'; circle(g, mx6, my6, 52); g.fill();
        g.fillStyle = 'rgba(170,220,230,.5)'; circle(g, mx6 - 16, my6 - 8, 11); g.fill(); circle(g, mx6 + 18, my6 + 12, 14); g.fill(); circle(g, mx6 + 4, my6 - 24, 7); g.fill();
        /* 멀리 야자수 섬 실루엣 */
        var step6 = 400, off6 = -((cam * 0.26) % step6);
        for (var x66 = off6 - step6; x66 < W + step6; x66 += step6) {
          g.fillStyle = 'rgba(16,58,74,.7)';
          ellipse(g, x66 + 190, 430, 90, 22, 0); g.fill();
          g.strokeStyle = 'rgba(16,58,74,.75)'; g.lineWidth = 9; g.lineCap = 'round';
          var sw6 = Math.sin(t * 1.2 + x66 * 0.01) * 6;
          g.beginPath(); g.moveTo(x66 + 180, 430); g.quadraticCurveTo(x66 + 186 + sw6 * 0.4, 360, x66 + 190 + sw6, 300); g.stroke();
          for (var f6 = 0; f6 < 5; f6++) {
            var a6 = -2.6 + f6 * 0.55 + Math.sin(t * 1.4 + f6) * 0.05;
            g.beginPath(); g.moveTo(x66 + 190 + sw6, 300);
            g.quadraticCurveTo(x66 + 190 + sw6 + Math.cos(a6) * 44, 300 + Math.sin(a6) * 44 - 8, x66 + 190 + sw6 + Math.cos(a6) * 78, 300 + Math.sin(a6) * 78 + 14);
            g.lineWidth = 7; g.stroke();
          }
        }
        drawDunes(g, cam * 0.34, 468, 'rgba(24,92,104,.9)', 24, 0.012, 0.8);
        /* 달빛 물결 반짝임 */
        for (var w6 = 0; w6 < 16; w6++) {
          var wx6 = ((w6 * 71 + 30 - cam * 0.42) % (W + 60) + (W + 60)) % (W + 60) - 30;
          var wy6 = 490 + (w6 % 4) * 22 + Math.sin(t * 2.2 + w6) * 2;
          g.fillStyle = 'rgba(190,245,255,' + (0.18 + 0.12 * Math.sin(t * 3 + w6 * 1.4)) + ')';
          rr(g, wx6, wy6, 34 + (w6 % 3) * 12, 3, 1.5); g.fill();
        }
        /* 반딧불 */
        g.fillStyle = 'rgba(190,255,220,.7)';
        for (var e6 = 0; e6 < 14; e6++) {
          var ex6 = (e6 * 137 + 40 - cam * 0.5) % W; if (ex6 < 0) ex6 += W;
          var ey6 = H - ((t * (14 + e6 * 2) + e6 * 83) % (H + 60));
          circle(g, ex6, ey6, 1.3 + (e6 % 3) * 0.7); g.fill();
        }
      }
    }

    /* ── 세계 좌표 장식: 야자수 · 횃불 ───────────── */
    function drawWorldDecor(g, theme, t) {
      var L = G.level;
      var viewL = G.camX - 120, viewR = G.camX + W + 120;
      if (theme === 0 && L.palms) {
        for (var i = 0; i < L.palms.length; i++) {
          var px = L.palms[i];
          if (px < viewL || px > viewR) continue;
          drawPalm(g, px, FLOOR_Y, i, t);
        }
      }
      if (L.torches) {
        for (var j = 0; j < L.torches.length; j++) {
          var tx = L.torches[j];
          if (tx < viewL - 80 || tx > viewR + 80) continue;
          drawTorch(g, tx, 330, t, j, theme);
        }
      }
      /* 무너지는 발판 아래 먼지 없음 — 발판 자체에서 표현 */
    }

    function drawPalm(g, x, groundY, idx, t) {
      var sway = Math.sin(t * 1.1 + idx * 1.7) * 5;
      g.save();
      g.translate(x, groundY);
      /* 그림자 */
      g.fillStyle = 'rgba(60,30,50,.22)';
      ellipse(g, 6, 2, 34, 7, 0); g.fill();
      /* 줄기 (둥근 곡선) */
      g.strokeStyle = '#6a3f4a'; g.lineWidth = 15; g.lineCap = 'round';
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-10 + sway * 0.4, -70, 6 + sway, -132); g.stroke();
      g.strokeStyle = '#8a5a5a'; g.lineWidth = 6;
      g.beginPath(); g.moveTo(-2, -8); g.quadraticCurveTo(-11 + sway * 0.4, -70, 4 + sway, -128); g.stroke();
      /* 둥근 잎 6장 */
      var cx = 6 + sway, cy = -134;
      var cols = ['#3f8a5a', '#4fa068', '#3f8a5a', '#4fa068', '#3f8a5a', '#4fa068'];
      for (var k = 0; k < 6; k++) {
        var a = -Math.PI + k * (Math.PI / 5) + Math.sin(t * 1.3 + k) * 0.05;
        g.save();
        g.translate(cx, cy);
        g.rotate(a);
        g.fillStyle = cols[k]; g.strokeStyle = '#2c6a44'; g.lineWidth = 2.2;
        ellipse(g, 34, 0, 34, 12, 0); g.fill(); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(8, 0); g.lineTo(54, 0); g.stroke();
        g.restore();
      }
      /* 코코넛 */
      g.fillStyle = '#7a4a2a';
      circle(g, cx - 8, cy + 10, 7); g.fill(); circle(g, cx + 8, cy + 11, 7); g.fill();
      g.restore();
    }

    function drawTorch(g, x, y, t, idx, theme) {
      var fl = 0.82 + 0.18 * Math.sin(t * 11 + idx * 2.1) + 0.08 * Math.sin(t * 23 + idx);
      var glow = g.createRadialGradient(x, y - 18, 4, x, y - 18, 96 * fl);
      var gc = theme === 3 ? 'rgba(140,190,255,' : 'rgba(255,186,80,';
      glow.addColorStop(0, gc + '0.5)'); glow.addColorStop(0.5, gc + '0.18)'); glow.addColorStop(1, gc + '0)');
      g.fillStyle = glow; circle(g, x, y - 18, 96 * fl); g.fill();
      /* 벽 걸이 + 손잡이 */
      g.fillStyle = '#4a2a20'; rr(g, x - 16, y + 8, 32, 12, 6); g.fill();
      g.fillStyle = '#8a5430'; g.strokeStyle = '#3a1f14'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x - 9, y + 10); g.lineTo(x - 4, y - 4); g.lineTo(x + 4, y - 4); g.lineTo(x + 9, y + 10); g.closePath(); g.fill(); g.stroke();
      /* 불꽃 (둥근 물방울 모양 3겹) */
      var c1 = theme === 3 ? '#7fb4ff' : '#ff8a2e';
      var c2 = theme === 3 ? '#c8e4ff' : '#ffc83d';
      var c3 = theme === 3 ? '#ffffff' : '#fff6c8';
      g.fillStyle = c1;
      g.beginPath();
      g.moveTo(x, y - 38 * fl);
      g.bezierCurveTo(x + 16, y - 20, x + 14, y - 4, x, y - 3);
      g.bezierCurveTo(x - 14, y - 4, x - 16, y - 20, x, y - 38 * fl);
      g.closePath(); g.fill();
      g.fillStyle = c2;
      g.beginPath();
      g.moveTo(x, y - 27 * fl);
      g.bezierCurveTo(x + 9, y - 16, x + 8, y - 5, x, y - 5);
      g.bezierCurveTo(x - 8, y - 5, x - 9, y - 16, x, y - 27 * fl);
      g.closePath(); g.fill();
      g.fillStyle = c3;
      ellipse(g, x, y - 11, 4, 6, 0); g.fill();
    }

    /* ── 발판 · 바닥 ──────────────────────────────── */
    function platColors(theme) {
      if (theme === 0) return { hi: '#ffe4b0', main: '#e8b878', dark: '#a8673c', edge: '#4a2a1a', line: 'rgba(110,60,30,.35)' };
      if (theme === 1) return { hi: '#ffd9a6', main: '#c98f5e', dark: '#8a5634', edge: '#3a1e12', line: 'rgba(70,40,20,.4)' };
      if (theme === 2) return { hi: '#ffe6bc', main: '#e0aa6c', dark: '#a0603c', edge: '#432312', line: 'rgba(110,60,30,.35)' };
      if (theme === 3) return { hi: '#b9c6f2', main: '#7f8ac0', dark: '#4c548a', edge: '#1e2148', line: 'rgba(20,24,60,.4)' };
      if (theme === 5) return { hi: '#ffe9b8', main: '#dba765', dark: '#96603a', edge: '#3f2214', line: 'rgba(100,60,30,.38)' };
      if (theme === 6) return { hi: '#d4ece6', main: '#8fb8b4', dark: '#4f7f82', edge: '#1c3a44', line: 'rgba(20,50,60,.4)' };
      return { hi: '#ffe2a8', main: '#d69a58', dark: '#8f5136', edge: '#3a1a1e', line: 'rgba(100,50,30,.4)' };
    }

    function drawSolids(g, theme, t) {
      var pc = platColors(theme);
      var i;
      /* 바닥 구간 */
      for (i = 0; i < G.solids.length; i++) {
        var s = G.solids[i];
        if (s.type !== 'ground') continue;
        var x = s.x, y = s.y, w = s.w;
        g.save();
        /* 윗면 밝은 단 */
        var grTop = g.createLinearGradient(0, y, 0, y + 14);
        grTop.addColorStop(0, pc.hi); grTop.addColorStop(1, pc.main);
        g.fillStyle = grTop;
        rr(g, x - 2, y, w + 4, 16, 6); g.fill();
        /* 몸통 */
        var grB = g.createLinearGradient(0, y + 12, 0, H);
        grB.addColorStop(0, pc.main); grB.addColorStop(1, pc.dark);
        g.fillStyle = grB;
        g.fillRect(x, y + 12, w, H - y - 12);
        /* 윗면 하이라이트 */
        g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = 2.4; g.lineCap = 'round';
        g.beginPath(); g.moveTo(x + 6, y + 4); g.lineTo(x + w - 6, y + 4); g.stroke();
        g.strokeStyle = pc.edge; g.lineWidth = 2.4;
        g.beginPath(); g.moveTo(x, y + 14); g.lineTo(x + w, y + 14); g.stroke();
        g.beginPath(); g.moveTo(x + 2, y); g.lineTo(x + w - 2, y); g.stroke();
        /* 둥근 벽돌 줄눈 */
        g.strokeStyle = pc.line; g.lineWidth = 2;
        for (var row = 0; row < 2; row++) {
          var yy = y + 30 + row * 26;
          for (var bx = x + 6 + (row % 2) * 22; bx < x + w - 20; bx += 46) {
            rr(g, bx, yy, 36, 16, 6); g.stroke();
          }
        }
        /* 끝 기둥 장식 */
        g.fillStyle = pc.hi; g.strokeStyle = pc.edge; g.lineWidth = 2;
        rr(g, x, y + 14, 10, 26, 5); g.fill(); g.stroke();
        rr(g, x + w - 10, y + 14, 10, 26, 5); g.fill(); g.stroke();
        g.restore();
      }
      /* 2층·3층 복층 바닥 (둥근 석판 회랑) */
      for (i = 0; i < G.solids.length; i++) {
        var sf = G.solids[i];
        if (sf.type !== 'floor') continue;
        var fx = sf.x, fy = sf.y, fw = sf.w, fh = sf.h;
        g.save();
        /* 아래쪽 그림자 */
        g.fillStyle = 'rgba(10,4,18,.32)';
        rr(g, fx + 3, fy + 9, fw, fh, 10); g.fill();
        /* 몸통 */
        var fgr = g.createLinearGradient(0, fy, 0, fy + fh);
        fgr.addColorStop(0, pc.hi); fgr.addColorStop(0.35, pc.main); fgr.addColorStop(1, pc.dark);
        g.fillStyle = fgr;
        rr(g, fx, fy, fw, fh, 10); g.fill();
        g.strokeStyle = pc.edge; g.lineWidth = 2.6;
        rr(g, fx + 1, fy + 1, fw - 2, fh - 2, 9); g.stroke();
        /* 윗면 반짝 하이라이트 */
        g.strokeStyle = 'rgba(255,255,255,.62)'; g.lineWidth = 2.4; g.lineCap = 'round';
        g.beginPath(); g.moveTo(fx + 8, fy + 4.4); g.lineTo(fx + fw - 8, fy + 4.4); g.stroke();
        /* 아랫면 둥근 장식 (코벨) */
        g.fillStyle = pc.dark; g.strokeStyle = pc.edge; g.lineWidth = 1.6;
        for (var dx2 = fx + 22; dx2 < fx + fw - 26; dx2 += 46) {
          rr(g, dx2, fy + fh - 6, 16, 9, 4.5); g.fill(); g.stroke();
        }
        /* 벽돌 줄눈 */
        g.strokeStyle = pc.line; g.lineWidth = 1.8;
        for (var jx = fx + 34; jx < fx + fw - 16; jx += 52) {
          g.beginPath(); g.moveTo(jx, fy + 7); g.lineTo(jx, fy + fh - 8); g.stroke();
        }
        /* 옆 끝 기둥 머리 */
        g.fillStyle = pc.hi; g.strokeStyle = pc.edge; g.lineWidth = 2;
        rr(g, fx - 3, fy, 12, fh + 4, 5); g.fill(); g.stroke();
        rr(g, fx + fw - 9, fy, 12, fh + 4, 5); g.fill(); g.stroke();
        g.restore();
      }
      /* 움직이는 석판 · 리프트 */
      for (i = 0; i < G.movers.length; i++) {
        var mv = G.movers[i];
        var mx = mv.x, my = mv.y, mw = mv.w;
        g.save();
        /* 이동 궤적 안내 */
        g.strokeStyle = 'rgba(255,230,160,.42)'; g.lineWidth = 2; g.setLineDash([5, 6]);
        if (mv.axis === 'h') {
          g.beginPath(); g.moveTo(mv.baseX - mv.dist + 6, my + 3); g.lineTo(mv.baseX + mv.dist + mw - 6, my + 3); g.stroke();
        } else {
          g.beginPath(); g.moveTo(mx + 4, mv.baseY - mv.dist); g.lineTo(mx + 4, mv.baseY + mv.dist + 16); g.stroke();
          g.beginPath(); g.moveTo(mx + mw - 4, mv.baseY - mv.dist); g.lineTo(mx + mw - 4, mv.baseY + mv.dist + 16); g.stroke();
        }
        g.setLineDash([]);
        /* 그림자 */
        g.fillStyle = 'rgba(10,4,18,.3)';
        rr(g, mx + 3, my + 8, mw, 16, 8); g.fill();
        /* 금테 두른 마법 석판 */
        var mg = g.createLinearGradient(0, my, 0, my + 16);
        mg.addColorStop(0, '#fff0c8'); mg.addColorStop(0.45, '#e0a95e'); mg.addColorStop(1, '#8a5230');
        g.fillStyle = mg;
        rr(g, mx, my, mw, 16, 8); g.fill();
        g.strokeStyle = '#3a1f14'; g.lineWidth = 2.6; rr(g, mx + 1, my + 1, mw - 2, 14, 7); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = 2; rr(g, mx + 4, my + 4, mw - 8, 8, 4); g.stroke();
        /* 가운데 마법 보석 */
        var mgx = mx + mw / 2, mgy = my + 8;
        g.fillStyle = 'rgba(120,240,255,.3)'; circle(g, mgx, mgy, 15 + Math.sin(t * 5) * 2); g.fill();
        g.fillStyle = '#7fe9ff'; g.strokeStyle = '#175a70'; g.lineWidth = 1.6;
        drawStarShape(g, mgx, mgy, 6.5, 3, 4); g.fill(); g.stroke();
        /* 진행 방향 화살표 */
        g.fillStyle = 'rgba(255,240,180,' + (0.55 + 0.35 * Math.sin(t * 6)) + ')';
        if (mv.axis === 'h') {
          var ax0 = mx + mw - 20;
          g.beginPath(); g.moveTo(ax0, mgy - 4); g.lineTo(ax0 + 7, mgy); g.lineTo(ax0, mgy + 4); g.closePath(); g.fill();
          g.beginPath(); g.moveTo(ax0 + 8, mgy - 4); g.lineTo(ax0 + 15, mgy); g.lineTo(ax0 + 8, mgy + 4); g.closePath(); g.fill();
        } else {
          var ay0 = my - 9;
          g.beginPath(); g.moveTo(mgx - 5, ay0 + 5); g.lineTo(mgx, ay0 - 4); g.lineTo(mgx + 5, ay0 + 5); g.closePath(); g.fill();
        }
        g.restore();
      }
      /* 플랫폼 · 블록 · 무너지는 발판 */
      for (i = 0; i < G.solids.length; i++) {
        var s2 = G.solids[i];
        if (s2.type === 'ground' || s2.type === 'gate' || s2.type === 'floor' || s2.type === 'mover') continue;
        if (s2.type === 'crumble' && !s2.active) {
          /* 흐릿한 재생성 표시 */
          g.save();
          g.globalAlpha = 0.25 + 0.15 * Math.sin(t * 5);
          g.strokeStyle = pc.hi; g.lineWidth = 2; g.setLineDash([6, 6]);
          rr(g, s2.x, s2.y, s2.w, s2.h, 6); g.stroke();
          g.restore();
          continue;
        }
        var offX = 0;
        if (s2.type === 'crumble' && s2.shake > 0.02) offX = Math.sin(t * 70) * 3 * Math.min(1, s2.shake / 0.5);
        g.save();
        g.translate(offX, 0);
        /* 그림자 */
        g.fillStyle = 'rgba(20,8,20,.28)';
        rr(g, s2.x + 4, s2.y + 7, s2.w, s2.h, 8); g.fill();
        var gr;
        if (s2.type === 'block') {
          gr = g.createLinearGradient(s2.x, s2.y, s2.x + s2.w, s2.y + s2.h);
          gr.addColorStop(0, pc.hi); gr.addColorStop(0.25, pc.main); gr.addColorStop(1, pc.dark);
        } else if (s2.type === 'crumble') {
          gr = g.createLinearGradient(0, s2.y, 0, s2.y + s2.h);
          gr.addColorStop(0, '#e0b088'); gr.addColorStop(0.5, '#b07450'); gr.addColorStop(1, '#7a4a32');
        } else {
          gr = g.createLinearGradient(0, s2.y, 0, s2.y + s2.h);
          gr.addColorStop(0, pc.hi); gr.addColorStop(0.45, pc.main); gr.addColorStop(1, pc.dark);
        }
        g.fillStyle = gr;
        rr(g, s2.x, s2.y, s2.w, s2.h, 8); g.fill();
        g.strokeStyle = pc.edge; g.lineWidth = 2.6;
        rr(g, s2.x + 1, s2.y + 1, s2.w - 2, s2.h - 2, 7); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2;
        rr(g, s2.x + 4, s2.y + 4, s2.w - 8, s2.h - 8, 5); g.stroke();
        /* 윗면 광택 */
        g.fillStyle = 'rgba(255,255,255,.55)';
        rr(g, s2.x + 7, s2.y + 4, Math.max(8, s2.w - 14), 3.4, 1.7); g.fill();
        /* 벽돌 무늬 */
        g.strokeStyle = pc.line; g.lineWidth = 1.8;
        if (s2.type === 'block') {
          for (var by = s2.y + 26; by < s2.y + s2.h - 12; by += 26) {
            g.beginPath(); g.moveTo(s2.x + 5, by); g.lineTo(s2.x + s2.w - 5, by); g.stroke();
            var shift = (Math.floor(by / 26) % 2) ? s2.w / 2 : s2.w / 3;
            g.beginPath(); g.moveTo(s2.x + shift, by - 26); g.lineTo(s2.x + shift, by); g.stroke();
          }
          /* 꼭대기 장식 별 */
          g.fillStyle = 'rgba(255,230,160,.75)';
          drawStarShape(g, s2.x + s2.w / 2, s2.y + 12, 6, 3, 5);
          g.fill();
        } else if (s2.type === 'stone') {
          for (var bx2 = s2.x + 14; bx2 < s2.x + s2.w - 8; bx2 += 26) {
            g.beginPath(); g.moveTo(bx2, s2.y + 4); g.lineTo(bx2, s2.y + s2.h - 4); g.stroke();
          }
          /* 작은 촛불 한 자루 */
          if (s2.w >= 100) {
            var cx2 = s2.x + s2.w - 20, cy2 = s2.y - 2;
            g.fillStyle = '#fff4dc'; g.strokeStyle = '#7a5a3a'; g.lineWidth = 1.6;
            rr(g, cx2 - 4, cy2 - 12, 8, 13, 3); g.fill(); g.stroke();
            var fl2 = 0.85 + 0.15 * Math.sin(t * 12 + s2.x * 0.05);
            g.fillStyle = '#ffb02e';
            g.beginPath(); g.moveTo(cx2, cy2 - 24 * fl2); g.quadraticCurveTo(cx2 + 6, cy2 - 15, cx2, cy2 - 12); g.quadraticCurveTo(cx2 - 6, cy2 - 15, cx2, cy2 - 24 * fl2); g.fill();
            g.fillStyle = '#fff3b0'; ellipse(g, cx2, cy2 - 16, 2.2, 3.6, 0); g.fill();
          }
        } else {
          /* 무너지는 발판: 금 간 무늬 */
          g.strokeStyle = 'rgba(60,26,16,.65)'; g.lineWidth = 2; g.lineJoin = 'round';
          g.beginPath();
          g.moveTo(s2.x + s2.w * 0.22, s2.y + 2);
          g.lineTo(s2.x + s2.w * 0.34, s2.y + 8);
          g.lineTo(s2.x + s2.w * 0.48, s2.y + 3);
          g.lineTo(s2.x + s2.w * 0.62, s2.y + 10);
          g.moveTo(s2.x + s2.w * 0.5, s2.y + 3);
          g.lineTo(s2.x + s2.w * 0.44, s2.y + 14);
          g.stroke();
        }
        g.restore();
      }
    }

    function drawStarShape(g, cx, cy, R, r, n) {
      g.beginPath();
      for (var i = 0; i < n * 2; i++) {
        var ang = -Math.PI / 2 + i * Math.PI / n;
        var rad = i % 2 === 0 ? R : r;
        var px = cx + Math.cos(ang) * rad, py = cy + Math.sin(ang) * rad;
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.closePath();
    }

    /* ── 가시 함정 ────────────────────────────────── */
    function drawSpikes(g, t) {
      for (var i = 0; i < G.spikes.length; i++) {
        var sp = G.spikes[i];
        if (sp.type === 'pulse') {
          var ext = sp.anim;
          if (ext < 0.02) {
            g.fillStyle = '#3a3552';
            rr(g, sp.x, sp.y + sp.h - 5, sp.w, 6, 3); g.fill();
            continue;
          }
          var hh = sp.h * ext;
          g.save();
          /* 경고 테두리 */
          g.strokeStyle = 'rgba(255,110,110,.7)'; g.lineWidth = 2; g.setLineDash([5, 4]);
          rr(g, sp.x - 2, sp.y + sp.h - hh - 4, sp.w + 4, hh + 6, 6); g.stroke();
          g.restore();
          for (var k = 0; k < 5; k++) drawSpikeCone(g, sp.x + 6 + k * ((sp.w - 12) / 4), sp.y + sp.h, hh + 6, 7, '#ffb8a8', '#b84a4a');
          continue;
        }
        /* 고정 가시 구덩이: 바닥 그림자 + 콘 줄 */
        g.fillStyle = 'rgba(16,8,26,.55)';
        rr(g, sp.x, sp.y, sp.w, sp.h, 6); g.fill();
        var n = Math.max(1, Math.round(sp.w / 18));
        var step = sp.w / n;
        for (var j = 0; j < n; j++) {
          var cx = sp.x + step * (j + 0.5);
          drawSpikeCone(g, cx, sp.y + sp.h - 2, 30, step * 0.42, '#d8dcf0', '#6a7098');
        }
      }
    }
    function drawSpikeCone(g, cx, baseY, h, halfW, col, edge) {
      g.save();
      g.fillStyle = col; g.strokeStyle = edge; g.lineWidth = 2; g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(cx - halfW, baseY);
      g.quadraticCurveTo(cx - halfW * 0.45, baseY - h * 0.55, cx, baseY - h);
      g.quadraticCurveTo(cx + halfW * 0.45, baseY - h * 0.55, cx + halfW, baseY);
      g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2; g.lineCap = 'round';
      g.beginPath(); g.moveTo(cx - halfW * 0.28, baseY - h * 0.25); g.lineTo(cx - halfW * 0.05, baseY - h * 0.78); g.stroke();
      g.restore();
    }

    /* ── 철창 문 · 스위치 ─────────────────────────── */
    function drawGates(g, t) {
      var pc = platColors(G.level.theme);
      for (var i = 0; i < G.gates.length; i++) {
        var gt = G.gates[i];
        var open = gateIsOpen(gt);
        g.save();
        /* 문틀 (위쪽 아치형 상인방 + 양쪽 기둥) */
        g.fillStyle = pc.main; g.strokeStyle = pc.edge; g.lineWidth = 2.4;
        rr(g, gt.x - 12, gt.y - 22, gt.w + 24, 26, 10); g.fill(); g.stroke();
        g.fillStyle = pc.hi; rr(g, gt.x - 8, gt.y - 18, gt.w + 16, 6, 3); g.fill();
        /* 철창 (열리면 위로 밀려 올라감) */
        var lift = gt.anim * (gt.h - 6);
        g.save();
        g.beginPath(); g.rect(gt.x - 6, gt.y, gt.w + 12, gt.h); g.clip();
        for (var b = 0; b < 4; b++) {
          var bx = gt.x + 2 + b * ((gt.w - 4) / 3);
          var yTop = gt.y - lift, yBot = gt.y + gt.h - lift;
          var barG = g.createLinearGradient(bx - 3, 0, bx + 3, 0);
          if (gt.inverted) { barG.addColorStop(0, '#8a6a3a'); barG.addColorStop(0.5, '#ffe6a8'); barG.addColorStop(1, '#8a6a3a'); }
          else { barG.addColorStop(0, '#6a7098'); barG.addColorStop(0.5, '#d8dcf0'); barG.addColorStop(1, '#6a7098'); }
          g.fillStyle = barG;
          rr(g, bx - 3, yTop, 6, yBot - yTop, 3); g.fill();
          g.strokeStyle = '#2c2c4a'; g.lineWidth = 1.6; rr(g, bx - 3, yTop, 6, yBot - yTop, 3); g.stroke();
          /* 바닥 뾰족 장식 */
          g.fillStyle = gt.inverted ? '#ffe6a8' : '#c8cce8'; g.strokeStyle = '#2c2c4a';
          g.beginPath(); g.moveTo(bx - 4, yBot); g.lineTo(bx, yBot + 8); g.lineTo(bx + 4, yBot); g.closePath(); g.fill(); g.stroke();
        }
        /* 가로대 */
        g.fillStyle = gt.inverted ? '#c9985a' : '#8f94bc'; g.strokeStyle = '#2c2c4a'; g.lineWidth = 1.6;
        for (var hb = 0; hb < 3; hb++) {
          var hy = gt.y + 22 + hb * 38 - lift;
          rr(g, gt.x - 3, hy - 3, gt.w + 6, 6, 3); g.fill(); g.stroke();
        }
        g.restore();
        /* 자물쇠 표시 (닫혀 있을 때) */
        if (!open) {
          g.globalAlpha = 0.9;
          g.fillStyle = '#ffd66b'; g.strokeStyle = '#8a5a10'; g.lineWidth = 2;
          circle(g, gt.x + gt.w / 2, gt.y + 58, 10); g.fill(); g.stroke();
          g.fillStyle = '#5a3220'; circle(g, gt.x + gt.w / 2, gt.y + 58, 3.4); g.fill();
        }
        g.restore();
        /* 남은 시간 막대 (열림 유지 / 닫힘 유지) */
        if (!gt.inverted && open) {
          var ratio = clamp(gt.timer / gt.hold, 0, 1);
          g.fillStyle = 'rgba(20,8,20,.55)'; rr(g, gt.x - 8, gt.y - 44, gt.w + 16, 9, 4.5); g.fill();
          g.fillStyle = ratio < 0.34 ? '#ffb36b' : '#7bffb0'; rr(g, gt.x - 6, gt.y - 42, (gt.w + 12) * ratio, 5, 2.5); g.fill();
        } else if (gt.inverted && !open) {
          var ratio2 = clamp(gt.closedT / gt.hold, 0, 1);
          g.fillStyle = 'rgba(20,8,20,.55)'; rr(g, gt.x - 8, gt.y - 44, gt.w + 16, 9, 4.5); g.fill();
          g.fillStyle = '#ff8a6b'; rr(g, gt.x - 6, gt.y - 42, (gt.w + 12) * ratio2, 5, 2.5); g.fill();
        }
      }
    }

    function drawSwitches(g, t) {
      for (var i = 0; i < G.switches.length; i++) {
        var sw = G.switches[i];
        var active = sw.gate && (sw.mode === 'close' ? sw.gate.closedT > 0 : gateIsOpen(sw.gate));
        g.save();
        /* 받침 */
        g.fillStyle = sw.mode === 'close' ? '#5a2f4a' : '#7a4a32'; g.strokeStyle = '#3a1f14'; g.lineWidth = 2;
        rr(g, sw.x - 26, sw.y - 8, 52, 10, 5); g.fill(); g.stroke();
        /* 버튼 (밟으면 눌림) */
        var by = sw.y - 10 - (active ? 0 : 4);
        var bg = g.createRadialGradient(sw.x - 6, by - 4, 2, sw.x, by + 2, 22);
        if (sw.mode === 'close') { bg.addColorStop(0, '#ffe0e8'); bg.addColorStop(0.5, '#ff8aa0'); bg.addColorStop(1, '#b03a5a'); }
        else if (sw.hold <= 6) { bg.addColorStop(0, '#fff0c8'); bg.addColorStop(0.5, '#ffb04d'); bg.addColorStop(1, '#d06a10'); }
        else { bg.addColorStop(0, '#fff6c8'); bg.addColorStop(0.5, '#ffd66b'); bg.addColorStop(1, '#d08a10'); }
        g.fillStyle = bg; g.strokeStyle = '#8a5a10'; g.lineWidth = 2.4;
        ellipse(g, sw.x, by + 2, 18, 10, 0); g.fill(); g.stroke();
        /* 보석 */
        g.fillStyle = active ? (sw.mode === 'close' ? '#ff8a6b' : '#7bffb0') : (sw.mode === 'close' ? '#ffd0d8' : '#ff4d67');
        circle(g, sw.x, by, 6); g.fill();
        g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2;
        g.beginPath(); g.arc(sw.x, by, 9 + Math.sin(t * 5) * 1.5, 0, TAU); g.stroke();
        /* 빠른 스위치(<=6초)는 ⚡ 표시 */
        if (sw.mode !== 'close' && sw.hold <= 6) {
          g.font = '900 13px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.lineWidth = 3.5; g.strokeStyle = 'rgba(40,14,6,.85)'; g.lineJoin = 'round';
          g.strokeText('⚡빨리!', sw.x, sw.y - 34);
          g.fillStyle = '#ffd66b'; g.fillText('⚡빨리!', sw.x, sw.y - 34);
        }
        g.restore();
      }
    }

    /* ── 사다리 ───────────────────────────────────── */
    function drawLadders(g, t) {
      for (var i = 0; i < G.ladders.length; i++) {
        var L = G.ladders[i];
        var top = L.top, bot = L.bottom + 2;
        g.save();
        /* 뒤쪽 나무 기둥 2개 */
        for (var s = -1; s <= 1; s += 2) {
          var rx = L.x + s * 13;
          g.strokeStyle = '#3a1f14'; g.lineWidth = 9; g.lineCap = 'round';
          g.beginPath(); g.moveTo(rx, top - 8); g.lineTo(rx, bot); g.stroke();
          g.strokeStyle = '#a86a3c'; g.lineWidth = 5;
          g.beginPath(); g.moveTo(rx, top - 8); g.lineTo(rx, bot); g.stroke();
          g.strokeStyle = 'rgba(255,220,170,.5)'; g.lineWidth = 1.6;
          g.beginPath(); g.moveTo(rx - 1.4, top - 4); g.lineTo(rx - 1.4, bot - 4); g.stroke();
        }
        /* 발판 가로대 */
        for (var ry = top + 12; ry < bot - 4; ry += 21) {
          g.strokeStyle = '#3a1f14'; g.lineWidth = 8; g.lineCap = 'round';
          g.beginPath(); g.moveTo(L.x - 13, ry); g.lineTo(L.x + 13, ry); g.stroke();
          g.strokeStyle = '#ffd88a'; g.lineWidth = 4.4;
          g.beginPath(); g.moveTo(L.x - 12, ry); g.lineTo(L.x + 12, ry); g.stroke();
        }
        /* 꼭대기 안내 표시 (↑ / ↓) */
        var pulse = 0.55 + 0.45 * Math.sin(t * 4 + i);
        g.globalAlpha = pulse;
        g.fillStyle = '#fff4c8'; g.strokeStyle = '#3a1f14'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(L.x, top - 18); g.lineTo(L.x + 8, top - 6); g.lineTo(L.x - 8, top - 6); g.closePath(); g.fill(); g.stroke();
        g.globalAlpha = 1;
        g.restore();
      }
    }

    /* ── 스프링 도약 발판 ─────────────────────────── */
    function drawSprings(g, t) {
      for (var i = 0; i < G.springs.length; i++) {
        var sp = G.springs[i];
        var sq = sp.anim;                       /* 누른 직후 1 → 0 */
        var padY = sp.y - 10 + sq * 6;
        g.save();
        /* 바람 기둥 (위로 솟는 화살표 물결) */
        var topH = Math.min(210, sp.power * 0.2);
        for (var k = 0; k < 4; k++) {
          var ph = ((t * 2.2 + k * 0.26) % 1);
          var wy = sp.y - 26 - ph * topH;
          var wa = Math.sin(ph * Math.PI) * 0.5;
          g.strokeStyle = 'rgba(180,240,255,' + wa + ')'; g.lineWidth = 3; g.lineCap = 'round';
          g.beginPath(); g.moveTo(sp.x - 9, wy + 7); g.lineTo(sp.x, wy); g.lineTo(sp.x + 9, wy + 7); g.stroke();
        }
        /* 받침 그림자 */
        g.fillStyle = 'rgba(20,8,20,.3)'; ellipse(g, sp.x, sp.y, 24, 5, 0); g.fill();
        /* 스프링 코일 */
        g.strokeStyle = '#5a3a1a'; g.lineWidth = 2.4; g.lineJoin = 'round';
        g.beginPath();
        for (var c = 0; c <= 6; c++) {
          var cy = sp.y - 2 - (c / 6) * (sp.y - padY - 3);
          var cx = sp.x + (c % 2 === 0 ? -13 : 13);
          if (c === 0) g.moveTo(cx, cy); else g.lineTo(cx, cy);
        }
        g.stroke();
        /* 둥근 빨강·금색 도약 발판 */
        var pg = g.createLinearGradient(0, padY - 12, 0, padY + 3);
        pg.addColorStop(0, '#fff0c0'); pg.addColorStop(0.4, '#ffb44d'); pg.addColorStop(1, '#d8455a');
        g.fillStyle = pg; g.strokeStyle = '#3a1f14'; g.lineWidth = 2.6;
        ellipse(g, sp.x, padY, 24, 10, 0); g.fill(); g.stroke();
        g.fillStyle = 'rgba(255,255,255,.65)';
        ellipse(g, sp.x - 7, padY - 3.4, 9, 3.2, -0.15); g.fill();
        g.fillStyle = '#fff8dc';
        drawStarShape(g, sp.x + 8, padY - 1, 4.6, 2, 4); g.fill();
        g.restore();
      }
    }

    /* ── 왕복 칼날 함정 (톱날 · 초퍼) ─────────────── */
    function drawBlades(g, theme, t) {
      for (var i = 0; i < G.blades.length; i++) {
        var b = G.blades[i];
        bladePos(b);
        g.save();
        if (b.type === 'saw') {
          /* 바닥 레일 */
          var ry = b.y - 2;
          g.strokeStyle = 'rgba(40,20,14,.55)'; g.lineWidth = 5; g.lineCap = 'round';
          g.beginPath(); g.moveTo(b.x - b.range, ry); g.lineTo(b.x + b.range, ry); g.stroke();
          g.strokeStyle = 'rgba(255,220,160,.75)'; g.lineWidth = 2; g.setLineDash([7, 6]);
          g.beginPath(); g.moveTo(b.x - b.range, ry); g.lineTo(b.x + b.range, ry); g.stroke(); g.setLineDash([]);
          /* 양끝 스토퍼 */
          g.fillStyle = '#ffd66b'; g.strokeStyle = '#3a1f14'; g.lineWidth = 2;
          circle(g, b.x - b.range, ry - 4, 5); g.fill(); g.stroke();
          circle(g, b.x + b.range, ry - 4, 5); g.fill(); g.stroke();
          /* 회전 톱날 */
          g.translate(b.bx, b.by);
          g.fillStyle = 'rgba(20,8,20,.28)'; ellipse(g, 2, 20, 20, 5, 0); g.fill();
          g.save(); g.rotate(b.ang);
          for (var k = 0; k < 10; k++) {
            var a = k / 10 * TAU;
            g.fillStyle = '#d8dcf0'; g.strokeStyle = '#3a4066'; g.lineWidth = 1.6;
            g.beginPath();
            g.moveTo(Math.cos(a - 0.18) * 15, Math.sin(a - 0.18) * 15);
            g.lineTo(Math.cos(a) * 23 + Math.cos(a + 0.5) * 3, Math.sin(a) * 23 + Math.sin(a + 0.5) * 3);
            g.lineTo(Math.cos(a + 0.18) * 15, Math.sin(a + 0.18) * 15);
            g.closePath(); g.fill(); g.stroke();
          }
          var dg = g.createRadialGradient(-5, -5, 2, 0, 0, 16);
          dg.addColorStop(0, '#ffffff'); dg.addColorStop(0.55, '#c8cce8'); dg.addColorStop(1, '#7a82b0');
          g.fillStyle = dg; g.strokeStyle = '#2c2c4a'; g.lineWidth = 2.2;
          circle(g, 0, 0, 15); g.fill(); g.stroke();
          g.restore();
          g.fillStyle = '#ffd66b'; g.strokeStyle = '#8a5a10'; g.lineWidth = 1.8;
          circle(g, 0, 0, 5); g.fill(); g.stroke();
        } else {
          /* 천장에 매달린 초퍼(왕복 칼날): 5층에서는 위층 바닥이 바로 천장이므로 짧은 장착 브래킷만 그린다 */
          g.strokeStyle = 'rgba(60,40,30,.85)'; g.lineWidth = 4; g.setLineDash([4, 4]);
          g.beginPath(); g.moveTo(b.x, b.y - 14); g.lineTo(b.x, b.y); g.stroke(); g.setLineDash([]);
          g.fillStyle = '#c9925a'; g.strokeStyle = '#3a1f14'; g.lineWidth = 2;
          rr(g, b.x - 13, b.y - 20, 26, 9, 4); g.fill(); g.stroke();
          /* 회전축 금장 브래킷 */
          g.fillStyle = '#ffd66b'; g.strokeStyle = '#3a1f14'; g.lineWidth = 2.2;
          circle(g, b.x, b.y, 8); g.fill(); g.stroke();
          /* 흔들리는 막대 */
          g.translate(b.x, b.y);
          g.rotate(-b.ang);
          g.strokeStyle = '#3a1f14'; g.lineWidth = 8; g.lineCap = 'round';
          g.beginPath(); g.moveTo(0, 0); g.lineTo(0, b.len - 6); g.stroke();
          g.strokeStyle = '#a86a3c'; g.lineWidth = 4.4;
          g.beginPath(); g.moveTo(0, 0); g.lineTo(0, b.len - 8); g.stroke();
          /* 초승달 도끼날 */
          g.translate(0, b.len);
          var ag = g.createLinearGradient(-22, 0, 22, 0);
          ag.addColorStop(0, '#7a82b0'); ag.addColorStop(0.5, '#ffffff'); ag.addColorStop(1, '#7a82b0');
          g.fillStyle = ag; g.strokeStyle = '#2c2c4a'; g.lineWidth = 2.4; g.lineJoin = 'round';
          g.beginPath();
          g.moveTo(-24, -6);
          g.quadraticCurveTo(0, 18, 24, -6);
          g.quadraticCurveTo(12, 4, 0, 4);
          g.quadraticCurveTo(-12, 4, -24, -6);
          g.closePath(); g.fill(); g.stroke();
          g.fillStyle = '#ffd66b'; g.strokeStyle = '#8a5a10'; g.lineWidth = 1.8;
          circle(g, 0, -7, 6); g.fill(); g.stroke();
          g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2; g.lineCap = 'round';
          g.beginPath(); g.arc(0, -6, 17, 0.25, 2.9); g.stroke();
        }
        g.restore();
      }
    }

    /* ── 보너스 보석 ──────────────────────────────── */
    function drawGems(g, t) {
      for (var i = 0; i < G.gems.length; i++) {
        var gm = G.gems[i];
        if (gm.taken) continue;
        var bob = Math.sin(t * 3.2 + gm.bob) * 3;
        g.save();
        g.translate(gm.x, gm.y + bob);
        var gl = g.createRadialGradient(0, 0, 2, 0, 0, 26);
        gl.addColorStop(0, 'rgba(130,240,255,.45)'); gl.addColorStop(1, 'rgba(130,240,255,0)');
        g.fillStyle = gl; circle(g, 0, 0, 26); g.fill();
        g.rotate(Math.sin(t * 1.6 + gm.bob) * 0.22);
        g.fillStyle = '#7fe9ff'; g.strokeStyle = '#175a70'; g.lineWidth = 2.2; g.lineJoin = 'round';
        g.beginPath();
        g.moveTo(0, -13); g.lineTo(10, -3); g.lineTo(0, 13); g.lineTo(-10, -3); g.closePath();
        g.fill(); g.stroke();
        g.fillStyle = 'rgba(255,255,255,.75)';
        g.beginPath(); g.moveTo(0, -13); g.lineTo(10, -3); g.lineTo(0, -1); g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,255,255,.9)';
        drawStarShape(g, 8, -10, 4, 1.6, 4); g.fill();
        g.restore();
      }
    }

    /* ── 체력 물약 ────────────────────────────────── */
    function drawPotion(g, theme, t) {
      for (var i = 0; i < G.potions.length; i++) {
        var po = G.potions[i];
        if (po.taken) continue;
        var bob = Math.sin(t * 3 + po.bob) * 3;
        g.save();
        g.translate(po.x, po.y + bob);
        /* 광채 */
        var gl = g.createRadialGradient(0, 0, 4, 0, 0, 34);
        gl.addColorStop(0, 'rgba(255,120,140,.42)'); gl.addColorStop(1, 'rgba(255,120,140,0)');
        g.fillStyle = gl; circle(g, 0, 0, 34); g.fill();
        /* 유리병 몸통 */
        g.fillStyle = 'rgba(255,255,255,.42)'; g.strokeStyle = '#5a2a3a'; g.lineWidth = 2.4;
        circle(g, 0, 2, 15); g.fill(); g.stroke();
        /* 붉은 약액 */
        g.save();
        circle(g, 0, 2, 13); g.clip();
        g.fillStyle = '#ff4d6d'; g.fillRect(-14, 0, 28, 18);
        g.fillStyle = '#ff9fb0'; rr(g, -10, 1, 20, 4, 2); g.fill();
        g.restore();
        /* 목 · 마개 */
        g.fillStyle = 'rgba(255,255,255,.5)'; g.strokeStyle = '#5a2a3a'; g.lineWidth = 2.2;
        rr(g, -5, -18, 10, 10, 3); g.fill(); g.stroke();
        g.fillStyle = '#c98850'; rr(g, -6, -24, 12, 8, 3); g.fill(); g.stroke();
        /* 하이라이트 */
        g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2.6; g.lineCap = 'round';
        g.beginPath(); g.arc(0, 2, 10, Math.PI * 1.05, Math.PI * 1.45); g.stroke();
        g.fillStyle = 'rgba(255,255,255,.9)';
        drawStarShape(g, 12, -14, 4, 1.6, 4); g.fill();
        g.restore();
      }
      /* 황금 물약 (최대 체력 +1) */
      for (var e = 0; e < G.elixirs.length; e++) {
        var el = G.elixirs[e];
        if (el.taken) continue;
        var ebob = Math.sin(t * 3.2 + el.bob) * 3.5;
        g.save();
        g.translate(el.x, el.y + ebob);
        var egl = g.createRadialGradient(0, 0, 4, 0, 0, 42);
        egl.addColorStop(0, 'rgba(255,225,110,.6)'); egl.addColorStop(0.5, 'rgba(255,200,80,.22)'); egl.addColorStop(1, 'rgba(255,200,80,0)');
        g.fillStyle = egl; circle(g, 0, 0, 42); g.fill();
        /* 회전 빛살 */
        g.save(); g.rotate(t * 1.4);
        g.fillStyle = 'rgba(255,244,190,.4)';
        for (var r = 0; r < 4; r++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(0, -3); g.lineTo(30, 0); g.lineTo(0, 3); g.closePath(); g.fill(); }
        g.restore();
        /* 유리병 몸통 */
        g.fillStyle = 'rgba(255,250,220,.55)'; g.strokeStyle = '#6a4a10'; g.lineWidth = 2.6;
        circle(g, 0, 2, 16); g.fill(); g.stroke();
        g.save(); circle(g, 0, 2, 14); g.clip();
        g.fillStyle = '#ffd23d'; g.fillRect(-15, 0, 30, 20);
        g.fillStyle = '#fff3b0'; rr(g, -11, 1, 22, 5, 2.5); g.fill();
        g.restore();
        /* 목 · 금마개 */
        g.fillStyle = 'rgba(255,252,235,.6)'; g.strokeStyle = '#6a4a10'; g.lineWidth = 2.2;
        rr(g, -5, -18, 10, 10, 3); g.fill(); g.stroke();
        g.fillStyle = '#ffe06b'; rr(g, -7, -25, 14, 9, 4); g.fill(); g.stroke();
        /* 하이라이트 · 별 */
        g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 2.6; g.lineCap = 'round';
        g.beginPath(); g.arc(0, 2, 11, Math.PI * 1.05, Math.PI * 1.45); g.stroke();
        g.fillStyle = '#fffbe0';
        drawStarShape(g, 13, -15, 5.5, 2.2, 4); g.fill();
        drawStarShape(g, -14, 12, 3.6, 1.5, 4); g.fill();
        g.restore();
      }
    }

    /* ── 출구 문 ──────────────────────────────────── */
    function drawExit(g, t) {
      var ex = G.level.exit;
      if (!ex) return;
      var x = ex.x, y = ex.y, w = ex.w, h = ex.h;
      var locked = !!G.exitLocked;
      var oa = clamp(G.exitAnim, 0, 1);      /* 0 = 철문 닫힘, 1 = 활짝 열림 */
      g.save();
      /* 문 뒤 빛무리: 잠김(푸른 불빛) / 열림(황금빛) */
      if (locked) {
        var lg = g.createRadialGradient(x + w / 2, y - h * 0.45, 6, x + w / 2, y - h * 0.45, 92);
        lg.addColorStop(0, 'rgba(120,170,255,.36)'); lg.addColorStop(1, 'rgba(80,120,220,0)');
        g.fillStyle = lg; circle(g, x + w / 2, y - h * 0.45, 92); g.fill();
      } else {
        var gl = g.createRadialGradient(x + w / 2, y - h * 0.45, 8, x + w / 2, y - h * 0.45, 110);
        gl.addColorStop(0, 'rgba(255,230,140,' + (0.3 + 0.3 * oa) + ')'); gl.addColorStop(1, 'rgba(255,200,90,0)');
        g.fillStyle = gl; circle(g, x + w / 2, y - h * 0.45, 110); g.fill();
      }
      /* 아치 프레임 */
      g.fillStyle = locked ? '#9aa3c4' : '#e8b878'; g.strokeStyle = '#3a1f14'; g.lineWidth = 3;
      archPath(g, x - 12, y - h - 12, w + 24, h + 12); g.fill(); g.stroke();
      g.fillStyle = locked ? '#cfd6ec' : '#ffe9c4';
      archPath(g, x - 6, y - h - 6, w + 12, h + 6); g.fill();
      /* 문 안쪽 */
      g.save();
      archPath(g, x, y - h, w, h); g.clip();
      g.fillStyle = '#180e20'; g.fillRect(x, y - h, w, h);
      /* 열린 뒤 빛나는 문 */
      if (oa > 0.01) {
        var dg = g.createLinearGradient(0, y - h, 0, y);
        dg.addColorStop(0, '#fff6c8'); dg.addColorStop(0.55, '#ffd66b'); dg.addColorStop(1, '#ff9f3d');
        g.globalAlpha = oa; g.fillStyle = dg; g.fillRect(x, y - h, w, h);
        g.fillStyle = 'rgba(255,255,255,.85)';
        for (var i = 0; i < 4; i++) {
          var a = t * 1.6 + i * 1.57;
          var sx = x + w / 2 + Math.cos(a) * (w * 0.28);
          var sy = y - h * 0.5 + Math.sin(a * 1.3) * (h * 0.28);
          drawStarShape(g, sx, sy, 4.5, 1.8, 4); g.fill();
        }
        g.globalAlpha = 1;
      }
      /* 철문 (잠겨 있거나 열리는 중이면 위로 밀려 올라감) */
      if (oa < 0.995) {
        g.save();
        g.translate(0, -oa * (h + 6));
        for (var side = 0; side < 2; side++) {
          var dx0 = x + side * (w / 2), dw = w / 2 - 0.5;
          var pg = g.createLinearGradient(dx0, 0, dx0 + dw, 0);
          pg.addColorStop(0, '#7a829c'); pg.addColorStop(0.45, '#4a5068'); pg.addColorStop(1, '#2a2e42');
          g.fillStyle = pg; g.strokeStyle = '#14101c'; g.lineWidth = 2.4;
          g.fillRect(dx0, y - h, dw, h);
          g.strokeRect(dx0 + 1, y - h + 1, dw - 2, h - 2);
          /* 세로 널빤지 */
          g.strokeStyle = 'rgba(16,12,26,.55)'; g.lineWidth = 1.8;
          for (var pl2 = 1; pl2 <= 2; pl2++) {
            var px2 = dx0 + (dw * pl2) / 3;
            g.beginPath(); g.moveTo(px2, y - h + 3); g.lineTo(px2, y - 3); g.stroke();
          }
        }
        /* 가로 철띠 + 리벳 */
        for (var bi = 0; bi < 3; bi++) {
          var by2 = y - h + 16 + bi * (h - 32) / 2;
          var bgr = g.createLinearGradient(0, by2, 0, by2 + 12);
          bgr.addColorStop(0, '#a6adc6'); bgr.addColorStop(0.5, '#5d6480'); bgr.addColorStop(1, '#363b54');
          g.fillStyle = bgr; g.strokeStyle = '#14101c'; g.lineWidth = 2;
          rr(g, x - 1, by2, w + 2, 12, 4); g.fill(); g.stroke();
          g.fillStyle = '#dfe5f7';
          for (var rv = 0; rv < 5; rv++) { circle(g, x + 8 + rv * (w - 16) / 4, by2 + 6, 2.1); g.fill(); }
        }
        /* 사슬 X자 */
        g.strokeStyle = '#c9a26a'; g.lineWidth = 4; g.lineCap = 'round'; g.setLineDash([7, 4]);
        g.beginPath(); g.moveTo(x + 6, y - h + 14); g.lineTo(x + w - 6, y - 24); g.stroke();
        g.beginPath(); g.moveTo(x + w - 6, y - h + 14); g.lineTo(x + 6, y - 24); g.stroke();
        g.setLineDash([]);
        /* 큰 자물쇠 */
        var lkx = x + w / 2, lky = y - h * 0.5 + 2;
        var pulse2 = locked ? (0.55 + 0.45 * Math.sin(t * 5)) : 0.2;
        g.fillStyle = 'rgba(255,90,110,' + (0.28 * pulse2) + ')'; circle(g, lkx, lky, 30); g.fill();
        g.strokeStyle = '#e8edff'; g.lineWidth = 6;
        g.beginPath(); g.arc(lkx, lky - 12, 12, Math.PI, 0); g.stroke();
        var lkg = g.createLinearGradient(0, lky - 12, 0, lky + 18);
        lkg.addColorStop(0, '#ffe793'); lkg.addColorStop(0.5, '#ffc93d'); lkg.addColorStop(1, '#c98a10');
        g.fillStyle = lkg; g.strokeStyle = '#6a4208'; g.lineWidth = 2.6;
        rr(g, lkx - 19, lky - 12, 38, 30, 8); g.fill(); g.stroke();
        g.fillStyle = '#5a3220'; circle(g, lkx, lky, 4.6); g.fill();
        g.fillRect(lkx - 2, lky, 4, 10);
        g.restore();
      }
      g.restore();
      /* 융단 계단 */
      g.fillStyle = locked ? '#5a4a6a' : '#c8304a'; g.strokeStyle = locked ? '#2a1e3a' : '#6a1024'; g.lineWidth = 2;
      rr(g, x - 18, y - 3, w + 36, 9, 4); g.fill(); g.stroke();
      g.fillStyle = locked ? '#8a80a8' : '#ffd66b'; rr(g, x - 14, y - 1, w + 28, 3, 1.5); g.fill();
      /* 안내 표지 */
      var label = locked ? '🔒 잠김' : '탈출!';
      var lx = x + w / 2, ly = y - h - 34 + Math.sin(t * 2.4) * 3;
      if (ly < 17) ly = 17;
      g.font = '900 17px ' + FONT;
      var tw = g.measureText(label).width + 26;
      g.fillStyle = 'rgba(42,18,30,.88)'; rr(g, lx - tw / 2, ly - 14, tw, 28, 14); g.fill();
      g.strokeStyle = locked ? '#ff7d9c' : '#ffd66b'; g.lineWidth = 2; rr(g, lx - tw / 2, ly - 14, tw, 28, 14); g.stroke();
      g.fillStyle = locked ? '#ffd2de' : '#ffe27a'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(label, lx, ly + 1);
      if (locked) {
        g.font = '900 11px ' + FONT;
        g.lineWidth = 3.5; g.strokeStyle = 'rgba(20,10,26,.9)'; g.lineJoin = 'round';
        g.strokeText('보스 격파 후 열림', lx, y - 12); g.fillStyle = '#ffd2de'; g.fillText('보스 격파 후 열림', lx, y - 12);
      }
      g.restore();
    }

    /* ── dp4 기믹 그리기: 화살 발사기 · 천장 낙석 · 화염구 · 투사체 ── */
    function drawTraps(g, t) {
      var camX = G.camX, vL = camX - 90, vR = camX + W + 90, i;
      /* 화살 발사기 */
      for (i = 0; i < G.darts.length; i++) {
        var da = G.darts[i];
        if (da.x < vL || da.x > vR) continue;
        g.save();
        g.translate(da.x, da.y);
        var rec = da.anim > 0 ? Math.sin(da.anim * Math.PI) * 3 : 0;
        g.translate(-da.dir * rec, 0);
        g.fillStyle = 'rgba(20,8,20,.3)'; ellipse(g, 2, 2, 20, 5, 0); g.fill();
        var bg = g.createLinearGradient(0, -46, 0, 0);
        bg.addColorStop(0, '#8a8fb8'); bg.addColorStop(1, '#4a4d70');
        g.fillStyle = bg; g.strokeStyle = '#1e1a30'; g.lineWidth = 2.4;
        rr(g, -17, -46, 34, 46, 12); g.fill(); g.stroke();
        g.fillStyle = '#ffd66b'; rr(g, -17, -22, 34, 5, 2.5); g.fill();
        g.fillStyle = '#1a1226'; circle(g, da.dir * 8, -34, 7); g.fill();
        g.strokeStyle = '#c9925a'; g.lineWidth = 2.4; circle(g, da.dir * 8, -34, 7); g.stroke();
        if (da.tele) {
          var blink = 0.5 + 0.5 * Math.sin(t * 40);
          g.fillStyle = 'rgba(255,90,90,' + (0.45 + 0.5 * blink) + ')'; circle(g, da.dir * 8, -34, 4.6); g.fill();
          g.font = '900 15px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.lineWidth = 4; g.strokeStyle = 'rgba(40,10,16,.9)'; g.lineJoin = 'round';
          g.strokeText('!', 0, -62); g.fillStyle = '#ff8a8a'; g.fillText('!', 0, -62);
        } else {
          g.fillStyle = '#ff4d5a'; circle(g, da.dir * 8, -34, 2.4); g.fill();
        }
        g.fillStyle = 'rgba(255,230,160,.75)';
        g.beginPath(); g.moveTo(da.dir * 22, -36); g.lineTo(da.dir * 32, -32); g.lineTo(da.dir * 22, -28); g.closePath(); g.fill();
        g.restore();
      }
      /* 천장 낙석 */
      for (i = 0; i < G.rocks.length; i++) {
        var rk = G.rocks[i];
        if (rk.x < vL || rk.x > vR) continue;
        if (rk.state === 'idle' || rk.state === 'warn') {
          var shx = rk.state === 'warn' ? Math.sin(t * 60) * 2.4 : 0;
          g.save(); g.translate(rk.x + shx, rk.y);
          g.fillStyle = '#6a5a72'; g.strokeStyle = '#2a1e34'; g.lineWidth = 2.6; g.lineJoin = 'round';
          g.beginPath();
          g.moveTo(-20, 0); g.quadraticCurveTo(-24, 12, -12, 18); g.quadraticCurveTo(-10, 28, 0, 30);
          g.quadraticCurveTo(10, 28, 12, 18); g.quadraticCurveTo(24, 12, 20, 0); g.closePath(); g.fill(); g.stroke();
          g.fillStyle = 'rgba(255,255,255,.22)'; ellipse(g, -6, 9, 5, 3, -0.4); g.fill();
          g.strokeStyle = 'rgba(30,18,40,.7)'; g.lineWidth = 1.8;
          g.beginPath(); g.moveTo(-4, 4); g.lineTo(1, 14); g.lineTo(-2, 22); g.stroke();
          if (rk.state === 'warn') {
            g.fillStyle = 'rgba(255,120,90,' + (0.4 + 0.3 * Math.sin(t * 30)) + ')';
            ellipse(g, 0, 36, 22, 6, 0); g.fill();
            g.font = '900 16px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
            g.lineWidth = 4; g.strokeStyle = 'rgba(40,10,16,.9)'; g.lineJoin = 'round';
            g.strokeText('!', 0, 46); g.fillStyle = '#ffd23d'; g.fillText('!', 0, 46);
          }
          g.restore();
        } else if (rk.state === 'fall') {
          g.save(); g.translate(rk.x, rk.ry + 14);
          g.fillStyle = 'rgba(255,255,255,.18)'; rr(g, -8, -34, 16, 22, 8); g.fill();
          g.fillStyle = '#7a6a82'; g.strokeStyle = '#2a1e34'; g.lineWidth = 2.6;
          circle(g, 0, 0, 16); g.fill(); g.stroke();
          g.fillStyle = 'rgba(255,255,255,.25)'; ellipse(g, -5, -5, 5, 3, -0.5); g.fill();
          g.strokeStyle = 'rgba(30,18,40,.7)'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(-5, 2); g.lineTo(2, 6); g.lineTo(4, -2); g.stroke();
          g.restore();
        } else if (rk.state === 'broken') {
          g.save(); g.globalAlpha = clamp(rk.t / rk.cd, 0, 1) * 0.85;
          g.fillStyle = '#6a5a72'; g.strokeStyle = '#2a1e34'; g.lineWidth = 2;
          for (var k = 0; k < 3; k++) { rr(g, rk.x - 18 + k * 13, rk.y - 9 + (k % 2) * 3, 11, 8, 3); g.fill(); g.stroke(); }
          g.restore();
        }
      }
      /* 화염구 화구 */
      for (i = 0; i < G.fireballs.length; i++) {
        var fb = G.fireballs[i];
        if (fb.x < vL || fb.x > vR) continue;
        g.save(); g.translate(fb.x, fb.y);
        g.fillStyle = 'rgba(20,8,20,.3)'; ellipse(g, 2, 2, 22, 5, 0); g.fill();
        g.fillStyle = '#4a3a52'; g.strokeStyle = '#1e1428'; g.lineWidth = 2.4;
        rr(g, -20, -14, 40, 14, 6); g.fill(); g.stroke();
        for (var gb = 0; gb < 3; gb++) { g.fillStyle = '#1a1226'; rr(g, -14 + gb * 10, -10, 6, 6, 2); g.fill(); }
        if (fb.tele) {
          var fl = 0.5 + 0.5 * Math.sin(t * 28);
          g.fillStyle = 'rgba(255,150,60,' + (0.5 + 0.45 * fl) + ')';
          ellipse(g, 0, -16, 14 + fl * 4, 10 + fl * 4, 0); g.fill();
          g.font = '900 15px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.lineWidth = 4; g.strokeStyle = 'rgba(40,10,16,.9)'; g.lineJoin = 'round';
          g.strokeText('!', 0, -40); g.fillStyle = '#ffb347'; g.fillText('!', 0, -40);
        } else {
          g.fillStyle = 'rgba(255,120,50,.35)'; ellipse(g, 0, -8, 10, 4, 0); g.fill();
        }
        g.fillStyle = 'rgba(255,190,110,.85)';
        g.beginPath(); g.moveTo(fb.dir * 10, -30); g.lineTo(fb.dir * 18, -25); g.lineTo(fb.dir * 10, -20); g.closePath(); g.fill();
        g.restore();
      }
      /* 투사체 (화살 · 화염구) */
      for (i = 0; i < G.trapShots.length; i++) {
        var s = G.trapShots[i];
        if (s.x < vL || s.x > vR) continue;
        if (s.type === 'arrow') {
          g.save(); g.translate(s.x, s.y); g.scale(s.vx >= 0 ? 1 : -1, 1);
          g.strokeStyle = 'rgba(255,240,200,.35)'; g.lineWidth = 3; g.lineCap = 'round';
          g.beginPath(); g.moveTo(-30, 0); g.lineTo(-8, 0); g.stroke();
          g.strokeStyle = '#e8c88a'; g.lineWidth = 3; g.beginPath(); g.moveTo(-14, 0); g.lineTo(10, 0); g.stroke();
          g.fillStyle = '#ff4d5a'; g.strokeStyle = '#5a1420'; g.lineWidth = 1.8; g.lineJoin = 'round';
          g.beginPath(); g.moveTo(16, 0); g.lineTo(6, -5); g.lineTo(6, 5); g.closePath(); g.fill(); g.stroke();
          g.fillStyle = '#bfe8ff'; g.beginPath(); g.moveTo(-14, 0); g.lineTo(-22, -5); g.lineTo(-18, 0); g.lineTo(-22, 5); g.closePath(); g.fill();
          g.restore();
        } else if (s.type === 'fireball') {
          var fade = clamp(s.life * 4, 0, 1);
          g.save(); g.globalAlpha = fade;
          var fg2 = g.createRadialGradient(s.x, s.y, 2, s.x, s.y, s.r * 1.7);
          fg2.addColorStop(0, 'rgba(255,250,220,.95)'); fg2.addColorStop(0.4, 'rgba(255,190,60,.9)'); fg2.addColorStop(0.8, 'rgba(255,110,40,.5)'); fg2.addColorStop(1, 'rgba(255,90,30,0)');
          g.fillStyle = fg2; circle(g, s.x, s.y, s.r * 1.7); g.fill();
          g.fillStyle = 'rgba(255,150,60,.5)';
          ellipse(g, s.x - Math.sign(s.vx) * s.r * 1.1, s.y + 3, s.r * 1.2, s.r * 0.5, 0); g.fill();
          g.fillStyle = '#fff6c8'; circle(g, s.x, s.y, s.r * 0.45); g.fill();
          g.restore();
        }
      }
    }

    /* ── 경비병 ───────────────────────────────────── */
    function drawGuards(g, t) {
      for (var i = 0; i < G.guards.length; i++) {
        var gd = G.guards[i];
        if (gd.dead) {
          if (gd.deadT < 0.6) {
            g.save(); g.globalAlpha = Math.max(0, 1 - gd.deadT / 0.6);
            g.translate(gd.x, gd.y - gd.deadT * 30);
            g.fillStyle = 'rgba(255,255,255,.8)';
            for (var p2 = 0; p2 < 5; p2++) { circle(g, Math.cos(p2 * 1.26 + gd.deadT * 4) * 20, -20 + Math.sin(p2 * 1.26) * 14, 5); g.fill(); }
            g.restore();
          }
          continue;
        }
        drawGuardFigure(g, gd, t);
      }
    }

    function drawGuardFigure(g, gd, t) {
      g.save();
      g.translate(gd.x, gd.y);
      /* 그림자 */
      g.fillStyle = 'rgba(20,8,20,.3)';
      ellipse(g, 0, 2, 18, 5, 0); g.fill();
      g.scale(gd.face, 1);
      if (gd.flash > 0 && Math.floor(gd.flash * 30) % 2 === 0) g.globalAlpha = 0.55;

      var moving = (gd.state === 'patrol' || gd.state === 'chase');
      var ph = gd.anim * 11;
      var step = moving ? Math.sin(ph) : 0;
      var bob = moving ? Math.abs(Math.sin(ph)) * -2 : Math.sin(t * 3 + gd.x) * 0.8;
      g.translate(0, bob);

      var OL = '#3a1c1c';
      var C_ARMOR = '#9a3b4c', C_ARMOR_HI = '#c85a68', C_PANTS = '#3d2a4a', C_BOOT = '#5a3a22';
      var C_SKIN = '#e0a878', C_TURBAN = '#d8455a', C_TURBAN_HI = '#f47a88';

      /* 뒷다리 */
      drawLimb(g, -3, -24, -8 - step * 8, -2, 8, C_PANTS, OL);
      ellipse(g, -8 - step * 8, -2, 7, 4, 0); g.fillStyle = C_BOOT; g.fill(); g.strokeStyle = OL; g.lineWidth = 2; g.stroke();
      /* 앞다리 */
      drawLimb(g, 3, -24, 6 + step * 8, -2, 8, C_PANTS, OL);
      ellipse(g, 6 + step * 8, -2, 7, 4, 0); g.fillStyle = C_BOOT; g.fill(); g.stroke();
      /* 몸통 (둥근 갑옷) */
      var gr = g.createLinearGradient(0, -46, 0, -18);
      gr.addColorStop(0, C_ARMOR_HI); gr.addColorStop(1, C_ARMOR);
      g.fillStyle = gr; g.strokeStyle = OL; g.lineWidth = 2.4;
      rr(g, -10, -46, 20, 26, 9); g.fill(); g.stroke();
      g.fillStyle = '#ffd66b'; rr(g, -10, -28, 20, 5, 2.5); g.fill();
      g.fillStyle = 'rgba(255,255,255,.35)'; rr(g, -6, -42, 5, 12, 2.5); g.fill();
      /* 머리 */
      g.fillStyle = C_SKIN; g.strokeStyle = OL; g.lineWidth = 2.4;
      circle(g, 1, -52, 10.5); g.fill(); g.stroke();
      /* 터번 */
      g.fillStyle = C_TURBAN; g.strokeStyle = '#6a1c2c'; g.lineWidth = 2.2;
      ellipse(g, 0, -60, 12.5, 8, -0.08); g.fill(); g.stroke();
      ellipse(g, 4, -64, 9, 6, 0.15); g.fill(); g.stroke();
      g.fillStyle = '#ffd66b'; rr(g, -9, -58, 20, 4, 2); g.fill();
      g.fillStyle = '#7be0ff'; circle(g, 3, -59, 2.6); g.fill();
      /* 얼굴: 장난기 있는 눈썹 + 눈 */
      if (gd.state === 'stagger') {
        g.strokeStyle = '#3a1c1c'; g.lineWidth = 2; g.lineCap = 'round';
        g.beginPath(); g.moveTo(-3, -53); g.lineTo(2, -50); g.lineTo(-3, -47); g.stroke();
      } else {
        g.fillStyle = '#fff'; g.strokeStyle = '#3a1c1c'; g.lineWidth = 1.6;
        ellipse(g, 3, -52, 3.4, 4, 0); g.fill(); g.stroke();
        g.fillStyle = '#2a1616'; circle(g, 4, -52, 1.9); g.fill();
        g.strokeStyle = '#3a1c1c'; g.lineWidth = 2.2; g.lineCap = 'round';
        g.beginPath(); g.moveTo(-1, -58); g.lineTo(7, -55); g.stroke();
      }
      /* 콧수염 */
      g.strokeStyle = '#3a1c1c'; g.lineWidth = 2.4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-1, -46); g.quadraticCurveTo(3, -44, 8, -46); g.stroke();

      /* 곡도 팔 자세 */
      var armX = 8, armY = -36, swordAng = 1.1, swordOff = 0;
      if (gd.state === 'windup') {
        var k = 1 - clamp(gd.t / GUARD_WINDUP, 0, 1);
        armX = 2 - k * 6; armY = -44 - k * 8; swordAng = 1.1 - k * 2.0;
      } else if (gd.state === 'thrust') {
        var k2 = 1 - clamp(gd.t / 0.22, 0, 1);
        armX = 14 + k2 * 14; armY = -34; swordAng = 0.05;
      } else if (gd.state === 'recover' || gd.state === 'stagger') {
        armX = 6; armY = -32; swordAng = 1.4;
      } else {
        armX = 8 + step * 3; armY = -36; swordAng = 1.15;
      }
      /* 팔 */
      drawLimb(g, 4, -42, armX, armY, 6.5, C_SKIN, OL);
      /* 칼 */
      drawScimitar(g, armX, armY, swordAng, 0.95, gd.state === 'windup' ? '#fff3b0' : null);
      g.restore();

      /* 머리 위 표시 (상태) */
      g.save();
      g.translate(gd.x, gd.y);
      if (gd.state === 'windup') {
        g.font = '900 22px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineWidth = 5; g.strokeStyle = '#2a0c10'; g.lineJoin = 'round';
        g.strokeText('!', 0, -84); g.fillStyle = '#ffd23d'; g.fillText('!', 0, -84);
      } else if (gd.state === 'stagger') {
        g.font = '900 18px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineWidth = 4; g.strokeStyle = '#101a30'; g.lineJoin = 'round';
        g.strokeText('★', 0, -84); g.fillStyle = '#bfe8ff'; g.fillText('★', 0, -84);
      } else if (gd.state === 'alert' || gd.state === 'chase') {
        g.font = '900 20px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineWidth = 5; g.strokeStyle = '#2a0c10'; g.lineJoin = 'round';
        g.strokeText('!', 0, -84); g.fillStyle = '#ff8a8a'; g.fillText('!', 0, -84);
      }
      /* 체력 하트 */
      if (gd.hp < gd.maxHp || gd.state !== 'patrol') {
        g.font = '900 11px ' + MONO; g.textAlign = 'center'; g.textBaseline = 'middle';
        var hs = '';
        for (var h2 = 0; h2 < gd.maxHp; h2++) hs += h2 < gd.hp ? '♥' : '♡';
        g.lineWidth = 3.6; g.strokeStyle = 'rgba(30,10,20,.9)'; g.lineJoin = 'round';
        g.strokeText(hs, 0, -68); g.fillStyle = '#ff8a9a'; g.fillText(hs, 0, -68);
      }
      g.restore();
    }

    function drawLimb(g, x1, y1, x2, y2, w, col, outline) {
      g.lineCap = 'round'; g.lineJoin = 'round';
      if (outline) {
        g.strokeStyle = outline; g.lineWidth = w + 3.8;
        g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
      }
      g.strokeStyle = col; g.lineWidth = w;
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    }

    /* 곡도(초승달 모양 칼): 원점 = 손잡이, +x 방향으로 뻗음 */
    function drawScimitar(g, hx, hy, angle, sc, glint) {
      g.save();
      g.translate(hx, hy);
      g.rotate(angle);
      g.scale(sc || 1, sc || 1);
      g.lineCap = 'round'; g.lineJoin = 'round';
      /* 손잡이 */
      g.strokeStyle = '#3a1c10'; g.lineWidth = 7.5;
      g.beginPath(); g.moveTo(-10, 0); g.lineTo(0, 0); g.stroke();
      g.strokeStyle = '#8a5430'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(-9, 0); g.lineTo(-1, 0); g.stroke();
      /* 가드 */
      g.fillStyle = '#ffd66b'; g.strokeStyle = '#8a5a10'; g.lineWidth = 2;
      ellipse(g, 1, 0, 3.6, 8, 0); g.fill(); g.stroke();
      /* 곡도 날 */
      g.beginPath();
      g.moveTo(3, -5);
      g.quadraticCurveTo(24, -12, 42, -17);
      g.quadraticCurveTo(28, 2, 4, 6);
      g.closePath();
      g.fillStyle = '#f2f6ff'; g.fill();
      g.strokeStyle = '#4a5a8a'; g.lineWidth = 2.2; g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.8;
      g.beginPath(); g.moveTo(7, -2); g.quadraticCurveTo(23, -7, 35, -13); g.stroke();
      if (glint) {
        g.fillStyle = '#fff6c0';
        drawStarShape(g, 44, -18, 7, 2.6, 4); g.fill();
      }
      g.restore();
    }

    /* ── 사막의 왕자 (터번·망토·곡도) ─────────────── */
    function drawPrince(g, t) {
      var p = G.player;
      if (!p) return;

      g.save();
      g.translate(p.px, p.py);

      /* 그림자 (땅에 있을 때) */
      if (p.onGround) {
        g.fillStyle = 'rgba(20,8,20,.3)';
        ellipse(g, 0, 2, 17, 5, 0); g.fill();
      }

      if (p.hanging) {
        drawPrinceHanging(g, p, t);
        g.restore();
        drawInvulnRing(g, p, t);
        return;
      }
      if (p.climb) {
        drawPrinceClimb(g, p, t);
        g.restore();
        drawInvulnRing(g, p, t);
        return;
      }
      if (p.onLadder) {
        drawPrinceLadder(g, p, t);
        g.restore();
        drawInvulnRing(g, p, t);
        return;
      }

      g.scale(p.dir, 1);
      if (p.squash > 0) g.scale(1 + p.squash * 0.35, 1 - p.squash * 0.4);
      else if (p.squash < 0) g.scale(1 + p.squash * 0.4, 1 - p.squash * 0.5);

      var OL = '#3a1c12';
      var C_SKIN = '#f2c48d', C_TUNIC = '#fff1d6', C_TUNIC_D = '#e8d4b0', C_SASH = '#e0455a';
      var C_PANTS = '#3b5fc9', C_PANTS_D = '#26428f', C_BOOT = '#7a4a2a';
      var C_CAPE = '#7a4bd6', C_CAPE_HI = '#9d6ff0', C_TURBAN = '#fff8ec', C_GOLD = '#ffd66b';

      var speed = Math.abs(p.vx);
      var running = p.onGround && speed > 25;
      var ph = p.runT * 15;
      var step = running ? Math.sin(ph) : 0;
      var bob = running ? Math.abs(Math.sin(ph)) * -2.2 : (p.onGround ? Math.sin(t * 3 + p.px * 0.02) * 0.8 : 0);

      var attacking = p.attackT > 0;
      var blocking = p.block;
      var airborne = !p.onGround;

      /* 망토 (몸 뒤에서 펄럭) */
      var wind = (running ? 14 : 5) + (airborne ? Math.min(18, Math.abs(p.vy) * 0.03) : 0);
      var wave = Math.sin(t * 7 + p.runT * 9) * 4;
      g.save();
      g.fillStyle = C_CAPE; g.strokeStyle = '#3c1f78'; g.lineWidth = 2.4; g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(-5, -46);
      g.quadraticCurveTo(-14 - wind * 0.5, -38 + wave, -16 - wind, -16 - wave * 0.5);
      g.quadraticCurveTo(-11 - wind * 0.5, -12, -7 - wind * 0.35, -18 + wave * 0.4);
      g.quadraticCurveTo(-4, -24, -2, -28);
      g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(190,150,255,.7)'; g.lineWidth = 2; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-6, -42); g.quadraticCurveTo(-13 - wind * 0.5, -34 + wave, -14 - wind * 0.85, -20); g.stroke();
      g.restore();

      /* 다리 */
      var legA, legB, footA, footB;
      if (airborne) {
        var tuck = clamp(-p.vy / 500, -1, 1);
        legA = { kx: 8, ky: -16 - tuck * 4, fx: 12, fy: -10 - tuck * 6 };
        legB = { kx: -8, ky: -16, fx: -13, fy: -9 + tuck * 2 };
      } else if (attacking || blocking) {
        legA = { kx: 8, ky: -13, fx: 12, fy: -1 };
        legB = { kx: -6, ky: -13, fx: -11, fy: -1 };
      } else {
        var s = step;
        legA = { kx: 5 + s * 5, ky: -13, fx: 4 + s * 12, fy: -1 - Math.max(0, s) * 3 };
        legB = { kx: -5 - s * 5, ky: -13, fx: -4 - s * 12, fy: -1 - Math.max(0, -s) * 3 };
      }
      drawLeg(g, -2, -25, legB, C_PANTS, C_BOOT, OL);
      drawLeg(g, 2, -25, legA, C_PANTS, C_BOOT, OL);

      /* 몸통 (크림색 튜닉) */
      var ty = -46 + bob * 0.2;
      var grT = g.createLinearGradient(0, ty, 0, -20);
      grT.addColorStop(0, '#fffaf0'); grT.addColorStop(1, C_TUNIC_D);
      g.fillStyle = grT; g.strokeStyle = OL; g.lineWidth = 2.4;
      rr(g, -10, ty, 20, 28, 9); g.fill(); g.stroke();
      /* 붉은 허리띠 + 매듭 */
      g.fillStyle = C_SASH;
      rr(g, -10.5, -30, 21, 7, 3.5); g.fill();
      g.strokeStyle = OL; g.lineWidth = 2; rr(g, -10.5, -30, 21, 7, 3.5); g.stroke();
      g.beginPath(); g.moveTo(7, -25); g.lineTo(13, -18 + Math.sin(t * 6) * 2); g.lineTo(9, -17); g.closePath(); g.fillStyle = C_SASH; g.fill();

      /* 뒤팔 */
      var armSw = running ? -step * 8 : 0;
      drawLimb(g, -4, -44 + bob * 0.2, -8 + armSw, -30, 6.5, C_SKIN, OL);

      /* 머리 */
      var hy = -56 + bob * 0.3;
      g.fillStyle = C_SKIN; g.strokeStyle = OL; g.lineWidth = 2.4;
      circle(g, 2, hy, 10.5); g.fill(); g.stroke();
      /* 귀 */
      g.fillStyle = C_SKIN; ellipse(g, -6, hy + 1, 3, 4, 0); g.fill(); g.stroke();
      /* 얼굴 (눈·눈썹·미소) */
      if (p.hurtT > 0) {
        g.strokeStyle = '#3a1c12'; g.lineWidth = 2; g.lineCap = 'round';
        g.beginPath(); g.moveTo(6, hy - 3); g.lineTo(10, hy - 1); g.lineTo(6, hy + 1); g.stroke();
      } else if (p.blinkT < 0.12) {
        g.strokeStyle = '#3a1c12'; g.lineWidth = 2; g.lineCap = 'round';
        g.beginPath(); g.moveTo(6, hy - 1); g.lineTo(11, hy - 1); g.stroke();
      } else {
        g.fillStyle = '#2a1410'; circle(g, 8.4, hy - 1, 2); g.fill();
        g.fillStyle = '#fff'; circle(g, 9.1, hy - 1.8, 0.8); g.fill();
        g.strokeStyle = '#3a1c12'; g.lineWidth = 1.8; g.lineCap = 'round';
        g.beginPath(); g.moveTo(5, hy - 5); g.lineTo(11, hy - 4.4); g.stroke();
      }
      g.strokeStyle = '#7a3a20'; g.lineWidth = 1.8; g.lineCap = 'round';
      g.beginPath(); g.moveTo(6, hy + 5); g.quadraticCurveTo(9, hy + 7.4, 12, hy + 5); g.stroke();
      g.fillStyle = 'rgba(255,140,150,.45)'; circle(g, 7, hy + 2.6, 2.2); g.fill();
      /* 터번 (크림색 두툼한 감김 + 금띠 + 보석 + 깃털) */
      g.fillStyle = C_TURBAN; g.strokeStyle = '#8a6a3a'; g.lineWidth = 2.2;
      ellipse(g, 1, hy - 9, 13, 8.2, -0.08); g.fill(); g.stroke();
      ellipse(g, 4, hy - 13, 9.5, 6, 0.14); g.fill(); g.stroke();
      g.fillStyle = C_GOLD; rr(g, -10, hy - 7, 22, 4.2, 2.1); g.fill();
      g.fillStyle = '#2ec4c4'; g.strokeStyle = '#0e5a5a'; g.lineWidth = 1.4;
      circle(g, 3, hy - 6, 2.8); g.fill(); g.stroke();
      /* 깃털 */
      g.fillStyle = '#ff8a5c'; g.strokeStyle = '#8a3a1a'; g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(-2, hy - 15);
      g.quadraticCurveTo(-12, hy - 26, -6, hy - 34);
      g.quadraticCurveTo(4, hy - 26, 2, hy - 15);
      g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(-2, hy - 17); g.lineTo(-5, hy - 30); g.stroke();

      /* 앞팔 + 곡도 */
      if (attacking) {
        var k = 1 - clamp(p.attackT / 0.26, 0, 1);
        var ext = Math.sin(Math.min(1, k * 2.2) * Math.PI * 0.5) * 18;
        var hx2 = 8 + ext, hy2 = -34 + bob * 0.2;
        drawLimb(g, 4, -43 + bob * 0.2, hx2, hy2, 6.8, C_SKIN, OL);
        /* 찌르기 궤적 */
        g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 3; g.lineCap = 'round';
        g.beginPath(); g.moveTo(hx2 + 18, hy2 - 6); g.quadraticCurveTo(hx2 + 44, hy2 - 10, hx2 + 66, hy2 - 14); g.stroke();
        drawScimitar(g, hx2, hy2, 0.02, 1.05, k < 0.6 ? '#fff6c0' : null);
      } else if (blocking) {
        var bx2 = 12, by2 = -33 + bob * 0.2;
        drawLimb(g, 4, -43 + bob * 0.2, bx2, by2, 6.8, C_SKIN, OL);
        drawScimitar(g, bx2, by2 + 2, -1.3, 1.05, null);
        /* 막기 방패 광채 */
        g.strokeStyle = 'rgba(150,220,255,.85)'; g.lineWidth = 3.4; g.lineCap = 'round';
        g.beginPath(); g.arc(6, -34, 24, -0.95, 0.85); g.stroke();
      } else {
        var hx3 = 9 + armSw * 0.5, hy3 = -32 + bob * 0.2;
        drawLimb(g, 4, -43 + bob * 0.2, hx3, hy3, 6.8, C_SKIN, OL);
        drawScimitar(g, hx3, hy3, 1.05 + (running ? step * 0.12 : 0), 0.95, null);
      }
      g.restore();
      drawInvulnRing(g, p, t);
    }

    function drawInvulnRing(g, p, t) {
      if (!(p.invuln > 0) || G.state !== 'playing') return;
      g.save();
      g.translate(p.px, p.py - 28);
      var a = 0.45 + 0.25 * Math.sin(t * 12);
      g.strokeStyle = 'rgba(150,230,255,' + a + ')'; g.lineWidth = 3;
      g.beginPath(); g.ellipse(0, 0, 26, 36, 0, 0, TAU); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,' + (a * 0.6) + ')'; g.lineWidth = 1.6;
      g.beginPath(); g.ellipse(0, 0, 30, 40, 0, 0, TAU); g.stroke();
      g.restore();
    }

    function drawLeg(g, hipX, hipY, lg, pants, boot, OL) {
      /* 허벅지 → 정강이 (두 마디 둥근 관절) */
      drawLimb(g, hipX, hipY, lg.kx, lg.ky, 9, pants, OL);
      drawLimb(g, lg.kx, lg.ky, lg.fx, lg.fy - 2, 7.5, pants, OL);
      /* 신발 */
      g.fillStyle = boot; g.strokeStyle = OL; g.lineWidth = 2;
      ellipse(g, lg.fx + 2, lg.fy - 1, 7.5, 4.4, 0); g.fill(); g.stroke();
    }

    function drawPrinceHanging(g, p, t) {
      /* 매달린 자세: 손이 난간(y=0 기준 -50)에 걸쳐 있고 몸이 아래로 축 늘어짐 */
      g.scale(p.dir, 1);
      var OL = '#3a1c12';
      var C_SKIN = '#f2c48d', C_TUNIC = '#fff1d6', C_SASH = '#e0455a', C_PANTS = '#3b5fc9', C_BOOT = '#7a4a2a';
      var C_CAPE = '#7a4bd6', C_TURBAN = '#fff8ec', C_GOLD = '#ffd66b';
      var sw = Math.sin(t * 2.6) * 2;
      /* 망토 아래로 축 늘어짐 */
      g.fillStyle = C_CAPE; g.strokeStyle = '#3c1f78'; g.lineWidth = 2.4; g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(-5, -40);
      g.quadraticCurveTo(-15 + sw, -28, -12 + sw, -8);
      g.quadraticCurveTo(-7, -4, -3 + sw * 0.4, -12);
      g.closePath(); g.fill(); g.stroke();
      /* 다리 (살짝 굽혀 매달림) */
      drawLimb(g, -2, -22, -6 + sw * 0.5, -12, 8.5, C_PANTS, OL);
      drawLimb(g, -6 + sw * 0.5, -12, -4 + sw, -4, 7.5, C_PANTS, OL);
      ellipse(g, -2 + sw, -2, 7.5, 4.2, 0); g.fillStyle = C_BOOT; g.fill(); g.strokeStyle = OL; g.lineWidth = 2; g.stroke();
      drawLimb(g, 2, -22, 4 + sw * 0.5, -12, 8.5, C_PANTS, OL);
      drawLimb(g, 4 + sw * 0.5, -12, 3 + sw, -4, 7.5, C_PANTS, OL);
      ellipse(g, 6 + sw, -2, 7.5, 4.2, 0); g.fill(); g.stroke();
      /* 몸통 */
      g.fillStyle = C_TUNIC; g.strokeStyle = OL; g.lineWidth = 2.4;
      rr(g, -9, -42, 18, 24, 8); g.fill(); g.stroke();
      g.fillStyle = C_SASH; rr(g, -9.5, -27, 19, 6, 3); g.fill(); g.strokeStyle = OL; g.lineWidth = 2; rr(g, -9.5, -27, 19, 6, 3); g.stroke();
      /* 머리 */
      g.fillStyle = C_SKIN; g.strokeStyle = OL; g.lineWidth = 2.4;
      circle(g, 2, -50, 10); g.fill(); g.stroke();
      g.fillStyle = '#2a1410'; circle(g, 7, -49, 2); g.fill();
      g.strokeStyle = '#3a1c12'; g.lineWidth = 1.8; g.lineCap = 'round';
      g.beginPath(); g.moveTo(5, -45.4); g.lineTo(10, -46); g.stroke();
      /* 터번 + 깃털 */
      g.fillStyle = C_TURBAN; g.strokeStyle = '#8a6a3a'; g.lineWidth = 2.2;
      ellipse(g, 1, -57, 12.5, 7.6, -0.08); g.fill(); g.stroke();
      ellipse(g, 4, -61, 9, 5.6, 0.14); g.fill(); g.stroke();
      g.fillStyle = C_GOLD; rr(g, -9, -55, 21, 4, 2); g.fill();
      g.fillStyle = '#ff8a5c'; g.strokeStyle = '#8a3a1a'; g.lineWidth = 1.8;
      g.beginPath(); g.moveTo(-2, -63); g.quadraticCurveTo(-12, -74, -6, -82); g.quadraticCurveTo(4, -74, 2, -63); g.closePath(); g.fill(); g.stroke();
      /* 두 팔을 위로 뻗어 난간을 잡음 */
      drawLimb(g, 3, -40, 4, -58, 6.6, C_SKIN, OL);
      drawLimb(g, -3, -40, 1, -58, 6.6, C_SKIN, OL);
      /* 난간 위 손 */
      g.fillStyle = C_SKIN; g.strokeStyle = OL; g.lineWidth = 2;
      ellipse(g, 6, -59, 5.4, 4.4, 0); g.fill(); g.stroke();
      ellipse(g, 0, -58.4, 5.4, 4.4, 0); g.fill(); g.stroke();
    }

    function drawPrinceLadder(g, p, t) {
      /* 사다리를 잡고 오르내리는 자세: 사다리를 향해 몸을 붙이고 팔·다리가 번갈아 오름 */
      var ol = '#3a1c12';
      var skin = '#f2c48d', tunic = '#fff1d6', sash = '#e0455a', pants = '#3b5fc9', boot = '#7a4a2a';
      var cape = '#7a4bd6', turban = '#fff8ec', gold = '#ffd66b';
      var climbPh = p.runT * 7.5;
      var alt = Math.sin(climbPh);
      var armL = alt * 8, armR = -alt * 8, legL = -alt * 6, legR = alt * 6;
      g.scale(1, 1);
      /* 망토 */
      g.fillStyle = cape; g.strokeStyle = '#3c1f78'; g.lineWidth = 2.4; g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(-6, -44);
      g.quadraticCurveTo(-18, -32, -14, -10);
      g.quadraticCurveTo(-7, -6, -4, -16);
      g.closePath(); g.fill(); g.stroke();
      /* 다리 (가로대를 번갈아 딛음) */
      drawLimb(g, -3, -24, -6, -13 + legL * 0.5, 8.5, pants, ol);
      drawLimb(g, -6, -13 + legL * 0.5, -5, -4 + legL, 7.5, pants, ol);
      ellipse(g, -3, -2 + legL, 7.5, 4.2, 0); g.fillStyle = boot; g.fill(); g.strokeStyle = ol; g.lineWidth = 2; g.stroke();
      drawLimb(g, 3, -24, 6, -13 + legR * 0.5, 8.5, pants, ol);
      drawLimb(g, 6, -13 + legR * 0.5, 5, -4 + legR, 7.5, pants, ol);
      ellipse(g, 7, -2 + legR, 7.5, 4.2, 0); g.fill(); g.stroke();
      /* 몸통 */
      g.fillStyle = tunic; g.strokeStyle = ol; g.lineWidth = 2.4;
      rr(g, -9, -44, 18, 24, 8); g.fill(); g.stroke();
      g.fillStyle = sash; rr(g, -9.5, -29, 19, 6, 3); g.fill(); g.strokeStyle = ol; g.lineWidth = 2; rr(g, -9.5, -29, 19, 6, 3); g.stroke();
      /* 머리 */
      g.fillStyle = skin; g.strokeStyle = ol; g.lineWidth = 2.4;
      circle(g, 1, -52, 10); g.fill(); g.stroke();
      g.fillStyle = '#2a1410'; circle(g, 5, -53, 2); g.fill();
      g.strokeStyle = ol; g.lineWidth = 1.8; g.lineCap = 'round';
      g.beginPath(); g.moveTo(3, -48.4); g.lineTo(8, -49); g.stroke();
      g.fillStyle = turban; g.strokeStyle = '#8a6a3a'; g.lineWidth = 2.2;
      ellipse(g, 0, -59, 12.5, 7.6, -0.08); g.fill(); g.stroke();
      ellipse(g, 3, -63, 9, 5.6, 0.14); g.fill(); g.stroke();
      g.fillStyle = gold; rr(g, -9, -57, 21, 4, 2); g.fill();
      g.fillStyle = '#ff8a5c'; g.strokeStyle = '#8a3a1a'; g.lineWidth = 1.8;
      g.beginPath(); g.moveTo(-3, -65); g.quadraticCurveTo(-13, -76, -7, -84); g.quadraticCurveTo(3, -76, 1, -65); g.closePath(); g.fill(); g.stroke();
      /* 팔 (가로대를 번갈아 잡음) */
      drawLimb(g, -4, -41, -9 + armL * 0.4, -55 - armL * 0.5, 6.4, skin, ol);
      drawLimb(g, 4, -41, 9 + armR * 0.4, -55 - armR * 0.5, 6.4, skin, ol);
      g.fillStyle = skin; g.strokeStyle = ol; g.lineWidth = 2;
      ellipse(g, -9 + armL * 0.4, -56 - armL * 0.5, 4.8, 4, 0); g.fill(); g.stroke();
      ellipse(g, 9 + armR * 0.4, -56 - armR * 0.5, 4.8, 4, 0); g.fill(); g.stroke();
    }

    function drawPrinceClimb(g, p, t) {
      var c = p.climb;
      var k = clamp(c.t / c.dur, 0, 1);
      var side = p.dir; /* L 난간 → dir 1 (오른쪽 벽) */
      g.scale(side, 1);
      var OL = '#3a1c12';
      var C_SKIN = '#f2c48d', C_TUNIC = '#fff1d6', C_SASH = '#e0455a', C_PANTS = '#3b5fc9', C_BOOT = '#7a4a2a';
      var C_CAPE = '#7a4bd6', C_TURBAN = '#fff8ec', C_GOLD = '#ffd66b';
      /* 발판 위로 기어오르는 몸: 몸을 낮게 말고 한쪽 다리를 올림 */
      var lift = Math.sin(k * Math.PI);
      /* 망토 */
      g.fillStyle = C_CAPE; g.strokeStyle = '#3c1f78'; g.lineWidth = 2.4; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(-4, -34); g.quadraticCurveTo(-16, -24, -12, -4); g.quadraticCurveTo(-5, -2, -2, -12); g.closePath(); g.fill(); g.stroke();
      /* 다리: 앞다리는 발판 위로, 뒷다리는 아래로 */
      drawLimb(g, 2, -22, 10 + lift * 4, -14 - lift * 6, 8.5, C_PANTS, OL);
      drawLimb(g, 10 + lift * 4, -14 - lift * 6, 14, -4 - lift * 4, 7.5, C_PANTS, OL);
      ellipse(g, 17, -3 - lift * 4, 7.5, 4.2, 0); g.fillStyle = C_BOOT; g.fill(); g.strokeStyle = OL; g.lineWidth = 2; g.stroke();
      drawLimb(g, -3, -22, -8, -10, 8.5, C_PANTS, OL);
      drawLimb(g, -8, -10, -6, -2, 7.5, C_PANTS, OL);
      ellipse(g, -3, 0, 7.5, 4.2, 0); g.fill(); g.stroke();
      /* 몸통 (앞으로 숙임) */
      g.save();
      g.translate(4, -22); g.rotate(0.5);
      g.fillStyle = C_TUNIC; g.strokeStyle = OL; g.lineWidth = 2.4;
      rr(g, -9, -16, 18, 24, 8); g.fill(); g.stroke();
      g.fillStyle = C_SASH; rr(g, -9.5, -2, 19, 6, 3); g.fill();
      g.restore();
      /* 머리 (숙여서 발판을 올려다봄) */
      g.fillStyle = C_SKIN; g.strokeStyle = OL; g.lineWidth = 2.4;
      circle(g, 15, -34, 10); g.fill(); g.stroke();
      g.fillStyle = '#2a1410'; circle(g, 20, -35, 2); g.fill();
      g.fillStyle = C_TURBAN; g.strokeStyle = '#8a6a3a'; g.lineWidth = 2.2;
      ellipse(g, 13, -41, 12.5, 7.6, -0.1); g.fill(); g.stroke();
      ellipse(g, 17, -45, 9, 5.6, 0.14); g.fill(); g.stroke();
      g.fillStyle = C_GOLD; rr(g, 3, -39, 21, 4, 2); g.fill();
      g.fillStyle = '#ff8a5c'; g.strokeStyle = '#8a3a1a'; g.lineWidth = 1.8;
      g.beginPath(); g.moveTo(10, -47); g.quadraticCurveTo(0, -58, 6, -66); g.quadraticCurveTo(16, -58, 14, -47); g.closePath(); g.fill(); g.stroke();
      /* 팔: 발판을 짚고 밀어 올림 */
      drawLimb(g, 8, -30, 18, -16, 6.6, C_SKIN, OL);
      g.fillStyle = C_SKIN; g.strokeStyle = OL; g.lineWidth = 2;
      ellipse(g, 20, -15, 5.4, 4.2, 0); g.fill(); g.stroke();
    }

    /* ── 파티클 · 텍스트 ──────────────────────────── */
    function drawParticles(g) {
      for (var i = 0; i < G.particles.length; i++) {
        var pt = G.particles[i];
        var a = Math.max(0, pt.life / pt.max);
        g.save();
        g.globalAlpha = a;
        g.fillStyle = pt.col;
        if (pt.star) {
          drawStarShape(g, pt.x, pt.y, pt.size * 1.5 * (0.6 + a * 0.5), pt.size * 0.6, 4); g.fill();
        } else {
          circle(g, pt.x, pt.y, pt.size * (0.5 + a * 0.6)); g.fill();
        }
        g.restore();
      }
    }
    function drawTexts(g) {
      for (var i = 0; i < G.texts.length; i++) {
        var tx = G.texts[i];
        var a = Math.min(1, tx.life / 0.35);
        g.save();
        g.globalAlpha = a;
        g.font = '900 ' + tx.size + 'px ' + FONT;
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineWidth = 5; g.strokeStyle = 'rgba(28,10,20,.9)'; g.lineJoin = 'round';
        g.strokeText(tx.text, tx.x, tx.y);
        g.fillStyle = tx.col; g.fillText(tx.text, tx.x, tx.y);
        g.restore();
      }
    }

    /* ══════════════════════ 메인 루프 ══════════════════════ */
    function frame(ts) {
      if (G.destroyed) return;
      if (!G.lastTs) G.lastTs = ts;
      var dt = Math.min(0.05, Math.max(0, (ts - G.lastTs) / 1000));
      G.lastTs = ts;
      G.ambT += dt;
      if (G.state === 'playing') update(dt);
      else if (G.state === 'clear') updateClear(dt);
      else if (G.state === 'over') { if (G.bannerT > 0) { G.bannerT -= dt; if (G.bannerT <= 0) hideBanner(); } updateFx(dt); }
      /* dp4: 철문 열림 애니메이션 (잠김 0 ↔ 열림 1) */
      G.exitAnim += ((G.exitLocked ? 0 : 1) - G.exitAnim) * Math.min(1, dt * 5.5);
      if (!G.exitLocked && G.exitAnim > 0.997) G.exitAnim = 1;
      render();
      G.rafId = window.requestAnimationFrame(frame);
    }

    /* ══════════════════════ 입력 ══════════════════════ */
    function tapJump() {
      if (G.state !== 'playing') return;
      var p = G.player;
      if (p && p.hanging) { G.keys.up = true; return; }
      if (p && p.onLadder) { G.keys.up = true; return; }
      G.jumpQueued = true;
    }
    function bindHold(btn, onDown, onUp) {
      btn.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        try { btn.setPointerCapture(e.pointerId); } catch (err) {}
        btn.classList.add('down');
        onDown();
      }, { signal: ac.signal });
      var up = function () { btn.classList.remove('down'); if (onUp) onUp(); };
      btn.addEventListener('pointerup', up, { signal: ac.signal });
      btn.addEventListener('pointercancel', up, { signal: ac.signal });
      btn.addEventListener('lostpointercapture', up, { signal: ac.signal });
      btn.addEventListener('contextmenu', function (e) { e.preventDefault(); }, { signal: ac.signal });
    }
    bindHold(leftBtn, function () { G.keys.left = true; }, function () { G.keys.left = false; });
    bindHold(rightBtn, function () { G.keys.right = true; }, function () { G.keys.right = false; });
    bindHold(downBtn, function () { G.keys.down = true; }, function () { G.keys.down = false; });
    bindHold(jumpBtn, function () {
      G.keys.jumpHeld = true;
      var p = G.player;
      if (p && (p.hanging || p.onLadder || (p.onGround && ladderAt(p, 'up')))) { G.keys.up = true; return; }
      tapJump();
    }, function () { G.keys.jumpHeld = false; G.keys.up = false; });
    bindHold(atkBtn, function () { if (G.state === 'playing') G.attackQueued = true; });
    bindHold(blkBtn, function () { G.keys.block = true; }, function () { G.keys.block = false; });

    startBtn.addEventListener('click', function () {
      if (G.state === 'over' && !G.win && G.stageIdx >= 0 && G.failed) { retryStage(); }
      else startGame();
      startBtn.blur();
    }, { signal: ac.signal });
    resumeBtn.addEventListener('click', function () {
      var sv = savedSnapshot();
      if (sv && loadSaveState(sv)) { resumeBtn.blur(); return; }
      updateTitleResumeUi();
      resumeBtn.blur();
    }, { signal: ac.signal });

    function onKeyDown(e) {
      var c = e.code;
      if (G.state === 'ready' || G.state === 'over') {
        if (c === 'Enter' || c === 'Space' || c === 'NumpadEnter') {
          e.preventDefault();
          if (G.state === 'over' && !G.win && G.failed) retryStage(); else startGame();
        }
        return;
      }
      if (G.state !== 'playing') return;
      if (c === 'ArrowLeft' || c === 'KeyA') { G.keys.left = true; e.preventDefault(); }
      else if (c === 'ArrowRight' || c === 'KeyD') { G.keys.right = true; e.preventDefault(); }
      else if (c === 'ArrowDown' || c === 'KeyS') { G.keys.down = true; e.preventDefault(); }
      else if (c === 'Space') {
        e.preventDefault();
        G.keys.jumpHeld = true;
        if (G.player && G.player.hanging) G.keys.up = true;
        else if (!e.repeat) G.jumpQueued = true;
      } else if (c === 'ArrowUp' || c === 'KeyW') {
        e.preventDefault();
        G.keys.jumpHeld = true;
        var p = G.player;
        /* 난간·사다리에서는 ↑ = 오르기, 그 밖에는 점프 */
        if (p && (p.hanging || p.onLadder || (p.onGround && ladderAt(p, 'up')))) G.keys.up = true;
        else if (!e.repeat) G.jumpQueued = true;
      } else if (c === 'KeyZ') {
        e.preventDefault();
        if (!e.repeat) G.attackQueued = true;
      } else if (c === 'KeyX') {
        e.preventDefault();
        G.keys.block = true;
      }
    }
    function onKeyUp(e) {
      var c = e.code;
      if (c === 'ArrowLeft' || c === 'KeyA') G.keys.left = false;
      else if (c === 'ArrowRight' || c === 'KeyD') G.keys.right = false;
      else if (c === 'ArrowDown' || c === 'KeyS') G.keys.down = false;
      else if (c === 'Space' || c === 'ArrowUp' || c === 'KeyW') { G.keys.jumpHeld = false; G.keys.up = false; }
      else if (c === 'KeyX') G.keys.block = false;
    }
    window.addEventListener('keydown', onKeyDown, { signal: ac.signal });
    window.addEventListener('keyup', onKeyUp, { signal: ac.signal });
    window.addEventListener('blur', function () {
      G.keys.left = G.keys.right = G.keys.down = G.keys.jumpHeld = G.keys.block = G.keys.up = false;
    }, { signal: ac.signal });

    /* ── 준비 화면용 배경 스테이지 ───────────────── */
    G.level = {
      name: STAGES[0].name, icon: STAGES[0].icon, theme: STAGES[0].theme, w: STAGES[0].w, time: STAGES[0].time,
      palms: STAGES[0].palms, torches: [], exit: STAGES[0].exit
    };
    G.solids = STAGES[0].grounds.map(function (gseg) { return { x: gseg[0], y: FLOOR_Y, w: gseg[1] - gseg[0], h: 60, type: 'ground' }; });
    G.player = { px: 70, py: FLOOR_Y, vx: 0, vy: 0, dir: 1, onGround: true, ground: null, invuln: 99, hanging: false, climb: null, onLadder: null, block: false, attackT: 0, runT: 0, blinkT: 2, squash: 0, hurtT: 0, jumpBuf: 0, coyote: 0, hangCd: 0, attackCd: 0, attackHit: false, jumping: false, safe: { x: 70, y: FLOOR_Y } };
    G.gates = []; G.switches = []; G.potions = []; G.guards = []; G.spikes = []; G.boss = null; G.bossShots = [];
    G.darts = []; G.rocks = []; G.fireballs = []; G.trapShots = []; G.exitLocked = false; G.exitAnim = 1; G.exitHintT = 0;
    G.elixirs = []; G.gems = []; G.ladders = []; G.springs = []; G.movers = []; G.blades = []; G.chains = {};
    G.timeLeft = STAGES[0].time;
    G.hp = START_HP; G.maxHp = MAX_HP;
    syncHud();
    updateTitleResumeUi();
    G.lastTs = 0;
    G.rafId = window.requestAnimationFrame(frame);

    /* ── 테스트 훅 ────────────────────────────────── */
    window.__DP__ = {
      state: function () {
        var p = G.player;
        return {
          state: G.state, win: G.win, stage: G.stageIdx + 1, score: G.score, hp: G.hp, maxHp: G.maxHp,
          timeLeft: Math.max(0, G.timeLeft), overlay: overlay.classList.contains('show'), overlayTitle: ovTitle.textContent,
          banner: bannerEl.textContent, best: G.best, failed: !!G.failed,
          cam: Math.round(G.camX), levelW: G.level ? G.level.w : 0,
          player: p ? {
            x: Math.round(p.px), y: Math.round(p.py), vx: Math.round(p.vx), vy: Math.round(p.vy), dir: p.dir,
            onGround: !!p.onGround, hanging: !!p.hanging, climbing: !!p.climb, onLadder: !!p.onLadder, block: !!p.block,
            attacking: p.attackT > 0, invuln: p.invuln > 0, safeX: Math.round(p.safe.x), safeY: Math.round(p.safe.y)
          } : null,
          guards: G.guards.map(function (gd) { return { x: Math.round(gd.x), y: Math.round(gd.y), hp: gd.hp, state: gd.state, face: gd.face, dead: gd.dead }; }),
          boss: G.boss ? { type: G.boss.type, name: G.boss.name, title: G.boss.title, x: Math.round(G.boss.x), y: G.boss.y, hp: G.boss.hp, maxHp: G.boss.maxHp, state: G.boss.state, pattern: G.boss.pattern, face: G.boss.face, phase: G.boss.phase, maxPhase: G.boss.maxPhase, dead: G.boss.dead, deadT: +G.boss.deadT.toFixed(2), invuln: G.boss.invuln > 0, minX: G.boss.minX, maxX: G.boss.maxX, clearDone: !!G.boss.clearDone } : null,
          bossShots: G.bossShots.map(function (s) { return { type: s.type, x: Math.round(s.x), y: Math.round(s.y), vx: Math.round(s.vx || 0), life: +s.life.toFixed(2) }; }),
          gates: G.gates.map(function (gt) { return { id: gt.id, x: gt.x, y: gt.y, inverted: !!gt.inverted, open: gateIsOpen(gt), timer: +gt.timer.toFixed(2), closedT: +gt.closedT.toFixed(2), anim: +gt.anim.toFixed(2) }; }),
          switches: G.switches.map(function (sw) { return { x: sw.x, y: sw.y, mode: sw.mode, hold: sw.hold }; }),
          potions: G.potions.map(function (po) { return { x: po.x, y: po.y, taken: po.taken }; }),
          elixirs: G.elixirs.map(function (el) { return { x: el.x, y: el.y, taken: el.taken }; }),
          gems: G.gems.map(function (gm) { return { x: gm.x, y: gm.y, taken: gm.taken }; }),
          ladders: G.ladders.map(function (ld) { return { x: ld.x, top: ld.top, bottom: ld.bottom }; }),
          springs: G.springs.map(function (sp) { return { x: sp.x, y: sp.y, power: sp.power }; }),
          movers: G.movers.map(function (mv) { return { x: Math.round(mv.x), y: Math.round(mv.y), w: mv.w, axis: mv.axis, baseX: mv.baseX, baseY: mv.baseY, dist: mv.dist }; }),
          blades: G.blades.map(function (bd) { var phv = G.ambT * bd.spd + bd.phase; var vel = bd.type === 'chopper' ? Math.cos(bd.ang) * Math.cos(phv) : Math.cos(phv); return { type: bd.type, x: Math.round(bd.bx), y: Math.round(bd.by), ang: +bd.ang.toFixed(2), vel: +vel.toFixed(3), range: bd.range, cx: bd.x, cy: bd.y, len: bd.len, amp: bd.amp, spd: bd.spd, half: bd.type === 'chopper' ? Math.sin(bd.amp) * bd.len : bd.range }; }),
          spikes: G.spikes.map(function (sp) { var rem = 0; if (sp.type === 'pulse') { var ph = ((G.ambT + sp.phase) % 2.8); rem = ph < 1.0 ? 1.0 - ph : 2.8 - ph; } return { x: sp.x, y: sp.y, w: sp.w, type: sp.type, up: sp.up, rem: +rem.toFixed(2) }; }),
          crumbles: G.solids.filter(function (s) { return s.type === 'crumble'; }).map(function (s) { return { x: s.x, y: s.y, w: s.w, active: s.active, shake: +s.shake.toFixed(2), respawnT: +s.respawnT.toFixed(2), chain: s.chain || null, order: s.order, chainDelay: +s.chainDelay.toFixed(2) }; }),
          chains: Object.keys(G.chains).map(function (k) { return { id: k, triggered: G.chains[k].triggered }; }),
          darts: G.darts.map(function (d) { return { x: d.x, y: d.y, dir: d.dir, interval: d.interval, timer: +d.timer.toFixed(2), tele: !!d.tele }; }),
          rocks: G.rocks.map(function (r) { return { x: r.x, y: r.y, floorY: r.floorY, state: r.state, ry: +r.ry.toFixed(1) }; }),
          fireballs: G.fireballs.map(function (f) { return { x: f.x, y: f.y, dir: f.dir, interval: f.interval, timer: +f.timer.toFixed(2), tele: !!f.tele }; }),
          trapShots: G.trapShots.map(function (s) { return { type: s.type, x: Math.round(s.x), y: Math.round(s.y), vx: Math.round(s.vx || 0), life: +s.life.toFixed(2) }; }),
          exit: G.level && G.level.exit ? { x: G.level.exit.x, y: G.level.exit.y, w: G.level.exit.w, h: G.level.exit.h, floor: Math.round((FLOOR_Y - G.level.exit.y) / 128) + 1, locked: !!G.exitLocked, anim: +G.exitAnim.toFixed(2) } : null
        };
      },
      start: startGame,
      retry: retryStage,
      setPlayer: function (x, y) {
        var p = G.player;
        p.hanging = false; p.hang = null; p.climb = null; p.attackT = 0; p.onLadder = null;
        p.px = x; p.py = y; p.vx = 0; p.vy = 0; p.onGround = false; p.ground = null;
      },
      setTime: function (t) { G.timeLeft = Math.max(0, Number(t) || 0); },
      setHp: function (n) { G.hp = clamp(Math.round(Number(n) || 1), 1, G.maxHp); syncHud(); },
      saveState: function () { return getSaveState(); },
      loadSave: function (sv) { return loadSaveState(sv); },
      setBossHp: function (n) { if (G.boss) { G.boss.hp = clamp(Math.round(Number(n) || 0), 1, G.boss.maxHp); if (G.boss.maxPhase > 1) G.boss.phase = G.boss.hp > (G.boss.maxHp * 2 / 3) ? 1 : (G.boss.hp > (G.boss.maxHp / 3) ? 2 : 3); } },
      /* 테스트용: 보스를 깨운 뒤 마지막 일격을 넣어 격파 연출·철문 열림을 확인한다 */
      killBoss: function () { if (!G.boss) return false; G.boss.state = 'idle'; G.boss.invuln = 0; G.boss.hitCd = 0; G.boss.hp = 1; hitBoss(); return true; },
      wakeBoss: function () { if (G.boss && G.boss.state === 'sleep') { var p = G.player; p.px = clamp(G.boss.x - 320, 20, G.level.w - 40); p.py = G.boss.y; p.onGround = true; } },
      setStage: function (i) { if (G.state === 'playing' || G.state === 'clear' || G.state === 'over') { G.failed = false; G.state = 'playing'; overlayHide(); loadStage(clamp(i | 0, 0, STAGES.length - 1)); } },
      camera: function (x) { G.camX = clamp(x, 0, Math.max(0, G.level.w - W)); },
      stageInfo: function () {
        return STAGES.map(function (s) { return { name: s.name, w: s.w, time: s.time, theme: s.theme, boss: s.boss || null, guards: s.guards.length, plats: (s.plats || []).length, switches: s.switches.length, gates: s.gates.length, potions: s.potions.length, ladders: (s.ladders || []).length, springs: (s.springs || []).length, movers: (s.movers || []).length, blades: (s.blades || []).length, gems: (s.gems || []).length, elixirs: (s.elixirs || []).length, darts: (s.darts || []).length, rocks: (s.rocks || []).length, fireballs: (s.fireballs || []).length, floors: s.floors, grounds: s.grounds, platsDef: s.plats, laddersDef: s.ladders, springsDef: s.springs, moversDef: s.movers, bladesDef: s.blades, spikesDef: s.spikes, gatesDef: s.gates, switchesDef: s.switches, dartsDef: s.darts || [], rocksDef: s.rocks || [], fireballsDef: s.fireballs || [], exit: s.exit, start: s.start }; });
      }
    };

    return {
      destroy: function () {
        G.destroyed = true;
        if (G.rafId) window.cancelAnimationFrame(G.rafId);
        try { ac.abort(); } catch (e) {}
        if (window.__DP__) { try { delete window.__DP__; } catch (e2) { window.__DP__ = undefined; } }
      },
      save: {
        key: SAVE_KEY,
        hasProgress: function () { return G.state === 'playing' || G.state === 'clear'; },
        getState: getSaveState,
        summary: saveSummary,
        load: function (sv) { return loadSaveState(sv); },
        clear: clearSave,
        saved: savedSnapshot,
        wantsEntryPrompt: function () { return false; }
      }
    };
  }
})();
