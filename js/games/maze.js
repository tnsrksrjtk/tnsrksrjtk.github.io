/* 동구 아케이드 — 게임 5: 총과 폭탄 미로탈출 (Three.js 입체 대형 미로 · 열쇠 → 출구 탈출)
   · 스테이지마다 커지는 복잡한 미로(21×15 → 27×21, DFS 미로 생성 + 우회로 + 폭탄용 벽돌벽)
   · 출구 방향이 스테이지마다 바뀜(1 오른쪽 → 2 아래 → 3 왼쪽 → 4 위 → 반복)
   · 적 3단계(약한 슬라임·중간 돌격병·강한 장갑병) + 벽에 막히는 탄을 쏘는 원거리 사수
   2026-12-23 mz2: 통로 함정 2종 추가(주기적 화염 그릴 · 들락날락 톱날) — 예고 → 발동 → 꺼짐 반복, 스테이지마다 수·속도 증가, 시작점·출구 안전 구역 제외 */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };
  var THREE = window.THREE;
  var K = window.Kit3D;

  var CS = 2.0;                       // 셀 크기(월드 단위)
  var BEST_KEY = 'best_maze';
  var TAU = Math.PI * 2;
  var FLOOR = 0, STEEL = 1, BRICK = 2, EXIT = 3;
  var EXIT_DIRS = ['right', 'down', 'left', 'up'];
  var EXIT_LABEL = { right: '오른쪽 벽', down: '아래쪽 벽', left: '왼쪽 벽', up: '위쪽 벽' };
  var STAGE_DIMS = [[21, 15], [23, 17], [25, 17], [25, 19], [27, 19], [27, 21]];
  var AIM_TIME = 0.75;               // 원거리 사수가 조준선을 보여 주는 예고 시간(초)
  var EBULLET_BASE = 2.35;           // 마법탄 기본 속도(플레이어 6.6의 약 1/3 — 천천히 날아와 피할 수 있음)
  var RESPAWN_MIN = 14, RESPAWN_MAX = 18; // 처치된 적이 다시 부활하기까지 걸리는 시간(초)
  var RESPAWN_WARN = 2.4;            // 부활 직전 반짝이는 소환 예고가 나타나는 시간(초)
  var RESPAWN_GAP = 4;               // 부활 칸은 플레이어로부터 맨해튼 4칸 이상 떨어져야 함
  /* mz2 함정 상수 */
  var TRAP_SAFE = 2;                 // 시작점·출구로부터 맨해튼 2칸 이내는 안전 구역(함정 배치 금지)
  var TRAP_SPACING = 3;              // 함정끼리 맨해튼 최소 간격
  var FLAME_HIT_R = 0.95;            // 화염 피격 반경(칸 중심 기준 — 통로 폭 전체)
  var SAW_HIT_R = 0.95;              // 톱날 피격 반경(날 중심 기준)
  var SAW_SWEEP = 0.42;              // 톱날 좌우 왕복 폭

  var COLS = 21, ROWS = 15;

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
    title: '총과 폭탄 미로탈출',
    emoji: '🔫',
    theme: 'maze',
    tags: ['액션', '미로탈출'],
    desc: '밝은 통로와 어두운 벽이 또렷한 대형 입체 미로를 뚫고 나가라! 출구 방향이 매 스테이지 바뀌고, 약한 슬라임·돌격병·장갑병·느린 마법탄을 쏘는 사수까지 — 총과 폭탄으로 열쇠를 찾아 탈출하세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    controls: '←↑↓→/WASD 이동 · Space/J 발사 · B/K 폭탄 (모바일: D패드 + 버튼)',
    mount: function (root) {
      if (!THREE || !K) {
        root.innerHTML = '<div class="doc"><h1>그래픽을 불러오지 못했어요</h1><p>페이지를 새로고침해 주세요.</p></div>';
        return null;
      }

      root.innerHTML =
        '<div class="game-shell mz-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🔫 총과 폭탄 미로탈출</h1>' +
              '<p class="sub">거대 미로를 뚫고 열쇠를 찾아 출구로 탈출하라! 출구 방향은 매 스테이지 바뀐다</p>' +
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
              '<canvas class="mz-canvas" id="mz-canvas" role="img" aria-label="총과 폭탄 미로탈출 게임 화면"></canvas>' +
              '<div class="mz-mapinfo" id="mz-mapinfo">21×15 · 출구: 오른쪽 벽</div>' +
              '<div class="ac-banner" id="mz-banner" aria-live="polite"></div>' +
              '<div class="mz-hurt-flash" id="mz-hurt-flash" aria-hidden="true"></div>' +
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
            '<p class="mz-hint">PC: <span class="kbd">←↑↓→</span>/<span class="kbd">WASD</span> 이동 · <span class="kbd">Space</span>/<span class="kbd">J</span> 발사 · <span class="kbd">B</span>/<span class="kbd">K</span> 폭탄 · 모바일: D패드 + 버튼 · 사수가 쏘는 느린 마법탄은 걸어서 피하거나 벽 뒤로 숨으세요! · 쓰러뜨린 적은 14~18초 뒤 소환 예고와 함께 안전한 곳에서 다시 부활합니다! · 통로의 <b>화염 그릴</b>·<b>톱날</b> 함정은 주황색 예고가 깜빡인 뒤 발동하니 타이밍을 맞춰 지나가세요!</p>' +
          '</div>' +
        '</div>';

      if (!document.getElementById('mz-trap-style')) {
        var mzStyle = document.createElement('style');
        mzStyle.id = 'mz-trap-style';
        mzStyle.textContent =
          '.mz-hurt-flash{position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .26s ease-out;background:radial-gradient(ellipse at center,rgba(255,60,40,0) 42%,rgba(255,50,30,.62) 100%);box-shadow:inset 0 0 46px rgba(255,70,30,.8);z-index:4;border-radius:12px}' +
          '.mz-hurt-flash.show{opacity:1;transition:opacity .04s ease-out}';
        document.head.appendChild(mzStyle);
      }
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
      var bannerEl = $('mz-banner');
      var mapInfoEl = $('mz-mapinfo');
      var hurtFlashEl = $('mz-hurt-flash');
      var hurtFlashTimer = 0;

      /* ── 씬 ───────────────────────────────────── */
      var renderer = K.makeRenderer(canvas, { maxDpr: 1.6 });
      var scene = new THREE.Scene();
      scene.background = new THREE.Color(0x0d1530);
      scene.fog = new THREE.Fog(0x0d1530, 62, 130);   // 멀어도 밝은 통로가 흐려지지 않게 fog를 바깥으로

      var camera = new THREE.PerspectiveCamera(44, 16 / 10, 0.4, 260);
      camera.position.set(0, 26, 18.5);
      camera.lookAt(0, 0, -3);
      var camX = 0, camZ = 0;

      scene.add(new THREE.HemisphereLight(0xbcd4ff, 0x1a2036, 0.6));
      var keyLight = new THREE.DirectionalLight(0xfff0d0, 0.75);
      keyLight.position.set(-12, 22, 10);
      scene.add(keyLight);
      var cyan = new THREE.PointLight(0x4fd8ff, 0.55, 30);
      cyan.position.set(0, 12, 0);
      scene.add(cyan);

      /* 바닥 (옅고 차분한 크림색 통로 — 줄눈·무늬 없이 아주 옅은 톤 차이만) */
      var floorTex = K.canvasTex(128, 128, function (g) {
        g.fillStyle = '#f7f2e5'; g.fillRect(0, 0, 128, 128);
        g.fillStyle = '#f2ecd9'; g.fillRect(0, 0, 64, 64); g.fillRect(64, 64, 64, 64);
      });
      floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
      var floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
        new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.95, metalness: 0.0 }));
      floorMesh.rotation.x = -Math.PI / 2;
      scene.add(floorMesh);
      var voidPlane = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), K.mat(0x070c18, { basic: true }));
      voidPlane.rotation.x = -Math.PI / 2;
      voidPlane.position.y = -0.35;
      scene.add(voidPlane);
      var apronTex = K.canvasTex(64, 64, function (g) {
        g.fillStyle = '#182032'; g.fillRect(0, 0, 64, 64);
      });
      apronTex.wrapS = apronTex.wrapT = THREE.RepeatWrapping;
      var apron = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
        new THREE.MeshStandardMaterial({ map: apronTex, roughness: 1 }));
      apron.rotation.x = -Math.PI / 2;
      apron.position.y = -0.12;
      scene.add(apron);

      var wallsGroup = new THREE.Group();
      scene.add(wallsGroup);

      /* 미로 밖 장식 (기둥·불빛) */
      var decoGroup = new THREE.Group();
      scene.add(decoGroup);
      var trapGroup = new THREE.Group();
      scene.add(trapGroup);

      /* 원거리 사수 · 마법탄 공용 발광 재질 (한 번만 생성) */
      var shooterHaloMat = new THREE.SpriteMaterial({
        map: K.glowTexture('rgba(255,120,235,.95)'), color: 0xff6ad5, transparent: true, opacity: 0.75,
        depthWrite: false
      });

      /* ── 맵 상태 ──────────────────────────────── */
      var grid = null;
      var wallMeshes = [];
      var exitDir = 'right';

      function tileAt(c, r) {
        if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return STEEL;
        return grid[r * COLS + c];
      }
      function solidAt(c, r) { var t = tileAt(c, r); return t !== FLOOR && t !== EXIT; }

      function stageDims(stage) {
        return STAGE_DIMS[Math.min(STAGE_DIMS.length - 1, Math.max(0, stage - 1))];
      }

      function generate(stage) {
        var dims = stageDims(stage);
        COLS = dims[0]; ROWS = dims[1];
        exitDir = EXIT_DIRS[(stage - 1) % 4];
        var g = new Uint8Array(COLS * ROWS);
        for (var i = 0; i < g.length; i++) g[i] = STEEL;
        function gSolid(c, r) {
          if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return true;
          var t = g[r * COLS + c];
          return t !== FLOOR && t !== EXIT;
        }
        var midC = COLS >> 1; if (midC % 2 === 0) midC -= 1;
        var midR = ROWS >> 1; if (midR % 2 === 0) midR -= 1;
        var startC, startR, exC, exR;
        if (exitDir === 'right') { startC = 1; startR = midR; exC = COLS - 1; exR = midR; }
        else if (exitDir === 'left') { startC = COLS - 2; startR = midR; exC = 0; exR = midR; }
        else if (exitDir === 'down') { startC = midC; startR = 1; exC = midC; exR = ROWS - 1; }
        else { startC = midC; startR = ROWS - 2; exC = midC; exR = 0; }

        // ── DFS 미로 생성 (홀수 칸 격자)
        var visited = new Uint8Array(COLS * ROWS);
        var stack = [[startC, startR]];
        visited[startR * COLS + startC] = 1;
        g[startR * COLS + startC] = FLOOR;
        var dirs = [[2, 0], [-2, 0], [0, 2], [0, -2]];
        while (stack.length) {
          var cur = stack[stack.length - 1];
          var opts = [];
          for (var d = 0; d < 4; d++) {
            var nc = cur[0] + dirs[d][0], nr = cur[1] + dirs[d][1];
            if (nc < 1 || nr < 1 || nc > COLS - 2 || nr > ROWS - 2) continue;
            if (visited[nr * COLS + nc]) continue;
            opts.push([nc, nr, cur[0] + dirs[d][0] / 2, cur[1] + dirs[d][1] / 2]);
          }
          if (!opts.length) { stack.pop(); continue; }
          var pick = opts[Math.floor(Math.random() * opts.length)];
          visited[pick[1] * COLS + pick[0]] = 1;
          g[pick[1] * COLS + pick[0]] = FLOOR;
          g[pick[3] * COLS + pick[2]] = FLOOR;
          stack.push([pick[0], pick[1]]);
        }
        // ── 우회로 (벽 일부 뚫기) — 미로를 복잡하지만 지름길이 있게
        var loops = Math.floor((COLS * ROWS) * 0.035) + 4;
        var tries = 0;
        while (loops > 0 && tries++ < 400) {
          var wc = 1 + Math.floor(Math.random() * (COLS - 2));
          var wr = 1 + Math.floor(Math.random() * (ROWS - 2));
          if (g[wr * COLS + wc] !== STEEL) continue;
          var hor = (wc % 2 === 0 && wr % 2 === 1);
          var ver = (wc % 2 === 1 && wr % 2 === 0);
          if (!hor && !ver) continue;
          if (hor) {
            if (!gSolid(wc - 1, wr) && !gSolid(wc + 1, wr)) { g[wr * COLS + wc] = FLOOR; loops--; }
          } else {
            if (!gSolid(wc, wr - 1) && !gSolid(wc, wr + 1)) { g[wr * COLS + wc] = FLOOR; loops--; }
          }
        }
        // ── 폭탄으로 부술 수 있는 벽돌벽 섞기 (통로에 붙은 안쪽 벽)
        var brickRatio = 0.25 + Math.min(0.08, stage * 0.015);
        for (var r2 = 1; r2 < ROWS - 1; r2++) {
          for (var c2 = 1; c2 < COLS - 1; c2++) {
            if (g[r2 * COLS + c2] !== STEEL) continue;
            // 주변에 통로가 있는 벽만 (미로의 벽다운 위치)
            var nearFloor = (!gSolid(c2 - 1, r2) || !gSolid(c2 + 1, r2) || !gSolid(c2, r2 - 1) || !gSolid(c2, r2 + 1));
            if (nearFloor && Math.random() < brickRatio) g[r2 * COLS + c2] = BRICK;
          }
        }
        // ── 출구 타일
        g[exR * COLS + exC] = EXIT;
        // 출구 앞 칸이 확실히 통로가 되도록 (미로 칸이라 이미 FLOOR)
        grid = g;

        // ── 열쇠: 출구에서 최단경로·맨해튼 거리 모두 충분히 먼 통로 칸 (시작점 바로 앞도 피함)
        //    출구 문 앞에 열쇠가 놓이지 않도록, 출구로부터의 BFS 최단거리와 맨해튼 거리를 함께 본다.
        function bfsField(sc, sr) {
          var d = new Int32Array(COLS * ROWS); d.fill(-1);
          var queue = [sr * COLS + sc];
          d[queue[0]] = 0;
          for (var qi = 0; qi < queue.length; qi++) {
            var idx = queue[qi];
            var cc = idx % COLS, rr = (idx - cc) / COLS;
            for (var k = 0; k < 4; k++) {
              var nc2 = cc + (k === 0 ? 1 : k === 1 ? -1 : 0);
              var nr2 = rr + (k === 2 ? 1 : k === 3 ? -1 : 0);
              if (nc2 < 0 || nr2 < 0 || nc2 >= COLS || nr2 >= ROWS) continue;
              var ni = nr2 * COLS + nc2;
              if (d[ni] !== -1) continue;
              if (g[ni] === STEEL || g[ni] === BRICK) continue;
              d[ni] = d[idx] + 1;
              queue.push(ni);
            }
          }
          return d;
        }
        var distStart = bfsField(startC, startR);
        var distExit = bfsField(exC, exR);
        var maxExit = 0;
        for (var ti = 0; ti < g.length; ti++) {
          if (g[ti] === FLOOR && distExit[ti] > maxExit) maxExit = distExit[ti];
        }
        var gapSE = Math.abs(exC - startC) + Math.abs(exR - startR);   // 시작↔출구 맨해튼 거리
        // 1단계: 출구 경로 65%↑ · 출구 맨해튼 45%↑ · 시작점에서 경로 5칸↑
        // 조건에 맞는 칸이 없으면 단계적으로 기준을 낮춰 반드시 한 칸을 고른다
        var passes = [
          { exitPath: 0.65, exitMan: 0.45, startPath: 5 },
          { exitPath: 0.5, exitMan: 0.35, startPath: 4 },
          { exitPath: 0.3, exitMan: 0.25, startPath: 3 },
          { exitPath: 0, exitMan: 0, startPath: 1 }
        ];
        var keyIdx = -1, keyScore = -1;
        for (var pi = 0; pi < passes.length && keyIdx < 0; pi++) {
          var ps = passes[pi];
          var minExitPath = maxExit * ps.exitPath;
          var minExitMan = Math.max(2, Math.floor(gapSE * ps.exitMan));
          for (var ki = 0; ki < g.length; ki++) {
            if (g[ki] !== FLOOR) continue;
            if (ki === startR * COLS + startC) continue;
            if (distStart[ki] < ps.startPath || distExit[ki] < 0) continue;
            var kc = ki % COLS, kr = (ki - kc) / COLS;
            if (Math.abs(kc - exC) + Math.abs(kr - exR) < minExitMan) continue;
            if (Math.abs(kc - startC) + Math.abs(kr - startR) < Math.min(ps.startPath, 3)) continue;
            if (distExit[ki] < minExitPath) continue;
            var kScore = distExit[ki] + distStart[ki] * 0.4;   // 출구에서 먼 정도 우선, 시작점과도 너무 가깝지 않게
            if (kScore > keyScore) { keyScore = kScore; keyIdx = ki; }
          }
        }
        if (keyIdx < 0) keyIdx = startR * COLS + startC;
        var keyC = keyIdx % COLS, keyR = (keyIdx - keyC) / COLS;
        return {
          startC: startC, startR: startR, exitC: exC, exitR: exR, keyC: keyC, keyR: keyR,
          exitDir: exitDir, cols: COLS, rows: ROWS
        };
      }

      var inst = null;

      function buildWalls() {
        while (wallsGroup.children.length) wallsGroup.remove(wallsGroup.children[0]);
        wallMeshes = [];
        // 벽: 매끈한 색면 + 은은한 입체 음영 (무늬·굵은 외곽선 없이 차분하게, 밝은 통로와 대비는 유지)
        var brickM = K.mat(0x7a3712, { rough: 0.85, emissive: 0x2e1204, emi: 0.35 });
        var brickCap = K.mat(0xe0731f, { rough: 0.55, emissive: 0x5a2600, emi: 0.35 });
        var steelM = K.mat(0x232e6b, { rough: 0.6, metal: 0.15, emissive: 0x0c143a, emi: 0.3 });
        var steelCap = K.mat(0x5580f5, { rough: 0.5, metal: 0.1, emissive: 0x1a3cc0, emi: 0.4 });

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
          var n = Math.max(1, list.length);
          var body = new THREE.InstancedMesh(K.boxGeo(CS * 0.98, h, CS * 0.98), bodyM, n);
          // 윗면은 살짝 들어간 밝은 판 → 진한 테두리 선 없이 부드러운 입체감
          var cap = new THREE.InstancedMesh(K.boxGeo(CS * 0.86, 0.14, CS * 0.86), capM, n);
          body.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          cap.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          for (var i = 0; i < list.length; i++) {
            var px = cx(list[i][0]), pz = cz(list[i][1]);
            m4.makeTranslation(px, h / 2, pz); body.setMatrixAt(i, m4);
            m4.makeTranslation(px, h + 0.01, pz); cap.setMatrixAt(i, m4);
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
          brick: makeInstanced(bricks, 1.55, brickM, brickCap, true),
          steel: makeInstanced(steels, 2.3, steelM, steelCap, false)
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
        var chest = new THREE.Mesh(K.boxGeo(1.04, 0.28, 0.74), K.mat(0xffd24a, { metal: 0.4, rough: 0.4 }));
        chest.position.y = 1.22; g.add(chest);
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
        g.userData = { gun: gun, armL: armL, armR: armR, body: body };
        return g;
      }

      function addShadow(g, r) {
        var sh = new THREE.Mesh(K.geo('mzShadow', function () { return new THREE.CircleGeometry(0.6, 14); }),
          new THREE.MeshBasicMaterial({ color: 0x05080f, transparent: true, opacity: 0.35, depthWrite: false }));
        sh.rotation.x = -Math.PI / 2;
        sh.scale.set(r, r, r);
        sh.position.y = 0.03;
        g.add(sh);
      }

      function makeEnemyMesh(kind) {
        var g = new THREE.Group();
        if (kind === 'slime') {
          addShadow(g, 1.0);
          var body = new THREE.Mesh(K.sphereGeo(0.55, 12), K.mat(0x22c55e, { rough: 0.5, emissive: 0x22c55e, emi: 0.3 }));
          body.scale.set(1, 0.85, 1); body.position.y = 0.6; g.add(body);
          var eL = new THREE.Mesh(K.sphereGeo(0.09, 8), K.mat(0xffffff, { basic: true })); eL.position.set(-0.18, 0.72, 0.45); g.add(eL);
          var eR = eL.clone(); eR.position.x = 0.18; g.add(eR);
          var pL = new THREE.Mesh(K.sphereGeo(0.045, 6), K.mat(0x101820, { basic: true })); pL.position.set(-0.18, 0.72, 0.52); g.add(pL);
          var pR = pL.clone(); pR.position.x = 0.18; g.add(pR);
          g.userData = { body: body, baseMat: body.material };
        } else if (kind === 'charger') {
          addShadow(g, 1.1);
          var b2 = new THREE.Mesh(K.boxGeo(0.85, 0.9, 0.7), K.mat(0xff8a3c, { rough: 0.55, emissive: 0x6a2a00, emi: 0.35 }));
          b2.position.y = 0.9; g.add(b2);
          var hd = new THREE.Mesh(K.sphereGeo(0.34, 10), K.mat(0xffd24a, { rough: 0.5 }));
          hd.position.y = 1.55; g.add(hd);
          var hornL = new THREE.Mesh(K.coneGeo(0.1, 0.5, 6), K.mat(0xfff0d0, { metal: 0.5, rough: 0.3 }));
          hornL.position.set(-0.28, 1.9, 0.1); hornL.rotation.z = 0.5; g.add(hornL);
          var hornR = hornL.clone(); hornR.position.x = 0.28; hornR.rotation.z = -0.5; g.add(hornR);
          var eye = new THREE.Mesh(K.boxGeo(0.5, 0.1, 0.08), K.mat(0xff2a2a, { basic: true })); eye.position.set(0, 1.58, 0.32); g.add(eye);
          var sh1 = new THREE.Mesh(K.boxGeo(0.3, 0.6, 0.7), K.mat(0xd9662a, { rough: 0.6 })); sh1.position.set(-0.58, 1.0, 0); g.add(sh1);
          var sh2 = sh1.clone(); sh2.position.x = 0.58; g.add(sh2);
          var l1 = new THREE.Mesh(K.boxGeo(0.24, 0.45, 0.26), K.mat(0x7a3a12)); l1.position.set(-0.2, 0.24, 0); g.add(l1);
          var l2 = l1.clone(); l2.position.x = 0.2; g.add(l2);
          g.userData = { body: b2, baseMat: b2.material, horns: [hornL, hornR] };
        } else if (kind === 'armored') {
          addShadow(g, 1.5);
          var b3 = new THREE.Mesh(K.boxGeo(1.2, 1.35, 1.05), K.mat(0x6a74a8, { metal: 0.6, rough: 0.4, emissive: 0x1a2040, emi: 0.4 }));
          b3.position.y = 1.15; g.add(b3);
          var plate = new THREE.Mesh(K.boxGeo(1.3, 0.36, 1.15), K.mat(0xe8d27a, { metal: 0.7, rough: 0.3, emissive: 0x4a3a00, emi: 0.35 }));
          plate.position.y = 1.7; g.add(plate);
          var hd3 = new THREE.Mesh(K.boxGeo(0.62, 0.52, 0.56), K.mat(0x3a4270, { metal: 0.5, rough: 0.4 })); hd3.position.y = 2.2; g.add(hd3);
          var eye3 = new THREE.Mesh(K.boxGeo(0.44, 0.12, 0.08), K.mat(0xd24aff, { basic: true })); eye3.position.set(0, 2.22, 0.3); g.add(eye3);
          var sp1 = new THREE.Mesh(K.coneGeo(0.14, 0.6, 5), K.mat(0xe8d27a, { metal: 0.6, rough: 0.3 })); sp1.position.set(-0.3, 2.75, 0); g.add(sp1);
          var sp2 = sp1.clone(); sp2.position.x = 0.3; g.add(sp2);
          var armL3 = new THREE.Mesh(K.cylGeo(0.22, 0.26, 0.9, 8), K.mat(0x4a547e, { metal: 0.5, rough: 0.4 })); armL3.position.set(-0.82, 1.05, 0); armL3.rotation.z = 0.2; g.add(armL3);
          var armR3 = armL3.clone(); armR3.position.x = 0.82; armR3.rotation.z = -0.2; g.add(armR3);
          var shield = new THREE.Mesh(K.boxGeo(0.14, 1.0, 1.1), K.mat(0xc9b06a, { metal: 0.6, rough: 0.35 })); shield.position.set(0, 1.1, 0.62); g.add(shield);
          var ll1 = new THREE.Mesh(K.boxGeo(0.36, 0.5, 0.4), K.mat(0x2a3050)); ll1.position.set(-0.3, 0.28, 0); g.add(ll1);
          var ll2 = ll1.clone(); ll2.position.x = 0.3; g.add(ll2);
          g.userData = { body: b3, baseMat: b3.material, shield: shield };
        } else {
          // shooter (원거리 사수) — 보랏빛 로브 · 머리 위 마젠타 표식 · 긴 마법 총열
          addShadow(g, 1.0);
          var robe = new THREE.Mesh(K.cylGeo(0.34, 0.62, 1.25, 9), K.mat(0xd24aff, { flat: true, rough: 0.6, emissive: 0x5a1488, emi: 0.45 }));
          robe.position.y = 0.7; g.add(robe);
          var belt = new THREE.Mesh(K.geo('mzShBelt', function () { return new THREE.TorusGeometry(0.45, 0.07, 5, 14); }), K.mat(0xffe27a, { basic: true }));
          belt.position.y = 0.95; belt.rotation.x = Math.PI / 2; g.add(belt);
          var hd4 = new THREE.Mesh(K.sphereGeo(0.3, 10), K.mat(0xf0d8c0, { rough: 0.8 })); hd4.position.y = 1.55; g.add(hd4);
          var hood = new THREE.Mesh(K.coneGeo(0.42, 0.62, 8), K.mat(0x8a35c8, { flat: true, rough: 0.6, emissive: 0x3a1060, emi: 0.5 })); hood.position.y = 1.9; g.add(hood);
          var eye4 = new THREE.Mesh(K.boxGeo(0.3, 0.09, 0.06), K.mat(0xffe27a, { basic: true })); eye4.position.set(0, 1.6, 0.27); g.add(eye4);
          var blaster = new THREE.Mesh(K.boxGeo(0.2, 0.2, 1.0), K.mat(0x2a3050, { metal: 0.6, rough: 0.3 })); blaster.position.set(0.52, 1.05, 0.36); g.add(blaster);
          var tipG = new THREE.Mesh(K.sphereGeo(0.16, 8), K.mat(0xff6ad5, { basic: true })); tipG.position.set(0.52, 1.05, 0.9); g.add(tipG);
          var tipGlow = new THREE.Sprite(shooterHaloMat); tipGlow.scale.set(0.9, 0.9, 1); tipGlow.position.set(0.52, 1.05, 0.9); g.add(tipGlow);
          var halo4 = new THREE.Sprite(shooterHaloMat); halo4.scale.set(1.5, 1.5, 1); halo4.position.y = 2.5; g.add(halo4);
          var ring4 = new THREE.Mesh(K.geo('mzShRing', function () { return new THREE.TorusGeometry(0.3, 0.06, 6, 18); }), K.mat(0xff8ae8, { basic: true }));
          ring4.position.y = 2.5; ring4.rotation.x = Math.PI / 2; g.add(ring4);
          g.userData = { body: robe, baseMat: robe.material, tip: tipG, tipGlow: tipGlow, halo: halo4, ring: ring4 };
        }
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
        var glow = new THREE.Sprite(new THREE.SpriteMaterial({
          map: K.glowTexture('rgba(255,220,120,.95)'), color: 0xffe27a, transparent: true, opacity: 0.8,
          blending: THREE.AdditiveBlending, depthWrite: false
        }));
        glow.scale.set(2.4, 2.4, 1); glow.position.y = 0.9; g.add(glow);
        var beam = new THREE.Mesh(K.geo('mzKeyBeam', function () { return new THREE.CylinderGeometry(0.12, 0.34, 5, 10, 1, true); }),
          new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false }));
        beam.position.y = 2.8; g.add(beam);
        return g;
      }

      function makeExitMesh() {
        var g = new THREE.Group();
        var arch = new THREE.Mesh(K.geo('exitArch', function () { return new THREE.TorusGeometry(0.8, 0.12, 6, 18, Math.PI); }), K.mat(0x34f5a5, { basic: true }));
        arch.position.y = 0.9; g.add(arch);
        var postL = new THREE.Mesh(K.boxGeo(0.18, 1.0, 0.18), K.mat(0x34f5a5, { basic: true }));
        postL.position.set(-0.8, 0.5, 0); g.add(postL);
        var postR = postL.clone(); postR.position.x = 0.8; g.add(postR);
        var glow = new THREE.Mesh(K.geo('exitGlow', function () { return new THREE.PlaneGeometry(1.7, 2.0); }),
          new THREE.MeshBasicMaterial({ color: 0x34f5a5, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
        glow.position.y = 0.9; g.add(glow);
        var beam = new THREE.Mesh(K.geo('mzExitBeam', function () { return new THREE.CylinderGeometry(0.3, 0.75, 6, 12, 1, true); }),
          new THREE.MeshBasicMaterial({ color: 0x34f5a5, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
        beam.position.y = 3.2; g.add(beam);
        g.userData = { glow: glow, arch: arch, beam: beam };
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

      var fx = K.makeParticles(scene, { max: 300 });
      var exitMesh = null;
      var keyMesh = null;
      var enemyMeshes = [];
      var respawnMeshes = [];
      var bombMeshes = [];
      var bulletMeshes = [];
      var enemyBulletMeshes = [];

      function newState() {
        return {
          status: 'playing', time: 0,
          score: 0, best: storedBest,
          stage: 1, hearts: 3, invuln: 0,
          phase: 'explore', mapInfo: null,
          player: { x: 0, z: 0, dir: { x: 0, z: -1 }, fireCd: 0, bombCd: 0, walk: 0 },
          enemies: [], bullets: [], enemyBullets: [], bombs: [], respawns: [],
          key: { got: false }, exitOpen: false,
          traps: [], trapSummary: { flame: 0, saw: 0 },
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
        var info = state.mapInfo;
        var where = info ? EXIT_LABEL[info.exitDir] : '출구';
        if (state.key.got) objectiveEl.textContent = '🚪 출구가 열렸습니다! ' + where + ' 출구로 탈출하세요!';
        else objectiveEl.textContent = '🔑 열쇠를 찾아 ' + where + ' 출구로 가세요';
        if (info) mapInfoEl.textContent = info.cols + '×' + info.rows + ' 미로 · 출구: ' + where +
          (state.traps && state.traps.length ? ' · 함정 ' + state.traps.length + '(화염 ' + state.trapSummary.flame + '·톱날 ' + state.trapSummary.saw + ')' : '');
      }

      function clearDynamic() {
        enemyMeshes.forEach(function (m) { scene.remove(m); });
        enemyMeshes = [];
        respawnMeshes.forEach(function (m) { scene.remove(m); });
        respawnMeshes = [];
        bombMeshes.forEach(function (b) { scene.remove(b.mesh); });
        bombMeshes = [];
        bulletMeshes.forEach(function (b) { scene.remove(b); });
        bulletMeshes = [];
        enemyBulletMeshes.forEach(function (b) { scene.remove(b); });
        enemyBulletMeshes = [];
        if (exitMesh) { scene.remove(exitMesh); exitMesh = null; }
        if (keyMesh) { scene.remove(keyMesh); keyMesh = null; }
        fx.clear();
        if (state) {
          state.enemies.forEach(function (en) { if (en.aimMesh) { scene.remove(en.aimMesh); en.aimMesh = null; } });
          state.respawns.forEach(function (rs) { if (rs.mesh) { scene.remove(rs.mesh); rs.mesh = null; } });
          state.enemies = []; state.bullets = []; state.enemyBullets = []; state.bombs = []; state.respawns = [];
        }
      }

      /* ── 적 정의·소환 · 처치된 적 부활 ───────────────── */
      var ENEMY_DEFS = {
        slime: { hp: 2, speed: 1.8, r: 0.55, score: 120, touch: 1, label: '슬라임', color: 0x7dffa8 },
        charger: { hp: 5, speed: 2.0, charge: 4.0, r: 0.62, score: 230, touch: 1, label: '돌격병', color: 0xffb04a },
        armored: { hp: 13, speed: 1.25, r: 0.85, score: 480, touch: 1, label: '장갑병', color: 0xd24aff },
        shooter: { hp: 4, speed: 1.7, r: 0.58, score: 320, touch: 1, label: '마법 사수', color: 0xff8ae8 }
      };

      function spawnEnemy(kind, c, r) {
        if (c === undefined || c === null || r === undefined || r === null) return null;
        if (tileAt(c, r) !== FLOOR) return null;
        var def = ENEMY_DEFS[kind];
        if (!def) return null;
        var m = makeEnemyMesh(kind);
        m.position.set(cx(c), 0, cz(r));
        scene.add(m);
        enemyMeshes.push(m);
        var n = state.stage;
        var hpScale = 1 + Math.max(0, n - 1) * 0.12;
        var hp = Math.ceil(def.hp * hpScale);
        var en = {
          kind: kind, mesh: m, c: c, r: r, homeC: c, homeR: r, x: cx(c), z: cz(r),
          hp: hp, maxHp: hp,
          speed: def.speed + n * 0.06, charge: def.charge || 0, rad: def.r,
          score: def.score, t: rand(0, 6), hit: 0, fireCd: 1.0 + rand(0, 1.2),
          stunned: 0, dirX: 0, dirZ: 0, aimT: 0, aimMesh: null, dead: false
        };
        state.enemies.push(en);
        return en;
      }

      function cellOfWorld(x, z) {
        return [Math.floor((x + (COLS / 2) * CS) / CS), Math.floor((z + (ROWS / 2) * CS) / CS)];
      }
      /* 부활 칸 조건: 통로 · 플레이어와 안전 거리(맨해튼 4칸↑ & 직선 3.6칸↑) · 다른 적·예약 칸과 안 겹침 */
      function respawnCellOk(c, r, self) {
        if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return false;
        if (tileAt(c, r) !== FLOOR) return false;
        if (trapAtCell(c, r)) return false;   // mz2: 함정 칸은 부활 칸에서 제외
        var p = state.player;
        var pc = cellOfWorld(p.x, p.z);
        if (Math.abs(c - pc[0]) + Math.abs(r - pc[1]) < RESPAWN_GAP) return false;
        var wx = cx(c), wz = cz(r);
        if (Math.hypot(wx - p.x, wz - p.z) < CS * 3.6) return false;
        var info = state.mapInfo;
        if (info && !state.key.got && c === info.keyC && r === info.keyR) return false;
        for (var i = 0; i < state.enemies.length; i++) {
          var en = state.enemies[i];
          if (Math.hypot(en.x - wx, en.z - wz) < CS * 0.95) return false;
        }
        for (var j = 0; j < state.respawns.length; j++) {
          var o = state.respawns[j];
          if (o === self) continue;
          var sep = Math.abs(o.c - c) + Math.abs(o.r - r);
          if (sep < (o.mesh ? 3 : 2)) return false;   // 예고 중인 칸은 3칸, 아직 먼 예약은 같은·바로 옆 칸만 피함
        }
        return true;
      }
      function findRespawnCell(rs) {
        // 1) 원래 스폰 지점이 여전히 안전한 통로면 그곳
        if (respawnCellOk(rs.homeC, rs.homeR, rs)) return [rs.homeC, rs.homeR];
        // 2) 빈 통로 칸 중 원래 스폰 지점에서 가까운 곳
        var best = null, bestD = Infinity;
        for (var t = 0; t < 120; t++) {
          var c = 1 + Math.floor(Math.random() * (COLS - 2));
          var r = 1 + Math.floor(Math.random() * (ROWS - 2));
          if (!respawnCellOk(c, r, rs)) continue;
          var d = Math.abs(c - rs.homeC) + Math.abs(r - rs.homeR);
          if (d < bestD) { bestD = d; best = [c, r]; if (d <= 2) break; }
        }
        if (best) return best;
        // 3) 그래도 없으면 전체 칸 중 플레이어에서 가장 먼 통로 칸
        var pc = cellOfWorld(state.player.x, state.player.z);
        var far = null, farD = -1;
        for (var rr = 1; rr < ROWS - 1; rr++) {
          for (var cc = 1; cc < COLS - 1; cc++) {
            if (tileAt(cc, rr) !== FLOOR) continue;
            var dd = Math.abs(cc - pc[0]) + Math.abs(rr - pc[1]);
            if (dd > farD) { farD = dd; far = [cc, rr]; }
          }
        }
        return far;
      }
      function makeRespawnMesh(kind) {
        var col = (ENEMY_DEFS[kind] || ENEMY_DEFS.slime).color;
        var g = new THREE.Group();
        var ringMat = K.mat(col, { basic: true });
        var ring = new THREE.Mesh(K.geo('mzRespawnRing', function () { return new THREE.TorusGeometry(0.62, 0.07, 6, 20); }), ringMat);
        ring.rotation.x = Math.PI / 2; ring.position.y = 0.09; g.add(ring);
        var ring2 = new THREE.Mesh(K.geo('mzRespawnRing2', function () { return new THREE.TorusGeometry(0.36, 0.05, 6, 16); }), ringMat);
        ring2.rotation.x = Math.PI / 2; ring2.position.y = 0.12; g.add(ring2);
        var beam = new THREE.Mesh(K.geo('mzRespawnBeam', function () { return new THREE.CylinderGeometry(0.1, 0.52, 5.5, 10, 1, true); }),
          new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
        beam.position.y = 2.75; g.add(beam);
        var glowMat = new THREE.SpriteMaterial({
          map: K.glowTexture('rgba(255,255,255,.95)'), color: col, transparent: true, opacity: 0.8, depthWrite: false
        });
        var glow = new THREE.Sprite(glowMat);
        glow.scale.set(1.6, 1.6, 1); glow.position.y = 0.85; g.add(glow);
        var sparks = [];
        for (var i = 0; i < 3; i++) {
          var sp = new THREE.Sprite(glowMat);
          sp.scale.set(0.34, 0.34, 1); g.add(sp); sparks.push(sp);
        }
        g.userData = { ring: ring, ring2: ring2, beam: beam, glow: glow, sparks: sparks };
        return g;
      }
      function queueRespawn(en) {
        var homeOk = tileAt(en.homeC, en.homeR) === FLOOR;
        state.respawns.push({
          kind: en.kind, homeC: en.homeC, homeR: en.homeR,
          c: homeOk ? en.homeC : en.c, r: homeOk ? en.homeR : en.r,
          t: rand(RESPAWN_MIN, RESPAWN_MAX), mesh: null
        });
      }


      /* ── mz2: 통로 함정 — 주기적 화염 그릴 · 들락날락 톱날 ───────────────────── */
      var sawBladeGeo = null;
      function getSawBladeGeo() {
        if (sawBladeGeo) return sawBladeGeo;
        var shape = new THREE.Shape();
        var teeth = 14;
        for (var i = 0; i < teeth * 2; i++) {
          var a = (i / (teeth * 2)) * TAU;
          var rad = (i % 2 === 0) ? 0.86 : 0.64;
          var px = Math.cos(a) * rad, py = Math.sin(a) * rad;
          if (i === 0) shape.moveTo(px, py); else shape.lineTo(px, py);
        }
        shape.closePath();
        var g = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false });
        g.translate(0, 0, -0.06);
        g.rotateX(-Math.PI / 2);
        sawBladeGeo = g;
        return g;
      }
      var trapRingGeo = null;
      function getTrapRingGeo() {
        if (!trapRingGeo) trapRingGeo = new THREE.RingGeometry(0.84, 1.08, 32);
        return trapRingGeo;
      }
      function trapAtCell(c, r) {
        if (!state || !state.traps) return false;
        for (var i = 0; i < state.traps.length; i++) {
          if (state.traps[i].c === c && state.traps[i].r === r) return true;
        }
        return false;
      }
      function trapFloorNeighbors(c, r) {
        var n = 0, t;
        t = tileAt(c + 1, r); if (t === FLOOR || t === EXIT) n++;
        t = tileAt(c - 1, r); if (t === FLOOR || t === EXIT) n++;
        t = tileAt(c, r + 1); if (t === FLOOR || t === EXIT) n++;
        t = tileAt(c, r - 1); if (t === FLOOR || t === EXIT) n++;
        return n;
      }
      function bfsCellPath(sc, sr, tc, tr) {
        var prev = new Int32Array(COLS * ROWS); prev.fill(-1);
        var q = [sr * COLS + sc]; prev[q[0]] = q[0];
        for (var qi = 0; qi < q.length; qi++) {
          var idx = q[qi];
          if (idx === tr * COLS + tc) break;
          var cc = idx % COLS, rr = (idx - cc) / COLS;
          for (var k = 0; k < 4; k++) {
            var nc = cc + (k === 0 ? 1 : k === 1 ? -1 : 0);
            var nr = rr + (k === 2 ? 1 : k === 3 ? -1 : 0);
            if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS) continue;
            var ni = nr * COLS + nc;
            if (prev[ni] !== -1) continue;
            var tt = grid[ni];
            if (tt === STEEL || tt === BRICK) continue;
            prev[ni] = idx;
            q.push(ni);
          }
        }
        var goal = tr * COLS + tc;
        if (prev[goal] === -1) return null;
        var out = [], cur = goal;
        while (cur !== prev[cur]) { var c2 = cur % COLS; out.push([c2, (cur - c2) / COLS]); cur = prev[cur]; }
        var c0 = cur % COLS; out.push([c0, (cur - c0) / COLS]);
        out.reverse();
        return out;
      }

      function makeFlameTrap(c, r, cfg) {
        var x = cx(c), z = cz(r);
        var g = new THREE.Group(); g.position.set(x, 0, z); trapGroup.add(g);
        var rim = new THREE.Mesh(K.boxGeo(1.66, 0.09, 1.66), new THREE.MeshStandardMaterial({ color: 0x3a4258, roughness: 0.55, metalness: 0.35 }));
        rim.position.y = 0.05; g.add(rim);
        var pit = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 1.38), new THREE.MeshBasicMaterial({ color: 0x090b12 }));
        pit.rotation.x = -Math.PI / 2; pit.position.y = 0.105; g.add(pit);
        var slatMat = new THREE.MeshStandardMaterial({ color: 0x9aa5ba, roughness: 0.38, metalness: 0.55 });
        for (var si = -2; si <= 2; si++) {
          var slat = new THREE.Mesh(K.boxGeo(1.34, 0.06, 0.12), slatMat);
          slat.position.set(0, 0.125, si * 0.26); g.add(slat);
        }
        var glowMat = new THREE.MeshBasicMaterial({ color: 0xff7a1c, transparent: true, opacity: 0, depthWrite: false });
        var glowPlate = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 1.36), glowMat);
        glowPlate.rotation.x = -Math.PI / 2; glowPlate.position.y = 0.11; g.add(glowPlate);
        var ringMat = new THREE.MeshBasicMaterial({ color: 0xffa23a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
        var ring = new THREE.Mesh(getTrapRingGeo(), ringMat);
        ring.rotation.x = -Math.PI / 2; ring.position.y = 0.065; g.add(ring);
        var flameGroup = new THREE.Group(); flameGroup.position.y = 0.12; g.add(flameGroup);
        var cones = [];
        var spec = [[0.74, 2.25, 0xff5a10, 0.85], [0.52, 1.85, 0xffa51e, 0.9], [0.32, 1.4, 0xfff2b0, 0.95]];
        for (var fi = 0; fi < spec.length; fi++) {
          var fm = new THREE.MeshBasicMaterial({ color: spec[fi][2], transparent: true, opacity: 0, depthWrite: false });
          var cone = new THREE.Mesh(K.coneGeo(spec[fi][0], spec[fi][1], 10), fm);
          cone.position.y = spec[fi][1] * 0.5;
          flameGroup.add(cone);
          cones.push({ mesh: cone, mat: fm, h: spec[fi][1], baseOp: spec[fi][3], ph: fi * 1.7 });
        }
        flameGroup.visible = false;
        var sprMat = new THREE.SpriteMaterial({ map: K.glowTexture('rgba(255,170,60,.95)'), color: 0xff9a2e, transparent: true, opacity: 0, depthWrite: false });
        var glow = new THREE.Sprite(sprMat); glow.scale.set(2.8, 2.8, 1); glow.position.y = 0.8; g.add(glow);
        // 세로로 쌓은 불꽃 글로우(위에서 내려다보는 시점에서도 불기둥이 또렷하게 보이도록)
        var coreMat = new THREE.SpriteMaterial({ map: K.glowTexture('rgba(255,238,170,.95)'), color: 0xffc24a, transparent: true, opacity: 0, depthWrite: false });
        var coreSprites = [];
        for (var cs2 = 0; cs2 < 3; cs2++) {
          var csp = new THREE.Sprite(coreMat.clone());
          csp.position.y = 0.5 + cs2 * 0.62;
          csp.scale.set(1.9 - cs2 * 0.35, 1.9 - cs2 * 0.35, 1);
          g.add(csp); coreSprites.push(csp);
        }
        return { kind: 'flame', c: c, r: r, x: x, z: z, group: g, phase: 'idle', cycle: 0, didHit: false,
          warn: cfg.warn, active: cfg.active, idle: cfg.idle, period: cfg.warn + cfg.active + cfg.idle,
          parts: { glowMat: glowMat, ringMat: ringMat, cones: cones, sprMat: sprMat, flameGroup: flameGroup, ring: ring, coreSprites: coreSprites } };
      }

      function makeSawTrap(c, r, cfg) {
        var x = cx(c), z = cz(r);
        var lf = tileAt(c - 1, r), rt = tileAt(c + 1, r);
        var alongX = (lf === FLOOR || lf === EXIT) && (rt === FLOOR || rt === EXIT);   // 통로가 좌우로 뻗음 → 슬롯은 앞뒤(z)로
        var g = new THREE.Group(); g.position.set(x, 0, z); trapGroup.add(g);
        var slotGroup = new THREE.Group(); g.add(slotGroup);
        var frameMat = new THREE.MeshStandardMaterial({ color: 0x444d63, roughness: 0.5, metalness: 0.45 });
        var darkMat = new THREE.MeshBasicMaterial({ color: 0x07090f });
        var capMat = new THREE.MeshBasicMaterial({ color: 0xffb020 });
        if (alongX) {
          var fr = new THREE.Mesh(K.boxGeo(0.56, 0.09, 1.78), frameMat); fr.position.y = 0.05; slotGroup.add(fr);
          var sl = new THREE.Mesh(K.boxGeo(0.34, 0.02, 1.58), darkMat); sl.position.y = 0.105; slotGroup.add(sl);
          var capA = new THREE.Mesh(K.boxGeo(0.62, 0.06, 0.13), capMat); capA.position.set(0, 0.1, 0.84); slotGroup.add(capA);
          var capB = new THREE.Mesh(K.boxGeo(0.62, 0.06, 0.13), capMat); capB.position.set(0, 0.1, -0.84); slotGroup.add(capB);
        } else {
          var fr2 = new THREE.Mesh(K.boxGeo(1.78, 0.09, 0.56), frameMat); fr2.position.y = 0.05; slotGroup.add(fr2);
          var sl2 = new THREE.Mesh(K.boxGeo(1.58, 0.02, 0.34), darkMat); sl2.position.y = 0.105; slotGroup.add(sl2);
          var capC = new THREE.Mesh(K.boxGeo(0.13, 0.06, 0.62), capMat); capC.position.set(0.84, 0.1, 0); slotGroup.add(capC);
          var capD = new THREE.Mesh(K.boxGeo(0.13, 0.06, 0.62), capMat); capD.position.set(-0.84, 0.1, 0); slotGroup.add(capD);
        }
        var ringMat = new THREE.MeshBasicMaterial({ color: 0xffb020, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
        var ring = new THREE.Mesh(getTrapRingGeo(), ringMat);
        ring.rotation.x = -Math.PI / 2; ring.position.y = 0.065; g.add(ring);
        var holder = new THREE.Group(); g.add(holder);
        var bladeMat = new THREE.MeshStandardMaterial({ color: 0xf2f6ff, roughness: 0.25, metalness: 0.7, emissive: 0x3a465e, emissiveIntensity: 0.85 });
        var blade = new THREE.Mesh(getSawBladeGeo(), bladeMat); holder.add(blade);
        var hub = new THREE.Mesh(K.cylGeo(0.22, 0.22, 0.16, 12), new THREE.MeshBasicMaterial({ color: 0xd62828 })); hub.position.y = 0.08; holder.add(hub);
        holder.visible = false;
        var sprMat = new THREE.SpriteMaterial({ map: K.glowTexture('rgba(255,180,70,.95)'), color: 0xffb43a, transparent: true, opacity: 0, depthWrite: false });
        var glow = new THREE.Sprite(sprMat); glow.scale.set(2.6, 2.6, 1); glow.position.y = 0.6; g.add(glow);
        return { kind: 'saw', c: c, r: r, x: x, z: z, ax: alongX ? 'z' : 'x', group: g, slotGroup: slotGroup, holder: holder,
          phase: 'idle', cycle: 0, didHit: false, hitX: x, hitZ: z,
          warn: cfg.warn, active: cfg.active, idle: cfg.idle, period: cfg.warn + cfg.active + cfg.idle,
          parts: { ringMat: ringMat, sprMat: sprMat } };
      }

      function buildTraps(info, n) {
        while (trapGroup.children.length) trapGroup.remove(trapGroup.children[0]);
        state.traps = [];
        state.trapSummary = { flame: 0, saw: 0 };
        var total = Math.min(16, 4 + n * 2);          // 스테이지 1: 6개 → 6: 16개
        var nf = Math.ceil(total / 2), ns = total - nf;
        var pathSet = {};
        var p1 = bfsCellPath(info.startC, info.startR, info.keyC, info.keyR) || [];
        var p2 = bfsCellPath(info.keyC, info.keyR, info.exitC, info.exitR) || [];
        var pi, pj;
        for (pi = 0; pi < p1.length; pi++) pathSet[p1[pi][0] + ',' + p1[pi][1]] = 1;
        for (pj = 0; pj < p2.length; pj++) pathSet[p2[pj][0] + ',' + p2[pj][1]] = 1;
        var pathCands = [], otherCands = [];
        for (var r = 1; r < ROWS - 1; r++) {
          for (var c = 1; c < COLS - 1; c++) {
            if (tileAt(c, r) !== FLOOR) continue;
            if (c === info.startC && r === info.startR) continue;
            if (c === info.keyC && r === info.keyR) continue;
            if (Math.abs(c - info.startC) + Math.abs(r - info.startR) <= TRAP_SAFE) continue;   // 시작 지점 안전 구역
            if (Math.abs(c - info.exitC) + Math.abs(r - info.exitR) <= TRAP_SAFE) continue;     // 출구 직전 안전 구역
            if (trapFloorNeighbors(c, r) < 2) continue;                                          // 막다른 주머니 제외
            (pathSet[c + ',' + r] ? pathCands : otherCands).push([c, r]);
          }
        }
        shuffle(pathCands); shuffle(otherCands);
        var chosen = [];
        function take(list, spacing) {
          for (var i = 0; i < list.length && chosen.length < total; i++) {
            var cc = list[i], ok = true;
            for (var k = 0; k < chosen.length; k++) {
              if (Math.abs(chosen[k][0] - cc[0]) + Math.abs(chosen[k][1] - cc[1]) < spacing) { ok = false; break; }
            }
            if (!ok) continue;
            chosen.push(cc);
            list.splice(i, 1); i--;
          }
        }
        take(pathCands, TRAP_SPACING);
        take(otherCands, TRAP_SPACING);
        if (chosen.length < total) { take(pathCands, 2); take(otherCands, 2); }

        // 스테이지가 올라갈수록 예고·발동은 짧아지고(빨라짐) 꺼짐 창도 좁아진다
        var flameWarn = Math.max(0.62, 0.95 - (n - 1) * 0.055);
        var flameAct  = Math.max(0.45, 0.72 - (n - 1) * 0.045);
        var flameIdle = Math.max(0.75, 1.65 - (n - 1) * 0.15);
        var sawWarn   = Math.max(0.60, 0.90 - (n - 1) * 0.05);
        var sawAct    = Math.max(0.72, 1.05 - (n - 1) * 0.055);
        var sawIdle   = Math.max(0.80, 1.75 - (n - 1) * 0.15);

        var kinds = [];
        for (var a = 0; a < nf; a++) kinds.push('flame');
        for (var b2 = 0; b2 < ns; b2++) kinds.push('saw');
        shuffle(kinds);
        for (var ci = 0; ci < chosen.length; ci++) {
          var kind = kinds[ci % kinds.length];
          var cfg = kind === 'flame'
            ? { warn: flameWarn, active: flameAct, idle: flameIdle }
            : { warn: sawWarn, active: sawAct, idle: sawIdle };
          var tp = kind === 'flame' ? makeFlameTrap(chosen[ci][0], chosen[ci][1], cfg) : makeSawTrap(chosen[ci][0], chosen[ci][1], cfg);
          tp.cycle = tp.warn + tp.active + rand(0, tp.idle);   // 모두 '꺼짐' 상태에서 서로 다른 위상으로 시작
          state.traps.push(tp);
          state.trapSummary[kind]++;
        }
        return chosen.length;
      }

      function updateTraps(dt) {
        var p = state.player;
        for (var i = 0; i < state.traps.length; i++) {
          var tp = state.traps[i];
          tp.cycle += dt;
          if (tp.cycle >= tp.period) tp.cycle -= tp.period;
          var ph, prog;
          if (tp.cycle < tp.warn) { ph = 'warn'; prog = tp.cycle / tp.warn; }
          else if (tp.cycle < tp.warn + tp.active) { ph = 'active'; prog = (tp.cycle - tp.warn) / tp.active; }
          else { ph = 'idle'; prog = (tp.cycle - tp.warn - tp.active) / tp.idle; }
          if (ph !== tp.phase) {
            if (ph === 'warn') SND.play('tick');
            else if (ph === 'active') SND.play(tp.kind === 'flame' ? 'whoosh' : 'slash');
            tp.phase = ph;
            if (ph === 'active') tp.didHit = false;
          }
          var pt = tp.parts;
          if (tp.kind === 'flame') {
            if (ph === 'warn') {
              var blink = Math.abs(Math.sin(state.time * 18));
              pt.glowMat.opacity = 0.25 + 0.55 * blink;
              pt.ringMat.opacity = 0.3 + 0.55 * Math.abs(Math.sin(state.time * 15));
              pt.ring.scale.setScalar(0.86 + 0.2 * prog);
              pt.sprMat.opacity = 0.1 + 0.22 * blink;
              pt.flameGroup.visible = false;
              for (var cs3 = 0; cs3 < pt.coreSprites.length; cs3++) pt.coreSprites[cs3].material.opacity = 0;
              tp.didHit = false;
            } else if (ph === 'active') {
              var env = Math.max(0, Math.min(1, prog / 0.14) * Math.min(1, (1 - prog) / 0.2));
              pt.glowMat.opacity = 1;
              pt.ringMat.opacity = 0.8 * env;
              pt.ring.scale.setScalar(1);
              pt.sprMat.opacity = 0.85 * env;
              pt.flameGroup.visible = true;
              for (var cs4 = 0; cs4 < pt.coreSprites.length; cs4++) {
                pt.coreSprites[cs4].material.opacity = (0.8 - cs4 * 0.16) * env;
                pt.coreSprites[cs4].position.y = 0.5 + cs4 * 0.62 * env;
              }
              for (var fc = 0; fc < pt.cones.length; fc++) {
                var cc = pt.cones[fc];
                var fl = 0.82 + 0.18 * Math.sin(state.time * 34 + cc.ph);
                var sy = Math.max(0.05, env * fl * 1.08);
                cc.mesh.scale.set(0.8 + 0.25 * env, sy, 0.8 + 0.25 * env);
                cc.mesh.position.y = cc.h * sy * 0.5;
                cc.mat.opacity = cc.baseOp * env;
              }
              tp.fxT = (tp.fxT || 0) - dt;
              if (tp.fxT <= 0) {
                tp.fxT = 0.06;
                fx.burst(tp.x + rand(-0.35, 0.35), 0.25, tp.z + rand(-0.35, 0.35), 0xffa028, 2, 2.2, { gravity: -3.5, spreadY: 1.3, spreadZ: 0.6, min: 0.08, max: 0.2, life: 0.7 });
              }
              if (!tp.didHit && state.invuln <= 0 && state.status === 'playing' && Math.hypot(p.x - tp.x, p.z - tp.z) < FLAME_HIT_R) {
                if (hurtPlayer('flame')) tp.didHit = true;
              }
            } else {
              pt.glowMat.opacity = Math.max(0, pt.glowMat.opacity - dt * 6);
              pt.ringMat.opacity = 0;
              pt.sprMat.opacity = 0;
              pt.flameGroup.visible = false;
              for (var cs5 = 0; cs5 < pt.coreSprites.length; cs5++) pt.coreSprites[cs5].material.opacity = 0;
              tp.didHit = false;
            }
          } else {
            if (ph === 'warn') {
              var j = 0.022 + 0.03 * prog;
              tp.slotGroup.position.x = Math.sin(state.time * 58) * j;
              tp.slotGroup.position.z = Math.cos(state.time * 64) * j;
              pt.ringMat.opacity = 0.32 + 0.52 * Math.abs(Math.sin(state.time * 18));
              pt.sprMat.opacity = 0.14 + 0.28 * Math.abs(Math.sin(state.time * 20));
              tp.holder.visible = false;
              tp.fxT = (tp.fxT || 0) - dt;
              if (tp.fxT <= 0) {
                tp.fxT = 0.12;
                fx.burst(tp.x, 0.14, tp.z, 0xffc83d, 1, 1.6, { gravity: 4, spreadY: 1.1, spreadZ: 0.5, min: 0.07, max: 0.14, life: 0.45 });
              }
              tp.didHit = false;
            } else if (ph === 'active') {
              tp.slotGroup.position.x = 0; tp.slotGroup.position.z = 0;
              var rise = Math.min(1, prog / 0.14), fall = Math.min(1, (1 - prog) / 0.16);
              var hRatio = Math.max(0, Math.min(rise, fall));
              var off = Math.sin(prog * TAU * 1.5) * SAW_SWEEP * hRatio;
              tp.hitX = tp.x + (tp.ax === 'x' ? off : 0);
              tp.hitZ = tp.z + (tp.ax === 'z' ? off : 0);
              tp.holder.visible = hRatio > 0.02;
              tp.holder.position.set(tp.ax === 'x' ? off : 0, hRatio * 0.72, tp.ax === 'z' ? off : 0);
              tp.holder.rotation.y = state.time * 30;
              pt.ringMat.opacity = 0.8 * hRatio;
              pt.sprMat.opacity = 0.5 * hRatio;
              tp.fxT2 = (tp.fxT2 || 0) - dt;
              if (tp.fxT2 <= 0 && hRatio > 0.4) {
                tp.fxT2 = 0.09;
                fx.burst(tp.hitX, 0.2, tp.hitZ, 0xe8eefb, 1, 2.4, { gravity: 5, spreadY: 1.2, spreadZ: 0.7, min: 0.07, max: 0.16, life: 0.4 });
              }
              if (!tp.didHit && hRatio > 0.45 && state.invuln <= 0 && state.status === 'playing' && Math.hypot(p.x - tp.hitX, p.z - tp.hitZ) < SAW_HIT_R) {
                if (hurtPlayer('saw')) tp.didHit = true;
              }
            } else {
              tp.slotGroup.position.x = 0; tp.slotGroup.position.z = 0;
              tp.holder.visible = false;
              tp.hitX = tp.x; tp.hitZ = tp.z;
              pt.ringMat.opacity = 0;
              pt.sprMat.opacity = 0;
              tp.didHit = false;
            }
          }
        }
      }

      function stageAccent(n) {
        var cols = [0x28b4d8, 0xd89a22, 0x4fc78a, 0x9a5cd8];
        return cols[(n - 1) % 4];
      }
      function startStage(n) {
        state.stage = n;
        var info = generate(n);
        buildWalls();
        // 바닥·장식 크기를 미로 크기에 맞춤
        var W2 = COLS * CS, D2 = ROWS * CS;
        floorMesh.geometry.dispose();
        floorMesh.geometry = new THREE.PlaneGeometry(W2, D2);
        floorTex.repeat.set(COLS, ROWS);
        apron.geometry.dispose();
        apron.geometry = new THREE.PlaneGeometry(W2 + 36, D2 + 36);
        apronTex.repeat.set(26, 24);
        while (decoGroup.children.length) decoGroup.remove(decoGroup.children[0]);
        // 미로 바깥을 두르는 장식 외곽 성벽 + 네온 라인 (빈 공간 없이 채움)
        var wallMat = K.mat(0x2b3960, { rough: 0.85, flat: true });
        var neonMat = K.mat(stageAccent(n), { basic: true });
        [[0, 1], [0, -1]].forEach(function (sd) {
          var w = new THREE.Mesh(K.boxGeo(W2 + 8.6, 2.2, 1.5), wallMat);
          w.position.set(0, 1.1, sd[1] * (D2 / 2 + 2.3));
          decoGroup.add(w);
          var nl = new THREE.Mesh(K.boxGeo(W2 + 8.8, 0.16, 1.6), neonMat);
          nl.position.set(0, 2.28, sd[1] * (D2 / 2 + 2.3));
          decoGroup.add(nl);
        });
        [[1, 0], [-1, 0]].forEach(function (sd) {
          var w = new THREE.Mesh(K.boxGeo(1.5, 2.2, D2 + 7.4), wallMat);
          w.position.set(sd[0] * (W2 / 2 + 2.3), 1.1, 0);
          decoGroup.add(w);
          var nl = new THREE.Mesh(K.boxGeo(1.6, 0.16, D2 + 7.6), neonMat);
          nl.position.set(sd[0] * (W2 / 2 + 2.3), 2.28, 0);
          decoGroup.add(nl);
        });
        // 외곽 벽 위 등불 (주기적으로 배치해 색감 추가)
        for (var lx = -Math.floor(W2 / 6); lx <= Math.floor(W2 / 6); lx++) {
          [1, -1].forEach(function (sd) {
            var lamp = new THREE.Mesh(K.boxGeo(0.34, 0.34, 0.34), neonMat);
            lamp.position.set(lx * 6, 2.55, sd * (D2 / 2 + 2.3));
            decoGroup.add(lamp);
          });
        }
        for (var lz = -Math.floor(D2 / 6); lz <= Math.floor(D2 / 6); lz++) {
          [1, -1].forEach(function (sd) {
            var lamp2 = new THREE.Mesh(K.boxGeo(0.34, 0.34, 0.34), neonMat);
            lamp2.position.set(sd * (W2 / 2 + 2.3), 2.55, lz * 6);
            decoGroup.add(lamp2);
          });
        }
        // 미로 바깥 네 모서리 장식 탑 (빈 공간 채움)
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s, i) {
          var tower = new THREE.Mesh(K.cylGeo(0.9, 1.2, 5.5, 8), K.mat(i % 2 ? 0x4a5578 : 0x3a4568, { rough: 0.8, flat: true }));
          tower.position.set(s[0] * (W2 / 2 + 3.4), 2.75, s[1] * (D2 / 2 + 3.4));
          decoGroup.add(tower);
          var roof = new THREE.Mesh(K.coneGeo(1.3, 1.6, 8), K.mat(0x2a3355, { rough: 0.8, flat: true }));
          roof.position.set(s[0] * (W2 / 2 + 3.4), 6.3, s[1] * (D2 / 2 + 3.4));
          decoGroup.add(roof);
          var gemL = new THREE.Mesh(K.sphereGeo(0.22, 8), K.mat(i % 2 ? 0x7df3ff : 0xffc83d, { basic: true }));
          gemL.position.set(s[0] * (W2 / 2 + 3.4), 7.4, s[1] * (D2 / 2 + 3.4));
          decoGroup.add(gemL);
        });

        state.mapInfo = info;
        state.phase = 'explore';
        state.key = { got: false };
        state.exitOpen = false;
        state.status = 'playing';
        state.clearT = 0;
        state.invuln = 1.0;
        state.hearts = Math.min(3, state.hearts + (n > 1 ? 1 : 0));
        state.player.x = cx(info.startC);
        state.player.z = cz(info.startR);
        state.player.dir = { x: 0, z: -1 };
        camX = state.player.x; camZ = state.player.z;

        clearDynamic();
        buildTraps(info, n);

        exitMesh = makeExitMesh();
        exitMesh.position.set(cx(info.exitC), 0, cz(info.exitR));
        // 출구 쪽을 바라보게 회전
        var rot = { right: Math.PI / 2, left: -Math.PI / 2, down: 0, up: Math.PI }[info.exitDir];
        exitMesh.rotation.y = rot;
        scene.add(exitMesh);
        keyMesh = makeKeyMesh();
        keyMesh.position.set(cx(info.keyC), 0, cz(info.keyR));
        scene.add(keyMesh);

        // ── 적 배치: 약함·중간·강함·원거리 4종
        function pickFloorCell(minFromStart, minFromExit, requireDist) {
          for (var t = 0; t < 500; t++) {
            var c = 1 + Math.floor(Math.random() * (COLS - 2));
            var r = 1 + Math.floor(Math.random() * (ROWS - 2));
            if (tileAt(c, r) !== FLOOR) continue;
            if (trapAtCell(c, r)) continue;
            var ds = Math.abs(c - info.startC) + Math.abs(r - info.startR);
            var de = Math.abs(c - info.exitC) + Math.abs(r - info.exitR);
            if (ds < minFromStart || de < minFromExit) continue;
            if (requireDist && requireDist(c, r)) continue;
            return [c, r];
          }
          return null;
        }
        var occupied = {};
        occupied[info.startC + ',' + info.startR] = 1;
        function place(kind) {
          for (var t = 0; t < 200; t++) {
            var cell = pickFloorCell(5, 3, function (c, r) { return occupied[c + ',' + r] || (c === info.keyC && r === info.keyR); });
            if (!cell) return;
            occupied[cell[0] + ',' + cell[1]] = 1;
            spawnEnemy(kind, cell[0], cell[1]);
            return;
          }
        }
        var nSlime = 2 + n;
        var nCharger = 1 + Math.floor(n / 2);
        var nArmored = 1 + Math.floor(n / 3);
        var nShooter = 2 + Math.floor(n / 2);
        for (var i1 = 0; i1 < nSlime; i1++) place('slime');
        for (var i2 = 0; i2 < nCharger; i2++) place('charger');
        for (var i3 = 0; i3 < nArmored; i3++) place('armored');
        for (var i4 = 0; i4 < nShooter; i4++) place('shooter');

        updateObjective();
        banner('STAGE ' + n + ' · ' + info.cols + '×' + info.rows + ' 미로 · 출구 ' + EXIT_LABEL[info.exitDir], 'stage', 2.2);
        updateHud();
      }

      function gameOver(reason) {
        state.enemies.forEach(function (en) { hideAimLine(en); });
        SND.play('gameover');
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
        state.enemies.forEach(function (en) { hideAimLine(en); });
        SND.play('clear');
        state.phase = 'clear';
        state.clearT = 0;
        state.score += 400 * state.stage;
        banner('STAGE ' + state.stage + ' CLEAR!', 'clear', 2.6);
      }

      function openExit() {
        if (state.exitOpen) return;
        SND.play('upgrade');
        state.exitOpen = true;
        state.score += 300;
        banner('출구 개방!', 'clear', 1.6);
        updateObjective();
      }
      function pickKey() {
        SND.play('pickup');
        state.key.got = true;
        state.score += 200;
        if (keyMesh) { scene.remove(keyMesh); keyMesh = null; }
        fx.burst(state.player.x, 1.0, state.player.z, 0xffd54a, 14, 5, { gravity: 2 });
        openExit();
        updateObjective();
      }
      function hurtPlayer(src) {
        if (state.invuln > 0 || state.status !== 'playing') return false;
        SND.play('hurt');
        state.hearts--;
        state.invuln = 1.7;
        state.shake = 0.9;
        if (src === 'flame') {
          fx.burst(state.player.x, 1.1, state.player.z, 0xff7a1c, 16, 5.5, { spreadY: 1.4 });
          fx.burst(state.player.x, 1.3, state.player.z, 0xffd23d, 8, 4.5, { spreadY: 1.4 });
          SND.play('whoosh');
        } else if (src === 'saw') {
          fx.burst(state.player.x, 1.1, state.player.z, 0xff4d6d, 12, 5);
          fx.burst(state.player.x, 1.2, state.player.z, 0xe8eefb, 10, 5);
          SND.play('slash');
        } else {
          fx.burst(state.player.x, 1.1, state.player.z, 0xff4d6d, 12, 5);
        }
        if (hurtFlashEl) {
          hurtFlashEl.classList.remove('show'); void hurtFlashEl.offsetWidth; hurtFlashEl.classList.add('show');
          if (hurtFlashTimer) clearTimeout(hurtFlashTimer);
          hurtFlashTimer = setTimeout(function () { if (hurtFlashEl) hurtFlashEl.classList.remove('show'); }, 170);
        }
        if (state.hearts <= 0) gameOver();
        updateHud();
        return true;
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
      /* 벽에 막히는 시야 판정 (사수·돌격병용) */
      function lineOfSight(x0, z0, x1, z1) {
        var dx = x1 - x0, dz = z1 - z0;
        var dist = Math.hypot(dx, dz);
        var steps = Math.ceil(dist / (CS * 0.35));
        for (var i = 1; i < steps; i++) {
          var t = i / steps;
          var x = x0 + dx * t, z = z0 + dz * t;
          var c = Math.floor((x + (COLS / 2) * CS) / CS);
          var r = Math.floor((z + (ROWS / 2) * CS) / CS);
          if (solidAt(c, r)) return false;
        }
        return true;
      }

      /* ── 발사 · 폭탄 ──────────────────────────── */
      function fireBullet() {
        if (state.status !== 'playing') return;
        SND.play('laser');
        var p = state.player;
        var dx = p.dir.x, dz = p.dir.z;
        if (!dx && !dz) dz = -1;
        var m = new THREE.Mesh(K.sphereGeo(0.16, 8), K.mat(0x9fe8ff, { basic: true }));
        m.position.set(p.x + dx * 0.8, 1.0, p.z + dz * 0.8);
        scene.add(m);
        bulletMeshes.push(m);
        state.bullets.push({ mesh: m, x: p.x + dx * 0.8, z: p.z + dz * 0.8, vx: dx * 16, vz: dz * 16, life: 0.9, dmg: 1 });
      }

      function placeBomb() {
        if (state.status !== 'playing') return;
        SND.play('drop');
        var p = state.player;
        if (p.bombCd > 0 || state.bombs.length >= 2) return;
        var c = Math.floor((p.x + ((COLS - 1) / 2) * CS) / CS + 0.5);
        var r = Math.floor((p.z + ((ROWS - 1) / 2) * CS) / CS + 0.5);
        if (solidAt(c, r)) return;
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
        SND.play('explosion');
        var c = b.c, r = b.r;
        scene.remove(b.mesh);
        var idx = bombMeshes.indexOf(b.mesh);
        if (idx >= 0) bombMeshes.splice(idx, 1);
        fx.burst(cx(c), 1.0, cz(r), 0xffc83d, 18, 7, { gravity: 2 });
        fx.burst(cx(c), 1.0, cz(r), 0xff6a3d, 14, 6, { gravity: 2 });
        state.shake = Math.max(state.shake, 0.7);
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
            state.score += 25;
          }
          var wx = cx(ac2), wz = cz(ar);
          for (var e = state.enemies.length - 1; e >= 0; e--) {
            var en = state.enemies[e];
            if (Math.hypot(en.x - wx, en.z - wz) < CS * 0.95) damageEnemy(en, 4);
          }
          for (var ob = 0; ob < state.bombs.length; ob++) {
            var other = state.bombs[ob];
            if (other !== b && other.c === ac2 && other.r === ar) other.fuse = Math.min(other.fuse, 0.12);
          }
          if (Math.hypot(state.player.x - wx, state.player.z - wz) < CS * 0.85) hurtPlayer();
        }
      }

      function damageEnemy(en, dmg) {
        en.hp -= dmg;
        en.hit = 0.15;
        en.stunned = 0.1;
        if (en.hp <= 0 && !en.dead) {
          en.dead = true;
          hideAimLine(en);
          SND.play('hit');
          state.score += en.score;
          fx.burst(en.x, 0.9, en.z, en.kind === 'armored' ? 0xd24aff : en.kind === 'charger' ? 0xffb04a : en.kind === 'shooter' ? 0xff8ae8 : 0x7dffa8, 12, 5);
          scene.remove(en.mesh);
          var i = enemyMeshes.indexOf(en.mesh);
          if (i >= 0) enemyMeshes.splice(i, 1);
          var j = state.enemies.indexOf(en);
          if (j >= 0) state.enemies.splice(j, 1);
          if (Math.random() < 0.12 && state.hearts < 3) { /* 가끔 하트 대신 점수 */ state.score += 50; }
          queueRespawn(en);   // 일정 시간 뒤 안전한 곳에서 다시 부활
        }
      }

      /* 원거리 사수의 느린 마법탄 · 조준선(예고 표시) */
      var aimMat = K.mat(0xff4fd8, { basic: true, opacity: 0.55 });
      var ebHaloMat = new THREE.SpriteMaterial({
        map: K.glowTexture('rgba(255,120,235,.95)'), color: 0xff6ad5, transparent: true, opacity: 0.9, depthWrite: false
      });
      var ebCoreMat = K.mat(0xff7ae6, { basic: true });
      var ebWhiteMat = K.mat(0xffffff, { basic: true });
      var ebRingMat = K.mat(0xffe0fa, { basic: true });
      var ebShadowMat = new THREE.MeshBasicMaterial({ color: 0x4a0b3e, transparent: true, opacity: 0.4, depthWrite: false });

      function showAimLine(en, tx, tz) {
        if (!en.aimMesh) {
          en.aimMesh = new THREE.Mesh(K.boxGeo(0.14, 0.04, 1), aimMat);
          scene.add(en.aimMesh);
        }
        var dx = tx - en.x, dz = tz - en.z;
        var len = Math.hypot(dx, dz) || 1;
        if (len < 0.6) { en.aimMesh.visible = false; return; }
        en.aimMesh.visible = true;
        en.aimMesh.position.set(en.x + dx / 2, 0.09, en.z + dz / 2);
        en.aimMesh.rotation.y = Math.atan2(dx, dz);
        en.aimMesh.scale.set(1 + Math.sin(state.time * 28) * 0.4, 1, len);
      }
      function hideAimLine(en) {
        if (en.aimMesh) { scene.remove(en.aimMesh); en.aimMesh = null; }
      }
      function makeEnemyBulletMesh() {
        var g = new THREE.Group();
        var sh = new THREE.Mesh(K.geo('mzEBShadow', function () { return new THREE.CircleGeometry(0.5, 14); }), ebShadowMat);
        sh.rotation.x = -Math.PI / 2; sh.position.y = -0.94; g.add(sh);
        var halo = new THREE.Sprite(ebHaloMat); halo.scale.set(2.2, 2.2, 1); g.add(halo);
        var core = new THREE.Mesh(K.sphereGeo(0.3, 12), ebCoreMat); g.add(core);
        var inner = new THREE.Mesh(K.sphereGeo(0.15, 10), ebWhiteMat); g.add(inner);
        var ring = new THREE.Mesh(K.geo('mzEBRing', function () { return new THREE.TorusGeometry(0.44, 0.055, 6, 18); }), ebRingMat);
        ring.rotation.x = Math.PI / 2; g.add(ring);
        g.userData = { halo: halo, ring: ring, core: core, inner: inner };
        return g;
      }
      /* 원거리 사수의 탄: 아주 천천히 다가오고, 벽에 부딪히면 소멸 */
      function spawnEnemyBullet(en) {
        var p = state.player;
        var dx = p.x - en.x, dz = p.z - en.z;
        var dl = Math.hypot(dx, dz) || 1;
        var sp = EBULLET_BASE + Math.min(0.9, (state.stage - 1) * 0.12);
        var m = makeEnemyBulletMesh();
        m.position.set(en.x, 1.0, en.z);
        scene.add(m);
        enemyBulletMeshes.push(m);
        state.enemyBullets.push({ mesh: m, x: en.x, z: en.z, vx: dx / dl * sp, vz: dz / dl * sp, life: 8.0, t: 0, sp: sp });
        SND.play('plasma');
        fx.burst(en.x + dx / dl * 0.7, 1.1, en.z + dz / dl * 0.7, 0xff6ad5, 5, 2.6);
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
        if (state.phase === 'clear') {
          state.clearT += dt;
          if (state.clearT > 2.7) startStage(state.stage + 1);
          return;
        }
        var p = state.player;
        if (state.invuln > 0) state.invuln -= dt;
        if (p.fireCd > 0) p.fireCd -= dt;
        if (p.bombCd > 0) p.bombCd -= dt;
        if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.2);

        var ax = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        var az = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
        if (ax || az) {
          var len = Math.sqrt(ax * ax + az * az) || 1;
          var nx = ax / len, nz = az / len;
          p.dir.x = nx; p.dir.z = nz;
          moveEntity(p, nx * 6.6 * dt, nz * 6.6 * dt, 0.58);
          p.walk += dt * 9;
        } else p.walk = 0;

        // 함정 (mz2)
        updateTraps(dt);

        // 열쇠
        if (!state.key.got && keyMesh && Math.hypot(p.x - keyMesh.position.x, p.z - keyMesh.position.z) < 1.1) pickKey();
        // 출구
        if (state.exitOpen && exitMesh && Math.hypot(p.x - exitMesh.position.x, p.z - exitMesh.position.z) < 1.2) {
          stageClear();
          return;
        }

        // 적
        for (var i = state.enemies.length - 1; i >= 0; i--) {
          var en = state.enemies[i];
          en.t += dt;
          if (en.hit > 0) en.hit -= dt;
          if (en.stunned > 0) { en.stunned -= dt; }
          en.mesh.position.set(en.x, Math.abs(Math.sin(en.t * 5)) * 0.14, en.z);
          en.mesh.rotation.y = Math.atan2(p.x - en.x, p.z - en.z);
          en.mesh.userData.body.scale.setScalar(en.hit > 0 ? 1.1 : 1);
          if (en.kind === 'slime' || en.kind === 'charger') {
            var bs = 1 + Math.sin(en.t * 7) * 0.05;
            en.mesh.userData.body.scale.set(bs, bs, bs);
          }
          var dx = p.x - en.x, dz = p.z - en.z;
          var d = Math.hypot(dx, dz) || 1;
          var ux = dx / d, uz = dz / d;
          var spd = 0;
          if (en.kind === 'shooter') {
            var los = lineOfSight(en.x, en.z, p.x, p.z);
            var tipS = en.mesh.userData.tip, halo4 = en.mesh.userData.halo;
            if (en.aimT > 0) {
              // 조준 중: 멈춰 서서 분홍 조준선으로 예고 → 0.75초 뒤 발사
              en.aimT -= dt;
              if (!los || d > 15) {
                en.aimT = 0; hideAimLine(en); en.fireCd = 0.55 + rand(0, 0.35);
                if (tipS) tipS.scale.setScalar(1);
              } else {
                showAimLine(en, p.x, p.z);
                var chg = 1 - Math.max(0, en.aimT) / AIM_TIME;
                if (tipS) tipS.scale.setScalar(1 + chg * 1.5);
                if (en.aimT <= 0) {
                  hideAimLine(en);
                  spawnEnemyBullet(en);
                  if (tipS) tipS.scale.setScalar(1);
                  en.fireCd = Math.max(1.4, 2.2 - state.stage * 0.08) + rand(0, 0.5);
                }
              }
            } else if (los && d < 13.5) {
              if (d < 5.5) spd = -en.speed;         // 너무 가까우면 물러남
              else if (d > 9.5) spd = en.speed * 0.8;
              en.fireCd -= dt;
              if (en.fireCd <= 0) { en.aimT = AIM_TIME; SND.play('tick'); }
            } else if (d < 16) {
              spd = en.speed * 0.7;
            } else {
              spd = Math.sin(en.t * 0.9) * 0.5;
            }
            if (halo4) halo4.material.opacity = 0.5 + 0.3 * Math.sin(en.t * 4);
          } else if (en.kind === 'charger') {
            if (d < 14) {
              var los2 = lineOfSight(en.x, en.z, p.x, p.z);
              spd = (los2 && d < 9) ? en.charge : en.speed;
            }
          } else if (en.kind === 'armored') {
            if (d < 14) spd = en.speed;
          } else {
            if (d < 11) spd = en.speed;
          }
          if (spd !== 0 && en.stunned <= 0) {
            var mvx, mvz;
            if (spd < 0) { mvx = -ux * -spd; mvz = -uz * -spd; }
            else if (en.kind === 'shooter' || en.kind === 'charger' || en.kind === 'armored' || en.kind === 'slime') {
              // 벽에 막히면 옆으로 살짝 돌아 감
              var tx = ux * spd * dt, tz = uz * spd * dt;
              if (circleHitsWall(en.x + tx, en.z, en.rad)) { mx2(en, 0, Math.sign(uz || 1) * Math.abs(spd) * 0.7 * dt, en.rad); }
              else if (circleHitsWall(en.x, en.z + tz, en.rad)) { mx2(en, Math.sign(ux || 1) * Math.abs(spd) * 0.7 * dt, 0, en.rad); }
              else { mx2(en, tx, tz, en.rad); }
              mvx = 0; mvz = 0;
            } else {
              mvx = ux * spd * dt; mvz = uz * spd * dt;
            }
            if (mvx || mvz) mx2(en, mvx, mvz, en.rad);
          } else if (en.kind === 'shooter' && en.aimT <= 0 && Math.random() < dt) {
            // 대기 중 미세한 좌우 흔들림 (조준 중에는 흔들지 않음)
            mx2(en, Math.sin(en.t * 1.3) * 0.8 * dt, Math.cos(en.t * 1.1) * 0.8 * dt, en.rad);
          }
          if (Math.hypot(p.x - en.x, p.z - en.z) < en.rad + 0.55) hurtPlayer();
        }
        function mx2(e, dx2, dz2, rad) { moveEntity(e, dx2, dz2, rad); }

        // 처치된 적 부활: 예고 이펙트(반짝이는 소환 표식) → 안전한 칸에 소환
        for (var rsi = state.respawns.length - 1; rsi >= 0; rsi--) {
          var rs = state.respawns[rsi];
          rs.t -= dt;
          if (!rs.mesh && rs.t <= RESPAWN_WARN) {
            // 예고 시작 시점에 안전한 칸인지 재확인 (그 사이 플레이어가 이동했을 수 있음)
            if (!respawnCellOk(rs.c, rs.r, rs)) {
              var rc = findRespawnCell(rs);
              if (rc) { rs.c = rc[0]; rs.r = rc[1]; }
            }
            rs.mesh = makeRespawnMesh(rs.kind);
            rs.mesh.position.set(cx(rs.c), 0, cz(rs.r));
            scene.add(rs.mesh);
            respawnMeshes.push(rs.mesh);
            SND.play('tick');
            banner('✨ ' + ENEMY_DEFS[rs.kind].label + ' 부활 예고!', '', 1.4);
          }
          if (rs.mesh) {
            var rud = rs.mesh.userData;
            var rprog = clamp(1 - Math.max(0, rs.t) / RESPAWN_WARN, 0, 1);
            rs.mesh.rotation.y += dt * 3.5;
            rud.ring.scale.setScalar(0.7 + rprog * 0.9 + Math.sin(state.time * 18) * 0.08);
            rud.ring2.scale.setScalar(1.25 - rprog * 0.55);
            rud.beam.material.opacity = 0.08 + rprog * 0.24;
            rud.glow.material.opacity = 0.45 + 0.35 * Math.sin(state.time * 14) * Math.sin(state.time * 14);
            rud.glow.scale.setScalar(1.1 + rprog * 1.3);
            for (var sk = 0; sk < rud.sparks.length; sk++) {
              var ang = state.time * 4.2 + sk * (TAU / 3);
              var rad = 0.55 + 0.25 * Math.sin(state.time * 6 + sk);
              rud.sparks[sk].position.set(Math.cos(ang) * rad, 0.7 + Math.sin(state.time * 5 + sk * 2) * 0.45, Math.sin(ang) * rad);
            }
            // 플레이어가 예고 칸으로 다가오면 다른 안전한 칸으로 옮긴다
            if (Math.hypot(state.player.x - cx(rs.c), state.player.z - cz(rs.r)) < CS * 2.8) {
              var rc2 = findRespawnCell(rs);
              if (rc2 && (rc2[0] !== rs.c || rc2[1] !== rs.r)) {
                rs.c = rc2[0]; rs.r = rc2[1];
                rs.mesh.position.set(cx(rs.c), 0, cz(rs.r));
              }
            }
          }
          if (rs.t <= 0) {
            if (rs.mesh) {
              scene.remove(rs.mesh);
              var rmi = respawnMeshes.indexOf(rs.mesh);
              if (rmi >= 0) respawnMeshes.splice(rmi, 1);
              rs.mesh = null;
            }
            // 막상 부활 직전에 플레이어가 바로 옆이면 안전한 칸으로 재배치
            if (!respawnCellOk(rs.c, rs.r, rs)) {
              var rc3 = findRespawnCell(rs);
              if (rc3) { rs.c = rc3[0]; rs.r = rc3[1]; }
            }
            var reborn = spawnEnemy(rs.kind, rs.c, rs.r);
            if (reborn) {
              var rcol = ENEMY_DEFS[rs.kind].color;
              fx.burst(cx(rs.c), 0.9, cz(rs.r), rcol, 14, 5);
              fx.burst(cx(rs.c), 0.6, cz(rs.r), 0xffffff, 8, 4);
              SND.play('spawn');
              banner('👾 ' + ENEMY_DEFS[rs.kind].label + ' 부활!', '', 1.4);
            }
            state.respawns.splice(rsi, 1);
          }
        }

        // 플레이어 탄
        for (var b = state.bullets.length - 1; b >= 0; b--) {
          var bu = state.bullets[b];
          bu.life -= dt;
          var steps = 3;
          var hitSomething = false;
          var hitWall = false;
          for (var s = 0; s < steps; s++) {
            bu.x += (bu.vx / steps) * dt;
            bu.z += (bu.vz / steps) * dt;
            var cc = Math.floor((bu.x + (COLS / 2) * CS) / CS);
            var rr = Math.floor((bu.z + (ROWS / 2) * CS) / CS);
            if (solidAt(cc, rr)) { hitSomething = true; hitWall = true; break; }
            for (var e2 = 0; e2 < state.enemies.length; e2++) {
              var en2 = state.enemies[e2];
              if (Math.hypot(en2.x - bu.x, en2.z - bu.z) < en2.rad + 0.25) { damageEnemy(en2, bu.dmg); hitSomething = true; break; }
            }
            if (hitSomething) break;
          }
          bu.mesh.position.set(bu.x, 1.0, bu.z);
          if (hitSomething || bu.life <= 0) {
            fx.burst(bu.x, 1.0, bu.z, hitWall ? 0xffc83d : 0x9fe8ff, 4, 3);
            scene.remove(bu.mesh);
            var bi = bulletMeshes.indexOf(bu.mesh);
            if (bi >= 0) bulletMeshes.splice(bi, 1);
            state.bullets.splice(b, 1);
          }
        }

        // 적 탄 (천천히 날아오고 벽에 막힘)
        for (var eb = state.enemyBullets.length - 1; eb >= 0; eb--) {
          var ebu = state.enemyBullets[eb];
          ebu.life -= dt;
          ebu.t += dt;
          var blocked = false;
          var steps = 4;
          for (var st = 0; st < steps; st++) {
            ebu.x += (ebu.vx / steps) * dt;
            ebu.z += (ebu.vz / steps) * dt;
            var ec = Math.floor((ebu.x + (COLS / 2) * CS) / CS);
            var er = Math.floor((ebu.z + (ROWS / 2) * CS) / CS);
            if (solidAt(ec, er)) { blocked = true; break; }
            if (Math.hypot(state.player.x - ebu.x, state.player.z - ebu.z) < 0.8) {
              hurtPlayer();
              blocked = true;
              break;
            }
          }
          ebu.mesh.position.set(ebu.x, 1.0, ebu.z);
          var pulse = 1 + Math.sin(ebu.t * 9) * 0.12;
          ebu.mesh.userData.core.scale.setScalar(pulse);
          ebu.mesh.userData.ring.scale.setScalar(1 + Math.sin(ebu.t * 9 + 1.1) * 0.2);
          if (blocked || ebu.life <= 0) {
            fx.burst(ebu.x, 1.0, ebu.z, 0xff6ad5, 6, 3);
            scene.remove(ebu.mesh);
            var ebi = enemyBulletMeshes.indexOf(ebu.mesh);
            if (ebi >= 0) enemyBulletMeshes.splice(ebi, 1);
            state.enemyBullets.splice(eb, 1);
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
      }

      function poseHero(dt) {
        var p = state.player;
        hero.position.set(p.x, 0, p.z);
        hero.rotation.y = Math.atan2(p.dir.x, p.dir.z);
        hero.visible = !(state.invuln > 0 && Math.floor(state.time * 14) % 2 === 0);
        var bob = Math.abs(Math.sin(p.walk)) * 0.12;
        hero.position.y = bob;
        heroShadow.position.set(p.x, 0.02, p.z);
        // 카메라 (플레이어 부드러운 추적 · 미로 밖으로 나가지 않게 제한)
        var halfX = (COLS - 1) / 2 * CS, halfZ = (ROWS - 1) / 2 * CS;
        // 화면(높이 20, 각도 44°)에 보이는 반경에 맞춰 여유 계산
        var tx = clamp(p.x, -halfX + 8.5, halfX - 8.5);
        var tz = clamp(p.z + 3.0, -halfZ + 12.5, halfZ - 6.5);
        camX += (tx - camX) * Math.min(1, dt * 6);
        camZ += (tz - camZ) * Math.min(1, dt * 6);
        var shake = state.shake > 0 ? state.shake : 0;
        camera.position.set(
          camX + (Math.random() - 0.5) * shake * 0.8,
          26 + (Math.random() - 0.5) * shake * 0.8,
          camZ + 16.5
        );
        camera.lookAt(camX, 0.0, camZ - 2.8);
        cyan.position.set(p.x, 8, p.z);
        if (exitMesh) {
          exitMesh.userData.glow.material.opacity = state.exitOpen ? 0.3 + 0.12 * Math.sin(state.time * 5) : 0.1;
          exitMesh.userData.beam.material.opacity = state.exitOpen ? 0.2 + Sin01(state.time * 4) * 0.08 : 0.05;
        }
        if (keyMesh) {
          keyMesh.rotation.y += dt * 2;
          keyMesh.position.y = Math.sin(state.time * 2.4) * 0.16;
        }
        fx.update(dt);
      }
      function Sin01(t) { return 0.5 + 0.5 * Math.sin(t); }

      function updateHud() {
        scoreEl.textContent = Arcade.fmtNumber(state.score);
        bestEl.textContent = Arcade.fmtNumber(Math.max(storedBest, state.score));
        stageEl.textContent = String(state.stage);
        heartsEl.textContent = '♥'.repeat(Math.max(0, state.hearts)) + '♡'.repeat(Math.max(0, 3 - state.hearts));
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
        clearDynamic();
        state = newState();
        startStage(1);
      }

      function resize() {
        var w = wrap.clientWidth || 640;
        var h = wrap.clientHeight || Math.round(w * 10 / 16);
        renderer.setSize(w, h, false);
        canvas.style.width = '100%';
        canvas.style.height = '100%';
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
      var ro = new ResizeObserver(resize);
      ro.observe(wrap);
      resize();

      state = newState();
      startStage(1);
      // __MZ_HOOK_ANCHOR__
      rafId = window.requestAnimationFrame(function (ts) { lastTs = ts; frame(ts); });

      return {
        destroy: function () {
          destroyed = true;
          if (rafId) window.cancelAnimationFrame(rafId);
          if (hurtFlashTimer) clearTimeout(hurtFlashTimer);
          try { ro.disconnect(); } catch (e) {}
          try { ac.abort(); } catch (e) {}
          renderer.dispose();
        }
      };
    }
  });
})();
