/* 동구 아케이드 — 게임 8: 강아지 썰매 (Three.js 입체 눈밭 러너 · 아담한 강아지) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };
  var THREE = window.THREE;
  var K = window.Kit3D;

  var W = 480, H = 640;
  var BEST_KEY = 'best_sled';
  var TRACK_W = 13;
  var TAU = Math.PI * 2;

  /* ── 2026-12-28 sl3: 곡선 코스 (동구 스피드처럼 좌·우 완만한 커브·S자) ──
     코스 좌표 s(달린 거리, m)를 따라 도로 중심선이 옆으로 휘어지는 함수 f(s).
     스테이지마다 5종 레이아웃을 순환(무한 스테이지 유지)하며, 파도(사인) 합으로
     매끄럽게 이어지는 스위퍼·S자·시케인을 만든다. 최대 기울기 |f'| ≈ 0.45(24°)로 완만. */
  var SLED_LAYOUTS = [
    { id: 'sweep', ko: '완만한 스위퍼', waves: [[8.5, 190, 0.0], [2.4, 92, 0.8]] },
    { id: 'scurve', ko: 'S자 협곡', waves: [[6.0, 120, 0.0], [4.2, 175, 1.1]] },
    { id: 'chicane', ko: '리듬 시케인', waves: [[4.6, 92, 0.0], [3.0, 140, 0.5]] },
    { id: 'twist', ko: '굽이굽이 능선', waves: [[6.6, 160, 0.0], [3.0, 100, 1.6]] },
    { id: 'grand', ko: '그랜드 설원', waves: [[7.5, 220, 0.0], [3.8, 150, 2.0], [1.0, 80, 0.4]] }
  ];
  var WAVES = SLED_LAYOUTS[0].waves;
  var JUMP_V = 10.2, GRAVITY = 20;   // 2026-12-28 sl3: 낮춘 점프 — 이론 최고 10.2²/(2·20) ≈ 2.60m (기존 11.4 → 3.25m, −20%), 60fps 실측 약 2.5m
  function curveAt(s) {
    var x = 0, dx = 0;
    for (var i = 0; i < WAVES.length; i++) {
      var w = WAVES[i], k = TAU / w[1], ph = k * s + w[2];
      x += w[0] * Math.sin(ph);
      dx += w[0] * k * Math.cos(ph);
    }
    return { x: x, dx: dx };
  }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rand(a, b) { return a + Math.random() * (b - a); }

  /* ── 2026-12-24: 강아지 썰매 전용 Web Audio BGM (외부 오디오 파일 없음 · 직접 합성)
     132 BPM 4마디(G–D–Em–C) 루프 — 썰매 종(벨) 멜로디 + 반짝이는 고음 벨 아르페지오 + 통통 튀는 베이스 + 가벼운 킥/스네어/햇 + 징글 노이즈.
     DGSound 음소거·볼륨 설정을 그대로 따르고, 점프하거나 속도가 오르면 반짝임(에너지 레이어)이 살아난다. ── */
  var SBGM = (function () {
    var AC = window.AudioContext || window.webkitAudioContext;
    var BPM = 132, STEP = 60 / BPM / 4, LOOP = 64;
    var ctx = null, bus = null, energyBus = null, bellDelay = null, delayFb = null, delayWet = null;
    var timer = 0, nextTime = 0, stepIdx = 0;
    var unlocked = false, want = false, failed = false;
    var energy = 0, energyTarget = 0;
    var counts = { steps: 0, notes: 0, kicks: 0, snares: 0, hats: 0, jingles: 0, bass: 0, bells: 0 };

    /* G–D–Em–C 4마디: 베이스 루트(미디), 통통 튀는 베이스 패턴(-1=쉼), 드럼 패턴, 종 멜로디·고음 아르페지오 */
    var BASS_ROOT = [43, 38, 40, 36];
    var BASS_PAT = [0, -1, 0, 7, -1, 0, 0, -1, 0, -1, 0, 7, -1, 12, 7, 0];
    var KICK_PAT = [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0];
    var SNARE_PAT = [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0];
    var LEAD_SEQ = [
      [74, 0, 71, 74, 79, 0, 76, 74, 71, 0, 74, 0, 69, 0, 71, 0],
      [74, 0, 78, 81, 79, 0, 78, 76, 74, 0, 69, 0, 74, 0, 76, 0],
      [76, 0, 71, 76, 79, 0, 78, 76, 71, 0, 76, 0, 74, 0, 71, 0],
      [72, 0, 76, 79, 76, 0, 74, 72, 74, 0, 76, 0, 74, 0, 71, 0]
    ];
    var CHORDS = [[67, 71, 74], [66, 69, 74], [64, 67, 71], [60, 64, 67]];
    var ARP_SEQ = [
      [79, 0, 83, 0, 86, 0, 83, 0, 79, 0, 83, 0, 86, 0, 83, 0],
      [78, 0, 81, 0, 86, 0, 81, 0, 78, 0, 81, 0, 86, 0, 81, 0],
      [76, 0, 79, 0, 83, 0, 79, 0, 76, 0, 79, 0, 83, 0, 79, 0],
      [76, 0, 79, 0, 84, 0, 79, 0, 76, 0, 79, 0, 84, 0, 79, 0]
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
        bellDelay = ctx.createDelay(0.8); bellDelay.delayTime.value = STEP * 3;
        delayFb = ctx.createGain(); delayFb.gain.value = 0.22;
        delayWet = ctx.createGain(); delayWet.gain.value = 0.14;
        bellDelay.connect(delayFb); delayFb.connect(bellDelay);
        bellDelay.connect(delayWet); delayWet.connect(bus);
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
        o.frequency.setValueAtTime(150, t);
        o.frequency.exponentialRampToValueAtTime(46, t + 0.11);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.52 * v, t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
        o.connect(g); g.connect(bus);
        o.start(t); o.stop(t + 0.21);
        counts.notes++;
      } catch (e) {}
    }
    function snare(t) {
      counts.snares++;
      noise(bus, t, 0.12, 'bandpass', 1900, 0.9, 0.24);
      tone(bus, t, 'triangle', 210, 150, 0.085, 0.11, 0.004);
    }
    function hat(t, open) {
      counts.hats++;
      noise(bus, t, open ? 0.14 : 0.032, 'highpass', 7400, 0.7, 0.058, 0.002);
    }
    /* 썰매 종 벨: 사인 기본음 + 비화성 배음(2.76×) + 부드러운 삼각파 몸통 */
    function bell(dest, t, hz, dur, peak, echo) {
      counts.bells++;
      try {
        var p = Math.max(0.0002, peak == null ? 0.082 : peak);
        var d = dur || 0.24;
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(hz, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(p, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(g); g.connect(dest); if (echo) g.connect(bellDelay);
        o.start(t); o.stop(t + d + 0.03);
        var o2 = ctx.createOscillator(), g2 = ctx.createGain();
        o2.type = 'sine'; o2.frequency.setValueAtTime(hz * 2.76, t);
        g2.gain.setValueAtTime(0.0001, t);
        g2.gain.exponentialRampToValueAtTime(p * 0.25, t + 0.003);
        g2.gain.exponentialRampToValueAtTime(0.0001, t + d * 0.5);
        o2.connect(g2); g2.connect(dest);
        o2.start(t); o2.stop(t + d * 0.55 + 0.02);
        var o3 = ctx.createOscillator(), g3 = ctx.createGain();
        o3.type = 'triangle'; o3.frequency.setValueAtTime(hz, t);
        g3.gain.setValueAtTime(0.0001, t);
        g3.gain.exponentialRampToValueAtTime(p * 0.32, t + 0.004);
        g3.gain.exponentialRampToValueAtTime(0.0001, t + d * 0.7);
        o3.connect(g3); g3.connect(dest);
        o3.start(t); o3.stop(t + d * 0.75 + 0.02);
        counts.notes += 3;
      } catch (e) {}
    }
    /* 징글: 밴드패스 노이즈 짧은 두 겹 — 작게 흔들리는 썰매 방울 */
    function jingle(t, v) {
      counts.jingles++;
      noise(bus, t, 0.05, 'bandpass', 5600, 2.4, 0.05 * v, 0.002);
      noise(bus, t + 0.012, 0.038, 'highpass', 7800, 0.8, 0.02 * v, 0.002);
    }
    function bass(t, hz, dur) {
      counts.bass++;
      try {
        var o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(hz, t);
        f.type = 'lowpass'; f.Q.value = 4.2;
        var cut = 360 + energy * 720;
        f.frequency.setValueAtTime(cut * 1.8, t);
        f.frequency.exponentialRampToValueAtTime(Math.max(110, cut * 0.55), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.21, t + 0.006);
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
    function stab(t, notes) {
      for (var i = 0; i < notes.length; i++) tone(bus, t, 'triangle', midiHz(notes[i]), 0, 0.1, 0.036, 0.008);
    }
    function sparkle(t, hz) { bell(energyBus, t, hz, 0.14, 0.05, false); }

    function scheduleStep(idx, t) {
      var s = idx % LOOP, bar = Math.floor(s / 16), b = s % 16;
      counts.steps++;
      if (KICK_PAT[b]) kick(t, b === 0 ? 1 : 0.85);
      if (SNARE_PAT[b]) snare(t);
      if (b % 2 === 0) hat(t, false);
      else if (energy > 0.3) noise(energyBus, t, 0.024, 'highpass', 8400, 0.7, 0.04, 0.002);
      if (b === 14 && bar % 2 === 1) { hat(t, true); jingle(t, 1.2); }
      /* 썰매 종 "징글" — 8분 오프비트(홀수 16분)마다 가볍게, 마디 끝은 살짝 크게 */
      if (b % 2 === 1) jingle(t, (b === 7 || b === 15) ? 1.15 : 0.72);
      if (BASS_PAT[b] >= 0) bass(t, midiHz(BASS_ROOT[bar] + BASS_PAT[b]), b === 0 ? 0.2 : 0.15);
      var ln = LEAD_SEQ[bar][b];
      if (ln) bell(bus, t, midiHz(ln), 0.24, 0.082, true);
      if (b === 0 || b === 8) stab(t, CHORDS[bar]);
      var an = ARP_SEQ[bar][b];
      if (an) sparkle(t, midiHz(an));
    }

    function tick() {
      if (!ctx || !bus) return;
      var cfg = readCfg();
      var muted = cfg.mute || cfg.vol <= 0;
      var paused = (window.Arcade && Arcade.isPaused && Arcade.isPaused()) || (typeof document !== 'undefined' && document.hidden);
      var silent = muted || paused;
      var now = ctx.currentTime;
      try {
        var vf = Math.pow(cfg.vol, 1.5);
        bus.gain.setTargetAtTime(silent ? 0 : vf * 0.5 * (1 + energy * 0.1), now, 0.02);
        energyBus.gain.setTargetAtTime(silent ? 0 : Math.max(0, energy) * 0.9, now, 0.04);
      } catch (e) {}
      if (!want || silent) { nextTime = 0; return; }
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
        try { if (bus && ctx) bus.gain.setTargetAtTime(0, ctx.currentTime, 0.05); } catch (e) {}
      }
    }
    function destroy() {
      stopTimer();
      want = false; unlocked = false; nextTime = 0;
      energy = 0; energyTarget = 0;
      if (ctx) { try { ctx.close(); } catch (e) {} }
      ctx = null; bus = null; energyBus = null; bellDelay = null; delayFb = null; delayWet = null;
    }
    function state() {
      var cfg = readCfg();
      return {
        unlocked: unlocked, failed: failed, timer: !!timer, want: want, energy: +energy.toFixed(2),
        ctxState: ctx ? ctx.state : 'none', busGain: bus ? +bus.gain.value.toFixed(4) : 0,
        energyGain: energyBus ? +energyBus.gain.value.toFixed(4) : 0,
        mute: cfg.mute, vol: cfg.vol, steps: counts.steps, notes: counts.notes,
        kicks: counts.kicks, snares: counts.snares, hats: counts.hats, jingles: counts.jingles,
        bass: counts.bass, bells: counts.bells, bpm: BPM
      };
    }
    return { unlock: unlockAudio, update: update, destroy: destroy, state: state };
  })();

  Arcade.register({
    id: 'sled',
    title: '강아지 썰매',
    emoji: '🛷',
    theme: 'sled',
    tags: ['액션', '러너'],
    desc: '입체 눈밭을 달리는 강아지 썰매! 아담해진 강아지와 함께 장애물을 피하고 뼈다귀·선물을 모으세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    controls: '←→/AD 이동 · ↑/W/Space 점프 (모바일: 버튼 또는 드래그)',
    mount: function (root) {
      if (!THREE || !K) {
        root.innerHTML = '<div class="doc"><h1>그래픽을 불러오지 못했어요</h1><p>페이지를 새로고침해 주세요.</p></div>';
        return null;
      }

      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🛷 강아지 썰매</h1>' +
              '<p class="sub">입체 눈밭을 질주! 아담해진 강아지와 함께 눈보라를 뚫어라</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">점수</span><span class="val" id="sl-score">0</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="sl-best">0</span></div>' +
              '<div class="pill"><span class="lbl">스테이지</span><span class="val" id="sl-stage">1</span></div>' +
              '<div class="pill"><span class="lbl">거리</span><span class="val" id="sl-dist">0/380m</span></div>' +
              '<div class="pill"><span class="lbl">하트</span><span class="val sl-hearts" id="sl-hearts">♥♥♥</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="sl-root">' +
            '<div class="sl-stage-wrap">' +
              '<canvas class="sl-canvas" id="sl-canvas" role="img" aria-label="강아지 썰매 게임 화면"></canvas>' +
              '<div class="ac-banner" id="sl-banner" aria-live="polite"></div>' +
              '<div class="rc-hudmini"><span class="rc-mini" id="sl-speedmini">0 km/h</span></div>' +
              '<div class="result-overlay" id="sl-overlay" role="dialog" aria-label="게임 결과">' +
                '<h3 id="sl-ovtitle">GAME OVER</h3>' +
                '<p id="sl-ovsub"></p>' +
                '<div class="new-record" id="sl-newrec" hidden>🏆 새 기록!</div>' +
                '<div class="big" id="sl-ovscore">0</div>' +
                '<div class="ov-actions"><button class="btn primary" type="button" id="sl-retry">다시 도전</button></div>' +
              '</div>' +
            '</div>' +
            '<div class="sl-controls">' +
              '<button class="btn sl-move" type="button" data-k="left" aria-label="왼쪽">◀</button>' +
              '<button class="btn primary sl-jump" type="button" data-k="jump">⬆ 점프</button>' +
              '<button class="btn sl-move" type="button" data-k="right" aria-label="오른쪽">▶</button>' +
            '</div>' +
            '<p class="sl-hint">PC: <span class="kbd">←</span><span class="kbd">→</span> 이동 · <span class="kbd">↑</span>/<span class="kbd">Space</span> 점프 · 모바일: 버튼 또는 화면 드래그</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var canvas = $('sl-canvas');
      var wrap = canvas.parentNode;
      var overlay = $('sl-overlay');
      var ovTitle = $('sl-ovtitle');
      var ovSub = $('sl-ovsub');
      var ovScore = $('sl-ovscore');
      var ovNewRec = $('sl-newrec');
      var retryBtn = $('sl-retry');
      var scoreEl = $('sl-score');
      var bestEl = $('sl-best');
      var stageEl = $('sl-stage');
      var distEl = $('sl-dist');
      var heartsEl = $('sl-hearts');
      var speedMini = $('sl-speedmini');
      var bannerEl = $('sl-banner');

      /* ── 씬 ───────────────────────────────────── */
      var renderer = K.makeRenderer(canvas, { maxDpr: 1.6 });
      renderer.setSize(W, H, false);
      var scene = new THREE.Scene();
      scene.background = new THREE.Color(0x9fc7e8);
      scene.fog = new THREE.Fog(0xdfefff, 55, 165);

      var camera = new THREE.PerspectiveCamera(58, W / H, 0.3, 320);
      camera.position.set(0, 3.4, 6.6);
      camera.lookAt(0, 1.0, -12);

      scene.add(new THREE.HemisphereLight(0xdff0ff, 0x7c96b8, 0.72));
      var sun = new THREE.DirectionalLight(0xfff6e6, 0.85);
      sun.position.set(-24, 32, -30);
      scene.add(sun);
      var fill = new THREE.DirectionalLight(0xbfe4ff, 0.24);
      fill.position.set(18, 12, 20);
      scene.add(fill);

      /* 하늘 */
      var skyMat = new THREE.MeshBasicMaterial({
        map: K.skyTexture([[0, '#5b9fe0'], [0.42, '#9fd0f5'], [0.72, '#dcefff'], [1, '#ffffff']]),
        fog: false, depthWrite: false
      });
      var sky = new THREE.Mesh(new THREE.PlaneGeometry(600, 300), skyMat);
      sky.position.set(0, 46, -220);
      scene.add(sky);
      var sunDisc = new THREE.Mesh(K.sphereGeo(9, 14), K.mat(0xfff7d0, { basic: true }));
      sunDisc.position.set(58, 74, -210);
      scene.add(sunDisc);

      /* 눈밭 · 트랙 */
      var snow = new THREE.Mesh(new THREE.PlaneGeometry(420, 600), K.mat(0xd7e6f8, { rough: 0.95 }));
      snow.rotation.x = -Math.PI / 2;
      snow.position.set(0, 0, -200);
      scene.add(snow);

      /* ── 2026-12-28 sl3: 곡률을 따라 휘어지는 트랙 리본(중앙 트랙 + 좌우 경계선) ──
         카메라 기준 z(+16 ~ −204, 2m 간격)마다 코스 좌표 s = travel − z의
         중심선 offset xc = f(s) − f(travel)과 접선 방향 φ = −atan(f'(s))를 구해
         리본 정점을 매 프레임 다시 채운다. */
      var RIB_NEAR = 16, RIB_FAR = -204, RIB_STEP = 2;
      var RIB_ROWS = Math.round((RIB_NEAR - RIB_FAR) / RIB_STEP) + 1;
      function makeRibbon(lats, color, y) {
        var cols = lats.length;
        var geo = new THREE.BufferGeometry();
        var pos = new Float32Array(RIB_ROWS * cols * 3);
        var nor = new Float32Array(RIB_ROWS * cols * 3);
        for (var n0 = 0; n0 < RIB_ROWS * cols; n0++) nor[n0 * 3 + 1] = 1;
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
        var idx = [];
        for (var r0 = 0; r0 < RIB_ROWS - 1; r0++) {
          for (var c0 = 0; c0 < cols - 1; c0++) {
            var a = r0 * cols + c0, b = a + 1, d = a + cols, e = d + 1;
            idx.push(a, b, d, b, e, d);
          }
        }
        geo.setIndex(idx);
        var m = new THREE.Mesh(geo, K.mat(color, { rough: 1, side: THREE.DoubleSide }));
        m.frustumCulled = false;
        scene.add(m);
        return { mesh: m, geo: geo, pos: pos, lats: lats, cols: cols, y: y };
      }
      var ribbons = [
        makeRibbon([-TRACK_W / 2, TRACK_W / 2], 0xb4cfea, 0.012),
        makeRibbon([-TRACK_W / 2 - 0.34, -TRACK_W / 2], 0x7fa3cf, 0.02),
        makeRibbon([TRACK_W / 2, TRACK_W / 2 + 0.34], 0x7fa3cf, 0.02)
      ];
      var curveBaseX = 0;
      function updateRibbons(travel) {
        var base = curveBaseX;
        for (var ri = 0; ri < ribbons.length; ri++) {
          var rb = ribbons[ri], pos = rb.pos, cols = rb.cols, lats = rb.lats, y = rb.y;
          for (var r = 0; r < RIB_ROWS; r++) {
            var z = RIB_NEAR - r * RIB_STEP;
            var ev = curveAt(travel - z);
            var xc = ev.x - base;
            var phi = -Math.atan(ev.dx), cp = Math.cos(phi), sp = Math.sin(phi);
            for (var c = 0; c < cols; c++) {
              var lx = lats[c], o = (r * cols + c) * 3;
              pos[o] = xc + lx * cp;
              pos[o + 1] = y;
              pos[o + 2] = z - lx * sp;
            }
          }
          rb.geo.attributes.position.needsUpdate = true;
        }
      }
      /* 코스 좌표(s)·차선 위치(lane)를 곡선 위 화면 위치로 변환 (물체를 도로 접선 방향으로 회전) */
      function placeOnCurve(mesh, s, lane, y, baseRot) {
        var tr = state.travel;
        var ev = curveAt(s);
        var phi = -Math.atan(ev.dx), cp = Math.cos(phi), sp = Math.sin(phi);
        mesh.position.set((ev.x - curveBaseX) + lane * cp, y, (tr - s) - lane * sp);
        mesh.rotation.y = phi + (baseRot || 0);
      }
      updateRibbons(0);

      // 썰매 자국 (두 줄) — 코스 좌표 s를 따라 곡률에 맞춰 휘어진다
      var GROOVE_SPAN = 280, GROOVE_STEP = 7, GROOVE_N = 40;
      var grooves = [];
      for (var gr = 0; gr < 2; gr++) {
        for (var gn = 0; gn < GROOVE_N; gn++) {
          var gm = new THREE.Mesh(K.boxGeo(0.16, 0.01, 4.2), K.mat(0x9dbde0, { basic: true, opacity: 0.8 }));
          scene.add(gm);
          grooves.push({ mesh: gm, s0: gn * GROOVE_STEP, s: gn * GROOVE_STEP, lane: (gr ? 1 : -1) * 0.7 });
        }
      }

      // 트랙 가장자리 눈더미 — 도로 경계를 따라 곡률에 맞춰 휘어진다
      var BANK_SPAN = 336, BANK_STEP = 14, BANK_N = 24;
      var banks = [];
      for (var bi = 0; bi < BANK_N; bi++) {
        var bm = new THREE.Mesh(K.sphereGeo(1, 8), K.mat(0xeaf4ff, { rough: 1, flat: true }));
        bm.scale.set(rand(1.4, 2.6), rand(0.5, 0.9), rand(1.4, 2.6));
        scene.add(bm);
        banks.push({ mesh: bm, s0: bi * BANK_STEP, s: bi * BANK_STEP, lane: (bi % 2 ? 1 : -1) * (TRACK_W / 2 + 1.1), y: 0.1 });
      }

      // 먼 산 · 소나무 숲
      var hills = new THREE.Group();
      for (var hi = 0; hi < 18; hi++) {
        var hh = rand(16, 40), hr = rand(18, 40);
        var hill = new THREE.Mesh(K.coneGeo(1, 1, 5), K.mat(hi % 2 ? 0xdfeaf8 : 0xcfe0f4, { flat: true, rough: 1 }));
        hill.scale.set(hr, hh, hr * 0.8);
        hill.position.set(rand(-160, 160), hh / 2 - 6, rand(-200, -120));
        hills.add(hill);
      }
      scene.add(hills);

      /* ── 강아지 + 썰매 (아담한 크기) ───────────── */
      // 전체 스케일 0.62 — 기존 2D 버전 대비 약 60% 크기
      var RIG_SCALE = 0.62;

      function makeDog() {
        var g = new THREE.Group();
        var furM = K.mat(0xf2b45e, { rough: 0.85 });
        var furLight = K.mat(0xfff0d2, { rough: 0.9 });
        var furDark = K.mat(0xd98f3a, { rough: 0.85 });
        var black = K.mat(0x241a24, { rough: 0.6 });

        var torso = new THREE.Mesh(K.sphereGeo(1, 10), furM);
        torso.scale.set(0.34, 0.32, 0.62);
        torso.position.set(0, 0.62, -0.15);
        g.add(torso);
        var chest = new THREE.Mesh(K.sphereGeo(1, 10), furLight);
        chest.scale.set(0.26, 0.26, 0.3);
        chest.position.set(0, 0.58, -0.62);
        g.add(chest);

        var head = new THREE.Group();
        head.position.set(0, 0.86, -0.86);
        var skull = new THREE.Mesh(K.sphereGeo(0.32, 12), furM);
        head.add(skull);
        var muzzle = new THREE.Mesh(K.sphereGeo(0.17, 10), furLight);
        muzzle.scale.set(1, 0.85, 1.25);
        muzzle.position.set(0, -0.05, -0.22);
        head.add(muzzle);
        var nose = new THREE.Mesh(K.sphereGeo(0.085, 8), black);
        nose.position.set(0, -0.02, -0.38);
        head.add(nose);
        var eyeL = new THREE.Mesh(K.sphereGeo(0.05, 8), black);
        eyeL.position.set(-0.12, 0.07, -0.24);
        head.add(eyeL);
        var eyeR = eyeL.clone(); eyeR.position.x = 0.12; head.add(eyeR);
        // 귀
        var earL = new THREE.Mesh(K.coneGeo(0.13, 0.36, 5), furDark);
        earL.position.set(-0.19, 0.28, 0.04);
        earL.rotation.z = 0.35;
        head.add(earL);
        var earR = earL.clone(); earR.position.x = 0.17; earR.rotation.z = -0.35; head.add(earR);
        // 혀
        var tongue = new THREE.Mesh(K.boxGeo(0.1, 0.03, 0.14), K.mat(0xff6a7a, { rough: 0.7 }));
        tongue.position.set(0, -0.14, -0.3);
        head.add(tongue);
        g.add(head);

        // 다리 4개
        var legs = [];
        [[-0.2, -0.62], [0.2, -0.62], [-0.2, 0.2], [0.2, 0.2]].forEach(function (p) {
          var leg = new THREE.Group();
          leg.position.set(p[0], 0.44, p[1]);
          var up = new THREE.Mesh(K.cylGeo(0.07, 0.07, 0.3, 6), furM);
          up.position.y = -0.14; leg.add(up);
          var paw = new THREE.Mesh(K.sphereGeo(0.09, 8), furLight);
          paw.position.set(0, -0.3, -0.02); leg.add(paw);
          g.add(leg);
          legs.push(leg);
        });

        // 꼬리
        var tail = new THREE.Mesh(K.coneGeo(0.12, 0.46, 6), furDark);
        tail.position.set(0, 0.86, 0.4);
        tail.rotation.x = -1.15;
        g.add(tail);
        var tailTip = new THREE.Mesh(K.sphereGeo(0.1, 7), furLight);
        tailTip.position.set(0, 1.04, 0.5);
        g.add(tailTip);

        // 목도리
        var scarf = new THREE.Mesh(K.cylGeo(0.2, 0.2, 0.14, 10), K.mat(0xff4d5d, { rough: 0.8 }));
        scarf.position.set(0, 0.78, -0.66);
        scarf.rotation.x = 0.3;
        g.add(scarf);
        var scarfTail = new THREE.Mesh(K.boxGeo(0.12, 0.06, 0.4), K.mat(0xff4d5d, { rough: 0.8 }));
        scarfTail.position.set(0.1, 0.8, -0.42);
        scarfTail.rotation.y = 0.4;
        g.add(scarfTail);
        g.userData = { legs: legs, head: head, tail: tail, scarfTail: scarfTail, tongue: tongue };
        return g;
      }

      function makeSled() {
        var g = new THREE.Group();
        var woodM = K.mat(0xc98a3a, { rough: 0.8 });
        var redM = K.mat(0xe8365d, { rough: 0.6, metal: 0.15 });
        var metalM = K.mat(0xd8e4f4, { metal: 0.7, rough: 0.25 });
        // 날
        var runner = new THREE.Mesh(K.boxGeo(1.0, 0.08, 0.16), metalM);
        runner.position.set(0, 0.05, 0.2); g.add(runner);
        var runnerR = new THREE.Mesh(K.boxGeo(0.16, 0.08, 2.4), metalM);
        runnerR.position.set(0.44, 0.05, -0.8); g.add(runnerR);
        var runnerL = runnerR.clone(); runnerL.position.x = -0.44; g.add(runnerL);
        // 판
        var deck = new THREE.Mesh(K.boxGeo(1.0, 0.14, 1.9), redM);
        deck.position.set(0, 0.3, -0.7); g.add(deck);
        var trimL = new THREE.Mesh(K.boxGeo(0.08, 0.1, 1.9), woodM);
        trimL.position.set(-0.5, 0.34, -0.7); g.add(trimL);
        var trimR = trimL.clone(); trimR.position.x = 0.5; g.add(trimR);
        var front = new THREE.Mesh(K.boxGeo(1.0, 0.1, 0.1), woodM);
        front.position.set(0, 0.34, -1.62); g.add(front);
        // 손잡이
        var barL = new THREE.Mesh(K.cylGeo(0.045, 0.045, 0.7, 6), metalM);
        barL.position.set(-0.42, 0.62, 0.16); barL.rotation.x = 0.3; g.add(barL);
        var barR = barL.clone(); barR.position.x = 0.42; g.add(barR);
        var barTop = new THREE.Mesh(K.cylGeo(0.045, 0.045, 0.9, 6), metalM);
        barTop.rotation.z = Math.PI / 2;
        barTop.position.set(0, 0.95, 0.26); g.add(barTop);
        // 앞 연결줄
        var harness = new THREE.Mesh(K.cylGeo(0.03, 0.03, 1.1, 5), K.mat(0x8a6a42, { rough: 0.9 }));
        harness.rotation.x = Math.PI / 2 - 0.25;
        harness.position.set(0, 0.5, -1.5); g.add(harness);
        return g;
      }

      var rig = new THREE.Group();
      var sled = makeSled();
      sled.position.set(0, 0, 0.55);
      rig.add(sled);
      var dog = makeDog();
      dog.position.set(0, 0, -1.35);
      rig.add(dog);
      rig.scale.setScalar(RIG_SCALE);
      scene.add(rig);

      // 그림자
      var shadow = new THREE.Mesh(K.geo('slShadow', function () { return new THREE.CircleGeometry(1, 18); }),
        new THREE.MeshBasicMaterial({ color: 0x5b7796, transparent: true, opacity: 0.16, depthWrite: false }));
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.03;
      scene.add(shadow);

      /* ── 장애물 · 아이템 ──────────────────────── */
      function makeTree() {
        var g = new THREE.Group();
        var trunk = new THREE.Mesh(K.cylGeo(0.16, 0.24, 1.2, 6), K.mat(0x6b4a2f, { rough: 0.95 }));
        trunk.position.y = 0.6; g.add(trunk);
        for (var i = 0; i < 3; i++) {
          var cone = new THREE.Mesh(K.coneGeo(0.95 - i * 0.2, 1.3, 7), K.mat(i % 2 ? 0x1f6b3c : 0x2a8a4c, { flat: true, rough: 0.95 }));
          cone.position.y = 1.15 + i * 0.7;
          g.add(cone);
        }
        var cap = new THREE.Mesh(K.coneGeo(0.28, 0.4, 7), K.mat(0xf4fbff, { rough: 0.9 }));
        cap.position.y = 2.7; g.add(cap);
        return g;
      }

      function makeRock() {
        var g = new THREE.Group();
        var rock = new THREE.Mesh(K.geo('slRock', function () { return new THREE.IcosahedronGeometry(0.72, 0); }), K.mat(0x8a94a4, { flat: true, rough: 0.95 }));
        rock.position.y = 0.55; rock.scale.set(1.2, 0.9, 1); g.add(rock);
        var snowCap = new THREE.Mesh(K.sphereGeo(0.6, 8), K.mat(0xf4fbff, { rough: 1, flat: true }));
        snowCap.scale.set(1.1, 0.4, 0.9);
        snowCap.position.y = 0.95; g.add(snowCap);
        return g;
      }

      function makeSnowball() {
        var g = new THREE.Group();
        var ball = new THREE.Mesh(K.sphereGeo(0.62, 10), K.mat(0xf8fdff, { rough: 0.95 }));
        ball.position.y = 0.6; g.add(ball);
        var line = new THREE.Mesh(K.geo('slBallRing', function () { return new THREE.TorusGeometry(0.55, 0.05, 5, 12); }), K.mat(0xcfe0f4, { basic: true }));
        line.position.y = 0.6; g.add(line);
        return g;
      }

      /* 길가 눈 소나무 — 길 곡률을 따라 양옆으로 이어지며 커브를 눈으로 보여 준다 */
      var PINE_SPAN = 26 * 13, PINE_STEP = 13;
      var pines = [];
      for (var pi = 0; pi < 26; pi++) {
        var pm = makeTree();
        pm.scale.setScalar(rand(1.25, 2.1));
        scene.add(pm);
        var ps0 = pi * PINE_STEP + rand(-3.5, 3.5);
        pines.push({ mesh: pm, s0: ps0, s: ps0, lane: (pi % 2 ? 1 : -1) * (TRACK_W / 2 + rand(2.2, 6.2)), rot: rand(0, TAU) });
      }

      function makeBone() {
        var g = new THREE.Group();
        var m = K.mat(0xfff4dc, { rough: 0.7 });
        var bar = new THREE.Mesh(K.boxGeo(0.62, 0.13, 0.13), m);
        bar.position.y = 0.5; g.add(bar);
        [-0.34, 0.34].forEach(function (x) {
          [-0.09, 0.09].forEach(function (z) {
            var knob = new THREE.Mesh(K.sphereGeo(0.11, 8), m);
            knob.position.set(x, 0.5, z);
            g.add(knob);
          });
        });
        var halo = new THREE.Mesh(K.geo('slHalo1', function () { return new THREE.TorusGeometry(0.5, 0.035, 5, 14); }), K.mat(0xffe27a, { basic: true }));
        halo.rotation.x = Math.PI / 2; halo.position.y = 0.12; g.add(halo);
        g.userData = { halo: halo };
        return g;
      }

      function makeGift() {
        var g = new THREE.Group();
        var boxM = new THREE.Mesh(K.boxGeo(0.62, 0.62, 0.62), K.mat(0xffc83d, { rough: 0.6, metal: 0.2 }));
        boxM.position.y = 0.48; g.add(boxM);
        var rib1 = new THREE.Mesh(K.boxGeo(0.68, 0.68, 0.14), K.mat(0xff4d6d, { rough: 0.6 }));
        rib1.position.y = 0.48; g.add(rib1);
        var rib2 = new THREE.Mesh(K.boxGeo(0.14, 0.68, 0.68), K.mat(0xff4d6d, { rough: 0.6 }));
        rib2.position.y = 0.48; g.add(rib2);
        var bow = new THREE.Mesh(K.geo('slBow', function () { return new THREE.TorusGeometry(0.16, 0.05, 5, 10); }), K.mat(0xff8398, { rough: 0.6 }));
        bow.position.y = 0.86; g.add(bow);
        var halo = new THREE.Mesh(K.geo('slHalo2', function () { return new THREE.TorusGeometry(0.55, 0.035, 5, 14); }), K.mat(0xfff2b0, { basic: true }));
        halo.rotation.x = Math.PI / 2; halo.position.y = 0.12; g.add(halo);
        g.userData = { halo: halo };
        return g;
      }

      /* ── 상태 ─────────────────────────────────── */
      var storedBest = Number(Arcade.storage.get(BEST_KEY, 0)) || 0;
      var state = null;
      var frozen = false;   // 검증용: 화면 정지 캡처(__SL__.freeze) — 게임 진행에는 쓰지 않는다
      var keys = {};
      var ac = new AbortController();
      var destroyed = false;
      var rafId = 0;
      var lastTs = 0;
      var dragging = false, dragX = 0;

      var obstacles = [];
      var items = [];
      var flakes = [];
      var fx = K.makeParticles(scene, { max: 200 });

      // 눈송이
      var flakeGeo = K.boxGeo(0.1, 0.1, 0.1);
      for (var fi = 0; fi < 90; fi++) {
        var fm = new THREE.Mesh(flakeGeo, K.mat(0xffffff, { basic: true, opacity: 0.9 }));
        fm.position.set(rand(-14, 14), rand(0.5, 12), rand(-60, 8));
        scene.add(fm);
        flakes.push({ mesh: fm, spd: rand(3, 8), fall: rand(1.5, 4), sway: rand(0, TAU) });
      }

      function newState() {
        return {
          status: 'playing', time: 0,
          score: 0, best: storedBest,
          stage: 1, dist: 0, goal: 380,
          speed: 26, dogX: 0, dogY: 0, vy: 0, jumping: false, maxY: 0,
          travel: 0, spawnEnabled: true,
          hearts: 3, invuln: 0, banner: null, bannerT: 0, clearT: 0,
          spawnZ: -70, itemZ: -50, blizzard: 0.15
        };
      }

      function banner(text, kind, dur) {
        state.banner = { text: text, kind: kind || '', dur: dur || 1.8 };
        state.bannerT = 0;
        bannerEl.textContent = text;
        bannerEl.className = 'ac-banner show ' + (kind || '');
      }
      function hideBanner() { bannerEl.className = 'ac-banner'; }

      function startStage(n) {
        state.stage = n;
        WAVES = SLED_LAYOUTS[(n - 1) % SLED_LAYOUTS.length].waves;
        state.travel = 0;
        curveBaseX = curveAt(0).x;
        state.goal = 380 + (n - 1) * 130;
        state.dist = 0;
        state.speed = 26 + (n - 1) * 3.4;
        state.hearts = Math.min(3, state.hearts + 1);
        state.dogX = 0;
        state.dogY = 0;
        state.vy = 0;
        state.maxY = 0;
        state.status = 'playing';
        state.clearT = 0;
        state.blizzard = 0.15 + Math.min(0.5, (n - 1) * 0.12);
        state.spawnZ = -70;
        state.itemZ = -50;
        for (var i = 0; i < obstacles.length; i++) scene.remove(obstacles[i].mesh);
        obstacles.length = 0;
        for (var j = 0; j < items.length; j++) scene.remove(items[j].mesh);
        items.length = 0;
        for (var gi = 0; gi < grooves.length; gi++) grooves[gi].s = grooves[gi].s0;
        for (var bk = 0; bk < banks.length; bk++) { banks[bk].s = banks[bk].s0; placeOnCurve(banks[bk].mesh, banks[bk].s, banks[bk].lane, banks[bk].y, 0); }
        for (var pn = 0; pn < pines.length; pn++) { pines[pn].s = pines[pn].s0; placeOnCurve(pines[pn].mesh, pines[pn].s, pines[pn].lane, 0, pines[pn].rot); }
        updateRibbons(0);
        banner('STAGE ' + n, 'stage', 2.0);
      }

      function spawnObstacle(z) {
        var r = Math.random();
        var kind = r < 0.45 ? 'tree' : r < 0.75 ? 'rock' : 'snowball';
        var m = kind === 'tree' ? makeTree() : kind === 'rock' ? makeRock() : makeSnowball();
        var lane = Math.floor(rand(0, 5));
        var lx = -TRACK_W / 2 + 1.3 + lane * ((TRACK_W - 2.6) / 4);
        scene.add(m);
        var o = { mesh: m, kind: kind, lane: lx, s: state.travel - z, z: z, hit: false, r: kind === 'tree' ? 0.95 : 0.8, rot: rand(0, TAU) };
        placeOnCurve(m, o.s, o.lane, 0, o.rot);
        obstacles.push(o);
      }

      function spawnItem(z) {
        var kind = Math.random() < 0.65 ? 'bone' : 'gift';
        var m = kind === 'bone' ? makeBone() : makeGift();
        var lane = Math.floor(rand(0, 5));
        var lx = -TRACK_W / 2 + 1.3 + lane * ((TRACK_W - 2.6) / 4);
        scene.add(m);
        var it = { mesh: m, kind: kind, lane: lx, s: state.travel - z, z: z, t: rand(0, TAU), spin: 0 };
        placeOnCurve(m, it.s, it.lane, 0, 0);
        items.push(it);
      }

      function hitObstacle(o) {
        if (state.invuln > 0) return;
        SND.play('crash');
        o.hit = true;
        state.hearts--;
        state.invuln = 1.3;
        state.speed = Math.max(12, state.speed * 0.55);
        banner('쿵! 하트 −1', 'warn', 0.9);
        var p = o.mesh.position;
        fx.burst(p.x, 0.6, p.z, 0xffffff, 12, 6, { gravity: 5 });
        if (state.hearts <= 0) gameOver('장애물에 부딪혔습니다');
      }

      function gameOver(reason) {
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
        SND.play('clear');
        state.status = 'clear';
        state.clearT = 0;
        var bonus = 400 * state.stage;
        state.score += bonus;
        banner('STAGE ' + state.stage + ' CLEAR!', 'clear', 2.6);
      }

      function jump() {
        if (state.status !== 'playing') return;
        if (state.dogY <= 0.01) {
          SND.play('jump');
          // 2026-12-28 sl3: 점프 높이 하향 — 최고 3.25m(vy 11.4) → 약 2.5~2.6m(vy 10.2, 이론 2.60m·60fps 약 2.52m, −21%), 체공 1.14s → 1.02s로 경쾌하게
          state.vy = JUMP_V;
          state.maxY = 0;
          state.jumping = true;
          fx.burst(state.dogX, 0.1, -0.4, 0xffffff, 8, 3, { gravity: 4 });
        }
      }

      /* ── 입력 ─────────────────────────────────── */
      var keyMap = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump' };
      function onKeyDown(e) {
        var k = keyMap[e.code];
        if (!k) return;
        e.preventDefault();
        if (k === 'jump') { if (!e.repeat) jump(); return; }
        keys[k] = true;
      }
      function onKeyUp(e) {
        var k = keyMap[e.code];
        if (k && k !== 'jump') keys[k] = false;
      }
      window.addEventListener('keydown', onKeyDown, { signal: ac.signal });
      window.addEventListener('keyup', onKeyUp, { signal: ac.signal });
      window.addEventListener('blur', function () { keys.left = keys.right = false; }, { signal: ac.signal });

      /* BGM: 첫 사용자 조작(키·포인터·터치)에 AudioContext를 열고 연주를 시작한다 */
      var onFirstGesture = function () { SBGM.unlock(); };
      window.addEventListener('pointerdown', onFirstGesture, { signal: ac.signal });
      window.addEventListener('keydown', onFirstGesture, { signal: ac.signal });
      window.addEventListener('touchstart', onFirstGesture, { signal: ac.signal, passive: true });

      root.querySelectorAll('[data-k]').forEach(function (btn) {
        var k = btn.getAttribute('data-k');
        if (k === 'jump') {
          btn.addEventListener('pointerdown', function (e) { e.preventDefault(); jump(); }, { signal: ac.signal });
        } else {
          btn.addEventListener('pointerdown', function (e) { e.preventDefault(); keys[k] = true; }, { signal: ac.signal });
          var off = function () { keys[k] = false; };
          btn.addEventListener('pointerup', off, { signal: ac.signal });
          btn.addEventListener('pointerleave', off, { signal: ac.signal });
          btn.addEventListener('pointercancel', off, { signal: ac.signal });
        }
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
        var dx = (e.clientX - dragX) * (TRACK_W / rect.width) * 1.5;
        dragX = e.clientX;
        state.dogX = clamp(state.dogX + dx, -TRACK_W / 2 + 1.1, TRACK_W / 2 - 1.1);
      }, { signal: ac.signal });
      var endDrag = function () { dragging = false; };
      canvas.addEventListener('pointerup', endDrag, { signal: ac.signal });
      canvas.addEventListener('pointercancel', endDrag, { signal: ac.signal });
      retryBtn.addEventListener('click', function () { restart(); retryBtn.blur(); }, { signal: ac.signal });

      /* ── 업데이트 ─────────────────────────────── */
      function update(dt) {
        var st = state;
        var steer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        st.dogX = clamp(st.dogX + steer * 7.4 * dt, -TRACK_W / 2 + 1.1, TRACK_W / 2 - 1.1);

        // 점프
        if (st.dogY > 0 || st.vy > 0) {
          st.vy -= GRAVITY * dt;
          st.dogY = Math.max(0, st.dogY + st.vy * dt);
          if (st.dogY > st.maxY) st.maxY = st.dogY;
          if (st.dogY === 0) st.vy = 0;
        }

        if (st.invuln > 0) st.invuln -= dt;

        // 속도 회복
        var target = 26 + (st.stage - 1) * 3.4;
        st.speed = K.lerp(st.speed, target, 1 - Math.pow(0.25, dt));
        st.dist += st.speed * dt * 0.42;

        // 곡선 코스: 달린 거리(travel)를 중심선 함수에 반영하고 도로 리본을 다시 그린다
        st.travel += st.speed * dt;
        curveBaseX = curveAt(st.travel).x;
        updateRibbons(st.travel);

        // 스폰
        if (st.spawnEnabled) {
          st.spawnZ += st.speed * dt;
          if (st.spawnZ > -60) {
            st.spawnZ = -rand(62, 84);
            spawnObstacle(st.spawnZ);
            if (Math.random() < 0.5 + st.stage * 0.06) spawnObstacle(st.spawnZ - rand(6, 14));
          }
          st.itemZ += st.speed * dt;
          if (st.itemZ > -46) {
            st.itemZ = -rand(50, 72);
            spawnItem(st.itemZ);
          }
        }

        // 장애물 진행 (코스 좌표 s는 고정, travel에 따라 화면 z가 다가온다)
        for (var i = obstacles.length - 1; i >= 0; i--) {
          var o = obstacles[i];
          o.z = st.travel - o.s;
          placeOnCurve(o.mesh, o.s, o.lane, 0, o.rot);
          if (!o.hit && Math.abs(o.lane - st.dogX) < o.r + 0.42 && Math.abs(o.z + 0.6) < 1.5) {
            // 2026-12-28 sl3: 낮춘 점프(최고 ~2.55m)에 맞춰 나무 통과 기준을 2.4→1.9로 비례 하향(바위·눈덩이 1.15 유지)
            if (o.kind === 'tree' ? st.dogY < 1.9 : st.dogY < 1.15) hitObstacle(o);
          }
          if (o.z > 10) { scene.remove(o.mesh); obstacles.splice(i, 1); }
        }

        // 아이템
        for (var j = items.length - 1; j >= 0; j--) {
          var it = items[j];
          it.t += dt;
          it.spin += dt * 1.6;
          it.z = st.travel - it.s;
          placeOnCurve(it.mesh, it.s, it.lane, Math.sin(it.t * 3) * 0.12, it.spin);
          it.mesh.userData.halo.rotation.z += dt * 2.4;
          if (Math.abs(it.lane - st.dogX) < 1.1 && Math.abs(it.z + 0.4) < 1.5) {
            var gain = it.kind === 'bone' ? 100 : 300;
            SND.play('pickup');
            st.score += gain;
            banner(it.kind === 'bone' ? '🦴 +100' : '🎁 +300', 'pick', 0.7);
            fx.burst(it.mesh.position.x, 0.8, it.mesh.position.z, it.kind === 'bone' ? 0xfff4dc : 0xffc83d, 10, 4);
            scene.remove(it.mesh);
            items.splice(j, 1);
            continue;
          }
          if (it.z > 10) { scene.remove(it.mesh); items.splice(j, 1); }
        }

        // 거리 기반 점수 누적
        if (!st._bump) st._bump = 0;
        st._bump += st.speed * dt * 0.42 * 5;
        if (st._bump >= 1) {
          var add = Math.floor(st._bump);
          st.score += add;
          st._bump -= add;
        }

        // 눈송이
        for (var f = 0; f < flakes.length; f++) {
          var fl = flakes[f];
          fl.sway += dt * 2;
          fl.mesh.position.z += (st.speed * 0.9 + fl.spd) * dt;
          fl.mesh.position.y -= fl.fall * dt;
          fl.mesh.position.x += Math.sin(fl.sway) * 0.7 * dt;
          if (fl.mesh.position.z > 8) {
            fl.mesh.position.set(rand(-17, 17), rand(6, 12), -rand(50, 70));
          }
          if (fl.mesh.position.y < 0.2) fl.mesh.position.y = rand(6, 12);
        }

        // 배경 스크롤 — 자국·눈더미·길가 소나무는 코스 좌표를 따라 곡률에 맞춰 배치
        for (var g = 0; g < grooves.length; g++) {
          var go = grooves[g];
          if (st.travel - go.s > 14) go.s += GROOVE_SPAN;
          placeOnCurve(go.mesh, go.s, go.lane, 0.02, 0);
        }
        for (var b = 0; b < banks.length; b++) {
          var bo = banks[b];
          if (st.travel - bo.s > 16) bo.s += BANK_SPAN;
          placeOnCurve(bo.mesh, bo.s, bo.lane, bo.y, 0);
        }
        for (var p = 0; p < pines.length; p++) {
          var po = pines[p];
          if (st.travel - po.s > 16) po.s += PINE_SPAN;
          placeOnCurve(po.mesh, po.s, po.lane, 0, po.rot);
        }
        var scroll = st.speed * dt;
        for (var h = 0; h < hills.children.length; h++) {
          var hl = hills.children[h];
          hl.position.z += scroll * 0.08;
          if (hl.position.z > -60) hl.position.z = -220;
        }

        fx.update(dt);

        if (st.dist >= st.goal) stageClear();
      }

      function poseRig(dt) {
        var st = state;
        // 곡선 코스: 현재 위치의 도로 접선 방향으로 썰매를 돌린다
        var ev0 = curveAt(st.travel);
        var phi0 = -Math.atan(ev0.dx), cp0 = Math.cos(phi0), sp0 = Math.sin(phi0);
        rig.position.set(st.dogX * cp0, st.dogY, -st.dogX * sp0);
        rig.rotation.y = phi0;
        rig.rotation.z = K.lerp(rig.rotation.z, -clamp((keys.right ? 1 : 0) - (keys.left ? 1 : 0), -1, 1) * 0.12, 0.2);
        rig.rotation.x = st.dogY > 0.1 ? -0.12 : 0;
        // 다리 달리기
        var t = st.time * (st.speed * 0.55);
        for (var i = 0; i < dog.userData.legs.length; i++) {
          var leg = dog.userData.legs[i];
          var phase = i % 2 === 0 ? 1 : -1;
          leg.rotation.x = Math.sin(t + (i > 1 ? Math.PI : 0)) * 0.55 * phase + (st.dogY > 0.1 ? 0.3 : 0);
        }
        dog.userData.tail.rotation.z = Math.sin(st.time * 9) * 0.35;
        dog.userData.head.rotation.x = Math.sin(st.time * 3) * 0.04;
        dog.userData.tongue.rotation.x = Math.sin(st.time * 12) * 0.15;
        dog.userData.scarfTail.rotation.z = Math.sin(st.time * 10) * 0.3;
        // 그림자
        var sh = clamp(1 - st.dogY / 6, 0.25, 1);
        shadow.position.set(st.dogX * cp0, 0.03, -st.dogX * sp0 - 0.4);
        shadow.scale.set(1.5 * RIG_SCALE * sh, 1, 2.6 * RIG_SCALE * sh);
        shadow.material.opacity = 0.16 * sh;
        // 흔들림 (저속/피격)
        if (st.invuln > 0) {
          rig.rotation.z += Math.sin(st.time * 40) * 0.05;
        }
        // 카메라 — 커브 앞쪽을 살짝 바라보며 길을 따라간다
        var evAhead = curveAt(st.travel + 14);
        var leadX = evAhead.x - ev0.x;
        camera.position.x = K.lerp(camera.position.x, st.dogX * 0.26 + leadX * 0.18, 0.14);
        camera.position.y = K.lerp(camera.position.y, 3.1 + st.dogY * 0.18, 0.12);
        camera.lookAt(st.dogX * 0.2 + leadX * 0.5, 0.85 + st.dogY * 0.25, -12);
        sky.position.x = camera.position.x * 0.9;
        sunDisc.position.x = 58 + camera.position.x * 0.9;
        hills.position.x = camera.position.x * 0.6;
      }

      function updateHud() {
        var st = state;
        scoreEl.textContent = Arcade.fmtNumber(st.score);
        bestEl.textContent = Arcade.fmtNumber(Math.max(storedBest, st.score));
        stageEl.textContent = String(st.stage);
        distEl.textContent = Math.floor(st.dist) + '/' + st.goal + 'm';
        heartsEl.textContent = K.heartStr(Math.max(0, st.hearts));
        speedMini.textContent = Math.round(st.speed * 3.9) + ' km/h';
      }

      function frame(ts) {
        if (destroyed) return;
        var dt = Math.min(0.05, (ts - lastTs) / 1000 || 0);
        lastTs = ts;
        state.time += dt;
        if (state.status === 'playing') { if (!frozen) update(dt); }
        else if (state.status === 'clear') {
          state.clearT += dt;
          if (state.clearT > 2.7) startStage(state.stage + 1);
        }
        if (state.banner) {
          state.bannerT += dt;
          if (state.bannerT > state.banner.dur) { state.banner = null; hideBanner(); }
        }
        fx.update(dt);
        poseRig(dt);
        renderer.render(scene, camera);
        updateHud();
        /* BGM: 게임오버가 아니면 연주 유지 · 점프하거나 속도가 오를수록 반짝임(에너지) 상승 */
        SBGM.update(state.status !== 'over', clamp((state.speed - 26) / 14, 0, 0.8) + (state.dogY > 0.1 ? 0.35 : 0));
        rafId = window.requestAnimationFrame(frame);
      }

      function restart() {
        overlay.classList.remove('show');
        hideBanner();
        var best = state ? state.best : storedBest;
        state = newState();
        state.best = best;
        fx.clear();
        startStage(1);
      }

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
      startStage(1);
      rafId = window.requestAnimationFrame(function (ts) { lastTs = ts; frame(ts); });

      window.__SL__ = {
        state: function () {
          var ev0 = curveAt(state.travel), evA = curveAt(state.travel + 14);
          var lay = SLED_LAYOUTS[(state.stage - 1) % SLED_LAYOUTS.length];
          return {
            status: state.status, stage: state.stage, speed: +state.speed.toFixed(1), score: state.score,
            hearts: state.hearts, dist: +state.dist.toFixed(1), goal: state.goal, dogY: +state.dogY.toFixed(2),
            dogX: +state.dogX.toFixed(2), maxY: +state.maxY.toFixed(2), travel: +state.travel.toFixed(1),
            jumpV: JUMP_V, gravity: GRAVITY,
            layout: lay.id, layoutKo: lay.ko,
            headingDeg: +(-Math.atan(ev0.dx) * 180 / Math.PI).toFixed(1),
            curveAhead: +(evA.x - ev0.x).toFixed(2),
            obstacles: obstacles.length, items: items.length,
            overlayShown: overlay.classList.contains('show'),
            bgm: SBGM.state(),
            dgsound: (window.DGSound && window.DGSound.getSettings) ? window.DGSound.getSettings() : null
          };
        },
        obstacles: function () {
          return obstacles.map(function (o) {
            return { kind: o.kind, lane: +o.lane.toFixed(2), s: +o.s.toFixed(1), z: +o.z.toFixed(2),
              x: +o.mesh.position.x.toFixed(2), pz: +o.mesh.position.z.toFixed(2), ry: +o.mesh.rotation.y.toFixed(3), hit: o.hit };
          });
        },
        items: function () {
          return items.map(function (it) {
            return { kind: it.kind, lane: +it.lane.toFixed(2), s: +it.s.toFixed(1), z: +it.z.toFixed(2),
              x: +it.mesh.position.x.toFixed(2), pz: +it.mesh.position.z.toFixed(2), ry: +it.mesh.rotation.y.toFixed(3), spin: +it.spin.toFixed(3) };
          });
        },
        curve: function (s) {
          var e = curveAt(s);
          return { x: +e.x.toFixed(3), dx: +e.dx.toFixed(3), phiDeg: +(-Math.atan(e.dx) * 180 / Math.PI).toFixed(2) };
        },
        layouts: function () { return SLED_LAYOUTS.map(function (l) { return { id: l.id, ko: l.ko, waves: l.waves }; }); },
        ribbonSample: function () {
          // 도로 리본 정점 중 대표 행(먼 곳)의 좌우 끝 좌표 — 곡률에 따라 휘어지는지 검증용
          var rb = ribbons[0], out = [];
          [10, 20, 30, 40, 50, 60].forEach(function (r) {
            var a = (r * rb.cols) * 3, b = (r * rb.cols + 1) * 3;
            out.push({ row: r, z: +(RIB_NEAR - r * RIB_STEP).toFixed(1), xL: +rb.pos[a].toFixed(2), zL: +rb.pos[a + 2].toFixed(2), xR: +rb.pos[b].toFixed(2), zR: +rb.pos[b + 2].toFixed(2) });
          });
          return out;
        },
        pines: function () {
          return pines.map(function (p) { return { s: +p.s.toFixed(1), lane: +p.lane.toFixed(2), x: +p.mesh.position.x.toFixed(2), z: +p.mesh.position.z.toFixed(2), ry: +p.mesh.rotation.y.toFixed(3) }; });
        },
        spawnEnabled: function (v) { state.spawnEnabled = !!v; },
        clearObstacles: function () {
          for (var i = obstacles.length - 1; i >= 0; i--) { scene.remove(obstacles[i].mesh); obstacles.splice(i, 1); }
        },
        clearItems: function () {
          for (var i = items.length - 1; i >= 0; i--) { scene.remove(items[i].mesh); items.splice(i, 1); }
        },
        spawnItemAt: function (kind, dist, laneIdx) {
          var m = kind === 'gift' ? makeGift() : makeBone();
          var lx = -TRACK_W / 2 + 1.3 + laneIdx * ((TRACK_W - 2.6) / 4);
          scene.add(m);
          var it = { mesh: m, kind: kind, lane: lx, s: state.travel + dist, z: -dist, t: 0, spin: 0 };
          placeOnCurve(m, it.s, it.lane, 0, 0);
          items.push(it);
          return { lane: +lx.toFixed(2) };
        },
        spawn: function (kind, dist, laneIdx) {
          // 검증용: 진행 방향 dist m 앞, 차선 index(0~4)에 장애물 하나만 놓는다
          var m = kind === 'tree' ? makeTree() : kind === 'rock' ? makeRock() : makeSnowball();
          var lx = -TRACK_W / 2 + 1.3 + laneIdx * ((TRACK_W - 2.6) / 4);
          scene.add(m);
          var o = { mesh: m, kind: kind, lane: lx, s: state.travel + dist, z: -dist, hit: false, r: kind === 'tree' ? 0.95 : 0.8, rot: 0 };
          placeOnCurve(m, o.s, o.lane, 0, 0);
          obstacles.push(o);
          return { lane: +lx.toFixed(2) };
        },
        setDogX: function (v) { state.dogX = v; },
        freeze: function (v) { frozen = !!v; },
        jump: function () { jump(); },
        over: function (reason) { if (state.status === 'playing') gameOver(reason || '테스트'); },
        setSpeed: function (v) { state.speed = v; }
      };

      return {
        destroy: function () {
          destroyed = true;
          if (rafId) window.cancelAnimationFrame(rafId);
          try { ro.disconnect(); } catch (e) {}
          try { ac.abort(); } catch (e) {}
          SBGM.destroy();
          if (window.__SL__) { try { delete window.__SL__; } catch (e2) { window.__SL__ = undefined; } }
          renderer.dispose();
        }
      };
    }
  });
})();
