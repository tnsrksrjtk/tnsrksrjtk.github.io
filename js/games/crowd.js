/* 동구 아케이드 — 게임 10: 왕좌 러너 (탑 로드 스타일 군단 러너)
   · 2026-12-19 개편: 둥글고 부드러운 3D 디자인 · 스테이지별 보스 리디자인 + 보스 직접 공격 · 속도 소폭 감속 + 난이도 상향 · 신규 기믹(회전 해머·불꽃·낙하 바위·가속/감속 구간·방패/자석 버프)
   · 2026-12-19 2차 확장: 보스까지 거리 800m(+140m/스테이지) · 적 체력·공격 빈도·함정 피해·나쁜 문 상향 · 보스 체력/공격 템포 상향 ·
     신규 기믹(좌우 왕복 가시 벽 · 교차 회전 톱날 2연속 · 돌격 기병 · 3중 선택 게이트 · 움직이는/돌격 폭발 배럴 · 낙뢰 · 지뢰 · 복합 패턴) 추가 */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };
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
  var SPEED_BASE = 21.5;   // 기존 24 → 전진 속도를 살짝 감속
  var SPEED_STAGE = 1.35;  // 기존 1.6
  var GOAL_BASE = 800;     // 보스까지 거리 (스테이지 1 · 기존 440m)
  var GOAL_STEP = 140;     // 스테이지마다 늘어나는 거리 (기존 95m)
  var MELEE_Z = -1.25;     // 적 보병이 군단 앞에서 멈춰 싸우는 위치

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  /* ── 부드러운(둥근) 지오메트리 헬퍼 ───────────── */
  function capsuleGeo(key, r, halfLen, seg) {
    seg = seg || 10;
    return K.geo(key, function () {
      var pts = [];
      var n = 5, i, a;
      for (i = 0; i <= n; i++) {
        a = -Math.PI / 2 + (i / n) * (Math.PI / 2);
        pts.push(new THREE.Vector2(Math.max(0.0001, Math.cos(a) * r), -halfLen + Math.sin(a) * r));
      }
      for (i = 0; i <= n; i++) {
        a = (i / n) * (Math.PI / 2);
        pts.push(new THREE.Vector2(Math.max(0.0001, Math.cos(a) * r), halfLen + Math.sin(a) * r));
      }
      return new THREE.LatheGeometry(pts, seg);
    });
  }
  function domeGeo(key, r, seg) {
    seg = seg || 10;
    return K.geo(key, function () {
      return new THREE.SphereGeometry(r, seg, 6, 0, TAU, 0, Math.PI * 0.56);
    });
  }
  function ovalGeo(key, r, sx, sy, sz, seg) {
    seg = seg || 12;
    return K.geo(key, function () {
      var g = new THREE.SphereGeometry(r, seg, Math.max(6, seg - 3));
      g.scale(sx, sy, sz);
      return g;
    });
  }
  function capeGeo(key, w, h) {
    return K.geo(key, function () {
      var g = new THREE.PlaneGeometry(w, h, 4, 5);
      var pos = g.attributes.position;
      for (var i = 0; i < pos.count; i++) {
        var x = pos.getX(i), y = pos.getY(i);
        var u = (x / w) + 0.5;
        var v = (y / h) + 0.5;
        pos.setZ(i, (Math.sin(v * Math.PI) * 0.16 + Math.abs(u - 0.5) * 0.1) * (0.5 + v) * 0.9);
        pos.setX(i, x * (0.72 + 0.4 * v));
      }
      g.computeVertexNormals();
      return g;
    });
  }
  function spearGeo(key) {
    return K.geo(key, function () {
      var pts = [
        new THREE.Vector2(0.0001, -0.56),
        new THREE.Vector2(0.026, -0.54),
        new THREE.Vector2(0.026, 0.36),
        new THREE.Vector2(0.08, 0.47),
        new THREE.Vector2(0.0001, 0.72)
      ];
      return new THREE.LatheGeometry(pts, 6);
    });
  }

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
    var tex = K.canvasTex(256, 112, function (g) {
      g.clearRect(0, 0, 256, 112);
      var gr = g.createLinearGradient(0, 6, 0, 106);
      if (positive) { gr.addColorStop(0, '#63b6ff'); gr.addColorStop(0.5, '#2a7bf0'); gr.addColorStop(1, '#1b4fc0'); }
      else { gr.addColorStop(0, '#ff7384'); gr.addColorStop(0.5, '#e03349'); gr.addColorStop(1, '#a91f36'); }
      g.fillStyle = gr;
      roundRect(g, 6, 6, 244, 100, 30); g.fill();
      g.lineWidth = 8; g.strokeStyle = 'rgba(255,255,255,.96)'; g.stroke();
      g.lineWidth = 2.5; g.strokeStyle = 'rgba(255,255,255,.35)';
      roundRect(g, 15, 15, 226, 82, 22); g.stroke();
      // 부드러운 하이라이트
      var hi = g.createLinearGradient(0, 10, 0, 56);
      hi.addColorStop(0, 'rgba(255,255,255,.34)'); hi.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = hi; roundRect(g, 22, 16, 212, 34, 18); g.fill();
      g.fillStyle = '#ffffff';
      g.shadowColor = 'rgba(0,20,60,.55)'; g.shadowBlur = 8; g.shadowOffsetY = 3;
      g.font = '900 62px ui-monospace, "DejaVu Sans Mono", monospace';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(label, 128, 60);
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
      var bg = g.createLinearGradient(0, 0, 0, 128);
      bg.addColorStop(0, '#cec5ae'); bg.addColorStop(1, '#b5ab91');
      g.fillStyle = bg; g.fillRect(0, 0, 128, 128);
      var cols = ['#c7bda4', '#d6ccb5', '#bdb298', '#cdc2aa', '#c2b79d'];
      for (var y = 0; y < 4; y++) {
        for (var x = 0; x < 4; x++) {
          var ox = (y % 2) * 16;
          var px = (x * 32 + ox) % 128;
          var gr = g.createLinearGradient(0, y * 32, 0, y * 32 + 32);
          gr.addColorStop(0, '#e6ddc7'); gr.addColorStop(0.4, cols[(x * 3 + y * 5) % cols.length]); gr.addColorStop(1, '#a69c84');
          g.fillStyle = gr;
          roundRect(g, px + 1, y * 32 + 1, 30, 30, 11); g.fill();
          if (ox) { roundRect(g, px - 127, y * 32 + 1, 30, 30, 11); g.fill(); }
        }
      }
    });
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2.4, 44);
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

  function glowDiscTex() {
    if (texCache.disc) return texCache.disc;
    var tex = K.canvasTex(64, 64, function (g) {
      var gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,.9)');
      gr.addColorStop(0.55, 'rgba(255,255,255,.35)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    });
    texCache.disc = tex;
    return tex;
  }

  function warnRingTex(key, main, soft) {
    var k = 'wrn_' + key;
    if (texCache[k]) return texCache[k];
    var tex = K.canvasTex(128, 128, function (g) {
      g.clearRect(0, 0, 128, 128);
      var gr = g.createRadialGradient(64, 64, 16, 64, 64, 63);
      gr.addColorStop(0, 'rgba(0,0,0,0)');
      gr.addColorStop(0.55, 'rgba(0,0,0,0)');
      gr.addColorStop(0.78, soft);
      gr.addColorStop(0.92, main);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 63, 0, TAU); g.fill();
      g.strokeStyle = main; g.lineWidth = 8;
      g.beginPath(); g.arc(64, 64, 52, 0, TAU); g.stroke();
      g.strokeStyle = '#ffffff'; g.lineWidth = 2.5;
      g.beginPath(); g.arc(64, 64, 46, 0, TAU); g.stroke();
      g.strokeStyle = main; g.lineWidth = 4; g.setLineDash([9, 7]);
      g.beginPath(); g.arc(64, 64, 35, 0, TAU); g.stroke();
      g.setLineDash([]);
    });
    texCache[k] = tex;
    return tex;
  }

  function stripWarnTex(key, main, soft) {
    var k = 'stp_' + key;
    if (texCache[k]) return texCache[k];
    var tex = K.canvasTex(64, 256, function (g) {
      g.clearRect(0, 0, 64, 256);
      g.fillStyle = 'rgba(26,10,22,.55)'; g.fillRect(0, 0, 64, 256);
      g.fillStyle = soft; g.fillRect(0, 0, 64, 256);
      g.strokeStyle = main; g.lineWidth = 12; g.strokeRect(6, 6, 52, 244);
      g.lineWidth = 9; g.globalAlpha = 0.95;
      for (var y = -32; y < 288; y += 30) {
        g.beginPath(); g.moveTo(2, y + 26); g.lineTo(32, y); g.lineTo(62, y + 26); g.stroke();
      }
      g.globalAlpha = 1; g.strokeStyle = '#ffffff'; g.lineWidth = 3.5;
      g.strokeRect(14, 14, 36, 228);
    });
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 2.2);
    texCache[k] = tex;
    return tex;
  }

  function zoneTex(kind) {
    var key = 'zone' + kind;
    if (texCache[key]) return texCache[key];
    var boost = kind === 'boost';
    var tex = K.canvasTex(128, 256, function (g) {
      g.clearRect(0, 0, 128, 256);
      var gr = g.createLinearGradient(0, 0, 0, 256);
      if (boost) { gr.addColorStop(0, 'rgba(90,195,255,.22)'); gr.addColorStop(0.5, 'rgba(60,160,255,.55)'); gr.addColorStop(1, 'rgba(90,195,255,.22)'); }
      else { gr.addColorStop(0, 'rgba(190,120,255,.2)'); gr.addColorStop(0.5, 'rgba(150,90,255,.5)'); gr.addColorStop(1, 'rgba(190,120,255,.2)'); }
      g.fillStyle = gr; roundRect(g, 4, 4, 120, 248, 34); g.fill();
      g.strokeStyle = boost ? 'rgba(200,244,255,.95)' : 'rgba(232,205,255,.95)'; g.lineWidth = 6;
      roundRect(g, 5, 5, 118, 246, 32); g.stroke();
      g.fillStyle = boost ? 'rgba(224,249,255,.95)' : 'rgba(244,224,255,.95)';
      for (var i = 0; i < 4; i++) {
        var y = 34 + i * 58;
        g.beginPath(); g.moveTo(24, y + 28); g.lineTo(64, y); g.lineTo(104, y + 28);
        g.lineTo(104, y + 44); g.lineTo(64, y + 16); g.lineTo(24, y + 44); g.closePath(); g.fill();
      }
    });
    texCache[key] = tex;
    return tex;
  }

  function fireballTex(key, hot, mid) {
    var k = 'fb_' + key;
    if (texCache[k]) return texCache[k];
    var tex = K.canvasTex(96, 96, function (g) {
      g.clearRect(0, 0, 96, 96);
      var gr = g.createRadialGradient(48, 48, 3, 48, 48, 46);
      gr.addColorStop(0, '#ffffff');
      gr.addColorStop(0.22, hot);
      gr.addColorStop(0.62, mid);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(48, 48, 46, 0, TAU); g.fill();
    });
    texCache[k] = tex;
    return tex;
  }

  function warnMarkTex(key, main) {
    var k = 'wmk_' + key;
    if (texCache[k]) return texCache[k];
    var tex = K.canvasTex(96, 96, function (g) {
      g.clearRect(0, 0, 96, 96);
      g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 10;
      g.beginPath();
      g.moveTo(48, 88); g.lineTo(6, 18); g.lineTo(90, 18); g.closePath();
      g.fillStyle = main; g.fill();
      g.shadowBlur = 0;
      g.lineWidth = 7; g.strokeStyle = '#ffffff'; g.stroke();
      g.fillStyle = '#ffffff';
      g.font = '900 44px ui-monospace, monospace';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('!', 48, 42);
    });
    texCache[k] = tex;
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

  /* ── 보스 정의 (스테이지별 외형 · 색감 · 패턴) ── */
  var BOSS_DEFS = [
    {
      name: '강철 폭군 왕', armor: 0x5a6478, armor2: 0x9aa8c0, cloth: 0x7a2230, gold: 0xffc83d,
      glow: 0xff7a4a, warn: '#ff5a3a', warnSoft: 'rgba(255,96,64,.46)', eye: 0xffe27a, auraCol: 0xff4a5a,
      weapon: 'hammer', crown: 'knight'
    },
    {
      name: '화염 마왕', armor: 0x7a2a20, armor2: 0xd65a2c, cloth: 0x3a0d16, gold: 0xffb03a,
      glow: 0xff9a2a, warn: '#ff8a1c', warnSoft: 'rgba(255,148,44,.44)', eye: 0xfff2a8, auraCol: 0xff7a2a,
      weapon: 'staff', crown: 'horns'
    },
    {
      name: '빙결 암흑 왕', armor: 0x2c3a6e, armor2: 0x6f8ce0, cloth: 0x1a1040, gold: 0xa9e8ff,
      glow: 0x7ae8ff, warn: '#28d8ff', warnSoft: 'rgba(96,214,255,.46)', eye: 0xb8f6ff, auraCol: 0x7df3ff,
      weapon: 'scepter', crown: 'crystal'
    }
  ];
  var BOSS_PATTERNS = [
    ['columns', 'meteor', 'charge'],
    ['meteor', 'columns', 'meteor', 'charge'],
    ['columns', 'summon', 'meteor', 'charge']
  ];

  /* ── 게임 등록 ─────────────────────────────── */
  Arcade.register({
    id: 'crowd',
    title: '왕좌 러너',
    emoji: '👑',
    theme: 'crowd',
    tags: ['군단', '러너'],
    desc: '중세 초원길을 군단과 함께 질주! 둥글고 부드러워진 3D 군단 러너 — 움직이는 문·3중 선택 게이트·회전 해머·불꽃·낙하 바위·왕복 가시 벽·교차 톱날·돌격 기병·낙뢰·지뢰·폭발 배럴·가속/감속 구간·방패/자석 버프를 활용해 직접 공격해 오는 스테이지별 보스를 돌파하고 업그레이드 카드를 고르세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '명'; },
    controls: '←→/AD 이동 · 화면 드래그 (모바일: 좌우 버튼/드래그)',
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
              '<p class="sub">군단을 불리고 적을 돌파해 왕좌로! 부드러운 3D 군단 러너</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">병력</span><span class="val" id="cw-count">12</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="cw-best">0</span></div>' +
              '<div class="pill"><span class="lbl">스테이지</span><span class="val" id="cw-stage">1</span></div>' +
              '<div class="pill"><span class="lbl">거리</span><span class="val" id="cw-dist">0/800m</span></div>' +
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
                '<span class="cw-mini time" id="cw-mini-dist">0 / 800m</span>' +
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
            '<p class="cw-hint">PC: <span class="kbd">←</span><span class="kbd">→</span> / <span class="kbd">A</span><span class="kbd">D</span> 이동 · 모바일: 버튼 또는 화면 드래그 · 보스 공격은 붉은 경고를 보고 옆으로 피하세요!</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      // 밝아진 화면에서도 배너·보스 이름이 잘 읽히도록 (crowd.js 전용 스코프 스타일)
      var cwStyle = document.createElement('style');
      cwStyle.textContent =
        '.cw-stage-wrap .cw-banner{left:50%;right:auto;transform:translateX(-50%);width:max-content;max-width:94%;' +
        'padding:3px 16px;border-radius:999px;background:rgba(9,14,44,.5);backdrop-filter:blur(2px);' +
        '-webkit-backdrop-filter:blur(2px);text-shadow:0 2px 0 rgba(0,0,0,.6),0 0 18px rgba(0,0,0,.5);}' +
        '.cw-stage-wrap .cw-banner.stage,.cw-stage-wrap .cw-banner.boss,.cw-stage-wrap .cw-banner.clear{background:rgba(9,14,44,.62)}' +
        '.cw-stage-wrap .cw-bossbar .lbl{padding:3px 9px;border-radius:999px;background:rgba(8,12,40,.74);' +
        'text-shadow:0 1px 2px rgba(0,0,0,.8);color:#ffe27a;}';
      root.appendChild(cwStyle);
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
      var bossLbl = bossbar.querySelector('.lbl');
      var bossfill = $('cw-bossfill');
      var upgradeEl = $('cw-upgrade');

      /* ── 씬 ─────────────────────────────────── */
      var renderer = K.makeRenderer(canvas, { maxDpr: 1.6 });
      renderer.setSize(W, H, false);

      var scene = new THREE.Scene();
      scene.background = new THREE.Color(0xa8d6f0);
      scene.fog = new THREE.Fog(0xd2e9f5, 85, 215);

      var camera = new THREE.PerspectiveCamera(58, W / H, 0.3, 900);
      camera.position.set(0, 5.6, 9.4);
      camera.lookAt(0, 1.2, -17);

      var hemi = new THREE.HemisphereLight(0xe4f3ff, 0x5a7a4a, 0.95);
      scene.add(hemi);
      var sun = new THREE.DirectionalLight(0xfff4d6, 1.12);
      sun.position.set(-35, 55, -45);
      scene.add(sun);

      /* 하늘 · 구름 · 원경 산 · 먼 성 */
      var skyGroup = new THREE.Group();
      scene.add(skyGroup);
      var skyMat = new THREE.MeshBasicMaterial({ map: K.skyTexture([[0, '#4f94dc'], [0.42, '#9fd2f2'], [0.76, '#e4f1f8'], [1, '#fff3d9']]), fog: false, depthWrite: false });
      var skyPlane = new THREE.Mesh(new THREE.PlaneGeometry(1100, 520), skyMat);
      skyPlane.position.set(0, 150, -470);
      skyGroup.add(skyPlane);

      var sunDisc = new THREE.Mesh(K.sphereGeo(18, 18), K.mat(0xfff6c8, { basic: true }));
      sunDisc.position.set(-120, 130, -430);
      skyGroup.add(sunDisc);

      var clouds = [];
      var cloudTex = K.cloudTexture();
      for (var ci = 0; ci < 12; ci++) {
        var cl = new THREE.Mesh(K.planeGeo(70, 34), new THREE.MeshBasicMaterial({ map: cloudTex, transparent: true, opacity: rand(0.65, 0.9), depthWrite: false, fog: false }));
        cl.position.set(rand(-260, 260), rand(52, 104), rand(-385, -228));
        cl.userData.sp = rand(1.2, 3.4);
        cl.scale.setScalar(rand(0.75, 1.15));
        skyGroup.add(cl);
        clouds.push(cl);
      }

      var mountains = new THREE.Group();
      scene.add(mountains);
      var hillGeo = K.geo('cwHill', function () { return new THREE.SphereGeometry(1, 12, 7, 0, TAU, 0, Math.PI * 0.53); });
      for (var mi = 0; mi < 24; mi++) {
        var mh = rand(26, 58), mr = rand(36, 68);
        var mt = new THREE.Mesh(hillGeo, K.mat(mi % 3 === 0 ? 0x5f8a78 : mi % 3 === 1 ? 0x527b6a : 0x6a9a84, { rough: 1 }));
        mt.scale.set(mr, mh, mr * 0.7);
        mt.position.set(rand(-330, 330), -6, rand(-380, -250));
        mt.rotation.y = rand(0, TAU);
        mountains.add(mt);
      }

      function makeFarCastle(x, z, s) {
        var g = new THREE.Group();
        var base = new THREE.Mesh(K.cylGeo(16, 19, 20, 16), K.mat(0x9db3cc, { rough: 1 }));
        base.position.y = 10; g.add(base);
        for (var i = 0; i < 3; i++) {
          var tw = new THREE.Mesh(K.cylGeo(4.4, 5.4, 28 + i * 6, 14), K.mat(0xa7bcd6, { rough: 1 }));
          tw.position.set(-14 + i * 14, 14 + i * 3, 0); g.add(tw);
          var rf = new THREE.Mesh(K.coneGeo(6.4, 13 + i * 2, 14), K.mat(0x7189c8, { rough: 0.85 }));
          rf.position.set(tw.position.x, 28 + i * 6 + 6 + i, 0); g.add(rf);
        }
        g.position.set(x, 0, z); g.scale.setScalar(s);
        scene.add(g);
      }
      makeFarCastle(-165, -305, 2.2);
      makeFarCastle(175, -335, 2.6);

      /* 땅 · 돌길 · 둥근 연석 */
      var ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 1100), K.mat(0x5aa04a, { rough: 1 }));
      ground.rotation.x = -Math.PI / 2;
      ground.position.set(0, -0.08, -300);
      scene.add(ground);

      var roadTex = stoneTexture();
      try { roadTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); } catch (e) {}
      var road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W, 620), new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.95, metalness: 0 }));
      road.rotation.x = -Math.PI / 2;
      road.position.set(0, 0, -290);
      scene.add(road);

      var curbGeo = K.geo('cwCurb', function () { var c = new THREE.CylinderGeometry(0.3, 0.3, 620, 8); c.rotateX(Math.PI / 2); return c; });
      var curbMat = K.mat(0xe0d9c4, { rough: 0.9 });
      var edgeL = new THREE.Mesh(curbGeo, curbMat);
      edgeL.position.set(-ROAD_W / 2 + 0.1, 0.16, -290);
      scene.add(edgeL);
      var edgeR = edgeL.clone(); edgeR.position.x = ROAD_W / 2 - 0.1; scene.add(edgeR);

      /* 성벽 · 탑 (부드러운 원형 실루엣) */
      function makeWallSeg(side) {
        var g = new THREE.Group();
        var banner = new THREE.Mesh(K.planeGeo(1.7, 2.5), K.mat(0x2a5fc0, { side: THREE.DoubleSide, rough: 0.85 }));
        banner.position.set(-0.9 * side, 1.9, 0);
        banner.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        g.add(banner);
        var trim = new THREE.Mesh(K.planeGeo(1.8, 0.3), K.mat(0xffc83d, { side: THREE.DoubleSide, rough: 0.5, metal: 0.4 }));
        trim.position.set(-0.92 * side, 3.05, 0);
        trim.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        g.add(trim);
        var wallGeo = K.geo('cwWallG', function () { var c = new THREE.CylinderGeometry(1.35, 1.55, 12, 10, 1); c.rotateX(Math.PI / 2); return c; });
        var base = new THREE.Mesh(wallGeo, K.mat(0xa7a090, { rough: 0.95 }));
        base.position.y = 1.35; g.add(base);
        for (var i = 0; i < 2; i++) {
          var c2 = new THREE.Mesh(K.sphereGeo(0.8, 8), K.mat(0xb8b1a0, { rough: 0.92 }));
          c2.position.set(0, 2.95, -3.0 + i * 6.0); g.add(c2);
        }
        return g;
      }

      function makeTower() {
        var g = new THREE.Group();
        var body = new THREE.Mesh(K.cylGeo(1.7, 1.9, 7.4, 14), K.mat(0xa39b8a, { rough: 0.95 }));
        body.position.y = 3.7; g.add(body);
        var ring = new THREE.Mesh(K.cylGeo(2.0, 2.0, 0.45, 14), K.mat(0x8b8474, { rough: 0.95 }));
        ring.position.y = 7.5; g.add(ring);
        var roof = new THREE.Mesh(K.coneGeo(2.35, 2.9, 14), K.mat(0x2f5cb8, { rough: 0.7 }));
        roof.position.y = 9.15; g.add(roof);
        var finial = new THREE.Mesh(K.sphereGeo(0.3, 10), K.mat(0xffc83d, { metal: 0.6, rough: 0.3 }));
        finial.position.y = 10.7; g.add(finial);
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

      /* 나무 · 바위 · 덤불 · 꽃 */
      function makeTree(scale) {
        var g = new THREE.Group();
        var trunk = new THREE.Mesh(K.cylGeo(0.2 * scale, 0.34 * scale, 2.4 * scale, 10), K.mat(0x6a4a2c, { rough: 0.95 }));
        trunk.position.y = 1.2 * scale; g.add(trunk);
        var leafCols = [0x3f8a4a, 0x4a9a54, 0x357a44];
        var blobs = [[0, 3.4, 0, 1.6], [-0.8, 2.95, 0.25, 1.1], [0.75, 3.05, -0.2, 1.05]];
        for (var i = 0; i < blobs.length; i++) {
          var b = blobs[i];
          var leaf = new THREE.Mesh(K.sphereGeo(1, 9), K.mat(leafCols[i % 3], { rough: 0.9 }));
          leaf.scale.setScalar(b[3] * scale);
          leaf.position.set(b[0] * scale, b[1] * scale, b[2] * scale);
          g.add(leaf);
        }
        return g;
      }
      var trees = [];
      for (var tri = 0; tri < 18; tri++) {
        var tr = makeTree(rand(0.9, 1.5));
        tr.position.set((tri % 2 ? 1 : -1) * rand(ROAD_W / 2 + 5.2, ROAD_W / 2 + 14), 0, -tri * 21 - rand(0, 9));
        scene.add(tr);
        trees.push(tr);
      }
      var rocks = [];
      for (var ri = 0; ri < 14; ri++) {
        var rk = new THREE.Mesh(K.sphereGeo(1, 8), K.mat(ri % 3 ? 0xa8aaa0 : 0x98a092, { rough: 0.95 }));
        rk.scale.set(rand(0.5, 1.2), rand(0.35, 0.7), rand(0.5, 1.1));
        rk.position.set((ri % 2 ? 1 : -1) * rand(ROAD_W / 2 + 1.2, ROAD_W / 2 + 4.4), 0.2, -ri * 27 - rand(0, 12));
        rk.rotation.y = rand(0, TAU);
        scene.add(rk);
        rocks.push(rk);
      }
      var bushes = [];
      var bushCols = [0x4f9a50, 0x5aa85a, 0x479048, 0x63b364];
      for (var bi0 = 0; bi0 < 20; bi0++) {
        var bs = new THREE.Group();
        var bn = 1 + Math.floor(rand(0, 1.8));
        for (var bj = 0; bj < bn; bj++) {
          var bb = new THREE.Mesh(K.sphereGeo(1, 8), K.mat(bushCols[(bi0 + bj) % bushCols.length], { rough: 0.92 }));
          var bsc = rand(0.35, 0.62);
          bb.scale.set(bsc * 1.25, bsc, bsc * 1.15);
          bb.position.set(rand(-0.4, 0.4), bsc * 0.72, rand(-0.3, 0.3));
          bs.add(bb);
          if ((bi0 + bj) % 4 === 0) {
            var fl = new THREE.Mesh(K.sphereGeo(0.08, 6), K.mat([0xffe27a, 0xff9fb8, 0xffffff, 0xffb86a][(bi0 + bj) % 4], { basic: true }));
            fl.position.set(bb.position.x + rand(-0.2, 0.2), bb.position.y + bsc * 0.8, bb.position.z + rand(-0.2, 0.2));
            bs.add(fl);
          }
        }
        bs.position.set((bi0 % 2 ? 1 : -1) * rand(ROAD_W / 2 + 0.6, ROAD_W / 2 + 9), 0, -bi0 * 19 - rand(0, 8));
        scene.add(bs);
        bushes.push(bs);
      }

      /* ── 아군 군단 (인스턴싱 · 둥근 실루엣) ──── */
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

      var bodyMesh = inst(capsuleGeo('cwUBody', 0.175, 0.19, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0.25 }), MAX_UNITS);
      var headMesh = inst(K.sphereGeo(0.145, 8), K.mat(0xf0c8a0, { rough: 0.7 }), MAX_UNITS);
      var helmMesh = inst(domeGeo('cwUHelm', 0.17, 8), K.mat(0xd6dfee, { metal: 0.6, rough: 0.32 }), MAX_UNITS);
      var brimMesh = inst(K.geo('cwUBrim', function () { var t = new THREE.TorusGeometry(0.168, 0.036, 6, 14); t.rotateX(Math.PI / 2); return t; }), K.mat(0xb9c6da, { metal: 0.6, rough: 0.35 }), MAX_UNITS);
      var capeMesh = inst(capeGeo('cwUCape', 0.5, 0.55), K.mat(0x1e3f9e, { basic: false, side: THREE.DoubleSide, rough: 0.9 }), MAX_UNITS);
      var legLMesh = inst(capsuleGeo('cwULeg', 0.062, 0.1, 6), K.mat(0x1d2b52, { rough: 0.8 }), MAX_UNITS);
      var legRMesh = inst(capsuleGeo('cwULeg', 0.062, 0.1, 6), K.mat(0x1d2b52, { rough: 0.8 }), MAX_UNITS);
      var spearMesh = inst(spearGeo('cwUSpear'), K.mat(0xd8c090, { metal: 0.45, rough: 0.4 }), MAX_UNITS);
      var shieldMesh = inst(ovalGeo('cwUShield', 1, 0.19, 0.25, 0.06, 10), K.mat(0x2f6fe0, { metal: 0.4, rough: 0.45 }), MAX_UNITS);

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

      /* 군단장(플레이어) — 둥근 갑옷 · 펄럭이는 망토 */
      var lord = new THREE.Group();
      (function () {
        var armor = K.mat(0x2f6fe0, { metal: 0.45, rough: 0.4 });
        var armor2 = K.mat(0x5a94ff, { metal: 0.4, rough: 0.32 });
        var gold = K.mat(0xffcf3d, { metal: 0.7, rough: 0.28, emissive: 0x4a3300, emi: 0.35 });
        var skin = K.mat(0xf3cca2, { rough: 0.7 });
        var red = K.mat(0xc0392b, { side: THREE.DoubleSide, rough: 0.75 });
        var dark = K.mat(0x1d2b52, { rough: 0.8 });
        var steel = K.mat(0xdfe8f4, { metal: 0.8, rough: 0.2 });

        var body = new THREE.Mesh(capsuleGeo('cwLordBody', 0.27, 0.25, 12), armor);
        body.position.y = 1.0; lord.add(body);
        var chest = new THREE.Mesh(ovalGeo('cwLordChest', 1, 0.24, 0.22, 0.16, 12), armor2);
        chest.position.set(0, 1.12, 0.16); lord.add(chest);
        var belt = new THREE.Mesh(K.geo('cwLordBelt', function () { var t = new THREE.TorusGeometry(0.28, 0.055, 8, 18); t.rotateX(Math.PI / 2); return t; }), gold);
        belt.position.y = 0.8; lord.add(belt);
        var shL = new THREE.Mesh(ovalGeo('cwLordSh', 0.14, 1, 0.85, 1, 10), armor2);
        shL.position.set(-0.33, 1.27, 0); lord.add(shL);
        var shR = shL.clone(); shR.position.x = 0.33; lord.add(shR);
        var armL = new THREE.Mesh(capsuleGeo('cwLordArm', 0.085, 0.16, 8), armor2);
        armL.position.set(-0.36, 1.0, 0); armL.rotation.z = 0.16; lord.add(armL);
        var armR = new THREE.Mesh(capsuleGeo('cwLordArm', 0.085, 0.16, 8), armor2);
        armR.position.set(0.36, 1.0, 0); armR.rotation.z = -0.16; lord.add(armR);

        var head = new THREE.Mesh(K.sphereGeo(0.19, 14), skin);
        head.position.y = 1.5; lord.add(head);
        var helm = new THREE.Mesh(domeGeo('cwLordHelm', 0.215, 12), steel);
        helm.position.y = 1.53; lord.add(helm);
        var crown = new THREE.Mesh(K.geo('cwLordCrown', function () { var t = new THREE.TorusGeometry(0.17, 0.05, 8, 16); t.rotateX(Math.PI / 2); return t; }), gold);
        crown.position.y = 1.72; lord.add(crown);
        for (var gi = 0; gi < 3; gi++) {
          var gem = new THREE.Mesh(K.sphereGeo(0.04, 6), gold);
          gem.position.set(-0.1 + gi * 0.1, 1.79, 0.1); lord.add(gem);
        }

        var cape = new THREE.Mesh(capeGeo('cwLordCape', 0.68, 0.95), red);
        cape.position.set(0, 0.98, 0.22);
        cape.rotation.x = -0.12;
        lord.add(cape);
        var capeTrim = new THREE.Mesh(K.geo('cwLordCapeTrim', function () { return new THREE.TorusGeometry(0.16, 0.03, 6, 14); }), gold);
        capeTrim.position.set(0, 0.62, 0.3); capeTrim.rotation.x = Math.PI / 2; lord.add(capeTrim);

        var legL = new THREE.Mesh(capsuleGeo('cwLordLeg', 0.075, 0.13, 8), dark);
        legL.position.set(-0.14, 0.38, 0); lord.add(legL);
        var legR = new THREE.Mesh(capsuleGeo('cwLordLeg', 0.075, 0.13, 8), dark);
        legR.position.set(0.14, 0.38, 0); lord.add(legR);

        var sword = new THREE.Group();
        var blade = new THREE.Mesh(ovalGeo('cwLordBlade', 1, 0.05, 0.5, 0.028, 8), steel);
        blade.position.y = 0.4; sword.add(blade);
        var tip = new THREE.Mesh(K.coneGeo(0.045, 0.16, 8), steel);
        tip.position.y = 0.95; sword.add(tip);
        var guard = new THREE.Mesh(capsuleGeo('cwLordGuard', 0.03, 0.1, 6), gold);
        guard.rotation.z = Math.PI / 2; guard.position.y = -0.06; sword.add(guard);
        var grip = new THREE.Mesh(K.cylGeo(0.035, 0.035, 0.24, 8), K.mat(0x4a2a18, { rough: 0.9 }));
        grip.position.y = -0.2; sword.add(grip);
        sword.position.set(0.42, 1.08, 0.02);
        sword.rotation.z = -0.34;
        lord.add(sword);

        var ring = new THREE.Mesh(K.geo('lordRing', function () { return new THREE.TorusGeometry(0.64, 0.05, 8, 24); }), K.mat(0xffe27a, { basic: true }));
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.06;
        lord.add(ring);
        lord.userData.legL = legL;
        lord.userData.legR = legR;
        lord.userData.cape = cape;
        lord.userData.sword = sword;
        lord.userData.crown = crown;
      })();
      lord.position.set(0, 0, 0.3);
      lord.scale.setScalar(0.88);
      scene.add(lord);

      // 방패 버블 · 자석 링 (버프 활성 시 표시)
      var bubbleMat = new THREE.MeshBasicMaterial({ color: 0x7fd0ff, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
      var bubble = new THREE.Mesh(K.geo('cwBubble', function () { return new THREE.SphereGeometry(1, 20, 12); }), bubbleMat);
      bubble.scale.set(3.6, 2.0, 3.3);
      bubble.visible = false;
      scene.add(bubble);
      var magnetRingMat = new THREE.MeshBasicMaterial({ color: 0xd86bff, transparent: true, opacity: 0.8, depthWrite: false });
      var magnetRing = new THREE.Mesh(K.geo('cwMagRing', function () { return new THREE.TorusGeometry(2.7, 0.08, 8, 26); }), magnetRingMat);
      magnetRing.rotation.x = Math.PI / 2;
      magnetRing.visible = false;
      scene.add(magnetRing);
      var magnetRing2 = new THREE.Mesh(K.geo('cwMagRing2', function () { return new THREE.TorusGeometry(2.1, 0.06, 8, 22); }), magnetRingMat);
      magnetRing2.visible = false;
      scene.add(magnetRing2);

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

      /* 파티클 (둥근 점) */
      var fx = K.makeParticles(scene, { max: 320, geo: K.sphereGeo(0.5, 8) });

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
        giant: { color: 0xffc83d, label: '거인 병사', bg: 'rgba(120,80,8,.94)', border: '#ffe27a' },
        shield: { color: 0x4aa8ff, label: '방패', bg: 'rgba(10,52,112,.94)', border: '#a9e0ff' },
        magnet: { color: 0xd05cff, label: '자석', bg: 'rgba(82,22,122,.94)', border: '#f0b3ff' }
      };

      function groundPlane(w, h, tex, opacity) {
        var mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: opacity, depthWrite: false, side: THREE.DoubleSide });
        var key = 'cwGP' + w + '_' + h;
        var m = new THREE.Mesh(K.geo(key, function () { return new THREE.PlaneGeometry(w, h); }), mat);
        m.rotation.x = -Math.PI / 2;
        return m;
      }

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
      var bossAtks = [];     // 보스 공격 경고/투사체/충격파
      var zones = [];        // 가속/감속 구간
      var targetList = [];

      function newState() {
        return {
          status: 'playing', stage: 1, time: 0,
          count: 12, peak: 12, best: storedBest,
          x: 0, crowdX: 0, steer: 0,
          speed: SPEED_BASE + SPEED_STAGE, traveled: 0, goal: GOAL_BASE,
          banner: null, bannerT: 0, hitCd: 0, clearT: 0,
          arrowsT: 0, clashT: 0, bossPhase: false, ox: 0,
          fireT: 0, rapidT: 0, giantT: 0, shieldT: 0, magnetT: 0, boostT: 0, slowT: 0,
          shake: 0,
          up: { troops: 0, power: 0, speed: 0 }
        };
      }

      function applyShake(v) { state.shake = Math.max(state.shake || 0, v); }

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

      function soften(n) {
        var v = n;
        if (state.giantT > 0) v *= 0.5;
        if (state.shieldT > 0) v *= 0.5;
        return Math.max(1, Math.round(v));
      }

      function hurtCrowd(n, msg) {
        if (!state || state.status !== 'playing') return;
        var lose = Math.min(state.count, soften(Math.max(1, Math.round(n))));
        if (lose <= 0) return;
        setCount(state.count - lose);
        for (var i = 0; i < 8; i++) fx.burst(state.crowdX + rand(-1.6, 1.6), rand(0.4, 1.6), rand(0.5, 3), 0xff6a7a, 7, 8, { gravity: 6 });
        if (msg) banner(msg + ' −' + lose + '명', 'lose', 1.05);
        updateHud();
        if (state.count <= 0) gameOver(msg || '보스의 공격에 군단이 무너졌습니다');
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
        var postMat = K.mat(positive ? 0x4f86f0 : 0xd0424f, { metal: 0.45, rough: 0.4 });
        var trimMat = K.mat(0xffe27a, { metal: 0.6, rough: 0.3 });
        var postGeo = capsuleGeo('cwGatePost', 0.15, 1.5, 10);
        var pl = new THREE.Mesh(postGeo, postMat); pl.position.set(-2.42, 1.7, 0); g.add(pl);
        var pr = new THREE.Mesh(postGeo, postMat); pr.position.set(2.42, 1.7, 0); g.add(pr);
        var capL = new THREE.Mesh(K.sphereGeo(0.24, 10), trimMat); capL.position.set(-2.42, 3.38, 0); g.add(capL);
        var capR = capL.clone(); capR.position.x = 2.42; g.add(capR);
        var footL = new THREE.Mesh(ovalGeo('cwGateFoot', 0.28, 1.15, 0.42, 1.15, 10), postMat); footL.position.set(-2.42, 0.16, 0); g.add(footL);
        var footR = footL.clone(); footR.position.x = 2.42; g.add(footR);
        var bar = new THREE.Mesh(capsuleGeo('cwGateBar', 0.16, 2.28, 10), postMat);
        bar.rotation.z = Math.PI / 2; bar.position.set(0, 3.44, 0); g.add(bar);
        var label = new THREE.Mesh(K.geo('cwGateLabel', function () { return new THREE.PlaneGeometry(4.7, 2.06); }), new THREE.MeshBasicMaterial({
          map: gateTexture(opLabel(op, v), positive), transparent: true, side: THREE.DoubleSide, depthWrite: false
        }));
        label.position.set(0, 2.14, 0.06); g.add(label);
        var glowMat = new THREE.MeshBasicMaterial({ color: positive ? 0x4a90ff : 0xff4455, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });
        var glow = new THREE.Mesh(K.geo('cwGateGlow', function () { return new THREE.PlaneGeometry(5.2, 4.8); }), glowMat);
        glow.position.set(0, 2.1, -0.1); g.add(glow);
        var discMat = new THREE.MeshBasicMaterial({ map: glowDiscTex(), color: positive ? 0x4a90ff : 0xff4455, transparent: true, opacity: 0.5, depthWrite: false });
        var disc = new THREE.Mesh(K.geo('cwGateDisc', function () { return new THREE.PlaneGeometry(5.6, 3.6); }), discMat);
        disc.rotation.x = -Math.PI / 2; disc.position.set(0, 0.045, 0); g.add(disc);
        if (opts.sx) g.scale.x = opts.sx;
        var z0 = -FAR - (opts.zOff || 0);
        g.position.set(x, 0, z0);
        if (opts.moving) {
          var arrow = makeTextSprite('◀ ▶', 'rgba(28,34,88,.9)', '#ffe27a', 1.9);
          arrow.position.set(0, 4.32, 0.05); g.add(arrow);
        }
        scene.add(g);
        var gate = {
          mesh: g, x: x, z: z0, prevZ: z0, op: op, v: v, positive: positive, label: label, glow: glow, disc: disc, discMat: discMat,
          applied: false, t: opts.t0 === undefined ? rand(0, 6) : opts.t0, halfW: opts.halfW || 2.45, zOff: opts.zOff || 0,
          moving: !!opts.moving, baseX: x, amp: opts.amp || 2.0, spd: opts.spd || rand(0.9, 1.4), phase: opts.phase || rand(0, TAU)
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
        if (gain > 0) SND.play('pickup'); else if (gain < 0) SND.play('wrong');
        if (gain > 0) banner('+ ' + gain + '명 합류!  (' + val + ')', 'gain', 1.1);
        else if (gain < 0) banner('− ' + (-gain) + '명 탈락  (' + val + ')', 'lose', 1.1);
        else banner(val, 'gain', 0.9);
        updateHud();
        if (state.count <= 0) gameOver('군단이 전멸했습니다');
      }

      function updateGates(dt, scroll) {
        var crossed = [];
        for (var i = gates.length - 1; i >= 0; i--) {
          var gt = gates[i];
          gt.prevZ = gt.z;
          gt.z += scroll;
          gt.t += dt;
          gt.mesh.position.z = gt.z;
          if (gt.moving) {
            gt.x = clamp(gt.baseX + Math.sin(gt.t * gt.spd + gt.phase) * gt.amp, -4.0, 4.0);
            gt.mesh.position.x = gt.x;
          }
          gt.glow.material.opacity = 0.12 + 0.07 * Math.sin(gt.t * 4);
          gt.discMat.opacity = 0.4 + 0.14 * Math.sin(gt.t * 3.4);
          gt.label.position.y = 2.14 + Math.sin(gt.t * 2.4) * 0.06;
          if (!gt.applied && gt.prevZ < 0 && gt.z >= 0) crossed.push(gt);
          if (gt.z > 26) removeGate(i);
        }
        // 같은 줄에 나란히 선 문(2문·3중 문)은 이번 프레임에 함께 통과한다 → 가장 가까운 문 하나만 적용
        if (crossed.length) {
          var extra = state.magnetT > 0 ? 0.9 : 0;
          var pick = null, pickD = 1e9;
          for (var c = 0; c < crossed.length; c++) {
            var cg = crossed[c];
            var d = Math.abs(state.x - cg.x);
            if (d <= cg.halfW + extra && d < pickD) { pick = cg; pickD = d; }
          }
          for (var c2 = 0; c2 < crossed.length; c2++) crossed[c2].applied = true;
          if (pick) applyGate(pick);
        }
      }

      function removeGate(i) {
        var gt = gates[i];
        scene.remove(gt.mesh);
        gates.splice(i, 1);
      }

      /* ── 나무통 ─────────────────────────────── */
      function makeBarrel(x, hp, kind, opts) {
        opts = opts || {};
        var isTnt = kind === 'tnt';
        var g = new THREE.Group();
        var body = new THREE.Mesh(capsuleGeo('cwBarrelBody', 0.56, 0.36, 14), K.mat(isTnt ? 0xc62828 : 0x9a6632, { rough: 0.85 }));
        body.position.y = 0.68; g.add(body);
        var bandMat = K.mat(isTnt ? 0xffd54a : 0x5a5a66, { metal: 0.7, rough: 0.38 });
        var b1 = new THREE.Mesh(K.geo('cwBarrelBand', function () { var t = new THREE.TorusGeometry(0.57, 0.055, 6, 18); t.rotateX(Math.PI / 2); return t; }), bandMat);
        b1.position.y = 0.42; g.add(b1);
        var b2 = b1.clone(); b2.position.y = 0.94; g.add(b2);
        var ring = null;
        if (isTnt) {
          var tntLabel = makeTextSprite('TNT', 'rgba(150,14,14,.96)', '#ffe27a', 1.9);
          tntLabel.position.y = 2.1; g.add(tntLabel);
          var spark = new THREE.Mesh(K.sphereGeo(0.12, 8), K.mat(0xffe27a, { basic: true }));
          spark.position.set(0.18, 1.62, 0); g.add(spark);
          g.userData.spark = spark;
          ring = groundPlane(3.0, 3.0, warnRingTex('tnt', 'rgba(255,96,70,.95)', 'rgba(255,110,80,.22)'), 0.5);
          ring.position.y = 0.05; g.add(ring);
          if (opts.roll) {
            var rlab = makeTextSprite('돌격!', 'rgba(160,20,14,.94)', '#ffd24a', 2.1);
            rlab.position.y = 3.35; g.add(rlab);
          } else if (opts.moving) {
            var mlab = makeTextSprite('◀ ▶', 'rgba(28,34,88,.9)', '#ffe27a', 1.9);
            mlab.position.y = 3.35; g.add(mlab);
          }
        }
        var sp = hpSprite(hp);
        sp.position.y = isTnt ? 2.72 : 2.15;
        g.add(sp);
        var z0 = -FAR - (opts.zOff || 0);
        g.position.set(x, 0, z0);
        scene.add(g);
        var b = { mesh: g, x: x, z: z0, prevZ: z0, hp: hp, maxHp: hp, sprite: sp, dead: false, t: rand(0, 6), kind: isTnt ? 'tnt' : 'wood', fuse: -1,
          moving: !!opts.moving, roll: !!opts.roll, baseX: x, amp: opts.amp || 1.8, spd: opts.spd || rand(1.0, 1.7),
          phase: opts.phase === undefined ? rand(0, TAU) : opts.phase, rollSpd: opts.rollSpd || 12, ring: ring, hurtCrowdFlag: false, zOff: opts.zOff || 0 };
        barrels.push(b);
        return b;
      }

      function explodeTNT(b) {
        if (b.dead) return;
        b.dead = true;
        scene.remove(b.mesh);
        var idx = barrels.indexOf(b);
        if (idx >= 0) barrels.splice(idx, 1);
        SND.play('explosion');
        applyShake(0.22);
        var bx0 = b.x, bz0 = b.z;
        if (b.hurtCrowdFlag && state.status === 'playing') {
          hurtCrowd(LOSS.barrel + Math.floor(state.stage * 1.8), '폭발통!');
          if (state.status !== 'playing') return;
        }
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
          b.t += dt;
          if (b.roll) {
            // 돌격 폭발통: 전진 속도에 더해 군단을 향해 빠르게 굴러온다
            b.z += scroll + (b.rollSpd * clamp((-b.z) / 46 + 0.4, 0.4, 1)) * dt;
            b.x = clamp(b.x + Math.sin(b.t * 2.4 + b.phase) * 1.1 * dt, -4.4, 4.4);
            b.mesh.rotation.x += dt * 7;
            if (b.t % 0.09 < dt) fx.burst(b.x + rand(-0.3, 0.3), 0.3, b.z - 0.5, 0xffd27a, 2, 2.6, { gravity: 1, life: 0.45, min: 0.14, max: 0.3 });
          } else {
            b.z += scroll;
          }
          if (b.moving) {
            // 움직이는 폭발 배럴: 좌우로 미끄러진다
            b.x = clamp(b.baseX + Math.sin(b.t * b.spd + b.phase) * b.amp, -4.6, 4.6);
          }
          // 자석 버프: 나무통을 군단 쪽으로 끌어와 자동 파괴
          if (state.magnetT > 0 && b.kind === 'wood' && b.z > -15 && b.z < 7) {
            b.x = lerp(b.x, state.crowdX, Math.min(1, dt * 4.5));
            if (Math.abs(b.x - state.crowdX) < 0.9 && b.z > -0.5 && b.z < 3.6) { damageBarrel(b, 999); continue; }
          }
          b.mesh.position.x = b.x;
          b.mesh.position.z = b.z;
          if (!b.roll) b.mesh.rotation.y += dt * 0.4;
          if (b.mesh.userData.spark) b.mesh.userData.spark.scale.setScalar(1 + 0.35 * Math.sin(b.t * 16));
          if (b.ring) b.ring.material.opacity = 0.34 + 0.3 * Math.sin(b.t * (b.roll ? 16 : 8));
          if (b.roll && b.z > -1.6 && Math.abs(b.x - state.crowdX) < 2.2) {
            b.fuse = 0.14; b.hurtCrowdFlag = true;
            continue;
          }
          if (b.z > 24) {
            scene.remove(b.mesh);
            barrels.splice(i, 1);
          }
        }
      }

      /* ── 특수 버프 아이템 ───────────────────── */
      function makeBuffItem(kind, x, zOff) {
        var c = BUFF_DEF[kind];
        var g = new THREE.Group();
        var base = new THREE.Mesh(K.cylGeo(0.5, 0.64, 0.42, 14), K.mat(0x37474f, { metal: 0.5, rough: 0.4 }));
        base.position.y = 0.21; g.add(base);
        var foot = new THREE.Mesh(K.geo('cwBuffFoot', function () { var t = new THREE.TorusGeometry(0.6, 0.06, 6, 18); t.rotateX(Math.PI / 2); return t; }), K.mat(c.color, { metal: 0.4, rough: 0.35, emissive: c.color, emi: 0.35 }));
        foot.position.y = 0.46; g.add(foot);
        var orb = new THREE.Mesh(K.sphereGeo(0.58, 16), K.mat(c.color, { metal: 0.3, rough: 0.14, emissive: c.color, emi: 0.6 }));
        orb.position.y = 1.15; g.add(orb);
        var ring = new THREE.Mesh(K.geo('buffRing', function () { return new THREE.TorusGeometry(0.8, 0.07, 6, 22); }), K.mat(c.color, { basic: true }));
        ring.rotation.x = Math.PI / 2; ring.position.y = 1.15; g.add(ring);
        if (kind === 'shield') {
          var rim = new THREE.Mesh(K.geo('cwShieldRim', function () { return new THREE.TorusGeometry(0.5, 0.06, 6, 20); }), K.mat(0xbfe8ff, { metal: 0.4, rough: 0.3 }));
          rim.position.y = 1.15; rim.rotation.x = Math.PI / 2; g.add(rim);
        } else if (kind === 'magnet') {
          var tipA = new THREE.Mesh(K.sphereGeo(0.16, 8), K.mat(0xff7aa8, { basic: true }));
          tipA.position.set(-0.62, 1.15, 0); g.add(tipA);
          var tipB = tipA.clone(); tipB.position.x = 0.62; g.add(tipB);
        }
        var lab = makeTextSprite(c.label, c.bg, c.border, 2.5); lab.position.y = 2.5; g.add(lab);
        var z0b = -FAR - (zOff || 0);
        g.position.set(x, 0, z0b);
        scene.add(g);
        var b = { mesh: g, kind: kind, isBuff: true, x: x, z: z0b, hp: 2, maxHp: 2, sprite: null, dead: false, t: rand(0, 6), orb: orb, ring: ring, label: lab };
        buffs.push(b);
        return b;
      }

      function applyBuff(b) {
        if (b.dead) return;
        b.dead = true;
        scene.remove(b.mesh);
        var idx = buffs.indexOf(b);
        if (idx >= 0) buffs.splice(idx, 1);
        SND.play('pickup');
        var st = state;
        var col = BUFF_DEF[b.kind].color;
        if (b.kind === 'fire') {
          st.fireT = 12;
          banner('🔥 불화살! 12초 동안 강력한 화염 화살', 'gain', 1.5);
        } else if (b.kind === 'rapid') {
          st.rapidT = 12;
          banner('⚡ 연사 버프! 12초 동안 발사 속도·발수 증가', 'gain', 1.5);
        } else if (b.kind === 'shield') {
          st.shieldT = 12;
          SND.play('shield');
          banner('🛡️ 방패 버프! 12초 동안 받는 피해 절반', 'gain', 1.5);
        } else if (b.kind === 'magnet') {
          st.magnetT = 12;
          banner('🧲 자석 버프! 12초 동안 통·버프 아이템 흡수', 'gain', 1.5);
        } else {
          st.giantT = 12;
          setCount(st.count + 10);
          banner('👑 거인 병사 합류! +10명 · 12초 피해 반감', 'gain', 1.5);
        }
        for (var i = 0; i < 10; i++) fx.burst(b.x, rand(0.5, 2.2), b.z, col, 8, 8, { gravity: 3 });
        updateHud();
      }

      function updateBuffs(dt, scroll) {
        for (var i = buffs.length - 1; i >= 0; i--) {
          var b = buffs[i];
          b.z += scroll;
          b.t += dt;
          if (state.magnetT > 0 && b.z > -16 && b.z < 7) {
            b.x = lerp(b.x, state.crowdX, Math.min(1, dt * 4.5));
            b.mesh.position.x = b.x;
            if (Math.abs(b.x - state.crowdX) < 0.9 && b.z > -0.5 && b.z < 3.6) { applyBuff(b); continue; }
          }
          b.mesh.position.z = b.z;
          if (b.orb) b.orb.position.y = 1.15 + Math.sin(b.t * 3) * 0.12;
          if (b.ring) { b.ring.rotation.z = b.t * 2.2; b.ring.scale.setScalar(1 + 0.08 * Math.sin(b.t * 4)); }
          if (b.label) b.label.position.y = 2.5 + Math.sin(b.t * 3 + 1) * 0.08;
          if (b.z > 24) { scene.remove(b.mesh); buffs.splice(i, 1); }
        }
      }

      /* ── 가속 / 감속 구간 ───────────────────── */
      function makeZone(kind, x, zOff) {
        var boost = kind === 'boost';
        var mat = new THREE.MeshBasicMaterial({ map: zoneTex(kind), transparent: true, opacity: 0.92, depthWrite: false, side: THREE.DoubleSide });
        var m = new THREE.Mesh(K.geo('cwZonePlane', function () { return new THREE.PlaneGeometry(3.7, 6.2); }), mat);
        m.rotation.x = -Math.PI / 2;
        var g = new THREE.Group();
        g.add(m);
        var edge = new THREE.Mesh(K.geo('cwZoneRing', function () { var t = new THREE.TorusGeometry(1.9, 0.06, 6, 22); return t; }), new THREE.MeshBasicMaterial({ color: boost ? 0x7fd8ff : 0xd09aff, transparent: true, opacity: 0.8, depthWrite: false }));
        edge.rotation.x = Math.PI / 2; edge.scale.set(1, 1.6, 1); edge.position.y = 0.03; g.add(edge);
        var z0z = -FAR - (zOff || 0);
        g.position.set(x, 0.05, z0z);
        scene.add(g);
        var zone = { mesh: g, kind: kind, boost: boost, x: x, z: z0z, prevZ: z0z, applied: false, t: rand(0, 6), mat: mat };
        zones.push(zone);
        return zone;
      }

      function updateZones(dt, scroll) {
        for (var i = zones.length - 1; i >= 0; i--) {
          var z = zones[i];
          z.prevZ = z.z;
          z.z += scroll;
          z.t += dt;
          z.mesh.position.z = z.z;
          z.mat.opacity = 0.78 + 0.16 * Math.sin(z.t * 4);
          if (!z.applied && z.prevZ < 0.6 && z.z >= 0.6) {
            if (Math.abs(state.x - z.x) < 2.05) {
              z.applied = true;
              if (z.boost) {
                state.boostT = 2.4;
                state.slowT = 0;
                SND.play('boost');
                banner('⚡ 가속 구간! 잠깐 빨라집니다', 'gain', 1.0);
              } else {
                state.slowT = 2.6;
                state.boostT = 0;
                SND.play('whoosh');
                banner('🌀 감속 구간… 잠깐 느려집니다', 'stage', 1.0);
              }
            }
          }
          if (z.z > 24) { scene.remove(z.mesh); zones.splice(i, 1); }
        }
      }

      /* ── 장애물 ─────────────────────────────── */
      function makeObstacle(kind, x, halfW, opts) {
        opts = opts || {};
        var g = new THREE.Group();
        var spinGrp = null;
        if (kind === 'spike') {
          var base = new THREE.Mesh(K.cylGeo(halfW, halfW, 0.16, 20), K.mat(0x6f6250, { rough: 0.9 }));
          base.scale.set(1, 1, 0.5); base.position.y = 0.08; g.add(base);
          var n = 5;
          for (var i = 0; i < n; i++) {
            var sp = new THREE.Mesh(K.coneGeo(0.19, 0.9, 12), K.mat(0xdfe4ee, { metal: 0.75, rough: 0.24 }));
            sp.position.set(-halfW + 0.35 + i * ((halfW * 2 - 0.7) / (n - 1)), 0.52, 0);
            g.add(sp);
            var spTip = new THREE.Mesh(K.sphereGeo(0.05, 6), K.mat(0xffffff, { basic: true }));
            spTip.position.copy(sp.position); spTip.position.y += 0.45; g.add(spTip);
          }
        } else if (kind === 'saw') {
          var wheel = new THREE.Group();
          var disc = new THREE.Mesh(K.geo('cwSawDisc', function () { var c = new THREE.CylinderGeometry(0.95, 0.95, 0.16, 22); c.rotateX(Math.PI / 2); return c; }), K.mat(0xc9d2e0, { metal: 0.45, rough: 0.4 }));
          wheel.add(disc);
          var hub = new THREE.Mesh(K.geo('cwSawHub', function () { return new THREE.TorusGeometry(0.32, 0.08, 6, 18); }), K.mat(0xffc83d, { metal: 0.45, rough: 0.4 }));
          hub.position.z = 0.09; wheel.add(hub);
          var toothGeo = K.geo('cwSawTooth', function () { return new THREE.ConeGeometry(0.2, 0.46, 8); });
          for (var t2 = 0; t2 < 10; t2++) {
            var tooth = new THREE.Mesh(toothGeo, K.mat(0xe8eef6, { metal: 0.4, rough: 0.35 }));
            var ta = t2 / 10 * TAU;
            tooth.position.set(Math.cos(ta) * 1.08, Math.sin(ta) * 1.08, 0);
            tooth.rotation.z = ta - Math.PI / 2;
            wheel.add(tooth);
          }
          wheel.position.y = 1.08;
          g.add(wheel);
          spinGrp = wheel;
          var post = new THREE.Mesh(K.cylGeo(0.13, 0.17, 1.1, 10), K.mat(0x6a5a44, { rough: 0.9 }));
          post.position.y = 0.55; g.add(post);
        } else if (kind === 'hammer') {
          var chain = new THREE.Mesh(K.cylGeo(0.055, 0.055, 3.6, 8), K.mat(0x5a5a66, { metal: 0.6, rough: 0.4 }));
          chain.position.y = 3.05; g.add(chain);
          var hh = new THREE.Mesh(K.geo('cwHammerHeadG', function () { var c = new THREE.CylinderGeometry(0.62, 0.62, 1.55, 18); c.rotateZ(Math.PI / 2); return c; }), K.mat(0xa2adc0, { metal: 0.75, rough: 0.28 }));
          hh.position.y = 1.15; g.add(hh);
          var bandGeo = K.geo('cwHammerBandG', function () { var t = new THREE.TorusGeometry(0.64, 0.085, 8, 18); t.rotateY(Math.PI / 2); return t; });
          for (var bnd = -1; bnd <= 1; bnd += 2) {
            var band = new THREE.Mesh(bandGeo, K.mat(0xffc83d, { metal: 0.7, rough: 0.3 }));
            band.position.set(bnd * 0.45, 1.15, 0); g.add(band);
          }
          var capG = new THREE.Mesh(ovalGeo('cwHammerCapG', 0.6, 0.42, 1.0, 1.0, 12), K.mat(0x808a9c, { metal: 0.7, rough: 0.3 }));
          capG.position.set(-0.78, 1.15, 0); g.add(capG);
          var capG2 = capG.clone(); capG2.position.x = 0.78; g.add(capG2);
          var warn = groundPlane(2.9, 2.9, warnRingTex('hm', 'rgba(255,140,70,.95)', 'rgba(255,150,70,.25)'), 0.7);
          warn.position.y = 0.05; g.add(warn);
          g.userData.warn = warn;
        } else if (kind === 'flame') {
          var fb = new THREE.Mesh(K.cylGeo(0.72, 0.88, 0.22, 16), K.mat(0x5a4a3a, { metal: 0.4, rough: 0.7 }));
          fb.position.y = 0.11; g.add(fb);
          var fr = new THREE.Mesh(K.geo('cwFlameRing', function () { var t = new THREE.TorusGeometry(0.66, 0.075, 6, 20); t.rotateX(Math.PI / 2); return t; }), K.mat(0xffb03a, { metal: 0.5, rough: 0.35, emissive: 0x6a3000, emi: 0.5 }));
          fr.position.y = 0.2; g.add(fr);
          var fl = new THREE.Group();
          var f1 = new THREE.Mesh(K.geo('cwFlameO', function () { return new THREE.ConeGeometry(0.7, 2.1, 12); }), new THREE.MeshBasicMaterial({ color: 0xff6a1c, transparent: true, opacity: 0.88, depthWrite: false }));
          f1.position.y = 1.05; fl.add(f1);
          var f2 = new THREE.Mesh(K.geo('cwFlameM', function () { return new THREE.ConeGeometry(0.46, 1.7, 10); }), new THREE.MeshBasicMaterial({ color: 0xffc83d, transparent: true, opacity: 0.92 }));
          f2.position.y = 0.85; fl.add(f2);
          var f3 = new THREE.Mesh(K.geo('cwFlameI', function () { return new THREE.ConeGeometry(0.24, 1.2, 8); }), new THREE.MeshBasicMaterial({ color: 0xfff6d0 }));
          f3.position.y = 0.62; fl.add(f3);
          fl.visible = false;
          g.add(fl);
          var fwarn = groundPlane(2.3, 2.3, warnRingTex('fm', 'rgba(255,180,70,.95)', 'rgba(255,160,70,.25)'), 0.4);
          fwarn.position.y = 0.055; g.add(fwarn);
          g.userData.flame = fl; g.userData.fwarn = fwarn;
        } else if (kind === 'boulder') {
          var bsize = halfW * 3.4;
          var bwarn = groundPlane(bsize, bsize, warnRingTex('bd', 'rgba(255,130,90,.95)', 'rgba(255,150,100,.25)'), 0.55);
          bwarn.position.y = 0.06; g.add(bwarn);
          var rock = new THREE.Mesh(K.geo('cwBoulder', function () { return new THREE.IcosahedronGeometry(1, 2); }), K.mat(0xa39b8a, { rough: 0.95 }));
          rock.scale.set(1.25, 1.05, 1.2);
          rock.position.y = 1.3; g.add(rock);
          var moss = new THREE.Mesh(ovalGeo('cwMoss', 0.5, 1, 0.6, 1, 10), K.mat(0x5f9a52, { rough: 0.95 }));
          moss.position.set(0.2, 0.72, 0.1); rock.add(moss);
          g.userData.rock = rock; g.userData.bwarn = bwarn;
        } else if (kind === 'spikewall') {
          // 좌우로 왕복하는 가시 벽 — 벽 전체가 이동하므로 반대쪽으로 비켜야 한다
          var swBase = new THREE.Mesh(K.geo('cwSpikeWallBase', function () { return new THREE.BoxGeometry(1, 1, 1); }), K.mat(0x6f6250, { rough: 0.9 }));
          swBase.scale.set(halfW * 2, 0.34, 0.7); swBase.position.y = 0.17; g.add(swBase);
          var swCount = 7;
          for (var swi = 0; swi < swCount; swi++) {
            var swSp = new THREE.Mesh(K.coneGeo(0.2, 1.15, 10), K.mat(0xe6ecf6, { metal: 0.8, rough: 0.2 }));
            swSp.position.set(-halfW + 0.28 + swi * ((halfW * 2 - 0.56) / (swCount - 1)), 0.9, 0);
            g.add(swSp);
            var swTip = new THREE.Mesh(K.sphereGeo(0.055, 6), K.mat(0xffffff, { basic: true }));
            swTip.position.set(swSp.position.x, 1.5, 0); g.add(swTip);
          }
          var swWarn = groundPlane(halfW * 2 + 1.2, 3.0, warnRingTex('sw', 'rgba(255,120,80,.95)', 'rgba(255,150,110,.22)'), 0.55);
          swWarn.position.y = 0.05; g.add(swWarn);
          g.userData.warn = swWarn;
        } else if (kind === 'sawpair') {
          // 교차 회전 톱날 — 두 개가 반대 방향으로 지나간다
          var pw = new THREE.Group();
          var pDisc = new THREE.Mesh(K.geo('cwSawDisc', function () { var c = new THREE.CylinderGeometry(0.95, 0.95, 0.16, 22); c.rotateX(Math.PI / 2); return c; }), K.mat(0x8a96ac, { metal: 0.55, rough: 0.3 }));
          pw.add(pDisc);
          var pHub = new THREE.Mesh(K.geo('cwSawHub', function () { return new THREE.TorusGeometry(0.32, 0.08, 6, 18); }), K.mat(0xffc83d, { metal: 0.45, rough: 0.4 }));
          pHub.position.z = 0.09; pw.add(pHub);
          var pToothGeo = K.geo('cwSawTooth', function () { return new THREE.ConeGeometry(0.2, 0.46, 8); });
          for (var pt = 0; pt < 10; pt++) {
            var pTooth = new THREE.Mesh(pToothGeo, K.mat(0xe8eef6, { metal: 0.4, rough: 0.35 }));
            var pa = pt / 10 * TAU;
            pTooth.position.set(Math.cos(pa) * 1.08, Math.sin(pa) * 1.08, 0);
            pTooth.rotation.z = pa - Math.PI / 2;
            pw.add(pTooth);
          }
          pw.position.y = 1.08;
          g.add(pw);
          spinGrp = pw;
          var pPost = new THREE.Mesh(K.cylGeo(0.13, 0.17, 1.1, 10), K.mat(0x6a5a44, { rough: 0.9 }));
          pPost.position.y = 0.55; g.add(pPost);
          var pWarn = groundPlane(3.0, 3.0, warnRingTex('sp', 'rgba(255,64,52,1)', 'rgba(255,120,90,.34)'), 0.7);
          pWarn.position.y = 0.05; g.add(pWarn);
          g.userData.warn = pWarn;
        } else if (kind === 'mine') {
          // 채광한 지면에 매설된 지뢰 — 반경 안에 발을 내딧으면 폭발
          var mDisc = new THREE.Mesh(K.cylGeo(0.44, 0.5, 0.16, 16), K.mat(0x4a4a56, { metal: 0.55, rough: 0.45 }));
          mDisc.position.y = 0.08; g.add(mDisc);
          var mLed = new THREE.Mesh(K.sphereGeo(0.13, 10), new THREE.MeshBasicMaterial({ color: 0xff3a2a }));
          mLed.position.y = 0.22; g.add(mLed);
          var mRing = new THREE.Mesh(K.geo('cwMineRing', function () { var t = new THREE.TorusGeometry(0.62, 0.06, 6, 20); t.rotateX(Math.PI / 2); return t; }), K.mat(0xff6a5a, { metal: 0.3, rough: 0.4 }));
          mRing.position.y = 0.16; g.add(mRing);
          var mWarn = groundPlane(halfW * 3.2, halfW * 3.2, warnRingTex('mn', 'rgba(255,90,60,.9)', 'rgba(255,110,70,.18)'), 0.45);
          mWarn.position.y = 0.04; g.add(mWarn);
          g.userData.led = mLed; g.userData.warn = mWarn;
        } else if (kind === 'bolt') {
          // 낙뢰 — 하늘에서 내려치는 예고 장판
          var bRing = groundPlane(halfW * 2.8, halfW * 2.8, warnRingTex('lt', 'rgba(20,180,255,1)', 'rgba(110,225,255,.42)'), 0.72);
          bRing.position.y = 0.05; g.add(bRing);
          var bMark = new THREE.Sprite(new THREE.SpriteMaterial({ map: warnMarkTex('lt', '#28d8ff'), transparent: true, opacity: 0.95, depthWrite: false, depthTest: false }));
          bMark.position.set(0, 4.3, 0); bMark.scale.set(1.7, 1.7, 1); g.add(bMark);
          var bCol = new THREE.Mesh(K.geo('cwBoltCol', function () { return new THREE.CylinderGeometry(0.55, 0.32, 7.5, 12, 1, true); }), new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
          bCol.position.y = 3.6; g.add(bCol);
          var bCore = new THREE.Mesh(K.geo('cwBoltCore', function () { return new THREE.CylinderGeometry(0.2, 0.12, 7.2, 8); }), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
          bCore.position.y = 3.5; g.add(bCore);
          g.userData.warn = bRing; g.userData.mark = bMark; g.userData.pillar = bCol; g.userData.core = bCore;
        } else {
          var logGeo = K.geo('cwLogG', function () { var c = new THREE.CylinderGeometry(0.2, 0.2, 1, 12); c.rotateZ(Math.PI / 2); return c; });
          for (var s2 = 0; s2 < 3; s2++) {
            var log = new THREE.Mesh(logGeo, K.mat(s2 % 2 ? 0xa06a35 : 0x8a5a2b, { rough: 0.88 }));
            log.scale.set(halfW * 2, 1, 1);
            log.position.set(0, 0.3 + s2 * 0.36, 0);
            g.add(log);
            var endL = new THREE.Mesh(ovalGeo('cwLogCap', 0.21, 0.5, 1, 1, 10), K.mat(0xc7965c, { rough: 0.85 }));
            endL.position.set(-halfW, 0.3 + s2 * 0.36, 0); g.add(endL);
            var endR = endL.clone(); endR.position.x = halfW; g.add(endR);
            var nail = new THREE.Mesh(K.cylGeo(0.07, 0.07, 0.12, 8), K.mat(0xd6dde8, { metal: 0.8, rough: 0.25 }));
            nail.rotation.x = Math.PI / 2; nail.position.set(-halfW + 0.4, 0.3 + s2 * 0.36, 0.18); g.add(nail);
          }
        }
        g.position.set(x, 0, -FAR - (opts.zOff || 0));
        scene.add(g);
        var o = { mesh: g, kind: kind, x: x, z: -FAR - (opts.zOff || 0), halfW: halfW, hit: false, t: rand(0, 6), spin: spinGrp, zOff: opts.zOff || 0,
          moving: !!opts.moving, baseX: x, amp: opts.amp || 1.8, spd: opts.spd || rand(1.0, 1.7), phase: opts.phase || rand(0, TAU),
          burn: false, impactT: -1, armT: 0, struck: false };
        obstacles.push(o);
        return o;
      }

      var LOSS = { spike: 8, saw: 11, barricade: 7, hammer: 11, flame: 10, boulder: 13, spikewall: 13, sawpair: 12, mine: 12, bolt: 11, barrel: 9, knight: 10 };

      function updateObstacles(dt, scroll) {
        for (var i = obstacles.length - 1; i >= 0; i--) {
          var o = obstacles[i];
          o.t += dt;
          if (o.kind === 'bolt') {
            o.z += scroll;
            o.mesh.position.z = o.z;
            var bmd = o.mesh.userData;
            if (!o.struck) {
              var prog = clamp((o.z + 60) / 60.8, 0, 1);
              o.armT = prog;
              if (bmd.warn) bmd.warn.material.opacity = 0.55 + 0.35 * Math.abs(Math.sin(o.t * (5 + prog * 16)));
              if (bmd.mark) { bmd.mark.material.opacity = 0.45 + 0.45 * Math.sin(o.t * (9 + prog * 8)); bmd.mark.position.y = 4.3 + Math.sin(o.t * 9) * 0.16; }
              if (bmd.pillar) bmd.pillar.material.opacity = 0.12 + prog * prog * 0.42;
              if (bmd.core) bmd.core.material.opacity = prog * 0.3;
              if (o.z >= 0.8) {
                o.struck = true;
                SND.play('cannon');
                applyShake(0.3);
                if (bmd.pillar) bmd.pillar.material.opacity = 0.6;
                if (bmd.core) bmd.core.material.opacity = 0.9;
                if (bmd.mark) bmd.mark.material.opacity = 0;
                if (bmd.warn) bmd.warn.material.opacity = 0.9;
                for (var lf = 0; lf < 14; lf++) fx.burst(o.x + rand(-1, 1), rand(0.4, 2.8), o.z + rand(-0.7, 0.7), lf % 3 === 0 ? 0xffffff : 0x9fe8ff, 9, 10, { gravity: 3 });
                if (Math.abs(state.x - o.x) < o.halfW + 0.35) hurtCrowd(LOSS.bolt + Math.floor(state.stage * 1.8), '낙뢰!');
              }
            } else {
              if (bmd.pillar) bmd.pillar.material.opacity = Math.max(0, bmd.pillar.material.opacity - dt * 1.9);
              if (bmd.core) bmd.core.material.opacity = Math.max(0, bmd.core.material.opacity - dt * 2.2);
              if (bmd.warn) bmd.warn.material.opacity = Math.max(0, bmd.warn.material.opacity - dt * 2.4);
              if (o.z > 20 || bmd.pillar && bmd.pillar.material.opacity <= 0) {
                scene.remove(o.mesh);
                obstacles.splice(i, 1);
              }
            }
            continue;
          }
          if (o.impactT >= 0) {
            o.impactT -= dt;
            if (o.impactT <= 0) { scene.remove(o.mesh); obstacles.splice(i, 1); }
            continue;
          }
          o.z += scroll;
          o.mesh.position.z = o.z;
          if (o.moving) {
            o.x = clamp(o.baseX + Math.sin(o.t * o.spd + o.phase) * o.amp, -4.7, 4.7);
            o.mesh.position.x = o.x;
          }
          if (o.spin) o.spin.rotation.z -= dt * 9;

          if (o.kind === 'mine') {
            var mn = o.mesh.userData;
            var near = o.z > -30;
            if (mn.led) mn.led.scale.setScalar(1 + 0.7 * Math.abs(Math.sin(o.t * (near ? 10 : 3))));
            if (mn.warn) mn.warn.material.opacity = 0.28 + 0.42 * Math.abs(Math.sin(o.t * (near ? 9 : 4)));
            if (!o.hit && o.z >= 0.1) {
              o.hit = true;
              o.impactT = 0.4;
              SND.play('explosion');
              applyShake(0.26);
              for (var mf = 0; mf < 16; mf++) fx.burst(o.x + rand(-1.3, 1.3), rand(0.3, 1.8), o.z + rand(-0.8, 0.8), mf % 3 ? 0xff7a2a : 0xffe27a, 9, 10, { gravity: 5 });
              if (Math.abs(state.x - o.x) < o.halfW + 0.5) hurtCrowd(LOSS.mine + Math.floor(state.stage * 1.8), '지뢰!');
            }
            continue;
          }
          if (o.mesh.userData.warn && o.kind !== 'flame' && o.kind !== 'boulder') {
            o.mesh.userData.warn.material.opacity = 0.35 + 0.3 * Math.sin(o.t * 9);
          }

          if (o.kind === 'flame') {
            var cyc = (o.t + o.phase) % 2.6;
            o.burn = cyc < 1.0;
            var fl = o.mesh.userData.flame;
            var fw = o.mesh.userData.fwarn;
            if (fl) {
              fl.visible = cyc < 1.28;
              if (o.burn) {
                var u = cyc;
                fl.scale.set(1 + 0.06 * Math.sin(o.t * 30), 0.5 + 0.7 * Math.sin(Math.min(1, u * 1.7) * Math.PI * 0.5), 1);
              } else if (cyc < 1.28) {
                fl.scale.set(1, Math.max(0.12, 1.2 - (cyc - 1) * 4.2), 1);
              }
            }
            if (fw) fw.material.opacity = o.burn ? 0.25 : 0.3 + 0.45 * Math.max(0, 1 - Math.abs(cyc - 2.42) * 3.2);
          } else if (o.kind === 'boulder') {
            var rock = o.mesh.userData.rock;
            var bw = o.mesh.userData.bwarn;
            var u2 = clamp((o.z + 6.5) / 7.9, 0, 1);
            if (rock) {
              rock.visible = o.z > -46;
              rock.position.y = 1.32 + (1 - u2 * u2) * 15;
              rock.rotation.x += dt * 5; rock.rotation.z += dt * 3.2;
            }
            if (bw) { bw.material.opacity = 0.45 + 0.3 * Math.sin(o.t * 14); bw.visible = o.z > -70; }
            if (!o.hit && o.z >= 0.5) {
              o.hit = true;
              o.impactT = 0.45;
              if (rock) rock.visible = false;
              if (bw) bw.visible = false;
              SND.play('cannon');
              applyShake(0.32);
              for (var bi = 0; bi < 14; bi++) fx.burst(o.x + rand(-1.2, 1.2), rand(0.3, 1.6), o.z + rand(-0.6, 0.6), bi % 2 ? 0xc7baa0 : 0x9a9484, 9, 9, { gravity: 6 });
              if (Math.abs(state.x - o.x) < o.halfW + 0.45) hurtCrowd(LOSS.boulder + Math.floor(state.stage * 1.8), '낙하 바위!');
            }
            continue;
          }

          var hittable = o.kind !== 'flame' || o.burn;
          if (!o.hit && hittable && Math.abs(o.z) < 1.3 && Math.abs(state.x - o.x) < o.halfW + 0.5) {
            o.hit = true;
            var lose = Math.min(state.count, soften(Math.round((LOSS[o.kind] || 8) * (1 + 0.1 * (state.stage - 1)))));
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
      function makeEnemy(x, z, opts) {
        opts = opts || {};
        var knight = !!opts.knight;
        var g = new THREE.Group();
        var scl = knight ? 0.95 : 0.68;
        if (knight) {
          // 말 몸통·다리·목·머리
          var hb = new THREE.Mesh(ovalGeo('cwHorseBody', 1, 0.95, 0.78, 1.65, 12), K.mat(0x6b4130, { rough: 0.7 }));
          hb.position.y = 1.15; g.add(hb);
          var capar = new THREE.Mesh(ovalGeo('cwCaparison', 1, 1.02, 0.5, 1.7, 12), K.mat(0xc03040, { rough: 0.8 }));
          capar.position.y = 1.34; g.add(capar);
          var caparTrim = new THREE.Mesh(ovalGeo('cwCaparisonTrim', 1, 1.05, 0.14, 1.74, 12), K.mat(0xffd75a, { metal: 0.5, rough: 0.35 }));
          caparTrim.position.y = 1.12; g.add(caparTrim);
          var legGeoH = capsuleGeo('cwHorseLeg', 0.1, 0.32, 8);
          for (var hl = 0; hl < 4; hl++) {
            var lg = new THREE.Mesh(legGeoH, K.mat(0x2a1620, { rough: 0.8 }));
            lg.position.set(hl < 2 ? -0.36 : 0.36, 0.5, hl % 2 ? -0.62 : 0.62);
            g.add(lg);
          }
          var neck = new THREE.Mesh(capsuleGeo('cwHorseNeck', 0.16, 0.24, 8), K.mat(0x6b4130, { rough: 0.75 }));
          neck.position.set(0, 1.45, -0.9); neck.rotation.x = 0.55; g.add(neck);
          var hh = new THREE.Mesh(ovalGeo('cwHorseHead', 0.2, 1, 0.8, 1.5, 10), K.mat(0x7a4a34, { rough: 0.7 }));
          hh.position.set(0, 1.72, -1.3); g.add(hh);
          var plume = new THREE.Mesh(K.coneGeo(0.1, 0.5, 8), K.mat(0xd0303a, { rough: 0.7 }));
          plume.position.set(0, 2.0, -1.25); plume.rotation.x = -0.5; g.add(plume);
          // 기수
          var rBody = new THREE.Mesh(capsuleGeo('cwKnightBody', 0.2, 0.2, 10), K.mat(0xd0344a, { metal: 0.35, rough: 0.42 }));
          rBody.position.set(0, 1.75, 0.12); g.add(rBody);
          var rHead = new THREE.Mesh(K.sphereGeo(0.15, 10), K.mat(0xe8b892, { rough: 0.7 }));
          rHead.position.set(0, 2.12, 0.12); g.add(rHead);
          var rHelm = new THREE.Mesh(domeGeo('cwEnemyHelm', 0.18, 10), K.mat(0x8a2030, { metal: 0.55, rough: 0.35 }));
          rHelm.position.set(0, 2.16, 0.12); g.add(rHelm);
          var rHorn = new THREE.Mesh(K.coneGeo(0.05, 0.22, 8), K.mat(0xffd9a0, { rough: 0.6 }));
          rHorn.position.set(0, 2.38, 0.12); g.add(rHorn);
          var lance = new THREE.Mesh(K.geo('cwLance', function () { var c = new THREE.CylinderGeometry(0.045, 0.045, 2.5, 6); c.rotateX(Math.PI / 2); return c; }), K.mat(0x9a9aa6, { metal: 0.6, rough: 0.4 }));
          lance.position.set(0.26, 1.85, -1.1); g.add(lance);
          var lTip = new THREE.Mesh(K.coneGeo(0.09, 0.3, 8), K.mat(0xffd93a, { metal: 0.5, rough: 0.35 }));
          lTip.position.set(0.26, 1.85, -2.4); lTip.rotation.x = -Math.PI / 2; g.add(lTip);
          // 기수 깃발 (멀리서도 돌격 기병임을 알아보게)
          var fpole = new THREE.Mesh(K.cylGeo(0.03, 0.03, 1.5, 5), K.mat(0x5a3a22, { rough: 0.9 }));
          fpole.position.set(-0.3, 2.5, 0.4); g.add(fpole);
          var flag = new THREE.Mesh(K.planeGeo(0.66, 0.4), new THREE.MeshBasicMaterial({ color: 0xff4a5a, side: THREE.DoubleSide }));
          flag.position.set(-0.3, 3.0, 0.7); flag.rotation.y = Math.PI / 2; g.add(flag);
          var dWarn = groundPlane(3.6, 3.6, warnRingTex('kn', 'rgba(255,80,60,.95)', 'rgba(255,110,80,.2)'), 0.5);
          dWarn.position.y = 0.04; g.add(dWarn);
          g.userData.warn = dWarn;
          g.userData.flag = flag;
        } else {
          var body = new THREE.Mesh(capsuleGeo('cwEnemyBody', 0.2, 0.17, 10), K.mat(0xb03a44, { rough: 0.55, metal: 0.2 }));
          body.position.y = 0.85; g.add(body);
          var sh = new THREE.Mesh(ovalGeo('cwEnemySh', 0.16, 1, 0.8, 1, 8), K.mat(0x7a2630, { metal: 0.3, rough: 0.5 }));
          sh.position.set(-0.22, 1.06, 0); g.add(sh);
          var sh2 = sh.clone(); sh2.position.x = 0.22; g.add(sh2);
          var head = new THREE.Mesh(K.sphereGeo(0.15, 10), K.mat(0xe8b892, { rough: 0.7 }));
          head.position.y = 1.24; g.add(head);
          var helm = new THREE.Mesh(domeGeo('cwEnemyHelm', 0.18, 10), K.mat(0x626a7a, { metal: 0.65, rough: 0.3 }));
          helm.position.y = 1.28; g.add(helm);
          var horn = new THREE.Mesh(K.coneGeo(0.05, 0.2, 8), K.mat(0xd8d0b8, { rough: 0.6 }));
          horn.position.y = 1.5; g.add(horn);
          var legL = new THREE.Mesh(capsuleGeo('cwEnemyLeg', 0.07, 0.1, 8), K.mat(0x3a2028, { rough: 0.8 }));
          legL.position.set(-0.1, 0.42, 0); g.add(legL);
          var legR = legL.clone(); legR.position.x = 0.1; g.add(legR);
          var spear = new THREE.Mesh(spearGeo('cwUSpear'), K.mat(0x9a9aa6, { metal: 0.6, rough: 0.4 }));
          spear.scale.setScalar(1.15);
          spear.position.set(0.27, 0.95, -0.1); spear.rotation.z = -0.3; g.add(spear);
        }
        g.scale.setScalar(scl);
        g.position.set(x, 0, z);
        scene.add(g);
        var hp = knight ? Math.round(16 + state.stage * 2.2) : Math.round(7 + state.stage * 1.6);
        var e = { mesh: g, x: x, z: z, hp: hp, maxHp: hp, t: rand(0, 6), dead: false, knight: knight,
          fighting: false, clashCd: 0.35, baseX: x, chargeSpd: knight ? 16 : 0 };
        enemies.push(e);
        return e;
      }

      function damageEnemy(e, dmg) {
        if (e.dead) return;
        e.hp -= dmg;
        if (e.hp <= 0) {
          e.dead = true;
          SND.play('hit');
          for (var i = 0; i < 7; i++) fx.burst(e.x, rand(0.4, 1.4), e.z, i % 2 ? 0xff6a7a : 0xffc83d, 7, 7, { gravity: 6 });
          scene.remove(e.mesh);
          var idx = enemies.indexOf(e);
          if (idx >= 0) enemies.splice(idx, 1);
        }
      }

      function updateEnemies(dt, scroll) {
        for (var i = enemies.length - 1; i >= 0; i--) {
          var e = enemies[i];
          e.t += dt;
          if (e.knight && !e.fighting) {
            // 돌격 기병: 군단이 가까워지면 속도를 더해 돌진 (먼 거리에서는 대열과 같은 속도로 접근)
            var charging = e.z > -55;
            e.z += scroll + (charging ? e.chargeSpd : 0) * dt;
            if (e.z < -26) e.x = lerp(e.x, state.x, Math.min(1, dt * 0.9));
            e.mesh.position.x = e.x;
            e.mesh.position.y = Math.abs(Math.sin(e.t * 13)) * 0.18;
            if (e.mesh.userData.warn) e.mesh.userData.warn.material.opacity = 0.32 + 0.5 * Math.abs(Math.sin(e.t * 13));
            if (e.z > MELEE_Z - 1.4 && state.status === 'playing') {
              var dodged = Math.abs(state.x - e.x) > 2.2;
              if (dodged) {
                banner('돌격 기병을 피했다!', 'stage', 0.9);
                SND.play('whoosh');
                for (var kd = 0; kd < 6; kd++) fx.burst(e.x, rand(0.4, 1.8), e.z, 0x9fd0ff, 7, 7, { gravity: 4 });
              } else {
                var kLose = Math.min(state.count, soften(LOSS.knight + Math.floor(state.stage * 1.5)));
                setCount(state.count - kLose);
                applyShake(0.28);
                for (var kp = 0; kp < 10; kp++) fx.burst(e.x, rand(0.4, 2.2), e.z, 0xff8a5a, 8, 9, { gravity: 6 });
                banner('⚡ 돌격 기병! −' + kLose + '명', 'lose', 1.0);
                updateHud();
                if (state.count <= 0) { gameOver('돌격 기병에 군단이 뚫렸습니다'); return; }
              }
              e.fighting = true;
              e.z = MELEE_Z;
              e.mesh.position.y = 0;
              if (e.mesh.userData.warn) e.mesh.userData.warn.material.opacity = 0;
            }
            e.mesh.position.z = e.z;
            e.mesh.rotation.y = Math.PI;
            if (e.z > 24) { scene.remove(e.mesh); enemies.splice(i, 1); }
            continue;
          }
          if (!e.fighting) {
            e.z += scroll;
            if (e.z > -14 && e.z < 2 && state.status === 'playing') {
              e.x = lerp(e.x, state.x, Math.min(1, dt * 0.55));
              e.mesh.position.x = e.x;
            }
            // 군단 앞에 닿으면 대열을 물고 늘어지며 교전한다
            if (e.z >= MELEE_Z) { e.fighting = true; e.z = MELEE_Z; }
          } else {
            // 교전 중 — 군단과 맞붙어 조금씩 병력을 깎고, 아군 반격에 쓰러진다
            e.z = lerp(e.z, MELEE_Z, Math.min(1, dt * 3));
            e.x = lerp(e.x, state.x + Math.sin(e.t * 1.7) * 1.5, Math.min(1, dt * 1.2));
            e.mesh.position.x = e.x;
            e.clashCd -= dt;
            if (e.clashCd <= 0 && state.status === 'playing') {
              e.clashCd = e.knight ? 1.0 : 1.1;
              var lose = Math.min(state.count, soften(Math.max(1, Math.round((e.knight ? 2.4 : 1.3) * (1 + 0.14 * (state.stage - 1))))));
              setCount(state.count - lose);
              for (var p = 0; p < 5; p++) fx.burst(e.x, rand(0.4, 1.6), e.z, 0xff8a5a, 7, 7, { gravity: 6 });
              damageEnemy(e, 1.6 + e.maxHp * 0.1 + state.stage * 0.3);
              banner('적과 교전! −' + lose + '명', 'lose', 0.85);
              updateHud();
              if (state.count <= 0) { gameOver('적 군단에 밀렸습니다'); return; }
              if (e.dead) continue;
            }
          }
          e.mesh.position.z = e.z;
          e.mesh.position.y = Math.abs(Math.sin(e.t * (e.knight ? 13 : 6))) * (e.knight ? 0.14 : 0.07);
          e.mesh.rotation.y = Math.PI + Math.sin(e.t * 3) * 0.15;
          if (e.knight && e.mesh.userData.warn) e.mesh.userData.warn.material.opacity = Math.max(0, e.mesh.userData.warn.material.opacity - dt * 2);
          if (e.z > 24) {
            scene.remove(e.mesh);
            enemies.splice(i, 1);
          }
        }
      }
      /* ── 화살 ───────────────────────────────── */
      // 2026-12-19: 화살 가시성 확대 — 굵고 긴 몸통 · 금빛 화살촉 · 하늘색 깃털 · 발광 꼬리
      var cwArrowShaftGeo = K.geo('cwArrow', function () {
        var c = new THREE.CylinderGeometry(0.105, 0.105, 1.12, 8);
        c.rotateX(Math.PI / 2);        // 축을 +Z(발사 방향)로
        c.translate(0, 0, -0.14);      // z = -0.70 ~ +0.42
        return c;
      });
      var cwArrowHeadGeo = K.geo('cwArrowHead', function () {
        var c = new THREE.ConeGeometry(0.26, 0.54, 8);
        c.rotateX(Math.PI / 2);        // 뾰족한 끝이 +Z
        c.translate(0, 0, 0.65);       // z = 0.38 ~ 0.92
        return c;
      });
      var cwArrowFletchGeo = K.geo('cwArrowFletch', function () {
        var s = new THREE.Shape();
        s.moveTo(0, 0.24); s.lineTo(0.30, 0.06); s.lineTo(0.30, -0.22);
        s.lineTo(0, -0.08); s.lineTo(-0.30, -0.22); s.lineTo(-0.30, 0.06);
        s.closePath();
        var g = new THREE.ShapeGeometry(s);
        g.rotateX(Math.PI / 2);        // 도형 y → 화살축(+Z), 도형 x → 좌우(+X)
        return g;
      });
      var cwArrowFletchGeo2 = K.geo('cwArrowFletch2', function () {
        var g = cwArrowFletchGeo.clone();
        g.rotateZ(Math.PI / 2);        // 십자 깃털
        return g;
      });
      // 꼬리 발광은 가운데가 투명한 고리 모양(화살 몸통을 가리지 않음)
      function cwArrowHalo(inner, mid, edge) {
        return K.canvasTex(64, 64, function (g) {
          var gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
          gr.addColorStop(0, 'rgba(255,255,255,0)');
          gr.addColorStop(0.26, inner);
          gr.addColorStop(0.62, mid);
          gr.addColorStop(1, edge);
          g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
        });
      }
      var cwArrowMat = {
        shaft: K.mat(0x2f78ff, { basic: true }), head: K.mat(0xffd93a, { basic: true }),
        fletch: K.mat(0x9fe9ff, { basic: true, side: THREE.DoubleSide }),
        fireShaft: K.mat(0xff5a14, { basic: true }), fireHead: K.mat(0xfff59a, { basic: true }),
        fireFletch: K.mat(0xff2000, { basic: true, side: THREE.DoubleSide }),
        glow: new THREE.SpriteMaterial({ map: cwArrowHalo('rgba(255,236,150,.9)', 'rgba(255,205,80,.42)', 'rgba(255,180,60,0)'), transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }),
        fireGlow: new THREE.SpriteMaterial({ map: cwArrowHalo('rgba(255,170,50,.95)', 'rgba(255,90,15,.55)', 'rgba(255,60,0,0)'), transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending })
      };
      (function makeArrows() {
        var M = cwArrowMat;
        for (var i = 0; i < 32; i++) {
          var g = new THREE.Group();
          var shaft = new THREE.Mesh(cwArrowShaftGeo, M.shaft); g.add(shaft);
          var head = new THREE.Mesh(cwArrowHeadGeo, M.head); g.add(head);
          var fletchA = new THREE.Mesh(cwArrowFletchGeo, M.fletch); fletchA.position.z = -0.46; g.add(fletchA);
          var fletchB = new THREE.Mesh(cwArrowFletchGeo2, M.fletch); fletchB.position.z = -0.46; g.add(fletchB);
          var glow = new THREE.Sprite(M.glow); glow.position.z = -0.46; glow.scale.set(1.05, 1.05, 1); g.add(glow);
          g.visible = false;
          scene.add(g);
          arrows.push({ mesh: g, shaft: shaft, head: head, fletchA: fletchA, fletchB: fletchB, glow: glow,
            active: false, fire: false, trailT: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, target: null, dmg: 1 });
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
          if (c.z > 0.5 || c.z < -150) continue;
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
        SND.play('arrow');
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
          // 2026-12-19: 화살 외형 — 불화살이면 더 크고 밝은 주황·금빛 화염 화살로
          var fire = st.fireT > 0;
          a.fire = fire;
          a.shaft.material = fire ? cwArrowMat.fireShaft : cwArrowMat.shaft;
          a.head.material = fire ? cwArrowMat.fireHead : cwArrowMat.head;
          a.fletchA.material = a.fletchB.material = fire ? cwArrowMat.fireFletch : cwArrowMat.fletch;
          a.glow.material = fire ? cwArrowMat.fireGlow : cwArrowMat.glow;
          a.glow.scale.set(fire ? 1.95 : 1.05, fire ? 1.95 : 1.05, 1);
          a.mesh.scale.setScalar(fire ? 1.5 : 1);
          a.mesh.position.set(a.x, a.y, a.z);
          a.mesh.rotation.set(0, Math.atan2(a.vx, a.vz), 0);   // 비행 방향(+Z)으로 눕힘 (기존 rotation.x가 화살을 세워 보이지 않던 문제 수정)
          a.trailT = 0;
        }
      }

      function updateArrows(dt) {
        for (var i = 0; i < arrows.length; i++) {
          var a = arrows[i];
          if (!a.active) continue;
          a.x += a.vx * dt;
          a.z += a.vz * dt;
          a.mesh.position.set(a.x, a.y, a.z);
          // 발광 꼬리·불꽃 궤적 (시각 효과)
          a.trailT += dt;
          if (a.fire) {
            var gp = 1.95 + Math.sin((state.time + i) * 24) * 0.22;
            a.glow.scale.set(gp, gp, 1);
            if (a.trailT > 0.042) {
              a.trailT = 0;
              fx.burst(a.x - a.vx * 0.011, a.y, a.z - a.vz * 0.011, (i % 2) ? 0xff9f1c : 0xffd23a, 1, 1.1, { life: 0.5, min: 0.2, max: 0.34, spreadY: 0.6, spreadZ: 0.7 });
            }
          } else if (a.trailT > 0.075) {
            a.trailT = 0;
            fx.burst(a.x - a.vx * 0.008, a.y, a.z - a.vz * 0.008, 0xffe9a8, 1, 0.6, { life: 0.32, min: 0.1, max: 0.17, spreadY: 0.5, spreadZ: 0.5 });
          }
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

      /* ── 보스 (스테이지별 리디자인) ─────────── */
      function makeBossMesh(variant) {
        var d = BOSS_DEFS[variant % BOSS_DEFS.length];
        var g = new THREE.Group();
        var armor = K.mat(d.armor, { metal: 0.3, rough: 0.55 });
        var armor2 = K.mat(d.armor2, { metal: 0.26, rough: 0.5 });
        var cloth = K.mat(d.cloth, { side: THREE.DoubleSide, rough: 0.85 });
        var gold = K.mat(d.gold, { metal: 0.75, rough: 0.26, emissive: 0x3a2a00, emi: 0.35 });
        var skin = K.mat(0xd9b08a, { rough: 0.7 });
        var glowMat = new THREE.MeshBasicMaterial({ color: d.glow });
        var eyeMat = new THREE.MeshBasicMaterial({ color: d.eye });

        // 다리 · 부츠
        var legGeo = capsuleGeo('cwBLeg', 0.46, 0.5, 12);
        var legL = new THREE.Mesh(legGeo, armor); legL.position.set(-0.62, 1.05, 0); g.add(legL);
        var legR = new THREE.Mesh(legGeo, armor); legR.position.set(0.62, 1.05, 0); g.add(legR);
        var bootGeo = ovalGeo('cwBBoot', 0.5, 1.0, 0.55, 1.3, 12);
        var bootL = new THREE.Mesh(bootGeo, armor2); bootL.position.set(-0.62, 0.28, 0.16); g.add(bootL);
        var bootR = new THREE.Mesh(bootGeo, armor2); bootR.position.set(0.62, 0.28, 0.16); g.add(bootR);

        // 몸통(한 덩어리 타원) · 허리띠 · 흉갑 · 가슴 보석
        var torso = new THREE.Mesh(ovalGeo('cwBTorso', 1.0, 1.02, 1.2, 0.72, 16), armor); torso.position.y = 2.85; g.add(torso);
        var belt = new THREE.Mesh(K.geo('cwBBelt', function () { var t = new THREE.TorusGeometry(0.94, 0.13, 8, 24); t.rotateX(Math.PI / 2); return t; }), gold);
        belt.position.y = 2.28; belt.scale.set(1.02, 1, 0.74); g.add(belt);
        var buckle = new THREE.Mesh(ovalGeo('cwBBuckle', 0.2, 1.25, 1.05, 0.5, 10), gold); buckle.position.set(0, 2.28, 0.72); g.add(buckle);
        var chest = new THREE.Mesh(ovalGeo('cwBChest', 0.62, 1.0, 0.92, 0.34, 14), armor2); chest.position.set(0, 3.32, 0.56); g.add(chest);
        var gem = new THREE.Mesh(ovalGeo('cwBGem', 0.19, 1, 1.2, 0.6, 10), glowMat); gem.position.set(0, 3.42, 0.86); g.add(gem);
        var gemHalo = new THREE.Mesh(K.geo('cwBGemHalo', function () { return new THREE.TorusGeometry(0.27, 0.05, 6, 18); }), gold);
        gemHalo.position.set(0, 3.42, 0.84); g.add(gemHalo);

        // 어깨 견갑
        var pauldGeo = ovalGeo('cwBPauld', 0.62, 1, 0.84, 1, 12);
        var pauldL = new THREE.Mesh(pauldGeo, armor2); pauldL.position.set(-1.36, 3.62, 0); g.add(pauldL);
        var pauldR = new THREE.Mesh(pauldGeo, armor2); pauldR.position.x = 1.36; g.add(pauldR);
        var trimGeo = K.geo('cwBTrim', function () { var t = new THREE.TorusGeometry(0.46, 0.075, 6, 18); t.rotateX(Math.PI / 2); return t; });
        var trimL = new THREE.Mesh(trimGeo, gold); trimL.position.set(-1.36, 3.88, 0); g.add(trimL);
        var trimR = new THREE.Mesh(trimGeo, gold); trimR.position.x = 1.36; g.add(trimR);

        // 팔 (어깨 피벗 그룹)
        function makeArm(side) {
          var a = new THREE.Group();
          a.position.set(1.34 * side, 3.5, 0);
          var upper = new THREE.Mesh(capsuleGeo('cwBArm', 0.27, 0.36, 12), armor);
          upper.position.y = -0.5; a.add(upper);
          var cuff = new THREE.Mesh(K.geo('cwBCuff', function () { var t = new THREE.TorusGeometry(0.29, 0.07, 6, 16); t.rotateX(Math.PI / 2); return t; }), gold);
          cuff.position.y = -0.8; a.add(cuff);
          var hand = new THREE.Mesh(ovalGeo('cwBHand', 0.3, 1, 0.95, 1, 12), armor2);
          hand.position.y = -1.08; a.add(hand);
          g.add(a);
          return a;
        }
        var armL = makeArm(-1);
        var armR = makeArm(1);

        // 무기
        var weapon = new THREE.Group();
        weapon.position.set(0.22, -1.0, 0.2);
        weapon.rotation.z = -0.5;
        if (d.weapon === 'hammer') {
          var shaft = new THREE.Mesh(K.cylGeo(0.09, 0.09, 2.3, 10), K.mat(0x4a3524, { rough: 0.85 }));
          shaft.position.y = -0.55; weapon.add(shaft);
          var hammerHead = new THREE.Mesh(K.geo('cwHammerH', function () { var c = new THREE.CylinderGeometry(0.56, 0.56, 1.25, 18); c.rotateZ(Math.PI / 2); return c; }), armor2);
          hammerHead.position.y = -1.72; weapon.add(hammerHead);
          var capGeo = ovalGeo('cwHamCap', 0.54, 0.55, 1.05, 1.05, 12);
          var capA = new THREE.Mesh(capGeo, gold); capA.position.set(-0.66, -1.72, 0); weapon.add(capA);
          var capB = new THREE.Mesh(capGeo, gold); capB.position.x = 0.66; weapon.add(capB);
          var headGlow = new THREE.Mesh(K.geo('cwHamGlow', function () { return new THREE.TorusGeometry(0.5, 0.06, 6, 18); }), glowMat);
          headGlow.position.y = -1.72; headGlow.rotation.x = Math.PI / 2; weapon.add(headGlow);
        } else if (d.weapon === 'staff') {
          var stShaft = new THREE.Mesh(K.cylGeo(0.085, 0.1, 2.4, 10), K.mat(0x3a2418, { rough: 0.85 }));
          stShaft.position.y = -0.6; weapon.add(stShaft);
          var orb = new THREE.Mesh(ovalGeo('cwBOrb', 0.44, 1, 1, 1, 16), glowMat); orb.position.y = -1.92; weapon.add(orb);
          var orbCore = new THREE.Mesh(K.geo('cwBOrbCore', function () { return new THREE.SphereGeometry(0.2, 10, 8); }), new THREE.MeshBasicMaterial({ color: 0xfff6d0 }));
          orbCore.position.y = -1.92; weapon.add(orbCore);
          var halo = new THREE.Mesh(K.geo('cwBOrbRing', function () { return new THREE.TorusGeometry(0.64, 0.08, 6, 22); }), gold);
          halo.position.y = -1.92; halo.rotation.x = Math.PI / 2.4; weapon.add(halo);
        } else {
          var scShaft = new THREE.Mesh(K.cylGeo(0.085, 0.1, 2.4, 10), K.mat(0x1f2a4a, { rough: 0.8 }));
          scShaft.position.y = -0.6; weapon.add(scShaft);
          var crystal = new THREE.Mesh(K.geo('cwBCrystal', function () { return new THREE.OctahedronGeometry(0.5, 0); }), glowMat);
          crystal.position.y = -1.98; crystal.scale.set(0.9, 1.6, 0.9); weapon.add(crystal);
          var crysRing = new THREE.Mesh(K.geo('cwBCrystRing', function () { return new THREE.TorusGeometry(0.7, 0.07, 6, 24); }), gold);
          crysRing.position.y = -1.98; crysRing.rotation.x = Math.PI * 0.35; weapon.add(crysRing);
        }
        armR.add(weapon);

        // 목 · 머리 · 왕관 (스테이지별)
        var neck = new THREE.Mesh(K.cylGeo(0.26, 0.32, 0.34, 12), armor); neck.position.y = 4.06; g.add(neck);
        var headGrp = new THREE.Group(); headGrp.position.y = 4.52;
        var head = new THREE.Mesh(K.sphereGeo(0.5, 16), skin); headGrp.add(head);
        var helm = new THREE.Mesh(domeGeo('cwBHelm', 0.58, 14), armor); helm.position.y = 0.04; headGrp.add(helm);
        var brow = new THREE.Mesh(ovalGeo('cwBBrow', 0.5, 1.02, 0.24, 0.9, 12), armor2); brow.position.set(0, 0.16, 0.16); headGrp.add(brow);
        var eyeGeo = ovalGeo('cwBEye', 0.115, 1.5, 1.05, 0.6, 8);
        var eyeL = new THREE.Mesh(eyeGeo, eyeMat); eyeL.position.set(-0.2, 0.08, 0.48); headGrp.add(eyeL);
        var eyeR = new THREE.Mesh(eyeGeo, eyeMat); eyeR.position.x = 0.2; headGrp.add(eyeR);
        var eyeGlowL = new THREE.Mesh(ovalGeo('cwBEyeGlow', 0.2, 1.5, 1.0, 0.1, 8), new THREE.MeshBasicMaterial({ color: d.eye, transparent: true, opacity: 0.3, depthWrite: false }));
        eyeGlowL.position.set(-0.2, 0.08, 0.42); headGrp.add(eyeGlowL);
        var eyeGlowR = eyeGlowL.clone(); eyeGlowR.position.x = 0.2; headGrp.add(eyeGlowR);

        if (d.crown === 'knight') {
          var ring = new THREE.Mesh(K.geo('cwBCrown', function () { var t = new THREE.TorusGeometry(0.44, 0.11, 8, 22); t.rotateX(Math.PI / 2); return t; }), gold);
          ring.position.y = 0.58; headGrp.add(ring);
          for (var ci = 0; ci < 5; ci++) {
            var ca = -0.9 + ci * 0.45;
            var spk = new THREE.Mesh(K.geo('cwBCrownSpike', function () { return new THREE.ConeGeometry(0.09, 0.36, 8); }), gold);
            spk.position.set(Math.sin(ca) * 0.42, 0.8, Math.cos(ca) * 0.42); headGrp.add(spk);
            var gemS = new THREE.Mesh(K.sphereGeo(0.06, 8), glowMat);
            gemS.position.set(Math.sin(ca) * 0.42, 0.98, Math.cos(ca) * 0.42); headGrp.add(gemS);
          }
        } else if (d.crown === 'horns') {
          var band = new THREE.Mesh(K.geo('cwBBand', function () { var t = new THREE.TorusGeometry(0.46, 0.1, 8, 20); t.rotateX(Math.PI / 2); return t; }), gold);
          band.position.y = 0.5; headGrp.add(band);
          var hornGeo = capsuleGeo('cwBHorn', 0.12, 0.34, 8);
          var hornTipGeo = K.geo('cwBHornTip', function () { return new THREE.ConeGeometry(0.11, 0.4, 8); });
          for (var hi = 0; hi < 2; hi++) {
            var side = hi ? 1 : -1;
            var horn = new THREE.Mesh(hornGeo, gold);
            horn.position.set(side * 0.52, 0.86, 0.02);
            horn.rotation.z = -side * 0.6; horn.rotation.x = -0.15;
            headGrp.add(horn);
            var hornTip = new THREE.Mesh(hornTipGeo, glowMat);
            hornTip.position.set(side * 0.82, 1.18, 0.02); hornTip.rotation.z = -side * 0.55;
            headGrp.add(hornTip);
          }
          var flameCrown = new THREE.Mesh(K.geo('cwBFlameCrown', function () { return new THREE.ConeGeometry(0.2, 0.5, 10); }), glowMat);
          flameCrown.position.y = 0.86; headGrp.add(flameCrown);
        } else {
          var band2 = new THREE.Mesh(K.geo('cwBBand2', function () { var t = new THREE.TorusGeometry(0.44, 0.075, 8, 20); t.rotateX(Math.PI / 2); return t; }), gold);
          band2.position.y = 0.5; headGrp.add(band2);
          var shardGeo = K.geo('cwBShard', function () { return new THREE.OctahedronGeometry(0.14, 0); });
          for (var ki = 0; ki < 5; ki++) {
            var ka = -1.1 + ki * 0.55;
            var shard = new THREE.Mesh(shardGeo, glowMat);
            shard.position.set(Math.sin(ka) * 0.48, 0.78 + (ki % 2) * 0.14, Math.cos(ka) * 0.48);
            shard.scale.set(0.7, 1.9, 0.7);
            headGrp.add(shard);
          }
        }
        g.add(headGrp);

        // 망토
        var cape = new THREE.Mesh(capeGeo('cwBBossCape', 2.5, 2.9), cloth);
        cape.position.set(0, 1.95, -0.48);
        cape.rotation.y = Math.PI;
        cape.rotation.x = -0.2;
        g.add(cape);

        // 발밑 그림자 · 오라 링 (전용 재질)
        var bshadow = new THREE.Mesh(K.planeGeo(5.2, 3.2), new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, opacity: 0.55, depthWrite: false }));
        bshadow.rotation.x = -Math.PI / 2; bshadow.position.y = 0.03; g.add(bshadow);
        var auraMat1 = new THREE.MeshBasicMaterial({ color: d.auraCol, transparent: true, opacity: 0.65, depthWrite: false });
        var aura1 = new THREE.Mesh(K.geo('cwBossAura1', function () { return new THREE.TorusGeometry(2.5, 0.1, 8, 36); }), auraMat1);
        aura1.rotation.x = Math.PI / 2; aura1.position.y = 0.07; g.add(aura1);
        var auraMat2 = new THREE.MeshBasicMaterial({ color: d.glow, transparent: true, opacity: 0.45, depthWrite: false });
        var aura2 = new THREE.Mesh(K.geo('cwBossAura2', function () { return new THREE.TorusGeometry(3.05, 0.05, 6, 36); }), auraMat2);
        aura2.rotation.x = Math.PI / 2; aura2.position.y = 0.07; g.add(aura2);

        g.userData = {
          def: d, armL: armL, armR: armR, weapon: weapon, head: headGrp, cape: cape,
          aura1: aura1, aura2: aura2, auraMat1: auraMat1, auraMat2: auraMat2,
          eyes: [eyeL, eyeR], glowMat: glowMat, eyeMat: eyeMat
        };
        return g;
      }

      /* ── 보스 공격 패턴 ─────────────────────── */
      function clearBossAtks() {
        for (var i = 0; i < bossAtks.length; i++) {
          var a = bossAtks[i];
          if (a.type === 'columns') {
            for (var c = 0; c < a.cols.length; c++) { scene.remove(a.cols[c].strip); scene.remove(a.cols[c].pillar); scene.remove(a.cols[c].beam); scene.remove(a.cols[c].mark); }
          } else if (a.type === 'meteor') {
            for (var m = 0; m < a.meteors.length; m++) {
              var mt = a.meteors[m];
              scene.remove(mt.ring); scene.remove(mt.fill); scene.remove(mt.orb); scene.remove(mt.beam); scene.remove(mt.mark);
            }
          } else if (a.type === 'charge') {
            scene.remove(a.strip);
            scene.remove(a.beam);
            scene.remove(a.mark);
          }
        }
        bossAtks.length = 0;
      }

      function bossAtkColumns(b) {
        var d = b.def;
        var v = b.variant % BOSS_DEFS.length;
        var lanes = [-4.4, -2.2, 0, 2.2, 4.4];
        var safe = {};
        var safeN = state.stage >= 3 ? 1 : 2;
        var guard = 0;
        while (Object.keys(safe).length < safeN && guard++ < 30) safe[Math.floor(rand(0, lanes.length))] = 1;
        var dur = Math.max(0.95, 1.38 - state.stage * 0.055) * (b.enraged ? 0.86 : 1);
        var tex = stripWarnTex('st' + v, d.warn, d.warnSoft);
        var cols = [];
        for (var i = 0; i < lanes.length; i++) {
          if (safe[i]) continue;
          var strip = groundPlane(2.1, 9.6, tex, 0.5);
          strip.position.set(lanes[i], 0.055, 1.6);
          scene.add(strip);
          // 위에서 내리꿏히는 경고 빛기둥 — 군단 머리 위로도 보인다
          // 군단 머리 위로 보이는 경고 표지 (내려꿏는 삼각 화살표)
          var markMat = new THREE.SpriteMaterial({ map: warnMarkTex('c' + v, d.warn), transparent: true, opacity: 0, depthWrite: false, depthTest: false });
          var mark = new THREE.Sprite(markMat);
          mark.position.set(lanes[i], 4.1, 1.6);
          mark.scale.set(1.5, 1.5, 1);
          scene.add(mark);
          var beamMat = new THREE.MeshBasicMaterial({ color: d.glow, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
          var beam = new THREE.Mesh(K.geo('cwWarnBeam', function () { return new THREE.CylinderGeometry(0.5, 0.72, 6.5, 16, 1, true); }), beamMat);
          beam.position.set(lanes[i], 3.2, 1.6);
          scene.add(beam);
          var edgeMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
          var edge = null;
          var pilMat = new THREE.MeshBasicMaterial({ color: d.glow, transparent: true, opacity: 0.9, depthWrite: false });
          var pillar = new THREE.Group();
          var c1 = new THREE.Mesh(K.geo('cwPillarCone', function () { return new THREE.ConeGeometry(0.85, 3.2, 14); }), pilMat);
          c1.position.y = 1.5; pillar.add(c1);
          var c2 = new THREE.Mesh(K.geo('cwPillarCore', function () { return new THREE.ConeGeometry(0.42, 2.5, 12); }), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false }));
          c2.position.y = 1.3; pillar.add(c2);
          pillar.position.set(lanes[i], 0, 1.6);
          pillar.visible = false;
          scene.add(pillar);
          cols.push({ x: lanes[i], strip: strip, pillar: pillar, mat: pilMat, pillarShown: false, beam: beam, beamMat: beamMat, mark: mark, markMat: markMat });
        }
        bossAtks.push({ type: 'columns', cols: cols, t: 0, dur: dur, done: false });
      }

      function bossAtkMeteor(b) {
        var d = b.def;
        var v = b.variant % BOSS_DEFS.length;
        var n = state.stage >= 3 ? 3 : 2;
        var r = state.stage >= 3 ? 1.5 : 1.8;
        var durBase = Math.max(0.95, 1.32 - state.stage * 0.05) * (b.enraged ? 0.85 : 1);
        // 5개 레인 중 플레이어 레인 + 최소 간격을 띄운 레인 → 항상 피할 틈을 남긴다
        var lanes = [-4.4, -2.2, 0, 2.2, 4.4];
        var pIdx = 2;
        var bestD = 99;
        for (var li = 0; li < lanes.length; li++) {
          var dd = Math.abs(lanes[li] - state.x);
          if (dd < bestD) { bestD = dd; pIdx = li; }
        }
        var idxs = [pIdx];
        var order = [0, 1, 2, 3, 4];
        for (var si = order.length - 1; si > 0; si--) {
          var j = Math.floor(rand(0, si + 1));
          var tmp = order[si]; order[si] = order[j]; order[j] = tmp;
        }
        for (var oi = 0; oi < order.length && idxs.length < n; oi++) {
          var cand = order[oi];
          var far = true;
          for (var qi = 0; qi < idxs.length; qi++) if (Math.abs(cand - idxs[qi]) < 2) far = false;
          if (far) idxs.push(cand);
        }
        var targets = [];
        for (var ti = 0; ti < idxs.length; ti++) targets.push(lanes[idxs[ti]]);
        var ringTex = warnRingTex('wr' + v, d.warn, d.warnSoft);
        var list = [];
        for (var i = 0; i < targets.length; i++) {
          var tx2 = targets[i];
          var ring = groundPlane(r * 2.7, r * 2.7, ringTex, 0.95);
          ring.position.set(tx2, 0.06, 1.9); scene.add(ring);
          var fill = groundPlane(r * 2, r * 2, glowDiscTex(), 0.42);
          fill.material.color.set(d.glow);
          fill.position.set(tx2, 0.07, 1.9); fill.scale.setScalar(0.2); scene.add(fill);
          var orb = new THREE.Sprite(new THREE.SpriteMaterial({ map: fireballTex(String(v), v === 2 ? '#c8fbff' : '#fff0c0', v === 2 ? '#5ad8ff' : v === 1 ? '#ff8a1c' : '#ff7050'), transparent: true, depthWrite: false }));
          orb.scale.set(1.9, 1.9, 1);
          orb.visible = false; scene.add(orb);
          var beamMat = new THREE.MeshBasicMaterial({ color: d.glow, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
          var beam = new THREE.Mesh(K.geo('cwMeteorBeam', function () { return new THREE.CylinderGeometry(0.42, 0.58, 5.4, 14, 1, true); }), beamMat);
          beam.position.set(tx2, 2.7, 1.9); beam.scale.set(r / 1.5, 1, r / 1.5);
          scene.add(beam);
          var markMat = new THREE.SpriteMaterial({ map: warnMarkTex('m' + v, d.warn), transparent: true, opacity: 0, depthWrite: false, depthTest: false });
          var mark = new THREE.Sprite(markMat);
          mark.position.set(tx2, 4.0, 1.9);
          mark.scale.set(1.35, 1.35, 1);
          scene.add(mark);
          list.push({ x: tx2, z: 1.9, r: r, ring: ring, fill: fill, orb: orb, beam: beam, beamMat: beamMat, mark: mark, markMat: markMat, bx: b.x, bz: b.z, t: -i * 0.14, dur: durBase + i * 0.14, landed: false, flash: 0, removed: false, trailCol: v === 2 ? 0x9ff0ff : v === 1 ? 0xffb040 : 0xff9060 });
        }
        bossAtks.push({ type: 'meteor', meteors: list, t: 0 });
      }

      function bossAtkCharge(b) {
        var d = b.def;
        var v = b.variant % BOSS_DEFS.length;
        var x0 = clamp(state.x + rand(-0.3, 0.3), -LIMIT + 0.2, LIMIT - 0.2);
        var dur = Math.max(0.72, 0.95 - state.stage * 0.04) * (b.enraged ? 0.85 : 1);
        var strip = groundPlane(4.4, 13.0, stripWarnTex('ch' + v, d.warn, d.warnSoft), 0.55);
        strip.position.set(x0, 0.06, 0.5);
        scene.add(strip);
        var beamMat = new THREE.MeshBasicMaterial({ color: d.glow, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide });
        var beam = new THREE.Mesh(K.geo('cwChargeBeam', function () { return new THREE.CylinderGeometry(1.1, 1.5, 6, 18, 1, true); }), beamMat);
        beam.position.set(x0, 3, 0.5);
        scene.add(beam);
        var markMat = new THREE.SpriteMaterial({ map: warnMarkTex('ch' + v, d.warn), transparent: true, opacity: 0.95, depthWrite: false, depthTest: false });
        var mark = new THREE.Sprite(markMat);
        mark.position.set(x0, 4.2, 0.5);
        mark.scale.set(1.5, 1.5, 1);
        scene.add(mark);
        bossAtks.push({ type: 'charge', x: x0, halfW: 2.2, t: 0, dur: dur, strip: strip, beam: beam, beamMat: beamMat, mark: mark, markMat: markMat, dashed: false, hit: false });
      }

      function bossAtkSummon(b) {
        var n = Math.min(6, 3 + Math.floor(state.stage / 2));
        for (var i = 0; i < n; i++) {
          var ex = clamp(-4.2 + i * (8.4 / Math.max(1, n - 1)) + rand(-0.4, 0.4), -4.8, 4.8);
          var ez = b.z - 4 - (i % 2) * 2.6;
          if (i === 0) {
            var ke = makeEnemy(ex, ez - 6, { knight: true });
            ke.z = ez - 6; ke.mesh.position.z = ez - 6;
          } else {
            var e = makeEnemy(ex, ez);
            e.z = ez; e.mesh.position.z = ez;
          }
        }
        banner('보스가 부하를 소환했다!', 'boss', 1.1);
        SND.play('spawn');
      }

      function updateBossAtks(dt) {
        for (var i = bossAtks.length - 1; i >= 0; i--) {
          var a = bossAtks[i];
          a.t += dt;
          if (a.type === 'columns') {
            var strike = a.t >= a.dur;
            for (var c = 0; c < a.cols.length; c++) {
              var col = a.cols[c];
              if (!strike) {
                col.strip.material.opacity = 0.34 + 0.2 * Math.sin(a.t * 20);
                var ramp = clamp(a.t / Math.max(0.2, a.dur * 0.5), 0, 1);
                col.beamMat.opacity = ramp * (0.1 + 0.06 * Math.sin(a.t * 16));
                col.markMat.opacity = ramp * (0.85 + 0.15 * Math.sin(a.t * 18));
                col.mark.position.y = 4.1 + Math.sin(a.t * 9) * 0.14;
              } else {
                col.strip.material.opacity = Math.max(0, 0.75 - (a.t - a.dur) * 1.6);
                col.beamMat.opacity = Math.max(0, 0.42 - (a.t - a.dur) * 1.2);
                col.markMat.opacity = 0;
                if (!col.pillarShown) {
                  col.pillarShown = true;
                  col.pillar.visible = true;
                  SND.play('explosion');
                  applyShake(0.32);
                  for (var f = 0; f < 8; f++) fx.burst(col.x + rand(-0.8, 0.8), rand(0.3, 2.4), 1.8 + rand(-1.2, 1.2), col.mat.color.getHex(), 8, 9, { gravity: 4 });
                }
                var pu = clamp((a.t - a.dur) / 0.45, 0, 1);
                var ps = 0.25 + Math.sin(Math.min(1, pu * 1.4) * Math.PI * 0.5) * 0.95;
                col.pillar.scale.set(1, ps, 1);
                col.mat.opacity = 0.9 * (1 - pu * 0.7);
                if (pu >= 1) col.pillar.visible = false;
              }
            }
            if (!a.done && strike) {
              a.done = true;
              var hit = false;
              for (var ci = 0; ci < a.cols.length; ci++) if (Math.abs(state.crowdX - a.cols[ci].x) < 1.2) hit = true;
              if (hit) hurtCrowd(0.09 * state.count + 2 + state.stage * 0.8, '보스의 충격파!');
            }
            if (a.t > a.dur + 0.65) {
              for (var cr = 0; cr < a.cols.length; cr++) { scene.remove(a.cols[cr].strip); scene.remove(a.cols[cr].pillar); scene.remove(a.cols[cr].beam); scene.remove(a.cols[cr].mark); }
              bossAtks.splice(i, 1);
            }
          } else if (a.type === 'meteor') {
            var allDone = true;
            for (var m = 0; m < a.meteors.length; m++) {
              var mt = a.meteors[m];
              mt.t += dt;
              if (mt.t < 0) { allDone = false; continue; }
              if (mt.landed) {
                mt.flash += dt;
                if (mt.flash > 0.45) {
                  if (!mt.removed) { scene.remove(mt.ring); scene.remove(mt.fill); scene.remove(mt.beam); scene.remove(mt.mark); mt.removed = true; }
                } else {
                  allDone = false;
                  mt.beamMat.opacity = Math.max(0, 0.4 * (1 - mt.flash / 0.45));
                  mt.markMat.opacity = 0;
                  mt.fill.material.opacity = 0.55 * (1 - mt.flash / 0.45);
                  mt.fill.scale.setScalar(1);
                  mt.ring.material.opacity = 0.9 * (1 - mt.flash / 0.45);
                }
                continue;
              }
              allDone = false;
              var p = clamp(mt.t / mt.dur, 0, 1);
              mt.ring.material.opacity = 0.62 + 0.3 * Math.sin(mt.t * (10 + p * 16));
              mt.fill.scale.setScalar(0.2 + 0.8 * p);
              mt.fill.material.opacity = 0.28 + 0.32 * p;
              mt.orb.visible = p > 0.04;
              mt.beamMat.opacity = Math.max(0, 0.3 * (1 - p * 0.7));
              mt.markMat.opacity = Math.max(0, 0.9 * (1 - p * 1.2)) + 0.1 * Math.sin(mt.t * 16);
              mt.mark.position.y = 4.0 + Math.sin(mt.t * 9) * 0.12;
              mt.trailT = (mt.trailT || 0) + dt;
              if (mt.trailT > 0.045 && p > 0.1) {
                mt.trailT = 0;
                fx.burst(mt.orb.position.x, mt.orb.position.y, mt.orb.position.z, mt.trailCol, 2, 2.4, { gravity: -1, life: 0.8, min: 0.16, max: 0.3, spreadZ: 0.8 });
              }
              var ox = lerp(mt.bx, mt.x, p), oz = lerp(mt.bz, mt.z, p), oy = lerp(5.2, 0.8, p * p) + Math.sin(p * Math.PI) * 4.2;
              mt.orb.position.set(ox, oy, oz);
              mt.orb.scale.setScalar(1.9 * (0.9 + 0.1 * Math.sin(mt.t * 20)));
              if (p >= 1) {
                mt.landed = true; mt.flash = 0; mt.orb.visible = false;
                SND.play('explosion');
                applyShake(0.32);
                for (var b2 = 0; b2 < 12; b2++) fx.burst(mt.x + rand(-1, 1), rand(0.3, 1.8), mt.z + rand(-0.8, 0.8), b2 % 3 ? 0xff7a2a : 0xffe27a, 8, 10, { gravity: 5 });
                if (Math.abs(state.crowdX - mt.x) < mt.r) hurtCrowd(0.08 * state.count + 2 + state.stage * 0.7, '보스의 마탄!');
              }
            }
            if (allDone || a.t > 4.5) {
              for (var mr = 0; mr < a.meteors.length; mr++) {
                var mm = a.meteors[mr];
                scene.remove(mm.orb);
                if (!mm.removed) { scene.remove(mm.ring); scene.remove(mm.fill); scene.remove(mm.beam); scene.remove(mm.mark); }
              }
              bossAtks.splice(i, 1);
            }
          } else if (a.type === 'charge') {
            if (!a.dashed) {
              a.strip.material.opacity = 0.4 + 0.24 * Math.sin(a.t * 18);
              a.beamMat.opacity = 0.1 + 0.06 * Math.sin(a.t * 18);
              a.markMat.opacity = 0.8 + 0.2 * Math.sin(a.t * 18);
              a.mark.position.y = 4.2 + Math.sin(a.t * 9) * 0.12;
              if (a.t >= a.dur) {
                a.dashed = true;
                a.beamMat.opacity = 0.4;
                a.markMat.opacity = 0;
                if (boss && boss.active) {
                  boss.dashT = 0.36; boss.dashX = a.x; boss.x = a.x; boss.z = -5.4;
                  SND.play('whoosh');
                  SND.play('alert');
                  banner('💥 보스 돌진! 옆으로 피하세요!', 'boss', 0.95);
                }
              }
            } else {
              a.strip.material.opacity = Math.max(0, a.strip.material.opacity - dt * 0.8);
              a.beamMat.opacity = Math.max(0, a.beamMat.opacity - dt * 1.4);
              if (boss && boss.dashT > 0 && boss.z > -2.4 && !a.hit) {
                if (Math.abs(state.crowdX - a.x) < a.halfW) {
                  a.hit = true;
                  applyShake(0.5);
                  hurtCrowd(0.14 * state.count + 3 + state.stage, '보스 돌진!');
                }
              }
              if (a.t > a.dur + 1.9 || (a.dashed && (!boss || boss.dashT <= 0) && a.t > a.dur + 1.0)) {
                scene.remove(a.strip);
                scene.remove(a.beam);
                scene.remove(a.mark);
                bossAtks.splice(i, 1);
              }
            }
          }
        }
      }

      function startBoss() {
        if (boss) return;
        var variant = (state.stage - 1) % BOSS_DEFS.length;
        var def = BOSS_DEFS[variant];
        var mesh = makeBossMesh(variant);
        var baseScale = 1.08;
        mesh.scale.setScalar(baseScale);
        mesh.position.set(0, 0, -FAR);
        scene.add(mesh);
        var maxHp = Math.round(420 + state.stage * 140 + state.count * 3.5);
        boss = {
          mesh: mesh, x: 0, z: -FAR, hp: maxHp, maxHp: maxHp, active: true, engaged: false, t: 0, hitT: 0,
          clashT: 0.9, variant: variant, def: def, baseScale: baseScale,
          enraged: false, atkT: 2.1, patIdx: 0, dashT: 0, retT: 0, dashX: 0, castT: 0, castDur: 1
        };
        bossfill.style.width = '100%';
        if (bossLbl) bossLbl.textContent = 'BOSS · ' + def.name;
        SND.play('alert');
        banner(def.name + ' 등장!', 'boss', 1.7);
        // 보스 호위병 (보병 + 기병 혼성)
        for (var i = 0; i < 5; i++) {
          var ez = -FAR - 4 - i * 2.2;
          if (i >= 4) {
            var ke = makeEnemy((i % 2 ? 1 : -1) * rand(2.4, 4.2), ez - 8, { knight: true });
            ke.z = ez - 8; ke.mesh.position.z = ez - 8;
          } else {
            var e = makeEnemy((i % 2 ? 1 : -1) * rand(2.8, 4.6), ez);
            e.z = ez; e.mesh.position.z = ez;
          }
        }
      }

      function damageBoss(dmg) {
        if (!boss || !boss.active) return;
        SND.play(dmg >= 5 ? 'explosion' : 'hit');
        boss.hp -= dmg;
        if (boss.hp <= 0) {
          boss.hp = 0;
          boss.active = false;
          bossbar.hidden = true;
          if (bossLbl) bossLbl.textContent = 'BOSS';
          for (var i = 0; i < 16; i++) fx.burst(boss.x, rand(1, 4), boss.z, i % 2 ? 0xffc83d : 0xff6a7a, 10, 12, { gravity: 5 });
          if (boss.mesh) scene.remove(boss.mesh);
          clearBossAtks();
          stageClear();
        } else {
          boss.hitT = 0.12;
          bossfill.style.width = clamp(boss.hp / boss.maxHp * 100, 0, 100) + '%';
        }
      }

      function updateBoss(dt, scroll) {
        if (!boss || !boss.active) return;
        var b = boss;
        var ud = b.mesh.userData;
        b.t += dt;

        // 위치: 대시 / 복귀 연출 포함
        if (!b.engaged) {
          b.z = Math.min(-5.4, b.z + scroll + dt * 1.1);
        } else if (b.dashT > 0) {
          b.dashT -= dt;
          var du = 1 - clamp(b.dashT / 0.36, 0, 1);
          b.z = lerp(-5.4, 2.8, du * du);
          if (b.dashT <= 0) { b.retT = 0.55; b.dashT = 0; }
        } else if (b.retT > 0) {
          b.retT -= dt;
          var rv = 1 - clamp(b.retT / 0.55, 0, 1);
          b.z = lerp(2.8, -5.4, rv * rv * (3 - 2 * rv));
          if (b.retT <= 0) { b.z = -5.4; b.retT = 0; }
        } else {
          b.z = Math.min(-5.4, b.z + dt * 1.1);
        }
        var tx = (b.dashT > 0 || b.retT > 0) ? b.dashX : Math.sin(b.t * 0.7) * 1.6;
        b.x = lerp(b.x, tx, 1 - Math.pow(0.002, dt));

        // 몸짓
        var bob = Math.abs(Math.sin(b.t * 2.2)) * 0.14;
        var cast = b.castT > 0 ? Math.sin(clamp(1 - b.castT / b.castDur, 0, 1) * Math.PI * 0.5) : 0;
        if (b.castT > 0) b.castT = Math.max(0, b.castT - dt);
        b.mesh.position.set(b.x, bob + cast * 0.35, b.z);
        b.mesh.rotation.y = Math.sin(b.t * 0.7) * 0.12;
        b.mesh.rotation.z = b.dashT > 0 ? Math.sin(b.t * 40) * 0.03 : 0;
        ud.armL.rotation.x = -cast * 1.9 + Math.sin(b.t * 2.4) * 0.12;
        ud.armL.rotation.z = -cast * 0.35;
        ud.armR.rotation.x = -cast * 2.35 + Math.sin(b.t * 2.4 + 1) * 0.12;
        ud.armR.rotation.z = cast * 0.35;
        ud.weapon.rotation.x = cast * 0.9;
        ud.head.rotation.x = -cast * 0.28 + Math.sin(b.t * 1.8) * 0.04;
        ud.cape.rotation.x = 0.08 + Math.sin(b.t * 2.6) * 0.09 + cast * 0.25;
        ud.aura1.rotation.z = b.t * 1.6;
        ud.aura2.rotation.z = -b.t * 1.1;
        ud.auraMat1.opacity = (b.enraged ? 0.78 : 0.5) + 0.28 * Math.sin(b.t * (b.enraged ? 7 : 4));
        ud.auraMat2.opacity = (0.5 + 0.28 * Math.sin(b.t * 4)) * (b.enraged ? 1.1 : 0.9);
        var eyeS = 1 + 0.18 * Math.sin(b.t * (b.enraged ? 12 : 6));
        ud.eyes[0].scale.set(1.5 * eyeS, eyeS, 0.6);
        ud.eyes[1].scale.set(1.5 * eyeS, eyeS, 0.6);
        if (b.hitT > 0) { b.hitT -= dt; b.mesh.scale.setScalar(b.baseScale * (1 + Math.max(0, b.hitT) * 0.4)); }
        else b.mesh.scale.setScalar(b.baseScale);

        if (!b.engaged) {
          if (b.z > -7.5) {
            b.engaged = true;
            state.bossPhase = true;
            state.clashT = 0.9;
            bossbar.hidden = false;
            SND.play('alert');
            banner('BOSS! ' + b.def.name, 'boss', 1.7);
            b.atkT = 2.1;
          }
          return;
        }

        // 격노 (HP 50% 이하)
        if (!b.enraged && b.hp <= b.maxHp * 0.5) {
          b.enraged = true;
          SND.play('alert');
          banner('🔥 ' + b.def.name + ' 격노!!', 'boss', 1.5);
          applyShake(0.35);
          for (var fi = 0; fi < 18; fi++) fx.burst(b.x + rand(-2, 2), rand(1, 4), b.z + rand(-1, 1), b.def.glow, 9, 11, { gravity: 3 });
        }

        // 패시브 근접 교전 (기존 자동 교전, 비중 축소)
        b.clashT -= dt;
        if (b.clashT <= 0) {
          b.clashT = 0.8;
          var rawDmg = Math.min(Math.round(state.count * 0.32), 58);
          var dmg = Math.max(2, Math.round(rawDmg * (1 + 0.3 * state.up.power)));
          b.hp -= dmg;
          var loss = soften(Math.max(1, Math.floor(state.count * 0.023)));
          setCount(state.count - loss);
          bossfill.style.width = clamp(b.hp / b.maxHp * 100, 0, 100) + '%';
          for (var i = 0; i < 5; i++) fx.burst(b.x + rand(-1.6, 1.6), rand(0.8, 3.2), b.z + 1, i % 2 ? 0xffc83d : 0xffffff, 6, 9, { gravity: 5 });
          updateHud();
          if (b.hp <= 0) { damageBoss(0); return; }
          if (state.count <= 0) { gameOver('보스에게 군단이 무너졌습니다'); return; }
        }

        // 보스 공격 패턴
        if (b.dashT <= 0 && b.retT <= 0) {
          b.atkT -= dt;
          if (b.atkT <= 0) {
            var pats = BOSS_PATTERNS[b.variant % BOSS_PATTERNS.length];
            var pat = pats[b.patIdx % pats.length];
            b.patIdx++;
            b.castDur = (pat === 'charge' ? 0.95 : 1.3) * (b.enraged ? 0.85 : 1);
            b.castT = b.castDur;
            if (pat === 'columns') bossAtkColumns(b);
            else if (pat === 'meteor') bossAtkMeteor(b);
            else if (pat === 'charge') bossAtkCharge(b);
            else if (pat === 'summon') bossAtkSummon(b);
            if (pat !== 'summon') SND.play('alert');
            b.atkT = (2.3 - Math.min(0.8, state.stage * 0.1)) * (b.enraged ? 0.68 : 1) + rand(0, 0.3);
          }
        }
      }

      /* ── 스테이지 ───────────────────────────── */
      function buildPlan(stage) {
        var goal = GOAL_BASE + (stage - 1) * GOAL_STEP;
        var list = [];
        var d = 60;
        var idx = 0;
        var rnd = K.mulberry(1000 + stage * 137);
        var buffKinds = ['fire', 'rapid', 'giant', 'shield', 'magnet'];
        // 문·나무통/TNT·버프·함정·움직이는 문·바위·구간 + 신규(3중 문·가시 벽·교차 톱날·돌격 기병·지뢰·폭발 배럴·낙뢰)를 고루 섞는다
        var SEQ = [0, 12, 1, 14, 2, 15, 3, 13, 4, 11, 5, 16, 9, 17, 10, 6, 8, 7, 3, 12, 1, 4, 14, 5, 15, 2, 13, 16, 3, 11, 9, 10, 17, 6, 8, 7];
        var gx = 2.7, ghw = 2.45;
        while (d < goal - 110) {
          var kind = SEQ[idx % SEQ.length];
          if (kind === 0) {
            var plusV = 5 + Math.floor(rnd() * 3) * 5 + stage * 2;
            var ops = rnd() < 0.5
              ? [{ x: -gx, op: '+', v: plusV, halfW: ghw }, { x: gx, op: 'x', v: 2, halfW: ghw }]
              : [{ x: -gx, op: 'x', v: 2, halfW: ghw }, { x: gx, op: '+', v: plusV, halfW: ghw }];
            list.push({ type: 'gates', d: d, ops: ops });
          } else if (kind === 1) {
            var good = rnd() < 0.5 ? 'x' : '+';
            var gv = good === 'x' ? 2 : 10 + stage * 3;
            var badOp = rnd() < 0.5 ? '-' : '/';
            var bv = badOp === '-' ? 14 + stage * 4 : (stage >= 2 && rnd() < 0.5 ? 3 : 2);
            var left = rnd() < 0.5;
            list.push({
              type: 'gates', d: d, ops: left
                ? [{ x: -gx, op: good, v: gv, halfW: ghw }, { x: gx, op: badOp, v: bv, halfW: ghw }]
                : [{ x: -gx, op: badOp, v: bv, halfW: ghw }, { x: gx, op: good, v: gv, halfW: ghw }]
            });
          } else if (kind === 2) {
            var xs = [];
            var n = 2 + Math.floor(rnd() * 2);
            for (var b = 0; b < n; b++) xs.push(rand(-5, 5));
            list.push({ type: 'barrels', d: d, xs: xs, tnt: rnd() < 0.55 ? [rand(-4.5, 4.5)] : [] });
          } else if (kind === 3) {
            var obsKinds = ['spike', 'saw', 'barricade', 'hammer', 'flame', 'boulder', 'spikewall'];
            var kk = obsKinds[Math.floor(rnd() * obsKinds.length)];
            if (kk === 'boulder') {
              var bxs = [rand(-3.6, 3.6)];
              if (stage >= 1 || rnd() < 0.35) {
                var bx2 = rand(-4, 4);
                if (Math.abs(bx2 - bxs[0]) < 3.2) bx2 = -bxs[0];
                bxs.push(bx2);
              }
              list.push({ type: 'boulder', d: d, xs: bxs });
            } else if (kk === 'hammer') {
              list.push({ type: 'obstacle', d: d, kind: 'hammer', x: rand(-1.4, 1.4), moving: true, amp: 2.3 + rnd() * 0.7, spd: 1.25 + rnd() * 0.5 });
            } else if (kk === 'flame') {
              list.push({ type: 'obstacle', d: d, kind: 'flame', x: rand(-3.8, 3.8), moving: false });
            } else if (kk === 'spikewall') {
              // 좌우로 왕복하는 가시 벽 — 폭이 넓어 한쪽으로 크게 비켜야 한다
              list.push({ type: 'obstacle', d: d, kind: 'spikewall', x: 0, moving: true, amp: 1.9 + rnd() * 0.5, spd: 1.1 + rnd() * 0.45, phase: rnd() * TAU, halfW: 2.1 });
            } else {
              var moving = (idx % 2 === 1) || rnd() < 0.5;
              list.push({ type: 'obstacle', d: d, kind: kk, x: rand(-3.4, 3.4), moving: moving, amp: 1.5 + rnd() * 1.5 });
            }
          } else if (kind === 4) {
            list.push({ type: 'squad', d: d, n: 5 + Math.floor(rnd() * 4) + Math.floor(stage * 1.6) });
          } else if (kind === 5) {
            // 좌우로 함께 미끄러지는 문 쌍 (간격이 유지되어 틈으로 통과 가능)
            var plusV2 = 5 + Math.floor(rnd() * 3) * 5 + stage * 2;
            var mspd = 0.95 + rnd() * 0.35;
            var mt0 = rnd() * 6;
            var goodSide = rnd() < 0.5;
            var goodOp = goodSide ? 'x' : '+';
            var badOp2 = rnd() < 0.5 ? '-' : '/';
            var mops = [
              { x: -2.7, op: goodOp, v: goodOp === 'x' ? 2 : plusV2, moving: true, amp: 1.35, spd: mspd, phase: 0, t0: mt0, halfW: 2.1 },
              { x: 2.7, op: badOp2, v: badOp2 === '-' ? 14 + stage * 4 : 2, moving: true, amp: 1.35, spd: mspd, phase: 0, t0: mt0, halfW: 2.1 }
            ];
            if (!goodSide) { var sw = mops[0]; mops[0] = mops[1]; mops[1] = sw; }
            list.push({ type: 'gates', d: d, ops: mops, moving: true });
          } else if (kind === 6) {
            var bk = buffKinds[Math.floor(rnd() * buffKinds.length)];
            list.push({ type: 'buff', d: d, kind: bk, x: clamp(rand(-4.2, 4.2), -4.2, 4.2) });
          } else if (kind === 7) {
            list.push({ type: 'tnt', d: d, xs: [rand(-4.2, 0), rand(0.5, 4.2)] });
          } else if (kind === 8) {
            // 빠르게 오가는 문 쌍 — 좋은 문과 나쁜 문이 같은 방향으로 흔들린다
            var bad4 = rnd() < 0.5 ? '/' : '-';
            var mspd2 = 1.35 + rnd() * 0.35;
            var mt02 = rnd() * 6;
            var goodFirst = rnd() < 0.5;
            var mops2 = [
              { x: -2.7, op: goodFirst ? 'x' : bad4, v: goodFirst ? 2 : (bad4 === '-' ? 14 + stage * 4 : 2), moving: true, amp: 1.35, spd: mspd2, phase: 0, t0: mt02, halfW: 2.1 },
              { x: 2.7, op: goodFirst ? bad4 : 'x', v: goodFirst ? (bad4 === '-' ? 14 + stage * 4 : 2) : 2, moving: true, amp: 1.35, spd: mspd2, phase: 0, t0: mt02, halfW: 2.1 }
            ];
            list.push({ type: 'gates', d: d, ops: mops2, moving: true });
          } else if (kind === 9) {
            var bxs2 = [rand(-3.8, 3.8)];
            if (rnd() < 0.55) {
              var bx3 = rand(-4, 4);
              if (Math.abs(bx3 - bxs2[0]) < 3.2) bx3 = -bxs2[0];
              bxs2.push(bx3);
            }
            list.push({ type: 'boulder', d: d, xs: bxs2 });
          } else if (kind === 10) {
            list.push({ type: 'zone', d: d, kind: rnd() < 0.5 ? 'boost' : 'slow', x: rand(-2.6, 2.6) });
          } else if (kind === 11) {
            // 3중 선택 게이트 — 큰 이득 / 작은 이득 / 함정 중 하나를 골라 돌파
            var bigOp = rnd() < 0.55 ? 'x' : '+';
            var badTri = rnd() < 0.5 ? '/' : '-';
            var tri = [
              { x: -3.5, op: bigOp, v: bigOp === 'x' ? 3 : 24 + stage * 5, halfW: 1.75, sx: 0.72 },
              { x: 0, op: '+', v: 8 + stage * 2, halfW: 1.75, sx: 0.72 },
              { x: 3.5, op: badTri, v: badTri === '/' ? (stage >= 2 ? 3 : 2) : 18 + stage * 5, halfW: 1.75, sx: 0.72 }
            ];
            for (var tq = tri.length - 1; tq > 0; tq--) { var tj = Math.floor(rnd() * (tq + 1)); var tt = tri[tq]; tri[tq] = tri[tj]; tri[tj] = tt; }
            list.push({ type: 'gates', d: d, ops: tri });
          } else if (kind === 12) {
            // 왕복 가시 벽 + 뒤따르는 함정 (복합 패턴)
            list.push({ type: 'obstacle', d: d, kind: 'spikewall', x: 0, moving: true, amp: 2.1 + rnd() * 0.5, spd: 1.2 + rnd() * 0.4, phase: rnd() * TAU, halfW: 2.1 });
            list.push({ type: 'obstacle', d: d + 22, kind: rnd() < 0.5 ? 'saw' : 'spike', x: rand(-3.2, 3.2), moving: rnd() < 0.5, amp: 1.6 + rnd() * 1.2 });
          } else if (kind === 13) {
            // 교차 회전 톱날 2연속 — 반대 방향으로 지나가므로 사이를 읽고 통과
            var pairPhase = rnd() < 0.5 ? 0 : Math.PI;
            list.push({ type: 'obstacle', d: d, kind: 'sawpair', x: rand(-1.2, 1.2), moving: true, amp: 3.2, spd: 1.15 + rnd() * 0.35, phase: pairPhase });
            list.push({ type: 'obstacle', d: d + 16, kind: 'sawpair', x: rand(-1.2, 1.2), moving: true, amp: 3.2, spd: 1.15 + rnd() * 0.35, phase: pairPhase + Math.PI });
          } else if (kind === 14) {
            // 플레이어 쪽으로 돌진해 오는 적 기병
            list.push({ type: 'knight', d: d, n: 1 + Math.min(3, Math.floor(stage / 1.5)) });
          } else if (kind === 15) {
            // 지뢰밭 — 가운데 통로(|x|<1.3)나 가장자리 중 한 곳은 반드시 비워 둔다
            var mineXs = rnd() < 0.5 ? [-2.9, 2.9] : [-4.2, 4.2];
            if (stage >= 3 && rnd() < 0.45) mineXs = [-4.2, 0, 4.2];
            list.push({ type: 'mines', d: d, xs: mineXs });
          } else if (kind === 16) {
            // 움직이는/돌격 폭발 배럴 — 쏘거나 피해서 처리
            list.push({ type: 'tntroll', d: d, n: 1 + (rnd() < 0.5 ? 1 : 0) });
          } else {
            // 낙뢰 — 3개 레인 중 한 곳을 비워 두고 순서대로 내리친다
            var lanes5 = [-4.4, -2.2, 0, 2.2, 4.4];
            var order5 = [0, 1, 2, 3, 4];
            for (var oi = order5.length - 1; oi > 0; oi--) { var oj = Math.floor(rnd() * (oi + 1)); var ot = order5[oi]; order5[oi] = order5[oj]; order5[oj] = ot; }
            var boltXs = [lanes5[order5[0]], lanes5[order5[1]], lanes5[order5[2]]];
            list.push({ type: 'bolts', d: d, xs: boltXs });
          }
          idx++;
          d += 37 + Math.max(0, 9 - stage * 1.3) + rnd() * 6;
        }
        list.push({ type: 'barrels', d: goal - 90, xs: [rand(-4.4, -1), rand(1, 4.4)], tnt: [rand(-3.6, 3.6)] });
        list.push({ type: 'bolts', d: goal - 46, xs: [rand(-4.2, 4.2)] });
        list.push({ type: 'boss', d: goal });
        return { goal: goal, items: list };
      }

      function spawnItem(it) {
        // 계획 거리(d)에 맞춰 Z 보정 — FAR 보다 가까운 구간에서 스폰되는 첫 요소들이 한 곳에 몰리지 않도록
        var zo = (it.d === undefined) ? 0 : (it.d - state.traveled) - FAR;
        if (it.type === 'gates') {
          for (var gi0 = 0; gi0 < it.ops.length; gi0++) {
            var op0 = it.ops[gi0];
            op0.zOff = (op0.zOff || 0) + zo;
          }
          spawnGates(it.ops);
        } else if (it.type === 'barrels') {
          for (var i = 0; i < it.xs.length; i++) makeBarrel(clamp(it.xs[i], -5, 5), 7 + state.stage * 3, 'wood', { zOff: zo });
          if (it.tnt) for (var ti = 0; ti < it.tnt.length; ti++) makeBarrel(clamp(it.tnt[ti], -5, 5), 3, 'tnt', { zOff: zo });
        } else if (it.type === 'tnt') {
          for (var tx2 = 0; tx2 < it.xs.length; tx2++) makeBarrel(clamp(it.xs[tx2], -5, 5), 3, 'tnt', { moving: tx2 % 2 === 0, amp: 1.9, spd: 1.3, zOff: zo + tx2 * 4 });
        } else if (it.type === 'tntroll') {
          // 돌격 폭발 배럴 — 굴러오면서 길을 막고, 쏘면 연쇄 폭발
          for (var tr = 0; tr < it.n; tr++) {
            makeBarrel(clamp(rand(-4, 4), -4.4, 4.4), 4, 'tnt', { roll: true, rollSpd: 13 + state.stage, zOff: zo + tr * 9 });
          }
        } else if (it.type === 'buff') {
          makeBuffItem(it.kind, clamp(it.x, -4.2, 4.2), zo);
        } else if (it.type === 'obstacle') {
          it.zOff = (it.zOff || 0) + zo;
          makeObstacle(it.kind, it.x, it.halfW || (it.kind === 'barricade' ? 1.7 : it.kind === 'hammer' ? 1.1 : it.kind === 'flame' ? 1.0 : it.kind === 'spikewall' ? 2.1 : 0.95), it);
        } else if (it.type === 'boulder') {
          for (var bx = 0; bx < it.xs.length; bx++) makeObstacle('boulder', clamp(it.xs[bx], -4.2, 4.2), 1.5, { zOff: zo });
        } else if (it.type === 'mines') {
          for (var mi = 0; mi < it.xs.length; mi++) makeObstacle('mine', clamp(it.xs[mi], -4.6, 4.6), 1.0, { zOff: zo });
        } else if (it.type === 'bolts') {
          for (var bl = 0; bl < it.xs.length; bl++) makeObstacle('bolt', clamp(it.xs[bl], -4.4, 4.4), 1.35, { zOff: zo + bl * 7.5 });
        } else if (it.type === 'zone') {
          makeZone(it.kind, clamp(it.x, -3.2, 3.2), zo);
        } else if (it.type === 'squad') {
          for (var j = 0; j < it.n; j++) {
            var x = -4.6 + (j % 6) * 1.85 + rand(-0.3, 0.3);
            var ez0 = -FAR - zo - Math.floor(j / 6) * 3;
            var en0 = makeEnemy(x, ez0);
            en0.z = ez0; en0.mesh.position.z = ez0;
          }
        } else if (it.type === 'knight') {
          banner('⚡ 돌격 기병 접근! 옆으로 피하세요', 'boss', 1.3);
          SND.play('alert');
          for (var kq = 0; kq < it.n; kq++) {
            var kx = clamp(-3.6 + kq * (7.2 / Math.max(1, it.n - 1)) + rand(-0.5, 0.5), -4.5, 4.5);
            var kz = -FAR - zo - 22 - kq * 11;
            var kn = makeEnemy(kx, kz, { knight: true });
            kn.z = kz; kn.mesh.position.z = kz;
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
        for (i = zones.length - 1; i >= 0; i--) { scene.remove(zones[i].mesh); }
        zones.length = 0;
        for (i = enemies.length - 1; i >= 0; i--) { scene.remove(enemies[i].mesh); }
        enemies.length = 0;
        for (i = 0; i < arrows.length; i++) { arrows[i].active = false; arrows[i].mesh.visible = false; }
        clearBossAtks();
        if (boss && boss.mesh) scene.remove(boss.mesh);
        boss = null;
        bossbar.hidden = true;
        if (bossLbl) bossLbl.textContent = 'BOSS';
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
        st.speed = SPEED_BASE + n * SPEED_STAGE;
        st.x = 0;
        st.crowdX = 0;
        st.status = 'playing';
        st.clearT = 0;
        st.clashT = 0;
        st.arrowsT = 0;
        st.fireT = 0; st.rapidT = 0; st.giantT = 0; st.shieldT = 0; st.magnetT = 0; st.boostT = 0; st.slowT = 0;
        st.shake = 0;
        st.bossPhase = false;
        clearWorld();
        if (st.up && st.up.troops > 0) setCount(st.count + 5 * st.up.troops);
        banner('STAGE ' + n + ' · 왕좌로!', 'stage', 1.9);
        stageEl.textContent = String(n);
        miniStage.textContent = 'STAGE ' + n;
        updateHud();
      }

      function stageClear() {
        SND.play('clear');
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
          var badge2 = btn.querySelector('.cw-up-lv');
          if (!badge2) { badge2 = document.createElement('span'); badge2.className = 'cw-up-lv'; btn.appendChild(badge2); }
          badge2.textContent = lv > 0 ? ('Lv.' + lv + ' → Lv.' + (lv + 1)) : 'Lv.1';
        });
      }

      function chooseUpgrade(k) {
        if (!state || state.status !== 'upgrade') return;
        SND.play('upgrade');
        if (k === 'troops' || k === 'power' || k === 'speed') state.up[k] = (state.up[k] || 0) + 1;
        upgradeEl.hidden = true;
        resetStage(state.stage + 1);
      }

      function gameOver(reason) {
        var st = state;
        if (st.status === 'over') return;
        SND.play('gameover');
        st.status = 'over';
        st.pendingAtkClear = true;   // 공격 배열 순회 중이면 프레임 끝에 정리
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
        if (st.shieldT > 0) st.shieldT = Math.max(0, st.shieldT - dt);
        if (st.magnetT > 0) st.magnetT = Math.max(0, st.magnetT - dt);
        if (st.boostT > 0) st.boostT = Math.max(0, st.boostT - dt);
        if (st.slowT > 0) st.slowT = Math.max(0, st.slowT - dt);

        var steerIn = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        st.steer = K.lerp(st.steer, steerIn, 1 - Math.pow(0.0008, dt));
        st.x = clamp(st.x + st.steer * (12 + 1.5 * st.up.speed) * dt, -LIMIT, LIMIT);
        st.crowdX = K.lerp(st.crowdX, st.x, 1 - Math.pow(0.0016, dt));

        var targetSpeed;
        if (st.bossPhase) targetSpeed = 7.5;
        else {
          targetSpeed = SPEED_BASE + st.stage * SPEED_STAGE + Math.min(5, st.count * 0.04);
          if (st.boostT > 0) targetSpeed *= 1.32;
          if (st.slowT > 0) targetSpeed *= 0.66;
        }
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
        updateZones(dt, scroll);
        updateObstacles(dt, scroll);
        updateEnemies(dt, scroll);
        fireArrow(dt);
        updateArrows(dt);
        updateBoss(dt, scroll);
        updateBossAtks(dt);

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
        for (var bu = 0; bu < bushes.length; bu++) {
          bushes[bu].position.z += scroll;
          if (bushes[bu].position.z > 14) bushes[bu].position.z -= 390;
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
        var CS = 0.45, RS = 0.5;       // 대열 간격
        for (var i = 0; i < n; i++) {
          var row = Math.floor(i / COLS);
          var col = i % COLS;
          var ph = unitPhase[i];
          var bob = Math.abs(Math.sin(t * 9 + ph)) * 0.10 * US;
          var swing = Math.sin(t * 11 + ph);
          var px = st.crowdX + (col - (COLS - 1) / 2) * CS + unitJit[i] * 0.6;
          var pz = 0.95 + row * RS;
          setInst(bodyMesh, i, px, 0.84 * US + bob, pz, 0, 0, swing * 0.06, US);
          setInst(headMesh, i, px, 1.25 * US + bob, pz, 0, 0, 0, US);
          setInst(helmMesh, i, px, 1.30 * US + bob, pz, 0, 0, 0, US);
          setInst(brimMesh, i, px, 1.28 * US + bob, pz, 0, 0, 0, US);
          setInst(capeMesh, i, px, 0.86 * US + bob, pz + 0.16, -0.24 - Math.abs(swing) * 0.08, 0, swing * 0.07, US);
          setInst(legLMesh, i, px - 0.07, 0.40 * US, pz + swing * 0.05, swing * 0.55, 0, 0, US);
          setInst(legRMesh, i, px + 0.07, 0.40 * US, pz - swing * 0.05, -swing * 0.55, 0, 0, US);
          var wk = unitWeapon[i];
          if (wk < 3) setInst(spearMesh, i, px + 0.18, 1.02 * US + bob, pz - 0.08, -0.42, 0, -0.18, US);
          else setInst(spearMesh, i, px + 0.19, 1.04 * US + bob, pz - 0.07, -0.12, 0, -0.5, US);
          if (wk === 4) setInst(shieldMesh, i, px - 0.21, 0.92 * US + bob, pz - 0.1, 0, 0.3, 0, US);
          else setInst(shieldMesh, i, 0, -50, 0, 0, 0, 0, 0.001);
        }
        bodyMesh.count = n; headMesh.count = n; helmMesh.count = n; brimMesh.count = n; capeMesh.count = n;
        legLMesh.count = n; legRMesh.count = n; spearMesh.count = n; shieldMesh.count = n;
        bodyMesh.instanceMatrix.needsUpdate = true;
        headMesh.instanceMatrix.needsUpdate = true;
        helmMesh.instanceMatrix.needsUpdate = true;
        brimMesh.instanceMatrix.needsUpdate = true;
        capeMesh.instanceMatrix.needsUpdate = true;
        legLMesh.instanceMatrix.needsUpdate = true;
        legRMesh.instanceMatrix.needsUpdate = true;
        spearMesh.instanceMatrix.needsUpdate = true;
        shieldMesh.instanceMatrix.needsUpdate = true;
      }

      function pose(dt) {
        var st = state;
        var run = Math.sin(st.time * 9);
        lord.position.set(st.x, Math.abs(run) * 0.1, 0.3);
        lord.rotation.z = -st.steer * 0.12;
        lord.rotation.y = -st.steer * 0.16;
        var lu = lord.userData;
        if (lu.legL) {
          lu.legL.rotation.x = run * 0.7;
          lu.legR.rotation.x = -run * 0.7;
        }
        if (lu.cape) {
          lu.cape.rotation.x = -0.16 + Math.sin(st.time * 7.5) * 0.1 + Math.abs(st.steer) * 0.12;
          lu.cape.rotation.z = Math.sin(st.time * 5.5) * 0.06;
        }
        if (lu.sword) lu.sword.rotation.z = -0.34 + Math.sin(st.time * 6) * 0.08;
        if (lu.crown) lu.crown.rotation.y = st.time * 1.2;

        bubble.visible = st.shieldT > 0;
        if (bubble.visible) {
          bubble.position.set(st.crowdX, 1.05, 2.4);
          bubble.material.opacity = 0.13 + 0.05 * Math.sin(st.time * 6);
          bubble.rotation.y = st.time * 0.6;
        }
        magnetRing.visible = st.magnetT > 0;
        magnetRing2.visible = st.magnetT > 0;
        if (magnetRing.visible) {
          magnetRing.position.set(st.crowdX, 0.09, 2.4);
          magnetRing.rotation.z = st.time * 3.2;
          magnetRing2.position.set(st.crowdX, 2.4, 2.4);
          magnetRing2.rotation.x = st.time * 2.2;
          magnetRing2.rotation.y = st.time * 1.6;
        }

        drawCrowd(dt);
        crowdShadow.position.x = st.crowdX;
        var badgeY = st.bossPhase ? 2.45 : 3.05;
        badge.position.set(st.crowdX - 3.05, badgeY + Math.sin(st.time * 2) * 0.05, 1.7);
        var sc = 2.5 + Math.min(0.7, st.count * 0.004);
        if (st.bossPhase) sc *= 0.78;
        badge.scale.set(sc, sc * 0.406, 1);

        var sh = st.shake || 0;
        if (sh > 0) { st.shake = Math.max(0, sh - dt * 1.8); }
        camera.position.x = K.lerp(camera.position.x, st.crowdX * 0.78, 0.10) + (sh > 0 ? Math.sin(st.time * 90) * sh * 0.32 : 0);
        camera.position.y = K.lerp(camera.position.y, 5.6 + (st.bossPhase ? 0.6 : 0), 0.06) + (sh > 0 ? Math.cos(st.time * 70) * sh * 0.22 : 0);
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
        if (state.pendingAtkClear) { state.pendingAtkClear = false; clearBossAtks(); }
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
