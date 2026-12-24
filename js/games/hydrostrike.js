/* 동구 아케이드 — 게임 34: 🚤 하이드로 스트라이크
   (Three.js 3D 제트스키 전투 레이싱 · 기종 3종 · 트랙 3종 · 6척 3바퀴 · 미사일/수뢰/부스터/램
    · 부스터 링 · 아이템 상자 · 점프 램프 · 코인 해금 · 트랙별 최고 기록)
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

  /* ══════════════════════════════════════════════════
     기종 3종
     ══════════════════════════════════════════════════ */
  var CRAFTS = {
    kestrel: {
      id: 'kestrel', name: 'KESTREL 제트스키', short: 'KESTREL', icon: '🛥️', price: 0,
      top: 45, accel: 21, steer: 14.6, hp: 3, missileCd: 1.25, mineCd: 1.45,
      desc: '민첩·선회 최고', tags: ['선회 ★★★★★', '속도 ★★★☆☆'],
      rgb: 0x18c8e8, trim: 0xffffff, jacket: 0xffe14a, jacketEmi: 0
    },
    hydroplane: {
      id: 'hydroplane', name: '하이드로플레인', short: '하이드로플레인', icon: '🚀', price: 300,
      top: 51, accel: 17, steer: 11.2, hp: 3, missileCd: 1.5, mineCd: 1.7,
      desc: '직선 최고속', tags: ['속도 ★★★★★', '선회 ★★★☆☆'],
      rgb: 0xffb020, trim: 0xffffff, jacket: 0x22e3ff, jacketEmi: 0
    },
    offshore: {
      id: 'offshore', name: '오프쇼어 전투 보트', short: '전투 보트', icon: '🛡️', price: 600,
      top: 44, accel: 19, steer: 12.6, hp: 4, missileCd: 0.95, mineCd: 1.1,
      desc: '체력·장갑·무기 최강', tags: ['장갑 ★★★★★', '연사 ★★★★★'],
      rgb: 0x3f57c8, trim: 0xff4d5d, jacket: 0xff7a3d, jacketEmi: 0
    }
  };
  var CRAFT_ORDER = ['kestrel', 'hydroplane', 'offshore'];

  /* ══════════════════════════════════════════════════
     트랙 3종
     ══════════════════════════════════════════════════ */
  var TRACKS = [
    {
      id: 'oasis', name: '오아시스 만', icon: '🏝️', sub: '맑은 에메랄드 바다 · 피라미드·야자수', themeCls: 'tr-oasis',
      halfW: 12.5, seed: 101,
      pts: [[0, -150], [95, -130], [150, -60], [135, 30], [170, 100], [100, 155], [10, 130], [-60, 150], [-140, 110], [-165, 20], [-120, -70], [-70, -130]],
      rings: [[0.10, 0], [0.27, -4.5], [0.44, 4.5], [0.60, 0], [0.78, -4], [0.92, 4]],
      boxes: [0.17, 0.36, 0.53, 0.70, 0.86],
      ramps: [[0.33, 0], [0.68, 0]],
      theme: {
        sky: [[0, '#1b93e0'], [0.42, '#5cc6f5'], [0.76, '#c4f0ff'], [1, '#f3fdff']],
        fog: 0xc4f0ff, fogNear: 190, fogFar: 620,
        hemi: [0xffffff, 0x2a8a8a, 0.98], sunCol: 0xfff6dc, sunInt: 1.2, sunDir: [-0.35, 0.4, -0.85],
        sunColor: 0xfff3b0, stars: false, clouds: 0xffffff, neonBuoy: false,
        water: 0x10a6c6, waveCol: 0xc8f7ff, buoyL: 0xff5d5d, buoyR: 0xffffff, waveOp: 0.5,
        ring: 0x2ee6ff, ramp: 0xffd23d, horizon: 0x5f9fc0
      }
    },
    {
      id: 'gorge', name: '노을 협곡', icon: '🌅', sub: '석양 오렌지 바다 · 아치 바위·좁은 코너', themeCls: 'tr-sunset',
      halfW: 9.5, seed: 207,
      pts: [[-50, -140], [60, -128], [128, -64], [96, 6], [148, 66], [98, 140], [16, 106], [-52, 148], [-130, 112], [-166, 30], [-124, -34], [-150, -98]],
      rings: [[0.12, 0], [0.30, -3.6], [0.46, 3.6], [0.62, 0], [0.80, -3.2], [0.93, 3.2]],
      boxes: [0.20, 0.40, 0.56, 0.72, 0.87],
      ramps: [[0.36, 0], [0.70, 0]],
      theme: {
        sky: [[0, '#2a1a64'], [0.34, '#8a3a7a'], [0.62, '#ff7a4d'], [0.82, '#ffb25a'], [1, '#ffe0a8']],
        fog: 0xffb98a, fogNear: 160, fogFar: 560,
        hemi: [0xffd9b0, 0x4a3a2a, 0.85], sunCol: 0xffc78a, sunInt: 1.15, sunDir: [-0.5, 0.22, -0.78],
        sunColor: 0xffd06a, stars: false, clouds: 0xffc9a8, neonBuoy: false,
        water: 0x8a4770, waveCol: 0xffd2a8, buoyL: 0xff8a3d, buoyR: 0xfff3d6, waveOp: 0.5,
        ring: 0xffe066, ramp: 0xffc83d, horizon: 0x8a4a6a
      }
    },
    {
      id: 'harbor', name: '네온 야경 항구', icon: '🌃', sub: '밤바다 · 빛나는 부표·화려한 반사광', themeCls: 'tr-neon',
      halfW: 11.5, seed: 311,
      pts: [[-150, -80], [-60, -140], [60, -135], [148, -85], [164, 8], [112, 88], [14, 98], [-36, 40], [-108, 68], [-170, 22], [-178, -38]],
      rings: [[0.11, 0], [0.28, -4], [0.45, 4], [0.62, 0], [0.80, -3.8], [0.94, 3.8]],
      boxes: [0.19, 0.37, 0.54, 0.71, 0.88],
      ramps: [[0.34, 0], [0.69, 0]],
      theme: {
        sky: [[0, '#05061a'], [0.45, '#101a3e'], [0.75, '#26356b'], [1, '#4a3a78']],
        fog: 0x1a2450, fogNear: 170, fogFar: 600,
        hemi: [0x8fa8ff, 0x141a30, 0.85], sunCol: 0x9fc0ff, sunInt: 0.85, sunDir: [0.4, 0.42, -0.82],
        sunColor: 0xeaf3ff, stars: true, clouds: 0, neonBuoy: true,
        water: 0x12306a, waveCol: 0x7fd8ff, buoyL: 0xff4fd8, buoyR: 0x22e3ff, waveOp: 0.55,
        ring: 0x7df3ff, ramp: 0xffc83d, horizon: 0x1c2850
      }
    }
  ];

  var AI_CRAFT = ['hydroplane', 'kestrel', 'offshore', 'hydroplane', 'kestrel'];
  var AI_LABEL = ['썬더', '타이푼', '블레이즈', '네온', '프로스트'];
  var AI_COL = [0xff5d5d, 0x34d399, 0xb388ff, 0xff9f1c, 0xff6fb5];
  var AI_JACKET = [0xffe14a, 0x22e3ff, 0xff9f1c, 0xb388ff, 0x34d399];
  var AI_SKILL = [0.96, 0.93, 0.905, 0.885, 0.86];

  /* ══════════════════════════════════════════════════
     Web Audio — 레이싱 BGM + 수상 제트스키 엔진음
     (DGSound 음소거·볼륨 설정과 Arcade.isPaused() 일시정지를 따른다)
     ══════════════════════════════════════════════════ */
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
        bus.gain.setTargetAtTime(muted ? 0 : vf * 0.5 * (1 + energy * 0.14), now, 0.025);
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
      '.hs-stage-wrap{position:relative;width:100%;max-width:960px;aspect-ratio:960/600;border-radius:14px;overflow:hidden;border:4px solid #0c1240;box-shadow:0 0 0 2px rgba(140,170,255,.35),0 16px 32px rgba(0,0,0,.45);background:#071228;touch-action:none}',
      '.hs-stage-wrap.hs-overlay-mode{aspect-ratio:auto}',
      '.hs-canvas{width:100%;height:100%;display:block;touch-action:none}',
      '.hs-stage-wrap.hs-overlay-mode .hs-canvas{position:absolute;inset:0;width:100%;height:100%}',
      '.hs-banner{position:absolute;left:50%;top:30%;transform:translate(-50%,-50%) scale(.86);opacity:0;pointer-events:none;font-weight:900;font-size:clamp(20px,4.2vw,38px);letter-spacing:-.01em;color:#fff;text-align:center;text-shadow:0 0 18px rgba(34,227,255,.8),0 4px 0 rgba(0,20,40,.55);transition:opacity .14s ease,transform .14s ease;white-space:nowrap;z-index:4;max-width:94%}',
      '.hs-banner.show{opacity:1;transform:translate(-50%,-50%) scale(1)}',
      '.hs-banner.count{top:42%;font-size:clamp(54px,12vw,104px);color:#ffe27a;text-shadow:0 0 28px rgba(255,190,60,.9),0 6px 0 rgba(60,30,0,.55)}',
      '.hs-banner.go{top:42%;color:#a9ffdc;text-shadow:0 0 24px rgba(52,245,165,.9),0 4px 0 rgba(0,32,20,.55)}',
      '.hs-banner.warn{color:#ffd0d8;text-shadow:0 0 18px rgba(255,77,109,.9),0 4px 0 rgba(60,0,20,.55)}',
      '.hs-banner.pick{color:#d8fff0;font-size:clamp(16px,3vw,24px)}',
      '.hs-minimap{position:absolute;right:8px;top:8px;width:clamp(76px,13%,124px);aspect-ratio:1/1;border-radius:12px;background:rgba(6,12,36,.6);border:2px solid rgba(140,190,255,.45);box-shadow:0 4px 10px rgba(0,0,0,.35);pointer-events:none;z-index:3}',
      '.hs-boostwrap{position:absolute;left:10px;bottom:10px;display:flex;align-items:center;gap:6px;z-index:3;pointer-events:none;background:rgba(6,12,36,.55);border:2px solid rgba(140,190,255,.35);border-radius:999px;padding:4px 10px 4px 8px}',
      '.hs-boostlbl{font-family:var(--mono);font-weight:900;font-size:12px;color:#ffe27a;white-space:nowrap}',
      '.hs-boostbar{width:clamp(84px,16vw,150px);height:10px;border-radius:999px;background:rgba(255,255,255,.2);overflow:hidden}',
      '.hs-boostfill{height:100%;width:30%;border-radius:999px;background:linear-gradient(90deg,#22e3ff,#7df3ff 55%,#fff3b0)}',
      '.hs-stage-wrap.hs-overlay-mode .hs-minimap,.hs-stage-wrap.hs-overlay-mode .hs-boostwrap{display:none}',
      '.hs-stage-wrap.hs-overlay-mode ~ .hs-controls{display:none}',
      '.hs-btnrow .btn{min-height:46px;padding:10px 16px}',
      '.hs-stage-wrap.hs-overlay-mode .hs-banner{display:none}',
      '.hs-overlay{position:absolute;inset:0;z-index:6;display:none;flex-direction:column;align-items:center;justify-content:flex-start;gap:8px;padding:clamp(10px,2.2vw,18px);background:linear-gradient(180deg,rgba(5,10,32,.72),rgba(8,16,48,.88));color:#fff;text-align:center}',
      '.hs-overlay.show{display:flex;animation:fadeIn .18s ease}',
      '.hs-stage-wrap.hs-overlay-mode .hs-overlay{position:relative;inset:auto;width:100%}',
      '.hs-overlay.result{justify-content:center;gap:6px}',
      '.hs-ovtitle{margin:0;font-size:clamp(19px,3.2vw,30px);font-weight:900;line-height:1.15;color:#fff;text-shadow:0 0 14px rgba(34,227,255,.55)}',
      '.hs-ovsub{margin:0;font-size:clamp(11px,1.5vw,13px);color:#bfe6ff}',
      '.hs-coins{color:#ffe27a}',
      '.hs-sec{width:100%;max-width:900px;display:flex;flex-direction:column;gap:5px}',
      '.hs-seclbl{margin:0;font-size:clamp(11px,1.5vw,12.5px);font-weight:900;color:#ffe27a;text-align:left;font-family:var(--mono);letter-spacing:.01em}',
      '.hs-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}',
      '.hs-card{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;padding:7px 9px;border-radius:12px;background:rgba(255,255,255,.08);border:2px solid rgba(140,170,255,.28);color:#fff;cursor:pointer;font:inherit;transition:transform .1s,border-color .1s,background .1s}',
      '.hs-card:hover{background:rgba(255,255,255,.15)}',
      '.hs-card.sel{border-color:#ffe27a;background:linear-gradient(180deg,rgba(255,226,122,.22),rgba(255,200,61,.07));box-shadow:0 0 0 2px rgba(255,226,122,.25)}',
      '.hs-card.locked{opacity:.94}',
      '.hs-card.tr-oasis{background-image:linear-gradient(150deg,rgba(20,180,190,.5),rgba(6,30,60,.45))}',
      '.hs-card.tr-sunset{background-image:linear-gradient(150deg,rgba(255,120,60,.5),rgba(80,24,70,.45))}',
      '.hs-card.tr-neon{background-image:linear-gradient(150deg,rgba(84,64,224,.55),rgba(10,10,50,.5))}',
      '.hs-card .hs-ci{font-size:clamp(18px,2.8vw,26px);line-height:1.1}',
      '.hs-card b{font-size:clamp(11.5px,1.55vw,14.5px);font-weight:900;line-height:1.2;word-break:keep-all}',
      '.hs-card small{font-size:clamp(9.5px,1.25vw,11px);color:#b7d2f2;line-height:1.3}',
      '.hs-card .hs-bars{display:flex;gap:3px;flex-wrap:wrap;margin-top:2px}',
      '.hs-pill{font-size:clamp(8.5px,1.1vw,10px);font-weight:800;padding:1.5px 5px;border-radius:999px;background:rgba(0,0,0,.35);border:1px solid rgba(160,200,255,.35);color:#dff3ff;white-space:nowrap}',
      '.hs-pill.gold{color:#ffe27a;border-color:rgba(255,226,122,.55)}',
      '.hs-pill.lock{color:#ffb3b3;border-color:rgba(255,120,120,.55)}',
      '.hs-startbtn{margin-top:4px;padding:11px 30px;font-size:clamp(14px,2.1vw,18px);min-height:48px;border-radius:999px}',
      '.hs-ovfoot{margin:0;font-size:clamp(9.5px,1.25vw,11.5px);color:#a9c4e8;line-height:1.5}',
      '.hs-overlay .btn{border-color:rgba(255,255,255,.35);background:rgba(255,255,255,.12);color:#fff;box-shadow:0 4px 0 rgba(0,0,0,.5)}',
      '.hs-overlay .btn:hover{background:rgba(255,255,255,.22);filter:none}',
      '.hs-overlay .btn.primary{background:linear-gradient(180deg,#ffe88f 0%,#ffc83d 48%,#ff9f1c 100%);border-color:#fff0c0;color:#1c1226;box-shadow:0 4px 0 #9a5600,inset 0 1px 0 rgba(255,255,255,.6)}',
      '.hs-overlay .btn.primary:hover{filter:brightness(1.06)}',
      '.hs-rankbig{margin:2px 0 0;font-size:clamp(34px,6.6vw,60px);font-weight:900;color:#ffe27a;text-shadow:0 0 24px rgba(255,200,61,.65);line-height:1.05}',
      '.hs-rankbig.top{color:#fff3b0}',
      '.hs-newrec{font-size:clamp(11px,1.6vw,14px);font-weight:900;color:#a9ffdc;text-shadow:0 0 12px rgba(52,245,165,.7)}',
      '.hs-stats{display:flex;gap:6px;flex-wrap:wrap;justify-content:center;margin:2px 0}',
      '.hs-stat{background:rgba(255,255,255,.09);border:2px solid rgba(140,170,255,.3);border-radius:12px;padding:5px 12px;min-width:82px}',
      '.hs-stat .lbl{display:block;font-size:9.5px;color:#a9c4e8;font-family:var(--mono);font-weight:800;letter-spacing:.02em}',
      '.hs-stat .val{display:block;font-size:clamp(14px,2vw,19px);font-weight:900;color:#fff;line-height:1.25}',
      '.hs-btnrow{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:4px}',
      '.hs-hp{letter-spacing:0}',
      '.hs-controls{display:flex;width:100%;max-width:960px;gap:8px;justify-content:center;align-items:center;flex-wrap:wrap}',
      '.hs-cbtn{min-height:54px;padding:9px 14px;font-size:14px;border-radius:16px}',
      '.hs-cbtn-steer{width:82px;height:58px;font-size:23px;border-radius:16px;padding:0}',
      '.hs-cbtn-boost{background:linear-gradient(180deg,#9af6ff,#1d9bff);border-color:#e0fbff;color:#06213f}',
      '.hs-cbtn-missile{background:linear-gradient(180deg,#ffe88f,#ff9f1c);border-color:#fff0c0;color:#2a1502}',
      '.hs-cbtn-mine{background:linear-gradient(180deg,#ff9aa8,#e8365d);border-color:#ffe0e5;color:#3a0612}',
      '.hs-hint{margin:0;font-size:12.5px;color:#d5defa;text-align:center;line-height:1.7;max-width:960px}',
      '@media (min-width:861px){.hs-controls{display:none}}',
      'body.in-game .hs-stage-wrap{max-width:min(100%, calc((100dvh - 260px) * 1.6))}',
      '#game-view:fullscreen .hs-stage-wrap,body.game-zoomed .hs-stage-wrap{max-width:min(100%, max(420px, calc((100dvh - 200px) * 1.6)))}',
      '@media (max-width:860px){',
      '  .hs-card{padding:6px 7px}',
      '  .hs-stage-wrap{aspect-ratio:4/3}',
      '  .hs-controls{gap:6px}',
      '  .hs-cbtn{min-height:50px;padding:8px 11px;font-size:13.5px}',
      '  .hs-cbtn-steer{width:72px;height:52px;font-size:21px}',
      '  body.in-game .hs-stage-wrap{max-width:min(100%, calc((100dvh - 320px) * 1.3333))}',
      '  #game-view:fullscreen .hs-stage-wrap,body.game-zoomed .hs-stage-wrap{max-width:min(100%, calc((100dvh - 280px) * 1.3333))}',
      '  .hs-hint{display:none}',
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

  /* ══════════════════════════════════════════════════
     기종 3D 모델 (오리지널 · 둥글둥글한 장난감 감성)
     ══════════════════════════════════════════════════ */
  function addRider(g, y, z, col) {
    var jacket = K.mat(col.jacket, { rough: 0.8 });
    var suit = K.mat(0x1a2238, { rough: 0.85 });
    var skin = K.mat(0xf2c49a, { rough: 0.8 });
    var helm = K.mat(col.helmet, { metal: 0.3, rough: 0.25 });
    var visor = K.mat(0x14213a, { metal: 0.5, rough: 0.1 });
    part(g, K.boxGeo(0.6, 0.7, 0.4), jacket, 0, y + 0.62, z + 0.05, -0.32);
    part(g, K.boxGeo(0.64, 0.15, 0.44), K.mat(0xffffff, { basic: true }), 0, y + 0.53, z + 0.01, -0.32);
    part(g, K.boxGeo(0.16, 0.16, 0.66), jacket, 0.36, y + 0.78, z - 0.34, 0.42, 0.12);
    part(g, K.boxGeo(0.16, 0.16, 0.66), jacket, -0.36, y + 0.78, z - 0.34, 0.42, -0.12);
    part(g, K.sphereGeo(0.27, 12), skin, 0, y + 1.14, z - 0.12);
    part(g, K.sphereGeo(0.32, 12), helm, 0, y + 1.2, z - 0.1, 0, 0, 0, 1, 0.9, 1.02);
    part(g, K.boxGeo(0.42, 0.14, 0.12), visor, 0, y + 1.19, z - 0.36);
    part(g, K.boxGeo(0.2, 0.22, 0.56), suit, 0.2, y + 0.13, z - 0.06);
    part(g, K.boxGeo(0.2, 0.22, 0.56), suit, -0.2, y + 0.13, z - 0.06);
  }

  function addFlames(g, xs, y, z, big) {
    var arr = [];
    for (var i = 0; i < xs.length; i++) {
      var fl = new THREE.Mesh(K.coneGeo(big ? 0.2 : 0.16, big ? 1.35 : 0.95, 8),
        new THREE.MeshBasicMaterial({ color: 0x7df3ff, transparent: true, opacity: 0.9, depthWrite: false }));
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

  function buildCraft(typeId, col) {
    var g = new THREE.Group();
    var main = K.mat(col.main, { metal: 0.55, rough: 0.24 });
    var trim = K.mat(col.trim, { metal: 0.35, rough: 0.3 });
    var dark = K.mat(0x18213a, { metal: 0.4, rough: 0.4 });
    var seat = K.mat(0x11172a, { rough: 0.85 });
    var chrome = K.mat(0xdde6f2, { metal: 0.85, rough: 0.18 });
    var glass = K.mat(0x9fe8ff, { metal: 0.4, rough: 0.08, emissive: 0x2a86a8, emi: 0.45 });
    var flames, shield, radar = null;

    if (typeId === 'kestrel') {
      /* KESTREL 제트스키 — 날렵한 개인용 제트스키 */
      part(g, K.boxGeo(1.15, 0.44, 2.9), main, 0, 0.24, 0.1);
      part(g, K.boxGeo(0.26, 0.22, 2.4), trim, 0.66, 0.16, 0.1);
      part(g, K.boxGeo(0.26, 0.22, 2.4), trim, -0.66, 0.16, 0.1);
      part(g, K.boxGeo(0.92, 0.36, 1.15), main, 0, 0.34, -1.72, 0.12);
      part(g, K.boxGeo(0.52, 0.28, 0.6), main, 0, 0.38, -2.42, 0.2);
      part(g, K.sphereGeo(0.52, 14), trim, 0, 0.52, -0.55, 0, 0, 0, 1.0, 0.55, 1.5);
      part(g, K.boxGeo(0.5, 0.2, 1.1), seat, 0, 0.58, 0.55);
      part(g, K.cylGeo(0.07, 0.07, 0.52, 8), dark, 0, 0.92, -0.34);
      part(g, K.boxGeo(0.94, 0.09, 0.09), dark, 0, 1.18, -0.34);
      part(g, K.boxGeo(0.18, 0.14, 0.14), seat, 0.52, 1.18, -0.34);
      part(g, K.boxGeo(0.18, 0.14, 0.14), seat, -0.52, 1.18, -0.34);
      part(g, K.cylGeo(0.12, 0.16, 0.34, 8), chrome, 0, 0.36, 1.62, Math.PI / 2);
      part(g, K.boxGeo(1.2, 0.08, 0.3), trim, 0, 0.1, 1.5);
      addRider(g, 0.64, 0.5, col);
      flames = addFlames(g, [-0.2, 0.2], 0.32, 2.05, false);
    } else if (typeId === 'hydroplane') {
      /* 하이드로플레인 — 긴 선체 + 양옆 스폰손 + 리어 윙 */
      part(g, K.boxGeo(1.0, 0.36, 4.1), main, 0, 0.22, 0.1);
      part(g, K.boxGeo(0.64, 0.28, 1.15), main, 0, 0.26, -2.55, 0.06);
      part(g, K.coneGeo(0.32, 0.95, 6), trim, 0, 0.3, -3.4, -Math.PI / 2);
      part(g, K.sphereGeo(0.44, 14), glass, 0, 0.52, -0.3, 0, 0, 0, 1.0, 0.62, 1.9);
      part(g, K.boxGeo(0.42, 0.28, 2.5), main, 1.28, 0.18, 0.35);
      part(g, K.boxGeo(0.42, 0.28, 2.5), main, -1.28, 0.18, 0.35);
      part(g, K.boxGeo(0.42, 0.26, 0.5), trim, 1.28, 0.2, -1.0, 0.2);
      part(g, K.boxGeo(0.42, 0.26, 0.5), trim, -1.28, 0.2, -1.0, 0.2);
      part(g, K.boxGeo(0.92, 0.12, 0.34), dark, 0.75, 0.3, -0.5);
      part(g, K.boxGeo(0.92, 0.12, 0.34), dark, -0.75, 0.3, -0.5);
      part(g, K.boxGeo(0.92, 0.12, 0.34), dark, 0.75, 0.3, 0.95);
      part(g, K.boxGeo(0.92, 0.12, 0.34), dark, -0.75, 0.3, 0.95);
      part(g, K.boxGeo(2.7, 0.09, 0.6), trim, 0, 1.18, 1.85, -0.1);
      part(g, K.boxGeo(0.08, 0.42, 0.66), trim, 1.35, 1.14, 1.85);
      part(g, K.boxGeo(0.08, 0.42, 0.66), trim, -1.35, 1.14, 1.85);
      part(g, K.boxGeo(0.09, 0.5, 0.16), dark, 0.5, 0.96, 1.8);
      part(g, K.boxGeo(0.09, 0.5, 0.16), dark, -0.5, 0.96, 1.8);
      part(g, K.boxGeo(0.09, 0.7, 0.75), trim, 0, 0.85, 1.5);
      part(g, K.boxGeo(0.46, 0.2, 0.95), seat, 0, 0.5, 0.3);
      part(g, K.cylGeo(0.1, 0.13, 0.3, 8), chrome, 0.26, 0.32, 2.16, Math.PI / 2);
      part(g, K.cylGeo(0.1, 0.13, 0.3, 8), chrome, -0.26, 0.32, 2.16, Math.PI / 2);
      addRider(g, 0.56, 0.3, col);
      flames = addFlames(g, [-0.28, 0.28], 0.32, 2.5, true);
    } else {
      /* 오프쇼어 전투 보트 — 장갑 선체 + 미사일 포드 + 레이더 */
      part(g, K.boxGeo(1.72, 0.6, 3.5), main, 0, 0.34, 0.1);
      part(g, K.boxGeo(1.3, 0.5, 1.2), main, 0, 0.4, -2.05, 0.1);
      part(g, K.boxGeo(0.72, 0.42, 0.62), trim, 0, 0.44, -2.72, 0.16);
      part(g, K.boxGeo(0.18, 0.5, 2.9), dark, 0.94, 0.4, 0.1);
      part(g, K.boxGeo(0.18, 0.5, 2.9), dark, -0.94, 0.4, 0.1);
      part(g, K.boxGeo(1.16, 0.56, 1.25), trim, 0, 0.86, -0.4);
      part(g, K.boxGeo(1.3, 0.12, 1.42), main, 0, 1.18, -0.4);
      part(g, K.boxGeo(1.0, 0.44, 0.1), glass, 0, 0.98, -1.02, -0.28);
      /* 미사일 포드 2기 */
      part(g, K.boxGeo(0.34, 0.34, 0.95), dark, 0.74, 1.02, -0.2);
      part(g, K.boxGeo(0.34, 0.34, 0.95), dark, -0.74, 1.02, -0.2);
      part(g, K.cylGeo(0.09, 0.09, 0.55, 8), K.mat(0xff4d5d, { rough: 0.4 }), 0.74, 1.16, -0.74, Math.PI / 2);
      part(g, K.cylGeo(0.09, 0.09, 0.55, 8), K.mat(0xff4d5d, { rough: 0.4 }), 0.74, 0.9, -0.74, Math.PI / 2);
      part(g, K.cylGeo(0.09, 0.09, 0.55, 8), K.mat(0xff4d5d, { rough: 0.4 }), -0.74, 1.16, -0.74, Math.PI / 2);
      part(g, K.cylGeo(0.09, 0.09, 0.55, 8), K.mat(0xff4d5d, { rough: 0.4 }), -0.74, 0.9, -0.74, Math.PI / 2);
      /* 레이더 마스트 */
      part(g, K.cylGeo(0.05, 0.05, 0.7, 6), dark, 0, 1.55, 0.05);
      radar = part(g, K.boxGeo(0.62, 0.1, 0.16), K.mat(0xffe27a, { basic: true }), 0, 1.94, 0.05);
      /* 후미 엔진 */
      part(g, K.boxGeo(0.38, 0.56, 0.42), dark, 0.46, 0.5, 1.92);
      part(g, K.boxGeo(0.38, 0.56, 0.42), dark, -0.46, 0.5, 1.92);
      part(g, K.boxGeo(1.3, 0.16, 0.5), seat, 0, 0.86, 1.35);
      part(g, K.boxGeo(0.46, 0.22, 1.0), seat, 0, 0.72, 0.35);
      addRider(g, 0.82, 0.25, col);
      flames = addFlames(g, [-0.46, 0.46], 0.5, 2.3, true);
    }
    shield = addShield(g);
    g.userData = { flames: flames, shield: shield, radar: radar };
    return g;
  }

  function makeShadow() {
    var m = new THREE.Mesh(K.geo('hsShadow', function () { return new THREE.CircleGeometry(1, 14); }),
      new THREE.MeshBasicMaterial({ color: 0x031c2c, transparent: true, opacity: 0.3, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    return m;
  }

  /* ══════════════════════════════════════════════════
     월드 빌더 (트랙별 바다·하늘·지형·부표·게이트·링·상자·램프)
     ══════════════════════════════════════════════════ */
  function buildWorld(tr, G) {
    var def = tr.def, th = def.theme, rng = K.mulberry(def.seed || 7);
    var grp = new THREE.Group();
    var L = tr.L, hw = tr.halfW;

    /* 바다 */
    var waterGeo = K.geo('hsWater', function () { return new THREE.PlaneGeometry(3600, 3600); });
    var water = new THREE.Mesh(waterGeo, K.mat(th.water, { rough: 0.26, metal: 0.24 }));
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0;
    grp.add(water);
    var waveTex = makeWaveTexture(th.waveCol);
    waveTex.wrapS = THREE.RepeatWrapping; waveTex.wrapT = THREE.RepeatWrapping;
    waveTex.repeat.set(54, 54);
    var waves = new THREE.Mesh(waterGeo, new THREE.MeshBasicMaterial({ map: waveTex, transparent: true, opacity: (th.waveOp || 0.42), depthWrite: false }));
    waves.rotation.x = -Math.PI / 2;
    waves.position.y = 0.06;
    grp.add(waves);

    /* 스카이 돔 */
    var skyMat = new THREE.MeshBasicMaterial({ map: K.skyTexture(th.sky), side: THREE.BackSide, fog: false, depthWrite: false });
    var sky = new THREE.Mesh(K.geo('hsSkyDome', function () { return new THREE.SphereGeometry(900, 24, 12); }), skyMat);
    sky.renderOrder = -10;
    grp.add(sky);
    var sunDisc = new THREE.Mesh(K.geo('hsSunDisc', function () { return new THREE.SphereGeometry(26, 16, 12); }), new THREE.MeshBasicMaterial({ color: th.sunColor, fog: false }));
    grp.add(sunDisc);
    var stars = new THREE.Group();
    if (th.stars) {
      var sg = K.boxGeo(2.2, 2.2, 2.2);
      for (var si = 0; si < 110; si++) {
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
      var cm = new THREE.MeshBasicMaterial({ color: th.clouds, transparent: true, opacity: 0.82, fog: false, depthWrite: false });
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

    /* 부표 (양쪽 가장자리) */
    var mL = th.neonBuoy ? K.mat(th.buoyL, { basic: true }) : K.mat(th.buoyL, { emissive: th.buoyL, emi: 0.3, rough: 0.5 });
    var mR = th.neonBuoy ? K.mat(th.buoyR, { basic: true }) : K.mat(th.buoyR, { emissive: th.buoyR, emi: 0.3, rough: 0.5 });
    var buoyGeo = K.cylGeo(0.24, 0.4, 1.2, 8);
    for (var d = 3; d < L; d += 15) {
      for (var side = -1; side <= 1; side += 2) {
        var bp = trackXZ(tr, d, side * (hw + 1.0));
        var bm = new THREE.Mesh(buoyGeo, side < 0 ? mL : mR);
        bm.position.set(bp.x, 0.4, bp.z);
        grp.add(bm);
      }
    }

    /* 스타트·피니시 게이트 */
    var gate = new THREE.Group();
    var gx = hw + 1.5;
    var pillarMat = K.mat(0xf2f6ff, { rough: 0.5 });
    [-gx, gx].forEach(function (x) {
      part(gate, K.boxGeo(0.8, 8.0, 0.8), pillarMat, x, 4.0, 0);
      part(gate, K.boxGeo(0.88, 1.0, 0.88), K.mat(0xff4d5d, { rough: 0.5 }), x, 3.0, 0);
    });
    part(gate, K.boxGeo(gx * 2 + 0.8, 1.0, 1.1), pillarMat, 0, 8.1, 0);
    var ban = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, 1.8), new THREE.MeshBasicMaterial({ map: makeGateTexture(), transparent: true, side: THREE.DoubleSide }));
    ban.position.set(0, 6.6, 0.1);
    gate.add(ban);
    var lineTex = makeCheckerTexture();
    lineTex.wrapS = THREE.RepeatWrapping; lineTex.wrapT = THREE.RepeatWrapping;
    lineTex.repeat.set(Math.max(2, Math.round(hw / 2)), 1);
    var line = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, 1.8), new THREE.MeshBasicMaterial({ map: lineTex }));
    line.rotation.x = -Math.PI / 2;
    line.position.set(0, 0.09, 0);
    gate.add(line);
    var g0 = trackAt(tr, 0);
    gate.position.set(g0.x, 0, g0.z);
    gate.rotation.y = g0.heading;
    grp.add(gate);

    /* 부스터 링 */
    (def.rings || []).forEach(function (rf) {
      var rs = rf[0] * L, rl = rf[1] || 0;
      var pos = trackAt(tr, rs);
      var lp = trackXZ(tr, rs, rl);
      var rg = new THREE.Group();
      rg.position.set(lp.x, 0, lp.z);
      rg.rotation.y = Math.atan2(pos.tx, pos.tz);
      var ringMat = new THREE.MeshBasicMaterial({ color: th.ring });
      var torus = new THREE.Mesh(K.geo('hsRingTorus', function () { return new THREE.TorusGeometry(2.6, 0.3, 8, 26); }), ringMat);
      torus.position.y = 2.6; rg.add(torus);
      var torus2 = new THREE.Mesh(K.geo('hsRingTorus2', function () { return new THREE.TorusGeometry(2.6, 0.1, 6, 26); }), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      torus2.position.y = 2.6; rg.add(torus2);
      var discMat = new THREE.MeshBasicMaterial({ color: th.ring, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });
      var disc = new THREE.Mesh(K.geo('hsRingDisc', function () { return new THREE.CircleGeometry(2.45, 24); }), discMat);
      disc.position.y = 2.6; rg.add(disc);
      grp.add(rg);
      G.rings.push({ s: rs, lat: rl, mesh: rg, torus: torus, torus2: torus2, disc: disc, ringMat: ringMat, discMat: discMat, cd: 0, cds: [0, 0, 0, 0, 0, 0], col: th.ring });
    });

    /* 아이템 상자 (가로 3개씩 줄지어) */
    var boxMat = new THREE.MeshBasicMaterial({ map: makeBoxTexture() });
    var boxGlowMat = new THREE.MeshBasicMaterial({ color: 0xfff3a0, transparent: true, opacity: 0.2, depthWrite: false });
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

    /* 점프 램프 */
    (def.ramps || []).forEach(function (rp) {
      var rs = rp[0] * L, rl = rp[1] || 0;
      var pos = trackAt(tr, rs);
      var lp = trackXZ(tr, rs, rl);
      var rg = new THREE.Group();
      rg.position.set(lp.x, 0, lp.z);
      rg.rotation.y = pos.heading;
      var deck = new THREE.Mesh(K.boxGeo(5.8, 0.45, 6.6), K.mat(th.ramp || 0xffd23d, { rough: 0.55 }));
      deck.position.set(0, 0.98, 0);
      deck.rotation.x = 0.34;
      rg.add(deck);
      for (var st = -1; st <= 1; st++) {
        var stripe = new THREE.Mesh(K.boxGeo(1.05, 0.07, 6.62), K.mat(0x1c2238, { rough: 0.6 }));
        stripe.position.set(st * 1.75, 0.26, 0);
        deck.add(stripe);
      }
      part(rg, K.boxGeo(6.0, 0.5, 7.0), K.mat(0x6a7488, { rough: 0.7 }), 0, 0.15, 0);
      part(rg, K.boxGeo(0.3, 1.6, 5.6), K.mat(0xff7a3d, { rough: 0.6 }), -2.92, 0.95, 0.6);
      part(rg, K.boxGeo(0.3, 1.6, 5.6), K.mat(0xff7a3d, { rough: 0.6 }), 2.92, 0.95, 0.6);
      grp.add(rg);
      G.ramps.push({ s: rs, lat: rl, mesh: rg });
    });

    /* ── 풍경 소품 ─────────────────────────────── */
    var placed = [];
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
          if (dx * dx + dz * dz < (placed[q].r + radius) * (placed[q].r + radius) * 0.36) { ok = false; break; }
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
      part(pg, K.cylGeo(0.24, 0.42, 5.0, 6), K.mat(0x9a7442, { rough: 0.95 }), 0, 2.5, 0, 0, 0, 0.08);
      for (var li = 0; li < 7; li++) {
        var leaf = new THREE.Mesh(K.boxGeo(3.4, 0.14, 0.9), K.mat(li % 2 ? 0x2fae5c : 0x24924a, { rough: 0.9, flat: true }));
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
        var m = new THREE.Mesh(K.geo('hsPyr', function () { return new THREE.ConeGeometry(1, 1, 4); }), K.mat(0xe9c579, { flat: true, rough: 0.92 }));
        m.scale.set(rad, h, rad); m.position.y = h / 2; m.rotation.y = Math.PI / 4; pg.add(m);
        var cap = new THREE.Mesh(K.geo('hsPyr', function () { return new THREE.ConeGeometry(1, 1, 4); }), K.mat(0xffe6a8, { flat: true, rough: 0.85 }));
        cap.scale.set(rad * 0.2, h * 0.2, rad * 0.2); cap.position.y = h - h * 0.1; cap.rotation.y = Math.PI / 4; pg.add(cap);
        var base = new THREE.Mesh(K.cylGeo(rad * 1.5, rad * 1.62, 1.4, 8), K.mat(0xd9c08a, { rough: 0.95 }));
        base.position.y = 0.3; pg.add(base);
        return pg;
      });
      tryPlace(12, 7, 34, 10, function (r) {
        var pg = new THREE.Group();
        var rad = 5 + r() * 4;
        var sand = new THREE.Mesh(K.cylGeo(rad, rad * 1.25, 1.5, 10), K.mat(0xf0d79a, { rough: 0.95 })); sand.position.y = 0.4; pg.add(sand);
        var grass = new THREE.Mesh(K.cylGeo(rad * 0.72, rad * 0.85, 0.5, 10), K.mat(0x6fc46a, { rough: 0.9 })); grass.position.y = 1.25; pg.add(grass);
        var pn = 1 + Math.floor(r() * 3);
        for (var pi = 0; pi < pn; pi++) {
          var pm = makePalm(); pm.position.set((r() - 0.5) * rad, 1.4, (r() - 0.5) * rad); pm.scale.setScalar(0.85 + r() * 0.5); pg.add(pm);
        }
        return pg;
      });
      tryPlace(8, 12, 40, 12, function (r) {
        var pg = new THREE.Group();
        var rad = 3 + r() * 4;
        var rock = new THREE.Mesh(K.sphereGeo(1, 10), K.mat(0xb7a48a, { flat: true, rough: 0.95 }));
        rock.scale.set(rad, rad * 0.7, rad * 0.85); rock.position.y = rad * 0.25; pg.add(rock);
        return pg;
      });
    } else if (def.id === 'gorge') {
      tryPlace(9, 12, 40, 18, function (r) {
        var pg = new THREE.Group();
        var col = [0xc2603f, 0xa8482f, 0xd9784a][Math.floor(r() * 3)];
        var h = 16 + r() * 24, rad = 7 + r() * 8;
        var m = new THREE.Mesh(K.geo('hsMesa', function () { return new THREE.ConeGeometry(0.8, 1, 6); }), K.mat(col, { flat: true, rough: 0.95 }));
        m.scale.set(rad, h, rad); m.position.y = h / 2 - 0.4; m.rotation.y = r() * TAU; pg.add(m);
        var top = new THREE.Mesh(K.cylGeo(rad * 0.5, rad * 0.62, 1.6, 6), K.mat(col, { flat: true, rough: 0.95 }));
        top.position.y = h * 0.82; top.rotation.y = m.rotation.y; pg.add(top);
        return pg;
      });
      tryPlace(6, 9, 30, 15, function (r) {
        var pg = new THREE.Group();
        var R = 7 + r() * 4, T = 1.7 + r() * 0.7;
        var col = [0xc2603f, 0xa8482f][Math.floor(r() * 2)];
        var m = new THREE.Mesh(K.geo('hsArch', function () { return new THREE.TorusGeometry(1, 0.2, 8, 18, Math.PI); }), K.mat(col, { flat: true, rough: 0.95 }));
        m.scale.set(R, R, T * 5); m.position.y = R * 0.92; pg.add(m);
        [-1, 1].forEach(function (sx) {
          var leg = new THREE.Mesh(K.cylGeo(T, T * 1.3, R * 0.8, 7), K.mat(col, { flat: true, rough: 0.95 }));
          leg.position.set(sx * R, R * 0.4, 0); leg.scale.z = 1.6; pg.add(leg);
        });
        pg.scale.setScalar(1 + r() * 0.4);
        return pg;
      });
      tryPlace(8, 8, 36, 10, function (r) {
        var pg = new THREE.Group();
        var col = [0xb8553a, 0x9c4630, 0xd06a44][Math.floor(r() * 3)];
        var h = 22 + r() * 26;
        var a = new THREE.Mesh(K.coneGeo(1, 1, 5), K.mat(col, { flat: true, rough: 0.95 }));
        a.scale.set(6 + r() * 4, h, 6 + r() * 3); a.position.y = h / 2 - 0.5; pg.add(a);
        var b = new THREE.Mesh(K.coneGeo(1, 1, 5), K.mat(col, { flat: true, rough: 0.95 }));
        b.scale.set(3.5, h * 0.55, 3.5); b.position.set(5, h * 0.27, 2); pg.add(b);
        return pg;
      });
    } else {
      var bldTexs = [makeWindowTexture('#7df3ff', '#ff6fd8', 11), makeWindowTexture('#ffd65a', '#7df3ff', 23), makeWindowTexture('#ff6fd8', '#ffb347', 37), makeWindowTexture('#9fb7ff', '#ffe27a', 53)];
      tryPlace(16, 15, 46, 20, function (r) {
        var pg = new THREE.Group();
        var w = 9 + r() * 9, d = 9 + r() * 9, h = 16 + r() * 46;
        var t2 = bldTexs[Math.floor(r() * bldTexs.length)].clone();
        t2.needsUpdate = true;
        t2.wrapS = t2.wrapT = THREE.RepeatWrapping;
        t2.repeat.set(Math.max(1, Math.round(w / 8)), Math.max(1, Math.round(h / 14)));
        var m = new THREE.Mesh(K.boxGeo(1, 1, 1), new THREE.MeshBasicMaterial({ map: t2 }));
        m.scale.set(w, h, d); m.position.y = h / 2; pg.add(m);
        var roof = new THREE.Mesh(K.boxGeo(1, 1, 1), K.mat(0x0a1230, { rough: 0.8 }));
        roof.scale.set(w * 1.04, 0.8, d * 1.04); roof.position.y = h + 0.4; pg.add(roof);
        if (r() < 0.65) {
          var neon = new THREE.Mesh(K.boxGeo(1, 1, 1), new THREE.MeshBasicMaterial({ color: r() < 0.5 ? 0x22e3ff : 0xff4fd8 }));
          neon.scale.set(w * 1.03, 0.55, 0.55); neon.position.y = h * 0.87; pg.add(neon);
        }
        return pg;
      });
      tryPlace(6, 12, 38, 14, function (r) {
        var pg = new THREE.Group();
        var yM = K.mat(r() < 0.5 ? 0xff7a3d : 0xffc83d, { rough: 0.6 }), dM = K.mat(0x26324e, { rough: 0.7 });
        part(pg, K.boxGeo(1.6, 26, 1.6), yM, 0, 13, 0);
        part(pg, K.boxGeo(1.6, 1.2, 1.6), K.mat(0xffffff, { basic: true }), 0, 26.2, 0);
        part(pg, K.boxGeo(22, 1.2, 1.4), yM, 7, 25, 0);
        part(pg, K.boxGeo(0.3, 6, 0.3), dM, 14, 21.5, 0);
        part(pg, K.boxGeo(2.2, 1.6, 1.6), dM, 14, 17.8, 0);
        part(pg, K.boxGeo(9, 0.5, 0.5), yM, 4.2, 27.2, 0, 0, 0, -0.32);
        part(pg, K.sphereGeo(0.55, 8), new THREE.MeshBasicMaterial({ color: 0xff4d5d }), 18, 24.6, 0);
        return pg;
      });
      tryPlace(2, 11, 24, 14, function () {
        var pg = new THREE.Group();
        var white = K.mat(0xf2f6ff, { rough: 0.7 }), red = K.mat(0xe8365d, { rough: 0.6 });
        part(pg, K.cylGeo(3.2, 4.0, 2.0, 12), K.mat(0x8a94b8, { rough: 0.85 }), 0, 0.8, 0);
        part(pg, K.cylGeo(1.9, 2.6, 7, 12), white, 0, 5.4, 0);
        part(pg, K.cylGeo(2.05, 2.2, 2.0, 12), red, 0, 5.6, 0);
        part(pg, K.cylGeo(1.5, 1.9, 7, 12), white, 0, 12.2, 0);
        part(pg, K.cylGeo(2.0, 1.7, 0.7, 12), red, 0, 16.0, 0);
        part(pg, K.cylGeo(1.25, 1.25, 2.2, 10), new THREE.MeshBasicMaterial({ color: 0xfff3b0 }), 0, 17.4, 0);
        part(pg, K.coneGeo(1.7, 2.0, 10), red, 0, 19.4, 0);
        return pg;
      });
    }

    /* 먼 지평선 능선 */
    var hz = new THREE.Group();
    var cx = (tr.minX + tr.maxX) / 2, cz = (tr.minZ + tr.maxZ) / 2;
    for (var hi = 0; hi < 22; hi++) {
      var ang = hi / 22 * TAU + rng() * 0.12;
      var rad = 400 + rng() * 120;
      var hh = 34 + rng() * 60;
      var hm = new THREE.Mesh(K.geo('hsHz', function () { return new THREE.ConeGeometry(1, 1, 5); }), K.mat(th.horizon, { flat: true, rough: 1 }));
      hm.scale.set(44 + rng() * 30, hh, 40 + rng() * 26);
      hm.position.set(cx + Math.cos(ang) * rad, hh / 2 - 3, cz + Math.sin(ang) * rad);
      hm.rotation.y = rng() * TAU;
      hz.add(hm);
    }
    hz.position.y = 0;
    grp.add(hz);

    grp.userData = { sky: sky, sunDisc: sunDisc, stars: stars, clouds: clouds, waveTex: waveTex, sunDir: new THREE.Vector3(-0.35, 0.4, -0.85) };
    return grp;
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
    desc: '3D 수상 제트스키 전투 레이싱! 기종 3종·트랙 3종, 6척이 3바퀴를 달리며 미사일·수뢰·부스터로 맞붙는 해상 서바이벌. 부스터 링·아이템 상자·점프 램프를 타고 1위를 차지하세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return fmtTime(v); },
    controls: '←→ 조향 · ↑가속 ↓감속 · Space/F 미사일 · E 수뢰 · Shift 부스트 · Esc 일시정지',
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
            '<p class="sub">3D 제트스키 전투 레이싱 · 6척 · 3바퀴</p>' +
          '</div>' +
          '<div class="hud">' +
            '<div class="pill hot"><span class="lbl">순위</span><span class="val" id="hs-rank">-/6</span></div>' +
            '<div class="pill"><span class="lbl">바퀴</span><span class="val" id="hs-lap">1/3</span></div>' +
            '<div class="pill"><span class="lbl">속도 km/h</span><span class="val" id="hs-speed">0</span></div>' +
            '<div class="pill"><span class="lbl">체력</span><span class="val hs-hp" id="hs-hp">♥♥♥</span></div>' +
            '<div class="pill"><span class="lbl">무기</span><span class="val" id="hs-ammo">🎯1 💣1</span></div>' +
          '</div>' +
        '</div>' +
        '<div class="hs-root">' +
          '<div class="hs-stage-wrap" id="hs-wrap">' +
            '<canvas class="hs-canvas" id="hs-canvas" role="img" aria-label="하이드로 스트라이크 게임 화면"></canvas>' +
            '<div class="hs-banner" id="hs-banner" aria-live="polite"></div>' +
            '<canvas class="hs-minimap" id="hs-minimap" width="208" height="208" aria-hidden="true"></canvas>' +
            '<div class="hs-boostwrap"><span class="hs-boostlbl">⚡ 부스트</span><div class="hs-boostbar"><div class="hs-boostfill" id="hs-boostfill"></div></div></div>' +
            '<div class="hs-overlay" id="hs-menu" role="dialog" aria-label="하이드로 스트라이크 기종·트랙 선택"></div>' +
            '<div class="hs-overlay result" id="hs-result" role="dialog" aria-label="레이스 결과">' +
              '<h3 class="hs-ovtitle" id="hs-rtitle">🏁 FINISH!</h3>' +
              '<div class="hs-rankbig" id="hs-rrank">1위</div>' +
              '<div class="hs-newrec" id="hs-rnew" hidden>🏆 트랙 최고 기록!</div>' +
              '<div class="hs-stats">' +
                '<div class="hs-stat"><span class="lbl">기록</span><span class="val" id="hs-rtime">0:00.00</span></div>' +
                '<div class="hs-stat"><span class="lbl">최고 기록</span><span class="val" id="hs-rbest">-</span></div>' +
                '<div class="hs-stat"><span class="lbl">명중</span><span class="val" id="hs-rhits">0</span></div>' +
                '<div class="hs-stat"><span class="lbl">획득 코인</span><span class="val" id="hs-rcoins">+0</span></div>' +
              '</div>' +
              '<p class="hs-ovsub" id="hs-rsum"></p>' +
              '<div class="hs-btnrow">' +
                '<button class="btn primary" type="button" id="hs-retry">🔄 다시 도전</button>' +
                '<button class="btn" type="button" id="hs-tomenu">🏁 기종·트랙 변경</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="hs-controls" id="hs-controls">' +
            '<button class="btn hs-cbtn hs-cbtn-steer" type="button" data-k="left" aria-label="왼쪽 조향">◀</button>' +
            '<button class="btn hs-cbtn hs-cbtn-steer" type="button" data-k="right" aria-label="오른쪽 조향">▶</button>' +
            '<button class="btn hs-cbtn hs-cbtn-missile" type="button" data-k="missile">🎯 미사일</button>' +
            '<button class="btn hs-cbtn hs-cbtn-mine" type="button" data-k="mine">💣 수뢰</button>' +
            '<button class="btn hs-cbtn hs-cbtn-boost" type="button" data-k="boost">🔥 부스트</button>' +
          '</div>' +
          '<p class="hs-hint">PC: <span class="kbd">←</span><span class="kbd">→</span> 조향 · <span class="kbd">↑</span> 가속 · <span class="kbd">↓</span> 감속 · <span class="kbd">Space</span>/<span class="kbd">F</span> 미사일 · <span class="kbd">E</span> 수뢰 · <span class="kbd">Shift</span>/<span class="kbd">B</span> 부스트 · <span class="kbd">Esc</span> 일시정지</p>' +
        '</div>' +
      '</div>';

    var $ = function (id) { return root.querySelector('#' + id); };
    var wrap = $('hs-wrap');
    var canvas = $('hs-canvas');
    var bannerEl = $('hs-banner');
    var mmCanvas = $('hs-minimap');
    var mmCtx = mmCanvas.getContext('2d');
    var boostFill = $('hs-boostfill');
    var menuEl = $('hs-menu');
    var resultEl = $('hs-result');
    var rankEl = $('hs-rank'), lapEl = $('hs-lap'), speedEl = $('hs-speed'), hpEl = $('hs-hp'), ammoEl = $('hs-ammo');
    var retryBtn = $('hs-retry'), toMenuBtn = $('hs-tomenu');
    var rTitle = $('hs-rtitle'), rRank = $('hs-rrank'), rNew = $('hs-rnew'), rTime = $('hs-rtime'), rBest = $('hs-rbest'), rHits = $('hs-rhits'), rCoins = $('hs-rcoins'), rSum = $('hs-rsum');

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
      status: 'menu', time: 0, raceTime: 0, countT: 0, lastCount: 3,
      selCraft: 'kestrel', selTrack: 'oasis',
      save: null, racers: [], player: null,
      tr: null, trDef: null, world: null,
      missiles: [], mines: [], rings: [], boxes: [], ramps: [],
      keys: { left: false, right: false, up: false, down: false, boost: false },
      camAngle: 0.8, camSnap: true, look: new THREE.Vector3(),
      banner: null, resultT: 0, resultShown: false, hits: 0, result: null,
      rankT: 0, bumpCd: 0, map: null, scene: scene, autoThrottle: false, frozen: false,
      stats: { pFire: 0, pMine: 0, aiFire: 0, aiMine: 0, pRings: 0, pBoxes: 0, pJumps: 0 }
    };
    G.save = loadSave();

    var entRoot = new THREE.Group();
    scene.add(entRoot);
    var fx = K.makeParticles(scene, { max: 220, geo: K.sphereGeo(1, 6) });

    /* 웨이크(물보라 거품) 풀 — 부드러운 원형 거품 텍스처 */
    var wakePool = (function () {
      var pool = [], geo = K.geo('hsWake', function () { return new THREE.PlaneGeometry(1, 1); });
      var foamTex = makeFoamTexture();
      for (var i = 0; i < 64; i++) {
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
      for (var i = 0; i < 6; i++) {
        var mat = new THREE.MeshBasicMaterial({ color: 0xdff8ff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
        var mesh = new THREE.Mesh(geo, mat);
        mesh.visible = false;
        scene.add(mesh);
        pool.push({ mesh: mesh, mat: mat, age: 0, life: 0.62, active: false, height: 10, scale: 1 });
      }
      return { pool: pool, next: 0 };
    })();
    G.wakes = wakePool;
    G.pillars = pillarPool;

    var overallBest = Number(Arcade.storage.get(BEST_KEY, 0)) || 0;

    /* ── 저장 ─────────────────────────────────── */
    function loadSave() {
      var s = null;
      try { s = Arcade.storage.get(SAVE_KEY, null); } catch (e) { s = null; }
      var out = { coins: 0, unlocked: ['kestrel'], best: {} };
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
      }
      if (out.unlocked.indexOf('kestrel') < 0) out.unlocked.unshift('kestrel');
      return out;
    }
    function persist() { try { Arcade.storage.set(SAVE_KEY, G.save); } catch (e) {} }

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
      G.rings = []; G.boxes = []; G.ramps = [];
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

    function setCraft(id) {
      if (!CRAFTS[id]) return;
      G.selCraft = id;
      var pl = G.player;
      if (!pl) return;
      if (pl.mesh) scene.remove(pl.mesh);
      var c = CRAFTS[id];
      pl.craftId = id; pl.craft = c; pl.maxHp = c.hp; pl.hp = c.hp;
      pl.mesh = buildCraft(id, { main: c.rgb, trim: c.trim, jacket: c.jacket, helmet: 0xffffff });
      scene.add(pl.mesh);
    }

    /* ── 레이서 구성 ───────────────────────────── */
    function buildRacers() {
      G.racers.forEach(function (r) { if (r.mesh) scene.remove(r.mesh); if (r.shadow) scene.remove(r.shadow); });
      G.racers = [];
      var defs = [];
      for (var i = 0; i < 5; i++) {
        defs.push({ craftId: AI_CRAFT[i], isPlayer: false, main: AI_COL[i], jacket: AI_JACKET[i], helmet: 0xffffff, label: AI_LABEL[i], dot: hexCss(AI_COL[i]) });
      }
      var pc = CRAFTS[G.selCraft];
      defs.push({ craftId: pc.id, isPlayer: true, main: pc.rgb, jacket: pc.jacket, helmet: 0xffffff, label: '나', dot: '#ffe27a' });
      defs.forEach(function (d, idx) {
        var craft = CRAFTS[d.craftId];
        var mesh = buildCraft(d.craftId, { main: d.main, trim: 0xffffff, jacket: d.jacket, helmet: d.helmet });
        scene.add(mesh);
        var shadow = makeShadow();
        scene.add(shadow);
        var r = {
          idx: idx, isPlayer: !!d.isPlayer, craftId: d.craftId, craft: craft, label: d.label, dot: d.dot,
          mesh: mesh, shadow: shadow,
          s: 0, lat: 0, speed: 0, steer: 0, crossings: 0, total: 0, rank: idx + 1,
          hp: craft.hp, maxHp: craft.hp, shield: 0, missiles: 1, mines: 1, boost: 35, boosting: false,
          spinT: 0, spinAngle: 0, jumpY: 0, vy: 0, airborne: false, finished: false, finishTime: 0,
          missileCd: 0, mineCd: 0, bobPhase: idx * 1.37, wakeT: idx * 0.011, sprayT: idx * 0.013,
          ai: {
            skill: AI_SKILL[idx] * (0.985 + Math.random() * 0.03), phase: idx * 2.1 + Math.random() * 1.5,
            target: 0, throttle: 1, speedMul: 1, boostT: 0, boost: false,
            actT: 1.2 + idx * 0.5, ammoT: 4 + idx * 0.9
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
        r.s = gp.s; r.lat = gp.lat; r.speed = 0; r.steer = 0; r.crossings = 0; r.total = r.s; r.rank = idx + 1;
        r.maxHp = r.craft.hp; r.hp = r.maxHp; r.shield = 0; r.missiles = 1; r.mines = 1;
        r.boost = r.isPlayer ? 50 : 35; r.boosting = false;
        r.spinT = 0; r.spinAngle = 0; r.jumpY = 0; r.vy = 0; r.airborne = false; r.finished = false; r.finishTime = 0;
        r.missileCd = 0; r.mineCd = 0; r.wakeT = 0; r.sprayT = 0;
        if (!r.isPlayer) {
          r.ai.target = gp.lat; r.ai.throttle = 1; r.ai.speedMul = r.ai.skill; r.ai.boostT = 0; r.ai.boost = false;
          r.ai.actT = 1.2 + idx * 0.5; r.ai.ammoT = 4 + idx * 0.9;
        }
      });
    }

    function clearEntities() {
      G.missiles.forEach(function (m) { entRoot.remove(m.mesh); });
      G.mines.forEach(function (m) { entRoot.remove(m.mesh); });
      G.missiles = []; G.mines = [];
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
      g.strokeStyle = 'rgba(6,12,36,.92)'; g.lineWidth = 14; g.stroke();
      g.strokeStyle = '#7fe3ff'; g.lineWidth = 7; g.stroke();
      var sp = G.tr.pts[0];
      g.fillStyle = '#ffe27a';
      g.beginPath(); g.arc((sp.x - G.tr.minX) * M.sc + M.ox, (sp.z - G.tr.minZ) * M.sc + M.oz, 4.5, 0, TAU); g.fill();
      for (i = 0; i < G.mines.length; i++) {
        var mp = mapXY(G.mines[i].s, G.mines[i].lat);
        g.fillStyle = '#ff4d5d'; g.beginPath(); g.arc(mp[0], mp[1], 4, 0, TAU); g.fill();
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

    /* ── 무기 엔티티 ───────────────────────────── */
    function makeMissileMesh() {
      var g = new THREE.Group();
      var body = new THREE.Mesh(K.cylGeo(0.16, 0.16, 1.5, 8), K.mat(0xf2f6ff, { rough: 0.3, metal: 0.5, emissive: 0x2a6a9a, emi: 0.5 }));
      body.rotation.x = Math.PI / 2; g.add(body);
      var nose = new THREE.Mesh(K.coneGeo(0.17, 0.55, 8), new THREE.MeshBasicMaterial({ color: 0xff4d5d }));
      nose.rotation.x = -Math.PI / 2; nose.position.z = -1.0; g.add(nose);
      var glow = new THREE.Mesh(K.sphereGeo(0.32, 8), new THREE.MeshBasicMaterial({ color: 0x7df3ff, transparent: true, opacity: 0.75, depthWrite: false }));
      glow.position.z = 0.85; g.add(glow);
      var fin1 = new THREE.Mesh(K.boxGeo(0.56, 0.06, 0.3), new THREE.MeshBasicMaterial({ color: 0xffc83d }));
      fin1.position.z = 0.55; g.add(fin1);
      var fin2 = fin1.clone(); fin2.rotation.z = Math.PI / 2; g.add(fin2);
      return g;
    }
    function placeMissile(m) {
      var at = trackAt(G.tr, m.s);
      m.mesh.position.set(at.x + at.rx * m.lat, 1.15 + Math.sin(G.time * 20 + m.age * 9) * 0.06, at.z + at.rz * m.lat);
      m.mesh.rotation.set(0, at.heading, 0);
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
    function placeMine(m) {
      var lp = trackXZ(G.tr, m.s, m.lat);
      var bob = Math.sin(G.time * 4 + m.s * 0.3) * 0.06;
      m.mesh.position.set(lp.x, 0.05 + bob, lp.z);
      m.mesh.rotation.y += 0.02;
      /* 카메라 바로 앞 기뢰가 시야를 가리지 않게 가까우면 작게·숨김 */
      var cd = Math.hypot(lp.x - camera.position.x, lp.z - camera.position.z);
      var sc = clamp((cd - 2.6) / 4.0, 0.0001, 1);
      m.mesh.scale.setScalar(sc);
      m.mesh.visible = m.life > 0 && sc > 0.02;
    }

    function fireMissile(owner, targetOpt) {
      if (!owner || owner.finished) return false;
      if (owner.spinT > 0 || owner.missileCd > 0) return false;
      if (owner.missiles <= 0) {
        if (owner.isPlayer) banner('🎯 미사일 없음!', 'warn', 0.7);
        return false;
      }
      var L = G.tr.L;
      var tg = (targetOpt !== undefined) ? targetOpt : findMissileTarget(owner, owner.isPlayer ? 96 : 46);
      owner.missiles--;
      owner.missileCd = owner.craft.missileCd;
      var m = {
        owner: owner, s: owner.s + 3.4, lat: owner.lat,
        speed: 86 + owner.speed * 0.45, target: tg || null,
        life: 2.8, age: 0, trailT: 0, mesh: makeMissileMesh()
      };
      if (m.s >= L) m.s -= L;
      entRoot.add(m.mesh);
      placeMissile(m);
      G.missiles.push(m);
      if (owner.isPlayer) { G.stats.pFire++; SND.play('missile'); }
      else if (G.player && owner.s >= 0) {
        // 가까운 AI 사격만 들리게
        var dd = Math.abs(wrapDelta(owner.s, G.player.s, L));
        if (dd < 90) SND.play('missile');
      }
      return true;
    }

    function dropMine(owner) {
      if (!owner || owner.finished) return false;
      if (owner.spinT > 0 || owner.mineCd > 0) return false;
      if (owner.mines <= 0) {
        if (owner.isPlayer) banner('💣 수뢰 없음!', 'warn', 0.7);
        return false;
      }
      var L = G.tr.L;
      owner.mines--;
      owner.mineCd = owner.craft.mineCd;
      var ms = owner.s - 4.8; if (ms < 0) ms += L;
      var mine = { owner: owner, s: ms, lat: owner.lat, arm: 0.18, life: 24, mesh: makeMineMesh() };
      entRoot.add(mine.mesh);
      placeMine(mine);
      G.mines.push(mine);
      if (owner.isPlayer) { G.stats.pMine++; SND.play('drop'); }
      return true;
    }

    function findMissileTarget(owner, maxAhead) {
      var L = G.tr.L, best = null, bestGap = 1e9;
      for (var i = 0; i < G.racers.length; i++) {
        var r = G.racers[i];
        if (r === owner || r.finished) continue;
        var gap = gapAhead(r.s, owner.s, L);
        if (gap < 0.8 || gap > maxAhead) continue;
        if (Math.abs(r.lat - owner.lat) > 12) continue;
        if (gap < bestGap) { bestGap = gap; best = r; }
      }
      return best;
    }

    function hitRacer(target, owner, kind) {
      if (!target || target.finished) return;
      var lp = trackXZ(G.tr, target.s, target.lat);
      if (target.shield > 0) {
        target.shield = 0;
        spawnPillar(lp.x, lp.z, 0x7df3ff, 0.62);
        fx.burst(lp.x, 1.3, lp.z, 0x9ff3ff, 14, 8, { gravity: 8 });
        if (target.isPlayer) { banner('🛡 쉴드 방어!', 'pick', 1.0); SND.play('shield'); }
        else if (owner && owner.isPlayer) { banner('🛡 ' + target.label + ' 쉴드에 막혔다!', 'warn', 0.9); SND.play('bounce'); }
        return;
      }
      target.spinT = Math.max(target.spinT, kind === 'mine' ? 1.1 : 1.32);
      target.speed *= 0.5;
      target.boost = Math.max(0, target.boost - 20);
      target.hp -= 1;
      spawnPillar(lp.x, lp.z, 0xe6fbff, 1.0);
      fx.burst(lp.x, 1.5, lp.z, 0xc8f4ff, 22, 11, { gravity: 16, life: 1.1 });
      fx.burst(lp.x, 1.5, lp.z, 0x6fd8ff, 14, 8, { gravity: 10, life: 0.9 });
      SND.play('explosion');
      if (target.hp <= 0) {
        target.hp = target.maxHp;
        target.spinT = Math.max(target.spinT, 1.9);
        target.speed *= 0.72;
        spawnPillar(lp.x, lp.z, 0xffffff, 1.45);
        if (target.isPlayer) banner('💥 침수! 긴급 수리 완료', 'warn', 1.4);
      } else if (target.isPlayer) {
        banner(kind === 'mine' ? '💣 기뢰 명중! 스핀!' : '🎯 미사일 피격! 스핀!', 'warn', 1.15);
        SND.play('crash');
      }
      if (owner && owner.isPlayer && target !== owner) {
        G.hits++;
        banner('💥 명중! ' + target.label + ' 스핀!', 'pick', 1.0);
        SND.play('hit');
      }
    }

    function giveItem(r) {
      var roll = Math.random();
      if (roll < 0.34) {
        if (r.missiles < 3) { r.missiles++; return '🎯 미사일 +1'; }
        r.boost = Math.min(100, r.boost + 20); return '⚡ 부스터 +20';
      }
      if (roll < 0.60) {
        if (r.mines < 2) { r.mines++; return '💣 수뢰 +1'; }
        r.boost = Math.min(100, r.boost + 20); return '⚡ 부스터 +20';
      }
      if (roll < 0.80) {
        if (r.shield < 1) { r.shield = 1; return '🛡 쉴드 장착!'; }
        r.boost = Math.min(100, r.boost + 25); return '⚡ 부스터 +25';
      }
      r.boost = Math.min(100, r.boost + 45); return '⚡ 부스터 +45';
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
      a.ammoT -= dt;
      var target = Math.sin(r.s * 0.011 + a.phase) * tr.halfW * 0.42;
      /* 부스터 링을 노린다 */
      for (i = 0; i < G.rings.length; i++) {
        var rg = G.rings[i];
        if (rg.cds[r.idx] > 0) continue;
        var dg = gapAhead(rg.s, r.s, L);
        if (dg > 1 && dg < 34 && Math.abs(rg.lat - r.lat) < tr.halfW * 0.8) { target = rg.lat; break; }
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
      /* 앞의 기뢰 회피 */
      for (i = 0; i < G.mines.length; i++) {
        var mn = G.mines[i];
        var dm = gapAhead(mn.s, r.s, L);
        if (dm > 0.5 && dm < 24 && Math.abs(mn.lat - r.lat) < 2.9) {
          target = clamp(mn.lat >= r.lat ? mn.lat - 3.6 : mn.lat + 3.6, -(tr.halfW - 1.8), tr.halfW - 1.8);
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
        a.actT = rand(1.5, 3.3);
        if (r.missiles > 0 && r.missileCd <= 0) {
          var tg = findMissileTarget(r, 44);
          if (tg && Math.random() < 0.86) { if (fireMissile(r, tg) && !r.isPlayer) G.stats.aiFire++; }
        }
        if (r.mines > 0 && r.mineCd <= 0 && rivalBehind(r, 17) && Math.random() < 0.75) { if (dropMine(r) && !r.isPlayer) G.stats.aiMine++; }
        if (!a.boost && r.boost > 55 && straightness(r) > 0.86 && Math.random() < 0.75) a.boostT = rand(1.3, 2.4);
      }
      /* 탄약 보급 */
      if (a.ammoT <= 0) {
        a.ammoT = rand(6.5, 10.5);
        if (r.missiles < 1) r.missiles = 1;
        if (r.mines < 1 && Math.random() < 0.6) r.mines = 1;
        if (!r.shield && Math.random() < 0.22) r.shield = 1;
      }
      return { steerIn: clamp((a.target - r.lat) * 0.55, -1, 1), throttle: 1, wantBoost: a.boost };
    }

    /* ── 레이서 업데이트 ───────────────────────── */
    function updateRacer(r, dt) {
      var tr = G.tr, L = tr.L, craft = r.craft;
      r.missileCd = Math.max(0, r.missileCd - dt);
      r.mineCd = Math.max(0, r.mineCd - dt);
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

      /* 부스트 */
      if (wantBoost && r.boost > 0.5 && r.spinT <= 0) {
        if (!r.boosting) {
          r.boosting = true;
          if (r.isPlayer) SND.play('boost');
        }
        r.boost -= 26 * dt;
        if (r.boost <= 0) { r.boost = 0; r.boosting = false; }
      } else r.boosting = false;
      if (!r.boosting) r.boost = Math.min(100, r.boost + 4.5 * dt);

      /* 속도 */
      var spinF = r.spinT > 0 ? 0.4 : 1;
      var base = craft.top * throttle * (r.boosting ? 1.3 : 1) * spinF * (r.isPlayer ? 1 : r.ai.speedMul);
      if (r.airborne) base *= 1.04;
      if (r.speed < base) {
        var acc = craft.accel * (r.boosting ? 1.9 : 1) * (r.speed < base * 0.4 ? 1.7 : 1);
        r.speed = Math.min(base, r.speed + acc * dt);
      } else {
        r.speed = Math.max(base, r.speed - 30 * dt);
      }

      /* 조향 · 옆 이동 */
      r.steer += (steerIn - r.steer) * (1 - Math.exp(-9 * dt));
      var latSpeed = craft.steer * clamp(r.speed / 32, 0.45, 1.2) * (r.spinT > 0 ? 0.25 : 1);
      r.lat += r.steer * latSpeed * dt;
      var lim = tr.halfW - 0.9;
      if (r.lat > lim) { r.lat = lim; r.speed = Math.max(8, r.speed - 14 * dt); if (r.isPlayer) bumpFx(r, dt); }
      else if (r.lat < -lim) { r.lat = -lim; r.speed = Math.max(8, r.speed - 14 * dt); if (r.isPlayer) bumpFx(r, dt); }

      /* 점프 램프 */
      if (!r.airborne && r.jumpY <= 0) {
        for (var ri = 0; ri < G.ramps.length; ri++) {
          var rp = G.ramps[ri];
          var dR = wrapDelta(r.s, rp.s, L);
          if (dR >= -0.1 && dR < r.speed * dt + 0.5 && Math.abs(r.lat - rp.lat) < 3.1 && r.speed > 16) {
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

      /* 부스터 링 (레이서별 쿨다운 — AI가 지나가도 플레이어 기회는 그대로) */
      for (var i = 0; i < G.rings.length; i++) {
        var rg = G.rings[i];
        if (rg.cds[r.idx] > 0) continue;
        if (Math.abs(wrapDelta(r.s, rg.s, L)) < 2.0 && Math.abs(r.lat - rg.lat) < 2.3 && r.jumpY < 1.2) {
          rg.cds[r.idx] = 5;
          rg.cd = rg.cds[5];
          r.boost = Math.min(100, r.boost + 35);
          r.speed = Math.max(r.speed, craft.top * 1.06);
          if (r.isPlayer) { G.stats.pRings++; SND.play('boost'); banner('⚡ 부스터 링!', 'pick', 0.8); }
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
          if (r.isPlayer) { G.stats.pBoxes++; SND.play('pickup'); banner(msg, 'pick', 0.9); }
          var bp = trackXZ(tr, bx.s, bx.lat);
          fx.burst(bp.x, 1.8, bp.z, 0xffe27a, 10, 6, { gravity: 4 });
        }
      }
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
          /* 부스터 램: 부스트 중인 쪽이 상대를 옆으로 밀어낸다 */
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
      if (r.crossings === 2 && r.isPlayer) banner('2바퀴째! 2/3', 'pick', 1.2);
      else if (r.crossings === 3 && r.isPlayer) banner('마지막 바퀴! 🏁', 'pick', 1.4);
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

    function endRace() {
      G.status = 'finished';
      G.resultT = 0; G.resultShown = false;
      var pl = G.player;
      computeRanks();
      var rank = pl.rank;
      var base = [150, 100, 70, 50, 30, 20][Math.min(5, rank - 1)];
      var coins = base + G.hits * 5;
      var time = pl.finishTime;
      var prev = G.save.best[G.selTrack];
      var newBest = !prev || time < prev.time;
      if (newBest) G.save.best[G.selTrack] = { time: Math.round(time * 100) / 100, rank: rank };
      else if (rank < prev.rank) prev.rank = rank;
      G.save.coins += coins;
      persist();
      if (!overallBest || time < overallBest) {
        overallBest = Math.round(time * 100) / 100;
        try { Arcade.storage.set(BEST_KEY, overallBest); } catch (e) {}
      }
      var bs = G.save.best[G.selTrack];
      G.result = { rank: rank, time: time, coins: coins, hits: G.hits, newBest: newBest, bestTime: bs.time, bestRank: bs.rank };
      banner('🏁 FINISH!', 'go', 1.2);
      SND.play(rank <= 3 ? 'win' : 'lose');
    }

    function updateMissiles(dt) {
      var L = G.tr.L;
      for (var i = G.missiles.length - 1; i >= 0; i--) {
        var m = G.missiles[i];
        m.age += dt;
        m.life -= dt;
        m.s += m.speed * dt;
        if (m.s >= L) m.s -= L;
        if (m.target && !m.target.finished) {
          var tgap = gapAhead(m.target.s, m.s, L);
          if (tgap > L / 2) { m.target = null; }
          else {
            var dl = m.target.lat - m.lat;
            var tti = Math.max(0.06, tgap / Math.max(15, m.speed - 30));
            var hrate = clamp(Math.abs(dl) / tti * 1.15, 6, 44);
            m.lat += clamp(dl, -1, 1) * hrate * dt;
          }
        }
        m.trailT -= dt;
        if (m.trailT <= 0) {
          m.trailT = 0.045;
          var mp = trackXZ(G.tr, m.s, m.lat);
          fx.burst(mp.x, 1.0, mp.z, 0xbff2ff, 1, 3, { gravity: 6, life: 0.5, min: 0.12, max: 0.24 });
        }
        var hit = false;
        for (var k = 0; k < G.racers.length; k++) {
          var r = G.racers[k];
          if (r === m.owner || r.finished) continue;
          if (Math.abs(wrapDelta(m.s, r.s, L)) < 2.6 && Math.abs(m.lat - r.lat) < 2.3 && r.jumpY < 1.4) {
            hitRacer(r, m.owner, 'missile');
            hit = true;
            break;
          }
        }
        if (hit || m.life <= 0) {
          var endP = trackXZ(G.tr, m.s, m.lat);
          fx.burst(endP.x, 1.2, endP.z, 0xbff2ff, 8, 6, { gravity: 9 });
          entRoot.remove(m.mesh);
          G.missiles.splice(i, 1);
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
              hitRacer(r, m.owner, 'mine');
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

    /* ── 진행 ─────────────────────────────────── */
    function stepLogic(dt) {
      G.time += dt;
      if (G.status === 'menu') {
        updateFx(dt);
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
        updateFx(dt);
        return;
      }
      if (G.status === 'racing') G.raceTime += dt;
      var i;
      for (i = 0; i < G.racers.length; i++) updateRacer(G.racers[i], dt);
      collideRacers(dt);
      updateMissiles(dt);
      updateMines(dt);
      /* 링 · 상자 쿨다운 */
      for (i = 0; i < G.rings.length; i++) {
        var rgc = G.rings[i].cds;
        for (var qi = 0; qi < rgc.length; qi++) if (rgc[qi] > 0) rgc[qi] = Math.max(0, rgc[qi] - dt);
        G.rings[i].cd = rgc[5];
      }
      for (i = 0; i < G.boxes.length; i++) if (G.boxes[i].cd > 0) G.boxes[i].cd = Math.max(0, G.boxes[i].cd - dt);
      /* 순위 주기 갱신 */
      G.rankT -= dt;
      if (G.rankT <= 0) { G.rankT = 0.2; computeRanks(); }
      updateFx(dt);
      if (G.status === 'finished') {
        G.resultT += dt;
        if (!G.resultShown && G.resultT > 0.85) showResult();
      }
    }

    /* ── 렌더 ─────────────────────────────────── */
    function renderScene(dt) {
      var i, r, pl = G.player, tr = G.tr;
      var camMode = G.status;
      /* 레이서 포즈 */
      for (i = 0; i < G.racers.length; i++) {
        r = G.racers[i];
        var at = trackAt(tr, r.s);
        var bob = r.airborne ? 0 : Math.sin(G.time * 3.2 + r.bobPhase) * 0.06;
        var y = r.jumpY + bob;
        var x = at.x + at.rx * r.lat, z = at.z + at.rz * r.lat;
        r.mesh.position.set(x, y, z);
        var yaw = at.heading + r.steer * 0.22 + (r.spinT > 0 ? r.spinAngle : 0);
        var pitch;
        if (r.airborne) pitch = clamp(-r.vy * 0.045, -0.4, 0.35);
        else pitch = -0.02 * (r.speed / r.craft.top) + Math.abs(r.steer) * 0.04;
        r.mesh.rotation.set(pitch, yaw, -r.steer * 0.32 - (r.spinT > 0 ? 0.22 : 0) + Math.sin(G.time * 2.1 + r.bobPhase) * 0.025);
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
          var sp = 1 + Math.sin(G.time * 5 + r.idx) * 0.05;
          ud.shield.scale.set(sp, 0.72 * sp, 1.22 * sp);
          ud.shield.material.opacity = 0.16 + 0.08 * Math.sin(G.time * 6);
        }
        if (ud.radar) ud.radar.rotation.y += dt * 2.6;
        /* 그림자 */
        r.shadow.position.set(x, 0.085, z);
        var shs = r.airborne ? Math.max(0.55, 1 - r.jumpY * 0.07) : 1;
        r.shadow.scale.set(1.85 * shs, 1.2 * shs, 1);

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

      /* 미사일 · 기뢰 */
      for (i = 0; i < G.missiles.length; i++) placeMissile(G.missiles[i]);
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
      hpEl.textContent = K.heartStr(Math.max(0, pl.hp), pl.maxHp) + (pl.shield > 0 ? ' 🛡' : '');
      ammoEl.textContent = '🎯' + pl.missiles + ' 💣' + pl.mines;
      boostFill.style.width = clamp(pl.boost, 0, 100) + '%';
    }

    /* ── 오버레이 (메뉴 · 결과) ─────────────────── */
    function showMenu() {
      G.status = 'menu';
      clearEntities();
      resetRacersForRace();
      G.camAngle = 0.8;
      G.banner = null;
      bannerEl.className = 'hs-banner';
      wrap.classList.add('hs-overlay-mode');
      resultEl.classList.remove('show');
      renderMenu();
      menuEl.classList.add('show');
    }

    function craftCardHtml(id) {
      var c = CRAFTS[id], s = G.save;
      var unlocked = s.unlocked.indexOf(id) >= 0, sel = G.selCraft === id;
      var state;
      if (unlocked) state = sel ? '<span class="hs-pill gold">✓ 선택됨</span>' : '<span class="hs-pill">선택</span>';
      else state = '<span class="hs-pill lock">🔒 ' + Arcade.fmtNumber(c.price) + ' 코인 해금</span>' + (s.coins < c.price ? '<span class="hs-pill">코인 부족</span>' : '<span class="hs-pill gold">눌러서 해금</span>');
      return '<button class="hs-card craft' + (sel ? ' sel' : '') + (unlocked ? '' : ' locked') + '" type="button" data-act="craft" data-id="' + id + '">' +
        '<span class="hs-ci">' + c.icon + '</span>' +
        '<b>' + c.name + '</b>' +
        '<small>' + c.desc + '</small>' +
        '<span class="hs-bars">' + c.tags.map(function (t) { return '<span class="hs-pill">' + t + '</span>'; }).join('') + '</span>' +
        '<span class="hs-bars">' + state + '</span>' +
        '</button>';
    }
    function trackCardHtml(t) {
      var sel = G.selTrack === t.id;
      var b = G.save.best[t.id];
      var rec = b ? ('<span class="hs-pill gold">🏆 ' + fmtTime(b.time) + ' · ' + b.rank + '위</span>') : '<span class="hs-pill">기록 없음</span>';
      return '<button class="hs-card tr ' + t.themeCls + (sel ? ' sel' : '') + '" type="button" data-act="track" data-id="' + t.id + '">' +
        '<span class="hs-ci">' + t.icon + '</span>' +
        '<b>' + t.name + '</b>' +
        '<small>' + t.sub + '</small>' +
        '<span class="hs-bars">' + rec + '</span>' +
        '</button>';
    }
    function renderMenu() {
      menuEl.innerHTML =
        '<h2 class="hs-ovtitle">🚤 하이드로 스트라이크</h2>' +
        '<p class="hs-ovsub">3D 제트스키 전투 레이싱 · 6척 · 3바퀴 · <b class="hs-coins">🪙 ' + Arcade.fmtNumber(G.save.coins) + ' 코인</b></p>' +
        '<div class="hs-sec"><p class="hs-seclbl">🛥️ 기종 선택</p><div class="hs-cards">' + CRAFT_ORDER.map(craftCardHtml).join('') + '</div></div>' +
        '<div class="hs-sec"><p class="hs-seclbl">🏁 트랙 선택</p><div class="hs-cards">' + TRACKS.map(trackCardHtml).join('') + '</div></div>' +
        '<button class="btn primary hs-startbtn" type="button" data-act="start">▶ 레이스 시작</button>' +
        '<p class="hs-ovfoot">미사일·수뢰·부스터로 라이벌을 제치고 1위를 차지하세요! 부스터 링 · 아이템 상자 · 점프 램프를 활용!</p>';
    }

    function showResult() {
      G.resultShown = true;
      var res = G.result;
      if (!res) return;
      rTitle.textContent = '🏁 FINISH!';
      var medal = ['🥇 1위!', '🥈 2위!', '🥉 3위!', '4위', '5위', '6위'];
      rRank.textContent = medal[res.rank - 1] || (res.rank + '위');
      rRank.className = 'hs-rankbig' + (res.rank <= 3 ? ' top' : '');
      rTime.textContent = fmtTime(res.time);
      rBest.textContent = fmtTime(res.bestTime) + (res.newBest ? ' 🏆' : '');
      rHits.textContent = res.hits + '회';
      rCoins.textContent = '+' + res.coins;
      rNew.hidden = !res.newBest;
      rSum.textContent = res.rank === 1 ? '트랙 최고 기록을 세웠어요! 🎉' :
        (res.rank <= 3 ? '시상대에 올랐습니다! 더 높은 순위에 도전해 보세요!' : '코인을 모아 더 빠른 기종을 해금해 보세요!');
      wrap.classList.add('hs-overlay-mode');
      menuEl.classList.remove('show');
      resultEl.classList.add('show');
      G.status = 'finished';
      renderMenu();
    }

    function beginRace() {
      menuEl.classList.remove('show');
      resultEl.classList.remove('show');
      wrap.classList.remove('hs-overlay-mode');
      clearEntities();
      resetRacersForRace();
      G.status = 'countdown';
      G.countT = 3.0; G.lastCount = 3;
      G.raceTime = 0; G.hits = 0; G.resultT = 0; G.resultShown = false; G.result = null; G.rankT = 0;
      G.stats = { pFire: 0, pMine: 0, aiFire: 0, aiMine: 0, pRings: 0, pBoxes: 0, pJumps: 0 };
      G.camSnap = true;
      banner('3', 'count', 0.95);
      SND.play('tick');
      HSAudio.unlock();
      renderMenu();
    }

    /* ── 입력 ─────────────────────────────────── */
    var KEYMAP = {
      ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
      ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
      ShiftLeft: 'boost', ShiftRight: 'boost', KeyB: 'boost'
    };
    var ac = new AbortController();
    function onKeyDown(e) {
      if (e.code === 'Space' || e.code === 'KeyF') {
        if (G.status === 'racing') {
          e.preventDefault();
          if (!e.repeat) fireMissile(G.player);
        }
        return;
      }
      if (e.code === 'KeyE') {
        if (G.status === 'racing') {
          e.preventDefault();
          if (!e.repeat) dropMine(G.player);
        }
        return;
      }
      if (e.code === 'Enter') {
        if (G.status === 'menu' && !e.repeat) { e.preventDefault(); beginRace(); }
        else if (G.resultShown && !e.repeat) { e.preventDefault(); beginRace(); }
        return;
      }
      var k = KEYMAP[e.code];
      if (k) {
        if (G.status === 'racing' || G.status === 'countdown' || G.status === 'menu') e.preventDefault();
        G.keys[k] = true;
      }
    }
    function onKeyUp(e) {
      var k = KEYMAP[e.code];
      if (k) G.keys[k] = false;
    }
    function clearKeys() { G.keys.left = G.keys.right = G.keys.up = G.keys.down = G.keys.boost = false; }
    window.addEventListener('keydown', onKeyDown, { signal: ac.signal });
    window.addEventListener('keyup', onKeyUp, { signal: ac.signal });
    window.addEventListener('blur', clearKeys, { signal: ac.signal });

    var onFirstGesture = function () { HSAudio.unlock(); };
    window.addEventListener('pointerdown', onFirstGesture, { signal: ac.signal });
    window.addEventListener('touchstart', onFirstGesture, { signal: ac.signal, passive: true });

    /* 모바일 버튼 */
    root.querySelectorAll('[data-k]').forEach(function (btn) {
      var k = btn.getAttribute('data-k');
      btn.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        if (k === 'missile') { if (G.status === 'racing') fireMissile(G.player); return; }
        if (k === 'mine') { if (G.status === 'racing') dropMine(G.player); return; }
        G.keys[k] = true;
      }, { signal: ac.signal });
      var off = function () { if (k !== 'missile' && k !== 'mine') G.keys[k] = false; };
      btn.addEventListener('pointerup', off, { signal: ac.signal });
      btn.addEventListener('pointerleave', off, { signal: ac.signal });
      btn.addEventListener('pointercancel', off, { signal: ac.signal });
      btn.addEventListener('contextmenu', function (e) { e.preventDefault(); }, { signal: ac.signal });
    });

    /* 메뉴 클릭 */
    menuEl.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
      if (!btn) return;
      var act = btn.getAttribute('data-act');
      var id = btn.getAttribute('data-id');
      if (act === 'start') { beginRace(); btn.blur && btn.blur(); return; }
      if (act === 'craft') {
        var c = CRAFTS[id];
        if (!c) return;
        if (G.save.unlocked.indexOf(id) < 0) {
          if (G.save.coins >= c.price) {
            G.save.coins -= c.price;
            G.save.unlocked.push(id);
            persist();
            setCraft(id);
            SND.play('pickup');
            renderMenu();
          } else {
            SND.play('wrong');
          }
          return;
        }
        if (G.selCraft !== id) { setCraft(id); SND.play('select'); }
        renderMenu();
        return;
      }
      if (act === 'track') {
        if (G.selTrack !== id) {
          setTrack(id);
          SND.play('select');
        }
        renderMenu();
        return;
      }
    }, { signal: ac.signal });

    retryBtn.addEventListener('click', function () { beginRace(); retryBtn.blur(); }, { signal: ac.signal });
    toMenuBtn.addEventListener('click', function () { SND.play('ui'); showMenu(); toMenuBtn.blur(); }, { signal: ac.signal });

    /* ── 크기 ─────────────────────────────────── */
    function resize() {
      var w = Math.max(80, wrap.clientWidth || W);
      var h = Math.max(60, wrap.clientHeight || H);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      /* 좁은 화면(터치 조작): 가속 버튼이 없으므로 자동으로 최대 스로틀 */
      G.autoThrottle = !!(window.matchMedia && window.matchMedia('(max-width: 860px)').matches);
    }
    var ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();
    window.addEventListener('resize', resize, { signal: ac.signal });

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
      HSAudio.update(bgmOn, pl.boosting ? 1 : clamp((pl.speed - pl.craft.top * 0.8) / 20, 0, 0.6));
      HSAudio.setEngine(G.status === 'racing', clamp(pl.speed / pl.craft.top, 0, 1.35), pl.boosting ? 1 : 0);
      rafId = window.requestAnimationFrame(frame);
    }
    rafId = window.requestAnimationFrame(function (ts) { lastTs = ts; frame(ts); });

    /* ── 테스트 · 진단 훅 ───────────────────────── */
    window.__HS__ = {
      state: function () {
        var pl = G.player;
        return {
          status: G.status, track: G.selTrack, craft: G.selCraft, coins: G.save.coins, unlocked: G.save.unlocked.slice(),
          best: G.save.best, overallBest: overallBest, hits: G.hits,
          lap: Math.min(LAPS, Math.max(1, pl.crossings)), crossings: pl.crossings, rank: pl.rank,
          speed: +pl.speed.toFixed(1), kmh: Math.round(pl.speed * 3.6), hp: pl.hp, maxHp: pl.maxHp, shield: pl.shield,
          missiles: pl.missiles, mines: pl.mines, boost: +pl.boost.toFixed(1), boosting: pl.boosting, spinT: +pl.spinT.toFixed(2),
          jumpY: +pl.jumpY.toFixed(2), airborne: pl.airborne, lat: +pl.lat.toFixed(2), s: +pl.s.toFixed(2),
          ppos: (function () { var q = trackXZ(G.tr, pl.s, pl.lat); return [+q.x.toFixed(2), +q.z.toFixed(2), +q.p.tx.toFixed(3), +q.p.tz.toFixed(3)]; })(),
          camBack: +(function () { var q = trackXZ(G.tr, pl.s, pl.lat); return ((camera.position.x - q.x) * q.p.tx + (camera.position.z - q.z) * q.p.tz); })().toFixed(2),
          raceTime: +G.raceTime.toFixed(2), countT: +G.countT.toFixed(2),
          menuShown: menuEl.classList.contains('show'), resultShown: resultEl.classList.contains('show'),
          overlayMode: wrap.classList.contains('hs-overlay-mode'),
          result: G.result ? { rank: G.result.rank, time: +G.result.time.toFixed(2), coins: G.result.coins, hits: G.result.hits, newBest: G.result.newBest, bestTime: G.result.bestTime } : null,
          racers: G.racers.map(function (r) {
            return { label: r.label, craft: r.craftId, isPlayer: r.isPlayer, s: +r.s.toFixed(1), lat: +r.lat.toFixed(1), lap: Math.min(LAPS, Math.max(1, r.crossings)), crossings: r.crossings, speed: +r.speed.toFixed(1), hp: r.hp, shield: r.shield, spinT: +r.spinT.toFixed(2), finished: r.finished, rank: r.rank, total: +r.total.toFixed(1), missiles: r.missiles, mines: r.mines, boosting: r.boosting };
          }),
          missileList: G.missiles.map(function (m) { return { s: +m.s.toFixed(1), lat: +m.lat.toFixed(1), target: m.target ? m.target.label : null, life: +m.life.toFixed(2) }; }),
          mineList: G.mines.map(function (m) { return { s: +m.s.toFixed(1), lat: +m.lat.toFixed(1), owner: m.owner.label, arm: +m.arm.toFixed(2), life: +m.life.toFixed(1) }; }),
          rings: G.rings.map(function (r) { return { s: +r.s.toFixed(1), lat: r.lat, cd: +r.cd.toFixed(1) }; }),
          boxes: G.boxes.length, boxesOn: G.boxes.filter(function (b) { return b.cd <= 0; }).length, ramps: G.ramps.length,
          audio: HSAudio.state(), dgsound: (window.DGSound && window.DGSound.getSettings) ? window.DGSound.getSettings() : null,
          stats: { pFire: G.stats.pFire, pMine: G.stats.pMine, aiFire: G.stats.aiFire, aiMine: G.stats.aiMine, pRings: G.stats.pRings, pBoxes: G.stats.pBoxes, pJumps: G.stats.pJumps },
          fps: G.fps || 0
        };
      },
      start: function (trackId, craftId, skipCountdown) {
        if (trackId && CRAFTS && TRACKS.some(function (t) { return t.id === trackId; })) {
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
      menu: showMenu,
      skipCountdown: function () { if (G.status === 'countdown') { G.countT = 0.001; stepLogic(0.01); } },
      setKeys: function (o) { if (o) for (var k in o) if (k in G.keys) G.keys[k] = !!o[k]; },
      fire: function () { return fireMissile(G.player); },
      mine: function () { return dropMine(G.player); },
      simulate: function (sec) {
        var n = Math.max(1, Math.min(20000, Math.round((Number(sec) || 0) * 30)));
        for (var i = 0; i < n; i++) stepLogic(1 / 30);
        computeRanks();
        updateHud();
        G.camSnap = true;
        return G.status;
      },
      snap: function () { G.camSnap = true; },
      giveCoins: function (n) { G.save.coins = Math.max(0, G.save.coins + Math.round(Number(n) || 0)); persist(); if (G.status === 'menu') renderMenu(); return G.save.coins; },
      unlockAll: function () { CRAFT_ORDER.forEach(function (id) { if (G.save.unlocked.indexOf(id) < 0) G.save.unlocked.push(id); }); persist(); if (G.status === 'menu') renderMenu(); return G.save.unlocked.slice(); },
      resetSave: function () { G.save = { coins: 0, unlocked: ['kestrel'], best: {} }; overallBest = 0; persist(); try { Arcade.storage.set(BEST_KEY, 0); } catch (e) {} if (G.status === 'menu') renderMenu(); return true; },
      trackInfo: function () {
        return { id: G.selTrack, L: +G.tr.L.toFixed(1), halfW: G.tr.halfW, minSelf: +G.tr.minSelf.toFixed(1), rings: G.rings.length, boxRows: G.boxes.length / 3, boxes: G.boxes.length, ramps: G.ramps.length, minX: G.tr.minX, maxX: G.tr.maxX, minZ: G.tr.minZ, maxZ: G.tr.maxZ,
          boxPos: G.boxes.map(function (b) { return { s: +b.s.toFixed(1), lat: b.lat }; }),
          rampPos: G.ramps.map(function (r) { return { s: +r.s.toFixed(1), lat: r.lat }; }) };
      },
      info: function () {
        return {
          calls: renderer.info.render.calls, tris: renderer.info.render.triangles,
          cam: camera.position.toArray().map(function (v) { return +v.toFixed(2); }),
          fov: +camera.fov.toFixed(1), aspect: +camera.aspect.toFixed(2),
          canvasW: canvas.width, canvasH: canvas.height, cssW: canvas.clientWidth, cssH: canvas.clientHeight,
          wrapW: wrap.clientWidth, wrapH: wrap.clientHeight,
          lost: renderer.getContext() ? renderer.getContext().isContextLost() : null,
          glRenderer: (function () { try { var gl = renderer.getContext(); var ex = gl.getExtension('WEBGL_debug_renderer_info'); return ex ? gl.getParameter(ex.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); } catch (e) { return 'err'; } })()
        };
      },
      debug: {
        freeze: function (v) { G.frozen = !!v; return G.frozen; },
        giveItem: function () { return giveItem(G.player); },
        hit: function (i, kind) { hitRacer(G.racers[i | 0], G.player, kind || 'missile'); },
        setPlayer: function (o) { if (o && G.player) { if (o.s !== undefined) G.player.s = o.s; if (o.lat !== undefined) G.player.lat = o.lat; if (o.speed !== undefined) G.player.speed = o.speed; if (o.crossings !== undefined) G.player.crossings = o.crossings; if (o.boost !== undefined) G.player.boost = o.boost; if (o.hp !== undefined) G.player.hp = o.hp; if (o.shield !== undefined) G.player.shield = o.shield; if (o.missiles !== undefined) G.player.missiles = o.missiles; if (o.mines !== undefined) G.player.mines = o.mines; if (o.spinT !== undefined) G.player.spinT = o.spinT; } },
        setRacer: function (i, o) { var r = G.racers[i | 0]; if (!r) return; if (o.s !== undefined) r.s = o.s; if (o.lat !== undefined) r.lat = o.lat; if (o.speed !== undefined) r.speed = o.speed; if (o.crossings !== undefined) r.crossings = o.crossings; if (o.hp !== undefined) r.hp = o.hp; if (o.shield !== undefined) r.shield = o.shield; if (o.spinT !== undefined) r.spinT = o.spinT; if (o.missiles !== undefined) r.missiles = o.missiles; if (o.mines !== undefined) r.mines = o.mines; if (o.finished !== undefined) r.finished = o.finished; if (o.boostT !== undefined) r.ai.boostT = o.boostT; r.total = r.crossings * G.tr.L + r.s; },
        clearHazards: function () { for (var i = G.missiles.length - 1; i >= 0; i--) { entRoot.remove(G.missiles[i].mesh); G.missiles.splice(i, 1); } for (var j = G.mines.length - 1; j >= 0; j--) { entRoot.remove(G.mines[j].mesh); G.mines.splice(j, 1); } return true; },
        resetCd: function () { G.player.missileCd = 0; G.player.mineCd = 0; for (var i = 0; i < G.racers.length; i++) { G.racers[i].missileCd = 0; G.racers[i].mineCd = 0; } G.racers.forEach(function (r) { if (!r.isPlayer) { r.ai.actT = 999; r.ai.ammoT = 999; r.ai.boostT = 0; r.ai.boost = false; } }); return true; },
        setRingCd: function (i, cd) { var rg = G.rings[i | 0]; if (rg) { for (var q = 0; q < rg.cds.length; q++) rg.cds[q] = cd; rg.cd = cd; } return true; },
        setBoxCd: function (i, cd) { if (G.boxes[i | 0]) G.boxes[i | 0].cd = cd; return true; },
        forceLap: function (n) { G.player.crossings = n | 0; G.player.total = G.player.crossings * G.tr.L + G.player.s; return true; }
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
