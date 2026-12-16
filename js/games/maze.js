/* 동구 아케이드 — 게임 5: 총과 폭탄 미로탈출 3D (Three.js 쿼터뷰 입체 미로 · 보스전) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var THREE = window.THREE;
  var K = window.Kit3D;

  var COLS = 15, ROWS = 13;
  var CS = 2.2;                       // 셀 크기(월드 단위)
  var BEST_KEY = 'best_maze';
  var TAU = Math.PI * 2;
  var FLOOR = 0, STEEL = 1, BRICK = 2, EXIT = 3;
  var W = 480, H = 430;

  function rand(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function cx(c) { return (c - (COLS - 1) / 2) * CS; }
  function cz(r) { return (r - (ROWS - 1) / 2) * CS; }

  Arcade.register({
    id: 'maze',
    title: '총과 폭탄 미로탈출 3D',
    emoji: '🔫',
    theme: 'maze',
    tags: ['액션', '3D', '보스전'],
    desc: '입체 미로를 뚫고 나가라! 총과 폭탄으로 벽돌벽과 적을 부수고 스테이지 끝 보스를 쓰러뜨리세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    guide:
      '<h2>게임 방법</h2>' +
      '<ul>' +
        '<li><strong>3D 입체 미로</strong>를 누비며 🔑 열쇠를 찾아 출구로 탈출하세요. <strong>🔫 발사</strong>로 적을 쏘고, <strong>💣 폭탄</strong>으로 벽돌벽을 부술 수 있습니다.</li>' +
        '<li>폭탄은 설치 후 <strong>약 1.5초</strong> 뒤에 터집니다. 벽돌·적·보스에게 큰 피해를 주고, 옆 폭탄을 연쇄 폭발시킵니다.</li>' +
        '<li>출구 근처에 들어서면 <strong>보스전</strong>이 시작됩니다. 보스는 탄막을 뿌리고 부하를 소환하니, 벽을 엄폐물로 쓰세요.</li>' +
        '<li>보스를 쓰러뜨리면 <strong>BOSS DOWN!</strong> — 열쇠가 있으면 출구가 열립니다. 출구로 들어가면 <strong>STAGE CLEAR</strong>!</li>' +
        '<li>하트 3개. 적·탄·폭발에 닿으면 하나 줄고, 스테이지를 클리어하면 하나 회복합니다.</li>' +
        '<li>PC: <span class="kbd">←↑↓→</span>/<span class="kbd">WASD</span> 이동 · <span class="kbd">Space</span>/<span class="kbd">J</span> 발사 · <span class="kbd">B</span>/<span class="kbd">K</span> 폭탄. 모바일: D패드 + 발사/폭탄 버튼.</li>' +
      '</ul>' +
      '<p>점수는 최고 기록으로 내 브라우저에만 저장됩니다.</p>',

    mount: function (root) {
      if (!THREE || !K) {
        root.innerHTML = '<div class="doc"><h1>3D 그래픽을 불러오지 못했어요</h1><p>페이지를 새로고침해 주세요.</p></div>';
        return null;
      }

      root.innerHTML =
        '<div class="game-shell mz-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🔫 총과 폭탄 미로탈출 3D</h1>' +
              '<p class="sub">입체 미로를 뚫고 보스를 쓰러뜨려 탈출하라!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">점수</span><span class="val" id="mz-score">0</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="mz-best">0</span></div>' +
              '<div class="pill"><span class="lbl">스테이지</span><span class="val" id="mz-stage">1</span></div>' +
              '<div class="pill"><span class="lbl">하트</span><span class="val mz-hearts" id="mz-hearts">♥♥♥</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="mz-root">' +
            '<p class="mz-objective" id="mz-objective">🔑 열쇠를 찾아 출구로 가세요</p>' +
            '<div class="mz-stage-wrap">' +
              '<canvas class="mz-canvas" id="mz-canvas" role="img" aria-label="총과 폭탄 미로탈출 3D 게임 화면"></canvas>' +
              '<div class="mz-bossbar" id="mz-bossbar" hidden><span class="lbl">BOSS</span><div class="track"><i id="mz-bossfill"></i></div></div>' +
              '<div class="ac-banner" id="mz-banner" aria-live="polite"></div>' +
              '<div class="result-overlay" id="mz-overlay" role="dialog" aria-label="게임 결과">' +
                '<h3 id="mz-ovtitle">GAME OVER</h3>' +
                '<p id="mz-ovsub"></p>' +
                '<div class="new-record" id="mz-newrec" hidden>🏆 새 기록!</div>' +
                '<div class="big" id="mz-ovscore">0</div>' +
                '<div class="ov-actions"><button class="btn primary" type="button" id="mz-retry">다시 도전</button></div>' +
              '</div>' +
            '</div>' +
            '<div class="mz-controls">' +
              '<div class="pad-dpad" role="group" aria-label="이동 방향키">' +
                '<span></span><button class="pad-btn" type="button" data-k="up" aria-label="위로 이동">▲</button><span></span>' +
                '<button class="pad-btn" type="button" data-k="left" aria-label="왼쪽 이동">◀</button><span class="pad-mid"></span><button class="pad-btn" type="button" data-k="right" aria-label="오른쪽 이동">▶</button>' +
                '<span></span><button class="pad-btn" type="button" data-k="down" aria-label="아래로 이동">▼</button><span></span>' +
              '</div>' +
              '<div class="mz-actions">' +
                '<button class="btn accent mz-act" type="button" data-k="fire">🔫 발사</button>' +
                '<button class="btn mz-act" type="button" data-k="bomb">💣 폭탄</button>' +
              '</div>' +
            '</div>' +
            '<p class="mz-hint">PC: <span class="kbd">←↑↓→</span>/<span class="kbd">WASD</span> 이동 · <span class="kbd">Space</span>/<span class="kbd">J</span> 발사 · <span class="kbd">B</span>/<span class="kbd">K</span> 폭탄 · 모바일: D패드 + 버튼</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var canvas = $('mz-canvas');
      var wrap = canvas.parentNode;
      var overlay = $('mz-overlay');
      var ovTitle = $('mz-ovtitle');
      var ovSub = $('mz-ovsub');
      var ovScore = $('mz-ovscore');
      var ovNewRec = $('mz-newrec');
      var retryBtn = $('mz-retry');
      var scoreEl = $('mz-score');
      var bestEl = $('mz-best');
      var stageEl = $('mz-stage');
      var heartsEl = $('mz-hearts');
      var objectiveEl = $('mz-objective');
      var bossBar = $('mz-bossbar');
      var bossFill = $('mz-bossfill');
      var bannerEl = $('mz-banner');

      /* ── 씬 ───────────────────────────────────── */
      var renderer = K.makeRenderer(canvas, { maxDpr: 1.6 });
      renderer.setSize(W, H, false);
      var scene = new THREE.Scene();
      scene.background = new THREE.Color(0x0d1530);
      scene.fog = new THREE.Fog(0x0d1530, 30, 62);

      var camera = new THREE.PerspectiveCamera(44, W / H, 0.4, 200);
      camera.position.set(0, 17, 14);
      camera.lookAt(0, 0, -2);

      scene.add(new THREE.HemisphereLight(0xbcd4ff, 0x1a2036, 0.55));
      var keyLight = new THREE.DirectionalLight(0xfff0d0, 0.7);
      keyLight.position.set(-12, 22, 10);
      scene.add(keyLight);
      var cyan = new THREE.PointLight(0x4fd8ff, 0.45, 34);
      cyan.position.set(0, 12, 0);
      scene.add(cyan);

      /* 바닥 (체커 텍스처) */
      var floorTex = K.canvasTex(128, 128, function (g) {
        g.fillStyle = '#2a3550'; g.fillRect(0, 0, 128, 128);
        g.fillStyle = '#323f5f'; g.fillRect(0, 0, 64, 64); g.fillRect(64, 64, 64, 64);
        g.strokeStyle = 'rgba(140,180,255,.12)'; g.lineWidth = 2;
        g.strokeRect(0, 0, 128, 128);
      });
      floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
      floorTex.repeat.set(COLS, ROWS);
      var floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(COLS * CS, ROWS * CS),
        new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.9, metalness: 0.1 }));
      floorMesh.rotation.x = -Math.PI / 2;
      scene.add(floorMesh);
      var voidPlane = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), K.mat(0x070c18, { basic: true }));
      voidPlane.rotation.x = -Math.PI / 2;
      voidPlane.position.y = -0.35;
      scene.add(voidPlane);
      // 미로 바깥 어두운 석재 바닥 (빈 공간이 검게 보이지 않도록)
      var apronTex = K.canvasTex(64, 64, function (g) {
        g.fillStyle = '#1b2334'; g.fillRect(0, 0, 64, 64);
        g.strokeStyle = 'rgba(120,150,200,.10)'; g.lineWidth = 1.5; g.strokeRect(0, 0, 64, 64);
      });
      apronTex.wrapS = apronTex.wrapT = THREE.RepeatWrapping;
      apronTex.repeat.set(24, 22);
      var apron = new THREE.Mesh(new THREE.PlaneGeometry(COLS * CS + 30, ROWS * CS + 30),
        new THREE.MeshStandardMaterial({ map: apronTex, roughness: 1 }));
      apron.rotation.x = -Math.PI / 2;
      apron.position.y = -0.12;
      scene.add(apron);

      var wallsGroup = new THREE.Group();
      var propsGroup = new THREE.Group();
      scene.add(wallsGroup);
      scene.add(propsGroup);

      /* ── 맵 ───────────────────────────────────── */
      var grid = null;
      var wallMeshes = [];

      function tileAt(c, r) {
        if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return STEEL;
        return grid[r * COLS + c];
      }
      function solidAt(c, r) { return tileAt(c, r) !== FLOOR && tileAt(c, r) !== EXIT; }

      function generate(stage) {
        var g = new Uint8Array(COLS * ROWS);
        var c, r;
        for (c = 0; c < COLS; c++) { g[r0(0, c)] = STEEL; }
        for (r = 0; r < ROWS; r++) { g[r * COLS] = STEEL; g[r * COLS + COLS - 1] = STEEL; }
        for (c = 0; c < COLS; c++) { g[(ROWS - 1) * COLS + c] = STEEL; }
        function r0(rr, cc) { return rr * COLS + cc; }
        // 랜덤 벽돌 블록
        var brickChance = 0.36 + Math.min(0.18, stage * 0.04);
        for (r = 1; r < ROWS - 1; r++) {
          for (c = 1; c < COLS - 1; c++) {
            if (c % 2 === 0 && r % 2 === 0) continue;
            if (Math.random() < brickChance) g[r0(r, c)] = BRICK;
          }
        }
        // 시작 지점 주변 정리
        var startC = 1, startR = 1;
        [[1, 1], [2, 1], [1, 2], [2, 2], [1, 3], [3, 1]].forEach(function (p) {
          g[r0(p[1], p[0])] = FLOOR;
        });
        // 출구 · 보스방
        var exitC = COLS - 2, exitR = ROWS - 2;
        for (var dr = -2; dr <= 1; dr++) {
          for (var dc = -2; dc <= 1; dc++) {
            var cc2 = exitC + dc, rr2 = exitR + dr;
            if (cc2 > 0 && rr2 > 0 && cc2 < COLS - 1 && rr2 < ROWS - 1) g[r0(rr2, cc2)] = FLOOR;
          }
        }
        g[r0(exitR, exitC)] = EXIT;
        // 열쇠 위치
        var keyCandidates = [[COLS - 3, 1], [1, ROWS - 3], [COLS - 2, 3]];
        var kp = keyCandidates[Math.floor(Math.random() * keyCandidates.length)];
        g[r0(kp[1], kp[0])] = FLOOR;
        g[r0(kp[1] + (kp[1] === 1 ? 1 : -1), kp[0])] = FLOOR;
        // 연결성 확보 (미로가 막히지 않도록 랜덤 벽 일부 제거)
        grid = g;
        ensurePath(startC, startR, kp[0], kp[1]);
        ensurePath(startC, startR, exitC, exitR);
        ensurePath(kp[0], kp[1], exitC, exitR);
        return { startC: startC, startR: startR, exitC: exitC, exitR: exitR, keyC: kp[0], keyR: kp[1] };
      }

      function ensurePath(sc, sr, tc, tr) {
        var visited = new Uint8Array(COLS * ROWS);
        var queue = [[sc, sr]];
        visited[sr * COLS + sc] = 1;
        while (queue.length) {
          var cur = queue.shift();
          if (cur[0] === tc && cur[1] === tr) return true;
          var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
          for (var i = 0; i < dirs.length; i++) {
            var nc = cur[0] + dirs[i][0], nr = cur[1] + dirs[i][1];
            if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS) continue;
            if (visited[nr * COLS + nc]) continue;
            if (solidAt(nc, nr)) continue;
            visited[nr * COLS + nc] = 1;
            queue.push([nc, nr]);
          }
        }
        // 길이 없으면 직선으로 벽을 뚫어 길을 만든다
        var c = sc, r = sr;
        while (c !== tc) {
          c += Math.sign(tc - c);
          if (tileAt(c, r) === STEEL && !(c === 0 || r === 0 || c === COLS - 1 || r === ROWS - 1)) grid[r * COLS + c] = FLOOR;
          else if (tileAt(c, r) === BRICK) grid[r * COLS + c] = FLOOR;
        }
        while (r !== tr) {
          r += Math.sign(tr - r);
          if (tileAt(c, r) === BRICK) grid[r * COLS + c] = FLOOR;
        }
        return false;
      }

      var inst = null;   // { brickBody, brickCap, steelBody, steelCap, entries: {c,r->idx} }

      function buildWalls() {
        while (wallsGroup.children.length) wallsGroup.remove(wallsGroup.children[0]);
        wallMeshes = [];
        var brickM = K.mat(0x9c4a1c, { rough: 0.92 });
        var brickTop = K.mat(0xc4732c, { rough: 0.85 });
        var steelM = K.mat(0x4b5570, { metal: 0.65, rough: 0.4 });
        var steelTop = K.mat(0x77839e, { metal: 0.7, rough: 0.3 });

        var bricks = [], steels = [];
        for (var r = 0; r < ROWS; r++) {
          for (var c = 0; c < COLS; c++) {
            var t = grid[r * COLS + c];
            if (t === BRICK) bricks.push([c, r]);
            else if (t === STEEL) steels.push([c, r]);
          }
        }
        var m4 = new THREE.Matrix4();
        function makeInstanced(list, h, bodyM, capM, isBrick) {
          var body = new THREE.InstancedMesh(K.boxGeo(CS * 0.96, h, CS * 0.96), bodyM, Math.max(1, list.length));
          var cap = new THREE.InstancedMesh(K.boxGeo(CS * 0.99, 0.18, CS * 0.99), capM, Math.max(1, list.length));
          body.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          cap.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          for (var i = 0; i < list.length; i++) {
            var px = cx(list[i][0]), pz = cz(list[i][1]);
            m4.makeTranslation(px, h / 2, pz); body.setMatrixAt(i, m4);
            m4.makeTranslation(px, h + 0.05, pz); cap.setMatrixAt(i, m4);
            wallMeshes.push({ c: list[i][0], r: list[i][1], type: isBrick ? BRICK : STEEL, idx: i, brick: isBrick });
          }
          if (!list.length) { m4.makeScale(0, 0, 0); body.setMatrixAt(0, m4); cap.setMatrixAt(0, m4); }
          body.instanceMatrix.needsUpdate = true;
          cap.instanceMatrix.needsUpdate = true;
          wallsGroup.add(body);
          wallsGroup.add(cap);
          return { body: body, cap: cap };
        }
        inst = {
          brick: makeInstanced(bricks, 1.55, brickM, brickTop, true),
          steel: makeInstanced(steels, 2.3, steelM, steelTop, false)
        };
      }

      var hideM4 = new THREE.Matrix4().makeScale(0.0001, 0.0001, 0.0001);
      function removeWallAt(c, r) {
        for (var i = wallMeshes.length - 1; i >= 0; i--) {
          var w = wallMeshes[i];
          if (w.c === c && w.r === r) {
            var group = w.brick ? inst.brick : inst.steel;
            group.body.setMatrixAt(w.idx, hideM4);
            group.cap.setMatrixAt(w.idx, hideM4);
            group.body.instanceMatrix.needsUpdate = true;
            group.cap.instanceMatrix.needsUpdate = true;
            wallMeshes.splice(i, 1);
            break;
          }
        }
        grid[r * COLS + c] = FLOOR;
        fx.burst(cx(c), 0.8, cz(r), 0xd97706, 10, 5, { gravity: 6 });
      }

      /* ── 캐릭터 · 소품 ────────────────────────── */
      function makeHero() {
        var g = new THREE.Group();
        var suit = K.mat(0x22e3ff, { metal: 0.35, rough: 0.45 });
        var dark = K.mat(0x18324a, { rough: 0.6 });
        var body = new THREE.Mesh(K.boxGeo(1.0, 1.0, 0.7), suit);
        body.position.y = 0.95; g.add(body);
        var head = new THREE.Mesh(K.sphereGeo(0.38, 12), K.mat(0xffe0bd, { rough: 0.8 }));
        head.position.y = 1.7; g.add(head);
        var helmet = new THREE.Mesh(K.cylGeo(0.42, 0.44, 0.3, 10), dark);
        helmet.position.y = 1.9; g.add(helmet);
        var visor = new THREE.Mesh(K.boxGeo(0.62, 0.16, 0.1), K.mat(0x1b3f66, { metal: 0.6, rough: 0.2 }));
        visor.position.set(0, 1.7, 0.36); g.add(visor);
        var armL = new THREE.Mesh(K.boxGeo(0.22, 0.7, 0.22), suit);
        armL.position.set(-0.6, 0.95, 0); g.add(armL);
        var armR = armL.clone(); armR.position.x = 0.6; g.add(armR);
        var gun = new THREE.Mesh(K.boxGeo(0.24, 0.24, 1.1), K.mat(0x3c4a66, { metal: 0.7, rough: 0.3 }));
        gun.position.set(0.55, 0.95, 0.55); g.add(gun);
        var muzzle = new THREE.Mesh(K.sphereGeo(0.1, 8), K.mat(0x9fe8ff, { basic: true }));
        muzzle.position.set(0.55, 0.95, 1.14); g.add(muzzle);
        var legL = new THREE.Mesh(K.boxGeo(0.28, 0.55, 0.28), dark);
        legL.position.set(-0.24, 0.34, 0); g.add(legL);
        var legR = legL.clone(); legR.position.x = 0.24; g.add(legR);
        g.userData = { gun: gun, armL: armL, armR: armR };
        return g;
      }

      function makeSlime(color) {
        var g = new THREE.Group();
        var body = new THREE.Mesh(K.sphereGeo(0.55, 12), K.mat(color, { rough: 0.5, emissive: color, emi: 0.25 }));
        body.scale.set(1, 0.85, 1);
        body.position.y = 0.6; g.add(body);
        var eyeL = new THREE.Mesh(K.sphereGeo(0.09, 8), K.mat(0xffffff, { basic: true }));
        eyeL.position.set(-0.18, 0.72, 0.45); g.add(eyeL);
        var eyeR = eyeL.clone(); eyeR.position.x = 0.18; g.add(eyeR);
        var pupilL = new THREE.Mesh(K.sphereGeo(0.045, 6), K.mat(0x101820, { basic: true }));
        pupilL.position.set(-0.18, 0.72, 0.52); g.add(pupilL);
        var pupilR = pupilL.clone(); pupilR.position.x = 0.18; g.add(pupilR);
        g.userData = { body: body };
        return g;
      }

      function makeBossMesh(stage) {
        var g = new THREE.Group();
        var armor = K.mat(0x8c1c2c, { metal: 0.45, rough: 0.45 });
        var dark = K.mat(0x2b2b3a, { metal: 0.6, rough: 0.35 });
        var glow = K.mat(0xff4d6d, { basic: true });
        var core = new THREE.Mesh(K.boxGeo(2.6, 2.4, 2.2), armor);
        core.position.y = 1.5; g.add(core);
        var helm = new THREE.Mesh(K.cylGeo(1.3, 1.5, 0.9, 8), dark);
        helm.position.y = 3.0; g.add(helm);
        var eye = new THREE.Mesh(K.boxGeo(1.4, 0.28, 0.2), glow);
        eye.position.set(0, 2.55, 1.12); g.add(eye);
        var cannonL = new THREE.Mesh(K.cylGeo(0.3, 0.34, 1.5, 8), dark);
        cannonL.rotation.x = Math.PI / 2; cannonL.position.set(-1.45, 1.6, 0.9); g.add(cannonL);
        var cannonR = cannonL.clone(); cannonR.position.x = 1.45; g.add(cannonR);
        var legL = new THREE.Mesh(K.boxGeo(0.7, 1.0, 0.7), dark); legL.position.set(-0.7, 0.5, 0); g.add(legL);
        var legR = legL.clone(); legR.position.x = 0.7; g.add(legR);
        var hornL = new THREE.Mesh(K.coneGeo(0.22, 0.9, 6), armor);
        hornL.position.set(-0.9, 3.6, 0); hornL.rotation.z = 0.4; g.add(hornL);
        var hornR = hornL.clone(); hornR.position.x = 0.9; hornR.rotation.z = -0.4; g.add(hornR);
        g.scale.setScalar(0.95 + Math.min(0.3, stage * 0.05));
        g.userData = { eye: eye };
        return g;
      }

      function makeKeyMesh() {
        var g = new THREE.Group();
        var m = K.mat(0xffd54a, { metal: 0.7, rough: 0.25, emissive: 0x7a5a00, emi: 0.5 });
        var ring = new THREE.Mesh(K.geo('keyRing', function () { return new THREE.TorusGeometry(0.24, 0.07, 6, 14); }), m);
        ring.position.y = 0.9; g.add(ring);
        var shaft = new THREE.Mesh(K.boxGeo(0.1, 0.62, 0.1), m);
        shaft.position.y = 0.5; g.add(shaft);
        var tooth = new THREE.Mesh(K.boxGeo(0.26, 0.1, 0.1), m);
        tooth.position.set(0.12, 0.24, 0); g.add(tooth);
        return g;
      }

      function makeExitMesh() {
        var g = new THREE.Group();
        var arch = new THREE.Mesh(K.geo('exitArch', function () { return new THREE.TorusGeometry(0.8, 0.12, 6, 18, Math.PI); }), K.mat(0x34f5a5, { basic: true }));
        arch.position.y = 0.9; g.add(arch);
        var postL = new THREE.Mesh(K.boxGeo(0.18, 1.0, 0.18), K.mat(0x34f5a5, { basic: true }));
        postL.position.set(-0.8, 0.5, 0); g.add(postL);
        var postR = postL.clone(); postR.position.x = 0.8; g.add(postR);
        var glow = new THREE.Mesh(K.geo('exitGlow', function () { return new THREE.PlaneGeometry(1.5, 1.8); }),
          new THREE.MeshBasicMaterial({ color: 0x34f5a5, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
        glow.position.y = 0.9; g.add(glow);
        g.userData = { glow: glow, arch: arch };
        return g;
      }

      function makeBombMesh() {
        var g = new THREE.Group();
        var body = new THREE.Mesh(K.sphereGeo(0.42, 12), K.mat(0x1f2436, { metal: 0.3, rough: 0.5 }));
        body.position.y = 0.42; g.add(body);
        var band = new THREE.Mesh(K.geo('bombBand', function () { return new THREE.TorusGeometry(0.43, 0.06, 5, 12); }), K.mat(0xffc83d, { basic: true }));
        band.position.y = 0.42; band.rotation.x = Math.PI / 2; g.add(band);
        var fuse = new THREE.Mesh(K.cylGeo(0.05, 0.05, 0.28, 5), K.mat(0xc9a06a));
        fuse.position.y = 0.86; g.add(fuse);
        var spark = new THREE.Mesh(K.sphereGeo(0.09, 6), K.mat(0xffe27a, { basic: true }));
        spark.position.y = 1.02; g.add(spark);
        g.userData = { body: body, spark: spark };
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

      var hero = makeHero();
      scene.add(hero);
      var heroShadow = new THREE.Mesh(K.geo('mzShadow', function () { return new THREE.CircleGeometry(0.6, 14); }),
        new THREE.MeshBasicMaterial({ color: 0x05080f, transparent: true, opacity: 0.35, depthWrite: false }));
      heroShadow.rotation.x = -Math.PI / 2;
      scene.add(heroShadow);

      var fx = K.makeParticles(scene, { max: 260 });
      var exitMesh = null;
      var keyMesh = null;
      var bossMesh = null;
      var enemyMeshes = [];
      var bombMeshes = [];
      var bulletMeshes = [];

      function newState() {
        return {
          status: 'playing', time: 0,
          score: 0, best: storedBest,
          stage: 1, hearts: 3, invuln: 0,
          phase: 'explore', mapInfo: null,
          player: { x: 0, z: 0, dir: { x: 0, z: -1 }, fireCd: 0, bombCd: 0, walk: 0 },
          enemies: [], bullets: [], bombs: [],
          key: { got: false }, exitOpen: false,
          boss: null, bossTriggered: false, bossDefeated: false,
          banner: null, bannerT: 0, clearT: 0, shake: 0
        };
      }

      function banner(text, kind, dur) {
        state.banner = { text: text, kind: kind || '', dur: dur || 1.8 };
        state.bannerT = 0;
        bannerEl.textContent = text;
        bannerEl.className = 'ac-banner show ' + (kind || '');
      }
      function hideBanner() { bannerEl.className = 'ac-banner'; }

      function updateObjective() {
        if (state.bossDefeated && state.key.got) objectiveEl.textContent = '🚪 출구가 열렸습니다! 출구로 탈출하세요';
        else if (state.bossDefeated) objectiveEl.textContent = '🔑 보스를 쓰러뜨렸습니다! 열쇠를 찾아 출구로';
        else if (state.key.got) objectiveEl.textContent = '⚔️ 열쇠 획득! 보스방(출구)으로 가세요';
        else objectiveEl.textContent = '🔑 열쇠를 찾아 출구로 가세요';
      }

      function startStage(n) {
        state.stage = n;
        var info = generate(n);
        buildWalls();
        state.mapInfo = info;
        state.phase = 'explore';
        state.key = { got: false };
        state.exitOpen = false;
        state.boss = null;
        state.bossTriggered = false;
        state.bossDefeated = false;
        state.status = 'playing';
        state.clearT = 0;
        state.invuln = 1.0;
        state.hearts = Math.min(3, state.hearts + (n > 1 ? 1 : 0));
        state.player.x = cx(info.startC);
        state.player.z = cz(info.startR);
        state.player.dir = { x: 0, z: -1 };

        // 기존 오브젝트 정리
        enemyMeshes.forEach(function (m) { scene.remove(m); });
        enemyMeshes = [];
        state.enemies = [];
        bombMeshes.forEach(function (b) { scene.remove(b.mesh); });
        bombMeshes = [];
        state.bombs = [];
        bulletMeshes.forEach(function (b) { scene.remove(b.mesh); });
        bulletMeshes = [];
        state.bullets = [];
        if (bossMesh) { scene.remove(bossMesh); bossMesh = null; }
        if (exitMesh) { scene.remove(exitMesh); exitMesh = null; }
        if (keyMesh) { scene.remove(keyMesh); keyMesh = null; }

        // 출구 · 열쇠
        exitMesh = makeExitMesh();
        exitMesh.position.set(cx(info.exitC), 0, cz(info.exitR));
        scene.add(exitMesh);
        keyMesh = makeKeyMesh();
        keyMesh.position.set(cx(info.keyC), 0, cz(info.keyR));
        scene.add(keyMesh);

        // 적 배치
        var count = 3 + n;
        var tries = 0;
        while (state.enemies.length < count && tries++ < 300) {
          var c = 1 + Math.floor(Math.random() * (COLS - 2));
          var r = 1 + Math.floor(Math.random() * (ROWS - 2));
          if (tileAt(c, r) !== FLOOR) continue;
          if (Math.abs(c - info.startC) + Math.abs(r - info.startR) < 4) continue;
          if (Math.abs(c - info.exitC) + Math.abs(r - info.exitR) < 3) continue;
          var m = makeSlime(n % 2 ? 0x22c55e : 0xa65cf0);
          m.position.set(cx(c), 0, cz(r));
          scene.add(m);
          enemyMeshes.push(m);
          state.enemies.push({
            mesh: m, x: cx(c), z: cz(r), hp: 2 + Math.floor(n / 2),
            speed: 1.7 + n * 0.15, t: rand(0, 6), hit: 0
          });
        }
        bossBar.hidden = true;
        updateObjective();
        banner('STAGE ' + n, 'stage', 1.9);
        updateHud();
      }

      function gameOver(reason) {
        state.status = 'over';
        var isNew = state.score > state.best;
        if (isNew) { state.best = state.score; storedBest = state.score; Arcade.storage.set(BEST_KEY, state.score); }
        ovTitle.textContent = 'GAME OVER';
        ovSub.textContent = reason || ('스테이지 ' + state.stage + '에서 쓰러졌습니다');
        ovScore.textContent = Arcade.fmtNumber(state.score) + '점';
        ovNewRec.hidden = !isNew;
        overlay.classList.add('show');
      }

      function stageClear() {
        state.phase = 'clear';
        state.status = 'clear';
        state.clearT = 0;
        state.score += 400 * state.stage;
        banner('STAGE ' + state.stage + ' CLEAR!', 'clear', 2.6);
        bossBar.hidden = true;
      }

      function openExit() {
        if (state.exitOpen) return;
        state.exitOpen = true;
        state.score += 300;
        banner('출구 개방!', 'clear', 1.6);
        updateObjective();
      }

      function pickKey() {
        state.key.got = true;
        state.score += 200;
        banner('🔑 열쇠 획득! +200', 'pick', 1.1);
        if (keyMesh) { scene.remove(keyMesh); keyMesh = null; }
        fx.burst(state.player.x, 1.0, state.player.z, 0xffd54a, 14, 5, { gravity: 2 });
        if (state.bossDefeated) openExit();
        updateObjective();
      }

      function startBoss() {
        state.bossTriggered = true;
        state.phase = 'boss';
        var info = state.mapInfo;
        bossMesh = makeBossMesh(state.stage);
        bossMesh.position.set(cx(info.exitC), 0, cz(info.exitR) - CS * 1.2);
        scene.add(bossMesh);
        var hp = 16 + (state.stage - 1) * 10;
        state.boss = {
          mesh: bossMesh, x: bossMesh.position.x, z: bossMesh.position.z,
          hp: hp, maxHp: hp, t: 0, fireT: 1.6, minionT: 6, hit: 0, dead: false
        };
        bossBar.hidden = false;
        bossFill.style.width = '100%';
        banner('WARNING!! BOSS', 'boss', 2.2);
        updateObjective();
      }

      function bossDie() {
        if (!state.boss || state.boss.dead) return;
        state.boss.dead = true;
        state.bossDefeated = true;
        state.score += 800 * state.stage;
        for (var i = 0; i < 5; i++) {
          fx.burst(state.boss.x + rand(-1, 1), 1.4, state.boss.z + rand(-1, 1), i % 2 ? 0xffc83d : 0xff4d6d, 12, 6, { gravity: 4 });
        }
        if (bossMesh) scene.remove(bossMesh);
        bossMesh = null;
        state.boss = null;
        state.phase = 'explore';
        bossBar.hidden = true;
        banner('BOSS DOWN!', 'clear', 2.0);
        if (state.key.got) openExit();
        updateObjective();
      }

      function hurtPlayer() {
        if (state.invuln > 0 || state.status !== 'playing') return;
        state.hearts--;
        state.invuln = 1.7;
        state.shake = 0.9;
        fx.burst(state.player.x, 1.1, state.player.z, 0xff4d6d, 12, 5);
        if (state.hearts <= 0) gameOver();
        updateHud();
      }

      /* ── 미로 충돌 ────────────────────────────── */
      function circleHitsWall(x, z, rad) {
        var c0 = Math.floor((x + (COLS / 2) * CS) / CS);
        var r0 = Math.floor((z + (ROWS / 2) * CS) / CS);
        for (var dr = -1; dr <= 1; dr++) {
          for (var dc = -1; dc <= 1; dc++) {
            var c = c0 + dc, r = r0 + dr;
            if (!solidAt(c, r)) continue;
            var wx = cx(c), wz = cz(r);
            var hx = CS * 0.48 + rad, hz = CS * 0.48 + rad;
            if (Math.abs(x - wx) < hx && Math.abs(z - wz) < hz) return true;
          }
        }
        return false;
      }

      function moveEntity(e, dx, dz, rad) {
        if (dx) {
          var nx = e.x + dx;
          if (!circleHitsWall(nx, e.z, rad)) e.x = nx;
        }
        if (dz) {
          var nz = e.z + dz;
          if (!circleHitsWall(e.x, nz, rad)) e.z = nz;
        }
      }

      /* ── 발사 · 폭탄 ──────────────────────────── */
      function fireBullet() {
        var p = state.player;
        var dx = p.dir.x, dz = p.dir.z;
        if (!dx && !dz) dz = -1;
        var m = new THREE.Mesh(K.sphereGeo(0.16, 8), K.mat(0x9fe8ff, { basic: true }));
        m.position.set(p.x + dx * 0.8, 1.0, p.z + dz * 0.8);
        scene.add(m);
        bulletMeshes.push(m);
        state.bullets.push({ mesh: m, x: p.x + dx * 0.8, z: p.z + dz * 0.8, vx: dx * 15, vz: dz * 15, life: 0.85 });
      }

      function placeBomb() {
        var p = state.player;
        if (p.bombCd > 0 || state.bombs.length >= 2) return;
        var c = Math.floor((p.x + ((COLS - 1) / 2) * CS) / CS + 0.5);
        var r = Math.floor((p.z + ((ROWS - 1) / 2) * CS) / CS + 0.5);
        for (var i = 0; i < state.bombs.length; i++) {
          if (state.bombs[i].c === c && state.bombs[i].r === r) return;
        }
        var m = makeBombMesh();
        m.position.set(cx(c), 0, cz(r));
        scene.add(m);
        bombMeshes.push(m);
        state.bombs.push({ mesh: m, c: c, r: r, fuse: 1.5 });
        p.bombCd = 0.35;
      }

      function explodeBomb(b) {
        var c = b.c, r = b.r;
        scene.remove(b.mesh);
        var idx = bombMeshes.indexOf(b.mesh);
        if (idx >= 0) bombMeshes.splice(idx, 1);
        fx.burst(cx(c), 1.0, cz(r), 0xffc83d, 16, 7, { gravity: 2 });
        fx.burst(cx(c), 1.0, cz(r), 0xff6a3d, 12, 6, { gravity: 2 });
        // 폭발 범위: 자기 칸 + 상하좌우 2칸
        var affected = [[c, r]];
        var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        for (var d = 0; d < dirs.length; d++) {
          for (var step = 1; step <= 2; step++) {
            var nc = c + dirs[d][0] * step, nr = r + dirs[d][1] * step;
            if (tileAt(nc, nr) === STEEL) break;
            if (tileAt(nc, nr) === BRICK) { affected.push([nc, nr]); break; }
            affected.push([nc, nr]);
          }
        }
        for (var a = 0; a < affected.length; a++) {
          var ac2 = affected[a][0], ar = affected[a][1];
          if (tileAt(ac2, ar) === BRICK) {
            removeWallAt(ac2, ar);
            state.score += 20;
          }
          var wx = cx(ac2), wz = cz(ar);
          // 적 피해
          for (var e = state.enemies.length - 1; e >= 0; e--) {
            var en = state.enemies[e];
            if (Math.hypot(en.x - wx, en.z - wz) < CS * 0.9) damageEnemy(en, 3);
          }
          // 보스 피해
          if (state.boss && !state.boss.dead && Math.hypot(state.boss.x - wx, state.boss.z - wz) < CS * 1.2) damageBoss(3);
          // 다른 폭탄 연쇄
          for (var ob = 0; ob < state.bombs.length; ob++) {
            var other = state.bombs[ob];
            if (other !== b && other.c === ac2 && other.r === ar) other.fuse = Math.min(other.fuse, 0.12);
          }
          // 플레이어 피해
          if (Math.hypot(state.player.x - wx, state.player.z - wz) < CS * 0.85) hurtPlayer();
        }
      }

      function damageEnemy(en, dmg) {
        en.hp -= dmg;
        en.hit = 0.15;
        if (en.hp <= 0) {
          state.score += 150;
          fx.burst(en.x, 0.8, en.z, 0x9fe8ff, 12, 5);
          scene.remove(en.mesh);
          var i = enemyMeshes.indexOf(en.mesh);
          if (i >= 0) enemyMeshes.splice(i, 1);
          var j = state.enemies.indexOf(en);
          if (j >= 0) state.enemies.splice(j, 1);
        }
      }

      function damageBoss(dmg) {
        var b = state.boss;
        if (!b || b.dead) return;
        b.hp -= dmg;
        b.hit = 0.15;
        bossFill.style.width = Math.max(0, (b.hp / b.maxHp) * 100) + '%';
        if (b.hp <= 0) bossDie();
      }

      /* ── 입력 ─────────────────────────────────── */
      var keyMap = {
        ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
        ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
        Space: 'fire', KeyJ: 'fire', KeyB: 'bomb', KeyK: 'bomb'
      };
      function onKeyDown(e) {
        var k = keyMap[e.code];
        if (!k) return;
        e.preventDefault();
        if (k === 'fire') { if (!e.repeat) fireBullet(); return; }
        if (k === 'bomb') { if (!e.repeat) placeBomb(); return; }
        keys[k] = true;
      }
      function onKeyUp(e) {
        var k = keyMap[e.code];
        if (k && k !== 'fire' && k !== 'bomb') keys[k] = false;
      }
      window.addEventListener('keydown', onKeyDown, { signal: ac.signal });
      window.addEventListener('keyup', onKeyUp, { signal: ac.signal });
      window.addEventListener('blur', function () { keys.left = keys.right = keys.up = keys.down = false; }, { signal: ac.signal });

      root.querySelectorAll('[data-k]').forEach(function (btn) {
        var k = btn.getAttribute('data-k');
        if (k === 'fire' || k === 'bomb') {
          btn.addEventListener('pointerdown', function (e) {
            e.preventDefault();
            if (k === 'fire') fireBullet(); else placeBomb();
          }, { signal: ac.signal });
        } else {
          btn.addEventListener('pointerdown', function (e) { e.preventDefault(); keys[k] = true; }, { signal: ac.signal });
          var off = function () { keys[k] = false; };
          btn.addEventListener('pointerup', off, { signal: ac.signal });
          btn.addEventListener('pointerleave', off, { signal: ac.signal });
          btn.addEventListener('pointercancel', off, { signal: ac.signal });
        }
        btn.addEventListener('contextmenu', function (e) { e.preventDefault(); }, { signal: ac.signal });
      });
      retryBtn.addEventListener('click', function () { restart(); retryBtn.blur(); }, { signal: ac.signal });

      /* ── 업데이트 ─────────────────────────────── */
      function update(dt) {
        var p = state.player;
        if (state.invuln > 0) state.invuln -= dt;
        if (p.fireCd > 0) p.fireCd -= dt;
        if (p.bombCd > 0) p.bombCd -= dt;
        if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2);

        var ax = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        var az = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
        if (ax || az) {
          var len = Math.sqrt(ax * ax + az * az) || 1;
          var nx = ax / len, nz = az / len;
          p.dir.x = nx; p.dir.z = nz;
          moveEntity(p, nx * 6.4 * dt, nz * 6.4 * dt, 0.6);
          p.walk += dt * 9;
        } else p.walk = 0;

        // 열쇠
        if (!state.key.got && keyMesh && Math.hypot(p.x - keyMesh.position.x, p.z - keyMesh.position.z) < 1.1) pickKey();
        // 출구
        if (state.exitOpen && Math.hypot(p.x - exitMesh.position.x, p.z - exitMesh.position.z) < 1.2) {
          stageClear();
          return;
        }
        // 보스 트리거
        var info = state.mapInfo;
        if (!state.bossTriggered && Math.hypot(p.x - cx(info.exitC), p.z - cz(info.exitR)) < CS * 3.2) {
          startBoss();
        }

        // 적
        for (var i = state.enemies.length - 1; i >= 0; i--) {
          var en = state.enemies[i];
          en.t += dt;
          if (en.hit > 0) en.hit -= dt;
          var dx = p.x - en.x, dz = p.z - en.z;
          var d = Math.hypot(dx, dz) || 1;
          if (d < 9) {
            moveEntity(en, (dx / d) * en.speed * dt, (dz / d) * en.speed * dt, 0.55);
          } else {
            moveEntity(en, Math.sin(en.t) * en.speed * 0.6 * dt, Math.cos(en.t * 0.8) * en.speed * 0.6 * dt, 0.55);
          }
          en.mesh.position.set(en.x, Math.abs(Math.sin(en.t * 5)) * 0.14, en.z);
          en.mesh.userData.body.material = en.hit > 0 ? K.mat(0xffffff, { rough: 0.5 }) : K.mat(en.t % 2 > 1 ? 0x22c55e : 0x22c55e, { rough: 0.5, emissive: 0x22c55e, emi: 0.25 });
          if (Math.hypot(p.x - en.x, p.z - en.z) < 1.05) hurtPlayer();
        }

        // 탄
        for (var b = state.bullets.length - 1; b >= 0; b--) {
          var bu = state.bullets[b];
          bu.life -= dt;
          var steps = 3;
          var hitSomething = false;
          for (var s = 0; s < steps; s++) {
            bu.x += (bu.vx / steps) * dt;
            bu.z += (bu.vz / steps) * dt;
            var cc = Math.floor((bu.x + (COLS / 2) * CS) / CS);
            var rr = Math.floor((bu.z + (ROWS / 2) * CS) / CS);
            if (solidAt(cc, rr)) { hitSomething = true; break; }
            for (var e2 = 0; e2 < state.enemies.length; e2++) {
              var en2 = state.enemies[e2];
              if (Math.hypot(en2.x - bu.x, en2.z - bu.z) < 0.75) { damageEnemy(en2, 1); hitSomething = true; break; }
            }
            if (hitSomething) break;
            if (state.boss && !state.boss.dead && Math.hypot(state.boss.x - bu.x, state.boss.z - bu.z) < 1.5) { damageBoss(1); hitSomething = true; break; }
          }
          bu.mesh.position.set(bu.x, 1.0, bu.z);
          if (hitSomething || bu.life <= 0) {
            fx.burst(bu.x, 1.0, bu.z, 0x9fe8ff, 4, 3);
            scene.remove(bu.mesh);
            var bi = bulletMeshes.indexOf(bu.mesh);
            if (bi >= 0) bulletMeshes.splice(bi, 1);
            state.bullets.splice(b, 1);
          }
        }

        // 폭탄
        for (var bo = state.bombs.length - 1; bo >= 0; bo--) {
          var bomb = state.bombs[bo];
          bomb.fuse -= dt;
          bomb.mesh.userData.body.scale.setScalar(1 + (1.5 - bomb.fuse) * 0.16);
          bomb.mesh.userData.spark.visible = Math.floor(state.time * 12) % 2 === 0;
          if (bomb.fuse <= 0) {
            state.bombs.splice(bo, 1);
            explodeBomb(bomb);
          }
        }

        // 보스
        var bs = state.boss;
        if (bs && !bs.dead) {
          bs.t += dt;
          if (bs.hit > 0) bs.hit -= dt;
          var bdx = p.x - bs.x, bdz = p.z - bs.z;
          var bd = Math.hypot(bdx, bdz) || 1;
          if (bd > 2.4) {
            moveEntity(bs, (bdx / bd) * 1.5 * dt, (bdz / bd) * 1.5 * dt, 1.1);
          }
          bs.mesh.position.set(bs.x, Math.sin(bs.t * 2) * 0.06, bs.z);
          bs.mesh.rotation.y = Math.atan2(bdx, bdz);
          bs.mesh.userData.eye.material = bs.hit > 0 ? K.mat(0xffffff, { basic: true }) : K.mat(0xff4d6d, { basic: true });
          bs.fireT -= dt;
          if (bs.fireT <= 0) {
            bs.fireT = Math.max(1.1, 2.1 - state.stage * 0.1);
            var n = 6 + state.stage;
            for (var a = 0; a < n; a++) {
              var ang = (a / n) * TAU + bs.t;
              var vm = new THREE.Mesh(K.sphereGeo(0.18, 8), K.mat(0xff6ad5, { basic: true }));
              vm.position.set(bs.x, 1.4, bs.z);
              scene.add(vm);
              bulletMeshes.push(vm);
              state.bullets.push({ mesh: vm, enemy: true, x: bs.x, z: bs.z, vx: Math.sin(ang) * 5.5, vz: Math.cos(ang) * 5.5, life: 2.4 });
            }
          }
          if (bs.hp / bs.maxHp < 0.5) {
            bs.minionT -= dt;
            if (bs.minionT <= 0) {
              bs.minionT = 5.5;
              for (var k = 0; k < 2; k++) {
                var mm = makeSlime(0xff4d6d);
                var mx = bs.x + (k ? 1.6 : -1.6), mz = bs.z + 1.2;
                mm.position.set(mx, 0, mz);
                scene.add(mm);
                enemyMeshes.push(mm);
                state.enemies.push({ mesh: mm, x: mx, z: mz, hp: 1, speed: 2.2, t: 0, hit: 0 });
              }
            }
          }
          if (Math.hypot(p.x - bs.x, p.z - bs.z) < 1.9) hurtPlayer();
        }

        // 적 탄 (보스 탄) 충돌
        for (var eb = state.bullets.length - 1; eb >= 0; eb--) {
          var ebu = state.bullets[eb];
          if (!ebu.enemy) continue;
          var hitWall = solidAt(Math.floor((ebu.x + (COLS / 2) * CS) / CS), Math.floor((ebu.z + (ROWS / 2) * CS) / CS));
          if (hitWall || ebu.life <= 0) {
            scene.remove(ebu.mesh);
            var ei = bulletMeshes.indexOf(ebu.mesh);
            if (ei >= 0) bulletMeshes.splice(ei, 1);
            state.bullets.splice(eb, 1);
            continue;
          }
          if (Math.hypot(p.x - ebu.x, p.z - ebu.z) < 0.8) {
            hurtPlayer();
            scene.remove(ebu.mesh);
            var ei2 = bulletMeshes.indexOf(ebu.mesh);
            if (ei2 >= 0) bulletMeshes.splice(ei2, 1);
            state.bullets.splice(eb, 1);
          }
        }
      }

      function poseHero(dt) {
        var p = state.player;
        hero.position.set(p.x, 0, p.z);
        hero.rotation.y = Math.atan2(p.dir.x, p.dir.z);
        hero.visible = !(state.invuln > 0 && Math.floor(state.time * 14) % 2 === 0);
        var bob = Math.abs(Math.sin(p.walk)) * 0.12;
        hero.position.y = bob;
        heroShadow.position.set(p.x, 0.02, p.z);
        // 카메라 (쿼터뷰 추적 · 미로 밖으로 나가지 않게 제한)
        var halfX = (COLS - 1) / 2 * CS, halfZ = (ROWS - 1) / 2 * CS;
        var tx = clamp(p.x, -halfX + 5.6, halfX - 5.6);
        var tz = clamp(p.z + 3.0, -halfZ + 10.5, halfZ - 4.0);
        var shake = state.shake > 0 ? state.shake : 0;
        camera.position.set(
          tx + Math.sin(state.time * 0.2) * 0.25 + (Math.random() - 0.5) * shake,
          18.5 + (Math.random() - 0.5) * shake,
          tz + 10.5
        );
        camera.lookAt(tx, 0.2, tz - 2.0);
        cyan.position.set(p.x, 8, p.z);
        if (exitMesh) exitMesh.userData.glow.material.opacity = state.exitOpen ? 0.3 + 0.12 * Math.sin(state.time * 5) : 0.1;
        if (keyMesh) {
          keyMesh.rotation.y += dt * 2;
          keyMesh.position.y = Math.sin(state.time * 2.4) * 0.16;
        }
        fx.update(dt);
      }

      function updateHud() {
        scoreEl.textContent = Arcade.fmtNumber(state.score);
        bestEl.textContent = Arcade.fmtNumber(Math.max(storedBest, state.score));
        stageEl.textContent = String(state.stage);
        heartsEl.textContent = K.heartStr(Math.max(0, state.hearts));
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
        poseHero(dt);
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
