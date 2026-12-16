/* 동구 아케이드 — 게임 9: 동구 닌자 액션 (2.5D/횡스크롤 액션 · Three.js) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var THREE = window.THREE;

  var BEST_KEY = 'best_action';
  var ASPECT = 640 / 400;
  var TAU = Math.PI * 2;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function mulberry(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ── 공용 키트 (js/kit3d.js) ─────────────────── */
  var K = window.Kit3D;
  var geo = K.geo, boxGeo = K.boxGeo, mat = K.mat, box = K.box, put = K.put;

  /* ── 캐릭터 빌더 ──────────────────────────────── */
  function makeHero() {
    var g = new THREE.Group();
    var skin = mat(0xf3c99b, { rough: 0.8 });
    var suit = mat(0x1f2a5c, { rough: 0.6 });
    var suit2 = mat(0x2f3f86, { rough: 0.6 });
    var scarfM = mat(0xe8365d, { rough: 0.7 });

    var hips = new THREE.Group(); hips.position.y = 1.0; g.add(hips);

    // torso
    var torso = new THREE.Mesh(boxGeo(0.62, 0.72, 0.42), suit);
    torso.position.y = 0.36; hips.add(torso);
    var chest = new THREE.Mesh(boxGeo(0.66, 0.24, 0.46), suit2);
    chest.position.y = 0.56; hips.add(chest);

    // head
    var head = new THREE.Group(); head.position.y = 0.92; hips.add(head);
    var face = new THREE.Mesh(geo('heroHead', function () { return new THREE.SphereGeometry(0.26, 14, 12); }), skin);
    head.add(face);
    var mask = new THREE.Mesh(boxGeo(0.54, 0.16, 0.54), suit);
    mask.position.set(0, 0.06, 0); head.add(mask);
    var band = new THREE.Mesh(boxGeo(0.56, 0.09, 0.56), mat(0xe8365d));
    band.position.set(0, 0.13, 0); head.add(band);
    var knot = new THREE.Mesh(boxGeo(0.12, 0.12, 0.12), mat(0xe8365d));
    knot.position.set(-0.27, 0.1, -0.18); head.add(knot);
    // scarf tail (animated)
    var scarf = new THREE.Group(); scarf.position.set(-0.24, 0.86, -0.06); g.add(scarf);
    var scarf1 = new THREE.Mesh(boxGeo(0.5, 0.14, 0.1), scarfM); scarf1.position.x = -0.24; scarf.add(scarf1);
    var scarf2 = new THREE.Mesh(boxGeo(0.46, 0.11, 0.09), mat(0xc81f3a)); scarf2.position.set(-0.68, -0.06, 0.02); scarf.add(scarf2);

    // arms
    function arm(side) {
      var sh = new THREE.Group(); sh.position.set(0.34 * side, 0.6, 0); hips.add(sh);
      var up = new THREE.Mesh(boxGeo(0.2, 0.42, 0.2), suit); up.position.y = -0.2; sh.add(up);
      var el = new THREE.Group(); el.position.y = -0.4; sh.add(el);
      var lo = new THREE.Mesh(boxGeo(0.18, 0.38, 0.18), suit2); lo.position.y = -0.18; el.add(lo);
      return { sh: sh, el: el };
    }
    var armL = arm(-1), armR = arm(1);
    // 검 — 손에서 칼날이 앞쪽으로 뻗도록 기울여 쥐어 팔·검 실루엣이 또렷하게 보이게 한다
    var sword = new THREE.Group(); sword.position.y = -0.38; armR.el.add(sword);
    sword.rotation.z = -1.15;
    var grip = new THREE.Mesh(boxGeo(0.09, 0.24, 0.09), mat(0x2a1b12)); grip.position.y = -0.07; sword.add(grip);
    var pommel = new THREE.Mesh(boxGeo(0.13, 0.08, 0.13), mat(0xffc83d, { metal: 0.6, rough: 0.3 })); pommel.position.y = -0.2; sword.add(pommel);
    var guard = new THREE.Mesh(boxGeo(0.3, 0.06, 0.12), mat(0xffc83d, { metal: 0.6, rough: 0.3 })); guard.position.y = 0.02; sword.add(guard);
    var blade = new THREE.Mesh(boxGeo(0.09, 1.2, 0.3), mat(0xdff6ff, { metal: 0.85, rough: 0.12, emissive: 0x2a6a8a, emi: 0.5 }));
    blade.position.y = 0.66; sword.add(blade);
    var edge = new THREE.Mesh(boxGeo(0.05, 1.16, 0.1), mat(0xffffff, { basic: true }));
    edge.position.set(0, 0.66, 0.13); sword.add(edge);
    var tip = new THREE.Mesh(boxGeo(0.13, 0.2, 0.3), mat(0xbff4ff, { basic: true }));
    tip.position.y = 1.26; sword.add(tip);

    // legs
    function leg(side) {
      var hp = new THREE.Group(); hp.position.set(0.17 * side, -0.02, 0); hips.add(hp);
      var th = new THREE.Mesh(boxGeo(0.24, 0.46, 0.24), suit); th.position.y = -0.22; hp.add(th);
      var kn = new THREE.Group(); kn.position.y = -0.44; hp.add(kn);
      var sh = new THREE.Mesh(boxGeo(0.21, 0.44, 0.21), suit2); sh.position.y = -0.22; kn.add(sh);
      var foot = new THREE.Mesh(boxGeo(0.26, 0.12, 0.38), mat(0x14182e)); foot.position.set(0.05, -0.46, 0.07); kn.add(foot);
      return { hp: hp, kn: kn };
    }
    var legL = leg(-1), legR = leg(1);

    g.userData = { hips: hips, head: head, armL: armL, armR: armR, legL: legL, legR: legR, scarf: scarf, sword: sword, blade: blade };
    return g;
  }

  function makeGrunt(tint) {
    var g = new THREE.Group();
    var body = new THREE.Mesh(boxGeo(0.66, 0.78, 0.44), mat(tint, { rough: 0.65 }));
    body.position.y = 0.95; g.add(body);
    var head = new THREE.Mesh(geo('gHead', function () { return new THREE.SphereGeometry(0.25, 12, 10); }), mat(0x8a5b3a, { rough: 0.85 }));
    head.position.y = 1.52; g.add(head);
    var helm = new THREE.Mesh(geo('gHelm', function () { return new THREE.ConeGeometry(0.34, 0.3, 8); }), mat(0x2b2b3a, { flat: true }));
    helm.position.y = 1.72; g.add(helm);
    var belt = new THREE.Mesh(boxGeo(0.7, 0.12, 0.48), mat(0xffcf3d, { metal: 0.4, rough: 0.4 }));
    belt.position.y = 0.72; g.add(belt);
    var pike = new THREE.Mesh(boxGeo(0.07, 1.5, 0.07), mat(0x6b4a2f));
    pike.position.set(0.48, 1.0, 0); pike.rotation.z = -0.18; g.add(pike);
    var tip = new THREE.Mesh(geo('gTip', function () { return new THREE.ConeGeometry(0.11, 0.34, 6); }), mat(0xd7e4ff, { metal: 0.8, rough: 0.2 }));
    tip.position.set(0.6, 1.78, 0); tip.rotation.z = -0.18; g.add(tip);
    var legA = new THREE.Mesh(boxGeo(0.2, 0.56, 0.2), mat(0x232338)); legA.position.set(-0.17, 0.3, 0); g.add(legA);
    var legB = new THREE.Mesh(boxGeo(0.2, 0.56, 0.2), mat(0x232338)); legB.position.set(0.17, 0.3, 0); g.add(legB);
    g.userData = { body: body, legA: legA, legB: legB };
    return g;
  }

  function makeArcher() {
    var g = new THREE.Group();
    var robe = new THREE.Mesh(geo('aRobe', function () { return new THREE.CylinderGeometry(0.24, 0.44, 1.1, 8); }), mat(0x6b3fd4, { flat: true, rough: 0.7 }));
    robe.position.y = 0.95; g.add(robe);
    var head = new THREE.Mesh(geo('aHead', function () { return new THREE.SphereGeometry(0.23, 12, 10); }), mat(0x8a5b3a));
    head.position.y = 1.62; g.add(head);
    var hood = new THREE.Mesh(geo('aHood', function () { return new THREE.ConeGeometry(0.32, 0.46, 8); }), mat(0x4a2a9e, { flat: true }));
    hood.position.y = 1.82; g.add(hood);
    var bow = new THREE.Mesh(geo('aBow', function () { return new THREE.TorusGeometry(0.42, 0.05, 6, 14, Math.PI * 1.15); }), mat(0xc98a3a));
    bow.position.set(0.36, 1.05, 0.1); bow.rotation.z = -0.5; bow.rotation.y = Math.PI / 2; g.add(bow);
    g.userData = { robe: robe };
    return g;
  }

  function makeBoss() {
    var g = new THREE.Group();
    var body = new THREE.Mesh(boxGeo(2.0, 2.2, 1.3), mat(0x8c1c2c, { rough: 0.6 }));
    body.position.y = 2.3; g.add(body);
    var plate = new THREE.Mesh(boxGeo(2.1, 0.5, 1.4), mat(0xffc83d, { metal: 0.5, rough: 0.35, emissive: 0x5a3600, emi: 0.4 }));
    plate.position.y = 2.85; g.add(plate);
    var head = new THREE.Mesh(geo('bHead', function () { return new THREE.SphereGeometry(0.52, 16, 12); }), mat(0xe8c39a));
    head.position.y = 3.72; g.add(head);
    var helm = new THREE.Mesh(geo('bHelm', function () { return new THREE.ConeGeometry(0.72, 0.7, 8); }), mat(0x2b2b3a, { flat: true, metal: 0.4, rough: 0.5 }));
    helm.position.y = 4.2; g.add(helm);
    var hornL = new THREE.Mesh(geo('bHorn', function () { return new THREE.ConeGeometry(0.14, 0.7, 6); }), mat(0xffc83d, { metal: 0.7, rough: 0.3 }));
    hornL.position.set(-0.62, 4.16, 0); hornL.rotation.z = 0.7; g.add(hornL);
    var hornR = hornL.clone(); hornR.position.x = 0.62; hornR.rotation.z = -0.7; g.add(hornR);
    var mask = new THREE.Mesh(boxGeo(1.04, 0.22, 1.06), mat(0x1a1a26)); mask.position.y = 3.84; g.add(mask);
    var eyeM = new THREE.MeshBasicMaterial({ color: 0xff3b3b });
    var eyeL = new THREE.Mesh(geo('bEye', function () { return new THREE.SphereGeometry(0.09, 8, 6); }), eyeM);
    eyeL.position.set(-0.2, 3.76, 0.52); g.add(eyeL);
    var eyeR = eyeL.clone(); eyeR.position.x = 0.2; g.add(eyeR);
    var cape = new THREE.Mesh(boxGeo(2.1, 1.9, 0.12), mat(0x3a0d16, { rough: 0.9 }));
    cape.position.set(0, 2.2, -0.72); g.add(cape);
    var armL = new THREE.Mesh(boxGeo(0.42, 1.2, 0.42), mat(0x8c1c2c)); armL.position.set(-1.16, 2.5, 0); g.add(armL);
    var armR = armL.clone(); armR.position.x = 1.16; g.add(armR);
    var sword = new THREE.Mesh(boxGeo(0.16, 2.6, 0.3), mat(0xdff6ff, { metal: 0.85, rough: 0.14, emissive: 0x3a8ab0, emi: 0.5 }));
    sword.position.set(1.5, 2.2, 0.1); sword.rotation.z = -0.25; g.add(sword);
    var legL = new THREE.Mesh(boxGeo(0.5, 1.3, 0.5), mat(0x2b2b3a)); legL.position.set(-0.5, 0.65, 0); g.add(legL);
    var legR = legL.clone(); legR.position.x = 0.5; g.add(legR);
    g.userData = { body: body, head: head, cape: cape, sword: sword, armL: armL, armR: armR };
    return g;
  }

  function makeShuriken() {
    var g = new THREE.Group();
    var core = new THREE.Mesh(geo('shCore', function () { return new THREE.CylinderGeometry(0.12, 0.12, 0.06, 8); }), mat(0xd7e4ff, { metal: 0.9, rough: 0.2, emissive: 0x224466, emi: 0.6 }));
    core.rotation.x = Math.PI / 2; g.add(core);
    for (var i = 0; i < 4; i++) {
      var bl = new THREE.Mesh(boxGeo(0.5, 0.1, 0.04), mat(0xa9c8f0, { metal: 0.8, rough: 0.3 }));
      bl.rotation.z = i * Math.PI / 2;
      g.add(bl);
    }
    g.position.z = 0.2;
    return g;
  }

  function makeGem(color) {
    var g = new THREE.Group();
    var core = new THREE.Mesh(geo('gem', function () { return new THREE.OctahedronGeometry(0.3, 0); }), mat(color, { metal: 0.4, rough: 0.15, emissive: color, emi: 0.55 }));
    g.add(core);
    var halo = new THREE.Mesh(geo('halo', function () { return new THREE.TorusGeometry(0.44, 0.035, 6, 14); }), mat(0xffe27a, { basic: true }));
    halo.rotation.x = Math.PI / 2; g.add(halo);
    g.userData = { core: core, halo: halo };
    return g;
  }

  /* ── 게임 등록 ───────────────────────────────── */
  Arcade.register({
    id: 'action',
    title: '동구 닌자 액션',
    emoji: '⚔️',
    theme: 'action',
    tags: ['액션', '보스전'],
    desc: '입체 성벽을 달리는 횡스크롤 액션! 2단 점프와 슬라이딩, 화려한 검기로 적을 베고 스테이지 끝 보스를 쓰러뜨리세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    guide:
      '<h2>게임 방법</h2>' +
      '<ul>' +
        '<li><strong>▶</strong>로 달리고 <strong>⬆ 점프</strong>는 공중에서 한 번 더 눌러 <strong>2단 점프</strong>! 발판 위로 올라가 보석을 모으세요.</li>' +
        '<li><strong>⚔ 베기</strong>로 앞의 적을 벱니다. 검기가 화면을 가르며 지나가는 순간이 판정입니다.</li>' +
        '<li><strong>↓ 슬라이드</strong>는 몸을 낮게 눕혀 적의 창을 피하고 빠르게 빠져나갈 때 좋아요.</li>' +
        '<li>스테이지 끝에 도착하면 <strong>보스전</strong>이 시작됩니다. 보스의 돌진·내려찍기·표창을 피하면서 베어 쓰러뜨리면 <strong>STAGE CLEAR</strong>!</li>' +
        '<li>체력은 하트 3개. 구덩이에 빠지거나 적에게 부딪히면 하나씩 줄어들고, 0이 되면 게임 오버입니다.</li>' +
        '<li>PC: <span class="kbd">←</span><span class="kbd">→</span> 이동 · <span class="kbd">↑</span>/<span class="kbd">Space</span> 점프 · <span class="kbd">Z</span> 베기 · <span class="kbd">↓</span> 슬라이드. 모바일: 화면 아래 버튼.</li>' +
      '</ul>' +
      '<p>점수는 최고 기록으로 내 브라우저에만 저장됩니다.</p>',

    mount: function (root) {
      if (!THREE) {
        root.innerHTML = '<div class="doc"><h1>그래픽을 불러오지 못했어요</h1><p>페이지를 새로고침해 주세요.</p></div>';
        return null;
      }

      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>⚔️ 동구 닌자 액션</h1>' +
              '<p class="sub">입체 성벽을 달리며 적을 베어라! 스테이지 끝엔 보스가 기다린다</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">점수</span><span class="val" id="ac-score">0</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="ac-best">0</span></div>' +
              '<div class="pill"><span class="lbl">스테이지</span><span class="val" id="ac-stage">1</span></div>' +
              '<div class="pill"><span class="lbl">체력</span><span class="val ac-hearts" id="ac-life">♥♥♥</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="ac-root">' +
            '<div class="ac-stage-wrap" id="ac-wrap">' +
              '<canvas class="ac-canvas" id="ac-canvas" role="img" aria-label="동구 닌자 액션 게임 화면"></canvas>' +
              '<div class="ac-boss" id="ac-bossbar" hidden>' +
                '<span class="ac-boss-lbl">BOSS</span>' +
                '<div class="ac-boss-track"><i id="ac-bossfill"></i></div>' +
              '</div>' +
              '<div class="ac-banner" id="ac-banner" aria-live="polite"></div>' +
              '<div class="ac-pops" id="ac-pops" aria-hidden="true"></div>' +
              '<div class="result-overlay" id="ac-overlay" role="dialog" aria-label="게임 결과">' +
                '<h3 id="ac-ovtitle">GAME OVER</h3>' +
                '<p id="ac-ovsub"></p>' +
                '<div class="new-record" id="ac-newrec" hidden>🏆 새 기록!</div>' +
                '<div class="big" id="ac-ovscore">0</div>' +
                '<div class="ov-actions"><button class="btn primary" type="button" id="ac-retry">다시 도전</button></div>' +
              '</div>' +
            '</div>' +
            '<div class="ac-controls" id="ac-controls">' +
              '<div class="ac-pad">' +
                '<button class="pad-btn ac-move" type="button" data-k="left" aria-label="왼쪽">◀</button>' +
                '<button class="pad-btn ac-move" type="button" data-k="right" aria-label="오른쪽">▶</button>' +
              '</div>' +
              '<div class="ac-acts">' +
                '<button class="pad-btn ac-act" type="button" data-k="slide">↓ 슬라이드</button>' +
                '<button class="pad-btn ac-act atk" type="button" data-k="attack">⚔ 베기</button>' +
                '<button class="pad-btn ac-act jmp" type="button" data-k="jump">⬆ 점프</button>' +
              '</div>' +
            '</div>' +
            '<p class="ac-hint">PC: <span class="kbd">←</span><span class="kbd">→</span> 이동 · <span class="kbd">↑</span>/<span class="kbd">Space</span> 점프(2단) · <span class="kbd">Z</span> 베기 · <span class="kbd">↓</span> 슬라이드</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var wrap = $('ac-wrap');
      var canvas = $('ac-canvas');
      var overlay = $('ac-overlay');
      var ovTitle = $('ac-ovtitle');
      var ovSub = $('ac-ovsub');
      var ovScore = $('ac-ovscore');
      var ovNewRec = $('ac-newrec');
      var retryBtn = $('ac-retry');
      var scoreEl = $('ac-score');
      var bestEl = $('ac-best');
      var stageEl = $('ac-stage');
      var lifeEl = $('ac-life');
      var bossBar = $('ac-bossbar');
      var bossFill = $('ac-bossfill');
      var bannerEl = $('ac-banner');
      var popsEl = $('ac-pops');

      var storedBest = Number(Arcade.storage.get(BEST_KEY, 0)) || 0;

      /* ── Three.js 기본 씬 ─────────────────────── */
      var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      renderer.outputEncoding = THREE.sRGBEncoding;

      var scene = new THREE.Scene();
      scene.background = new THREE.Color(0x8fc7ff);
      scene.fog = new THREE.Fog(0xa8d4ff, 60, 150);

      var camera = new THREE.PerspectiveCamera(40, ASPECT, 0.5, 400);
      var camX = 6;
      var camShake = 0;

      var ATTACK_T = 0.34;

      var hemi = new THREE.HemisphereLight(0xd6ecff, 0x4a5a3e, 0.62);
      scene.add(hemi);
      var sun = new THREE.DirectionalLight(0xfff2d0, 0.92);
      sun.position.set(-14, 26, 18);
      scene.add(sun);
      var rim = new THREE.DirectionalLight(0x8fd0ff, 0.28);
      rim.position.set(18, 10, -18);
      scene.add(rim);

      /* 하늘 배경 (카메라를 따라다니는 그라데이션 판) */
      function skyTexture() {
        var cv = document.createElement('canvas');
        cv.width = 256; cv.height = 512;
        var g = cv.getContext('2d');
        var gr = g.createLinearGradient(0, 0, 0, 512);
        gr.addColorStop(0, '#2f7fe0');
        gr.addColorStop(0.45, '#8ec8ff');
        gr.addColorStop(0.78, '#dcefff');
        gr.addColorStop(1, '#ffe9c6');
        g.fillStyle = gr; g.fillRect(0, 0, 256, 512);
        // 해
        g.globalAlpha = 0.85;
        var sun_ = g.createRadialGradient(186, 96, 4, 186, 96, 64);
        sun_.addColorStop(0, '#fffdf0');
        sun_.addColorStop(0.4, 'rgba(255,240,190,.8)');
        sun_.addColorStop(1, 'rgba(255,240,190,0)');
        g.fillStyle = sun_; g.beginPath(); g.arc(186, 96, 64, 0, TAU); g.fill();
        g.globalAlpha = 1;
        // 구름
        g.fillStyle = 'rgba(255,255,255,.75)';
        var clouds = [[40, 150, 46, 18], [120, 128, 60, 16], [200, 178, 52, 15], [70, 210, 38, 12], [220, 120, 34, 12]];
        for (var i = 0; i < clouds.length; i++) {
          var c = clouds[i];
          g.beginPath();
          g.ellipse(c[0], c[1], c[2], c[3], 0, 0, TAU);
          g.ellipse(c[0] + c[2] * 0.6, c[1] + 4, c[2] * 0.55, c[3] * 0.85, 0, 0, TAU);
          g.fill();
        }
        var tex = new THREE.CanvasTexture(cv);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
      }
      var skyPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(360, 180),
        new THREE.MeshBasicMaterial({ map: skyTexture(), depthWrite: false, fog: false })
      );
      skyPlane.position.set(0, 30, -120);
      scene.add(skyPlane);

      /* 원경 산맥 */
      var mountains = new THREE.Group();
      scene.add(mountains);
      (function () {
        var rnd = mulberry(7311);
        for (var i = 0; i < 26; i++) {
          var h = 22 + rnd() * 26;
          var r = 14 + rnd() * 16;
          var m = new THREE.Mesh(geo('mt' + Math.round(h), function () { return new THREE.ConeGeometry(1, 1, 4); }),
            mat(rnd() > 0.5 ? 0x54789f : 0x436590, { flat: true, rough: 1 }));
          m.scale.set(r, h, r * 0.8);
          m.position.set(-120 + i * 12 + rnd() * 6, h / 2 - 4, -95 - rnd() * 18);
          m.rotation.y = rnd() * TAU;
          mountains.add(m);
        }
      })();

      /* ── 스테이지 월드 (스테이지마다 다시 만든다) ── */
      var world = new THREE.Group();
      scene.add(world);
      var worldSpec = null;

      function clearWorld() {
        while (world.children.length) {
          var c = world.children.pop();
          c.traverse && c.traverse(function (o) { /* 지오메트리는 캐시 공유 */ });
        }
      }

      function buildWorld(stage) {
        clearWorld();
        var rnd = mulberry(1000 + stage * 37);
        var len = 150 + (stage - 1) * 34;
        var pits = [];
        var px = 46;
        while (px < len - 26) {
          pits.push({ x0: px, w: 5.5 + rnd() * 2.5 });
          px += 36 + rnd() * 24;
        }
        var platf = [];
        var platforms = [];
        for (var i = 0; i < pits.length; i++) {
          var p = pits[i];
          platforms.push({ x: p.x0 - 2, y: 2.7, w: 4.4 });       // 구덩이 앞 디딤돌
          platforms.push({ x: p.x0 + p.w * 0.55, y: 4.6, w: 4.0 });
          platforms.push({ x: p.x0 + p.w + 2.4, y: 2.6, w: 4.2 });
        }
        for (var k = 0; k < 3; k++) {
          platforms.push({ x: 26 + k * 40, y: 5.0, w: 5.0 });
        }
        var step = Math.max(1.6, 3 - stage * 0.15);

        // 잔디 지면
        var groundSegs = [];
        var cursor = -30;
        for (var j = 0; j < pits.length; j++) {
          groundSegs.push({ x0: cursor, x1: pits[j].x0 });
          cursor = pits[j].x0 + pits[j].w;
        }
        groundSegs.push({ x0: cursor, x1: len + 60 });

        for (var s = 0; s < groundSegs.length; s++) {
          var seg = groundSegs[s];
          var w = seg.x1 - seg.x0;
          var mid = (seg.x0 + seg.x1) / 2;
          var grass = box(w, 4, 34, 0x3d8c4c, { rough: 0.95, flat: true });
          put(grass, mid, -2, 0); world.add(grass);
          var soil = box(w, 3, 34.2, 0x6b4a2f, { rough: 1 });
          put(soil, mid, -5.2, 0); world.add(soil);
          var top = box(w, 0.28, 34, 0x58b45f, { rough: 0.9 });
          put(top, mid, 0.04, 0); world.add(top);
          // 길
          var path = box(w, 0.14, 7.4, 0xc9b792, { rough: 0.95 });
          put(path, mid, 0.16, 2.2); world.add(path);
          // 앞쪽 낭떠러지 바위
          var rock = box(w, 2.2, 3.2, 0x8b7a63, { flat: true, rough: 1 });
          put(rock, mid, -0.9, 9.6); world.add(rock);
        }

        // 구덩이(어두운 골짜기)
        for (var q = 0; q < pits.length; q++) {
          var pit = pits[q];
          var pw = pit.w;
          var floor = box(pw, 0.4, 32, 0x1a2338, { rough: 1 });
          put(floor, pit.x0 + pw / 2, -14, 0); world.add(floor);
          var back = box(pw, 26, 1, 0x243350, { rough: 1 });
          put(back, pit.x0 + pw / 2, -13, -13); world.add(back);
          var fogLight = new THREE.Mesh(geo('pitGlow', function () { return new THREE.PlaneGeometry(1, 1); }),
            new THREE.MeshBasicMaterial({ color: 0x2b6b9e, transparent: true, opacity: 0.35 }));
          fogLight.scale.set(pw, 16, 1);
          put(fogLight, pit.x0 + pw / 2, -6, -12.4);
          world.add(fogLight);
        }

        // 발판(돌 + 잔디)
        for (var pi = 0; pi < platforms.length; pi++) {
          var pf = platforms[pi];
          var base = box(pf.w, 0.9, 3.6, 0x9a8b74, { flat: true, rough: 0.95 });
          put(base, pf.x, pf.y,
            pf.y > 3.5 ? -1.2 : 0.4);
          world.add(base);
          var moss = box(pf.w, 0.22, 3.7, 0x6fbf66, { rough: 0.9 });
          put(moss, pf.x, pf.y + 0.52, pf.y > 3.5 ? -1.2 : 0.4);
          world.add(moss);
          pf.z = pf.y > 3.5 ? -1.2 : 0.4;
        }
        platf = platforms;

        // 성벽 + 기와 지붕 + 망루
        var wallZ = -13;
        for (var wx = -20; wx < len + 50; wx += 12) {
          var wh = 7.6 + (Math.sin(wx * 0.08) + 1) * 1.3;
          var wall = box(11.6, wh, 3.2, 0xc7b99c, { rough: 0.95 });
          put(wall, wx + 6, wh / 2 - 1.4, wallZ); world.add(wall);
          var baseStone = box(12, 2.2, 3.6, 0xb3a891, { rough: 1, flat: true });
          put(baseStone, wx + 6, -0.4, wallZ); world.add(baseStone);
          // 기와 지붕 (삼각 프리즘 느낌의 얇은 박스 2장)
          var roofA = box(12.6, 0.42, 2.6, 0x3f4a6b, { rough: 0.85 });
          put(roofA, wx + 6, wh - 1.0, wallZ - 1.1); roofA.rotation.x = 0.42; world.add(roofA);
          var roofB = box(12.6, 0.42, 2.6, 0x4d5a80, { rough: 0.85 });
          put(roofB, wx + 6, wh - 1.0, wallZ + 1.1); roofB.rotation.x = -0.42; world.add(roofB);
          var ridge = box(12.8, 0.3, 0.5, 0x2b3450, { rough: 0.8 });
          put(ridge, wx + 6, wh - 0.35, wallZ); world.add(ridge);
          // 창
          if ((wx / 12) % 2 === 0) {
            var win = box(1.6, 2.2, 0.3, 0x243350, { rough: 0.7 });
            put(win, wx + 3, wh * 0.55, wallZ + 1.66); world.add(win);
            var win2 = win.clone(); win2.position.x = wx + 8.6; world.add(win2);
          }
        }
        // 큰 천수각(성)
        var keepX = len * 0.5;
        var tiers = [
          { w: 15, h: 5.5, y: 0 },
          { w: 12, h: 5.0, y: 6.5 },
          { w: 9, h: 4.6, y: 12.5 }
        ];
        for (var ti = 0; ti < tiers.length; ti++) {
          var t = tiers[ti];
          var bodyT = box(t.w, t.h, 6.5, 0xe6ddc4, { rough: 0.95 });
          put(bodyT, keepX, t.y + t.h / 2, wallZ - 2); world.add(bodyT);
          var roofT = box(t.w + 3.4, 0.55, 9.6, 0x36405e, { rough: 0.8 });
          put(roofT, keepX, t.y + t.h + 0.1, wallZ - 2); world.add(roofT);
          var roofT2 = box(t.w + 2.2, 0.4, 8.2, 0x46527a, { rough: 0.8 });
          put(roofT2, keepX, t.y + t.h + 0.55, wallZ - 2); world.add(roofT2);
          var eave = box(t.w + 3.8, 0.3, 0.6, 0xffc83d, { metal: 0.3, rough: 0.5 });
          put(eave, keepX, t.y + t.h + 0.05, wallZ + 2.8); world.add(eave);
        }

        // 횃불 · 등롱
        for (var lx = 14; lx < len + 30; lx += 22) {
          var pole = box(0.22, 3.0, 0.22, 0x5a4632);
          put(pole, lx, 1.5, -6.0); world.add(pole);
          var lantern = new THREE.Mesh(geo('lant', function () { return new THREE.SphereGeometry(0.42, 10, 8); }),
            mat(0xff8a4d, { emissive: 0xff5a1c, emi: 0.9, basic: true }));
          put(lantern, lx, 3.2, -6.0); world.add(lantern);
          var glow = new THREE.Mesh(geo('lglow', function () { return new THREE.SphereGeometry(0.85, 10, 8); }),
            new THREE.MeshBasicMaterial({ color: 0xffb36b, transparent: true, opacity: 0.22, depthWrite: false }));
          put(glow, lx, 3.2, -6.0); world.add(glow);
        }

        // 벚꽃나무
        for (var bx = 22; bx < len; bx += 31) {
          var trunk = new THREE.Mesh(geo('trunk', function () { return new THREE.CylinderGeometry(0.24, 0.38, 3.4, 7); }), mat(0x6b4a2f));
          put(trunk, bx, 1.7, -9.4); world.add(trunk);
          for (var c2 = 0; c2 < 3; c2++) {
            var crown = new THREE.Mesh(geo('crown', function () { return new THREE.IcosahedronGeometry(1.5, 0); }),
              mat(c2 % 2 ? 0xf2a0c0 : 0xf9bdd4, { flat: true, rough: 1 }));
            crown.scale.set(1 + c2 * 0.2, 0.8, 1);
            put(crown, bx + (c2 - 1) * 1.0, 4.2 + c2 * 0.5, -9.4 + (c2 - 1) * 0.7);
            world.add(crown);
          }
        }

        worldSpec = {
          stage: stage, len: len, pits: pits, platforms: platsafe(platforms), groundSegs: groundSegs,
          step: step, arenaX: len + 6, enemySeed: rnd
        };
        return worldSpec;
      }
      function platsafe(list) { return list.map(function (p) { return { x: p.x, y: p.y, w: p.w, z: p.z }; }); }

      /* ── 상태 ─────────────────────────────────── */
      var state = null;
      var keys = { left: false, right: false };
      var ac = new AbortController();
      var destroyed = false;
      var rafId = 0;
      var lastTs = 0;
      var hero = null;
      var heroParts = null;
      var enemies = [];
      var projectiles = [];
      var gems = [];
      var particles = [];
      var gemPool = [];
      var shurikenPool = [];
      var boss = null;

      function heartStr(n) {
        var s = '';
        for (var i = 0; i < 3; i++) s += i < n ? '♥' : '♡';
        return s;
      }

      function newState() {
        return {
          status: 'playing', time: 0,
          score: 0, best: storedBest,
          stage: 1, lives: 3,
          hero: { x: 4, y: 0, vy: 0, onGround: true, jumps: 0, facing: 1, attackT: 0, attackCd: 0, slideT: 0, invuln: 0.8, runT: 0 },
          banner: null, bannerT: 0,
          bossActive: false, clearT: 0, safeX: 4, safeY: 0,
          combo: 0
        };
      }

      function setBanner(text, kind, dur) {
        state.banner = { text: text, kind: kind || '', dur: dur || 1.8 };
        state.bannerT = 0;
        bannerEl.textContent = text;
        bannerEl.className = 'ac-banner show ' + (kind || '');
      }
      function hideBanner() {
        bannerEl.className = 'ac-banner';
      }

      function popText(text, color) {
        var el = document.createElement('div');
        el.className = 'ac-pop';
        el.textContent = text;
        el.style.color = color || '#ffe27a';
        el.style.left = (44 + Math.random() * 12) + '%';
        el.style.top = (46 + Math.random() * 10) + '%';
        popsEl.appendChild(el);
        setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 780);
      }

      /* ── 파티클 ───────────────────────────────── */
      var partGeo = null;
      function getParticle(color, size) {
        for (var i = 0; i < particles.length; i++) {
          if (particles[i].mesh.visible === false && particles[i].color === color) return particles[i];
        }
        var b = new THREE.Mesh(geo('pbox', function () { return new THREE.BoxGeometry(1, 1, 1); }),
          new THREE.MeshBasicMaterial({ color: color, transparent: true }));
        if (!partGeo) partGeo = b.geometry;
        scene.add(b);
        var p = { mesh: b, color: color, vx: 0, vy: 0, vz: 0, life: 0, max: 1, size: size || 0.28, gravity: 0 };
        particles.push(p);
        return p;
      }
      function burst(x, y, z, color, n, power) {
        n = n || 8;
        for (var i = 0; i < n; i++) {
          var p = getParticle(color);
          p.mesh.visible = true;
          p.mesh.position.set(x, y, z);
          p.size = rand(0.14, 0.4);
          p.mesh.scale.setScalar(p.size);
          p.vx = rand(-1, 1) * power;
          p.vy = rand(-0.2, 1) * power;
          p.vz = rand(-0.6, 0.6) * power * 0.5;
          p.gravity = 9;
          p.life = p.max = rand(0.3, 0.7);
          p.mesh.material.opacity = 1;
        }
      }

      /* ── 영웅 · 적 · 보스 생성 ────────────────── */
      function resetHero() {
        hero = makeHero();
        hero.scale.setScalar(1.0);
        scene.add(hero);
        heroParts = hero.userData;
      }

      function spawnEnemies(spec) {
        var rnd = mulberry(4400 + spec.stage * 91);
        var count = 5 + spec.stage * 2;
        var onSolid = function (x) {
          for (var i = 0; i < spec.pits.length; i++) {
            var p = spec.pits[i];
            if (x > p.x0 - 2.2 && x < p.x0 + p.w + 2.2) return false;
          }
          return x > 12 && x < spec.len - 10;
        };
        for (var i = 0; i < count; i++) {
          var x = 24 + rnd() * (spec.len - 40);
          var guard = 0;
          while (!onSolid(x) && guard++ < 40) x = 24 + rnd() * (spec.len - 40);
          var kind = rnd() > 0.72 ? 'archer' : 'grunt';
          addEnemy(kind, x, 0);
        }
        // 발판 위 궁수
        for (var k = 0; k < Math.min(spec.platforms.length, 2 + spec.stage); k++) {
          var pf = spec.platforms[k * 2 % spec.platforms.length];
          addEnemy('archer', pf.x, pf.y + 0.6);
        }
        // 보석
        for (var g = 0; g < spec.platforms.length; g++) {
          var pl = spec.platforms[g];
          addGem(pl.x, pl.y + 1.3);
        }
      }

      function addEnemy(kind, x, y) {
        var mesh = kind === 'archer' ? makeArcher() : makeGrunt(kind === 'grunt' && Math.random() > 0.5 ? 0xa33131 : 0x7a2b56);
        scene.add(mesh);
        var e = {
          kind: kind, mesh: mesh, baseMats: null, x: x, y: y || 0, vy: 0, hp: kind === 'archer' ? 2 : 3,
          maxHp: kind === 'archer' ? 2 : 3, dir: -1, t: Math.random() * TAU,
          hit: 0, dead: false, fireT: rand(0.8, 2.2), homeX: x, y0: y || 0,
          speed: kind === 'archer' ? 0 : rand(1.7, 2.6), flash: 0
        };
        e.baseMats = [];
        mesh.traverse(function (o) {
          if (o.isMesh && o.material && o.material.isMeshStandardMaterial) {
            e.baseMats.push({ mesh: o, mat: o.material });
          }
        });
        enemies.push(e);
        return e;
      }

      function addGem(x, y) {
        var m = makeGem(Math.random() > 0.5 ? 0x7df3ff : 0xffd54a);
        m.position.set(x, y, 0.6);
        scene.add(m);
        gems.push({ mesh: m, x: x, y: y, t: Math.random() * TAU, taken: false });
      }

      function spawnBoss() {
        var mesh = makeBoss();
        mesh.position.set(state.world.arenaX + 16, 0, 0);
        scene.add(mesh);
        boss = {
          mesh: mesh, x: state.world.arenaX + 16, y: 0, vy: 0, onGround: true,
          hp: 26 + (state.stage - 1) * 14, maxHp: 26 + (state.stage - 1) * 14,
          dir: -1, t: 0, state: 'idle', stateT: 2.2, hit: 0, dead: false, flash: 0,
          chargeVx: 0, warn: 0
        };
        state.bossActive = true;
        bossBar.hidden = false;
        bossFill.style.width = '100%';
        setBanner('WARNING!! BOSS', 'boss', 2.4);
      }

      function throwShuriken(x, y, tx, ty, speed) {
        var mesh = shurikenPool.pop() || makeShuriken();
        mesh.visible = true;
        mesh.position.set(x, y, 0.3);
        scene.add(mesh);
        var dx = tx - x, dy = ty - y;
        var d = Math.sqrt(dx * dx + dy * dy) || 1;
        projectiles.push({ mesh: mesh, x: x, y: y, vx: dx / d * speed, vy: dy / d * speed, t: 0, r: 0.45 });
      }

      /* ── 데미지 · 피격 ────────────────────────── */
      function hitEnemy(e, dmg, fromX) {
        e.hp -= dmg;
        e.flash = 0.16;
        e.x += (e.x > fromX ? 1 : -1) * 0.5;
        burst(e.x, e.y + 1.1, 0.3, 0xffe27a, 5, 3.2);
        if (e.hp <= 0) {
          e.dead = true;
          state.score += e.kind === 'archer' ? 140 : 100;
          burst(e.x, e.y + 1.0, 0.2, 0xff8a4d, 12, 5);
          burst(e.x, e.y + 1.0, 0.2, 0xffffff, 6, 4);
          popText('+' + (e.kind === 'archer' ? 140 : 100));
          scene.remove(e.mesh);
          camShake = Math.max(camShake, 0.25);
        }
      }

      function hitBoss(dmg) {
        boss.hp -= dmg;
        boss.flash = 0.16;
        bossFill.style.width = Math.max(0, boss.hp / boss.maxHp * 100) + '%';
        burst(boss.x + rand(-1, 1), 2.4 + rand(-0.6, 0.8), 0.6, 0xffe27a, 7, 4);
        camShake = Math.max(camShake, 0.2);
        if (boss.hp <= 0 && !boss.dead) {
          boss.dead = true;
          state.score += 1500 * state.stage;
          popText('+' + (1500 * state.stage), '#7dffcf');
          for (var i = 0; i < 4; i++) {
            burst(boss.x + rand(-1.6, 1.6), 1.6 + rand(0, 2), 0.4, 0xff8a4d, 14, 7);
          }
          scene.remove(boss.mesh);
          bossBar.hidden = true;
          stageClear();
        }
      }

      function hurtHero(x) {
        if (state.hero.invuln > 0 || state.status !== 'playing') return;
        state.lives--;
        state.hero.invuln = 1.4;
        state.hero.vy = 7;
        state.hero.onGround = false;
        state.hero.x -= x * 0.6;
        state.hero.attackT = 0;
        clearSlashes();
        camShake = 0.55;
        burst(state.hero.x, state.hero.y + 1, 0.3, 0xff4d6d, 12, 4.5);
        if (state.lives <= 0) gameOver();
        updateHud(true);
      }

      function gameOver() {
        state.status = 'over';
        state.lives = 0;
        var isNew = state.score > state.best;
        if (isNew) {
          state.best = state.score;
          storedBest = state.score;
          Arcade.storage.set(BEST_KEY, state.score);
        }
        ovTitle.textContent = 'GAME OVER';
        ovSub.textContent = '스테이지 ' + state.stage + '에서 쓰러졌어요';
        ovScore.textContent = Arcade.fmtNumber(state.score) + '점';
        ovNewRec.hidden = !isNew;
        overlay.classList.add('show');
        updateHud(true);
      }

      function stageClear() {
        clearSlashes();
        state.status = 'clear';
        state.clearT = 0;
        state.bossActive = false;
        var bonus = 300 * state.stage;
        state.score += bonus;
        setBanner('STAGE ' + state.stage + ' CLEAR!', 'clear', 3.0);
        popText('CLEAR +' + bonus, '#7dffcf');
        updateHud(true);
      }

      function nextStage() {
        clearSlashes();
        state.stage++;
        state.world = buildWorld(state.stage);
        clearEnemies();
        state.hero.x = 4;
        state.hero.y = 0;
        state.hero.vy = 0;
        state.hero.onGround = true;
        state.hero.invuln = 1.2;
        state.safeX = 4;
        state.safeY = 0;
        state.status = 'playing';
        state.clearT = 0;
        bossBar.hidden = true;
        camX = state.hero.x + 6;
        spawnEnemies(state.world);
        setBanner('STAGE ' + state.stage, 'stage', 2.0);
        updateHud(true);
      }

      function clearEnemies() {
        for (var i = 0; i < enemies.length; i++) if (enemies[i].mesh.parent) scene.remove(enemies[i].mesh);
        enemies.length = 0;
        for (var j = 0; j < gems.length; j++) if (gems[j].mesh.parent) scene.remove(gems[j].mesh);
        gems.length = 0;
        for (var k = 0; k < projectiles.length; k++) { scene.remove(projectiles[k].mesh); shurikenPool.push(projectiles[k].mesh); }
        projectiles.length = 0;
      }

      function restart() {
        clearEnemies();
        clearSlashes();
        if (boss && boss.mesh.parent) scene.remove(boss.mesh);
        boss = null;
        hideBanner();
        overlay.classList.remove('show');
        state = newState();
        state.world = buildWorld(1);
        state.hero = { x: 4, y: 0, vy: 0, onGround: true, jumps: 0, facing: 1, attackT: 0, attackCd: 0, slideT: 0, invuln: 0.9, runT: 0 };
        camX = 10;
        spawnEnemies(state.world);
        bossBar.hidden = true;
        setBanner('STAGE 1', 'stage', 2.0);
        updateHud(true);
      }

      /* ── 입력 ─────────────────────────────────── */
      function jump() {
        var h = state.hero;
        if (state.status !== 'playing') return;
        if (h.onGround) {
          h.vy = 12.6; h.onGround = false; h.jumps = 1; h.slideT = 0;
          burst(h.x, h.y + 0.1, 0.2, 0xffffff, 5, 2.2);
        } else if (h.jumps < 2) {
          h.vy = 11.2; h.jumps = 2;
          burst(h.x, h.y + 0.9, 0.2, 0x7df3ff, 7, 2.8);
        }
      }
      function attack() {
        var h = state.hero;
        if (state.status !== 'playing' || h.attackCd > 0) return;
        h.attackT = ATTACK_T; h.attackCd = 0.42; h.slideT = 0; h.hitDone = false;
      }
      function slide() {
        var h = state.hero;
        if (state.status !== 'playing') return;
        h.slideT = 0.42;
        if (!h.onGround) h.vy = Math.min(h.vy, -14);
        burst(h.x - h.facing, 0.2, 0.4, 0xe8e3ff, 6, 2);
      }

      var keyMap = {
        ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
        ArrowUp: 'jump', Space: 'jump', KeyW: 'jump',
        ArrowDown: 'slide', KeyS: 'slide', KeyZ: 'attack', KeyX: 'attack', KeyJ: 'attack'
      };
      function onKeyDown(e) {
        var k = keyMap[e.code];
        if (!k) return;
        if (e.code === 'Space' || e.code.indexOf('Arrow') === 0) e.preventDefault();
        if (k === 'left' || k === 'right') { keys[k] = true; return; }
        if (e.repeat) return;
        if (k === 'jump') jump();
        else if (k === 'attack') attack();
        else if (k === 'slide') slide();
      }
      function onKeyUp(e) {
        var k = keyMap[e.code];
        if (k === 'left' || k === 'right') keys[k] = false;
      }
      window.addEventListener('keydown', onKeyDown, { signal: ac.signal });
      window.addEventListener('keyup', onKeyUp, { signal: ac.signal });

      function bindHold(btn, name) {
        var down = function (ev) {
          ev.preventDefault();
          keys[name] = true;
          if (name === 'left') state.hero.facing = -1;
          if (name === 'right') state.hero.facing = 1;
        };
        var up = function () { keys[name] = false; };
        btn.addEventListener('pointerdown', down, { signal: ac.signal });
        btn.addEventListener('pointerup', up, { signal: ac.signal });
        btn.addEventListener('pointerleave', up, { signal: ac.signal });
        btn.addEventListener('pointercancel', up, { signal: ac.signal });
        btn.addEventListener('contextmenu', function (e) { e.preventDefault(); }, { signal: ac.signal });
      }
      root.querySelectorAll('[data-k]').forEach(function (btn) {
        var k = btn.getAttribute('data-k');
        if (k === 'left' || k === 'right') bindHold(btn, k);
        else {
          btn.addEventListener('pointerdown', function (e) {
            e.preventDefault();
            if (k === 'jump') jump(); else if (k === 'attack') attack(); else if (k === 'slide') slide();
          }, { signal: ac.signal });
          btn.addEventListener('contextmenu', function (e) { e.preventDefault(); }, { signal: ac.signal });
        }
      });
      retryBtn.addEventListener('click', function () { restart(); retryBtn.blur(); }, { signal: ac.signal });

      /* ── 슬래시 이펙트 ────────────────────────── */
      // 칼이 지나간 자리만 한 번, 짧고 선명하게 그린다(잔상이 겹쳐 남지 않도록 sweep 1회 + 즉시 풀 반환)
      var slashGeo = new THREE.RingGeometry(1.55, 2.86, 30, 1, -0.34, 2.08);
      var slashRimGeo = new THREE.RingGeometry(1.38, 3.04, 30, 1, -0.44, 2.26);
      var slashPool = [];
      var slashes = [];
      var SLASH_LIFE = 0.15;
      function makeSlashUnit() {
        var root = new THREE.Group();
        var rim = new THREE.Mesh(slashRimGeo, new THREE.MeshBasicMaterial({
          color: 0x1b5f96, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false, depthTest: false
        }));
        var core = new THREE.Mesh(slashGeo, new THREE.MeshBasicMaterial({
          color: 0xe8fdff, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false, depthTest: false
        }));
        root.add(rim); root.add(core);
        root.visible = false;
        root.renderOrder = 6;
        root.userData = { rim: rim, core: core, facing: 1 };
        scene.add(root);
        return root;
      }
      function retireSlash(u) {
        if (!u) return;
        u.visible = false;
        if (u.userData) {
          if (u.userData.core) u.userData.core.material.opacity = 0;
          if (u.userData.rim) u.userData.rim.material.opacity = 0;
        }
        if (slashPool.indexOf(u) === -1) slashPool.push(u);
      }
      function clearSlashes() {
        for (var i = 0; i < slashes.length; i++) retireSlash(slashes[i] && slashes[i].unit);
        slashes.length = 0;
      }
      function spawnSlash(x, y, facing) {
        // 연속 베기에서 이전 궤적이 겹쳐 남지 않도록 먼저 정리
        clearSlashes();
        var u = slashPool.pop() || makeSlashUnit();
        u.visible = true;
        u.position.set(x + facing * 0.5, y + 1.5, 1.0);
        u.rotation.z = 0.6;
        u.userData.facing = facing >= 0 ? 1 : -1;
        u.scale.set(u.userData.facing * 0.84, 0.84, 0.84);
        u.userData.core.material.opacity = 0.95;
        u.userData.rim.material.opacity = 0.5;
        slashes.push({ unit: u, t: 0 });
        return u;
      }

      /* ── 월드 업데이트 ────────────────────────── */
      function updateHero(dt) {
        var h = state.hero;
        var moving = 0;
        if (keys.left) moving -= 1;
        if (keys.right) moving += 1;
        if (moving !== 0) { h.facing = moving; }

        var speed = h.slideT > 0 ? 13.5 : 8.6;
        if (h.attackT > 0) speed *= 0.45;
        h.x += moving * speed * dt;
        h.runT += dt * (moving ? 12 : 4);

        var lim = state.bossActive ? state.world.arenaX + 16 : state.world.len + 26;
        h.x = clamp(h.x, 1.2, lim);

        // 중력
        h.vy -= 34 * dt;
        h.y += h.vy * dt;
        h.jumps = h.onGround ? 0 : h.jumps;

        // 발판 착지
        var landed = false;
        if (h.vy <= 0) {
          for (var i = 0; i < state.world.platforms.length; i++) {
            var p = state.world.platforms[i];
            if (Math.abs(h.x - p.x) < p.w / 2 + 0.35 && h.y <= p.y + 0.06 && h.y > p.y - 1.5) {
              h.y = p.y; h.vy = 0; h.onGround = true; landed = true;
              state.safeX = h.x; state.safeY = p.y;
              break;
            }
          }
        }

        // 지면
        if (!landed) {
          var overGround = false;
          for (var g = 0; g < state.world.groundSegs.length; g++) {
            var sg = state.world.groundSegs[g];
            if (h.x > sg.x0 && h.x < sg.x1) { overGround = true; break; }
          }
          if (h.y <= 0) {
            if (overGround) {
              h.y = 0; h.vy = 0;
              if (!h.onGround && h.vy < -4) burst(h.x, 0.1, 0.3, 0xffffff, 4, 1.6);
              h.onGround = true; h.jumps = 0;
              state.safeX = h.x; state.safeY = 0;
            } else {
              h.onGround = false;
            }
          } else if (h.y > 0.01) {
            h.onGround = false;
          }
        } else { h.onGround = true; }

        // 구덩이 추락
        if (h.y < -8) {
          state.lives--;
          updateHud(true);
          burst(h.x, 0.4, 0.4, 0xff8a4d, 10, 4);
          if (state.lives <= 0) { gameOver(); return; }
          h.x = state.safeX; h.y = (state.safeY || 0) + 0.8; h.vy = 0; h.onGround = false; h.invuln = 1.3;
        }

        if (h.attackT > 0) {
          h.attackT -= dt;
          var phase = 1 - h.attackT / ATTACK_T;
          if (phase > 0.26 && phase < 0.7 && !h.hitDone) {
            // 판정 1회 — 칼이 화면 앞을 가로지르는 순간
            h.hitDone = true;
            var ax = h.x + h.facing * 2.3;
            for (var ei = 0; ei < enemies.length; ei++) {
              var e = enemies[ei];
              if (e.dead) continue;
              if (Math.abs(e.x - ax) < 2.1 && Math.abs(e.y - h.y) < 2.6) hitEnemy(e, 2, h.x);
            }
            if (boss && !boss.dead && Math.abs(boss.x - ax) < 3.5 && Math.abs(boss.y - h.y) < 4.6) hitBoss(2);
            spawnSlash(h.x, h.y, h.facing);
          }
        } else { h.hitDone = false; }
        if (h.attackCd > 0) h.attackCd -= dt;
        if (h.slideT > 0) h.slideT -= dt;
        if (h.invuln > 0) h.invuln -= dt;
      }

      function updateEnemies(dt) {
        var h = state.hero;
        for (var i = enemies.length - 1; i >= 0; i--) {
          var e = enemies[i];
          if (e.dead) { enemies.splice(i, 1); continue; }
          e.t += dt;
          e.flash = Math.max(0, e.flash - dt);
          var dx = h.x - e.x;
          if (e.kind === 'grunt') {
            if (Math.abs(dx) > 1.1) {
              e.x += Math.sign(dx) * e.speed * dt;
              e.mesh.userData.legA.rotation.z = Math.sin(e.t * 10) * 0.5;
              e.mesh.userData.legB.rotation.z = -Math.sin(e.t * 10) * 0.5;
            } else {
              e.mesh.userData.legA.rotation.z = 0;
              e.mesh.userData.legB.rotation.z = 0;
            }
            e.dir = Math.sign(dx) || 1;
          } else {
            e.fireT -= dt;
            e.dir = Math.sign(dx) || 1;
            // 바라보기
            if (e.fireT <= 0 && Math.abs(dx) < 22) {
              e.fireT = Math.max(0.9, 2.1 - state.stage * 0.12);
              throwShuriken(e.x + e.dir * 0.5, e.y + 1.1, h.x, h.y + 1.0, 8.5 + state.stage * 0.3);
            }
          }
          // 충돌
          if (Math.abs(e.x - h.x) < 0.95 && Math.abs(e.y - h.y) < 2.0) hurtHero(e.dir);
          // 화면 밖 정리
          if (e.x < camX - 30) { scene.remove(e.mesh); enemies.splice(i, 1); continue; }
          // 배치
          e.mesh.position.set(e.x, e.y, 0);
          e.mesh.scale.x = e.dir >= 0 ? 1 : -1;
          var fl = e.flash > 0;
          for (var bi = 0; bi < e.baseMats.length; bi++) {
            var bm = e.baseMats[bi];
            bm.mesh.material = fl ? mat(0xffffff) : bm.mat;
          }
          e.mesh.position.y = e.y + (e.kind === 'grunt' ? Math.abs(Math.sin(e.t * 9)) * 0.06 : Math.sin(e.t * 2) * 0.08);
        }
      }

      function updateProjectiles(dt) {
        var h = state.hero;
        for (var i = projectiles.length - 1; i >= 0; i--) {
          var p = projectiles[i];
          p.t += dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.mesh.position.set(p.x, p.y, 0.3);
          p.mesh.rotation.z += dt * 20;
          if (Math.abs(p.x - h.x) < 0.8 && Math.abs(p.y - (h.y + 1.0)) < 1.1) {
            scene.remove(p.mesh); shurikenPool.push(p.mesh);
            projectiles.splice(i, 1);
            hurtHero(Math.sign(p.vx) || 1);
            continue;
          }
          if (p.t > 4 || p.x < camX - 26 || p.x > camX + 26 || p.y < -8) {
            scene.remove(p.mesh); shurikenPool.push(p.mesh);
            projectiles.splice(i, 1);
          }
        }
      }

      function updateBoss(dt) {
        if (!boss || boss.dead) return;
        var h = state.hero;
        boss.t += dt;
        boss.flash = Math.max(0, boss.flash - dt);
        boss.stateT -= dt;
        var dx = h.x - boss.x;

        if (boss.state === 'idle') {
          boss.dir = Math.sign(dx) || 1;
          if (Math.abs(dx) > 4) boss.x += boss.dir * 2.4 * dt;
          if (boss.stateT <= 0) {
            var roll = Math.random();
            if (roll < 0.4) { boss.state = 'charge'; boss.stateT = 1.1; boss.warn = 0.5; }
            else if (roll < 0.7) { boss.state = 'jump'; boss.stateT = 1.4; boss.vy = 12; }
            else { boss.state = 'throw'; boss.stateT = 1.2; boss.fireN = 3; }
          }
        } else if (boss.state === 'charge') {
          boss.warn = Math.max(0, boss.warn - dt);
          if (boss.warn <= 0) boss.x += boss.dir * 13 * dt;
          if (boss.stateT <= 0) { boss.state = 'idle'; boss.stateT = rand(1.0, 1.9) - Math.min(0.5, state.stage * 0.08); }
        } else if (boss.state === 'jump') {
          boss.vy -= 30 * dt;
          boss.y += boss.vy * dt;
          if (boss.y <= 0) {
            boss.y = 0; boss.vy = 0;
            camShake = 0.5;
            burst(boss.x, 0.2, 0.4, 0xffc83d, 14, 5);
            if (h.onGround && Math.abs(h.x - boss.x) < 5) hurtHero(Math.sign(dx) || 1);
            if (boss.stateT > 0) { boss.state = 'idle'; boss.stateT = 0.9; }
          }
        } else if (boss.state === 'throw') {
          if (boss.fireN > 0 && boss.stateT < 0.9 && boss.stateT > 0.6) {
            boss.fireN--;
            throwShuriken(boss.x + boss.dir * 1.4, boss.y + 3.0, h.x, h.y + 1.0, 10);
            boss.stateT -= 0.18;
          }
          if (boss.stateT <= 0) { boss.state = 'idle'; boss.stateT = 1.1; }
        }
        boss.y = Math.max(0, boss.y);
        boss.mesh.position.set(boss.x, boss.y, 0);
        boss.mesh.scale.x = boss.dir >= 0 ? 1 : -1;
        boss.mesh.userData.armR.rotation.z = Math.sin(boss.t * 3) * 0.25;
        if (Math.abs(boss.x - h.x) < 1.9 && Math.abs(boss.y - h.y) < 4.2) hurtHero(boss.dir);
      }

      function updateGems(dt) {
        var h = state.hero;
        for (var i = gems.length - 1; i >= 0; i--) {
          var g = gems[i];
          g.t += dt;
          g.mesh.rotation.y += dt * 2.2;
          g.mesh.position.y = g.y + Math.sin(g.t * 2) * 0.18;
          g.mesh.userData.halo.rotation.z += dt * 1.5;
          if (Math.abs(g.x - h.x) < 1.0 && Math.abs(g.y + 1.0 - (h.y + 1.0)) < 1.7) {
            state.score += 80;
            popText('+80', '#7df3ff');
            burst(g.x, g.y, 0.6, 0xffe27a, 8, 3);
            scene.remove(g.mesh);
            gems.splice(i, 1);
          }
        }
      }

      function updateParticles(dt) {
        for (var i = 0; i < particles.length; i++) {
          var p = particles[i];
          if (!p.mesh.visible) continue;
          p.life -= dt;
          if (p.life <= 0) { p.mesh.visible = false; continue; }
          p.vy -= p.gravity * dt;
          p.mesh.position.x += p.vx * dt;
          p.mesh.position.y += p.vy * dt;
          p.mesh.position.z += p.vz * dt;
          p.mesh.rotation.x += dt * 6;
          p.mesh.rotation.y += dt * 5;
          p.mesh.material.opacity = Math.max(0, p.life / p.max);
          p.mesh.scale.setScalar(p.size * (0.6 + p.life / p.max * 0.5));
        }
        // 슬래시 — 0.15초 동안 한 번만 부채꼴로 쓸고 즉시 숨긴다
        for (var s = slashes.length - 1; s >= 0; s--) {
          var sl = slashes[s];
          if (!sl || !sl.unit) { slashes.splice(s, 1); continue; }
          sl.t += dt;
          var k = sl.t / SLASH_LIFE;
          if (k >= 1) {
            retireSlash(sl.unit);
            slashes.splice(s, 1);
            continue;
          }
          var u = sl.unit;
          var e = k * k * (3 - 2 * k);
          var sc = 0.84 + e * 0.3;
          u.scale.set(u.userData.facing * sc, sc, sc);
          u.rotation.z = 0.6 - e * 1.85;
          u.userData.core.material.opacity = Math.max(0, 0.95 * (1 - e * e));
          u.userData.rim.material.opacity = Math.max(0, 0.5 * (1 - e));
        }
      }

      function poseHero(dt) {
        var h = state.hero;
        var P = heroParts;
        hero.position.set(h.x, h.y, 0);
        hero.scale.x = h.facing >= 0 ? 1 : -1;
        if (h.invuln > 0 && Math.floor(state.time * 16) % 2 === 0) {
          hero.visible = false;
        } else hero.visible = true;

        var running = (keys.left || keys.right) && h.onGround;
        var t = h.runT;
        if (h.slideT > 0) {
          P.hips.rotation.x = -1.15;
          P.hips.position.y = 0.55;
          P.legL.hp.rotation.x = -0.5; P.legR.hp.rotation.x = 0.6;
          P.armL.sh.rotation.x = -1.2; P.armR.sh.rotation.x = -0.6;
        } else {
          P.hips.rotation.x = lerp(P.hips.rotation.x, 0, 0.2);
          P.hips.position.y = 1.0;
          if (!h.onGround) {
            P.legL.hp.rotation.x = -0.9; P.legR.hp.rotation.x = 0.5;
            P.armL.sh.rotation.x = -1.6; P.armR.sh.rotation.x = -0.4;
          } else if (running) {
            P.legL.hp.rotation.x = Math.sin(t) * 0.85;
            P.legR.hp.rotation.x = -Math.sin(t) * 0.85;
            P.legL.kn.rotation.x = Math.max(0, -Math.sin(t)) * 0.7;
            P.legR.kn.rotation.x = Math.max(0, Math.sin(t)) * 0.7;
            P.armL.sh.rotation.x = -Math.sin(t) * 0.8;
            P.armR.sh.rotation.x = Math.sin(t) * 0.5;
            P.head.rotation.z = Math.sin(t) * 0.05;
          } else {
            P.legL.hp.rotation.x = lerp(P.legL.hp.rotation.x, 0, 0.2);
            P.legR.hp.rotation.x = lerp(P.legR.hp.rotation.x, 0, 0.2);
            P.legL.kn.rotation.x = lerp(P.legL.kn.rotation.x, 0, 0.2);
            P.legR.kn.rotation.x = lerp(P.legR.kn.rotation.x, 0, 0.2);
            P.armL.sh.rotation.x = lerp(P.armL.sh.rotation.x, 0.05, 0.2);
            P.armR.sh.rotation.x = lerp(P.armR.sh.rotation.x, 0.1, 0.2);
            P.head.rotation.z = lerp(P.head.rotation.z, 0, 0.2);
          }
        }
        // 베기 자세 — 팔이 화면(z축) 안에서 크게 돌아 칼이 지나가는 모습이 또렷하게 보인다
        if (h.attackT > 0) {
          var k = clamp(1 - h.attackT / ATTACK_T, 0, 1);
          var swing, elbow;
          if (k < 0.24) {
            var w1 = k / 0.24;
            swing = lerp(0.12, 2.5, w1 * w1);
            elbow = lerp(0, -0.62, w1 * w1);
          } else if (k < 0.64) {
            var w2 = (k - 0.24) / 0.4;
            var e2 = w2 * w2 * (3 - 2 * w2);
            swing = lerp(2.5, -0.72, e2);
            elbow = lerp(-0.62, 0.14, e2);
          } else {
            var w3 = (k - 0.64) / 0.36;
            swing = lerp(-0.72, 0.12, w3 * w3);
            elbow = lerp(0.14, 0, w3);
          }
          P.armR.sh.rotation.z = swing;
          P.armR.sh.rotation.x = -0.22 - Math.sin(k * Math.PI) * 0.18;
          P.armR.el.rotation.z = elbow;
          P.armL.sh.rotation.z = 0.42;
          P.armL.sh.rotation.x = 0.18;
          P.hips.rotation.y = -0.3 + Math.sin(k * Math.PI) * 0.55;
        } else {
          P.armR.sh.rotation.z = lerp(P.armR.sh.rotation.z, 0, 0.25);
          P.armR.el.rotation.z = lerp(P.armR.el.rotation.z, 0, 0.25);
          P.armL.sh.rotation.z = lerp(P.armL.sh.rotation.z, 0, 0.2);
          P.hips.rotation.y = lerp(P.hips.rotation.y, 0, 0.2);
        }
        // 목도리 펄럭임
        P.scarf.rotation.z = 0.35 + Math.sin(state.time * 7) * 0.18 - (running ? 0.15 : 0);
        P.scarf.rotation.y = Math.sin(state.time * 5) * 0.2;
        // 그림자
        heroShadow.visible = true;
        var sh = clamp(1 - h.y / 14, 0.25, 1);
        heroShadow.position.set(h.x, 0.03, 0);
        heroShadow.scale.set(0.95 * sh, 1, 0.62 * sh);
        heroShadow.material.opacity = 0.28 * sh;
      }

      var heroShadow = null;
      (function () {
        var g = new THREE.CircleGeometry(1, 20);
        heroShadow = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x102030, transparent: true, opacity: 0.28, depthWrite: false }));
        heroShadow.rotation.x = -Math.PI / 2;
        scene.add(heroShadow);
      })();

      /* ── HUD ─────────────────────────────────── */
      function updateHud(force) {
        scoreEl.textContent = Arcade.fmtNumber(state.score);
        bestEl.textContent = Arcade.fmtNumber(Math.max(storedBest, state.score));
        stageEl.textContent = String(state.stage);
        lifeEl.textContent = heartStr(Math.max(0, state.lives));
      }

      /* ── 프레임 ───────────────────────────────── */
      function frame(ts) {
        if (destroyed) return;
        var dt = Math.min(0.05, (ts - lastTs) / 1000 || 0);
        lastTs = ts;
        state.time += dt;

        if (state.status === 'playing') {
          updateHero(dt);
          updateEnemies(dt);
          updateProjectiles(dt);
          updateBoss(dt);
          updateGems(dt);

          // 보스 진입
          if (!state.bossActive && state.hero.x > state.world.arenaX - 4) {
            spawnBoss();
          }
        } else if (state.status === 'clear') {
          state.clearT += dt;
          updateParticles(dt);
          if (state.clearT > 3.1) nextStage();
        }
        updateParticles(dt);

        if (state.banner) {
          state.bannerT += dt;
          if (state.bannerT > state.banner.dur) { state.banner = null; hideBanner(); }
        }

        // 카메라
        var targetCam = state.hero.x + 4.2;
        if (state.bossActive) targetCam = Math.max(state.world.arenaX + 3, Math.min(targetCam, state.world.arenaX + 6));
        if (state.status === 'clear') targetCam = camX;
        camX = lerp(camX, targetCam, 1 - Math.pow(0.001, dt));
        camShake = Math.max(0, camShake - dt * 2.2);
        var sx = camShake * (Math.random() - 0.5) * 1.4;
        var sy = camShake * (Math.random() - 0.5) * 1.0;
        camera.position.set(camX + sx, 6.7 + sy, 16);
        camera.lookAt(camX + 0.5, 3.8, -2);

        skyPlane.position.x = camX * 0.98;
        mountains.position.x = camX * 0.72;
        poseHero(dt);
        // 적 그림자 느낌: 발밑 어둠
        renderer.render(scene, camera);
        rafId = window.requestAnimationFrame(frame);
      }

      /* ── 리사이즈 ─────────────────────────────── */
      function resize() {
        var w = wrap.clientWidth || 640;
        var h = Math.round(w / ASPECT);
        renderer.setSize(w, h, false);
        canvas.style.width = '100%';
        canvas.style.height = '100%';
        camera.aspect = ASPECT;
        camera.updateProjectionMatrix();
      }
      var ro = new ResizeObserver(resize);
      ro.observe(wrap);
      resize();

      // 시작
      resetHero();
      restart();
      rafId = window.requestAnimationFrame(function (ts) { lastTs = ts; frame(ts); });

      return {
        destroy: function () {
          destroyed = true;
          if (rafId) window.cancelAnimationFrame(rafId);
          try { ro.disconnect(); } catch (e) {}
          try { ac.abort(); } catch (e) {}
          clearWorld();
          renderer.dispose();
        }
      };
    }
  });
})();
