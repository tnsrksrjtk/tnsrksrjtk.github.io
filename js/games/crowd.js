/* 동구 아케이드 — 게임 10: 왕좌 러너 (탑 로드 스타일 군단 러너) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var THREE = window.THREE;
  var K = window.Kit3D;

  var W = 640, H = 440;
  var BEST_KEY = 'best_crowd';
  var MAX_UNITS = 96;      // 화면에 그리는 병사 수 상한 (실제 병력은 배지로 표시)
  var COLS = 10;
  var ROAD_W = 15;
  var LIMIT = 5.2;
  var FAR = 170;
  var TAU = Math.PI * 2;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rand(a, b) { return a + Math.random() * (b - a); }

  /* ── 캔버스 텍스처 ─────────────────────────── */
  var texCache = Object.create(null);

  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y);
    g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r);
    g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r);
    g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  }

  function gateTexture(label, positive) {
    var key = 'g' + label + (positive ? 'p' : 'n');
    if (texCache[key]) return texCache[key];
    var tex = K.canvasTex(256, 128, function (g) {
      g.clearRect(0, 0, 256, 128);
      g.fillStyle = positive ? 'rgba(28,96,220,.94)' : 'rgba(196,32,48,.94)';
      roundRect(g, 8, 8, 240, 112, 24); g.fill();
      g.lineWidth = 9; g.strokeStyle = '#ffffff'; g.stroke();
      g.fillStyle = '#ffffff';
      g.font = '900 70px ui-monospace, "DejaVu Sans Mono", monospace';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(label, 128, 70);
    });
    texCache[key] = tex;
    return tex;
  }

  function makeBadgeTexture() {
    var cv = document.createElement('canvas');
    cv.width = 256; cv.height = 104;
    var ctx = cv.getContext('2d');
    var tex = new THREE.CanvasTexture(cv);
    tex.encoding = THREE.sRGBEncoding;
    function draw(count) {
      ctx.clearRect(0, 0, 256, 104);
      ctx.fillStyle = 'rgba(14,22,66,.88)';
      roundRect(ctx, 6, 8, 244, 88, 40); ctx.fill();
      ctx.lineWidth = 7; ctx.strokeStyle = '#ffe27a'; ctx.stroke();
      ctx.fillStyle = '#ffffff';
      var size = count >= 100 ? 44 : 62;
      ctx.font = '900 ' + size + 'px ui-monospace, "DejaVu Sans Mono", monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(count), 128, 56);
      tex.needsUpdate = true;
    }
    draw(12);
    return { texture: tex, draw: draw };
  }

  function stoneTexture() {
    if (texCache.stone) return texCache.stone;
    var tex = K.canvasTex(128, 128, function (g) {
      g.fillStyle = '#8b8270'; g.fillRect(0, 0, 128, 128);
      var cols = ['#9b927e', '#857c69', '#a49b87', '#7d7462', '#918875'];
      for (var y = 0; y < 4; y++) {
        for (var x = 0; x < 4; x++) {
          g.fillStyle = cols[(x * 3 + y * 5) % cols.length];
          g.fillRect(x * 32 + 1, y * 32 + 1, 30, 30);
          g.fillStyle = 'rgba(255,255,255,.07)';
          g.fillRect(x * 32 + 1, y * 32 + 1, 30, 6);
        }
      }
    });
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 60);
    texCache.stone = tex;
    return tex;
  }

  function shadowTexture() {
    if (texCache.shadow) return texCache.shadow;
    var tex = K.canvasTex(64, 64, function (g) {
      var gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
      gr.addColorStop(0, 'rgba(0,0,0,.75)');
      gr.addColorStop(0.6, 'rgba(0,0,0,.35)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    });
    texCache.shadow = tex;
    return tex;
  }

  function hpSprite(hp) {
    var cv = document.createElement('canvas');
    cv.width = 128; cv.height = 64;
    var ctx = cv.getContext('2d');
    function draw(v) {
      ctx.clearRect(0, 0, 128, 64);
      ctx.fillStyle = 'rgba(12,18,58,.9)';
      roundRect(ctx, 8, 8, 112, 48, 16); ctx.fill();
      ctx.lineWidth = 5; ctx.strokeStyle = '#ffffff'; ctx.stroke();
      ctx.fillStyle = '#ffe27a';
      ctx.font = '900 34px ui-monospace, "DejaVu Sans Mono", monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(v), 64, 33);
    }
    draw(hp);
    var tex = new THREE.CanvasTexture(cv);
    tex.encoding = THREE.sRGBEncoding;
    var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    sp.scale.set(1.5, 0.75, 1);
    sp.userData.set = function (v) { draw(v); tex.needsUpdate = true; };
    return sp;
  }

  /* ── 게임 등록 ─────────────────────────────── */
  Arcade.register({
    id: 'crowd',
    title: '왕좌 러너',
    emoji: '👑',
    theme: 'crowd',
    tags: ['군단', '러너'],
    desc: '중세 초원길을 군단과 함께 질주! 움직이는 문·불화살·연사 버프·TNT 통을 활용해 적 군단과 보스를 돌파하고 업그레이드 카드를 고르세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '명'; },
    guide:
      '<h2>게임 방법</h2>' +
      '<ul>' +
        '<li>푸른 갑옷 군단이 <strong>앞으로 자동으로 달립니다</strong>. <strong>◀ ▶</strong> 또는 화면 드래그로 좌우를 움직여 문과 장애물을 고르세요.</li>' +
        '<li><strong>파란 문(+5 · +15 · ×2)</strong>을 통과하면 병력이 늘고, <strong>빨간 문(−10 · ÷2)</strong>을 통과하면 줄어듭니다. 둘 중 하나만 고를 수 있으니 숫자를 잘 보세요.</li>' +
        '<li>궁수들이 <strong>자동으로 화살을 쏩니다</strong>. 숫자 HP가 붙은 <strong>나무통</strong>을 부수면 안에서 지원군이 합류합니다.</li>' +
        '<li><strong>움직이는 문</strong>은 좌우로 왕복하니 타이밍을 노려 통과하세요. <strong>가시 함정 · 회전 톱날 · 움직이는 장애물 · 적 바리케이드</strong>에 부딪히면 병사를 잃습니다.</li>' +
        '<li>🔴 <strong>TNT 통</strong>을 사격으로 터뜨리면 주변 적 부대·나무통·장애물까지 연쇄 폭발로 한꺼번에 정리합니다.</li>' +
        '<li>특수 아이템 통을 부수면 <strong>🔥 불화살</strong>(강력한 화염 화살), <strong>⚡ 연사 버프</strong>(발사 속도·발수 증가), <strong>🛡️ 거인 병사</strong>(병력 합류 + 피해 반감)를 얻습니다.</li>' +
        '<li>스테이지 끝에는 <strong>거대 보스</strong>가 기다립니다. 병력이 많을수록 한 번에 더 세게 때려 돌파합니다. <strong>STAGE CLEAR</strong> 후에는 <strong>3종 업그레이드 카드</strong> 중 하나를 골라 다음 스테이지에 적용하세요.</li>' +
        '<li>병력이 0명이 되면 패배! 최고 기록은 <strong>한 번에 이끈 최대 병력 수</strong>로 내 브라우저에만 저장됩니다.</li>' +
        '<li>PC: <span class="kbd">←</span><span class="kbd">→</span> 또는 <span class="kbd">A</span><span class="kbd">D</span> 이동. 모바일: 아래 버튼 또는 좌우 드래그.</li>' +
      '</ul>' +
      '<p>병력 배지는 군단 머리 위에 크게 표시됩니다. 100명을 넘기면 배지는 99로 줄여 보여주지만 실제 병력은 계속 늘어납니다.</p>',

    mount: function (root) {
      if (!THREE || !K) {
        root.innerHTML = '<div class="doc"><h1>그래픽을 불러오지 못했어요</h1><p>페이지를 새로고침해 주세요.</p></div>';
        return null;
      }

      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>👑 왕좌 러너</h1>' +
              '<p class="sub">군단을 불리고 적을 돌파해 왕좌로! 탑 로드 스타일 군단 러너</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">병력</span><span class="val" id="cw-count">12</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="cw-best">0</span></div>' +
              '<div class="pill"><span class="lbl">스테이지</span><span class="val" id="cw-stage">1</span></div>' +
              '<div class="pill"><span class="lbl">거리</span><span class="val" id="cw-dist">0/420m</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="cw-root">' +
            '<div class="cw-stage-wrap">' +
              '<canvas class="cw-canvas" id="cw-canvas" role="img" aria-label="왕좌 러너 게임 화면"></canvas>' +
              '<div class="cw-bossbar" id="cw-bossbar" hidden>' +
                '<span class="lbl">BOSS</span>' +
                '<div class="track"><i id="cw-bossfill" style="width:100%"></i></div>' +
              '</div>' +
              '<div class="cw-banner" id="cw-banner"></div>' +
              '<div class="cw-hudmini">' +
                '<span class="cw-mini" id="cw-mini-stage">STAGE 1</span>' +
                '<span class="cw-mini time" id="cw-mini-dist">0 / 420m</span>' +
              '</div>' +
              '<div class="result-overlay" id="cw-overlay" role="dialog" aria-label="게임 결과">' +
                '<h3 id="cw-ovtitle">GAME OVER</h3>' +
                '<p id="cw-ovsub"></p>' +
                '<div class="new-record" id="cw-newrec" hidden>🏆 새 기록!</div>' +
                '<div class="big" id="cw-ovscore">0명</div>' +
                '<div class="ov-actions"><button class="btn primary" type="button" id="cw-retry">다시 도전</button></div>' +
              '</div>' +
              '<div class="cw-upgrade" id="cw-upgrade" hidden>' +
                '<h3>⚔️ 업그레이드 선택</h3>' +
                '<p>보스를 격파했습니다! 다음 스테이지에 적용할 강화를 하나 고르세요.</p>' +
                '<div class="cw-up-cards">' +
                  '<button class="cw-up-card" type="button" data-up="troops"><b>🛡️ 시작 병력 +5</b><small>다음 스테이지 시작 시 병력 5명 추가</small></button>' +
                  '<button class="cw-up-card" type="button" data-up="power"><b>🏹 화살 공격력 +30%</b><small>화살·불화살·교전 피해 증가</small></button>' +
                  '<button class="cw-up-card" type="button" data-up="speed"><b>⚡ 연사·이동 강화</b><small>발사 속도와 좌우 이동 속도 증가</small></button>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div class="cw-controls">' +
              '<button class="btn cw-move" type="button" data-k="left" aria-label="왼쪽">◀</button>' +
              '<span class="cw-gate-hint"><span class="pos">파란 문 = 병력 증가</span><span class="neg">빨간 문 = 병력 감소</span></span>' +
              '<button class="btn cw-move" type="button" data-k="right" aria-label="오른쪽">▶</button>' +
            '</div>' +
            '<p class="cw-hint">PC: <span class="kbd">←</span><span class="kbd">→</span> / <span class="kbd">A</span><span class="kbd">D</span> 이동 · 모바일: 버튼 또는 화면 드래그</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var canvas = $('cw-canvas');
      var wrap = canvas.parentNode;
      var overlay = $('cw-overlay');
      var ovTitle = $('cw-ovtitle');
      var ovSub = $('cw-ovsub');
      var ovScore = $('cw-ovscore');
      var ovNewRec = $('cw-newrec');
      var retryBtn = $('cw-retry');
      var countEl = $('cw-count');
      var bestEl = $('cw-best');
      var stageEl = $('cw-stage');
      var distEl = $('cw-dist');
      var miniStage = $('cw-mini-stage');
      var miniDist = $('cw-mini-dist');
      var bannerEl = $('cw-banner');
      var bossbar = $('cw-bossbar');
      var bossfill = $('cw-bossfill');
      var upgradeEl = $('cw-upgrade');

      /* ── 씬 ─────────────────────────────────── */
      var renderer = K.makeRenderer(canvas, { maxDpr: 1.6 });
      renderer.setSize(W, H, false);

      var scene = new THREE.Scene();
      scene.background = new THREE.Color(0x9fd0ee);
      scene.fog = new THREE.Fog(0xc8e4f4, 80, 210);

      var camera = new THREE.PerspectiveCamera(58, W / H, 0.3, 900);
      camera.position.set(0, 5.6, 9.4);
      camera.lookAt(0, 1.2, -17);

      var hemi = new THREE.HemisphereLight(0xdff0ff, 0x4a6a3a, 0.85);
      scene.add(hemi);
      var sun = new THREE.DirectionalLight(0xfff3d0, 1.15);
      sun.position.set(-35, 55, -45);
      scene.add(sun);

      /* 하늘 · 구름 · 원경 산 */
      var skyGroup = new THREE.Group();
      scene.add(skyGroup);
      var skyMat = new THREE.MeshBasicMaterial({ map: K.skyTexture([[0, '#2f74c8'], [0.42, '#8cc4ec'], [0.76, '#d9ecf6'], [1, '#f6efd8']]), fog: false, depthWrite: false });
      var skyPlane = new THREE.Mesh(new THREE.PlaneGeometry(1100, 520), skyMat);
      skyPlane.position.set(0, 150, -470);
      skyGroup.add(skyPlane);

      var sunDisc = new THREE.Mesh(K.sphereGeo(20, 16), K.mat(0xfff3b8, { basic: true }));
      sunDisc.position.set(-120, 130, -430);
      skyGroup.add(sunDisc);

      var clouds = [];
      var cloudTex = K.cloudTexture();
      for (var ci = 0; ci < 12; ci++) {
        var cl = new THREE.Mesh(K.planeGeo(70, 34), new THREE.MeshBasicMaterial({ map: cloudTex, transparent: true, opacity: 0.85, depthWrite: false, fog: false }));
        cl.position.set(rand(-260, 260), rand(52, 96), rand(-380, -230));
        cl.userData.sp = rand(1.2, 3.4);
        skyGroup.add(cl);
        clouds.push(cl);
      }

      var mountains = new THREE.Group();
      scene.add(mountains);
      for (var mi = 0; mi < 18; mi++) {
        var mh = rand(26, 62), mr = rand(30, 62);
        var mt = new THREE.Mesh(K.coneGeo(1, 1, 5), K.mat(mi % 3 ? 0x5b7f6a : 0x4e7060, { flat: true, rough: 1 }));
        mt.scale.set(mr, mh, mr * 0.7);
        mt.position.set(rand(-330, 330), mh / 2 - 6, rand(-380, -250));
        mt.rotation.y = rand(0, TAU);
        mountains.add(mt);
      }

      /* 땅 · 돌길 */
      var ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 1100), K.mat(0x4f9142, { rough: 1 }));
      ground.rotation.x = -Math.PI / 2;
      ground.position.set(0, -0.08, -300);
      scene.add(ground);

      var roadTex = stoneTexture();
      try { roadTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); } catch (e) {}
      var road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W, 620), K.mat(0xffffff, { rough: 1, basic: false }));
      road.material = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.95, metalness: 0 });
      road.rotation.x = -Math.PI / 2;
      road.position.set(0, 0, -290);
      scene.add(road);

      var edgeL = new THREE.Mesh(K.boxGeo(0.55, 0.22, 620), K.mat(0xd8d2be, { rough: 0.9 }));
      edgeL.position.set(-ROAD_W / 2 + 0.2, 0.1, -290);
      scene.add(edgeL);
      var edgeR = edgeL.clone(); edgeR.position.x = ROAD_W / 2 - 0.2; scene.add(edgeR);

      /* 성벽 · 탑 */
      function makeWallSeg(side) {
        var g = new THREE.Group();
        var banner = new THREE.Mesh(K.planeGeo(1.7, 2.5), K.mat(0x2a5fc0, { side: THREE.DoubleSide, rough: 0.85 }));
        banner.position.set(-0.78 * side, 2.0, 0);
        banner.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        g.add(banner);
        var trim = new THREE.Mesh(K.planeGeo(1.8, 0.3), K.mat(0xffc83d, { side: THREE.DoubleSide, rough: 0.5, metal: 0.4 }));
        trim.position.set(-0.8 * side, 3.2, 0);
        trim.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        g.add(trim);
        var base = new THREE.Mesh(K.boxGeo(1.4, 3.6, 12), K.mat(0x9a9384, { rough: 0.95 }));
        base.position.y = 1.8; g.add(base);
        var top = new THREE.Mesh(K.boxGeo(1.5, 0.3, 12.2), K.mat(0xb2ab9a, { rough: 0.9 }));
        top.position.y = 3.75; g.add(top);
        for (var i = 0; i < 4; i++) {
          var c = new THREE.Mesh(K.boxGeo(1.5, 0.75, 1.7), K.mat(0x8d8677, { rough: 0.95 }));
          c.position.set(0, 4.2, -4.6 + i * 3.05); g.add(c);
        }
        return g;
      }

      function makeTower() {
        var g = new THREE.Group();
        var body = new THREE.Mesh(K.cylGeo(1.7, 1.9, 7.4, 10), K.mat(0xa39b8a, { rough: 0.95 }));
        body.position.y = 3.7; g.add(body);
        var ring = new THREE.Mesh(K.cylGeo(2.0, 2.0, 0.4, 10), K.mat(0x8b8474, { rough: 0.95 }));
        ring.position.y = 7.5; g.add(ring);
        var roof = new THREE.Mesh(K.coneGeo(2.3, 2.8, 10), K.mat(0x2f5cb8, { rough: 0.7 }));
        roof.position.y = 9.1; g.add(roof);
        var pole = new THREE.Mesh(K.cylGeo(0.07, 0.07, 2.2, 5), K.mat(0x6a5a44, { rough: 0.9 }));
        pole.position.y = 11.2; g.add(pole);
        var flag = new THREE.Mesh(K.planeGeo(1.6, 0.9), K.mat(0x2f6fe0, { basic: true, side: THREE.DoubleSide }));
        flag.position.set(0.8, 11.9, 0); g.add(flag);
        return g;
      }

      var walls = [];
      for (var wi = 0; wi < 2; wi++) {
        for (var wj = 0; wj < 12; wj++) {
          var wseg = makeWallSeg(wi ? 1 : -1);
          wseg.position.set((wi ? 1 : -1) * (ROAD_W / 2 + 2.6), 0, -wj * 12 + 6);
          scene.add(wseg);
          walls.push(wseg);
        }
      }
      var towers = [];
      for (var ti = 0; ti < 2; ti++) {
        for (var tj = 0; tj < 4; tj++) {
          var tw = makeTower();
          tw.position.set((ti ? 1 : -1) * (ROAD_W / 2 + 2.6), 0, -tj * 36 + 6);
          scene.add(tw);
          towers.push(tw);
        }
      }

      /* 나무 · 바위 · 덤불 */
      function makeTree(scale) {
        var g = new THREE.Group();
        var trunk = new THREE.Mesh(K.cylGeo(0.22 * scale, 0.3 * scale, 2.4 * scale, 6), K.mat(0x6a4a2c, { rough: 0.95 }));
        trunk.position.y = 1.2 * scale; g.add(trunk);
        var l1 = new THREE.Mesh(K.coneGeo(1.5 * scale, 2.6 * scale, 7), K.mat(0x2f7a3c, { flat: true, rough: 0.9 }));
        l1.position.y = 2.8 * scale; g.add(l1);
        var l2 = new THREE.Mesh(K.coneGeo(1.15 * scale, 2.0 * scale, 7), K.mat(0x3a8c46, { flat: true, rough: 0.9 }));
        l2.position.y = 4.0 * scale; g.add(l2);
        return g;
      }
      var trees = [];
      for (var tri = 0; tri < 22; tri++) {
        var tr = makeTree(rand(0.9, 1.5));
        tr.position.set((tri % 2 ? 1 : -1) * rand(ROAD_W / 2 + 5.2, ROAD_W / 2 + 14), 0, -tri * 17 - rand(0, 9));
        scene.add(tr);
        trees.push(tr);
      }
      var rocks = [];
      for (var ri = 0; ri < 16; ri++) {
        var rk = new THREE.Mesh(K.sphereGeo(1, 6), K.mat(0x9a9a92, { flat: true, rough: 0.95 }));
        rk.scale.set(rand(0.5, 1.2), rand(0.35, 0.7), rand(0.5, 1.1));
        rk.position.set((ri % 2 ? 1 : -1) * rand(ROAD_W / 2 + 1.2, ROAD_W / 2 + 4.4), 0.2, -ri * 23 - rand(0, 12));
        scene.add(rk);
        rocks.push(rk);
      }

      /* ── 아군 군단 (인스턴싱) ───────────────── */
      var dummy = new THREE.Object3D();
      function inst(geo, mat, cap) {
        var m = new THREE.InstancedMesh(geo, mat, cap);
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        m.frustumCulled = false;
        m.count = 0;
        scene.add(m);
        return m;
      }
      function setInst(mesh, i, x, y, z, rx, ry, rz, s) {
        dummy.position.set(x, y, z);
        dummy.rotation.set(rx || 0, ry || 0, rz || 0);
        dummy.scale.setScalar(s === undefined ? 1 : s);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }

      var bodyMesh = inst(K.boxGeo(0.36, 0.46, 0.3), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0.25 }), MAX_UNITS);
      var headMesh = inst(K.sphereGeo(0.14, 8), K.mat(0xf0c8a0, { rough: 0.7 }), MAX_UNITS);
      var helmMesh = inst(K.cylGeo(0.15, 0.175, 0.17, 8), K.mat(0xcdd6e4, { metal: 0.6, rough: 0.35 }), MAX_UNITS);
      var capeMesh = inst(K.planeGeo(0.44, 0.58), K.mat(0x1e3f9e, { basic: false, side: THREE.DoubleSide, rough: 0.9 }), MAX_UNITS);
      var legLMesh = inst(K.boxGeo(0.11, 0.32, 0.13), K.mat(0x1d2b52, { rough: 0.8 }), MAX_UNITS);
      var legRMesh = inst(K.boxGeo(0.11, 0.32, 0.13), K.mat(0x1d2b52, { rough: 0.8 }), MAX_UNITS);
      var spearMesh = inst(K.cylGeo(0.022, 0.022, 1.2, 5), K.mat(0xc09a62, { rough: 0.7 }), MAX_UNITS);
      var shieldMesh = inst(K.boxGeo(0.3, 0.34, 0.06), K.mat(0x2f6fe0, { metal: 0.35, rough: 0.5 }), MAX_UNITS);

      var armorColors = [0x2f5fd0, 0x3768de, 0x2854bc, 0x3f74e8, 0x2a5cc8];
      var capeColors = [0x1e3f9e, 0x2246b0, 0x1a3788, 0x2750c4];
      var unitJit = [];
      var unitPhase = [];
      var unitWeapon = [];
      for (var ui = 0; ui < MAX_UNITS; ui++) {
        unitJit.push(rand(-0.12, 0.12));
        unitPhase.push(rand(0, TAU));
        unitWeapon.push(ui % 5);
        bodyMesh.setColorAt(ui, new THREE.Color(armorColors[ui % armorColors.length]));
        capeMesh.setColorAt(ui, new THREE.Color(capeColors[ui % capeColors.length]));
      }
      if (bodyMesh.instanceColor) bodyMesh.instanceColor.needsUpdate = true;
      if (capeMesh.instanceColor) capeMesh.instanceColor.needsUpdate = true;

      /* 군단장(플레이어) */
      var lord = new THREE.Group();
      (function () {
        var body = new THREE.Mesh(K.boxGeo(0.5, 0.62, 0.4), K.mat(0x2f6fe0, { metal: 0.4, rough: 0.45 }));
        body.position.y = 1.0; lord.add(body);
        var belt = new THREE.Mesh(K.boxGeo(0.52, 0.1, 0.42), K.mat(0xffcf3d, { metal: 0.6, rough: 0.3 }));
        belt.position.y = 0.74; lord.add(belt);
        var head = new THREE.Mesh(K.sphereGeo(0.19, 10), K.mat(0xf3cca2, { rough: 0.7 }));
        head.position.y = 1.48; lord.add(head);
        var helm = new THREE.Mesh(K.coneGeo(0.25, 0.3, 7), K.mat(0xd7dfee, { metal: 0.7, rough: 0.3 }));
        helm.position.y = 1.66; lord.add(helm);
        var crown = new THREE.Mesh(K.cylGeo(0.2, 0.2, 0.1, 8), K.mat(0xffc83d, { metal: 0.8, rough: 0.25, emissive: 0x5a3a00, emi: 0.4 }));
        crown.position.y = 1.84; lord.add(crown);
        var cape = new THREE.Mesh(K.planeGeo(0.66, 0.9), K.mat(0xc0392b, { side: THREE.DoubleSide, rough: 0.75 }));
        var capeTrim = new THREE.Mesh(K.planeGeo(0.7, 0.16), K.mat(0xffc83d, { side: THREE.DoubleSide, rough: 0.5, metal: 0.4 }));
        capeTrim.position.set(0, 0.62, 0.245); lord.add(capeTrim);
        cape.position.set(0, 1.02, 0.24); lord.add(cape);
        var legL = new THREE.Mesh(K.boxGeo(0.15, 0.42, 0.17), K.mat(0x1d2b52, { rough: 0.8 }));
        legL.position.set(-0.14, 0.36, 0); lord.add(legL);
        var legR = legL.clone(); legR.position.x = 0.14; lord.add(legR);
        var sword = new THREE.Mesh(K.boxGeo(0.09, 1.0, 0.05), K.mat(0xdfe8f4, { metal: 0.8, rough: 0.2 }));
        sword.position.set(0.36, 1.15, -0.05); sword.rotation.z = -0.32; lord.add(sword);
        var guard = new THREE.Mesh(K.boxGeo(0.28, 0.07, 0.12), K.mat(0xffc83d, { metal: 0.7, rough: 0.3 }));
        guard.position.set(0.28, 0.68, -0.05); guard.rotation.z = -0.32; lord.add(guard);
        var ring = new THREE.Mesh(K.geo('lordRing', function () { return new THREE.TorusGeometry(0.62, 0.05, 6, 18); }), K.mat(0xffe27a, { basic: true }));
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.06;
        lord.add(ring);
        lord.userData.legL = legL;
        lord.userData.legR = legR;
      })();
      lord.position.set(0, 0, 0.3);
      lord.scale.setScalar(0.88);   // 0.68× 축소
      scene.add(lord);

      /* 인원 배지 */
      var badgeArt = makeBadgeTexture();
      var badgeMat = new THREE.SpriteMaterial({ map: badgeArt.texture, transparent: true, depthWrite: false, depthTest: false });
      var badge = new THREE.Sprite(badgeMat);
      badge.scale.set(2.7, 1.1, 1);
      badge.position.set(0, 3.05, 1.7);
      badge.renderOrder = 5;
      scene.add(badge);

      var crowdShadow = new THREE.Mesh(K.planeGeo(9.5, 4.6), new THREE.MeshBasicMaterial({
        map: shadowTexture(), transparent: true, opacity: 0.5, depthWrite: false
      }));
      crowdShadow.rotation.x = -Math.PI / 2;
      crowdShadow.position.set(0, 0.03, 3.8);
      scene.add(crowdShadow);

      /* 파티클 */
      var fx = K.makeParticles(scene, { max: 260 });

      /* ── 텍스트 라벨 스프라이트 (TNT · 버프) ── */
      function makeTextSprite(text, bg, border, w) {
        var cv = document.createElement('canvas'); cv.width = 256; cv.height = 80;
        var g = cv.getContext('2d');
        g.clearRect(0, 0, 256, 80);
        g.fillStyle = bg; roundRect(g, 4, 8, 248, 64, 26); g.fill();
        g.lineWidth = 5; g.strokeStyle = border; g.stroke();
        g.fillStyle = '#ffffff';
        g.font = '900 34px "Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(text, 128, 42);
        var tex = new THREE.CanvasTexture(cv);
        tex.encoding = THREE.sRGBEncoding;
        var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
        var ww = w || 2.6;
        sp.scale.set(ww, ww * 0.3125, 1);
        return sp;
      }
      var BUFF_DEF = {
        fire: { color: 0xff6a3d, label: '불화살', bg: 'rgba(150,30,10,.94)', border: '#ffb37a' },
        rapid: { color: 0x22d3ee, label: '연사', bg: 'rgba(8,70,110,.94)', border: '#7df3ff' },
        giant: { color: 0xffc83d, label: '거인 병사', bg: 'rgba(120,80,8,.94)', border: '#ffe27a' }
      };

      /* ── 상태 ───────────────────────────────── */
      var storedBest = Number(Arcade.storage.get(BEST_KEY, 0)) || 0;
      var state = null;
      var keys = {};
      var ac = new AbortController();
      var destroyed = false;
      var rafId = 0;
      var lastTs = 0;
      var dragging = false, dragX = 0;
      var plan = [];
      var gates = [];
      var barrels = [];
      var buffs = [];
      var obstacles = [];
      var enemies = [];
      var arrows = [];
      var boss = null;
      var targetList = [];   // 화살이 노리는 대상

      function newState() {
        return {
          status: 'playing', stage: 1, time: 0,
          count: 12, peak: 12, best: storedBest,
          x: 0, crowdX: 0, steer: 0,
          speed: 26, traveled: 0, goal: 420,
          banner: null, bannerT: 0, hitCd: 0, clearT: 0,
          arrowsT: 0, clashT: 0, bossPhase: false, ox: 0,
          fireT: 0, rapidT: 0, giantT: 0,
          up: { troops: 0, power: 0, speed: 0 }
        };
      }

      /* ── 배지 · 병력 ────────────────────────── */
      function setCount(v) {
        var st = state;
        var old = st.count;
        st.count = clamp(Math.round(v), 0, 999);
        if (st.count > st.peak) st.peak = st.count;
        if (st.count !== old) badgeArt.draw(st.count);
        countEl.textContent = Arcade.fmtNumber(st.count);
        bestEl.textContent = Arcade.fmtNumber(Math.max(storedBest, st.peak));
        return st.count;
      }

      /* ── 문 ─────────────────────────────────── */
      function opLabel(op, v) {
        if (op === '+') return '+' + v;
        if (op === 'x') return '×' + v;
        if (op === '-') return '−' + v;
        return '÷' + v;
      }
      function isPositive(op) { return op === '+' || op === 'x'; }

      function makeGate(op, v, x, opts) {
        opts = opts || {};
        var positive = isPositive(op);
        var g = new THREE.Group();
        var postMat = K.mat(positive ? 0x4a7fe8 : 0xc23b48, { metal: 0.35, rough: 0.45 });
        var pl = new THREE.Mesh(K.boxGeo(0.28, 3.3, 0.28), postMat);
        pl.position.set(-1.65, 1.65, 0); g.add(pl);
        var pr = new THREE.Mesh(K.boxGeo(0.28, 3.3, 0.28), postMat);
        pr.position.set(1.65, 1.65, 0); g.add(pr);
        var bar = new THREE.Mesh(K.boxGeo(3.6, 0.3, 0.3), postMat);
        bar.position.set(0, 3.2, 0); g.add(bar);
        var label = new THREE.Mesh(K.planeGeo(3.4, 1.5), new THREE.MeshBasicMaterial({
          map: gateTexture(opLabel(op, v), positive), transparent: true, side: THREE.DoubleSide, depthWrite: false
        }));
        label.position.set(0, 2.05, 0.05);
        g.add(label);
        var glow = new THREE.Mesh(K.planeGeo(3.6, 4.6), new THREE.MeshBasicMaterial({
          color: positive ? 0x4a90ff : 0xff4455, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false
        }));
        glow.position.set(0, 2.1, -0.1);
        g.add(glow);
        var strip = new THREE.Mesh(K.planeGeo(3.4, 0.9), new THREE.MeshBasicMaterial({
          color: positive ? 0x3f86ff : 0xe0394a, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false
        }));
        strip.rotation.x = -Math.PI / 2;
        strip.position.set(0, 0.04, 0);
        g.add(strip);
        g.position.set(x, 0, -FAR);
        if (opts.moving) {
          var arrow = makeTextSprite('◀ ▶', 'rgba(28,34,88,.9)', '#ffe27a', 1.9);
          arrow.position.set(0, 4.15, 0.05); g.add(arrow);
        }
        scene.add(g);
        var gate = {
          mesh: g, x: x, z: -FAR, prevZ: -FAR, op: op, v: v, positive: positive, label: label, glow: glow,
          applied: false, t: rand(0, 6),
          moving: !!opts.moving, baseX: x, amp: opts.amp || 2.2, spd: opts.spd || rand(0.9, 1.4), phase: opts.phase || rand(0, TAU)
        };
        gates.push(gate);
        return gate;
      }

      function spawnGates(ops) {
        for (var i = 0; i < ops.length; i++) makeGate(ops[i].op, ops[i].v, ops[i].x, ops[i]);
      }

      function applyGate(gate) {
        var st = state;
        var before = st.count;
        var val;
        if (gate.op === '+') { setCount(st.count + gate.v); val = '+' + gate.v; }
        else if (gate.op === 'x') { setCount(st.count * gate.v); val = '×' + gate.v; }
        else if (gate.op === '-') { setCount(st.count - gate.v); val = '−' + gate.v; }
        else { setCount(Math.floor(st.count / gate.v)); val = '÷' + gate.v; }
        var gain = st.count - before;
        for (var i = 0; i < 8; i++) {
          fx.burst(gate.x, rand(0.6, 2.4), 0, gate.positive ? 0x7db4ff : 0xff7a8a, 8, 7, { gravity: 4 });
        }
        if (gain > 0) banner('+ ' + gain + '명 합류!  (' + val + ')', 'gain', 1.1);
        else if (gain < 0) banner('− ' + (-gain) + '명 탈락  (' + val + ')', 'lose', 1.1);
        else banner(val, 'gain', 0.9);
        updateHud();
        if (state.count <= 0) gameOver('군단이 전멸했습니다');
      }

      function updateGates(dt, scroll) {
        for (var i = gates.length - 1; i >= 0; i--) {
          var gt = gates[i];
          gt.prevZ = gt.z;
          gt.z += scroll;
          gt.t += dt;
          gt.mesh.position.z = gt.z;
          if (gt.moving) {
            gt.x = clamp(gt.baseX + Math.sin(gt.t * gt.spd + gt.phase) * gt.amp, -4.3, 4.3);
            gt.mesh.position.x = gt.x;
          }
          gt.glow.material.opacity = 0.12 + 0.07 * Math.sin(gt.t * 4);
          gt.label.position.y = 2.05 + Math.sin(gt.t * 2.4) * 0.05;
          if (!gt.applied && gt.prevZ < 0 && gt.z >= 0) {
            if (Math.abs(state.x - gt.x) <= 1.75) {
              gt.applied = true;
              applyGate(gt);
            }
          }
          if (gt.z > 26) removeGate(i);
        }
      }

      function removeGate(i) {
        var gt = gates[i];
        scene.remove(gt.mesh);
        gates.splice(i, 1);
      }

      /* ── 나무통 ─────────────────────────────── */
      function makeBarrel(x, hp, kind) {
        var isTnt = kind === 'tnt';
        var g = new THREE.Group();
        var body = new THREE.Mesh(K.cylGeo(0.58, 0.58, 1.35, 12), K.mat(isTnt ? 0xc62828 : 0x8a5a2b, { rough: 0.9 }));
        body.position.y = 0.68; g.add(body);
        var b1 = new THREE.Mesh(K.cylGeo(0.61, 0.61, 0.13, 12), K.mat(isTnt ? 0xffd54a : 0x4a4a55, { metal: 0.7, rough: 0.4 }));
        b1.position.y = 0.36; g.add(b1);
        var b2 = b1.clone(); b2.position.y = 1.02; g.add(b2);
        var top = new THREE.Mesh(K.cylGeo(0.52, 0.52, 0.08, 12), K.mat(isTnt ? 0x8e1b1b : 0x6a4420, { rough: 0.9 }));
        top.position.y = 1.38; g.add(top);
        if (isTnt) {
          var tntLabel = makeTextSprite('TNT', 'rgba(150,14,14,.96)', '#ffe27a', 1.9);
          tntLabel.position.y = 2.1; g.add(tntLabel);
          var spark = new THREE.Mesh(K.sphereGeo(0.12, 8), K.mat(0xffe27a, { basic: true }));
          spark.position.set(0.18, 1.62, 0); g.add(spark);
        }
        var sp = hpSprite(hp);
        sp.position.y = isTnt ? 2.72 : 2.15;
        g.add(sp);
        g.position.set(x, 0, -FAR);
        scene.add(g);
        var b = { mesh: g, x: x, z: -FAR, hp: hp, maxHp: hp, sprite: sp, dead: false, t: rand(0, 6), kind: isTnt ? 'tnt' : 'wood', fuse: -1 };
        barrels.push(b);
        return b;
      }

      function explodeTNT(b) {
        if (b.dead) return;
        b.dead = true;
        scene.remove(b.mesh);
        var idx = barrels.indexOf(b);
        if (idx >= 0) barrels.splice(idx, 1);
        var bx0 = b.x, bz0 = b.z;
        for (var f = 0; f < 26; f++) fx.burst(bx0 + rand(-1.2, 1.2), rand(0.4, 2.6), bz0 + rand(-1.2, 1.2), f % 3 === 0 ? 0xffffff : f % 3 === 1 ? 0xffc83d : 0xff6a3d, 10, 13, { gravity: 5 });
        for (var e = enemies.length - 1; e >= 0; e--) {
          var en = enemies[e];
          if (Math.hypot(en.x - bx0, en.z - bz0) < 7.2) damageEnemy(en, 99);
        }
        var bs = barrels.slice();
        for (var k = 0; k < bs.length; k++) {
          var ob = bs[k];
          if (ob === b || ob.dead) continue;
          if (Math.hypot(ob.x - bx0, ob.z - bz0) < 6.5) {
            if (ob.kind === 'tnt') { if (ob.fuse < 0) ob.fuse = 0.14; }
            else damageBarrel(ob, 999);
          }
        }
        var bfs = buffs.slice();
        for (var bi = 0; bi < bfs.length; bi++) {
          var bf = bfs[bi];
          if (!bf.dead && Math.hypot(bf.x - bx0, bf.z - bz0) < 6.5) applyBuff(bf);
        }
        for (var o = obstacles.length - 1; o >= 0; o--) {
          var oo = obstacles[o];
          if (Math.hypot(oo.x - bx0, oo.z - bz0) < 6.8) {
            fx.burst(oo.x, 1.0, oo.z, 0xffc83d, 10, 9, { gravity: 5 });
            scene.remove(oo.mesh);
            obstacles.splice(o, 1);
          }
        }
        if (boss && boss.active && boss.engaged && Math.hypot(boss.x - bx0, boss.z - bz0) < 9) damageBoss(8 + state.up.power * 3);
        banner('💥 TNT 연쇄 폭발! 주변 정리 완료', 'gain', 1.2);
      }

      function damageBarrel(b, dmg) {
        if (b.dead) return;
        b.hp -= dmg;
        if (b.hp <= 0) {
          if (b.kind === 'tnt') { explodeTNT(b); return; }
          b.dead = true;
          var gain = 6 + state.stage * 2;
          setCount(state.count + gain);
          for (var i = 0; i < 10; i++) fx.burst(b.x, rand(0.4, 1.5), b.z, i % 2 ? 0xd9a86a : 0xffe27a, 8, 8, { gravity: 6 });
          banner('나무통 파괴! +' + gain + '명', 'gain', 1.0);
          scene.remove(b.mesh);
          var idx = barrels.indexOf(b);
          if (idx >= 0) barrels.splice(idx, 1);
          updateHud();
        } else {
          if (b.sprite) b.sprite.userData.set(b.hp);
        }
      }

      function updateBarrels(dt, scroll) {
        for (var i = barrels.length - 1; i >= 0; i--) {
          var b = barrels[i];
          if (b.fuse >= 0) {
            b.fuse -= dt;
            b.mesh.position.z = b.z;
            if (b.fuse <= 0) { explodeTNT(b); continue; }
            continue;
          }
          b.z += scroll;
          b.t += dt;
          b.mesh.position.z = b.z;
          b.mesh.rotation.y += dt * 0.4;
          if (b.z > 24) {
            scene.remove(b.mesh);
            barrels.splice(i, 1);
          }
        }
      }

      /* ── 특수 버프 아이템 ───────────────────── */
      function makeBuffItem(kind, x) {
        var c = BUFF_DEF[kind];
        var g = new THREE.Group();
        var base = new THREE.Mesh(K.cylGeo(0.5, 0.62, 0.5, 10), K.mat(0x37474f, { metal: 0.5, rough: 0.4 }));
        base.position.y = 0.25; g.add(base);
        var orb = new THREE.Mesh(K.sphereGeo(0.6, 14), K.mat(c.color, { metal: 0.35, rough: 0.15, emissive: c.color, emi: 0.6 }));
        orb.position.y = 1.15; g.add(orb);
        var ring = new THREE.Mesh(K.geo('buffRing', function () { return new THREE.TorusGeometry(0.8, 0.07, 6, 18); }), K.mat(c.color, { basic: true }));
        ring.rotation.x = Math.PI / 2; ring.position.y = 1.15; g.add(ring);
        var lab = makeTextSprite(c.label, c.bg, c.border, 2.5); lab.position.y = 2.5; g.add(lab);
        g.position.set(x, 0, -FAR);
        scene.add(g);
        var b = { mesh: g, kind: kind, isBuff: true, x: x, z: -FAR, hp: 2, maxHp: 2, sprite: null, dead: false, t: rand(0, 6), orb: orb, label: lab };
        buffs.push(b);
        return b;
      }

      function applyBuff(b) {
        if (b.dead) return;
        b.dead = true;
        scene.remove(b.mesh);
        var idx = buffs.indexOf(b);
        if (idx >= 0) buffs.splice(idx, 1);
        var st = state;
        var col = BUFF_DEF[b.kind].color;
        if (b.kind === 'fire') {
          st.fireT = 12;
          banner('🔥 불화살! 12초 동안 강력한 화염 화살', 'gain', 1.5);
        } else if (b.kind === 'rapid') {
          st.rapidT = 12;
          banner('⚡ 연사 버프! 12초 동안 발사 속도·발수 증가', 'gain', 1.5);
        } else {
          st.giantT = 12;
          setCount(st.count + 10);
          banner('🛡️ 거인 병사 합류! +10명 · 12초 피해 반감', 'gain', 1.5);
        }
        for (var i = 0; i < 10; i++) fx.burst(b.x, rand(0.5, 2.2), b.z, col, 8, 8, { gravity: 3 });
        updateHud();
      }

      function updateBuffs(dt, scroll) {
        for (var i = buffs.length - 1; i >= 0; i--) {
          var b = buffs[i];
          b.z += scroll;
          b.t += dt;
          b.mesh.position.z = b.z;
          if (b.orb) b.orb.position.y = 1.15 + Math.sin(b.t * 3) * 0.12;
          if (b.label) b.label.position.y = 2.5 + Math.sin(b.t * 3 + 1) * 0.08;
          if (b.z > 24) { scene.remove(b.mesh); buffs.splice(i, 1); }
        }
      }

      /* ── 장애물 ─────────────────────────────── */
      function makeObstacle(kind, x, halfW, opts) {
        opts = opts || {};
        var g = new THREE.Group();
        if (kind === 'spike') {
          var base = new THREE.Mesh(K.boxGeo(halfW * 2, 0.16, 1.1), K.mat(0x5a5040, { rough: 0.95 }));
          base.position.y = 0.08; g.add(base);
          var n = 5;
          for (var i = 0; i < n; i++) {
            var sp = new THREE.Mesh(K.coneGeo(0.2, 0.95, 5), K.mat(0xc9cdd6, { metal: 0.8, rough: 0.25 }));
            sp.position.set(-halfW + 0.4 + i * ((halfW * 2 - 0.8) / (n - 1)), 0.6, 0);
            g.add(sp);
          }
        } else if (kind === 'saw') {
          var wheel = new THREE.Group();
          var disc = new THREE.Mesh(K.cylGeo(0.95, 0.95, 0.12, 14), K.mat(0xb9c2d0, { metal: 0.85, rough: 0.25 }));
          disc.rotation.z = Math.PI / 2; wheel.add(disc);
          for (var t = 0; t < 8; t++) {
            var tooth = new THREE.Mesh(K.boxGeo(0.14, 0.42, 0.26), K.mat(0xd6dde8, { metal: 0.8, rough: 0.2 }));
            tooth.position.set(0, Math.cos(t / 8 * TAU) * 1.02, Math.sin(t / 8 * TAU) * 1.02);
            tooth.rotation.x = -t / 8 * TAU;
            wheel.add(tooth);
          }
          wheel.position.y = 1.05;
          g.add(wheel);
          g.userData.wheel = wheel;
          var post = new THREE.Mesh(K.boxGeo(0.2, 1.1, 0.2), K.mat(0x6a5a44, { rough: 0.9 }));
          post.position.y = 0.55; g.add(post);
        } else {
          for (var s = 0; s < 3; s++) {
            var log = new THREE.Mesh(K.boxGeo(halfW * 2, 0.34, 0.34), K.mat(s % 2 ? 0x8a5a2b : 0x744a22, { rough: 0.9 }));
            log.position.set(0, 0.3 + s * 0.38, 0);
            g.add(log);
            var nailL = new THREE.Mesh(K.boxGeo(0.1, 0.34, 0.1), K.mat(0x9aa4b4, { metal: 0.7, rough: 0.3 }));
            nailL.position.set(-halfW + 0.3, 0.3 + s * 0.38, -0.2); g.add(nailL);
          }
        }
        g.position.set(x, 0, -FAR);
        scene.add(g);
        var o = { mesh: g, kind: kind, x: x, z: -FAR, halfW: halfW, hit: false, t: rand(0, 6),
          moving: !!opts.moving, baseX: x, amp: opts.amp || 1.8, spd: opts.spd || rand(1.0, 1.7), phase: opts.phase || rand(0, TAU) };
        obstacles.push(o);
        return o;
      }

      var LOSS = { spike: 6, saw: 9, barricade: 5 };
      function soften(n) { return state.giantT > 0 ? Math.max(1, Math.floor(n * 0.5)) : n; }

      function updateObstacles(dt, scroll) {
        for (var i = obstacles.length - 1; i >= 0; i--) {
          var o = obstacles[i];
          o.z += scroll;
          o.t += dt;
          o.mesh.position.z = o.z;
          if (o.moving) {
            o.x = clamp(o.baseX + Math.sin(o.t * o.spd + o.phase) * o.amp, -4.6, 4.6);
            o.mesh.position.x = o.x;
          }
          if (o.kind === 'saw' && o.mesh.userData.wheel) o.mesh.userData.wheel.rotation.x -= dt * 9;
          if (!o.hit && Math.abs(o.z) < 1.3 && Math.abs(state.x - o.x) < o.halfW + 0.5) {
            o.hit = true;
            var lose = Math.min(state.count, soften(LOSS[o.kind] + Math.floor(state.stage * 1.5)));
            setCount(state.count - lose);
            for (var p = 0; p < 8; p++) fx.burst(o.x, rand(0.4, 1.6), 0, 0xff6a7a, 8, 8, { gravity: 6 });
            banner('함정! −' + lose + '명', 'lose', 1.0);
            updateHud();
            scene.remove(o.mesh);
            obstacles.splice(i, 1);
            if (state.count <= 0) { gameOver('함정에 군단이 무너졌습니다'); return; }
            continue;
          }
          if (o.z > 24) {
            scene.remove(o.mesh);
            obstacles.splice(i, 1);
          }
        }
      }

      /* ── 적 병사 ────────────────────────────── */
      function makeEnemy(x, z) {
        var g = new THREE.Group();
        var body = new THREE.Mesh(K.boxGeo(0.4, 0.5, 0.32), K.mat(0xa8323c, { rough: 0.6, metal: 0.2 }));
        body.position.y = 0.85; g.add(body);
        var head = new THREE.Mesh(K.sphereGeo(0.15, 8), K.mat(0xe8b892, { rough: 0.7 }));
        head.position.y = 1.24; g.add(head);
        var helm = new THREE.Mesh(K.coneGeo(0.19, 0.24, 6), K.mat(0x5a606e, { metal: 0.7, rough: 0.3 }));
        helm.position.y = 1.4; g.add(helm);
        var legL = new THREE.Mesh(K.boxGeo(0.12, 0.34, 0.14), K.mat(0x3a2028, { rough: 0.8 }));
        legL.position.set(-0.11, 0.42, 0); g.add(legL);
        var legR = legL.clone(); legR.position.x = 0.11; g.add(legR);
        var spear = new THREE.Mesh(K.cylGeo(0.025, 0.025, 1.2, 5), K.mat(0x8a8a92, { metal: 0.5, rough: 0.5 }));
        spear.position.set(0.26, 0.95, -0.1); spear.rotation.z = 0.3; g.add(spear);
        g.scale.setScalar(0.68);   // 적 병사 축소
        g.position.set(x, 0, z);
        scene.add(g);
        var e = { mesh: g, x: x, z: z, hp: 3, maxHp: 3, t: rand(0, 6), dead: false };
        enemies.push(e);
        return e;
      }

      function damageEnemy(e, dmg) {
        if (e.dead) return;
        e.hp -= dmg;
        if (e.hp <= 0) {
          e.dead = true;
          for (var i = 0; i < 7; i++) fx.burst(e.x, rand(0.4, 1.4), e.z, i % 2 ? 0xff6a7a : 0xffc83d, 7, 7, { gravity: 6 });
          scene.remove(e.mesh);
          var idx = enemies.indexOf(e);
          if (idx >= 0) enemies.splice(idx, 1);
        }
      }

      function updateEnemies(dt, scroll) {
        for (var i = enemies.length - 1; i >= 0; i--) {
          var e = enemies[i];
          e.z += scroll;
          e.t += dt;
          e.mesh.position.z = e.z;
          e.mesh.position.y = Math.abs(Math.sin(e.t * 6)) * 0.07;
          e.mesh.rotation.y = Math.PI + Math.sin(e.t * 3) * 0.15;
          if (!e.dead && e.z > -1.6 && e.z < 3.2) {
            var lose = Math.min(state.count, soften(2));
            setCount(state.count - lose);
            for (var p = 0; p < 6; p++) fx.burst(e.x, rand(0.4, 1.4), e.z, 0xff8a5a, 7, 7, { gravity: 6 });
            damageEnemy(e, 99);
            banner('적과 교전! −' + lose + '명', 'lose', 0.9);
            updateHud();
            if (state.count <= 0) { gameOver('적 군단에 밀렸습니다'); return; }
            continue;
          }
          if (e.z > 24) {
            scene.remove(e.mesh);
            enemies.splice(i, 1);
          }
        }
      }

      /* ── 화살 ───────────────────────────────── */
      (function makeArrows() {
        var geo = K.boxGeo(0.035, 0.035, 0.52);
        for (var i = 0; i < 32; i++) {
          var m = new THREE.Mesh(geo, K.mat(0xffe9a8, { basic: true }));
          m.visible = false;
          scene.add(m);
          arrows.push({ mesh: m, active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, target: null, dmg: 1 });
        }
      })();

      function nearestTarget() {
        var best = null, bestD = -1;
        var cand = [];
        if (boss && boss.active && boss.engaged) cand.push(boss);
        for (var i = 0; i < barrels.length; i++) if (!barrels[i].dead) cand.push(barrels[i]);
        for (var bi = 0; bi < buffs.length; bi++) if (!buffs[bi].dead) cand.push(buffs[bi]);
        for (var j = 0; j < enemies.length; j++) if (!enemies[j].dead) cand.push(enemies[j]);
        for (var k = 0; k < cand.length; k++) {
          var c = cand[k];
          if (c.z > -1 || c.z < -150) continue;
          var d = Math.abs(c.z);
          if (bestD < 0 || d < bestD) { best = c; bestD = d; }
        }
        return best;
      }

      function fireArrow(dt) {
        var st = state;
        st.arrowsT -= dt;
        if (st.arrowsT > 0) return;
        var interval = clamp(0.5 - st.count * 0.006, 0.12, 0.5);
        if (st.rapidT > 0) interval *= 0.55;
        interval *= Math.max(0.5, 1 - 0.1 * st.up.speed);
        st.arrowsT = interval;
        var tgt = nearestTarget();
        if (!tgt) return;
        var shooters = Math.min(4, 1 + Math.floor(st.count / 18));
        if (st.rapidT > 0) shooters = Math.min(8, shooters + 2);
        var arrowDmg = (1 + 0.3 * st.up.power) * (st.fireT > 0 ? 2 : 1);
        for (var s = 0; s < shooters; s++) {
          var a = null;
          for (var i = 0; i < arrows.length; i++) if (!arrows[i].active) { a = arrows[i]; break; }
          if (!a) return;
          var sx = st.crowdX + rand(-2.6, 2.6);
          var sz = rand(0.8, 3.4);
          var tx = tgt.x !== undefined ? tgt.x : 0;
          var tz = tgt.z;
          var dx = (tx - sx) + rand(-0.35, 0.35);
          var dz = tz - sz;
          var len = Math.max(1, Math.sqrt(dx * dx + dz * dz));
          var sp = 68;
          a.active = true;
          a.mesh.visible = true;
          a.x = sx; a.y = rand(1.0, 1.5); a.z = sz;
          a.vx = dx / len * sp;
          a.vy = 0;
          a.vz = dz / len * sp;
          a.target = tgt;
          a.dmg = arrowDmg;
          a.mesh.material = st.fireT > 0 ? K.mat(0xff7a2a, { basic: true }) : K.mat(0xffe9a8, { basic: true });
          a.mesh.scale.set(st.fireT > 0 ? 1.6 : 1, st.fireT > 0 ? 1.6 : 1, st.fireT > 0 ? 1.3 : 1);
          a.mesh.position.set(a.x, a.y, a.z);
          a.mesh.rotation.y = Math.atan2(a.vx, a.vz);
          a.mesh.rotation.x = Math.PI / 2;
        }
      }

      function updateArrows(dt) {
        for (var i = 0; i < arrows.length; i++) {
          var a = arrows[i];
          if (!a.active) continue;
          a.x += a.vx * dt;
          a.z += a.vz * dt;
          a.mesh.position.set(a.x, a.y, a.z);
          var tgt = a.target;
          var done = false;
          if (!tgt || tgt.dead || (tgt.hp !== undefined && tgt.hp <= 0)) {
            done = true;
          } else {
            var tx = tgt.x !== undefined ? tgt.x : 0;
            var dz = a.z - tgt.z;
            if ((a.vz > 0 && dz > 0) || (a.vz < 0 && dz < 0) || Math.abs(dz) < 0.5) {
              if (Math.abs(a.x - tx) < 1.7 || tgt === boss) {
                var dmg = a.dmg || 1;
                if (tgt === boss) { if (boss && boss.engaged) damageBoss(dmg); }
                else if (tgt.isBuff) applyBuff(tgt);
                else if (tgt.kind) damageBarrel(tgt, dmg);
                else damageEnemy(tgt, dmg);
                if (tgt.maxHp && tgt.hp > 0) fx.burst(a.x, a.y, a.z, state.fireT > 0 ? 0xff9f1c : 0xffe9a8, 4, 5);
              }
              done = true;
            }
            if (a.z < -140 || a.z > 30) done = true;
          }
          if (done) {
            a.active = false;
            a.mesh.visible = false;
            a.target = null;
          }
        }
      }

      /* ── 보스 ───────────────────────────────── */
      function makeBoss() {
        var g = new THREE.Group();
        var steel = K.mat(0x59616e, { metal: 0.75, rough: 0.35 });
        var dark = K.mat(0x7a2230, { metal: 0.4, rough: 0.5 });
        var gold = K.mat(0xffc83d, { metal: 0.85, rough: 0.25, emissive: 0x4a3000, emi: 0.5 });

        var legL = new THREE.Mesh(K.boxGeo(0.62, 1.7, 0.7), steel);
        legL.position.set(-0.62, 0.85, 0); g.add(legL);
        var legR = legL.clone(); legR.position.x = 0.62; g.add(legR);
        var bootL = new THREE.Mesh(K.boxGeo(0.72, 0.34, 1.0), steel);
        bootL.position.set(-0.62, 0.17, 0.12); g.add(bootL);
        var bootR = bootL.clone(); bootR.position.x = 0.62; g.add(bootR);

        var hips = new THREE.Mesh(K.boxGeo(1.9, 0.6, 1.1), dark);
        hips.position.y = 1.85; g.add(hips);
        var belt = new THREE.Mesh(K.boxGeo(2.0, 0.28, 1.2), gold);
        belt.position.y = 2.1; g.add(belt);

        var torso = new THREE.Mesh(K.boxGeo(2.1, 1.7, 1.25), dark);
        torso.position.y = 2.95; g.add(torso);
        var plate = new THREE.Mesh(K.boxGeo(1.5, 1.2, 0.2), steel);
        plate.position.set(0, 3.0, 0.66); g.add(plate);
        var skull = new THREE.Mesh(K.sphereGeo(0.3, 10), K.mat(0xf2ecd8, { rough: 0.55 }));
        skull.position.set(0, 3.1, 0.82); skull.scale.set(1, 1.15, 0.55); g.add(skull);
        var eyeA = new THREE.Mesh(K.boxGeo(0.1, 0.1, 0.08), K.mat(0x2a0a10, { basic: true }));
        eyeA.position.set(-0.11, 3.14, 0.96); g.add(eyeA);
        var eyeB = eyeA.clone(); eyeB.position.x = 0.11; g.add(eyeB);

        var cape = new THREE.Mesh(K.planeGeo(2.5, 3.2), K.mat(0x3a0d16, { side: THREE.DoubleSide, rough: 0.95 }));
        cape.position.set(0, 2.4, -0.95); g.add(cape);

        var hpL = new THREE.Mesh(K.sphereGeo(0.62, 10), steel);
        hpL.position.set(-1.35, 3.55, 0); hpL.scale.set(1, 0.85, 1); g.add(hpL);
        var hpR = hpL.clone(); hpR.position.x = 1.35; g.add(hpR);
        var spikeL = new THREE.Mesh(K.coneGeo(0.2, 0.7, 6), gold);
        spikeL.position.set(-1.6, 4.1, 0); spikeL.rotation.z = 0.5; g.add(spikeL);
        var spikeR = spikeL.clone(); spikeR.position.x = 1.6; spikeR.rotation.z = -0.5; g.add(spikeR);

        var armL = new THREE.Mesh(K.boxGeo(0.42, 1.3, 0.42), dark);
        armL.position.set(-1.35, 2.6, 0.1); g.add(armL);
        var armR = armL.clone(); armR.position.x = 1.35; g.add(armR);

        var neck = new THREE.Mesh(K.cylGeo(0.28, 0.32, 0.3, 8), steel);
        neck.position.y = 4.0; g.add(neck);
        var head = new THREE.Mesh(K.sphereGeo(0.55, 12), K.mat(0xd9ae86, { rough: 0.7 }));
        head.position.y = 4.4; g.add(head);
        var helm = new THREE.Mesh(K.cylGeo(0.6, 0.66, 0.68, 10), steel);
        helm.position.y = 4.66; g.add(helm);
        var helmTop = new THREE.Mesh(K.coneGeo(0.5, 0.5, 10), steel);
        helmTop.position.y = 5.2; g.add(helmTop);
        var hornL = new THREE.Mesh(K.coneGeo(0.15, 1.0, 6), gold);
        hornL.position.set(-0.66, 5.0, 0); hornL.rotation.z = 0.85; g.add(hornL);
        var hornR = hornL.clone(); hornR.position.x = 0.66; hornR.rotation.z = -0.85; g.add(hornR);
        var eyeL = new THREE.Mesh(K.boxGeo(0.16, 0.1, 0.08), K.mat(0xff3b46, { basic: true }));
        eyeL.position.set(-0.2, 4.45, 0.5); g.add(eyeL);
        var eyeR = eyeL.clone(); eyeR.position.x = 0.2; g.add(eyeR);

        var blade = new THREE.Mesh(K.boxGeo(0.38, 3.8, 0.16), K.mat(0xdfe7f2, { metal: 0.9, rough: 0.18 }));
        blade.position.set(2.0, 2.6, 0.25); blade.rotation.z = -0.26; g.add(blade);
        var guard = new THREE.Mesh(K.boxGeo(1.05, 0.22, 0.34), gold);
        guard.position.set(1.44, 0.85, 0.25); guard.rotation.z = -0.26; g.add(guard);
        var grip = new THREE.Mesh(K.cylGeo(0.12, 0.12, 0.7, 8), K.mat(0x4a2a18, { rough: 0.9 }));
        grip.position.set(1.3, 0.55, 0.25); grip.rotation.z = -0.26; g.add(grip);

        var aura = new THREE.Mesh(K.geo('bossAura', function () { return new THREE.TorusGeometry(2.4, 0.1, 6, 26); }), K.mat(0xff3b46, { basic: true, opacity: 0.75 }));
        aura.rotation.x = Math.PI / 2;
        aura.position.y = 0.06;
        g.add(aura);

        var bshadow = new THREE.Mesh(K.planeGeo(5.0, 3.0), new THREE.MeshBasicMaterial({
          map: shadowTexture(), transparent: true, opacity: 0.55, depthWrite: false
        }));
        bshadow.rotation.x = -Math.PI / 2;
        bshadow.position.y = 0.03;
        g.add(bshadow);

        g.userData.eyes = [eyeL, eyeR];
        g.userData.sword = blade;
        g.userData.aura = aura;
        return g;
      }

      function startBoss() {
        if (boss) return;
        var mesh = makeBoss();
        mesh.position.set(0, 0, -FAR);
        mesh.scale.setScalar(0.92);   // 보스도 0.7× 수준으로 축소
        scene.add(mesh);
        var maxHp = 70 + state.stage * 45;
        boss = { mesh: mesh, x: 0, z: -FAR, hp: maxHp, maxHp: maxHp, active: true, engaged: false, t: 0, hitT: 0 };
        bossfill.style.width = '100%';
        banner('보스가 다가온다!', 'boss', 1.6);
        // 보스 호위병
        for (var i = 0; i < 4; i++) {
          var e = makeEnemy((i % 2 ? 1 : -1) * rand(2.8, 4.6), -FAR - 4 - i * 3);
          e.z = boss.z - 3;
          e.mesh.position.z = e.z;
        }
      }

      function damageBoss(dmg) {
        if (!boss || !boss.active) return;
        boss.hp -= dmg;
        if (boss.hp <= 0) {
          boss.hp = 0;
          boss.active = false;
          bossbar.hidden = true;
          for (var i = 0; i < 16; i++) fx.burst(boss.x, rand(1, 4), boss.z, i % 2 ? 0xffc83d : 0xff6a7a, 10, 12, { gravity: 5 });
          if (boss.mesh) scene.remove(boss.mesh);
          stageClear();
        } else {
          bossfill.style.width = clamp(boss.hp / boss.maxHp * 100, 0, 100) + '%';
        }
      }

      function updateBoss(dt, scroll) {
        if (!boss || !boss.active) return;
        boss.t += dt;
        boss.z = Math.min(-5.4, boss.z + scroll + (boss.engaged ? dt * 1.1 : 0));
        boss.x = Math.sin(boss.t * 0.7) * 1.6;
        boss.mesh.position.set(boss.x, Math.abs(Math.sin(boss.t * 2.2)) * 0.12, boss.z);
        boss.mesh.rotation.y = Math.sin(boss.t * 0.7) * 0.12;
        boss.mesh.userData.sword.rotation.z = -0.26 + Math.sin(boss.t * 3) * 0.2;
        boss.mesh.userData.aura.rotation.z = boss.t * 1.6;
        boss.mesh.userData.aura.material.opacity = 0.5 + 0.3 * Math.sin(boss.t * 4);
        if (!boss.engaged && boss.z > -7.5) {
          boss.engaged = true;
          state.bossPhase = true;
          state.clashT = 0.9;
          bossbar.hidden = false;
          banner('BOSS!', 'boss', 1.6);
        }
        if (!boss.engaged) return;
        boss.hitT -= dt;
        if (boss.hitT <= 0) {
          boss.hitT = 0.55;
          var dmg = Math.max(2, Math.floor(state.count * 0.6 * (1 + 0.3 * state.up.power)));
          boss.hp -= dmg;
          var loss = soften(Math.max(1, Math.floor(state.count * 0.03)));
          setCount(state.count - loss);
          bossfill.style.width = clamp(boss.hp / boss.maxHp * 100, 0, 100) + '%';
          for (var i = 0; i < 5; i++) fx.burst(boss.x + rand(-1.6, 1.6), rand(0.8, 3.2), boss.z + 1, i % 2 ? 0xffc83d : 0xffffff, 6, 9, { gravity: 5 });
          updateHud();
          if (boss.hp <= 0) { damageBoss(0); return; }
          if (state.count <= 0) { gameOver('보스에게 군단이 무너졌습니다'); return; }
        }
      }

      /* ── 스테이지 ───────────────────────────── */
      function buildPlan(stage) {
        var goal = 420 + (stage - 1) * 90;
        var list = [];
        var d = 60;
        var idx = 0;
        var rnd = K.mulberry(1000 + stage * 137);
        var buffKinds = ['fire', 'rapid', 'giant'];
        // 스테이지 초반부터 문·나무통/TNT·버프·장애물·움직이는 문이 고루 나오도록 순서를 섞는다
        var SEQ = [0, 2, 1, 6, 7, 3, 4, 5];
        while (d < goal - 120) {
          var kind = SEQ[idx % SEQ.length];
          if (kind === 0) {
            var plusV = 5 + Math.floor(rnd() * 3) * 5 + stage * 2;
            var ops = rnd() < 0.5
              ? [{ x: -3.3, op: '+', v: plusV }, { x: 3.3, op: 'x', v: 2 }]
              : [{ x: -3.3, op: 'x', v: 2 }, { x: 3.3, op: '+', v: plusV }];
            list.push({ type: 'gates', d: d, ops: ops });
          } else if (kind === 1) {
            var good = rnd() < 0.5 ? 'x' : '+';
            var gv = good === 'x' ? 2 : 10 + stage * 3;
            var badOp = rnd() < 0.5 ? '-' : '/';
            var bv = badOp === '-' ? 8 + stage * 2 : 2;
            var left = rnd() < 0.5;
            list.push({
              type: 'gates', d: d, ops: left
                ? [{ x: -3.3, op: good, v: gv }, { x: 3.3, op: badOp, v: bv }]
                : [{ x: -3.3, op: badOp, v: bv }, { x: 3.3, op: good, v: gv }]
            });
          } else if (kind === 2) {
            var xs = [];
            var n = 2 + Math.floor(rnd() * 2);
            for (var b = 0; b < n; b++) xs.push(rand(-5, 5));
            list.push({ type: 'barrels', d: d, xs: xs, tnt: rnd() < 0.45 ? [rand(-4.5, 4.5)] : [] });
          } else if (kind === 3) {
            var kinds = ['spike', 'saw', 'barricade'];
            var kk = kinds[Math.floor(rnd() * 3)];
            var moving = (idx % 2 === 1) || rnd() < 0.35;   // 홀수 번째 장애물은 항상 좌우로 움직임
            list.push({ type: 'obstacle', d: d, kind: kk, x: rand(-3.4, 3.4), moving: moving, amp: 1.3 + rnd() * 1.4 });
          } else if (kind === 4) {
            list.push({ type: 'squad', d: d, n: 4 + Math.floor(rnd() * 4) + stage });
          } else if (kind === 5) {
            var plusV2 = 5 + Math.floor(rnd() * 3) * 5 + stage * 2;
            var good2 = rnd() < 0.5;
            var mops;
            if (good2) {
              mops = [
                { x: -2.2, op: '+', v: plusV2, moving: true, amp: 2.4, spd: 0.9 + rnd() * 0.4 },
                { x: 3.0, op: 'x', v: 2, moving: true, amp: 1.6, spd: 1.1 + rnd() * 0.4, phase: 1.7 }
              ];
            } else {
              var bad3 = rnd() < 0.5 ? '-' : '/';
              mops = [
                { x: -2.6, op: '+', v: 10 + stage * 3, moving: true, amp: 2.0, spd: 1.0 + rnd() * 0.4 },
                { x: 2.6, op: bad3, v: bad3 === '-' ? 8 + stage * 2 : 2, moving: false }
              ];
            }
            list.push({ type: 'gates', d: d, ops: mops, moving: true });
          } else if (kind === 6) {
            var bk = buffKinds[Math.floor(rnd() * buffKinds.length)];
            list.push({ type: 'buff', d: d, kind: bk, x: clamp(rand(-4.2, 4.2), -4.2, 4.2) });
          } else {
            list.push({ type: 'tnt', d: d, xs: [rand(-4.2, 0), rand(0.5, 4.2)] });
          }
          idx++;
          d += 34 + Math.max(0, 14 - stage * 2) + rnd() * 8;
        }
        list.push({ type: 'barrels', d: goal - 90, xs: [rand(-4.4, -1), rand(1, 4.4)], tnt: [rand(-3.6, 3.6)] });
        list.push({ type: 'boss', d: goal });
        return { goal: goal, items: list };
      }

      function spawnItem(it) {
        if (it.type === 'gates') {
          spawnGates(it.ops);
        } else if (it.type === 'barrels') {
          for (var i = 0; i < it.xs.length; i++) makeBarrel(clamp(it.xs[i], -5, 5), 6 + state.stage * 2, 'wood');
          if (it.tnt) for (var ti = 0; ti < it.tnt.length; ti++) makeBarrel(clamp(it.tnt[ti], -5, 5), 3, 'tnt');
        } else if (it.type === 'tnt') {
          for (var tx2 = 0; tx2 < it.xs.length; tx2++) makeBarrel(clamp(it.xs[tx2], -5, 5), 3, 'tnt');
        } else if (it.type === 'buff') {
          makeBuffItem(it.kind, clamp(it.x, -4.2, 4.2));
        } else if (it.type === 'obstacle') {
          makeObstacle(it.kind, it.x, it.kind === 'barricade' ? 1.7 : it.kind === 'saw' ? 0.95 : 1.5, it);
        } else if (it.type === 'squad') {
          for (var j = 0; j < it.n; j++) {
            var x = -4.6 + (j % 6) * 1.85 + rand(-0.3, 0.3);
            makeEnemy(x, -FAR - Math.floor(j / 6) * 3);
          }
        } else if (it.type === 'boss') {
          startBoss();
        }
      }

      function clearWorld() {
        var i;
        for (i = gates.length - 1; i >= 0; i--) { scene.remove(gates[i].mesh); }
        gates.length = 0;
        for (i = barrels.length - 1; i >= 0; i--) { scene.remove(barrels[i].mesh); }
        barrels.length = 0;
        for (i = buffs.length - 1; i >= 0; i--) { scene.remove(buffs[i].mesh); }
        buffs.length = 0;
        if (upgradeEl) upgradeEl.hidden = true;
        for (i = obstacles.length - 1; i >= 0; i--) { scene.remove(obstacles[i].mesh); }
        obstacles.length = 0;
        for (i = enemies.length - 1; i >= 0; i--) { scene.remove(enemies[i].mesh); }
        enemies.length = 0;
        for (i = 0; i < arrows.length; i++) { arrows[i].active = false; arrows[i].mesh.visible = false; }
        if (boss && boss.mesh) scene.remove(boss.mesh);
        boss = null;
        bossbar.hidden = true;
        state.bossPhase = false;
        fx.clear();
      }

      function resetStage(n) {
        var st = state;
        st.stage = n;
        var p = buildPlan(n);
        plan = p.items;
        st.goal = p.goal;
        st.traveled = 0;
        st.speed = 24 + n * 1.6;
        st.x = 0;
        st.crowdX = 0;
        st.status = 'playing';
        st.clearT = 0;
        st.clashT = 0;
        st.arrowsT = 0;
        st.fireT = 0; st.rapidT = 0; st.giantT = 0;
        st.bossPhase = false;
        clearWorld();
        if (st.up && st.up.troops > 0) setCount(st.count + 5 * st.up.troops);
        banner('STAGE ' + n + ' · 왕좌로!', 'stage', 1.9);
        stageEl.textContent = String(n);
        miniStage.textContent = 'STAGE ' + n;
        updateHud();
      }

      function stageClear() {
        var st = state;
        st.status = 'clear';
        st.clearT = 0;
        st.arrowsT = 0;
        banner('STAGE ' + st.stage + ' CLEAR!', 'clear', 2.4);
        for (var i = 0; i < 8; i++) fx.burst(rand(-3, 3), rand(1, 4), rand(-8, -2), i % 2 ? 0xffe27a : 0x7df3ff, 10, 9, { gravity: 3 });
      }

      function openUpgrade() {
        state.status = 'upgrade';
        upgradeEl.hidden = false;
        hideBanner();
        root.querySelectorAll('.cw-up-card').forEach(function (btn) {
          var k = btn.getAttribute('data-up');
          var lv = state.up[k] || 0;
          var badge = btn.querySelector('.cw-up-lv');
          if (!badge) { badge = document.createElement('span'); badge.className = 'cw-up-lv'; btn.appendChild(badge); }
          badge.textContent = lv > 0 ? ('Lv.' + lv + ' → Lv.' + (lv + 1)) : 'Lv.1';
        });
      }

      function chooseUpgrade(k) {
        if (!state || state.status !== 'upgrade') return;
        if (k === 'troops' || k === 'power' || k === 'speed') state.up[k] = (state.up[k] || 0) + 1;
        upgradeEl.hidden = true;
        resetStage(state.stage + 1);
      }

      function gameOver(reason) {
        var st = state;
        if (st.status === 'over') return;
        st.status = 'over';
        var isNew = st.peak > storedBest;
        if (isNew) { storedBest = st.peak; Arcade.storage.set(BEST_KEY, storedBest); }
        ovTitle.textContent = 'GAME OVER';
        ovSub.textContent = reason || ('스테이지 ' + st.stage + '에서 군단이 멈췄습니다');
        ovScore.textContent = Arcade.fmtNumber(st.peak) + '명';
        ovNewRec.hidden = !isNew;
        overlay.classList.add('show');
        bossbar.hidden = true;
        if (upgradeEl) upgradeEl.hidden = true;
      }

      /* ── 배너 ───────────────────────────────── */
      function banner(text, kind, dur) {
        state.banner = { dur: dur || 1.4 };
        state.bannerT = 0;
        bannerEl.textContent = text;
        bannerEl.className = 'cw-banner show ' + (kind || '');
      }
      function hideBanner() { bannerEl.className = 'cw-banner'; }

      /* ── 입력 ───────────────────────────────── */
      var keyMap = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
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
      window.addEventListener('blur', function () { keys.left = keys.right = false; }, { signal: ac.signal });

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
        var dx = (e.clientX - dragX) * (ROAD_W / Math.max(1, rect.width)) * 1.15;
        dragX = e.clientX;
        state.x = clamp(state.x + dx, -LIMIT, LIMIT);
      }, { signal: ac.signal });
      var endDrag = function () { dragging = false; };
      canvas.addEventListener('pointerup', endDrag, { signal: ac.signal });
      canvas.addEventListener('pointercancel', endDrag, { signal: ac.signal });
      retryBtn.addEventListener('click', function () { restart(); retryBtn.blur(); }, { signal: ac.signal });
      upgradeEl.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('.cw-up-card') : null;
        if (!btn) return;
        chooseUpgrade(btn.getAttribute('data-up'));
        btn.blur();
      }, { signal: ac.signal });

      /* ── 업데이트 ───────────────────────────── */
      function update(dt) {
        var st = state;
        if (st.fireT > 0) st.fireT = Math.max(0, st.fireT - dt);
        if (st.rapidT > 0) st.rapidT = Math.max(0, st.rapidT - dt);
        if (st.giantT > 0) st.giantT = Math.max(0, st.giantT - dt);
        var steerIn = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        st.steer = K.lerp(st.steer, steerIn, 1 - Math.pow(0.0008, dt));
        st.x = clamp(st.x + st.steer * (11.5 + 1.5 * st.up.speed) * dt, -LIMIT, LIMIT);
        st.crowdX = K.lerp(st.crowdX, st.x, 1 - Math.pow(0.0016, dt));

        var targetSpeed = st.bossPhase ? 8 : (24 + st.stage * 1.6 + Math.min(7, st.count * 0.05));
        st.speed = K.lerp(st.speed, targetSpeed, 1 - Math.pow(0.15, dt));
        var scroll = st.speed * dt;
        if (!st.bossPhase) st.traveled += scroll;

        // 계획된 요소 스폰
        for (var i = 0; i < plan.length; i++) {
          var it = plan[i];
          if (!it.spawned && it.d - st.traveled < FAR) {
            it.spawned = true;
            spawnItem(it);
          }
        }

        updateGates(dt, scroll);
        updateBarrels(dt, scroll);
        updateBuffs(dt, scroll);
        updateObstacles(dt, scroll);
        updateEnemies(dt, scroll);
        fireArrow(dt);
        updateArrows(dt);
        updateBoss(dt, scroll);

        // 배경 스크롤
        var m = 144;
        for (var w = 0; w < walls.length; w++) {
          walls[w].position.z += scroll;
          if (walls[w].position.z > 12) walls[w].position.z -= m;
        }
        for (var t2 = 0; t2 < towers.length; t2++) {
          towers[t2].position.z += scroll;
          if (towers[t2].position.z > 18) towers[t2].position.z -= m;
        }
        for (var tr = 0; tr < trees.length; tr++) {
          trees[tr].position.z += scroll;
          if (trees[tr].position.z > 14) trees[tr].position.z -= 400;
        }
        for (var rk = 0; rk < rocks.length; rk++) {
          rocks[rk].position.z += scroll;
          if (rocks[rk].position.z > 14) rocks[rk].position.z -= 380;
        }
        roadTex.offset.y -= scroll / 620 * roadTex.repeat.y;
        if (ground) ground.position.x = st.crowdX * 0.1;

        fx.update(dt);

        if (st.hitCd > 0) st.hitCd -= dt;

        if (!st.bossPhase && !boss && st.traveled >= st.goal - 1) {
          // 보스 스폰이 늦어졌을 때를 대비한 안전장치
          startBoss();
          if (boss) boss.z = -14;
        }
        if (st.count <= 0 && st.status === 'playing') gameOver('군단이 전멸했습니다');
        updateHud();
      }

      function drawCrowd(dt) {
        var st = state;
        var n = Math.min(st.count, MAX_UNITS);
        var t = st.time;
        var US = 0.66;                 // 병사 크기 축소 (0.66×)
        var CS = 0.45, RS = 0.5;       // 대열 간격도 좁혀 대규모 군단 느낌
        for (var i = 0; i < n; i++) {
          var row = Math.floor(i / COLS);
          var col = i % COLS;
          var ph = unitPhase[i];
          var bob = Math.abs(Math.sin(t * 9 + ph)) * 0.09 * US;
          var swing = Math.sin(t * 11 + ph);
          var px = st.crowdX + (col - (COLS - 1) / 2) * CS + unitJit[i] * 0.6;
          var pz = 0.95 + row * RS;
          setInst(bodyMesh, i, px, 0.82 * US + bob, pz, 0, 0, swing * 0.05, US);
          setInst(headMesh, i, px, 1.19 * US + bob, pz, 0, 0, 0, US);
          setInst(helmMesh, i, px, 1.30 * US + bob, pz, 0, 0, 0, US);
          setInst(capeMesh, i, px, 0.8 * US + bob, pz + 0.13, -0.22, 0, 0, US);
          setInst(legLMesh, i, px - 0.066, 0.4 * US, pz + swing * 0.045, swing * 0.6, 0, 0, US);
          setInst(legRMesh, i, px + 0.066, 0.4 * US, pz - swing * 0.045, -swing * 0.6, 0, 0, US);
          var wk = unitWeapon[i];
          if (wk < 3) setInst(spearMesh, i, px + 0.16, 1.0 * US + bob, pz - 0.08, -0.42, 0, -0.18, US);
          else setInst(spearMesh, i, px + 0.17, 1.02 * US + bob, pz - 0.07, -0.1, 0, -0.5, US);
          if (wk === 4) setInst(shieldMesh, i, px - 0.2, 0.88 * US + bob, pz - 0.1, 0, 0.3, 0, US);
          else setInst(shieldMesh, i, 0, -50, 0, 0, 0, 0, 0.001);
        }
        bodyMesh.count = n; headMesh.count = n; helmMesh.count = n; capeMesh.count = n;
        legLMesh.count = n; legRMesh.count = n; spearMesh.count = n; shieldMesh.count = n;
        bodyMesh.instanceMatrix.needsUpdate = true;
        headMesh.instanceMatrix.needsUpdate = true;
        helmMesh.instanceMatrix.needsUpdate = true;
        capeMesh.instanceMatrix.needsUpdate = true;
        legLMesh.instanceMatrix.needsUpdate = true;
        legRMesh.instanceMatrix.needsUpdate = true;
        spearMesh.instanceMatrix.needsUpdate = true;
        shieldMesh.instanceMatrix.needsUpdate = true;
      }

      function pose(dt) {
        var st = state;
        var run = Math.sin(st.time * 9);
        lord.position.set(st.x, Math.abs(run) * 0.08, 0.3);
        lord.rotation.z = -st.steer * 0.12;
        lord.rotation.y = -st.steer * 0.16;
        if (lord.userData.legL) {
          lord.userData.legL.rotation.x = run * 0.7;
          lord.userData.legR.rotation.x = -run * 0.7;
        }
        drawCrowd(dt);
        crowdShadow.position.x = st.crowdX;
        var badgeY = st.bossPhase ? 2.45 : 3.05;
        badge.position.set(st.crowdX, badgeY + Math.sin(st.time * 2) * 0.05, 1.7);
        var sc = 2.7 + Math.min(0.8, st.count * 0.004);
        if (st.bossPhase) sc *= 0.78;
        badge.scale.set(sc, sc * 0.406, 1);
        camera.position.x = K.lerp(camera.position.x, st.crowdX * 0.78, 0.10);
        camera.position.y = K.lerp(camera.position.y, 5.6 + (st.bossPhase ? 0.6 : 0), 0.06);
        camera.lookAt(st.crowdX * 0.62, 1.25, -17);
        skyGroup.position.x = camera.position.x * 0.5;
        for (var i = 0; i < clouds.length; i++) {
          clouds[i].position.x += clouds[i].userData.sp * dt;
          if (clouds[i].position.x > 300) clouds[i].position.x = -300;
        }
      }

      function updateHud() {
        var st = state;
        countEl.textContent = Arcade.fmtNumber(st.count);
        bestEl.textContent = Arcade.fmtNumber(Math.max(storedBest, st.peak));
        stageEl.textContent = String(st.stage);
        var dm = Math.floor(Math.min(st.traveled, st.goal));
        distEl.textContent = dm + '/' + st.goal + 'm';
        miniDist.textContent = dm + ' / ' + st.goal + 'm';
      }

      function frame(ts) {
        if (destroyed) return;
        var dt = Math.min(0.05, (ts - lastTs) / 1000 || 0);
        lastTs = ts;
        state.time += dt;
        if (state.status === 'playing') update(dt);
        else if (state.status === 'clear') {
          state.clearT += dt;
          if (state.clearT > 2.4) openUpgrade();
        }
        if (state.banner) {
          state.bannerT += dt;
          if (state.bannerT > state.banner.dur) { state.banner = null; hideBanner(); }
        }
        pose(dt);
        renderer.render(scene, camera);
        rafId = window.requestAnimationFrame(frame);
      }

      function restart() {
        overlay.classList.remove('show');
        if (upgradeEl) upgradeEl.hidden = true;
        hideBanner();
        var keepBest = Math.max(storedBest, state.peak);
        storedBest = keepBest;
        state = newState();
        state.best = keepBest;
        clearWorld();
        resetStage(1);
        setCount(12);
        state.peak = 12;
      }

      function resize() {
        var w = wrap.clientWidth || 640;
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
      setCount(12);
      updateHud();

      // __TEST_HOOK__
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
