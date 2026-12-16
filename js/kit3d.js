/* 동구 아케이드 — 3D 공용 키트 (Three.js 헬퍼: 캐시 · 파티클 · 스프라이트 · 스카이) */
(function () {
  'use strict';
  var THREE = window.THREE;
  if (!THREE || window.Kit3D) return;

  // 색을 sRGB로 올바르게 해석 (기본 legacy 모드에서는 색이 하얗게 뜬다)
  if (THREE.ColorManagement) THREE.ColorManagement.legacyMode = false;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rand(a, b) { return a + Math.random() * (b - a); }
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

  var geoCache = Object.create(null);
  var matCache = Object.create(null);

  function geo(key, make) {
    if (!geoCache[key]) geoCache[key] = make();
    return geoCache[key];
  }
  function boxGeo(w, h, d) {
    return geo('b' + w + '_' + h + '_' + d, function () { return new THREE.BoxGeometry(w, h, d); });
  }
  function sphereGeo(r, seg) {
    seg = seg || 12;
    return geo('s' + r + '_' + seg, function () { return new THREE.SphereGeometry(r, seg, Math.max(6, seg - 2)); });
  }
  function cylGeo(rt, rb, h, seg) {
    seg = seg || 10;
    return geo('c' + rt + '_' + rb + '_' + h + '_' + seg, function () { return new THREE.CylinderGeometry(rt, rb, h, seg); });
  }
  function coneGeo(r, h, seg) {
    seg = seg || 8;
    return geo('k' + r + '_' + h + '_' + seg, function () { return new THREE.ConeGeometry(r, h, seg); });
  }
  function planeGeo(w, h) {
    return geo('p' + w + '_' + h, function () { return new THREE.PlaneGeometry(w, h); });
  }

  function mat(color, opts) {
    opts = opts || {};
    var key = color + '|' + (opts.emissive || '') + '|' + (opts.rough === undefined ? '' : opts.rough) + '|' + (opts.basic ? 'b' : '') +
      '|' + (opts.opacity === undefined ? '' : opts.opacity) + '|' + (opts.flat ? 'f' : '') + '|' + (opts.side || '') + '|' + (opts.metal || '') + '|' + (opts.emi === undefined ? '' : opts.emi);
    if (!matCache[key]) {
      if (opts.basic) {
        matCache[key] = new THREE.MeshBasicMaterial({
          color: color, transparent: opts.opacity !== undefined,
          opacity: opts.opacity === undefined ? 1 : opts.opacity,
          side: opts.side || THREE.FrontSide,
          depthWrite: opts.opacity === undefined || opts.opacity >= 1
        });
      } else {
        matCache[key] = new THREE.MeshStandardMaterial({
          color: color, roughness: opts.rough === undefined ? 0.75 : opts.rough,
          metalness: opts.metal || 0, flatShading: !!opts.flat,
          side: opts.side || THREE.FrontSide,
          emissive: opts.emissive || 0x000000, emissiveIntensity: opts.emi === undefined ? 1 : opts.emi,
          transparent: opts.opacity !== undefined, opacity: opts.opacity === undefined ? 1 : opts.opacity
        });
      }
    }
    return matCache[key];
  }

  function mesh(g, m) { return new THREE.Mesh(g, m); }
  function box(w, h, d, color, opts) { return new THREE.Mesh(boxGeo(w, h, d), mat(color, opts)); }
  function put(m, x, y, z) { m.position.set(x, y, z); return m; }

  /* ── 캔버스 텍스처 ────────────────────────── */
  function canvasTex(w, h, draw) {
    var cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    draw(cv.getContext('2d'), w, h);
    var tex = new THREE.CanvasTexture(cv);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function glowTexture(inner) {
    return canvasTex(64, 64, function (g) {
      var gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, '#ffffff');
      gr.addColorStop(0.35, inner || 'rgba(255,220,120,.9)');
      gr.addColorStop(1, 'rgba(255,180,60,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    });
  }

  function cloudTexture() {
    return canvasTex(256, 128, function (g) {
      var blobs = [[70, 74, 46], [124, 60, 58], [180, 76, 42], [96, 88, 40], [150, 84, 44]];
      for (var i = 0; i < blobs.length; i++) {
        var b = blobs[i];
        var gr = g.createRadialGradient(b[0] - 8, b[1] - 10, 2, b[0], b[1], b[2]);
        gr.addColorStop(0, 'rgba(255,255,255,0.98)');
        gr.addColorStop(0.55, 'rgba(226,244,255,0.6)');
        gr.addColorStop(1, 'rgba(200,230,255,0)');
        g.fillStyle = gr;
        g.beginPath(); g.arc(b[0], b[1], b[2], 0, Math.PI * 2); g.fill();
      }
    });
  }

  function skyTexture(stops) {
    return canvasTex(64, 512, function (g) {
      var gr = g.createLinearGradient(0, 0, 0, 512);
      for (var i = 0; i < stops.length; i++) gr.addColorStop(stops[i][0], stops[i][1]);
      g.fillStyle = gr; g.fillRect(0, 0, 64, 512);
    });
  }

  function letterTexture(letter, bg, fg) {
    return canvasTex(96, 96, function (g) {
      g.fillStyle = bg || '#ff4fd8';
      g.beginPath(); g.arc(48, 48, 44, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.stroke();
      g.fillStyle = fg || '#ffffff';
      g.font = '900 56px ui-monospace, monospace';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(letter, 48, 52);
    });
  }

  /* ── 렌더러 ───────────────────────────────── */
  function makeRenderer(canvas, opts) {
    opts = opts || {};
    var renderer = new THREE.WebGLRenderer({
      canvas: canvas, antialias: opts.antialias !== false,
      powerPreference: 'high-performance', alpha: !!opts.alpha
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.maxDpr || 1.75));
    renderer.outputEncoding = THREE.sRGBEncoding;
    return renderer;
  }

  /* ── 파티클 풀 ────────────────────────────── */
  function makeParticles(scene, opts) {
    opts = opts || {};
    var max = opts.max || 240;
    var list = [];
    var sharedGeo = opts.geo || boxGeo(1, 1, 1);
    var count = 0;
    function get(color) {
      for (var i = 0; i < list.length; i++) {
        if (!list[i].mesh.visible && list[i].color === color) return list[i];
      }
      if (list.length >= max) {
        for (var j = 0; j < list.length; j++) if (!list[j].mesh.visible) { list[j].color = color; list[j].mesh.material = mat(color, { basic: true }); return list[j]; }
        return null;
      }
      var m = new THREE.Mesh(sharedGeo, mat(color, { basic: true }));
      m.visible = false;
      scene.add(m);
      var p = { mesh: m, color: color, vx: 0, vy: 0, vz: 0, life: 0, max: 1, size: 0.2, gravity: 0, spin: 0, fade: true };
      list.push(p);
      return p;
    }
    return {
      list: list,
      count: function () { return count; },
      burst: function (x, y, z, color, n, power, o) {
        o = o || {};
        for (var i = 0; i < (n || 8); i++) {
          var p = get(color);
          if (!p) return;
          p.mesh.visible = true;
          p.mesh.material = mat(color, { basic: true });
          p.mesh.position.set(x, y, z);
          p.size = rand(o.min || 0.12, o.max || 0.34);
          p.mesh.scale.setScalar(p.size);
          p.mesh.material.opacity = 1;
          p.vx = rand(-1, 1) * power * (o.spreadX || 1);
          p.vy = rand(-0.2, 1) * power * (o.spreadY || 1);
          p.vz = rand(-1, 1) * power * (o.spreadZ === undefined ? 0.4 : o.spreadZ);
          p.gravity = o.gravity === undefined ? 0 : o.gravity;
          p.spin = o.spin === undefined ? 6 : o.spin;
          p.life = p.max = rand(0.3, 0.75) * (o.life || 1);
        }
      },
      update: function (dt) {
        count = 0;
        for (var i = 0; i < list.length; i++) {
          var p = list[i];
          if (!p.mesh.visible) continue;
          count++;
          p.life -= dt;
          if (p.life <= 0) { p.mesh.visible = false; continue; }
          p.vy -= p.gravity * dt;
          p.mesh.position.x += p.vx * dt;
          p.mesh.position.y += p.vy * dt;
          p.mesh.position.z += p.vz * dt;
          p.mesh.rotation.x += dt * p.spin;
          p.mesh.rotation.y += dt * p.spin * 0.8;
          p.mesh.material.opacity = Math.max(0, p.life / p.max);
          p.mesh.scale.setScalar(p.size * (0.55 + p.life / p.max * 0.6));
        }
      },
      clear: function () {
        for (var i = 0; i < list.length; i++) list[i].mesh.visible = false;
      }
    };
  }

  /* ── 화면 HUD 공통 문구 ───────────────────── */
  function heartStr(n, max) {
    max = max || 3;
    var s = '';
    for (var i = 0; i < max; i++) s += i < n ? '♥' : '♡';
    return s;
  }

  window.Kit3D = {
    THREE: THREE, clamp: clamp, lerp: lerp, rand: rand, mulberry: mulberry,
    geo: geo, boxGeo: boxGeo, sphereGeo: sphereGeo, cylGeo: cylGeo, coneGeo: coneGeo, planeGeo: planeGeo,
    mat: mat, mesh: mesh, box: box, put: put,
    canvasTex: canvasTex, glowTexture: glowTexture, cloudTexture: cloudTexture, skyTexture: skyTexture, letterTexture: letterTexture,
    makeRenderer: makeRenderer, makeParticles: makeParticles, heartStr: heartStr
  };
})();
