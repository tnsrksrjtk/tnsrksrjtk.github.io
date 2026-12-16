/* 동구 아케이드 — 게임 6: 동구 스피드 3D (Three.js 입체 자동차 경주) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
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

  Arcade.register({
    id: 'racing',
    title: '동구 스피드 3D',
    emoji: '🏎️',
    theme: 'racing',
    tags: ['레이싱', '3D', '스테이지'],
    desc: '입체 도로를 질주하는 3D 레이싱! 좌우 조향과 부스트로 트래픽을 뚫고 체크포인트를 통과하세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    guide:
      '<h2>게임 방법</h2>' +
      '<ul>' +
        '<li>스포츠카가 <strong>자동으로 달립니다</strong>. <strong>◀ ▶</strong>로 차선을 바꿔 상대 차량과 트럭을 피하세요.</li>' +
        '<li><strong>⛽ 연료</strong>는 계속 줄어듭니다. 도로 위 연료통을 먹으면 연료와 시간이 회복됩니다.</li>' +
        '<li><strong>⚡ 부스트</strong>는 게이지를 채워 터보! 차체가 기울고 배기 불꽃이 터집니다.</li>' +
        '<li><strong>체크포인트</strong>를 통과하면 시간이 늘어납니다. 제한 시간 안에 목표 거리에 도달하면 <strong>STAGE CLEAR</strong>!</li>' +
        '<li>스테이지마다 <strong>낮 → 석양 → 밤 네온</strong>으로 도로 분위기가 바뀌고 트래픽이 늘어납니다.</li>' +
        '<li>PC: <span class="kbd">←</span><span class="kbd">→</span> 조향 · <span class="kbd">↑</span> 부스트 · <span class="kbd">↓</span> 브레이크. 모바일: 아래 버튼 또는 화면 드래그.</li>' +
      '</ul>' +
      '<p>점수는 최고 기록으로 내 브라우저에만 저장됩니다.</p>',

    mount: function (root) {
      if (!THREE || !K) {
        root.innerHTML = '<div class="doc"><h1>3D 그래픽을 불러오지 못했어요</h1><p>페이지를 새로고침해 주세요.</p></div>';
        return null;
      }

      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🏎️ 동구 스피드 3D</h1>' +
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
              '<canvas class="rc-canvas" id="rc-canvas" role="img" aria-label="동구 스피드 3D 게임 화면"></canvas>' +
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
        var wheel = new THREE.Mesh(K.cylGeo(r, r, w, 10), K.mat(0x14151c, { rough: 0.9 }));
        wheel.rotation.z = Math.PI / 2;
        var hub = new THREE.Mesh(K.cylGeo(r * 0.5, r * 0.5, w + 0.02, 8), K.mat(0xb8c2d4, { metal: 0.7, rough: 0.3 }));
        hub.rotation.z = Math.PI / 2;
        var g = new THREE.Group(); g.add(wheel); g.add(hub);
        return g;
      }

      function makePlayerCar() {
        var g = new THREE.Group();
        var bodyM = K.mat(0xe8365d, { metal: 0.55, rough: 0.28 });
        var darkM = K.mat(0x8b1330, { metal: 0.4, rough: 0.4 });
        var glassM = K.mat(0x9fe8ff, { metal: 0.3, rough: 0.1, emissive: 0x1a4a66, emi: 0.35 });
        var body = new THREE.Mesh(K.boxGeo(2.0, 0.5, 3.9), bodyM);
        body.position.y = 0.52; g.add(body);
        var nose = new THREE.Mesh(K.boxGeo(1.7, 0.34, 1.1), bodyM);
        nose.position.set(0, 0.42, -2.2); g.add(nose);
        var tailBase = new THREE.Mesh(K.boxGeo(1.9, 0.36, 0.7), darkM);
        tailBase.position.set(0, 0.5, 2.0); g.add(tailBase);
        var cabin = new THREE.Mesh(K.boxGeo(1.55, 0.55, 1.5), glassM);
        cabin.position.set(0, 0.98, -0.1); g.add(cabin);
        var roof = new THREE.Mesh(K.boxGeo(1.5, 0.12, 1.3), bodyM);
        roof.position.set(0, 1.26, -0.05); g.add(roof);
        var spoiler = new THREE.Mesh(K.boxGeo(1.8, 0.09, 0.5), darkM);
        spoiler.position.set(0, 1.02, 2.15); g.add(spoiler);
        var spL = new THREE.Mesh(K.boxGeo(0.1, 0.4, 0.1), darkM); spL.position.set(-0.7, 0.82, 2.1); g.add(spL);
        var spR = spL.clone(); spR.position.x = 0.7; g.add(spR);
        var stripe = new THREE.Mesh(K.boxGeo(0.5, 0.03, 3.4), K.mat(0xffe27a, { basic: true }));
        stripe.position.set(0, 0.78, -0.1); g.add(stripe);
        var headL = new THREE.Mesh(K.boxGeo(0.42, 0.16, 0.14), K.mat(0xfff6c0, { basic: true }));
        headL.position.set(-0.62, 0.5, -2.76); g.add(headL);
        var headR = headL.clone(); headR.position.x = 0.62; g.add(headR);
        var tailL = new THREE.Mesh(K.boxGeo(0.5, 0.14, 0.12), K.mat(0xff3b5c, { basic: true }));
        tailL.position.set(-0.62, 0.58, 2.36); g.add(tailL);
        var tailR = tailL.clone(); tailR.position.x = 0.62; g.add(tailR);
        var wheels = [];
        [[-0.98, -1.3], [0.98, -1.3], [-0.98, 1.35], [0.98, 1.35]].forEach(function (p) {
          var wh = makeWheel(0.42, 0.32);
          wh.position.set(p[0], 0.42, p[1]);
          g.add(wh);
          wheels.push(wh);
        });
        var flames = [];
        [-0.5, 0.5].forEach(function (fx) {
          var fl = new THREE.Mesh(K.coneGeo(0.24, 1.1, 8), K.mat(0x7df3ff, { basic: true, opacity: 0.9 }));
          fl.rotation.x = -Math.PI / 2;
          fl.position.set(fx, 0.44, 2.7);
          fl.visible = false;
          g.add(fl);
          flames.push(fl);
        });
        g.userData = { wheels: wheels, flames: flames, body: body };
        return g;
      }

      function makeTrafficCar(color) {
        var g = new THREE.Group();
        var bodyM = K.mat(color, { metal: 0.45, rough: 0.4 });
        var body = new THREE.Mesh(K.boxGeo(1.9, 0.62, 3.6), bodyM);
        body.position.y = 0.62; g.add(body);
        var cabin = new THREE.Mesh(K.boxGeo(1.6, 0.5, 1.7), K.mat(0x2a3a56, { metal: 0.3, rough: 0.25 }));
        cabin.position.set(0, 1.1, 0.1); g.add(cabin);
        var wheelG = makeWheel(0.38, 0.28);
        [[-0.92, -1.15], [0.92, -1.15], [-0.92, 1.2], [0.92, 1.2]].forEach(function (p) {
          var wh = wheelG.clone();
          wh.position.set(p[0], 0.38, p[1]);
          g.add(wh);
        });
        var lampL = new THREE.Mesh(K.boxGeo(0.4, 0.16, 0.1), K.mat(0xfff2b0, { basic: true }));
        lampL.position.set(-0.55, 0.66, 1.82); g.add(lampL);
        var lampR = lampL.clone(); lampR.position.x = 0.55; g.add(lampR);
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

      function makePickup(kind) {
        var g = new THREE.Group();
        if (kind === 'fuel') {
          var can = new THREE.Mesh(K.boxGeo(1.0, 1.2, 0.7), K.mat(0x22c55e, { metal: 0.5, rough: 0.35, emissive: 0x0a3a1a, emi: 0.6 }));
          can.position.y = 0.8; g.add(can);
          var cap = new THREE.Mesh(K.cylGeo(0.14, 0.14, 0.24, 8), K.mat(0xd8dee8, { metal: 0.7 }));
          cap.position.set(0.2, 1.5, 0); g.add(cap);
          var ring = new THREE.Mesh(K.geo('pk1', function () { return new THREE.TorusGeometry(0.9, 0.07, 6, 16); }), K.mat(0x7dffcf, { basic: true }));
          ring.rotation.x = Math.PI / 2; ring.position.y = 0.9; g.add(ring);
          g.userData.ring = ring;
        } else {
          var bolt = new THREE.Mesh(K.geo('bolt', function () { return new THREE.OctahedronGeometry(0.5, 0); }), K.mat(0xffe27a, { metal: 0.4, rough: 0.2, emissive: 0x7a5a00, emi: 0.8 }));
          bolt.position.y = 1.0; bolt.scale.set(1, 1.6, 1); g.add(bolt);
          var ring2 = new THREE.Mesh(K.geo('pk2', function () { return new THREE.TorusGeometry(0.9, 0.07, 6, 16); }), K.mat(0xfff6c0, { basic: true }));
          ring2.rotation.x = Math.PI / 2; ring2.position.y = 0.5; g.add(ring2);
          g.userData.ring = ring2;
        }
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
        var kind = Math.random() < 0.6 ? 'fuel' : 'boost';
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
        state.status = 'clear';
        state.clearT = 0;
        var bonus = 800 * state.stage;
        state.score += bonus;
        banner('STAGE ' + state.stage + ' CLEAR!', 'clear', 2.6);
        for (var i = 0; i < 6; i++) fx.burst(rand(-4, 4), rand(1, 3), rand(-10, -2), i % 2 ? 0xffe27a : 0x7df3ff, 10, 8, { gravity: 3 });
      }

      function crash() {
        if (state.crashCd > 0) return;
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
          if (Math.abs(pu.x - st.carX) < 1.8 && Math.abs(pu.z) < 2.6) {
            if (pu.kind === 'fuel') {
              st.fuel = Math.min(100, st.fuel + 45);
              st.timeLeft += 4;
              st.score += 200;
              banner('⛽ 연료 +45 · 시간 +4초', 'pick', 0.9);
            } else {
              st.boost = Math.min(100, st.boost + 40);
              st.score += 150;
              banner('⚡ 부스트 충전!', 'pick', 0.9);
            }
            fx.burst(pu.x, 1.2, pu.z, 0x7dffcf, 10, 6);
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

      return {
        destroy: function () {
          destroyed = true;
          if (rafId) window.cancelAnimationFrame(rafId);
          try { ro.disconnect(); } catch (e) {}
          try { ac.abort(); } catch (e) {}
          renderer.dispose();
        }
      };
    }
  });
})();
