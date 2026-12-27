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
  /* 2026-12-27 rc5: 차선 4 → 5 (차선 폭 3.5m 유지, 도로 14 → 17.5m) */
  var ROAD_W = 17.5;
  var LANES = 5;
  var TAU = Math.PI * 2;
  var CENT_BASE = 0.0315;   // rc4 0.052, 속도 1.15배(제곱 1.32배) 보상 → rc4 대비 약 22% 완화한 기본 원심력 계수 (난이도 centMul 곱)
  var RC_SPD = 1.15;        // 2026-12-27 rc5: 최고 속도 15% 상향 ("스피드도 올리자고") · 넓은 5차선·완만한 코너에 맞춤
  var DIFF_KEY = 'racing_diff';
  /* ── 2026-12-27 rc5: 난이도 프리셋 (기본 = 초급) ──
     centMul: 원심력 배율 · spdMul: 기본 속도 배율 · timeAdd: 시작 시간 보너스(초) · fuelMul: 연료 소모 배율
     trafficMul: 트래픽 수 배율 · trafficSpd: 트래픽 속도 배율
     grazeV: 이보다 약하게 벽을 스치면 하트를 잃지 않는 '스침'(m/s) · wallPad: 스테이지당 하트 없이 버텨 주는 가드레일 충돌 횟수
     grace: 충돌 직후 추가 벽 피해를 막아주는 보호 시간(초) · crashMul: 충돌 시간 감점 배율 */
  var RC_DIFFS = {
    easy:   { key: 'easy',   name: '초급', icon: '🌱', desc: '아주 쉬움 · 벽 보호 2회', centMul: 0.60, spdMul: 0.95, timeAdd: 9, trafficMul: 0.68, trafficSpd: 0.86, fuelMul: 0.80, grazeV: 7.5, wallPad: 2, grace: 1.8, crashMul: 0.70 },
    normal: { key: 'normal', name: '중급', icon: '⚔️', desc: '보통 · 벽 보호 1회',    centMul: 0.82, spdMul: 1.00, timeAdd: 5, trafficMul: 0.88, trafficSpd: 0.94, fuelMul: 0.93, grazeV: 5.5, wallPad: 1, grace: 1.5, crashMul: 0.85 },
    hard:   { key: 'hard',   name: '고급', icon: '🔥', desc: '빠름 · 벽 보호 없음',   centMul: 0.95, spdMul: 1.05, timeAdd: 2, trafficMul: 1.00, trafficSpd: 1.00, fuelMul: 1.00, grazeV: 4.5, wallPad: 0, grace: 1.4, crashMul: 0.90 }
  };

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

  /* ── 2026-12-27: 동구 스피드 곡선·U턴 서킷 대개편 ────────────────────────────
     트랙 텍스처(도로·연석·셰브런·체커·코너 표지판)와 재질 캐시.
     마운트할 때마다 다시 만들지 않고 재사용한다(캔버스 합성 · 외부 이미지 없음). ── */
  function rcHexCss(n) { return '#' + ('000000' + (n >>> 0).toString(16)).slice(-6); }
  function rcRoundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function rcMakeTex(cv, wrapS, wrapT) {
    var tex = new THREE.CanvasTexture(cv);
    tex.encoding = THREE.sRGBEncoding;
    if (wrapS) tex.wrapS = wrapS;
    if (wrapT) tex.wrapT = wrapT;
    return tex;
  }

  var RC_ROAD_TEX = {}, RC_CURB_TEX = null, RC_CHEV_TEX = null, RC_CHECKER_TEX = null, RC_SIGN_TEX = {};
  function rcRoadTexture(th) {
    if (RC_ROAD_TEX[th.name]) return RC_ROAD_TEX[th.name];
    var cv = document.createElement('canvas'); cv.width = 256; cv.height = 256;
    var g = cv.getContext('2d');
    var i;
    g.fillStyle = rcHexCss(th.road); g.fillRect(0, 0, 256, 256);
    // 아스팔트 미세 질감
    for (i = 0; i < 950; i++) {
      g.fillStyle = (Math.random() > 0.5 ? 'rgba(255,255,255,' : 'rgba(0,0,0,') + (0.025 + Math.random() * 0.05).toFixed(3) + ')';
      g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2.5, 1 + Math.random() * 8);
    }
    // 차로 중앙 타이어 흔적(살짝 어둡게) — 차선 수(LANES)에 맞춰 그린다
    for (i = 0; i < LANES; i++) {
      var lx = 256 * (i + 0.5) / LANES;
      var gr = g.createLinearGradient(lx - 24, 0, lx + 24, 0);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.15)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(lx - 24, 0, 48, 256);
    }
    // 가장자리 흰 숄더 라인
    g.fillStyle = rcHexCss(th.dash);
    g.fillRect(0, 0, 9, 256); g.fillRect(247, 0, 9, 256);
    // 차선 점선 (LANES-1개: 5차선이면 4개 · 점선 3m · 8m 주기: 텍스처 256px = 8m)
    for (i = 1; i < LANES; i++) {
      var dx = Math.round(256 * i / LANES);
      g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(dx - 4, 0, 8, 100);
      g.fillStyle = rcHexCss(th.dash); g.fillRect(dx - 3.5, 0, 7, 96);
    }
    RC_ROAD_TEX[th.name] = rcMakeTex(cv, THREE.ClampToEdgeWrapping, THREE.RepeatWrapping);
    RC_ROAD_TEX[th.name].anisotropy = 4;
    return RC_ROAD_TEX[th.name];
  }

  function rcCurbTexture() {
    if (RC_CURB_TEX) return RC_CURB_TEX;
    var cv = document.createElement('canvas'); cv.width = 32; cv.height = 64;
    var g = cv.getContext('2d');
    g.fillStyle = '#f4f6fb'; g.fillRect(0, 0, 32, 64);
    g.fillStyle = '#e8365d'; g.fillRect(0, 0, 32, 32);
    RC_CURB_TEX = rcMakeTex(cv, THREE.RepeatWrapping, THREE.RepeatWrapping);
    return RC_CURB_TEX;
  }

  function rcChevronTexture() {
    if (RC_CHEV_TEX) return RC_CHEV_TEX;
    var cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
    var g = cv.getContext('2d');
    g.fillStyle = '#10182f'; g.fillRect(0, 0, 256, 64);
    g.fillStyle = '#ffd21f';
    for (var i = 0; i < 2; i++) {
      var ox = i * 128 + 4;
      g.beginPath();
      g.moveTo(ox + 10, 6); g.lineTo(ox + 54, 6); g.lineTo(ox + 110, 32); g.lineTo(ox + 54, 58); g.lineTo(ox + 10, 58); g.lineTo(ox + 66, 32);
      g.closePath(); g.fill();
    }
    RC_CHEV_TEX = rcMakeTex(cv, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping);
    return RC_CHEV_TEX;
  }

  function rcCheckerTexture() {
    if (RC_CHECKER_TEX) return RC_CHECKER_TEX;
    var cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
    var g = cv.getContext('2d');
    for (var y = 0; y < 4; y++) {
      for (var x = 0; x < 16; x++) {
        g.fillStyle = ((x + y) % 2) ? '#11162a' : '#f5f7ff';
        g.fillRect(x * 16, y * 16, 16, 16);
      }
    }
    RC_CHECKER_TEX = rcMakeTex(cv);
    return RC_CHECKER_TEX;
  }

  function rcSignTexture(kind) {
    if (RC_SIGN_TEX[kind]) return RC_SIGN_TEX[kind];
    var cv = document.createElement('canvas'); cv.width = 384; cv.height = 192;
    var g = cv.getContext('2d');
    var isHp = kind.indexOf('hairpin') === 0;
    var isCn = kind.indexOf('corner') === 0;
    var isSw = kind.indexOf('sweep') === 0;
    var bg = isHp ? '#d81f3f' : isCn ? '#ffd21f' : isSw ? '#0e9c6c' : '#1487d6';
    var fg = isCn ? '#14162a' : '#ffffff';
    var border = isCn ? '#14162a' : '#ffffff';
    rcRoundRect(g, 6, 6, 372, 180, 26);
    g.fillStyle = bg; g.fill();
    g.lineWidth = 12; g.strokeStyle = border; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    var fontBig = '"Arial Black","Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif';
    function tri(cx, cy, w, h, dir) {
      g.beginPath();
      g.moveTo(cx + dir * w * 0.62, cy); g.lineTo(cx - dir * w * 0.38, cy - h); g.lineTo(cx - dir * w * 0.38, cy + h);
      g.closePath(); g.fill();
    }
    if (isHp) {
      var dir = kind === 'hairpinL' ? -1 : 1;
      var cx = 102, r = 27;
      g.strokeStyle = fg; g.fillStyle = fg; g.lineWidth = 22; g.lineCap = 'butt'; g.lineJoin = 'round';
      g.beginPath();
      if (dir < 0) {
        // 좌 U턴 (↺): 오른쪽 다리에서 올라가 위로 반원을 그려 왼쪽 다리로 내려온다
        g.moveTo(cx + r, 156); g.lineTo(cx + r, 86);
        g.arc(cx, 86, r, 0, -Math.PI, true);
        g.lineTo(cx - r, 112);
      } else {
        // 우 U턴 (↻)
        g.moveTo(cx - r, 156); g.lineTo(cx - r, 86);
        g.arc(cx, 86, r, Math.PI, Math.PI * 2, false);
        g.lineTo(cx + r, 112);
      }
      g.stroke();
      // 화살촉(아래쪽)
      var ax = cx - dir * r;
      g.beginPath();
      g.moveTo(ax, 160); g.lineTo(ax - 23, 112); g.lineTo(ax + 23, 112);
      g.closePath(); g.fill();
      g.font = '900 56px ' + fontBig;
      g.fillText('U-TURN', 256, 84);
      g.font = '900 28px "Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif';
      g.fillText(dir < 0 ? '좌회전 180°' : '우회전 180°', 256, 140);
    } else if (isCn) {
      var dir2 = kind === 'cornerL' ? -1 : 1;
      g.fillStyle = fg;
      tri(92, 96, 74, 52, dir2);
      tri(150, 96, 74, 52, dir2);
      g.font = '900 68px ' + fontBig;
      g.fillText('90°', 280, 82);
      g.font = '900 28px "Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif';
      g.fillText(dir2 < 0 ? '급좌커브' : '급우커브', 280, 144);
    } else if (isSw) {
      // rc6: 완만한 스위퍼 — 부드러운 곡선 화살표 + '커버'
      var dir4 = kind === 'sweepL' ? -1 : 1;
      g.strokeStyle = fg; g.fillStyle = fg; g.lineWidth = 20; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(92 - dir4 * 26, 148);
      g.quadraticCurveTo(92 - dir4 * 26, 76, 92 + dir4 * 30, 62);
      g.stroke();
      g.beginPath();
      g.moveTo(92 + dir4 * 58, 62); g.lineTo(92 + dir4 * 14, 34); g.lineTo(92 + dir4 * 14, 90);
      g.closePath(); g.fill();
      g.font = '900 66px ' + fontBig;
      g.fillText('커버', 280, 80);
      g.font = '900 28px "Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif';
      g.fillText(dir4 < 0 ? '완만한 좌커부' : '완만한 우커부', 278, 142);
    } else {
      // S자 커브: 물결 화살표 + 글자
      g.strokeStyle = fg; g.fillStyle = fg; g.lineWidth = 20; g.lineCap = 'round';
      g.beginPath();
      g.moveTo(38, 138); g.bezierCurveTo(92, 44, 124, 164, 172, 82);
      g.stroke();
      g.beginPath(); g.moveTo(192, 98); g.lineTo(136, 98); g.lineTo(170, 50); g.closePath(); g.fill();
      g.font = '900 66px ' + fontBig;
      g.fillText('S자', 280, 84);
      g.font = '900 26px "Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif';
      g.fillText('커브 주의', 284, 142);
    }
    RC_SIGN_TEX[kind] = rcMakeTex(cv);
    return RC_SIGN_TEX[kind];
  }

  var RC_COURSE_MATS = {};
  function rcCourseMats(th) {
    if (RC_COURSE_MATS[th.name]) return RC_COURSE_MATS[th.name];
    var m = {
      road: new THREE.MeshLambertMaterial({ map: rcRoadTexture(th) }),
      curb: new THREE.MeshBasicMaterial({ map: rcCurbTexture() }),
      barrier: new THREE.MeshBasicMaterial({ color: th.rail, side: THREE.DoubleSide }),
      chevron: new THREE.MeshBasicMaterial({ map: rcChevronTexture(), side: THREE.DoubleSide }),
      skirt: new THREE.MeshBasicMaterial({ color: th.grass }),
      neon: new THREE.MeshBasicMaterial({ color: 0x7df3ff }),
      signBack: new THREE.MeshBasicMaterial({ color: 0x1c2440 }),
      pole: new THREE.MeshBasicMaterial({ color: 0xaeb9cc }),
      checker: new THREE.MeshBasicMaterial({ map: rcCheckerTexture(), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
    };
    RC_COURSE_MATS[th.name] = m;
    return m;
  }
  var RC_SIGN_MATS = {};
  function rcSignMat(kind) {
    if (!RC_SIGN_MATS[kind]) RC_SIGN_MATS[kind] = new THREE.MeshBasicMaterial({ map: rcSignTexture(kind) });
    return RC_SIGN_MATS[kind];
  }

  Arcade.register({
    id: 'racing',
    title: '동구 스피드',
    emoji: '🏎️',
    theme: 'racing',
    tags: ['레이싱', '스테이지'],
    desc: '5차선 5종 트랙(해안 오벌·S커브 협곡·트윈 헤어핀·시케인 스프린트·그랜드 루프)을 스테이지마다 달리는 입체 레이싱! 초급·중급·고급 난이도와 드리프트 미니 터보로 트래픽을 뚫고 체크포인트를 통과하세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    controls: '←→ 조향(코너 안쪽으로 꺾으면 드리프트→미니 터보) · ↑/Space 부스트 · ↓ 브레이크 (모바일: 버튼 또는 드래그)',
    mount: function (root) {
      if (!THREE || !K) {
        root.innerHTML = '<div class="doc"><h1>그래픽을 불러오지 못했어요</h1><p>페이지를 새로고침해 주세요.</p></div>';
        return null;
      }

      root.innerHTML =
        '<style>' +
          '.rc-minimap{position:absolute;left:8px;top:8px;width:27%;min-width:96px;max-width:156px;aspect-ratio:300/180;z-index:6;pointer-events:none;border-radius:12px;border:2px solid rgba(150,185,255,.6);background:rgba(8,12,36,.55);box-shadow:0 2px 10px rgba(0,0,0,.35);box-sizing:border-box}' +
          '.rc-turn{position:absolute;top:8px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:6px;padding:3px 10px 3px 8px;border-radius:999px;background:rgba(12,18,52,.86);border:2px solid #ffd21f;color:#ffe98a;font-family:var(--mono);font-weight:900;font-size:12px;line-height:1.2;z-index:6;pointer-events:none;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,.4)}' +
          '.rc-turn .rc-turn-ico{font-size:18px;line-height:1;color:#fff;text-shadow:0 0 8px rgba(255,210,31,.9);font-weight:900}' +
          '.rc-turn .rc-turn-txt{display:flex;flex-direction:column;align-items:flex-start}' +
          '.rc-turn .rc-turn-txt b{font-weight:900;font-size:12px}' +
          '.rc-turn .rc-turn-dist{font-size:10.5px;color:#fff;opacity:.92;font-weight:900}' +
          '.rc-turn.hairpin{border-color:#ff5c7a;color:#ffd7de}' +
          '.rc-turn.hairpin .rc-turn-ico{text-shadow:0 0 9px rgba(255,92,122,.95)}' +
          '.rc-turn.sweep{border-color:#4fd6ff;color:#d4f4ff}' +
          '.rc-turn.sweep .rc-turn-ico{text-shadow:0 0 9px rgba(79,214,255,.9)}' +
          '.rc-turn.sweep.hot{background:#0b6d94;border-color:#fff;color:#fff}' +
          '.rc-turn.hot{background:#c9142f;border-color:#fff;color:#fff;animation:rcTurnPulse .42s infinite alternate}' +
          '.rc-turn.hot .rc-turn-ico{color:#fff;text-shadow:none}' +
          '.rc-turn.hot .rc-turn-dist{color:#ffe98a}' +
          '@keyframes rcTurnPulse{from{transform:translateX(-50%) scale(1)}to{transform:translateX(-50%) scale(1.1)}}' +
          '.rc-drift{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);display:flex;align-items:center;gap:6px;padding:3px 10px;border-radius:999px;background:rgba(12,18,52,.82);border:2px solid #7df3ff;color:#bff4ff;font-family:var(--mono);font-weight:900;font-size:11px;z-index:6;pointer-events:none;opacity:0;transition:opacity .12s;white-space:nowrap}' +
          '.rc-drift.show{opacity:1}' +
          '.rc-drift.ready{border-color:#ffe14a;color:#ffe98a}' +
          '.rc-drift .rc-drift-bar{display:block;width:56px;height:8px;border-radius:999px;background:rgba(8,14,44,.9);overflow:hidden}' +
          '.rc-drift .rc-drift-bar i{display:block;height:100%;width:0%;background:linear-gradient(90deg,#22e3ff,#ffe14a);border-radius:999px}' +
          '.rc-banner.drift{color:#bff4ff;font-size:clamp(15px,2.7vw,23px)}' +
          '.rc-diffrow{width:100%;max-width:680px;display:flex;gap:6px;justify-content:center;align-items:center;flex-wrap:wrap}' +
          '.rc-difflbl{font-family:var(--mono);font-weight:900;font-size:12px;color:#c7d3ff;margin-right:2px}' +
          '.rc-diffbtn{font:inherit;font-weight:900;font-size:12.5px;padding:6px 13px;border-radius:999px;border:2px solid rgba(150,190,255,.45);background:rgba(255,255,255,.08);color:#e8f2ff;cursor:pointer;white-space:nowrap;min-height:36px;line-height:1.1;touch-action:manipulation}' +
          '.rc-diffbtn:hover{background:rgba(255,255,255,.16)}' +
          '.rc-diffbtn.sel{border-color:#ffe27a;background:linear-gradient(180deg,rgba(255,226,122,.4),rgba(255,180,40,.14));color:#fff;box-shadow:0 0 0 2px rgba(255,226,122,.28)}' +
          'body.in-game .rc-diffrow{max-width:none;width:100%;background:rgba(9,15,45,.55);border:2px solid rgba(140,170,255,.3);border-radius:14px;padding:8px 10px;box-shadow:inset 0 1px 0 rgba(160,200,255,.16)}' +
          'body.in-game .rc-diffbtn{flex:1 1 0;min-width:0;padding:6px 4px;font-size:12px}' +
        '</style>' +
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🏎️ 동구 스피드</h1>' +
              '<p class="sub">스테이지마다 바뀌는 5종 트랙을 질주! 코너 드리프트로 미니 터보를 터뜨려라</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">점수</span><span class="val" id="rc-score">0</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="rc-best">0</span></div>' +
              '<div class="pill"><span class="lbl">스테이지</span><span class="val" id="rc-stage">1</span></div>' +
              '<div class="pill"><span class="lbl">거리</span><span class="val" id="rc-dist">0/700m</span></div>' +
              '<div class="pill"><span class="lbl">하트</span><span class="val rc-hearts" id="rc-hearts">♥♥♥</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="rc-root">' +
            '<div class="rc-stage-wrap">' +
              '<canvas class="rc-canvas" id="rc-canvas" role="img" aria-label="동구 스피드 게임 화면"></canvas>' +
              '<canvas class="rc-minimap" id="rc-minimap" width="300" height="180" aria-label="트랙 미니맵"></canvas>' +
              '<div class="rc-turn" id="rc-turn"><span class="rc-turn-ico" id="rc-turn-ico">▶</span><span class="rc-turn-txt"><b id="rc-turn-lbl">급우커브</b><span class="rc-turn-dist" id="rc-turn-dist">40m</span></span></div>' +
              '<div class="rc-banner" id="rc-banner" aria-live="polite"></div>' +
              '<div class="rc-hudmini" id="rc-hudmini">' +
                '<span class="rc-mini" id="rc-speedmini">0 km/h</span>' +
                '<span class="rc-mini time" id="rc-timemini">0:30</span>' +
              '</div>' +
              '<div class="rc-drift" id="rc-drift"><span>🌀</span><span class="rc-drift-bar"><i id="rc-drift-fill"></i></span><span id="rc-drift-txt">드리프트</span></div>' +
              '<div class="result-overlay" id="rc-overlay" role="dialog" aria-label="게임 결과">' +
                '<h3 id="rc-ovtitle">GAME OVER</h3>' +
                '<p id="rc-ovsub"></p>' +
                '<div class="new-record" id="rc-newrec" hidden>🏆 새 기록!</div>' +
                '<div class="big" id="rc-ovscore">0</div>' +
                '<div class="ov-actions"><button class="btn primary" type="button" id="rc-retry">다시 도전</button></div>' +
              '</div>' +
            '</div>' +
            '<div class="rc-diffrow" id="rc-diffrow" role="group" aria-label="난이도">' +
              '<span class="rc-difflbl">난이도</span>' +
              '<button class="rc-diffbtn" type="button" data-diff="easy" aria-pressed="false">🌱 초급</button>' +
              '<button class="rc-diffbtn" type="button" data-diff="normal" aria-pressed="false">⚔️ 중급</button>' +
              '<button class="rc-diffbtn" type="button" data-diff="hard" aria-pressed="false">🔥 고급</button>' +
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
            '<p class="rc-hint">PC: <span class="kbd">←</span><span class="kbd">→</span> 조향(코너 안쪽으로 꺾으면 드리프트→미니 터보!) · <span class="kbd">↑</span>/<span class="kbd">Space</span> 부스트 · <span class="kbd">↓</span> 브레이크 · 모바일: 버튼 또는 화면 드래그</p>' +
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
      var mmCv = $('rc-minimap');
      var mmCtx = mmCv.getContext('2d');
      var turnEl = $('rc-turn');
      var turnIco = $('rc-turn-ico');
      var turnLbl = $('rc-turn-lbl');
      var turnDist = $('rc-turn-dist');
      var driftEl = $('rc-drift');
      var driftFill = $('rc-drift-fill');
      var driftTxt = $('rc-drift-txt');
      var diffBtns = root.querySelectorAll('.rc-diffbtn');
      function refreshDiffBtns() {
        diffBtns.forEach(function (b) {
          var on = b.getAttribute('data-diff') === diffKey;
          b.classList.toggle('sel', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
      }

      /* ── 씬 ───────────────────────────────────── */
      var renderer = K.makeRenderer(canvas, { maxDpr: 1.6 });
      renderer.setSize(W, H, false);
      var scene = new THREE.Scene();
      scene.background = new THREE.Color(0x6fbcf5);
      scene.fog = new THREE.Fog(0xbfe2f5, 78, 250);

      var camera = new THREE.PerspectiveCamera(63, W / H, 0.3, 900);
      camera.position.set(0, 3.7, 8.6);
      camera.lookAt(0, 1.1, -16);

      var hemi = new THREE.HemisphereLight(0xe8f6ff, 0x3f7a45, 0.75);
      scene.add(hemi);
      var sun = new THREE.DirectionalLight(0xfff6dc, 1.05);
      sun.position.set(-30, 40, -60);
      scene.add(sun);

      /* 하늘 · 해 · 별 · 원경 산: 카메라 진행 방향에 맞춰 통째로 회전(패럴랙스) */
      var bgRot = new THREE.Group();
      scene.add(bgRot);
      var skyMat = new THREE.MeshBasicMaterial({ map: K.skyTexture(THEMES[0].sky), fog: false, depthWrite: false });
      var skyPlane = new THREE.Mesh(new THREE.PlaneGeometry(1200, 560), skyMat);
      skyPlane.position.set(0, 72, -330);
      bgRot.add(skyPlane);

      var sunDisc = new THREE.Mesh(K.sphereGeo(14, 16), new THREE.MeshBasicMaterial({ color: 0xfff3b0, fog: false }));
      sunDisc.position.set(-70, 95, -320);
      bgRot.add(sunDisc);

      var stars = new THREE.Group();
      var starGeo = K.boxGeo(0.5, 0.5, 0.5);
      var starMat = new THREE.MeshBasicMaterial({ color: 0xf0f6ff, fog: false });
      for (var si = 0; si < 140; si++) {
        var stm = new THREE.Mesh(starGeo, starMat);
        stm.position.set(rand(-340, 340), rand(40, 210), rand(-340, -210));
        stm.scale.setScalar(rand(0.5, 1.4));
        stars.add(stm);
      }
      stars.visible = false;
      bgRot.add(stars);

      var hills = new THREE.Group();
      for (var hi = 0; hi < 18; hi++) {
        var hh = rand(22, 52), hr = rand(24, 50);
        var hill = new THREE.Mesh(K.coneGeo(1, 1, 4), K.mat(0x51739c, { flat: true, rough: 1 }));
        hill.scale.set(hr, hh, hr * 0.8);
        hill.position.set(rand(-260, 260), hh / 2 - 6, rand(-320, -185));
        hill.rotation.y = rand(0, TAU);
        hills.add(hill);
      }
      bgRot.add(hills);

      /* 넓은 지면 (도로가 성토처럼 그 위를 흐른다) */
      var ground = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600), K.mat(0x3f9a52, { rough: 1 }));
      ground.rotation.x = -Math.PI / 2;
      ground.position.set(0, -2.35, 0);
      scene.add(ground);

      /* 코스(도로·가드레일·표지판·소품) 그룹 — 스테이지마다 다시 만든다 */
      var courseGroup = new THREE.Group();
      scene.add(courseGroup);
      var track = null;
      var gateMesh = null;
      var themeIdx = 0;
      var sfxBoostOn = false;
      /* ── 야자수 ───────────────────────────────── */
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
        // 도로 폭에 맞춰 게이트 크기 조절 (rc4 14m → 아치 반경 6.4 · rc5 17.5m → 8.0)
        var gr = +(ROAD_W * 0.457).toFixed(2);
        var gw = +(gr * 1.94).toFixed(2), gh = +(gr * 0.875).toFixed(2);
        var arc = new THREE.Mesh(K.geo('gateArc', function () { return new THREE.TorusGeometry(gr, 0.22, 6, 24, Math.PI); }), matG);
        arc.rotation.z = 0; arc.rotation.x = 0;
        arc.position.y = 0.2;
        g.add(arc);
        var postL = new THREE.Mesh(K.cylGeo(0.24, 0.24, 3.2, 8), K.mat(0x8af0ff, { basic: true }));
        postL.position.set(-gr, 1.6, 0); g.add(postL);
        var postR = postL.clone(); postR.position.x = gr; g.add(postR);
        var glow = new THREE.Mesh(K.geo('gateGlow', function () { return new THREE.PlaneGeometry(gw, gh); }),
          new THREE.MeshBasicMaterial({ color: 0x22e3ff, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false }));
        glow.position.set(0, gh / 2, 0);
        g.add(glow);
        g.userData.glow = glow;
        return g;
      }
      /* ── 트랙 공용 도구 ───────────────────────── */
      var TF0 = {}, TF1 = {}, TF2 = {}, TF3 = {};
      function wrapD(d, L) { return ((d + L * 1.5) % L + L) % L - L * 0.5; }

      function trackFrame(tr, s, out) {
        out = out || {};
        var N = tr.N, DS = tr.DS, L = tr.L;
        s = ((s % L) + L) % L;
        var fi = s / DS;
        var i = Math.floor(fi); if (i >= N) i = N - 1;
        var j = i + 1; if (j >= N) j = 0;
        var t = fi - i;
        var x = tr.px[i] + (tr.px[j] - tr.px[i]) * t;
        var z = tr.pz[i] + (tr.pz[j] - tr.pz[i]) * t;
        var y = tr.py[i] + (tr.py[j] - tr.py[i]) * t;
        var h1 = tr.hd[i], h2 = j === 0 ? tr.hd[0] + TAU : tr.hd[j];
        var h = h1 + (h2 - h1) * t;
        var k = tr.k[i] + (tr.k[j] - tr.k[i]) * t;
        out.s = s; out.x = x; out.y = y; out.z = z; out.h = h; out.k = k;
        out.rx = Math.cos(h); out.rz = -Math.sin(h);
        out.fx = -Math.sin(h); out.fz = -Math.cos(h);
        return out;
      }

      /* 곡선 도로 리본(띠 모양 메시): 도로·연석·가드레일·셰브런·잔디 스커트를 모두 이걸로 만든다 */
      function ribbonGeo(tr, o) {
        var N = tr.N, DS = tr.DS;
        var step = o.step || 1;
        var R = Math.max(2, Math.ceil(N / step));   // 링 개수
        var pos = new Float32Array(R * 6), uv = new Float32Array(R * 4);
        var inc = new Uint8Array(R);
        var r;
        for (r = 0; r < R; r++) {
          var i = Math.round(r * N / R) % N;
          var use = !o.filter || !!o.filter(i);
          inc[r] = use ? 1 : 0;
          var x = tr.px[i], y = tr.py[i], z = tr.pz[i], rx = tr.rx[i], rz = tr.rz[i], s = i * DS;
          var la = typeof o.latA === 'function' ? o.latA(i) : o.latA;
          var lb = typeof o.latB === 'function' ? o.latB(i) : o.latB;
          var ya = typeof o.yA === 'function' ? o.yA(i) : o.yA;
          var yb = typeof o.yB === 'function' ? o.yB(i) : o.yB;
          var p = r * 6, q = r * 4;
          pos[p] = x + rx * la; pos[p + 1] = y + ya; pos[p + 2] = z + rz * la;
          pos[p + 3] = x + rx * lb; pos[p + 4] = y + yb; pos[p + 5] = z + rz * lb;
          if (o.swapUV) { uv[q] = s * o.uScale; uv[q + 1] = 0; uv[q + 2] = s * o.uScale; uv[q + 3] = 1; }
          else { uv[q] = 0; uv[q + 1] = s * o.uScale; uv[q + 2] = 1; uv[q + 3] = s * o.uScale; }
        }
        var idx = [];
        for (r = 0; r < R; r++) {
          var rj = (r + 1) % R;
          if (!inc[r] || !inc[rj]) continue;
          var a = r * 2, b = r * 2 + 1, c = rj * 2, d = rj * 2 + 1;
          idx.push(a, b, c, b, d, c);
        }
        var g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        g.setIndex(idx);
        g.computeVertexNormals();
        return g;
      }

      /* ── 곡률 배열로 코너(헤어핀·급커브·S자·시케인) 찾기 ── */
      function findCorners(tr) {
        var N = tr.N, k = tr.k, DS = tr.DS, L = tr.L;
        // rc5: 스테이지마다 곡률 반경이 rs배 커지므로 판정 문턱도 같은 비율로 낮춰 S자·시케인을 계속 잡는다
        var TH = 0.0082 / (tr.rs || 1);
        var flags = new Uint8Array(N);
        var i;
        for (i = 0; i < N; i++) flags[i] = Math.abs(k[i]) > TH ? 1 : 0;
        var start = 0;
        while (start < N && flags[start]) start++;
        var runs = [], cur = null, cnt = 0;
        while (cnt < N) {
          var idx = (start + cnt) % N;
          if (flags[idx]) { if (!cur) cur = { a: cnt, b: cnt }; else cur.b = cnt; }
          else if (cur) { runs.push(cur); cur = null; }
          cnt++;
        }
        if (cur) runs.push(cur);
        var MERGE = 12;
        var merged = [];
        for (var r = 0; r < runs.length; r++) {
          var s0 = ((start + runs[r].a) * DS) % L;
          var len = (runs[r].b - runs[r].a) * DS;
          if (merged.length) {
            var prev = merged[merged.length - 1];
            var gap = s0 - (prev.s0 + prev.len);
            if (gap >= -0.01 && gap < MERGE) { prev.len = s0 + len - prev.s0; continue; }
          }
          merged.push({ s0: s0, len: len });
        }
        if (merged.length > 1) {
          var f0 = merged[0], last = merged[merged.length - 1];
          var gapW = (f0.s0 + L) - (last.s0 + last.len);
          if (gapW >= 0 && gapW < MERGE) { last.len += gapW + f0.len; merged.shift(); }
        }
        var corners = [];
        for (var m = 0; m < merged.length; m++) {
          var it = merged[m];
          var n0 = Math.round(it.s0 / DS), nLen = Math.round(it.len / DS);
          var turn = 0, maxK = 0, flips = 0, prevSg = 0;
          for (var q = 0; q < nLen; q++) {
            var ii = (n0 + q) % N;
            turn += k[ii] * DS;
            if (Math.abs(k[ii]) > maxK) maxK = Math.abs(k[ii]);
            var sg = k[ii] > 0.004 ? 1 : k[ii] < -0.004 ? -1 : prevSg;
            if (sg !== 0 && prevSg !== 0 && sg !== prevSg) flips++;
            if (sg !== 0) prevSg = sg;
          }
          var deg = turn * 180 / Math.PI;
          // 2026-12-27 rc6: 곡률 배율을 걷어낸 기준 곡률(ksc)로 '급커브·헤어핀'과 '완만한 스위퍼'를 가른다
          var ksc = maxK * (tr.rs || 1);
          var sharp = ksc >= 0.024;   // 반경 ≲ 42m: 급커브/헤어핀, 그보다 크면 완만한 스위퍼
          var kind;
          if (Math.abs(deg) >= 150 && sharp) kind = deg > 0 ? 'hairpinL' : 'hairpinR';
          else if (Math.abs(deg) >= 55) kind = sharp ? (deg > 0 ? 'cornerL' : 'cornerR') : (deg > 0 ? 'sweepL' : 'sweepR');
          else kind = 'sCurve';
          corners.push({ s0: it.s0, len: it.len, s1: (it.s0 + it.len) % L, turn: deg, maxK: maxK, kind: kind, flips: flips, hairpin: kind.indexOf('hairpin') === 0 });
        }
        corners.sort(function (a, b) { return a.s0 - b.s0; });
        return corners;
      }

      /* ── 2026-12-27 rc6: 스테이지마다 순환하는 5종 트랙 레이아웃 (1→2→3→4→5→다시 1…) ──
         · 1 해안 오벌(Coastal Oval): 완만한 스위퍼 + 쉬운 시케인 1개 + 긴 직선
         · 2 S커브 협곡(S-Curve Canyon): 흐르는 S웨이브 + 양쪽 완만 U턴 + 안쪽 우 스위퍼, 굴곡 있는 언덕
         · 3 트윈 헤어핀(Twin Hairpin Pass): ↺ 좌 U턴 타워 + ↻ 우 U턴 안쪽 핑거 + 90° 커브
         · 4 시케인 스프린트(Chicane Sprint): L-R-L / R-L-R 시케인 콤보 + 중간 90° 커브
         · 5 그랜드 루프(Grand Pro Loop): 고속 스위퍼 + 90° + 시케인 + 트윈 헤어핀을 모두 담은 종합 코스
         시케인은 좌-우-좌(θ, 2θ, θ) 호의 반지름을 rA, rA/(2cos²(θ/2)), rA로 맞춰 옆이동이 정확히 0이다. ── */
      function rcChic(th, rA, gap) {
        var cc = Math.cos(th * Math.PI / 360);
        var rB = rA / (2 * cc * cc);
        return [{ t: 'arc', a: th, r: rA }, { t: 'line', d: gap }, { t: 'arc', a: -2 * th, r: rB }, { t: 'line', d: gap }, { t: 'arc', a: th, r: rA }];
      }
      function rcChicR(th, rA, gap) {
        var cc = Math.cos(th * Math.PI / 360);
        var rB = rA / (2 * cc * cc);
        return [{ t: 'arc', a: -th, r: rA }, { t: 'line', d: gap }, { t: 'arc', a: 2 * th, r: rB }, { t: 'line', d: gap }, { t: 'arc', a: -th, r: rA }];
      }
      var RC_LAYOUTS = [
        { id: 'coastal', ko: '해안 오벌', en: 'Coastal Oval', hill: 1.0, prims: function (RS) {
          var R = 62;
          return [
            { t: 'free', dir: 'E', min: 150, start: true },
            { t: 'arc', a: 90, r: RS(R) }, { t: 'free', dir: 'N', min: 24 }, { t: 'arc', a: 90, r: RS(R) },
            { t: 'free', dir: 'W', min: 70 }
          ].concat(rcChic(20, RS(74), 8), [
            { t: 'free', dir: 'W', min: 70 },
            { t: 'arc', a: 90, r: RS(R) }, { t: 'free', dir: 'S', min: 24 }, { t: 'arc', a: 90, r: RS(R) }
          ]);
        } },
        { id: 'canyon', ko: 'S커브 협곡', en: 'S-Curve Canyon', hill: 1.45, prims: function (RS) {
          return [
            { t: 'free', dir: 'E', min: 90, start: true },
            { t: 'arc', a: 90, r: RS(68) },
            { t: 'free', dir: 'N', min: 26 }
          ].concat(rcChic(21, RS(110), 8), [
            { t: 'free', dir: 'N', min: 26 },
            { t: 'arc', a: 180, r: RS(44) },
            { t: 'free', dir: 'S', min: 46 },
            { t: 'arc', a: -90, r: RS(40) },
            { t: 'free', dir: 'W', min: 60 },
            { t: 'arc', a: -90, r: RS(40) },
            { t: 'free', dir: 'N', min: 46 },
            { t: 'arc', a: 180, r: RS(44) },
            { t: 'free', dir: 'S', min: 26 }
          ], rcChicR(21, RS(110), 8), [
            { t: 'free', dir: 'S', min: 26 },
            { t: 'arc', a: 90, r: RS(68) }
          ]);
        } },
        { id: 'twin', ko: '트윈 헤어핀', en: 'Twin Hairpin Pass', hill: 1.0, prims: function (RS) {
          var c = 33, h = 28;
          return [
            { t: 'free', dir: 'E', min: 150, start: true },
            { t: 'arc', a: 90, r: RS(c) },
            { t: 'free', dir: 'N', min: 190 },
            { t: 'arc', a: 180, r: RS(h), hairpin: true }, { t: 'line', d: 16 },
            { t: 'arc', a: -90, r: RS(c) },
            { t: 'free', dir: 'W', min: 40 },
            { t: 'arc', a: 90, r: RS(c) },
            { t: 'free', dir: 'S', min: 70 },
            { t: 'arc', a: -180, r: RS(h), hairpin: true },
            { t: 'free', dir: 'N', min: 70 },
            { t: 'arc', a: 90, r: RS(c) },
            { t: 'free', dir: 'W', min: 50 },
            { t: 'arc', a: 90, r: RS(c) },
            { t: 'free', dir: 'S', min: 124 },
            { t: 'arc', a: 90, r: RS(c) }
          ];
        } },
        { id: 'chicane', ko: '시케인 스프린트', en: 'Chicane Sprint', hill: 1.15, prims: function (RS) {
          var R = 35;
          return [
            { t: 'free', dir: 'E', min: 120, start: true }
          ].concat(rcChic(24, RS(72), 8), [
            { t: 'free', dir: 'E', min: 26 }
          ], rcChicR(24, RS(72), 8), [
            { t: 'free', dir: 'E', min: 60 },
            { t: 'arc', a: 90, r: RS(R) },
            { t: 'free', dir: 'N', min: 100 }
          ], rcChicR(20, RS(74), 8), [{ t: 'line', d: 26 }], rcChic(20, RS(74), 8), [
            { t: 'free', dir: 'N', min: 20 },
            { t: 'arc', a: 90, r: RS(R) },
            { t: 'free', dir: 'W', min: 100 }
          ], rcChic(24, RS(72), 8), [{ t: 'line', d: 26 }], rcChicR(24, RS(72), 8), [
            { t: 'free', dir: 'W', min: 40 },
            { t: 'arc', a: 90, r: RS(R) },
            { t: 'free', dir: 'S', min: 80 }
          ], rcChicR(22, RS(72), 8), [
            { t: 'free', dir: 'S', min: 30 },
            { t: 'arc', a: 90, r: RS(R) }
          ]);
        } },
        { id: 'grand', ko: '그랜드 루프', en: 'Grand Pro Loop', hill: 1.2, prims: function (RS) {
          var c = 33, h = 28;
          return [
            { t: 'free', dir: 'E', min: 120, start: true }
          ].concat(rcChic(20, RS(74), 8), [
            { t: 'free', dir: 'E', min: 60 },
            { t: 'arc', a: 45, r: RS(60) }, { t: 'arc', a: 90, r: RS(76) }, { t: 'arc', a: 45, r: RS(60) },
            { t: 'free', dir: 'W', min: 60 },
            { t: 'arc', a: -90, r: RS(c) }, { t: 'free', dir: 'N', min: 90 }, { t: 'arc', a: 180, r: RS(h), hairpin: true }, { t: 'line', d: 16 }, { t: 'arc', a: -90, r: RS(c) },
            { t: 'free', dir: 'W', min: 60 },
            { t: 'arc', a: 90, r: RS(c) }, { t: 'free', dir: 'S', min: 70 }, { t: 'arc', a: -180, r: RS(h), hairpin: true }, { t: 'free', dir: 'N', min: 70 }, { t: 'arc', a: 90, r: RS(c) },
            { t: 'free', dir: 'W', min: 60 },
            { t: 'arc', a: 90, r: RS(c) }, { t: 'free', dir: 'S', min: 140 }, { t: 'arc', a: 90, r: RS(c) }
          ]);
        } }
      ];

      /* ── 서킷 생성: 직선·호(arc) 프리미티브를 이어 닫힌 루프를 만들고,
            자유 직선 길이로 폐합(closure)을 풀고, 남는 길이는 직선(쌍)으로 늘린다.
            그 위에 완만한 언덕·커브에서의 움푹한 내리막(고저차)을 입힌다. ── */
      function buildTrack(goalDist, stage) {
        var Lworld = goalDist / 0.6;
        var rs = 1 + 0.06 * (stage - 1);
        function RS(r) { return r * rs; }
        // 2026-12-27 rc6: 스테이지 1~5가 서로 다른 5종 레이아웃을 순환한다 (6→1 다시, rs·거리는 계속 성장)
        var layIdx = ((stage - 1) % RC_LAYOUTS.length + RC_LAYOUTS.length) % RC_LAYOUTS.length;
        var lay = RC_LAYOUTS[layIdx];
        var prims = lay.prims(RS);
        var i, h = 0, x0 = 0, y0 = 0;
        var free = [], dirN = {};
        function disp(pp, len, x, y, hh) {
          if (pp.t === 'line' || pp.t === 'free') {
            var d = pp.t === 'line' ? pp.d : len;
            return [x + d * Math.cos(hh), y + d * Math.sin(hh), hh];
          }
          var a = pp.a * Math.PI / 180, r = pp.r;
          if (a > 0) {
            var cx = x - r * Math.sin(hh), cy = y + r * Math.cos(hh);
            return [cx + r * Math.sin(hh + a), cy - r * Math.cos(hh + a), hh + a];
          }
          var cx2 = x + r * Math.sin(hh), cy2 = y - r * Math.cos(hh);
          return [cx2 - r * Math.sin(hh + a), cy2 + r * Math.cos(hh + a), hh + a];
        }
        for (i = 0; i < prims.length; i++) {
          var pp = prims[i];
          if (pp.t === 'free') { pp.h = h; pp.len = pp.min; free.push(pp); dirN[pp.dir] = (dirN[pp.dir] || 0) + 1; }
          else { var dsp = disp(pp, 0, x0, y0, h); x0 = dsp[0]; y0 = dsp[1]; h = dsp[2]; }
        }
        var needX = -x0, needY = -y0;
        for (i = 0; i < free.length; i++) { needX -= free[i].len * Math.cos(free[i].h); needY -= free[i].len * Math.sin(free[i].h); }
        function addDir(dir, amt) {
          var n = dirN[dir] || 0; if (!n) return;
          for (var q = 0; q < free.length; q++) if (free[q].dir === dir) free[q].len += amt / n;
        }
        if (needX >= 0) addDir('E', needX); else addDir('W', -needX);
        if (needY >= 0) addDir('N', needY); else addDir('S', -needY);
        var fixedLen = 0;
        for (i = 0; i < prims.length; i++) {
          var q2 = prims[i];
          if (q2.t === 'line') fixedLen += q2.d;
          else if (q2.t === 'arc') fixedLen += Math.abs(q2.a) * Math.PI / 180 * q2.r;
        }
        var total = fixedLen;
        for (i = 0; i < free.length; i++) total += free[i].len;
        if (total < Lworld) {
          var extra = Lworld - total;
          // 2026-12-27 rc6: 여분 길이는 직선 가족(동서/남북)의 현재 길이 비율로 나누고, 가족 안에서는
          // 방향별(E·W / N·S) 로 반씩 나눠 더해 방향 개수가 달라도 한 바퀴가 정확히 닮은 비율로 늘어나게 한다
          var ewLen = 0, snLen = 0;
          for (i = 0; i < free.length; i++) { if (free[i].dir === 'E' || free[i].dir === 'W') ewLen += free[i].len; else snLen += free[i].len; }
          var famLen = ewLen + snLen;
          var ewX = famLen > 0 ? extra * ewLen / famLen : 0, snX = extra - ewX;
          for (i = 0; i < free.length; i++) {
            var ff = free[i];
            if (ff.dir === 'E' || ff.dir === 'W') ff.len += (ewX / 2) / (dirN[ff.dir] || 1);
            else ff.len += (snX / 2) / (dirN[ff.dir] || 1);
          }
        }
        // 0.5m 간격으로 경로 적분
        var fx = [0], fy = [0], fh = [0], fc = [0];
        var cx = 0, cy = 0, ch = 0, cd = 0;
        function pushPt(xx, yy, hh2) {
          cd += Math.sqrt((xx - cx) * (xx - cx) + (yy - cy) * (yy - cy));
          fx.push(xx); fy.push(yy); fh.push(hh2); fc.push(cd); cx = xx; cy = yy;
        }
        var startS = 0;
        for (i = 0; i < prims.length; i++) {
          var pr = prims[i];
          if (pr.start) startS = cd;
          if (pr.t === 'line' || pr.t === 'free') {
            var dlen = pr.t === 'line' ? pr.d : pr.len;
            var nn = Math.max(1, Math.ceil(dlen / 0.5));
            var ux = Math.cos(ch), uy = Math.sin(ch);
            var bx = cx, by = cy;
            for (var k1 = 1; k1 <= nn; k1++) pushPt(bx + ux * dlen * k1 / nn, by + uy * dlen * k1 / nn, ch);
          } else {
            var a2 = pr.a * Math.PI / 180, rr = pr.r;
            var al = Math.abs(a2) * rr;
            var n2 = Math.max(2, Math.ceil(al / 0.5));
            if (a2 > 0) {
              var ccx = cx - rr * Math.sin(ch), ccy = cy + rr * Math.cos(ch);
              for (var k2 = 1; k2 <= n2; k2++) { var hh3 = ch + a2 * k2 / n2; pushPt(ccx + rr * Math.sin(hh3), ccy - rr * Math.cos(hh3), hh3); }
            } else {
              var ccx2 = cx + rr * Math.sin(ch), ccy2 = cy - rr * Math.cos(ch);
              for (var k3 = 1; k3 <= n2; k3++) { var hh4 = ch + a2 * k3 / n2; pushPt(ccx2 - rr * Math.sin(hh4), ccy2 + rr * Math.cos(hh4), hh4); }
            }
            ch += a2;
          }
        }
        var Ltot = cd;
        var N = Math.round(Ltot), DS = Ltot / N;
        var px = new Float32Array(N), py = new Float32Array(N), pz = new Float32Array(N), hd = new Float32Array(N), k = new Float32Array(N), rx = new Float32Array(N), rz = new Float32Array(N);
        var offI = Math.round(startS / DS) % N;
        var ptr = 0, lastSs = -1;
        for (i = 0; i < N; i++) {
          var ss = ((i + offI) % N) * DS;
          if (ss < lastSs) ptr = 0;   // 한 바퀴 감아 돌아 시작점으로 넘어갈 때 보간 커서 리셋
          lastSs = ss;
          while (ptr < fc.length - 2 && fc[ptr + 1] < ss) ptr++;
          var t = (ss - fc[ptr]) / Math.max(1e-6, fc[ptr + 1] - fc[ptr]);
          var xm = fx[ptr] + (fx[ptr + 1] - fx[ptr]) * t;
          var ym = fy[ptr] + (fy[ptr + 1] - fy[ptr]) * t;
          var th = fh[ptr] + (fh[ptr + 1] - fh[ptr]) * t;
          px[i] = xm; pz[i] = -ym; hd[i] = th - Math.PI / 2;   // 지도 헤딩(동쪽=0, CCW) → three.js 헤딩(전방=-Z, 좌회전 +)
        }
        // 시작점을 기준으로 한 바퀴 헤딩을 연속(2π 증가)으로 이어준다
        var add = 0;
        for (i = 0; i < N; i++) {
          var val = hd[i] + add;
          if (i > 0 && val < hd[i - 1] - Math.PI) { add += TAU; val += TAU; }
          hd[i] = val;
        }
        for (i = 0; i < N; i++) {
          var j = i + 1;
          var h2 = j < N ? hd[j] : hd[0] + TAU;
          k[i] = (h2 - hd[i]) / DS;
        }
        var ktmp = new Float32Array(N);
        for (i = 0; i < N; i++) ktmp[i] = (k[(i - 1 + N) % N] + k[i] * 2 + k[(i + 1) % N]) / 4;
        k = ktmp;
        // 2026-12-27 rc5: 코너 진입·탈출 곡률을 완만하게 — ±2m 박스 필터로 곡률 전환을 뭉갠다(전체 합은 그대로 보존)
        var kwin = Math.max(1, Math.round(2.0 / DS)), ksm = new Float32Array(N), kq, ksSum = 0;
        for (kq = -kwin; kq <= kwin; kq++) ksSum += k[((kq % N) + N) % N];
        for (kq = 0; kq < N; kq++) {
          ksm[kq] = ksSum / (2 * kwin + 1);
          ksSum += k[(kq + kwin + 1) % N] - k[((kq - kwin) % N + N) % N];
        }
        k = ksm;
        // 고저차: 완만한 언덕 + 급커브·헤어핀에서 살짝 내려앉는 사발 모양
        var kRef = 1 / (26 * rs);
        var mask = new Float32Array(N), mt = new Float32Array(N);
        for (i = 0; i < N; i++) mask[i] = Math.min(1, Math.abs(k[i]) / kRef);
        var win = Math.max(1, Math.round(16 / DS));
        for (var pass = 0; pass < 2; pass++) {
          var sum = 0;
          for (i = -win; i <= win; i++) sum += mask[((i % N) + N) % N];
          for (i = 0; i < N; i++) {
            mt[i] = sum / (2 * win + 1);
            sum += mask[(i + win + 1) % N] - mask[((i - win) % N + N) % N];
          }
          for (i = 0; i < N; i++) mask[i] = mt[i];
        }
        var elev = new Float32Array(N), minE = 1e9, maxE = -1e9;
        var hillK = lay.hill || 1;   // rc6: 레이아웃별 언덕 높이 (S커브 협곡은 더 굴곡지게)
        for (i = 0; i < N; i++) {
          var uu = i / N;
          elev[i] = hillK * (4.0 * Math.sin(TAU * 2 * uu + 0.8) + 2.2 * Math.sin(TAU * 3 * uu + 0.35) + 0.9 * Math.sin(TAU * 5 * uu + 2.0)) - 2.8 * mask[i];
        }
        for (i = 0; i < N; i++) if (elev[i] < minE) minE = elev[i];
        for (i = 0; i < N; i++) { py[i] = elev[i] - minE; if (py[i] > maxE) maxE = py[i]; }
        for (i = 0; i < N; i++) { rx[i] = Math.cos(hd[i]); rz[i] = -Math.sin(hd[i]); }
        var tr = { N: N, DS: DS, L: Ltot, px: px, py: py, pz: pz, hd: hd, k: k, rx: rx, rz: rz, maxY: maxE, maxK: 0, rs: rs, layout: layIdx, layoutId: lay.id, layoutKo: lay.ko, layoutEn: lay.en };
        for (i = 0; i < N; i++) if (Math.abs(k[i]) > tr.maxK) tr.maxK = Math.abs(k[i]);
        tr.corners = findCorners(tr);
        return tr;
      }

      /* ── 코스 메시 구성 (도로·연석·가드레일·셰브런·잔디·가로등·야자수·표지판·결승선) ── */
      function buildCourse(stage, goalDist) {
        for (var c = courseGroup.children.length - 1; c >= 0; c--) {
          var old = courseGroup.children[c];
          courseGroup.remove(old);
          if (old.geometry) old.geometry.dispose();
        }
        props.length = 0;
        var tr = buildTrack(goalDist, stage);
        track = tr;
        var th = THEMES[(stage - 1) % THEMES.length];
        var M = rcCourseMats(th);
        var halfW = ROAD_W / 2;
        var N = tr.N, i;
        var wallH = 0.92;
        var wallLat = halfW + 1.22;
        var skirtW = 10;
        var PLANE_Y = -2.3;
        function skirtY(fy, plat) { var t = clamp((Math.abs(plat) - wallLat) / skirtW, 0, 1); return (1 - t) * (fy - 0.05) + t * PLANE_Y - fy; }
        // 도로(차선 점선·가장자리 흰 선·타이어 흔적이 그려진 텍스처)
        courseGroup.add(new THREE.Mesh(ribbonGeo(tr, { latA: -halfW, latB: halfW, yA: 0.0, yB: 0.0, uScale: 1 / 8, step: 2 }), M.road));
        // 좌우 연석(붉은/흰 스트라이프)
        courseGroup.add(new THREE.Mesh(ribbonGeo(tr, { latA: -halfW - 1.0, latB: -halfW + 0.02, yA: 0.015, yB: 0.015, uScale: 1 / 3, step: 2 }), M.curb));
        courseGroup.add(new THREE.Mesh(ribbonGeo(tr, { latA: halfW - 0.02, latB: halfW + 1.0, yA: 0.015, yB: 0.015, uScale: 1 / 3, step: 2 }), M.curb));
        // 좌우 가드레일 벽
        courseGroup.add(new THREE.Mesh(ribbonGeo(tr, { latA: -wallLat, latB: -wallLat, yA: 0.02, yB: wallH, uScale: 1 / 4, swapUV: true, step: 2 }), M.barrier));
        courseGroup.add(new THREE.Mesh(ribbonGeo(tr, { latA: wallLat, latB: wallLat, yA: 0.02, yB: wallH, uScale: 1 / 4, swapUV: true, step: 2 }), M.barrier));
        // 커브 바깥쪽 가드레일에 노란 화살표(셰브런) — 급커브·헤어핀에서만 (rc5: 스테이지 곡률 배율 보정)
        var kTh = 0.019 / (tr.rs || 1);
        courseGroup.add(new THREE.Mesh(ribbonGeo(tr, { latA: wallLat - 0.18, latB: wallLat - 0.18, yA: 0.03, yB: wallH, uScale: 1 / 5, swapUV: true, step: 2, filter: function (ii) { return tr.k[ii] > kTh; } }), M.chevron));
        courseGroup.add(new THREE.Mesh(ribbonGeo(tr, { latA: -(wallLat - 0.18), latB: -(wallLat - 0.18), yA: 0.03, yB: wallH, uScale: 1 / 5, swapUV: true, step: 2, filter: function (ii) { return tr.k[ii] < -kTh; } }), M.chevron));
        // 좌우 잔디 제방(도로를 따라 흐르는 지형 · 바깥 가장자리는 지면 높이로 내려간다)
        var lowFn = function (ii) { return PLANE_Y - tr.py[ii]; };
        courseGroup.add(new THREE.Mesh(ribbonGeo(tr, { latA: -(wallLat + skirtW), latB: -wallLat, yA: lowFn, yB: -0.02, uScale: 1 / 20, step: 2 }), M.skirt));
        courseGroup.add(new THREE.Mesh(ribbonGeo(tr, { latA: wallLat, latB: wallLat + skirtW, yA: -0.02, yB: lowFn, uScale: 1 / 20, step: 2 }), M.skirt));
        // 야간 네온 스트립
        if (th.neon) {
          courseGroup.add(new THREE.Mesh(ribbonGeo(tr, { latA: -(wallLat + 0.05), latB: -(wallLat + 0.05), yA: 0.58, yB: 0.72, uScale: 1 / 4, swapUV: true, step: 2 }), M.neon));
          courseGroup.add(new THREE.Mesh(ribbonGeo(tr, { latA: wallLat + 0.05, latB: wallLat + 0.05, yA: 0.58, yB: 0.72, uScale: 1 / 4, swapUV: true, step: 2 }), M.neon));
        }
        // 출발/결승 체커 라인
        var sf = trackFrame(tr, 0.6, TF0);
        var sfG = new THREE.Group();
        var sfm = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W, 2.2), M.checker);
        sfm.rotation.x = -Math.PI / 2;
        sfG.add(sfm);
        sfG.position.set(sf.x, sf.y + 0.04, sf.z);
        sfG.rotation.y = sf.h;
        courseGroup.add(sfG);
        // 가로등 (좌우 번갈아)
        function makeLamp() {
          var lg = new THREE.Group();
          var pole = new THREE.Mesh(K.cylGeo(0.12, 0.16, 6.5, 6), M.pole); pole.position.y = 3.25; lg.add(pole);
          var arm = new THREE.Mesh(K.boxGeo(1.9, 0.14, 0.14), M.pole); arm.position.set(-0.95, 6.4, 0); lg.add(arm);
          var head = new THREE.Mesh(K.boxGeo(0.75, 0.16, 0.36), K.mat(th.neon ? 0xdff6ff : 0xfff0b0, { basic: true })); head.position.set(-1.82, 6.3, 0); lg.add(head);
          return lg;
        }
        var lampN = 22;
        for (i = 0; i < lampN; i++) {
          var ls = (i + 0.5) * tr.L / lampN;
          var lf = trackFrame(tr, ls, TF0);
          var side = i % 2 ? 1 : -1;
          var lg = makeLamp();
          var lx = side * (halfW + 2.7);
          lg.position.set(lf.x + lf.rx * lx, lf.y + skirtY(lf.y, lx) - 0.05, lf.z + lf.rz * lx);
          lg.rotation.y = lf.h;
          if (side < 0) lg.scale.x = -1;
          courseGroup.add(lg);
          props.push({ obj: lg, s: ls });
        }
        // 야자수 (잔디 스커트 곳곳)
        var palmN = 42;
        for (i = 0; i < palmN; i++) {
          var ps = ((i + 0.37) * tr.L / palmN + rand(-8, 8) + tr.L) % tr.L;
          var pf = trackFrame(tr, ps, TF0);
          var pside = Math.random() < 0.5 ? 1 : -1;
          var plat = pside * rand(halfW + 3.6, wallLat + skirtW - 1.6);
          var pl = makePalm();
          pl.rotation.order = 'YXZ';
          pl.position.set(pf.x + pf.rx * plat, pf.y + skirtY(pf.y, plat) - 0.05, pf.z + pf.rz * plat);
          pl.rotation.y = rand(0, TAU);
          pl.scale.setScalar(rand(0.85, 1.45));
          courseGroup.add(pl);
          props.push({ obj: pl, s: ps });
        }
        // 코너 표지판(◀ ▶ ↺ U-TURN · S자): 커브가 시작되기 전에 바깥쪽에 세운다
        function makeSign(kind, ls2, sgn, big) {
          var f = trackFrame(tr, ls2, TF0);
          var sg = new THREE.Group();
          var pole = new THREE.Mesh(K.boxGeo(0.24, 3.1, 0.24), M.pole);
          pole.position.y = 1.55; sg.add(pole);
          var bw = big ? 4.8 : 3.9, bh = bw * 0.5;
          var board = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), rcSignMat(kind));
          board.position.set(0, 1.7 + bh / 2, 0.08);
          sg.add(board);
          var lat = sgn * (halfW + (big ? 3.7 : 3.1));
          sg.position.set(f.x + f.rx * lat, f.y + skirtY(f.y, lat) - 0.05, f.z + f.rz * lat);
          sg.rotation.y = f.h;
          sg.userData.sign = true;
          sg.userData.signKind = kind;
          return sg;
        }
        var corners = tr.corners;
        var signCount = 0;
        for (i = 0; i < corners.length; i++) {
          var cn = corners[i];
          var sgn = (cn.kind === 'cornerR' || cn.kind === 'hairpinR' || cn.kind === 'sweepR') ? -1 : 1;
          var before = cn.hairpin ? 48 : (cn.kind.indexOf('sweep') === 0 ? 40 : 40);
          var sA = (cn.s0 - before + tr.L) % tr.L;
          courseGroup.add(makeSign(cn.kind, sA, sgn, cn.hairpin)); props.push({ obj: courseGroup.children[courseGroup.children.length - 1], s: sA }); signCount++;
          if (cn.hairpin || cn.kind.indexOf('corner') === 0) {
            var sB = (cn.s0 - 11 + tr.L) % tr.L;
            courseGroup.add(makeSign(cn.kind, sB, sgn, false)); props.push({ obj: courseGroup.children[courseGroup.children.length - 1], s: sB }); signCount++;
          }
        }
        tr.signCount = signCount;
        // 지면 높이
        ground.position.y = -2.35;
        return tr;
      }

      /* ── 미니맵 ───────────────────────────────── */
      var mmLast = 0, mmTf = null;
      var props = [];
      function prepMinimap(tr) {
        var pts = [];
        var step = Math.max(1, Math.round(5 / tr.DS));
        var minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
        for (var i = 0; i < tr.N; i += step) {
          var x = tr.px[i], z = tr.pz[i];
          pts.push({ x: x, z: z, c: Math.abs(tr.k[i]), hp: 0 });
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
        }
        // 헤어핀 구간 표시(미니맵 빨간 강조)
        var hcs = tr.corners || [];
        for (var hci = 0; hci < hcs.length; hci++) {
          if (!hcs[hci].hairpin) continue;
          for (var hpi = 0; hpi < pts.length; hpi++) {
            var hps = hpi * step * tr.DS;
            if (hps >= hcs[hci].s0 && hps <= hcs[hci].s0 + hcs[hci].len) pts[hpi].hp = 1;
          }
        }
        var MW = mmCv.width, MH = mmCv.height, pad = 20;
        var w = Math.max(1, maxX - minX), h = Math.max(1, maxZ - minZ);
        var scale = Math.min((MW - pad * 2) / w, (MH - pad * 2) / h);
        mmTf = { scale: scale, cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2, w: MW, h: MH, pts: pts };
      }
      function drawMinimap() {
        if (!track || !mmTf) return;
        var st = state;
        var g = mmCtx, MW = mmTf.w, MH = mmTf.h;
        g.clearRect(0, 0, MW, MH);
        function mx(x) { return MW / 2 + (x - mmTf.cx) * mmTf.scale; }
        function mz(z) { return MH / 2 + (z - mmTf.cz) * mmTf.scale; }
        var pts = mmTf.pts, n = pts.length, i;
        g.lineJoin = 'round'; g.lineCap = 'round';
        g.beginPath();
        g.moveTo(mx(pts[0].x), mz(pts[0].z));
        for (i = 1; i < n; i++) g.lineTo(mx(pts[i].x), mz(pts[i].z));
        g.closePath();
        g.strokeStyle = 'rgba(6,10,30,.92)'; g.lineWidth = 19; g.stroke();
        g.strokeStyle = '#cfe0ff'; g.lineWidth = 10; g.stroke();
        // 급커브·헤어핀 구간 색 강조 + rc6: 완만한 스위퍼는 청록으로 살짝 표시
        var kTh = 0.019 / (track.rs || 1);
        var kSw = 0.0082 / (track.rs || 1);
        for (i = 0; i < n; i++) {
          var a = pts[i], b = pts[(i + 1) % n];
          if (a.c > kTh || b.c > kTh) {
            g.beginPath(); g.moveTo(mx(a.x), mz(a.z)); g.lineTo(mx(b.x), mz(b.z));
            g.strokeStyle = (a.hp || b.hp) ? '#ff3b5c' : '#ffa53d';
            g.lineWidth = 11; g.stroke();
          } else if (a.c > kSw || b.c > kSw) {
            g.beginPath(); g.moveTo(mx(a.x), mz(a.z)); g.lineTo(mx(b.x), mz(b.z));
            g.strokeStyle = '#58d0ff';
            g.lineWidth = 11; g.stroke();
          }
        }
        // 출발/결승 마커
        var s0x = mx(track.px[0]), s0z = mz(track.pz[0]);
        g.fillStyle = '#ffffff'; g.beginPath(); g.arc(s0x, s0z, 8, 0, TAU); g.fill();
        g.fillStyle = '#14162a'; g.beginPath(); g.arc(s0x, s0z, 3.8, 0, TAU); g.fill();
        // 체크포인트 게이트
        if (st.gateSpawned && !st.gatePassed && gateMesh) {
          var gf = trackFrame(track, st.gateS, TF2);
          g.fillStyle = '#22e3ff'; g.beginPath(); g.arc(mx(gf.x), mz(gf.z), 7.5, 0, TAU); g.fill();
          g.lineWidth = 2; g.strokeStyle = 'rgba(6,10,30,.9)'; g.stroke();
        }
        // 라이벌(트래픽) 점
        for (i = 0; i < traffic.length; i++) {
          var tc = traffic[i];
          if (Math.abs(wrapD(tc.s - st.s, track.L)) > 320) continue;
          var tf = trackFrame(track, tc.s, TF1);
          var rx2 = mx(tf.x + tf.rx * tc.x), rz2 = mz(tf.z + tf.rz * tc.x);
          g.fillStyle = tc.truck ? '#ffb020' : '#7df3ff';
          g.beginPath(); g.arc(rx2, rz2, 6, 0, TAU); g.fill();
          g.lineWidth = 1.8; g.strokeStyle = 'rgba(6,10,30,.9)'; g.stroke();
        }
        // 플레이어 화살표
        var pf = trackFrame(track, st.s, TF0);
        var ppx = mx(pf.x + pf.rx * st.carX), ppz = mz(pf.z + pf.rz * st.carX);
        g.save();
        g.translate(ppx, ppz);
        g.rotate(Math.atan2(pf.fz, pf.fx));
        g.beginPath();
        g.moveTo(16, 0); g.lineTo(-10, -10); g.lineTo(-5, 0); g.lineTo(-10, 10);
        g.closePath();
        g.fillStyle = '#ff3b5c'; g.fill();
        g.lineWidth = 2.6; g.strokeStyle = '#ffffff'; g.stroke();
        g.restore();
        // 다음 코너 표시
        var ci = cornerInfo();
        if (ci && track.corners.length) {
          var cpx = mx(track.px[Math.round(ci.c.s0 / track.DS) % track.N]), cpz = mz(track.pz[Math.round(ci.c.s0 / track.DS) % track.N]);
          g.beginPath(); g.arc(cpx, cpz, 10, 0, TAU);
          g.strokeStyle = ci.c.hairpin ? '#ff5c7a' : '#ffd21f'; g.lineWidth = 4; g.stroke();
        }
      }

      /* ── 상태 ─────────────────────────────────── */
      var storedBest = Number(Arcade.storage.get(BEST_KEY, 0)) || 0;
      var storedDiff = String(Arcade.storage.get(DIFF_KEY, 'easy') || 'easy');
      if (!RC_DIFFS[storedDiff]) storedDiff = 'easy';
      var diffKey = storedDiff;
      var state = null;
      var keys = {};
      var ac = new AbortController();
      var destroyed = false;
      var rafId = 0;
      var lastTs = 0;
      var dragging = false, dragX = 0;
      var traffic = [];
      var pickups = [];
      var fx = K.makeParticles(scene, { max: 340 });
      var frameCount = 0, fpsAcc = 60;
      var lastTurnKey = '';

      var car = makePlayerCar();
      car.rotation.order = 'YXZ';
      scene.add(car);

      function newState() {
        var D0 = RC_DIFFS[diffKey] || RC_DIFFS.easy;
        return {
          status: 'playing', time: 0,
          score: 0, best: storedBest, bonus: 0,
          stage: 1, dist: 0, goal: 700, s: 0,
          speed: 42, targetSpeed: 42, steer: 0, carX: 0,
          hearts: 3, fuel: 100, boost: 45, boosting: false, braking: false,
          timeLeft: 30, crashCd: 0, banner: null, bannerT: 0, clearT: 0,
          gate: null, gateSpawned: false, gatePassed: false, gateS: 0,
          driftT: 0, driftVis: 0, driftSide: 1, driftOk: true, driftCount: 0, driftCool: 0,
          turboT: 0, smokeT: 0, wallSparkT: 0,
          kNow: 0, hNow: 0, drifting: false,
          diff: diffKey, wallPad: D0.wallPad, wallGrace: 0, grazeMsgT: 0, wallCount: 0, crashCount: 0
        };
      }

      function banner(text, kind, dur) {
        state.banner = { text: text, kind: kind || '', dur: dur || 1.8 };
        state.bannerT = 0;
        bannerEl.textContent = text;
        bannerEl.className = 'rc-banner show ' + (kind || '');
      }
      function hideBanner() { bannerEl.className = 'rc-banner'; }

      var sunDiscMats = {}, groundMats = {};
      function applyTheme(idx) {
        var th = THEMES[idx % THEMES.length];
        themeIdx = idx % THEMES.length;
        skyMat.map = K.skyTexture(th.sky);
        skyMat.map.needsUpdate = true;
        scene.fog.color.setHex(th.fog);
        scene.background.setHex(th.fog);
        if (!groundMats[th.name]) groundMats[th.name] = new THREE.MeshBasicMaterial({ color: th.grass });
        ground.material = groundMats[th.name];
        ground.position.y = -2.35;
        hemi.color.setHex(th.hemi[0]);
        hemi.groundColor.setHex(th.hemi[1]);
        hemi.intensity = th.hemi[2];
        sun.color.setHex(th.sunCol);
        sun.intensity = th.sunInt;
        sun.position.set(th.sunPos[0], th.sunPos[1], th.sunPos[2]);
        if (!sunDiscMats[th.name]) sunDiscMats[th.name] = new THREE.MeshBasicMaterial({ color: th.sunDisc, fog: false });
        sunDisc.material = sunDiscMats[th.name];
        for (var h = 0; h < hills.children.length; h++) hills.children[h].material = K.mat(th.mountain, { flat: true, rough: 1 });
        stars.visible = !!th.stars;
        sunDisc.visible = !th.stars;
      }

      function laneX(lane) { return -ROAD_W / 2 + ROAD_W * (lane + 0.5) / LANES; }

      function spawnTrafficAt(s) {
        var L = track.L;
        var Dt = RC_DIFFS[state.diff] || RC_DIFFS.easy;
        var lane = Math.floor(rand(0, LANES));
        var isTruck = Math.random() < 0.24;
        var colors = [0x3f8cff, 0xffb020, 0x34d399, 0xa78bfa, 0xff6a3d, 0xe6e9f2];
        var m = isTruck ? makeTruck(colors[Math.floor(rand(0, colors.length))]) : makeTrafficCar(colors[Math.floor(rand(0, colors.length))]);
        m.rotation.order = 'YXZ';
        scene.add(m);
        var tr = { mesh: m, lane: lane, x: laneX(lane), s: ((s % L) + L) % L, speed: rand(16, 26) * 1.12 * Dt.trafficSpd, truck: isTruck, w: isTruck ? 1.2 : 0.95 };
        traffic.push(tr);
        return tr;
      }

      function spawnPickupAt(s) {
        var L = track.L;
        var roll = Math.random();
        var kind = roll < 0.45 ? 'fuel' : roll < 0.8 ? 'boost' : 'repair';
        var m = makePickup(kind);
        var lane = Math.floor(rand(0, LANES));
        scene.add(m);
        pickups.push({ mesh: m, kind: kind, x: laneX(lane), s: ((s % L) + L) % L, t: 0 });
      }

      function spawnGate(aheadS) {
        var L = track.L;
        var gs = ((state.s + aheadS) % L + L) % L;
        var gf = trackFrame(track, gs, TF0);
        var m = makeGate();
        m.position.set(gf.x, gf.y, gf.z);
        m.rotation.y = gf.h;
        scene.add(m);
        gateMesh = m;
        state.gateSpawned = true;
        state.gateS = gs;
        state.gatePassed = false;
      }

      function resetStage(n) {
        var D = RC_DIFFS[state.diff] || RC_DIFFS.easy;
        state.stage = n;
        var wantGoal = 700 + (n - 1) * 320;
        state.goal = wantGoal;
        state.dist = 0;
        state.s = 0;
        state.timeLeft = 30 + Math.min(12, n * 1.5);   // buildCourse 뒤 실제 트랙 길이에 맞춰 다시 계산
        state.fuel = 100;
        state.boost = 45;
        state.hearts = 3;
        state.carX = 0;
        state.bonus = 0;
        state.speed = state.targetSpeed = (40 + n * 3) * RC_SPD * D.spdMul;
        state.status = 'playing';
        state.clearT = 0;
        state.crashCd = 0;
        state.wallPad = D.wallPad; state.wallGrace = 0; state.grazeMsgT = 0;
        state.driftT = 0; state.driftVis = 0; state.driftCount = 0; state.driftOk = true; state.driftCool = 0;
        state.turboT = 0; state.drifting = false; state.driftSide = 1;
        state.gateSpawned = false; state.gatePassed = false; state.gateS = 0;
        sfxBoostOn = false;
        RCBOOST.stop();
        applyTheme(n - 1);
        buildCourse(n, wantGoal);
        // 2026-12-27 rc5: 완만해진 곡선은 최소 길이가 조금 길어짐 → 실제 한 바퀴 길이에 맞춰 목표 거리·제한 시간 보정
        state.goal = Math.round(track.L * 0.6);
        state.timeLeft = Math.round((30 + Math.min(12, n * 1.5)) * Math.max(1, state.goal / wantGoal) + D.timeAdd);
        prepMinimap(track);
        if (gateMesh) { scene.remove(gateMesh); gateMesh = null; }
        // 트래픽 초기화 (난이도 trafficMul: 초급은 듬성듬성)
        for (var i = 0; i < traffic.length; i++) scene.remove(traffic[i].mesh);
        traffic.length = 0;
        var count = Math.max(4, Math.round(Math.min(14, 5 + n * 2) * D.trafficMul));
        for (var t = 0; t < count; t++) spawnTrafficAt(46 + t * rand(24, 42));
        for (var j = 0; j < pickups.length; j++) scene.remove(pickups[j].mesh);
        pickups.length = 0;
        var pcount = D.key === 'easy' ? 4 : 3;
        for (var p = 0; p < pcount; p++) spawnPickupAt(84 + p * 62);
        lastTurnKey = '';
        banner('STAGE ' + n + ' · ' + RC_LAYOUTS[(n - 1) % RC_LAYOUTS.length].ko, 'stage', 2.0);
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
        state.bonus += bonus;
        state.score += bonus;
        banner('STAGE ' + state.stage + ' CLEAR!', 'clear', 2.6);
        for (var i = 0; i < 6; i++) fx.burst(rand(-4, 4), rand(1, 3), rand(-10, -2), i % 2 ? 0xffe27a : 0x7df3ff, 10, 8, { gravity: 3 });
      }

      function crash() {
        if (state.crashCd > 0) return;
        var D = RC_DIFFS[state.diff] || RC_DIFFS.easy;
        SND.play('crash');
        state.crashCd = 0.9;
        state.hearts--;
        var pen = 1.5 * D.crashMul;                      // rc4 −2초 → 난이도별 완화
        state.timeLeft = Math.max(0.2, state.timeLeft - pen);
        state.speed = Math.max(18, state.speed * 0.68);   // rc4 0.55 → 0.68
        state.driftT = 0; state.driftCool = 0.5;
        state.wallGrace = Math.max(state.wallGrace, D.grace);   // 충돌 직후 벽으로 밀려도 바로 또 다치지 않게
        state.crashCount++;
        var f = trackFrame(track, state.s, TF0);
        fx.burst(f.x + f.rx * state.carX, f.y + 1.2, f.z + f.rz * state.carX, 0xff8a4d, 8, 7, { gravity: 6, spreadZ: 1 });
        fx.burst(f.x + f.rx * state.carX, f.y + 1.0, f.z + f.rz * state.carX, 0xffe27a, 8, 7, { gravity: 6, spreadZ: 1 });
        banner('충돌! −' + (Math.round(pen * 10) / 10) + '초', 'warn', 0.9);
        if (state.hearts <= 0) gameOver('충돌이 너무 많았습니다');
      }

      /* 가드레일 접촉. rc5: 약하게 스치면(grazeV 이하) 하트 손실 없이 스파크·약감속만,
         세게 박았을 때만 보호 횟수(wallPad) → 없으면 하트 −1. 충돌 후 grace 동안은 추가 피해 면제. */
      function wallHit(side, pushV) {
        var st = state, D = RC_DIFFS[st.diff] || RC_DIFFS.easy;
        var heavy = pushV > D.grazeV;
        if (!heavy) {
          // 스침: 하트·보호 횟수 손실 없이 스파크·약감속만 (배너는 1.2초에 한 번)
          if (st.grazeMsgT <= 0) {
            st.grazeMsgT = 1.2;
            banner('💨 가드레일 스침!', 'warn', 0.6);
          }
          return;
        }
        if (st.crashCd > 0 || st.wallGrace > 0) return;
        var baseNow = (40 + st.stage * 3.2) * RC_SPD * D.spdMul;
        if (st.wallPad > 0) {
          // 보호 횟수 소진: 하트는 지키고 속도만 조금 잃는다
          st.wallPad--;
          st.crashCd = 0.7;
          st.wallGrace = D.grace;
          st.speed = Math.max(baseNow * 0.72, st.speed * 0.86);
          st.driftT = 0; st.driftCool = 0.35;
          st.wallCount++;
          SND.play('crash');
          banner('🛡 가드레일 보호! (버팀 ' + st.wallPad + '회 남음)', 'warn', 1.0);
          return;
        }
        SND.play('crash');
        st.crashCd = 1.0;
        st.hearts--;
        st.timeLeft = Math.max(0.2, st.timeLeft - 1.0);   // rc4 −1.5초 → −1.0초
        st.speed = Math.max(baseNow * 0.68, st.speed * 0.78);   // rc4 ×0.62 → ×0.78
        st.driftT = 0; st.driftCool = 0.5;
        st.wallGrace = D.grace;
        st.wallCount++;
        banner('⚠️ 가드레일 충돌! −1초', 'warn', 0.9);
        if (st.hearts <= 0) gameOver('가드레일 충돌이 너무 많았습니다');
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
        state.carX = clamp(state.carX + dx, -ROAD_W / 2 + 1.25, ROAD_W / 2 - 1.25);
      }, { signal: ac.signal });
      var endDrag = function () { dragging = false; };
      canvas.addEventListener('pointerup', endDrag, { signal: ac.signal });
      canvas.addEventListener('pointercancel', endDrag, { signal: ac.signal });
      retryBtn.addEventListener('click', function () { restart(); retryBtn.blur(); }, { signal: ac.signal });
      // rc5: 난이도 버튼 — 누르면 그 난이도로 스테이지 1부터 새로 출발 (선택은 저장)
      diffBtns.forEach(function (b) {
        b.addEventListener('click', function () {
          var kd = b.getAttribute('data-diff');
          if (!RC_DIFFS[kd] || kd === diffKey) { b.blur(); return; }
          diffKey = kd;
          try { Arcade.storage.set(DIFF_KEY, kd); } catch (e) {}
          refreshDiffBtns();
          restart();
          b.blur();
        }, { signal: ac.signal });
      });
      refreshDiffBtns();

      /* ── 업데이트 ─────────────────────────────── */
      function update(dt) {
        var st = state, trk = track, L = trk.L;
        var f = trackFrame(trk, st.s, TF0);
        var k = f.k;
        st.kNow = k; st.hNow = f.h;

        // 조향
        var steerIn = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        st.steer = K.lerp(st.steer, steerIn, 1 - Math.pow(0.0005, dt));
        var D = RC_DIFFS[st.diff] || RC_DIFFS.easy;
        var rsNow = trk.rs || 1;
        var lateral = 9.5 * (ROAD_W / 14) * (st.speed / 42);   // rc5: 넓어진 5차선에 맞춰 횡이동 거리도 비례
        // 원심력: 좌회전(k>0)이면 바깥(오른쪽, +carX)으로 밀린다 (rc5: 기본 계수↓ + 난이도 배율)
        var cent = k * st.speed * st.speed * CENT_BASE * D.centMul;
        var base = (40 + st.stage * 3.2) * RC_SPD * D.spdMul;
        var speedRatio = st.speed / base;

        // 드리프트: 급커브·헤어핀에서 속도를 유지한 채 코너 안쪽으로 꺾으면 슬라이드
        var cornerSteer = k > 0 ? -1 : 1;
        var inCorner = Math.abs(k) > (0.018 / rsNow) && speedRatio > 0.66;
        var steeringIn = inCorner && (st.steer * cornerSteer > 0.3);
        if (st.driftCool > 0) st.driftCool -= dt;
        var drifting = steeringIn && st.driftCool <= 0;
        if (drifting && !st.drifting) {
          st.driftT = 0.0001;
          st.driftSide = cornerSteer;
          SND.play('shield');
        }
        if (drifting) {
          st.driftT += dt;
          st.bonus += 45 * dt;
          // 타이어 스모크 + 스파크
          st.smokeT -= dt;
          if (st.smokeT <= 0) {
            st.smokeT = 0.03;
            for (var wsi = 0; wsi < 2; wsi++) {
              var woff = wsi ? 0.92 : -0.92;
              var sx = f.x + f.rx * (st.carX + woff) - f.fx * 1.55 + rand(-0.2, 0.2);
              var sz = f.z + f.rz * (st.carX + woff) - f.fz * 1.55 + rand(-0.2, 0.2);
              fx.burst(sx, f.y + 0.22, sz, wsi ? 0xeef2fa : 0xd3dcec, 1, 2.4, { gravity: -0.7, min: 0.14, max: 0.34, life: 0.55, spreadZ: 0.6 });
            }
            if (Math.random() < 0.55) {
              var spx = f.x + f.rx * (st.carX - st.driftSide * 0.9) - f.fx * 1.4;
              var spz = f.z + f.rz * (st.carX - st.driftSide * 0.9) - f.fz * 1.4;
              fx.burst(spx, f.y + 0.18, spz, 0xffc83d, 1, 5.5, { gravity: 8, min: 0.1, max: 0.22, life: 0.4, spreadZ: 0.8 });
            }
          }
        } else if (st.driftT > 0) {
          // 드리프트 종료 → 충분히 길게 유지했으면 미니 터보!
          if (st.driftT >= 0.42) {
            var gain = Math.min(36, 10 + st.driftT * 24);
            st.boost = Math.min(100, st.boost + gain);
            st.turboT = 1.15;
            st.driftCount++;
            st.bonus += 120 + Math.floor(st.driftT * 240);
            banner('🌀 드리프트! 미니 터보 ⚡+' + Math.round(gain), 'drift', 1.15);
            SND.play('boost');
            for (var tb = 0; tb < 2; tb++) {
              var ex = f.x + f.rx * (st.carX + (tb ? 0.5 : -0.5)) - f.fx * 2.2;
              var ez = f.z + f.rz * (st.carX + (tb ? 0.5 : -0.5)) - f.fz * 2.2;
              fx.burst(ex, f.y + 0.35, ez, tb ? 0x7df3ff : 0xffe27a, 6, 5, { gravity: 0, min: 0.12, max: 0.3, life: 0.5, spreadZ: 0.6 });
            }
          }
          st.driftT = 0;
        }
        st.drifting = drifting;
        st.driftVis = K.lerp(st.driftVis, drifting ? 1 : 0, 1 - Math.pow(0.001, dt));

        // 속도
        st.boosting = !!keys.boost && st.boost > 1 && !keys.brake;
        var boostSfx = st.boosting && st.boost > 5;
        if (boostSfx && !sfxBoostOn) RCBOOST.ignite();
        sfxBoostOn = boostSfx;
        st.braking = !!keys.brake;
        if (st.braking) st.targetSpeed = base * 0.6;
        else if (st.boosting) st.targetSpeed = base * 1.55;
        else if (st.turboT > 0) st.targetSpeed = base * 1.34;
        else st.targetSpeed = base;
        st.speed = K.lerp(st.speed, st.targetSpeed, 1 - Math.pow(0.045, dt));   // rc5: 가속 응답 0.08 → 0.045 (더 빠릿하게)
        if (drifting) st.speed = Math.max(base * 0.7, st.speed - 4.5 * dt);
        if (st.turboT > 0) st.turboT -= dt;

        if (st.boosting) {
          st.boost = Math.max(0, st.boost - 26 * dt);
          if (st.boost <= 0) st.boosting = false;
        } else {
          st.boost = Math.min(100, st.boost + 8 * dt);
        }

        // 진행 · 횡이동 · 벽 충돌
        var vx = st.steer * lateral + cent;   // cent: 좌회전(k>0)이면 바깥(오른쪽)으로 미는 원심 가속
        st.s += st.speed * dt;
        st.dist = Math.min(st.goal, st.s * 0.6);
        st.carX += vx * dt;
        var lim = ROAD_W / 2 - 1.25;
        var atWall = 0, pushV = 0;
        if (st.carX > lim) { st.carX = lim; if (vx > 0.6) { atWall = 1; pushV = vx; } }
        else if (st.carX < -lim) { st.carX = -lim; if (vx < -0.6) { atWall = -1; pushV = -vx; } }
        if (atWall) {
          // rc5: 벽에 쓸릴 때 감속·하트 피해 완화 (rc4 −22/초·바닥 0.5 → −11/초·바닥 0.66)
          st.speed = Math.max(base * 0.66, st.speed - 11 * dt);
          st.wallSparkT -= dt;
          if (st.wallSparkT <= 0) {
            st.wallSparkT = 0.03;
            var wxs = f.x + f.rx * (st.carX + atWall * 1.05), wzs = f.z + f.rz * (st.carX + atWall * 1.05);
            fx.burst(wxs, f.y + 0.45, wzs, Math.random() < 0.5 ? 0xffd21f : 0xff8a3d, 2, 5, { gravity: 8, min: 0.1, max: 0.24, life: 0.35, spreadZ: 0.8 });
          }
          wallHit(atWall, pushV);
          if (st.status === 'over') return;
        }
        st.score = Math.floor(st.dist) * 10 + Math.floor(st.boost) + st.hearts * 50 + (st.stage - 1) * 500 + Math.floor(st.bonus);

        // 연료 · 시간 (rc5: 난이도 fuelMul만큼 연료 소모 완화)
        st.fuel = Math.max(0, st.fuel - (st.boosting ? 7.5 : 5.2) * D.fuelMul * dt);
        st.timeLeft -= dt;
        if (st.fuel <= 0) {
          st.speed = K.lerp(st.speed, 12, 1 - Math.pow(0.2, dt));
          if (!st.fuelWarned) { st.fuelWarned = true; banner('연료 없음!', 'warn', 1.2); }
        } else if (st.fuel > 5) st.fuelWarned = false;
        if (st.timeLeft <= 0) { gameOver('제한 시간 초과'); return; }
        if (st.crashCd > 0) st.crashCd -= dt;
        if (st.wallGrace > 0) st.wallGrace -= dt;
        if (st.grazeMsgT > 0) st.grazeMsgT -= dt;

        // 트래픽 (트랙을 따라 달리는 라이벌)
        for (var i = 0; i < traffic.length; i++) {
          var tc = traffic[i];
          tc.s += tc.speed * dt; if (tc.s >= L) tc.s -= L;
          var ds = wrapD(tc.s - st.s, L);
          if (ds < -18) {
            var ns = st.s + rand(150, 250);
            for (var tries = 0; tries < 4; tries++) {
              var nf = trackFrame(trk, ns, TF1);
              if (Math.abs(nf.k) < 0.03 / rsNow) break;
              ns += 30;
            }
            tc.s = ((ns % L) + L) % L;
            tc.lane = Math.floor(rand(0, LANES));
            tc.x = laneX(tc.lane);
            tc.speed = rand(16, 28) * 1.12 * D.trafficSpd;
            ds = wrapD(tc.s - st.s, L);
          }
          var tf = trackFrame(trk, tc.s, TF1);
          tc.mesh.position.set(tf.x + tf.rx * tc.x, tf.y, tf.z + tf.rz * tc.x);
          tc.mesh.rotation.y = tf.h;
          tc.mesh.visible = Math.abs(ds) < 300;
          if (Math.abs(ds) < (tc.truck ? 4.4 : 2.6) && Math.abs(tc.x - st.carX) < (tc.w + 0.95)) {
            crash();
            if (st.status === 'over') return;
          }
        }

        // 아이템
        for (var p = pickups.length - 1; p >= 0; p--) {
          var pu = pickups[p];
          pu.t += dt;
          var pds = wrapD(pu.s - st.s, L);
          if (pds < -16) {
            pu.s = ((st.s + rand(120, 240)) % L + L) % L;
            pu.x = laneX(Math.floor(rand(0, LANES)));
            continue;
          }
          if (pds > 250) { pu.mesh.visible = false; continue; }
          pu.mesh.visible = true;
          var pf = trackFrame(trk, pu.s, TF2);
          pu.mesh.position.set(pf.x + pf.rx * pu.x, pf.y + Math.sin(pu.t * 3) * 0.18, pf.z + pf.rz * pu.x);
          pu.mesh.rotation.y = pf.h + pu.t * 2;
          pu.mesh.userData.ring.rotation.z += dt * 3;
          if (pu.mesh.userData.label) pu.mesh.userData.label.position.y = 3.15 + Math.sin(pu.t * 4) * 0.09;
          if (Math.abs(pds) < 2.6 && Math.abs(pu.x - st.carX) < 1.8) {
            SND.play('pickup');
            if (pu.kind === 'fuel') {
              st.fuel = Math.min(100, st.fuel + 45);
              st.timeLeft += 3;
              st.bonus += 200;
              banner('⛽ 연료 +45 · 시간 +3초', 'pick', 0.9);
            } else if (pu.kind === 'boost') {
              st.boost = Math.min(100, st.boost + 40);
              st.bonus += 150;
              banner('⚡ 부스트 충전!', 'pick', 0.9);
            } else {
              if (st.hearts < 3) { st.hearts = Math.min(3, st.hearts + 1); banner('❤️ 회복! 하트 +1', 'pick', 0.9); }
              else { st.bonus += 200; banner('❤️ 회복 아이템! 보너스 +200', 'pick', 0.9); }
              st.bonus += 100;
            }
            fx.burst(pu.mesh.position.x, pu.mesh.position.y + 1.2, pu.mesh.position.z, pu.kind === 'fuel' ? 0xff6b7d : pu.kind === 'boost' ? 0x7df3ff : 0xff8fb3, 10, 6, { gravity: 3, spreadZ: 1 });
            scene.remove(pu.mesh);
            pickups.splice(p, 1);
            spawnPickupAt(st.s + rand(150, 260));
            continue;
          }
        }

        // 체크포인트 게이트: 골까지 210m 남았을 때 220m 앞에 등장
        var leftDisp = st.goal - st.dist;
        if (!st.gateSpawned && leftDisp < 210) {
          spawnGate(220);
          banner('체크포인트!', 'gate', 1.2);
        }
        if (st.gateSpawned && !st.gatePassed && gateMesh) {
          var gds = wrapD(st.gateS - st.s, L);
          gateMesh.userData.glow.material.opacity = 0.1 + 0.06 * Math.sin(st.time * 4);
          if (gds <= 0.5) {
            st.timeLeft += 5;
            st.bonus += 300;
            banner('체크포인트 통과! 시간 +5초', 'pick', 1.2);
            SND.play('pickup');
            scene.remove(gateMesh); gateMesh = null;
            st.gatePassed = true;
          }
        }

        // 목표 도달
        if (st.s >= L) { st.s = L; st.dist = st.goal; stageClear(); return; }

        fx.update(dt);
      }

      function poseCar(dt) {
        var st = state, trk = track;
        if (!trk) return;
        var f = trackFrame(trk, st.s, TF0);
        var fa = trackFrame(trk, st.s + 2.6, TF1);
        var fb = trackFrame(trk, st.s - 2.6, TF2);
        var slope = (fa.y - fb.y) / 5.2;
        var curX = f.x + f.rx * st.carX, curZ = f.z + f.rz * st.carX;
        var yawOff = -st.steer * 0.10 * (0.5 + 0.5 * Math.min(1, st.speed / 45)) - st.driftVis * st.driftSide * 0.36;
        car.position.set(curX, f.y + Math.sin(st.time * 18) * 0.012 * (st.speed / 40), curZ);
        car.rotation.y = f.h + yawOff;
        car.rotation.x = Math.atan(slope) + (st.boosting ? -0.018 : 0);
        car.rotation.z = K.lerp(car.rotation.z, -st.steer * 0.13 - st.driftVis * st.driftSide * 0.10 - f.k * st.speed * 0.035, 0.2);
        for (var i = 0; i < car.userData.wheels.length; i++) {
          car.userData.wheels[i].rotation.x += st.speed * dt * 1.3;
        }
        var showFlame = st.boosting || st.turboT > 0;
        for (var fl = 0; fl < car.userData.flames.length; fl++) {
          var flame = car.userData.flames[fl];
          flame.visible = showFlame;
          if (showFlame) {
            flame.scale.set(1, 1 + Math.random() * 0.6, 1);
            flame.material = K.mat(Math.random() > 0.4 ? 0x7df3ff : 0xffe27a, { basic: true, opacity: 0.9 });
          }
        }
        // 카메라: 차 바로 뒤(차의 진행 방향 기준)에서 도로 곡선을 따라가고, 곡률·드리프트에 맞춰 살짝 기울인다
        var lf = trackFrame(trk, st.s + 5.5, TF2);
        var camX = curX - f.fx * 8.3 + f.rx * (st.carX * 0.16);
        var camZ = curZ - f.fz * 8.3 + f.rz * (st.carX * 0.16);
        var camY = f.y + 3.45 + Math.min(1.2, st.speed * 0.008);
        var lookX = lf.x + lf.rx * (st.carX * 0.6);
        var lookZ = lf.z + lf.rz * (st.carX * 0.6);
        var lookY = lf.y + 1.15;
        var ddx = lookX - camX, ddz = lookZ - camZ;
        var dl = Math.sqrt(ddx * ddx + ddz * ddz) || 1;
        var nfx = ddx / dl, nfz = ddz / dl;
        var roll = clamp(f.k * st.speed * 0.035 + st.driftVis * st.driftSide * 0.055 + st.steer * 0.018, -0.085, 0.085);
        var sr = Math.sin(roll), cr = Math.cos(roll);
        // rc5: 속도감 — 부스트·미니 터보·고속에서 시야각이 살짝 넒어졌다 돌아온다
        var fovT = 63 + (st.boosting ? 6 : st.turboT > 0 ? 5 : (st.speed > 52 ? 2.5 : 0));
        if (Math.abs(camera.fov - fovT) > 0.05) {
          camera.fov = K.lerp(camera.fov, fovT, 0.12);
          camera.updateProjectionMatrix();
        }
        camera.position.set(camX, camY, camZ);
        camera.up.set(-nfz * sr, cr, nfx * sr);
        camera.lookAt(lookX, lookY, lookZ);
        // 배경(하늘·해·별·산)을 진행 방향에 맞춰 회전 → 커브·U턴에서 배경이 함께 돈다
        var bf = trackFrame(trk, st.s + 4, TF3);
        bgRot.position.set(camX, 0, camZ);
        bgRot.rotation.y = bf.h;
        // 가로등·야자수·표지판은 시야(안개) 근처만 그린다 (그리기 호출 절약)
        for (var pi = 0; pi < props.length; pi++) {
          var pr = props[pi];
          pr.obj.visible = Math.abs(wrapD(pr.s - st.s, trk.L)) < 290;
        }
      }

      /* ── 다음 코너 안내 ───────────────────────── */
      function cornerInfo() {
        if (!track) return null;
        var st = state, cs = track.corners, L = track.L;
        var best = null, inside = null;
        for (var i = 0; i < cs.length; i++) {
          var c = cs[i];
          var dStart = wrapD(c.s0 - st.s, L);
          var dEnd = wrapD(c.s0 + c.len - st.s, L);
          var isIn = dStart <= 0 && dEnd > 0 && (c.len < L * 0.6);
          if (isIn) inside = c;
          else if (dStart > 0 && (!best || dStart < best.d)) best = { c: c, d: dStart };
        }
        if (inside) return { c: inside, dist: 0, inside: true };
        if (best) return { c: best.c, dist: best.d, inside: false };
        return null;
      }
      var turnInfoCache = {};
      function turnDisplay(kind, flips, maxK, rs) {
        var ksc = maxK * (rs || 1);
        var key = kind + '|' + (flips >= 2 ? 1 : 0) + '|' + (ksc > 0.018 ? 1 : 0);
        if (turnInfoCache[key]) return turnInfoCache[key];
        var ico, lbl;
        if (kind === 'hairpinL') { ico = '↺'; lbl = '좌 U-TURN'; }
        else if (kind === 'hairpinR') { ico = '↻'; lbl = '우 U-TURN'; }
        else if (kind === 'cornerL') { ico = '◀'; lbl = '급좌커브'; }
        else if (kind === 'cornerR') { ico = '▶'; lbl = '급우커브'; }
        else if (kind === 'sweepL') { ico = '◀'; lbl = '완만 좌커브'; }
        else if (kind === 'sweepR') { ico = '▶'; lbl = '완만 우커브'; }
        else { ico = 'S'; lbl = (flips >= 2 && ksc > 0.018) ? '시케인' : 'S자 커브'; }
        turnInfoCache[key] = { ico: ico, lbl: lbl };
        return turnInfoCache[key];
      }

      function updateHud() {
        var st = state;
        scoreEl.textContent = Arcade.fmtNumber(st.score);
        bestEl.textContent = Arcade.fmtNumber(Math.max(storedBest, st.score));
        stageEl.textContent = String(st.stage);
        distEl.textContent = Math.min(st.goal, Math.floor(st.dist)) + '/' + st.goal + 'm';
        heartsEl.textContent = K.heartStr(Math.max(0, st.hearts));
        fuelEl.style.width = Math.max(0, st.fuel) + '%';
        boostEl.style.width = Math.max(0, st.boost) + '%';
        var tmax = 30 + Math.min(12, st.stage * 1.5) + 10;
        timeEl.style.width = clamp((st.timeLeft / tmax) * 100, 0, 100) + '%';
        timeEl.style.background = st.timeLeft < 6 ? 'linear-gradient(90deg,#ff4d6d,#ff3fd8)' : st.timeLeft < 12 ? 'linear-gradient(90deg,#ffc83d,#ff7a3d)' : 'linear-gradient(90deg,#22c55e,#ffc83d 60%,#ff7a1c)';
        speedMini.textContent = Math.round(st.speed * 3.4) + ' km/h';
        timeMini.textContent = '0:' + (st.timeLeft < 10 ? '0' : '') + Math.max(0, Math.floor(st.timeLeft));

        // 다가오는 코너 표지 (◀ ▶ ↺ U-TURN · S자)
        var ci = cornerInfo();
        if (ci) {
          var c2 = ci.c;
          var td = turnDisplay(c2.kind, c2.flips, c2.maxK, track.rs);
          var dM = Math.round(ci.dist * 0.6);
          var distTxt = ci.inside ? '지금!' : dM + 'm';
          var hot = ci.inside || dM <= 55;
          var key = td.ico + '|' + td.lbl + '|' + distTxt + '|' + (hot ? 1 : 0) + '|' + (c2.hairpin ? 1 : 0) + '|' + c2.kind;
          if (key !== lastTurnKey) {
            lastTurnKey = key;
            turnIco.textContent = td.ico;
            turnLbl.textContent = td.lbl;
            turnDist.textContent = distTxt;
            turnEl.className = 'rc-turn' + (c2.hairpin ? ' hairpin' : '') + (c2.kind.indexOf('sweep') === 0 ? ' sweep' : '') + (hot ? ' hot' : '');
            turnEl.setAttribute('data-kind', c2.kind);
          }
        }
        // 드리프트 게이지
        var showDrift = st.driftVis > 0.08 || st.driftT > 0;
        if (showDrift) {
          if (driftEl.className.indexOf('show') < 0) driftEl.className = 'rc-drift show';
          var ready = st.driftT >= 0.42;
          if (ready !== (driftEl.className.indexOf('ready') >= 0)) driftEl.className = 'rc-drift show' + (ready ? ' ready' : '');
          driftFill.style.width = (clamp(st.driftT / 1.2, 0, 1) * 100).toFixed(0) + '%';
          var dtxt = ready ? '미니 터보 준비!' : '드리프트';
          if (driftTxt.textContent !== dtxt) driftTxt.textContent = dtxt;
        } else if (driftEl.className.indexOf('show') >= 0) {
          driftEl.className = 'rc-drift';
        }
      }

      function frame(ts) {
        if (destroyed) return;
        var dt = Math.min(0.05, (ts - lastTs) / 1000 || 0);
        lastTs = ts;
        state.time += dt;
        frameCount++;
        if (dt > 0.0005) fpsAcc += (1 / dt - fpsAcc) * 0.05;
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
        if (ts - mmLast > 66) { mmLast = ts; drawMinimap(); }
        /* BGM: 게임오버가 아니면 연주 유지 · 부스터/고속 주행 시 에너지 상승 */
        var baseSpd = (40 + state.stage * 3.2) * RC_SPD * ((RC_DIFFS[state.diff] || RC_DIFFS.easy).spdMul);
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
        if (gateMesh) { scene.remove(gateMesh); gateMesh = null; }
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
          var ci = cornerInfo();
          return {
            status: state.status, stage: state.stage, speed: +state.speed.toFixed(1), boosting: !!state.boosting,
            boost: +state.boost.toFixed(1), hearts: state.hearts, fuel: +state.fuel.toFixed(1),
            dist: Math.floor(state.dist), goal: state.goal, s: +state.s.toFixed(1),
            carX: +state.carX.toFixed(2), score: state.score, timeLeft: +state.timeLeft.toFixed(1),
            overlayShown: overlay.classList.contains('show'),
            k: +(state.kNow || 0).toFixed(4), heading: +(state.hNow || 0).toFixed(3),
            drifting: !!state.drifting, driftT: +state.driftT.toFixed(2), driftVis: +state.driftVis.toFixed(2),
            turboT: +state.turboT.toFixed(2), driftCount: state.driftCount,
            cornerCount: track ? track.corners.length : 0,
            hairpins: track ? track.corners.filter(function (c) { return c.hairpin; }).length : 0,
            cornerKinds: track ? track.corners.map(function (c) { return c.kind; }) : [],
            nextCorner: ci ? { kind: ci.c.kind, distM: Math.round(ci.dist * 0.6), inside: !!ci.inside } : null,
            turnBadge: { ico: turnIco.textContent, lbl: turnLbl.textContent, dist: turnDist.textContent, hot: turnEl.className.indexOf('hot') >= 0, cls: turnEl.className },
            driftBadge: { shown: driftEl.className.indexOf('show') >= 0, txt: driftTxt.textContent },
            trackLen: track ? +track.L.toFixed(1) : 0, trackMaxK: track ? +track.maxK.toFixed(4) : 0,
            trackMaxY: track ? +track.maxY.toFixed(2) : 0,
            signs: track ? (track.signCount || 0) : 0,
            traffic: traffic.length, pickups: pickups.length,
            frames: frameCount, fps: +fpsAcc.toFixed(1),
            /* 2026-12-27 rc5 추가 진단값 */
            diff: state.diff, wallPad: state.wallPad, wallGrace: +(state.wallGrace || 0).toFixed(2),
            wallCount: state.wallCount, crashCount: state.crashCount,
            lanes: LANES, roadW: ROAD_W,
            baseSpd: +((40 + state.stage * 3.2) * RC_SPD * ((RC_DIFFS[state.diff] || RC_DIFFS.easy).spdMul)).toFixed(2),
            centBase: +((RC_DIFFS[state.diff] || RC_DIFFS.easy).centMul * CENT_BASE).toFixed(4),
            trackRs: track ? +(track.rs || 1).toFixed(2) : 1,
            layout: track ? track.layout : 0, layoutId: track ? track.layoutId : '', layoutKo: track ? track.layoutKo : '', layoutEn: track ? track.layoutEn : '',
            diffBtnSel: (function () { var s = null; diffBtns.forEach(function (b) { if (b.classList.contains('sel')) s = b.getAttribute('data-diff'); }); return s; })(),
            bgm: RCBGM.state(), boostSfx: RCBOOST.state(),
            dgsound: (window.DGSound && window.DGSound.getSettings) ? window.DGSound.getSettings() : null
          };
        },
        corners: function () {
          return track ? track.corners.map(function (c) { return { s0: +c.s0.toFixed(1), len: +c.len.toFixed(1), kind: c.kind, turn: +c.turn.toFixed(1), maxK: +c.maxK.toFixed(4) }; }) : [];
        },
        warp: function (distM) {
          if (!track) return;
          var s = clamp(distM / 0.6, 0, track.L - 1);
          state.s = s; state.dist = Math.min(state.goal, s * 0.6);
          if (state.gateSpawned && wrapD(state.gateS - s, track.L) <= 0.5) {
            state.gatePassed = true;
            if (gateMesh) { scene.remove(gateMesh); gateMesh = null; }
          }
          state.carX = 0;
          state.driftT = 0; state.drifting = false; state.driftVis = 0; state.turboT = 0; state.crashCd = 0;
          for (var i = 0; i < traffic.length; i++) {
            var tc = traffic[i];
            if (Math.abs(wrapD(tc.s - s, track.L)) < 45) tc.s = ((s + 130 + i * 34) % track.L + track.L) % track.L;
          }
          lastTurnKey = '';
        },
        hazards: function () {
          if (!track) return [];
          var L = track.L, out = [];
          for (var i = 0; i < traffic.length; i++) {
            var t2 = traffic[i]; var d = wrapD(t2.s - state.s, L);
            if (d > -7 && d < 95) out.push({ d: +d.toFixed(1), x: +t2.x.toFixed(1) });
          }
          return out;
        },
        perf: function () { return { frames: frameCount, t: (window.performance && performance.now) ? performance.now() : Date.now(), fps: +fpsAcc.toFixed(1) }; },
        /* rc5 테스트용: 코스 형상 이격·배치 확인 */
        geom: function () {
          if (!track) return null;
          var trk = track, step = 2, best = 1e9, bi = 0, bj = 0;
          for (var i = 0; i < trk.N; i += step) for (var j = i + 1; j < trk.N; j += step) {
            var dl = Math.min(j - i, trk.N - (j - i)) * trk.DS; if (dl < 30) continue;
            var dd = Math.hypot(trk.px[j] - trk.px[i], trk.pz[j] - trk.pz[i]);
            if (dd < best) { best = dd; bi = i; bj = j; }
          }
          var minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
          for (var q = 0; q < trk.N; q++) { if (trk.px[q] < minX) minX = trk.px[q]; if (trk.px[q] > maxX) maxX = trk.px[q]; if (trk.pz[q] < minZ) minZ = trk.pz[q]; if (trk.pz[q] > maxZ) maxZ = trk.pz[q]; }
          return { sep: +best.toFixed(1), sepA: +(bi * trk.DS).toFixed(0), sepB: +(bj * trk.DS).toFixed(0), w: +(maxX - minX).toFixed(0), h: +(maxZ - minZ).toFixed(0), L: +trk.L.toFixed(1), N: trk.N, rs: trk.rs, layout: trk.layout, layoutId: trk.layoutId };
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
          for (var c = courseGroup.children.length - 1; c >= 0; c--) {
            var old = courseGroup.children[c];
            courseGroup.remove(old);
            if (old.geometry) old.geometry.dispose();
          }
          if (window.__RC__) { try { delete window.__RC__; } catch (e2) { window.__RC__ = undefined; } }
          renderer.dispose();
        }
      };
    }
  });
})();
