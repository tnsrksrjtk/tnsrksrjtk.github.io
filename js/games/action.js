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

    // 오른손 카타나
    var sword = new THREE.Group(); sword.position.y = -0.34; armR.el.add(sword);
    var grip = new THREE.Mesh(boxGeo(0.075, 0.26, 0.075), mat(0x241a12)); grip.position.y = -0.02; sword.add(grip);
    var gripWrap = new THREE.Mesh(boxGeo(0.085, 0.16, 0.085), mat(0xc8a04a)); gripWrap.position.y = -0.02; sword.add(gripWrap);
    var pommel = new THREE.Mesh(boxGeo(0.11, 0.07, 0.11), gold); pommel.position.y = -0.17; sword.add(pommel);
    var guard = new THREE.Mesh(boxGeo(0.3, 0.05, 0.08), gold); guard.position.y = 0.12; sword.add(guard);
    var blade = new THREE.Mesh(boxGeo(0.05, 1.15, 0.2), steel); blade.position.y = 0.72; sword.add(blade);
    blade.rotation.y = Math.PI / 2; blade.scale.set(1, 1, 0.45);
    var bladeEdge = new THREE.Mesh(boxGeo(0.02, 1.14, 0.09), edgeM); bladeEdge.position.set(0.03, 0.72, 0); sword.add(bladeEdge);
    bladeEdge.rotation.y = Math.PI / 2; bladeEdge.scale.set(1, 1, 0.45);
    var bladeTip = new THREE.Mesh(boxGeo(0.07, 0.2, 0.2), mat(0xbff4ff, { basic: true })); bladeTip.position.y = 1.38; sword.add(bladeTip);
    bladeTip.rotation.y = Math.PI / 2; bladeTip.scale.set(1, 1, 0.3);
    var swordGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: K.glowTexture('rgba(130,230,255,.95)'), color: 0x9fefff, transparent: true,
      opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    swordGlow.scale.set(1.5, 2.2, 1); swordGlow.position.y = 0.72; sword.add(swordGlow);

    // 왼손 표창
    var star = new THREE.Group(); star.position.y = -0.36; armL.el.add(star);
    var starCore = new THREE.Mesh(K.cylGeo(0.07, 0.07, 0.04, 8), mat(0xd7e4ff, { metal: 0.85, rough: 0.2, emissive: 0x224466, emi: 0.5 }));
    starCore.rotation.x = Math.PI / 2; star.add(starCore);
    for (var q = 0; q < 4; q++) {
      var bl = new THREE.Mesh(boxGeo(0.28, 0.06, 0.03), mat(0xa9c8f0, { metal: 0.8, rough: 0.3 }));
      bl.rotation.z = q * Math.PI / 2; star.add(bl);
    }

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
      scarf: scarf, sword: sword, blade: blade, star: star, ribbon: ribbonG, shadow: shadow,
      swordGlow: swordGlow
    };
    return g;
  }

  function makeGrunt(kind) {
    // kind: 'grunt' | 'brute' | 'thrower'
    var g = new THREE.Group();
    var ud = {};
    var s = kind === 'brute' ? 1.32 : (kind === 'thrower' ? 0.92 : 1.0);
    var main = new THREE.Group(); main.scale.setScalar(s); g.add(main);

    var shadow = new THREE.Mesh(K.geo('acSh', function () { var c = new THREE.CircleGeometry(1, 16); c.rotateX(-Math.PI / 2); return c; }),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }));
    shadow.scale.set(0.6 * s, 1, 0.3 * s); shadow.position.y = 0.02; g.add(shadow);

    var bodyC = kind === 'brute' ? 0x8c2434 : kind === 'thrower' ? 0x3a2a6e : 0x5a3a24;
    var armorC = kind === 'brute' ? 0x2a2a3c : kind === 'thrower' ? 0x241c46 : 0x3a4258;
    var skinC = kind === 'brute' ? 0xd8a878 : 0xc9986a;
    var suit = mat(bodyC, { rough: 0.68 });
    var armor = mat(armorC, { rough: 0.5, metal: kind === 'brute' ? 0.4 : 0.1 });
    var skin = mat(skinC, { rough: 0.85 });
    var cloth = mat(kind === 'thrower' ? 0x1a1438 : 0x2a2036, { rough: 0.8 });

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
      var eW = new THREE.Mesh(boxGeo(0.04, 0.05, 0.07), mat(0xffe27a, { basic: true })); eW.position.set(0.22, 0.04, 0.1); head.add(eW);
      var tail = new THREE.Mesh(boxGeo(0.34, 0.1, 0.08), cloth); tail.position.set(-0.3, 0.06, 0.02); tail.rotation.z = -0.2; head.add(tail);
    } else {
      var helm = new THREE.Mesh(K.coneGeo(0.3, kind === 'brute' ? 0.52 : 0.34, 8), armor);
      helm.position.y = 0.2; head.add(helm);
      var brim = new THREE.Mesh(boxGeo(0.54, 0.06, 0.58), armor); brim.position.y = 0.12; head.add(brim);
      var eW2 = new THREE.Mesh(boxGeo(0.04, 0.055, 0.08), mat(kind === 'brute' ? 0xff5a3a : 0xffe27a, { basic: true }));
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
      // 표창 여러 개를 든 손
      var shk = new THREE.Group(); shk.position.y = -0.34; armR.el.add(shk);
      for (var k = 0; k < 2; k++) {
        var ring = new THREE.Mesh(K.cylGeo(0.16, 0.16, 0.035, 8), mat(0xcfe0ff, { metal: 0.85, rough: 0.2 }));
        ring.rotation.x = Math.PI / 2; ring.position.z = -0.12 * k; shk.add(ring);
      }
      ud.weapon = shk;
    } else if (kind === 'brute') {
      var axeG = new THREE.Group(); axeG.position.y = -0.34; armR.el.add(axeG);
      var shaft = new THREE.Mesh(boxGeo(0.08, 1.7, 0.08), mat(0x4a3324, { rough: 0.85 })); shaft.position.y = 0.5; axeG.add(shaft);
      var axeHead = new THREE.Mesh(boxGeo(0.1, 0.5, 0.72), mat(0xb9c8ea, { metal: 0.85, rough: 0.22, emissive: 0x3a2a2a, emi: 0.4 }));
      axeHead.position.set(0, 1.15, 0.3); axeG.add(axeHead);
      var axeEdge = new THREE.Mesh(boxGeo(0.12, 0.54, 0.1), mat(0xff6a4a, { basic: true })); axeEdge.position.set(0, 1.15, 0.68); axeG.add(axeEdge);
      ud.weapon = axeG;
    } else {
      var pikeG = new THREE.Group(); pikeG.position.y = -0.34; armR.el.add(pikeG);
      var pShaft = new THREE.Mesh(boxGeo(0.06, 2.0, 0.06), mat(0x5a4030, { rough: 0.85 })); pShaft.position.y = 0.4; pikeG.add(pShaft);
      var pTip = new THREE.Mesh(K.coneGeo(0.09, 0.42, 6), mat(0xd7e4ff, { metal: 0.85, rough: 0.2 })); pTip.position.y = 1.58; pikeG.add(pTip);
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

  function makeShurikenMesh(color) {
    var g = new THREE.Group();
    var cm = new THREE.MeshBasicMaterial({ color: 0xd7e4ff });
    var core = new THREE.Mesh(K.cylGeo(0.13, 0.13, 0.07, 8), cm);
    core.rotation.x = Math.PI / 2; g.add(core);
    var bladeM = mat(color || 0xa9c8f0, { metal: 0.8, rough: 0.3, emissive: color === 0x7df3ff ? 0x2a8ab0 : 0x552222, emi: 0.6 });
    for (var i = 0; i < 4; i++) {
      var bl = new THREE.Mesh(boxGeo(0.62, 0.13, 0.045), bladeM);
      bl.rotation.z = i * Math.PI / 4 * 2;
      g.add(bl);
    }
    var glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: K.glowTexture(color === 0x7df3ff ? 'rgba(125,243,255,.95)' : 'rgba(255,170,120,.9)'),
      color: color || 0xffc0a0, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    glow.scale.set(1.3, 1.3, 1);
    g.add(glow);
    return g;
  }

  /* ── 게임 등록 ───────────────────────────────── */
  Arcade.register({
    id: 'action',
    title: '동구 닌자 액션',
    emoji: '⚔️',
    theme: 'action',
    tags: ['액션', '보스전'],
    desc: '밤하늘 큰 달 아래 성곽과 대나무숲을 달리는 완전 횡스크롤 액션! 2단 점프·슬라이드·표창 던지기, 그리고 베기로 적 표창을 튕겨내는 패링으로 보스를 쓰러뜨리세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    guide:
      '<h2>게임 방법</h2>' +
      '<ul>' +
        '<li><strong>◀ ▶</strong> 달리기, <strong>⬆ 점프</strong>는 공중에서 한 번 더 눌러 <strong>2단 점프</strong>! 발판 위 보석을 모으세요.</li>' +
        '<li><strong>⚔ 베기(Z)</strong>로 앞의 적을 벱니다. 검기가 지나가는 순간이 판정!</li>' +
        '<li><strong>🌀 표창(E / F / Shift 또는 표창 버튼)</strong>을 던져 멀리 있는 적과 날아오는 표창을 맞힐 수 있어요.</li>' +
        '<li><strong>패링</strong>: 적이 던진 표창이 날아올 때 <strong>베기 타이밍</strong>에 맞히면 표창이 <strong>튕겨 나가</strong> 적에게 되돌아가며 점수(+150)를 줍니다!</li>' +
        '<li><strong>↓ 슬라이드</strong>로 몸을 낮춰 창과 표창을 피하고 빠르게 빠져나가요.</li>' +
        '<li>스테이지 끝 <strong>보스전</strong>: 돌진·내려찍기 충격파(점프로 회피)·표창 3연발(패링 추천!)을 피하며 베어 쓰러뜨리면 <strong>STAGE CLEAR</strong>!</li>' +
        '<li>체력은 하트 3개. 적·표창·구덩이에 닿으면 줄고 0이 되면 게임 오버. PC: <span class="kbd">←→</span> 이동 · <span class="kbd">↑</span>/<span class="kbd">Space</span> 점프 · <span class="kbd">Z</span> 베기 · <span class="kbd">E</span> 표창 · <span class="kbd">↓</span> 슬라이드.</li>' +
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
                '<button class="pad-btn ac-act" type="button" data-k="slide">↓ 슬라이드</button>' +
                '<button class="pad-btn ac-act throw" type="button" data-k="throw">🌀 표창</button>' +
                '<button class="pad-btn ac-act atk" type="button" data-k="attack">⚔ 베기</button>' +
                '<button class="pad-btn ac-act jmp" type="button" data-k="jump">⬆ 점프</button>' +
              '</div>' +
            '</div>' +
            '<p class="ac-hint">PC: <span class="kbd">←</span><span class="kbd">→</span> 이동 · <span class="kbd">↑</span>/<span class="kbd">Space</span> 점프(2단) · <span class="kbd">Z</span> 베기 · <span class="kbd">E</span>/<span class="kbd">F</span>/<span class="kbd">Shift</span> 표창 · <span class="kbd">↓</span> 슬라이드 · 표창은 베기로 패링!</p>' +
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

      // 베기 검기 이펙트
      var slashMesh = new THREE.Mesh(
        K.geo('acSlash', function () { return new THREE.RingGeometry(0.7, 1.9, 20, 1, -1.15, 2.3); }),
        new THREE.MeshBasicMaterial({ color: 0xbff6ff, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      slashMesh.visible = false;
      scene.add(slashMesh);
      var slash2 = new THREE.Mesh(
        K.geo('acSlash2', function () { return new THREE.RingGeometry(0.55, 1.35, 18, 1, -1.0, 2.0); }),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      slash2.visible = false;
      scene.add(slash2);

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

        // ── 발판 (뜰/나무 발판) ──
        var nPlat = 5 + Math.floor(stage / 2);
        for (var pi = 0; pi < nPlat; pi++) {
          var px = 14 + pi * ((len - 26) / nPlat) + rnd() * 4;
          var py = 2.2 + (pi % 2) * 1.3 + Math.floor(rnd() * 2) * 0.5;
          var pw = 4.4 + rnd() * 1.8;
          var plat = new THREE.Mesh(K.boxGeo(pw, 0.34, 1.7), mat(0x5a3e2a, { rough: 0.88 }));
          plat.position.set(px, py, 0.2);
          G.add(plat);
          var pTop = new THREE.Mesh(K.boxGeo(pw, 0.08, 1.76), mat(theme.accent, { basic: true, opacity: 0.7 }));
          pTop.position.set(px, py + 0.2, 0.2);
          G.add(pTop);
          for (var leg = -1; leg <= 1; leg += 2) {
            var lpill = new THREE.Mesh(K.boxGeo(0.16, py, 0.16), mat(0x3a2a1c, { rough: 0.9 }));
            lpill.position.set(px + leg * (pw / 2 - 0.3), py / 2, 0.2);
            G.add(lpill);
          }
          platforms.push({ x: px, y: py + 0.24, w: pw });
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
          group: G, len: len, theme: theme, platforms: platforms, swayers: swayers, flames: flames, petals: petals,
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
      var shurikens = [];
      var gems = [];
      var shocks = [];
      var boss = null;

      function newState() {
        return {
          status: 'playing', time: 0, score: 0, stage: 1, lives: 3, invuln: 0,
          phase: 'run', hero: {
            x: 4, y: 0, vx: 0, vy: 0, facing: 1, onGround: true, jumps: 0, walk: 0,
            sliding: 0, attackT: 0, attackCd: 0, throwCd: 0, swingId: 0,
            landT: 0, hurtT: 0, spinT: 0, stepT: 0
          },
          clearT: 0, bossIntro: 0, banner: null, bannerT: 0,
          kills: 0, parries: 0, combo: 0, comboT: 0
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
        if (state.hero.attackT > ATTACK_T - ATTACK_ACTIVE && state.hero.attackT <= ATTACK_T) {
          tag.setAttribute('data-meshbox', 'atk');
        }
      }

      function clearDynamic() {
        for (var i = 0; i < enemies.length; i++) scene.remove(enemies[i].mesh);
        enemies.length = 0;
        for (var j = 0; j < shurikens.length; j++) scene.remove(shurikens[j].mesh);
        shurikens.length = 0;
        for (var k = 0; k < gems.length; k++) scene.remove(gems[k].mesh);
        gems.length = 0;
        for (var s = 0; s < shocks.length; s++) scene.remove(shocks[s].mesh);
        shocks.length = 0;
        if (boss) { scene.remove(boss.mesh); boss = null; }
        clearParts();
      }

      function spawnEnemy(kind, x, y) {
        var mesh = makeGrunt(kind);
        mesh.position.set(x, y || 0, 0);
        scene.add(mesh);
        var hp = kind === 'brute' ? 7 : kind === 'thrower' ? 3 : 3;
        hp += (state.stage - 1) * (kind === 'brute' ? 2 : 1);
        var e = {
          kind: kind, mesh: mesh, x: x, y: y || 0, facing: -1,
          hp: hp, maxHp: hp, speed: kind === 'brute' ? 1.5 : kind === 'thrower' ? 1.9 : 2.3,
          t: rand(0, 4), walk: rand(0, TAU), hitT: 0, atkCd: rand(0.6, 1.6), throwCd: 1.2 + rand(0, 1),
          dead: false, alerted: false, swingId: -1, slamCd: 0
        };
        enemies.push(e);
        return e;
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
      }

      function startStage(n) {
        state.stage = n;
        state.phase = 'run';
        state.clearT = 0;
        state.bossIntro = 0;
        state.invuln = 1.0;
        state.lives = Math.min(3, state.lives + (n > 1 ? 1 : 0));
        clearDynamic();
        buildWorld(n);
        var len = world.len;
        camLock = null;
        state.hero.x = 4; state.hero.y = 0; state.hero.vx = 0; state.hero.vy = 0;
        state.hero.facing = 1; state.hero.onGround = true; state.hero.jumps = 0;
        state.hero.sliding = 0; state.hero.attackT = 0; state.hero.attackCd = 0; state.hero.throwCd = 0;
        camX = clamp(state.hero.x, 8, len - 8);
        spawnStageEnemies(len);
        bossBar.hidden = true;
        banner('STAGE ' + n + ' · ' + world.theme.name, 'stage', 2.0);
        updateHud();
      }

      function spawnBoss() {
        var len = world.len;
        state.phase = 'boss';
        boss = {
          mesh: makeBoss(), x: len + 3, y: 0, hp: 32 + (state.stage - 1) * 14, maxHp: 32 + (state.stage - 1) * 14,
          t: 0, state: 'idle', stateT: 1.2, dir: -1, // faces left toward hero
          vx: 0, vy: 0, hitT: 0, swingId: -1, grounded: true, jumpT: 0, phase2: false,
          x0: len - 6, x1: len + 12
        };
        scene.add(boss.mesh);
        camLock = len + 2.5;
        bossBar.hidden = false;
        bossFill.style.width = '100%';
        banner('WARNING!! BOSS', 'boss', 2.0);
        popText('보스를 쓰러뜨려라!', '#ffb3a8', boss.x, 4);
      }

      /* ── 공격 · 패링 · 표창 ───────────────────── */
      function heroAttack() {
        var h = state.hero;
        if (state.status !== 'playing' || h.attackCd > 0) return;
        h.attackT = ATTACK_T;
        h.attackCd = 0.3;
        h.swingId += 1;
        h.sliding = 0;
        slashMesh.visible = true;
        slash2.visible = true;
        var cx = h.x + h.facing * 1.55;
        var cy = h.y + 1.55;
        slashMesh.position.set(cx, cy, 0.8);
        slash2.position.set(cx - h.facing * 0.15, cy, 0.82);
        slashMesh.scale.set(h.facing, 1, 1);
        slashMesh.rotation.z = h.facing > 0 ? 0.35 : Math.PI - 0.35;
        slash2.rotation.z = h.facing > 0 ? 0.35 : Math.PI - 0.35;
        slash2.scale.set(h.facing, 1, 1);
        slashMesh.material.opacity = 0.95;
        slash2.material.opacity = 0.9;
        hudTick();
      }
      function heroThrow() {
        var h = state.hero;
        if (state.status !== 'playing' || h.throwCd > 0) return;
        h.throwCd = 0.32;
        h.attackT = Math.min(h.attackT, 0.05); // 던지기 동작
        spawnShuriken('player', h.x + h.facing * 0.7, h.y + 1.35, h.facing * 18, 0);
        popText('표창!', '#9fefff', h.x + h.facing * 1.2, h.y + 2.0);
      }
      function spawnShuriken(owner, x, y, vx, vy) {
        var mesh = makeShurikenMesh(owner === 'player' ? 0x7df3ff : 0xff9a6a);
        mesh.position.set(x, y, 0.6);
        scene.add(mesh);
        shurikens.push({ owner: owner, mesh: mesh, x: x, y: y, vx: vx, vy: vy, life: 2.2, t: 0, deflected: false, hitIds: {} });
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
        s.mesh.children.forEach(function (c) { if (c.material && c.material.color) c.material.color.set(0x7df3ff); });
        if (s.mesh.children[0] && s.mesh.children[s.mesh.children.length - 1].material) {
          var glow = s.mesh.children[s.mesh.children.length - 1];
          if (glow.material) { glow.material.color.set(0x7df3ff); glow.material.opacity = 0.95; }
        }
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
        e.x += (e.x >= fromX ? 1 : -1) * 0.25;
        burst(e.x, e.y + 1.2, 0xfff2b0, 4, 4);
        if (e.hp <= 0) {
          e.dead = true;
          state.kills += 1;
          state.combo += 1;
          state.comboT = 2.5;
          var sc = (e.kind === 'brute' ? 260 : e.kind === 'thrower' ? 190 : 110) * (1 + Math.min(1, Math.floor(state.combo / 4) * 0.25));
          state.score += Math.round(sc);
          popText('+' + Math.round(sc), '#ffe27a', e.x, e.y + 1.8);
          burst(e.x, e.y + 1.2, 0xffc83d, 12, 7);
          burst(e.x, e.y + 1.0, 0xffffff, 6, 5);
          dropGem(e.x, e.y);
          if (Math.random() < 0.25) dropGem(e.x + 0.5, e.y);
          camShake = Math.max(camShake, 0.25);
        }
      }
      function dropGem(x, y) {
        var mesh = new THREE.Mesh(K.geo('acGem', function () { return new THREE.OctahedronGeometry(0.26, 0); }),
          mat(0xffe27a, { basic: true }));
        mesh.position.set(x, y + 1.0, 0.4);
        scene.add(mesh);
        gems.push({ mesh: mesh, x: x, y: y + 1.0, vy: 3.5, vx: rand(-1.5, 1.5), t: 0, life: 9 });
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
      function jump() {
        var h = state.hero;
        if (state.status !== 'playing' || state.phase === 'clear') return;
        if (h.onGround) {
          h.vy = 11.4; h.onGround = false; h.jumps = 1; h.sliding = 0;
        } else if (h.jumps < 2) {
          h.vy = 10.6; h.jumps = 2;
          h.spinT = 0.4;
          burst(h.x, h.y + 0.5, 0xbff6ff, 6, 4);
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
        if (c === 'KeyE' || c === 'KeyF' || c === 'KeyX' || c === 'ShiftLeft' || c === 'ShiftRight') { if (!e.repeat) heroThrow(); e.preventDefault(); return; }
        if (c === 'ArrowLeft' || c === 'KeyA') { keys.left = true; e.preventDefault(); }
        else if (c === 'ArrowRight' || c === 'KeyD') { keys.right = true; e.preventDefault(); }
        else if (c === 'ArrowUp' || c === 'KeyW' || c === 'Space') { if (!e.repeat) jump(); e.preventDefault(); }
        else if (c === 'ArrowDown' || c === 'KeyS') { if (!e.repeat) slide(); e.preventDefault(); }
      }
      function onKeyUp(e) {
        var c = e.code;
        if (c === 'ArrowLeft' || c === 'KeyA') keys.left = false;
        else if (c === 'ArrowRight' || c === 'KeyD') keys.right = false;
      }
      window.addEventListener('keydown', onKeyDown, { signal: ac.signal });
      window.addEventListener('keyup', onKeyUp, { signal: ac.signal });
      window.addEventListener('blur', function () { keys.left = keys.right = false; }, { signal: ac.signal });

      root.querySelectorAll('.ac-move, .ac-act').forEach(function (btn) {
        var k = btn.getAttribute('data-k');
        if (k === 'left' || k === 'right') {
          btn.addEventListener('pointerdown', function (e) { e.preventDefault(); keys[k] = true; }, { signal: ac.signal });
          var off = function () { keys[k] = false; };
          btn.addEventListener('pointerup', off, { signal: ac.signal });
          btn.addEventListener('pointerleave', off, { signal: ac.signal });
          btn.addEventListener('pointercancel', off, { signal: ac.signal });
        } else if (k === 'jump') {
          btn.addEventListener('pointerdown', function (e) { e.preventDefault(); jump(); }, { signal: ac.signal });
        } else if (k === 'attack') {
          btn.addEventListener('pointerdown', function (e) { e.preventDefault(); heroAttack(); }, { signal: ac.signal });
        } else if (k === 'throw') {
          btn.addEventListener('pointerdown', function (e) { e.preventDefault(); heroThrow(); }, { signal: ac.signal });
        } else if (k === 'slide') {
          btn.addEventListener('pointerdown', function (e) { e.preventDefault(); slide(); }, { signal: ac.signal });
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
        if (h.hurtT > 0) h.hurtT -= dt;
        if (h.spinT > 0) h.spinT -= dt;

        // 수평 이동 (벽/맵 밖 제한)
        h.x += h.vx * dt;
        if (h.x < minX) { h.x = minX; h.vx = 0; }
        if (h.x > maxX) { h.x = maxX; h.vx = 0; }

        // 점프 · 중력 · 발판 착지
        var prevY = h.y;
        h.vy -= 32 * dt;
        h.y += h.vy * dt;
        var landed = false;
        if (h.vy <= 0) {
          // 발판 위
          for (var i = 0; i < world.platforms.length; i++) {
            var p = world.platforms[i];
            if (Math.abs(h.x - p.x) <= p.w / 2 + 0.25 && prevY >= p.y - 0.05 && h.y <= p.y) {
              h.y = p.y; h.vy = 0; landed = true; break;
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
        if (h.attackT <= ATTACK_T - ATTACK_ACTIVE || h.attackT > ATTACK_T) return;
        for (var i = 0; i < enemies.length; i++) {
          var e = enemies[i];
          if (e.dead || e.swingId === h.swingId) continue;
          var dx = (e.x - h.x) * h.facing;
          if (dx < -0.4 || dx > 3.1) continue;
          if (Math.abs((e.y + 1.1) - (h.y + 1.25)) > 1.9) continue;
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
      }

      function updateEnemies(dt) {
        var h = state.hero;
        for (var i = enemies.length - 1; i >= 0; i--) {
          var e = enemies[i];
          if (e.dead) { scene.remove(e.mesh); enemies.splice(i, 1); continue; }
          e.t += dt;
          if (e.hitT > 0) e.hitT -= dt;
          var dx = h.x - e.x;
          var adx = Math.abs(dx);
          // 근처에 오면 활성화
          if (!e.alerted && adx < 15 && state.phase === 'run') e.alerted = true;
          if (!e.alerted) continue;
          if (adx > 24) { e.alerted = false; continue; }

          e.facing = dx >= 0 ? 1 : -1;
          if (e.kind === 'thrower') {
            // 일정 거리 유지하며 표창 던지기
            if (adx < 6) e.x -= Math.sign(dx) * e.speed * dt;
            else if (adx > 11) e.x += Math.sign(dx) * e.speed * dt;
            e.walk += dt * 6;
            e.throwCd -= dt;
            if (e.throwCd <= 0 && adx < 15 && Math.abs(h.y - e.y) < 4.5) {
              e.throwCd = Math.max(1.15, 1.9 - state.stage * 0.1) + rand(0, 0.4);
              var sx = e.x + e.facing * 0.5, sy = e.y + 1.25;
              var tx = h.x, ty = h.y + 1.1;
              var ddx = tx - sx, ddy = ty - sy;
              var dl = Math.sqrt(ddx * ddx + ddy * ddy) || 1;
              var sp = 8.2 + state.stage * 0.35;
              spawnShuriken('enemy', sx, sy, ddx / dl * sp, ddy / dl * sp);
            }
          } else if (e.kind === 'brute') {
            if (adx > 1.5) e.x += e.facing * e.speed * dt;
            e.walk += dt * 5;
            e.slamCd -= dt;
            if (adx < 2.6 && e.slamCd <= 0 && Math.abs(h.y - e.y) < 1.5) {
              e.slamCd = 1.8;
              var sw = new THREE.Mesh(K.geo('acBossSlam', function () { return new THREE.TorusGeometry(1, 0.1, 6, 26); }),
                new THREE.MeshBasicMaterial({ color: 0xff8a5a, transparent: true, opacity: 0.85 }));
              sw.rotation.x = -Math.PI / 2;
              sw.position.set(e.x + e.facing * 0.8, 0.25, 0.3);
              scene.add(sw);
              shocks.push({ mesh: sw, x: e.x + e.facing * 0.8, dir: e.facing, speed: 9, r: 0.6, t: 0, life: 1.2, enemy: true });
            }
          } else {
            if (adx > 1.25) e.x += e.facing * e.speed * dt;
            e.walk += dt * 9;
          }
          e.x = clamp(e.x, 1, world.len + 12);
          if (Math.abs(e.x - h.x) < 0.95 && Math.abs((e.y + 1.1) - (h.y + 1.0)) < 1.5 && h.sliding <= 0.1) hurtHero(e.x);
        }
      }

      function updateBoss(dt) {
        if (!boss || boss.dead || boss.hp <= 0) return;
        var b = boss;
        var h = state.hero;
        var len = world.len;
        b.t += dt;
        if (b.hitT > 0) b.hitT -= dt;
        if (!b.phase2 && b.hp / b.maxHp < 0.5) {
          b.phase2 = true;
          banner('BOSS 격노!!', 'boss', 1.4);
          camShake = 0.8;
          burst(b.x, b.y + 2.5, 0xff6a4a, 20, 9);
        }
        var spdMul = b.phase2 ? 1.35 : 1;
        var dx = h.x - b.x, adx = Math.abs(dx);
        b.dir = dx >= 0 ? 1 : -1;

        if (b.state === 'dash') {
          b.stateT -= dt;
          b.x += b.vx * dt;
          if (b.x < b.x0) { b.x = b.x0; b.vx = 0; b.stateT = 0; }
          if (b.x > b.x1) { b.x = b.x1; b.vx = 0; b.stateT = 0; }
          if (b.stateT <= 0) { b.state = 'idle'; b.stateT = 0.9 / spdMul; }
          if (Math.abs(b.x - h.x) < 1.9 && Math.abs(h.y - b.y) < 2.4) hurtHero(b.x);
        } else if (b.state === 'jump') {
          b.vy -= 30 * dt;
          b.y += b.vy * dt;
          b.x += b.vx * dt;
          if (b.y <= 0) {
            b.y = 0; b.grounded = true;
            // 착지 충격파 2방향
            camShake = 0.9;
            burst(b.x, 0.6, 0xffc83d, 18, 10);
            [-1, 1].forEach(function (dir) {
              var sw = new THREE.Mesh(K.geo('acBossSlam', function () { return new THREE.TorusGeometry(1, 0.1, 6, 26); }),
                new THREE.MeshBasicMaterial({ color: 0xffb15a, transparent: true, opacity: 0.9 }));
              sw.rotation.x = -Math.PI / 2;
              sw.position.set(b.x, 0.3, 0.3);
              scene.add(sw);
              shocks.push({ mesh: sw, x: b.x, dir: dir, speed: 12, r: 0.8, t: 0, life: 2.2, enemy: true });
            });
            b.state = 'idle'; b.stateT = 1.15 / spdMul;
          }
          if (Math.abs(b.x - h.x) < 1.8 && Math.abs(b.y - h.y) < 2.6) hurtHero(b.x);
        } else {
          // idle: 천천히 다가가며 다음 패턴 선택
          var targetX = clamp(h.x - b.dir * 4.2, b.x0 + 1, b.x1 - 1);
          if (Math.abs(b.x - targetX) > 0.4) b.x += Math.sign(targetX - b.x) * (2.0 * spdMul) * dt;
          if (adx < 2.4 && Math.abs(h.y - b.y) < 2.2) hurtHero(b.x);
          b.stateT -= dt;
          if (b.stateT <= 0) {
            var roll = Math.random();
            if (roll < 0.32) {
              // 돌진
              b.state = 'dash';
              b.stateT = 0.85;
              b.vx = b.dir * (15 + state.stage * 1.2) * spdMul;
              popText('돌진!', '#ffb3a8', b.x, b.y + 4.5);
            } else if (roll < 0.62) {
              // 점프 내려찍기
              b.state = 'jump';
              b.vy = 13.5;
              b.vx = clamp((h.x - b.x) * 1.1, -10, 10);
              b.grounded = false;
              popText('내려찍기!', '#ffb3a8', b.x, b.y + 4.5);
            } else {
              // 표창 3연발 (패링 가능!)
              var n = b.phase2 ? 5 : 3;
              for (var i = 0; i < n; i++) {
                var ang = Math.atan2((h.y + 1.2) - (b.y + 2.6), h.x - b.x) + (i - (n - 1) / 2) * 0.16;
                var sx = b.x + b.dir * 1.0, sy = b.y + 2.6;
                spawnShuriken('enemy', sx, sy, Math.cos(ang) * 9.5, Math.sin(ang) * 9.5);
              }
              popText('표창! 베기로 튕겨내자', '#9fefff', b.x, b.y + 4.5);
              b.stateT = 1.5 / spdMul;
            }
          }
        }
        // 보스 체력에 따른 패턴 간격 단축
        b.mesh.position.set(b.x, b.y, 0);
        b.mesh.rotation.y = b.dir > 0 ? 0 : Math.PI;
        b.mesh.userData.armR.rotation.x = Math.sin(b.t * 2.4) * 0.25 - (b.state === 'jump' ? 1.4 : 0);
        b.mesh.userData.armL.rotation.x = -Math.sin(b.t * 2.4) * 0.25;
        b.mesh.userData.cape.rotation.z = Math.sin(b.t * 3) * 0.08 + (b.state === 'dash' ? -0.35 : 0);
        if (b.hitT > 0) {
          b.mesh.userData.body.material = mat(0xffffff, { rough: 0.5 });
        } else {
          b.mesh.userData.body.material = mat(0x8c1c2c, { rough: 0.58 });
        }
      }

      function updateShurikens(dt) {
        var h = state.hero;
        var slashActive = h.attackT > ATTACK_T - ATTACK_ACTIVE && h.attackT <= ATTACK_T;
        for (var i = shurikens.length - 1; i >= 0; i--) {
          var s = shurikens[i];
          s.t += dt; s.life -= dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.mesh.position.set(s.x, s.y, 0.6);
          s.mesh.rotation.z += dt * 22;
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
            for (var e = 0; e < enemies.length; e++) {
              var en = enemies[e];
              if (en.dead || s.hitIds['e' + e] !== undefined) continue;
              if (Math.abs(en.x - s.x) < 0.75 && s.y > en.y && s.y < en.y + 2.2) {
                s.hitIds['e' + e] = 1;
                damageEnemy(en, s.deflected ? 3 : 1.6, s.deflected ? s.x - (s.vx > 0 ? 1 : -1) : h.x);
                if (!s.deflected) kill = true;
                break;
              }
            }
            if (!kill && boss && boss.hp > 0 && !s.hitIds.boss) {
              if (Math.abs(boss.x - s.x) < 1.3 && s.y > boss.y && s.y < boss.y + 4.6) {
                s.hitIds.boss = 1;
                damageBoss(s.deflected ? 3 : 1.6);
                popText('명중!', '#ffe27a', s.x, s.y + 0.6);
                if (!s.deflected) kill = true;
              }
            }
            // 날아오는 적 표창과 충돌 (플레이어 표창만)
            if (!s.deflected && !kill) {
              for (var j = 0; j < shurikens.length; j++) {
                var o = shurikens[j];
                if (o === s || o.owner !== 'enemy') continue;
                if (Math.abs(o.x - s.x) < 0.7 && Math.abs(o.y - s.y) < 0.7) {
                  burst(o.x, o.y, 0xffe27a, 8, 5);
                  popText('표창 요격!', '#ffe27a', o.x, o.y + 0.5);
                  state.score += 50;
                  scene.remove(o.mesh); shurikens.splice(j, 1);
                  kill = true;
                  break;
                }
              }
            }
          }
          if (kill || s.life <= 0 || s.x < -30 || s.x > world.len + 40 || s.y < -4 || s.y > 26) {
            if (kill && s.owner === 'enemy') burst(s.x, s.y, 0xffb0a0, 4, 4);
            scene.remove(s.mesh); shurikens.splice(i, 1);
          }
        }
      }
      function updateShocks(dt) {
        var h = state.hero;
        for (var i = shocks.length - 1; i >= 0; i--) {
          var s = shocks[i];
          s.t += dt;
          s.x += s.dir * s.speed * dt;
          s.r += dt * 2.2;
          s.mesh.position.x = s.x;
          s.mesh.scale.set(s.r, s.r, 1);
          s.mesh.material.opacity = Math.max(0, 0.9 - s.t * 0.55);
          // 점프로 피할 수 있음 (h.y > 0.9)
          if (Math.abs(s.x - h.x) < 0.8 && h.y < 0.9) hurtHero(s.x);
          if (s.t > s.life || s.x < -10 || s.x > world.len + 30) {
            scene.remove(s.mesh); shocks.splice(i, 1);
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

      /* ── 영웅 포즈/애니메이션 ────────────────── */
      function poseHero(dt) {
        var h = state.hero;
        var U = hero;
        heroMesh.position.set(h.x, h.y, 0);
        heroMesh.rotation.y = h.facing > 0 ? 0 : Math.PI;

        var runAmp = clamp(Math.abs(h.vx) / 7.6, 0, 1);
        var ph = h.walk;
        var sw = Math.sin(ph);
        // 다리
        if (h.sliding > 0) {
          U.legL.hp.rotation.x = -1.15; U.legR.hp.rotation.x = -0.85;
          U.legL.kn.rotation.x = 0.25; U.legR.kn.rotation.x = 0.15;
          U.hips.position.y = 0.62; U.hips.rotation.x = -1.05;
        } else if (!h.onGround) {
          if (h.vy > 0) {
            U.legL.hp.rotation.x = -0.7; U.legR.hp.rotation.x = 0.45;
            U.legL.kn.rotation.x = 0.9; U.legR.kn.rotation.x = 0.3;
          } else {
            U.legL.hp.rotation.x = -0.3; U.legR.hp.rotation.x = 0.25;
            U.legL.kn.rotation.x = 0.5; U.legR.kn.rotation.x = 0.35;
          }
          U.hips.position.y = 0.98; U.hips.rotation.x = 0;
        } else {
          U.hips.position.y = 0.98 + Math.abs(Math.cos(ph)) * 0.05 * runAmp;
          U.hips.rotation.x = lerp(U.hips.rotation.x, runAmp * 0.16, 0.3);
          U.legL.hp.rotation.x = sw * 0.85 * runAmp;
          U.legR.hp.rotation.x = -sw * 0.85 * runAmp;
          U.legL.kn.rotation.x = Math.max(0, -sw) * 1.1 * runAmp + 0.06;
          U.legR.kn.rotation.x = Math.max(0, sw) * 1.1 * runAmp + 0.06;
        }
        if (h.spinT > 0) {
          heroMesh.rotation.z = -(1 - h.spinT / 0.4) * TAU * (h.facing > 0 ? 1 : -1);
        } else {
          heroMesh.rotation.z = 0;
        }
        // 목도리·머리띠 펄럭임
        var wind = 0.25 + runAmp * 0.5 + (h.vy < -4 ? 0.4 : 0);
        U.scarf.rotation.z = Math.sin(state.time * 9) * 0.12 * wind + (h.sliding > 0 ? 0.45 : 0) - 0.12;
        U.scarf.rotation.x = Math.sin(state.time * 7) * 0.1;
        U.ribbon.rotation.z = Math.sin(state.time * 11 + 1) * 0.18 * (0.5 + wind);
        U.ribbon.rotation.y = Math.sin(state.time * 8) * 0.2;

        // 팔 · 검
        var atk = h.attackT > 0 ? (1 - h.attackT / ATTACK_T) : -1; // 0→1 진행
        if (atk >= 0) {
          // 내려베기: 어깨를 뒤→앞으로 크게 휘두름
          var sw2 = atk < 0.45 ? lerp(-2.4, 1.35, atk / 0.45) : lerp(1.35, 0.4, (atk - 0.45) / 0.55);
          U.armR.sh.rotation.x = sw2;
          U.armR.el.rotation.x = -0.35;
          U.armL.sh.rotation.x = 0.5;
          U.sword.rotation.z = -0.2;
        } else if (h.throwCd > 0.16) {
          // 표창 던지기: 왼팔 스냅
          U.armL.sh.rotation.x = lerp(-0.4, 1.7, clamp(1 - h.throwCd / 0.32, 0, 1));
          U.armL.el.rotation.x = -0.2;
          U.armR.sh.rotation.x = -0.5; U.armR.el.rotation.x = -0.1;
          U.sword.rotation.z = 0.25;
        } else if (h.sliding > 0) {
          U.armL.sh.rotation.x = -0.3; U.armR.sh.rotation.x = -1.2;
          U.armR.el.rotation.x = -0.4; U.sword.rotation.z = 0.9;
        } else if (!h.onGround) {
          U.armL.sh.rotation.x = -1.1; U.armL.el.rotation.x = -0.5;
          U.armR.sh.rotation.x = 1.0; U.armR.el.rotation.x = -0.4;
          U.sword.rotation.z = 0.35;
        } else {
          U.armL.sh.rotation.x = -sw * 0.7 * runAmp + 0.08;
          U.armL.el.rotation.x = -0.45 - runAmp * 0.25;
          U.armR.sh.rotation.x = sw * 0.5 * runAmp - 0.15;
          U.armR.el.rotation.x = -0.55 - runAmp * 0.2;
          U.sword.rotation.z = 0.3 + runAmp * 0.25 + Math.sin(ph * 2) * 0.05;
        }
        U.star.rotation.z += dt * (h.throwCd > 0.16 ? 30 : 2);
        // 그림자 (점프 시 작아짐)
        var shScale = clamp(1 - h.y * 0.12, 0.4, 1);
        U.shadow.scale.set(0.55 * shScale, 1, 0.28 * shScale);
        U.shadow.position.y = -h.y + 0.02;

        // 깜빡임 (무적)
        heroMesh.visible = !(state.invuln > 0 && Math.floor(state.time * 14) % 2 === 0);
      }

      function updateHeroHud(dt) {
        // 베기 이펙트 페이드
        var h = state.hero;
        if (slashMesh.visible) {
          var prog = h.attackT > 0 ? 1 - h.attackT / ATTACK_T : 1;
          slashMesh.material.opacity = Math.max(0, 0.95 * (1 - prog * 1.25));
          slash2.material.opacity = Math.max(0, 0.9 * (1 - prog * 1.5));
          slashMesh.scale.set(h.facing * (0.7 + prog * 0.65), 0.7 + prog * 0.65, 1);
          slash2.scale.set(h.facing * (0.7 + prog * 0.55), 0.7 + prog * 0.55, 1);
          if (h.attackT <= 0 || prog >= 0.85) { slashMesh.visible = false; slash2.visible = false; }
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
        if (st.comboT > 0) { st.comboT -= dt; if (st.comboT <= 0) st.combo = 0; }
        updateHero(dt);
        updateSlashHits();
        updateEnemies(dt);
        updateBoss(dt);
        updateShurikens(dt);
        updateShocks(dt);
        updateGems(dt);
        updateParts(dt);
        updateHeroHud(dt);
        updateBg(dt);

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
