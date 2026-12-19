/* 동구 아케이드 — 게임 7: 틀린그림찾기
   Three.js 듀얼 디오라마 — 두 개의 입체 장면을 비교해 미묘하게 다른 곳 6곳을 찾는 입체 관찰 퍼즐 */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };
  var THREE = window.THREE;
  var K = window.Kit3D;
  var BEST_KEY = 'best_spot';
  var TAU = Math.PI * 2;
  var DIFF_COUNT = 6;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ── 2026-12-19: 좌우(모바일 상하) 두 화면 사이 어두운 구분 띠 + 화면별 둥근 테두리 스타일 ── */
  var GAP_STYLE_ID = 'sp3-gap-style';
  function ensureGapStyle() {
    if (typeof document === 'undefined' || document.getElementById(GAP_STYLE_ID)) return;
    var st = document.createElement('style');
    st.id = GAP_STYLE_ID;
    st.textContent =
      '.sp3-gapband{position:absolute;z-index:1;pointer-events:none;' +
        'background:linear-gradient(180deg,#080c24,#161d4a 50%,#080c24);' +
        'box-shadow:inset 0 0 0 1px rgba(120,150,255,.10)}' +
      '.sp3-gapband::after{content:"";position:absolute;left:50%;top:8px;bottom:8px;width:2px;margin-left:-1px;' +
        'background:repeating-linear-gradient(180deg,rgba(150,180,255,.60) 0 5px,transparent 5px 12px);border-radius:2px}' +
      '.sp3-gapband.horiz::after{left:8px;right:8px;top:50%;bottom:auto;width:auto;height:2px;margin:-1px 0 0 0;' +
        'background:repeating-linear-gradient(90deg,rgba(150,180,255,.60) 0 5px,transparent 5px 12px)}' +
      '.sp3-frame{position:absolute;z-index:1;pointer-events:none;border-radius:12px;' +
        'border:3px solid #1a2152;box-sizing:border-box;' +
        'box-shadow:0 0 0 8px #080c24, inset 0 0 0 2px rgba(255,255,255,.28), inset 0 0 16px rgba(8,12,40,.22)}';
    document.head.appendChild(st);
  }

  var DIFFICULTY_TEXT = ['', '쉬움', '보통', '어려움'];

  /* ── 소품 헬퍼 ──────────────────────────── */
  function bx(w, h, d, color, o) { return new THREE.Mesh(K.boxGeo(w, h, d), K.mat(color, o || {})); }
  function cy(rt, rb, h, seg, color, o) { return new THREE.Mesh(K.cylGeo(rt, rb, h, seg || 10), K.mat(color, o || {})); }
  function cn(r, h, seg, color, o) { return new THREE.Mesh(K.coneGeo(r, h, seg || 10), K.mat(color, o || {})); }
  function sp(r, seg, color, o) { return new THREE.Mesh(K.sphereGeo(r, seg || 12), K.mat(color, o || {})); }
  function put(m, x, y, z) { if (x !== undefined) m.position.set(x, y, z); return m; }
  function add(g, m, x, y, z) { put(m, x, y, z); g.add(m); return m; }
  function grp(g, x, y, z, s) { var t = new THREE.Group(); t.position.set(x, y, z); if (s) t.scale.setScalar(s); if (g) g.add(t); return t; }

  function pineTree(g, x, z, s, color) {
    var t = grp(g, x, 0, z, s);
    t.add(put(cy(0.16, 0.22, 0.9, 8, 0x7a5230), 0, 0.45, 0));
    t.add(put(cn(1.0, 1.35, 10, color || 0x2e8b57, { rough: 0.85 }), 0, 1.35, 0));
    t.add(put(cn(0.8, 1.15, 10, color || 0x2e8b57, { rough: 0.85 }), 0, 1.98, 0));
    t.add(put(cn(0.58, 0.95, 10, color || 0x2e8b57, { rough: 0.85 }), 0, 2.55, 0));
    return t;
  }
  function roundTree(g, x, z, s, color) {
    var t = grp(g, x, 0, z, s);
    t.add(put(cy(0.16, 0.24, 1.25, 8, 0x7a5230), 0, 0.62, 0));
    t.add(put(sp(0.95, 10, color || 0x4caf50, { rough: 0.85 }), 0, 1.9, 0));
    t.add(put(sp(0.68, 10, color || 0x4caf50, { rough: 0.85 }), 0.55, 1.5, 0.15));
    t.add(put(sp(0.62, 10, color || 0x4caf50, { rough: 0.85 }), -0.5, 1.6, -0.1));
    return t;
  }
  function bush(g, x, z, s, color) {
    var t = grp(g, x, 0, z, s);
    var m = sp(0.62, 10, color || 0x3fae5a, { rough: 0.9 });
    m.scale.set(1.25, 0.72, 1.1); m.position.y = 0.32; t.add(m);
    var m2 = sp(0.44, 10, color || 0x3fae5a, { rough: 0.9 });
    m2.scale.set(1.1, 0.72, 1); m2.position.set(0.46, 0.25, 0.1); t.add(m2);
    return t;
  }
  function rock(g, x, z, s, color) {
    var m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5 * s, 0), K.mat(color || 0x8d99ae, { rough: 0.85, flat: true }));
    m.position.set(x, 0.3 * s, z); m.rotation.set(0.3, x, 0.2); g.add(m); return m;
  }
  function flower(g, x, z, petal, s) {
    var t = grp(g, x, 0, z, s || 1);
    t.add(put(cy(0.035, 0.045, 0.5, 6, 0x2f8f4e), 0, 0.25, 0));
    var p = sp(0.16, 8, petal, { basic: true }); p.scale.set(1, 0.55, 1); p.position.y = 0.54; t.add(p);
    var c = sp(0.075, 8, 0xffe27a, { basic: true }); c.position.y = 0.6; t.add(c);
    return t;
  }
  function cloud(g, x, y, z, s, color) {
    var t = grp(g, x, y, z, s);
    var c = color || 0xffffff;
    [[0, 0, 0, 1], [0.9, 0.1, 0, 0.75], [-0.85, 0.05, 0, 0.7], [0.3, 0.35, 0, 0.72]].forEach(function (d) {
      var m = sp(d[3], 10, c, { rough: 1 }); m.scale.set(1.6, 0.9, 1.1); m.position.set(d[0], d[1], d[2]); t.add(m);
    });
    return t;
  }
  function fence(g, x0, z0, n, dx, dz, color) {
    var c = color || 0xe8d8b0;
    for (var i = 0; i < n; i++) {
      var px = x0 + dx * i, pz = z0 + dz * i;
      g.add(put(bx(0.14, 0.62, 0.14, c, { rough: 0.85 }), px, 0.31, pz));
      if (i < n - 1) {
        var m = bx(Math.abs(dx) * 0.9 + 0.1, 0.1, Math.abs(dz) * 0.9 + 0.1, c, { rough: 0.85 });
        put(m, px + dx * 0.5, 0.44, pz + dz * 0.5); g.add(m);
        var m2 = bx(Math.abs(dx) * 0.9 + 0.1, 0.1, Math.abs(dz) * 0.9 + 0.1, c, { rough: 0.85 });
        put(m2, px + dx * 0.5, 0.22, pz + dz * 0.5); g.add(m2);
      }
    }
  }

  /* ── 스테이지 1: 숲속 오두막 ─────────────────── */
  function buildForest(isVariant) {
    var g = new THREE.Group();
    var diffs = [];
    function tag(id, meshes) { (meshes || []).forEach(function (m) { if (m) m.userData.diffId = id; }); }
    function df(pos, r, meshes) { var id = diffs.length; diffs.push({ id: id, pos: new THREE.Vector3(pos[0], pos[1], pos[2]), r: r }); tag(id, meshes); return id; }

    // 바닥 잔디 + 흙길 + 연못
    add(g, cy(6.1, 6.4, 0.5, 28, 0x5fbf5a, { rough: 0.95 }), 0, -0.25, 0);
    var path = add(g, bx(1.5, 0.08, 4.2, 0xd9b98a, { rough: 0.95 }), 0.9, 0.02, 2.4); path.rotation.y = 0.35;
    var pond = add(g, cy(1.15, 1.15, 0.12, 20, 0x4bb8e8, { metal: 0.2, rough: 0.15 }), -2.2, 0.06, 2.3);
    add(g, cy(0.9, 0.9, 0.05, 18, 0x8bd8f5, { basic: true }), -2.2, 0.13, 2.3).scale.set(1, 1, 1);
    // 배경 언덕
    var hill1 = add(g, sp(2.4, 12, 0x4fae64, { rough: 1 }), -4.6, 0.4, -3.4); hill1.scale.set(1.2, 0.55, 0.9);
    var hill2 = add(g, sp(2.2, 12, 0x46a25c, { rough: 1 }), 4.8, 0.3, -3.8); hill2.scale.set(1.15, 0.5, 0.9);

    // 오두막 (벽 · 지붕 · 굴뚝 · 문 · 창문 · 화분)
    var cabin = grp(g, -0.6, 0, -0.6);
    cabin.add(put(bx(3.3, 2.1, 2.5, 0xf3e3c3, { rough: 0.85 }), 0, 1.05, 0));
    cabin.add(put(bx(3.42, 0.24, 2.62, 0x9c6b3f, { rough: 0.8 }), 0, 0.16, 0));
    var roofL = bx(1.95, 0.2, 2.95, 0xa8452f, { rough: 0.8 }); roofL.position.set(-0.86, 2.46, 0); roofL.rotation.z = 0.72; cabin.add(roofL);
    var roofR = bx(1.95, 0.2, 2.95, 0xa8452f, { rough: 0.8 }); roofR.position.set(0.86, 2.46, 0); roofR.rotation.z = -0.72; cabin.add(roofR);
    // 굴뚝 + 연기 3줄기 (차이: 연기 한 줄기 빠짐)
    cabin.add(put(bx(0.42, 1.25, 0.42, 0x8d6e63, { rough: 0.9 }), -1.0, 3.05, -0.55));
    var smoke = [];
    [[ -1.0, 3.85, -0.55, 0.24], [-0.85, 4.35, -0.6, 0.19], [-1.05, 4.78, -0.62, 0.15]].forEach(function (p, i) {
      if (i === 2 && isVariant) return; // 미세 차이: 맨 위 연기 한 줄기 없음
      var sm = sp(p[3], 8, 0xe9edf2, { rough: 1 }); put(sm, p[0], p[1], p[2]); cabin.add(sm); smoke.push(sm);
    });
    // 문 (차이: 색이 살짝 다른 청록빛 문)
    var door = put(bx(0.82, 1.42, 0.12, isVariant ? 0x3c7a8a : 0x6b4a2c, { rough: 0.7 }), 0.4, 0.82, 1.28); cabin.add(door);
    var knob = sp(0.075, 8, 0xffd54a, { metal: 0.6, rough: 0.3 }); put(knob, 0.68, 0.82, 1.36); cabin.add(knob);
    // 창문 2개 (차이: 왼쪽 창 불빛이 살짝 다른 톤)
    var winL = bx(0.82, 0.72, 0.1, isVariant ? 0xffb15a : 0xffe27a, { basic: true }); put(winL, -0.85, 1.3, 1.28); cabin.add(winL);
    add(cabin, bx(0.94, 0.1, 0.16, 0x7a5230, { rough: 0.8 }), -0.85, 0.94, 1.3);
    add(cabin, bx(0.1, 0.82, 0.16, 0x7a5230, { rough: 0.8 }), -0.85, 1.3, 1.3);
    add(cabin, bx(0.1, 0.74, 0.16, 0x7a5230, { rough: 0.8 }), -0.85, 1.3, 1.3);
    var winR = bx(0.72, 0.68, 0.1, 0xffe27a, { basic: true }); put(winR, 1.22, 1.32, 0.3); winR.rotation.y = Math.PI / 2; cabin.add(winR);
    // 창가 화분 (작은 꽃)
    add(cabin, bx(1.0, 0.2, 0.3, 0x9c6b3f, { rough: 0.85 }), -0.85, 0.86, 1.42);
    flower(cabin, -1.12, 1.5, 0xff5c8a, 0.72); flower(cabin, -0.85, 1.52, 0xffd166, 0.72); flower(cabin, -0.58, 1.5, 0xff5c8a, 0.72);

    // 풍차 (뒤쪽 오른편)
    var mill = grp(g, 3.5, 0, -2.5);
    mill.add(put(cy(0.42, 0.75, 2.5, 8, 0xe9e3d3, { rough: 0.85 }), 0, 1.25, 0));
    mill.add(put(cn(0.62, 0.85, 8, 0xb5563c, { rough: 0.8 }), 0, 2.85, 0));
    var blades = grp(mill, 0, 2.95, 0.5);
    for (var b = 0; b < 4; b++) {
      var blade = grp(blades, 0, 0, 0, 1);
      blade.rotation.z = b * Math.PI / 2 + (isVariant ? 0.16 : 0);  // 미세 차이: 날개 회전 각도
      blade.add(put(bx(0.16, 1.45, 0.08, 0xf5f0e1, { rough: 0.7 }), 0, 0.78, 0));
      blade.add(put(bx(0.34, 0.8, 0.06, 0xd9c9a8, { rough: 0.7 }), 0.16, 1.05, 0));
    }
    blades.add(put(sp(0.16, 8, 0x8a5a2b, { rough: 0.6 }), 0, 0, 0.08));

    // 나무들 (뒤쪽 소나무 숲 + 앞쪽 둥근 나무)
    var treesA = [];
    [[-4.8, -1.6, 1.25], [-3.6, -2.3, 1.05], [-2.3, -2.8, 0.95], [1.4, -3.2, 1.1], [2.6, -3.0, 0.95], [4.9, -1.5, 1.3], [-5.0, 1.0, 1.05], [5.0, 1.9, 1.0]].forEach(function (p, i) {
      if (i === 6 && isVariant) return; // 미세 차이: 왼쪽 소나무 한 그루 없음
      var t = pineTree(g, p[0], p[1], p[2], i % 2 ? 0x2e8b57 : 0x2a7f50); treesA.push(t);
    });
    roundTree(g, 2.0, 1.9, 0.95, 0x4caf50);
    roundTree(g, -3.4, 1.9, 0.8, 0x53b45c);

    // 울타리 · 바위 · 버섯 · 꽃 · 통나무 · 등불 · 새집
    fence(g, -2.0, 3.0, 4, 0.9, 0.35, 0xe8d8b0);
    fence(g, 3.3, 2.5, 3, 0.15, 0.9, 0xe8d8b0);
    rock(g, -4.1, 2.2, 1.0, 0x9aa5b1); rock(g, 4.2, 1.0, 0.8, 0x8d99ae); rock(g, 1.7, -1.6, 0.7, 0x9aa5b1);
    // 버섯 (미세 차이: 작은 빨간 버섯 하나 없음)
    function mushroom(x, z, s, capCol) {
      var t = grp(g, x, 0, z, s);
      t.add(put(cy(0.14, 0.18, 0.34, 8, 0xf3ead7, { rough: 0.8 }), 0, 0.17, 0));
      var cap = sp(0.3, 10, capCol, { rough: 0.6 }); cap.scale.set(1, 0.55, 1); cap.position.y = 0.38; t.add(cap);
      return t;
    }
    mushroom(-1.9, 1.55, 1.0, 0xe8365d);
    if (!isVariant) mushroom(-1.55, 1.85, 0.65, 0xe8365d);  // 차이: 작은 버섯 빠짐
    mushroom(3.9, 3.1, 0.85, 0xd94b6b);
    // 꽃밭 (미세 차이: 한 송이 색이 연보라로 바뀜)
    flower(g, 1.2, 3.2, 0xff5c8a, 1.0); flower(g, 1.75, 3.5, 0xffd166, 1.0);
    flower(g, 2.3, 3.2, 0xff8fb3, 1.0); flower(g, 2.85, 3.45, 0xff5c8a, 1.0);
    flower(g, -0.2, 3.4, 0xffd166, 0.95);
    flower(g, -4.2, 0.0, isVariant ? 0xb695e8 : 0xff5c8a, 1.0); // 차이: 꽃 색 톤
    flower(g, 0.4, -1.9, 0xffd166, 0.9); flower(g, -2.8, -0.6, 0xffffff, 0.85);
    flower(g, 4.0, 0.1, 0xff8fb3, 0.95); flower(g, -0.9, 2.9, 0xffffff, 0.9);
    // 장작 더미 + 모닥불
    var camp = grp(g, 2.1, 0, 2.6);
    camp.add(put(cy(0.09, 0.09, 0.9, 6, 0x8d5a2b, { rough: 0.9 }), 0, 0.12, 0)).rotation.z = Math.PI / 2;
    camp.add(put(cy(0.09, 0.09, 0.9, 6, 0x7a4a22, { rough: 0.9 }), 0.05, 0.16, 0.1)).rotation.z = Math.PI / 2;
    camp.children[1].rotation.y = 0.7;
    var fl = cn(0.24, 0.6, 8, 0xff9f1c, { basic: true }); put(fl, 0, 0.52, 0); camp.add(fl);
    var fl2 = cn(0.13, 0.38, 8, 0xffe27a, { basic: true }); put(fl2, 0, 0.48, 0.02); camp.add(fl2);
    // 우체통 · 새집 · 등불
    add(g, put(bx(0.3, 0.9, 0.3, 0x8d5a2b, { rough: 0.85 }), 1.9, 0.45, 0.6));
    add(g, put(bx(0.42, 0.3, 0.42, 0xe8365d, { rough: 0.6 }), 1.9, 1.02, 0.6));
    add(g, put(cy(0.08, 0.08, 2.0, 6, 0x5b4636, { rough: 0.8 }), -3.2, 1.0, 0.6));
    var lamp = sp(0.22, 10, 0xffe27a, { basic: true }); put(lamp, -3.2, 2.05, 0.6); g.add(lamp);
    add(g, put(cn(0.28, 0.26, 8, 0x455a64, { rough: 0.6 }), -3.2, 2.3, 0.6));
    // 구름 · 새
    cloud(g, -3.5, 5.3, -3.2, 0.85, 0xffffff); cloud(g, 2.7, 5.6, -3.6, 0.72, 0xffffff); cloud(g, 5.2, 4.8, -2.2, 0.6, 0xf2f6ff);
    [[-1.2, 4.4, 2.2], [0.6, 4.8, 1.8], [3.9, 4.4, 1.4]].forEach(function (p) {
      var bird = grp(g, p[0], p[1], p[2], 1);
      var w1 = bx(0.34, 0.05, 0.14, 0x38485a, { basic: true }); w1.rotation.z = 0.5; w1.position.x = -0.14; bird.add(w1);
      var w2 = bx(0.34, 0.05, 0.14, 0x38485a, { basic: true }); w2.rotation.z = -0.5; w2.position.x = 0.14; bird.add(w2);
      bird.userData.bob = p[0];
    });

    // 다른 점 등록 (6곳)
    df([-0.2, 0.9, 0.7], 0.55, [door]);                // 문 색
    df([-5.0, 1.9, 1.0], 0.85, treesA[6] ? treesA[6].children : null); // 왼쪽 소나무
    df([-1.65, 4.75, -1.2], 0.55, smoke);              // 연기 줄기
    df([-1.55, 0.4, 1.85], 0.5, []);                   // 작은 버섯 (미세)
    df([-4.2, 0.55, 0.0], 0.45, []);                   // 꽃 색 (미세)
    df([3.5, 2.95, -2.0], 0.55, blades.children);      // 풍차 날개 각도 (미세)
    return { group: g, diffs: diffs };
  }

  /* ── 스테이지 2: 항구 · 등대 ─────────────────── */
  function buildHarbor(isVariant) {
    var g = new THREE.Group();
    var diffs = [];
    function df(pos, r, meshes) { var id = diffs.length; diffs.push({ id: id, pos: new THREE.Vector3(pos[0], pos[1], pos[2]), r: r }); (meshes || []).forEach(function (m) { if (m) m.userData.diffId = id; }); return id; }

    // 바다 + 육지 언덕 + 나무 부두
    add(g, new THREE.Mesh(K.cylGeo(6.2, 6.4, 0.4, 30), K.mat(0x2f86c8, { metal: 0.25, rough: 0.2 })), 0, -0.22, 0);
    var wave = new THREE.Mesh(new THREE.RingGeometry(4.6, 4.8, 30), K.mat(0x9fe0ff, { basic: true, opacity: 0.45, side: THREE.DoubleSide })); wave.rotation.x = -Math.PI / 2; wave.position.y = 0.01; g.add(wave);
    add(g, cy(2.5, 2.8, 0.55, 18, 0xd8c08a, { rough: 0.95 }), -2.6, 0.05, -1.0);
    // 부두 (나무 판자)
    for (var p = 0; p < 5; p++) add(g, put(bx(3.4, 0.14, 0.62, 0x9c7a4b, { rough: 0.85 }), 0.6, 0.32, -0.6 + p * 0.72));
    [[-1.0, 0.0], [-1.0, 2.3], [2.2, 0.0], [2.2, 2.3], [0.6, 0.0]].forEach(function (q) { add(g, put(cy(0.1, 0.12, 0.7, 7, 0x6b4f2c, { rough: 0.85 }), q[0], 0.15, q[1])); });

    // 등대 (흰색 몸통 + 빨간 줄무늬 + 전망대 + 지붕 + 불빛)
    var lh = grp(g, -2.7, 0, -1.1);
    lh.add(put(cy(0.55, 0.95, 3.6, 14, 0xf5f5f0, { rough: 0.6 }), 0, 2.1, 0));
    add(lh, cy(0.76, 0.82, 0.55, 14, isVariant ? 0xd94b5f : 0xe8364d, { rough: 0.55 }), 0, 1.4, 0);
    add(lh, cy(0.64, 0.7, 0.5, 14, isVariant ? 0xd94b5f : 0xe8364d, { rough: 0.55 }), 0, 2.55, 0);
    add(lh, cy(0.92, 0.92, 0.18, 14, 0x37474f, { rough: 0.5 }), 0, 3.98, 0);
    add(lh, cy(0.62, 0.62, 0.62, 12, 0xbfe9ff, { basic: true, opacity: 0.85 }), 0, 4.4, 0);
    for (var r = 0; r < 6; r++) {
      var a = r / 6 * TAU;
      add(lh, put(cy(0.035, 0.035, 0.62, 5, 0x37474f), Math.cos(a) * 0.66, 4.4, Math.sin(a) * 0.66));
    }
    add(lh, put(cn(0.86, 0.72, 12, 0x2f6f8f, { rough: 0.6 }), 0, 5.06, 0));
    add(lh, put(sp(0.16, 8, 0xffd54a, { metal: 0.6 }), 0, 5.5, 0));
    var beam = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3.2, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff2a8, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
    beam.rotation.z = Math.PI / 2; put(beam, 2.0, 4.4, 0); lh.add(beam);
    // 등대 옆 작은 관리인 집 (지붕 색 차이 - 미세)
    var house = grp(g, -4.3, 0.3, 0.6);
    house.add(put(bx(1.5, 1.05, 1.2, 0xfef3e0, { rough: 0.8 }), 0, 0.55, 0));
    var hr = bx(1.15, 0.16, 1.4, isVariant ? 0x2f6f9f : 0x3f7fae, { rough: 0.7 }); hr.position.set(-0.36, 1.22, 0); hr.rotation.z = 0.62; house.add(hr);
    var hr2 = bx(1.15, 0.16, 1.4, isVariant ? 0x2f6f9f : 0x3f7fae, { rough: 0.7 }); hr2.position.set(0.36, 1.22, 0); hr2.rotation.z = -0.62; house.add(hr2);
    var hw = bx(0.42, 0.42, 0.08, 0xffe27a, { basic: true }); put(hw, 0, 0.62, 0.62); house.add(hw);
    house.add(put(bx(0.34, 0.7, 0.08, 0x7a5230, { rough: 0.8 }), 0.52, 0.35, 0.62));

    // 배 (선체 + 돛 + 돛대 + 깃발)
    var boat = grp(g, 2.7, 0.1, 0.8);
    var hull = bx(2.3, 0.5, 0.95, 0xb5563c, { rough: 0.7 }); put(hull, 0, 0.28, 0); boat.add(hull);
    var hull2 = bx(2.6, 0.2, 0.7, 0x8d3f2a, { rough: 0.7 }); put(hull2, 0, 0.08, 0); boat.add(hull2);
    add(boat, cy(0.07, 0.08, 2.3, 7, 0x7a5230, { rough: 0.85 }), 0, 1.6, 0);
    var sail = bx(1.3, 1.15, 0.05, 0xfffaf0, { rough: 0.8 }); put(sail, 0.42, 1.75, 0); sail.rotation.z = 0.06; boat.add(sail);
    var sailStripe = bx(1.3, 0.24, 0.07, isVariant ? 0xf0a040 : 0xe8683d, { basic: false, rough: 0.7 }); put(sailStripe, 0.42, 1.55, 0.01); sailStripe.rotation.z = 0.06; boat.add(sailStripe);
    var flag = bx(0.5, 0.28, 0.05, 0xe8365d, { basic: true }); put(flag, 0.28, 2.86, 0); flag.rotation.y = isVariant ? 0.9 : 0; boat.add(flag);

    // 부표 2개 (차이: 하나 없음) · 상자 · 통 · 갈매기 · 야자수 · 돛단배 깃대
    function buoy(x, z, col) {
      var t = grp(g, x, 0.06, z);
      t.add(put(cy(0.22, 0.3, 0.5, 10, col, { rough: 0.4, metal: 0.2 }), 0, 0.25, 0));
      t.add(put(cn(0.16, 0.42, 8, col, { rough: 0.4 }), 0, 0.68, 0));
      add(t, put(cy(0.035, 0.035, 0.5, 5, 0x37474f), 0, 1.05, 0));
      add(t, put(sp(0.11, 8, 0xffe27a, { basic: true }), 0, 1.34, 0));
      return t;
    }
    buoy(4.3, 2.2, 0xe8365d);
    if (!isVariant) buoy(1.6, 3.1, 0xffb020);   // 차이: 노란 부표 없음
    // 나무 상자 · 통
    add(g, put(bx(0.62, 0.62, 0.62, 0xc99a5b, { rough: 0.85 }), 0.15, 0.68, 1.7));
    add(g, put(bx(0.5, 0.5, 0.5, 0xb98a4b, { rough: 0.85 }), 0.72, 0.62, 2.0));
    add(g, put(cy(0.3, 0.34, 0.7, 10, 0x9c6b3f, { rough: 0.85 }), -0.5, 0.72, 1.9));
    // 갈매기들 (미세: 한 마리 방향/위치 다름)
    [[-0.4, 4.9, 1.2], [1.8, 5.3, -0.5], [4.0, 4.6, 0.8]].forEach(function (p, i) {
      var bird = grp(g, p[0] + (i === 1 && isVariant ? 0.5 : 0), p[1], p[2], 1);
      var w1 = bx(0.5, 0.06, 0.16, 0xffffff, { basic: true }); w1.rotation.z = 0.45; w1.position.x = -0.2; bird.add(w1);
      var w2 = bx(0.5, 0.06, 0.16, 0xffffff, { basic: true }); w2.rotation.z = -0.45; w2.position.x = 0.2; bird.add(w2);
    });
    // 야자수 (언덕 위)
    var palm = grp(g, -3.8, 0.35, -2.4, 1);
    palm.add(put(cy(0.1, 0.16, 2.3, 7, 0x9c7a4b, { rough: 0.85 }), 0, 1.15, 0));
    for (var l = 0; l < 5; l++) {
      var leaf = bx(1.5, 0.08, 0.32, 0x2e9e5a, { rough: 0.8 });
      leaf.position.set(Math.cos(l / 5 * TAU) * 0.65, 2.4, Math.sin(l / 5 * TAU) * 0.65);
      leaf.rotation.y = -l / 5 * TAU; leaf.rotation.z = -0.35; palm.add(leaf);
    }
    // 바위 · 꽃 · 구름
    rock(g, -1.4, 2.7, 0.8, 0x9aa5b1); rock(g, -4.8, 2.0, 0.9, 0x8d99ae); rock(g, 4.9, -1.4, 0.85, 0xa3b0bd);
    flower(g, -2.3, 2.2, 0xff5c8a, 0.95); flower(g, -3.1, 2.5, 0xffd166, 0.9); flower(g, -1.8, 3.0, 0xffffff, 0.85);
    cloud(g, -4.4, 5.9, -3.0, 0.85, 0xffffff); cloud(g, 1.0, 6.3, -3.2, 0.85, 0xffffff); cloud(g, 4.7, 5.5, -2.4, 0.7, 0xf4f9ff);
    // 작은 부두 등불 (미세: 등불 색)
    add(g, put(cy(0.06, 0.07, 1.6, 6, 0x37474f, { rough: 0.6 }), 2.0, 1.1, 0.35));
    var dockLamp = sp(0.2, 10, isVariant ? 0x9ff0ff : 0xffe27a, { basic: true }); put(dockLamp, 2.0, 1.98, 0.35); g.add(dockLamp);

    df([-2.7, 1.95, -1.1], 0.6, [lh.children[1], lh.children[2]]); // 등대 줄무늬 색 (미세)
    df([-4.3, 1.55, 0.6], 0.55, [house.children[1], house.children[2]]); // 집 지붕 색 (미세)
    df([1.6, 0.7, 3.1], 0.6, []);                         // 노란 부표 없음
    df([3.1, 1.75, 0.8], 0.5, [sailStripe]);              // 돛 줄무늬 색 (미세)
    df([2.05, 5.3, -0.5], 0.6, []);                       // 갈매기 위치 (미세)
    df([2.0, 2.0, 0.35], 0.5, [dockLamp]);                // 부두 등불 색 (미세)
    return { group: g, diffs: diffs };
  }

  /* ── 스테이지 3: 우주 · 행성 · 로켓 ─────────────── */
  function buildSpace(isVariant) {
    var g = new THREE.Group();
    var diffs = [];
    function df(pos, r, meshes) { var id = diffs.length; diffs.push({ id: id, pos: new THREE.Vector3(pos[0], pos[1], pos[2]), r: r }); (meshes || []).forEach(function (m) { if (m) m.userData.diffId = id; }); return id; }

    // 달 표면 + 크레이터
    var moon = add(g, cy(5.6, 5.2, 0.5, 26, 0xb9bfcc, { rough: 0.95 }), 0, -0.25, 0);
    [[-2.6, 1.8, 0.9], [2.4, 2.4, 0.7], [-3.6, -1.4, 0.65], [3.6, -1.0, 0.8], [0.2, 3.2, 0.55]].forEach(function (c) {
      var cr = new THREE.Mesh(K.cylGeo(c[2], c[2] * 0.86, 0.06, 14), K.mat(0x8f96a6, { rough: 0.95 }));
      put(cr, c[0], 0.02, c[1]); g.add(cr);
    });
    // 로켓 (본체 + 콘 + 창문 + 핀 + 줄무늬 + 추진 불꽃)
    var rocket = grp(g, -0.4, 0, 0.2);
    rocket.add(put(cy(0.62, 0.72, 2.9, 14, 0xf2f5fa, { rough: 0.35, metal: 0.35 }), 0, 2.0, 0));
    rocket.add(put(cn(0.72, 1.25, 14, 0xe8365d, { rough: 0.4, metal: 0.3 }), 0, 4.06, 0));
    add(rocket, cy(0.74, 0.76, 0.32, 14, isVariant ? 0x2f6fb8 : 0x3f7fd0, { rough: 0.4 }), 0, 2.0, 0);
    add(rocket, cy(0.66, 0.7, 0.2, 14, 0xffc83d, { rough: 0.4, metal: 0.3 }), 0, 1.0, 0);
    var porthole = sp(0.38, 14, isVariant ? 0xbff0ff : 0x7df3ff, { metal: 0.3, rough: 0.1, emissive: 0x1a5a7a, emi: 0.6 });
    porthole.scale.set(1, 1, 0.4); put(porthole, 0, 2.75, 0.58); rocket.add(porthole);
    add(rocket, put(sp(0.44, 12, 0xd7dde8, { metal: 0.6 }), 0, 2.75, 0.5)).scale.set(1, 1, 0.3);
    // 핀 3개 (미세: 핀 하나 각도 다름)
    [0, 1, 2].forEach(function (i) {
      var a = i / 3 * TAU + (i === 1 && isVariant ? 0.3 : 0);
      var fin = bx(0.2, 1.1, 0.9, 0xe8365d, { rough: 0.45, metal: 0.3 });
      fin.position.set(Math.cos(a) * 0.72, 0.75, Math.sin(a) * 0.72); fin.rotation.y = -a; rocket.add(fin);
    });
    add(rocket, put(cy(0.36, 0.42, 0.3, 12, 0x37474f, { rough: 0.5 }), 0, 0.5, 0));
    var noz = add(rocket, cn(0.36, 0.9, 10, 0xffa030, { basic: true, opacity: 0.92 }), 0, -0.15, 0);
    noz.rotation.x = Math.PI;

    // 행성 + 고리
    var planet = grp(g, 3.4, 3.5, -2.6, 1);
    planet.add(sp(1.15, 18, isVariant ? 0xf0a050 : 0xffb45c, { rough: 0.85 }));
    var ring = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.16, 8, 26), K.mat(isVariant ? 0xb39df0 : 0xd9c2ff, { rough: 0.7 }));
    ring.rotation.x = Math.PI / 2.3; ring.rotation.y = 0.3; planet.add(ring);
    planet.add(put(sp(0.3, 10, 0xe08a3c, { rough: 0.9 }), 0.45, 0.25, 0.95));
    planet.add(put(sp(0.22, 10, 0xd07a30, { rough: 0.9 }), -0.5, -0.3, 0.85));
    // 작은 위성 행성
    add(g, put(sp(0.42, 12, 0x8fa8e8, { rough: 0.8 }), -4.2, 4.6, -2.2));
    add(g, put(sp(0.2, 10, 0xd6defa, { rough: 0.8 }), -3.4, 5.2, -1.6));

    // 인공위성 (본체 + 태양전지판 + 안테나)
    var sat = grp(g, -3.2, 1.9, 1.2, 1);
    sat.add(put(bx(0.6, 0.45, 0.5, 0xcfd8e6, { metal: 0.6, rough: 0.3 }), 0, 0, 0));
    var panelL = bx(0.9, 0.06, 0.5, isVariant ? 0x2f5fd0 : 0x3f7fe8, { metal: 0.4, rough: 0.25 });
    panelL.position.set(-0.82, 0, 0); panelL.rotation.z = isVariant ? 0.22 : 0; sat.add(panelL);
    var panelR = bx(0.9, 0.06, 0.5, isVariant ? 0x2f5fd0 : 0x3f7fe8, { metal: 0.4, rough: 0.25 });
    panelR.position.set(0.82, 0, 0); panelR.rotation.z = isVariant ? -0.22 : 0; sat.add(panelR);
    sat.add(put(cy(0.025, 0.025, 0.5, 5, 0x9aa5b1), 0, 0.45, 0));
    sat.add(put(sp(0.08, 8, 0xffe27a, { basic: true }), 0, 0.72, 0));

    // UFO (접시 + 돔 + 불빛)
    var ufo = grp(g, 2.6, 1.6, 1.6, 1);
    var saucer = sp(0.78, 14, 0xb8c4d6, { metal: 0.6, rough: 0.25 }); saucer.scale.set(1, 0.32, 1); ufo.add(saucer);
    var dome = sp(0.34, 12, 0x9ff0ff, { basic: true, opacity: 0.8 }); put(dome, 0, 0.22, 0); ufo.add(dome);
    for (var ul = 0; ul < 5; ul++) {
      var ua = ul / 5 * TAU;
      add(ufo, put(sp(0.07, 6, 0xffe27a, { basic: true }), Math.cos(ua) * 0.62, -0.12, Math.sin(ua) * 0.62));
    }

    // 깃발 (미세: 방향 반전) · 크리스털 · 바위 · 별 · 유성
    var pole = grp(g, 2.3, 0, 0.6, 1);
    pole.add(put(cy(0.045, 0.055, 1.9, 6, 0xd7dde8, { metal: 0.6 }), 0, 0.95, 0));
    var flag = bx(0.68, 0.42, 0.05, 0x22e3ff, { basic: true });
    flag.position.set(isVariant ? -0.36 : 0.36, 1.62, 0); pole.add(flag);
    // 우주 크리스털
    [[-1.8, 0.8, 2.2, 0x7df3ff], [-2.3, 0.6, 2.4, 0xa78bfa], [0.7, 0.7, 2.6, 0x7df3ff], [-4.3, 0.5, 0.4, 0xa78bfa]].forEach(function (c, i) {
      var cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), K.mat(c[3], { metal: 0.3, rough: 0.15, emissive: 0x1a2a6a, emi: 0.5 }));
      put(cr, c[0], c[1] + 0.15, c[2]); cr.scale.set(0.8, 1.5, 0.8); g.add(cr);
    });
    rock(g, -4.6, 1.6, 0.8, 0x8f96a6); rock(g, 4.4, 0.9, 0.75, 0xa2a9b8); rock(g, 0.6, -2.0, 0.6, 0x8f96a6);
    // 별 (미세: 별 하나 없음)
    var stars = [];
    var starPos = [[-4.8, 6.0, -2.8], [-1.4, 6.4, -3.0], [1.2, 5.6, -3.2], [4.9, 6.2, -1.8], [-2.6, 5.0, -3.4], [0.4, 7.0, -2.4], [3.0, 6.8, -3.0], [-4.0, 3.6, -3.4]];
    starPos.forEach(function (p, i) {
      if (i === 4 && isVariant) return; // 미세 차이: 별 하나 빠짐
      var st = sp(0.1, 6, 0xfff3a8, { basic: true }); put(st, p[0], p[1], p[2]); g.add(st); stars.push(st);
    });
    // 운석 · 먼지 구름
    [[-3.0, 4.2, -0.8, 0.28], [4.6, 5.2, -1.2, 0.2], [1.8, 4.9, -1.6, 0.24], [-4.7, 2.6, 0.9, 0.18]].forEach(function (a) {
      var m = new THREE.Mesh(new THREE.DodecahedronGeometry(a[3], 0), K.mat(0x8a7f78, { rough: 0.9, flat: true }));
      put(m, a[0], a[1], a[2]); g.add(m);
    });

    df([-0.4, 2.75, 0.82], 0.55, [porthole]);             // 로켓 창문 색 (미세)
    df([2.3, 1.62, 0.6], 0.6, [flag]);                    // 깃발 방향 반전 (미세)
    df([3.4, 3.5, -2.6], 0.7, [planet.children[1], planet.children[0]]); // 행성 고리/색 (미세)
    df([-3.2, 1.9, 1.2], 0.55, [panelL, panelR]);         // 위성 패널 각도 (미세)
    df([-2.6, 5.0, -3.4], 0.55, []);                      // 별 하나 없음 (미세)
    df([-0.92, 0.8, 0.68], 0.55, []);                     // 로켓 핀 각도 (미세)
    return { group: g, diffs: diffs };
  }

  /* ── 스테이지 4: 성채 · 탑 · 깃발 ─────────────── */
  function buildCastle(isVariant) {
    var g = new THREE.Group();
    var diffs = [];
    function df(pos, r, meshes) { var id = diffs.length; diffs.push({ id: id, pos: new THREE.Vector3(pos[0], pos[1], pos[2]), r: r }); (meshes || []).forEach(function (m) { if (m) m.userData.diffId = id; }); return id; }

    // 언덕 + 해자(물) + 다리
    add(g, cy(6.0, 6.3, 0.5, 26, 0x5fbf5a, { rough: 0.95 }), 0, -0.25, 0);
    var moat = new THREE.Mesh(new THREE.RingGeometry(3.2, 4.6, 30), K.mat(0x4bb8e8, { metal: 0.2, rough: 0.15 }));
    moat.rotation.x = -Math.PI / 2; moat.position.y = 0.02; g.add(moat);
    for (var b = 0; b < 4; b++) add(g, put(bx(1.4, 0.14, 0.36, 0x9c7a4b, { rough: 0.85 }), 0, 0.35, 2.6 + b * 0.42));
    [[-0.7, 2.6], [0.7, 2.6], [-0.7, 3.9], [0.7, 3.9]].forEach(function (p) { add(g, put(cy(0.08, 0.1, 0.62, 6, 0x6b4f2c, { rough: 0.85 }), p[0], 0.31, p[1])); });

    // 중앙 성벽 + 총안(crenellation) + 성문
    var wall = grp(g, 0, 0, -0.6);
    wall.add(put(bx(4.4, 1.9, 1.0, 0xb9bfd0, { rough: 0.85 }), 0, 0.95, 0));
    wall.add(put(bx(4.6, 0.25, 1.15, 0x8f96a8, { rough: 0.85 }), 0, 0.12, 0));
    var crenels = [];
    for (var c = 0; c < 7; c++) {
      if (c === 5 && isVariant) continue; // 미세 차이: 총안 하나 빠짐
      var cr = bx(0.34, 0.34, 1.0, 0xb9bfd0, { rough: 0.85 }); put(cr, -1.98 + c * 0.66, 2.07, 0); wall.add(cr); crenels.push(cr);
    }
    // 성문 (아치형 느낌: 좌우 기둥 + 상단 + 문짝)
    add(wall, put(bx(0.34, 1.5, 1.1, 0x8f96a8, { rough: 0.85 }), -0.75, 0.78, 0.05));
    add(wall, put(bx(0.34, 1.5, 1.1, 0x8f96a8, { rough: 0.85 }), 0.75, 0.78, 0.05));
    add(wall, put(bx(1.84, 0.35, 1.1, 0x8f96a8, { rough: 0.85 }), 0, 1.62, 0.05));
    var gate = bx(1.3, 1.45, 0.14, isVariant ? 0x6a4a7a : 0x5b3a22, { rough: 0.8 }); put(gate, 0, 0.76, 0.08); wall.add(gate);
    add(wall, put(bx(0.08, 1.3, 0.1, 0x2f2a3a), 0, 0.76, 0.18));
    // 성문 양쪽 횃불 (미세: 불꽃 색)
    [-1.15, 1.15].forEach(function (x, i) {
      add(wall, put(cy(0.06, 0.07, 0.55, 6, 0x5b4636, { rough: 0.8 }), x, 1.35, 0.6));
      var fl = cn(0.14, 0.4, 8, (i === 0 && isVariant) ? 0xffe14a : 0xff9f1c, { basic: true }); put(fl, x, 1.78, 0.6); wall.add(fl);
    });

    // 왼쪽 탑 · 오른쪽 탑 (원통 + 총안 + 원뿔 지붕 + 깃발)
    function tower(x, z, h, roofCol) {
      var t = grp(g, x, 0, z);
      t.add(put(cy(0.8, 0.95, h, 14, 0xc8cedd, { rough: 0.82 }), 0, h / 2, 0));
      add(t, cy(0.92, 0.92, 0.22, 14, 0x9aa3b5, { rough: 0.82 }), 0, h, 0);
      for (var k = 0; k < 8; k++) {
        var a = k / 8 * TAU;
        add(t, put(bx(0.26, 0.3, 0.26, 0xc8cedd, { rough: 0.82 }), Math.cos(a) * 0.82, h + 0.25, Math.sin(a) * 0.82));
      }
      add(t, put(cn(1.08, 1.5, 12, roofCol, { rough: 0.7 }), 0, h + 1.1, 0));
      add(t, put(cy(0.045, 0.05, 1.0, 6, 0x5b4636), 0, h + 2.3, 0));
      t.userData.flagPos = [x, h + 2.55, z];
      return t;
    }
    var tL = tower(-2.6, -1.2, 3.0, 0x3f6fb8);
    var tR = tower(2.6, -1.2, 2.7, 0x3f6fb8);
    // 탑 깃발 (차이: 오른쪽 탑 깃발 없음)
    var flagL = bx(0.62, 0.4, 0.05, 0xe8365d, { basic: true }); put(flagL, -2.6 + 0.34, 5.62, -1.2); g.add(flagL);
    if (!isVariant) {
      var flagR = bx(0.62, 0.4, 0.05, 0xe8365d, { basic: true }); put(flagR, 2.6 + 0.34, 5.32, -1.2); g.add(flagR);
    }
    // 탑 창문 (미세: 왼쪽 탑 창 불빛 톤)
    var winT = bx(0.28, 0.48, 0.1, isVariant ? 0xffb85a : 0xffe27a, { basic: true }); put(winT, -2.6, 1.9, -0.44); g.add(winT);
    add(g, put(bx(0.32, 0.52, 0.1, 0x37474f, { rough: 0.6 }), 2.6, 1.8, -0.44));
    // 가운데 작은 깃대 + 깃발
    add(g, put(cy(0.045, 0.05, 1.5, 6, 0x5b4636), 0, 3.35, -0.6));
    var flagC = bx(0.6, 0.38, 0.05, 0xffc83d, { basic: true }); put(flagC, 0.32, 3.86, -0.6); g.add(flagC);

    // 마을 집 2채 (작은 지붕 색 미세 차이)
    function smallHouse(x, z, roofCol, rot) {
      var t = grp(g, x, 0, z, 1); t.rotation.y = rot || 0;
      t.add(put(bx(1.1, 0.85, 0.95, 0xf3e3c3, { rough: 0.85 }), 0, 0.45, 0));
      add(t, put(cn(0.92, 0.75, 4, roofCol, { rough: 0.75 }), 0, 1.2, 0)).rotation.y = Math.PI / 4;
      add(t, put(bx(0.26, 0.42, 0.06, 0xffe27a, { basic: true }), 0.22, 0.5, 0.49));
      return t;
    }
    smallHouse(3.9, 2.0, isVariant ? 0xb8452f : 0xa8452f, -0.3);
    smallHouse(-4.0, 1.6, 0x9a5a2f, 0.3);
    add(g, put(bx(0.3, 0.7, 0.3, 0x8d6e63, { rough: 0.9 }), -3.9, 1.55, 1.5));

    // 나무 · 소나무 · 바위 · 꽃 · 울타리 · 구름 · 새
    pineTree(g, -4.6, -2.0, 1.2, 0x2e8b57); pineTree(g, -3.6, -2.9, 0.95, 0x2a7f50); pineTree(g, 4.5, -2.4, 1.15, 0x2e8b57);
    pineTree(g, 4.9, 0.4, 0.9, 0x2a7f50); roundTree(g, -5.0, -0.4, 0.85, 0x4caf50);
    if (!isVariant) roundTree(g, -4.2, 3.1, 0.72, 0x53b45c);  // 차이: 작은 나무 한 그루 빠짐
    fence(g, 1.9, 3.6, 3, 0.7, 0.15, 0xd8c08a);
    rock(g, 3.4, 3.4, 0.85, 0x9aa5b1); rock(g, -2.4, 3.3, 0.7, 0x8d99ae);
    flower(g, 1.4, 3.0, 0xff5c8a, 0.9); flower(g, 2.2, 3.3, 0xffd166, 0.9); flower(g, -1.4, 3.2, 0xff5c8a, 0.9);
    flower(g, 3.8, 3.1, 0xffffff, 0.85); flower(g, -3.2, 2.7, 0xffd166, 0.85);
    cloud(g, -3.8, 5.8, -3.2, 0.85, 0xffffff); cloud(g, 1.6, 6.2, -3.4, 0.8, 0xf6f9ff); cloud(g, 4.8, 5.5, -2.6, 0.65, 0xffffff);
    [[-1.8, 5.0, 1.4], [1.2, 5.4, 0.8], [3.6, 4.9, 1.0]].forEach(function (p) {
      var bird = grp(g, p[0], p[1], p[2], 1);
      var w1 = bx(0.36, 0.05, 0.14, 0x38485a, { basic: true }); w1.rotation.z = 0.5; w1.position.x = -0.14; bird.add(w1);
      var w2 = bx(0.36, 0.05, 0.14, 0x38485a, { basic: true }); w2.rotation.z = -0.5; w2.position.x = 0.14; bird.add(w2);
    });

    df([0, 0.8, -0.5], 0.55, [gate]);                    // 성문 색
    df([2.94, 5.32, -1.2], 0.75, []);                    // 오른쪽 탑 깃발 없음
    df([-2.6, 1.9, -0.44], 0.5, [winT]);                 // 탑 창문 색 (미세)
    df([1.32, 2.07, -0.6], 0.5, []);                     // 총안 하나 빠짐 (미세)
    df([-4.2, 1.4, 3.1], 0.55, []);                      // 작은 나무 빠짐 (미세)
    df([-1.15, 1.78, 0.0], 0.5, []);                     // 횃불 색 (미세)
    return { group: g, diffs: diffs };
  }

  /* ── 스테이지 5: 겨울 눈마을 ─────────────────── */
  function buildSnow(isVariant) {
    var g = new THREE.Group();
    var diffs = [];
    function df(pos, r, meshes) { var id = diffs.length; diffs.push({ id: id, pos: new THREE.Vector3(pos[0], pos[1], pos[2]), r: r }); (meshes || []).forEach(function (m) { if (m) m.userData.diffId = id; }); return id; }

    // 눈밭 + 얼음 연못 + 눈더미
    add(g, cy(6.0, 6.3, 0.5, 28, 0xf2f7ff, { rough: 0.95 }), 0, -0.25, 0);
    var ice = new THREE.Mesh(K.cylGeo(1.4, 1.4, 0.08, 22), K.mat(0x9fe0ff, { metal: 0.2, rough: 0.1 }));
    put(ice, -2.7, 0.05, 2.0); g.add(ice);
    var ringIce = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.08, 6, 24), K.mat(0xd7f2ff, { basic: true })); ringIce.rotation.x = Math.PI / 2; put(ringIce, -2.7, 0.08, 2.0); g.add(ringIce);

    // 눈사람 (몸통 3단 + 모자 + 목도리 + 당근 코 + 단추 + 팔)
    var snowman = grp(g, 0.6, 0, 1.8);
    snowman.add(put(sp(0.72, 14, 0xffffff, { rough: 0.9 }), 0, 0.66, 0));
    snowman.add(put(sp(0.52, 14, 0xf9fbff, { rough: 0.9 }), 0, 1.45, 0));
    snowman.add(put(sp(0.38, 14, 0xffffff, { rough: 0.9 }), 0, 2.06, 0));
    var hat = grp(snowman, 0, 2.36, 0, 1); hat.rotation.z = isVariant ? 0.2 : 0;  // 미세: 모자 기울기
    hat.add(put(cy(0.4, 0.42, 0.06, 12, 0x1c2236, { rough: 0.6 }), 0, 0.02, 0));
    hat.add(put(cy(0.24, 0.28, 0.44, 12, 0x1c2236, { rough: 0.6 }), 0, 0.25, 0));
    var scarf = new THREE.Mesh(K.geo('spScarf', function () { return new THREE.TorusGeometry(0.4, 0.1, 6, 16); }), K.mat(isVariant ? 0xff8a3d : 0xe8365d, { rough: 0.7 }));  // 미세: 목도리 색
    scarf.rotation.x = Math.PI / 2; put(scarf, 0, 1.82, 0); snowman.add(scarf);
    var scarfTail = bx(0.18, 0.5, 0.1, isVariant ? 0xff8a3d : 0xe8365d, { rough: 0.7 }); put(scarfTail, 0.42, 1.58, 0.12); snowman.add(scarfTail);
    var nose = cn(0.1, 0.36, 8, 0xff8a1c, { rough: 0.5 }); nose.rotation.x = Math.PI / 2; put(nose, 0, 2.06, 0.42); snowman.add(nose);
    snowman.add(put(sp(0.055, 8, 0x1c2236), -0.14, 2.14, 0.33));
    snowman.add(put(sp(0.055, 8, 0x1c2236), 0.14, 2.14, 0.33));
    var buttons = [];
    [[0, 1.5, 0.48], [0, 1.25, 0.62], [0, 1.0, 0.7]].forEach(function (p, i) {
      if (i === 1 && isVariant) return; // 미세: 가운데 단추 하나 없음
      var bt = sp(0.07, 8, 0x2b3348, { basic: true }); put(bt, p[0], p[1], p[2]); snowman.add(bt); buttons.push(bt);
    });
    [[-0.72, 1.5, 0, 0.8], [0.72, 1.5, 0, -0.8]].forEach(function (a) {
      var arm = bx(0.9, 0.07, 0.07, 0x6b4a2c, { rough: 0.9 }); put(arm, a[0], a[1], a[2]); arm.rotation.z = a[3]; snowman.add(arm);
    });

    // 눈 덮인 집 2채 + 굴뚝 연기
    function snowHouse(x, z, rot, wallCol, roofCol) {
      var t = grp(g, x, 0, z, 1); t.rotation.y = rot || 0;
      t.add(put(bx(1.7, 1.25, 1.4, wallCol, { rough: 0.85 }), 0, 0.62, 0));
      var r1 = bx(1.15, 0.18, 1.7, roofCol, { rough: 0.75 }); r1.position.set(-0.42, 1.5, 0); r1.rotation.z = 0.68; t.add(r1);
      var r2 = bx(1.15, 0.18, 1.7, roofCol, { rough: 0.75 }); r2.position.set(0.42, 1.5, 0); r2.rotation.z = -0.68; t.add(r2);
      var snowCap = bx(1.2, 0.12, 1.76, 0xffffff, { rough: 1 }); snowCap.position.set(-0.44, 1.62, 0); snowCap.rotation.z = 0.68; t.add(snowCap);
      var snowCap2 = bx(1.2, 0.12, 1.76, 0xffffff, { rough: 1 }); snowCap2.position.set(0.44, 1.62, 0); snowCap2.rotation.z = -0.68; t.add(snowCap2);
      t.add(put(bx(0.3, 0.8, 0.3, 0x8d6e63, { rough: 0.9 }), 0.52, 1.55, -0.3));
      var w = bx(0.44, 0.44, 0.08, 0xffe27a, { basic: true }); put(w, -0.35, 0.72, 0.71); t.add(w);
      t.add(put(bx(0.4, 0.72, 0.08, 0x7a5230, { rough: 0.8 }), 0.38, 0.36, 0.71));
      return t;
    }
    snowHouse(-1.6, -1.6, 0.25, 0xe9e3d3, isVariant ? 0x9c3a2e : 0xa8452f);
    snowHouse(3.0, -1.4, -0.3, 0xf3e3c3, 0x2f6f9f);
    // 연기 2줄기 (미세: 한 줄기 빠짐)
    add(g, put(sp(0.22, 8, 0xe6ebf2, { rough: 1 }), -1.05, 2.75, -1.9));
    if (!isVariant) add(g, put(sp(0.17, 8, 0xe6ebf2, { rough: 1 }), -0.95, 3.2, -1.95)); // 차이: 연기 한 줄기 없음
    // 소나무 숲 (눈 덮인)
    [[-4.6, -1.8, 1.2], [-3.8, -2.8, 0.95], [4.8, -2.2, 1.15], [4.2, -2.9, 0.9], [-5.0, 0.6, 1.0], [5.0, 1.4, 0.9]].forEach(function (p, i) {
      if (i === 4 && isVariant) return; // 미세: 소나무 한 그루 없음
      var t = pineTree(g, p[0], p[1], p[2], 0x2a7f50);
      for (var k = 0; k < 3; k++) {
        var snowL = cn(0.86 - k * 0.21, 0.36, 10, 0xffffff, { rough: 1 });
        put(snowL, 0, (1.35 + k * 0.63) + 0.36, 0); t.add(snowL);
      }
    });
    // 눈사람 말고도 작은 눈 조각상? · 썰매 (색 미세 차이) · 선물 상자 · 가로등 · 얼음 위 펭귄 ·
    var sled = grp(g, 2.0, 0, 2.6);
    sled.add(put(bx(1.0, 0.12, 0.4, isVariant ? 0xd94b5f : 0xe8365d, { rough: 0.6 }), 0, 0.28, 0));
    sled.add(put(bx(0.08, 0.22, 0.5, 0x37474f, { rough: 0.6 }), -0.42, 0.18, 0));
    sled.add(put(bx(0.08, 0.22, 0.5, 0x37474f, { rough: 0.6 }), 0.42, 0.18, 0));
    add(g, put(bx(0.48, 0.42, 0.48, 0x22c55e, { rough: 0.6 }), 2.0, 0.55, 2.6));
    add(g, put(bx(0.06, 0.46, 0.5, 0xffe27a, { basic: true }), 2.0, 0.55, 2.6));
    add(g, put(bx(0.4, 0.36, 0.4, 0xe8365d, { rough: 0.6 }), 2.6, 0.48, 2.3));
    // 가로등 (미세: 등불 색)
    add(g, put(cy(0.07, 0.09, 1.9, 7, 0x37474f, { rough: 0.6 }), -0.8, 0.95, 3.4));
    var lamp = sp(0.24, 10, isVariant ? 0xffb15a : 0xffe27a, { basic: true }); put(lamp, -0.8, 2.0, 3.4); g.add(lamp);
    add(g, put(cn(0.32, 0.3, 8, 0x455a64, { rough: 0.6 }), -0.8, 2.28, 3.4));
    // 눈사람 옆 작은 눈더미 · 나무 울타리 · 눈송이 · 별
    [[-1.2, 0.6, 0.8], [3.9, 1.0, 0.7], [-4.0, 3.0, 0.75], [1.4, 3.4, 0.65]].forEach(function (m) {
      var sd = sp(m[2] * 0.55, 10, 0xffffff, { rough: 1 }); sd.scale.set(1.5, 0.5, 1.1); put(sd, m[0], 0.18, m[1]); g.add(sd);
    });
    fence(g, -2.6, 3.5, 4, 0.62, 0.1, 0x8d6e63);
    // 눈송이 (미세: 하나 없음)
    var snowflakes = [];
    [[-3.6, 3.8, 1.4], [-1.8, 4.6, 0.6], [0.4, 4.2, 1.2], [2.6, 4.7, 0.4], [4.4, 3.6, 1.0], [-0.4, 5.3, -0.4], [3.4, 5.2, -0.2], [-4.6, 4.4, 0.2]].forEach(function (p, i) {
      if (i === 5 && isVariant) return; // 미세: 눈송이 하나 없음
      var sf = sp(0.09, 6, 0xffffff, { basic: true }); put(sf, p[0], p[1], p[2]); g.add(sf); snowflakes.push(sf);
    });
    cloud(g, -4.4, 5.6, -3.0, 0.8, 0xf2f6ff); cloud(g, 2.2, 5.9, -3.2, 0.75, 0xf2f6ff);
    [[-1.4, 4.0, 1.8], [1.8, 4.4, 1.4]].forEach(function (p) {
      var bird = grp(g, p[0], p[1], p[2], 1);
      var w1 = bx(0.34, 0.05, 0.14, 0x38485a, { basic: true }); w1.rotation.z = 0.5; w1.position.x = -0.14; bird.add(w1);
      var w2 = bx(0.34, 0.05, 0.14, 0x38485a, { basic: true }); w2.rotation.z = -0.5; w2.position.x = 0.14; bird.add(w2);
    });

    df([0.6, 1.82, 1.8], 0.55, [scarf]);                 // 목도리 색 (미세)
    df([0.6, 1.25, 2.42], 0.5, []);                      // 단추 하나 없음 (미세)
    df([0.6, 2.5, 1.8], 0.5, []);                        // 모자 기울기 (미세)
    df([-1.6, 1.6, -1.4], 0.55, []);                     // 집 지붕 색 (미세)
    df([-0.95, 3.2, -1.95], 0.55, []);                   // 연기 한 줄기 없음 (미세)
    df([-5.0, 1.8, 0.6], 0.75, []);                      // 소나무 한 그루 없음
    return { group: g, diffs: diffs };
  }

  var STAGES = [
    { name: '숲속 오두막', build: buildForest, sky: 0xa9dcff, fog: 0xcfeaff, time: 70, cam: [0, 6.2, 12.4], look: [0, 1.5, 0] },
    { name: '항구와 등대', build: buildHarbor, sky: 0x8fd0f5, fog: 0xc4e6fa, time: 66, cam: [0, 6.0, 12.4], look: [0, 1.5, 0] },
    { name: '우주 기지', build: buildSpace, sky: 0x0a1030, fog: 0x0e1838, time: 62, cam: [0, 6.0, 12.6], look: [0, 1.8, 0] },
    { name: '성채와 깃발', build: buildCastle, sky: 0xffd9a8, fog: 0xffe6c4, time: 58, cam: [0, 6.2, 12.4], look: [0, 1.6, 0] },
    { name: '겨울 눈마을', build: buildSnow, sky: 0xb9d4f2, fog: 0xdbe9fa, time: 54, cam: [0, 6.0, 12.4], look: [0, 1.5, 0] }
  ];

  function ringTexture(color, fill) {
    var cv = document.createElement('canvas'); cv.width = 128; cv.height = 128;
    var g = cv.getContext('2d');
    g.clearRect(0, 0, 128, 128);
    if (fill) { g.fillStyle = fill; g.beginPath(); g.arc(64, 64, 58, 0, TAU); g.fill(); }
    g.strokeStyle = '#ffffff'; g.lineWidth = 16; g.beginPath(); g.arc(64, 64, 46, 0, TAU); g.stroke();
    g.strokeStyle = color; g.lineWidth = 9; g.beginPath(); g.arc(64, 64, 46, 0, TAU); g.stroke();
    var tex = new THREE.CanvasTexture(cv); tex.encoding = THREE.sRGBEncoding; return tex;
  }

  Arcade.register({
    id: 'spot',
    title: '틀린그림찾기',
    emoji: '🔍',
    theme: 'spot',
    tags: ['관찰', '두뇌'],
    desc: '좌우(모바일은 위아래)의 입체 디오라마 두 장면을 비교해 미묘하게 다른 곳 6곳을 찾아내는 입체 관찰 퍼즐!',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    controls: '두 장면을 좌우로 드래그해 함께 회전 · 다른 곳 6곳을 클릭/터치',
    mount: function (root) {
      if (!THREE || !K) {
        root.innerHTML = '<div class="doc"><h1>그래픽을 불러오지 못했어요</h1><p>페이지를 새로고침해 주세요.</p></div>';
        return null;
      }

      root.innerHTML =
        '<div class="game-shell sp3-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🔍 틀린그림찾기</h1>' +
              '<p class="sub">두 입체 장면에서 미묘하게 다른 곳 6곳을 찾아라!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">점수</span><span class="val" id="sp-score">0</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="sp-best">0</span></div>' +
              '<div class="pill"><span class="lbl">스테이지</span><span class="val" id="sp-stage">1</span></div>' +
              '<div class="pill"><span class="lbl">찾은 곳</span><span class="val" id="sp-found">0/6</span></div>' +
              '<div class="pill"><span class="lbl">하트</span><span class="val" id="sp-hearts">♥♥♥</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="sp3-root" id="sp3-root">' +
            '<div class="sp3-bar">' +
              '<div class="sp3-timer" role="progressbar" aria-label="남은 시간"><i id="sp3-timefill"></i></div>' +
              '<span class="sp3-time" id="sp3-time">1:10</span>' +
              '<button class="sp3-btn" type="button" id="sp3-hint">💡 힌트 <span id="sp3-hintn">3</span></button>' +
              '<button class="sp3-btn" type="button" id="sp3-again">🔄 다시</button>' +
            '</div>' +
            '<div class="sp3-wrap" id="sp3-wrap">' +
              '<canvas class="sp3-canvas" id="sp3-canvas" role="img" aria-label="틀린그림찾기 두 장면"></canvas>' +
              '<span class="sp3-tag" id="sp3-tag-a">원본</span>' +
              '<span class="sp3-tag" id="sp3-tag-b">다른 곳 찾기</span>' +
              '<div class="sp3-fb" id="sp3-fb" aria-live="polite"></div>' +
              '<div class="result-overlay" id="sp3-overlay" role="dialog" aria-label="게임 결과">' +
                '<h3 id="sp3-ovtitle">STAGE CLEAR!</h3>' +
                '<p id="sp3-ovsub"></p>' +
                '<div class="new-record" id="sp3-newrec" hidden>🏆 새 기록!</div>' +
                '<div class="big" id="sp3-ovscore">0</div>' +
                '<div class="ov-actions"><button class="btn primary" type="button" id="sp3-next">다음 스테이지 ▶</button></div>' +
              '</div>' +
            '</div>' +
            '<p class="sp3-hint">💡 드래그로 두 장면을 함께 살짝 돌려 보고, 다른 곳을 눌러 찾으세요. 틀리면 시간 −4초 · 하트 −1!</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var wrap = $('sp3-wrap'), canvas = $('sp3-canvas');
      var overlay = $('sp3-overlay'), ovTitle = $('sp3-ovtitle'), ovSub = $('sp3-ovsub'), ovScore = $('sp3-ovscore'), ovNewRec = $('sp3-newrec'), nextBtn = $('sp3-next');
      var scoreEl = $('sp-score'), bestEl = $('sp-best'), stageEl = $('sp-stage'), foundEl = $('sp-found'), heartsEl = $('sp-hearts');
      var timeEl = $('sp3-time'), timeFill = $('sp3-timefill'), fbEl = $('sp3-fb');
      var hintBtn = $('sp3-hint'), hintNEl = $('sp3-hintn'), againBtn = $('sp3-again');
      var tagA = $('sp3-tag-a'), tagB = $('sp3-tag-b');

      /* 2026-12-19: 두 화면을 감싸는 둥근 테두리 2개와 가운데 어두운 구분 띠 요소 */
      ensureGapStyle();
      var frameEls = [];
      for (var fi0 = 0; fi0 < 2; fi0++) {
        var fe0 = document.createElement('div');
        fe0.className = 'sp3-frame'; fe0.setAttribute('aria-hidden', 'true');
        wrap.appendChild(fe0); frameEls.push(fe0);
      }
      var gapBand = document.createElement('div');
      gapBand.className = 'sp3-gapband'; gapBand.setAttribute('aria-hidden', 'true');
      wrap.appendChild(gapBand);

      var storedBest = Number(Arcade.storage.get(BEST_KEY, 0)) || 0;
      var state = null;
      var keys = {};
      var destroyed = false, rafId = 0, lastTs = 0;
      var ac = new AbortController();

      var renderer = K.makeRenderer(canvas, { maxDpr: 1.6 });
      renderer.autoClear = false;
      renderer.setClearColor(0x080c24, 1);   // 2026-12-19: 두 화면 사이 구분 띠와 같은 어두운 바탕색
      var sceneA = new THREE.Scene(), sceneB = new THREE.Scene();
      var camA = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
      var camB = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
      var fxA = K.makeParticles(sceneA, { max: 160 }), fxB = K.makeParticles(sceneB, { max: 160 });
      var DONE_TEX = ringTexture('#22c55e', 'rgba(34,197,94,.18)');
      var HINT_TEX = ringTexture('#ffc83d', 'rgba(255,200,61,.18)');

      var built = { A: null, B: null };          // { group, diffs }
      var found = {};                            // diffId -> true
      var markers = { A: {}, B: {} };
      var markerAnims = [];
      var hint = { id: -1, t: 0, sprites: [] };
      var layout = { w: 0, h: 0, desktop: true, halves: [] };
      var camAng = 0, targetAng = 0;
      var dragging = false, dragMoved = false, dragStartX = 0, dragLastX = 0, dragStartY = 0;
      var pointerStart = null;

      /* ── 상태 ─────────────────────────────────── */
      function newState() {
        return {
          status: 'playing', stage: 1, score: 0, best: storedBest,
          foundCount: 0, hearts: 3, timeLeft: 70, timeMax: 70, hints: 3,
          time: 0, clearT: 0, bestStage: 1
        };
      }

      function setFb(msg, cls) {
        fbEl.textContent = msg;
        fbEl.className = 'sp3-fb' + (cls ? ' ' + cls : '');
      }

      function stageConf() { return STAGES[(state.stage - 1) % STAGES.length]; }

      /* ── 스테이지 구성 (원본 A + 다른 곳 B) ────── */
      function clearGroup(scene, obj) {
        if (!obj) return;
        scene.remove(obj);
        obj.traverse(function (o) {
          if (o.isMesh) {
            if (o.geometry && !o.geometry.__cached) { /* keep cached geos */ }
          }
        });
      }
      function buildStageScenes(stageIdx) {
        if (built.A) clearGroup(sceneA, built.A.group);
        if (built.B) clearGroup(sceneB, built.B.group);
        // 2026-12-19: 이전 스테이지에서 찾은 곳 표시(링)·힌트 링이 새 장면에 남지 않도록 정리
        ['A', 'B'].forEach(function (side) {
          var sc = side === 'A' ? sceneA : sceneB, st = markers[side];
          if (st) Object.keys(st).forEach(function (k) { var s = st[k]; if (s && s.parent) s.parent.remove(s); });
        });
        if (hint && hint.sprites) hint.sprites.forEach(function (s) { if (s && s.parent) s.parent.remove(s); });
        markers = { A: {}, B: {} }; markerAnims = [];
        hint = { id: -1, t: 0, sprites: [] };
        var conf = STAGES[(stageIdx - 1) % STAGES.length];
        var a = conf.build(false);
        var b = conf.build(true);
        built.A = a; built.B = b;
        sceneA.add(a.group); sceneB.add(b.group);
        sceneA.background = new THREE.Color(conf.sky);
        sceneB.background = new THREE.Color(conf.sky);
        sceneA.fog = new THREE.Fog(conf.fog, 18, 46);
        sceneB.fog = new THREE.Fog(conf.fog, 18, 46);
        if (!sceneA.children.some(function (o) { return o.isLight; })) {
          var hemiA = new THREE.HemisphereLight(0xffffff, 0x445566, 0.85); sceneA.add(hemiA);
          var sunA = new THREE.DirectionalLight(0xfff2d8, 1.05); sunA.position.set(-6, 12, 9); sceneA.add(sunA);
          var rimA = new THREE.DirectionalLight(0x9fd8ff, 0.35); rimA.position.set(7, 5, -8); sceneA.add(rimA);
          var hemiB = new THREE.HemisphereLight(0xffffff, 0x445566, 0.85); sceneB.add(hemiB);
          var sunB = new THREE.DirectionalLight(0xfff2d8, 1.05); sunB.position.set(-6, 12, 9); sceneB.add(sunB);
          var rimB = new THREE.DirectionalLight(0x9fd8ff, 0.35); rimB.position.set(7, 5, -8); sceneB.add(rimB);
        }
        camAng = targetAng = 0;
      }

      function startStage(n) {
        state.stage = n;
        state.foundCount = 0;
        found = {};
        state.hints = 3;
        state.timeLeft = state.timeMax = STAGES[(n - 1) % STAGES.length].time;
        state.status = 'playing';
        state.clearT = 0;
        overlay.classList.remove('show');
        buildStageScenes(n);
        updateHud();
        setFb('두 장면에서 다른 곳 ' + DIFF_COUNT + '곳을 찾아보세요!', 'info');
      }

      function restartGame() {
        var best = state ? Math.max(state.best, storedBest) : storedBest;
        state = newState();
        state.best = best;
        fxA.clear(); fxB.clear();
        startStage(1);
      }

      function gameOver(reason) {
        SND.play('gameover');
        state.status = 'over';
        var isNew = state.score > state.best;
        if (isNew) { state.best = state.score; storedBest = state.score; Arcade.storage.set(BEST_KEY, storedBest); }
        ovTitle.textContent = 'GAME OVER';
        ovSub.textContent = reason || ('스테이지 ' + state.stage + '에서 시간이 다 됐어요');
        ovScore.textContent = Arcade.fmtNumber(state.score) + '점';
        ovNewRec.hidden = !isNew;
        nextBtn.textContent = '다시 도전 ▶';
        nextBtn.setAttribute('data-act', 'retry');
        overlay.classList.add('show');
        updateHud();
      }

      function stageClear() {
        SND.play('clear');
        state.status = 'clear';
        state.clearT = 0;
        var bonus = 500 * state.stage + Math.round(state.timeLeft) * 10;
        state.score += bonus;
        var isNew = state.score > state.best;
        if (isNew) { state.best = state.score; storedBest = state.score; Arcade.storage.set(BEST_KEY, storedBest); }
        ovTitle.textContent = 'STAGE CLEAR!';
        ovSub.textContent = '스테이지 ' + state.stage + ' · 보너스 +' + Arcade.fmtNumber(bonus) + '점';
        ovScore.textContent = Arcade.fmtNumber(state.score) + '점';
        ovNewRec.hidden = !isNew;
        nextBtn.textContent = '다음 스테이지 ▶';
        nextBtn.setAttribute('data-act', 'next');
        overlay.classList.add('show');
        updateHud();
      }

      /* ── 마커 · 파티클 ─────────────────────────── */
      function addMarker(scene, store, diff, tex, scale) {
        var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
        sp.position.copy(diff.pos);
        sp.scale.setScalar(0.01);
        scene.add(sp);
        store[diff.id] = sp;
        return sp;
      }
      function showFoundMarkers(d) {
        ['A', 'B'].forEach(function (side) {
          var sc = side === 'A' ? sceneA : sceneB;
          if (markers[side][d.id]) return;
          var m = addMarker(sc, markers[side], d, DONE_TEX, 1);
          markerAnims.push({ sprite: m, t: 0, base: Math.max(1.1, d.r * 2.4) });
        });
        fxA.burst(d.pos.x, d.pos.y, d.pos.z, 0x22c55e, 14, 5, { spreadY: 0.8, spreadZ: 0.6, gravity: 1.5 });
        fxB.burst(d.pos.x, d.pos.y, d.pos.z, 0xffe27a, 14, 5, { spreadY: 0.8, spreadZ: 0.6, gravity: 1.5 });
      }

      function markFound(d) {
        if (found[d.id]) return;
        SND.play('correct');
        found[d.id] = true;
        state.foundCount++;
        state.score += 200;
        showFoundMarkers(d);
        if (hint.id === d.id) clearHint();
        setFb('정답! 다른 곳 ' + state.foundCount + '/' + DIFF_COUNT + ' · +200점', 'ok');
        updateHud();
        if (state.foundCount >= DIFF_COUNT) stageClear();
      }

      function wrongClick() {
        if (state.status !== 'playing') return;
        SND.play('wrong');
        state.timeLeft = Math.max(0, state.timeLeft - 4);
        state.hearts--;
        wrap.classList.remove('shake'); void wrap.offsetWidth; wrap.classList.add('shake');
        setFb('아니에요! 시간 −4초 · 하트 −1 (남은 하트 ' + Math.max(0, state.hearts) + '개)', 'bad');
        updateHud();
        if (state.hearts <= 0) { gameOver('하트를 모두 잃었어요!'); return; }
        if (state.timeLeft <= 0) gameOver('시간 초과!');
      }

      function clearHint() {
        hint.sprites.forEach(function (s) { if (s.parent) s.parent.remove(s); });
        hint = { id: -1, t: 0, sprites: [] };
      }
      function useHint() {
        if (state.status !== 'playing') return;
        if (state.hints <= 0) { setFb('힌트를 모두 썼어요.', 'bad'); SND.play('wrong'); return; }
        SND.play('pickup');
        var diffs = built.A.diffs;
        var pick = null;
        for (var i = 0; i < diffs.length; i++) { if (!found[i]) { pick = diffs[i]; break; } }
        if (!pick) return;
        clearHint();
        state.hints--;
        state.timeLeft = Math.max(0, state.timeLeft - 6);
        hint.id = pick.id; hint.t = 0;
        ['A', 'B'].forEach(function (side) {
          var sc = side === 'A' ? sceneA : sceneB;
          var s = addMarker(sc, {}, pick, HINT_TEX, 1);
          s.userData.hintSprite = true;
          hint.sprites.push(s);
        });
        setFb('힌트! 노란 원이 반짝이는 곳을 보세요. 시간 −6초', 'info');
        updateHud();
      }

      /* ── 레이아웃: 2026-12-19 — 세로로 훨씬 크게, 남는 공간 없이 화면을 채운다
         + 좌우(모바일 상하) 화면 사이 어두운 구분 띠(14~20px)와 화면별 둥근 테두리 ── */
      var PANE_PAD = 6;                         // 캔버스 가장자리 여백(테두리용)
      var PANE_GAP_MIN = 14, PANE_GAP_MAX = 20;
      function layoutNow() {
        var W = Math.max(200, wrap.clientWidth || 480);
        var desktop = window.innerWidth >= 680;
        var vh = window.innerHeight || 800;
        // 2026-12-19: 실제 캔버스 위쪽 여백(헤더·HUD·큰 화면 모드 차이)을 재서 남는 세로 공간을 가득 채운다
        var topOff = 0;
        try { topOff = wrap.getBoundingClientRect().top; } catch (e) { topOff = 0; }
        if (!topOff || topOff < 0) topOff = desktop ? 250 : 226;
        var availH = Math.max(240, vh - topOff - 16);
        var P = PANE_PAD;
        var GAP = Math.round(clamp(W * 0.017, PANE_GAP_MIN, PANE_GAP_MAX));
        var H;
        if (desktop) {
          var hwD0 = (W - P * 2 - GAP) / 2;
          // 반쪽 그림이 세로로 큼직한 비율(가로:세로 ≈ 1 : 1.2~1.5)이 되도록 높이를 키운다
          H = Math.round(clamp(Math.min(availH, hwD0 * 1.55), 320, 1100));
        } else {
          H = Math.round(clamp(Math.min(availH, W * 1.9), 340, 1100));
        }
        layout.w = W; layout.h = H; layout.desktop = desktop; layout.gap = GAP; layout.pad = P;
        renderer.setSize(W, H, false);
        canvas.style.width = '100%';
        canvas.style.height = H + 'px';
        if (desktop) {
          var hwD = (W - P * 2 - GAP) / 2;
          layout.halves = [
            { x: P, y: P, w: hwD, h: H - P * 2 },
            { x: P + hwD + GAP, y: P, w: hwD, h: H - P * 2 }
          ];
          tagA.style.left = (P + 8) + 'px'; tagA.style.top = (P + 6) + 'px';
          tagB.style.left = (P + hwD + GAP + 8) + 'px'; tagB.style.top = (P + 6) + 'px';
          gapBand.className = 'sp3-gapband';
          gapBand.style.left = (P + hwD) + 'px'; gapBand.style.top = P + 'px';
          gapBand.style.width = GAP + 'px'; gapBand.style.height = (H - P * 2) + 'px';
        } else {
          var hh = (H - P * 2 - GAP) / 2;
          layout.halves = [
            { x: P, y: P, w: W - P * 2, h: hh },
            { x: P, y: P + hh + GAP, w: W - P * 2, h: hh }
          ];
          tagA.style.left = (P + 8) + 'px'; tagA.style.top = (P + 6) + 'px';
          tagB.style.left = (P + 8) + 'px'; tagB.style.top = (P + hh + GAP + 6) + 'px';
          gapBand.className = 'sp3-gapband horiz';
          gapBand.style.left = P + 'px'; gapBand.style.top = (P + hh) + 'px';
          gapBand.style.width = (W - P * 2) + 'px'; gapBand.style.height = GAP + 'px';
        }
        for (var fi = 0; fi < 2; fi++) {
          var hf = layout.halves[fi], fe = frameEls[fi];
          fe.style.left = hf.x + 'px'; fe.style.top = hf.y + 'px';
          fe.style.width = hf.w + 'px'; fe.style.height = hf.h + 'px';
        }
        var hw = layout.halves[0].w, hh0 = layout.halves[0].h;
        [camA, camB].forEach(function (c) {
          c.aspect = hw / hh0; c.updateProjectionMatrix();
        });
      }

      /* ── 렌더 ─────────────────────────────────── */
      var BASE_ASPECT = 1.15;   // 예전 반쪽 비율 — 세로가 길어지면 그만큼 카메라를 뒤로 물린다
      function updateCameras() {
        var conf = STAGES[(state.stage - 1) % STAGES.length];
        var sway = Math.sin(state.time * 0.35) * 0.045;
        var ang = camAng + sway;
        var half0 = layout.halves[0];
        var hw = half0 ? half0.w : layout.w;
        var hh = half0 ? half0.h : layout.h;
        var aspect = hh > 0 ? hw / hh : 1;
        var fit = aspect < BASE_ASPECT ? clamp(Math.pow(BASE_ASPECT / aspect, 0.85), 1, 1.85) : 1;
        var r = conf.cam[2] * fit;
        var cx = Math.sin(ang) * r, cz = Math.cos(ang) * r;
        var cy = conf.cam[1] + (fit - 1) * 1.7;
        [ { c: camA, s: sceneA }, { c: camB, s: sceneB } ].forEach(function (o) {
          o.c.position.set(cx, cy, cz);
          o.c.lookAt(conf.look[0], conf.look[1], conf.look[2]);
        });
      }

      function renderFrame() {
        layoutNowIfNeeded();
        updateCameras();
        // 2026-12-19: 장면 배경(하늘색)이 마지막 렌더의 clearColor로 남아 있어, 구분 띠와 여백은 매 프레임 어두운 색으로 다시 칠한다
        renderer.setClearColor(0x080c24, 1);
        renderer.clear();
        renderer.setScissorTest(true);
        var hs = layout.halves;
        var pairs = [[camA, sceneA, hs[0]], [camB, sceneB, hs[1]]];
        for (var i = 0; i < 2; i++) {
          var cam = pairs[i][0], sc = pairs[i][1], hf = pairs[i][2];
          // WebGL scissor y는 아래에서부터
          var sy = layout.h - (hf.y + hf.h);
          renderer.setViewport(hf.x, sy, hf.w, hf.h);
          renderer.setScissor(hf.x, sy, hf.w, hf.h);
          renderer.clearDepth();
          renderer.render(sc, cam);
        }
        renderer.setScissorTest(false);
      }

      var layoutDirty = true;
      function layoutNowIfNeeded() { if (layoutDirty) { layoutNow(); layoutDirty = false; } }

      /* ── 클릭 판정 ─────────────────────────────── */
      var raycaster = new THREE.Raycaster();
      function findDiffIdOnRay(scene, cam, ndcX, ndcY) {
        raycaster.setFromCamera({ x: ndcX, y: ndcY }, cam);
        var hits = raycaster.intersectObjects(scene.children, true);
        for (var i = 0; i < hits.length; i++) {
          var o = hits[i].object;
          while (o) {
            if (o.userData && o.userData.diffId !== undefined && o.userData.diffId !== null) return o.userData.diffId;
            o = o.parent;
          }
        }
        return -1;
      }
      function nearestDiffByProjection(cam, half, px, py) {
        var diffs = built.A.diffs, best = -1, bestD = Infinity;
        for (var i = 0; i < diffs.length; i++) {
          if (found[i]) continue;
          var v = diffs[i].pos.clone().project(cam);
          if (v.z > 1) continue;
          var sx = (v.x * 0.5 + 0.5) * half.w;
          var sy = (-v.y * 0.5 + 0.5) * half.h;
          var d = Math.hypot(sx - px, sy - py);
          var th = Math.max(24, (diffs[i].r / 6.4) * half.w * 0.75 + 16);
          if (d < th && d < bestD) { bestD = d; best = i; }
        }
        return best;
      }
      function handlePointerClick(clientX, clientY) {
        if (state.status !== 'playing') return;
        var rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        var px = (clientX - rect.left) * (layout.w / rect.width);
        var py = (clientY - rect.top) * (layout.h / rect.height);
        // 2026-12-19: 두 화면 사이 구분 띠(간격)는 화면 밖으로 보고 클릭 무시 — 각 화면 사각형 안일 때만 판정
        var halfIdx = -1;
        for (var hi = 0; hi < 2; hi++) {
          var hf = layout.halves[hi];
          if (px >= hf.x && px <= hf.x + hf.w && py >= hf.y && py <= hf.y + hf.h) { halfIdx = hi; break; }
        }
        if (halfIdx < 0) return;
        var half = layout.halves[halfIdx];
        var cam = halfIdx === 0 ? camA : camB;
        var sc = halfIdx === 0 ? sceneA : sceneB;
        var lx = px - half.x, ly = py - half.y;
        var ndcX = (lx / half.w) * 2 - 1;
        var ndcY = -((ly / half.h) * 2 - 1);
        var id = findDiffIdOnRay(sc, cam, ndcX, ndcY);
        if (id >= 0 && found[id]) id = -1;   // 이미 찾은 곳을 지나는 클릭이면 미발견 후보를 다시 본다
        if (id < 0) id = nearestDiffByProjection(cam, half, lx, ly);
        if (id >= 0 && !found[id]) {
          markFound(built.A.diffs[id]);
        } else if (id >= 0 && found[id]) {
          setFb('이미 찾은 곳이에요!', 'info');
        } else {
          wrongClick();
        }
      }

      /* ── 입력 ─────────────────────────────────── */
      canvas.addEventListener('pointerdown', function (e) {
        if (e.button !== undefined && e.pointerType === 'mouse' && e.button !== 0) return;
        dragging = true; dragMoved = false;
        dragStartX = dragLastX = e.clientX; dragStartY = e.clientY;
        pointerStart = { x: e.clientX, y: e.clientY };
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      });
      canvas.addEventListener('pointermove', function (e) {
        if (!dragging) return;
        var dx = e.clientX - dragLastX;
        dragLastX = e.clientX;
        if (Math.abs(e.clientX - dragStartX) > 6 || Math.abs(e.clientY - dragStartY) > 6) dragMoved = true;
        if (dragMoved) {
          targetAng = clamp(targetAng - dx * 0.0045, -0.5, 0.5);
        }
      });
      canvas.addEventListener('pointerup', function (e) {
        if (!dragging) return;
        dragging = false;
        if (!dragMoved) handlePointerClick(e.clientX, e.clientY);
      });
      canvas.addEventListener('pointercancel', function () { dragging = false; });
      canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

      hintBtn.addEventListener('click', function () { useHint(); hintBtn.blur(); });
      againBtn.addEventListener('click', function () { restartGame(); againBtn.blur(); });
      nextBtn.addEventListener('click', function () {
        var act = nextBtn.getAttribute('data-act');
        if (act === 'retry') restartGame();
        else startStage(state.stage + 1);
        nextBtn.blur();
      });
      window.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && state.status === 'clear') { startStage(state.stage + 1); }
      }, { signal: ac.signal });
      if (Arcade.setEscGuard) Arcade.setEscGuard(function () { return !!(state && state.status === 'clear'); });

      var ro = new ResizeObserver(function () { layoutDirty = true; });
      ro.observe(wrap);
      window.addEventListener('resize', function () { layoutDirty = true; }, { signal: ac.signal });

      /* ── HUD ──────────────────────────────────── */
      function fmtTime(sec) {
        var s = Math.max(0, Math.ceil(sec));
        return Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60);
      }
      function updateHud() {
        scoreEl.textContent = Arcade.fmtNumber(state.score);
        bestEl.textContent = Arcade.fmtNumber(Math.max(storedBest, state.score));
        stageEl.textContent = String(state.stage);
        foundEl.textContent = state.foundCount + '/' + DIFF_COUNT;
        heartsEl.textContent = K.heartStr(Math.max(0, state.hearts));
        timeEl.textContent = fmtTime(state.timeLeft);
        timeFill.style.width = Math.max(0, Math.min(100, (state.timeLeft / state.timeMax) * 100)) + '%';
        timeFill.classList.toggle('warn', state.timeLeft <= state.timeMax * 0.35 && state.timeLeft > state.timeMax * 0.15);
        timeFill.classList.toggle('danger', state.timeLeft <= state.timeMax * 0.15);
        hintNEl.textContent = String(state.hints);
        hintBtn.disabled = state.hints <= 0 || state.status !== 'playing';
      }

      /* ── 프레임 ───────────────────────────────── */
      function frame(ts) {
        if (destroyed) return;
        var dt = Math.min(0.05, (ts - lastTs) / 1000 || 0);
        lastTs = ts;
        state.time += dt;
        camAng = K.lerp(camAng, targetAng, 0.12);

        if (state.status === 'playing') {
          state.timeLeft -= dt;
          if (state.timeLeft <= 0) { state.timeLeft = 0; gameOver('시간 초과!'); }
        }
        // 마커 팝 애니메이션
        for (var i = markerAnims.length - 1; i >= 0; i--) {
          var ma = markerAnims[i];
          ma.t += dt;
          var k = Math.min(1, ma.t / 0.28);
          var s = ma.base * (0.35 + 0.65 * (1 - Math.pow(1 - k, 3))) * (1 + 0.12 * Math.sin(k * Math.PI));
          ma.sprite.scale.setScalar(s);
          if (k >= 1) { ma.sprite.scale.setScalar(ma.base); markerAnims.splice(i, 1); }
        }
        // 힌트 반짝
        if (hint.id >= 0) {
          hint.t += dt;
          var pulse = 0.7 + 0.3 * Math.sin(hint.t * 10);
          hint.sprites.forEach(function (s) {
            var d = built.A.diffs[hint.id];
            s.scale.setScalar(Math.max(1.1, d.r * 2.6) * pulse);
            s.material.opacity = hint.t > 2.4 ? Math.max(0, 1 - (hint.t - 2.4) / 0.5) : 1;
          });
          if (hint.t > 2.9) clearHint();
        }
        // 힌트 링은 빛나게 회전하지 않음(스프라이트), 파티클 업데이트
        fxA.update(dt); fxB.update(dt);
        updateHud();
        renderFrame();
        rafId = window.requestAnimationFrame(frame);
      }

      state = newState();
      startStage(1);
      layoutNow(); layoutDirty = false;
      rafId = window.requestAnimationFrame(function (ts) { lastTs = ts; frame(ts); });

      return {
        destroy: function () {
          destroyed = true;
          if (Arcade.setEscGuard) Arcade.setEscGuard(null);
          if (rafId) window.cancelAnimationFrame(rafId);
          try { ro.disconnect(); } catch (e) {}
          try { ac.abort(); } catch (e) {}
          renderer.dispose();
        }
      };
    }
  });
})();
