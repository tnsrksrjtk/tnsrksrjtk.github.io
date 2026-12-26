/* 동구 아케이드 — 게임 1: 현대 타워 디펜스 (2026-12-20 4차 개편: 30×15 와이드 전장 · 교차로 3곳 미로 경로 · 외계 생체 괴물 군단 · 유도탄 추적 버그 수정 · 하단 슬림 타워 독)
   2026-12-22: 밝은 주간(낮) 팔레트 전면 개편 · 1×→2×→3× 배속 · PC 전장 확대(주입 CSS)
   2026-12-23 td2: 전용 2D 아트(지형·타워·적·기지 디테일) · 타격감(Juice: 총구 섬광·폭발·파티클·방향성 화면 흔들림·배너) · Web Audio 타워별 효과음 (밸런스·경로·배속·저장 로직 불변)
   2026-12-23 td4: 타워 선택 바 대비 개선(고대비 흰색 #fff·#eef4ff·#cbd8ec) · 유도 미사일 대폭 너프(공격력·스플래시·사거리·연사·가격) · 다른 타워 Lv.4·Lv.5 공격력 1.5배 · 웨이브 22부터 적 HP 증가율 완화
   2026-12-24 td5: 구매 가능 타워 버튼 연노란색(#fff8d9→#fbe9a3·앰버 테두리) · 골드 부족 버튼 차분한 슬레이트 회색(#e6eaf2→#d2d9e6) · 선택 버튼 초록 링 강조
   2026-12-25 td6: 타격 사거리 순서 확정 — 보병<미사일병<탱크<레이저<자주포<MLRS<유도미사일 (Lv.1~5 전 레벨). 미사일병부터 단계적으로 소폭 확대, 자주포 유지, MLRS·유도미사일은 자주포 위로 올림 (데미지·스플래시·td4/td5 밸런스 유지) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };

  /* ── 2026-12-23 td2: 타워 디펜스 전용 Web Audio 효과음 (DGSound 음소거·볼륨 연동) ── */
  var TDSFX = (function () {
    var AC = window.AudioContext || window.webkitAudioContext;
    var ctx = null, master = null;
    var lastAt = {};
    var count = 0;
    function getCfg() {
      try {
        if (SND && SND.getSettings) {
          var s = SND.getSettings();
          var muted = (SND.isMuted ? SND.isMuted() : !!s.mute);
          return { mute: !!muted, vol: Number(s.vol) };
        }
        if (SND && SND.isMuted) return { mute: !!SND.isMuted(), vol: 0.7 };
      } catch (e) {}
      return { mute: false, vol: 0.7 };
    }
    function ensure() {
      if (!AC) return null;
      if (!ctx) {
        try {
          ctx = new AC();
          master = ctx.createGain();
          master.gain.value = 0.6;
          master.connect(ctx.destination);
        } catch (e) { ctx = null; master = null; }
      }
      if (ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
      return ctx;
    }
    function gate(name, gap) {
      var cfg = getCfg();
      if (cfg.mute || cfg.vol <= 0) return 0;
      var now = (window.performance && performance.now) ? performance.now() : Date.now();
      var g = gap == null ? 32 : gap;
      if (lastAt[name] && now - lastAt[name] < g) return 0;
      lastAt[name] = now;
      if (!ensure() || !master) return 0;
      count++;
      try { master.gain.setTargetAtTime(Math.pow(cfg.vol, 1.5) * 0.85, ctx.currentTime, 0.012); }
      catch (e) { try { master.gain.value = Math.pow(cfg.vol, 1.5) * 0.85; } catch (e2) {} }
      return 1;
    }
    function tone(o) {
      try {
        var t0 = ctx.currentTime + (o.t || 0);
        var dur = o.d || 0.08, att = o.a || 0.004;
        var osc = ctx.createOscillator(), g = ctx.createGain();
        osc.type = o.type || 'square';
        osc.frequency.setValueAtTime(o.f, t0);
        if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t0 + dur);
        var peak = Math.max(0.0003, o.v == null ? 0.12 : o.v);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(peak, t0 + att);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + att + dur);
        osc.connect(g); g.connect(master);
        osc.start(t0); osc.stop(t0 + att + dur + 0.03);
      } catch (e) {}
    }
    function noise(o) {
      try {
        var dur = o.d || 0.1, att = o.a || 0.003;
        var t0 = ctx.currentTime + (o.t || 0);
        var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
        var buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
        var src = ctx.createBufferSource(); src.buffer = buf;
        var f = ctx.createBiquadFilter();
        f.type = o.type || 'lowpass';
        f.frequency.setValueAtTime(o.freq || 1200, t0);
        if (o.freq2) { try { f.frequency.exponentialRampToValueAtTime(Math.max(40, o.freq2), t0 + dur); } catch (e) {} }
        if (o.q) f.Q.value = o.q;
        var g = ctx.createGain();
        var peak = Math.max(0.0003, o.v == null ? 0.14 : o.v);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(peak, t0 + att);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + att + dur);
        src.connect(f); f.connect(g); g.connect(master);
        src.start(t0); src.stop(t0 + att + dur + 0.02);
      } catch (e) {}
    }
    function notes(list, type, vol) {
      for (var i = 0; i < list.length; i++) {
        var n = list[i];
        tone({ f: n[0], f2: n[4] || null, t: n[1], d: n[2], type: n[3] || type || 'square', v: n[5] == null ? (vol == null ? 0.12 : vol) : n[5] });
      }
    }
    var S = {
      /* 기관총 계열 — 짧고 날카로운 딱딱 */
      rifle: function () {
        noise({ d: 0.035, freq: 2400, type: 'highpass', v: 0.13 });
        tone({ f: 480, f2: 170, d: 0.028, type: 'square', v: 0.055 });
      },
      /* 탱크 주포 — 묵직한 중타격 */
      tankGun: function () {
        noise({ d: 0.16, freq: 780, freq2: 150, type: 'lowpass', v: 0.26 });
        tone({ f: 150, f2: 46, d: 0.16, type: 'sine', v: 0.22 });
        tone({ f: 300, f2: 90, d: 0.05, type: 'square', v: 0.05 });
      },
      /* 자주포 — 대형 발사 충격 */
      artillery: function () {
        noise({ d: 0.3, freq: 520, freq2: 80, type: 'lowpass', v: 0.36 });
        tone({ f: 86, f2: 30, d: 0.28, type: 'sine', v: 0.3 });
      },
      /* 미사일 · 로켓 발사 */
      rocket: function () {
        noise({ d: 0.26, freq: 650, freq2: 2300, type: 'bandpass', q: 1.1, v: 0.2 });
        tone({ f: 220, f2: 640, d: 0.22, type: 'sawtooth', v: 0.08 });
      },
      /* 레이저 — 고주파 압축 펄스 */
      laser: function () {
        tone({ f: 1700 + Math.random() * 400, f2: 640, d: 0.07, type: 'sawtooth', v: 0.065 });
        tone({ f: 3400, f2: 1200, d: 0.045, type: 'sine', v: 0.03 });
      },
      /* 명중 — 짧은 철제 틱 */
      hit: function () {
        noise({ d: 0.04, freq: 1500, q: 1.4, type: 'bandpass', v: 0.1 });
        tone({ f: 250, f2: 120, d: 0.04, type: 'triangle', v: 0.06 });
      },
      /* 폭발 붐 — 저역 서브 + 노이즈 */
      boom: function () {
        noise({ d: 0.26, freq: 620, freq2: 100, type: 'lowpass', v: 0.3 });
        tone({ f: 82, f2: 28, d: 0.26, type: 'sine', v: 0.26 });
      },
      /* 적 처치 골드 차임 */
      gold: function () {
        tone({ f: 1318, d: 0.045, type: 'sine', v: 0.085 });
        tone({ f: 1760, d: 0.09, type: 'sine', v: 0.085, t: 0.04 });
      },
      goldBig: function () {
        notes([[1047, 0, 0.07, 'triangle', 0.12], [1319, 0.06, 0.07, 'triangle', 0.13], [1568, 0.12, 0.07, 'triangle', 0.14], [2093, 0.18, 0.16, 'triangle', 0.14]], 'triangle');
      },
      /* 타워 설치 — 철골 쿵 + 드릴 */
      place: function () {
        noise({ d: 0.07, freq: 520, type: 'lowpass', v: 0.2 });
        tone({ f: 260, f2: 420, d: 0.07, type: 'triangle', v: 0.15 });
        noise({ d: 0.05, freq: 1900, q: 2, type: 'bandpass', t: 0.06, v: 0.12 });
        tone({ f: 1320, d: 0.08, type: 'sine', t: 0.1, v: 0.07 });
      },
      /* 판매 — 동전 챙기기 */
      sell: function () {
        noise({ d: 0.05, freq: 600, type: 'lowpass', v: 0.16 });
        notes([[1568, 0.03, 0.05, 'triangle', 0.1], [1175, 0.09, 0.07, 'triangle', 0.1], [880, 0.15, 0.1, 'triangle', 0.1]], 'triangle');
      },
      /* 업그레이드 — 상승 아르페지오 + 반짝임 */
      upgrade: function () {
        notes([[659, 0, 0.07, 'square', 0.09], [831, 0.06, 0.07, 'square', 0.1], [988, 0.12, 0.07, 'square', 0.1], [1319, 0.18, 0.18, 'square', 0.12]], 'square');
        noise({ d: 0.24, freq: 3600, type: 'highpass', t: 0.05, v: 0.06 });
      },
      /* 웨이브 시작 — 밀려오는 경적 */
      waveHorn: function () {
        tone({ f: 147, f2: 165, d: 0.34, type: 'sawtooth', v: 0.13 });
        tone({ f: 196, f2: 220, d: 0.34, type: 'sawtooth', t: 0.02, v: 0.11 });
        tone({ f: 294, d: 0.5, type: 'triangle', t: 0.28, v: 0.12 });
      },
      /* 보스 경고 — 낮게 우르릉거리는 경보 */
      bossHorn: function () {
        tone({ f: 110, f2: 72, d: 0.55, type: 'sawtooth', v: 0.2 });
        tone({ f: 73, f2: 52, d: 0.6, type: 'square', v: 0.12 });
        tone({ f: 440, f2: 300, d: 0.2, type: 'square', t: 0.1, v: 0.08 });
        tone({ f: 440, f2: 300, d: 0.2, type: 'square', t: 0.4, v: 0.08 });
      },
      /* 웨이브 클리어 — 짧은 팡파르 */
      clear: function () {
        notes([[523, 0, 0.08, 'square', 0.1], [659, 0.08, 0.08, 'square', 0.1], [784, 0.16, 0.08, 'square', 0.11], [1047, 0.24, 0.24, 'square', 0.12]], 'square');
      },
      /* 보스 격파 — 묵직한 팡파르 */
      bossDown: function () {
        notes([[392, 0, 0.1, 'square', 0.12], [523, 0.1, 0.1, 'square', 0.12], [659, 0.2, 0.1, 'square', 0.13], [784, 0.3, 0.12, 'square', 0.13], [1047, 0.42, 0.4, 'square', 0.14]], 'square');
        noise({ d: 0.5, freq: 700, freq2: 120, type: 'lowpass', v: 0.22 });
      },
      /* 설치 불가 등 짧은 거부음 */
      deny: function () {
        tone({ f: 190, f2: 140, d: 0.09, type: 'square', v: 0.1 });
      }
    };
    function play(name, gap) {
      if (!gate(name, gap)) return;
      var fn = S[name];
      if (!fn) return;
      try { fn(); } catch (e) {}
    }
    return {
      play: play,
      count: function () { return count; },
      reset: function () { count = 0; lastAt = {}; }
    };
  })();


  var W = 1200, H = 600, CELL = 40, COLS = 30, ROWS = 15;
  var TAU = Math.PI * 2;
  var BEST_KEY = 'best_td';
  var SAVE_KEY = 'save_towerdefense';
  var BASE_C0 = 26; // 군사기지 시작 열 (26~29) — 오른쪽 아래 4×3칸
  var BASE_R0 = 12; // 군사기지 시작 행 (12~14)
  var BASE_LIVES = 20; // 기지 HP 최대치
  var HQ_DOOR = { x: 1108, y: 540 }; // 지휘소 정문 앞 = 적이 기지를 공격하는 지점

  /* ── 2026-12-20 4차 개편: 위아래·좌우로 꺾이고 교차로 3곳을 지나는 미로형 요새 경로 (30 × 15 격자 = 1200×600) ──
     "타워디펜스도 아래로 갔다가 위로도 갔다가 교차로도 있고 하는 형태로 복잡하게 꼬아줘" —
     도로 차선은 홀수 행(1·3·5·7·9·11·13행)에만 놓고, 설치 차선은 짝수 행(0·2·4·6·8·10·12·14행)에만 남겨
     "길 한 줄에 타워 1칸씩" 규칙을 유지한다. 홀수 행 중 도로가 아닌 칸은 암석·수풀·철조망 지형(건설 불가).
     경로: 1행(0→10) → 10열 아래로 5행 → 5행(10→20) → 20열 아래로 9행 → 9행(20→0) → 0열 위로 3행 → 3행(0→14)
     → 14열 위로 1행 → 1행(14→29) → 29열 아래로 7행 → 7행(29→2) → 2열 아래로 11행 → 11행(2→25) → 25열 아래로 13행 → 지휘소 정문.
     십자 교차로 3곳: (10,3) · (20,7) · (2,9). 내려갔다 올라갔다를 두 번 반복한다. */
  var PATH_RUNS = [['E',10],['S',4],['E',10],['S',4],['W',20],['N',6],['E',14],['N',2],['E',15],['S',6],['W',27],['S',4],['E',23],['S',2]];
  var PATH_CELLS = (function () {
    var cells = [[0, 1]], c = 0, r = 1, i, k;
    for (i = 0; i < PATH_RUNS.length; i++) {
      var dir = PATH_RUNS[i][0], n = PATH_RUNS[i][1];
      var dc = dir === 'E' ? 1 : dir === 'W' ? -1 : 0;
      var dr = dir === 'S' ? 1 : dir === 'N' ? -1 : 0;
      for (k = 0; k < n; k++) { c += dc; r += dr; cells.push([c, r]); }
    }
    return cells;
  })();

  var PATH_SET = (function () {
    var s = {};
    for (var i = 0; i < PATH_CELLS.length; i++) s[PATH_CELLS[i][1] * COLS + PATH_CELLS[i][0]] = true;
    return s;
  })();

  // 교차로(같은 칸을 두 번 지나는 십자 교차 지점) 미리 계산
  var CROSSING_CELLS = (function () {
    var seen = {}, out = [];
    for (var i = 0; i < PATH_CELLS.length; i++) {
      var key = PATH_CELLS[i][1] * COLS + PATH_CELLS[i][0];
      if (seen[key] === undefined) seen[key] = i;
      else out.push({ c: PATH_CELLS[i][0], r: PATH_CELLS[i][1], x: PATH_CELLS[i][0] * CELL + CELL / 2, y: PATH_CELLS[i][1] * CELL + CELL / 2 });
    }
    return out;
  })();
  var CROSSING_SET = (function () {
    var s = {};
    for (var i = 0; i < CROSSING_CELLS.length; i++) s[CROSSING_CELLS[i].r * COLS + CROSSING_CELLS[i].c] = true;
    return s;
  })();

  function isBaseCell(c, r) { return c >= BASE_C0 && r >= BASE_R0; }
  // 설치 가능 칸 = 짝수 행(1줄 설치 차선) 중 도로·기지가 아닌 칸. 홀수 행의 비(非)도로 칸은 험지(건설 불가).
  function isBuildCell(c, r) {
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return false;
    if ((r & 1) !== 0) return false;
    if (PATH_SET[r * COLS + c]) return false;
    if (isBaseCell(c, r)) return false;
    return true;
  }

  var PATH = (function () {
    var pts = [{ x: -30, y: 1 * CELL + CELL / 2 }];
    for (var i = 0; i < PATH_CELLS.length; i++) {
      pts.push({ x: PATH_CELLS[i][0] * CELL + CELL / 2, y: PATH_CELLS[i][1] * CELL + CELL / 2 });
    }
    pts.push({ x: HQ_DOOR.x, y: HQ_DOOR.y });   // 정문을 지나 지휘소 정문 앞까지 들어옴
    var segs = [], total = 0;
    for (var k = 0; k < pts.length - 1; k++) {
      var a = pts[k], b = pts[k + 1];
      var len = Math.hypot(b.x - a.x, b.y - a.y);
      segs.push({ a: a, b: b, len: len, start: total });
      total += len;
    }
    return { pts: pts, segs: segs, total: total };
  })();

  function pointAt(d) {
    var segs = PATH.segs;
    if (d <= 0) {
      var s0 = segs[0];
      return { x: s0.a.x, y: s0.a.y, angle: Math.atan2(s0.b.y - s0.a.y, s0.b.x - s0.a.x) };
    }
    for (var i = 0; i < segs.length; i++) {
      var s = segs[i];
      if (d <= s.start + s.len) {
        var t = (d - s.start) / s.len;
        return {
          x: s.a.x + (s.b.x - s.a.x) * t,
          y: s.a.y + (s.b.y - s.a.y) * t,
          angle: Math.atan2(s.b.y - s.a.y, s.b.x - s.a.x)
        };
      }
    }
    var last = segs[segs.length - 1];
    return { x: last.b.x, y: last.b.y, angle: Math.atan2(last.b.y - last.a.y, last.b.x - last.a.x) };
  }

  /* ── 현대전 타워 7종 (2026-12-23 td3: 골드 1/5 경제 · 사거리 1/2 · 업그레이드 Lv.1~Lv.5) ──
     2026-12-25 td6 사거리 티어(확정): 보병 44 → 미사일병 50 → 탱크 60 → 레이저 84 → 자주포 108 → MLRS 116 → 유도미사일 126
       (Lv.5: 58 → 74 → 92 → 124 → 170 → 183 → 199 — Lv.1~5 모든 레벨에서 보병<미사일병<탱크<레이저<자주포<MLRS<유도미사일 엄격 성립)
     · 미사일병·탱크·레이저: 기존보다 소폭(+3~6%) 확대 · 자주포: 기존 유지
     · MLRS·유도미사일: 자주포보다 위 순서가 되도록 상향(예전 td3 이전보다는 좁게 유지) — 유도미사일 공격력·스플래시 너프(td4)는 그대로
     ※ 보병 Lv1 사거리는 기존의 1/2(36)이면 바로 옆 도로(타워 중심↔도로 중심 40px)에도 닿지 못해 발사 자체가 불가능(소프트락)하므로
       인접 도로를 커버하는 최소값 44로 보정했다. */
  var TOWER_DEFS = {
    infantry: {
      name: '보병', icon: '🪖', color: '#22c55e', light: '#86efac', dark: '#166534',
      cost: 12, upgradeCosts: [10, 16, 26, 40],
      levels: [
        { damage: 9,  range: 44, cd: 0.24 },
        { damage: 15, range: 47, cd: 0.21 },
        { damage: 24, range: 50, cd: 0.18 },
        { damage: 51, range: 54, cd: 0.16 },
        { damage: 69, range: 58, cd: 0.14 }
      ]
    },
    atgm: {
      name: '미사일병', icon: '🚀', color: '#f97316', light: '#fdba74', dark: '#9a3412',
      cost: 21, upgradeCosts: [17, 28, 44, 68],
      levels: [
        { damage: 66,  range: 50, cd: 1.5,  splash: 30, armorBonus: 1.5 },
        { damage: 104, range: 55, cd: 1.35, splash: 36, armorBonus: 1.5 },
        { damage: 160, range: 61, cd: 1.2,  splash: 44, armorBonus: 1.6 },
        { damage: 322, range: 67, cd: 1.1,  splash: 50, armorBonus: 1.7 },
        { damage: 428, range: 74, cd: 1.0,  splash: 58, armorBonus: 1.85 }
      ]
    },
    tank: {
      name: '탱크', icon: '🛞', color: '#38bdf8', light: '#bae6fd', dark: '#075985',
      cost: 30, upgradeCosts: [25, 40, 64, 96],
      levels: [
        { damage: 84,  range: 60, cd: 1.35, splash: 40 },
        { damage: 130, range: 67, cd: 1.2,  splash: 48 },
        { damage: 200, range: 75, cd: 1.05, splash: 58 },
        { damage: 405, range: 83, cd: 0.95, splash: 66 },
        { damage: 532, range: 92, cd: 0.85, splash: 76 }
      ]
    },
    artillery: {
      name: '자주포', icon: '💣', color: '#a78bfa', light: '#ddd6fe', dark: '#4c1d95',
      cost: 66, upgradeCosts: [54, 90, 140, 215],
      levels: [
        { damage: 130, range: 108, cd: 2.4,  splash: 70 },
        { damage: 200, range: 123, cd: 2.2,  splash: 82 },
        { damage: 305, range: 138, cd: 2.0,  splash: 96 },
        { damage: 615, range: 154, cd: 1.85, splash: 108 },
        { damage: 810, range: 170, cd: 1.7,  splash: 122 }
      ]
    },
    mlrs: {
      name: 'MLRS', icon: '🚚', color: '#f472b6', light: '#fbcfe8', dark: '#831843',
      cost: 50, upgradeCosts: [42, 70, 110, 170],
      levels: [
        { damage: 32, range: 116, cd: 3.3, splash: 40, rockets: 6 },
        { damage: 39, range: 131, cd: 3.1, splash: 46, rockets: 8 },
        { damage: 48, range: 147, cd: 2.9, splash: 52, rockets: 10 },
        { damage: 87, range: 164, cd: 2.7, splash: 58, rockets: 12 },
        { damage: 105, range: 183, cd: 2.5, splash: 65, rockets: 14 }
      ]
    },
    laser: {
      name: '레이저', icon: '⚡', color: '#22d3ee', light: '#a5f3fc', dark: '#0e7490',
      cost: 56, upgradeCosts: [46, 78, 122, 190],
      levels: [
        { dps: 46,  range: 84,  cd: 0 },
        { dps: 70,  range: 93,  cd: 0 },
        { dps: 102, range: 103, cd: 0 },
        { dps: 207, range: 113, cd: 0 },
        { dps: 270, range: 124, cd: 0 }
      ]
    },
    sam: {
      name: '유도 미사일', icon: '🛰️', color: '#facc15', light: '#fef08a', dark: '#854d0e',
      /* td4 너프(유지): 공격력 −34% · 스플래시 −43%(50px — 옆 도로 80px 간격까지 닿지 않음) · 연사 +11% · 가격 +24%
         td6: 사거리만 순서(자주포<MLRS<유도미사일)에 맞춰 126~199로 조정 */
      cost: 72, upgradeCosts: [58, 96, 152, 280],
      levels: [
        { damage: 95,  range: 126, cd: 2.25, splash: 32, missiles: 2 },
        { damage: 140, range: 142, cd: 2.05, splash: 36, missiles: 3 },
        { damage: 200, range: 159, cd: 1.85, splash: 40, missiles: 4 },
        { damage: 270, range: 178, cd: 1.7,  splash: 44, missiles: 5 },
        { damage: 350, range: 199, cd: 1.55, splash: 50, missiles: 6 }
      ]
    }
  };
  var TOWER_ORDER = ['infantry', 'atgm', 'tank', 'artillery', 'mlrs', 'laser', 'sam'];

  /* ── 외계 생체 괴물 군단 (2026-12-20 4차 개편: 외계 곤충·파충형 생체 괴물 오마주 디자인) ──
     갈퀴충(빠른 벌레) → 낫날충(칼날 사마귀) → 독침 비룡(날개 박쥐) → 가시 갑충(산성 갑각) → 철갑 괴충(중장갑) → 거대 포식충(보스) */
  var ENEMY_TYPES = {
    slime:  { name: '갈퀴충',      hp: 46,   speed: 92,  gold: 1,  r: 11, leak: 1, color: '#a78bfa', dark: '#3b0764', armored: false, air: false, kind: 'claw' },
    mutant: { name: '낫날충',      hp: 82,   speed: 126, gold: 2,  r: 10, leak: 1, color: '#a3e635', dark: '#365314', armored: false, air: false, kind: 'scythe' },
    bat:    { name: '독침 비룡',    hp: 78,   speed: 138, gold: 2,  r: 10, leak: 1, color: '#a5b4fc', dark: '#312e81', armored: false, air: true,  kind: 'wing' },
    brute:  { name: '가시 갑충',    hp: 250,  speed: 76,  gold: 4,  r: 16, leak: 2, color: '#fb923c', dark: '#7c2d12', armored: true,  air: false, kind: 'spike' },
    golem:  { name: '철갑 괴충',    hp: 420,  speed: 56,  gold: 6,  r: 18, leak: 3, color: '#8b7cf6', dark: '#2e1065', armored: true,  air: false, kind: 'carapace' },
    boss:   { name: '거대 포식충',  hp: 1250, speed: 44,  gold: 19, r: 27, leak: 5, color: '#84cc16', dark: '#1a2e05', armored: true,  air: false, kind: 'behemoth' }
  };

  function buildWave(n) {
    var ev = [];
    var push = function (t, type) { ev.push({ t: t, type: type }); };
    var i;
    if (n % 5 === 0) {
      push(0.5, 'boss');
      if (n >= 15) push(2.0, 'boss');
      var slimes = 4 + Math.floor(n * 0.9);
      for (i = 0; i < slimes; i++) push(2.4 + i * 0.52, 'slime');
      var bats = 2 + Math.floor(n * 0.5);
      for (i = 0; i < bats; i++) push(3.0 + i * 0.4, 'bat');
      if (n >= 10) {
        var brutes = 1 + Math.floor((n - 10) / 5);
        for (i = 0; i < brutes; i++) push(4.5 + i * 1.5, 'brute');
        var golems = Math.floor(n / 10);
        for (i = 0; i < golems; i++) push(5.5 + i * 1.7, 'golem');
      }
    } else {
      var t = 0;
      var gap = Math.max(0.36, 0.85 - n * 0.02);
      var sc = 5 + Math.floor(n * 1.15);
      for (i = 0; i < sc; i++) { push(t, 'slime'); t += gap; }
      if (n >= 2) {
        var bc = Math.min(14, 2 + Math.floor(n * 0.7));
        for (i = 0; i < bc; i++) push(1.2 + i * 0.4, 'bat');
      }
      if (n >= 4) {
        var mc = 1 + Math.floor((n - 3) * 0.5);
        for (i = 0; i < mc; i++) push(2.2 + i * 1.2, 'mutant');
      }
      if (n >= 6) {
        var brc = Math.min(8, 1 + Math.floor((n - 5) * 0.35));
        for (i = 0; i < brc; i++) push(3.2 + i * 1.4, 'brute');
      }
      if (n >= 8) {
        var gc = 1 + Math.floor((n - 7) * 0.3);
        for (i = 0; i < gc; i++) push(4.2 + i * 1.6, 'golem');
      }
    }
    ev.sort(function (a, b) { return a.t - b.t; });
    return ev;
  }

  /* ── 그리기 도우미 ─────────────────────────────── */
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
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function angleLerp(a, b, k) {
    var d = b - a;
    while (d > Math.PI) d -= TAU;
    while (d < -Math.PI) d += TAU;
    return a + d * Math.min(1, k);
  }
  function wrapAngle(a) {
    while (a > Math.PI) a -= TAU;
    while (a < -Math.PI) a += TAU;
    return a;
  }
  function drawMuzzle(ctx, x, y, size, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color || '#fff3b0';
    ctx.beginPath();
    for (var i = 0; i < 8; i++) {
      var a = i / 8 * TAU;
      var rad = (i % 2 === 0) ? size : size * 0.42;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /* ── 지형·배경 그리기 도우미 (2026-12-20 4차 개편) ── */
  function hash2(c, r) {
    var n = ((c + 1) * 374761393 + (r + 1) * 668265263) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }
  function drawSandbag(ctx, x, y, rw, rh, rot) {
    ctx.save();
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    ctx.fillStyle = '#e6c98b';
    rr(ctx, -rw / 2, -rh / 2, rw, rh, rh * 0.45); ctx.fill();
    ctx.strokeStyle = '#826a3a'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = 'rgba(255,252,232,.55)';
    rr(ctx, -rw / 2 + 1.5, -rh / 2 + 1, rw - 3, rh * 0.32, rh * 0.2); ctx.fill();
    ctx.restore();
  }
  function drawStreetLamp(ctx, x, y) {
    // 기둥 + 따뜻한 가로등 불빛 (정적 레이어)
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(24,60,26,.22)';
    ctx.beginPath(); ctx.ellipse(2, 12, 9, 4, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#44566b'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(0, -8); ctx.quadraticCurveTo(0, -14, 7, -14); ctx.stroke();
    var lg = ctx.createRadialGradient(7, -13, 1, 7, -13, 26);
    lg.addColorStop(0, 'rgba(255,244,190,.42)'); lg.addColorStop(0.35, 'rgba(255,226,140,.16)'); lg.addColorStop(1, 'rgba(255,226,140,0)');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(7, -13, 26, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff3b0';
    rr(ctx, 3.5, -16, 8, 5, 2); ctx.fill();
    ctx.strokeStyle = '#5c4a24'; ctx.lineWidth = 1.1; ctx.stroke();
    ctx.restore();
  }
  /* ── 2026-12-23 td2: 전용 2D 지형 디테일 도우미 (풀포기·꽃·둥근나무·연못·나무울타리) ── */
  function drawGrassTuft(ctx, gx, gy, s, col) {
    ctx.strokeStyle = col || 'rgba(226,250,190,.6)';
    ctx.lineWidth = 1.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 1.5 * s, gy - 5 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(gx + 2.2 * s, gy); ctx.lineTo(gx + 3.8 * s, gy - 4.4 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(gx + 1 * s, gy); ctx.lineTo(gx + 1.2 * s, gy - 6 * s); ctx.stroke();
  }
  function drawFlower(ctx, fx, fy, col, r) {
    ctx.fillStyle = col || '#fff8e1';
    for (var p = 0; p < 5; p++) {
      var a = p / 5 * TAU;
      ctx.beginPath(); ctx.arc(fx + Math.cos(a) * r, fy + Math.sin(a) * r, r * 0.72, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath(); ctx.arc(fx, fy, r * 0.7, 0, TAU); ctx.fill();
  }
  function drawRoundTree(ctx, tx, ty, tr) {
    // 접지 그림자
    ctx.fillStyle = 'rgba(24,60,26,.24)';
    ctx.beginPath(); ctx.ellipse(tx + 2.5, ty + 8, tr * 1.05, tr * 0.44, 0, 0, TAU); ctx.fill();
    // 줄기
    ctx.fillStyle = '#7a5230';
    rr(ctx, tx - 2.4, ty - 2, 4.8, 11, 1.6); ctx.fill();
    ctx.strokeStyle = '#4a3018'; ctx.lineWidth = 1.1; ctx.stroke();
    // 잎 덩어리 3단 (그라데이션 + 림라이트)
    var blobs = [[tx - 5, ty - 8, tr * 0.72], [tx + 5, ty - 7, tr * 0.66], [tx, ty - 14, tr * 0.76]];
    for (var b = 0; b < blobs.length; b++) {
      var bx = blobs[b][0], by = blobs[b][1], br = blobs[b][2];
      var lg = ctx.createRadialGradient(bx - br * 0.35, by - br * 0.45, br * 0.15, bx, by, br);
      lg.addColorStop(0, '#b8ee82'); lg.addColorStop(0.55, '#6fbe4f'); lg.addColorStop(1, '#3f8a33');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#27561e'; ctx.lineWidth = 1.2; ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,220,.55)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(tx - 2, ty - 17, tr * 0.5, Math.PI * 1.1, Math.PI * 1.7); ctx.stroke();
  }
  function drawPine(ctx, tx, ty, s) {
    ctx.fillStyle = 'rgba(24,60,26,.24)';
    ctx.beginPath(); ctx.ellipse(tx + 2.5, ty + 8, 9 * s, 3.6 * s, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#6b4a2a';
    rr(ctx, tx - 1.8 * s, ty - 2, 3.6 * s, 10 * s, 1); ctx.fill();
    ctx.strokeStyle = '#3f2a14'; ctx.lineWidth = 1; ctx.stroke();
    for (var lv = 0; lv < 3; lv++) {
      var lw = 10 * s - lv * 2.4 * s, ly = ty - 2 - lv * 6 * s;
      var pg = ctx.createLinearGradient(tx - lw, ly, tx + lw, ly);
      pg.addColorStop(0, lv === 2 ? '#a6e070' : lv === 1 ? '#7fc45a' : '#5ea648');
      pg.addColorStop(1, lv === 2 ? '#5fa843' : lv === 1 ? '#468736' : '#2f6a28');
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.moveTo(tx, ly - 9.5 * s); ctx.lineTo(tx + lw, ly + 2 * s); ctx.lineTo(tx - lw, ly + 2 * s); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#1f4a16'; ctx.lineWidth = 1.1; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,210,.45)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(tx, ly - 9.5 * s); ctx.lineTo(tx - lw * 0.55, ly + 1 * s); ctx.stroke();
    }
  }
  function drawPond(ctx, cx, cy) {
    // 둑 그림자·흙 테두리
    ctx.fillStyle = 'rgba(30,60,30,.22)';
    ctx.beginPath(); ctx.ellipse(cx + 1.5, cy + 2.5, 16.5, 12, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#d8c690';
    ctx.beginPath(); ctx.ellipse(cx, cy, 16, 11.6, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#8f7c50'; ctx.lineWidth = 1.4; ctx.stroke();
    // 물 (밝은 하늘 반사 그라데이션)
    var wg = ctx.createLinearGradient(cx - 12, cy - 8, cx + 12, cy + 8);
    wg.addColorStop(0, '#c9f0ff'); wg.addColorStop(0.45, '#7fcdf0'); wg.addColorStop(1, '#3f9fd8');
    ctx.fillStyle = wg;
    ctx.beginPath(); ctx.ellipse(cx, cy + 0.4, 13.6, 9.6, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#2f7aa6'; ctx.lineWidth = 1.1; ctx.stroke();
    // 내부 깊이 링
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(cx - 2, cy - 1, 8.4, 5.2, 0, Math.PI * 1.05, Math.PI * 1.85); ctx.stroke();
    // 반짝이는 물결
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx - 6, cy + 2); ctx.quadraticCurveTo(cx - 2, cy + 3.4, cx + 2, cy + 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 2, cy - 3); ctx.quadraticCurveTo(cx + 5, cy - 2, cx + 8, cy - 3); ctx.stroke();
    // 수련잎 2장 + 작은 꽃
    ctx.fillStyle = '#4fae5c';
    ctx.beginPath(); ctx.ellipse(cx + 5, cy + 3.6, 3.4, 2.4, 0.3, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#2c6a34'; ctx.lineWidth = 0.9; ctx.stroke();
    ctx.fillStyle = '#6cc46f';
    ctx.beginPath(); ctx.ellipse(cx - 5.5, cy - 3.4, 2.6, 1.9, -0.2, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffe9f2';
    ctx.beginPath(); ctx.arc(cx - 5.5, cy - 3.6, 1.1, 0, TAU); ctx.fill();
    // 갈대 2대
    ctx.strokeStyle = '#4b8a3a'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(cx - 13, cy + 5); ctx.lineTo(cx - 14.5, cy - 1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 11, cy - 6); ctx.lineTo(cx + 12, cy - 10.5); ctx.stroke();
    ctx.fillStyle = '#8a6a3a';
    rr(ctx, cx - 15.2, cy - 2.2, 2.4, 3.2, 1); ctx.fill();
    rr(ctx, cx + 11.2, cy - 12, 2.2, 3, 1); ctx.fill();
  }
  function drawFenceWood(ctx, fx, fy, fw, fh, vertical) {
    // 작은 나무 울타리
    ctx.strokeStyle = '#b98a55'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
    if (!vertical) {
      ctx.beginPath(); ctx.moveTo(fx, fy - 2); ctx.lineTo(fx + fw, fy - 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(fx, fy + 2.4); ctx.lineTo(fx + fw, fy + 2.4); ctx.stroke();
      for (var i = 0; i <= 4; i++) {
        var px = fx + fw * i / 4;
        ctx.fillStyle = '#d9ad72';
        rr(ctx, px - 1.5, fy - 5.5, 3, 10.5, 1.2); ctx.fill();
        ctx.strokeStyle = '#7a5a30'; ctx.lineWidth = 0.9; ctx.stroke();
      }
    } else {
      ctx.beginPath(); ctx.moveTo(fx - 2, fy); ctx.lineTo(fx - 2, fy + fh); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(fx + 2.4, fy); ctx.lineTo(fx + 2.4, fy + fh); ctx.stroke();
      for (var j = 0; j <= 4; j++) {
        var py = fy + fh * j / 4;
        ctx.fillStyle = '#d9ad72';
        rr(ctx, fx - 5.5, py - 1.5, 10.5, 3, 1.2); ctx.fill();
        ctx.strokeStyle = '#7a5a30'; ctx.lineWidth = 0.9; ctx.stroke();
      }
    }
  }
  function drawTerrainCell(ctx, c, r) {
    var x = c * CELL, y = r * CELL, cx = x + CELL / 2, cy = y + CELL / 2;
    var h = hash2(c, r);
    // 기본 흙·풀 바닥 (둥근 유기적 패치 + 부드러운 색 변화)
    var shade = 0.90 + hash2(c + 31, r + 17) * 0.18;
    ctx.fillStyle = 'rgb(' + Math.round(122 * shade) + ',' + Math.round(176 * shade) + ',' + Math.round(92 * shade) + ')';
    rr(ctx, x + 1, y + 1, CELL - 2, CELL - 2, 10); ctx.fill();
    // 풀숲 결 (밝은 잔디 결 + 어두운 미세 그림자)
    for (var g = 0; g < 4; g++) {
      var gx = x + 8 + hash2(c * 3 + g, r * 7 + g) * 24;
      var gy = y + 12 + hash2(c * 5 + g, r * 3 + g) * 20;
      drawGrassTuft(ctx, gx, gy, 0.85 + (g % 2) * 0.2, g % 2 ? 'rgba(226,250,190,.55)' : 'rgba(60,104,44,.34)');
    }
    if (h < 0.14) {
      // 자갈·바위 지대 (림라이트 + 접지 그림자)
      for (var k = 0; k < 2; k++) {
        var rx = x + 12 + hash2(c + k * 7, r + 3) * 18;
        var ry = y + 14 + hash2(c + 5, r + k * 9) * 16;
        var rr2 = 7 + hash2(c + k, r + k) * 4;
        ctx.fillStyle = 'rgba(24,60,26,.24)';
        ctx.beginPath(); ctx.ellipse(rx + 1.8, ry + rr2 * 0.55, rr2, rr2 * 0.5, 0, 0, TAU); ctx.fill();
        var rg = ctx.createLinearGradient(rx, ry - rr2, rx, ry + rr2);
        rg.addColorStop(0, '#f1f6fa'); rg.addColorStop(0.5, '#b3c0cd'); rg.addColorStop(1, '#7d8c9c');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.moveTo(rx - rr2, ry + rr2 * 0.35);
        ctx.lineTo(rx - rr2 * 0.55, ry - rr2 * 0.75);
        ctx.lineTo(rx + rr2 * 0.4, ry - rr2 * 0.9);
        ctx.lineTo(rx + rr2, ry - rr2 * 0.05);
        ctx.lineTo(rx + rr2 * 0.7, ry + rr2 * 0.6);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#526170'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(rx - rr2 * 0.5, ry - rr2 * 0.66); ctx.lineTo(rx + rr2 * 0.36, ry - rr2 * 0.8); ctx.stroke();
        ctx.fillStyle = 'rgba(120,170,90,.5)';
        ctx.beginPath(); ctx.arc(rx - rr2 * 0.3, ry + rr2 * 0.3, rr2 * 0.28, 0, TAU); ctx.fill();
      }
    } else if (h < 0.27) {
      // 침엽수 2그루 (그라데이션 + 림라이트)
      for (var t = 0; t < 2; t++) {
        var tx = x + 12 + t * 15 + (hash2(c + t, r) - 0.5) * 5;
        var ty = y + 26 - t * 5;
        drawPine(ctx, tx, ty, 0.86 + t * 0.08);
      }
    } else if (h < 0.38) {
      // 둥근 활엽수 + 덤불
      drawRoundTree(ctx, cx - 3 + (h - 0.3) * 40, cy + 1, 10.5);
      ctx.fillStyle = '#4e9a3c';
      ctx.beginPath(); ctx.arc(x + 31, y + 30, 5, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#25521c'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = '#7cc45a';
      ctx.beginPath(); ctx.arc(x + 29.6, y + 28.6, 2.6, 0, TAU); ctx.fill();
    } else if (h < 0.47) {
      // 꽃밭 + 작은 나무 울타리
      drawFenceWood(ctx, x + 5, y + 31, 30, 0, false);
      var fcols = ['#fff8e1', '#ffe0ef', '#fff3b0', '#e0f2fe'];
      for (var fl = 0; fl < 5; fl++) {
        var fxx = x + 8 + hash2(c * 7 + fl, r * 5 + 1) * 24;
        var fyy = y + 9 + hash2(c * 3 + 2, r * 11 + fl) * 16;
        drawFlower(ctx, fxx, fyy, fcols[(fl + c) % 4], 1.9);
      }
      drawGrassTuft(ctx, x + 12, y + 24, 1, 'rgba(70,120,52,.5)');
      drawGrassTuft(ctx, x + 27, y + 22, 1.1, 'rgba(226,250,190,.6)');
    } else if (h < 0.56) {
      // 포탄 구덩이
      ctx.fillStyle = 'rgba(150,124,84,.78)';
      ctx.beginPath(); ctx.ellipse(cx, cy + 1, 13, 8.5, 0.2, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(252,242,208,.9)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(cx, cy + 1, 13, 8.5, 0.2, 0, TAU); ctx.stroke();
      ctx.fillStyle = 'rgba(105,84,52,.6)';
      ctx.beginPath(); ctx.ellipse(cx + 1, cy + 2.5, 8, 4.6, 0.2, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,250,224,.8)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(cx, cy + 1, 11.4, 7.2, 0.2, Math.PI * 1.05, Math.PI * 1.9); ctx.stroke();
      ctx.fillStyle = 'rgba(110,90,58,.65)';
      ctx.beginPath(); ctx.arc(cx - 12, cy - 5, 1.6, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + 11, cy - 6, 1.3, 0, TAU); ctx.fill();
    } else if (h < 0.66) {
      // 작은 연못 (물가 디테일)
      drawPond(ctx, cx, cy + 1);
    } else if (h < 0.79) {
      // 철조망·방어 자재
      ctx.strokeStyle = 'rgba(255,255,255,.92)'; ctx.lineWidth = 1.4;
      for (var w = 0; w < 3; w++) {
        var wy = y + 12 + w * 5;
        ctx.beginPath();
        for (var wx = x + 5; wx <= x + 35; wx += 5) {
          var py = wy + ((Math.floor(wx / 5) % 2) ? 2.2 : -2.2);
          if (wx === x + 5) ctx.moveTo(wx, py); else ctx.lineTo(wx, py);
        }
        ctx.stroke();
      }
      ctx.fillStyle = '#ccd6e1';
      for (var ps = 0; ps < 2; ps++) { rr(ctx, x + 7 + ps * 23, y + 9, 3.4, 24, 1.5); ctx.fill(); ctx.strokeStyle = '#5b6876'; ctx.lineWidth = 1; ctx.stroke(); }
      drawSandbag(ctx, x + 27, y + 28, 13, 7, 0.1);
      drawSandbag(ctx, x + 14, y + 29, 13, 7, -0.1);
    } else if (h < 0.89) {
      // 대전차 철갑 장애물 + 모래주머니
      ctx.fillStyle = 'rgba(24,60,26,.22)';
      ctx.beginPath(); ctx.ellipse(cx + 1, cy + 9, 12, 4, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#d6dfe9'; ctx.lineWidth = 4.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx - 9, cy + 6); ctx.lineTo(cx + 9, cy - 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - 9, cy - 7); ctx.lineTo(cx + 9, cy + 6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, cy - 10); ctx.lineTo(cx, cy + 7); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(cx - 8, cy + 4.6); ctx.lineTo(cx + 7.6, cy - 7.2); ctx.stroke();
      ctx.strokeStyle = '#4d5d6c'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(cx - 9, cy + 6); ctx.lineTo(cx + 9, cy - 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - 9, cy - 7); ctx.lineTo(cx + 9, cy + 6); ctx.stroke();
      drawSandbag(ctx, cx - 12, cy + 12, 12, 6, 0.05);
      drawSandbag(ctx, cx + 4, cy + 13, 12, 6, -0.05);
    } else {
      // 진지 모래주머니 참호·보급 상자
      drawSandbag(ctx, cx - 10, cy + 4, 15, 7.5, 0.08);
      drawSandbag(ctx, cx + 9, cy + 5, 15, 7.5, -0.06);
      drawSandbag(ctx, cx - 1, cy - 5, 15, 7.5, 0.02);
      ctx.fillStyle = '#8aa05e'; rr(ctx, cx + 6, cy - 12, 12, 10, 2); ctx.fill();
      ctx.strokeStyle = '#42522a'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = '#f0da94'; rr(ctx, cx + 6, cy - 8.4, 12, 2.2, 1); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.28)'; rr(ctx, cx + 7, cy - 11.4, 10, 2.4, 1); ctx.fill();
    }
  }
  function drawBunkerPad(ctx, c, r) {
    var x = c * CELL, y = r * CELL;
    var h = hash2(c + 7, r + 11);
    // 그림자
    ctx.fillStyle = 'rgba(24,62,32,.26)';
    rr(ctx, x + 5, y + 6, CELL - 9, CELL - 9, 7); ctx.fill();
    // 옆면(두께)
    ctx.fillStyle = '#a3b5a8';
    rr(ctx, x + 4, y + 4, CELL - 8, CELL - 8, 6); ctx.fill();
    // 밝은 콘크리트 상판 (연회색·민트 톤)
    var g = ctx.createLinearGradient(0, y + 2, 0, y + CELL - 8);
    g.addColorStop(0, h > 0.5 ? '#f0f5ee' : '#e8efe7');
    g.addColorStop(0.5, h > 0.5 ? '#dfe8dd' : '#d7e2d7');
    g.addColorStop(1, '#c4d3c6');
    ctx.fillStyle = g;
    rr(ctx, x + 4, y + 2, CELL - 8, CELL - 9, 6); ctx.fill();
    ctx.strokeStyle = '#42705a'; ctx.lineWidth = 1.7; ctx.stroke();
    // 상단 하이라이트
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1.2;
    rr(ctx, x + 6, y + 4, CELL - 12, CELL - 14, 4); ctx.stroke();
    // 안쪽 포탑 좌대 홈
    ctx.fillStyle = 'rgba(60,98,78,.14)';
    rr(ctx, x + 9, y + 7, CELL - 18, CELL - 20, 5); ctx.fill();
    ctx.strokeStyle = 'rgba(56,96,76,.5)'; ctx.lineWidth = 1.1;
    rr(ctx, x + 9, y + 7, CELL - 18, CELL - 20, 5); ctx.stroke();
    // 코너 볼트 4개
    ctx.fillStyle = '#ffffff';
    var bolts = [[x + 7.6, y + 5.6], [x + CELL - 7.6, y + 5.6], [x + 7.6, y + CELL - 13.4], [x + CELL - 7.6, y + CELL - 13.4]];
    for (var b = 0; b < 4; b++) { ctx.beginPath(); ctx.arc(bolts[b][0], bolts[b][1], 1.35, 0, TAU); ctx.fill(); }
    // 민트 포인트 띠 (아래쪽 띠)
    ctx.save();
    ctx.beginPath(); rr(ctx, x + 9, y + CELL - 12, CELL - 18, 4.6, 2); ctx.clip();
    ctx.fillStyle = '#7ad6ae';
    ctx.fillRect(x + 8, y + CELL - 12, CELL - 16, 5);
    ctx.strokeStyle = '#2f6b56'; ctx.lineWidth = 2.2;
    for (var s = -12; s < 34; s += 6) {
      ctx.beginPath(); ctx.moveTo(x + 8 + s, y + CELL - 7); ctx.lineTo(x + 14 + s, y + CELL - 12); ctx.stroke();
    }
    ctx.restore();
    // 중앙 십자 표식
    ctx.strokeStyle = '#2f6b56'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(x + CELL / 2 - 3, y + CELL / 2 - 5); ctx.lineTo(x + CELL / 2 + 3, y + CELL / 2 - 5);
    ctx.moveTo(x + CELL / 2, y + CELL / 2 - 8); ctx.lineTo(x + CELL / 2, y + CELL / 2 - 2); ctx.stroke();
    // 2026-12-23 td2: 상판 모서리 림라이트 + 콘크리트 마모 긁힘
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x + 8, y + 4.4); ctx.lineTo(x + CELL - 9, y + 4.4); ctx.stroke();
    ctx.strokeStyle = 'rgba(60,92,76,.24)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x + 9 + h * 7, y + 16 + h * 4); ctx.lineTo(x + 13 + h * 7, y + 15 + h * 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 22 + h * 5, y + 12 + h * 8); ctx.lineTo(x + 26 + h * 5, y + 11.4 + h * 8); ctx.stroke();
  }

  /* ── 배경 (정적 레이어) ───────────────────────── */
  function paintBackground(ctx) {
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#8ecb6c'); bg.addColorStop(0.5, '#7cbb5b'); bg.addColorStop(1, '#6ba94d');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // 2026-12-23 td2: 잔디 빛·그늘 큰 유기적 패치
    for (var bl0 = 0; bl0 < 26; bl0++) {
      var bx0 = hash2(bl0 * 11 + 3, bl0 * 5 + 7) * W;
      var by0 = hash2(bl0 * 7 + 1, bl0 * 13 + 9) * H;
      var br0 = 30 + hash2(bl0 * 3, bl0 * 17) * 54;
      ctx.fillStyle = bl0 % 2 ? 'rgba(214,244,168,.12)' : 'rgba(40,92,38,.08)';
      ctx.beginPath(); ctx.ellipse(bx0, by0, br0, br0 * 0.55, hash2(bl0, bl0) * 3, 0, TAU); ctx.fill();
    }
    // 흙·자갈 노이즈
    var n;
    for (n = 0; n < 900; n++) {
      var nx = hash2(n * 3 + 1, n * 7 + 2) * W;
      var ny = hash2(n * 5 + 4, n * 11 + 8) * H;
      ctx.fillStyle = n % 3 === 0 ? 'rgba(238,255,204,.10)' : 'rgba(30,72,26,.07)';
      ctx.beginPath(); ctx.arc(nx, ny, 1 + (n % 3), 0, TAU); ctx.fill();
    }

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    var r, c, i;
    // 1) 지형(건설 불가 험지)과 벙커 패드(설치 칸)
    for (r = 0; r < ROWS; r++) {
      for (c = 0; c < COLS; c++) {
        if (PATH_SET[r * COLS + c] || isBaseCell(c, r)) continue;
        if (isBuildCell(c, r)) drawBunkerPad(ctx, c, r);
        else drawTerrainCell(ctx, c, r);
      }
    }
    // 2) 아스팔트 도로
    function pathStroke(width, color, dy) {
      ctx.beginPath();
      for (var i = 0; i < PATH.pts.length; i++) {
        var p = PATH.pts[i];
        if (i === 0) ctx.moveTo(p.x, p.y + dy); else ctx.lineTo(p.x, p.y + dy);
      }
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
    }
    // 2026-12-23 td2: 도로 가장자리 모래·자갈 길가 텍스처
    pathStroke(CELL + 10, 'rgba(206,188,140,.35)', 0);
    pathStroke(CELL + 6, 'rgba(226,208,164,.62)', 0);
    pathStroke(CELL - 2, 'rgba(24,58,30,.32)', 5);      // 도로 그림자
    pathStroke(CELL - 1, '#c9d3dc', 0);                 // 콘크리트 연석
    pathStroke(CELL - 5, '#ffffff', 0);                 // 흰 가장자리선
    pathStroke(CELL - 9, '#7e8892', 0);                 // 아스팔트 (밝은 회색)
    pathStroke(CELL - 17, 'rgba(196,206,216,.32)', 0);  // 중앙 마모 차선
    // 중앙 노란 점선
    ctx.save();
    ctx.setLineDash([11, 11]);
    pathStroke(3, 'rgba(255,226,98,.98)', 0);
    ctx.restore();
    // 타이어 자국·유류 얼룩
    var steps = Math.floor(PATH.total / 24);
    for (i = 0; i < steps; i++) {
      var t = (i + 0.5) / steps * PATH.total;
      var pt = pointAt(t);
      var side = (i % 2 === 0) ? 1 : -1;
      var off = side * 6 + (((i * 37) % 5) - 2);
      var ppx = pt.x + Math.cos(pt.angle + Math.PI / 2) * off;
      var ppy = pt.y + Math.sin(pt.angle + Math.PI / 2) * off;
      ctx.fillStyle = (i % 5 === 0) ? 'rgba(96,84,58,.16)' : 'rgba(100,110,124,.18)';
      ctx.beginPath(); ctx.ellipse(ppx, ppy, 3.4, 1.9, pt.angle, 0, TAU); ctx.fill();
    }
    // 2026-12-23 td2: 길가 조약돌·풀포기 텍스처
    for (i = 0; i < steps; i++) {
      var gt = (i + 0.25) / steps * PATH.total;
      var gp = pointAt(gt);
      var gside = (i % 2 === 0) ? 1 : -1;
      var goff = gside * (CELL / 2 + 1 + ((i * 13) % 3));
      var gx2 = gp.x + Math.cos(gp.angle + Math.PI / 2) * goff;
      var gy2 = gp.y + Math.sin(gp.angle + Math.PI / 2) * goff;
      if (gx2 < 6 || gx2 > W - 6 || gy2 < 6 || gy2 > H - 6) continue;
      if (i % 3 === 0) {
        ctx.fillStyle = (i % 2) ? '#e8ecf0' : '#cbd3da';
        ctx.beginPath(); ctx.ellipse(gx2, gy2, 2.2, 1.5, gp.angle, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(70,86,100,.55)'; ctx.lineWidth = 0.8; ctx.stroke();
      } else if (i % 3 === 1) {
        drawGrassTuft(ctx, gx2, gy2 + 2, 0.8, 'rgba(230,252,196,.6)');
      }
    }
    // 진행 방향 화살표 (유도 표식)
    for (var ad = 140; ad < PATH.total - 60; ad += 250) {
      var ap = pointAt(ad);
      ctx.save();
      ctx.translate(ap.x, ap.y);
      ctx.rotate(ap.angle);
      ctx.fillStyle = 'rgba(255,248,210,.96)';
      ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-4, -6.4); ctx.lineTo(-4, -2.4); ctx.lineTo(-10, -2.4);
      ctx.lineTo(-10, 2.4); ctx.lineTo(-4, 2.4); ctx.lineTo(-4, 6.4); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    // 3) 교차로 표시 (횡단보도 + 노란 격자 박스)
    for (i = 0; i < CROSSING_CELLS.length; i++) {
      var cr = CROSSING_CELLS[i];
      var cx = cr.x, cy = cr.y;
      // 노란 중앙 격자 박스
      ctx.save();
      ctx.strokeStyle = 'rgba(255,226,74,.98)'; ctx.lineWidth = 2.2;
      rr(ctx, cx - 15, cy - 15, 30, 30, 3); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,226,74,.88)'; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - 14, cy - 6); ctx.lineTo(cx - 6, cy - 14);
      ctx.moveTo(cx - 14, cy + 6); ctx.lineTo(cx + 6, cy - 14);
      ctx.moveTo(cx - 10, cy + 14); ctx.lineTo(cx + 14, cy - 10);
      ctx.moveTo(cx - 2, cy + 14); ctx.lineTo(cx + 14, cy - 2);
      ctx.stroke();
      ctx.restore();
      // 좌우 팔 횡단선 (가로 도로): 가로 막대 5줄
      for (var arm = -1; arm <= 1; arm += 2) {
        var bx0 = cx + arm * 27 - 4.5;
        for (var z = 0; z < 5; z++) {
          ctx.fillStyle = '#ffffff';
          rr(ctx, bx0, cy - 15 + z * 6.2, 9, 3.2, 1); ctx.fill();
        }
      }
      // 상하 팔 횡단선 (세로 도로): 세로 막대 5줄
      for (var arm2 = -1; arm2 <= 1; arm2 += 2) {
        var by0 = cy + arm2 * 27 - 4.5;
        for (var z2 = 0; z2 < 5; z2++) {
          ctx.fillStyle = '#ffffff';
          rr(ctx, cx - 15 + z2 * 6.2, by0, 3.2, 9, 1); ctx.fill();
        }
      }
    }
    // 4) 가로등 (험지 칸 중 일부, 도로에 인접한 곳)
    for (r = 0; r < ROWS; r++) {
      for (c = 0; c < COLS; c++) {
        if (PATH_SET[r * COLS + c] || isBaseCell(c, r) || isBuildCell(c, r)) continue;
        var near = false;
        if (c > 0 && PATH_SET[r * COLS + c - 1]) near = true;
        if (c < COLS - 1 && PATH_SET[r * COLS + c + 1]) near = true;
        if (!near) continue;
        var lh = hash2(c * 5 + 2, r * 9 + 3);
        if (lh < 0.20) drawStreetLamp(ctx, c * CELL + (lh < 0.1 ? 8 : 32), r * CELL + 20);
      }
    }

    // 5) 적군 출현 균열 구멍 (생체 균사 포탈, 왼쪽 위)
    (function () {
      ctx.save();
      ctx.translate(2, 60);
      ctx.fillStyle = 'rgba(24,48,16,.32)';
      ctx.beginPath(); ctx.ellipse(6, 4, 26, 22, 0, 0, TAU); ctx.fill();
      // 2026-12-23 td2: 시작 게이트 — 강화 콘크리트·강철 아치 (입체감)
      var arch = ctx.createLinearGradient(0, -30, 0, 30);
      arch.addColorStop(0, '#c3d0de'); arch.addColorStop(0.5, '#7d90a8'); arch.addColorStop(1, '#465a74');
      ctx.fillStyle = arch;
      rr(ctx, -28, -30, 64, 12, 5); ctx.fill();
      ctx.strokeStyle = '#22364c'; ctx.lineWidth = 2; ctx.stroke();
      rr(ctx, -28, 16, 64, 12, 5); ctx.fill();
      ctx.strokeStyle = '#22364c'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#d6b23c';
      for (var hb = 0; hb < 5; hb++) { rr(ctx, -24 + hb * 12, -28, 6, 8, 1.5); ctx.fill(); }
      ctx.fillStyle = '#2a3e55';
      for (var bv = 0; bv < 4; bv++) { ctx.beginPath(); ctx.arc(-20 + bv * 17, 21.6, 1.5, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#ffdf7a';
      ctx.beginPath(); ctx.arc(-25, -24, 2.4, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(31, -24, 2.4, 0, TAU); ctx.fill();
      // 생체 점막 테두리
      var pg = ctx.createRadialGradient(6, 0, 3, 6, 0, 26);
      pg.addColorStop(0, '#dcb8fe'); pg.addColorStop(0.45, '#9333ea'); pg.addColorStop(1, '#581c87');
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.ellipse(6, 0, 22, 19, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#3b0764'; ctx.lineWidth = 2.4; ctx.stroke();
      // 구멍 속 (산성 초록 발광)
      var hg = ctx.createRadialGradient(6, 1, 1, 6, 1, 15);
      hg.addColorStop(0, '#ecfccb'); hg.addColorStop(0.45, '#65a30d'); hg.addColorStop(1, '#3f6212');
      ctx.fillStyle = hg;
      ctx.beginPath(); ctx.ellipse(6, 1, 13.5, 11.5, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#365314'; ctx.lineWidth = 1.8; ctx.stroke();
      // 이빨·가시
      ctx.fillStyle = '#fffbe8';
      for (var k = 0; k < 8; k++) {
        var a = k / 8 * TAU + 0.3;
        var tx = 6 + Math.cos(a) * 15.5, ty = 1 + Math.sin(a) * 13;
        ctx.beginPath();
        ctx.moveTo(tx - Math.sin(a) * 2.6, ty + Math.cos(a) * 2.6);
        ctx.lineTo(6 + Math.cos(a) * 8.5, 1 + Math.sin(a) * 7.4);
        ctx.lineTo(tx + Math.sin(a) * 2.6, ty - Math.cos(a) * 2.6);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#7a6234'; ctx.lineWidth = 1; ctx.stroke();
      }
      // 주변 덩굴
      ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(2, -16); ctx.quadraticCurveTo(10, -26, 24, -20); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 16); ctx.quadraticCurveTo(12, 24, 26, 17); ctx.stroke();
      ctx.restore();
    })();

    // 6) 군사기지 (오른쪽 아래) 정적 부분
    paintBase(ctx);

    // 7) 어둡게 비네트 + 테두리
    var vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, W * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(20,58,22,.12)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255,255,255,.62)';
    ctx.lineWidth = 3;
    rr(ctx, 1.5, 1.5, W - 3, H - 3, 10); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.4)';
    ctx.lineWidth = 1.5;
    rr(ctx, 5, 5, W - 10, H - 10, 8); ctx.stroke();
  }

  function paintBase(ctx) {
    var bx = BASE_C0 * CELL, by = BASE_R0 * CELL; // 1040, 480 (4×3칸 = 160×120)
    var bw = W - bx, bh = H - by;
    // 외벽 그림자·기초
    ctx.fillStyle = 'rgba(24,58,30,.28)';
    rr(ctx, bx - 4, by - 1, bw + 6, bh + 4, 10); ctx.fill();
    // 콘크리트 기지 바닥
    var bg2 = ctx.createLinearGradient(0, by, 0, H);
    bg2.addColorStop(0, '#e6edf4'); bg2.addColorStop(1, '#b8c5d2');
    rr(ctx, bx, by, bw, bh, 8);
    ctx.fillStyle = bg2; ctx.fill();
    ctx.strokeStyle = '#3b4e62'; ctx.lineWidth = 3; ctx.stroke();
    // 2026-12-23 td2: 기지 바닥 베벨 하이라이트·안쪽 그림자
    ctx.strokeStyle = 'rgba(255,255,255,.78)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(bx + 8, by + 3.4); ctx.lineTo(W - 8, by + 3.4); ctx.stroke();
    ctx.strokeStyle = 'rgba(30,52,76,.26)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(bx + 5, by + bh - 4); ctx.lineTo(W - 5, by + bh - 4); ctx.stroke();
    // 바닥 격자
    ctx.strokeStyle = 'rgba(60,86,112,.16)'; ctx.lineWidth = 1.4;
    for (var gx = bx + 12; gx < W - 4; gx += 22) { ctx.beginPath(); ctx.moveTo(gx, by + 4); ctx.lineTo(gx, H - 4); ctx.stroke(); }
    for (var gy = by + 14; gy < H - 4; gy += 22) { ctx.beginPath(); ctx.moveTo(bx + 4, gy); ctx.lineTo(W - 4, gy); ctx.stroke(); }
    // 위쪽 방호벽 + 철조망 기둥
    ctx.fillStyle = '#95a4b7';
    rr(ctx, bx + 2, by - 8, bw - 2, 12, 5); ctx.fill();
    ctx.strokeStyle = '#33475c'; ctx.lineWidth = 2.2; ctx.stroke();
    for (var p = bx + 12; p < W - 6; p += 20) {
      ctx.fillStyle = '#eef3f8'; rr(ctx, p - 2, by - 17, 4, 11, 1.5); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 1.2;
    for (var w = 0; w < 2; w++) {
      ctx.beginPath();
      for (var wx = bx + 10; wx <= W - 8; wx += 6) {
        var wy = by - 13 + (w ? 3 : 0) + ((Math.floor(wx / 6) % 2) ? 2 : -2);
        if (wx === bx + 10) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
      }
      ctx.stroke();
    }
    // 기지 안 진입로 (정문 y=540 → 지휘소 정문)
    var gateY = 13 * CELL + CELL / 2;
    ctx.fillStyle = '#677481';
    rr(ctx, bx - 2, gateY - 19, 30, 38, 7); ctx.fill();
    ctx.fillStyle = '#8e99a6';
    rr(ctx, bx, gateY - 16, 26, 32, 5); ctx.fill();
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(255,226,96,.98)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(bx + 6, gateY); ctx.lineTo(HQ_DOOR.x - 14, gateY); ctx.stroke();
    ctx.restore();
    // 정문 기둥 (경로가 들어오는 y=540)
    for (var s = -1; s <= 1; s += 2) {
      ctx.fillStyle = '#eef3f8';
      rr(ctx, bx - 8, gateY + s * 23 - 8, 13, 16, 3); ctx.fill();
      ctx.strokeStyle = '#33475c'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = (s < 0) ? '#ef4444' : '#2946b8';
      ctx.beginPath(); ctx.arc(bx - 1.5, gateY + s * 23 - 11, 3.2, 0, TAU); ctx.fill();
    }
    // 위험 줄무늬 게이트 바 (정문 상단)
    ctx.save();
    ctx.beginPath(); rr(ctx, bx - 2, gateY - 21, 30, 4.4, 2); ctx.clip();
    ctx.fillStyle = '#f5c542'; ctx.fillRect(bx - 2, gateY - 21, 30, 4.4);
    ctx.strokeStyle = '#1b1b1b'; ctx.lineWidth = 2;
    for (var hs = -8; hs < 32; hs += 6) { ctx.beginPath(); ctx.moveTo(bx + hs, gateY - 16.5); ctx.lineTo(bx + hs + 6, gateY - 21); ctx.stroke(); }
    ctx.restore();

    // ── 지휘소 본부 건물 (HQ) ──
    var hx = 1124, hy = 527, hw = 44, hh = 55;
    ctx.fillStyle = 'rgba(24,58,30,.30)';
    rr(ctx, hx - 1, hy + 3, hw + 4, hh + 2, 6); ctx.fill(); // 그림자
    var hg = ctx.createLinearGradient(0, hy, 0, hy + hh);
    hg.addColorStop(0, '#ffffff'); hg.addColorStop(1, '#d6e0ec');
    ctx.fillStyle = hg;
    rr(ctx, hx, hy, hw, hh, 5); ctx.fill();
    ctx.strokeStyle = '#33475c'; ctx.lineWidth = 2.4; ctx.stroke();
    // 지붕 (그라데이션 + 림라이트)
    var roofG = ctx.createLinearGradient(0, hy - 8, 0, hy + 4);
    roofG.addColorStop(0, '#8fcd96'); roofG.addColorStop(0.5, '#5c9164'); roofG.addColorStop(1, '#3f6e49');
    ctx.fillStyle = roofG;
    rr(ctx, hx - 4, hy - 8, hw + 8, 12, 4); ctx.fill();
    ctx.strokeStyle = '#33475c'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(hx - 1, hy - 6.4); ctx.lineTo(hx + hw + 1, hy - 6.4); ctx.stroke();
    // 2026-12-23 td2: 벽면 세로 하이라이트·그림자
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    rr(ctx, hx + 2, hy + 2, 2.4, hh - 5, 1.2); ctx.fill();
    ctx.fillStyle = 'rgba(30,52,76,.18)';
    rr(ctx, hx + hw - 4.4, hy + 2, 2.4, hh - 5, 1.2); ctx.fill();
    // 창문
    ctx.fillStyle = '#46d0ea';
    for (var hwin = 0; hwin < 2; hwin++) {
      rr(ctx, hx + 13 + hwin * 15, hy + 9, 10, 8, 2); ctx.fill();
      ctx.strokeStyle = '#33475c'; ctx.lineWidth = 1.3; ctx.stroke();
    }
    // 2026-12-23 td2: 유리창 대각선 광택
    ctx.fillStyle = 'rgba(255,255,255,.72)';
    for (var hgl = 0; hgl < 2; hgl++) {
      ctx.beginPath();
      ctx.moveTo(hx + 14 + hgl * 15, hy + 15.6); ctx.lineTo(hx + 19 + hgl * 15, hy + 10);
      ctx.lineTo(hx + 21.4 + hgl * 15, hy + 10); ctx.lineTo(hx + 16.4 + hgl * 15, hy + 15.6);
      ctx.closePath(); ctx.fill();
    }
    // 정문 (왼쪽 벽 — 적이 공격해 오는 곳) + 위험 줄무늬
    ctx.fillStyle = '#4c5f7c';
    rr(ctx, hx - 2, hy + 15, 10, 24, 3); ctx.fill();
    ctx.strokeStyle = '#33475c'; ctx.lineWidth = 1.7; ctx.stroke();
    ctx.fillStyle = '#ffd166';
    for (var hz = 0; hz < 3; hz++) { rr(ctx, hx - 1, hy + 18 + hz * 7, 8, 2.8, 1.2); ctx.fill(); }
    // HQ 표시
    ctx.fillStyle = '#1c2540';
    ctx.font = '900 9px ui-monospace, monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('HQ', hx + 27, hy + 38);
    // 옥상 안테나·경고등 받침
    ctx.strokeStyle = '#64748b'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(hx + 8, hy - 8); ctx.lineTo(hx + 8, hy - 20); ctx.stroke();
    ctx.beginPath(); ctx.arc(hx + 8, hy - 21, 2.6, 0, TAU); ctx.fillStyle = '#ff5a5a'; ctx.fill();

    // 레이더 타워 받침 (기지 왼쪽 아래)
    ctx.fillStyle = '#7e8da1';
    rr(ctx, 1052, 557, 28, 34, 5); ctx.fill();
    ctx.strokeStyle = '#33475c'; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(1055, 559.8); ctx.lineTo(1077, 559.8); ctx.stroke();
    ctx.fillStyle = '#46d0ea';
    rr(ctx, 1057, 563, 18, 7, 2); ctx.fill();
    ctx.fillStyle = '#5e6f88';
    rr(ctx, 1058, 574, 16, 12, 2); ctx.fill();
    ctx.strokeStyle = '#33475c'; ctx.lineWidth = 1.4; ctx.stroke();

    // 헬기 착륙장 (H) — 기지 아래 중앙
    var padX = 1108, padY = 579;
    ctx.fillStyle = '#6b7988';
    ctx.beginPath(); ctx.arc(padX, padY, 16.5, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(padX, padY, 14, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(padX, padY, 16.2, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(padX - 5.5, padY - 6.5); ctx.lineTo(padX - 5.5, padY + 6.5);
    ctx.moveTo(padX + 5.5, padY - 6.5); ctx.lineTo(padX + 5.5, padY + 6.5);
    ctx.moveTo(padX - 5.5, padY); ctx.lineTo(padX + 5.5, padY);
    ctx.stroke();
    ctx.lineCap = 'butt';

    // 보급 상자 더미 (오른쪽 아래 구석)
    for (var cb = 0; cb < 2; cb++) {
      var cbx = 1174 + (cb % 2) * 11, cby = 578 + Math.floor(cb / 2) * 10;
      ctx.fillStyle = cb ? '#9ab16b' : '#8aa05e';
      rr(ctx, cbx, cby, 10, 9, 2); ctx.fill();
      ctx.strokeStyle = '#42522a'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = '#f0da94'; rr(ctx, cbx, cby + 3.4, 10, 1.8, 1); ctx.fill();
    }
    // 모래주머니 방어선 (맨 아래 둘레) + 접지 그림자
    ctx.fillStyle = 'rgba(20,48,26,.25)';
    rr(ctx, 1042, H - 6, 154, 6, 3); ctx.fill();
    for (var sb = 0; sb < 8; sb++) {
      drawSandbag(ctx, 1050 + sb * 18.5, H - 8 - (sb % 2) * 2, 17, 7.5, (sb % 2) ? 0.05 : -0.05);
    }
  }

  function paintHighlight(ctx) {
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        if (!isBuildCell(c, r)) continue;
        var x = c * CELL, y = r * CELL;
        rr(ctx, x + 5, y + 3, CELL - 10, CELL - 12, 7);
        ctx.fillStyle = 'rgba(34,197,94,.24)';
        ctx.fill();
        ctx.strokeStyle = '#15803d';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.fillStyle = 'rgba(240,255,245,.95)';
        ctx.beginPath(); ctx.arc(x + CELL / 2, y + CELL / 2 - 4, 3.4, 0, TAU); ctx.fill();
      }
    }
  }

  function makeLayer(paint) {
    var cv = document.createElement('canvas');
    cv.width = W * 2;
    cv.height = H * 2;
    var g = cv.getContext('2d');
    g.setTransform(2, 0, 0, 2, 0, 0);
    paint(g);
    return cv;
  }

  function drawRangeCircle(ctx, x, y, radius, color) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fillStyle = 'rgba(255,255,255,.14)';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.stroke();
    ctx.restore();
  }

  /* ── 타워 그리기 ───────────────────────────────── */
  function drawTowerShape(ctx, t, simTime) {
    var def = TOWER_DEFS[t.type];
    var lvl = Math.max(1, Math.min(5, t.level || 1));
    var recoil = t.recoil || 0;
    var flash = t.flash || 0;
    var time = simTime || 0;
    var seed = t.id || 0;

    ctx.save();
    ctx.translate(t.x, t.y);

    // Lv3~5 오라 (단계가 오를수록 크고 밝게 · Lv5는 골드·시안 회전 링)
    if (lvl >= 3) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var pa = 0.5 + 0.5 * Math.sin(time * 4 + seed);
      ctx.globalAlpha = 0.22 + (lvl - 3) * 0.07 + pa * 0.18;
      var auraR = 24 + (lvl - 3) * 4 + pa * 5;
      var ag = ctx.createRadialGradient(0, 2, 4, 0, 2, auraR);
      ag.addColorStop(0, def.light);
      ag.addColorStop(0.55, def.color);
      ag.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ag;
      ctx.beginPath(); ctx.arc(0, 2, auraR, 0, TAU); ctx.fill();
      if (lvl >= 5) {
        var ha = time * 1.6 + seed;
        ctx.globalAlpha = 0.75;
        ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.ellipse(0, 3, 20, 8, ha, 0, TAU); ctx.stroke();
        ctx.strokeStyle = 'rgba(103,232,249,.85)';
        ctx.beginPath(); ctx.ellipse(0, 3, 18, 9, -ha * 1.3, 0, TAU); ctx.stroke();
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath(); ctx.arc(Math.cos(ha) * 20, 3 + Math.sin(ha) * 8, 2.2, 0, TAU); ctx.fill();
        ctx.fillStyle = '#67e8f9';
        ctx.beginPath(); ctx.arc(Math.cos(-ha * 1.3) * 18, 3 + Math.sin(-ha * 1.3) * 9, 2.2, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }

    // 드롭 섀도
    ctx.fillStyle = 'rgba(22,54,26,.26)';
    ctx.beginPath(); ctx.ellipse(2, 13, 18, 8, 0, 0, TAU); ctx.fill();

    // 공용 중장갑 요새 좌대 (2026-12-20 4차: 팔각 철콘크리트 벙커 베이스 + 볼트 + 팀 컬러 링)
    var oi, oa, ox, oy;
    ctx.beginPath();
    for (oi = 0; oi < 8; oi++) {
      oa = oi / 8 * TAU + Math.PI / 8;
      ox = Math.cos(oa) * 17; oy = 4 + Math.sin(oa) * 13;
      if (oi === 0) ctx.moveTo(ox, oy); else ctx.lineTo(ox, oy);
    }
    ctx.closePath();
    var bg = ctx.createLinearGradient(0, -10, 0, 18);
    bg.addColorStop(0, '#9db2ce'); bg.addColorStop(0.45, '#617898'); bg.addColorStop(1, '#3a5574');
    ctx.fillStyle = bg; ctx.fill();
    ctx.strokeStyle = '#1e3149'; ctx.lineWidth = 2; ctx.stroke();
    // 상단 베벨 하이라이트
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (oi = 0; oi < 8; oi++) {
      oa = oi / 8 * TAU + Math.PI / 8;
      ox = Math.cos(oa) * 14.5; oy = 3 + Math.sin(oa) * 10.8;
      if (oi === 0) ctx.moveTo(ox, oy); else ctx.lineTo(ox, oy);
    }
    ctx.closePath(); ctx.stroke();
    // 코너 볼트 8개
    ctx.fillStyle = '#ffffff';
    for (oi = 0; oi < 8; oi++) {
      oa = oi / 8 * TAU + Math.PI / 8;
      ctx.beginPath(); ctx.arc(Math.cos(oa) * 14.2, 3.5 + Math.sin(oa) * 10.4, 1.35, 0, TAU); ctx.fill();
    }
    // 팀 컬러 링
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = def.color; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 3, 11.2, 7.8, 0, 0, TAU); ctx.stroke();
    ctx.restore();
    // 포탑 회전 좌대
    var tg0 = ctx.createLinearGradient(-11, -4, 11, 12);
    tg0.addColorStop(0, '#cad7ea'); tg0.addColorStop(1, '#506788');
    ctx.fillStyle = tg0;
    ctx.beginPath(); ctx.ellipse(0, 3, 10.2, 7, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(22,44,68,.85)'; ctx.lineWidth = 1.5; ctx.stroke();
    // 2026-12-23 td2: 좌대 금속·유리 하이라이트 아크
    ctx.strokeStyle = 'rgba(255,255,255,.72)'; ctx.lineWidth = 1.1; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.ellipse(0, 3, 8.4, 5.4, 0, Math.PI * 1.08, Math.PI * 1.72); ctx.stroke();
    ctx.strokeStyle = 'rgba(18,38,60,.35)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(0, 3, 9.6, 6.6, 0, Math.PI * 0.12, Math.PI * 0.86); ctx.stroke();
    if (lvl >= 2) {
      ctx.strokeStyle = lvl >= 3 ? '#ffd166' : '#e3ecff';
      ctx.lineWidth = lvl >= 3 ? 2.2 : 1.6;
      ctx.beginPath(); ctx.ellipse(0, 3, 8.4, 5.6, 0, 0, TAU); ctx.stroke();
    }

    if (t.type === 'infantry') {
      // 모래주머니 참호
      for (var sb = 0; sb < 10; sb++) {
        var a = sb / 10 * TAU;
        ctx.fillStyle = sb % 2 ? '#c9a86a' : '#b8955a';
        ctx.beginPath(); ctx.ellipse(Math.cos(a) * 11, 4 + Math.sin(a) * 5.4, 5, 3.4, a, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#5a4a26'; ctx.lineWidth = 1.3; ctx.stroke();
      }
      // 두 번째 사수 (Lv3)
      if (lvl >= 3) {
        ctx.fillStyle = '#3f6212';
        rr(ctx, -12, -4, 8, 9, 3); ctx.fill();
        ctx.fillStyle = '#84cc16';
        ctx.beginPath(); ctx.arc(-8, -6, 4.4, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#14210a'; ctx.lineWidth = 1.4; ctx.stroke();
      }
      // 사수 몸통 · 헬멧
      ctx.fillStyle = lvl >= 2 ? '#3f6212' : '#4d7c0f';
      rr(ctx, -7, -9, 14, 14, 6); ctx.fill();
      ctx.strokeStyle = '#14210a'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = '#65a30d';
      ctx.beginPath(); ctx.arc(0, -12, 6.8, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#14210a'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.strokeStyle = 'rgba(236,252,203,.78)'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.arc(0, -12, 4.6, Math.PI * 1.08, Math.PI * 1.62); ctx.stroke();
      ctx.fillStyle = '#3f6212';
      ctx.beginPath(); ctx.arc(0, -12.5, 6.8, Math.PI, TAU); ctx.fill();
      // 회전 소총
      ctx.save();
      ctx.rotate(t.angle || 0);
      var rc = recoil * 2.2;
      // 2026-12-23 td2: 목재 개머리판 + 금속 총열 하이라이트
      ctx.fillStyle = '#7a4b24';
      rr(ctx, -4 - rc, 1.4, 8, 3.8, 1.6); ctx.fill();
      ctx.strokeStyle = '#3b2410'; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = '#28303f';
      rr(ctx, 1 - rc, 1, 24, 4.4, 2); ctx.fill();
      ctx.fillStyle = 'rgba(190,214,255,.55)';
      rr(ctx, 3 - rc, 1.5, 19, 1.1, 0.6); ctx.fill();
      ctx.fillStyle = '#0f172a';
      rr(ctx, 22 - rc, 0.4, 6, 5.6, 1.5); ctx.fill();
      if (flash > 0.3) drawMuzzle(ctx, 31 - rc, 3.2, 7, '#fff3b0');
      ctx.restore();
    } else if (t.type === 'atgm') {
      // 무릎 사수
      ctx.fillStyle = '#9a3412';
      rr(ctx, -8, -8, 14, 13, 5); ctx.fill();
      ctx.strokeStyle = '#3a1204'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath(); ctx.arc(0, -11, 6, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#3a1204'; ctx.lineWidth = 1.8; ctx.stroke();
      // 발사관
      ctx.save();
      ctx.rotate(t.angle || 0);
      var rc2 = recoil * 5;
      ctx.fillStyle = '#374151';
      rr(ctx, -10 - rc2, -4.2, 36, 8.4, 3); ctx.fill();
      ctx.strokeStyle = '#0b1120'; ctx.lineWidth = 1.8; ctx.stroke();
      // 2026-12-23 td2: 발사관 금속 원통 하이라이트 + 유리 조준경 반짝임
      var tubeG = ctx.createLinearGradient(0, -4.2, 0, 4.2);
      tubeG.addColorStop(0, 'rgba(255,255,255,.42)'); tubeG.addColorStop(0.35, 'rgba(255,255,255,0)'); tubeG.addColorStop(1, 'rgba(0,0,0,.22)');
      ctx.fillStyle = tubeG;
      rr(ctx, -9 - rc2, -3.8, 34, 7.6, 2.6); ctx.fill();
      ctx.fillStyle = 'rgba(186,230,253,.85)';
      rr(ctx, 6 - rc2, -7.2, 6, 2.2, 1); ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(26 - rc2, -4);
      ctx.lineTo(34 - rc2, 0);
      ctx.lineTo(26 - rc2, 4);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 1.4; ctx.stroke();
      if (lvl >= 2) { ctx.fillStyle = '#fbbf24'; ctx.fillRect(6 - rc2, -4.2, 4, 8.4); }
      if (flash > 0.3) drawMuzzle(ctx, 37 - rc2, 0, 9, '#ffd08a');
      ctx.restore();
    } else if (t.type === 'tank') {
      ctx.save();
      ctx.rotate(t.angle || 0);
      // 궤도
      ctx.fillStyle = '#1f2937';
      rr(ctx, -15, -12, 30, 7, 3); ctx.fill();
      rr(ctx, -15, 5, 30, 7, 3); ctx.fill();
      ctx.fillStyle = '#4b5563';
      for (var w = 0; w < 4; w++) {
        ctx.beginPath(); ctx.arc(-10.5 + w * 7, -8.5, 2, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(-10.5 + w * 7, 8.5, 2, 0, TAU); ctx.fill();
      }
      // 차체
      var hullG = ctx.createLinearGradient(0, -9, 0, 9);
      hullG.addColorStop(0, lvl >= 3 ? '#7dd3fc' : '#60c8f8');
      hullG.addColorStop(1, lvl >= 3 ? '#0284c7' : '#1d7fb8');
      ctx.fillStyle = hullG;
      rr(ctx, -13, -8, 26, 16, 4); ctx.fill();
      ctx.strokeStyle = '#0c2a44'; ctx.lineWidth = 2; ctx.stroke();
      // 포탑 (금속 돔 그라데이션 + 하이라이트)
      var domeG = ctx.createRadialGradient(-2.4, -2.6, 0.6, 0, 0, 8);
      domeG.addColorStop(0, lvl >= 3 ? '#f0fbff' : '#e3f6ff'); domeG.addColorStop(0.55, lvl >= 3 ? '#7dd3fc' : '#5cc4f2'); domeG.addColorStop(1, '#166a9e');
      ctx.fillStyle = domeG;
      ctx.beginPath(); ctx.arc(0, 0, 7.5, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#0c2a44'; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.arc(-1.4, -1.6, 4.4, Math.PI * 1.05, Math.PI * 1.6); ctx.stroke();
      // 포신
      var rc3 = recoil * 4.5;
      ctx.fillStyle = '#1e293b';
      rr(ctx, 5 - rc3, -2.6, 24, 5.2, 2); ctx.fill();
      ctx.fillStyle = 'rgba(148,186,230,.6)';
      rr(ctx, 7 - rc3, -2.1, 20, 1.2, 0.6); ctx.fill();
      ctx.fillStyle = '#0f172a';
      rr(ctx, 26 - rc3, -4, 5, 8, 2); ctx.fill();
      // 2026-12-23 td3: 머즐 브레이크 (배기구 2줄)
      ctx.fillStyle = '#475569';
      rr(ctx, 20 - rc3, -3.8, 2.4, 7.6, 1); ctx.fill();
      rr(ctx, 23.4 - rc3, -3.8, 2.4, 7.6, 1); ctx.fill();
      if (flash > 0.3) drawMuzzle(ctx, 34 - rc3, 0, 10, '#ffe9a8');
      ctx.restore();
    } else if (t.type === 'artillery') {
      ctx.save();
      ctx.rotate(t.angle || 0);
      // 차대
      ctx.fillStyle = '#6d28d9';
      rr(ctx, -15, -9, 26, 18, 5); ctx.fill();
      ctx.strokeStyle = '#2b1658'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#ddd6fe';
      rr(ctx, -13, -5, 8, 7, 2); ctx.fill();
      // 바퀴
      ctx.fillStyle = '#1f2937';
      for (var ar = 0; ar < 3; ar++) { ctx.beginPath(); ctx.arc(-9 + ar * 8, 10, 3.4, 0, TAU); ctx.fill(); }
      // 곡사포신
      var rc4 = recoil * 6;
      var barrelG = ctx.createLinearGradient(0, -4, 0, 4);
      barrelG.addColorStop(0, '#e9d5ff'); barrelG.addColorStop(1, '#8b5cf6');
      ctx.fillStyle = barrelG;
      rr(ctx, 3 - rc4, -3.6, 36, 7.2, 3); ctx.fill();
      ctx.strokeStyle = '#2b1658'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.5)';
      rr(ctx, 5 - rc4, -2.9, 32, 1.3, 0.6); ctx.fill();
      ctx.fillStyle = '#4c1d95';
      rr(ctx, 34 - rc4, -5.5, 7, 11, 2); ctx.fill();
      // 2026-12-23 td3: 대형 머즐 브레이크 + 포신 클램프
      ctx.fillStyle = '#6d28d9';
      rr(ctx, 24 - rc4, -5.2, 2.6, 10.4, 1); ctx.fill();
      rr(ctx, 28.4 - rc4, -5.2, 2.6, 10.4, 1); ctx.fill();
      if (flash > 0.3) drawMuzzle(ctx, 45 - rc4, 0, 12, '#f3e8ff');
      ctx.restore();
    } else if (t.type === 'mlrs') {
      ctx.save();
      ctx.rotate(t.angle || 0);
      // 트럭
      ctx.fillStyle = '#9d174d';
      rr(ctx, -16, -8, 26, 16, 4); ctx.fill();
      ctx.strokeStyle = '#3d0a21'; ctx.lineWidth = 2; ctx.stroke();
      var glassG = ctx.createLinearGradient(-14, -5, -7, 2);
      glassG.addColorStop(0, '#fdf2f8'); glassG.addColorStop(0.5, '#fbcfe8'); glassG.addColorStop(1, '#f472b6');
      ctx.fillStyle = glassG;
      rr(ctx, -14, -5, 7, 7, 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.82)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-12.8, -3.8); ctx.lineTo(-8.8, -3.8); ctx.stroke();
      ctx.fillStyle = '#1f2937';
      for (var mr = 0; mr < 3; mr++) { ctx.beginPath(); ctx.arc(-11 + mr * 8, 9, 3.4, 0, TAU); ctx.fill(); }
      // 로켓 발사대 (3 × 3 튜브)
      ctx.fillStyle = '#ec4899';
      rr(ctx, -3, -10, 21, 20, 3); ctx.fill();
      ctx.strokeStyle = '#3d0a21'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#1f1124';
      for (var tr = 0; tr < 3; tr++) {
        for (var tc = 0; tc < 3; tc++) {
          ctx.beginPath(); ctx.arc(1.5 + tr * 6, -6 + tc * 6, 2, 0, TAU); ctx.fill();
        }
      }
      ctx.strokeStyle = 'rgba(255,220,240,.62)'; ctx.lineWidth = 1;
      for (var tr2 = 0; tr2 < 3; tr2++) {
        for (var tc2 = 0; tc2 < 3; tc2++) {
          ctx.beginPath(); ctx.arc(1.5 + tr2 * 6, -6 + tc2 * 6, 2, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
        }
      }
      if (t.salvoLeft > 0) {
        ctx.fillStyle = '#ffe27a';
        for (var tf = 0; tf < 3; tf++) {
          ctx.beginPath();
          ctx.moveTo(18, -6 + tf * 6 - 2.4);
          ctx.lineTo(26 + Math.sin(time * 40 + tf) * 3, -6 + tf * 6);
          ctx.lineTo(18, -6 + tf * 6 + 2.4);
          ctx.closePath(); ctx.fill();
        }
      }
      ctx.restore();
    } else if (t.type === 'laser') {
      // 기둥
      var pil = ctx.createLinearGradient(-8, 0, 8, 0);
      pil.addColorStop(0, '#a5f3fc'); pil.addColorStop(0.5, '#22d3ee'); pil.addColorStop(1, '#0e7490');
      ctx.fillStyle = pil;
      rr(ctx, -8, -13, 16, 19, 4); ctx.fill();
      ctx.strokeStyle = '#083344'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#cffafe';
      rr(ctx, -6, -15, 12, 5, 2); ctx.fill();
      // 2026-12-23 td2: 수정 헤드·유리 기둥 광택
      ctx.strokeStyle = 'rgba(255,255,255,.88)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-4.6, -13.8); ctx.lineTo(4.6, -13.8); ctx.stroke();
      ctx.fillStyle = 'rgba(103,232,249,.5)';
      rr(ctx, -6.6, -6, 1.8, 9, 0.9); ctx.fill();
      // 방출기 헤드
      ctx.save();
      ctx.rotate(t.angle || 0);
      ctx.fillStyle = '#155e75';
      rr(ctx, -5, -6.5, 17, 13, 4); ctx.fill();
      ctx.strokeStyle = '#083344'; ctx.lineWidth = 2; ctx.stroke();
      var pulse = 0.6 + 0.4 * Math.sin(time * 8 + seed);
      ctx.fillStyle = 'rgba(165,243,252,' + pulse.toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(12, 0, 4.6, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#083344'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.88)';
      ctx.beginPath(); ctx.arc(11.2, -1.2, 1.4, 0, TAU); ctx.fill();
      ctx.restore();
    } else if (t.type === 'sam') {
      // 벙커
      var sg = ctx.createLinearGradient(0, -10, 0, 10);
      sg.addColorStop(0, '#fde047'); sg.addColorStop(1, '#ca8a04');
      ctx.fillStyle = sg;
      rr(ctx, -12, -9, 24, 19, 4); ctx.fill();
      ctx.strokeStyle = '#422006'; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,251,235,.78)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-10, -7.4); ctx.lineTo(10, -7.4); ctx.stroke();
      // 발사대
      ctx.save();
      ctx.rotate(t.angle || 0);
      ctx.fillStyle = '#92400e';
      rr(ctx, -4, -9, 9, 18, 2); ctx.fill();
      var mcount = Math.min(4, lvl + 1);
      for (var mi = 0; mi < mcount; mi++) {
        var my = -7.5 + mi * (15 / Math.max(1, mcount - 1));
        ctx.fillStyle = '#f8fafc';
        rr(ctx, 4, my - 2, 22, 4, 2); ctx.fill();
        ctx.strokeStyle = '#334155'; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.fillStyle = 'rgba(186,230,253,.72)';
        rr(ctx, 6, my - 1.5, 17, 1, 0.5); ctx.fill();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.moveTo(26, my - 2); ctx.lineTo(32, my); ctx.lineTo(26, my + 2); ctx.closePath(); ctx.fill();
      }
      if (flash > 0.3) drawMuzzle(ctx, 34, 0, 11, '#ffe9a8');
      ctx.restore();
      // 소형 레이더 접시
      ctx.save();
      ctx.translate(-10, -10);
      ctx.rotate(time * 1.6 + seed);
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath(); ctx.ellipse(0, 0, 6, 2.6, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#422006'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.restore();
    }

    // ── 2026-12-19 2차 개편: 레벨업 외형 변화 (Lv2 장갑·파츠 추가 → Lv3 쌍포신·네온 코어) ──
    if (lvl >= 2) {
      ctx.save();
      ctx.rotate(t.angle || 0);
      if (t.type === 'infantry') {
        // Lv2: 강화 방탄 조끼 · Lv3: 두 번째 소총 (쌍열)
        ctx.fillStyle = lvl >= 3 ? '#a3e635' : '#84cc16';
        ctx.strokeStyle = '#14210a'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.ellipse(-1.5, -6.2, 5.4, 3.6, 0, 0, TAU); ctx.fill(); ctx.stroke();
        if (lvl >= 3) {
          var rcB = recoil * 2.2;
          ctx.fillStyle = '#334155';
          rr(ctx, 1 - rcB, -5.6, 23, 3.8, 1.8); ctx.fill();
          ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.2; ctx.stroke();
          ctx.fillStyle = '#0f172a';
          rr(ctx, 21 - rcB, -6, 6, 4.8, 1.5); ctx.fill();
          if (flash > 0.3) drawMuzzle(ctx, 30 - rcB, -3.8, 6, '#fff3b0');
        }
      } else if (t.type === 'atgm') {
        // Lv2: 조준 스코프 · Lv3: 쌍발 발사관 + 열상 조준기
        ctx.fillStyle = '#fbbf24';
        rr(ctx, 4, -8.8, 8, 4.4, 2); ctx.fill();
        ctx.strokeStyle = '#3a1204'; ctx.lineWidth = 1.3; ctx.stroke();
        if (lvl >= 3) {
          var rcC = recoil * 5;
          ctx.fillStyle = '#4b5563';
          rr(ctx, -10 - rcC, -12.2, 34, 7, 2.8); ctx.fill();
          ctx.strokeStyle = '#0b1120'; ctx.lineWidth = 1.6; ctx.stroke();
          ctx.fillStyle = '#ef4444';
          ctx.beginPath(); ctx.moveTo(24 - rcC, -11.4); ctx.lineTo(32 - rcC, -8.7); ctx.lineTo(24 - rcC, -6); ctx.closePath(); ctx.fill();
          if (flash > 0.3) drawMuzzle(ctx, 36 - rcC, -8.7, 7, '#ffd08a');
        }
      } else if (t.type === 'tank') {
        // Lv2: 반응장갑 블록 · Lv3: 쌍포신 + 포탑 링
        ctx.fillStyle = lvl >= 3 ? '#bae6fd' : '#7dd3fc';
        ctx.strokeStyle = '#0c2a44'; ctx.lineWidth = 1.3;
        rr(ctx, -13, -10.4, 7, 4.2, 2); ctx.fill(); ctx.stroke();
        rr(ctx, -13, 6.2, 7, 4.2, 2); ctx.fill(); ctx.stroke();
        rr(ctx, 4, -10.4, 7, 4.2, 2); ctx.fill(); ctx.stroke();
        if (lvl >= 3) {
          var rcD = recoil * 4.5;
          ctx.fillStyle = '#1e293b';
          rr(ctx, 5 - rcD, -6.4, 26, 4.2, 2); ctx.fill();
          rr(ctx, 5 - rcD, 2.2, 26, 4.2, 2); ctx.fill();
          ctx.fillStyle = '#0f172a';
          rr(ctx, 28 - rcD, -7.2, 5, 6, 2); ctx.fill();
          rr(ctx, 28 - rcD, 1.6, 5, 6, 2); ctx.fill();
          if (flash > 0.3) { drawMuzzle(ctx, 36 - rcD, -4.3, 8, '#ffe9a8'); drawMuzzle(ctx, 36 - rcD, 4.3, 8, '#ffe9a8'); }
          ctx.strokeStyle = 'rgba(125,243,255,.85)'; ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.arc(0, 0, 9.2, 0, TAU); ctx.stroke();
        }
      } else if (t.type === 'artillery') {
        // Lv2: 중장갑 바닥판 · Lv3: 쌍포신 + 안정기 잭
        ctx.fillStyle = '#c4b5fd';
        ctx.strokeStyle = '#2b1658'; ctx.lineWidth = 1.4;
        rr(ctx, -16, -11.4, 10, 4.4, 2); ctx.fill(); ctx.stroke();
        rr(ctx, 4, -11.4, 10, 4.4, 2); ctx.fill(); ctx.stroke();
        if (lvl >= 3) {
          var rcE = recoil * 6;
          ctx.fillStyle = '#ddd6fe';
          rr(ctx, 3 - rcE, -8.4, 35, 5, 2.4); ctx.fill();
          ctx.strokeStyle = '#2b1658'; ctx.lineWidth = 1.8; ctx.stroke();
          ctx.fillStyle = '#4c1d95';
          rr(ctx, 33 - rcE, -10.6, 6, 10.5, 2); ctx.fill();
          if (flash > 0.3) drawMuzzle(ctx, 44 - rcE, -5.8, 9, '#f3e8ff');
          // 안정기 잭 (양옆)
          ctx.strokeStyle = '#6d28d9'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(-14, 11); ctx.lineTo(-19, 16); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(-4, 11); ctx.lineTo(1, 16); ctx.stroke();
        }
      } else if (t.type === 'mlrs') {
        // Lv2: 확장 로켓 랙 · Lv3: 측면 포드 + 발광 로켓 팁
        ctx.fillStyle = '#fbcfe8';
        ctx.strokeStyle = '#500724'; ctx.lineWidth = 1.3;
        rr(ctx, -3, -13.6, 21, 4.4, 2.2); ctx.fill(); ctx.stroke();
        if (lvl >= 3) {
          ctx.fillStyle = '#ec4899';
          rr(ctx, -8, -9.4, 7, 18.8, 3); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#fde68a';
          for (var tp = 0; tp < 3; tp++) { ctx.beginPath(); ctx.arc(-4.5, -5 + tp * 5, 1.8, 0, TAU); ctx.fill(); }
          ctx.fillStyle = '#ec4899';
          rr(ctx, 14, -9.4, 6.4, 18.8, 3); ctx.fill(); ctx.stroke();
        }
      } else if (t.type === 'laser') {
        // Lv2: 집속 코일 링 · Lv3: 부유 고리 + 이중 렌즈
        ctx.strokeStyle = 'rgba(165,243,252,.9)'; ctx.lineWidth = 2;
        rr(ctx, -5, -8.4, 13, 2.6, 1.3); ctx.stroke();
        rr(ctx, -5, 5.8, 13, 2.6, 1.3); ctx.stroke();
        if (lvl >= 3) {
          var orbA = time * 3.2 + seed;
          ctx.strokeStyle = 'rgba(125,243,255,.75)'; ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.ellipse(0, -4, 16 + Math.sin(orbA) * 1.5, 6, orbA * 0.25, 0, TAU); ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(Math.cos(orbA) * 16, -4 + Math.sin(orbA) * 6, 2.2, 0, TAU); ctx.fill();
          ctx.fillStyle = 'rgba(125,243,255,.9)';
          ctx.beginPath(); ctx.arc(12, -2.4, 2.6, 0, TAU); ctx.fill();
        }
      } else if (t.type === 'sam') {
        // Lv2: 대형 레이더 접시 · Lv3: 추가 발사관 + 금빛 코어
        ctx.fillStyle = '#e2e8f0';
        ctx.strokeStyle = '#422006'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.ellipse(-10, -13, 8, 3.6, -0.4, 0, TAU); ctx.fill(); ctx.stroke();
        if (lvl >= 3) {
          ctx.strokeStyle = '#b45309'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(-10, -12); ctx.lineTo(-10, -7); ctx.stroke();
          // 여분 유도탄 2발 (양옆)
          ctx.fillStyle = '#f8fafc';
          rr(ctx, -15, -2.4, 20, 3.6, 1.8); ctx.fill();
          ctx.strokeStyle = '#334155'; ctx.lineWidth = 1; ctx.stroke();
          ctx.fillStyle = '#ef4444';
          ctx.beginPath(); ctx.moveTo(5, -2.4); ctx.lineTo(10, -0.6); ctx.lineTo(5, 1.2); ctx.closePath(); ctx.fill();
        }
      }
      ctx.restore();

      /* ── 2026-12-23 td3: Lv.4 중장갑·트윈 확장 / Lv.5 골드·시안·크림슨 에픽 풀장착 ── */
      if (lvl >= 4) {
        ctx.save();
        ctx.rotate(t.angle || 0);
        var epic = lvl >= 5;
        var trim = epic ? '#ffd166' : '#cbd5e1';
        if (t.type === 'infantry') {
          // Lv4: 강화 방패·전술 조준기 / Lv5: 골드 투구 깃·크림슨 스카프·시안 바이저·3연장 소총
          ctx.fillStyle = epic ? '#b91c1c' : '#475569';
          rr(ctx, -2, -10.4, 9, 3.4, 1.7); ctx.fill();
          ctx.fillStyle = trim; ctx.strokeStyle = '#14210a'; ctx.lineWidth = 1.2;
          rr(ctx, -13, -3, 6.5, 10, 2.4); ctx.fill(); ctx.stroke();
          if (epic) {
            ctx.fillStyle = '#ffd166'; ctx.strokeStyle = '#7c5a10'; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(-2, -19.5); ctx.lineTo(0, -25); ctx.lineTo(3, -19); ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#22d3ee';
            rr(ctx, -3.4, -13.8, 7, 2.4, 1.2); ctx.fill();
            var rcI5 = recoil * 2.2;
            ctx.fillStyle = '#f8fafc';
            rr(ctx, 1 - rcI5, 5.4, 22, 3.2, 1.6); ctx.fill();
            ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1; ctx.stroke();
            ctx.fillStyle = '#ef4444';
            rr(ctx, 22 - rcI5, 4.8, 5, 4.4, 1.4); ctx.fill();
          }
        } else if (t.type === 'atgm') {
          var rcA5 = recoil * 5;
          if (!epic) {
            // Lv4: 4연장 발사관
            ctx.fillStyle = '#4b5563';
            rr(ctx, -8 - rcA5, 6.4, 30, 5, 2); ctx.fill(); ctx.strokeStyle = '#0b1120'; ctx.lineWidth = 1.4; ctx.stroke();
          } else {
            // Lv5: 골드 프레임 4연장 + 시안 표적 레이저 + 크림슨 탄두
            ctx.fillStyle = '#ffd166';
            rr(ctx, -12 - rcA5, -12.4, 38, 24.8, 5); ctx.fill();
            ctx.strokeStyle = '#7c5a10'; ctx.lineWidth = 1.4; ctx.stroke();
            ctx.fillStyle = '#374151';
            rr(ctx, -10 - rcA5, -10.4, 34, 7.2, 2.6); ctx.fill();
            rr(ctx, -10 - rcA5, 3.2, 34, 7.2, 2.6); ctx.fill();
            ctx.strokeStyle = '#0b1120'; ctx.lineWidth = 1.2; ctx.stroke();
            ctx.fillStyle = '#ef4444';
            ctx.beginPath(); ctx.moveTo(25 - rcA5, -10.4); ctx.lineTo(33 - rcA5, -6.8); ctx.lineTo(25 - rcA5, -3.2); ctx.closePath(); ctx.fill();
            ctx.beginPath(); ctx.moveTo(25 - rcA5, 3.2); ctx.lineTo(33 - rcA5, 6.8); ctx.lineTo(25 - rcA5, 10.4); ctx.closePath(); ctx.fill();
            ctx.strokeStyle = 'rgba(103,232,249,.9)'; ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.moveTo(12 - rcA5, -9); ctx.lineTo(44 - rcA5, 0); ctx.lineTo(12 - rcA5, 9); ctx.stroke();
          }
        } else if (t.type === 'tank') {
          var rcT5 = recoil * 4.5;
          // Lv4: 반응장갑 스커트·연막 발사기 / Lv5: 골드 장갑 + 4연장 레일건 + 시안 코어
          ctx.fillStyle = epic ? '#ffd166' : '#7dd3fc';
          ctx.strokeStyle = '#0c2a44'; ctx.lineWidth = 1.3;
          rr(ctx, -16, -13.4, 30, 3.6, 1.6); ctx.fill(); ctx.stroke();
          rr(ctx, -16, 9.8, 30, 3.6, 1.6); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#334155';
          rr(ctx, -15, -10, 6, 3.4, 1.4); ctx.fill();
          rr(ctx, -15, 6.6, 6, 3.4, 1.4); ctx.fill();
          if (epic) {
            ctx.fillStyle = '#1e293b';
            rr(ctx, 4 - rcT5, -7.8, 28, 3.6, 1.8); ctx.fill();
            rr(ctx, 4 - rcT5, 4.2, 28, 3.6, 1.8); ctx.fill();
            ctx.fillStyle = '#dc2626';
            rr(ctx, 30 - rcT5, -8.4, 4, 4.8, 1.4); ctx.fill();
            rr(ctx, 30 - rcT5, 3.6, 4, 4.8, 1.4); ctx.fill();
            ctx.strokeStyle = 'rgba(103,232,249,.95)'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(0, 0, 12, 0, TAU); ctx.stroke();
            ctx.fillStyle = 'rgba(103,232,249,.35)';
            ctx.beginPath(); ctx.arc(0, 0, 5.4, 0, TAU); ctx.fill();
          }
        } else if (t.type === 'artillery') {
          var rcR5 = recoil * 6;
          ctx.fillStyle = epic ? '#ffd166' : '#c4b5fd';
          ctx.strokeStyle = '#2b1658'; ctx.lineWidth = 1.2;
          rr(ctx, -17, -12.4, 11, 4.2, 2); ctx.fill(); ctx.stroke();
          rr(ctx, 4, -12.4, 11, 4.2, 2); ctx.fill(); ctx.stroke();
          if (!epic) {
            // Lv4: 3연장 장포신
            ctx.fillStyle = '#ddd6fe';
            rr(ctx, 3 - rcR5, 4.6, 36, 4.4, 2); ctx.fill(); ctx.strokeStyle = '#2b1658'; ctx.lineWidth = 1.4; ctx.stroke();
            ctx.fillStyle = '#4c1d95';
            rr(ctx, 36 - rcR5, 2.6, 6, 8.4, 2); ctx.fill();
          } else {
            // Lv5: 골드 밴드 쌍포신 + 시안 플라즈마 탄 + 크림슨 포구
            ctx.fillStyle = '#e9d5ff';
            rr(ctx, 3 - rcR5, -9.4, 40, 5, 2.4); ctx.fill();
            rr(ctx, 3 - rcR5, 4.4, 40, 5, 2.4); ctx.fill();
            ctx.strokeStyle = '#2b1658'; ctx.lineWidth = 1.6; ctx.stroke();
            ctx.fillStyle = '#ffd166';
            rr(ctx, 18 - rcR5, -10, 5, 20, 2); ctx.fill();
            ctx.fillStyle = '#dc2626';
            rr(ctx, 40 - rcR5, -10.4, 5.4, 7.4, 2); ctx.fill();
            rr(ctx, 40 - rcR5, 3, 5.4, 7.4, 2); ctx.fill();
            ctx.fillStyle = 'rgba(103,232,249,.9)';
            ctx.beginPath(); ctx.arc(44 - rcR5, 0, 3.4, 0, TAU); ctx.fill();
          }
        } else if (t.type === 'mlrs') {
          if (!epic) {
            // Lv4: 4×4 확장 발사 포드
            ctx.fillStyle = '#f472b6';
            rr(ctx, -3, -13.4, 22, 3.2, 1.6); ctx.fill(); ctx.strokeStyle = '#500724'; ctx.lineWidth = 1.2; ctx.stroke();
            rr(ctx, -3, 10.2, 22, 3.2, 1.6); ctx.fill(); ctx.stroke();
          } else {
            // Lv5: 골드 프레임 4×4 포드 + 크림슨 탄두 + 시안 유도핀
            ctx.fillStyle = '#ffd166';
            rr(ctx, -6, -13.6, 28, 27.2, 4); ctx.fill(); ctx.strokeStyle = '#7c5a10'; ctx.lineWidth = 1.4; ctx.stroke();
            ctx.fillStyle = '#1f1124';
            for (var qx = 0; qx < 4; qx++) { for (var qy = 0; qy < 4; qy++) { ctx.beginPath(); ctx.arc(0 + qx * 4.4, -9 + qy * 6, 1.5, 0, TAU); ctx.fill(); } }
            ctx.fillStyle = '#dc2626';
            for (var qy2 = 0; qy2 < 4; qy2++) { ctx.beginPath(); ctx.arc(22, -9 + qy2 * 6, 1.8, 0, TAU); ctx.fill(); }
            ctx.fillStyle = 'rgba(103,232,249,.85)';
            rr(ctx, -12, -8, 5, 16, 2); ctx.fill();
          }
        } else if (t.type === 'laser') {
          // Lv4: 3중 집속 링·방열판 / Lv5: 골드 케이지·회전 프리즘·크림슨 플라즈마 코어
          ctx.strokeStyle = epic ? 'rgba(103,232,249,.95)' : 'rgba(165,243,252,.9)';
          ctx.lineWidth = 2;
          rr(ctx, -5.5, -10.4, 14, 2.4, 1.2); ctx.stroke();
          rr(ctx, -5.5, 8, 14, 2.4, 1.2); ctx.stroke();
          ctx.fillStyle = epic ? '#ffd166' : '#38bdf8';
          rr(ctx, -11.4, -8, 2.2, 6, 1); ctx.fill();
          rr(ctx, -11.4, 2, 2.2, 6, 1); ctx.fill();
          if (epic) {
            var eo = time * 2.4 + seed;
            ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.ellipse(0, 3, 15, 12.4, 0, 0, TAU); ctx.stroke();
            ctx.fillStyle = '#67e8f9';
            ctx.beginPath(); ctx.arc(Math.cos(eo) * 15, 3 + Math.sin(eo) * 12.4, 2.6, 0, TAU); ctx.fill();
            ctx.fillStyle = '#f43f5e';
            ctx.beginPath(); ctx.arc(Math.cos(eo + Math.PI) * 15, 3 + Math.sin(eo + Math.PI) * 12.4, 2.2, 0, TAU); ctx.fill();
            ctx.fillStyle = 'rgba(244,63,94,.85)';
            ctx.beginPath(); ctx.moveTo(0, -27); ctx.lineTo(4.4, -20); ctx.lineTo(0, -15); ctx.lineTo(-4.4, -20); ctx.closePath(); ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1; ctx.stroke();
          }
        } else if (t.type === 'sam') {
          // Lv4: 대형 레이더·추가 발사관 / Lv5: 골드 VLS 배터리·시안 레이더 스윕·크림슨 탄두
          ctx.fillStyle = epic ? '#ffd166' : '#fde047';
          rr(ctx, -14, -11, 14, 10, 3); ctx.fill(); ctx.strokeStyle = '#422006'; ctx.lineWidth = 1.3; ctx.stroke();
          if (epic) {
            ctx.fillStyle = '#1e293b';
            rr(ctx, -4, -11.4, 12, 22.8, 2.4); ctx.fill(); ctx.strokeStyle = '#7c5a10'; ctx.lineWidth = 1.4; ctx.stroke();
            for (var mi5 = 0; mi5 < 3; mi5++) {
              var my5 = -9 + mi5 * 9;
              ctx.fillStyle = '#f8fafc'; rr(ctx, 6, my5 - 2.4, 26, 4.8, 2.2); ctx.fill();
              ctx.strokeStyle = '#334155'; ctx.lineWidth = 1.1; ctx.stroke();
              ctx.fillStyle = '#dc2626';
              ctx.beginPath(); ctx.moveTo(32, my5 - 2.4); ctx.lineTo(39, my5); ctx.lineTo(32, my5 + 2.4); ctx.closePath(); ctx.fill();
              ctx.fillStyle = 'rgba(103,232,249,.85)';
              rr(ctx, 8, my5 - 1.8, 3, 1.6, 0.8); ctx.fill();
            }
            ctx.strokeStyle = 'rgba(103,232,249,.8)'; ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.arc(-7, -6, 7, time * 2.2, time * 2.2 + 2.2); ctx.stroke();
          }
        }
        ctx.restore();
      }

      // Lv3~5 네온 코어 (받침대 중앙 발광, 단계별 확대)
      if (lvl >= 3) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        var coreP = 0.55 + 0.45 * Math.sin(time * 5 + seed);
        var coreR = 13 + (lvl - 3) * 2.6;
        var cgr = ctx.createRadialGradient(0, 3, 1, 0, 3, coreR);
        cgr.addColorStop(0, 'rgba(255,255,255,' + (0.9 * coreP).toFixed(2) + ')');
        cgr.addColorStop(0.5, lvl >= 5 ? '#ffd166' : def.light);
        cgr.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = cgr;
        ctx.beginPath(); ctx.arc(0, 3, coreR, 0, TAU); ctx.fill();
        ctx.restore();
      }
      // 레벨 별 배지 (Lv2 ★ / Lv3 ★★ / Lv4 ★★★ / Lv5 ★★★★)
      ctx.save();
      ctx.translate(0, -28 - (lvl >= 4 ? 1 : 0));
      ctx.fillStyle = lvl >= 4 ? '#ffd166' : lvl >= 3 ? '#ffe08a' : '#e3ecff';
      ctx.strokeStyle = lvl >= 5 ? '#7c2d12' : '#14204a'; ctx.lineWidth = lvl >= 5 ? 1.4 : 1.2;
      var stars = lvl >= 2 ? lvl - 1 : 0;
      var starGap = stars >= 4 ? 7.2 : 8.4;
      var starR = stars >= 4 ? 3.5 : 4.2;
      for (var stv = 0; stv < stars; stv++) {
        var ox = (stv - (stars - 1) / 2) * starGap;
        ctx.beginPath();
        for (var sti = 0; sti < 10; sti++) {
          var sa = -Math.PI / 2 + sti * Math.PI / 5;
          var sr2 = sti % 2 === 0 ? starR : starR * 0.45;
          var px2 = ox + Math.cos(sa) * sr2, py2 = Math.sin(sa) * sr2;
          if (sti === 0) ctx.moveTo(px2, py2); else ctx.lineTo(px2, py2);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }

    ctx.restore();
  }

  /* ── 적군 그리기 (외계 생체 괴물 군단 — 2026-12-20 4차 개편) ───────────────── */
  function drawHpBar(ctx, e) {
    var air = ENEMY_TYPES[e.type].air;
    var boss = e.type === 'boss';
    var w = Math.max(26, e.r * 2 + 8), h = boss ? 7 : 5;
    var x = e.x - w / 2, y = air ? e.y - e.r - 30 : e.y - e.r - 15;
    var rad = h / 2;
    ctx.save();
    // 2026-12-23 td2: 라운드(알약형) 체력바 — 베벨·광택·보스 금장 테두리
    ctx.fillStyle = 'rgba(5,9,22,.9)';
    rr(ctx, x - 2, y - 2, w + 4, h + 4, rad + 2); ctx.fill();
    ctx.strokeStyle = boss ? 'rgba(255,214,102,.95)' : 'rgba(255,255,255,.5)';
    ctx.lineWidth = boss ? 1.4 : 1; ctx.stroke();
    var ratio = clamp(e.hp / e.maxHp, 0, 1);
    var sh = clamp((e.hpShown !== undefined ? e.hpShown : e.hp) / e.maxHp, 0, 1);
    ctx.save();
    rr(ctx, x, y, w, h, rad); ctx.clip();
    if (sh > ratio + 0.004) { ctx.fillStyle = 'rgba(255,110,100,.9)'; ctx.fillRect(x, y, w * sh, h); }
    if (ratio > 0.001) {
      ctx.fillStyle = ratio > 0.5 ? '#4ade80' : ratio > 0.25 ? '#facc15' : '#f87171';
      ctx.fillRect(x, y, Math.max(rad * 2, w * ratio), h);
      ctx.fillStyle = 'rgba(255,255,255,.36)';
      rr(ctx, x + 1.2, y + 0.8, Math.max(1.5, w * ratio - 2.4), h * 0.36, h * 0.18); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.16)';
      ctx.fillRect(x, y + h * 0.72, w * ratio, h * 0.28);
    }
    ctx.restore();
    if (boss || e.type === 'golem' || e.type === 'brute') {
      ctx.strokeStyle = 'rgba(5,9,22,.55)'; ctx.lineWidth = 1;
      var segs = boss ? 10 : 5;
      for (var sg = 1; sg < segs; sg++) {
        var sx = x + w * sg / segs;
        ctx.beginPath(); ctx.moveTo(sx, y + 1); ctx.lineTo(sx, y + h - 1); ctx.stroke();
      }
    }
    if (boss) {
      var ba = 0.35 + 0.35 * Math.abs(Math.sin((e.id || 0) + e.dist * 0.05));
      ctx.strokeStyle = 'rgba(190,242,100,' + ba.toFixed(2) + ')';
      ctx.lineWidth = 2.2;
      rr(ctx, x - 4, y - 4, w + 8, h + 8, rad + 4); ctx.stroke();
    }
    ctx.restore();
  }
  function drawEnemy(ctx, e, simTime) {
    var time = simTime || 0;
    var def = ENEMY_TYPES[e.type];
    var hit = e.hitFlash > 0;
    var air = !!def.air;
    var seed = e.id * 1.73;

    // 바닥 그림자
    ctx.save();
    ctx.fillStyle = 'rgba(22,58,26,.25)';
    if (air) { ctx.beginPath(); ctx.ellipse(e.x + 2, e.y + 13, e.r * 0.78, e.r * 0.3, 0, 0, TAU); ctx.fill(); }
    else { ctx.beginPath(); ctx.ellipse(e.x + 2, e.y + e.r * 0.72, e.r * 1.02, e.r * 0.42, 0, 0, TAU); ctx.fill(); }
    ctx.restore();

    // 2026-12-23 td2: 보스 전용 지면 오라 링 (맥박)
    if (e.type === 'boss') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var bo = 0.5 + 0.5 * Math.sin(time * 4 + seed);
      ctx.strokeStyle = 'rgba(190,242,100,' + (0.3 + 0.32 * bo).toFixed(2) + ')';
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.ellipse(e.x, e.y + e.r * 0.62, e.r * (1.25 + bo * 0.16), e.r * (0.55 + bo * 0.08), 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,170,90,' + (0.18 + 0.2 * (1 - bo)).toFixed(2) + ')';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(e.x, e.y + e.r * 0.62, e.r * (0.95 + (1 - bo) * 0.2), e.r * (0.42 + (1 - bo) * 0.1), 0, 0, TAU); ctx.stroke();
      ctx.restore();
    }

    // 2026-12-23 td2: 실루엣 아웃라인 — 밝은 잔디 위에서 적이 또렷하게 뜨도록 어두운 외곽 헤일로
    ctx.save();
    ctx.translate(e.x, e.y - (air ? 14 : 0) - (air ? Math.sin(time * 5 + seed) * 2.3 : 0));
    ctx.rotate(e.angle || 0);
    var outS = (e.type === 'boss') ? 1.18 : 1;
    ctx.fillStyle = 'rgba(12,26,10,.42)';
    ctx.beginPath(); ctx.ellipse(0, 0, e.r * 1.12 * outS + 1.6, e.r * 0.95 * outS + 1.6, 0, 0, TAU); ctx.fill();
    ctx.restore();

    ctx.save();
    if (e.type === 'slime') {
      /* ── 갈퀴충 (경장갑 빠른 벌레형 — 저그 개체 오마주): 3쌍 기어 다니는 다리 + 두 낫갈퀴 + 꼬리 ── */
      var ph = time * 17 + seed;
      ctx.translate(e.x, e.y);
      ctx.rotate(e.angle || 0);
      // 기어 다니는 다리 3쌍
      ctx.strokeStyle = hit ? '#ffffff' : '#34177a'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (var s = -1; s <= 1; s += 2) {
        for (var li = 0; li < 3; li++) {
          var lx = -6 + li * 6;
          var swing = Math.sin(ph + li * 2.1 + (s > 0 ? 0 : Math.PI)) * 4.8;
          ctx.beginPath();
          ctx.moveTo(lx, s * 4.4);
          ctx.lineTo(lx + swing * 0.45, s * 9.4);
          ctx.lineTo(lx + swing, s * 13.2);
          ctx.stroke();
        }
      }
      // 꼬리 (흔들리는 채찍꼬리)
      var tw = Math.sin(ph * 0.62) * 5;
      ctx.strokeStyle = hit ? '#ffffff' : '#7c3aed'; ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.quadraticCurveTo(-14, tw * 0.6, -19.5, tw - 1.5);
      ctx.stroke();
      ctx.fillStyle = hit ? '#ffffff' : '#2e1065';
      ctx.beginPath(); ctx.arc(-19.5, tw - 1.5, 2.2, 0, TAU); ctx.fill();
      // 마디진 갑각 몸통
      var cg = ctx.createLinearGradient(0, -8, 0, 8);
      cg.addColorStop(0, hit ? '#ffffff' : '#d9ccff');
      cg.addColorStop(0.45, hit ? '#ffffff' : '#8b5cf6');
      cg.addColorStop(1, hit ? '#ffffff' : '#3b0764');
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.ellipse(-1, 0, 10, 6.9, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#1b0a38'; ctx.lineWidth = 1.7; ctx.stroke();
      ctx.strokeStyle = 'rgba(27,10,56,.5)'; ctx.lineWidth = 1.2;
      for (var ri = -1; ri <= 1; ri++) {
        ctx.beginPath(); ctx.moveTo(ri * 4 - 1, -5.6); ctx.quadraticCurveTo(ri * 4 + 1.5, 0, ri * 4 - 1, 5.6); ctx.stroke();
      }
      // 앞 갈퀴 낫발톱 2개 (휘두르는 모션)
      var clawSwing = Math.sin(ph * 1.15) * 0.4;
      for (var cs = -1; cs <= 1; cs += 2) {
        ctx.save();
        ctx.translate(6.2, cs * 3.8);
        ctx.rotate(cs * (0.5 + clawSwing));
        ctx.fillStyle = hit ? '#ffffff' : '#f3ecd2';
        ctx.beginPath();
        ctx.moveTo(0, -2.2);
        ctx.quadraticCurveTo(10, -4.6, 15.5, 1.8);
        ctx.quadraticCurveTo(8, 0.4, 0, 2.6);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#4c3d1c'; ctx.lineWidth = 1.3; ctx.stroke();
        ctx.restore();
      }
      // 머리 + 산성 초록 눈
      ctx.fillStyle = hit ? '#ffffff' : '#6d28d9';
      ctx.beginPath(); ctx.ellipse(6.6, 0, 4.7, 4.1, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#1b0a38'; ctx.lineWidth = 1.4; ctx.stroke();
      var pul = 0.62 + 0.38 * Math.sin(time * 8 + seed);
      ctx.fillStyle = 'rgba(190,242,100,' + pul.toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(8.2, -1.7, 1.55, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(8.2, 1.7, 1.55, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath(); ctx.arc(8.5, -1.9, 0.6, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(8.5, 1.5, 0.6, 0, TAU); ctx.fill();
      // 입 턱
      ctx.strokeStyle = '#1b0a38'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(10.2, -1.6); ctx.lineTo(12.6, 0); ctx.lineTo(10.2, 1.6); ctx.stroke();
    } else if (e.type === 'mutant') {
      /* ── 낫날충 (사마귀형 칼날 약충): 가느다란 산성 몸통 + 초승달 낫 앞다리 ── */
      var ph2 = time * 20 + seed;
      ctx.translate(e.x, e.y);
      ctx.rotate(e.angle || 0);
      // 다리 3쌍
      ctx.strokeStyle = hit ? '#ffffff' : '#2f4a0f'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (var s2 = -1; s2 <= 1; s2 += 2) {
        for (var li2 = 0; li2 < 3; li2++) {
          var lx2 = -5 + li2 * 5;
          var sw2 = Math.sin(ph2 + li2 * 2.0 + (s2 > 0 ? 0 : Math.PI)) * 4.4;
          ctx.beginPath();
          ctx.moveTo(lx2, s2 * 3.2);
          ctx.lineTo(lx2 + sw2 * 0.4, s2 * 8.2);
          ctx.lineTo(lx2 + sw2, s2 * 11.6);
          ctx.stroke();
        }
      }
      // 꼬리 두 갈래
      var tw2 = Math.sin(ph2 * 0.7) * 3;
      ctx.strokeStyle = hit ? '#ffffff' : '#4d7c0f'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(-8, 0); ctx.quadraticCurveTo(-13, tw2 * 0.5, -16, tw2 - 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-8, 0); ctx.quadraticCurveTo(-13, tw2 * 0.5, -16, tw2 + 2); ctx.stroke();
      // 날개 덮개 (등)
      ctx.fillStyle = hit ? '#ffffff' : '#4d7c0f';
      ctx.beginPath(); ctx.ellipse(-3.4, 0, 7.2, 3.4, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#1a2e05'; ctx.lineWidth = 1.1; ctx.stroke();
      ctx.strokeStyle = 'rgba(217,249,157,.6)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-8.5, 0); ctx.lineTo(2, 0); ctx.stroke();
      // 산성 초록 몸통
      var sg2 = ctx.createLinearGradient(0, -6, 0, 6);
      sg2.addColorStop(0, hit ? '#ffffff' : '#ecfccb');
      sg2.addColorStop(0.45, hit ? '#ffffff' : '#a3e635');
      sg2.addColorStop(1, hit ? '#ffffff' : '#365314');
      ctx.fillStyle = sg2;
      ctx.beginPath(); ctx.ellipse(0.5, 0, 8.6, 4.4, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#1a2e05'; ctx.lineWidth = 1.6; ctx.stroke();
      // 머리 (삼각형) + 붉은 눈
      ctx.fillStyle = hit ? '#ffffff' : '#65a30d';
      ctx.beginPath(); ctx.moveTo(7.5, -3.6); ctx.lineTo(12.4, 0); ctx.lineTo(7.5, 3.6); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#1a2e05'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath(); ctx.arc(9.6, -1.6, 1.3, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(9.6, 1.6, 1.3, 0, TAU); ctx.fill();
      // 초승달 낫 앞다리 2개
      var blSwing = Math.sin(ph2 * 1.1) * 0.45;
      for (var bs2 = -1; bs2 <= 1; bs2 += 2) {
        ctx.save();
        ctx.translate(4.8, bs2 * 3.2);
        ctx.rotate(bs2 * (0.7 + blSwing));
        ctx.fillStyle = hit ? '#ffffff' : '#f7f3dc';
        ctx.beginPath();
        ctx.moveTo(0, -1.8);
        ctx.quadraticCurveTo(12, -6.4, 18, 1.6);
        ctx.quadraticCurveTo(10, -1.2, 0, 2.4);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#3f3417'; ctx.lineWidth = 1.3; ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(2, -0.6); ctx.quadraticCurveTo(11, -4.4, 16.4, 0.6); ctx.stroke();
        ctx.restore();
      }
    } else if (e.type === 'bat') {
      /* ── 독침 비룡 (박쥐 날개 생체 비행형 — 뮤탈 오마주): 가죽 날개박쥐 + 꼬리 독침 ── */
      var hov = Math.sin(time * 5 + seed) * 2.3;
      var flap = Math.sin(time * 18 + seed);
      ctx.translate(e.x, e.y - 14 + hov);
      ctx.rotate(e.angle || 0);
      // 가죽 박쥐 날개 2장
      for (var ws = -1; ws <= 1; ws += 2) {
        ctx.save();
        ctx.scale(1, ws);
        var wg = ctx.createLinearGradient(0, 0, 18, 0);
        wg.addColorStop(0, hit ? '#ffffff' : '#6366f1');
        wg.addColorStop(1, hit ? '#ffffff' : '#312e81');
        ctx.fillStyle = wg;
        ctx.beginPath();
        ctx.moveTo(2.5, 2.4);
        ctx.quadraticCurveTo(5, 9 + flap * 4, 15.5, 12 + flap * 4.5);
        ctx.quadraticCurveTo(13, 6.5 + flap * 1.5, 12.4, 3.2 + flap * 1.6);
        ctx.quadraticCurveTo(8.6, 5.2 + flap, 6.6, 2.4);
        ctx.quadraticCurveTo(4.5, 4, 2.5, 2.4);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#1e1b4b'; ctx.lineWidth = 1.5; ctx.stroke();
        // 날개 뼈대
        ctx.strokeStyle = 'rgba(220,228,255,.65)'; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.moveTo(3, 2.8); ctx.lineTo(14.6, 10.6 + flap * 4);
        ctx.moveTo(4, 2.8); ctx.lineTo(11.8, 3.6 + flap * 1.4);
        ctx.moveTo(4.2, 2.8); ctx.lineTo(7.2, 5 + flap * 0.6);
        ctx.stroke();
        // 날개 발톱
        ctx.fillStyle = '#e7dcc0';
        ctx.beginPath(); ctx.moveTo(14.6, 10.8 + flap * 4); ctx.lineTo(17.4, 13.2 + flap * 4.4); ctx.lineTo(15.6, 10.2 + flap * 4); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      // 꼬리 독침 (뒤로)
      var stW = Math.sin(time * 6 + seed) * 2;
      ctx.strokeStyle = hit ? '#ffffff' : '#4c1d95'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-6, 0); ctx.quadraticCurveTo(-11, stW, -14.5, stW * 0.6); ctx.stroke();
      ctx.fillStyle = hit ? '#ffffff' : '#e7dcc0';
      ctx.beginPath(); ctx.moveTo(-13, stW * 0.6 - 2.4); ctx.lineTo(-18.5, stW * 0.6); ctx.lineTo(-13, stW * 0.6 + 2.4); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#3f3417'; ctx.lineWidth = 1; ctx.stroke();
      // 독낭 (초록 발광)
      var vp = 0.55 + 0.45 * Math.sin(time * 7 + seed);
      var vg = ctx.createRadialGradient(-5.5, 0, 0.5, -5.5, 0, 6.4);
      vg.addColorStop(0, 'rgba(217,249,157,' + (0.95 * vp).toFixed(2) + ')');
      vg.addColorStop(0.5, 'rgba(132,204,22,' + (0.65 * vp).toFixed(2) + ')');
      vg.addColorStop(1, 'rgba(54,83,20,0)');
      ctx.fillStyle = vg;
      ctx.beginPath(); ctx.arc(-5.5, 0, 6.4, 0, TAU); ctx.fill();
      // 몸통
      var bg3 = ctx.createLinearGradient(0, -7, 0, 7);
      bg3.addColorStop(0, hit ? '#ffffff' : '#e0e7ff');
      bg3.addColorStop(0.45, hit ? '#ffffff' : '#818cf8');
      bg3.addColorStop(1, hit ? '#ffffff' : '#312e81');
      ctx.fillStyle = bg3;
      ctx.beginPath(); ctx.ellipse(0, 0, 6.8, 5.2, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#1e1b4b'; ctx.lineWidth = 1.6; ctx.stroke();
      // 머리 귀 + 노란 눈 + 송곳니
      ctx.fillStyle = hit ? '#ffffff' : '#6366f1';
      ctx.beginPath(); ctx.moveTo(4.4, -4.2); ctx.lineTo(7.4, -7); ctx.lineTo(7, -2.8); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(4.4, 4.2); ctx.lineTo(7.4, 7); ctx.lineTo(7, 2.8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(4.4, -1.8, 1.7, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(4.4, 1.8, 1.7, 0, TAU); ctx.fill();
      ctx.fillStyle = '#1e1b4b';
      ctx.beginPath(); ctx.arc(4.8, -1.8, 0.75, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(4.8, 1.8, 0.75, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff7ed';
      ctx.beginPath(); ctx.moveTo(6.6, -1.5); ctx.lineTo(9.4, 0); ctx.lineTo(6.6, 1.5); ctx.closePath(); ctx.fill();
    } else if (e.type === 'brute') {
      /* ── 가시 갑충 (히드라·바퀴형): 등껍질 갑각 + 가시 + 산성 발광 낭 + 낫 팔 ── */
      var ph3 = time * 10 + seed;
      ctx.translate(e.x, e.y);
      ctx.rotate(e.angle || 0);
      // 기어가는 갑각 다리 3쌍
      ctx.strokeStyle = hit ? '#ffffff' : '#5c2408'; ctx.lineWidth = 3.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (var s3 = -1; s3 <= 1; s3 += 2) {
        for (var li3 = 0; li3 < 3; li3++) {
          var lx3 = -8 + li3 * 8;
          var sw3 = Math.sin(ph3 + li3 * 2.2 + (s3 > 0 ? 0 : Math.PI)) * 4.6;
          ctx.beginPath();
          ctx.moveTo(lx3, s3 * 7);
          ctx.lineTo(lx3 + sw3 * 0.4, s3 * 13);
          ctx.lineTo(lx3 + sw3, s3 * 17);
          ctx.stroke();
        }
      }
      // 뱀처럼 흔들리는 꼬리 (마디 3개)
      var tw3 = Math.sin(ph3 * 0.8) * 4.5;
      ctx.fillStyle = hit ? '#ffffff' : '#7c2d12';
      for (var tl = 0; tl < 3; tl++) {
        ctx.beginPath();
        ctx.ellipse(-12 - tl * 4.4, tw3 * (tl + 1) * 0.28, 3.6 - tl * 0.6, 3.2 - tl * 0.5, 0, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = '#3d1105'; ctx.lineWidth = 1.2; ctx.stroke();
      }
      // 등껍질 갑각 (뒤→앞 3겹)
      var plates = [[-6.5, 0, 8.4, 10.4, '#c2410c'], [0.5, 0, 9.4, 12.2, '#ea580c'], [7, 0, 5.4, 7.6, '#fb923c']];
      for (var pl = 0; pl < plates.length; pl++) {
        var pxx = plates[pl][0], pyy = plates[pl][1], prx = plates[pl][2], pry = plates[pl][3];
        var pg3 = ctx.createLinearGradient(pxx, pyy - pry, pxx, pyy + pry);
        pg3.addColorStop(0, hit ? '#ffffff' : '#ffe1bd');
        pg3.addColorStop(0.45, hit ? '#ffffff' : plates[pl][4]);
        pg3.addColorStop(1, hit ? '#ffffff' : '#5c2408');
        ctx.fillStyle = pg3;
        ctx.beginPath(); ctx.ellipse(pxx, pyy, prx, pry, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#3d1105'; ctx.lineWidth = 1.8; ctx.stroke();
        // 갑각 하이라이트
        ctx.strokeStyle = 'rgba(255,236,200,.5)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.ellipse(pxx - 0.8, pyy - 0.8, prx * 0.6, pry * 0.62, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      }
      // 등 가시 (양옆으로 뻗은 뼈 가시)
      ctx.fillStyle = hit ? '#ffffff' : '#f3ecd2';
      for (var sp = -1; sp <= 1; sp++) {
        for (var sd = -1; sd <= 1; sd += 2) {
          var sx3 = sp * 6 - 1, sy3 = sd * 8.6;
          ctx.beginPath();
          ctx.moveTo(sx3 - 2.6, sy3 - sd * 1.6);
          ctx.lineTo(sx3 + 0.4, sy3 + sd * (7.5 + Math.abs(sp) * -1.6));
          ctx.lineTo(sx3 + 2.8, sy3 - sd * 1.2);
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = '#5c4a24'; ctx.lineWidth = 1.1; ctx.stroke();
        }
      }
      // 산성 발광 낭 2개 (등 위에서 맥박)
      var ap3 = 0.55 + 0.45 * Math.sin(time * 6 + seed);
      for (var ac3 = 0; ac3 < 2; ac3++) {
        var acx = -4 + ac3 * 7.5, acy = 0;
        var ag3 = ctx.createRadialGradient(acx, acy, 0.4, acx, acy, 6.6);
        ag3.addColorStop(0, 'rgba(236,252,203,' + (0.95 * ap3).toFixed(2) + ')');
        ag3.addColorStop(0.45, 'rgba(163,230,53,' + (0.75 * ap3).toFixed(2) + ')');
        ag3.addColorStop(1, 'rgba(77,124,15,0)');
        ctx.fillStyle = ag3;
        ctx.beginPath(); ctx.arc(acx, acy, 6.6, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(190,242,100,' + (0.85 * ap3).toFixed(2) + ')';
        ctx.beginPath(); ctx.ellipse(acx, acy, 2.8, 3.4, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(54,83,20,.9)'; ctx.lineWidth = 1.1; ctx.stroke();
      }
      // 앞 낫 팔 2개
      var armSw = Math.sin(ph3 * 1.1) * 0.3;
      for (var ar3 = -1; ar3 <= 1; ar3 += 2) {
        ctx.save();
        ctx.translate(8, ar3 * 7.6);
        ctx.rotate(ar3 * (0.55 + armSw));
        ctx.fillStyle = hit ? '#ffffff' : '#f3ecd2';
        ctx.beginPath();
        ctx.moveTo(0, -2.6);
        ctx.quadraticCurveTo(10.5, -5.2, 16, 1.8);
        ctx.quadraticCurveTo(9, -0.4, 0, 2.8);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#5c4a24'; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.restore();
      }
      // 머리 + 4개의 초록 눈 + 턱
      ctx.fillStyle = hit ? '#ffffff' : '#9a3412';
      ctx.beginPath(); ctx.ellipse(10.6, 0, 4.8, 4.6, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#3d1105'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#bef264';
      ctx.beginPath(); ctx.arc(11.4, -2.2, 1.35, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(11.4, 2.2, 1.35, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(9.4, -1.1, 1.05, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(9.4, 1.1, 1.05, 0, TAU); ctx.fill();
      ctx.fillStyle = '#f3ecd2';
      ctx.beginPath(); ctx.moveTo(13.4, -2.4); ctx.lineTo(16.6, -1.2); ctx.lineTo(13.8, 0); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(13.4, 2.4); ctx.lineTo(16.6, 1.2); ctx.lineTo(13.8, 0); ctx.closePath(); ctx.fill();
    } else if (e.type === 'golem') {
      /* ── 철갑 괴충 (중장갑 갑각 괴수): 겹겹이 포개진 철갑 판 + 뼈 뿔 + 초록 균열 ── */
      var ph4 = time * 6.5 + seed;
      ctx.translate(e.x, e.y);
      ctx.rotate(e.angle || 0);
      // 짧고 굵은 다리 4개 (앞뒤 좌우)
      ctx.strokeStyle = hit ? '#ffffff' : '#2e1065'; ctx.lineWidth = 4.6; ctx.lineCap = 'round';
      var legSw = Math.sin(ph4) * 2.6;
      for (var s4 = -1; s4 <= 1; s4 += 2) {
        ctx.beginPath(); ctx.moveTo(-9, s4 * 8); ctx.lineTo(-10 + legSw, s4 * 15.5); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(7, s4 * 8); ctx.lineTo(8 - legSw, s4 * 15.5); ctx.stroke();
      }
      // 무거운 갑각 판 3겹
      var caps = [[-8, 0, 10.6, 13.2], [0, 0, 12.4, 15.6], [8.4, 0, 6.8, 9.2]];
      for (var cp = 0; cp < caps.length; cp++) {
        var cpx = caps[cp][0], cprx = caps[cp][2], cpry = caps[cp][3];
        var cg4 = ctx.createLinearGradient(cpx, -cpry, cpx, cpry);
        cg4.addColorStop(0, hit ? '#ffffff' : '#e4daff');
        cg4.addColorStop(0.42, hit ? '#ffffff' : (cp === 0 ? '#6d4fd6' : '#8b7cf6'));
        cg4.addColorStop(1, hit ? '#ffffff' : '#2e1065');
        ctx.fillStyle = cg4;
        ctx.beginPath(); ctx.ellipse(cpx, 0, cprx, cpry, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#190a3a'; ctx.lineWidth = 2.2; ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.32)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.ellipse(cpx - 0.8, -1, cprx * 0.62, cpry * 0.64, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      }
      // 갑각 틈 사이 초록 발광 균열
      var gp4 = 0.5 + 0.4 * Math.sin(time * 4 + seed);
      ctx.strokeStyle = 'rgba(163,230,53,' + gp4.toFixed(2) + ')'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-6, -3); ctx.lineTo(-2, 0); ctx.lineTo(-4, 4);
      ctx.moveTo(3, -4); ctx.lineTo(6, 0); ctx.lineTo(4, 5);
      ctx.stroke();
      ctx.fillStyle = 'rgba(220,252,170,' + gp4.toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(-2, 0, 1.6, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(6, 0, 1.6, 0, TAU); ctx.fill();
      // 등 뼈 뿔 4개
      ctx.fillStyle = hit ? '#ffffff' : '#efe7c8';
      for (var h4 = -1; h4 <= 1; h4++) {
        for (var s4b = -1; s4b <= 1; s4b += 2) {
          if (h4 === 1 && s4b === 1) continue;
          var hbX = h4 * 7 - 2, hbY = s4b * 11.5;
          ctx.beginPath();
          ctx.moveTo(hbX - 3, hbY - s4b * 2);
          ctx.lineTo(hbX + 1, hbY + s4b * (8.4 - Math.abs(h4) * 1.4));
          ctx.lineTo(hbX + 3.2, hbY - s4b * 1.5);
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = '#6b5a30'; ctx.lineWidth = 1.2; ctx.stroke();
        }
      }
      // 머리 투구 + 발광 눈 4개 + 큰 턱
      ctx.fillStyle = hit ? '#ffffff' : '#4c1d95';
      ctx.beginPath(); ctx.ellipse(12.4, 0, 5.6, 6.2, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#190a3a'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = '#bef264';
      ctx.beginPath(); ctx.arc(13.2, -2.6, 1.5, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(13.2, 2.6, 1.5, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(10.8, -1.2, 1.1, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(10.8, 1.2, 1.1, 0, TAU); ctx.fill();
      ctx.fillStyle = hit ? '#ffffff' : '#e7dcc0';
      ctx.beginPath(); ctx.moveTo(15.6, -3.4); ctx.lineTo(20, -1.8); ctx.lineTo(16.2, 0); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(15.6, 3.4); ctx.lineTo(20, 1.8); ctx.lineTo(16.2, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#5c4a24'; ctx.lineWidth = 1.1; ctx.stroke();
    } else if (e.type === 'boss') {
      /* ── 거대 포식충 (보스 — 울트라리스크/브루탈리스크 오마주): 거대한 낫형 뿔 + 중장갑 갑각 + 발광 눈 ── */
      var bs = 1.18;
      var bp = Math.sin(time * 4 + seed);
      ctx.translate(e.x, e.y);
      ctx.rotate(e.angle || 0);
      ctx.scale(bs, bs);
      // 거대 초록/보라 오라
      var ba = ctx.createRadialGradient(0, 0, 4, 0, 0, 30);
      ba.addColorStop(0, 'rgba(163,230,53,' + (0.34 + 0.16 * bp).toFixed(2) + ')');
      ba.addColorStop(0.55, 'rgba(132,204,22,' + (0.16 + 0.08 * bp).toFixed(2) + ')');
      ba.addColorStop(1, 'rgba(20,40,10,0)');
      ctx.fillStyle = ba;
      ctx.beginPath(); ctx.arc(0, 0, 30, 0, TAU); ctx.fill();
      // 거대 다리 4개
      ctx.strokeStyle = hit ? '#ffffff' : '#1a2e05'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      var bl4 = Math.sin(time * 5 + seed) * 3;
      for (var sb2 = -1; sb2 <= 1; sb2 += 2) {
        ctx.beginPath(); ctx.moveTo(-11, sb2 * 10); ctx.lineTo(-13 + bl4, sb2 * 19); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(9, sb2 * 10); ctx.lineTo(11 - bl4, sb2 * 19); ctx.stroke();
      }
      // 등갑 3겹 (짙은 초록-올리브)
      var bcaps = [[-11, 0, 12.4, 15.4], [0, 0, 15.2, 18.6], [10.6, 0, 8.6, 11.2]];
      for (var bc = 0; bc < bcaps.length; bc++) {
        var bcx = bcaps[bc][0], bcrx = bcaps[bc][2], bcry = bcaps[bc][3];
        var bcg = ctx.createLinearGradient(bcx, -bcry, bcx, bcry);
        bcg.addColorStop(0, hit ? '#ffffff' : '#ecfccb');
        bcg.addColorStop(0.4, hit ? '#ffffff' : (bc === 0 ? '#4d7c0f' : '#65a30d'));
        bcg.addColorStop(1, hit ? '#ffffff' : '#1a2e05');
        ctx.fillStyle = bcg;
        ctx.beginPath(); ctx.ellipse(bcx, 0, bcrx, bcry, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#0f1c03'; ctx.lineWidth = 2.6; ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.ellipse(bcx - 1, -1.4, bcrx * 0.6, bcry * 0.64, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      }
      // 등 산성 발광 낭 3개 (맥박)
      var bap = 0.55 + 0.45 * Math.sin(time * 5 + seed);
      for (var a5 = -1; a5 <= 1; a5++) {
        var ax5 = a5 * 8 - 1.5, ay5 = 0;
        var ag5 = ctx.createRadialGradient(ax5, ay5, 0.5, ax5, ay5, 7.6);
        ag5.addColorStop(0, 'rgba(236,252,203,' + (0.95 * bap).toFixed(2) + ')');
        ag5.addColorStop(0.45, 'rgba(163,230,53,' + (0.72 * bap).toFixed(2) + ')');
        ag5.addColorStop(1, 'rgba(77,124,15,0)');
        ctx.fillStyle = ag5;
        ctx.beginPath(); ctx.arc(ax5, ay5, 7.6, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(190,242,100,' + (0.9 * bap).toFixed(2) + ')';
        ctx.beginPath(); ctx.ellipse(ax5, ay5, 3.2, 4.2, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(54,83,20,.95)'; ctx.lineWidth = 1.2; ctx.stroke();
      }
      // 거대 낫형 뿔 (양옆 앞으로 휘어나오는 카이저 블레이드 2쌍)
      var khSw = Math.sin(time * 3.2 + seed) * 0.18;
      for (var kh = -1; kh <= 1; kh += 2) {
        ctx.save();
        ctx.translate(6, kh * 12);
        ctx.rotate(kh * (0.5 + khSw));
        var kbg = ctx.createLinearGradient(0, 0, 26, 0);
        kbg.addColorStop(0, hit ? '#ffffff' : '#b8a878');
        kbg.addColorStop(0.55, hit ? '#ffffff' : '#f2ebd2');
        kbg.addColorStop(1, '#8f7f52');
        ctx.fillStyle = kbg;
        ctx.beginPath();
        ctx.moveTo(0, -4.2);
        ctx.quadraticCurveTo(16, -8.4, 27, 2.2);
        ctx.quadraticCurveTo(14, -1.4, 0, 4.6);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#3f3417'; ctx.lineWidth = 1.8; ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.moveTo(2, -1.2); ctx.quadraticCurveTo(14, -5, 24, 1); ctx.stroke();
        ctx.restore();
      }
      // 두개골 투구 머리 + 붉은 발광 눈 4개 + 이빨 턱
      ctx.fillStyle = hit ? '#ffffff' : '#365314';
      ctx.beginPath(); ctx.ellipse(17.4, 0, 7.8, 8.4, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#0f1c03'; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.fillStyle = '#1a1206';
      ctx.beginPath(); ctx.ellipse(19.4, -3.7, 3.1, 2.2, 0.2, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(19.4, 3.7, 3.1, 2.2, -0.2, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ff5a3c';
      ctx.beginPath(); ctx.arc(19.8, -3.7, 1.55, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(19.8, 3.7, 1.55, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffe4e6';
      ctx.beginPath(); ctx.arc(20.2, -4.1, 0.6, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(20.2, 3.3, 0.6, 0, TAU); ctx.fill();
      // 거대 턱 + 이빨
      ctx.fillStyle = hit ? '#ffffff' : '#e7dcc0';
      ctx.beginPath(); ctx.moveTo(22.4, -5); ctx.lineTo(28, -2.6); ctx.lineTo(23, 0); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(22.4, 5); ctx.lineTo(28, 2.6); ctx.lineTo(23, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#5c4a24'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = '#fff7ed';
      for (var tth = -1; tth <= 1; tth++) {
        ctx.beginPath(); ctx.moveTo(23.4, tth * 2.6 - 1.4); ctx.lineTo(25.6, tth * 2.6); ctx.lineTo(23.4, tth * 2.6 + 1.4); ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();

    drawHpBar(ctx, e);
    if (e.hitFlash > 0) {
      var hy = e.y - (air ? 14 : 0);
      ctx.save();
      // 2026-12-23 td2: 가산 합성 화이트 플래시 (몸통 실루엣 전체가 순간적으로 하얗게)
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(e.hitFlash * 9, 0, 0.55);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(e.x, hy, e.r * 1.02, e.r * 0.84, e.angle || 0, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = clamp(e.hitFlash * 8, 0, 0.42);
      var fg = ctx.createRadialGradient(e.x, hy, 2, e.x, hy, e.r * 1.3);
      fg.addColorStop(0, '#ffffff'); fg.addColorStop(0.55, '#a3e635'); fg.addColorStop(1, 'rgba(147,51,234,0)');
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.arc(e.x, hy, e.r * 1.3, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }

  /* ── 게임 정의 ─────────────────────────────────── */
  Arcade.register({
    id: 'tower',
    title: '현대 타워 디펜스',
    emoji: '🛡️',
    theme: 'td',
    tags: ['전략', '디펜스', '현대전'],
    desc: '위아래·교차로 3곳으로 꼬인 미로 전장을 몰려오는 외계 생체 괴물 군단! 한 줄 설치 패드에 보병 · 미사일병 · 탱크 · 자주포 · MLRS · 레이저 · 유도 미사일을 배치해 군사기지를 지켜라!',
    bestKey: BEST_KEY,
    formatBest: function (v) { return '웨이브 ' + v; },
    controls: '1~7 타워 선택 · Space 웨이브 시작 · F 배속(1·2·3×) · U 업그레이드 · Esc 해제 · 클릭 설치',
    mount: function (root) {
      // 2026-12-22: PC 전장 확대(상하 여백 활용) + 밝은 주간 프레임 — 이 게임에만 적용되는 주입 스타일
      if (!document.getElementById('td-bright-style')) {
        var bstyle = document.createElement('style');
        bstyle.id = 'td-bright-style';
        bstyle.textContent =
          '@media (min-width:860px){' +
            'body.in-game:not(.game-zoomed) #game-view:not(:fullscreen) .td-stage-wrap{max-width:min(100%, calc((100dvh - 306px) * 2))}' +
            'body.in-game:not(.game-zoomed) #game-view:not(:fullscreen) .td-shop{max-width:min(100%, calc((100dvh - 306px) * 2))}' +
            'body.in-game:not(.game-zoomed) #game-view:not(:fullscreen) .td-footer{max-width:min(100%, calc((100dvh - 306px) * 2))}' +
            'body.in-game #game-view:has(.td-root) .td-stage-wrap{background:#e9f2e5;border-color:#2f7a57;box-shadow:0 0 0 2px rgba(255,255,255,.9),0 12px 26px rgba(18,60,38,.28)}' +
            'body.in-game #game-view:has(.td-root) .td-shop-btn.poor{opacity:1}' +
            'body.in-game #game-view:has(.td-root) .td-shop-btn.poor .ts-name{color:#4a5470}' +
          '}' +
          '.td-root .td-stage-wrap{background:#e9f2e5;border-color:#2f7a57}' +
          /* ── td4: 타워 정보 바 · 업그레이드 패널 · 뱃지 · 상점(잠김/선택 포함) 고대비 색 보정 ── */
          '.td-root .td-sel{background:linear-gradient(180deg,#1b2a52 0%,#101a36 100%) !important}' +
          '.td-root .td-sel-name{color:#ffffff !important;text-shadow:0 1px 2px rgba(0,0,0,.65) !important}' +
          '.td-root .td-sel-lv{background:#2f4fe0 !important;color:#ffffff !important;box-shadow:0 0 0 1.5px rgba(255,255,255,.5),0 0 10px rgba(34,227,255,.35) !important;text-shadow:none !important}' +
          '.td-root .td-sel-stats{color:#eef4ff !important;font-weight:700 !important;text-shadow:0 1px 2px rgba(0,0,0,.55) !important}' +
          '.td-root .td-status{color:#eef4ff !important}' +
          '.td-root .td-hint{color:#eef4ff !important;background:rgba(255,255,255,.08) !important}' +
          '.td-root .td-toast{background:#ffffff !important;color:#101830 !important;border-color:#1c2258 !important}' +
          '.td-root #td-upgrade.btn{color:#1c1226 !important}' +
          '.td-root #td-upgrade.btn.poor{opacity:1 !important;filter:none !important;background:linear-gradient(180deg,#dbe3f2 0%,#b9c5de 100%) !important;border-color:#e2e8f5 !important;color:#1c2258 !important;box-shadow:0 4px 0 #7a88a8 !important;animation:none !important}' +
          '.td-root #td-upgrade.btn:disabled{opacity:1 !important;filter:none !important;background:linear-gradient(180deg,#cbd5e8 0%,#a7b4cf 100%) !important;border-color:#dbe3f2 !important;color:#101830 !important;box-shadow:0 4px 0 #6b7896 !important;animation:none !important}' +
          /* ── td5: 구매 가능 = 연노란색 · 골드 부족 = 슬레이트 회색 · 선택 = 초록 링 ── */
          '.td-root .td-shop-btn{background:linear-gradient(180deg,#fff8d9 0%,#fbe9a3 100%) !important;border-color:#b37a0e !important;box-shadow:0 3px 0 #8a5a06,inset 0 1px 0 rgba(255,255,255,.85) !important}' +
          '.td-root .td-shop-btn .ts-name{color:#3d2500 !important}' +
          '.td-root .td-shop-btn .ts-cost{color:#9c3d00 !important;text-shadow:none !important}' +
          '.td-root .td-shop-btn:hover{filter:brightness(1.05) !important;border-color:#9a6608 !important}' +
          '.td-root .td-shop-btn:active{box-shadow:0 1px 0 #8a5a06 !important}' +
          '.td-root .td-shop-btn.poor{opacity:1 !important;background:linear-gradient(180deg,#e6eaf2 0%,#d2d9e6 100%) !important;border-color:#64708e !important;box-shadow:0 3px 0 #8a93a8,inset 0 1px 0 rgba(255,255,255,.6) !important}' +
          '.td-root .td-shop-btn.poor .ts-name{color:#4a5470 !important}' +
          '.td-root .td-shop-btn.poor .ts-cost{color:#7a4a10 !important}' +
          '.td-root .td-shop-btn.poor:hover{filter:none !important;border-color:#64708e !important}' +
          '.td-root .td-shop-btn.poor:active{box-shadow:0 1px 0 #8a93a8 !important}' +
          '.td-root .td-shop-btn.on{background:linear-gradient(180deg,#d9ffec 0%,#a9f4cc 100%) !important;border-color:#067a4c !important;box-shadow:0 0 0 2px rgba(255,255,255,.95),0 0 0 4px #0b9a5f,0 0 16px rgba(11,154,95,.55),0 4px 0 #05663f !important}' +
          '.td-root .td-shop-btn.on:hover{border-color:#067a4c !important;filter:brightness(1.03) !important}' +
          '.td-root .td-shop-btn.on .ts-name{color:#064e33 !important}' +
          '.td-root .td-shop-btn.on .ts-cost{color:#7a3500 !important}' +
          '.td-root .td-shop-btn.on:active{box-shadow:0 0 0 2px rgba(255,255,255,.95),0 0 0 4px #0b9a5f,0 2px 0 #05663f !important}' +
          /* ── td7 (2026-12-26): 전체화면 레이아웃 튐 수정 — 하단 안내/선택 바 높이 34px 고정 ──
             유닛을 새로 선택하면 선택 패널(#td-sel)이 뜨면서 하단 바가 26→49px 로 커져
             전체화면 fsFit 이 전장을 47px 줄였다가, 선택을 풀면 도로 늘리던 문제.
             안내·선택·업그레이드 어느 상태든 한 줄 34px 고정(넘치면 말줄임 …)으로 막는다. */
          '@media (min-width:860px){' +
            'body.in-game #game-view .td-footer{height:34px !important;min-height:34px !important;max-height:34px !important;box-sizing:border-box !important;align-items:center !important;justify-content:stretch !important;overflow:hidden !important}' +
            'body.in-game #game-view .td-footer .td-hint{height:34px !important;min-height:34px !important;max-height:34px !important;box-sizing:border-box !important;line-height:32px !important;padding:0 10px !important;margin:0 !important;white-space:nowrap !important;overflow:hidden !important;text-overflow:ellipsis !important}' +
            'body.in-game #game-view .td-footer .td-sel{height:34px !important;min-height:34px !important;max-height:34px !important;box-sizing:border-box !important;padding:2px 10px !important;gap:8px !important;flex-wrap:nowrap !important;align-items:center !important;overflow:hidden !important}' +
            'body.in-game #game-view .td-footer .td-sel-info{flex-wrap:nowrap !important;min-width:0 !important;flex:1 1 auto !important;overflow:hidden !important;gap:6px !important}' +
            'body.in-game #game-view .td-footer .td-sel-name{font-size:13px !important;line-height:1.3 !important;white-space:nowrap !important;flex:0 0 auto !important}' +
            'body.in-game #game-view .td-footer .td-sel-lv{flex:0 0 auto !important;font-size:11px !important;line-height:1.25 !important;padding:1px 7px !important}' +
            'body.in-game #game-view .td-footer .td-sel-stats{flex:1 1 auto !important;flex-basis:auto !important;min-width:0 !important;font-size:12px !important;line-height:1.3 !important;white-space:nowrap !important;overflow:hidden !important;text-overflow:ellipsis !important}' +
            'body.in-game #game-view .td-footer .td-sel-actions{flex:0 0 auto !important;flex-wrap:nowrap !important;margin-left:auto !important;gap:6px !important}' +
            'body.in-game #game-view .td-footer .td-sel-actions .btn{height:24px !important;min-height:24px !important;max-height:24px !important;padding:0 10px !important;font-size:12px !important;line-height:1.2 !important;box-sizing:border-box !important;white-space:nowrap !important}' +
            'body.in-game #game-view .td-footer .td-sel-actions #td-upgrade.btn{height:24px !important;min-height:24px !important;max-height:24px !important;padding:0 10px !important;font-size:12px !important}' +
          '}';
        document.head.appendChild(bstyle);
      }
      var shopHtml = '';
      for (var oi = 0; oi < TOWER_ORDER.length; oi++) {
        var td = TOWER_DEFS[TOWER_ORDER[oi]];
        shopHtml +=
          '<button class="td-shop-btn" type="button" data-tower="' + TOWER_ORDER[oi] + '" aria-pressed="false">' +
            '<span class="ts-icon" aria-hidden="true">' + td.icon + '</span><span class="ts-name">' + td.name + '</span><span class="ts-cost">' + td.cost + 'G</span>' +
          '</button>';
      }

      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🛡️ 현대 타워 디펜스</h1>' +
              '<p class="sub">갈퀴충부터 거대 포식충까지 — 외계 생체 괴물 군단으로부터 군사기지를 지켜라!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">골드</span><span class="val" id="td-gold">36</span></div>' +
              '<div class="pill"><span class="lbl">기지 HP</span><span class="val" id="td-lives">20</span></div>' +
              '<div class="pill"><span class="lbl">웨이브</span><span class="val" id="td-wave">1</span></div>' +
              '<div class="pill"><span class="lbl">최고 웨이브</span><span class="val" id="td-best">-</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="td-root">' +
            '<div class="td-toprow">' +
              '<div class="td-status" id="td-status">웨이브 1 준비 완료</div>' +
              '<div class="td-topbtns">' +
                '<button class="btn" type="button" id="td-reset">🔄 새 게임</button>' +
                '<button class="btn" type="button" id="td-speed" aria-label="게임 속도 전환 (1·2·3배속)">▶ 1배속</button>' +
                '<button class="btn primary" type="button" id="td-wavebtn">웨이브 1 시작 ▶</button>' +
              '</div>' +
            '</div>' +
            '<div class="td-stage-wrap">' +
              '<canvas class="td-canvas" id="td-canvas" width="1200" height="600" role="img" aria-label="현대 타워 디펜스 게임 화면"></canvas>' +
              '<div class="td-toast" id="td-toast" role="status" aria-live="polite"></div>' +
              '<div class="result-overlay" id="td-overlay" role="dialog" aria-label="게임 결과">' +
                '<h3>기지 함락</h3>' +
                '<p id="td-overp"></p>' +
                '<div class="new-record" id="td-newrec" hidden>🏆 새 기록!</div>' +
                '<div class="ov-actions"><button class="btn primary" type="button" id="td-retry">다시 도전</button></div>' +
              '</div>' +
            '</div>' +
            '<div class="td-shop" id="td-shop" role="group" aria-label="타워 선택">' + shopHtml + '</div>' +
            '<div class="td-footer" id="td-footer">' +
              '<div class="td-sel" id="td-sel" hidden>' +
                '<div class="td-sel-info">' +
                  '<span class="td-sel-name" id="td-selname">타워</span>' +
                  '<span class="td-sel-lv" id="td-sellv">Lv.1</span>' +
                  '<span class="td-sel-stats" id="td-selstats"></span>' +
                '</div>' +
                '<div class="td-sel-actions">' +
                  '<button class="btn primary" type="button" id="td-upgrade">⬆ 업그레이드</button>' +
                  '<button class="btn" type="button" id="td-sell">판매</button>' +
                '</div>' +
              '</div>' +
              '<p class="td-hint" id="td-hint">타워 선택 → 초록색 콘크리트 설치 패드 클릭 배치 · 1~7 타워 · Space 웨이브 · F 배속(1·2·3×) · U 업그레이드 · Esc 해제</p>' +
            '</div>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var canvas = $('td-canvas');
      var ctx = canvas.getContext('2d');
      var statusEl = $('td-status');
      var goldEl = $('td-gold');
      var livesEl = $('td-lives');
      var waveEl = $('td-wave');
      var bestEl = $('td-best');
      var speedBtn = $('td-speed');
      var resetBtn = $('td-reset');
      var waveBtn = $('td-wavebtn');
      var shopEl = $('td-shop');
      var shopBtns = Array.prototype.slice.call(root.querySelectorAll('.td-shop-btn'));
      var selPanel = $('td-sel');
      var selNameEl = $('td-selname');
      var selLvEl = $('td-sellv');
      var selStatsEl = $('td-selstats');
      var upgradeBtn = $('td-upgrade');
      var sellBtn = $('td-sell');
      var hintEl = $('td-hint');
      var toastEl = $('td-toast');
      var overlay = $('td-overlay');
      var overP = $('td-overp');
      var overNewRec = $('td-newrec');
      var retryBtn = $('td-retry');

      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = W * dpr;
      canvas.height = H * dpr;

      var bgLayer = makeLayer(paintBackground);
      var hlLayer = makeLayer(paintHighlight);

      var best0 = Number(Arcade.storage.get(BEST_KEY, 0)) || 0;

      var state = {
        gold: 36,
        lives: BASE_LIVES,
        hpShown: BASE_LIVES,   // 기지 HP 게이지 잔상용 (천천히 따라오는 값)
        baseFlash: 0,          // 기지 피격 번쩍임 타이머
        shake: 0,              // 기지 피격 화면 흔들림 타이머
        baseHits: 0,           // 이번 판 기지 피격 횟수
        wave: 1,
        best: best0,
        runNewRecord: false,
        status: 'ready',
        speed: 1,
        simTime: 0,
        enemies: [],
        towers: [],
        projectiles: [],
        effects: [],
        floats: [],
        spawnEvents: [],
        spawnIdx: 0,
        waveTime: 0,
        nextId: 1,
        buildMode: null,
        selectedTowerId: null,
        hover: null,
        /* 2026-12-23 td2: 타격감 상태 */
        shakeAmp: 0, shakeDur: 0.28, shakeDX: 0, shakeDY: 0,
        banner: null, combo: 0, comboT: 0, kills: 0
      };

      var STEP = 1 / 60;
      var rafId = 0;
      var lastTs = 0;
      var acc = 0;
      var destroyed = false;
      var toastTimer = 0;
      var lastStatusText = '';
      var touched = false;      /* 이번 판에 타워를 지었거나 웨이브를 시작했는지 (나가기 저장 안내용) */
      var ac = new AbortController();

      /* ── 진행 저장 · 이어하기 ─────────────────────────
         골드·기지 HP·웨이브·타워 배치·적 상황을 별도 키(SAVE_KEY)에 저장한다. */
      function clearSave() { Arcade.storage.remove(SAVE_KEY); }
      function savedSnapshot() {
        var sv = Arcade.storage.get(SAVE_KEY, null);
        return (sv && typeof sv === 'object' && sv.wave !== undefined) ? sv : null;
      }
      function getSaveState() {
        return {
          v: 1, savedAt: Date.now(),
          status: state.status === 'wave' ? 'wave' : 'ready',
          gold: state.gold, lives: state.lives, wave: state.wave, speed: state.speed, nextId: state.nextId,
          runNewRecord: !!state.runNewRecord, best: state.best,
          waveTime: state.waveTime, spawnIdx: state.spawnIdx,
          towers: state.towers.map(function (t) { return { type: t.type, c: t.c, r: t.r, level: t.level, invested: t.invested }; }),
          enemies: state.status === 'wave' ? state.enemies.map(function (e) {
            return { type: e.type, hp: e.hp, maxHp: e.maxHp, gold: e.gold, speed: e.speed, leak: e.leak, r: e.r, dist: e.dist };
          }) : []
        };
      }
      function saveSummary(sv) {
        if (!sv) return '';
        var out = '웨이브 ' + (Number(sv.wave) || 1);
        if (sv.gold != null) out += ' · ' + Arcade.fmtNumber(sv.gold) + 'G';
        if (sv.lives != null) out += ' · 기지 ' + sv.lives + 'HP';
        if (sv.towers && sv.towers.length) out += ' · 타워 ' + sv.towers.length + '개';
        return out;
      }
      function loadSaveState(sv) {
        if (!sv || typeof sv !== 'object') return false;
        resetGame();
        state.gold = Math.max(0, Number(sv.gold) || 0);
        state.lives = Math.max(1, Number(sv.lives) || BASE_LIVES);
        state.hpShown = state.lives;
        state.wave = Math.max(1, Number(sv.wave) || 1);
        var svSp = Number(sv.speed); state.speed = (svSp === 2 || svSp === 3) ? svSp : 1;
        state.runNewRecord = false;
        state.best = Math.max(Number(state.best) || 0, Number(sv.best) || 0);
        state.nextId = Math.max(1, Number(sv.nextId) || 1);
        var tws = Array.isArray(sv.towers) ? sv.towers : [];
        for (var i = 0; i < tws.length; i++) {
          var s = tws[i], def = TOWER_DEFS[s.type];
          if (!def) continue;
          var cc = clamp(Number(s.c) | 0, 0, COLS - 1), rr2 = clamp(Number(s.r) | 0, 0, ROWS - 1);
          state.towers.push({
            id: state.nextId++, type: s.type, c: cc, r: rr2,
            x: cc * CELL + CELL / 2, y: rr2 * CELL + CELL / 2,
            level: clamp(Number(s.level) || 1, 1, def.levels.length), cd: 0, angle: -Math.PI / 2,
            invested: Number(s.invested) || def.cost, recoil: 0, flash: 0,
            salvoLeft: 0, salvoTimer: 0, missileLeft: 0, missileTimer: 0, beam: null
          });
        }
        if (sv.status === 'wave') {
          state.status = 'wave';
          state.spawnEvents = buildWave(state.wave);
          state.spawnIdx = clamp(Number(sv.spawnIdx) | 0, 0, state.spawnEvents.length);
          state.waveTime = Math.max(0, Number(sv.waveTime) || 0);
          var es = Array.isArray(sv.enemies) ? sv.enemies : [];
          for (var j = 0; j < es.length; j++) {
            var se = es[j], ed = ENEMY_TYPES[se.type];
            if (!ed) continue;
            var en = {
              id: state.nextId++, type: se.type, hp: Math.max(1, Number(se.hp) || 1), maxHp: Math.max(1, Number(se.maxHp) || 1),
              speed: Number(se.speed) || ed.speed, gold: Number(se.gold) || ed.gold, leak: Number(se.leak) || ed.leak,
              r: Number(se.r) || ed.r, dist: Math.max(0, Number(se.dist) || 0), x: 0, y: 0, angle: 0,
              hitFlash: 0, hpShown: Math.max(1, Number(se.hp) || 1), dead: false
            };
            var pp = pointAt(en.dist);
            en.x = pp.x; en.y = pp.y; en.angle = pp.angle;
            state.enemies.push(en);
          }
        } else {
          state.status = 'ready';
        }
        touched = state.status === 'wave' || state.towers.length > 0 || state.wave > 1;
        acc = 0;
        lastTs = 0;
        updateSpeedBtn();
        updateWaveBtn();
        updateHud();
        updateSelectedPanel();
        refreshStatusText();
        showToast('💾 저장한 진행을 이어서 계속합니다');
        return true;
      }
      function hasActiveProgress() {
        if (state.status === 'over') return false;
        return state.status === 'wave' || touched || state.towers.length > 0 || state.wave > 1;
      }

      function findTower(id) {
        for (var i = 0; i < state.towers.length; i++) if (state.towers[i].id === id) return state.towers[i];
        return null;
      }
      function towerAt(c, r) {
        for (var i = 0; i < state.towers.length; i++) {
          if (state.towers[i].c === c && state.towers[i].r === r) return state.towers[i];
        }
        return null;
      }
      function validCell(c, r) {
        return isBuildCell(c, r);
      }

      function showToast(msg) {
        toastEl.textContent = msg;
        toastEl.classList.add('show');
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 1500);
      }

      function addEffect(type, x, y, radius, color) {
        var life = type === 'ring' ? 0.45 : type === 'boom' ? 0.34 : type === 'burst' ? 0.24 : type === 'smoke' ? 0.55 : type === 'flash' ? 0.14 : type === 'ichor' ? 0.5 : type === 'shock' ? 0.34 : type === 'spark' ? 0.26 : type === 'ember' ? 0.5 : type === 'debris' ? 0.55 : type === 'frost' ? 0.36 : 0.16;
        state.effects.push({ type: type, x: x, y: y, r: radius, color: color, age: 0, life: life });
        if (state.effects.length > 760) state.effects.splice(0, state.effects.length - 760);
      }
      function addFloat(x, y, text, color, size, life, vy) {
        state.floats.push({ x: x, y: y, text: text, color: color, age: 0, life: life || 0.9, size: size || 15, vy: vy || 24 });
      }
      /* ── 2026-12-23 td2: 타격감(Juice) 헬퍼 ── */
      function addShake(amp, dx, dy, dur) {
        var d = dur || 0.24;
        var prevAmp = (state.shake > 0) ? (state.shakeAmp || 0) : 0;
        state.shakeAmp = Math.max(prevAmp, amp || 3);
        state.shakeDur = Math.max((state.shake > 0) ? (state.shakeDur || 0) : 0, d);
        state.shake = Math.max(state.shake || 0, d);
        var l = Math.hypot(dx || 0, dy || 0);
        if (l > 0.0001) { state.shakeDX = dx / l; state.shakeDY = dy / l; }
        else { state.shakeDX = 0; state.shakeDY = 1; }
      }
      function setBanner(text, sub, color, life) {
        state.banner = { text: text, sub: sub || '', color: color || '#ffffff', age: 0, life: life || 1.7 };
      }
      function addParticle(kind, x, y, vx, vy, size, color, life, g, drag) {
        state.effects.push({
          type: kind, x: x, y: y, vx: vx, vy: vy, r: size, color: color, age: 0, life: life || 0.4,
          rot: Math.random() * TAU, spin: (Math.random() - 0.5) * 14, g: g || 0, drag: drag || 0
        });
        if (state.effects.length > 760) state.effects.splice(0, state.effects.length - 760);
      }
      function spawnSparks(x, y, n, color, speed, life) {
        for (var i = 0; i < n; i++) {
          var a = Math.random() * TAU, sp = (speed || 140) * (0.45 + Math.random() * 0.75);
          addParticle('spark', x, y, Math.cos(a) * sp, Math.sin(a) * sp, 5 + Math.random() * 7, color || '#ffe27a', life || 0.24, 120, 3.2);
        }
      }
      function spawnEmbers(x, y, n, colors, speed, life) {
        for (var i = 0; i < n; i++) {
          var a = Math.random() * TAU, sp = (speed || 90) * (0.3 + Math.random() * 0.9);
          addParticle('ember', x + (Math.random() - 0.5) * 8, y + (Math.random() - 0.5) * 8, Math.cos(a) * sp, Math.sin(a) * sp - 30, 2.4 + Math.random() * 3.2, colors[i % colors.length], (life || 0.5) * (0.6 + Math.random() * 0.6), -40, 2.2);
        }
      }
      function spawnSmoke(x, y, n, r, col) {
        for (var i = 0; i < n; i++) {
          addParticle('smoke', x + (Math.random() - 0.5) * r * 0.5, y + (Math.random() - 0.5) * r * 0.4, (Math.random() - 0.5) * 36, -18 - Math.random() * 26, r * (0.28 + Math.random() * 0.26), col || 'rgba(214,222,206,.5)', 0.55 + Math.random() * 0.35, 0, 1.2);
        }
      }
      function spawnDebris(x, y, n, color, speed, life) {
        for (var i = 0; i < n; i++) {
          var a = Math.random() * TAU, sp = (speed || 150) * (0.35 + Math.random() * 0.85);
          addParticle('debris', x, y, Math.cos(a) * sp, Math.sin(a) * sp - 25, 2.2 + Math.random() * 2.6, color || '#6f6250', (life || 0.55) * (0.6 + Math.random() * 0.6), 260, 0.8);
        }
      }
      function spawnFrost(x, y, n) {
        for (var i = 0; i < n; i++) {
          var a = Math.random() * TAU, sp = 70 * (0.3 + Math.random() * 0.8);
          addParticle('frost', x, y, Math.cos(a) * sp, Math.sin(a) * sp, 2.5 + Math.random() * 2.5, 'rgba(210,248,255,.95)', 0.32 + Math.random() * 0.2, 0, 2.5);
        }
      }
      function fxExplosion(x, y, r, heavy, fx, fy) {
        var ox = fx == null ? x : fx, oy = fy == null ? y : fy;
        addEffect('ring', x, y, r * 1.2, 'rgba(255,224,160,.95)');
        addEffect('shock', x, y, r * 0.95, 'rgba(255,244,214,.9)');
        spawnEmbers(x, y, heavy ? 12 : 6, ['#ffe27a', '#ffb347', '#ff7a2c', '#fff3c4'], heavy ? 140 : 100, heavy ? 0.62 : 0.46);
        spawnSmoke(x, y, heavy ? 4 : 2, r, heavy ? 'rgba(120,116,104,.5)' : 'rgba(190,190,176,.46)');
        spawnDebris(x, y, heavy ? 8 : 4, heavy ? '#6b5d4a' : '#8a7f6c', heavy ? 190 : 140, heavy ? 0.62 : 0.46);
        spawnSparks(x, y, heavy ? 8 : 4, '#fff0b8', heavy ? 240 : 180, 0.24);
        if (heavy) addShake(heavy === 2 ? 7 : 4.2, x - ox, y - oy, heavy === 2 ? 0.32 : 0.22);
        else addShake(1.8, x - ox, y - oy, 0.14);
        TDSFX.play('boom', heavy ? 55 : 70);
      }
      function comboPopup(x, y) {
        state.combo += 1;
        state.comboT = 1.8;
        var c = state.combo;
        if (c === 3 || c === 5 || c === 8 || c === 12 || c === 16 || c === 20 || c === 30 || c === 40 || c === 60 || c === 80 || c === 100) {
          addFloat(x, y - 26, 'x' + c + ' 연쇄!', '#ffb347', 14, 0.75, 34);
        }
      }

      function statsText(type, st) {
        if (type === 'infantry') return '공격 ' + st.damage + ' · 사거리 ' + st.range + ' · 연사 ' + st.cd + '초';
        if (type === 'atgm') return '피해 ' + st.damage + ' (장갑 ×' + st.armorBonus + ') · 폭발 ' + st.splash + ' · 사거리 ' + st.range;
        if (type === 'tank') return '피해 ' + st.damage + ' · 폭발 ' + st.splash + ' · 사거리 ' + st.range;
        if (type === 'artillery') return '피해 ' + st.damage + ' · 폭발 ' + st.splash + ' · 사거리 ' + st.range;
        if (type === 'mlrs') return '로켓 ' + st.rockets + '발 × ' + st.damage + ' · 폭발 ' + st.splash + ' · 사거리 ' + st.range;
        if (type === 'laser') return '초당 ' + st.dps + ' 관통 빔 · 사거리 ' + st.range;
        if (type === 'sam') return '유도탄 ' + st.missiles + '발 × ' + st.damage + ' · 폭발 ' + st.splash + ' · 사거리 ' + st.range;
        return '';
      }

      function updateHud() {
        goldEl.textContent = Arcade.fmtNumber(state.gold);
        livesEl.textContent = String(state.lives);
        livesEl.style.color = state.lives <= 5 ? '#dc2626' : '';
        waveEl.textContent = String(state.wave);
        bestEl.textContent = state.best ? String(state.best) : '-';

        for (var i = 0; i < shopBtns.length; i++) {
          var btn = shopBtns[i];
          var type = btn.getAttribute('data-tower');
          btn.classList.toggle('on', state.buildMode === type);
          btn.classList.toggle('poor', state.gold < TOWER_DEFS[type].cost);
          btn.setAttribute('aria-pressed', state.buildMode === type ? 'true' : 'false');
        }

        if (state.selectedTowerId) {
          var t = findTower(state.selectedTowerId);
          if (t) {
            var def = TOWER_DEFS[t.type];
            if (t.level >= def.levels.length) {
              upgradeBtn.disabled = true;
              upgradeBtn.textContent = '최고 레벨';
            } else {
              upgradeBtn.disabled = false;
              var cost = def.upgradeCosts[t.level - 1];
              upgradeBtn.textContent = '⬆ 업그레이드 ' + cost + 'G';
              upgradeBtn.classList.toggle('poor', state.gold < cost);
            }
            sellBtn.textContent = '판매 +' + Math.floor(t.invested * 0.6) + 'G';
          }
        }
      }

      function updateWaveBtn() {
        if (state.status === 'ready') {
          waveBtn.disabled = false;
          waveBtn.textContent = '웨이브 ' + state.wave + ' 시작 ▶';
        } else if (state.status === 'wave') {
          waveBtn.disabled = true;
          waveBtn.textContent = '웨이브 ' + state.wave + ' 진행 중';
        } else {
          waveBtn.disabled = true;
          waveBtn.textContent = '기지 함락';
        }
      }

      function updateSpeedBtn() {
        speedBtn.textContent = state.speed === 3 ? '⚡ 3배속' : state.speed === 2 ? '⏩ 2배속' : '▶ 1배속';
        speedBtn.setAttribute('aria-pressed', state.speed > 1 ? 'true' : 'false');
        speedBtn.classList.toggle('accent', state.speed > 1);
        speedBtn.setAttribute('aria-label', '게임 속도 전환 (현재 ' + state.speed + '배속 · 누르면 ' + (state.speed === 3 ? 1 : state.speed + 1) + '배속)');
      }

      function updateSelectedPanel() {
        var t = state.selectedTowerId ? findTower(state.selectedTowerId) : null;
        if (!t) {
          selPanel.hidden = true;
          hintEl.hidden = false;
          hintEl.textContent = state.buildMode
            ? '설치할 초록색 콘크리트 패드를 눌러 주세요. (짝수 행 한 줄씩 배치 · 타워 버튼을 다시 누르면 취소)'
            : '타워 선택 → 초록색 콘크리트 설치 패드 클릭 배치 · 1~7 타워 · Space 웨이브 · F 배속(1·2·3×) · U 업그레이드 · Esc 해제';
          return;
        }
        selPanel.hidden = false;
        hintEl.hidden = true;
        var def = TOWER_DEFS[t.type];
        var st = def.levels[t.level - 1];
        selNameEl.textContent = def.icon + ' ' + def.name;
        selLvEl.textContent = 'Lv.' + t.level;
        selStatsEl.textContent = statsText(t.type, st);
        updateHud();
      }

      function refreshStatusText() {
        var txt;
        if (state.status === 'over') {
          txt = '기지 함락 — 군사기지가 적에게 점령됐어요';
        } else if (state.status === 'wave') {
          var remain = (state.spawnEvents.length - state.spawnIdx) + state.enemies.length;
          txt = '웨이브 ' + state.wave + ' 진행 중 · 남은 적 ' + remain + '기';
        } else {
          txt = '웨이브 ' + state.wave + ' 준비 완료 — 타워를 설치하고 시작하세요';
        }
        if (txt !== lastStatusText) {
          lastStatusText = txt;
          statusEl.textContent = txt;
        }
      }

      function spawnEnemy(type) {
        var def = ENEMY_TYPES[type];
        // td4: 웨이브 1~21은 기존 증가율(1.21) 그대로, 웨이브 22부터는 1.10으로 완만하게 — 유도 미사일 너프 뒤에도 후반 조합 플레이가 가능하도록
        var hp = Math.round(def.hp * Math.pow(1.21, Math.min(state.wave - 1, 20)) * Math.pow(1.10, Math.max(0, state.wave - 21)));
        var dx = -30, dy = 60;
        state.enemies.push({
          id: state.nextId++,
          type: type,
          hp: hp,
          maxHp: hp,
          speed: def.speed,
          gold: Math.round(def.gold * (1 + (state.wave - 1) * 0.03)),
          leak: def.leak,
          r: def.r,
          dist: 0,
          x: dx,
          y: dy,
          angle: 0,
          hitFlash: 0,
          hpShown: hp,
          dead: false
        });
        // 2026-12-23 td2: 보스 출현 경고 — 경보음·충격파 링·팝업·흔들림
        if (type === 'boss') {
          TDSFX.play('bossHorn', 300);
          addEffect('ring', dx + 12, dy, 84, 'rgba(190,242,100,.95)');
          addEffect('shock', dx + 12, dy, 46, 'rgba(255,200,120,.9)');
          addFloat(70, 34, '보스 출현!', '#ff8a5c', 22, 1.4, 18);
          addShake(4.2, 1, 0, 0.36);
        }
      }

      function damageEnemy(e, dmg, silent) {
        if (e.dead) return;
        var prevHp = e.hp;
        e.hp -= dmg;
        if (!silent) e.hitFlash = 0.08;
        else e.hitFlash = Math.max(e.hitFlash, 0.03);
        if (e.hp <= 0) {
          e.dead = true;
          state.kills++;
          var edef = ENEMY_TYPES[e.type];
          SND.play(e.type === 'boss' ? 'explosion' : (e.type === 'golem' || e.type === 'brute' ? 'boom' : 'hit'));
          state.gold += e.gold;
          addFloat(e.x, e.y - e.r - 6, '+' + e.gold + 'G', '#fde047');
          addEffect('burst', e.x, e.y, e.r + 10, edef.color);
          addEffect('ichor', e.x, e.y, e.r + 16, e.type === 'boss' || e.type === 'brute' ? '#a3e635' : '#c084fc');
          spawnSparks(e.x, e.y, e.r > 14 ? 7 : 4, edef.color, 150, 0.24);
          spawnDebris(e.x, e.y, e.r > 14 ? 4 : 2, e.type === 'boss' ? '#365314' : edef.dark, 130, 0.42);
          comboPopup(e.x, e.y);
          if (e.type === 'boss') {
            addEffect('boom', e.x, e.y, 70, 'rgba(251,146,60,.8)');
            addEffect('ring', e.x, e.y, 90, 'rgba(255,220,150,.95)');
            addEffect('shock', e.x, e.y, 96, 'rgba(255,248,220,.95)');
            spawnEmbers(e.x, e.y, 16, ['#dcfce7', '#a3e635', '#fde047', '#fb923c'], 190, 0.7);
            spawnSmoke(e.x, e.y, 6, 46, 'rgba(60,72,48,.5)');
            addFloat(e.x, e.y - e.r - 30, '보스 격파!', '#ffcf4a', 26, 1.15, 30);
            addShake(8.5, e.x - W / 2, e.y - H / 2, 0.42);
            TDSFX.play('bossDown', 200);
            TDSFX.play('goldBig', 200);
          } else {
            TDSFX.play(e.type === 'golem' ? 'goldBig' : 'gold', e.type === 'golem' ? 120 : 45);
            if (e.r >= 15) addShake(2.2, e.x - W / 2, e.y - H / 2, 0.12);
          }
          updateHud();
        } else if (!silent) {
          if (dmg >= e.maxHp * 0.5 && e.type !== 'boss' && prevHp > e.maxHp * 0.5) addFloat(e.x + rnd(-6, 6), e.y - e.r - 20, 'CRIT!', '#ff8a4c', 14, 0.62, 34);
          if (Math.random() < 0.5) spawnSparks(e.x, e.y, 2, '#fff0b8', 110, 0.2);
          TDSFX.play('hit', 40);
        }
      }

      function splashDamage(x, y, radius, dmg, armorBonus) {
        for (var i = 0; i < state.enemies.length; i++) {
          var e = state.enemies[i];
          if (e.dead) continue;
          var d = Math.hypot(e.x - x, e.y - y);
          if (d <= radius + e.r * 0.5) {
            var val = dmg;
            if (armorBonus && ENEMY_TYPES[e.type].armored) val *= armorBonus;
            damageEnemy(e, val);
          }
        }
      }

      function detonateHoming(pr, x, y, weak) {
        if (pr.dead) return;
        pr.dead = true;
        splashDamage(x, y, pr.splash, pr.damage * (weak ? 0.7 : 1), pr.armorBonus || 0);
        addEffect('boom', x, y, pr.splash * (weak ? 0.6 : 0.8), 'rgba(251,146,60,.78)');
        addEffect('ring', x, y, pr.splash, 'rgba(255,220,150,.92)');
        addEffect('ichor', x, y, pr.splash * 0.75, pr.type === 'sam' ? '#a3e635' : '#c084fc');
        fxExplosion(x, y, pr.splash * (weak ? 0.55 : 0.8), 0, pr.x, pr.y);
      }

      function launchMlrsRocket(t, st, target) {
        var spread = 34;
        var tx = target.x + rnd(-spread, spread);
        var ty = target.y + rnd(-spread, spread);
        var dist = Math.hypot(tx - t.x, ty - t.y);
        state.projectiles.push({
          type: 'mlrs', sx: t.x, sy: t.y, x: t.x, y: t.y, tx: tx, ty: ty,
          t: 0, dur: Math.max(0.45, Math.min(1.1, dist / 320)), arcH: 60 + dist * 0.12,
          damage: st.damage, splash: st.splash, dead: false
        });
        addEffect('flash', t.x + Math.cos(t.angle || 0) * 16, t.y + Math.sin(t.angle || 0) * 16, 14, '#ffe27a');
        addEffect('smoke', t.x, t.y, 8, 'rgba(230,232,240,.7)');
        spawnSmoke(t.x + Math.cos(t.angle || 0) * 12, t.y + Math.sin(t.angle || 0) * 12, 2, 14, 'rgba(226,228,236,.5)');
        spawnSparks(t.x + Math.cos(t.angle || 0) * 16, t.y + Math.sin(t.angle || 0) * 16, 3, '#ffe27a', 120, 0.2);
        addShake(1.2, -Math.cos(t.angle || 0), -Math.sin(t.angle || 0), 0.1);
        TDSFX.play('rocket', 40);
      }

      function launchSamMissile(t, st, target, slot) {
        var ang = (t.angle || 0) + (slot % 2 === 0 ? -0.35 : 0.35);
        state.projectiles.push({
          type: 'sam', x: t.x + Math.cos(ang) * 12, y: t.y + Math.sin(ang) * 12,
          target: target, tx: target.x, ty: target.y,
          angle: ang, speed: 300, turn: 5.2, maxAge: 2.6,
          damage: st.damage, splash: st.splash, trail: 0, age: 0, lost: 0, stall: 0, lastRd: 0, terminal: false, dead: false
        });
        addEffect('flash', t.x + Math.cos(ang) * 12, t.y + Math.sin(ang) * 12, 12, '#fff3b0');
        spawnSmoke(t.x + Math.cos(ang) * 10, t.y + Math.sin(ang) * 10, 2, 13, 'rgba(230,232,240,.5)');
        addShake(1.4, -Math.cos(ang), -Math.sin(ang), 0.1);
        TDSFX.play('rocket', 45);
      }

      function fireTower(t, st, target) {
        if (t.type === 'infantry') {
          SND.play('gun');
          state.projectiles.push({
            type: 'bullet', x: t.x + Math.cos(t.angle) * 16, y: t.y + Math.sin(t.angle) * 16,
            target: target, speed: 780, damage: st.damage, angle: t.angle, dead: false
          });
          addEffect('flash', t.x + Math.cos(t.angle) * 22, t.y + Math.sin(t.angle) * 22, 7, '#fff3b0');
          TDSFX.play('rifle', 42);
          spawnSmoke(t.x + Math.cos(t.angle) * 24, t.y + Math.sin(t.angle) * 24, 1, 8, 'rgba(226,232,224,.42)');
          addParticle('spark', t.x + Math.cos(t.angle) * 20, t.y + Math.sin(t.angle) * 20, -Math.sin(t.angle) * rnd(40, 80) - Math.cos(t.angle) * 30, Math.cos(t.angle) * rnd(40, 80) - Math.sin(t.angle) * 30, 4, '#ffd166', 0.22, 300, 1);
        } else if (t.type === 'atgm') {
          SND.play('missile');
          state.projectiles.push({
            type: 'rocket', x: t.x + Math.cos(t.angle) * 14, y: t.y + Math.sin(t.angle) * 14,
            target: target, tx: target.x, ty: target.y,
            angle: t.angle, speed: 320, turn: 4.6, trail: 0, maxAge: 2.8,
            damage: st.damage, splash: st.splash, armorBonus: st.armorBonus, age: 0, lost: 0, stall: 0, lastRd: 0, terminal: false, dead: false
          });
          TDSFX.play('rocket', 50);
          addEffect('flash', t.x + Math.cos(t.angle) * 34, t.y + Math.sin(t.angle) * 34, 11, '#ffd08a');
          spawnSmoke(t.x - Math.cos(t.angle) * 12, t.y - Math.sin(t.angle) * 12, 3, 16, 'rgba(210,210,204,.5)');
          addShake(1.2, -Math.cos(t.angle), -Math.sin(t.angle), 0.1);
        } else if (t.type === 'tank') {
          SND.play('cannon');
          state.projectiles.push({
            type: 'shell', x: t.x + Math.cos(t.angle) * 18, y: t.y + Math.sin(t.angle) * 18,
            target: target, tx: target.x, ty: target.y,
            angle: t.angle, speed: 600, trail: 0,
            damage: st.damage, splash: st.splash, dead: false
          });
          addEffect('flash', t.x + Math.cos(t.angle) * 32, t.y + Math.sin(t.angle) * 32, 11, '#ffe9a8');
          TDSFX.play('tankGun', 70);
          spawnSmoke(t.x + Math.cos(t.angle) * 34, t.y + Math.sin(t.angle) * 34, 2, 15, 'rgba(222,222,214,.5)');
          spawnSparks(t.x + Math.cos(t.angle) * 30, t.y + Math.sin(t.angle) * 30, 3, '#ffe9a8', 140, 0.18);
          addParticle('spark', t.x + Math.cos(t.angle) * 16, t.y + Math.sin(t.angle) * 16, -Math.sin(t.angle) * rnd(50, 90) - Math.cos(t.angle) * 20, Math.cos(t.angle) * rnd(50, 90) - Math.sin(t.angle) * 20, 5, '#d6a556', 0.3, 320, 1);
          addShake(2.0, -Math.cos(t.angle), -Math.sin(t.angle), 0.12);
        } else if (t.type === 'artillery') {
          SND.play('cannon');
          var d = Math.hypot(target.x - t.x, target.y - t.y);
          // 약간 예측 사격 (이동 방향으로 살짝 앞)
          var lead = Math.min(40, d * 0.12) * ((ENEMY_TYPES[target.type].speed) / 105);
          var tx = target.x + Math.cos(target.angle) * lead;
          var ty = target.y + Math.sin(target.angle) * lead;
          state.projectiles.push({
            type: 'arty', sx: t.x, sy: t.y, x: t.x, y: t.y, tx: tx, ty: ty,
            t: 0, dur: Math.max(0.45, Math.min(1.15, d / 300)), arcH: 110 + d * 0.14,
            damage: st.damage, splash: st.splash, dead: false
          });
          addEffect('flash', t.x + Math.cos(t.angle) * 36, t.y + Math.sin(t.angle) * 36, 15, '#f3e8ff');
          TDSFX.play('artillery', 90);
          spawnSmoke(t.x + Math.cos(t.angle) * 38, t.y + Math.sin(t.angle) * 38, 4, 20, 'rgba(226,220,236,.5)');
          spawnSmoke(t.x - Math.cos(t.angle) * 14, t.y - Math.sin(t.angle) * 14, 2, 16, 'rgba(212,206,224,.46)');
          addShake(2.6, -Math.cos(t.angle), -Math.sin(t.angle), 0.16);
        } else if (t.type === 'mlrs') {
          t.salvoLeft = st.rockets;
          t.salvoTimer = 0;
          t.salvoTarget = target;
        } else if (t.type === 'sam') {
          SND.play('missile');
          t.missileLeft = st.missiles;
          t.missileTimer = 0;
          t.salvoTarget = target;
        }
      }

      /* ── 시뮬레이션 스텝 ─────────────────────────── */
      function step(dt) {
        state.simTime += dt;
        if (state.status === 'wave') state.waveTime += dt;
        if (state.comboT > 0) { state.comboT -= dt; if (state.comboT <= 0) state.combo = 0; }

        // 적 스폰
        if (state.status === 'wave') {
          while (state.spawnIdx < state.spawnEvents.length && state.waveTime >= state.spawnEvents[state.spawnIdx].t) {
            spawnEnemy(state.spawnEvents[state.spawnIdx].type);
            state.spawnIdx++;
          }
        }

        var i, e, t;
        // 적 이동
        for (i = 0; i < state.enemies.length; i++) {
          e = state.enemies[i];
          if (e.dead) continue;
          e.dist += e.speed * dt;
          if (e.hitFlash > 0) e.hitFlash -= dt;
          if (e.hpShown === undefined) e.hpShown = e.maxHp;
          if (e.hpShown > e.hp) e.hpShown = Math.max(e.hp, e.hpShown - (e.maxHp * 0.55 + 14) * dt);
          var p = pointAt(e.dist);
          e.x = p.x;
          e.y = p.y;
          e.angle = p.angle;
          if (e.dist >= PATH.total) {
            e.dead = true;
            var beforeLives = state.lives;
            state.lives = Math.max(0, beforeLives - e.leak);
            var dealt = beforeLives - state.lives;   // 실제로 깎인 기지 HP = 떠오르는 데미지
            if (dealt > 0) {
              state.baseFlash = 0.32;
              addShake(6.5, -1, 0, 0.32);
              state.baseHits++;
              SND.play('hurt');
              // 기지(HQ) 위로 떠오르는 실제 데미지 숫자: -1 · -2 · -3 · -5
              addFloat(HQ_DOOR.x + rnd(14, 34), HQ_DOOR.y - 10, '-' + dealt, '#ff4d4d', 30, 1.05, 40);
            }
            addEffect('ring', HQ_DOOR.x, HQ_DOOR.y, 70, 'rgba(255,90,90,.95)');
            addEffect('burst', HQ_DOOR.x, HQ_DOOR.y, 36, 'rgba(255,170,120,.95)');
            addEffect('boom', HQ_DOOR.x - 2, HQ_DOOR.y, 44, 'rgba(255,140,80,.7)');
            updateHud();
            if (state.lives <= 0) {
              gameOver();
              break;
            }
          }
        }
        if (state.status === 'over') {
          state.enemies = state.enemies.filter(function (x) { return !x.dead; });
          return;
        }

        // 타워 발사 · 레이저
        for (i = 0; i < state.towers.length; i++) {
          t = state.towers[i];
          var def = TOWER_DEFS[t.type];
          var st = def.levels[t.level - 1];
          if (t.cd > 0) t.cd -= dt;
          if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - dt * 4.5);
          if (t.flash > 0) t.flash = Math.max(0, t.flash - dt * 9);

          // 사거리 안에서 기지에 가장 가까운(진행이 앞선) 적
          var target = null, bestDist = -1;
          for (var j = 0; j < state.enemies.length; j++) {
            var en = state.enemies[j];
            if (en.dead) continue;
            var dx = en.x - t.x, dy = en.y - t.y;
            if (dx * dx + dy * dy <= st.range * st.range && en.dist > bestDist) {
              bestDist = en.dist;
              target = en;
            }
          }

          if (t.type === 'laser') {
            if (target) {
              t.angle = angleLerp(t.angle || 0, Math.atan2(target.y - t.y, target.x - t.x), dt * 10);
            }
            var beamEnd = null;
            if (target) {
              var ca = Math.cos(t.angle), sa = Math.sin(t.angle);
              var reach = 0;
              for (var li = 0; li < state.enemies.length; li++) {
                var le = state.enemies[li];
                if (le.dead) continue;
                var lx = le.x - t.x, ly = le.y - t.y;
                var along = lx * ca + ly * sa;
                var perp = Math.abs(-lx * sa + ly * ca);
                if (along > 0 && along <= st.range + 12 && perp <= le.r + 5) {
                  damageEnemy(le, st.dps * dt, true);
                  if (along > reach) reach = along;
                }
              }
              if (reach > 0) beamEnd = Math.min(st.range, reach + 8);
              else beamEnd = Math.min(st.range, Math.hypot(target.x - t.x, target.y - t.y) + 6);
              t.beam = {
                x1: t.x + ca * 12, y1: t.y + sa * 12 - 3,
                x2: t.x + ca * beamEnd, y2: t.y + sa * beamEnd - 3
              };
              // 2026-12-23 td2: 레이저 착탄 스파크·서리 파티클·펄스음
              t.sparkT = (t.sparkT || 0) - dt;
              if (t.sparkT <= 0) {
                t.sparkT = 0.05;
                var bxx = t.x + ca * beamEnd, byy = t.y + sa * beamEnd - 3;
                addParticle('spark', bxx, byy, rnd(-90, 90), rnd(-110, 20), 5 + Math.random() * 4, '#bff4ff', 0.2, 220, 2);
                if (Math.random() < 0.4) addParticle('frost', bxx, byy, rnd(-50, 50), rnd(-60, 10), 2.4 + Math.random() * 2.4, 'rgba(210,248,255,.95)', 0.3, 0, 2.5);
                TDSFX.play('laser', 70);
              }
            } else {
              t.beam = null;
            }
            continue;
          }

          if (target) {
            t.angle = angleLerp(t.angle || 0, Math.atan2(target.y - t.y, target.x - t.x), dt * 14);
            if (t.cd <= 0) {
              t.cd = st.cd;
              t.recoil = 1;
              t.flash = 1;
              fireTower(t, st, target);
            }
          } else if (t.cd < 0) {
            t.cd = 0;
          }

          // MLRS 일제 사격 진행
          if (t.type === 'mlrs' && t.salvoLeft > 0) {
            t.salvoTimer -= dt;
            if (t.salvoTimer <= 0) {
              var mt = t.salvoTarget;
              if (!mt || mt.dead) {
                // 새 표적: 사거리 내 아무 적
                mt = null;
                for (var mr = 0; mr < state.enemies.length; mr++) {
                  var me = state.enemies[mr];
                  if (!me.dead && Math.hypot(me.x - t.x, me.y - t.y) <= st.range + 20) { mt = me; break; }
                }
              }
              if (mt) {
                t.salvoTarget = mt;
                SND.play('missile');
                launchMlrsRocket(t, st, mt);
              } else {
                t.salvoLeft = 0;
              }
              t.salvoLeft--;
              t.salvoTimer = 0.085;
              t.recoil = 1;
            }
          }
          // 유도 미사일 연사 진행
          if (t.type === 'sam' && t.missileLeft > 0) {
            t.missileTimer -= dt;
            if (t.missileTimer <= 0) {
              var stg = t.salvoTarget;
              if (!stg || stg.dead) {
                stg = null;
                for (var sr = 0; sr < state.enemies.length; sr++) {
                  var se = state.enemies[sr];
                  if (!se.dead && Math.hypot(se.x - t.x, se.y - t.y) <= st.range + 20) { stg = se; break; }
                }
              }
              if (stg) {
                t.salvoTarget = stg;
                SND.play('missile');
                launchSamMissile(t, st, stg, t.missileLeft);
              } else {
                t.missileLeft = 0;
              }
              t.missileLeft--;
              t.missileTimer = 0.14;
              t.recoil = 1;
              t.flash = 1;
            }
          }
        }

        // 발사체
        for (i = 0; i < state.projectiles.length; i++) {
          var pr = state.projectiles[i];
          if (pr.dead) continue;

          if (pr.type === 'bullet') {
            var bt = pr.target;
            if (!bt || bt.dead) { pr.dead = true; continue; }
            var bdx = bt.x - pr.x, bdy = bt.y - pr.y;
            var bd = Math.hypot(bdx, bdy);
            var bmove = pr.speed * dt;
            if (bd <= bmove + 5) {
              damageEnemy(bt, pr.damage);
              spawnSparks(bt.x, bt.y, 3, '#fff0b8', 150, 0.2);
              addEffect('ichor', bt.x, bt.y, 9, ENEMY_TYPES[bt.type].color);
              pr.dead = true;
            } else {
              pr.x += (bdx / bd) * bmove;
              pr.y += (bdy / bd) * bmove;
              pr.angle = Math.atan2(bdy, bdx);
            }
          } else if (pr.type === 'rocket' || pr.type === 'sam') {
            // 유도탄 (미사일병 · 유도 미사일)
            // 2026-12-20 4차 개편: "미사일이 계속 쫓아다니는" 무한 궤도 선회(orbiting) 완전 수정 —
            //  ① 선회 반경(speed/turn) 안으로 들어오면 종말 직선 돌진(terminal dive)로 선회 제한 해제
            //  ② 근접 신관: 적 몸통에 닿으면 그 자리에서 즉시 명중 폭발
            //  ③ 거리가 줄지 않으면(정체) 0.28초 만에 종말 돌진 / ④ 수명(maxAge) 초과 시 반드시 폭발
            var rt = pr.target;
            if (!rt || rt.dead) {
              var nt = null, nd = 1e9;
              for (var ej = 0; ej < state.enemies.length; ej++) {
                var ce = state.enemies[ej];
                if (ce.dead) continue;
                var cd = Math.hypot(ce.x - pr.x, ce.y - pr.y);
                if (cd < nd && cd <= 260) { nd = cd; nt = ce; }
              }
              pr.target = nt; rt = nt;
              if (nt) { pr.tx = nt.x; pr.ty = nt.y; pr.lost = 0; pr.terminal = false; pr.stall = 0; pr.lastRd = nd; }
            }
            pr.age = (pr.age || 0) + dt;
            var rmove = pr.speed * dt;
            pr.trail -= dt;
            if (pr.trail <= 0) {
              pr.trail = 0.035;
              addEffect('smoke', pr.x, pr.y, pr.type === 'sam' ? 5 : 4, 'rgba(226,232,240,.75)');
            }
            var maxA = pr.maxAge || 2.8;
            if (rt && !rt.dead) {
              pr.tx = rt.x; pr.ty = rt.y;
              var rdx = pr.tx - pr.x, rdy = pr.ty - pr.y;
              var rd = Math.hypot(rdx, rdy);
              var desired = Math.atan2(rdy, rdx);
              var minTurnR = pr.speed / pr.turn; // 최소 선회 반경(px)
              if (rd <= Math.max(10, rt.r * 0.8 + 7)) {
                // 근접 신관 명중
                detonateHoming(pr, pr.tx, pr.ty, false);
              } else if (pr.age >= maxA) {
                // 수명 초과 — 반드시 폭발
                detonateHoming(pr, pr.tx, pr.ty, true);
              } else {
                if (!pr.terminal) {
                  var angErr = Math.abs(wrapAngle(desired - pr.angle));
                  if (rd <= minTurnR * 1.25 + rt.r || (angErr > 1.15 && rd < minTurnR * 2.4)) pr.terminal = true;
                  if ((pr.stall || 0) > 0.28) pr.terminal = true;
                }
                if (pr.terminal) {
                  pr.angle = desired; // 선회 제한 해제 — 표적 정면으로 직선 돌진
                } else {
                  pr.angle = angleLerp(pr.angle, desired, Math.min(1, dt * pr.turn));
                }
                if (rd <= rmove + 4) {
                  detonateHoming(pr, pr.tx, pr.ty, false);
                } else {
                  pr.x += Math.cos(pr.angle) * rmove;
                  pr.y += Math.sin(pr.angle) * rmove;
                  var prevRd = (pr.lastRd || (rd + rmove));
                  if (rd < prevRd - rmove * 0.2) pr.stall = 0; else pr.stall = (pr.stall || 0) + dt;
                  pr.lastRd = rd;
                }
              }
            } else {
              // 목표를 잃음 → 직진하다 잠시 뒤 공중 폭발(약한 스플래시)
              pr.lost = (pr.lost || 0) + dt;
              pr.x += Math.cos(pr.angle) * rmove;
              pr.y += Math.sin(pr.angle) * rmove;
              if (pr.lost > 0.5 || pr.age >= maxA || pr.x < -30 || pr.x > W + 30 || pr.y < -30 || pr.y > H + 30) {
                detonateHoming(pr, pr.x, pr.y, true);
              }
            }
          } else if (pr.type === 'shell') {
            var shT = pr.target;
            if (shT && !shT.dead) { pr.tx = shT.x; pr.ty = shT.y; }
            var sdx = pr.tx - pr.x, sdy = pr.ty - pr.y;
            var sd = Math.hypot(sdx, sdy);
            var smove = pr.speed * dt;
            pr.angle = Math.atan2(sdy, sdx);
            pr.trail -= dt;
            if (pr.trail <= 0) {
              pr.trail = 0.03;
              addEffect('smoke', pr.x, pr.y, 3.5, 'rgba(226,232,240,.6)');
            }
            if (sd <= smove + 6) {
              pr.dead = true;
              splashDamage(pr.tx, pr.ty, pr.splash, pr.damage, 0);
              addEffect('boom', pr.tx, pr.ty, pr.splash * 0.72, 'rgba(251,146,60,.75)');
              fxExplosion(pr.tx, pr.ty, pr.splash * 0.72, 0, pr.x, pr.y);
            } else {
              pr.x += (sdx / sd) * smove;
              pr.y += (sdy / sd) * smove;
            }
          } else if (pr.type === 'arty' || pr.type === 'mlrs') {
            pr.t += dt;
            var k = Math.min(1, pr.t / pr.dur);
            pr.x = pr.sx + (pr.tx - pr.sx) * k;
            pr.y = pr.sy + (pr.ty - pr.sy) * k;
            pr.h = Math.sin(k * Math.PI) * pr.arcH;
            if (k >= 1) {
              pr.dead = true;
              splashDamage(pr.tx, pr.ty, pr.splash, pr.damage, 0);
              addEffect('boom', pr.tx, pr.ty, pr.splash * (pr.type === 'arty' ? 0.82 : 0.7), 'rgba(251,146,60,.78)');
              addEffect('ring', pr.tx, pr.ty, pr.splash, 'rgba(255,220,150,.85)');
              for (var sm = 0; sm < (pr.type === 'arty' ? 5 : 3); sm++) {
                addEffect('smoke', pr.tx + rnd(-pr.splash * 0.4, pr.splash * 0.4), pr.ty + rnd(-pr.splash * 0.3, pr.splash * 0.3), 12, 'rgba(180,185,200,.6)');
              }
              // 2026-12-23 td2: 자주포·MLRS 착탄 대형 폭발(충격파·불티·파편·방향성 흔들림)
              fxExplosion(pr.tx, pr.ty, pr.splash * (pr.type === 'arty' ? 0.86 : 0.72), pr.type === 'arty' ? 1 : 0, pr.sx, pr.sy);
            }
          }
        }

        // 정리
        state.enemies = state.enemies.filter(function (x) { return !x.dead; });
        state.projectiles = state.projectiles.filter(function (x) { return !x.dead; });

        for (i = 0; i < state.effects.length; i++) {
          var fxi = state.effects[i];
          fxi.age += dt;
          if (fxi.vx || fxi.vy) {
            fxi.x += fxi.vx * dt; fxi.y += fxi.vy * dt;
            if (fxi.g) fxi.vy += fxi.g * dt;
            if (fxi.drag) { var dk = Math.max(0, 1 - fxi.drag * dt); fxi.vx *= dk; fxi.vy *= dk; }
            if (fxi.spin) fxi.rot = (fxi.rot || 0) + fxi.spin * dt;
          }
        }
        state.effects = state.effects.filter(function (f) { return f.age < f.life; });
        for (i = 0; i < state.floats.length; i++) {
          state.floats[i].age += dt;
          state.floats[i].y -= (state.floats[i].vy || 24) * dt;
        }
        state.floats = state.floats.filter(function (f) { return f.age < f.life; });

        // 웨이브 클리어
        if (state.status === 'wave' && state.spawnIdx >= state.spawnEvents.length && state.enemies.length === 0) {
          var bonus = 4 + state.wave;   // td3: 골드 1/5 경제 (기존 20+wave*4 → 4+wave)
          state.gold += bonus;
          state.wave += 1;
          state.status = 'ready';
          SND.play('clear');   // 웨이브 클리어
          TDSFX.play('clear', 140);
          // 2026-12-23 td2: 웨이브 클리어 배너 + 금빛 불티
          setBanner('웨이브 ' + (state.wave - 1) + ' 클리어!', '+' + bonus + 'G 보너스', '#ffe27a', 1.6);
          spawnEmbers(W / 2, H / 2, 14, ['#ffe27a', '#fff3c4', '#fbbf24'], 150, 0.8);
          updateWaveBtn();
          updateHud();
          updateSelectedPanel();
          showToast('웨이브 클리어! +' + bonus + 'G 보너스');
          addFloat(W / 2, H / 2 + 30, '웨이브 클리어 +' + bonus + 'G', '#fde047');
        }
      }

      function gameOver() {
        SND.play('gameover');
        if (state.status === 'over') return;
        state.status = 'over';
        clearSave();
        state.buildMode = null;
        state.selectedTowerId = null;
        state.hover = null;
        updateWaveBtn();
        updateHud();
        updateSelectedPanel();
        overP.textContent = '웨이브 ' + state.wave + '에서 군사기지가 함락됐어요 · 모은 골드 ' + Arcade.fmtNumber(state.gold) + 'G';
        overNewRec.hidden = !state.runNewRecord;
        overlay.classList.add('show');
      }

      function startWave() {
        if (state.status !== 'ready') return;
        SND.play('wave');   // 웨이브 시작
        // 2026-12-23 td2: 웨이브 시작 경적·배너, 5웨이브마다 보스 경고음
        TDSFX.play('waveHorn', 200);
        var isBossWave = (state.wave % 5 === 0);
        setBanner('웨이브 ' + state.wave + ' 시작!', isBossWave ? '⚠ 거대 포식충 출현!' : '', isBossWave ? '#ffb86b' : '#ffffff', 1.7);
        if (isBossWave) { TDSFX.play('bossHorn', 400); addShake(4.5, 0, 1, 0.4); }
        touched = true;
        state.spawnEvents = buildWave(state.wave);
        state.spawnIdx = 0;
        state.waveTime = 0;
        state.status = 'wave';
        if (state.wave > state.best) {
          state.best = state.wave;
          state.runNewRecord = true;
          Arcade.storage.set(BEST_KEY, state.best);
        }
        updateWaveBtn();
        updateHud();
        refreshStatusText();
      }

      function resetGame() {
        state.gold = 36;
        state.lives = BASE_LIVES;
        state.hpShown = BASE_LIVES;
        state.baseFlash = 0;
        state.shake = 0;
        state.shakeAmp = 0; state.shakeDur = 0.28; state.shakeDX = 0; state.shakeDY = 0;
        state.banner = null; state.combo = 0; state.comboT = 0; state.kills = 0;
        state.baseHits = 0;
        state.wave = 1;
        state.runNewRecord = false;
        state.status = 'ready';
        state.speed = 1;
        state.simTime = 0;
        state.enemies = [];
        state.towers = [];
        state.projectiles = [];
        state.effects = [];
        state.floats = [];
        state.spawnEvents = [];
        state.spawnIdx = 0;
        state.waveTime = 0;
        state.nextId = 1;
        state.buildMode = null;
        state.selectedTowerId = null;
        state.hover = null;
        touched = false;
        acc = 0;
        lastTs = 0;
        overlay.classList.remove('show');
        updateSpeedBtn();
        updateWaveBtn();
        updateHud();
        updateSelectedPanel();
        refreshStatusText();
      }

      function toggleSpeed() {
        state.speed = state.speed === 1 ? 2 : state.speed === 2 ? 3 : 1;
        acc = 0;
        updateSpeedBtn();
      }

      function toggleBuildMode(type) {
        if (state.status === 'over') return;
        if (state.buildMode === type) {
          state.buildMode = null;
        } else {
          if (state.gold < TOWER_DEFS[type].cost) {
            showToast('골드가 부족해요 (' + TOWER_DEFS[type].cost + 'G 필요)');
            TDSFX.play('deny', 80);
            return;
          }
          state.buildMode = type;
          state.selectedTowerId = null;
        }
        updateHud();
        updateSelectedPanel();
      }

      function handleCell(cell) {
        if (!cell || state.status === 'over') return;
        var idx = cell.r * COLS + cell.c;
        var existing = towerAt(cell.c, cell.r);

        if (state.buildMode) {
          var def = TOWER_DEFS[state.buildMode];
          if (existing) {
            state.buildMode = null;
            state.selectedTowerId = existing.id;
            updateHud();
            updateSelectedPanel();
            return;
          }
          if (isBaseCell(cell.c, cell.r)) {
            showToast('군사기지 위에는 지을 수 없어요');
            return;
          }
          if (PATH_SET[idx]) {
            showToast('도로 위에는 지을 수 없어요');
            return;
          }
          if ((cell.r & 1) !== 0) {
            showToast('바위·수풀 험지에는 지을 수 없어요 (짝수 행 설치 패드만)');
            return;
          }
          if (state.gold < def.cost) {
            showToast('골드가 부족해요 (' + def.cost + 'G 필요)');
            return;
          }
          state.gold -= def.cost;
          var tower = {
            id: state.nextId++,
            type: state.buildMode,
            c: cell.c,
            r: cell.r,
            x: cell.c * CELL + CELL / 2,
            y: cell.r * CELL + CELL / 2,
            level: 1,
            cd: 0,
            angle: -Math.PI / 2,
            invested: def.cost,
            recoil: 0,
            flash: 0,
            salvoLeft: 0,
            salvoTimer: 0,
            missileLeft: 0,
            missileTimer: 0,
            beam: null
          };
          state.towers.push(tower);
          touched = true;
          SND.play('build');
          TDSFX.play('place', 60);
          addEffect('ring', tower.x, tower.y, CELL * 0.95, 'rgba(255,255,255,.95)');
          addEffect('shock', tower.x, tower.y, CELL * 0.6, def.light);
          spawnSmoke(tower.x, tower.y + 6, 4, 22, 'rgba(214,206,188,.5)');
          spawnSparks(tower.x, tower.y, 5, def.light, 150, 0.26);
          addShake(1.6, 0, 1, 0.12);
          addFloat(tower.x, tower.y - 22, '-' + def.cost + 'G', '#fca5a5');
          if (state.gold < def.cost) state.buildMode = null;
          updateHud();
          updateSelectedPanel();
          return;
        }

        if (existing) {
          state.selectedTowerId = existing.id;
        } else {
          state.selectedTowerId = null;
        }
        updateHud();
        updateSelectedPanel();
      }

      function upgradeSelected() {
        var t = state.selectedTowerId ? findTower(state.selectedTowerId) : null;
        if (!t) return;
        var def = TOWER_DEFS[t.type];
        if (t.level >= def.levels.length) {
          showToast('이미 최고 레벨이에요');
          return;
        }
        var cost = def.upgradeCosts[t.level - 1];
        if (state.gold < cost) {
          showToast('골드가 부족해요 (' + cost + 'G 필요)');
          return;
        }
        state.gold -= cost;
        SND.play('upgrade');
        TDSFX.play('upgrade', 60);
        t.invested += cost;
        t.level += 1;
        touched = true;
        addEffect('ring', t.x, t.y, CELL * 1.2, 'rgba(251,191,36,.95)');
        addEffect('shock', t.x, t.y, CELL * 0.85, 'rgba(255,230,140,.95)');
        spawnEmbers(t.x, t.y, 10, ['#ffe27a', '#fde68a', '#fff7d6'], 110, 0.6);
        spawnSparks(t.x, t.y, 6, '#fff3c4', 170, 0.28);
        addShake(2.0, 0, 1, 0.14);
        addFloat(t.x, t.y - 24, 'Lv.' + t.level, '#fde68a');
        updateHud();
        updateSelectedPanel();
        showToast(def.name + ' Lv.' + t.level + ' 업그레이드!');
      }

      function sellSelected() {
        var t = state.selectedTowerId ? findTower(state.selectedTowerId) : null;
        if (!t) return;
        var refund = Math.floor(t.invested * 0.6);
        SND.play('click');
        TDSFX.play('sell', 60);
        state.gold += refund;
        state.towers = state.towers.filter(function (x) { return x.id !== t.id; });
        state.selectedTowerId = null;
        spawnEmbers(t.x, t.y, 7, ['#fde047', '#fbbf24', '#fff3c4'], 120, 0.5);
        spawnSmoke(t.x, t.y, 2, 16, 'rgba(210,206,196,.45)');
        addFloat(t.x, t.y - 16, '+' + refund + 'G', '#fde047');
        updateHud();
        updateSelectedPanel();
        showToast('타워를 판매했어요 (+' + refund + 'G)');
      }

      function cellFromClient(clientX, clientY) {
        var rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return null;
        var x = (clientX - rect.left) * (W / rect.width);
        var y = (clientY - rect.top) * (H / rect.height);
        var c = Math.floor(x / CELL), r = Math.floor(y / CELL);
        if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return null;
        return { c: c, r: r };
      }

      /* ── 입력 이벤트 ─────────────────────────── */
      canvas.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        handleCell(cellFromClient(e.clientX, e.clientY));
      }, { signal: ac.signal });

      canvas.addEventListener('pointermove', function (e) {
        if (e.pointerType === 'touch') return;
        state.hover = cellFromClient(e.clientX, e.clientY);
      }, { signal: ac.signal });

      canvas.addEventListener('pointerleave', function () {
        state.hover = null;
      }, { signal: ac.signal });

      shopEl.addEventListener('click', function (e) {
        var btn = e.target.closest('.td-shop-btn');
        if (!btn) return;
        toggleBuildMode(btn.getAttribute('data-tower'));
        btn.blur();
      }, { signal: ac.signal });

      speedBtn.addEventListener('click', function () { toggleSpeed(); speedBtn.blur(); }, { signal: ac.signal });
      resetBtn.addEventListener('click', function () { resetGame(); resetBtn.blur(); }, { signal: ac.signal });
      waveBtn.addEventListener('click', function () { startWave(); waveBtn.blur(); }, { signal: ac.signal });
      upgradeBtn.addEventListener('click', function () { upgradeSelected(); upgradeBtn.blur(); }, { signal: ac.signal });
      sellBtn.addEventListener('click', function () { sellSelected(); sellBtn.blur(); }, { signal: ac.signal });
      retryBtn.addEventListener('click', function () { resetGame(); retryBtn.blur(); }, { signal: ac.signal });

      window.addEventListener('keydown', function (e) {
        if (destroyed) return;
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        var tag = e.target && e.target.tagName ? e.target.tagName : '';
        var onControl = tag === 'BUTTON' || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
        var key = e.key;

        if (key >= '1' && key <= '7') {
          toggleBuildMode(TOWER_ORDER[Number(key) - 1]);
        } else if (key === 'f' || key === 'F') { toggleSpeed(); }
        else if (key === 'u' || key === 'U') { upgradeSelected(); }
        else if (key === 'Escape') {
          state.buildMode = null;
          state.selectedTowerId = null;
          updateHud();
          updateSelectedPanel();
        } else if (key === ' ' || key === 'Enter') {
          if (onControl) return;
          e.preventDefault();
          if (state.status === 'ready') startWave();
        }
      }, { signal: ac.signal });

      /* ── 렌더링 ──────────────────────────────── */
      function drawBeams() {
        for (var i = 0; i < state.towers.length; i++) {
          var t = state.towers[i];
          if (!t.beam) continue;
          var b = t.beam;
          var pul = 0.75 + 0.25 * Math.sin(state.simTime * 30 + t.id);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.lineCap = 'round';
          ctx.strokeStyle = 'rgba(34,211,238,' + (0.32 * pul).toFixed(2) + ')';
          ctx.lineWidth = 15;
          ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
          ctx.strokeStyle = 'rgba(125,243,255,' + (0.8 * pul).toFixed(2) + ')';
          ctx.lineWidth = 6;
          ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
          // 2026-12-23 td2: 빔 마디 펄스 + 발사구 플레어
          var bln = Math.hypot(b.x2 - b.x1, b.y2 - b.y1);
          var segN = Math.max(2, Math.floor(bln / 14));
          var phase = (state.simTime * 3.2 + t.id * 0.37) % 1;
          for (var bi = 0; bi < segN; bi++) {
            var bt2 = (bi + phase) / segN;
            if (bt2 > 1) continue;
            ctx.fillStyle = 'rgba(255,255,255,' + (0.75 * pul).toFixed(2) + ')';
            ctx.beginPath(); ctx.arc(b.x1 + (b.x2 - b.x1) * bt2, b.y1 + (b.y2 - b.y1) * bt2, 2.1, 0, TAU); ctx.fill();
          }
          var og = ctx.createRadialGradient(b.x1, b.y1, 0.5, b.x1, b.y1, 13);
          og.addColorStop(0, 'rgba(255,255,255,.95)'); og.addColorStop(0.5, 'rgba(125,243,255,.6)'); og.addColorStop(1, 'rgba(34,211,238,0)');
          ctx.fillStyle = og; ctx.beginPath(); ctx.arc(b.x1, b.y1, 13, 0, TAU); ctx.fill();
          var hg = ctx.createRadialGradient(b.x2, b.y2, 1, b.x2, b.y2, 16);
          hg.addColorStop(0, 'rgba(255,255,255,.95)');
          hg.addColorStop(0.4, 'rgba(125,243,255,.8)');
          hg.addColorStop(1, 'rgba(34,211,238,0)');
          ctx.fillStyle = hg;
          ctx.beginPath(); ctx.arc(b.x2, b.y2, 16, 0, TAU); ctx.fill();
          ctx.restore();
        }
      }

      function drawBaseDynamic(time) {
        // 회전 레이더 접시 (기지 왼쪽 아래 받침 위)
        ctx.save();
        ctx.translate(1066, 563);
        var ra = time * 1.8;
        ctx.fillStyle = '#eef3f8';
        ctx.beginPath(); ctx.ellipse(0, 0, 14, 5.4, ra, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#33475c'; ctx.lineWidth = 2; ctx.stroke();
        ctx.strokeStyle = 'rgba(20,170,205,.85)'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(ra) * 14, Math.sin(ra) * 5.4); ctx.stroke();
        ctx.fillStyle = '#20b8d8';
        ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, TAU); ctx.fill();
        ctx.restore();
        // 경고등 점멸 (지휘소 지붕 안테나 위)
        var bl = 0.4 + 0.6 * Math.abs(Math.sin(time * 3));
        ctx.fillStyle = 'rgba(255,80,80,' + bl.toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(1132, 505, 4, 0, TAU); ctx.fill();
        // 지휘소 창문 불빛 맥박
        ctx.fillStyle = 'rgba(30,190,220,' + (0.65 + 0.3 * Math.sin(time * 2.2)).toFixed(2) + ')';
        rr(ctx, 1137, 536, 10, 8, 2); ctx.fill();
        rr(ctx, 1152, 536, 10, 8, 2); ctx.fill();
        // 기지 피격 번쩍임 · 충격파
        if (state.baseFlash > 0) {
          var bf = Math.min(1, state.baseFlash / 0.32);
          ctx.save();
          ctx.globalAlpha = bf * 0.42;
          ctx.fillStyle = '#ffd9d9';
          rr(ctx, 1036, 476, 168, 124, 10); ctx.fill();
          ctx.restore();
          ctx.save();
          ctx.globalAlpha = bf;
          ctx.strokeStyle = '#ff5a5a'; ctx.lineWidth = 2 + 4 * bf;
          ctx.beginPath(); ctx.arc(HQ_DOOR.x - 2, HQ_DOOR.y, 12 + (1 - bf) * 62, 0, TAU); ctx.stroke();
          ctx.restore();
          drawMuzzle(ctx, HQ_DOOR.x - 8, HQ_DOOR.y, 22 + (1 - bf) * 24, 'rgba(255,230,140,' + (bf * 0.95).toFixed(2) + ')');
        }
      }
      var SANS_FONT = '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';

      // 기지 자체 위에 항상 선명하게 보이는 큰 HP 게이지 + 숫자 (기지 HP 18 / 20)
      function drawBaseHpBar(time) {
        var hp = state.lives, maxLives = BASE_LIVES;
        var ratio = clamp(hp / maxLives, 0, 1);
        var x = 1046, y = 486, w = 148, h = 35;
        var flash = state.baseFlash > 0 ? Math.min(1, state.baseFlash / 0.32) : 0;
        ctx.save();
        // 3D 판넬
        var pg = ctx.createLinearGradient(0, y, 0, y + h);
        pg.addColorStop(0, '#2c4379'); pg.addColorStop(1, '#16244d');
        rr(ctx, x, y, w, h, 9); ctx.fillStyle = pg; ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = flash > 0 ? 'rgba(255,110,110,' + (0.55 + 0.45 * flash).toFixed(2) + ')' : 'rgba(125,243,255,.85)';
        ctx.stroke();
        // 안쪽 베벨 하이라이트
        ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 1.2;
        rr(ctx, x + 2.2, y + 2.2, w - 4.4, h - 4.4, 7); ctx.stroke();
        // 문구: 🛡️ 기지 HP  /  현재 / 최대
        ctx.textBaseline = 'middle';
        ctx.font = '900 11px ' + SANS_FONT;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#ffe27a';
        ctx.fillText('🛡️ 기지 HP', x + 7, y + 11);
        ctx.textAlign = 'right';
        ctx.fillStyle = ratio > 0.5 ? '#ffffff' : ratio > 0.25 ? '#ffe066' : '#ff7b7b';
        ctx.fillText(hp + ' / ' + maxLives, x + w - 7, y + 11);
        // HP 바 트랙
        var bx2 = x + 6, bw2 = w - 12, by2 = y + 18, bh2 = 13;
        rr(ctx, bx2, by2, bw2, bh2, 6.5); ctx.fillStyle = '#0f1936'; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.lineWidth = 1; ctx.stroke();
        // 방금 잃은 HP 잔상 (천천히 줄어드는 붉은 바)
        var shown = clamp(state.hpShown / maxLives, 0, 1);
        if (shown > ratio + 0.002) {
          rr(ctx, bx2, by2, Math.max(4, bw2 * shown), bh2, 6.5);
          ctx.fillStyle = 'rgba(255,110,100,.8)'; ctx.fill();
        }
        // 현재 HP 필
        if (ratio > 0.001) {
          var fw = Math.max(5, bw2 * ratio);
          var fg2 = ctx.createLinearGradient(0, by2, 0, by2 + bh2);
          if (ratio > 0.5) { fg2.addColorStop(0, '#86efac'); fg2.addColorStop(0.5, '#22c55e'); fg2.addColorStop(1, '#15803d'); }
          else if (ratio > 0.25) { fg2.addColorStop(0, '#fde68a'); fg2.addColorStop(0.5, '#facc15'); fg2.addColorStop(1, '#a16207'); }
          else { fg2.addColorStop(0, '#fca5a5'); fg2.addColorStop(0.5, '#ef4444'); fg2.addColorStop(1, '#991b1b'); }
          rr(ctx, bx2, by2, fw, bh2, 6.5); ctx.fillStyle = fg2; ctx.fill();
          // 유리 광택
          ctx.save(); ctx.globalAlpha = 0.32; ctx.fillStyle = '#ffffff';
          rr(ctx, bx2 + 2, by2 + 1.6, Math.max(2, fw - 4), bh2 * 0.42, 3); ctx.fill();
          ctx.restore();
          // 위험 시 맥박
          if (ratio <= 0.25) {
            ctx.save();
            ctx.globalAlpha = 0.25 + 0.25 * Math.sin(time * 9);
            rr(ctx, bx2, by2, fw, bh2, 6.5); ctx.fillStyle = '#ff4d4d'; ctx.fill();
            ctx.restore();
          }
        }
        // 5칸 눈금
        ctx.strokeStyle = 'rgba(8,12,30,.6)'; ctx.lineWidth = 1.4;
        for (var tk = 1; tk < 4; tk++) {
          var tx2 = bx2 + bw2 * (tk / 4);
          ctx.beginPath(); ctx.moveTo(tx2, by2 + 1.5); ctx.lineTo(tx2, by2 + bh2 - 1.5); ctx.stroke();
        }
        // 피격 시 테두리 번쩍
        if (flash > 0) {
          rr(ctx, x - 2, y - 2, w + 4, h + 4, 11);
          ctx.strokeStyle = 'rgba(255,80,80,' + (flash * 0.95).toFixed(2) + ')';
          ctx.lineWidth = 3.5; ctx.stroke();
        }
        ctx.restore();
      }

      function draw() {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.globalAlpha = 1;

        // 화면 흔들림 (2026-12-23 td2: 방향성 — 폭발·기지 피격 방향으로 편향)
        var shk = state.shake > 0 ? Math.min(1, state.shake / (state.shakeDur || 0.28)) : 0;
        ctx.save();
        if (shk > 0) {
          var sAmp = (state.shakeAmp || 5) * shk;
          var sdx = state.shakeDX || 0, sdy = state.shakeDY || 0;
          var sOsc = Math.sin(state.simTime * 95) * sAmp;
          var sOsc2 = Math.cos(state.simTime * 81) * sAmp * 0.62;
          var sOx = (sdx !== 0 ? sOsc * (sdx > 0 ? 1 : -1) : sOsc2);
          var sOy = (sdy !== 0 ? sOsc * (sdy > 0 ? 1 : -1) * (sdx !== 0 ? 0.55 : 1) : sOsc2 * 0.9);
          ctx.fillStyle = '#2f6f8f'; ctx.fillRect(-10, -10, W + 20, H + 20);
          ctx.translate(sOx, sOy);
        }
        ctx.drawImage(bgLayer, 0, 0, W, H);

        // 구름 그림자
        for (var cl = 0; cl < 3; cl++) {
          var clx = ((state.simTime * (10 + cl * 5) + cl * 320) % (W + 360)) - 180;
          var cly = 120 + cl * 190;
          ctx.fillStyle = 'rgba(26,62,24,.07)';
          ctx.beginPath(); ctx.ellipse(clx, cly, 130, 48, 0, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.ellipse(clx + 66, cly + 18, 76, 30, 0, 0, TAU); ctx.fill();
        }

        drawBaseDynamic(state.simTime);

        // 생체 균열 구멍(적 출현 포탈) 맥박 발광
        (function () {
          var ep = 0.45 + 0.35 * Math.sin(state.simTime * 3.2);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          var eg = ctx.createRadialGradient(8, 61, 2, 8, 61, 30);
          eg.addColorStop(0, 'rgba(190,242,100,' + (0.5 * ep + 0.18).toFixed(2) + ')');
          eg.addColorStop(0.5, 'rgba(147,51,234,' + (0.32 * ep).toFixed(2) + ')');
          eg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = eg;
          ctx.beginPath(); ctx.arc(8, 61, 30, 0, TAU); ctx.fill();
          ctx.restore();
        })();

        // 설치 가능 칸 하이라이트
        if (state.buildMode && state.status !== 'over') {
          ctx.save();
          ctx.globalAlpha = 0.68 + Math.sin(state.simTime * 5) * 0.26;
          ctx.drawImage(hlLayer, 0, 0, W, H);
          ctx.restore();
        }

        // 선택한 타워 사거리
        var selT = state.selectedTowerId ? findTower(state.selectedTowerId) : null;
        if (selT) {
          var selSt = TOWER_DEFS[selT.type].levels[selT.level - 1];
          drawRangeCircle(ctx, selT.x, selT.y, selSt.range, 'rgba(37,99,235,.9)');
        }

        // 마우스 호버 미리보기
        if (state.buildMode && state.status !== 'over' && state.hover) {
          var hc = state.hover;
          var hx = hc.c * CELL, hy = hc.r * CELL;
          var hdef = TOWER_DEFS[state.buildMode];
          var valid = validCell(hc.c, hc.r) && !towerAt(hc.c, hc.r);
          if (valid) {
            drawRangeCircle(ctx, hx + CELL / 2, hy + CELL / 2, hdef.levels[0].range, 'rgba(22,163,74,.85)');
            ctx.fillStyle = 'rgba(34,197,94,.22)';
            rr(ctx, hx + 2, hy + 2, CELL - 4, CELL - 4, 10);
            ctx.fill();
            ctx.strokeStyle = '#16a34a';
            ctx.lineWidth = 2.5;
            ctx.stroke();
            ctx.save();
            ctx.globalAlpha = 0.55;
            drawTowerShape(ctx, { x: hx + CELL / 2, y: hy + CELL / 2, type: state.buildMode, level: 1, angle: -Math.PI / 2 }, state.simTime);
            ctx.restore();
          } else {
            ctx.fillStyle = 'rgba(220,38,38,.18)';
            rr(ctx, hx + 2, hy + 2, CELL - 4, CELL - 4, 10);
            ctx.fill();
            ctx.strokeStyle = '#dc2626';
            ctx.lineWidth = 2.5;
            ctx.stroke();
          }
        }

        // 선택된 타워 칸 강조 + 업그레이드 배지
        if (selT) {
          ctx.strokeStyle = '#ffd166';
          ctx.lineWidth = 3.4;
          ctx.save();
          ctx.shadowColor = 'rgba(255,210,90,.9)'; ctx.shadowBlur = 8;
          rr(ctx, selT.c * CELL + 3, selT.r * CELL + 3, CELL - 6, CELL - 6, 10);
          ctx.stroke();
          ctx.restore();
          if (selT.level < 5) {
            var upBob = Math.sin(state.simTime * 5) * 2;
            ctx.save();
            ctx.translate(selT.x, selT.y - CELL * 0.98 + upBob);
            ctx.fillStyle = 'rgba(255,206,60,.97)';
            rr(ctx, -30, -11, 60, 22, 11); ctx.fill();
            ctx.strokeStyle = '#1c2258'; ctx.lineWidth = 2; ctx.stroke();
            ctx.fillStyle = '#1c1226';
            ctx.font = '900 11px ' + SANS_FONT;
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText('⬆ 업그레이드', 0, 1);
            ctx.restore();
          }
        }

        // 적
        var enemyOrder = state.enemies.slice().sort(function (a, b) { return a.y - b.y; });
        for (var j = 0; j < enemyOrder.length; j++) drawEnemy(ctx, enemyOrder[j], state.simTime);

        // 타워 (아래쪽이 위에 보이게)
        var towerOrder = state.towers.slice().sort(function (a, b) { return a.y - b.y; });
        for (var i = 0; i < towerOrder.length; i++) drawTowerShape(ctx, towerOrder[i], state.simTime);

        // 레이저 빔
        drawBeams();

        // 발사체
        for (var k = 0; k < state.projectiles.length; k++) {
          var pr = state.projectiles[k];
          if (pr.type === 'bullet') {
            var bx = pr.x, by = pr.y;
            ctx.save();
            ctx.translate(bx, by);
            ctx.rotate(pr.angle || 0);
            // 2026-12-23 td2: 밝은 예광탄 트레이서 (외곽 글로우 + 코어 + 탄두 플레어)
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = 'rgba(255,224,130,.28)'; ctx.lineWidth = 8; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(3, 0); ctx.stroke();
            ctx.globalCompositeOperation = 'source-over';
            var tg = ctx.createLinearGradient(-26, 0, 4, 0);
            tg.addColorStop(0, 'rgba(253,230,138,0)'); tg.addColorStop(1, 'rgba(253,230,138,.98)');
            ctx.strokeStyle = tg; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(3, 0); ctx.stroke();
            ctx.globalCompositeOperation = 'lighter';
            var hg3 = ctx.createRadialGradient(3, 0, 0.4, 3, 0, 7);
            hg3.addColorStop(0, 'rgba(255,252,225,.98)'); hg3.addColorStop(0.5, 'rgba(255,220,120,.55)'); hg3.addColorStop(1, 'rgba(255,200,80,0)');
            ctx.fillStyle = hg3; ctx.beginPath(); ctx.arc(3, 0, 7, 0, TAU); ctx.fill();
            ctx.globalCompositeOperation = 'source-over';
            ctx.fillStyle = '#fff7cc';
            ctx.beginPath(); ctx.arc(3, 0, 2.2, 0, TAU); ctx.fill();
            ctx.restore();
          } else if (pr.type === 'rocket' || pr.type === 'sam' || pr.type === 'shell') {
            var py = pr.y;
            var arc = 0;
            if (pr.type === 'shell') { // 살짝 포물선 느낌
              arc = 0;
            }
            ctx.save();
            ctx.translate(pr.x, py + arc);
            ctx.rotate(pr.angle || 0);
            // 추진 화염
            ctx.globalCompositeOperation = 'lighter';
            var fg = ctx.createRadialGradient(-10, 0, 1, -10, 0, 12);
            fg.addColorStop(0, 'rgba(255,248,210,.95)');
            fg.addColorStop(0.4, 'rgba(255,170,60,.85)');
            fg.addColorStop(1, 'rgba(255,90,20,0)');
            ctx.fillStyle = fg;
            ctx.beginPath(); ctx.arc(-10, 0, 12, 0, TAU); ctx.fill();
            ctx.globalCompositeOperation = 'source-over';
            if (pr.type === 'sam') {
              ctx.fillStyle = '#f8fafc';
              rr(ctx, -10, -2.6, 22, 5.2, 2.4); ctx.fill();
              ctx.fillStyle = '#ef4444';
              ctx.beginPath(); ctx.moveTo(12, -2.6); ctx.lineTo(18, 0); ctx.lineTo(12, 2.6); ctx.closePath(); ctx.fill();
              ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.2; ctx.stroke();
            } else if (pr.type === 'rocket') {
              ctx.fillStyle = '#475569';
              rr(ctx, -10, -3, 20, 6, 2.4); ctx.fill();
              ctx.fillStyle = '#ef4444';
              ctx.beginPath(); ctx.moveTo(10, -3); ctx.lineTo(16, 0); ctx.lineTo(10, 3); ctx.closePath(); ctx.fill();
              ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.2; ctx.stroke();
            } else {
              // tank shell
              ctx.fillStyle = '#1e293b';
              rr(ctx, -8, -2.6, 18, 5.2, 2); ctx.fill();
              ctx.fillStyle = '#fde68a';
              ctx.beginPath(); ctx.arc(10, 0, 3.2, 0, TAU); ctx.fill();
            }
            ctx.restore();
          } else if (pr.type === 'arty' || pr.type === 'mlrs') {
            // 착탄 지점 예고 링
            ctx.save();
            ctx.strokeStyle = pr.type === 'arty' ? 'rgba(255,120,80,.55)' : 'rgba(255,120,180,.45)';
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 5]);
            ctx.beginPath(); ctx.ellipse(pr.tx, pr.ty, pr.splash * 0.72, pr.splash * 0.4, 0, 0, TAU); ctx.stroke();
            ctx.restore();
            // 비행체 (공중 높이)
            var airY = pr.y - pr.h;
            ctx.fillStyle = 'rgba(10,18,50,.22)';
            ctx.beginPath(); ctx.ellipse(pr.x, pr.y + 2, 6, 2.6, 0, 0, TAU); ctx.fill();
            ctx.save();
            ctx.translate(pr.x, airY);
            ctx.rotate(Math.atan2(pr.ty - pr.sy, pr.tx - pr.sx));
            ctx.globalCompositeOperation = 'lighter';
            var fg2 = ctx.createRadialGradient(-10, 0, 1, -10, 0, 14);
            fg2.addColorStop(0, 'rgba(255,248,210,.95)');
            fg2.addColorStop(0.4, 'rgba(255,170,60,.85)');
            fg2.addColorStop(1, 'rgba(255,90,20,0)');
            ctx.fillStyle = fg2;
            ctx.beginPath(); ctx.arc(-10, 0, 14, 0, TAU); ctx.fill();
            ctx.globalCompositeOperation = 'source-over';
            if (pr.type === 'arty') {
              ctx.fillStyle = '#2f3550';
              rr(ctx, -10, -4, 20, 8, 3.5); ctx.fill();
              ctx.fillStyle = '#ff9f1c';
              ctx.beginPath(); ctx.moveTo(10, -4); ctx.lineTo(17, 0); ctx.lineTo(10, 4); ctx.closePath(); ctx.fill();
              ctx.strokeStyle = '#111827'; ctx.lineWidth = 1.4; ctx.stroke();
            } else {
              ctx.fillStyle = '#f9a8d4';
              rr(ctx, -9, -3, 17, 6, 2.5); ctx.fill();
              ctx.fillStyle = '#db2777';
              ctx.beginPath(); ctx.moveTo(8, -3); ctx.lineTo(14, 0); ctx.lineTo(8, 3); ctx.closePath(); ctx.fill();
              ctx.strokeStyle = '#500724'; ctx.lineWidth = 1.2; ctx.stroke();
            }
            ctx.restore();
          }
        }

        // 효과
        for (var m = 0; m < state.effects.length; m++) {
          var f = state.effects[m];
          var fk = Math.min(1, f.age / f.life);
          var ease = 1 - Math.pow(1 - fk, 3);
          var rad = Math.max(1, f.r * ease);
          ctx.save();
          ctx.globalAlpha = 1 - fk;
          if (f.type === 'ring') {
            ctx.strokeStyle = f.color;
            ctx.lineWidth = 1.5 + 4 * (1 - fk);
            ctx.beginPath(); ctx.ellipse(f.x, f.y + 4, rad, rad * 0.55, 0, 0, TAU); ctx.stroke();
          } else if (f.type === 'boom') {
            var br = Math.max(1, f.r * (0.45 + 0.55 * ease));
            var bgr = ctx.createRadialGradient(f.x - br * 0.2, f.y - br * 0.3, 1, f.x, f.y, br);
            bgr.addColorStop(0, 'rgba(255,255,240,.98)');
            bgr.addColorStop(0.35, 'rgba(255,214,90,.94)');
            bgr.addColorStop(0.7, 'rgba(255,120,30,.82)');
            bgr.addColorStop(1, 'rgba(255,60,20,0)');
            ctx.fillStyle = bgr;
            ctx.beginPath(); ctx.arc(f.x, f.y - 4, br, 0, TAU); ctx.fill();
            ctx.strokeStyle = 'rgba(255,220,150,.9)';
            ctx.lineWidth = 3 * (1 - fk) + 1;
            ctx.beginPath(); ctx.ellipse(f.x, f.y + 5, rad, rad * 0.5, 0, 0, TAU); ctx.stroke();
            for (var sp = 0; sp < 7; sp++) {
              var sa = sp * 0.9 + f.age * 12;
              var sd = rad * (0.5 + (sp % 3) * 0.3);
              ctx.fillStyle = sp % 2 ? '#ffe27a' : '#ff9f1c';
              ctx.beginPath(); ctx.arc(f.x + Math.cos(sa) * sd, f.y - 4 + Math.sin(sa) * sd * 0.8, 2.8 * (1 - fk), 0, TAU); ctx.fill();
            }
            // 2026-12-23 td2: 폭발 코어 화이트 플래시
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = (1 - fk) * 0.85;
            ctx.fillStyle = '#fffbe6';
            ctx.beginPath(); ctx.arc(f.x, f.y - 4, br * 0.42, 0, TAU); ctx.fill();
            ctx.restore();
          } else if (f.type === 'burst') {
            ctx.strokeStyle = f.color;
            ctx.lineWidth = 2.5;
            for (var bs = 0; bs < 6; bs++) {
              var ba = bs / 6 * TAU + f.age * 6;
              ctx.beginPath();
              ctx.moveTo(f.x + Math.cos(ba) * rad * 0.4, f.y + Math.sin(ba) * rad * 0.4);
              ctx.lineTo(f.x + Math.cos(ba) * rad, f.y + Math.sin(ba) * rad);
              ctx.stroke();
            }
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.arc(f.x, f.y, Math.max(1, 5 * (1 - fk)), 0, TAU); ctx.fill();
          } else if (f.type === 'smoke') {
            var sr = f.r * (0.6 + fk * 1.6);
            ctx.fillStyle = f.color;
            ctx.globalAlpha = (1 - fk) * 0.55;
            ctx.beginPath(); ctx.arc(f.x + Math.sin(f.age * 20 + f.x) * 3, f.y - fk * 10, sr, 0, TAU); ctx.fill();
          } else if (f.type === 'ichor') {
            // 보라·초록 생체 체액 스플래시 (외계 괴물 피격·섬멸 연출)
            ctx.fillStyle = 'rgba(120,60,190,.25)';
            ctx.beginPath(); ctx.arc(f.x, f.y, rad * 0.55, 0, TAU); ctx.fill();
            for (var ic = 0; ic < 10; ic++) {
              var ia = ic * 0.72 + f.x * 0.05;
              var idist = rad * (0.35 + (ic % 3) * 0.3);
              var ix = f.x + Math.cos(ia) * idist;
              var iy = f.y + Math.sin(ia) * idist * 0.85 + fk * fk * 16;
              ctx.fillStyle = ic % 2 === 0 ? '#a3e635' : (f.color || '#c084fc');
              ctx.beginPath();
              ctx.arc(ix, iy, Math.max(0.7, (3.6 - (ic % 2) * 0.9) * (1 - fk * 0.7)), 0, TAU);
              ctx.fill();
            }
          } else if (f.type === 'spark') {
            // 2026-12-23 td2: 잔광 스파크 (궤적 선분)
            var sA = Math.atan2(f.vy || 0, f.vx || 1);
            var sL = Math.max(2, (f.r || 5) * (1 - fk * 0.45));
            ctx.strokeStyle = f.color; ctx.lineWidth = Math.max(1, 2.2 * (1 - fk)); ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x - Math.cos(sA) * sL, f.y - Math.sin(sA) * sL); ctx.stroke();
          } else if (f.type === 'ember') {
            // 불티 (가산 발광 구체)
            ctx.globalCompositeOperation = 'lighter';
            var erg = ctx.createRadialGradient(f.x, f.y, 0.3, f.x, f.y, f.r * 1.6);
            erg.addColorStop(0, '#fffbe6'); erg.addColorStop(0.45, f.color); erg.addColorStop(1, 'rgba(255,120,30,0)');
            ctx.fillStyle = erg; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * 1.6, 0, TAU); ctx.fill();
          } else if (f.type === 'debris') {
            // 파편 (회전하는 금속·껍질 조각)
            ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot || 0);
            ctx.fillStyle = f.color; ctx.fillRect(-f.r, -f.r * 0.55, f.r * 2, f.r * 1.1);
            ctx.strokeStyle = 'rgba(20,20,20,.55)'; ctx.lineWidth = 0.8; ctx.strokeRect(-f.r, -f.r * 0.55, f.r * 2, f.r * 1.1);
            ctx.restore();
          } else if (f.type === 'frost') {
            // 레이저 서리 결정 파티클
            ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot || 0);
            ctx.strokeStyle = f.color; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(-f.r, 0); ctx.lineTo(f.r, 0); ctx.moveTo(0, -f.r); ctx.lineTo(0, f.r);
            ctx.moveTo(-f.r * 0.6, -f.r * 0.6); ctx.lineTo(f.r * 0.6, f.r * 0.6); ctx.moveTo(-f.r * 0.6, f.r * 0.6); ctx.lineTo(f.r * 0.6, -f.r * 0.6); ctx.stroke();
            ctx.restore();
          } else if (f.type === 'shock') {
            // 충격파 링
            ctx.strokeStyle = f.color; ctx.lineWidth = Math.max(1, 5 * (1 - fk));
            ctx.beginPath(); ctx.arc(f.x, f.y, rad, 0, TAU); ctx.stroke();
          } else if (f.type === 'flash') {
            // 2026-12-23 td2: 총구 섬광 — 가산 글로우 + 별 모양 플래시
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            var fg3 = ctx.createRadialGradient(f.x, f.y, 0.5, f.x, f.y, f.r * 2.4);
            fg3.addColorStop(0, 'rgba(255,255,240,.95)'); fg3.addColorStop(0.45, f.color); fg3.addColorStop(1, 'rgba(255,200,80,0)');
            ctx.fillStyle = fg3; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * 2.4, 0, TAU); ctx.fill();
            drawMuzzle(ctx, f.x, f.y, f.r * (1.35 - fk * 0.4), f.color);
            ctx.restore();
          } else {
            var hg2 = ctx.createRadialGradient(f.x, f.y, 1, f.x, f.y, rad);
            hg2.addColorStop(0, '#ffffff'); hg2.addColorStop(0.5, f.color); hg2.addColorStop(1, 'rgba(253,230,138,0)');
            ctx.fillStyle = hg2;
            ctx.beginPath(); ctx.arc(f.x, f.y, rad, 0, TAU); ctx.fill();
          }
          ctx.restore();
        }
        ctx.restore(); // 화면 흔들림 해제

        // 기지 HP 게이지 — 흔들림과 무관하게 맨 위에 항상 선명하게 고정 표시
        drawBaseHpBar(state.simTime);

        // 떠오르는 글자
        for (var n = 0; n < state.floats.length; n++) {
          var fl = state.floats[n];
          var lk = Math.min(1, fl.age / fl.life);
          var fsz = fl.size || 15;
          ctx.save();
          ctx.globalAlpha = 1 - lk * lk;
          var pop = fsz >= 20 ? 1 + 0.3 * Math.max(0, 1 - fl.age * 9) : 1;
          ctx.translate(fl.x, fl.y);
          ctx.scale(pop, pop);
          ctx.font = (fsz >= 20 ? '900 ' : 'bold ') + fsz + 'px Pretendard, -apple-system, "Malgun Gothic", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.lineWidth = Math.max(3, fsz * 0.22);
          ctx.strokeStyle = 'rgba(15,23,42,.85)';
          ctx.strokeText(fl.text, 0, 0);
          ctx.fillStyle = fl.color;
          ctx.fillText(fl.text, 0, 0);
          ctx.restore();
        }

        // 2026-12-23 td2: 웨이브 시작/클리어 배너 연출 (스케일 팝 + 페이드아웃)
        if (state.banner) {
          var bn = state.banner;
          var bk = Math.min(1, bn.age / bn.life);
          var bIn = Math.min(1, bn.age / 0.22);
          var bOut = bk > 0.72 ? Math.max(0, 1 - (bk - 0.72) / 0.28) : 1;
          var bSc = 0.72 + 0.28 * (1 - Math.pow(1 - bIn, 3)) + 0.05 * Math.sin(bk * Math.PI);
          ctx.save();
          ctx.translate(W / 2, 104);
          ctx.globalAlpha = bIn * bOut;
          ctx.scale(bSc, bSc);
          var bandW = 460, bandH = bn.sub ? 94 : 66;
          var bandG = ctx.createLinearGradient(-bandW / 2, 0, bandW / 2, 0);
          bandG.addColorStop(0, 'rgba(12,26,44,0)'); bandG.addColorStop(0.2, 'rgba(12,26,44,.84)'); bandG.addColorStop(0.8, 'rgba(12,26,44,.84)'); bandG.addColorStop(1, 'rgba(12,26,44,0)');
          ctx.fillStyle = bandG;
          ctx.fillRect(-bandW / 2, -bandH / 2, bandW, bandH);
          ctx.fillStyle = bn.color;
          ctx.beginPath(); ctx.moveTo(-bandW / 2 + 46, -bandH / 2); ctx.lineTo(-bandW / 2 + 60, -bandH / 2); ctx.lineTo(-bandW / 2 + 52, bandH / 2); ctx.lineTo(-bandW / 2 + 38, bandH / 2); ctx.closePath(); ctx.fill();
          ctx.beginPath(); ctx.moveTo(bandW / 2 - 60, -bandH / 2); ctx.lineTo(bandW / 2 - 46, -bandH / 2); ctx.lineTo(bandW / 2 - 38, bandH / 2); ctx.lineTo(bandW / 2 - 52, bandH / 2); ctx.closePath(); ctx.fill();
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.font = '900 40px Pretendard, -apple-system, "Malgun Gothic", sans-serif';
          ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(8,16,30,.92)';
          ctx.strokeText(bn.text, 0, bn.sub ? -14 : 0);
          ctx.fillStyle = bn.color;
          ctx.fillText(bn.text, 0, bn.sub ? -14 : 0);
          if (bn.sub) {
            ctx.font = '900 19px Pretendard, -apple-system, "Malgun Gothic", sans-serif';
            ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(8,16,30,.92)';
            ctx.strokeText(bn.sub, 0, 25);
            ctx.fillStyle = '#ffe9b0';
            ctx.fillText(bn.sub, 0, 25);
          }
          ctx.restore();
        }
      }

      function frame(ts) {
        if (destroyed) return;
        rafId = window.requestAnimationFrame(frame);
        if (!lastTs) lastTs = ts;
        var dt = (ts - lastTs) / 1000;
        lastTs = ts;
        if (dt > 0.1) dt = 0.1;
        if (dt < 0) dt = 0;

        if (state.baseFlash > 0) state.baseFlash = Math.max(0, state.baseFlash - dt);
        if (state.shake > 0) {
          state.shake = Math.max(0, state.shake - dt);
          if (state.shake <= 0) { state.shakeAmp = 0; state.shakeDX = 0; state.shakeDY = 0; }
        }
        if (state.banner) { state.banner.age += dt; if (state.banner.age >= state.banner.life) state.banner = null; }
        state.hpShown += (state.lives - state.hpShown) * Math.min(1, dt * 5);
        if (Math.abs(state.lives - state.hpShown) < 0.02) state.hpShown = state.lives;

        if (state.status !== 'over') {
          acc += dt * state.speed;
          var steps = 0;
          while (acc >= STEP && steps < 20) {
            step(STEP);
            acc -= STEP;
            steps++;
            if (state.status === 'over') break;
          }
          if (steps >= 20) acc = 0;
        }
        refreshStatusText();
        draw();
      }

      resetGame();
      // Esc: 선택한 타워/설치 모드가 있을 때는 선택 해제, 없을 때는 공통 일시정지(app.js)
      if (Arcade.setEscGuard) Arcade.setEscGuard(function () { return !!(state.buildMode || state.selectedTowerId); });

      /* ── 테스트 훅 ── */
      window.__TD__ = {
        state: function () {
          return {
            status: state.status, gold: state.gold, lives: state.lives, wave: state.wave, speed: state.speed,
            towers: state.towers.map(function (t) { return { type: t.type, c: t.c, r: t.r, level: t.level, invested: t.invested }; }),
            enemies: state.enemies.length, spawnIdx: state.spawnIdx, spawnEvents: state.spawnEvents.length, waveTime: +state.waveTime.toFixed(2),
            overlay: overlay.classList.contains('show'), statusText: statusEl.textContent,
            effects: state.effects.length, kills: state.kills, combo: state.combo,
            shake: +state.shake.toFixed(2), shakeAmp: state.shakeAmp || 0,
            banner: state.banner ? state.banner.text : null,
            sfx2: TDSFX.count(),
            effectTypes: (function () { var m = {}; for (var q = 0; q < state.effects.length; q++) m[state.effects[q].type] = (m[state.effects[q].type] || 0) + 1; return m; })()
          };
        },
        sfxReset: function () { TDSFX.reset(); },
        advance: function (sec) { var n = Math.round((Number(sec) || 0) / STEP); for (var i = 0; i < n; i++) { if (state.status === 'over') break; step(STEP); } },
        spawnFx: function (kind, x, y) {
          if (kind === 'boom') fxExplosion(x, y, 60, 1, x - 10, y);
          else if (kind === 'sparks') spawnSparks(x, y, 8, '#ffe27a', 180, 0.3);
          else if (kind === 'frost') spawnFrost(x, y, 8);
          else if (kind === 'banner') setBanner('웨이브 테스트 시작!', '⚠ 거대 포식충 출현!', '#ffb86b', 2.0);
          else if (kind === 'shake') addShake(6, 1, 0, 0.3);
        },
        build: function (type, c, r) { state.buildMode = type; handleCell({ c: c, r: r }); state.buildMode = null; updateHud(); updateSelectedPanel(); },
        setGold: function (n) { state.gold = Math.max(0, Number(n) || 0); updateHud(); },
        setWave: function (n) { state.wave = Math.max(1, Number(n) || 1); updateHud(); refreshStatusText(); },
        startWave: startWave,
        damageBase: function (n) { state.lives = Math.max(0, state.lives - (Number(n) || 1)); updateHud(); if (state.lives <= 0) gameOver(); },
        select: function (c, r) { var t = towerAt(Number(c) | 0, Number(r) | 0); state.selectedTowerId = t ? t.id : null; updateSelectedPanel(); return !!t; },
        upgrade: upgradeSelected,
        sell: sellSelected
      };
      rafId = window.requestAnimationFrame(frame);

      return {
        destroy: function () {
          destroyed = true;
          if (Arcade.setEscGuard) Arcade.setEscGuard(null);
          if (rafId) window.cancelAnimationFrame(rafId);
          if (toastTimer) clearTimeout(toastTimer);
          try { ac.abort(); } catch (e) {}
          state.enemies = [];
          state.projectiles = [];
          if (window.__TD__) { try { delete window.__TD__; } catch (e2) { window.__TD__ = undefined; } }
        },
        save: {
          key: SAVE_KEY,
          hasProgress: hasActiveProgress,
          getState: getSaveState,
          summary: saveSummary,
          load: function (sv) { return loadSaveState(sv); },
          clear: clearSave,
          saved: savedSnapshot,
          wantsEntryPrompt: function () { return !!savedSnapshot(); }
        }
      };
    }
  });
})();
