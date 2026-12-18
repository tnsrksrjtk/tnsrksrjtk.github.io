/* 동구 아케이드 — 게임 2: 동구 스카이 윙 (Three.js 입체 세로 스크롤 슈팅) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var THREE = window.THREE;
  var K = window.Kit3D;

  var W = 720, H = 540;          // 넓은 4:3 가로 확장 화면
  var S = 0.045;                 // 논리 좌표 → 월드 배율
  var BEST_KEY = 'best_shooter';
  var WAVES_PER_STAGE = 2;
  var TAU = Math.PI * 2;

  function wx(x) { return (x - W / 2) * S; }
  function wz(y) { return (y - H / 2) * S; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rand(a, b) { return a + Math.random() * (b - a); }

  Arcade.register({
    id: 'shooter',
    title: '동구 스카이 윙',
    emoji: '✈️',
    theme: 'shooter',
    tags: ['슈팅', '보스전'],
    desc: '넓어진 바다와 섬 위를 나는 전투기! 트윈·스프레드·유도 미사일·관통 플라즈마로 무기가 바뀌고, 거대 폭탄 미사일 필살기로 적진을 쓸어버리세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    guide:
      '<h2>게임 방법</h2>' +
      '<ul>' +
        '<li>전투기는 <strong>자동으로 연사</strong>합니다. 넓어진 바다 위 적기 편대를 뚫고 보스를 격추하세요.</li>' +
        '<li><strong>무기 아이템</strong>을 먹으면 무기가 바뀌고 강화됩니다(각 최대 3단계): <strong>2연발(Twin)</strong> · <strong>3연발/확산(Spread)</strong> · <strong>유도 미사일(Missile)</strong> · <strong>관통 플라즈마(Laser)</strong>. 같은 무기를 또 먹으면 단계가 올라가요!</li>' +
        '<li><strong>🛡 실드</strong>는 공격을 한 번 막아 주고, <strong>💥 폭탄</strong> 아이템은 필살기를 늘려 줍니다.</li>' +
        '<li><strong>필살기(폭탄)</strong>: 기체 앞에서 <strong>거대 폭탄 미사일</strong>이 앞으로 날아가 적진 한가운데서 <strong>거대 폭발</strong>을 일으키며 적과 탄막을 쓸어버립니다!</li>' +
        '<li>스테이지는 <strong>2개 웨이브</strong> 뒤 <strong>보스전</strong>으로 이어집니다. 보스 체력 바를 0으로 만들면 <strong>STAGE CLEAR</strong>!</li>' +
        '<li>PC: <span class="kbd">←↑↓→</span>/<span class="kbd">WASD</span> 이동 · <span class="kbd">Space</span> 필살기. 모바일: 화면을 드래그해 이동하고 필살기 버튼을 누르세요.</li>' +
      '</ul>' +
      '<p>점수는 최고 기록으로 내 브라우저에만 저장됩니다.</p>',

    mount: function (root) {
      if (!THREE || !K) {
        root.innerHTML = '<div class="doc"><h1>그래픽을 불러오지 못했어요</h1><p>페이지를 새로고침해 주세요.</p></div>';
        return null;
      }

      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>✈️ 동구 스카이 윙</h1>' +
              '<p class="sub">입체 바다 위 공중전! 편대를 뚫고 보스를 격추하라</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">점수</span><span class="val" id="sh-score">0</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="sh-best">0</span></div>' +
              '<div class="pill"><span class="lbl">스테이지</span><span class="val" id="sh-stage">1-1</span></div>' +
              '<div class="pill"><span class="lbl">기체</span><span class="val" id="sh-lives">3</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="sh-root">' +
            '<div class="sh-stage-wrap">' +
              '<canvas class="sh-canvas" id="sh-canvas" role="img" aria-label="동구 스카이 윙 게임 화면"></canvas>' +
              '<div class="sh-flash" id="sh-flash" aria-hidden="true"></div>' +
              '<div class="sh-banner" id="sh-banner" aria-live="polite"></div>' +
              '<div class="sh-bossbar" id="sh-bossbar" hidden><span class="lbl">BOSS</span><div class="track"><i id="sh-bossfill"></i></div></div>' +
              '<div class="result-overlay" id="sh-overlay" role="dialog" aria-label="게임 결과">' +
                '<h3 id="sh-ovtitle">GAME OVER</h3>' +
                '<p id="sh-ovsub"></p>' +
                '<div class="new-record" id="sh-newrec" hidden>🏆 새 기록!</div>' +
                '<div class="big" id="sh-ovscore">0</div>' +
                '<div class="ov-actions"><button class="btn primary" type="button" id="sh-retry">다시 도전</button></div>' +
              '</div>' +
            '</div>' +
            '<div class="sh-bar">' +
              '<div class="sh-meta sh-weaponbox"><span class="sh-wicon" id="sh-wicon" aria-hidden="true">🔹</span><span class="sh-label">무기</span><span class="sh-wpn" id="sh-weapon">기본 단발</span><span class="sh-pips" id="sh-power">Lv 1</span></div>' +
              '<div class="sh-meta"><span class="sh-label">실드</span><span class="sh-pips" id="sh-shield">OFF</span></div>' +
              '<button class="btn accent sh-bomb" type="button" id="sh-bomb">💥 필살기 <span id="sh-bombn">2</span></button>' +
            '</div>' +
            '<p class="sh-hint">PC: <span class="kbd">←↑↓→</span>/<span class="kbd">WASD</span> 이동 · <span class="kbd">Space</span> 필살기 · 모바일: 게임 화면을 드래그해 이동 · 무기 아이템을 먹어 무기 교체!</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var canvas = $('sh-canvas');
      var wrap = wrapEl(canvas);
      var overlay = $('sh-overlay');
      var ovTitle = $('sh-ovtitle');
      var ovSub = $('sh-ovsub');
      var ovScore = $('sh-ovscore');
      var ovNewRec = $('sh-newrec');
      var retryBtn = $('sh-retry');
      var scoreEl = $('sh-score');
      var bestEl = $('sh-best');
      var stageEl = $('sh-stage');
      var livesEl = $('sh-lives');
      var powerEl = $('sh-power');
      var weaponEl = $('sh-weapon');
      var wiconEl = $('sh-wicon');
      var flashEl = $('sh-flash');
      var shieldEl = $('sh-shield');
      var bombBtn = $('sh-bomb');
      var bombNEl = $('sh-bombn');
      var bannerEl = $('sh-banner');
      var bossBar = $('sh-bossbar');
      var bossFill = $('sh-bossfill');

      function wrapEl(el) { return el.parentNode; }

      /* ── 렌더러 · 씬 ─────────────────────────── */
      var renderer = K.makeRenderer(canvas, { maxDpr: 1.6 });
      renderer.setSize(480, 640, false);
      var scene = new THREE.Scene();
      scene.background = new THREE.Color(0x0d2a44);
      scene.fog = new THREE.Fog(0x1d5b86, 40, 120);

      var camera = new THREE.PerspectiveCamera(50, W / H, 0.5, 300);
      camera.position.set(0, 30, 18);
      camera.lookAt(0, 0.6, -2);

      scene.add(new THREE.HemisphereLight(0xcfe9ff, 0x123a55, 0.55));
      var sun = new THREE.DirectionalLight(0xfff4dc, 0.95);
      sun.position.set(-18, 28, 14);
      scene.add(sun);
      var fill = new THREE.DirectionalLight(0x9fe4ff, 0.32);
      fill.position.set(16, 12, -20);
      scene.add(fill);

      /* 바다 */
      var seaTex = K.canvasTex(256, 256, function (g) {
        g.fillStyle = '#0c3550'; g.fillRect(0, 0, 256, 256);
        for (var i = 0; i < 90; i++) {
          var y = Math.random() * 256, w = 20 + Math.random() * 90;
          g.strokeStyle = 'rgba(168,224,255,' + (0.06 + Math.random() * 0.12) + ')';
          g.lineWidth = 1 + Math.random() * 2;
          g.beginPath();
          g.moveTo(Math.random() * 256, y);
          g.quadraticCurveTo(Math.random() * 256, y + 6, Math.random() * 256 + w, y);
          g.stroke();
        }
      });
      seaTex.wrapS = seaTex.wrapT = THREE.RepeatWrapping;
      seaTex.repeat.set(6, 8);
      var sea = new THREE.Mesh(new THREE.PlaneGeometry(240, 320),
        new THREE.MeshStandardMaterial({ map: seaTex, color: 0x62a8ce, roughness: 0.42, metalness: 0.28 }));
      sea.rotation.x = -Math.PI / 2;
      sea.position.set(0, 0, -10);
      scene.add(sea);

      /* 섬 · 구름 (스크롤 오브젝트) */
      var islands = [];
      var clouds = [];
      var cloudTex = K.cloudTexture();
      var rnd = K.mulberry(20261216);

      function makeIsland() {
        var g = new THREE.Group();
        var r = 1.5 + rnd() * 2.2;
        var base = new THREE.Mesh(K.cylGeo(r, r * 1.3, 1.8, 9), K.mat(0x8f7a52, { flat: true, rough: 1 }));
        base.position.y = -0.7; g.add(base);
        var top = new THREE.Mesh(K.cylGeo(r * 0.92, r * 0.95, 0.35, 9), K.mat(0x2f7f43, { flat: true, rough: 0.95 }));
        top.position.y = 0.18; g.add(top);
        var trees = 2 + Math.floor(rnd() * 3);
        for (var i = 0; i < trees; i++) {
          var th = 0.8 + rnd() * 1.1;
          var trunk = new THREE.Mesh(K.cylGeo(0.09, 0.12, th, 5), K.mat(0x6b4a2f));
          var a = rnd() * TAU, rr = rnd() * r * 0.6;
          trunk.position.set(Math.cos(a) * rr, 0.2 + th / 2, Math.sin(a) * rr);
          g.add(trunk);
          var crown = new THREE.Mesh(K.coneGeo(0.5 + rnd() * 0.3, th, 6), K.mat(0x1f6634, { flat: true }));
          crown.position.set(trunk.position.x, 0.2 + th + th * 0.4, trunk.position.z);
          g.add(crown);
        }
        // 산
        if (rnd() > 0.55) {
          var mt = new THREE.Mesh(K.coneGeo(r * 0.7, r * 1.4, 5), K.mat(0x4a5c4a, { flat: true, rough: 1 }));
          mt.position.y = r * 0.6; g.add(mt);
        }
        return g;
      }

      function makeCloud() {
        var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, opacity: 0.55, depthWrite: false }));
        var sc = 5 + rnd() * 6;
        sp.scale.set(sc, sc * 0.5, 1);
        return sp;
      }

      function placeIsland(o, z) {
        o.position.set(rand(-16, 16), 0, z);
        o.scale.setScalar(0.85 + rnd() * 0.55);
      }

      for (var i0 = 0; i0 < 8; i0++) {
        var isl = makeIsland();
        placeIsland(isl, -24 + i0 * 9);
        isl.userData.spd = 0.9 + rnd() * 0.5;
        scene.add(isl);
        islands.push(isl);
      }
      for (var c0 = 0; c0 < 14; c0++) {
        var cl = makeCloud();
        cl.position.set(rand(-20, 20), 10 + rnd() * 8, -28 + c0 * 5.5);
        cl.userData.spd = 1.6 + rnd() * 1.6;
        scene.add(cl);
        clouds.push(cl);
      }

      /* 넓어진 바다를 채우는 장식 (배 · 부표 · 암초 · 등대) */
      var decos = [];
      function makeBoat() {
        var g = new THREE.Group();
        var hull = new THREE.Mesh(K.boxGeo(1.5, 0.45, 0.7), K.mat(0x7a4a2a, { rough: 0.8 }));
        g.add(hull);
        var deck = new THREE.Mesh(K.boxGeo(1.1, 0.12, 0.55), K.mat(0xd9c8a8, { rough: 0.8 }));
        deck.position.y = 0.26; g.add(deck);
        var mast = new THREE.Mesh(K.cylGeo(0.05, 0.06, 1.5, 5), K.mat(0x4a3324));
        mast.position.y = 1.0; g.add(mast);
        var sail = new THREE.Mesh(K.boxGeo(0.06, 0.95, 0.62), K.mat(0xfff4d6, { rough: 0.8 }));
        sail.position.set(0.04, 1.0, 0); g.add(sail);
        return g;
      }
      function makeBuoy() {
        var g = new THREE.Group();
        var b1 = new THREE.Mesh(K.cylGeo(0.22, 0.32, 0.5, 8), K.mat(0xff4d5d, { rough: 0.5, emissive: 0x5a0c12, emi: 0.4 }));
        g.add(b1);
        var b2 = new THREE.Mesh(K.coneGeo(0.2, 0.55, 8), K.mat(0xffe27a, { basic: true }));
        b2.position.y = 0.5; g.add(b2);
        return g;
      }
      function makeSpire() {
        var g = new THREE.Group();
        var r = 1.0 + rnd() * 0.8;
        var rock = new THREE.Mesh(K.coneGeo(r, 3 + rnd() * 3.5, 5), K.mat(0x6a7588, { flat: true, rough: 1 }));
        rock.position.y = 1.2; g.add(rock);
        var top = new THREE.Mesh(K.coneGeo(r * 0.5, 1.4, 5), K.mat(0x8f9aad, { flat: true, rough: 0.95 }));
        top.position.y = 3.4; g.add(top);
        return g;
      }
      function makeLighthouse() {
        var g = new THREE.Group();
        var isl = new THREE.Mesh(K.cylGeo(2.2, 2.6, 0.9, 9), K.mat(0x3a7a4a, { flat: true, rough: 0.95 }));
        isl.position.y = -0.2; g.add(isl);
        var tower = new THREE.Mesh(K.cylGeo(0.42, 0.62, 2.8, 10), K.mat(0xf4f4f0, { rough: 0.7 }));
        tower.position.y = 1.6; g.add(tower);
        var stripe = new THREE.Mesh(K.cylGeo(0.52, 0.58, 0.6, 10), K.mat(0xe8365d, { rough: 0.6 }));
        stripe.position.y = 1.8; g.add(stripe);
        var lamp = new THREE.Mesh(K.sphereGeo(0.34, 10), K.mat(0xffe27a, { basic: true }));
        lamp.position.y = 3.2; g.add(lamp);
        var roof = new THREE.Mesh(K.coneGeo(0.44, 0.5, 8), K.mat(0x3a4458, { rough: 0.7 }));
        roof.position.y = 3.6; g.add(roof);
        return g;
      }
      for (var d0 = 0; d0 < 12; d0++) {
        var kind = d0 % 4;
        var d = kind === 0 ? makeBoat() : kind === 1 ? makeBuoy() : kind === 2 ? makeSpire() : makeLighthouse();
        var dx = (d0 % 2 ? 1 : -1) * (3 + rnd() * 13);
        d.position.set(dx, 0, -30 + d0 * 5.5 + rnd() * 3);
        d.rotation.y = rnd() * TAU;
        d.userData.spd = 0.9 + rnd() * 0.5;
        d.userData.bob = rnd() * TAU;
        scene.add(d);
        decos.push(d);
      }
      // 태양 발광 (화면 위쪽 먼 바다)
      var sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: K.glowTexture('rgba(255,230,170,.9)'), color: 0xffe9b0, transparent: true, opacity: 0.55,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
      }));
      sunSprite.scale.set(26, 18, 1);
      sunSprite.position.set(-8, 8, -58);
      scene.add(sunSprite);

      /* ── 기체 모델 ───────────────────────────── */
      function makePlayerPlane() {
        var g = new THREE.Group();
        var silver = K.mat(0xdbe9f7, { metal: 0.65, rough: 0.28 });
        var accent = K.mat(0x2f7fe0, { metal: 0.4, rough: 0.4 });
        var dark = K.mat(0x1b2b44, { rough: 0.6 });
        var body = new THREE.Mesh(K.cylGeo(0.3, 0.42, 2.6, 10), silver);
        body.rotation.x = Math.PI / 2; g.add(body);
        var nose = new THREE.Mesh(K.coneGeo(0.3, 0.9, 10), K.mat(0xff8a4d, { metal: 0.4, rough: 0.35 }));
        nose.rotation.x = -Math.PI / 2; nose.position.z = -1.72; g.add(nose);
        var canopy = new THREE.Mesh(K.sphereGeo(0.26, 10), K.mat(0x9fe8ff, { metal: 0.3, rough: 0.12, emissive: 0x1a4a66, emi: 0.4 }));
        canopy.scale.set(0.8, 0.9, 1.5); canopy.position.set(0, 0.22, -0.35); g.add(canopy);
        var wing = new THREE.Mesh(K.boxGeo(3.4, 0.12, 0.78), silver);
        wing.position.set(0, -0.02, 0.05); g.add(wing);
        var wingA = new THREE.Mesh(K.boxGeo(3.0, 0.1, 0.2), accent);
        wingA.position.set(0, 0.02, -0.22); g.add(wingA);
        var tail = new THREE.Mesh(K.boxGeo(1.35, 0.1, 0.42), silver);
        tail.position.set(0, 0.02, 1.05); g.add(tail);
        var fin = new THREE.Mesh(K.boxGeo(0.1, 0.55, 0.5), accent);
        fin.position.set(0, 0.3, 1.15); g.add(fin);
        var tipL = new THREE.Mesh(K.boxGeo(0.12, 0.2, 0.3), K.mat(0xff4d5d, { emissive: 0x661018, emi: 0.5 }));
        tipL.position.set(-1.72, 0, 0.05); g.add(tipL);
        var tipR = tipL.clone(); tipR.position.x = 1.72; g.add(tipR);
        var flame = new THREE.Mesh(K.coneGeo(0.26, 1.0, 8), K.mat(0xffc83d, { basic: true, opacity: 0.9 }));
        flame.rotation.x = Math.PI / 2; flame.position.z = 1.6; g.add(flame);
        var prop = new THREE.Group();
        for (var b = 0; b < 2; b++) {
          var bl = new THREE.Mesh(K.boxGeo(1.5, 0.06, 0.14), K.mat(0x8fa8c0, { metal: 0.5, rough: 0.4, opacity: 0.85 }));
          bl.rotation.z = b * Math.PI / 2; prop.add(bl);
        }
        prop.position.z = -2.16; g.add(prop);
        g.userData = { prop: prop, flame: flame, wing: wing, dark: dark };
        return g;
      }

      function makeEnemyPlane(kind) {
        var g = new THREE.Group();
        var cols = {
          scout: { main: 0xff6a3d, dark: 0x7c1f10, glow: 0xffb03d },
          diver: { main: 0x2fa8e0, dark: 0x0b3f6b, glow: 0x4fd8ff },
          gunner: { main: 0xa65cf0, dark: 0x3c146e, glow: 0xc46bff },
          minion: { main: 0xff4d6d, dark: 0x6b1020, glow: 0xff8a9d }
        }[kind] || { main: 0xff6a3d, dark: 0x7c1f10, glow: 0xffb03d };
        var mainM = K.mat(cols.main, { metal: 0.35, rough: 0.45 });
        var darkM = K.mat(cols.dark, { rough: 0.7 });
        var body = new THREE.Mesh(K.cylGeo(0.22, 0.32, 1.7, 8), mainM);
        body.rotation.x = Math.PI / 2; g.add(body);
        var nose = new THREE.Mesh(K.coneGeo(0.22, 0.7, 8), darkM);
        nose.rotation.x = -Math.PI / 2; nose.position.z = 1.15; g.add(nose);
        var canopy = new THREE.Mesh(K.sphereGeo(0.2, 8), K.mat(0x112233, { metal: 0.4, rough: 0.2 }));
        canopy.position.set(0, 0.18, 0.15); g.add(canopy);
        var wing = new THREE.Mesh(K.boxGeo(2.3, 0.1, 0.55), mainM);
        wing.position.z = -0.1; g.add(wing);
        if (kind === 'gunner') {
          var turret = new THREE.Mesh(K.cylGeo(0.26, 0.3, 0.35, 8), darkM);
          turret.position.set(0, 0.26, 0.05); g.add(turret);
        }
        var tail = new THREE.Mesh(K.boxGeo(0.8, 0.09, 0.3), darkM);
        tail.position.z = -0.8; g.add(tail);
        var glow = new THREE.Mesh(K.sphereGeo(0.18, 8), K.mat(cols.glow, { basic: true }));
        glow.position.z = -1.0; glow.scale.set(1, 1, 2.2); g.add(glow);
        g.castShadow = false;
        g.userData = { glow: glow, mainM: mainM };
        return g;
      }

      function makeBossShip(stage) {
        var g = new THREE.Group();
        var hullM = K.mat(0x4b5a7a, { metal: 0.55, rough: 0.42 });
        var plateM = K.mat(0x8c1c2c, { metal: 0.4, rough: 0.5 });
        var glowM = K.mat(0xff5a2b, { basic: true });
        var hull = new THREE.Mesh(K.boxGeo(7.2, 1.1, 4.4), hullM);
        g.add(hull);
        var nose = new THREE.Mesh(K.coneGeo(1.4, 2.4, 8), plateM);
        nose.rotation.x = -Math.PI / 2; nose.position.set(0, 0, 3.1); g.add(nose);
        var wingL = new THREE.Mesh(K.boxGeo(4.6, 0.5, 2.2), hullM);
        wingL.position.set(-4.8, 0.05, -0.4); wingL.rotation.z = 0.08; g.add(wingL);
        var wingR = wingL.clone(); wingR.position.x = 4.8; wingR.rotation.z = -0.08; g.add(wingR);
        var stripeL = new THREE.Mesh(K.boxGeo(4.2, 0.16, 0.5), plateM);
        stripeL.position.set(-4.8, 0.32, -0.4); g.add(stripeL);
        var stripeR = stripeL.clone(); stripeR.position.x = 4.8; g.add(stripeR);
        var cockpit = new THREE.Mesh(K.sphereGeo(1.15, 12), K.mat(0x2a4a6a, { metal: 0.5, rough: 0.2, emissive: 0x0b2a44, emi: 0.6 }));
        cockpit.scale.set(1, 0.72, 1.25); cockpit.position.set(0, 0.72, 0.4); g.add(cockpit);
        var engineL = new THREE.Mesh(K.cylGeo(0.55, 0.65, 1.0, 10), K.mat(0x2b3450, { metal: 0.6, rough: 0.4 }));
        engineL.rotation.x = Math.PI / 2; engineL.position.set(-1.9, 0, -2.4); g.add(engineL);
        var engineR = engineL.clone(); engineR.position.x = 1.9; g.add(engineR);
        var jetL = new THREE.Mesh(K.coneGeo(0.45, 1.5, 8), K.mat(0x7df3ff, { basic: true, opacity: 0.85 }));
        jetL.rotation.x = Math.PI / 2; jetL.position.set(-1.9, 0, -3.4); g.add(jetL);
        var jetR = jetL.clone(); jetR.position.x = 1.9; g.add(jetR);
        var turrets = [];
        [-2.6, 2.6].forEach(function (tx) {
          var t = new THREE.Mesh(K.cylGeo(0.42, 0.5, 0.5, 8), plateM);
          t.position.set(tx, 0.62, 0.2); g.add(t);
          var barrel = new THREE.Mesh(K.cylGeo(0.12, 0.12, 1.1, 6), K.mat(0x223040, { metal: 0.6 }));
          barrel.rotation.x = Math.PI / 2; barrel.position.set(tx, 0.62, 0.9); g.add(barrel);
          turrets.push(t);
        });
        var eye = new THREE.Mesh(K.sphereGeo(0.3, 10), glowM);
        eye.position.set(0, 0.1, 2.35); g.add(eye);
        var hornL = new THREE.Mesh(K.coneGeo(0.28, 1.2, 6), plateM);
        hornL.position.set(-2.2, 1.1, 1.4); hornL.rotation.z = 0.5; g.add(hornL);
        var hornR = hornL.clone(); hornR.position.x = 2.2; hornR.rotation.z = -0.5; g.add(hornR);
        g.scale.setScalar(0.92 + Math.min(0.35, stage * 0.05));
        g.userData = { turrets: turrets, eye: eye };
        return g;
      }

      /* ── 무기 시스템 ───────────────────────────── */
      var WEAPONS = {
        basic: { name: '기본 단발', icon: '🔹', color: 0x5fe6ff },
        twin: { name: '트윈 2연발', icon: '🔷', color: 0x5fe6ff },
        spread: { name: '스프레드 확산', icon: '🔶', color: 0xffe27a },
        missile: { name: '유도 미사일', icon: '🚀', color: 0xff9a3c },
        laser: { name: '관통 플라즈마', icon: '⚡', color: 0xff5ad8 }
      };
      var WEAPON_DROPS = ['twin', 'spread', 'missile', 'laser'];
      function weaponFireDelay() {
        var t = state.weapon, lv = state.weaponLv;
        if (t === 'twin') return [0.12, 0.11, 0.1][lv - 1];
        if (t === 'spread') return [0.17, 0.16, 0.15][lv - 1];
        if (t === 'missile') return [0.3, 0.27, 0.24][lv - 1];
        if (t === 'laser') return [0.16, 0.14, 0.12][lv - 1];
        return [0.13, 0.12, 0.11][lv - 1];
      }
      function weaponIconTex(kind) {
        var cv = document.createElement('canvas');
        cv.width = 96; cv.height = 96;
        var c = cv.getContext('2d');
        var bg = { twin: '#0d5a7a', spread: '#a86a00', missile: '#a8460c', laser: '#8a1680' }[kind] || '#1c3a5a';
        var rim = { twin: '#7df3ff', spread: '#ffe27a', missile: '#ffb46a', laser: '#ff8ae8' }[kind] || '#9fe8ff';
        c.fillStyle = bg; c.beginPath(); c.arc(48, 48, 43, 0, Math.PI * 2); c.fill();
        c.strokeStyle = rim; c.lineWidth = 6; c.stroke();
        c.fillStyle = '#ffffff'; c.strokeStyle = '#ffffff';
        if (kind === 'twin') {
          c.fillStyle = '#dffcff';
          c.fillRect(28, 26, 12, 40); c.fillRect(56, 26, 12, 40);
          c.beginPath(); c.moveTo(34, 20); c.lineTo(42, 8); c.lineTo(42, 26); c.fill();
          c.beginPath(); c.moveTo(62, 20); c.lineTo(70, 8); c.lineTo(70, 26); c.fill();
        } else if (kind === 'spread') {
          c.fillStyle = '#fff3b0';
          [-0.42, 0, 0.42].forEach(function (a) {
            c.save(); c.translate(48, 70); c.rotate(a);
            c.fillRect(-5, -50, 10, 38);
            c.beginPath(); c.moveTo(-5, -50); c.lineTo(0, -60); c.lineTo(5, -50); c.fill();
            c.restore();
          });
        } else if (kind === 'missile') {
          c.fillStyle = '#ffe0c0';
          c.save(); c.translate(48, 48); c.rotate(-Math.PI / 4);
          c.beginPath(); c.moveTo(0, -34); c.quadraticCurveTo(14, -22, 12, 6); c.lineTo(12, 24); c.lineTo(-12, 24); c.lineTo(-12, 6); c.quadraticCurveTo(-14, -22, 0, -34); c.fill();
          c.fillStyle = '#ff6a3d'; c.beginPath(); c.moveTo(-12, 24); c.lineTo(-22, 36); c.lineTo(-12, 34); c.fill();
          c.beginPath(); c.moveTo(12, 24); c.lineTo(22, 36); c.lineTo(12, 34); c.fill();
          c.beginPath(); c.moveTo(-5, 24); c.lineTo(0, 42); c.lineTo(5, 24); c.fill();
          c.restore();
        } else if (kind === 'laser') {
          c.strokeStyle = '#ffd0f6'; c.lineWidth = 9; c.lineCap = 'round';
          c.beginPath(); c.moveTo(48, 16); c.lineTo(48, 80); c.stroke();
          c.strokeStyle = '#ffffff'; c.lineWidth = 3;
          c.beginPath(); c.moveTo(48, 16); c.lineTo(48, 80); c.stroke();
          c.beginPath(); c.moveTo(30, 48); c.lineTo(66, 48); c.stroke();
        }
        var tex = new THREE.CanvasTexture(cv);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
      }

      /* 큰 폭탄 미사일 모델 (필살기 연출) */
      function makeBigMissile() {
        var g = new THREE.Group();
        var body = new THREE.Mesh(K.cylGeo(0.75, 1.0, 3.4, 14), K.mat(0xe6eefc, { metal: 0.6, rough: 0.28 }));
        body.rotation.x = Math.PI / 2;
        g.add(body);
        var band1 = new THREE.Mesh(K.cylGeo(0.84, 0.9, 0.42, 14), K.mat(0xff4d5d, { metal: 0.4, rough: 0.4, emissive: 0x5a0c12, emi: 0.4 }));
        band1.rotation.x = Math.PI / 2; band1.position.z = 0.55; g.add(band1);
        var band2 = new THREE.Mesh(K.cylGeo(1.0, 0.96, 0.34, 14), K.mat(0xffc83d, { metal: 0.5, rough: 0.35 }));
        band2.rotation.x = Math.PI / 2; band2.position.z = -0.85; g.add(band2);
        var nose = new THREE.Mesh(K.coneGeo(0.78, 1.5, 14), K.mat(0xff3b3b, { metal: 0.4, rough: 0.32 }));
        nose.rotation.x = -Math.PI / 2; nose.position.z = -2.4; g.add(nose);
        // 날개 4장
        for (var i = 0; i < 4; i++) {
          var a = i * Math.PI / 2 + Math.PI / 4;
          var fin = new THREE.Mesh(K.boxGeo(0.12, 1.1, 1.0), K.mat(0xd9c27a, { metal: 0.5, rough: 0.35 }));
          fin.position.set(Math.cos(a) * 1.05, Math.sin(a) * 1.05, 1.25);
          fin.rotation.z = a + Math.PI / 2;
          g.add(fin);
        }
        var flame = new THREE.Mesh(K.coneGeo(0.7, 2.6, 10), new THREE.MeshBasicMaterial({ color: 0xffc83d, transparent: true, opacity: 0.95 }));
        flame.rotation.x = Math.PI / 2; flame.position.z = 3.4; g.add(flame);
        var flame2 = new THREE.Mesh(K.coneGeo(0.42, 1.8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 }));
        flame2.rotation.x = Math.PI / 2; flame2.position.z = 3.0; g.add(flame2);
        var glow = new THREE.Sprite(new THREE.SpriteMaterial({
          map: K.glowTexture('rgba(255,150,60,.95)'), color: 0xffb04a, transparent: true, opacity: 0.9,
          blending: THREE.AdditiveBlending, depthWrite: false
        }));
        glow.scale.set(7, 7, 1); glow.position.z = 2.2; g.add(glow);
        g.userData = { flame: flame, flame2: flame2, glow: glow };
        return g;
      }

      /* ── 상태 ─────────────────────────────────── */
      var storedBest = Number(Arcade.storage.get(BEST_KEY, 0)) || 0;
      var state = null;
      var keys = {};
      var dragging = false;
      var lastPtr = { x: 0, y: 0 };
      var destroyed = false;
      var rafId = 0;
      var lastTs = 0;
      var ac = new AbortController();

      var player = makePlayerPlane();
      player.position.set(0, 2.6, wz(H - 96));
      player.scale.setScalar(0.65);   // 기체 축소 — 탄막 회피·시야 확보
      scene.add(player);

      var bullets = [];
      var ebullets = [];
      var enemies = [];
      var powerups = [];
      var enemyUid = 0;
      var fx = K.makeParticles(scene, { max: 260 });
      var rings = [];
      var bulletPool = { p: [], e: [] };

      function newState() {
        return {
          status: 'playing', time: 0,
          score: 0, best: storedBest,
          stage: 1, waveInStage: 0, wave: 0, phase: 'wave',
          lives: 3, bombs: 2, shield: 0,
          weapon: 'basic', weaponLv: 1, bombFlight: null, shake: 0,
          invuln: 1.2, fireT: 0,
          player: { x: W / 2, y: H - 96, vx: 0, vy: 0 },
          boss: null, banner: null, bannerT: 0, clearT: 0,
          queue: [], queueT: 0, waveClearing: 0
        };
      }

      function banner(text, kind, dur) {
        state.banner = { text: text, kind: kind || '', dur: dur || 1.8 };
        state.bannerT = 0;
        bannerEl.textContent = text;
        bannerEl.className = 'sh-banner show ' + (kind || '');
      }
      function hideBanner() { bannerEl.className = 'sh-banner'; }

      /* ── 적 스폰 ─────────────────────────────── */
      function addEnemy(kind, x, y, o) {
        o = o || {};
        var m = makeEnemyPlane(kind);
        m.position.set(wx(x), 2.2 + rand(0, 0.6), wz(y));
        scene.add(m);
        var hpTable = { scout: 2, diver: 2, gunner: 4, minion: 1 };
        var e = {
          uid: ++enemyUid,
          kind: kind, mesh: m, x: x, y: y,
          vx: o.vx || 0, vy: o.vy || 90 + state.stage * 10,
          hp: (o.hp || hpTable[kind] || 2) + Math.floor(state.stage * 0.6),
          maxHp: (o.hp || hpTable[kind] || 2) + Math.floor(state.stage * 0.6),
          t: rand(0, 6), r: kind === 'gunner' ? 22 : 17,
          amp: rand(20, 60), ampT: rand(0, TAU), baseX: x,
          fireT: rand(1.0, 2.4), dead: false, dive: kind === 'diver',
          homeY: o.homeY || 0, score: kind === 'gunner' ? 260 : kind === 'diver' ? 170 : 110
        };
        enemies.push(e);
        return e;
      }

      function spawnFormation(wave) {
        var cx = 110 + Math.random() * (W - 220);
        var n = 5;
        for (var i = 0; i < n; i++) {
          var off = (i - (n - 1) / 2) * 44;
          var e = addEnemy('scout', cx + off, -40 - Math.abs(off) * 0.55, { homeY: 90 + Math.abs(off) * 0.4 });
          e.form = true;
          e.baseX = cx + off;
        }
      }

      function spawnDiver(side) {
        addEnemy('diver', side > 0 ? W + 30 : -30, rand(-40, 200), { vx: side > 0 ? -140 : 140, vy: 60 });
      }

      function spawnGunner(side) {
        var e = addEnemy('gunner', side > 0 ? W - 70 : 70, -50, { homeY: 110 });
        e.stay = true;
      }

      function spawnBoss(stage) {
        var m = makeBossShip(stage);
        m.position.set(0, 3.4, wz(-120));
        scene.add(m);
        var hp = 90 + (stage - 1) * 80;
        var b = {
          mesh: m, x: W / 2, y: -120, hp: hp, maxHp: hp, t: 0,
          dir: stage % 2 ? -1 : 1, entered: false, fireT: 2.0,
          volley: 0, minionT: 5, phase: 0, dead: false, hit: 0
        };
        state.boss = b;
        bossBar.hidden = false;
        bossFill.style.width = '100%';
        banner('WARNING!! BOSS', 'boss', 2.4);
      }

      /* ── 탄 · 이펙트 ─────────────────────────── */
      // 총알은 밝은 심 + 발광 궤적(스프라이트)으로 그려 선명하게 보이도록 한다
      function boltTexture() {
        var cw = 64, ch = 160;
        var cv = document.createElement('canvas');
        cv.width = cw; cv.height = ch;
        var g = cv.getContext('2d');
        var lg = g.createLinearGradient(0, ch, 0, 0);
        lg.addColorStop(0, 'rgba(90,220,255,0)');
        lg.addColorStop(0.4, 'rgba(120,240,255,0.45)');
        lg.addColorStop(0.78, 'rgba(215,255,255,0.92)');
        lg.addColorStop(1, 'rgba(255,255,255,1)');
        g.beginPath();
        g.moveTo(cw * 0.5, 3);
        g.quadraticCurveTo(cw * 0.95, 30, cw * 0.64, ch * 0.6);
        g.lineTo(cw * 0.5, ch);
        g.lineTo(cw * 0.36, ch * 0.6);
        g.quadraticCurveTo(cw * 0.05, 30, cw * 0.5, 3);
        g.closePath();
        g.fillStyle = lg; g.fill();
        var rg = g.createRadialGradient(cw * 0.5, 16, 1, cw * 0.5, 16, 25);
        rg.addColorStop(0, 'rgba(255,255,255,1)');
        rg.addColorStop(0.45, 'rgba(200,250,255,0.7)');
        rg.addColorStop(1, 'rgba(110,225,255,0)');
        g.fillStyle = rg;
        g.beginPath(); g.arc(cw * 0.5, 16, 25, 0, Math.PI * 2); g.fill();
        var tex = new THREE.CanvasTexture(cv);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
      }
      var boltTex = boltTexture();
      var pBulletGeos = {
        core: K.boxGeo(0.2, 0.2, 1.5),
        halo: K.boxGeo(0.5, 0.5, 2.1),
        tip: K.coneGeo(0.14, 0.5, 6)
      };
      var pBulletMats = {
        core: new THREE.MeshBasicMaterial({ color: 0xffffff }),
        halo: new THREE.MeshBasicMaterial({ color: 0x5fe6ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }),
        tip: new THREE.MeshBasicMaterial({ color: 0xeaffff })
      };
      var boltSpriteMat = new THREE.SpriteMaterial({
        map: boltTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 1
      });
      function makePlayerBulletMesh() {
        var g = new THREE.Group();
        var streak = new THREE.Sprite(boltSpriteMat);
        streak.scale.set(1.15, 3.4, 1);
        g.add(streak);
        g.add(new THREE.Mesh(pBulletGeos.halo, pBulletMats.halo));
        g.add(new THREE.Mesh(pBulletGeos.core, pBulletMats.core));
        var tip = new THREE.Mesh(pBulletGeos.tip, pBulletMats.tip);
        tip.rotation.x = -Math.PI / 2;
        tip.position.z = -0.95;
        g.add(tip);
        scene.add(g);
        return g;
      }
      function makeMissileBulletMesh() {
        var g = new THREE.Group();
        var body = new THREE.Mesh(K.cylGeo(0.16, 0.2, 0.9, 8), K.mat(0xf0f4ff, { metal: 0.6, rough: 0.3 }));
        body.rotation.x = Math.PI / 2; g.add(body);
        var nose = new THREE.Mesh(K.coneGeo(0.17, 0.42, 8), K.mat(0xff5a3d, { metal: 0.4, rough: 0.35 }));
        nose.rotation.x = -Math.PI / 2; nose.position.z = -0.65; g.add(nose);
        for (var i = 0; i < 3; i++) {
          var a = i * Math.PI * 2 / 3;
          var fin = new THREE.Mesh(K.boxGeo(0.06, 0.34, 0.3), K.mat(0xffc83d, { metal: 0.5, rough: 0.35 }));
          fin.position.set(Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.36);
          fin.rotation.z = a + Math.PI / 2;
          g.add(fin);
        }
        var flame = new THREE.Mesh(K.coneGeo(0.13, 0.7, 6), new THREE.MeshBasicMaterial({ color: 0xffa43d, transparent: true, opacity: 0.95 }));
        flame.rotation.x = Math.PI / 2; flame.position.z = 0.85; g.add(flame);
        var glow = new THREE.Sprite(new THREE.SpriteMaterial({
          map: K.glowTexture('rgba(255,150,60,.95)'), color: 0xffb04a, transparent: true, opacity: 0.85,
          blending: THREE.AdditiveBlending, depthWrite: false
        }));
        glow.scale.set(1.8, 1.8, 1); g.add(glow);
        g.userData = { flame: flame };
        scene.add(g);
        return g;
      }
      function makePlasmaBulletMesh() {
        var g = new THREE.Group();
        var halo = new THREE.Mesh(K.boxGeo(0.66, 0.66, 4.2), new THREE.MeshBasicMaterial({ color: 0xff5ad8, transparent: true, opacity: 0.38, blending: THREE.AdditiveBlending, depthWrite: false }));
        g.add(halo);
        var mid = new THREE.Mesh(K.boxGeo(0.4, 0.4, 3.8), new THREE.MeshBasicMaterial({ color: 0xff9cf0, transparent: true, opacity: 0.9 }));
        g.add(mid);
        var core = new THREE.Mesh(K.boxGeo(0.2, 0.2, 3.4), new THREE.MeshBasicMaterial({ color: 0xffffff }));
        g.add(core);
        var tip = new THREE.Mesh(K.coneGeo(0.24, 0.8, 6), new THREE.MeshBasicMaterial({ color: 0xffd0f6 }));
        tip.rotation.x = -Math.PI / 2; tip.position.z = -2.0; g.add(tip);
        var glow = new THREE.Sprite(new THREE.SpriteMaterial({
          map: K.glowTexture('rgba(255,120,230,.95)'), color: 0xff8ae8, transparent: true, opacity: 0.8,
          blending: THREE.AdditiveBlending, depthWrite: false
        }));
        glow.scale.set(2.2, 2.6, 1); g.add(glow);
        scene.add(g);
        return g;
      }
      var bulletPoolByKind = { shot: [], missile: [], plasma: [] };
      function makeBulletMeshByKind(kind) {
        if (kind === 'missile') return makeMissileBulletMesh();
        if (kind === 'plasma') return makePlasmaBulletMesh();
        return makePlayerBulletMesh();
      }
      function pBulletMesh(kind) {
        kind = kind || 'shot';
        var pool = bulletPoolByKind[kind];
        var m = pool.pop();
        if (m) { if (m.parent !== scene) scene.add(m); }
        else m = makeBulletMeshByKind(kind);
        m.visible = true;
        m.scale.set(1, 1, 1);
        return m;
      }
      function releaseBulletMesh(b) {
        scene.remove(b.mesh);
        var pool = bulletPoolByKind[b.kind] || bulletPoolByKind.shot;
        pool.push(b.mesh);
      }
      // 총구 섬광 (짧게 번쩍였다 사라짐)
      var muzzlePool = [];
      var muzzles = [];
      var muzzleGeo = K.sphereGeo(0.42, 10);
      var muzzleMat = new THREE.MeshBasicMaterial({ color: 0xffe66a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
      var muzzleMatPink = new THREE.MeshBasicMaterial({ color: 0xff8ae8, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
      function spawnMuzzle(x, y, pink) {
        var m = muzzlePool.pop();
        if (!m) { m = new THREE.Mesh(muzzleGeo, muzzleMat); scene.add(m); }
        m.visible = true;
        m.material = pink ? muzzleMatPink : muzzleMat;
        m.position.set(wx(x), 2.7, wz(y - 18));
        m.scale.setScalar(1.15);
        m.userData.t = 0;
        muzzles.push(m);
      }
      function updateMuzzles(dt) {
        for (var i = muzzles.length - 1; i >= 0; i--) {
          var m = muzzles[i];
          m.userData.t += dt;
          var k = m.userData.t / 0.09;
          if (k >= 1) { m.visible = false; muzzlePool.push(m); muzzles.splice(i, 1); continue; }
          m.scale.setScalar(1.15 * (1 - k * 0.55));
          m.rotation.z += dt * 9;
        }
      }
      function eBulletMesh(kind) {
        var m = bulletPool.e.pop();
        if (!m) {
          m = new THREE.Mesh(K.sphereGeo(0.2, 8), K.mat(0xffd24a, { basic: true }));
          scene.add(m);
        } else if (m.parent !== scene) {
          scene.add(m);
        }
        m.material = kind === 'laser' ? K.mat(0xff6ad5, { basic: true }) : K.mat(0xffd24a, { basic: true });
        m.scale.set(1, 1, kind === 'laser' ? 3.2 : 1);
        m.visible = true;
        return m;
      }

      function nearestTarget() {
        var p = state.player;
        var best = null, bd = 1e9;
        for (var i = 0; i < enemies.length; i++) {
          var e = enemies[i];
          if (e.dead) continue;
          var d = Math.abs(e.x - p.x) + Math.abs(e.y - p.y) + (e.y > p.y ? 200 : 0);
          if (d < bd) { bd = d; best = { x: e.x, y: e.y }; }
        }
        if (state.boss && !state.boss.dead) {
          var db = Math.abs(state.boss.x - p.x) + Math.abs(state.boss.y - p.y) * 0.5;
          if (db < bd + 120) { best = { x: state.boss.x, y: state.boss.y + 20 }; }
        }
        return best;
      }
      function spawnPBullet(kind, x, y, vx, vy, dmg, extra) {
        extra = extra || {};
        var m = pBulletMesh(kind);
        m.position.set(wx(x), 2.6, wz(y));
        m.rotation.y = Math.atan2(vx, vy) + Math.PI; // 기본은 위(-z) 방향
        if (kind === 'missile') m.rotation.y = -Math.atan2(vx, -vy);
        bullets.push({
          mesh: m, kind: kind, x: x, y: y, vx: vx, vy: vy, dmg: dmg,
          pierce: !!extra.pierce, homing: !!extra.homing, splash: extra.splash || 0,
          hitIds: {}, life: extra.life || 3.0, t: 0
        });
      }

      function firePlayer() {
        var p = state.player;
        var type = state.weapon, lv = state.weaponLv;
        var i, a;
        if (type === 'twin') {
          var offs = lv === 1 ? [-11, 11] : lv === 2 ? [-17, -6, 6, 17] : [-22, -14, -6, 6, 14, 22];
          for (i = 0; i < offs.length; i++) {
            spawnPBullet('shot', p.x + offs[i], p.y - 12, 0, -800, 1 + (lv - 1) * 0.25);
          }
          spawnMuzzle(p.x - 12, p.y); spawnMuzzle(p.x + 12, p.y);
        } else if (type === 'spread') {
          var n = lv === 1 ? 3 : lv === 2 ? 5 : 7;
          var span = lv === 1 ? 0.36 : lv === 2 ? 0.7 : 0.9;
          for (i = 0; i < n; i++) {
            a = -span / 2 + (span / (n - 1)) * i;
            spawnPBullet('shot', p.x, p.y - 12, Math.sin(a) * 780, -Math.cos(a) * 780, 0.9 + (lv - 1) * 0.15);
          }
          spawnMuzzle(p.x, p.y);
        } else if (type === 'missile') {
          var count = lv === 1 ? 2 : lv === 2 ? 3 : 4;
          var tg = nearestTarget();
          for (i = 0; i < count; i++) {
            var side = count === 1 ? 0 : (i / (count - 1) - 0.5) * 2;
            var mx = p.x + side * 26;
            spawnPBullet('missile', mx, p.y - 8, side * 150, -430, 2.4 + (lv - 1) * 0.5, { homing: true, splash: 36, life: 3.2 });
            if (tg) { /* 유도는 update에서 */ }
          }
          spawnMuzzle(p.x, p.y);
        } else if (type === 'laser') {
          var beams = lv === 1 ? [0] : lv === 2 ? [-13, 13] : [-20, 0, 20];
          for (i = 0; i < beams.length; i++) {
            spawnPBullet('plasma', p.x + beams[i], p.y - 26, 0, -1150, 1.9 + (lv - 1) * 0.45, { pierce: true, life: 1.4 });
          }
          spawnMuzzle(p.x, p.y, true);
        } else {
          var shots = lv === 1 ? [[0, 0]] : lv === 2 ? [[-9, 0], [9, 0]] : [[-13, -40], [0, 0], [13, 40]];
          for (i = 0; i < shots.length; i++) {
            spawnPBullet('shot', p.x + shots[i][0], p.y - 12, shots[i][1], -760, 1 + (lv - 1) * 0.2);
          }
          spawnMuzzle(p.x, p.y);
        }
      }

      function eBullet(x, y, ang, speed, kind) {
        var m = eBulletMesh(kind);
        m.position.set(wx(x), 2.4, wz(y));
        var vx = Math.cos(ang) * speed, vy = Math.sin(ang) * speed;
        m.rotation.y = -ang + Math.PI / 2;
        ebullets.push({ mesh: m, x: x, y: y, vx: vx, vy: vy, r: kind === 'laser' ? 8 : 6 });
      }

      function ring(x, y, color) {
        var m = new THREE.Mesh(K.geo('ring1', function () { return new THREE.RingGeometry(0.4, 0.9, 20); }),
          K.mat(color, { basic: true, opacity: 0.9, side: THREE.DoubleSide }));
        m.rotation.x = -Math.PI / 2;
        m.position.set(wx(x), 0.4, wz(y));
        scene.add(m);
        rings.push({ mesh: m, t: 0 });
      }

      function boom(x, y, scale, colors) {
        var wxp = wx(x), wzp = wz(y);
        fx.burst(wxp, 2.2, wzp, colors ? colors[0] : 0xffc83d, Math.round(10 * scale), 8 * scale, { gravity: 4, spreadZ: 1, max: 0.5 });
        fx.burst(wxp, 2.2, wzp, 0xff6a3d, Math.round(8 * scale), 6 * scale, { gravity: 3, max: 0.42 });
        fx.burst(wxp, 2.2, wzp, 0xffffff, Math.round(5 * scale), 5 * scale, { gravity: 0, max: 0.3 });
        ring(x, y, 0xffd24a);
      }

      function popScore(x, y, amount) {
        state.score += amount;
        fx.burst(wx(x), 2.4, wz(y), 0xffe27a, 3, 2, { gravity: 0, max: 0.25 });
      }

      /* ── 피격 ─────────────────────────────────── */
      function damageEnemy(e, dmg) {
        e.hp -= dmg;
        e.mesh.userData.glow.material = K.mat(0xffffff, { basic: true });
        setTimeout(function () { if (e.mesh && !e.dead) e.mesh.userData.glow.material = K.mat(0xffb03d, { basic: true }); }, 60);
        if (e.hp <= 0 && !e.dead) {
          e.dead = true;
          popScore(e.x, e.y, e.score);
          boom(e.x, e.y, 1.0);
          scene.remove(e.mesh);
          // 무기·실드·폭탄 아이템 드랍 (가끔, 그리고 일정 처치마다 확정)
          state.kills = (state.kills || 0) + 1;
          if (Math.random() < 0.34 || state.kills % 4 === 0) dropRandom(e.x, e.y);
        }
      }

      function damageBoss(dmg) {
        var b = state.boss;
        if (!b || b.dead) return;
        b.hp -= dmg;
        b.hit = 0.08;
        bossFill.style.width = Math.max(0, (b.hp / b.maxHp) * 100) + '%';
        if (b.hp <= 0) {
          b.dead = true;
          state.score += 1500 * state.stage;
          for (var i = 0; i < 6; i++) {
            boom(b.x + rand(-40, 40), b.y + rand(-30, 30), 1.6);
          }
          dropPowerup(b.x - 40, b.y + 20, WEAPON_DROPS[Math.floor(Math.random() * WEAPON_DROPS.length)]);
          dropPowerup(b.x + 40, b.y + 20, 'B');
          scene.remove(b.mesh);
          bossBar.hidden = true;
          stageClear();
        }
      }

      function hitPlayer() {
        var p = state.player;
        if (state.invuln > 0 || state.status !== 'playing') return;
        if (state.shield > 0) {
          state.shield = 0;
          state.invuln = 0.8;
          boom(p.x, p.y, 0.8, [0x7df3ff]);
          updateHud(true);
          return;
        }
        state.lives--;
        state.invuln = 1.6;
        boom(p.x, p.y, 1.4);
        if (state.lives <= 0) gameOver(); else banner('기체 손상!', 'warn', 1.0);
        updateHud(true);
      }

      function gameOver() {
        state.status = 'over';
        var isNew = state.score > state.best;
        if (isNew) { state.best = state.score; storedBest = state.score; Arcade.storage.set(BEST_KEY, state.score); }
        ovTitle.textContent = 'GAME OVER';
        ovSub.textContent = '스테이지 ' + state.stage + '에서 격추되었습니다';
        ovScore.textContent = Arcade.fmtNumber(state.score) + '점';
        ovNewRec.hidden = !isNew;
        overlay.classList.add('show');
        updateHud(true);
      }

      function stageClear() {
        state.phase = 'clear';
        state.clearT = 0;
        state.queue.length = 0;
        var bonus = 500 * state.stage;
        state.score += bonus;
        banner('STAGE CLEAR!', 'clear', 2.8);
        for (var i = enemies.length - 1; i >= 0; i--) {
          var e = enemies[i];
          if (e.dead) continue;
          e.dead = true;
          boom(e.x, e.y, 0.9);
          scene.remove(e.mesh);
        }
        enemies.length = 0;
        updateHud(true);
      }

      function startStage(n) {
        state.stage = n;
        state.waveInStage = 0;
        state.phase = 'wave';
        state.clearT = 0;
        state.boss = null;
        bossBar.hidden = true;
        banner('STAGE ' + n, 'stage', 1.9);
        startWave(true);
        updateHud(true);
      }

      function startWave(first) {
        state.waveInStage++;
        state.wave = (state.stage - 1) * WAVES_PER_STAGE + state.waveInStage;
        state.queue = [];
        state.queueT = first ? -0.9 : -0.3;
        state.waveClearing = 0;
        var q = state.queue;
        var base = 0.3;
        var forms = state.wave >= 4 ? 3 : 2;
        for (var f = 0; f < forms; f++) {
          q.push({ t: base + f * 2.1, fn: spawnFormation });
        }
        var divers = 3 + Math.min(5, state.wave);
        for (var d = 0; d < divers; d++) {
          (function (k) { q.push({ t: 1.3 + k * 0.55, fn: function () { spawnDiver(k % 2 ? 1 : -1); } }); })(d);
        }
        var gunners = state.wave >= 5 ? 2 : 1;
        for (var g = 0; g < gunners; g++) {
          (function (k) { q.push({ t: 2.6 + k * 2.6, fn: function () { spawnGunner(k % 2 ? 1 : -1); } }); })(g);
        }
        if (!first) banner('WAVE ' + state.waveInStage + '/' + WAVES_PER_STAGE, 'wave', 1.3);
      }

      function beginBoss() {
        state.phase = 'boss';
        spawnBoss(state.stage);
      }

      function nextStage() {
        startStage(state.stage + 1);
      }

      /* ── 아이템 (무기 교체·강화 + 실드 + 폭탄) ─────── */
      function makePowerupMesh(kind) {
        var color = { twin: 0x18b7e8, spread: 0xffb020, missile: 0xff8a3c, laser: 0xff4fd8, S: 0x22c8ff, B: 0xffc83d }[kind] || 0x7df3ff;
        var tex = weaponIconTex(kind === 'S' ? 'shield' : kind === 'B' ? 'bomb' : kind);
        var faceM = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
        var sideM = K.mat(0x16203c, { rough: 0.5, metal: 0.3, emissive: color, emi: 0.25 });
        var g = new THREE.Group();
        var box = new THREE.Mesh(K.boxGeo(1.16, 1.16, 1.16), [sideM, sideM, sideM, sideM, faceM, faceM]);
        g.add(box);
        var ring = new THREE.Mesh(K.geo('shPkRing', function () { return new THREE.TorusGeometry(0.92, 0.07, 5, 24); }),
          K.mat(color, { basic: true, opacity: 0.85 }));
        ring.rotation.x = Math.PI / 2;
        g.add(ring);
        var glow = new THREE.Sprite(new THREE.SpriteMaterial({
          map: K.glowTexture('rgba(255,255,255,.95)'), color: color, transparent: true, opacity: 0.75,
          blending: THREE.AdditiveBlending, depthWrite: false
        }));
        glow.scale.set(3.0, 3.0, 1);
        g.add(glow);
        g.userData.ring = ring;
        return g;
      }
      function dropPowerup(x, y, kind) {
        var m = makePowerupMesh(kind);
        m.position.set(wx(x), 2.6, wz(y));
        scene.add(m);
        powerups.push({ mesh: m, x: x, y: y, vy: 66, kind: kind, t: rand(0, TAU) });
      }

      function dropRandom(x, y) {
        var r = Math.random();
        if (r < 0.16) { dropPowerup(x, y, 'S'); return; }
        if (r < 0.32) { dropPowerup(x, y, 'B'); return; }
        // 무기 아이템: 지금 무기와 다른 것을 조금 더 자주
        var pool = WEAPON_DROPS.filter(function (k) { return k !== state.weapon; });
        if (Math.random() < 0.3) pool = WEAPON_DROPS.slice();
        dropPowerup(x, y, pool[Math.floor(Math.random() * pool.length)]);
      }

      function applyPowerup(kind) {
        var p = state.player;
        var st = state;
        if (WEAPONS[kind]) {
          if (st.weapon === kind) {
            if (st.weaponLv < 3) {
              st.weaponLv++;
              banner(WEAPONS[kind].name + ' Lv ' + st.weaponLv + ' 강화!', 'weapon', 1.0);
            } else {
              st.score += 300;
              banner(WEAPONS[kind].name + ' MAX! +300', 'weapon', 0.9);
            }
          } else {
            st.weapon = kind;
            st.weaponLv = 1;
            banner('무기 교체! ' + WEAPONS[kind].name, 'weapon', 1.1);
          }
          st.score += 80;
        } else if (kind === 'S') {
          st.shield = 1;
          st.score += 50;
          banner('실드 장착!', 'weapon', 0.9);
        } else {
          st.bombs++;
          st.score += 50;
          banner('폭탄 +1', 'weapon', 0.9);
        }
        boom(p.x, p.y, 0.7, [0x7df3ff]);
        updateHud(true);
      }

      /* ── 필살기: 거대 폭탄 미사일 발사 → 적진에서 거대 폭발 ── */
      function useBomb() {
        var st = state;
        if (st.status !== 'playing' || st.bombs <= 0 || st.bombFlight) return;
        st.bombs--;
        st.invuln = Math.max(st.invuln, 2.2);
        var p = st.player;
        var mesh = makeBigMissile();
        mesh.position.set(wx(p.x), 3.2, wz(p.y - 26));
        mesh.scale.setScalar(0.9);
        scene.add(mesh);
        st.bombFlight = { mesh: mesh, x: p.x, y: p.y - 26, t: 0, trailT: 0 };
        st.shake = Math.max(st.shake, 0.6);
        banner('필살기!! 폭탄 미사일 발사!', 'bomb', 1.2);
        updateHud(true);
      }
      function triggerFlash() {
        flashEl.classList.remove('on');
        void flashEl.offsetWidth;
        flashEl.classList.add('on');
        window.setTimeout(function () { flashEl.classList.remove('on'); }, 620);
      }
      function detonateBomb(x, y) {
        var st = state;
        var wxp = wx(x), wzp = wz(y);
        // 화면 번쩍 + 카메라 흔들림
        triggerFlash();
        st.shake = 1.6;
        // 거대 폭발: 다중 폭발 + 충격파 고리
        for (var i = 0; i < 5; i++) {
          boom(x + rand(-70, 70), y + rand(-50, 50), 2.6 + Math.random() * 1.2, i % 2 ? [0xff8a3c] : [0xffe27a]);
        }
        for (var k = 0; k < 3; k++) {
          var ringM = new THREE.Mesh(K.geo('ring1', function () { return new THREE.RingGeometry(0.4, 0.9, 20); }),
            K.mat(k === 0 ? 0xffffff : 0x7df3ff, { basic: true, opacity: 0.9, side: THREE.DoubleSide }));
          ringM.rotation.x = -Math.PI / 2;
          ringM.position.set(wxp, 0.5, wzp);
          scene.add(ringM);
          rings.push({ mesh: ringM, t: -k * 0.07, big: 14 + k * 8 });
        }
        fx.burst(wxp, 2.4, wzp, 0xffc83d, 44, 16, { gravity: 2, spreadZ: 1, max: 0.7 });
        fx.burst(wxp, 2.4, wzp, 0xff5a2b, 36, 13, { gravity: 1, spreadZ: 1, max: 0.62 });
        fx.burst(wxp, 2.4, wzp, 0xffffff, 24, 11, { gravity: 0, spreadZ: 1, max: 0.45 });
        // 적 탄막 전부 소거 (+점수)
        for (var j = ebullets.length - 1; j >= 0; j--) {
          var eb = ebullets[j];
          if (Math.abs(eb.x - x) < 400 && Math.abs(eb.y - y) < 320) {
            fx.burst(wx(eb.x), 2.4, wz(eb.y), 0x7df3ff, 2, 3, { gravity: 0, max: 0.22 });
            scene.remove(eb.mesh); bulletPool.e.push(eb.mesh);
            ebullets.splice(j, 1);
            st.score += 15;
          }
        }
        // 적 전멸급 피해
        for (var e = enemies.length - 1; e >= 0; e--) {
          var en = enemies[e];
          if (!en.dead) damageEnemy(en, 14);
        }
        if (st.boss && !st.boss.dead) damageBoss(22);
      }
      function updateBombFlight(dt) {
        var st = state;
        var bf = st.bombFlight;
        if (!bf) return;
        bf.t += dt;
        bf.y -= 1100 * dt;
        bf.mesh.position.set(wx(bf.x), 3.2 + Math.sin(bf.t * 30) * 0.08, wz(bf.y));
        bf.mesh.userData.flame.scale.set(1, 1 + Math.random() * 0.5, 1);
        bf.mesh.userData.glow.scale.setScalar(6.5 + Math.random() * 2.2);
        // 비행 중 지나가는 적에게 피해
        for (var e = 0; e < enemies.length; e++) {
          var en = enemies[e];
          if (en.dead) continue;
          if (Math.abs(en.x - bf.x) < 42 && Math.abs(en.y - bf.y) < 46) damageEnemy(en, 5);
        }
        // 연기·불꽃 궤적
        bf.trailT -= dt;
        if (bf.trailT <= 0) {
          bf.trailT = 0.018;
          fx.burst(wx(bf.x), 2.6, wz(bf.y + 30), 0xffb04a, 2, 3.2, { gravity: 0, max: 0.34, life: 0.5 });
          fx.burst(wx(bf.x), 2.6, wz(bf.y + 34), 0xff5a2b, 2, 2.4, { gravity: 1, max: 0.3, life: 0.6 });
        }
        // 보스 직격 또는 화면 중앙/적진 근처 도달 시 거대 폭발
        var hitBoss = st.boss && !st.boss.dead && Math.abs(st.boss.x - bf.x) < 110 && Math.abs(st.boss.y + 20 - bf.y) < 70;
        if (bf.y <= 132 || hitBoss || bf.y < 40) {
          var ex = bf.x, ey = Math.max(60, Math.min(bf.y, 200));
          scene.remove(bf.mesh);
          st.bombFlight = null;
          detonateBomb(ex, ey);
        }
      }

      /* ── 입력 ─────────────────────────────────── */
      function onKeyDown(e) {
        var c = e.code;
        if (c === 'Space') { e.preventDefault(); useBomb(); return; }
        if (c === 'ArrowLeft' || c === 'KeyA') { keys.left = true; e.preventDefault(); }
        else if (c === 'ArrowRight' || c === 'KeyD') { keys.right = true; e.preventDefault(); }
        if (c === 'ArrowUp' || c === 'KeyW') { keys.up = true; e.preventDefault(); }
        if (c === 'ArrowDown' || c === 'KeyS') { keys.down = true; e.preventDefault(); }
        if (c === 'KeyZ' || c === 'KeyX') useBomb();
      }
      function onKeyUp(e) {
        var c = e.code;
        if (c === 'ArrowLeft' || c === 'KeyA') keys.left = false;
        else if (c === 'ArrowRight' || c === 'KeyD') keys.right = false;
        if (c === 'ArrowUp' || c === 'KeyW') keys.up = false;
        if (c === 'ArrowDown' || c === 'KeyS') keys.down = false;
      }
      window.addEventListener('keydown', onKeyDown, { signal: ac.signal });
      window.addEventListener('keyup', onKeyUp, { signal: ac.signal });
      window.addEventListener('blur', function () { keys.left = keys.right = keys.up = keys.down = false; dragging = false; }, { signal: ac.signal });

      canvas.addEventListener('pointerdown', function (e) {
        dragging = true;
        lastPtr.x = e.clientX; lastPtr.y = e.clientY;
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      }, { signal: ac.signal });
      canvas.addEventListener('pointermove', function (e) {
        if (!dragging || state.status !== 'playing') return;
        e.preventDefault();
        var rect = canvas.getBoundingClientRect();
        var sc = W / rect.width;
        var dx = (e.clientX - lastPtr.x) * sc;
        var dy = (e.clientY - lastPtr.y) * sc;
        lastPtr.x = e.clientX; lastPtr.y = e.clientY;
        var p = state.player;
        p.x = clamp(p.x + dx * 1.2, 20, W - 20);
        p.y = clamp(p.y + dy * 1.2, 70, H - 26);
        p.vx = dx * 12; p.vy = dy * 12;
      }, { signal: ac.signal });
      var endDrag = function () { dragging = false; };
      canvas.addEventListener('pointerup', endDrag, { signal: ac.signal });
      canvas.addEventListener('pointercancel', endDrag, { signal: ac.signal });

      bombBtn.addEventListener('click', function () { useBomb(); bombBtn.blur(); }, { signal: ac.signal });
      retryBtn.addEventListener('click', function () { restart(); retryBtn.blur(); }, { signal: ac.signal });

      /* ── 업데이트 ─────────────────────────────── */
      function update(dt) {
        var st = state;
        var p = st.player;
        var spd = 330;
        var mx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        var my = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
        p.vx = K.lerp(p.vx, mx * spd, 1 - Math.pow(0.001, dt));
        p.vy = K.lerp(p.vy, my * spd, 1 - Math.pow(0.001, dt));
        p.x = clamp(p.x + p.vx * dt, 20, W - 20);
        p.y = clamp(p.y + p.vy * dt, 70, H - 26);

        if (st.invuln > 0) st.invuln -= dt;
        if (st.shake > 0) st.shake = Math.max(0, st.shake - dt * 2.4);

        // 자동 연사
        st.fireT -= dt;
        if (st.fireT <= 0) {
          st.fireT = weaponFireDelay();
          firePlayer();
        }

        // 웨이브 큐
        if (st.phase === 'wave') {
          st.queueT += dt;
          while (st.queue.length && st.queue[0].t <= st.queueT) {
            var item = st.queue.shift();
            item.fn();
          }
          var alive = 0;
          for (var i = 0; i < enemies.length; i++) if (!enemies[i].dead) alive++;
          if (st.queue.length === 0 && alive === 0 && st.queueT > 2.0) {
            st.waveClearing += dt;
            if (st.waveClearing > 0.6) {
              if (st.waveInStage >= WAVES_PER_STAGE) beginBoss();
              else startWave(false);
            }
          }
        } else if (st.phase === 'clear') {
          st.clearT += dt;
          if (st.clearT > 2.9) nextStage();
        }

        updateBombFlight(dt);
        updatePlayerBullets(dt);
        updateEnemies(dt);
        updateEnemyBullets(dt);
        updateBoss(dt);
        updatePowerups(dt);
        updateScroll(dt);
        fx.update(dt);
        updateRings(dt);
        updateMuzzles(dt);
      }

      function updateScroll(dt) {
        var speed = 5.5 + state.stage * 0.5;
        for (var i = 0; i < islands.length; i++) {
          var o = islands[i];
          o.position.z += speed * o.userData.spd * dt;
          if (o.position.z > 19) placeIsland(o, -46);
        }
        for (var c = 0; c < clouds.length; c++) {
          var cl = clouds[c];
          cl.position.z += speed * cl.userData.spd * dt;
          if (cl.position.z > 24) {
            cl.position.set(rand(-18, 18), 10 + rand() * 8, -40);
            cl.scale.set(rand(5, 11), rand(2.5, 5.5), 1);
          }
        }
        for (var dd = 0; dd < decos.length; dd++) {
          var dc = decos[dd];
          dc.position.z += speed * dc.userData.spd * dt;
          dc.position.y = Math.sin(state.time * 1.6 + dc.userData.bob) * 0.15;
          if (dc.position.z > 22) {
            dc.position.set((dd % 2 ? 1 : -1) * rand(3, 16), 0, -34 - rand(0, 6));
          }
        }
        seaTex.offset.y -= dt * 0.09;
        seaTex.offset.x += dt * 0.012;
      }

      function updatePlayerBullets(dt) {
        for (var i = bullets.length - 1; i >= 0; i--) {
          var b = bullets[i];
          b.t += dt;
          b.life -= dt;
          // 유도 미사일: 가장 가까운 목표를 향해 부드럽게 회전
          if (b.homing) {
            var tg = nearestTarget();
            if (tg) {
              var dx = tg.x - b.x, dy = tg.y - b.y;
              var dl = Math.sqrt(dx * dx + dy * dy) || 1;
              var sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
              var curA = Math.atan2(b.vx, -b.vy);
              var wantA = Math.atan2(dx, -dy);
              var diff = ((wantA - curA + Math.PI) % TAU + TAU) % TAU - Math.PI;
              var turn = clamp(diff, -5.5 * dt, 5.5 * dt);
              var na = curA + turn;
              b.vx = Math.sin(na) * sp;
              b.vy = -Math.cos(na) * sp;
            }
            if (b.mesh.userData && b.mesh.userData.flame) {
              b.mesh.userData.flame.scale.set(1, 0.8 + Math.random() * 0.5, 1);
            }
          }
          b.y += b.vy * dt;
          b.x += (b.vx || 0) * dt;
          b.mesh.position.set(wx(b.x), 2.6, wz(b.y));
          if (b.kind === 'missile') b.mesh.rotation.y = -Math.atan2(b.vx, -b.vy);
          if (b.kind === 'plasma' && Math.random() < 0.5) {
            fx.burst(wx(b.x), 2.6, wz(b.y), 0xff8ae8, 1, 1.4, { gravity: 0, max: 0.2, life: 0.3 });
          }
          if (b.y < -40 || b.x < -60 || b.x > W + 60 || b.life <= 0) { releaseBulletMesh(b); bullets.splice(i, 1); continue; }
          var hit = false;
          for (var j = 0; j < enemies.length; j++) {
            var e = enemies[j];
            if (e.dead) continue;
            if (b.hitIds['u' + e.uid]) continue;
            if (Math.abs(e.x - b.x) < e.r + (b.kind === 'plasma' ? 8 : 0) && Math.abs(e.y - b.y) < e.r + 8 + (b.kind === 'plasma' ? 12 : 0)) {
              if (b.splash) {
                for (var s2 = 0; s2 < enemies.length; s2++) {
                  var se = enemies[s2];
                  if (!se.dead && Math.hypot(se.x - b.x, se.y - b.y) < b.splash) damageEnemy(se, b.dmg);
                }
                boom(b.x, b.y, 0.7, [0xffb04a]);
              } else {
                damageEnemy(e, b.dmg);
              }
              b.hitIds['u' + e.uid] = 1;
              if (b.pierce) continue;
              hit = true;
              break;
            }
          }
          if (!hit && !b.hitIds.boss && state.boss && !state.boss.dead) {
            var bo = state.boss;
            if (Math.abs(bo.x - b.x) < 80 + (b.kind === 'plasma' ? 12 : 0) && Math.abs(bo.y + 16 - b.y) < 58) {
              if (b.splash) damageBoss(b.dmg * 1.6); else damageBoss(b.dmg);
              boom(b.x, b.y, 0.6, [0xffb04a]);
              b.hitIds.boss = 1;
              if (!b.pierce) hit = true;
            }
          }
          if (hit) { releaseBulletMesh(b); bullets.splice(i, 1); }
        }
      }

      function updateEnemies(dt) {
        var p = state.player;
        for (var i = enemies.length - 1; i >= 0; i--) {
          var e = enemies[i];
          if (e.dead) { enemies.splice(i, 1); continue; }
          e.t += dt;
          if (e.form) {
            // V자 대형: 목표 고도까지 내려온 뒤 좌우로 흔들리며 전진
            e.y += 90 * dt;
            e.x = e.baseX + Math.sin(e.t * 1.6) * 40;
          } else if (e.stay) {
            e.y = Math.min(e.homeY, e.y + 90 * dt);
            e.x += Math.sin(e.t * 0.9) * 34 * dt;
          } else if (e.dive) {
            e.x += e.vx * dt;
            e.y += e.vy * dt;
          } else {
            e.y += e.vy * dt;
            e.x += Math.sin(e.t * 2) * 26 * dt;
          }
          e.mesh.position.set(wx(e.x), 2.2 + Math.sin(e.t * 2.4) * 0.12, wz(e.y));
          e.mesh.rotation.z = Math.sin(e.t * 1.8) * 0.18;
          e.mesh.rotation.y = e.dive ? (e.vx > 0 ? -0.5 : 0.5) : 0;

          // 발사
          if (e.kind === 'gunner' || e.kind === 'scout') {
            e.fireT -= dt;
            if (e.fireT <= 0 && e.y > 30 && e.y < H - 120) {
              e.fireT = e.kind === 'gunner' ? Math.max(1.0, 2.2 - state.stage * 0.1) : rand(2.2, 3.4);
              var ang = Math.atan2(p.y - e.y, p.x - e.x);
              if (e.kind === 'gunner') {
                eBullet(e.x, e.y + 16, ang, 210 + state.stage * 12);
                var a2 = ang + 0.22, a3 = ang - 0.22;
                eBullet(e.x, e.y + 16, a2, 190 + state.stage * 12);
                eBullet(e.x, e.y + 16, a3, 190 + state.stage * 12);
              } else {
                eBullet(e.x, e.y + 14, ang, 200 + state.stage * 10, 'laser');
              }
            }
          }

          // 충돌
          if (Math.abs(e.x - p.x) < 15 && Math.abs(e.y - p.y) < 15) {
            damageEnemy(e, 3);
            hitPlayer();
          }

          if (e.y > H + 60 || e.x < -80 || e.x > W + 80) {
            scene.remove(e.mesh);
            enemies.splice(i, 1);
            continue;
          }
        }
      }

      function updateEnemyBullets(dt) {
        var p = state.player;
        for (var i = ebullets.length - 1; i >= 0; i--) {
          var b = ebullets[i];
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.mesh.position.set(wx(b.x), 2.4, wz(b.y));
          if (Math.abs(b.x - p.x) < b.r + 7 && Math.abs(b.y - p.y) < b.r + 8) {
            scene.remove(b.mesh); bulletPool.e.push(b.mesh);
            ebullets.splice(i, 1);
            hitPlayer();
            continue;
          }
          if (b.y > H + 40 || b.y < -60 || b.x < -60 || b.x > W + 60) {
            scene.remove(b.mesh); bulletPool.e.push(b.mesh);
            ebullets.splice(i, 1);
          }
        }
      }

      function updateBoss(dt) {
        var b = state.boss;
        if (!b || b.dead) return;
        var p = state.player;
        b.t += dt;
        if (!b.entered) {
          b.y += 70 * dt;
          b.x = W / 2 + Math.sin(b.t * 1.4) * 90;
          if (b.y >= 110) { b.y = 110; b.entered = true; }
        } else {
          b.x += b.dir * (60 + state.stage * 6) * dt;
          if (b.x < 130) { b.x = 130; b.dir = 1; }
          if (b.x > W - 130) { b.x = W - 130; b.dir = -1; }
          b.y = 110 + Math.sin(b.t * 1.1) * 18;
          b.fireT -= dt;
          if (b.fireT <= 0) {
            b.fireT = Math.max(1.1, 2.1 - state.stage * 0.12);
            b.volley = (b.volley + 1) % 3;
            if (b.volley === 0) {
              // 부채꼴
              for (var i = -3; i <= 3; i++) {
                var ang = Math.PI / 2 + i * 0.19;
                eBullet(b.x, b.y + 40, ang, 210 + state.stage * 10, 'laser');
              }
            } else if (b.volley === 1) {
              // 조준 연사
              var base = Math.atan2(p.y - b.y, p.x - b.x);
              for (var k = 0; k < 3; k++) {
                (function (kk) {
                  setTimeout(function () {
                    if (state.status === 'playing' && state.boss && !state.boss.dead) {
                      eBullet(state.boss.x, state.boss.y + 40, base + (Math.random() - 0.5) * 0.12, 250 + state.stage * 12);
                    }
                  }, kk * 130);
                })(k);
              }
            } else {
              // 원형 탄막
              var n = 10 + state.stage;
              for (var a = 0; a < n; a++) {
                eBullet(b.x, b.y + 20, (a / n) * TAU, 150 + state.stage * 8);
              }
            }
          }
          // 격노 시 미니언 소환
          if (b.hp / b.maxHp < 0.5) {
            b.minionT -= dt;
            if (b.minionT <= 0) {
              b.minionT = 5.5;
              addEnemy('minion', b.x - 60, b.y + 20, { vy: 150 });
              addEnemy('minion', b.x + 60, b.y + 20, { vy: 150 });
            }
          }
        }
        b.mesh.position.set(wx(b.x), 3.0 + Math.sin(b.t * 1.6) * 0.18, wz(b.y));
        b.mesh.rotation.z = Math.sin(b.t * 0.9) * 0.05;
        if (b.hit > 0) {
          b.hit -= dt;
          b.mesh.userData.eye.material = K.mat(0xffffff, { basic: true });
        } else {
          b.mesh.userData.eye.material = K.mat(0xff5a2b, { basic: true });
        }
        // 충돌
        if (Math.abs(b.x - p.x) < 70 && Math.abs(b.y + 20 - p.y) < 46) hitPlayer();
      }

      function updatePowerups(dt) {
        var p = state.player;
        for (var i = powerups.length - 1; i >= 0; i--) {
          var u = powerups[i];
          u.t += dt;
          u.y += u.vy * dt;
          u.mesh.position.set(wx(u.x), 2.6 + Math.sin(u.t * 3) * 0.2, wz(u.y));
          u.mesh.rotation.y += dt * 2.6;
          u.mesh.rotation.x += dt * 0.9;
          if (Math.abs(u.x - p.x) < 26 && Math.abs(u.y - p.y) < 26) {
            applyPowerup(u.kind);
            scene.remove(u.mesh);
            powerups.splice(i, 1);
            continue;
          }
          if (u.y > H + 30) { scene.remove(u.mesh); powerups.splice(i, 1); }
        }
      }

      function updateRings(dt) {
        for (var i = rings.length - 1; i >= 0; i--) {
          var r = rings[i];
          r.t += dt;
          if (r.t < 0) continue;
          var dur = r.big ? 0.9 : 0.5;
          var k = r.t / dur;
          if (k >= 1) { scene.remove(r.mesh); rings.splice(i, 1); continue; }
          r.mesh.scale.setScalar(1 + k * (r.big || 5));
          r.mesh.material.opacity = 0.85 * (1 - k);
        }
      }

      /* ── 그리기 ───────────────────────────────── */
      function posePlayerView() {
        var p = state.player;
        player.position.set(wx(p.x), 2.6, wz(p.y));
        var tilt = clamp(p.vx / 260, -1, 1);
        player.rotation.z = -tilt * 0.55;
        player.rotation.x = clamp(-p.vy / 700, -0.25, 0.25);
        player.visible = !(state.invuln > 0 && Math.floor(state.time * 16) % 2 === 0);
        player.userData.prop.rotation.z += 0.9;
        player.userData.flame.scale.set(1, 1 + Math.random() * 0.35, 1);
        // 카메라 살짝 따라가기 (+ 필살기 화면 흔들림)
        var shk = state.shake || 0;
        var camX = wx(p.x) * 0.22 + (Math.random() - 0.5) * shk * 1.4;
        camera.position.x = K.lerp(camera.position.x, camX, 0.12);
        camera.position.y = 30 + (Math.random() - 0.5) * shk * 1.2;
        camera.lookAt(camX * 0.7 + (Math.random() - 0.5) * shk * 0.8, 0.6, -2);
      }

      function updateHud() {
        scoreEl.textContent = Arcade.fmtNumber(state.score);
        bestEl.textContent = Arcade.fmtNumber(Math.max(storedBest, state.score));
        var wl = state.phase === 'boss' ? 'BOSS' : state.phase === 'clear' ? 'CLEAR' : state.waveInStage + '/' + WAVES_PER_STAGE;
        stageEl.textContent = state.stage + '-' + wl;
        livesEl.textContent = String(Math.max(0, state.lives));
        var wp = WEAPONS[state.weapon] || WEAPONS.basic;
        weaponEl.textContent = wp.name;
        wiconEl.textContent = wp.icon;
        powerEl.textContent = 'Lv ' + state.weaponLv + ' ' + '★'.repeat(state.weaponLv) + '☆'.repeat(3 - state.weaponLv);
        shieldEl.textContent = state.shield > 0 ? 'ON' : 'OFF';
        bombNEl.textContent = String(state.bombs);
      }

      function frame(ts) {
        if (destroyed) return;
        var dt = Math.min(0.05, (ts - lastTs) / 1000 || 0);
        lastTs = ts;
        state.time += dt;

        if (state.status === 'playing') update(dt);
        else {
          fx.update(dt);
          updateRings(dt);
          updateScroll(dt);
        }

        if (state.banner) {
          state.bannerT += dt;
          if (state.bannerT > state.banner.dur) { state.banner = null; hideBanner(); }
        }

        posePlayerView();
        renderer.render(scene, camera);
        updateHud();
        rafId = window.requestAnimationFrame(frame);
      }

      function restart() {
        // 정리
        for (var i = 0; i < bullets.length; i++) releaseBulletMesh(bullets[i]);
        bullets.length = 0;
        if (state && state.bombFlight) { scene.remove(state.bombFlight.mesh); }
        flashEl.classList.remove('on');
        for (var mi = 0; mi < muzzles.length; mi++) { muzzles[mi].visible = false; muzzlePool.push(muzzles[mi]); }
        muzzles.length = 0;
        for (var j = 0; j < ebullets.length; j++) { scene.remove(ebullets[j].mesh); bulletPool.e.push(ebullets[j].mesh); }
        ebullets.length = 0;
        for (var k = 0; k < enemies.length; k++) scene.remove(enemies[k].mesh);
        enemies.length = 0;
        for (var u = 0; u < powerups.length; u++) scene.remove(powerups[u].mesh);
        powerups.length = 0;
        if (state && state.boss && state.boss.mesh) scene.remove(state.boss.mesh);
        fx.clear();
        overlay.classList.remove('show');
        hideBanner();
        state = newState();
        state.player.x = W / 2; state.player.y = H - 96;
        startStage(1);
      }

      /* ── 리사이즈 ─────────────────────────────── */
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

      // 시작
      state = newState();
      startStage(1);
      // __SH_HOOK_ANCHOR__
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
