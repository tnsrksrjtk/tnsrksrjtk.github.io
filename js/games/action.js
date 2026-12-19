/* 동구 아케이드 — 게임 9: 동구 닌자 액션 (완전 횡스크롤 액션 · Three.js)
   · 옆에서 보는 완전 횡스크롤 시점 · 다층 패럴랙스 배경(달·구름·산·성곽·대나무숲·등불·벚꽃잎)
   · 관절이 살아있는 닌자와 다양한 적 · 적 표창을 베기로 튕겨내는 패링 · 플레이어 표창 던지기
   · 생명 7개 · 낙하산 궁병(화살) · 창병(창 투척) · 도끼병(도끼 휘두르기) · 매복 닌자(등 뒤 기습 표창) · 사냥개 무리 돌진
   · 뒤(왼쪽)에서 날아오는 비행 닌자 · 뒤에서 내려오는 낙하산 궁병 · 이단 점프 높이 대폭 상향
   · 피격 시 붉은 플래시·넉백·피격 자세·화면 섬광 + 맞은 적의 무기(화살·창·표창·도끼 등)는 그 즉시 부서져 사라짐
   · 스테이지별 다른 보스 3종(암흑 도깨비 닌자 / 대왕 요괴 / 기계 지옥 닌자 군주) — 높이 점프 내려찍기(충격파) · 땅속 잠행 후 경고 표시 → 뛰어올라 공격 */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };
  var THREE = window.THREE;
  var K = window.Kit3D;

  var BEST_KEY = 'best_action';
  var ASPECT = 16 / 9;
  var TAU = Math.PI * 2;
  var ATTACK_T = 0.36;
  var ATTACK_ACTIVE = 0.22;
  var JUMP_SPIN_T = 0.5;   // 2단 점프 공중 한 바퀴 회전 연출 시간
  var MAX_LIVES = 7;       // 생명 7개 (초기·최대)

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
    // kind: 'grunt' | 'brute' | 'thrower' | 'para' | 'spear' | 'ambush'
    var g = new THREE.Group();
    var ud = {};
    var isPara = kind === 'para';
    var isThrower = kind === 'thrower' || kind === 'ambush';
    var isAmbush = kind === 'ambush';
    var s = kind === 'brute' ? 1.32 : (isThrower || kind === 'spear' ? 0.94 : 1.0);
    var main = new THREE.Group(); main.scale.setScalar(s); g.add(main);

    var shadow = new THREE.Mesh(K.geo('acSh', function () { var c = new THREE.CircleGeometry(1, 16); c.rotateX(-Math.PI / 2); return c; }),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }));
    shadow.scale.set(0.6 * s, 1, 0.3 * s); shadow.position.y = 0.02; g.add(shadow);

    var bodyC = kind === 'brute' ? 0xb23044 : isThrower ? (isAmbush ? 0x1f5a48 : 0x5a44b4) : isPara ? 0x3f8a5a : kind === 'spear' ? 0x2f6c96 : 0x7a4f2c;
    var armorC = kind === 'brute' ? 0x474762 : isThrower ? (isAmbush ? 0x163a30 : 0x3a2f7a) : isPara ? 0x234a3a : kind === 'spear' ? 0x1c3d5a : 0x56648a;
    var skinC = kind === 'brute' ? 0xe4b686 : 0xd6a674;
    var suit = mat(bodyC, { rough: 0.68 });
    var armor = mat(armorC, { rough: 0.5, metal: kind === 'brute' ? 0.4 : 0.1 });
    var skin = mat(skinC, { rough: 0.85 });
    var cloth = mat(isThrower ? (isAmbush ? 0x143028 : 0x2a2060) : isPara ? 0x1e3a30 : kind === 'spear' ? 0x17405e : 0x3a2c44, { rough: 0.8 });

    // 적이 어두운 배경·바닥에 묻히지 않도록 몸 뒤에 밝은 후광
    var auraC = kind === 'brute' ? 0xff5a4a : isThrower ? (isAmbush ? 0x5affb0 : 0xb48cff) : isPara ? 0x8dffb0 : kind === 'spear' ? 0x6ad8ff : 0xffb060;
    var aura = new THREE.Sprite(new THREE.SpriteMaterial({
      map: K.glowTexture(kind === 'brute' ? 'rgba(255,110,90,.9)' : isThrower ? (isAmbush ? 'rgba(100,255,180,.9)' : 'rgba(190,150,255,.9)') : isPara ? 'rgba(130,255,170,.9)' : kind === 'spear' ? 'rgba(110,210,255,.9)' : 'rgba(255,180,100,.9)'),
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
    if (isThrower) {
      var hood = new THREE.Mesh(K.sphereGeo(0.28, 12), cloth); hood.scale.set(1.02, 1.02, 1.02); hood.position.set(-0.03, 0.05, 0); head.add(hood);
      var faceM = new THREE.Mesh(boxGeo(0.1, 0.24, 0.34), skin); faceM.position.set(0.17, -0.02, 0); head.add(faceM);
      var maskB = new THREE.Mesh(boxGeo(0.14, 0.1, 0.36), cloth); maskB.position.set(0.16, -0.1, 0); head.add(maskB);
      var eW = new THREE.Mesh(boxGeo(0.05, 0.075, 0.1), mat(isAmbush ? 0x7dffb0 : 0xffe27a, { basic: true })); eW.position.set(0.22, 0.04, 0.1); head.add(eW);
      var tail = new THREE.Mesh(boxGeo(0.34, 0.1, 0.08), cloth); tail.position.set(-0.3, 0.06, 0.02); tail.rotation.z = -0.2; head.add(tail);
    } else {
      var helm = new THREE.Mesh(K.coneGeo(kind === 'spear' ? 0.4 : 0.3, kind === 'brute' ? 0.52 : kind === 'spear' ? 0.28 : 0.34, 8), armor);
      helm.position.y = kind === 'spear' ? 0.24 : 0.2; head.add(helm);
      var brim = new THREE.Mesh(boxGeo(kind === 'spear' ? 0.66 : 0.54, 0.06, kind === 'spear' ? 0.7 : 0.58), armor); brim.position.y = 0.12; head.add(brim);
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

    if (isThrower) {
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
        map: K.glowTexture(isAmbush ? 'rgba(120,255,180,.98)' : 'rgba(255,180,90,.98)'), color: isAmbush ? 0x6dffb0 : 0xffa040, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false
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
      // 휘두르기 예고: 앞쪽에 경고 삼각형 + 붉은 발광 (slamWind 동안 점멸)
      var axeWarn = new THREE.Group();
      var axeSign = new THREE.Sprite(new THREE.SpriteMaterial({ map: getWarnTex(), transparent: true, depthWrite: false, opacity: 0 }));
      axeSign.scale.set(1.15, 1.15, 1); axeSign.position.set(1.55, 2.05, 0.35); axeWarn.add(axeSign);
      var axeBand = new THREE.Mesh(boxGeo(2.3, 0.16, 0.4), new THREE.MeshBasicMaterial({ color: 0xff5a3a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      axeBand.position.set(1.45, 0.14, 0.52); axeWarn.add(axeBand);
      g.add(axeWarn);
      ud.weapon = axeG; ud.axeGlow = axeGlow; ud.axeSign = axeSign; ud.axeBand = axeBand;
    } else if (isPara) {
      // 낙하산 궁병이 든 활 — 곡선 활 + 시위 + 화살
      var bowG = new THREE.Group(); bowG.position.y = -0.34; armR.el.add(bowG);
      var bowArc = new THREE.Mesh(K.geo('acBowArc', function () { return new THREE.TorusGeometry(0.5, 0.055, 6, 14, Math.PI * 1.05); }), mat(0xb07a3c, { rough: 0.75 }));
      bowArc.rotation.z = -Math.PI * 0.525; bowArc.position.set(0.18, 0.08, 0); bowG.add(bowArc);
      var bowGrip = new THREE.Mesh(boxGeo(0.11, 0.28, 0.11), mat(0x3a2414, { rough: 0.8 })); bowGrip.position.set(0.68, 0.08, 0); bowG.add(bowGrip);
      var bowStr = new THREE.Mesh(boxGeo(0.025, 0.98, 0.025), mat(0xf3e5c0, { basic: true })); bowStr.position.set(0.18, 0.08, 0); bowG.add(bowStr);
      var nockArrow = new THREE.Mesh(boxGeo(0.86, 0.05, 0.05), mat(0xe8d8c0, { basic: true })); nockArrow.position.set(0.5, 0.08, 0.02); bowG.add(nockArrow);
      var nockHead = new THREE.Mesh(K.coneGeo(0.075, 0.2, 5), mat(0xeaf6ff, { basic: true })); nockHead.rotation.z = -Math.PI / 2; nockHead.position.set(0.98, 0.08, 0.02); bowG.add(nockHead);
      var bowGlow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: K.glowTexture('rgba(160,255,190,.9)'), color: 0x9dffb8, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      bowGlow.scale.set(1.0, 1.0, 1); bowGlow.position.set(0.72, 0.08, 0.1); bowG.add(bowGlow);
      ud.weapon = bowG; ud.bowGlow = bowGlow;
    } else if (kind === 'spear') {
      // 창병: 긴 창 (던질 때 회전하며 날아가는 투척 무기)
      var spearG = new THREE.Group(); spearG.position.y = -0.34; armR.el.add(spearG);
      var spShaft = new THREE.Mesh(boxGeo(0.07, 2.15, 0.07), mat(0x8a6a44, { rough: 0.85 })); spShaft.position.y = 0.52; spearG.add(spShaft);
      var spTip = new THREE.Mesh(K.coneGeo(0.14, 0.52, 6), mat(0xeaf6ff, { basic: true })); spTip.position.y = 1.84; spearG.add(spTip);
      var spTassel = new THREE.Mesh(boxGeo(0.18, 0.22, 0.18), mat(0xff4d4d, { basic: true })); spTassel.position.y = 1.5; spearG.add(spTassel);
      var spGlow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: K.glowTexture('rgba(120,220,255,.9)'), color: 0x7ddeff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      spGlow.scale.set(1.1, 1.7, 1); spGlow.position.set(0, 1.8, 0.2); spearG.add(spGlow);
      var spChg = new THREE.Sprite(new THREE.SpriteMaterial({
        map: K.glowTexture('rgba(140,225,255,.98)'), color: 0x8fe5ff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      spChg.scale.set(1.3, 1.3, 1); spChg.position.set(0.55 * s, 1.2 * s, 0.55); spChg.visible = false; g.add(spChg);
      ud.weapon = spearG; ud.charge = spChg; ud.spGlow = spGlow;
    } else {
      // 기본 근접 닌자: 짧은 칼
      var swG = new THREE.Group(); swG.position.y = -0.34; armR.el.add(swG);
      var swGrip = new THREE.Mesh(boxGeo(0.09, 0.24, 0.09), mat(0x2a1c14, { rough: 0.8 })); swG.add(swGrip);
      var swGuard = new THREE.Mesh(boxGeo(0.3, 0.07, 0.14), mat(0xffc83d, { metal: 0.5, rough: 0.35 })); swGuard.position.y = 0.13; swG.add(swGuard);
      var swBlade = new THREE.Mesh(boxGeo(0.17, 1.05, 0.06), mat(0xeaf7ff, { basic: true })); swBlade.position.y = 0.68; swG.add(swBlade);
      var swTip = new THREE.Mesh(K.coneGeo(0.11, 0.28, 4), mat(0xffffff, { basic: true })); swTip.position.y = 1.28; swG.add(swTip);
      var swGlow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: K.glowTexture('rgba(255,190,110,.9)'), color: 0xffc070, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      swGlow.scale.set(0.9, 1.5, 1); swGlow.position.set(0, 0.75, 0.2); swG.add(swGlow);
      ud.weapon = swG;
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

  /* ── 비행 닌자 (뒤쪽에서 수평으로 날아오는 기습 적) ─────
     표창 닌자 몸체에 하늘색 글라이더 날개를 달아 뒤에서 날아오는 것이 한눈에 보이게 */
  function makeWingNinja() {
    var g = makeGrunt('thrower');
    var ud = g.userData;
    var wingG = new THREE.Group();
    wingG.position.set(-0.22, 0.56, -0.28);
    // 접힌 듯 뒤로 뻗은 삼각 글라이더 날개 (옆모습 실루엣)
    var wingShape = new THREE.Shape();
    wingShape.moveTo(0.18, 0.32);
    wingShape.lineTo(-1.42, 1.0);
    wingShape.lineTo(-1.78, 0.22);
    wingShape.lineTo(-1.05, -0.3);
    wingShape.closePath();
    var wingGeo = new THREE.ShapeGeometry(wingShape);
    var wingM = new THREE.MeshBasicMaterial({ color: 0x1b4f72, side: THREE.DoubleSide });
    var wingEdgeM = new THREE.MeshBasicMaterial({ color: 0x7df3ff, side: THREE.DoubleSide });
    var w1 = new THREE.Mesh(wingGeo, wingM); wingG.add(w1);
    var w1e = new THREE.Mesh(wingGeo, wingEdgeM); w1e.scale.set(1.12, 1.12, 1); w1e.position.z = -0.02; wingG.add(w1e);
    var w1c = new THREE.Mesh(wingGeo, wingM); w1c.scale.set(0.78, 0.78, 1); w1c.position.set(-0.08, 0.02, 0.02); wingG.add(w1c);
    var w2 = new THREE.Mesh(wingGeo, wingM); w2.position.z = -0.22; w2.scale.set(0.9, 0.9, 1); wingG.add(w2);
    var wingGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: K.glowTexture('rgba(120,225,255,.9)'), color: 0x7df3ff, transparent: true, opacity: 0.5,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    wingGlow.scale.set(2.2, 1.6, 1); wingGlow.position.set(-0.7, 0.7, 0.1); wingG.add(wingGlow);
    ud.hips.add(wingG);
    ud.wings = wingG;
    ud.wingGlow = wingGlow;
    // 비행 닌자 전용 하늘빛 후광 (뒤에서 오는 적임을 색으로 구분)
    if (ud.aura) { ud.aura.material.color.set(0x7df3ff); ud.aura.material.opacity = 0.34; }
    return g;
  }

  /* ── 사냥개 (낮고 빠르게 달려오는 짐승 적) ───── */
  function makeDog() {
    var g = new THREE.Group();
    var ud = {};
    var fur = mat(0x3a2c3a, { rough: 0.85 });
    var fur2 = mat(0x5a3c34, { rough: 0.85 });
    var bellyM = mat(0x8a6a5a, { rough: 0.9 });
    var dark = mat(0x1a1420, { rough: 0.8 });
    var redM = new THREE.MeshBasicMaterial({ color: 0xff3b2e });

    var shadow = new THREE.Mesh(K.geo('acSh', function () { var c = new THREE.CircleGeometry(1, 16); c.rotateX(-Math.PI / 2); return c; }),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }));
    shadow.scale.set(0.72, 1, 0.32); shadow.position.y = 0.02; g.add(shadow);

    var aura = new THREE.Sprite(new THREE.SpriteMaterial({
      map: K.glowTexture('rgba(255,110,80,.9)'), color: 0xff5a3a, transparent: true, opacity: 0.26, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    aura.scale.set(2.4, 1.9, 1); aura.position.set(0, 0.9, -0.1); g.add(aura);

    var main = new THREE.Group(); g.add(main);
    // 몸통 (낮고 길게)
    var body = new THREE.Mesh(boxGeo(1.0, 0.44, 0.42), fur); body.position.set(-0.05, 0.78, 0); main.add(body);
    var chest = new THREE.Mesh(boxGeo(0.42, 0.5, 0.46), fur2); chest.position.set(0.28, 0.8, 0); main.add(chest);
    var belly = new THREE.Mesh(boxGeo(0.8, 0.14, 0.36), bellyM); belly.position.set(0.02, 0.58, 0); main.add(belly);
    // 등 가시
    for (var sp = 0; sp < 4; sp++) {
      var spike = new THREE.Mesh(K.coneGeo(0.08, 0.28, 4), dark);
      spike.position.set(-0.35 + sp * 0.22, 1.06 + (sp === 1 || sp === 2 ? 0.04 : 0), 0); spike.rotation.z = -0.25; main.add(spike);
    }
    // 꼬리
    var tail = new THREE.Group(); tail.position.set(-0.52, 0.88, 0); main.add(tail);
    var tailM = new THREE.Mesh(boxGeo(0.16, 0.5, 0.14), fur); tailM.position.y = 0.22; tail.add(tailM);
    var tailTip = new THREE.Mesh(K.coneGeo(0.1, 0.24, 4), fur2); tailTip.position.y = 0.56; tail.add(tailTip);
    tail.rotation.z = 0.7;

    // 머리
    var head = new THREE.Group(); head.position.set(0.52, 0.96, 0); main.add(head);
    var skull = new THREE.Mesh(boxGeo(0.42, 0.38, 0.4), fur2); head.add(skull);
    var snout = new THREE.Mesh(boxGeo(0.34, 0.2, 0.24), fur2); snout.position.set(0.32, -0.07, 0); head.add(snout);
    var nose = new THREE.Mesh(boxGeo(0.09, 0.09, 0.12), dark); nose.position.set(0.5, -0.04, 0); head.add(nose);
    var earL = new THREE.Mesh(K.coneGeo(0.1, 0.24, 4), dark); earL.position.set(0.06, 0.3, 0.14); earL.rotation.x = -0.18; head.add(earL);
    var earR = earL.clone(); earR.position.z = -0.14; earR.rotation.x = 0.18; head.add(earR);
    var eye1 = new THREE.Mesh(K.sphereGeo(0.055, 8), redM); eye1.position.set(0.3, 0.08, 0.17); head.add(eye1);
    var eye2 = eye1.clone(); eye2.position.z = -0.17; head.add(eye2);
    var glowEye = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.glowTexture('rgba(255,90,60,.95)'), color: 0xff4a30, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    glowEye.scale.set(0.55, 0.45, 1); glowEye.position.set(0.34, 0.08, 0.16); head.add(glowEye);
    // 이빨
    var fang1 = new THREE.Mesh(K.coneGeo(0.045, 0.14, 4), mat(0xffffff, { basic: true })); fang1.position.set(0.42, -0.17, 0.1); fang1.rotation.z = Math.PI; head.add(fang1);
    var fang2 = fang1.clone(); fang2.position.z = -0.1; head.add(fang2);
    // 목줄
    var collar = new THREE.Mesh(boxGeo(0.16, 0.16, 0.5), dark); collar.position.set(0.28, 0.92, 0); collar.rotation.z = 0.3; main.add(collar);

    // 다리 4개
    function leg(x, side) {
      var hp = new THREE.Group(); hp.position.set(x, 0.62, 0.15 * side); main.add(hp);
      var up = new THREE.Mesh(boxGeo(0.16, 0.34, 0.16), fur); up.position.y = -0.17; hp.add(up);
      var kn = new THREE.Group(); kn.position.y = -0.34; hp.add(kn);
      var lo = new THREE.Mesh(boxGeo(0.13, 0.28, 0.13), fur2); lo.position.y = -0.14; kn.add(lo);
      var paw = new THREE.Mesh(boxGeo(0.24, 0.1, 0.16), dark); paw.position.set(0.05, -0.28, 0); kn.add(paw);
      return { hp: hp, kn: kn };
    }
    var legFL = leg(0.32, 1), legFR = leg(0.32, -1), legBL = leg(-0.34, 1), legBR = leg(-0.34, -1);

    ud.main = main; ud.head = head; ud.tail = tail; ud.aura = aura; ud.shadow = shadow;
    ud.legFL = legFL; ud.legFR = legFR; ud.legBL = legBL; ud.legBR = legBR;
    g.userData = ud;
    return g;
  }

  /* ── 보스 3종 빌더 (기존 대비 60~70% 크기 · 서로 다른 외형) ─────
     Stage 1: 암흑 도깨비 닌자 (보라·흑색 닌자 + 붉은 도깨비 가면 + 마검)
     Stage 2: 대왕 요괴 (붉은 오니 괴물 + 뿔·이빨·철퇴)
     Stage 3: 기계 지옥 닌자 군주 (강철 기계 닌자 + 붉은 코어·플라즈마 검·제트팩) */

  function makeBossDokkaebi() {
    var g = new THREE.Group();
    var dark = mat(0x241a3c, { rough: 0.62 });
    var purple = mat(0x5a2f8a, { rough: 0.5, metal: 0.15 });
    var purple2 = mat(0x3a2060, { rough: 0.7 });
    var gold = mat(0xffc83d, { metal: 0.6, rough: 0.32, emissive: 0x4a3300, emi: 0.4 });
    var redM = mat(0xd8343a, { rough: 0.7 });
    var bone = mat(0xf3ead2, { rough: 0.7 });
    var eyeM = new THREE.MeshBasicMaterial({ color: 0xff4a3a });

    var shadow = new THREE.Mesh(K.geo('acSh', function () { var c = new THREE.CircleGeometry(1, 16); c.rotateX(-Math.PI / 2); return c; }),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false }));
    shadow.scale.set(1.25, 1, 0.6); shadow.position.y = 0.02; g.add(shadow);

    var aura = new THREE.Sprite(new THREE.SpriteMaterial({
      map: K.glowTexture('rgba(190,90,255,.85)'), color: 0xb44cff, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    aura.scale.set(4.0, 4.0, 1); aura.position.set(-0.2, 1.5, -0.5); g.add(aura);

    // 다리 (짧고 두껍게 · 앞뒤로 벌린 자세)
    function leg(side) {
      var hp = new THREE.Group(); hp.position.set(0.06 * side, 0.98, 0.3 * side); g.add(hp);
      var th = new THREE.Mesh(boxGeo(0.42, 0.56, 0.36), dark); th.position.y = -0.28; hp.add(th);
      var kn = new THREE.Group(); kn.position.y = -0.56; hp.add(kn);
      var sh = new THREE.Mesh(boxGeo(0.38, 0.42, 0.34), purple2); sh.position.y = -0.21; kn.add(sh);
      var guard = new THREE.Mesh(boxGeo(0.4, 0.16, 0.38), gold); guard.position.y = -0.34; kn.add(guard);
      var foot = new THREE.Mesh(boxGeo(0.62, 0.16, 0.38), gold); foot.position.set(0.12, -0.48, 0); kn.add(foot);
      return { hp: hp, kn: kn };
    }
    var legL = leg(-1), legR = leg(1);

    // 몸통 (옆모습에서도 두툼하게 보이도록 앞뒤 두께를 크게)
    var hips = new THREE.Group(); hips.position.y = 1.06; g.add(hips);
    var torso = new THREE.Mesh(boxGeo(0.86, 0.92, 0.96), purple2); torso.position.y = 0.42; hips.add(torso);
    var chest = new THREE.Mesh(boxGeo(0.98, 0.46, 1.06), purple); chest.position.set(0.05, 0.6, 0); hips.add(chest);
    var trim = new THREE.Mesh(boxGeo(0.3, 0.12, 1.1), gold); trim.position.set(0.42, 0.46, 0); hips.add(trim);
    var belt = new THREE.Mesh(boxGeo(0.9, 0.2, 1.0), dark); belt.position.y = 0.02; hips.add(belt);
    var knot = new THREE.Mesh(boxGeo(0.22, 0.22, 0.22), mat(0xc41f45, { rough: 0.7 })); knot.position.set(-0.48, 0.02, 0.16); hips.add(knot);
    // 어깨 망토(도깨비 털) — 어깨 둘레
    var mane = new THREE.Mesh(K.geo('acDkMane', function () { return new THREE.IcosahedronGeometry(0.62, 0); }), dark);
    mane.position.set(0.0, 0.86, 0); mane.scale.set(1.05, 0.62, 1.2); hips.add(mane);
    var skirt = new THREE.Mesh(boxGeo(0.8, 0.46, 0.92), mat(0x1a1230, { rough: 0.85 })); skirt.position.y = -0.3; hips.add(skirt);

    // 머리 (도깨비 얼굴: 붉은 피부 · 뿔 2개 · 송곳니)
    var head = new THREE.Group(); head.position.set(0.26, 1.34, 0); hips.add(head);
    var neck = new THREE.Mesh(K.cylGeo(0.18, 0.24, 0.3, 8), dark); neck.position.set(-0.14, -0.42, 0); neck.rotation.z = 0.35; head.add(neck);
    var face = new THREE.Mesh(K.sphereGeo(0.46, 16), redM); face.scale.set(1.04, 1, 0.92); head.add(face);
    var hair = new THREE.Mesh(K.geo('acDkHair', function () { return new THREE.IcosahedronGeometry(0.5, 0); }), dark);
    hair.position.set(-0.42, 0.1, 0); hair.scale.set(0.72, 1.0, 0.96); head.add(hair);
    for (var hi = 0; hi < 3; hi++) {
      var htuft = new THREE.Mesh(K.coneGeo(0.1, 0.36, 4), dark);
      htuft.position.set(-0.5, 0.24 + (hi - 1) * 0.1, (hi - 1) * 0.26); htuft.rotation.z = 1.5; head.add(htuft);
    }
    var snout = new THREE.Mesh(boxGeo(0.4, 0.3, 0.46), mat(0xb82c30, { rough: 0.72 })); snout.position.set(0.44, -0.14, 0); head.add(snout);
    var nose = new THREE.Mesh(boxGeo(0.12, 0.12, 0.16), dark); nose.position.set(0.63, -0.05, 0); head.add(nose);
    var jaw = new THREE.Mesh(boxGeo(0.34, 0.16, 0.44), dark); jaw.position.set(0.44, -0.33, 0); head.add(jaw);
    for (var fi = 0; fi < 2; fi++) {
      var fang = new THREE.Mesh(K.coneGeo(0.07, 0.2, 4), bone); fang.position.set(0.46, -0.26, fi ? 0.16 : -0.16); head.add(fang);
    }
    var hornL = new THREE.Mesh(K.coneGeo(0.12, 0.62, 6), gold); hornL.position.set(0.02, 0.42, 0.3); hornL.rotation.x = -0.55; hornL.rotation.z = -0.12; head.add(hornL);
    var hornR = hornL.clone(); hornR.position.z = -0.3; hornR.rotation.x = 0.55; head.add(hornR);
    // 눈: 옆에서 봐도 보이도록 양옆에 크게
    for (var ei = 0; ei < 2; ei++) {
      var ez = ei ? -0.3 : 0.3;
      var eye = new THREE.Mesh(K.sphereGeo(0.105, 8), eyeM); eye.position.set(0.26, 0.08, ez); head.add(eye);
      var eyeball = new THREE.Mesh(K.sphereGeo(0.14, 8), mat(0x2a0a10, { basic: true })); eyeball.position.set(0.24, 0.08, ez); eyeball.scale.set(0.8, 0.9, 0.9); head.add(eyeball);
      var eb = new THREE.Mesh(boxGeo(0.16, 0.09, 0.22), dark); eb.position.set(0.3, 0.22, ez); eb.rotation.z = -0.35; head.add(eb);
      if (ei === 0) {
        var eyeGlowN = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.glowTexture('rgba(255,90,60,.95)'), color: 0xff4a3a, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
        eyeGlowN.scale.set(0.9, 0.7, 1); eyeGlowN.position.set(0.3, 0.08, 0.34); head.add(eyeGlowN);
      }
    }
    var eyeGlow = head.children[head.children.length - 1];
    // 가면 띠
    var maskStripe = new THREE.Mesh(boxGeo(0.06, 0.5, 0.9), mat(0x1a1230, { basic: true })); maskStripe.position.set(0.32, 0.02, 0); head.add(maskStripe);

    // 팔 — 어깨에서 앞으로 뻗는 자세 (옆모습 실루엣이 넓게)
    function arm(side) {
      var sh = new THREE.Group(); sh.position.set(0.04, 0.82, 0.62 * side); hips.add(sh);
      var pad = new THREE.Mesh(boxGeo(0.56, 0.3, 0.44), purple); pad.position.y = 0.06; sh.add(pad);
      var spk = new THREE.Mesh(K.coneGeo(0.12, 0.36, 5), gold); spk.position.set(0, 0.26, 0.14 * side); sh.add(spk);
      var up = new THREE.Mesh(boxGeo(0.3, 0.56, 0.28), dark); up.position.y = -0.32; sh.add(up);
      var el = new THREE.Group(); el.position.y = -0.62; sh.add(el);
      var lo = new THREE.Mesh(boxGeo(0.28, 0.5, 0.26), purple2); lo.position.y = -0.24; el.add(lo);
      var hand = new THREE.Mesh(K.sphereGeo(0.16, 8), redM); hand.position.y = -0.54; el.add(hand);
      return { sh: sh, el: el };
    }
    var armL = arm(-1), armR = arm(1);

    // 오른손 마검 (앞쪽으로 비스듬히 든다)
    var sword = new THREE.Group(); sword.position.y = -0.54; sword.rotation.z = -0.55; armR.el.add(sword);
    var sGuard = new THREE.Mesh(boxGeo(0.46, 0.12, 0.24), gold); sGuard.position.y = 0.14; sword.add(sGuard);
    var sBlade = new THREE.Mesh(boxGeo(0.2, 2.0, 0.12), mat(0x2a1640, { basic: true })); sBlade.position.y = 1.15; sword.add(sBlade);
    var sEdge = new THREE.Mesh(boxGeo(0.08, 1.98, 0.14), mat(0xff6ae0, { basic: true })); sEdge.position.set(0.09, 1.15, 0); sword.add(sEdge);
    var sTip = new THREE.Mesh(K.coneGeo(0.16, 0.46, 4), mat(0xff8af0, { basic: true })); sTip.position.y = 2.38; sword.add(sTip);
    var sGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.glowTexture('rgba(220,110,255,.95)'), color: 0xd070ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    sGlow.scale.set(1.3, 3.0, 1); sGlow.position.set(0.06, 1.2, 0.15); sword.add(sGlow);

    // 왼손 큰 수리검
    var star = makeShurikenMesh(0xff7a8a); star.scale.setScalar(0.78); star.position.set(0.12, -0.6, 0.12); armL.el.add(star);

    // 망토
    var cape = new THREE.Group(); cape.position.set(-0.42, 1.7, 0); g.add(cape);
    var capeM = new THREE.Mesh(boxGeo(0.16, 1.7, 1.28), mat(0x3a1a5a, { rough: 0.9 })); capeM.position.y = -0.82; cape.add(capeM);
    var capeM2 = new THREE.Mesh(boxGeo(0.14, 0.62, 1.06), mat(0x6a2a9a, { rough: 0.9 })); capeM2.position.set(-0.14, -1.6, 0); capeM2.rotation.z = 0.2; cape.add(capeM2);

    g.userData = {
      body: torso, flashMesh: torso, flashBase: purple2, rageBase: mat(0xff7a5a, { rough: 0.5 }),
      head: head, armL: armL, armR: armR, legL: legL, legR: legR, cape: cape, sword: sword, star: star, weaponNode: sword,
      armZ: 0.62, eyeM: eyeM, eyeGlow: eyeGlow, sGlow: sGlow, aura: aura, shadow: shadow, shadowX: 1.25, shadowZ: 0.6,
      height: 2.9, kind: 'dokkaebi'
    };
    return g;
  }

  function makeBossOgre() {
    var g = new THREE.Group();
    var skinM = mat(0xc8422e, { rough: 0.78 });
    var skinD = mat(0x8a2a20, { rough: 0.82 });
    var skinL = mat(0xe07a5a, { rough: 0.8 });
    var iron = mat(0x4a5068, { metal: 0.45, rough: 0.5 });
    var ironD = mat(0x22263a, { rough: 0.6 });
    var goldM = mat(0xffc83d, { metal: 0.6, rough: 0.32 });
    var bone = mat(0xfff2d8, { rough: 0.6 });
    var hairM = mat(0x241a2a, { rough: 0.85 });
    var clothM = mat(0x8a5a2a, { rough: 0.82 });
    var eyeM = new THREE.MeshBasicMaterial({ color: 0xffe24a });

    var shadow = new THREE.Mesh(K.geo('acSh', function () { var c = new THREE.CircleGeometry(1, 16); c.rotateX(-Math.PI / 2); return c; }),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false }));
    shadow.scale.set(1.5, 1, 0.7); shadow.position.y = 0.02; g.add(shadow);

    var aura = new THREE.Sprite(new THREE.SpriteMaterial({
      map: K.glowTexture('rgba(255,120,60,.85)'), color: 0xff7a3a, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    aura.scale.set(4.4, 4.0, 1); aura.position.set(-0.2, 1.5, -0.5); g.add(aura);

    // 짧고 굵은 다리 (앞뒤로 크게 벌림)
    function leg(side) {
      var hp = new THREE.Group(); hp.position.set(0.06, 0.95, 0.44 * side); g.add(hp);
      var th = new THREE.Mesh(boxGeo(0.62, 0.6, 0.56), skinD); th.position.y = -0.3; hp.add(th);
      var kn = new THREE.Group(); kn.position.y = -0.6; hp.add(kn);
      var sh = new THREE.Mesh(boxGeo(0.54, 0.4, 0.5), skinM); sh.position.y = -0.2; kn.add(sh);
      var foot = new THREE.Mesh(boxGeo(0.78, 0.22, 0.56), skinD); foot.position.set(0.14, -0.44, 0); kn.add(foot);
      for (var ti = 0; ti < 3; ti++) {
        var toe = new THREE.Mesh(K.coneGeo(0.09, 0.26, 4), bone); toe.rotation.z = -Math.PI / 2;
        toe.position.set(0.56, -0.42, (ti - 1) * 0.18); kn.add(toe);
      }
      return { hp: hp, kn: kn };
    }
    var legL = leg(-1), legR = leg(1);

    // 거대한 몸통 (앞뒤로 두껍게)
    var body = new THREE.Group(); body.position.y = 1.86; g.add(body);
    // 각진 몸통(이 게임 아트 스타일에 맞춘 박스형) + 앞으로 불룩한 배
    var torso = new THREE.Mesh(boxGeo(0.94, 1.16, 1.1), skinM); torso.position.y = 0.04; body.add(torso);
    var shoulders = new THREE.Mesh(boxGeo(0.84, 0.34, 1.24), skinD); shoulders.position.y = 0.56; body.add(shoulders);
    var belly = new THREE.Mesh(K.sphereGeo(0.5, 14), mat(0xd0644a, { rough: 0.8 })); belly.scale.set(0.8, 0.9, 0.9); belly.position.set(0.44, -0.18, 0); body.add(belly);
    var pecL = new THREE.Mesh(K.sphereGeo(0.36, 10), skinL); pecL.position.set(0.46, 0.36, 0.34); pecL.scale.set(0.85, 0.62, 1); body.add(pecL);
    var pecR = pecL.clone(); pecR.position.z = -0.34; body.add(pecR);
    // 가슴 가죽끈 (대각선)
    var strap = new THREE.Mesh(boxGeo(0.12, 1.2, 0.24), mat(0x6a4a2a, { rough: 0.85 })); strap.position.set(0.48, 0.06, 0.3); strap.rotation.z = 0.42; body.add(strap);
    var strap2 = strap.clone(); strap2.position.z = -0.3; strap2.rotation.z = 0.42; body.add(strap2);
    // 철제 어깨 갑옷 (어깨 위 작게)
    var pauldronM = new THREE.Mesh(boxGeo(0.56, 0.18, 0.5), iron);
    pauldronM.position.set(0.0, 0.6, 0.5); body.add(pauldronM);
    var pauldron2 = pauldronM.clone(); pauldron2.position.z = -0.5; body.add(pauldron2);
    var spikeM = new THREE.Mesh(K.coneGeo(0.08, 0.24, 5), goldM); spikeM.position.set(-0.02, 0.78, 0.5); body.add(spikeM);
    var spike2 = spikeM.clone(); spike2.position.z = -0.5; body.add(spike2);
    // 허리 천 + 띠
    var belt = new THREE.Mesh(boxGeo(1.14, 0.34, 1.34), clothM); belt.position.set(0, -0.72, 0); body.add(belt);
    var buckle = new THREE.Mesh(K.sphereGeo(0.22, 10), goldM); buckle.position.set(0.62, -0.72, 0); body.add(buckle);
    var loin = new THREE.Mesh(K.coneGeo(0.5, 0.62, 6), clothM); loin.rotation.z = Math.PI; loin.position.set(0.1, -1.1, 0); body.add(loin);
    // 등에 난 털
    var backFur = new THREE.Mesh(K.geo('acOgreFur', function () { return new THREE.IcosahedronGeometry(0.6, 0); }), hairM);
    backFur.position.set(-0.7, 0.5, 0); backFur.scale.set(0.8, 1.1, 1.1); body.add(backFur);

    // 머리 (거대한 오니 얼굴 · 옆에서도 얼굴이 보이게)
    var head = new THREE.Group(); head.position.set(0.32, 1.62, 0); body.add(head);
    var skull = new THREE.Mesh(boxGeo(0.66, 0.6, 0.7), skinM); skull.position.y = 0.06; head.add(skull);
    var crown = new THREE.Mesh(boxGeo(0.5, 0.2, 0.76), skinD); crown.position.set(-0.06, 0.36, 0); head.add(crown);
    // 목 (머리와 몸통을 떼어 보이게)
    var neck = new THREE.Mesh(boxGeo(0.4, 0.34, 0.48), skinD); neck.position.set(-0.08, -0.3, 0); head.add(neck);
    var jaw = new THREE.Mesh(boxGeo(0.52, 0.34, 0.74), skinD); jaw.position.set(0.3, -0.24, 0); head.add(jaw);
    var snout = new THREE.Mesh(boxGeo(0.42, 0.34, 0.5), skinL); snout.position.set(0.5, 0.0, 0); head.add(snout);
    var nose = new THREE.Mesh(boxGeo(0.14, 0.12, 0.2), skinD); nose.position.set(0.72, 0.08, 0); head.add(nose);
    // 입 + 송곳니
    var mouth = new THREE.Mesh(boxGeo(0.12, 0.16, 0.56), mat(0x2a0a10, { basic: true })); mouth.position.set(0.58, -0.22, 0); head.add(mouth);
    for (var fi2 = 0; fi2 < 2; fi2++) {
      var fz = fi2 ? -0.2 : 0.2;
      var fangU = new THREE.Mesh(K.coneGeo(0.09, 0.28, 5), bone); fangU.position.set(0.6, -0.14, fz); fangU.rotation.z = Math.PI; head.add(fangU);
      var fangD = new THREE.Mesh(K.coneGeo(0.08, 0.22, 5), bone); fangD.position.set(0.6, -0.3, fz * 0.6); head.add(fangD);
    }
    // 뿔 (크게)
    var hornL = new THREE.Mesh(K.coneGeo(0.2, 0.95, 7), bone); hornL.position.set(0.06, 0.5, 0.3); hornL.rotation.x = -0.5; hornL.rotation.z = -0.1; head.add(hornL);
    var hornR = hornL.clone(); hornR.position.z = -0.34; hornR.rotation.x = 0.5; head.add(hornR);
    // 눈 (양옆 크게 · 노란 발광)
    var eyeGlow = null;
    for (var ei2 = 0; ei2 < 2; ei2++) {
      var ez2 = ei2 ? -0.36 : 0.36;
      var eyeS = new THREE.Mesh(boxGeo(0.16, 0.2, 0.1), mat(0x1a0508, { basic: true })); eyeS.position.set(0.5, 0.1, ez2); head.add(eyeS);
      var eye = new THREE.Mesh(boxGeo(0.1, 0.12, 0.1), eyeM); eye.position.set(0.53, 0.1, ez2); head.add(eye);
      var brow = new THREE.Mesh(boxGeo(0.2, 0.13, 0.36), skinD); brow.position.set(0.52, 0.26, ez2); brow.rotation.z = -0.28; head.add(brow);
      if (ei2 === 0) {
        eyeGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.glowTexture('rgba(255,230,90,.95)'), color: 0xffe24a, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
        eyeGlow.scale.set(1.2, 0.9, 1); eyeGlow.position.set(0.56, 0.1, 0.42); head.add(eyeGlow);
      }
    }
    // 갈기
    var mane = new THREE.Group(); head.add(mane);
    for (var mi = 0; mi < 5; mi++) {
      var tuft = new THREE.Mesh(K.coneGeo(0.16, 0.5, 4), hairM);
      tuft.position.set(-0.5 - (mi % 2) * 0.12, 0.16 + (mi - 2) * 0.1, (mi - 2) * 0.24);
      tuft.rotation.z = 1.9;
      mane.add(tuft);
    }
    var backHair = new THREE.Mesh(boxGeo(0.24, 0.72, 0.6), hairM);
    backHair.position.set(-0.44, -0.14, 0); head.add(backHair);

    // 팔 (어깨 → 굵은 팔 → 커다란 주먹)
    function arm(side) {
      var sh = new THREE.Group(); sh.position.set(-0.04, 1.1, 0.56 * side); body.add(sh);
      var up = new THREE.Mesh(boxGeo(0.4, 0.64, 0.38), skinM); up.position.set(0.04, -0.32, 0); sh.add(up);
      var el = new THREE.Group(); el.position.y = -0.64; sh.add(el);
      var lo = new THREE.Mesh(boxGeo(0.34, 0.54, 0.34), skinM); lo.position.y = -0.26; el.add(lo);
      var band = new THREE.Mesh(boxGeo(0.38, 0.14, 0.38), iron); band.position.y = -0.42; el.add(band);
      var fist = new THREE.Mesh(boxGeo(0.44, 0.4, 0.44), skinD); fist.position.set(0.06, -0.7, 0); el.add(fist);
      return { sh: sh, el: el };
    }
    var armL = arm(-1), armR = arm(1);

    // 오른손 철퇴(가네보) — 앞쪽으로 비스듬히
    var club = new THREE.Group(); club.position.y = -0.6; club.rotation.z = -2.5; club.scale.setScalar(0.86); armR.el.add(club);
    var cShaft = new THREE.Mesh(boxGeo(0.16, 1.3, 0.16), mat(0x7a5230, { rough: 0.85 })); cShaft.position.y = 0.5; club.add(cShaft);
    var cHead = new THREE.Mesh(boxGeo(0.42, 0.78, 0.5), iron); cHead.position.y = 1.3; club.add(cHead);
    var cCap = new THREE.Mesh(boxGeo(0.46, 0.14, 0.54), goldM); cCap.position.y = 1.72; club.add(cCap);
    for (var ci = 0; ci < 10; ci++) {
      var stud = new THREE.Mesh(K.coneGeo(0.085, 0.22, 4), goldM);
      var side2 = ci % 2 ? 1 : -1;
      stud.position.set(side2 * 0.32, 1.16 + Math.floor(ci / 2) * 0.22, 0);
      stud.rotation.z = side2 > 0 ? -Math.PI / 2 : Math.PI / 2; club.add(stud);
    }
    var cGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.glowTexture('rgba(255,150,80,.95)'), color: 0xff9a4a, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
    cGlow.scale.set(1.8, 2.1, 1); cGlow.position.y = 1.5; club.add(cGlow);

    // 꼬리
    var tail = new THREE.Group(); tail.position.set(-0.95, 1.5, 0); g.add(tail);
    var tailM = new THREE.Mesh(K.cylGeo(0.11, 0.26, 1.0, 6), skinD); tailM.position.y = -0.45; tail.add(tailM);
    var tailTip = new THREE.Mesh(K.coneGeo(0.16, 0.34, 5), hairM); tailTip.position.y = -1.0; tail.add(tailTip);
    tail.rotation.z = -2.3;

    g.userData = {
      body: torso, flashMesh: torso, flashBase: skinM, rageBase: mat(0xffb060, { rough: 0.5 }),
      head: head, armL: armL, armR: armR, legL: legL, legR: legR, club: club, cGlow: cGlow, weaponNode: club, mouthGlow: null,
      armZ: 0.66, eyeM: eyeM, eyeGlow: eyeGlow, aura: aura, shadow: shadow, shadowX: 1.5, shadowZ: 0.7,
      height: 3.2, kind: 'ogre'
    };
    return g;
  }

  function makeBossMecha() {
    var g = new THREE.Group();
    var steel = mat(0x9aa8bf, { metal: 0.75, rough: 0.26 });
    var steelD = mat(0x2e3648, { rough: 0.45, metal: 0.5 });
    var steelB = mat(0x4a5a7a, { metal: 0.7, rough: 0.32 });
    var gold = mat(0xffc83d, { metal: 0.65, rough: 0.3 });
    var redGlow = new THREE.MeshBasicMaterial({ color: 0xff3b2e });
    var cyan = new THREE.MeshBasicMaterial({ color: 0x7df3ff });

    var shadow = new THREE.Mesh(K.geo('acSh', function () { var c = new THREE.CircleGeometry(1, 16); c.rotateX(-Math.PI / 2); return c; }),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false }));
    shadow.scale.set(1.2, 1, 0.6); shadow.position.y = 0.02; g.add(shadow);

    var aura = new THREE.Sprite(new THREE.SpriteMaterial({
      map: K.glowTexture('rgba(255,100,80,.85)'), color: 0xff5a4a, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    aura.scale.set(3.8, 3.8, 1); aura.position.set(-0.2, 1.5, -0.5); g.add(aura);

    function leg(side) {
      var hp = new THREE.Group(); hp.position.set(0.04, 1.0, 0.3 * side); g.add(hp);
      var th = new THREE.Mesh(boxGeo(0.4, 0.56, 0.36), steelD); th.position.y = -0.28; hp.add(th);
      var kn = new THREE.Group(); kn.position.y = -0.56; hp.add(kn);
      var kj = new THREE.Mesh(K.geo('acMeKnee', function () { return new THREE.DodecahedronGeometry(0.22, 0); }), gold); kj.position.y = 0.02; kn.add(kj);
      var sh = new THREE.Mesh(boxGeo(0.36, 0.44, 0.34), steelB); sh.position.y = -0.22; kn.add(sh);
      var foot = new THREE.Mesh(boxGeo(0.66, 0.2, 0.4), steel); foot.position.set(0.12, -0.46, 0); kn.add(foot);
      var heel = new THREE.Mesh(boxGeo(0.18, 0.22, 0.34), steelD); heel.position.set(-0.16, -0.42, 0); kn.add(heel);
      return { hp: hp, kn: kn };
    }
    var legL = leg(-1), legR = leg(1);

    var hips = new THREE.Group(); hips.position.y = 1.14; g.add(hips);
    var torso = new THREE.Mesh(boxGeo(0.9, 0.94, 1.0), steelB); torso.position.y = 0.44; hips.add(torso);
    var chest = new THREE.Mesh(boxGeo(1.0, 0.5, 1.06), steel); chest.position.set(0.04, 0.62, 0); hips.add(chest);
    var chestLine = new THREE.Mesh(boxGeo(1.02, 0.08, 1.08), gold); chestLine.position.set(0.04, 0.4, 0); hips.add(chestLine);
    var coreM = new THREE.Mesh(K.sphereGeo(0.19, 12), redGlow); coreM.position.set(0.52, 0.4, 0); hips.add(coreM);
    var coreGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.glowTexture('rgba(255,90,60,.95)'), color: 0xff4a3a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    coreGlow.scale.set(1.5, 1.5, 1); coreGlow.position.set(0.56, 0.4, 0.3); hips.add(coreGlow);
    var belt = new THREE.Mesh(boxGeo(0.92, 0.18, 1.02), steelD); belt.position.y = 0.02; hips.add(belt);

    // 머리: 헬멧 + 붉은 바이저 + 안테나
    var head = new THREE.Group(); head.position.set(0.24, 1.34, 0); hips.add(head);
    var neck = new THREE.Mesh(K.cylGeo(0.16, 0.22, 0.26, 8), steelD); neck.position.set(-0.12, -0.42, 0); neck.rotation.z = 0.3; head.add(neck);
    var helm = new THREE.Mesh(boxGeo(0.66, 0.52, 0.58), steel); head.add(helm);
    var faceMask = new THREE.Mesh(boxGeo(0.3, 0.34, 0.42), steelD); faceMask.position.set(0.42, -0.06, 0); head.add(faceMask);
    var visor = new THREE.Mesh(boxGeo(0.1, 0.14, 0.5), redGlow); visor.position.set(0.3, 0.06, 0); head.add(visor);
    var visorGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.glowTexture('rgba(255,90,60,.95)'), color: 0xff4a3a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    visorGlow.scale.set(1.1, 0.7, 1); visorGlow.position.set(0.34, 0.06, 0.3); head.add(visorGlow);
    var crest = new THREE.Mesh(boxGeo(0.16, 0.4, 0.1), gold); crest.position.set(0.02, 0.42, 0); crest.rotation.z = -0.12; head.add(crest);
    var antL = new THREE.Mesh(K.coneGeo(0.06, 0.56, 5), gold); antL.position.set(-0.1, 0.44, 0.26); antL.rotation.x = -0.3; antL.rotation.z = 0.25; head.add(antL);
    var antR = antL.clone(); antR.position.z = -0.26; antR.rotation.x = 0.3; head.add(antR);
    var cheek = new THREE.Mesh(boxGeo(0.16, 0.2, 0.2), steelB); cheek.position.set(0.44, -0.1, 0.28); head.add(cheek);

    function arm(side) {
      var sh = new THREE.Group(); sh.position.set(0.02, 0.82, 0.62 * side); hips.add(sh);
      var pad = new THREE.Mesh(boxGeo(0.62, 0.4, 0.48), steel); pad.position.y = 0.06; sh.add(pad);
      var pad2 = new THREE.Mesh(boxGeo(0.5, 0.14, 0.5), gold); pad2.position.y = 0.26; sh.add(pad2);
      var spk = new THREE.Mesh(K.coneGeo(0.12, 0.4, 5), gold); spk.position.set(0, 0.42, 0.2 * side); spk.rotation.x = 0.25 * side; sh.add(spk);
      var up = new THREE.Mesh(boxGeo(0.3, 0.56, 0.3), steelD); up.position.y = -0.32; sh.add(up);
      var el = new THREE.Group(); el.position.y = -0.62; sh.add(el);
      var joint = new THREE.Mesh(K.geo('acMeElbow', function () { return new THREE.DodecahedronGeometry(0.18, 0); }), steel); el.add(joint);
      var lo = new THREE.Mesh(boxGeo(0.32, 0.5, 0.32), steelB); lo.position.y = -0.28; el.add(lo);
      var hand = new THREE.Mesh(boxGeo(0.36, 0.26, 0.36), steelD); hand.position.y = -0.6; el.add(hand);
      return { sh: sh, el: el };
    }
    var armL = arm(-1), armR = arm(1);

    // 오른팔 플라즈마 블레이드 (앞으로 비스듬히)
    var eBlade = new THREE.Group(); eBlade.position.y = -0.6; eBlade.rotation.z = -0.6; armR.el.add(eBlade);
    var hilt = new THREE.Mesh(boxGeo(0.18, 0.36, 0.18), gold); eBlade.add(hilt);
    var bladeG = new THREE.Mesh(boxGeo(0.18, 1.9, 0.14), mat(0x143a5a, { basic: true })); bladeG.position.y = 1.15; eBlade.add(bladeG);
    var bladeC = new THREE.Mesh(boxGeo(0.08, 1.88, 0.16), redGlow); bladeC.position.set(0.05, 1.15, 0); eBlade.add(bladeC);
    var bladeTip = new THREE.Mesh(K.coneGeo(0.16, 0.44, 4), cyan); bladeTip.position.y = 2.3; eBlade.add(bladeTip);
    var bGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.glowTexture('rgba(255,80,60,.95)'), color: 0xff5a4a, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
    bGlow.scale.set(1.4, 3.0, 1); bGlow.position.set(0, 1.2, 0.15); eBlade.add(bGlow);

    // 왼팔 블래스터
    var blaster = new THREE.Group(); blaster.position.set(0.18, -0.62, 0); armL.el.add(blaster);
    var bBody = new THREE.Mesh(boxGeo(0.62, 0.3, 0.34), steelD); bBody.position.x = 0.14; blaster.add(bBody);
    var muzzle = new THREE.Mesh(K.cylGeo(0.13, 0.15, 0.34, 8), steel); muzzle.rotation.z = Math.PI / 2; muzzle.position.x = 0.52; blaster.add(muzzle);
    var mGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.glowTexture('rgba(120,240,255,.95)'), color: 0x7df3ff, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }));
    mGlow.scale.set(0.95, 0.95, 1); mGlow.position.x = 0.72; blaster.add(mGlow);

    // 제트팩 + 화염
    var jet = new THREE.Group(); jet.position.set(-0.56, 0.6, 0); hips.add(jet);
    var jBody = new THREE.Mesh(boxGeo(0.36, 0.8, 0.72), steelD); jet.add(jBody);
    var jTrim = new THREE.Mesh(boxGeo(0.4, 0.1, 0.76), gold); jTrim.position.y = 0.2; jet.add(jTrim);
    var flameL = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.glowTexture('rgba(255,170,60,.95)'), color: 0xff9a3a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    flameL.scale.set(0.8, 1.5, 1); flameL.position.set(-0.1, -0.66, 0.26); jet.add(flameL);
    var flameR = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.glowTexture('rgba(255,170,60,.95)'), color: 0xff9a3a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    flameR.scale.set(0.8, 1.5, 1); flameR.position.set(-0.1, -0.66, -0.26); jet.add(flameR);

    g.userData = {
      body: torso, flashMesh: torso, flashBase: steelB, rageBase: mat(0xff8a6a, { rough: 0.4 }),
      head: head, armL: armL, armR: armR, legL: legL, legR: legR, weaponNode: eBlade,
      coreM: coreM, coreGlow: coreGlow, visor: visor, visorGlow: visorGlow, bGlow: bGlow, mGlow: mGlow, flameL: flameL, flameR: flameR, jet: jet,
      armZ: 0.62, aura: aura, shadow: shadow, shadowX: 1.2, shadowZ: 0.6,
      height: 3.0, kind: 'mecha'
    };
    return g;
  }

  /* ── 스테이지별 보스 설정 ─────────────────────── */
  var BOSS_TYPES = [
    {
      key: 'dokkaebi', name: '암흑 도깨비 닌자', build: makeBossDokkaebi,
      hp: 34, height: 2.9, scale: 0.78, speed: 1.9, contact: 1.4,
      volley: { kind: 'shuriken', n: 3, n2: 5, spread: 0.24, speed: 9.0, wind: 0.34 },
      jump: { vy: 14.6, vxMax: 7.5, shock: 10.5, shockLife: 0.95 },
      dash: { wind: 0.55, speed: 12.0, time: 0.5 },
      melee: { wind: 0.4, range: 2.5 },
      burrow: { warn: 0.95 },
      weights: { jump: 0.24, dash: 0.18, burrow: 0.24, volley: 0.2, melee: 0.14 }
    },
    {
      key: 'ogre', name: '대왕 요괴', build: makeBossOgre,
      hp: 46, height: 3.2, scale: 0.84, speed: 1.55, contact: 1.6,
      volley: { kind: 'fire', n: 1, n2: 3, spread: 0.32, speed: 8.6, wind: 0.42 },
      jump: { vy: 14.2, vxMax: 6.2, shock: 9.8, shockLife: 1.15 },
      dash: { wind: 0.68, speed: 10.5, time: 0.62 },
      melee: { wind: 0.58, range: 2.9 },
      burrow: { warn: 1.05 },
      summon: { kind: 'dog', n: 2, n2: 3 },
      weights: { jump: 0.28, dash: 0.16, burrow: 0.16, volley: 0.14, melee: 0.1, summon: 0.16 }
    },
    {
      key: 'mecha', name: '기계 지옥 닌자 군주', build: makeBossMecha,
      hp: 58, height: 3.0, scale: 0.8, speed: 1.8, contact: 1.4,
      volley: { kind: 'orb', n: 3, n2: 5, spread: 0.2, speed: 11.0, wind: 0.3 },
      jump: { vy: 15.2, vxMax: 8.0, shock: 11.5, shockLife: 0.95 },
      dash: { wind: 0.5, speed: 13.0, time: 0.48 },
      melee: { wind: 0.38, range: 2.5 },
      burrow: { warn: 0.9 },
      summon: { kind: 'para', n: 1, n2: 2 },
      weights: { jump: 0.2, dash: 0.14, burrow: 0.2, volley: 0.26, melee: 0.06, summon: 0.14 }
    }
  ];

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

  /* ── 경고 삼각형 텍스처 (적·보스 예고 표시 공용) ───── */
  var warnTexShared = null;
  function getWarnTex() {
    if (!warnTexShared) {
      warnTexShared = K.canvasTex(96, 96, function (c) {
        c.clearRect(0, 0, 96, 96);
        c.beginPath(); c.moveTo(48, 7); c.lineTo(91, 85); c.lineTo(5, 85); c.closePath();
        c.fillStyle = '#ffd23d'; c.fill();
        c.lineWidth = 8; c.lineJoin = 'round'; c.strokeStyle = '#ff3b30'; c.stroke();
        c.fillStyle = '#1a1420';
        c.beginPath(); c.moveTo(42, 33); c.lineTo(54, 33); c.lineTo(51, 62); c.lineTo(45, 62); c.closePath(); c.fill();
        c.beginPath(); c.arc(48, 73, 5, 0, Math.PI * 2); c.fill();
      });
    }
    return warnTexShared;
  }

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

  /* ── 적 원거리 투사체 메시: 화살 · 창 · 화염구/플라즈마 ───── */
  function makeArrowMesh() {
    var g = new THREE.Group();
    var shaft = new THREE.Mesh(boxGeo(1.0, 0.06, 0.06), mat(0xd8b884, { basic: true })); g.add(shaft);
    var head = new THREE.Mesh(K.geo('acArrowHead', function () { return new THREE.ConeGeometry(0.11, 0.3, 5); }), mat(0xfff2c8, { basic: true }));
    head.rotation.z = -Math.PI / 2; head.position.x = 0.62; g.add(head);
    var f1 = new THREE.Mesh(boxGeo(0.24, 0.14, 0.03), mat(0xff5a4a, { basic: true })); f1.position.set(-0.44, 0.05, 0); f1.rotation.z = 0.5; g.add(f1);
    var f2 = new THREE.Mesh(boxGeo(0.24, 0.14, 0.03), mat(0xff5a4a, { basic: true })); f2.position.set(-0.44, -0.05, 0); f2.rotation.z = -0.5; g.add(f2);
    var glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.glowTexture('rgba(255,170,90,.9)'), color: 0xffb060, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.scale.set(1.0, 0.5, 1); glow.position.x = 0.2; g.add(glow);
    return g;
  }

  function makeSpearMesh() {
    var g = new THREE.Group();
    var shaft = new THREE.Mesh(boxGeo(1.85, 0.085, 0.085), mat(0x9a7244, { basic: true })); shaft.position.x = -0.15; g.add(shaft);
    var tip = new THREE.Mesh(K.geo('acSpearTip', function () { return new THREE.ConeGeometry(0.16, 0.52, 6); }), mat(0xf0f8ff, { basic: true }));
    tip.rotation.z = -Math.PI / 2; tip.position.x = 1.02; g.add(tip);
    var tassel = new THREE.Mesh(boxGeo(0.22, 0.22, 0.1), mat(0xff4d4d, { basic: true })); tassel.position.x = 0.74; tassel.rotation.z = 0.6; g.add(tassel);
    var ring = new THREE.Mesh(K.geo('acSpearRing', function () { return new THREE.TorusGeometry(0.11, 0.035, 6, 12); }), mat(0x7ddeff, { basic: true })); ring.position.x = 0.72; g.add(ring);
    var glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.glowTexture('rgba(120,220,255,.9)'), color: 0x7ddeff, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.scale.set(2.0, 0.7, 1); glow.position.x = 0.55; g.add(glow);
    return g;
  }

  function makeOrbMesh(color, glowCss) {
    var g = new THREE.Group();
    var core = new THREE.Mesh(K.sphereGeo(0.28, 12), new THREE.MeshBasicMaterial({ color: color }));
    g.add(core);
    var haloMat = new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false });
    var halo = new THREE.Mesh(K.geo('acOrbHalo_' + color, function () { return new THREE.SphereGeometry(0.42, 10, 8); }), haloMat);
    g.add(halo);
    var glowMat = new THREE.SpriteMaterial({ map: K.glowTexture(glowCss), color: color, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    var glow = new THREE.Sprite(glowMat);
    glow.scale.set(1.9, 1.9, 1); g.add(glow);
    g.userData.disposeMats = [haloMat, glowMat];
    return g;
  }

  /* ── 게임 등록 ───────────────────────────────── */
  Arcade.register({
    id: 'action',
    title: '동구 닌자 액션',
    emoji: '⚔️',
    theme: 'action',
    tags: ['액션', '보스전'],
    desc: '밤하늘 큰 달 아래 성곽과 대나무숲을 달리는 완전 횡스크롤 런앤건 액션! 생명 7개로 버티며 낙하산 궁병·창병·도끼병·사냥개 무리·매복 닌자를 상대하고, 스테이지마다 다른 보스(암흑 도깨비 닌자·대왕 요괴·기계 지옥 닌자 군주)의 점프 내려찍기·땅속 잠행 공격을 피해 쓰러뜨리세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    controls: '←→ 이동 · ↑/Space 두 번 2단 점프 · Z 칼 베기 · X 표창 · ↓ 슬라이드 (모바일: 버튼)',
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
              '<div class="pill"><span class="lbl">생명</span><span class="val ac-hearts" id="ac-life">♥♥♥♥♥♥♥</span></div>' +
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
      var bossLbl = root.querySelector('.ac-boss-lbl');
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
      var whiteMat = mat(0xffffff, { rough: 0.5 });

      // ── 피격 연출: 영웅 붉은 플래시용 재질(원래 재질은 보관했다가 되돌림) · 붉은 후광 · 화면 붉은 섬광 ──
      var heroRedMat = new THREE.MeshBasicMaterial({ color: 0xff4258 });
      var heroHitMeshes = [];
      heroMesh.traverse(function (o) { if (o.isMesh && o !== hero.shadow) { o.userData.origMat = o.material; heroHitMeshes.push(o); } });
      function setHeroHitFlash(on) {
        for (var i = 0; i < heroHitMeshes.length; i++) {
          var o = heroHitMeshes[i];
          if (on) { if (o.material !== heroRedMat) o.material = heroRedMat; }
          else if (o.material === heroRedMat) o.material = o.userData.origMat;
        }
      }
      var heroHitGlow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: K.glowTexture('rgba(255,70,100,.95)'), color: 0xff3b5c, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      heroHitGlow.scale.set(3.2, 3.8, 1); heroHitGlow.position.set(0, 1.1, 0.35);
      heroMesh.add(heroHitGlow);
      var hitFlashEl = document.createElement('div');
      hitFlashEl.setAttribute('aria-hidden', 'true');
      hitFlashEl.style.cssText = 'position:absolute;inset:0;pointer-events:none;opacity:0;z-index:5;background:radial-gradient(ellipse at center, rgba(255,60,90,0) 34%, rgba(255,36,68,.72) 100%);';
      wrap.appendChild(hitFlashEl);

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
      var warnTex = getWarnTex();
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
      // 보스 예고 마커용 조준 고리 (흰색 → color로 색을 입힌다)
      var ringTex = K.canvasTex(128, 128, function (c) {
        c.clearRect(0, 0, 128, 128);
        c.strokeStyle = 'rgba(255,255,255,1)';
        c.lineWidth = 10; c.beginPath(); c.arc(64, 64, 52, 0, Math.PI * 2); c.stroke();
        c.lineWidth = 5; c.setLineDash([12, 8]); c.beginPath(); c.arc(64, 64, 36, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
        c.lineWidth = 6;
        c.beginPath(); c.moveTo(64, 18); c.lineTo(64, 40); c.moveTo(64, 88); c.lineTo(64, 110); c.moveTo(18, 64); c.lineTo(40, 64); c.moveTo(88, 64); c.lineTo(110, 64); c.stroke();
        c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(64, 64, 7, 0, Math.PI * 2); c.fill();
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

        // ── 스테이지 매복 기믹: 풀숲·바위·나무 구조물 뒤에 숨은 매복 닌자 자리 ──
        var ambushSpots = [];
        var ambushKinds = ['bush', 'rock', 'wood'];
        var ax = 19 + rnd() * 5;
        var ambushIdx = 0;
        while (ax < len - 22 && ambushSpots.length < (stage >= 3 ? 7 : 6)) {
          var ablocked = false;
          for (var ao = 0; ao < obstacles.length; ao++) { if (Math.abs(obstacles[ao].x - ax) < obstacles[ao].w / 2 + 2.2) { ablocked = true; break; } }
          if (!ablocked) for (var ap = 0; ap < platforms.length; ap++) { if (Math.abs(platforms[ap].x - ax) < platforms[ap].w / 2 + 1.7) { ablocked = true; break; } }
          if (!ablocked) {
            var ak = ambushKinds[ambushIdx % 3];
            var pg = new THREE.Group();
            if (ak === 'bush') {
              var lm1 = mat(0x1f5a3a, { rough: 0.9, flat: true });
              var lm2 = mat(0x2e7a4a, { rough: 0.88, flat: true });
              var bushM1 = K.geo('acHideBush', function () { return new THREE.IcosahedronGeometry(0.9, 0); });
              var bs1 = new THREE.Mesh(bushM1, lm1); bs1.position.set(0, 0.78, 0); bs1.scale.set(1.05, 1.05, 0.8); pg.add(bs1);
              var bs2 = new THREE.Mesh(bushM1, lm2); bs2.position.set(0.5, 0.56, 0.15); bs2.scale.set(0.85, 0.85, 0.75); pg.add(bs2);
              var bs3 = new THREE.Mesh(bushM1, lm1); bs3.position.set(-0.5, 0.6, -0.1); bs3.scale.set(0.8, 0.9, 0.8); pg.add(bs3);
              var bs4 = new THREE.Mesh(bushM1, lm2); bs4.position.set(0.06, 1.38, 0); bs4.scale.set(0.9, 0.75, 0.75); pg.add(bs4);
            } else if (ak === 'rock') {
              var rk = new THREE.Mesh(K.geo('acHideRock', function () { return new THREE.DodecahedronGeometry(0.95, 0); }), mat(0x6a7188, { rough: 0.95, flat: true }));
              rk.position.set(0, 0.74, 0); rk.scale.set(1.05, 1.12, 0.8); rk.rotation.y = rnd() * 3; pg.add(rk);
              var rk2 = new THREE.Mesh(K.geo('acHideRock2', function () { return new THREE.IcosahedronGeometry(0.6, 0); }), mat(0x878fa8, { rough: 0.9, flat: true }));
              rk2.position.set(0.66, 0.4, 0.15); pg.add(rk2);
              var moss = new THREE.Mesh(K.geo('acHideBush', function () { return new THREE.IcosahedronGeometry(0.9, 0); }), mat(0x2a6a4a, { rough: 0.9, flat: true }));
              moss.position.set(0.05, 1.38, 0); moss.scale.set(0.62, 0.3, 0.5); pg.add(moss);
            } else {
              var wdM = mat(0x7a5230, { rough: 0.88 });
              var wdD = mat(0x4a3018, { rough: 0.9 });
              var wlM = mat(0xa8743c, { rough: 0.82 });
              for (var wp = 0; wp < 4; wp++) {
                var plank = new THREE.Mesh(boxGeo(0.36, 1.86, 0.22), wp % 2 ? wdM : wlM);
                plank.position.set(-0.66 + wp * 0.44, 0.93, 0); pg.add(plank);
              }
              var cross = new THREE.Mesh(boxGeo(2.0, 0.16, 0.24), wdD); cross.position.set(0, 1.62, 0.04); pg.add(cross);
              var roofW = new THREE.Mesh(boxGeo(2.4, 0.18, 0.5), wdD); roofW.position.set(0, 1.94, 0); roofW.rotation.z = 0.06; pg.add(roofW);
            }
            pg.position.set(ax, 0, 0);
            G.add(pg);
            ambushSpots.push({ x: ax, prop: pg, kind: ak, used: false, enemy: null });
            ambushIdx++;
          }
          ax += ablocked ? 3.6 : 12.5 + rnd() * 5;
        }

        // ── 사냥개 무리 돌진 트리거 ──
        var dogTriggers = [];
        var packSizes = stage === 1 ? [2, 2] : stage === 2 ? [2, 3, 3] : [3, 3, 4];
        for (var dg = 0; dg < packSizes.length; dg++) {
          dogTriggers.push({ x: Math.round(len * (0.24 + dg * 0.25) + dg * 3), n: packSizes[dg], done: false });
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
          ambushSpots: ambushSpots, dogTriggers: dogTriggers,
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
      var fxList = [];
      function spawnJumpRing(x, y, color) {
        var m = new THREE.Mesh(K.geo('acJumpRing', function () { return new THREE.PlaneGeometry(1, 1); }),
          new THREE.MeshBasicMaterial({ map: jumpRingTex, color: color || 0xbff6ff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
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
          status: 'playing', time: 0, score: 0, stage: 1, lives: MAX_LIVES, invuln: 0,
          phase: 'run', hero: {
            x: 4, y: 0, vx: 0, vy: 0, facing: 1, onGround: true, jumps: 0, walk: 0,
            sliding: 0, attackT: 0, attackCd: 0, throwCd: 0, aimT: 0, swingId: 0,
            landT: 0, hurtT: 0, spinT: 0, stepT: 0, aimX: 1, aimY: 0
          },
          clearT: 0, bossIntro: 0, banner: null, bannerT: 0, hitStop: 0,
          kills: 0, parries: 0, combo: 0, comboT: 0, powerT: 0,
          nextParaX: 13, nextWingX: 18, paraSpawned: 0, paraTrig: 0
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
        for (var s = 0; s < shocks.length; s++) {
          if (shocks[s].g) scene.remove(shocks[s].g);
          else if (shocks[s].fx) scene.remove(shocks[s].fx.g);
          else if (shocks[s].mesh) scene.remove(shocks[s].mesh);
        }
        shocks.length = 0;
        for (var w = 0; w < warns.length; w++) scene.remove(warns[w].g);
        warns.length = 0;
        for (var fx = 0; fx < fxList.length; fx++) { scene.remove(fxList[fx].m); fxList[fx].m.material.dispose(); }
        fxList.length = 0;
        if (boss) {
          if (boss.landMark) removeWarnMarker(boss.landMark);
          if (boss.warnG) removeWarnMarker(boss.warnG);
          scene.remove(boss.mesh); boss = null;
          if (bossLbl) bossLbl.textContent = 'BOSS';
        }
        clearParts();
      }

      /* ── 예고 표식(빛 기둥·붉은 경고 마크) · 충격파 · 참격 이펙트 빌더 ─────── */
      function makeWarnMarker(x, color, opts) {
        opts = opts || {};
        var g = new THREE.Group();
        var mats = [];
        var col = color || 0xff4a3a;
        var big = opts.big || 1;
        var beamH = opts.beamH || 5.6;
        // 빛 기둥
        var beam = new THREE.Mesh(boxGeo(0.5, beamH, 0.5), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }));
        beam.position.set(0, beamH / 2, 0.5); g.add(beam); mats.push({ m: beam.material, base: 0.4 });
        var beamIn = new THREE.Mesh(boxGeo(0.16, beamH, 0.16), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
        beamIn.position.set(0, beamH / 2, 0.52); g.add(beamIn); mats.push({ m: beamIn.material, base: 0.55 });
        // 붉은 경고 마크(조준 고리)
        var ring = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex, color: col, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }));
        ring.scale.set(2.9 * big, 2.9 * big, 1); ring.position.set(0, 1.2, 0.56); g.add(ring); mats.push({ m: ring.material, base: 0.95 });
        // 경고 삼각형
        var sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: warnTex, transparent: true, depthWrite: false }));
        sign.scale.set(1.35 * big, 1.35 * big, 1); sign.position.set(0, 3.2, 0.62); g.add(sign); mats.push({ m: sign.material, base: 1 });
        var glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.glowTexture('rgba(255,130,90,.95)'), color: col, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }));
        glow.scale.set(4.2 * big, 4.2 * big, 1); glow.position.set(0, 0.55, 0.5); g.add(glow); mats.push({ m: glow.material, base: 0.75 });
        // 지면 경고 띠
        var band = new THREE.Mesh(boxGeo(3.4 * big, 0.2, 0.5), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
        band.position.set(0, 0.14, 0.64); g.add(band); mats.push({ m: band.material, base: 0.9 });
        g.position.set(x, 0, 0);
        g.userData.mats = mats;
        scene.add(g);
        return g;
      }
      function pulseWarnMarker(g, t, boost) {
        if (!g) return;
        var mats = g.userData.mats;
        var bst = boost === undefined ? 1 : boost;
        for (var i = 0; i < mats.length; i++) mats[i].m.opacity = mats[i].base * (0.45 + 0.55 * Math.abs(Math.sin(t * 16))) * bst;
      }
      function removeWarnMarker(g) {
        if (!g) return;
        scene.remove(g);
        g.traverse(function (o) { if (o.material && o.material.dispose) o.material.dispose(); });
      }

      // 보스 착지 충격파: 땅을 타고 좌우로 퍼져 나가는 불꽃 파도 (점프로 뛰어넘기 가능)
      function spawnShockWave(x, dir, opts) {
        opts = opts || {};
        var g = new THREE.Group();
        var col = opts.color || 0xffb040;
        var big = opts.big || 1.0;
        var crest = new THREE.Mesh(K.geo('acShockCrest', function () { return new THREE.PlaneGeometry(1.8, 1.8); }),
          new THREE.MeshBasicMaterial({ map: shockTex, color: opts.tint || 0xffffff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
        crest.position.set(0, 0.85 * big, 0.6); crest.scale.set(dir * big, big, 1); g.add(crest);
        var crest2 = new THREE.Mesh(K.geo('acShockCrest', function () { return new THREE.PlaneGeometry(1.8, 1.8); }),
          new THREE.MeshBasicMaterial({ map: shockTex, color: col, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
        crest2.position.set(-dir * 0.35, 0.62 * big, 0.62); crest2.scale.set(dir * big * 0.8, big * 0.8, 1); g.add(crest2);
        var glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.glowTexture('rgba(255,190,110,.95)'), color: col, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
        glow.scale.set(3.4 * big, 2.6 * big, 1); glow.position.set(0, 0.7 * big, 0.55); g.add(glow);
        var band = new THREE.Mesh(boxGeo(2.6 * big, 0.2, 0.5), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
        band.position.set(0, 0.14, 0.66); g.add(band);
        g.position.set(x, 0, 0);
        scene.add(g);
        shocks.push({ x: x, dir: dir, speed: opts.speed || 10, life: opts.life || 1.0, maxLife: opts.life || 1.0, hit: false, g: g, crest: crest, crest2: crest2, glow: glow, band: band, big: big });
      }

      // 강타 참격 이펙트 (도끼병·보스 근접 공격)
      function spawnSlashFx(x, y, facing, color, scale) {
        var sc = scale || 1;
        var m = new THREE.Mesh(K.geo('acSlashCrescent', function () { return new THREE.PlaneGeometry(5.6, 5.6); }),
          new THREE.MeshBasicMaterial({ map: slashTex, color: color || 0xff8a5a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
        m.position.set(x, y, 0.82);
        m.scale.set(facing * sc, sc, 1);
        m.rotation.z = facing * 1.35;
        scene.add(m);
        fxList.push({ m: m, t: 0, life: 0.26, sc: sc, facing: facing });
      }
      function updateFx(dt) {
        for (var i = fxList.length - 1; i >= 0; i--) {
          var f = fxList[i];
          f.t += dt;
          var p = clamp(f.t / f.life, 0, 1);
          f.m.material.opacity = 0.8 * (1 - p) * (1 - p);
          var s2 = f.sc * (0.85 + p * 0.3);
          f.m.scale.set(f.facing * s2, s2, 1);
          f.m.rotation.z = f.facing * (1.35 - p * 0.9);
          if (f.t >= f.life) { scene.remove(f.m); f.m.material.dispose(); fxList.splice(i, 1); }
        }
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
        var mesh = kind === 'dog' ? makeDog() : makeGrunt(kind);
        var sy = support ? support.y : (y || 0);
        mesh.position.set(x, sy, 0);
        scene.add(mesh);
        var hp = kind === 'brute' ? 8 : kind === 'dog' ? 2 : kind === 'spear' ? 4 : kind === 'para' ? 3 : kind === 'ambush' ? 3 : kind === 'thrower' ? 3 : 3;
        hp += (state.stage - 1) * (kind === 'brute' ? 2 : kind === 'dog' ? 0.5 : 1);
        var speed = kind === 'brute' ? 1.75 : kind === 'thrower' ? 2.15 : kind === 'ambush' ? 2.4 : kind === 'spear' ? 2.05 : kind === 'dog' ? 6.6 : kind === 'para' ? 2.35 : 2.55;
        speed += Math.min(1.2, (state.stage - 1) * 0.3) * (kind === 'dog' ? 0.6 : 1);
        var e = {
          id: ++enemySeq, kind: kind, mesh: mesh, x: x, y: sy, facing: -1,
          hp: hp, maxHp: hp, speed: speed,
          t: rand(0, 4), walk: rand(0, TAU), hitT: 0, atkCd: rand(0.6, 1.6), throwCd: 0.9 + rand(0, 0.9),
          dead: false, alerted: false, swingId: -1, slamCd: 0, slamWind: 0, throwWind: 0,
          support: support || null, air: false, falling: false, vy: 0, chute: null, drift: 0,
          x0: support ? support.x0 : null, x1: support ? support.x1 : null,
          hidden: false, arrowCd: 0.9 + rand(0, 0.8), arrowWind: 0, leapVx: 0, leapCd: 0, spearHideT: 0
        };
        // 보스전 진입 전에 남아 있지 않도록 지원 발판은 활성 상태여야 함
        if (e.support && e.support.alive === false) e.support = null;
        mesh.position.set(e.x, e.y, 0);
        enemies.push(e);
        return e;
      }

      function spawnParatrooper(behind) {
        var h = state.hero;
        var len = world.len;
        var isBehind = behind === true;
        // 앞쪽(오른쪽) 또는 뒤쪽(왼쪽) 공중에서 낙하산을 타고 내려온다
        var sx = isBehind ? clamp(h.x - 6.8 - rand(0, 1.0), 2.2, len + 6) : clamp(h.x + 10.5 + rand(0, 1.8), 7, len + 6);
        var mesh = makeGrunt('para');
        var chute = makeParachute();
        mesh.add(chute);
        var sy = 6.5 + rand(0, 0.85);
        mesh.position.set(sx, sy, 0);
        scene.add(mesh);
        var hp = 3 + Math.floor((state.stage - 1) * 0.5);
        var e = {
          id: ++enemySeq, kind: 'para', mesh: mesh, x: sx, y: sy, facing: -1,
          hp: hp, maxHp: hp, speed: 2.35,
          t: rand(0, 4), walk: rand(0, TAU), hitT: 0, atkCd: 1.2, throwCd: 1.5,
          dead: false, alerted: true, swingId: -1, slamCd: 0, slamWind: 0, throwWind: 0,
          support: null, air: true, falling: false, vy: 0, chute: chute,
          // 뒤쪽에서 내려오는 궁병은 천천히만 떠내려와 등 뒤에 머무른다
          drift: (h.x < sx ? -1 : 1) * (isBehind ? (0.32 + rand(0, 0.22)) : (0.65 + rand(0, 0.45))), x0: null, x1: null,
          paraPhase: rand(0, TAU), behind: isBehind,
          hidden: false, arrowCd: 0.5 + rand(0, 0.5), arrowWind: 0, leapVx: 0, leapCd: 0, spearHideT: 0
        };
        enemies.push(e);
        state.paraSpawned += 1;
        popText(isBehind ? '뒤에서 낙하산 궁병!' : '낙하산 궁병!', '#ffd27a', sx, 8.7);
        return e;
      }

      function countParas() {
        var n = 0;
        for (var i = 0; i < enemies.length; i++) { if (!enemies[i].dead && enemies[i].kind === 'para') n++; }
        return n;
      }

      // 뒤(왼쪽)에서 수평으로 날아오는 비행 닌자 — 등 뒤를 노리는 두 번째 위협
      function spawnRearWing(offset) {
        var h = state.hero;
        var len = world.len;
        var sx = clamp(h.x - 12.5 - (offset || 0), 1.5, len - 2);
        var sy = 3.3 + rand(0, 1.1);
        var mesh = makeWingNinja();
        mesh.position.set(sx, sy, 0);
        scene.add(mesh);
        var hp = 4 + Math.floor((state.stage - 1) * 0.5);
        var e = {
          id: ++enemySeq, kind: 'wing', mesh: mesh, x: sx, y: sy, facing: 1,
          hp: hp, maxHp: hp, speed: 7.6 + Math.min(2.4, (state.stage - 1) * 0.45),
          t: rand(0, 4), walk: rand(0, TAU), hitT: 0, atkCd: 1.2, throwCd: 0.45,
          dead: false, alerted: true, swingId: -1, slamCd: 0, slamWind: 0, throwWind: 0,
          support: null, air: true, falling: false, vy: 0, chute: null, drift: 0,
          x0: null, x1: null, flyBaseY: sy, flyPhase: rand(0, TAU), shotsLeft: 0,
          hidden: false, arrowCd: 1, arrowWind: 0, leapVx: 0, leapCd: 0, spearHideT: 0
        };
        enemies.push(e);
        popText('뒤에서 날아오는 닌자!', '#9fefff', sx, sy + 2.0);
        SND.play('whoosh');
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
        e.arrowCd = 0.7 + rand(0, 0.5);
        e.arrowWind = 0;
        burst(e.x, 0.8, 0xffc83d, 10, 6);
        camShake = Math.max(camShake, 0.22);
        popText('낙하산 착지!', '#ffd27a', e.x, e.y + 2.3);
      }

      function spawnStageEnemies(len) {
        var rnd = mulberry(4400 + state.stage * 91);
        var x = 14;
        var guard = 0;
        while (x < len - 12 && guard++ < 100) {
          var roll = rnd();
          var kind = roll < 0.16 ? 'thrower' : roll < 0.38 ? 'spear' : roll < 0.56 ? 'brute' : 'grunt';
          var n = 1 + (rnd() < 0.38 ? 1 : 0) + (state.stage >= 2 && rnd() < 0.18 ? 1 : 0);
          for (var i = 0; i < n; i++) {
            spawnEnemy(kind, x + i * 1.6 * (kind === 'brute' ? 1.4 : 1), 0);
          }
          x += 6.2 + rnd() * 3.8 - Math.min(1.6, state.stage * 0.25);
        }
        // ── 발판 위·장애물 위에 대기/순찰하는 적 배치 ──
        var rnd2 = mulberry(7100 + state.stage * 53);
        for (var pi = 0; pi < world.platforms.length; pi++) {
          var pl = world.platforms[pi];
          if (rnd2() > 0.8) continue;
          var pk = rnd2() < 0.32 ? 'thrower' : rnd2() < 0.26 ? 'spear' : rnd2() < 0.3 ? 'brute' : 'grunt';
          var sup = { x0: pl.x - pl.w / 2 + 0.6, x1: pl.x + pl.w / 2 - 0.6, y: pl.y, alive: true };
          spawnEnemy(pk, pl.x, pl.y, sup);
        }
        for (var oi = 0; oi < world.obstacles.length; oi++) {
          var ob = world.obstacles[oi];
          if (!ob.alive || rnd2() > 0.72) continue;
          var ok = ob.kind === 'stone' ? (rnd2() < 0.45 ? 'thrower' : rnd2() < 0.4 ? 'spear' : 'grunt') : (rnd2() < 0.5 ? 'grunt' : rnd2() < 0.55 ? 'spear' : 'thrower');
          spawnEnemy(ok, ob.x, ob.top, ob.support);
        }
        // ── 풀숲·바위·나무 구조물 뒤에 숨은 매복 닌자 (주인공이 지나간 뒤 등 뒤에서 튀어나와 기습 표창) ──
        for (var ai = 0; ai < world.ambushSpots.length; ai++) {
          var asp = world.ambushSpots[ai];
          var ae = spawnEnemy('ambush', asp.x, 0);
          ae.hidden = true;
          ae.mesh.visible = false;
          ae.alerted = false;
          asp.enemy = ae;
        }
      }

      function startStage(n) {
        state.stage = n;
        state.phase = 'run';
        state.clearT = 0;
        state.bossIntro = 0;
        state.invuln = 1.0;
        state.powerT = 0;
        state.hitStop = 0;
        state.nextParaX = 13;
        state.nextWingX = 18;
        state.paraSpawned = 0;
        state.paraTrig = 0;
        state.lives = Math.min(MAX_LIVES, state.lives + (n > 1 ? 1 : 0));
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
        if (bossLbl) bossLbl.textContent = 'BOSS';
        banner('STAGE ' + n + ' · ' + world.theme.name, 'stage', 2.0);
        updateHud();
      }

      function spawnBoss() {
        var len = world.len;
        state.phase = 'boss';
        state.powerT = 0;
        var tier = Math.floor((state.stage - 1) / BOSS_TYPES.length);
        var def = BOSS_TYPES[(state.stage - 1) % BOSS_TYPES.length];
        var bhp = def.hp + tier * 26 + (state.stage > 3 ? (state.stage - 3) * 8 : 0);
        var mesh = def.build();
        if (def.scale && def.scale !== 1) mesh.scale.setScalar(def.scale);
        boss = {
          def: def, mesh: mesh, x: len + 3, y: 0, hp: bhp, maxHp: bhp,
          t: 0, state: 'idle', stateT: 1.5, dir: -1, // faces left toward hero
          vx: 0, vy: 0, hitT: 0, swingId: -1, grounded: true, phase2: false, sink: 0, invuln: false, disarmT: 0,
          x0: len - 6, x1: len + 12, landMark: null, landMats: null, warnG: null
        };
        scene.add(mesh);
        mesh.position.set(boss.x, 0, 0);
        mesh.rotation.y = Math.PI;
        camLock = len + 2.5;
        bossBar.hidden = false;
        bossFill.style.width = '100%';
        var bname = def.name + (tier > 0 ? ' · 강화' : '');
        if (bossLbl) bossLbl.textContent = 'BOSS · ' + bname;
        banner('WARNING!! ' + bname, 'boss', 2.2);
        popText(def.name + ' 등장!', '#ffb3a8', boss.x, 4);
        SND.play('alert');
      }

      /* ── 공격 · 패링 · 표창 ───────────────────── */
      function fireAimShot() {
        SND.play('shuriken');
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
        SND.play('slash');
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
      function spawnShuriken(owner, x, y, vx, vy, proj, opt) {
        proj = proj || 'shuriken';
        opt = opt || {};
        var isEnemy = owner === 'enemy';
        var isPower = !isEnemy && state.powerT > 0;
        var mesh;
        if (proj === 'arrow') mesh = makeArrowMesh();
        else if (proj === 'spear') mesh = makeSpearMesh();
        else if (proj === 'fire') mesh = makeOrbMesh(0xff8a30, 'rgba(255,160,60,.95)');
        else if (proj === 'orb') mesh = makeOrbMesh(opt.color || 0xff5a4a, opt.glow || 'rgba(255,120,90,.95)');
        else mesh = makeShurikenMesh(isEnemy ? 0xff9a6a : 0x7df3ff);
        mesh.position.set(x, y, 0.6);
        mesh.userData.thrown = true;
        if (isPower) mesh.scale.setScalar(1.25);
        scene.add(mesh);
        // 날아가는 방향이 한눈에 보이도록 밝은 궤적(트레일) 스프라이트
        var tScale = proj === 'spear' ? 1.7 : (proj === 'arrow' ? 1.15 : (proj === 'fire' || proj === 'orb' ? 1.3 : 1));
        var trail = [];
        for (var ti = 0; ti < 5; ti++) {
          var sp = new THREE.Sprite(new THREE.SpriteMaterial({
            map: isEnemy ? shEnemyTrailTex : shPlayerTrailTex,
            color: isEnemy ? (proj === 'orb' ? 0xff6a5a : proj === 'spear' ? 0x8fe5ff : 0xffa64a) : 0x9fefff, transparent: true, opacity: 0.6,
            blending: THREE.AdditiveBlending, depthWrite: false
          }));
          sp.scale.set((1.05 - ti * 0.13) * (isPower ? 1.25 : 1) * tScale, (0.52 - ti * 0.06) * (isPower ? 1.25 : 1) * tScale, 1);
          sp.position.set(x, y, 0.55);
          if (isPower) sp.material.color.set(0xffd65a);
          sp.visible = false;
          scene.add(sp);
          trail.push(sp);
        }
        var life = opt.life || (proj === 'arrow' ? 2.6 : 2.2);
        var hitR = opt.hitR || (proj === 'spear' ? 0.82 : (proj === 'fire' || proj === 'orb') ? 0.72 : 0.62);
        shurikens.push({ owner: owner, proj: proj, mesh: mesh, x: x, y: y, vx: vx, vy: vy, life: life, t: 0, deflected: false, hitIds: {}, trail: trail, power: isPower, hitR: hitR });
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
          if (db < bestD) { bestD = db; best = { x: boss.x, y: boss.y + (boss.def ? boss.def.height * 0.55 : 2.2) }; }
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
        SND.play('hit');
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
          var baseSc = e.kind === 'brute' ? 280 : e.kind === 'dog' ? 150 : e.kind === 'spear' ? 210 : e.kind === 'ambush' ? 230 : e.kind === 'para' ? (wasAir ? 260 : 170) : e.kind === 'thrower' ? 190 : e.kind === 'wing' ? 250 : 120;
          if (e.kind === 'wing' && e.air) popText('공중 격추!', '#ffe27a', e.x, e.y + 2.2);
          var sc = baseSc * (1 + Math.min(1, Math.floor(state.combo / 4) * 0.25));
          state.score += Math.round(sc);
          popText('+' + Math.round(sc), '#ffe27a', e.x, e.y + 1.8);
          burst(e.x, e.y + 1.2, 0xffc83d, 14, 8);
          burst(e.x, e.y + 1.0, 0xffffff, 8, 6);
          dropGem(e.x, e.y);
          if (Math.random() < 0.3) dropGem(e.x + 0.5, e.y + 0.2);
          maybeDropItem(e.x, e.y, wasAir);
          camShake = Math.max(camShake, 0.28);
          if (state.combo > 0 && state.combo % 5 === 0) { SND.play('combo'); popText(state.combo + ' COMBO!', '#ffd27a', e.x, e.y + 3.0); }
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
        if (boss.invuln || boss.state === 'burrow' || boss.state === 'burrowWarn') return;
        boss.hp -= dmg;
        boss.hitT = 0.14;
        bossFill.style.width = Math.max(0, boss.hp / boss.maxHp * 100) + '%';
        var bh0 = boss.def ? boss.def.height : 3.0;
        burst(boss.x, boss.y + bh0 * 0.55, 0xffd0a0, 6, 5);
        if (boss.hp <= 0) {
          boss.dead = true;
          var bx = boss.x, by = boss.y;
          var bH = boss.def ? boss.def.height : 3.0;
          if (boss.warnG) { removeWarnMarker(boss.warnG); boss.warnG = null; }
          if (boss.landMark) { removeWarnMarker(boss.landMark); boss.landMark = null; }
          scene.remove(boss.mesh);
          for (var i = 0; i < 6; i++) {
            burst(bx + rand(-1.6, 1.6), by + 0.8 + rand(0, bH * 0.75), i % 2 ? 0xffc83d : 0xff6a4a, 12, 9);
          }
          state.score += 1500 * state.stage;
          state.kills += 1;
          popText('+' + (1500 * state.stage), '#ffe27a', bx, by + 3);
          camShake = 1.2;
          bossBar.hidden = true;
          SND.play('explosion');
          stageClear();
        }
      }

      function hurtHero(fromX) {
        var h = state.hero;
        if (state.invuln > 0 || state.status !== 'playing') return false;
        SND.play('hurt');
        state.lives -= 1;
        state.invuln = 1.5;
        h.hurtT = 0.55;
        // 맞은 쪽 반대 방향으로 확실히 밀러나는 피격 넉백 + 살짝 떠오름
        var srcX = fromX === undefined ? h.x + 1 : fromX;
        var dir = h.x < srcX ? -1 : h.x > srcX ? 1 : -h.facing;
        h.vx = dir * 10.5;
        if (h.onGround || h.y < 0.4) { h.vy = 5.4; h.onGround = false; }
        h.sliding = 0; h.attackT = 0; h.spinT = 0; h.aimT = 0;
        // 맞은 느낌: 짧은 정지 + 화면 흔들림 + 붉은 섬광/파편/고리 + 피격 자세
        state.hitStop = 0.085;
        camShake = Math.max(camShake, 1.05);
        burst(h.x, h.y + 1.15, 0xff3b55, 20, 9);
        burst(h.x, h.y + 1.15, 0xffffff, 10, 6.5);
        burst(h.x, h.y + 1.15, 0xff9a6a, 8, 7);
        spawnJumpRing(h.x, h.y + 1.1, 0xff4a63);
        heroHitGlow.material.opacity = 1;
        popText('피격! -1 ♥', '#ff5470', h.x, h.y + 2.6);
        if (state.lives <= 0) { state.lives = 0; gameOver(); }
        updateHud();
        return true;
      }

      // 적이 든 무기(도끼·칼·창·활·표창)가 주인공을 맞히면 그 무기는 부서져 사라지고, 빈손이 된 적은 겁을 먹고 도망친다
      function breakEnemyWeapon(e) {
        if (!e || e.dead || e.disarmed) return;
        var ud = e.mesh && e.mesh.userData;
        if (!ud || !ud.weapon) return;
        e.disarmed = true;
        e.disarmT = 5.0;
        e.throwWind = 0; e.slamWind = 0; e.arrowWind = 0; e.slamCd = 999;
        if (ud.weapon.visible !== false) {
          ud.weapon.visible = false;
          var wx = e.x + e.facing * 0.9, wy = e.y + 1.25;
          burst(wx, wy, 0xffe27a, 12, 7);
          burst(wx, wy, 0xffffff, 8, 5.5);
          burst(wx, wy, 0xff8a5a, 8, 6);
          popText('무기 파괴!', '#ffd27a', e.x, e.y + 2.4);
          SND.play('hit');
          camShake = Math.max(camShake, 0.35);
        }
      }

      // 적의 근접/몸통 공격: 주인공이 실제로 맞았을 때만 그 적의 무기를 부순다
      function enemyHitHero(e, fromX) {
        var hit = hurtHero(fromX === undefined ? (e ? e.x : undefined) : fromX);
        if (hit && e && e.kind !== 'dog' && e.kind !== 'wing') breakEnemyWeapon(e);
        return hit;
      }

      function gameOver() {
        SND.play('gameover');
        state.status = 'over';
        // 결과 화면·정지 중에 표창·잔상·고리·검기가 공중에 얼어붙어 남지 않도록 전부 정리
        for (var si = 0; si < shurikens.length; si++) removeShuriken(shurikens[si]);
        shurikens.length = 0;
        for (var jr = 0; jr < jumpRings.length; jr++) { scene.remove(jumpRings[jr].m); jumpRings[jr].m.material.dispose(); }
        jumpRings.length = 0;
        for (var fx = 0; fx < fxList.length; fx++) { scene.remove(fxList[fx].m); fxList[fx].m.material.dispose(); }
        fxList.length = 0;
        for (var swv = 0; swv < shocks.length; swv++) { if (shocks[swv].g) scene.remove(shocks[swv].g); }
        shocks.length = 0;
        if (boss) {
          if (boss.warnG) { removeWarnMarker(boss.warnG); boss.warnG = null; }
          if (boss.landMark) { removeWarnMarker(boss.landMark); boss.landMark = null; }
        }
        slashMesh.visible = false; slashMesh.material.opacity = 0;
        parryFlash.material.opacity = 0;
        heroMesh.rotation.z = 0;
        // 피격 연출(붉은 플래시·후광)이 결과 화면에 남지 않도록 정리
        state.hero.hurtT = 0;
        setHeroHitFlash(false);
        hitFlashEl.style.opacity = '0';
        heroHitGlow.material.opacity = 0;
        heroMesh.visible = true;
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
        SND.play('clear');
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
        setHeroHitFlash(false);
        hitFlashEl.style.opacity = '0';
        heroHitGlow.material.opacity = 0;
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
        SND.play('jump');
        if (h.onGround) {
          h.vy = 11.8; h.onGround = false; h.jumps = 1; h.sliding = 0;
          return;
        }
        if (h.jumps < 2) {
          var second = h.jumps >= 1;   // 공중 2번째 점프면 강한 이단 점프
          h.jumps += 1;
          h.vy = second ? 17.2 : 11.6;   // 이단 점프 높이 대폭 상향 (기존 13.2 → 17.2)
          h.sliding = 0;
          if (second) {
            h.spinT = JUMP_SPIN_T;
            spawnJumpRing(h.x, h.y + 0.55);
            spawnJumpRing(h.x, h.y + 0.75, 0x7df3ff);
            burst(h.x, h.y + 0.5, 0xbff6ff, 14, 6);
            burst(h.x, h.y + 0.5, 0xffffff, 8, 4);
            camShake = Math.max(camShake, 0.16);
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
          if (e.dead || e.hidden || e.swingId === h.swingId) continue;
          var dx = (e.x - h.x) * h.facing;
          if (dx < -0.4 || dx > 3.1) continue;
          // 석단·상자·발판 위에 올라선 적도 베기 범위에 들어오도록 높이 여유를 넓게 둔다
          if (Math.abs((e.y + (e.kind === 'dog' ? 0.7 : 1.0)) - (h.y + 1.25)) > 2.4) continue;
          e.swingId = h.swingId;
          damageEnemy(e, 3, h.x);
        }
        if (boss && boss.hp > 0 && !boss.invuln && boss.swingId !== h.swingId && boss.y > -1.0) {
          var bdx = (boss.x - h.x) * h.facing;
          var bH = boss.def ? boss.def.height : 3.0;
          if (bdx > -1.2 && bdx < 3.8 && Math.abs((boss.y + bH * 0.5) - (h.y + 1.3)) < bH * 0.5 + 1.5) {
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

          // ── 매복 닌자: 풀숲·바위·구조물 뒤에 숨어 있다가 주인공이 구조물을 지나간 뒤 등 뒤에서 튀어나와 기습 표창 ──
          if (e.hidden) {
            if (state.phase === 'run' && h.x > e.x + 1.1 && h.x < e.x + 8.5) {
              e.hidden = false; e.mesh.visible = true; e.alerted = true;
              e.facing = h.x >= e.x ? 1 : -1;   // 지나간 주인공의 등 뒤를 바라본다
              e.x += e.facing * 0.4;              // 구조물 뒤에서 살짝 튀어나오며
              e.vy = 11.2; e.leapVx = e.facing * 6.0; e.y = 0.02;
              e.throwWind = 0.24; e.throwCd = Math.max(1.0, 1.55 - state.stage * 0.1);
              for (var asp2 = 0; asp2 < world.ambushSpots.length; asp2++) {
                if (world.ambushSpots[asp2].enemy === e) { world.ambushSpots[asp2].used = true; break; }
              }
              burst(e.x, 0.9, 0x6dffb0, 16, 7);
              burst(e.x + 0.3, 0.4, 0x2e7a4a, 12, 5.5);
              popText('등 뒤 기습!!', '#7dffb0', e.x, 2.8);
              SND.play('whoosh');
              camShake = Math.max(camShake, 0.26);
            } else { continue; }
          }

          // 발판/장애물 위 지지대 확인 · 부서진 장애물 위에 있으면 낙하
          if (e.support) {
            if (!e.support.alive) { e.support = null; e.falling = true; e.vy = 0; }
            else { e.x = clamp(e.x, e.support.x0, e.support.x1); e.y = e.support.y; }
          }
          // 지상 적의 점프/낙하 물리 (매복 닌자 도약 · 사냥개 도약 · 부서진 발판 낙하)
          if (!e.air && !e.support && (e.falling || e.y > 0.001 || e.vy > 0)) {
            e.vy -= 32 * dt;
            e.y += e.vy * dt;
            if (e.leapVx) e.x += e.leapVx * dt;
            if (e.y <= 0) {
              e.y = 0; e.vy = 0; e.leapVx = 0;
              if (e.falling) burst(e.x, 0.25, 0xd6c8a0, 8, 4);
              e.falling = false;
            }
          }

          // ── 비행 닌자: 주인공 뒤(왼쪽)에서 수평으로 날아와 등 뒤로 표창을 던지고, 지나치면 날개를 접고 기습 착지 ──
          if (e.air && e.kind === 'wing') {
            e.facing = 1;
            e.x += e.speed * dt;
            e.y = e.flyBaseY + Math.sin(e.t * 4.2 + e.flyPhase) * 0.32;
            e.throwCd -= dt;
            if (e.throwWind > 0) {
              e.throwWind -= dt;
              if (e.throwWind <= 0) {
                var wsx = e.x + 0.55, wsy = e.y + 1.2;
                var wdx = h.x - wsx, wdy = (h.y + 1.05) - wsy;
                var wdl = Math.sqrt(wdx * wdx + wdy * wdy) || 1;
                var wsp = 9.6 + state.stage * 0.45;
                var wa = Math.atan2(wdy, wdx);
                var wn = (e.shotsLeft > 0) ? 2 : 1;
                for (var wi = 0; wi < wn; wi++) {
                  var woff = wn > 1 ? (wi - (wn - 1) / 2) * 0.13 : 0;
                  spawnShuriken('enemy', wsx, wsy, Math.cos(wa + woff) * wsp, Math.sin(wa + woff) * wsp);
                }
                SND.play('shuriken');
                burst(wsx, wsy, 0xffb060, 6, 4);
                if (e.shotsLeft > 0) { e.shotsLeft -= 1; e.throwWind = 0.24; }
              }
            } else if (e.throwCd <= 0 && e.x < h.x - 1.2 && h.x - e.x < 13) {
              e.throwWind = 0.36;
              e.throwCd = Math.max(0.85, 1.5 - state.stage * 0.1);
              e.shotsLeft = state.stage >= 2 ? 1 : 0;
              popText('뒤에서 표창!', '#ffb066', e.x, e.y + 2.2);
            }
            // 비행 중 몸통 충돌
            if (Math.abs(e.x - h.x) < 0.8 && Math.abs((e.y + 1.1) - (h.y + 1.0)) < 1.3) enemyHitHero(e);
            e.mesh.position.set(e.x, e.y, 0);
            e.mesh.rotation.y = 0;
            var udWing = e.mesh.userData;
            if (udWing.wings) udWing.wings.rotation.z = Math.sin(e.t * 16) * 0.22;
            if (udWing.wingGlow) udWing.wingGlow.material.opacity = 0.4 + Math.sin(e.t * 12) * 0.18;
            var wkF = Math.sin(e.t * 5.5) * 0.4;
            udWing.legL.hp.rotation.z = wkF; udWing.legR.hp.rotation.z = -wkF;
            udWing.legL.kn.rotation.z = -0.5 - Math.max(0, wkF) * 0.3;
            udWing.legR.kn.rotation.z = -0.5 - Math.max(0, -wkF) * 0.3;
            udWing.armL.sh.rotation.z = -1.15 + Math.sin(e.t * 5.5) * 0.15;
            udWing.armR.sh.rotation.z = e.throwWind > 0 ? lerp(0.5, 2.3, 1 - e.throwWind / 0.36) : 0.9;
            udWing.hips.rotation.z = 0.2;
            if (udWing.aura) udWing.aura.material.opacity = 0.3 + Math.sin(e.t * 6) * 0.08 + (e.hitT > 0 ? 0.35 : 0);
            if (udWing.charge) {
              udWing.charge.visible = e.throwWind > 0;
              if (e.throwWind > 0) { var cgw = 1.2 + (1 - e.throwWind / 0.36) * 1.4; udWing.charge.scale.set(cgw, cgw, 1); }
            }
            // 주인공을 지나쳤거나 맵 끝에 닿으면 날개를 접고 아래로 떨어져 착지(지상 표창 닌자로 전환)
            if (e.x > h.x + 1.2 || e.x > world.len + 6) {
              e.air = false; e.throwWind = 0; e.vy = 1.2; e.falling = true;
              e.kind = 'thrower'; e.throwCd = 0.45;
              if (udWing.wings) udWing.wings.visible = false;
              udWing.hips.rotation.z = 0;
              burst(e.x, e.y + 0.8, 0x9fefff, 8, 5);
            }
            continue;
          }

          // ── 낙하산 궁병: 천천히 하강하며 화살을 쏘고, 착지하면 지상 궁병으로 전환 ──
          if (e.air && e.kind === 'para') {
            e.facing = h.x >= e.x ? 1 : -1;
            e.y -= 0.98 * dt;
            e.x += e.drift * dt + Math.sin(e.t * 2.1 + e.paraPhase) * 0.35 * dt;
            e.x = clamp(e.x, 2, world.len + 7);
            // 공중에서도 활로 화살을 쏜다
            var adxA = Math.abs(h.x - e.x);
            if (e.disarmed) {
              e.arrowWind = 0; e.arrowCd = 999;   // 활이 부서져 화살을 쏘지 못한다
            } else if (e.arrowWind > 0) {
              e.arrowWind -= dt;
              if (e.arrowWind <= 0 && e.y > 1.2) {
                var asx = e.x + e.facing * 0.55, asy = e.y + 1.25;
                var adx2 = h.x - asx, ady2 = (h.y + 1.05) - asy;
                var adl2 = Math.sqrt(adx2 * adx2 + ady2 * ady2) || 1;
                var aspd = 10.4 + state.stage * 0.45;
                spawnShuriken('enemy', asx, asy, adx2 / adl2 * aspd, ady2 / adl2 * aspd, 'arrow');
                SND.play('arrow');
                burst(asx, asy, 0xffb060, 4, 3.5);
              }
            } else if (e.arrowCd > 0) {
              e.arrowCd -= dt;
            } else if (adxA < 13 && e.y > 2.4) {
              e.arrowWind = 0.4;
              e.arrowCd = Math.max(1.05, 1.9 - state.stage * 0.15) + rand(0, 0.5);
              popText('낙하산 화살!', '#ffb066', e.x, e.y + 3.1);
            }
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
              udA.armL.sh.rotation.z = -0.45; udA.armR.sh.rotation.z = e.arrowWind > 0 ? -1.15 : 0.55;
              udA.hips.position.y = 0.92 + Math.sin(e.t * 3.2) * 0.03;
              if (udA.aura) udA.aura.material.opacity = 0.3 + Math.sin(e.t * 4) * 0.08;
              if (udA.bowGlow) udA.bowGlow.material.opacity = e.arrowWind > 0 ? 0.95 : 0.55;
              if (Math.abs(e.x - h.x) < 0.75 && Math.abs((e.y + 1.1) - (h.y + 1.0)) < 1.3 && h.sliding <= 0.1) enemyHitHero(e);
              continue;
            }
          }
          var dx = h.x - e.x;
          var adx = Math.abs(dx);
          // 근처에 오면 활성화
          if (!e.alerted && adx < 16 && state.phase === 'run') e.alerted = true;
          if (e.alerted && adx > 26) e.alerted = false;
          var prevXe = e.x;

          if (e.alerted) {
            e.facing = dx >= 0 ? 1 : -1;
            // 무기가 부서진 적은 겁을 먹고 주인공 반대쪽으로 도망친다 (무기 없이 싸우지 못함)
            if (e.disarmed) {
              e.disarmT -= dt;
              var away = dx >= 0 ? -1 : 1;
              e.x += away * e.speed * 1.9 * dt;
              e.walk += dt * 12;
              e.x = clamp(e.x, 1, world.len + 14);
              if (!e.air && (e.disarmT <= 0 || Math.abs(e.x - h.x) > 17)) { e.dead = true; e.fled = true; scene.remove(e.mesh); enemies.splice(i, 1); continue; }
              e.mesh.position.set(e.x, e.y, 0);
              e.mesh.rotation.y = e.facing > 0 ? 0 : Math.PI;
              var udD = e.mesh.userData;
              if (udD.legL) {
                var wkD = Math.sin(e.walk) * 0.95;
                udD.legL.hp.rotation.z = wkD; udD.legR.hp.rotation.z = -wkD;
                udD.legL.kn.rotation.z = -Math.max(0, wkD) * 0.9;
                udD.legR.kn.rotation.z = -Math.max(0, -wkD) * 0.9;
                udD.armL.sh.rotation.z = -wkD * 0.8 - 1.15;
                udD.armR.sh.rotation.z = -1.15 + Math.sin(e.t * 14) * 0.45;   // 빈손으로 팔을 흔들며 도망
                if (udD.charge) udD.charge.visible = false;
                if (udD.aura) udD.aura.material.opacity = 0.12;
              }
              continue;
            }
            if (e.kind === 'thrower' || e.kind === 'ambush') {
              // 일정 거리 유지하며 표창 던지기 (0.42초 충전 예고 후 발사)
              if (adx < 6) e.x -= Math.sign(dx) * e.speed * dt;
              else if (adx > 11.5) e.x += Math.sign(dx) * e.speed * dt;
              e.walk += dt * 6;
              e.throwCd -= dt;
              if (e.throwWind > 0) {
                e.throwWind -= dt;
                if (e.throwWind <= 0) {
                  var sx = e.x + e.facing * 0.55, sy = e.y + 1.25;
                  var tx = h.x, ty = h.y + 1.1;
                  var ddx = tx - sx, ddy = ty - sy;
                  var dl = Math.sqrt(ddx * ddx + ddy * ddy) || 1;
                  var sp = 8.8 + state.stage * 0.4;
                  if (e.kind === 'ambush') {
                    // 등 뒤 기습 : 세 갈래 부채형 표창
                    var ang0 = Math.atan2(ddy, ddx);
                    spawnShuriken('enemy', sx, sy, Math.cos(ang0 - 0.15) * sp, Math.sin(ang0 - 0.15) * sp);
                    spawnShuriken('enemy', sx, sy, Math.cos(ang0) * sp, Math.sin(ang0) * sp);
                    spawnShuriken('enemy', sx, sy, Math.cos(ang0 + 0.15) * sp, Math.sin(ang0 + 0.15) * sp);
                    SND.play('shuriken');
                  } else {
                    spawnShuriken('enemy', sx, sy, ddx / dl * sp, ddy / dl * sp);
                  }
                  burst(sx, sy, 0xffb060, 6, 4);
                }
              } else if (e.throwCd <= 0 && adx < 15 && Math.abs(h.y - e.y) < 4.5) {
                e.throwWind = 0.42;
                e.throwCd = Math.max(1.0, 1.65 - state.stage * 0.1) + rand(0, 0.4);
                popText(e.kind === 'ambush' ? '기습 표창!' : '표창!', '#ffb066', e.x, e.y + 2.2);
              }
            } else if (e.kind === 'spear') {
              // 창병: 중거리에서 창을 회전 투척 (0.55초 예고 후 발사)
              var udW = e.mesh.userData.weapon;
              if (e.spearHideT > 0) {
                e.spearHideT -= dt;
                if (e.spearHideT <= 0 && udW) udW.visible = true;
              }
              e.throwCd -= dt;
              if (e.throwWind > 0) {
                e.throwWind -= dt;
                if (e.throwWind <= 0) {
                  var ssx = e.x + e.facing * 0.6, ssy = e.y + 1.3;
                  var stx = h.x, sty = h.y + 1.1;
                  var sdx = stx - ssx, sdy = sty - ssy;
                  var sdl = Math.sqrt(sdx * sdx + sdy * sdy) || 1;
                  var ssp = 11.0 + state.stage * 0.45;
                  spawnShuriken('enemy', ssx, ssy, sdx / sdl * ssp, sdy / sdl * ssp, 'spear');
                  SND.play('whoosh');
                  burst(ssx, ssy, 0x8fe5ff, 7, 4.5);
                  e.spearHideT = 0.85;
                  if (udW) udW.visible = false;
                }
              } else {
                if (adx < 2.8) e.x -= Math.sign(dx) * e.speed * 0.6 * dt;       // 너무 가까우면 물러나며
                else if (adx > 9.5) e.x += Math.sign(dx) * e.speed * dt;
                e.walk += dt * 6.5;
                if (e.throwCd <= 0 && adx < 12.5 && adx > 1.5 && Math.abs(h.y - e.y) < 5) {
                  e.throwWind = 0.55;
                  e.throwCd = Math.max(1.25, 2.0 - state.stage * 0.12) + rand(0, 0.4);
                  popText('창 투척!', '#8fe5ff', e.x, e.y + 2.2);
                }
              }
            } else if (e.kind === 'brute') {
              // 도끼병: 접근 후 크게 도끼를 휘두르는 근접 강타 (0.62초 예고: 경고 표식·붉은 궤적)
              if (adx > 1.6 && e.slamWind <= 0) e.x += e.facing * e.speed * dt;
              e.walk += dt * 5;
              e.slamCd -= dt;
              if (e.slamWind > 0) {
                e.slamWind -= dt;
                if (e.slamWind <= 0) {
                  var axeX = e.x + e.facing * 1.35;
                  SND.play('slash');
                  spawnSlashFx(e.x + e.facing * 1.05, e.y + 1.15, e.facing, 0xff9a5a, 0.62);
                  burst(axeX, e.y + 1.0, 0xffb040, 12, 7);
                  burst(axeX, e.y + 1.1, 0xffffff, 6, 5);
                  camShake = Math.max(camShake, 0.38);
                  if (Math.abs(axeX - h.x) < 1.75 && Math.abs((e.y + 1.1) - (h.y + 1.0)) < 1.9) enemyHitHero(e);
                }
              } else if (adx < 2.9 && e.slamCd <= 0 && Math.abs(h.y - e.y) < 1.6) {
                e.slamCd = 1.9;
                e.slamWind = 0.62;
                SND.play('whoosh');
                popText('도끼 휘두르기!', '#ffb066', e.x, e.y + 2.5);
              }
            } else if (e.kind === 'dog') {
              // 사냥개: 낮고 빠르게 달려와 도약 물기
              e.walk += dt * 17;
              e.leapCd -= dt;
              if (e.y <= 0.001) {
                if (adx > 1.1) e.x += e.facing * e.speed * dt;
                if (adx < 3.2 && adx > 0.7 && e.leapCd <= 0 && Math.abs(h.y - e.y) < 1.7) {
                  e.vy = 6.8; e.leapVx = e.facing * (5.2 + state.stage * 0.4); e.leapCd = 1.6;
                  SND.play('whoosh');
                }
              }
            } else if (e.kind === 'para') {
              // 착지한 낙하산 궁병: 거리를 두고 화살 사격
              e.arrowCd -= dt;
              if (e.arrowWind > 0) {
                e.arrowWind -= dt;
                if (e.arrowWind <= 0) {
                  var psx = e.x + e.facing * 0.6, psy = e.y + 1.3;
                  var pdx = h.x - psx, pdy = (h.y + 1.05) - psy;
                  var pdl = Math.sqrt(pdx * pdx + pdy * pdy) || 1;
                  var psp = 10.6 + state.stage * 0.45;
                  spawnShuriken('enemy', psx, psy, pdx / pdl * psp, pdy / pdl * psp, 'arrow');
                  SND.play('arrow');
                  burst(psx, psy, 0xffb060, 4, 3.5);
                }
              } else {
                if (adx < 4) e.x -= Math.sign(dx) * e.speed * 0.75 * dt;
                else if (adx > 9.5) e.x += Math.sign(dx) * e.speed * dt;
                e.walk += dt * 7;
                if (e.arrowCd <= 0 && adx < 13 && adx > 1.2) {
                  e.arrowWind = 0.42;
                  e.arrowCd = Math.max(1.15, 2.0 - state.stage * 0.14) + rand(0, 0.4);
                  popText('화살!', '#ffb066', e.x, e.y + 2.2);
                }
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
            var busy = e.slamWind > 0 || e.throwWind > 0 || e.arrowWind > 0;
            var touchR = e.kind === 'dog' ? 1.05 : 0.95;
            var touchH = e.kind === 'dog' ? 1.3 : 1.5;
            if (!busy && Math.abs(e.x - h.x) < touchR && Math.abs((e.y + (e.kind === 'dog' ? 0.8 : 1.1)) - (h.y + 1.0)) < touchH && h.sliding <= 0.1) enemyHitHero(e);
          }

          // ── 메시를 판정 위치에 정확히 동기화하고 옆모습 걷기 애니메이션 ──
          e.mesh.position.set(e.x, e.y, 0);
          e.mesh.rotation.y = e.facing > 0 ? 0 : Math.PI;
          var ud = e.mesh.userData;
          if (e.kind === 'dog') {
            var gallop = Math.sin(e.walk);
            var airDog = e.y > 0.05 || e.falling;
            ud.legFL.hp.rotation.z = airDog ? -0.9 : gallop * 0.95;
            ud.legFR.hp.rotation.z = airDog ? 0.6 : -gallop * 0.95;
            ud.legBL.hp.rotation.z = airDog ? 0.8 : -gallop * 0.95;
            ud.legBR.hp.rotation.z = airDog ? -0.8 : gallop * 0.95;
            ud.main.position.y = airDog ? 0.1 : Math.abs(Math.sin(e.walk * 2)) * 0.08;
            ud.main.rotation.z = airDog ? 0.2 : Math.sin(e.walk) * 0.05;
            ud.head.rotation.z = airDog ? -0.3 : Math.sin(e.walk + 0.6) * 0.12;
            ud.tail.rotation.z = 0.7 + Math.sin(e.t * 14) * 0.25;
            if (ud.aura) ud.aura.material.opacity = 0.24 + Math.sin(e.t * 9) * 0.08 + (e.hitT > 0 ? 0.3 : 0);
            continue;
          }
          var wk = Math.sin(e.walk) * (e.alerted ? 0.75 : 0.2);
          ud.legL.hp.rotation.z = wk; ud.legR.hp.rotation.z = -wk;
          ud.legL.kn.rotation.z = -Math.max(0, wk) * 0.9;
          ud.legR.kn.rotation.z = -Math.max(0, -wk) * 0.9;
          ud.hips.position.y = 0.92 + Math.abs(Math.cos(e.walk)) * 0.04;
          ud.armL.sh.rotation.z = -wk * 0.6 + 0.1;
          var armRz = wk * 0.45 + 0.25;
          if (e.kind === 'brute' && e.slamWind > 0) armRz = -2.35;
          if ((e.kind === 'thrower' || e.kind === 'ambush') && e.throwWind > 0) armRz = lerp(0.5, 2.3, 1 - e.throwWind / 0.42);
          if (e.kind === 'spear' && e.throwWind > 0) armRz = lerp(0.4, 2.5, 1 - e.throwWind / 0.55);
          if (e.kind === 'para' && e.arrowWind > 0) armRz = -1.15;
          ud.armR.sh.rotation.z = armRz;
          if (ud.aura) ud.aura.material.opacity = 0.26 + Math.sin(e.t * 4 + i) * 0.08 + (e.hitT > 0 ? 0.35 : 0);
          if (ud.charge) {
            var wMax = e.kind === 'spear' ? 0.55 : 0.42;
            ud.charge.visible = e.throwWind > 0;
            if (e.throwWind > 0) {
              var cg = 1.2 + (1 - e.throwWind / wMax) * 1.4 + Math.sin(e.t * 30) * 0.12;
              ud.charge.scale.set(cg, cg, 1);
            }
          }
          if (e.kind === 'brute' && ud.axeGlow) ud.axeGlow.material.opacity = e.slamWind > 0 ? 0.95 : 0.5;
          if (e.kind === 'brute' && ud.axeSign) {
            var av = e.slamWind > 0 ? (0.55 + 0.45 * Math.abs(Math.sin(e.t * 20))) : 0;
            ud.axeSign.material.opacity = av;
            ud.axeBand.material.opacity = av * 0.9;
          }
        }
      }

      function fireBossVolley(b, def, spdMul) {
        var h = state.hero;
        var v = def.volley;
        var n = b.phase2 ? v.n2 : v.n;
        var ox = b.x + b.dir * 0.9, oy = b.y + def.height * 0.62;
        var base = Math.atan2((h.y + 1.1) - oy, h.x - ox);
        for (var i = 0; i < n; i++) {
          var ang = base + (n > 1 ? (i - (n - 1) / 2) * v.spread : 0);
          var sp = v.speed * (b.phase2 ? 1.12 : 1);
          spawnShuriken('enemy', ox, oy, Math.cos(ang) * sp, Math.sin(ang) * sp, v.kind, { life: 2.8 });
        }
        burst(ox, oy, v.kind === 'fire' ? 0xff9a3a : v.kind === 'orb' ? 0xff6a5a : 0xffb060, 10, 5.5);
        camShake = Math.max(camShake, 0.3);
        if (v.kind === 'fire') SND.play('cannon'); else if (v.kind === 'orb') SND.play('laser'); else SND.play('shuriken');
      }

      function doBossSummon(b, def, spdMul) {
        var s = def.summon;
        if (!s) return;
        var n = b.phase2 ? s.n2 : s.n;
        for (var i = 0; i < n; i++) {
          if (s.kind === 'para') {
            spawnParatrooper();
          } else {
            var sx2 = clamp(b.x + (i === 0 ? -3.5 : 3.5), b.x0, b.x1);
            var me = spawnEnemy(s.kind, sx2, 0);
            me.alerted = true;
            me.facing = state.hero.x >= sx2 ? 1 : -1;
            burst(sx2, 0.8, 0xff8a4a, 10, 5);
          }
        }
        popText(s.kind === 'para' ? '낙하산 부대 투입!' : s.kind === 'dog' ? '사냥개 풀어놓기!' : '부하 소환!', '#ffd27a', b.x, b.y + def.height + 0.4);
        SND.play('wave');
      }

      function chooseBossAction(b, def, adx, spdMul) {
        var h = state.hero;
        var w = def.weights;
        var opts = [];
        var total = 0;
        function add(k, v) { if (v > 0) { total += v; opts.push([k, total]); } }
        add('melee', (adx < 4.4 && !b.disarmT) ? w.melee * 1.8 : 0);
        add('jump', w.jump);
        add('dash', w.dash);
        add('burrow', adx > 1.2 ? w.burrow : 0);
        add('volley', adx > 2.2 && Math.abs(h.y - b.y) < 6 ? w.volley : 0);
        add('summon', (def.summon && enemies.length < 4) ? w.summon : 0);
        var r = Math.random() * total;
        var pick = 'jump';
        for (var i = 0; i < opts.length; i++) { if (r <= opts[i][1]) { pick = opts[i][0]; break; } }
        if (pick === 'melee') {
          b.state = 'meleeWind'; b.stateT = def.melee.wind / spdMul;
          popText(def.key === 'ogre' ? '철퇴 강타!' : def.key === 'mecha' ? '플라즈마 참격!' : '마검 연격!', '#ffb3a8', b.x, b.y + def.height + 0.7);
          SND.play('whoosh');
        } else if (pick === 'jump') {
          b.state = 'jump'; b.vy = def.jump.vy; b.vx = clamp((h.x - b.x) * 0.85, -def.jump.vxMax, def.jump.vxMax);
          b.grounded = false;
          popText('점프 내려찍기!', '#ffb3a8', b.x, b.y + def.height + 0.7);
          SND.play('jump');
          var lx = clamp(b.x + b.vx * (2 * def.jump.vy / 34), b.x0, b.x1);
          if (b.landMark) removeWarnMarker(b.landMark);
          b.landMark = makeWarnMarker(lx, 0xff8a3a, { big: 1.0, beamH: 4.8 });
          b.landMats = b.landMark.userData.mats;
        } else if (pick === 'dash') {
          b.state = 'dashWind'; b.stateT = def.dash.wind / spdMul;
          b.vx = b.dir * def.dash.speed * spdMul;
          popText('돌진!', '#ffb3a8', b.x, b.y + def.height + 0.7);
          spawnDashWarn(b);
        } else if (pick === 'burrow') {
          b.state = 'burrow'; b.stateT = 0.45; b.sink = 0;
          popText('땅속으로!', '#ffb3a8', b.x, b.y + def.height * 0.6 + 0.6);
          SND.play('whoosh');
          burst(b.x, 0.4, 0x8a6a4a, 14, 7);
        } else if (pick === 'volley') {
          b.state = 'volleyWind'; b.stateT = def.volley.wind / spdMul;
          popText(def.volley.kind === 'fire' ? '화염 탄막!' : def.volley.kind === 'orb' ? '플라즈마 탄막!' : '표창 탄막!', '#ffb3a8', b.x, b.y + def.height + 0.7);
          SND.play('spawn');
        } else if (pick === 'summon') {
          b.state = 'summonWind'; b.stateT = 0.55 / spdMul;
          popText('부하 소환!', '#ffb3a8', b.x, b.y + def.height + 0.7);
          SND.play('alert');
        }
      }

      function updateBoss(dt) {
        if (!boss || boss.dead || boss.hp <= 0) return;
        var b = boss;
        var h = state.hero;
        var def = b.def;
        var bH = def.height;
        b.t += dt;
        if (b.hitT > 0) b.hitT -= dt;
        // 보스 무기가 격추되어 사라진 동안(disarmT)은 다시 나타나고 근접 공격을 못 한다
        if (b.disarmT > 0) {
          b.disarmT -= dt;
          if (b.disarmT <= 0) {
            b.disarmT = 0;
            var udWn = b.mesh.userData.weaponNode;
            if (udWn) udWn.visible = true;
            burst(b.x + b.dir * 1.0, b.y + bH * 0.6, 0xffe27a, 12, 7);
            burst(b.x + b.dir * 1.0, b.y + bH * 0.6, 0xffffff, 6, 5);
            popText('무기 재소환!', '#ffd27a', b.x, b.y + bH + 0.5);
          }
        }
        if (!b.phase2 && b.hp / b.maxHp < 0.5) {
          b.phase2 = true;
          banner(def.name + ' 격노!!', 'boss', 1.5);
          camShake = 0.7;
          burst(b.x, b.y + bH * 0.6, 0xff6a4a, 20, 9);
          SND.play('alert');
        }
        var spdMul = b.phase2 ? 1.18 : 1;
        var dx = h.x - b.x, adx = Math.abs(dx);
        b.dir = dx >= 0 ? 1 : -1;
        b.invuln = false;

        if (b.state === 'burrow') {
          // 땅속으로 파고드는 중
          b.stateT -= dt;
          b.invuln = true;
          b.sink = Math.min(1, (b.sink || 0) + dt * 3.4);
          b.y = -3.6 * b.sink;
          if (b.y < -1.3) b.mesh.visible = false;
          if (Math.random() < 0.55) burst(b.x + rand(-0.8, 0.8), 0.25, 0x8a6a4a, 2, 4);
          if (b.stateT <= 0) {
            // 주인공 주변 위치로 이동한 뒤 경고 표시(땅 흔들림 · 빛 기둥 · 붉은 경고 마크)를 먼저 보여준다
            var tx = clamp(h.x + rand(-3.2, 3.2), b.x0 + 1.5, b.x1 - 1.5);
            b.x = tx; b.y = -3.6; b.sink = 1;
            b.warnG = makeWarnMarker(tx, 0xff4a3a, { big: 1.05, beamH: 6.2 });
            b.state = 'burrowWarn';
            b.stateT = def.burrow.warn;
            popText('땅속에서 나타난다!', '#ffb3a8', tx, 3.4);
            SND.play('alert');
          }
        } else if (b.state === 'burrowWarn') {
          // 땅 흔들림 + 빛 기둥/붉은 마크 점멸 → 예고 위치에서 뛰어올라 공격
          b.stateT -= dt;
          b.invuln = true;
          pulseWarnMarker(b.warnG, b.t, 0.65 + 0.35 * Math.abs(Math.sin(b.t * 9)));
          if (b.warnG) b.warnG.position.x = b.x;
          if (Math.random() < 0.5) {
            burst(b.x + rand(-1.0, 1.0), 0.2, 0x9a7a5a, 2, 4);
            camShake = Math.max(camShake, 0.09);
          }
          if (b.stateT <= 0) {
            if (b.warnG) { removeWarnMarker(b.warnG); b.warnG = null; }
            b.y = 0; b.vy = 16.0; b.vx = clamp((h.x - b.x) * 0.9, -6.5, 6.5);
            b.sink = 0; b.mesh.visible = true;
            b.state = 'emerge';
            var ejx = clamp(b.x + b.vx * (2 * 16.0 / 34), b.x0, b.x1);
            if (b.landMark) removeWarnMarker(b.landMark);
            b.landMark = makeWarnMarker(ejx, 0xff8a3a, { big: 0.9, beamH: 4.4 });
            b.landMats = b.landMark.userData.mats;
            SND.play('whoosh');
            camShake = Math.max(camShake, 0.4);
            burst(b.x, 0.6, 0xffc83d, 16, 8);
            burst(b.x, 0.5, 0x8a6a4a, 12, 6);
          }
        } else if (b.state === 'emerge' || b.state === 'jump') {
          // 높이 뛰어올라 내려찍기: 낙하 중 착지 지점 경고선·마커가 따라오고, 착지 시 좌우 충격파
          b.vy -= 34 * dt;
          b.y += b.vy * dt;
          b.x += b.vx * dt;
          if (b.x < b.x0) { b.x = b.x0; b.vx = 0; }
          if (b.x > b.x1) { b.x = b.x1; b.vx = 0; }
          if (b.landMark) {
            var tLand = Math.max(0, (b.vy + Math.sqrt(Math.max(0, b.vy * b.vy + 68 * Math.max(0, b.y)))) / 34);
            b.landMark.position.x = b.x + b.vx * tLand;
            pulseWarnMarker(b.landMark, b.t, 1);
          }
          if (b.y <= 0 && b.vy < 0) {
            b.y = 0; b.grounded = true;
            var lx2 = b.x;
            if (b.landMark) { removeWarnMarker(b.landMark); b.landMark = null; b.landMats = null; }
            camShake = Math.max(camShake, 0.9);
            SND.play('explosion');
            burst(lx2, 0.5, 0xffc83d, 22, 10);
            burst(lx2, 0.4, 0xd6c8a0, 14, 7);
            var spd2 = def.jump.shock * spdMul, life2 = def.jump.shockLife;
            var isBig = def.key === 'ogre';
            spawnShockWave(lx2, 1, { speed: spd2, life: life2, big: isBig ? 1.3 : 1.0, color: 0xffb040 });
            spawnShockWave(lx2, -1, { speed: spd2, life: life2, big: isBig ? 1.3 : 1.0, color: 0xffb040 });
            if (b.phase2 && def.key === 'mecha') {
              spawnShockWave(lx2, 1, { speed: spd2 * 1.75, life: life2 * 0.8, big: 0.8, color: 0xff5a4a });
              spawnShockWave(lx2, -1, { speed: spd2 * 1.75, life: life2 * 0.8, big: 0.8, color: 0xff5a4a });
            }
            if (Math.abs(b.x - h.x) < def.contact + 0.25 && h.y < 1.4) hurtHero(b.x);
            b.state = 'idle'; b.stateT = (b.phase2 ? 0.95 : 1.35) / spdMul;
            hudTick();
          } else if (b.y > 0.1 && Math.abs(b.x - h.x) < def.contact * 0.8 && Math.abs((b.y + bH * 0.45) - (h.y + 1.0)) < bH * 0.45 + 0.9) {
            hurtHero(b.x);
          }
        } else if (b.state === 'dashWind') {
          // 돌진 예고: 붉게 번쩍이며 자세를 낮춤 (경고 화살표 표식은 spawnDashWarn)
          b.stateT -= dt;
          if (Math.random() < 0.5) burst(b.x + rand(-1, 1), 0.3 + rand(0, 1.2), 0xff6a4a, 2, 4);
          if (b.stateT <= 0) { b.state = 'dash'; b.stateT = def.dash.time; b.vx = b.dir * def.dash.speed * spdMul; SND.play('whoosh'); }
        } else if (b.state === 'dash') {
          b.stateT -= dt;
          b.x += b.vx * dt;
          if (b.x < b.x0) { b.x = b.x0; b.vx = 0; b.stateT = 0; }
          if (b.x > b.x1) { b.x = b.x1; b.vx = 0; b.stateT = 0; }
          if (b.stateT <= 0) { b.state = 'idle'; b.stateT = (b.phase2 ? 0.9 : 1.3) / spdMul; }
          if (Math.abs(b.x - h.x) < def.contact + 0.15 && Math.abs(h.y - b.y) < 2.2) hurtHero(b.x);
          if (Math.random() < 0.4) burst(b.x - b.dir * 1.0, 0.4, 0xff7a4a, 1, 3);
        } else if (b.state === 'meleeWind') {
          b.stateT -= dt;
          if (b.stateT <= 0) {
            b.state = 'meleeStrike'; b.stateT = 0.2;
            var mx = b.x + b.dir * (def.melee.range * 0.62 + 0.4);
            spawnSlashFx(mx, b.y + bH * 0.48, b.dir, def.key === 'ogre' ? 0xffb040 : def.key === 'mecha' ? 0xff5a4a : 0xc06aff, def.key === 'ogre' ? 0.95 : 0.8);
            burst(mx, b.y + bH * 0.45, 0xffc070, 12, 7);
            camShake = Math.max(camShake, 0.45);
            SND.play('slash');
            if (Math.abs(h.x - mx) < def.melee.range * 0.72 + 0.5 && Math.abs(h.y - b.y) < 2.2) {
              if (hurtHero(b.x)) {
                // 보스의 무기가 주인공을 맞히면 그 무기는 그 자리에서 부서져 사라진다 (잠시 후 재소환)
                b.disarmT = 1.5;
                var budM = b.mesh.userData;
                if (budM.weaponNode) budM.weaponNode.visible = false;
                burst(mx, b.y + bH * 0.5, 0xffe27a, 14, 8);
                burst(mx, b.y + bH * 0.5, 0xffffff, 8, 6);
                popText('보스 무기 격추!', '#ffd27a', b.x, b.y + bH + 0.6);
                SND.play('hit');
              }
            }
          }
        } else if (b.state === 'meleeStrike') {
          b.stateT -= dt;
          if (b.stateT <= 0) { b.state = 'idle'; b.stateT = (b.phase2 ? 0.85 : 1.25) / spdMul; }
        } else if (b.state === 'volleyWind') {
          b.stateT -= dt;
          if (Math.random() < 0.4) burst(b.x + b.dir * 0.9, b.y + bH * 0.62, def.volley.kind === 'fire' ? 0xff9a3a : 0xff6a5a, 2, 3);
          if (b.stateT <= 0) {
            fireBossVolley(b, def, spdMul);
            b.state = 'idle'; b.stateT = (b.phase2 ? 0.9 : 1.35) / spdMul;
          }
        } else if (b.state === 'summonWind') {
          b.stateT -= dt;
          if (b.stateT <= 0) {
            doBossSummon(b, def, spdMul);
            b.state = 'idle'; b.stateT = (b.phase2 ? 1.0 : 1.45) / spdMul;
          }
        } else {
          // idle: 천천히 다가가며 다음 패턴 선택
          var targetX = clamp(h.x - b.dir * (def.key === 'ogre' ? 4.2 : 4.4), b.x0 + 1, b.x1 - 1);
          if (Math.abs(b.x - targetX) > 0.4 && b.stateT > 0.25) b.x += Math.sign(targetX - b.x) * (def.speed * spdMul) * dt;
          if (adx < def.contact && Math.abs(h.y - b.y) < 2.2) hurtHero(b.x);
          b.stateT -= dt;
          if (b.stateT <= 0) chooseBossAction(b, def, adx, spdMul);
        }

        // ── 보스 메시: 위치·자세·이펙트 ──
        var ud = b.mesh.userData;
        if (ud.weaponNode) ud.weaponNode.visible = !(b.disarmT > 0);
        if (b.mesh.visible) {
          var near = b.dir > 0 ? 1 : -1;
          var az = (ud.armZ || 0.6) * near;
          if (ud.armR && ud.armR.sh) { ud.armR.sh.position.z = az; ud.armL.sh.position.z = -az; }
          else { if (ud.armR) ud.armR.position.z = az; if (ud.armL) ud.armL.position.z = -az; }
          b.mesh.position.set(b.x, b.y, 0);
          b.mesh.rotation.y = b.dir > 0 ? 0 : Math.PI;
          b.mesh.rotation.z = b.state === 'emerge' ? Math.sin(b.t * 24) * 0.12 : 0;
          var bsw = Math.sin(b.t * 2.4) * 0.2;
          var armRa = bsw + 0.25, armLa = -bsw + 0.25;
          if (b.state === 'jump' || b.state === 'emerge') { armRa = -2.2; armLa = -1.6; }
          else if (b.state === 'dashWind') { armRa = -1.6; armLa = -0.9; }
          else if (b.state === 'dash') { armRa = 1.2; armLa = 0.7; }
          else if (b.state === 'meleeWind') { armRa = -2.35; armLa = -0.8; }
          else if (b.state === 'meleeStrike') { armRa = 1.25; armLa = 0.5; }
          else if (b.state === 'volleyWind' || b.state === 'summonWind') { armRa = def.key === 'ogre' ? -0.6 : -1.3; armLa = -1.3; }
          if (ud.armR && ud.armR.sh) {
            ud.armR.sh.rotation.z = armRa; ud.armL.sh.rotation.z = armLa;
            var elBase = def.key === 'ogre' ? 0.1 : def.key === 'mecha' ? -0.7 : -0.45;
            ud.armR.el.rotation.z = (b.state === 'meleeStrike') ? 0.5 : elBase;
            ud.armL.el.rotation.z = def.key === 'ogre' ? -0.4 : -0.2;
          }
          else { if (ud.armR) ud.armR.rotation.z = armRa; if (ud.armL) ud.armL.rotation.z = armLa; }
          if (ud.cape) ud.cape.rotation.z = Math.sin(b.t * 3) * 0.08 + (b.state === 'dash' ? -0.35 : 0);
          // 피격/예고 점멸
          if (b.hitT > 0) ud.flashMesh.material = whiteMat;
          else if ((b.state === 'dashWind' || b.state === 'meleeWind' || b.state === 'volleyWind' || b.state === 'summonWind') && Math.floor(b.t * 18) % 2 === 0) ud.flashMesh.material = ud.rageBase;
          else ud.flashMesh.material = ud.flashBase;
          // 발광 이펙트
          if (ud.eyeGlow) ud.eyeGlow.material.opacity = 0.6 + 0.3 * Math.sin(b.t * 9) + (b.phase2 ? 0.15 : 0);
          if (ud.visorGlow) ud.visorGlow.material.opacity = 0.65 + 0.3 * Math.sin(b.t * 11) + (b.phase2 ? 0.15 : 0);
          if (ud.coreGlow) ud.coreGlow.material.opacity = 0.7 + 0.28 * Math.sin(b.t * 11) + (b.phase2 ? 0.2 : 0);
          if (ud.flameL && ud.flameR) {
            var fl = 1 + Math.sin(b.t * 24) * 0.28;
            ud.flameL.scale.set(0.8, 1.5 * fl, 1); ud.flameR.scale.set(0.8, 1.5 * fl, 1);
          }
          if (ud.mouthGlow) ud.mouthGlow.material.opacity = b.state === 'volleyWind' ? 0.7 + 0.3 * Math.sin(b.t * 26) : 0;
          if (ud.aura) ud.aura.material.opacity = 0.28 + Math.sin(b.t * 4) * 0.08 + (b.phase2 ? 0.12 : 0);
          if (ud.sGlow) ud.sGlow.material.opacity = 0.5 + 0.2 * Math.sin(b.t * 8) + (b.state === 'meleeWind' ? 0.35 : 0);
          if (ud.cGlow) ud.cGlow.material.opacity = 0.55 + 0.2 * Math.sin(b.t * 8) + (b.state === 'meleeWind' ? 0.35 : 0);
          if (ud.bGlow) ud.bGlow.material.opacity = 0.5 + 0.2 * Math.sin(b.t * 8) + (b.state === 'meleeWind' ? 0.35 : 0);
          if (ud.mGlow) ud.mGlow.material.opacity = b.state === 'volleyWind' ? 0.95 : 0.65;
          var legSw = (b.state === 'idle' || b.state === 'dash') ? Math.sin(b.t * 6) * 0.12 : 0;
          if (ud.legL && ud.legL.hp) { ud.legL.hp.rotation.z = legSw; ud.legR.hp.rotation.z = -legSw; }
          if (ud.shadow) {
            var sk = clamp(1 - Math.max(0, b.y) * 0.08, 0.4, 1);
            ud.shadow.scale.set((ud.shadowX || 1.2) * sk, 1, (ud.shadowZ || 0.55) * sk);
          }
        } else {
          b.mesh.position.set(b.x, b.y, 0);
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
          if (s.proj === 'arrow' || s.proj === 'fire' || s.proj === 'orb') {
            s.mesh.rotation.z = Math.atan2(s.vy, s.vx);
          } else if (s.proj === 'spear') {
            s.mesh.rotation.z -= dt * 17;   // 창이 회전하며 날아온다
          } else {
            s.mesh.rotation.z -= dt * 26;
          }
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
            // 플레이어 명중: 상대 무기가 주인공을 맞히면 뚫고 지나가지 않고 그 자리에서 즉시 부서져 사라진다
            if (Math.abs(s.x - h.x) < (s.hitR || 0.62) && s.y > h.y + 0.05 && s.y < h.y + (h.sliding > 0 ? 0.8 : 1.95)) {
              if (hurtHero(s.x)) {
                popText('무기 격파!', '#ffd27a', s.x, s.y + 0.9);
                burst(s.x, s.y, 0xffe27a, 10, 7);
                burst(s.x, s.y, 0xffffff, 6, 5.5);
              }
              kill = true;
            }
          } else {
            // 플레이어 표창(또는 튕긴 표창): 적 명중
            var shotDmg = s.deflected ? 3.2 : (s.power ? 2.2 : 1.8);
            for (var e = 0; e < enemies.length; e++) {
              var en = enemies[e];
              if (en.dead || en.hidden || s.hitIds['e' + en.id] !== undefined) continue;
              var erx = en.air ? 0.95 : en.kind === 'dog' ? 0.98 : en.kind === 'brute' ? 0.85 : en.kind === 'spear' ? 0.84 : 0.78;
              var ertop = en.air ? 3.05 : en.kind === 'dog' ? 1.8 : 2.4;
              // 장애물 위에 엄는 적의 발밀까지 맞도록 아래쪽 판정을 조금 넉넉하게
              if (Math.abs(en.x - s.x) < erx && s.y > en.y - 0.4 && s.y < en.y + ertop) {
                s.hitIds['e' + en.id] = 1;
                damageEnemy(en, shotDmg, s.deflected ? s.x - (s.vx > 0 ? 1 : -1) : h.x);
                if (!s.deflected) kill = true;
                break;
              }
            }
            if (!kill && boss && boss.hp > 0 && !boss.invuln && !s.hitIds.boss) {
              var bHitH = boss.def ? boss.def.height : 3.0;
              if (Math.abs(boss.x - s.x) < 1.3 && s.y > boss.y - 0.1 && s.y < boss.y + bHitH) {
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
            if (kill && s.owner === 'enemy') {
              burst(s.x, s.y, 0xffb0a0, 8, 5.5);
              burst(s.x, s.y, 0xffe27a, 4, 4);
            }
            removeShuriken(s); shurikens.splice(i, 1);
          }
        }
        // 요격으로 제거 예약된 적 표창도 같은 프레임에 확실히 씬에서 제거
        for (var d = shurikens.length - 1; d >= 0; d--) {
          if (shurikens[d].deadShot) { removeShuriken(shurikens[d]); shurikens.splice(d, 1); }
        }
      }
      function updateShocks(dt) {
        // 보스 착지 충격파: 땅을 타고 좌우로 퍼진다 (점프로 뛰어넘기 가능)
        var h = state.hero;
        for (var i = shocks.length - 1; i >= 0; i--) {
          var s = shocks[i];
          if (!s.g) {
            if (s.fx) scene.remove(s.fx.g); else if (s.mesh) scene.remove(s.mesh);
            shocks.splice(i, 1); continue;
          }
          s.life -= dt;
          s.x += s.dir * s.speed * dt;
          s.g.position.x = s.x;
          var k = clamp(s.life / s.maxLife, 0, 1);
          s.crest.material.opacity = 0.95 * (0.35 + 0.65 * k);
          s.crest2.material.opacity = 0.75 * k;
          s.glow.material.opacity = 0.62 * (0.4 + 0.6 * k);
          s.band.material.opacity = 0.8 * k;
          var sc = s.big * (0.9 + (1 - k) * 0.15);
          s.crest.scale.y = sc; s.crest2.scale.y = sc * 0.8;
          if (!s.hit && state.status === 'playing' && Math.abs(s.x - h.x) < 0.9 && h.y < 0.85) {
            s.hit = true;
            hurtHero(s.x - s.dir);
            // 충격파도 주인공을 맞힌 순간 그 자리에서 소멸한다 (뚫고 지나가지 않음)
            s.life = Math.min(s.life, 0.08);
            burst(s.x, 0.8, 0xffb040, 10, 6);
            burst(s.x, 0.6, 0xffffff, 5, 4.5);
          }
          if (s.life <= 0 || s.x < -20 || s.x > world.len + 30) {
            scene.remove(s.g);
            s.g.traverse(function (o) { if (o.material && o.material.dispose) o.material.dispose(); });
            shocks.splice(i, 1);
          }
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
              if (state.lives < MAX_LIVES) { state.lives += 1; popText('♥ 회복!', '#ff8aa5', h.x, h.y + 2.3); }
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
        // 피격 연출: 붉은 플래시 깜빡임 + 뒤로 젖혀지는 피격 자세
        var hurt = h.hurtT > 0;
        var hitFlashOn = hurt && h.hurtT > 0.08 && ((0.55 - h.hurtT) % 0.17) < 0.11;
        setHeroHitFlash(hitFlashOn);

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
        // 피격 자세: 상체가 뒤로 젖혀지고 팔·다리가 휘청거리며 머리가 젖혀진다
        if (hurt) {
          var hb = Math.sin(clamp(1 - h.hurtT / 0.55, 0, 1) * Math.PI);
          U.hips.rotation.z = 0.52 * hb;
          U.hips.position.y = 0.98;
          U.head.rotation.z = 0.4 * hb;
          U.legL.hp.rotation.z = 0.85 * hb; U.legR.hp.rotation.z = 0.38 * hb;
          U.legL.kn.rotation.z = -0.62 * hb - 0.05; U.legR.kn.rotation.z = -0.3 * hb - 0.05;
          U.armR.sh.rotation.z = -0.95 - 0.35 * hb; U.armR.el.rotation.z = 0.55 + 0.35 * hb;
          U.armL.sh.rotation.z = -1.2 + 0.3 * Math.sin(state.time * 26);
          U.armL.el.rotation.z = 0.5;
          U.sword.rotation.z = -0.35 - U.armR.sh.rotation.z - U.armR.el.rotation.z;
          heroMesh.rotation.z = -0.08 * hb * (h.facing > 0 ? 1 : -1);
        } else {
          U.head.rotation.z = 0;
        }
        // 칼 반짝임
        U.swordGlow.material.opacity = 0.5 + Math.sin(state.time * 7) * 0.12 + (atk >= 0 ? 0.35 : 0);
        U.swordSpark.scale.setScalar(0.55 + 0.15 * Math.sin(state.time * 11));
        // 그림자 (점프 시 작아짐)
        var shScale = clamp(1 - h.y * 0.12, 0.4, 1);
        U.shadow.scale.set(0.55 * shScale, 1, 0.28 * shScale);
        U.shadow.position.y = -h.y + 0.02;

        // 깜빡임 (무적) — 피격 직후에는 붉은 플래시가 보이도록 잠시 깜빡임 없음
        heroMesh.visible = hurt ? true : !(state.invuln > 0 && Math.floor(state.time * 14) % 2 === 0);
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
        // 피격 붉은 섬광: 화면 가장자리 붉은 비네트 + 영웅 붉은 후광
        var hkNow = h.hurtT > 0 ? clamp(h.hurtT / 0.55, 0, 1) : 0;
        if (hkNow > 0) {
          var hfPulse = 0.72 + 0.28 * Math.abs(Math.sin(state.time * 42));
          hitFlashEl.style.opacity = ((0.3 + 0.7 * hkNow) * hfPulse).toFixed(3);
          heroHitGlow.material.opacity = (0.35 + 0.55 * hkNow) * (0.6 + 0.4 * Math.abs(Math.sin(state.time * 38)));
        } else {
          if (hitFlashEl.style.opacity !== '0') hitFlashEl.style.opacity = '0';
          heroHitGlow.material.opacity = 0;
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
        if (st.hitStop > 0) {
          // 피격 순간 짧은 정지(히트 스톱): 화면·파티클·피격 플래시만 계속 진행
          st.hitStop = Math.max(0, st.hitStop - dt);
          st.time += dt;
          updateParts(dt);
          updateFx(dt);
          updateJumpRings(dt);
          updateWarns(dt);
          updateHeroHud(dt);
          updateBg(dt);
          return;
        }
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
        updateFx(dt);
        updateGems(dt);
        updateItems(dt);
        updateParts(dt);
        updateHeroHud(dt);
        updateBg(dt);

        // 낙하산 궁병: 앞쪽에 주기적으로 투하 (스테이지가 올라갈수록 한 번에 여럿)
        if (st.phase === 'run' && st.hero.x < world.len - 8 && st.hero.x >= st.nextParaX) {
          spawnParatrooper();
          if (st.stage >= 2 && Math.random() < 0.55) spawnParatrooper();
          if (st.stage >= 3 && Math.random() < 0.35) spawnParatrooper();
          // 뒤쪽(왼쪽)에서도 낙하산 궁병이 내려와 등 뒤를 노린다 (두 번에 한 번꼴 · 스테이지 3부터는 매번)
          st.paraTrig += 1;
          if (st.hero.x > 15 && (st.paraTrig % 2 === 0 || st.stage >= 3) && countParas() < 7) spawnParatrooper(true);
          st.nextParaX = st.hero.x + 11 + Math.random() * 4;
        }
        // 뒤에서 날아오는 비행 닌자: 일정 거리 전진할 때마다 뒤쪽(왼쪽)에서 수평으로 날아온다
        if (st.phase === 'run' && st.hero.x < world.len - 10 && st.hero.x > 12 && st.hero.x >= st.nextWingX) {
          spawnRearWing();
          if (st.stage >= 3) spawnRearWing(2.2);
          st.nextWingX = st.hero.x + 15 + Math.random() * 5;
        }
        // 사냥개 무리 돌진: 주인공이 다가가면 앞쪽에서 무리가 달려온다
        if (st.phase === 'run' && world.dogTriggers) {
          for (var dtg = 0; dtg < world.dogTriggers.length; dtg++) {
            var tg = world.dogTriggers[dtg];
            if (!tg.done && st.hero.x >= tg.x - 8.5) {
              tg.done = true;
              for (var dn = 0; dn < tg.n; dn++) {
                var dxp = clamp(tg.x + 2 + dn * 1.3, 2, world.len - 2);
                var de = spawnEnemy('dog', dxp, 0);
                de.alerted = true;
                de.facing = st.hero.x >= dxp ? -1 : 1;
              }
              popText('사냥개 무리 돌진!!', '#ffb066', tg.x + 2, 3.2);
              SND.play('bite');
            }
          }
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
        var lv = Math.max(0, Math.min(MAX_LIVES, st.lives));
        lifeEl.textContent = '♥'.repeat(lv) + '♡'.repeat(MAX_LIVES - lv);
        lifeEl.classList.toggle('low', lv <= 2);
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
          updateFx(dt);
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
