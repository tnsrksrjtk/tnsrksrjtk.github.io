/* 동구 아케이드 — 게임 6: 동구 스피드 (Three.js 입체 자동차 경주) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };
  var THREE = window.THREE;
  var K = window.Kit3D;

  var W = 480, H = 600;
  var BEST_KEY = 'best_racing';
  var ROAD_W = 14;
  var LANES = 4;
  var TAU = Math.PI * 2;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rand(a, b) { return a + Math.random() * (b - a); }

  var THEMES = [
    {
      name: 'day',
      sky: [[0, '#1e6fd0'], [0.42, '#6fbcf5'], [0.75, '#c8e9ff'], [1, '#eaf7ff']],
      fog: 0xbfe2f5, hemi: [0xe8f6ff, 0x3f7a45, 0.75], sunCol: 0xfff6dc, sunInt: 1.05,
      sunPos: [-30, 40, -60], grass: 0x3f9a52, road: 0x5b6070, dash: 0xf2f6ff,
      rail: 0xd8dee8, lamp: 0xb9c4d4, glow: 0x9fd8ff, sunDisc: 0xfff3b0,
      mountain: 0x51739c, neon: false, stars: false
    },
    {
      name: 'sunset',
      sky: [[0, '#2a1a64'], [0.34, '#8a3a7a'], [0.62, '#ff7a4d'], [0.82, '#ffb25a'], [1, '#ffe0a8']],
      fog: 0xffb98a, hemi: [0xffd9b0, 0x4a3a2a, 0.72], sunCol: 0xffc78a, sunInt: 1.0,
      sunPos: [-50, 22, -70], grass: 0x7a6a3c, road: 0x4e4256, dash: 0xffe9c0,
      rail: 0xffd0a0, lamp: 0x9a7a6a, glow: 0xff9a5a, sunDisc: 0xffd06a,
      mountain: 0x6b3f5e, neon: false, stars: false
    },
    {
      name: 'night',
      sky: [[0, '#05061a'], [0.45, '#101a3e'], [0.75, '#26356b'], [1, '#4a3a78']],
      fog: 0x1a2450, hemi: [0x8fa8ff, 0x141a30, 0.6], sunCol: 0x9fc0ff, sunInt: 0.55,
      sunPos: [30, 40, -60], grass: 0x1b2a3a, road: 0x2a2c40, dash: 0xe8f0ff,
      rail: 0x8a94b8, lamp: 0x556080, glow: 0x7df3ff, sunDisc: 0xeaf3ff,
      mountain: 0x1f2a4a, neon: true, stars: true
    }
  ];

  /* ── 2026-12-23: 동구 스피드 전용 Web Audio BGM (외부 오디오 파일 없음 · 직접 합성)
     140 BPM 4마디(C–G–Am–F) 루프 — 킥/스네어/하이햇 + 펑키 신스 베이스 + 밝은 리드 멜로디.
     DGSound 음소거·볼륨 설정을 그대로 따르고, 부스터/고속 주행 시 에너지 레이어(16분 햇·고음 아르페지오·밝아진 필터)가 살아난다. ── */
  var RCBGM = (function () {
    var AC = window.AudioContext || window.webkitAudioContext;
    var BPM = 140, STEP = 60 / BPM / 4, LOOP = 64;
    var ctx = null, bus = null, energyBus = null, leadDelay = null, delayFb = null, delayWet = null;
    var timer = 0, nextTime = 0, stepIdx = 0;
    var unlocked = false, want = false, failed = false;
    var energy = 0, energyTarget = 0;
    var counts = { steps: 0, notes: 0, kicks: 0, snares: 0, hats: 0, bass: 0, leads: 0 };

    /* C–G–Am–F 4마디: 베이스 루트(미디), 펑키 16분 베이스 패턴(-1=쉼), 드럼 패턴, 리드·아르페지오 */
    var BASS_ROOT = [36, 31, 33, 29];
    var BASS_PAT = [0, -1, 12, -1, 0, 7, 0, 12, 0, -1, 12, -1, 7, -1, 10, 12];
    var KICK_PAT = [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0];
    var SNARE_PAT = [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0];
    var LEAD_SEQ = [
      [76, 0, 79, 0, 84, 0, 79, 76, 0, 74, 0, 76, 79, 0, 76, 0],
      [74, 0, 79, 0, 83, 0, 79, 74, 0, 71, 0, 74, 79, 0, 74, 0],
      [72, 0, 76, 0, 81, 0, 76, 72, 0, 71, 0, 72, 76, 0, 72, 0],
      [77, 0, 81, 0, 84, 0, 81, 77, 0, 76, 0, 79, 81, 0, 84, 0]
    ];
    var CHORDS = [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]];
    var ARP_SEQ = [
      [84, 0, 88, 0, 91, 0, 88, 0, 84, 0, 88, 0, 91, 0, 88, 0],
      [83, 0, 86, 0, 91, 0, 86, 0, 83, 0, 86, 0, 91, 0, 86, 0],
      [81, 0, 84, 0, 88, 0, 84, 0, 81, 0, 84, 0, 88, 0, 84, 0],
      [81, 0, 84, 0, 89, 0, 84, 0, 81, 0, 84, 0, 89, 0, 84, 0]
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
    function ensure() {
      if (ctx) {
        if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
        return ctx;
      }
      if (failed || !AC) { failed = true; return null; }
      try {
        ctx = new AC();
        bus = ctx.createGain(); bus.gain.value = 0.0001; bus.connect(ctx.destination);
        energyBus = ctx.createGain(); energyBus.gain.value = 0.0001; energyBus.connect(bus);
        leadDelay = ctx.createDelay(0.8); leadDelay.delayTime.value = STEP * 3;
        delayFb = ctx.createGain(); delayFb.gain.value = 0.25;
        delayWet = ctx.createGain(); delayWet.gain.value = 0.16;
        leadDelay.connect(delayFb); delayFb.connect(leadDelay);
        leadDelay.connect(delayWet); delayWet.connect(bus);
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
        o.frequency.setValueAtTime(155, t);
        o.frequency.exponentialRampToValueAtTime(44, t + 0.12);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.62 * v, t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.19);
        o.connect(g); g.connect(bus);
        o.start(t); o.stop(t + 0.22);
        counts.notes++;
      } catch (e) {}
    }
    function snare(t) {
      counts.snares++;
      noise(bus, t, 0.13, 'bandpass', 1900, 0.9, 0.30);
      tone(bus, t, 'triangle', 220, 150, 0.09, 0.14, 0.004);
    }
    function hat(t, open) {
      counts.hats++;
      noise(bus, t, open ? 0.16 : 0.035, 'highpass', 7200, 0.7, 0.075, 0.002);
    }
    function bass(t, hz, dur) {
      counts.bass++;
      try {
        var o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(hz, t);
        f.type = 'lowpass'; f.Q.value = 5;
        var cut = 420 + energy * 950;
        f.frequency.setValueAtTime(cut * 1.9, t);
        f.frequency.exponentialRampToValueAtTime(Math.max(120, cut * 0.55), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.24, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(f); f.connect(g); g.connect(bus);
        o.start(t); o.stop(t + dur + 0.02);
        var o2 = ctx.createOscillator(), g2 = ctx.createGain();
        o2.type = 'sine'; o2.frequency.setValueAtTime(hz, t);
        g2.gain.setValueAtTime(0.0001, t);
        g2.gain.exponentialRampToValueAtTime(0.16, t + 0.006);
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
        f.type = 'lowpass'; f.frequency.setValueAtTime(2600 + energy * 1500, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.085, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(f); o2.connect(f); f.connect(g);
        g.connect(bus); g.connect(leadDelay);
        o.start(t); o2.start(t); o.stop(t + dur + 0.03); o2.stop(t + dur + 0.03);
        counts.notes += 2;
      } catch (e) {}
    }
    function stab(t, notes) {
      for (var i = 0; i < notes.length; i++) tone(bus, t, 'triangle', midiHz(notes[i]), 0, 0.085, 0.045, 0.006);
    }
    function energyHit(t, hz) { tone(energyBus, t, 'square', hz, 0, 0.06, 0.075, 0.004); }

    function scheduleStep(idx, t) {
      var s = idx % LOOP, bar = Math.floor(s / 16), b = s % 16;
      counts.steps++;
      if (KICK_PAT[b]) kick(t, b === 0 ? 1 : 0.85);
      if (SNARE_PAT[b]) snare(t);
      if (b % 2 === 0) hat(t, false);
      else if (energy > 0.35) noise(energyBus, t, 0.03, 'highpass', 8200, 0.7, 0.075, 0.002);
      if (b === 14 && bar % 2 === 1) hat(t, true);
      if (BASS_PAT[b] >= 0) bass(t, midiHz(BASS_ROOT[bar] + BASS_PAT[b]), b === 0 ? 0.19 : 0.14);
      var ln = LEAD_SEQ[bar][b];
      if (ln) lead(t, midiHz(ln), 0.13);
      if (b === 3 || b === 11) stab(t, CHORDS[bar]);
      var an = ARP_SEQ[bar][b];
      if (an) energyHit(t, midiHz(an));
    }

    function tick() {
      if (!ctx || !bus) return;
      var cfg = readCfg();
      var muted = cfg.mute || cfg.vol <= 0;
      var now = ctx.currentTime;
      try {
        var vf = Math.pow(cfg.vol, 1.5);
        bus.gain.setTargetAtTime(muted ? 0 : vf * 0.52 * (1 + energy * 0.16), now, 0.025);
        energyBus.gain.setTargetAtTime(muted ? 0 : Math.max(0, energy) * 0.85 * vf * 0.7, now, 0.05);
      } catch (e) {}
      var paused = (window.Arcade && Arcade.isPaused && Arcade.isPaused()) || (typeof document !== 'undefined' && document.hidden);
      if (!want || muted || paused) { nextTime = 0; return; }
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
    function destroy() {
      stopTimer();
      want = false; unlocked = false; nextTime = 0;
      energy = 0; energyTarget = 0;
      if (ctx) { try { ctx.close(); } catch (e) {} }
      ctx = null; bus = null; energyBus = null; leadDelay = null; delayFb = null; delayWet = null;
    }
    function state() {
      var cfg = readCfg();
      return {
        unlocked: unlocked, failed: failed, timer: !!timer, want: want, energy: +energy.toFixed(2),
        ctxState: ctx ? ctx.state : 'none', busGain: bus ? +bus.gain.value.toFixed(4) : 0,
        mute: cfg.mute, vol: cfg.vol, steps: counts.steps, notes: counts.notes,
        kicks: counts.kicks, snares: counts.snares, hats: counts.hats, bass: counts.bass, leads: counts.leads, bpm: BPM
      };
    }
    return { unlock: unlockAudio, update: update, destroy: destroy, state: state, context: function () { return ensure(); } };
  })();

  /* ── 2026-12-24: 동구 스피드 부스터 가동 효과음 (점화 팡! + 지속 제트 험)
     · 부스트 진입: 밴드패스 스윕 노이즈 whoosh + 상승 피치 스윕 + 저역 쿵
     · 부스트 지속: 루프 노이즈 + 낮은 제트 톱니 + 터보 휘슬을 감싼 부드러운 험
     · DGSound 음소거·볼륨을 실시간 반영하고, 부스트 종료/일시정지/게임오버/언마운트 시 즉시 페이드아웃·정리
     · 만든 노드는 전부 추적해 onended에서 disconnect → 연속 입력·재진입에도 누수 0 ── */
  var RCBOOST = (function () {
    var MASTER_SCALE = 0.62, MASTER_TC = 0.03;
    var master = null, noiseBuf = null;
    var tracked = [];          /* 활성 사운드 세트 { srcs, nodes, gain, done, finish } */
    var humSet = null;         /* 지속 험 세트 */
    var timer = 0, want = false;
    var lastIgniteAt = -1e9, lastHumStartAt = -1e9;
    var counts = { ignitions: 0, skipped: 0, humStarts: 0, humStops: 0 };
    var failed = false, peakSources = 0;

    function nowMs() {
      return (window.performance && window.performance.now) ? performance.now() : Date.now();
    }
    function isPaused() {
      try {
        if (window.Arcade && Arcade.isPaused && Arcade.isPaused()) return true;
        if (typeof document !== 'undefined' && document.hidden) return true;
      } catch (e) {}
      return false;
    }
    function readCfg() {
      var cfg = { mute: false, vol: 0.7 };
      try {
        if (window.DGSound && window.DGSound.getSettings) {
          var s = window.DGSound.getSettings();
          var v = Number(s.vol);
          if (isFinite(v)) cfg.vol = v;
          cfg.mute = !!(window.DGSound.isMuted ? window.DGSound.isMuted() : s.mute);
        }
      } catch (e) {}
      return cfg;
    }
    function context() {
      if (failed) return null;
      var c = RCBGM.context();
      if (!c) { failed = true; return null; }
      try {
        if (!master) {
          master = c.createGain();
          master.gain.value = 0.0001;
          master.connect(c.destination);
        }
        if (!noiseBuf) {
          var len = Math.max(1, Math.floor(c.sampleRate * 1.2));
          noiseBuf = c.createBuffer(1, len, c.sampleRate);
          var d = noiseBuf.getChannelData(0);
          for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        }
      } catch (e) { failed = true; return null; }
      return c;
    }
    function liveCounts() {
      var src = 0, nodes = 0;
      for (var i = 0; i < tracked.length; i++) {
        src += tracked[i].srcs.length;
        nodes += tracked[i].srcs.length + tracked[i].nodes.length;
      }
      return { src: src, nodes: nodes };
    }
    function makeSet(nodes, srcs) {
      var set = { srcs: srcs, nodes: nodes, done: false, gain: null };
      var remaining = srcs.length;
      function finish() {
        if (set.done) return;
        set.done = true;
        for (var i = 0; i < nodes.length; i++) { try { nodes[i].disconnect(); } catch (e) {} }
        for (var s = 0; s < srcs.length; s++) { try { srcs[s].disconnect(); } catch (e) {} }
        var k = tracked.indexOf(set);
        if (k >= 0) tracked.splice(k, 1);
        if (humSet === set) humSet = null;
      }
      set.finish = finish;
      function oneEnded() {
        remaining--;
        if (remaining <= 0) finish();
      }
      for (var j = 0; j < srcs.length; j++) {
        (function (src) { try { src.onended = oneEnded; } catch (e) {} })(srcs[j]);
      }
      tracked.push(set);
      var lc = liveCounts();
      if (lc.src > peakSources) peakSources = lc.src;
      return set;
    }
    function startTimer() { if (!timer) timer = setInterval(tick, 32); }
    function stopTimer() { if (timer) { clearInterval(timer); timer = 0; } }
    function applyMaster(cfg, c, silent) {
      if (!master || !c) return;
      try {
        var vf = Math.pow(isFinite(cfg.vol) ? cfg.vol : 0.7, 1.5);
        master.gain.setTargetAtTime((silent || cfg.mute || cfg.vol <= 0) ? 0 : vf * MASTER_SCALE, c.currentTime, MASTER_TC);
      } catch (e) {}
    }

    /* 점화 팡! — whoosh + 라이징 피치 스윕 + 저역 쿵 */
    function ignite() {
      var t = nowMs();
      if (t - lastIgniteAt < 340) { counts.skipped++; return false; }
      var c = context();
      if (!c) return false;
      var cfg = readCfg();
      if (cfg.mute || cfg.vol <= 0 || isPaused()) { counts.skipped++; return false; }
      lastIgniteAt = t;
      counts.ignitions++;
      applyMaster(cfg, c);
      var now = c.currentTime;
      try {
        /* 밴드패스 whoosh — 420→2800 Hz로 솟구쳤다가 1500 Hz로 가라앉는다 */
        var nSrc = c.createBufferSource(); nSrc.buffer = noiseBuf;
        var bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.15;
        bp.frequency.setValueAtTime(420, now);
        bp.frequency.exponentialRampToValueAtTime(2800, now + 0.24);
        bp.frequency.exponentialRampToValueAtTime(1500, now + 0.42);
        var ng = c.createGain();
        ng.gain.setValueAtTime(0.0001, now);
        ng.gain.exponentialRampToValueAtTime(0.34, now + 0.025);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);
        nSrc.connect(bp); bp.connect(ng); ng.connect(master);
        nSrc.start(now, Math.random() * 0.4, 0.46);

        /* 라이징 피치 스윕 — 150→560 Hz 톱니 + 열리는 로우패스 */
        var o = c.createOscillator(); o.type = 'sawtooth';
        o.frequency.setValueAtTime(150, now);
        o.frequency.exponentialRampToValueAtTime(560, now + 0.22);
        var lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 2.5;
        lp.frequency.setValueAtTime(900, now);
        lp.frequency.exponentialRampToValueAtTime(2400, now + 0.22);
        var og = c.createGain();
        og.gain.setValueAtTime(0.0001, now);
        og.gain.exponentialRampToValueAtTime(0.105, now + 0.02);
        og.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
        o.connect(lp); lp.connect(og); og.connect(master);
        o.start(now); o.stop(now + 0.32);

        /* 저역 쿵 — 점화 배기 펄스 */
        var k = c.createOscillator(); k.type = 'sine';
        k.frequency.setValueAtTime(125, now);
        k.frequency.exponentialRampToValueAtTime(44, now + 0.17);
        var kg = c.createGain();
        kg.gain.setValueAtTime(0.0001, now);
        kg.gain.exponentialRampToValueAtTime(0.28, now + 0.008);
        kg.gain.exponentialRampToValueAtTime(0.0001, now + 0.21);
        k.connect(kg); kg.connect(master);
        k.start(now); k.stop(now + 0.23);

        makeSet([bp, ng, lp, og, kg], [nSrc, o, k]);
      } catch (e) {}
      startHum();
      startTimer();
      return true;
    }

    /* 지속 제트/터보 험 — 루프 노이즈 + 배기 톱니 + 터보 휘슬 (9 Hz 플러터) */
    function startHum() {
      var c = context();
      if (!c || !master || humSet) return;
      var cfg = readCfg();
      var t = nowMs();
      if (cfg.mute || cfg.vol <= 0 || isPaused()) return;
      if (t - lastHumStartAt < 40) return;
      lastHumStartAt = t;
      var now = c.currentTime;
      try {
        var hg = c.createGain();
        hg.gain.setValueAtTime(0.0001, now);
        hg.gain.exponentialRampToValueAtTime(0.24, now + 0.09);
        var flut = c.createGain(); flut.gain.value = 0.85;   /* LFO로 0.70~1.00 사이를 오간다 */
        var lfo = c.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 9;
        var lfoDepth = c.createGain(); lfoDepth.gain.value = 0.15;
        lfo.connect(lfoDepth); lfoDepth.connect(flut.gain);
        hg.connect(flut); flut.connect(master);

        /* 제트 노이즈 (루프) */
        var n = c.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
        var nf = c.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 620; nf.Q.value = 0.6;
        var ng = c.createGain(); ng.gain.value = 0.5;
        n.connect(nf); nf.connect(ng); ng.connect(hg);

        /* 낮은 제트 배기 톱니 */
        var lo = c.createOscillator(); lo.type = 'sawtooth'; lo.frequency.value = 54;
        var lof = c.createBiquadFilter(); lof.type = 'lowpass'; lof.frequency.value = 320; lof.Q.value = 1.2;
        var log = c.createGain(); log.gain.value = 0.46;
        lo.connect(lof); lof.connect(log); log.connect(hg);

        /* 중역 터보 톱니 (살짝 디튠) */
        var mid = c.createOscillator(); mid.type = 'sawtooth'; mid.frequency.value = 108; mid.detune.value = 7;
        var mf = c.createBiquadFilter(); mf.type = 'bandpass'; mf.frequency.value = 430; mf.Q.value = 1.6;
        var mg = c.createGain(); mg.gain.value = 0.18;
        mid.connect(mf); mf.connect(mg); mg.connect(hg);

        /* 터보 휘슬 */
        var hi = c.createOscillator(); hi.type = 'sine';
        hi.frequency.setValueAtTime(560, now);
        hi.frequency.exponentialRampToValueAtTime(720, now + 0.35);
        var hg2 = c.createGain(); hg2.gain.value = 0.045;
        hi.connect(hg2); hg2.connect(hg);

        n.start(now); lo.start(now); mid.start(now); hi.start(now); lfo.start(now);
        humSet = makeSet([hg, flut, lfoDepth, nf, ng, lof, log, mf, mg, hg2], [n, lo, mid, hi, lfo]);
        humSet.gain = hg;
        counts.humStarts++;
      } catch (e) {}
    }

    function stopHum() {
      if (!humSet) return;
      var set = humSet; humSet = null;
      counts.humStops++;
      var now = 0;
      try { var c = RCBGM.context(); now = c ? c.currentTime : 0; } catch (e) {}
      if (set.gain) {
        try {
          set.gain.gain.cancelScheduledValues(now);
          set.gain.gain.setTargetAtTime(0.0001, now, 0.035);
        } catch (e) {}
      }
      try { for (var i = 0; i < set.srcs.length; i++) set.srcs[i].stop(now + 0.16); } catch (e) {}
    }

    /* 짧은 점화 잔향까지 빠르게 거둔다 (게임오버) */
    function silence() {
      want = false;
      stopHum();
      var c = null; try { c = RCBGM.context(); } catch (e) {}
      var now = c ? c.currentTime : 0;
      for (var i = tracked.length - 1; i >= 0; i--) {
        var set = tracked[i];
        try { for (var s = 0; s < set.srcs.length; s++) set.srcs[s].stop(now + 0.05); } catch (e) {}
      }
    }

    function setActive(on) {
      want = !!on;
      if (want) {
        var c = context();
        if (c) startTimer();
      }
    }

    function tick() {
      var cfg = readCfg();
      var c = RCBGM.context();
      var paused = isPaused();
      var muted = cfg.mute || cfg.vol <= 0;
      var active = want && !paused && !muted;
      if (!want && !humSet && tracked.length === 0) {
        if (master && c) {
          try { master.gain.cancelScheduledValues(0); master.gain.value = 0; } catch (e) {}
        }
        stopTimer();
        return;
      }
      if (c && master) applyMaster(cfg, c, paused);
      if (active) {
        if (!humSet) startHum();
      } else if (humSet) {
        stopHum();
      }
    }

    function destroy() {
      stopTimer();
      want = false;
      for (var i = tracked.length - 1; i >= 0; i--) {
        var set = tracked[i];
        try { for (var s = 0; s < set.srcs.length; s++) set.srcs[s].stop(0); } catch (e) {}
        set.finish();
      }
      tracked.length = 0;
      humSet = null;
      if (master) { try { master.disconnect(); } catch (e) {} }
      master = null; noiseBuf = null; failed = false;
      lastIgniteAt = -1e9; lastHumStartAt = -1e9;
      counts.ignitions = 0; counts.skipped = 0; counts.humStarts = 0; counts.humStops = 0;
      peakSources = 0;
    }

    function state() {
      var cfg = readCfg();
      var lc = liveCounts();
      return {
        ignitions: counts.ignitions, skipped: counts.skipped, humStarts: counts.humStarts, humStops: counts.humStops,
        humming: !!humSet, want: want, paused: isPaused(), timer: !!timer,
        masterGain: master ? +master.gain.value.toFixed(4) : 0,
        liveSources: lc.src, liveNodes: lc.nodes, peakSources: peakSources,
        mute: cfg.mute, vol: cfg.vol, failed: failed
      };
    }

    return {
      ignite: ignite, setActive: setActive, silence: silence,
      stop: function () { want = false; if (humSet) stopHum(); },
      destroy: destroy, state: state
    };
  })();

  Arcade.register({
    id: 'racing',
    title: '동구 스피드',
    emoji: '🏎️',
    theme: 'racing',
    tags: ['레이싱', '스테이지'],
    desc: '입체 도로를 질주하는 레이싱! 좌우 조향과 부스트로 트래픽을 뚫고 체크포인트를 통과하세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    controls: '←→ 조향 · ↑/Space 부스트 · ↓ 브레이크 (모바일: 버튼 또는 드래그)',
    mount: function (root) {
      if (!THREE || !K) {
        root.innerHTML = '<div class="doc"><h1>그래픽을 불러오지 못했어요</h1><p>페이지를 새로고침해 주세요.</p></div>';
        return null;
      }

      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🏎️ 동구 스피드</h1>' +
              '<p class="sub">입체 도로를 질주! 트래픽을 뚫고 체크포인트를 통과하라</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">점수</span><span class="val" id="rc-score">0</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="rc-best">0</span></div>' +
              '<div class="pill"><span class="lbl">스테이지</span><span class="val" id="rc-stage">1</span></div>' +
              '<div class="pill"><span class="lbl">거리</span><span class="val" id="rc-dist">0/900m</span></div>' +
              '<div class="pill"><span class="lbl">하트</span><span class="val rc-hearts" id="rc-hearts">♥♥♥</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="rc-root">' +
            '<div class="rc-stage-wrap">' +
              '<canvas class="rc-canvas" id="rc-canvas" role="img" aria-label="동구 스피드 게임 화면"></canvas>' +
              '<div class="rc-banner" id="rc-banner" aria-live="polite"></div>' +
              '<div class="rc-hudmini" id="rc-hudmini">' +
                '<span class="rc-mini" id="rc-speedmini">0 km/h</span>' +
                '<span class="rc-mini time" id="rc-timemini">0:30</span>' +
              '</div>' +
              '<div class="result-overlay" id="rc-overlay" role="dialog" aria-label="게임 결과">' +
                '<h3 id="rc-ovtitle">GAME OVER</h3>' +
                '<p id="rc-ovsub"></p>' +
                '<div class="new-record" id="rc-newrec" hidden>🏆 새 기록!</div>' +
                '<div class="big" id="rc-ovscore">0</div>' +
                '<div class="ov-actions"><button class="btn primary" type="button" id="rc-retry">다시 도전</button></div>' +
              '</div>' +
            '</div>' +
            '<div class="rc-meter-row">' +
              '<div class="rc-meter"><span class="rc-mlbl">⛽ 연료</span><div class="rc-gauge"><div class="rc-gauge-fill" id="rc-fuel" style="width:100%"></div></div></div>' +
              '<div class="rc-meter"><span class="rc-mlbl">⚡ 부스트</span><div class="rc-gauge"><div class="rc-gauge-fill" id="rc-boost" style="width:40%"></div></div></div>' +
              '<div class="rc-meter"><span class="rc-mlbl">⏱ 시간</span><div class="rc-gauge"><div class="rc-gauge-fill" id="rc-time" style="width:100%"></div></div></div>' +
            '</div>' +
            '<div class="rc-controls">' +
              '<button class="btn rc-steer" type="button" data-k="left" aria-label="왼쪽">◀</button>' +
              '<button class="btn rc-brake" type="button" data-k="brake">⏬ 브레이크</button>' +
              '<button class="btn primary rc-boostbtn" type="button" data-k="boost">⚡ 부스트</button>' +
              '<button class="btn rc-steer" type="button" data-k="right" aria-label="오른쪽">▶</button>' +
            '</div>' +
            '<p class="rc-hint">PC: <span class="kbd">←</span><span class="kbd">→</span> 조향 · <span class="kbd">↑</span>/<span class="kbd">Space</span> 부스트 · <span class="kbd">↓</span> 브레이크 · 모바일: 버튼 또는 화면 드래그</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var canvas = $('rc-canvas');
      var wrap = canvas.parentNode;
      var overlay = $('rc-overlay');
      var ovTitle = $('rc-ovtitle');
      var ovSub = $('rc-ovsub');
      var ovScore = $('rc-ovscore');
      var ovNewRec = $('rc-newrec');
      var retryBtn = $('rc-retry');
      var scoreEl = $('rc-score');
      var bestEl = $('rc-best');
      var stageEl = $('rc-stage');
      var distEl = $('rc-dist');
      var heartsEl = $('rc-hearts');
      var fuelEl = $('rc-fuel');
      var boostEl = $('rc-boost');
      var timeEl = $('rc-time');
      var speedMini = $('rc-speedmini');
      var timeMini = $('rc-timemini');
      var bannerEl = $('rc-banner');

      /* ── 씬 ───────────────────────────────────── */
      var renderer = K.makeRenderer(canvas, { maxDpr: 1.6 });
      renderer.setSize(W, H, false);
      var scene = new THREE.Scene();
      scene.background = new THREE.Color(0x6fbcf5);
      scene.fog = new THREE.Fog(0xbfe2f5, 60, 210);

      var camera = new THREE.PerspectiveCamera(62, W / H, 0.3, 520);
      camera.position.set(0, 3.7, 8.6);
      camera.lookAt(0, 1.1, -16);

      var hemi = new THREE.HemisphereLight(0xe8f6ff, 0x3f7a45, 0.75);
      scene.add(hemi);
      var sun = new THREE.DirectionalLight(0xfff6dc, 1.05);
      sun.position.set(-30, 40, -60);
      scene.add(sun);

      /* 하늘 */
      var skyMat = new THREE.MeshBasicMaterial({ map: K.skyTexture(THEMES[0].sky), fog: false, depthWrite: false });
      var skyPlane = new THREE.Mesh(new THREE.PlaneGeometry(600, 300), skyMat);
      skyPlane.position.set(0, 60, -330);
      scene.add(skyPlane);

      var sunDisc = new THREE.Mesh(K.sphereGeo(14, 16), K.mat(0xfff3b0, { basic: true }));
      sunDisc.position.set(-70, 95, -320);
      scene.add(sunDisc);

      var stars = new THREE.Group();
      var starGeo = K.boxGeo(0.5, 0.5, 0.5);
      for (var si = 0; si < 120; si++) {
        var st = new THREE.Mesh(starGeo, K.mat(0xf0f6ff, { basic: true }));
        st.position.set(rand(-300, 300), rand(40, 190), rand(-330, -200));
        st.scale.setScalar(rand(0.4, 1.2));
        stars.add(st);
      }
      stars.visible = false;
      scene.add(stars);

      /* 지면 */
      var ground = new THREE.Mesh(new THREE.PlaneGeometry(700, 900), K.mat(0x3f9a52, { rough: 1 }));
      ground.rotation.x = -Math.PI / 2;
      ground.position.set(0, -0.06, -250);
      scene.add(ground);

      /* 도로 */
      var road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W, 900), K.mat(0x5b6070, { rough: 0.95 }));
      road.rotation.x = -Math.PI / 2;
      road.position.set(0, 0, -250);
      scene.add(road);
      var shoulderL = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 900), K.mat(0xf2f6ff, { rough: 0.9 }));
      shoulderL.rotation.x = -Math.PI / 2; shoulderL.position.set(-ROAD_W / 2 + 0.3, 0.01, -250);
      scene.add(shoulderL);
      var shoulderR = shoulderL.clone(); shoulderR.position.x = ROAD_W / 2 - 0.3; scene.add(shoulderR);

      var dashes = [];
      var dashGeo = K.boxGeo(0.22, 0.02, 3.0);
      var dashMats = [];
      for (var d = 0; d < 3; d++) {
        dashMats.push(K.mat(0xf2f6ff, { basic: true }));
        for (var n = 0; n < 34; n++) {
          var dm = new THREE.Mesh(dashGeo, dashMats[d]);
          var lx = -ROAD_W / 2 + ROAD_W * (d + 1) / LANES;
          dm.position.set(lx, 0.03, -n * 10);
          scene.add(dm);
          dashes.push(dm);
        }
      }

      /* 가드레일 · 가로등 · 야자수 */
      var rails = [];
      var railGeo = K.boxGeo(0.18, 0.5, 8.4);
      for (var r = 0; r < 2; r++) {
        for (var rn = 0; rn < 26; rn++) {
          var rm = new THREE.Mesh(railGeo, K.mat(0xd8dee8, { metal: 0.5, rough: 0.4 }));
          rm.position.set((r ? 1 : -1) * (ROAD_W / 2 + 1.2), 0.65, -rn * 8.6);
          scene.add(rm);
          rails.push(rm);
          var post = new THREE.Mesh(K.boxGeo(0.16, 1.2, 0.16), K.mat(0x9aa4b4, { metal: 0.4, rough: 0.5 }));
          post.position.set(rm.position.x, 0.55, -rn * 8.6 - 4);
          scene.add(post);
          rails.push(post);
        }
      }

      var lamps = [];
      for (var li = 0; li < 12; li++) {
        var lg = new THREE.Group();
        var pole = new THREE.Mesh(K.cylGeo(0.12, 0.16, 6.5, 6), K.mat(0xb9c4d4, { metal: 0.5, rough: 0.4 }));
        pole.position.y = 3.25; lg.add(pole);
        var arm = new THREE.Mesh(K.boxGeo(1.8, 0.14, 0.14), K.mat(0xb9c4d4, { metal: 0.5, rough: 0.4 }));
        arm.position.set(-0.9, 6.4, 0); lg.add(arm);
        var head = new THREE.Mesh(K.boxGeo(0.7, 0.16, 0.34), K.mat(0xfff0b0, { basic: true }));
        head.position.set(-1.7, 6.3, 0); lg.add(head);
        lg.position.set(ROAD_W / 2 + 2.6, 0, -li * 34);
        scene.add(lg);
        lamps.push(lg);
        var lg2 = lg.clone();
        lg2.position.x = -(ROAD_W / 2 + 2.6);
        lg2.scale.x = -1;
        scene.add(lg2);
        lg.userData.pair = lg2;
        lamps.push(lg2);
      }

      var palms = [];
      function makePalm() {
        var g = new THREE.Group();
        var trunk = new THREE.Mesh(K.cylGeo(0.14, 0.26, 4.4, 6), K.mat(0x8a6a42, { rough: 0.95 }));
        trunk.position.y = 2.2; g.add(trunk);
        for (var i = 0; i < 6; i++) {
          var leaf = new THREE.Mesh(K.boxGeo(2.6, 0.1, 0.7), K.mat(i % 2 ? 0x2f9a52 : 0x248043, { rough: 0.9, flat: true }));
          leaf.position.set(Math.cos(i / 6 * TAU) * 1.1, 4.5, Math.sin(i / 6 * TAU) * 1.1);
          leaf.rotation.y = -i / 6 * TAU;
          leaf.rotation.z = -0.28;
          g.add(leaf);
        }
        return g;
      }
      for (var pi = 0; pi < 16; pi++) {
        var pl = makePalm();
        pl.position.set((pi % 2 ? 1 : -1) * rand(ROAD_W / 2 + 4, ROAD_W / 2 + 16), 0, -pi * 24 - rand(0, 12));
        pl.scale.setScalar(rand(0.85, 1.3));
        scene.add(pl);
        palms.push(pl);
      }

      /* 네온 사이드 (밤) */
      var neonGroup = new THREE.Group();
      for (var ni = -14; ni <= 14; ni += 2) {
        var stripL = new THREE.Mesh(K.boxGeo(0.28, 0.28, 10), K.mat(ni % 4 === 0 ? 0xff3fd8 : 0x22e3ff, { basic: true }));
        stripL.position.set(-ROAD_W / 2 - 2.2, 0.3, ni * 8);
        neonGroup.add(stripL);
        var stripR = stripL.clone();
        stripR.position.x = ROAD_W / 2 + 2.2;
        neonGroup.add(stripR);
      }
      neonGroup.visible = false;
      scene.add(neonGroup);

      /* 원경 산 */
      var hills = new THREE.Group();
      for (var hi = 0; hi < 16; hi++) {
        var hh = rand(20, 48), hr = rand(22, 46);
        var hill = new THREE.Mesh(K.coneGeo(1, 1, 4), K.mat(0x51739c, { flat: true, rough: 1 }));
        hill.scale.set(hr, hh, hr * 0.8);
        hill.position.set(rand(-220, 220), hh / 2 - 4, rand(-300, -180));
        hill.rotation.y = rand(0, TAU);
        hills.add(hill);
      }
      scene.add(hills);

      /* ── 차량 ─────────────────────────────────── */
      function makeWheel(r, w) {
        var tire = new THREE.Mesh(K.cylGeo(r, r, w, 18), K.mat(0x14151c, { rough: 0.85 }));
        tire.rotation.z = Math.PI / 2;
        var rim = new THREE.Mesh(K.cylGeo(r * 0.62, r * 0.62, w + 0.03, 12), K.mat(0xd7dee9, { metal: 0.85, rough: 0.2 }));
        rim.rotation.z = Math.PI / 2;
        var hub = new THREE.Mesh(K.cylGeo(r * 0.24, r * 0.24, w + 0.08, 8), K.mat(0x2a3242, { metal: 0.6, rough: 0.3 }));
        hub.rotation.z = Math.PI / 2;
        var g = new THREE.Group(); g.add(tire); g.add(rim); g.add(hub);
        for (var i = 0; i < 5; i++) {
          var sp = new THREE.Mesh(K.boxGeo(w + 0.05, r * 0.13, r * 1.15), K.mat(0xeef3fb, { metal: 0.8, rough: 0.25 }));
          sp.rotation.x = i / 5 * Math.PI;
          g.add(sp);
        }
        return g;
      }

      function makePlayerCar() {
        var g = new THREE.Group();
        var bodyM = K.mat(0xe8365d, { metal: 0.78, rough: 0.16 });
        var bodyDark = K.mat(0x9c1636, { metal: 0.6, rough: 0.28 });
        var carbonM = K.mat(0x161b2a, { metal: 0.5, rough: 0.32 });
        var glassM = K.mat(0x123a5a, { metal: 0.55, rough: 0.06, emissive: 0x2aa8d8, emi: 0.4 });
        var chromeM = K.mat(0xdde6f2, { metal: 0.9, rough: 0.12 });
        var whiteM = K.mat(0xfff3c4, { metal: 0.2, rough: 0.2, emissive: 0x8a6a10, emi: 0.75 });
        var tailM = new THREE.MeshBasicMaterial({ color: 0xff2f52 });

        // 낮고 넓은 로우 바디 + 카본 사이드 스커트
        var chassis = new THREE.Mesh(K.boxGeo(2.05, 0.34, 4.05), bodyM);
        chassis.position.y = 0.48; g.add(chassis);
        var skirtL = new THREE.Mesh(K.boxGeo(0.14, 0.2, 2.9), carbonM);
        skirtL.position.set(-1.03, 0.28, 0.05); g.add(skirtL);
        var skirtR = skirtL.clone(); skirtR.position.x = 1.03; g.add(skirtR);

        // 경사진 보닛 (앞쪽으로 살짝 내려가는 쐐기형) + 프론트 스플리터
        var hood = new THREE.Mesh(K.boxGeo(1.86, 0.22, 1.5), bodyM);
        hood.position.set(0, 0.66, -1.25); hood.rotation.x = 0.12; g.add(hood);
        var nose = new THREE.Mesh(K.boxGeo(1.7, 0.16, 0.6), bodyDark);
        nose.position.set(0, 0.5, -2.15); nose.rotation.x = 0.2; g.add(nose);
        var splitter = new THREE.Mesh(K.boxGeo(2.0, 0.07, 0.42), carbonM);
        splitter.position.set(0, 0.22, -2.26); g.add(splitter);

        // 유선형 캐노피 (반구형 유리) + 루프 + 리어 데크 + 리어 펜더
        var canopy = new THREE.Mesh(K.sphereGeo(0.78, 16), glassM);
        canopy.scale.set(1.12, 0.72, 1.55); canopy.position.set(0, 0.72, 0.05); g.add(canopy);
        var roof = new THREE.Mesh(K.boxGeo(1.1, 0.09, 1.0), bodyM);
        roof.position.set(0, 1.22, 0.15); g.add(roof);
        var deck = new THREE.Mesh(K.boxGeo(1.8, 0.2, 1.0), bodyM);
        deck.position.set(0, 0.72, 1.45); g.add(deck);
        var haunchL = new THREE.Mesh(K.sphereGeo(0.42, 12), bodyM);
        haunchL.scale.set(0.85, 0.6, 1.9); haunchL.position.set(-0.82, 0.62, 1.25); g.add(haunchL);
        var haunchR = haunchL.clone(); haunchR.position.x = 0.82; g.add(haunchR);

        // 리어 윙 스포일러 (블레이드 + 엔드플레이트 + 스트럿)
        var wing = new THREE.Mesh(K.boxGeo(1.95, 0.07, 0.42), carbonM);
        wing.position.set(0, 1.12, 2.05); wing.rotation.x = -0.12; g.add(wing);
        var wingEdge = new THREE.Mesh(K.boxGeo(1.95, 0.05, 0.12), bodyM);
        wingEdge.position.set(0, 1.18, 1.88); g.add(wingEdge);
        var endL = new THREE.Mesh(K.boxGeo(0.07, 0.26, 0.46), carbonM);
        endL.position.set(-0.98, 1.1, 2.05); g.add(endL);
        var endR = endL.clone(); endR.position.x = 0.98; g.add(endR);
        var strutL = new THREE.Mesh(K.boxGeo(0.08, 0.42, 0.14), carbonM);
        strutL.position.set(-0.62, 0.92, 1.95); g.add(strutL);
        var strutR = strutL.clone(); strutR.position.x = 0.62; g.add(strutR);

        // 센터 레이싱 스트라이프 (보닛 · 루프 · 데크)
        var stripeCol = K.mat(0xffe27a, { basic: true });
        var stripe = new THREE.Mesh(K.boxGeo(0.34, 0.03, 1.45), stripeCol);
        stripe.position.set(0, 0.78, -1.22); stripe.rotation.x = 0.12; g.add(stripe);
        var stripe2 = new THREE.Mesh(K.boxGeo(0.34, 0.03, 1.25), stripeCol);
        stripe2.position.set(0, 1.27, 0.12); g.add(stripe2);
        var stripe3 = new THREE.Mesh(K.boxGeo(0.34, 0.03, 0.7), stripeCol);
        stripe3.position.set(0, 0.83, 1.6); g.add(stripe3);

        // 가늘고 날카로운 헤드라이트 + 앞 범퍼 LED 바
        var headL = new THREE.Mesh(K.boxGeo(0.52, 0.1, 0.16), whiteM);
        headL.position.set(-0.62, 0.58, -2.02); headL.rotation.z = 0.1; g.add(headL);
        var headR = headL.clone(); headR.position.x = 0.62; headR.rotation.z = -0.1; g.add(headR);
        var halo = new THREE.Mesh(K.boxGeo(1.5, 0.04, 0.05), new THREE.MeshBasicMaterial({ color: 0xbfefff }));
        halo.position.set(0, 0.45, -2.3); g.add(halo);

        // 발광 테일램프 바 + 리어 디퓨저 + 배기구
        var tailBar = new THREE.Mesh(K.boxGeo(1.66, 0.11, 0.08), tailM);
        tailBar.position.set(0, 0.66, 2.03); g.add(tailBar);
        var tailGlow = new THREE.Mesh(K.boxGeo(1.86, 0.2, 0.04), new THREE.MeshBasicMaterial({ color: 0xff4d6d, transparent: true, opacity: 0.35, depthWrite: false }));
        tailGlow.position.set(0, 0.66, 2.06); g.add(tailGlow);
        var diffuser = new THREE.Mesh(K.boxGeo(1.8, 0.2, 0.32), carbonM);
        diffuser.position.set(0, 0.3, 1.98); g.add(diffuser);
        [-0.5, 0.5].forEach(function (ex) {
          var pipe = new THREE.Mesh(K.cylGeo(0.11, 0.13, 0.34, 10), chromeM);
          pipe.rotation.x = Math.PI / 2; pipe.position.set(ex, 0.32, 2.18); g.add(pipe);
        });

        // 휠 (앞은 살짝 작게, 뒤는 굵은 리어 타이어)
        var wheels = [];
        [[-0.98, -1.35, 0.4, 0.3], [0.98, -1.35, 0.4, 0.3], [-0.98, 1.4, 0.43, 0.36], [0.98, 1.4, 0.43, 0.36]].forEach(function (p) {
          var wh = makeWheel(p[2], p[3]);
          wh.position.set(p[0], p[2], p[1]);
          g.add(wh);
          wheels.push(wh);
        });

        // 배기 불꽃 (부스트)
        var flames = [];
        [-0.5, 0.5].forEach(function (fx) {
          var fl = new THREE.Mesh(K.coneGeo(0.2, 1.2, 8), K.mat(0x7df3ff, { basic: true, opacity: 0.9 }));
          fl.rotation.x = Math.PI / 2;
          fl.position.set(fx, 0.32, 2.7);
          fl.visible = false;
          g.add(fl);
          flames.push(fl);
        });
        g.userData = { wheels: wheels, flames: flames, body: chassis };
        return g;
      }

      function makeTrafficCar(color) {
        var g = new THREE.Group();
        var bodyM = K.mat(color, { metal: 0.65, rough: 0.26 });
        var darkM = K.mat(0x1a2030, { metal: 0.4, rough: 0.4 });
        var glassM = K.mat(0x17324d, { metal: 0.45, rough: 0.1, emissive: 0x1e5a80, emi: 0.3 });
        var chassis = new THREE.Mesh(K.boxGeo(1.9, 0.42, 3.7), bodyM);
        chassis.position.y = 0.55; g.add(chassis);
        var hood = new THREE.Mesh(K.boxGeo(1.74, 0.2, 1.15), bodyM);
        hood.position.set(0, 0.78, -1.15); hood.rotation.x = 0.13; g.add(hood);
        var canopy = new THREE.Mesh(K.sphereGeo(0.7, 14), glassM);
        canopy.scale.set(1.05, 0.7, 1.45); canopy.position.set(0, 0.86, 0.1); g.add(canopy);
        var roof = new THREE.Mesh(K.boxGeo(1.1, 0.08, 0.9), bodyM);
        roof.position.set(0, 1.32, 0.15); g.add(roof);
        var trunk = new THREE.Mesh(K.boxGeo(1.76, 0.18, 0.7), bodyM);
        trunk.position.set(0, 0.82, 1.4); g.add(trunk);
        var skirtL = new THREE.Mesh(K.boxGeo(0.1, 0.16, 2.4), darkM);
        skirtL.position.set(-0.96, 0.36, 0); g.add(skirtL);
        var skirtR = skirtL.clone(); skirtR.position.x = 0.96; g.add(skirtR);
        var wing = new THREE.Mesh(K.boxGeo(1.5, 0.06, 0.3), darkM);
        wing.position.set(0, 1.05, 1.85); g.add(wing);
        var strutL = new THREE.Mesh(K.boxGeo(0.07, 0.24, 0.1), darkM); strutL.position.set(-0.5, 0.94, 1.8); g.add(strutL);
        var strutR = strutL.clone(); strutR.position.x = 0.5; g.add(strutR);
        var wheelG = makeWheel(0.38, 0.3);
        [[-0.92, -1.18], [0.92, -1.18], [-0.92, 1.22], [0.92, 1.22]].forEach(function (p) {
          var wh = wheelG.clone();
          wh.position.set(p[0], 0.38, p[1]);
          g.add(wh);
        });
        var lampL = new THREE.Mesh(K.boxGeo(0.44, 0.12, 0.1), K.mat(0xff3b5c, { basic: true }));
        lampL.position.set(-0.58, 0.68, 1.86); g.add(lampL);
        var lampR = lampL.clone(); lampR.position.x = 0.58; g.add(lampR);
        var headL = new THREE.Mesh(K.boxGeo(0.4, 0.09, 0.1), K.mat(0xfff8d8, { basic: true }));
        headL.position.set(-0.58, 0.62, -1.86); g.add(headL);
        var headR = headL.clone(); headR.position.x = 0.58; g.add(headR);
        return g;
      }

      function makeTruck(color) {
        var g = new THREE.Group();
        var cab = new THREE.Mesh(K.boxGeo(2.1, 1.5, 2.0), K.mat(color, { metal: 0.4, rough: 0.45 }));
        cab.position.set(0, 1.15, -2.1); g.add(cab);
        var glass = new THREE.Mesh(K.boxGeo(1.8, 0.6, 0.12), K.mat(0x2a3a56, { metal: 0.3, rough: 0.2 }));
        glass.position.set(0, 1.45, -3.12); g.add(glass);
        var box = new THREE.Mesh(K.boxGeo(2.3, 2.2, 5.0), K.mat(0xe6e9f2, { rough: 0.75 }));
        box.position.set(0, 1.6, 1.2); g.add(box);
        var stripe = new THREE.Mesh(K.boxGeo(2.34, 0.4, 4.4), K.mat(0xf07a3d, { rough: 0.7 }));
        stripe.position.set(0, 1.3, 1.2); g.add(stripe);
        var wheelG = makeWheel(0.5, 0.34);
        [[-1.05, -2.2], [1.05, -2.2], [-1.05, 1.4], [1.05, 1.4], [-1.05, 2.6], [1.05, 2.6]].forEach(function (p) {
          var wh = wheelG.clone();
          wh.position.set(p[0], 0.5, p[1]);
          g.add(wh);
        });
        return g;
      }

      /* ── 아이템: 입체 모양 + 항상 보이는 라벨 스프라이트 ── */
      var pickupLabelCache = {};
      function rrPath(g, x, y, w, h, r) {
        g.beginPath();
        g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
        g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
      }
      function pickupLabelTexture(kind) {
        if (pickupLabelCache[kind]) return pickupLabelCache[kind];
        var cv = document.createElement('canvas'); cv.width = 360; cv.height = 104;
        var g = cv.getContext('2d');
        rrPath(g, 4, 10, 352, 84, 42);
        if (kind === 'fuel') { g.fillStyle = 'rgba(126,16,30,.95)'; g.strokeStyle = '#ff9aa4'; }
        else if (kind === 'boost') { g.fillStyle = 'rgba(10,64,128,.95)'; g.strokeStyle = '#7df3ff'; }
        else { g.fillStyle = 'rgba(124,18,70,.95)'; g.strokeStyle = '#ff9ec0'; }
        g.lineWidth = 6; g.fill(); g.stroke();
        if (kind === 'fuel') {
          g.fillStyle = '#ff3b4e'; rrPath(g, 32, 26, 46, 52, 9); g.fill();
          g.fillStyle = '#ffd0d5'; g.fillRect(44, 18, 18, 10);
          g.fillStyle = '#ffffff'; g.font = '900 34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText('F', 55, 53);
        } else if (kind === 'boost') {
          g.fillStyle = '#ffe14a';
          g.beginPath();
          g.moveTo(64, 14); g.lineTo(32, 58); g.lineTo(53, 58); g.lineTo(40, 92); g.lineTo(78, 46); g.lineTo(56, 46); g.closePath(); g.fill();
        } else {
          g.fillStyle = '#ff5c8a';
          g.beginPath();
          g.moveTo(56, 88);
          g.bezierCurveTo(14, 58, 26, 24, 56, 46);
          g.bezierCurveTo(86, 24, 98, 58, 56, 88);
          g.closePath(); g.fill();
        }
        g.fillStyle = '#ffffff'; g.font = '900 46px "Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif';
        g.textAlign = 'left'; g.textBaseline = 'middle';
        g.fillText(kind === 'fuel' ? '연료' : kind === 'boost' ? '부스트' : '회복', 108, 54);
        var tex = new THREE.CanvasTexture(cv);
        tex.encoding = THREE.sRGBEncoding;
        tex.minFilter = THREE.LinearFilter;
        tex.needsUpdate = true;
        pickupLabelCache[kind] = tex;
        return tex;
      }
      function makeLabelSprite(kind) {
        var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: pickupLabelTexture(kind), transparent: true, depthWrite: false }));
        sp.scale.set(3.2, 0.92, 1);
        sp.position.set(0, 3.15, 0);
        return sp;
      }

      function makePickup(kind) {
        var g = new THREE.Group();
        var glowCol = kind === 'fuel' ? 0xff3b4e : kind === 'boost' ? 0x22e3ff : 0xff5c8a;
        if (kind === 'fuel') {
          // 빨간 주유통(제리캔): 사각 몸통 + 손잡이 아치 + 주입구 + 흰 띠 + 노란 불꽃 마크
          var canM = K.mat(0xe8365d, { metal: 0.55, rough: 0.25, emissive: 0x5a0a18, emi: 0.65 });
          var darkM = K.mat(0x1c2236, { metal: 0.4, rough: 0.4 });
          var body = new THREE.Mesh(K.boxGeo(0.82, 1.02, 0.5), canM);
          body.position.y = 0.85; g.add(body);
          var cap = new THREE.Mesh(K.cylGeo(0.16, 0.18, 0.22, 10), K.mat(0xffd54a, { metal: 0.6, rough: 0.25 }));
          cap.position.set(-0.24, 1.46, 0); g.add(cap);
          var spout = new THREE.Mesh(K.cylGeo(0.1, 0.13, 0.42, 8), K.mat(0x2b3142, { metal: 0.6, rough: 0.3 }));
          spout.position.set(0.26, 1.48, 0); spout.rotation.z = -0.55; g.add(spout);
          var hTop = new THREE.Mesh(K.boxGeo(0.5, 0.1, 0.14), darkM); hTop.position.set(0.02, 1.36, 0); g.add(hTop);
          var hL = new THREE.Mesh(K.boxGeo(0.1, 0.24, 0.14), darkM); hL.position.set(-0.2, 1.26, 0); g.add(hL);
          var hR = hL.clone(); hR.position.x = 0.24; g.add(hR);
          var band = new THREE.Mesh(K.boxGeo(0.86, 0.18, 0.54), K.mat(0xffffff, { basic: true }));
          band.position.set(0, 0.8, 0); g.add(band);
          var flame = new THREE.Mesh(K.coneGeo(0.14, 0.26, 8), K.mat(0xffc83d, { basic: true }));
          flame.position.set(0, 0.78, 0.3); flame.rotation.x = Math.PI / 2; g.add(flame);
        } else if (kind === 'boost') {
          // 파란 부스트 실린더 + 노란 링 + 번개 볼트
          var tankM = K.mat(0x1d9bff, { metal: 0.6, rough: 0.2, emissive: 0x0a3a7a, emi: 0.75 });
          var tank = new THREE.Mesh(K.cylGeo(0.36, 0.36, 1.05, 14), tankM);
          tank.position.y = 0.92; g.add(tank);
          var capTop = new THREE.Mesh(K.sphereGeo(0.36, 12), K.mat(0x7df3ff, { metal: 0.4, rough: 0.15, emissive: 0x156a8a, emi: 0.65 }));
          capTop.scale.set(1, 0.55, 1); capTop.position.y = 1.45; g.add(capTop);
          var ringA = new THREE.Mesh(K.geo('rcBoostRing', function () { return new THREE.TorusGeometry(0.37, 0.05, 6, 16); }), K.mat(0xffe27a, { basic: true }));
          ringA.rotation.x = Math.PI / 2; ringA.position.y = 0.95; g.add(ringA);
          var ringB = ringA.clone(); ringB.position.y = 0.62; g.add(ringB);
          var boltM = K.mat(0xffe14a, { basic: true });
          var b1 = new THREE.Mesh(K.boxGeo(0.16, 0.62, 0.12), boltM); b1.position.set(0.05, 1.06, 0.4); b1.rotation.z = 0.42; g.add(b1);
          var b2 = new THREE.Mesh(K.boxGeo(0.16, 0.62, 0.12), boltM); b2.position.set(-0.05, 0.78, 0.4); b2.rotation.z = 0.42; g.add(b2);
        } else {
          // 회복: 반짝이는 하트
          var heartM = K.mat(0xff4d6d, { metal: 0.35, rough: 0.2, emissive: 0x8a1030, emi: 0.85 });
          var hl = new THREE.Mesh(K.sphereGeo(0.3, 12), heartM); hl.position.set(-0.2, 1.08, 0); g.add(hl);
          var hr = new THREE.Mesh(K.sphereGeo(0.3, 12), heartM); hr.position.set(0.2, 1.08, 0); g.add(hr);
          var tip = new THREE.Mesh(K.coneGeo(0.46, 0.72, 12), heartM); tip.rotation.x = Math.PI; tip.position.set(0, 0.76, 0); g.add(tip);
          var shine = new THREE.Mesh(K.sphereGeo(0.1, 8), K.mat(0xffffff, { basic: true })); shine.position.set(-0.22, 1.2, 0.26); g.add(shine);
        }
        var ring = new THREE.Mesh(K.geo('rcPickRing', function () { return new THREE.TorusGeometry(0.95, 0.075, 6, 20); }), K.mat(glowCol, { basic: true }));
        ring.rotation.x = Math.PI / 2; ring.position.y = 0.12; g.add(ring);
        var label = makeLabelSprite(kind);
        g.add(label);
        g.userData.ring = ring;
        g.userData.label = label;
        return g;
      }

      function makeGate() {
        var g = new THREE.Group();
        var matG = K.mat(0x22e3ff, { basic: true });
        var arc = new THREE.Mesh(K.geo('gateArc', function () { return new THREE.TorusGeometry(6.4, 0.22, 6, 24, Math.PI); }), matG);
        arc.rotation.z = 0; arc.rotation.x = 0;
        arc.position.y = 0.2;
        g.add(arc);
        var postL = new THREE.Mesh(K.cylGeo(0.24, 0.24, 3.2, 8), K.mat(0x8af0ff, { basic: true }));
        postL.position.set(-6.4, 1.6, 0); g.add(postL);
        var postR = postL.clone(); postR.position.x = 6.4; g.add(postR);
        var glow = new THREE.Mesh(K.geo('gateGlow', function () { return new THREE.PlaneGeometry(12.4, 5.6); }),
          new THREE.MeshBasicMaterial({ color: 0x22e3ff, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false }));
        glow.position.set(0, 2.8, 0);
        g.add(glow);
        g.userData.glow = glow;
        return g;
      }

      /* ── 상태 ─────────────────────────────────── */
      var storedBest = Number(Arcade.storage.get(BEST_KEY, 0)) || 0;
      var state = null;
      var keys = {};
      var ac = new AbortController();
      var destroyed = false;
      var rafId = 0;
      var lastTs = 0;
      var dragging = false, dragX = 0;

      var car = makePlayerCar();
      scene.add(car);

      var traffic = [];
      var pickups = [];
      var gates = [];
      var fx = K.makeParticles(scene, { max: 220 });
      var themeIdx = 0;
      var sfxBoostOn = false;

      function newState() {
        return {
          status: 'playing', time: 0,
          score: 0, best: storedBest,
          stage: 1, dist: 0, goal: 900,
          speed: 42, targetSpeed: 42, steer: 0, carX: 0,
          hearts: 3, fuel: 100, boost: 45, boosting: false, braking: false,
          timeLeft: 30, crashCd: 0, banner: null, bannerT: 0, clearT: 0,
          gate: null
        };
      }

      function banner(text, kind, dur) {
        state.banner = { text: text, kind: kind || '', dur: dur || 1.8 };
        state.bannerT = 0;
        bannerEl.textContent = text;
        bannerEl.className = 'rc-banner show ' + (kind || '');
      }
      function hideBanner() { bannerEl.className = 'rc-banner'; }

      function applyTheme(idx) {
        var th = THEMES[idx % THEMES.length];
        themeIdx = idx % THEMES.length;
        skyMat.map = K.skyTexture(th.sky);
        skyMat.map.needsUpdate = true;
        scene.fog.color.setHex(th.fog);
        ground.material = K.mat(th.grass, { rough: 1 });
        road.material = K.mat(th.road, { rough: 0.95 });
        shoulderL.material = K.mat(th.dash, { rough: 0.9 });
        shoulderR.material = K.mat(th.dash, { rough: 0.9 });
        for (var i = 0; i < dashMats.length; i++) dashMats[i].color.setHex(th.dash);
        for (var r = 0; r < rails.length; r++) rails[r].material = K.mat(th.rail, { metal: 0.5, rough: 0.4 });
        hemi.color.setHex(th.hemi[0]);
        hemi.groundColor.setHex(th.hemi[1]);
        hemi.intensity = th.hemi[2];
        sun.color.setHex(th.sunCol);
        sun.intensity = th.sunInt;
        sun.position.set(th.sunPos[0], th.sunPos[1], th.sunPos[2]);
        sunDisc.material = K.mat(th.sunDisc, { basic: true });
        for (var h = 0; h < hills.children.length; h++) hills.children[h].material = K.mat(th.mountain, { flat: true, rough: 1 });
        neonGroup.visible = !!th.neon;
        stars.visible = !!th.stars;
        sunDisc.visible = !th.stars;
        scene.background.setHex(th.fog);
      }

      function laneX(lane) {
        return -ROAD_W / 2 + ROAD_W * (lane + 0.5) / LANES;
      }

      function spawnTrafficAt(z) {
        var lane = Math.floor(rand(0, LANES));
        var isTruck = Math.random() < 0.28;
        var colors = [0x3f8cff, 0xffb020, 0x34d399, 0xa78bfa, 0xff6a3d, 0xe6e9f2];
        var m = isTruck ? makeTruck(colors[Math.floor(rand(0, colors.length))]) : makeTrafficCar(colors[Math.floor(rand(0, colors.length))]);
        m.position.set(laneX(lane), 0, z);
        scene.add(m);
        traffic.push({ mesh: m, lane: lane, x: laneX(lane), z: z, speed: rand(16, 26), truck: isTruck, w: isTruck ? 1.2 : 0.95 });
      }

      function spawnPickupAt(z) {
        var roll = Math.random();
        var kind = roll < 0.45 ? 'fuel' : roll < 0.8 ? 'boost' : 'repair';
        var m = makePickup(kind);
        var lane = Math.floor(rand(0, LANES));
        m.position.set(laneX(lane), 0, z);
        scene.add(m);
        pickups.push({ mesh: m, kind: kind, x: laneX(lane), z: z, t: 0 });
      }

      function spawnGate(distLeft) {
        var m = makeGate();
        m.position.set(0, 0, -220);
        scene.add(m);
        gates.push({ mesh: m, z: -220 });
      }

      function resetStage(n) {
        state.stage = n;
        state.goal = 700 + (n - 1) * 320;
        state.dist = 0;
        state.timeLeft = 30 + Math.min(12, n * 1.5);
        state.fuel = 100;
        state.boost = 45;
        state.hearts = 3;
        state.carX = 0;
        state.speed = state.targetSpeed = 40 + n * 3;
        state.status = 'playing';
        state.clearT = 0;
        state.crashCd = 0;
        sfxBoostOn = false;
        RCBOOST.stop();
        applyTheme(n - 1);
        // 트래픽 초기화
        for (var i = 0; i < traffic.length; i++) scene.remove(traffic[i].mesh);
        traffic.length = 0;
        var count = 5 + n * 2;
        for (var t = 0; t < count; t++) spawnTrafficAt(-40 - t * rand(22, 40));
        for (var j = 0; j < pickups.length; j++) scene.remove(pickups[j].mesh);
        pickups.length = 0;
        for (var p = 0; p < 3; p++) spawnPickupAt(-60 - p * 60);
        for (var g = 0; g < gates.length; g++) scene.remove(gates[g].mesh);
        gates.length = 0;
        banner('STAGE ' + n + ' · ' + (THEMES[(n - 1) % 3].name === 'day' ? '낮' : THEMES[(n - 1) % 3].name === 'sunset' ? '석양' : '밤 네온'), 'stage', 2.0);
      }

      function gameOver(reason) {
        RCBOOST.silence(); sfxBoostOn = false;
        SND.play('gameover');
        state.status = 'over';
        var isNew = state.score > state.best;
        if (isNew) { state.best = state.score; storedBest = state.score; Arcade.storage.set(BEST_KEY, state.score); }
        ovTitle.textContent = 'GAME OVER';
        ovSub.textContent = reason || ('스테이지 ' + state.stage + '에서 멈췄습니다');
        ovScore.textContent = Arcade.fmtNumber(state.score) + '점';
        ovNewRec.hidden = !isNew;
        overlay.classList.add('show');
      }

      function stageClear() {
        RCBOOST.stop(); sfxBoostOn = false;
        SND.play('clear');
        state.status = 'clear';
        state.clearT = 0;
        var bonus = 800 * state.stage;
        state.score += bonus;
        banner('STAGE ' + state.stage + ' CLEAR!', 'clear', 2.6);
        for (var i = 0; i < 6; i++) fx.burst(rand(-4, 4), rand(1, 3), rand(-10, -2), i % 2 ? 0xffe27a : 0x7df3ff, 10, 8, { gravity: 3 });
      }

      function crash() {
        if (state.crashCd > 0) return;
        SND.play('crash');
        state.crashCd = 1.0;
        state.hearts--;
        state.timeLeft = Math.max(0.2, state.timeLeft - 2);
        state.speed = Math.max(18, state.speed * 0.55);
        for (var i = 0; i < 3; i++) fx.burst(state.carX, 1.2, -2, i ? 0xff8a4d : 0xffe27a, 8, 7, { gravity: 6 });
        banner('충돌! −2초', 'warn', 0.9);
        if (state.hearts <= 0) gameOver('충돌이 너무 많았습니다');
      }

      /* ── 입력 ─────────────────────────────────── */
      var keyMap = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'boost', KeyW: 'boost', Space: 'boost', ArrowDown: 'brake', KeyS: 'brake' };
      function onKeyDown(e) {
        var k = keyMap[e.code];
        if (!k) return;
        e.preventDefault();
        keys[k] = true;
      }
      function onKeyUp(e) {
        var k = keyMap[e.code];
        if (k) keys[k] = false;
      }
      window.addEventListener('keydown', onKeyDown, { signal: ac.signal });
      window.addEventListener('keyup', onKeyUp, { signal: ac.signal });
      window.addEventListener('blur', function () { keys.left = keys.right = keys.boost = keys.brake = false; }, { signal: ac.signal });

      /* BGM: 첫 사용자 조작(키·포인터·터치)에 AudioContext를 열고 연주를 시작한다 */
      var onFirstGesture = function () { RCBGM.unlock(); };
      window.addEventListener('pointerdown', onFirstGesture, { signal: ac.signal });
      window.addEventListener('keydown', onFirstGesture, { signal: ac.signal });
      window.addEventListener('touchstart', onFirstGesture, { signal: ac.signal, passive: true });

      root.querySelectorAll('[data-k]').forEach(function (btn) {
        var k = btn.getAttribute('data-k');
        btn.addEventListener('pointerdown', function (e) { e.preventDefault(); keys[k] = true; }, { signal: ac.signal });
        var off = function () { keys[k] = false; };
        btn.addEventListener('pointerup', off, { signal: ac.signal });
        btn.addEventListener('pointerleave', off, { signal: ac.signal });
        btn.addEventListener('pointercancel', off, { signal: ac.signal });
        btn.addEventListener('contextmenu', function (e) { e.preventDefault(); }, { signal: ac.signal });
      });

      canvas.addEventListener('pointerdown', function (e) {
        dragging = true; dragX = e.clientX;
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      }, { signal: ac.signal });
      canvas.addEventListener('pointermove', function (e) {
        if (!dragging || state.status !== 'playing') return;
        e.preventDefault();
        var rect = canvas.getBoundingClientRect();
        var dx = (e.clientX - dragX) * (ROAD_W / rect.width) * 1.4;
        dragX = e.clientX;
        state.carX = clamp(state.carX + dx, -ROAD_W / 2 + 1.3, ROAD_W / 2 - 1.3);
      }, { signal: ac.signal });
      var endDrag = function () { dragging = false; };
      canvas.addEventListener('pointerup', endDrag, { signal: ac.signal });
      canvas.addEventListener('pointercancel', endDrag, { signal: ac.signal });
      retryBtn.addEventListener('click', function () { restart(); retryBtn.blur(); }, { signal: ac.signal });

      /* ── 업데이트 ─────────────────────────────── */
      function update(dt) {
        var st = state;
        // 조향
        var steerIn = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        st.steer = K.lerp(st.steer, steerIn, 1 - Math.pow(0.0005, dt));
        var lateral = 9.5 * (st.speed / 42);
        st.carX = clamp(st.carX + st.steer * lateral * dt, -ROAD_W / 2 + 1.3, ROAD_W / 2 - 1.3);

        // 속도
        st.boosting = !!keys.boost && st.boost > 1 && !keys.brake;
        // 부스터 효과음: 가동 시작에 점화 팡!, 유지 중 제트 험 (연료가 바닥나 1 근처에서 깜빡일 때는 울리지 않게 5 이상일 때만)
        var boostSfx = st.boosting && st.boost > 5;
        if (boostSfx && !sfxBoostOn) RCBOOST.ignite();
        sfxBoostOn = boostSfx;
        st.braking = !!keys.brake;
        var base = 40 + st.stage * 3.2;
        if (st.braking) st.targetSpeed = base * 0.6;
        else if (st.boosting) st.targetSpeed = base * 1.55;
        else st.targetSpeed = base;
        st.speed = K.lerp(st.speed, st.targetSpeed, 1 - Math.pow(0.08, dt));

        if (st.boosting) {
          st.boost = Math.max(0, st.boost - 26 * dt);
          if (st.boost <= 0) st.boosting = false;
        } else {
          st.boost = Math.min(100, st.boost + 8 * dt);
        }

        // 거리 · 점수
        st.dist += st.speed * dt * 0.6;
        st.score = Math.floor(st.dist) * 10 + Math.floor(st.boost) + st.hearts * 50 + (st.stage - 1) * 500;

        // 연료 · 시간
        st.fuel = Math.max(0, st.fuel - (st.boosting ? 7.5 : 5.2) * dt);
        st.timeLeft -= dt;
        if (st.fuel <= 0) {
          st.speed = K.lerp(st.speed, 12, 1 - Math.pow(0.2, dt));
          if (!st.fuelWarned) { st.fuelWarned = true; banner('연료 없음!', 'warn', 1.2); }
        } else if (st.fuel > 5) st.fuelWarned = false;
        if (st.timeLeft <= 0) { gameOver('제한 시간 초과'); return; }

        if (st.crashCd > 0) st.crashCd -= dt;

        // 트래픽 이동 (플레이어가 앞으로 가므로 상대 속도만큼 다가온다)
        for (var i = 0; i < traffic.length; i++) {
          var tr = traffic[i];
          tr.z += (st.speed - tr.speed) * dt;
          if (tr.z > 14) {
            // 뒤로 사라지면 앞쪽에 다시 배치
            tr.lane = Math.floor(rand(0, LANES));
            tr.x = laneX(tr.lane);
            tr.z = -rand(180, 260);
            tr.speed = rand(16, 28);
            tr.mesh.position.set(tr.x, 0, tr.z);
            continue;
          }
          tr.mesh.position.set(tr.x, 0, tr.z);
          // 충돌
          if (Math.abs(tr.x - st.carX) < (tr.w + 0.95) && Math.abs(tr.z + (tr.truck ? 0.6 : 0)) < (tr.truck ? 4.4 : 2.6)) {
            crash();
          }
        }

        // 아이템
        for (var p = pickups.length - 1; p >= 0; p--) {
          var pu = pickups[p];
          pu.t += dt;
          pu.z += st.speed * dt;
          pu.mesh.position.set(pu.x, Math.sin(pu.t * 3) * 0.2, pu.z);
          pu.mesh.rotation.y += dt * 2;
          pu.mesh.userData.ring.rotation.z += dt * 3;
          if (pu.mesh.userData.label) pu.mesh.userData.label.position.y = 3.15 + Math.sin(pu.t * 4) * 0.09;
          if (Math.abs(pu.x - st.carX) < 1.8 && Math.abs(pu.z) < 2.6) {
            SND.play('pickup');
            if (pu.kind === 'fuel') {
              st.fuel = Math.min(100, st.fuel + 45);
              st.timeLeft += 4;
              st.score += 200;
              banner('⛽ 연료 +45 · 시간 +4초', 'pick', 0.9);
            } else if (pu.kind === 'boost') {
              st.boost = Math.min(100, st.boost + 40);
              st.score += 150;
              banner('⚡ 부스트 충전!', 'pick', 0.9);
            } else {
              if (st.hearts < 3) { st.hearts = Math.min(3, st.hearts + 1); banner('❤️ 회복! 하트 +1', 'pick', 0.9); }
              else { st.score += 200; banner('❤️ 회복 아이템! 보너스 +200', 'pick', 0.9); }
              st.score += 100;
            }
            fx.burst(pu.x, 1.2, pu.z, pu.kind === 'fuel' ? 0xff6b7d : pu.kind === 'boost' ? 0x7df3ff : 0xff8fb3, 10, 6);
            scene.remove(pu.mesh);
            pickups.splice(p, 1);
            spawnPickupAt(-rand(140, 260));
            continue;
          }
          if (pu.z > 14) { scene.remove(pu.mesh); pickups.splice(p, 1); spawnPickupAt(-rand(120, 220)); }
        }

        // 게이트 (목표 근처)
        var left = st.goal - st.dist;
        if (!st.gate && left < 210) {
          spawnGate(left);
          st.gate = true;
          banner('체크포인트!', 'gate', 1.2);
        }
        for (var g = gates.length - 1; g >= 0; g--) {
          var gt = gates[g];
          gt.z += st.speed * dt;
          gt.mesh.position.z = gt.z;
          gt.mesh.userData.glow.material.opacity = 0.1 + 0.06 * Math.sin(st.time * 4);
          if (Math.abs(gt.z) < 3) {
            st.timeLeft += 6;
            st.score += 300;
            banner('체크포인트 통과! 시간 +6초', 'pick', 1.2);
            scene.remove(gt.mesh);
            gates.splice(g, 1);
          } else if (gt.z > 18) {
            scene.remove(gt.mesh);
            gates.splice(g, 1);
          }
        }

        // 목표 도달
        if (st.dist >= st.goal) { stageClear(); return; }

        // 배경 스크롤
        var scroll = st.speed * dt;
        for (var d = 0; d < dashes.length; d++) {
          var dm = dashes[d];
          dm.position.z += scroll;
          if (dm.position.z > 12) dm.position.z -= 340;
        }
        for (var r = 0; r < rails.length; r++) {
          var rm = rails[r];
          rm.position.z += scroll;
          if (rm.position.z > 12) rm.position.z -= 224;
        }
        for (var l = 0; l < lamps.length; l++) {
          var lm = lamps[l];
          lm.position.z += scroll;
          if (lm.position.z > 20) lm.position.z -= 408;
        }
        for (var pl = 0; pl < palms.length; pl++) {
          var pm = palms[pl];
          pm.position.z += scroll;
          if (pm.position.z > 16) {
            pm.position.z -= 392;
            pm.position.x = (Math.random() > 0.5 ? 1 : -1) * rand(ROAD_W / 2 + 4, ROAD_W / 2 + 16);
            pm.scale.setScalar(rand(0.85, 1.3));
          }
        }
        neonGroup.children.forEach(function (nc) {
          nc.position.z += scroll;
          if (nc.position.z > 20) nc.position.z -= 232;
        });
        hills.children.forEach(function (hl) {
          hl.position.z += scroll * 0.15;
          if (hl.position.z > -150) hl.position.z = -320;
        });

        fx.update(dt);
      }

      function poseCar(dt) {
        var st = state;
        car.position.set(st.carX, 0, 0);
        var roll = -st.steer * 0.16;
        car.rotation.z = K.lerp(car.rotation.z, roll, 0.2);
        car.rotation.y = K.lerp(car.rotation.y, -st.steer * 0.07, 0.2);
        car.position.y = Math.sin(st.time * 18) * 0.012 * (st.speed / 40);
        for (var i = 0; i < car.userData.wheels.length; i++) {
          car.userData.wheels[i].rotation.x += st.speed * dt * 1.3;
        }
        var showFlame = st.boosting;
        for (var f = 0; f < car.userData.flames.length; f++) {
          var fl = car.userData.flames[f];
          fl.visible = showFlame;
          if (showFlame) {
            fl.scale.set(1, 1 + Math.random() * 0.6, 1);
            fl.material = K.mat(Math.random() > 0.4 ? 0x7df3ff : 0xffe27a, { basic: true, opacity: 0.9 });
          }
        }
        // 카메라
        var camTargetX = st.carX * 0.34;
        camera.position.x = K.lerp(camera.position.x, camTargetX, 0.12);
        camera.position.y = K.lerp(camera.position.y, 3.6 + st.speed * 0.008, 0.08);
        camera.lookAt(st.carX * 0.22, 1.05, -16);
        skyPlane.position.x = camera.position.x * 0.9;
        sunDisc.position.x = -70 + camera.position.x * 0.9;
        stars.position.x = camera.position.x * 0.9;
        hills.position.x = camera.position.x * 0.6;
        ground.position.x = camera.position.x * 0.15;
        road.position.x = camera.position.x * 0.1;
      }

      function updateHud() {
        var st = state;
        scoreEl.textContent = Arcade.fmtNumber(st.score);
        bestEl.textContent = Arcade.fmtNumber(Math.max(storedBest, st.score));
        stageEl.textContent = String(st.stage);
        distEl.textContent = Math.floor(st.dist) + '/' + st.goal + 'm';
        heartsEl.textContent = K.heartStr(Math.max(0, st.hearts));
        fuelEl.style.width = Math.max(0, st.fuel) + '%';
        boostEl.style.width = Math.max(0, st.boost) + '%';
        var tmax = 30 + Math.min(12, st.stage * 1.5) + 10;
        timeEl.style.width = clamp((st.timeLeft / tmax) * 100, 0, 100) + '%';
        timeEl.style.background = st.timeLeft < 6 ? 'linear-gradient(90deg,#ff4d6d,#ff3fd8)' : st.timeLeft < 12 ? 'linear-gradient(90deg,#ffc83d,#ff7a3d)' : 'linear-gradient(90deg,#22c55e,#ffc83d 60%,#ff7a1c)';
        speedMini.textContent = Math.round(st.speed * 3.4) + ' km/h';
        timeMini.textContent = '0:' + (st.timeLeft < 10 ? '0' : '') + Math.max(0, Math.floor(st.timeLeft));
      }

      function frame(ts) {
        if (destroyed) return;
        var dt = Math.min(0.05, (ts - lastTs) / 1000 || 0);
        lastTs = ts;
        state.time += dt;
        if (state.status === 'playing') update(dt);
        else if (state.status === 'clear') {
          state.clearT += dt;
          if (state.clearT > 2.7) resetStage(state.stage + 1);
        }
        if (state.banner) {
          state.bannerT += dt;
          if (state.bannerT > state.banner.dur) { state.banner = null; hideBanner(); }
        }
        fx.update(dt);
        poseCar(dt);
        renderer.render(scene, camera);
        updateHud();
        /* BGM: 게임오버가 아니면 연주 유지 · 부스터/고속 주행 시 에너지 상승 */
        var baseSpd = 40 + state.stage * 3.2;
        RCBGM.update(state.status !== 'over', state.boosting ? 1 : clamp((state.speed - baseSpd) / 30, 0, 0.7));
        RCBOOST.setActive(state.status === 'playing' && state.boosting && state.boost > 5);
        rafId = window.requestAnimationFrame(frame);
      }

      function restart() {
        overlay.classList.remove('show');
        hideBanner();
        var keepBest = state.best;
        state = newState();
        state.best = keepBest;
        fx.clear();
        for (var i = 0; i < gates.length; i++) scene.remove(gates[i].mesh);
        gates.length = 0;
        resetStage(1);
        camSetup = true;
      }
      var camSetup = true;

      function resize() {
        var w = wrap.clientWidth || 480;
        var h = Math.round(w * H / W);
        renderer.setSize(w, h, false);
        canvas.style.width = '100%';
        canvas.style.height = '100%';
      }
      var ro = new ResizeObserver(resize);
      ro.observe(wrap);
      resize();

      state = newState();
      resetStage(1);
      rafId = window.requestAnimationFrame(function (ts) { lastTs = ts; frame(ts); });

      window.__RC__ = {
        state: function () {
          return {
            status: state.status, stage: state.stage, speed: +state.speed.toFixed(1), boosting: !!state.boosting,
            boost: +state.boost.toFixed(1),
            hearts: state.hearts, fuel: +state.fuel.toFixed(1),
            dist: Math.floor(state.dist), goal: state.goal,
            score: state.score, timeLeft: +state.timeLeft.toFixed(1), overlayShown: overlay.classList.contains('show'),
            bgm: RCBGM.state(),
            boostSfx: RCBOOST.state(),
            dgsound: (window.DGSound && window.DGSound.getSettings) ? window.DGSound.getSettings() : null
          };
        }
      };

      return {
        destroy: function () {
          destroyed = true;
          if (rafId) window.cancelAnimationFrame(rafId);
          try { ro.disconnect(); } catch (e) {}
          try { ac.abort(); } catch (e) {}
          RCBOOST.destroy();
          RCBGM.destroy();
          if (window.__RC__) { try { delete window.__RC__; } catch (e2) { window.__RC__ = undefined; } }
          renderer.dispose();
        }
      };
    }
  });
})();
