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
  var SAVE_KEY = 'save_skywing';
  var WAVES_PER_STAGE = 2;
  var TAU = Math.PI * 2;

  function wx(x) { return (x - W / 2) * S; }
  function wz(y) { return (y - H / 2) * S; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rand(a, b) { return a + Math.random() * (b - a); }

  /* ── 우측 패널 넘침 수정 (2026-12-23) ─────────────────────────
     슬림 우측 패널(220px)에서 무기 이름 + 진화 + Lv 별표가 한 줄에 몰려
     카드(실드·필살기 포함)가 패널 오른쪽 밖으로 밀려나던 문제.
     카드가 패널 폭 안에서 줄어들도록 min-width:0/overflow를 걸고,
     무기 카드만 2줄(위: ⚡ 무기 + Lv ★★★ / 아래: 무기 이름 · 진화N)로 배치한다. */
  var CSS = [
    '.sh-root .sh-bar,.sh-root .sh-hint,.sh-root .sh-legend{box-sizing:border-box;min-width:0;max-width:100%}',
    '.sh-root .sh-bar > *{box-sizing:border-box;min-width:0;max-width:100%}',
    '.sh-root .sh-meta{box-sizing:border-box;min-width:0;max-width:100%;overflow:hidden}',
    '.sh-root .sh-meta > *{min-width:0}',
    '.sh-root .sh-meta .sh-pips{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.sh-root .sh-weaponbox{display:grid;grid-template-columns:auto auto minmax(0,1fr);grid-template-rows:auto auto;align-items:center;column-gap:5px;row-gap:3px;width:100%}',
    '.sh-root .sh-weaponbox .sh-wicon{grid-column:1;grid-row:1;flex:0 0 auto}',
    '.sh-root .sh-weaponbox .sh-label{grid-column:2;grid-row:1;white-space:nowrap}',
    '.sh-root .sh-weaponbox .sh-pips{grid-column:3;grid-row:1;justify-self:end;min-width:0;font-size:13px;letter-spacing:.06em;overflow:visible}',
    '.sh-root .sh-weaponbox .sh-wpn{grid-column:1 / -1;grid-row:2;min-width:0;max-width:100%;font-size:12.5px;line-height:1.25;white-space:normal;overflow-wrap:anywhere;word-break:keep-all}',
    '.sh-root .sh-legend{overflow:hidden}',
    '.sh-root .sh-legend .sh-lg-grid{grid-template-columns:repeat(2,minmax(0,1fr)) !important}',
    '.sh-root .sh-legend .sh-lg{min-width:0;overflow:hidden;text-overflow:ellipsis}',
    '.sh-root .sh-hint{overflow-wrap:anywhere;word-break:keep-all}'
  ].join('\n');

  function ensureStyle() {
    if (typeof document === 'undefined' || document.getElementById('sh-style')) return;
    var st = document.createElement('style');
    st.id = 'sh-style';
    st.textContent = CSS;
    document.head.appendChild(st);
  }
  ensureStyle();

  Arcade.register({
    id: 'shooter',
    title: '동구 스카이 윙',
    emoji: '✈️',
    theme: 'shooter',
    tags: ['슈팅', '보스전'],
    desc: '1945풍 전투기로 바다·산맥·중세 성채·현대/미래 도시·우주를 넘나드는 슈팅! 스테이지마다 배경이 바뀌고, 트윈·스프레드·유도 미사일·관통 플라즈마로 무기가 바뀌며 아이템을 먹을 때마다 기체가 5단계로 진화합니다. 거대 폭탄 미사일 필살기로 적진을 쓸어버리세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    controls: '←↑↓→/WASD 이동 · Space 필살기 (모바일: 화면 드래그 + 버튼)',
    mount: function (root) {
      ensureStyle();
      if (!THREE || !K) {
        root.innerHTML = '<div class="doc"><h1>그래픽을 불러오지 못했어요</h1><p>페이지를 새로고침해 주세요.</p></div>';
        return null;
      }

      /* 오른쪽 패널 빈 공간에 띄우는 아이템 기호 범례 (게임 속 배지와 같은 글자·색)
         T 트윈 · W 확산 · M 미사일 · L 레이저 · S 실드 · B 폭탄 */
      function buildLegendHtml() {
        var items = [
          ['T', 'twin', '트윈', '#2fe2ff', '트윈 2연발'],
          ['W', 'spread', '확산', '#ffcc33', '스프레드 확산'],
          ['M', 'missile', '미사일', '#ff8a2e', '유도 미사일'],
          ['L', 'laser', '레이저', '#ff4fd8', '관통 플라즈마'],
          ['S', 'shield', '실드', '#35ffb0', '실드 장착'],
          ['B', 'bomb', '폭탄', '#ffe14a', '폭탄 +1']
        ];
        var chips = '';
        for (var i = 0; i < items.length; i++) {
          var it = items[i];
          chips += '<div class="sh-lg" data-letter="' + it[0] + '" data-kind="' + it[1] + '" title="' + it[4] + '" style="display:flex;align-items:center;gap:5px;min-width:0;font-size:12.5px;font-weight:800;line-height:1.2;color:#eaf1ff;white-space:nowrap">' +
            '<span style="flex:0 0 auto;display:inline-grid;place-items:center;width:24px;height:24px;box-sizing:border-box;border-radius:50%;background:#fff;border:2.5px solid ' + it[3] + ';color:#0b1b30;font-family:\'Arial Black\',Arial,sans-serif;font-weight:900;font-size:13px;line-height:1;box-shadow:0 0 8px ' + it[3] + '99">' + it[0] + '</span>' +
            '<span style="color:#8fa0cc;font-weight:800">:</span>' +
            '<span>' + it[2] + '</span>' +
          '</div>';
        }
        return '<div class="sh-legend" id="sh-legend" role="note" aria-label="아이템 기호 범례" style="grid-column:2;grid-row:3;align-self:start;width:100%;max-width:660px;box-sizing:border-box;display:flex;flex-direction:column;gap:7px;background:rgba(9,15,45,.55);border:2px solid rgba(140,170,255,.3);border-radius:14px;padding:10px 12px;box-shadow:inset 0 1px 0 rgba(160,200,255,.16);font-family:var(--sans);color:#dbe4ff">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding-bottom:5px;border-bottom:1px dashed rgba(160,190,255,.28);font-family:var(--mono);font-size:11px;font-weight:900;letter-spacing:.08em;color:#ffe27a"><span>💎 아이템 범례</span><span style="font-family:var(--sans);font-size:10px;font-weight:700;letter-spacing:0;color:#8fa0cc">먹으면 바로 적용</span></div>' +
          '<div class="sh-lg-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:6px 8px">' + chips + '</div>' +
          '<div style="font-size:10.5px;line-height:1.5;font-weight:600;color:#9fb0dd">무기 아이템 = 기체 진화 · 같은 무기 재획득 시 Lv 강화</div>' +
        '</div>';
      }

      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>✈️ 동구 스카이 윙</h1>' +
              '<p class="sub" id="sh-sub">🌊 바다 &amp; 섬 · 편대를 뚫고 보스를 격추하라</p>' +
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
              '<div class="sh-theme" id="sh-theme" style="position:absolute;left:10px;bottom:10px;z-index:6;pointer-events:none;padding:4px 10px;border-radius:999px;background:rgba(8,12,32,.58);border:1px solid rgba(190,210,255,.35);color:#eaf2ff;font-family:var(--mono);font-size:11px;font-weight:800;letter-spacing:.02em;text-shadow:0 1px 2px rgba(0,0,0,.6)">🌊 바다 &amp; 섬</div>' +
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
            buildLegendHtml() +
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
      var subEl = $('sh-sub');
      var themeEl = $('sh-theme');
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

      var hemi = new THREE.HemisphereLight(0xcfe9ff, 0x123a55, 0.55);
      scene.add(hemi);
      var sun = new THREE.DirectionalLight(0xfff4dc, 0.95);
      sun.position.set(-18, 28, 14);
      scene.add(sun);
      var fill = new THREE.DirectionalLight(0x9fe4ff, 0.32);
      fill.position.set(16, 12, -20);
      scene.add(fill);

      /* ── 스테이지별 6종 배경 테마 ───────────────────────────────
         Stage 1 바다 & 섬 → 2 험준한 산맥 → 3 중세 성채 도시 →
         4 현대 도시 상공 → 5 미래 사이버 도시 → 6+ 깊은 우주 (이후 순환)
         적 탄(붉은색) · 아이템 배지(흰 원판) · 기체가 도드라지도록 배경은 차분한 톤 유지 */
      var ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 320), new THREE.MeshBasicMaterial({ color: 0x173649 }));
      ground.rotation.x = -Math.PI / 2;
      ground.position.set(0, 0, -10);
      scene.add(ground);

      var cloudTex = K.cloudTexture();
      var unitBoxGeo = K.boxGeo(1, 1, 1);
      var ringUnitGeo = K.geo('shRingUnit', function () { return new THREE.TorusGeometry(1, 0.045, 4, 20); });
      var torusGeo = K.geo('shTorusUnit', function () { return new THREE.TorusGeometry(1, 0.05, 5, 18); });

      function M(w, h, d, color, opts) { return new THREE.Mesh(K.boxGeo(w, h, d), K.mat(color, opts)); }
      function SBox(w, h, d, color, opts) { var m = new THREE.Mesh(unitBoxGeo, K.mat(color, opts)); m.scale.set(w, h, d); return m; }
      function Cyl(rt, rb, h, seg, color, opts) { return new THREE.Mesh(K.cylGeo(rt, rb, h, seg), K.mat(color, opts)); }
      function Cone(r, h, seg, color, opts) { return new THREE.Mesh(K.coneGeo(r, h, seg), K.mat(color, opts)); }
      function Sph(r, seg, color, opts) { return new THREE.Mesh(K.sphereGeo(r, seg), K.mat(color, opts)); }
      function glowSprite(tex, color, opacity, sx, sy, additive) {
        var sp = new THREE.Sprite(new THREE.SpriteMaterial({
          map: tex, color: color, transparent: true, opacity: opacity, depthWrite: false, fog: false,
          blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
        }));
        sp.scale.set(sx, sy, 1);
        return sp;
      }
      function cloudSprite(color, opacity, sx, sy) {
        return glowSprite(cloudTex, color, opacity, sx, sy, false);
      }
      var warmGlowTex = K.glowTexture('rgba(255,230,170,.9)');
      var whiteGlowTex = K.glowTexture('rgba(255,255,255,.95)');

      /* 카메라(높이 30 ·아래로 55.8°)에서 화면 위쪽에 보이는 최대 높이 — 먼 배경 배치용 */
      function visibleTop(z) { return 30 - 0.596 * (18 - z); }
      function skyY(z, lo, hi) {
        var top = Math.min(hi, Math.max(lo, visibleTop(z) - 0.8));
        return lo + Math.random() * Math.max(0, top - lo);
      }

      var themeGroups = [], themeMovers = [], themeTicks = [];
      var groundMats = [], groundTexs = [];
      var activeTheme = -1;

      function addMover(ctx, obj, spd, place, o) {
        o = o || {};
        var m = {
          obj: obj, spd: spd, place: place,
          near: o.near === undefined ? 22 : o.near,
          far: o.far === undefined ? -46 : o.far,
          bob: o.bob || 0, baseY: o.baseY || 0,
          phase: o.phase === undefined ? ctx.rnd() * TAU : o.phase,
          tick: o.tick || null
        };
        ctx.group.add(obj);
        ctx.movers.push(m);
        return m;
      }

      /* ── 1. 바다 & 섬 ───────────────────────────── */
      function buildOcean(ctx) {
        var rnd = ctx.rnd;
        var tex = K.canvasTex(256, 256, function (g) {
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
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(6, 8);
        groundTexs[0] = tex;
        groundMats[0] = new THREE.MeshStandardMaterial({ map: tex, color: 0x8199aa, roughness: 0.72, metalness: 0.06 });

        function makeIsland() {
          var g = new THREE.Group();
          var r = 1.5 + rnd() * 2.2;
          var base = Cyl(r, r * 1.3, 1.8, 9, 0x887e6e, { flat: true, rough: 1 });
          base.position.y = -0.7; g.add(base);
          var top = Cyl(r * 0.92, r * 0.95, 0.35, 9, 0x507a62, { flat: true, rough: 0.95 });
          top.position.y = 0.18; g.add(top);
          var trees = 2 + Math.floor(rnd() * 3);
          for (var i = 0; i < trees; i++) {
            var th = 0.8 + rnd() * 1.1;
            var trunk = Cyl(0.09, 0.12, th, 5, 0x6a5b4c);
            var a = rnd() * TAU, rr = rnd() * r * 0.6;
            trunk.position.set(Math.cos(a) * rr, 0.2 + th / 2, Math.sin(a) * rr);
            g.add(trunk);
            var crown = Cone(0.5 + rnd() * 0.3, th, 6, 0x42705c, { flat: true });
            crown.position.set(trunk.position.x, 0.2 + th + th * 0.4, trunk.position.z);
            g.add(crown);
          }
          if (rnd() > 0.55) {
            var mt = Cone(r * 0.7, r * 1.4, 5, 0x5c6864, { flat: true, rough: 1 });
            mt.position.y = r * 0.6; g.add(mt);
          }
          return g;
        }
        function placeIsland(o, z) {
          o.position.set(rand(-16, 16), 0, z);
          o.scale.setScalar(0.85 + rnd() * 0.55);
        }
        for (var i0 = 0; i0 < 8; i0++) {
          addMover(ctx, makeIsland(), 0.9 + rnd() * 0.5, placeIsland, { near: 19, far: -46 });
        }

        function placeCloud(o, z) {
          o.position.set(rand(-20, 20), skyY(z, 6, 16), z);
          o.scale.set(rand(5, 11), rand(2.5, 5.5), 1);
        }
        for (var c0 = 0; c0 < 14; c0++) {
          addMover(ctx, cloudSprite(0xdde7ee, 0.38, 6, 3), 1.6 + rnd() * 1.6, placeCloud, { near: 24, far: -40 });
        }

        function makeBoat() {
          var g = new THREE.Group();
          g.add(M(1.5, 0.45, 0.7, 0x7c5f4a, { rough: 0.8 }));
          var deck = M(1.1, 0.12, 0.55, 0xc2b6a2, { rough: 0.8 }); deck.position.y = 0.26; g.add(deck);
          var mast = Cyl(0.05, 0.06, 1.5, 5, 0x58493c); mast.position.y = 1.0; g.add(mast);
          var sail = M(0.06, 0.95, 0.62, 0xd9d4c8, { rough: 0.8 }); sail.position.set(0.04, 1.0, 0); g.add(sail);
          return g;
        }
        function makeBuoy() {
          var g = new THREE.Group();
          g.add(Cyl(0.22, 0.32, 0.5, 8, 0xb0646c, { rough: 0.5, emissive: 0x3a1218, emi: 0.2 }));
          var b2 = Cone(0.2, 0.55, 8, 0xc9bd90, { basic: true }); b2.position.y = 0.5; g.add(b2);
          return g;
        }
        function makeSpire() {
          var g = new THREE.Group();
          var r = 1.0 + rnd() * 0.8;
          var rock = Cone(r, 3 + rnd() * 3.5, 5, 0x6e7887, { flat: true, rough: 1 }); rock.position.y = 1.2; g.add(rock);
          var top = Cone(r * 0.5, 1.4, 5, 0x8791a0, { flat: true, rough: 0.95 }); top.position.y = 3.4; g.add(top);
          return g;
        }
        function makeLighthouse() {
          var g = new THREE.Group();
          var isl = Cyl(2.2, 2.6, 0.9, 9, 0x527862, { flat: true, rough: 0.95 }); isl.position.y = -0.2; g.add(isl);
          var tower = Cyl(0.42, 0.62, 2.8, 10, 0xd5d8d6, { rough: 0.7 }); tower.position.y = 1.6; g.add(tower);
          var stripe = Cyl(0.52, 0.58, 0.6, 10, 0xb0646c, { rough: 0.6 }); stripe.position.y = 1.8; g.add(stripe);
          var lamp = Sph(0.34, 10, 0xd9cf9e, { basic: true }); lamp.position.y = 3.2; g.add(lamp);
          var roof = Cone(0.44, 0.5, 8, 0x46505f, { rough: 0.7 }); roof.position.y = 3.6; g.add(roof);
          return g;
        }
        var decoMakers = [makeBoat, makeBuoy, makeSpire, makeLighthouse];
        function placeDeco(side) {
          return function (o, z) { o.position.set(side * rand(3, 16), 0, z); o.rotation.y = rnd() * TAU; };
        }
        for (var d0 = 0; d0 < 12; d0++) {
          addMover(ctx, decoMakers[d0 % 4](), 0.9 + rnd() * 0.5, placeDeco(d0 % 2 ? 1 : -1), { bob: 0.15, baseY: 0, near: 22, far: -34 });
        }
        var sunSprite = glowSprite(warmGlowTex, 0xffe9b0, 0.28, 24, 10, true);
        sunSprite.position.set(-10, 1.4, -25);
        ctx.group.add(sunSprite);
      }

      /* ── 2. 험준한 산맥 ─────────────────────────── */
      function buildMountain(ctx) {
        var rnd = ctx.rnd;
        var tex = K.canvasTex(256, 256, function (g) {
          g.fillStyle = '#263f35'; g.fillRect(0, 0, 256, 256);
          /* 잔디·숲 바닥 결 */
          for (var i = 0; i < 520; i++) {
            g.fillStyle = Math.random() < 0.5 ? 'rgba(26,48,40,0.34)' : 'rgba(64,102,78,0.28)';
            g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 3.2, 0, Math.PI * 2); g.fill();
          }
          /* 숲·풀밭 패치 */
          for (var p = 0; p < 14; p++) {
            g.fillStyle = p % 2 ? 'rgba(46,80,60,0.34)' : 'rgba(88,112,72,0.22)';
            g.beginPath(); g.ellipse(Math.random() * 256, Math.random() * 256, 14 + Math.random() * 22, 8 + Math.random() * 14, Math.random() * 3, 0, Math.PI * 2); g.fill();
          }
          /* 계곡을 굽이치는 강 — 타일 경계(x=0/256)를 따라 흐르고 위·아래 seamless */
          function river(shift) {
            g.save(); g.translate(shift, 0);
            var path = new Path2D();
            path.moveTo(0, -14);
            path.bezierCurveTo(30, 46, -26, 92, 4, 148);
            path.bezierCurveTo(30, 196, -16, 232, 0, 270);
            g.lineCap = 'round'; g.lineJoin = 'round';
            g.strokeStyle = '#2b4654'; g.lineWidth = 26; g.stroke(path);
            g.strokeStyle = '#4a7180'; g.lineWidth = 17; g.stroke(path);
            g.strokeStyle = 'rgba(168,200,210,0.30)'; g.lineWidth = 3; g.stroke(path);
            g.restore();
          }
          river(0); river(256); river(-256);
          for (var k = 0; k < 40; k++) {
            g.fillStyle = 'rgba(122,126,112,0.35)';
            g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2, 0, Math.PI * 2); g.fill();
          }
        });
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(2, 2);
        groundTexs[1] = tex;
        groundMats[1] = new THREE.MeshStandardMaterial({ map: tex, color: 0xffffff, roughness: 0.95, metalness: 0.02 });

        function makePeak(big) {
          var g = new THREE.Group();
          var r = big ? 2.0 + rnd() * 1.7 : 1.3 + rnd() * 1.2;
          var h = big ? 2.8 + rnd() * 2.0 : 1.7 + rnd() * 1.4;
          var body = Cone(r, h, 6, rnd() < 0.5 ? 0x4d6659 : 0x55666b, { flat: true, rough: 1 });
          body.position.y = h / 2 - 0.05; body.rotation.y = rnd() * TAU; g.add(body);
          var sh = Cone(r * 0.72, h * 0.72, 5, 0x455d55, { flat: true, rough: 1 });
          sh.position.set(r * 0.6, h * 0.36 - 0.05, r * 0.25); sh.rotation.y = rnd() * TAU; g.add(sh);
          if (h > 3.0) {
            var cap = Cone(r * 0.36, h * 0.28, 6, 0xc4d0d2, { flat: true, rough: 0.9 });
            cap.position.y = h * 0.86; g.add(cap);
          }
          return g;
        }
        function makePine() {
          var g = new THREE.Group();
          var th = 0.8 + rnd() * 0.8;
          var trunk = Cyl(0.09, 0.13, th, 5, 0x5a4b3e); trunk.position.y = th / 2; g.add(trunk);
          for (var k = 0; k < 3; k++) {
            var cr = Cone(0.62 - k * 0.14, 0.85 - k * 0.1, 6, k % 2 ? 0x36583f : 0x304f3b, { flat: true });
            cr.position.y = th + 0.1 + k * 0.42; g.add(cr);
          }
          return g;
        }
        function makeGrove() {
          var g = new THREE.Group();
          var n = 3 + Math.floor(rnd() * 3);
          for (var i = 0; i < n; i++) {
            var p = makePine();
            p.position.set((rnd() - 0.5) * 2.6, 0, (rnd() - 0.5) * 2.6);
            p.scale.setScalar(0.8 + rnd() * 0.45);
            g.add(p);
          }
          return g;
        }
        function makeCrag() {
          var g = new THREE.Group();
          var n = 2 + Math.floor(rnd() * 2);
          for (var i = 0; i < n; i++) {
            var r = 0.7 + rnd() * 0.9, h = 1.2 + rnd() * 1.6;
            var rock = Cone(r, h, 5, rnd() < 0.5 ? 0x646b6d : 0x596164, { flat: true, rough: 1 });
            rock.position.set((rnd() - 0.5) * 1.8, h / 2 - 0.05, (rnd() - 0.5) * 1.8);
            rock.rotation.y = rnd() * TAU; g.add(rock);
          }
          return g;
        }
        function makeCabin() {
          var g = new THREE.Group();
          var wall = M(1.1, 0.55, 0.8, 0x8a7358, { rough: 0.9 }); wall.position.y = 0.275; g.add(wall);
          var roof = Cone(0.86, 0.5, 4, 0x5c4038, { rough: 0.85, flat: true }); roof.position.y = 0.8; roof.rotation.y = Math.PI / 4; g.add(roof);
          var door = M(0.2, 0.3, 0.04, 0x4a382c); door.position.set(0, 0.16, 0.41); g.add(door);
          var chim = M(0.13, 0.4, 0.13, 0x6a675f); chim.position.set(0.3, 0.78, -0.1); g.add(chim);
          return g;
        }

        function placeAny(o, z) {
          o.position.set(rand(-17, 17), 0, z);
          o.rotation.y = rnd() * TAU;
          o.scale.setScalar(0.9 + rnd() * 0.5);
        }
        for (var i = 0; i < 7; i++) addMover(ctx, makePeak(i % 3 === 0), 0.7 + rnd() * 0.4, placeAny, { near: 22, far: -44 });
        for (var j = 0; j < 9; j++) addMover(ctx, makeGrove(), 0.9 + rnd() * 0.5, placeAny, { near: 22, far: -40 });
        for (var k = 0; k < 4; k++) addMover(ctx, makeCrag(), 0.85 + rnd() * 0.4, placeAny, { near: 22, far: -42 });
        for (var c = 0; c < 3; c++) addMover(ctx, makeCabin(), 0.95 + rnd() * 0.35, placeAny, { near: 22, far: -38 });

        function placeMist(o, z) {
          o.position.set(rand(-18, 18), skyY(z, 3, 9), z);
          o.scale.set(rand(7, 13), rand(2.2, 4), 1);
        }
        for (var m = 0; m < 10; m++) addMover(ctx, cloudSprite(0xd6e3e4, 0.22, 8, 3), 1.3 + rnd() * 1.2, placeMist, { near: 24, far: -22 });

        /* 먼 능선 실루엣 (안개에 흐려지는 배경 — 화면 위쪽에 보이도록 가깝게) */
        var ridge = new THREE.Group();
        for (var rb = 0; rb < 18; rb++) {
          var bx = -44 + rb * (88 / 17) + (rnd() - 0.5) * 4;
          var bh = 3.2 + rnd() * 4.6, br = 2.2 + rnd() * 2.4;
          var bz = -15 - rnd() * 7;
          var peak = Cone(br, bh, 5, rb % 2 ? 0x3e5c62 : 0x38535a, { flat: true, rough: 1 });
          peak.position.set(bx, bh / 2, bz); peak.rotation.y = rnd() * TAU;
          ridge.add(peak);
          if (bh > 5.2) {
            var cap2 = Cone(br * 0.35, bh * 0.25, 5, 0x9fb3b6, { flat: true, rough: 0.9 });
            cap2.position.set(bx, bh * 0.875, bz); ridge.add(cap2);
          }
        }
        ctx.group.add(ridge);
        var haze = glowSprite(warmGlowTex, 0xffe8cc, 0.14, 26, 10, true);
        haze.position.set(-10, 1.6, -24);
        ctx.group.add(haze);
      }

      /* ── 3. 중세 성채 도시 ──────────────────────── */
      function buildMedieval(ctx) {
        var rnd = ctx.rnd;
        var tex = K.canvasTex(256, 256, function (g) {
          g.fillStyle = '#393530'; g.fillRect(0, 0, 256, 256);
          for (var row = 0; row < 8; row++) {
            for (var col = -1; col < 8; col++) {
              var sx = col * 34 + (row % 2 ? 17 : 0) + Math.random() * 4;
              var sy = row * 32 + Math.random() * 3;
              var v = 58 + Math.floor(Math.random() * 24);
              g.fillStyle = 'rgb(' + (v + 16) + ',' + (v + 10) + ',' + (v) + ')';
              g.beginPath();
              if (g.roundRect) g.roundRect(sx + 1, sy + 1, 30, 27, 4); else g.rect(sx + 1, sy + 1, 30, 27);
              g.fill();
            }
          }
          /* 돌길 (세로 seamless) */
          g.fillStyle = 'rgba(126,114,94,0.42)'; g.fillRect(112, 0, 32, 256);
          g.fillStyle = 'rgba(152,140,116,0.30)'; g.fillRect(120, 0, 16, 256);
        });
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(3, 3);
        groundTexs[2] = tex;
        groundMats[2] = new THREE.MeshStandardMaterial({ map: tex, color: 0xffffff, roughness: 0.95, metalness: 0.02 });

        var stone = 0x8b8478, stoneD = 0x6f695e, roofR = 0x7c4a4c, roofS = 0x4f5a68, roofB = 0x5c4a3e;

        function makeKeep() {
          var g = new THREE.Group();
          var base = M(2.7, 1.5, 2.5, stone, { rough: 0.95 }); base.position.y = 0.75; g.add(base);
          for (var ix = -2; ix <= 2; ix++) {
            var b1 = M(0.34, 0.22, 0.22, stoneD, { rough: 0.95 }); b1.position.set(ix * 0.58, 1.6, 1.22); g.add(b1);
            var b2 = M(0.34, 0.22, 0.22, stoneD, { rough: 0.95 }); b2.position.set(ix * 0.58, 1.6, -1.22); g.add(b2);
          }
          var upper = M(1.55, 1.05, 1.45, stoneD, { rough: 0.95 }); upper.position.y = 2.05; g.add(upper);
          var roof = Cone(1.12, 1.25, 4, roofS, { rough: 0.85, flat: true }); roof.position.y = 3.15; roof.rotation.y = Math.PI / 4; g.add(roof);
          var corners = [[-1.34, -1.24], [1.34, -1.24], [-1.34, 1.24], [1.34, 1.24]];
          for (var c = 0; c < corners.length; c++) {
            var t = Cyl(0.3, 0.34, 2.0, 8, stone, { rough: 0.95 }); t.position.set(corners[c][0], 1.0, corners[c][1]); g.add(t);
            var tr = Cone(0.4, 0.7, 8, roofR, { rough: 0.85, flat: true }); tr.position.set(corners[c][0], 2.35, corners[c][1]); g.add(tr);
          }
          var pole = Cyl(0.03, 0.03, 1.0, 4, 0x3a3a3a); pole.position.y = 4.15; g.add(pole);
          var flag = M(0.5, 0.28, 0.03, 0x7c4a4c); flag.position.set(0.27, 4.45, 0); g.add(flag);
          var win1 = M(0.18, 0.26, 0.05, 0xd8c48a, { basic: true }); win1.position.set(0, 1.1, 1.27); g.add(win1);
          g.userData.flag = flag;
          return g;
        }
        function makeTower() {
          var g = new THREE.Group();
          var h = 1.8 + rnd() * 1.2;
          var body = Cyl(0.48, 0.58, h, 8, stone, { rough: 0.95 }); body.position.y = h / 2; g.add(body);
          var roof = Cone(0.66, 0.95, 8, rnd() < 0.5 ? roofR : roofS, { rough: 0.85, flat: true }); roof.position.y = h + 0.42; g.add(roof);
          var win = M(0.16, 0.24, 0.05, 0xd8c48a, { basic: true }); win.position.set(0, h * 0.62, 0.56); g.add(win);
          return g;
        }
        function makeWall() {
          var g = new THREE.Group();
          var w = 4.2 + rnd() * 2.0;
          var body = M(w, 0.8, 0.42, stone, { rough: 0.95 }); body.position.y = 0.4; g.add(body);
          var n = Math.floor(w / 0.5);
          for (var i = 0; i < n; i++) {
            var b = M(0.28, 0.24, 0.42, stoneD, { rough: 0.95 });
            b.position.set(-w / 2 + 0.25 + i * 0.5, 0.92, 0); g.add(b);
          }
          var e1 = Cyl(0.32, 0.38, 1.5, 8, stone, { rough: 0.95 }); e1.position.set(-w / 2, 0.75, 0); g.add(e1);
          var e2 = Cyl(0.32, 0.38, 1.5, 8, stone, { rough: 0.95 }); e2.position.set(w / 2, 0.75, 0); g.add(e2);
          var r1 = Cone(0.42, 0.6, 8, roofR, { rough: 0.85, flat: true }); r1.position.set(-w / 2, 1.8, 0); g.add(r1);
          var r2 = Cone(0.42, 0.6, 8, roofR, { rough: 0.85, flat: true }); r2.position.set(w / 2, 1.8, 0); g.add(r2);
          return g;
        }
        function makeHouse() {
          var g = new THREE.Group();
          var w = 1.1 + rnd() * 0.7, d = 0.9 + rnd() * 0.5, h = 0.6 + rnd() * 0.35;
          var wall = M(w, h, d, rnd() < 0.5 ? 0xa39a86 : 0x8f8778, { rough: 0.92 }); wall.position.y = h / 2; g.add(wall);
          var roof = Cone(Math.max(w, d) * 0.78, 0.6 + rnd() * 0.2, 4, rnd() < 0.5 ? roofR : roofB, { rough: 0.85, flat: true });
          roof.position.y = h + 0.3; roof.rotation.y = Math.PI / 4; g.add(roof);
          var win = M(0.16, 0.16, 0.04, 0xd8c48a, { basic: true }); win.position.set(0, h * 0.55, d / 2 + 0.02); g.add(win);
          return g;
        }
        function makeWindmill() {
          var g = new THREE.Group();
          var body = Cyl(0.42, 0.62, 1.9, 8, 0x9a8f78, { rough: 0.92 }); body.position.y = 0.95; g.add(body);
          var cap = Cone(0.52, 0.6, 8, roofB, { flat: true, rough: 0.85 }); cap.position.y = 2.2; g.add(cap);
          var sails = new THREE.Group();
          for (var i = 0; i < 4; i++) {
            var holder = new THREE.Group();
            holder.rotation.z = i * Math.PI / 2;
            var arm = M(0.12, 1.35, 0.05, 0x5a4b3d); arm.position.y = 0.68; holder.add(arm);
            var blade = M(0.42, 0.92, 0.04, 0xcfc5ae, { rough: 0.85 }); blade.position.set(0.24, 0.86, 0.01); holder.add(blade);
            sails.add(holder);
          }
          sails.position.set(0, 1.8, 0.54);
          g.add(sails);
          g.userData.sails = sails;
          return g;
        }
        function makeSpire() {
          var g = new THREE.Group();
          var body = M(0.9, 2.2, 0.9, stone, { rough: 0.95 }); body.position.y = 1.1; g.add(body);
          var spire = Cone(0.62, 1.7, 4, roofS, { flat: true, rough: 0.85 }); spire.position.y = 3.05; spire.rotation.y = Math.PI / 4; g.add(spire);
          var win = M(0.22, 0.34, 0.05, 0xd8c48a, { basic: true }); win.position.set(0, 1.5, 0.46); g.add(win);
          return g;
        }

        function placeKeep(o, z) { o.position.set(rand(-13, 13), 0, z); o.rotation.y = rnd() * 0.5 - 0.25; o.scale.setScalar(0.95 + rnd() * 0.35); }
        function placeFlat(o, z) { o.position.set(rand(-17, 17), 0, z); o.rotation.y = rnd() * TAU; o.scale.setScalar(0.9 + rnd() * 0.45); }
        for (var k = 0; k < 3; k++) addMover(ctx, makeKeep(), 0.72 + rnd() * 0.25, placeKeep, { near: 22, far: -44 });
        for (var t = 0; t < 5; t++) addMover(ctx, makeTower(), 0.8 + rnd() * 0.3, placeFlat, { near: 22, far: -42 });
        for (var w = 0; w < 3; w++) addMover(ctx, makeWall(), 0.8 + rnd() * 0.3, placeFlat, { near: 22, far: -40 });
        for (var h = 0; h < 12; h++) addMover(ctx, makeHouse(), 0.9 + rnd() * 0.45, placeFlat, { near: 22, far: -40 });
        for (var wm = 0; wm < 2; wm++) {
          addMover(ctx, makeWindmill(), 0.85 + rnd() * 0.25, placeFlat, {
            near: 22, far: -42,
            tick: function (o, tt, dt) { o.userData.sails.rotation.z += dt * 0.85; }
          });
        }
        for (var sp = 0; sp < 2; sp++) addMover(ctx, makeSpire(), 0.78 + rnd() * 0.25, placeFlat, { near: 22, far: -44 });

        function placeCloud(o, z) { o.position.set(rand(-20, 20), skyY(z, 5, 14), z); o.scale.set(rand(6, 11), rand(2.4, 4.6), 1); }
        for (var c = 0; c < 7; c++) addMover(ctx, cloudSprite(0xd8d2cc, 0.24, 6, 3), 1.5 + rnd() * 1.2, placeCloud, { near: 24, far: -24 });

        /* 먼 성채 실루엣 (화면 위쪽에 보이도록 가깝게) */
        var back = new THREE.Group();
        for (var i = 0; i < 11; i++) {
          var bx = -42 + i * 8.4 + (rnd() - 0.5) * 3;
          var bh = 3.6 + rnd() * 3.4, bw = 1.8 + rnd() * 1.4;
          var bz = -16 - rnd() * 6;
          var tb = SBox(bw, bh, bw, i % 2 ? 0x4d4857 : 0x45404f, { rough: 1 }); tb.position.set(bx, bh / 2, bz); back.add(tb);
          var spb = Cone(bw * 0.72, 1.5 + rnd() * 1.3, 4, 0x4d4857, { flat: true, rough: 1 });
          spb.position.set(bx, bh + 0.6, bz); spb.rotation.y = Math.PI / 4; back.add(spb);
        }
        ctx.group.add(back);
      }

      /* ── 4. 현대 도시 상공 ──────────────────────── */
      function buildModern(ctx) {
        var rnd = ctx.rnd;
        var tex = K.canvasTex(256, 256, function (g) {
          g.fillStyle = '#252d39'; g.fillRect(0, 0, 256, 256);
          var blocks = [[6, 6, 116, 116], [134, 6, 116, 116], [6, 134, 116, 116], [134, 134, 116, 116]];
          for (var i = 0; i < blocks.length; i++) {
            var b = blocks[i];
            var v = 58 + Math.floor(Math.random() * 14);
            g.fillStyle = 'rgb(' + (v - 4) + ',' + (v + 4) + ',' + (v + 16) + ')';
            g.fillRect(b[0], b[1], b[2], b[3]);
            g.strokeStyle = 'rgba(20,26,36,0.6)'; g.lineWidth = 2; g.strokeRect(b[0] + 1, b[1] + 1, b[2] - 2, b[3] - 2);
            /* rooftop details */
            for (var k = 0; k < 7; k++) {
              g.fillStyle = k % 2 ? 'rgba(120,132,146,0.45)' : 'rgba(42,50,62,0.55)';
              g.fillRect(b[0] + 8 + Math.random() * (b[2] - 30), b[1] + 8 + Math.random() * (b[3] - 30), 10 + Math.random() * 16, 8 + Math.random() * 12);
            }
            if (i === 2) { g.fillStyle = '#35523f'; g.fillRect(b[0] + 14, b[1] + 14, 88, 88); }
          }
          /* road markings */
          g.strokeStyle = 'rgba(206,214,224,0.4)'; g.lineWidth = 2; g.setLineDash([10, 10]);
          g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 256); g.stroke();
          g.beginPath(); g.moveTo(0, 128); g.lineTo(256, 128); g.stroke();
          g.setLineDash([]);
        });
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(2, 2);
        groundTexs[3] = tex;
        groundMats[3] = new THREE.MeshStandardMaterial({ map: tex, color: 0xffffff, roughness: 0.9, metalness: 0.04 });

        function winTex(wallCol, litChance) {
          return K.canvasTex(128, 128, function (g) {
            g.fillStyle = wallCol; g.fillRect(0, 0, 128, 128);
            for (var r = 0; r < 6; r++) {
              g.fillStyle = 'rgba(20,26,36,0.35)'; g.fillRect(0, r * 21 + 19, 128, 2);
              for (var c = 0; c < 6; c++) {
                g.fillStyle = Math.random() < litChance ? 'rgba(226,204,140,0.85)' : 'rgba(26,36,48,0.85)';
                g.fillRect(6 + c * 21, r * 21 + 5, 13, 11);
                g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(6 + c * 21, r * 21 + 5, 13, 3);
              }
            }
          });
        }
        var palettes = [
          { tex: winTex('#586573', 0.22), roof: 0x6d7884 },
          { tex: winTex('#7f807c', 0.18), roof: 0x757670 },
          { tex: winTex('#755f56', 0.24), roof: 0x6a5a54 },
          { tex: winTex('#46606d', 0.20), roof: 0x5a6a75 }
        ];
        var sideMats = [];
        for (var sm = 0; sm < palettes.length; sm++) sideMats.push(new THREE.MeshStandardMaterial({ map: palettes[sm].tex, roughness: 0.85, metalness: 0.05 }));

        function buildingMesh(w, h, d, pi) {
          var pal = palettes[pi % palettes.length];
          var roofM = K.mat(pal.roof, { rough: 0.9 });
          var smm = sideMats[pi % sideMats.length];
          var body = new THREE.Mesh(unitBoxGeo, [smm, smm, roofM, roofM, smm, smm]);
          body.scale.set(w, h, d);
          return body;
        }
        function makeBuilding() {
          var g = new THREE.Group();
          var w = 1.7 + rnd() * 1.2, d = 1.5 + rnd() * 1.1, h = 1.0 + rnd() * 0.9;
          var pi = Math.floor(rnd() * 4);
          var body = buildingMesh(w, h, d, pi); body.position.y = h / 2; g.add(body);
          var ac = SBox(0.45, 0.18, 0.34, 0x9aa2a8, { rough: 0.8 }); ac.position.set(w * 0.2, h + 0.09, d * 0.1); g.add(ac);
          if (rnd() < 0.55) { var tank = Cyl(0.2, 0.2, 0.4, 8, 0x8a7a68, { rough: 0.85 }); tank.position.set(-w * 0.22, h + 0.2, -d * 0.15); g.add(tank); }
          if (rnd() < 0.4) { var ant = Cyl(0.025, 0.035, 0.7, 4, 0x9aa4ae); ant.position.set(w * 0.05, h + 0.35, -d * 0.25); g.add(ant); }
          if (rnd() < 0.35) { var pad = Cyl(0.42, 0.42, 0.05, 12, 0x59636e, { rough: 0.7 }); pad.position.set(0, h + 0.03, 0); g.add(pad); }
          return g;
        }
        function makeTower() {
          var g = new THREE.Group();
          var h = 3.2 + rnd() * 1.6, w = 1.5 + rnd() * 0.7;
          var pi = Math.floor(rnd() * 4);
          var body = buildingMesh(w, h, w, pi); body.position.y = h / 2; g.add(body);
          var crown = SBox(w * 0.62, 0.5, w * 0.62, palettes[pi].roof, { rough: 0.9 }); crown.position.y = h + 0.25; g.add(crown);
          var ant = Cyl(0.04, 0.05, 1.0, 4, 0x9aa4ae); ant.position.y = h + 1.0; g.add(ant);
          var beacon = Sph(0.08, 6, 0xffd9a0, { basic: true }); beacon.position.y = h + 1.55; g.add(beacon);
          g.userData.beacon = beacon;
          return g;
        }
        function makeBridge() {
          var g = new THREE.Group();
          var w = 8.5, y0 = 1.35;
          var deck = SBox(w, 0.16, 1.3, 0x3b4450, { rough: 0.85 }); deck.position.y = y0; g.add(deck);
          var rail1 = SBox(w, 0.12, 0.08, 0x8a94a0, { rough: 0.6, metal: 0.3 }); rail1.position.set(0, y0 + 0.16, 0.62); g.add(rail1);
          var rail2 = SBox(w, 0.12, 0.08, 0x8a94a0, { rough: 0.6, metal: 0.3 }); rail2.position.set(0, y0 + 0.16, -0.62); g.add(rail2);
          for (var i = -1; i <= 1; i++) {
            var p = SBox(0.34, y0, 0.42, 0x5d6670, { rough: 0.9 }); p.position.set(i * 3.0, y0 / 2, 0); g.add(p);
          }
          var lane = SBox(w - 0.4, 0.02, 0.08, 0xc8cdd2, { basic: true }); lane.position.set(0, y0 + 0.09, 0); g.add(lane);
          var carCols = [0xd8c880, 0xd6dbe0, 0x6f8da8, 0x9a8aa8];
          for (var c = 0; c < 4; c++) {
            var car = SBox(0.42, 0.16, 0.26, carCols[c], { rough: 0.5, metal: 0.3 });
            car.position.set(-3 + c * 2, y0 + 0.17, c % 2 ? 0.25 : -0.25); g.add(car);
          }
          return g;
        }
        function makePark() {
          var g = new THREE.Group();
          var lawn = SBox(4.6, 0.12, 3.4, 0x3c5a48, { rough: 1 }); lawn.position.y = 0.06; g.add(lawn);
          var path = SBox(4.6, 0.13, 0.5, 0x8a8374, { rough: 0.95 }); path.position.y = 0.065; g.add(path);
          var pond = Cyl(0.8, 0.8, 0.13, 12, 0x3e5a70, { rough: 0.4, metal: 0.1 }); pond.position.set(1.2, 0.065, 0.7); g.add(pond);
          for (var i = 0; i < 5; i++) {
            var tr = Cyl(0.08, 0.11, 0.5, 5, 0x5a4a3a); tr.position.set(-1.6 + i * 0.8, 0.25, i % 2 ? 0.9 : -0.8); g.add(tr);
            var cr = Sph(0.42 + rnd() * 0.15, 7, i % 2 ? 0x43684e : 0x3b5c47, { rough: 0.95, flat: true });
            cr.position.set(tr.position.x, 0.8, tr.position.z); g.add(cr);
          }
          return g;
        }

        function placeBld(o, z) { o.position.set(rand(-16, 16), 0, z); o.rotation.y = Math.floor(rnd() * 4) * Math.PI / 2; o.scale.setScalar(0.9 + rnd() * 0.4); }
        for (var i = 0; i < 12; i++) addMover(ctx, makeBuilding(), 0.88 + rnd() * 0.3, placeBld, { near: 22, far: -40 });
        for (var t = 0; t < 4; t++) addMover(ctx, makeTower(), 0.78 + rnd() * 0.25, placeBld, {
          near: 22, far: -44,
          tick: function (o, tt, dt) { if (o.userData.beacon) o.userData.beacon.scale.setScalar(0.85 + Math.sin(tt * 4) * 0.25); }
        });
        function placeFlat(o, z) { o.position.set(rand(-15, 15), 0, z); o.rotation.y = (rnd() - 0.5) * 0.4; o.scale.setScalar(0.92 + rnd() * 0.25); }
        for (var b = 0; b < 2; b++) addMover(ctx, makeBridge(), 0.9 + rnd() * 0.2, placeFlat, { near: 22, far: -40 });
        for (var p = 0; p < 3; p++) addMover(ctx, makePark(), 0.9 + rnd() * 0.2, placeFlat, { near: 22, far: -40 });

        function placeCloud(o, z) { o.position.set(rand(-20, 20), skyY(z, 5, 14), z); o.scale.set(rand(6, 11), rand(2.4, 4.4), 1); }
        for (var c = 0; c < 6; c++) addMover(ctx, cloudSprite(0xd8e2ec, 0.22, 6, 3), 1.5 + rnd() * 1.2, placeCloud, { near: 24, far: -24 });

        /* 먼 스카이라인 (화면 위쪽에 보이도록 가깝게) */
        var back = new THREE.Group();
        for (var s = 0; s < 22; s++) {
          var bx = -44 + rnd() * 88;
          var bw = 1.5 + rnd() * 1.9, bh = 3.4 + rnd() * 4.4;
          var bz = -17 - rnd() * 6;
          var col = s % 3 === 0 ? 0x3a5068 : s % 3 === 1 ? 0x33475e : 0x425a73;
          var sb = SBox(bw, bh, bw, col, { rough: 1 }); sb.position.set(bx, bh / 2, bz); back.add(sb);
          if (bh > 6.2) { var sp = Cyl(0.04, 0.07, 1.6, 4, 0x63788e); sp.position.set(bx, bh + 0.8, bz); back.add(sp); }
        }
        ctx.group.add(back);
      }

      /* ── 5. 미래 사이버 도시 ────────────────────── */
      function buildFuture(ctx) {
        var rnd = ctx.rnd;
        var tex = K.canvasTex(256, 256, function (g) {
          g.fillStyle = '#0b0e24'; g.fillRect(0, 0, 256, 256);
          for (var by = 0; by < 4; by++) for (var bx = 0; bx < 4; bx++) {
            g.fillStyle = 'rgba(30,36,72,0.55)'; g.fillRect(bx * 64 + 4, by * 64 + 4, 56, 56);
          }
          g.strokeStyle = 'rgba(70,158,186,0.30)'; g.lineWidth = 1.5;
          for (var i = 0; i <= 4; i++) {
            g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 256); g.stroke();
            g.beginPath(); g.moveTo(0, i * 64); g.lineTo(256, i * 64); g.stroke();
          }
          g.strokeStyle = 'rgba(128,90,200,0.24)'; g.lineWidth = 1;
          for (var k = 0; k < 4; k++) g.strokeRect(k * 64 + 16, k * 64 + 16, 32, 32);
          g.fillStyle = 'rgba(160,215,240,0.32)';
          for (var n = 0; n <= 4; n++) for (var m = 0; m <= 4; m++) g.fillRect(n * 64 - 2, m * 64 - 2, 4, 4);
          g.strokeStyle = 'rgba(70,158,186,0.25)';
          for (var d = 0; d < 8; d++) {
            var x = 10 + Math.random() * 230, y = 10 + Math.random() * 230;
            g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() < 0.5 ? 14 : 0), y + 12); g.stroke();
          }
        });
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(4, 4);
        groundTexs[4] = tex;
        groundMats[4] = new THREE.MeshBasicMaterial({ map: tex });

        function neonBand(color) { return new THREE.Mesh(ringUnitGeo, K.mat(color, { basic: true })); }

        function makeFutureTower(kind) {
          var g = new THREE.Group();
          var h = 2.2 + rnd() * 2.4;
          var r = 0.5 + rnd() * 0.35;
          var body = Cyl(r * 0.58, r, h, 6, kind % 2 ? 0x1a1f44 : 0x242a58, { rough: 0.5, metal: 0.55 });
          body.position.y = h / 2; body.rotation.y = rnd() * 0.6; g.add(body);
          var bands = 2 + (kind % 3);
          for (var i = 0; i < bands; i++) {
            var b = neonBand(i % 2 ? 0x2b8299 : 0x6a4aa8);
            var br = r * (1 - 0.42 * (i + 1) / (bands + 1)) * 1.14;
            b.rotation.x = Math.PI / 2;
            b.position.y = h * (0.22 + 0.56 * (i / Math.max(1, bands - 1)));
            b.scale.set(br, br, 1);
            g.add(b);
          }
          var strip = SBox(0.07, h * 0.72, 0.07, kind % 2 ? 0x2b8299 : 0x6a4aa8, { basic: true });
          strip.position.set(0, h * 0.45, r * 0.85); g.add(strip);
          var pad = Cyl(r * 0.55, r * 0.6, 0.14, 6, 0x2c3266, { rough: 0.5, metal: 0.4 }); pad.position.y = h + 0.05; g.add(pad);
          var ant = Cyl(0.025, 0.04, 0.8 + rnd() * 0.6, 4, 0x4a5480); ant.position.y = h + 0.45; g.add(ant);
          var bh = 0.5 + 0.8 + rnd() * 0.6;
          var bc = Sph(0.07, 6, kind % 2 ? 0x8fd8e8 : 0xc0a0f0, { basic: true }); bc.position.y = h + bh; g.add(bc);
          g.userData.beacon = bc;
          return g;
        }
        function makeSkyBridge() {
          var g = new THREE.Group();
          var w = 7.5 + rnd() * 2, y0 = 1.5;
          var deck = SBox(w, 0.16, 1.15, 0x191e48, { rough: 0.45, metal: 0.5 }); deck.position.y = y0; g.add(deck);
          var e1 = SBox(w, 0.07, 0.08, 0x2b8299, { basic: true }); e1.position.set(0, y0 + 0.1, 0.58); g.add(e1);
          var e2 = SBox(w, 0.07, 0.08, 0x6a4aa8, { basic: true }); e2.position.set(0, y0 + 0.1, -0.58); g.add(e2);
          for (var i = -1; i <= 1; i++) {
            var py = Cyl(0.09, 0.13, y0, 6, 0x232a58, { rough: 0.5, metal: 0.4 }); py.position.set(i * w * 0.33, y0 / 2, 0); g.add(py);
            var ring = new THREE.Mesh(torusGeo, K.mat(0x2b8299, { basic: true }));
            ring.rotation.x = Math.PI / 2; ring.position.set(i * w * 0.33, y0 * 0.55, 0); ring.scale.set(0.28, 0.28, 0.28); g.add(ring);
          }
          var carCols = [0x8fa8c8, 0x5f8a9c, 0x9a86c4];
          for (var c = 0; c < 3; c++) {
            var car = SBox(0.46, 0.12, 0.24, carCols[c], { basic: true });
            car.position.set(-w * 0.3 + c * w * 0.3, y0 + 0.2, c % 2 ? 0.26 : -0.26); g.add(car);
          }
          return g;
        }
        function makeHoverGate() {
          var g = new THREE.Group();
          var pad = Cyl(0.9, 1.0, 0.14, 8, 0x1e2450, { rough: 0.5, metal: 0.5 }); pad.position.y = 0.07; g.add(pad);
          var gate = new THREE.Mesh(ringUnitGeo, K.mat(0x6a4aa8, { basic: true }));
          gate.scale.set(1.25, 1.25, 1.25); gate.position.y = 1.55; gate.rotation.y = 0.35; g.add(gate);
          var inner = new THREE.Mesh(ringUnitGeo, K.mat(0x2b8299, { basic: true }));
          inner.scale.set(0.9, 0.9, 0.9); inner.position.y = 1.55; inner.rotation.y = 0.35; g.add(inner);
          return g;
        }
        function makeHolo() {
          var htex = K.canvasTex(128, 64, function (g) {
            g.fillStyle = 'rgba(10,14,40,0.92)'; g.fillRect(0, 0, 128, 64);
            g.strokeStyle = 'rgba(90,200,225,0.8)'; g.lineWidth = 2; g.strokeRect(3, 3, 122, 58);
            for (var i = 0; i < 6; i++) {
              g.fillStyle = i % 2 ? 'rgba(150,110,220,0.7)' : 'rgba(90,200,225,0.7)';
              g.fillRect(12 + i * 18, 18, 12, 20 + (i % 3) * 5);
            }
            g.fillStyle = 'rgba(220,240,255,0.7)'; g.fillRect(12, 48, 70, 4);
          });
          var g = new THREE.Group();
          var pad = Cyl(0.5, 0.6, 0.12, 8, 0x1e2450, { rough: 0.5, metal: 0.5 }); pad.position.y = 0.06; g.add(pad);
          var pole = Cyl(0.06, 0.08, 1.0, 5, 0x232a58, { rough: 0.5, metal: 0.4 }); pole.position.y = 0.6; g.add(pole);
          var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: htex, transparent: true, opacity: 0.72, depthWrite: false }));
          sp.scale.set(2.3, 1.15, 1); sp.position.y = 1.9; g.add(sp);
          return g;
        }

        function placeTower(o, z) { o.position.set(rand(-16, 16), 0, z); o.rotation.y = rnd() * TAU; o.scale.setScalar(0.9 + rnd() * 0.4); }
        for (var i = 0; i < 10; i++) addMover(ctx, makeFutureTower(i), 0.8 + rnd() * 0.35, placeTower, {
          near: 22, far: -42,
          tick: function (o, tt, dt) { if (o.userData.beacon) o.userData.beacon.scale.setScalar(0.8 + Math.sin(tt * 4 + o.position.x) * 0.25); }
        });
        function placeFlat(o, z) { o.position.set(rand(-14, 14), 0, z); o.rotation.y = (rnd() - 0.5) * 0.35; o.scale.setScalar(0.92 + rnd() * 0.25); }
        for (var b = 0; b < 3; b++) addMover(ctx, makeSkyBridge(), 0.9 + rnd() * 0.2, placeFlat, { near: 22, far: -40 });
        for (var hg = 0; hg < 2; hg++) addMover(ctx, makeHoverGate(), 0.85 + rnd() * 0.2, placeFlat, { near: 22, far: -42 });
        for (var holo = 0; holo < 2; holo++) addMover(ctx, makeHolo(), 0.9 + rnd() * 0.2, placeFlat, { near: 22, far: -44 });

        function placeSp(o, z) { o.position.set(rand(-20, 20), skyY(z, 5, 14), z); o.scale.set(rand(6, 11), rand(2.2, 4), 1); }
        for (var c = 0; c < 5; c++) addMover(ctx, cloudSprite(0x3a3a6a, 0.22, 6, 3), 1.4 + rnd() * 1.0, placeSp, { near: 24, far: -24 });

        /* 먼 미래 스카이라인 (화면 위쪽에 보이도록 가깝게) */
        var back = new THREE.Group();
        for (var s = 0; s < 16; s++) {
          var bx = -42 + rnd() * 84;
          var bh = 3.6 + rnd() * 4.0, br = 0.9 + rnd() * 0.9;
          var bz = -16 - rnd() * 6;
          var tb = Cyl(br * 0.5, br, bh, 6, s % 2 ? 0x232a58 : 0x2a3166, { rough: 0.5, metal: 0.4 }); tb.position.set(bx, bh / 2, bz); back.add(tb);
          var band = new THREE.Mesh(ringUnitGeo, K.mat(s % 2 ? 0x2b7f96 : 0x5f4599, { basic: true }));
          band.rotation.x = Math.PI / 2; band.position.set(bx, bh * 0.68, bz); band.scale.set(br * 0.9, br * 0.9, 0.9); back.add(band);
          var sp = Cyl(0.04, 0.06, 1.4, 4, 0x3a4278); sp.position.set(bx, bh + 0.7, bz); back.add(sp);
          var tip = Sph(0.09, 5, s % 2 ? 0x6fb8cc : 0x9a7ad0, { basic: true }); tip.position.set(bx, bh + 1.45, bz); back.add(tip);
        }
        ctx.group.add(back);

        /* 밤하늘 별 (어둡게) */
        for (var st = 0; st < 12; st++) {
          var stz = -22 + rnd() * 30;
          var sp2 = glowSprite(whiteGlowTex, st % 3 ? 0xcfe0ff : 0xffffff, 0.5, 0.5 + rnd() * 0.5, 0.5 + rnd() * 0.5, true);
          sp2.position.set(rand(-26, 26), skyY(stz, 4, 16), stz);
          ctx.group.add(sp2);
        }
      }

      /* ── 6. 깊은 우주 ───────────────────────────── */
      function buildSpace(ctx) {
        var rnd = ctx.rnd;
        var tex = K.canvasTex(256, 256, function (g) {
          g.fillStyle = '#05060f'; g.fillRect(0, 0, 256, 256);
          function blob(x, y, r, c0) {
            for (var ox = -256; ox <= 256; ox += 256) for (var oy = -256; oy <= 256; oy += 256) {
              var gr = g.createRadialGradient(x + ox, y + oy, 1, x + ox, y + oy, r);
              gr.addColorStop(0, c0); gr.addColorStop(1, 'rgba(0,0,0,0)');
              g.fillStyle = gr; g.beginPath(); g.arc(x + ox, y + oy, r, 0, Math.PI * 2); g.fill();
            }
          }
          blob(70, 80, 70, 'rgba(88,68,150,0.22)');
          blob(190, 170, 80, 'rgba(46,110,132,0.18)');
          blob(200, 50, 44, 'rgba(120,70,120,0.14)');
          blob(60, 210, 50, 'rgba(60,90,150,0.14)');
          for (var i = 0; i < 120; i++) {
            var x = Math.random() * 256, y = Math.random() * 256;
            g.fillStyle = 'rgba(230,238,255,' + (0.25 + Math.random() * 0.5).toFixed(2) + ')';
            var s = Math.random() < 0.15 ? 2 : 1;
            g.fillRect(x, y, s, s);
          }
        });
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(2, 2);
        groundTexs[5] = tex;
        groundMats[5] = new THREE.MeshBasicMaterial({ map: tex });

        function planetTex(c1, c2, c3) {
          return K.canvasTex(128, 128, function (g) {
            g.fillStyle = c1; g.fillRect(0, 0, 128, 128);
            for (var i = 0; i < 9; i++) {
              g.fillStyle = i % 2 ? c2 : c3;
              g.globalAlpha = 0.5 + Math.random() * 0.3;
              g.beginPath(); g.ellipse(64, Math.random() * 128, 90, 4 + Math.random() * 12, 0, 0, Math.PI * 2); g.fill();
            }
            g.globalAlpha = 1;
          });
        }
        var planetRingGeo = K.geo('shPlanetRing', function () { return new THREE.RingGeometry(1.35, 2.15, 28); });
        var unitSphere = K.sphereGeo(1, 18);
        function makePlanet(r, c1, c2, c3, ringed) {
          var g = new THREE.Group();
          var body = new THREE.Mesh(unitSphere, new THREE.MeshStandardMaterial({ map: planetTex(c1, c2, c3), roughness: 0.9, metalness: 0.05 }));
          body.scale.setScalar(r);
          g.add(body);
          if (ringed) {
            var rg = new THREE.Mesh(planetRingGeo, new THREE.MeshBasicMaterial({ color: 0x9a94b8, transparent: true, opacity: 0.5, side: THREE.DoubleSide, fog: false }));
            rg.rotation.x = -Math.PI / 2 + 0.42; rg.rotation.y = 0.18; rg.scale.setScalar(r);
            g.add(rg);
            g.userData.ring = rg;
          }
          return g;
        }
        function placePlanet(o, z) {
          o.position.set(rand(-13, 13), 0.8 + rnd() * 2.0, z);
          o.rotation.y = rnd() * TAU;
        }
        addMover(ctx, makePlanet(2.3, '#6a6386', '#857da4', '#575178', true), 0.4 + rnd() * 0.15, placePlanet, { near: 22, far: -46 });
        addMover(ctx, makePlanet(1.5, '#466775', '#5d8492', '#395461', false), 0.45 + rnd() * 0.15, placePlanet, { near: 22, far: -44 });
        addMover(ctx, makePlanet(1.2, '#8a7c66', '#a3957c', '#6e6352', false), 0.5 + rnd() * 0.15, placePlanet, { near: 22, far: -42 });
        addMover(ctx, makePlanet(1.8, '#5a4e7c', '#7466a0', '#453b63', true), 0.42 + rnd() * 0.15, placePlanet, { near: 22, far: -45 });

        var astGeos = [
          K.geo('shAst0', function () { return new THREE.DodecahedronGeometry(1, 0); }),
          K.geo('shAst1', function () { return new THREE.IcosahedronGeometry(1, 0); }),
          K.geo('shAst2', function () { return new THREE.OctahedronGeometry(1, 0); })
        ];
        function makeAsteroid() {
          var m = new THREE.Mesh(astGeos[Math.floor(rnd() * 3)], K.mat(rnd() < 0.5 ? 0x5c564e : 0x6b6257, { flat: true, rough: 1 }));
          m.userData.sx = (rnd() - 0.5) * 1.2; m.userData.sy = (rnd() - 0.5) * 1.2;
          return m;
        }
        function placeAst(o, z) {
          o.position.set(rand(-16, 16), 0.5 + rnd() * 1.8, z);
          o.rotation.set(rnd() * TAU, rnd() * TAU, rnd() * TAU);
          o.scale.setScalar(0.35 + rnd() * 0.55);
        }
        for (var a = 0; a < 11; a++) addMover(ctx, makeAsteroid(), 0.85 + rnd() * 0.5, placeAst, {
          near: 22, far: -44,
          tick: function (o, tt, dt) { o.rotation.x += o.userData.sx * dt; o.rotation.y += o.userData.sy * dt; }
        });

        function makeStar(big) {
          var sp = glowSprite(whiteGlowTex, rnd() < 0.3 ? 0xcfe0ff : 0xffffff, big ? 0.7 : 0.42 + rnd() * 0.22, 1, 1, true);
          var s = big ? 1.15 + rnd() * 0.6 : 0.32 + rnd() * 0.5;
          sp.scale.set(s, s, 1);
          return sp;
        }
        function placeStar(o, z) {
          o.position.set(rand(-26, 26), skyY(z, 4, 17), z);
        }
        for (var st = 0; st < 26; st++) {
          addMover(ctx, makeStar(st % 7 === 0), 0.25 + rnd() * 0.35, placeStar, { near: 24, far: -26 });
        }

        /* 성운 (은은한 발광) */
        var nebTex = K.glowTexture('rgba(190,170,255,.8)');
        var neb1 = glowSprite(nebTex, 0x8a6ae0, 0.22, 30, 13, true); neb1.position.set(-14, 2.2, -25); ctx.group.add(neb1);
        var neb2 = glowSprite(nebTex, 0x3f8ab0, 0.20, 26, 11, true); neb2.position.set(15, 1.8, -23); ctx.group.add(neb2);
        var neb3 = glowSprite(nebTex, 0xb05a9a, 0.15, 22, 10, true); neb3.position.set(2, 2.8, -26); ctx.group.add(neb3);

        /* 지평선 너머 거대 행성 */
        var bigP = makePlanet(2.2, '#5a5278', '#7a7098', '#484268', true);
        bigP.position.set(-14, 0.9, -25);
        bigP.rotation.y = 0.6;
        ctx.group.add(bigP);
        var moon = makePlanet(0.9, '#8a8a96', '#a6a6b2', '#72727e', false);
        moon.position.set(15, 2.6, -24);
        ctx.group.add(moon);
      }

      var THEMES = [
        {
          key: 'ocean', name: '바다 & 섬', emoji: '🌊',
          sky: 0x102535, fog: 0x173649, fogNear: 40, fogFar: 120,
          hemiSky: 0xcfe9ff, hemiGround: 0x123a55, hemiI: 0.55,
          sunCol: 0xfff4dc, sunI: 0.95, fillCol: 0x9fe4ff, fillI: 0.32,
          groundScroll: [0.09, 0.012], build: buildOcean
        },
        {
          key: 'mountain', name: '험준한 산맥', emoji: '🏔️',
          sky: 0x152b35, fog: 0x27414a, fogNear: 40, fogFar: 116,
          hemiSky: 0xd6ecf0, hemiGround: 0x16352c, hemiI: 0.58,
          sunCol: 0xfff1da, sunI: 0.92, fillCol: 0x9fe4d8, fillI: 0.30,
          groundScroll: [0.14, 0.03], build: buildMountain
        },
        {
          key: 'medieval', name: '중세 성채 도시', emoji: '🏰',
          sky: 0x2b2838, fog: 0x3b3746, fogNear: 40, fogFar: 118,
          hemiSky: 0xf2e4d2, hemiGround: 0x2c2a36, hemiI: 0.58,
          sunCol: 0xffe9cc, sunI: 0.95, fillCol: 0xb9a6d8, fillI: 0.30,
          groundScroll: [0.11, 0.02], build: buildMedieval
        },
        {
          key: 'modern', name: '현대 도시 상공', emoji: '🏙️',
          sky: 0x12233b, fog: 0x1e3550, fogNear: 40, fogFar: 118,
          hemiSky: 0xd0e2ff, hemiGround: 0x1a2840, hemiI: 0.60,
          sunCol: 0xfff2e0, sunI: 0.95, fillCol: 0x9fc4ff, fillI: 0.32,
          groundScroll: [0.10, 0.015], build: buildModern
        },
        {
          key: 'future', name: '미래 사이버 도시', emoji: '🌃',
          sky: 0x080a1e, fog: 0x131535, fogNear: 38, fogFar: 112,
          hemiSky: 0xa0b6ff, hemiGround: 0x0b0f2c, hemiI: 0.50,
          sunCol: 0xcadcff, sunI: 0.72, fillCol: 0xa678ff, fillI: 0.30,
          groundScroll: [0.07, 0.0], build: buildFuture
        },
        {
          key: 'space', name: '깊은 우주', emoji: '🌌',
          sky: 0x03040c, fog: 0x070a18, fogNear: 70, fogFar: 230,
          hemiSky: 0x8f9ccf, hemiGround: 0x0a0c1a, hemiI: 0.62,
          sunCol: 0xfff4e6, sunI: 1.05, fillCol: 0x6f7fd0, fillI: 0.42,
          groundScroll: [0.05, 0.008], build: buildSpace
        }
      ];

      function themeForStage(stage) {
        return ((Math.max(1, stage) - 1) % THEMES.length);
      }

      function buildTheme(idx) {
        if (themeGroups[idx]) return;
        var def = THEMES[idx];
        var group = new THREE.Group();
        group.visible = false;
        scene.add(group);
        themeGroups[idx] = group;
        themeMovers[idx] = [];
        var rnd = K.mulberry(20261219 + idx * 977);
        def.build({ group: group, movers: themeMovers[idx], rnd: rnd, idx: idx });
      }

      function layoutTheme(idx) {
        var movers = themeMovers[idx] || [];
        var n = movers.length || 1;
        for (var i = 0; i < n; i++) {
          var m = movers[i];
          var q = ((i * 47) % n) / n;
          var z = m.far + (0.08 + 0.86 * q + Math.random() * 0.05) * (m.near - m.far);
          m.place(m.obj, z);
        }
      }

      function setTheme(idx) {
        idx = ((idx % THEMES.length) + THEMES.length) % THEMES.length;
        buildTheme(idx);
        if (activeTheme >= 0 && themeGroups[activeTheme]) themeGroups[activeTheme].visible = false;
        activeTheme = idx;
        var def = THEMES[idx];
        themeGroups[idx].visible = true;

        scene.background.setHex(def.sky);
        scene.fog.color.setHex(def.fog);
        scene.fog.near = def.fogNear;
        scene.fog.far = def.fogFar;
        hemi.color.setHex(def.hemiSky); hemi.groundColor.setHex(def.hemiGround); hemi.intensity = def.hemiI;
        sun.color.setHex(def.sunCol); sun.intensity = def.sunI;
        fill.color.setHex(def.fillCol); fill.intensity = def.fillI;
        if (groundMats[idx]) ground.material = groundMats[idx];

        layoutTheme(idx);

        if (subEl) subEl.textContent = def.emoji + ' ' + def.name + ' · 편대를 뚫고 보스를 격추하라';
        if (themeEl) themeEl.textContent = def.emoji + ' ' + def.name;
      }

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

      /* ── 보스: 스테이지별 6종 거대 보스 ───────────
         Stage 1 바다   → 쌍동선 중폭격기 (seabomber)
         Stage 2 산맥   → 다연장 산악요새 (mountainfort)
         Stage 3 중세   → 중세 비행전함 (skygalleon)
         Stage 4 현대   → 스텔스 수송전투기 (stealthcarrier)
         Stage 5 미래   → 사이버 네온 모함 (cybermothership)
         Stage 6 우주   → 성간 드레드노트 (dreadnought)
         7스테이지 이후는 6종이 순환하며 조금씩 더 커진다. */

      /* 공용 포탑 부품 — 바깥 그룹에 붙이고 turrets 배열에 넣으면 플레이어를 조준 회전한다 */
      function bsAddTurret(g, list, tx, ty, tz, s, barrels, plateM, hullD, trimM, steelM, glowM) {
        var tur = new THREE.Group();
        var base = new THREE.Mesh(K.cylGeo(0.34 * s, 0.46 * s, 0.3 * s, 14), plateM);
        tur.add(base);
        var dome = new THREE.Mesh(K.sphereGeo(0.33 * s, 12), hullD);
        dome.scale.y = 0.72; dome.position.y = 0.2 * s; tur.add(dome);
        var n = barrels || 2;
        for (var b = 0; b < n; b++) {
          var bx = n === 1 ? 0 : (b - (n - 1) / 2) * 0.19 * s;
          var brl = new THREE.Mesh(K.cylGeo(0.065 * s, 0.085 * s, 1.15 * s, 8), steelM);
          brl.rotation.x = Math.PI / 2;
          brl.position.set(bx, 0.16 * s, 0.5 * s);
          tur.add(brl);
          var tip = new THREE.Mesh(K.cylGeo(0.085 * s, 0.085 * s, 0.16 * s, 8), trimM);
          tip.rotation.x = Math.PI / 2; tip.position.set(bx, 0.16 * s, 1.06 * s);
          tur.add(tip);
        }
        var ring = new THREE.Mesh(K.geo('bsTurRing' + (+s).toFixed(2), function () { return new THREE.TorusGeometry(0.4 * s, 0.055 * s, 5, 16); }), trimM);
        ring.rotation.x = Math.PI / 2; ring.position.y = 0.1 * s; tur.add(ring);
        if (glowM) {
          var gl = new THREE.Mesh(K.sphereGeo(0.1 * s, 8), glowM);
          gl.position.set(0, 0.42 * s, 0.02 * s); tur.add(gl);
        }
        tur.position.set(tx, ty, tz);
        g.add(tur);
        list.push(tur);
        return tur;
      }

      /* ── Stage 1 · 바다: 쌍동선 중폭격기 ─────────── */
      function makeBossSeaBomber() {
        var g = new THREE.Group();
        var hullM = K.mat(0x3f5e82, { metal: 0.55, rough: 0.4 });
        var hullD = K.mat(0x1d2c45, { metal: 0.6, rough: 0.42 });
        var plateM = K.mat(0xa3222d, { metal: 0.4, rough: 0.42, emissive: 0x3a060c, emi: 0.5 });
        var trimM = K.mat(0xffc94a, { metal: 0.75, rough: 0.25, emissive: 0x4a3200, emi: 0.45 });
        var glowM = K.mat(0xff5a2b, { basic: true });
        var glassM = K.mat(0x9fe8ff, { metal: 0.45, rough: 0.08, emissive: 0x1a4a66, emi: 0.55 });
        var steelM = K.mat(0x27324d, { metal: 0.7, rough: 0.35 });
        var jetM = K.mat(0x7df3ff, { basic: true, opacity: 0.85 });
        var props = [], jets = [], turrets = [], spins = [];

        /* 쌍동 동체 2기 (x = ±1.85) — 꼬리 z=-3.1 → 기수 z=+1.9 */
        for (var sd = -1; sd <= 1; sd += 2) {
          var fx = sd * 1.85;
          var body = new THREE.Mesh(latheGeo('bs1Fuse', [
            [0.18, 0], [0.62, 0.35], [0.86, 1.05], [0.94, 2.1], [0.9, 3.1],
            [0.74, 3.9], [0.5, 4.5], [0.24, 4.86], [0, 5.0]
          ], 18), hullM);
          body.rotation.x = Math.PI / 2; body.position.set(fx, 0.05, -3.1); g.add(body);
          /* 기수 붉은 밴드 + 스피너 + 4엽 프로펠러 */
          var band = new THREE.Mesh(K.geo('bs1Band', function () { return new THREE.TorusGeometry(0.82, 0.1, 8, 24); }), plateM);
          band.position.set(fx, 0.05, 1.72); g.add(band);
          var spin = new THREE.Mesh(K.coneGeo(0.34, 0.8, 12), plateM);
          spin.rotation.x = Math.PI / 2; spin.position.set(fx, 0.05, 2.2); g.add(spin);
          var prop = new THREE.Group();
          var pb = K.boxGeo(0.18, 2.9, 0.07);
          for (var b = 0; b < 4; b++) { var bl = new THREE.Mesh(pb, steelM); bl.rotation.z = b * Math.PI / 4; prop.add(bl); }
          prop.position.set(fx, 0.05, 1.98); g.add(prop); props.push(prop);
          var disc = propDisc(propDiscMatWarm); disc.scale.setScalar(1.5); disc.position.set(fx, 0.05, 2.0); g.add(disc);
          /* 후방 엔진 불꽃 */
          var jet = new THREE.Mesh(K.coneGeo(0.5, 1.9, 10), jetM);
          jet.rotation.x = -Math.PI / 2; jet.position.set(fx, 0.22, -4.0); g.add(jet); jets.push(jet);
          var jg = new THREE.Sprite(bossGlowMat(0x7df3ff)); jg.scale.set(2.1, 2.1, 1); jg.position.set(fx, 0.22, -3.35); g.add(jg);
          /* 조종석 캐노피 */
          var can = new THREE.Mesh(K.sphereGeo(0.42, 12), glassM);
          can.scale.set(0.86, 0.8, 1.9); can.position.set(fx, 0.58, 1.1); g.add(can);
          var canFrame = new THREE.Mesh(K.boxGeo(0.78, 0.08, 0.16), trimM); canFrame.position.set(fx, 0.95, 1.1); g.add(canFrame);
          /* 꼬리 수직날개 */
          var fin = new THREE.Mesh(extrudeGeo('bs1Fin', function (sh) {
            sh.moveTo(0, 0); sh.lineTo(0.4, 1.25); sh.lineTo(0.95, 1.55); sh.lineTo(1.55, 1.4); sh.lineTo(1.95, 0); sh.closePath();
          }, 0.17, 0.05), plateM);
          fin.rotation.y = -Math.PI / 2;
          var fg = new THREE.Group(); fg.add(fin);
          fg.position.set(fx, 0.5, -2.95); g.add(fg);
          var finTip = new THREE.Mesh(K.boxGeo(0.2, 0.28, 0.5), trimM); finTip.position.set(fx, 1.85, -2.25); g.add(finTip);
        }

        /* 중앙 곤돌라(무장 폭격실) — 글래스 노즈 + 코어 발광(눈) */
        var gond = new THREE.Mesh(latheGeo('bs1Gond', [
          [0.15, 0], [0.55, 0.3], [0.8, 0.95], [0.86, 1.9], [0.8, 2.9], [0.62, 3.7], [0.36, 4.2], [0.12, 4.45], [0, 4.5]
        ], 16), hullD);
        gond.rotation.x = Math.PI / 2; gond.position.set(0, -0.25, -1.6); g.add(gond);
        var noseGlass = new THREE.Mesh(K.sphereGeo(0.5, 12), glassM);
        noseGlass.scale.set(0.9, 0.75, 1.6); noseGlass.position.set(0, 0.3, 2.0); g.add(noseGlass);
        var eye = new THREE.Mesh(K.sphereGeo(0.32, 12), glowM);
        eye.scale.set(1.2, 0.8, 1.05); eye.position.set(0, 0.3, 2.72); g.add(eye);
        var eyeRing = new THREE.Mesh(K.geo('bs1EyeRing', function () { return new THREE.TorusGeometry(0.46, 0.075, 6, 18); }), trimM);
        eyeRing.position.set(0, 0.3, 2.72); g.add(eyeRing);
        /* 폭탄창 도어 발광 */
        for (var bd = -1; bd <= 1; bd += 2) {
          var bay = new THREE.Mesh(K.boxGeo(0.5, 0.08, 1.5), glowM);
          bay.position.set(bd * 0.42, -0.5, 0.2); g.add(bay);
        }

        /* 거대 주익 — 쌍동을 가로지르는 후퇴익 (스팬 ±7.1) */
        var BS1_WING = [
          [0, 1.55], [2.2, 1.36], [4.6, 0.92], [6.3, 0.42], [7.05, -0.12],
          [7.12, -0.7], [6.3, -1.2], [4.4, -1.72], [2.1, -2.1], [0, -2.2]
        ];
        var wingR = new THREE.Mesh(polyGeo('bs1WingR', 1, BS1_WING, 0.32, 0.1), hullM);
        wingR.rotation.x = Math.PI / 2; wingR.position.set(0, 0.12, -0.35); g.add(wingR);
        var wingL = new THREE.Mesh(polyGeo('bs1WingL', -1, BS1_WING, 0.32, 0.1), hullM);
        wingL.rotation.x = Math.PI / 2; wingL.position.set(0, 0.12, -0.35); g.add(wingL);
        for (var wsd = -1; wsd <= 1; wsd += 2) {
          var armor = new THREE.Mesh(roundRectGeo('bs1Armor', 1.35, 2.4, 0.15, 0.05, 0.3), plateM);
          armor.rotation.x = -Math.PI / 2; armor.position.set(wsd * 4.9, 0.42, -0.6); g.add(armor);
          var dec = new THREE.Mesh(decalPlaneGeo, decalSunMat);
          dec.rotation.x = -Math.PI / 2; dec.scale.set(1.35, 1.35, 1); dec.position.set(wsd * 3.2, 0.46, -1.1); g.add(dec);
          var stripe = new THREE.Mesh(K.boxGeo(1.9, 0.05, 0.28), trimM);
          stripe.position.set(wsd * 4.4, 0.38, 0.42); stripe.rotation.y = wsd * -0.42; g.add(stripe);
          /* 날개 나셀(4엽 프로펠러) at x=±4.25 */
          var nac = new THREE.Group();
          var nb = new THREE.Mesh(latheGeo('bs1Nac', [
            [0.08, 0], [0.36, 0.2], [0.5, 0.7], [0.54, 1.5], [0.48, 2.2], [0.34, 2.65], [0.14, 2.86], [0, 2.9]
          ], 14), hullD);
          nb.rotation.x = Math.PI / 2; nb.position.z = -1.9; nac.add(nb);
          var nr = new THREE.Mesh(K.geo('bs1NacRing', function () { return new THREE.TorusGeometry(0.48, 0.075, 6, 18); }), trimM);
          nr.position.z = 0.82; nac.add(nr);
          var ns = new THREE.Mesh(K.coneGeo(0.22, 0.6, 12), plateM);
          ns.rotation.x = Math.PI / 2; ns.position.z = 1.05; nac.add(ns);
          var np = new THREE.Group();
          var npb = K.boxGeo(0.15, 2.1, 0.06);
          for (var k = 0; k < 4; k++) { var nbl = new THREE.Mesh(npb, steelM); nbl.rotation.z = k * Math.PI / 4; np.add(nbl); }
          np.position.z = 0.78; nac.add(np); props.push(np);
          var nd = propDisc(propDiscMatWarm); nd.scale.setScalar(1.1); nd.position.z = 0.8; nac.add(nd);
          var nj = new THREE.Mesh(K.coneGeo(0.3, 1.3, 10), jetM);
          nj.rotation.x = -Math.PI / 2; nj.position.z = -2.55; nac.add(nj); jets.push(nj);
          nac.position.set(wsd * 4.25, 0.16, -0.15); g.add(nac);
          /* 날개 끝 윙릿 */
          var wgl = new THREE.Mesh(extrudeGeo('bs1Winglet', function (sh) {
            sh.moveTo(0, 0); sh.lineTo(0.25, 0.7); sh.lineTo(0.7, 0.9); sh.lineTo(1.0, 0.85); sh.lineTo(1.45, 0); sh.closePath();
          }, 0.16, 0.05), plateM);
          wgl.rotation.y = -Math.PI / 2;
          var wlg = new THREE.Group(); wlg.add(wgl);
          wlg.position.set(wsd * 7.0, 0.2, -1.5); wlg.rotation.z = -wsd * 0.15; g.add(wlg);
        }
        /* 꼬리 연결 수평안정판 (쌍동 연결) */
        var BS1_TAIL = [[0, 0.85], [1.4, 0.72], [2.6, 0.2], [3.0, -0.25], [2.6, -0.7], [1.4, -0.9], [0, -1.0]];
        var tailWing = new THREE.Mesh(polyGeo('bs1TailR', 1, BS1_TAIL, 0.22, 0.07), hullM);
        tailWing.rotation.x = Math.PI / 2; tailWing.position.set(0, 0.25, -3.05); g.add(tailWing);
        var tailWingL = new THREE.Mesh(polyGeo('bs1TailL', -1, BS1_TAIL, 0.22, 0.07), hullM);
        tailWingL.rotation.x = Math.PI / 2; tailWingL.position.set(0, 0.25, -3.05); g.add(tailWingL);
        var tailStripe = new THREE.Mesh(K.boxGeo(2.2, 0.06, 0.24), trimM); tailStripe.position.set(0, 0.4, -3.2); g.add(tailStripe);

        /* 포탑: 등 중앙 3열 + 주익 2기 + 꼬리 연결부 2기 */
        bsAddTurret(g, turrets, 0, 0.72, 0.25, 0.86, 3, plateM, hullD, trimM, steelM, glowM);
        bsAddTurret(g, turrets, -4.25, 0.72, 0.35, 0.8, 2, plateM, hullD, trimM, steelM, glowM);
        bsAddTurret(g, turrets, 4.25, 0.72, 0.35, 0.8, 2, plateM, hullD, trimM, steelM, glowM);
        bsAddTurret(g, turrets, -1.85, 0.86, -2.55, 0.64, 2, plateM, hullD, trimM, steelM, glowM);
        bsAddTurret(g, turrets, 1.85, 0.86, -2.55, 0.64, 2, plateM, hullD, trimM, steelM, glowM);

        /* 격노 시 코어 주위에 드러나는 붉은 오라 */
        var rage = new THREE.Sprite(bossGlowMat(0xff3a2a)); rage.scale.set(3.2, 3.2, 1); rage.position.set(0, 0.6, 1.9); rage.visible = false; g.add(rage);

        var sc = 1.0;
        g.scale.setScalar(sc);
        var P = (1 / S) * sc;
        g.userData = {
          kind: 'seabomber', name: '쌍동선 중폭격기', eye: eye, rage: rage,
          props: props, jets: jets, turrets: turrets, spins: spins, glowCol: 0xff5a2b, stage: 1, scale: sc,
          hitW: 80, hitH: 56, halfW: 7.1 * P,
          ports: {
            core: { x: 0, y: 2.75 * P }, left: { x: -4.25 * P, y: 0.9 * P }, right: { x: 4.25 * P, y: 0.9 * P },
            wingL: { x: -4.3 * P, y: 0.7 * P }, wingR: { x: 4.3 * P, y: 0.7 * P }
          }
        };
        return g;
      }

      /* ── Stage 2 · 산맥: 다연장 산악요새 ─────────── */
      function makeBossMountainFort() {
        var g = new THREE.Group();
        var hullM = K.mat(0x4d5a63, { metal: 0.5, rough: 0.5 });
        var hullD = K.mat(0x222c33, { metal: 0.6, rough: 0.45 });
        var plateM = K.mat(0x0f6b66, { metal: 0.45, rough: 0.42, emissive: 0x062e2c, emi: 0.55 });
        var trimM = K.mat(0xffd24a, { metal: 0.75, rough: 0.25, emissive: 0x4a3500, emi: 0.45 });
        var glowM = K.mat(0x39ffb0, { basic: true });
        var glassM = K.mat(0xbfffe8, { metal: 0.4, rough: 0.08, emissive: 0x145a44, emi: 0.6 });
        var steelM = K.mat(0x27324d, { metal: 0.7, rough: 0.35 });
        var jetM = K.mat(0x8affd8, { basic: true, opacity: 0.85 });
        var rockM = K.mat(0x5e5a52, { flat: true, rough: 0.95 });
        var rockD = K.mat(0x403d38, { flat: true, rough: 0.95 });
        var snowM = K.mat(0xd8e4ec, { flat: true, rough: 0.8 });
        var props = [], jets = [], turrets = [], spins = [];

        /* 팔각 석재 요새 본체 (3단 적층) */
        function octGeo(key, r) {
          return extrudeGeo(key, function (sh) {
            for (var i = 0; i < 8; i++) {
              var a = Math.PI / 8 + i * Math.PI / 4;
              var px = Math.cos(a) * r, py = Math.sin(a) * r;
              if (i === 0) sh.moveTo(px, py); else sh.lineTo(px, py);
            }
            sh.closePath();
          }, 0.72, 0.14);
        }
        var base = new THREE.Mesh(octGeo('bs2Base', 3.65), hullD);
        base.rotation.x = Math.PI / 2; base.position.set(0, 0.42, -0.1); g.add(base);
        var upper = new THREE.Mesh(octGeo('bs2Upper', 2.85), hullM);
        upper.rotation.x = Math.PI / 2; upper.position.set(0, 0.98, -0.05); g.add(upper);
        var roof = new THREE.Mesh(octGeo('bs2Roof', 2.05), plateM);
        roof.rotation.x = Math.PI / 2; roof.position.set(0, 1.36, -0.05); g.add(roof);
        /* 전방 돌출 성벽/발사대 — 뾰족한 쐐기 (적에게 돌출) */
        var prow = new THREE.Mesh(extrudeGeo('bs2Prow', function (sh) {
          sh.moveTo(-2.2, -1.4); sh.lineTo(-1.7, 0.9); sh.lineTo(0, 2.5); sh.lineTo(1.7, 0.9); sh.lineTo(2.2, -1.4); sh.lineTo(0, -1.9); sh.closePath();
        }, 0.6, 0.12), hullM);
        prow.rotation.x = Math.PI / 2; prow.position.set(0, 0.6, 1.15); g.add(prow);
        /* 성벽 총안(발광 틈) + 흉벽 톱니 */
        for (var f = -2; f <= 2; f++) {
          var slit = new THREE.Mesh(K.boxGeo(0.24, 0.12, 0.5), glowM);
          slit.position.set(f * 0.62, 0.94, 2.32 - Math.abs(f) * 0.28); g.add(slit);
          var tooth = new THREE.Mesh(K.boxGeo(0.34, 0.24, 0.28), hullD);
          tooth.position.set(f * 0.66, 1.0, 2.62 - Math.abs(f) * 0.3); g.add(tooth);
        }
        /* 중앙 코어(눈) — 청록 발광 + 황금 링 */
        var eye = new THREE.Mesh(K.sphereGeo(0.4, 12), glowM);
        eye.scale.set(1.25, 0.8, 1.1); eye.position.set(0, 0.98, 2.15); g.add(eye);
        var eyeRing = new THREE.Mesh(K.geo('bs2EyeRing', function () { return new THREE.TorusGeometry(0.55, 0.085, 6, 18); }), trimM);
        eyeRing.rotation.x = 0.25; eyeRing.position.set(0, 1.0, 2.15); g.add(eyeRing);

        /* 측면 포대 바스티온 2기 + 대형 상승 로터 */
        for (var sd = -1; sd <= 1; sd += 2) {
          var bx = sd * 4.55;
          var bast = new THREE.Mesh(octGeo('bs2Bast', 1.95), hullD);
          bast.rotation.x = Math.PI / 2; bast.position.set(bx, 0.36, -0.4); g.add(bast);
          var bastTop = new THREE.Mesh(roundRectGeo('bs2BastTop', 2.4, 2.4, 0.24, 0.07, 0.5), plateM);
          bastTop.rotation.x = -Math.PI / 2; bastTop.position.set(bx, 0.86, -0.4); g.add(bastTop);
          var beam = new THREE.Mesh(K.boxGeo(1.7, 0.24, 0.7), steelM);
          beam.position.set(sd * 3.15, 0.5, -0.3); g.add(beam);
          /* 대형 수평 로터 (4엽) — 회전하는 상승 날개 */
          var rotorWrap = new THREE.Group();
          var rotor = new THREE.Group();
          var rb = K.boxGeo(0.24, 3.0, 0.09);
          for (var rb2 = 0; rb2 < 4; rb2++) { var rm = new THREE.Mesh(rb, steelM); rm.rotation.z = rb2 * Math.PI / 4; rotor.add(rm); }
          rotorWrap.add(rotor);
          rotorWrap.position.set(bx, 1.16, -0.4); rotorWrap.rotation.x = Math.PI / 2;
          g.add(rotorWrap); props.push(rotor);
          var rdisc = propDisc(propDiscMatBlue); rdisc.rotation.x = -Math.PI / 2; rdisc.scale.setScalar(1.65); rdisc.position.set(bx, 1.2, -0.4); g.add(rdisc);
          var rotorHub = new THREE.Mesh(K.cylGeo(0.28, 0.34, 0.26, 10), trimM); rotorHub.position.set(bx, 1.16, -0.4); g.add(rotorHub);
          /* 하부 추진 발광 */
          var jg = new THREE.Sprite(bossGlowMat(0x8affd8)); jg.scale.set(2.6, 2.6, 1); jg.position.set(bx, 0.1, -1.35); g.add(jg);
          /* 로터 가드 링 */
          var guard = new THREE.Mesh(K.geo('bs2Guard', function () { return new THREE.TorusGeometry(1.42, 0.08, 6, 20); }), trimM);
          guard.rotation.x = Math.PI / 2; guard.position.set(bx, 1.2, -0.4); g.add(guard);
        }

        /* 후방 산악 암봉 3개 + 눈 덮인 봉우리 */
        function addPeak(px, pz, r, h, snow) {
          var pk = new THREE.Mesh(K.geo('bs2Peak' + r + '_' + h, function () { return new THREE.ConeGeometry(r, h, 6); }), rockM);
          pk.position.set(px, 1.36 + h / 2 - 0.2, pz); pk.rotation.y = px * 1.7; g.add(pk);
          var pk2 = new THREE.Mesh(K.geo('bs2PeakD' + r, function () { return new THREE.ConeGeometry(r * 0.62, h * 0.55, 5); }), rockD);
          pk2.position.set(px + r * 0.55, 1.36 + h * 0.28, pz - r * 0.35); pk2.rotation.y = px; g.add(pk2);
          if (snow) {
            var cap = new THREE.Mesh(K.geo('bs2Snow' + r, function () { return new THREE.ConeGeometry(r * 0.38, h * 0.3, 6); }), snowM);
            cap.position.set(px, 1.36 + h - 0.2 - h * 0.15, pz); cap.rotation.y = px * 1.7; g.add(cap);
          }
        }
        addPeak(-1.5, -1.9, 1.05, 2.3, true);
        addPeak(1.35, -2.25, 0.9, 1.9, true);
        addPeak(0.05, -2.9, 0.72, 1.5, false);
        var beacon = new THREE.Mesh(K.sphereGeo(0.14, 8), trimM); beacon.position.set(-1.5, 3.42, -1.9); g.add(beacon);
        var bglow = new THREE.Sprite(bossGlowMat(0xffd24a)); bglow.scale.set(1.4, 1.4, 1); bglow.position.set(-1.5, 3.42, -1.9); g.add(bglow);

        /* 중앙 대형 다연장 회전포탑 (개틀링 6열) */
        var gat = new THREE.Group();
        var gatBase = new THREE.Mesh(K.cylGeo(1.05, 1.25, 0.5, 16), hullD); gatBase.position.y = 0.1; gat.add(gatBase);
        var gatDrum = new THREE.Mesh(K.cylGeo(0.86, 0.86, 0.55, 14), plateM); gatDrum.rotation.x = Math.PI / 2; gatDrum.position.set(0, 0.6, 0.1); gat.add(gatDrum);
        var barrelG = K.cylGeo(0.12, 0.15, 2.4, 8);
        for (var gb = 0; gb < 6; gb++) {
          var ga = gb / 6 * TAU;
          var gbrl = new THREE.Mesh(barrelG, steelM);
          gbrl.rotation.x = Math.PI / 2;
          gbrl.position.set(Math.cos(ga) * 0.52, 0.6 + Math.sin(ga) * 0.52, 1.45); gat.add(gbrl);
        }
        var gatMuzzle = new THREE.Mesh(K.geo('bs2GatRing', function () { return new THREE.TorusGeometry(0.66, 0.1, 6, 18); }), trimM);
        gatMuzzle.position.set(0, 0.6, 2.6); gat.add(gatMuzzle);
        gat.position.set(0, 1.78, 0.15); g.add(gat);
        spins.push({ obj: gatDrum, axis: 'z', spd: 4.2 });

        /* 코너 다연장 포탑 4기 (3열 / 2열) */
        bsAddTurret(g, turrets, -1.4, 1.98, -1.25, 0.9, 3, plateM, hullD, trimM, steelM, glowM);
        bsAddTurret(g, turrets, 1.4, 1.98, -1.25, 0.9, 3, plateM, hullD, trimM, steelM, glowM);
        bsAddTurret(g, turrets, -3.5, 1.12, 0.35, 0.78, 2, plateM, hullD, trimM, steelM, glowM);
        bsAddTurret(g, turrets, 3.5, 1.12, 0.35, 0.78, 2, plateM, hullD, trimM, steelM, glowM);

        /* 후방 대형 추진 노즐 3기 + 제트 불꽃 */
        for (var jx = -1; jx <= 1; jx++) {
          var noz = new THREE.Mesh(K.cylGeo(0.5, 0.72, 0.9, 12), hullD);
          noz.rotation.x = Math.PI / 2; noz.position.set(jx * 1.55, 0.75, -3.35); g.add(noz);
          var jet = new THREE.Mesh(K.coneGeo(0.52, 2.0, 10), jetM);
          jet.rotation.x = -Math.PI / 2; jet.position.set(jx * 1.55, 0.75, -4.35); g.add(jet); jets.push(jet);
          var nj = new THREE.Sprite(bossGlowMat(0x8affd8)); nj.scale.set(2.4, 2.4, 1); nj.position.set(jx * 1.55, 0.75, -3.8); g.add(nj);
        }
        /* 회전 레이더 링 */
        var radar = new THREE.Group();
        var rd = new THREE.Mesh(K.geo('bs2Radar', function () { return new THREE.TorusGeometry(1.5, 0.07, 5, 24); }), trimM);
        rd.rotation.x = Math.PI / 2; radar.add(rd);
        var rd2 = new THREE.Mesh(K.boxGeo(2.7, 0.07, 0.14), glowM); radar.add(rd2);
        rd2.position.y = 0.06;
        radar.position.set(0, 2.3, -0.05); g.add(radar); spins.push({ obj: radar, axis: 'y', spd: 1.6 });

        var rage = new THREE.Sprite(bossGlowMat(0xff3a2a)); rage.scale.set(3.4, 3.4, 1); rage.position.set(0, 1.4, 1.6); rage.visible = false; g.add(rage);

        var sc = 1.01;
        g.scale.setScalar(sc);
        var P = (1 / S) * sc;
        g.userData = {
          kind: 'mountainfort', name: '다연장 산악요새', eye: eye, rage: rage,
          props: props, jets: jets, turrets: turrets, spins: spins, glowCol: 0x39ffb0, stage: 2, scale: sc,
          hitW: 84, hitH: 58, halfW: 6.6 * P,
          ports: {
            core: { x: 0, y: 2.15 * P }, left: { x: -3.5 * P, y: 1.0 * P }, right: { x: 3.5 * P, y: 1.0 * P },
            wingL: { x: -4.55 * P, y: 0.3 * P }, wingR: { x: 4.55 * P, y: 0.3 * P }
          }
        };
        return g;
      }

      /* ── Stage 3 · 중세: 중세 비행전함 ─────────── */
      function makeBossSkyGalleon() {
        var g = new THREE.Group();
        var woodM = K.mat(0x7a4a24, { metal: 0.2, rough: 0.72 });
        var woodD = K.mat(0x3c2312, { metal: 0.25, rough: 0.75 });
        var ironM = K.mat(0x4a4f5c, { metal: 0.72, rough: 0.35 });
        var plateM = K.mat(0x5b2a9c, { metal: 0.4, rough: 0.45, emissive: 0x1d0b3a, emi: 0.5 });
        var clothM = K.mat(0x6a2fae, { metal: 0.1, rough: 0.8, emissive: 0x220a40, emi: 0.45, side: THREE.DoubleSide });
        var goldM = K.mat(0xffc94a, { metal: 0.8, rough: 0.22, emissive: 0x4a3200, emi: 0.5 });
        var glowM = K.mat(0xc46bff, { basic: true });
        var glassM = K.mat(0xffd9ff, { metal: 0.4, rough: 0.1, emissive: 0x5a2070, emi: 0.6 });
        var steelM = K.mat(0x27324d, { metal: 0.7, rough: 0.35 });
        var jetM = K.mat(0xd6a8ff, { basic: true, opacity: 0.85 });
        var props = [], jets = [], turrets = [], spins = [];

        /* 목조 선체 — 꼬리 z=-3.5 → 뱃머리 z=+3.4 */
        var hull = new THREE.Mesh(latheGeo('bs3Hull', [
          [0.3, 0], [0.95, 0.35], [1.35, 1.0], [1.55, 2.1], [1.6, 3.3], [1.48, 4.5],
          [1.15, 5.5], [0.72, 6.2], [0.3, 6.7], [0, 6.9]
        ], 18), woodM);
        hull.rotation.x = Math.PI / 2; hull.position.set(0, 0.0, -3.5); g.add(hull);
        /* 갑판 (나무 판자 줄) */
        var deck = new THREE.Mesh(roundRectGeo('bs3Deck', 2.3, 4.8, 0.18, 0.05, 0.35), woodD);
        deck.rotation.x = -Math.PI / 2; deck.position.set(0, 1.28, 0.1); g.add(deck);
        for (var pl = -2; pl <= 2; pl++) {
          var plank = new THREE.Mesh(K.boxGeo(0.07, 0.05, 4.4), woodM);
          plank.position.set(pl * 0.45, 1.39, 0.1); g.add(plank);
        }
        /* 선미 성루(높은 뒤쪽 갑판) — 계단식 2층 + 창문 발광 */
        var stern1 = new THREE.Mesh(roundRectGeo('bs3Stern1', 2.0, 1.5, 0.5, 0.08, 0.24), woodM);
        stern1.rotation.x = -Math.PI / 2; stern1.position.set(0, 1.5, -2.2); g.add(stern1);
        var stern2 = new THREE.Mesh(roundRectGeo('bs3Stern2', 1.5, 0.95, 0.45, 0.07, 0.2), woodD);
        stern2.rotation.x = -Math.PI / 2; stern2.position.set(0, 1.95, -2.45); g.add(stern2);
        var sternGlow = new THREE.Mesh(K.boxGeo(0.4, 0.22, 0.5), glassM); sternGlow.position.set(0, 2.28, -2.45); g.add(sternGlow);
        for (var sw = -1; sw <= 1; sw += 2) {
          var win = new THREE.Mesh(K.boxGeo(0.16, 0.14, 0.3), glassM); win.position.set(sw * 1.02, 1.62, -2.2); g.add(win);
          var win2 = new THREE.Mesh(K.boxGeo(0.13, 0.12, 0.24), glassM); win2.position.set(sw * 0.78, 2.02, -2.45); g.add(win2);
        }
        /* 뱃머리 충각(황금 창끝) + 앞돌출 뱃대 */
        var ram = new THREE.Mesh(K.coneGeo(0.42, 2.3, 12), goldM);
        ram.rotation.x = Math.PI / 2; ram.position.set(0, 0.4, 4.45); g.add(ram);
        var bowsprit = new THREE.Mesh(K.cylGeo(0.1, 0.14, 2.4, 8), woodD);
        bowsprit.rotation.x = Math.PI / 2; bowsprit.position.set(0, 1.05, 4.1); g.add(bowsprit);
        var bowTip = new THREE.Mesh(K.coneGeo(0.16, 0.55, 8), goldM);
        bowTip.rotation.x = Math.PI / 2; bowTip.position.set(0, 1.05, 5.5); g.add(bowTip);

        /* 좌우 윙 세일 (보라 돛 + 황금 테) — 비행을 위한 활공 날개 */
        var SAIL_W = [
          [0, 1.5], [1.6, 1.3], [3.6, 0.72], [5.6, 0.05], [6.7, -0.55],
          [6.55, -1.15], [4.9, -1.5], [2.6, -1.75], [0, -1.85]
        ];
        for (var sd = -1; sd <= 1; sd += 2) {
          var sail = new THREE.Mesh(polyGeo(sd > 0 ? 'bs3SailR' : 'bs3SailL', sd, SAIL_W, 0.12, 0.05), clothM);
          sail.rotation.x = Math.PI / 2; sail.position.set(0, 0.75, -0.45); g.add(sail);
          var spar = new THREE.Mesh(K.boxGeo(5.9, 0.12, 0.16), woodD);
          spar.position.set(sd * 3.15, 0.88, 0.7); spar.rotation.y = sd * -0.42; g.add(spar);
          var sailTrim = new THREE.Mesh(K.boxGeo(5.3, 0.05, 0.2), goldM);
          sailTrim.position.set(sd * 3.05, 0.82, -1.55); sailTrim.rotation.y = sd * 0.2; g.add(sailTrim);
          var dec = new THREE.Mesh(decalPlaneGeo, decalSunMat);
          dec.rotation.x = -Math.PI / 2; dec.scale.set(1.15, 1.15, 1); dec.position.set(sd * 3.35, 0.87, -0.6); g.add(dec);
          /* 날개 끝 소형 프로펠러 */
          var wtip = new THREE.Group();
          var wtb = K.boxGeo(0.12, 1.5, 0.05);
          for (var wb = 0; wb < 3; wb++) { var wbl = new THREE.Mesh(wtb, steelM); wbl.rotation.z = wb * Math.PI / 3; wtip.add(wbl); }
          wtip.position.set(sd * 6.55, 0.8, -0.6); g.add(wtip); props.push(wtip);
          var wdisc = propDisc(propDiscMatWarm); wdisc.scale.setScalar(0.85); wdisc.position.set(sd * 6.55, 0.8, -0.58); g.add(wdisc);
          /* 측면 프로펠러 엔진 포드 (x=±3.9) */
          var pod = new THREE.Group();
          var podBody = new THREE.Mesh(K.cylGeo(0.42, 0.5, 1.9, 12), woodD);
          podBody.rotation.x = Math.PI / 2; podBody.position.z = -0.4; pod.add(podBody);
          var podRing = new THREE.Mesh(K.geo('bs3PodRing', function () { return new THREE.TorusGeometry(0.46, 0.07, 6, 16); }), goldM);
          podRing.position.z = 0.5; pod.add(podRing);
          var podProp = new THREE.Group();
          var ppb = K.boxGeo(0.14, 2.6, 0.06);
          for (var pb = 0; pb < 4; pb++) { var pbl = new THREE.Mesh(ppb, steelM); pbl.rotation.z = pb * Math.PI / 4; podProp.add(pbl); }
          podProp.position.z = 0.62; pod.add(podProp); props.push(podProp);
          var pdisc = propDisc(propDiscMatWarm); pdisc.scale.setScalar(1.35); pdisc.position.z = 0.64; pod.add(pdisc);
          var pjet = new THREE.Mesh(K.coneGeo(0.34, 1.5, 10), jetM);
          pjet.rotation.x = -Math.PI / 2; pjet.position.z = -1.9; pod.add(pjet); jets.push(pjet);
          var pglow = new THREE.Sprite(bossGlowMat(0xd6a8ff)); pglow.scale.set(1.8, 1.8, 1); pglow.position.z = -1.35; pod.add(pglow);
          var strut = new THREE.Mesh(K.boxGeo(1.5, 0.22, 0.5), ironM); strut.position.set(sd * 2.45, 0.7, -0.4); g.add(strut);
          pod.position.set(sd * 3.9, 0.55, -0.6); g.add(pod);
          /* 현측 철갑판 + 방패 */
          var armorGeo = roundRectGeo('bs3Armor', 0.55, 1.5, 0.16, 0.05, 0.16);
          var armor = new THREE.Mesh(armorGeo, ironM);
          armor.position.set(sd * 1.52, 0.72, 1.0); armor.rotation.y = sd * Math.PI / 2; g.add(armor);
          var armor2 = new THREE.Mesh(armorGeo, ironM);
          armor2.position.set(sd * 1.6, 0.72, -0.9); armor2.rotation.y = sd * Math.PI / 2; g.add(armor2);
          var shield = new THREE.Mesh(extrudeGeo('bs3Shield', function (sh) {
            sh.moveTo(-0.45, 0.5); sh.lineTo(0.45, 0.5); sh.lineTo(0.5, 0.0); sh.lineTo(0, -0.62); sh.lineTo(-0.5, 0.0); sh.closePath();
          }, 0.12, 0.04), plateM);
          var shg = new THREE.Group(); shg.add(shield);
          var shEm = new THREE.Mesh(decalPlaneGeo, decalSunMat); shEm.scale.set(0.6, 0.6, 1); shEm.position.set(0, 0.02, 0.1); shg.add(shEm);
          shg.scale.setScalar(1.15);
          shg.position.set(sd * 1.82, 0.88, 1.1); shg.rotation.y = sd * Math.PI / 2; g.add(shg);
          /* 골드 트림 라인 */
          var trimLine = new THREE.Mesh(K.boxGeo(0.12, 0.14, 3.6), goldM);
          trimLine.position.set(sd * 1.44, 1.3, 0.1); g.add(trimLine);
        }
        /* 선미 대형 추진 프로펠러 (5엽) */
        var rear = new THREE.Group();
        var rearHub = new THREE.Mesh(K.cylGeo(0.38, 0.55, 1.2, 12), woodD);
        rearHub.rotation.x = Math.PI / 2; rear.add(rearHub);
        var rearProp = new THREE.Group();
        var rpb = K.boxGeo(0.2, 3.4, 0.07);
        for (var rp = 0; rp < 5; rp++) { var rbl = new THREE.Mesh(rpb, goldM); rbl.rotation.z = rp * Math.PI * 2 / 5; rearProp.add(rbl); }
        rearProp.position.z = -0.75; rear.add(rearProp); props.push(rearProp);
        var rdisc = propDisc(propDiscMatWarm); rdisc.scale.setScalar(1.75); rdisc.position.z = -0.73; rear.add(rdisc);
        var rearJet = new THREE.Mesh(K.coneGeo(0.45, 1.9, 10), jetM);
        rearJet.rotation.x = -Math.PI / 2; rearJet.position.z = -1.45; rear.add(rearJet); jets.push(rearJet);
        var rglow = new THREE.Sprite(bossGlowMat(0xd6a8ff)); rglow.scale.set(2.4, 2.4, 1); rglow.position.z = -1.1; rear.add(rglow);
        rear.position.set(0, 0.85, -3.0); g.add(rear);
        /* 선미 깃발 돛대 */
        var mast = new THREE.Mesh(K.cylGeo(0.07, 0.1, 2.6, 8), woodD);
        mast.position.set(0, 3.5, -2.5); g.add(mast);
        var flag = new THREE.Mesh(extrudeGeo('bs3Flag', function (sh) {
          sh.moveTo(0, 0); sh.lineTo(1.3, -0.18); sh.lineTo(0.95, -0.52); sh.lineTo(1.3, -0.86); sh.lineTo(0, -1.0); sh.closePath();
        }, 0.06, 0.02), plateM);
        flag.rotation.y = Math.PI / 2; flag.position.set(0.05, 4.7, -2.5); g.add(flag);
        var flagTip = new THREE.Mesh(K.sphereGeo(0.13, 8), glowM); flagTip.position.set(0, 4.86, -2.5); g.add(flagTip);

        /* 코어(눈) — 보라 마력로 + 황금 링 */
        var eye = new THREE.Mesh(K.sphereGeo(0.36, 12), glowM);
        eye.position.set(0, 1.72, 1.35); eye.scale.set(1.1, 0.85, 1.15); g.add(eye);
        var eyeRing = new THREE.Mesh(K.geo('bs3EyeRing', function () { return new THREE.TorusGeometry(0.5, 0.075, 6, 18); }), goldM);
        eyeRing.rotation.x = 1.05; eyeRing.position.set(0, 1.72, 1.35); g.add(eyeRing);
        var eyeGlow = new THREE.Sprite(bossGlowMat(0xc46bff)); eyeGlow.scale.set(2.2, 2.2, 1); eyeGlow.position.set(0, 1.72, 1.35); g.add(eyeGlow);

        /* 현측 대포 포탑 4기 + 뱃머리 3열 주포 + 선미 2열 포탑 */
        bsAddTurret(g, turrets, -1.75, 1.55, 0.65, 0.72, 2, plateM, woodD, goldM, steelM, glowM);
        bsAddTurret(g, turrets, 1.75, 1.55, 0.65, 0.72, 2, plateM, woodD, goldM, steelM, glowM);
        bsAddTurret(g, turrets, -1.75, 1.55, -1.15, 0.72, 2, plateM, woodD, goldM, steelM, glowM);
        bsAddTurret(g, turrets, 1.75, 1.55, -1.15, 0.72, 2, plateM, woodD, goldM, steelM, glowM);
        bsAddTurret(g, turrets, 0, 1.8, 2.15, 0.95, 3, plateM, woodD, goldM, steelM, glowM);
        bsAddTurret(g, turrets, 0, 2.35, -2.45, 0.82, 2, plateM, woodD, goldM, steelM, glowM);

        var rage = new THREE.Sprite(bossGlowMat(0xff3a2a)); rage.scale.set(3.2, 3.2, 1); rage.position.set(0, 1.7, 1.2); rage.visible = false; g.add(rage);

        var sc = 1.02;
        g.scale.setScalar(sc);
        var P = (1 / S) * sc;
        g.userData = {
          kind: 'skygalleon', name: '중세 비행전함', eye: eye, rage: rage,
          props: props, jets: jets, turrets: turrets, spins: spins, glowCol: 0xc46bff, stage: 3, scale: sc,
          hitW: 80, hitH: 56, halfW: 6.75 * P,
          ports: {
            core: { x: 0, y: 1.9 * P }, left: { x: -3.9 * P, y: 0.2 * P }, right: { x: 3.9 * P, y: 0.2 * P },
            wingL: { x: -4.2 * P, y: -0.3 * P }, wingR: { x: 4.2 * P, y: -0.3 * P }
          }
        };
        return g;
      }

      /* ── Stage 4 · 현대: 스텔스 수송전투기 ─────────── */
      function makeBossStealthCarrier() {
        var g = new THREE.Group();
        var hullM = K.mat(0x2b323f, { metal: 0.55, rough: 0.45, flat: true });
        var hullD = K.mat(0x141923, { metal: 0.6, rough: 0.45, flat: true });
        var panelM = K.mat(0x4b566b, { metal: 0.6, rough: 0.38, flat: true });
        var trimM = K.mat(0xffa63d, { metal: 0.6, rough: 0.3, emissive: 0x5a2c00, emi: 0.6 });
        var glowM = K.mat(0xffa63d, { basic: true });
        var glassM = K.mat(0xffd9a0, { metal: 0.5, rough: 0.08, emissive: 0x5a3208, emi: 0.65 });
        var steelM = K.mat(0x27324d, { metal: 0.7, rough: 0.35 });
        var jetM = K.mat(0xffe0a0, { basic: true, opacity: 0.9 });
        var jetCoreM = K.mat(0xffffff, { basic: true });
        var props = [], jets = [], turrets = [], spins = [];

        /* 스텔스 블렌디드윙(비행날개) — 각진 다면체 실루엣, 스팬 ±7.25 */
        var SW = [
          [0, 2.7], [1.5, 2.25], [3.7, 1.32], [5.7, 0.35], [7.25, -0.65],
          [7.05, -1.3], [5.3, -1.95], [2.9, -2.4], [0, -2.55]
        ];
        var wingR = new THREE.Mesh(polyGeo('bs4WingR', 1, SW, 0.42, 0.03), hullM);
        wingR.rotation.x = Math.PI / 2; wingR.position.set(0, 0.0, -0.25); g.add(wingR);
        var wingL = new THREE.Mesh(polyGeo('bs4WingL', -1, SW, 0.42, 0.03), hullM);
        wingL.rotation.x = Math.PI / 2; wingL.position.set(0, 0.0, -0.25); g.add(wingL);
        /* 중앙 다면체 동체 (육각 라테 — 스텔스 패싯) — 꼬리 z=-3.0 → 기수 z=+2.4 */
        var body = new THREE.Mesh(latheGeo('bs4Body', [
          [0.12, 0], [0.62, 0.35], [0.92, 1.1], [1.02, 2.1], [0.98, 3.2],
          [0.82, 4.15], [0.54, 4.85], [0.24, 5.25], [0, 5.4]
        ], 6), hullD);
        body.rotation.x = Math.PI / 2; body.position.set(0, 0.15, -3.0); g.add(body);
        /* 등면 스텔스 장갑판 (각진 쉐브론 2겹) */
        var chev1 = new THREE.Mesh(extrudeGeo('bs4Chev1', function (sh) {
          sh.moveTo(0, 1.15); sh.lineTo(0.95, -0.5); sh.lineTo(0.55, -0.3); sh.lineTo(0, 0.25); sh.lineTo(-0.55, -0.3); sh.lineTo(-0.95, -0.5); sh.closePath();
        }, 0.16, 0.04), panelM);
        chev1.rotation.x = Math.PI / 2; chev1.position.set(0, 1.18, 0.45); g.add(chev1);
        var chev2 = new THREE.Mesh(extrudeGeo('bs4Chev2', function (sh) {
          sh.moveTo(0, 0.95); sh.lineTo(0.8, -0.42); sh.lineTo(0.42, -0.26); sh.lineTo(0, 0.2); sh.lineTo(-0.42, -0.26); sh.lineTo(-0.8, -0.42); sh.closePath();
        }, 0.14, 0.04), panelM);
        chev2.rotation.x = Math.PI / 2; chev2.position.set(0, 1.25, -1.2); g.add(chev2);
        /* 조종석 — 어두운 오렌지 틴티드 캐노피 */
        var canopy = new THREE.Mesh(K.sphereGeo(0.52, 10), glassM);
        canopy.scale.set(0.7, 0.55, 1.55); canopy.position.set(0, 1.12, 1.72); g.add(canopy);
        /* 주익 장갑 판넬 + 위험 줄무늬 + 항법등 + 작전 드론 포드 + 쌍수직 꼬리 + 터보팬 엔진 */
        for (var sd = -1; sd <= 1; sd += 2) {
          var wp = new THREE.Mesh(polyGeo(sd > 0 ? 'bs4PanR' : 'bs4PanL', sd, [[0, 1.0], [2.2, 0.55], [3.9, -0.3], [3.2, -0.95], [1.2, -0.55], [0, -0.85]], 0.1, 0.03), panelM);
          wp.rotation.x = Math.PI / 2; wp.position.set(sd * 0.1, 0.28, 0.25); g.add(wp);
          var stripe = new THREE.Mesh(K.boxGeo(1.5, 0.06, 0.3), trimM);
          stripe.position.set(sd * 5.0, 0.31, 0.1); stripe.rotation.y = sd * -0.65; g.add(stripe);
          var navC = sd > 0 ? 0x4dff8a : 0xff4d5d;
          var nav = new THREE.Mesh(K.sphereGeo(0.1, 8), K.mat(navC, { basic: true }));
          nav.position.set(sd * 7.05, 0.06, -1.15); g.add(nav);
          for (var dp = 0; dp < 2; dp++) {
            var dpod = new THREE.Group();
            var pbody = new THREE.Mesh(K.cylGeo(0.24, 0.32, 1.5, 6), hullD);
            pbody.rotation.x = Math.PI / 2; dpod.add(pbody);
            var pnose = new THREE.Mesh(K.coneGeo(0.24, 0.6, 6), panelM);
            pnose.rotation.x = Math.PI / 2; pnose.position.z = 1.05; dpod.add(pnose);
            var plight = new THREE.Mesh(K.boxGeo(0.1, 0.1, 0.5), glowM); plight.position.set(0, 0.24, 0.15); dpod.add(plight);
            dpod.position.set(sd * (3.5 + dp * 1.45), 0.42, -0.35 - dp * 0.55); dpod.rotation.y = sd * (dp ? 0.22 : 0.1); g.add(dpod);
          }
          var fin = new THREE.Mesh(extrudeGeo('bs4Fin', function (sh) {
            sh.moveTo(0, 0); sh.lineTo(0.42, 1.15); sh.lineTo(0.95, 1.42); sh.lineTo(1.55, 1.25); sh.lineTo(1.85, 0); sh.closePath();
          }, 0.14, 0.04), hullD);
          fin.rotation.y = -Math.PI / 2;
          var fg = new THREE.Group(); fg.add(fin);
          fg.position.set(sd * 1.35, 0.4, -2.55); fg.rotation.z = -sd * 0.32; g.add(fg);
          var eng = new THREE.Group();
          var ebody = new THREE.Mesh(latheGeo('bs4Eng', [
            [0.1, 0], [0.52, 0.18], [0.72, 0.65], [0.78, 1.4], [0.74, 2.1], [0.6, 2.6], [0.34, 2.86], [0, 2.94]
          ], 8), hullD);
          ebody.rotation.x = Math.PI / 2; ebody.position.z = -1.2; eng.add(ebody);
          var ering = new THREE.Mesh(K.geo('bs4EngRing', function () { return new THREE.TorusGeometry(0.74, 0.09, 6, 18); }), trimM);
          ering.position.z = 1.35; eng.add(ering);
          var eintake = new THREE.Mesh(K.cylGeo(0.6, 0.6, 0.16, 8), glowM);
          eintake.rotation.x = Math.PI / 2; eintake.position.z = 1.66; eng.add(eintake);
          var ejet = new THREE.Mesh(K.coneGeo(0.54, 2.2, 10), jetM);
          ejet.rotation.x = -Math.PI / 2; ejet.position.z = -2.15; eng.add(ejet); jets.push(ejet);
          var ecore = new THREE.Mesh(K.coneGeo(0.28, 1.4, 8), jetCoreM);
          ecore.rotation.x = -Math.PI / 2; ecore.position.z = -1.85; eng.add(ecore); jets.push(ecore);
          var eglow = new THREE.Sprite(bossGlowMat(0xffe0a0)); eglow.scale.set(2.2, 2.2, 1); eglow.position.z = -1.7; eng.add(eglow);
          eng.position.set(sd * 2.35, 0.34, -2.15); g.add(eng);
        }
        /* 중앙 무장창(발광 슬릿) + 후방 화물 램프 */
        for (var bd = -1; bd <= 1; bd += 2) {
          var bay = new THREE.Mesh(K.boxGeo(0.55, 0.1, 1.4), glowM);
          bay.position.set(bd * 0.5, 1.02, -0.2); g.add(bay);
        }
        var ramp = new THREE.Mesh(roundRectGeo('bs4Ramp', 1.5, 1.2, 0.14, 0.04, 0.16), panelM);
        ramp.rotation.x = -Math.PI / 2; ramp.position.set(0, 0.84, -1.9); g.add(ramp);
        var rampStripe = new THREE.Mesh(K.boxGeo(1.3, 0.06, 0.18), trimM); rampStripe.position.set(0, 0.94, -2.25); g.add(rampStripe);

        /* 코어(눈) — 전방 센서/리액터 발광 */
        var eye = new THREE.Mesh(K.sphereGeo(0.34, 12), glowM);
        eye.scale.set(1.35, 0.75, 1.0); eye.position.set(0, 0.86, 2.32); g.add(eye);
        var eyeRing = new THREE.Mesh(K.geo('bs4EyeRing', function () { return new THREE.TorusGeometry(0.46, 0.07, 6, 18); }), trimM);
        eyeRing.position.set(0, 0.86, 2.32); g.add(eyeRing);
        var eyeGlow = new THREE.Sprite(bossGlowMat(0xffa63d)); eyeGlow.scale.set(2.0, 2.0, 1); eyeGlow.position.set(0, 0.86, 2.32); g.add(eyeGlow);

        /* 포탑: 등면 2기 + 날개뿌리 2기 */
        bsAddTurret(g, turrets, 0, 1.34, -0.2, 0.78, 2, panelM, hullD, trimM, steelM, glowM);
        bsAddTurret(g, turrets, 0, 1.28, -1.75, 0.68, 2, panelM, hullD, trimM, steelM, glowM);
        bsAddTurret(g, turrets, -2.0, 0.6, 0.75, 0.68, 2, panelM, hullD, trimM, steelM, glowM);
        bsAddTurret(g, turrets, 2.0, 0.6, 0.75, 0.68, 2, panelM, hullD, trimM, steelM, glowM);

        var rage = new THREE.Sprite(bossGlowMat(0xff3a2a)); rage.scale.set(3.2, 3.2, 1); rage.position.set(0, 0.95, 2.0); rage.visible = false; g.add(rage);

        var sc = 1.05;
        g.scale.setScalar(sc);
        var P = (1 / S) * sc;
        g.userData = {
          kind: 'stealthcarrier', name: '스텔스 수송전투기', eye: eye, rage: rage,
          props: props, jets: jets, turrets: turrets, spins: spins, glowCol: 0xffa63d, stage: 4, scale: sc,
          hitW: 86, hitH: 56, halfW: 7.25 * P,
          ports: {
            core: { x: 0, y: 2.45 * P }, left: { x: -2.35 * P, y: -1.4 * P }, right: { x: 2.35 * P, y: -1.4 * P },
            wingL: { x: -4.9 * P, y: 0.1 * P }, wingR: { x: 4.9 * P, y: 0.1 * P }
          }
        };
        return g;
      }

      /* ── Stage 5 · 미래: 사이버 네온 모함 ─────────── */
      function makeBossCyberMothership() {
        var g = new THREE.Group();
        var hullM = K.mat(0x1a1438, { metal: 0.7, rough: 0.32 });
        var hullD = K.mat(0x0c0a1e, { metal: 0.72, rough: 0.35 });
        var panelM = K.mat(0x3a2a78, { metal: 0.6, rough: 0.35, emissive: 0x160a3a, emi: 0.6 });
        var magentaM = K.mat(0xff3fd0, { basic: true });
        var cyanM = K.mat(0x39f0ff, { basic: true });
        var trimM = K.mat(0xff9ae8, { metal: 0.7, rough: 0.22, emissive: 0x5a1a50, emi: 0.7 });
        var glowM = K.mat(0xff3fd0, { basic: true });
        var glassM = K.mat(0xbff6ff, { metal: 0.5, rough: 0.05, emissive: 0x1a5a70, emi: 0.7 });
        var steelM = K.mat(0x2a2550, { metal: 0.75, rough: 0.3 });
        var jetM = K.mat(0x9df3ff, { basic: true, opacity: 0.9 });
        var props = [], jets = [], turrets = [], spins = [];

        /* 매끈한 화살촉형 모함 본체 — 꼬리 z=-3.4 → 기수 z=+3.6 */
        var core = new THREE.Mesh(latheGeo('bs5Core', [
          [0.15, 0], [0.55, 0.4], [0.85, 1.2], [1.0, 2.4], [1.08, 3.8],
          [1.02, 5.0], [0.82, 5.9], [0.48, 6.5], [0.2, 6.85], [0, 7.0]
        ], 12), hullM);
        core.rotation.x = Math.PI / 2; core.position.set(0, 0.25, -3.4); g.add(core);
        /* 층층이 겹친 쉐브론 장갑판 (앞으로 갈수록 좁아짐) + 네온 테두리 */
        for (var cv = 0; cv < 3; cv++) {
          var wv = 1.55 - cv * 0.34, zz = 1.45 - cv * 1.05, yy = 1.38 + cv * 0.14;
          var chev = new THREE.Mesh(extrudeGeo('bs5Chev' + cv, function (sh) {
            sh.moveTo(0, 0.9); sh.lineTo(1.5, -0.55); sh.lineTo(0.8, -0.32); sh.lineTo(0, 0.18); sh.lineTo(-0.8, -0.32); sh.lineTo(-1.5, -0.55); sh.closePath();
          }, 0.14, 0.04), panelM);
          chev.scale.set(wv / 1.55, 1, 1);
          chev.rotation.x = Math.PI / 2; chev.position.set(0, yy, zz); g.add(chev);
          var edge = new THREE.Mesh(K.boxGeo(2.3 * (wv / 1.55), 0.05, 0.1), cv % 2 ? cyanM : magentaM);
          edge.position.set(0, yy + 0.1, zz - 0.52); g.add(edge);
        }
        /* 전방 분리형 집게(프롱) 2기 — 기수 코어를 감싼다 */
        var PRONG = [[0.35, 1.4], [0.95, 1.9], [0.9, 3.3], [0.5, 4.35], [0.2, 4.1], [0.45, 3.0], [0.3, 1.9]];
        for (var psd = -1; psd <= 1; psd += 2) {
          var prong = new THREE.Mesh(polyGeo(psd > 0 ? 'bs5ProngR' : 'bs5ProngL', psd, PRONG, 0.34, 0.08), hullM);
          prong.rotation.x = Math.PI / 2; prong.position.set(0, 0.5, 0); g.add(prong);
          var pstreak = new THREE.Mesh(K.boxGeo(0.08, 0.08, 2.3), psd > 0 ? cyanM : magentaM);
          pstreak.position.set(psd * 0.82, 0.72, 2.9); pstreak.rotation.y = psd * 0.1; g.add(pstreak);
        }
        /* 좌우 초승달 날개 블레이드 (스팬 ±7.1) + 네온 엣지 */
        var BW = [[0.3, 1.5], [2.4, 1.05], [4.8, 0.35], [6.9, -0.6], [7.0, -1.25], [4.9, -1.55], [2.2, -1.3], [0.3, -1.15]];
        for (var sd = -1; sd <= 1; sd += 2) {
          var blade = new THREE.Mesh(polyGeo(sd > 0 ? 'bs5BladeR' : 'bs5BladeL', sd, BW, 0.22, 0.07), hullD);
          blade.rotation.x = Math.PI / 2; blade.position.set(0, 0.22, 0); g.add(blade);
          var edge1 = new THREE.Mesh(K.boxGeo(2.6, 0.08, 0.12), cyanM);
          edge1.position.set(sd * 5.1, 0.38, 0.15); edge1.rotation.y = sd * -0.42; g.add(edge1);
          var edge2 = new THREE.Mesh(K.boxGeo(1.9, 0.07, 0.1), magentaM);
          edge2.position.set(sd * 2.9, 0.38, 1.0); edge2.rotation.y = sd * -0.36; g.add(edge2);
          /* 분리형 엔진 나셀 (x=±5.7, z=-1.2) — 육각 + 시안 제트 */
          var nac = new THREE.Group();
          var nbody = new THREE.Mesh(latheGeo('bs5Nac', [
            [0.08, 0], [0.34, 0.18], [0.5, 0.6], [0.54, 1.4], [0.48, 2.0], [0.3, 2.4], [0, 2.5]
          ], 6), panelM);
          nbody.rotation.x = Math.PI / 2; nbody.position.z = -1.3; nac.add(nbody);
          var nring = new THREE.Mesh(K.geo('bs5NacRing', function () { return new THREE.TorusGeometry(0.48, 0.07, 6, 16); }), cyanM);
          nring.position.z = 0.95; nac.add(nring);
          var njet = new THREE.Mesh(K.coneGeo(0.36, 1.8, 10), jetM);
          njet.rotation.x = -Math.PI / 2; njet.position.z = -1.9; nac.add(njet); jets.push(njet);
          var nglow = new THREE.Sprite(bossGlowMat(0x9df3ff)); nglow.scale.set(2.0, 2.0, 1); nglow.position.z = -1.5; nac.add(nglow);
          nac.position.set(sd * 5.55, 0.32, -1.15); g.add(nac);
          /* 나셀-날개 연결 네온 스트럿 */
          var nlink = new THREE.Mesh(K.boxGeo(1.1, 0.09, 0.16), sd > 0 ? cyanM : magentaM);
          nlink.position.set(sd * 4.95, 0.36, -1.15); g.add(nlink);
        }
        /* 코어(눈) — 마젠타 에너지 구 + 회전 자이로 링 2겹 */
        var eye = new THREE.Mesh(K.sphereGeo(0.52, 14), glowM);
        eye.position.set(0, 1.5, 2.0); eye.scale.set(1.15, 0.9, 1.15); g.add(eye);
        var eyeGlow = new THREE.Sprite(bossGlowMat(0xff3fd0)); eyeGlow.scale.set(3.2, 3.2, 1); eyeGlow.position.set(0, 1.5, 2.0); g.add(eyeGlow);
        var gy1 = new THREE.Group();
        var g1 = new THREE.Mesh(K.geo('bs5Gyro1', function () { return new THREE.TorusGeometry(0.86, 0.06, 6, 22); }), cyanM);
        g1.rotation.x = Math.PI / 2; gy1.add(g1);
        gy1.position.set(0, 1.5, 2.0); g.add(gy1); spins.push({ obj: gy1, axis: 'x', spd: 2.6 });
        var gy2 = new THREE.Group();
        var g2 = new THREE.Mesh(K.geo('bs5Gyro2', function () { return new THREE.TorusGeometry(0.68, 0.055, 6, 20); }), trimM);
        g2.rotation.x = Math.PI / 2; gy2.add(g2);
        gy2.position.set(0, 1.5, 2.0); g.add(gy2); spins.push({ obj: gy2, axis: 'z', spd: 3.4 });
        /* 함체를 두르는 회전 네온 헤일로 링 */
        var halo = new THREE.Group();
        var h1 = new THREE.Mesh(K.geo('bs5Halo1', function () { return new THREE.TorusGeometry(3.15, 0.07, 5, 40); }), cyanM);
        h1.rotation.x = Math.PI / 2; halo.add(h1);
        var h2 = new THREE.Mesh(K.geo('bs5Halo2', function () { return new THREE.TorusGeometry(2.6, 0.05, 5, 32); }), magentaM);
        h2.rotation.x = Math.PI / 2; h2.position.y = 0.12; halo.add(h2);
        for (var hn = 0; hn < 3; hn++) {
          var hnMesh = new THREE.Mesh(K.sphereGeo(0.16, 8), trimM);
          var ha = hn / 3 * TAU;
          hnMesh.position.set(Math.cos(ha) * 3.15, 0, Math.sin(ha) * 3.15); halo.add(hnMesh);
        }
        halo.position.set(0, 0.9, 0.1); g.add(halo); spins.push({ obj: halo, axis: 'y', spd: 1.5 });
        /* 함미 안테나 스파이어 2기 + 발광 팁 */
        for (var asd = -1; asd <= 1; asd += 2) {
          var spire = new THREE.Mesh(K.cylGeo(0.05, 0.09, 2.0, 6), steelM);
          spire.position.set(asd * 0.85, 2.1, -2.6); spire.rotation.x = -0.35; spire.rotation.z = asd * 0.18; g.add(spire);
          var stip = new THREE.Mesh(K.sphereGeo(0.12, 8), asd > 0 ? cyanM : magentaM);
          stip.position.set(asd * 1.02, 3.08, -2.95); g.add(stip);
          var sglow = new THREE.Sprite(bossGlowMat(asd > 0 ? 0x39f0ff : 0xff3fd0)); sglow.scale.set(1.2, 1.2, 1); sglow.position.copy(stip.position); g.add(sglow);
        }
        /* 후방 엔진 2기 (본체 후미) */
        for (var jsd = -1; jsd <= 1; jsd += 2) {
          var noz = new THREE.Mesh(K.cylGeo(0.42, 0.55, 0.8, 12), hullD);
          noz.rotation.x = Math.PI / 2; noz.position.set(jsd * 0.62, 0.78, -3.3); g.add(noz);
          var jet = new THREE.Mesh(K.coneGeo(0.42, 2.0, 10), jetM);
          jet.rotation.x = -Math.PI / 2; jet.position.set(jsd * 0.62, 0.78, -4.25); g.add(jet); jets.push(jet);
          var jg = new THREE.Sprite(bossGlowMat(0x9df3ff)); jg.scale.set(2.2, 2.2, 1); jg.position.set(jsd * 0.62, 0.78, -3.75); g.add(jg);
        }

        /* 포탑: 네온 육각 포드 4기 */
        bsAddTurret(g, turrets, -1.55, 1.5, 0.1, 0.8, 2, panelM, hullD, trimM, steelM, glowM);
        bsAddTurret(g, turrets, 1.55, 1.5, 0.1, 0.8, 2, panelM, hullD, trimM, steelM, glowM);
        bsAddTurret(g, turrets, -2.9, 0.62, 0.25, 0.72, 3, panelM, hullD, trimM, steelM, glowM);
        bsAddTurret(g, turrets, 2.9, 0.62, 0.25, 0.72, 3, panelM, hullD, trimM, steelM, glowM);

        var rage = new THREE.Sprite(bossGlowMat(0xff3a2a)); rage.scale.set(3.4, 3.4, 1); rage.position.set(0, 1.5, 2.0); rage.visible = false; g.add(rage);

        var sc = 1.08;
        g.scale.setScalar(sc);
        var P = (1 / S) * sc;
        g.userData = {
          kind: 'cybermothership', name: '사이버 네온 모함', eye: eye, rage: rage,
          props: props, jets: jets, turrets: turrets, spins: spins, glowCol: 0xff3fd0, stage: 5, scale: sc,
          hitW: 86, hitH: 58, halfW: 7.1 * P,
          ports: {
            core: { x: 0, y: 2.1 * P }, left: { x: -2.9 * P, y: 0.5 * P }, right: { x: 2.9 * P, y: 0.5 * P },
            wingL: { x: -4.7 * P, y: 0.0 * P }, wingR: { x: 4.7 * P, y: 0.0 * P }
          }
        };
        return g;
      }

      /* ── Stage 6 · 우주: 성간 드레드노트 ─────────── */
      function makeBossStarDreadnought() {
        var g = new THREE.Group();
        var hullM = K.mat(0x252a42, { metal: 0.65, rough: 0.4 });
        var hullD = K.mat(0x11141f, { metal: 0.7, rough: 0.42 });
        var tiM = K.mat(0x5c6482, { metal: 0.72, rough: 0.34 });
        var plateM = K.mat(0x8c1c2c, { metal: 0.45, rough: 0.45, emissive: 0x3a0810, emi: 0.5 });
        var trimM = K.mat(0xffc94a, { metal: 0.78, rough: 0.22, emissive: 0x4a3200, emi: 0.5 });
        var glowM = K.mat(0xff2b4d, { basic: true });
        var glassM = K.mat(0xaee8ff, { metal: 0.4, rough: 0.08, emissive: 0x1a4a66, emi: 0.6 });
        var warmWinM = K.mat(0xffe27a, { basic: true });
        var steelM = K.mat(0x2a3350, { metal: 0.72, rough: 0.34 });
        var jetM = K.mat(0x8fd8ff, { basic: true, opacity: 0.9 });
        var jetCoreM = K.mat(0xffffff, { basic: true });
        var props = [], jets = [], turrets = [], spins = [];

        /* 초대형 드레드노트 선체 — 꼬리 z=-4.5 → 기수 z=+3.65 (라테 높이 8.15) */
        var hull = new THREE.Mesh(latheGeo('bs6Hull', [
          [0.3, 0], [0.95, 0.4], [1.45, 1.1], [1.72, 2.3], [1.78, 3.6],
          [1.72, 4.9], [1.5, 5.9], [1.12, 6.7], [0.62, 7.5], [0.24, 8.0], [0, 8.15]
        ], 16), hullM);
        hull.rotation.x = Math.PI / 2; hull.position.set(0, 0.1, -4.5); g.add(hull);
        /* 갑판 장갑 + 함교 타워 (계단식 3층 + 창문 발광) */
        var deck1 = new THREE.Mesh(roundRectGeo('bs6Deck1', 2.5, 3.1, 0.4, 0.08, 0.3), tiM);
        deck1.rotation.x = -Math.PI / 2; deck1.position.set(0, 1.86, -0.9); g.add(deck1);
        var bridge1 = new THREE.Mesh(roundRectGeo('bs6Bridge1', 1.85, 1.8, 0.5, 0.08, 0.25), hullD);
        bridge1.rotation.x = -Math.PI / 2; bridge1.position.set(0, 2.28, -1.15); g.add(bridge1);
        var bridge2 = new THREE.Mesh(roundRectGeo('bs6Bridge2', 1.3, 1.15, 0.45, 0.07, 0.2), tiM);
        bridge2.rotation.x = -Math.PI / 2; bridge2.position.set(0, 2.66, -1.25); g.add(bridge2);
        var tower = new THREE.Mesh(K.boxGeo(0.72, 0.52, 0.85), hullD);
        tower.position.set(0, 3.15, -1.25); g.add(tower);
        var winBand = new THREE.Mesh(K.boxGeo(1.24, 0.1, 0.95), warmWinM); winBand.position.set(0, 2.86, -1.25); g.add(winBand);
        var towerWin = new THREE.Mesh(K.boxGeo(0.76, 0.1, 0.5), warmWinM); towerWin.position.set(0, 3.2, -0.9); g.add(towerWin);
        var beacon = new THREE.Mesh(K.sphereGeo(0.14, 8), trimM); beacon.position.set(0, 3.55, -1.25); g.add(beacon);
        var bglow = new THREE.Sprite(bossGlowMat(0xffc94a)); bglow.scale.set(1.6, 1.6, 1); bglow.position.set(0, 3.55, -1.25); g.add(bglow);

        /* 뱃머리 충각 프롱 2기 + 척추 주포 3문 (앞으로 길게 뻗은 포신) */
        var RAM = [[0.35, 1.3], [1.05, 1.5], [1.25, 2.8], [0.95, 4.0], [0.6, 4.45], [0.42, 3.2], [0.3, 1.9]];
        for (var rsd = -1; rsd <= 1; rsd += 2) {
          var ramP = new THREE.Mesh(polyGeo(rsd > 0 ? 'bs6RamR' : 'bs6RamL', rsd, RAM, 0.34, 0.08), plateM);
          ramP.rotation.x = Math.PI / 2; ramP.position.set(0, 0.35, 0); g.add(ramP);
          var ramEdge = new THREE.Mesh(K.boxGeo(0.12, 0.1, 2.2), trimM);
          ramEdge.position.set(rsd * 0.95, 0.56, 2.9); g.add(ramEdge);
        }
        for (var cn = -1; cn <= 1; cn++) {
          var cbrl = new THREE.Mesh(K.cylGeo(0.13, 0.17, 2.5, 8), steelM);
          cbrl.rotation.x = Math.PI / 2; cbrl.position.set(cn * 0.62, 1.5, 4.35); g.add(cbrl);
          var cmuz = new THREE.Mesh(K.cylGeo(0.2, 0.2, 0.24, 8), trimM);
          cmuz.rotation.x = Math.PI / 2; cmuz.position.set(cn * 0.62, 1.5, 5.55); g.add(cmuz);
        }
        /* 현측 포열 — 양쪽 각 6문의 부포 */
        for (var bsd = -1; bsd <= 1; bsd += 2) {
          for (var bb = 0; bb < 6; bb++) {
            var sbar = new THREE.Mesh(K.cylGeo(0.075, 0.09, 0.95, 6), steelM);
            sbar.rotation.z = Math.PI / 2; sbar.position.set(bsd * 1.78, 0.82, 1.7 - bb * 0.66); g.add(sbar);
            var smuz = new THREE.Mesh(K.cylGeo(0.1, 0.1, 0.14, 6), trimM);
            smuz.rotation.z = Math.PI / 2; smuz.position.set(bsd * 2.24, 0.82, 1.7 - bb * 0.66); g.add(smuz);
          }
        }
        /* 거대 주익 외곽 부스터 (스팬 ±7.2) + 붉은 장갑 + 미사일 포드 */
        var DW = [[0, 1.7], [2.2, 1.45], [4.6, 0.9], [6.5, 0.2], [7.2, -0.5], [6.95, -1.15], [5.2, -1.65], [2.6, -2.0], [0, -2.1]];
        var wingR = new THREE.Mesh(polyGeo('bs6WingR', 1, DW, 0.34, 0.09), hullM);
        wingR.rotation.x = Math.PI / 2; wingR.position.set(0, 0.05, -0.2); g.add(wingR);
        var wingL = new THREE.Mesh(polyGeo('bs6WingL', -1, DW, 0.34, 0.09), hullM);
        wingL.rotation.x = Math.PI / 2; wingL.position.set(0, 0.05, -0.2); g.add(wingL);
        for (var wsd = -1; wsd <= 1; wsd += 2) {
          var armor = new THREE.Mesh(roundRectGeo('bs6Armor', 1.25, 2.3, 0.14, 0.05, 0.28), plateM);
          armor.rotation.x = -Math.PI / 2; armor.position.set(wsd * 4.9, 0.34, -0.55); g.add(armor);
          var dec = new THREE.Mesh(decalPlaneGeo, decalSunMat);
          dec.rotation.x = -Math.PI / 2; dec.scale.set(1.25, 1.25, 1); dec.position.set(wsd * 3.4, 0.36, -1.0); g.add(dec);
          var wstripe = new THREE.Mesh(K.boxGeo(1.7, 0.05, 0.24), trimM);
          wstripe.position.set(wsd * 4.2, 0.3, 0.35); wstripe.rotation.y = wsd * -0.34; g.add(wstripe);
          /* 날개 외곽 엔진 포드 + 푸른 제트 */
          var weng = new THREE.Group();
          var web = new THREE.Mesh(latheGeo('bs6WEng', [
            [0.08, 0], [0.42, 0.2], [0.6, 0.7], [0.64, 1.6], [0.58, 2.3], [0.4, 2.75], [0, 2.85]
          ], 12), hullD);
          web.rotation.x = Math.PI / 2; web.position.z = -1.9; weng.add(web);
          var were = new THREE.Mesh(K.geo('bs6WEngRing', function () { return new THREE.TorusGeometry(0.58, 0.075, 6, 18); }), trimM);
          were.position.z = 0.78; weng.add(were);
          var wej = new THREE.Mesh(K.coneGeo(0.44, 2.1, 10), jetM);
          wej.rotation.x = -Math.PI / 2; wej.position.z = -2.65; weng.add(wej); jets.push(wej);
          var wec = new THREE.Mesh(K.coneGeo(0.22, 1.3, 8), jetCoreM);
          wec.rotation.x = -Math.PI / 2; wec.position.z = -2.35; weng.add(wec); jets.push(wec);
          var weglow = new THREE.Sprite(bossGlowMat(0x8fd8ff)); weglow.scale.set(2.3, 2.3, 1); weglow.position.z = -2.2; weng.add(weglow);
          weng.position.set(wsd * 5.15, 0.2, -1.1); g.add(weng);
          /* 날개 미사일 포드 (붉은 탄두 2발) */
          for (var mp = 0; mp < 2; mp++) {
            var mpod = new THREE.Mesh(K.boxGeo(0.42, 0.34, 1.5), steelM);
            var mpx = wsd * (3.55 + mp * 0.62), mpz = 0.15 + mp * 0.22;
            mpod.position.set(mpx, 0.42, mpz); mpod.rotation.y = wsd * 0.28; g.add(mpod);
            var mhead = new THREE.Mesh(K.coneGeo(0.2, 0.5, 8), plateM);
            mhead.rotation.x = Math.PI / 2; mhead.position.set(mpx + wsd * 0.21, 0.42, mpz + 0.98); mhead.rotation.y = wsd * 0.28; g.add(mhead);
          }
          var nav = new THREE.Mesh(K.sphereGeo(0.11, 8), K.mat(wsd > 0 ? 0x4dff8a : 0xff4d5d, { basic: true }));
          nav.position.set(wsd * 7.05, 0.1, -1.15); g.add(nav);
          /* 날개 수직 윙릿 */
          var wgl = new THREE.Mesh(extrudeGeo('bs6Winglet', function (sh) {
            sh.moveTo(0, 0); sh.lineTo(0.25, 0.75); sh.lineTo(0.7, 0.95); sh.lineTo(1.05, 0.9); sh.lineTo(1.5, 0); sh.closePath();
          }, 0.16, 0.05), plateM);
          wgl.rotation.y = -Math.PI / 2;
          var wlg = new THREE.Group(); wlg.add(wgl);
          wlg.position.set(wsd * 7.0, 0.18, -1.25); wlg.rotation.z = -wsd * 0.15; g.add(wlg);
        }
        /* 함미 메인 엔진 노즐 3기 + 제트 불꽃 */
        for (var jx = -1; jx <= 1; jx++) {
          var noz = new THREE.Mesh(K.cylGeo(0.52, 0.78, 1.0, 12), hullD);
          noz.rotation.x = Math.PI / 2; noz.position.set(jx * 1.15, 0.62, -4.3); g.add(noz);
          var nring = new THREE.Mesh(K.geo('bs6NozRing', function () { return new THREE.TorusGeometry(0.66, 0.08, 6, 16); }), trimM);
          nring.position.set(jx * 1.15, 0.62, -3.82); g.add(nring);
          var jet = new THREE.Mesh(K.coneGeo(0.55, 2.6, 10), jetM);
          jet.rotation.x = -Math.PI / 2; jet.position.set(jx * 1.15, 0.62, -5.55); g.add(jet); jets.push(jet);
          var jcore = new THREE.Mesh(K.coneGeo(0.28, 1.7, 8), jetCoreM);
          jcore.rotation.x = -Math.PI / 2; jcore.position.set(jx * 1.15, 0.62, -5.1); g.add(jcore); jets.push(jcore);
          var jglow = new THREE.Sprite(bossGlowMat(0x8fd8ff)); jglow.scale.set(2.7, 2.7, 1); jglow.position.set(jx * 1.15, 0.62, -4.85); g.add(jglow);
        }
        /* 코어(눈) — 주홍 리액터 + 황금 격리 링 + 회전 방어막 링 */
        var eye = new THREE.Mesh(K.sphereGeo(0.5, 14), glowM);
        eye.position.set(0, 2.12, 1.05); eye.scale.set(1.15, 0.88, 1.15); g.add(eye);
        var eyeGlow = new THREE.Sprite(bossGlowMat(0xff2b4d)); eyeGlow.scale.set(3.4, 3.4, 1); eyeGlow.position.set(0, 2.12, 1.05); g.add(eyeGlow);
        var cr1 = new THREE.Mesh(K.geo('bs6CoreRing', function () { return new THREE.TorusGeometry(0.88, 0.075, 6, 22); }), trimM);
        cr1.rotation.x = Math.PI / 2; cr1.position.set(0, 2.0, 1.05); g.add(cr1);
        var crWrap = new THREE.Group();
        var cr2 = new THREE.Mesh(K.geo('bs6CoreRing2', function () { return new THREE.TorusGeometry(0.72, 0.06, 6, 20); }), plateM);
        crWrap.add(cr2); crWrap.position.set(0, 2.12, 1.05); g.add(crWrap);
        spins.push({ obj: crWrap, axis: 'y', spd: 2.8 });
        var shield = new THREE.Group();
        var sh1 = new THREE.Mesh(K.geo('bs6Shield', function () { return new THREE.TorusGeometry(3.4, 0.08, 5, 44); }), trimM);
        sh1.rotation.x = Math.PI / 2; shield.add(sh1);
        for (var sn = 0; sn < 4; sn++) {
          var snm = new THREE.Mesh(K.sphereGeo(0.14, 8), glowM);
          var sa = sn / 4 * TAU;
          snm.position.set(Math.cos(sa) * 3.4, 0, Math.sin(sa) * 3.4); shield.add(snm);
        }
        shield.position.set(0, 1.0, -0.1); g.add(shield); spins.push({ obj: shield, axis: 'y', spd: 1.1 });

        /* 포탑: 전방 2기 + 날개 4기 + 함미 2기 (2열) */
        bsAddTurret(g, turrets, -1.05, 1.98, 1.9, 0.82, 2, tiM, hullD, trimM, steelM, glowM);
        bsAddTurret(g, turrets, 1.05, 1.98, 1.9, 0.82, 2, tiM, hullD, trimM, steelM, glowM);
        bsAddTurret(g, turrets, -3.0, 0.68, 0.4, 0.72, 2, tiM, hullD, trimM, steelM, glowM);
        bsAddTurret(g, turrets, 3.0, 0.68, 0.4, 0.72, 2, tiM, hullD, trimM, steelM, glowM);
        bsAddTurret(g, turrets, -5.4, 0.62, -0.35, 0.62, 2, tiM, hullD, trimM, steelM, glowM);
        bsAddTurret(g, turrets, 5.4, 0.62, -0.35, 0.62, 2, tiM, hullD, trimM, steelM, glowM);
        bsAddTurret(g, turrets, -0.75, 1.94, -2.75, 0.66, 2, tiM, hullD, trimM, steelM, glowM);
        bsAddTurret(g, turrets, 0.75, 1.94, -2.75, 0.66, 2, tiM, hullD, trimM, steelM, glowM);

        var rage = new THREE.Sprite(bossGlowMat(0xff3a2a)); rage.scale.set(3.8, 3.8, 1); rage.position.set(0, 2.12, 1.05); rage.visible = false; g.add(rage);

        var sc = 1.16;
        g.scale.setScalar(sc);
        var P = (1 / S) * sc;
        g.userData = {
          kind: 'dreadnought', name: '성간 드레드노트', eye: eye, rage: rage,
          props: props, jets: jets, turrets: turrets, spins: spins, glowCol: 0xff2b4d, stage: 6, scale: sc,
          hitW: 96, hitH: 60, halfW: 7.2 * P,
          ports: {
            core: { x: 0, y: 2.6 * P }, left: { x: -5.15 * P, y: -0.6 * P }, right: { x: 5.15 * P, y: -0.6 * P },
            wingL: { x: -4.6 * P, y: 0.1 * P }, wingR: { x: 4.6 * P, y: 0.1 * P }
          }
        };
        return g;
      }

      function makeBossShip(stage) {
        var idx = (((stage - 1) % 6) + 6) % 6;
        var g;
        if (idx === 0) g = makeBossSeaBomber();
        else if (idx === 1) g = makeBossMountainFort();
        else if (idx === 2) g = makeBossSkyGalleon();
        else if (idx === 3) g = makeBossStealthCarrier();
        else if (idx === 4) g = makeBossCyberMothership();
        else g = makeBossStarDreadnought();
        /* 7스테이지 이후는 같은 보스가 조금 더 커져서 다시 나온다 */
        if (stage > 6) {
          var extra = 1 + Math.min(0.24, (stage - 6) * 0.04);
          g.scale.setScalar(g.scale.x * extra);
          g.userData.scale *= extra;
          g.userData.halfW *= extra;
          for (var pk in g.userData.ports) { g.userData.ports[pk].x *= extra; g.userData.ports[pk].y *= extra; }
        }
        g.userData.stage = stage;
        g.userData.bossNo = idx + 1;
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
        /* 보스 체력 — 기존(90 + 80×(스테이지-1))의 2.0배로 대폭 상향 */
        var oldHp = 90 + (stage - 1) * 80;
        var hp = Math.round(oldHp * 2.0);
        var ud = m.userData;
        var edge = Math.max(105, (ud.halfW || 150) + 8);
        var b = {
          mesh: m, x: W / 2, y: -120, hp: hp, maxHp: hp, t: 0,
          dir: stage % 2 ? -1 : 1, entered: false, fireT: 2.0,
          volley: 0, minionT: 5, phase: 0, dead: false, hit: 0,
          timers: [], pattern: 0, ringFlip: false, spiralA: 0,
          kind: ud.kind, name: ud.name || 'BOSS', ports: ud.ports,
          minX: edge, maxX: W - edge,
          hitW: ud.hitW || 80, hitH: ud.hitH || 58
        };
        state.boss = b;
        bossBar.hidden = false;
        bossFill.style.width = '100%';
        banner('WARNING!! ' + b.name, 'boss', 2.4);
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
          m = new THREE.Sprite(new THREE.SpriteMaterial({ map: eBulletTexs.shot, transparent: true, depthWrite: false, depthTest: false }));
          scene.add(m);
        } else if (m.parent !== scene) {
          scene.add(m);
        }
        m.material.map = laser ? eBulletTexs.laser : eBulletTexs.shot;
        m.material.rotation = 0;
        m.scale.set(laser ? 1.18 : 1.04, laser ? 2.4 : 1.04, 1);
        m.visible = true;
        m.renderOrder = 30;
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
          // 무기·실드·폭탄 아이템 드랍 — 너무 흔하게 쏟아진다는 피드백으로 빈도를 절반(50%)으로 축소
          // (기존 조건: 확률 0.34 또는 4킬마다 → 여기에 50% 확률을 한 번 더 곱한다)
          state.kills = (state.kills || 0) + 1;
          if ((Math.random() < 0.34 || state.kills % 4 === 0) && Math.random() < 0.5) dropRandom(e.x, e.y);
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
          b.timers.length = 0;
          clearBossBeams();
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
        clearBossBeams();
        state.status = 'over';
        clearSave();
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
        clearBossBeams();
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
        clearBossBeams();
        bossBar.hidden = true;
        var ti = themeForStage(n);
        setTheme(ti);
        banner('STAGE ' + n + ' · ' + THEMES[ti].name, 'stage', 1.9);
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
          roughness: 0.18, metalness: 0.25, flatShading: true, depthTest: false
        }));
        gem.scale.set(1.25, 0.72, 1.25);
        gem.position.y = 0.42;
        gem.renderOrder = 10;
        g.add(gem);
        var core = new THREE.Mesh(puCoreGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false }));
        core.scale.set(1.25, 0.72, 1.25);
        core.position.y = 0.42;
        core.renderOrder = 11;
        g.add(core);

        /* 선명한 발광 링 두 겹 — 수평 링 + 기울며 도는 자이로 링 */
        var ring = new THREE.Mesh(puRingGeo, new THREE.MeshBasicMaterial({ color: cfg.color, depthTest: false }));
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.24;
        ring.renderOrder = 12;
        g.add(ring);
        var ring2 = new THREE.Mesh(puRing2Geo, new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false }));
        ring2.rotation.x = Math.PI / 2;
        ring2.position.y = 0.24;
        ring2.renderOrder = 13;
        g.add(ring2);

        /* 글자 배지 — 항상 카메라를 향하는 스프라이트 */
        if (!puBadgeTexCache[kind]) puBadgeTexCache[kind] = powerupBadgeTex(kind);
        var badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: puBadgeTexCache[kind], transparent: true, depthWrite: false, depthTest: false }));
        badge.scale.set(1.34, 1.34, 1);
        badge.position.y = 1.12;
        badge.renderOrder = 22;
        g.add(badge);

        /* 부드러운 발광 후광 */
        var glow = new THREE.Sprite(new THREE.SpriteMaterial({
          map: puGlowTex, color: cfg.color, transparent: true, opacity: 0.75,
          blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false
        }));
        glow.scale.set(3.3, 3.3, 1);
        glow.position.y = 0.3;
        glow.renderOrder = 20;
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
        updateBossBeams(dt);
        updatePowerups(dt);
        updateScroll(dt);
        fx.update(dt);
        updateRings(dt);
        updateMuzzles(dt);
      }

      function updateScroll(dt) {
        var speed = 5.5 + state.stage * 0.5;
        var idx = activeTheme;
        if (idx < 0) return;
        var movers = themeMovers[idx];
        if (movers) {
          for (var i = 0; i < movers.length; i++) {
            var m = movers[i], o = m.obj;
            o.position.z += speed * m.spd * dt;
            if (m.bob) o.position.y = m.baseY + Math.sin(state.time * 1.6 + m.phase) * m.bob;
            if (m.tick) m.tick(o, state.time, dt);
            if (o.position.z > m.near) m.place(o, m.far - Math.random() * 6);
          }
        }
        var tex = groundTexs[idx];
        if (tex) {
          var gs = THEMES[idx].groundScroll || [0.09, 0.012];
          tex.offset.y -= dt * gs[0];
          tex.offset.x += dt * gs[1];
        }
        var tk = themeTicks[idx];
        if (tk) tk(dt, state.time);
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
            if (Math.abs(bo.x - b.x) < (bo.hitW || 80) + (b.kind === 'plasma' ? 12 : 0) && Math.abs(bo.y + 16 - b.y) < (bo.hitH || 58)) {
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

      /* ── 보스 공격 패턴: 부채꼴·회전 원형/나선·양 날개 교차·경고선 레이저 ── */
      function bossLater(b, delay, fn) { b.timers.push({ t: delay, fn: fn }); }

      /* 경고선 → 굵은 붉은 레이저 빔 (논리 좌표 기준) */
      var bossBeams = [];
      var bossBeamCount = 0;
      var bossAttackCount = 0;
      var lastBossPattern = -1;
      var beamBoxGeo = K.boxGeo(1, 1, 1);
      function clearBossBeams() {
        for (var i = 0; i < bossBeams.length; i++) {
          var bm = bossBeams[i];
          scene.remove(bm.holder);
        }
        bossBeams.length = 0;
      }
      function spawnBossBeam(x, y, ang, len, halfW, warnDur, fireDur) {
        bossBeamCount++;
        var ww = halfW * 2 * S;
        var holder = new THREE.Group();
        function mkBar(wMul, col, op, yOff) {
          var m = new THREE.Mesh(beamBoxGeo, new THREE.MeshBasicMaterial({
            color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false
          }));
          m.scale.set(ww * wMul, 0.05, len * S);
          m.position.y = yOff;
          holder.add(m);
          return m;
        }
        var warnGlow = mkBar(1.5, 0xff2238, 0.22, 0.01);
        var warnCore = mkBar(0.5, 0xff7a84, 0.85, 0.02);
        var glow = mkBar(1.9, 0xff2238, 0.42, 0.03);
        var mid = mkBar(1.0, 0xff3a4a, 0.8, 0.05);
        var core = mkBar(0.42, 0xffe8e0, 0.95, 0.07);
        glow.visible = mid.visible = core.visible = false;
        holder.position.set(wx(x + Math.cos(ang) * len / 2), 2.42, wz(y + Math.sin(ang) * len / 2));
        holder.rotation.y = Math.atan2(Math.cos(ang), Math.sin(ang));
        scene.add(holder);
        bossBeams.push({
          x: x, y: y, dx: Math.cos(ang), dy: Math.sin(ang), len: len, halfW: halfW,
          warnDur: warnDur, fireDur: fireDur, t: 0, fired: false, holder: holder,
          warnGlow: warnGlow, warnCore: warnCore, glow: glow, mid: mid, core: core
        });
      }
      function updateBossBeams(dt) {
        var p = state.player;
        for (var i = bossBeams.length - 1; i >= 0; i--) {
          var bm = bossBeams[i];
          if (!bm) continue;
          bm.t += dt;
          if (bm.t < bm.warnDur) {
            /* 경고선: 점점 굵어지며 깜빡인다 */
            var wk = bm.t / bm.warnDur;
            bm.warnCore.visible = bm.warnGlow.visible = true;
            bm.warnCore.material.opacity = 0.5 + Math.sin(bm.t * 38) * 0.32;
            bm.warnGlow.material.opacity = 0.14 + wk * 0.18;
            bm.warnCore.scale.x = bm.halfW * 2 * S * (0.3 + wk * 0.24);
            continue;
          }
          if (!bm.fired) {
            bm.fired = true;
            bm.warnCore.visible = bm.warnGlow.visible = false;
            bm.glow.visible = bm.mid.visible = bm.core.visible = true;
            SND.play('laser');
            state.shake = Math.max(state.shake, 0.4);
          }
          var ft = bm.t - bm.warnDur;
          if (ft < bm.fireDur) {
            var k = 1 - ft / bm.fireDur;
            var pulse = 0.86 + Math.sin(bm.t * 60) * 0.12;
            bm.glow.material.opacity = 0.4 * k * pulse;
            bm.mid.material.opacity = 0.82 * k * pulse;
            bm.core.material.opacity = 0.95 * k * pulse;
            bm.glow.scale.x = bm.halfW * 2 * S * (1.75 + 0.3 * Math.sin(bm.t * 52));
            bm.core.scale.x = bm.halfW * 2 * S * (0.36 + 0.14 * k);
            /* 플레이어와 빔 선분의 거리로 피격 판정 */
            var rx = p.x - bm.x, ry = p.y - bm.y;
            var proj = rx * bm.dx + ry * bm.dy;
            if (proj < 0) proj = 0; else if (proj > bm.len) proj = bm.len;
            var cx = bm.x + bm.dx * proj, cy = bm.y + bm.dy * proj;
            if (Math.hypot(p.x - cx, p.y - cy) < bm.halfW + 5) {
              if (state.invuln <= 0 && state.status === 'playing') {
                fx.burst(wx(p.x), 2.6, wz(p.y), 0xff5a48, 10, 8, { gravity: 0, max: 0.4 });
              }
              hitPlayer();
              if (state.status !== 'playing') return;
            }
          } else {
            scene.remove(bm.holder);
            bossBeams.splice(i, 1);
          }
        }
      }

      function bossAttack(b) {
        var p = state.player;
        var st = state.stage;
        var ph = b.phase;
        var ports = b.ports;
        var pat = b.pattern;
        b.pattern = (b.pattern + 1) % 4;
        bossAttackCount++; lastBossPattern = pat;
        var coreX = b.x + ports.core.x, coreY = b.y + ports.core.y;

        if (pat === 0) {
          /* ① 부채꼴 다연발 — 7발(1페이즈) / 9~11발(2페이즈) */
          var n = ph ? (st >= 4 ? 11 : 9) : (st >= 4 ? 9 : 7);
          var span = n >= 11 ? 1.26 : n >= 9 ? 1.16 : 1.02;
          var base = Math.atan2(p.y - b.y, p.x - b.x);
          var fsp = 215 + st * 6;
          for (var i2 = 0; i2 < n; i2++) {
            var tt = i2 / (n - 1);
            var a = base + (tt - 0.5) * span;
            eBullet(coreX, coreY, a, fsp, i2 === (n >> 1) ? 'laser' : 'shot');
          }
          SND.play('cannon');
          /* 2페이즈: 반 박자 뒤 조준 레이저 3연발 추가 */
          if (ph) {
            bossLater(b, 0.34, function () {
              if (!state.boss || state.boss !== b || b.dead) return;
              var pp = state.player;
              var b2 = Math.atan2(pp.y - coreY, pp.x - coreX);
              for (var j = -1; j <= 1; j++) eBullet(coreX, coreY, b2 + j * 0.11, 240 + st * 6, 'laser');
            });
          }
        } else if (pat === 1) {
          /* ② 회전 원형 탄막 ↔ 나선 탄막 (번갈아) */
          b.ringFlip = !b.ringFlip;
          if (b.ringFlip) {
            var rn = 14 + st + (ph ? 4 : 0);
            b.spiralA += 0.41;
            var rs = 150 + st * 6;
            for (var r = 0; r < rn; r++) {
              eBullet(coreX, coreY + 10, b.spiralA + (r / rn) * TAU, rs, r % 4 === 0 ? 'laser' : 'shot');
            }
            SND.play('cannon');
            if (ph) {
              bossLater(b, 0.32, function () {
                if (!state.boss || state.boss !== b || b.dead) return;
                var rn2 = 9 + st;
                b.spiralA += 0.19;
                for (var r2 = 0; r2 < rn2; r2++) eBullet(b.x + ports.core.x, b.y + ports.core.y, b.spiralA + (r2 / rn2) * TAU, 175 + st * 5, 'shot');
              });
            }
          } else {
            var arms = ph ? 5 : 3;
            var steps = ph ? 9 : 6;
            for (var si = 0; si < steps; si++) {
              (function (sIdx) {
                bossLater(b, sIdx * 0.095, function () {
                  if (!state.boss || state.boss !== b || b.dead) return;
                  b.spiralA += 0.21;
                  for (var arm = 0; arm < arms; arm++) {
                    eBullet(b.x + ports.core.x, b.y + ports.core.y + 8, b.spiralA + arm * TAU / arms + sIdx * 0.05, 178 + st * 5, arm === 0 ? 'laser' : 'shot');
                  }
                  if (sIdx === 0) SND.play('cannon');
                });
              })(si);
            }
          }
        } else if (pat === 2) {
          /* ③ 양 날개 교차 조준 연사 — 좌·우 날개가 번갈아 3발씩 추적 사격 */
          var bursts = ph ? 6 : 4;
          var gap = ph ? 0.1 : 0.14;
          var wsp = 250 + st * 8;
          for (var k = 0; k < bursts; k++) {
            (function (kk) {
              bossLater(b, kk * gap, function () {
                if (!state.boss || state.boss !== b || b.dead) return;
                var pp2 = state.player;
                var side = kk % 2 === 0 ? ports.wingL : ports.wingR;
                var ox = b.x + side.x, oy = b.y + side.y;
                var ang2 = Math.atan2(pp2.y - oy, pp2.x - ox);
                eBullet(ox, oy, ang2, wsp, 'shot');
                eBullet(ox, oy, ang2 + 0.075, wsp - 22, 'shot');
                eBullet(ox, oy, ang2 - 0.075, wsp - 22, 'shot');
                if (kk === 0) SND.play('cannon');
              });
            })(k);
          }
          if (ph) {
            /* 2페이즈: 양 날개 동시 조준 레이저 2연발 추가 */
            bossLater(b, bursts * gap + 0.16, function () {
              if (!state.boss || state.boss !== b || b.dead) return;
              var pp3 = state.player;
              var sides = [ports.wingL, ports.wingR];
              for (var s2 = 0; s2 < 2; s2++) {
                var ox2 = b.x + sides[s2].x, oy2 = b.y + sides[s2].y;
                var ang3 = Math.atan2(pp3.y - oy2, pp3.x - ox2);
                eBullet(ox2, oy2, ang3, 285 + st * 6, 'laser');
                eBullet(ox2, oy2, ang3 + (s2 ? -0.09 : 0.09), 262 + st * 6, 'laser');
              }
              SND.play('cannon');
            });
          }
        } else {
          /* ④ 레이저 경고선 → 굵은 붉은 레이저 + 보조탄 동시 사격 */
          var warnDur = ph ? 0.68 : 0.86;
          var fireDur = ph ? 0.5 : 0.4;
          var halfW = ph ? 15 : 12;
          var tx = p.x, ty = p.y;
          var wl = { x: b.x + ports.wingL.x, y: b.y + ports.wingL.y };
          var wr = { x: b.x + ports.wingR.x, y: b.y + ports.wingR.y };
          function castBeam(ox, oy) {
            /* 2026-12-23: 1스테이지 보스는 레이저 광선을 쏘지 않는다 (2스테이지 이후 보스 패턴은 그대로 유지) */
            if (st === 1) return;
            var ang = Math.atan2(ty - oy, tx - ox);
            spawnBossBeam(ox, oy, ang, 980, halfW, warnDur, fireDur);
          }
          if (!ph) {
            castBeam(coreX, coreY);
            bossLater(b, warnDur, function () {
              if (!state.boss || state.boss !== b || b.dead) return;
              var pp4 = state.player;
              var ang4 = Math.atan2(pp4.y - coreY, pp4.x - coreX);
              for (var q = -2; q <= 2; q++) eBullet(coreX, coreY, ang4 + q * 0.4, 205 + st * 6, 'shot');
              eBullet(wl.x, wl.y, Math.atan2(pp4.y - wl.y, pp4.x - wl.x), 242 + st * 5, 'shot');
              eBullet(wr.x, wr.y, Math.atan2(pp4.y - wr.y, pp4.x - wr.x), 242 + st * 5, 'shot');
              SND.play('cannon');
            });
          } else {
            castBeam(wl.x, wl.y);
            castBeam(wr.x, wr.y);
            castBeam(coreX, coreY);
            bossLater(b, warnDur, function () {
              if (!state.boss || state.boss !== b || b.dead) return;
              var pp5 = state.player;
              var ang5 = Math.atan2(pp5.y - coreY, pp5.x - coreX);
              for (var q2 = -3; q2 <= 3; q2++) eBullet(coreX, coreY, ang5 + q2 * 0.32, 205 + st * 6, q2 % 2 === 0 ? 'shot' : 'laser');
              SND.play('cannon');
            });
          }
        }
      }

      function updateBoss(dt) {
        var b = state.boss;
        if (!b || b.dead) return;
        var p = state.player;
        b.t += dt;
        var ud = b.mesh.userData;
        if (!b.entered) {
          b.y += 70 * dt;
          b.x = W / 2 + Math.sin(b.t * 1.4) * 90;
          if (b.y >= 110) { b.y = 110; b.entered = true; b.fireT = 1.3; }
        } else {
          /* 체력 절반 이하 → 광폭화(2페이즈) */
          if (b.phase === 0 && b.hp / b.maxHp <= 0.5) {
            b.phase = 1;
            b.fireT = Math.min(b.fireT, 0.55);
            banner('⚠ 광폭화!! ' + b.name, 'warn', 1.4);
            SND.play('evolve');
            state.shake = Math.max(state.shake, 0.6);
            boom(b.x, b.y + 20, 1.6, [0xff5a3c]);
            if (ud.rage) ud.rage.visible = true;
          }
          /* 좌우 이동 — 보스 폭이 화면 밖으로 나가지 않게 */
          var spdX = 58 + state.stage * 6 + (b.phase ? 26 : 0);
          b.x += b.dir * spdX * dt;
          if (b.x < b.minX) { b.x = b.minX; b.dir = 1; }
          if (b.x > b.maxX) { b.x = b.maxX; b.dir = -1; }
          b.y = 110 + Math.sin(b.t * 1.1) * 16;

          /* 예약 연사 처리 */
          for (var ti = b.timers.length - 1; ti >= 0; ti--) {
            var tm = b.timers[ti];
            tm.t -= dt;
            if (tm.t <= 0) {
              b.timers.splice(ti, 1);
              if (!b.dead && state.boss === b && state.status === 'playing') tm.fn();
            }
          }

          /* 본체 공격 주기 — 2페이즈에는 발사 속도가 빨라진다 */
          b.fireT -= dt;
          if (b.fireT <= 0) {
            var baseInterval = Math.max(0.95, 1.76 - state.stage * 0.09);
            b.fireT = baseInterval * (b.phase ? 0.6 : 1);
            bossAttack(b);
          }

          /* 격노 시 미니언 소환 */
          if (b.phase) {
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
        if (ud.props) {
          for (var pi = 0; pi < ud.props.length; pi++) ud.props[pi].rotation.z += dt * 30;
        }
        if (ud.spins) {
          for (var si = 0; si < ud.spins.length; si++) {
            var sp2 = ud.spins[si];
            sp2.obj.rotation[sp2.axis || 'z'] += dt * (sp2.spd || 1);
          }
        }
        if (ud.jets) {
          for (var ji = 0; ji < ud.jets.length; ji++) {
            ud.jets[ji].scale.set(1 + Math.random() * 0.18, 0.85 + Math.random() * 0.35, 1 + Math.random() * 0.18);
          }
        }
        if (ud.turrets && ud.turrets.length) {
          /* 포탑은 플레이어를 천천히 조준해 따라간다 */
          var aimA = Math.atan2(p.x - b.x, Math.max(60, p.y - b.y));
          for (var qi = 0; qi < ud.turrets.length; qi++) {
            var tu = ud.turrets[qi];
            var cur = tu.rotation.y;
            var dd = ((aimA - cur + Math.PI) % TAU + TAU) % TAU - Math.PI;
            tu.rotation.y = cur + dd * Math.min(1, dt * 4.5);
          }
        }
        if (ud.rage && ud.rage.visible) {
          var rgs = 3.1 + Math.sin(b.t * 6) * 0.7 + (b.phase ? 0.9 : 0);
          ud.rage.scale.set(rgs, rgs, 1);
        }
        if (b.hit > 0) {
          b.hit -= dt;
          ud.eye.material = K.mat(0xffffff, { basic: true });
        } else {
          ud.eye.material = K.mat(ud.glowCol || 0xff5a2b, { basic: true });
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

      /* ── 진행 저장 · 이어하기 (나가기 전 저장 → 다음 진입 때 이어하기) ──
         쌓인 탄·적기·아이템은 단순히 지우고, 스테이지·웨이브·점수·기체·무기·라이프를 되살린다.
         BOSS 중이면 BOSS부터, 클리어 연출 중이면 다음 스테이지부터 시작한다. */
      function clearSave() { Arcade.storage.remove(SAVE_KEY); }
      function savedSnapshot() {
        var sv = Arcade.storage.get(SAVE_KEY, null);
        return (sv && typeof sv === 'object' && sv.stage !== undefined) ? sv : null;
      }
      function getSaveState() {
        if (!state) return null;
        if (state.phase === 'clear') {
          return { v: 1, savedAt: Date.now(), stage: state.stage + 1, phase: 'wave', waveInStage: 1, score: state.score,
            lives: state.lives, bombs: state.bombs, shield: state.shield, weapon: state.weapon, weaponLv: state.weaponLv, evo: state.evo,
            px: W / 2, py: H - 96, time: state.time };
        }
        return {
          v: 1, savedAt: Date.now(), stage: state.stage, phase: state.phase, waveInStage: state.waveInStage, wave: state.wave,
          score: state.score, lives: state.lives, bombs: state.bombs, shield: state.shield,
          weapon: state.weapon, weaponLv: state.weaponLv, evo: state.evo,
          px: state.player.x, py: state.player.y, time: state.time
        };
      }
      function saveSummary(sv) {
        if (!sv) return '';
        var st = Math.max(1, Number(sv.stage) | 0);
        var out = '스테이지 ' + st;
        if (sv.phase === 'boss') out += ' · BOSS';
        else out += '-' + clamp(Number(sv.waveInStage) | 0 || 1, 1, WAVES_PER_STAGE);
        if (sv.lives != null) out += ' · 기체 ' + sv.lives;
        out += ' · ' + Arcade.fmtNumber(Number(sv.score) || 0) + '점';
        return out;
      }
      function loadSaveState(sv) {
        if (!sv || typeof sv !== 'object') return false;
        cleanupWorld();
        overlay.classList.remove('show');
        hideBanner();
        state = newState();
        state.time = Number(sv.time) || 0;
        state.score = Number(sv.score) || 0;
        state.lives = Math.max(1, Number(sv.lives) || 3);
        state.bombs = Math.max(0, Number(sv.bombs) || 0);
        state.shield = Math.max(0, Number(sv.shield) || 0);
        state.weapon = WEAPONS[sv.weapon] ? sv.weapon : 'basic';
        state.weaponLv = clamp(Number(sv.weaponLv) || 1, 1, 3);
        state.evo = clamp(Number(sv.evo) || 1, 1, 5);
        state.stage = Math.max(1, Number(sv.stage) || 1);
        state.best = storedBest;
        state.player.x = clamp(Number(sv.px) || W / 2, 20, W - 20);
        state.player.y = clamp(Number(sv.py) || (H - 96), 70, H - 26);
        state.invuln = 2.2;
        applyPlayerEvo(state.evo, state.weapon);
        if (sv.phase === 'boss') {
          state.phase = 'boss';
          setTheme(themeForStage(state.stage));
          spawnBoss(state.stage);
          banner('💾 이어서 계속! · STAGE ' + state.stage + ' BOSS', 'stage', 1.9);
        } else if (sv.phase === 'clear') {
          startStage(state.stage);
          banner('💾 이어서 계속! · STAGE ' + state.stage, 'stage', 1.9);
        } else {
          state.phase = 'wave';
          state.waveInStage = Math.max(0, (Number(sv.waveInStage) || 1) - 1);
          setTheme(themeForStage(state.stage));
          startWave(false);
          banner('💾 이어서 계속! · STAGE ' + state.stage + ' WAVE ' + state.waveInStage + '/' + WAVES_PER_STAGE, 'stage', 1.9);
        }
        updateHud(true);
        return true;
      }

      /* ── 정리(새 게임·이어하기 공통) ───────────── */
      function cleanupWorld() {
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
        clearBossBeams();
        fx.clear();
      }

      function restart() {
        clearSave();
        cleanupWorld();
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
      function hasActiveProgress() {
        if (!state || state.status !== 'playing') return false;
        return state.time > 2.0 || state.score > 0 || state.stage > 1;
      }
      window.__SH__ = {
        state: function () {
          return {
            status: state.status, phase: state.phase, stage: state.stage, waveInStage: state.waveInStage, wave: state.wave,
            score: state.score, lives: state.lives, bombs: state.bombs, shield: state.shield,
            weapon: state.weapon, weaponLv: state.weaponLv, evo: state.evo,
            px: Math.round(state.player.x), py: Math.round(state.player.y), time: +state.time.toFixed(2),
            enemies: enemies.length, ebullets: ebullets.length, powerups: powerups.length,
            beamsSpawned: bossBeamCount, beamsActive: bossBeams.length, bossAttackCount: bossAttackCount, lastBossPattern: lastBossPattern,
            boss: state.boss ? { hp: Math.round(state.boss.hp), maxHp: state.boss.maxHp, phase: state.boss.phase, fireT: +state.boss.fireT.toFixed(2) } : null,
            overlay: overlay.classList.contains('show'), overlayTitle: ovTitle.textContent,
            banner: state.banner ? state.banner.text : ''
          };
        },
        setScore: function (n) { state.score = Math.max(0, Number(n) || 0); updateHud(true); },
        setStage: function (n) { startStage(Math.max(1, Number(n) || 1)); },
        toBoss: function () { state.waveInStage = WAVES_PER_STAGE; state.queue.length = 0; enemies.length = 0; beginBoss(); },
        hurt: function () { state.invuln = 0; state.shield = 0; hitPlayer(); },
        setShield: function (n) { state.shield = Math.max(0, Number(n) || 0); updateHud(true); },
        giveWeapon: function (kind) { state.weapon = WEAPONS[kind] ? kind : 'twin'; state.weaponLv = 2; state.evo = 3; applyPlayerEvo(state.evo, state.weapon); updateHud(true); }
      };
      rafId = window.requestAnimationFrame(function (ts) { lastTs = ts; frame(ts); });

      return {
        destroy: function () {
          destroyed = true;
          if (rafId) window.cancelAnimationFrame(rafId);
          try { ro.disconnect(); } catch (e) {}
          try { ac.abort(); } catch (e) {}
          renderer.dispose();
          if (window.__SH__) { try { delete window.__SH__; } catch (e2) { window.__SH__ = undefined; } }
        },
        save: {
          key: SAVE_KEY,
          hasProgress: hasActiveProgress,
          getState: getSaveState,
          summary: saveSummary,
          load: function (sv) { return loadSaveState(sv); },
          clear: clearSave,
          saved: savedSnapshot,
          wantsEntryPrompt: function () { return !!savedSnapshot(); }
        }
      };
    }
  });
})();
