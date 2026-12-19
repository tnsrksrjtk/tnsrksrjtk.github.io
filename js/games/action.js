/* 동구 아케이드 — 게임 9: 동구 닌자 액션 (완전 횡스크롤 액션 · Three.js)
   · 옆에서 보는 완전 횡스크롤 시점 · 다층 패럴랙스 배경(달·구름·산·성곽·대나무숲·등불·벚꽃잎)
   · 관절이 살아있는 닌자와 다양한 적 · 적 표창을 베기로 튕겨내는 패링 · 플레이어 표창 던지기 */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var THREE = window.THREE;
  var K = window.Kit3D;

  var BEST_KEY = 'best_action';
  var ASPECT = 16 / 9;
  var TAU = Math.PI * 2;
  var ATTACK_T = 0.36;
  var ATTACK_ACTIVE = 0.22;
  var JUMP_SPIN_T = 0.5;   // 2단 점프 공중 한 바퀴 회전 연출 시간

  // 베기 판정 구간: 준비동작(0.10)이 끝나고 칼날이 내려오기 시작할 때부터(0.68)까지
  function isSlashActive(h) {
    if (h.attackT <= 0) return false;
    var p = 1 - h.attackT / ATTACK_T;
    return p >= 0.10 && p <= 0.68;
  }
  // 키프레임 보간 (0→1 진행률에 따라 값 부드럽게)
  function kf(t, pts) {
    if (t <= pts[0][0]) return pts[0][1];
    for (var i = 0; i < pts.length - 1; i++) {
      if (t <= pts[i + 1][0]) {
        var u = (t - pts[i][0]) / (pts[i + 1][0] - pts[i][0]);
        u = u * u * (3 - 2 * u);
        return lerp(pts[i][1], pts[i + 1][1], u);
      }
    }
    return pts[pts.length - 1][1];
  }
  // 내려베기 자세 키프레임: 어깨(rotation.z) · 팔꿈치(rotation.z) · 칼날 전체 각도(beta)
  // beta: 칼끝 방향 = (-sinβ, cosβ) → 양수면 뒤로 젖힘, 음수면 앞으로 숙임
  var ATK_SH = [[0, 0.45], [0.10, 2.05], [0.22, 1.45], [0.36, 0.85], [0.55, 0.80], [0.80, 0.55], [1.0, 0.45]];
  var ATK_EL = [[0, 0.50], [0.10, 0.35], [0.22, 0.20], [0.36, 0.20], [0.55, 0.30], [0.80, 0.45], [1.0, 0.50]];
  var ATK_BETA = [[0, -0.55], [0.10, 0.95], [0.22, -0.55], [0.36, -2.10], [0.55, -2.30], [0.80, -1.20], [1.0, -0.55]];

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

  var geo = K.geo, boxGeo = K.boxGeo, mat = K.mat;

  /* ── 스테이지 테마 (스테이지마다 색감 변화) ─────── */
  var THEMES = [
    {
      name: '달빛 성곽', sky: [[0, '#070b24'], [0.4, '#152557'], [0.75, '#2f4d94'], [1, '#6b93cf']],
      moonC: '#fdf4cf', moonGlow: 'rgba(255,244,200,.85)', moonR: 6.4, star: true,
      far: 0x16244e, mid: 0x233863, wall: 0x141d42, wall2: 0x1a2650, roof: 0x283468, roofEdge: 0x7d8fd8,
      bamboo: 0x1f4a52, bambooLeaf: 0x2a6b6a, treeTrunk: 0x2a2638, accent: 0x7df3ff, lantern: 0xffb15a,
      petal: 0xc8e1ff, petalDrift: 0.4, grass: 0x1b3d4a, ground: 0x24364e, groundEdge: 0x7df3ff,
      fog: 0x0a1230, window: 0xffd98a
    },
    {
      name: '노을 진홍 성곽', sky: [[0, '#1b0a2e'], [0.35, '#6a1c4a'], [0.65, '#d2453c'], [0.85, '#ff9a4a'], [1, '#ffe0a0']],
      moonC: '#ffd27a', moonGlow: 'rgba(255,150,70,.9)', moonR: 6.8, star: false,
      far: 0x4a1c3e, mid: 0x6f2a48, wall: 0x2c1632, wall2: 0x3a1c3c, roof: 0x4a2244, roofEdge: 0xffb46a,
      bamboo: 0x5a2a3a, bambooLeaf: 0xd0605a, treeTrunk: 0x3a2028, accent: 0xffb15a, lantern: 0xff7a4a,
      petal: 0xffaabe, petalDrift: 1.4, grass: 0x5a2a3c, ground: 0x4a2a3c, groundEdge: 0xffb15a,
      fog: 0x2a1030, window: 0xffd98a
    },
    {
      name: '새벽 안개 대나무숲', sky: [[0, '#0e3350'], [0.4, '#2f7c9e'], [0.75, '#8fd0c8'], [1, '#ffe7b0']],
      moonC: '#fff7dc', moonGlow: 'rgba(255,240,190,.75)', moonR: 5.4, star: false,
      far: 0x1f4a5e, mid: 0x2e6a6a, wall: 0x1e3a4a, wall2: 0x27495a, roof: 0x2c5560, roofEdge: 0xa8f0d8,
      bamboo: 0x2a7a5a, bambooLeaf: 0x4fbf7a, treeTrunk: 0x3a3a2a, accent: 0xa8ffe0, lantern: 0xffe27a,
      petal: 0xffe196, petalDrift: 1.0, grass: 0x24604e, ground: 0x2a5248, groundEdge: 0xa8ffe0,
      fog: 0x143a48, window: 0xffe9a8
    }
  ];

  /* ── 캐릭터 빌더 ──────────────────────────────── */
  function makeHero() {
    var g = new THREE.Group();
    var skin = mat(0xf3c99b, { rough: 0.8 });
    var suit = mat(0x1c2752, { rough: 0.62 });
    var suit2 = mat(0x2f4590, { rough: 0.58 });
    var suit3 = mat(0x121a3a, { rough: 0.65 });
    var red = mat(0xe8365d, { rough: 0.68 });
    var gold = mat(0xffc83d, { metal: 0.6, rough: 0.32, emissive: 0x4a3300, emi: 0.4 });
    var steel = mat(0xdff6ff, { metal: 0.88, rough: 0.14, emissive: 0x2a6a8a, emi: 0.5 });
    var edgeM = mat(0xffffff, { basic: true });
    var hairM = mat(0x161b30, { rough: 0.8 });

    // 발밑 그림자
    var shadow = new THREE.Mesh(K.geo('acSh', function () { var c = new THREE.CircleGeometry(1, 16); c.rotateX(-Math.PI / 2); return c; }),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }));
    shadow.scale.set(0.55, 1, 0.28);
    shadow.position.y = 0.02;
    g.add(shadow);

    var hips = new THREE.Group(); hips.position.y = 0.98; g.add(hips);

    // 몸통 (옆모습: x가 앞뒤 두께, z가 좌우 폭)
    var torso = new THREE.Mesh(boxGeo(0.32, 0.56, 0.44), suit);
    torso.position.y = 0.3; hips.add(torso);
    var chest = new THREE.Mesh(boxGeo(0.36, 0.24, 0.48), suit2);
    chest.position.set(0.02, 0.44, 0); hips.add(chest);
    var goldTrim = new THREE.Mesh(boxGeo(0.38, 0.07, 0.5), gold);
    goldTrim.position.set(0.02, 0.56, 0); hips.add(goldTrim);
    var belt = new THREE.Mesh(boxGeo(0.36, 0.1, 0.48), suit3);
    belt.position.y = 0.04; hips.add(belt);
    var beltKnot = new THREE.Mesh(boxGeo(0.16, 0.14, 0.14), red);
    beltKnot.position.set(-0.18, 0.04, 0.1); hips.add(beltKnot);
    // 등에 멘 칼집
    var sheath = new THREE.Mesh(boxGeo(0.1, 0.95, 0.1), suit3);
    sheath.position.set(-0.24, 0.36, -0.12);
    sheath.rotation.z = 0.62;
    hips.add(sheath);
    var sheathCap = new THREE.Mesh(boxGeo(0.13, 0.1, 0.13), gold);
    sheathCap.position.set(-0.52, 0.68, -0.12); sheathCap.rotation.z = 0.62; hips.add(sheathCap);

    // 머리 (옆모습)
    var head = new THREE.Group(); head.position.set(0, 0.82, 0); hips.add(head);
    var face = new THREE.Mesh(K.sphereGeo(0.24, 14), skin);
    face.scale.set(1, 1.02, 0.95); head.add(face);
    var hair = new THREE.Mesh(K.sphereGeo(0.255, 12), hairM);
    hair.scale.set(1.02, 0.86, 1.0); hair.position.set(-0.03, 0.08, 0); head.add(hair);
    var hairTie = new THREE.Mesh(K.coneGeo(0.09, 0.32, 6), hairM);
    hairTie.rotation.z = Math.PI / 2 + 0.5; hairTie.position.set(-0.26, 0.06, 0); head.add(hairTie);
    // 머리띠 + 뒤로 날리는 끈
    var band = new THREE.Mesh(boxGeo(0.5, 0.085, 0.52), red);
    band.position.set(0, 0.13, 0); head.add(band);
    var ribbonG = new THREE.Group(); ribbonG.position.set(-0.22, 0.12, 0.05); head.add(ribbonG);
    var ribbon1 = new THREE.Mesh(boxGeo(0.42, 0.08, 0.06), red); ribbon1.position.x = -0.2; ribbonG.add(ribbon1);
    var ribbon2 = new THREE.Mesh(boxGeo(0.4, 0.07, 0.055), mat(0xb91f45, { rough: 0.7 })); ribbon2.position.set(-0.54, -0.06, 0); ribbonG.add(ribbon2);
    var ribbon3 = new THREE.Mesh(boxGeo(0.32, 0.06, 0.05), mat(0x8f1636, { rough: 0.7 })); ribbon3.position.set(-0.82, 0.02, 0); ribbonG.add(ribbon3);
    // 눈 (앞쪽 +x)
    var eyeW = new THREE.Mesh(boxGeo(0.05, 0.07, 0.1), mat(0xffffff, { basic: true })); eyeW.position.set(0.215, 0.03, 0.13); head.add(eyeW);
    var eyeB = new THREE.Mesh(boxGeo(0.05, 0.075, 0.055), mat(0x101426, { basic: true })); eyeB.position.set(0.235, 0.03, 0.13); head.add(eyeB);
    var brow = new THREE.Mesh(boxGeo(0.05, 0.035, 0.14), hairM); brow.position.set(0.22, 0.11, 0.12); head.add(brow);
    // 얼굴 가면 (닌자 복면)
    var mask = new THREE.Mesh(boxGeo(0.2, 0.16, 0.46), suit); mask.position.set(0.14, -0.1, 0); head.add(mask);
    var maskStripe = new THREE.Mesh(boxGeo(0.02, 0.05, 0.47), mat(0x7df3ff, { basic: true })); maskStripe.position.set(0.245, -0.1, 0); head.add(maskStripe);

    // 팔: 어깨 → 팔꿈치 → 손
    function arm(side) {
      var sh = new THREE.Group(); sh.position.set(0, 0.5, 0.29 * side); hips.add(sh);
      var pad = new THREE.Mesh(boxGeo(0.2, 0.16, 0.2), suit2); pad.position.y = 0.02; sh.add(pad);
      var up = new THREE.Mesh(boxGeo(0.15, 0.32, 0.15), suit); up.position.y = -0.16; sh.add(up);
      var el = new THREE.Group(); el.position.y = -0.32; sh.add(el);
      var lo = new THREE.Mesh(boxGeo(0.13, 0.3, 0.13), suit2); lo.position.y = -0.15; el.add(lo);
      var wrap = new THREE.Mesh(boxGeo(0.145, 0.08, 0.145), mat(0xd9c8a8, { rough: 0.85 })); wrap.position.y = -0.25; el.add(wrap);
      var hand = new THREE.Mesh(K.sphereGeo(0.09, 8), skin); hand.position.y = -0.34; el.add(hand);
      return { sh: sh, el: el, hand: hand };
    }
    var armL = arm(-1), armR = arm(1);

    // 오른손 카타나 — 옆에서 봐도 반짝이는 은백색 칼날이 크게 보이도록 XY 평면(화면과 나란한 면)으로 제작
    var sword = new THREE.Group(); sword.position.y = -0.34; armR.el.add(sword);
    var grip = new THREE.Mesh(boxGeo(0.1, 0.3, 0.1), mat(0x2a1c14, { rough: 0.8 })); grip.position.y = -0.02; sword.add(grip);
    var gripWrap = new THREE.Mesh(boxGeo(0.125, 0.2, 0.125), mat(0xd9a83a, { rough: 0.5 })); gripWrap.position.y = -0.02; sword.add(gripWrap);
    var pommel = new THREE.Mesh(boxGeo(0.16, 0.08, 0.16), gold); pommel.position.y = -0.2; sword.add(pommel);
    var guard = new THREE.Mesh(boxGeo(0.46, 0.085, 0.16), gold); guard.position.y = 0.14; sword.add(guard);
    var bladeG = new THREE.Group(); bladeG.position.y = 0.18; sword.add(bladeG);
    var bladeMain = new THREE.Mesh(boxGeo(0.3, 1.62, 0.07), mat(0xeaf7ff, { basic: true })); bladeMain.position.y = 0.8; bladeG.add(bladeMain);
    var bladeEdge = new THREE.Mesh(boxGeo(0.11, 1.62, 0.08), mat(0xffffff, { basic: true })); bladeEdge.position.set(0.11, 0.8, 0); bladeG.add(bladeEdge);
    var bladeSpine = new THREE.Mesh(boxGeo(0.07, 1.62, 0.085), mat(0x7fc9ee, { basic: true })); bladeSpine.position.set(-0.125, 0.8, 0); bladeG.add(bladeSpine);
    var bladeFuller = new THREE.Mesh(boxGeo(0.035, 1.36, 0.075), mat(0xa9dbf5, { basic: true })); bladeFuller.position.set(-0.03, 0.8, 0); bladeG.add(bladeFuller);
    var bladeTip = new THREE.Mesh(K.geo('acBladeTip', function () { return new THREE.ConeGeometry(0.22, 0.46, 4); }), mat(0xffffff, { basic: true }));
    bladeTip.rotation.y = Math.PI / 4; bladeTip.scale.set(1, 1, 0.3); bladeTip.position.y = 1.62 + 0.21; bladeG.add(bladeTip);
    var swordGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: K.glowTexture('rgba(150,235,255,.95)'), color: 0xbdf4ff, transparent: true,
      opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    swordGlow.scale.set(1.9, 3.0, 1); swordGlow.position.y = 1.05; sword.add(swordGlow);
    var swordSpark = new THREE.Sprite(new THREE.SpriteMaterial({
      map: K.glowTexture('rgba(255,255,255,.98)'), color: 0xffffff, transparent: true,
      opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    swordSpark.scale.set(0.62, 0.62, 1); swordSpark.position.set(0.1, 1.84, 0.06); bladeG.add(swordSpark);

    // 왼손 표창 — 손에 쥔 것도 진짜 수리검 모양
    var star = makeShurikenMesh(0x7df3ff);
    star.scale.setScalar(0.3);
    star.position.set(0, -0.36, 0);
    armL.el.add(star);

    // 다리: 엉덩이 → 무릎 → 발
    function leg(side) {
      var hp = new THREE.Group(); hp.position.set(0, -0.02, 0.13 * side); hips.add(hp);
      var th = new THREE.Mesh(boxGeo(0.2, 0.42, 0.2), suit); th.position.y = -0.21; hp.add(th);
      var kn = new THREE.Group(); kn.position.y = -0.42; hp.add(kn);
      var sh = new THREE.Mesh(boxGeo(0.17, 0.4, 0.17), suit2); sh.position.y = -0.2; kn.add(sh);
      var wrap = new THREE.Mesh(boxGeo(0.185, 0.1, 0.185), mat(0xd9c8a8, { rough: 0.85 })); wrap.position.y = -0.32; kn.add(wrap);
      var foot = new THREE.Mesh(boxGeo(0.36, 0.11, 0.2), suit3); foot.position.set(0.07, -0.44, 0); kn.add(foot);
      var sandal = new THREE.Mesh(boxGeo(0.38, 0.04, 0.21), gold); sandal.position.set(0.07, -0.49, 0); kn.add(sandal);
      return { hp: hp, kn: kn };
    }
    var legL = leg(-1), legR = leg(1);

    // 목도리(스카프) — 뒤로 펄럭임
    var scarf = new THREE.Group(); scarf.position.set(-0.14, 0.72, 0.05); hips.add(scarf);
    var scarf0 = new THREE.Mesh(boxGeo(0.2, 0.14, 0.42), red); scarf0.position.x = 0.02; scarf.add(scarf0);
    var scarf1 = new THREE.Mesh(boxGeo(0.42, 0.1, 0.3), red); scarf1.position.x = -0.26; scarf.add(scarf1);
    var scarf2 = new THREE.Mesh(boxGeo(0.4, 0.09, 0.26), mat(0xc41f45, { rough: 0.7 })); scarf2.position.x = -0.62; scarf.add(scarf2);
    var scarf3 = new THREE.Mesh(boxGeo(0.32, 0.08, 0.2), mat(0x9a1634, { rough: 0.7 })); scarf3.position.x = -0.94; scarf.add(scarf3);

    g.userData = {
      hips: hips, head: head, armL: armL, armR: armR, legL: legL, legR: legR,
      scarf: scarf, sword: sword, blade: bladeMain, star: star, ribbon: ribbonG, shadow: shadow,
      swordGlow: swordGlow, swordSpark: swordSpark
    };
    return g;
  }

  function makeGrunt(kind) {
    // kind: 'grunt' | 'brute' | 'thrower' | 'para'
    var g = new THREE.Group();
    var ud = {};
    var isPara = kind === 'para';
    var s = kind === 'brute' ? 1.32 : (kind === 'thrower' ? 0.92 : 1.0);
    var main = new THREE.Group(); main.scale.setScalar(s); g.add(main);

    var shadow = new THREE.Mesh(K.geo('acSh', function () { var c = new THREE.CircleGeometry(1, 16); c.rotateX(-Math.PI / 2); return c; }),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }));
    shadow.scale.set(0.6 * s, 1, 0.3 * s); shadow.position.y = 0.02; g.add(shadow);

    var bodyC = kind === 'brute' ? 0xb23044 : kind === 'thrower' ? 0x5a44b4 : isPara ? 0x3f8a5a : 0x7a4f2c;
    var armorC = kind === 'brute' ? 0x474762 : kind === 'thrower' ? 0x3a2f7a : isPara ? 0x234a3a : 0x56648a;
    var skinC = kind === 'brute' ? 0xe4b686 : 0xd6a674;
    var suit = mat(bodyC, { rough: 0.68 });
    var armor = mat(armorC, { rough: 0.5, metal: kind === 'brute' ? 0.4 : 0.1 });
    var skin = mat(skinC, { rough: 0.85 });
    var cloth = mat(kind === 'thrower' ? 0x2a2060 : isPara ? 0x1e3a30 : 0x3a2c44, { rough: 0.8 });

    // 적이 어두운 배경·바닥에 묻히지 않도록 몸 뒤에 밝은 후광
    var auraC = kind === 'brute' ? 0xff5a4a : kind === 'thrower' ? 0xb48cff : isPara ? 0x8dffb0 : 0xffb060;
    var aura = new THREE.Sprite(new THREE.SpriteMaterial({
      map: K.glowTexture(kind === 'brute' ? 'rgba(255,110,90,.9)' : kind === 'thrower' ? 'rgba(190,150,255,.9)' : isPara ? 'rgba(130,255,170,.9)' : 'rgba(255,180,100,.9)'),
      color: auraC, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    aura.scale.set(2.7 * s, 3.1 * s, 1); aura.position.y = 1.1 * s; g.add(aura);
    ud.aura = aura;

    var hips = new THREE.Group(); hips.position.y = 0.92; main.add(hips);
    var torso = new THREE.Mesh(boxGeo(0.36, 0.62, kind === 'brute' ? 0.62 : 0.48), suit);
    torso.position.y = 0.3; hips.add(torso);
    if (kind === 'brute') {
      var plate = new THREE.Mesh(boxGeo(0.4, 0.4, 0.66), armor); plate.position.y = 0.42; hips.add(plate);
      var spike1 = new THREE.Mesh(K.coneGeo(0.09, 0.28, 5), mat(0xd9c27a, { metal: 0.6, rough: 0.3 }));
      spike1.position.set(-0.26, 0.5, 0.28); spike1.rotation.z = 1.1; hips.add(spike1);
      var spike2 = spike1.clone(); spike2.position.z = -0.28; hips.add(spike2);
    }
    var belt = new THREE.Mesh(boxGeo(0.4, 0.12, kind === 'brute' ? 0.66 : 0.52), armor); belt.position.y = 0.02; hips.add(belt);

    // 머리
    var head = new THREE.Group(); head.position.y = 0.78; hips.add(head);
    var face = new THREE.Mesh(K.sphereGeo(0.235, 12), skin); head.add(face);
    if (kind === 'thrower') {
      var hood = new THREE.Mesh(K.sphereGeo(0.28, 12), cloth); hood.scale.set(1.02, 1.02, 1.02); hood.position.set(-0.03, 0.05, 0); head.add(hood);
      var faceM = new THREE.Mesh(boxGeo(0.1, 0.24, 0.34), skin); faceM.position.set(0.17, -0.02, 0); head.add(faceM);
      var maskB = new THREE.Mesh(boxGeo(0.14, 0.1, 0.36), cloth); maskB.position.set(0.16, -0.1, 0); head.add(maskB);
      var eW = new THREE.Mesh(boxGeo(0.05, 0.075, 0.1), mat(0xffe27a, { basic: true })); eW.position.set(0.22, 0.04, 0.1); head.add(eW);
      var tail = new THREE.Mesh(boxGeo(0.34, 0.1, 0.08), cloth); tail.position.set(-0.3, 0.06, 0.02); tail.rotation.z = -0.2; head.add(tail);
    } else {
      var helm = new THREE.Mesh(K.coneGeo(0.3, kind === 'brute' ? 0.52 : 0.34, 8), armor);
      helm.position.y = 0.2; head.add(helm);
      var brim = new THREE.Mesh(boxGeo(0.54, 0.06, 0.58), armor); brim.position.y = 0.12; head.add(brim);
      var eW2 = new THREE.Mesh(boxGeo(0.055, 0.08, 0.1), mat(kind === 'brute' ? 0xff5a3a : isPara ? 0x9dffb8 : 0xffe27a, { basic: true }));
      eW2.position.set(0.22, 0.03, 0.09); head.add(eW2);
      var eW3 = eW2.clone(); eW3.position.z = -0.09; head.add(eW3);
      var nose = new THREE.Mesh(boxGeo(0.1, 0.08, 0.08), skin); nose.position.set(0.24, -0.03, 0); head.add(nose);
    }

    // 팔 + 무기
    function arm(side) {
      var sh = new THREE.Group(); sh.position.set(0, 0.46, 0.3 * side * (kind === 'brute' ? 1.2 : 1)); hips.add(sh);
      var up = new THREE.Mesh(boxGeo(0.16, 0.34, 0.16), suit); up.position.y = -0.17; sh.add(up);
      var el = new THREE.Group(); el.position.y = -0.34; sh.add(el);
      var lo = new THREE.Mesh(boxGeo(0.14, 0.3, 0.14), armor); lo.position.y = -0.15; el.add(lo);
      var hand = new THREE.Mesh(K.sphereGeo(0.09, 8), skin); hand.position.y = -0.32; el.add(hand);
      return { sh: sh, el: el };
    }
    var armL = arm(-1), armR = arm(1);

    if (kind === 'thrower') {
      // 표창 여러 개를 든 손 — 진짜 수리검 모양 미니 표창 2장
      var shk = new THREE.Group(); shk.position.y = -0.34; armR.el.add(shk);
      for (var k = 0; k < 2; k++) {
        var miniShk = makeShurikenMesh(0xff9a6a);
        miniShk.scale.setScalar(0.4);
        miniShk.rotation.z = k * 0.5;
        miniShk.position.set(k * 0.05, k * 0.08, -0.12 * k); shk.add(miniShk);
      }
      ud.weapon = shk;
      // 표창 던지기 직전 손에 맺히는 밝은 충전 광
      var chg = new THREE.Sprite(new THREE.SpriteMaterial({
        map: K.glowTexture('rgba(255,180,90,.98)'), color: 0xffa040, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      chg.scale.set(1.4, 1.4, 1); chg.position.set(0.55 * s, 1.15 * s, 0.55); chg.visible = false; g.add(chg);
      ud.charge = chg;
    } else if (kind === 'brute') {
      var axeG = new THREE.Group(); axeG.position.y = -0.34; armR.el.add(axeG);
      var shaft = new THREE.Mesh(boxGeo(0.09, 1.7, 0.09), mat(0x6a4a34, { rough: 0.85 })); shaft.position.y = 0.5; axeG.add(shaft);
      var axeHead = new THREE.Mesh(boxGeo(0.7, 0.56, 0.12), mat(0xdbe8ff, { basic: true }));
      axeHead.position.set(0.34, 1.15, 0); axeG.add(axeHead);
      var axeEdge = new THREE.Mesh(boxGeo(0.14, 0.62, 0.14), mat(0xff6a4a, { basic: true })); axeEdge.position.set(0.74, 1.15, 0); axeG.add(axeEdge);
      var axeGlow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: K.glowTexture('rgba(255,140,90,.95)'), color: 0xff8a5a, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      axeGlow.scale.set(1.9, 1.5, 1); axeGlow.position.set(0.45, 1.15, 0.2); axeG.add(axeGlow);
      ud.weapon = axeG; ud.axeGlow = axeGlow;
    } else if (isPara) {
      // 낙하산 부대가 든 소총
      var gunG = new THREE.Group(); gunG.position.y = -0.34; armR.el.add(gunG);
      var gunBody = new THREE.Mesh(boxGeo(0.62, 0.16, 0.16), mat(0x262d3a, { metal: 0.5, rough: 0.4 })); gunBody.position.set(0.2, 0.06, 0); gunG.add(gunBody);
      var gunBarrel = new THREE.Mesh(boxGeo(0.58, 0.075, 0.075), mat(0xb8c8d8, { metal: 0.8, rough: 0.25 })); gunBarrel.position.set(0.72, 0.08, 0); gunG.add(gunBarrel);
      var gunGlow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: K.glowTexture('rgba(160,255,190,.9)'), color: 0x9dffb8, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      gunGlow.scale.set(0.75, 0.75, 1); gunGlow.position.set(0.98, 0.08, 0.1); gunG.add(gunGlow);
      ud.weapon = gunG;
    } else {
      var pikeG = new THREE.Group(); pikeG.position.y = -0.34; armR.el.add(pikeG);
      var pShaft = new THREE.Mesh(boxGeo(0.07, 2.0, 0.07), mat(0x7a5a40, { rough: 0.85 })); pShaft.position.y = 0.4; pikeG.add(pShaft);
      var pTip = new THREE.Mesh(K.coneGeo(0.13, 0.5, 6), mat(0xeaf6ff, { basic: true })); pTip.position.y = 1.62; pikeG.add(pTip);
      var pGlow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: K.glowTexture('rgba(255,190,110,.9)'), color: 0xffc070, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      pGlow.scale.set(1.1, 1.1, 1); pGlow.position.set(0, 1.6, 0.2); pikeG.add(pGlow);
      ud.weapon = pikeG;
    }

    // 다리
    function leg(side) {
      var hp = new THREE.Group(); hp.position.set(0, -0.02, 0.13 * side); hips.add(hp);
      var th = new THREE.Mesh(boxGeo(0.2, 0.4, 0.2), cloth); th.position.y = -0.2; hp.add(th);
      var kn = new THREE.Group(); kn.position.y = -0.4; hp.add(kn);
      var sh = new THREE.Mesh(boxGeo(0.17, 0.36, 0.17), armor); sh.position.y = -0.18; kn.add(sh);
      var foot = new THREE.Mesh(boxGeo(0.32, 0.12, 0.2), cloth); foot.position.set(0.06, -0.4, 0); kn.add(foot);
      return { hp: hp, kn: kn };
    }
    var legL = leg(-1), legR = leg(1);

    ud.hips = hips; ud.head = head; ud.armL = armL; ud.armR = armR; ud.legL = legL; ud.legR = legR;
    g.userData = ud;
    return g;
  }

  function makeBoss() {
    var g = new THREE.Group();
    var body = new THREE.Mesh(boxGeo(0.9, 1.9, 1.5), mat(0x8c1c2c, { rough: 0.58 }));
    body.position.y = 2.35; g.add(body);
    var plate = new THREE.Mesh(boxGeo(1.0, 0.46, 1.62), mat(0xffc83d, { metal: 0.55, rough: 0.35, emissive: 0x5a3600, emi: 0.45 }));
    plate.position.y = 2.95; g.add(plate);
    var skirt = new THREE.Mesh(boxGeo(0.95, 0.8, 1.6), mat(0x3a0d16, { rough: 0.85 }));
    skirt.position.y = 1.1; g.add(skirt);
    var head = new THREE.Mesh(K.sphereGeo(0.46, 16), mat(0xe8c39a, { rough: 0.8 }));
    head.position.y = 3.7; g.add(head);
    var helm = new THREE.Mesh(K.coneGeo(0.66, 0.7, 8), mat(0x2b2b3a, { flat: true, metal: 0.4, rough: 0.5 }));
    helm.position.y = 4.2; g.add(helm);
    var hornL = new THREE.Mesh(K.coneGeo(0.13, 0.82, 6), mat(0xffc83d, { metal: 0.7, rough: 0.3 }));
    hornL.position.set(-0.1, 4.2, 0.56); hornL.rotation.x = -0.7; g.add(hornL);
    var hornR = hornL.clone(); hornR.position.z = -0.56; hornR.rotation.x = 0.7; g.add(hornR);
    var mask = new THREE.Mesh(boxGeo(0.94, 0.2, 1.0), mat(0x1a1a26)); mask.position.y = 3.82; g.add(mask);
    var eyeM = new THREE.MeshBasicMaterial({ color: 0xff3b3b });
    var eye1 = new THREE.Mesh(K.sphereGeo(0.085, 8), eyeM); eye1.position.set(0.44, 3.74, 0.2); g.add(eye1);
    var eye2 = eye1.clone(); eye2.position.z = -0.2; g.add(eye2);
    var capeG = new THREE.Group(); capeG.position.set(-0.5, 3.0, 0); g.add(capeG);
    var cape = new THREE.Mesh(boxGeo(0.14, 2.4, 1.7), mat(0x3a0d16, { rough: 0.9 })); cape.position.y = -1.1; capeG.add(cape);
    var cape2 = new THREE.Mesh(boxGeo(0.12, 0.9, 1.5), mat(0x5a1622, { rough: 0.9 })); cape2.position.set(-0.16, -2.2, 0); cape2.rotation.z = 0.2; capeG.add(cape2);

    function arm(side) {
      var sh = new THREE.Group(); sh.position.set(0, 2.6, 0.85 * side); g.add(sh);
      var up = new THREE.Mesh(boxGeo(0.42, 1.1, 0.42), mat(0x8c1c2c, { rough: 0.6 })); up.position.y = -0.55; sh.add(up);
      var fist = new THREE.Mesh(boxGeo(0.5, 0.45, 0.5), mat(0x2b2b3a)); fist.position.y = -1.2; sh.add(fist);
      return sh;
    }
    var armL = arm(-1), armR = arm(1);
    var swordG = new THREE.Group(); swordG.position.y = -1.2; swordG.position.z = 0.15; armR.add(swordG);
    var sShaft = new THREE.Mesh(boxGeo(0.16, 0.3, 0.16), mat(0x2a1b12)); sShaft.position.y = 0.1; swordG.add(sShaft);
    var sGuard = new THREE.Mesh(boxGeo(0.5, 0.1, 0.32), mat(0xffc83d, { metal: 0.6, rough: 0.3 })); sGuard.position.y = 0.3; swordG.add(sGuard);
    var sBlade = new THREE.Mesh(boxGeo(0.1, 2.9, 0.52), mat(0xdff6ff, { metal: 0.85, rough: 0.14, emissive: 0x3a8ab0, emi: 0.5 }));
    sBlade.position.y = 1.8; swordG.add(sBlade);
    var sEdge = new THREE.Mesh(boxGeo(0.04, 2.85, 0.14), mat(0xffffff, { basic: true })); sEdge.position.set(0.06, 1.8, 0.2); swordG.add(sEdge);
    var sGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.glowTexture('rgba(255,120,90,.95)'), color: 0xff8a6a, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
    sGlow.scale.set(1.6, 3.4, 1); sGlow.position.y = 1.8; swordG.add(sGlow);

    var legL = new THREE.Mesh(boxGeo(0.44, 1.2, 0.5), mat(0x2b2b3a)); legL.position.set(0, 0.6, 0.42); g.add(legL);
    var legR = legL.clone(); legR.position.z = -0.42; g.add(legR);

    g.userData = { body: body, head: head, cape: capeG, sword: swordG, armL: armL, armR: armR, legL: legL, legR: legR, eyeM: eyeM, sGlow: sGlow };
    return g;
  }

  function makeParachute() {
    var g = new THREE.Group();
    var seg = Math.PI / 3;
    var cols = [0xff5a3d, 0xfff2d4, 0xff5a3d, 0xfff2d4, 0xff5a3d, 0xfff2d4];
    for (var i = 0; i < 6; i++) {
      var wedge = new THREE.Mesh(
        K.geo('acParaWedge' + i, function () { return new THREE.SphereGeometry(1.82, 4, 7, i * seg, seg, 0, Math.PI / 2); }),
        mat(cols[i], { basic: true, side: THREE.DoubleSide })
      );
      wedge.scale.set(1, 0.56, 1);
      wedge.position.y = 2.86;
      g.add(wedge);
    }
    // 우산 테두리 · 꼭지 · 밝은 발광으로 멀리서도 낙하산임이 분명하게
    var rim = new THREE.Mesh(K.geo('acParaRim', function () { return new THREE.TorusGeometry(1.8, 0.075, 6, 24); }),
      mat(0xffd27a, { basic: true }));
    rim.rotation.x = Math.PI / 2; rim.position.y = 2.86; g.add(rim);
    var tip = new THREE.Mesh(K.geo('acParaTip', function () { return new THREE.ConeGeometry(0.16, 0.32, 6); }),
      mat(0xffe27a, { basic: true }));
    tip.position.y = 3.98; g.add(tip);
    var glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: K.glowTexture('rgba(255,170,90,.95)'), color: 0xff9a5a, transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    glow.scale.set(5.0, 3.4, 1); glow.position.y = 3.1; g.add(glow);
    // 줄 4개 (우산 테두리 → 양어깨)
    var ropeM = mat(0xf3e5c0, { basic: true });
    function rope(x1, y1, x2, y2) {
      var dx = x2 - x1, dy = y2 - y1, ln = Math.sqrt(dx * dx + dy * dy) || 1;
      var m = new THREE.Mesh(boxGeo(0.045, ln, 0.045), ropeM);
      m.position.set((x1 + x2) / 2, (y1 + y2) / 2, 0);
      m.rotation.z = Math.atan2(-dx, dy);
      g.add(m);
    }
    rope(-1.55, 2.95, -0.42, 1.5); rope(1.55, 2.95, 0.42, 1.5);
    rope(-0.62, 2.92, -0.3, 1.5); rope(0.62, 2.92, 0.3, 1.5);
    g.userData = { glow: glow, rim: rim };
    return g;
  }

  /* ── 닌자 수리검(표창) 메시 ─────────────────────
     진짜 수리검처럼 뾰족한 4날 십자 날 + 가운데 둥근 구멍.
     어두운 외곽선 → 진영 색 림 → 실버 강철 날 → 밝은 단조 면 → 구멍 테두리 링 순서로 겹쳐
     밤 배경에서도 금속 날과 구멍이 또렷하게 보인다. */
  var SHK_R = 0.66;       // 날 끝까지의 반지름 (한 바퀴 지름 1.32)
  var SHK_HOLE = 0.088;   // 가운데 둥근 구멍 반지름

  function shurikenShape(R, holeR) {
    var s = new THREE.Shape();
    var first = true;
    function add(ang, rad) {
      var x = Math.cos(ang) * rad, y = Math.sin(ang) * rad;
      if (first) { s.moveTo(x, y); first = false; } else s.lineTo(x, y);
    }
    var shoulderA = 0.42;     // 날 어깨까지 벌어지는 각도 (좁게 → 길고 뾰족한 날)
    var shoulderR = R * 0.36; // 어깨 반지름 (날폭)
    var valleyR = R * 0.20;   // 날 사이 홈 반지름 (깊게 → 십자 실루엣이 뚜렷)
    for (var i = 0; i < 4; i++) {
      var a = i * Math.PI / 2;
      add(a, R);                                    // 뾰족한 날 끝
      add(a + shoulderA, shoulderR);                // 앞쪽 어깨
      add(a + Math.PI / 4, valleyR);                // 날 사이 홈
      add(a + Math.PI / 2 - shoulderA, shoulderR);  // 다음 날 뒤쪽 어깨
    }
    s.closePath();
    if (holeR > 0) {
      var hole = new THREE.Path();
      hole.absarc(0, 0, holeR, 0, Math.PI * 2, true);
      s.holes.push(hole);
    }
    return s;
  }

  function shurikenGeo(R, holeR) {
    return K.geo('acShk_' + R.toFixed(4) + '_' + holeR.toFixed(4), function () {
      return new THREE.ShapeGeometry(shurikenShape(R, holeR), 10);
    });
  }

  var shkGlowTexP = null, shkGlowTexE = null;

  function makeShurikenMesh(color) {
    var g = new THREE.Group();
    var isPlayer = color === 0x7df3ff;
    if (!shkGlowTexP) {
      shkGlowTexP = K.glowTexture('rgba(90,210,255,.85)');
      shkGlowTexE = K.glowTexture('rgba(255,90,60,.88)');
    }
    // 진영 색 레이어는 이 표창 전용 재질 → 패링으로 색을 바꿔도 다른 표창에 번지지 않는다
    var accentMat = new THREE.MeshBasicMaterial({ color: isPlayer ? 0x62e6ff : 0xff3b2e });
    var hubMat = new THREE.MeshBasicMaterial({ color: isPlayer ? 0xdcecf7 : 0xffd2c8 });
    var glowMat = new THREE.SpriteMaterial({
      map: isPlayer ? shkGlowTexP : shkGlowTexE,
      color: isPlayer ? 0x5fd6ff : 0xff5a3a, transparent: true, opacity: isPlayer ? 0.22 : 0.34,
      blending: THREE.NormalBlending, depthWrite: false
    });
    // 1) 어두운 외곽선 — 밝은 달·등불 위에서도 십자 날 실루엣이 또렷
    var outline = new THREE.Mesh(shurikenGeo(SHK_R * 1.14, SHK_HOLE * 1.14), mat(0x05080e, { basic: true }));
    outline.position.z = 0; g.add(outline);
    // 2) 진영 색 얇은 림 (플레이어=하늘색, 적=붉은빛 포인트)
    var rim = new THREE.Mesh(shurikenGeo(SHK_R * 1.055, SHK_HOLE * 1.055), accentMat);
    rim.position.z = 0.01; g.add(rim);
    // 3) 진회색 강철 날 본체
    var blade = new THREE.Mesh(shurikenGeo(SHK_R, SHK_HOLE), mat(0x8796a8, { basic: true }));
    blade.position.z = 0.02; g.add(blade);
    // 4) 단조된 밝은 면 2겹 — 가운데로 갈수록 밝아지는 금속 광택 (날 끝을 덮지 않게 작게)
    var face1 = new THREE.Mesh(shurikenGeo(SHK_R * 0.72, SHK_HOLE), mat(0xb7c5d6, { basic: true }));
    face1.position.z = 0.03; g.add(face1);
    var face2 = new THREE.Mesh(shurikenGeo(SHK_R * 0.44, SHK_HOLE), mat(0xe2edf7, { basic: true }));
    face2.position.z = 0.04; g.add(face2);
    // 5) 가운데 둥근 구멍 테두리 — 어두운 홈 + 밝은 금속 링 (구멍은 진이로 뚫려 배경이 뚫려 보인다)
    var hubDark = new THREE.Mesh(K.geo('acShkHubD', function () { return new THREE.RingGeometry(SHK_HOLE * 0.96, SHK_HOLE * 1.14, 20); }), mat(0x05080e, { basic: true }));
    hubDark.position.z = 0.05; g.add(hubDark);
    var hub = new THREE.Mesh(K.geo('acShkHub', function () { return new THREE.TorusGeometry(SHK_HOLE * 1.3, 0.021, 8, 24); }), hubMat);
    hub.position.z = 0.056; g.add(hub);
    // 6) 아주 옅은 진영 색 후광 — 날 실루엣을 가리지 않을 만큼만 (원반처럼 보이는 흰 발광 없음)
    var glow = new THREE.Sprite(glowMat);
    glow.scale.set(isPlayer ? 1.55 : 2.0, isPlayer ? 1.55 : 2.0, 1);
    glow.position.z = -0.04; g.add(glow);
    // 패링 시 이 표창만 플레이어 색으로 교체할 수 있게 참조 보관
    g.userData.accentMat = accentMat;
    g.userData.hubMat = hubMat;
    g.userData.glowMat = glowMat;
    g.userData.disposeMats = [accentMat, hubMat, glowMat];
    g.userData.deflect = function () {
      accentMat.color.set(0x62e6ff);
      hubMat.color.set(0xdcecf7);
      glowMat.map = shkGlowTexP;
      glowMat.color.set(0x5fd6ff);
      glowMat.opacity = 0.22;
      glowMat.needsUpdate = true;
    };
    return g;
  }

  /* ── 게임 등록 ───────────────────────────────── */
  Arcade.register({
    id: 'action',
    title: '동구 닌자 액션',
    emoji: '⚔️',
    theme: 'action',
    tags: ['액션', '보스전'],
    desc: '밤하늘 큰 달 아래 성곽과 대나무숲을 달리는 완전 횡스크롤 런앤건 액션! 2단 점프, ↑ 대공 사격·공중 ↓ 하단 사격, 상자·바리게이트를 밟고 오르며 낙하산 부대와 보스를 상대하세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    guide:
      '<h2>게임 방법</h2>' +
      '<ul>' +
        '<li><strong>◀ ▶</strong> 달리기, <strong>⬆</strong> 또는 <strong>Space</strong>를 <strong>두 번</strong> 누르면 <strong>2단 점프</strong>! 공중에서 한 번 더 누르면 바로 발동해요. <strong>상자·바리게이트·석단·발판</strong>은 점프해 윗면에 올라설 수 있어요.</li>' +
        '<li><strong>⚔ 칼 베기(Z 또는 ⚔ 칼 버튼)</strong>: 누르면 언제든 칼을 크게 휘둘러 앞의 적·상자·바리게이트를 벤다. 날아오는 적 표창을 <strong>패링</strong>하는 것도 칼 베기!</li>' +
        '<li><strong>🌀 표창(X / E / Shift 또는 🌀 표창 버튼)</strong>: 누르면 언제든 표창을 즉시 발사! 방향키 없이 <strong>전방 사격</strong>, <strong>↑ + 표창</strong>은 위쪽 대공 사격, <strong>공중에서 ↓ + 표창</strong>은 아래쪽 하단 사격이에요. 상자·바리게이트를 부수면 회복약이나 <strong>연속 표창</strong> 아이템이 나와요.</li>' +
        '<li><strong>낙하산 부대</strong>가 하늘에서 천천히 내려와요. ↑ 대공 사격, 점프 사격, 베기로 공중에서 격추하거나 착지 후 상대하세요.</li>' +
        '<li><strong>패링</strong>: 적이 던진 표창이 날아올 때 <strong>베기 타이밍</strong>에 맞히면 표창이 <strong>튕겨 나가</strong> 적에게 되돌아가며 점수(+150)를 줍니다!</li>' +
        '<li><strong>↓ 슬라이드</strong>로 몸을 낮춰 창과 표창을 피하고 빠르게 빠져나가요. 이제 바닥을 타고 오는 충격파 공격은 없어요!</li>' +
        '<li>스테이지 끝 <strong>보스전</strong>: 돌진·내려찍기(점프로 회피)·표창(패링 추천!)을 피하며 베어 쓰러뜨리면 <strong>STAGE CLEAR</strong>! 보스는 체력과 공격이 한결 부드러워졌어요.</li>' +
        '<li>체력은 하트 3개. 적·표창에 닿으면 줄고 0이 되면 게임 오버. PC: <span class="kbd">←→</span> 이동 · <span class="kbd">↑</span>/<span class="kbd">Space</span> 점프(2단) · <span class="kbd">Z</span> 칼 베기 · <span class="kbd">X</span>(<span class="kbd">E</span>) 표창 · <span class="kbd">↓</span> 슬라이드/공중 하단 조준.</li>' +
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
              '<h1>⚔️ 동구 닌자 액션</h1>' +
              '<p class="sub">달빛 성곽을 가르는 완전 횡스크롤 액션! 베기로 표창을 튕겨내고 보스를 쓰러뜨려라</p>' +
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
              '<div class="ac-pops" id="ac-pops" aria-hidden="true"></div>' +
              '<div class="ac-boss" id="ac-bossbar" hidden>' +
                '<span class="ac-boss-lbl">BOSS</span>' +
                '<div class="ac-boss-track"><i id="ac-bossfill"></i></div>' +
              '</div>' +
              '<div class="ac-banner" id="ac-banner" aria-live="polite"></div>' +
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
                '<button class="pad-btn ac-act" type="button" data-k="slide">↓ 슬라이드/아래</button>' +
                '<button class="pad-btn ac-act throw" type="button" data-k="throw">🌀 표창</button>' +
                '<button class="pad-btn ac-act atk" type="button" data-k="attack">⚔ 칼</button>' +
                '<button class="pad-btn ac-act jmp" type="button" data-k="jump">⬆ 점프/위</button>' +
              '</div>' +
            '</div>' +
            '<p class="ac-hint">PC: <span class="kbd">←</span><span class="kbd">→</span> 이동 · <span class="kbd">↑</span>/<span class="kbd">Space</span> 점프(2단) · <span class="kbd">Z</span> 칼 베기 · <span class="kbd">X</span>(<span class="kbd">E</span>) 표창(↑+표창 대공 · 공중 ↓+표창 하단) · <span class="kbd">↓</span> 슬라이드/공중 아래 조준 · 모바일: <span class="kbd">⚔ 칼</span> / <span class="kbd">🌀 표창</span> 버튼</p>' +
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
      var renderer = K.makeRenderer(canvas, { maxDpr: 1.75 });
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;

      var scene = new THREE.Scene();
      scene.background = new THREE.Color(0x0a1230);

      var camera = new THREE.PerspectiveCamera(36, ASPECT, 0.5, 420);
      camera.position.set(0, 4.7, 19.5);
      camera.lookAt(0, 4.4, 0);

      var hemi = new THREE.HemisphereLight(0xcfe2ff, 0x2a2440, 0.62);
      scene.add(hemi);
      var sun = new THREE.DirectionalLight(0xfff2d0, 1.0);
      sun.position.set(-12, 24, 18);
      scene.add(sun);
      var rim = new THREE.DirectionalLight(0x8fd0ff, 0.5);
      rim.position.set(14, 10, -14);
      scene.add(rim);

      /* ── 파티클 (간단 풀) ─────────────────────── */
      var parts = [];
      var partGeo = boxGeo(1, 1, 1);
      var partMats = {};
      function pmat(c) { if (!partMats[c]) partMats[c] = new THREE.MeshBasicMaterial({ color: c, transparent: true }); return partMats[c]; }
      function burst(x, y, color, n, power) {
        for (var i = 0; i < n; i++) {
          var m = new THREE.Mesh(partGeo, pmat(color));
          m.position.set(x, y, rand(-0.4, 0.6));
          var sz = rand(0.1, 0.24);
          m.scale.setScalar(sz);
          scene.add(m);
          parts.push({ m: m, vx: rand(-1, 1) * power, vy: rand(0.2, 1.2) * power, life: rand(0.3, 0.6), max: 0.6, sz: sz });
        }
      }
      function updateParts(dt) {
        for (var i = parts.length - 1; i >= 0; i--) {
          var p = parts[i];
          p.life -= dt;
          if (p.life <= 0) { scene.remove(p.m); parts.splice(i, 1); continue; }
          p.vy -= 16 * dt;
          p.m.position.x += p.vx * dt;
          p.m.position.y += p.vy * dt;
          p.m.rotation.z += dt * 9;
          p.m.material.opacity = Math.max(0, p.life / p.max);
          p.m.scale.setScalar(p.sz * (0.5 + p.life / p.max * 0.6));
        }
      }
      function clearParts() {
        for (var i = 0; i < parts.length; i++) scene.remove(parts[i].m);
        parts.length = 0;
      }

      /* ── 영웅 ─────────────────────────────────── */
      var heroMesh = makeHero();
      scene.add(heroMesh);
      var hero = heroMesh.userData;

      // ── 이펙트 텍스처 (검기 초승달 · 충격파 불꽃 · 경고 표식 · 셰브론) ──
      var slashTex = K.canvasTex(256, 256, function (c) {
        c.clearRect(0, 0, 256, 256);
        var cx = 128, cy = 128, r = 96, n = 44;
        var a0 = -152 * Math.PI / 180, a1 = -28 * Math.PI / 180;
        c.lineCap = 'round';
        for (var pass = 0; pass < 3; pass++) {
          for (var i = 0; i < n; i++) {
            var t = (i + 0.5) / n;
            var a = a0 + (a1 - a0) * t;
            var env = Math.pow(Math.sin(Math.PI * t), 0.75);
            var w = (pass === 0 ? 52 : pass === 1 ? 30 : 13) * env;
            c.strokeStyle = pass === 0 ? 'rgba(60,190,255,' + (0.38 * env).toFixed(3) + ')'
              : pass === 1 ? 'rgba(150,240,255,' + (0.92 * env).toFixed(3) + ')'
              : 'rgba(255,255,255,' + Math.min(1, 1.15 * env).toFixed(3) + ')';
            c.lineWidth = Math.max(0.6, w);
            c.beginPath();
            c.arc(cx, cy, r, a - 0.035, a + 0.035);
            c.stroke();
          }
        }
        c.fillStyle = 'rgba(255,255,255,0.95)';
        [[66,50,3],[188,56,2.6],[38,112,2.2],[218,104,2.4],[128,22,2.4]].forEach(function (p) {
          c.beginPath(); c.arc(p[0], p[1], p[2], 0, Math.PI * 2); c.fill();
        });
      });
      var shockTex = K.canvasTex(128, 128, function (c) {
        c.clearRect(0, 0, 128, 128);
        function shape(bloat, style) {
          c.fillStyle = style;
          c.beginPath();
          c.moveTo(4 - bloat, 128);
          c.lineTo(4 - bloat, 86);
          c.quadraticCurveTo(34 - bloat * 0.3, 46, 74, 8 + bloat * 1.4);
          c.quadraticCurveTo(100, 44, 124 + bloat, 80);
          c.lineTo(124 + bloat, 128);
          c.closePath(); c.fill();
        }
        shape(10, 'rgba(255,90,20,0.55)');
        shape(4, 'rgba(255,150,40,0.88)');
        shape(0, 'rgba(255,225,130,0.96)');
        var gr = c.createLinearGradient(0, 128, 0, 40);
        gr.addColorStop(0, 'rgba(255,255,255,1)');
        gr.addColorStop(0.5, 'rgba(255,250,210,0.85)');
        gr.addColorStop(1, 'rgba(255,220,120,0)');
        c.fillStyle = gr;
        c.beginPath();
        c.moveTo(28, 128); c.lineTo(28, 94); c.quadraticCurveTo(52, 62, 74, 40);
        c.quadraticCurveTo(90, 68, 102, 94); c.lineTo(102, 128); c.closePath(); c.fill();
      });
      var warnTex = K.canvasTex(96, 96, function (c) {
        c.clearRect(0, 0, 96, 96);
        c.beginPath(); c.moveTo(48, 7); c.lineTo(91, 85); c.lineTo(5, 85); c.closePath();
        c.fillStyle = '#ffd23d'; c.fill();
        c.lineWidth = 8; c.lineJoin = 'round'; c.strokeStyle = '#ff3b30'; c.stroke();
        c.fillStyle = '#1a1420';
        c.beginPath(); c.moveTo(42, 33); c.lineTo(54, 33); c.lineTo(51, 62); c.lineTo(45, 62); c.closePath(); c.fill();
        c.beginPath(); c.arc(48, 73, 5, 0, Math.PI * 2); c.fill();
      });
      var chevTex = K.canvasTex(64, 64, function (c) {
        c.clearRect(0, 0, 64, 64);
        c.lineCap = 'round'; c.lineJoin = 'round';
        c.strokeStyle = '#ffffff'; c.lineWidth = 14;
        c.beginPath(); c.moveTo(20, 10); c.lineTo(46, 32); c.lineTo(20, 54); c.stroke();
      });
      var shEnemyTrailTex = K.glowTexture('rgba(255,170,70,.98)');
      var shPlayerTrailTex = K.glowTexture('rgba(125,243,255,.95)');
      // 2단 점프 순간 : 발밑에 퍼지는 하늘색·흰색 고리
      var jumpRingTex = K.canvasTex(128, 128, function (c) {
        c.clearRect(0, 0, 128, 128);
        var gr = c.createRadialGradient(64, 64, 28, 64, 64, 62);
        gr.addColorStop(0, 'rgba(255,255,255,0)');
        gr.addColorStop(0.5, 'rgba(120,230,255,0.55)');
        gr.addColorStop(0.72, 'rgba(255,255,255,0.98)');
        gr.addColorStop(0.86, 'rgba(150,240,255,0.7)');
        gr.addColorStop(1, 'rgba(120,220,255,0)');
        c.fillStyle = gr;
        c.beginPath(); c.arc(64, 64, 62, 0, Math.PI * 2); c.fill();
      });

      // 베기 검기 이펙트 — 흰색·하늘색 초승달 검기 (칼날을 따라 회전하며 휘둘러짐)
      var slashMesh = new THREE.Mesh(
        K.geo('acSlashCrescent', function () { return new THREE.PlaneGeometry(5.6, 5.6); }),
        new THREE.MeshBasicMaterial({ map: slashTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
      );
      slashMesh.visible = false;
      scene.add(slashMesh);

      // 패링 섬광
      var parryFlash = new THREE.Sprite(new THREE.SpriteMaterial({
        map: K.glowTexture('rgba(180,250,255,.95)'), color: 0xbff6ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      parryFlash.scale.set(3, 3, 1);
      scene.add(parryFlash);

      /* ── 월드 빌더 ─────────────────────────────── */
      var world = null;         // { group, len, theme, platforms, swayers, flames, petals, ... }
      var skyGroup = null;

      function clearGroup(gp) {
        if (!gp) return;
        while (gp.children.length) gp.remove(gp.children[0]);
      }

      function buildSky(theme) {
        if (skyGroup) { scene.remove(skyGroup); skyGroup = null; }
        skyGroup = new THREE.Group();
        scene.add(skyGroup);
        // 하늘 그라데이션 판 (카메라와 함께 이동)
        var skyTex = K.skyTexture(theme.sky);
        var skyPlane = new THREE.Mesh(new THREE.PlaneGeometry(260, 130),
          new THREE.MeshBasicMaterial({ map: skyTex, depthWrite: false, fog: false }));
        skyPlane.position.set(0, 34, -150);
        skyGroup.add(skyPlane);

        // 별
        if (theme.star) {
          var starTex = K.glowTexture('rgba(255,255,255,.95)');
          var rnd = mulberry(77);
          for (var i = 0; i < 44; i++) {
            var st = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, color: 0xffffff, transparent: true, opacity: 0.55 + rnd() * 0.4, depthWrite: false, fog: false }));
            var ss = 0.5 + rnd() * 1.2;
            st.scale.set(ss, ss, 1);
            st.position.set(-110 + rnd() * 220, 16 + rnd() * 46, -146);
            skyGroup.add(st);
          }
        }
        // 큰 달 / 해
        var moon = new THREE.Mesh(new THREE.CircleGeometry(theme.moonR, 48),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(theme.moonC), depthWrite: false, fog: false }));
        moon.position.set(26, 33, -140);
        skyGroup.add(moon);
        var moonGlow = new THREE.Sprite(new THREE.SpriteMaterial({
          map: K.glowTexture(theme.moonGlow), color: new THREE.Color(theme.moonC), transparent: true, opacity: 0.85,
          blending: THREE.AdditiveBlending, depthWrite: false, fog: false
        }));
        moonGlow.scale.set(theme.moonR * 5.2, theme.moonR * 5.2, 1);
        moonGlow.position.set(26, 33, -141);
        skyGroup.add(moonGlow);
        // 달 표면 무늬
        var craterM = new THREE.MeshBasicMaterial({ color: 0xd9cfa8, transparent: true, opacity: 0.35, depthWrite: false, fog: false });
        [[-2.2, 1.4, 1.3], [1.8, -1.6, 1.0], [0.6, 2.5, 0.8], [-1.4, -2.2, 0.7]].forEach(function (c) {
          var cr = new THREE.Mesh(new THREE.CircleGeometry(c[2], 14), craterM);
          cr.position.set(26 + c[0], 33 + c[1], -139.5);
          skyGroup.add(cr);
        });
        // 구름 (스프라이트, 천천히 흐름)
        var cloudTex = K.cloudTexture();
        var crnd = mulberry(4711);
        var cloudGroup = new THREE.Group();
        skyGroup.add(cloudGroup);
        var cg = { clouds: [], group: cloudGroup, theme: theme };
        for (var c2 = 0; c2 < 12; c2++) {
          var cl = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, opacity: 0.5 + crnd() * 0.3, depthWrite: false, fog: false }));
          cl.scale.set(26 + crnd() * 22, 10 + crnd() * 7, 1);
          cl.position.set(-120 + crnd() * 240, 26 + crnd() * 20, -120 - crnd() * 16);
          cloudGroup.add(cl);
          cg.clouds.push({ s: cl, spd: 0.4 + crnd() * 0.8 });
        }
        skyGroup.userData.cloudGroup = cg;
      }

      function buildWorld(stage) {
        if (world) { scene.remove(world.group); world = null; }
        var theme = THEMES[(stage - 1) % THEMES.length];
        buildSky(theme);
        var G = new THREE.Group();
        scene.add(G);
        var rnd = mulberry(1000 + stage * 37);
        var len = 140 + (stage - 1) * 24;
        var swayers = [];
        var flames = [];
        var platforms = [];
        var obstacles = [];

        // ── 원경 산 (z=-78) ──
        for (var mx = -50; mx < len + 70; mx += 22) {
          var mh = 14 + rnd() * 16;
          var mw = 14 + rnd() * 12;
          var mtn = new THREE.Mesh(K.coneGeo(mw, mh, 5), new THREE.MeshBasicMaterial({ color: theme.far, fog: false }));
          mtn.position.set(mx + rnd() * 8, mh / 2 - 3, -82 - rnd() * 8);
          mtn.rotation.y = rnd() * TAU;
          G.add(mtn);
          var mtn2 = new THREE.Mesh(K.coneGeo(mw * 0.6, mh * 0.72, 5), new THREE.MeshBasicMaterial({ color: theme.mid, fog: false }));
          mtn2.position.set(mx + 10 + rnd() * 6, mh * 0.36 - 3, -74 - rnd() * 5);
          G.add(mtn2);
        }

        // ── 성곽·기와지붕 층 (z=-46) ──
        var wallC = new THREE.MeshStandardMaterial({ color: theme.wall, roughness: 0.95, flatShading: true });
        var wallC2 = new THREE.MeshStandardMaterial({ color: theme.wall2, roughness: 0.95, flatShading: true });
        var roofM = new THREE.MeshStandardMaterial({ color: theme.roof, roughness: 0.85, flatShading: true });
        var roofEdgeM = new THREE.MeshBasicMaterial({ color: theme.roofEdge });
        var winM = new THREE.MeshBasicMaterial({ color: theme.window });
        var wallZ = -46;
        for (var wx = -40; wx < len + 56; wx += 6) {
          var seg = new THREE.Mesh(K.boxGeo(6.05, 5.6, 2.2), (Math.floor(wx / 6) % 2) ? wallC : wallC2);
          seg.position.set(wx, 2.8, wallZ);
          G.add(seg);
          if (Math.floor(wx / 6) % 2 === 0) {
            var mer = new THREE.Mesh(K.boxGeo(2.2, 0.9, 2.3), wallC2);
            mer.position.set(wx, 6.05, wallZ);
            G.add(mer);
          }
          if (Math.floor(wx / 6) % 3 === 1) {
            var win = new THREE.Mesh(K.boxGeo(0.7, 1.1, 0.1), winM);
            win.position.set(wx - 1.2, 3.3, wallZ + 1.16);
            G.add(win);
          }
        }
        // 망루 (기와지붕 2단)
        for (var tx = -24; tx < len + 60; tx += 34) {
          var tower = new THREE.Mesh(K.boxGeo(5.4, 11, 5.4), wallC2);
          tower.position.set(tx, 5.5, wallZ - 1.5);
          G.add(tower);
          var roof1 = new THREE.Mesh(K.coneGeo(5.6, 2.6, 4), roofM);
          roof1.rotation.y = Math.PI / 4;
          roof1.position.set(tx, 12.2, wallZ - 1.5);
          G.add(roof1);
          var roof1e = new THREE.Mesh(K.boxGeo(7.6, 0.22, 0.3), roofEdgeM);
          roof1e.position.set(tx, 11.0, wallZ - 1.5 + 2.7);
          G.add(roof1e);
          var roof2 = new THREE.Mesh(K.coneGeo(3.4, 2.2, 4), roofM);
          roof2.rotation.y = Math.PI / 4;
          roof2.position.set(tx, 15.0, wallZ - 1.5);
          G.add(roof2);
          var winT = new THREE.Mesh(K.boxGeo(1.5, 1.5, 0.1), winM);
          winT.position.set(tx, 8.0, wallZ - 1.5 + 2.72);
          G.add(winT);
        }
        // 큰 천수각 (4~5층 기와지붕 성)
        for (var kx = 12; kx < len + 40; kx += 76) {
          var base = new THREE.Mesh(K.boxGeo(16, 8, 8), wallC);
          base.position.set(kx, 4, wallZ - 6);
          G.add(base);
          for (var fl = 0; fl < 4; fl++) {
            var bw = 14 - fl * 2.6;
            var body = new THREE.Mesh(K.boxGeo(bw, 3.0, bw * 0.55), wallC2);
            body.position.set(kx, 9.5 + fl * 4.0, wallZ - 6);
            G.add(body);
            var rf = new THREE.Mesh(K.coneGeo(bw * 0.85, 1.9, 4), roofM);
            rf.rotation.y = Math.PI / 4;
            rf.position.set(kx, 11.9 + fl * 4.0, wallZ - 6);
            G.add(rf);
            var rfe = new THREE.Mesh(K.boxGeo(bw * 1.12, 0.2, 0.3), roofEdgeM);
            rfe.position.set(kx, 11.05 + fl * 4.0, wallZ - 6 + bw * 0.38);
            G.add(rfe);
            var wf = new THREE.Mesh(K.boxGeo(bw * 0.3, 1.2, 0.1), winM);
            wf.position.set(kx, 9.7 + fl * 4.0, wallZ - 6 + bw * 0.28 + 0.02);
            G.add(wf);
          }
          var spire = new THREE.Mesh(K.coneGeo(0.4, 2.4, 6), roofEdgeM);
          spire.position.set(kx, 29.3, wallZ - 6);
          G.add(spire);
        }

        // ── 중경: 대나무숲 · 벚꽃나무 · 등불 · 도리이 (z=-26) ──
        var bambooM = new THREE.MeshStandardMaterial({ color: theme.bamboo, roughness: 0.8 });
        var leafM = new THREE.MeshStandardMaterial({ color: theme.bambooLeaf, roughness: 0.85, flatShading: true });
        var trunkM = new THREE.MeshStandardMaterial({ color: theme.treeTrunk, roughness: 0.9 });
        var midZ = -26;
        for (var bx = -30; bx < len + 60; bx += 9 + rnd() * 5) {
          var clump = 2 + Math.floor(rnd() * 3);
          for (var b2 = 0; b2 < clump; b2++) {
            var bh = 7 + rnd() * 5;
            var stalk = new THREE.Mesh(K.cylGeo(0.14, 0.2, bh, 6), bambooM);
            stalk.position.set(bx + rnd() * 3 - 1.5, bh / 2, midZ - rnd() * 6);
            stalk.rotation.z = (rnd() - 0.5) * 0.14;
            G.add(stalk);
            for (var lf = 0; lf < 3; lf++) {
              var leaf = new THREE.Mesh(K.coneGeo(0.7 + rnd() * 0.6, 1.6 + rnd() * 0.9, 5), leafM);
              leaf.position.set(stalk.position.x + (rnd() - 0.5) * 1.4, bh - 1.4 + lf * 1.3 + rnd(), stalk.position.z + (rnd() - 0.5) * 1.2);
              leaf.rotation.z = (rnd() - 0.5) * 0.9;
              G.add(leaf);
            }
          }
        }
        // 벚꽃/단풍 나무 (테마 색)
        var blossomColors = [(stage - 1) % 3 === 0 ? 0x4a6fb0 : (stage - 1) % 3 === 1 ? 0xff8fb0 : 0xffd27a,
          (stage - 1) % 3 === 0 ? 0x3a5a98 : (stage - 1) % 3 === 1 ? 0xffb0c8 : 0xffe2a0];
        for (var cx2 = 4; cx2 < len + 30; cx2 += 26 + rnd() * 14) {
          var tz = midZ + 2 + rnd() * 4;
          var trunk = new THREE.Mesh(K.cylGeo(0.34, 0.55, 4.2, 7), trunkM);
          trunk.position.set(cx2, 2.1, tz);
          trunk.rotation.z = (rnd() - 0.5) * 0.16;
          G.add(trunk);
          var blm = new THREE.MeshStandardMaterial({ color: blossomColors[Math.floor(rnd() * 2)], roughness: 0.85, flatShading: true, emissive: blossomColors[0], emissiveIntensity: 0.18 });
          for (var bb = 0; bb < 4; bb++) {
            var can = new THREE.Mesh(K.geo('acBlossom', function () { return new THREE.IcosahedronGeometry(1.7, 1); }), blm);
            can.position.set(cx2 + (rnd() - 0.5) * 4.2, 4.8 + rnd() * 2.4, tz + (rnd() - 0.5) * 2);
            can.scale.set(1 + rnd() * 0.5, 0.8 + rnd() * 0.4, 1);
            G.add(can);
          }
        }
        // 도리이 문
        for (var tx2 = 22; tx2 < len + 20; tx2 += 58) {
          var gateM = new THREE.MeshStandardMaterial({ color: (stage - 1) % 3 === 1 ? 0x7a2030 : 0xb3341f, roughness: 0.7 });
          var gz = midZ + 6;
          var poleL = new THREE.Mesh(K.cylGeo(0.26, 0.3, 6.2, 8), gateM); poleL.position.set(tx2 - 2.2, 3.1, gz); G.add(poleL);
          var poleR = poleL.clone(); poleR.position.x = tx2 + 2.2; G.add(poleR);
          var top = new THREE.Mesh(K.boxGeo(6.4, 0.44, 0.6), gateM); top.position.set(tx2, 6.3, gz); G.add(top);
          var top2 = new THREE.Mesh(K.boxGeo(7.0, 0.28, 0.7), mat(0x1c1c2a, { rough: 0.8 })); top2.position.set(tx2, 6.62, gz); G.add(top2);
          var mid2 = new THREE.Mesh(K.boxGeo(5.0, 0.3, 0.4), gateM); mid2.position.set(tx2, 5.1, gz); G.add(mid2);
        }
        // 흔들리는 등불 (기둥 + 매다는 등불 + 발광)
        var lanternGlowTex = K.glowTexture('rgba(255,190,110,.95)');
        for (var lx = -16; lx < len + 40; lx += 14) {
          var lz = -16 - rnd() * 4;
          var post = new THREE.Mesh(K.cylGeo(0.14, 0.2, 5.6, 6), mat(0x2a2234, { rough: 0.85 }));
          post.position.set(lx, 2.8, lz);
          G.add(post);
          var arm = new THREE.Mesh(K.boxGeo(0.14, 0.14, 1.7), mat(0x2a2234, { rough: 0.85 }));
          arm.position.set(lx, 5.5, lz + 0.7);
          G.add(arm);
          var swing = new THREE.Group();
          swing.position.set(lx, 5.45, lz + 1.4);
          G.add(swing);
          var cord = new THREE.Mesh(K.boxGeo(0.04, 0.5, 0.04), mat(0x1a1826)); cord.position.y = -0.25; swing.add(cord);
          var lantern = new THREE.Mesh(K.cylGeo(0.3, 0.3, 0.62, 8), new THREE.MeshStandardMaterial({ color: theme.lantern, emissive: theme.lantern, emissiveIntensity: 0.85, roughness: 0.6 }));
          lantern.position.y = -0.78; swing.add(lantern);
          var lcap = new THREE.Mesh(K.coneGeo(0.36, 0.2, 8), mat(0x1a1826)); lcap.position.y = -0.4; swing.add(lcap);
          var lure = new THREE.Sprite(new THREE.SpriteMaterial({ map: lanternGlowTex, color: theme.lantern, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }));
          lure.scale.set(2.6, 2.6, 1); lure.position.y = -0.78; swing.add(lure);
          swayers.push({ o: swing, ph: rnd() * TAU, amp: 0.12 + rnd() * 0.08 });
          flames.push({ s: lure, ph: rnd() * TAU, sw: swing, baseOpacity: 0.75 });
        }

        // ── 근경: 울타리 · 돌등대 · 바위 · 풀 (z=-8) ──
        var fenceM = mat(0x2a2a3e, { rough: 0.85 });
        for (var fx2 = -20; fx2 < len + 40; fx2 += 7) {
          if (Math.floor(fx2 / 7) % 2 === 0) continue;
          var p1 = new THREE.Mesh(boxGeo(0.16, 1.15, 0.16), fenceM); p1.position.set(fx2, 0.58, -8); G.add(p1);
          var rail = new THREE.Mesh(boxGeo(7.0, 0.12, 0.1), fenceM); rail.position.set(fx2 + 3.5, 0.86, -8); G.add(rail);
        }
        var bushM = mat(theme.grass, { rough: 0.9, flat: true });
        for (var gx = -24; gx < len + 40; gx += 5 + rnd() * 4) {
          var bsh = new THREE.Mesh(K.geo('acBush', function () { return new THREE.IcosahedronGeometry(0.8, 0); }), bushM);
          bsh.position.set(gx, 0.35, -8.5 - rnd() * 1.5);
          bsh.scale.set(1 + rnd() * 0.7, 0.6 + rnd() * 0.4, 0.8);
          G.add(bsh);
        }
        for (var sx = -20; sx < len + 40; sx += 18 + rnd() * 10) {
          var stone = new THREE.Mesh(K.cylGeo(0.3, 0.5, 1.4, 7), mat(0x6a6e82, { rough: 0.9, flat: true }));
          stone.position.set(sx, 0.7, -7.2);
          G.add(stone);
          var sTop = new THREE.Mesh(K.boxGeo(0.8, 0.24, 0.8), mat(0x8a8ea2, { rough: 0.85 }));
          sTop.position.set(sx, 1.5, -7.2);
          G.add(sTop);
          var sGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: lanternGlowTex, color: theme.lantern, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
          sGlow.scale.set(1.8, 1.8, 1); sGlow.position.set(sx, 1.85, -7.2);
          G.add(sGlow);
          flames.push({ s: sGlow, ph: rnd() * TAU, baseOpacity: 0.55 });
        }

        // ── 바닥 (길) ──
        var ground = new THREE.Mesh(new THREE.PlaneGeometry(len + 90, 12),
          new THREE.MeshStandardMaterial({ color: theme.ground, roughness: 0.95 }));
        ground.rotation.x = -Math.PI / 2;
        ground.position.set(len / 2, 0, 1.5);
        G.add(ground);
        // 길 앞쪽 흙 단면 + 네온 라인
        var edge = new THREE.Mesh(K.boxGeo(len + 90, 0.55, 0.3), mat(0x141a2c, { rough: 0.9 }));
        edge.position.set(len / 2, -0.27, 7.4);
        G.add(edge);
        var edgeLine = new THREE.Mesh(K.boxGeo(len + 90, 0.09, 0.34), new THREE.MeshBasicMaterial({ color: theme.groundEdge }));
        edgeLine.position.set(len / 2, 0.04, 7.25);
        G.add(edgeLine);
        // 바닥 돌길 줄무늬 (앞쪽 가장자리)
        for (var rx = -30; rx < len + 50; rx += 9) {
          var patch = new THREE.Mesh(K.boxGeo(5.4, 0.05, 1.7), mat(0x000000, { basic: true, opacity: 0.12 }));
          patch.position.set(rx, 0.03, 6.2);
          G.add(patch);
        }
        // 풀숲 (앞쪽)
        for (var fx3 = -30; fx3 < len + 50; fx3 += 1.6 + rnd() * 1.8) {
          var tuft = new THREE.Mesh(K.coneGeo(0.16, 0.42 + rnd() * 0.4, 4), mat(theme.grass, { rough: 0.9 }));
          tuft.position.set(fx3, 0.2, 7.0 + rnd() * 0.5);
          G.add(tuft);
        }

        // ── 발판 (뜰/나무 발판) — 캐릭터·적(z=0) 뒤쪽(z=-1)에 두어 발판이 적을 가리지 않게 ──
        var nPlat = 5 + Math.floor(stage / 2);
        for (var pi = 0; pi < nPlat; pi++) {
          var px = 14 + pi * ((len - 26) / nPlat) + rnd() * 4;
          var py = 2.2 + (pi % 2) * 1.3 + Math.floor(rnd() * 2) * 0.5;
          var pw = 4.4 + rnd() * 1.8;
          var plat = new THREE.Mesh(K.boxGeo(pw, 0.34, 1.7), mat(0x5a3e2a, { rough: 0.88 }));
          plat.position.set(px, py, -1.0);
          G.add(plat);
          var pTop = new THREE.Mesh(K.boxGeo(pw, 0.08, 1.76), mat(theme.accent, { basic: true, opacity: 0.7 }));
          pTop.position.set(px, py + 0.2, -1.0);
          G.add(pTop);
          for (var leg = -1; leg <= 1; leg += 2) {
            var lpill = new THREE.Mesh(K.boxGeo(0.16, py, 0.16), mat(0x3a2a1c, { rough: 0.9 }));
            lpill.position.set(px + leg * (pw / 2 - 0.3), py / 2, -1.0);
            G.add(lpill);
          }
          platforms.push({ x: px, y: py + 0.24, w: pw });
        }

        // ── 메탈슬러그식 지상 장애물: 밟고 올라서고 부술 수 있는 상자·바리게이트·석단 (z=0) ──
        function addObstacle(type, ox, top, ow, oh, breakable, hp) {
          var og = new THREE.Group();
          if (type === 'crate') {
            var wood = mat(0x9a6636, { rough: 0.86 });
            var woodD = mat(0x5a351c, { rough: 0.9 });
            var woodL = mat(0xd6a05a, { rough: 0.78 });
            var body = new THREE.Mesh(boxGeo(ow - 0.14, oh - 0.14, 1.34), wood); body.position.set(0, oh / 2, 0); og.add(body);
            var topSlab = new THREE.Mesh(boxGeo(ow, 0.14, 1.44), woodL); topSlab.position.set(0, oh - 0.07, 0); og.add(topSlab);
            var botSlab = new THREE.Mesh(boxGeo(ow, 0.14, 1.44), woodD); botSlab.position.set(0, 0.07, 0); og.add(botSlab);
            for (var side = -1; side <= 1; side += 2) {
              var vpost = new THREE.Mesh(boxGeo(0.16, oh, 1.46), woodD);
              vpost.position.set(side * (ow / 2 - 0.1), oh / 2, 0); og.add(vpost);
            }
            var diagLen = Math.sqrt((ow - 0.3) * (ow - 0.3) + (oh - 0.25) * (oh - 0.25));
            var diagA = Math.atan2(oh - 0.25, ow - 0.3);
            for (var dz = 0; dz < 2; dz++) {
              var diag = new THREE.Mesh(boxGeo(diagLen, 0.13, 0.08), woodL);
              diag.position.set(0, oh / 2, 0.7 * (dz === 0 ? 1 : -1));
              diag.rotation.z = dz === 0 ? diagA : -diagA; og.add(diag);
            }
            var bandM = mat(0xc9c9d8, { metal: 0.55, rough: 0.4 });
            for (var bi = -1; bi <= 1; bi += 2) {
              var band = new THREE.Mesh(boxGeo(0.11, oh - 0.18, 1.48), bandM);
              band.position.set(bi * (ow * 0.3), oh / 2, 0); og.add(band);
            }
            var topTrim = new THREE.Mesh(boxGeo(ow + 0.08, 0.06, 1.48), new THREE.MeshBasicMaterial({ color: theme.accent }));
            topTrim.position.set(0, oh + 0.035, 0); og.add(topTrim);
          } else if (type === 'barricade') {
            var wd = mat(0x6a4428, { rough: 0.9 });
            var wl = mat(0xb07a44, { rough: 0.82 });
            for (var pi2 = -1; pi2 <= 1; pi2 += 2) {
              var bpost = new THREE.Mesh(boxGeo(0.28, oh + 0.3, 0.4), wd);
              bpost.position.set(pi2 * (ow / 2 - 0.24), (oh + 0.3) / 2 - 0.1, 0); og.add(bpost);
              var bcap = new THREE.Mesh(K.coneGeo(0.26, 0.34, 4), mat(0xffc83d, { rough: 0.5, metal: 0.3 }));
              bcap.position.set(pi2 * (ow / 2 - 0.24), oh + 0.2, 0); og.add(bcap);
            }
            for (var pj = 0; pj < 2; pj++) {
              var plank = new THREE.Mesh(boxGeo(ow, 0.38, 0.3), pj === 0 ? wl : wd);
              plank.position.set(0, 0.36 + pj * 0.58, 0.05); og.add(plank);
            }
            var topRail = new THREE.Mesh(boxGeo(ow + 0.12, 0.16, 0.42), mat(0xffd24a, { rough: 0.55 }));
            topRail.position.set(0, oh + 0.02, 0); og.add(topRail);
            for (var st = -2; st <= 2; st++) {
              var stripe = new THREE.Mesh(boxGeo(0.32, 0.17, 0.44), mat(0x2a2230, { basic: true }));
              stripe.position.set(st * (ow / 5.3), oh + 0.02, 0); stripe.rotation.z = 0.55; og.add(stripe);
            }
            var brace = new THREE.Mesh(boxGeo(Math.sqrt((ow - 0.6) * (ow - 0.6) + 0.7 * 0.7), 0.13, 0.16), wd);
            brace.position.set(0, 0.66, 0.2); brace.rotation.z = Math.atan2(0.7, ow - 0.6); og.add(brace);
          } else {
            // 석단: 부서지지 않는 단단한 발판
            var stoneM = mat(0x6c7488, { rough: 0.92, flat: true });
            var stoneD = mat(0x454c60, { rough: 0.95, flat: true });
            var stoneL = mat(0x9aa2b8, { rough: 0.85, flat: true });
            var sbody = new THREE.Mesh(boxGeo(ow - 0.1, oh - 0.12, 1.36), stoneM); sbody.position.set(0, (oh - 0.12) / 2, 0); og.add(sbody);
            var stop = new THREE.Mesh(boxGeo(ow, 0.2, 1.48), stoneL); stop.position.set(0, oh - 0.1, 0); og.add(stop);
            var sbase = new THREE.Mesh(boxGeo(ow + 0.12, 0.16, 1.52), stoneD); sbase.position.set(0, 0.08, 0); og.add(sbase);
            for (var cr = -1; cr <= 1; cr += 2) {
              var crack = new THREE.Mesh(boxGeo(0.1, oh * 0.55, 0.08), stoneD);
              crack.position.set(cr * (ow * 0.2), oh * 0.48, 0.69); crack.rotation.z = cr * 0.28; og.add(crack);
            }
            var edge2 = new THREE.Mesh(boxGeo(ow + 0.05, 0.055, 1.5), new THREE.MeshBasicMaterial({ color: theme.accent }));
            edge2.position.set(0, oh + 0.025, 0); og.add(edge2);
          }
          og.position.set(ox, 0, 0);
          G.add(og);
          var support = { x0: ox - ow / 2 + 0.55, x1: ox + ow / 2 - 0.55, y: top, alive: true };
          var ob = {
            kind: type, x: ox, top: top, w: ow, h: oh, hp: hp, maxHp: hp, breakable: breakable,
            mesh: og, alive: true, hitT: 0, swingId: -1, support: support
          };
          support.ob = ob;
          obstacles.push(ob);
          return ob;
        }

        var obx = 17 + rnd() * 4;
        while (obx < len - 12) {
          var clash = false;
          for (var ck = 0; ck < platforms.length; ck++) {
            var pl0 = platforms[ck];
            if (Math.abs(obx - pl0.x) < pl0.w / 2 + 3.6) { clash = true; break; }
          }
          if (!clash) {
            var oRoll = rnd();
            if (oRoll < 0.42) addObstacle('crate', obx, 1.8, 2.3, 1.8, true, 3);
            else if (oRoll < 0.72) addObstacle('barricade', obx, 1.35, 3.0, 1.35, true, 4);
            else addObstacle('stone', obx, 1.25, 2.7, 1.25, false, 999);
          }
          obx += 14 + rnd() * 7;
        }

        // ── 전경 실루엣 (z=+8.6) ──
        var fgM = mat(0x0a0e1c, { rough: 1 });
        for (var fgx = -30; fgx < len + 60; fgx += 3.2 + rnd() * 3.5) {
          var fgs = new THREE.Mesh(K.coneGeo(0.26 + rnd() * 0.25, 0.9 + rnd() * 0.8, 4), fgM);
          fgs.position.set(fgx, 0.3, 8.6 + rnd() * 0.8);
          G.add(fgs);
        }

        // ── 떠다니는 꽃잎 / 반딧불 ──
        var petals = [];
        var petalTex = K.canvasTex(32, 32, function (c) {
          c.fillStyle = 'rgba(255,255,255,1)';
          c.beginPath(); c.ellipse(16, 16, 13, 7, 0.6, 0, TAU); c.fill();
        });
        for (var pt = 0; pt < 34; pt++) {
          var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: petalTex, color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false }));
          var sc = 0.25 + rnd() * 0.35;
          sp.scale.set(sc * 1.5, sc, 1);
          sp.position.set(rnd() * 44 - 22, 2 + rnd() * 12, -14 + rnd() * 22);
          sp.material.color.set(theme.petal);
          sp.userData = { vx: -(0.8 + rnd() * 1.6) * theme.petalDrift, vy: -(0.5 + rnd() * 0.7), sw: rnd() * TAU, swSpd: 1 + rnd() * 2, baseY: sp.position.y };
          G.add(sp);
          petals.push(sp);
        }

        world = {
          group: G, len: len, theme: theme, platforms: platforms, obstacles: obstacles, swayers: swayers, flames: flames, petals: petals,
          stage: stage
        };
      }

      /* ── 상태 ─────────────────────────────────── */
      var state = null;
      var keys = {};
      var ac = new AbortController();
      var destroyed = false;
      var rafId = 0;
      var lastTs = 0;
      var camX = 6;
      var camLock = null;
      var camShake = 0;
      var enemies = [];
      var enemySeq = 0;
      var shurikens = [];
      var jumpRings = [];
      function spawnJumpRing(x, y) {
        var m = new THREE.Mesh(K.geo('acJumpRing', function () { return new THREE.PlaneGeometry(1, 1); }),
          new THREE.MeshBasicMaterial({ map: jumpRingTex, color: 0xbff6ff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
        m.position.set(x, y, 0.75);
        m.scale.set(0.45, 0.45, 1);
        scene.add(m);
        jumpRings.push({ m: m, t: 0, life: 0.34 });
      }
      function updateJumpRings(dt) {
        for (var i = jumpRings.length - 1; i >= 0; i--) {
          var r = jumpRings[i];
          r.t += dt;
          var p = clamp(r.t / r.life, 0, 1);
          var sc = 0.45 + p * 2.4;
          r.m.scale.set(sc, sc, 1);
          r.m.material.opacity = 0.95 * (1 - p) * (1 - p);
          if (r.t >= r.life) { scene.remove(r.m); r.m.material.dispose(); jumpRings.splice(i, 1); }
        }
      }
      var gems = [];
      var items = [];
      var shocks = [];
      var warns = [];
      var boss = null;

      function newState() {
        return {
          status: 'playing', time: 0, score: 0, stage: 1, lives: 3, invuln: 0,
          phase: 'run', hero: {
            x: 4, y: 0, vx: 0, vy: 0, facing: 1, onGround: true, jumps: 0, walk: 0,
            sliding: 0, attackT: 0, attackCd: 0, throwCd: 0, aimT: 0, swingId: 0,
            landT: 0, hurtT: 0, spinT: 0, stepT: 0, aimX: 1, aimY: 0
          },
          clearT: 0, bossIntro: 0, banner: null, bannerT: 0,
          kills: 0, parries: 0, combo: 0, comboT: 0, powerT: 0,
          nextParaX: 13, paraSpawned: 0
        };
      }

      function banner(text, kind, dur) {
        state.banner = { text: text, kind: kind || '', dur: dur || 1.8 };
        state.bannerT = 0;
        bannerEl.textContent = text;
        bannerEl.className = 'ac-banner show ' + (kind || '');
      }
      function hideBanner() { bannerEl.className = 'ac-banner'; }

      function popText(text, color, wx, wy) {
        var el = document.createElement('div');
        el.className = 'ac-pop';
        el.textContent = text;
        el.style.color = color || '#ffe27a';
        if (wx !== undefined) {
          var r = wrap.getBoundingClientRect();
          var scale = r.width / 22.6;   // 대략 화면 px 비율
          var sx = r.width / 2 + (wx - camX) * scale;
          var sy = r.height * 0.56 - ((wy === undefined ? 1.6 : wy) - 4.4) * scale;
          el.style.left = clamp(sx, 30, r.width - 30) + 'px';
          el.style.top = clamp(sy, 40, r.height - 30) + 'px';
          el.style.position = 'absolute';
          el.style.transform = 'translate(-50%,-50%)';
        }
        popsEl.appendChild(el);
        window.setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 850);
      }

      /* ── 스테이지 시작 ────────────────────────── */
      function applyBox(tag) {
        tag.removeAttribute('data-meshbox');
        if (isSlashActive(state.hero)) {
          tag.setAttribute('data-meshbox', 'atk');
        }
      }

      function removeShuriken(s) {
        scene.remove(s.mesh);
        if (s.mesh && s.mesh.userData && s.mesh.userData.disposeMats) {
          for (var d = 0; d < s.mesh.userData.disposeMats.length; d++) s.mesh.userData.disposeMats[d].dispose();
        }
        if (s.trail) for (var i = 0; i < s.trail.length; i++) {
          scene.remove(s.trail[i]);
          if (s.trail[i].material) s.trail[i].material.dispose();
        }
      }

      function clearDynamic() {
        for (var i = 0; i < enemies.length; i++) scene.remove(enemies[i].mesh);
        enemies.length = 0;
        for (var j = 0; j < shurikens.length; j++) removeShuriken(shurikens[j]);
        shurikens.length = 0;
        for (var jr = 0; jr < jumpRings.length; jr++) { scene.remove(jumpRings[jr].m); jumpRings[jr].m.material.dispose(); }
        jumpRings.length = 0;
        for (var k = 0; k < gems.length; k++) scene.remove(gems[k].mesh);
        gems.length = 0;
        for (var it = 0; it < items.length; it++) scene.remove(items[it].mesh);
        items.length = 0;
        for (var s = 0; s < shocks.length; s++) scene.remove(shocks[s].fx ? shocks[s].fx.g : shocks[s].mesh);
        shocks.length = 0;
        for (var w = 0; w < warns.length; w++) scene.remove(warns[w].g);
        warns.length = 0;
        if (boss) {
          if (boss.landMark) scene.remove(boss.landMark);
          scene.remove(boss.mesh); boss = null;
        }
        clearParts();
      }

      /* ── 바닥 충격파 · 예고 표식 빌더 ─────────────── */
      function makeShockFx(dir, big) {
        var g = new THREE.Group();
        var crest = new THREE.Mesh(K.geo('acShockCrest', function () { return new THREE.PlaneGeometry(1.8, 1.8); }),
          new THREE.MeshBasicMaterial({ map: shockTex, color: 0xffffff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
        crest.position.y = 0.82; crest.scale.set(dir, 1, 1); g.add(crest);
        var crest2 = new THREE.Mesh(K.geo('acShockCrest', function () { return new THREE.PlaneGeometry(1.8, 1.8); }),
          new THREE.MeshBasicMaterial({ map: shockTex, color: 0xffd27a, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
        crest2.position.set(-dir * 0.32, 0.68, 0.02); crest2.scale.set(dir * 0.82, 0.82, 1); g.add(crest2);
        var glow = new THREE.Sprite(new THREE.SpriteMaterial({
          map: K.glowTexture('rgba(255,200,110,.95)'), color: 0xffb040, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false
        }));
        glow.scale.set(3.1, 2.4, 1); glow.position.set(0, 0.7, -0.05); g.add(glow);
        // 예고 표식 (warn 단계에서만 보임): 경고 삼각형 + 지면 경고선 + 셰브론 화살표
        var warnG = new THREE.Group();
        var sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: warnTex, transparent: true, depthWrite: false }));
        sign.scale.set(1.35, 1.35, 1); sign.position.set(dir * 0.85, 2.1, 0.12); warnG.add(sign);
        var wglow = new THREE.Sprite(new THREE.SpriteMaterial({
          map: K.glowTexture('rgba(255,220,120,.95)'), color: 0xffc030, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false
        }));
        wglow.scale.set(3.4, 3.4, 1); wglow.position.set(dir * 0.85, 1.9, 0.06); warnG.add(wglow);
        var band = new THREE.Mesh(K.boxGeo(3.2, 0.16, 0.5), new THREE.MeshBasicMaterial({ color: 0xffc030, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
        band.position.set(dir * 2.0, 0.12, 0.5); warnG.add(band);
        var band2 = new THREE.Mesh(K.boxGeo(3.2, 0.07, 0.5), new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
        band2.position.set(dir * 2.0, 0.22, 0.5); warnG.add(band2);
        var chevs = [];
        for (var i = 0; i < 3; i++) {
          var ch = new THREE.Sprite(new THREE.SpriteMaterial({ map: chevTex, color: 0xffd23d, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
          ch.center.set(0.5, 0.5); ch.scale.set(0.85, 0.85, 1);
          ch.material.rotation = dir > 0 ? 0 : Math.PI;
          ch.position.set(dir * (0.95 + i * 0.85), 0.66, 0.55);
          warnG.add(ch); chevs.push(ch);
        }
        g.add(warnG);
        crest.visible = false; crest2.visible = false; glow.visible = false;
        return { g: g, crest: crest, crest2: crest2, glow: glow, warnG: warnG, sign: sign, wglow: wglow, band: band, band2: band2, chevs: chevs };
      }

      function spawnDashWarn(b) {
        var g = new THREE.Group();
        var mats = [];
        var len = 9;
        var band = new THREE.Mesh(K.boxGeo(len, 0.18, 0.5), new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
        band.position.set(b.dir * len / 2, 0.16, 0.55); g.add(band); mats.push({ m: band.material, base: 0.85 });
        for (var i = 0; i < 5; i++) {
          var ch = new THREE.Sprite(new THREE.SpriteMaterial({ map: chevTex, color: 0xffb030, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
          ch.center.set(0.5, 0.5); ch.scale.set(1.2, 1.2, 1);
          ch.material.rotation = b.dir > 0 ? 0 : Math.PI;
          ch.position.set(b.dir * (1.2 + i * 1.8), 0.95, 0.6);
          g.add(ch); mats.push({ m: ch.material, base: 0.95 });
        }
        g.position.set(b.x, 0, 0);
        scene.add(g);
        warns.push({ g: g, mats: mats, t: 0, life: 0.6 });
      }

      function makeLandMark(x) {
        var g = new THREE.Group();
        var mats = [];
        var beam = new THREE.Mesh(K.boxGeo(0.42, 3.6, 0.42), new THREE.MeshBasicMaterial({ color: 0xff4a3a, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false }));
        beam.position.set(0, 1.8, 0.5); g.add(beam); mats.push({ m: beam.material, base: 0.42 });
        var glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.glowTexture('rgba(255,130,90,.95)'), color: 0xff5a3a, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
        glow.scale.set(4.4, 4.4, 1); glow.position.set(0, 0.5, 0.48); g.add(glow); mats.push({ m: glow.material, base: 0.8 });
        var sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: warnTex, transparent: true, depthWrite: false }));
        sign.scale.set(1.6, 1.6, 1); sign.position.set(0, 2.7, 0.62); g.add(sign); mats.push({ m: sign.material, base: 1 });
        g.position.set(x, 0, 0);
        g.userData.mats = mats;
        scene.add(g);
        return g;
      }

      function updateWarns(dt) {
        for (var i = warns.length - 1; i >= 0; i--) {
          var w = warns[i];
          w.t += dt;
          var k = clamp(1 - w.t / w.life, 0, 1);
          for (var j = 0; j < w.mats.length; j++) w.mats[j].m.opacity = w.mats[j].base * (0.55 + 0.45 * Math.abs(Math.sin(w.t * 22))) * k;
          if (w.t >= w.life) { scene.remove(w.g); warns.splice(i, 1); }
        }
      }

      function spawnEnemy(kind, x, y, support) {
        var mesh = makeGrunt(kind);
        var sy = support ? support.y : (y || 0);
        mesh.position.set(x, sy, 0);
        scene.add(mesh);
        var hp = kind === 'brute' ? 7 : kind === 'para' ? 3 : kind === 'thrower' ? 3 : 3;
        hp += (state.stage - 1) * (kind === 'brute' ? 2 : 1);
        var e = {
          id: ++enemySeq, kind: kind, mesh: mesh, x: x, y: sy, facing: -1,
          hp: hp, maxHp: hp, speed: kind === 'brute' ? 1.5 : kind === 'thrower' ? 1.9 : kind === 'para' ? 2.15 : 2.3,
          t: rand(0, 4), walk: rand(0, TAU), hitT: 0, atkCd: rand(0.6, 1.6), throwCd: 1.2 + rand(0, 1),
          dead: false, alerted: false, swingId: -1, slamCd: 0, slamWind: 0, throwWind: 0,
          support: support || null, air: false, falling: false, vy: 0, chute: null, drift: 0,
          x0: support ? support.x0 : null, x1: support ? support.x1 : null
        };
        // 보스전 진입 전에 남아 있지 않도록 지원 발판은 활성 상태여야 함
        if (e.support && e.support.alive === false) e.support = null;
        mesh.position.set(e.x, e.y, 0);
        enemies.push(e);
        return e;
      }

      function spawnParatrooper() {
        var h = state.hero;
        var len = world.len;
        var sx = clamp(h.x + 10.5 + rand(0, 1.8), 7, len + 6);
        var mesh = makeGrunt('para');
        var chute = makeParachute();
        mesh.add(chute);
        var sy = 6.5 + rand(0, 0.85);
        mesh.position.set(sx, sy, 0);
        scene.add(mesh);
        var hp = 3 + Math.floor((state.stage - 1) * 0.5);
        var e = {
          id: ++enemySeq, kind: 'para', mesh: mesh, x: sx, y: sy, facing: -1,
          hp: hp, maxHp: hp, speed: 2.15,
          t: rand(0, 4), walk: rand(0, TAU), hitT: 0, atkCd: 1.2, throwCd: 1.5,
          dead: false, alerted: true, swingId: -1, slamCd: 0, slamWind: 0, throwWind: 0,
          support: null, air: true, falling: false, vy: 0, chute: chute,
          drift: (h.x < sx ? -1 : 1) * (0.65 + rand(0, 0.45)), x0: null, x1: null,
          paraPhase: rand(0, TAU)
        };
        enemies.push(e);
        state.paraSpawned += 1;
        popText('낙하산 부대!', '#ffd27a', sx, 8.7);
        return e;
      }

      function landParatrooper(e) {
        e.air = false;
        e.y = 0; e.vy = 0;
        if (e.chute) {
          burst(e.x, 3.2, 0xffe2a0, 6, 3);
          e.mesh.remove(e.chute);
          e.chute = null;
        }
        e.alerted = true;
        burst(e.x, 0.8, 0xffc83d, 10, 6);
        camShake = Math.max(camShake, 0.22);
        popText('낙하산 착지!', '#ffd27a', e.x, e.y + 2.3);
      }

      function spawnStageEnemies(len) {
        var rnd = mulberry(4400 + state.stage * 91);
        var x = 16;
        var guard = 0;
        while (x < len - 12 && guard++ < 80) {
          var roll = rnd();
          var kind = roll < 0.18 + state.stage * 0.03 ? 'thrower' : roll < 0.34 + state.stage * 0.04 ? 'brute' : 'grunt';
          var n = 1 + (rnd() < 0.35 ? 1 : 0);
          for (var i = 0; i < n; i++) {
            spawnEnemy(kind, x + i * 1.6 * (kind === 'brute' ? 1.4 : 1), 0);
          }
          x += 5.6 + rnd() * 4.2 - Math.min(2.4, state.stage * 0.4);
        }
        // ── 발판 위·장애물 위에 대기/순찰하는 적 배치 ──
        var rnd2 = mulberry(7100 + state.stage * 53);
        for (var pi = 0; pi < world.platforms.length; pi++) {
          var pl = world.platforms[pi];
          if (rnd2() > 0.74) continue;
          var pk = rnd2() < 0.4 ? 'thrower' : rnd2() < 0.3 ? 'brute' : 'grunt';
          var sup = { x0: pl.x - pl.w / 2 + 0.6, x1: pl.x + pl.w / 2 - 0.6, y: pl.y, alive: true };
          spawnEnemy(pk, pl.x, pl.y, sup);
        }
        for (var oi = 0; oi < world.obstacles.length; oi++) {
          var ob = world.obstacles[oi];
          if (!ob.alive || rnd2() > 0.68) continue;
          var ok = ob.kind === 'stone' ? (rnd2() < 0.5 ? 'thrower' : 'grunt') : (rnd2() < 0.55 ? 'grunt' : 'thrower');
          spawnEnemy(ok, ob.x, ob.top, ob.support);
        }
      }

      function startStage(n) {
        state.stage = n;
        state.phase = 'run';
        state.clearT = 0;
        state.bossIntro = 0;
        state.invuln = 1.0;
        state.powerT = 0;
        state.nextParaX = 13;
        state.paraSpawned = 0;
        state.lives = Math.min(3, state.lives + (n > 1 ? 1 : 0));
        clearDynamic();
        buildWorld(n);
        var len = world.len;
        camLock = null;
        state.hero.x = 4; state.hero.y = 0; state.hero.vx = 0; state.hero.vy = 0;
        state.hero.facing = 1; state.hero.onGround = true; state.hero.jumps = 0;
        state.hero.sliding = 0; state.hero.attackT = 0; state.hero.attackCd = 0; state.hero.throwCd = 0; state.hero.aimT = 0;
        state.hero.aimX = 1; state.hero.aimY = 0;
        camX = clamp(state.hero.x, 8, len - 8);
        spawnStageEnemies(len);
        bossBar.hidden = true;
        banner('STAGE ' + n + ' · ' + world.theme.name, 'stage', 2.0);
        updateHud();
      }

      function spawnBoss() {
        var len = world.len;
        state.phase = 'boss';
        state.powerT = 0;
        var bhp = 22 + (state.stage - 1) * 7;
        boss = {
          mesh: makeBoss(), x: len + 3, y: 0, hp: bhp, maxHp: bhp,
          t: 0, state: 'idle', stateT: 1.8, dir: -1, // faces left toward hero
          vx: 0, vy: 0, hitT: 0, swingId: -1, grounded: true, jumpT: 0, phase2: false,
          x0: len - 6, x1: len + 12, landMark: null, landMats: null
        };
        scene.add(boss.mesh);
        camLock = len + 2.5;
        bossBar.hidden = false;
        bossFill.style.width = '100%';
        banner('WARNING!! BOSS', 'boss', 2.0);
        popText('보스를 쓰러뜨려라!', '#ffb3a8', boss.x, 4);
      }

      /* ── 공격 · 패링 · 표창 ───────────────────── */
      function fireAimShot() {
        var h = state.hero;
        var ax = 0, ay = 0;
        if (keys.up) { ax = 0; ay = 1; }
        else if (keys.down && !h.onGround) { ax = 0; ay = -1; }
        else { ax = h.facing; ay = 0; }
        h.aimX = ax; h.aimY = ay;
        var powered = state.powerT > 0;
        h.throwCd = 0.26;
        h.aimT = 0.26;
        var spd = 20;
        var baseAng = Math.atan2(ay, ax);
        var angles = powered ? [-0.19, 0, 0.19] : [0];
        var sx = h.x + (ax !== 0 ? ax * 0.68 : 0);
        var sy = h.y + (ay < 0 ? 1.05 : ay > 0 ? 1.55 : 1.32);
        for (var i = 0; i < angles.length; i++) {
          var ang = baseAng + angles[i];
          spawnShuriken('player', sx, sy, Math.cos(ang) * spd, Math.sin(ang) * spd);
        }
        burst(sx, sy, powered ? 0xffe27a : 0x9fefff, powered ? 4 : 2, 2.6);
        camShake = Math.max(camShake, powered ? 0.12 : 0.07);
        if (powered && Math.random() < 0.35) popText('연속 표창!', '#ffe27a', sx, sy + 0.6);
      }

      // Z / ⚔ 칼 — 언제든 칼 베기 전용 (거리와 무관하게 항상 칼을 크게 휘두름 · 표창 패링 가능)
      function heroAttack() {
        var h = state.hero;
        if (state.status !== 'playing' || h.attackCd > 0) return;
        h.attackT = ATTACK_T;
        h.attackCd = 0.26;
        h.swingId += 1;
        h.sliding = 0;
        slashMesh.visible = true;
        slashMesh.material.opacity = 0;
        slashMesh.position.set(h.x + h.facing * 0.18, h.y + 1.38, 0.85);
        slashMesh.scale.set(h.facing, 1, 1);
        slashMesh.rotation.z = h.facing * (0.95 + 0.95);
        hudTick();
      }
      // X / E / Shift / 🌀 표창 — 언제든 표창 발사 전용 (↑ 위쪽 · 공중 ↓ 아래쪽 · 없으면 전방)
      function heroThrow() {
        var h = state.hero;
        if (state.status !== 'playing' || h.throwCd > 0) return;
        fireAimShot();
        hudTick();
      }
      function spawnShuriken(owner, x, y, vx, vy) {
        var isEnemy = owner === 'enemy';
        var isPower = !isEnemy && state.powerT > 0;
        var mesh = makeShurikenMesh(isEnemy ? 0xff9a6a : 0x7df3ff);
        mesh.position.set(x, y, 0.6);
        mesh.userData.thrown = true;
        if (isPower) mesh.scale.setScalar(1.25);
        scene.add(mesh);
        // 날아가는 방향이 한눈에 보이도록 밝은 궤적(트레일) 스프라이트
        var trail = [];
        for (var ti = 0; ti < 5; ti++) {
          var sp = new THREE.Sprite(new THREE.SpriteMaterial({
            map: isEnemy ? shEnemyTrailTex : shPlayerTrailTex,
            color: isEnemy ? 0xffa64a : 0x9fefff, transparent: true, opacity: 0.6,
            blending: THREE.AdditiveBlending, depthWrite: false
          }));
          sp.scale.set((1.05 - ti * 0.13) * (isPower ? 1.25 : 1), (0.52 - ti * 0.06) * (isPower ? 1.25 : 1), 1);
          sp.position.set(x, y, 0.55);
          if (isPower) sp.material.color.set(0xffd65a);
          sp.visible = false;
          scene.add(sp);
          trail.push(sp);
        }
        shurikens.push({ owner: owner, mesh: mesh, x: x, y: y, vx: vx, vy: vy, life: 2.2, t: 0, deflected: false, hitIds: {}, trail: trail, power: isPower });
      }

      function parryShuriken(s) {
        var h = state.hero;
        s.owner = 'player';
        s.deflected = true;
        s.life = 2.2;
        s.hitIds = {};
        // 가장 가까운 적/보스를 향해 유도
        var best = null, bestD = 1e9;
        for (var i = 0; i < enemies.length; i++) {
          var e = enemies[i];
          if (e.dead || Math.abs(e.x - h.x) > 14) continue;
          var dd = Math.abs(e.x - h.x) + Math.abs(e.y - h.y) * 2;
          if (dd < bestD) { bestD = dd; best = { x: e.x, y: e.y + 1.3 }; }
        }
        if (boss && !bossDead()) {
          var db = Math.abs(boss.x - h.x);
          if (db < bestD) { bestD = db; best = { x: boss.x, y: boss.y + 2.6 }; }
        }
        var spd = 20;
        if (best) {
          var dx = best.x - s.x, dy = best.y - s.y;
          var dl = Math.sqrt(dx * dx + dy * dy) || 1;
          s.vx = dx / dl * spd; s.vy = dy / dl * spd;
        } else {
          s.vx = -s.vx * 1.35; s.vy = -s.vy * 0.4;
        }
        // 이 표창만 플레이어(하늘색) 색으로 교체 — 공유 재질을 건드리지 않아 다른 표창 색이 변하지 않는다
        if (s.mesh && s.mesh.userData && s.mesh.userData.deflect) s.mesh.userData.deflect();
        if (s.trail) s.trail.forEach(function (sp) { if (sp.material) { sp.material.color.set(0x7df3ff); sp.material.map = shPlayerTrailTex; sp.material.needsUpdate = true; } });
        state.score += 150;
        state.parries += 1;
        state.combo += 1;
        state.comboT = 2.5;
        camShake = Math.max(camShake, 0.45);
        parryFlash.position.set(s.x, s.y, 1.2);
        parryFlash.material.opacity = 1;
        burst(s.x, s.y, 0xbff6ff, 10, 6);
        burst(s.x, s.y, 0xffe27a, 6, 5);
        popText('PARRY! +150', '#bff6ff', s.x, s.y + 0.8);
        parryCount += 1;
      }
      var parryCount = 0;

      function bossDead() { return !boss || boss.hp <= 0; }

      function damageEnemy(e, dmg, fromX) {
        if (e.dead) return;
        e.hp -= dmg;
        e.hitT = 0.16;
        e.alerted = true;
        if (!e.air && !e.support) e.x += (Math.abs(e.x - fromX) > 0.01 ? (e.x >= fromX ? 1 : -1) * 0.25 : 0);
        if (e.kind === 'para' && e.air) e.y -= 0.25;
        burst(e.x, e.y + 1.2, e.hitT > 0.1 ? 0xfff2b0 : 0xffffff, 6, 5);
        // 히트 스파크 한 번 더 (경쾌한 타격감)
        burst(e.x, e.y + 1.35, 0x9fefff, 3, 6);
        if (e.hp <= 0) {
          var wasAir = e.air && e.kind === 'para';
          if (wasAir) {
            burst(e.x, e.y + 3.2, 0xff8a5a, 10, 6);
            popText('낙하산 격추!', '#ffe27a', e.x, e.y + 2.6);
          }
          e.dead = true;
          e.air = false;
          state.kills += 1;
          state.combo += 1;
          state.comboT = 2.5;
          var baseSc = e.kind === 'brute' ? 260 : e.kind === 'para' ? (wasAir ? 240 : 160) : e.kind === 'thrower' ? 190 : 110;
          var sc = baseSc * (1 + Math.min(1, Math.floor(state.combo / 4) * 0.25));
          state.score += Math.round(sc);
          popText('+' + Math.round(sc), '#ffe27a', e.x, e.y + 1.8);
          burst(e.x, e.y + 1.2, 0xffc83d, 14, 8);
          burst(e.x, e.y + 1.0, 0xffffff, 8, 6);
          dropGem(e.x, e.y);
          if (Math.random() < 0.3) dropGem(e.x + 0.5, e.y + 0.2);
          maybeDropItem(e.x, e.y, wasAir);
          camShake = Math.max(camShake, 0.28);
          if (state.combo > 0 && state.combo % 5 === 0) popText(state.combo + ' COMBO!', '#ffd27a', e.x, e.y + 3.0);
        }
      }
      function dropGem(x, y) {
        var mesh = new THREE.Mesh(K.geo('acGem', function () { return new THREE.OctahedronGeometry(0.26, 0); }),
          mat(0xffe27a, { basic: true }));
        mesh.position.set(x, y + 1.0, 0.4);
        scene.add(mesh);
        gems.push({ mesh: mesh, x: x, y: y + 1.0, vy: 3.5, vx: rand(-1.5, 1.5), t: 0, life: 9 });
      }
      function dropItem(x, y, type) {
        var g = new THREE.Group();
        if (type === 'heart') {
          var hm = mat(0xff4d6d, { basic: true });
          var h1 = new THREE.Mesh(K.sphereGeo(0.21, 10), hm); h1.position.set(-0.14, 0.12, 0); g.add(h1);
          var h2 = h1.clone(); h2.position.x = 0.14; g.add(h2);
          var hc = new THREE.Mesh(K.coneGeo(0.3, 0.42, 8), hm); hc.rotation.z = Math.PI; hc.position.y = -0.19; g.add(hc);
          var hg = new THREE.Sprite(new THREE.SpriteMaterial({
            map: K.glowTexture('rgba(255,120,160,.95)'), color: 0xff7aa0, transparent: true, opacity: 0.85,
            blending: THREE.AdditiveBlending, depthWrite: false
          }));
          hg.scale.set(1.9, 1.9, 1); g.add(hg);
        } else {
          var ring = new THREE.Mesh(K.geo('acPowRing', function () { return new THREE.TorusGeometry(0.33, 0.105, 7, 16); }),
            mat(0xffd23d, { basic: true }));
          g.add(ring);
          var bar1 = new THREE.Mesh(boxGeo(0.58, 0.1, 0.1), mat(0xffffff, { basic: true }));
          g.add(bar1);
          var bar2 = bar1.clone(); bar2.rotation.z = Math.PI / 2; g.add(bar2);
          var pg = new THREE.Sprite(new THREE.SpriteMaterial({
            map: K.glowTexture('rgba(255,220,100,.95)'), color: 0xffd65a, transparent: true, opacity: 0.9,
            blending: THREE.AdditiveBlending, depthWrite: false
          }));
          pg.scale.set(2.1, 2.1, 1); g.add(pg);
        }
        g.position.set(x, y + 0.85, 0.5);
        scene.add(g);
        items.push({ mesh: g, x: x, y: y + 0.85, vx: rand(-1.2, 1.2), vy: 4.2, type: type, t: 0, life: 12 });
      }
      function maybeDropItem(x, y, air) {
        var r = Math.random();
        if (air) {
          if (r < 0.34) dropItem(x, y, 'heart');
          else if (r < 0.7) dropItem(x, y, 'power');
        } else {
          if (r < 0.13) dropItem(x, y, 'heart');
          else if (r < 0.25) dropItem(x, y, 'power');
        }
      }
      function damageObstacle(ob, dmg, fromX) {
        if (!ob || !ob.alive) return;
        if (!ob.breakable) {
          burst(ob.x, ob.top - 0.3, 0xdbe8ff, 4, 4);
          return;
        }
        ob.hp -= dmg;
        ob.hitT = 0.16;
        burst(ob.x, ob.top - Math.min(0.8, ob.h / 2), 0xd9a05a, 6, 5);
        burst(ob.x, ob.top - 0.2, 0xffe27a, 3, 6);
        if (ob.hp <= 0) {
          ob.alive = false;
          ob.support.alive = false;
          scene.remove(ob.mesh);
          state.score += 80;
          popText('파괴! +80', '#ffe27a', ob.x, ob.top + 0.8);
          burst(ob.x, ob.top * 0.65, 0xd9a05a, 20, 9);
          burst(ob.x, ob.top * 0.75, 0xffc83d, 10, 7);
          dropItem(ob.x, 0.4, Math.random() < 0.45 ? 'heart' : 'power');
          dropGem(ob.x - 0.45, 0.2); dropGem(ob.x + 0.45, 0.2);
          for (var e = 0; e < enemies.length; e++) {
            if (enemies[e].support === ob.support) {
              enemies[e].support = null; enemies[e].falling = true; enemies[e].vy = 0;
            }
          }
          camShake = Math.max(camShake, 0.34);
        }
      }
      function damageBoss(dmg) {
        if (!boss || boss.hp <= 0) return;
        boss.hp -= dmg;
        boss.hitT = 0.14;
        bossFill.style.width = Math.max(0, boss.hp / boss.maxHp * 100) + '%';
        burst(boss.x, boss.y + 2.4, 0xffd0a0, 5, 5);
        if (boss.hp <= 0) {
          boss.dead = true;
          var bx = boss.x, by = boss.y;
          scene.remove(boss.mesh);
          for (var i = 0; i < 6; i++) {
            burst(bx + rand(-2, 2), by + 1 + rand(0, 3), i % 2 ? 0xffc83d : 0xff6a4a, 12, 9);
          }
          state.score += 1500 * state.stage;
          state.kills += 1;
          popText('+' + (1500 * state.stage), '#ffe27a', bx, by + 3);
          camShake = 1.2;
          bossBar.hidden = true;
          stageClear();
        }
      }

      function hurtHero(fromX) {
        var h = state.hero;
        if (state.invuln > 0 || state.status !== 'playing') return;
        state.lives -= 1;
        state.invuln = 1.5;
        h.hurtT = 0.35;
        h.vx = (h.x < (fromX === undefined ? h.x : fromX) ? -1 : 1) * 0; // 자리 유지
        camShake = Math.max(camShake, 0.8);
        burst(h.x, h.y + 1.1, 0xff4d6d, 14, 7);
        popText('-1 ♥', '#ff6a80', h.x, h.y + 2.2);
        if (state.lives <= 0) { state.lives = 0; gameOver(); }
        updateHud();
      }

      function gameOver() {
        state.status = 'over';
        // 결과 화면·정지 중에 표창·잔상·고리·검기가 공중에 얼어붙어 남지 않도록 전부 정리
        for (var si = 0; si < shurikens.length; si++) removeShuriken(shurikens[si]);
        shurikens.length = 0;
        for (var jr = 0; jr < jumpRings.length; jr++) { scene.remove(jumpRings[jr].m); jumpRings[jr].m.material.dispose(); }
        jumpRings.length = 0;
        slashMesh.visible = false; slashMesh.material.opacity = 0;
        parryFlash.material.opacity = 0;
        heroMesh.rotation.z = 0;
        hideBanner();
        bossBar.hidden = true;
        var score = Math.floor(state.score);
        var isNew = score > storedBest;
        if (isNew) { storedBest = score; Arcade.storage.set(BEST_KEY, storedBest); }
        ovTitle.textContent = 'GAME OVER';
        ovSub.textContent = '스테이지 ' + state.stage + '에서 쓰러졌어요';
        ovScore.textContent = Arcade.fmtNumber(score) + '점';
        ovNewRec.hidden = !isNew;
        overlay.classList.add('show');
        updateHud();
      }
      function stageClear() {
        state.phase = 'clear';
        state.clearT = 0;
        state.score += 400 * state.stage;
        banner('STAGE ' + state.stage + ' CLEAR!', 'clear', 2.7);
      }
      function nextStage() { startStage(state.stage + 1); }

      function restart() {
        overlay.classList.remove('show');
        hideBanner();
        clearDynamic();
        state = newState();
        parryCount = 0;
        startStage(1);
      }

      /* ── 입력 ─────────────────────────────────── */
      // Space / ↑ / 모바일 점프 버튼: 누를 때마다 즉시 점프.
      // 지상 1단 → 공중에서 한 번 더 누르면 쿨타임 없이 바로 강한 2단 점프(빠른 두 번 연타도 OK).
      function jump() {
        var h = state.hero;
        if (state.status !== 'playing' || state.phase === 'clear') return;
        if (h.onGround) {
          h.vy = 11.8; h.onGround = false; h.jumps = 1; h.sliding = 0;
          return;
        }
        if (h.jumps < 2) {
          var second = h.jumps >= 1;   // 공중 2번째 점프면 강한 이단 점프
          h.jumps += 1;
          h.vy = second ? 13.2 : 11.6;
          h.sliding = 0;
          if (second) {
            h.spinT = JUMP_SPIN_T;
            spawnJumpRing(h.x, h.y + 0.55);
            burst(h.x, h.y + 0.5, 0xbff6ff, 12, 5.5);
            burst(h.x, h.y + 0.5, 0xffffff, 6, 3.4);
            camShake = Math.max(camShake, 0.14);
            popText('이단 점프!', '#9fefff', h.x, h.y + 2.2);
          } else {
            burst(h.x, h.y + 0.4, 0xbff6ff, 4, 2.8);
          }
        }
      }
      function slide() {
        var h = state.hero;
        if (!h.onGround || h.sliding > 0) return;
        h.sliding = 0.42;
        h.vx = h.facing * 10.5;
      }
      function onKeyDown(e) {
        var c = e.code;
        if (c === 'KeyZ' || c === 'KeyJ') { if (!e.repeat) heroAttack(); e.preventDefault(); return; }
        if (c === 'KeyX' || c === 'KeyE' || c === 'KeyF' || c === 'ShiftLeft' || c === 'ShiftRight') { if (!e.repeat) heroThrow(); e.preventDefault(); return; }
        if (c === 'ArrowLeft' || c === 'KeyA') { keys.left = true; e.preventDefault(); }
        else if (c === 'ArrowRight' || c === 'KeyD') { keys.right = true; e.preventDefault(); }
        else if (c === 'ArrowUp' || c === 'KeyW' || c === 'Space') { keys.up = true; if (!e.repeat) jump(); e.preventDefault(); }
        else if (c === 'ArrowDown' || c === 'KeyS') { keys.down = true; if (!e.repeat) slide(); e.preventDefault(); }
      }
      function onKeyUp(e) {
        var c = e.code;
        if (c === 'ArrowLeft' || c === 'KeyA') keys.left = false;
        else if (c === 'ArrowRight' || c === 'KeyD') keys.right = false;
        else if (c === 'ArrowUp' || c === 'KeyW' || c === 'Space') keys.up = false;
        else if (c === 'ArrowDown' || c === 'KeyS') keys.down = false;
      }
      window.addEventListener('keydown', onKeyDown, { signal: ac.signal });
      window.addEventListener('keyup', onKeyUp, { signal: ac.signal });
      window.addEventListener('blur', function () { keys.left = keys.right = keys.up = keys.down = false; }, { signal: ac.signal });

      root.querySelectorAll('.ac-move, .ac-act').forEach(function (btn) {
        var k = btn.getAttribute('data-k');
        if (k === 'left' || k === 'right') {
          btn.addEventListener('pointerdown', function (e) { e.preventDefault(); keys[k] = true; }, { signal: ac.signal });
          var off = function () { keys[k] = false; };
          btn.addEventListener('pointerup', off, { signal: ac.signal });
          btn.addEventListener('pointerleave', off, { signal: ac.signal });
          btn.addEventListener('pointercancel', off, { signal: ac.signal });
        } else if (k === 'jump') {
          btn.addEventListener('pointerdown', function (e) { e.preventDefault(); keys.up = true; jump(); }, { signal: ac.signal });
          var offJ = function () { keys.up = false; };
          btn.addEventListener('pointerup', offJ, { signal: ac.signal });
          btn.addEventListener('pointerleave', offJ, { signal: ac.signal });
          btn.addEventListener('pointercancel', offJ, { signal: ac.signal });
        } else if (k === 'attack') {
          btn.addEventListener('pointerdown', function (e) { e.preventDefault(); heroAttack(); }, { signal: ac.signal });
        } else if (k === 'throw') {
          btn.addEventListener('pointerdown', function (e) { e.preventDefault(); heroThrow(); }, { signal: ac.signal });
        } else if (k === 'slide') {
          btn.addEventListener('pointerdown', function (e) { e.preventDefault(); keys.down = true; slide(); }, { signal: ac.signal });
          var offD = function () { keys.down = false; };
          btn.addEventListener('pointerup', offD, { signal: ac.signal });
          btn.addEventListener('pointerleave', offD, { signal: ac.signal });
          btn.addEventListener('pointercancel', offD, { signal: ac.signal });
        }
        btn.addEventListener('contextmenu', function (e) { e.preventDefault(); }, { signal: ac.signal });
      });
      retryBtn.addEventListener('click', function () { restart(); retryBtn.blur(); }, { signal: ac.signal });

      /* ── 업데이트 ─────────────────────────────── */
      function updateHero(dt) {
        var h = state.hero;
        var len = world.len;
        var minX = state.phase === 'boss' ? len - 7 : 1.5;
        var maxX = state.phase === 'boss' ? len + 11 : len - 1;
        var mv = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        var accel = 1 - Math.pow(0.00005, dt);
        if (h.sliding > 0) {
          h.sliding -= dt;
          h.vx = lerp(h.vx, h.facing * 9.5, accel);
          if (h.sliding <= 0) h.vx *= 0.6;
        } else {
          var target = mv * 7.6;
          h.vx = lerp(h.vx, target, accel);
          if (mv !== 0 && h.attackT <= 0.15) h.facing = mv;
        }
        if (h.attackT > 0) {
          h.attackT -= dt;
          // 공격 중에는 살짝 앞으로
          if (h.onGround) h.vx = lerp(h.vx, mv * 2.2, 1 - Math.pow(0.02, dt));
        }
        if (h.attackCd > 0) h.attackCd -= dt;
        if (h.throwCd > 0) h.throwCd -= dt;
        if (h.aimT > 0) h.aimT -= dt;
        if (h.hurtT > 0) h.hurtT -= dt;
        if (h.spinT > 0) h.spinT -= dt;

        // 수평 이동 (벽/맵 밖 제한 · 지상 장애물 옆면에 막힘)
        var prevX = h.x;
        h.x += h.vx * dt;
        if (h.x < minX) { h.x = minX; h.vx = 0; }
        if (h.x > maxX) { h.x = maxX; h.vx = 0; }
        var hr = 0.42;
        for (var oi = 0; oi < world.obstacles.length; oi++) {
          var ob = world.obstacles[oi];
          if (!ob.alive) continue;
          if (h.y >= ob.top - 0.2) continue; // 이미 윗면보다 높으면 통과/착지 가능
          if (h.x + hr > ob.x - ob.w / 2 && h.x - hr < ob.x + ob.w / 2) {
            if (prevX + hr <= ob.x - ob.w / 2 + 0.08) { h.x = ob.x - ob.w / 2 - hr; if (h.vx > 0) h.vx = 0; }
            else if (prevX - hr >= ob.x + ob.w / 2 - 0.08) { h.x = ob.x + ob.w / 2 + hr; if (h.vx < 0) h.vx = 0; }
            else { h.x = prevX; h.vx = 0; }
          }
        }

        // 점프 · 중력 · 장애물/발판 위 착지
        var prevY = h.y;
        h.vy -= 32 * dt;
        h.y += h.vy * dt;
        var landed = false;
        if (h.vy <= 0) {
          // 지상 장애물 윗면 (상자·바리게이트·석단)
          for (var oi2 = 0; oi2 < world.obstacles.length; oi2++) {
            var ob2 = world.obstacles[oi2];
            if (!ob2.alive) continue;
            if (Math.abs(h.x - ob2.x) <= ob2.w / 2 + 0.2 && prevY >= ob2.top - 0.07 && h.y <= ob2.top) {
              h.y = ob2.top; h.vy = 0; landed = true; break;
            }
          }
          // 공중 발판 위
          if (!landed) {
            for (var i = 0; i < world.platforms.length; i++) {
              var p = world.platforms[i];
              if (Math.abs(h.x - p.x) <= p.w / 2 + 0.25 && prevY >= p.y - 0.05 && h.y <= p.y) {
                h.y = p.y; h.vy = 0; landed = true; break;
              }
            }
          }
        }
        if (h.y <= 0) { h.y = 0; h.vy = 0; landed = true; }
        if (landed) {
          if (!h.onGround) { h.landT = 0.16; }
          h.onGround = true; h.jumps = 0;
        } else {
          h.onGround = false;
        }
        if (h.onGround) {
          var spd = Math.abs(h.vx);
          h.walk += dt * (2 + spd * 1.25);
        }
      }

      function updateSlashHits() {
        var h = state.hero;
        if (!isSlashActive(h)) return;
        for (var i = 0; i < enemies.length; i++) {
          var e = enemies[i];
          if (e.dead || e.swingId === h.swingId) continue;
          var dx = (e.x - h.x) * h.facing;
          if (dx < -0.4 || dx > 3.1) continue;
          // 석단·상자·발판 위에 올라선 적도 베기 범위에 들어오도록 높이 여유를 넓게 둔다
          if (Math.abs((e.y + 1.0) - (h.y + 1.25)) > 2.4) continue;
          e.swingId = h.swingId;
          damageEnemy(e, 3, h.x);
        }
        if (boss && boss.hp > 0 && boss.swingId !== h.swingId) {
          var bdx = (boss.x - h.x) * h.facing;
          if (bdx > -1.2 && bdx < 3.8 && Math.abs((boss.y + 2.2) - (h.y + 1.3)) < 3.2) {
            boss.swingId = h.swingId;
            damageBoss(3);
          }
        }
        // 상자·바리게이트 베어 부수기
        for (var o = 0; o < world.obstacles.length; o++) {
          var ob = world.obstacles[o];
          if (!ob.alive || ob.swingId === h.swingId) continue;
          var odx = (ob.x - h.x) * h.facing;
          if (odx > -0.4 && odx < ob.w / 2 + 1.15 && h.y < ob.top + 0.5 && h.y + 1.75 > 0) {
            ob.swingId = h.swingId;
            damageObstacle(ob, 3, h.x);
          }
        }
      }

      function updateEnemies(dt) {
        var h = state.hero;
        for (var i = enemies.length - 1; i >= 0; i--) {
          var e = enemies[i];
          if (e.dead) { scene.remove(e.mesh); enemies.splice(i, 1); continue; }
          e.t += dt;
          if (e.hitT > 0) e.hitT -= dt;
          // 발판/장애물 위 지지대 확인 · 부서진 장애물 위에 있으면 낙하
          if (e.support) {
            if (!e.support.alive) { e.support = null; e.falling = true; e.vy = 0; }
            else { e.x = clamp(e.x, e.support.x0, e.support.x1); e.y = e.support.y; }
          }
          if (e.falling) {
            e.vy -= 32 * dt;
            e.y += e.vy * dt;
            if (e.y <= 0) { e.y = 0; e.vy = 0; e.falling = false; }
          }
          // ── 낙하산 병사: 천천히 하강, 착지하면 지상 병사로 전환 ──
          if (e.air) {
            e.facing = h.x >= e.x ? 1 : -1;
            e.y -= 0.86 * dt;
            e.x += e.drift * dt + Math.sin(e.t * 2.1 + e.paraPhase) * 0.35 * dt;
            e.x = clamp(e.x, 2, world.len + 7);
            if (e.y <= 0.02) {
              landParatrooper(e);
            } else {
              e.mesh.position.set(e.x, e.y, 0);
              e.mesh.rotation.y = e.facing > 0 ? 0 : Math.PI;
              if (e.chute) {
                e.chute.rotation.z = Math.sin(e.t * 2.6 + e.paraPhase) * 0.13;
                e.chute.position.y = Math.sin(e.t * 3.1 + e.paraPhase) * 0.08;
              }
              var udA = e.mesh.userData;
              var wkA = Math.sin(e.t * 3.2) * 0.28;
              udA.legL.hp.rotation.z = wkA; udA.legR.hp.rotation.z = -wkA;
              udA.legL.kn.rotation.z = -0.25 - Math.max(0, wkA) * 0.3;
              udA.legR.kn.rotation.z = -0.25 - Math.max(0, -wkA) * 0.3;
              udA.armL.sh.rotation.z = -0.45; udA.armR.sh.rotation.z = 0.55;
              udA.hips.position.y = 0.92 + Math.sin(e.t * 3.2) * 0.03;
              if (udA.aura) udA.aura.material.opacity = 0.3 + Math.sin(e.t * 4) * 0.08;
              if (Math.abs(e.x - h.x) < 0.75 && Math.abs((e.y + 1.1) - (h.y + 1.0)) < 1.3 && h.sliding <= 0.1) hurtHero(e.x);
              continue;
            }
          }
          var dx = h.x - e.x;
          var adx = Math.abs(dx);
          // 근처에 오면 활성화
          if (!e.alerted && adx < 15 && state.phase === 'run') e.alerted = true;
          if (e.alerted && adx > 24) e.alerted = false;
          var prevXe = e.x;

          if (e.alerted) {
            e.facing = dx >= 0 ? 1 : -1;
            if (e.kind === 'thrower') {
              // 일정 거리 유지하며 표창 던지기 (0.42초 충전 예고 후 발사)
              if (adx < 6) e.x -= Math.sign(dx) * e.speed * dt;
              else if (adx > 11) e.x += Math.sign(dx) * e.speed * dt;
              e.walk += dt * 6;
              e.throwCd -= dt;
              if (e.throwWind > 0) {
                e.throwWind -= dt;
                if (e.throwWind <= 0) {
                  var sx = e.x + e.facing * 0.55, sy = e.y + 1.25;
                  var tx = h.x, ty = h.y + 1.1;
                  var ddx = tx - sx, ddy = ty - sy;
                  var dl = Math.sqrt(ddx * ddx + ddy * ddy) || 1;
                  var sp = 8.2 + state.stage * 0.35;
                  spawnShuriken('enemy', sx, sy, ddx / dl * sp, ddy / dl * sp);
                  burst(sx, sy, 0xffb060, 6, 4);
                }
              } else if (e.throwCd <= 0 && adx < 15 && Math.abs(h.y - e.y) < 4.5) {
                e.throwWind = 0.42;
                e.throwCd = Math.max(1.15, 1.9 - state.stage * 0.1) + rand(0, 0.4);
                popText('표창!', '#ffb066', e.x, e.y + 2.2);
              }
            } else if (e.kind === 'brute') {
              if (adx > 1.5 && e.slamWind <= 0) e.x += e.facing * e.speed * dt;
              e.walk += dt * 5;
              e.slamCd -= dt;
              if (e.slamWind > 0) {
                e.slamWind -= dt;
                if (e.slamWind <= 0) {
                  // 바닥 충격파 없이 눈앞의 도끼 강타만! (근접 범위 안의 플레이어만 피해)
                  var axeX = e.x + e.facing * 1.25;
                  burst(axeX, e.y + 1.0, 0xffb040, 9, 6);
                  burst(axeX, e.y + 1.1, 0xffffff, 4, 5);
                  camShake = Math.max(camShake, 0.28);
                  if (Math.abs(axeX - h.x) < 1.45 && Math.abs((e.y + 1.1) - (h.y + 1.0)) < 1.8) hurtHero(e.x);
                }
              } else if (adx < 2.5 && e.slamCd <= 0 && Math.abs(h.y - e.y) < 1.5) {
                e.slamCd = 2.2;
                e.slamWind = 0.55;
                popText('도끼 강타!', '#ffb066', e.x, e.y + 2.4);
              }
            } else {
              if (adx > 1.25) e.x += e.facing * e.speed * dt;
              e.walk += dt * 9;
            }
            e.x = clamp(e.x, 1, world.len + 12);
            if (e.support) { e.x = clamp(e.x, e.support.x0, e.support.x1); e.y = e.support.y; }
            else if (!e.falling) {
              // 지상 적도 장애물 옆면을 통과하지 못하게 막음
              var er = 0.45;
              for (var eo = 0; eo < world.obstacles.length; eo++) {
                var eob = world.obstacles[eo];
                if (!eob.alive || e.y >= eob.top - 0.15) continue;
                if (e.x + er > eob.x - eob.w / 2 && e.x - er < eob.x + eob.w / 2) {
                  if (prevXe + er <= eob.x - eob.w / 2 + 0.08) e.x = eob.x - eob.w / 2 - er;
                  else if (prevXe - er >= eob.x + eob.w / 2 - 0.08) e.x = eob.x + eob.w / 2 + er;
                  else e.x = prevXe;
                }
              }
            }
            var busy = e.slamWind > 0 || e.throwWind > 0;
            if (!busy && Math.abs(e.x - h.x) < 0.95 && Math.abs((e.y + 1.1) - (h.y + 1.0)) < 1.5 && h.sliding <= 0.1) hurtHero(e.x);
          }

          // ── 메시를 판정 위치에 정확히 동기화하고 옆모습 걷기 애니메이션 ──
          e.mesh.position.set(e.x, e.y, 0);
          e.mesh.rotation.y = e.facing > 0 ? 0 : Math.PI;
          var ud = e.mesh.userData;
          var wk = Math.sin(e.walk) * (e.alerted ? 0.75 : 0.2);
          ud.legL.hp.rotation.z = wk; ud.legR.hp.rotation.z = -wk;
          ud.legL.kn.rotation.z = -Math.max(0, wk) * 0.9;
          ud.legR.kn.rotation.z = -Math.max(0, -wk) * 0.9;
          ud.hips.position.y = 0.92 + Math.abs(Math.cos(e.walk)) * 0.04;
          ud.armL.sh.rotation.z = -wk * 0.6 + 0.1;
          var armRz = wk * 0.45 + 0.25;
          if (e.kind === 'brute' && e.slamWind > 0) armRz = -2.15;
          if (e.kind === 'thrower' && e.throwWind > 0) armRz = lerp(0.5, 2.3, 1 - e.throwWind / 0.42);
          ud.armR.sh.rotation.z = armRz;
          if (ud.aura) ud.aura.material.opacity = 0.26 + Math.sin(e.t * 4 + i) * 0.08 + (e.hitT > 0 ? 0.35 : 0);
          if (ud.charge) {
            ud.charge.visible = e.throwWind > 0;
            if (e.throwWind > 0) {
              var cg = 1.2 + (1 - e.throwWind / 0.42) * 1.3 + Math.sin(e.t * 30) * 0.12;
              ud.charge.scale.set(cg, cg, 1);
            }
          }
          if (e.kind === 'brute' && ud.axeGlow) ud.axeGlow.material.opacity = e.slamWind > 0 ? 0.95 : 0.5;
        }
      }

      function updateBoss(dt) {
        if (!boss || boss.dead || boss.hp <= 0) return;
        var b = boss;
        var h = state.hero;
        var len = world.len;
        b.t += dt;
        if (b.hitT > 0) b.hitT -= dt;
        if (!b.phase2 && b.hp / b.maxHp < 0.38) {
          b.phase2 = true;
          banner('BOSS 격노!!', 'boss', 1.4);
          camShake = 0.65;
          burst(b.x, b.y + 2.5, 0xff6a4a, 16, 8);
        }
        var spdMul = b.phase2 ? 1.12 : 1;
        var dx = h.x - b.x, adx = Math.abs(dx);
        b.dir = dx >= 0 ? 1 : -1;

        if (b.state === 'dashWind') {
          // 돌진 예고: 붉게 번쩍이며 자세를 낮춤 (경고 화살표 표식은 spawnDashWarn)
          b.stateT -= dt;
          if (b.stateT <= 0) { b.state = 'dash'; b.stateT = 0.58; }
        } else if (b.state === 'dash') {
          b.stateT -= dt;
          b.x += b.vx * dt;
          if (b.x < b.x0) { b.x = b.x0; b.vx = 0; b.stateT = 0; }
          if (b.x > b.x1) { b.x = b.x1; b.vx = 0; b.stateT = 0; }
          if (b.stateT <= 0) { b.state = 'idle'; b.stateT = 1.55 / spdMul; }
          if (Math.abs(b.x - h.x) < 1.55 && Math.abs(h.y - b.y) < 2.2) hurtHero(b.x);
          if (Math.random() < 0.35) burst(b.x - b.dir * 1.0, 0.4, 0xff7a4a, 1, 3);
        } else if (b.state === 'jump') {
          b.vy -= 30 * dt;
          b.y += b.vy * dt;
          b.x += b.vx * dt;
          // 착지 지점 예고 표식 (낙하 중 내내 착지 지점을 따라감)
          if (b.landMark) {
            var tLand = Math.max(0, (b.vy + Math.sqrt(Math.max(0, b.vy * b.vy + 60 * Math.max(0, b.y)))) / 30);
            b.landMark.position.x = b.x + b.vx * tLand;
            for (var lm = 0; lm < b.landMats.length; lm++) b.landMats[lm].m.opacity = b.landMats[lm].base * (0.6 + 0.4 * Math.abs(Math.sin(b.t * 22)));
          }
          if (b.y <= 0) {
            b.y = 0; b.grounded = true;
            // 바닥 충격파 없이 착지 먼지만! (보스 본체에 닿을 때만 피해)
            camShake = 0.55;
            burst(b.x, 0.45, 0xffc83d, 14, 8);
            burst(b.x, 0.35, 0xd6c8a0, 8, 5);
            if (b.landMark) { scene.remove(b.landMark); b.landMark = null; b.landMats = null; }
            b.state = 'idle'; b.stateT = 1.55 / spdMul;
          }
          if (Math.abs(b.x - h.x) < 1.55 && Math.abs(b.y - h.y) < 2.4) hurtHero(b.x);
        } else {
          // idle: 천천히 다가가며 다음 패턴 선택 (느긋한 템포)
          var targetX = clamp(h.x - b.dir * 4.6, b.x0 + 1, b.x1 - 1);
          if (Math.abs(b.x - targetX) > 0.4) b.x += Math.sign(targetX - b.x) * (1.6 * spdMul) * dt;
          if (adx < 2.05 && Math.abs(h.y - b.y) < 2.1) hurtHero(b.x);
          b.stateT -= dt;
          if (b.stateT <= 0) {
            var roll = Math.random();
            if (roll < 0.24) {
              // 돌진 (0.7초 경고 표식 후 느린 돌진)
              b.state = 'dashWind';
              b.stateT = 0.7;
              b.vx = b.dir * (9.5 + state.stage * 0.7) * spdMul;
              popText('돌진!', '#ffb3a8', b.x, b.y + 4.5);
              spawnDashWarn(b);
            } else if (roll < 0.5) {
              // 점프 내려찍기 (충격파 없음 · 착지 본체만 피해)
              b.state = 'jump';
              b.vy = 11.2;
              b.vx = clamp((h.x - b.x) * 0.75, -7, 7);
              b.grounded = false;
              popText('내려찍기!', '#ffb3a8', b.x, b.y + 4.5);
              b.landMark = makeLandMark(b.x + b.vx * 0.9);
              b.landMats = b.landMark.userData.mats;
            } else {
              // 표창 1발(2페이즈 2발) · 느린 속도로 패링·회피하기 쉽게
              var n = b.phase2 ? 2 : 1;
              for (var i = 0; i < n; i++) {
                var ang = Math.atan2((h.y + 1.2) - (b.y + 2.6), h.x - b.x) + (i - (n - 1) / 2) * 0.2;
                var sx = b.x + b.dir * 1.0, sy = b.y + 2.6;
                spawnShuriken('enemy', sx, sy, Math.cos(ang) * 7.4, Math.sin(ang) * 7.4);
                burst(sx, sy, 0xffb060, 3, 4);
              }
              popText('표창! 베기로 튕겨내자', '#9fefff', b.x, b.y + 4.5);
              b.stateT = 2.0 / spdMul;
            }
          }
        }
        // ── 보스 메시: 칼을 든 팔이 화면 쪽에 오도록, 옆모습 XY 평면에서 휘두름 ──
        var ud = b.mesh.userData;
        var near = b.dir > 0 ? 1 : -1;
        ud.armR.position.z = 0.85 * near;
        ud.armL.position.z = -0.85 * near;
        b.mesh.position.set(b.x, b.y, 0);
        b.mesh.rotation.y = b.dir > 0 ? 0 : Math.PI;
        var bsw = Math.sin(b.t * 2.4) * 0.22;
        ud.armR.rotation.z = bsw + (b.state === 'jump' ? -1.9 : b.state === 'dashWind' ? -1.5 : b.state === 'dash' ? 1.15 : 0.25);
        ud.armL.rotation.z = -bsw + (b.state === 'jump' ? -1.3 : 0.25);
        ud.cape.rotation.z = Math.sin(b.t * 3) * 0.08 + (b.state === 'dash' ? -0.35 : 0);
        if (b.hitT > 0) {
          ud.body.material = mat(0xffffff, { rough: 0.5 });
        } else if (b.state === 'dashWind' && Math.floor(b.t * 18) % 2 === 0) {
          ud.body.material = mat(0xff8a6a, { rough: 0.5 });
        } else {
          ud.body.material = mat(0x8c1c2c, { rough: 0.58 });
        }
      }

      function updateShurikens(dt) {
        var h = state.hero;
        var slashActive = isSlashActive(h);
        for (var i = shurikens.length - 1; i >= 0; i--) {
          var s = shurikens[i];
          if (s.deadShot) { removeShuriken(s); shurikens.splice(i, 1); continue; }
          s.t += dt; s.life -= dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.mesh.position.set(s.x, s.y, 0.6);
          s.mesh.rotation.z -= dt * 26;
          // 밝은 궤적(트레일): 날아온 반대 방향으로 잔상 스프라이트 늘어놓음
          if (s.trail) {
            var vlen = Math.sqrt(s.vx * s.vx + s.vy * s.vy) || 1;
            var ux = s.vx / vlen, uy = s.vy / vlen;
            var vang = Math.atan2(s.vy, s.vx);
            for (var ti = 0; ti < s.trail.length; ti++) {
              var sp = s.trail[ti];
              var dist = 0.42 + ti * 0.38;
              sp.visible = true;
              sp.position.set(s.x - ux * dist, s.y - uy * dist, 0.55);
              sp.material.rotation = vang;
              sp.material.opacity = Math.max(0, 0.78 - ti * 0.13) * clamp(s.life * 3, 0, 1);
            }
          }
          var kill = false;

          if (s.owner === 'enemy') {
            // 패링 판정: 베기 활성 구간에 플레이어 앞쪽에 있으면 튕겨냄
            if (slashActive && s.x >= h.x + h.facing * 0.0 && s.x <= h.x + h.facing * 3.1 && h.facing * (s.x - h.x) > -0.2 && Math.abs(s.y - (h.y + 1.5)) < 1.75) {
              parryShuriken(s);
              continue;
            }
            // 플레이어 명중
            if (Math.abs(s.x - h.x) < 0.62 && s.y > h.y + 0.15 && s.y < h.y + (h.sliding > 0 ? 0.8 : 1.95)) {
              hurtHero(s.x);
              kill = true;
            }
          } else {
            // 플레이어 표창(또는 튕긴 표창): 적 명중
            var shotDmg = s.deflected ? 3.2 : (s.power ? 2.2 : 1.8);
            for (var e = 0; e < enemies.length; e++) {
              var en = enemies[e];
              if (en.dead || s.hitIds['e' + en.id] !== undefined) continue;
              var erx = en.air ? 0.95 : 0.78;
              var ertop = en.air ? 3.05 : 2.4;
              // 장애물 위에 엄는 적의 발밀까지 맞도록 아래쪽 판정을 조금 넉넉하게
              if (Math.abs(en.x - s.x) < erx && s.y > en.y - 0.4 && s.y < en.y + ertop) {
                s.hitIds['e' + en.id] = 1;
                damageEnemy(en, shotDmg, s.deflected ? s.x - (s.vx > 0 ? 1 : -1) : h.x);
                if (!s.deflected) kill = true;
                break;
              }
            }
            if (!kill && boss && boss.hp > 0 && !s.hitIds.boss) {
              if (Math.abs(boss.x - s.x) < 1.3 && s.y > boss.y && s.y < boss.y + 4.6) {
                s.hitIds.boss = 1;
                damageBoss(shotDmg);
                popText('명중!', '#ffe27a', s.x, s.y + 0.6);
                if (!s.deflected) kill = true;
              }
            }
            // 상자·바리게이트에 명중하면 부서짐 (석단은 튕김)
            // 단, 장애물 윗면 위로 지나가는 표창은 막지 않는다 — 위에 올라선 적을 맞힐 수 있게
            if (!kill) {
              for (var oiS = 0; oiS < world.obstacles.length; oiS++) {
                var obs = world.obstacles[oiS];
                if (!obs.alive) continue;
                if (Math.abs(obs.x - s.x) < obs.w / 2 + 0.16 && s.y > -0.1 && s.y < obs.top - 0.02) {
                  damageObstacle(obs, shotDmg, s.x - (s.vx > 0 ? 1 : -1));
                  burst(s.x, s.y, 0xffe27a, 4, 4);
                  kill = true;
                  break;
                }
              }
            }
            // 날아오는 적 표창과 충돌 (플레이어 표창만) — 루프 안에서 목록을 مباش로 자르지 않고 제거 예약만 한다
            if (!s.deflected && !kill) {
              for (var j = 0; j < shurikens.length; j++) {
                var o = shurikens[j];
                if (o === s || o.owner !== 'enemy' || o.deadShot) continue;
                if (Math.abs(o.x - s.x) < 0.7 && Math.abs(o.y - s.y) < 0.7) {
                  burst(o.x, o.y, 0xffe27a, 8, 5);
                  popText('표창 요격!', '#ffe27a', o.x, o.y + 0.5);
                  state.score += 50;
                  o.deadShot = true;
                  kill = true;
                  break;
                }
              }
            }
          }
          if (kill || s.life <= 0 || s.x < -30 || s.x > world.len + 40 || s.y < -4 || s.y > 26) {
            if (kill && s.owner === 'enemy') burst(s.x, s.y, 0xffb0a0, 4, 4);
            removeShuriken(s); shurikens.splice(i, 1);
          }
        }
        // 요격으로 제거 예약된 적 표창도 같은 프레임에 확실히 씬에서 제거
        for (var d = shurikens.length - 1; d >= 0; d--) {
          if (shurikens[d].deadShot) { removeShuriken(shurikens[d]); shurikens.splice(d, 1); }
        }
      }
      function updateShocks(dt) {
        // 바닥을 타고 오는 충격파 공격은 제거됨. 남은 연출이 있으면 안전하게 정리만 함.
        for (var i = shocks.length - 1; i >= 0; i--) {
          var s = shocks[i];
          if (s.fx) scene.remove(s.fx.g); else if (s.mesh) scene.remove(s.mesh);
          shocks.splice(i, 1);
        }
      }
      function updateGems(dt) {
        var h = state.hero;
        for (var i = gems.length - 1; i >= 0; i--) {
          var g = gems[i];
          g.t += dt; g.life -= dt;
          g.vy -= 14 * dt;
          g.x += g.vx * dt;
          g.y += g.vy * dt;
          if (g.y < 0.4) { g.y = 0.4; g.vy = 0; g.vx *= 0.8; }
          var dx = (h.x) - g.x, dy = (h.y + 1.1) - g.y;
          var d = Math.sqrt(dx * dx + dy * dy);
          if (d < 5) {
            g.x += dx / d * 12 * dt;
            g.y += dy / d * 12 * dt;
          }
          g.mesh.position.set(g.x, g.y + Math.sin(g.t * 5) * 0.08, 0.4);
          g.mesh.rotation.y += dt * 4;
          if (d < 0.7) {
            state.score += 30;
            burst(g.x, g.y, 0xffe27a, 4, 3);
            scene.remove(g.mesh); gems.splice(i, 1);
            continue;
          }
          if (g.life <= 0) { scene.remove(g.mesh); gems.splice(i, 1); }
        }
      }
      function updateItems(dt) {
        var h = state.hero;
        for (var i = items.length - 1; i >= 0; i--) {
          var it = items[i];
          it.t += dt; it.life -= dt;
          it.vy -= 16 * dt;
          it.x += it.vx * dt;
          it.y += it.vy * dt;
          if (it.y < 0.55) { it.y = 0.55; it.vy = 0; it.vx *= 0.78; }
          var dx = h.x - it.x, dy = (h.y + 1.1) - it.y;
          var d = Math.sqrt(dx * dx + dy * dy) || 0.001;
          if (d < 5.5) {
            it.x += dx / d * 14 * dt;
            it.y += dy / d * 14 * dt;
          }
          it.mesh.position.set(it.x, it.y + Math.sin(it.t * 6) * 0.1, 0.5);
          it.mesh.rotation.z += dt * (it.type === 'power' ? 3.2 : 1.2);
          if (it.life < 2.5 && Math.floor(it.life * 10) % 2 === 0) it.mesh.visible = false;
          else it.mesh.visible = true;
          if (d < 0.9) {
            if (it.type === 'heart') {
              if (state.lives < 3) { state.lives += 1; popText('♥ 회복!', '#ff8aa5', h.x, h.y + 2.3); }
              else { state.score += 150; popText('♥ +150', '#ff8aa5', h.x, h.y + 2.3); }
              burst(it.x, it.y, 0xff6a90, 10, 5);
            } else {
              state.powerT = 10;
              state.score += 50;
              popText('연속 표창! 3WAY', '#ffe27a', h.x, h.y + 2.4);
              burst(it.x, it.y, 0xffd23d, 12, 6);
              burst(it.x, it.y, 0x9fefff, 6, 5);
            }
            scene.remove(it.mesh); items.splice(i, 1);
            updateHud(); hudTick();
            continue;
          }
          if (it.life <= 0) { scene.remove(it.mesh); items.splice(i, 1); }
        }
      }

      /* ── 영웅 포즈/애니메이션 ────────────────── */
      function poseHero(dt) {
        var h = state.hero;
        var U = hero;
        heroMesh.position.set(h.x, h.y, 0);
        heroMesh.rotation.y = h.facing > 0 ? 0 : Math.PI;
        // 칼을 든 오른팔이 항상 화면(카메라) 쪽에 보이도록 어깨 좌우를 맞바꿈
        var camSide = h.facing > 0 ? 1 : -1;
        U.armR.sh.position.z = 0.29 * camSide;
        U.armL.sh.position.z = -0.29 * camSide;

        var runAmp = clamp(Math.abs(h.vx) / 7.6, 0, 1);
        var ph = h.walk;
        var sw = Math.sin(ph);
        var atk = h.attackT > 0 ? (1 - h.attackT / ATTACK_T) : -1; // 0→1 진행

        // 다리 — 옆모습 XY 평면에서 앞뒤로 스윙 (rotation.z)
        if (h.sliding > 0) {
          U.legL.hp.rotation.z = 0.55; U.legR.hp.rotation.z = 0.35;
          U.legL.kn.rotation.z = -0.45; U.legR.kn.rotation.z = -0.35;
          U.hips.position.y = 0.68; U.hips.rotation.z = 0.85;
        } else if (!h.onGround) {
          if (h.vy > 0) {
            U.legL.hp.rotation.z = 0.75; U.legR.hp.rotation.z = -0.6;
            U.legL.kn.rotation.z = -0.95; U.legR.kn.rotation.z = -0.3;
          } else {
            U.legL.hp.rotation.z = 0.35; U.legR.hp.rotation.z = -0.3;
            U.legL.kn.rotation.z = -0.55; U.legR.kn.rotation.z = -0.4;
          }
          U.hips.position.y = 0.98; U.hips.rotation.z = 0;
        } else {
          U.hips.position.y = 0.98 + Math.abs(Math.cos(ph)) * 0.05 * runAmp;
          U.hips.rotation.z = -runAmp * 0.12;
          U.legL.hp.rotation.z = sw * 0.8 * runAmp;
          U.legR.hp.rotation.z = -sw * 0.8 * runAmp;
          U.legL.kn.rotation.z = -Math.max(0, -sw) * 1.05 * runAmp - 0.08;
          U.legR.kn.rotation.z = -Math.max(0, sw) * 1.05 * runAmp - 0.08;
        }
        if (h.spinT > 0) {
          heroMesh.rotation.z = -(1 - h.spinT / JUMP_SPIN_T) * TAU * (h.facing > 0 ? 1 : -1);
        } else {
          heroMesh.rotation.z = 0;
        }
        // 목도리·머리띠 펄럭임
        var wind = 0.25 + runAmp * 0.5 + (h.vy < -4 ? 0.4 : 0);
        U.scarf.rotation.z = Math.sin(state.time * 9) * 0.12 * wind + (h.sliding > 0 ? 0.45 : 0) - 0.12;
        U.scarf.rotation.x = Math.sin(state.time * 7) * 0.1;
        U.ribbon.rotation.z = Math.sin(state.time * 11 + 1) * 0.18 * (0.5 + wind);
        U.ribbon.rotation.y = Math.sin(state.time * 8) * 0.2;

        // 팔 · 카타나 — 옆모습 XY 평면에서 위로 치켜올렸다가 앞으로 크게 내려베기
        var shR, elR, beta;
        var shL = -sw * 0.65 * runAmp + 0.12, elL = 0.45 + runAmp * 0.25;
        if (atk >= 0) {
          shR = kf(atk, ATK_SH);
          elR = kf(atk, ATK_EL);
          beta = kf(atk, ATK_BETA);
          shL = lerp(-0.6, 0.35, clamp(atk / 0.36, 0, 1));
          elL = 0.55;
          U.hips.rotation.z = kf(atk, [[0, -runAmp * 0.08], [0.10, 0.14], [0.36, -0.2], [0.6, -0.12], [1, -runAmp * 0.08]]);
        } else if (h.aimT > 0.015) {
          // 표창 사격: 조준 방향(전방·위·아래)으로 왼팔을 빠르게 스냅
          var tp = clamp(1 - h.aimT / 0.26, 0, 1);
          var aimSh = h.aimY > 0 ? 2.85 : h.aimY < 0 ? 0.0 : 1.65;
          shL = lerp(0.2, aimSh, kf(tp, [[0, 0], [0.42, 1], [1, 1]]));
          elL = lerp(0.75, 0.04, tp);
          shR = 0.35; elR = 0.5; beta = -0.35;
        } else if (h.sliding > 0) {
          shR = -0.75; elR = 0.35; beta = -1.0;
          shL = -0.5; elL = 0.5;
        } else if (!h.onGround) {
          shR = 1.0; elR = 0.45; beta = -0.35;
          shL = -0.45; elL = 0.5;
        } else {
          shR = 0.45 - sw * 0.42 * runAmp;
          elR = 0.5;
          beta = -0.55 + Math.sin(ph * 2) * 0.04;
        }
        U.armR.sh.rotation.x = 0; U.armR.el.rotation.x = 0;
        U.armL.sh.rotation.x = 0; U.armL.el.rotation.x = 0;
        U.armR.sh.rotation.z = shR; U.armR.el.rotation.z = elR;
        U.armL.sh.rotation.z = shL; U.armL.el.rotation.z = elL;
        U.sword.rotation.z = beta - shR - elR;
        U.star.rotation.z += dt * (h.aimT > 0.015 ? 34 : 2);
        U.star.scale.setScalar(0.3 * (state.powerT > 0 ? 1.45 : 1));
        // 칼 반짝임
        U.swordGlow.material.opacity = 0.5 + Math.sin(state.time * 7) * 0.12 + (atk >= 0 ? 0.35 : 0);
        U.swordSpark.scale.setScalar(0.55 + 0.15 * Math.sin(state.time * 11));
        // 그림자 (점프 시 작아짐)
        var shScale = clamp(1 - h.y * 0.12, 0.4, 1);
        U.shadow.scale.set(0.55 * shScale, 1, 0.28 * shScale);
        U.shadow.position.y = -h.y + 0.02;

        // 깜빡임 (무적)
        heroMesh.visible = !(state.invuln > 0 && Math.floor(state.time * 14) % 2 === 0);
      }

      function updateHeroHud(dt) {
        // 베기 검기 이펙트: 칼날 각도를 따라가는 흰색·하늘색 초승달 검기
        var h = state.hero;
        if (slashMesh.visible) {
          var p = h.attackT > 0 ? 1 - h.attackT / ATTACK_T : 1;
          if (p > 0.80) {
            slashMesh.visible = false;
            slashMesh.material.opacity = 0;
          } else if (p < 0.10) {
            // 치켜올리는 준비동작 중에는 검기를 아직 그리지 않음
            slashMesh.material.opacity = 0;
          } else {
            var b = kf(p, ATK_BETA);
            var fade = p < 0.17 ? (p - 0.10) / 0.07 : Math.max(0, 1 - (p - 0.40) / 0.40);
            fade = clamp(fade, 0, 1);
            var sc = 0.84 + clamp(p, 0, 1) * 0.3;
            slashMesh.material.opacity = 0.96 * fade;
            slashMesh.position.set(h.x + h.facing * 0.18, h.y + 1.38, 0.85);
            slashMesh.scale.set(h.facing * sc, sc, 1);
            slashMesh.rotation.z = h.facing * (b + 0.95);
            if (fade <= 0.01) { slashMesh.visible = false; slashMesh.material.opacity = 0; }
          }
        }
        if (parryFlash.material.opacity > 0) {
          parryFlash.material.opacity = Math.max(0, parryFlash.material.opacity - dt * 4.5);
          parryFlash.scale.setScalar(3 + (1 - parryFlash.material.opacity) * 2);
        }
      }

      function updateBg(dt) {
        var t = state.time;
        for (var i = 0; i < world.swayers.length; i++) {
          var s = world.swayers[i];
          s.o.rotation.x = Math.sin(t * 1.4 + s.ph) * s.amp;
          s.o.rotation.z = Math.sin(t * 0.9 + s.ph) * s.amp * 0.6;
        }
        for (var j = 0; j < world.flames.length; j++) {
          var f = world.flames[j];
          f.s.material.opacity = f.baseOpacity + Math.sin(t * 7 + f.ph) * 0.14;
        }
        var viewL = camX - 16, viewR = camX + 16;
        for (var k = 0; k < world.petals.length; k++) {
          var p = world.petals[k];
          var u = p.userData;
          p.position.x += u.vx * dt;
          p.position.y -= u.vy * dt;
          p.position.x += Math.sin(t * 1.5 + u.sw) * 0.4 * dt;
          p.rotation.z = Math.sin(t * u.swSpd + u.sw) * 1.4;
          if (p.position.y < 0.3) p.position.y = 13 + Math.random() * 2;
          if (p.position.x < viewL - 10) p.position.x = viewR + 10;
          if (p.position.x > viewR + 10) p.position.x = viewL - 10;
        }
        // 하늘 구름
        if (skyGroup) {
          skyGroup.position.x = camX;
          var cg = skyGroup.userData.cloudGroup;
          if (cg) {
            for (var c = 0; c < cg.clouds.length; c++) {
              var cl = cg.clouds[c];
              cl.s.position.x += cl.spd * dt;
              if (cl.s.position.x > 120) cl.s.position.x = -120;
            }
          }
        }
      }

      function update(dt) {
        var st = state;
        st.time += dt;
        if (st.invuln > 0) st.invuln -= dt;
        if (st.powerT > 0) st.powerT = Math.max(0, st.powerT - dt);
        if (st.comboT > 0) { st.comboT -= dt; if (st.comboT <= 0) st.combo = 0; }
        updateHero(dt);
        updateSlashHits();
        updateEnemies(dt);
        updateBoss(dt);
        updateShurikens(dt);
        updateJumpRings(dt);
        updateShocks(dt);
        updateWarns(dt);
        updateGems(dt);
        updateItems(dt);
        updateParts(dt);
        updateHeroHud(dt);
        updateBg(dt);

        // 낙하산 부대: 앞쪽에 주기적으로 투하
        if (st.phase === 'run' && st.hero.x < world.len - 8 && st.hero.x >= st.nextParaX) {
          spawnParatrooper();
          if (st.stage > 1 && Math.random() < 0.38) spawnParatrooper();
          st.nextParaX = st.hero.x + 15 + Math.random() * 5;
        }
        // 보스 진입
        if (st.phase === 'run' && st.hero.x >= world.len - 4.5) {
          spawnBoss();
        }
        if (st.phase === 'clear') {
          st.clearT += dt;
          if (st.clearT > 3.0) nextStage();
        }
        if (st.banner) {
          st.bannerT += dt;
          if (st.bannerT > st.banner.dur) { st.banner = null; hideBanner(); }
        }
      }

      /* ── 카메라 ─────────────────────────────── */
      function updateCamera(dt) {
        var h = state.hero;
        var len = world.len;
        camShake = Math.max(0, camShake - dt * 2.6);
        var target;
        if (camLock !== null) target = camLock;
        else target = h.x + h.facing * 2.2 + h.vx * 0.12;
        var k = 1 - Math.pow(0.0012, dt);
        camX = lerp(camX, target, k);
        if (camLock === null) camX = clamp(camX, 8.4, len - 8.4);
        var sh = camShake;
        camera.position.set(camX + rand(-sh, sh) * 0.35, 4.7 + rand(-sh, sh) * 0.3, 19.5);
        camera.lookAt(camX, 4.45, 0);
      }

      /* ── HUD ────────────────────────────────── */
      var hudDirty = true;
      function hudTick() { hudDirty = true; }
      function updateHud() {
        var st = state;
        scoreEl.textContent = Arcade.fmtNumber(Math.floor(st.score));
        bestEl.textContent = Arcade.fmtNumber(Math.max(storedBest, Math.floor(st.score)));
        stageEl.textContent = String(st.stage);
        lifeEl.textContent = '♥'.repeat(Math.max(0, st.lives)) + '♡'.repeat(Math.max(0, 3 - st.lives));
      }

      /* ── 프레임 ─────────────────────────────── */
      function frame(ts) {
        if (destroyed) return;
        var dt = Math.min(0.05, (ts - lastTs) / 1000 || 0);
        lastTs = ts;
        if (state.status === 'playing') {
          update(dt);
          updateHud();
        } else {
          state.time += dt;
          if (state.banner) {
            state.bannerT += dt;
            if (state.bannerT > state.banner.dur) { state.banner = null; hideBanner(); }
          }
          updateParts(dt);
          updateGems(dt);
          updateItems(dt);
          updateWarns(dt);
          updateBg(dt);
        }
        poseHero(dt);
        updateCamera(dt);
        renderer.render(scene, camera);
        rafId = window.requestAnimationFrame(frame);
      }

      /* ── 리사이즈 ───────────────────────────── */
      function resize() {
        var w = wrap.clientWidth || 640;
        var h = wrap.clientHeight || Math.round(w / ASPECT);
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
      // __AC_HOOK_ANCHOR__
      rafId = window.requestAnimationFrame(function (ts) { lastTs = ts; frame(ts); });

      return {
        destroy: function () {
          destroyed = true;
          if (rafId) window.cancelAnimationFrame(rafId);
          try { ro.disconnect(); } catch (e) {}
          try { ac.abort(); } catch (e) {}
          try { renderer.dispose(); } catch (e) {}
        }
      };
    }
  });
})();
