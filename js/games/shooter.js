/* 동구 아케이드 — 게임 2: 동구 스카이 윙 (Three.js 입체 세로 스크롤 슈팅) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };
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
    desc: '1945풍 전투기로 바다와 섬 위를 누비는 슈팅! 트윈·스프레드·유도 미사일·관통 플라즈마로 무기가 바뀌고, 아이템을 먹을 때마다 기체가 5단계로 진화합니다. 거대 폭탄 미사일 필살기로 적진을 쓸어버리세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    controls: '←↑↓→/WASD 이동 · Space 필살기 (모바일: 화면 드래그 + 버튼)',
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
            '<p class="sh-hint">PC: <span class="kbd">←↑↓→</span>/<span class="kbd">WASD</span> 이동 · <span class="kbd">Space</span> 필살기 · 모바일: 게임 화면을 드래그해 이동 · 무기 아이템을 먹어 무기 교체 + 기체 진화!</p>' +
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
      scene.background = new THREE.Color(0x102535);
      scene.fog = new THREE.Fog(0x173649, 40, 120);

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

      /* 바다 — 플레이어·적기·탄·아이템이 도드라지도록 한 톤 차분하게 낮춘 톤 */
      var seaTex = K.canvasTex(256, 256, function (g) {
        g.fillStyle = '#17394f'; g.fillRect(0, 0, 256, 256);
        for (var i = 0; i < 58; i++) {
          var y = Math.random() * 256, w = 20 + Math.random() * 80;
          g.strokeStyle = 'rgba(188,214,228,' + (0.028 + Math.random() * 0.058) + ')';
          g.lineWidth = 1 + Math.random() * 1.2;
          g.beginPath();
          g.moveTo(Math.random() * 256, y);
          g.quadraticCurveTo(Math.random() * 256, y + 6, Math.random() * 256 + w, y);
          g.stroke();
        }
      });
      seaTex.wrapS = seaTex.wrapT = THREE.RepeatWrapping;
      seaTex.repeat.set(6, 8);
      var sea = new THREE.Mesh(new THREE.PlaneGeometry(240, 320),
        new THREE.MeshStandardMaterial({ map: seaTex, color: 0x8199aa, roughness: 0.72, metalness: 0.06 }));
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
        var base = new THREE.Mesh(K.cylGeo(r, r * 1.3, 1.8, 9), K.mat(0x887e6e, { flat: true, rough: 1 }));
        base.position.y = -0.7; g.add(base);
        var top = new THREE.Mesh(K.cylGeo(r * 0.92, r * 0.95, 0.35, 9), K.mat(0x507a62, { flat: true, rough: 0.95 }));
        top.position.y = 0.18; g.add(top);
        var trees = 2 + Math.floor(rnd() * 3);
        for (var i = 0; i < trees; i++) {
          var th = 0.8 + rnd() * 1.1;
          var trunk = new THREE.Mesh(K.cylGeo(0.09, 0.12, th, 5), K.mat(0x6a5b4c));
          var a = rnd() * TAU, rr = rnd() * r * 0.6;
          trunk.position.set(Math.cos(a) * rr, 0.2 + th / 2, Math.sin(a) * rr);
          g.add(trunk);
          var crown = new THREE.Mesh(K.coneGeo(0.5 + rnd() * 0.3, th, 6), K.mat(0x42705c, { flat: true }));
          crown.position.set(trunk.position.x, 0.2 + th + th * 0.4, trunk.position.z);
          g.add(crown);
        }
        // 산
        if (rnd() > 0.55) {
          var mt = new THREE.Mesh(K.coneGeo(r * 0.7, r * 1.4, 5), K.mat(0x5c6864, { flat: true, rough: 1 }));
          mt.position.y = r * 0.6; g.add(mt);
        }
        return g;
      }

      function makeCloud() {
        var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, color: 0xdde7ee, transparent: true, opacity: 0.38, depthWrite: false }));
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
        var hull = new THREE.Mesh(K.boxGeo(1.5, 0.45, 0.7), K.mat(0x7c5f4a, { rough: 0.8 }));
        g.add(hull);
        var deck = new THREE.Mesh(K.boxGeo(1.1, 0.12, 0.55), K.mat(0xc2b6a2, { rough: 0.8 }));
        deck.position.y = 0.26; g.add(deck);
        var mast = new THREE.Mesh(K.cylGeo(0.05, 0.06, 1.5, 5), K.mat(0x58493c));
        mast.position.y = 1.0; g.add(mast);
        var sail = new THREE.Mesh(K.boxGeo(0.06, 0.95, 0.62), K.mat(0xd9d4c8, { rough: 0.8 }));
        sail.position.set(0.04, 1.0, 0); g.add(sail);
        return g;
      }
      function makeBuoy() {
        var g = new THREE.Group();
        var b1 = new THREE.Mesh(K.cylGeo(0.22, 0.32, 0.5, 8), K.mat(0xb0646c, { rough: 0.5, emissive: 0x3a1218, emi: 0.2 }));
        g.add(b1);
        var b2 = new THREE.Mesh(K.coneGeo(0.2, 0.55, 8), K.mat(0xc9bd90, { basic: true }));
        b2.position.y = 0.5; g.add(b2);
        return g;
      }
      function makeSpire() {
        var g = new THREE.Group();
        var r = 1.0 + rnd() * 0.8;
        var rock = new THREE.Mesh(K.coneGeo(r, 3 + rnd() * 3.5, 5), K.mat(0x6e7887, { flat: true, rough: 1 }));
        rock.position.y = 1.2; g.add(rock);
        var top = new THREE.Mesh(K.coneGeo(r * 0.5, 1.4, 5), K.mat(0x8791a0, { flat: true, rough: 0.95 }));
        top.position.y = 3.4; g.add(top);
        return g;
      }
      function makeLighthouse() {
        var g = new THREE.Group();
        var isl = new THREE.Mesh(K.cylGeo(2.2, 2.6, 0.9, 9), K.mat(0x527862, { flat: true, rough: 0.95 }));
        isl.position.y = -0.2; g.add(isl);
        var tower = new THREE.Mesh(K.cylGeo(0.42, 0.62, 2.8, 10), K.mat(0xd5d8d6, { rough: 0.7 }));
        tower.position.y = 1.6; g.add(tower);
        var stripe = new THREE.Mesh(K.cylGeo(0.52, 0.58, 0.6, 10), K.mat(0xb0646c, { rough: 0.6 }));
        stripe.position.y = 1.8; g.add(stripe);
        var lamp = new THREE.Mesh(K.sphereGeo(0.34, 10), K.mat(0xd9cf9e, { basic: true }));
        lamp.position.y = 3.2; g.add(lamp);
        var roof = new THREE.Mesh(K.coneGeo(0.44, 0.5, 8), K.mat(0x46505f, { rough: 0.7 }));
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
        map: K.glowTexture('rgba(255,230,170,.9)'), color: 0xffe9b0, transparent: true, opacity: 0.32,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
      }));
      sunSprite.scale.set(26, 18, 1);
      sunSprite.position.set(-8, 8, -58);
      scene.add(sunSprite);

      /* ── 1945풍 기체 조형 헬퍼 ─────────────────── */
      function latheGeo(key, pts, seg) {
        return K.geo(key, function () {
          var v = [];
          for (var i = 0; i < pts.length; i++) v.push(new THREE.Vector2(pts[i][0], pts[i][1]));
          return new THREE.LatheGeometry(v, seg || 14);
        });
      }
      function extrudeGeo(key, draw, depth, bevel) {
        return K.geo(key, function () {
          var sh = new THREE.Shape();
          draw(sh);
          var bv = bevel || 0;
          var gg = new THREE.ExtrudeGeometry(sh, {
            depth: depth, steps: 1, curveSegments: 6,
            bevelEnabled: bv > 0, bevelSize: bv, bevelThickness: bv, bevelSegments: 2
          });
          gg.translate(0, 0, -depth / 2);
          return gg;
        });
      }
      function polyGeo(key, dir, pts, depth, bevel) {
        return extrudeGeo(key, function (s) {
          s.moveTo(pts[0][0] * dir, pts[0][1]);
          for (var i = 1; i < pts.length; i++) s.lineTo(pts[i][0] * dir, pts[i][1]);
          s.closePath();
        }, depth, bevel);
      }
      function roundRectGeo(key, w, d, depth, bevel, r) {
        var hw = w / 2, hd = d / 2;
        return extrudeGeo(key, function (s) {
          s.moveTo(-hw + r, hd); s.lineTo(hw - r, hd);
          s.quadraticCurveTo(hw, hd, hw, hd - r);
          s.lineTo(hw, -hd + r); s.quadraticCurveTo(hw, -hd, hw - r, -hd);
          s.lineTo(-hw + r, -hd); s.quadraticCurveTo(-hw, -hd, -hw, -hd + r);
          s.lineTo(-hw, hd - r); s.quadraticCurveTo(-hw, hd, -hw + r, hd);
          s.closePath();
        }, depth, bevel);
      }

      /* 프로펠러 회전 디스크 · 라운델 데칼 */
      var propDiscTex = K.canvasTex(64, 64, function (g) {
        var gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
        gr.addColorStop(0, 'rgba(255,255,255,0)');
        gr.addColorStop(0.25, 'rgba(210,238,255,0.07)');
        gr.addColorStop(0.62, 'rgba(210,238,255,0.2)');
        gr.addColorStop(0.94, 'rgba(255,255,255,0.36)');
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(32, 32, 32, 0, Math.PI * 2); g.fill();
      });
      var propDiscGeo = K.geo('shPropDisc', function () { return new THREE.CircleGeometry(1, 22); });
      var propDiscMatBlue = new THREE.MeshBasicMaterial({ map: propDiscTex, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, color: 0xbfe9ff });
      var propDiscMatWarm = new THREE.MeshBasicMaterial({ map: propDiscTex, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, color: 0xffcf9a });
      function propDisc(mat) {
        var m = new THREE.Mesh(propDiscGeo, mat);
        return m;
      }
      function makeDecalTex(draw) {
        var cv = document.createElement('canvas'); cv.width = cv.height = 64;
        draw(cv.getContext('2d'));
        var t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; return t;
      }
      var decalStarTex = makeDecalTex(function (g) {
        g.fillStyle = '#ffffff'; g.beginPath(); g.arc(32, 32, 30, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#2f7fe0'; g.beginPath(); g.arc(32, 32, 25, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ffffff'; g.beginPath();
        for (var i = 0; i < 10; i++) {
          var a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 8 : 18;
          g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r);
        }
        g.closePath(); g.fill();
      });
      var decalSunTex = makeDecalTex(function (g) {
        g.fillStyle = '#ffe27a'; g.beginPath(); g.arc(32, 32, 30, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#d92b3a'; g.beginPath(); g.arc(32, 32, 23, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ffe27a'; g.beginPath(); g.arc(32, 32, 11, 0, Math.PI * 2); g.fill();
      });
      var decalStarMat = new THREE.MeshBasicMaterial({ map: decalStarTex, transparent: true, depthWrite: false });
      var decalSunMat = new THREE.MeshBasicMaterial({ map: decalSunTex, transparent: true, depthWrite: false });
      var decalPlaneGeo = K.geo('shDecalPlane', function () { return new THREE.PlaneGeometry(1, 1); });

      /* ── 기체 모델 (스트라이커즈 1945풍) ─────────── */
      var PL_WING_PTS = [
        [0, 0.5], [0.5, 0.37], [1.05, 0.27], [1.5, 0.19], [1.82, 0.1],
        [2.02, 0.0], [2.02, -0.1], [1.82, -0.19], [1.5, -0.27],
        [1.05, -0.37], [0.5, -0.47], [0, -0.56]
      ];
      var PL_TAIL_PTS = [
        [0, 0.26], [0.36, 0.2], [0.66, 0.12], [0.78, 0.02],
        [0.78, -0.08], [0.66, -0.16], [0.36, -0.22], [0, -0.28]
      ];

      function makePlayerPlane() {
        var g = new THREE.Group();
        var silver = K.mat(0xe6f0fc, { metal: 0.72, rough: 0.24 });
        var silverD = K.mat(0xa9bcd6, { metal: 0.65, rough: 0.32 });
        var blue = K.mat(0x2f7fe0, { metal: 0.45, rough: 0.3 });
        var navy = K.mat(0x173063, { metal: 0.55, rough: 0.36 });
        var red = K.mat(0xff4d5d, { metal: 0.4, rough: 0.3, emissive: 0x5a0c12, emi: 0.55 });
        var steel = K.mat(0x27324d, { metal: 0.68, rough: 0.36 });
        var glass = K.mat(0x9fe8ff, { metal: 0.4, rough: 0.06, emissive: 0x1a4a66, emi: 0.6 });

        /* 동체 — 매끈한 유선형 Lathe (꼬리 z=+1.5 → 기수 z=-1.96) */
        var body = new THREE.Mesh(latheGeo('plFuse', [
          [0.03, 0], [0.13, 0.22], [0.2, 0.75], [0.26, 1.5], [0.3, 2.35],
          [0.315, 2.9], [0.28, 3.22], [0.17, 3.4], [0.0, 3.46]
        ], 18), silver);
        body.rotation.x = -Math.PI / 2;
        body.position.z = 1.5;
        g.add(body);

        /* 엔진 카울링 링 + 배기 스택 */
        var cowl = new THREE.Mesh(K.geo('plCowl', function () { return new THREE.TorusGeometry(0.3, 0.055, 7, 20); }), blue);
        cowl.position.set(0, 0, -1.5);
        g.add(cowl);
        for (var e = 0; e < 3; e++) {
          for (var sd = -1; sd <= 1; sd += 2) {
            var ex = new THREE.Mesh(K.boxGeo(0.07, 0.08, 0.22), steel);
            ex.position.set(sd * 0.3, 0.03, -1.15 + e * 0.3);
            g.add(ex);
          }
        }

        /* 콕핏 캐노피 + 프레임 + 조종사 */
        var canopy = new THREE.Mesh(K.sphereGeo(0.27, 14), glass);
        canopy.scale.set(0.82, 0.85, 1.85);
        canopy.position.set(0, 0.19, -0.28);
        g.add(canopy);
        var frame = new THREE.Mesh(K.boxGeo(0.44, 0.05, 0.09), steel);
        frame.position.set(0, 0.33, -0.34); g.add(frame);
        var frame2 = frame.clone(); frame2.position.z = -0.04; g.add(frame2);
        var rest = new THREE.Mesh(K.boxGeo(0.2, 0.16, 0.34), navy);
        rest.position.set(0, 0.28, 0.26); g.add(rest);
        var pilot = new THREE.Mesh(K.sphereGeo(0.1, 8), K.mat(0x6b3b1e, { rough: 0.7 }));
        pilot.position.set(0, 0.3, -0.2); g.add(pilot);

        /* 스피너 + 3엽 프로펠러 + 회전 디스크 */
        var spinner = new THREE.Mesh(K.coneGeo(0.2, 0.56, 12), red);
        spinner.rotation.x = -Math.PI / 2; spinner.position.z = -2.18; g.add(spinner);
        var prop = new THREE.Group();
        var bladeGeo = K.boxGeo(0.11, 1.72, 0.05);
        var bladeM = K.mat(0x93a9c4, { metal: 0.55, rough: 0.35 });
        for (var b = 0; b < 3; b++) {
          var bl = new THREE.Mesh(bladeGeo, bladeM);
          bl.rotation.z = b * Math.PI / 3;
          prop.add(bl);
        }
        prop.position.z = -2.02; g.add(prop);
        var disc = propDisc(propDiscMatBlue);
        disc.scale.setScalar(0.94); disc.position.z = -2.0; g.add(disc);

        /* 주익 — 둥근 끝단 · 후퇴각 · 약한 상반각 */
        var wingR = new THREE.Group(), wingL = new THREE.Group();
        var wR = new THREE.Mesh(polyGeo('plWingR', 1, PL_WING_PTS, 0.1, 0.035), silver);
        wR.rotation.x = -Math.PI / 2; wingR.add(wR);
        var wL = new THREE.Mesh(polyGeo('plWingL', -1, PL_WING_PTS, 0.1, 0.035), silver);
        wL.rotation.x = -Math.PI / 2; wingL.add(wL);
        wingR.position.set(0, 0.02, 0.06); wingL.position.set(0, 0.02, 0.06);
        wingR.rotation.z = 0.07; wingL.rotation.z = -0.07;
        g.add(wingR); g.add(wingL);

        var trim = [cowl];
        function wingBits(wg, dir) {
          var st1 = new THREE.Mesh(K.boxGeo(0.16, 0.035, 0.58), blue);
          st1.position.set(dir * 1.18, 0.075, 0.09); wg.add(st1); trim.push(st1);
          var st2 = new THREE.Mesh(K.boxGeo(0.07, 0.035, 0.44), red);
          st2.position.set(dir * 1.52, 0.072, 0.05); wg.add(st2);
          var dec = new THREE.Mesh(decalPlaneGeo, decalStarMat);
          dec.rotation.x = -Math.PI / 2;
          dec.scale.set(0.38, 0.38, 1);
          dec.position.set(dir * 0.82, 0.118, 0.07);
          wg.add(dec);
          var nav = new THREE.Mesh(K.sphereGeo(0.06, 8), K.mat(dir > 0 ? 0xff4d5d : 0x4dffa0, { basic: true }));
          nav.position.set(dir * 1.97, 0.05, 0.0);
          wg.add(nav);
        }
        wingBits(wingR, 1); wingBits(wingL, -1);

        /* 수평 꼬리날개 · 수직 꼬리날개 */
        var tailR = new THREE.Mesh(polyGeo('plTailR', 1, PL_TAIL_PTS, 0.08, 0.025), silver);
        tailR.rotation.x = -Math.PI / 2; tailR.position.set(0, 0.06, 1.28); g.add(tailR);
        var tailL = new THREE.Mesh(polyGeo('plTailL', -1, PL_TAIL_PTS, 0.08, 0.025), silver);
        tailL.rotation.x = -Math.PI / 2; tailL.position.set(0, 0.06, 1.28); g.add(tailL);
        var fin = new THREE.Mesh(extrudeGeo('plFin', function (s) {
          s.moveTo(-0.05, 0); s.lineTo(0.02, 0.52); s.lineTo(0.2, 0.78);
          s.lineTo(0.42, 0.76); s.lineTo(0.62, 0.0); s.closePath();
        }, 0.07, 0.025), blue);
        fin.rotation.y = -Math.PI / 2; fin.position.set(0, 0.14, 1.02); g.add(fin);
        trim.push(fin);

        /* 후방 부스터 불꽃 + 발광 */
        var flameWarm = K.mat(0x5fe6ff, { basic: true, opacity: 0.85 });
        var flame = new THREE.Mesh(K.coneGeo(0.17, 1.1, 10), flameWarm);
        flame.rotation.x = Math.PI / 2; flame.position.z = 2.02; g.add(flame);
        var flameGlow = new THREE.Sprite(new THREE.SpriteMaterial({
          map: K.glowTexture('rgba(120,220,255,.9)'), color: 0x5fe6ff, transparent: true, opacity: 0.8,
          blending: THREE.AdditiveBlending, depthWrite: false
        }));
        flameGlow.scale.set(1.1, 1.1, 1); flameGlow.position.z = 1.66; g.add(flameGlow);

        /* ── 진화 파츠 (무기 파워업마다 단계별로 열림) ── */
        var evoParts = { 2: [], 3: [], 4: [], 5: [] };
        function addPart(lv, mesh, parent) {
          mesh.visible = false;
          (parent || g).add(mesh);
          evoParts[lv].push(mesh);
          return mesh;
        }
        /* 2단계: 주익 끝 쌍열 기관포 */
        for (var s = -1; s <= 1; s += 2) {
          var gun = new THREE.Group();
          var barrel = new THREE.Mesh(K.cylGeo(0.065, 0.085, 1.25, 8), steel);
          barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0, -0.32); gun.add(barrel);
          var shroud = new THREE.Mesh(K.cylGeo(0.105, 0.13, 0.42, 8), navy);
          shroud.rotation.x = Math.PI / 2; shroud.position.set(0, 0, 0.22); gun.add(shroud);
          var gtip = new THREE.Mesh(K.sphereGeo(0.07, 8), K.mat(0xffe27a, { basic: true }));
          gtip.position.set(0, 0, -0.95); gun.add(gtip);
          var gtrim = new THREE.Mesh(K.geo('plGunRing', function () { return new THREE.TorusGeometry(0.11, 0.03, 5, 12); }), K.mat(0xffc94a, { metal: 0.78, rough: 0.2, emissive: 0x4a3000, emi: 0.4 }));
          gtrim.position.set(0, 0, -0.42); gun.add(gtrim);
          gun.position.set(s * 2.0, 0.02, -0.12);
          addPart(2, gun);
        }
        /* 3단계: 주익 보조 엔진 포드 */
        for (var s2 = -1; s2 <= 1; s2 += 2) {
          var pod = new THREE.Group();
          var casing = new THREE.Mesh(latheGeo('plPod', [
            [0.03, 0], [0.12, 0.1], [0.14, 0.45], [0.15, 0.9], [0.13, 1.15], [0.08, 1.28], [0.0, 1.32]
          ], 12), silverD);
          casing.rotation.x = -Math.PI / 2; casing.position.z = 0.62; pod.add(casing);
          var ring = new THREE.Mesh(K.geo('plPodRing', function () { return new THREE.TorusGeometry(0.15, 0.028, 6, 14); }), blue);
          ring.position.set(0, 0, -0.56); pod.add(ring);
          var pfl = new THREE.Mesh(K.coneGeo(0.1, 0.7, 8), K.mat(0x7df3ff, { basic: true, opacity: 0.85 }));
          pfl.rotation.x = Math.PI / 2; pfl.position.z = 1.02; pod.add(pfl);
          var pgl = new THREE.Sprite(new THREE.SpriteMaterial({
            map: K.glowTexture('rgba(120,220,255,.9)'), color: 0x7df3ff, transparent: true, opacity: 0.7,
            blending: THREE.AdditiveBlending, depthWrite: false
          }));
          pgl.scale.set(0.9, 0.9, 1); pgl.position.z = 0.78; pod.add(pgl);
          pod.position.set(s2 * 0.95, -0.04, 0.22);
          addPart(3, pod);
        }
        /* 4단계: 대형 부스터 2기 + 쌍수직꼬리 + 오라 */
        for (var s3 = -1; s3 <= 1; s3 += 2) {
          var boost = new THREE.Group();
          var bc = new THREE.Mesh(latheGeo('plBoost', [
            [0.04, 0], [0.15, 0.12], [0.19, 0.5], [0.2, 1.0], [0.17, 1.3], [0.1, 1.46], [0.0, 1.5]
          ], 12), navy);
          bc.rotation.x = -Math.PI / 2; bc.position.z = 0.78; boost.add(bc);
          var bring = new THREE.Mesh(K.geo('plBoostRing', function () { return new THREE.TorusGeometry(0.2, 0.035, 6, 16); }), K.mat(0xffc94a, { metal: 0.78, rough: 0.2, emissive: 0x4a3000, emi: 0.4 }));
          bring.position.set(0, 0, -0.68); boost.add(bring);
          var bfl = new THREE.Mesh(K.coneGeo(0.15, 1.15, 10), K.mat(0x7df3ff, { basic: true, opacity: 0.9 }));
          bfl.rotation.x = Math.PI / 2; bfl.position.z = 1.55; boost.add(bfl);
          var bgl = new THREE.Sprite(new THREE.SpriteMaterial({
            map: K.glowTexture('rgba(120,220,255,.95)'), color: 0x7df3ff, transparent: true, opacity: 0.8,
            blending: THREE.AdditiveBlending, depthWrite: false
          }));
          bgl.scale.set(1.3, 1.3, 1); bgl.position.z = 1.15; boost.add(bgl);
          boost.position.set(s3 * 1.36, -0.02, 0.34);
          addPart(4, boost);
          var twinFin = new THREE.Mesh(extrudeGeo('plFin2', function (s) {
            s.moveTo(-0.04, 0); s.lineTo(0.02, 0.42); s.lineTo(0.16, 0.6);
            s.lineTo(0.34, 0.57); s.lineTo(0.5, 0.0); s.closePath();
          }, 0.06, 0.02), blue);
          twinFin.rotation.y = -Math.PI / 2;
          var tfGroup = new THREE.Group(); tfGroup.add(twinFin);
          tfGroup.position.set(s3 * 0.42, 0.18, 1.14); tfGroup.rotation.z = -s3 * 0.22;
          addPart(4, tfGroup);
        }
        var aura = new THREE.Sprite(new THREE.SpriteMaterial({
          map: K.glowTexture('rgba(120,220,255,.9)'), color: 0x66d8ff, transparent: true, opacity: 0.28,
          blending: THREE.AdditiveBlending, depthWrite: false
        }));
        aura.scale.set(4.4, 4.4, 1); aura.position.set(0, -0.1, 0.1);
        addPart(4, aura);
        /* 5단계: 황금 윙팁 확장 + 금빛 날개 리딩 스트립 + 황금 오라 */
        for (var s4 = -1; s4 <= 1; s4 += 2) {
          var lead = new THREE.Mesh(K.boxGeo(0.9, 0.04, 0.1), K.mat(0xffc94a, { metal: 0.78, rough: 0.2, emissive: 0x4a3000, emi: 0.45 }));
          lead.position.set(s4 * 1.28, 0.085, -0.32);
          lead.rotation.y = s4 * 0.11;
          addPart(5, lead, s4 > 0 ? wingR : wingL);
          var wingCap = new THREE.Mesh(polyGeo(s4 > 0 ? 'plWingCapR' : 'plWingCapL', s4, [
            [0, 0.16], [0.3, 0.1], [0.42, 0.0], [0.34, -0.12], [0, -0.2]
          ], 0.09, 0.03), K.mat(0xffc94a, { metal: 0.78, rough: 0.2, emissive: 0x4a3000, emi: 0.4 }));
          wingCap.rotation.x = -Math.PI / 2;
          wingCap.position.set(s4 * 1.86, 0.03, -0.02);
          addPart(5, wingCap, s4 > 0 ? wingR : wingL);
        }
        var aura2 = new THREE.Sprite(new THREE.SpriteMaterial({
          map: K.glowTexture('rgba(255,220,130,.9)'), color: 0xffd76a, transparent: true, opacity: 0.3,
          blending: THREE.AdditiveBlending, depthWrite: false
        }));
        aura2.scale.set(5.4, 5.4, 1); aura2.position.set(0, -0.1, 0.1);
        addPart(5, aura2);

        g.userData = {
          prop: prop, disc: disc, flame: flame, flameGlow: flameGlow,
          wingL: wingL, wingR: wingR, evoParts: evoParts, trim: trim,
          spinner: spinner, cowl: cowl, evo: 1, flameK: 1, flameW: 1
        };
        return g;
      }

      /* 진화 단계(1~5) + 무기 종류에 따른 기체 외형 갱신 */
      function applyPlayerEvo(evo, weapon) {
        evo = clamp(evo || 1, 1, 5);
        var u = player.userData;
        u.evo = evo;
        var grow = 1 + (evo - 1) * 0.065;
        u.wingL.scale.x = grow; u.wingR.scale.x = grow;
        for (var lv in u.evoParts) {
          var arr = u.evoParts[lv], on = evo >= +lv;
          for (var i = 0; i < arr.length; i++) arr[i].visible = on;
        }
        var wc = (WEAPONS[weapon] || WEAPONS.basic).color;
        u.flame.material = K.mat(wc, { basic: true, opacity: 0.85 });
        u.flameGlow.material.color.setHex(wc);
        u.flameK = 0.85 + (evo - 1) * 0.24;
        u.flameW = 1 + (evo - 1) * 0.12;
        var goldM = K.mat(0xffc94a, { metal: 0.78, rough: 0.2, emissive: 0x4a3000, emi: 0.4 });
        var blueM = K.mat(0x2f7fe0, { metal: 0.45, rough: 0.3 });
        var redM = K.mat(0xff4d5d, { metal: 0.4, rough: 0.3, emissive: 0x5a0c12, emi: 0.55 });
        for (var t = 0; t < u.trim.length; t++) u.trim[t].material = evo >= 5 ? goldM : blueM;
        u.spinner.material = evo >= 5 ? goldM : redM;
        u.cowl.material = evo >= 5 ? goldM : blueM;
      }

      /* ── 적기 (1945풍 — 기수 +z 아래쪽을 향함) ───── */
      var ENEMY_CFG = {
        scout: { main: 0xff6a3d, dark: 0x7c1f10, accent: 0xffd24a, glow: 0xffb03d, span: 2.55, len: 2.4, scale: 1.0 },
        diver: { main: 0x2fa8e0, dark: 0x0b3f6b, accent: 0x9fe8ff, glow: 0x4fd8ff, span: 2.3, len: 2.7, scale: 1.0 },
        gunner: { main: 0xa65cf0, dark: 0x3c146e, accent: 0xffd24a, glow: 0xc46bff, span: 3.35, len: 2.9, scale: 1.06 },
        minion: { main: 0xff4d6d, dark: 0x6b1020, accent: 0xffe27a, glow: 0xff8a9d, span: 1.95, len: 1.9, scale: 0.86 }
      };
      var enSpriteMats = {};
      function enemySpriteMat(c) {
        var k = c.glow;
        if (!enSpriteMats[k]) {
          enSpriteMats[k] = new THREE.SpriteMaterial({
            map: K.glowTexture('rgba(255,200,130,.9)'), color: c.glow, transparent: true, opacity: 0.65,
            blending: THREE.AdditiveBlending, depthWrite: false
          });
        }
        return enSpriteMats[k];
      }
      var bsGlowMats = {};
      function bossGlowMat(color) {
        if (!bsGlowMats[color]) {
          bsGlowMats[color] = new THREE.SpriteMaterial({
            map: K.glowTexture('rgba(160,230,255,.9)'), color: color, transparent: true, opacity: 0.7,
            blending: THREE.AdditiveBlending, depthWrite: false
          });
        }
        return bsGlowMats[color];
      }
      function enemyWingPts(s) {
        return [
          [0, 0.34], [s * 0.3, 0.28], [s * 0.68, 0.2], [s * 0.9, 0.1],
          [s * 1.0, 0.0], [s * 0.94, -0.1], [s * 0.72, -0.2],
          [s * 0.38, -0.29], [0, -0.36]
        ];
      }
      function enemyTailPts(s) {
        return [
          [0, 0.22], [s * 0.45, 0.16], [s * 0.72, 0.08], [s * 0.8, 0.0],
          [s * 0.72, -0.08], [s * 0.45, -0.15], [0, -0.2]
        ];
      }

      function makeEnemyPlane(kind) {
        var c = ENEMY_CFG[kind] || ENEMY_CFG.scout;
        var g = new THREE.Group();
        var mainM = K.mat(c.main, { metal: 0.42, rough: 0.4 });
        var darkM = K.mat(c.dark, { metal: 0.35, rough: 0.55 });
        var accentM = K.mat(c.accent, { metal: 0.5, rough: 0.35 });
        var steelM = K.mat(0x2a3550, { metal: 0.65, rough: 0.38 });
        var glassM = K.mat(0x9fe0ff, { metal: 0.4, rough: 0.08, emissive: 0x10374f, emi: 0.55 });
        var L = c.len, half = c.span / 2;
        var tailZ = 1.16 - L;

        /* 동체 (Lathe) — 꼬리 tailZ → 기수 +1.16 */
        var body = new THREE.Mesh(latheGeo('enFuse_' + kind, [
          [0.02, 0], [0.09, 0.18], [0.15, 0.6], [0.21, 1.25], [0.24, 1.9],
          [0.25, L - 0.5], [0.2, L - 0.22], [0.09, L - 0.05], [0, L]
        ], 14), mainM);
        body.rotation.x = Math.PI / 2;
        body.position.z = tailZ;
        g.add(body);

        /* 스피너 + 프로펠러 */
        var spinner = new THREE.Mesh(K.coneGeo(0.17, 0.46, 10), accentM);
        spinner.rotation.x = Math.PI / 2; spinner.position.z = 1.36; g.add(spinner);
        var prop = new THREE.Group();
        var bGeo = K.boxGeo(0.1, 1.5, 0.045);
        for (var b = 0; b < 2; b++) {
          var bl = new THREE.Mesh(bGeo, steelM);
          bl.rotation.z = b * Math.PI / 2;
          prop.add(bl);
        }
        prop.position.z = 1.22; g.add(prop);
        var disc = propDisc(propDiscMatWarm);
        disc.scale.setScalar(0.68); disc.position.z = 1.24; g.add(disc);

        /* 캐노피 */
        var canopy = new THREE.Mesh(K.sphereGeo(0.2, 10), glassM);
        canopy.scale.set(0.8, 0.82, 1.7); canopy.position.set(0, 0.17, 0.35); g.add(canopy);
        if (kind === 'diver') {
          var stripeD = new THREE.Mesh(K.boxGeo(0.16, 0.05, 0.8), accentM);
          stripeD.position.set(0, 0.24, -0.25); g.add(stripeD);
        }

        /* 주익 */
        var wingR = new THREE.Mesh(polyGeo('enWingR_' + kind, 1, enemyWingPts(half), 0.085, 0.03), mainM);
        wingR.rotation.x = Math.PI / 2; wingR.position.set(0, -0.01, 0.16); g.add(wingR);
        var wingL = new THREE.Mesh(polyGeo('enWingL_' + kind, -1, enemyWingPts(half), 0.085, 0.03), mainM);
        wingL.rotation.x = Math.PI / 2; wingL.position.set(0, -0.01, 0.16); g.add(wingL);
        for (var wsd = -1; wsd <= 1; wsd += 2) {
          var wst = new THREE.Mesh(K.boxGeo(0.13, 0.03, 0.34), accentM);
          wst.position.set(wsd * half * 0.58, 0.055, 0.2); g.add(wst);
          var dec = new THREE.Mesh(decalPlaneGeo, decalSunMat);
          dec.rotation.x = -Math.PI / 2;
          dec.scale.set(0.3, 0.3, 1);
          dec.position.set(wsd * half * 0.42, 0.1, 0.17);
          g.add(dec);
          var podTip = new THREE.Mesh(K.sphereGeo(0.075, 8), accentM);
          podTip.position.set(wsd * half * 0.97, 0.0, 0.16); g.add(podTip);
        }

        /* 꼬리날개 */
        var tz = tailZ + 0.32;
        var stR = new THREE.Mesh(polyGeo('enTailR_' + kind, 1, enemyTailPts(half * 0.44), 0.07, 0.02), darkM);
        stR.rotation.x = Math.PI / 2; stR.position.set(0, 0.03, tz); g.add(stR);
        var stL = new THREE.Mesh(polyGeo('enTailL_' + kind, -1, enemyTailPts(half * 0.44), 0.07, 0.02), darkM);
        stL.rotation.x = Math.PI / 2; stL.position.set(0, 0.03, tz); g.add(stL);
        var fin = new THREE.Mesh(extrudeGeo('enFin_' + kind, function (s) {
          s.moveTo(0, 0); s.lineTo(0.1, 0.46); s.lineTo(0.3, 0.6); s.lineTo(0.54, 0.0); s.closePath();
        }, 0.06, 0.02), darkM);
        fin.rotation.y = -Math.PI / 2;
        fin.position.set(0, 0.14, tz - 0.14); g.add(fin);
        var finStripe = new THREE.Mesh(K.boxGeo(0.08, 0.16, 0.32), accentM);
        finStripe.position.set(0, 0.52, tz + 0.08); g.add(finStripe);

        /* 중형 폭격기(건너): 쌍발 엔진 포드 + 등쪽 포탑 */
        if (kind === 'gunner') {
          for (var nsd = -1; nsd <= 1; nsd += 2) {
            var nac = new THREE.Group();
            var nbody = new THREE.Mesh(latheGeo('enNac', [
              [0.05, 0], [0.18, 0.12], [0.22, 0.5], [0.23, 1.0], [0.2, 1.35], [0.12, 1.5], [0, 1.55]
            ], 12), darkM);
            nbody.rotation.x = Math.PI / 2; nbody.position.z = -0.62; nac.add(nbody);
            var nspin = new THREE.Mesh(K.coneGeo(0.15, 0.4, 10), accentM);
            nspin.rotation.x = Math.PI / 2; nspin.position.z = 1.08; nac.add(nspin);
            var nprop = new THREE.Group();
            var nbGeo = K.boxGeo(0.09, 1.3, 0.04);
            for (var nb = 0; nb < 2; nb++) {
              var nbl = new THREE.Mesh(nbGeo, steelM);
              nbl.rotation.z = nb * Math.PI / 2; nprop.add(nbl);
            }
            nprop.position.z = 0.95; nac.add(nprop);
            var ndisc = propDisc(propDiscMatWarm);
            ndisc.scale.setScalar(0.52); ndisc.position.z = 0.97; nac.add(ndisc);
            var nfl = new THREE.Mesh(K.coneGeo(0.12, 0.55, 8), K.mat(c.glow, { basic: true }));
            nfl.rotation.x = -Math.PI / 2; nfl.position.z = -0.86; nac.add(nfl);
            nac.position.set(nsd * half * 0.5, -0.04, 0.14); g.add(nac);
          }
          var turret = new THREE.Mesh(K.sphereGeo(0.26, 10), darkM);
          turret.scale.y = 0.75; turret.position.set(0, 0.28, 0.05); g.add(turret);
          var tRing = new THREE.Mesh(K.geo('enTurRing', function () { return new THREE.TorusGeometry(0.28, 0.04, 5, 14); }), accentM);
          tRing.rotation.x = Math.PI / 2; tRing.position.set(0, 0.26, 0.05); g.add(tRing);
          for (var tb = -1; tb <= 1; tb += 2) {
            var tbrl = new THREE.Mesh(K.cylGeo(0.05, 0.06, 0.62, 8), steelM);
            tbrl.rotation.x = Math.PI / 2; tbrl.position.set(tb * 0.09, 0.3, 0.42); g.add(tbrl);
          }
        }
        /* 요격기(다이버): 주익 아래 보조 연료 탱크 */
        if (kind === 'diver') {
          for (var dsd = -1; dsd <= 1; dsd += 2) {
            var tank = new THREE.Mesh(K.cylGeo(0.085, 0.085, 0.55, 8), darkM);
            tank.rotation.x = Math.PI / 2; tank.position.set(dsd * half * 0.62, -0.09, 0.14); g.add(tank);
          }
        }

        /* 후방 엔진 불꽃 + 발광 (피격 시 점멸용 glow) */
        var flame = new THREE.Mesh(K.coneGeo(0.16, 0.7, 8), K.mat(c.glow, { basic: true }));
        flame.rotation.x = -Math.PI / 2; flame.position.z = tailZ - 0.28; g.add(flame);
        var glow = new THREE.Sprite(enemySpriteMat(c));
        glow.scale.set(0.9, 0.9, 1); glow.position.z = tailZ - 0.05; g.add(glow);

        g.scale.setScalar(c.scale);
        g.userData = { glow: flame, glowSprite: glow, prop: prop, disc: disc, mainM: mainM, glowCol: c.glow };
        return g;
      }

      /* ── 보스: 거대 1945풍 무장 비행전함 ─────────── */
      function makeBossShip(stage) {
        var g = new THREE.Group();
        var palettes = [
          { hull: 0x46557a, plate: 0x8c1c2c, trim: 0xffc94a, glow: 0xff5a2b, jet: 0x7df3ff },
          { hull: 0x3b5560, plate: 0x0f6b66, trim: 0xffd24a, glow: 0x39ffb0, jet: 0x8affd8 },
          { hull: 0x4c4468, plate: 0x5b2a9c, trim: 0xffb0ff, glow: 0xc46bff, jet: 0xd6a8ff },
          { hull: 0x2e3548, plate: 0xb8862b, trim: 0xfff0b0, glow: 0xffa63d, jet: 0xffe0a0 }
        ];
        var pal = palettes[(stage - 1) % palettes.length];
        var hullM = K.mat(pal.hull, { metal: 0.6, rough: 0.4 });
        var hullD = K.mat(0x232c42, { metal: 0.65, rough: 0.42 });
        var plateM = K.mat(pal.plate, { metal: 0.45, rough: 0.45, emissive: pal.plate, emi: 0.14 });
        var trimM = K.mat(pal.trim, { metal: 0.75, rough: 0.25, emissive: pal.trim, emi: 0.22 });
        var glowM = K.mat(pal.glow, { basic: true });
        var glassM = K.mat(0x9fe8ff, { metal: 0.45, rough: 0.08, emissive: 0x1a4a66, emi: 0.55 });
        var steelM = K.mat(0x27324d, { metal: 0.7, rough: 0.35 });
        var jetM = K.mat(pal.jet, { basic: true, opacity: 0.85 });

        /* 거대 동체 (Lathe) — 꼬리 z=-3.5 → 기수 z=+2.86 */
        var body = new THREE.Mesh(latheGeo('bsFuse', [
          [0.2, 0], [0.75, 0.45], [1.2, 1.25], [1.5, 2.5], [1.62, 3.7],
          [1.55, 4.8], [1.25, 5.55], [0.75, 6.05], [0.18, 6.32], [0, 6.36]
        ], 20), hullM);
        body.rotation.x = Math.PI / 2;
        body.position.z = -3.5;
        g.add(body);

        /* 갑판 장갑 플레이트 + 함교 */
        var deck = new THREE.Mesh(roundRectGeo('bsDeck', 2.2, 3.4, 0.22, 0.08, 0.35), plateM);
        deck.rotation.x = -Math.PI / 2; deck.position.set(0, 1.5, -0.3); g.add(deck);
        var deck2 = new THREE.Mesh(roundRectGeo('bsDeck2', 1.4, 1.2, 0.2, 0.07, 0.3), hullD);
        deck2.rotation.x = -Math.PI / 2; deck2.position.set(0, 1.18, -2.35); g.add(deck2);
        var bridgeBase = new THREE.Mesh(roundRectGeo('bsBridge', 1.7, 2.0, 0.34, 0.09, 0.32), hullD);
        bridgeBase.rotation.x = -Math.PI / 2; bridgeBase.position.set(0, 1.68, 0.15); g.add(bridgeBase);
        var bridge = new THREE.Mesh(K.sphereGeo(0.78, 14), glassM);
        bridge.scale.set(0.86, 0.78, 1.5); bridge.position.set(0, 2.04, 0.1); g.add(bridge);
        var bridgeFrame = new THREE.Mesh(K.boxGeo(1.34, 0.08, 0.14), trimM);
        bridgeFrame.position.set(0, 2.56, 0.1); g.add(bridgeFrame);

        /* 기수 충각 + 눈(피격 시 백색 점멸) + 트림 링 */
        var prow = new THREE.Mesh(K.coneGeo(0.5, 1.15, 14), plateM);
        prow.rotation.x = Math.PI / 2; prow.position.z = 3.16; g.add(prow);
        var eye = new THREE.Mesh(K.sphereGeo(0.32, 12), glowM);
        eye.position.set(0, 1.04, 2.28); eye.scale.set(1.2, 0.78, 1.25); g.add(eye);
        var eyeRing = new THREE.Mesh(K.geo('bsEyeRing', function () { return new THREE.TorusGeometry(0.42, 0.07, 6, 18); }), trimM);
        eyeRing.rotation.x = Math.PI / 2; eyeRing.scale.set(1.2, 1.25, 1); eyeRing.position.set(0, 1.04, 2.28); g.add(eyeRing);
        var ring1 = new THREE.Mesh(K.geo('bsRing1', function () { return new THREE.TorusGeometry(1.36, 0.09, 6, 24); }), trimM);
        ring1.position.z = 2.1; g.add(ring1);
        var ring2 = new THREE.Mesh(K.geo('bsRing2', function () { return new THREE.TorusGeometry(1.64, 0.09, 6, 24); }), plateM);
        ring2.position.z = 0.9; g.add(ring2);

        /* 거대 주익 — 후퇴각 · 둥근 끝단 */
        var BS_WING = [
          [0, 1.55], [2.0, 1.32], [4.2, 0.85], [5.9, 0.3], [6.85, -0.25],
          [7.2, -0.7], [6.85, -1.12], [5.6, -1.5], [3.6, -1.95], [1.8, -2.25], [0, -2.35]
        ];
        var wingR = new THREE.Mesh(polyGeo('bsWingR', 1, BS_WING, 0.3, 0.1), hullM);
        wingR.rotation.x = Math.PI / 2; wingR.position.set(0, 0.05, -0.25); g.add(wingR);
        var wingL = new THREE.Mesh(polyGeo('bsWingL', -1, BS_WING, 0.3, 0.1), hullM);
        wingL.rotation.x = Math.PI / 2; wingL.position.set(0, 0.05, -0.25); g.add(wingL);
        for (var wsd = -1; wsd <= 1; wsd += 2) {
          var armor = new THREE.Mesh(roundRectGeo('bsWingArmor', 1.1, 2.3, 0.14, 0.05, 0.22), plateM);
          armor.rotation.x = -Math.PI / 2; armor.position.set(wsd * 5.0, 0.35, -0.55); g.add(armor);
          var dec = new THREE.Mesh(decalPlaneGeo, decalSunMat);
          dec.rotation.x = -Math.PI / 2; dec.scale.set(1.3, 1.3, 1);
          dec.position.set(wsd * 3.7, 0.37, -1.15); g.add(dec);
          var stripe = new THREE.Mesh(K.boxGeo(1.5, 0.06, 0.28), trimM);
          stripe.position.set(wsd * 4.0, 0.32, 0.35); stripe.rotation.y = wsd * -0.32; g.add(stripe);
          /* 주익 끝 수직 윙릿 */
          var winglet = new THREE.Mesh(extrudeGeo('bsWinglet', function (s) {
            s.moveTo(0, 0); s.lineTo(0.25, 0.75); s.lineTo(0.75, 0.95); s.lineTo(1.15, 0.9); s.lineTo(1.65, 0.0); s.closePath();
          }, 0.16, 0.05), plateM);
          winglet.rotation.y = -Math.PI / 2;
          var wl = new THREE.Group(); wl.add(winglet);
          wl.position.set(wsd * 7.02, 0.16, -1.35); wl.rotation.z = -wsd * 0.16; g.add(wl);
        }

        /* 엔진 나셀 4기 + 프로펠러 + 배기 불꽃 */
        var props = [], jets = [];
        var nacX = [-5.0, -2.55, 2.55, 5.0];
        for (var ni = 0; ni < nacX.length; ni++) {
          var nx = nacX[ni];
          var nac = new THREE.Group();
          var nbody = new THREE.Mesh(latheGeo('bsNac', [
            [0.08, 0], [0.34, 0.2], [0.46, 0.7], [0.5, 1.6], [0.46, 2.2], [0.34, 2.55], [0.12, 2.74], [0, 2.78]
          ], 14), hullD);
          nbody.rotation.x = Math.PI / 2; nbody.position.z = -2.3; nac.add(nbody);
          var nring = new THREE.Mesh(K.geo('bsNacRing', function () { return new THREE.TorusGeometry(0.45, 0.075, 6, 18); }), trimM);
          nring.position.z = 0.38; nac.add(nring);
          var nspin = new THREE.Mesh(K.coneGeo(0.2, 0.55, 12), plateM);
          nspin.rotation.x = Math.PI / 2; nspin.position.z = 0.62; nac.add(nspin);
          var nprop = new THREE.Group();
          var pbl = K.boxGeo(0.15, 2.15, 0.06);
          for (var pb = 0; pb < 4; pb++) {
            var pblm = new THREE.Mesh(pbl, steelM);
            pblm.rotation.z = pb * Math.PI / 4; nprop.add(pblm);
          }
          nprop.position.z = 0.32; nac.add(nprop); props.push(nprop);
          var ndisc = propDisc(propDiscMatWarm);
          ndisc.scale.setScalar(1.15); ndisc.position.z = 0.34; nac.add(ndisc);
          var njet = new THREE.Mesh(K.coneGeo(0.33, 1.5, 10), jetM);
          njet.rotation.x = -Math.PI / 2; njet.position.z = -3.05; nac.add(njet); jets.push(njet);
          var nglow = new THREE.Sprite(bossGlowMat(pal.jet));
          nglow.scale.set(1.7, 1.7, 1); nglow.position.z = -2.55; nac.add(nglow);
          nac.position.set(nx, 0.22, -0.35);
          g.add(nac);
        }

        /* 다연장 포탑 */
        var turrets = [];
        function addTurret(tx, ty, tz, s) {
          var tur = new THREE.Group();
          var base = new THREE.Mesh(K.cylGeo(0.34 * s, 0.46 * s, 0.3 * s, 14), plateM);
          tur.add(base);
          var dome = new THREE.Mesh(K.sphereGeo(0.33 * s, 12), hullD);
          dome.scale.y = 0.72; dome.position.y = 0.2 * s; tur.add(dome);
          for (var sgn = -1; sgn <= 1; sgn += 2) {
            var brl = new THREE.Mesh(K.cylGeo(0.065 * s, 0.085 * s, 1.15 * s, 8), steelM);
            brl.rotation.x = Math.PI / 2;
            brl.position.set(sgn * 0.13 * s, 0.16 * s, 0.52 * s);
            tur.add(brl);
          }
          var tRing = new THREE.Mesh(K.geo('bsTurRing' + s.toFixed(2), function () { return new THREE.TorusGeometry(0.4 * s, 0.055 * s, 5, 16); }), trimM);
          tRing.rotation.x = Math.PI / 2; tRing.position.y = 0.1 * s; tur.add(tRing);
          tur.position.set(tx, ty, tz);
          g.add(tur);
          turrets.push(tur);
        }
        addTurret(-0.62, 1.78, 1.45, 0.82);
        addTurret(0.62, 1.78, 1.45, 0.82);
        addTurret(-3.5, 0.42, 0.35, 1.0);
        addTurret(3.5, 0.42, 0.35, 1.0);
        if (stage >= 2) {
          addTurret(-5.7, 0.42, -0.55, 0.86);
          addTurret(5.7, 0.42, -0.55, 0.86);
        }

        /* 쌍수직 꼬리날개 */
        for (var fsd = -1; fsd <= 1; fsd += 2) {
          var fin = new THREE.Mesh(extrudeGeo('bsFin', function (s) {
            s.moveTo(0, 0); s.lineTo(0.35, 1.05); s.lineTo(0.8, 1.35); s.lineTo(1.35, 1.25); s.lineTo(1.75, 0.0); s.closePath();
          }, 0.16, 0.05), plateM);
          fin.rotation.y = -Math.PI / 2;
          var fg = new THREE.Group(); fg.add(fin);
          fg.position.set(fsd * 1.05, 0.55, -3.45); fg.rotation.z = -fsd * 0.18;
          g.add(fg);
        }

        g.scale.setScalar(0.92 + Math.min(0.35, stage * 0.05));
        g.userData = { turrets: turrets, eye: eye, props: props, jets: jets, glowCol: pal.glow, palette: (stage - 1) % palettes.length, stage: stage };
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
      /* ── 파워업 아이템 (밝은 보석 + 글자 배지 + 발광 링) ──
         적 탄(붉은 탄환)·적기·배경과 한눈에 구분되도록
         흰 원판에 굵은 글자(T·W·M·L·S·B)를 새긴 배지를 띄우고,
         아래에 아이템 색 보석을 두고 주위로 선명한 발광 링을 두른다. */
      var PU_CFG = {
        twin:    { color: 0x2fe2ff, light: 0xc4f7ff, letter: 'T' },
        spread:  { color: 0xffcc33, light: 0xfff0a8, letter: 'W' },
        missile: { color: 0xff8a2e, light: 0xffd3a8, letter: 'M' },
        laser:   { color: 0xff4fd8, light: 0xffc4f2, letter: 'L' },
        S:       { color: 0x35ffb0, light: 0xb8ffe3, letter: 'S' },
        B:       { color: 0xffe14a, light: 0xfff7c2, letter: 'B' }
      };
      function puCfg(kind) { return PU_CFG[kind] || PU_CFG.twin; }
      function powerupBadgeTex(kind) {
        var cfg = puCfg(kind);
        var col = '#' + ('000000' + cfg.color.toString(16)).slice(-6);
        var cv = document.createElement('canvas');
        cv.width = cv.height = 128;
        var c = cv.getContext('2d');
        /* 흰 테두리 → 아이템 색 링 → 흰 원판 */
        c.beginPath(); c.arc(64, 64, 60, 0, Math.PI * 2); c.fillStyle = '#ffffff'; c.fill();
        c.beginPath(); c.arc(64, 64, 56, 0, Math.PI * 2); c.fillStyle = col; c.fill();
        c.beginPath(); c.arc(64, 64, 47, 0, Math.PI * 2); c.fillStyle = '#ffffff'; c.fill();
        c.beginPath(); c.arc(64, 64, 47, 0, Math.PI * 2); c.lineWidth = 5; c.strokeStyle = col; c.stroke();
        /* 굵은 글자 — 진한 네이비(어떤 배경에서도 또렷) */
        c.font = '900 66px "Arial Black", Arial, sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.lineWidth = 9; c.lineJoin = 'round'; c.strokeStyle = '#ffffff';
        c.strokeText(cfg.letter, 64, 69);
        c.fillStyle = '#0b1b30';
        c.fillText(cfg.letter, 64, 69);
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
      applyPlayerEvo(1, 'basic');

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
          weapon: 'basic', weaponLv: 1, evo: 1, bombFlight: null, shake: 0,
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
          kind: kind, mesh: m, x: x, y: y, glowCol: m.userData.glowCol || 0xffb03d,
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
        var laser = kind === 'laser';
        var m = bulletPool.e.pop();
        if (!m) {
          m = new THREE.Sprite(new THREE.SpriteMaterial({ map: eBulletTexs.shot, transparent: true, depthWrite: false }));
          scene.add(m);
        } else if (m.parent !== scene) {
          scene.add(m);
        }
        m.material.map = laser ? eBulletTexs.laser : eBulletTexs.shot;
        m.material.rotation = 0;
        m.scale.set(laser ? 1.18 : 1.04, laser ? 2.4 : 1.04, 1);
        m.visible = true;
        return m;
      }

      /* 적 탄 — 선명한 붉은/네온 코어 + 흰색 하이라이트의 고대비 탄환.
         아이템(흰 글자 배지·보석) · 아군 탄(가늘고 푸른 빛줄기) · 배경(차분한 바다)과
         색·모양이 겹치지 않도록 붉은 둥근 탄과 붉은 레이저로 통일했다. */
      function eBulletTexture(kind) {
        var laser = kind === 'laser';
        var cw = laser ? 96 : 128, ch = laser ? 256 : 128;
        var cv = document.createElement('canvas');
        cv.width = cw; cv.height = ch;
        var g = cv.getContext('2d');
        if (!laser) {
          var cx = 64, cy = 64;
          var gg = g.createRadialGradient(cx, cy, 8, cx, cy, 64);
          gg.addColorStop(0, 'rgba(255,90,70,0.95)');
          gg.addColorStop(0.45, 'rgba(255,44,56,0.55)');
          gg.addColorStop(1, 'rgba(255,30,50,0)');
          g.fillStyle = gg; g.beginPath(); g.arc(cx, cy, 64, 0, Math.PI * 2); g.fill();
          /* 진홍 테두리 + 밝은 붉은 몸체 */
          g.fillStyle = '#8a0a1e'; g.beginPath(); g.arc(cx, cy, 39, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#ff2438'; g.beginPath(); g.arc(cx, cy, 34, 0, Math.PI * 2); g.fill();
          /* 흰색 위험 링 */
          g.strokeStyle = '#fff0ea'; g.lineWidth = 4.5; g.beginPath(); g.arc(cx, cy, 28, 0, Math.PI * 2); g.stroke();
          /* 흰 중심 하이라이트 */
          var cg = g.createRadialGradient(cx - 5, cy - 6, 1, cx, cy, 21);
          cg.addColorStop(0, '#ffffff');
          cg.addColorStop(0.45, '#ffe0d6');
          cg.addColorStop(0.75, '#ff5a48');
          cg.addColorStop(1, 'rgba(255,60,50,0)');
          g.fillStyle = cg; g.beginPath(); g.arc(cx, cy, 21, 0, Math.PI * 2); g.fill();
        } else {
          var x = cw / 2;
          var lg = g.createLinearGradient(0, 0, cw, 0);
          lg.addColorStop(0, 'rgba(255,40,60,0)');
          lg.addColorStop(0.2, 'rgba(255,40,60,0.9)');
          lg.addColorStop(0.5, 'rgba(255,110,90,1)');
          lg.addColorStop(0.8, 'rgba(255,40,60,0.9)');
          lg.addColorStop(1, 'rgba(255,40,60,0)');
          g.fillStyle = lg;
          g.beginPath();
          g.moveTo(x, 12);
          g.quadraticCurveTo(x + 30, 12, x + 30, 62);
          g.lineTo(x + 30, 196);
          g.quadraticCurveTo(x + 30, 244, x, 246);
          g.quadraticCurveTo(x - 30, 244, x - 30, 196);
          g.lineTo(x - 30, 62);
          g.quadraticCurveTo(x - 30, 12, x, 12);
          g.closePath(); g.fill();
          g.strokeStyle = '#8a0a1e'; g.lineWidth = 5; g.stroke();
          /* 흰 심선 + 흰 앞머리(캔버스 아래 = 진행 방향) */
          g.strokeStyle = '#ffffff'; g.lineWidth = 10; g.lineCap = 'round';
          g.beginPath(); g.moveTo(x, 64); g.lineTo(x, 208); g.stroke();
          g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, 208, 17, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#ffe0d6'; g.beginPath(); g.arc(x, 208, 10, 0, Math.PI * 2); g.fill();
        }
        var tex = new THREE.CanvasTexture(cv);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
      }
      var eBulletTexs = { shot: eBulletTexture('shot'), laser: eBulletTexture('laser') };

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
          hitIds: {}, life: extra.life || 4.0, t: 0
        });
      }

      function firePlayer() {
        var p = state.player;
        var type = state.weapon, lv = state.weaponLv;
        SND.play(type === 'missile' ? 'missile' : type === 'laser' ? 'laser' : 'gun');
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
            spawnPBullet('missile', mx, p.y - 8, side * 150, -430, 2.4 + (lv - 1) * 0.5, { homing: true, splash: 36, life: 5.0 });
            if (tg) { /* 유도는 update에서 */ }
          }
          spawnMuzzle(p.x, p.y);
        } else if (type === 'laser') {
          var beams = lv === 1 ? [0] : lv === 2 ? [-13, 13] : [-20, 0, 20];
          for (i = 0; i < beams.length; i++) {
            spawnPBullet('plasma', p.x + beams[i], p.y - 26, 0, -1150, 1.9 + (lv - 1) * 0.45, { pierce: true, life: 2.2 });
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
        var laser = kind === 'laser';
        var m = eBulletMesh(kind);
        m.position.set(wx(x), 2.45, wz(y));
        var vx = Math.cos(ang) * speed, vy = Math.sin(ang) * speed;
        if (laser) m.material.rotation = Math.atan2(vx, vy);
        ebullets.push({ mesh: m, x: x, y: y, vx: vx, vy: vy, r: laser ? 8 : 6, kind: laser ? 'laser' : 'shot', t: 0 });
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
        setTimeout(function () { if (e.mesh && !e.dead) e.mesh.userData.glow.material = K.mat(e.glowCol, { basic: true }); }, 60);
        if (e.hp <= 0 && !e.dead) {
          e.dead = true;
          SND.play('explosion');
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
          SND.play('boom');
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
        SND.play('hurt');
        state.lives--;
        state.invuln = 1.6;
        boom(p.x, p.y, 1.4);
        if (state.lives <= 0) gameOver(); else banner('기체 손상!', 'warn', 1.0);
        updateHud(true);
      }

      function gameOver() {
        SND.play('gameover');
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
        SND.play('clear');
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
      var puBadgeTexCache = {};
      var puRingGeo = K.geo('shPkRing2', function () { return new THREE.TorusGeometry(0.98, 0.085, 8, 32); });
      var puRing2Geo = K.geo('shPkRing3', function () { return new THREE.TorusGeometry(1.12, 0.048, 6, 32); });
      var puGemGeo = K.geo('shPkGem', function () { return new THREE.OctahedronGeometry(0.72, 0); });
      var puCoreGeo = K.geo('shPkCore', function () { return new THREE.OctahedronGeometry(0.42, 0); });
      var puGlowTex = K.glowTexture('rgba(255,255,255,.95)');
      function makePowerupMesh(kind) {
        var cfg = puCfg(kind);
        var g = new THREE.Group();

        /* 바닥에 누운 보석(팔면체) — 밝은 색 + 자체 발광 */
        var gem = new THREE.Mesh(puGemGeo, new THREE.MeshStandardMaterial({
          color: cfg.light, emissive: cfg.color, emissiveIntensity: 0.6,
          roughness: 0.18, metalness: 0.25, flatShading: true
        }));
        gem.scale.set(1.25, 0.72, 1.25);
        gem.position.y = 0.42;
        g.add(gem);
        var core = new THREE.Mesh(puCoreGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
        core.scale.set(1.25, 0.72, 1.25);
        core.position.y = 0.42;
        g.add(core);

        /* 선명한 발광 링 두 겹 — 수평 링 + 기울며 도는 자이로 링 */
        var ring = new THREE.Mesh(puRingGeo, new THREE.MeshBasicMaterial({ color: cfg.color }));
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.24;
        g.add(ring);
        var ring2 = new THREE.Mesh(puRing2Geo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
        ring2.rotation.x = Math.PI / 2;
        ring2.position.y = 0.24;
        g.add(ring2);

        /* 글자 배지 — 항상 카메라를 향하는 스프라이트 */
        if (!puBadgeTexCache[kind]) puBadgeTexCache[kind] = powerupBadgeTex(kind);
        var badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: puBadgeTexCache[kind], transparent: true, depthWrite: false }));
        badge.scale.set(1.34, 1.34, 1);
        badge.position.y = 1.12;
        g.add(badge);

        /* 부드러운 발광 후광 */
        var glow = new THREE.Sprite(new THREE.SpriteMaterial({
          map: puGlowTex, color: cfg.color, transparent: true, opacity: 0.75,
          blending: THREE.AdditiveBlending, depthWrite: false
        }));
        glow.scale.set(3.3, 3.3, 1);
        glow.position.y = 0.3;
        g.add(glow);
        g.userData = { gem: gem, ring: ring, ring2: ring2, badge: badge, glow: glow, kind: kind };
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
          // 무기 아이템을 먹을 때마다 기체도 한 단계 진화 (최대 5단계)
          var evoUp = false;
          if (st.evo < 5) { st.evo++; evoUp = true; }
          applyPlayerEvo(st.evo, st.weapon);
          if (st.evo === 5 && evoUp) banner('기체 최종 진화!! ' + WEAPONS[st.weapon].name, 'weapon', 1.4);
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
        SND.play('special');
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
          // 화면 최상단 밖(가시 영역 끝 ≈ y -350)까지 완전히 날아간 뒤에만 소멸
          if (b.y < -480 || b.x < -420 || b.x > W + 420 || b.life <= 0) { releaseBulletMesh(b); bullets.splice(i, 1); continue; }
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
          if (e.mesh.userData.prop) e.mesh.userData.prop.rotation.z += dt * (e.kind === 'gunner' ? 26 : 34);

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
          b.t += dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.mesh.position.set(wx(b.x), 2.45, wz(b.y));
          /* 살짝 맥동하는 발광으로 시선을 끈다 */
          if (b.kind === 'laser') {
            b.mesh.scale.set(1.18 * (1 + Math.sin(b.t * 20) * 0.05), 2.4, 1);
          } else {
            var pk = 1.04 * (1 + Math.sin(b.t * 15) * 0.08);
            b.mesh.scale.set(pk, pk, 1);
          }
          if (Math.abs(b.x - p.x) < b.r + 7 && Math.abs(b.y - p.y) < b.r + 8) {
            scene.remove(b.mesh); bulletPool.e.push(b.mesh);
            ebullets.splice(i, 1);
            hitPlayer();
            continue;
          }
          if (b.y > H + 40 || b.y < -480 || b.x < -420 || b.x > W + 420) {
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
        if (b.mesh.userData.props) {
          for (var pi = 0; pi < b.mesh.userData.props.length; pi++) b.mesh.userData.props[pi].rotation.z += dt * 30;
        }
        if (b.mesh.userData.jets) {
          for (var ji = 0; ji < b.mesh.userData.jets.length; ji++) {
            b.mesh.userData.jets[ji].scale.set(1 + Math.random() * 0.16, 0.85 + Math.random() * 0.35, 1 + Math.random() * 0.16);
          }
        }
        if (b.hit > 0) {
          b.hit -= dt;
          b.mesh.userData.eye.material = K.mat(0xffffff, { basic: true });
        } else {
          b.mesh.userData.eye.material = K.mat(b.mesh.userData.glowCol || 0xff5a2b, { basic: true });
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
          var ud = u.mesh.userData;
          var bob = Math.sin(u.t * 3) * 0.1;
          u.mesh.position.set(wx(u.x), 2.5 + bob * 0.6, wz(u.y));
          /* 보석은 팽이처럼 회전, 배지는 살짝 떠서 둥둥, 링은 맥동 */
          ud.gem.rotation.y = -u.t * 1.9;
          ud.gem.position.y = 0.42 + bob;
          ud.ring2.rotation.y = u.t * 2.2;
          var pulse = 1 + Math.sin(u.t * 5) * 0.08;
          ud.ring.scale.set(pulse, pulse, pulse);
          ud.badge.position.y = 1.12 + bob * 1.2;
          var gs = 3.3 * (1 + Math.sin(u.t * 4.5) * 0.09);
          ud.glow.scale.set(gs, gs, 1);
          if (Math.abs(u.x - p.x) < 26 && Math.abs(u.y - p.y) < 26) {
            SND.play('pickup');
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
        var pu = player.userData;
        pu.prop.rotation.z = state.time * 58;
        if (pu.disc) pu.disc.material.opacity = 0.42 + Math.sin(state.time * 24) * 0.06;
        var fk = pu.flameK || 1, fw = pu.flameW || 1;
        pu.flame.scale.set(fw, fk * (0.92 + Math.random() * 0.22), fw);
        var gs = (1.0 + ((pu.evo || 1) - 1) * 0.22) * (0.9 + Math.random() * 0.18);
        pu.flameGlow.scale.set(gs, gs, 1);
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
        weaponEl.textContent = wp.name + (state.evo > 1 ? ' · 진화' + state.evo : '');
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
        applyPlayerEvo(1, 'basic');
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
