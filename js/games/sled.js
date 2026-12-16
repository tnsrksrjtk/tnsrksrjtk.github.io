/* 동구 아케이드 — 게임 8: 강아지 썰매 3D (Three.js 입체 눈밭 러너 · 아담한 강아지) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var THREE = window.THREE;
  var K = window.Kit3D;

  var W = 480, H = 640;
  var BEST_KEY = 'best_sled';
  var TRACK_W = 13;
  var TAU = Math.PI * 2;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rand(a, b) { return a + Math.random() * (b - a); }

  Arcade.register({
    id: 'sled',
    title: '강아지 썰매 3D',
    emoji: '🛷',
    theme: 'sled',
    tags: ['액션', '3D', '러너'],
    desc: '입체 눈밭을 달리는 3D 강아지 썰매! 아담해진 강아지와 함께 장애물을 피하고 뼈다귀·선물을 모으세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    guide:
      '<h2>게임 방법</h2>' +
      '<ul>' +
        '<li>3D 눈밭 트랙을 강아지 썰매가 질주합니다. <strong>◀ ▶</strong>로 좌우 이동, <strong>⬆ 점프</strong>로 바위·눈덩이를 넘으세요.</li>' +
        '<li>강아지와 썰매를 <strong>아담하게 줄여</strong> 앞길이 시원하게 보입니다. 멀리 있는 장애물과 아이템을 미리 확인하세요.</li>' +
        '<li><strong>나무(🌲)</strong>는 높아서 뛰어넘을 수 없어요 — 좌우로 피해야 합니다. <strong>바위·눈덩이</strong>는 점프로 넘을 수 있어요.</li>' +
        '<li>🦴 뼈다귀(+100점), 🎁 선물(+300점)을 모으며 목표 거리에 도달하면 <strong>STAGE CLEAR!</strong> 다음 스테이지는 더 빠르고 눈보라가 거세집니다.</li>' +
        '<li>장애물에 부딪히면 하트가 하나 줄어요. 하트 3개가 모두 사라지면 게임 오버, 클리어할 때마다 하트 1개를 회복합니다.</li>' +
        '<li>PC: <span class="kbd">←→</span>/<span class="kbd">AD</span> 이동 · <span class="kbd">↑</span>/<span class="kbd">W</span>/<span class="kbd">Space</span> 점프. 모바일: ◀ ▶ · ⬆ 점프 버튼.</li>' +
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
              '<h1>🛷 강아지 썰매 3D</h1>' +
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
              '<canvas class="sl-canvas" id="sl-canvas" role="img" aria-label="강아지 썰매 3D 게임 화면"></canvas>' +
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

      var track = new THREE.Mesh(new THREE.PlaneGeometry(TRACK_W, 600), K.mat(0xb4cfea, { rough: 1 }));
      track.rotation.x = -Math.PI / 2;
      track.position.set(0, 0.012, -200);
      scene.add(track);

      // 썰매 자국 (두 줄)
      var grooves = [];
      for (var gr = 0; gr < 2; gr++) {
        for (var gn = 0; gn < 40; gn++) {
          var gm = new THREE.Mesh(K.boxGeo(0.16, 0.01, 4.2), K.mat(0x9dbde0, { basic: true, opacity: 0.8 }));
          gm.position.set((gr ? 1 : -1) * 0.7, 0.02, -gn * 7);
          scene.add(gm);
          grooves.push(gm);
        }
      }

      // 트랙 가장자리 눈더미
      var banks = [];
      for (var bi = 0; bi < 24; bi++) {
        var bm = new THREE.Mesh(K.sphereGeo(1, 8), K.mat(0xeaf4ff, { rough: 1, flat: true }));
        bm.scale.set(rand(1.4, 2.6), rand(0.5, 0.9), rand(1.4, 2.6));
        bm.position.set((bi % 2 ? 1 : -1) * (TRACK_W / 2 + 1.1), 0.1, -bi * 14);
        scene.add(bm);
        banks.push(bm);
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
          speed: 26, dogX: 0, dogY: 0, vy: 0, jumping: false,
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
        state.goal = 380 + (n - 1) * 130;
        state.dist = 0;
        state.speed = 26 + (n - 1) * 3.4;
        state.hearts = Math.min(3, state.hearts + 1);
        state.dogX = 0;
        state.dogY = 0;
        state.vy = 0;
        state.status = 'playing';
        state.clearT = 0;
        state.blizzard = 0.15 + Math.min(0.5, (n - 1) * 0.12);
        state.spawnZ = -70;
        state.itemZ = -50;
        for (var i = 0; i < obstacles.length; i++) scene.remove(obstacles[i].mesh);
        obstacles.length = 0;
        for (var j = 0; j < items.length; j++) scene.remove(items[j].mesh);
        items.length = 0;
        banner('STAGE ' + n, 'stage', 2.0);
      }

      function spawnObstacle(z) {
        var r = Math.random();
        var kind = r < 0.45 ? 'tree' : r < 0.75 ? 'rock' : 'snowball';
        var m = kind === 'tree' ? makeTree() : kind === 'rock' ? makeRock() : makeSnowball();
        var lane = Math.floor(rand(0, 5));
        var x = -TRACK_W / 2 + 1.3 + lane * ((TRACK_W - 2.6) / 4);
        m.position.set(x, 0, z);
        m.rotation.y = rand(0, TAU);
        scene.add(m);
        obstacles.push({ mesh: m, kind: kind, x: x, z: z, hit: false, r: kind === 'tree' ? 0.95 : 0.8 });
      }

      function spawnItem(z) {
        var kind = Math.random() < 0.65 ? 'bone' : 'gift';
        var m = kind === 'bone' ? makeBone() : makeGift();
        var lane = Math.floor(rand(0, 5));
        var x = -TRACK_W / 2 + 1.3 + lane * ((TRACK_W - 2.6) / 4);
        m.position.set(x, 0, z);
        scene.add(m);
        items.push({ mesh: m, kind: kind, x: x, z: z, t: rand(0, TAU) });
      }

      function hitObstacle(o) {
        if (state.invuln > 0) return;
        o.hit = true;
        state.hearts--;
        state.invuln = 1.3;
        state.speed = Math.max(12, state.speed * 0.55);
        banner('쿵! 하트 −1', 'warn', 0.9);
        var p = worldPos(o.x, o.z);
        fx.burst(p.x, 0.6, p.z, 0xffffff, 12, 6, { gravity: 5 });
        if (state.hearts <= 0) gameOver('장애물에 부딪혔습니다');
      }

      function worldPos(x, z) { return { x: x, z: z }; }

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
        var bonus = 400 * state.stage;
        state.score += bonus;
        banner('STAGE ' + state.stage + ' CLEAR!', 'clear', 2.6);
      }

      function jump() {
        if (state.status !== 'playing') return;
        if (state.dogY <= 0.01) {
          state.vy = 8.4;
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
          st.vy -= 24 * dt;
          st.dogY = Math.max(0, st.dogY + st.vy * dt);
          if (st.dogY === 0) st.vy = 0;
        }

        if (st.invuln > 0) st.invuln -= dt;

        // 속도 회복
        var target = 26 + (st.stage - 1) * 3.4;
        st.speed = K.lerp(st.speed, target, 1 - Math.pow(0.25, dt));
        st.dist += st.speed * dt * 0.42;

        // 스폰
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

        // 장애물 진행
        for (var i = obstacles.length - 1; i >= 0; i--) {
          var o = obstacles[i];
          o.z += st.speed * dt;
          o.mesh.position.z = o.z;
          if (!o.hit && Math.abs(o.x - st.dogX) < o.r + 0.42 && Math.abs(o.z + 0.6) < 1.5) {
            if (o.kind === 'tree' || st.dogY < 1.15) hitObstacle(o);
          }
          if (o.z > 6) { scene.remove(o.mesh); obstacles.splice(i, 1); }
        }

        // 아이템
        for (var j = items.length - 1; j >= 0; j--) {
          var it = items[j];
          it.t += dt;
          it.z += st.speed * dt;
          it.mesh.position.z = it.z;
          it.mesh.position.y = Math.sin(it.t * 3) * 0.12;
          it.mesh.rotation.y += dt * 1.6;
          it.mesh.userData.halo.rotation.z += dt * 2.4;
          if (Math.abs(it.x - st.dogX) < 1.1 && Math.abs(it.z + 0.4) < 1.5) {
            var gain = it.kind === 'bone' ? 100 : 300;
            st.score += gain;
            banner(it.kind === 'bone' ? '🦴 +100' : '🎁 +300', 'pick', 0.7);
            fx.burst(it.x, 0.8, it.z, it.kind === 'bone' ? 0xfff4dc : 0xffc83d, 10, 4);
            scene.remove(it.mesh);
            items.splice(j, 1);
            continue;
          }
          if (it.z > 6) { scene.remove(it.mesh); items.splice(j, 1); }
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
            fl.mesh.position.set(rand(-TRACK_W / 2 - 4, TRACK_W / 2 + 4), rand(6, 12), -rand(50, 70));
          }
          if (fl.mesh.position.y < 0.2) fl.mesh.position.y = rand(6, 12);
        }

        // 배경 스크롤
        var scroll = st.speed * dt;
        for (var g = 0; g < grooves.length; g++) {
          var gm = grooves[g];
          gm.position.z += scroll;
          if (gm.position.z > 6) gm.position.z -= 280;
        }
        for (var b = 0; b < banks.length; b++) {
          var bm = banks[b];
          bm.position.z += scroll;
          if (bm.position.z > 8) bm.position.z -= 336;
        }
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
        rig.position.set(st.dogX, st.dogY, 0);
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
        shadow.position.set(st.dogX, 0.03, -0.4);
        shadow.scale.set(1.5 * RIG_SCALE * sh, 1, 2.6 * RIG_SCALE * sh);
        shadow.material.opacity = 0.16 * sh;
        // 흔들림 (저속/피격)
        if (st.invuln > 0) {
          rig.rotation.z += Math.sin(st.time * 40) * 0.05;
        }
        // 카메라
        camera.position.x = K.lerp(camera.position.x, st.dogX * 0.26, 0.14);
        camera.position.y = K.lerp(camera.position.y, 3.1 + st.dogY * 0.18, 0.12);
        camera.lookAt(st.dogX * 0.2, 0.85 + st.dogY * 0.25, -12);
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
        if (state.status === 'playing') update(dt);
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
