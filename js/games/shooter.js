/* 동구 아케이드 — 게임 2: 동구 스카이 윙 (Three.js 입체 세로 스크롤 슈팅) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var THREE = window.THREE;
  var K = window.Kit3D;

  var W = 480, H = 640;
  var S = 0.05;                  // 논리 좌표 → 월드 배율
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
    desc: '입체 바다와 섬 위를 나는 전투기! 스테이지마다 등장하는 거대 보스를 격추하세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    guide:
      '<h2>게임 방법</h2>' +
      '<ul>' +
        '<li>전투기는 <strong>자동으로 연사</strong>합니다. 바다 위 적기 편대를 뚫고 보스를 격추하세요.</li>' +
        '<li><strong>P</strong>(파워)는 탄 수를 3단계까지 강화, <strong>S</strong>(실드)는 공격을 한 번 막아 주고, <strong>B</strong>(폭탄)는 필살기를 늘려 줍니다.</li>' +
        '<li><strong>필살기</strong>는 화면의 적탄을 모두 지우고 모든 적에게 큰 피해를 줍니다. 기체가 맞으면 목숨이 하나 줄어요.</li>' +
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
              '<div class="sh-meta"><span class="sh-label">파워</span><span class="sh-pips" id="sh-power">■□□</span></div>' +
              '<button class="btn accent sh-bomb" type="button" id="sh-bomb">💥 필살기 <span id="sh-bombn">2</span></button>' +
              '<div class="sh-meta"><span class="sh-label">실드</span><span class="sh-pips" id="sh-shield">OFF</span></div>' +
            '</div>' +
            '<p class="sh-hint">PC: <span class="kbd">←↑↓→</span>/<span class="kbd">WASD</span> 이동 · <span class="kbd">Space</span> 필살기 · 모바일: 게임 화면을 드래그해 이동</p>' +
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
      for (var c0 = 0; c0 < 10; c0++) {
        var cl = makeCloud();
        cl.position.set(rand(-18, 18), 10 + rnd() * 8, -28 + c0 * 6);
        cl.userData.spd = 1.6 + rnd() * 1.6;
        scene.add(cl);
        clouds.push(cl);
      }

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
      var fx = K.makeParticles(scene, { max: 260 });
      var rings = [];
      var bulletPool = { p: [], e: [] };

      function newState() {
        return {
          status: 'playing', time: 0,
          score: 0, best: storedBest,
          stage: 1, waveInStage: 0, wave: 0, phase: 'wave',
          lives: 3, bombs: 2, power: 1, shield: 0,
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
      function pBulletMesh() {
        var m = bulletPool.p.pop();
        if (m) { if (m.parent !== scene) scene.add(m); }
        else m = makePlayerBulletMesh();
        m.visible = true;
        m.scale.set(1, 1, 1);
        return m;
      }
      // 총구 섬광 (짧게 번쩍였다 사라짐)
      var muzzlePool = [];
      var muzzles = [];
      var muzzleGeo = K.sphereGeo(0.42, 10);
      var muzzleMat = new THREE.MeshBasicMaterial({ color: 0xffe66a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
      function spawnMuzzle(x, y) {
        var m = muzzlePool.pop();
        if (!m) { m = new THREE.Mesh(muzzleGeo, muzzleMat); scene.add(m); }
        m.visible = true;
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

      function firePlayer() {
        var p = state.player;
        var pw = state.power;
        var dmg = 1;
        var shots;
        if (pw <= 1) shots = [[0, 0]];
        else if (pw === 2) shots = [[-9, 0], [9, 0]];
        else shots = [[-13, -40], [0, 0], [13, 40]];
        for (var i = 0; i < shots.length; i++) {
          var m = pBulletMesh();
          m.position.set(wx(p.x + shots[i][0]), 2.6, wz(p.y - 12));
          m.rotation.y = 0;
          bullets.push({ mesh: m, x: p.x + shots[i][0], y: p.y - 12, vy: -760, vx: shots[i][1], dmg: dmg });
        }
        spawnMuzzle(p.x, p.y);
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

      /* ── 아이템 ───────────────────────────────── */
      function dropPowerup(x, y, kind) {
        var tex = K.letterTexture(kind, kind === 'P' ? '#ff4fd8' : kind === 'S' ? '#22c8ff' : '#ffb020');
        var m = new THREE.Mesh(K.boxGeo(0.95, 0.95, 0.95), [
          K.mat(0x2b1240, { rough: 0.6 }), K.mat(0x2b1240, { rough: 0.6 }),
          K.mat(0x2b1240, { rough: 0.6 }), K.mat(0x2b1240, { rough: 0.6 }),
          new THREE.MeshBasicMaterial({ map: tex, transparent: true }),
          new THREE.MeshBasicMaterial({ map: tex, transparent: true })
        ]);
        m.position.set(wx(x), 2.6, wz(y));
        scene.add(m);
        powerups.push({ mesh: m, x: x, y: y, vy: 62, kind: kind, t: rand(0, TAU) });
      }

      function dropRandom(x, y) {
        var r = Math.random();
        dropPowerup(x, y, r < 0.42 ? 'P' : r < 0.78 ? 'S' : 'B');
      }

      function applyPowerup(kind) {
        var p = state.player;
        if (kind === 'P') {
          if (state.power < 3) state.power++;
          else state.score += 300;
        } else if (kind === 'S') {
          state.shield = 1;
        } else {
          state.bombs++;
        }
        state.score += 50;
        boom(p.x, p.y, 0.7, [0x7df3ff]);
        updateHud(true);
      }

      function useBomb() {
        if (state.status !== 'playing' || state.bombs <= 0) return;
        state.bombs--;
        state.invuln = Math.max(state.invuln, 1.4);
        for (var i = ebullets.length - 1; i >= 0; i--) {
          scene.remove(ebullets[i].mesh); bulletPool.e.push(ebullets[i].mesh);
        }
        ebullets.length = 0;
        for (var j = 0; j < enemies.length; j++) {
          if (!enemies[j].dead) damageEnemy(enemies[j], 6);
        }
        if (state.boss && !state.boss.dead) damageBoss(14);
        for (var k = 0; k < 5; k++) boom(state.player.x + rand(-90, 90), state.player.y + rand(-120, 40), 1.2, [0x7df3ff]);
        banner('필살기!', 'bomb', 1.0);
        updateHud(true);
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

        // 자동 연사
        st.fireT -= dt;
        if (st.fireT <= 0) {
          st.fireT = state.power >= 3 ? 0.1 : 0.13;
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
        seaTex.offset.y -= dt * 0.09;
        seaTex.offset.x += dt * 0.012;
      }

      function updatePlayerBullets(dt) {
        for (var i = bullets.length - 1; i >= 0; i--) {
          var b = bullets[i];
          b.y += b.vy * dt;
          b.x += (b.vx || 0) * dt;
          b.mesh.position.set(wx(b.x), 2.6, wz(b.y));
          if (b.y < -30) { scene.remove(b.mesh); bulletPool.p.push(b.mesh); bullets.splice(i, 1); continue; }
          var hit = false;
          for (var j = 0; j < enemies.length; j++) {
            var e = enemies[j];
            if (e.dead) continue;
            if (Math.abs(e.x - b.x) < e.r && Math.abs(e.y - b.y) < e.r + 8) {
              damageEnemy(e, b.dmg);
              hit = true;
              break;
            }
          }
          if (!hit && state.boss && !state.boss.dead) {
            var bo = state.boss;
            if (Math.abs(bo.x - b.x) < 80 && Math.abs(bo.y - b.y) < 60) {
              damageBoss(b.dmg);
              hit = true;
            }
          }
          if (hit) { scene.remove(b.mesh); bulletPool.p.push(b.mesh); bullets.splice(i, 1); }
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
          var k = r.t / 0.5;
          if (k >= 1) { scene.remove(r.mesh); rings.splice(i, 1); continue; }
          r.mesh.scale.setScalar(1 + k * 5);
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
        // 카메라 살짝 따라가기
        var camX = wx(p.x) * 0.22;
        camera.position.x = K.lerp(camera.position.x, camX, 0.12);
        camera.lookAt(camX * 0.7, 0.6, -2);
      }

      function updateHud() {
        scoreEl.textContent = Arcade.fmtNumber(state.score);
        bestEl.textContent = Arcade.fmtNumber(Math.max(storedBest, state.score));
        var wl = state.phase === 'boss' ? 'BOSS' : state.phase === 'clear' ? 'CLEAR' : state.waveInStage + '/' + WAVES_PER_STAGE;
        stageEl.textContent = state.stage + '-' + wl;
        livesEl.textContent = String(Math.max(0, state.lives));
        powerEl.textContent = ['■□□', '■■□', '■■■'][Math.max(0, Math.min(2, state.power - 1))];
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
        for (var i = 0; i < bullets.length; i++) { scene.remove(bullets[i].mesh); bulletPool.p.push(bullets[i].mesh); }
        bullets.length = 0;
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
