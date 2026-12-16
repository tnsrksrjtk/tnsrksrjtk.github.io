/* 동구 아케이드 — 게임 11: 동구 블레이드 서바이벌
   몸 주위를 끝없이 도는 회전 칼날로 몰려오는 몬스터를 베는 서바이벌 (Three.js r147 + js/kit3d.js)
   · index.html / js/app.js / css/style.css 를 건드리지 않도록 스타일은 이 모듈이 직접 주입한다. */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var THREE = window.THREE;
  var K = window.Kit3D;

  var BEST_KEY = 'best_blade';
  var BEST_SCORE_KEY = 'best_blade_score';
  var MAX_BLADES = 12;
  var WAVES_PER_STAGE = 3;
  var ARENA_R = 14.5;
  var ENEMY_CAP = 20;
  var TAU = Math.PI * 2;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function lerpAng(a, b, t) {
    var d = ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI;
    return a + d * t;
  }
  function d2(ax, az, bx, bz) { var dx = ax - bx, dz = az - bz; return dx * dx + dz * dz; }

  /* ── 밸런스 ─────────────────────────────────── */
  var TUNE = {
    playerSpeed: 7.4,
    heroR: 0.66,
    bladeBaseR: 2.6,
    bladeGrowR: 0.15,
    bladeBaseSpeed: 3.0,
    bladeDmg: 2.6,
    bladeCd: 0.4,
    expBase: 6
  };

  var ENEMY = {
    slime: { hp: 3.4, spd: 3.0, r: 0.85, h: 0.7, score: 12, exp: 1, fx: 0x5fe08f, name: '슬라임' },
    goblin: { hp: 5.0, spd: 4.1, r: 0.8, h: 0.95, score: 18, exp: 1, fx: 0x9ad86a, name: '고블린' },
    spike: { hp: 6.2, spd: 3.3, r: 0.95, h: 0.8, score: 28, exp: 2, breaks: true, fx: 0xff6f86, name: '가시 슬라임' },
    shield: { hp: 12, spd: 2.5, r: 1.05, h: 1.15, score: 40, exp: 3, breaks: true, armor: 0.5, fx: 0xa9c0f0, name: '방패병' },
    saw: { hp: 18, spd: 3.6, r: 1.15, h: 1.0, score: 65, exp: 4, breaks: true, armor: 0.6, fx: 0xffb020, name: '회전톱날' }
  };

  /* ── 모듈 자체 스타일 (style.css 미수정) ──────── */
  var CSS = [
    '.bl-root{position:relative;width:100%;display:flex;flex-direction:column;gap:10px}',
    '.bl-stage-wrap{position:relative;width:100%;overflow:hidden;border-radius:16px;background:#0a1224;',
    'border:2px solid #2c3b68;box-shadow:inset 0 0 0 1px rgba(34,227,255,.14),0 16px 34px rgba(0,0,0,.5);',
    'touch-action:none;-webkit-user-select:none;user-select:none}',
    '.bl-canvas{display:block;width:100%;height:100%;touch-action:none}',
    '.bl-top{position:absolute;top:8px;left:8px;right:8px;display:flex;align-items:flex-start;',
    'justify-content:space-between;gap:8px;pointer-events:none;z-index:3}',
    '.bl-bladebox{display:flex;align-items:center;gap:8px;padding:5px 11px;border-radius:14px;',
    'background:linear-gradient(180deg,rgba(12,32,62,.86),rgba(8,16,34,.74));',
    'border:1px solid rgba(125,243,255,.45);box-shadow:0 0 18px rgba(34,200,255,.25)}',
    '.bl-bladebox .em{font-size:18px;line-height:1}',
    '.bl-bladebox .n{font-family:var(--mono,monospace);font-weight:900;font-size:26px;line-height:1;',
    'color:#a8f7ff;text-shadow:0 0 14px rgba(90,230,255,.85);font-variant-numeric:tabular-nums}',
    '.bl-bladebox .u{display:block;font-family:var(--mono,monospace);font-size:9px;font-weight:800;',
    'letter-spacing:.14em;color:#8fb4d8;line-height:1.2}',
    '.bl-exp{width:46px;height:5px;margin-left:2px;border-radius:3px;background:rgba(255,255,255,.16);overflow:hidden}',
    '.bl-exp i{display:block;height:100%;width:0;background:linear-gradient(90deg,#5ff0ff,#ff7bf0);transition:width .16s ease}',
    '.bl-right{display:flex;flex-direction:column;align-items:flex-end;gap:5px}',
    '.bl-combo{font-family:var(--mono,monospace);font-size:15px;font-weight:900;color:#ffe27a;opacity:.42;',
    'text-shadow:0 0 10px rgba(255,200,61,.6);transition:opacity .2s}',
    '.bl-combo.on{opacity:1;animation:blPop .3s ease}',
    '.bl-kills{font-size:11.5px;font-weight:800;color:#dbe6ff;background:rgba(8,16,34,.66);',
    'border:1px solid rgba(255,255,255,.16);padding:3px 9px;border-radius:999px}',
    '.bl-boss{position:absolute;left:10px;right:10px;bottom:9px;z-index:3;display:flex;align-items:center;gap:8px;',
    'padding:5px 10px;border-radius:11px;background:rgba(8,12,26,.74);border:1px solid rgba(255,120,90,.5);pointer-events:none}',
    '.bl-boss[hidden]{display:none}',
    '.bl-boss .lbl{font-family:var(--mono,monospace);font-size:10px;font-weight:900;letter-spacing:.12em;color:#ff9c8a}',
    '.bl-boss .track{flex:1;height:9px;border-radius:5px;background:rgba(255,255,255,.14);overflow:hidden}',
    '.bl-boss .track i{display:block;height:100%;width:100%;background:linear-gradient(90deg,#ff4d5d,#ffb020);transition:width .12s linear}',
    '.bl-banner{position:absolute;left:50%;top:13%;transform:translate(-50%,-50%) scale(.86);opacity:0;z-index:4;',
    'pointer-events:none;text-align:center;font-weight:900;font-size:24px;letter-spacing:-.02em;color:#fff;',
    'padding:5px 16px;border-radius:999px;background:rgba(8,14,30,.5);border:1px solid rgba(125,243,255,.3);',
    'text-shadow:0 0 18px rgba(60,220,255,.9),0 3px 0 rgba(0,0,0,.4);transition:opacity .2s ease,transform .2s ease}',
    '.bl-banner.show{opacity:1;transform:translate(-50%,-50%) scale(1)}',
    '.bl-banner.boss{color:#ffb3a8;text-shadow:0 0 20px rgba(255,80,60,.9),0 4px 0 rgba(0,0,0,.4)}',
    '.bl-banner.clear{color:#ffe27a;text-shadow:0 0 22px rgba(255,200,61,.95),0 4px 0 rgba(0,0,0,.4)}',
    '.bl-pops{position:absolute;inset:0;pointer-events:none;z-index:4;overflow:hidden}',
    '.bl-pop{position:absolute;transform:translate(-50%,-50%);font-weight:900;font-size:15px;',
    'font-family:var(--mono,monospace);text-shadow:0 2px 6px rgba(0,0,0,.6);animation:blFloat .8s ease-out forwards}',
    '.bl-stick{position:absolute;width:104px;height:104px;margin:-52px 0 0 -52px;border-radius:50%;z-index:5;',
    'border:2px solid rgba(150,235,255,.5);background:radial-gradient(circle,rgba(60,200,255,.16),rgba(10,20,40,.2));pointer-events:none}',
    '.bl-stick[hidden]{display:none}',
    '.bl-stick i{position:absolute;left:50%;top:50%;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;',
    'background:radial-gradient(circle at 35% 30%,#e6fdff,#3bb8ea);box-shadow:0 0 16px rgba(80,220,255,.8)}',
    '.bl-bar{width:100%;display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap}',
    '.bl-gauge{display:flex;align-items:center;gap:5px;background:linear-gradient(180deg,#182140 0%,#10172c 100%);',
    'border:1px solid var(--line-strong,#2c3b68);border-radius:10px;padding:6px 9px;',
    'font-family:var(--mono,monospace);font-size:12px;font-weight:800;color:#a9b5d6;box-shadow:0 3px 0 #070b16}',
    '.bl-gauge .lbl{color:#8fa0cc;font-size:9.5px;letter-spacing:.08em}',
    '.bl-gauge .v{color:#ffe27a;font-size:13px;text-shadow:0 0 8px rgba(255,200,61,.45)}',
    '.bl-hint{margin:0;font-size:12.5px;color:var(--muted,#8f9cba);text-align:center;line-height:1.7}',
    '.bl-stage-wrap .result-overlay{border-radius:16px}',
    '.bl-stage-wrap .result-overlay p.bl-stat{margin:0 0 14px;font-size:13px;color:#a9b5d6}',
    '@keyframes blPop{0%{transform:scale(1)}40%{transform:scale(1.28)}100%{transform:scale(1)}}',
    '@keyframes blFloat{0%{opacity:0;transform:translate(-50%,-50%) scale(.8)}25%{opacity:1}',
    '100%{opacity:0;transform:translate(-50%,-140%) scale(1.05)}}',
    '@media (max-width:520px){',
    '.bl-bladebox{padding:4px 9px}.bl-bladebox .n{font-size:22px}.bl-exp{width:38px}',
    '.bl-banner{font-size:21px}.bl-gauge{padding:5px 7px;font-size:11px}',
    '.bl-hint{font-size:11.5px}}',
    '@media (prefers-reduced-motion:reduce){.bl-combo.on{animation:none}}'
  ].join('');

  function ensureStyle() {
    if (typeof document === 'undefined' || document.getElementById('bl-style')) return;
    var s = document.createElement('style');
    s.id = 'bl-style';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  /* ── 공용 지오메트리 ─────────────────────────── */
  function shadowGeo() {
    return K.geo('blShadow', function () {
      var g = new THREE.CircleGeometry(1, 18);
      g.rotateX(-Math.PI / 2);
      return g;
    });
  }
  function shadowMaterial() {
    return K.mat(0x05070f, { basic: true, opacity: 0.3 });
  }
  function addShadow(group, radius) {
    var m = new THREE.Mesh(shadowGeo(), shadowMaterial());
    m.scale.set(radius, 1, radius);
    m.position.y = 0.035;
    group.add(m);
    return m;
  }

  /* ── 캐릭터 (동구 기사) ───────────────────────── */
  function buildHero() {
    var g = new THREE.Group();
    var skin = K.mat(0xf3c99b, { rough: 0.85 });
    var blue = K.mat(0x2f3f86, { rough: 0.55 });
    var navy = K.mat(0x1f2a5c, { rough: 0.6 });
    var steel = K.mat(0xcfe6ff, { metal: 0.75, rough: 0.28 });
    var gold = K.mat(0xffc83d, { metal: 0.55, rough: 0.35, emissive: 0x4a3300, emi: 0.4 });
    var red = K.mat(0xe8365d, { rough: 0.7 });

    addShadow(g, 0.72);

    var hips = new THREE.Group();
    hips.position.y = 0.9;
    g.add(hips);

    var torso = new THREE.Mesh(K.boxGeo(0.58, 0.6, 0.42), blue);
    torso.position.y = 0.3;
    hips.add(torso);
    var chest = new THREE.Mesh(K.boxGeo(0.62, 0.18, 0.46), gold);
    chest.position.y = 0.44;
    hips.add(chest);
    var belt = new THREE.Mesh(K.boxGeo(0.6, 0.1, 0.44), navy);
    belt.position.y = 0.02;
    hips.add(belt);

    // 머리 + 투구
    var headG = new THREE.Group();
    headG.position.y = 0.86;
    hips.add(headG);
    var face = new THREE.Mesh(K.sphereGeo(0.26, 14), skin);
    headG.add(face);
    var helm = new THREE.Mesh(K.sphereGeo(0.29, 14), steel);
    helm.scale.set(1, 0.52, 1);
    helm.position.y = 0.27;
    headG.add(helm);
    var helmRim = new THREE.Mesh(K.boxGeo(0.58, 0.07, 0.52), gold);
    helmRim.position.y = 0.16;
    headG.add(helmRim);
    var visor = new THREE.Mesh(K.boxGeo(0.34, 0.09, 0.1), navy);
    visor.position.set(0, 0.22, 0.23);
    headG.add(visor);
    var eyeL = new THREE.Mesh(K.boxGeo(0.07, 0.07, 0.05), K.mat(0x9ff6ff, { basic: true }));
    eyeL.position.set(-0.1, 0.04, 0.255);
    headG.add(eyeL);
    var eyeR = eyeL.clone();
    eyeR.position.x = 0.1;
    headG.add(eyeR);
    var plume = new THREE.Mesh(K.coneGeo(0.09, 0.34, 6), red);
    plume.position.set(0, 0.42, -0.03);
    headG.add(plume);

    // 팔
    function arm(side) {
      var sh = new THREE.Group();
      sh.position.set(0.36 * side, 0.52, 0);
      hips.add(sh);
      var up = new THREE.Mesh(K.boxGeo(0.18, 0.34, 0.18), blue);
      up.position.y = -0.17;
      sh.add(up);
      var lo = new THREE.Mesh(K.boxGeo(0.16, 0.3, 0.16), navy);
      lo.position.y = -0.44;
      sh.add(lo);
      var gl = new THREE.Mesh(K.sphereGeo(0.1, 8), skin);
      gl.position.y = -0.6;
      sh.add(gl);
      return sh;
    }
    var armL = arm(-1), armR = arm(1);

    // 다리
    function leg(side) {
      var hp = new THREE.Group();
      hp.position.set(0.16 * side, 0.0, 0);
      hips.add(hp);
      var th = new THREE.Mesh(K.boxGeo(0.2, 0.36, 0.2), navy);
      th.position.y = -0.18;
      hp.add(th);
      var sh2 = new THREE.Mesh(K.boxGeo(0.18, 0.34, 0.18), blue);
      sh2.position.y = -0.5;
      hp.add(sh2);
      var boot = new THREE.Mesh(K.boxGeo(0.22, 0.14, 0.3), gold);
      boot.position.set(0, -0.7, 0.04);
      hp.add(boot);
      return hp;
    }
    var legL = leg(-1), legR = leg(1);

    // 망토
    var cape = new THREE.Group();
    cape.position.set(0, 0.5, -0.22);
    hips.add(cape);
    var capeMesh = new THREE.Mesh(K.boxGeo(0.54, 0.72, 0.06), red);
    capeMesh.position.y = -0.34;
    cape.add(capeMesh);

    // 발밑 표시 링
    var mark = new THREE.Mesh(K.geo('blMark', function () {
      var t = new THREE.TorusGeometry(0.62, 0.045, 5, 26);
      t.rotateX(-Math.PI / 2);
      return t;
    }), new THREE.MeshBasicMaterial({ color: 0x7df3ff, transparent: true, opacity: 0.55 }));
    mark.position.y = 0.06;
    g.add(mark);

    g.userData = { hips: hips, head: headG, armL: armL, armR: armR, legL: legL, legR: legR, cape: cape, mark: mark };
    return g;
  }

  /* ── 칼날 ───────────────────────────────────── */
  function bladeSpriteMat() {
    if (!bladeSpriteMat._m) {
      bladeSpriteMat._m = new THREE.SpriteMaterial({
        map: K.glowTexture('rgba(130,240,255,.95)'), color: 0xa8f7ff,
        transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false
      });
    }
    return bladeSpriteMat._m;
  }
  function buildBlade() {
    var g = new THREE.Group();
    var steel = K.mat(0xdff9ff, { metal: 0.9, rough: 0.14, emissive: 0x2fa8d8, emi: 0.7 });
    var edge = K.mat(0x7df3ff, { basic: true });
    var hilt = K.mat(0xffcf5a, { metal: 0.6, rough: 0.35, emissive: 0x6b4400, emi: 0.5 });
    var body = new THREE.Mesh(K.boxGeo(0.16, 0.32, 1.0), steel);
    body.position.z = 0.58;
    g.add(body);
    var tip = new THREE.Mesh(K.coneGeo(0.14, 0.38, 4), steel);
    tip.rotation.x = Math.PI / 2;
    tip.position.z = 1.26;
    tip.scale.set(1, 1, 0.6);
    g.add(tip);
    var eg = new THREE.Mesh(K.boxGeo(0.05, 0.09, 1.06), edge);
    eg.position.set(0, 0.19, 0.58);
    g.add(eg);
    var eg2 = new THREE.Mesh(K.boxGeo(0.05, 0.09, 1.0), edge);
    eg2.position.set(0, -0.19, 0.56);
    g.add(eg2);
    var grip = new THREE.Mesh(K.boxGeo(0.13, 0.13, 0.34), hilt);
    grip.position.z = -0.08;
    g.add(grip);
    var guard = new THREE.Mesh(K.boxGeo(0.4, 0.09, 0.1), hilt);
    guard.position.z = 0.12;
    g.add(guard);
    var glow = new THREE.Sprite(bladeSpriteMat());
    glow.scale.set(1.5, 1.5, 1);
    glow.position.z = 0.55;
    g.add(glow);
    return g;
  }

  /* ── 몬스터 ─────────────────────────────────── */
  function buildEnemy(kind) {
    var g = new THREE.Group();
    var ud = {};
    if (kind === 'slime') {
      addShadow(g, 0.6);
      var body = new THREE.Mesh(K.sphereGeo(0.6, 14), K.mat(0x46dd7d, { rough: 0.32, emissive: 0x0f7a3c, emi: 0.45 }));
      body.scale.set(1, 0.85, 1);
      body.position.y = 0.56;
      g.add(body);
      var e1 = new THREE.Mesh(K.sphereGeo(0.085, 8), K.mat(0x0a1420, { basic: true }));
      e1.position.set(-0.19, 0.66, 0.48);
      g.add(e1);
      var e2 = e1.clone(); e2.position.x = 0.19; g.add(e2);
      var mouth = new THREE.Mesh(K.boxGeo(0.2, 0.05, 0.05), K.mat(0x0a1420, { basic: true }));
      mouth.position.set(0, 0.44, 0.53); g.add(mouth);
      ud.body = body;
    } else if (kind === 'goblin') {
      addShadow(g, 0.55);
      var tunic = new THREE.Mesh(K.boxGeo(0.46, 0.5, 0.34), K.mat(0x8a5a2b, { rough: 0.8 }));
      tunic.position.y = 0.55; g.add(tunic);
      var ghead = new THREE.Mesh(K.sphereGeo(0.25, 12), K.mat(0x8fd06a, { rough: 0.75 }));
      ghead.position.y = 0.98; g.add(ghead);
      var earL = new THREE.Mesh(K.coneGeo(0.1, 0.3, 5), K.mat(0x8fd06a, { rough: 0.75 }));
      earL.rotation.z = Math.PI / 2; earL.position.set(-0.32, 1.02, 0); g.add(earL);
      var earR = earL.clone(); earR.rotation.z = -Math.PI / 2; earR.position.x = 0.32; g.add(earR);
      var ge1 = new THREE.Mesh(K.sphereGeo(0.055, 8), K.mat(0x140c0c, { basic: true }));
      ge1.position.set(-0.09, 1.0, 0.22); g.add(ge1);
      var ge2 = ge1.clone(); ge2.position.x = 0.09; g.add(ge2);
      var club = new THREE.Mesh(K.cylGeo(0.06, 0.09, 0.62, 6), K.mat(0x6b4a2f, { rough: 0.9 }));
      club.position.set(0.3, 0.68, 0.06); club.rotation.z = 0.4; g.add(club);
      var legL = new THREE.Mesh(K.boxGeo(0.13, 0.32, 0.15), K.mat(0x6b4a2f, { rough: 0.9 }));
      legL.position.set(-0.13, 0.16, 0); g.add(legL);
      var legR = legL.clone(); legR.position.x = 0.13; g.add(legR);
      ud.legs = [legL, legR];
      ud.body = tunic;
    } else if (kind === 'spike') {
      addShadow(g, 0.68);
      var sb = new THREE.Mesh(K.sphereGeo(0.58, 14), K.mat(0xd8526b, { rough: 0.4, emissive: 0x5a1020, emi: 0.45 }));
      sb.scale.set(1, 0.9, 1);
      sb.position.y = 0.55; g.add(sb);
      for (var i = 0; i < 8; i++) {
        var a = (i / 8) * TAU;
        var sp = new THREE.Mesh(K.coneGeo(0.11, 0.34, 5), K.mat(0xffd0d8, { metal: 0.5, rough: 0.3, emissive: 0x7a2030, emi: 0.4 }));
        sp.position.set(Math.cos(a) * 0.44, 0.82, Math.sin(a) * 0.44);
        sp.rotation.z = -Math.cos(a) * 0.7;
        sp.rotation.x = Math.sin(a) * 0.7;
        g.add(sp);
      }
      var se1 = new THREE.Mesh(K.sphereGeo(0.08, 8), K.mat(0xffe8ec, { basic: true }));
      se1.position.set(-0.18, 0.6, 0.46); g.add(se1);
      var se2 = se1.clone(); se2.position.x = 0.18; g.add(se2);
      ud.body = sb;
    } else if (kind === 'shield') {
      addShadow(g, 0.7);
      var sbod = new THREE.Mesh(K.boxGeo(0.66, 0.86, 0.48), K.mat(0x5a6b96, { metal: 0.4, rough: 0.5 }));
      sbod.position.y = 0.78; g.add(sbod);
      var shelm = new THREE.Mesh(K.sphereGeo(0.27, 12), K.mat(0xb9c8ea, { metal: 0.8, rough: 0.25 }));
      shelm.position.y = 1.34; g.add(shelm);
      var slit = new THREE.Mesh(K.boxGeo(0.34, 0.07, 0.06), K.mat(0x0a1420, { basic: true }));
      slit.position.set(0, 1.34, 0.24); g.add(slit);
      var sh = new THREE.Mesh(K.cylGeo(0.52, 0.52, 0.12, 16), K.mat(0xd9c27a, { metal: 0.6, rough: 0.35, emissive: 0x3a2c00, emi: 0.3 }));
      sh.rotation.x = Math.PI / 2;
      sh.position.set(0, 0.8, 0.44); g.add(sh);
      var boss2 = new THREE.Mesh(K.sphereGeo(0.14, 10), K.mat(0xffc83d, { metal: 0.7, rough: 0.3 }));
      boss2.position.set(0, 0.8, 0.52); g.add(boss2);
      var sl1 = new THREE.Mesh(K.boxGeo(0.16, 0.34, 0.18), K.mat(0x3a4a72, { metal: 0.4, rough: 0.5 }));
      sl1.position.set(-0.16, 0.2, 0); g.add(sl1);
      var sl2 = sl1.clone(); sl2.position.x = 0.16; g.add(sl2);
      ud.legs = [sl1, sl2];
      ud.body = sbod;
      ud.shield = sh;
    } else {
      // saw 회전톱날 엘리트
      addShadow(g, 0.8);
      var base = new THREE.Mesh(K.boxGeo(0.56, 0.6, 0.42), K.mat(0x3b4566, { metal: 0.5, rough: 0.45 }));
      base.position.y = 0.6; g.add(base);
      var heady = new THREE.Mesh(K.boxGeo(0.34, 0.3, 0.32), K.mat(0x8a94b8, { metal: 0.7, rough: 0.3 }));
      heady.position.y = 1.12; g.add(heady);
      var ey = new THREE.Mesh(K.boxGeo(0.24, 0.06, 0.06), K.mat(0xffb020, { basic: true }));
      ey.position.set(0, 1.14, 0.18); g.add(ey);
      var disc = new THREE.Mesh(K.cylGeo(0.9, 0.9, 0.12, 18), K.mat(0xd6e4ff, { metal: 0.9, rough: 0.2, emissive: 0x2a4a6a, emi: 0.35 }));
      disc.position.set(0, 0.85, 0);
      disc.rotation.z = 0.4;
      g.add(disc);
      for (var t = 0; t < 10; t++) {
        var ta = (t / 10) * TAU;
        var tooth = new THREE.Mesh(K.boxGeo(0.14, 0.14, 0.26), K.mat(0xffb020, { metal: 0.7, rough: 0.3 }));
        tooth.position.set(Math.cos(ta) * 0.94, 0, Math.sin(ta) * 0.94);
        tooth.rotation.y = -ta;
        disc.add(tooth);
      }
      var wl = new THREE.Mesh(K.boxGeo(0.14, 0.3, 0.16), K.mat(0x2a3350, { rough: 0.6 }));
      wl.position.set(-0.16, 0.16, 0); g.add(wl);
      var wr = wl.clone(); wr.position.x = 0.16; g.add(wr);
      ud.disc = disc;
      ud.legs = [wl, wr];
      ud.body = base;
    }
    g.userData = ud;
    return g;
  }

  /* ── 보스 ───────────────────────────────────── */
  function buildBoss(stage) {
    var g = new THREE.Group();
    var ud = {};
    var odd = stage % 2 === 1;
    var armor = odd ? K.mat(0x5b6f9e, { metal: 0.5, rough: 0.42 }) : K.mat(0x7a4b6e, { metal: 0.5, rough: 0.42 });
    var dark = K.mat(0x2a3350, { rough: 0.6 });
    var glowC = odd ? 0x7df3ff : 0xff7a3c;
    var glowM = K.mat(glowC, { basic: true });
    addShadow(g, 2.3);

    var torso = new THREE.Mesh(K.boxGeo(2.2, 2.0, 1.5), armor);
    torso.position.y = 2.35;
    g.add(torso);
    var plate = new THREE.Mesh(K.boxGeo(1.5, 0.32, 1.62), K.mat(0xc9d6f2, { metal: 0.75, rough: 0.3 }));
    plate.position.y = 3.2;
    g.add(plate);
    var core = new THREE.Mesh(K.sphereGeo(0.42, 14), glowM);
    core.position.set(0, 2.5, 0.82);
    g.add(core);
    var coreGlow = new THREE.Sprite(bladeSpriteMat());
    coreGlow.scale.set(2.2, 2.2, 1);
    coreGlow.position.set(0, 2.5, 0.9);
    g.add(coreGlow);

    var head = new THREE.Mesh(K.boxGeo(1.0, 0.86, 0.9), dark);
    head.position.y = 3.78;
    g.add(head);
    var eye = new THREE.Mesh(K.boxGeo(0.72, 0.2, 0.1), glowM);
    eye.position.set(0, 3.84, 0.47);
    g.add(eye);
    var eyeGlow = new THREE.Sprite(bladeSpriteMat());
    eyeGlow.scale.set(1.8, 1.2, 1);
    eyeGlow.position.set(0, 3.84, 0.56);
    g.add(eyeGlow);
    for (var c = 0; c < 3; c++) {
      var horn = new THREE.Mesh(K.coneGeo(0.12, 0.5, 5), K.mat(0xd9c27a, { metal: 0.6, rough: 0.3 }));
      horn.position.set((c - 1) * 0.34, 4.36, 0);
      g.add(horn);
    }

    function bossArm(side) {
      var sh = new THREE.Group();
      sh.position.set(1.3 * side, 3.0, 0);
      g.add(sh);
      var up = new THREE.Mesh(K.boxGeo(0.55, 1.5, 0.55), armor);
      up.position.y = -0.72;
      sh.add(up);
      var fist = new THREE.Mesh(K.boxGeo(0.62, 0.5, 0.62), dark);
      fist.position.y = -1.55;
      sh.add(fist);
      return sh;
    }
    var armL = bossArm(-1), armR = bossArm(1);
    var sawG = new THREE.Group();
    sawG.position.set(0, -2.0, 0);
    armR.add(sawG);
    var saw = new THREE.Mesh(K.cylGeo(0.95, 0.95, 0.14, 20), K.mat(0xe2ecff, { metal: 0.9, rough: 0.18, emissive: 0x33527a, emi: 0.4 }));
    saw.rotation.x = Math.PI / 2;
    sawG.add(saw);
    for (var s = 0; s < 9; s++) {
      var sa = (s / 9) * TAU;
      var tooth = new THREE.Mesh(K.boxGeo(0.16, 0.16, 0.3), K.mat(0xffb020, { metal: 0.7, rough: 0.3 }));
      tooth.position.set(Math.cos(sa) * 0.98, Math.sin(sa) * 0.98, 0);
      tooth.rotation.z = sa;
      sawG.add(tooth);
    }

    var legL = new THREE.Mesh(K.boxGeo(0.66, 1.1, 0.7), dark);
    legL.position.set(-0.6, 0.55, 0);
    g.add(legL);
    var legR = legL.clone();
    legR.position.x = 0.6;
    g.add(legR);

    for (var k = 0; k < 3; k++) {
      var spike = new THREE.Mesh(K.coneGeo(0.18, 0.6, 5), K.mat(0xb9c8ea, { metal: 0.7, rough: 0.3 }));
      spike.position.set(-0.8 + k * 0.8, 3.42, -0.7);
      spike.rotation.x = -0.5;
      g.add(spike);
    }

    g.userData = { torso: torso, head: head, armL: armL, armR: armR, core: core, coreGlow: coreGlow, saw: saw, eye: eye, glowM: glowM, glowC: glowC };
    return g;
  }

  /* ── 게임 정의 ───────────────────────────────── */
  Arcade.register({
    id: 'blade',
    title: '동구 블레이드 서바이벌',
    emoji: '🌀',
    theme: 'action',
    tags: ['서바이벌', '보스전'],
    desc: '몸 주위를 끝없이 도는 회전 칼날로 몰려오는 몬스터를 베어버리는 서바이벌! 칼날을 늘려 보스를 쓰러뜨리세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '개'; },
    guide:
      '<h2>게임 방법</h2>' +
      '<ul>' +
        '<li>칼날은 내 몸 주위를 <strong>끝없이 회전</strong>합니다. 칼날에 닿은 몬스터는 자동으로 베입니다.</li>' +
        '<li>몬스터를 처치하면 <strong>경험치</strong>가 쌓여 칼날이 <strong>1개씩 늘어납니다</strong>(최대 12개). 필드에 떨어지는 <strong>파란 칼날 아이템</strong>을 먹어도 늘어나요. 노란 <strong>R</strong>은 궤도 반경, 분홍 <strong>S</strong>는 회전 속도를 강화합니다.</li>' +
        '<li><strong>방패병·가시 몹·회전톱날</strong>은 칼날에 닿으면 칼날을 <strong>부숩니다</strong>. 보스의 충격파도 칼날을 깎아요.</li>' +
        '<li>칼날이 하나도 없을 때 몬스터에게 맞으면 <strong>체력</strong>이 줄고, 0이 되면 게임 오버!</li>' +
        '<li>웨이브를 모두 막아내면 <strong>보스</strong>가 등장합니다. 보스를 쓰러뜨리면 <strong>STAGE CLEAR</strong> 후 다음 스테이지로.</li>' +
        '<li>PC: <span class="kbd">WASD</span>/<span class="kbd">←↑↓→</span> 이동. 모바일: 게임 화면을 드래그하면 그 자리에 조이스틱이 생깁니다.</li>' +
      '</ul>' +
      '<p>최다 칼날 개수는 최고 기록으로 내 브라우저에만 저장됩니다.</p>',

    mount: function (root) {
      if (!THREE || !K) {
        root.innerHTML = '<div class="doc"><h1>그래픽을 불러오지 못했어요</h1><p>페이지를 새로고침해 주세요.</p></div>';
        return null;
      }
      ensureStyle();

      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🌀 동구 블레이드 서바이벌</h1>' +
              '<p class="sub">회전하는 칼날로 몰려오는 몬스터를 베어라! 칼날을 늘려 보스를 쓰러뜨리세요</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">점수</span><span class="val" id="bl-score">0</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="bl-best">0</span></div>' +
              '<div class="pill"><span class="lbl">스테이지</span><span class="val" id="bl-stage">1</span></div>' +
              '<div class="pill"><span class="lbl">체력</span><span class="val" id="bl-life">♥♥♥</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="bl-root">' +
            '<div class="bl-stage-wrap" id="bl-wrap">' +
              '<canvas class="bl-canvas" id="bl-canvas" role="img" aria-label="동구 블레이드 서바이벌 게임 화면"></canvas>' +
              '<div class="bl-top">' +
                '<div class="bl-bladebox">' +
                  '<span class="em" aria-hidden="true">🌀</span>' +
                  '<span><span class="n" id="bl-bladenum">3</span><span class="u">BLADE</span></span>' +
                  '<span class="bl-exp" aria-hidden="true"><i id="bl-exp"></i></span>' +
                '</div>' +
                '<div class="bl-right">' +
                  '<div class="bl-combo" id="bl-combo">COMBO ×0</div>' +
                  '<div class="bl-kills" id="bl-kills">처치 0</div>' +
                '</div>' +
              '</div>' +
              '<div class="bl-boss" id="bl-bossbar" hidden>' +
                '<span class="lbl">BOSS</span>' +
                '<div class="track"><i id="bl-bossfill"></i></div>' +
              '</div>' +
              '<div class="bl-banner" id="bl-banner" aria-live="polite"></div>' +
              '<div class="bl-pops" id="bl-pops" aria-hidden="true"></div>' +
              '<div class="bl-stick" id="bl-stick" hidden><i id="bl-knob"></i></div>' +
              '<div class="result-overlay" id="bl-overlay" role="dialog" aria-label="게임 결과">' +
                '<h3 id="bl-ovtitle">GAME OVER</h3>' +
                '<p id="bl-ovsub">칼날이 모두 부러졌어요</p>' +
                '<div class="new-record" id="bl-newrec" hidden>🏆 최다 칼날 기록!</div>' +
                '<div class="big" id="bl-ovscore">0</div>' +
                '<p class="bl-stat" id="bl-ovstats">처치 0 · 최대 칼날 0개 · 스테이지 1</p>' +
                '<div class="ov-actions"><button class="btn primary" type="button" id="bl-retry">다시 도전</button></div>' +
              '</div>' +
            '</div>' +
            '<div class="bl-bar">' +
              '<div class="bl-gauge"><span class="lbl">칼날</span><span class="v" id="bl-pips">3 / 12</span></div>' +
              '<div class="bl-gauge"><span class="lbl">반경</span><span class="v" id="bl-radius">Lv 1</span></div>' +
              '<div class="bl-gauge"><span class="lbl">회전</span><span class="v" id="bl-speed">Lv 1</span></div>' +
              '<div class="bl-gauge"><span class="lbl">최고 칼날</span><span class="v" id="bl-max">0개</span></div>' +
            '</div>' +
            '<p class="bl-hint">PC: <span class="kbd">WASD</span>/<span class="kbd">←↑↓→</span> 이동 · 모바일: 게임 화면을 드래그해 이동</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var wrap = $('bl-wrap');
      var canvas = $('bl-canvas');
      var overlay = $('bl-overlay');
      var ovTitle = $('bl-ovtitle');
      var ovSub = $('bl-ovsub');
      var ovScore = $('bl-ovscore');
      var ovStats = $('bl-ovstats');
      var ovNewRec = $('bl-newrec');
      var retryBtn = $('bl-retry');
      var scoreEl = $('bl-score');
      var bestEl = $('bl-best');
      var stageEl = $('bl-stage');
      var lifeEl = $('bl-life');
      var bladeNumEl = $('bl-bladenum');
      var expEl = $('bl-exp');
      var comboEl = $('bl-combo');
      var killsEl = $('bl-kills');
      var pipsEl = $('bl-pips');
      var radiusEl = $('bl-radius');
      var speedEl = $('bl-speed');
      var maxEl = $('bl-max');
      var bossBar = $('bl-bossbar');
      var bossFill = $('bl-bossfill');
      var bannerEl = $('bl-banner');
      var popsEl = $('bl-pops');
      var stick = $('bl-stick');
      var knob = $('bl-knob');

      var storedBest = Number(Arcade.storage.get(BEST_KEY, 0)) || 0;
      var storedBestScore = Number(Arcade.storage.get(BEST_SCORE_KEY, 0)) || 0;

      /* ── 렌더러 · 씬 ─────────────────────────── */
      var renderer = K.makeRenderer(canvas, { maxDpr: 1.6 });
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      var scene = new THREE.Scene();
      scene.background = new THREE.Color(0x8fb3d8);
      scene.fog = new THREE.Fog(0xa9c4dd, 62, 150);

      var camera = new THREE.PerspectiveCamera(45, 1.55, 0.5, 300);
      camera.position.set(0, 18, 16.5);
      camera.lookAt(0, 0.9, 0);

      scene.add(new THREE.HemisphereLight(0xd9ecff, 0x4a4a34, 0.5));
      var sun = new THREE.DirectionalLight(0xfff0cf, 1.25);
      sun.position.set(-14, 26, 12);
      scene.add(sun);
      var rim = new THREE.DirectionalLight(0x8fd0ff, 0.35);
      rim.position.set(14, 10, -16);
      scene.add(rim);

      /* 하늘 · 원경 */
      var skyTex = K.skyTexture([
        [0, '#1e2f57'], [0.32, '#4d76b4'], [0.58, '#8fb6dd'], [0.78, '#ffcf9a'], [1, '#ff9c6b']
      ]);
      var sky = new THREE.Mesh(K.planeGeo(260, 130),
        new THREE.MeshBasicMaterial({ map: skyTex, depthWrite: false, fog: false }));
      sky.position.set(0, 42, -110);
      scene.add(sky);
      var clouds = [];
      (function () {
        var tex = K.cloudTexture();
        var rnd = K.mulberry(4711);
        for (var i = 0; i < 7; i++) {
          var cl = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.75, depthWrite: false, fog: false }));
          cl.scale.set(26 + rnd() * 20, 11 + rnd() * 7, 1);
          cl.position.set(-70 + rnd() * 140, 34 + rnd() * 18, -78 - rnd() * 20);
          scene.add(cl);
          clouds.push(cl);
        }
      })();

      /* ── 아레나 ─────────────────────────────── */
      var pillars = [
        { x: 10.2, z: 7.2, r: 0.78 },
        { x: -7.2, z: 10.2, r: 0.78 },
        { x: 7.2, z: -10.2, r: 0.78 },
        { x: -10.2, z: -7.2, r: 0.78 }
      ];

      function stoneTexture() {
        var tex = K.canvasTex(256, 256, function (g) {
          var rnd = K.mulberry(9021);
          g.fillStyle = '#4d525e';
          g.fillRect(0, 0, 256, 256);
          for (var y = 0; y < 4; y++) {
            for (var x = 0; x < 4; x++) {
              var v = 0.92 + rnd() * 0.14;
              g.fillStyle = 'rgb(' + Math.round(102 * v) + ',' + Math.round(104 * v) + ',' + Math.round(112 * v) + ')';
              g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
              for (var s = 0; s < 16; s++) {
                g.fillStyle = 'rgba(255,255,255,' + (0.03 + rnd() * 0.05).toFixed(3) + ')';
                g.fillRect(x * 64 + 3 + rnd() * 56, y * 64 + 3 + rnd() * 56, 2, 2);
              }
              g.strokeStyle = 'rgba(30,32,40,.3)';
              g.lineWidth = 2;
              g.strokeRect(x * 64 + 2, y * 64 + 2, 60, 60);
            }
          }
        });
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(8, 8);
        return tex;
      }

      var world = new THREE.Group();
      scene.add(world);
      (function buildArena() {
        // 초원
        var grass = new THREE.Mesh(K.geo('blGrass', function () { return new THREE.RingGeometry(15.6, 46, 56); }),
          K.mat(0x3f7a44, { rough: 1 }));
        grass.rotation.x = -Math.PI / 2;
        grass.position.y = -0.02;
        world.add(grass);

        // 성채 돌바닥
        var floor = new THREE.Mesh(K.geo('blFloor', function () { return new THREE.CircleGeometry(16.2, 56); }),
          new THREE.MeshStandardMaterial({ color: 0xffffff, map: stoneTexture(), roughness: 0.92, metalness: 0.05 }));
        floor.rotation.x = -Math.PI / 2;
        floor.position.y = 0.01;
        world.add(floor);

        // 바닥 테두리
        var edge = new THREE.Mesh(K.geo('blEdge', function () { return new THREE.TorusGeometry(16.2, 0.34, 6, 64); }),
          K.mat(0x9aa3ba, { rough: 0.8, flat: true }));
        edge.rotation.x = -Math.PI / 2;
        edge.position.y = 0.12;
        world.add(edge);

        // 중앙 문양 링
        var emblem = new THREE.Mesh(K.geo('blEmblem', function () { return new THREE.TorusGeometry(1.6, 0.06, 5, 32); }),
          new THREE.MeshBasicMaterial({ color: 0x7df3ff, transparent: true, opacity: 0.35 }));
        emblem.rotation.x = -Math.PI / 2;
        emblem.position.y = 0.04;
        world.add(emblem);

        // 기둥 장애물
        for (var i = 0; i < pillars.length; i++) {
          var p = pillars[i];
          var col = new THREE.Mesh(K.cylGeo(0.52, 0.6, 2.9, 10), K.mat(0x8a877e, { rough: 0.95, flat: true }));
          col.position.set(p.x, 1.55, p.z);
          world.add(col);
          var base = new THREE.Mesh(K.boxGeo(1.5, 0.34, 1.5), K.mat(0x6f6d66, { rough: 1, flat: true }));
          base.position.set(p.x, 0.17, p.z);
          world.add(base);
          var top = new THREE.Mesh(K.boxGeo(1.32, 0.3, 1.32), K.mat(0x96938a, { rough: 0.9, flat: true }));
          top.position.set(p.x, 3.06, p.z);
          world.add(top);
          var chip = new THREE.Mesh(K.boxGeo(0.52, 0.32, 0.42), K.mat(0x77746c, { rough: 1, flat: true }));
          chip.position.set(p.x + 0.36, 3.3, p.z - 0.22);
          chip.rotation.y = 0.6;
          world.add(chip);
        }

        // 횃불
        for (var t = 0; t < 8; t++) {
          var a = (t / 8) * TAU + 0.2;
          var tx = Math.cos(a) * 15.1, tz = Math.sin(a) * 15.1;
          var pole = new THREE.Mesh(K.cylGeo(0.1, 0.13, 2.6, 6), K.mat(0x4a3a2a, { rough: 0.9 }));
          pole.position.set(tx, 1.3, tz);
          world.add(pole);
          var flame = new THREE.Mesh(K.sphereGeo(0.26, 10), K.mat(0xffb15a, { basic: true }));
          flame.position.set(tx, 2.72, tz);
          world.add(flame);
          var glow = new THREE.Sprite(new THREE.SpriteMaterial({
            map: K.glowTexture('rgba(255,190,110,.95)'), color: 0xffc07a,
            transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false
          }));
          glow.scale.set(2.6, 2.6, 1);
          glow.position.set(tx, 2.72, tz);
          world.add(glow);
        }

        // 성벽 + 망루
        var wallSegs = 36;
        for (var w = 0; w < wallSegs; w++) {
          var wa = (w / wallSegs) * TAU;
          var wx = Math.cos(wa) * 30, wz = Math.sin(wa) * 30;
          var seg = new THREE.Mesh(K.boxGeo(5.4, 6.0, 1.8), K.mat(w % 2 ? 0x6b7488 : 0x5d6679, { rough: 0.95, flat: true }));
          seg.position.set(wx, 2.9, wz);
          seg.rotation.y = -(wa + Math.PI / 2);
          world.add(seg);
          var merlon = new THREE.Mesh(K.boxGeo(1.5, 1.0, 2.0), K.mat(0x78819a, { rough: 0.95, flat: true }));
          merlon.position.set(wx, 6.4, wz);
          merlon.rotation.y = -(wa + Math.PI / 2);
          world.add(merlon);
          if (w % 3 === 0) {
            var banner = new THREE.Mesh(K.boxGeo(1.6, 3.0, 0.12), K.mat(w % 6 === 0 ? 0xe8365d : 0xffc83d, { rough: 0.85 }));
            banner.position.set(wx, 4.0, wz);
            banner.rotation.y = -(wa + Math.PI / 2);
            banner.translateZ(0.94);
            world.add(banner);
          }
        }
        for (var tw = 0; tw < 5; tw++) {
          var ta = (tw / 5) * TAU + 0.6;
          var tx2 = Math.cos(ta) * 30, tz2 = Math.sin(ta) * 30;
          var tower = new THREE.Mesh(K.cylGeo(2.2, 2.6, 10.5, 12), K.mat(0x6f788d, { rough: 0.95 }));
          tower.position.set(tx2, 5.1, tz2);
          world.add(tower);
          var roof = new THREE.Mesh(K.coneGeo(2.9, 2.9, 12), K.mat(0x39425f, { rough: 0.85, flat: true }));
          roof.position.set(tx2, 11.6, tz2);
          world.add(roof);
          var flag = new THREE.Mesh(K.boxGeo(1.2, 0.62, 0.06), K.mat(0xe8365d, { rough: 0.8 }));
          flag.position.set(tx2 + 0.6, 12.9, tz2);
          world.add(flag);
        }

        // 바깥 잡초 · 바위
        var rnd = K.mulberry(1717);
        for (var b = 0; b < 26; b++) {
          var ba = rnd() * TAU;
          var br = 17.5 + rnd() * 9;
          var rock = new THREE.Mesh(K.geo('blRock' + (b % 3), function () { return new THREE.IcosahedronGeometry(0.55, 0); }),
            K.mat(0x7a7f8f, { rough: 1, flat: true }));
          rock.position.set(Math.cos(ba) * br, 0.16, Math.sin(ba) * br);
          rock.scale.set(0.7 + rnd() * 0.9, 0.5 + rnd() * 0.5, 0.7 + rnd() * 0.9);
          world.add(rock);
        }
      })();

      /* ── 상태 ───────────────────────────────── */
      var state = null;
      var keys = { up: false, down: false, left: false, right: false };
      var joy = { active: false, id: -1, ox: 0, oy: 0, x: 0, y: 0 };
      var ac = new AbortController();
      var destroyed = false;
      var rafId = 0;
      var lastTs = 0;
      var camShake = 0;
      var camScale = 1;

      var hero = buildHero();
      hero.scale.setScalar(1.55);
      scene.add(hero);

      var fx = K.makeParticles(scene, { max: 220 });
      var enemies = [];
      var pickups = [];
      var shocks = [];
      var bladeMeshes = [];
      var bladeAge = [];
      var bladePos = [];
      var pool = { slime: [], goblin: [], spike: [], shield: [], saw: [] };

      // 칼날 궤도 링
      var orbitRing = new THREE.Mesh(K.geo('blOrbit', function () {
        var g = new THREE.TorusGeometry(1, 0.028, 5, 60);
        g.rotateX(-Math.PI / 2);
        return g;
      }), new THREE.MeshBasicMaterial({
        color: 0x7df3ff, transparent: true, opacity: 0.18,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      orbitRing.position.y = 0.07;
      scene.add(orbitRing);

      function newState() {
        return {
          status: 'playing', time: 0, phase: 'wave',
          score: 0, kills: 0, combo: 0, comboT: 0,
          stage: 1, wave: 0, waveT: 0, waveIdle: 0, clearT: 0,
          hp: 3, invuln: 1.2,
          blades: 3, bestBlades: 0, exp: 0, expNeed: TUNE.expBase,
          radLv: 1, spdLv: 1,
          orbit: 0, boss: null,
          player: { x: 0, z: 3.2, vx: 0, vz: 0, face: Math.PI, walk: 0 },
          queue: [], bannerT: 0, banner: null
        };
      }

      /* ── HUD 유틸 ───────────────────────────── */
      function banner(text, kind, dur) {
        state.banner = { text: text, kind: kind || '', dur: dur || 1.6 };
        state.bannerT = 0;
        bannerEl.textContent = text;
        bannerEl.className = 'bl-banner show ' + (kind || '');
      }
      function hideBanner() { bannerEl.className = 'bl-banner'; }

      function popText(text, color) {
        var el = document.createElement('div');
        el.className = 'bl-pop';
        el.textContent = text;
        el.style.color = color || '#ffe27a';
        el.style.left = (30 + Math.random() * 40) + '%';
        el.style.top = (48 + Math.random() * 16) + '%';
        popsEl.appendChild(el);
        window.setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 820);
      }

      /* ── 칼날 ───────────────────────────────── */
      function orbitRadius() {
        return TUNE.bladeBaseR + (state.blades - 1) * TUNE.bladeGrowR + (state.radLv - 1) * 0.55;
      }
      function orbitSpeed() {
        return TUNE.bladeBaseSpeed + (state.spdLv - 1) * 0.7;
      }
      function recordBest() {
        if (state.blades > state.bestBlades) state.bestBlades = state.blades;
        if (state.bestBlades > storedBest) {
          storedBest = state.bestBlades;
          Arcade.storage.set(BEST_KEY, storedBest);
        }
      }
      function gainBlade(n) {
        var st = state;
        for (var i = 0; i < n; i++) {
          if (st.blades >= MAX_BLADES) {
            st.score += 40;
            continue;
          }
          st.blades += 1;
          var m = buildBlade();
          m.scale.setScalar(0.15);
          scene.add(m);
          bladeMeshes.push(m);
          bladeAge.push(0);
          fx.burst(st.player.x, 1.1, st.player.z, 0x9ff6ff, 6, 4.5, { gravity: 2, life: 0.7 });
        }
        recordBest();
        popText('+1 칼날', '#9ff6ff');
      }
      function breakBlade(n, reason) {
        var st = state;
        for (var i = 0; i < n; i++) {
          if (st.blades <= 0) return;
          st.blades -= 1;
          var m = bladeMeshes.pop();
          bladeAge.pop();
          var bx = st.player.x, bz = st.player.z;
          if (m) {
            bx = m.position.x; bz = m.position.z;
            scene.remove(m);
          }
          fx.burst(bx, 1.1, bz, 0x7df3ff, 9, 5.5, { gravity: 5, life: 0.9, max: 0.26 });
          fx.burst(bx, 1.1, bz, 0xffffff, 4, 4, { gravity: 3, life: 0.6, max: 0.18 });
        }
        if (reason !== 'silent') camShake = Math.max(camShake, 0.35);
      }
      function updateOrbit(dt) {
        var st = state;
        st.orbit += dt * orbitSpeed();
        var R = orbitRadius();
        var n = bladeMeshes.length;
        for (var i = 0; i < n; i++) {
          var m = bladeMeshes[i];
          var ang = st.orbit + (i / n) * TAU;
          var x = st.player.x + Math.cos(ang) * R;
          var z = st.player.z + Math.sin(ang) * R;
          m.position.set(x, 1.02 + Math.sin(st.time * 4.2 + i * 1.7) * 0.05, z);
          m.rotation.set(0.1, -ang, 0);
          if (bladeAge[i] < 1) {
            bladeAge[i] = Math.min(1, bladeAge[i] + dt * 6);
            m.scale.setScalar((0.15 + 0.85 * bladeAge[i]) * 1.32);
          } else if (m.scale.x !== 1.32) {
            m.scale.setScalar(1.32);
          }
          bladePos[i * 2] = x;
          bladePos[i * 2 + 1] = z;
        }
        orbitRing.scale.set(R, 1, R);
        orbitRing.position.set(st.player.x, 0.07, st.player.z);
        orbitRing.visible = st.blades > 0;
        orbitRing.material.opacity = 0.12 + 0.05 * Math.sin(st.time * 3);
      }

      /* ── 몬스터 ─────────────────────────────── */
      function enemyHp(def) { return def.hp * (1 + (state.stage - 1) * 0.32); }

      function spawnEnemy(kind, x, z) {
        var def = ENEMY[kind];
        var g = pool[kind].length ? pool[kind].pop() : buildEnemy(kind);
        g.visible = true;
        g.position.set(x, 0, z);
        g.scale.setScalar(1);
        scene.add(g);
        var e = {
          kind: kind, def: def, x: x, z: z, r: def.r,
          hp: enemyHp(def), mesh: g, t: rand(0, 4),
          hitT: 0, breakT: -9, bcd: [], dead: false
        };
        enemies.push(e);
        return e;
      }
      function spawnAtEdge(kind) {
        var a = rand(0, TAU);
        var r = ARENA_R - rand(0.3, 1.8);
        return spawnEnemy(kind, Math.cos(a) * r, Math.sin(a) * r);
      }
      function recycle(e) {
        scene.remove(e.mesh);
        e.mesh.visible = false;
        if (pool[e.kind]) pool[e.kind].push(e.mesh);
      }
      function pickKind(stage, wave) {
        var r = Math.random();
        if (stage >= 2 && r < 0.12) return 'saw';
        if (stage >= 2 && r < 0.3) return 'shield';
        if (wave >= 2 && r < 0.34) return 'spike';
        if (r < 0.6) return 'goblin';
        return 'slime';
      }
      function aliveCount() {
        var n = 0;
        for (var i = 0; i < enemies.length; i++) if (!enemies[i].dead) n++;
        return n;
      }

      /* ── 아이템 ─────────────────────────────── */
      function pickupColor(type) {
        return type === 'blade' ? 0x7df3ff : type === 'radius' ? 0xffc83d : type === 'speed' ? 0xff5ad8 : 0x5fe08f;
      }
      function dropPickup(type, x, z) {
        var color = pickupColor(type);
        var g = new THREE.Group();
        var core = new THREE.Mesh(K.geo('blPkCore', function () { return new THREE.OctahedronGeometry(0.3, 0); }),
          K.mat(color, { basic: true }));
        g.add(core);
        var ring = new THREE.Mesh(K.geo('blPkRing', function () { return new THREE.TorusGeometry(0.42, 0.05, 5, 20); }),
          K.mat(color, { basic: true, opacity: 0.65 }));
        ring.rotation.x = -Math.PI / 2;
        g.add(ring);
        var glow = new THREE.Sprite(new THREE.SpriteMaterial({
          map: K.glowTexture('rgba(255,255,255,.95)'), color: color,
          transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false
        }));
        glow.scale.set(1.8, 1.8, 1);
        g.add(glow);
        if (type === 'radius' || type === 'speed') {
          var tex = K.letterTexture(type === 'radius' ? 'R' : 'S', type === 'radius' ? '#ffb020' : '#ff3fd8');
          var plate = new THREE.Mesh(K.planeGeo(0.5, 0.5), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
          plate.position.y = 0.62;
          g.add(plate);
          g.userData.plate = plate;
        }
        g.position.set(x, 0.95, z);
        scene.add(g);
        pickups.push({ mesh: g, core: core, type: type, x: x, z: z, t: rand(0, TAU), y: 0.95 });
      }
      function killDrop(e) {
        var r = Math.random();
        if (r < 0.1) dropPickup('blade', e.x, e.z);
        else if (r < 0.16) dropPickup('radius', e.x, e.z);
        else if (r < 0.21) dropPickup('speed', e.x, e.z);
        else if (r < 0.245) dropPickup('heal', e.x, e.z);
      }
      function collect(p) {
        var st = state;
        if (p.type === 'blade') {
          gainBlade(1);
        } else if (p.type === 'radius') {
          if (st.radLv < 5) { st.radLv += 1; popText('반경 강화!', '#ffc83d'); }
          else { st.score += 120; popText('+120', '#ffc83d'); }
        } else if (p.type === 'speed') {
          if (st.spdLv < 5) { st.spdLv += 1; popText('회전 강화!', '#ff5ad8'); }
          else { st.score += 120; popText('+120', '#ff5ad8'); }
        } else {
          if (st.hp < 3) { st.hp += 1; popText('체력 회복!', '#5fe08f'); }
          else { st.score += 100; popText('+100', '#5fe08f'); }
        }
        fx.burst(p.x, 1.0, p.z, pickupColor(p.type), 8, 4.5, { gravity: 3, life: 0.7 });
        scene.remove(p.mesh);
      }

      /* ── 피해 · 처치 ────────────────────────── */
      function damageEnemy(e, dmg, src) {
        var st = state;
        if (e.dead) return;
        if (e.def.breaks && e.breakT <= st.time) {
          e.breakT = st.time + 0.9;
          breakBlade(1, 'enemy');
          popText('칼날 부서짐', '#ff9f1c');
        }
        if (e.def.armor && src === 'blade') dmg *= e.def.armor;
        e.hp -= dmg;
        e.hitT = 0.12;
        fx.burst(e.x, e.def.h, e.z, 0xfff2b0, 2, 2.6, { gravity: 6, life: 0.4, max: 0.16 });
        if (e.hp <= 0) killEnemy(e);
      }
      function killEnemy(e) {
        var st = state;
        e.dead = true;
        st.kills += 1;
        st.combo += 1;
        st.comboT = 2.4;
        var mult = 1 + Math.min(2, Math.floor(st.combo / 6) * 0.5);
        st.score += Math.round(e.def.score * mult);
        fx.burst(e.x, e.def.h, e.z, e.def.fx, 8, 5.0, { gravity: 10, life: 0.85, max: 0.24 });
        fx.burst(e.x, e.def.h * 0.8, e.z, 0xffffff, 2, 3.5, { gravity: 6, life: 0.55, max: 0.14 });
        killDrop(e);
        st.exp += e.def.exp;
        if (st.exp >= st.expNeed) {
          st.exp -= st.expNeed;
          st.expNeed = Math.round(st.expNeed * 1.22 + 1);
          gainBlade(1);
        }
      }
      function damagePlayer() {
        var st = state;
        if (st.status !== 'playing' || st.invuln > 0) return;
        if (st.blades > 0) {
          breakBlade(1, 'hit');
          st.invuln = 1.0;
          popText('-1 칼날', '#8ff3ff');
          camShake = Math.max(camShake, 0.55);
        } else {
          st.hp -= 1;
          st.invuln = 1.6;
          camShake = Math.max(camShake, 0.95);
          fx.burst(st.player.x, 1.0, st.player.z, 0xff4d6d, 14, 6, { gravity: 8, life: 1.0, max: 0.3 });
          popText('-1 체력', '#ff6a80');
          if (st.hp <= 0) gameOver();
        }
      }

      /* ── 보스 ───────────────────────────────── */
      function spawnBoss() {
        var st = state;
        st.phase = 'boss';
        var a = rand(0, TAU);
        var hp = 80 + st.stage * 60;
        var b = {
          x: Math.cos(a) * (ARENA_R - 2.5), z: Math.sin(a) * (ARENA_R - 2.5),
          r: 2.5 + st.stage * 0.12, hp: hp, maxHp: hp,
          t: 0, speed: 2.1 + st.stage * 0.14,
          chargeT: 0, chargeCd: 3.4, shockT: 4.6, summonT: 7.0,
          cvx: 0, cvz: 0, hitT: 0, bcd: [], dead: false,
          mesh: buildBoss(st.stage)
        };
        b.mesh.scale.setScalar(1.3);
        b.mesh.position.set(b.x, 0, b.z);
        scene.add(b.mesh);
        st.boss = b;
        bossBar.hidden = false;
        bossFill.style.width = '100%';
        banner('BOSS', 'boss', 1.7);
      }
      function damageBoss(dmg) {
        var b = state.boss;
        if (!b || b.dead) return;
        b.hp -= dmg;
        b.hitT = 0.1;
        if (b.hp < 0) b.hp = 0;
        bossFill.style.width = (b.hp / b.maxHp * 100).toFixed(1) + '%';
        if (b.hp <= 0) defeatBoss();
      }
      function defeatBoss() {
        var st = state;
        var b = st.boss;
        if (!b || b.dead) return;
        b.dead = true;
        scene.remove(b.mesh);
        fx.burst(b.x, 2.2, b.z, 0xffc83d, 24, 9, { gravity: 4, life: 1.6, max: 0.5 });
        fx.burst(b.x, 1.4, b.z, 0x7df3ff, 18, 7, { gravity: 2, life: 1.5, max: 0.42 });
        st.score += 400 * st.stage;
        st.kills += 1;
        st.phase = 'clear';
        st.clearT = 0;
        bossBar.hidden = true;
        banner('STAGE ' + st.stage + ' CLEAR!', 'clear', 2.7);
        gainBlade(1);
        camShake = Math.max(camShake, 0.8);
      }
      function spawnShock(b) {
        var m = new THREE.Mesh(K.geo('blShock', function () { return new THREE.TorusGeometry(1, 0.1, 6, 40); }),
          new THREE.MeshBasicMaterial({ color: 0xff7a3c, transparent: true, opacity: 0.9 }));
        m.rotation.x = -Math.PI / 2;
        m.position.set(b.x, 0.42, b.z);
        m.scale.set(b.r, b.r, 1);
        scene.add(m);
        shocks.push({ mesh: m, x: b.x, z: b.z, r: b.r, t: 0, hitPlayer: false, hitBlade: false });
      }
      function updateShocks(dt) {
        var st = state;
        for (var i = shocks.length - 1; i >= 0; i--) {
          var s = shocks[i];
          s.t += dt;
          s.r += 12 * dt;
          s.mesh.scale.set(s.r, s.r, 1);
          s.mesh.material.opacity = Math.max(0, 0.9 - s.t * 0.5);
          var pd = Math.sqrt(d2(st.player.x, st.player.z, s.x, s.z));
          if (!s.hitPlayer && s.r >= pd && s.r - 12 * dt < pd) {
            s.hitPlayer = true;
            damagePlayer();
          }
          var orb = orbitRadius();
          if (!s.hitBlade && st.blades > 0 && s.r >= orb - 0.3 && s.r < orb + 0.8) {
            s.hitBlade = true;
            breakBlade(1, 'boss');
            popText('충격파! -1 칼날', '#ff9c8a');
          }
          if (s.t > 2.0 || s.r > ARENA_R + 4) {
            scene.remove(s.mesh);
            shocks.splice(i, 1);
          }
        }
      }
      function updateBoss(dt) {
        var st = state;
        var b = st.boss;
        if (!b || b.dead) return;
        b.t += dt;
        var p = st.player;
        var dx = p.x - b.x, dz = p.z - b.z;
        var d = Math.sqrt(dx * dx + dz * dz) || 0.001;
        var ux = dx / d, uz = dz / d;

        if (b.chargeT > 0) {
          b.chargeT -= dt;
          b.x += b.cvx * dt;
          b.z += b.cvz * dt;
        } else {
          if (d > 4.4) { b.x += ux * b.speed * dt; b.z += uz * b.speed * dt; }
          else if (d < 3.4) { b.x -= ux * b.speed * 0.6 * dt; b.z -= uz * b.speed * 0.6 * dt; }
          b.chargeCd -= dt;
          if (b.chargeCd <= 0) {
            b.chargeCd = Math.max(2.8, 4.4 - st.stage * 0.2);
            b.chargeT = 0.6;
            b.cvx = ux * (12 + st.stage * 1.5);
            b.cvz = uz * (12 + st.stage * 1.5);
          }
          b.shockT -= dt;
          if (b.shockT <= 0) {
            b.shockT = Math.max(4.2, 7.2 - st.stage * 0.3);
            spawnShock(b);
          }
          b.summonT -= dt;
          if (b.summonT <= 0 && aliveCount() < 10) {
            b.summonT = 7.5;
            spawnEnemy(pickKind(st.stage, 3), b.x + rand(-2, 2), b.z + rand(-2, 2));
            spawnEnemy(pickKind(st.stage, 3), b.x + rand(-2, 2), b.z + rand(-2, 2));
          }
        }
        pushOut(b, b.r);

        var m = b.mesh;
        m.position.set(b.x, 0, b.z);
        var target = Math.atan2(ux, uz);
        m.rotation.y = lerpAng(m.rotation.y, target, 1 - Math.pow(0.02, dt));
        var ud = m.userData;
        ud.armL.rotation.x = Math.sin(b.t * 3) * 0.3;
        ud.armR.rotation.x = -Math.sin(b.t * 3) * 0.3;
        ud.saw.rotation.z += dt * 9;
        ud.coreGlow.scale.setScalar(2.1 + Math.sin(b.t * 5) * 0.25);
        if (b.hitT > 0) {
          b.hitT -= dt;
          ud.core.material = K.mat(0xffffff, { basic: true });
        } else {
          ud.core.material = ud.glowM;
        }
        if (d < b.r + TUNE.heroR + 0.25) damagePlayer();
      }

      /* ── 웨이브 ─────────────────────────────── */
      function startWave() {
        var st = state;
        st.wave += 1;
        st.phase = 'wave';
        st.waveT = 0;
        st.waveIdle = 0;
        st.queue = [];
        var n = 7 + st.stage * 2 + st.wave * 2;
        var gap = Math.max(0.2, 0.42 - st.stage * 0.03);
        for (var i = 0; i < n; i++) {
          st.queue.push({ t: 0.7 + i * gap, kind: pickKind(st.stage, st.wave) });
        }
        banner('WAVE ' + st.wave + ' / ' + WAVES_PER_STAGE, '', 1.2);
      }
      function nextStage() {
        var st = state;
        st.stage += 1;
        st.wave = 0;
        st.boss = null;
        bossBar.hidden = true;
        banner('STAGE ' + st.stage, '', 1.6);
        startWave();
      }
      function updateWaves(dt) {
        var st = state;
        if (st.phase === 'wave') {
          st.waveT += dt;
          while (st.queue.length && st.queue[0].t <= st.waveT) {
            if (aliveCount() >= ENEMY_CAP) break;
            spawnAtEdge(st.queue.shift().kind);
          }
          if (!st.queue.length && aliveCount() === 0 && st.waveT > 1.5) {
            st.waveIdle += dt;
            if (st.waveIdle > 1.0) {
              st.waveIdle = 0;
              if (st.wave >= WAVES_PER_STAGE) spawnBoss();
              else startWave();
            }
          } else {
            st.waveIdle = 0;
          }
        } else if (st.phase === 'clear') {
          st.clearT += dt;
          if (st.clearT > 3.1) nextStage();
        }
      }

      /* ── 이동 · 충돌 ────────────────────────── */
      function pushOut(o, radius) {
        var dd = Math.sqrt(o.x * o.x + o.z * o.z);
        var lim = ARENA_R - radius;
        if (dd > lim && dd > 0.0001) {
          var s = lim / dd;
          o.x *= s; o.z *= s;
        }
        for (var i = 0; i < pillars.length; i++) {
          var p = pillars[i];
          var dx = o.x - p.x, dz = o.z - p.z;
          var d = Math.sqrt(dx * dx + dz * dz);
          var min = radius + p.r;
          if (d < min && d > 0.0001) {
            o.x = p.x + dx / d * min;
            o.z = p.z + dz / d * min;
          }
        }
      }

      function updatePlayer(dt) {
        var st = state;
        var p = st.player;
        var ix = (keys.right ? 1 : 0) - (keys.left ? 1 : 0) + joy.x;
        var iy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0) + joy.y;
        var len = Math.sqrt(ix * ix + iy * iy);
        if (len > 1) { ix /= len; iy /= len; len = 1; }
        var accel = 1 - Math.pow(0.0002, dt);
        p.vx = lerp(p.vx, ix * TUNE.playerSpeed, accel);
        p.vz = lerp(p.vz, iy * TUNE.playerSpeed, accel);
        p.x += p.vx * dt;
        p.z += p.vz * dt;
        pushOut(p, TUNE.heroR);

        var spd = Math.sqrt(p.vx * p.vx + p.vz * p.vz);
        if (spd > 0.4) {
          p.face = lerpAng(p.face, Math.atan2(p.vx, p.vz), 1 - Math.pow(0.001, dt));
          p.walk += dt * (6 + spd * 1.1);
        } else {
          p.walk += dt * 1.6;
        }
        hero.position.set(p.x, 0, p.z);
        hero.rotation.y = p.face;

        var ud = hero.userData;
        var sw = Math.sin(p.walk);
        var amp = clamp(spd / TUNE.playerSpeed, 0, 1);
        ud.legL.rotation.x = sw * 0.6 * amp;
        ud.legR.rotation.x = -sw * 0.6 * amp;
        ud.armL.rotation.x = -sw * 0.5 * amp;
        ud.armR.rotation.x = sw * 0.5 * amp;
        ud.hips.position.y = 0.9 + Math.abs(Math.cos(p.walk)) * 0.045 * amp;
        ud.cape.rotation.x = -0.18 - Math.min(0.5, spd * 0.05) + Math.sin(p.walk * 0.8) * 0.05;
        ud.mark.rotation.y += dt * 1.4;
        ud.mark.material.opacity = 0.4 + Math.sin(st.time * 4) * 0.12;
        hero.visible = !(st.invuln > 0 && Math.floor(st.time * 14) % 2 === 0);
      }

      function bladeHits() {
        var st = state;
        var t = st.time;
        var n = bladeMeshes.length;
        for (var i = 0; i < n; i++) {
          var bx = bladePos[i * 2], bz = bladePos[i * 2 + 1];
          for (var j = 0; j < enemies.length; j++) {
            var e = enemies[j];
            if (e.dead) continue;
            var rr = e.r + 0.95;
            if (d2(bx, bz, e.x, e.z) > rr * rr) continue;
            if (!(e.bcd[i] > t)) {
              e.bcd[i] = t + TUNE.bladeCd;
              damageEnemy(e, TUNE.bladeDmg, 'blade');
            }          }
        }
        var b = st.boss;
        if (b && !b.dead) {
          var rb = b.r + 1.0;
          for (i = 0; i < n; i++) {
            if (d2(bladePos[i * 2], bladePos[i * 2 + 1], b.x, b.z) > rb * rb) continue;
            if (!(b.bcd[i] > t)) {
              b.bcd[i] = t + TUNE.bladeCd;
              damageBoss(TUNE.bladeDmg);
            }
          }
        }
      }

      function updateEnemies(dt) {
        var st = state;
        var p = st.player;
        for (var i = enemies.length - 1; i >= 0; i--) {
          var e = enemies[i];
          if (e.dead) {
            recycle(e);
            enemies.splice(i, 1);
            continue;
          }
          e.t += dt;
          var dx = p.x - e.x, dz = p.z - e.z;
          var d = Math.sqrt(dx * dx + dz * dz) || 0.001;
          var ux = dx / d, uz = dz / d;
          var spd = e.def.spd * (1 + (st.stage - 1) * 0.06);
          var wob = e.kind === 'goblin' ? Math.sin(e.t * 3.4) * 0.35 : 0;
          var stopR = st.blades > 0 ? Math.max(1.0, orbitRadius() - 0.45) : 0;
          if (d > stopR + 0.22) {
            e.x += (ux * spd - uz * wob) * dt;
            e.z += (uz * spd + ux * wob) * dt;
          } else if (d < stopR - 0.45) {
            e.x -= ux * spd * 0.7 * dt;
            e.z -= uz * spd * 0.7 * dt;
          } else {
            // 칼날 궤도에 막혀 링을 따라 몸을 비비며 압박한다
            var sway = Math.sin(e.t * 2.2) * 0.9;
            e.x += -uz * sway * dt;
            e.z += ux * sway * dt;
          }
          pushOut(e, e.r);

          var m = e.mesh;
          m.position.set(e.x, 0, e.z);
          m.rotation.y = lerpAng(m.rotation.y, Math.atan2(ux, uz), 1 - Math.pow(0.02, dt));
          var ud = m.userData;
          if (ud.legs) {
            var s = Math.sin(e.t * 8);
            ud.legs[0].rotation.x = s * 0.5;
            ud.legs[1].rotation.x = -s * 0.5;
          }
          if (ud.body && (e.kind === 'slime' || e.kind === 'spike')) {
            ud.body.scale.set(1, 0.85 + Math.sin(e.t * 7) * 0.06, 1);
          }
          if (ud.disc) ud.disc.rotation.y += dt * 12;
          if (ud.shield) ud.shield.rotation.z = Math.sin(e.t * 2) * 0.12;
          if (e.hitT > 0) {
            e.hitT -= dt;
            m.scale.setScalar(1.12);
          } else if (m.scale.x !== 1) {
            m.scale.setScalar(1);
          }
          // 몸 충돌
          if (d < e.r + TUNE.heroR) damagePlayer();
        }
        separateEnemies();
      }

      function separateEnemies() {
        for (var i = 0; i < enemies.length; i++) {
          var a = enemies[i];
          if (a.dead) continue;
          for (var j = i + 1; j < enemies.length; j++) {
            var b = enemies[j];
            if (b.dead) continue;
            var dx = b.x - a.x, dz = b.z - a.z;
            var min = (a.r + b.r) * 0.82;
            var dd = dx * dx + dz * dz;
            if (dd < min * min && dd > 0.0001) {
              var dl = Math.sqrt(dd);
              var push = (min - dl) * 0.5;
              var nx = dx / dl, nz = dz / dl;
              a.x -= nx * push; a.z -= nz * push;
              b.x += nx * push; b.z += nz * push;
            }
          }
        }
      }

      function updatePickups(dt) {
        var st = state;
        var p = st.player;
        for (var i = pickups.length - 1; i >= 0; i--) {
          var u = pickups[i];
          u.t += dt;
          var d = Math.sqrt(d2(u.x, u.z, p.x, p.z));
          if (d < 3.4) {
            var k = (1 - d / 3.4) * 7 * dt;
            u.x = lerp(u.x, p.x, clamp(k, 0, 0.4));
            u.z = lerp(u.z, p.z, clamp(k, 0, 0.4));
          }
          u.mesh.position.set(u.x, 0.95 + Math.sin(u.t * 3) * 0.12, u.z);
          u.core.rotation.y += dt * 2.4;
          u.core.rotation.x += dt * 1.1;
          if (u.mesh.userData.plate) {
            u.mesh.userData.plate.lookAt(camera.position.x, u.mesh.position.y, camera.position.z);
          }
          if (d < 0.95) {
            collect(u);
            pickups.splice(i, 1);
          }
        }
      }

      /* ── 업데이트 ───────────────────────────── */
      function update(dt) {
        var st = state;
        st.time += dt;
        if (st.invuln > 0) st.invuln -= dt;
        if (st.comboT > 0) {
          st.comboT -= dt;
          if (st.comboT <= 0) st.combo = 0;
        }
        updatePlayer(dt);
        updateOrbit(dt);
        updateEnemies(dt);
        updateBoss(dt);
        updateShocks(dt);
        updatePickups(dt);
        updateWaves(dt);
        bladeHits();
        fx.update(dt);
        if (st.banner) {
          st.bannerT += dt;
          if (st.bannerT > st.banner.dur) { st.banner = null; hideBanner(); }
        }
      }

      /* ── 카메라 ─────────────────────────────── */
      function updateCamera(dt) {
        var st = state;
        var p = st.player;
        camShake = Math.max(0, camShake - dt * 2.4);
        var fx2 = p.x * 0.3, fz = p.z * 0.3;
        var sh = camShake;
        camera.position.set(
          fx2 + rand(-sh, sh) * 0.45,
          (18 + rand(-sh, sh) * 0.3) * camScale,
          fz + 16.5 * camScale + rand(-sh, sh) * 0.45
        );
        camera.lookAt(fx2, 0.9, fz);
        for (var i = 0; i < clouds.length; i++) {
          clouds[i].position.x += dt * (0.5 + i * 0.08);
          if (clouds[i].position.x > 90) clouds[i].position.x = -90;
        }
      }

      /* ── HUD ────────────────────────────────── */
      function updateHud() {
        var st = state;
        scoreEl.textContent = Arcade.fmtNumber(Math.floor(st.score));
        bestEl.textContent = Arcade.fmtNumber(Math.max(storedBestScore, Math.floor(st.score)));
        var wl = st.phase === 'boss' ? 'BOSS' : st.phase === 'clear' ? 'CLEAR' : (st.wave || 1) + '/' + WAVES_PER_STAGE;
        stageEl.textContent = st.stage + '-' + wl;
        lifeEl.textContent = K.heartStr(Math.max(0, st.hp), 3);
        bladeNumEl.textContent = String(st.blades);
        expEl.style.width = Math.round(100 * clamp(st.exp / st.expNeed, 0, 1)) + '%';
        comboEl.textContent = 'COMBO ×' + st.combo;
        comboEl.classList.toggle('on', st.combo > 1 && st.comboT > 0);
        killsEl.textContent = '처치 ' + Arcade.fmtNumber(st.kills);
        pipsEl.textContent = st.blades + ' / ' + MAX_BLADES;
        radiusEl.textContent = 'Lv ' + st.radLv;
        speedEl.textContent = 'Lv ' + st.spdLv;
        maxEl.textContent = Math.max(st.bestBlades, storedBest) + '개';
      }

      /* ── 프레임 ─────────────────────────────── */
      function frame(ts) {
        if (destroyed) return;
        var dt = Math.min(0.05, (ts - lastTs) / 1000 || 0);
        if (!lastTs) dt = 0;
        lastTs = ts;
        if (state.status === 'playing') {
          update(dt);
        } else {
          state.time += dt;
          fx.update(dt);
          updateOrbit(dt);
        }
        updateCamera(dt);
        renderer.render(scene, camera);
        updateHud();
        rafId = window.requestAnimationFrame(frame);
      }

      /* ── 시작 · 재시작 ──────────────────────── */
      function clearAll() {
        for (var i = 0; i < enemies.length; i++) recycle(enemies[i]);
        enemies.length = 0;
        for (var j = 0; j < pickups.length; j++) scene.remove(pickups[j].mesh);
        pickups.length = 0;
        for (var k = 0; k < shocks.length; k++) scene.remove(shocks[k].mesh);
        shocks.length = 0;
        for (var b = 0; b < bladeMeshes.length; b++) scene.remove(bladeMeshes[b]);
        bladeMeshes.length = 0;
        bladeAge.length = 0;
        bladePos.length = 0;
        if (state && state.boss && state.boss.mesh) scene.remove(state.boss.mesh);
        fx.clear();
      }
      function startRun() {
        clearAll();
        overlay.classList.remove('show');
        hideBanner();
        bossBar.hidden = true;
        stick.hidden = true;
        joy.active = false; joy.x = joy.y = 0; joy.id = -1;
        keys.up = keys.down = keys.left = keys.right = false;
        state = newState();
        hero.position.set(state.player.x, 0, state.player.z);
        hero.rotation.y = state.player.face;
        hero.visible = true;
        camShake = 0;
        for (var i = 0; i < 3; i++) {
          var m = buildBlade();
          m.scale.setScalar(0.15);
          scene.add(m);
          bladeMeshes.push(m);
          bladeAge.push(0);
        }
        recordBest();
        startWave();
      }
      function gameOver() {
        var st = state;
        st.status = 'over';
        st.hp = 0;
        hideBanner();
        bossBar.hidden = true;
        var score = Math.floor(st.score);
        var isRecord = st.bestBlades > storedBest || score > storedBestScore;
        if (score > storedBestScore) {
          storedBestScore = score;
          Arcade.storage.set(BEST_SCORE_KEY, storedBestScore);
        }
        if (st.bestBlades > storedBest) {
          storedBest = st.bestBlades;
          Arcade.storage.set(BEST_KEY, storedBest);
        }
        ovTitle.textContent = 'GAME OVER';
        ovSub.textContent = '칼날이 모두 부러진 뒤 체력이 0이 되었어요';
        ovScore.textContent = Arcade.fmtNumber(score) + '점';
        ovStats.textContent = '처치 ' + Arcade.fmtNumber(st.kills) + ' · 최대 칼날 ' + st.bestBlades +
          '개 · 스테이지 ' + st.stage;
        ovNewRec.hidden = !isRecord;
        overlay.classList.add('show');
      }

      /* ── 입력 ───────────────────────────────── */
      function onKeyDown(e) {
        var c = e.code;
        if (c === 'ArrowUp' || c === 'KeyW') { keys.up = true; e.preventDefault(); }
        else if (c === 'ArrowDown' || c === 'KeyS') { keys.down = true; e.preventDefault(); }
        else if (c === 'ArrowLeft' || c === 'KeyA') { keys.left = true; e.preventDefault(); }
        else if (c === 'ArrowRight' || c === 'KeyD') { keys.right = true; e.preventDefault(); }
      }
      function onKeyUp(e) {
        var c = e.code;
        if (c === 'ArrowUp' || c === 'KeyW') keys.up = false;
        else if (c === 'ArrowDown' || c === 'KeyS') keys.down = false;
        else if (c === 'ArrowLeft' || c === 'KeyA') keys.left = false;
        else if (c === 'ArrowRight' || c === 'KeyD') keys.right = false;
      }
      function resetInput() {
        keys.up = keys.down = keys.left = keys.right = false;
        joy.active = false; joy.id = -1; joy.x = 0; joy.y = 0;
        stick.hidden = true;
      }
      window.addEventListener('keydown', onKeyDown, { signal: ac.signal });
      window.addEventListener('keyup', onKeyUp, { signal: ac.signal });
      window.addEventListener('blur', resetInput, { signal: ac.signal });
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) resetInput();
      }, { signal: ac.signal });

      function stickTo(clientX, clientY, dx, dy) {
        var r = wrap.getBoundingClientRect();
        stick.style.left = (clientX - r.left) + 'px';
        stick.style.top = (clientY - r.top) + 'px';
        var len = Math.sqrt(dx * dx + dy * dy) || 1;
        var k = Math.min(1, len / 62);
        joy.x = dx / len * k;
        joy.y = dy / len * k;
        knob.style.transform = 'translate(' + (dx / len * k * 36).toFixed(1) + 'px,' + (dy / len * k * 36).toFixed(1) + 'px)';
      }
      wrap.addEventListener('pointerdown', function (e) {
        if (state.status !== 'playing') return;
        var t = e.target;
        if (t && t.closest && t.closest('button, a')) return;
        joy.active = true;
        joy.id = e.pointerId;
        joy.ox = e.clientX; joy.oy = e.clientY;
        joy.x = 0; joy.y = 0;
        stick.hidden = false;
        stickTo(e.clientX, e.clientY, 0, 0);
        try { wrap.setPointerCapture(e.pointerId); } catch (err) {}
        e.preventDefault();
      }, { signal: ac.signal });
      wrap.addEventListener('pointermove', function (e) {
        if (!joy.active || e.pointerId !== joy.id) return;
        e.preventDefault();
        stickTo(joy.ox, joy.oy, e.clientX - joy.ox, e.clientY - joy.oy);
      }, { signal: ac.signal });
      function endPointer(e) {
        if (!joy.active || (e && e.pointerId !== undefined && e.pointerId !== joy.id)) return;
        joy.active = false;
        joy.id = -1;
        joy.x = 0; joy.y = 0;
        stick.hidden = true;
        knob.style.transform = 'translate(0,0)';
      }
      wrap.addEventListener('pointerup', endPointer, { signal: ac.signal });
      wrap.addEventListener('pointercancel', endPointer, { signal: ac.signal });
      wrap.addEventListener('lostpointercapture', endPointer, { signal: ac.signal });
      wrap.addEventListener('contextmenu', function (e) { e.preventDefault(); }, { signal: ac.signal });

      retryBtn.addEventListener('click', function () {
        startRun();
        retryBtn.blur();
      }, { signal: ac.signal });

      /* ── 리사이즈 ───────────────────────────── */
      function resize() {
        var w = wrap.clientWidth || 480;
        var ratio = w < 560 ? 0.92 : 0.64;
        var h = Math.round(w * ratio);
        renderer.setSize(w, h, false);
        canvas.style.width = '100%';
        canvas.style.height = '100%';
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        camScale = clamp(1.45 / camera.aspect, 1, 1.6);
      }
      var ro = new ResizeObserver(resize);
      ro.observe(wrap);
      resize();

      startRun();
      lastTs = 0;
      // __BL_HOOK_ANCHOR__
      rafId = window.requestAnimationFrame(frame);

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
