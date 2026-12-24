/* 동구 아케이드 — 공통 사운드 (2026-12-19)
   Web Audio API 합성 효과음 · 외부 오디오 파일 없음 · 21종 게임 공통 사용
   · 홈 상단(사이트 헤더)과 게임 화면 상단(게임 툴바)에 🔊/🔇 음소거 버튼 + 볼륨 슬라이더(0~100%)를 자동 주입
   · 설정은 localStorage('dg_arcade_v1:sound')에 저장되어 새로고침 후에도 유지
   · AudioContext 미지원/차단 환경에서는 조용히 아무 일도 하지 않음(에러 없음)
   · 2026-12-24: 공통 일시정지(Esc) 연동 — 모든 게임의 AudioContext를 추적해 일시정지 중에는 소리를 멈춘다(setAppPaused)
   사용법: DGSound.play('place') 등 이름으로 재생 */
(function () {
  'use strict';
  if (window.DGSound) return;

  var KEY = 'dg_arcade_v1:sound';
  var state = { mute: false, vol: 0.7 };
  var ctx = null, master = null;
  var lastAt = {};
  var unlocked = false;

  /* ── 공통 일시정지(Esc) 오디오 연동 (2026-12-24)
     게임마다 따로 만드는 AudioContext(DGSound 효과음 · 동구 스피드 BGM · 강아지 썰매 BGM ·
     좀비 로드 엔진/BGM 등)까지 전부 추적해, 아케이드 공통 일시정지 중에는 모든 소리를 멈춘다.
     · setAppPaused(true)  → 지금 실행 중인 모든 AudioContext를 suspend (소리 즉시 정지)
     · setAppPaused(false) → 우리가 멈춘 컨텍스트만 원래대로 resume
       (사용자가 음소거 ON이면 각 게임 게인이 0이라 재개해도 무음 유지)
     · 일시정지 중 게임이 스스로 ctx.resume()을 불러도 소리가 되살아나지 않게 막는다 ── */
  var appPaused = false;
  var trackedACs = [];
  var pausedACs = [];

  /* suspend/resume 프로미스가 게임 종료(컨텍스트 close)와 겹쳐 거절돼도 콘솔 에러를 남기지 않게 */
  function quiet(p) {
    try { if (p && typeof p.then === 'function') p.then(null, function () {}); } catch (e) {}
    return p;
  }

  function trackAC(c) {
    if (!c) return c;
    trackedACs.push(c);
    try {
      var nativeResume = c.resume ? c.resume.bind(c) : null;
      if (nativeResume) {
        c.resume = function () {
          if (appPaused && pausedACs.indexOf(c) >= 0) return (typeof Promise !== 'undefined') ? Promise.resolve() : undefined;
          return quiet(nativeResume());
        };
      }
    } catch (e) {}
    return c;
  }
  function wrapAC(name) {
    var Native = window[name];
    if (!Native || Native.__dgTracked) return;
    var Wrapped = function () {
      var args = Array.prototype.slice.call(arguments);
      var c = new (Function.prototype.bind.apply(Native, [null].concat(args)))();
      return trackAC(c);
    };
    Wrapped.prototype = Native.prototype;
    try { Object.setPrototypeOf(Wrapped, Native); } catch (e) {}
    try { Object.defineProperty(Wrapped, '__dgTracked', { value: true }); } catch (e) { Wrapped.__dgTracked = true; }
    try { window[name] = Wrapped; } catch (e) {}
  }
  if (typeof window !== 'undefined') { wrapAC('AudioContext'); wrapAC('webkitAudioContext'); }

  function setAppPaused(paused) {
    paused = !!paused;
    if (paused === appPaused) return;
    appPaused = paused;
    var i, c;
    if (paused) {
      /* 닫힌 컨텍스트는 목록에서 정리하고, 지금 실행 중인 것만 멈춘다 */
      var alive = [];
      for (i = 0; i < trackedACs.length; i++) { if (trackedACs[i] && trackedACs[i].state !== 'closed') alive.push(trackedACs[i]); }
      trackedACs = alive;
      pausedACs = [];
      for (i = 0; i < trackedACs.length; i++) {
        c = trackedACs[i];
        try { if (c.state === 'running') { pausedACs.push(c); quiet(c.suspend()); } } catch (e) {}
      }
    } else {
      var list = pausedACs; pausedACs = [];
      for (i = 0; i < list.length; i++) {
        c = list[i];
        try { quiet(c.resume()); } catch (e) {}
      }
    }
  }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function loadSettings() {
    try {
      var raw = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (raw && typeof raw === 'object') {
        state.mute = !!raw.mute;
        var v = Number(raw.vol);
        if (isFinite(v)) state.vol = clamp(v, 0, 1);
      }
    } catch (e) {}
  }
  function saveSettings() {
    try { localStorage.setItem(KEY, JSON.stringify({ mute: state.mute, vol: Math.round(state.vol * 100) / 100 })); } catch (e) {}
  }

  function outGain() { return state.mute ? 0 : Math.pow(state.vol, 1.5) * 0.9; }

  function ensureCtx() {
    if (ctx) {
      if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
      return ctx;
    }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = outGain();
      master.connect(ctx.destination);
      if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
    } catch (e) { ctx = null; master = null; }
    return ctx;
  }
  function applyGain() {
    if (!master || !ctx) return;
    try { master.gain.setTargetAtTime(outGain(), ctx.currentTime, 0.012); }
    catch (e) { try { master.gain.value = outGain(); } catch (e2) {} }
  }

  /* ── 합성 프리미티브 ───────────────────────────── */
  function tone(o) {
    if (!ctx) return;
    try {
      var t0 = ctx.currentTime + (o.t || 0);
      var dur = o.d || 0.1, att = o.a || 0.005;
      var osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = o.type || 'square';
      osc.frequency.setValueAtTime(o.f, t0);
      if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t0 + dur);
      var peak = Math.max(0.0003, o.v == null ? 0.22 : o.v);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(peak, t0 + att);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + att + dur);
      osc.connect(g); g.connect(master);
      osc.start(t0); osc.stop(t0 + att + dur + 0.03);
    } catch (e) {}
  }
  function noise(o) {
    if (!ctx) return;
    try {
      var dur = o.d || 0.12, att = o.a || 0.004;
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
      var peak = Math.max(0.0003, o.v == null ? 0.22 : o.v);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(peak, t0 + att);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + att + dur);
      src.connect(f); f.connect(g); g.connect(master);
      src.start(t0); src.stop(t0 + att + dur + 0.02);
    } catch (e) {}
  }
  /* 연속음 헬퍼: [[freq, t, dur, type, vol], ...] */
  function notes(list, type, vol) {
    for (var i = 0; i < list.length; i++) {
      var n = list[i];
      tone({ f: n[0], f2: n[4] || null, t: n[1], d: n[2], type: n[3] || type || 'square', v: n[5] == null ? (vol == null ? 0.2 : vol) : n[5] });
    }
  }

  /* ── 이름 붙은 효과음 프리셋 ───────────────────── */
  var S = {
    alert: function () {
      tone({ f: 880, d: 0.09, type: 'square', v: 0.16 });
      tone({ f: 660, d: 0.12, type: 'square', v: 0.16, t: 0.1 });
    },
    click: function () { tone({ f: 880, f2: 1320, d: 0.05, type: 'sine', v: 0.14 }); },
    ui: function () { tone({ f: 660, f2: 990, d: 0.06, type: 'triangle', v: 0.14 }); },
    select: function () { tone({ f: 740, d: 0.04, type: 'sine', v: 0.1 }); },

    /* 장기·오목 — 나무 말 "탁" */
    place: function () {
      tone({ f: 430, f2: 250, d: 0.055, type: 'triangle', v: 0.32 });
      noise({ d: 0.035, freq: 1100, q: 2, type: 'bandpass', v: 0.26 });
      tone({ f: 190, f2: 120, d: 0.06, type: 'sine', v: 0.16, t: 0.01 });
    },
    capture: function () {
      tone({ f: 460, f2: 240, d: 0.055, type: 'triangle', v: 0.36 });
      noise({ d: 0.05, freq: 900, q: 1.5, type: 'bandpass', v: 0.3 });
      tone({ f: 150, f2: 80, d: 0.12, type: 'sine', v: 0.28, t: 0.05 });
      tone({ f: 620, f2: 310, d: 0.08, type: 'square', v: 0.08, t: 0.08 });
    },
    check: function () {
      tone({ f: 740, d: 0.09, type: 'square', v: 0.18 });
      tone({ f: 988, d: 0.12, type: 'square', v: 0.2, t: 0.11 });
      tone({ f: 740, d: 0.09, type: 'square', v: 0.14, t: 0.24 });
      tone({ f: 988, d: 0.16, type: 'square', v: 0.18, t: 0.35 });
    },
    win: function () {
      notes([[523, 0, 0.12, 'square', 0.16], [659, 0.11, 0.12, 'square', 0.16], [784, 0.22, 0.12, 'square', 0.17], [1047, 0.33, 0.24, 'square', 0, 0.2]], 'square');
      tone({ f: 523, d: 0.3, type: 'triangle', v: 0.14, t: 0.33 });
      tone({ f: 784, d: 0.3, type: 'triangle', v: 0.12, t: 0.33 });
    },
    lose: function () {
      notes([[392, 0, 0.16, 'sawtooth', 0.15], [330, 0.15, 0.16, 'sawtooth', 0.15], [262, 0.3, 0.18, 'sawtooth', 0.15], [196, 0.46, 0.34, 'sawtooth', 0.16]], 'sawtooth');
    },
    gameover: function () {
      notes([[440, 0, 0.14, 'square', 0.15], [349, 0.14, 0.14, 'square', 0.15], [262, 0.28, 0.32, 'square', 0.16]], 'square');
      noise({ d: 0.25, freq: 400, type: 'lowpass', v: 0.12, t: 0.28 });
    },
    clear: function () {
      notes([[523, 0, 0.1, 'square', 0.16], [659, 0.09, 0.1, 'square', 0.16], [784, 0.18, 0.1, 'square', 0.17], [1047, 0.27, 0.1, 'square', 0.18], [1319, 0.36, 0.3, 'square', 0.2]], 'square');
      tone({ f: 784, d: 0.36, type: 'triangle', v: 0.12, t: 0.36 });
    },

    /* 당구 */
    shot: function () {
      noise({ d: 0.055, freq: 1900, q: 1.4, type: 'bandpass', v: 0.34 });
      tone({ f: 980, f2: 520, d: 0.045, type: 'triangle', v: 0.2 });
    },
    clack: function () {   /* 공끼리 "딱" */
      tone({ f: 1320, f2: 840, d: 0.04, type: 'triangle', v: 0.22 });
      noise({ d: 0.022, freq: 3200, q: 3, type: 'bandpass', v: 0.16 });
    },
    cushion: function () {
      noise({ d: 0.06, freq: 520, type: 'lowpass', v: 0.2 });
      tone({ f: 200, f2: 120, d: 0.06, type: 'triangle', v: 0.14 });
    },
    pocket: function () {
      noise({ d: 0.12, freq: 700, type: 'lowpass', v: 0.2 });
      tone({ f: 660, f2: 990, d: 0.1, type: 'sine', v: 0.2, t: 0.03 });
      tone({ f: 990, f2: 1320, d: 0.14, type: 'sine', v: 0.16, t: 0.13 });
    },
    score: function () {
      tone({ f: 784, d: 0.08, type: 'square', v: 0.16 });
      tone({ f: 1047, d: 0.14, type: 'square', v: 0.18, t: 0.08 });
    },

    /* 액션 · 슈팅 · 타워 · 에이지 오브 워 */
    jump: function () { tone({ f: 320, f2: 680, d: 0.12, type: 'square', v: 0.16 }); },
    slash: function () {
      noise({ d: 0.09, freq: 1600, freq2: 600, type: 'highpass', v: 0.24 });
      tone({ f: 720, f2: 220, d: 0.08, type: 'sawtooth', v: 0.12 });
    },
    shuriken: function () {
      noise({ d: 0.07, freq: 2800, q: 4, type: 'bandpass', v: 0.18 });
      tone({ f: 1600, f2: 900, d: 0.05, type: 'square', v: 0.08 });
    },
    hit: function () {
      tone({ f: 190, f2: 70, d: 0.08, type: 'square', v: 0.22 });
      noise({ d: 0.05, freq: 900, type: 'lowpass', v: 0.2 });
    },
    hurt: function () { tone({ f: 320, f2: 110, d: 0.18, type: 'sawtooth', v: 0.24 }); },
    gun: function () {
      noise({ d: 0.06, freq: 1100, type: 'highpass', v: 0.26 });
      tone({ f: 330, f2: 90, d: 0.05, type: 'square', v: 0.16 });
    },
    arrow: function () { noise({ d: 0.06, freq: 2400, freq2: 900, type: 'bandpass', q: 2, v: 0.16 }); },
    whoosh: function () { noise({ d: 0.1, freq: 700, freq2: 1600, type: 'bandpass', q: 1.4, v: 0.16 }); },
    cannon: function () {
      noise({ d: 0.28, freq: 700, freq2: 180, type: 'lowpass', v: 0.4 });
      tone({ f: 130, f2: 40, d: 0.24, type: 'sine', v: 0.34 });
      tone({ f: 240, f2: 70, d: 0.12, type: 'square', v: 0.12 });
    },
    explosion: function () {
      noise({ d: 0.36, freq: 600, freq2: 120, type: 'lowpass', v: 0.42 });
      tone({ f: 95, f2: 30, d: 0.32, type: 'sine', v: 0.34 });
    },
    missile: function () {
      noise({ d: 0.26, freq: 900, freq2: 2200, type: 'bandpass', q: 1.2, v: 0.2 });
      tone({ f: 180, f2: 520, d: 0.24, type: 'sawtooth', v: 0.12 });
    },
    laser: function () {
      tone({ f: 1900, f2: 240, d: 0.15, type: 'sawtooth', v: 0.16 });
      tone({ f: 950, f2: 120, d: 0.13, type: 'square', v: 0.08 });
    },
    plasma: function () {
      tone({ f: 640, f2: 180, d: 0.14, type: 'triangle', v: 0.2 });
      noise({ d: 0.06, freq: 2600, type: 'highpass', v: 0.12 });
    },
    special: function () {
      noise({ d: 0.3, freq: 500, freq2: 3000, type: 'bandpass', q: 1.2, v: 0.26 });
      notes([[440, 0.02, 0.14, 'square', 0.16], [660, 0.12, 0.14, 'square', 0.16], [880, 0.22, 0.22, 'square', 0.18]], 'square');
    },
    blackhole: function () {
      tone({ f: 110, f2: 28, d: 0.85, type: 'sine', v: 0.36 });
      noise({ d: 0.85, freq: 360, freq2: 90, type: 'lowpass', v: 0.24 });
      tone({ f: 330, f2: 55, d: 0.8, type: 'triangle', v: 0.1, t: 0.05 });
    },
    build: function () {
      tone({ f: 340, f2: 520, d: 0.07, type: 'triangle', v: 0.22 });
      noise({ d: 0.04, freq: 1500, q: 2, type: 'bandpass', v: 0.18 });
    },
    upgrade: function () {
      notes([[523, 0, 0.08, 'square', 0.14], [659, 0.07, 0.08, 'square', 0.15], [880, 0.14, 0.14, 'square', 0.16]], 'square');
    },
    evolve: function () {
      tone({ f: 300, f2: 1400, d: 0.5, type: 'sawtooth', v: 0.16 });
      noise({ d: 0.5, freq: 500, freq2: 3200, type: 'bandpass', q: 1.2, v: 0.16 });
      notes([[523, 0.32, 0.16, 'square', 0.16], [784, 0.45, 0.18, 'square', 0.17], [1047, 0.58, 0.3, 'square', 0.2]], 'square');
    },
    spawn: function () { tone({ f: 380, f2: 560, d: 0.08, type: 'triangle', v: 0.14 }); },
    wave: function () {
      tone({ f: 220, d: 0.16, type: 'sawtooth', v: 0.14 });
      tone({ f: 330, d: 0.2, type: 'sawtooth', v: 0.16, t: 0.16 });
    },
    combo: function () {
      tone({ f: 880, d: 0.06, type: 'square', v: 0.14 });
      tone({ f: 1320, d: 0.1, type: 'square', v: 0.14, t: 0.055 });
    },

    /* 낚시 */
    splash: function () {
      noise({ d: 0.22, freq: 1100, freq2: 380, type: 'lowpass', v: 0.3 });
      tone({ f: 520, f2: 170, d: 0.13, type: 'sine', v: 0.14 });
    },
    cast: function () { noise({ d: 0.16, freq: 900, freq2: 2200, type: 'bandpass', q: 1.5, v: 0.16 }); },
    bite: function () {
      tone({ f: 1040, d: 0.06, type: 'square', v: 0.2 });
      tone({ f: 1040, d: 0.06, type: 'square', v: 0.2, t: 0.09 });
      tone({ f: 1568, d: 0.14, type: 'square', v: 0.22, t: 0.2 });
    },
    reel: function () {
      noise({ d: 0.018, freq: 2200, q: 4, type: 'bandpass', v: 0.07 });
      tone({ f: 560, f2: 700, d: 0.025, type: 'triangle', v: 0.06 });
    },
    hook: function () {
      tone({ f: 520, f2: 980, d: 0.1, type: 'square', v: 0.18 });
      noise({ d: 0.08, freq: 1400, q: 1.6, type: 'bandpass', v: 0.2 });
    },
    fanfare: function () {
      notes([[523, 0, 0.11, 'square', 0.17], [659, 0.1, 0.11, 'square', 0.17], [784, 0.2, 0.11, 'square', 0.18], [1047, 0.3, 0.11, 'square', 0.19], [1319, 0.4, 0.12, 'square', 0.2], [1568, 0.5, 0.34, 'square', 0.2]], 'square');
      tone({ f: 523, d: 0.34, type: 'triangle', v: 0.14, t: 0.5 });
      tone({ f: 784, d: 0.34, type: 'triangle', v: 0.14, t: 0.5 });
      tone({ f: 1047, d: 0.34, type: 'triangle', v: 0.12, t: 0.5 });
    },
    snap: function () {
      noise({ d: 0.16, freq: 1800, freq2: 400, type: 'highpass', v: 0.26 });
      tone({ f: 420, f2: 90, d: 0.18, type: 'sawtooth', v: 0.2 });
    },

    /* 퍼즐 · 아케이드 */
    match: function () { tone({ f: 660, f2: 990, d: 0.09, type: 'sine', v: 0.18 }); },
    match2: function () { tone({ f: 784, f2: 1175, d: 0.1, type: 'sine', v: 0.18 }); },
    match3: function () { tone({ f: 988, f2: 1480, d: 0.12, type: 'sine', v: 0.2 }); },
    swap: function () { tone({ f: 500, f2: 620, d: 0.05, type: 'triangle', v: 0.12 }); },
    swapbad: function () { tone({ f: 220, f2: 160, d: 0.1, type: 'square', v: 0.12 }); },
    rock: function () {
      noise({ d: 0.1, freq: 480, type: 'lowpass', v: 0.26 });
      tone({ f: 210, f2: 90, d: 0.1, type: 'triangle', v: 0.18 });
    },
    correct: function () {
      tone({ f: 880, d: 0.07, type: 'square', v: 0.17 });
      tone({ f: 1320, d: 0.14, type: 'square', v: 0.19, t: 0.07 });
    },
    wrong: function () {
      tone({ f: 200, f2: 150, d: 0.12, type: 'sawtooth', v: 0.2 });
      tone({ f: 160, f2: 110, d: 0.16, type: 'sawtooth', v: 0.2, t: 0.11 });
    },
    bounce: function () { tone({ f: 520, f2: 660, d: 0.045, type: 'triangle', v: 0.16 }); },
    brick: function () {
      noise({ d: 0.045, freq: 1500, q: 2, type: 'bandpass', v: 0.2 });
      tone({ f: 520, f2: 900, d: 0.05, type: 'square', v: 0.12 });
    },
    pickup: function () { tone({ f: 700, f2: 1050, d: 0.09, type: 'sine', v: 0.16 }); tone({ f: 1050, f2: 1400, d: 0.1, type: 'sine', v: 0.14, t: 0.08 }); },
    merge: function () { tone({ f: 420, f2: 640, d: 0.09, type: 'triangle', v: 0.18 }); },
    drop: function () { tone({ f: 320, f2: 200, d: 0.06, type: 'triangle', v: 0.14 }); },
    open: function () {
      noise({ d: 0.03, freq: 1800, q: 2, type: 'bandpass', v: 0.14 });
      tone({ f: 640, f2: 520, d: 0.04, type: 'sine', v: 0.12 });
    },
    flag: function () { tone({ f: 880, d: 0.05, type: 'square', v: 0.14 }); },
    boom: function () {
      noise({ d: 0.4, freq: 520, freq2: 100, type: 'lowpass', v: 0.45 });
      tone({ f: 90, f2: 28, d: 0.36, type: 'sine', v: 0.36 });
    },
    tick: function () { tone({ f: 1000, d: 0.03, type: 'square', v: 0.1 }); },
    boost: function () {
      noise({ d: 0.22, freq: 700, freq2: 2600, type: 'bandpass', q: 1.2, v: 0.2 });
      tone({ f: 260, f2: 880, d: 0.22, type: 'sawtooth', v: 0.12 });
    },
    crash: function () {
      noise({ d: 0.3, freq: 800, freq2: 150, type: 'lowpass', v: 0.36 });
      tone({ f: 150, f2: 55, d: 0.22, type: 'square', v: 0.22 });
    },
    shield: function () { tone({ f: 520, f2: 780, d: 0.12, type: 'triangle', v: 0.16 }); },
    start: function () {
      notes([[392, 0, 0.09, 'square', 0.16], [523, 0.09, 0.09, 'square', 0.17], [659, 0.18, 0.09, 'square', 0.18], [784, 0.27, 0.2, 'square', 0.2]], 'square');
    }
  };

  /* 최소 간격(초) — 같은 소리가 한 프레임에 겹쳐 울리지 않게 */
  var GAP = { reel: 0.05, tick: 0.07, clack: 0.035, bounce: 0.03, hit: 0.04, open: 0.02, place: 0.03, slash: 0.04, match: 0.04, match2: 0.04, match3: 0.04, rock: 0.05, gun: 0.05, brick: 0.03, click: 0.03, pick: 0.03, select: 0.02 };

  function play(name) {
    if (appPaused) return;
    if (state.mute || state.vol <= 0) return;
    var fn = S[name];
    if (!fn) return;
    var now = (window.performance && performance.now) ? performance.now() : Date.now();
    var gap = (GAP[name] == null ? 0.025 : GAP[name]) * 1000;
    if (lastAt[name] && now - lastAt[name] < gap) return;
    lastAt[name] = now;
    if (!ensureCtx()) return;
    if (!master) return;
    try { fn(); } catch (e) {}
  }

  /* ── 설정 API ─────────────────────────────────── */
  function setVol(v) {
    state.vol = clamp(Number(v) || 0, 0, 1);
    if (state.vol > 0 && state.mute) state.mute = false;
    saveSettings(); applyGain(); syncUI();
  }
  function setMute(m) {
    state.mute = !!m;
    saveSettings(); applyGain(); syncUI();
    if (!state.mute) play('click');
  }
  function toggleMute() { setMute(!state.mute); }

  /* ── 상단 사운드 컨트롤 UI 주입 ─────────────────── */
  function buildCtl() {
    var wrap = document.createElement('div');
    wrap.className = 'sound-ctl';
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', '소리 설정');
    wrap.innerHTML =
      '<button class="sound-btn" type="button" data-sound-mute aria-pressed="false" title="음소거 켜기/끄기" aria-label="음소거 전환">🔊</button>' +
      '<input class="sound-range" type="range" min="0" max="100" step="5" value="70" aria-label="볼륨" title="볼륨" />' +
      '<span class="sound-val" aria-hidden="true">70%</span>';
    var btn = wrap.querySelector('[data-sound-mute]');
    var rng = wrap.querySelector('.sound-range');
    btn.addEventListener('click', function (e) { e.preventDefault(); unlockAudio(); toggleMute(); play('click'); });
    rng.addEventListener('input', function () { unlockAudio(); setVol(Number(rng.value) / 100); });
    rng.addEventListener('change', function () { play('click'); });
    /* 버튼/슬라이더 클릭이 게임 입력으로 새지 않게 */
    wrap.addEventListener('pointerdown', function (e) { e.stopPropagation(); }, true);
    wrap.addEventListener('keydown', function (e) { e.stopPropagation(); });
    return wrap;
  }

  var ctlEls = null;
  function syncUI() {
    if (!ctlEls) return;
    var muted = state.mute || state.vol <= 0;
    var icon = muted ? '🔇' : (state.vol < 0.4 ? '🔉' : '🔊');
    var pct = Math.round(state.vol * 100);
    for (var i = 0; i < ctlEls.length; i++) {
      var w = ctlEls[i];
      var btn = w.querySelector('[data-sound-mute]');
      var rng = w.querySelector('.sound-range');
      var val = w.querySelector('.sound-val');
      if (btn) { btn.textContent = icon; btn.setAttribute('aria-pressed', state.mute ? 'true' : 'false'); btn.title = state.mute ? '음소거 해제' : '음소거'; }
      if (rng && Number(rng.value) !== pct) rng.value = String(pct);
      if (val) val.textContent = pct + '%';
    }
  }
  function injectUI() {
    if (typeof document === 'undefined') return;
    ctlEls = [];
    var headerInner = document.querySelector('.site-header .inner');
    if (headerInner && !headerInner.querySelector('.sound-ctl')) {
      var c1 = buildCtl(); c1.classList.add('sound-ctl-home'); headerInner.appendChild(c1); ctlEls.push(c1);
    }
    var topbar = document.querySelector('.game-topbar');
    if (topbar && !topbar.querySelector('.sound-ctl')) {
      var c2 = buildCtl(); c2.classList.add('sound-ctl-game'); topbar.appendChild(c2); ctlEls.push(c2);
    }
    syncUI();
  }

  function unlockAudio() {
    if (!unlocked) unlocked = true;
    if (appPaused) return;   /* 일시정지 중에는 소리를 되살리지 않는다 */
    if (!ctx || ctx.state === 'suspended') { ensureCtx(); if (ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} } }
  }

  loadSettings();
  if (typeof window !== 'undefined' && window.addEventListener) {
    ['pointerdown', 'keydown', 'touchstart', 'mousedown'].forEach(function (ev) {
      window.addEventListener(ev, unlockAudio, { capture: true, passive: true });
    });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', injectUI);
    else injectUI();
    window.addEventListener('hashchange', function () { setTimeout(injectUI, 0); });
  }

  window.DGSound = {
    play: play,
    setVol: setVol,
    setMute: setMute,
    toggleMute: toggleMute,
    getSettings: function () { return { mute: state.mute, vol: state.vol }; },
    isMuted: function () { return state.mute || state.vol <= 0; },
    unlock: unlockAudio,
    /* 공통 일시정지(Esc) 오디오 연동 — app.js의 pauseGame/resumeGame에서 호출 */
    setAppPaused: setAppPaused,
    isAppPaused: function () { return appPaused; },
    audioStates: function () { var out = []; for (var i = 0; i < trackedACs.length; i++) { out.push(trackedACs[i] ? trackedACs[i].state : 'none'); } return out; },
    names: Object.keys(S)
  };
})();
